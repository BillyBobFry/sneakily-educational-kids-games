"""The original bridge, castle, islands and everything on them.

    python world.py        (needs `pip install bpy`)
"""

import math
import os
import random
import sys
import time

import bpy

import bmesh
from mathutils import Matrix, Vector, noise

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gear
import original
from original import *

FAR = {"reach": 1.5, "round_": 0.05}
original.LOOKS |= {
    "slab": ("#f0d6a6", "#dfb985", "stone", 0.8, 0.0, PLAIN, {"edge": 0.6, "bump": 0.9, "round_": 0.035, "scale": 0.7}),
    "slab2": ("#e6c595", "#cfa270", "stone", 0.8, 0.0, PLAIN, {"edge": 0.6, "bump": 0.9, "round_": 0.035, "scale": 0.7}),
    "slab3": ("#f7e4c0", "#e8c99a", "stone", 0.8, 0.0, PLAIN, {"edge": 0.6, "bump": 0.9, "round_": 0.035, "scale": 0.7}),
    "mortar": ("#b08c66", "#957150", "stone", 0.95, 0.0, PLAIN, {"edge": 0.0}),
    "wall": ("#cfc6e6", "#b0a4d2", "stone", 0.8, 0.0, PLAIN, FAR | {"edge": 0.6, "scale": 0.45}),
    "wall2": ("#bdb2dc", "#9c8fc6", "stone", 0.8, 0.0, PLAIN, FAR | {"edge": 0.6, "scale": 0.45}),
    "trimstone": ("#efe9fa", "#d4cbec", "stone", 0.75, 0.0, PLAIN, FAR | {"edge": 0.6, "scale": 0.45}),
    "block": ("#e8e2f2", "#cbc1e0", "stone", 0.75, 0.0, PLAIN, {"edge": 0.7, "round_": 0.05, "scale": 0.6}),
    "roof": ("#e2475a", "#bb2c50", "wood", 0.6, 0.0, PLAIN, FAR | {"edge": 0.7, "scale": 0.5}),
    "roof_blue": ("#4a8fe8", "#2f69c4", "wood", 0.6, 0.0, PLAIN, FAR | {"edge": 0.7, "scale": 0.5}),
    "roof_teal": ("#35b8a6", "#1f8f8c", "wood", 0.6, 0.0, PLAIN, FAR | {"edge": 0.7, "scale": 0.5}),
    "cloth_red": ("#ee3f5c", "#c9274c", "cloth", 0.85, 0.0, PLAIN, FAR),
    "cloth_gold": ("#ffc940", "#f2a82a", "cloth", 0.85, 0.0, PLAIN, FAR),
    "plaster": ("#fff3da", "#f2dcb4", "stone", 0.85, 0.0, PLAIN, FAR | {"scale": 0.4, "bump": 0.4}),
    "timber": ("#9a6238", "#754422", "wood", 0.75, 0.0, PLAIN, {"edge": 0.6, "round_": 0.03}),
    "wood_dark": ("#83502d", "#61371d", "wood", 0.72, 0.0, PLAIN, {"edge": 0.6, "bump": 0.9}),
    "window": ("#ffe08a", "#ffc850", None, 0.3, 0.0, (0, 0, 0, 0.45), {"edge": 0.0, "shadow": "#d98a3a"}),
    "dark": ("#3d3260", "#2c2349", None, 0.7, 0.0, PLAIN, {"edge": 0.0}),
    "grass": ("#8fd657", "#6cbf4c", "grass", 0.9, 0.0, PLAIN, FAR | {"edge": 0.25, "shadow": "#2f8f6a"}),
    "castle_grass": ("#8fd657", "#6cbf4c", "grass", 0.9, 0.0, PLAIN, FAR | {"edge": 0.25, "shadow": "#2f8f6a", "spots": [((0, -8.5, 0), (3.6, 9.5, 3), "#efcf95", 1.0), ((5.5, -3.2, 0), (2.2, 1.6, 2), "#e2cb84", 0.6)]}),
    "earth": ("#c98f63", "#a56a49", "stone", 0.9, 0.0, PLAIN, FAR | {"edge": 0.35, "scale": 0.35}),
    "cliff": ("#b6a4c9", "#8f7db0", "stone", 0.85, 0.0, PLAIN, FAR | {"edge": 0.6, "scale": 0.3}),
    "leaf": ("#6fcf4b", "#3fa648", "leaves", 0.85, 0.0, PLAIN, FAR | {"edge": 0.4, "shadow": "#1f6f5a"}),
    "leaf2": ("#a5dc4e", "#69bf45", "leaves", 0.85, 0.0, PLAIN, FAR | {"edge": 0.4, "shadow": "#2a7f56"}),
    "blossom": ("#ffa9c9", "#f97fae", "leaves", 0.85, 0.0, PLAIN, FAR | {"edge": 0.4, "shadow": "#a34a8f"}),
    "pine": ("#3fae6a", "#23875f", "leaves", 0.85, 0.0, PLAIN, FAR | {"edge": 0.5, "shadow": "#17566a"}),
    "snow": ("#ffffff", "#e8f0ff", "cloth", 0.8, 0.0, PLAIN, FAR | {"edge": 0.0, "shadow": "#8fa8e6"}),
    "cloud": ("#ffffff", "#f6f8ff", None, 1.0, 0.0, PLAIN, {"edge": 0.0, "shadow": "#b9c6f0", "reach": 1.2, "bump": 0.0}),
    "peak": ("#a99ad0", "#8779b8", "stone", 0.95, 0.0, PLAIN, {"edge": 0.5, "scale": 0.08, "reach": 5.0, "round_": 0.3}),
    "peak_green": ("#7fbf82", "#5fa67a", "grass", 0.95, 0.0, PLAIN, {"edge": 0.2, "scale": 0.3, "reach": 5.0}),
    "peak_snow": ("#ffffff", "#e8f0ff", None, 0.95, 0.0, PLAIN, {"edge": 0.0, "shadow": "#8fa8e6", "reach": 5.0}),
    "flower_red": ("#ff5470", None, None, 0.7, 0.0, PLAIN, {}),
    "flower_white": ("#ffffff", None, None, 0.7, 0.0, PLAIN, {}),
}
m = look
SEA = -3.2


def rock(size, seed, mat="cliff", loc=(0, 0, 0), squash=0.8, points=22, turn=0):
    """A chunky boulder: the shape you'd get by stretching a sheet over some random points."""
    r = random.Random(seed)
    bm = bmesh.new()
    for _ in range(points):
        a, b = r.uniform(0, TAU), r.uniform(-0.5, 1)
        k = math.sqrt(1 - b * b) * r.uniform(0.75, 1)
        bm.verts.new((math.cos(a) * k * size, math.sin(a) * k * size, b * size * squash))
    made = bmesh.ops.convex_hull(bm, input=bm.verts)
    bmesh.ops.delete(bm, geom=list({g for g in made["geom_interior"] + made["geom_unused"] if isinstance(g, bmesh.types.BMVert)}), context="VERTS")
    bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(14), verts=bm.verts, edges=bm.edges)
    bevel_all(bm, size * 0.09, 2, 18)
    bm.transform(place(loc, (0, 0, turn)))
    return make("rock", bm, m(mat), 40)


