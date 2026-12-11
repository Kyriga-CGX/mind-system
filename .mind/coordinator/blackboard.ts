import { readFileSync, writeFileSync, existsSync, mkdirSync, rmSync, readdirSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { randomUUID } from "node:crypto";
import { PipelineState, createInitialState } from "./state-machine.js";
import { Route, Stage, Budget, Intent } from "../router/types.js";

const LOCK_SUFFIX = ".lock";
const LOCK_TIMEOUT_MS = 5000;
const LOCK_POLL_INTERVAL_MS = 50;

export interface ArtifactMetadata {
  key: string;
  stage: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  version: number;
}

export interface ArtifactEntry<T = unknown> {
  data: T;
  metadata: ArtifactMetadata;
}

export class FileLock {
  private lockPath: string;
  private acquired: boolean = false;

  constructor(lockPath: string) {
    this.lockPath = lockPath;
  }

  async acquire(timeoutMs: number = LOCK_TIMEOUT_MS): Promise<boolean> {
    const startTime = Date.now();
    
    // Ensure lock directory exists
    const lockDir = dirname(this.lockPath);
    if (!existsSync(lockDir)) {
      mkdirSync(lockDir, { recursive: true });
    }
    
    while (existsSync(this.lockPath)) {
      if (Date.now() - startTime > timeoutMs) {
        return false;
      }
      await new Promise(resolve => setTimeout(resolve, LOCK_POLL_INTERVAL_MS));
    }
    
    try {
      writeFileSync(this.lockPath, process.pid.toString());
      this.acquired = true;
      return true;
    } catch {
      return false;
    }
  }

  release(): void {
    if (this.acquired && existsSync(this.lockPath)) {
      rmSync(this.lockPath);
      this.acquired = false;
    }
  }

  isAcquired(): boolean {
    return this.acquired;
  }
}

export class ArtifactStore {
  private basePath: string;

  constructor(basePath: string) {
    this.basePath = basePath;
    if (!existsSync(basePath)) {
      mkdirSync(basePath, { recursive: true });
    }
  }

  private getStageDir(stage: string): string {
    return join(this.basePath, stage);
  }

  private getArtifactPath(stage: string, name: string): string {
    return join(this.getStageDir(stage), `${name}.json`);
  }

  private getLockPath(stage: string, name: string): string {
    return join(this.getStageDir(stage), `${name}${LOCK_SUFFIX}`);
  }

  private async acquireLock(stage: string, name: string): Promise<FileLock> {
    // Ensure stage directory exists before creating lock
    const stageDir = this.getStageDir(stage);
    if (!existsSync(stageDir)) {
      mkdirSync(stageDir, { recursive: true });
    }
    
    const lock = new FileLock(this.getLockPath(stage, name));
    const acquired = await lock.acquire(LOCK_TIMEOUT_MS);
    if (!acquired) {
      throw new Error(`Lock timeout for artifact: ${stage}/${name}`);
    }
    return lock;
  }

  async write<T>(stage: string, name: string, data: T, createdBy: string = "system"): Promise<void> {
    const lock = await this.acquireLock(stage, name);
    try {
      const artifactPath = this.getArtifactPath(stage, name);
      let metadata: ArtifactMetadata;

      if (existsSync(artifactPath)) {
        const existing = JSON.parse(readFileSync(artifactPath, "utf-8")) as ArtifactEntry<T>;
        metadata = {
          ...existing.metadata,
          updatedAt: new Date().toISOString(),
          version: existing.metadata.version + 1,
        };
      } else {
        metadata = {
          key: `${stage}/${name}`,
          stage,
          name,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          createdBy,
          version: 1,
        };
      }

      const entry: ArtifactEntry<T> = { data, metadata };
      writeFileSync(artifactPath, JSON.stringify(entry, null, 2));
    } finally {
      lock.release();
    }
  }

  async read<T>(stage: string, name: string): Promise<ArtifactEntry<T> | null> {
    const artifactPath = this.getArtifactPath(stage, name);
    if (!existsSync(artifactPath)) return null;

    try {
      const content = readFileSync(artifactPath, "utf-8");
      return JSON.parse(content) as ArtifactEntry<T>;
    } catch {
      return null;
    }
  }

  async readData<T>(stage: string, name: string): Promise<T | null> {
    const entry = await this.read<T>(stage, name);
    return entry?.data ?? null;
  }

  async list(stage: string): Promise<string[]> {
    const stageDir = this.getStageDir(stage);
    if (!existsSync(stageDir)) return [];

    const files = readdirSync(stageDir);
    return files
      .filter(f => f.endsWith(".json") && !f.endsWith(LOCK_SUFFIX))
      .map(f => f.slice(0, -5));
  }

  async delete(stage: string, name: string): Promise<boolean> {
    const lock = await this.acquireLock(stage, name);
    try {
      const artifactPath = this.getArtifactPath(stage, name);
      if (existsSync(artifactPath)) {
        rmSync(artifactPath);
        return true;
      }
      return false;
    } finally {
      lock.release();
    }
  }
}

export class Blackboard {
  private store: ArtifactStore;
  private statePath: string;
  private currentState: PipelineState | null = null;
  private defaultRoute: Route | null = null;

  constructor(basePath: string, planId: string, defaultRoute?: Route) {
    this.store = new ArtifactStore(basePath);
    this.statePath = join(basePath, "state.json");
    this.currentState = null;
    this.defaultRoute = defaultRoute || null;
  }

  static async create(basePath: string, planId?: string, defaultRoute?: Route): Promise<Blackboard> {
    const id = planId || `plan-${randomUUID().slice(0, 8)}`;
    const board = new Blackboard(basePath, id, defaultRoute);
    board.currentState = await board.loadState();
    // Initialize state if not exists
    if (!board.currentState && board.defaultRoute) {
      board.currentState = createInitialState(board.defaultRoute.intent.value, board.defaultRoute);
      board.currentState.planId = id;
      await board.saveState(board.currentState);
    }
    return board;
  }

  async writeArtifact(stage: string, name: string, data: unknown, createdBy?: string): Promise<void> {
    await this.store.write(stage, name, data, createdBy);
    
    // Update state with artifact reference
    if (!this.currentState) {
      // Initialize state if needed
      if (this.defaultRoute) {
        this.currentState = createInitialState(this.defaultRoute.intent.value, this.defaultRoute);
      } else {
        this.currentState = {
          intent: "unknown",
          stage: stage,
          gatesPassed: [],
          artifacts: {},
          decisions: {},
          budget: { maxCalls: 50, maxTimeMs: 300000, maxTokens: 100000 },
          planId: "unknown",
        };
      }
    }
    
    if (!this.currentState.artifacts[stage]) {
      this.currentState.artifacts[stage] = {};
    }
    this.currentState.artifacts[stage][name] = data;
    await this.saveState(this.currentState);
  }

  async readArtifact(stage: string, name: string): Promise<unknown> {
    return this.store.readData(stage, name);
  }

  async listArtifacts(stage: string): Promise<string[]> {
    return this.store.list(stage);
  }

  async saveState(state: PipelineState): Promise<void> {
    this.currentState = state;
    const dir = dirname(this.statePath);
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true });
    }
    writeFileSync(this.statePath, JSON.stringify(state, null, 2));
  }

  async loadState(): Promise<PipelineState | null> {
    if (!existsSync(this.statePath)) return null;
    try {
      const content = readFileSync(this.statePath, "utf-8");
      this.currentState = JSON.parse(content) as PipelineState;
      return this.currentState;
    } catch {
      return null;
    }
  }

  getCurrentState(): PipelineState | null {
    return this.currentState ? { ...this.currentState } : null;
  }

  getArtifactStore(): ArtifactStore {
    return this.store;
  }
}

export async function createBlackboard(basePath: string, planId?: string, defaultRoute?: Route): Promise<Blackboard> {
  return Blackboard.create(basePath, planId, defaultRoute);
}