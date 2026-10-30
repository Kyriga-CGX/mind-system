import sys
import numpy as np
import bpy
car = sys.argv[sys.argv.index("--") + 1]
ob = [o for o in bpy.data.objects if o.type == "MESH"][0]
co = np.empty(len(ob.data.vertices) * 3, dtype=np.float32)
ob.data.vertices.foreach_get("co", co)
co = co.reshape(-1, 3)
lo = co[co[:, 2] < 0.15]
print("CAR", car, "largo", len(co), "sotto 15cm:", len(lo))
if len(lo) == 0:
    sys.exit(2)
bins = np.arange(-2.6, 2.65, 0.05)
h, edges = np.histogram(lo[:, 1], bins=bins)
for i, v in enumerate(h):
    if v > 0:
        print("  y %+.2f  n=%4d  |x|max %.3f" % ((edges[i]+edges[i+1])/2, v, np.abs(lo[(lo[:,1]>=edges[i])&(lo[:,1]<edges[i+1])][:,0]).max()))