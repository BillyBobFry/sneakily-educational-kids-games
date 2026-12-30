"""Custom equipment to go with KayKit's characters.

Colours come from the same small sheets of gradients that the characters use,
with spare cells repainted for things like fire and ice.

    python gear_kaykit.py        (needs `pip install bpy`)
"""

import glob
import math
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(__file__))
import gear
from toy import *

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public/art/")
TEAM, SKIN, METAL, GLOW = (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 1, 0), (0, 0, 0, 1)
PLAIN = (0, 0, 0, 0)

# Each colour is a column and row on the sheet, and what it is made of.
common = {
    "gold": ((0, 3), METAL), "gold_deep": ((1, 3), METAL), "flame": ((2, 3), (0, 0, 0, 0.75)), "flame_core": ((3, 3), GLOW),
    "ice": ((4, 3), (0, 0, 0, 0.45)), "ice_deep": ((5, 3), (0, 0, 0, 0.25)), "bolt": ((6, 3), (0, 0, 0, 0.6)), "candy": ((7, 3), PLAIN),
    # The same fire and lightning with less of a glow, for things too thin to stay bright without looking white.
    "ember": ((2, 3), (0, 0, 0, 0.12)), "spark": ((0, 3), (0, 0, 0, 0.2)),
}
knight = common | {
    "steel": ((3, 1), METAL), "steel_dark": ((4, 0), METAL), "silver": ((2, 1), METAL), "iron": ((4, 0), METAL),
    "leather": ((6, 0), PLAIN), "wood": ((5, 0), PLAIN), "wine": ((2, 2), PLAIN), "team": ((0, 1), TEAM), "black": ((2, 0), PLAIN),
    "white": ((1, 1), PLAIN), "bone": ((1, 0), PLAIN), "fur": ((1, 1), PLAIN),
    "ruby": ((6, 2), (0, 0, 0, 0.15)), "green": ((7, 2), PLAIN), "fish": ((6, 1), PLAIN), "fish_fin": ((4, 1), PLAIN),
    "navy": ((1, 2), METAL), "dragon": ((7, 2), PLAIN), "dragon_dark": ((0, 2), PLAIN), "cone": ((6, 1), PLAIN), "yolk": ((3, 3), PLAIN),
}
# Cells painted over. Nothing in the original models uses these, apart from
# a few straps, which are listed where they are kept.
paint_knight = {
    (0, 3): ("#ffe98f", "#e18a14"), (1, 3): ("#f2b431", "#a85a0c"), (2, 3): ("#ffc53a", "#f0361c"), (3, 3): ("#fff7b0", "#ffb01f"),
    (4, 3): ("#e9fdff", "#69c3ff"), (5, 3): ("#a5e6ff", "#3b86ea"), (6, 3): ("#fffcc0", "#ffc21a"), (7, 3): ("#ff6275", "#cf1238"),
    # Brighter armour, and an orange for fish and traffic cones.
    (3, 0): ("#e4edf7", "#7785a3"), (3, 1): ("#eef5fc", "#8393b0"), (2, 1): ("#eef5fc", "#8393b0"), (6, 1): ("#ffa53d", "#ee4a0c"),
    (6, 2): ("#ff5f7d", "#a80a3a"), (7, 2): ("#8ee65c", "#1f9150"), (0, 2): ("#38b06a", "#0d5a4c"), (1, 2): ("#5a72c9", "#26306e"),
}


def palette(cells, rows=4, cols=8):
    def look(name):
        found = bpy.data.materials.get(name)
        if found:
            return found
        cell, mask = cells[name]
        mat = bpy.data.materials.new(name)
        mat["cell"] = cell
        mat["mask"] = mask
        mat["grid"] = (cols, rows)
        return mat

    return look