def land(radius, depth, seed=1, loc=(0, 0, 0), wobble=0.12, sides_=40, top="grass", dome_=0.0, stretch=(1, 1), lip=0.32):
    """An island: a grassy top that hangs over cliffs of earth and rock."""
    r = random.Random(seed)
    shift = r.uniform(0, 100)

    def edge(a, k=1.0, z=0.0):
        n = noise.noise((math.cos(a) * 1.3 + shift, math.sin(a) * 1.3, z * 0.35)) * wobble * 1.9 + noise.noise((math.cos(a) * 4 + shift, math.sin(a) * 4, z)) * wobble * 0.5
        return radius * k * (1 + n)

    def shell(rows, mat, close_top=False, flutter=0.0, smooth_=50):
        bm = bmesh.new()
        rings = []
        for k, z, jag in rows:
            ring_ = []
            for i in range(sides_):
                a = i / sides_ * TAU
                e = edge(a, k, z * jag)
                drop = flutter * (0.5 + 0.5 * math.sin(a * 13 + shift)) * (1 if (k, z, jag) == rows[0] else 0)
                ring_.append(bm.verts.new((math.cos(a) * e * stretch[0], math.sin(a) * e * stretch[1], z - drop)))
            rings.append(ring_)
        for a, b in zip(rings, rings[1:]):
            for i in range(sides_):
                j = (i + 1) % sides_
                bm.faces.new((a[i], a[j], b[j], b[i]))
        if close_top:
            hub = bm.verts.new((0, 0, rows[-1][1] + dome_ * 0.1))
            for i in range(sides_):
                bm.faces.new((rings[-1][i], rings[-1][(i + 1) % sides_], hub))
        return make("land", bm, m(mat), smooth_)

    steps = max(3, int(depth / 0.7))
    cliffs = []
    for i in range(steps + 1):
        t = i / steps
        cliffs.append((1.06 - 0.13 * t if t > 0 else 1.1, -depth * (1 - t) - 0.1, 1.0))
        if 0 < i < steps:
            cliffs.append((1.0 - 0.13 * t, -depth * (1 - t) - 0.02, 1.0))
    base = shell(cliffs, "earth", smooth_=35)
    turf = shell([(0.965, -lip, 0), (1.0, -lip * 0.8, 0), (1.01, -lip * 0.35, 0), (0.985, -0.05, 0), (0.93, 0.0, 0), (0.7, dome_ * 0.5, 0), (0.35, dome_ * 0.9, 0)], top, True, lip * 0.75, 60)
    parts = [base, turf]
    # Boulders round the shore.
    for i in range(max(4, int(radius * 1.6))):
        a = r.uniform(0, TAU)
        e = edge(a, 1.0)
        s = r.uniform(0.35, 0.75) * min(1.5, 0.6 + radius * 0.1)
        parts.append(rock(s, seed * 31 + i, loc=(math.cos(a) * e * stretch[0], math.sin(a) * e * stretch[1], -depth + s * 0.3), turn=r.uniform(0, 360)))
    for o in parts:
        move(o, loc)
    return parts


def tree(x, y, z, size=1.0, seed=1, mat="leaf"):
    r = random.Random(seed)
    trunk = tube(curve([(0, 0, -0.1), (0.03, 0, 0.35), (-0.03, 0.02, 0.8), (0, 0, 1.15)], 3), [0.2, 0.15, 0.125, 0.115, 0.11, 0.105, 0.1, 0.1, 0.09, 0.08], 9, mat=m("timber"))
    clumps = [ball(1, 14, 10, loc=(0, 0, 1.55), size=(0.62, 0.6, 0.55))]
    for i in range(6):
        a = i / 6 * TAU + r.uniform(-0.3, 0.3)
        s = r.uniform(0.32, 0.44)
        clumps.append(ball(s, 12, 8, loc=(math.cos(a) * 0.46, math.sin(a) * 0.46, 1.28 + r.uniform(-0.05, 0.32))))
    clumps.append(ball(0.42, 12, 8, loc=(r.uniform(-0.15, 0.15), 0, 2.0)))
    crown = melt(clumps, 0.1, 2, 460, mat=m(mat))
    warp(crown, lambda p: p + (p - Vector((0, 0, 1.5))).normalized() * noise.noise(p * 3.2 + Vector((seed, 0, 0))) * 0.13)
    shade(crown, 80)
    return [move(o, (x, y, z), (0, 0, r.uniform(0, 360)), size) for o in (trunk, crown)]


def pine(x, y, z, size=1.0, seed=1, mat="pine", snow=False):
    r = random.Random(seed)
    parts = [lathe([(0.16, -0.1), (0.11, 0.5)], 8, mat=m("timber"))]
    for k, (low, high, wide) in enumerate(((0.35, 1.25, 0.74), (0.85, 1.75, 0.58), (1.35, 2.4, 0.42))):
        bm = bmesh.new()
        n = 18
        rings = []
        for t, f in ((0.0, 0.82), (0.0, 1.0), (0.35, 0.66), (0.7, 0.3)):
            row = []
            for i in range(n):
                a = i / n * TAU + k
                jag = 1 + (0.13 if i % 3 == 0 else -0.05) * (1 - t)
                sag = -0.09 * (1 if i % 3 == 0 else 0) * (1 - t)
                row.append(bm.verts.new((math.cos(a) * wide * f * jag, math.sin(a) * wide * f * jag, low + (high - low) * t + sag + (0.07 if f == 0.82 else 0))))
            rings.append(row)
        tip = bm.verts.new((0, 0, high))
        for a, b in zip(rings, rings[1:]):
            for i in range(n):
                bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
        for i in range(n):
            bm.faces.new((rings[-1][i], rings[-1][(i + 1) % n], tip))
        bm.faces.new(rings[0])
        parts.append(make("pine", bm, m(mat), 45))
        if snow and k == 2:
            parts.append(lathe([(0.2, high - 0.42), (0.16, high - 0.36), (0, high + 0.03)], 12, mat=m("snow")))
    return [move(o, (x, y, z), (0, 0, r.uniform(0, 360)), size) for o in parts]


def bush(x, y, z, size=0.5, seed=1, mat="leaf2"):
    clumps = [ball(1, 12, 8, loc=(dx, dy, dz), size=s) for dx, dy, dz, s in ((0, 0, 0.45, 0.6), (0.5, 0.1, 0.3, 0.42), (-0.48, 0, 0.32, 0.45), (0.05, -0.35, 0.28, 0.4))]
    return [move(melt(clumps, 0.12, 2, 180, mat=m(mat)), (x, y, z), (0, 0, seed * 70), size)]


