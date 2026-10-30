"""Corpo a sezioni in due pezzi: corpo basso + padiglione.

Uso: blender -b --python tools/cgx_loft.py -- <car> [--out nome]

Due pezzi perche' il parabrezza e il lunotto siano facce di testa vere e non sfumature:
il corpo va dal sottoporta alla cintura, il padiglione dalla cintura al tetto.
La base del padiglione si DERIVA dal piano della carrozzeria alla stessa Y: scritta
a mano non combacia mai e lascia una cucitura visibile attorno alla cabina.

Slot materiale 0 = carrozzeria, 1 = vetro. In PZ sara' una regione della texture,
qui serve a vedere la forma.
"""
import sys

import bpy
import bmesh

sys.path.insert(0, r"F:\OpenCode Project\Domande\zomboid-cars\tools")
import cgx_common as C

argv = sys.argv[sys.argv.index("--") + 1:]
car = argv[0]
outname = argv[argv.index("--out") + 1] if "--out" in argv else "body_loft"
cfg = C.load_car(car)
A = cfg["loft"]
bpy.ops.wm.read_factory_settings(use_empty=True)


def section_ring(bm, pts, y):
    return [bm.verts.new((x, y, z)) for (x, z) in pts]


def loft_rings(bm, rings, close_ends=True):
    made = []
    for i in range(len(rings) - 1):
        a, b = rings[i], rings[i + 1]
        n = len(a)
        for k in range(n):
            k2 = (k + 1) % n
            try:
                made.append(bm.faces.new((a[k], a[k2], b[k2], b[k])))
            except ValueError:
                pass
    if close_ends:
        # Le testate NON si chiudono con un poligono unico: un n-gon sventagliato
        # produce regioni a diamante. Si chiudono a FASCE ORIZZONTALI lungo la linea
        # di mezzeria, cosi' griglia, fari e fanali cadono dritti.
        for ring, flip in ((rings[0], False), (rings[-1], True)):
            y = ring[0].co.y
            centre = [bm.verts.new((0.0, y, v.co.z)) for v in ring]
            for k in range(len(ring) - 1):
                try:
                    f = (ring[k], ring[k + 1], centre[k + 1], centre[k])
                    made.append(bm.faces.new(tuple(reversed(f)) if flip else f))
                except ValueError:
                    pass
    return made


def body_pts(s):
    """Sezione trasversale con abbastanza punti da essere una CURVA, non un esagono.

    Con sei punti la sezione e' un esagono: la suddivisione ne arrotonda solo gli
    angoli e l'auto diventa una saponetta. La GR86 e' bombata, servono punti
    intermedi sui fianchi e sul cofano.
    """
    hw, zb, zt = s["hw"], s["zb"], s["zt"]
    span = max(1e-4, zt - zb)
    return [
        (0.00 * hw, zb),
        (0.55 * hw, zb),
        (0.86 * hw, zb + 0.045 * span),
        (0.965 * hw, zb + 0.20 * span),
        (1.000 * hw, zb + 0.42 * span),   # punto piu' largo
        (0.990 * hw, zb + 0.60 * span),
        (0.968 * hw, zb + 0.75 * span),
        (0.940 * hw, zb + 0.88 * span),
        (0.905 * hw, zt),                  # cintura
        (0.560 * hw, zt + 0.004 * span),   # cofano
        (0.0, zt + 0.006 * span),
    ]


def body_at(y):
    st = A["body"]
    s0 = s1 = st[0]
    if y >= st[-1]["y"]:
        s0 = s1 = st[-1]
    elif y > st[0]["y"]:
        for i in range(len(st) - 1):
            if st[i]["y"] <= y <= st[i + 1]["y"]:
                s0, s1 = st[i], st[i + 1]
                break
    dy = (s1["y"] - s0["y"]) or 1.0
    t = (y - s0["y"]) / dy
    hw = s0["hw"] + (s1["hw"] - s0["hw"]) * t
    zt = s0["zt"] + (s1["zt"] - s0["zt"]) * t
    return hw * 0.930, zt


def cabin_pts(s):
    """Anche il padiglione e' una curva: base, fiancata inclinata, spigolo del tetto."""
    bx, bz = body_at(s["y"])
    rx, rz = s["rx"], s["rz"]
    mid = 0.62 * bx + 0.38 * rx
    return [
        (bx, bz),
        (mid, bz + 0.55 * (rz - bz)),
        (rx, rz),
        (0.45 * rx, rz + 0.008),
        (0.0, rz + 0.010),
    ]


bm = bmesh.new()
loft_rings(bm, [section_ring(bm, body_pts(s), s["y"]) for s in A["body"]])
cabin_faces = loft_rings(bm, [section_ring(bm, cabin_pts(s), s["y"]) for s in A["cabin"]])
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

glass = 0
for f in cabin_faces:
    if f.is_valid and abs(f.normal.z) < 0.62:
        f.material_index = 1
        glass += 1
print("facce vetro: %d su %d del padiglione" % (glass, len(cabin_faces)))

me = bpy.data.meshes.new("BodyLoft")
bm.to_mesh(me)
bm.free()
me.materials.append(bpy.data.materials.new("Carrozzeria"))
me.materials.append(bpy.data.materials.new("Vetro"))

ob = bpy.data.objects.new("Body", me)
bpy.context.scene.collection.objects.link(ob)
bpy.context.view_layer.objects.active = ob
ob.select_set(True)

mir = ob.modifiers.new("mir", "MIRROR")
mir.use_axis = (True, False, False)
mir.use_clip = True
mir.merge_threshold = 0.0015
bpy.ops.object.modifier_apply(modifier=mir.name)
bpy.ops.object.shade_flat()

me.calc_loop_triangles()
print("corpo: vertici=%d tris=%d" % (len(me.vertices), len(me.loop_triangles)))
mn, mx = C.bbox_world([ob])
dim = mx - mn
print("dimensioni L=%.3f W=%.3f H=%.3f  z[min %.3f max %.3f]" % (dim.y, dim.x, dim.z, mn.z, mx.z))
out = C.car_work(car, outname + ".blend")
bpy.ops.wm.save_as_mainfile(filepath=str(out))
print("OK %s" % out)