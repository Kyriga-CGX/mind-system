import { resolve, dirname } from "node:path";
import { appendFileSync, existsSync, readFileSync, mkdirSync, statSync } from "node:fs";
import { MetricEvent, MetricDef, METRIC_DEFINITIONS, getMetricDef } from "./schema.js";

export interface MetricSnapshot {
  name: string;
  value: number;
  labels: Record<string, string>;
  timestamp: number;
  threshold?: { warning: number; critical: number };
  status: "ok" | "warning" | "critical";
}

export class MetricsCollector {
  private dbPath: string;
  private buffer: MetricEvent[] = [];
  private flushInterval: NodeJS.Timeout | null = null;
  private inMemoryStore: MetricEvent[] = [];
  private persistedCache: { mtimeMs: number; size: number; events: MetricEvent[] } | null = null;

  constructor(dbPath?: string) {
    this.dbPath = dbPath || resolve(process.cwd(), ".mind", "metrics.jsonl");
  }

  async initialize(): Promise<void> {
    // Flush buffer every 30 seconds
    this.flushInterval = setInterval(() => this.flush(), 30000);
  }

  record(event: MetricEvent): void {
    this.buffer.push(event);
    this.inMemoryStore.push(event);
    if (this.buffer.length >= 100) this.flush();
  }

  recordRouting(intent: string, correct: boolean): void {
    this.record({ name: "routing_accuracy", value: correct ? 100 : 0, labels: { intent }, timestamp: Date.now() });
  }

  recordSkillUsage(used: boolean): void {
    this.record({ name: "skill_usage_rate", value: used ? 100 : 0, labels: {}, timestamp: Date.now() });
  }

  recordConsecutiveNoSkill(count: number): void {
    this.record({ name: "consecutive_no_skill", value: count, labels: {}, timestamp: Date.now() });
  }

  recordRejection(rejected: boolean): void {
    this.record({ name: "rejection_rate", value: rejected ? 100 : 0, labels: {}, timestamp: Date.now() });
  }

  recordGateResult(passed: boolean): void {
    this.record({ name: "gate_pass_rate", value: passed ? 100 : 0, labels: {}, timestamp: Date.now() });
  }

  recordModelFit(predicted: number, actual: number): void {
    const errorPct = predicted > 0 ? Math.abs((predicted - actual) / predicted) * 100 : 0;
    this.record({ name: "model_fit_accuracy", value: errorPct, labels: {}, timestamp: Date.now() });
  }

  recordPipelineDuration(pipeline: string, stage: string, seconds: number): void {
    this.record({ name: "pipeline_duration_seconds", value: seconds, labels: { pipeline, stage }, timestamp: Date.now() });
  }

  recordSubagentCount(count: number): void {
    this.record({ name: "subagent_parallel_count", value: count, labels: {}, timestamp: Date.now() });
  }

  /**
   * Append pending events as JSON lines. The old flush dropped the buffer: a new
   * process (metrics-report) always saw an empty dashboard.
   */
  async flush(): Promise<void> {
    if (this.buffer.length === 0) return;
    const events = this.buffer.splice(0, this.buffer.length);

    const dir = dirname(this.dbPath);
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    const lines = events.map((event) => JSON.stringify(event)).join("\n") + "\n";
    appendFileSync(this.dbPath, lines, "utf-8");
    this.persistedCache = null;
  }

  private readPersisted(): MetricEvent[] {
    if (!existsSync(this.dbPath)) return [];
    try {
      const stats = statSync(this.dbPath);
      if (
        this.persistedCache &&
        this.persistedCache.mtimeMs === stats.mtimeMs &&
        this.persistedCache.size === stats.size
      ) {
        return this.persistedCache.events;
      }
      const events: MetricEvent[] = [];
      for (const line of readFileSync(this.dbPath, "utf-8").split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        try {
          events.push(JSON.parse(trimmed) as MetricEvent);
        } catch {
          // Ignore one corrupt line; the rest of the log is still useful.
        }
      }
      this.persistedCache = { mtimeMs: stats.mtimeMs, size: stats.size, events };
      return events;
    } catch {
      return [];
    }
  }

  async query(name: string, sinceMs: number = 86400000): Promise<MetricEvent[]> {
    const since = Date.now() - sinceMs;
    const persisted = this.readPersisted();
    const pending = this.buffer;
    return [...persisted, ...pending]
      .filter((event) => event.name === name && event.timestamp > since)
      .sort((a, b) => a.timestamp - b.timestamp);
  }

  async getSnapshot(name: string, sinceMs: number = 86400000): Promise<MetricSnapshot | null> {
    const events = await this.query(name, sinceMs);
    if (events.length === 0) return null;
    
    const def = getMetricDef(name);
    const latest = events[events.length - 1];
    const avg = events.reduce((sum, e) => sum + e.value, 0) / events.length;
    
    let status: "ok" | "warning" | "critical" = "ok";
    if (def?.threshold) {
      if (def.betterWhen === "high") {
        if (avg < def.threshold.critical) status = "critical";
        else if (avg < def.threshold.warning) status = "warning";
      } else {
        if (avg >= def.threshold.critical) status = "critical";
        else if (avg >= def.threshold.warning) status = "warning";
      }
    }
    
    return {
      name,
      value: avg,
      labels: latest.labels,
      timestamp: latest.timestamp,
      threshold: def?.threshold,
      status,
    };
  }

  async getAllSnapshots(sinceMs: number = 86400000): Promise<MetricSnapshot[]> {
    const snapshots: MetricSnapshot[] = [];
    for (const def of METRIC_DEFINITIONS) {
      const snapshot = await this.getSnapshot(def.name, sinceMs);
      if (snapshot) snapshots.push(snapshot);
    }
    return snapshots;
  }

  async close(): Promise<void> {
    if (this.flushInterval) clearInterval(this.flushInterval);
    await this.flush();
  }
}

export const metricsCollector = new MetricsCollector();
