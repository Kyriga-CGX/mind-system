import { describe, it, expect } from "vitest";
import { validateOutput, ValidationResult, MergedBarra } from "./validator.js";
import { BarraGlobal, BarraProject, DEFAULT_GLOBAL_BARRA } from "./schema.js";
import { mergeBarra, loadBarraFromYaml } from "./merger.js";

describe("Barra Schema", () => {
  it("validates default global barra", () => {
    const result = DEFAULT_GLOBAL_BARRA;
    expect(result.criteria.length).toBeGreaterThan(0);
    expect(result.antiSlop).toBeDefined();
    expect(result.rifiuti).toEqual([]);
  });

  it("validates project barra structure", () => {
    const project: BarraProject = {
      criteria: [{ id: "test", rule: "test rule", verify: "test" }],
      antiSlop: { naming: "test", docs: "test", microcopy: "test" },
      rifiuti: [],
    };
    expect(project.criteria[0].id).toBe("test");
  });
});

describe("Barra Merger", () => {
  const global: BarraGlobal = {
    criteria: [
      { id: "global-1", rule: "global rule 1", verify: "check1" },
      { id: "global-2", rule: "global rule 2", verify: "check2" },
    ],
    antiSlop: { naming: "global-naming", docs: "global-docs", microcopy: "global-microcopy" },
    rifiuti: [{ date: "2026-01-01", assunzioneFalsificata: "global", atteso: "global", osservato: "global" }],
  };

  const project: BarraProject = {
    criteria: [
      { id: "global-2", rule: "OVERRIDDEN rule 2", verify: "check2-override" },
      { id: "project-1", rule: "project rule 1", verify: "check3" },
    ],
    antiSlop: { naming: "project-naming" },
    rifiuti: [{ date: "2026-01-02", assunzioneFalsificata: "project", atteso: "project", osservato: "project" }],
  };

  it("merges criteria with project overriding global", () => {
    const merged = mergeBarra(global, project);
    
    expect(merged.merged.criteria.length).toBe(3);
    const global2 = merged.merged.criteria.find(c => c.id === "global-2");
    expect(global2?.rule).toBe("OVERRIDDEN rule 2");
    const project1 = merged.merged.criteria.find(c => c.id === "project-1");
    expect(project1?.rule).toBe("project rule 1");
  });

  it("merges antiSlop with project overriding global", () => {
    const merged = mergeBarra(global, project);
    
    expect(merged.merged.antiSlop?.naming).toBe("project-naming");
    expect(merged.merged.antiSlop?.docs).toBe("global-docs");
  });

  it("concatenates rifiuti", () => {
    const merged = mergeBarra(global, project);
    
    expect(merged.merged.rifiuti.length).toBe(2);
  });

  it("preserves original global and project", () => {
    const merged = mergeBarra(global, project);
    
    expect(merged.global).toBe(global);
    expect(merged.project).toBe(project);
  });
});

describe("Barra YAML Parser", () => {
  it("returns structure with criteria, antiSlop, rifiuti", () => {
    const result = loadBarraFromYaml("## Barra\n- **Test**: rule\n\n## Rifiuti\n- 2026-12-11 | assunzione falsificata: test | atteso: a | osservato: o");
    expect(result).toHaveProperty("criteria");
    expect(result).toHaveProperty("antiSlop");
    expect(result).toHaveProperty("rifiuti");
    expect(Array.isArray(result.criteria)).toBe(true);
    expect(Array.isArray(result.rifiuti)).toBe(true);
  });
});

describe("Barra Validator", () => {
  const testBarra: MergedBarra = {
    global: DEFAULT_GLOBAL_BARRA,
    project: {
      criteria: [{ id: "method-declaration", rule: "every judgment declares method", verify: "schema-check" }],
      antiSlop: {},
      rifiuti: [],
    },
    merged: {
      criteria: [
        { id: "unexpected-choice", rule: "output must contain a decision no template would make", verify: "llm-judge" },
        { id: "method-declaration", rule: "every judgment declares method", verify: "schema-check" },
      ],
      antiSlop: DEFAULT_GLOBAL_BARRA.antiSlop,
      rifiuti: [],
    },
  };

  it("passes output with method declaration", () => {
    const output = "I recommend option A because it has better trade-offs. Source: docs/schema, Test: npm test passes, Falsifier: if test fails";
    const result = validateOutput(output, testBarra);
    expect(result.pass).toBe(true);
  });

  it("fails output without method declaration", () => {
    const output = "This works fine and looks good";
    const result = validateOutput(output, testBarra);
    expect(result.pass).toBe(false);
    expect(result.violations.some(v => v.criterionId === "method-declaration")).toBe(true);
  });

  it("detects AI-slop naming", () => {
    const output = "Introducing Nova - a comprehensive guide to Kairos";
    const result = validateOutput(output, testBarra);
    expect(result.pass).toBe(false);
    expect(result.violations.some(v => v.criterionId === "anti-slop")).toBe(true);
  });

  it("detects AI-slop phrases", () => {
    const output = "In today's digital world, Ops! Something went wrong";
    const result = validateOutput(output, testBarra);
    expect(result.pass).toBe(false);
    expect(result.violations.some(v => v.criterionId === "anti-slop")).toBe(true);
  });

  it("passes clean output", () => {
    const output = "Recommend option A because it has better trade-offs. Source: benchmarks. Test: 100ms vs 200ms. Falsifier: if latency > 150ms.";
    const result = validateOutput(output, testBarra);
    expect(result.pass).toBe(true);
  });
});