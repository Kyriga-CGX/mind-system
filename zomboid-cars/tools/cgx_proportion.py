"""Proporzioni vere SENZA deformare gli archi: scala uniforme + allungamento in Y.

Uso: blender -b work/<car>/ingested.blend --python tools/cgx_proportion.py -- <car> [--smooth]

Perche' cosi': il modello Kenney e' proporzionato in larghezza e altezza, ma corto.
  - scala uniforme fino all'altezza dichiarata  -> larghezza e archi restano quelli dell'artista
  - poi si allunga SOLO in Y fino alla lunghezza dichiarata
Le ruote: scala uniforme (restano tonde) e la loro Y segue la stessa Y del corpo.
Niente suddivisione: su un corpo a blocchi scioglie gli archi. Solo sfumatura per angolo.
"""
import sys
import math

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, r"F:\OpenCode Project\Domande\zomboid-cars\tools")
import cgx_common as C

argv = sys.argv[sys.argv.index("--") + 1:]
car = argv[0]
do_smooth = "--smooth" in argv
cfg = C.load_car(car)
dims = cfg["dims_real"]

meshes = [o for o in bpy.data.objects if o.type == "MESH"]
# CRUCIALE: appiattisce le matrici degli oggetti nella mesh. Altrimenti si scala in
# spazio locale e si misura in spazio mondo, e le ruote finiscono dove capita.
for o in meshes:
    o.data.transform(o.matrix_world)
    o.matrix_world = Matrix.Identity(4)
    o.data.update()
wheels = [o for o in meshes if any(k in o.name.lower() for k in ("wheel", "tyre", "tire", "rim"))]
body = [o for o in meshes if o not in wheels]
if not body:
    print("FAIL nessun corpo")
    sys.exit(2)

mn = [1e9] * 3
mx = [-1e9] * 3
for o in body:
    a, b = C.bbox_world([o])
    for i in range(3):
        mn[i] = min(mn[i], a[i])
        mx[i] = max(mx[i], b[i])
w = mx[0] - mn[0]
h = mx[2] - mn[2]
ln = mx[1] - mn[1]
s = dims["height"] / h
fy = dims["length"] / (ln * s)
print("corpo attuale W=%.3f H=%.3f L=%.3f" % (w, h, ln))
print("scala uniforme %.4f (-> W=%.3f H=%.3f) poi Y x%.4f (-> L=%.3f)" % (
    s, w * s, h * s, fy, ln * s * fy))

M = Matrix.Diagonal((s, s * fy, s, 1.0))
for o in body:
    o.data.transform(M)
    o.data.update()

for o in wheels:
    a, b = C.bbox_world([o])
    c = (a + b) / 2.0
    o.data.transform(Matrix.Scale(s, 4))
    o.data.update()
    a2, b2 = C.bbox_world([o])
    c2 = (a2 + b2) / 2.0
    target = Vector((c2.x, c2.y * fy, c2.z))
    o.data.transform(Matrix.Translation(target - c2))
    o.data.update()

# appoggia a terra e centra
mn2 = [1e9] * 3
mx2 = [-1e9] * 3
for o in meshes:
    a, b = C.bbox_world([o])
    for i in range(3):
        mn2[i] = min(mn2[i], a[i])
        mx2[i] = max(mx2[i], b[i])
T = Matrix.Translation((-(mn2[0] + mx2[0]) / 2.0, -(mn2[1] + mx2[1]) / 2.0, -mn2[2]))
for o in meshes:
    o.data.transform(T)
    o.data.update()

if do_smooth:
    for o in body:
        bpy.context.view_layer.objects.active = o
        for x in bpy.data.objects:
            x.select_set(x is o)
        done = False
        for op in ("shade_smooth_by_angle", "shade_auto_smooth"):
            fn = getattr(bpy.ops.object, op, None)
            if fn:
                try:
                    fn(angle=math.radians(35))
                    done = True
                    break
                except Exception:
                    pass
        if not done:
            bpy.ops.object.shade_smooth()
    print("sfumatura per angolo 35 gradi")

mn3 = [1e9] * 3
mx3 = [-1e9] * 3
for o in meshes:
    a, b = C.bbox_world([o])
    for i in range(3):
        mn3[i] = min(mn3[i], a[i])
        mx3[i] = max(mx3[i], b[i])
print("totale: L=%.3f W=%.3f H=%.3f  terra=%.4f" % (
    mx3[1] - mn3[1], mx3[0] - mn3[0], mx3[2] - mn3[2], mn3[2]))
out = C.car_work(car, "mounted.blend")
bpy.ops.wm.save_as_mainfile(filepath=str(out))
print("OK %s" % out)