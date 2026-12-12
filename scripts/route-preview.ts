#!/usr/bin/env node
/**
 * Print the route a prompt resolves to. Useful to debug the router without a
 * model in the loop.
 *
 *   npx tsx scripts/route-preview.ts "Crea un mini gioco 3D con WASD"
 */

import { decideFromText } from "../.mind/router/decision-tree.js";

const text =
  process.argv.slice(2).join(" ").trim() ||
  "Crea un mini gioco 3D in cui un cubo si muove su un piano con WASD e la camera lo segue";

const route = decideFromText(text);

console.log(
  JSON.stringify(
    {
      prompt: text,
      intent: route.intent,
      gate: route.gate,
      fallback: route.fallback,
      game: route.game ?? null,
      system: route.system ?? null,
      stages: route.stages.map((stage) => ({
        name: stage.name,
        gate: stage.gate ?? route.gate,
        acceptance: stage.acceptance ?? [],
      })),
      budget: route.budget,
    },
    null,
    2
  )
);
