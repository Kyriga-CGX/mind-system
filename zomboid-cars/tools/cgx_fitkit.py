"""Adatta un kit modulare alle quote reali: corpo anisotropo, ruote tonde e riposizionate.

Uso: blender -b work/<car>/ingested.blend --python tools/cgx_fitkit.py -- <car>

Kenney e' "toon": a lunghezza reale diventa un monster truck. Pero' corpo e ruote sono
oggetti separati, quindi si allunga solo il corpo (X e Y) e si tengono le ruote circolari,
scalandole uniformemente e riposizionandole sugli assi misurati. E' l'unico modo di
avere proporzioni vere senza deformare le gomme.
"""
import sys

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, r"F:\OpenCode Project\Domande\zomboid-cars\tools")
import cgx_common as C

argv = sys.argv[sys.argv.index("--") + 1:]
car = argv[0]
cfg = C.load_car(car)
dims = cfg["dims_real"]
w = cfg.get("wheels") or {}
axle_a = w.get("axle_a_y", -cfg["wheelbase"] / 2.0)
axle_b = w.get("axle_b_y", cfg["wheelbase"] / 2.0)

meshes = [o for o in bpy.data.objects if o.type == "MESH"]
wheels = [o for o in meshes if any(k in o.name.lower() for k in ("wheel", "tyre", "tire", "rim"))]
body = [o for o in meshes if o not in wheels]
print("corpo: %d oggetti, ruote: %d" % (len(body), len(wheels)))
if not body:
    print("FAIL nessun corpo")
    sys.exit(2)

mn = Vector((1e9,) * 3)
mx = Vector((-1e9,) * 3)
for o in body:
    a, b = C.bbox_world([o])
    for i in range(3):
        mn[i] = min(mn[i], a[i])
        mx[i] = max(mx[i], b[i])
ext = mx - mn
sx = dims["width"] / ext.x
sy = dims["length"] / ext.y
sz = dims["height"] / ext.z
print("corpo: %.3f x %.3f x %.3f -> x%.3f y%.3f z%.3f" % (ext.x, ext.y, ext.z, sx, sy, sz))

# centro di scala = centro del corpo
pivot = Vector(((mn.x + mx.x) / 2.0, (mn.y + mx.y) / 2.0, mn.z))
M = Matrix.Translation(pivot) @ Matrix.Diagonal((sx, sy, sz, 1.0)) @ Matrix.Translation(-pivot)
for o in body:
    o.data.transform(M)
    o.data.update()

# il corpo ora e' centrato: riporta a terra e centra in X/Y
mn2 = Vector((1e9,) * 3)
mx2 = Vector((-1e9,) * 3)
for o in body:
    a, b = C.bbox_world([o])
    for i in range(3):
        mn2[i] = min(mn2[i], a[i])
        mx2[i] = max(mx2[i], b[i])
T = Matrix.Translation((-(mn2.x + mx2.x) / 2.0, -(mn2.y + mx2.y) / 2.0, -mn2.z))
for o in body:
    o.data.transform(T)
    o.data.update()

if wheels:
    # raggio ruota dal bbox di una ruota, poi riposiziona tutte ai quattro angoli
    a, b = C.bbox_world([wheels[0]])
    r_now = (b.z - a.z) / 2.0
    target_r = 0.315
    s = target_r / r_now
    track_half = (dims["width"] / 2.0) - 0.115
    spots = []
    for y in (axle_a, axle_b):
        for x in (track_half, -track_half):
            spots.append(Vector((x, y, target_r)))
    for i, o in enumerate(wheels[:4]):
        o.data.transform(Matrix.Scale(s, 4))
        o.data.update()
        a2, b2 = C.bbox_world([o])
        c2 = (a2 + b2) / 2.0
        dest = spots[i] if i < len(spots) else spots[0]
        o.data.transform(Matrix.Translation(dest - c2))
        o.data.update()
        print("  ruota %d -> raggio %.3f  centro (%.2f, %.2f, %.2f)" % (
            i + 1, target_r, dest.x, dest.y, dest.z))

mn3 = Vector((1e9,) * 3)
mx3 = Vector((-1e9,) * 3)
for o in meshes:
    a, b = C.bbox_world([o])
    for i in range(3):
        mn3[i] = min(mn3[i], a[i])
        mx3[i] = max(mx3[i], b[i])
print("totale: L=%.3f W=%.3f H=%.3f  terra=%.4f" % (
    mx3.y - mn3.y, mx3.x - mn3.x, mx3.z - mn3.z, mn3.z))
out = C.car_work(car, "fitted.blend")
bpy.ops.wm.save_as_mainfile(filepath=str(out))
print("OK %s" % out)