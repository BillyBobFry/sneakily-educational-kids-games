"""The original goblins: big ears, long noses and borrowed saucepans.

    python goblin.py        (needs `pip install bpy`)
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from folk import *
from clips import Moves

NECK = 0.8
RIG = humanoid(
    hip=(0, 0, 0.36), spine=(0, 0.01, 0.46), chest=(0, 0.02, 0.6), neck=(0, -0.03, NECK),
    shoulder=(0.225, 0.0, 0.72), elbow=(0.385, 0.02, 0.565), hand=(0.56, 0, 0.4),
    thigh=(0.12, 0, 0.35), knee=(0.14, -0.012, 0.22), ankle=(0.15, 0.02, 0.09),
)
at = RIG.at


def head():
    skull = egg((0.4, 0.34, 0.3), 30, 20, 2.15, (0, 0, 0.32))
    lumps = [
        skull,
        egg((0.32, 0.28, 0.17), 26, 16, 2.2, (0, -0.055, 0.12)),
        ball(1, 18, 12, loc=(0, -0.27, 0.45), size=(0.27, 0.09, 0.06)),
        ball(1, 14, 10, loc=(0.27, -0.16, 0.2), size=(0.11, 0.11, 0.09)),
        ball(1, 14, 10, loc=(-0.27, -0.16, 0.2), size=(0.11, 0.11, 0.09)),
    ]
    for s in (-1, 1):
        lumps.append(tube(curve([(s * 0.3, 0.04, 0.3), (s * 0.5, 0.06, 0.4), (s * 0.74, 0.1, 0.5), (s * 0.95, 0.15, 0.52)], 4), [0.1, 0.12, 0.135, 0.145, 0.15, 0.148, 0.14, 0.12, 0.1, 0.075, 0.045, 0.02, 0.004], 14, squash=0.42))
    # The ears are flat from front to back.
    face = melt(lumps, 0.02, 5, 2600, "face", m("goblin"))
    nose = tube(curve([(0, -0.27, 0.36), (0, -0.4, 0.34), (0, -0.55, 0.27), (0, -0.6, 0.17)], 5), [0.05, 0.058, 0.066, 0.072, 0.078, 0.083, 0.088, 0.092, 0.094, 0.093, 0.09, 0.083, 0.072, 0.055, 0.033, 0.0], 16, mat=m("goblin"))
    parts = [face, nose]
    parts += [ball(1, 10, 7, loc=(s * 0.055, -0.545, 0.2), size=(0.045, 0.05, 0.04), mat=m("goblin")) for s in (-1, 1)]
    parts += eye(face, 0.16, 0.36, 0.1, 1, 15, 0.36)
    parts += eye(face, -0.165, 0.365, 0.115, -1, 10, 0.5)
    parts += grin(face, 0.26, 0.105, 0.1, 0.075, [(-0.55, 0.026), (0.12, 0.03), (0.62, 0.024)], [(-0.42, 0.055), (0.45, 0.07)], 0.012)
    for s in (-1, 1):
        inner = tube(curve([(s * 0.42, -0.02, 0.37), (s * 0.6, -0.005, 0.445), (s * 0.82, 0.055, 0.5)], 4), [0.02, 0.05, 0.066, 0.072, 0.07, 0.06, 0.044, 0.024, 0.004], 10, mat=m("ear"), squash=0.4)
        parts.append(inner)
    # An earring, and a tuft of hair.
    parts.append(ring(0.05, 0.013, 16, 8, loc=(0.64, 0.06, 0.29), turn=(90, 0, 60), mat=m("gold")))
    for a, k in ((-24, 0.8), (0, 1), (24, 0.75)):
        tuft = tube(curve([(0, 0, 0), (0.0, 0.05, 0.1 * k), (0, 0.14, 0.17 * k)], 3), [0.036, 0.036, 0.032, 0.026, 0.018, 0.01, 0], 8, mat=m("mane"))
        parts.append(move(tuft, (0, 0.03, 0.59), (0, a, 0)))
    return [bind(move(o, at["head"]), "head") for o in parts]


def body():
    trunk = melt([
        egg((0.23, 0.215, 0.19), 26, 18, 2.1, (0, -0.02, 0.45)),
        egg((0.21, 0.165, 0.17), 26, 18, 2.1, (0, 0.02, 0.63)),
        tube([(0, 0.02, 0.7), (0, -0.02, 0.86)], [0.13, 0.11], 16),
    ], 0.022, 5, 1300, "trunk", m("goblin"))
    spread = along((0, 0, 0.36), (0, 0, 0.72), ["hips", 0.25, "spine", 0.62, "chest"], 0.4)
    bind(trunk, spread)
    # An open waistcoat, with a mend.
    bm = bmesh.new()
    grid = []
    for r, z, gap in ((0.185, 0.765, 62), (0.232, 0.72, 50), (0.245, 0.62, 33), (0.25, 0.52, 27), (0.262, 0.43, 25), (0.274, 0.345, 32)):
        g = math.radians(gap)
        grid.append([bm.verts.new((math.sin(a) * r, -math.cos(a) * r * 0.9 - 0.012, z + 0.012 * math.sin(a * 5) * (z < 0.4))) for a in [g + (TAU - 2 * g) * i / 26 for i in range(27)]])
    for a, b in zip(grid, grid[1:]):
        for i in range(26):
            bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    vest = make("vest", bm, m("team"), 60)
    modify(vest, "SOLIDIFY", thickness=0.03, offset=0)
    modify(vest, "BEVEL", width=0.009, segments=2)
    keep(shade(vest, 50))
    bind(vest, spread)
    patch = plate([(-0.05, -0.055), (0.055, -0.045), (0.05, 0.055), (-0.045, 0.05)], 0.012, m("patch"), loc=(0.02, 0, 0.52), bevel=0.004)
    wrap(patch, vest, 0.0, back=True)
    mend = stitches(vest, [(0.02 + x, 0.52 + z) for x, z in ((-0.05, 0.03), (0.05, 0.03), (0, -0.05), (0, 0.055))], 0.014, True)
    cloth = ragged(0.4, 0.16, 0.228, 0.3, 0.92, "hide", 9, 0.024, 3)

    def swing(p):
        k = 0.6 * smooth((0.38 - p.z) / 0.2)
        left = smooth(p.x / 0.26 + 0.5)
        return {"hips": 1 - k, "upperlegl": k * left, "upperlegr": k * (1 - left)}

    bind(cloth, swing)
    parts = [trunk, vest, cloth] + [bind(o, spread) for o in [patch] + mend]
    for z in (0.375, 0.41):
        parts.append(bind(ring(0.238, 0.02, 34, 8, loc=(0, -0.005, z), size=(1, 0.93, 1), mat=m("rope")), "hips"))
    parts.append(bind(ball(0.04, 12, 8, loc=(0.05, -0.235, 0.39), mat=m("rope")), "hips"))
    for x, z, lean in ((0.035, 0.31, 6), (0.075, 0.32, -14)):
        parts.append(bind(tube([(x, -0.245, 0.38), (x + 0.004, -0.268, z), (x + 0.01, -0.275, z - 0.05)], [0.014, 0.015, 0.02], 8, mat=m("rope")), "hips"))
    # A bone on a string round the neck.
    parts.append(bind(ring(0.16, 0.009, 28, 6, loc=(0, -0.02, 0.755), turn=(14, 0, 0), mat=m("leather_dark")), "chest"))
    for s in (-1, 1):
        parts.append(bind(lathe([(0.026, 0), (0.02, -0.03), (0, -0.075)], 10, loc=(s * 0.04, -0.178, 0.722), turn=(-14, 0, 0), mat=m("tooth")), "chest"))
    return parts


def limbs():
    s, e, h = at["upperarml"], at["lowerarml"], at["handl"]
    t, k, f = at["upperlegl"], at["lowerlegl"], at["footl"]
    way = (h - e).normalized()
    parts = [
        limb([s - (e - s) * 0.3, s, e, h], [0.075, 0.085, 0.07, 0.066], "goblin", along(s, h, ["upperarml", 0.5, "lowerarml"], 0.35)),
        limb([t + Vector((-0.02, 0, 0.03)), t - Vector((0, 0, 0.04)), k, f], [0.1, 0.1, 0.075, 0.07], "goblin", along(t, f, ["upperlegl", 0.5, "lowerlegl"], 0.35)),
    ]
    band = lathe([(0.082, -0.045), (0.096, -0.035), (0.1, 0.035), (0.086, 0.045)], 18, mat=m("leather"), smooth=50)
    band.data.transform(Matrix.Translation(e + (h - e) * 0.55) @ Vector((0, 0, 1)).rotation_difference(way).to_matrix().to_4x4())
    parts.append(bind(band, "lowerarml"))
    parts += fist(h, 1.0, "goblin")
    parts += bare_foot(f, 0.92, "goblin")
    return parts


def main():
    reset()
    left = limbs()
    parts = {"body": head() + body() + left + mirrored(left)}
    for i, thing in enumerate((gear.club_spiked, gear.club_bone, gear.axe)):
        parts[f"club{i}"] = held(thing(m, True), RIG, "handslotr", 0.8)
    parts["helmet0"] = held(gear.pot(m, True), RIG, "head", 0.76, 0.03)
    parts["helmet1"] = held(gear.horned_cap(m, True), RIG, "head", 0.8, 0.03)
    parts["shield0"] = held([move(o, (0, -0.16, 0)) for o in gear.buckler(m, True)], RIG, "handslotl", 0.72)
    moves = Moves(RIG, leg=0.23, lean=7, bounce=1.15, stance=0.03)
    save("foe", parts, RIG, moves.all("idle", "bored", "run", "chop", "air", "hit", "taunt", "cheer", "dazed"), 1024 if DRAFT else 2048, importance={"body": 1.35}, budget={"body": 6000})


if __name__ == "__main__":
    main()
