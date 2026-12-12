import {
  Intent,
  Stage,
  Barra,
  Memory,
  MemoryBoostResult,
  IntentClassifierInput,
  Context,
  GameSpec,
  Engine,
  DEFAULT_ROUTES,
  getBudgetForIntent,
} from "./types.js";

const INTENT_KEYWORDS: Record<Intent, string[]> = {
  costruire: [
    "crea",
    "costruisci",
    "implementa",
    "sviluppa",
    "feature",
    "funzionalità",
    "funzionalita",
    "aggiungi",
    "nuovo",
    "build",
    "make",
    "add",
  ],
  gioco: [
    "gioco",
    "videogioco",
    "game",
    "gameplay",
    "3d",
    "2d",
    "three",
    "three.js",
    "webgl",
    "canvas",
    "godot",
    "unity",
    "unreal",
    "player",
    "camera",
    "wasd",
    "cubo",
    "scena",
    "sprite",
    "shader",
    "fps",
    "level",
    "prototipo giocabile",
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
    "migra",
    "migrare",
    "etl",
    "dataset",
  ],
  security: [
    "sicurezza",
    "security",
    "vulnerabilità",
    "vulnerabilita",
    "exploit",
    "xss",
    "csrf",
    "sqli",
    "owasp",
    "penetration test",
    "pentest",
    "red team",
    "threat model",
    "hardening",
    "cve",
    "injection",
  ],
  onboarding: [
    "onboarding",
    "nuovo progetto",
    "nuovo repository",
    "nuovo repo",
    "setup progetto",
    "primo giorno",
    "primi passi",
    "configura il progetto",
    "prendi confidenza",
  ],
};

const PRIORITY: Intent[] = [
  "fixare",
  "security",
  "rilasciare",
  "gioco",
  "decidere",
  "onboarding",
  "costruire",
  "design-ui",
  "scrivere",
  "manutenere",
  "esplorare",
];

function emptyScores(): Record<Intent, number> {
  return {
    costruire: 0,
    gioco: 0,
    "design-ui": 0,
    fixare: 0,
    esplorare: 0,
    decidere: 0,
    rilasciare: 0,
    scrivere: 0,
    manutenere: 0,
    security: 0,
    onboarding: 0,
  };
}

export function classifyIntent(input: IntentClassifierInput): Intent {
  const text = (input.text || "").toLowerCase();
  const context = input.context;

  if (context.hasError) return "fixare";
  if (context.isGame) return "gioco";
  if (context.isOnboarding) return "onboarding";
  if (context.isRelease) return "rilasciare";
  if (context.isDecision) return "decidere";
  if (context.isWriting) return "scrivere";
  if (context.isMaintenance) return "manutenere";
  if (context.hasUI) return "design-ui";

  const keywordIntent = topIntent(scoreKeywords(text));

  if (context.hasCode && !context.isQuestion) {
    // A codebase context must not hide a game/security/onboarding task: those
    // intents have their own route and gate.
    if (
      keywordIntent === "gioco" ||
      keywordIntent === "security" ||
      keywordIntent === "onboarding"
    ) {
      return keywordIntent;
    }
    return "costruire";
  }

  if (context.isQuestion) return "esplorare";

  return keywordIntent ?? "esplorare";
}

function scoreKeywords(text: string): Record<Intent, number> {
  const scores = emptyScores();
  for (const [intent, keywords] of Object.entries(INTENT_KEYWORDS)) {
    for (const keyword of keywords) {
      if (text.includes(keyword.toLowerCase())) {
        scores[intent as Intent]++;
      }
    }
  }
  return scores;
}

function topIntent(scores: Record<Intent, number>): Intent | null {
  const maxScore = Math.max(...Object.values(scores));
  if (maxScore === 0) return null;

  const topIntents = Object.entries(scores)
    .filter(([, score]) => score === maxScore)
    .map(([intent]) => intent as Intent);

  for (const intent of PRIORITY) {
    if (topIntents.includes(intent)) return intent;
  }

  return null;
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

  const base = DEFAULT_ROUTES[intent];
  const preferredRoute = base
    ? {
        ...base,
        budget: getBudgetForIntent(intent),
        fallback: false,
      }
    : null;

  return {
    preferredRoute,
    confidence: bestRoute.score,
  };
}

const ENGINE_HINTS: Array<{ engine: Engine; pattern: RegExp }> = [
  { engine: "godot", pattern: /\bgodot\b/i },
  { engine: "unity", pattern: /\bunity\b/i },
  { engine: "three", pattern: /\b(three(?:\.js)?|threejs|webgl|canvas|browser|web)\b/i },
];

const GENRE_HINTS: Array<{ genre: string; pattern: RegExp }> = [
  { genre: "platformer", pattern: /\bplatformer|sidescroller|salto|jump\b/i },
  { genre: "shooter", pattern: /\bshooter|sparatutto|fps\b/i },
  { genre: "rpg", pattern: /\brpg|gdr\b/i },
  { genre: "racing", pattern: /\bracing|corse|gara\b/i },
  { genre: "puzzle", pattern: /\bpuzzle|rompicapo\b/i },
  { genre: "roguelike", pattern: /\broguelike\b/i },
  { genre: "survival", pattern: /\bsurvival|sopravvivenza\b/i },
];

/**
 * Resolve engine/dimension/genre for a game task.
 *
 * When the user does not name an engine, we declare the simplest testable path
 * (Three.js in the browser) instead of opening ten possibilities.
 */
export function resolveGameSpec(text: string, context: Context = {}): GameSpec {
  const lower = text || "";

  let engine: Engine | undefined = context.engine;
  if (!engine) {
    for (const hint of ENGINE_HINTS) {
      if (hint.pattern.test(lower)) {
        engine = hint.engine;
        break;
      }
    }
  }

  const declared = engine === undefined;
  const resolvedEngine: Engine = engine ?? "three";

  const dimension: "2d" | "3d" =
    context.dimension ?? (/\b2d\b/i.test(lower) ? "2d" : "3d");

  let genre = context.genre;
  if (!genre) {
    for (const hint of GENRE_HINTS) {
      if (hint.pattern.test(lower)) {
        genre = hint.genre;
        break;
      }
    }
  }

  return {
    engine: resolvedEngine,
    dimension,
    genre: genre ?? "movement-sandbox",
    declared,
  };
}
