/**
 * Model-visible context for the mind plugin.
 *
 * Two layers:
 * - a stable prefix (never changes per prompt) so local models can reuse the
 *   prompt cache;
 * - a variable route card + distilled barra appended after it.
 *
 * The barra is distilled: global criteria are kept short, project criteria are
 * included only when they share a token with the current task. Material from
 * another project must not leak into the prompt.
 */

import { existsSync, readFileSync, statSync } from "node:fs";
import type { Route } from "../router/types.js";

export const STABLE_PREFIX = [
  "MIND v4 — orchestrazione.",
  "Regola: dichiara INTENT → STAGE → GATE prima di agire.",
  "Un lavoro è DONE solo con un comando eseguito e l'output citato.",
  "Se manca la prova, lo stato è BLOCKED, non 'quasi finito'.",
  "Segreti: mai in chat, mai nei tool.",
].join("\n");

export interface RouteCardOptions {
  /** Current stage index (0-based). Defaults to 0. */
  stageIndex?: number;
  /** Skill names to load for the route. Defaults to unique stage names. */
  skills?: string[];
  /** Max characters for the variable card. */
  maxChars?: number;
  /** Local-model mode: shorter card, no persona. */
  localModel?: boolean;
}

const STOPWORDS = new Set([
  "della", "dello", "delle", "degli", "dalla", "dalle", "dagli", "questo", "questa",
  "questi", "queste", "sono", "come", "con", "per", "che", "non", "una", "uno",
  "gli", "del", "dei", "nel", "nella", "alla", "allo", "sul", "sui", "più", "anche",
  "the", "and", "with", "from", "that", "this", "into", "your",
]);

function tokens(text: string): string[] {
  return (text || "")
    .toLowerCase()
    .split(/[^a-z0-9àèéìòù]+/i)
    .filter((word) => word.length >= 4 && !STOPWORDS.has(word));
}

function sharesToken(text: string, taskTokens: Set<string>): boolean {
  return tokens(text).some((token) => taskTokens.has(token));
}

function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  return text.slice(0, Math.max(0, max - 1)).trimEnd() + "…";
}

function sectionLines(markdown: string, heading: string): string[] {
  const lines = markdown.split(/\r?\n/);
  const result: string[] = [];
  let inside = false;
  for (const line of lines) {
    const trimmed = line.trim();
    if (/^##\s+/.test(trimmed)) {
      inside = trimmed.toLowerCase().includes(heading.toLowerCase());
      continue;
    }
    if (inside && trimmed.startsWith("- ")) result.push(trimmed.slice(2).trim());
  }
  return result;
}

export interface DistilledBarraOptions {
  maxChars?: number;
  maxGlobal?: number;
  maxProject?: number;
  maxRifiuti?: number;
}

export function distillBarra(
  globalText: string,
  projectText: string,
  taskText: string,
  options: DistilledBarraOptions = {}
): string {
  const maxChars = options.maxChars ?? 1200;
  const maxGlobal = options.maxGlobal ?? 4;
  const maxProject = options.maxProject ?? 2;
  const maxRifiuti = options.maxRifiuti ?? 1;

  const taskTokens = new Set(tokens(taskText));
  const parts: string[] = [];

  const globalCriteria = sectionLines(globalText, "Barra").map((line) => truncate(line, 180));
  if (globalCriteria.length > 0) {
    parts.push("Barra globale:");
    for (const criterion of globalCriteria.slice(0, maxGlobal)) parts.push(`- ${criterion}`);
  }

  const projectCriteria = sectionLines(projectText, "Barra");
  const relevant = projectCriteria
    .filter((line) => sharesToken(line, taskTokens))
    .map((line) => truncate(line, 180));

  if (relevant.length > 0) {
    parts.push("Barra progetto (pertinente):");
    for (const criterion of relevant.slice(0, maxProject)) parts.push(`- ${criterion}`);
  }

  const rifiuti = [
    ...sectionLines(globalText, "Rifiuti"),
    ...sectionLines(projectText, "Rifiuti"),
  ].filter((line) => sharesToken(line, taskTokens));

  if (rifiuti.length > 0) {
    parts.push("Rifiuti pertinenti:");
    for (const rifiuto of rifiuti.slice(0, maxRifiuti)) {
      parts.push(`- ${truncate(rifiuto, 200)}`);
    }
  }

  return truncate(parts.join("\n"), maxChars);
}

