"""Mette le ruote ESATTAMENTE nei passaruota misurandoli sulla pelle esterna.

Uso: blender -b work/<car>/mounted.blend --python tools/cgx_seatwheels.py -- <car>

Segnale: si guarda solo la pelle esterna del corpo (|x| > 75% della larghezza). Dove il
bordo inferiore di quella pelle si alza, c'e' il passaruota. Il centro della campana e'
l'asse. Le ruote si portano su quegli assi, alla carreggiata della pelle, con raggio
pari all'altezza dell'arco meno un margine.
"""
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, r"F:\OpenCode Project\Domande\zomboid-cars\tools")
import cgx_common as C

argv = sys.argv[sys.argv.index("--") + 1:]
car = argv[0]
mesh_objs = [o for o in bpy.data.objects if o.type == "MESH"]
wheels = [o for o in mesh_objs if any(k in o.name.lower() for k in ("wheel", "tyre", "tire", "rim"))]
body = [o for o in mesh_objs if o not in wheels][0]

co = np.empty(len(body.data.vertices) * 3, dtype=np.float32)
body.data.vertices.foreach_get("co", co)
co = co.reshape(-1, 3)
half_w = float(np.abs(co[:, 0]).max())
skin = co[np.abs(co[:, 0]) > 0.75 * half_w]
print("pelle esterna: %d vertici, semilarghezza %.3f" % (len(skin), half_w))

y0, y1 = float(co[:, 1].min()), float(co[:, 1].max())
nb = 120
edges = np.linspace(y0, y1, nb + 1)
lows = np.full(nb, np.nan)
for i in range(nb):
    sl = skin[(skin[:, 1] >= edges[i]) & (skin[:, 1] < edges[i + 1])]
    if len(sl) > 3:
        lows[i] = float(np.percentile(sl[:, 2], 5))
mid = (edges[:-1] + edges[1:]) / 2.0
ground = float(np.nanmin(lows))
lifted = lows > ground + 0.12
spans, i = [], 0
while i < nb:
    if lifted[i]:
        j = i
        while j + 1 < nb and lifted[j + 1]:
            j += 1
        if j - i >= 4:
            spans.append((i, j, float(np.nanmax(lows[i:j + 1]))))
        i = j + 1
    else:
        i += 1
spans.sort(key=lambda s: s[1] - s[0], reverse=True)
if len(spans) < 2:
    print("FAIL passaruota non riconosciuti: %d" % len(spans))
    sys.exit(3)
spans = sorted(spans[:2], key=lambda s: mid[s[0]])
print("passaruota: y %.2f..%.2f (arco alto %.2f) e y %.2f..%.2f (arco alto %.2f)" % (
    mid[spans[0][0]], mid[spans[0][1]], spans[0][2], mid[spans[1][0]], mid[spans[1][1]], spans[1][2]))
axles = [float((mid[a] + mid[b]) / 2.0) for a, b, _ in spans]
arch_top = float(np.mean([s[2] for s in spans]))
radius = min(0.36, max(0.26, arch_top * 0.62))
print("assi %.3f / %.3f  raggio ruota %.3f  (interasse %.3f)" % (axles[0], axles[1], radius, axles[1] - axles[0]))

spots = []
for y in axles:
    for sx in (1, -1):
        spots.append(Vector((sx * (half_w - 0.13), y, radius)))

if wheels:
    a, b = C.bbox_world([wheels[0]])
    r_now = (b.z - a.z) / 2.0
    s = radius / r_now
    # ordina le ruote per Y attuale e assegna allo slot piu' vicino
    cur = []
    for o in wheels:
        c1, c2 = C.bbox_world([o])
        cur.append(((c1 + c2) / 2.0, o))
    used = set()
    for center, o in cur:
        best, bi = None, 0
        for i, sp in enumerate(spots):
            if i in used:
                continue
            d = (sp - center).length
            if best is None or d < best:
                best, bi = d, i
        used.add(bi)
        o.data.transform(Matrix.Scale(s, 4))
        o.data.update()
        a2, b2 = C.bbox_world([o])
        o.data.transform(Matrix.Translation(spots[bi] - (a2 + b2) / 2.0))
        o.data.update()
    print("4 ruote portate su x=%.2f, y=%.2f/%.2f, raggio %.3f" % (
        spots[0].x, axles[0], axles[1], radius))

cfg = C.load_car(car)
cfg["wheelbase"] = round(axles[1] - axles[0], 3)
cfg["wheels"] = {"axle_a_y": round(axles[0], 3), "axle_b_y": round(axles[1], 3),
                 "wheelbase_measured": round(axles[1] - axles[0], 3),
                 "tire_radius": round(radius, 3), "source": "misurato sulla pelle esterna"}
C.save_json(C.DATA / "cars" / ("%s.json" % car), cfg)

out = C.car_work(car, "seated.blend")
bpy.ops.wm.save_as_mainfile(filepath=str(out))
print("OK %s" % out)