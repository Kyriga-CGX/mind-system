"""Genera gli script veicolo di Project Zomboid dallo schema reale del gioco.

Uso: python tools/cgx_script.py <car> [--mod-dir percorso]

Schema ricavato da refs/vanilla/vehicle_car_luxury*.txt (build 42.21, estratti dal server):
  - modello:  model <M> { mesh = vehicles/<file>, shader = vehicle_multiuv, scale = 0.008 }
  - veicolo:  vehicle <V> { template! = <T>, model { file = <M>, scale = 1.82 }, passenger/area, extents }
  - template: template vehicle <T> { skin/textureMask/textureLights, mass, engineForce,
              maxSpeed, wheel, area, template = <Part>/part/<Name> }
Le offset di ruote e sedili sono in SPAZIO MODELLO: metri / 1.82.
Gli extents invece sono in metri.
"""
import json
import math
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
MODEL_SCALE = 1.82


def load(car):
    return json.loads((DATA / "cars" / ("%s.json" % car)).read_text(encoding="utf-8-sig"))


def f(v):
    return ("%.4f" % float(v)).rstrip("0").rstrip(".")


def model_script(car, cfg):
    name = "CloudGX_%s" % car.upper()
    return """module Base
{
    model %s
    {
        mesh = vehicles/%s,
        shader = vehicle_multiuv,
        invertX = false,
        scale = 0.008,
    }
}
""" % (name, name)


def template_script(car, cfg):
    name = "CloudGX_%s" % car.upper()
    d = cfg["dims_real"]
    w = cfg.get("wheels") or {}
    wb = cfg["wheelbase"]
    axle_a = w.get("axle_a_y", -wb / 2.0)
    axle_b = w.get("axle_b_y", wb / 2.0)
    track = d["width"] * 0.86
    tyre_r = 0.315
    lines = []
    A = lines.append
    A("module Base")
    A("{")
    A("    template vehicle %s" % name)
    A("    {")
    A("        mechanicType = 3,")
    A("        engineRepairLevel = 6,")
    A("        playerDamageProtection = 1.1,")
    A("        engineRPMType = firebird,")
    A("        skin")
    A("        {")
    A("            texture = Vehicles/%s_shell," % name)
    A("        }")
    A("        textureMask = Vehicles/%s_mask," % name)
    A("        textureLights = Vehicles/%s_lights," % name)
    A("        textureDamage1Overlay = Vehicles/Veh_Blood_Mask,")
    A("        textureDamage2Overlay = Vehicles/Veh_Blood_Hvy,")
    A("        textureDamage1Shell = Vehicles/Veh_Damage1,")
    A("        textureDamage2Shell = Vehicles/Veh_Damage2,")
    A("        textureRust = Vehicles/Veh_Rust,")
    A("        sound")
    A("        {")
    A("            alarmLoop = VehicleAlarmA VehicleAlarmB VehicleAlarmC VehicleAlarmD VehicleAlarmE,")
    A("            engine = VehicleEngineCarLuxury,")
    A("            engineStart = VehicleEngineCarLuxury,")
    A("            engineTurnOff = VehicleEngineCarLuxury,")
    A("            horn = VehicleHornStandard,")
    A("            ignitionFail = VehicleIgnitionFailCarLuxury,")
    A("        }")
    A("        extents = %s %s %s," % (f(d["width"] / 2), f(d["height"] / 2), f(d["length"] / 2)))
    A("        mass = %d," % int(cfg["mass_pz"]))
    A("        physicsChassisShape = %s %s %s," % (f(d["width"] / 2), f(d["height"] / 2), f(d["length"] / 2)))
    A("        centerOfMassOffset = 0.0 %s 0.0," % f(d["height"] * 0.16))
    A("        engineForce = %d," % int(cfg["engine_force"]))
    A("        maxSpeed = %s," % f(cfg["max_speed_target_kmh"]))
    A("        engineLoudness = 78,")
    A("        engineQuality = 70,")
    A("        brakingForce = 90,")
    A("        stoppingMovementForce = 4.0,")
    A("        rollInfluence = 1.0,")
    A("        steeringIncrement = 0.04,")
    A("        steeringClamp = 0.3,")
    A("        suspensionStiffness = 40.0,")
    A("        suspensionCompression = 3.83,")
    A("        suspensionDamping = 2.88,")
    A("        maxSuspensionTravelCm = 10.0,")
    A("        suspensionRestLength = 0.2,")
    A("        wheelFriction = 1.4,")
    A("        frontEndHealth = 150,")
    A("        rearEndHealth = 150,")
    A("        seats = %d," % int(cfg["seats"]))
    half_track = track / 2.0 / MODEL_SCALE
    for label, y, front in (("FrontLeft", axle_b, "true"), ("FrontRight", axle_b, "true"),
                            ("RearLeft", axle_a, "false"), ("RearRight", axle_a, "false")):
            x = half_track if "Left" in label else -half_track
            A("        wheel %s" % label)
            A("        {")
            A("            front = %s," % front)
            A("            offset = %s %s %s," % (f(x), f(-(tyre_r / MODEL_SCALE) * 0.89), f(y / MODEL_SCALE)))
            A("            radius = %s," % f(tyre_r / MODEL_SCALE))
            A("            width = 0.2,")
            A("        }")
    A("        area Engine")
    A("        {")
    A("            xywh = 0.0 %s 1.0 0.4725," % f(d["length"] / 2 * 0.61))
    A("        }")
    A("        area TruckBed")
    A("        {")
    A("            xywh = 0.0 %s 1.0 0.4725," % f(-d["length"] / 2 * 0.61))
    A("        }")
    for tmpl in ("TrunkDoor", "Seat/part/SeatFrontLeft", "Seat/part/SeatFrontRight", "GloveBox",
                 "GasTank", "Battery", "Engine", "Muffler", "EngineDoor", "Heater",
                 "Windshield/part/Windshield", "Windshield/part/WindshieldRear",
                 "Window/part/WindowFrontLeft", "Window/part/WindowFrontRight",
                 "Door/part/DoorFrontLeft", "Door/part/DoorFrontRight",
                 "Tire", "Brake", "Suspension", "Radio", "Headlight"):
        A("        template = %s," % tmpl)
    A("        attachment trailer")
    A("        {")
    A("            offset = 0.0 0.0 %s," % f(-d["length"] / 2 / MODEL_SCALE))
    A("            rotate = 0.0 0.0 0.0,")
    A("            zoffset = -1.0,")
    A("        }")
    A("    }")
    A("}")
    return "\n".join(lines) + "\n"


