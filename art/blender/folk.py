"""Pieces that goblins and ogres have in common: faces, hands, feet and rough clothes."""

import bpy

import bmesh
import math

import gear
from mathutils import Matrix, Vector
from original import *

m = look


def eye(face, x, z, size, sign, scowl=22, lid=0.35, skin="goblin", gaze=(0.0, 0.0)):
    """A glowing eye with a heavy lid. `scowl` tilts the lid towards the nose."""
    place, normal = hit(face, x, z)
    centre = place + Vector((0, size * 0.28, 0))
    parts = [ball(size, 22, 14, loc=centre, mat=m("eyeball"))]
    look_ = Vector((-sign * 0.13 + gaze[0], -1, gaze[1])).normalized()
    turn_ = Vector((0, -1, 0)).rotation_difference(look_).to_matrix().to_4x4()
    for r, y, mat, dx, dz in ((0.47, 0.9, "eye", 0, 0), (0.15, 1.08, "shine", 0.17, 0.2)):
        o = ball(1, 18, 10, size=(size * r, size * 0.16, size * r), loc=(size * dx, -size * y, size * dz), mat=m(mat))
        o.data.transform(Matrix.Translation(centre) @ turn_)
        parts.append(o)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=16, radius=size * 1.13)
    cut = Vector((0, 0, size * lid))
    up = Vector((-sign * math.sin(math.radians(scowl)), 0.28, math.cos(math.radians(scowl)))).normalized()
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=cut, plane_no=up, clear_inner=True)
    bm.transform(Matrix.Translation(centre))
    upper = make("lid", bm, m(skin), 60)
    modify(upper, "SOLIDIFY", thickness=size * 0.14, offset=-1)
    parts.append(shade(upper, 50))
    return parts


def grin(face, width, z, height, curl, teeth, fangs=(), slant=0.0):
    """A wide, gappy smile. `teeth` and `fangs` are lists of (across, size)."""
    n = 16
    line = lambda u: z + curl * u * u + slant * u
    upper = [(width * (i / n * 2 - 1), line(i / n * 2 - 1) + height * 0.4 * (1 - (i / n * 2 - 1) ** 2)) for i in range(n + 1)]
    lower = [(width * (i / n * 2 - 1), line(i / n * 2 - 1) - height * 0.6 * (1 - (i / n * 2 - 1) ** 2)) for i in range(n + 1)]
    gap = plate(upper + lower[1:-1][::-1], 0.02, m("mouth"), smooth=60)
    modify(gap, "TRIANGULATE")
    wrap(gap, face, 0.006)
    parts = [gap]
    for u, size in teeth:
        a = height * 0.4 * (1 - u * u)
        t = plate([(-size, a + 0.004), (size, a + 0.004), (size * 0.8, a - size * 1.5), (-size * 0.8, a - size * 1.5)], 0.03, m("tooth"), loc=(width * u, 0, line(u)), bevel=0.006, segments=2)
        parts.append(wrap(t, face, 0.014))
    for u, size in fangs:
        x, low = width * u, line(u) - height * 0.6 * (1 - u * u)
        place, _ = hit(face, x, low)
        out = -1 if u < 0 else 1
        parts.append(tube(curve([place + Vector((0, 0.03, -size * 0.5)), place + Vector((out * size * 0.12, -size * 0.35, size * 0.35)), place + Vector((out * size * 0.05, -size * 0.38, size * 1.5))], 4), [size * 0.48] * 3 + [size * 0.42, size * 0.38, size * 0.3, size * 0.2, size * 0.1, 0.0], 12, mat=m("tooth")))
    return parts


def fist(place, size, skin):
    """A left hand, closed round whatever it holds."""
    bits = [ball(1, 18, 12, loc=(-0.012, 0.035, 0), size=(0.095, 0.085, 0.108))]
    for z in (0.07, 0.0, -0.068):
        line = [(math.cos(a) * 0.075, math.sin(a) * 0.075, z) for a in [math.radians(80 - k * 30) for k in range(8)]]
        bits.append(tube(line, [0.03] + [0.043] * 6 + [0.03], 9))
    bits.append(tube(curve([(-0.055, 0.03, 0.05), (-0.065, -0.05, 0.075), (0.0, -0.105, 0.05)], 3), [0.045] * 5 + [0.04, 0.03], 9))
    hand = melt(bits, 0.018, 4, 620, mat=m(skin))
    return [bind(move(hand, place, size=size), "handl")]


