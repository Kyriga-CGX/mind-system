"""UV + atlante di verniciatura + mask luci.

Uso: blender -b work/<car>/body_detail.blend --python tools/cgx_texture.py -- <car> [--size 1024]

In PZ il veicolo ha UNA texture: la vernice e, nello stesso file, la mask delle luci.
Qui si produce:
  - <car>_diffuse.png : colore per regione (carrozzeria, griglia, fanali, vetro)
  - <car>_mask.png    : bianco dove la luce deve accendersi, nero altrove
Il colore viene rasterizzato dalle facce nello spazio UV, non "spennellato": ogni faccia
sa a quale regione appartiene, quindi la texture e precisa per costruzione.

ATTENZIONE: la convenzione esatta (mask in un canale dell'alpha o file separato) va
verificata sul primo veicolo in gioco. Qui le produco entrambe.
"""
import sys

import bpy
import numpy as np

sys.path.insert(0, r"F:\OpenCode Project\Domande\zomboid-cars\tools")
import cgx_common as C

argv = sys.argv[sys.argv.index("--") + 1:]
car = argv[0]
size = int(argv[argv.index("--size") + 1]) if "--size" in argv else 1024
cfg = C.load_car(car)

# colori per regione (lineare)
COL = {
    "Carrozzeria": ((0.52, 0.035, 0.045), 0.0),
    "Material_0": ((0.52, 0.035, 0.045), 0.0),
    "Vernice": ((0.52, 0.035, 0.045), 0.0),
    "Griglia": ((0.015, 0.015, 0.018), 0.0),
    "Vetro": ((0.035, 0.045, 0.060), 0.0),
    "Fanale": ((0.55, 0.57, 0.62), 1.0),
}

ob = [o for o in bpy.data.objects if o.type == "MESH"][0]
bpy.context.view_layer.objects.active = ob
ob.select_set(True)

bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.015)
bpy.ops.object.mode_set(mode="OBJECT")

me = ob.data
me.calc_loop_triangles()
uv = me.uv_layers.active.data

diff = np.zeros((size, size, 3), dtype=np.float32)
mask = np.zeros((size, size), dtype=np.float32)

names = [m.name if m else "Material_0" for m in me.materials]
polys = list(me.polygons)
painted = 0
for tri in me.loop_triangles:
    mat = names[tri.material_index] if tri.material_index < len(names) else "Carrozzeria"
    rgb, mval = COL.get(mat, COL["Carrozzeria"])
    uvs = np.array([[uv[li].uv[0], uv[li].uv[1]] for li in tri.loops], dtype=np.float32)
    uvs[:, 0] = np.clip(uvs[:, 0], 0, 1) * (size - 1)
    uvs[:, 1] = np.clip(uvs[:, 1], 0, 1) * (size - 1)
    x0, y0 = np.floor(uvs.min(axis=0)).astype(int)
    x1, y1 = np.ceil(uvs.max(axis=0)).astype(int) + 1
    if x1 <= x0 or y1 <= y0:
        continue
    xs = np.arange(x0, x1)
    ys = np.arange(y0, y1)
    gx, gy = np.meshgrid(xs, ys)
    ax, ay = uvs[0]
    bx, by = uvs[1]
    cx, cy = uvs[2]
    d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
    if abs(d) < 1e-9:
        continue
    w0 = ((by - cy) * (gx - cx) + (cx - bx) * (gy - cy)) / d
    w1 = ((cy - ay) * (gx - cx) + (ax - cx) * (gy - cy)) / d
    w2 = 1.0 - w0 - w1
    inside = (w0 >= -0.002) & (w1 >= -0.002) & (w2 >= -0.002)
    if not inside.any():
        continue
    diff[gy[inside], gx[inside]] = rgb
    mask[gy[inside], gx[inside]] = mval
    painted += 1

print("triangoli rasterizzati: %d su %d" % (painted, len(me.loop_triangles)))

# Dilatazione: il margine tra le isole UV resta nero e in gioco si vede come una
# crepa sulla carrozzeria. Si riempie allargando i colori oltre il bordo dell'isola.
filled = diff.sum(axis=2) > 0
covered = float(filled.mean())
print("copertura atlante prima della dilatazione: %.1f%%" % (100.0 * covered))
for _ in range(8):
    empty = ~filled
    if not empty.any():
        break
    acc = np.zeros_like(diff)
    cnt = np.zeros((size, size), dtype=np.float32)
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        sh_d = np.roll(diff, (dy, dx), axis=(0, 1))
        sh_f = np.roll(filled, (dy, dx), axis=(0, 1))
        acc += sh_d * sh_f[:, :, None]
        cnt += sh_f
    grow = empty & (cnt > 0)
    diff[grow] = acc[grow] / cnt[grow][:, None]
    filled = filled | grow
print("dopo dilatazione: %.1f%%" % (100.0 * float(filled.mean())))

def save_rgb(arr, path):
    img = bpy.data.images.new(path.split("/")[-1], width=size, height=size, alpha=False)
    rgba = np.ones((size, size, 4), dtype=np.float32)
    rgba[:, :, :3] = arr
    img.pixels.foreach_set(rgba.ravel())
    img.filepath_raw = path
    img.file_format = "PNG"
    img.save()
    print("scritto", path)


work = C.car_work(car)
save_rgb(diff, str(work / ("%s_diffuse.png" % car)))
save_rgb(np.dstack([mask, mask, mask]), str(work / ("%s_mask.png" % car)))

# un solo materiale con la texture: e' quello che vuole PZ
mat = bpy.data.materials.new("CGX_Vehicle")
mat.use_nodes = True
nt = mat.node_tree
bsdf = nt.nodes.get("Principled BSDF")
tex = nt.nodes.new("ShaderNodeTexImage")
tex.image = bpy.data.images.load(str(work / ("%s_diffuse.png" % car)))
tex.interpolation = "Closest"
nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
if "Roughness" in bsdf.inputs:
    bsdf.inputs["Roughness"].default_value = 0.35
if "Metallic" in bsdf.inputs:
    bsdf.inputs["Metallic"].default_value = 0.35
me.materials.clear()
me.materials.append(mat)
for p in me.polygons:
    p.material_index = 0

me.calc_loop_triangles()
print("finale: tris=%d slot=%d" % (len(me.loop_triangles), len(me.materials)))
out = C.car_work(car, "body_textured.blend")
bpy.ops.wm.save_as_mainfile(filepath=str(out))
print("OK %s" % out)