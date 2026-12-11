import { describe, it, expect, afterEach } from "vitest";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { decideFromText } from "../../.mind/router/decision-tree.js";
import { buildCompactBrief } from "../../.mind/coordinator/dispatcher.js";
import { runPlayableGate } from "../../.mind/gates/playable-gate.js";

const PROMPT =
  "Crea un mini gioco 3D in cui un cubo si muove su un piano con WASD e la camera lo segue";

const HERE = fileURLToPath(new URL("../../.mind", import.meta.url));
const TEMPLATE = join(HERE, "templates", "three-3d");
const BROKEN = join(HERE, "gates", "playable-fixtures", "three-broken");

const dirs: string[] = [];

function evidenceDir(name: string): string {
  const dir = join(tmpdir(), `mind-flow-${name}-${Date.now()}`);
  dirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    try { rmSync(dir, { recursive: true, force: true }); } catch { /* best effort */ }
  }
});

describe("acceptance scenario: short prompt -> game route -> gate", () => {
  it("chooses an explicit game route with one builder brief", () => {
    const route = decideFromText(PROMPT);
    expect(route.intent).toBe("gioco");
    expect(route.gate).toBe("playable");
    expect(route.game).toMatchObject({
      engine: "three",
      dimension: "3d",
      declared: true,
    });

    const movementStage = route.stages.find((stage) => stage.name === "game-movement");
    expect(movementStage?.acceptance).toBeTruthy();

    const brief = buildCompactBrief({
      role: "game-feel",
      task: PROMPT,
      files: [".mind/templates/three-3d/main.js"],
      barraPath: ".mind/barra.md",
      localModel: true,
      acceptance: movementStage?.acceptance,
      verifyCommand:
        "npx tsx scripts/run-playable-gate.ts --engine three --project .mind/templates/three-3d",
      frozenInterfaces: ["window.__PLAYABLE__"],
    });

    // One builder, measurable brief, no persona.
    expect(brief).toContain("OBIETTIVO:");
    expect(brief).toContain("FILE CONSENTITI:");
    expect(brief).toContain("INTERFACCE CONGELATE: window.__PLAYABLE__");
    expect(brief).toContain("CRITERI DI ACCETTAZIONE:");
    expect(brief).toContain("VERIFICA: npx tsx scripts/run-playable-gate.ts");
    expect(brief).not.toContain("**Agente**");
    expect(brief.length).toBeLessThan(800);
  });

  it(
    "detects the frozen cube as FAIL, then PASSes when it moves",
    async () => {
      const brokenDir = evidenceDir("broken");
      const broken = await runPlayableGate({
        engine: "three",
        projectDir: BROKEN,
        evidenceDir: brokenDir,
        moveDurationMs: 1000,
        minDisplacement: 0.25,
        minFps: 10,
      });

      expect(broken.status).toBe("FAIL");
      const movement = broken.checks.find((check) => check.name === "player-movement");
      expect(movement?.status).toBe("FAIL");
      expect(existsSync(join(brokenDir, "result.json"))).toBe(true);

      const fixedDir = evidenceDir("fixed");
      const fixed = await runPlayableGate({
        engine: "three",
        projectDir: TEMPLATE,
        evidenceDir: fixedDir,
        moveDurationMs: 1000,
        minDisplacement: 0.25,
        minFps: 10,
      });

      expect(
        fixed.status,
        JSON.stringify({ checks: fixed.checks, errors: fixed.consoleErrors })
      ).toBe("PASS");
      expect(fixed.telemetry.displacement).toBeGreaterThan(0.25);
      expect(fixed.consoleErrors).toEqual([]);

      for (const shot of [fixed.screenshots.before, fixed.screenshots.during, fixed.screenshots.after]) {
        const bytes = readFileSync(shot);
        expect([...bytes.subarray(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47]);
      }

      const saved = JSON.parse(readFileSync(join(fixedDir, "result.json"), "utf-8"));
      expect(saved.status).toBe("PASS");
      expect(saved.telemetry.displacement).toBeGreaterThan(0.25);
    },
    120_000
  );
});
