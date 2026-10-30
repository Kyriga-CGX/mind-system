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
print("voxel: tris=%d half_x=%.3f" % (C.mesh_stats(ob)["tris"], half_x))
cuts = []
for y in (w["axle_a_y"], w["axle_b_y"]):
    for sign in (1,-1):
        inner, outer = 0.42, half_x+0.10
        depth = outer-inner
        bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.375, depth=depth,
            location=(sign*(inner+depth/2.0), y, 0.2325), rotation=(0,1.5707963,0))
        cuts.append(bpy.context.active_object)
bpy.ops.object.select_all(action="DESELECT")
for c in cuts: c.select_set(True)
bpy.context.view_layer.objects.active = cuts[0]
bpy.ops.object.join()
cutter = bpy.context.active_object
print("cutter unito: tris=%d" % C.mesh_stats(cutter)["tris"])
bpy.context.view_layer.objects.active = ob
m = ob.modifiers.new("b","BOOLEAN"); m.operation="DIFFERENCE"; m.solver="MANIFOLD"; m.object=cutter
bpy.ops.object.modifier_apply(modifier=m.name)
bpy.data.objects.remove(cutter, do_unlink=True)
mn,mx = C.bbox_world([ob]); st = C.mesh_stats(ob)
print("dopo UNA differenza: tris=%d isole=%d aperti=%d z[min %.4f max %.4f]" % (
    st["tris"], st["islands"], st["boundary_edges"], mn.z, mx.z))