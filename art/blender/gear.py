"""Swords, helmets and other things to carry.

Each is made around the bone that holds it: blades point up from the hand, and
helmets sit on a head whose neck is at the origin, about 1.1 tall and 1.1 wide.
`m` looks up a material by name. `fine` adds the extra roundness and detail
for close-ups; without it the shapes stay crisp, to match the KayKit characters.
"""

import math
import random

import bmesh
from mathutils import Matrix, Vector

from toy import *


def sides(fine, low, high):
    return high if fine else low


# ---- Swords ----


def grip(m, fine, metal="gold", wrap="leather", wide=0.27, pommel="gold"):
    n = sides(fine, 8, 14)
    parts = [
        lathe([(0.052, -0.27), (0.062, -0.14), (0.052, 0.02)], n, mat=m(wrap)),
        lathe([(0, -0.4), (0.06, -0.385), (0.092, -0.33), (0.06, -0.275), (0, -0.26)], n, mat=m(pommel)),
        lathe([(0.066, -0.02), (0.075, 0.0), (0.066, 0.03)], n, mat=m(metal)),
    ]
    if fine:
        parts += [ring(0.057, 0.013, 14, 6, loc=(0, 0, z), mat=m(wrap)) for z in (-0.22, -0.17, -0.12, -0.07)]
    # The guard curls up at the ends.
    for s in (-1, 1):
        parts.append(tube(
            curve([(0, 0, 0.055), (s * wide * 0.55, 0, 0.05), (s * wide, 0, 0.11)], sides(fine, 2, 5)),
            [0.062] * 1 + [0.055] * (sides(fine, 4, 10) - 1) + [0.045], sides(fine, 6, 10), mat=m(metal), squash=0.85,
        ))
        parts.append(ball(0.066, sides(fine, 7, 12), sides(fine, 5, 8), loc=(s * wide, 0, 0.12), mat=m(metal)))
    return parts


def blade(m, fine, mat, wide=0.115, length=1.32, base=0.09, thick=0.075, tip=0.24, groove=None):
    shape = [(-wide * 0.86, base), (-wide, base + 0.12), (-wide * 0.94, length - tip), (0, length), (wide * 0.94, length - tip), (wide, base + 0.12), (wide * 0.86, base)]
    parts = [plate(shape, thick, m(mat), ridge=0.42, smooth=20, bevel=0.006 if fine else 0, segments=2)]
    if groove:
        parts.append(plate([(-0.022, base + 0.05), (-0.018, length - tip - 0.18), (0, length - tip - 0.1), (0.018, length - tip - 0.18), (0.022, base + 0.05)], thick + 0.016, m(groove), smooth=20))
    return parts


def sword_steel(m, fine):
    parts = grip(m, fine, "gold", "leather") + blade(m, fine, "steel", groove="steel_dark")
    parts.append(ball(0.045, 10, 6, loc=(0, -0.055, 0.055), size=(1, 0.7, 1), mat=m("team")))
    parts.append(ball(0.045, 10, 6, loc=(0, 0.055, 0.055), size=(1, 0.7, 1), mat=m("team")))
    return parts


def sword_gold(m, fine):
    parts = grip(m, fine, "gold_deep", "wine", wide=0.33, pommel="ruby")
    parts += blade(m, fine, "gold", wide=0.18, length=1.42, tip=0.3, thick=0.09, groove="gold_deep")
    for y in (-0.06, 0.06):
        parts.append(ball(0.07, 8 if not fine else 14, 6, loc=(0, y, 0.06), size=(1, 0.6, 1), mat=m("ruby")))
    return parts


def sword_flame(m, fine):
    parts = grip(m, fine, "iron", "leather", pommel="flame")
    left, right = [], []
    steps = sides(fine, 11, 26)
    for i in range(steps):
        t = i / (steps - 1)
        z = 0.09 + t * 1.34
        w = 0.165 * (1 - t ** 2.4) + 0.012
        bend = math.sin(t * 9.4) * 0.062 * (0.4 + t)
        left.append((bend - w, z))
        right.append((bend + w, z))
    outline = left + right[::-1]
    parts.append(plate(outline, 0.085, m("flame"), smooth=30))
    core = [(x * 0.5, 0.1 + (z - 0.09) * 0.8) for x, z in outline]
    parts.append(plate(core, 0.115, m("flame_core"), smooth=30))
    # Little licks of fire coming off the sides.
    for s, z, k in ((-1, 0.42, 1), (1, 0.62, 0.9), (-1, 0.86, 0.75)):
        parts.append(plate([(0, 0), (0.15 * k, 0.1 * k), (0.13 * k, 0.32 * k), (0.03 * k, 0.17 * k)], 0.06, m("flame"), loc=(s * 0.1, 0, z), size=(s, 1, 1)))
    return parts


def sword_ice(m, fine):
    parts = grip(m, fine, "silver", "navy", pommel="ice")
    def shard(x, z, w, h, lean, mat="ice"):
        return lathe([(w * 0.72, 0), (w, h * 0.3), (w * 0.82, h * 0.68), (0, h)], 6, loc=(x, 0, z), turn=(0, lean, 0), size=(1, 0.55, 1), mat=m(mat), smooth=10)
    parts += [
        shard(0, 0.08, 0.135, 1.36, 0),
        shard(-0.07, 0.12, 0.09, 0.66, -13, "ice_deep"),
        shard(0.07, 0.1, 0.09, 0.82, 11, "ice_deep"),
        shard(-0.05, 0.1, 0.07, 0.4, -30),
        shard(0.05, 0.1, 0.07, 0.36, 32),
    ]
    return parts


def sword_bolt(m, fine):
    parts = grip(m, fine, "navy", "leather", pommel="bolt")
    zig = [(-0.13, 0.08), (-0.2, 0.62), (-0.02, 0.6), (-0.12, 1.02), (0.0, 1.0), (0.05, 1.48), (0.22, 0.84), (0.09, 0.86), (0.2, 0.42), (0.05, 0.44), (0.12, 0.08)]
    parts.append(plate(zig, 0.12, m("bolt"), bevel=0.018, segments=2 if fine else 1, smooth=25))
    return parts


def sword_candy(m, fine):
    # A cane of red and white stripes with a hooked end.
    line = curve([(0, 0, -0.36), (0, 0, 0.3), (0, 0, 0.95), (0.05, 0, 1.24), (0.2, 0, 1.36), (0.36, 0, 1.25), (0.39, 0, 1.08)], sides(fine, 5, 10))
    n = len(line)
    parts = [tube(line, 0.092, sides(fine, 9, 16), mat=m("white"), smooth=60)]
    # Paint the stripes on by face, winding round the cane.
    cane = parts[0]
    cane.data.materials.append(m("candy"))
    across = sides(fine, 9, 16)
    for p in cane.data.polygons:
        if len(p.vertices) != 4:
            continue
        i, k = p.index // across, p.index % across
        if int((i * (0.55 if not fine else 0.28) + k / across * 2)) % 2:
            p.material_index = 1
    parts += [
        plate([(0, 0), (0.24, 0.13), (0.27, 0), (0.24, -0.13)], 0.1, m("green"), loc=(0.04, -0.03, 0.1), bevel=0.025, segments=2),
        plate([(0, 0), (-0.24, 0.13), (-0.27, 0), (-0.24, -0.13)], 0.1, m("green"), loc=(-0.04, -0.03, 0.1), bevel=0.025, segments=2),
        ball(0.09, 10, 7, loc=(0, -0.05, 0.1), mat=m("green")),
    ]
    return parts


