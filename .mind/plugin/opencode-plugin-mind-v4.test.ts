import { describe, it, expect, vi, beforeEach } from "vitest"
import type { Plugin, Context } from "@opencode/plugin"

// Mock the @opencode/plugin module
vi.mock("@opencode/plugin", () => ({
  Plugin: {
    define: (plugin: Plugin) => plugin,
  },
}))

describe("opencode-plugin-mind-v4", () => {
  let plugin: Plugin
  let mockContext: Partial<Context>
  let mockSessionHook: ReturnType<typeof vi.fn>
  let mockToolHook: ReturnType<typeof vi.fn>
  let mockStorageSet: ReturnType<typeof vi.fn>
  let mockStorageGet: ReturnType<typeof vi.fn>
  let mockAppLog: ReturnType<typeof vi.fn>

  beforeEach(async () => {
    mockSessionHook = vi.fn().mockResolvedValue({ unregister: vi.fn() })
    mockToolHook = vi.fn().mockResolvedValue({ unregister: vi.fn() })
    mockStorageSet = vi.fn().mockResolvedValue(undefined)
    mockStorageGet = vi.fn().mockResolvedValue(undefined)
    mockAppLog = vi.fn().mockResolvedValue(undefined)

    mockContext = {
      session: {
        hook: mockSessionHook,
      } as any,
      tool: {
        hook: mockToolHook,
      } as any,
      storage: {
        set: mockStorageSet,
        get: mockStorageGet,
      } as any,
      app: {
        log: mockAppLog,
      } as any,
      location: {
        directory: "F:\\OpenCode Project\\Domande",
        project: { id: "domande" },
      } as any,
      options: {} as any,
    }

    // Import the plugin after mocks are set up
    const module = await import("./opencode-plugin-mind-v4.ts")
    plugin = module.default
  })

  it("exports a plugin definition with id, name, version, and setup", () => {
    expect(plugin).toBeDefined()
    expect(plugin.id).toBe("mind-v4")
    expect(plugin.name).toBe("Mind V4 Plugin")
    expect(plugin.version).toBe("4.0.0")
    expect(typeof plugin.setup).toBe("function")
  })

  it("registers 3 hooks in setup: prompt, tool.execute.before, session idle", async () => {
    await plugin.setup(mockContext as Context)

    // Verify prompt hook registered
    expect(mockSessionHook).toHaveBeenCalledWith("prompt", expect.any(Function))

    // Verify tool.execute.before hook registered
    expect(mockToolHook).toHaveBeenCalledWith("execute.before", expect.any(Function))

    // Verify session idle hook registered (session end equivalent)
    expect(mockSessionHook).toHaveBeenCalledWith("experimental.idle", expect.any(Function))

    // Total 3 hooks
    expect(mockSessionHook).toHaveBeenCalledTimes(2)
    expect(mockToolHook).toHaveBeenCalledTimes(1)
  })

  it("prompt hook injects MIND_BARRA, MIND_ROUTE, MIND_LOOP into prompt metadata", async () => {
    await plugin.setup(mockContext as Context)

    // Get the prompt hook callback
    const promptHookCall = mockSessionHook.mock.calls.find(
      (call) => call[0] === "prompt"
    )
    expect(promptHookCall).toBeDefined()

    const promptCallback = promptHookCall[1]
    const mockEvent = {
      prompt: {
        text: "test prompt",
        files: [],
        agents: [],
        skills: [],
      },
      metadata: {},
      delivery: "steer",
    }

    await promptCallback(mockEvent)

    // Check that metadata contains the three required keys
    expect(mockEvent.metadata).toHaveProperty("MIND_BARRA")
    expect(mockEvent.metadata).toHaveProperty("MIND_ROUTE")
    expect(mockEvent.metadata).toHaveProperty("MIND_LOOP")
  })

  it("tool.execute.before hook enforces secrets, model-fit, gate (stub)", async () => {
    await plugin.setup(mockContext as Context)

    const toolHookCall = mockToolHook.mock.calls.find(
      (call) => call[0] === "execute.before"
    )
    expect(toolHookCall).toBeDefined()

    const toolCallback = toolHookCall[1]

    // Test secret enforcement - should block tools with secret-like input
    const secretEvent = {
      tool: "write",
      input: { content: "API_KEY=sk-12345" },
      sessionID: "test-session",
      agent: "test-agent",
      messageID: "test-message",
      id: "test-call",
      codemode: false,
      info: undefined,
    }

    // The hook should run without throwing (stub implementation)
    await toolCallback(secretEvent)

    // Test model-fit check stub
    const modelEvent = {
      tool: "model-fit",
      input: { model: "some-model" },
      sessionID: "test-session",
      agent: "test-agent",
      messageID: "test-message",
      id: "test-call",
      codemode: false,
      info: undefined,
    }
    await toolCallback(modelEvent)

    // Test gate check stub
    const gateEvent = {
      tool: "gate-check",
      input: { gate: "verification" },
      sessionID: "test-session",
      agent: "test-agent",
      messageID: "test-message",
      id: "test-call",
      codemode: false,
      info: undefined,
    }
    await toolCallback(gateEvent)
  })

  it("session idle hook persists skills-used and barra to storage", async () => {
    await plugin.setup(mockContext as Context)

    const idleHookCall = mockSessionHook.mock.calls.find(
      (call) => call[0] === "experimental.idle"
    )
    expect(idleHookCall).toBeDefined()

    const idleCallback = idleHookCall[1]
    const mockIdleEvent = {
      sessionID: "test-session",
      background: [],
    }

    await idleCallback(mockIdleEvent)

    // Verify storage.set was called with skills-used and barra data
    expect(mockStorageSet).toHaveBeenCalledWith(
      "mind:skills-used",
      expect.any(Array)
    )
    expect(mockStorageSet).toHaveBeenCalledWith(
      "mind:barra",
      expect.objectContaining({
        global: expect.any(String),
        project: expect.any(String),
      })
    )
  })
})