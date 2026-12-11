/**
 * Route table facade.
 *
 * The single source of truth lives in `./types.ts`. This file used to hold a
 * second, divergent copy of DEFAULT_ROUTES (rilasciare/scrivere/manutenere
 * differed from the copy in types.ts). It now only re-exports, so there is one
 * table and no drift.
 */
export {
  DEFAULT_BUDGET,
  SECURITY_BUDGET,
  FIXARE_BUDGET,
  RELEASE_BUDGET,
  GAME_BUDGET,
  DEFAULT_ROUTES,
  FALLBACK_CHAIN,
  getFallbackIntent,
  isPipelineRoute,
  getRouteForIntent,
  getBudgetForIntent,
} from "./types.js";