def bare_foot(place, size, skin, nail="nail"):
    """A left foot, big and flat with three toes."""
    bits = [
        egg((0.1, 0.17, 0.09), 20, 12, 2.2, (0, -0.05, 0.07)),
        ball(0.085, 14, 10, loc=(0, 0.02, 0.12)),
    ]
    toes = ((-0.075, -0.215, 0.058), (0.012, -0.235, 0.052), (0.092, -0.2, 0.046))
    bits += [ball(1, 14, 10, loc=(x, y, r * 0.95), size=(r * 0.95, r * 1.25, r)) for x, y, r in toes]
    foot = melt(bits, 0.02, 4, 700, mat=m(skin))
    warp(foot, lambda p: Vector((p.x, p.y, max(p.z, 0))))
    nails = [ball(1, 10, 6, loc=(x, y - r * 0.98, r * 1.25), turn=(28, 0, 0), size=(r * 0.62, r * 0.2, r * 0.5), mat=m(nail)) for x, y, r in toes]
    return [bind(move(o, (place.x, place.y, 0), size=size), "footl") for o in [foot] + nails]


def limb(points, radii, skin, weigh, detail=4, sides_=16):
    line = curve(points, detail)
    n = len(line) - 1
    k = len(radii) - 1

    def size(i):
        t = i / n * k
        j = min(k - 1, int(t))
        return radii[j] + (radii[j + 1] - radii[j]) * smooth(t - j)

    return bind(tube(line, [size(i) for i in range(n + 1)], sides_, mat=m(skin)), weigh)


def ragged(top, low, r0, r1, deep, mat, points=9, thick=0.03, seed=1, gap=0.0, around=45):
    """A skirt or waistcoat edge, cut in uneven points. `gap` leaves the front open, in degrees."""
    import random

    random.seed(seed)
    depths = [random.uniform(0.35, 1) for _ in range(points)]
    bm = bmesh.new()
    rows = 3
    grid = []
    start, sweep = math.radians(-90 + gap / 2), math.radians(360 - gap)
    n = around if gap else around - 1
    for k in range(rows + 1):
        t = k / rows
        row = []
        for i in range(n + 1):
            u = i / around
            a = start + sweep * u
            f = u * points
            zig = 1 - abs((f % 1) * 2 - 1)
            drop = 1 - 0.32 * (1 - zig) * depths[int(f) % points] - 0.1 * depths[int(f) % points]
            r = (r0 + (r1 - r0) * t ** 0.8) * (1 + 0.035 * t * math.sin(a * 7))
            row.append(bm.verts.new((math.cos(a) * r, math.sin(a) * r * deep, top + (low - top) * t * drop)))
        grid.append(row)
    count = len(grid[0])
    for a, b in zip(grid, grid[1:]):
        for i in range(count - (1 if gap else 0)):
            j = (i + 1) % count
            bm.faces.new((a[i], a[j], b[j], b[i]))
    o = make("rags", bm, m(mat), 50)
    modify(o, "SOLIDIFY", thickness=thick, offset=0)
    return keep(shade(o, 50))


def stitches(target, points, size=0.02, back=False):
    """A row of little crosses, for mends."""
    out = []
    for x, z in points:
        for lean in (45, -45):
            bar = box((size * 2.6, 0.014, size * 0.55), turn=(0, lean, 0), loc=(x, 0, z), mat=m("rope"), bevel=0.004)
            out.append(wrap(bar, target, 0.008, back))
    return out


def royal_cape(rig, wide, top, length, step, collar=None):
    """A heavy cape with a fur edge."""
    at = rig.at
    bm = bmesh.new()
    rows, cols = 9, 16
    grid = []
    y0 = at["cape0"].y
    for j in range(rows + 1):
        t = j / rows
        row = []
        for i in range(cols + 1):
            u = i / cols * 2 - 1
            w = wide * (0.62 + 0.38 * smooth(t * 2))
            fold = 0.045 * math.cos(u * 10) * smooth(t * 1.5)
            row.append(bm.verts.new((u * w, y0 + 0.16 * math.sin(t * 2.6) - 0.34 * u * u * (1 - 0.5 * t) + fold, top - length * t)))
        grid.append(row)
    for a, b in zip(grid, grid[1:]):
        for i in range(cols):
            bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    cloth = make("cloth", bm, m("team"), 70)
    cloth.data.materials.append(m("fur"))
    for p in cloth.data.polygons:
        if p.index >= cols * (rows - 1):
            p.material_index = 1
    modify(cloth, "SOLIDIFY", thickness=0.05, offset=0)
    keep(shade(cloth, 70))
    end = at["cape2"] - Vector((0, 0, step))
    return bind(cloth, along(at["cape0"], end, ["chest", 0.04, "cape0", 0.34, "cape1", 0.67, "cape2"], 0.22))


def mirrored(parts):
    out = []
    for o in parts:
        twin = flip(o)
        for g in twin.vertex_groups:
            if g.name.endswith("l"):
                g.name = g.name[:-1] + "r"
        out.append(twin)
    return out


def held(parts, rig, bone, size=1.0, up=0.0):
    for o in parts:
        move(o, rig.at[bone] + Vector((0, 0, up)), size=size)
        bind(o, bone)
    return parts
