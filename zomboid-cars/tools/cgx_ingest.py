"""Ingestione di una carrozzeria esterna: qualunque FBX/OBJ/GLB/BLEND.

Uso: blender -b --python tools/cgx_ingest.py -- <car> <file> [--forward -Y|+Y] [--keep-wheels]

Fa quello che serve per entrare nella catena:
  - importa (fbx, obj, glb) o apre un oggetto da .blend
  - unisce le mesh del corpo, tenendo da parte quelle che si chiamano *wheel*/*tyre*/*rim*
  - raddrizza l'asse lungo su Y e porta la lunghezza a quella dichiarata
  - mette il punto piu' basso a terra e centra in X
  - NON normalizza l'altezza: la carrozzeria puo' essere piu' bassa del tetto (ruote separate)
  - stampa le statistiche e salva work/<car>/ingested.blend
"""
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, r"F:\OpenCode Project\Domande\zomboid-cars\tools")
import cgx_common as C

argv = sys.argv[sys.argv.index("--") + 1:]
car = argv[0]
src = Path(argv[1])
forward = argv[argv.index("--forward") + 1] if "--forward" in argv else "-Y"
keep_wheels = "--keep-wheels" in argv
cfg = C.load_car(car)
dims = cfg["dims_real"]

if not src.exists():
    print("FAIL file assente: %s" % src)
    sys.exit(2)

bpy.ops.wm.read_factory_settings(use_empty=True)
ext = src.suffix.lower()
if ext == ".fbx":
    bpy.ops.import_scene.fbx(filepath=str(src))
elif ext == ".obj":
    bpy.ops.wm.obj_import(filepath=str(src))
elif ext in (".glb", ".gltf"):
    bpy.ops.import_scene.gltf(filepath=str(src))
elif ext == ".blend":
    with bpy.data.libraries.load(str(src), link=False) as (s, d):
        d.objects = [o for o in s.objects]
    for o in d.objects:
        if o is not None:
            bpy.context.scene.collection.objects.link(o)
else:
    print("FAIL formato non gestito: %s" % ext)
    sys.exit(3)

meshes = [o for o in bpy.data.objects if o.type == "MESH"]
print("importati %d oggetti mesh da %s" % (len(meshes), src.name))
if not meshes:
    print("FAIL nessuna mesh")
    sys.exit(4)

wheelish = [o for o in meshes if any(k in o.name.lower() for k in ("wheel", "tyre", "tire", "rim"))]
bodyish = [o for o in meshes if o not in wheelish] or meshes
if not keep_wheels:
    bodyish = meshes
print("corpo: %d oggetti, ruote riconosciute: %d" % (len(bodyish), len(wheelish)))

bpy.ops.object.select_all(action="DESELECT")
for o in bodyish:
    o.select_set(True)
bpy.context.view_layer.objects.active = bodyish[0]
if len(bodyish) > 1:
    bpy.ops.object.join()
ob = bpy.context.view_layer.objects.active
ob.name = "Body"
ob.data.transform(ob.matrix_world)
ob.matrix_world = Matrix.Identity(4)

mn, mx = C.bbox_world([ob])
ext3 = mx - mn
longest = max(range(3), key=lambda i: ext3[i])
rot = Matrix.Identity(4)
if longest == 0:
    rot = Matrix.Rotation(1.5707963, 4, "Z")
elif longest == 2:
    rot = Matrix.Rotation(-1.5707963, 4, "X")
ob.data.transform(rot)
ob.data.update()

mn, mx = C.bbox_world([ob])
ext3 = mx - mn
s = dims["length"] / ext3.y
if forward == "+Y":
    ob.data.transform(Matrix.Rotation(3.14159265, 4, "Z"))
ob.data.transform(Matrix.Scale(s, 4))
ob.data.update()

mn, mx = C.bbox_world([ob])
ob.data.transform(Matrix.Translation((-(mn.x + mx.x) / 2.0, -(mn.y + mx.y) / 2.0, -mn.z)))
ob.data.update()

st = C.mesh_stats(ob)
mn, mx = C.bbox_world([ob])
print("ingestito: vertici=%d tris=%d isole=%d bordi_aperti=%d" % (
    st["verts"], st["tris"], st["islands"], st["boundary_edges"]))
print("dimensioni: L=%.3f W=%.3f H=%.3f  (dichiarate L=%.3f W=%.3f H=%.3f)" % (
    mx.y - mn.y, mx.x - mn.x, mx.z - mn.z, dims["length"], dims["width"], dims["height"]))
print("UV:", [l.name for l in ob.data.uv_layers], " materiali:", len(ob.data.materials))
if abs((mx.z - mn.z) - dims["height"]) > 0.05:
    print("NOTA: altezza %.3f contro %.3f dichiarata. Se il modello ha le ruote separate" % (
        mx.z - mn.z, dims["height"]))
    print("      e' normale; se le ha incluse, il tetto e' fuori misura.")

out = C.car_work(car, "ingested.blend")
out.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(out))
print("OK %s" % out)