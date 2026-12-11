import { describe, it, expect } from "vitest";
import {
  DEFAULT_ROUTES,
  FALLBACK_CHAIN,
  getFallbackIntent,
  isPipelineRoute,
  getRouteForIntent,
  getBudgetForIntent,
} from "./default-routes.js";
import { Intent, Route } from "./types.js";

describe("DEFAULT_ROUTES", () => {
  const expectedIntents: Intent[] = [
    "costruire",
    "gioco",
    "design-ui",
    "fixare",
    "esplorare",
    "decidere",
    "rilasciare",
    "scrivere",
    "manutenere",
    "security",
    "onboarding",
  ];

  it("has all 11 intents defined (8 + security + onboarding + gioco)", () => {
    const definedIntents = Object.keys(DEFAULT_ROUTES) as Intent[];
    expect(definedIntents.sort()).toEqual(expectedIntents.sort());
  });

  it("keeps a single source of truth with types.ts", async () => {
    const types = await import("./types.js");
    expect(DEFAULT_ROUTES).toEqual(types.DEFAULT_ROUTES);
  });

  it("each route has correct structure", () => {
    for (const [intent, route] of Object.entries(DEFAULT_ROUTES)) {
      expect(route.intent).toBe(intent);
      expect(route.stages).toBeInstanceOf(Array);
      expect(route.stages.length).toBeGreaterThan(0);
      expect(route.gate).toBeTypeOf("string");
    }
  });

  describe("costruire route", () => {
    const route = DEFAULT_ROUTES.costruire;
    it("has correct stages in order", () => {
      expect(route.stages.map((s) => s.name)).toEqual([
        "mind-brainstorming",
        "mind-planning",
        "mind-implementation",
        "mind-verification",
      ]);
    });
    it("has verification gate", () => {
      expect(route.gate).toBe("verification");
    });
    it("is pipeline (>=3 stages)", () => {
      expect(isPipelineRoute(route)).toBe(true);
    });
  });

  describe("design-ui route", () => {
    const route = DEFAULT_ROUTES["design-ui"];
    it("has correct stages in order", () => {
      expect(route.stages.map((s) => s.name)).toEqual([
        "frontend-design",
        "design-system",
        "motion",
        "mind-mark",
        "mind-verification",
      ]);
    });
    it("has mind-verification gate", () => {
      expect(route.gate).toBe("mind-verification");
    });
    it("is pipeline", () => {
      expect(isPipelineRoute(route)).toBe(true);
    });
  });

  describe("fixare route", () => {
    const route = DEFAULT_ROUTES.fixare;
    it("has correct stages in order", () => {
      expect(route.stages.map((s) => s.name)).toEqual([
        "mind-debugging",
        "mind-implementation",
        "mind-verification",
      ]);
    });
    it("has mind-verification gate", () => {
      expect(route.gate).toBe("mind-verification");
    });
    it("is pipeline", () => {
      expect(isPipelineRoute(route)).toBe(true);
    });
  });

  describe("esplorare route", () => {
    const route = DEFAULT_ROUTES.esplorare;
    it("has correct stages in order", () => {
      expect(route.stages.map((s) => s.name)).toEqual([
        "mind-explore",
      ]);
    });
    it("has memory gate", () => {
      expect(route.gate).toBe("memory");
    });
    it("is NOT pipeline (<3 stages, read-only)", () => {
      expect(isPipelineRoute(route)).toBe(false);
    });
  });

  describe("decidere route", () => {
    const route = DEFAULT_ROUTES.decidere;
    it("has correct stages in order", () => {
      expect(route.stages.map((s) => s.name)).toEqual([
        "mind-consult",
        "mind-research",
      ]);
    });
    it("has approval gate", () => {
      expect(route.gate).toBe("approval");
    });
    it("is NOT pipeline (<3 stages)", () => {
      expect(isPipelineRoute(route)).toBe(false);
    });
  });

  describe("rilasciare route", () => {
    const route = DEFAULT_ROUTES.rilasciare;
    it("has correct stages in order", () => {
      expect(route.stages.map((s) => s.name)).toEqual([
        "mind-release",
        "mind-devops",
        "mind-incident",
        "mind-verification",
      ]);
    });
    it("has mind-verification gate", () => {
      expect(route.gate).toBe("mind-verification");
    });
    it("is pipeline", () => {
      expect(isPipelineRoute(route)).toBe(true);
    });
  });

  describe("scrivere route", () => {
    const route = DEFAULT_ROUTES.scrivere;
    it("has correct stages in order", () => {
      expect(route.stages.map((s) => s.name)).toEqual([
        "mind-docs",
        "mind-copy",
        "mind-i18n",
        "mind-data",
        "mind-verification",
      ]);
    });
    it("has mind-verification gate", () => {
      expect(route.gate).toBe("mind-verification");
    });
    it("is pipeline", () => {
      expect(isPipelineRoute(route)).toBe(true);
    });
  });

  describe("manutenere route", () => {
    const route = DEFAULT_ROUTES.manutenere;
    it("has correct stages in order", () => {
      expect(route.stages.map((s) => s.name)).toEqual([
        "mind-system-sync",
        "ecosystem-health-check",
        "mind-verification",
      ]);
    });
    it("has mind-verification gate", () => {
      expect(route.gate).toBe("mind-verification");
    });
    it("is pipeline (>=3 stages)", () => {
      expect(isPipelineRoute(route)).toBe(true);
    });
  });

  describe("security route", () => {
    const route = DEFAULT_ROUTES.security;
    it("has correct stages in order", () => {
      expect(route.stages.map((s) => s.name)).toEqual([
        "mind-auth-gate",
        "mind-security",
        "mind-verification",
      ]);
    });
    it("has auth gate", () => {
      expect(route.gate).toBe("auth");
    });
    it("is pipeline", () => {
      expect(isPipelineRoute(route)).toBe(true);
    });
  });
});

