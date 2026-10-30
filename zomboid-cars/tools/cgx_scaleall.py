"""Scala TUTTO insieme, uniforme. Le ruote non si toccano: restano dove l'artista le ha messe,
quindi restano centrate nei passaruota per costruzione.

Uso: blender -b work/<car>/skinned.blend --python tools/cgx_scaleall.py -- <car> [--height 1.32]

Costo: la lunghezza scende a ~3,5 m invece di 4,3. Una coupé compatta e' plausibile;
una macchina con le ruote fuori posto no.
"""
import sys
import math

import bpy
from mathutils import Matrix

sys.path.insert(0, r"F:\OpenCode Project\Domande\zomboid-cars\tools")
import cgx_common as C

argv = sys.argv[sys.argv.index("--") + 1:]
car = argv[0]
target_h = float(argv[argv.index("--height") + 1]) if "--height" in argv else 1.32
cfg = C.load_car(car)

meshes = [o for o in bpy.data.objects if o.type == "MESH"]
for o in meshes:
    o.data.transform(o.matrix_world)
    o.matrix_world = Matrix.Identity(4)

lo = [1e9] * 3
hi = [-1e9] * 3
for o in meshes:
    a, b = C.bbox_world([o])
    for i in range(3):
        lo[i] = min(lo[i], a[i])
        hi[i] = max(hi[i], b[i])
h = hi[2] - lo[2]
s = target_h / h
for o in meshes:
    o.data.transform(Matrix.Scale(s, 4))
    o.data.update()

lo = [1e9] * 3
hi = [-1e9] * 3
for o in meshes:
    a, b = C.bbox_world([o])
    for i in range(3):
        lo[i] = min(lo[i], a[i])
        hi[i] = max(hi[i], b[i])
T = Matrix.Translation((-(lo[0] + hi[0]) / 2.0, -(lo[1] + hi[1]) / 2.0, -lo[2]))
for o in meshes:
    o.data.transform(T)
    o.data.update()
    if not any(k in o.name.lower() for k in ("wheel", "tyre", "tire", "rim")):
        bpy.context.view_layer.objects.active = o
        for x in bpy.data.objects:
            x.select_set(x is o)
        done = False
        for op in ("shade_smooth_by_angle", "shade_auto_smooth"):
            fn = getattr(bpy.ops.object, op, None)
            if fn:
                try:
                    fn(angle=math.radians(38))
                    done = True
                    break
                except Exception:
                    pass
        if not done:
            bpy.ops.object.shade_smooth()

final = [1e9] * 3
finalhi = [-1e9] * 3
for o in meshes:
    a, b = C.bbox_world([o])
    for i in range(3):
        final[i] = min(final[i], a[i])
        finalhi[i] = max(finalhi[i], b[i])
print("scala %.4f  ->  L=%.3f W=%.3f H=%.3f  terra=%.4f" % (
    s, finalhi[1] - final[1], finalhi[0] - final[0], finalhi[2] - final[2], final[1]))
out = C.car_work(car, "scaled.blend")
bpy.ops.wm.save_as_mainfile(filepath=str(out))
print("OK %s" % out)