def tufts(spots, z=0.0, seed=3):
    """Little sprigs of grass and flowers."""
    r = random.Random(seed)
    parts = []
    for x, y in spots:
        for i in range(3):
            a = r.uniform(0, TAU)
            parts.append(lathe([(0.055, 0), (0.04, 0.16), (0, r.uniform(0.26, 0.38))], 4, loc=(x + math.cos(a) * 0.09, y + math.sin(a) * 0.09, z - 0.02), turn=(math.sin(a) * -20, math.cos(a) * 20, 0), mat=m("leaf2"), smooth=60))
        if r.random() < 0.6:
            parts.append(ball(0.075, 8, 5, loc=(x + 0.12, y - 0.05, z + 0.24), size=(1, 1, 0.7), mat=m(r.choice(("flower_red", "flower_white", "cloth_gold")))))
    return parts


# ---- Building ----


def bricks_round(cx, cy, r, z0, z1, count, seed, mat="trimstone", size=0.3):
    """Odd bricks standing proud of a round wall."""
    k = random.Random(seed)
    parts = []
    for i in range(count):
        a, z = k.uniform(0, TAU), k.uniform(z0, z1)
        w = size * k.uniform(0.8, 1.3)
        rr = r(z) if callable(r) else r
        parts.append(box((w, 0.1, size * 0.52), loc=(cx + math.cos(a) * rr, cy + math.sin(a) * rr, z), turn=(0, 0, math.degrees(a) + 90), mat=m(k.choice((mat, "wall2"))), bevel=0.03, segments=1))
    return parts


def bricks_flat(x0, x1, y, z0, z1, count, seed, size=0.32, mat="trimstone"):
    k = random.Random(seed)
    return [box((size * k.uniform(0.8, 1.3), 0.1, size * 0.52), loc=(k.uniform(x0, x1), y, k.uniform(z0, z1)), mat=m(k.choice((mat, "wall2"))), bevel=0.03) for _ in range(count)]


def roof(cx, cy, z, r, h, mat="roof", n=22, layers=6):
    """A pointed roof in overlapping rows of tiles."""
    profile = []
    for i in range(layers):
        t0, t1 = i / layers, (i + 1) / layers
        f = lambda t: r * ((1 - t) ** 0.88) * (1 + 0.16 * (1 - t) ** 6)
        profile += [(f(t0), z + h * t0), (f(t1) + r * 0.035, z + h * t1)]
    cone = lathe([(r * 0.8, z + 0.03)] + profile[:-1] + [(0, z + h)], n, loc=(cx, cy, 0), mat=m(mat), smooth=28)
    # Scallop the bottom edge of each row.
    def scallop(p):
        a = math.atan2(p.y - cy, p.x - cx)
        return Vector((p.x, p.y, p.z - 0.05 * r * abs(math.sin(a * n / 4))))
    warp(cone, scallop)
    return [cone, ball(r * 0.09 + 0.05, 12, 8, loc=(cx, cy, z + h + 0.02), mat=m("gold")), lathe([(0.035, 0), (0.05, 0.12), (0, 0.42)], 8, loc=(cx, cy, z + h + 0.06), mat=m("gold"))]


def pennant(x, y, z, size=1.0, mat="cloth_red", way=1):
    pole = cyl(0.03 * size, 1.1 * size, sides=6, loc=(x, y, z + 0.55 * size), mat=m("gold"))
    n = 8
    top = [(i / n * 0.95 * size, (1.02 - 0.16 * i / n) * size + math.sin(i / n * 7) * 0.045 * size) for i in range(n + 1)]
    low = [(i / n * 0.95 * size, (0.5 + 0.2 * i / n) * size + math.sin(i / n * 7) * 0.045 * size) for i in range(n + 1)]
    flag = plate(top + low[::-1], 0.035 * size, m(mat), smooth=60)
    modify(flag, "TRIANGULATE")
    warp(flag, lambda p: Vector((p.x * way + x, p.y + y + math.sin(p.x / size * 6) * 0.09 * size * p.x / size, p.z + z)))
    return [pole, flag]


def banner(x, y, z, w, h, mat="cloth_red", star_="cloth_gold"):
    """A long cloth hanging on a wall that faces -y."""
    n = 6
    outline = [(-w / 2, z), (w / 2, z)] + [(w / 2, z - h * i / n) for i in range(1, n + 1)] + [(0, z - h * 0.84)] + [(-w / 2, z - h * i / n) for i in range(n, 0, -1)]
    cloth = plate(outline, 0.05, m(mat), smooth=60)
    warp(cloth, lambda p: Vector((p.x + x, p.y + y - 0.03 * math.sin(p.z * 3), p.z)))
    emblem = plate(star(5, w * 0.3, w * 0.14, z - h * 0.42), 0.05, m(star_), loc=(x, y - 0.045, 0), bevel=0.01)
    rod = cyl(0.045, w * 1.2, sides=8, loc=(x, y - 0.02, z + 0.02), turn=(0, 90, 0), mat=m("gold"))
    return [cloth, emblem, rod]


def arch(w, h, n=8):
    """The outline of a round-topped window, standing on the origin."""
    r = w / 2
    return [(r, 0)] + [(math.cos(a) * r, h - r + math.sin(a) * r) for a in [i / n * math.pi for i in range(n + 1)]] + [(-r, 0)]


def window(x, y, z, w, h, facing=0.0, glass="window", frame="trimstone"):
    """`facing` turns it away from -y, in degrees, about the vertical."""
    outer = plate([(px * 1.45, pz * 1.16 - h * 0.07) for px, pz in arch(w, h)], 0.16, m(frame), bevel=0.02)
    pane = plate(arch(w, h), 0.2, m(glass))
    bars = [box((0.04, 0.22, h * 0.94), loc=(0, 0, h * 0.48), mat=m("dark")), box((w * 0.95, 0.22, 0.04), loc=(0, 0, h * 0.5), mat=m("dark"))] if glass == "window" else []
    sill = box((w * 1.75, 0.26, 0.09), loc=(0, -0.03, -0.06), mat=m(frame), bevel=0.02)
    return [move(o, (x, y, z), (0, 0, facing)) for o in [outer, pane, sill] + bars]


def battlements(cx, cy, r, z, n, mat="wall", size=(0.36, 0.26, 0.42)):
    parts = [lathe([(r * 0.8, z - 0.42), (r * 0.86, z - 0.36), (r * 1.03, z - 0.05), (r * 1.06, z), (r * 1.06, z + 0.18), (r * 0.86, z + 0.18), (r * 0.86, z + 0.04), (0, z + 0.04)], 24, loc=(cx, cy, 0), mat=m(mat), smooth=35)]
    for i in range(n):
        a = i / n * TAU
        parts.append(box(size, loc=(cx + math.cos(a) * r * 0.965, cy + math.sin(a) * r * 0.965, z + 0.16 + size[2] / 2), turn=(0, 0, math.degrees(a) + 90), mat=m("trimstone"), bevel=0.035))
    return parts


