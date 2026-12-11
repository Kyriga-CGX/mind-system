import { describe, it, expect } from "vitest";
import { decide, decideFromText, Route, RouterInput } from "./decision-tree.js";
import { SECURITY_ROUTE } from "./types.js";

describe("decide - decision tree", () => {
  const baseInput: RouterInput = {
    intent: "costruire",
    context: { projectType: "web-app" },
    barra: { criteria: [], rifiuti: [] },
    memory: { routes: [] },
    triggersSecurity: false,
  };

  it("returns SECURITY_ROUTE when triggersSecurity is true", () => {
    const input = { ...baseInput, triggersSecurity: true };
    const result = decide(input);
    expect(result).toEqual(SECURITY_ROUTE);
  });

  it("routes 'costruire' to correct stages", () => {
    const input = { ...baseInput, intent: "costruire" };
    const result = decide(input);
    expect(result.intent).toBe("costruire");
    expect(result.stages.map((s) => s.name)).toContain("mind-brainstorming");
    expect(result.stages.map((s) => s.name)).toContain("mind-planning");
    expect(result.stages.map((s) => s.name)).toContain("mind-implementation");
    expect(result.stages.map((s) => s.name)).toContain("mind-verification");
    expect(result.gate).toBe("verification");
  });

  it("routes 'design-ui' to correct stages", () => {
    const input = { ...baseInput, intent: "design-ui" };
    const result = decide(input);
    expect(result.intent).toBe("design-ui");
    expect(result.stages.map((s) => s.name)).toContain("frontend-design");
    expect(result.stages.map((s) => s.name)).toContain("design-system");
    expect(result.stages.map((s) => s.name)).toContain("mind-verification");
    expect(result.gate).toBe("mind-verification");
  });

  it("routes 'fixare' to correct stages", () => {
    const input = { ...baseInput, intent: "fixare" };
    const result = decide(input);
    expect(result.intent).toBe("fixare");
    expect(result.stages.map((s) => s.name)).toContain("mind-debugging");
    expect(result.stages.map((s) => s.name)).toContain("mind-implementation");
    expect(result.stages.map((s) => s.name)).toContain("mind-verification");
    expect(result.gate).toBe("mind-verification");
  });

  it("routes 'esplorare' to correct stages", () => {
    const input = { ...baseInput, intent: "esplorare" };
    const result = decide(input);
    expect(result.intent).toBe("esplorare");
    expect(result.stages.map((s) => s.name)).toContain("mind-explore");
    expect(result.gate).toBe("memory");
  });

  it("routes 'decidere' to correct stages", () => {
    const input = { ...baseInput, intent: "decidere" };
    const result = decide(input);
    expect(result.intent).toBe("decidere");
    expect(result.stages.map((s) => s.name)).toContain("mind-consult");
    expect(result.stages.map((s) => s.name)).toContain("mind-research");
    expect(result.gate).toBe("approval");
  });

  it("routes 'rilasciare' to correct stages", () => {
    const input = { ...baseInput, intent: "rilasciare" };
    const result = decide(input);
    expect(result.intent).toBe("rilasciare");
    expect(result.stages.map((s) => s.name)).toContain("mind-release");
    expect(result.stages.map((s) => s.name)).toContain("mind-verification");
    expect(result.gate).toBe("mind-verification");
  });

  it("routes 'scrivere' to correct stages", () => {
    const input = { ...baseInput, intent: "scrivere" };
    const result = decide(input);
    expect(result.intent).toBe("scrivere");
    expect(result.stages.map((s) => s.name)).toContain("mind-docs");
    expect(result.stages.map((s) => s.name)).toContain("mind-copy");
    expect(result.stages.map((s) => s.name)).toContain("mind-verification");
    expect(result.gate).toBe("mind-verification");
  });

  it("routes 'manutenere' to correct stages", () => {
    const input = { ...baseInput, intent: "manutenere" };
    const result = decide(input);
    expect(result.intent).toBe("manutenere");
    expect(result.stages.map((s) => s.name)).toContain("mind-system-sync");
    expect(result.stages.map((s) => s.name)).toContain("mind-verification");
    expect(result.gate).toBe("mind-verification");
  });

  it("applies barra filter to remove prohibited stages", () => {
    const input = {
      ...baseInput,
      intent: "costruire",
      barra: {
        criteria: ["Niente codice senza design approvato"],
        rifiuti: [],
      },
    };
    const result = decide(input);
    expect(result.stages.map((s) => s.name)).not.toContain("implementation");
  });

  it("applies memory boost when available", () => {
    const input = {
      ...baseInput,
      intent: "costruire",
      memory: {
        routes: [
          { intent: "costruire", projectType: "web-app", success: true, score: 0.9 },
        ],
      },
    };
    const result = decide(input);
    expect(result.budget).toBeDefined();
    expect(result.fallback).toBeDefined();
  });

  it("uses conservative fallback for ambiguous intent", () => {
    const input = { ...baseInput, intent: "sconosciuto" as any };
    const result = decide(input);
    expect(result.intent).toBe("esplorare");
    expect(result.fallback).toBe(true);
  });

  it("returns pure function - no side effects", () => {
    const input = { ...baseInput };
    const result1 = decide(input);
    const result2 = decide(input);
    expect(result1).toEqual(result2);
  });
});

describe("game route decision", () => {
  it("routes the acceptance prompt to an explicit game route", () => {
    const route = decideFromText(
      "Crea un mini gioco 3D in cui un cubo si muove su un piano con WASD e la camera lo segue"
    );
    expect(route.intent).toBe("gioco");
    expect(route.gate).toBe("playable");
    expect(route.stages.map((s) => s.name)).toEqual([
      "game-boot",
      "game-movement",
      "game-camera",
      "game-interaction",
      "game-loop",
      "game-polish",
    ]);
    expect(route.game?.engine).toBe("three");
    expect(route.game?.dimension).toBe("3d");
    expect(route.game?.declared).toBe(true);
  });
});

describe("SECURITY_ROUTE", () => {
  it("has correct structure", () => {
    expect(SECURITY_ROUTE.intent).toBe("security");
    expect(SECURITY_ROUTE.stages.length).toBeGreaterThan(0);
    expect(SECURITY_ROUTE.gate).toBe("auth");
    expect(SECURITY_ROUTE.budget).toBeDefined();
    expect(SECURITY_ROUTE.fallback).toBe(false);
  });
});