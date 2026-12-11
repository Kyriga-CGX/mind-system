/**
 * Playable Gate — verifies that a game actually plays, not just that files exist.
 *
 * Status semantics:
 * - PASS    every check passed with measured evidence;
 * - FAIL    the engine ran but a measurable check failed (frozen cube, errors);
 * - BLOCKED the environment cannot run the engine (no browser, no Godot).
 *           BLOCKED is never success and must not be reported as done.
 */

import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { runThreeAdapter, zeroTelemetry } from "./playable-adapters/web-three.js";
import { runGodotAdapter } from "./playable-adapters/godot.js";

export type PlayableStatus = "PASS" | "FAIL" | "BLOCKED";

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface PlayableTelemetry {
  ready: boolean;
  errors: string[];
  frames: number;
  elapsedMs: number;
  player: Vec3;
  camera?: Vec3;
  objective?: { reached: boolean };
}

export interface PlayableCheck {
  name: string;
  status: "PASS" | "FAIL" | "SKIP";
  expected: unknown;
  actual: unknown;
  details?: string;
}

export interface TelemetryBundle {
  start: PlayableTelemetry;
  during: PlayableTelemetry;
  end: PlayableTelemetry;
  displacement: number;
  fps: number;
}

export interface ScreenshotBundle {
  before: string;
  during: string;
  after: string;
}

export interface PlayableGateOptions {
  engine: "three" | "godot" | "unity" | string;
  projectDir: string;
  entry?: string;
  moveKey?: string;
  moveDurationMs?: number;
  minDisplacement?: number;
  minFps?: number;
  viewport?: { width: number; height: number };
  evidenceDir?: string;
  requireCamera?: boolean;
  settleMs?: number;
  godotBin?: string;
}

export interface AdapterResult {
  status: PlayableStatus;
  blockedReason?: string;
  checks: PlayableCheck[];
  consoleErrors: string[];
  screenshots: ScreenshotBundle;
  telemetry: TelemetryBundle;
}

export interface PlayableGateResult extends AdapterResult {
  gate: "playable-gate";
  engine: string;
  runDir: string;
  timestamp: string;
}

export function emptyTelemetryBundle(): TelemetryBundle {
  return {
    start: zeroTelemetry(),
    during: zeroTelemetry(),
    end: zeroTelemetry(),
    displacement: 0,
    fps: 0,
  };
}

export function emptyScreenshots(): ScreenshotBundle {
  return { before: "", during: "", after: "" };
}

export async function runPlayableGate(options: PlayableGateOptions): Promise<PlayableGateResult> {
  const engine = (options.engine || "unknown").toLowerCase();
  const timestamp = new Date().toISOString();
  const runDir = resolve(
    options.evidenceDir ||
      join(process.cwd(), ".mind", "evidence", "playable-gate", `${engine}-${timestamp.replace(/[:.]/g, "-")}`)
  );
  if (!existsSync(runDir)) mkdirSync(runDir, { recursive: true });

  const resolved = { ...options, evidenceDir: runDir, engine };

  let adapter: AdapterResult;
  if (engine === "three" || engine === "web" || engine === "webgl") {
    adapter = await runThreeAdapter(resolved);
  } else if (engine === "godot") {
    adapter = await runGodotAdapter(resolved);
  } else if (engine === "unity") {
    adapter = {
      status: "BLOCKED",
      blockedReason: "Adapter Unity non disponibile: manca un runner headless verificato.",
      checks: [],
      consoleErrors: [],
      screenshots: emptyScreenshots(),
      telemetry: emptyTelemetryBundle(),
    };
  } else {
    adapter = {
      status: "BLOCKED",
      blockedReason: `Engine non riconosciuto: ${engine}`,
      checks: [],
      consoleErrors: [],
      screenshots: emptyScreenshots(),
      telemetry: emptyTelemetryBundle(),
    };
  }

  const result: PlayableGateResult = {
    gate: "playable-gate",
    engine,
    ...adapter,
    runDir,
    timestamp,
  };

  writeFileSync(join(runDir, "result.json"), JSON.stringify(result, null, 2));
  writeFileSync(join(runDir, "evidence.json"), JSON.stringify(adapter, null, 2));

  return result;
}
