import { z } from "zod";

export const IntentSchema = z.enum([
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
]);

export type Intent = z.infer<typeof IntentSchema>;

export const StageSchema = z.object({
  name: z.string(),
  description: z.string(),
  required: z.boolean().default(true),
  estimatedTimeMs: z.number().optional(),
  /** Gate name for this stage. Falls back to the route gate when omitted. */
  gate: z.string().optional(),
  /** Measurable acceptance criteria. The playable gate maps to these. */
  acceptance: z.array(z.string()).optional(),
});

export type Stage = z.infer<typeof StageSchema>;

export const GateSchema = z.enum([
  "verification",
  "mind-verification",
  "memory",
  "approval",
  "auth",
  "design-approval",
  "deploy-approval",
  "playable",
]);

export type Gate = z.infer<typeof GateSchema>;

export const EngineSchema = z.enum(["three", "godot", "unity", "unknown"]);
export type Engine = z.infer<typeof EngineSchema>;

export const SystemIdSchema = z.enum([
  "implementazione",
  "design",
  "debug",
  "security",
  "release",
  "migration-data",
  "game",
  "research",
  "reverse",
]);

export type SystemId = z.infer<typeof SystemIdSchema>;

export const SecurityModeSchema = z.enum(["audit", "bug-hunting", "red-team"]);
export type SecurityMode = z.infer<typeof SecurityModeSchema>;

export const SystemSpecSchema = z.object({
  id: SystemIdSchema,
  /** Skills to load for this system, including using-mind. */
  skills: z.array(z.string()),
  gate: z.string(),
  mode: SecurityModeSchema.optional(),
  reason: z.string(),
});

export type SystemSpec = z.infer<typeof SystemSpecSchema>;

export const GameSpecSchema = z.object({
  engine: EngineSchema.default("three"),
  dimension: z.enum(["2d", "3d"]).default("3d"),
  genre: z.string().default("movement-sandbox"),
  /** True when the engine was not named by the user and the simplest path was declared. */
  declared: z.boolean().default(false),
});

export type GameSpec = z.infer<typeof GameSpecSchema>;

export const BudgetSchema = z.object({
  maxCalls: z.number().default(50),
  maxTimeMs: z.number().default(300000),
  maxTokens: z.number().default(100000),
});

export type Budget = z.infer<typeof BudgetSchema>;

export const RouteSchema = z.object({
  intent: IntentSchema,
  stages: z.array(StageSchema),
  gate: GateSchema,
  budget: BudgetSchema,
  fallback: z.boolean().default(false),
  game: GameSpecSchema.optional(),
  system: SystemSpecSchema.optional(),
});

export type Route = z.infer<typeof RouteSchema>;

export const BarraCriteriaSchema = z.array(z.string());
export type BarraCriteria = z.infer<typeof BarraCriteriaSchema>;

export const BarraRifiutoSchema = z.object({
  date: z.string(),
  assumption: z.string(),
  expected: z.string(),
  observed: z.string(),
});

export type BarraRifiuto = z.infer<typeof BarraRifiutoSchema>;

export const BarraSchema = z.object({
  criteria: BarraCriteriaSchema,
  rifiuti: z.array(BarraRifiutoSchema),
});

export type Barra = z.infer<typeof BarraSchema>;

export const MemoryRouteSchema = z.object({
  intent: IntentSchema,
  projectType: z.string().optional(),
  success: z.boolean(),
  score: z.number().min(0).max(1),
});

export type MemoryRoute = z.infer<typeof MemoryRouteSchema>;

export const MemorySchema = z.object({
  routes: z.array(MemoryRouteSchema),
});

export type Memory = z.infer<typeof MemorySchema>;

export const ContextSchema = z.object({
  projectType: z.string().optional(),
  hasCode: z.boolean().optional(),
  hasUI: z.boolean().optional(),
  hasError: z.boolean().optional(),
  isQuestion: z.boolean().optional(),
  isDecision: z.boolean().optional(),
  isRelease: z.boolean().optional(),
  isWriting: z.boolean().optional(),
  isMaintenance: z.boolean().optional(),
  isGame: z.boolean().optional(),
  isOnboarding: z.boolean().optional(),
  engine: EngineSchema.optional(),
  dimension: z.enum(["2d", "3d"]).optional(),
  genre: z.string().optional(),
});

export type Context = z.infer<typeof ContextSchema>;

export const RouterInputSchema = z.object({
  intent: IntentSchema.optional(),
  text: z.string().optional(),
  context: ContextSchema.default({}),
  barra: BarraSchema.default({ criteria: [], rifiuti: [] }),
  memory: MemorySchema.default({ routes: [] }),
  triggersSecurity: z.boolean().default(false),
});

export type RouterInput = z.infer<typeof RouterInputSchema>;

export const IntentClassifierInputSchema = z.object({
  text: z.string().optional(),
  context: ContextSchema,
});

export type IntentClassifierInput = z.infer<typeof IntentClassifierInputSchema>;

