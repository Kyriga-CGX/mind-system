import sys
import bpy
import numpy as np
sys.path.insert(0, r"F:\OpenCode Project\Domande\zomboid-cars\tools")
import cgx_common as C
ob = [o for o in bpy.data.objects if o.type == "MESH" and o.name.lower().startswith("body")][0]
co = np.empty(len(ob.data.vertices) * 3, dtype=np.float32)
ob.data.vertices.foreach_get("co", co)
co = co.reshape(-1, 3)
half_w = float(np.abs(co[:, 0]).max())
y0, y1 = float(co[:, 1].min()), float(co[:, 1].max())
nb = 60
edges = np.linspace(y0, y1, nb + 1)
print("semilarghezza %.3f, y %.2f..%.2f" % (half_w, y0, y1))
print("  y      n_esterni_bassi  (0 = vuoto del passaruota)")
for i in range(nb):
    sl = co[(co[:, 1] >= edges[i]) & (co[:, 1] < edges[i + 1])]
    if len(sl) == 0:
        continue
    out_low = sl[(np.abs(sl[:, 0]) > 0.80 * half_w) & (sl[:, 2] < 0.45)]
    bar = "#" * min(30, len(out_low))
    print("  %+.2f   %3d  %s" % ((edges[i] + edges[i + 1]) / 2, len(out_low), bar))