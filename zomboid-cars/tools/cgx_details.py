"""Elementi firma come REGIONI del corpo, non oggetti appoggiati.

Uso: blender -b work/<car>/body_arches.blend --python tools/cgx_details.py -- <car> [--out nome] [--normalize]

In PZ griglia e fari sono regioni di una texture unica stesa su un solo materiale.
Quindi: le facce del corpo dentro un box vengono inserite (inset) e affondate di poco,
poi assegnate al materiale della regione. Nessun cubo incollato, nessuna z-fighting.
Lo scalino di 1-2 cm si legge a 15 m; il colore lo mettera' la texture.

Slot: 0 carrozzeria, 1 vetro, 2 fanale, 3 griglia, 4 fanale posteriore.
"""
import sys

import bpy
import bmesh
from mathutils import Vector, Matrix

sys.path.insert(0, r"F:\OpenCode Project\Domande\zomboid-cars\tools")
import cgx_common as C

argv = sys.argv[sys.argv.index("--") + 1:]
car = argv[0]
outname = argv[argv.index("--out") + 1] if "--out" in argv else "body_detail"
normalize = "--normalize" in argv
cfg = C.load_car(car)
R = cfg["regions"]

ob = [o for o in bpy.data.objects if o.type == "MESH"][0]
bpy.context.view_layer.objects.active = ob
ob.select_set(True)

while len(ob.data.materials) > 0 and ob.data.materials[len(ob.data.materials) - 1] is None:
    ob.data.materials.pop(index=len(ob.data.materials) - 1)

for name in ("Carrozzeria", "Vetro", "Fanale", "Griglia"):
    if not any(m is not None and m.name == name for m in ob.data.materials):
        ob.data.materials.append(bpy.data.materials.new(name))


def idx_of(name):
    for i, m in enumerate(ob.data.materials):
        if m is not None and m.name == name:
            return i
    raise RuntimeError("slot assente: " + name)


IDX_PAINT, IDX_GLASS, IDX_LAMP, IDX_GRILL = (
    idx_of("Carrozzeria"), idx_of("Vetro"), idx_of("Fanale"), idx_of("Griglia"))

# --- vetri per normale
glass = 0
for poly in ob.data.polygons:
    c, n = poly.center, poly.normal
    poly.material_index = IDX_PAINT
    if c.z > 0.95 and -1.15 < c.y < 0.85 and n.z < 0.55 and (abs(n.x) > 0.35 or (abs(n.y) > 0.35 and n.z > 0.05)):
        poly.material_index = IDX_GLASS
        glass += 1
print("facce vetro: %d" % glass)

# --- regioni: inset + affondo
bm = bmesh.new()
bm.from_mesh(ob.data)
bm.faces.ensure_lookup_table()
# Il muso del loft e' un'unica faccia enorme: senza sventagliarla, qualunque regione
# la colora per intero. Poke sui poligoni grossi prima di selezionare.
big = [f for f in bm.faces if len(f.verts) > 4 and f.calc_area() > 0.10]
if big:
    bmesh.ops.poke(bm, faces=big)
    bm.faces.ensure_lookup_table()
    print("sventagliate %d facce grosse" % len(big))
report = []
for spec in R:
    x0, x1, y0, y1, z0, z1 = spec["box"]
    pick = [f for f in bm.faces
            if x0 <= f.calc_center_median().x <= x1
            and y0 <= f.calc_center_median().y <= y1
            and z0 <= f.calc_center_median().z <= z1]
    if not pick:
        report.append((spec["name"], 0))
        continue
    idx = idx_of(spec["mat"])
    for f in pick:
        f.material_index = idx
    if spec.get("depth", 0) != 0:
        res = bmesh.ops.inset_region(bm, faces=pick, thickness=spec.get("thickness", 0.012),
                                     depth=spec["depth"], use_even_offset=True)
        for f in res["faces"]:
            f.material_index = idx
    report.append((spec["name"], len(pick)))

bm.normal_update()
bm.to_mesh(ob.data)
bm.free()
ob.data.update()
for name, n in report:
    print("  %-12s facce=%d" % (name, n))

if normalize:
    dims = cfg["dims_real"]
    mn, mx = C.bbox_world([ob])
    dim = mx - mn
    sx = dims["width"] / dim.x
    sy = dims["length"] / dim.y
    sz = dims["height"] / mx.z
    ob.data.transform(Matrix.Diagonal((sx, sy, sz, 1.0)))
    ob.data.update()
    mn, mx = C.bbox_world([ob])
    ob.data.transform(Matrix.Translation((-(mn.x + mx.x) / 2.0, -(mn.y + mx.y) / 2.0, 0.0)))
    ob.data.update()
    mn, mx = C.bbox_world([ob])
    print("normalizzato: L=%.3f W=%.3f tetto=%.3f sottoporta=%.3f" % (
        mx.y - mn.y, mx.x - mn.x, mx.z, mn.z))

me = ob.data
me.calc_loop_triangles()
print("finale: vertici=%d tris=%d" % (len(me.vertices), len(me.loop_triangles)))
out = C.car_work(car, outname + ".blend")
bpy.ops.wm.save_as_mainfile(filepath=str(out))
print("OK %s" % out)