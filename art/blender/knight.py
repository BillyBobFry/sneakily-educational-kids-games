"""The original knight, with everything that can be worn or carried.

    python knight.py        (needs `pip install bpy`)
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # Has to come first: it brings the other Blender modules with it.

import bmesh
import gear
from clips import Moves
from mathutils import Matrix, Vector
from original import *

NECK = 1.0
HEAD = 0.86  # How big the head and everything worn on it are.
RIG = humanoid(
    hip=(0, 0, 0.44), spine=(0, 0, 0.56), chest=(0, 0, 0.74), neck=(0, 0, NECK),
    shoulder=(0.265, 0.01, 0.885), elbow=(0.425, 0.015, 0.735), hand=(0.595, 0, 0.565),
    thigh=(0.135, 0, 0.43), knee=(0.14, -0.005, 0.275), ankle=(0.145, 0.02, 0.11),
    cape=((0, 0.23, 0.95), 0.24),
    extra=[("plume0", "head", (0, 0.08, NECK + 1.17 * HEAD)), ("plume1", "plume0", (0, 0.26, NECK + 1.53 * HEAD)), ("plume2", "plume1", (0, 0.55, NECK + 1.56 * HEAD))],
)
m = look
at = RIG.at


def head():
    skull = egg((0.535, 0.5, 0.52), 40, 26, 2.25, (0, 0.02, 0.5), m("skin"), lambda p: Vector((
        p.x * (1 + 0.07 * smooth(-p.z * 2.2) - 0.05 * smooth(p.z * 2)), p.y * (1 + (0.04 if p.y < 0 else 0) * smooth(-p.z * 3)), p.z * (0.98 if p.z < 0 else 1.0))))
    parts = [skull]
    for s in (-1, 1):
        # Big shiny eyes, wide apart and low down.
        parts.append(stick(ball(1, 22, 14, size=(0.082, 0.034, 0.118), mat=m("eye")), skull, s * 0.205, 0.25, 0.0))
        parts.append(stick(ball(1, 12, 8, size=(0.031, 0.012, 0.038), mat=m("shine")), skull, s * 0.205 + 0.026, 0.305, 0.03))
        parts.append(stick(ball(1, 10, 6, size=(0.015, 0.008, 0.017), mat=m("shine")), skull, s * 0.205 - 0.028, 0.195, 0.031))
        brow = tube(curve([(-0.085, 0, -0.012), (0, 0, 0.02), (0.085, 0, -0.004)], 5), [0.012] + [0.027] * 9 + [0.014], 8, mat=m("hair"), squash=0.7)
        parts.append(stick(move(brow, size=(s, 1, 1)), skull, s * 0.2, 0.425, 0.008, s * 5))
        ear = ball(1, 16, 10, loc=(s * 0.515, 0.05, 0.27), turn=(0, s * -8, s * 24), size=(0.042, 0.085, 0.105), mat=m("skin"))
        parts.append(ear)
        parts.append(ball(1, 12, 8, loc=(s * 0.538, 0.035, 0.27), turn=(0, s * -8, s * 24), size=(0.02, 0.05, 0.066), mat=m("blush")))
    parts.append(stick(ball(1, 14, 9, size=(0.05, 0.05, 0.042), mat=m("skin")), skull, 0, 0.175, 0.006))
    smile = tube(curve([(-0.085, 0, 0.024), (-0.045, 0, -0.012), (0, 0, -0.024), (0.05, 0, -0.01), (0.092, 0, 0.034)], 5), [0.008] + [0.017] * 19 + [0.008], 8, mat=m("mouth"), squash=0.8)
    parts.append(stick(smile, skull, 0, 0.075, 0.004))
    # Hair sits close to the head, so that helmets fit over it.
    cap = egg((0.56, 0.528, 0.56), 40, 26, 2.2, (0, 0.028, 0.5), m("hair"))
    bm = bmesh.new()
    bm.from_mesh(cap.data)
    def hairline(p):
        a = math.degrees(math.atan2(abs(p.x), -p.y))
        return 0.6 - 0.24 * smooth((a - 52) / 26) + 0.02 * math.sin(a * 0.25) - 0.19 * smooth((a - 96) / 22)

    low = {w for w in bm.verts if w.co.z < hairline(w.co)}
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if all(w in low for w in f.verts)], context="FACES")
    for w in bm.verts:
        w.co.z = max(w.co.z, hairline(w.co))
    bm.to_mesh(cap.data)
    bm.free()
    modify(cap, "SOLIDIFY", thickness=0.045, offset=-1)
    parts.append(shade(cap, 50))
    for x, z, lean, size in ((-0.24, 0.66, 38, 1), (-0.05, 0.7, 20, 1.15), (0.15, 0.69, -8, 1.05), (0.31, 0.64, -34, 0.9)):
        lock = lathe([(0, -0.17), (0.055, -0.09), (0.088, 0.0), (0.07, 0.1), (0, 0.16)], 12, size=(size, 0.42, size), mat=m("hair"), smooth=60)
        parts.append(stick(lock, skull, x, z, 0.03, lean))
    for o in parts:
        move(o, (0, 0, NECK), size=HEAD)
        bind(o, "head")
    return parts


def torso():
    n = 32
    deep = 0.84
    waist = 0.585
    body = lathe([(0.0, 0.4), (0.26, 0.42), (0.285, 0.5), (0.278, waist), (0.292, 0.7), (0.296, 0.8), (0.262, 0.9), (0.185, 0.965), (0.15, 1.02), (0, 1.03)], n, size=(1, deep, 1), mat=m("team"), smooth=60)
    soften(body, 1)
    spread = along((0, 0, 0.46), (0, 0, 0.86), ["hips", 0.25, "spine", 0.62, "chest"], 0.4)
    bind(body, spread)
    # The bottom of the tabard flares out, and follows the legs a little.
    bm = bmesh.new()
    rows, around = 4, 40
    grid = []
    for k in range(rows + 1):
        t = k / rows
        row = []
        for i in range(around):
            a = i / around * TAU
            fold = 1 + 0.055 * t * math.sin(a * 8)
            r = (0.283 + 0.1 * t ** 0.8) * fold
            hem = 0.018 * t * math.cos(a * 8)
            row.append(bm.verts.new((math.cos(a) * r, math.sin(a) * r * (deep + 0.03 * t), waist - 0.02 - t * 0.255 + hem)))
        grid.append(row)
    for a, b in zip(grid, grid[1:]):
        for i in range(around):
            j = (i + 1) % around
            bm.faces.new((a[i], a[j], b[j], b[i]))
    skirt = make("skirt", bm, m("team"), 60)
    skirt.data.materials.append(m("gold"))
    for p in skirt.data.polygons:
        if p.index >= around * (rows - 1):
            p.material_index = 1
    modify(skirt, "SOLIDIFY", thickness=0.028, offset=-1)
    keep(shade(skirt, 60))

    def swing(p):
        k = 0.62 * smooth((waist - 0.05 - p.z) / 0.24)
        left = smooth(p.x / 0.3 + 0.5)
        return {"hips": 1 - k, "upperlegl": k * left, "upperlegr": k * (1 - left)}

    bind(skirt, swing)
    parts = [body, skirt]
    belt = [
        lathe([(0.288, -0.05), (0.313, -0.043), (0.313, 0.043), (0.288, 0.05)], n, loc=(0, 0, waist), size=(1, deep + 0.02, 1), mat=m("leather"), smooth=40),
        box((0.15, 0.05, 0.125), (0, -0.268, waist), mat=m("gold"), bevel=0.022, segments=3),
        box((0.085, 0.05, 0.062), (0, -0.282, waist), mat=m("leather_dark"), bevel=0.01, segments=2),
        box((0.022, 0.05, 0.1), (0.0, -0.292, waist), mat=m("gold"), bevel=0.008, segments=2),
        # A pouch on one hip.
        box((0.07, 0.13, 0.13), (0.315, -0.05, waist - 0.085), turn=(0, -8, 8), mat=m("leather"), bevel=0.03, segments=3),
        box((0.082, 0.14, 0.06), (0.319, -0.05, waist - 0.045), turn=(0, -8, 8), mat=m("leather_dark"), bevel=0.02, segments=3),
        ball(0.017, 10, 6, loc=(0.362, -0.05, waist - 0.07), mat=m("gold")),
    ]
    for o in belt:
        bind(o, "hips")
    # A star on the chest, and a steel collar.
    badge = plate(star(5, 0.125, 0.06), 0.03, m("cream"), loc=(0, 0, 0.765), bevel=0.008, segments=2)
    wrap(badge, body, 0.004)
    bind(badge, "chest")
    collar = lathe([(0.15, 0.9), (0.225, 0.905), (0.245, 0.93), (0.215, 0.965), (0.2, 1.03), (0.165, 1.04)], n, size=(1, 0.92, 1), mat=m("steel"), smooth=50)
    trim = ring(0.236, 0.017, n, 8, loc=(0, 0, 0.922), size=(1, 0.92, 1), mat=m("gold"))
    for o in (collar, trim):
        bind(o, "chest")
    return parts + belt + [badge, collar, trim]


def arm():
    """The left arm, reaching down and out."""
    s, e, h = at["upperarml"], at["lowerarml"], at["handl"]
    way = (h - e).normalized()
    parts = []
    sleeve = tube(curve([s - (e - s) * 0.25, s, e, e + (h - e) * 0.55], 4), [0.085] * 3 + [0.1] * 4 + [0.092] * 3 + [0.088] * 3, 16, mat=m("mail"))
    bind(sleeve, along(s, h, ["upperarml", 0.5, "lowerarml"], 0.3))
    look_ = Vector((0, 0, 1)).rotation_difference(way).to_matrix().to_4x4()

    def on_forearm(o):
        o.data.transform(Matrix.Translation(e) @ look_)
        return bind(o, "lowerarml")

    n = 20
    parts += [
        sleeve,
        on_forearm(lathe([(0.082, 0.01), (0.098, 0.02), (0.1, 0.06), (0.105, 0.12), (0.128, 0.17), (0.122, 0.182), (0.09, 0.17)], n, mat=m("steel"), smooth=50)),
        on_forearm(ring(0.126, 0.013, n, 8, loc=(0, 0, 0.172), mat=m("gold"))),
        on_forearm(ring(0.099, 0.011, n, 8, loc=(0, 0, 0.025), mat=m("gold"))),
    ]
    elbow = ball(0.088, 18, 10, loc=e + Vector((0.012, 0.025, 0.012)), size=(1, 1, 1), mat=m("steel"))
    bind(elbow, along(s, h, ["upperarml", 0.5, "lowerarml"], 0.5))
    parts.append(elbow)
    # A leather glove, closed round whatever it holds.
    palm = ball(1, 20, 12, loc=(-0.012, 0.03, 0), size=(0.088, 0.075, 0.098), mat=m("leather"))
    fingers = []
    for i, z in enumerate((0.058, 0.02, -0.02, -0.057)):
        r = 0.066 if i in (1, 2) else 0.06
        line = [(math.cos(a) * r, math.sin(a) * r + 0.0, z) for a in [math.radians(78 - k * 32) for k in range(8)]]
        fingers.append(tube(line, [0.02] + [0.031] * 6 + [0.016], 9, mat=m("leather")))
    thumb = tube(curve([(-0.05, 0.02, 0.05), (-0.055, -0.045, 0.062), (0.0, -0.09, 0.045)], 3), [0.034] * 6 + [0.016], 9, mat=m("leather"))
    for o in [palm, thumb] + fingers:
        move(o, h)
        parts.append(bind(o, "handl"))
    # Shoulder armour, in two overlapping plates.
    out = Vector((0.75, 0, 0.66)).normalized()
    tilt = Vector((0, 0, 1)).rotation_difference(out).to_matrix().to_4x4()
    for r, z, k in ((0.158, 0.0, "steel"), (0.146, -0.045, "steel")):
        shell = lathe([(r * math.cos(a), r * 0.86 * math.sin(a)) for a in [math.radians(-2 + i * 92 / 7) for i in range(7)]] + [(0, r * 0.86)], 26, loc=(0, 0, z), mat=m(k), smooth=60)
        modify(shell, "SOLIDIFY", thickness=0.018, offset=-1)
        rim = ring(r, 0.015, 26, 8, loc=(0, 0, z), mat=m("gold"))
        for o in (shade(shell, 60), rim):
            o.data.transform(Matrix.Translation(s + Vector((0.035, 0, 0.005))) @ tilt)
            parts.append(bind(o, lambda p: {"upperarml": 0.6, "chest": 0.4}))
    stud = ball(0.026, 12, 8, mat=m("gold"))
    stud.data.transform(Matrix.Translation(s + Vector((0.035, 0, 0.005)) + out * 0.138))
    parts.append(bind(stud, lambda p: {"upperarml": 0.6, "chest": 0.4}))
    return parts


def leg():
    h, k, f = at["upperlegl"], at["lowerlegl"], at["footl"]
    n = 20
    mail = tube([h + Vector((0, 0, 0.03)), h - Vector((0, 0, 0.05)), k, k - Vector((0, 0, 0.06))], [0.1, 0.112, 0.1, 0.09], 16, mat=m("mail"))
    bind(mail, along(h, f, ["upperlegl", 0.5, "lowerlegl"], 0.3))
    greave = lathe([(0.085, 0.09), (0.1, 0.095), (0.112, 0.15), (0.108, 0.21), (0.12, 0.255), (0.095, 0.262)], n, loc=(f.x, f.y - 0.008, 0), mat=m("steel"), smooth=50)
    bind(greave, "lowerlegl")
    knee = ball(1, 18, 10, loc=k + Vector((0, -0.075, 0.005)), size=(0.074, 0.055, 0.07), mat=m("steel"))
    bind(knee, "lowerlegl")
    trim = ring(0.116, 0.013, n, 8, loc=(f.x, f.y - 0.008, 0.25), mat=m("gold"))
    bind(trim, "lowerlegl")
    parts = [mail, greave, knee, trim]

    def flat(p):
        return Vector((p.x, p.y, max(p.z, 0.028 + 0.012 * smooth((-p.y - 0.12) * 8))))

    boot = egg((0.122, 0.19, 0.135), 26, 16, 2.4, (f.x, f.y - 0.075, 0.07), m("steel"), lambda p: Vector((p.x * (1 + 0.12 * smooth(-p.y * 4)), p.y, p.z * (1 - 0.32 * smooth(-p.y * 5)))))
    warp(boot, flat)
    sole = egg((0.13, 0.2, 0.06), 26, 10, 2.6, (f.x, f.y - 0.078, 0.034), m("leather_dark"), lambda p: Vector((p.x * (1 + 0.1 * smooth(-p.y * 4)), p.y, p.z)))
    warp(sole, lambda p: Vector((p.x, p.y, max(0, min(p.z, 0.05)))))
    parts += [bind(boot, "footl"), bind(sole, "footl")]
    # Bands across the toes.
    for y, z in ((-0.13, 0.142), (-0.19, 0.115)):
        band = tube([(f.x + math.cos(a) * 0.127, f.y + y * 0.98, 0.05 + math.sin(a) * (z - 0.045)) for a in [math.radians(i * 20) for i in range(10)]], 0.013, 7, mat=m("gold"))
        parts.append(bind(band, "footl"))
    return parts


def mirrored(parts):
    out = []
    for o in parts:
        twin = flip(o)
        for g in twin.vertex_groups:
            if g.name.endswith("l") and g.name not in ("skull",):
                g.name = g.name[:-1] + "r"
        out.append(twin)
    return out


def cape():
    bm = bmesh.new()
    rows, cols = 9, 14
    grid = []
    for j in range(rows + 1):
        t = j / rows
        row = []
        for i in range(cols + 1):
            u = i / cols * 2 - 1
            wide = 0.2 + 0.2 * smooth(t * 2.2) + 0.06 * t
            fold = 0.024 * math.cos(u * 9.5) * smooth(t * 1.5)
            y = 0.225 + 0.05 * math.sin(t * 2.4) + 0.05 * t - 0.12 * u * u * (1 - 0.35 * t) + fold
            z = 0.965 - 0.74 * t + 0.035 * u * u * (1 - t) + 0.02 * math.cos(u * 9.5) * smooth(t * 4 - 3)
            row.append(bm.verts.new((u * wide, y, z)))
        grid.append(row)
    for a, b in zip(grid, grid[1:]):
        for i in range(cols):
            bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    cloth = make("cloth", bm, m("team"), 70)
    cloth.data.materials.append(m("gold"))
    for p in cloth.data.polygons:
        if p.index >= cols * (rows - 1):
            p.material_index = 1
    modify(cloth, "SOLIDIFY", thickness=0.022, offset=0)
    keep(shade(cloth, 70))
    top, end = at["cape0"], at["cape2"] - Vector((0, 0, 0.24))
    bind(cloth, along(top, end, ["chest", 0.04, "cape0", 0.34, "cape1", 0.67, "cape2"], 0.22))
    parts = [cloth]
    for s in (-1, 1):
        parts.append(bind(lathe([(0, 0.022), (0.036, 0.016), (0.046, 0), (0.046, -0.02)], 16, loc=(s * 0.18, 0.13, 0.985), turn=(-35, s * 25, 0), mat=m("gold")), "chest"))
    parts.append(bind(tube(curve([(-0.19, 0.12, 0.975), (-0.1, 0.19, 0.985), (0, 0.215, 0.985), (0.1, 0.19, 0.985), (0.19, 0.12, 0.975)], 4), 0.026, 10, mat=m("gold")), "chest"))
    return parts


def held(parts, bone):
    for o in parts:
        move(o, at[bone])
        bind(o, bone)
    return parts


def main():
    reset()
    limbs = arm() + leg()
    parts = {"body": head() + torso() + limbs + mirrored(limbs), "cape": cape()}
    for i, make_helmet in enumerate([gear.helmet_knight] + gear.HELMETS):
        # Samurai and tournament helmets come down lower than the rest.
        up = 0.09 if make_helmet in (gear.helmet_great, gear.helmet_samurai) else 0.1 if make_helmet in (gear.helmet_horns, gear.helmet_dragon) else 0.13 if make_helmet == gear.helmet_cone else 0.07 if make_helmet == gear.helmet_egg else 0.0
        worn = held([move(o, (0, 0, up * HEAD), size=HEAD) for o in make_helmet(m, True)], "head")
        if i == 0:
            feather = held(gear.plume(m, True, base=(0, 0.09, 1.17 * HEAD), size=0.88), "head")
            a, b, c = (at[f"plume{k}"] for k in range(3))
            for w in feather:
                w.vertex_groups.clear()
            bind(feather[0], lambda p: (lambda t: {"plume0": 1 - smooth(t * 2), "plume1": smooth(t * 2) * (1 - smooth(t * 2 - 1)), "plume2": smooth(t * 2 - 1)})(max(0, min(1, (p.y - a.y) / 0.72))))
            bind(feather[1], "head")
            worn += feather
        parts[f"helmet{i}"] = worn
    for i, make_sword in enumerate(gear.SWORDS):
        parts[f"sword{i}"] = held([move(o, size=0.94) for o in make_sword(m, True)], "handslotr")
    parts["shield0"] = held([move(o, (0, -0.15, 0.02), size=0.74) for o in gear.shield(m, True)], "handslotl")
    parts["bow"] = held([move(o, size=0.86) for o in gear.bow(m, True)], "handslotl")
    parts["quiver"] = held([move(o, (0, 0.0, -0.13), (12, 0, 0), 0.82) for o in gear.quiver(m, True)], "chest")
    parts["banner"] = held([move(o, (0, -0.05, 0)) for o in gear.standard(m, True)], "chest")
    moves = Moves(RIG, leg=0.27)
    save("knight", parts, RIG, moves.all("idle", "run", "chop", "air", "cheer", "dazed", "hit", "aim", "shoot", "taunt"), importance={"body": 1.5, "helmet0": 1.15}, budget={"body": 7200, "cape": 700, "shield0": 900} | {f"helmet{i}": 3000 if i == 0 else 2200 for i in range(8)})


if __name__ == "__main__":
    main()
