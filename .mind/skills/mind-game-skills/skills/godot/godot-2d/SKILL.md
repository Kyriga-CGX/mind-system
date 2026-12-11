---
name: godot-2d
description: >
  Godot 4 2D: CharacterBody2D platformer, TileMap collision, Camera2D follow, AnimationPlayer, signals.
  Use when the user mentions "2D", "platformer", "Mario", "tilemap", "CharacterBody2D", "jump", "coyote time", "wall jump".
  Not for top-down (use godot-2d-topdown) or 3D (use godot-3d).
---
# Godot 2D (GDScript)

> **Outcome**: 2D platformer con movement, collision, camera, animation, enemy AI base.
> **Target**: Godot 4.3+ (GDScript)

## When to Use

| Scenario | Use This | Instead Use |
|----------|----------|-------------|
| "2D platformer", "Mario-like", "side-scroller" | ✅ This | — |
| Top-down, Zelda-like, RPG 2D | — | `godot-2d-topdown` |
| 3D, first-person, Camera3D | — | `godot-3d` |

## Workflow

1. **Inspect** project:
   - `ProjectSettings/2d/physics/cell_size` per TileMap
   - `InputMap` per "move_left", "move_right", "jump", "dash"
   - `ProjectSettings/rendering/2d/canvas_items/default_texture_filter` = Nearest per pixel art

2. **Implement** core:
   - **Player**: `CharacterBody2D` + `CollisionShape2D` + `AnimatedSprite2D` + `Camera2D`
   - **Movement**: `velocity.x = direction * speed` + `velocity.y += gravity * delta`
   - **Coyote time**: Timer 0.15s dopo `is_on_floor()` false
   - **Wall jump**: `is_on_wall()` + `velocity.x = -wall_direction * jump_force`
   - **TileMap**: `TileMap` + `TileSet` + `physics_layer` + `navigation_layer`

3. **Verify**:
   - [ ] Player moves smooth 60fps
   - [ ] Coyote time 0.15s funziona
   - [ ] Wall jump solo se `is_on_wall()`
   - [ ] Camera follow smooth (lerp 0.1)

## Gotchas

- **Symptom**: Player sticks to walls → **Cause**: `wall_jump` senza cooldown → **Fix**: Timer 0.2s
- **Symptom**: Camera jitter → **Cause**: `Camera2D` smoothing su pixel non interi → **Fix**: `round()` position
- **Symptom**: TileMap collision mancante → **Cause**: `physics_layer` non settato → **Fix**: `TileSet` → `Physics Layer` = 1

## Version Notes

Last verified 2026-12-11.

- Godot 4.3: `CharacterBody2D` `move_and_slide()` non richiede più `velocity` param
- Godot 4.4: `TileMap` → `TileMapLayer` deprecazione parziale

## Checklist

- [ ] Description triggers on "2D", "platformer", "tilemap", "CharacterBody2D"
- [ ] "Not for" names godot-2d-topdown, godot-3d
- [ ] Workflow inspects ProjectSettings first
- [ ] Examples use CharacterBody2D, TileMap, Camera2D
- [ ] Ends with agent-run checklist