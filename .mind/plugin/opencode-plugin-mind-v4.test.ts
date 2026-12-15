import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync, utimesSync, rmSync, existsSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

// Mock the @opencode/plugin module
vi.mock("@opencode/plugin", () => ({
  Plugin: {
    define: (plugin: unknown) => plugin,
  },
}));

type Hook = (event: any) => Promise<void> | void;

describe("opencode-plugin-mind-v4", () => {
  let plugin: any;
  let sessionHooks: Map<string, Hook>;
  let toolHooks: Map<string, Hook>;
  let storageSet: ReturnType<typeof vi.fn>;
  let tempDir: string;
  let skillCallback: ((editor: any) => void) | null;

  function makeContext(options: Record<string, unknown> = {}) {
    return {
      session: {
        hook: vi.fn(async (name: string, callback: Hook) => {
          sessionHooks.set(name, callback);
          return { unregister: vi.fn() };
        }),
      },
      tool: {
        hook: vi.fn(async (name: string, callback: Hook) => {
          toolHooks.set(name, callback);
          return { unregister: vi.fn() };
        }),
      },
      skill: {
        transform: vi.fn(async (callback: (editor: any) => void) => {
          skillCallback = callback;
          return { unregister: vi.fn() };
        }),
      },
      storage: {
        set: storageSet,
        get: vi.fn().mockResolvedValue(undefined),
      },
      app: { log: vi.fn() },
      location: { directory: tempDir, project: { id: "domande" } },
      options,
    };
  }

  async function setup(options: Record<string, unknown> = {}) {
    await plugin.setup(makeContext(options));
  }

  function prompt(text: string, sessionID = "s1"): any {
    return { sessionID, prompt: { text, skills: [] }, metadata: {} };
  }

  function contextEvent(sessionID = "s1"): any {
    return { sessionID, system: [] };
  }

  beforeEach(async () => {
    sessionHooks = new Map();
    toolHooks = new Map();
    storageSet = vi.fn().mockResolvedValue(undefined);
    skillCallback = null;
    tempDir = mkdtempSync(join(tmpdir(), "mind-plugin-"));
    vi.resetModules();
    const module = await import("./opencode-plugin-mind-v4.ts");
    plugin = module.default;
  });

  afterEach(() => {
    try { rmSync(tempDir, { recursive: true, force: true }); } catch { /* best effort */ }
  });

  it("exports a plugin definition", () => {
    expect(plugin).toBeDefined();
    expect(plugin.id).toBe("mind-v4");
    expect(plugin.name).toBe("Mind V4 Plugin");
    expect(plugin.version).toBe("4.1.1");
    expect(typeof plugin.setup).toBe("function");
  });

  it("registers prompt, context, idle, execute.before and execute.after", async () => {
    await setup();
    expect([...sessionHooks.keys()].sort()).toEqual([
      "context",
      "experimental.idle",
      "prompt",
    ]);
    expect([...toolHooks.keys()].sort()).toEqual(["execute.after", "execute.before"]);
  });

  it("computes a non-null game route on a short prompt", async () => {
    await setup();
    const event = prompt(
      "Crea un mini gioco 3D in cui un cubo si muove su un piano con WASD e la camera lo segue"
    );
    await sessionHooks.get("prompt")!(event);

    expect(event.metadata.MIND_ROUTE).toBeTruthy();
    expect(event.metadata.MIND_ROUTE.intent).toBe("gioco");
    expect(event.metadata.MIND_ROUTE.gate).toBe("playable");
    expect(event.metadata.MIND_ROUTE.skills).toContain("game-movement");
    expect(event.metadata.MIND_ROUTE.game.engine).toBe("three");
  });

  it("injects route and gate into the model-visible context", async () => {
    await setup();
    const p = prompt("Crea un mini gioco 3D con WASD");
    await sessionHooks.get("prompt")!(p);

    const context = contextEvent();
    await sessionHooks.get("context")!(context);

    expect(context.system).toHaveLength(2);
    expect(context.system[0].text).toContain("MIND v4");
    expect(context.system[0].cache?.type).toBe("persistent");
    expect(context.system[1].text).toContain("INTENT: gioco");
    expect(context.system[1].text).toContain("SYSTEM: game");
    expect(context.system[1].text).toContain("GATE: playable");
    expect(context.system[1].text).toContain("SKILLS:");
    expect(context.system[1].text).toContain("PIPELINE: mind-game-pipeline");
  });

  it("reads a barra change without restarting the plugin", async () => {
    const globalBarra = join(tempDir, "barra-global.md");
    const projectBarra = join(tempDir, "barra.md");
    writeFileSync(
      globalBarra,
      "## Barra\n- **Metodo**: ogni giudizio dichiara la fonte\n"
    );
    writeFileSync(
      projectBarra,
      "## Barra\n- **WASD iniziale**: il cubo si muove con WASD\n"
    );

    await setup({ barraGlobalPath: globalBarra, barraProjectPath: projectBarra });

    const p = prompt("Crea un gioco 3D con WASD");
    await sessionHooks.get("prompt")!(p);

    const first = contextEvent();
    await sessionHooks.get("context")!(first);
    expect(first.system[1].text).toContain("WASD iniziale");

    writeFileSync(
      projectBarra,
      "## Barra\n- **WASD aggiornato**: il cubo si muove con WASD e camera\n"
    );
    const future = new Date(Date.now() + 5_000);
    utimesSync(projectBarra, future, future);

    const second = contextEvent();
    await sessionHooks.get("context")!(second);
    expect(second.system[1].text).toContain("WASD aggiornato");
  });

  it("does not inject another project's barra", async () => {
    const globalBarra = join(tempDir, "barra-global.md");
    const projectBarra = join(tempDir, "barra.md");
    writeFileSync(globalBarra, "## Barra\n- **Metodo**: fonte citata\n");
    writeFileSync(
      projectBarra,
      "## Barra\n- **Identificazione a 15 m**: la carrozzeria della GR86\n"
    );

    await setup({ barraGlobalPath: globalBarra, barraProjectPath: projectBarra });
    const p = prompt("Crea un gioco 3D con WASD e un cubo");
    await sessionHooks.get("prompt")!(p);

    const context = contextEvent();
    await sessionHooks.get("context")!(context);
    expect(context.system[1].text).not.toContain("GR86");
    expect(context.system[1].text).toContain("Metodo");
  });

  it("blocks DONE without gate evidence", async () => {
    await setup();
    await sessionHooks.get("prompt")!(prompt("crea un gioco"));
    const before = toolHooks.get("execute.before")!;

    await expect(
      before({
        tool: "write",
        sessionID: "s1",
        input: {
          filePath: join(tempDir, ".mind", "state.json"),
          content: JSON.stringify({
            stage: "game-boot",
            status: "DONE",
            gatesPassed: [],
            stageEvidence: {},
          }),
        },
      })
    ).rejects.toThrow(/gate evidence required/);

    await expect(
      before({
        tool: "write",
        sessionID: "s1",
        input: {
          filePath: join(tempDir, ".mind", "state.json"),
          content: JSON.stringify({
            stage: "game-boot",
            status: "DONE",
            stageEvidence: [{ gate: "playable", artifact: { frames: 10 } }],
          }),
        },
      })
    ).resolves.toBeUndefined();
  });

  it("blocks secrets in tool input", async () => {
    await setup();
    const before = toolHooks.get("execute.before")!;
    await expect(
      before({
        tool: "write",
        sessionID: "s1",
        input: { filePath: "a.txt", content: "API_KEY=sk-1234567890abcdefghijkl" },
      })
    ).rejects.toThrow(/Secret detected/);
  });

  it("persists real skills, tools and gates on idle", async () => {
    await setup();
    await sessionHooks.get("prompt")!(prompt("crea un gioco 3D"));

    await toolHooks.get("execute.before")!({
      tool: "skill",
      sessionID: "s1",
      input: { id: "three-3d" },
    });

    await toolHooks.get("execute.after")!({
      tool: "run_playable_gate",
      sessionID: "s1",
      input: { engine: "three" },
      status: "completed",
      result: { status: "PASS" },
    });

    await sessionHooks.get("experimental.idle")!({ sessionID: "s1" });

    const skillsCall = storageSet.mock.calls.find((call) => call[0] === "mind:skills-used");
    expect(skillsCall).toBeDefined();
    const record = (skillsCall![1] as any[])[0];
    expect(record.intent).toBe("gioco");
    expect(record.skills).toContain("three-3d");
    expect(record.tools).toContain("run_playable_gate");
    expect(record.gates[0].status).toBe("PASS");

    // Metrics are persisted as JSONL next to the project.
    expect(existsSync(join(tempDir, ".mind", "metrics.jsonl"))).toBe(true);
  });

  it("injects a smaller context in local-model mode", async () => {
    await setup({ localModel: false });
    await sessionHooks.get("prompt")!(prompt("Crea un mini gioco 3D con WASD"));
    const normal = contextEvent();
    await sessionHooks.get("context")!(normal);
    const normalChars = normal.system.reduce((sum, part) => sum + part.text.length, 0);

    sessionHooks.clear();
    toolHooks.clear();
    await setup({ localModel: true });
    await sessionHooks.get("prompt")!(prompt("Crea un mini gioco 3D con WASD"));
    const local = contextEvent();
    await sessionHooks.get("context")!(local);
    const localChars = local.system.reduce((sum, part) => sum + part.text.length, 0);

    expect(localChars).toBeLessThan(normalChars);
  });

  it("does not inject the route card twice", async () => {
    await setup();
    await sessionHooks.get("prompt")!(prompt("Crea un gioco 3D con WASD"));

    const context = contextEvent();
    await sessionHooks.get("context")!(context);
    await sessionHooks.get("context")!(context);

    const cards = context.system.filter((part: any) => part.text.includes("MIND-ROUTE"));
    expect(cards).toHaveLength(1);
  });

  it("does not register the skill filter by default", async () => {
    await setup();
    expect(skillCallback).toBeNull();
  });

  it("filters the registry when skillFilter is an explicit allowlist", async () => {
    await setup({ skillFilter: ["mind-brainstorming"] });
    expect(skillCallback).not.toBeNull();

    const remove = vi.fn();
    skillCallback!({
      list: () => [
        { id: "1", name: "using-mind" },
        { id: "2", name: "mind-brainstorming" },
        { id: "3", name: "mind-image" },
      ],
      remove,
    });

    expect(remove).toHaveBeenCalledWith("3");
    expect(remove).not.toHaveBeenCalledWith("1");
    expect(remove).not.toHaveBeenCalledWith("2");
  });

  it("uses the route system skills when skillFilter is true", async () => {
    await setup({ skillFilter: true });
    await sessionHooks.get("prompt")!(prompt("Crea un gioco 3D con WASD"));

    const remove = vi.fn();
    skillCallback!({
      list: () => [
        { id: "1", name: "using-mind" },
        { id: "2", name: "mind-game-pipeline" },
        { id: "3", name: "three-3d" },
        { id: "4", name: "mind-image" },
        { id: "5", name: "mind-breach" },
      ],
      remove,
    });

    expect(remove).toHaveBeenCalledWith("4");
    expect(remove).toHaveBeenCalledWith("5");
    expect(remove).not.toHaveBeenCalledWith("1");
    expect(remove).not.toHaveBeenCalledWith("2");
    expect(remove).not.toHaveBeenCalledWith("3");
  });

  it("feeds workspace hasCode into the router", async () => {
    // Empty workspace: neutral prompt falls back to esplorare.
    await setup();
    const neutral = prompt("ciao");
    await sessionHooks.get("prompt")!(neutral);
    expect(neutral.metadata.MIND_ROUTE.intent).toBe("esplorare");

    // Code workspace marker: the same prompt routes to costruire.
    writeFileSync(join(tempDir, "package.json"), "{}\n");
    sessionHooks.clear();
    toolHooks.clear();
    await setup();
    const coded = prompt("ciao");
    await sessionHooks.get("prompt")!(coded);
    expect(coded.metadata.MIND_ROUTE.intent).toBe("costruire");
  });

  it("feeds a game workspace marker and engine into the router", async () => {
    writeFileSync(join(tempDir, "project.godot"), "[application]\n");
    await setup();
    const event = prompt("ciao");
    await sessionHooks.get("prompt")!(event);
    expect(event.metadata.MIND_ROUTE.intent).toBe("gioco");
    expect(event.metadata.MIND_ROUTE.gate).toBe("playable");
    expect(event.metadata.MIND_ROUTE.game.engine).toBe("godot");
  });

  it("feeds the auth-gate security trigger into the router", async () => {
    mkdirSync(join(tempDir, ".mind"), { recursive: true });
    writeFileSync(join(tempDir, ".mind", "auth-gate.md"), "verdetto: VERDE\n");
    await setup();
    const event = prompt("ciao");
    await sessionHooks.get("prompt")!(event);
    expect(event.metadata.MIND_ROUTE.intent).toBe("security");
    expect(event.metadata.MIND_ROUTE.system.id).toBe("security");
    expect(event.metadata.MIND_ROUTE.skills).toContain("mind-security");
  });

  it("learns isGame from the live session skills", async () => {
    await setup();
    const first = prompt("ciao", "s-game");
    await sessionHooks.get("prompt")!(first);
    expect(first.metadata.MIND_ROUTE.intent).toBe("esplorare");

    await toolHooks.get("execute.before")!({
      tool: "skill",
      sessionID: "s-game",
      input: { id: "three-3d" },
    });
    const second = prompt("fai un passo", "s-game");
    await sessionHooks.get("prompt")!(second);
    expect(second.metadata.MIND_ROUTE.intent).toBe("gioco");
    expect(second.metadata.MIND_ROUTE.game.engine).toBe("three");
  });

  it("keeps the derived context compact for local models", async () => {
    writeFileSync(join(tempDir, "project.godot"), "[application]\n");
    writeFileSync(join(tempDir, "package.json"), "{}\n");
    await setup({ localModel: true });
    const event = prompt("Crea un mini gioco 3D con WASD");
    await sessionHooks.get("prompt")!(event);
    expect(event.metadata.MIND_ROUTE.intent).toBe("gioco");

    const context = contextEvent();
    await sessionHooks.get("context")!(context);
    const total = context.system.reduce((sum: number, part: any) => sum + part.text.length, 0);
    expect(total).toBeLessThanOrEqual(1800);
  });
});
