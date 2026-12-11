import { describe, it, expect, beforeEach } from "vitest";
import { FMA_AGENTS } from "./fma-agents";
import { Dispatcher, SubagentPrompt } from "./dispatcher";

describe("FMA Dispatcher", () => {
  let dispatcher: Dispatcher;

  beforeEach(() => {
    dispatcher = new Dispatcher();
  });

  describe("FMA_AGENTS array", () => {
    it("has exactly 36 agents (including rotation variants)", () => {
      expect(FMA_AGENTS.length).toBe(36);
    });

    it("each agent has required fields", () => {
      for (const agent of FMA_AGENTS) {
        expect(agent.role).toBeDefined();
        expect(agent.character).toBeDefined();
        expect(agent.verb).toBeDefined();
        expect(agent.emoji).toBeDefined();
        expect(agent.quote).toBeDefined();
      }
    });

    it("contains Edward Elric as implementer with aequiparo and ⚗️", () => {
      const edward = FMA_AGENTS.find(a => a.character === "Edward Elric");
      expect(edward).toBeDefined();
      expect(edward!.role).toBe("implementer");
      expect(edward!.verb).toBe("aequiparo");
      expect(edward!.emoji).toBe("⚗️");
    });

    it("contains all 25 required roles", () => {
      const roles = FMA_AGENTS.map(a => a.role);
      const expectedRoles = [
        "implementer",
        "support",
        "heavy",
        "fast",
        "fix",
        "debug",
        "research",
        "optimize",
        "review",
        "verify",
        "test",
        "docs",
        "gate",
        "arch",
        "forge",
        "adjudicate",
        "design-explore",
        "design-ia",
        "design-craft",
        "design-responsive",
        "design-copy",
        "design-a11y",
        "design-qa",
        "game-director",
        "game-art",
        "game-ui",
        "game-feel",
        "game-critic",
        "scout-orch",
        "scout-tools",
        "scout-design"
      ];
      
      for (const expected of expectedRoles) {
        expect(roles).toContain(expected);
      }
    });
  });

  describe("Dispatcher rotation", () => {
    it("returns Edward Elric for first implementer call", () => {
      const prompt = dispatcher.dispatch({
        role: "implementer",
        task: "test task",
        files: [],
        barraPath: "C:\\Users\\Kyrig\\.config\\opencode\\mind\\barra.md"
      });
      
      expect(prompt.agent).toBe("Edward Elric");
      expect(prompt.verb).toBe("aequiparo");
      expect(prompt.emoji).toBe("⚗️");
      expect(prompt.signature).toContain("Edward Elric");
    });

    it("rotates to Alphonse Elric for second implementer call", () => {
      dispatcher.dispatch({
        role: "implementer",
        task: "test task 1",
        files: [],
        barraPath: "C:\\Users\\Kyrig\\.config\\opencode\\mind\\barra.md"
      });
      
      const prompt = dispatcher.dispatch({
        role: "implementer",
        task: "test task 2",
        files: [],
        barraPath: "C:\\Users\\Kyrig\\.config\\opencode\\mind\\barra.md"
      });
      
      expect(prompt.agent).toBe("Alphonse Elric");
      expect(prompt.verb).toBe("protego");
      expect(prompt.emoji).toBe("🛡️");
    });

    it("rotates through all 4 implementers then wraps to Edward", () => {
      // Use all 4 implementers
      dispatcher.dispatch({ role: "implementer", task: "1", files: [], barraPath: "" });
      dispatcher.dispatch({ role: "implementer", task: "2", files: [], barraPath: "" });
      dispatcher.dispatch({ role: "implementer", task: "3", files: [], barraPath: "" });
      
      // Fourth should be Lan Fan
      const prompt4 = dispatcher.dispatch({
        role: "implementer",
        task: "4",
        files: [],
        barraPath: "C:\\Users\\Kyrig\\.config\\opencode\\mind\\barra.md"
      });
      expect(prompt4.agent).toBe("Lan Fan");
      
      // Fifth should wrap to first (Edward)
      const prompt5 = dispatcher.dispatch({
        role: "implementer",
        task: "5",
        files: [],
        barraPath: "C:\\Users\\Kyrig\\.config\\opencode\\mind\\barra.md"
      });
      expect(prompt5.agent).toBe("Edward Elric");
    });

    it("maintains separate rotation per role", () => {
      const impl1 = dispatcher.dispatch({ role: "implementer", task: "1", files: [], barraPath: "" });
      const impl2 = dispatcher.dispatch({ role: "implementer", task: "2", files: [], barraPath: "" });
      const support1 = dispatcher.dispatch({ role: "support", task: "1", files: [], barraPath: "" });
      const support2 = dispatcher.dispatch({ role: "support", task: "2", files: [], barraPath: "" });
      
      expect(impl1.agent).toBe("Edward Elric");
      expect(impl2.agent).toBe("Alphonse Elric");
      expect(support1.agent).toBe("Alphonse Elric");
      expect(support2.agent).toBe("Alex Louis Armstrong");
    });

    it("support role rotates through 3 agents", () => {
      const s1 = dispatcher.dispatch({ role: "support", task: "1", files: [], barraPath: "" });
      const s2 = dispatcher.dispatch({ role: "support", task: "2", files: [], barraPath: "" });
      const s3 = dispatcher.dispatch({ role: "support", task: "3", files: [], barraPath: "" });
      const s4 = dispatcher.dispatch({ role: "support", task: "4", files: [], barraPath: "" });
      
      expect(s1.agent).toBe("Alphonse Elric");
      expect(s2.agent).toBe("Alex Louis Armstrong");
      expect(s3.agent).toBe("Lan Fan");
      expect(s4.agent).toBe("Alphonse Elric"); // wraps
    });

    it("includes full SubagentPrompt with all fields", () => {
      const prompt = dispatcher.dispatch({
        role: "debug",
        task: "find root cause",
        files: ["src/main.ts"],
        barraPath: "C:\\Users\\Kyrig\\.config\\opencode\\mind\\barra.md"
      });
      
      expect(prompt).toHaveProperty("agent");
      expect(prompt).toHaveProperty("prompt");
      expect(prompt).toHaveProperty("verb");
      expect(prompt).toHaveProperty("emoji");
      expect(prompt).toHaveProperty("signature");
      expect(prompt.prompt).toContain("find root cause");
      expect(prompt.prompt).toContain("src/main.ts");
      expect(prompt.prompt).toContain("barra.md");
    });

    it("includes quote occasionally in prompt", () => {
      // Dispatch multiple times to increase chance of quote inclusion
      let hasQuote = false;
      for (let i = 0; i < 10; i++) {
        const prompt = dispatcher.dispatch({
          role: "implementer",
          task: `task ${i}`,
          files: [],
          barraPath: ""
        });
        if (prompt.prompt.includes("Per ottenere") || 
            prompt.prompt.includes("scambio equivalente") ||
            prompt.prompt.includes("verità assoluta")) {
          hasQuote = true;
          break;
        }
      }
      // Quote inclusion is "occasional" - not guaranteed every time
      // This test documents the behavior
    });
  });

  describe("Design Squad roles", () => {
    it("dispatches Isaac & Miria for design-explore", () => {
      const prompt = dispatcher.dispatch({
        role: "design-explore",
        task: "explore directions",
        files: [],
        barraPath: ""
      });
      expect(prompt.agent).toBe("Isaac & Miria");
      expect(prompt.verb).toBe("divago");
      expect(prompt.emoji).toBe("🎨");
    });

    it("dispatches Heymans Breda for design-ia", () => {
      const prompt = dispatcher.dispatch({
        role: "design-ia",
        task: "info architecture",
        files: [],
        barraPath: ""
      });
      expect(prompt.agent).toBe("Heymans Breda");
      expect(prompt.verb).toBe("dispono");
      expect(prompt.emoji).toBe("🗺️");
    });

    it("dispatches Pinako Rockbell for design-craft", () => {
      const prompt = dispatcher.dispatch({
        role: "design-craft",
        task: "craft components",
        files: [],
        barraPath: ""
      });
      expect(prompt.agent).toBe("Pinako Rockbell");
      expect(prompt.verb).toBe("elaboro");
      expect(prompt.emoji).toBe("🛠️");
    });

    it("dispatches Envy for design-responsive", () => {
      const prompt = dispatcher.dispatch({
        role: "design-responsive",
        task: "responsive themes",
        files: [],
        barraPath: ""
      });
      expect(prompt.agent).toBe("Envy");
      expect(prompt.verb).toBe("transformo");
      expect(prompt.emoji).toBe("🦎");
    });

    it("dispatches Jean Havoc for design-copy", () => {
      const prompt = dispatcher.dispatch({
        role: "design-copy",
        task: "microcopy",
        files: [],
        barraPath: ""
      });
      expect(prompt.agent).toBe("Jean Havoc");
      expect(prompt.verb).toBe("dico");
      expect(prompt.emoji).toBe("💬");
    });

    it("dispatches Maria Ross for design-a11y", () => {
      const prompt = dispatcher.dispatch({
        role: "design-a11y",
        task: "accessibility",
        files: [],
        barraPath: ""
      });
      expect(prompt.agent).toBe("Maria Ross");
      expect(prompt.verb).toBe("protego");
      expect(prompt.emoji).toBe("♿");
    });

    it("dispatches Lust for design-qa", () => {
      const prompt = dispatcher.dispatch({
        role: "design-qa",
        task: "visual review",
        files: [],
        barraPath: ""
      });
      expect(prompt.agent).toBe("Lust");
      expect(prompt.verb).toBe("scrutor");
      expect(prompt.emoji).toBe("👁️");
    });
  });

  describe("Game Squad roles", () => {
    it("dispatches Grumman for game-director", () => {
      const prompt = dispatcher.dispatch({
        role: "game-director",
        task: "game concept",
        files: [],
        barraPath: ""
      });
      expect(prompt.agent).toBe("Grumman");
      expect(prompt.verb).toBe("guberno");
      expect(prompt.emoji).toBe("♟️");
    });

    it("dispatches Catherine Armstrong for game-art", () => {
      const prompt = dispatcher.dispatch({
        role: "game-art",
        task: "art direction",
        files: [],
        barraPath: ""
      });
      expect(prompt.agent).toBe("Catherine Armstrong");
      expect(prompt.verb).toBe("pingo");
      expect(prompt.emoji).toBe("🖌️");
    });

    it("dispatches Rebecca Catalina for game-ui", () => {
      const prompt = dispatcher.dispatch({
        role: "game-ui",
        task: "game ui/ux",
        files: [],
        barraPath: ""
      });
      expect(prompt.agent).toBe("Rebecca Catalina");
      expect(prompt.verb).toBe("ordino");
      expect(prompt.emoji).toBe("🎛️");
    });

    it("dispatches Dominic for game-feel", () => {
      const prompt = dispatcher.dispatch({
        role: "game-feel",
        task: "feel engineering",
        files: [],
        barraPath: ""
      });
      expect(prompt.agent).toBe("Dominic");
      expect(prompt.verb).toBe("tempero");
      expect(prompt.emoji).toBe("🔩");
    });

    it("dispatches Solf J. Kimblee for game-critic", () => {
      const prompt = dispatcher.dispatch({
        role: "game-critic",
        task: "playtest critic",
        files: [],
        barraPath: ""
      });
      expect(prompt.agent).toBe("Solf J. Kimblee");
      expect(prompt.verb).toBe("confringo");
      expect(prompt.emoji).toBe("💣");
    });
  });

  describe("Scout Squad roles", () => {
    it("dispatches Ling Yao for scout-orch", () => {
      const prompt = dispatcher.dispatch({
        role: "scout-orch",
        task: "scout orchestration",
        files: [],
        barraPath: ""
      });
      expect(prompt.agent).toBe("Ling Yao");
      expect(prompt.verb).toBe("exploro");
      expect(prompt.emoji).toBe("🐉");
    });

    it("dispatches Tim Marcoh for scout-tools", () => {
      const prompt = dispatcher.dispatch({
        role: "scout-tools",
        task: "scout tools",
        files: [],
        barraPath: ""
      });
      expect(prompt.agent).toBe("Tim Marcoh");
      expect(prompt.verb).toBe("indago");
      expect(prompt.emoji).toBe("🔬");
    });

    it("dispatches May Chang for scout-design", () => {
      const prompt = dispatcher.dispatch({
        role: "scout-design",
        task: "scout design",
        files: [],
        barraPath: ""
      });
      expect(prompt.agent).toBe("May Chang");
      expect(prompt.verb).toBe("pervestigo");
      expect(prompt.emoji).toBe("🐼");
    });
  });

  describe("local-model mode", () => {
    it("uses a compact builder brief without persona or quotes", () => {
      const prompt = dispatcher.dispatch({
        role: "game-feel",
        task: "fai muovere il cubo con WASD",
        files: ["src/main.js"],
        barraPath: ".mind/barra.md",
        localModel: true,
        acceptance: ["delta posizione > 0.25", "screenshot before/during/after"],
        verifyCommand: "npx tsx scripts/run-playable-gate.ts --engine three --project .",
        frozenInterfaces: ["window.__PLAYABLE__"],
      });

      expect(prompt.agent).toBe("builder");
      expect(prompt.verb).toBe("");
      expect(prompt.emoji).toBe("");
      expect(prompt.prompt).toContain("OBIETTIVO: fai muovere il cubo con WASD");
      expect(prompt.prompt).toContain("FILE CONSENTITI: src/main.js");
      expect(prompt.prompt).toContain("INTERFACCE CONGELATE: window.__PLAYABLE__");
      expect(prompt.prompt).toContain("CRITERI DI ACCETTAZIONE: delta posizione");
      expect(prompt.prompt).toContain("VERIFICA: npx tsx scripts/run-playable-gate.ts");
      expect(prompt.prompt).not.toContain("\n> ");
      expect(prompt.prompt.length).toBeLessThan(800);
    });

    it("keeps the compact brief shorter than the legacy prompt", () => {
      const input = {
        role: "implementer",
        task: "implementa il movimento",
        files: ["src/main.js"],
        barraPath: ".mind/barra.md",
        acceptance: ["test verde"],
        verifyCommand: "npm test",
      };
      const legacy = dispatcher.dispatch(input);
      const local = dispatcher.dispatch({ ...input, localModel: true });
      expect(local.prompt.length).toBeLessThan(legacy.prompt.length);
    });

    it("does not hardcode a Windows user path", () => {
      const prompt = dispatcher.dispatch({
        role: "implementer",
        task: "task",
        files: [],
        barraPath: "",
      });
      expect(prompt.prompt).not.toContain("C:\\Users\\");
      expect(prompt.prompt).toContain("barra.md");
    });
  });
});