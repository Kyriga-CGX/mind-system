/**
 * Godot adapter for the Playable Gate.
 *
 * Godot is not installed on this machine. The adapter never guesses: if the
 * binary or the project is missing it returns BLOCKED. When Godot is present it
 * can verify a clean headless boot, but movement still needs an in-engine probe
 * harness; until that harness exists the status stays BLOCKED, never PASS.
 */

import { existsSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import {
  type AdapterResult,
  type PlayableGateOptions,
  emptyScreenshots,
  emptyTelemetryBundle,
} from "../playable-gate.js";

const GODOT_NAMES = ["godot", "godot4", "Godot", "godot.exe", "Godot_v4.exe"];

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
    ["--headless", "--path", options.projectDir, "--quit-after", "120"],
    { encoding: "utf8", timeout: 30000, windowsHide: true }
  );

  const stderr = probe.stderr || "";
  const stdout = probe.stdout || "";
  const critical = [stderr, stdout]
    .join("\n")
    .split(/\r?\n/)
    .filter((line) => /(^|\s)(SCRIPT )?ERROR:/.test(line) || /Unhandled exception/i.test(line));

  const bootFailed = probe.status !== 0 || critical.length > 0;

  const checks = [
    {
      name: "godot-boot",
      status: bootFailed ? ("FAIL" as const) : ("PASS" as const),
      expected: "headless boot without critical errors",
      actual: { exitCode: probe.status, critical: critical.slice(0, 5) },
    },
    {
      name: "player-movement",
      status: "SKIP" as const,
      expected: "in-engine probe measures player displacement",
      actual: "no probe harness",
      details:
        "Godot avviato, ma senza un harness in-engine che simuli input e legga la posizione il gate non può dichiarare PASS.",
    },
  ];

  return {
    status: bootFailed ? "FAIL" : "BLOCKED",
    blockedReason: bootFailed
      ? undefined
      : "Godot avviato ma harness di movimento assente: nessun PASS senza misura.",
    checks,
    consoleErrors: critical,
    screenshots: emptyScreenshots(),
    telemetry: emptyTelemetryBundle(),
  };
}
