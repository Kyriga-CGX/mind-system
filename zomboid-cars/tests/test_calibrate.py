"""Verifica data/calibration.json. Uso: blender -b --python tests/test_calibrate.py
Python puro: gira anche con python, ma si lancia con blender per avere un solo runtime."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))
import cgx_common as C

cal = C.load_json(C.DATA / "calibration.json")
for key in ("factor", "source", "verified", "decision", "falLback".lower()):
    C.check(key in cal, "chiave presente: %s" % key)
C.check(isinstance(cal.get("factor"), (int, float)), "factor numerico", cal.get("factor"))
C.check(1.0 <= cal.get("factor", 0) <= 3.0, "factor in [1.0, 3.0]", cal.get("factor"))
C.check(cal.get("verified") is False, "verified=false registrato (non e' stato misurato)", cal.get("verified"))

C.finish()