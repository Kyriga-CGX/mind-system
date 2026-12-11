import {
  Intent,
  Stage,
  Route,
  Budget,
  Gate,
} from "./types.js";

export const DEFAULT_BUDGET: Budget = {
  maxCalls: 50,
  maxTimeMs: 300000,
  maxTokens: 100000,
};

export const SECURITY_BUDGET: Budget = {
  maxCalls: 30,
  maxTimeMs: 600000,
  maxTokens: 50000,
};

export const FIXARE_BUDGET: Budget = {
  maxCalls: 30,
  maxTimeMs: 180000,
  maxTokens: 50000,
};

export const RELEASE_BUDGET: Budget = {
  maxCalls: 40,
  maxTimeMs: 300000,
  maxTokens: 80000,
};

export const DEFAULT_ROUTES: Record<Intent, Omit<Route, "budget" | "fallback">> = {
  costruire: {
    intent: "costruire",
    stages: [
      { name: "mind-brainstorming", description: "Esplora intenti e requisiti", required: true },
      { name: "mind-planning", description: "Piano di implementazione", required: true },
      { name: "mind-implementation", description: "Implementa la feature", required: true },
      { name: "mind-verification", description: "Verifica build e test", required: true },
    ],
    gate: "verification" as Gate,
  },
  "design-ui": {
    intent: "design-ui",
    stages: [
      { name: "frontend-design", description: "Direzione estetica", required: true },
      { name: "design-system", description: "Token e DESIGN.md", required: true },
      { name: "motion", description: "Motion design se serve", required: false },
      { name: "mind-mark", description: "Icone/marchi se serve", required: false },
      { name: "mind-verification", description: "Qualità visiva", required: true },
    ],
    gate: "mind-verification" as Gate,
  },
  fixare: {
    intent: "fixare",
    stages: [
      { name: "mind-debugging", description: "Root cause analysis", required: true },
      { name: "mind-implementation", description: "Fix implementazione", required: true },
      { name: "mind-verification", description: "Test che falliva ora passa", required: true },
    ],
    gate: "mind-verification" as Gate,
  },
  esplorare: {
    intent: "esplorare",
    stages: [
      { name: "mind-explore", description: "Esplorazione codebase", required: true },
    ],
    gate: "memory" as Gate,
  },
  decidere: {
    intent: "decidere",
    stages: [
      { name: "mind-consult", description: "Consulenza e ragionamento", required: true },
      { name: "mind-research", description: "Ricerca tecnica se serve", required: false },
    ],
    gate: "approval" as Gate,
  },
  rilasciare: {
    intent: "rilasciare",
    stages: [
      { name: "mind-release", description: "Gestione release", required: true },
      { name: "mind-devops", description: "Deploy e infrastruttura", required: false },
      { name: "mind-incident", description: "Incident response se serve", required: false },
      { name: "mind-verification", description: "Build e test finali", required: true },
    ],
    gate: "mind-verification" as Gate,
  },
  scrivere: {
    intent: "scrivere",
    stages: [
      { name: "mind-docs", description: "Documentazione tecnica", required: false },
      { name: "mind-copy", description: "Copy e contenuti", required: false },
      { name: "mind-i18n", description: "Internazionalizzazione se serve", required: false },
      { name: "mind-data", description: "Dati e report se serve", required: false },
      { name: "mind-verification", description: "Review contenuti", required: true },
    ],
    gate: "mind-verification" as Gate,
  },
  manutenere: {
    intent: "manutenere",
    stages: [
      { name: "mind-system-sync", description: "Sincronizza sistema mind", required: true },
      { name: "ecosystem-health-check", description: "Verifica salute ecosistema", required: false },
      { name: "mind-verification", description: "Verifica integrità", required: true },
    ],
    gate: "mind-verification" as Gate,
  },
  security: {
    intent: "security",
    stages: [
      { name: "mind-auth-gate", description: "Autorizzazione per attività offensive", required: true },
      { name: "mind-security", description: "Analisi sicurezza e threat modeling", required: true },
      { name: "mind-verification", description: "Verifica finale", required: true },
    ],
    gate: "auth" as Gate,
  },
  onboarding: {
    intent: "onboarding",
    stages: [
      { name: "setup", description: "Setup guidato progetto", required: true },
      { name: "digest", description: "Digest codice e convenzioni", required: true },
      { name: "architecture", description: "Analisi architettura", required: false },
      { name: "baseline-tests", description: "Baseline test", required: true },
      { name: "first-task", description: "Primo task di verifica", required: true },
    ],
    gate: "verification" as Gate,
  },
};

export const FALLBACK_CHAIN: Record<string, Intent> = {
  creativo: "costruire",
  anomalia: "fixare",
  domanda: "decidere",
  default: "esplorare",
};

export function getFallbackIntent(ambiguousType: "creativo" | "anomalia" | "domanda" | "default"): Intent {
  return FALLBACK_CHAIN[ambiguousType] || FALLBACK_CHAIN.default;
}

export function isPipelineRoute(route: Omit<Route, "budget" | "fallback">): boolean {
  return route.stages.length >= 3;
}

export function getRouteForIntent(intent: Intent): Omit<Route, "budget" | "fallback"> {
  return DEFAULT_ROUTES[intent] || DEFAULT_ROUTES.esplorare;
}

export function getBudgetForIntent(intent: Intent): Budget {
  switch (intent) {
    case "security":
      return SECURITY_BUDGET;
    case "fixare":
      return FIXARE_BUDGET;
    case "rilasciare":
      return RELEASE_BUDGET;
    default:
      return DEFAULT_BUDGET;
  }
}