import bpy, bmesh, sys, os
from mathutils import Vector

argv = sys.argv[sys.argv.index("--")+1:]
src, outdir = argv[0], argv[1]

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)

meshes = [o for o in bpy.data.objects if o.type == 'MESH']
print("MESH_OBJECTS", len(meshes))
tot_v = tot_p = tot_t = 0
uvnames = set()
mats = set()
islands = 0
for o in meshes:
    me = o.data
    me.calc_loop_triangles()
    tot_v += len(me.vertices); tot_p += len(me.polygons); tot_t += len(me.loop_triangles)
    for l in me.uv_layers: uvnames.add(l.name)
    for m in me.materials:
        if m: mats.add(m.name)
    bm = bmesh.new(); bm.from_mesh(me)
    seen = set(); isl = 0
    for v in bm.verts:
        if v.index in seen: continue
        isl += 1
        stack = [v]; seen.add(v.index)
        while stack:
            cur = stack.pop()
            for e in cur.link_edges:
                ov = e.other_vert(cur)
                if ov.index not in seen:
                    seen.add(ov.index); stack.append(ov)
    islands += isl
    bm.free()
print("VERTS", tot_v, "POLYS", tot_p, "TRIS", tot_t)
print("UVLAYERS", sorted(uvnames))
print("MATERIALS", sorted(mats))
print("ISLANDS", islands)

# global bounds
mn = Vector((1e9,1e9,1e9)); mx = Vector((-1e9,-1e9,-1e9))
for o in meshes:
    for c in o.bound_box:
        w = o.matrix_world @ Vector(c)
        mn = Vector((min(mn[i],w[i]) for i in range(3)))
        mx = Vector((max(mx[i],w[i]) for i in range(3)))
center = (mn+mx)/2; size = mx-mn
dim = max(size)
print("BOUNDS_MIN", [round(x,4) for x in mn])
print("BOUNDS_MAX", [round(x,4) for x in mx])
print("DIM", [round(x,4) for x in size])

scene = bpy.context.scene
scene.render.engine = 'BLENDER_WORKBENCH'
scene.render.resolution_x = 900
scene.render.resolution_y = 600
scene.render.film_transparent = False
scene.display.shading.light = 'STUDIO'
scene.display.shading.show_cavity = True
scene.display.shading.cavity_type = 'BOTH'
scene.display.shading.color_type = 'TEXTURE'

cam_data = bpy.data.cameras.new("cam"); cam_data.lens = 60
cam = bpy.data.objects.new("cam", cam_data); scene.collection.objects.link(cam)
scene.camera = cam
tgt = bpy.data.objects.new("tgt", None); scene.collection.objects.link(tgt)
tgt.location = center
con = cam.constraints.new('TRACK_TO'); con.target = tgt
con.track_axis = 'TRACK_NEGATIVE_Z'; con.up_axis = 'UP_Y'

views = {
    "front34": Vector(( 1.0, -1.3, 0.75)),
    "side":    Vector(( 0.02, -1.6, 0.30)),
    "rear34":  Vector((-1.0, -1.1, 0.70)),
    "front":   Vector(( 1.5, -0.35, 0.45)),
}
for name, d in views.items():
    cam.location = center + d.normalized() * (dim * 1.9)
    scene.render.filepath = os.path.join(outdir, "probe_%s.png" % name)
    bpy.ops.render.render(write_still=True)
    print("RENDERED", scene.render.filepath)
