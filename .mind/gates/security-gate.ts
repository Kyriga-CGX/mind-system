import { GateResult, Evidence, SecurityGateCriteria, SecurityFinding } from "./types.js";
import { readFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve, join } from "node:path";

const EVIDENCE_DIR = resolve(process.cwd(), ".mind", "evidence", "security-gate");

export async function securityGate(artifact: { findings: SecurityFinding[] }, criteria: SecurityGateCriteria): Promise<GateResult> {
  const evidence: Evidence[] = [];
  const timestamp = new Date().toISOString();
  const runDir = join(EVIDENCE_DIR, `run-${timestamp.replace(/[:.]/g, "-")}`);
  
  if (!existsSync(runDir)) mkdirSync(runDir, { recursive: true });

  // Load threat model
  let threatModel: Record<string, unknown>;
  try {
    const content = readFileSync(criteria.threatModelPath, "utf-8");
    threatModel = JSON.parse(content);
  } catch (e) {
    return {
      pass: false,
      evidence: [{ gate: "security-gate", criterion: "load threat model", expected: "valid model", actual: "failed", pass: false, details: String(e) }],
      storedAt: runDir,
      timestamp,
    };
  }

  // Reproduce each finding
  for (const finding of criteria.findings) {
    const artifactFinding = artifact.findings.find(f => f.id === finding.id);
    
    if (!artifactFinding) {
      evidence.push({
        gate: "security-gate",
        criterion: `finding ${finding.id} present in artifact`,
        expected: "found",
        actual: "missing",
        pass: false,
        details: `Finding ${finding.id} not in artifact`,
      });
      continue;
    }

    // In real implementation, run reproduction steps
    // For now, check if finding was marked as reproduced
    const reproduced = artifactFinding.reproduced === true;
    
    evidence.push({
      gate: "security-gate",
      criterion: `finding ${finding.id} (${finding.severity}) reproduced`,
      expected: "reproduced",
      actual: reproduced ? "reproduced" : "not reproduced",
      pass: reproduced,
      details: finding.description,
    });
  }

  // Check severity thresholds
  const criticalHigh = criteria.findings.filter(f => f.severity === "critical" || f.severity === "high");
  const allReproduced = criticalHigh.every(f => artifact.findings.find(a => a.id === f.id)?.reproduced);

  const result: GateResult = {
    pass: allReproduced,
    evidence,
    storedAt: runDir,
    timestamp,
  };

  writeFileSync(join(runDir, "result.json"), JSON.stringify(result, null, 2));
  return result;
}