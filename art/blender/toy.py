"""A small modelling toolkit on top of Blender, for making chunky toy-like shapes.

Everything is made pointing the way Blender likes it: z is up and a character
faces -y. The exporter turns that into the y-up, z-forward world of the game.
"""

import math

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

TAU = math.tau


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def v(*xyz):
    return Vector(xyz)


def rot(x=0, y=0, z=0):
    """A turn in degrees."""
    return Euler((math.radians(x), math.radians(y), math.radians(z)), "XYZ").to_matrix().to_4x4()


def place(loc=(0, 0, 0), turn=(0, 0, 0), size=(1, 1, 1)):
    if isinstance(size, (int, float)):
        size = (size,) * 3
    return Matrix.Translation(loc) @ rot(*turn) @ Matrix.Diagonal((*size, 1))


def make(name, bm, mat=None, smooth=None):
    """Turns a bmesh into an object. `smooth` is the sharpest angle to smooth over, in degrees."""
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    if mat:
        mesh.materials.append(mat)
    if smooth is not None:
        shade(obj, smooth)
    return obj


def shade(obj, angle=40):
    for p in obj.data.polygons:
        p.use_smooth = True
    limit = math.radians(angle)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    for e in bm.edges:
        e.smooth = len(e.link_faces) == 2 and e.calc_face_angle(0) < limit
    bm.to_mesh(obj.data)
    bm.free()
    return obj


def bevel_all(bm, width, segments=1, angle=25):
    if width <= 0:
        return
    limit = math.radians(angle)
    edges = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > limit]
    bmesh.ops.bevel(bm, geom=edges, offset=width, segments=segments, profile=0.6, affect="EDGES", clamp_overlap=True)


def box(size, loc=(0, 0, 0), turn=(0, 0, 0), mat=None, bevel=0.0, segments=1, taper=(1, 1), smooth=40, cuts=0):
    """`taper` shrinks the top in x and y."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for w in bm.verts:
        k = (taper if w.co.z > 0 else (1, 1))
        w.co.x *= size[0] * k[0]
        w.co.y *= size[1] * k[1]
        w.co.z *= size[2]
    if cuts:
        bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=cuts, use_grid_fill=True)
    bevel_all(bm, bevel, segments)
    bm.transform(place(loc, turn))
    return make("box", bm, mat, smooth)


def lathe(profile, sides=12, loc=(0, 0, 0), turn=(0, 0, 0), size=1, mat=None, smooth=40, bevel=0.0, segments=1, start=0.0):
    """Spins a list of (radius, height) points around the z axis."""
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        if r < 1e-5:
            rings.append([bm.verts.new((0, 0, z))])
        else:
            rings.append([
                bm.verts.new((math.cos(start + i / sides * TAU) * r, math.sin(start + i / sides * TAU) * r, z))
                for i in range(sides)
            ])
    for a, b in zip(rings, rings[1:]):
        for i in range(sides):
            j = (i + 1) % sides
            quad = [a[i % len(a)], a[j % len(a)], b[j % len(b)], b[i % len(b)]]
            seen = list(dict.fromkeys(quad))
            if len(seen) > 2:
                bm.faces.new(seen)
    for ring in (rings[0], rings[-1]):
        if len(ring) > 2:
            bm.faces.new(ring)
    bevel_all(bm, bevel, segments)
    bm.transform(place(loc, turn, size))
    return make("lathe", bm, mat, smooth)


def cyl(r, h, r2=None, **kw):
    """A cylinder standing on its centre."""
    return lathe([(r, -h / 2), (r if r2 is None else r2, h / 2)], **kw)


def ball(r=1, sides=14, rings=8, loc=(0, 0, 0), turn=(0, 0, 0), size=1, mat=None, smooth=80):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=sides, v_segments=rings, radius=r)
    bm.transform(place(loc, turn, size))
    return make("ball", bm, mat, smooth)


def ring(r, thick, sides=16, around=6, loc=(0, 0, 0), turn=(0, 0, 0), size=1, mat=None, smooth=60, flat=1.0):
    """A doughnut lying flat. `flat` squashes the tube's height."""
    bm = bmesh.new()
    loops = []
    for i in range(sides):
        a = i / sides * TAU
        loops.append([
            bm.verts.new((
                math.cos(a) * (r + math.cos(b / around * TAU) * thick),
                math.sin(a) * (r + math.cos(b / around * TAU) * thick),
                math.sin(b / around * TAU) * thick * flat,
            ))
            for b in range(around)
        ])
    for i in range(sides):
        for b in range(around):
            c = (b + 1) % around
            j = (i + 1) % sides
            bm.faces.new((loops[i][b], loops[j][b], loops[j][c], loops[i][c]))
    bm.transform(place(loc, turn, size))
    return make("ring", bm, mat, smooth)


