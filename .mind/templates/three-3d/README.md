# Template Three.js 3D

Minimal playable slice used as the starting point for a 3D web game.

## Files

- `index.html` — import map to `/vendor/three.module.js`, canvas, HUD.
- `main.js` — scene, light, ground, player cube, WASD, follow camera, telemetry.

## Playable Gate contract

The page must expose:

```js
window.__PLAYABLE__ = () => ({
  ready: boolean,
  errors: string[],
  frames: number,
  elapsedMs: number,
  player: { x, y, z },
  camera: { x, y, z },
});
```

Run the gate:

```bash
npx tsx scripts/run-playable-gate.ts --engine three --project .mind/templates/three-3d
```

Expected: `PASS` with `player-movement` > threshold, three PNG screenshots and
`result.json` under `.mind/evidence/playable-gate/`.

## Rules

- One builder owns `main.js` until `game-movement` and `game-camera` pass.
- Other agents may review or playtest, not edit the same systems in parallel.
- If the cube does not move, the gate returns `FAIL`; do not call it done.
