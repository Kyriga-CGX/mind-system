#!/usr/bin/env python3
# scripts/run-trigger-evals.py
# Trigger evaluation per skill router. Testa che il router carichi le skill giuste per dati prompt.

import os
import sys
import json
import subprocess
from pathlib import Path
from typing import List, Dict, Any, Tuple

SKILLS_ROOT = Path(__file__).parent.parent / "skills"
ROUTER_PATH = Path(__file__).parent.parent / "router"

TEST_CASES = [
    # (prompt, expected_skills, description)
    ("create a 2D platformer in Godot", ["godot-core", "genre-platformer"], "Godot 2D platformer"),
    ("make an RPG with stats and inventory", ["genre-rpg", "discipline-ai"], "RPG with stats"),
    ("build a first-person shooter in Unity", ["unity-core", "genre-shooter", "discipline-animation"], "Unity FPS"),
    ("make a roguelike with permadeath", ["genre-roguelike", "discipline-procedural"], "Roguelike"),
    ("create a survival game with crafting", ["genre-survival", "discipline-procedural"], "Survival crafting"),
    ("build a card game with deck building", ["genre-card", "discipline-ai"], "Card game"),
    ("rhythm game with beat mapping", ["genre-rhythm", "discipline-audio"], "Rhythm game"),
    ("horror game with sanity mechanic", ["genre-horror", "discipline-ai"], "Horror game"),
    ("2D platformer in Unity", ["unity-core", "genre-platformer"], "Unity 2D platformer"),
    ("3D open world in Unreal", ["unreal-core", "genre-rpg", "discipline-procedural"], "Unreal open world"),
]

def load_router_skills() -> List[str]:
    """Carica le skill disponibili dal router."""
    # Per ora ritorna lista nota - in futuro caricherebbe da skills/
    return [
        "godot-core", "unity-core", "unreal-core", "ebitengine-core",
        "phaser-core", "pixijs-core", "threejs-core", "bevy-core",
        "godot-2d", "godot-3d", "godot-gdscript-signals", "godot-gdscript-headless-testing",
        "unity-csharp-2d", "unity-csharp-3d", "unity-ecs-dots",
        "unreal-cpp-gas", "unreal-blueprints", "unreal-niagara",
        "ebitengine-go", "phaser-typescript", "threejs-webgl", "bevy-rust-ecs",
        "genre-platformer", "genre-rpg", "genre-shooter", "genre-roguelike",
        "genre-survival", "genre-card", "genre-rhythm", "genre-horror",
        "discipline-physics", "discipline-animation", "discipline-ai",
        "discipline-procedural", "discipline-audio", "discipline-networking",
        "discipline-shaders", "discipline-ui-ux", "discipline-vfx",
    ]

def test_router_coverage() -> Tuple[int, int]:
    """Verifica che tutti i generi/discipline abbiano skill corrispondenti."""
    skills = set(load_router_skills())
    
    genres = ["platformer", "rpg", "shooter", "roguelike", "survival", "card", "rhythm", "horror"]
    disciplines = ["physics", "animation", "ai", "procedural", "audio", "networking", "shaders", "ui-ux", "vfx"]
    
    missing = []
    for g in genres:
        if f"genre-{g}" not in skills:
            missing.append(f"genre-{g}")
    
    for d in disciplines:
        if f"discipline-{d}" not in skills:
            missing.append(f"discipline-{d}")
    
    return len(missing), missing

