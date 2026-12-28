"""What the original characters share: materials, and saving."""

import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bake import *
from rig import *
from toy import *

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public/art/original/")
DRAFT = os.environ.get("DRAFT") == "1"

# colour, second colour, pattern, roughness, metalness, mask, and anything else
LOOKS = {
    "steel": ("#c9d5e6", "#a3b2ca", "steel", 0.34, 0.55, METAL, {"edge": 0.7}),
    "steel_dark": ("#8493ad", "#66748f", "steel", 0.42, 0.5, METAL, {"edge": 0.5}),
    "silver": ("#dfe8f5", "#b9c6dc", "steel", 0.28, 0.6, METAL, {"edge": 0.7}),
    "iron": ("#5b6378", "#454b5e", "steel", 0.5, 0.45, METAL, {"edge": 0.7}),
    "gold": ("#ffc83a", "#f0a01c", "steel", 0.32, 0.55, METAL, {"edge": 0.8}),
    "gold_deep": ("#e09a1f", "#b9720f", "steel", 0.36, 0.55, METAL, {"edge": 0.7}),
    "mail": ("#a4b0c4", "#4d566b", "mail", 0.5, 0.45, METAL, {"edge": 0.2, "bump": 1.4}),
    "team": ("#f4f4f4", "#d9d9d9", "cloth", 0.85, 0.0, TEAM, {"edge": 0.35, "shadow": "#8c8c8c"}),
    "cream": ("#fff3dc", "#efdcb8", "cloth", 0.85, 0.0, PLAIN, {}),
    "leather": ("#8f5530", "#6f3d20", "leather", 0.62, 0.0, PLAIN, {"edge": 0.55, "bump": 0.9}),
    "leather_dark": ("#5b3524", "#452619", "leather", 0.6, 0.0, PLAIN, {"edge": 0.55, "bump": 0.9}),
    "wood": ("#b87842", "#8a5228", "wood", 0.7, 0.0, PLAIN, {"edge": 0.6, "bump": 0.9}),
    "wine": ("#a3264d", "#7c1838", "leather", 0.6, 0.0, PLAIN, {}),
    "skin": ("#ffcfa6", "#ffc094", None, 0.58, 0.0, SKIN, {"edge": 0.0, "shadow": "#c0704e", "depth": 0.8, "spots": [((0.3, -0.36, 1.1), (0.1, 0.2, 0.075), "#ff8f7c", 0.75), ((0, -0.5, 1.15), (0.05, 0.1, 0.045), "#ff9f86", 0.5)]}),
    "blush": ("#ff9d86", None, None, 0.6, 0.0, SKIN, {"edge": 0.0, "shadow": "#c0704e"}),
    "hair": ("#7a4526", "#5c3019", "wood", 0.6, 0.0, PLAIN, {"edge": 0.5, "scale": 1.3}),
    "black": ("#241d33", None, None, 0.25, 0.0, PLAIN, {"edge": 0.15}),
    "eye": ("#2b1a2e", None, None, 0.12, 0.0, PLAIN, {"edge": 0.0}),
    "shine": ("#ffffff", None, None, 0.2, 0.0, (0, 0, 0, 0.35), {"edge": 0.0, "shadow": "#ffffff"}),
    "mouth": ("#7c2d3a", None, None, 0.5, 0.0, PLAIN, {"edge": 0.0}),
    "white": ("#fffaf0", "#efe6d8", None, 0.5, 0.0, PLAIN, {"edge": 0.2}),
    "bone": ("#fff0cf", "#e2c48f", "wood", 0.5, 0.0, PLAIN, {"edge": 0.4}),
    "fur": ("#fffdf7", "#e4dccb", "cloth", 0.95, 0.0, PLAIN, {"bump": 1.5}),
    "ruby": ("#ff2f55", "#c4103a", None, 0.12, 0.0, (0, 0, 0, 0.15), {"edge": 0.6}),
    "green": ("#44c25a", "#279845", "cloth", 0.6, 0.0, PLAIN, {}),
    "navy": ("#3b52a8", "#2a3a80", "leather", 0.42, 0.1, METAL, {"edge": 0.7}),
    "fish": ("#ff9a3d", "#f46f1c", "scales", 0.3, 0.0, PLAIN, {"scale": 1.4, "bump": 0.9}),
    "fish_fin": ("#ffcf4d", "#ff9a2b", "wood", 0.45, 0.0, PLAIN, {}),
    "dragon": ("#5fce4f", "#38a046", "scales", 0.45, 0.0, PLAIN, {"bump": 0.9}),
    "dragon_dark": ("#1f8f5a", "#136b4b", "leather", 0.5, 0.0, PLAIN, {}),
    "cone": ("#ff7a1f", "#f0590c", None, 0.5, 0.0, PLAIN, {"edge": 0.5}),
    "yolk": ("#ffc21f", "#ffa50f", None, 0.15, 0.0, (0, 0, 0, 0.12), {"edge": 0.0}),
    "flame": ("#ff6a1f", "#f23b16", "cloth", 0.5, 0.0, (0, 0, 0, 0.75), {"edge": 0.7}),
    "flame_core": ("#ffe25a", "#ffc02e", None, 0.5, 0.0, GLOW, {"edge": 0.0}),
    "ice": ("#c8f3ff", "#8fd8ff", None, 0.1, 0.0, (0, 0, 0, 0.4), {"edge": 0.9}),
    "ice_deep": ("#6cc3ff", "#4a9df2", None, 0.1, 0.0, (0, 0, 0, 0.25), {"edge": 0.9}),
    "bolt": ("#ffe23d", "#ffc414", None, 0.35, 0.0, (0, 0, 0, 0.6), {"edge": 0.9}),
    "goblin": ("#9bd653", "#5fae3f", "skin", 0.55, 0.0, SKIN, {"edge": 0.25, "shadow": "#2f7a4a", "depth": 0.7}),
    "goblin_dark": ("#5aa23c", "#3f8436", None, 0.55, 0.0, SKIN, {"edge": 0.0, "shadow": "#2f7a4a"}),
    "ogre": ("#5fb6c4", "#3b87a6", "skin", 0.55, 0.0, SKIN, {"edge": 0.25, "shadow": "#3a4f94", "scale": 0.8, "depth": 0.7, "spots": [((0, -0.45, 0.8), (0.36, 0.3, 0.33), "#b4e6d8", 0.95), ((0, -0.52, 1.36), (0.1, 0.14, 0.12), "#8f8fd0", 0.45)]}),
    "ogre_dark": ("#3a86a5", "#2d6b92", None, 0.55, 0.0, SKIN, {"edge": 0.0, "shadow": "#3a4f94"}),
    "belly": ("#a9dfd6", "#86c9c9", "skin", 0.55, 0.0, SKIN, {"edge": 0.0, "shadow": "#3a6f94", "scale": 0.8}),
    "ear": ("#f08f86", None, None, 0.6, 0.0, PLAIN, {"edge": 0.0}),
    "eyeball": ("#ffe25e", "#ffd23a", None, 0.12, 0.0, (0, 0, 0, 0.12), {"edge": 0.0, "shadow": "#c97a1a"}),
    "nail": ("#f3e3b5", "#d9bf86", None, 0.4, 0.0, PLAIN, {}),
    "tooth": ("#fffbea", "#f1e3b8", None, 0.25, 0.0, PLAIN, {"edge": 0.2}),
    "hide": ("#a8744a", "#7d4f2e", "cloth", 0.9, 0.0, PLAIN, {"edge": 0.4, "bump": 1.3}),
    "patch": ("#f0b545", "#d99526", "cloth", 0.9, 0.0, PLAIN, {}),
    "rope": ("#e0bf84", "#b98f52", "wood", 0.9, 0.0, PLAIN, {"edge": 0.6}),
    "mane": ("#4a2f5c", "#352043", "wood", 0.6, 0.0, PLAIN, {"edge": 0.6}),
    "candy": ("#f0244a", "#d3123a", None, 0.18, 0.0, PLAIN, {"edge": 0.2}),
}


