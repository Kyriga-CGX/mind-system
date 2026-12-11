import { describe, it, expect, beforeEach, vi } from "vitest";
import { metricsCollector } from "../../.mind/metrics/collector.js";
import { MetricsReporter } from "../../.mind/metrics/reporter.js";

describe("V4 Full Flow Integration", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("routes a simple intent through the full pipeline", async () => {
    // This is a placeholder for the full integration test
    // In a real implementation, this would:
    // 1. Receive a user prompt
    // 2. Plugin injects MIND_BARRA, MIND_ROUTE, MIND_LOOP
    // 3. Router decides intent
    // 3. Coordinator dispatches subagent
    // 4. Subagent executes with skill
    // 5. Gates verify result
    // 6. Metrics recorded
    
    // For now, verify the components exist and can be imported
    expect(metricsCollector).toBeDefined();
    expect(MetricsReporter).toBeDefined();
  });

  it("records metrics during flow", () => {
    metricsCollector.recordRouting("costruire", true);
    metricsCollector.recordSkillUsage(true);
    metricsCollector.recordGateResult(true);
    
    expect(metricsCollector["buffer"].length).toBe(3);
  });

  it("reporter generates dashboard", async () => {
    const reporter = new MetricsReporter(metricsCollector);
    const dashboard = await reporter.generateDashboard(86400000);
    
    expect(dashboard).toContain("METRICS DASHBOARD");
    expect(dashboard).toContain("routing_accuracy");
  });

  it("checks thresholds", async () => {
    const reporter = new MetricsReporter(metricsCollector);
    const alerts = await reporter.checkThresholds(86400000);
    
    // No alerts since we haven't recorded enough data
    expect(Array.isArray(alerts)).toBe(true);
  });
});

describe("Router + Coordinator Integration", () => {
  it("classifies intent correctly", async () => {
    const { classifyIntent } = await import("../../.mind/router/classifiers.js");
    
    const result = classifyIntent({ text: "aggiungi login OAuth", context: {} });
    expect(result).toBe("costruire");
    
    const result2 = classifyIntent({ text: "progetta la UI", context: {} });
    expect(result2).toBe("design-ui");
    
    const result3 = classifyIntent({ text: "fixa il bug", context: {} });
    expect(result3).toBe("fixare");
  });
});

describe("Barra Validation in Flow", () => {
  it("validates output against barra", async () => {
    const { validateOutput } = await import("../../.mind/barra/validator.js");
    const { DEFAULT_GLOBAL_BARRA } = await import("../../.mind/barra/schema.js");
    
    const testBarra = {
      global: DEFAULT_GLOBAL_BARRA,
      project: { criteria: [], antiSlop: {}, rifiuti: [] },
      merged: { 
        criteria: [
          { id: "method-declaration", rule: "every judgment declares method", verify: "schema-check" }
        ], 
        antiSlop: { naming: "test", docs: "test", microcopy: "test" }, 
        rifiuti: [] 
      },
    };
    
    // Should pass with method declaration
    const outputWithMethod = "Source: docs, Test: passes, Falsifier: if fails";
    const result1 = await import("../../.mind/barra/validator.js").then(m => m.validateOutput(outputWithMethod, {
      global: { criteria: [], antiSlop: {}, rifiuti: [] },
      project: { criteria: [], antiSlop: {}, rifiuti: [] },
      merged: { criteria: [{ id: "method-declaration", rule: "test", verify: "test" }], antiSlop: {}, rifiuti: [] }
    }));
    expect(result1.pass).toBe(true);
    
    // Should fail without method declaration
    const outputWithoutMethod = "This works fine";
    const result2 = await import("../../.mind/barra/validator.js").then(m => m.validateOutput(outputWithoutMethod, {
      global: { criteria: [], antiSlop: {}, rifiuti: [] },
      project: { criteria: [], antiSlop: {}, rifiuti: [] },
      merged: { criteria: [{ id: "method-declaration", rule: "test", verify: "test" }], antiSlop: {}, rifiuti: [] }
    }));
    expect(result2.pass).toBe(false);
  });
});

describe("Plugin Injection", () => {
  it("plugin exports correct structure", async () => {
    const plugin = await import("../../.mind/plugin/opencode-plugin-mind-v4.ts");
    expect(plugin.default.id).toBe("mind-v4");
    expect(plugin.default.name).toBe("Mind V4 Plugin");
    expect(typeof plugin.default.setup).toBe("function");
  }, 20_000);
});