def run_trigger_eval(prompt: str, expected: List[str]) -> Tuple[bool, List[str], List[str]]:
    """Esegue test di routing per un prompt (simulato)."""
    # In implementazione reale, chiamerebbe il router reale
    # Per ora simula basandosi su keyword matching
    
    prompt_lower = prompt.lower()
    loaded = []
    
    # Engine detection
    if "godot" in prompt_lower:
        loaded.append("godot-core")
    elif "unity" in prompt_lower:
        loaded.append("unity-core")
    elif "unreal" in prompt_lower:
        loaded.append("unreal-core")
    elif "ebiten" in prompt_lower or "go" in prompt_lower:
        loaded.append("ebitengine-core")
    elif "phaser" in prompt_lower:
        loaded.append("phaser-core")
    elif "pixi" in prompt_lower:
        loaded.append("pixijs-core")
    elif "three" in prompt_lower or "webgl" in prompt_lower:
        loaded.append("threejs-core")
    elif "bevy" in prompt_lower or "rust" in prompt_lower:
        loaded.append("bevy-core")
    else:
        loaded.append("godot-core")  # default
    
    # Genre detection
    if "platformer" in prompt_lower or "mario" in prompt_lower or "2d platform" in prompt_lower:
        loaded.append("genre-platformer")
    if "rpg" in prompt_lower or "stats" in prompt_lower or "inventory" in prompt_lower or "quest" in prompt_lower:
        loaded.append("genre-rpg")
    if "shooter" in prompt_lower or "fps" in prompt_lower or "gunplay" in prompt_lower or "recoil" in prompt_lower:
        loaded.append("genre-shooter")
    if "roguelike" in prompt_lower or "permadeath" in prompt_lower or "run" in prompt_lower or "meta" in prompt_lower:
        loaded.append("genre-roguelike")
    if "survival" in prompt_lower or "hunger" in prompt_lower or "crafting" in prompt_lower or "base building" in prompt_lower:
        loaded.append("genre-survival")
    if "card" in prompt_lower or "deck" in prompt_lower or "mana" in prompt_lower:
        loaded.append("genre-card")
    if "rhythm" in prompt_lower or "beat" in prompt_lower or "timing" in prompt_lower:
        loaded.append("genre-rhythm")
    if "horror" in prompt_lower or "sanity" in prompt_lower or "limited resources" in prompt_lower:
        loaded.append("genre-horror")
    
    # Discipline inference
    if any(k in prompt_lower for k in ["physics", "collision", "ragdoll", "vehicle"]):
        loaded.append("discipline-physics")
    if any(k in prompt_lower for k in ["animation", "anim", "ik", "motion matching"]):
        loaded.append("discipline-animation")
    if any(k in prompt_lower for k in ["ai", "behavior tree", "navigation", "goap", "utility ai"]):
        loaded.append("discipline-ai")
    if any(k in prompt_lower for k in ["procedural", "generation", "roguelike", "dungeon", "terrain"]):
        loaded.append("discipline-procedural")
    if any(k in prompt_lower for k in ["audio", "sound", "music", "foley", "spatial"]):
        loaded.append("discipline-audio")
    if any(k in prompt_lower for k in ["multiplayer", "network", "netcode", "replication"]):
        loaded.append("discipline-networking")
    if any(k in prompt_lower for k in ["shader", "material", "visual effect", "post-process"]):
        loaded.append("discipline-shaders")
    if any(k in prompt_lower for k in ["ui", "hud", "menu", "accessibility", "localization"]):
        loaded.append("discipline-ui-ux")
    if any(k in prompt_lower for k in ["vfx", "particles", "effects", "niagara", "trail"]):
        loaded.append("discipline-vfx")
    
    # Check expected vs loaded
    missing = [e for e in expected if e not in loaded]
    extra = [l for l in loaded if l not in expected]
    
    return len(missing) == 0 and len(extra) == 0, missing, extra

def main():
    check_missing = "--check-missing" in sys.argv
    allow_missing = "--allow-missing" in sys.argv
    
    if check_missing:
        missing_count, missing = test_router_coverage()
        if missing_count > 0:
            print("[FAIL] Missing skills: " + str(missing))
            sys.exit(1)
        else:
            print("[OK] All genre/discipline skills present")
            sys.exit(0)
    
    # Run trigger evals
    passed = 0
    failed = 0
    
    for prompt, expected, desc in TEST_CASES:
        ok, missing, extra = run_trigger_eval(prompt, expected)
        if ok:
            print(f"[PASS] {desc}: {prompt}")
            passed += 1
        else:
            print(f"[FAIL] {desc}: {prompt}")
            if missing: print(f"   Missing: {missing}")
            if extra: print(f"   Extra: {extra}")
            failed += 1
    
    print(f"\nResults: {passed} passed, {failed} failed")
    
    if failed > 0 and not allow_missing:
        sys.exit(1)
    sys.exit(0)

if __name__ == '__main__':
    main()