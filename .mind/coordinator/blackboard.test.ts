import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { 
  Blackboard, 
  ArtifactStore, 
  FileLock,
  ArtifactReadError,
  createBlackboard 
} from "./blackboard.js";
import { writeFileSync, utimesSync } from "node:fs";
import * as fs from "fs/promises";
import * as path from "path";
import * as os from "os";

describe("FileLock", () => {
  const testDir = path.join(os.tmpdir(), `blackboard-test-${Date.now()}`);
  const lockFile = path.join(testDir, "test.lock");

  beforeEach(async () => {
    await fs.mkdir(testDir, { recursive: true });
  });

  afterEach(async () => {
    await fs.rm(testDir, { recursive: true, force: true });
  });

  it("acquires and releases lock", async () => {
    const lock = new FileLock(lockFile);
    const acquired = await lock.acquire(1000);
    expect(acquired).toBe(true);
    
    await lock.release();
    
    const acquired2 = await lock.acquire(100);
    expect(acquired2).toBe(true);
    await lock.release();
  });

  it("prevents concurrent access", async () => {
    const lock1 = new FileLock(lockFile);
    const lock2 = new FileLock(lockFile);
    
    await lock1.acquire(1000);
    
    // Second lock should fail to acquire
    const acquired = await lock2.acquire(100);
    expect(acquired).toBe(false);
    
    await lock1.release();
  });

  it("times out when lock held", async () => {
    const lock1 = new FileLock(lockFile);
    const lock2 = new FileLock(lockFile);
    
    await lock1.acquire(1000);
    
    const start = Date.now();
    const acquired = await lock2.acquire(200); // 200ms timeout
    const elapsed = Date.now() - start;
    
    expect(acquired).toBe(false);
    expect(elapsed).toBeGreaterThanOrEqual(150);
    expect(elapsed).toBeLessThan(500);
    
    await lock1.release();
  });
});

describe("ArtifactStore", () => {
  const testDir = path.join(os.tmpdir(), `artifact-store-test-${Date.now()}`);
  let store: ArtifactStore;

  beforeEach(async () => {
    await fs.mkdir(testDir, { recursive: true });
    store = new ArtifactStore(testDir);
  });

  afterEach(async () => {
    await fs.rm(testDir, { recursive: true, force: true });
  });

  it("writes and reads JSON artifact", async () => {
    const data = { stage: "test", content: { key: "value", num: 42 } };
    await store.write("stage1", "artifact1", data);
    
    const read = await store.read("stage1", "artifact1");
    expect(read).not.toBeNull();
    expect(read?.data).toEqual(data);
  });

  it("returns null for missing artifact", async () => {
    const read = await store.read("stage1", "nonexistent");
    expect(read).toBeNull();
  });

  it("increments version on update", async () => {
    await store.write("stage1", "artifact1", { v: 1 });
    await store.write("stage1", "artifact1", { v: 2 });
    
    const read = await store.read("stage1", "artifact1");
    expect(read?.metadata.version).toBe(2);
  });

  it("preserves createdAt, updates updatedAt", async () => {
    await store.write("stage1", "artifact1", { v: 1 });
    const first = await store.read("stage1", "artifact1");
    const createdAt = first?.metadata.createdAt;
    
    await new Promise(r => setTimeout(r, 10));
    await store.write("stage1", "artifact1", { v: 2 });
    const second = await store.read("stage1", "artifact1");
    
    expect(second?.metadata.createdAt).toBe(createdAt);
    expect(second?.metadata.updatedAt).not.toBe(createdAt);
  });

  it("deletes artifact", async () => {
    await store.write("stage1", "artifact1", { v: 1 });
    const deleted = await store.delete("stage1", "artifact1");
    expect(deleted).toBe(true);
    
    const read = await store.read("stage1", "artifact1");
    expect(read).toBeNull();
  });

  it("lists artifacts for stage", async () => {
    await store.write("stage1", "a1", { v: 1 });
    await store.write("stage1", "a2", { v: 2 });
    await store.write("stage2", "b1", { v: 3 });
    
    const list = await store.list("stage1");
    expect(list).toContain("a1");
    expect(list).toContain("a2");
    expect(list).not.toContain("b1");
  });

  it("handles concurrent writes with file locks", async () => {
    const promises = Array.from({ length: 10 }, (_, i) => 
      store.write("concurrent", `artifact-${i}`, { index: i })
    );
    
    await Promise.all(promises);
    
    const list = await store.list("concurrent");
    expect(list).toHaveLength(10);
  });

  it("metadata includes all required fields", async () => {
    await store.write("stage1", "artifact1", { data: "test" }, "agent-1");
    
    const read = await store.read("stage1", "artifact1");
    expect(read?.metadata).toMatchObject({
      key: "stage1/artifact1",
      stage: "stage1",
      name: "artifact1",
      createdBy: "agent-1",
      version: 1,
    });
    expect(read?.metadata.createdAt).toBeDefined();
    expect(read?.metadata.updatedAt).toBeDefined();
  });
});