describe("gioco route", () => {
  const route = DEFAULT_ROUTES.gioco;

  it("uses small sequential stages from boot to polish", () => {
    expect(route.stages.map((s) => s.name)).toEqual([
      "game-boot",
      "game-movement",
      "game-camera",
      "game-interaction",
      "game-loop",
      "game-polish",
    ]);
  });

  it("uses the playable gate on every stage", () => {
    expect(route.gate).toBe("playable");
    for (const stage of route.stages) {
      expect(stage.gate).toBe("playable");
      expect(stage.required).toBe(true);
    }
  });

  it("declares measurable acceptance criteria for every stage", () => {
    for (const stage of route.stages) {
      expect(stage.acceptance?.length ?? 0).toBeGreaterThan(0);
    }
  });

  it("declares the simplest engine when the user does not name one", () => {
    expect(route.game?.engine).toBe("three");
    expect(route.game?.dimension).toBe("3d");
  });
});

describe("FALLBACK_CHAIN", () => {
  it("maps creativo to costruire", () => {
    expect(FALLBACK_CHAIN.creativo).toBe("costruire");
  });

  it("maps anomalia to fixare", () => {
    expect(FALLBACK_CHAIN.anomalia).toBe("fixare");
  });

  it("maps domanda to decidere", () => {
    expect(FALLBACK_CHAIN.domanda).toBe("decidere");
  });

  it("maps default to esplorare", () => {
    expect(FALLBACK_CHAIN.default).toBe("esplorare");
  });
});

describe("getFallbackIntent", () => {
  it("returns costruire for creativo", () => {
    expect(getFallbackIntent("creativo")).toBe("costruire");
  });

  it("returns fixare for anomalia", () => {
    expect(getFallbackIntent("anomalia")).toBe("fixare");
  });

  it("returns decidere for domanda", () => {
    expect(getFallbackIntent("domanda")).toBe("decidere");
  });

  it("returns esplorare for default", () => {
    expect(getFallbackIntent("default")).toBe("esplorare");
  });

  it("returns esplorare for unknown type", () => {
    expect(getFallbackIntent("unknown" as any)).toBe("esplorare");
  });
});

describe("isPipelineRoute", () => {
  it("returns true for pipeline routes (>=3 stages)", () => {
    expect(isPipelineRoute(DEFAULT_ROUTES.costruire)).toBe(true);
    expect(isPipelineRoute(DEFAULT_ROUTES["design-ui"])).toBe(true);
    expect(isPipelineRoute(DEFAULT_ROUTES.fixare)).toBe(true);
    expect(isPipelineRoute(DEFAULT_ROUTES.rilasciare)).toBe(true);
    expect(isPipelineRoute(DEFAULT_ROUTES.scrivere)).toBe(true);
    expect(isPipelineRoute(DEFAULT_ROUTES.manutenere)).toBe(true);
    expect(isPipelineRoute(DEFAULT_ROUTES.security)).toBe(true);
  });

  it("returns false for non-pipeline routes (<3 stages)", () => {
    expect(isPipelineRoute(DEFAULT_ROUTES.esplorare)).toBe(false);
    expect(isPipelineRoute(DEFAULT_ROUTES.decidere)).toBe(false);
  });
});

describe("getRouteForIntent", () => {
  it("returns correct route for known intent", () => {
    const route = getRouteForIntent("costruire");
    expect(route.intent).toBe("costruire");
    expect(route.stages[0].name).toBe("mind-brainstorming");
  });

  it("returns esplorare route for unknown intent", () => {
    const route = getRouteForIntent("sconosciuto" as any);
    expect(route.intent).toBe("esplorare");
  });
});

describe("getBudgetForIntent", () => {
  it("returns SECURITY_BUDGET for security", () => {
    const budget = getBudgetForIntent("security");
    expect(budget.maxCalls).toBe(30);
    expect(budget.maxTimeMs).toBe(600000);
    expect(budget.maxTokens).toBe(50000);
  });

  it("returns FIXARE_BUDGET for fixare", () => {
    const budget = getBudgetForIntent("fixare");
    expect(budget.maxCalls).toBe(30);
    expect(budget.maxTimeMs).toBe(180000);
    expect(budget.maxTokens).toBe(50000);
  });

  it("returns RELEASE_BUDGET for rilasciare", () => {
    const budget = getBudgetForIntent("rilasciare");
    expect(budget.maxCalls).toBe(40);
    expect(budget.maxTimeMs).toBe(300000);
    expect(budget.maxTokens).toBe(80000);
  });

  it("returns DEFAULT_BUDGET for other intents", () => {
    const budget = getBudgetForIntent("costruire");
    expect(budget.maxCalls).toBe(50);
    expect(budget.maxTimeMs).toBe(300000);
    expect(budget.maxTokens).toBe(100000);
  });
});

describe("Pipeline detection rule (from barra)", () => {
  it("pipeline routes have >=3 stages", () => {
    for (const [intent, route] of Object.entries(DEFAULT_ROUTES)) {
      if (isPipelineRoute(route)) {
        expect(route.stages.length).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it("non-pipeline routes have <3 stages", () => {
    const nonPipeline = Object.entries(DEFAULT_ROUTES).filter(([, r]) => !isPipelineRoute(r));
    expect(nonPipeline.length).toBe(2);
    const nonPipelineIntents = nonPipeline.map(([intent]) => intent).sort();
    expect(nonPipelineIntents).toEqual(["decidere", "esplorare"]);
  });
});