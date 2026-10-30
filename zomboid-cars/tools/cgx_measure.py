"""Misura assi e sbalzi dal sottofondo.

Segnale: il profilo di |x| massimo per fascia di Y. Le gomme sono i punti piu' larghi
dell'auto, quindi il profilo ha due picchi in corrispondenza dei passaruota. L'interasse
dichiarato dalla scheda tecnica fa da vincolo per scegliere la coppia giusta (scarta
specchietti e minigonne, che sono larghi ma non separati di un interasse).

Uso: blender -b work/<car>/clean.blend --python tools/cgx_measure.py -- <car>
"""
import sys

import numpy as np
import bpy

sys.path.insert(0, r"F:\OpenCode Project\Domande\zomboid-cars\tools")
import cgx_common as C

car = sys.argv[sys.argv.index("--") + 1]
cfg = C.load_car(car)
wb = cfg["wheelbase"]
ob = [o for o in bpy.data.objects if o.type == "MESH"][0]
co = np.empty(len(ob.data.vertices) * 3, dtype=np.float32)
ob.data.vertices.foreach_get("co", co)
co = co.reshape(-1, 3)

STEP = 0.02
y0, y1 = float(co[:, 1].min()), float(co[:, 1].max())
edges = np.arange(y0, y1 + STEP, STEP)
idx = np.clip(np.digitize(co[:, 1], edges) - 1, 0, len(edges) - 2)
prof = np.zeros(len(edges) - 1)
for i, x in zip(idx, np.abs(co[:, 0])):
    if x > prof[i]:
        prof[i] = x
centres = (edges[:-1] + edges[1:]) / 2.0

valid = [i for i in range(len(prof)) if prof[i] > 0.70 * prof.max()]
best = None
for ai in range(len(valid)):
    for bi in range(ai + 1, len(valid)):
        i, j = valid[ai], valid[bi]
        sep = centres[j] - centres[i]
        err = abs(sep - wb) / wb
        if err > 0.10:
            continue
        score = prof[i] + prof[j] - 2.0 * err
        if best is None or score > best[0]:
            best = (score, i, j, sep, err)

if best is None:
    print("FAIL nessuna coppia di picchi con interasse %.3f +-10%%" % wb)
    sys.exit(3)

_, i, j, sep, err = best
# La spalla della gomma e' un plateau largo ~0.6 m: il picco cade su un bordo qualsiasi.
# Centraggio sull'asse del baricentro dei bin che stanno entro il 7% dal picco locale.
def refine(k):
    lim = np.abs(centres - centres[k]) <= 0.45
    wide = lim & (prof >= 0.93 * prof[k])
    w = prof[wide]
    return float((centres[wide] * w).sum() / w.sum())

ya, yb = sorted((refine(i), refine(j)))
sep = yb - ya
err = abs(sep - wb) / wb
res = {
    "axle_a_y": round(ya, 3),
    "axle_b_y": round(yb, 3),
    "wheelbase_measured": round(sep, 3),
    "wheelbase_declared": wb,
    "wheelbase_error_pct": round(100.0 * (sep - wb) / wb, 2),
    "shoulder_x_a": round(float(prof[i]), 3),
    "shoulder_x_b": round(float(prof[j]), 3),
    "body_max_x": round(float(prof.max()), 3),
    "y_min": round(y0, 3),
    "y_max": round(y1, 3),
    "overhang_a": round(ya - y0, 3),
    "overhang_b": round(y1 - yb, 3),
}
print("%-9s assi %+.3f / %+.3f  interasse %.3f (%+.2f%%)  sbalzi %.3f / %.3f  spalla max %.3f" % (
    car, ya, yb, sep, res["wheelbase_error_pct"], res["overhang_a"], res["overhang_b"], prof.max()))
cfg["wheels"] = res
C.save_json(C.DATA / "cars" / ("%s.json" % car), cfg)