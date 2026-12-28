"""Materials, and baking them into textures.

Each material is described once. It is then baked three times: its colours,
with soft shadows and worn edges painted in; how shiny and metallic it is; and
its bumps, which includes rounding off every hard edge.
"""

import math
import os

import bpy
from mathutils import Vector

from toy import *

MATERIALS = {}
TEAM, SKIN, METAL, GLOW, PLAIN = (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 1, 0), (0, 0, 0, 1), (0, 0, 0, 0)


def linear(hexed):
    c = [int(hexed[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c) + (1,)


class Nodes:
    """Wires up shader nodes with less ceremony."""

    def __init__(self, mat):
        self.mat = mat
        self.tree = mat.node_tree
        self.tree.nodes.clear()

    def add(self, kind, inputs=None, **settings):
        n = self.tree.nodes.new("ShaderNode" + kind)
        for k, value in settings.items():
            setattr(n, k, value)
        for k, value in (inputs or {}).items():
            socket = n.inputs[k]
            if isinstance(value, bpy.types.NodeSocket):
                self.tree.links.new(value, socket)
            else:
                socket.default_value = value
        return n

    def math(self, op, a, b=0.0, c=0.0, clamp=False):
        return self.add("Math", {0: a, 1: b, 2: c}, operation=op, use_clamp=clamp).outputs[0]

    def mix(self, t, a, b, blend="MIX"):
        n = self.add("Mix", data_type="RGBA", blend_type=blend, clamp_result=False)
        for key, value in ((0, t), (6, a), (7, b)):
            if isinstance(value, bpy.types.NodeSocket):
                self.tree.links.new(value, n.inputs[key])
            else:
                n.inputs[key].default_value = value
        return n.outputs[2]

    def ramp(self, x, low, high):
        """0 below `low`, 1 above `high` and smooth between."""
        return self.add("MapRange", {0: x, 1: low, 2: high, 3: 0.0, 4: 1.0}, interpolation_type="SMOOTHSTEP").outputs[0]


def material(name, color, rough=0.6, metal=0.0, mask=PLAIN, pattern=None, dark=None, scale=1.0, edge=0.35, round_=0.02, bump=0.5, shadow=None, reach=0.55, spots=(), depth=1.0):
    """`dark` is a second colour that patterns mix in, `edge` is how light worn edges get.

    `spots` are soft patches of another colour, as (centre, size, colour, strength), on
    both the left and right. `depth` is how dark the shadows in the corners go.
    """
    mat = bpy.data.materials.new(name)
    n = Nodes(mat)
    base = linear(color)
    second = linear(dark) if dark else tuple(x * 0.6 for x in base[:3]) + (1,)
    where = n.add("TexCoord").outputs["Object"]
    height = None

    def noise(size, detail=3.0, stretch=None, rough_=0.5):
        vec = where
        if stretch:
            vec = n.add("Mapping", {"Vector": where, "Scale": stretch}).outputs[0]
        return n.add("TexNoise", {"Vector": vec, "Scale": size * scale, "Detail": detail, "Roughness": rough_}).outputs[0]

    colour = base
    roughness = rough
    if pattern == "cloth":
        big = noise(3.0)
        colour = n.mix(n.ramp(big, 0.35, 0.75), base, second)
        height = n.math("ADD", n.math("MULTIPLY", noise(70, 1), 0.12), n.math("MULTIPLY", big, 0.6))
    elif pattern == "leather":
        big, fine = noise(5.0), noise(42, 2)
        colour = n.mix(n.ramp(big, 0.35, 0.7), base, second)
        height = n.math("ADD", n.math("MULTIPLY", fine, 0.35), n.math("MULTIPLY", big, 0.4))
    elif pattern == "wood":
        grain = noise(5.0, 4, (7, 7, 0.75))
        lines = n.add("TexWave", {"Vector": n.add("Mapping", {"Vector": where, "Scale": (1, 1, 0.12)}).outputs[0], "Scale": 5 * scale, "Distortion": 5.0, "Detail": 2.0}).outputs[1]
        mixed = n.math("ADD", n.math("MULTIPLY", grain, 0.65), n.math("MULTIPLY", lines, 0.35))
        colour = n.mix(n.ramp(mixed, 0.3, 0.68), second, base)
        height = mixed
    elif pattern == "planks":
        grain = noise(3.0, 4, (0.7, 6, 6))
        colour = n.mix(n.ramp(grain, 0.3, 0.7), second, base)
        height = grain
    elif pattern == "steel":
        big, brushed = noise(3.0), noise(9, 3, (1, 1, 7))
        colour = n.mix(n.ramp(big, 0.3, 0.75), base, second)
        roughness = n.math("ADD", rough - 0.07, n.math("MULTIPLY", brushed, 0.18))
        height = n.math("MULTIPLY", big, 0.25)
    elif pattern == "mail":
        # Rows of little rings, each row shifted by half a ring.
        vec = n.add("Mapping", {"Vector": where, "Scale": (1, 1, 1)}).outputs[0]
        cells = n.add("TexVoronoi", {"Vector": vec, "Scale": 21 * scale, "Randomness": 0.12}, feature="F1").outputs[0]
        hoop = n.math("SUBTRACT", 1.0, n.math("MULTIPLY", n.math("ABSOLUTE", n.math("SUBTRACT", cells, 0.36)), 5.0), clamp=True)
        colour = n.mix(hoop, second, base)
        height = hoop
    elif pattern == "stone":
        big, fine = noise(1.6, 4), noise(9, 5, rough_=0.65)
        cracks = n.add("TexVoronoi", {"Vector": n.mix(0.12, where, n.add("TexNoise", {"Vector": where, "Scale": 3.0 * scale}).outputs[1]), "Scale": 1.6 * scale}, feature="DISTANCE_TO_EDGE").outputs[0]
        crack = n.ramp(cracks, 0.0, 0.025)
        colour = n.mix(n.ramp(big, 0.35, 0.68), second, base)
        colour = n.mix(n.math("MULTIPLY", n.ramp(fine, 0.52, 0.72), 0.3), colour, tuple(min(1, x * 1.35) for x in base[:3]) + (1,))
        height = n.math("ADD", n.math("MULTIPLY", fine, 0.55), n.math("MULTIPLY", crack, 0.12))
    elif pattern == "skin":
        big, freckles = noise(2.6), n.add("TexVoronoi", {"Vector": where, "Scale": 7 * scale}, feature="F1").outputs[0]
        colour = n.mix(n.ramp(big, 0.4, 0.72), base, second)
        colour = n.mix(n.math("MULTIPLY", n.ramp(freckles, 0.22, 0.12), 0.45), colour, second)
        height = n.math("MULTIPLY", noise(18, 2), 0.35)
    elif pattern == "leaves":
        cells = n.add("TexVoronoi", {"Vector": where, "Scale": 5.5 * scale}, feature="F1").outputs[0]
        big = noise(1.4)
        colour = n.mix(n.ramp(cells, 0.1, 0.75), base, second)
        colour = n.mix(n.math("MULTIPLY", n.ramp(big, 0.45, 0.75), 0.35), colour, second)
        height = n.math("SUBTRACT", 1.0, cells)
    elif pattern == "grass":
        big, fine = noise(0.55, 3), noise(7, 4)
        colour = n.mix(n.ramp(big, 0.4, 0.62), base, second)
        colour = n.mix(n.math("MULTIPLY", n.ramp(fine, 0.5, 0.7), 0.35), colour, tuple(min(1, x * 1.35) for x in base[:3]) + (1,))
        height = fine
    elif pattern == "scales":
        cells = n.add("TexVoronoi", {"Vector": where, "Scale": 9 * scale, "Randomness": 0.35}, feature="F1").outputs[0]
        colour = n.mix(n.ramp(cells, 0.2, 0.6), base, second)
        height = n.math("SUBTRACT", 1.0, cells)

    for centre, size, tint, strength in spots:
        sides = n.add("SeparateXYZ", {0: where}).outputs
        dist = 0.0
        for i, c in enumerate(centre):
            along = n.math("ABSOLUTE", sides[0]) if i == 0 else sides[i]
            dist = n.math("ADD", dist, n.math("POWER", n.math("DIVIDE", n.math("ABSOLUTE", n.math("SUBTRACT", along, c)), size[i]), 2.0))
        colour = n.mix(n.math("MULTIPLY", n.ramp(n.math("SQRT", dist), 1.0, 0.45), strength), colour, linear(tint))

    # Shadows in the corners, light on the edges and a little light from above.
    shade_ = n.add("AmbientOcclusion", {"Distance": reach}, samples=12).outputs[1]
    shade_ = n.math("POWER", shade_, 1.25)
    tight = n.add("AmbientOcclusion", {"Distance": 0.09}, samples=8).outputs[1]
    normal = n.add("NewGeometry").outputs["Normal"]
    rounded = n.add("Bevel", {"Radius": round_}, samples=6).outputs[0]
    facing = n.add("VectorMath", {0: rounded, 1: normal}, operation="DOT_PRODUCT").outputs["Value"]
    worn = n.ramp(facing, 0.985, 0.86)
    worn = n.math("MULTIPLY", worn, n.ramp(tight, 0.45, 0.85))
    up = n.add("SeparateXYZ", {0: normal}).outputs[2]
    lift = n.add("MapRange", {0: up, 1: -1.0, 2: 1.0, 3: 0.8, 4: 1.07}).outputs[0]
    cool = shadow and linear(shadow) or (0.36, 0.3, 0.46, 1)
    light = n.mix(n.math("ADD", n.math("MULTIPLY", n.math("MULTIPLY", shade_, tight), depth), 1.0 - depth), cool, (1, 1, 1, 1))
    colour = n.mix(1.0, colour, light, "MULTIPLY")
    colour = n.mix(1.0, colour, n.add("CombineXYZ", {0: lift, 1: lift, 2: lift}).outputs[0], "MULTIPLY")
    bright = tuple(min(1, x * 1.5 + 0.12) for x in base[:3]) + (1,)
    colour = n.mix(n.math("MULTIPLY", worn, edge), colour, bright)

    n.add("Emission", {"Color": colour}, name="COLOR")
    surface = n.add("CombineXYZ", {0: 1.0, 1: roughness, 2: metal}).outputs[0]
    n.add("Emission", {"Color": surface}, name="SURFACE")
    settings = {"Normal": rounded, "Strength": bump * 0.5, "Distance": 0.012}
    if height is not None:
        settings["Height"] = height
    bumped = n.add("Bump", settings).outputs[0] if height is not None else rounded
    n.add("BsdfDiffuse", {"Normal": bumped}, name="NORMAL")
    n.add("OutputMaterial", name="OUT")
    picture = n.add("TexImage", name="PICTURE")
    n.tree.nodes.active = picture
    mat["mask"] = mask
    MATERIALS[name] = mat
    return mat


def choose(kind, image):
    for mat in MATERIALS.values():
        nodes = mat.node_tree.nodes
        mat.node_tree.links.new(nodes[kind].outputs[0], nodes["OUT"].inputs[0])
        nodes["PICTURE"].image = image
        nodes.active = nodes["PICTURE"]


def paint_mask(obj):
    """Records which parts can be recoloured, as vertex colours."""
    mesh = obj.data
    paint = mesh.color_attributes.new("Color", "FLOAT_COLOR", "CORNER")
    for p in mesh.polygons:
        mask = mesh.materials[p.material_index]["mask"]
        for li in p.loop_indices:
            paint.data[li].color = mask


def edit(obj, action):
    for o in bpy.context.view_layer.objects:
        o.select_set(o == obj)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.select_all(action="SELECT")
    action()
    bpy.ops.object.mode_set(mode="OBJECT")


def area(obj):
    return sum(p.area for p in obj.data.polygons)


def unwrap(objects, importance=None, gap=0.004):
    """Gives every object its own square of one shared picture, sized by how much surface it has."""
    importance = importance or {}
    for o in objects:
        if not o.data.uv_layers:
            o.data.uv_layers.new(name="UV")
        edit(o, lambda: (bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=0.006, area_weight=0.2), bpy.ops.uv.pack_islands(margin=0.008, rotate=True)))
    want = {o: math.sqrt(area(o)) * importance.get(o.name, 1.0) for o in objects}
    order = sorted(objects, key=lambda o: -want[o])

    def shelves(k):
        """Tries to lay squares out in rows. Gives up if they don't fit."""
        spots, x, y, row = {}, 0.0, 0.0, 0.0
        for o in order:
            s = want[o] * k
            if x + s > 1:
                x, y, row = 0.0, y + row, 0.0
            if s > 1 or y + s > 1:
                return None
            spots[o] = (x, y, s)
            x += s
            row = max(row, s)
        return spots

    low, high = 0.0, 1 / min(want.values())
    for _ in range(40):
        mid = (low + high) / 2
        if shelves(mid):
            low = mid
        else:
            high = mid
    for o, (x, y, s) in shelves(low).items():
        for d in o.data.uv_layers[0].data:
            d.uv = (x + gap + d.uv[0] * (s - gap * 2), y + gap + d.uv[1] * (s - gap * 2))


def bake(objects, name, out, size=1024, company=None, samples=12, detail=None):
    """Bakes all three pictures. `company` lists the other objects that should cast shade on each one."""
    company = company or {}
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False
    scene.render.bake.margin = 6
    scene.render.bake.use_selected_to_active = False
    scene.render.bake.use_clear = False
    everyone = [o for o in scene.collection.all_objects if o.type == "MESH"]
    for kind, bake_as in (("COLOR", "EMIT"), ("SURFACE", "EMIT"), ("NORMAL", "NORMAL")):
        side = size if kind == "COLOR" else (detail or size)
        image = bpy.data.images.new(f"{name}-{kind}", side, side, float_buffer=False, alpha=False)
        image.colorspace_settings.name = "sRGB" if kind == "COLOR" else "Non-Color"
        image.generated_color = (0.5, 0.5, 1, 1) if kind == "NORMAL" else (0.5, 0.5, 0.5, 1)
        choose(kind, image)
        scene.cycles.samples = samples if kind == "COLOR" else max(1, samples // 3)
        for o in objects:
            friends = company.get(o.name, [])
            for e in everyone:
                e.hide_render = not (e == o or e in friends)
                e.select_set(False)
            o.select_set(True)
            bpy.context.view_layer.objects.active = o
            bpy.ops.object.bake(type=bake_as)
        path = os.path.join("/tmp", f"{name}-{kind}.png") if not os.environ.get("BAKE_DIR") else os.path.join(os.environ["BAKE_DIR"], f"{name}-{kind}.png")
        image.filepath_raw = path
        image.file_format = "PNG"
        image.save()
        from PIL import Image

        suffix = {"COLOR": "", "SURFACE": "-surface", "NORMAL": "-normal"}[kind]
        Image.open(path).convert("RGB").save(f"{out}{name}{suffix}.webp", quality=90 if kind == "COLOR" else 86, method=5)
    print(f"  baked {name}")


def one_material(objects):
    plain = bpy.data.materials.get("paint") or bpy.data.materials.new("paint")
    for o in objects:
        for p in o.data.polygons:
            p.material_index = 0
        o.data.materials.clear()
        o.data.materials.append(plain)
