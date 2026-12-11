import {
  Intent,
  Stage,
  Barra,
  Memory,
  MemoryBoostResult,
  IntentClassifierInput,
  Route,
} from "./types.js";

const INTENT_KEYWORDS: Record<Intent, string[]> = {
  costruire: [
    "crea",
    "costruisci",
    "implementa",
    "sviluppa",
    "feature",
    "funzionalità",
    "aggiungi",
    "nuovo",
    "build",
    "make",
    "add",
  ],
  "design-ui": [
    "design",
    "ridisegna",
    "ui",
    "interfaccia",
    "aspetto",
    "stile",
    "tema",
    "componenti",
    "mockup",
    "wireframe",
    "frontend",
  ],
  fixare: [
    "fix",
    "ripara",
    "correggi",
    "bug",
    "errore",
    "non funziona",
    "rotto",
    "crash",
    "eccezione",
    "debug",
    "risolvi",
  ],
  esplorare: [
    "come funziona",
    "spiega",
    "capisci",
    "esplora",
    "analizza",
    "dimmi",
    "mostra",
    "codice",
    "architettura",
    "struttura",
  ],
  decidere: [
    "decidi",
    "scegli",
    "quale",
    "meglio",
    "architettura",
    "strategia",
    "tecnologia",
    "framework",
    "libreria",
    "approccio",
    "consiglio",
  ],
  rilasciare: [
    "release",
    "rilascia",
    "pubblica",
    "versione",
    "changelog",
    "tag",
    "deploy",
    "version",
    "bump",
  ],
  scrivere: [
    "scrivi",
    "documenta",
    "docs",
    "readme",
    "guida",
    "copy",
    "testo",
    "contenuto",
    "landing",
    "email",
    "annuncio",
  ],
  manutenere: [
    "aggiorna",
    "manutenzione",
    "sync",
    "sincronizza",
    "skill",
    "sistema",
    "pipeline",
    "orchestrazione",
    "upgrade",
    "migrazione",
  ],
};

export function classifyIntent(input: IntentClassifierInput): Intent {
  const text = (input.text || "").toLowerCase();
  const context = input.context;

  if (context.hasError) return "fixare";
  if (context.isRelease) return "rilasciare";
  if (context.isDecision) return "decidere";
  if (context.isWriting) return "scrivere";
  if (context.isMaintenance) return "manutenere";
  if (context.hasUI) return "design-ui";
  if (context.hasCode && !context.isQuestion) return "costruire";
  if (context.isQuestion) return "esplorare";

  let scores: Record<Intent, number> = {
    costruire: 0,
    "design-ui": 0,
    fixare: 0,
    esplorare: 0,
    decidere: 0,
    rilasciare: 0,
    scrivere: 0,
    manutenere: 0,
  };

  for (const [intent, keywords] of Object.entries(INTENT_KEYWORDS)) {
    for (const keyword of keywords) {
      if (text.includes(keyword.toLowerCase())) {
        scores[intent as Intent]++;
      }
    }
  }

  const maxScore = Math.max(...Object.values(scores));
  if (maxScore === 0) return "esplorare";

  const topIntents = Object.entries(scores)
    .filter(([, score]) => score === maxScore)
    .map(([intent]) => intent as Intent);

  const priority: Intent[] = [
    "fixare",
    "rilasciare",
    "decidere",
    "costruire",
    "design-ui",
    "scrivere",
    "manutenere",
    "esplorare",
  ];

  for (const intent of priority) {
    if (topIntents.includes(intent)) return intent;
  }

  return "esplorare";
}

export function barraFilter(stages: Stage[], barra: Barra): Stage[] {
  if (!barra.criteria.length && !barra.rifiuti.length) {
    return stages;
  }

  const prohibitedPatterns: RegExp[] = [];

  for (const criterion of barra.criteria) {
    const lower = criterion.toLowerCase();
    if (lower.includes("niente codice") || lower.includes("no code")) {
      prohibitedPatterns.push(/implementation|build|compile|deploy/i);
    }
    if (lower.includes("niente deploy") || lower.includes("no deploy")) {
      prohibitedPatterns.push(/deploy|release|publish/i);
    }
    if (lower.includes("design approvato") || lower.includes("approved design")) {
      prohibitedPatterns.push(/implementation|build/i);
    }
    if (lower.includes("pipeline riproducibile") || lower.includes("reproducible pipeline")) {
      prohibitedPatterns.push(/deploy|release/i);
    }
  }

  for (const rifiuto of barra.rifiuti) {
    const lower = (rifiuto.assumption + " " + rifiuto.observed).toLowerCase();
    if (lower.includes("tutto insieme") || lower.includes("accelera")) {
      prohibitedPatterns.push(/parallel|batch|all-at-once/i);
    }
    if (lower.includes("silenzioso") || lower.includes("background")) {
      prohibitedPatterns.push(/background|silent|auto/i);
    }
  }

  return stages.filter((stage) => {
    const name = stage.name.toLowerCase();
    const desc = stage.description.toLowerCase();
    return !prohibitedPatterns.some(
      (pattern) => pattern.test(name) || pattern.test(desc)
    );
  });
}

export function memoryBoost(
  intent: Intent,
  context: Record<string, unknown>,
  memory: Memory
): MemoryBoostResult {
  const projectType = (context.projectType as string) || "default";

  const matchingRoutes = memory.routes.filter(
    (route) =>
      route.intent === intent &&
      route.success &&
      (route.projectType === projectType || route.projectType === "default")
  );

  if (matchingRoutes.length === 0) {
    return { preferredRoute: null, confidence: 0 };
  }

  const bestRoute = matchingRoutes.reduce((best, current) =>
    current.score > best.score ? current : best
  );

  return {
    preferredRoute: null,
    confidence: bestRoute.score,
  };
}