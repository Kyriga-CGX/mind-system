---
name: router
description: >
  Game development router: detects engine (Godot/Unity/Unreal/Ebitengine/Web/Other),
  dimension (2D/3D/VR/AR), genre (platformer/RPG/shooter/roguelike/card/simulation),
  and loads the right 2-3 skills (engine + genre + discipline).
  Not for non-game projects (use general router).
---
# Game Router

Router per skill di sviluppo videogiochi. Analizza il prompt e il contesto del progetto per caricare le skill giuste.

## Trigger

| Parola chiave | Skill principale | Skill secondarie |
|--------------|------------------|------------------|
| "platformer", "Mario", "2D platform" | genre-platformer | engine-core + discipline-physics |
| "RPG", "stats", "inventory", "quest" | genre-rpg | engine-core + discipline-ai |
| "shooter", "FPS", "gunplay", "recoil" | genre-shooter | engine-core + discipline-animation |
| "roguelike", "permadeath", "run", "meta-progression" | genre-roguelike | engine-core + discipline-procedural |
| "survival", "hunger", "crafting", "base building" | genre-survival | engine-core + discipline-procedural |
| "card game", "deck building", "mana" | genre-card | engine-core + discipline-ai |
| "rhythm", "beat", "timing" | genre-rhythm | engine-core + discipline-audio |
| "horror", "sanity", "limited resources" | genre-horror | engine-core + discipline-ai |

## Logica di Routing

```python
def route(prompt, project_context):
    # 1. Engine dal progetto (package.json, project.godot, .uproject, go.mod)
    engine = detect_engine(project_context)
    
    # 2. Dimensione dal prompt
    dimension = detect_dimension(prompt)  # 2D/3D/VR/AR
    
    # 3. Genere dal prompt
    genre = detect_genre(prompt)
    
    # 4. Discipline necessarie
    disciplines = infer_disciplines(prompt, genre)
    
    # 5. Skill set
    skills = [
        f"{engine}-core",
        f"genre-{genre}",
        *[f"discipline-{d}" for d in disciplines]
    ]
    
    # 6. Verifica versione engine
    validate_engine_version(engine, project_context)
    
    return skills
```

## Engine Detection

| File indicatore | Engine |
|----------------|--------|
| `project.godot`, `*.gd` | Godot |
| `.uproject`, `*.cs`, `*.uasset` | Unreal |
| `package.json` + `@unity` / `Unity` | Unity |
| `go.mod` + `ebiten` | Ebitengine |
| `package.json` + `phaser`/`pixi`/`three` | Web engines |
| `Cargo.toml` + `bevy` | Bevy |

## Engine Version Pinning

Vedi `references/VERSION-SUPPORT.md` per versioni baseline per engine.

## Skill Output

Restituisce array di nomi skill da caricare. Esempio:
```
["godot-core", "genre-platformer", "discipline-physics", "discipline-animation"]
```

## Gotchas

- **Symptom**: Router loads wrong engine skill → **Cause**: Project has both `project.godot` and `package.json` (Unity+Godot hybrid) → **Fix**: Priority order in `detect_engine`: explicit prompt > project files > default
- **Symptom**: Missing genre skill → **Cause**: Prompt uses synonym not in keyword list (e.g., "metroidvania" instead of "platformer") → **Fix**: Expand keyword list in `INTENT_KEYWORDS`
- **Symptom**: Too many skills loaded → **Cause**: Prompt mentions multiple genres → **Fix**: Priority system in router, max 3 skills (engine + genre + discipline)

## Version Notes

Last verified 2026-12-11.

- Added support for Ebitengine, Bevy, Web engines
- Engine version pinning via VERSION-SUPPORT.md