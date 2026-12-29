"""Things that words can turn into: a cat, a van, a log and so on. Also a knight's horse.

Each is a file of its own in public/art/things/, named for its word, so any
game can load just the ones it needs. Colours are in the points of the model,
so there is no picture to load. Everything is in the game's own units, with
the origin on the ground, or in the hand for things people hold.

    python things.py              (needs `pip install bpy`)
    python things.py cat dog      (only these)
"""

import math
import os
import random
import sys

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, os.path.dirname(__file__))
from toy import *

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public/art/things/")


def paint(top, bottom=None):
    """A colour that fades from top to bottom of each part, as KayKit's do."""
    name = f"{top} {bottom or top}"
    return bpy.data.materials.get(name) or bpy.data.materials.new(name)


def linear(hex_colour):
    parts = [int(hex_colour[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in parts]


BLACK = "#2b2140"
WHITE = "#ffffff"
PINK = "#ff9db0"


def finish(name, parts, ground=True):
    """Joins the parts into one model, with its colours and soft shading in the points."""
    for o in parts:
        zs = [w.co.z for w in o.data.vertices]
        low, high = min(zs), max(zs)
        top, bottom = map(linear, o.data.materials[0].name.split(" ")[:2])
        layer = o.data.color_attributes.new("tone", "FLOAT_COLOR", "POINT")
        for i, w in enumerate(o.data.vertices):
            t = (w.co.z - low) / max(high - low, 1e-6)
            layer.data[i].color = (*[b + (a - b) * t for a, b in zip(top, bottom)], 1)
    o = join(parts, name)
    tree = BVHTree.FromPolygons([w.co for w in o.data.vertices], [p.vertices for p in o.data.polygons])
    size = max(o.dimensions)
    rays = random.Random(4)
    ways = [Vector((rays.gauss(0, 1), rays.gauss(0, 1), rays.gauss(0, 1))).normalized() for _ in range(40)]
    tones = o.data.color_attributes["tone"].data
    for i, w in enumerate(o.data.vertices):
        n = w.normal
        shut = total = 0
        for way in ways:
            facing = way.dot(n)
            if facing <= 0.05:
                continue
            total += facing
            start = w.co + n * size * 0.012
            blocked = tree.ray_cast(start, way, size * 0.35)[0]
            floor = ground and way.z < 0 and start.z / -way.z < size * 0.35
            shut += facing if blocked or floor else 0
        k = 1 - 0.55 * shut / max(total, 1e-6)
        c = tones[i].color
        tones[i].color = (c[0] * k, c[1] * k, c[2] * (k * 0.9 + 0.1), 1)
    o.data.materials.clear()
    print(f"  {name}: {triangles(o)} triangles")
    return o


def eyes(x, y, z, r, turn=0):
    """Big shiny eyes, looking towards -y."""
    out = []
    for s in (-1, 1):
        out.append(ball(r, 10, 7, (s * x, y, z), size=(0.85, 0.5, 1.1), mat=paint(BLACK)))
        out.append(ball(r * 0.36, 6, 4, (s * x - r * 0.25, y - r * 0.45, z + r * 0.45), mat=paint(WHITE)))
    return out


def pair(make_one):
    """Something on the right, and its mirror image on the left."""
    right = make_one()
    return [right, flip(right)]


# ---- Animals ----


def animal(coat, belly, body=(0.2, 0.32, 0.19), head=(0.24, 0.21, 0.21), legs=0.17, leg=0.065, foot=None, up=0.0, neck=0.0):
    """Four legs, a body and a big head, which is where the character comes from."""
    foot = foot or coat
    middle = legs + body[2] * 0.8
    face = (0, -body[1] - head[1] * 0.35 - neck, middle + body[2] * 0.75 + head[2] * 0.55 + up)
    parts = [
        egg(body, 16, 10, 2.4, (0, 0, middle), paint(*coat)),
        egg(head, 18, 12, 2.4, face, paint(*coat)),
        egg((body[0] * 0.72, body[1] * 0.72, body[2] * 0.5), 12, 8, 2.2, (0, 0, middle - body[2] * 0.58), paint(*belly)),
    ]
    for y in (-body[1] * 0.62, body[1] * 0.62):
        parts += pair(lambda: lathe(
            [(leg * 0.8, 0), (leg * 1.15, leg * 0.25), (leg * 1.05, leg * 0.8), (leg * 0.85, legs * 0.7), (leg, legs + 0.06)],
            9, (body[0] * 0.62, y, 0), mat=paint(*foot), smooth=70))
    return parts, Vector(face), middle


def nose(face, head, colour, r=0.035, down=0.02, out=0.0):
    return ball(r, 8, 6, (0, face.y - head[1] - out, face.z - down), size=(1.3, 0.8, 0.9), mat=paint(colour))


def cat():
    coat, belly = ("#ffb04a", "#ee7a22"), ("#fff3dc", "#f5cf9c")
    head = (0.25, 0.2, 0.21)
    parts, f, m = animal(coat, belly, head=head, foot=("#ffa53f", "#fff3dc"))
    parts += eyes(0.105, f.y - 0.185, f.z + 0.03, 0.048)
    parts += pair(lambda: plate([(-0.085, 0), (0.085, 0), (0.035, 0.17)], 0.07, paint(*coat), 0.012, loc=(0.145, f.y, f.z + 0.15), turn=(0, 10, 0)))
    parts += pair(lambda: plate([(-0.045, 0), (0.045, 0), (0.02, 0.1)], 0.02, paint(PINK), loc=(0.148, f.y - 0.036, f.z + 0.17), turn=(0, 10, 0)))
    parts += pair(lambda: ball(0.075, 10, 7, (0.05, f.y - 0.175, f.z - 0.075), size=(1, 0.7, 0.8), mat=paint(*belly)))
    parts.append(nose(f, head, "#e8546e", 0.03, 0.03, 0.03))
    for z in (-0.065, -0.1):
        parts += pair(lambda: box((0.16, 0.008, 0.008), (0.2, f.y - 0.18, f.z + z), (0, z * 120 + 10, 14), paint(WHITE)))
    # Stripes over the back and the head.
    for y in (-0.12, 0.02, 0.16):
        parts.append(ring(0.192, 0.022, 14, 4, (0, y, m), (90, 0, 0), (1.04, 1, 1), paint("#d95e12")))
    parts.append(box((0.03, 0.12, 0.02), (0, f.y - 0.05, f.z + 0.2), (14, 0, 0), paint("#d95e12"), 0.008))
    parts.append(tube(curve([(0, 0.28, m + 0.05), (0, 0.44, m + 0.12), (0, 0.46, m + 0.34), (0, 0.36, m + 0.46)], 4), [0.05] * 11 + [0.055, 0.03], 8, paint(*coat)))
    return parts


def rat():
    coat, belly = ("#a9adc6", "#6f7391"), ("#e4e2ee", "#bdbbd0")
    head = (0.15, 0.2, 0.14)
    parts, f, m = animal(coat, belly, (0.16, 0.24, 0.16), head, 0.09, 0.045, (PINK, "#e8738c"))
    parts += eyes(0.07, f.y - 0.165, f.z + 0.045, 0.036)
    parts += pair(lambda: ball(0.1, 12, 8, (0.13, f.y + 0.07, f.z + 0.14), size=(1, 0.3, 1), mat=paint(*coat)))
    parts += pair(lambda: ball(0.07, 10, 7, (0.13, f.y + 0.045, f.z + 0.14), size=(1, 0.25, 1), mat=paint(PINK)))
    parts.append(nose(f, head, "#ff6f8d", 0.036, 0.02))
    parts.append(box((0.055, 0.02, 0.06), (0, f.y - 0.17, f.z - 0.1), mat=paint(WHITE), bevel=0.006))
    parts.append(tube(curve([(0, 0.2, m), (0.06, 0.36, 0.08), (-0.08, 0.5, 0.06), (0.05, 0.66, 0.12)], 4), [0.034, 0.032, 0.03, 0.03, 0.028, 0.027, 0.026, 0.025, 0.024, 0.022, 0.02, 0.018, 0.012], 7, paint(PINK, "#e8738c")))
    return parts


def dog():
    coat, belly = ("#c98a4b", "#96582a"), ("#fff6e6", "#ead2ac")
    head = (0.23, 0.2, 0.2)
    parts, f, m = animal(coat, belly, (0.2, 0.31, 0.19), head, 0.2, 0.068, ("#c98a4b", "#fff6e6"))
    parts += eyes(0.095, f.y - 0.18, f.z + 0.055, 0.044)
    parts.append(egg((0.12, 0.12, 0.09), 12, 8, 2.4, (0, f.y - 0.19, f.z - 0.055), paint(*belly)))
    parts.append(ball(0.05, 10, 7, (0, f.y - 0.3, f.z - 0.005), size=(1.2, 0.8, 0.85), mat=paint(BLACK)))
    parts.append(egg((0.045, 0.02, 0.075), 8, 6, 2.2, (0, f.y - 0.24, f.z - 0.15), paint("#ff6f8d", "#e8436a")))
    # Long floppy ears.
    parts += pair(lambda: egg((0.05, 0.085, 0.16), 10, 8, 2.3, (0.235, f.y + 0.02, f.z + 0.0), paint("#7d4520", "#5d3014")))
    parts.append(ball(0.09, 10, 7, (0.095, f.y - 0.12, f.z + 0.07), size=(1, 0.75, 1.15), mat=paint("#fff6e6", "#ead2ac")))
    parts.append(ring(0.155, 0.032, 16, 6, (0, -0.31, m + 0.15), (62, 0, 0), mat=paint("#ff4f5e", "#c81e3a")))
    parts.append(cyl(0.045, 0.02, sides=12, loc=(0, -0.44, m + 0.04), turn=(80, 0, 0), mat=paint("#ffd23f", "#e18a14")))
    parts.append(tube(curve([(0, 0.27, m + 0.06), (0, 0.4, m + 0.2), (0, 0.42, m + 0.34)], 4), [0.05, 0.052, 0.054, 0.054, 0.052, 0.05, 0.045, 0.038, 0.02], 8, paint(*belly)))
    return parts


def fox():
    coat, belly = ("#ff8a35", "#e0561a"), ("#ffffff", "#f1dfd0")
    head = (0.24, 0.2, 0.19)
    parts, f, m = animal(coat, belly, (0.18, 0.3, 0.18), head, 0.2, 0.06, ("#5a2d3a", "#3b1c2c"))
    parts += eyes(0.105, f.y - 0.18, f.z + 0.04, 0.042)
    parts += pair(lambda: egg((0.1, 0.08, 0.075), 10, 7, 2.2, (0.115, f.y - 0.115, f.z - 0.075), paint(*belly)))
    parts.append(tube([(0, f.y - 0.12, f.z - 0.04), (0, f.y - 0.26, f.z - 0.055), (0, f.y - 0.34, f.z - 0.05)], [0.1, 0.06, 0.028], 10, paint(*coat), squash=0.85))
    parts.append(ball(0.04, 8, 6, (0, f.y - 0.35, f.z - 0.04), mat=paint(BLACK)))
    parts += pair(lambda: plate([(-0.09, 0), (0.09, 0), (0.03, 0.22)], 0.07, paint(*coat), 0.012, loc=(0.14, f.y, f.z + 0.12), turn=(0, 8, 0)))
    parts += pair(lambda: plate([(-0.05, 0), (0.05, 0), (0.017, 0.13)], 0.02, paint("#5a2d3a"), loc=(0.143, f.y - 0.036, f.z + 0.15), turn=(0, 8, 0)))
    parts.append(tube(curve([(0, 0.24, m), (0, 0.42, m + 0.02), (0, 0.58, m + 0.18)], 4), [0.05, 0.075, 0.1, 0.12, 0.125, 0.13, 0.13, 0.12, 0.1], 10, paint(*coat)))
    parts.append(tube([(0, 0.56, m + 0.15), (0, 0.62, m + 0.25), (0, 0.66, m + 0.36)], [0.11, 0.085, 0.01], 10, paint(*belly)))
    return parts


def hog():
    coat, belly = ("#f79aa6", "#d9647c"), ("#ffc3c5", "#ee8f9d")
    head = (0.24, 0.2, 0.22)
    parts, f, m = animal(coat, belly, (0.27, 0.36, 0.25), head, 0.13, 0.075, ("#f79aa6", "#8c3f5c"), up=-0.09)
    parts += eyes(0.1, f.y - 0.18, f.z + 0.06, 0.038)
    parts.append(cyl(0.105, 0.12, 0.115, sides=14, loc=(0, f.y - 0.22, f.z - 0.035), turn=(90, 0, 0), size=(1.15, 0.85, 1), mat=paint("#ffb6bd", "#ee8496"), bevel=0.02))
    parts += pair(lambda: ball(0.026, 8, 5, (0.045, f.y - 0.285, f.z - 0.035), size=(0.8, 0.4, 1.2), mat=paint("#8c2f4c")))
    parts += pair(lambda: plate([(-0.075, 0), (0.075, 0), (0.05, 0.13), (0.0, 0.16)], 0.05, paint(*coat), 0.014, loc=(0.15, f.y - 0.05, f.z + 0.16), turn=(-28, 22, 0)))
    parts += pair(lambda: tube([(0.11, f.y - 0.2, f.z - 0.11), (0.15, f.y - 0.25, f.z - 0.07), (0.155, f.y - 0.25, f.z + 0.01)], [0.026, 0.022, 0.004], 7, paint("#fffbe8", "#ead9a8")))
    # A bristly crest, and a curly tail.
    for i in range(6):
        parts.append(plate([(-0.05, 0), (0.05, 0), (0.0, 0.12)], 0.04, paint("#6d2f4d"), loc=(0, -0.3 + i * 0.1, m + 0.2 + (0.03 if 0 < i < 5 else -0.01)), turn=(0, 0, 90)))
    parts.append(tube([(math.sin(i * 0.9) * 0.05, 0.35 + i * 0.016, m + 0.08 + math.cos(i * 0.9) * 0.05) for i in range(12)], 0.018, 6, paint(*coat)))
    return parts


def bug():
    """Big enough to ride."""
    shell = ("#ff5548", "#c3183a")
    parts = [
        egg((0.52, 0.62, 0.42), 22, 14, 2.1, (0, 0.08, 0.34), paint(*shell)),
        egg((0.47, 0.58, 0.2), 18, 8, 2.4, (0, 0.05, 0.24), paint("#3d2b5c", BLACK)),
        egg((0.32, 0.26, 0.27), 18, 12, 2.2, (0, -0.6, 0.38), paint("#4a3670", BLACK)),
        box((0.03, 1.12, 0.02), (0, 0.1, 0.755), mat=paint(BLACK)),
    ]
    warp(parts[-1], lambda p: Vector((p.x, p.y, p.z)))
    parts.pop()
    parts.append(tube([(0, 0.08 + math.sin(a) * 0.62, 0.34 + math.cos(a) * 0.425) for a in [math.radians(d) for d in range(-68, 80, 12)]], 0.022, 5, paint(BLACK)))
    base = parts[0]
    for x, y, r in ((0.27, -0.2, 0.1), (0.33, 0.22, 0.115), (0.15, 0.5, 0.085)):
        for s in (-1, 1):
            a = Vector((s * x / 0.52, (y - 0.08) / 0.62, 0))
            z = math.sqrt(max(0.05, 1 - a.x ** 2 - a.y ** 2))
            n = Vector((a.x / 0.52, a.y / 0.62, z / 0.42)).normalized()
            dot = ball(r, 12, 6, size=(1, 1, 0.22), mat=paint(BLACK))
            dot.data.transform(Matrix.Translation((s * x, y, 0.34 + z * 0.42)) @ Vector((0, 0, 1)).rotation_difference(n).to_matrix().to_4x4())
            parts.append(dot)
    # Goggly eyes, a grin and feelers.
    parts += pair(lambda: ball(0.13, 14, 10, (0.13, -0.76, 0.52), mat=paint(WHITE, "#dfe6f7")))
    parts += pair(lambda: ball(0.065, 10, 7, (0.115, -0.865, 0.53), size=(1, 0.6, 1), mat=paint(BLACK)))
    parts += pair(lambda: tube(curve([(0.1, -0.7, 0.62), (0.16, -0.82, 0.82), (0.26, -0.95, 0.86)], 3), 0.02, 6, paint(BLACK)))
    parts += pair(lambda: ball(0.05, 8, 6, (0.26, -0.95, 0.87), mat=paint("#ffd23f", "#ffa81f")))
    parts.append(tube([(math.sin(a) * 0.13, -0.835 + abs(a) * 0.05, 0.36 - math.cos(a) * 0.07) for a in (-1.2, -0.8, -0.4, 0, 0.4, 0.8, 1.2)], 0.016, 5, paint(WHITE)))
    for y in (-0.32, 0.06, 0.42):
        parts += pair(lambda: tube([(0.36, y, 0.26), (0.6, y - 0.03, 0.3), (0.68, y - 0.05, 0.03)], [0.05, 0.045, 0.05], 7, paint("#4a3670", BLACK)))
    return parts


# ---- Things in a skeleton's hand or on his head ----


def bat():
    parts = [
        lathe([(0.0, -0.17), (0.055, -0.16), (0.055, -0.12), (0.036, -0.1), (0.036, 0.2), (0.075, 0.55), (0.105, 0.85), (0.1, 0.98), (0.06, 1.04), (0, 1.05)], 14, mat=paint("#f0b469", "#b8692c"), smooth=50),
    ]
    for z in (-0.06, 0.0, 0.06, 0.12):
        parts.append(ring(0.036, 0.014, 12, 5, (0, 0, z), mat=paint("#ff4f5e", "#c81e3a")))
    parts.append(lathe([(0.098, 0.74), (0.107, 0.745), (0.111, 0.8), (0.104, 0.805)], 14, mat=paint("#ff4f5e", "#c81e3a")))
    return parts


def pan():
    iron = paint("#6f6a8c", "#3b3557")
    dish = [(0.0, 0.0), (0.27, 0.0), (0.34, 0.085), (0.315, 0.085), (0.26, 0.025), (0.0, 0.025)]
    parts = [
        lathe(dish, 22, (0, 0.045, 0.72), (90, 0, 0), mat=iron, smooth=45),
        box((0.075, 0.04, 0.5), (0, 0.02, 0.17), mat=paint("#e8553f", "#a82a2a"), bevel=0.016),
        box((0.05, 0.03, 0.12), (0, 0.02, 0.41), mat=iron, bevel=0.008),
        # Somebody was in the middle of breakfast.
        egg((0.17, 0.03, 0.15), 14, 6, 2.0, (0.02, 0.005, 0.72), paint(WHITE, "#f3ead2")),
        ball(0.07, 12, 8, (0.03, -0.02, 0.73), size=(1, 0.6, 1), mat=paint("#ffd23f", "#ff9d12")),
    ]
    return parts


def hat():
    """Tall and floppy, and far too big for a skeleton. It covers his eyes."""
    cloth, inside = paint("#8f5be8", "#4f2aa8"), paint("#38206e")
    return [
        lathe([(0.4, 0.03), (0.38, 0.35), (0.42, 0.72), (0.39, 0.76), (0.0, 0.77)], 24, mat=cloth, smooth=50),
        lathe([(0.39, 0.035), (0.36, 0.35), (0.38, 0.7), (0.0, 0.7)], 24, mat=inside, smooth=50),
        lathe([(0.385, 0.0), (0.6, 0.0), (0.645, 0.03), (0.6, 0.055), (0.4, 0.06)], 24, mat=cloth, smooth=50),
        lathe([(0.402, 0.06), (0.415, 0.065), (0.405, 0.2), (0.39, 0.205)], 24, mat=paint("#ffd23f", "#ff9d12"), smooth=50),
        box((0.19, 0.03, 0.17), (0, -0.415, 0.13), mat=paint("#fff2a8", "#ffd23f"), bevel=0.02),
        box((0.1, 0.035, 0.08), (0, -0.42, 0.13), mat=paint("#5a35b8"), bevel=0.01),
    ]


def cap():
    red, white = paint("#ff5b5b", "#cf1f45"), paint(WHITE, "#dfe6f7")
    dome = [(0.44, 0.0), (0.445, 0.1), (0.41, 0.24), (0.32, 0.36), (0.18, 0.43), (0.0, 0.455)]
    parts = [lathe(dome, 20, mat=red, smooth=60)]
    peak = egg((0.36, 0.36, 0.035), 20, 6, 2.6, (0, -0.42, 0.05), paint("#3f7cf0", "#2450b8"))
    warp(peak, lambda p: Vector((p.x, p.y, p.z - p.x * p.x * 0.35)))
    parts += [peak, ball(0.055, 10, 7, (0, 0, 0.455), size=(1, 1, 0.7), mat=paint("#3f7cf0", "#2450b8"))]
    parts.append(plate([(x * 0.13, z * 0.13) for x, z in star()], 0.03, white, loc=(0, -0.415, 0.23), turn=(-20, 0, 0)))
    return parts


def map_():
    paper = paint("#fff8dc", "#ffe6ad")
    parts = []
    # Folded in four, like a real one.
    for i in range(4):
        parts.append(box((0.225, 0.012, 0.62), ((i - 1.5) * 0.21, 0, 0.0), (0, 0, 22 if i % 2 else -22), paper))
    front = lambda x: -0.012 - 0.04 * (1 - abs(((x / 0.21 + 2) % 2) - 1)) * 1.0 - 0.012
    trail = [(-0.33, -0.2), (-0.22, -0.08), (-0.26, 0.08), (-0.08, 0.14), (0.02, 0.0), (0.14, 0.04)]
    for x, z in trail:
        parts.append(box((0.05, 0.05, 0.025), (x, -0.02, z), mat=paint("#a8602a")))
    for t in (45, -45):
        parts.append(box((0.17, 0.09, 0.04), (0.27, -0.012, 0.12), (0, t, 0), paint("#e8234f")))
    for x, z in ((-0.12, -0.16), (0.12, -0.18)):
        parts.append(plate([(-0.06, 0), (0.06, 0), (0, 0.13)], 0.09, paint("#3fae5a", "#1f8a4c"), loc=(x, -0.012, z)))
    return parts


# ---- Bigger surprises ----


def fan():
    body = paint("#5fd4d0", "#1f97a8")
    parts = [
        lathe([(0.34, 0), (0.36, 0.05), (0.3, 0.1), (0.07, 0.15), (0.055, 0.2), (0.055, 0.72)], 20, mat=body, smooth=50),
        cyl(0.17, 0.3, 0.13, sides=16, loc=(0, 0.2, 1.05), turn=(-90, 0, 0), mat=body, bevel=0.03),
        ring(0.6, 0.032, 28, 6, (0, 0, 1.05), (90, 0, 0), mat=paint(WHITE, "#cfd8ee")),
        ring(0.6, 0.024, 28, 6, (0, 0.13, 1.05), (90, 0, 0), mat=paint(WHITE, "#cfd8ee")),
        ring(0.33, 0.014, 22, 5, (0, -0.06, 1.05), (90, 0, 0), mat=paint(WHITE, "#cfd8ee")),
        ball(0.075, 10, 7, (0, -0.09, 1.05), size=(1, 0.5, 1), mat=paint("#ffd23f", "#ff9d12")),
    ]
    for i in range(10):
        a = i / 10 * TAU
        parts.append(tube([(math.cos(a) * 0.05, -0.08, 1.05 + math.sin(a) * 0.05), (math.cos(a) * 0.33, -0.065, 1.05 + math.sin(a) * 0.33), (math.cos(a) * 0.6, 0, 1.05 + math.sin(a) * 0.6)], 0.012, 5, paint(WHITE, "#cfd8ee")))
    return parts


def fan_blades():
    """Spins about its own middle, which the game puts at (0, 1.05, 0)."""
    parts = [cyl(0.09, 0.1, sides=12, turn=(90, 0, 0), mat=paint("#ffd23f", "#ff9d12"))]
    for i in range(4):
        blade = egg((0.15, 0.018, 0.24), 12, 6, 2.2, (0, 0, 0.29), paint("#ff6f8d", "#e8436a"))
        move(blade, turn=(0, 0, 24))
        parts.append(move(blade, (0, 0.03, 0), (0, i * 90, 0)))
    return parts


def van():
    side = paint("#ffcf3a", "#f58a1f")
    white, glass, black = paint(WHITE, "#e6e0ee"), paint("#a8ecff", "#4fa9e0"), paint("#4a4266", BLACK)
    parts = [
        box((1.1, 1.9, 0.52), (0, 0.05, 0.5), mat=side, bevel=0.09, segments=3),
        box((1.06, 1.55, 0.6), (0, 0.2, 0.98), mat=white, bevel=0.13, segments=3, taper=(0.88, 0.94)),
        box((0.86, 0.06, 0.34), (0, -0.56, 1.0), (9, 0, 0), glass, 0.025),
        box((0.36, 0.08, 0.12), (0, -0.93, 0.52), mat=black, bevel=0.03),
        box((1.14, 0.12, 0.13), (0, -0.89, 0.29), mat=paint("#cfd8ee", "#8a93b8"), bevel=0.04),
        box((1.14, 0.12, 0.13), (0, 1.0, 0.29), mat=paint("#cfd8ee", "#8a93b8"), bevel=0.04),
        # A surfboard, because why not.
        egg((0.22, 0.85, 0.045), 16, 8, 2.0, (0.08, 0.2, 1.36), paint("#ff6f8d", "#e8436a")),
        box((0.06, 1.5, 0.02), (0.08, 0.2, 1.4), mat=white),
    ]
    parts += pair(lambda: ball(0.11, 12, 8, (0.38, -0.9, 0.54), size=(1, 0.45, 1), mat=paint("#fffbe0", "#ffe98a")))
    for y, w in ((-0.18, 0.4), (0.36, 0.44), (0.76, 0.2)):
        parts += pair(lambda: box((0.05, w, 0.3), (0.51, y, 1.02), (0, -6, 0), glass, 0.02))
    for y in (-0.52, 0.62):
        parts += pair(lambda: cyl(0.24, 0.2, sides=18, loc=(0.5, y, 0.24), turn=(0, 90, 0), mat=black, bevel=0.04))
        parts += pair(lambda: cyl(0.12, 0.05, sides=12, loc=(0.6, y, 0.24), turn=(0, 90, 0), mat=white, bevel=0.015))
    return parts


def rug():
    red, gold, blue = paint("#ff6070", "#d92a55"), paint("#ffd23f"), paint("#4b7cf0")
    parts = [
        box((1.5, 1.05, 0.05), (0, 0, 0.03), mat=red, bevel=0.015, cuts=5),
        box((1.3, 0.86, 0.02), (0, 0, 0.052), mat=gold, cuts=5),
        box((1.2, 0.76, 0.02), (0, 0, 0.056), mat=blue, cuts=5),
    ]
    for x in (-0.4, 0, 0.4):
        parts.append(box((0.27, 0.27, 0.02), (x, 0, 0.061), (0, 0, 45), gold))
        parts.append(box((0.15, 0.15, 0.02), (x, 0, 0.066), (0, 0, 45), red))
    for i in range(9):
        for s in (-1, 1):
            parts.append(box((0.13, 0.045, 0.025), (s * 0.81, (i - 4) * 0.116, 0.022), mat=gold, taper=(1, 0.7)))
    return parts


def vessel(profile, wall, sides, mat, inside):
    """Something hollow, open at the top."""
    inner = [(max(0, r - wall), z + (wall if i == 0 else 0)) for i, (r, z) in enumerate(profile)]
    return [
        lathe([(0, profile[0][1]), *profile, inner[-1]], sides, mat=mat, smooth=50),
        lathe([(0, inner[0][1]), *inner], sides, mat=inside, smooth=50),
    ]


def jug():
    parts = vessel([(0.3, 0.0), (0.42, 0.16), (0.44, 0.36), (0.34, 0.62), (0.27, 0.8), (0.32, 0.98)], 0.045, 24, paint("#5aa8ff", "#2459c8"), paint("#1b3f94"))
    for o in parts:
        # Pull the rim out into a spout.
        warp(o, lambda p: Vector((p.x, p.y - 0.2 * max(0, (p.z - 0.72) / 0.26) ** 1.5 * max(0, 1 - abs(p.x) / 0.2) * (1 if p.y < 0 else 0), p.z + (0.06 if p.y < -0.2 and p.z > 0.9 and abs(p.x) < 0.15 else 0))))
    parts.append(tube(curve([(0, 0.27, 0.86), (0, 0.55, 0.88), (0, 0.6, 0.55), (0, 0.4, 0.3)], 5), 0.052, 8, paint("#ffd23f", "#ff9d12")))
    parts.append(lathe([(0.442, 0.27), (0.455, 0.3), (0.452, 0.38), (0.432, 0.42)], 24, mat=paint(WHITE, "#dfe6f7"), smooth=50))
    parts.append(lathe([(0.0, 0.84), (0.26, 0.84)], 18, mat=paint("#aef0ff")))
    return parts


def mug():
    """Big enough to trap a bug under. The game turns it upside down."""
    parts = vessel([(0.68, 0.0), (0.72, 0.05), (0.72, 1.25), (0.7, 1.32)], 0.07, 28, paint("#4fd6a0", "#1b9a78"), paint("#0f6a58"))
    parts.append(tube(curve([(0.68, 0, 1.02), (1.02, 0, 1.06), (1.12, 0, 0.66), (1.0, 0, 0.3), (0.68, 0, 0.3)], 5), 0.085, 9, paint("#4fd6a0", "#1b9a78")))
    for a in range(0, 360, 60):
        spot = plate([(x * 0.19, z * 0.19) for x, z in star()], 0.05, paint(WHITE, "#dff7ee"), loc=(0, -0.715, 0.66))
        if a != 90:
            parts.append(move(spot, turn=(0, 0, a)))
    return parts


def box_():
    card, tape = paint("#e8b878", "#b97a3e"), paint("#fff0c4", "#eec988")
    return [
        box((1.15, 1.15, 1.0), (0, 0, 0.5), mat=card, bevel=0.025, cuts=2),
        box((0.22, 1.17, 1.02), (0, 0, 0.5), mat=tape, bevel=0.01),
        box((1.16, 0.012, 0.012), (0, -0.576, 0.8), mat=paint("#a3662e")),
        *[plate([(-0.06, 0), (0.06, 0), (0.06, 0.12), (0.12, 0.12), (0, 0.24), (-0.12, 0.12), (-0.06, 0.12)], 0.02, paint("#8a4f22"), loc=(x, -0.58, 0.2)) for x in (-0.38, 0.38)],
    ]


def log():
    """Lies along the path, long enough to cross a river on."""
    bark, wood = paint("#a86a3c", "#6b3a22"), paint("#ffdca0", "#f0b469")
    length, r = 4.6, 0.42
    trunk = lathe([(r, -length / 2), (r * 1.02, -length * 0.3), (r * 0.97, -0.4), (r * 1.03, 0.6), (r * 0.98, length * 0.36), (r, length / 2)], 12, mat=bark, smooth=30)
    dent = random.Random(3)
    ridge = [dent.uniform(0.93, 1.06) for _ in range(12)]
    warp(trunk, lambda p: Vector((p.x * ridge[int(round(math.atan2(p.y, p.x) / TAU * 12)) % 12], p.y * ridge[int(round(math.atan2(p.y, p.x) / TAU * 12)) % 12], p.z)))
    parts = [trunk]
    for s in (-1, 1):
        parts.append(cyl(r * 0.87, 0.05, sides=14, loc=(0, 0, s * length / 2), mat=wood))
        parts.append(ring(r * 0.55, 0.02, 14, 4, (0, 0, s * (length / 2 + 0.026)), mat=paint("#c98a4b")))
        parts.append(ring(r * 0.27, 0.02, 12, 4, (0, 0, s * (length / 2 + 0.026)), mat=paint("#c98a4b")))
    for o in parts:
        move(o, (0, 0, 0), (90, 0, 0))
    parts.append(cyl(0.11, 0.42, 0.09, sides=9, loc=(0.42, -1.1, 0.12), turn=(0, 62, 0), mat=bark))
    parts.append(cyl(0.075, 0.03, sides=9, loc=(0.6, -1.1, 0.215), turn=(0, 62, 0), mat=wood))
    for o in parts:
        move(o, (0, 0, r))
    for x, y, k in ((0.0, 0.9, 1), (-0.16, -0.5, 0.8), (0.14, 1.7, 0.7)):
        parts.append(egg((0.3 * k, 0.42 * k, 0.09), 10, 5, 2.2, (x, y, 2 * r - 0.05), paint("#8ee65c", "#4cb04a")))
    return parts


def zap():
    """A bolt of lightning, standing on its point."""
    shape = [(0.06, 0), (0.62, 1.35), (0.22, 1.25), (0.75, 2.6), (0.3, 2.45), (0.85, 4.4), (-0.1, 4.4), (-0.42, 2.1), (-0.02, 2.2), (-0.38, 0.95), (-0.04, 1.02)]
    return [
        plate(shape, 0.16, paint("#fff6a0", "#ffc21a"), 0.03),
        plate([(x * 0.55 + 0.05, z * 0.94 + 0.16) for x, z in shape], 0.2, paint("#ffffff", "#fff7c0")),
    ]


def nap():
    """A pillow, for somebody about to have one."""
    pillow = egg((0.42, 0.3, 0.13), 20, 10, 3.4, (0, 0, 0.13), paint(WHITE, "#c9d4f2"))
    warp(pillow, lambda p: Vector((p.x * (1 + 0.16 * abs(p.y / 0.3) ** 3), p.y * (1 + 0.2 * abs(p.x / 0.42) ** 3), p.z)))
    parts = [pillow]
    for x in (-0.24, 0, 0.24):
        for y in (-0.13, 0.13):
            parts.append(egg((0.035, 0.035, 0.012), 8, 4, 2, (x + (0.12 if y > 0 else 0) - 0.06, y, 0.247), paint("#6fa0ff")))
    return parts


def zed():
    mat = paint("#cfe0ff", "#7fa6ff")
    return [
        box((0.34, 0.1, 0.08), (0, 0, 0.15), mat=mat, bevel=0.015),
        box((0.34, 0.1, 0.08), (0, 0, -0.15), mat=mat, bevel=0.015),
        box((0.09, 0.1, 0.36), (0, 0, 0), (0, 42, 0), mat, 0.015),
    ]


# ---- Made-up words become made-up creatures ----


def monster(skin, change=None):
    return egg((0.34, 0.3, 0.36), 20, 14, 2.3, (0, 0, 0.36), paint(*skin), change)


def grin(z, y, wide=0.14, teeth=2):
    parts = [egg((wide, 0.03, 0.06), 14, 6, 2.2, (0, y, z), paint("#5a1230"))]
    for i in range(teeth):
        x = (i - (teeth - 1) / 2) * wide * 0.7
        parts.append(plate([(-0.03, 0), (0.03, 0), (0, -0.055)], 0.03, paint(WHITE), loc=(x, y - 0.03, z + 0.045)))
    return parts


def feet(colour, x=0.15):
    return pair(lambda: egg((0.1, 0.14, 0.06), 10, 6, 2.3, (x, -0.06, 0.05), paint(*colour)))


def monster0():
    """One big eye."""
    parts = [monster(("#8ee65c", "#2fa84f")), *feet(("#2fa84f", "#1f7a40")), *grin(0.24, -0.285)]
    parts += [ball(0.16, 16, 11, (0, -0.21, 0.5), mat=paint(WHITE, "#dfe6f7")), ball(0.08, 12, 8, (0, -0.345, 0.5), size=(1, 0.55, 1), mat=paint(BLACK)), ball(0.028, 6, 5, (-0.03, -0.39, 0.54), mat=paint(WHITE))]
    parts += pair(lambda: tube([(0.12, 0, 0.66), (0.17, 0, 0.8), (0.25, 0, 0.86)], [0.05, 0.035, 0.008], 8, paint("#fff2a8", "#ffc23a")))
    return parts


def monster1():
    """Three eyes on stalks."""
    parts = [monster(("#ff8fd0", "#c9459e")), *feet(("#c9459e", "#8f2c78")), *grin(0.33, -0.29, 0.17, 3)]
    for x, h in ((-0.2, 0.84), (0, 0.98), (0.2, 0.86)):
        parts.append(tube([(x * 0.6, 0, 0.62), (x, -0.02, h - 0.06)], 0.032, 7, paint("#ff8fd0", "#e06cb6")))
        parts.append(ball(0.095, 12, 9, (x, -0.03, h), mat=paint(WHITE, "#f3dff0")))
        parts.append(ball(0.046, 9, 6, (x, -0.11, h), size=(1, 0.6, 1), mat=paint(BLACK)))
    return parts


def monster2():
    """All fluff and horns."""
    parts = [monster(("#6fb6ff", "#3563d8"))]
    fluff = random.Random(5)
    for i in range(44):
        z = 1 - 2 * (i + 0.5) / 44
        a = i * 2.39996
        n = Vector((math.cos(a) * math.sqrt(1 - z * z), math.sin(a) * math.sqrt(1 - z * z), z))
        if n.y < -0.55 and -0.55 < n.z < 0.55:
            continue
        tuft = lathe([(0.075, 0), (0.05, 0.08), (0.0, 0.17 + fluff.random() * 0.05)], 6, mat=paint("#9ad0ff", "#4a86f0"))
        tuft.data.transform(Matrix.Translation(Vector((n.x * 0.3, n.y * 0.27, 0.37 + n.z * 0.32))) @ Vector((0, 0, 1)).rotation_difference(n + Vector((0, 0, -0.35))).to_matrix().to_4x4())
        parts.append(tuft)
    parts += feet(("#ffd23f", "#ff9d12"))
    parts += eyes(0.12, -0.3, 0.47, 0.06) + grin(0.28, -0.295, 0.12, 2)
    parts += pair(lambda: tube([(0.17, 0, 0.62), (0.3, 0, 0.74), (0.27, 0, 0.92)], [0.065, 0.05, 0.008], 8, paint("#fff6e6", "#ead2ac")))
    return parts


# ---- Skeleton land ----

bone = lambda: paint("#fffbe8", "#d8cfb8")


def skull():
    parts = [
        egg((0.36, 0.36, 0.33), 18, 12, 2.3, (0, 0, 0.42), bone()),
        box((0.36, 0.3, 0.2), (0, -0.14, 0.12), mat=bone(), bevel=0.05, segments=2),
    ]
    parts += pair(lambda: egg((0.1, 0.07, 0.115), 12, 8, 2.2, (0.145, -0.32, 0.4), paint(BLACK)))
    parts.append(plate([(-0.045, 0), (0.045, 0), (0, 0.08)], 0.06, paint(BLACK), loc=(0, -0.345, 0.22)))
    for x in (-0.1, 0, 0.1):
        parts.append(box((0.016, 0.02, 0.1), (x, -0.293, 0.1), mat=paint(BLACK)))
    return parts


def ribs():
    """The rest of something enormous, sticking out of the ground."""
    parts = []
    for i, k in enumerate((0.75, 1, 1.05, 0.9, 0.65)):
        y = (i - 2) * 0.62
        parts += pair(lambda: tube(curve([(0.62 * k, y, -0.15), (0.95 * k, y - 0.08, 0.75 * k), (0.62 * k, y - 0.14, 1.5 * k), (0.12 * k, y - 0.16, 1.72 * k)], 4), [0.13, 0.13, 0.128, 0.125, 0.12, 0.115, 0.11, 0.105, 0.1, 0.09, 0.08, 0.065, 0.03], 8, bone()))
    return parts


def grave():
    stone = paint("#b9b4d6", "#6d6796")
    outline = [(-0.36, 0), (0.36, 0), (0.36, 0.62)] + [(math.cos(a) * 0.36, 0.62 + math.sin(a) * 0.34) for a in [math.radians(d) for d in range(20, 180, 20)]] + [(-0.36, 0.62)]
    parts = [plate(outline, 0.2, stone, 0.035), box((0.95, 0.42, 0.13), (0, 0, 0.05), mat=stone, bevel=0.035)]
    parts += [ball(0.16, 14, 9, (0, -0.1, 0.66), size=(1, 0.2, 0.92), mat=bone()), box((0.15, 0.06, 0.09), (0, -0.1, 0.51), mat=bone(), bevel=0.02)]
    parts += pair(lambda: ball(0.042, 8, 6, (0.06, -0.128, 0.65), size=(1, 0.3, 1.15), mat=paint(BLACK)))
    parts.append(egg((0.14, 0.1, 0.05), 9, 5, 2.2, (0.24, -0.04, 0.88), paint("#8ee65c", "#4cb04a")))
    return parts


def horse():
    """A knight's horse in a blue coat. Its legs are separate so that it can gallop."""
    coat, dark = paint("#c98a55", "#94572f"), paint("#5b3327", "#3b1f1c")
    cloth, trim = paint("#2f7de1", "#1d56b4"), paint("#ffd23f", "#e18a14")
    parts = [
        egg((0.36, 0.8, 0.38), 20, 14, 2.4, (0, 0.05, 1.02), coat),
        tube(curve([(0, -0.5, 1.12), (0, -0.82, 1.5), (0, -0.95, 1.86)], 5), [0.3, 0.29, 0.275, 0.26, 0.245, 0.235, 0.225, 0.215, 0.21, 0.205, 0.2], 12, coat, squash=1.25),
        egg((0.21, 0.27, 0.25), 16, 11, 2.4, (0, -1.02, 1.98), coat),
        egg((0.17, 0.26, 0.17), 14, 10, 2.5, (0, -1.32, 1.84), paint("#f3d9b8", "#d9ac80")),
    ]
    parts += eyes(0.185, -1.14, 2.05, 0.052)
    parts += pair(lambda: ball(0.028, 8, 5, (0.075, -1.565, 1.87), size=(1, 0.5, 1.2), mat=dark))
    parts += pair(lambda: plate([(-0.075, 0), (0.075, 0), (0.01, 0.25)], 0.07, coat, 0.012, loc=(0.12, -0.92, 2.17), turn=(0, 10, 0)))
    # The mane, in lumps down the back of the neck.
    for i in range(6):
        t = i / 5
        parts.append(egg((0.075, 0.15, 0.17), 10, 7, 2.2, (0, -0.84 + t * 0.52, 2.16 - t * 0.72), dark))
    parts.append(egg((0.085, 0.13, 0.12), 10, 7, 2.2, (0, -1.1, 2.24), dark))
    parts.append(tube(curve([(0, 0.8, 1.2), (0, 1.08, 1.22), (0, 1.22, 0.92), (0, 1.2, 0.55)], 4), [0.06, 0.08, 0.1, 0.12, 0.135, 0.145, 0.15, 0.15, 0.145, 0.13, 0.11, 0.08, 0.02], 9, dark))
    # The coat hangs over the back, with a gold hem and a saddle on top.
    parts.append(egg((0.41, 0.56, 0.4), 20, 12, 2.7, (0, 0.14, 1.06), cloth))
    parts += pair(lambda: box((0.05, 0.94, 0.46), (0.39, 0.14, 0.86), (0, -5, 0), cloth, 0.02))
    parts += pair(lambda: box((0.06, 0.98, 0.09), (0.41, 0.14, 0.62), (0, -5, 0), trim, 0.02))
    parts += pair(lambda: plate(star(5, 0.15, 0.07), 0.03, paint(WHITE), loc=(0.425, 0.14, 0.9), turn=(0, 0, 90)))
    parts.append(egg((0.25, 0.32, 0.1), 14, 8, 2.6, (0, 0.05, 1.45), paint("#8c4a2f", "#5e2c20")))
    parts.append(box((0.38, 0.09, 0.2), (0, 0.34, 1.54), (-12, 0, 0), paint("#8c4a2f", "#5e2c20"), 0.035, 2))
    # Reins and a noseband.
    parts.append(ring(0.17, 0.026, 14, 6, (0, -1.27, 1.86), (90, 0, 0), mat=trim))
    parts.append(ring(0.265, 0.045, 16, 6, (0, -0.62, 1.29), (42, 0, 0), size=(1, 1.25, 1), mat=trim))
    return parts


def horse_leg():
    return [
        tube([(0, 0, 0.12), (0, 0, -0.1), (0, 0.01, -0.36), (0, 0, -0.66)], [0.15, 0.15, 0.115, 0.115], 10, paint("#b97a48", "#94572f")),
        cyl(0.15, 0.17, 0.125, sides=12, loc=(0, -0.01, -0.735), mat=paint("#5b3327", "#3b1f1c"), bevel=0.02),
    ]


THINGS = {
    "bones": [skull, ribs, grave],
    "bat": [bat], "cat": [cat], "hat": [hat], "rat": [rat],
    "pan": [pan], "fan": [fan, fan_blades], "van": [van],
    "bug": [bug], "rug": [rug], "jug": [jug], "mug": [mug],
    "cap": [cap], "map": [map_], "nap": [nap, zed], "zap": [zap],
    "dog": [dog], "log": [log], "hog": [hog],
    "fox": [fox], "box": [box_],
    "horse": [horse, horse_leg],
    "monsters": [monster0, monster1, monster2],
}
# Held or worn, so the ground isn't near.
HELD = {"bat", "pan", "hat", "cap", "map", "zap", "fan_blades", "zed", "horse_leg"}


def main(only):
    os.makedirs(OUT, exist_ok=True)
    for word, makers in THINGS.items():
        if only and word not in only:
            continue
        reset()
        for maker in makers:
            name = maker.__name__.strip("_").replace("_", "-")
            finish(name, maker(), ground=name.replace("-", "_") not in HELD)
        bpy.ops.export_scene.gltf(
            filepath=f"{OUT}{word}.glb", export_format="GLB", export_materials="NONE", export_animations=False,
            export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_normals=True, export_texcoords=False, export_yup=True,
        )


main(sys.argv[1:])
