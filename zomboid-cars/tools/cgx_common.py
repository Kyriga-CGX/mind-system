"""Costanti, IO e helper condivisi. Importabile dentro Blender e da python puro."""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
WORK = ROOT / "work"
MOD = ROOT / "mod" / "CloudGXAutoShow"
REFS = ROOT / "refs"

_results = []


def check(cond, label, detail=""):
    ok = bool(cond)
    _results.append((ok, label))
    if ok:
        print("PASS", label)
    else:
        print("FAIL", label, str(detail))
    return ok


def finish():
    fails = [l for ok, l in _results if not ok]
    print("---")
    print("TOTALE %d controlli, %d fail, %d pass" % (len(_results), len(fails), len(_results) - len(fails)))
    if fails:
        print("FALLITI: " + "; ".join(fails))
        sys.exit(1)
    print("ESITO PASS")
    sys.exit(0)


def load_json(path):
    # utf-8-sig: tollera il BOM che PowerShell 5.1 scrive con -Encoding UTF8
    with open(path, encoding="utf-8-sig") as fh:
        return json.load(fh)


def save_json(path, obj):
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", encoding="utf-8") as fh:
        json.dump(obj, fh, indent=2, ensure_ascii=False)
        fh.write("\n")


def load_car(name):
    return load_json(DATA / "cars" / ("%s.json" % name))


def car_work(name, *parts):
    p = WORK / name
    for c in parts:
        p = p / c
    return p


def bbox_world(objs):
    """BBox dai vertici veri, non da ob.bound_box: quello resta in cache e mente
    dopo ogni data.transform() finche' la depsgraph non viene aggiornata."""
    from mathutils import Vector
    mn = Vector((1e18, 1e18, 1e18))
    mx = Vector((-1e18, -1e18, -1e18))
    for o in objs:
        mw = o.matrix_world
        verts = o.data.vertices
        if len(verts) == 0:
            continue
        for v in verts:
            w = mw @ v.co
            if w.x < mn.x: mn.x = w.x
            if w.y < mn.y: mn.y = w.y
            if w.z < mn.z: mn.z = w.z
            if w.x > mx.x: mx.x = w.x
            if w.y > mx.y: mx.y = w.y
            if w.z > mx.z: mx.z = w.z
    return mn, mx


def mesh_stats(ob):
    """verts, tris, isole connesse, bordi di confine (aperti)."""
    import bmesh
    me = ob.data
    me.calc_loop_triangles()
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.verts.ensure_lookup_table()
    seen = set()
    islands = 0
    for v in bm.verts:
        if v.index in seen:
            continue
        islands += 1
        stack = [v]
        seen.add(v.index)
        while stack:
            cur = stack.pop()
            for e in cur.link_edges:
                ov = e.other_vert(cur)
                if ov.index not in seen:
                    seen.add(ov.index)
                    stack.append(ov)
    boundary = sum(1 for e in bm.edges if len(e.link_faces) == 1)
    bm.free()
    return {
        "verts": len(me.vertices),
        "tris": len(me.loop_triangles),
        "islands": islands,
        "boundary_edges": boundary,
    }