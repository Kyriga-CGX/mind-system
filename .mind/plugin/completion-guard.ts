/**
 * Completion guard.
 *
 * A stage cannot be marked DONE by writing a state file unless that stage
 * carries evidence (a gate artifact). This is the runtime enforcement the old
 * plugin only logged as a stub.
 */

export class UngatedCompletionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UngatedCompletionError";
  }
}

const DONE = /^(done|complete|completed|passed|pass)$/i;

function evidenceOf(value: Record<string, unknown>): unknown[] {
  const candidates = [value.evidence, value.stageEvidence, value.gatesPassed, value.artifact];
  for (const candidate of candidates) {
    if (Array.isArray(candidate)) {
      const nonEmpty = candidate.filter((entry) => entry !== undefined && entry !== null);
      if (nonEmpty.length > 0) return nonEmpty;
      continue;
    }
    if (typeof candidate === "string" || typeof candidate === "number") {
      if (String(candidate).trim().length > 0) return [candidate];
      continue;
    }
    if (candidate && typeof candidate === "object") {
      if (Object.keys(candidate as Record<string, unknown>).length > 0) return [candidate];
    }
  }
  return [];
}

function checkStageRecord(record: Record<string, unknown>, label: string): void {
  const status = record.status;
  if (typeof status !== "string" || !DONE.test(status)) return;
  if (evidenceOf(record).length === 0) {
    throw new UngatedCompletionError(
      `Stage '${label}' marked ${status} without gate evidence`
    );
  }
}

/**
 * Throws when a pipeline-like JSON payload claims completion without evidence.
 * Non-state payloads are ignored.
 */
export function assertNoUngatedDone(payload: unknown, label = "state"): void {
  if (!payload || typeof payload !== "object") return;
  const object = payload as Record<string, unknown>;

  if (typeof object.stage === "string") {
    checkStageRecord(object, object.stage);
  }

  if (Array.isArray(object.stages)) {
    for (const entry of object.stages) {
      if (entry && typeof entry === "object") {
        const record = entry as Record<string, unknown>;
        const name = typeof record.name === "string" ? record.name : label;
        checkStageRecord(record, name);
      }
    }
  }

  if (object.stages && typeof object.stages === "object" && !Array.isArray(object.stages)) {
    for (const [name, entry] of Object.entries(object.stages as Record<string, unknown>)) {
      if (entry && typeof entry === "object") {
        checkStageRecord(entry as Record<string, unknown>, name);
      }
    }
  }
}

function extractContent(input: unknown): string | null {
  if (typeof input === "string") return input;
  if (!input || typeof input !== "object") return null;
  const record = input as Record<string, unknown>;
  for (const key of ["content", "text", "newString"]) {
    if (typeof record[key] === "string") return record[key] as string;
  }
  return null;
}

function extractPath(input: unknown): string | null {
  if (!input || typeof input !== "object") return null;
  const record = input as Record<string, unknown>;
  for (const key of ["filePath", "path", "filename"]) {
    if (typeof record[key] === "string") return record[key] as string;
  }
  return null;
}

/**
 * Called by the plugin before write/edit. Only state-like JSON is inspected.
 */
export function assertToolCompletionAllowed(tool: string, input: unknown): void {
  if (tool !== "write" && tool !== "edit") return;

  const path = extractPath(input) ?? "";
  const content = extractContent(input);
  if (!content) return;

  const looksLikeState =
    /(^|[\\/])state\.json$/i.test(path) ||
    /(^|[\\/])\.mind[\\/]/.test(path) ||
    /"stage"\s*:/.test(content) ||
    /"gatesPassed"\s*:/.test(content);

  if (!looksLikeState) return;

  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    return;
  }

  assertNoUngatedDone(parsed, path || "state");
}
