"""Blob generato -> topologia pulita a facce piatte, tentativo 2.

Ordine (vincolato dagli strumenti, non dal gusto):
  weld -> voxel remesh (chiude i buchi e garantisce manifold) -> decimazione a N facce
  -> dissolvenza planare (fonde le facce quasi complanari: e' quello che rende "pannello")
  -> symmetrize (simmetria esatta) -> triangoli -> shade flat

Uso: blender -b work/<car>/clean.blend --python tools/cgx_rebuild.py -- <car> <faces> [voxel]
"""
import sys
import time

import bpy

sys.path.insert(0, r"F:\OpenCode Project\Domande\zomboid-cars\tools")
import cgx_common as C

argv = sys.argv[sys.argv.index("--") + 1:]
car, faces = argv[0], int(argv[1])
voxel = float(argv[2]) if len(argv) > 2 else 0.035
angle = float(argv[3]) if len(argv) > 3 else 5.0
cfg = C.load_car(car)
ob = [o for o in bpy.data.objects if o.type == "MESH"][0]
bpy.context.view_layer.objects.active = ob
ob.select_set(True)
t0 = time.time()


def stat(label):
    bpy.ops.object.mode_set(mode="OBJECT") if ob.mode == "EDIT" else None
    st = C.mesh_stats(ob)
    print("%-14s tris=%7d isole=%5d bordi_aperti=%5d (%.1fs)" % (
        label, st["tris"], st["islands"], st["boundary_edges"], time.time() - t0))
    return st


bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.remove_doubles(threshold=0.0004)
bpy.ops.mesh.normals_make_consistent(inside=False)
bpy.ops.object.mode_set(mode="OBJECT")
stat("weld")

rm = ob.modifiers.new("vox", "REMESH")
rm.mode = "VOXEL"
rm.voxel_size = voxel
rm.use_smooth_shade = False
bpy.ops.object.modifier_apply(modifier=rm.name)
stat("voxel")

dm = ob.modifiers.new("dec", "DECIMATE")
dm.decimate_type = "COLLAPSE"
dm.ratio = min(1.0, float(faces) / max(1, C.mesh_stats(ob)["tris"]))
bpy.ops.object.modifier_apply(modifier=dm.name)
stat("decimate")

pl = ob.modifiers.new("pl", "DECIMATE")
pl.decimate_type = "DISSOLVE"
pl.angle_limit = angle * 3.141592653589793 / 180.0
bpy.ops.object.modifier_apply(modifier=pl.name)
stat("planare")

bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.symmetrize(direction="POSITIVE_X")
bpy.ops.mesh.normals_make_consistent(inside=False)
bpy.ops.mesh.quads_convert_to_tris(quad_method="BEAUTY", ngon_method="BEAUTY")
bpy.ops.object.mode_set(mode="OBJECT")
bpy.ops.object.shade_flat()
st = stat("simmetrizzato")

# rinormalizzazione finale: la dissolvenza planare mangia qualche centimetro
from mathutils import Matrix
mn, mx = C.bbox_world([ob])
dim = mx - mn
sy = cfg["dims_real"]["length"] / dim.y
sz = cfg["dims_real"]["height"] / dim.z
ob.data.transform(Matrix.Diagonal((sy, sy, sz, 1.0)))
ob.data.update()
mn, mx = C.bbox_world([ob])
ob.data.transform(Matrix.Translation((-(mn.x + mx.x) / 2.0, -(mn.y + mx.y) / 2.0, -mn.z)))
ob.data.update()
mn, mx = C.bbox_world([ob])
dim = mx - mn
print("dimensioni L=%.3f W=%.3f H=%.3f  min_z=%.4f" % (dim.y, dim.x, dim.z, mn.z))

# superfici non verticali/verticali: quota di facce "piatte" entro 5 gradi dai vicini
import bmesh
bm = bmesh.new()
bm.from_mesh(ob.data)
flat = 0
for e in bm.edges:
    if len(e.link_faces) == 2 and e.calc_face_angle(0.0) <= 0.0873:
        flat += 1
tot = sum(1 for e in bm.edges if len(e.link_faces) == 2)
bm.free()
print("archi quasi complanari: %d/%d (%.0f%%) - piu alto = piu a pannelli" % (flat, tot, 100.0 * flat / max(1, tot)))

out = C.car_work(car, "body_%d_a%d.blend" % (faces, int(angle)))
bpy.ops.wm.save_as_mainfile(filepath=str(out))
print("OK %s" % out)