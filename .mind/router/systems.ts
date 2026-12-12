/**
 * System routing: a small set of macro-workflows, each with 2-6 skills.
 *
 * The system is a hint, not a copy of the pipeline stages. The pipeline skill
 * (e.g. mind-design-pipeline) remains the source of truth for its stages; the
 * typed route keeps the coarse stages and the gate.
 */

import type {
  Context,
  GameSpec,
  Intent,
  SecurityMode,
  SystemId,
  SystemSpec,
} from "./types.js";

const CORE = "using-mind";

const BASE_SKILLS: Record<Exclude<SystemId, "game" | "security">, string[]> = {
  implementazione: [
    "mind-brainstorming",
    "mind-planning",
    "mind-implementation",
    "mind-testing",
    "mind-verification",
    "mind-git",
  ],
  design: [
    "frontend-design",
    "design-system",
    "mind-design-explore",
    "motion",
    "mind-mark",
    "mind-verification",
  ],
  debug: ["mind-debugging", "mind-implementation", "mind-testing", "mind-verification"],
  release: ["mind-release", "mind-release-pipeline", "mind-devops", "mind-verification"],
  "migration-data": [
    "mind-migration",
    "mind-data",
    "mind-data-pipeline",
    "mind-verification",
  ],
  research: ["mind-consult", "mind-research", "mind-research-pipeline"],
  reverse: ["mind-auth-gate", "mind-reverse", "mind-reverse-pipeline", "mind-verification"],
};

const SECURITY_SKILLS: Record<SecurityMode, string[]> = {
  audit: ["mind-security", "mind-security-audit-pipeline", "mind-verification"],
  "bug-hunting": ["mind-auth-gate", "mind-breach", "mind-breach-pipeline", "mind-verification"],
  "red-team": [
    "mind-auth-gate",
    "mind-breach",
    "mind-breach-pipeline",
    "mind-security",
    "mind-verification",
  ],
};

const SECURITY_GATE: Record<SecurityMode, string> = {
  audit: "verification",
  "bug-hunting": "auth",
  "red-team": "auth",
};

const SECURITY_REASON: Record<SecurityMode, string> = {
  audit: "analisi difensiva: threat model e remediation",
  "bug-hunting": "ricerca vulnerabilità autorizzata: serve auth-gate",
  "red-team": "simulazione avversaria autorizzata: serve auth-gate",
};

function unique(values: string[]): string[] {
  return Array.from(new Set(values));
}

function spec(
  id: SystemId,
  skills: string[],
  gate: string,
  reason: string,
  mode?: SecurityMode
): SystemSpec {
  return {
    id,
    skills: unique([CORE, ...skills]),
    gate,
    reason,
    ...(mode ? { mode } : {}),
  };
}

export function detectSecurityMode(text: string): SecurityMode {
  const lower = (text || "").toLowerCase();
  if (/(red.?team|avversar|adversar|simulazione avversaria)/.test(lower)) return "red-team";
  if (/(bug.?bounty|bug.?hunting|vulnerab|pentest|penetration|exploit|owasp|fuzz|cve)/.test(lower)) {
    return "bug-hunting";
  }
  return "audit";
}

export function isReverseRequest(text: string): boolean {
  return /(reverse|decompil|apk|binario|firmware|wasm|electron|senza sorgente|artefatto shipped|bytecode)/i.test(
    text || ""
  );
}

export function isMigrationOrDataRequest(text: string): boolean {
  return /(migra|migration|upgrade|cambio stack|refactor di stack|etl|dataset|import dati)/i.test(
    text || ""
  );
}

function gameSpec(game?: GameSpec): SystemSpec {
  const engineSkill = game?.engine === "godot" ? "godot-3d" : "three-3d";
  const skills = ["mind-game-pipeline", engineSkill, "mind-verification"];
  if (game?.genre === "platformer") skills.push("genre-platformer");
  if (game?.dimension === "3d") skills.push("discipline-physics");
  return spec("game", skills, "playable", "slice giocabile verificata dal Playable Gate");
}

export function resolveSystem(
  intent: Intent,
  text: string,
  context: Context = {},
  game?: GameSpec
): SystemSpec | null {
  switch (intent) {
    case "costruire":
      if (isMigrationOrDataRequest(text)) {
        return spec(
          "migration-data",
          BASE_SKILLS["migration-data"],
          "mind-verification",
          "migrazione o movimento dati con verifica"
        );
      }
      return spec(
        "implementazione",
        BASE_SKILLS.implementazione,
        "verification",
        "feature end-to-end: brainstorming → planning → implementation → verifica"
      );

    case "design-ui":
      return spec(
        "design",
        BASE_SKILLS.design,
        "mind-verification",
        "identità visiva e design system con verifica visiva"
      );

    case "fixare":
      return spec(
        "debug",
        BASE_SKILLS.debug,
        "mind-verification",
        "root cause prima del fix, test che falliva ora passa"
      );

    case "rilasciare":
      return spec(
        "release",
        BASE_SKILLS.release,
        "mind-verification",
        "versioning → changelog → build/test → tag"
      );

    case "manutenere":
      if (isMigrationOrDataRequest(text)) {
        return spec(
          "migration-data",
          BASE_SKILLS["migration-data"],
          "mind-verification",
          "migrazione o movimento dati con verifica"
        );
      }
      return null;

    case "decidere":
      return spec(
        "research",
        BASE_SKILLS.research,
        "approval",
        "consulenza e ricerca con fonti prima della decisione"
      );

    case "security": {
      const mode = detectSecurityMode(text);
      return spec(
        "security",
        SECURITY_SKILLS[mode],
        SECURITY_GATE[mode],
        SECURITY_REASON[mode],
        mode
      );
    }

    case "gioco":
      return gameSpec(game);

    case "esplorare":
      if (isReverseRequest(text)) {
        return spec(
          "reverse",
          BASE_SKILLS.reverse,
          "auth",
          "artefatto senza sorgente: scope e autorizzazione prima dell'analisi"
        );
      }
      return null;

    default:
      return null;
  }
}

export function systemSkills(system: SystemSpec | undefined): string[] {
  return system?.skills ?? [];
}
