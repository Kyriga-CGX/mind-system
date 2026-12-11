---
name: godot-3d
description: >
  Godot 4 3D: CharacterBody3D first-person/third-person, Camera3D, lighting, NavigationServer, GPU particles.
  Use when the user mentions "3D", "first-person", "third-person", "open world", "CharacterBody3D", "Camera3D", "lighting", "NavigationServer".
  Not for 2D (use godot-2d) or 2.5D (use godot-2d with billboard).
---
# Godot 3D (GDScript)

> **Outcome**: 3D character controller, camera, lighting, navigation, GPU particles.
> **Target**: Godot 4.3+ (GDScript)

## When to Use

| Scenario | Use This | Instead Use |
|----------|----------|-------------|
| "3D first-person", "FPS", "third-person", "open world" | ✅ This | — |
| 2D, platformer, side-scroller | — | `godot-2d` |
| 2.5D con billboard sprites | — | `godot-2d` |

## Workflow

1. **Inspect** project:
   - `ProjectSettings/rendering/renderer/rendering_method` = Forward+ o Mobile
   - `ProjectSettings/rendering/environment/defaults/default_env` per skybox
   - `ProjectSettings/physics/3d/physics_tick_rate` = 60

2. **Implement** core:
   - **Player**: `CharacterBody3D` + `CollisionShape3D` (Capsule) + `Camera3D` + `SpringArm3D`
   - **Movement**: `velocity = direction * speed` + `velocity.y += gravity * delta` + `move_and_slide()`
   - **Camera**: `SpringArm3D` + `Camera3D` + `spring_length` + `margin`
   - **Lighting**: `DirectionalLight3D` + `Environment` (skybox, fog, SSAO)
   - **Navigation**: `NavigationServer3D` + `NavigationRegion3D` + `NavigationAgent3D`

3. **Verify**:
   - [ ] 60fps su target hardware
   - [ ] Camera no clipping through walls
   - [ ] Navigation pathfinding funziona
   - [ ] Lighting bake/real-time corretto

## Gotchas

- **Symptom**: Camera clips through walls → **Cause**: `SpringArm3D` `margin` troppo basso → **Fix**: `margin = 0.5`
- **Symptom**: Character slides on slopes → **Cause**: `floor_snap_length` non settato → **Fix**: `floor_snap_length = 0.1`
- **Symptom**: Navigation path empty → **Cause**: `NavigationRegion3D` `cell_size` mismatch → **Fix**: Match `cell_size` tra region e agent

## Version Notes

Last verified 2026-12-11.

- Godot 4.3: `NavigationServer3D` API stabile; `GPUParticles3D` `collision` property
- Godot 4.4: `CharacterBody3D` `move_and_slide()` signature cambiata

## Checklist

- [ ] Description triggers on "3D", "first-person", "CharacterBody3D", "Camera3D"
- [ ] "Not for" names godot-2d
- [ ] Workflow inspects ProjectSettings rendering/physics
- [ ] Examples use CharacterBody3D, Camera3D, NavigationServer3D
- [ ] Ends with agent-run checklist