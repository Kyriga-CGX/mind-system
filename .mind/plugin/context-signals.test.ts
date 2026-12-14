import { describe, it, expect, afterEach } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { buildRouterContext, readWorkspaceSignals } from "./context-signals.js";

const dirs: string[] = [];

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "mind-signals-"));
  dirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    try { rmSync(dir, { recursive: true, force: true }); } catch { /* best effort */ }
  }
});

describe("context-signals", () => {
  it("returns no signals for an empty workspace", () => {
    const ws = readWorkspaceSignals(tempDir());
    expect(ws).toEqual({ hasCode: false, isGame: false, authGate: false });
    const { context, triggersSecurity } = buildRouterContext(ws);
    expect(context).toEqual({});
    expect(triggersSecurity).toBe(false);
  });

  it("detects hasCode from a manifest or a source file", () => {
    const manifestDir = tempDir();
    writeFileSync(join(manifestDir, "package.json"), "{}\n");
    expect(readWorkspaceSignals(manifestDir).hasCode).toBe(true);

    const srcDir = tempDir();
    mkdirSync(join(srcDir, "src"));
    writeFileSync(join(srcDir, "src", "main.ts"), "export const x = 1;\n");
    expect(readWorkspaceSignals(srcDir).hasCode).toBe(true);
  });

  it("detects Godot and Unity workspaces with their engine", () => {
    const godotDir = tempDir();
    writeFileSync(join(godotDir, "project.godot"), "[application]\n");
    const godot = readWorkspaceSignals(godotDir);
    expect(godot.isGame).toBe(true);
    expect(godot.engine).toBe("godot");

    const unityDir = tempDir();
    mkdirSync(join(unityDir, "ProjectSettings"));
    mkdirSync(join(unityDir, "Assets"));
    const unity = readWorkspaceSignals(unityDir);
    expect(unity.isGame).toBe(true);
    expect(unity.engine).toBe("unity");
  });

  it("detects the auth gate file as a security trigger", () => {
    const dir = tempDir();
    mkdirSync(join(dir, ".mind"));
    writeFileSync(join(dir, ".mind", "auth-gate.md"), "verdetto: VERDE\n");
    const ws = readWorkspaceSignals(dir);
    expect(ws.authGate).toBe(true);
    expect(buildRouterContext(ws).triggersSecurity).toBe(true);
  });

  it("derives game engine and security trigger from the session", () => {
    const ws = readWorkspaceSignals(tempDir());

    const game = buildRouterContext(ws, { skillsUsed: ["three-3d"] });
    expect(game.context.isGame).toBe(true);
    expect(game.context.engine).toBe("three");

    const fromGate = buildRouterContext(ws, { gatesRun: [{ gate: "playable-godot" }] });
    expect(fromGate.context.isGame).toBe(true);

    const security = buildRouterContext(ws, { skillsUsed: ["mind-security"] });
    expect(security.triggersSecurity).toBe(true);
  });

  it("keeps the derived context compact for local models", () => {
    const dir = tempDir();
    writeFileSync(join(dir, "package.json"), "{}\n");
    writeFileSync(join(dir, "project.godot"), "[application]\n");
    const signals = buildRouterContext(readWorkspaceSignals(dir), { skillsUsed: ["three-3d"] });
    expect(JSON.stringify(signals.context).length).toBeLessThan(120);
  });
});
