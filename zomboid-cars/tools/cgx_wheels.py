"""Kit ruote: quattro ruote separate dal corpo, come vuole PZ.

Uso: blender -b work/<car>/body_smooth.blend --python tools/cgx_wheels.py -- <car> [--out nome]

In PZ la ruota e' un oggetto a se: qui si producono come oggetto separato "Wheels",
con gomma e cerchio in due slot. Servono anche a giudicare la forma: senza ruote
una carrozzeria legge come un lastrone appoggiato a terra.
"""
import sys
import math

import bpy
import bmesh
from mathutils import Matrix, Vector

sys.path.insert(0, r"F:\OpenCode Project\Domande\zomboid-cars\tools")
import cgx_common as C

argv = sys.argv[sys.argv.index("--") + 1:]
car = argv[0]
outname = argv[argv.index("--out") + 1] if "--out" in argv else "body_wheels"
cfg = C.load_car(car)
w = cfg["wheels"]

TIRE_R = 0.315
TIRE_W = 0.225
RIM_R = 0.205

bm = bmesh.new()
tire_faces = []
rim_faces = []

def ring_verts(bm, radius, x, segs=24):
    return [bm.verts.new((x, radius * math.cos(2 * math.pi * i / segs),
                          radius * math.sin(2 * math.pi * i / segs) + TIRE_R)) for i in range(segs)]

for y in (w["axle_a_y"], w["axle_b_y"]):
    for sign in (1, -1):
        x_out = sign * (0.80 + TIRE_W / 2)
        x_in = sign * (0.80 - TIRE_W / 2)
        o = ring_verts(bm, TIRE_R, x_out)
        i = ring_verts(bm, TIRE_R, x_in)
        n = len(o)
        for k in range(n):
            k2 = (k + 1) % n
            tire_faces.append(bm.faces.new((o[k], o[k2], i[k2], i[k])))
        # cerchio pieno
        ro = ring_verts(bm, RIM_R, x_out + sign * 0.004)
        ri = ring_verts(bm, RIM_R, x_in)
        for k in range(n):
            k2 = (k + 1) % n
            f = bm.faces.new((ro[k], ro[k2], ri[k2], ri[k]))
            rim_faces.append(f)
        bm.faces.new(tuple(reversed(ro)))
        bm.faces.new(tuple(ri))
        # trasla la ruota alla sua Y
        for v in o + i + ro + ri:
            v.co.y += y

bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
for f in tire_faces:
    if f.is_valid:
        f.material_index = 0
for f in rim_faces:
    if f.is_valid:
        f.material_index = 1

me = bpy.data.meshes.new("Wheels")
bm.to_mesh(me)
bm.free()
def make_mat(name, colour, metallic, rough):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    if b:
        b.inputs["Base Color"].default_value = colour
        b.inputs["Metallic"].default_value = metallic
        b.inputs["Roughness"].default_value = rough
    return m


me.materials.append(make_mat("Gomma", (0.012, 0.012, 0.014, 1.0), 0.0, 0.75))
me.materials.append(make_mat("Cerchio", (0.42, 0.44, 0.47, 1.0), 0.85, 0.28))
ob = bpy.data.objects.new("Wheels", me)
bpy.context.scene.collection.objects.link(ob)
me.calc_loop_triangles()
print("ruote: vertici=%d tris=%d (raggio %.3f, larghezza %.3f)" % (
    len(me.vertices), len(me.loop_triangles), TIRE_R, TIRE_W))
out = C.car_work(car, outname + ".blend")
bpy.ops.wm.save_as_mainfile(filepath=str(out))
print("OK %s" % out)