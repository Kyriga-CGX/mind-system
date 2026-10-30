import sys
import numpy as np
import bpy
sys.path.insert(0, r"F:\OpenCode Project\Domande\zomboid-cars\tools")
import cgx_common as C
car = sys.argv[sys.argv.index("--")+1]
cfg = C.load_car(car)
ob = [o for o in bpy.data.objects if o.type=='MESH'][0]
co = np.empty(len(ob.data.vertices)*3, dtype=np.float32)
ob.data.vertices.foreach_get("co", co); co = co.reshape(-1,3)
print("bbox: y[%.3f..%.3f] x[%.3f..%.3f] z[%.3f..%.3f]" % (
    co[:,1].min(), co[:,1].max(), co[:,0].min(), co[:,0].max(), co[:,2].min(), co[:,2].max()))
# profilo larghezza per quota
for lo in np.arange(0.15, 1.35, 0.10):
    sel = co[(co[:,2] >= lo) & (co[:,2] < lo+0.10)]
    if len(sel) < 5: continue
    print("  z %.2f-%.2f  n=%4d  |x| max %.3f" % (lo, lo+0.10, len(sel), np.abs(sel[:,0]).max()))
print("assi: %.3f / %.3f" % (cfg["wheels"]["axle_a_y"], cfg["wheels"]["axle_b_y"]))
# facce per fascia di Y della sola parte alta (sopra 0.85) per capire dove finisce il cofano
zm = 0.85
ys = co[co[:,2] > zm][:,1]
h, e = np.histogram(ys, bins=20)
for i in range(len(h)):
    print("  y %+.2f  vertici sopra %.2f: %d" % ((e[i]+e[i+1])/2, zm, h[i]))