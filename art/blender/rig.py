"""Skeletons, posing and saving characters for the game.

Every bone rests square to the world, which keeps posing simple: a turn about
x always nods, about y always leans and about z always twists. Arms and legs
are posed by saying where the hands and feet should be.
"""

import json
import math
import struct

import bpy
from mathutils import Matrix, Quaternion, Vector

FPS = 30


def P(side, ahead, up):
    """A place, from how far to the left, ahead and up it is."""
    return Vector((side, -ahead, up))


class Skeleton:
    def __init__(self, joints):
        """`joints` is a list of (name, parent, place)."""
        self.names = [j[0] for j in joints]
        self.parent = {n: p for n, p, _ in joints}
        self.at = {n: Vector(a) for n, _, a in joints}

    def offset(self, name):
        parent = self.parent[name]
        return self.at[name] - self.at[parent] if parent else self.at[name].copy()


def humanoid(hip, spine, chest, neck, shoulder, elbow, hand, thigh, knee, ankle, cape=None, extra=()):
    """Mirrors the left side to make the right."""
    m = lambda p: Vector((-p[0], p[1], p[2]))
    joints = [("root", None, (0, 0, 0)), ("hips", "root", hip), ("spine", "hips", spine), ("chest", "spine", chest), ("head", "chest", neck)]
    for s, f in (("l", Vector), ("r", m)):
        joints += [
            ("upperarm" + s, "chest", f(shoulder)), ("lowerarm" + s, "upperarm" + s, f(elbow)), ("hand" + s, "lowerarm" + s, f(hand)), ("handslot" + s, "hand" + s, f(hand)),
            ("upperleg" + s, "hips", f(thigh)), ("lowerleg" + s, "upperleg" + s, f(knee)), ("foot" + s, "lowerleg" + s, f(ankle)),
        ]
    if cape:
        top, step = cape
        for i in range(3):
            joints.append((f"cape{i}", "chest" if i == 0 else f"cape{i - 1}", Vector(top) + Vector((0, 0.02 * i, -step * i))))
    joints += list(extra)
    return Skeleton(joints)


# ---- Posing ----


def turn(x=0, y=0, z=0):
    """Nod, lean and twist, in degrees."""
    return (Quaternion((0, 0, 1), math.radians(z)) @ Quaternion((0, 1, 0), math.radians(y)) @ Quaternion((1, 0, 0), math.radians(x)))


def basis(a, b):
    """The rotation that has `a` along its first axis and `b` close to its second."""
    a = a.normalized()
    c = a.cross(b).normalized()
    b = c.cross(a)
    return Matrix((a, b, c)).transposed()


def grip(up, palm):
    """The turn for a hand holding something that points `up`, with its palm facing `palm`."""
    up = up.normalized()
    y = (-palm + up * palm.dot(up)).normalized()
    x = y.cross(up)
    return Matrix((x, y, up)).transposed().to_quaternion()


