#!/usr/bin/env node
/**
 * Measures the skill context cost per "system" (macro-workflow).
 *
 * Distinguishes:
 * - description chars: what a skill registry usually puts in the system prompt;
 * - body bytes: what is read only when the skill is actually loaded.
 *
 * It does not change any config. It answers "would a system router reduce what
 * the model reads?" with numbers.
 *
 *   node scripts/measure-skill-context.mjs
 */

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

function collect(root) {
  const found = [];
  if (!existsSync(root)) return found;
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const full = join(dir, entry.name);
      const skill = join(full, "SKILL.md");
      if (existsSync(skill)) {
        const text = readFileSync(skill, "utf-8");
        found.push({
          name: entry.name,
          description: descriptionOf(text),
          bodyBytes: Buffer.byteLength(text, "utf-8"),
          path: skill,
        });
      } else {
        walk(full);
      }
    }
  };
  walk(root);
  return found;
}

function descriptionOf(text) {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return "";
  const lines = match[1].split(/\r?\n/);
  const out = [];
  let inDescription = false;
  for (const line of lines) {
    if (/^description:/.test(line)) {
      inDescription = true;
      out.push(line.replace(/^description:\s*/, ""));
      continue;
    }
    if (inDescription) {
      if (/^\S/.test(line)) break;
      out.push(line.trim());
    }
  }
  return out.join(" ").replace(/\s+/g, " ").trim();
}

const globalRoot = resolve(
  process.env.MIND_SKILLS_DIR || join(homedir(), ".config", "opencode", "mind", "skills")
);
const agentsRoot = resolve(
  process.env.AGENTS_SKILLS_DIR || join(homedir(), ".agents", "skills")
);
const gameRoot = resolve(process.cwd(), ".mind", "skills", "mind-game-skills", "skills");

const seen = new Set();
const all = [];
for (const skill of [...collect(globalRoot), ...collect(agentsRoot), ...collect(gameRoot)]) {
  if (seen.has(skill.name)) continue;
  seen.add(skill.name);
  all.push(skill);
}
const byName = new Map(all.map((skill) => [skill.name, skill]));

const SYSTEMS = {
  implementazione: [
    "using-mind", "mind-brainstorming", "mind-planning", "mind-implementation",
    "mind-testing", "mind-verification", "mind-git",
  ],
  design: [
    "frontend-design", "design-system", "mind-design-explore", "motion",
    "mind-mark", "mind-design-pipeline", "mind-verification",
  ],
  "debug/fix": [
    "mind-debugging", "mind-implementation", "mind-testing", "mind-verification",
  ],
  "security-audit": [
    "mind-security", "mind-security-audit-pipeline", "mind-verification",
  ],
  "red-team/breach": [
    "mind-auth-gate", "mind-breach", "mind-breach-pipeline", "mind-verification",
  ],
  release: [
    "mind-release", "mind-release-pipeline", "mind-devops", "mind-verification",
  ],
  migration: ["mind-migration", "mind-migration-pipeline", "mind-verification"],
  data: ["mind-data", "mind-data-pipeline", "mind-verification"],
  research: ["mind-consult", "mind-research", "mind-research-pipeline"],
  reverse: ["mind-reverse", "mind-reverse-pipeline"],
  onboarding: ["mind-setup", "mind-onboarding-pipeline", "mind-explore"],
  game: [
    "mind-game-pipeline", "three-3d", "godot-3d", "genre-platformer",
    "discipline-physics", "mind-verification",
  ],
};

const totalDesc = all.reduce((sum, skill) => sum + skill.description.length, 0);
const totalBody = all.reduce((sum, skill) => sum + skill.bodyBytes, 0);

function systemStats(names) {
  const skills = names.map((name) => byName.get(name)).filter(Boolean);
  const missing = names.filter((name) => !byName.has(name));
  return {
    count: skills.length,
    missing,
    desc: skills.reduce((sum, skill) => sum + skill.description.length, 0),
    body: skills.reduce((sum, skill) => sum + skill.bodyBytes, 0),
  };
}

console.log(`skills on disk: ${all.length} (${globalRoot} + ${agentsRoot} + ${gameRoot})`);
console.log(
  `all descriptions: ${totalDesc} chars (~${Math.ceil(totalDesc / 4)} tokens)`
);
console.log(`all bodies: ${(totalBody / 1024).toFixed(1)} KB`);
console.log("");
console.log(
  "system".padEnd(18) +
    "skills".padStart(7) +
    "desc".padStart(8) +
    "desc%".padStart(7) +
    "bodyKB".padStart(8) +
    "body%".padStart(7)
);

for (const [system, names] of Object.entries(SYSTEMS)) {
  const stats = systemStats(names);
  const descPct = totalDesc ? ((stats.desc / totalDesc) * 100).toFixed(1) : "0.0";
  const bodyPct = totalBody ? ((stats.body / totalBody) * 100).toFixed(1) : "0.0";
  console.log(
    system.padEnd(18) +
      String(stats.count).padStart(7) +
      String(stats.desc).padStart(8) +
      `${descPct}%`.padStart(7) +
      (stats.body / 1024).toFixed(1).padStart(8) +
      `${bodyPct}%`.padStart(7)
  );
  if (stats.missing.length > 0) {
    console.log(`  missing: ${stats.missing.join(", ")}`);
  }
}
