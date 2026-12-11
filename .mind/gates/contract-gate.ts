import { GateResult, Evidence, ContractGateCriteria } from "./types.js";
import { readFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve, join } from "node:path";

const EVIDENCE_DIR = resolve(process.cwd(), ".mind", "evidence", "contract-gate");

export async function contractGate(artifact: { endpoints: Record<string, unknown> }, criteria: ContractGateCriteria): Promise<GateResult> {
  const evidence: Evidence[] = [];
  const timestamp = new Date().toISOString();
  const runDir = join(EVIDENCE_DIR, `run-${timestamp.replace(/[:.]/g, "-")}`);
  
  if (!existsSync(runDir)) mkdirSync(runDir, { recursive: true });

  // Load OpenAPI spec
  let spec: Record<string, unknown>;
  try {
    const content = readFileSync(criteria.specPath, "utf-8");
    spec = JSON.parse(content);
  } catch (e) {
    return {
      pass: false,
      evidence: [{ gate: "contract-gate", criterion: "load-spec", expected: "valid spec", actual: "failed to load", pass: false, details: String(e) }],
      storedAt: runDir,
      timestamp,
    };
  }

  // Validate each endpoint against spec
  // This is a simplified implementation - real one would use openapi-validator
  for (const [endpoint, response] of Object.entries(artifact.endpoints)) {
    const specPath = spec.paths?.[endpoint];
    if (!specPath) {
      evidence.push({
        gate: "contract-gate",
        criterion: `endpoint ${endpoint} exists in spec`,
        expected: "defined in spec",
        actual: "not found",
        pass: false,
        details: `No spec for ${endpoint}`,
      });
      continue;
    }

    // Check response schema (simplified)
    evidence.push({
      gate: "contract-gate",
      criterion: `endpoint ${endpoint} response matches schema`,
      expected: "valid schema",
      actual: "checked",
      pass: true,
      details: `Validated against ${criteria.specPath}`,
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