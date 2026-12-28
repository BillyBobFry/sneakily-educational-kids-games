"""The original ogre: a boss on the bridge, and king of the castle.

    python ogre.py        (needs `pip install bpy`)
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from folk import *
from clips import Moves

RIG = humanoid(
    hip=(0, 0, 0.52), spine=(0, 0, 0.7), chest=(0, 0.02, 0.96), neck=(0, -0.13, 1.2),
    shoulder=(0.45, 0.02, 1.13), elbow=(0.69, 0.03, 0.86), hand=(0.9, -0.03, 0.56),
    thigh=(0.21, 0, 0.47), knee=(0.23, -0.012, 0.29), ankle=(0.245, 0.03, 0.12),
    cape=((0, 0.36, 1.2), 0.32),
)
at = RIG.at


def head():
    face = melt([
        egg((0.35, 0.33, 0.33), 28, 18, 2.2, (0, 0.03, 0.34)),
        egg((0.37, 0.32, 0.2), 28, 18, 2.3, (0, -0.07, 0.14)),
        ball(1, 18, 12, loc=(0, -0.28, 0.47), size=(0.29, 0.1, 0.075)),
        ball(1, 14, 10, loc=(0.24, -0.23, 0.24), size=(0.12, 0.11, 0.1)),
        ball(1, 14, 10, loc=(-0.24, -0.23, 0.24), size=(0.12, 0.11, 0.1)),
        ball(1, 16, 12, loc=(0, -0.36, 0.3), size=(0.105, 0.11, 0.09)),
        ball(1, 12, 10, loc=(0.085, -0.36, 0.275), size=(0.06, 0.07, 0.055)),
        ball(1, 12, 10, loc=(-0.085, -0.36, 0.275), size=(0.06, 0.07, 0.055)),
    ] + [tube(curve([(s * 0.3, 0.05, 0.32), (s * 0.44, 0.06, 0.38), (s * 0.55, 0.09, 0.43)], 4), [0.07, 0.085, 0.092, 0.092, 0.085, 0.07, 0.05, 0.028, 0.008], 12, squash=0.45) for s in (-1, 1)], 0.022, 5, 2600, "face", m("ogre"))
    parts = [face]
    parts += eye(face, 0.15, 0.385, 0.08, 1, 18, 0.3, "ogre")
    parts += eye(face, -0.15, 0.385, 0.08, -1, 18, 0.3, "ogre")
    for s in (-1, 1):
        brow = tube(curve([(s * 0.05, 0, 0.475), (s * 0.15, 0, 0.51), (s * 0.28, 0, 0.535)], 5), [0.024] + [0.042] * 8 + [0.034, 0.015], 9, mat=m("mane"), squash=1)
        place = lambda p: Vector((p.x, (hit(face, p.x, min(0.56, p.z))[0] or Vector((0, -0.2, 0))).y + p.y * 0.9 - 0.012, p.z))
        parts.append(warp(brow, place))
        parts.append(tube(curve([(s * 0.36, 0.005, 0.355), (s * 0.44, 0.015, 0.385), (s * 0.51, 0.045, 0.415)], 3), [0.012, 0.034, 0.044, 0.044, 0.036, 0.022, 0.004], 9, mat=m("ear"), squash=0.4))
    parts += grin(face, 0.255, 0.1, 0.1, 0.03, [(-0.12, 0.032), (0.2, 0.03)], [(-0.6, 0.105), (0.6, 0.105)])
    # A topknot, tied with gold.
    parts.append(ring(0.062, 0.022, 18, 8, loc=(0, 0.09, 0.67), turn=(-14, 0, 0), mat=m("gold")))
    for x, k in ((-0.05, 0.8), (0.0, 1), (0.05, 0.85)):
        parts.append(tube(curve([(x * 0.5, 0.09, 0.64), (x, 0.12, 0.74), (x * 2.2, 0.23, 0.72 + 0.1 * k), (x * 3, 0.32, 0.66)], 3), [0.045, 0.05, 0.055, 0.056, 0.053, 0.047, 0.038, 0.026, 0.014, 0], 9, mat=m("mane")))
    return [bind(move(o, at["head"]), "head") for o in parts]


def body():
    trunk = melt([
        egg((0.47, 0.43, 0.4), 30, 20, 2.1, (0, -0.045, 0.74)),
        egg((0.5, 0.34, 0.27), 30, 20, 2.2, (0, 0.05, 1.03)),
        tube([(0, 0.05, 1.1), (0, -0.08, 1.32)], [0.27, 0.2], 18),
        ball(1, 18, 12, loc=(0, 0.17, 1.16), size=(0.34, 0.2, 0.17)),
    ], 0.032, 6, 1900, "trunk", m("ogre"))
    spread = along((0, 0, 0.5), (0, 0, 1.1), ["hips", 0.3, "spine", 0.62, "chest"], 0.4)
    bind(trunk, spread)
    parts = [trunk]
    parts.append(bind(stick(ring(0.03, 0.016, 16, 8, turn=(90, 0, 0), mat=m("ogre_dark")), trunk, 0, 0.72, 0.008), spread))
    cloth = ragged(0.58, 0.2, 0.465, 0.52, 0.93, "team", 11, 0.034, 8)

    def swing(p):
        k = 0.55 * smooth((0.56 - p.z) / 0.3)
        left = smooth(p.x / 0.4 + 0.5)
        return {"hips": 1 - k, "upperlegl": k * left, "upperlegr": k * (1 - left)}

    parts.append(bind(move(cloth, (0, -0.03, 0)), swing))
    # A wide belt with a very shiny buckle.
    wide = lathe([(0.462, 0.505), (0.505, 0.515), (0.512, 0.62), (0.47, 0.635)], 40, loc=(0, -0.03, 0), size=(1, 0.94, 1), mat=m("leather"), smooth=50)
    parts.append(bind(wide, "hips"))
    parts += [bind(o, "hips") for o in (
        lathe([(0, 0.055), (0.09, 0.05), (0.125, 0.035), (0.135, 0.0)], 26, loc=(0, -0.495, 0.57), turn=(90, 0, 0), mat=m("gold"), smooth=50),
        ring(0.13, 0.02, 26, 8, loc=(0, -0.5, 0.57), turn=(90, 0, 0), mat=m("gold_deep")),
        plate(star(5, 0.08, 0.036), 0.03, m("ruby"), loc=(0, -0.553, 0.57), bevel=0.006, segments=2),
    )]
    for i in range(12):
        a = math.radians(-90 + 28 + i * (360 - 56) / 11)
        parts.append(bind(ball(0.024, 10, 6, loc=(math.cos(a) * 0.51, -0.03 + math.sin(a) * 0.48, 0.57), mat=m("gold")), "hips"))
    # A strap over one shoulder.
    line = []
    for i in range(25):
        t = i / 24
        x, z = 0.36 - 0.72 * t, 1.2 - 0.56 * t
        place, normal = hit(trunk, x, z)
        if place:
            line.append(place + normal * 0.012)
    strap = tube(line, 0.05, 8, mat=m("leather_dark"), squash=0.4)
    line2 = []
    for i in range(25):
        t = i / 24
        place, normal = hit(trunk, 0.36 - 0.72 * t, 1.2 - 0.56 * t, back=True)
        if place:
            line2.append(place + normal * 0.012)
    parts += [bind(strap, spread), bind(tube(line2, 0.05, 8, mat=m("leather_dark"), squash=0.4), spread)]
    return parts


def limbs():
    s, e, h = at["upperarml"], at["lowerarml"], at["handl"]
    t, k, f = at["upperlegl"], at["lowerlegl"], at["footl"]
    way = (h - e).normalized()
    parts = [
        limb([s - (e - s) * 0.25, s, s + (e - s) * 0.5, e, e + (h - e) * 0.55, h], [0.16, 0.185, 0.175, 0.145, 0.18, 0.1], "ogre", along(s, h, ["upperarml", 0.5, "lowerarml"], 0.35), 3, 20),
        limb([t + Vector((-0.03, 0, 0.05)), t - Vector((0, 0, 0.06)), k, f], [0.19, 0.185, 0.15, 0.14], "ogre", along(t, f, ["upperlegl", 0.5, "lowerlegl"], 0.35), 4, 20),
    ]
    band = lathe([(0.17, -0.09), (0.195, -0.08), (0.2, 0.0), (0.188, 0.08), (0.165, 0.09)], 26, mat=m("leather"), smooth=50)
    studs = [ring(0.193, 0.014, 26, 8, loc=(0, 0, z), mat=m("gold")) for z in (-0.075, 0.075)]
    studs += [lathe([(0.03, 0), (0, 0.075)], 10, loc=(math.cos(a) * 0.19, math.sin(a) * 0.19, 0), turn=(0, 90, math.degrees(a)), mat=m("steel")) for a in [i / 6 * TAU for i in range(6)]]
    for o in [band] + studs:
        o.data.transform(Matrix.Translation(e + (h - e) * 0.62) @ Vector((0, 0, 1)).rotation_difference(way).to_matrix().to_4x4())
        parts.append(bind(o, "lowerarml"))
    parts += fist(h, 1.75, "ogre")
    parts += bare_foot(f, 1.5, "ogre")
    return parts


def armour():
    """One spiked shoulder plate, on the left."""
    s = at["upperarml"]
    out = Vector((0.62, -0.05, 0.78)).normalized()
    tilt = Vector((0, 0, 1)).rotation_difference(out).to_matrix().to_4x4()
    parts = []
    for r, z in ((0.265, 0.0), (0.245, -0.075)):
        shell = lathe([(r * math.cos(a), r * 0.75 * math.sin(a)) for a in [math.radians(-4 + i * 94 / 7) for i in range(7)]] + [(0, r * 0.75)], 28, loc=(0, 0, z), mat=m("iron"), smooth=60)
        modify(shell, "SOLIDIFY", thickness=0.03, offset=-1)
        parts += [shade(shell, 60), ring(r, 0.022, 28, 8, loc=(0, 0, z), mat=m("steel"))]
    for a, lean in ((0, 0), (0, 48), (120, 48), (240, 48)):
        spike = lathe([(0.055, 0.16), (0.06, 0.18), (0.035, 0.25), (0, 0.34)], 14, turn=(0, lean, a), mat=m("bone"))
        parts.append(spike)
    for o in parts:
        o.data.transform(Matrix.Translation(s + Vector((0.03, 0, 0.0))) @ tilt)
        bind(o, lambda p: {"upperarml": 0.6, "chest": 0.4})
    return parts


def cap():
    """An iron pot of a helmet with great horns."""
    parts = [gear.dome(m, "iron", True, r=0.4, low=0.45, top=0.76, loc=(0, 0.03, 0)), gear.band(m, "gold", True, 0.4, 0.43, 0.085, loc=(0, 0.03, 0))]
    arc = [(0, 0.03 + math.cos(a) * 0.41, 0.48 + math.sin(a) * 0.3) for a in [i / 14 * math.pi for i in range(15)]]
    parts.append(tube(arc, 0.036, 10, mat=m("gold")))
    for s in (-1, 1):
        horn = curve([(s * 0.36, 0.02, 0.58), (s * 0.58, 0, 0.62), (s * 0.74, -0.05, 0.8), (s * 0.7, -0.12, 1.04)], 5)
        n = len(horn) - 1
        parts.append(tube(horn, [0.105 * (1 - (i / n) ** 1.5) + 0.002 for i in range(n + 1)], 14, mat=m("bone")))
        parts.append(lathe([(0.115, -0.04), (0.13, 0), (0.115, 0.05)], 18, loc=(s * 0.4, 0.02, 0.59), turn=(0, s * 78, 0), mat=m("gold")))
    for i in range(10):
        a = i / 10 * TAU
        parts.append(ball(0.022, 8, 6, loc=(math.cos(a) * 0.425, 0.03 + math.sin(a) * 0.425, 0.47), mat=m("steel")))
    return parts


def king_cape():
    cloth = royal_cape(RIG, 0.72, 1.24, 0.98, 0.32)
    # A thick fur collar that sits on the shoulders.
    line = curve([(-0.34, -0.3, 1.05), (-0.46, -0.12, 1.22), (-0.36, 0.2, 1.32), (0, 0.33, 1.35), (0.36, 0.2, 1.32), (0.46, -0.12, 1.22), (0.34, -0.3, 1.05)], 6)
    n = len(line) - 1
    collar = tube(line, [0.135 * math.sin(math.pi * i / n) ** 0.42 for i in range(n + 1)], 14, mat=m("fur"))
    parts = [bind(collar, "chest")]
    for i, p in enumerate(line[3:-3:4]):
        parts.append(bind(ball(1, 8, 6, loc=p + Vector((0, 0, 0.115)) + (p - Vector((0, 0, p.z))).normalized() * 0.03, size=(0.022, 0.022, 0.03), mat=m("black")), "chest"))
    chain = curve([(-0.34, -0.34, 1.02), (0, -0.44, 0.93), (0.34, -0.34, 1.02)], 7)
    parts += [bind(ball(0.032, 10, 7, loc=p, mat=m("gold")), "chest") for p in chain]
    parts.append(bind(ball(1, 16, 10, loc=(0, -0.46, 0.9), size=(0.06, 0.035, 0.07), mat=m("ruby")), "chest"))
    return [cloth] + parts


def main():
    reset()
    left = limbs()
    parts = {"body": head() + body() + left + mirrored(left), "helmet0": held(cap(), RIG, "head") + armour()}
    parts["club0"] = held(gear.mace(m, True), RIG, "handslotr", 1.05)
    parts["club1"] = held(gear.sceptre(m, True), RIG, "handslotr", 1.1)
    parts["crown"] = held([move(o, (0, 0.03, -0.24)) for o in gear.crown(m, True, r=0.33, z=0.86)], RIG, "head", 1.0)
    parts["cape"] = king_cape()
    moves = Moves(RIG, leg=0.27, lean=5, bounce=0.7, stance=0.05, heavy=0.05)
    save("brute", parts, RIG, moves.all("idle", "bored", "run", "chop", "air", "hit", "taunt", "cheer", "dazed"), 2048, importance={"body": 1.3}, budget={"body": 10000, "helmet0": 3600, "crown": 2000, "cape": 2600})


if __name__ == "__main__":
    main()
