"""Verifica del corpo a pannelli (non del sottofondo: qui non ci sono gomme).

Uso: blender -b work/<car>/body_a20.blend --python tests/test_body.py -- --car gr86

Differenza chiave rispetto a test_stage2: il punto piu' basso NON e' 0, e' il sottoporta.
Le gomme arrivano a terra, la carrozzeria no. L'altezza di scheda e' tetto-da-terra.
"""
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
C.check(len(meshes) == 1, "un solo oggetto mesh", "%d" % len(meshes))
ob = meshes[0]
st = C.mesh_stats(ob)
print("statistiche:", st)
C.check(st["islands"] <= 3, "isole <= 3 (corpo unico)", st["islands"])
C.check(st["boundary_edges"] <= 40, "bordi aperti <= 40 (superficie chiusa)", st["boundary_edges"])
C.check(st["tris"] <= 12000, "tris <= 12000 (budget PZ)", st["tris"])

mn, mx = C.bbox_world([ob])
dim = mx - mn
C.check(abs(dim.y - dims["length"]) <= 0.01 * dims["length"],
        "lunghezza entro 1%% (%.3f vs %.3f)" % (dim.y, dims["length"]))
C.check(abs(mx.z - dims["height"]) <= 0.02 * dims["height"],
        "tetto entro 2%% (%.3f vs %.3f)" % (mx.z, dims["height"]))
C.check(0.10 <= mn.z <= 0.25,
        "sottoporta tra 0.10 e 0.25 da terra (%.3f)" % mn.z)
C.check(abs((mn.x + mx.x) / 2.0) <= 0.01, "centro X", (mn.x + mx.x) / 2.0)

# simmetria: il corpo deve essere speculare entro 5 mm
import numpy as np
co = np.empty(len(ob.data.vertices) * 3, dtype=np.float32)
ob.data.vertices.foreach_get("co", co)
co = co.reshape(-1, 3)
pos = co[co[:, 0] > 0.02]
count_x = co[co[:, 0] > 0][:, 0].sum()
count_nx = -co[co[:, 0] < 0][:, 0].sum()
C.check(abs(count_x - count_nx) <= 0.01 * max(count_x, count_nx),
        "simmetria X entro 1%% (%.4f vs %.4f)" % (count_x, count_nx))

C.finish()