def sword_fish(m, fine):
    n = sides(fine, 10, 18)
    body = lathe([(0.04, 0.0), (0.075, 0.12), (0.17, 0.42), (0.215, 0.74), (0.19, 1.02), (0.11, 1.22), (0.05, 1.29), (0, 1.3)], n, size=(1, 0.62, 1), mat=m("fish"), smooth=60)
    parts = [body]
    parts.append(plate([(0, 0.05), (-0.24, -0.2), (-0.2, -0.34), (0, -0.2), (0.2, -0.34), (0.24, -0.2)], 0.07, m("fish_fin"), bevel=0.02, segments=2 if fine else 1))
    parts.append(plate([(0.12, 0.42), (0.35, 0.62), (0.34, 0.86), (0.17, 0.92)], 0.055, m("fish_fin"), bevel=0.015))
    parts.append(plate([(-0.12, 0.56), (-0.27, 0.62), (-0.24, 0.76), (-0.15, 0.78)], 0.055, m("fish_fin"), bevel=0.015))
    for s in (-1, 1):
        parts += [
            ball(0.075, n, 8, loc=(0.045, s * 0.105, 1.04), size=(1, 0.55, 1), mat=m("white")),
            ball(0.04, n, 6, loc=(0.05, s * 0.143, 1.05), size=(1, 0.5, 1), mat=m("black")),
            plate([(0, 0), (-0.12, -0.14), (-0.02, -0.2), (0.07, -0.1)], 0.03, m("fish_fin"), loc=(0, s * 0.135, 0.72), turn=(s * -18, 0, 0)),
        ]
    # A surprised mouth.
    parts.append(ring(0.045, 0.024, n, 6, loc=(0, 0, 1.3), size=(1, 0.8, 1), mat=m("fish_fin")))
    return parts


SWORDS = [sword_steel, sword_gold, sword_flame, sword_ice, sword_bolt, sword_candy, sword_fish]


# ---- Helmets ----


def dome(m, mat, fine, r=0.6, low=0.32, top=1.19, loc=(0, 0.02, 0), depth=1.0, steps=None):
    """The top half of a helmet, open at the bottom."""
    n = sides(fine, 12, 28)
    k = steps or sides(fine, 4, 8)
    profile = [(r * 0.94, low + 0.02), (r, low)]
    for i in range(k + 1):
        a = i / k * math.pi / 2
        profile.append((r * math.cos(a) * 1.0, low + 0.06 + (top - low - 0.06) * math.sin(a)))
    profile[-1] = (0, top)
    return lathe(profile, n, loc=loc, size=(1, depth, 1), mat=m(mat), smooth=50)


def band(m, mat, fine, r, z, h=0.09, thick=0.03, loc=(0, 0.02, 0), depth=1.0):
    n = sides(fine, 12, 28)
    return lathe([(r, z), (r + thick, z + h * 0.2), (r + thick, z + h * 0.8), (r, z + h)], n, loc=loc, size=(1, depth, 1), mat=m(mat), smooth=30 if not fine else 50)


def plume(m, fine, mat="team", base=(0, 0.02, 1.12), size=1.0):
    """A great curling feather, sweeping back."""
    parts = []
    x, y, z = base
    line = curve([(x, y, z), (x, y + 0.05 * size, z + 0.3 * size), (x, y + 0.34 * size, z + 0.52 * size), (x, y + 0.68 * size, z + 0.4 * size), (x, y + 0.86 * size, z + 0.08 * size)], sides(fine, 3, 6))
    n = len(line)
    radii = [size * (0.05 + 0.18 * math.sin(math.pi * (0.06 + 0.94 * i / (n - 1))) ** 0.75) * (1 - (i / (n - 1)) ** 6) for i in range(n)]
    radii[-1] = 0
    parts.append(tube(line, radii, sides(fine, 6, 12), mat=m(mat), squash=0.62, smooth=50))
    parts.append(lathe([(0.05, -0.04), (0.09, 0), (0.06, 0.1), (0.07, 0.13)], sides(fine, 8, 14), loc=(x, y, z - 0.02), mat=m("gold")))
    return parts


def crest_plume(m, fine):
    return plume(m, fine, base=(0, 0.02, 1.2) if not fine else (0, 0.04, 1.17))