def look(name):
    if name not in MATERIALS:
        color, dark, pattern, rough, metal, mask, extra = LOOKS[name]
        material(name, color, rough, metal, mask, pattern, dark, **extra)
    return MATERIALS[name]


def keep(o):
    """Marks a thin piece, such as a hem, that can't lose any points."""
    o["keep"] = True
    return o


def slim(pieces, most, together=False):
    """Takes out points that don't change the shape much, so that phones can draw a crowd.

    `together` shares the points out over the whole thing, rather than piece by piece.
    """
    if together:
        pieces = [join(pieces)]
    fixed = sum(triangles(o) for o in pieces if o.get("keep"))
    loose = sum(triangles(o) for o in pieces if not o.get("keep"))
    share = (most - fixed) / max(1, loose)
    for o in pieces:
        n = triangles(o)
        if share < 1 and not o.get("keep") and n > 40:
            modify(o, "TRIANGULATE")
            modify(o, "DECIMATE", ratio=max(share, 36 / n), use_collapse_triangulate=True)
            shade(o, 50)
    return join(pieces)


def paint_white(o):
    """Scenery isn't recoloured, but some of it glows, which goes in the alpha."""
    mesh = o.data
    paint = mesh.color_attributes.new("Color", "FLOAT_COLOR", "CORNER")
    for p in mesh.polygons:
        glow = mesh.materials[p.material_index]["mask"][3]
        for li in p.loop_indices:
            paint.data[li].color = (1, 1, 1, 1 - glow)


def save(name, parts, rig, clips, size=2048, importance=None, budget=None):
    """`parts` is a dict of lists of objects, by name. Bakes their pictures and writes the model."""
    os.makedirs(OUT, exist_ok=True)
    parts = {key: slim(pieces, (budget or {}).get(key, 1300), rig is None) for key, pieces in parts.items()}
    for key, o in parts.items():
        o.name = key
        paint_mask(o) if rig else paint_white(o)
        print(f"  {key}: {triangles(o)} triangles")
    objects = list(parts.values())
    unwrap(objects, importance)
    if os.environ.get("BAKE") != "0":
        bake(objects, name, OUT, size // 2 if DRAFT else size, samples=2 if DRAFT else 5, detail=size // 2)
    one_material(objects)
    write_glb(f"{OUT}{name}.glb", objects, rig, clips)
