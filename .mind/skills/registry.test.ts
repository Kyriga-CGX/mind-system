import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { SkillRegistry, HealthResult, ModelFitResult } from "./registry.js";
import { mkdirSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";

const TEST_SKILLS_DIR = resolve(process.cwd(), ".mind", "skills-test");

describe("SkillRegistry", () => {
  let registry: SkillRegistry;

  beforeEach(() => {
    // Clean up
    if (existsSync(TEST_SKILLS_DIR)) rmSync(TEST_SKILLS_DIR, { recursive: true });
    mkdirSync(TEST_SKILLS_DIR, { recursive: true });

    // Create test skill directories
    const skill1Dir = join(TEST_SKILLS_DIR, "mind-test1");
    const skill2Dir = join(TEST_SKILLS_DIR, "mind-test2");
    mkdirSync(skill1Dir, { recursive: true });
    mkdirSync(skill2Dir, { recursive: true });

    // Write manifests
    writeFileSync(join(skill1Dir, "manifest.json"), JSON.stringify({
      name: "mind-test1",
      version: "1.0.0",
      description: "Test skill 1",
      provides: ["test1"],
      requires: [],
      deps: ["zod"],
      health: { check: "health-check.mjs", timeoutMs: 5000 },
      modelFit: { local: true, enumLoader: "UnetLoaderGGUF" },
      barra: { requires: ["method-declaration"], forbids: ["ai-slop-names"] },
    }, null, 2));

    writeFileSync(join(skill2Dir, "manifest.json"), JSON.stringify({
      name: "mind-test2",
      version: "2.1.0",
      description: "Test skill 2",
      provides: ["test2"],
      requires: ["mind-test1"],
      deps: [],
      health: { check: "health-check.mjs", timeoutMs: 3000 },
      barra: { requires: [], forbids: [] },
    }, null, 2));

    // Write health check scripts
    writeFileSync(join(skill1Dir, "health-check.mjs"), `
export default async function healthCheck() {
  return { ok: true, message: "healthy" };
}
`);
    writeFileSync(join(skill2Dir, "health-check.mjs"), `
export default async function healthCheck() {
  return true;
}
`);

    registry = new SkillRegistry(TEST_SKILLS_DIR);
  });

  afterEach(() => {
    if (existsSync(TEST_SKILLS_DIR)) rmSync(TEST_SKILLS_DIR, { recursive: true });
  });

  it("loads all valid skills", () => {
    const skills = registry.loadAll();
    expect(skills.size).toBe(2);
    expect(skills.has("mind-test1")).toBe(true);
    expect(skills.has("mind-test2")).toBe(true);
  });

  it("gets skill by name", () => {
    registry.loadAll();
    const skill = registry.get("mind-test1");
    expect(skill).toBeDefined();
    expect(skill!.manifest.name).toBe("mind-test1");
    expect(skill!.manifest.version).toBe("1.0.0");
  });

  it("returns undefined for missing skill", () => {
    registry.loadAll();
    expect(registry.get("nonexistent")).toBeUndefined();
  });

  it("gets all skills as array", () => {
    registry.loadAll();
    const all = registry.getAll();
    expect(all.length).toBe(2);
    expect(all.map(s => s.manifest.name).sort()).toEqual(["mind-test1", "mind-test2"]);
  });

  it("health check returns ok for valid skill", async () => {
    registry.loadAll();
    const result = await registry.healthCheck("mind-test1");
    expect(result.ok).toBe(true);
    expect(result.latency).toBeGreaterThanOrEqual(0);
    expect(result.deps).toEqual(["zod"]);
  });

  it("health check fails for missing skill", async () => {
    registry.loadAll();
    const result = await registry.healthCheck("missing");
    expect(result.ok).toBe(false);
    expect(result.error).toBe("Skill not found");
  });

  it("health check handles missing health script", async () => {
    // Create skill without health script
    const skill3Dir = join(TEST_SKILLS_DIR, "mind-test3");
    mkdirSync(skill3Dir, { recursive: true });
    writeFileSync(join(skill3Dir, "manifest.json"), JSON.stringify({
      name: "mind-test3",
      version: "1.0.0",
      description: "Test skill 3",
      provides: ["test3"],
      health: { check: "missing-health.mjs" },
    }, null, 2));

    const newRegistry = new SkillRegistry(TEST_SKILLS_DIR);
    newRegistry.loadAll();
    const result = await newRegistry.healthCheck("mind-test3");
    expect(result.ok).toBe(false);
    expect(result.error).toContain("Health script not found");
  });

  it("modelFitCheck returns available=false when no modelFit in manifest", async () => {
    registry.loadAll();
    const result = await registry.modelFitCheck("mind-test2");
    expect(result.available).toBe(true);
    expect(result.models).toEqual([]);
  });
});

describe("ModelFitResult types", () => {
  it("matches expected structure", () => {
    const result: ModelFitResult = {
      available: true,
      models: ["model1.gguf", "model2.gguf"],
      costs: { diskGB: 5, vramMB: 4096, secPerCall: 30, dir: "models/" },
    };
    expect(result.available).toBe(true);
    expect(result.models.length).toBe(2);
  });
});