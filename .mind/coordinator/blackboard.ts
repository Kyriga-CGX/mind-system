import { readFileSync, writeFileSync, existsSync, mkdirSync, rmSync, readdirSync, openSync, closeSync, statSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { randomUUID } from "node:crypto";
import { PipelineState, createInitialState } from "./state-machine.js";
import { Route, Stage, Budget, Intent } from "../router/types.js";

const LOCK_SUFFIX = ".lock";
const LOCK_TIMEOUT_MS = 5000;
const LOCK_POLL_INTERVAL_MS = 50;
const LOCK_STALE_MS = 30000;

export class ArtifactReadError extends Error {
  constructor(
    public readonly filePath: string,
    public readonly cause: unknown
  ) {
    const detail = cause instanceof Error ? cause.message : String(cause);
    super(`Cannot read JSON artifact at ${filePath}: ${detail}`);
    this.name = "ArtifactReadError";
  }
}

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

  /**
   * Acquire an exclusive lock by creating the lock file atomically (`wx`).
   *
   * `existsSync` + `writeFileSync` was a check-then-write race: two processes
   * could both see the file missing and both write. `openSync(..., "wx")`
   * fails with EEXIST for the loser. A lock older than `staleMs` is treated as
   * abandoned and removed once, then acquisition retries.
   */
  async acquire(timeoutMs: number = LOCK_TIMEOUT_MS, staleMs: number = LOCK_STALE_MS): Promise<boolean> {
    const startTime = Date.now();

    const lockDir = dirname(this.lockPath);
    if (!existsSync(lockDir)) {
      mkdirSync(lockDir, { recursive: true });
    }

    while (true) {
      let fd: number | null = null;
      try {
        fd = openSync(this.lockPath, "wx");
        writeFileSync(fd, JSON.stringify({ pid: process.pid, createdAt: new Date().toISOString() }));
        closeSync(fd);
        fd = null;
        this.acquired = true;
        return true;
      } catch (error) {
        if (fd !== null) {
          try { closeSync(fd); } catch { /* already closed */ }
        }
        const code = (error as NodeJS.ErrnoException).code;
        if (code !== "EEXIST") {
          return false;
        }

        let stale = false;
        try {
          stale = Date.now() - statSync(this.lockPath).mtimeMs > staleMs;
        } catch {
          // The holder released between EEXIST and stat: retry immediately.
          continue;
        }

        if (stale) {
          try { rmSync(this.lockPath); } catch { /* someone else removed it */ }
          continue;
        }

        if (Date.now() - startTime > timeoutMs) {
          return false;
        }
        await new Promise((resolve) => setTimeout(resolve, LOCK_POLL_INTERVAL_MS));
      }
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
        let existing: ArtifactEntry<T>;
        try {
          existing = JSON.parse(readFileSync(artifactPath, "utf-8")) as ArtifactEntry<T>;
        } catch (error) {
          console.error(`[blackboard] cannot parse existing artifact ${artifactPath}:`, error);
          throw new ArtifactReadError(artifactPath, error);
        }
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
    } catch (error) {
      console.error(`[blackboard] cannot parse artifact ${artifactPath}:`, error);
      throw new ArtifactReadError(artifactPath, error);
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
    } catch (error) {
      console.error(`[blackboard] cannot parse pipeline state ${this.statePath}:`, error);
      throw new ArtifactReadError(this.statePath, error);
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