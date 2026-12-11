import { randomUUID } from "node:crypto";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

export interface Budget {
  maxCalls: number;
  maxTimeMs: number;
  maxTokens: number;
}

export interface Stage {
  name: string;
  description: string;
  required: boolean;
  /** Gate required to close this stage. Falls back to the route gate. */
  gate?: string;
  acceptance?: string[];
}

export interface Gate {
  name: string;
  description?: string;
}

export interface Intent {
  value: string;
}

export interface Route {
  intent: Intent;
  stages: Stage[];
  gate: string;
  budget: Budget;
  fallback: boolean;
}

export interface ArtifactRecord {
  stage: string;
  name: string;
  content: unknown;
  timestamp: number;
}

export interface StageEvidence {
  gate: string;
  stage: string;
  artifact: Record<string, unknown>;
  timestamp: number;
}

export interface PipelineState {
  intent: string;
  stage: string;
  gatesPassed: string[];
  artifacts: Record<string, Record<string, unknown>>;
  decisions: Record<string, unknown>;
  budget: Budget;
  planId: string;
  /** Evidence per stage. A stage without an entry was never closed. */
  stageEvidence?: Record<string, StageEvidence[]>;
}

export interface StageTransition {
  from: string;
  to: string;
  gate: string;
  timestamp: number;
}

const COMPLETE = "complete";

export interface RouteShape {
  intent: string | { value: string };
  stages: Stage[];
  budget: Budget;
}

export function createInitialState(intent: string | { value: string }, route: RouteShape): PipelineState {
  const intentName = typeof intent === "string" ? intent : intent.value;
  return {
    intent: intentName,
    stage: route.stages[0].name,
    gatesPassed: [],
    artifacts: {},
    decisions: {},
    budget: route.budget,
    planId: randomUUID(),
    stageEvidence: {},
  };
}

function isEmptyArtifact(artifact: unknown): boolean {
  if (!artifact || typeof artifact !== "object") return true;
  return Object.keys(artifact as Record<string, unknown>).length === 0;
}

export class StateMachine {
  private state: PipelineState;
  private route: Route;
  private pendingGate: boolean = true;
  private artifactRecords: Map<string, ArtifactRecord> = new Map();

  constructor(route: Route) {
    this.route = route;
    this.state = createInitialState(route.intent, route);
  }

  getState(): PipelineState {
    return { ...this.state };
  }

  private expectedGateFor(stage: Stage): string {
    return stage.gate ?? this.route.gate;
  }

  private hasStageEvidence(stageName: string): boolean {
    const evidence = this.state.stageEvidence?.[stageName];
    if (evidence && evidence.length > 0) return true;
    // Backwards compatibility for states persisted before stageEvidence existed.
    return Object.keys(this.state.artifacts[stageName] ?? {}).some((key) =>
      key.startsWith("gate-")
    );
  }

  /**
   * Close the current stage with evidence.
   *
   * Passing a gate without a non-empty artifact is rejected: a stage cannot be
   * marked DONE just because a gate name was named.
   */
  passGate(gateName: string, artifactData: Record<string, unknown>): void {
    if (this.state.stage === COMPLETE || !this.pendingGate) {
      throw new Error("No gate pending");
    }

    const currentIndex = this.route.stages.findIndex((s) => s.name === this.state.stage);
    if (currentIndex === -1) {
      throw new Error("Current stage not found in route");
    }

    const currentStage = this.route.stages[currentIndex];
    if (gateName !== this.expectedGateFor(currentStage)) {
      throw new Error("Invalid gate");
    }

    if (isEmptyArtifact(artifactData)) {
      throw new Error("Gate requires evidence");
    }

    this.state.gatesPassed.push(gateName);

    if (!this.state.artifacts[this.state.stage]) {
      this.state.artifacts[this.state.stage] = {};
    }
    this.state.artifacts[this.state.stage][`gate-${gateName}`] = artifactData;

    if (!this.state.stageEvidence) this.state.stageEvidence = {};
    if (!this.state.stageEvidence[this.state.stage]) {
      this.state.stageEvidence[this.state.stage] = [];
    }
    this.state.stageEvidence[this.state.stage].push({
      gate: gateName,
      stage: this.state.stage,
      artifact: artifactData,
      timestamp: Date.now(),
    });

    if (currentIndex + 1 < this.route.stages.length) {
      this.state.stage = this.route.stages[currentIndex + 1].name;
      this.pendingGate = true;
    } else {
      this.state.stage = COMPLETE;
      this.pendingGate = false;
    }
  }

  isComplete(): boolean {
    return this.state.stage === COMPLETE;
  }

  writeArtifact(artifact: ArtifactRecord): void {
    if (!this.state.artifacts[artifact.stage]) {
      this.state.artifacts[artifact.stage] = {};
    }
    this.state.artifacts[artifact.stage][artifact.name] = artifact.content;
    this.artifactRecords.set(`${artifact.stage}:${artifact.name}`, artifact);
    this.pendingGate = true;
  }

  readArtifact(stage: string, name: string): ArtifactRecord | undefined {
    const key = `${stage}:${name}`;
    const record = this.artifactRecords.get(key);
    if (record) return record;
    const content = this.state.artifacts[stage]?.[name];
    if (content === undefined) return undefined;
    return { stage, name, content, timestamp: Date.now() };
  }

  listArtifacts(stage: string): ArtifactRecord[] {
    const stageArtifacts = this.state.artifacts[stage] || {};
    const records: ArtifactRecord[] = [];
    for (const name of Object.keys(stageArtifacts)) {
      const key = `${stage}:${name}`;
      const record = this.artifactRecords.get(key);
      if (record) {
        records.push(record);
      } else {
        records.push({ stage, name, content: stageArtifacts[name], timestamp: Date.now() });
      }
    }
    return records;
  }

  recordDecision(key: string, value: unknown): void {
    this.state.decisions[key] = value;
  }

  getDecision(key: string): unknown {
    return this.state.decisions[key];
  }

  /**
   * Move to a later stage without closing it. Every required stage in between
   * must already carry evidence; otherwise the transition is rejected.
   */
  transitionTo(stageName: string): void {
    const stageIndex = this.route.stages.findIndex((s) => s.name === stageName);
    if (stageIndex === -1) {
      throw new Error("Stage not in route");
    }

    if (this.state.stage === COMPLETE) {
      throw new Error("Pipeline already complete");
    }

    const currentIndex = this.route.stages.findIndex((s) => s.name === this.state.stage);
    if (currentIndex === -1) {
      throw new Error("Current stage not found");
    }

    for (let i = currentIndex + 1; i < stageIndex; i++) {
      const skipped = this.route.stages[i];
      if (skipped.required && !this.hasStageEvidence(skipped.name)) {
        throw new Error("Cannot skip required stage");
      }
    }

    this.state.stage = stageName;
    this.pendingGate = true;
  }

  saveToFile(filePath: string): void {
    const dir = dirname(filePath);
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true });
    }
    writeFileSync(filePath, JSON.stringify(this.state, null, 2));
  }

  static loadFromFile(filePath: string, route: Route): StateMachine {
    if (!existsSync(filePath)) {
      throw new Error("State file not found");
    }
    const content = readFileSync(filePath, "utf-8");
    const state = JSON.parse(content) as PipelineState;
    const machine = new StateMachine(route);
    machine.state = state;
    const currentIndex = route.stages.findIndex((s) => s.name === state.stage);
    machine.pendingGate = state.stage !== COMPLETE && currentIndex >= 0;
    return machine;
  }
}
