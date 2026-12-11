export interface MetricDef {
  name: string;
  type: "counter" | "gauge" | "histogram";
  description: string;
  threshold?: { warning: number; critical: number };
  /** Which direction is healthy. Rates are "high"; error/count metrics are "low". */
  betterWhen?: "high" | "low";
  labels?: string[];
}

export interface MetricEvent {
  name: string;
  value: number;
  labels: Record<string, string>;
  timestamp: number;
}

export const METRIC_DEFINITIONS: MetricDef[] = [
  {
    name: "routing_accuracy",
    type: "gauge",
    description: "Percentage of correct routing decisions",
    threshold: { warning: 90, critical: 80 },
    betterWhen: "high",
    labels: ["intent"],
  },
  {
    name: "skill_usage_rate",
    type: "gauge",
    description: "Percentage of turns with skill activation",
    threshold: { warning: 60, critical: 40 },
    betterWhen: "high",
  },
  {
    name: "consecutive_no_skill",
    type: "counter",
    description: "Consecutive turns without skill activation",
    threshold: { warning: 3, critical: 5 },
    betterWhen: "low",
  },
  {
    name: "rejection_rate",
    type: "gauge",
    description: "Percentage of deliveries rejected",
    threshold: { warning: 20, critical: 35 },
    betterWhen: "low",
  },
  {
    name: "gate_pass_rate",
    type: "gauge",
    description: "Percentage of gates passing",
    threshold: { warning: 95, critical: 90 },
    betterWhen: "high",
  },
  {
    name: "model_fit_accuracy",
    type: "gauge",
    description: "Predicted vs actual VRAM/sec error percentage",
    threshold: { warning: 20, critical: 35 },
    betterWhen: "low",
  },
  {
    name: "pipeline_duration_seconds",
    type: "histogram",
    description: "Time to complete pipeline",
    labels: ["pipeline", "stage"],
  },
  {
    name: "subagent_parallel_count",
    type: "gauge",
    description: "Number of parallel subagents",
    threshold: { warning: 3, critical: 4 },
    betterWhen: "low",
  },
];

export function getMetricDef(name: string): MetricDef | undefined {
  return METRIC_DEFINITIONS.find(m => m.name === name);
}