def helmet_knight(m, fine):
    """The army's own helmet: a round steel bowl with a raised visor and an open face."""
    around, rows = sides(fine, 20, 44), sides(fine, 9, 20)
    radius = lambda z: 0.625 * math.sqrt(max(0, 1 - ((z - 0.5) / 0.69) ** 2)) if z > 0.5 else 0.625 * (1 - 0.13 * ((0.5 - z) / 0.6) ** 2)
    # The front is open, with cheek guards that curve in a little.
    top, low = 0.5, -0.1
    def gap(z):
        if z >= top:
            return 0
        k = (top - z) / 0.2
        arch = math.sqrt(max(0, 1 - (1 - min(1, k)) ** 2.4))
        return math.radians(66) * arch * (1 - 0.2 * max(0, (0.3 - z) / 0.4) ** 1.5)
    heights = [low + (0.3 - low) * i / 5 for i in range(5)]
    heights += [0.3 + 0.2 * math.sin(math.radians(90 * i / rows)) for i in range(rows + 1)]
    heights += [0.5 + 0.69 * math.sin(math.radians(3 + 87 * i / (rows // 2 + 2))) for i in range(rows // 2 + 3)]
    bm = bmesh.new()
    grid = []
    for z in heights:
        a0 = gap(z)
        r = radius(z)
        row = []
        for i in range(around + 1):
            a = a0 + (TAU - 2 * a0) * i / around
            row.append(bm.verts.new((math.sin(a) * r, 0.02 - math.cos(a) * r * 0.98, z)))
        grid.append(row)
    for a, b in zip(grid, grid[1:]):
        for i in range(around):
            bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0015)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=0.0005)
    shell = make("shell", bm, m("steel"), 50)
    modify(shell, "SOLIDIFY", thickness=0.05, offset=-1)
    parts = [shade(shell, 45)]
    # Gold trim round the face and along the bottom.
    on = lambda a, z, k=1.0: (math.sin(a) * radius(z) * k, 0.02 - math.cos(a) * radius(z) * 0.98 * k, z)
    side = [z for z in heights if z <= top]
    edge = [on(-gap(z), z) for z in side] + [on(gap(z), z) for z in reversed(side[:-1])]
    n = sides(fine, 18, 40)
    parts.append(tube(edge, 0.034, sides(fine, 6, 10), mat=m("gold")))
    a0 = gap(low)
    parts.append(tube([on(a0 + (TAU - 2 * a0) * i / n, low, 1.0) for i in range(n + 1)], 0.034, sides(fine, 6, 10), mat=m("gold")))
    # The visor, pushed up over the brow, comes to a point.
    bm = bmesh.new()
    wide, tall = sides(fine, 12, 26), sides(fine, 3, 7)
    grid = []
    for k in range(tall + 1):
        t = k / tall
        row = []
        for i in range(wide + 1):
            a = math.radians(-86 + 172 * i / wide)
            nose = math.cos(a) ** 6 * 0.17 * (1 - t) ** 0.8
            r = 0.675 + nose - 0.035 * t * t
            low = 0.53 + 0.06 * math.cos(a) ** 2 - 0.05 * math.cos(a) ** 8
            high = 0.56 + 0.36 * math.cos(a) ** 0.7
            row.append(bm.verts.new((math.sin(a) * r, 0.02 - math.cos(a) * r, low + (high - low) * t)))
        grid.append(row)
    for a, b in zip(grid, grid[1:]):
        for i in range(wide):
            bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    visor = make("visor", bm, m("steel"), 40)
    modify(visor, "SOLIDIFY", thickness=0.05, offset=-1)
    parts.append(shade(visor, 40))
    at = lambda a, t: (lambda q: Vector(q))(grid_point(a, t))
    def grid_point(a, t):
        a = math.radians(a)
        r = 0.675 + math.cos(a) ** 6 * 0.17 * (1 - t) ** 0.8 - 0.035 * t * t
        low = 0.53 + 0.06 * math.cos(a) ** 2 - 0.05 * math.cos(a) ** 8
        high = 0.56 + 0.36 * max(0, math.cos(a)) ** 0.7
        return (math.sin(a) * r, 0.02 - math.cos(a) * r, low + (high - low) * t)
    parts.append(tube([at(a, 0) for a in range(-86, 87, 6 if fine else 14)], 0.03, sides(fine, 5, 8), mat=m("gold")))
    for s in (-1, 1):
        parts.append(tube([at(s * a, 0.62) + Vector((0, 0, 0)) for a in range(13, 48, 5)], [0.012] + [0.032] * 5 + [0.012], 6, mat=m("black"), squash=1))
        for a in (18, 29, 40):
            parts.append(ball(0.022, 8, 6, loc=at(s * a, 0.27), mat=m("black")))
        parts.append(lathe([(0.0, 0.05), (0.075, 0.035), (0.1, 0), (0.1, -0.05)], sides(fine, 8, 18), loc=(s * 0.665, 0.0, 0.55), turn=(0, s * 90, 0), mat=m("gold")))
    # A crest runs from the brow to the back of the neck.
    comb = [(0, 0.02 - math.cos(a) * 0.645, 0.5 + math.sin(a) * 0.7) for a in [math.radians(42 + i * 10) for i in range(14)]]
    parts.append(tube(comb, [0.02] + [0.055] * 12 + [0.02], sides(fine, 6, 10), mat=m("gold")))
    return parts


def helmet_horns(m, fine):
    n = sides(fine, 7, 12)
    parts = [dome(m, "steel", fine), band(m, "gold", fine, 0.6, 0.32, 0.12)]
    # A ridge over the top, and a nose guard.
    arc = [(0, 0.02 + math.cos(a) * 0.63, 0.38 + math.sin(a) * 0.83) for a in [i / sides(fine, 8, 18) * math.pi for i in range(sides(fine, 9, 19))]]
    parts.append(tube(arc, 0.06, 6 if not fine else 10, mat=m("gold"), smooth=50))
    parts.append(plate([(-0.07, 0.38), (0.07, 0.38), (0.05, 0.02), (0, -0.04), (-0.05, 0.02)], 0.07, m("gold"), loc=(0, -0.61, 0), bevel=0.015))
    for s in (-1, 1):
        horn = curve([(s * 0.5, 0.02, 0.66), (s * 0.82, 0.0, 0.74), (s * 1.02, -0.04, 1.02), (s * 0.98, -0.1, 1.36)], sides(fine, 3, 6))
        k = len(horn)
        parts.append(tube(horn, [0.17 * (1 - (i / (k - 1)) ** 1.5) + 0.004 for i in range(k)], n, mat=m("bone"), smooth=50))
        parts.append(lathe([(0.2, -0.05), (0.215, 0), (0.2, 0.07)], n + 2, loc=(s * 0.56, 0.02, 0.68), turn=(0, s * 78, 0), mat=m("gold")))
    for i in range(8):
        a = (i + 0.5) / 8 * TAU
        parts.append(ball(0.034, 6, 4, loc=(math.cos(a) * 0.63, 0.02 + math.sin(a) * 0.63, 0.38), mat=m("steel")))
    return parts


def helmet_great(m, fine):
    """A tournament helmet: a bucket with a cross, and a tall crest."""
    n = sides(fine, 12, 28)
    parts = []
    # The face is left open below the eyes, so that they still show.
    parts.append(lathe([(0.56, 0.36), (0.63, 0.36), (0.645, 0.9), (0.56, 1.13), (0.2, 1.22), (0, 1.23)], n, loc=(0, 0.02, 0), mat=m("steel"), smooth=35 if not fine else 50))
    parts.append(band(m, "gold", fine, 0.625, 0.34, 0.1))
    parts.append(band(m, "gold", fine, 0.638, 0.84, 0.08, 0.025))
    # Cheeks and the back of the neck hang down behind the face.
    for i in range(sides(fine, 7, 13)):
        t = i / (sides(fine, 7, 13) - 1)
        a = math.radians(-32 + t * 244)
        w = 0.42 if not fine else 0.22
        parts.append(box((w, 0.05, 0.42), loc=(math.cos(a) * 0.61, 0.02 + math.sin(a) * 0.61, 0.19), turn=(0, 0, math.degrees(a) + 90), mat=m("steel"), bevel=0.015))
    parts.append(plate([(-0.06, 0.42), (0.06, 0.42), (0.06, 1.0), (-0.06, 1.0)], 0.06, m("gold"), loc=(0, -0.63, 0), bevel=0.012))
    for s in (-1, 1):
        for z in (0.58, 0.7):
            parts.append(box((0.24, 0.04, 0.045), loc=(s * 0.24, -0.585, z), turn=(0, 0, s * 22), mat=m("black")))
    # A stiff brush along the top, in the team's colour.
    fan = [(math.cos(a) * 0.66, 0.62 + math.sin(a) * 0.98) for a in [math.radians(28 + i * 12.5) for i in range(11)]]
    fan += [(x * 0.62, 0.66 + (z - 0.62) * 0.56) for x, z in reversed(fan)]
    parts.append(plate(fan, 0.17, m("team"), turn=(0, 0, 90), loc=(0, 0.06, 0), bevel=0.05, segments=2 if fine else 1, smooth=40))
    return parts


def helmet_samurai(m, fine):
    n = sides(fine, 14, 28)
    parts = [dome(m, "navy", fine, r=0.6, low=0.42, top=1.14)]
    for i in range(8):
        a = i / 8 * TAU + 0.2
        rib = [(math.cos(a) * 0.61 * math.cos(b), 0.02 + math.sin(a) * 0.61 * math.cos(b), 0.46 + 0.69 * math.sin(b)) for b in [k / 5 * math.pi / 2 * 0.94 for k in range(6)]]
        parts.append(tube(rib, 0.022, 4, mat=m("gold"), smooth=50))
    parts.append(ball(0.09, 10, 7, loc=(0, 0.02, 1.15), mat=m("gold")))
    # Flared plates to protect the neck, open at the front.
    for k in range(3):
        r0, r1, z0, z1 = 0.6 + k * 0.075, 0.71 + k * 0.075, 0.5 - k * 0.15, 0.33 - k * 0.15
        steps = sides(fine, 9, 20)
        for i in range(steps):
            a0, a1 = [math.radians(-28 + 236 * t / steps) for t in (i, i + 1)]
            bm = bmesh.new()
            quad = [bm.verts.new((math.cos(a) * r, 0.02 + math.sin(a) * r, z)) for a, r, z in ((a0, r0, z0), (a1, r0, z0), (a1, r1, z1), (a0, r1, z1), (a0, r0 - 0.04, z0 - 0.02), (a1, r0 - 0.04, z0 - 0.02), (a1, r1 - 0.04, z1 - 0.02), (a0, r1 - 0.04, z1 - 0.02))]
            for f in ((0, 1, 2, 3), (7, 6, 5, 4), (3, 2, 6, 7), (0, 3, 7, 4), (1, 5, 6, 2), (0, 4, 5, 1)):
                bm.faces.new([quad[j] for j in f])
            parts.append(make("neck", bm, m("team" if k % 2 == 0 else "navy"), 40))
    # The brow, and the big golden crescent.
    parts.append(tube([(math.cos(a) * 0.66, 0.02 + math.sin(a) * 0.72, 0.46) for a in [math.radians(200 + i * 14) for i in range(11)]], 0.055, 6, mat=m("gold"), squash=0.7))
    moon = []
    for i in range(sides(fine, 9, 17)):
        a = math.radians(205 + i / (sides(fine, 9, 17) - 1) * 130)
        moon.append((math.cos(a) * 0.62, math.sin(a) * 0.62))
    moon += [(x * 0.86, z * 0.72 + 0.1) for x, z in reversed(moon)]
    parts.append(plate(moon, 0.06, m("gold"), loc=(0, -0.62, 1.32), turn=(-8, 0, 0), bevel=0.012))
    parts.append(ball(0.095, 10, 7, loc=(0, -0.66, 0.72), size=(1, 0.6, 1), mat=m("ruby")))
    return parts


def crown(m, fine, r=0.5, z=0.8, gems=("ruby", "ice", "green"), points=6):
    n = points * sides(fine, 4, 8)
    bm = bmesh.new()
    rings = [[], [], [], []]
    for i in range(n):
        a = i / n * TAU - math.pi / 2
        t = abs(((i / n * points) % 1) - 0.5) * 2
        tall = 0.2 + 0.3 * t ** 1.3
        for ringed, (radius, h) in zip(rings, ((r, 0), (r + 0.1 * tall / 0.5, tall), (r + 0.1 * tall / 0.5 - 0.055, tall), (r - 0.05, 0))):
            ringed.append(bm.verts.new((math.cos(a) * radius, 0.02 + math.sin(a) * radius, z + h)))
    for a, b in zip(rings, rings[1:] + rings[:1]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j], b[i]))
    parts = [make("crown", bm, m("gold"), 40), band(m, "gold_deep", fine, r, z - 0.03, 0.1, 0.03)]
    for i in range(points):
        a = i / points * TAU - math.pi / 2
        parts.append(ball(0.06, sides(fine, 7, 12), sides(fine, 5, 8), loc=(math.cos(a) * (r + 0.075), 0.02 + math.sin(a) * (r + 0.075), z + 0.52), mat=m("gold")))
        b = a + TAU / points / 2
        parts.append(ball(0.068, sides(fine, 8, 14), 6, loc=(math.cos(b) * (r + 0.035), 0.02 + math.sin(b) * (r + 0.035), z + 0.12), size=(1, 1, 1.15), mat=m(gems[i % len(gems)])))
    return parts


