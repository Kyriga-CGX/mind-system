#!/usr/bin/env node
/**
 * CLI for the Playable Gate.
 *
 * Exit codes make BLOCKED impossible to mistake for success:
 *   0 PASS · 2 FAIL · 3 BLOCKED
 *
 * Example:
 *   npx tsx scripts/run-playable-gate.ts --engine three --project .mind/templates/three-3d
 */

import { resolve } from "node:path";
import { runPlayableGate } from "../.mind/gates/playable-gate.js";

function arg(name: string, fallback?: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  if (index === -1) return fallback;
  return process.argv[index + 1] ?? fallback;
}

function flag(name: string): boolean {
  return process.argv.includes(`--${name}`);
}

async function main(): Promise<void> {
  const engine = arg("engine", "three") as string;
  const project = resolve(arg("project", ".mind/templates/three-3d") as string);

  const result = await runPlayableGate({
    engine,
    projectDir: project,
    entry: arg("entry"),
    moveKey: arg("move-key", "w"),
    moveDurationMs: Number(arg("move-ms", "1200")),
    minDisplacement: Number(arg("min-displacement", "0.25")),
    minFps: Number(arg("min-fps", "15")),
    evidenceDir: arg("evidence-dir"),
    requireCamera: !flag("no-camera"),
  });

  if (flag("json")) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log(`engine: ${result.engine}`);
    console.log(`status: ${result.status}`);
    if (result.blockedReason) console.log(`blocked: ${result.blockedReason}`);
    for (const check of result.checks) {
      console.log(`  [${check.status}] ${check.name}: ${JSON.stringify(check.actual)}`);
    }
    console.log(`displacement: ${result.telemetry.displacement.toFixed(3)}`);
    console.log(`fps: ${result.telemetry.fps.toFixed(1)}`);
    console.log(`evidence: ${result.runDir}`);
  }

  if (result.status === "PASS") process.exitCode = 0;
  else if (result.status === "FAIL") process.exitCode = 2;
  else process.exitCode = 3;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
