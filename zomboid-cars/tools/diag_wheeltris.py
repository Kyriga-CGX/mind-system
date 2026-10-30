import sys
import bpy
import numpy as np
sys.path.insert(0, r"F:\OpenCode Project\Domande\zomboid-cars\tools")
import cgx_common as C

ob = [o for o in bpy.data.objects if o.type == "MESH"][0]
me = ob.data
me.calc_loop_triangles()
tot = len(me.loop_triangles)
co = np.empty(len(me.vertices) * 3, dtype=np.float32)
me.vertices.foreach_get("co", co)
co = co.reshape(-1, 3)
print("totale: %d vertici, %d triangoli" % (len(me.vertices), tot))

# assi stimati: le ruote stanno vicino al bordo laterale e in basso
half_w = float(np.abs(co[:, 0]).max())
low = co[(co[:, 2] < 0.55) & (np.abs(co[:, 0]) > 0.62 * half_w)]
print("vertici in zona ruote (z<0.55, |x|>62%%): %d" % len(low))
ys = np.sort(low[:, 1])
if len(ys):
    gaps = np.diff(ys)
    cut = ys[np.argmax(gaps)]
    front = low[low[:, 1] < cut]
    rear = low[low[:, 1] >= cut]
    print("due gruppi: %d e %d vertici" % (len(front), len(rear)))

# conta i triangoli delle ruote: centro entro 0.40 da uno dei 4 mozzi
centres = []
for y in (float(np.median(front[:, 1])) if len(front) else 0.0,
          float(np.median(rear[:, 1])) if len(rear) else 0.0):
    for sx in (1, -1):
        centres.append(np.array([sx * 0.80 * half_w, y, 0.31]))
wheel_tris = 0
for tri in me.loop_triangles:
    c = np.array(tri.center)
    for cc in centres:
        d = np.linalg.norm(c - cc)
        if d < 0.42 and c[2] < 0.70:
            wheel_tris += 1
            break
print("triangoli attribuibili alle ruote: %d (%.0f%% del totale)" % (
    wheel_tris, 100.0 * wheel_tris / max(1, tot)))
print("corpo senza ruote: %d triangoli" % (tot - wheel_tris))