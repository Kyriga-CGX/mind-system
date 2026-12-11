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
| "three.js", "three", "webgl", "browser 3D" | three-3d | discipline-physics (optional) |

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
| `package.json` + `phaser`/`pixi`/`three` | Web engines (`three` → `three-3d`) |
| `Cargo.toml` + `bevy` | Bevy |

## Stage piccoli per un gioco 3D

Non aprire brainstorming + planning + implementation come blocchi unici. La rotta `gioco`
usa questi stage, ognuno con un criterio misurabile:

| Stage | Criterio | Gate |
|---|---|---|
| `game-boot` | scena avviata, frame > 0, zero errori bloccanti | playable |
| `game-movement` | input WASD simulato, delta posizione > soglia | playable |
| `game-camera` | camera coerente col player | playable |
| `game-interaction` | un'interazione base osservabile | playable |
| `game-loop` | obiettivo e condizione di fine | playable |
| `game-polish` | frame time e log puliti | playable |

**Un solo builder** possiede il codice finché `game-movement` e `game-camera` non passano.
Gli altri agenti possono verificare o criticare, ma non modificano gli stessi sistemi in parallelo.

Se engine o genere non sono specificati, si sceglie il percorso più semplice e lo si dichiara:
Three.js nel browser per il 3D, invece di aprire dieci possibilità.

## Playable Gate

Il gate non guarda uno screenshot: avvia il progetto, simula l'input, misura lo spostamento
e salva tre PNG prima/durante/dopo. `PASS`, `FAIL` e `BLOCKED` sono distinti; `BLOCKED` non
è mai successo.

```bash
npx tsx scripts/run-playable-gate.ts --engine three --project <dir>
```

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