"""Elementi firma: griglia, fari, fanali, vetri, scarico.

Uso: blender -b work/<car>/body_a20.blend --python tools/cgx_details.py -- <car> [--out nome]

Perche' conta piu' della silhouette: a 15 m un'auto si riconosce dalla faccia.
Slot materiale: 0 carrozzeria, 1 vetro, 2 fanale, 3 griglia.
Posizioni in data/cars/<car>.json sotto "details".
"""
import sys
import math

import bpy
import bmesh
from mathutils import Vector, Euler, Matrix

sys.path.insert(0, r"F:\OpenCode Project\Domande\zomboid-cars\tools")
import cgx_common as C

argv = sys.argv[sys.argv.index("--") + 1:]
car = argv[0]
outname = argv[argv.index("--out") + 1] if "--out" in argv else "body_detail"
cfg = C.load_car(car)
D = cfg["details"]

ob = [o for o in bpy.data.objects if o.type == "MESH"][0]
bpy.context.view_layer.objects.active = ob

# via gli slot vuoti lasciati dalle lavorazioni precedenti
while len(ob.data.materials) > 0 and ob.data.materials[len(ob.data.materials) - 1] is None:
    ob.data.materials.pop(index=len(ob.data.materials) - 1)

for name in ("Carrozzeria", "Vetro", "Fanale", "Griglia"):
    have = False
    for m in ob.data.materials:
        if m is not None and m.name == name:
            have = True
    if not have:
        ob.data.materials.append(bpy.data.materials.new(name))

def slot_index_for(mat_name):
    for i, m in enumerate(ob.data.materials):
        if m is not None and m.name == mat_name:
            return i
    raise RuntimeError("slot assente: " + mat_name)


IDX_PAINT = slot_index_for("Carrozzeria")
IDX_GLASS = slot_index_for("Vetro")
IDX_LAMP = slot_index_for("Fanale")

BELT = 0.955
glass = 0
for poly in ob.data.polygons:
    c = poly.center
    poly.material_index = IDX_PAINT
    n = poly.normal
    is_side = abs(n.x) > 0.35
    is_raked = abs(n.y) > 0.35 and n.z > 0.05
    if c.z > BELT and -1.15 < c.y < 0.85 and n.z < 0.55 and (is_side or is_raked):
        poly.material_index = IDX_GLASS
        glass += 1
print("facce vetro: %d su %d" % (glass, len(ob.data.polygons)))


def slot_index(mat_name):
    return slot_index_for(mat_name)


def surface_point(x, z, front):
    """Vertice piu' avanzato entro una finestra attorno a (x, z).

    Non uso il ray_cast: il raggio a quota fari passa SOPRA un muso basso e colpisce
    il cofano piu' indietro, piazzando i fari sul cofano. Interrogare i vertici vicini
    e' immune a questo e non dipende dalla topologia.
    """
    best = None
    for wx, wz in ((0.16, 0.07), (0.28, 0.12), (0.42, 0.18)):
        cand = [v.co for v in ob.data.vertices
                if abs(v.co.x - x) <= wx and abs(v.co.z - z) <= wz]
        if cand:
            best = max(cand, key=lambda v: v.y) if front else min(cand, key=lambda v: v.y)
            break
    if best is None:
        return None, None
    # normale approssimata: differenza di quota sul vicinato
    near = [v.co for v in ob.data.vertices if (v.co - best).length < 0.12 and v.co is not best]
    if near:
        avg = sum(near, Vector((0, 0, 0))) / len(near)
        nor = (best - avg)
        if nor.length > 1e-6:
            nor.normalize()
            return best, nor
    return best, Vector((0, -1 if front else 1, 0))


def add_box(spec):
    size = Vector(spec["size"])
    rot = list(spec.get("rot", [0, 0, 0]))
    centre = Vector(spec["centre"])
    mode = spec.get("cast", "none")
    if mode in ("front", "rear"):
        loc, nor = surface_point(centre.x, centre.z, mode == "front")
        if loc is None:
            print("  %-14s SALTATO: nessuna superficie sotto il raggio" % spec["name"])
            return None
        centre = loc + nor * (size.y * 0.35)
        # inclina il pannello secondo la superficie colpita
        tilt = math.acos(max(-1.0, min(1.0, abs(nor.z))))
        rot[0] = (tilt if mode == "front" else -tilt) * 0.9
        print("  %-14s agganciato a y=%.3f  normale z=%.2f" % (spec["name"], centre.y, nor.z))
    bm = bmesh.new()
    res = bmesh.ops.create_cube(bm, size=1.0)
    M = Euler(rot, "XYZ").to_matrix().to_4x4() @ Matrix.Diagonal(size.to_4d())
    bmesh.ops.transform(bm, matrix=M, verts=res["verts"])
    me = bpy.data.meshes.new(spec["name"])
    bm.to_mesh(me)
    bm.free()
    me.materials.append(ob.data.materials[slot_index(spec["mat"])])
    o = bpy.data.objects.new(spec["name"], me)
    o.location = centre
    bpy.context.scene.collection.objects.link(o)
    if mode == "none":
        print("  %-14s fisso c=%s" % (spec["name"], spec["centre"]))
    return o


parts = [p for p in (add_box(s) for s in D["boxes"]) if p is not None]

bpy.ops.object.select_all(action="DESELECT")
for p in parts:
    p.select_set(True)
ob.select_set(True)
bpy.context.view_layer.objects.active = ob
bpy.ops.object.join()

me = ob.data
me.calc_loop_triangles()
print("finale: vertici=%d tris=%d slot=%d" % (len(me.vertices), len(me.loop_triangles), len(me.materials)))
out = C.car_work(car, outname + ".blend")
bpy.ops.wm.save_as_mainfile(filepath=str(out))
print("OK %s" % out)