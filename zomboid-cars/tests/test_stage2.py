"""Verifica work/<car>/clean.blend. Uso: blender -b work/gr86/clean.blend --python tests/test_stage2.py -- --car gr86"""
import sys
from pathlib import Path

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))
import cgx_common as C

a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
car = a[a.index("--car") + 1] if "--car" in a else "gr86"
cfg = C.load_car(car)
dims = cfg["dims_real"]

meshes = [o for o in bpy.data.objects if o.type == "MESH"]
C.check(len(meshes) == 1, "un solo oggetto mesh", "%d oggetti" % len(meshes))
ob = meshes[0]

st = C.mesh_stats(ob)
print("statistiche:", st)
C.check(st["islands"] <= 8, "isole <= 8", st["islands"])
C.check(st["boundary_edges"] <= 5000, "bordi aperti <= 5000", st["boundary_edges"])

mn, mx = C.bbox_world([ob])
dim = mx - mn
# lunghezza e altezza sono normalizzate: tolleranza stretta.
# larghezza include gli specchietti (~+0.49 m su una GR86 vera): solo una banda.
C.check(abs(dim.y - dims["length"]) <= 0.02 * dims["length"],
        "lunghezza entro 2%% (%.3f vs %.3f)" % (dim.y, dims["length"]))
C.check(abs(dim.z - dims["height"]) <= 0.03 * dims["height"],
        "altezza entro 3%% (%.3f vs %.3f)" % (dim.z, dims["height"]))
C.check(dims["width"] <= dim.x <= dims["width"] + 0.6,
        "larghezza nella banda corpo+specchietti (%.3f, corpo %.3f)" % (dim.x, dims["width"]))

C.check(abs(mn.z) <= 0.005, "pivot a terra (min_z %.5f)" % mn.z)
C.check(abs((mn.x + mx.x) / 2.0) <= 0.01, "centro X", (mn.x + mx.x) / 2.0)
C.check(abs((mn.y + mx.y) / 2.0) <= 0.01, "centro Y", (mn.y + mx.y) / 2.0)

uv = [l.name for l in ob.data.uv_layers]
C.check(len(uv) >= 1, "almeno una UV map", uv)
C.check(len(ob.data.materials) <= 1, "al massimo un materiale", len(ob.data.materials))

C.finish()