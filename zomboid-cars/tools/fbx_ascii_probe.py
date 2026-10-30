"""Legge un FBX ASCII di PZ e ne ricava bbox e unita' di misura, senza Blender."""
import re
import sys

path = sys.argv[1]
txt = open(path, "r", encoding="utf-8", errors="ignore").read()

usf = re.search(r"UnitScaleFactor\s*:\s*([0-9.]+)", txt)
ust = re.search(r"UpAxis\s*:\s*(\d)", txt)
print("UnitScaleFactor:", usf.group(1) if usf else "assente", " UpAxis:", ust.group(1) if ust else "?")
print("formato:", "ASCII" if "FBXHeaderExtension" in txt else "binario?")
print("righe:", len(txt.splitlines()))

mins = [1e18] * 3
maxs = [-1e18] * 3
count = 0
for m in re.finditer(r"Vertices:\s*\*(\d+)\s*\{\s*a:\s*([^}]*)\}", txt):
    n = int(m.group(1))
    vals = [float(v) for v in m.group(2).replace("\n", " ").split(",") if v.strip()]
    for i in range(0, min(len(vals), n * 3), 3):
        for k in range(3):
            mins[k] = min(mins[k], vals[i + k])
            maxs[k] = max(maxs[k], vals[i + k])
    count += 1
print("blocchi Vertices:", count)
if count:
    d = [maxs[k] - mins[k] for k in range(3)]
    print("bbox: X=%.3f Y=%.3f Z=%.3f" % tuple(d))
    print("meta' (da confrontare con extents 1.0 0.6264 2.3736): %.3f %.3f %.3f" % (d[0]/2, d[1]/2, d[2]/2))
    long = max(d)
    print("1 unita' del file = %.6f m (se il modello e' lungo 4.7472 m)" % (4.7472 / long))
    print("scala da applicare in Blender per avere il modello in metri: %.6f" % (4.7472 / long))