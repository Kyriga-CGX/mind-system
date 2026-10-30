import sys
import bpy
sys.path.insert(0, r"F:\OpenCode Project\Domande\zomboid-cars\tools")
import cgx_common as C
car, radius = sys.argv[sys.argv.index("--")+1], float(sys.argv[sys.argv.index("--")+2])
cfg = C.load_car(car); w = cfg["wheels"]
ya, yb = w["axle_a_y"], w["axle_b_y"]
ob = [o for o in bpy.data.objects if o.type == "MESH"][0]
bpy.context.view_layer.objects.active = ob
mn, mx = C.bbox_world([ob])
print("inizio: tris=%d H=%.3f |x|max=%.3f" % (C.mesh_stats(ob)["tris"], (mx-mn).z, mx.x))
half_x = mx.x
for label, y in (("anteriore", yb), ("posteriore", ya)):
    for sign in (1, -1):
        inner, outer = 0.42, half_x + 0.10
        depth = outer - inner
        cx = sign * (inner + depth/2.0)
        bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=radius, depth=depth,
            location=(cx, y, radius*0.62), rotation=(0, 1.5707963, 0))
        cut = bpy.context.active_object
        bpy.ops.object.modifier_add if False else None
        bpy.context.view_layer.objects.active = ob
        m = ob.modifiers.new("b", "BOOLEAN"); m.operation="DIFFERENCE"; m.solver="EXACT"; m.object=cut
        bpy.ops.object.modifier_apply(modifier=m.name)
        bpy.data.objects.remove(cut, do_unlink=True)
        mn, mx = C.bbox_world([ob])
        st = C.mesh_stats(ob)
        print("  %s %s: tris=%d isole=%d H=%.3f z[min %.3f max %.3f]" % (label, "L" if sign>0 else "R", st["tris"], st["islands"], (mx-mn).z, mn.z, mx.z))