import { describe, it, expect, afterEach } from "vitest";
import { fileURLToPath } from "node:url";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { PNG } from "pngjs";
import { runPlayableGate } from "./playable-gate.js";
import { parseProbe, evaluateProbe } from "./playable-adapters/godot.js";
import {
  pixelChangeRatio,
  MIN_VISUAL_CHANGE_RATIO,
  VISUAL_PIXEL_CHANNEL_THRESHOLD,
} from "./playable-adapters/web-three.js";

const FIXTURES = fileURLToPath(new URL("./playable-fixtures", import.meta.url));

function evidenceDir(name: string): string {
  return join(tmpdir(), `mind-playable-test-${name}-${Date.now()}`);
}

const created: string[] = [];
afterEach(() => {
  for (const dir of created.splice(0)) {
    try { rmSync(dir, { recursive: true, force: true }); } catch { /* best effort */ }
  }
});

describe("Playable Gate — Three.js fixtures", () => {
  it(
    "PASSes a scene where the cube actually moves",
    async () => {
      const dir = evidenceDir("correct");
      created.push(dir);

      const result = await runPlayableGate({
        engine: "three",
        projectDir: join(FIXTURES, "three-correct"),
        evidenceDir: dir,
        moveDurationMs: 1200,
        minDisplacement: 0.25,
        minFps: 10,
      });

      expect(
        result.status,
        JSON.stringify({
          checks: result.checks,
          telemetry: result.telemetry,
          consoleErrors: result.consoleErrors,
          blockedReason: result.blockedReason,
        })
      ).toBe("PASS");
      expect(result.checks.every((check) => check.status === "PASS")).toBe(true);
      expect(result.telemetry.displacement).toBeGreaterThan(0.25);
      expect(result.telemetry.end.frames).toBeGreaterThan(0);
      expect(result.consoleErrors).toEqual([]);

      for (const shot of [result.screenshots.before, result.screenshots.during, result.screenshots.after]) {
        expect(existsSync(shot)).toBe(true);
        const bytes = readFileSync(shot);
        expect(bytes.length).toBeGreaterThan(100);
        expect([...bytes.subarray(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47]);
      }

      expect(existsSync(join(dir, "result.json"))).toBe(true);
      expect(existsSync(join(dir, "evidence.json"))).toBe(true);
    },
    90_000
  );

  it(
    "FAILs a scene where the cube stays still",
    async () => {
      const dir = evidenceDir("broken");
      created.push(dir);

      const result = await runPlayableGate({
        engine: "three",
        projectDir: join(FIXTURES, "three-broken"),
        evidenceDir: dir,
        moveDurationMs: 1200,
        minDisplacement: 0.25,
        minFps: 10,
      });

      expect(result.status).toBe("FAIL");
      expect(result.status).not.toBe("BLOCKED");

      const movement = result.checks.find((check) => check.name === "player-movement");
      expect(movement?.status).toBe("FAIL");
      expect(Number(movement?.actual)).toBeLessThan(0.25);

      // Evidence is still captured for a failing run.
      for (const shot of [result.screenshots.before, result.screenshots.during, result.screenshots.after]) {
        expect(existsSync(shot)).toBe(true);
      }
    },
    90_000
  );

  it(
    "FAILs telemetry that lies while the picture stays still (visual-change)",
    async () => {
      const dir = evidenceDir("lying");
      created.push(dir);

      const result = await runPlayableGate({
        engine: "three",
        projectDir: join(FIXTURES, "three-lying"),
        evidenceDir: dir,
        moveDurationMs: 1200,
        minDisplacement: 0.25,
        minFps: 10,
      });

      // Must be a measured FAIL, never BLOCKED and never PASS.
      expect(
        result.status,
        JSON.stringify({ checks: result.checks, blockedReason: result.blockedReason })
      ).toBe("FAIL");
      expect(result.status).not.toBe("BLOCKED");

      const movement = result.checks.find((check) => check.name === "player-movement");
      expect(movement?.status).toBe("PASS");

      const visual = result.checks.find((check) => check.name === "visual-change");
      expect(visual?.status).toBe("FAIL");
      const actual = visual?.actual as { ratio?: number };
      expect(typeof actual.ratio).toBe("number");
      expect(Number(actual.ratio)).toBeLessThan(MIN_VISUAL_CHANGE_RATIO);
    },
    90_000
  );
});

describe("Playable Gate — pixel diff", () => {
  function pngBuffer(width: number, height: number, paint: (index: number) => number[]): Buffer {
    const png = new PNG({ width, height });
    for (let i = 0; i < width * height; i++) {
      const [r, g, b, a] = paint(i);
      png.data[i * 4] = r;
      png.data[i * 4 + 1] = g;
      png.data[i * 4 + 2] = b;
      png.data[i * 4 + 3] = a ?? 255;
    }
    return PNG.sync.write(png);
  }

  it("reports zero change for identical screenshots", () => {
    const a = pngBuffer(10, 10, () => [10, 20, 30, 255]);
    const result = pixelChangeRatio(a, a);
    expect(result.changedPixels).toBe(0);
    expect(result.ratio).toBe(0);
    expect(result.totalPixels).toBe(100);
  });

  it("counts only pixels above the documented channel threshold", () => {
    const base = pngBuffer(10, 10, () => [10, 20, 30, 255]);
    const noise = pngBuffer(10, 10, () => [
      10 + VISUAL_PIXEL_CHANNEL_THRESHOLD,
      20,
      30,
      255,
    ]);
    expect(pixelChangeRatio(base, noise).changedPixels).toBe(0);

    const changed = pngBuffer(10, 10, (i) =>
      i < 5 ? [250, 20, 30, 255] : [10, 20, 30, 255]
    );
    const result = pixelChangeRatio(base, changed);
    expect(result.changedPixels).toBe(5);
    expect(result.ratio).toBeCloseTo(0.05, 5);
    expect(result.ratio).toBeGreaterThanOrEqual(MIN_VISUAL_CHANGE_RATIO);
  });

  it("treats dimension mismatch as a full change", () => {
    const a = pngBuffer(10, 10, () => [0, 0, 0, 255]);
    const b = pngBuffer(12, 10, () => [0, 0, 0, 255]);
    const result = pixelChangeRatio(a, b);
    expect(result.ratio).toBe(1);
  });
});

describe("Godot probe parser", () => {
  it("parses a valid PLAYABLE_PROBE line", () => {
    const probe = parseProbe(
      'Godot Engine v4.3\nPLAYABLE_PROBE {"ready":true,"frames":90,"elapsedMs":1500,"player":{"x":0,"y":0.5,"z":0},"playerEnd":{"x":0,"y":0.5,"z":3.5},"displacement":3.5,"errors":[]}'
    );
    expect(probe).not.toBeNull();
    expect(probe?.frames).toBe(90);
    expect(probe?.displacement).toBe(3.5);
    expect(probe?.playerEnd?.z).toBe(3.5);
  });

  it("falls back to computing displacement when omitted", () => {
    const probe = parseProbe(
      'PLAYABLE_PROBE {"ready":true,"frames":10,"elapsedMs":200,"player":{"x":0,"z":0},"playerEnd":{"x":0,"z":2}}'
    );
    expect(probe?.displacement).toBe(2);
  });

  it("returns null without a probe line or with broken JSON", () => {
    expect(parseProbe("no probe here")).toBeNull();
    expect(parseProbe("PLAYABLE_PROBE {not json}")).toBeNull();
  });

  it("PASSes measured movement and FAILs a frozen or broken boot", () => {
    const moving = evaluateProbe(
      { ready: true, frames: 60, elapsedMs: 1000, displacement: 3, errors: [] },
      { bootFailed: false, minDisplacement: 0.25 }
    );
    expect(moving.status).toBe("PASS");

    const frozen = evaluateProbe(
      { ready: true, frames: 60, elapsedMs: 1000, displacement: 0, errors: [] },
      { bootFailed: false, minDisplacement: 0.25 }
    );
    expect(frozen.status).toBe("FAIL");
    expect(frozen.checks.find((check) => check.name === "player-movement")?.status).toBe("FAIL");

    const broken = evaluateProbe(
      { ready: true, frames: 60, elapsedMs: 1000, displacement: 3, errors: [] },
      { bootFailed: true, minDisplacement: 0.25, critical: ["SCRIPT ERROR"] }
    );
    expect(broken.status).toBe("FAIL");
  });
});

describe("Playable Gate — BLOCKED is never success", () => {
  it("returns BLOCKED for Godot when the binary is unavailable", async () => {
    const dir = evidenceDir("godot");
    created.push(dir);

    const result = await runPlayableGate({
      engine: "godot",
      projectDir: join(FIXTURES, "three-correct"),
      evidenceDir: dir,
    });

    // In this environment Godot is not installed. If a future machine has it,
    // the gate may boot the project but still must not PASS without a movement
    // probe harness.
    expect(result.status).not.toBe("PASS");
    if (result.status === "BLOCKED") {
      expect(result.blockedReason).toContain("Godot");
    }
  }, 60_000);

  it("returns BLOCKED for an unknown engine", async () => {
    const dir = evidenceDir("unknown");
    created.push(dir);

    const result = await runPlayableGate({
      engine: "cryengine",
      projectDir: join(FIXTURES, "three-correct"),
      evidenceDir: dir,
    });

    expect(result.status).toBe("BLOCKED");
    expect(result.blockedReason).toContain("non riconosciuto");
  }, 30_000);
});
