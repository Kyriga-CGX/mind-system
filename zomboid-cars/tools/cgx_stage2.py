"""Pulizia e normalizzazione del sottofondo generato.
Uso: blender -b --python tools/cgx_stage2.py -- --car gr86
Fa: import GLB -> weld 0.0004 -> asse lungo su +Y -> scala reale -> pivot a terra al centro -> salva clean.blend
"""
import sys
from pathlib import Path

import bpy
import bmesh
from mathutils import Matrix

sys.path.insert(0, str(Path(__file__).resolve().parent))
import cgx_common as C

WELD_DIST = 0.0004


def parse_args():
    a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    car = "gr86"
    if "--car" in a:
        car = a[a.index("--car") + 1]
    return car


def main():
    car = parse_args()
    cfg = C.load_car(car)
    src = C.car_work(car, "raw.glb")
    out = C.car_work(car, "clean.blend")
    if not src.exists():
        print("FAIL sorgente mancante: %s" % src)
        sys.exit(2)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(src))

    objs = [o for o in bpy.data.objects if o.type == "MESH"]
    if not objs:
        print("FAIL nessuna mesh nel GLB")
        sys.exit(3)
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    ob.name = "Body"
    ob.data.name = "BodyMesh"

    # matrice mondo dentro la mesh, oggetto all'identita'
    ob.data.transform(ob.matrix_world)
    ob.matrix_world = Matrix.Identity(4)

    # 1) weld
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    before = len(bm.verts)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=WELD_DIST)
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.update()
    print("weld: %d -> %d vertici" % (before, len(ob.data.vertices)))

    # 2) asse lungo su +Y
    mn, mx = C.bbox_world([ob])
    extent = mx - mn
    longest = max(range(3), key=lambda i: extent[i])
    if longest == 0:
        rot = Matrix.Rotation(1.5707963267948966, 4, "Z")
    elif longest == 2:
        rot = Matrix.Rotation(-1.5707963267948966, 4, "X")
    else:
        rot = Matrix.Identity(4)
    ob.data.transform(rot)
    ob.data.update()

    # 3) scala reale anisotropa su lunghezza e altezza.
    #    La larghezza NON si forza: nel generato include gli specchietti, che su una
    #    GR86 vera aggiungono ~0.49 m. Forzarla comprimerebbe la carrozzeria.
    mn, mx = C.bbox_world([ob])
    ext = mx - mn
    sy = cfg["dims_real"]["length"] / ext.y
    sz = cfg["dims_real"]["height"] / ext.z
    #    X e Y scalano insieme (altrimenti l'auto diventa un nastro); solo Z e' indipendente.
    ob.data.transform(Matrix.Diagonal((sy, sy, sz, 1.0)))
    ob.data.update()
    print("scala: x+y x%.6f (%.4f -> %.4f)  z x%.6f (%.4f -> %.4f)" % (
        sy, ext.y, cfg["dims_real"]["length"], sz, ext.z, cfg["dims_real"]["height"]))

    # 4) pivot: centro XY, min Z a terra
    mn, mx = C.bbox_world([ob])
    centre = (mn + mx) / 2.0
    t = Matrix.Translation((-(mn.x + mx.x) / 2.0, -(mn.y + mx.y) / 2.0, -mn.z))
    ob.data.transform(t)
    ob.data.update()

    st = C.mesh_stats(ob)
    mn, mx = C.bbox_world([ob])
    dim = mx - mn
    print("stats: verts=%d tris=%d isole=%d bordi_aperti=%d" % (
        st["verts"], st["tris"], st["islands"], st["boundary_edges"]))
    print("dimensioni: L=%.3f (%.3f) W=%.3f (%.3f) H=%.3f (%.3f)" % (
        dim.y, cfg["dims_real"]["length"], dim.x, cfg["dims_real"]["width"],
        dim.z, cfg["dims_real"]["height"]))
    print("pivot: min_z=%.5f centro_xy=(%.5f, %.5f)" % (mn.z, centre.x, centre.y))

    for o in bpy.data.objects:
        if o.type == "MESH" and o is not ob:
            bpy.data.objects.remove(o, do_unlink=True)
    out.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(out))
    print("OK %s" % out)


main()