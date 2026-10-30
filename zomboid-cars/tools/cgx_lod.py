"""Riduzione a un budget di triangoli, con dissolvenza planare e sfumatura per angolo.

Uso: blender -b work/<car>/clean.blend --python tools/cgx_lod.py -- <car> <triangoli> [--angle 25]
"""
import sys
import math

import bpy
from mathutils import Matrix

sys.path.insert(0, r"F:\OpenCode Project\Domande\zomboid-cars\tools")
import cgx_common as C

argv = sys.argv[sys.argv.index("--") + 1:]
car = argv[0]
target = int(argv[1])
angle = float(argv[argv.index("--angle") + 1]) if "--angle" in argv else 25.0

ob = [o for o in bpy.data.objects if o.type == "MESH"][0]
bpy.context.view_layer.objects.active = ob
ob.select_set(True)
me = ob.data
me.calc_loop_triangles()
start = len(me.loop_triangles)

dm = ob.modifiers.new("dec", "DECIMATE")
dm.decimate_type = "COLLAPSE"
dm.ratio = min(1.0, float(target) / max(1, start))
bpy.ops.object.modifier_apply(modifier=dm.name)

pl = ob.modifiers.new("pl", "DECIMATE")
pl.decimate_type = "DISSOLVE"
pl.angle_limit = math.radians(angle)
bpy.ops.object.modifier_apply(modifier=pl.name)

bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.quads_convert_to_tris(quad_method="BEAUTY", ngon_method="BEAUTY")
bpy.ops.object.mode_set(mode="OBJECT")
done = False
for op in ("shade_smooth_by_angle", "shade_auto_smooth"):
    fn = getattr(bpy.ops.object, op, None)
    if fn:
        try:
            fn(angle=math.radians(38))
            done = True
            break
        except Exception:
            pass
if not done:
    bpy.ops.object.shade_smooth()

me = ob.data
me.calc_loop_triangles()
print("riduzione: %d -> %d triangoli (bersaglio %d)" % (start, len(me.loop_triangles), target))
out = C.car_work(car, "lod_%d.blend" % target)
bpy.ops.wm.save_as_mainfile(filepath=str(out))
print("OK %s" % out)