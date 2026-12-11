import {
  Intent,
  Stage,
  Route,
  Budget,
  Gate,
  Barra,
  Memory,
  Context,
  RouterInput,
  SECURITY_ROUTE,
  DEFAULT_BUDGET,
  CONSERVATIVE_ROUTE,
  DEFAULT_ROUTES,
} from "./types.js";
import { classifyIntent, barraFilter, memoryBoost } from "./classifiers.js";

function getFallbackIntent(type: "default" | "creativo" | "anomalia" | "domanda"): Intent {
  switch (type) {
    case "creativo":
      return "costruire";
    case "anomalia":
      return "fixare";
    case "domanda":
      return "esplorare";
    default:
      return "esplorare";
  }
}

function getBudgetForIntent(intent: Intent): Budget {
  const baseBudget = DEFAULT_BUDGET;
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

export { SECURITY_ROUTE, DEFAULT_BUDGET, CONSERVATIVE_ROUTE, classifyIntent, barraFilter, memoryBoost };

export function decide(input: RouterInput): Route {
  if (input.triggersSecurity) {
    return { ...SECURITY_ROUTE };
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

  const budget = getBudgetForIntent(intent);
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

  if (memoryResult.confidence > 0.8 && filteredStages.length < baseRoute.stages.length) {
    route.fallback = true;
  }

  return route;
}

export function decideFromText(text: string, context: Context = {}): Route {
  const intent = classifyIntent({ text, context });
  const input: RouterInput = {
    intent,
    context,
    barra: { criteria: [], rifiuti: [] },
    memory: { routes: [] },
    triggersSecurity: false,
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