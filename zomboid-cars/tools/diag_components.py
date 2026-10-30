import bpy, bmesh, sys
from pathlib import Path
sys.path.insert(0, r"F:\OpenCode Project\Domande\zomboid-cars\tools")
import cgx_common as C
argv = sys.argv[sys.argv.index("--")+1:]
car = argv[0]
cfg = C.load_car(car)
ob = [o for o in bpy.data.objects if o.type=='MESH'][0]
for weld in (0.0004, 0.00005, 0.0):
    bm = bmesh.new(); bm.from_mesh(ob.data); bm.verts.ensure_lookup_table()
    if weld > 0:
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=weld)
    comps = []
    seen = set()
    for v in bm.verts:
        if v.index in seen: continue
        stack=[v]; seen.add(v.index); group=[v]
        while stack:
            cur=stack.pop()
            for e in cur.link_edges:
                ov=e.other_vert(cur)
                if ov.index not in seen:
                    seen.add(ov.index); stack.append(ov); group.append(ov)
        if len(group) >= 300:
            xs=[g.co.x for g in group]; ys=[g.co.y for g in group]; zs=[g.co.z for g in group]
            comps.append((len(group), sum(xs)/len(xs), min(xs), max(xs), min(ys), max(ys)))
    comps.sort(reverse=True)
    print("WELD %.5f -> componenti >=300 vertici: %d" % (weld, len(comps)))
    for c in comps[:6]:
        print("   n=%6d  cx=%+.3f  x[%+.3f..%+.3f]  y[%+.3f..%+.3f]" % c)
    bm.free()
print("atteso: larghezza corpo %.3f, con specchietti <= %.3f" % (cfg["dims_real"]["width"], cfg["dims_real"]["width"]+0.6))