def helmet_crown(m, fine):
    # A crown with a soft velvet cap inside.
    parts = crown(m, fine, r=0.54, z=0.68)
    parts.append(lathe([(0.5, 0.68), (0.53, 0.86), (0.42, 1.08), (0.16, 1.2), (0, 1.21)], sides(fine, 12, 24), loc=(0, 0.02, 0), mat=m("team"), smooth=50))
    parts.append(ring(0.555, 0.075, sides(fine, 14, 28), sides(fine, 6, 10), loc=(0, 0.02, 0.66), mat=m("fur")))
    return parts


def helmet_dragon(m, fine):
    n = sides(fine, 8, 16)
    parts = [dome(m, "dragon", fine, r=0.63, low=0.34, top=1.24)]
    # The dragon's upper jaw makes a peak over the face.
    snout = lathe([(0.42, 0), (0.44, 0.22), (0.34, 0.46), (0.2, 0.54), (0, 0.55)], n, loc=(0, -0.42, 0.74), turn=(84, 0, 0), size=(1, 1, 1), mat=m("dragon"), smooth=50)
    warp(snout, lambda p: Vector((p.x, p.y, 0.74 + (p.z - 0.74) * (0.72 if p.z > 0.74 else 0.35))))
    parts.append(snout)
    for s in (-1, 1):
        parts.append(ball(0.07, 8, 6, loc=(s * 0.14, -0.94, 0.88), mat=m("dragon_dark")))
        parts.append(ball(0.15, n, 7, loc=(s * 0.3, -0.42, 1.09), mat=m("white")))
        parts.append(ball(0.085, n, 6, loc=(s * 0.33, -0.53, 1.12), size=(0.55, 0.7, 1), mat=m("black")))
        parts.append(tube(curve([(s * 0.14, -0.55, 1.2), (s * 0.32, -0.5, 1.26), (s * 0.5, -0.36, 1.16)], 3), [0.05] * 6 + [0.02], 6, mat=m("dragon_dark")))
        horn = curve([(s * 0.32, 0.1, 1.08), (s * 0.44, 0.34, 1.36), (s * 0.4, 0.66, 1.48)], sides(fine, 3, 6))
        parts.append(tube(horn, [0.11 * (1 - i / (len(horn) - 1)) + 0.004 for i in range(len(horn))], n, mat=m("bone")))
        parts.append(plate([(0, 0), (s * 0.3, 0.26), (s * 0.42, 0.02), (s * 0.3, -0.16)], 0.05, m("dragon_dark"), loc=(s * 0.58, 0.14, 0.62), turn=(0, 0, s * 28), bevel=0.012))
        for k in range(3):
            parts.append(lathe([(0.05, 0), (0, -0.15)], 6, loc=(s * (0.12 + k * 0.12), -0.9 + k * 0.07 + k * k * 0.03, 0.67), mat=m("white")))
    for i in range(6):
        a = math.radians(48 + i * 24)
        y, z = 0.02 - math.cos(a) * 0.6, 0.42 + math.sin(a) * 0.8
        parts.append(lathe([(0.12, 0), (0.09, 0.08), (0, 0.27)], 5, loc=(0, y, z), turn=(math.degrees(a) * -1 + 90, 0, 0), size=(0.5, 1, 1), mat=m("dragon_dark"), smooth=20))
    return parts


