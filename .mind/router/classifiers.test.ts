import { describe, it, expect } from "vitest";
import {
  classifyIntent,
  barraFilter,
  memoryBoost,
  Intent,
  Stage,
} from "./classifiers.js";

describe("classifyIntent", () => {
  it("classifies 'costruire' intent for feature development", () => {
    const input = {
      text: "crea una nuova feature per il login utente",
      context: { hasCode: true },
    };
    const result = classifyIntent(input);
    expect(result).toBe("costruire");
  });

  it("classifies 'design-ui' intent for UI work", () => {
    const input = {
      text: "ridisegna la dashboard con nuovo design system",
      context: { hasUI: true },
    };
    const result = classifyIntent(input);
    expect(result).toBe("design-ui");
  });

  it("classifies 'fixare' intent for bug fixes", () => {
    const input = {
      text: "il login non funziona, errore 500",
      context: { hasError: true },
    };
    const result = classifyIntent(input);
    expect(result).toBe("fixare");
  });

  it("classifies 'esplorare' intent for code exploration", () => {
    const input = {
      text: "come funziona il modulo auth?",
      context: { isQuestion: true },
    };
    const result = classifyIntent(input);
    expect(result).toBe("esplorare");
  });

  it("classifies 'decidere' intent for architecture decisions", () => {
    const input = {
      text: "quale database usare per il nuovo progetto?",
      context: { isDecision: true },
    };
    const result = classifyIntent(input);
    expect(result).toBe("decidere");
  });

  it("classifies 'rilasciare' intent for releases", () => {
    const input = {
      text: "fai una release 1.2.0 con changelog",
      context: { isRelease: true },
    };
    const result = classifyIntent(input);
    expect(result).toBe("rilasciare");
  });

  it("classifies 'scrivere' intent for documentation", () => {
    const input = {
      text: "scrivi la documentazione API",
      context: { isWriting: true },
    };
    const result = classifyIntent(input);
    expect(result).toBe("scrivere");
  });

  it("classifies 'manutenere' intent for system maintenance", () => {
    const input = {
      text: "aggiorna le skill del sistema mind",
      context: { isMaintenance: true },
    };
    const result = classifyIntent(input);
    expect(result).toBe("manutenere");
  });

  it("defaults to 'esplorare' for ambiguous input", () => {
    const input = {
      text: "qualcosa di generico",
      context: {},
    };
    const result = classifyIntent(input);
    expect(result).toBe("esplorare");
  });
});

describe("barraFilter", () => {
  const mockStages: Stage[] = [
    { name: "brainstorming", description: "esplora idee" },
    { name: "implementation", description: "scrivi codice" },
    { name: "verification", description: "testa e verifica" },
    { name: "deploy", description: "deploya in produzione" },
  ];

  const mockBarra = {
    criteria: [
      "Niente codice senza design approvato",
      "Niente deploy senza pipeline riproducibile",
    ],
    rifiuti: [
      "2026-11-25 | assunzione falsificata: fare tutto insieme accelera",
    ],
  };

  it("filters out stages prohibited by barra criteria", () => {
    const result = barraFilter(mockStages, mockBarra);
    expect(result.map((s) => s.name)).not.toContain("implementation");
    expect(result.map((s) => s.name)).not.toContain("deploy");
  });

  it("keeps allowed stages", () => {
    const result = barraFilter(mockStages, mockBarra);
    expect(result.map((s) => s.name)).toContain("brainstorming");
    expect(result.map((s) => s.name)).toContain("verification");
  });

  it("returns all stages when barra is empty", () => {
    const result = barraFilter(mockStages, { criteria: [], rifiuti: [] });
    expect(result.length).toBe(4);
  });
});

describe("memoryBoost", () => {
  it("prefers known good routes from memory", () => {
    const intent = "costruire";
    const context = { projectType: "web-app" };
    const memory = {
      routes: [
        { intent: "costruire", projectType: "web-app", success: true, score: 0.9 },
        { intent: "costruire", projectType: "cli", success: true, score: 0.7 },
      ],
    };

    const result = memoryBoost(intent, context, memory);
    expect(result.preferredRoute).toBeDefined();
    expect(result.confidence).toBeGreaterThan(0.5);
  });

  it("returns no preference when no matching memory", () => {
    const intent = "costruire";
    const context = { projectType: "mobile" };
    const memory = {
      routes: [
        { intent: "costruire", projectType: "web-app", success: true, score: 0.9 },
      ],
    };

    const result = memoryBoost(intent, context, memory);
    expect(result.preferredRoute).toBeNull();
    expect(result.confidence).toBe(0);
  });
});