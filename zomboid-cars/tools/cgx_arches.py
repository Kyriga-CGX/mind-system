"""Passaruota come cavita' cilindriche (una per lato, non un tunnel).

Uso: blender -b work/<car>/body_6000_a20.blend --python tools/cgx_arches.py -- <car> <raggio>

Due cilindri per asse, da |x| interno a oltre il fianco: si ottiene una nicchia per ruota.
Un cilindro unico da -x a +x darebbe un foro passante e si vedrebbe attraverso l'auto.
"""
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, r"F:\OpenCode Project\Domande\zomboid-cars\tools")
import cgx_common as C

argv = sys.argv[sys.argv.index("--") + 1:]
car = argv[0]
radius = float(argv[1]) if len(argv) > 1 else 0.375
cfg = C.load_car(car)
w = cfg["wheels"]
ya, yb = w["axle_a_y"], w["axle_b_y"]
ob = [o for o in bpy.data.objects if o.type == "MESH"][0]
bpy.context.view_layer.objects.active = ob

mn, mx = C.bbox_world([ob])
half_x = mx.x
print("corpo: |x| max %.3f  assi %.3f / %.3f  raggio %.3f" % (half_x, ya, yb, radius))

before = C.mesh_stats(ob)
cuts = 0
for y in (ya, yb):
    for sign in (1, -1):
        inner = 0.42
        outer = half_x + 0.10
        depth = outer - inner
        cx = sign * (inner + depth / 2.0)
        bpy.ops.mesh.primitive_cylinder_add(
            vertices=32, radius=radius, depth=depth,
            location=(cx, y, radius * 0.62), rotation=(0, 1.5707963, 0))
        cut = bpy.context.active_object
        cut.name = "cut_%s_%s" % ("f" if y == yb else "r", "L" if sign > 0 else "R")
        mod = ob.modifiers.new("bool", "BOOLEAN")
        mod.operation = "DIFFERENCE"
        mod.solver = "EXACT"
        mod.object = cut
        bpy.context.view_layer.objects.active = ob
        bpy.ops.object.modifier_apply(modifier=mod.name)
        bpy.data.objects.remove(cut, do_unlink=True)
        cuts += 1

# pulizia: rimuovi facce isolate prodotte dal taglio e ricalcola normali
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.delete_loose()
bpy.ops.mesh.normals_make_consistent(inside=False)
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.object.mode_set(mode="OBJECT")

after = C.mesh_stats(ob)
print("tagli: %d  tris %d -> %d  isole %d -> %d  bordi_aperti %d" % (
    cuts, before["tris"], after["tris"], before["islands"], after["islands"], after["boundary_edges"]))
out = C.car_work(car, "body_arches.blend")
bpy.ops.wm.save_as_mainfile(filepath=str(out))
print("OK %s" % out)