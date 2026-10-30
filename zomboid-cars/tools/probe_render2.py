import bpy, sys, os
from mathutils import Vector
argv = sys.argv[sys.argv.index("--")+1:]
src, outdir = argv[0], argv[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
meshes=[o for o in bpy.data.objects if o.type=='MESH']
mn=Vector((1e9,)*3); mx=Vector((-1e9,)*3)
for o in meshes:
    for c in o.bound_box:
        w=o.matrix_world@Vector(c)
        mn=Vector((min(mn[i],w[i]) for i in range(3))); mx=Vector((max(mx[i],w[i]) for i in range(3)))
center=(mn+mx)/2; dim=max(mx-mn)
sc=bpy.context.scene
sc.render.engine='BLENDER_WORKBENCH'; sc.render.resolution_x=900; sc.render.resolution_y=600
sc.display.shading.light='STUDIO'; sc.display.shading.show_cavity=True; sc.display.shading.color_type='TEXTURE'
cd=bpy.data.cameras.new("c"); cd.lens=70; cam=bpy.data.objects.new("c",cd); sc.collection.objects.link(cam); sc.camera=cam
tgt=bpy.data.objects.new("t",None); sc.collection.objects.link(tgt); tgt.location=center
con=cam.constraints.new('TRACK_TO'); con.target=tgt; con.track_axis='TRACK_NEGATIVE_Z'; con.up_axis='UP_Y'
for name,d in {"lato":Vector((-1.6,0.02,0.28)),"retro":Vector((0.9,1.4,0.55)),"alto":Vector((-0.9,-0.7,1.6))}.items():
    cam.location=center+d.normalized()*(dim*1.9)
    sc.render.filepath=os.path.join(outdir,"probe_%s.png"%name)
    bpy.ops.render.render(write_still=True)
    print("RENDERED",sc.render.filepath)
