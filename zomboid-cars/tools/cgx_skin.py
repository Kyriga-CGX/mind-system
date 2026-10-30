"""Anteprima con skin: assegna materiali veri alle facce e rende l'auto montata.

Uso: blender -b work/<car>/fitted.blend --python tools/cgx_skin.py -- <car>

Il modello Kenney usa un atlante di PALETTE: le UV puntano a tasselli di colore piatto.
Quindi il ruolo di una faccia si ricava da due segnali: il colore campionato nelle UV
e la geometria (quota e normale). Da li' si assegnano materiali da presentazione.
Questa e' un'anteprima, non la texture di gioco: quella resta shell/mask/lights.
"""
import sys

import bpy
import numpy as np

sys.path.insert(0, r"F:\OpenCode Project\Domande\zomboid-cars\tools")
import cgx_common as C

argv = sys.argv[sys.argv.index("--") + 1:]
car = argv[0]
cfg = C.load_car(car)
ob = [o for o in bpy.data.objects if o.type == "MESH" and o.name.lower().startswith("body")]
if not ob:
    ob = [o for o in bpy.data.objects if o.type == "MESH"][:1]
ob = ob[0]
me = ob.data

# texture sorgente
img = None
for m in me.materials:
    if m and m.use_nodes:
        for n in m.node_tree.nodes:
            if n.type == "TEX_IMAGE" and n.image:
                img = n.image
                break
    if img:
        break
if img is None:
    print("FAIL nessuna texture da campionare")
    sys.exit(2)
w, h = img.size
px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)
uv = me.uv_layers.active.data

ROLES = ("Carrozzeria", "Vetro", "Griglia", "Fanale")
for r in ROLES:
    if not any(m and m.name == r for m in me.materials):
        me.materials.append(bpy.data.materials.new(r))
idx = {m.name: i for i, m in enumerate(me.materials) if m}

mx_z = max(v.co.z for v in me.vertices)
counts = {r: 0 for r in ROLES}
for poly in me.polygons:
    u, v = uv[poly.loop_start].uv
    cx = int(min(w - 1, max(0, u * w)))
    cy = int(min(h - 1, max(0, v * h)))
    r_, g_, b_ = px[cy, cx, 0], px[cy, cx, 1], px[cy, cx, 2]
    lum = 0.2126 * r_ + 0.7152 * g_ + 0.0722 * b_
    z = poly.center.z / mx_z
    if lum > 0.62 and z > 0.52:
        role = "Vetro"          # chiaro e in alto: finestrino
    elif lum > 0.55:
        role = "Fanale"         # chiaro ma basso: fari/lenti
    elif lum < 0.25:
        role = "Griglia"        # scuro: prese, gomme, sottoscocca
    else:
        role = "Carrozzeria"
    poly.material_index = idx[role]
    counts[role] += 1
print("facce per ruolo:", counts)

# le ruote sono oggetti separati
def mat(name):
    """Riusa il materiale esistente: materials.new() crea Gomma.001, .002 e allora
    solo la prima ruota verrebbe configurata dal render."""
    m = bpy.data.materials.get(name)
    return m if m else bpy.data.materials.new(name)


for o in bpy.data.objects:
    if o.type == "MESH" and any(k in o.name.lower() for k in ("wheel", "tyre", "tire", "rim")):
        o.data.materials.clear()
        o.data.materials.append(mat("Gomma"))
        o.data.materials.append(mat("Cerchio"))
        for poly in o.data.polygons:
            poly.material_index = 0

out = C.car_work(car, "skinned.blend")
bpy.ops.wm.save_as_mainfile(filepath=str(out))
print("OK %s" % out)