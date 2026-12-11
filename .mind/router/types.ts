import { z } from "zod";

export const IntentSchema = z.enum([
  "costruire",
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
]);

export type Gate = z.infer<typeof GateSchema>;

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

export const SECURITY_ROUTE: Route = {
  intent: "security",
  stages: [
    { name: "mind-auth-gate", description: "Autorizzazione per attività offensive", required: true },
    { name: "mind-security", description: "Analisi sicurezza e threat modeling", required: true },
    { name: "mind-verification", description: "Verifica finale", required: true },
  ],
  gate: "auth",
  budget: { maxCalls: 30, maxTimeMs: 600000, maxTokens: 50000 },
  fallback: false,
};

export const DEFAULT_BUDGET: Budget = {
  maxCalls: 50,
  maxTimeMs: 300000,
  maxTokens: 100000,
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
      { name: "mind-verification", description: "Review contenuti", required: true },
    ],
    gate: "mind-verification",
  },
  manutenere: {
    intent: "manutenere",
    stages: [
      { name: "mind-system-sync", description: "Sincronizza sistema mind", required: true },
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
};