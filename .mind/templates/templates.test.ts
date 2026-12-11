import { describe, it, expect, afterEach } from "vitest";
import { existsSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { runPlayableGate } from "../gates/playable-gate.js";

const HERE = fileURLToPath(new URL(".", import.meta.url));
const dirs: string[] = [];

function evidenceDir(name: string): string {
  const dir = join(tmpdir(), `mind-template-${name}-${Date.now()}`);
  dirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    try { rmSync(dir, { recursive: true, force: true }); } catch { /* best effort */ }
  }
});

describe("game templates", () => {
  it(
    "three-3d template passes the Playable Gate",
    async () => {
      const result = await runPlayableGate({
        engine: "three",
        projectDir: join(HERE, "three-3d"),
        evidenceDir: evidenceDir("three"),
        moveDurationMs: 1200,
        minDisplacement: 0.25,
        minFps: 10,
      });

      expect(
        result.status,
        JSON.stringify({ checks: result.checks, errors: result.consoleErrors })
      ).toBe("PASS");
      expect(result.telemetry.displacement).toBeGreaterThan(0.25);
    },
    90_000
  );

  it("godot-3d template is structurally complete but not PASS without Godot", async () => {
    const projectDir = join(HERE, "godot-3d");
    expect(existsSync(join(projectDir, "project.godot"))).toBe(true);
    expect(existsSync(join(projectDir, "main.tscn"))).toBe(true);
    expect(existsSync(join(projectDir, "scripts", "main.gd"))).toBe(true);

    const result = await runPlayableGate({
      engine: "godot",
      projectDir,
      evidenceDir: evidenceDir("godot"),
    });

    expect(result.status).not.toBe("PASS");
    if (result.status === "BLOCKED") {
      expect(result.blockedReason).toBeTruthy();
    }
  }, 60_000);
});