def helmet_cone(m, fine):
    n = sides(fine, 14, 28)
    tilt = dict(loc=(0, 0.04, 0.62), turn=(5, -6, 0))
    base = box((1.36, 1.36, 0.1), mat=m("cone"), bevel=0.04, segments=3 if fine else 1, **tilt)
    parts = [base]
    def slab(z0, z1, mat, out=0.0):
        r = lambda z: 0.52 - z * 0.345
        return lathe([(r(z0) + out, z0), (r(z1) + out, z1)], n, mat=m(mat), smooth=50, **tilt)
    parts += [slab(0.02, 0.26, "cone"), slab(0.26, 0.5, "white", 0.008), slab(0.5, 0.74, "cone"), slab(0.74, 0.96, "white", 0.008), slab(0.96, 1.22, "cone")]
    parts.append(ring(0.1, 0.03, n, 6, mat=m("cone"), loc=(-0.125, 0.146, 1.83)))
    return parts


def helmet_egg(m, fine):
    random.seed(4)
    n = sides(fine, 18, 40)
    bm = bmesh.new()
    wave = lambda a: 0.7 + 0.09 * math.sin(a * 3 + 1) + 0.06 * math.sin(a * 5 + 2)
    rows = [(0, 1.2), (0.45, 1.17), (0.75, 1.02), (0.93, 0.82), (1.0, 0.68), (0.97, 0.6), (0.85, 0.7)]
    rings = [[bm.verts.new((0, 0.02, 1.2))]]
    for k, z in rows[1:]:
        rings.append([bm.verts.new((math.cos(i / n * TAU) * wave(i / n * TAU) * k, 0.02 + math.sin(i / n * TAU) * wave(i / n * TAU) * k, z - 0.07 * math.sin(i / n * TAU * 4) * k ** 3)) for i in range(n)])
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new(list(dict.fromkeys([a[i % len(a)], a[j % len(a)], b[j], b[i]])))
    parts = [make("egg", bm, m("white"), 60)]
    parts.append(ball(0.33, n, 10, loc=(0.03, -0.06, 1.15), size=(1, 1, 0.72), mat=m("yolk")))
    if fine:
        parts.append(ball(0.075, 12, 8, loc=(-0.1, -0.2, 1.33), size=(1.3, 1, 0.5), mat=m("white")))
    return parts


HELMETS = [helmet_horns, helmet_great, helmet_samurai, helmet_crown, helmet_dragon, helmet_cone, helmet_egg]


# ---- Shields, bows and the rest ----


def shield(m, fine, w=0.44, top=0.5, low=-0.62):
    """A curved kite shield with a star. Its front faces -y, with the hand behind."""
    k = sides(fine, 5, 10)
    right = [(w * 0.5, top), (w, top - 0.06)] + [(w * math.cos(t * math.pi / 2) ** 0.75, top - 0.3 + (low - top + 0.3) * math.sin(t * math.pi / 2)) for t in [i / k for i in range(1, k)]]
    outline = [(0, top + 0.05)] + right + [(0, low)] + [(-x, z) for x, z in reversed(right)]
    bend = lambda p: Vector((p.x, p.y + p.x * p.x * 0.55, p.z))
    def layer(scale, y, thick, mat, bev):
        o = plate([(x * scale, -0.04 + (z + 0.04) * scale) for x, z in outline], thick, m(mat), loc=(0, y, 0), bevel=bev, segments=3 if fine else 1, smooth=40)
        if fine:
            modify(o, "TRIANGULATE")
        return warp(o, bend)
    parts = [layer(1.08, 0.0, 0.09, "gold", 0.028), layer(0.9, -0.03, 0.09, "team", 0.012)]
    parts.append(warp(plate(star(5, 0.215, 0.1, 0.03), 0.06, m("white"), loc=(0, -0.075, 0), bevel=0.012, segments=2 if fine else 1), bend))
    for x, z in ((0, 0.5), (0.4, 0.4), (-0.4, 0.4), (0, -0.55), (0.33, -0.18), (-0.33, -0.18)):
        parts.append(ball(0.036, sides(fine, 6, 10), sides(fine, 4, 6), loc=bend(v(x, -0.055, z)), mat=m("steel")))
    return parts


def bow(m, fine, limb="wood", wrap="leather", tip="gold", thick=1.0):
    """Held upright, with the string towards +y, which is back towards the archer."""
    line = curve(BOW, sides(fine, 3, 6))
    n = len(line)
    parts = [tube(line, [thick * (0.028 + 0.04 * math.sin(i / (n - 1) * math.pi)) for i in range(n)], sides(fine, 6, 10), mat=m(limb))]
    parts.append(cyl(0.075, 0.26, sides=sides(fine, 8, 14), loc=(0, 0.02, 0), mat=m(wrap)))
    for z in (-0.9, 0.9):
        parts.append(ball(0.05, 8, 6, loc=(0, 0.32, z), mat=m(tip)))
    return parts + string(m)


BOW = [(0, 0.32, -0.92), (0, 0.27, -0.78), (0, -0.05, -0.42), (0, 0.02, 0), (0, -0.05, 0.42), (0, 0.27, 0.78), (0, 0.32, 0.92)]


def string(m, mat="white"):
    """Drawn back, ready for an arrow."""
    return [tube([(0, 0.32, s * 0.9), (0, 0.72, 0)], 0.011, 4, mat=m(mat)) for s in (-1, 1)]


def bow_ice(m, fine):
    parts = [tube(curve(BOW, 1), [0.03, 0.07, 0.1, 0.07, 0.1, 0.07, 0.03], 5, mat=m("ice"), smooth=10)]
    parts.append(cyl(0.09, 0.26, sides=6, loc=(0, 0.02, 0), mat=m("ice_deep"), smooth=10))
    # Icicles sticking out of the front.
    for z, y, h, lean in ((0.24, -0.02, 0.26, 25), (0.46, 0.0, 0.4, 45), (0.68, 0.18, 0.3, 65)):
        for s in (-1, 1):
            shard = lathe([(0.05, 0), (0.07, h * 0.3), (0, h)], 5, turn=(90 - s * lean, 0, 0), loc=(0, y, s * z), mat=m("ice_deep" if z == 0.46 else "ice"), smooth=10)
            parts.append(shard)
    return parts + string(m)