def tube(points, radii, sides=8, mat=None, smooth=60, squash=1.0, caps=True, loc=(0, 0, 0), turn=(0, 0, 0), size=1):
    """A bendy pipe through some points. Radii can be one number or one for each point."""
    points = [Vector(p) for p in points]
    if isinstance(radii, (int, float)):
        radii = [radii] * len(points)
    bm = bmesh.new()
    loops = []
    side = None
    for i, p in enumerate(points):
        ahead = (points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]).normalized()
        if side is None:
            side = ahead.orthogonal().normalized()
        side = (side - ahead * side.dot(ahead)).normalized()
        other = ahead.cross(side)
        if radii[i] < 1e-5:
            loops.append([bm.verts.new(p)])
        else:
            loops.append([
                bm.verts.new(p + (side * math.cos(k / sides * TAU) + other * math.sin(k / sides * TAU) * squash) * radii[i])
                for k in range(sides)
            ])
    for a, b in zip(loops, loops[1:]):
        for k in range(sides):
            j = (k + 1) % sides
            quad = list(dict.fromkeys([a[k % len(a)], a[j % len(a)], b[j % len(b)], b[k % len(b)]]))
            if len(quad) > 2:
                bm.faces.new(quad)
    if caps:
        for loop in (loops[0], loops[-1]):
            if len(loop) > 2:
                bm.faces.new(loop)
    bm.transform(place(loc, turn, size))
    return make("tube", bm, mat, smooth)