def tower(cx, cy, r, h, roof_r=None, roof_h=2.4, seed=1, mat="wall", roof_mat="roof", merlons=9, brick=14, base=0.0):
    wide = lambda z: r * (1.13 - 0.13 * smooth((z - base) / (h * 0.35)))
    parts = [
        lathe([(r * 1.2, base - 0.1), (r * 1.2, base + 0.22), (r * 1.12, base + 0.32), (wide(base + h * 0.2), base + h * 0.2), (wide(base + h * 0.4), base + h * 0.4), (r * 0.98, base + h * 0.75), (r, base + h)], 26, loc=(cx, cy, 0), mat=m(mat), smooth=40),
        lathe([(r * 1.0, -0.07), (r * 1.09, -0.05), (r * 1.09, 0.06), (r, 0.09)], 26, loc=(cx, cy, base + h * 0.6), mat=m("trimstone"), smooth=30),
    ]
    parts += battlements(cx, cy, r * 1.12, base + h, merlons)
    parts += bricks_round(cx, cy, lambda z: wide(z) - 0.025, base + 0.5, base + h * 0.9, brick, seed)
    if roof_r:
        parts.append(lathe([(roof_r * 0.74, 0), (roof_r * 0.74, 0.6)], 20, loc=(cx, cy, base + h + 0.05), mat=m(mat)))
        parts += roof(cx, cy, base + h + 0.6, roof_r, roof_h, roof_mat)
    return parts


def wall(x0, x1, y, h, thick=0.9, seed=1, merlon=0.42):
    w = x1 - x0
    cx = (x0 + x1) / 2
    parts = [
        box((w, thick, h), loc=(cx, y, h / 2), mat=m("wall")),
        box((w, thick + 0.24, 0.3), loc=(cx, y, 0.13), mat=m("wall2"), bevel=0.05),
        box((w, thick + 0.28, 0.2), loc=(cx, y, h), mat=m("trimstone"), bevel=0.05),
    ]
    n = max(2, round(w / (merlon * 1.9)))
    for i in range(n):
        parts.append(box((merlon, 0.3, 0.46), loc=(x0 + w * (i + 0.5) / n, y - thick / 2, h + 0.3), mat=m("trimstone"), bevel=0.04))
    parts += bricks_flat(x0 + 0.3, x1 - 0.3, y - thick / 2 - 0.02, 0.5, h - 0.35, int(w * 3), seed)
    return parts


# ---- The bridge ----


def deck():
    r = random.Random(7)
    parts = [box((7.7, 4.0, 0.34), loc=(0, 2, -0.24), mat=m("mortar"))]
    # Rows of slabs, one unit deep, whose joins don't line up.
    for row in range(4):
        cuts = [-3.42]
        x = -3.42
        while True:
            x += r.uniform(0.95, 1.65)
            if x > 3.42 - 0.85:
                break
            cuts.append(x)
        cuts.append(3.42)
        for a, b in zip(cuts, cuts[1:]):
            lift = r.uniform(-0.018, 0.0)
            tip = (r.uniform(-0.5, 0.5), r.uniform(-0.5, 0.5), 0)
            parts.append(box((b - a - 0.055, 0.945, 0.24), loc=((a + b) / 2, row + 0.5, -0.12 + lift), turn=tip, mat=m(r.choice(("slab", "slab", "slab2", "slab3"))), bevel=0.045, segments=2))
    for s in (-1, 1):
        for k in range(2):
            parts.append(box((0.5, 1.95, 0.34), loc=(s * 3.68, 1 + 2 * k, -0.13), mat=m(("slab3", "slab")[k]), bevel=0.05, segments=2))
        # The side: courses of stone over a line of corbels.
        for j in range(2):
            for k in range(3):
                w = 4 / 3
                parts.append(box((0.3, w - 0.05, 0.4), loc=(s * (3.66 - 0.05 * j), (k + 0.5) * w - (0.0 if j else 0.0), -0.52 - j * 0.42), mat=m(r.choice(("slab", "slab2"))), bevel=0.04))
        for k in range(4):
            parts.append(box((0.42, 0.42, 0.36), loc=(s * 3.72, k + 0.5, -1.3), mat=m("slab3"), bevel=0.05))
    parts.append(box((7.3, 4.0, 0.9), loc=(0, 2, -0.8), mat=m("mortar")))
    return parts


def rail():
    """Runs from y = 0 to 4, along x = 0."""
    r = random.Random(3)
    parts = [box((0.34, 4, 0.5), loc=(0, 2, 0.25), mat=m("mortar"))]
    for j in range(2):
        edges = [0.0, 0.8, 1.7, 2.45, 3.3, 4.0] if j else [0.0, 1.1, 2.0, 2.9, 4.0]
        for a, b in zip(edges, edges[1:]):
            parts.append(box((0.44, b - a - 0.035, 0.235), loc=(0, (a + b) / 2, 0.125 + j * 0.25), mat=m(r.choice(("slab", "slab2", "slab3"))), bevel=0.035))
    for k in range(4):
        parts.append(box((0.6, 0.97, 0.15), loc=(0, k + 0.5, 0.56), mat=m("slab3"), bevel=0.05, segments=2))
    for y in (0.5, 1.5, 2.5, 3.5):
        parts.append(box((0.42, 0.5, 0.3), loc=(0, y, 0.75), mat=m("slab"), bevel=0.055, segments=2))
    return parts


def lamp():
    parts = [
        box((0.74, 0.74, 0.3), loc=(0, 0, 0.12), mat=m("slab3"), bevel=0.06, segments=2),
        box((0.58, 0.58, 1.15), loc=(0, 0, 0.75), mat=m("slab"), bevel=0.06, segments=2, taper=(0.9, 0.9)),
        box((0.72, 0.72, 0.18), loc=(0, 0, 1.38), mat=m("slab3"), bevel=0.06, segments=2),
        box((0.52, 0.52, 0.14), loc=(0, 0, 1.52), mat=m("slab2"), bevel=0.05),
        lathe([(0.1, 1.55), (0.07, 1.68), (0.1, 1.76), (0.26, 1.86), (0.34, 2.02), (0.35, 2.08), (0.29, 2.08), (0.2, 1.94), (0, 1.9)], 16, mat=m("iron"), smooth=45),
        ring(0.345, 0.032, 18, 8, loc=(0, 0, 2.06), mat=m("gold")),
    ]
    for i in range(6):
        a = i / 6 * TAU
        parts.append(lathe([(0.03, 0), (0.035, 0.1), (0, 0.24)], 6, loc=(math.cos(a) * 0.345, math.sin(a) * 0.345, 2.06), mat=m("iron")))
    for x, y, h, w in ((0, 0, 0.62, 0.2), (0.12, 0.05, 0.4, 0.12), (-0.11, -0.05, 0.44, 0.12), (0.02, -0.12, 0.34, 0.1)):
        line = curve([(x, y, 1.98), (x * 1.3, y, 1.98 + h * 0.45), (x * 0.5, y + 0.03, 1.98 + h)], 4)
        parts.append(tube(line, [w * math.sin(math.pi * min(1, 0.3 + 0.7 * i / (len(line) - 1))) for i in range(len(line) - 1)] + [0], 9, mat=m("flame" if h < 0.6 else "flame_core")))
    return parts


