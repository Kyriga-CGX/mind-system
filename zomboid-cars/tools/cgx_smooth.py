"""Superficie: liscio dove e' curva, netto dove c'e' uno spigolo.

Uso: blender -b work/<car>/body_textured.blend --python tools/cgx_smooth.py -- <car> [--mode angle|subsurf] [--angle 30]

Il registro giusto per una macchina bombata NON e' ne' il flat shading (spigolosa) ne'
la suddivisione secca (caramella: arrotonda anche gli archi ruota e la cornice del vetro).
E' la sfumatura per angolo: due facce con angolo sotto la soglia si leggono continue,
sopra la soglia resta lo spigolo.
"""
import sys
import math

import bpy
from mathutils import Matrix

sys.path.insert(0, r"F:\OpenCode Project\Domande\zomboid-cars\tools")
import cgx_common as C

argv = sys.argv[sys.argv.index("--") + 1:]
car = argv[0]
mode = argv[argv.index("--mode") + 1] if "--mode" in argv else "angle"
angle = float(argv[argv.index("--angle") + 1]) if "--angle" in argv else 30.0
cfg = C.load_car(car)

ob = [o for o in bpy.data.objects if o.type == "MESH"][0]
bpy.context.view_layer.objects.active = ob
ob.select_set(True)
before = C.mesh_stats(ob)

if mode == "subsurf":
    target = ob.copy()
    target.data = ob.data.copy()
    target.name = "preSubdiv"
    bpy.context.scene.collection.objects.link(target)
    sub = ob.modifiers.new("sub", "SUBSURF")
    sub.levels = 1
    sub.render_levels = 1
    bpy.ops.object.modifier_apply(modifier=sub.name)
    bpy.data.objects.remove(target, do_unlink=True)

# sfumatura per angolo: in Blender 5 e' un operatore, con nomi diversi tra versioni
applied = False
for opname in ("shade_smooth_by_angle", "shade_auto_smooth"):
    fn = getattr(bpy.ops.object, opname, None)
    if fn is None:
        continue
    try:
        fn(angle=math.radians(angle))
        applied = True
        print("sfumatura per angolo: %s a %.0f gradi" % (opname, angle))
        break
    except Exception as exc:
        print("  %s non applicabile: %s" % (opname, exc))
if not applied:
    bpy.ops.object.shade_smooth()
    print("fallback: shade_smooth pieno")

dims = cfg["dims_real"]
mn, mx = C.bbox_world([ob])
dim = mx - mn
ob.data.transform(Matrix.Diagonal((dims["width"] / dim.x, dims["length"] / dim.y,
                                  dims["height"] / mx.z, 1.0)))
ob.data.update()
mn, mx = C.bbox_world([ob])
ob.data.transform(Matrix.Translation((-(mn.x + mx.x) / 2.0, -(mn.y + mx.y) / 2.0, 0.0)))
ob.data.update()

after = C.mesh_stats(ob)
mn, mx = C.bbox_world([ob])
print("liscio: tris %d -> %d  L=%.3f W=%.3f tetto=%.3f sottoporta=%.3f" % (
    before["tris"], after["tris"], mx.y - mn.y, mx.x - mn.x, mx.z, mn.z))
out = C.car_work(car, "body_smooth.blend")
bpy.ops.wm.save_as_mainfile(filepath=str(out))
print("OK %s" % out)