# Template Godot 4 3D

Minimal 3D movement slice.

## Files

- `project.godot` — Godot 4.3 forward_plus, 960x600.
- `main.tscn` — root `Node3D` with `scripts/main.gd`.
- `scripts/main.gd` — ground, player `CharacterBody3D`, camera, WASD,
  `--playable-gate` probe that writes `user://playable_probe.json`.

## Status: BLOCKED on this machine

Godot is not installed here, so the Playable Gate returns `BLOCKED`, never
`PASS`. The template is structurally complete but **unverified at runtime**.
To validate it:

1. Install Godot 4.3+ and set `GODOT_BIN`.
2. Run:

```bash
npx tsx scripts/run-playable-gate.ts --engine godot --project .mind/templates/godot-3d
```

3. Add the movement probe output to the gate adapter before accepting PASS.
   Until then the adapter keeps `player-movement` as `SKIP` and the status
   `BLOCKED`.

## Rules

- One builder owns `scripts/main.gd` until movement and camera pass.
- Do not edit the same systems in parallel.
