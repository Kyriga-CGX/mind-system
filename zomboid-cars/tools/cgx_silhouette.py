"""Render metrici per confrontare il modello con il riferimento.
Uso: blender -b work/<car>/clean.blend --python tools/cgx_silhouette.py -- --car gr86 [--obj Body]

Produce 4 PNG in work/<car>/:
  silhouette_side.png / _front.png / _top.png  ortografici con griglia da 0.5 m
  silhouette_34.png                           prospettico, stesso angolo della foto di riferimento

Nota onesta: la griglia rende il confronto misurabile solo contro un disegno tecnico
o una vista ortografica. Contro una foto 3/4 il 3/4 serve a un giudizio a occhio,
non a un numero.
"""
import sys
from pathlib import Path

import bpy
import bmesh
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import cgx_common as C

STEP = 0.5
THICK = 0.008


def parse_args(argv):
    a = argv[argv.index("--") + 1:] if "--" in argv else []
    car = a[a.index("--car") + 1] if "--car" in a else "gr86"
    obj = a[a.index("--obj") + 1] if "--obj" in a else None
    tag = a[a.index("--tag") + 1] if "--tag" in a else ""
    return car, obj, tag


def make_grid(name, origin, u, v, half_u, half_v):
    """Griglia di cubi sottili nel piano (origin, u, v)."""
    bm = bmesh.new()
    basis = Matrix((u, v, u.cross(v))).transposed()
    n_u = int(half_u / STEP)
    n_v = int(half_v / STEP)
    for i in range(-n_u, n_u + 1):
        for axis in (0, 1):
            if axis == 0:
                s = Vector((THICK, half_v * 2.0, THICK))
                off = u * (i * STEP)
            else:
                s = Vector((half_u * 2.0, THICK, THICK))
                off = v * (i * STEP)
            res = bmesh.ops.create_cube(bm, size=1.0)
            mat = Matrix.Translation(origin + off + v * 0) @ basis.to_4x4() @ Matrix.Diagonal(
                (s.x, s.y, s.z, 1.0))
            bmesh.ops.transform(bm, matrix=mat, verts=res["verts"])
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def main():
    car, obj_name, tag = parse_args(sys.argv)
    cfg = C.load_car(car)
    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    body = bpy.data.objects.get(obj_name) if obj_name else meshes[0]
    if body is None:
        print("FAIL oggetto %r non trovato" % obj_name)
        sys.exit(2)
    mn, mx = C.bbox_world([body])
    centre = (mn + mx) / 2.0
    dim = mx - mn
    print("bbox: L=%.3f W=%.3f H=%.3f" % (dim.y, dim.x, dim.z))

    sc = bpy.context.scene
    sc.render.engine = "BLENDER_WORKBENCH"
    sc.render.resolution_x = 1400
    sc.render.resolution_y = 900
    sc.render.film_transparent = False
    sh = sc.display.shading
    sh.light = "STUDIO"
    sh.color_type = "OBJECT"
    sh.show_cavity = True
    sh.cavity_type = "BOTH"
    sh.background_type = "VIEWPORT"
    sh.background_color = (0.12, 0.13, 0.15)
    body.color = (0.74, 0.75, 0.78, 1.0)

    cd = bpy.data.cameras.new("cam")
    cam = bpy.data.objects.new("cam", cd)
    sc.collection.objects.link(cam)
    sc.camera = cam
    tgt = bpy.data.objects.new("tgt", None)
    sc.collection.objects.link(tgt)
    tgt.location = centre
    con = cam.constraints.new("TRACK_TO")
    con.target = tgt
    con.track_axis = "TRACK_NEGATIVE_Z"
    con.up_axis = "UP_Y"

    outdir = C.car_work(car)
    views = [
        ("side", Vector((-1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1)),
         Vector((-3.6, 0, 0)), 2.4, 1.05, 5.1),
        ("front", Vector((0, -1, 0)), Vector((1, 0, 0)), Vector((0, 0, 1)),
         Vector((0, -3.6, 0)), 1.45, 1.05, 3.2),
        ("top", Vector((0, 0, 1)), Vector((1, 0, 0)), Vector((0, 1, 0)),
         Vector((0, 0, 3.0)), 1.45, 2.4, 5.1),
    ]
    for name, n, u, v, plane_pos, half_u, half_v, oscale in views:
        grid = make_grid("grid_" + name, centre + plane_pos, u, v, half_u, half_v)
        grid.color = (0.28, 0.30, 0.34, 1.0)
        cd.type = "ORTHO"
        cd.ortho_scale = oscale
        cam.location = centre + n.normalized() * 12.0
        sc.render.filepath = str(outdir / ("silhouette_%s%s.png" % (tag, name)))
        bpy.ops.render.render(write_still=True)
        print("RENDERED", sc.render.filepath)
        bpy.data.objects.remove(grid, do_unlink=True)

    cd.type = "PERSP"
    cd.lens = 85
    cam.location = centre + Vector((1.0, -1.15, 0.5)).normalized() * (max(dim) * 2.4)
    sc.render.filepath = str(outdir / ("silhouette_%s34.png" % tag))
    bpy.ops.render.render(write_still=True)
    print("RENDERED", sc.render.filepath)
    print("RIFERIMENTO", C.REFS / ("%s.jpg" % car))
    print("OK")


main()