def finish(parts, name, masked=True):
    """Points every face at its colour, a little lighter on top, then joins the lot."""
    for o in parts:
        mesh = o.data
        zs = [w.co.z for w in mesh.vertices]
        low, high = min(zs), max(zs)
        uv = mesh.uv_layers.new(name="UV") if not mesh.uv_layers else mesh.uv_layers[0]
        paint = mesh.color_attributes.new("Color", "FLOAT_COLOR", "CORNER")
        for p in mesh.polygons:
            mat = mesh.materials[p.material_index]
            (cx, cy), (cols, rows) = mat["cell"], mat["grid"]
            for li in p.loop_indices:
                w = mesh.vertices[mesh.loops[li].vertex_index].co
                n = mesh.corner_normals[li].vector
                height = (w.z - low) / max(0.001, high - low)
                t = min(0.93, max(0.07, 0.5 - 0.22 * n.z - 0.5 * (height - 0.5)))
                uv.data[li].uv = ((cx + 0.4) / cols, 1 - (cy + t) / rows)
                # Props have no colours to change. Theirs is only see-through where it shines, as props.ts expects.
                paint.data[li].color = mat["mask"] if masked else (1, 1, 1, 1 - 0.5 * mat["mask"][3])
    whole = join(parts, name)
    # One material for the lot, so it draws in one go.
    one = bpy.data.materials.get("paint") or bpy.data.materials.new("paint")
    for p in whole.data.polygons:
        p.material_index = 0
    whole.data.materials.clear()
    whole.data.materials.append(one)
    print(f"  {name}: {triangles(whole)} triangles")
    return whole


def export(path, prefix):
    """Saves everything whose name starts with `prefix`, leaving that part of the name out."""
    bpy.ops.object.select_all(action="DESELECT")
    for o in bpy.data.objects:
        if o.name.startswith(prefix):
            o.name = o.data.name = o.name[len(prefix):]
            o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=path, use_selection=True, export_format="GLB", export_yup=True, export_apply=True, export_animations=False,
        export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_materials="PLACEHOLDER", export_texcoords=True, export_normals=True,
    )
    # Blender adds numbers to names already in use, so clear these out for the next file.
    bpy.ops.object.delete()


def repaint(name, cells):
    """Writes new gradients into the spare cells of a character's colour sheet."""
    from PIL import Image

    path = f"{OUT}characters/{name}.webp"
    image = Image.open(path).convert("RGB")
    size = image.width // 8
    rgb = lambda h: [int(h[i:i + 2], 16) for i in (1, 3, 5)]
    for (cx, cy), (light, dark) in cells.items():
        a, b = rgb(light), rgb(dark)
        for y in range(size * 2):
            t = y / (size * 2)
            colour = tuple(round(a[k] * (1 - t) + b[k] * t) for k in range(3))
            for x in range(size):
                image.putpixel((cx * size + x, cy * size * 2 + y), colour)
    image.save(path, lossless=True)


def tabard(m):
    """A tunic in the player's colour, to go over the armour. Chest first, then skirt."""
    def oval(o, side, front):
        # Boxier than an ellipse, like the body underneath.
        def at(p):
            a = math.atan2(p.y, p.x)
            r = math.hypot(p.x, p.y) / (abs(math.cos(a)) ** 3 + abs(math.sin(a)) ** 3) ** (1 / 3)
            return Vector((math.cos(a) * r * side, math.sin(a) * r * front, p.z))
        return warp(o, at)

    chest = [
        oval(lathe([(1.0, -0.26), (1.03, -0.1), (0.97, 0.06), (0.86, 0.17), (0.7, 0.2)], 16, mat=m("team")), 0.405, 0.4),
        plate(star(5, 0.17, 0.08), 0.05, m("white"), loc=(0, -0.42, -0.07), bevel=0.01),
    ]
    skirt = [
        oval(lathe([(0.98, 0.2), (1.04, 0.12), (1.16, -0.03), (1.08, -0.04), (0.9, 0.1)], 16, mat=m("team")), 0.43, 0.42),
        oval(lathe([(1.15, -0.09), (1.2, -0.08), (1.18, -0.02), (1.14, -0.01), (1.08, -0.04), (1.15, -0.09)], 16, mat=m("gold")), 0.43, 0.42),
    ]
    return chest, skirt


