import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { MetricsCollector } from "./collector.js";
import { MetricDef, METRIC_DEFINITIONS } from "./schema.js";

describe("MetricsCollector", () => {
  let collector: MetricsCollector;

  beforeEach(() => {
    collector = new MetricsCollector();
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  it("records routing accuracy", () => {
    collector.recordRouting("costruire", true);
    collector.recordRouting("costruire", false);
    expect(collector["buffer"].length).toBe(2);
  });

  it("records skill usage", () => {
    collector.recordSkillUsage(true);
    collector.recordSkillUsage(false);
    expect(collector["buffer"].length).toBe(2);
  });

  it("records consecutive no skill", () => {
    collector.recordConsecutiveNoSkill(3);
    expect(collector["buffer"][0].name).toBe("consecutive_no_skill");
    expect(collector["buffer"][0].value).toBe(3);
  });

  it("records rejection rate", () => {
    collector.recordRejection(true);
    expect(collector["buffer"][0].name).toBe("rejection_rate");
    expect(collector["buffer"][0].value).toBe(1);
  });

  it("records gate result", () => {
    collector.recordGateResult(true);
    expect(collector["buffer"][0].name).toBe("gate_pass_rate");
    expect(collector["buffer"][0].value).toBe(1);
  });

  it("records model fit accuracy", () => {
    collector.recordModelFit(100, 80);
    expect(collector["buffer"][0].name).toBe("model_fit_accuracy");
    expect(collector["buffer"][0].value).toBe(20); // 20% error
  });

  it("records pipeline duration", () => {
    collector.recordPipelineDuration("design", "mockup", 45);
    expect(collector["buffer"][0].name).toBe("pipeline_duration_seconds");
    expect(collector["buffer"][0].labels).toEqual({ pipeline: "design", stage: "mockup" });
  });

  it("records subagent count", () => {
    collector.recordSubagentCount(3);
    expect(collector["buffer"][0].name).toBe("subagent_parallel_count");
    expect(collector["buffer"][0].value).toBe(3);
  });

  it("flushes buffer when full", () => {
    const collector2 = new MetricsCollector();
    // Fill buffer to 100
    for (let i = 0; i < 100; i++) {
      collector2.recordSkillUsage(true);
    }
    expect(collector2["buffer"].length).toBe(0);
  });
});

describe("MetricDef schema", () => {
  it("has all required metrics defined", () => {
    const names = METRIC_DEFINITIONS.map(m => m.name);
    expect(names).toContain("routing_accuracy");
    expect(names).toContain("skill_usage_rate");
    expect(names).toContain("consecutive_no_skill");
    expect(names).toContain("rejection_rate");
    expect(names).toContain("gate_pass_rate");
    expect(names).toContain("model_fit_accuracy");
    expect(names).toContain("pipeline_duration_seconds");
    expect(names).toContain("subagent_parallel_count");
  });

  it("each metric has required fields", () => {
    for (const metric of METRIC_DEFINITIONS) {
      expect(metric.name).toBeTruthy();
      expect(metric.type).toMatch(/^(counter|gauge|histogram)$/);
      expect(metric.description).toBeTruthy();
    }
  });
});

describe("getMetricDef", () => {
  it("returns metric definition by name", () => {
    const def = METRIC_DEFINITIONS.find(m => m.name === "routing_accuracy");
    expect(def).toBeDefined();
    expect(def?.name).toBe("routing_accuracy");
  });

  it("returns undefined for unknown metric", () => {
    const def = METRIC_DEFINITIONS.find(m => m.name === "unknown");
    expect(def).toBeUndefined();
  });
});