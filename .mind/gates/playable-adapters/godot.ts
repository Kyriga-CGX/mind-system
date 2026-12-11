/**
 * Godot adapter for the Playable Gate.
 *
 * Godot is not installed on this machine. The adapter never guesses: if the
 * binary or the project is missing it returns BLOCKED. When Godot is present it
 * can verify a clean headless boot and, if the project implements the probe
 * contract, measure player displacement too.
 *
 * Probe contract: the scene reads `OS.get_cmdline_user_args()` for
 * `--playable-gate`, drives the player for ~1s, then prints one line:
 *
 *   PLAYABLE_PROBE {"ready":true,"frames":...,"elapsedMs":...,"player":{...},
 *                   "playerEnd":{...},"displacement":...,"errors":[]}
 */

import { existsSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import {
  type AdapterResult,
  type PlayableGateOptions,
  type PlayableTelemetry,
  type Vec3,
  emptyScreenshots,
  emptyTelemetryBundle,
} from "../playable-gate.js";

const GODOT_NAMES = ["godot", "godot4", "Godot", "godot.exe", "Godot_v4.exe"];

export interface GodotProbe {
  ready: boolean;
  frames: number;
  elapsedMs: number;
  displacement: number;
  errors: string[];
  player?: Vec3;
  playerEnd?: Vec3;
}

function findGodot(explicit?: string): string | null {
  if (explicit && existsSync(explicit)) return explicit;
  const envBin = process.env.GODOT_BIN;
  if (envBin && existsSync(envBin)) return envBin;

  for (const name of GODOT_NAMES) {
    const probe = spawnSync(name, ["--version"], {
      encoding: "utf8",
      timeout: 8000,
      windowsHide: true,
    });
    if (!probe.error && probe.status === 0) return name;
  }
  return null;
}

function vec(value: unknown): Vec3 | undefined {
  if (!value || typeof value !== "object") return undefined;
  const record = value as Record<string, unknown>;
  if (typeof record.x !== "number" || typeof record.z !== "number") return undefined;
  return {
    x: record.x,
    y: typeof record.y === "number" ? record.y : 0,
    z: record.z,
  };
}

export function parseProbe(stdout: string): GodotProbe | null {
  const match = stdout.match(/PLAYABLE_PROBE\s+(\{[^\n\r]*\})/);
  if (!match) return null;

  try {
    const parsed = JSON.parse(match[1]) as Record<string, unknown>;
    const player = vec(parsed.player);
    const playerEnd = vec(parsed.playerEnd);
    const displacement =
      typeof parsed.displacement === "number"
        ? parsed.displacement
        : player && playerEnd
          ? Math.hypot(playerEnd.x - player.x, playerEnd.z - player.z)
          : 0;

    return {
      ready: parsed.ready === true,
      frames: typeof parsed.frames === "number" ? parsed.frames : 0,
      elapsedMs: typeof parsed.elapsedMs === "number" ? parsed.elapsedMs : 0,
      displacement,
      errors: Array.isArray(parsed.errors) ? parsed.errors.map(String) : [],
      player,
      playerEnd,
    };
  } catch {
    return null;
  }
}

function telemetryFrom(probe: GodotProbe): PlayableTelemetry {
  return {
    ready: probe.ready,
    errors: probe.errors,
    frames: probe.frames,
    elapsedMs: probe.elapsedMs,
    player: probe.player ?? { x: 0, y: 0, z: 0 },
    camera: undefined,
  };
}

export interface GodotProbeEvaluation {
  status: "PASS" | "FAIL";
  checks: Array<{
    name: string;
    status: "PASS" | "FAIL" | "SKIP";
    expected: unknown;
    actual: unknown;
    details?: string;
  }>;
}

export function evaluateProbe(
  probe: GodotProbe,
  options: { bootFailed: boolean; minDisplacement: number; critical?: string[] }
): GodotProbeEvaluation {
  const critical = options.critical ?? [];
  const movementPass = probe.displacement >= options.minDisplacement && probe.frames > 0;
  const cleanPass = probe.errors.length === 0 && !options.bootFailed;
  const status = options.bootFailed || !movementPass || !cleanPass ? "FAIL" : "PASS";

  return {
    status,
    checks: [
      {
        name: "godot-boot",
        status: options.bootFailed ? "FAIL" : "PASS",
        expected: "headless boot without critical errors",
        actual: { critical: critical.slice(0, 5) },
      },
      {
        name: "render-frames",
        status: probe.frames > 0 ? "PASS" : "FAIL",
        expected: "frames > 0",
        actual: probe.frames,
      },
      {
        name: "player-movement",
        status: movementPass ? "PASS" : "FAIL",
        expected: `displacement >= ${options.minDisplacement}`,
        actual: Number(probe.displacement.toFixed(3)),
      },
      {
        name: "runtime-no-errors",
        status: probe.errors.length === 0 ? "PASS" : "FAIL",
        expected: "no probe errors",
        actual: probe.errors,
      },
      {
        name: "screenshots",
        status: "SKIP",
        expected: "PNG screenshots",
        actual: "headless Godot does not capture frames",
      },
    ],
  };
}

export async function runGodotAdapter(options: PlayableGateOptions): Promise<AdapterResult> {
  const godot = findGodot(options.godotBin);
  if (!godot) {
    return {
      status: "BLOCKED",
      blockedReason:
        "Godot non installato o non nel PATH. Imposta GODOT_BIN per eseguire il gate Godot.",
      checks: [],
      consoleErrors: [],
      screenshots: emptyScreenshots(),
      telemetry: emptyTelemetryBundle(),
    };
  }

  const projectFile = join(options.projectDir, "project.godot");
  if (!existsSync(projectFile)) {
    return {
      status: "BLOCKED",
      blockedReason: `project.godot non trovato in ${options.projectDir}`,
      checks: [],
      consoleErrors: [],
      screenshots: emptyScreenshots(),
      telemetry: emptyTelemetryBundle(),
    };
  }

  const probe = spawnSync(
    godot,
    [
      "--headless",
      "--path",
      options.projectDir,
      "--quit-after",
      "600",
      "--",
      "--playable-gate",
    ],
    { encoding: "utf8", timeout: 30000, windowsHide: true }
  );

  const stderr = probe.stderr || "";
  const stdout = probe.stdout || "";
  const critical = [stderr, stdout]
    .join("\n")
    .split(/\r?\n/)
    .filter((line) => /(^|\s)(SCRIPT )?ERROR:/.test(line) || /Unhandled exception/i.test(line));

  const bootFailed = probe.status !== 0 || critical.length > 0;
  const probeData = parseProbe(stdout);
  const minDisplacement = options.minDisplacement ?? 0.25;

  if (!probeData) {
    return {
      status: bootFailed ? "FAIL" : "BLOCKED",
      blockedReason: bootFailed
        ? undefined
        : "Godot avviato ma harness di movimento assente: nessun PASS senza misura.",
      checks: [
        {
          name: "godot-boot",
          status: bootFailed ? "FAIL" : "PASS",
          expected: "headless boot without critical errors",
          actual: { exitCode: probe.status, critical: critical.slice(0, 5) },
        },
        {
          name: "player-movement",
          status: "SKIP",
          expected: "in-engine probe measures player displacement",
          actual: "no probe output",
          details:
            "Aggiungi --playable-gate al progetto e stampa PLAYABLE_PROBE {json} per misurare il movimento.",
        },
      ],
      consoleErrors: critical,
      screenshots: emptyScreenshots(),
      telemetry: emptyTelemetryBundle(),
    };
  }

  const { status, checks } = evaluateProbe(probeData, {
    bootFailed,
    minDisplacement,
    critical,
  });

  const start = telemetryFrom(probeData);
  const end = telemetryFrom({
    ...probeData,
    player: probeData.playerEnd ?? probeData.player,
  });

  return {
    status,
    checks,
    consoleErrors: critical,
    screenshots: emptyScreenshots(),
    telemetry: {
      start,
      during: start,
      end,
      displacement: probeData.displacement,
      fps:
        probeData.elapsedMs > 0
          ? probeData.frames / (probeData.elapsedMs / 1000)
          : 0,
    },
  };
}
