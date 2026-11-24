"""Verifica header di vendoring resiliente (T1).

Controlla che i 3 file in .mind/vendor contengano nell'header:
URL fonte + licenza + commit/riferimento snapshot + data vendoring.
Exit 1 se manca qualcosa, 0 se PASS 3/3.
Solo stdlib. Uso: python scripts/check_vendor.py
"""
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent

FILES = {
    ".mind/vendor/mcp-for-blender-pattern.md": [
        "https://github.com/ahujasid/mcp-for-blender",
        "MIT",
        "main",
        "2026-11-24",
    ],
    ".mind/vendor/effekseer-cc0.md": [
        "https://effekseer.github.io/en/",
        "https://effekseer.github.io/en/contribute.html",
        "https://github.com/effekseer/EffekseerForGodot4",
        "CC0",
        "2026-11-24",
    ],
    ".mind/vendor/stable-audio-sfx-pattern.md": [
        "https://huggingface.co/stabilityai/stable-audio-open-1.0",
        "Stability",
        "2026-11-24",
    ],
}

# Ogni file deve dichiarare esplicitamente i 4 campi header.
HEADER_FIELDS = ["fonte", "licenza", "commit", "data"]


def check_one(relpath, tokens):
    p = REPO / relpath
    if not p.is_file():
        return False, ["file assente: %s" % relpath]
    text = p.read_text(encoding="utf-8", errors="replace")
    low = text.lower()
    missing = []
    for tok in tokens:
        if tok.lower() not in low:
            missing.append("token mancante: %s" % tok)
    for field in HEADER_FIELDS:
        if field not in low:
            missing.append("header mancante: %s" % field)
    return (len(missing) == 0), missing


def main():
    ok_count = 0
    for relpath, tokens in FILES.items():
        ok, missing = check_one(relpath, tokens)
        if ok:
            print("PASS %s" % relpath)
            ok_count += 1
        else:
            print("FAIL %s" % relpath)
            for m in missing:
                print("  - %s" % m)
    total = len(FILES)
    if ok_count == total:
        print("PASS %d/%d" % (ok_count, total))
        return 0
    print("FAIL %d/%d" % (ok_count, total))
    return 1


if __name__ == "__main__":
    sys.exit(main())
