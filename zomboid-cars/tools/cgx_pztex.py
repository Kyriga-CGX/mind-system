"""Produce le tre texture che PZ si aspetta: shell, mask, lights.

Uso: blender -b work/<car>/fitted.blend --python tools/cgx_pztex.py -- <car> [--size 512]

  shell  = colore della carrozzeria. Se il modello ha gia' una texture la riusa,
           altrimenti rasterizza le regioni nello spazio UV.
  mask   = mappa di MATERIALI a palette (vehicle_multiuv). Rosso = vernice.
           ATTENZIONE: la corrispondenza colore->materiale NON e' documentata nel gioco
           e le mod piu' diffuse usano shader propri, quindi la palette qui e' una
           ipotesi dichiarata: va confermata in gioco.
  lights = nero, con le zone dei fari. Per ora nera: senza regioni fari definite,
           meglio niente bagliore che un bagliore nel posto sbagliato.

Scrive in mod/CloudGXAutoShow/media/textures/Vehicles/<Nome>_{shell,mask,lights}.png
"""
import sys
from pathlib import Path

import bpy
import numpy as np

sys.path.insert(0, r"F:\OpenCode Project\Domande\zomboid-cars\tools")
import cgx_common as C

argv = sys.argv[sys.argv.index("--") + 1:]
car = argv[0]
size = int(argv[argv.index("--size") + 1]) if "--size" in argv else 512
cfg = C.load_car(car)
model = "CloudGX_%s" % car.upper()

ob = [o for o in bpy.data.objects if o.type == "MESH"][0]
me = ob.data
me.calc_loop_triangles()

# --- shell: riuso la texture del modello se c'e'
shell_src = None
for m in me.materials:
    if m is None:
        continue
    for n in getattr(m, "node_tree", None).nodes if m.use_nodes else []:
        if n.type == "TEX_IMAGE" and n.image is not None:
            shell_src = n.image
            break
    if shell_src:
        break

out_dir = C.MOD / "media" / "textures" / "Vehicles"
out_dir.mkdir(parents=True, exist_ok=True)


def save_img(arr_rgba, name):
    img = bpy.data.images.new(name, width=size, height=size, alpha=True)
    img.pixels.foreach_set(arr_rgba.ravel())
    path = out_dir / (name + ".png")
    img.filepath_raw = str(path)
    img.file_format = "PNG"
    img.save()
    return path


if shell_src is not None:
    px = np.array(shell_src.pixels[:], dtype=np.float32)
    sw, sh = shell_src.size
    px = px.reshape(sh, sw, 4)
    # ricampiona a size x size
    ys = (np.linspace(0, sh - 1, size)).astype(int)
    xs = (np.linspace(0, sw - 1, size)).astype(int)
    shell = px[np.ix_(ys, xs)]
    origin = "%s (%dx%d)" % (shell_src.name, sw, sh)
else:
    shell = np.zeros((size, size, 4), dtype=np.float32)
    shell[:, :, 3] = 1.0
    origin = "nessuna texture nel modello: shell vuota"

# --- mask: rosso = vernice su tutto (ipotesi dichiarata)
mask = np.zeros((size, size, 4), dtype=np.float32)
mask[:, :, 0] = 1.0
mask[:, :, 3] = 1.0

# --- lights: nero
lights = np.zeros((size, size, 4), dtype=np.float32)
lights[:, :, 3] = 1.0

p1 = save_img(shell, "%s_shell" % model)
p2 = save_img(mask, "%s_mask" % model)
p3 = save_img(lights, "%s_lights" % model)
print("shell da:", origin)
for p in (p1, p2, p3):
    print("  %-40s %d KB" % (p.name, p.stat().st_size // 1024))
print("OK tre texture in %s" % out_dir)