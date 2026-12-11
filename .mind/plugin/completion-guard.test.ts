import { describe, it, expect } from "vitest";
import {
  assertNoUngatedDone,
  assertToolCompletionAllowed,
  UngatedCompletionError,
} from "./completion-guard.js";

describe("assertNoUngatedDone", () => {
  it("throws when a stage is DONE with no evidence", () => {
    expect(() =>
      assertNoUngatedDone({ stage: "game-boot", status: "DONE", gatesPassed: [], stageEvidence: {} })
    ).toThrow(UngatedCompletionError);
  });

  it("accepts a stage with stage evidence", () => {
    expect(() =>
      assertNoUngatedDone({
        stage: "game-boot",
        status: "DONE",
        stageEvidence: { "game-boot": [{ gate: "playable", artifact: { frames: 2 } }] },
      })
    ).not.toThrow();
  });

  it("checks stages arrays", () => {
    expect(() =>
      assertNoUngatedDone({
        stages: [
          { name: "game-boot", status: "DONE" },
          { name: "game-movement", status: "PENDING" },
        ],
      })
    ).toThrow(/game-boot/);
  });

  it("ignores payloads that are not pipeline state", () => {
    expect(() => assertNoUngatedDone({ title: "notes", status: "DONE" })).not.toThrow();
  });
});

describe("assertToolCompletionAllowed", () => {
  it("blocks writing a DONE state without evidence", () => {
    expect(() =>
      assertToolCompletionAllowed("write", {
        filePath: ".mind/plan/state.json",
        content: JSON.stringify({ stage: "game-boot", status: "DONE", gatesPassed: [] }),
      })
    ).toThrow(/gate evidence/);
  });

  it("allows evidence-backed state", () => {
    expect(() =>
      assertToolCompletionAllowed("write", {
        filePath: ".mind/plan/state.json",
        content: JSON.stringify({
          stage: "game-boot",
          status: "DONE",
          evidence: [{ gate: "playable", status: "PASS" }],
        }),
      })
    ).not.toThrow();
  });

  it("ignores non-state text and non write/edit tools", () => {
    expect(() =>
      assertToolCompletionAllowed("write", { filePath: "src/app.ts", content: "export const x = 1" })
    ).not.toThrow();
    expect(() =>
      assertToolCompletionAllowed("bash", {
        command: "echo state",
        content: JSON.stringify({ stage: "x", status: "DONE" }),
      })
    ).not.toThrow();
  });
});
