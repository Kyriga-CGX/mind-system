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

  it("routes a security trigger through the security system", () => {
    const input = { ...baseInput, text: "red team su un servizio", triggersSecurity: true };
    const result = decide(input);
    expect(result.intent).toBe("security");
    expect(result.system?.id).toBe("security");
    expect(result.system?.mode).toBe("red-team");
    expect(result.gate).toBe("auth");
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

describe("system routing on decided routes", () => {
  it("attaches the implementation system to a build prompt", () => {
    const route = decideFromText("aggiungi il login OAuth");
    expect(route.system?.id).toBe("implementazione");
    expect(route.system?.skills).toContain("mind-planning");
    expect(route.gate).toBe("verification");
  });

  it("attaches the game system with the engine skill", () => {
    const route = decideFromText(
      "Crea un mini gioco 3D in cui un cubo si muove con WASD e la camera lo segue"
    );
    expect(route.system?.id).toBe("game");
    expect(route.system?.gate).toBe("playable");
    expect(route.system?.skills).toContain("mind-game-pipeline");
    expect(route.system?.skills).toContain("three-3d");
  });

  it("attaches the release system", () => {
    const route = decideFromText("fai una release 1.2.0 con changelog");
    expect(route.system?.id).toBe("release");
    expect(route.system?.skills).toContain("mind-release-pipeline");
  });

  it("attaches security modes and their gate", () => {
    const audit = decideFromText("fai un audit di sicurezza");
    expect(audit.system?.id).toBe("security");
    expect(audit.system?.mode).toBe("audit");
    expect(audit.gate).toBe("verification");

    const red = decideFromText("red team su un servizio web");
    expect(red.system?.id).toBe("security");
    expect(red.system?.mode).toBe("red-team");
    expect(red.gate).toBe("auth");
  });

  it("attaches reverse on explore and requires auth", () => {
    const route = decideFromText("analizza questo APK senza sorgente");
    expect(route.intent).toBe("esplorare");
    expect(route.system?.id).toBe("reverse");
    expect(route.gate).toBe("auth");
    expect(route.stages.map((stage) => stage.name)).toContain("mind-reverse-pipeline");
  });

  it("attaches migration-data and replaces the maintenance stages", () => {
    const route = decideFromText("migra il database a Postgres");
    expect(route.system?.id).toBe("migration-data");
    expect(route.stages.map((stage) => stage.name)).toEqual([
      "mind-migration",
      "mind-data-pipeline",
      "mind-verification",
    ]);
  });

  it("leaves light routes without a system", () => {
    expect(decideFromText("scrivi il README").system).toBeUndefined();
    expect(decideFromText("nuovo progetto: onboarding").system).toBeUndefined();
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