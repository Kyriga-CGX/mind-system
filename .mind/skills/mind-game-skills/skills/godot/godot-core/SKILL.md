---
name: godot-core
description: >
  Godot 4 GDScript core: project setup, scene tree, nodes, signals, input, resources.
  Use when the user mentions Godot, GDScript, "project setup", "scene", "node", "signal", "input map", "resource".
  Not for 2D-specific (use godot-2d), 3D-specific (use godot-3d), or C# (use godot-csharp).
---
# Godot Core (GDScript)

> **Outcome**: Project structure, scene tree management, node communication, input handling, resource loading.
> **Target**: Godot 4.3+ (GDScript)

## When to Use

| Scenario | Use This | Instead Use |
|----------|----------|-------------|
| "Godot project setup", "GDScript basics", "scene tree" | ✅ This | — |
| 2D platformer, tilemap, CharacterBody2D | — | `godot-2d` |
| 3D first-person, Camera3D, CharacterBody3D | — | `godot-3d` |
| C# / .NET in Godot | — | `godot-csharp` |
| Engine-neutral patterns (signals, DI) | ✅ This | — |

## Workflow

1. **Inspect** project state:
   - Check `project.godot` for `config/name`, `config/icon`, `rendering/renderer`
   - Verify `.gd` files use `class_name` for autoload
   - Check `project.godot` autoload list for singletons

2. **Setup** project structure:
   ```
   scenes/
   scripts/
   resources/
   autoload/
   ```
   - `project.godot` → `autoload = { "GameManager": "res://autoload/game_manager.gd" }`
   - `ProjectSettings.autoload` per singletons

3. **Implement** core patterns:
   - **Signals**: `signal name(param: Type)` + `emit_signal("name", value)` + `connect()`
   - **Resources**: `class_name MyResource extends Resource` + `@export var data: Array`
   - **Input**: `InputMap.action_add_event("move_left", InputEventKey.new().set_key(KEY_A))`
   - **Scene tree**: `get_tree().change_scene_to_file("res://scenes/main.tscn")`

3. **Verify** with checklist:
   - [ ] Project runs without errors
   - [ ] Signals connect/disconnect correctly
   - [ ] Resources load without cyclic dependencies
   - [ ] Input map matches design doc

## Gotchas

- **Symptom**: `Cannot find signal 'xyz'` → **Cause**: Signal name typo or not declared → **Fix**: Check `signal` declaration exact spelling
- **Symptom**: `Cyclic dependency` on load → **Cause**: Two scripts `class_name` referencing each other → **Fix**: Use `@tool` + `Resource` or move shared to third script
- **Symptom**: `InputMap` not working in exported build → **Cause**: `ProjectSettings.input_map` not saved → **Fix**: `ProjectSettings.save()` after `InputMap` changes
- **Symptom**: `Resource` not found at runtime → **Cause**: `preload()` vs `load()` mismatch → **Fix**: Use `load()` for dynamic paths, `preload()` for constants

## Version Notes

Last verified 2026-12-11.

- Godot 4.3: `@tool` annotation per script editor plugins; `Resource` subclassing migliorata
- Godot 4.4: `Signal` type hint opzionale; `Callable` binding migliorato

## Gotchas

- **Symptom**: `Cannot find signal 'xyz'` → **Cause**: Signal name typo or not declared → **Fix**: Check `signal` declaration exact spelling
- **Symptom**: `Cyclic dependency` on load → **Cause**: Two scripts `class_name` referencing each other → **Fix**: Use `@tool` + `Resource` or move shared to third script
- **Symptom**: `InputMap` not working in exported build → **Cause**: `ProjectSettings.input_map` not saved → **Fix**: `ProjectSettings.save()` after `InputMap` changes
- **Symptom**: `Resource` not found at runtime → **Cause**: `preload()` vs `load()` mismatch → **Fix**: Use `load()` for dynamic paths, `preload()` for constants

## References

- [Godot 4.3 GDScript docs](https://docs.godotengine.org/en/4.3/tutorials/scripting/gdscript/)
- [Godot Signals docs](https://docs.godotengine.org/en/4.3/tutorials/scripting/signals.html)
- [Godot Resource docs](https://docs.godotengine.org/en/4.3/tutorials/resources/index.html)

## Checklist (agent runs before handing off)

- [ ] Description triggers on "Godot", "GDScript", "project setup", "scene", "signal"
- [ ] "Not for" names godot-2d, godot-3d, godot-csharp
- [ ] Workflow inspects `project.godot` first
- [ ] Examples use `class_name`, `signal`, `@export`, `@tool`
- [ ] Ends with agent-run checklist