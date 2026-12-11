import { describe, it, expect } from "vitest";
import { SkillManifestSchema, SkillManifestValidator, SkillManifest, ModelFit, HealthCheck, Barra } from "./manifest-schema.js";

describe("SkillManifestSchema", () => {
  const validManifest: SkillManifest = {
    name: "mind-test",
    version: "1.0.0",
    description: "Test skill",
    provides: ["testing"],
    requires: ["mind-memory"],
    deps: ["zod"],
    health: { check: "health-check.mjs", timeoutMs: 5000 },
    modelFit: {
      local: true,
      enumLoader: "UnetLoaderGGUF",
      costs: { diskGB: 5, vramMB: 4096, secPerCall: 30, dir: "models/diffusion" },
    },
    barra: { requires: ["method-declaration"], forbids: ["ai-slop-names"] },
  };

  it("validates correct manifest", () => {
    const result = SkillManifestValidator.validate(validManifest);
    expect(result.name).toBe("mind-test");
    expect(result.version).toBe("1.0.0");
    expect(result.provides).toContain("testing");
  });

  it("rejects invalid version format", () => {
    const invalid = { ...validManifest, version: "1.0" };
    const result = SkillManifestValidator.validateSafe(invalid);
    expect(result.success).toBe(false);
  });

  it("rejects missing required fields", () => {
    const invalid = { ...validManifest, provides: [] };
    const result = SkillManifestValidator.validateSafe(invalid);
    expect(result.success).toBe(false);
  });

  it("rejects missing health check", () => {
    const invalid = { ...validManifest };
    delete (invalid as Record<string, unknown>).health;
    const result = SkillManifestValidator.validateSafe(invalid);
    expect(result.success).toBe(false);
  });

  it("defaults optional fields", () => {
    const minimal = {
      name: "minimal",
      version: "1.0.0",
      description: "Minimal skill",
      provides: ["test"],
      health: { check: "check.mjs" },
    };
    const result = SkillManifestValidator.validate(minimal);
    expect(result.requires).toEqual([]);
    expect(result.deps).toEqual([]);
    expect(result.modelFit).toBeUndefined();
    expect(result.barra).toEqual({ requires: [], forbids: [] });
  });

  it("validates modelFit costs structure", () => {
    const withCosts = {
      ...validManifest,
      modelFit: { local: true, enumLoader: "TestLoader", costs: { diskGB: 10, vramMB: 8192, secPerCall: 60, dir: "models/" } },
    };
    const result = SkillManifestValidator.validate(withCosts);
    expect(result.modelFit?.costs?.diskGB).toBe(10);
  });
});