export const MemoryBoostResultSchema = z.object({
  preferredRoute: RouteSchema.nullish(),
  confidence: z.number().min(0).max(1),
});

export type MemoryBoostResult = z.infer<typeof MemoryBoostResultSchema>;

// ---------------------------------------------------------------------------
// Budgets
// ---------------------------------------------------------------------------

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

export const GAME_BUDGET: Budget = {
  maxCalls: 60,
  maxTimeMs: 600000,
  maxTokens: 120000,
};

// ---------------------------------------------------------------------------
// Single source of truth for routes
// ---------------------------------------------------------------------------

export const SECURITY_ROUTE: Route = {
  intent: "security",
  stages: [
    { name: "mind-auth-gate", description: "Autorizzazione per attività offensive", required: true },
    { name: "mind-security", description: "Analisi sicurezza e threat modeling", required: true },
    { name: "mind-verification", description: "Verifica finale", required: true },
  ],
  gate: "auth",
  budget: SECURITY_BUDGET,
  fallback: false,
};

export const CONSERVATIVE_ROUTE: Route = {
  intent: "esplorare",
  stages: [
    { name: "mind-explore", description: "Esplorazione codebase", required: true },
  ],
  gate: "memory",
  budget: DEFAULT_BUDGET,
  fallback: true,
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
    gate: "verification",
  },
  gioco: {
    intent: "gioco",
    stages: [
      {
        name: "game-boot",
        description: "La scena si avvia senza errori runtime bloccanti e renderizza frame reali",
        required: true,
        gate: "playable",
        acceptance: ["nessuna eccezione non gestita", "canvas/render presente", "frame > 0"],
      },
      {
        name: "game-movement",
        description: "Un input di movimento sposta il player oltre la soglia",
        required: true,
        gate: "playable",
        acceptance: ["W/ArrowUp simulato", "delta posizione > soglia", "screenshot before/during/after"],
      },
      {
        name: "game-camera",
        description: "La camera segue il player in modo coerente",
        required: true,
        gate: "playable",
        acceptance: ["camera delta coerente con player", "nessun jitter oltre tolleranza"],
      },
      {
        name: "game-interaction",
        description: "Almeno un'interazione base verificabile (raccolta, trigger, collisione)",
        required: true,
        gate: "playable",
        acceptance: ["azione simulata", "stato osservabile cambiato"],
      },
      {
        name: "game-loop",
        description: "Loop minimo con obiettivo raggiungibile e condizione di fine",
        required: true,
        gate: "playable",
        acceptance: ["obiettivo definito", "condizione di vittoria verificata"],
      },
      {
        name: "game-polish",
        description: "Feedback, frame time e log puliti",
        required: true,
        gate: "playable",
        acceptance: ["FPS/frame time sopra soglia", "zero errori console", "controlli documentati"],
      },
    ],
    gate: "playable",
    game: { engine: "three", dimension: "3d", genre: "movement-sandbox", declared: true },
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
    gate: "mind-verification",
  },
  fixare: {
    intent: "fixare",
    stages: [
      { name: "mind-debugging", description: "Root cause analysis", required: true },
      { name: "mind-implementation", description: "Fix implementazione", required: true },
      { name: "mind-verification", description: "Test che falliva ora passa", required: true },
    ],
    gate: "mind-verification",
  },
  esplorare: {
    intent: "esplorare",
    stages: [
      { name: "mind-explore", description: "Esplorazione codebase", required: true },
    ],
    gate: "memory",
  },
  decidere: {
    intent: "decidere",
    stages: [
      { name: "mind-consult", description: "Consulenza e ragionamento", required: true },
      { name: "mind-research", description: "Ricerca tecnica se serve", required: false },
    ],
    gate: "approval",
  },
  rilasciare: {
    intent: "rilasciare",
    stages: [
      { name: "mind-release", description: "Gestione release", required: true },
      { name: "mind-devops", description: "Deploy e infrastruttura", required: false },
      { name: "mind-incident", description: "Incident response se serve", required: false },
      { name: "mind-verification", description: "Build e test finali", required: true },
    ],
    gate: "mind-verification",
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
    gate: "mind-verification",
  },
  manutenere: {
    intent: "manutenere",
    stages: [
      { name: "mind-system-sync", description: "Sincronizza sistema mind", required: true },
      { name: "ecosystem-health-check", description: "Verifica salute ecosistema", required: false },
      { name: "mind-verification", description: "Verifica integrità", required: true },
    ],
    gate: "mind-verification",
  },
  security: {
    intent: "security",
    stages: [
      { name: "mind-auth-gate", description: "Autorizzazione per attività offensive", required: true },
      { name: "mind-security", description: "Analisi sicurezza e threat modeling", required: true },
      { name: "mind-verification", description: "Verifica finale", required: true },
    ],
    gate: "auth",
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
    gate: "verification",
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
    case "gioco":
      return GAME_BUDGET;
    default:
      return DEFAULT_BUDGET;
  }
}
