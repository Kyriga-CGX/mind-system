"""Mette le ruote dove stanno i passaruota e ammorbidisce le superfici.

Uso: blender -b work/<car>/skinned.blend --python tools/cgx_fitwheels.py -- <car> [--smooth]

Assi: si ricavano dal PROFILO INFERIORE del corpo. Dove il bordo basso si alza c'e'
un passaruota; il centro di ciascuna campana e' l'asse. Niente ripieghi a +-interasse/2:
se il JSON non ha gli assi, si misurano.

Superfici: una suddivisione + sfumatura per angolo. Il corpo Kenney e' fatto a blocchi,
e lo stiramento anisotropo lo rende ancora piu' squadrato: la suddivisione lo ammorbidisce
senza perdere gli spigoli veri (soglia 32 gradi).
"""
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, r"F:\OpenCode Project\Domande\zomboid-cars\tools")
import cgx_common as C

argv = sys.argv[sys.argv.index("--") + 1:]
car = argv[0]
do_smooth = "--smooth" in argv
cfg = C.load_car(car)

meshes = [o for o in bpy.data.objects if o.type == "MESH"]
wheels = [o for o in meshes if any(k in o.name.lower() for k in ("wheel", "tyre", "tire", "rim"))]
body = [o for o in meshes if o not in wheels]
if not body:
    print("FAIL nessun corpo")
    sys.exit(2)
bob = body[0]

co = np.empty(len(bob.data.vertices) * 3, dtype=np.float32)
bob.data.vertices.foreach_get("co", co)
co = co.reshape(-1, 3)

y0, y1 = float(co[:, 1].min()), float(co[:, 1].max())
nb = 90
edges = np.linspace(y0, y1, nb + 1)
lows = []
for i in range(nb):
    sl = co[(co[:, 1] >= edges[i]) & (co[:, 1] < edges[i + 1])]
    lows.append(float(np.percentile(sl[:, 2], 3)) if len(sl) > 4 else np.nan)
lows = np.array(lows)
ground = float(np.nanmin(lows))
mid = (edges[:-1] + edges[1:]) / 2.0
lifted = lows > ground + 0.055

spans = []
i = 0
while i < nb:
    if lifted[i]:
        j = i
        while j + 1 < nb and lifted[j + 1]:
            j += 1
        if j - i >= 3:
            spans.append((i, j))
        i = j + 1
    else:
        i += 1
spans.sort(key=lambda s: s[1] - s[0], reverse=True)
if len(spans) < 2:
    print("FAIL passaruota non riconosciuti (campane trovate: %d)" % len(spans))
    sys.exit(3)
centres = sorted([float((mid[a] + mid[b]) / 2.0) for a, b in spans[:2]])
axle_a, axle_b = centres
wb = axle_b - axle_a
print("passaruota tra %.2f e %.2f -> assi %.3f / %.3f  interasse %.3f" % (
    y0, y1, axle_a, axle_b, wb))

# carreggiata: larghezza del corpo all'altezza del mozzo
hub_z = 0.315
band = co[np.abs(co[:, 2] - hub_z) < 0.06]
track_half = float(np.percentile(np.abs(band[:, 0]), 99)) if len(band) else \
    float(np.abs(co[:, 0]).max())

mn, mx = C.bbox_world([bob])
length = mx.y - mn.y
cfg["wheelbase"] = round(wb * (cfg["dims_real"]["length"] / length), 3) if length else round(wb, 3)
cfg["wheels"] = {"axle_a_y": round(axle_a, 3), "axle_b_y": round(axle_b, 3),
                 "wheelbase_measured": round(wb, 3), "track_half": round(track_half, 3),
                 "source": "misurato dal profilo inferiore del corpo"}
C.save_json(C.DATA / "cars" / ("%s.json" % car), cfg)

if wheels:
    a, b = C.bbox_world([wheels[0]])
    r_now = (b.z - a.z) / 2.0
    s = 0.315 / r_now
    spots = [Vector((track_half - 0.11, axle_b, 0.315)), Vector((-(track_half - 0.11), axle_b, 0.315)),
             Vector((track_half - 0.11, axle_a, 0.315)), Vector((-(track_half - 0.11), axle_a, 0.315))]
    # ordina le ruote per posizione attuale, poi assegna allo slot piu' vicino
    cur = []
    for o in wheels:
        c1, c2 = C.bbox_world([o])
        cur.append(((c1 + c2) / 2.0, o))
    used = set()
    for center, o in cur:
        best, bi = None, 0
        for i, sp in enumerate(spots):
            if i in used:
                continue
            d = (sp - center).length
            if best is None or d < best:
                best, bi = d, i
        used.add(bi)
        o.data.transform(Matrix.Scale(s, 4))
        o.data.update()
        a2, b2 = C.bbox_world([o])
        o.data.transform(Matrix.Translation(spots[bi] - (a2 + b2) / 2.0))
        o.data.update()
    print("ruote riposizionate su 4 mozzi, carreggiata %.3f m" % (track_half * 2 - 0.22))

if do_smooth:
    bpy.context.view_layer.objects.active = bob
    for o in bpy.data.objects:
        o.select_set(o is bob)
    sub = bob.modifiers.new("sub", "SUBSURF")
    sub.levels = 1
    sub.render_levels = 1
    bpy.ops.object.modifier_apply(modifier=sub.name)
    for op in ("shade_smooth_by_angle", "shade_auto_smooth"):
        fn = getattr(bpy.ops.object, op, None)
        if fn:
            try:
                fn(angle=0.5585)
                print("sfumatura per angolo applicata")
                break
            except Exception:
                pass
    else:
        bpy.ops.object.shade_smooth()
    bob.data.calc_loop_triangles()
    print("corpo dopo suddivisione: %d tris" % len(bob.data.loop_triangles))

out = C.car_work(car, "mounted.blend")
bpy.ops.wm.save_as_mainfile(filepath=str(out))
print("OK %s" % out)