export interface BuiltContext {
  stablePrefix: string;
  variable: string;
  text: string;
  chars: number;
  tokenEstimate: number;
}

export function buildRouteCard(route: Route, options: RouteCardOptions = {}): string {
  const maxChars = options.maxChars ?? (options.localModel ? 700 : 1200);
  const skills =
    options.skills ??
    route.system?.skills ??
    Array.from(new Set(route.stages.map((stage) => stage.name)));
  const index = Math.min(Math.max(options.stageIndex ?? 0, 0), route.stages.length - 1);
  const current = route.stages[index];
  const pipeline = skills.find((skill) => skill.endsWith("-pipeline"));

  const lines: string[] = [];
  lines.push("MIND-ROUTE");
  lines.push(`INTENT: ${route.intent}`);
  if (route.system) {
    lines.push(`SYSTEM: ${route.system.id}${route.system.mode ? ` (${route.system.mode})` : ""}`);
  }
  lines.push(
    `STAGE: ${current ? current.name : "complete"}${current ? ` (${index + 1}/${route.stages.length})` : ""}`
  );
  lines.push(`GATE: ${route.system?.gate ?? current?.gate ?? route.gate}`);
  lines.push(`SKILLS: ${skills.join(", ") || "(nessuna)"}`);
  if (pipeline) lines.push(`PIPELINE: ${pipeline}`);
  if (route.fallback) lines.push("FALLBACK: rotta conservativa");

  if (route.game) {
    lines.push(
      `GAME: engine=${route.game.engine} dimension=${route.game.dimension} genre=${route.game.genre}` +
        (route.game.declared ? " (engine dichiarato dal sistema)" : "")
    );
  }

  if (route.intent === "gioco") {
    lines.push("BUILDER: uno solo fino a game-movement + game-camera PASS");
  }

  if (current?.acceptance?.length) {
    lines.push(`ACCEPT: ${current.acceptance.join(" · ")}`);
  }

  if (current?.description) lines.push(`NEXT: ${current.description}`);

  return truncate(lines.join("\n"), maxChars);
}

export function buildInjectedContext(
  route: Route,
  barraText: string,
  options: RouteCardOptions = {}
): BuiltContext {
  const card = buildRouteCard(route, options);
  const variable = [card, barraText ? `\n${barraText}` : ""].filter(Boolean).join("\n");
  const text = `${STABLE_PREFIX}\n\n${variable}`;
  return {
    stablePrefix: STABLE_PREFIX,
    variable,
    text,
    chars: text.length,
    tokenEstimate: Math.ceil(text.length / 4),
  };
}

/**
 * Barra file cache keyed by mtime. A change on disk is seen on the next prompt,
 * without restarting the plugin.
 */
export class BarraCache {
  private entries = new Map<string, { mtimeMs: number; content: string }>();

  load(filePath: string): string {
    if (!filePath || !existsSync(filePath)) return "";
    let mtimeMs = 0;
    try {
      mtimeMs = statSync(filePath).mtimeMs;
    } catch {
      return this.entries.get(filePath)?.content ?? "";
    }

    const cached = this.entries.get(filePath);
    if (cached && cached.mtimeMs === mtimeMs) return cached.content;

    try {
      const content = readFileSync(filePath, "utf-8");
      this.entries.set(filePath, { mtimeMs, content });
      return content;
    } catch {
      return cached?.content ?? "";
    }
  }

  invalidate(filePath?: string): void {
    if (filePath) this.entries.delete(filePath);
    else this.entries.clear();
  }
}
