"""Estrae profilo e larghezze dal blob generato e li scrive nella tabella delle sezioni.

Uso: blender -b work/<car>/clean.blend --python tools/cgx_profile.py -- <car> [--stations 22] [--write]

Il blob ha LA CARATTERISTICA GIUSTA: la silhouette e' fedele alla foto. Ha quella
sbagliata: la superficie. Quindi si legge come DATO, non si usa come superficie.
Per ogni stazione Y si misurano tetto, fondo e semilarghezza.
Con --write le scrive in data/cars/<car>.json sotto loft.body.
"""
import sys

import bpy
import numpy as np

sys.path.insert(0, r"F:\OpenCode Project\Domande\zomboid-cars\tools")
import cgx_common as C

argv = sys.argv[sys.argv.index("--") + 1:]
car = argv[0]
n = int(argv[argv.index("--stations") + 1]) if "--stations" in argv else 22
write = "--write" in argv
cfg = C.load_car(car)
ob = [o for o in bpy.data.objects if o.type == "MESH"][0]

co = np.empty(len(ob.data.vertices) * 3, dtype=np.float32)
ob.data.vertices.foreach_get("co", co)
co = co.reshape(-1, 3)

y0, y1 = float(co[:, 1].min()), float(co[:, 1].max())
edges = np.linspace(y0, y1, n + 1)
body = []
for i in range(n):
    a, b = edges[i], edges[i + 1]
    slab = co[(co[:, 1] >= a) & (co[:, 1] < b)]
    if len(slab) < 20:
        continue
    mid = slab[np.abs(slab[:, 0]) < 0.18]
    if len(mid) < 5:
        mid = slab
    zt = float(np.percentile(mid[:, 2], 99.5))
    zb = float(np.percentile(mid[:, 2], 0.5))
    below = slab[slab[:, 2] < zt - 0.10]
    if len(below) > 10:
        hw = float(np.percentile(np.abs(below[:, 0]), 99.0))
    else:
        hw = float(np.abs(slab[:, 0]).max())
    body.append([round((a + b) / 2.0, 4), round(hw, 4), round(zb, 4), round(zt, 4)])

body.sort(key=lambda r: r[0])
for _ in range(2):
    for i in range(1, len(body) - 1):
        for k in (1, 2, 3):
            body[i][k] = round((body[i - 1][k] + 2.0 * body[i][k] + body[i + 1][k]) / 4.0, 4)

print("stazioni estratte: %d  (y da %.3f a %.3f)" % (len(body), body[0][0], body[-1][0]))
for r in body:
    print("  y=%+.3f hw=%.3f zb=%.3f zt=%.3f" % (r[0], r[1], r[2], r[3]))

if write:
    cfg["loft"]["body"] = [{"y": r[0], "hw": r[1], "zb": r[2], "zt": r[3]} for r in body]
    C.save_json(C.DATA / "cars" / ("%s.json" % car), cfg)
    print("SCRITTO loft.body in data/cars/%s.json" % car)