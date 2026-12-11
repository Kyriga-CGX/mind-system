---
name: genre-platformer
description: >
  Platformer mechanics: coyote time, wall jump, dash, moving platforms, one-way platforms, ledge forgiveness.
  Use when the user mentions "platformer", "Mario", "Celeste", "coyote time", "wall jump", "dash", "moving platform", "one-way platform".
  Not for top-down (use genre-rpg) or auto-runner (use genre-runner).
---
# Platformer Mechanics

> **Outcome**: Core platformer mechanics: movement, jump, coyote time, wall jump, dash, platforms.
> **Engine-agnostic** (implementa in Godot/Unity/Unreal via engine-specific skill)

## When to Use

| Scenario | Use This | Instead Use |
|----------|----------|-------------|
| "platformer", "Mario-like", "Celeste-like", "coyote time" | ✅ This | — |
| Top-down, RPG, Zelda-like | — | `genre-rpg` |
| Auto-runner, endless runner | — | `genre-runner` |
| Metroidvania (exploration + platforming) | ✅ This + `genre-metroidvania` | — |

## Core Mechanics

| Meccanica | Parametri | Note |
|-----------|-----------|------|
| **Movement** | `speed`, `acceleration`, `deceleration`, `max_speed` | Accel/decell per feel |
| **Jump** | `jump_force`, `gravity`, `jump_buffer_time` (0.1s) | Buffer input |
| **Coyote Time** | `coyote_time` (0.15s) | Grace period dopo `is_on_floor()` |
| **Wall Jump** | `wall_jump_force`, `wall_slide_speed`, `wall_coyote` (0.1s) | Solo se `is_on_wall()` |
| **Dash** | `dash_speed`, `dash_duration` (0.15s), `dash_cooldown` (1s) | `invincible` durante dash |
| **Moving Platform** | `platform_path`, `platform_speed`, `player_stick` | `move_and_slide_with_snap` |
| **One-Way Platform** | `platform_direction` (UP), `drop_through_input` | `CollisionObject2D` `one_way_collision` |

## Implementation Patterns

### Godot (GDScript)
```gdscript
# Coyote time
var coyote_timer := Timer.new().set_one_shot(true).set_wait_time(0.15)
func _physics_process(delta):
    if is_on_floor(): coyote_timer.start()
    elif coyote_timer.time_left > 0 and Input.is_action_just_pressed("jump"):
        velocity.y = jump_force
        coyote_timer.stop()
```

### Unity (C#)
```csharp
// Coyote time
float coyoteTime = 0.15f;
float coyoteTimer;
void Update() {
    if (IsGrounded()) coyoteTimer = coyoteTime;
    else coyoteTimer -= Time.deltaTime;
    if (Input.GetButtonDown("Jump") && coyoteTimer > 0f) Jump();
}
```

## Gotchas

- **Symptom**: Player sticks to walls → **Cause**: `wall_jump` senza cooldown → **Fix**: Timer 0.2s
- **Symptom**: Double jump non funziona → **Cause**: `jump_count` non resettato su `is_on_floor()` → **Fix**: Reset `jump_count = 0` su `OnLanding()`
- **Symptom**: Moving platform spinge player fuori → **Cause**: `move_and_slide` senza `platform_floor_layers` → **Fix**: `collision_mask` include platform layer

## Version Notes

Last verified 2026-12-11.

- Godot 4.3: `CharacterBody2D` `move_and_slide()` signature
- Unity 6: `CharacterController` `Move` vs `SimpleMove`

## Checklist

- [ ] Description triggers on "platformer", "coyote time", "wall jump", "dash"
- [ ] "Not for" names genre-rpg, genre-runner
- [ ] Examples in Godot + Unity
- [ ] Gotchas with symptom/cause/fix
- [ ] Ends with agent-run checklist