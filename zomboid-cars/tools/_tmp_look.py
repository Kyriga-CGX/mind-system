import sys, bpy
from mathutils import Vector
sys.path.insert(0, r"F:\OpenCode Project\Domande\zomboid-cars\tools")
import cgx_common as C
src, out = sys.argv[sys.argv.index("--")+1], sys.argv[sys.argv.index("--")+2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
ms = [o for o in bpy.data.objects if o.type=="MESH"]
mn = Vector((1e9,)*3); mx = Vector((-1e9,)*3)
for o in ms:
    a,b = C.bbox_world([o])
    for i in range(3):
        mn[i]=min(mn[i],a[i]); mx[i]=max(mx[i],b[i])
c = (mn+mx)/2; d = mx-mn
sc = bpy.context.scene
sc.render.engine = "BLENDER_WORKBENCH"
sc.render.resolution_x = 620; sc.render.resolution_y = 400
sh = sc.display.shading
sh.light = "STUDIO"; sh.color_type = "TEXTURE"; sh.show_cavity = True
sh.background_type = "VIEWPORT"; sh.background_color = (0.55,0.57,0.60)
cd = bpy.data.cameras.new("c"); cd.lens = 70
cam = bpy.data.objects.new("c", cd); sc.collection.objects.link(cam); sc.camera = cam
t = bpy.data.objects.new("t", None); sc.collection.objects.link(t); t.location = c
con = cam.constraints.new("TRACK_TO"); con.target = t
con.track_axis = "TRACK_NEGATIVE_Z"; con.up_axis = "UP_Y"
cam.location = c + Vector((1.0,-1.15,0.40)).normalized() * (max(d)*2.2)
sc.render.filepath = out
bpy.ops.render.render(write_still=True)
print("RENDERED", out, "tris", sum(len(o.data.loop_triangles) for o in ms))