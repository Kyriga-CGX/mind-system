import {
  Intent,
  Route,
  Budget,
  Gate,
  RouterInput,
  Context,
  SECURITY_ROUTE,
  DEFAULT_BUDGET,
  CONSERVATIVE_ROUTE,
  DEFAULT_ROUTES,
  GAME_BUDGET,
  getFallbackIntent,
  getBudgetForIntent,
} from "./types.js";
import { classifyIntent, barraFilter, memoryBoost, resolveGameSpec } from "./classifiers.js";
import { resolveSystem } from "./systems.js";

export {
  SECURITY_ROUTE,
  DEFAULT_BUDGET,
  CONSERVATIVE_ROUTE,
  classifyIntent,
  barraFilter,
  memoryBoost,
};

function adjustedBudgetForIntent(intent: Intent): Budget {
  const baseBudget = getBudgetForIntent(intent);
  switch (intent) {
    case "costruire":
    case "design-ui":
    case "rilasciare":
      return { ...baseBudget, maxCalls: baseBudget.maxCalls * 2 };
    case "fixare":
      return { ...baseBudget, maxTimeMs: baseBudget.maxTimeMs * 2 };
    case "decidere":
      return { ...baseBudget, maxTokens: baseBudget.maxTokens * 2 };
    default:
      return baseBudget;
  }
}

/**
 * Attach the macro-system and let it override the coarse stages where the
 * system has a different gate (security modes, reverse, migration).
 */
function applySystem(route: Route, intent: Intent, text: string, context: Context): Route {
  const system = resolveSystem(intent, text, context, route.game);
  if (!system) return route;

  route.system = system;
  route.gate = system.gate as Gate;

  if (intent === "security" && system.mode === "audit") {
    route.stages = [
      { name: "mind-security", description: "Analisi sicurezza e threat modeling", required: true },
      { name: "mind-security-audit-pipeline", description: "Audit completo con report", required: true },
      { name: "mind-verification", description: "Verifica finale", required: true },
    ];
  } else if (intent === "security") {
    route.stages = [
      { name: "mind-auth-gate", description: "Autorizzazione per attività offensive", required: true },
      { name: "mind-breach", description: "Assessment offensivo autorizzato", required: true },
      { name: "mind-verification", description: "Verifica finale", required: true },
    ];
  } else if (system.id === "reverse") {
    route.stages = [
      { name: "mind-auth-gate", description: "Autorizzazione all'analisi dell'artefatto", required: true },
      { name: "mind-reverse-pipeline", description: "Reverse engineering multi-sessione", required: true },
      { name: "mind-verification", description: "Verifica", required: true },
    ];
  } else if (system.id === "migration-data") {
    route.stages = [
      { name: "mind-migration", description: "Analisi del delta e piano incrementale", required: true },
      { name: "mind-data-pipeline", description: "Movimento dati e verifica", required: true },
      { name: "mind-verification", description: "Verifica finale", required: true },
    ];
  }

  return route;
}

export function decide(input: RouterInput): Route {
  if (input.triggersSecurity) {
    return applySystem({ ...SECURITY_ROUTE }, "security", input.text || "", input.context);
  }

  let intent = input.intent;
  let fallback = false;

  if (!intent) {
    intent = classifyIntent({ text: input.text, context: input.context });
  }

  if (!Object.keys(DEFAULT_ROUTES).includes(intent)) {
    intent = getFallbackIntent("default");
    fallback = true;
  }

  const baseRoute = DEFAULT_ROUTES[intent];
  if (!baseRoute) {
    return { ...CONSERVATIVE_ROUTE };
  }

  const filteredStages = barraFilter(baseRoute.stages, input.barra);

  if (filteredStages.length === 0) {
    return {
      ...baseRoute,
      stages: [{ name: "mind-verification", description: "Verifica minima", required: true }],
      gate: "mind-verification" as Gate,
      budget: DEFAULT_BUDGET,
      fallback: true,
    };
  }

  const memoryResult = memoryBoost(intent, input.context, input.memory);

  const budget = adjustedBudgetForIntent(intent);
  const adjustedBudget: Budget = {
    ...budget,
    maxCalls: memoryResult.confidence > 0.7 ? budget.maxCalls * 2 : budget.maxCalls,
  };

  const route: Route = {
    intent,
    stages: filteredStages,
    gate: baseRoute.gate,
    budget: adjustedBudget,
    fallback,
  };

  if (intent === "gioco") {
    route.game = resolveGameSpec(input.text || "", input.context);
    route.budget = { ...GAME_BUDGET };
  } else if (baseRoute.game) {
    route.game = baseRoute.game;
  }

  applySystem(route, intent, input.text || "", input.context);

  if (memoryResult.confidence > 0.8 && filteredStages.length < baseRoute.stages.length) {
    route.fallback = true;
  }

  return route;
}

export function decideFromText(text: string, context: Context = {}, triggersSecurity = false): Route {
  const intent = classifyIntent({ text, context });
  const input: RouterInput = {
    intent,
    text,
    context,
    barra: { criteria: [], rifiuti: [] },
    memory: { routes: [] },
    triggersSecurity,
  };
  return decide(input);
}

export function isConservativeFallback(route: Route): boolean {
  return route.fallback === true;
}

export function getConservativeRouteForAmbiguous(
  type: "creativo" | "anomalia" | "domanda"
): Route {
  const intent = getFallbackIntent(type);
  const baseRoute = DEFAULT_ROUTES[intent];
  return {
    ...baseRoute,
    budget: getBudgetForIntent(intent),
    fallback: true,
  };
}
