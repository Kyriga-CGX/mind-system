"""Foglio viste: 3 prospettiche + 3 ortografiche, materiali esistenti.

Uso: blender -b work/<car>/body_wheels.blend --python tools/cgx_render_sheet.py -- <car> <tag>
"""
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, r"F:\OpenCode Project\Domande\zomboid-cars\tools")
import cgx_common as C

argv = sys.argv[sys.argv.index("--") + 1:]
car, tag = argv[0], argv[1]

meshes = [o for o in bpy.data.objects if o.type == "MESH"]
mn = Vector((1e9, 1e9, 1e9))
mx = Vector((-1e9, -1e9, -1e9))
for o in meshes:
    a, b = C.bbox_world([o])
    for i in range(3):
        mn[i] = min(mn[i], a[i])
        mx[i] = max(mx[i], b[i])
centre = (mn + mx) / 2
dim = mx - mn

sc = bpy.context.scene
sc.render.engine = "BLENDER_EEVEE" if "BLENDER_EEVEE" in [
    e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items] else "CYCLES"
sc.render.resolution_x = 1000
sc.render.resolution_y = 640

if not sc.world:
    sc.world = bpy.data.worlds.new("W")
sc.world.use_nodes = True
bg = sc.world.node_tree.nodes.get("Background")
if bg:
    bg.inputs[0].default_value = (0.52, 0.55, 0.60, 1.0)

bpy.ops.mesh.primitive_plane_add(size=60, location=(centre.x, centre.y, 0))
floor = bpy.context.active_object
fm = bpy.data.materials.new("Pav")
fm.use_nodes = True
fb = fm.node_tree.nodes.get("Principled BSDF")
if fb:
    fb.inputs["Base Color"].default_value = (0.30, 0.31, 0.33, 1.0)
    fb.inputs["Roughness"].default_value = 0.7
floor.data.materials.append(fm)

for loc, energy in (((centre.x + 6, centre.y - 6, 6), 2200), ((centre.x - 6, centre.y - 2, 5), 900),
                    ((centre.x, centre.y + 7, 5), 1100)):
    d = bpy.data.lights.new("L", "AREA")
    d.energy = energy
    d.size = 5
    o = bpy.data.objects.new("L", d)
    sc.collection.objects.link(o)
    o.location = loc
    t = bpy.data.objects.new("T", None)
    sc.collection.objects.link(t)
    t.location = centre
    c = o.constraints.new("TRACK_TO")
    c.target = t
    c.track_axis = "TRACK_NEGATIVE_Z"
    c.up_axis = "UP_Y"

cd = bpy.data.cameras.new("c")
cd.lens = 80
cam = bpy.data.objects.new("c", cd)
sc.collection.objects.link(cam)
sc.camera = cam
tg = bpy.data.objects.new("tg", None)
sc.collection.objects.link(tg)
tg.location = centre
con = cam.constraints.new("TRACK_TO")
con.target = tg
con.track_axis = "TRACK_NEGATIVE_Z"
con.up_axis = "UP_Y"

views = [
    ("p34ant", "persp", Vector((0.95, 1.20, 0.36)), 2.75, 0.10),
    ("p34post", "persp", Vector((-0.95, -1.20, 0.36)), 2.75, 0.10),
    ("plato", "persp", Vector((-1.75, 0.0, 0.20)), 2.95, 0.04),
    ("ofront", "ortho", Vector((0.0, 1.0, 0.0)), 2.15, 0.0),
    ("opost", "ortho", Vector((0.0, -1.0, 0.0)), 2.15, 0.0),
    ("otop", "ortho", Vector((0.0, 0.0001, 1.0)), 5.20, 0.0),
]
for name, kind, d, k, zoff in views:
    cd.type = "ORTHO" if kind == "ortho" else "PERSP"
    if kind == "ortho":
        cd.ortho_scale = k
    tg.location = centre + Vector((0, 0, zoff))
    cam.location = centre + d.normalized() * (max(dim) * 3.4)
    sc.render.filepath = str(C.car_work(car, "view_%s_%s.png" % (tag, name)))
    bpy.ops.render.render(write_still=True)
    print("RENDERED", sc.render.filepath)