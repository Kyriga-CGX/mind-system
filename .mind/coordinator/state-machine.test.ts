import { describe, it, expect, beforeEach, vi } from "vitest";
import { 
  PipelineState, 
  StateMachine, 
  StageTransition, 
  ArtifactRecord,
  createInitialState 
} from "./state-machine.js";
import { Route, Stage, Gate, Budget, Intent } from "../router/types.js";

describe("StateMachine", () => {
  let machine: StateMachine;
  const testRoute: Route = {
    intent: "costruire" as Intent,
    stages: [
      { name: "mind-brainstorming", description: "Esplora intenti", required: true },
      { name: "mind-planning", description: "Piano implementazione", required: true },
      { name: "mind-implementation", description: "Implementa feature", required: true },
      { name: "mind-verification", description: "Verifica build/test", required: true },
    ],
    gate: "verification",
    budget: { maxCalls: 50, maxTimeMs: 300000, maxTokens: 100000 },
    fallback: false,
  };

  beforeEach(() => {
    machine = new StateMachine(testRoute);
  });

  describe("createInitialState", () => {
    it("creates state with correct initial values", () => {
      const state = createInitialState("costruire" as Intent, testRoute);
      
      expect(state.intent).toBe("costruire");
      expect(state.stage).toBe("mind-brainstorming");
      expect(state.gatesPassed).toEqual([]);
      expect(state.artifacts).toEqual({});
      expect(state.decisions).toEqual({});
      expect(state.budget).toEqual(testRoute.budget);
      expect(state.planId).toBeDefined();
    });

    it("generates unique planId per call", () => {
      const state1 = createInitialState("costruire" as Intent, testRoute);
      const state2 = createInitialState("costruire" as Intent, testRoute);
      expect(state1.planId).not.toBe(state2.planId);
    });
  });

  describe("state transitions", () => {
    it("starts at first stage", () => {
      const state = machine.getState();
      expect(state.stage).toBe("mind-brainstorming");
    });

    it("advances to next stage after gate passes", () => {
      let state = machine.getState();
      expect(state.stage).toBe("mind-brainstorming");

      machine.passGate("verification", { brainstormingResult: "done" });
      state = machine.getState();
      expect(state.stage).toBe("mind-planning");
      expect(state.gatesPassed).toContain("verification");
    });

    it("advances through all stages sequentially", () => {
      machine.passGate("verification", { step1: "done" });
      expect(machine.getState().stage).toBe("mind-planning");

      machine.passGate("verification", { step2: "done" });
      expect(machine.getState().stage).toBe("mind-implementation");

      machine.passGate("verification", { step3: "done" });
      expect(machine.getState().stage).toBe("mind-verification");
    });

    it("marks pipeline complete after final gate", () => {
      machine.passGate("verification", { step1: "done" }); // brainstorming -> planning
      machine.passGate("verification", { step2: "done" }); // planning -> implementation
      machine.passGate("verification", { step3: "done" }); // implementation -> verification
      machine.passGate("verification", { step4: "done" }); // verification -> complete
      
      expect(machine.isComplete()).toBe(true);
      expect(machine.getState().stage).toBe("complete");
    });

    it("rejects invalid gate for current stage", () => {
      expect(() => machine.passGate("auth", {})).toThrow("Invalid gate");
    });

    it("rejects a gate with no evidence", () => {
      // A stage cannot be closed by naming a gate: an artifact is required.
      expect(() => machine.passGate("verification", {})).toThrow("Gate requires evidence");
    });
  });

  describe("evidence and stage gates", () => {
    it("records evidence and advances when an artifact is provided", () => {
      machine.passGate("verification", { requirements: ["auth"] });
      const state = machine.getState();
      expect(state.stage).toBe("mind-planning");
      expect(state.stageEvidence?.["mind-brainstorming"]).toHaveLength(1);
      expect(state.stageEvidence?.["mind-brainstorming"][0].artifact).toEqual({
        requirements: ["auth"],
      });
    });

    it("does not let a previous gate skip a required stage", () => {
      machine.passGate("verification", { step1: "done" });
      // Now at mind-planning. Jumping to verification would skip the required
      // mind-implementation stage, which has no evidence yet.
      expect(() => machine.transitionTo("mind-verification")).toThrow(
        "Cannot skip required stage"
      );
    });

    it("uses the per-stage gate when declared", () => {
      const routeWithStageGate: Route = {
        ...testRoute,
        intent: "gioco" as Intent,
        stages: [
          { name: "game-boot", description: "boot", required: true, gate: "playable" },
          { name: "game-movement", description: "move", required: true, gate: "playable" },
        ],
        gate: "playable",
      };
      const gameMachine = new StateMachine(routeWithStageGate);
      expect(() => gameMachine.passGate("verification", { ok: true })).toThrow("Invalid gate");
      gameMachine.passGate("playable", { frames: 10 });
      expect(gameMachine.getState().stage).toBe("game-movement");
    });

    it("rejects any gate after completion", () => {
      machine.passGate("verification", { s1: "done" });
      machine.passGate("verification", { s2: "done" });
      machine.passGate("verification", { s3: "done" });
      machine.passGate("verification", { s4: "done" });
      expect(machine.isComplete()).toBe(true);
      expect(() => machine.passGate("verification", { s5: "done" })).toThrow(
        "No gate pending"
      );
    });
  });

  describe("artifacts", () => {
    it("writes and reads artifacts", () => {
      const artifact: ArtifactRecord = {
        stage: "mind-brainstorming",
        name: "requirements",
        content: { features: ["auth", "api"] },
        timestamp: Date.now(),
      };

      machine.writeArtifact(artifact);
      const read = machine.readArtifact("mind-brainstorming", "requirements");
      
      expect(read).toEqual(artifact);
    });

    it("returns undefined for missing artifact", () => {
      const read = machine.readArtifact("mind-brainstorming", "nonexistent");
      expect(read).toBeUndefined();
    });

    it("lists all artifacts for a stage", () => {
      machine.writeArtifact({ stage: "mind-brainstorming", name: "req1", content: {}, timestamp: Date.now() });
      machine.writeArtifact({ stage: "mind-brainstorming", name: "req2", content: {}, timestamp: Date.now() });
      
      const list = machine.listArtifacts("mind-brainstorming");
      expect(list).toHaveLength(2);
    });

    it("artifact persists in state", () => {
      machine.writeArtifact({ 
        stage: "mind-planning", 
        name: "plan", 
        content: { tasks: ["t1", "t2"] }, 
        timestamp: Date.now() 
      });
      
      const state = machine.getState();
      expect(state.artifacts["mind-planning"]).toBeDefined();
      expect(state.artifacts["mind-planning"]["plan"]).toEqual({ tasks: ["t1", "t2"] });
    });
  });

  describe("decisions", () => {
    it("records and retrieves decisions", () => {
      machine.recordDecision("tech-stack", { language: "typescript", framework: "react" });
      const decision = machine.getDecision("tech-stack");
      expect(decision).toEqual({ language: "typescript", framework: "react" });
    });

    it("returns undefined for missing decision", () => {
      expect(machine.getDecision("nonexistent")).toBeUndefined();
    });
  });

  describe("stage validation", () => {
    it("validates stage exists in route", () => {
      expect(() => machine.transitionTo("invalid-stage")).toThrow("Stage not in route");
    });

    it("allows transition to valid next stage", () => {
      machine.transitionTo("mind-planning");
      expect(machine.getState().stage).toBe("mind-planning");
    });

    it("prevents skipping required stages", () => {
      expect(() => machine.transitionTo("mind-implementation")).toThrow("Cannot skip required stage");
    });
  });
});

describe("PipelineState persistence", () => {
  it("serializes to JSON", () => {
    const state: PipelineState = {
      intent: "costruire",
      stage: "mind-planning",
      gatesPassed: ["verification"],
      artifacts: { "mind-brainstorming": { reqs: { features: [] } } },
      decisions: { "tech": { lang: "ts" } },
      budget: { maxCalls: 50, maxTimeMs: 300000, maxTokens: 100000 },
      planId: "test-plan-123",
    };

    const json = JSON.stringify(state);
    const parsed = JSON.parse(json);
    
    expect(parsed.intent).toBe("costruire");
    expect(parsed.stage).toBe("mind-planning");
    expect(parsed.gatesPassed).toEqual(["verification"]);
    expect(parsed.planId).toBe("test-plan-123");
  });
});