import sys, bpy
sys.path.insert(0, r"F:\OpenCode Project\Domande\zomboid-cars\tools")
import cgx_common as C
car = sys.argv[sys.argv.index("--")+1]
cfg = C.load_car(car); w = cfg["wheels"]
ob = [o for o in bpy.data.objects if o.type=='MESH'][0]
bpy.context.view_layer.objects.active = ob
bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.remove_doubles(threshold=0.0004); bpy.ops.object.mode_set(mode="OBJECT")
rm = ob.modifiers.new("vox","REMESH"); rm.mode="VOXEL"; rm.voxel_size=0.035
bpy.ops.object.modifier_apply(modifier=rm.name)
mn,mx = C.bbox_world([ob]); half_x = mx.x
print("voxel: tris=%d  half_x=%.3f" % (C.mesh_stats(ob)["tris"], half_x))
for label, y in (("ant", w["axle_b_y"]), ("post", w["axle_a_y"])):
    for sign in (1,-1):
        inner, outer = 0.42, half_x+0.10
        depth = outer-inner
        bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.375, depth=depth,
            location=(sign*(inner+depth/2.0), y, 0.2325), rotation=(0,1.5707963,0))
        cut = bpy.context.active_object
        bpy.context.view_layer.objects.active = ob
        m = ob.modifiers.new("b","BOOLEAN"); m.operation="DIFFERENCE"; m.solver="MANIFOLD"; m.object=cut
        ok = True
        try: bpy.ops.object.modifier_apply(modifier=m.name)
        except Exception as e: ok = False; print("   APPLY FALLITO", e)
        bpy.data.objects.remove(cut, do_unlink=True)
        mn2,mx2 = C.bbox_world([ob])
        print("   %-5s %s apply=%s tris=%6d z[min %.4f max %.4f] isole=%d aperti=%d" % (
            label, "L" if sign>0 else "R", ok, C.mesh_stats(ob)["tris"], mn2.z, mx2.z,
            C.mesh_stats(ob)["islands"], C.mesh_stats(ob)["boundary_edges"]))