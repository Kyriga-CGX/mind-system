import { GateResult, Evidence, PerformanceGateCriteria } from "./types.js";
import { readFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve, join } from "node:path";

const EVIDENCE_DIR = resolve(process.cwd(), ".mind", "evidence", "performance-gate");

export async function performanceGate(artifact: { metrics: Record<string, number> }, criteria: PerformanceGateCriteria): Promise<GateResult> {
  const evidence: Evidence[] = [];
  const timestamp = new Date().toISOString();
  const runDir = join(EVIDENCE_DIR, `run-${timestamp.replace(/[:.]/g, "-")}`);
  
  if (!existsSync(runDir)) mkdirSync(runDir, { recursive: true });

  // Load baseline
  let baseline: Record<string, number>;
  try {
    const content = readFileSync(criteria.baselinePath, "utf-8");
    baseline = JSON.parse(content);
  } catch (e) {
    return {
      pass: false,
      evidence: [{ gate: "performance-gate", criterion: "load baseline", expected: "valid baseline", actual: "failed", pass: false, details: String(e) }],
      storedAt: runDir,
      timestamp,
    };
  }

  // Compare each metric against budget
  for (const [metric, budget] of Object.entries(criteria.budgets)) {
    const current = artifact.metrics[metric];
    const base = baseline[metric];
    
    if (current === undefined) {
      evidence.push({
        gate: "performance-gate",
        criterion: `metric ${metric} measured`,
        expected: "number",
        actual: "undefined",
        pass: false,
        details: `Metric ${metric} not in artifact`,
      });
      continue;
    }

    const pass = current <= budget;
    const regression = base !== undefined ? ((current - base) / base) * 100 : 0;
    
    evidence.push({
      gate: "performance-gate",
      criterion: `${metric} within budget`,
      expected: `<= ${budget}`,
      actual: current,
      pass,
      details: `Baseline: ${base ?? "N/A"}, Regression: ${regression.toFixed(1)}%`,
    });
  }

  const result: GateResult = {
    pass: evidence.every(e => e.pass),
    evidence,
    storedAt: runDir,
    timestamp,
  };

  writeFileSync(join(runDir, "result.json"), JSON.stringify(result, null, 2));
  return result;
}