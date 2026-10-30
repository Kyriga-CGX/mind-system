import sys, bpy
sys.path.insert(0, r"F:\OpenCode Project\Domande\zomboid-cars\tools")
import cgx_common as C
car = sys.argv[sys.argv.index("--")+1]
cfg = C.load_car(car)
ob = [o for o in bpy.data.objects if o.type=='MESH'][0]
bpy.context.view_layer.objects.active = ob
bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.remove_doubles(threshold=0.0004); bpy.ops.object.mode_set(mode="OBJECT")
rm = ob.modifiers.new("vox","REMESH"); rm.mode="VOXEL"; rm.voxel_size=0.035
bpy.ops.object.modifier_apply(modifier=rm.name)
mn,mx = C.bbox_world([ob]); print("dopo voxel: tris=%d z[min %.4f]" % (C.mesh_stats(ob)["tris"], mn.z))
solvers = [i.identifier for i in bpy.types.BooleanModifier.bl_rna.properties['solver'].enum_items]
print("solver disponibili:", solvers)
y = cfg["wheels"]["axle_b_y"]; half_x = mx.x; r = 0.375
for sol in solvers:
    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=r, depth=(half_x+0.1-0.42),
        location=(0.42+(half_x+0.1-0.42)/2.0, y, r*0.62), rotation=(0,1.5707963,0))
    cut = bpy.context.active_object
    cmin,cmax = C.bbox_world([cut])
    bpy.context.view_layer.objects.active = ob
    m = ob.modifiers.new("b","BOOLEAN"); m.operation="DIFFERENCE"; m.solver=sol; m.object=cut
    bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.data.objects.remove(cut, do_unlink=True)
    mn2,mx2 = C.bbox_world([ob])
    print("  %-10s cilindro x[%.2f..%.2f] z[%.3f..%.3f] -> tris=%d z[min %.4f]" % (
        sol, cmin.x, cmax.x, cmin.z, cmax.z, C.mesh_stats(ob)["tris"], mn2.z))