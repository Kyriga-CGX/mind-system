"""Incolla le proporzioni del blob (decimato) sulla topologia del loft.

Uso: blender -b work/<car>/body_loft.blend --python tools/cgx_shrinkwrap.py -- <car> <target.blend>

Il loft da' facce piatte, spalle, padiglione e passaruota; il corpo a pannelli ottenuto
dal generato (2k tris) da' le proporzioni vere. Lo shrinkwrap fonde le due cose.
"""
import sys
import bpy

sys.path.insert(0, r"F:\OpenCode Project\Domande\zomboid-cars\tools")
import cgx_common as C

argv = sys.argv[sys.argv.index("--") + 1:]
car = argv[0]
target_path = argv[1]
offset = float(argv[2]) if len(argv) > 2 else 0.0

loft = [o for o in bpy.data.objects if o.type == "MESH"][0]
bpy.context.view_layer.objects.active = loft

with bpy.data.libraries.load(target_path, link=False) as (src, dst):
    dst.objects = ["Body"]
tgt = dst.objects[0]
bpy.context.scene.collection.objects.link(tgt)

mod = loft.modifiers.new("sw", "SHRINKWRAP")
mod.target = tgt
mod.wrap_method = "NEAREST_SURFACEPOINT"
mod.offset = offset
bpy.ops.object.modifier_apply(modifier=mod.name)
bpy.data.objects.remove(tgt, do_unlink=True)

me = loft.data
me.calc_loop_triangles()
mn, mx = C.bbox_world([loft])
dim = mx - mn
print("dopo shrinkwrap: vertici=%d tris=%d  L=%.3f W=%.3f H=%.3f z[min %.3f max %.3f]" % (
    len(me.vertices), len(me.loop_triangles), dim.y, dim.x, dim.z, mn.z, mx.z))
out = C.car_work(car, "body_loft_shrink.blend")
bpy.ops.wm.save_as_mainfile(filepath=str(out))
print("OK %s" % out)