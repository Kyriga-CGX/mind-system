---
name: three-3d
description: >
  Three.js 3D in the browser: scene boot, player movement, follow camera, WebGL render loop,
  and the window.__PLAYABLE__ telemetry contract used by the Playable Gate.
  Use when the user mentions "three.js", "three", "webgl", "browser 3D", "cubenet", "camera follow",
  or asks for a playable 3D web slice.
  Not for Godot (use godot-3d), Unity (use unity-core), or 2D web sprites (use a 2D web skill).
---
# Three.js 3D (browser)

> **Outcome**: a playable web slice where input moves the player, the camera follows, and the
> Playable Gate measures the displacement instead of trusting a screenshot.
> **Target**: Three.js 0.160+ via an import map, ES modules, no build step required for the slice.

## When to Use

| Scenario | Use This | Instead Use |
|----------|----------|-------------|
| "3D in the browser", "three.js", "webgl", "camera that follows" | ✅ This | — |
| Godot 3D | — | `godot-3d` |
| Unity 3D | — | `unity-core` |
| 2D canvas/sprites | — | a 2D web skill |

## Workflow

1. **Boot the scene** (`game-boot`):
   - import map: `{ "imports": { "three": "/vendor/three.module.js" } }`
   - `WebGLRenderer`, `PerspectiveCamera`, a light, a ground plane, one player mesh
   - render at least one frame before declaring ready
2. **Movement** (`game-movement`):
   - `keydown`/`keyup` into a Set of pressed keys
   - `w/a/s/d` and arrows move the player on the XZ plane
   - speed is data (`const speed = 4`), not a magic number inside the render loop
3. **Camera** (`game-camera`):
   - third-person follow: `camera.position = player.position + offset`
   - `camera.lookAt(player.position)` every frame
4. **Telemetry** (required for the gate):
   ```js
   window.__PLAYABLE__ = () => ({
     ready: frames > 0,
     errors: errors.slice(),
     frames,
     elapsedMs,
     player: { x, y, z },
     camera: { x, y, z },
   });
   ```
5. **Verify**: run the Playable Gate. `PASS` requires displacement, camera delta, real frames,
   no console errors and three valid PNG screenshots. `FAIL` means the cube did not move.

```bash
npx tsx scripts/run-playable-gate.ts --engine three --project <project-dir>
```

## Gotchas

- **Symptom**: gate returns FAIL with `player-movement: 0` → **Cause**: key handler attached to
  `document` but the canvas has focus, or `event.key` is uppercase → **Fix**: listen on `window`,
  compare with `event.key.toLowerCase()`.
- **Symptom**: `render-frames` FAIL with `frames: 0` → **Cause**: `requestAnimationFrame` started
  before the canvas is in the DOM → **Fix**: append the renderer canvas first, then call `animate()`.
- **Symptom**: `runtime-no-errors` FAIL with a 404 → **Cause**: missing favicon or asset →
  **Fix**: serve a 204 for `/favicon.ico` or add the asset.
- **Symptom**: camera moves but the player does not → **Cause**: camera follows a different object
  than the one moved → **Fix**: read position from the same player node.
- **Symptom**: WebGL blank in headless → **Cause**: GPU disabled → **Fix**: gate uses
  `--use-angle=swiftshader --enable-unsafe-swiftshader`; do not pass `--disable-gpu`.

## Version Notes

Last verified 2026-12-12 with three 0.160.0, Edge headless (Chromium), Node 24.
`three.module.js` lives in `node_modules/three/build/`; the gate serves it at
`/vendor/three.module.js`.

## Checklist

- [ ] `window.__PLAYABLE__` returns `ready`, `frames`, `elapsedMs`, `player`, `camera`
- [ ] WASD and arrows update the player position in the render loop
- [ ] Camera follows the player each frame
- [ ] Playable Gate returns PASS with three PNG screenshots
- [ ] One builder owns the scene until movement and camera pass
