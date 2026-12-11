---
title: Engine Version Support
version: "2026-12-11"
description: Versioni engine supportate dalla pipeline mind-game-skills. Verificate su engine reali. Aggiornare ad ogni major release engine.
---

# Engine Version Support

## Baseline Attuale (verificato 2026-12-11)

| Engine | Versione Baseline | Stato | Prossimo Check |
|--------|-------------------|-------|----------------|
| Godot | 4.3.0 | ✅ Verificato | 2027-03-11 |
| Unity | 2022.3.30f1 LTS | ✅ Verificato | 2027-03-11 |
| Unity | 6000.0.15f1 | 🔄 Beta | 2027-01-11 |
| Unreal | 5.4.4 | ✅ Verificato | 2027-03-11 |
| Unreal | 5.5.0 | 🔄 Preview | 2027-01-11 |
| Ebitengine | latest (v2026.1) | ✅ Verificato | 2027-03-11 |
| Phaser | 3.80.1 | ✅ Verificato | 2027-03-11 |
| three.js | r160+ | ✅ Verificato | 2027-03-11 |
| Bevy | 0.14.0 | ✅ Verificato | 2027-03-11 |

## Compatibility Matrix

| Skill | Godot 4.3 | Godot 4.4 | Unity 2022.3 | Unity 6 | Unreal 5.4 | Unreal 5.5 |
|-------|-----------|-----------|--------------|---------|------------|------------|
| godot-gdscript-2d | ✅ | ✅ | — | — | — | — |
| godot-gdscript-3d | ✅ | ✅ | — | — | — | — |
| godot-gdscript-signals | ✅ | ✅ | — | — | — | — |
| unity-csharp-2d | — | — | ✅ | ✅ | — | — |
| unity-csharp-3d | — | — | ✅ | ✅ | — | — |
| unity-ecs-dots | — | — | ✅ | ✅ | — | — |
| unreal-cpp-gas | — | — | — | — | ✅ | ✅ |
| unreal-blueprints | — | — | ✅ | ✅ | ✅ | ✅ |

## Version Notes

**Ultimo aggiornamento: 2026-12-11**

- Godot 4.4: `area_mask` default a 0 dal 4.4; `RenderingServer.canvas_item_add_texture_rect` signature cambiata
- Unity 6: `GraphicsSettings.defaultRenderingPipeline` deprecato; usare `GraphicsSettings.currentRenderPipeline`
- Unreal 5.5: `EnhancedInput` ora default; `InputComponent` legacy deprecato
- Ebitengine: `DrawImageOptions` aggiunto `ColorM` field

## Regole di Supporto

1. **Baseline = LTS corrente** per ogni engine
2. **Preview/Beta** = 🔄, non usare in produzione senza test
3. **Deprecato** = ❌, migrare entro 6 mesi
3. **Aggiornamento** = ad ogni major release engine, o ogni 90 giorni

## Come Verificare

```bash
# Godot
godot --version

# Unity
/Applications/Unity/Hub/Editor/2022.3.30f1/Unity.app/Contents/MacOS/Unity -batchmode -logFile - -version

# Unreal
./Engine/Binaries/Linux/UnrealEditor -version

# Ebitengine
go list -m github.com/hajimehoshi/ebiten/v2
```