def pier():
    parts = []
    for s in (-1, 1):
        n = 10
        parts.append(lathe([(1.0, -5.0), (1.0, -3.3), (0.92, -3.2), (0.74, -2.9), (0.68, -1.9), (0.82, -1.5), (0.95, -1.25), (0.95, -0.95)], n, loc=(s * 2.7, 0, 0), mat=m("slab2"), smooth=30))
        parts.append(lathe([(0.7, -0.09), (0.83, -0.07), (0.83, 0.07), (0.7, 0.09)], n, loc=(s * 2.7, 0, -2.2), mat=m("slab3"), smooth=30))
        parts += bricks_round(s * 2.7, 0, 0.7, -2.8, -1.7, 6, 5 + s, "slab3", 0.34)
    # An arch between them.
    line = [(math.cos(a) * 2.1, -2.75 + math.sin(a) * 1.65) for a in [i / 12 * math.pi for i in range(13)]]
    parts.append(plate([(-2.6, -2.8), (-2.6, -1), (2.6, -1), (2.6, -2.8)] + line, 0.8, m("slab"), smooth=30))
    return parts


def divider():
    """One unit of fence, from y = 0 to 1."""
    parts = [
        box((0.15, 0.17, 0.82), loc=(0, 0.5, 0.4), mat=m("timber"), bevel=0.03, segments=2),
        lathe([(0.115, 0), (0.115, 0.05), (0, 0.17)], 4, loc=(0, 0.5, 0.8), turn=(0, 0, 45), mat=m("wood_dark"), smooth=20),
    ]
    for z, lean in ((0.3, 1.2), (0.58, -1.5)):
        parts.append(box((0.08, 1.0, 0.13), loc=(0, 0.5, z), turn=(0, 0, 0), mat=m("wood"), bevel=0.02))
        parts += [ball(0.026, 8, 5, loc=(s * 0.082, 0.5, z), mat=m("iron")) for s in (-1, 1)]
    return parts


def post():
    """Holds up one end of a gate's banner. The bar goes through at 2.95."""
    parts = [
        box((0.6, 0.6, 0.26), loc=(0, 0, 0.12), mat=m("slab3"), bevel=0.06, segments=2),
        box((0.46, 0.46, 0.3), loc=(0, 0, 0.38), mat=m("slab"), bevel=0.05, segments=2),
        box((0.25, 0.25, 2.75), loc=(0, 0, 1.8), mat=m("timber"), bevel=0.04, segments=2),
        lathe([(0.25, 3.14), (0.27, 3.18), (0.27, 3.25), (0.2, 3.28), (0, 3.5)], 4, turn=(0, 0, 45), mat=m("gold"), smooth=20),
    ]
    for z in (0.62, 2.62):
        parts.append(box((0.31, 0.31, 0.11), loc=(0, 0, z), mat=m("iron"), bevel=0.02))
    for i in range(4):
        parts.append(ring(0.165, 0.026, 12, 6, loc=(0, 0, 2.78 + i * 0.05), mat=m("rope")))
    return parts


def block():
    """One block of the castle's wall: 1.06 wide, 0.73 tall."""
    parts = [
        box((1.04, 0.95, 0.71), mat=m("block"), bevel=0.085, segments=3),
        box((0.74, 0.08, 0.42), loc=(0, -0.462, 0), mat=m("wall2"), bevel=0.03, segments=2),
    ]
    parts.append(plate([(0, 0.15), (0.17, 0), (0, -0.15), (-0.17, 0)], 0.09, m("trimstone"), loc=(0, -0.49, 0), bevel=0.02, segments=2))
    return parts


# ---- The castle ----


def castle_walls():
    parts = []
    for s in (-1, 1):
        parts += tower(s * 4.35, 0.4, 1.12, 4.1, 1.35, 2.5, 11 + s, merlons=10, brick=16)
        parts += window(s * 4.35, 0.4 - 1.13, 2.75, 0.44, 0.82)
        parts += banner(s * 4.35, 0.4 - 1.31, 2.15, 0.78, 1.5)
        lo, hi = sorted((s * 5.4, s * 8.7))
        parts += wall(lo, hi, 1.0, 2.6, seed=20 + s)
        parts += tower(s * 9.6, 1.6, 0.95, 3.2, 1.15, 2.0, 31 + s, merlons=8, brick=10)
        parts += window(s * 9.6, 1.6 - 0.98, 2.1, 0.34, 0.62)
    return parts


def keep_():
    y = 6.4
    parts = []
    # A broad hall, with a door.
    parts += [
        box((6.4, 4.2, 4.6), loc=(0, y, 2.3), mat=m("wall")),
        box((6.75, 4.55, 0.45), loc=(0, y, 0.2), mat=m("wall2"), bevel=0.07),
        box((6.75, 4.55, 0.32), loc=(0, y, 4.6), mat=m("trimstone"), bevel=0.07),
    ]
    for i in range(8):
        parts.append(box((0.46, 0.34, 0.55), loc=(-2.95 + i * 5.9 / 7, y - 2.15, 5.0), mat=m("trimstone"), bevel=0.05))
    parts += bricks_flat(-2.9, 2.9, y - 2.12, 0.6, 4.2, 26, 41, 0.4)
    gate = [(px * 2.1, pz * 2.6) for px, pz in arch(1, 1)]
    parts.append(plate([(x * 1.28, z * 1.13) for x, z in gate], 0.5, m("trimstone"), loc=(0, y - 2.1, 0), bevel=0.06, segments=2))
    parts.append(plate(gate, 0.6, m("wood_dark"), loc=(0, y - 2.1, 0)))
    for x in (-0.66, -0.22, 0.22, 0.66):
        parts.append(box((0.05, 0.66, 2.3), loc=(x, y - 2.1, 1.15), mat=m("dark")))
    for z in (0.65, 1.6):
        parts.append(box((1.95, 0.68, 0.13), loc=(0, y - 2.1, z), mat=m("iron"), bevel=0.02))
    for s in (-1, 1):
        parts += tower(s * 3.3, y - 1.9, 0.95, 6.3, 1.2, 2.5, 51 + s, merlons=9, brick=16)
        parts += window(s * 3.3, y - 1.9 - 0.98, 4.5, 0.36, 0.72)
        parts += banner(s * 1.95, y - 2.24, 4.1, 0.85, 2.0)
        parts += tower(s * 3.2, y + 2.0, 0.85, 7.4, 1.1, 2.4, 61 + s, merlons=8, brick=8)
    # The great tower.
    parts += tower(0, y + 0.3, 1.75, 9.0, 2.15, 3.7, 71, merlons=13, brick=34)
    for s in (-24, 24):
        a = math.radians(s)
        parts += window(math.sin(a) * 1.75, y + 0.3 - math.cos(a) * 1.75, 7.0, 0.46, 0.95, s)
    parts += window(0, y + 0.3 - 1.8, 5.3, 0.6, 0.6, 0, "window")
    parts += tower(1.9, y + 0.0, 0.62, 2.9, 0.85, 1.9, 81, merlons=7, brick=5, base=6.0)
    parts.append(lathe([(0.0, 5.0), (0.62, 6.05)], 18, loc=(1.9, y, 0), mat=m("wall2")))
    parts += pennant(0, y + 0.3, 13.6, 1.5)
    return parts


