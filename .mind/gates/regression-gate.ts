import { GateResult, Evidence, RegressionGateCriteria } from "./types.js";
import { readFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve, join } from "node:path";

const EVIDENCE_DIR = resolve(process.cwd(), ".mind", "evidence", "regression-gate");

export async function regressionGate(artifact: { testResults: Record<string, unknown> }, criteria: RegressionGateCriteria): Promise<GateResult> {
  const evidence: Evidence[] = [];
  const timestamp = new Date().toISOString();
  const runDir = join(EVIDENCE_DIR, `run-${timestamp.replace(/[:.]/g, "-")}`);
  
  if (!existsSync(runDir)) mkdirSync(runDir, { recursive: true });

  // In real implementation, run the test command and compare
  // For now, simulate by loading baseline test results
  let baseline: Record<string, unknown>;
  try {
    const content = readFileSync(criteria.baselinePath, "utf-8");
    baseline = JSON.parse(content);
  } catch (e) {
    return {
      pass: false,
      evidence: [{ gate: "regression-gate", criterion: "load baseline", expected: "valid baseline", actual: "failed", pass: false, details: String(e) }],
      storedAt: runDir,
      timestamp,
    };
  }

  // Compare test results
  const current = artifact.testResults;
  const allTests = new Set([...Object.keys(current), ...Object.keys(baseline)]);

  for (const test of allTests) {
    const curr = current[test];
    const base = baseline[test];
    
    if (curr === undefined && base !== undefined) {
      evidence.push({
        gate: "regression-gate",
        criterion: `test ${test} still runs`,
        expected: "pass",
        actual: "missing",
        pass: false,
        details: `Test was in baseline but not in current run`,
      });
      continue;
    }
    
    if (base === undefined && curr !== undefined) {
      evidence.push({
        gate: "regression-gate",
        criterion: `new test ${test} passes`,
        expected: "pass",
        actual: curr,
        pass: true,
        details: `New test added`,
      });
      continue;
    }
    
    // Both exist - compare
    const pass = JSON.stringify(curr) === JSON.stringify(base);
    evidence.push({
      gate: "regression-gate",
      criterion: `test ${test} result unchanged`,
      expected: base,
      actual: curr,
      pass,
      details: pass ? "No regression" : "Test result changed",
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