import bpy, bmesh, sys, os
from mathutils import Vector
argv = sys.argv[sys.argv.index("--")+1:]
src, outdir = argv[0], argv[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
ob = [o for o in bpy.data.objects if o.type=='MESH'][0]
me = ob.data
print("BEFORE v=%d t=%d" % (len(me.vertices), sum(len(p.vertices)-2 for p in me.polygons)))
# 1) weld duplicates
bm = bmesh.new(); bm.from_mesh(me)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0004)
bm.to_mesh(me); bm.free(); me.update()
print("AFTER_WELD v=%d t=%d" % (len(me.vertices), sum(len(p.vertices)-2 for p in me.polygons)))
# 2) decimate to target 12000 tris
bpy.context.view_layer.objects.active = ob
m = ob.modifiers.new("dec", 'DECIMATE'); m.decimate_type='COLLAPSE'
cur = sum(len(p.vertices)-2 for p in me.polygons)
m.ratio = min(1.0, 12000.0/cur)
bpy.ops.object.modifier_apply(modifier=m.name)
me = ob.data
tris = sum(len(p.vertices)-2 for p in me.polygons)
print("AFTER_DECIMATE v=%d t=%d" % (len(me.vertices), tris))
bm = bmesh.new(); bm.from_mesh(me)
seen=set(); isl=0
for v in bm.verts:
    if v.index in seen: continue
    isl+=1; stack=[v]; seen.add(v.index)
    while stack:
        cur2=stack.pop()
        for e in cur2.link_edges:
            ov=e.other_vert(cur2)
            if ov.index not in seen: seen.add(ov.index); stack.append(ov)
bd = sum(1 for e in bm.edges if len(e.link_faces)==1)
print("ISLANDS %d  BOUNDARY_EDGES %d" % (isl, bd)); bm.free()
# 3) render
sc=bpy.context.scene
sc.render.engine='BLENDER_WORKBENCH'; sc.render.resolution_x=900; sc.render.resolution_y=600
sc.display.shading.light='STUDIO'; sc.display.shading.show_cavity=True; sc.display.shading.color_type='TEXTURE'
mn=Vector((1e9,)*3); mx=Vector((-1e9,)*3)
for c in ob.bound_box:
    w=ob.matrix_world@Vector(c)
    mn=Vector((min(mn[i],w[i]) for i in range(3))); mx=Vector((max(mx[i],w[i]) for i in range(3)))
center=(mn+mx)/2; dim=max(mx-mn)
cd=bpy.data.cameras.new("c"); cd.lens=85; cam=bpy.data.objects.new("c",cd); sc.collection.objects.link(cam); sc.camera=cam
tgt=bpy.data.objects.new("t",None); sc.collection.objects.link(tgt); tgt.location=center
con=cam.constraints.new('TRACK_TO'); con.target=tgt; con.track_axis='TRACK_NEGATIVE_Z'; con.up_axis='UP_Y'
for name,d in {"dec_lato":Vector((-1.55,0.02,0.16)),"dec_34":Vector((1.0,-1.15,0.55))}.items():
    cam.location=center+d.normalized()*(dim*2.4)
    sc.render.filepath=os.path.join(outdir,name+".png"); bpy.ops.render.render(write_still=True)
    print("RENDERED",sc.render.filepath)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(outdir,"gr86_dec12k.blend"))
print("SAVED", os.path.join(outdir,"gr86_dec12k.blend"))