def island_():
    r = random.Random(12)
    parts = land(13.0, 3.7, 5, wobble=0.07, sides_=64, top="castle_grass", dome_=0.0)
    parts += land(4.6, 3.3, 8, (-11.4, 3, -0.7), 0.13, 28)
    parts += land(5.0, 3.2, 3, (11.6, 5, -0.8), 0.13, 28)
    parts += land(3.8, 2.8, 9, (9.6, -5.5, -1.2), 0.14, 24)
    parts += land(3.5, 2.7, 12, (-9.8, -6, -1.3), 0.14, 24)
    for x, y, z, s, kind in ((-12.4, 3.4, -0.7, 1.5, "leaf"), (-10.6, 5.2, -0.7, 1.8, "leaf2"), (-9.3, 2.0, 0, 1.2, "leaf"), (12.6, 4.6, -0.8, 1.7, "leaf"), (10.8, 6.8, -0.8, 1.4, "blossom"), (10.4, -6.2, -1.2, 1.35, "blossom"), (-10.5, -6.6, -1.3, 1.4, "leaf2"), (-8.6, -1.2, 0, 1.25, "blossom")):
        parts += tree(x, y, z, s, int(x * 7 + y * 3), kind)
    for x, y, z, s in ((-13.6, 1.6, -0.7, 1.3), (13.9, 6.6, -0.8, 1.5), (13.4, 2.8, -0.8, 1.2), (8.6, -4.0, 0, 1.1), (9.6, -2.6, 0, 1.4)):
        parts += pine(x, y, z, s, int(x * 5))
    for i, (x, y, s) in enumerate(((7.4, -5.6, 0.75), (-7.4, -6.6, 0.85), (-5.9, -8.4, 0.6), (6.2, -8.6, 0.5), (-10.9, -1, 0.6), (11.2, 0.4, 0.7))):
        parts.append(rock(s, 90 + i, loc=(x, y, 0.05), turn=i * 50))
    for i, (x, y, s) in enumerate(((-6.6, -1.0, 0.8), (6.9, -0.6, 0.75), (8.0, -7.0, 0.6), (-8.4, -5.0, 0.7), (4.6, -10.4, 0.6), (-4.7, -10.6, 0.55))):
        parts += bush(x, y, 0, s, i)
    parts += tufts([(r.choice((-1, 1)) * r.uniform(4.2, 9.5), -r.uniform(1.0, 9.0)) for _ in range(26)], 0, 5)
    # A camp outside the walls: a tent, a fire, and barrels.
    tx, ty = -6.7, -3.6
    tent = lathe([(1.35, 0), (1.3, 0.7), (1.5, 0.78), (0.6, 1.55), (0, 2.1)], 12, loc=(tx, ty, 0), mat=m("cloth_red"), smooth=30)
    tent.data.materials.append(m("cream"))
    for p in tent.data.polygons:
        a = math.atan2(p.center.y - ty, p.center.x - tx)
        if int((a + math.pi) / TAU * 12 + 0.01) % 2:
            p.material_index = 1
    parts += [tent, plate([(-0.42, 0), (0.42, 0), (0, 1.15)], 0.1, m("dark"), loc=(tx + 0.42, ty - 1.24, 0), turn=(-3, 0, 18))]
    parts += pennant(tx, ty, 2.05, 0.8, "cloth_gold")
    for x, y, s in ((6.0, -3.1, 1), (6.75, -3.5, 1.05), (6.35, -2.4, 0.95)):
        parts.append(lathe([(0.27, 0), (0.34, 0.25), (0.36, 0.45), (0.34, 0.65), (0.27, 0.9), (0.22, 0.88)], 14, loc=(x, y, 0), size=s, mat=m("wood"), smooth=50))
        parts += [lathe([(0.345, 0), (0.365, 0.01), (0.365, 0.08), (0.345, 0.09)], 14, loc=(x, y, z * s), size=s, mat=m("iron")) for z in (0.17, 0.64)]
    parts += [box((0.85, 0.85, 0.75), loc=(7.6, -2.6, 0.37), turn=(0, 0, 18), mat=m("wood_dark"), bevel=0.03)]
    return parts


# ---- Islands along the way ----


def isle_spire():
    parts = land(3.3, 1.7, 3, (0, 0, 1.6), 0.18, 30)
    for i, (x, y, z, s) in enumerate(((0.2, 0.3, 2.0, 1.75), (-1.2, 0.6, 1.8, 1.15), (1.3, 0.8, 1.7, 1.0))):
        o = rock(s, 40 + i, squash=1.7 if i == 0 else 1.25, points=30, loc=(x, y, z), turn=i * 70)
        parts.append(o)
        top = max(w.co.z for w in o.data.vertices)
        parts.append(egg((s * 0.42, s * 0.4, 0.16), 16, 8, 2, (x, y, top - 0.02), m("grass")))
    parts += pine(0.2, 0.3, 4.75, 0.85, 1) + pine(-1.9, -0.9, 1.6, 1.0, 2) + pine(1.9, -0.7, 1.6, 1.2, 3) + pine(-0.6, -1.9, 1.6, 0.8, 4)
    parts += bush(0.9, -1.8, 1.6, 0.6, 2)
    return parts + tufts([(1.6, -1.8), (-1.6, -1.8), (-2.3, 0.4)], 1.6)


