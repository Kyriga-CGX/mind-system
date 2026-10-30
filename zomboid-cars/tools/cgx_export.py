"""Esporta il corpo nel formato che PZ si aspetta.

Regola ricavata misurando il modello vanilla: nel FBX l'auto e' lunga ~295 unita',
e il gioco applica scala 0.008 (modello) x 1.82 (veicolo) = 0.01456.
Quindi: unita' = metri / 0.01456.

Uso: blender -b work/<car>/fitted.blend --python tools/cgx_export.py -- <car> [--ascii]
"""
import sys

import bpy
from mathutils import Matrix

sys.path.insert(0, r"F:\OpenCode Project\Domande\zomboid-cars\tools")
import cgx_common as C

argv = sys.argv[sys.argv.index("--") + 1:]
car = argv[0]
want_ascii = "--ascii" in argv
cfg = C.load_car(car)
model = "CloudGX_%s" % car.upper()
PZ_FACTOR = 0.008 * 1.82

meshes = [o for o in bpy.data.objects if o.type == "MESH"]
for o in meshes:
    o.data.transform(o.matrix_world)
    o.matrix_world = Matrix.Identity(4)

mn = None
for o in meshes:
    a, b = C.bbox_world([o])
    mn = a if mn is None else type(a)((min(mn[i], a[i]) for i in range(3)))
length_units_target = cfg["dims_real"]["length"] / PZ_FACTOR
cur = 0.0
for o in meshes:
    a, b = C.bbox_world([o])
    cur = max(cur, b.y - a.y)
s = length_units_target / cur
print("lunghezza attuale %.4f -> bersaglio %.2f unita' (fattore %.3f)" % (cur, length_units_target, s))
for o in meshes:
    o.data.transform(Matrix.Scale(s, 4))
    o.data.update()

outdir = C.MOD / "media" / "models_X" / "vehicles"
outdir.mkdir(parents=True, exist_ok=True)
out = outdir / ("%s.fbx" % model)

kw = dict(filepath=str(out), use_selection=False, axis_forward="-Z", axis_up="Y",
          apply_scale_options="FBX_SCALE_ALL", mesh_smooth_type="FACE",
          add_leaf_bones=False, path_mode="COPY", use_triangles=True,
          object_types={"MESH"})
done = False
if want_ascii:
    try:
        bpy.ops.export_scene.fbx(fbx_format="ASCII", **kw)
        done = True
    except (TypeError, RuntimeError) as exc:
        print("FBX ASCII non supportato da questo Blender:", exc)
if not done:
    bpy.ops.export_scene.fbx(**kw)
    print("esportato in formato predefinito (binario)")

txt = out.read_bytes()
print("scritto %s  %d KB  intestazione: %s" % (out.name, len(txt) // 1024,
      txt[:18].decode("latin-1", "ignore").replace("\n", " ")))
print("ASCII?" , b"FBXHeaderExtension" in txt[:2000])