class Pose:
    """One moment of an animation."""

    def __init__(self, rig):
        self.rig = rig
        self.shift = Vector((0, 0, 0))
        self.hips = turn()
        self.spine = turn()
        self.chest = turn()
        self.head = turn()
        # Hands are placed relative to the chest, and feet to the ground.
        self.hands = {"l": None, "r": None}
        self.elbows = {"l": P(0.5, -1, -0.5), "r": P(-0.5, -1, -0.5)}
        self.feet = {"l": None, "r": None}
        self.knees = {"l": P(0.18, 1, 0), "r": P(-0.18, 1, 0)}
        self.extra = {}

    def hand(self, side, place, up, palm=None, loose=False):
        """`place` is measured from the shoulder, with 1 being a straight arm."""
        palm = palm or P(-1 if side == "l" else 1, 0, 0)
        self.hands[side] = (place, up, palm, loose)
        return self

    def foot(self, side, x=0, ahead=0, up=0, pitch=0, yaw=0):
        """How far a foot has moved from where it rests. Positive pitch lifts the toes."""
        self.feet[side] = (P(x, ahead, up), turn(x=-pitch, z=yaw))
        return self

    def solve(self):
        """Works out every bone's own turn, and where the hips are."""
        rig = self.rig
        world, place, own = {}, {}, {}

        def put(name, quat):
            parent = rig.parent[name]
            pw = world[parent] if parent else turn()
            place[name] = place[parent] + pw @ rig.offset(name) if parent else rig.at[name].copy()
            own[name] = quat
            world[name] = pw @ quat

        put("root", turn())
        put("hips", self.hips)
        place["hips"] = rig.at["hips"] + self.shift
        put("spine", self.spine)
        put("chest", self.chest)
        put("head", self.head)

        def limb(upper, lower, end, target, pole, rest_pole):
            parent = rig.parent[upper]
            start = place[parent] + world[parent] @ rig.offset(upper)
            d1, d2 = rig.offset(lower), rig.offset(end)
            a, b = d1.length, d2.length
            line = target - start
            far = min(max(line.length, abs(a - b) + 0.01), (a + b) * 0.995)
            line = line.normalized() if line.length > 1e-5 else Vector((0, 0, -1))
            bend = pole - line * pole.dot(line)
            bend = bend.normalized() if bend.length > 1e-4 else line.orthogonal().normalized()
            along = (a * a - b * b + far * far) / (2 * far)
            out = math.sqrt(max(0, a * a - along * along))
            mid = line * along + bend * out
            tip = line * far
            first = basis(mid, bend) @ basis(d1, rest_pole).transposed()
            second = basis(tip - mid, bend) @ basis(d2, rest_pole).transposed()
            place[upper], world[upper] = start, first.to_quaternion()
            own[upper] = world[parent].inverted() @ world[upper]
            place[lower], world[lower] = start + mid, second.to_quaternion()
            own[lower] = world[upper].inverted() @ world[lower]
            place[end] = start + tip

        for s, sign in (("l", 1), ("r", -1)):
            reach = rig.offset("lowerarm" + s).length + rig.offset("hand" + s).length
            where, up, palm, loose = self.hands[s] or (P(sign * 0.35, 0.05, -0.85), P(0, 1, 0.1), P(-sign, 0, 0), False)
            chest = world["chest"]
            shoulder = place["chest"] + chest @ rig.offset("upperarm" + s)
            limb("upperarm" + s, "lowerarm" + s, "hand" + s, shoulder + chest @ (where * reach), chest @ self.elbows[s], P(sign * 0.3, -1, 0))
            world["hand" + s] = chest @ grip(up, palm)
            own["hand" + s] = world["lowerarm" + s].inverted() @ world["hand" + s]
            place["handslot" + s], own["handslot" + s] = place["hand" + s], turn()
            world["handslot" + s] = world["hand" + s]
            move, tilt = self.feet[s] or (Vector(), turn())
            # `up` lifts the sole, so the ankle rolls about the toes or heel by itself.
            limb("upperleg" + s, "lowerleg" + s, "foot" + s, rig.at["foot" + s] + move, self.knees[s], P(0, 1, 0))
            world["foot" + s] = tilt
            own["foot" + s] = world["lowerleg" + s].inverted() @ tilt
        for name in rig.names:
            if name not in own:
                own[name] = self.extra.get(name, turn())
        return own, place["hips"]


def smooth(t):
    t = min(1, max(0, t))
    return t * t * (3 - 2 * t)


def track(*keys):
    """A value that changes over time, from (time, value) pairs, easing through each."""
    times = [k[0] for k in keys]
    values = [k[1] if isinstance(k[1], (int, float)) else Vector(k[1]) for k in keys]

    def slope(i):
        if i in (0, len(keys) - 1):
            return values[i] * 0
        before, after = values[i] - values[i - 1], values[i + 1] - values[i]
        if isinstance(before, float) or isinstance(before, int):
            # Stay flat at the ends of a movement, so that nothing overshoots.
            return 0 if before * after <= 0 else (values[i + 1] - values[i - 1]) / (times[i + 1] - times[i - 1])
        out = (values[i + 1] - values[i - 1]) / (times[i + 1] - times[i - 1])
        return Vector([0 if x * y <= 0 else z for x, y, z in zip(before, after, out)])

    slopes = [slope(i) for i in range(len(keys))]

    def at(t):
        if t <= times[0]:
            return values[0]
        for i in range(len(keys) - 1):
            if t <= times[i + 1]:
                d = times[i + 1] - times[i]
                u = (t - times[i]) / d
                return (values[i] * (2 * u ** 3 - 3 * u * u + 1) + slopes[i] * d * (u ** 3 - 2 * u * u + u) + values[i + 1] * (3 * u * u - 2 * u ** 3) + slopes[i + 1] * d * (u ** 3 - u * u))
        return values[-1]

    return at