def curve(points, steps=8):
    """A smooth line through some points."""
    pts = [Vector(p) for p in points]
    pts = [pts[0] * 2 - pts[1], *pts, pts[-1] * 2 - pts[-2]]
    out = []
    for i in range(1, len(pts) - 2):
        a, b, c, d = pts[i - 1:i + 3]
        for s in range(steps):
            t = s / steps
            out.append(0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    out.append(pts[-2])
    return out


def plate(outline, thick, mat=None, bevel=0.0, segments=1, loc=(0, 0, 0), turn=(0, 0, 0), size=1, smooth=30, ridge=0.0):
    """Cuts a shape, drawn as (x, z) points, out of a sheet facing -y.

    `ridge` lifts the middle, for blades: the outline becomes a sharp edge.
    """
    bm = bmesh.new()
    if ridge:
        # Keep the outline as an edge and raise a smaller copy of it on each side.
        centre = Vector((sum(p[0] for p in outline) / len(outline), sum(p[1] for p in outline) / len(outline)))
        edge = [bm.verts.new((x, 0, z)) for x, z in outline]
        for s in (-1, 1):
            inner = [bm.verts.new((x * (1 - ridge), s * thick / 2, z + (centre.y - z) * 0.04)) for x, z in outline]
            n = len(outline)
            for i in range(n):
                j = (i + 1) % n
                bm.faces.new((edge[i], edge[j], inner[j], inner[i]))
            bm.faces.new(inner)
    else:
        rims = [[bm.verts.new((x, y, z)) for x, z in outline] for y in (-thick / 2, thick / 2)]
        n = len(outline)
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((rims[0][i], rims[0][j], rims[1][j], rims[1][i]))
        bm.faces.new(rims[0])
        bm.faces.new(rims[1])
    bevel_all(bm, bevel, segments)
    bm.transform(place(loc, turn, size))
    return make("plate", bm, mat, smooth)


def star(points=5, outer=1.0, inner=0.45, up=0.0):
    return [
        (math.sin(i / (points * 2) * TAU) * (inner if i % 2 else outer), math.cos(i / (points * 2) * TAU) * (inner if i % 2 else outer) + up)
        for i in range(points * 2)
    ]


def join(objects, name=None):
    objects = [o for o in objects if o]
    first = objects[0]
    if len(objects) > 1:
        with bpy.context.temp_override(active_object=first, object=first, selected_editable_objects=objects, selected_objects=objects):
            bpy.ops.object.join()
    if name:
        first.name = name
        first.data.name = name
    return first


def move(obj, loc=(0, 0, 0), turn=(0, 0, 0), size=1):
    obj.data.transform(place(loc, turn, size))
    return obj


def copy(obj, loc=(0, 0, 0), turn=(0, 0, 0), size=1):
    twin = obj.copy()
    twin.data = obj.data.copy()
    bpy.context.scene.collection.objects.link(twin)
    return move(twin, loc, turn, size)


def flip(obj):
    """A mirror image, left for right."""
    twin = copy(obj)
    twin.data.transform(Matrix.Diagonal((-1, 1, 1, 1)))
    bm = bmesh.new()
    bm.from_mesh(twin.data)
    bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(twin.data)
    bm.free()
    return twin


def modify(obj, kind, **settings):
    """Adds a modifier and applies it straight away."""
    m = obj.modifiers.new(kind, kind)
    for key, value in settings.items():
        setattr(m, key, value)
    with bpy.context.temp_override(active_object=obj, object=obj):
        bpy.ops.object.modifier_apply(modifier=m.name)
    return obj


def soften(obj, levels=1, angle=60):
    modify(obj, "SUBSURF", levels=levels, render_levels=levels)
    return shade(obj, angle)


def warp(obj, change):
    """Moves every point. `change` gets a vector and returns a new one."""
    for w in obj.data.vertices:
        w.co = change(w.co.copy())
    obj.data.update()
    return obj


def triangles(obj):
    return sum(len(p.vertices) - 2 for p in obj.data.polygons)


# ---- Fitting things onto other things ----


def hit(target, x, z, y=-4.0, back=False):
    """Where a line going straight back at (x, z) first meets something, and which way it faces."""
    origin, way = ((x, -y, z), (0, -1, 0)) if back else ((x, y, z), (0, 1, 0))
    ok, place, normal, _ = target.ray_cast(origin, way)
    return (place.copy(), normal.copy()) if ok else (None, None)


def stick(obj, target, x, z, lift=0.0, spin=0.0):
    """Moves something made around the origin, facing -y, onto the front of a surface."""
    place, normal = hit(target, x, z)
    assert place, f"nothing at {x}, {z}"
    look = Vector((0, -1, 0)).rotation_difference(normal).to_matrix().to_4x4()
    obj.data.transform(Matrix.Translation(place + normal * lift) @ look @ rot(0, spin, 0))
    return obj


def wrap(obj, target, lift=0.0, back=False):
    """Drapes a flat thing over the front of a surface, keeping its thickness."""
    s = -1 if back else 1

    def on(p):
        place, _ = hit(target, p.x, p.z, back=back)
        return Vector((p.x, (place.y if place else 0) + s * p.y - s * lift, p.z)) if place else p

    return warp(obj, on)


def egg(target_r, sides=32, rings=20, power=2.0, loc=(0, 0, 0), mat=None, change=None):
    """A ball whose shape can be bent by `change`."""
    o = ball(1, sides, rings, mat=mat)
    a, b, c = target_r
    e = 2 / power

    def shape(p):
        r = (abs(p.x) ** power + abs(p.y) ** power + abs(p.z) ** power) ** (-1 / power)
        q = Vector((p.x * r * a, p.y * r * b, p.z * r * c))
        return (change(q) if change else q) + Vector(loc)

    return warp(o, shape)


def melt(objects, size=0.03, smooth=6, faces=None, name="melted", mat=None):
    """Fuses shapes into one, as if they were clay, and smooths over the joins."""
    o = join(objects, name)
    o.data.materials.clear()
    if mat:
        o.data.materials.append(mat)
    modify(o, "REMESH", mode="VOXEL", voxel_size=size)
    modify(o, "SMOOTH", factor=0.6, iterations=smooth)
    if faces:
        n = triangles(o)
        if n > faces:
            modify(o, "DECIMATE", ratio=faces / n, use_collapse_triangulate=True)
    return shade(o, 80)
