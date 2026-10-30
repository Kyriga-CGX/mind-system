"""Correzioni puntuali su facce/vertici indicati: ruote, targhe, svasatura del lunotto.

Uso: blender -b work/<car>/skinned.blend --python tools/cgx_adjust.py -- <car> [--render-tag nome]

Le correzioni stanno in data/cars/<car>.json sotto "adjust":
  wheels_y     : posizione Y delle ruote (toglie il problema delle ruote sui paraurti)
  plates       : box + delta per ogni targa (alza e sposta)
  taper_window : svasatura del lunotto (restringe in X verso il fondo, ammorbidisce)
"""
import sys

import bpy
import numpy as np
from mathutils import Matrix

sys.path.insert(0, r"F:\OpenCode Project\Domande\zomboid-cars\tools")
import cgx_common as C

argv = sys.argv[sys.argv.index("--") + 1:]
car = argv[0]
cfg = C.load_car(car)
adj = cfg.get("adjust") or {}
dims = cfg["dims_real"]

meshes = [o for o in bpy.data.objects if o.type == "MESH"]
body = [o for o in meshes if o.name.lower().startswith("body")][0]
wheels = [o for o in meshes if any(k in o.name.lower() for k in ("wheel", "tyre", "tire", "rim"))]

# --- ruote: solo traslazione in Y, niente riscalatura (restano tonde)
wy = adj.get("wheels_y")
wx = adj.get("wheels_x")
if wy and len(wy) == 2:
    targets = [float(wy[0]), float(wy[1])]
    cur = []
    for o in wheels:
        a, b = C.bbox_world([o])
        cur.append(((a + b) / 2.0, o))
    cur.sort(key=lambda t: t[0].y)
    for center, o in cur:
        want_y = targets[0] if center.y < 0 else targets[1]
        want_x = center.x
        if wx:
            want_x = float(wx) if center.x > 0 else -float(wx)
        o.data.transform(Matrix.Translation((want_x - center.x, want_y - center.y, 0)))
        o.data.update()
    print("ruote riportate a y=%.2f e y=%.2f" % (targets[0], targets[1]))

# --- targhe
me = body.data
for spec in adj.get("plates", []):
    x0, x1, y0, y1, z0, z1 = spec["box"]
    dx, dy, dz = spec["delta"]
    moved = set()
    for poly in me.polygons:
        c = poly.center
        if x0 <= c.x <= x1 and y0 <= c.y <= y1 and z0 <= c.z <= z1:
            moved.update(poly.vertices)
    for vi in moved:
        v = me.vertices[vi]
        v.co.x += dx
        v.co.y += dy
        v.co.z += dz
    me.update()
    print("targa %s: %d vertici spostati di (%.2f, %.2f, %.2f)" % (
        "anteriore" if y1 < 0 else "posteriore", len(moved), dx, dy, dz))

# --- svasatura del lunotto
tw = adj.get("taper_window")
if tw:
    y0, y1 = tw["y"]
    z0 = tw["z"]
    k = tw["k"]
    verts = set()
    for poly in me.polygons:
        c = poly.center
        if y0 <= c.y <= y1 and c.z >= z0 and abs(poly.normal.z) < 0.9:
            verts.update(poly.vertices)
    ys = [me.vertices[i].co.y for i in verts]
    if ys:
        lo, hi = min(ys), max(ys)
        for vi in verts:
            v = me.vertices[vi]
            t = (v.co.y - lo) / max(1e-6, hi - lo)
            v.co.x *= (1.0 - k * t)
        me.update()
        print("lunotto: %d vertici svasati (k=%.2f)" % (len(verts), k))

out = C.car_work(car, "adjusted.blend")
bpy.ops.wm.save_as_mainfile(filepath=str(out))
print("OK %s" % out)