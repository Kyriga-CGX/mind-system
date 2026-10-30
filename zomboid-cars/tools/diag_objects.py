import sys, bpy
sys.path.insert(0, r"F:\OpenCode Project\Domande\zomboid-cars\tools")
import cgx_common as C
for o in bpy.data.objects:
    if o.type == "MESH":
        mn, mx = C.bbox_world([o])
        print("%-12s MESH vertici=%4d  bbox x[%.2f..%.2f] y[%.2f..%.2f] z[%.2f..%.2f]" % (
            o.name, len(o.data.vertices), mn.x, mx.x, mn.y, mx.y, mn.z, mx.z))
    else:
        print("%-12s %s" % (o.name, o.type))