# ---- Weights ----


def bind(obj, weigh):
    """Ties points to bones. `weigh` is a bone's name, or takes a point and gives {bone: weight}."""
    groups = {}
    for w in obj.data.vertices:
        shares = {weigh: 1.0} if isinstance(weigh, str) else weigh(w.co)
        for bone, share in shares.items():
            if share > 0.002:
                if bone not in groups:
                    groups[bone] = obj.vertex_groups.get(bone) or obj.vertex_groups.new(name=bone)
                groups[bone].add([w.index], share, "REPLACE")
    return obj


def along(a, b, bones, soft=0.35):
    """Weights for a tube: passes from each bone to the next at the given fractions of the way from a to b.

    `bones` is [name, fraction, name, fraction, name...].
    """
    a, b = Vector(a), Vector(b)
    line = b - a

    def weigh(p):
        t = (p - a).dot(line) / line.length_squared
        shares = {bones[0]: 1.0}
        for i in range(1, len(bones), 2):
            k = smooth((t - bones[i]) / soft + 0.5)
            for n in shares:
                shares[n] *= 1 - k
            shares[bones[i + 1]] = shares.get(bones[i + 1], 0) + k
        return shares

    return weigh


# ---- Saving ----


def yup(p):
    return (p[0], p[2], -p[1])