def stripes(o, m, across, wind=0.55):
    """Paints stripes on by face, winding round a tube."""
    o.data.materials.append(m("candy"))
    for p in o.data.polygons:
        if len(p.vertices) == 4 and int((p.index // across) * wind + (p.index % across) / across * 2) % 2:
            p.material_index = 1
    return o


def bow_candy(m, fine):
    # Two canes, back to back, with hooked ends.
    across = sides(fine, 8, 14)
    line = curve([(0, 0.2, -1.02), (0, 0.34, -1.0), (0, 0.33, -0.86), *BOW[2:5], (0, 0.33, 0.86), (0, 0.34, 1.0), (0, 0.2, 1.02)], sides(fine, 4, 8))
    parts = [stripes(tube(line, 0.075, across, mat=m("white"), smooth=60), m, across)]
    for s in (-1, 1):
        parts.append(plate([(0, 0), (0.2, 0.12), (0.23, 0), (0.2, -0.12)], 0.08, m("green"), loc=(0, -0.1, 0), turn=(0, 90 - s * 90, 0), bevel=0.02))
    parts.append(ball(0.09, 10, 7, loc=(0, -0.08, 0), mat=m("green")))
    return parts + string(m)


def bow_fire(m, fine):
    parts = bow(m, fine, limb="ember", wrap="iron", tip="ember", thick=1.2)
    # Flames all along the front, leaning towards the ends.
    for z, y, k in ((0.17, -0.02, 0.8), (0.36, -0.06, 1.15), (0.56, 0.05, 1.0), (0.74, 0.2, 0.85)):
        for s in (-1, 1):
            parts.append(plate([(0.02, -0.1 * k), (-0.13 * k, 0.0), (-0.2 * k, 0.28 * k), (-0.06 * k, 0.16 * k), (0.03, 0.2 * k)], 0.08, m("ember"), loc=(0, y, s * z), turn=(0, 0, 90), size=(1, 1, s)))
    return parts + [ball(0.1, 8, 6, loc=(0, 0.3, s * 0.92), size=(0.8, 1, 1.4), mat=m("ember")) for s in (-1, 1)]


def bow_bolt(m, fine):
    parts = []
    for s in (-1, 1):
        zig = [(-0.03, 0.05), (0.09, 0.05), (0.02, 0.36), (0.16, 0.34), (0.12, 0.62), (0.27, 0.6), (0.36, 0.98), (0.12, 0.72), (-0.02, 0.74), (0.0, 0.47), (-0.16, 0.5)]
        parts.append(plate(zig, 0.12, m("spark"), turn=(0, 0, 90), size=(1, 1, s), bevel=0.015, smooth=20))
    parts.append(cyl(0.09, 0.26, sides=sides(fine, 8, 14), loc=(0, 0.02, 0), mat=m("navy")))
    return parts + string(m)


def bow_fish(m, fine):
    # One long fish, bent into a bow. It doesn't seem to mind.
    n = sides(fine, 9, 16)
    line = curve(BOW, sides(fine, 3, 6))
    shape = [0.05, 0.05, 0.06, 0.07, 0.08, 0.1, 0.11, 0.115, 0.12, 0.125, 0.13, 0.14, 0.15, 0.155, 0.15, 0.14, 0.12, 0.09, 0.05]
    radii = [shape[round(i / (len(line) - 1) * (len(shape) - 1))] for i in range(len(line))]
    parts = [tube(line, radii, n, mat=m("fish"), smooth=60)]
    # Tail, fins, and a surprised face at the top.
    parts.append(plate([(0.3, -0.84), (0.1, -1.1), (0.24, -1.12), (0.36, -1.0), (0.5, -1.14), (0.58, -1.04)], 0.07, m("fish_fin"), turn=(0, 0, 90), bevel=0.015))
    parts.append(plate([(-0.1, 0.12), (-0.34, 0.24), (-0.34, 0.46), (-0.14, 0.56)], 0.055, m("fish_fin"), turn=(0, 0, 90), bevel=0.012))
    parts.append(plate([(-0.12, -0.56), (-0.27, -0.42), (-0.24, -0.26), (-0.08, -0.24)], 0.055, m("fish_fin"), turn=(0, 0, 90), bevel=0.012))
    for s in (-1, 1):
        parts.append(ball(0.085, n, 8, loc=(s * 0.11, 0.18, 0.72), size=(0.6, 1, 1), mat=m("white")))
        parts.append(ball(0.045, n, 6, loc=(s * 0.155, 0.175, 0.73), size=(0.5, 1, 1), mat=m("black")))
    parts.append(ring(0.05, 0.026, n, 6, loc=(0, 0.33, 0.95), turn=(-20, 0, 0), mat=m("fish_fin")))
    return parts + string(m)


def arrow(m, fine):
    """Points up, from its flight at the origin."""
    parts = [
        cyl(0.022, 1.02, sides=6, loc=(0, 0, 0.52), mat=m("wood")),
        lathe([(0.0, 0.98), (0.075, 1.0), (0, 1.2)], 4, size=(1, 0.5, 1), mat=m("steel"), smooth=10),
    ]
    return parts + flight(m, "team")


def flight(m, mat, wide=0.11):
    """The three feathers on the end of an arrow."""
    return [plate([(0.015, 0.02), (wide, -0.02), (wide, 0.2), (0.015, 0.3)], 0.018, m(mat), turn=(0, 0, i * 120)) for i in range(3)]


def arrow_ice(m, fine):
    parts = [
        lathe([(0.03, 0), (0.045, 0.5), (0.03, 0.9)], 5, mat=m("ice"), smooth=10),
        lathe([(0.03, 0.78), (0.13, 0.92), (0, 1.32)], 5, mat=m("ice"), smooth=10),
    ]
    return parts + flight(m, "ice_deep", 0.14)


def arrow_candy(m, fine):
    across = 7
    line = [(0, 0, i * 0.1) for i in range(11)]
    parts = [stripes(tube(line, 0.045, across, mat=m("white"), smooth=60), m, across)]
    # A lollipop on the end.
    parts.append(ball(0.17, 10, 7, loc=(0, 0, 1.12), size=(1, 0.6, 1), mat=m("candy")))
    parts.append(ring(0.1, 0.03, 10, 5, loc=(0, 0, 1.12), turn=(90, 0, 0), size=(1, 3.6, 1), mat=m("white")))
    return parts + flight(m, "green", 0.13)


def arrow_fire(m, fine):
    parts = [
        cyl(0.028, 1.0, sides=6, loc=(0, 0, 0.5), mat=m("iron")),
        lathe([(0.03, 0.72), (0.15, 0.9), (0.11, 1.08), (0, 1.36)], 7, mat=m("ember"), smooth=30),
        lathe([(0.02, 0.68), (0.09, 0.78), (0, 0.62)], 7, mat=m("ember"), smooth=30),
    ]
    return parts + flight(m, "ember", 0.15)


def arrow_bolt(m, fine):
    zig = [(-0.03, 0.0), (0.09, 0.02), (0.02, 0.4), (0.14, 0.4), (0.04, 0.82), (0.17, 0.8), (0, 1.32), (-0.05, 0.94), (-0.15, 0.96), (-0.07, 0.54), (-0.17, 0.54)]
    return [plate(zig, 0.09, m("spark"), smooth=20), plate(zig, 0.05, m("spark"), turn=(0, 0, 90), smooth=20)]


def arrow_fish(m, fine):
    return [move(o, (0, 0, 0.25), size=0.85) for o in sword_fish(m, fine)]


BOWS = [(bow, arrow), (bow_ice, arrow_ice), (bow_candy, arrow_candy), (bow_fire, arrow_fire), (bow_bolt, arrow_bolt), (bow_fish, arrow_fish)]


def drawn(m, fine, number):
    """A bow with its arrow on the string."""
    make_bow, make_arrow = BOWS[number]
    return make_bow(m, fine) + [move(o, (0, 0.72, 0), (90, 0, 0), 0.95) for o in make_arrow(m, fine)]


def quiver(m, fine):
    """Worn on the back, around the chest bone."""
    n = sides(fine, 9, 16)
    lean = dict(loc=(0.02, 0.42, 0.06), turn=(-6, 26, 0))
    parts = [
        lathe([(0.13, -0.36), (0.155, -0.33), (0.17, 0.26), (0.19, 0.3)], n, mat=m("leather"), **lean),
        lathe([(0.182, 0.2), (0.2, 0.22), (0.2, 0.3), (0.182, 0.32)], n, mat=m("gold"), **lean),
        lathe([(0.15, -0.3), (0.172, -0.28), (0.172, -0.2), (0.155, -0.18)], n, mat=m("gold"), **lean),
    ]
    turn = place(**lean)
    for x, y, h in ((-0.07, 0.03, 0.5), (0.06, 0.05, 0.56), (0.0, -0.07, 0.47)):
        o = join([cyl(0.018, 0.4, sides=5, loc=(x, y, h - 0.24), mat=m("wood"))] + [plate([(0, 0), (0.075, 0.02), (0.075, 0.17), (0, 0.2)], 0.016, m("team"), loc=(x, y, h - 0.16), turn=(0, 0, i * 120)) for i in range(3)])
        o.data.transform(turn)
        parts.append(o)
    return parts


def standard(m, fine):
    """The captain's flag, flying from the shoulders."""
    parts = [cyl(0.032, 1.75, sides=sides(fine, 6, 10), loc=(0.0, 0.34, 0.92), turn=(-7, 0, 0), mat=m("wood"))]
    at = place((0.0, 0.34, 0.92), (-7, 0, 0))
    tip = lathe([(0, 0.82), (0.06, 0.9), (0, 1.12)], 6, mat=m("gold"), smooth=20)
    tip.data.transform(at)
    parts.append(tip)
    steps = sides(fine, 6, 12)
    wave = lambda x: math.sin(x * 5.2) * 0.075 * min(1, x * 2)
    def cloth(x0, x1, z0, z1, thick, mat, notch=0.0, lift=0.0):
        outline = [(x0 + (x1 - x0) * i / steps, z1) for i in range(steps + 1)]
        if notch:
            outline.append((x1 - notch, (z0 + z1) / 2))
        outline += [(x0 + (x1 - x0) * i / steps, z0) for i in range(steps, -1, -1)]
        o = plate(outline, thick, m(mat), smooth=50)
        modify(o, "TRIANGULATE")
        warp(o, lambda p: Vector((p.x, p.y + wave(p.x), p.z - p.x * 0.06)))
        o.data.transform(at)
        return o
    parts.append(cloth(0.0, 0.86, 0.22, 0.8, 0.03, "team", notch=0.17))
    emblem = plate(star(5, 0.16, 0.075, 0.51), 0.05, m("white"), loc=(0.34, 0, 0))
    warp(emblem, lambda p: Vector((p.x, p.y + wave(p.x), p.z - p.x * 0.06)))
    emblem.data.transform(at)
    parts.append(emblem)
    return parts


# ---- What the enemy carries ----


def club_spiked(m, fine):
    n = sides(fine, 8, 14)
    parts = [lathe([(0.0, -0.34), (0.075, -0.32), (0.065, -0.2), (0.06, 0.1), (0.1, 0.45), (0.175, 0.8), (0.185, 1.0), (0.12, 1.13), (0, 1.15)], n, mat=m("wood"), smooth=40)]
    parts.append(lathe([(0.15, 0.6), (0.17, 0.62), (0.185, 0.7), (0.17, 0.72)], n, mat=m("iron")))
    for i in range(9):
        a = i * 2.4
        z = 0.78 + (i % 3) * 0.13
        parts.append(lathe([(0.045, 0), (0, 0.15)], 5, loc=(math.cos(a) * 0.165, math.sin(a) * 0.165, z), turn=(0, 90, math.degrees(a)), mat=m("steel"), smooth=10))
    parts += [ring(0.062, 0.014, n, 5, loc=(0, 0, z), mat=m("leather")) for z in (-0.2, -0.13, -0.06, 0.01)]
    return parts


def club_bone(m, fine):
    n = sides(fine, 8, 14)
    parts = [lathe([(0.075, -0.3), (0.06, 0), (0.065, 0.6), (0.09, 0.85)], n, mat=m("bone"))]
    for z, r in ((-0.34, 0.1), (0.96, 0.16)):
        for s in (-1, 1):
            parts.append(ball(r, n, 7, loc=(s * r * 0.75, 0, z), mat=m("bone")))
    return parts


def axe(m, fine):
    n = sides(fine, 7, 12)
    parts = [lathe([(0.05, -0.36), (0.055, 0), (0.05, 1.12)], n, mat=m("wood"))]
    blade = [(0.02, 0.62), (0.16, 0.66), (0.36, 0.5), (0.44, 0.78), (0.4, 1.1), (0.16, 0.94), (0.02, 0.98)]
    parts.append(plate(blade, 0.07, m("steel"), bevel=0.02, smooth=20))
    parts.append(plate([(-0.02, 0.68), (-0.2, 0.8), (-0.02, 0.92)], 0.07, m("steel"), bevel=0.012, smooth=20))
    parts.append(lathe([(0.075, 0.6), (0.085, 0.62), (0.085, 0.98), (0.075, 1.0)], n, mat=m("iron")))
    return parts


def mace(m, fine):
    n = sides(fine, 9, 16)
    parts = [lathe([(0.07, -0.4), (0.06, 0), (0.06, 0.8)], n, mat=m("wood")), ball(0.3, n, 9, loc=(0, 0, 1.02), mat=m("iron"))]
    for i in range(14):
        y = 1 - (i + 0.5) / 14 * 2
        a = i * 2.39996
        r = math.sqrt(1 - y * y)
        d = Vector((math.cos(a) * r, math.sin(a) * r, y))
        spike = lathe([(0.075, 0), (0, 0.2)], 6, mat=m("steel"), smooth=10)
        spike.data.transform(Matrix.Translation(Vector((0, 0, 1.02)) + d * 0.27) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4())
        parts.append(spike)
    parts.append(lathe([(0.09, 0.64), (0.11, 0.66), (0.11, 0.76), (0.09, 0.78)], n, mat=m("gold")))
    return parts


def sceptre(m, fine):
    n = sides(fine, 9, 16)
    parts = [lathe([(0.09, -0.42), (0.055, -0.36), (0.055, 0.8), (0.12, 0.86), (0.15, 0.95), (0.06, 0.97)], n, mat=m("gold"))]
    parts.append(ball(0.2, sides(fine, 8, 16), sides(fine, 6, 10), loc=(0, 0, 1.12), mat=m("ruby"), smooth=80 if fine else 10))
    for i in range(4):
        a = i / 4 * TAU
        prong = curve([(math.cos(a) * 0.12, math.sin(a) * 0.12, 0.93), (math.cos(a) * 0.27, math.sin(a) * 0.27, 1.1), (math.cos(a) * 0.12, math.sin(a) * 0.12, 1.36)], 3)
        parts.append(tube(prong, [0.045] * (len(prong) - 1) + [0.01], 6, mat=m("gold")))
    return parts


def pot(m, fine):
    """A saucepan, worn as a helmet."""
    n = sides(fine, 12, 24)
    lean = dict(loc=(0, 0.02, 0.62), turn=(-6, 8, 0))
    parts = [lathe([(0.5, 0), (0.545, 0), (0.555, 0.07), (0.53, 0.09), (0.52, 0.46), (0.45, 0.54), (0, 0.55)], n, mat=m("iron"), smooth=40, **lean)]
    parts.append(tube([(0.5, 0, 0.12), (0.75, 0, 0.16), (1.12, 0, 0.2)], [0.045, 0.05, 0.065], 7, mat=m("wood"), **lean))
    parts.append(ball(0.06, 7, 5, loc=(0.03, 0.03, 1.2), mat=m("steel")))
    return parts


def horned_cap(m, fine):
    parts = [dome(m, "leather", fine, r=0.52, low=0.52, top=1.12), band(m, "iron", fine, 0.52, 0.5, 0.1)]
    for s in (-1, 1):
        horn = curve([(s * 0.44, 0.02, 0.74), (s * 0.66, 0.0, 0.84), (s * 0.7, -0.05, 1.12)], 3)
        parts.append(tube(horn, [0.11 * (1 - i / (len(horn) - 1)) + 0.004 for i in range(len(horn))], sides(fine, 6, 10), mat=m("bone")))
    return parts


def buckler(m, fine):
    n = sides(fine, 12, 24)
    face = dict(turn=(90, 0, 0))
    parts = [
        lathe([(0, 0.02), (0.4, 0.0), (0.42, 0.04), (0.38, 0.07), (0, 0.11)], n, mat=m("wood"), **face),
        ring(0.41, 0.045, n, 6, mat=m("iron"), loc=(0, -0.04, 0), turn=(90, 0, 0)),
        lathe([(0.14, 0.08), (0.12, 0.16), (0, 0.2)], n, mat=m("iron"), **face),
    ]
    return parts


# ---- Things on the bridge ----


def cage(m, fine):
    """2.8 wide, 1.9 deep and 1.6 tall, with a domed iron lid and a padlock."""
    n = sides(fine, 7, 10)
    parts = [box((2.86, 1.96, 0.12), loc=(0, 0, 0.06), mat=m("wood_dark"), bevel=0.03)]
    for i in range(7):
        parts.append(box((0.37, 1.8, 0.05), loc=(-1.2 + i * 0.4, 0, 0.135), mat=m("wood"), bevel=0.012))
    for sx in (-1, 1):
        for sy in (-1, 1):
            parts.append(box((0.17, 0.17, 1.56), loc=(sx * 1.33, sy * 0.88, 0.8), mat=m("wood_dark"), bevel=0.03))
            parts.append(ball(0.13, 9, 6, loc=(sx * 1.33, sy * 0.88, 1.68), mat=m("gold")))
            for z in (0.22, 1.42):
                parts.append(box((0.21, 0.21, 0.09), loc=(sx * 1.33, sy * 0.88, z), mat=m("iron"), bevel=0.015))
    for sy in (-1, 1):
        parts.append(box((2.6, 0.13, 0.15), loc=(0, sy * 0.88, 1.5), mat=m("wood_dark"), bevel=0.025))
        for i in range(8):
            parts.append(cyl(0.042, 1.3, sides=n, loc=(-1.12 + i * 0.32, sy * 0.88, 0.8), mat=m("iron")))
    for sx in (-1, 1):
        parts.append(box((0.13, 1.7, 0.15), loc=(sx * 1.33, 0, 1.5), mat=m("wood_dark"), bevel=0.025))
        for i in range(5):
            parts.append(cyl(0.042, 1.3, sides=n, loc=(sx * 1.33, -0.64 + i * 0.32, 0.8), mat=m("iron")))
    # The padlock.
    parts.append(box((0.4, 0.16, 0.34), loc=(0, -1.0, 0.72), mat=m("gold"), bevel=0.045, segments=2 if fine else 1))
    parts.append(tube([(math.cos(a) * 0.13, -1.0, 0.88 + math.sin(a) * 0.19) for a in [i / 6 * math.pi for i in range(7)]], 0.04, 6, mat=m("steel")))
    parts.append(cyl(0.05, 0.04, sides=8, loc=(0, -1.085, 0.74), turn=(90, 0, 0), mat=m("black")))
    parts.append(plate([(-0.025, 0), (0.025, 0), (0.04, -0.12), (-0.04, -0.12)], 0.04, m("black"), loc=(0, -1.085, 0.73)))
    return parts


def beam(m, fine):
    """The bar that a gate's banner hangs from."""
    n = sides(fine, 8, 14)
    parts = [cyl(0.075, 3.1, sides=n, loc=(0, 0, 2.95), turn=(0, 90, 0), mat=m("wood_dark"))]
    for s in (-1, 1):
        parts.append(ball(0.15, sides(fine, 9, 16), sides(fine, 6, 10), loc=(s * 1.62, 0, 2.95), mat=m("gold")))
        parts.append(lathe([(0.1, -0.05), (0.12, -0.03), (0.12, 0.03), (0.1, 0.05)], n, loc=(s * 1.36, 0, 2.95), turn=(0, 90, 0), mat=m("gold")))
    for x in (-1.1, -0.55, 0, 0.55, 1.1):
        parts.append(ring(0.1, 0.028, sides(fine, 10, 16), 6, loc=(x, 0, 2.92), turn=(0, 90, 0), mat=m("gold")))
    return parts
