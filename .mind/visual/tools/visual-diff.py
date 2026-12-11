"""Confronta le prove visive attuali con la baseline.

Uso: python visual-diff.py <cartella_prove> [soglia_percento]

Esce 1 se una qualsiasi immagine cambia oltre la soglia (default 1.5%).
Aggiunge --update per promuovere le prove attuali a nuova baseline.
"""
import sys
import pathlib
from PIL import Image, ImageChops

args = [a for a in sys.argv[1:] if not a.startswith("--")]
update = "--update" in sys.argv

if not args:
    print("manca la cartella delle prove")
    sys.exit(2)

folder = pathlib.Path(args[0])
threshold = float(args[1]) if len(args) > 1 else 1.5
baseline = folder / "baseline"

images = sorted(p for p in folder.glob("*.png") if "-viewport" not in p.name)
if not images:
    print("nessuna prova trovata in", folder)
    sys.exit(2)

if update:
    baseline.mkdir(exist_ok=True)
    for p in images:
        (baseline / p.name).write_bytes(p.read_bytes())
    print(f"baseline aggiornata: {len(images)} immagini")
    sys.exit(0)

if not baseline.exists():
    print("nessuna baseline: lancia con --update per crearla")
    sys.exit(2)

problems = []
checked = 0

for p in images:
    ref = baseline / p.name
    if not ref.exists():
        problems.append(f"{p.name}: manca in baseline")
        continue

    a = Image.open(ref).convert("RGB")
    b = Image.open(p).convert("RGB")

    if a.size != b.size:
        problems.append(f"{p.name}: dimensioni cambiate {a.size} -> {b.size}")
        continue

    diff = ImageChops.difference(a, b).convert("L")
    # pixel considerati cambiati se la differenza supera 24 su 255
    changed = sum(1 for px in diff.getdata() if px > 24)
    pct = 100 * changed / (a.width * a.height)
    checked += 1
    if pct > threshold:
        problems.append(f"{p.name}: {pct:.2f}% di pixel cambiati (soglia {threshold}%)")

if problems:
    print(f"REGRESSIONE VISIVA ({len(problems)} su {checked}):")
    for line in problems:
        print(" -", line)
    sys.exit(1)

print(f"OK: {checked} immagini entro la soglia del {threshold}%")
