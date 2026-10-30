import bpy, sys
from mathutils import Vector
sys.path.insert(0, r"F:\OpenCode Project\Domande\zomboid-cars\tools")
import cgx_common as C
src = sys.argv[sys.argv.index("--")+1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=src)
ms = [o for o in bpy.data.objects if o.type=="MESH"]
mn = Vector((1e9,)*3); mx = Vector((-1e9,)*3)
for o in ms:
    a,b = C.bbox_world([o])
    for i in range(3):
        mn[i]=min(mn[i],a[i]); mx[i]=max(mx[i],b[i])
d = mx-mn
print("oggetti: %d" % len(ms))
print("bbox (unita' del file): X=%.3f Y=%.3f Z=%.3f" % (d.x, d.y, d.z))
print("per estents dichiarati (1.0 0.6264 2.3736): X=%.3f Y=%.3f Z=%.3f" % (d.x/2, d.y/2, d.z/2))
print("fattore per portare in metri: %.6f" % (2.3736/(max(d.x,d.y,d.z)/2)))