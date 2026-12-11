import { randomUUID } from "node:crypto";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";

export interface Budget {
  maxCalls: number;
  maxTimeMs: number;
  maxTokens: number;
}

export interface Stage {
  name: string;
  description: string;
  required: boolean;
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

export interface PipelineState {
  intent: string;
  stage: string;
  gatesPassed: string[];
  artifacts: Record<string, Record<string, unknown>>;
  decisions: Record<string, unknown>;
  budget: Budget;
  planId: string;
}

export interface StageTransition {
  from: string;
  to: string;
  gate: string;
  timestamp: number;
}

export function createInitialState(intent: string, route: Route): PipelineState {
  return {
    intent,
    stage: route.stages[0].name,
    gatesPassed: [],
    artifacts: {},
    decisions: {},
    budget: route.budget,
    planId: randomUUID(),
  };
}

export class StateMachine {
  private state: PipelineState;
  private route: Route;
  private pendingGate: boolean = true; // Start with gate pending at first stage
  private artifactRecords: Map<string, ArtifactRecord> = new Map(); // key: "stage:name"

  constructor(route: Route) {
    this.route = route;
    this.state = createInitialState(route.intent.value, route);
  }

  getState(): PipelineState {
    return { ...this.state };
  }

  passGate(gateName: string, artifactData: Record<string, unknown>): void {
    if (gateName !== this.route.gate) {
      throw new Error("Invalid gate");
    }

    if (!this.pendingGate) {
      throw new Error("No gate pending");
    }

    this.state.gatesPassed.push(gateName);
    
    // Find current stage index
    const currentIndex = this.route.stages.findIndex(s => s.name === this.state.stage);
    if (currentIndex === -1) {
      throw new Error("Current stage not found in route");
    }

    // Store artifact for the completed stage
    if (!this.state.artifacts[this.state.stage]) {
      this.state.artifacts[this.state.stage] = {};
    }
    this.state.artifacts[this.state.stage][`gate-${gateName}`] = artifactData;

    // Advance to next stage
    if (currentIndex + 1 < this.route.stages.length) {
      this.state.stage = this.route.stages[currentIndex + 1].name;
      this.pendingGate = true; // Next stage also has a gate pending
    } else {
      this.state.stage = "complete";
      this.pendingGate = false;
    }
  }

  isComplete(): boolean {
    return this.state.stage === "complete";
  }

  writeArtifact(artifact: ArtifactRecord): void {
    if (!this.state.artifacts[artifact.stage]) {
      this.state.artifacts[artifact.stage] = {};
    }
    // Store content directly in state.artifacts for getState()
    this.state.artifacts[artifact.stage][artifact.name] = artifact.content;
    // Keep full record for readArtifact/listArtifacts
    this.artifactRecords.set(`${artifact.stage}:${artifact.name}`, artifact);
    this.pendingGate = true; // After doing work, gate is pending
  }

  readArtifact(stage: string, name: string): ArtifactRecord | undefined {
    const key = `${stage}:${name}`;
    const record = this.artifactRecords.get(key);
    if (record) return record;
    // Fallback: construct from state.artifacts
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

  transitionTo(stageName: string): void {
    const stageIndex = this.route.stages.findIndex(s => s.name === stageName);
    if (stageIndex === -1) {
      throw new Error("Stage not in route");
    }

    const currentIndex = this.route.stages.findIndex(s => s.name === this.state.stage);
    if (currentIndex === -1 && this.state.stage !== "complete") {
      throw new Error("Current stage not found");
    }

    // Check for skipping required stages
    for (let i = currentIndex + 1; i < stageIndex; i++) {
      if (this.route.stages[i].required && !this.state.gatesPassed.includes(this.route.gate)) {
        throw new Error("Cannot skip required stage");
      }
    }

    this.state.stage = stageName;
    this.pendingGate = true;
  }

  // Persistence methods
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
    const currentIndex = route.stages.findIndex(s => s.name === state.stage);
    machine.pendingGate = currentIndex > 0 && currentIndex < route.stages.length;
    return machine;
  }
}