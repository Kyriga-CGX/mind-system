#!/usr/bin/env node
/**
 * Verifiable skill manifest.
 *
 * The README claims "61 skill installate"; this script is the way to check that
 * number and the repo's Game Pack instead of trusting prose.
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

const globalRoot = resolve(
  process.env.MIND_SKILLS_DIR || join(homedir(), ".config", "opencode", "mind", "skills")
);
const gamePackRoot = resolve(process.cwd(), ".mind", "skills", "mind-game-skills", "skills");

const globalSkills = collectSkills(globalRoot);
const gamePackSkills = collectSkills(gamePackRoot);

const report = {
  global: { root: globalRoot, count: globalSkills.length, skills: globalSkills },
  gamePack: { root: gamePackRoot, count: gamePackSkills.length, skills: gamePackSkills },
  total: globalSkills.length + gamePackSkills.length,
};

if (process.argv.includes("--json")) {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.log(`global:    ${report.global.count} skills (${globalRoot})`);
  console.log(`game pack: ${report.gamePack.count} skills (${gamePackRoot})`);
  console.log(`total:     ${report.total}`);
  console.log(`game pack: ${gamePackSkills.join(", ")}`);
}