describe("Blackboard", () => {
  const testDir = path.join(os.tmpdir(), `blackboard-test-${Date.now()}`);
  let blackboard: Blackboard;

  beforeEach(async () => {
    await fs.mkdir(testDir, { recursive: true });
    blackboard = await createBlackboard(testDir);
  });

  afterEach(async () => {
    await fs.rm(testDir, { recursive: true, force: true });
  });

  it("provides artifact store interface", async () => {
    await blackboard.writeArtifact("stage1", "art1", { value: "test" });
    const read = await blackboard.readArtifact("stage1", "art1");
    expect(read).toEqual({ value: "test" });
  });

  it("manages pipeline state persistence", async () => {
    const state = {
      intent: "costruire" as const,
      stage: "mind-planning" as const,
      gatesPassed: ["verification"],
      artifacts: {},
      decisions: {},
      budget: { maxCalls: 50, maxTimeMs: 300000, maxTokens: 100000 },
      planId: "test-plan-456",
    };

    await blackboard.saveState(state);
    const loaded = await blackboard.loadState();
    
    expect(loaded).toEqual(state);
  });

  it("returns null for missing state", async () => {
    const emptyDir = path.join(os.tmpdir(), `empty-${Date.now()}`);
    await fs.mkdir(emptyDir, { recursive: true });
    const emptyBoard = await createBlackboard(emptyDir);
    const loaded = await emptyBoard.loadState();
    expect(loaded).toBeNull();
    await fs.rm(emptyDir, { recursive: true, force: true });
  });

  it("tracks stage artifacts in state", async () => {
    await blackboard.writeArtifact("mind-brainstorming", "requirements", { features: ["a", "b"] });
    
    const state = await blackboard.loadState();
    expect(state?.artifacts["mind-brainstorming"]?.requirements).toEqual({ features: ["a", "b"] });
  });

  it("supports multiple plans in same directory", async () => {
    const state1 = { 
      intent: "costruire" as const,
      stage: "mind-brainstorming" as const,
      gatesPassed: [],
      artifacts: {},
      decisions: {},
      budget: { maxCalls: 50, maxTimeMs: 300000, maxTokens: 100000 },
      planId: "plan-1" 
    };
    const state2 = { 
      ...state1, 
      planId: "plan-2" 
    };
    
    await blackboard.saveState(state1);
    await blackboard.saveState(state2);
    
    // Should load the last saved
    const loaded = await blackboard.loadState();
    expect(loaded?.planId).toBe("plan-2");
  });
});

describe("Blackboard - no chat between agents", () => {
  const testDir = path.join(os.tmpdir(), `blackboard-no-chat-${Date.now()}`);
  let board1: Blackboard;
  let board2: Blackboard;

  beforeEach(async () => {
    await fs.mkdir(testDir, { recursive: true });
    board1 = await createBlackboard(testDir);
    board2 = await createBlackboard(testDir);
  });

  afterEach(async () => {
    await fs.rm(testDir, { recursive: true, force: true });
  });

  it("agents communicate only through artifacts", async () => {
    // Agent 1 writes artifact
    await board1.writeArtifact("stage1", "output", { result: "data from agent 1" });
    
    // Agent 2 reads artifact (no direct communication)
    const artifact = await board2.readArtifact("stage1", "output");
    expect(artifact).toEqual({ result: "data from agent 1" });
    
    // No chat/messaging API exists
    expect(typeof (board1 as any).sendMessage).toBe("undefined");
    expect(typeof (board1 as any).receiveMessage).toBe("undefined");
  });
});

describe("Blackboard robustness", () => {
  const testDir = path.join(os.tmpdir(), `blackboard-robust-${Date.now()}`);
  const lockFile = path.join(testDir, "robust.lock");

  beforeEach(async () => {
    await fs.mkdir(testDir, { recursive: true });
  });

  afterEach(async () => {
    await fs.rm(testDir, { recursive: true, force: true });
  });

  it("only one concurrent lock acquisition wins", async () => {
    const lock1 = new FileLock(lockFile);
    const lock2 = new FileLock(lockFile);

    const [first, second] = await Promise.all([
      lock1.acquire(50),
      lock2.acquire(50),
    ]);

    expect([first, second].filter(Boolean)).toHaveLength(1);
    if (first) lock1.release();
    if (second) lock2.release();
  });

  it("recovers a stale lock left by a dead process", async () => {
    writeFileSync(lockFile, "dead-process");
    const old = new Date(Date.now() - 60_000);
    utimesSync(lockFile, old, old);

    const lock = new FileLock(lockFile);
    const acquired = await lock.acquire(500, 1_000);
    expect(acquired).toBe(true);
    lock.release();
  });

  it("throws ArtifactReadError with the path for corrupt artifact JSON", async () => {
    const store = new ArtifactStore(testDir);
    await fs.mkdir(path.join(testDir, "stage1"), { recursive: true });
    writeFileSync(path.join(testDir, "stage1", "bad.json"), "{not json");

    await expect(store.read("stage1", "bad")).rejects.toBeInstanceOf(ArtifactReadError);
  });

  it("surfaces corrupt pipeline state instead of returning null", async () => {
    const blackboard = await createBlackboard(testDir);
    writeFileSync(path.join(testDir, "state.json"), "{not json");

    await expect(blackboard.loadState()).rejects.toBeInstanceOf(ArtifactReadError);
  });
});