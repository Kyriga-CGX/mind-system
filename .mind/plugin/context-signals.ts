/**
 * Real router signals derived from the workspace and the live session.
 *
 * The decision tree accepts a Context (hasCode, isGame, engine, ...) plus a
 * security trigger. The plugin used to pass `{} as Context`, so the router
 * worked with text keywords only. This module fills the context from cheap
 * filesystem markers and from what the session has already done.
 */

import { existsSync, readdirSync, statSync } from "node:fs";
import { extname, join } from "node:path";
import type { Context, Engine } from "../router/types.js";

const CODE_MARKERS = [
  "package.json",
  "tsconfig.json",
  "pyproject.toml",
  "requirements.txt",
  "Cargo.toml",
  "go.mod",
  "pom.xml",
  "build.gradle",
  "build.gradle.kts",
  "Gemfile",
  "composer.json",
];

const CODE_EXTENSIONS = new Set([
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".py",
  ".cs",
  ".gd",
  ".rs",
  ".go",
  ".java",
  ".kt",
  ".rb",
  ".php",
  ".c",
  ".cpp",
  ".h",
  ".swift",
]);

export interface WorkspaceSignals {
  hasCode: boolean;
  isGame: boolean;
  engine?: Engine;
  authGate: boolean;
}

export interface SessionSignalInput {
  skillsUsed?: Iterable<string>;
  toolsUsed?: Iterable<string>;
  gatesRun?: Array<{ gate?: string; status?: string }>;
  routeIntent?: string;
}

export interface RouterSignals {
  context: Context;
  triggersSecurity: boolean;
}

const GAME_SKILL_PATTERNS: RegExp[] = [
  /^mind-game-/,
  /^godot-/,
  /^unity-/,
  /^genre-/,
  /^discipline-/,
  /^three-3d$/,
];

const ENGINE_BY_SKILL: Array<[RegExp, Engine]> = [
  [/godot/i, "godot"],
  [/unity/i, "unity"],
  [/three/i, "three"],
];

const SECURITY_SKILLS = new Set([
  "mind-security",
  "mind-breach",
  "mind-auth-gate",
  "mind-security-audit-pipeline",
  "mind-incident-pipeline",
]);

/** Reads cheap, bounded workspace markers (top level + a few source dirs). */
export function readWorkspaceSignals(projectDir: string): WorkspaceSignals {
  let entries: string[] = [];
  try {
    entries = readdirSync(projectDir);
  } catch {
    return { hasCode: false, isGame: false, authGate: false };
  }
  const names = new Set(entries);

  let hasCode =
    CODE_MARKERS.some((marker) => names.has(marker)) ||
    entries.some((entry) => CODE_EXTENSIONS.has(extname(entry).toLowerCase()));

  if (!hasCode) {
    for (const dir of ["src", "lib", "app", "scripts"]) {
      if (!names.has(dir)) continue;
      try {
        if (!statSync(join(projectDir, dir)).isDirectory()) continue;
        if (readdirSync(join(projectDir, dir)).some((e) => CODE_EXTENSIONS.has(extname(e).toLowerCase()))) {
          hasCode = true;
          break;
        }
      } catch {
        // unreadable directory: ignore
      }
    }
  }

  let isGame = false;
  let engine: Engine | undefined;
  if (
    names.has("project.godot") ||
    entries.some((entry) => entry.endsWith(".tscn") || entry.endsWith(".gd"))
  ) {
    isGame = true;
    engine = "godot";
  } else if (names.has("ProjectSettings") && names.has("Assets")) {
    isGame = true;
    engine = "unity";
  }

  const authGate = existsSync(join(projectDir, ".mind", "auth-gate.md"));
  return { hasCode, isGame, engine, authGate };
}

/** Combines workspace markers with session evidence into a compact Context. */
export function buildRouterContext(
  workspace: WorkspaceSignals,
  session: SessionSignalInput = {}
): RouterSignals {
  const context: Context = {};
  const skills = Array.from(session.skillsUsed ?? []);
  const gates = session.gatesRun ?? [];

  const sessionGame =
    session.routeIntent === "gioco" ||
    gates.some((gate) => String(gate.gate || "").startsWith("playable")) ||
    skills.some((skill) => GAME_SKILL_PATTERNS.some((pattern) => pattern.test(skill)));

  if (workspace.hasCode) context.hasCode = true;

  if (workspace.isGame || sessionGame) {
    context.isGame = true;
    let engine = workspace.engine;
    if (!engine) {
      for (const skill of skills) {
        const match = ENGINE_BY_SKILL.find(([pattern]) => pattern.test(skill));
        if (match) {
          engine = match[1];
          break;
        }
      }
    }
    if (engine) context.engine = engine;
  }

  const triggersSecurity =
    workspace.authGate ||
    gates.some((gate) => gate.gate === "auth") ||
    skills.some((skill) => SECURITY_SKILLS.has(skill));

  return { context, triggersSecurity };
}