def main():
    reset()
    m = palette(knight)
    hand = lambda parts: parts
    for i, make_sword in enumerate(gear.SWORDS):
        if i:
            finish(make_sword(m, False), f"knight__sword{i}__handslotr")
    finish(gear.crest_plume(m, False), "knight__crest0__head")
    for i, make_helmet in enumerate(gear.HELMETS):
        # KayKit's eyes are high up, so lift the helmets that come down low.
        up = 0.14 if make_helmet in (gear.helmet_great, gear.helmet_samurai) else 0.0
        finish([move(o, (0, 0, up)) for o in make_helmet(m, False)], f"knight__helmet{i + 1}__head")
    finish([move(move(o, (0, -0.2, 0), (0, 90, 0)), turn=(-48, 0, 0)) for o in gear.shield(m, False)], "knight__shield0__handslotl")
    for i in range(len(gear.BOWS)):
        finish([move(o, turn=(0, 0, 180)) for o in gear.drawn(m, False, i)], f"knight__bow{i}__handslotl")
    chest, skirt = tabard(m)
    finish(chest, "knight__tabard__chest")
    finish(skirt, "knight__skirt__hips")
    finish(gear.quiver(m, False), "knight__quiver__chest")
    finish(gear.standard(m, False), "knight__banner__chest")

    for name in list(bpy.data.materials.keys()):
        bpy.data.materials.remove(bpy.data.materials[name]) if name != "paint" else None
    bones = common | {
        "wood": ((5, 0), PLAIN), "leather": ((6, 0), PLAIN), "iron": ((4, 0), METAL), "steel": ((3, 0), METAL), "bone": ((1, 1), PLAIN),
        "ruby": ((7, 3), PLAIN), "wine": ((2, 2), TEAM), "ice": ((4, 3), PLAIN), "green": ((5, 3), PLAIN), "team": ((2, 2), TEAM),
    }
    m = palette(bones)
    for i, thing in enumerate((gear.club_spiked, gear.club_bone, gear.axe)):
        finish(thing(m, False), f"foe__club{i}__handslotr")
    finish(gear.pot(m, False), "foe__helmet0__head")
    finish(gear.horned_cap(m, False), "foe__helmet1__head")
    finish([move(move(o, (0, -0.2, 0)), turn=(-40, 0, 0)) for o in gear.buckler(m, False)], "foe__shield0__handslotl")
    finish([move(o, size=1.1) for o in gear.mace(m, False)], "brute__club0__handslotr")
    finish(gear.sceptre(m, False), "brute__club1__handslotr")
    finish(gear.crown(m, False, r=0.42, z=0.92), "brute__crown__head")

    for name in list(bpy.data.materials.keys()):
        bpy.data.materials.remove(bpy.data.materials[name]) if name != "paint" else None
    world = {
        "wood": ((13, 0), PLAIN), "wood_dark": ((4, 0), PLAIN), "iron": ((12, 0), PLAIN), "steel": ((2, 1), PLAIN),
        "gold": ((5, 2), PLAIN), "black": ((3, 0), PLAIN), "team": ((3, 2), PLAIN), "white": ((9, 0), PLAIN),
        "ice": ((8, 1), PLAIN), "ice_deep": ((9, 1), PLAIN), "candy": ((3, 2), PLAIN), "green": ((9, 2), PLAIN),
        "ember": ((7, 1), GLOW), "spark": ((12, 3), GLOW), "fish": ((6, 0), PLAIN), "fish_fin": ((4, 2), PLAIN),
    }
    m = palette(world, cols=16)
    finish(gear.cage(m, False), "prop__cage", masked=False)
    finish(gear.beam(m, False), "prop__beam", masked=False)
    for i, (_, make_arrow) in enumerate(gear.BOWS):
        finish([move(o, (0, 0.5, 0), (90, 0, 0)) for o in make_arrow(m, False)], f"prop__arrow{i}", masked=False)
    # Each character's equipment is a file of its own, so a game only loads what it needs.
    for who in ("knight", "foe", "brute"):
        export(f"{OUT}characters/{who}-gear.glb", f"{who}__")
    export(f"{OUT}scenery/tools.glb", "prop__")
    repaint("knight", paint_knight)
    # Skeletons keep their glowing eyes, which are in the last cell.
    keep = {k: c for k, c in paint_knight.items() if k in ((0, 3), (1, 3), (4, 3))}
    for role in ("foe", "brute"):
        repaint(role, keep)


if __name__ == "__main__":
    main()
