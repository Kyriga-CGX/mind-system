"""Render del veicolo con le parti aperte, per verificare le cerniere a occhio.
Uso: blender -b work/<car>/body_parts_rig.blend --python tools/cgx_render_open.py -- <car>
"""
import sys
import math
import bpy
from mathutils import Vector

sys.path.insert(0, r"F:\OpenCode Project\Domande\zomboid-cars\tools")
import cgx_common as C

car = sys.argv[sys.argv.index("--") + 1]
cfg = C.load_car(car)
arm = bpy.data.objects.get("CGX")
if arm is None:
    print("FAIL armatura CGX assente")
    sys.exit(2)
for name, spec in cfg["panels"].items():
    pb = arm.pose.bones.get(name)
    if not pb:
        continue
    pb.rotation_mode = "XYZ"
    idx = 0 if spec["axis"] == "X" else 2
    pb.rotation_euler[idx] = math.radians(spec["angle"])

ob = [o for o in bpy.data.objects if o.type == "MESH"][0]
mn, mx = C.bbox_world([ob])
centre = (mn + mx) / 2
dim = mx - mn
sc = bpy.context.scene
sc.render.engine = "BLENDER_WORKBENCH"
sc.render.resolution_x = 1100
sc.render.resolution_y = 750
sh = sc.display.shading
sh.light = "STUDIO"
sh.color_type = "OBJECT"
sh.show_cavity = True
sh.cavity_type = "BOTH"
sh.background_type = "VIEWPORT"
sh.background_color = (0.12, 0.13, 0.15)
ob.color = (0.74, 0.75, 0.78, 1.0)
cd = bpy.data.cameras.new("c")
cd.lens = 70
cam = bpy.data.objects.new("c", cd)
sc.collection.objects.link(cam)
sc.camera = cam
tgt = bpy.data.objects.new("t", None)
sc.collection.objects.link(tgt)
tgt.location = centre
con = cam.constraints.new("TRACK_TO")
con.target = tgt
con.track_axis = "TRACK_NEGATIVE_Z"
con.up_axis = "UP_Y"
for tag, d in (("34", Vector((1.0, -1.2, 0.55))), ("side", Vector((-1.5, 0.05, 0.28)))):
    cam.location = centre + d.normalized() * (max(dim) * 2.0)
    sc.render.filepath = str(C.car_work(car, "open_%s.png" % tag))
    bpy.ops.render.render(write_still=True)
    print("RENDERED", sc.render.filepath)