def vehicle_script(car, cfg):
    name = "CloudGX_%s" % car.upper()
    d = cfg["dims_real"]
    wb = cfg["wheelbase"]
    w = cfg.get("wheels") or {}
    axle_a = w.get("axle_a_y", -wb / 2.0)
    axle_b = w.get("axle_b_y", wb / 2.0)
    seat_y = (axle_a + axle_b) / 2.0 + 0.15
    half_track = (d["width"] * 0.86) / 2.0 / MODEL_SCALE
    lines = []
    A = lines.append
    A("module Base")
    A("{")
    A("    vehicle %s" % name)
    A("    {")
    A("        template! = %s," % name)
    A("        model")
    A("        {")
    A("            file = %s," % name)
    A("            scale = %s," % f(MODEL_SCALE))
    A("            offset = 0.0 0.0 0.0,")
    A("        }")
    A("        template = PassengerSeat2,")
    A("        template = %sCollision," % name)
    for side, sx in (("FrontLeft", half_track), ("FrontRight", -half_track)):
        A("        passenger %s" % side)
        A("        {")
        A("            position inside")
        A("            {")
        A("                offset = %s %s 0.0," % (f(sx * 0.42), f(-d["height"] * 0.1 / MODEL_SCALE)))
        A("                rotate = 0.0 0.0 0.0,")
        A("            }")
        A("            position outside")
        A("            {")
        A("                offset = %s 0.0 0.0," % f(sx * 1.65))
        A("                rotate = 0.0 0.0 0.0,")
        A("                area = Seat%s," % side)
        A("            }")
        A("        }")
    for side, sx in (("FrontLeft", half_track), ("FrontRight", -half_track)):
        A("        area Seat%s" % side)
        A("        {")
        A("            xywh = %s %s 0.4725 0.4725," % (f(sx * 1.78), f(seat_y / MODEL_SCALE)))
        A("        }")
    A("        extents = %s %s %s," % (f(d["width"] / 2), f(d["height"] / 2), f(d["length"] / 2)))
    A("        physicsChassisShape = %s %s %s," % (f(d["width"] / 2), f(d["height"] / 2), f(d["length"] / 2)))
    A("        centerOfMassOffset = 0.0 %s 0.0," % f(d["height"] * 0.16))
    A("        shadowExtents = %s %s," % (f(d["width"] / 2), f(d["length"] / 2)))
    A("        shadowOffset = 0.0 0.0,")
    A("    }")
    A("}")
    return "\n".join(lines) + "\n"


