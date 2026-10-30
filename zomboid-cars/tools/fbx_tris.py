"""Conta triangoli e vertici di un FBX ASCII senza Blender."""
import re
import sys

path = sys.argv[1]
txt = open(path, "r", encoding="utf-8", errors="ignore").read()
verts = sum(int(m.group(1)) for m in re.finditer(r"Vertices:\s*\*(\d+)", txt))
idx = sum(int(m.group(1)) for m in re.finditer(r"PolygonVertexIndex:\s*\*(\d+)", txt))
# in FBX l'indice dei poligoni e' codificato: n vertici per poligono = occorrenze negative
tris = 0
for m in re.finditer(r"PolygonVertexIndex:\s*\*(\d+)\s*\{\s*a:\s*([^}]*)\}", txt):
    vals = [int(v) for v in m.group(2).replace("\n", " ").split(",") if v.strip()]
    n = 0
    for v in vals:
        n += 1
        if v < 0:
            tris += max(0, n - 2)
            n = 0
print("%s" % path.split("/")[-1])
print("  vertici: %d" % verts)
print("  indici di poligono: %d" % idx)
print("  TRIANGOLI: %d" % tris)