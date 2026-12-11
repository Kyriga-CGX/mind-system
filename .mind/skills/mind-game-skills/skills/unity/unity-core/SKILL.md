---
name: unity-core
description: >
  Unity 6/2022 LTS C# core: project setup, GameObjects, Components, Prefabs, ScriptableObjects, Assembly Definitions, Addressables.
  Use when the user mentions Unity, C#, "GameObject", "Component", "Prefab", "ScriptableObject", "Assembly Definition", "Addressables", "URP", "HDRP".
  Not for 2D-specific (use unity-2d), 3D-specific (use unity-3d), DOTS/ECS (use unity-ecs-dots).
---
# Unity Core (C#)

> **Outcome**: Project structure, GameObject/Component patterns, Prefabs, ScriptableObjects, Assembly Definitions, Addressables setup.
> **Target**: Unity 2022.3 LTS / Unity 6 (C#)

## When to Use

| Scenario | Use This | Instead Use |
|----------|----------|-------------|
| "Unity project setup", "C# script", "GameObject", "Prefab" | ✅ This | — |
| 2D sprites, Tilemap, 2D physics | — | `unity-2d` |
| 3D HDRP/URP, Camera, Lighting | — | `unity-3d` |
| DOTS/ECS, Burst, Jobs | — | `unity-ecs-dots` |

## Workflow

1. **Inspect** project:
   - `ProjectSettings/ProjectVersion.txt` per versione Unity
   - `Packages/manifest.json` per URP/HDRP, Input System, TextMeshPro
   - `ProjectSettings/ProjectSettings.asset` per Scripting Backend, API Compatibility

2. **Setup** structure:
   ```
   Assets/
   ├── Scripts/ (Assembly Definitions per module)
   ├── Prefabs/
   ├── ScriptableObjects/
   ├── Addressables/
   └── Scenes/
   ```
   - `asmdef` per `Game.Core`, `Game.Gameplay`, `Game.UI`, `Game.Data`
   - `ScriptableObject` per data-driven design (es. `WeaponData`, `EnemyData`)

3. **Implement** core patterns:
   - **MonoBehaviour**: `MonoBehaviour` + `[SerializeField]` + `Awake`/`Start`/`Update`
   - **ScriptableObject**: `CreateAssetMenu` + `ScriptableObject` + data-only
   - **Prefab**: `GameObject` + components + `PrefabUtility.SaveAsPrefabAsset`
   - **Addressables**: `AddressableAssetSettings` + `AddressableAssetGroup` + `BuildPlayerContent`
   - **Input System**: `InputActionAsset` + `PlayerInput` + `InputAction.CallbackContext`

4. **Verify**:
   - [ ] Zero compile errors
   - [ ] Assembly Definitions no cyclic deps
   - [ ] Addressables build senza errori
   - [ ] Input System actions mappate correttamente

## Gotchas

- **Symptom**: `MissingReferenceException` su Prefab → **Cause**: `PrefabUtility.LoadPrefabContents` vs `Instantiate` → **Fix**: Usa `PrefabUtility.InstantiatePrefab`
- **Symptom**: `Assembly Definition` cyclic dependency → **Cause**: `asmdef` references each other → **Fix**: `Assembly Definition References` o `Optional` dependency
- **Symptom**: Addressables non caricano in build → **Cause**: `BuildPlayerContent` non eseguito → **Fix**: `AddressableAssetSettings.BuildPlayerContent()`
- **Symptom**: Input System non rileva input → **Cause**: `PlayerInput` non ha `InputActionAsset` assegnato → **Fix**: `GetComponent<PlayerInput>().actions = actionAsset`

## Version Notes

Last verified 2026-12-11.

- Unity 2022.3 LTS: `Input System` 1.7.0, `TextMeshPro` 3.0.6
- Unity 6: `GraphicsSettings.defaultRenderingPipeline` deprecato; `URP` 16+, `HDRP` 16+

## Checklist

- [ ] Description triggers on "Unity", "C#", "GameObject", "Prefab", "ScriptableObject"
- [ ] "Not for" names unity-2d, unity-3d, unity-ecs-dots
- [ ] Workflow inspects ProjectSettings + Packages first
- [ ] Examples use asmdef, ScriptableObject, Addressables, Input System
- [ ] Ends with agent-run checklist