VANILLA_BOXES = [
    ((0.0, 0.2015, -0.022), (0.9341, 0.2967, 2.1868), (0.0, 0.0, 0.0)),
    ((0.0, 0.4176, 0.1848), (0.8681, 0.1758, 0.5165), (30.0, 0.0, 0.0)),
    ((0.0, 0.3956, -0.7111), (0.8681, 0.6154, 0.1978), (63.0, 0.0, 0.0)),
    ((0.0, 0.4835, -0.243), (0.8681, 0.2747, 0.4835), (0.0, 0.0, 0.0)),
]
VANILLA_REF = (0.9341, 0.6264, 2.1868)


def collision_script(car, cfg):
    """Quattro scatole fisiche come in vanilla, scalate in proporzione alla nostra auto.
    Riferimento: template_car_luxury_collision.txt (estratto dal server)."""
    name = "CloudGX_%s" % car.upper()
    d = cfg["dims_real"]
    rx = (d["width"] / 2.0) / VANILLA_REF[0]
    ry = (d["height"] / 2.0) / VANILLA_REF[1]
    rz = (d["length"] / 2.0) / VANILLA_REF[2]
    lines = ["module Base", "{", "    template vehicle %sCollision" % name, "    {",
             "        useChassisPhysicsCollision = false,"]
    for off, ext, rot in VANILLA_BOXES:
        lines.append("        physics box")
        lines.append("        {")
        lines.append("            offset = %s %s %s," % (f(off[0] * rx), f(off[1] * ry), f(off[2] * rz)))
        lines.append("            extents = %s %s %s," % (f(ext[0] * rx), f(ext[1] * ry), f(ext[2] * rz)))
        lines.append("            rotate = %s %s %s," % (f(rot[0]), f(rot[1]), f(rot[2])))
        lines.append("        }")
    lines += ["    }", "}"]
    return "\n".join(lines) + "\n"


def mod_info(cfg_list):
    return """name=Cloud-GX Auto Show
id=CloudGXAutoShow
description=Veicoli moderni per la comunita Cloud-GX. Nessuna auto e' un modello originale TIS.
poster=poster.png
author=Cloud-GX
versionMin=42.0.0
"""


def main():
    car = sys.argv[1]
    cfg = load(car)
    outdir = Path(sys.argv[sys.argv.index("--mod-dir") + 1]) if "--mod-dir" in sys.argv else \
        ROOT / "mod" / "CloudGXAutoShow"
    scripts = outdir / "media" / "scripts"
    vehicles = scripts / "vehicles"
    vehicles.mkdir(parents=True, exist_ok=True)
    (outdir).mkdir(parents=True, exist_ok=True)

    (scripts / ("Vehicles_CloudGX_%s.txt" % car)).write_text(model_script(car, cfg), encoding="utf-8")
    (vehicles / ("cloudgx_%s_template.txt" % car)).write_text(template_script(car, cfg), encoding="utf-8")
    (vehicles / ("cloudgx_%s.txt" % car)).write_text(vehicle_script(car, cfg), encoding="utf-8")
    (vehicles / ("cloudgx_%s_collision.txt" % car)).write_text(collision_script(car, cfg), encoding="utf-8")
    info = outdir / "mod.info"
    if not info.exists():
        info.write_text(mod_info([cfg]), encoding="utf-8")

    produced = [scripts / ("Vehicles_CloudGX_%s.txt" % car),
                vehicles / ("cloudgx_%s_template.txt" % car),
                vehicles / ("cloudgx_%s.txt" % car),
                vehicles / ("cloudgx_%s_collision.txt" % car),
                info]
    ok = True
    for p in produced:
        txt = p.read_text(encoding="utf-8")
        bal = txt.count("{") - txt.count("}")
        lines = len(txt.splitlines())
        status = "OK " if bal == 0 and lines > 3 else "FAIL"
        if status == "FAIL":
            ok = False
        print("%s %-42s %3d righe  graffe %+d" % (status, p.name, lines, bal))
    print("ESITO", "PASS" if ok else "FAIL")
    sys.exit(0 if ok else 1)


main()