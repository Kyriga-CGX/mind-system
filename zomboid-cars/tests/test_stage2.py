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
# La larghezza NON si misura sul bbox: il bbox e' dominato dagli outlier, e nella matte
# entra spesso il vicino di parcheggio. Misura robusta: 99esimo percentile di |x| nella
# fascia z 0.35-0.90, dove stanno passaruota e specchietti.
xs = sorted(abs(v.co.x) for v in ob.data.vertices if 0.35 <= v.co.z <= 0.90)
w_p99 = 2.0 * xs[int(len(xs) * 0.99)] if xs else 0.0
C.check(0.93 * dims["width"] <= w_p99 <= dims["width"] + 0.65,
        "larghezza p99 %.3f in banda [%.3f, %.3f]" % (w_p99, 0.93 * dims["width"], dims["width"] + 0.65))
print("bbox larghezza %.3f (informativo)" % dim.x)

C.check(abs(mn.z) <= 0.005, "pivot a terra (min_z %.5f)" % mn.z)
C.check(abs((mn.x + mx.x) / 2.0) <= 0.01, "centro X", (mn.x + mx.x) / 2.0)
C.check(abs((mn.y + mx.y) / 2.0) <= 0.01, "centro Y", (mn.y + mx.y) / 2.0)

uv = [l.name for l in ob.data.uv_layers]
C.check(len(uv) >= 1, "almeno una UV map", uv)
C.check(len(ob.data.materials) <= 1, "al massimo un materiale", len(ob.data.materials))

C.finish()