#!/usr/bin/env node
/**
 * Verifiable skill manifest.
 *
 * The README claims a number of skills; this script is the way to check it
 * instead of trusting prose. It reports the three roots OpenCode loads:
 * mind, ~/.agents and the in-repo Game Pack, plus the deduplicated total.
 *
 * Usage:
 *   node scripts/verify-skills.mjs [--json]
 */

import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

function collectSkills(root) {
  if (!existsSync(root)) return [];
  const found = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const full = join(dir, entry.name);
      if (existsSync(join(full, "SKILL.md"))) found.push(entry.name);
      else walk(full);
    }
  };
  walk(root);
  return found.sort();
}

function dedupe(lists) {
  const seen = new Map();
  for (const list of lists) {
    for (const name of list) {
      if (!seen.has(name)) seen.set(name, true);
    }
  }
  return [...seen.keys()].sort();
}

const mindRoot = resolve(
  process.env.MIND_SKILLS_DIR || join(homedir(), ".config", "opencode", "mind", "skills")
);
const agentsRoot = resolve(
  process.env.AGENTS_SKILLS_DIR || join(homedir(), ".agents", "skills")
);
const gamePackRoot = resolve(process.cwd(), ".mind", "skills", "mind-game-skills", "skills");

const mind = collectSkills(mindRoot);
const agents = collectSkills(agentsRoot);
const gamePack = collectSkills(gamePackRoot);
const total = dedupe([mind, agents, gamePack]);

const report = {
  mind: { root: mindRoot, count: mind.length, skills: mind },
  agents: { root: agentsRoot, count: agents.length, skills: agents },
  gamePack: { root: gamePackRoot, count: gamePack.length, skills: gamePack },
  total: total.length,
  skills: total,
};

if (process.argv.includes("--json")) {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.log(`mind:      ${report.mind.count} skills (${mindRoot})`);
  console.log(`agents:    ${report.agents.count} skills (${agentsRoot})`);
  console.log(`game pack: ${report.gamePack.count} skills (${gamePackRoot})`);
  console.log(`total:     ${report.total} (deduplicated)`);
  console.log(`game pack: ${gamePack.join(", ")}`);
}