def isle_mill():
    parts = land(3.4, 1.5, 4, (0, 0, 1.4), 0.15, 30, dome_=0.1)
    parts += [
        lathe([(1.02, 1.3), (1.05, 1.6), (0.92, 1.68), (0.72, 3.5), (0.78, 3.56), (0.78, 3.68), (0.66, 3.7)], 18, mat=m("plaster"), smooth=35),
        lathe([(1.0, 1.35), (1.1, 1.4), (1.08, 1.75), (0.95, 1.8)], 18, mat=m("wall"), smooth=35),
    ]
    parts += roof(0, 0, 3.68, 0.98, 1.25, "roof_blue", 18, 4)
    parts += window(0, -0.83, 2.6, 0.32, 0.5) + [plate([(x * 0.62, z * 1.0) for x, z in arch(1, 1)], 0.2, m("wood_dark"), loc=(0, -0.96, 1.42))]
    hub = Vector((0, -1.0, 3.35))
    parts.append(cyl(0.13, 0.5, sides=12, loc=hub, turn=(90, 0, 0), mat=m("wood_dark")))
    for i in range(4):
        blade = [box((0.09, 0.07, 1.95), loc=(0, 0, 1.0), mat=m("timber"), bevel=0.015), plate([(0.06, 0.45), (0.5, 0.5), (0.5, 1.9), (0.06, 1.95)], 0.05, m("cream"))]
        blade += [box((0.46, 0.08, 0.05), loc=(0.27, 0, z), mat=m("timber")) for z in (0.5, 0.97, 1.44, 1.9)]
        parts += [move(o, hub + Vector((0, -0.2, 0)), (0, i * 90 + 24, 0)) for o in blade]
    parts += tree(2.1, 0.7, 1.4, 1.05, 4, "leaf2") + bush(-1.8, -0.8, 1.4, 0.65, 3) + [rock(0.45, 15, loc=(1.7, -1.6, 1.45))]
    for i in range(5):
        parts.append(box((0.09, 0.09, 0.55), loc=(-2.5 + i * 0.42, -1.95 - math.sin(i) * 0.1, 1.6), mat=m("timber"), bevel=0.02))
    parts.append(box((1.8, 0.06, 0.09), loc=(-1.66, -1.98, 1.7), mat=m("wood"), bevel=0.015))
    return parts + tufts([(0.9, -2.2), (2.4, -0.6), (-2.4, 0.8)], 1.42)


def cottage(x, y, z, turn_, size, tiles):
    w, d, h = 1.5, 1.25, 0.95
    parts = [box((w, d, h), loc=(0, 0, h / 2), mat=m("plaster"), bevel=0.02), box((w + 0.16, d + 0.16, 0.24), loc=(0, 0, 0.08), mat=m("wall"), bevel=0.04)]
    parts.append(plate([(-d / 2, 0), (d / 2, 0), (0, 0.78)], w - 0.02, m("plaster"), loc=(0, 0, h - 0.01), turn=(0, 0, 90)))
    slope = math.degrees(math.atan2(0.78, d / 2))
    length = math.hypot(0.78, d / 2) + 0.24
    for s in (-1, 1):
        for k in range(4):
            u = (k + 0.5) / 4
            mid = Vector((0, s * (d / 2 + 0.13) * (1 - u), h - 0.13 + 0.92 * u))
            parts.append(box((w + 0.34, length / 4 + 0.07, 0.085), loc=mid + Vector((0, 0, 0.05)), turn=(s * -slope, 0, 0), mat=m(tiles), bevel=0.025))
    parts.append(cyl(0.085, w + 0.4, sides=10, loc=(0, 0, h + 0.84), turn=(0, 90, 0), mat=m("timber")))
    for px in (-w / 2, w / 2):
        for s in (-1, 1):
            parts.append(box((0.11, 0.11, h), loc=(px, s * d / 2, h / 2), mat=m("timber"), bevel=0.02))
    parts.append(box((w, 0.09, 0.1), loc=(0, -d / 2, h - 0.05), mat=m("timber"), bevel=0.02))
    parts.append(plate([(px * 0.38, pz * 0.66) for px, pz in arch(1, 1)], 0.12, m("wood_dark"), loc=(-0.3, -d / 2 - 0.02, 0.1), bevel=0.01))
    parts += window(0.35, -d / 2 - 0.02, 0.4, 0.26, 0.34, 0, "window", "timber")
    parts += [box((0.26, 0.26, 0.75), loc=(0.42, 0.22, h + 0.75), mat=m("wall2"), bevel=0.03), box((0.34, 0.34, 0.1), loc=(0.42, 0.22, h + 1.13), mat=m("trimstone"), bevel=0.025)]
    return [move(o, (x, y, z), (0, 0, turn_), size) for o in parts]


def isle_village():
    parts = land(3.7, 1.4, 6, (0, 0, 1.3), 0.14, 32)
    parts += cottage(-1.35, 0.2, 1.3, -18, 1.25, "roof") + cottage(1.45, 0.75, 1.3, 26, 1.15, "roof_teal")
    parts += tree(0.1, 2.0, 1.3, 1.15, 5) + tree(2.9, -0.6, 1.3, 0.8, 6, "blossom") + tree(-3.0, -0.3, 1.3, 0.75, 7, "leaf2")
    parts += bush(-0.2, -1.1, 1.3, 0.45, 3) + bush(2.2, -1.5, 1.3, 0.4, 4)
    # A well.
    parts.append(lathe([(0.32, 0), (0.34, 0.36), (0.38, 0.4), (0.38, 0.48), (0.27, 0.48), (0.25, 0.2), (0, 0.2)], 12, loc=(0.4, -1.9, 1.3), mat=m("wall"), smooth=30))
    parts += [box((0.07, 0.07, 0.7), loc=(0.4 + s * 0.3, -1.9, 2.0), mat=m("timber")) for s in (-1, 1)]
    parts.append(lathe([(0.55, 0), (0.5, 0.05), (0, 0.4)], 4, loc=(0.4, -1.9, 2.3), turn=(0, 0, 45), mat=m("roof"), smooth=20))
    return parts + tufts([(-1.3, -1.9), (-2.4, -1.3), (1.4, -2.3), (3, 0.6)], 1.32)


def isle_wood():
    parts = land(3.1, 1.3, 7, (0, 0, 1.2), 0.18, 28, dome_=0.35)
    for x, y, s, seed, kind in ((0, 0.5, 1.6, 8, "leaf"), (-1.6, 0.1, 1.15, 9, "leaf2"), (1.5, 0.3, 1.25, 10, "leaf"), (0.7, -1.3, 0.9, 11, "blossom")):
        parts += tree(x, y, 1.35, s, seed, kind)
    parts += pine(-0.8, -1.4, 1.3, 0.9, 12) + bush(1.9, -1.2, 1.25, 0.5, 5) + [rock(0.5, 16, loc=(-2.0, -1.2, 1.25))]
    return parts + tufts([(0, -2.2), (-1.4, -2.1), (1.4, -2.0), (2.5, -0.3)], 1.25)


def isle_tower():
    parts = land(2.8, 1.6, 11, (0, 0, 1.5), 0.16, 26)
    parts += tower(0, 0.2, 0.95, 3.0, 1.2, 1.9, 91, "wall", "roof_teal", 9, 12, base=1.5)
    parts += window(0, 0.2 - 0.97, 3.4, 0.36, 0.7) + [plate([(x * 0.66, z * 1.05) for x, z in arch(1, 1)], 0.22, m("wood_dark"), loc=(0, 0.2 - 1.08, 1.5))]
    parts += pennant(0, 0.2, 7.0, 0.9, "cloth_gold")
    parts += tree(1.8, -0.4, 1.5, 0.85, 13, "leaf2") + bush(-1.6, -0.9, 1.5, 0.6, 6) + [rock(0.55, 17, loc=(-1.9, 0.6, 1.5))]
    return parts + tufts([(0.9, -1.8), (-0.8, -1.9)], 1.52)