def write_glb(path, meshes, rig=None, clips=None, colour="Color"):
    """Saves meshes, their skeleton and its animations. Pictures are kept in separate files."""
    blob = bytearray()
    out = {"asset": {"version": "2.0", "generator": "Knight Bridge art tools"}, "scene": 0, "scenes": [{"nodes": []}], "nodes": [], "meshes": [], "accessors": [], "bufferViews": [], "materials": [{"name": "paint"}]}

    def put(values, kind, code, size, target=None, bounds=False):
        while len(blob) % 4:
            blob.append(0)
        flat = [x for v in values for x in v] if size > 1 else list(values)
        view = {"buffer": 0, "byteOffset": len(blob), "byteLength": 0}
        if target:
            view["target"] = target
        blob.extend(struct.pack(f"<{len(flat)}{code}", *flat))
        view["byteLength"] = len(blob) - view["byteOffset"]
        out["bufferViews"].append(view)
        types = {"f": 5126, "B": 5121, "H": 5123, "I": 5125}
        a = {"bufferView": len(out["bufferViews"]) - 1, "componentType": types[code], "count": len(flat) // size, "type": kind}
        if bounds:
            a["min"] = [min(flat[i::size]) for i in range(size)]
            a["max"] = [max(flat[i::size]) for i in range(size)]
        out["accessors"].append(a)
        return len(out["accessors"]) - 1

    index = {n: i for i, n in enumerate(rig.names)} if rig else {}
    if rig:
        for n in rig.names:
            out["nodes"].append({"name": n, "translation": list(yup(rig.offset(n)))})
        for n in rig.names:
            if rig.parent[n]:
                out["nodes"][index[rig.parent[n]]].setdefault("children", []).append(index[n])
        out["scenes"][0]["nodes"].append(0)
        inverse = []
        for n in rig.names:
            x, y, z = yup(rig.at[n])
            inverse.append((1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -x, -y, -z, 1))
        out["skins"] = [{"joints": list(range(len(rig.names))), "inverseBindMatrices": put(inverse, "MAT4", "f", 16)}]

    for obj in meshes:
        mesh = obj.data
        mesh.calc_loop_triangles()
        uv = mesh.uv_layers[0].data
        paint = mesh.color_attributes.get(colour)
        normals = mesh.corner_normals
        seen, order, faces = {}, [], []
        for tri in mesh.loop_triangles:
            for li in tri.loops:
                vi = mesh.loops[li].vertex_index
                n = normals[li].vector
                u = uv[li].uv
                c = tuple(round(x, 3) for x in paint.data[li].color) if paint else (0, 0, 0, 0)
                key = (vi, round(n.x, 3), round(n.y, 3), round(n.z, 3), round(u.x, 5), round(u.y, 5), c)
                if key not in seen:
                    seen[key] = len(order)
                    order.append((vi, n.copy(), (u.x, 1 - u.y), c))
                faces.append(seen[key])
        attributes = {
            "POSITION": put([yup(mesh.vertices[o[0]].co) for o in order], "VEC3", "f", 3, 34962, True),
            "NORMAL": put([yup(o[1]) for o in order], "VEC3", "f", 3, 34962),
            "TEXCOORD_0": put([o[2] for o in order], "VEC2", "f", 2, 34962),
        }
        a = put([[min(255, max(0, round(x * 255))) for x in o[3]] for o in order], "VEC4", "B", 4, 34962)
        out["accessors"][a]["normalized"] = True
        attributes["COLOR_0"] = a
        if rig:
            names = [g.name for g in obj.vertex_groups]
            joints, weights = [], []
            for o in order:
                share = sorted(((g.weight, index[names[g.group]]) for g in mesh.vertices[o[0]].groups), reverse=True)[:4]
                total = sum(s[0] for s in share)
                assert total > 0, f"{obj.name} has a loose point"
                share += [(0, 0)] * (4 - len(share))
                joints.append([s[1] for s in share])
                weights.append([s[0] / total for s in share])
            attributes["JOINTS_0"] = put(joints, "VEC4", "B", 4, 34962)
            attributes["WEIGHTS_0"] = put(weights, "VEC4", "f", 4, 34962)
        big = len(order) > 65535
        indices = put(faces, "SCALAR", "I" if big else "H", 1, 34963)
        out["meshes"].append({"name": obj.name, "primitives": [{"attributes": attributes, "indices": indices, "material": 0}]})
        node = {"name": obj.name, "mesh": len(out["meshes"]) - 1}
        if rig:
            node["skin"] = 0
        out["nodes"].append(node)
        out["scenes"][0]["nodes"].append(len(out["nodes"]) - 1)

    if clips:
        out["animations"] = []
        for name, (length, pose) in clips.items():
            frames = max(1, round(length * FPS))
            times = [i / frames * length for i in range(frames + 1)]
            solved = [pose(t).solve() for t in times]
            when = put(times, "SCALAR", "f", 1, None, True)
            out["accessors"][when]["min"], out["accessors"][when]["max"] = [times[0]], [times[-1]]
            channels, samplers = [], []

            def channel(bone, path, values, kind, size):
                samplers.append({"input": when, "output": put(values, kind, "f", size), "interpolation": "LINEAR"})
                channels.append({"sampler": len(samplers) - 1, "target": {"node": index[bone], "path": path}})

            channel("hips", "translation", [yup(s[1]) for s in solved], "VEC3", 3)
            for bone in rig.names:
                last, values = None, []
                for own, _ in solved:
                    q = own[bone].normalized()
                    if last and q.dot(last) < 0:
                        q = -q
                    last = q
                    values.append((q.x, q.z, -q.y, q.w))
                if any(abs(a - b) > 1e-4 for v in values for a, b in zip(v, (0, 0, 0, 1))):
                    channel(bone, "rotation", values, "VEC4", 4)
            out["animations"].append({"name": name, "channels": channels, "samplers": samplers})
    while len(blob) % 4:
        blob.append(0)
    out["buffers"] = [{"byteLength": len(blob)}]
    text = json.dumps(out, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    with open(path, "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, 20 + len(text) + 8 + len(blob)))
        f.write(struct.pack("<II", len(text), 0x4E4F534A) + text)
        f.write(struct.pack("<II", len(blob), 0x004E4942) + bytes(blob))
    print(f"  saved {path.split('/')[-1]}: {(20 + len(text) + 8 + len(blob)) // 1024} KB")
