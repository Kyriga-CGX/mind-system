"""Elenca le facce chiare (targhe, fari, fanali) raggruppate per posizione."""
import sys
import bpy
import numpy as np
sys.path.insert(0, r"F:\OpenCode Project\Domande\zomboid-cars\tools")
import cgx_common as C

ob = [o for o in bpy.data.objects if o.type == "MESH" and o.name.lower().startswith("body")][0]
me = ob.data
img = None
for m in me.materials:
    if m and m.use_nodes:
        for n in m.node_tree.nodes:
            if n.type == "TEX_IMAGE" and n.image:
                img = n.image
                break
    if img:
        break
w, h = img.size
px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)
uv = me.uv_layers.active.data

rows = []
for poly in me.polygons:
    u, v = uv[poly.loop_start].uv
    cx = int(min(w - 1, max(0, u * w))); cy = int(min(h - 1, max(0, v * h)))
    lum = 0.2126 * px[cy, cx, 0] + 0.7152 * px[cy, cx, 1] + 0.0722 * px[cy, cx, 2]
    if lum > 0.72:
        c = poly.center
        rows.append((c.z, c.y, c.x, poly.area, poly.index, lum))
print("facce chiare: %d" % len(rows))
rows.sort(key=lambda r: -r[3])
print("  %-6s %-7s %-7s %-8s %s" % ("z", "y", "x", "area", "idx"))
for r in rows[:24]:
    print("  %+.3f %+.3f %+.3f  %.4f  idx=%d" % (r[0], r[1], r[2], r[3], r[4]))