def mountain(r, h, seed, stone="cliff", cap="snow", green="grass", n=30, rows=9, snow_at=0.62, green_at=0.2):
    """A craggy peak with ridges, grass at its feet and snow on top."""
    bm = bmesh.new()
    rings = []
    for j in range(rows):
        t = j / rows
        row = []
        for i in range(n):
            a = i / n * TAU
            ridge = 1 + 0.22 * math.sin(a * 5 + seed) * (1 - t * 0.5) + 0.3 * noise.noise((math.cos(a) * 2 + seed, math.sin(a) * 2, t * 2.5))
            k = (1 - t) ** 1.25 * ridge
            row.append(bm.verts.new((math.cos(a) * r * k, math.sin(a) * r * k, h * t + h * 0.06 * noise.noise((a * 2, seed, t * 5)) * (t > 0))))
        rings.append(row)
    tip = bm.verts.new((0, 0, h))
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    for i in range(n):
        bm.faces.new((rings[-1][i], rings[-1][(i + 1) % n], tip))
    o = make("mountain", bm, m(stone), 38)
    o.data.materials.append(m(green))
    o.data.materials.append(m(cap))
    for p in o.data.polygons:
        t = p.center.z / h + 0.07 * noise.noise(p.center * (6 / r))
        p.material_index = 2 if t > snow_at else 1 if t < green_at else 0
    return o


def isle_mountain():
    parts = land(3.6, 0.9, 21, (0, 0, 0.6), 0.16, 30)
    parts += [move(mountain(2.7, 5.2, 2), (0, 0.4, 0.5)), move(mountain(1.5, 2.6, 5, snow_at=0.75), (-1.8, -0.3, 0.5)), move(mountain(1.3, 2.1, 9, snow_at=2), (1.9, -0.2, 0.5))]
    parts += pine(0.3, -2.5, 0.6, 1.0, 21) + pine(-1.0, -2.5, 0.6, 0.75, 22) + pine(2.6, -1.4, 0.6, 0.9, 23) + pine(-2.9, -1.2, 0.6, 1.05, 24)
    return parts


def isle_sword():
    """A giant's sword, left in a stone."""
    parts = land(2.9, 1.4, 31, (0, 0, 1.3), 0.17, 28)
    parts += [rock(1.45, 71, loc=(0, 0.1, 1.5), points=30, squash=0.85), rock(0.8, 72, loc=(1.3, -0.4, 1.35)), rock(0.65, 73, loc=(-1.3, -0.3, 1.35))]
    blade = gear.sword_steel(m, True)
    for o in blade:
        move(o, (0, 0, 0), (180, 0, 0), 3.1)
        move(o, (0.05, 0.1, 5.9), (4, 9, 0))
    parts += blade
    parts += tree(-2.0, 0.9, 1.3, 0.8, 32, "blossom") + bush(1.7, 1.2, 1.3, 0.6, 7) + bush(-0.8, -1.7, 1.3, 0.45, 8)
    return parts + tufts([(0.6, -1.9), (1.7, -1.4), (-1.8, -1.2)], 1.32)


def peak():
    kinds = dict(stone="peak", cap="peak_snow", green="peak_green", n=34, rows=10)
    return [
        move(mountain(13, 17, 3, **kinds), (0, 0, -0.5)), move(mountain(10, 11, 7, snow_at=0.72, **kinds), (13, -3, -0.5)),
        move(mountain(11, 9, 12, snow_at=0.8, **kinds), (-12, -2, -0.5)), move(mountain(7, 5, 15, snow_at=2, **kinds), (4, -8, -0.5)),
    ]


def cloud(lumps):
    puff = melt([ball(1, 16, 10, loc=(x, y, z), size=(s, s * 0.85, s * 0.8)) for x, y, z, s in lumps], 0.16, 4, 900, "cloud", m("cloud"))
    warp(puff, lambda p: Vector((p.x, p.y, p.z if p.z > 0 else p.z * 0.35)))
    return [shade(puff, 80)]


def rocks():
    parts = [rock(1.05, 201, loc=(0, 0, 0.15), points=30, squash=1.05), rock(0.75, 202, loc=(1.35, -0.4, 0.05)), rock(0.62, 203, loc=(-1.25, -0.5, 0.05)), rock(0.4, 204, loc=(0.5, -1.2, 0))]
    top = max(w.co.z for w in parts[0].data.vertices)
    return parts + [egg((0.42, 0.4, 0.13), 14, 8, 2, (0, 0, top - 0.03), m("grass"))]


def main():
    reset()
    # Each has a share of the picture and a limit on its triangles.
    things = {
        "deck": (deck, 1.75, 1150), "rail": (rail, 1.9, 560), "lamp": (lamp, 1.8, 900), "pier": (pier, 0.55, 900), "divider": (divider, 2.2, 200), "post": (post, 2.3, 520),
        "beam": (lambda: gear.beam(m, True), 2.2, 560), "cage": (lambda: gear.cage(m, True), 1.7, 1900),
        "arrow": (lambda: gear.arrow(m, True, loc=(0, 0.5, 0), turn=(90, 0, 0), size=1.0), 2.0, 100), "blockA": (block, 2.4, 420),
        "castle": (castle_walls, 0.95, 9000), "keep": (keep_, 0.75, 13000), "island": (island_, 0.42, 14000),
        "isle0": (isle_spire, 0.55, 3800), "isle1": (isle_mill, 0.6, 3400), "isle2": (isle_village, 0.6, 5200), "isle3": (isle_wood, 0.55, 3800),
        "isle4": (isle_tower, 0.6, 4200), "isle5": (isle_mountain, 0.55, 3800), "isle6": (isle_sword, 0.6, 3800),
        "peak": (peak, 0.09, 2600), "rocks": (rocks, 0.6, 700),
        "cloud0": (lambda: cloud([(0, 0, 0.7, 1.15), (1.35, 0.1, 0.45, 0.85), (-1.3, 0, 0.5, 0.9), (2.3, 0, 0.25, 0.5), (-2.25, 0.1, 0.25, 0.55), (0.6, -0.5, 0.5, 0.75), (-0.5, 0.2, 1.3, 0.7)]), 0.4, 900),
        "cloud1": (lambda: cloud([(0, 0, 0.5, 0.85), (0.95, 0, 0.35, 0.6), (-1, 0.1, 0.3, 0.6), (0.3, 0.1, 0.95, 0.5)]), 0.4, 600),
    }
    only = os.environ.get("ONLY")
    parts, budget, share = {}, {}, {}
    start = time.time()
    for name, (build, importance, most) in things.items():
        if only and name not in only.split(","):
            continue
        parts[name] = [slim(build(), most, True)]
        budget[name], share[name] = most, importance
        print(f"  built {name} in {time.time() - start:.0f}s", flush=True)
    save("world", parts, None, None, 3072, importance=share, budget=budget)


if __name__ == "__main__":
    main()
