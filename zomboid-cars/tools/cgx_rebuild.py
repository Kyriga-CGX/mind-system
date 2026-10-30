"""Blob generato -> corpo a pannelli con passaruota.

Ordine (vincolato dagli strumenti, verificato a spese mie):
  weld -> voxel remesh (manifold pulito) -> BOOLEANI PASSAruota -> decimazione a N
  -> dissolvenza planare -> symmetrize -> triangoli -> shade flat -> rinormalizza

Perche' i booleani stanno QUI e non dopo: la dissolvenza planare crea facce che si
intersecano tra loro; il solver EXACT su una mesh auto-intersecante cancella geometria
invece di tagliarla (osservato: il pavimento spariva e i triangoli CALAVANO).

Uso: blender -b work/<car>/clean.blend --python tools/cgx_rebuild.py -- <car> <facce> [voxel] [angolo] [raggio_arco]
"""
import sys
import time

import bpy
from mathutils import Matrix

sys.path.insert(0, r"F:\OpenCode Project\Domande\zomboid-cars\tools")
import cgx_common as C

argv = sys.argv[sys.argv.index("--") + 1:]
car = argv[0]
faces = int(argv[1]) if len(argv) > 1 else 6000
voxel = float(argv[2]) if len(argv) > 2 else 0.035
angle = float(argv[3]) if len(argv) > 3 else 20.0
arch_r = float(argv[4]) if len(argv) > 4 else 0.375
cfg = C.load_car(car)
ob = [o for o in bpy.data.objects if o.type == "MESH"][0]
bpy.context.view_layer.objects.active = ob
ob.select_set(True)
t0 = time.time()


def stat(label):
    st = C.mesh_stats(ob)
    mn, mx = C.bbox_world([ob])
    print("%-14s tris=%7d isole=%4d aperti=%5d  H=%.3f  z[min %.3f] (%.1fs)" % (
        label, st["tris"], st["islands"], st["boundary_edges"], (mx - mn).z, mn.z, time.time() - t0))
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

w = cfg.get("wheels") or {}
if "axle_a_y" in w:
    mn, mx = C.bbox_world([ob])
    half_x = mx.x
    for y in (w["axle_a_y"], w["axle_b_y"]):
        for sign in (1, -1):
            inner = 0.42
            outer = half_x + 0.10
            depth = outer - inner
            bpy.ops.mesh.primitive_cylinder_add(
                vertices=32, radius=arch_r, depth=depth,
                location=(sign * (inner + depth / 2.0), y, arch_r * 0.62),
                rotation=(0, 1.5707963, 0))
            cut = bpy.context.active_object
            bpy.context.view_layer.objects.active = ob
            m = ob.modifiers.new("b", "BOOLEAN")
            m.operation = "DIFFERENCE"
            m.solver = "EXACT"
            m.object = cut
            bpy.ops.object.modifier_apply(modifier=m.name)
            bpy.data.objects.remove(cut, do_unlink=True)
    stat("passaruota")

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
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.fill_holes(sides=0)
bpy.ops.mesh.delete_loose()
bpy.ops.object.mode_set(mode="OBJECT")
stat("simmetrizzato")

# Normalizzazione: la lunghezza sull'asse Y, l'altezza dal TETTO al SUOLO.
# Non si scala (tetto - sottoporta): tolte le ruote, il punto piu' basso della carrozzeria
# e' il sottoporta (~0.15 m), e il dato di scheda (1.310) e' tetto-da-terra.
# Traslare min_z a 0 sarebbe sbagliato: farebbe strisciare la carrozzeria sull'asfalto.
mn, mx = C.bbox_world([ob])
dim = mx - mn
sy = cfg["dims_real"]["length"] / dim.y
sz = cfg["dims_real"]["height"] / mx.z
ob.data.transform(Matrix.Diagonal((sy, sy, sz, 1.0)))
ob.data.update()
mn, mx = C.bbox_world([ob])
ob.data.transform(Matrix.Translation((-(mn.x + mx.x) / 2.0, -(mn.y + mx.y) / 2.0, 0.0)))
ob.data.update()
print("sottoporta a %.3f m da terra (atteso ~0.15)" % mn.z)
mn, mx = C.bbox_world([ob])
dim = mx - mn
print("dimensioni L=%.3f W=%.3f H=%.3f  min_z=%.4f" % (dim.y, dim.x, dim.z, mn.z))
out = C.car_work(car, "body_a%d.blend" % int(angle))
bpy.ops.wm.save_as_mainfile(filepath=str(out))
print("OK %s" % out)