"""Render di presentazione del corpo: materiale, pavimento, tre luci.
Uso: blender -b <file.blend> --python tools/cgx_render_beauty.py -- <car> <tag> [--open]
"""
import sys
import math

import bpy
from mathutils import Vector

sys.path.insert(0, r"F:\OpenCode Project\Domande\zomboid-cars\tools")
import cgx_common as C

argv = sys.argv[sys.argv.index("--") + 1:]
car, tag = argv[0], argv[1]
open_parts = "--open" in argv
keep_materials = "--keep" in argv

cfg = C.load_car(car)
if open_parts:
    arm = bpy.data.objects.get("CGX")
    if arm:
        for name, spec in cfg["panels"].items():
            pb = arm.pose.bones.get(name)
            if pb:
                pb.rotation_mode = "XYZ"
                pb.rotation_euler[0 if spec["axis"] == "X" else 2] = math.radians(spec["angle"])

ob = [o for o in bpy.data.objects if o.type == "MESH"][0]
mn, mx = C.bbox_world([ob])
centre = (mn + mx) / 2
dim = mx - mn

# materiali: rispetto gli slot gia' presenti (0 carrozzeria, 1 vetro) se ci sono
def paint(m, kind):
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    if not b:
        return
    if kind == "paint":
        b.inputs["Base Color"].default_value = (0.035, 0.085, 0.28, 1.0)
        b.inputs["Metallic"].default_value = 0.55
        b.inputs["Roughness"].default_value = 0.30
        if "Coat Weight" in b.inputs:
            b.inputs["Coat Weight"].default_value = 0.6
    elif kind == "glass":
        b.inputs["Base Color"].default_value = (0.012, 0.016, 0.022, 1.0)
        b.inputs["Metallic"].default_value = 0.0
        b.inputs["Roughness"].default_value = 0.22
        if "Coat Weight" in b.inputs:
            b.inputs["Coat Weight"].default_value = 0.15
    elif kind == "lamp":
        b.inputs["Base Color"].default_value = (0.32, 0.34, 0.38, 1.0)
        b.inputs["Metallic"].default_value = 0.2
        b.inputs["Roughness"].default_value = 0.28
        if "Coat Weight" in b.inputs:
            b.inputs["Coat Weight"].default_value = 0.8
    elif kind == "rubber":
        b.inputs["Base Color"].default_value = (0.012, 0.012, 0.014, 1.0)
        b.inputs["Metallic"].default_value = 0.0
        b.inputs["Roughness"].default_value = 0.75
    elif kind == "rim":
        b.inputs["Base Color"].default_value = (0.42, 0.44, 0.47, 1.0)
        b.inputs["Metallic"].default_value = 0.85
        b.inputs["Roughness"].default_value = 0.28
    else:
        b.inputs["Base Color"].default_value = (0.008, 0.008, 0.010, 1.0)
        b.inputs["Metallic"].default_value = 0.0
        b.inputs["Roughness"].default_value = 0.55


# gli slot si cercano per NOME: l'indice non e' affidabile dopo join e lavorazioni
# i materiali vanno configurati su TUTTE le mesh: le ruote sono oggetti separati
by_name = {}
if not keep_materials:
    for o in [x for x in bpy.data.objects if x.type == "MESH"]:
        for m in o.data.materials:
            if m is not None:
                by_name[m.name] = m
for key, kind in (("Carrozzeria", "paint"), ("Vernice", "paint"), ("Material_0", "paint"),
                  ("Vetro", "glass"), ("Fanale", "lamp"), ("Griglia", "dark"),
                  ("Gomma", "rubber"), ("Cerchio", "rim")):
    if key in by_name:
        paint(by_name[key], kind)
if (not keep_materials) and not any(m.name in ("Carrozzeria", "Vernice", "Material_0") for m in ob.data.materials if m):
    m0 = bpy.data.materials.new("Vernice")
    paint(m0, "paint")
    ob.data.materials.clear()
    ob.data.materials.append(m0)

# pavimento
bpy.ops.mesh.primitive_plane_add(size=40, location=(centre.x, centre.y, 0))
floor = bpy.context.active_object
fm = bpy.data.materials.new("Pavimento")
fm.use_nodes = True
fb = fm.node_tree.nodes.get("Principled BSDF")
if fb:
    fb.inputs["Base Color"].default_value = (0.32, 0.33, 0.35, 1.0)
    fb.inputs["Roughness"].default_value = 0.65
floor.data.materials.append(fm)

world = bpy.data.worlds.new("W")
bpy.context.scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes.get("Background")
if bg:
    bg.inputs[0].default_value = (0.55, 0.58, 0.62, 1.0)
    bg.inputs[1].default_value = 1.0

def lamp(loc, energy, size):
    d = bpy.data.lights.new("L", "AREA")
    d.energy = energy
    d.size = size
    o = bpy.data.objects.new("L", d)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    tt = bpy.data.objects.new("T", None)
    bpy.context.scene.collection.objects.link(tt)
    tt.location = centre
    c = o.constraints.new("TRACK_TO")
    c.target = tt
    c.track_axis = "TRACK_NEGATIVE_Z"
    c.up_axis = "UP_Y"
    return o

s = max(dim.x, dim.y)
lamp((centre.x + s, centre.y - s, s), 1800, s * 0.9)
lamp((centre.x - s, centre.y - s * 0.4, s * 0.7), 700, s * 0.9)
lamp((centre.x - s * 0.3, centre.y + s, s * 0.9), 900, s * 0.8)

sc = bpy.context.scene
engines = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items]
for want in ("BLENDER_EEVEE_NEXT", "BLENDER_EEVEE", "CYCLES"):
    if want in engines:
        sc.render.engine = want
        print("motore:", want)
        break
if sc.render.engine == "CYCLES":
    sc.cycles.samples = 48
    sc.cycles.device = "CPU"
sc.render.resolution_x = 1280
sc.render.resolution_y = 800
sc.render.film_transparent = False

cam_data = bpy.data.cameras.new("c")
cam_data.lens = 85
cam = bpy.data.objects.new("c", cam_data)
sc.collection.objects.link(cam)
sc.camera = cam
tgt = bpy.data.objects.new("t", None)
sc.collection.objects.link(tgt)
tgt.location = centre + Vector((0, 0, 0.05))
con = cam.constraints.new("TRACK_TO")
con.target = tgt
con.track_axis = "TRACK_NEGATIVE_Z"
con.up_axis = "UP_Y"

views = {
    "34ant": (Vector((0.95, 1.20, 0.38)), 2.75, (0, 0, 0.12)),
    "34post": (Vector((-0.95, -1.20, 0.38)), 2.75, (0, 0, 0.12)),
    "lato": (Vector((-1.7, 0.0, 0.20)), 3.05, (0, 0, 0.05)),
}
for name, (d, k, off) in views.items():
    cam.location = centre + d.normalized() * (max(dim) * k)
    tgt.location = centre + Vector(off)
    sc.render.filepath = str(C.car_work(car, "beauty_%s_%s.png" % (tag, name)))
    bpy.ops.render.render(write_still=True)
    print("RENDERED", sc.render.filepath)