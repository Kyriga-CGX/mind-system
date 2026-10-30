"""Taglio dei pannelli e vertex group per il veicolo PZ.

Uso: blender -b work/<car>/body_a20.blend --python tools/cgx_parts.py -- <car> [--rig]

Per ogni parte definita in data/cars/<car>.json:
  seleziona le facce dentro il box -> crea il vertex group -> separa -> solidifica
  -> riunisce. Le parti restano isole distinte dentro lo stesso oggetto: e' quello
  che vuole PZ (un solo modello, vertex group per parte, parti separate).

Con --rig aggiunge armatura e un'azione per parte.
"""
import sys
import math

import bpy
from mathutils import Vector

sys.path.insert(0, r"F:\OpenCode Project\Domande\zomboid-cars\tools")
import cgx_common as C

argv = sys.argv[sys.argv.index("--") + 1:]
car = argv[0]
with_rig = "--rig" in argv
rig_only = "--rig-only" in argv
thickness = 0.025

cfg = C.load_car(car)
panels = cfg.get("panels") or {}
if not panels:
    print("FAIL nessun pannello in data/cars/%s.json" % car)
    sys.exit(2)

ob = [o for o in bpy.data.objects if o.type == "MESH"][0]
bpy.context.view_layer.objects.active = ob
ob.select_set(True)
print("partenza: tris=%d isole=%d" % (C.mesh_stats(ob)["tris"], C.mesh_stats(ob)["islands"]))

if rig_only:
    # Modalita' manuale: i pannelli li ha gia' tagliati l'utente in Blender e i vertex
    # group esistono. Qui si costruisce solo armatura e azioni.
    missing = [n for n in panels if not ob.vertex_groups.get(n)]
    if missing:
        print("FAIL vertex group mancanti: %s" % ", ".join(missing))
        print("     creali in Blender con lo stesso nome della parte, poi rilancia.")
        sys.exit(3)
    print("modalita' rig-only: uso i vertex group esistenti:", [g.name for g in ob.vertex_groups])
    st = C.mesh_stats(ob)
    print("corpo: tris=%d isole=%d bordi_aperti=%d" % (st["tris"], st["islands"], st["boundary_edges"]))

for name, spec in ([] if rig_only else panels.items()):
    x0, x1, y0, y1, z0, z1 = spec["box"]
    lo = Vector((min(x0, x1), min(y0, y1), min(z0, z1)))
    hi = Vector((max(x0, x1), max(y0, y1), max(z0, z1)))

    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="DESELECT")
    bpy.ops.object.mode_set(mode="OBJECT")
    me = ob.data
    picked = []
    for poly in me.polygons:
        c = poly.center
        if lo.x <= c.x <= hi.x and lo.y <= c.y <= hi.y and lo.z <= c.z <= hi.z:
            poly.select = True
            picked.append(poly.index)
    print("  %-7s facce nel box: %d" % (name, len(picked)))
    if len(picked) < 12:
        print("  %-7s SALTATO: troppo poche facce, box sbagliato" % name)
        continue

    verts = set()
    for i in picked:
        verts.update(me.polygons[i].vertices)
    vg = ob.vertex_groups.get(name) or ob.vertex_groups.new(name=name)
    vg.add(list(verts), 1.0, "REPLACE")

    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.separate(type="SELECTED")
    bpy.ops.object.mode_set(mode="OBJECT")
    part = [o for o in bpy.context.selected_objects if o is not ob][0]
    sol = part.modifiers.new("sol", "SOLIDIFY")
    sol.thickness = thickness
    sol.offset = -1.0
    sol.use_even_offset = True
    bpy.context.view_layer.objects.active = part
    bpy.ops.object.modifier_apply(modifier=sol.name)

    bpy.ops.object.select_all(action="DESELECT")
    part.select_set(True)
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.join()

# Il corpo resta bucato dove sono state tolte le parti. Un buco passante si vedrebbe
# attraverso l'auto a portiera aperta: si chiude con una pelle interna piatta.
if not rig_only:
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.fill_holes(sides=0)
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")

st = C.mesh_stats(ob)
print("dopo i tagli: tris=%d isole=%d bordi_aperti=%d" % (st["tris"], st["islands"], st["boundary_edges"]))
print("vertex group:", [g.name for g in ob.vertex_groups])
for name in panels:
    g = ob.vertex_groups.get(name)
    if not g:
        print("  %-7s GRUPPO ASSENTE" % name)
        continue
    n = sum(1 for v in ob.data.vertices if any(ge.group == g.index for ge in v.groups))
    print("  %-7s vertici=%d" % (name, n))

if with_rig:
    arm_data = bpy.data.armatures.new("CGX")
    arm = bpy.data.objects.new("CGX", arm_data)
    bpy.context.scene.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    root = arm_data.edit_bones.new("Root")
    root.head = (0, 0, 0)
    root.tail = (0, 0.4, 0)
    for name, spec in panels.items():
        b = arm_data.edit_bones.new(name)
        h = Vector(spec["hinge"])
        b.head = h
        b.tail = h + (Vector((0, 0, 0.3)) if spec["axis"] == "Z" else Vector((0.3, 0, 0)))
        b.parent = root
    bpy.ops.object.mode_set(mode="OBJECT")

    mod = ob.modifiers.new("arm", "ARMATURE")
    mod.object = arm
    ob.parent = arm

    for name, spec in panels.items():
        bpy.context.view_layer.objects.active = arm
        bpy.ops.object.mode_set(mode="POSE")
        arm.pose.bones[name].rotation_mode = "XYZ"
        act = bpy.data.actions.new(name + "Open")
        arm.animation_data_create()
        arm.animation_data.action = act
        idx = 0 if spec["axis"] == "X" else 2
        arm.pose.bones[name].rotation_euler[idx] = 0.0
        arm.pose.bones[name].keyframe_insert("rotation_euler", frame=1)
        arm.pose.bones[name].rotation_euler[idx] = math.radians(spec["angle"])
        arm.pose.bones[name].keyframe_insert("rotation_euler", frame=20)
        arm.pose.bones[name].rotation_euler[idx] = 0.0
        bpy.ops.object.mode_set(mode="OBJECT")
    print("azioni:", [a.name for a in bpy.data.actions])
    print("ossa:", [b.name for b in arm.data.bones])

out = C.car_work(car, "body_parts%s.blend" % ("_rig" if with_rig else ""))
bpy.ops.wm.save_as_mainfile(filepath=str(out))
print("OK %s" % out)