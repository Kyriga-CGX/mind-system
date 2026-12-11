---
name: discipline-physics
description: >
  Physics discipline: RigidBody, CharacterBody, collision detection, joints, ragdoll, vehicle physics.
  Use when the user mentions "physics", "collision", "rigidbody", "characterbody", "ragdoll", "vehicle", "joint", "force", "impulse".
  Not for collision-only logic (use discipline-collision) or pure math (use math-physics).
---
# Physics Discipline

> **Outcome**: Physics systems: rigid bodies, character controllers, collision, joints, ragdoll, vehicles.
> **Engine-agnostic** (implementa via engine-specific skill)

## When to Use

| Scenario | Use This | Instead Use |
|----------|----------|-------------|
| "physics", "rigidbody", "collision", "force", "impulse" | ✅ This | — |
| Collision detection only (trigger, overlap) | — | `discipline-collision` |
| Pure math (vectors, quaternions, interpolation) | — | `math-physics` |
| Ragdoll, vehicle, joint systems | ✅ This | — |

## Core Concepts

| Concetto | Godot | Unity | Unreal |
|----------|-------|-------|--------|
| **Rigid Body** | `RigidBody2D/3D` | `Rigidbody` / `Rigidbody2D` | `UPrimitiveComponent` + `Simulate Physics` |
| **Character Controller** | `CharacterBody2D/3D` | `CharacterController` / `Rigidbody` | `CharacterMovementComponent` |
| **Collision Detection** | `Area2D/3D` + `CollisionShape` | `Collider` + `Rigidbody` | `CollisionComponent` + `Overlap` |
| **Joints** | `PinJoint2D/3D`, `SliderJoint` | `ConfigurableJoint`, `HingeJoint` | `PhysicsConstraintComponent` |
| **Ragdoll** | `Ragdoll` (helper) | `Ragdoll` (Wizard) | `PhysicsAsset` + `AnimInstance` |
| **Vehicle** | `VehicleBody3D` + `VehicleWheel3D` | `WheelCollider` + `Rigidbody` | `ChaosVehicle` / `WheeledVehicle` |

## Implementation Patterns

### Character Controller (Godot)
```gdscript
extends CharacterBody3D
@export var speed := 5.0
@export var jump_force := 8.0
@export var gravity := ProjectSettings.get_setting("physics/3d/default_gravity")

func _physics_process(delta):
    var input_dir := Input.get_vector("move_left", "move_right", "move_forward", "move_back")
    velocity.x = input_dir.x * speed
    velocity.z = input_dir.y * speed
    if not is_on_floor():
        velocity.y += gravity * delta
    else:
        velocity.y = 0
    if Input.is_action_just_pressed("jump") and is_on_floor():
        velocity.y = jump_force
    move_and_slide()
```

### Vehicle (Unity)
```csharp
public class VehicleController : MonoBehaviour {
    public WheelCollider[] wheels;
    public float motorForce = 1500f;
    public float brakeForce = 3000f;
    public float maxSteerAngle = 30f;

    void FixedUpdate() {
        float motor = Input.GetAxis("Vertical") * motorForce;
        float steer = Input.GetAxis("Horizontal") * maxSteerAngle;
        foreach (var w in wheels) {
            if (w.isFrontWheel) w.steerAngle = steer;
            w.motorTorque = motor;
            w.brakeTorque = Input.GetKey(KeyCode.Space) ? brakeForce : 0;
        }
    }
}
```

## Gotchas

- **Symptom**: Rigidbody passa attraverso muri sottili → **Cause**: `Continuous Collision Detection` disabilitato → **Fix**: `CollisionDetectionMode.Continuous` / `ContinuousDynamic`
- **Symptom**: Character scivola su slope → **Cause**: `floor_snap_length` / `slope_limit` non settati → **Fix**: `floor_snap_length = 0.1`, `slope_limit = 45`
- **Symptom**: Ragdoll esplode all'attivazione → **Cause**: Collider overlap iniziale → **Fix**: `Physics.IgnoreCollision` tra parti ragdoll, `Rigidbody.sleepThreshold = 0`

## Version Notes

Last verified 2026-12-11.

- Godot 4.3: `CharacterBody3D` `move_and_slide()` no param; `PhysicsServer3D` API
- Unity 6: `Physics.defaultSolverIterations` aumentato; `ArticulationBody` migliorato
- Unreal 5.5: `Chaos Physics` default; `PhysicsControl` component

## Checklist

- [ ] Description triggers on "physics", "rigidbody", "collision", "joint", "ragdoll", "vehicle"
- [ ] "Not for" names discipline-collision, math-physics
- [ ] Examples in Godot + Unity + Unreal
- [ ] Gotchas with symptom/cause/fix
- [ ] Ends with agent-run checklist