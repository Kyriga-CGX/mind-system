import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mkdtempSync, existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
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
    expect(collector["buffer"][0].value).toBe(100);
  });

  it("records gate result", () => {
    collector.recordGateResult(true);
    expect(collector["buffer"][0].name).toBe("gate_pass_rate");
    expect(collector["buffer"][0].value).toBe(100);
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
    const dir = mkdtempSync(join(tmpdir(), "mind-metrics-full-"));
    const collector2 = new MetricsCollector(join(dir, "metrics.jsonl"));
    try {
      for (let i = 0; i < 100; i++) {
        collector2.recordSkillUsage(true);
      }
      expect(collector2["buffer"].length).toBe(0);
      expect(existsSync(join(dir, "metrics.jsonl"))).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("MetricsCollector persistence", () => {
  let dir: string;
  let file: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "mind-metrics-"));
    file = join(dir, "metrics.jsonl");
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it("keeps pending events visible before flush", async () => {
    const collector = new MetricsCollector(file);
    collector.recordGateResult(true);
    const events = await collector.query("gate_pass_rate");
    expect(events).toHaveLength(1);
    expect(events[0].value).toBe(100);
  });

  it("persists flushed events and a new collector reads them", async () => {
    const writer = new MetricsCollector(file);
    writer.recordGateResult(true);
    writer.recordGateResult(false);
    await writer.flush();

    const reader = new MetricsCollector(file);
    const snapshot = await reader.getSnapshot("gate_pass_rate");
    expect(snapshot).not.toBeNull();
    expect(snapshot?.value).toBe(50);
  });

  it("treats high-is-better rates correctly", async () => {
    const writer = new MetricsCollector(file);
    writer.recordGateResult(false);
    const snapshot = await writer.getSnapshot("gate_pass_rate");
    expect(snapshot?.status).toBe("critical");

    const writer2 = new MetricsCollector(join(dir, "ok.jsonl"));
    writer2.recordGateResult(true);
    const snapshot2 = await writer2.getSnapshot("gate_pass_rate");
    expect(snapshot2?.status).toBe("ok");
  });

  it("ignores corrupt lines but keeps valid ones", async () => {
    const writer = new MetricsCollector(file);
    writer.recordSkillUsage(true);
    await writer.flush();
    const fs = await import("node:fs");
    fs.appendFileSync(file, "{not json}\n");

    const reader = new MetricsCollector(file);
    const events = await reader.query("skill_usage_rate");
    expect(events).toHaveLength(1);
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