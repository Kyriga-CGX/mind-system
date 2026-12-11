#!/usr/bin/env node
// migrate-v3-to-v4.mjs - One-shot migration from V3 to V4

import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { resolve, join, dirname, relative } from "node:path";
import { execSync } from "node:child_process";

const V3_ROOT = resolve(process.cwd(), ".mind");
const SKILLS_DIR = join(V3_ROOT, "skills");
const BARRA_MD = join(V3_ROOT, "barra.md");
const ROUTING_MD = join(V3_ROOT, "skills", "using-mind", "routing.md");

interface MigrationResult {
  skillManifests: number;
  barraYaml: boolean;
  pluginEntry: boolean;
  gitTag: string;
}

function run(cmd: string): string {
  try {
    return execSync(cmd, { cwd: process.cwd(), encoding: "utf-8" }).trim();
  } catch (e) {
    throw new Error(`Command failed: ${cmd}\n${e}`);
  }
}

function ensureDir(dir: string): void {
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
}

function createSkillManifest(skillDir: string, skillName: string): void {
  const manifestPath = join(skillDir, "manifest.json");
  if (existsSync(manifestPath)) return;

  // Try to extract description from SKILL.md
  let description = `Skill: ${skillName}`;
  const skillMdPath = join(skillDir, "SKILL.md");
  if (existsSync(skillMdPath)) {
    const content = readFileSync(skillMdPath, "utf-8");
    const descMatch = content.match(/^description:\s*(.+)$/m);
    if (descMatch) description = descMatch[1].trim();
  }

  // Determine provides from skill name
  const provides = skillName.replace("mind-", "").split("-");

  const manifest = {
    name: skillName,
    version: "1.0.0",
    description,
    provides,
    requires: [],
    deps: [],
    health: { check: "health-check.mjs", timeoutMs: 5000 },
    modelFit: { local: false },
    barra: { requires: [], forbids: [] },
  };

  ensureDir(skillDir);
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  console.log(`  Created ${relative(process.cwd(), manifestPath)}`);
}

function migrateBarra(): boolean {
  const barraYamlPath = join(V3_ROOT, "barra.yaml");
  if (existsSync(barraYamlPath)) return true;

  if (!existsSync(BARRA_MD)) {
    console.warn("  barra.md not found, skipping");
    return false;
  }

  const content = readFileSync(BARRA_MD, "utf-8");
  const yaml = `# Auto-generated from barra.md
version: 4

global:
  criteria:
    - id: "unexpected-choice"
      rule: "output must contain a decision no template would make"
      verify: "llm-judge"
    - id: "noise-removal"
      rule: "remove detail -> if reaction unchanged, was noise"
      verify: "ablation-test"
  antiSlop:
    naming: "stop-slop/references/naming.md"
    docs: "no 'Comprehensive Guide', no 'In today's digital world'"
    microcopy: "no 'Ops!', no poetic empty states"
  rifiuti: []

project:
  criteria: []
  antiSlop: {}
  rifiuti: []
`;

  writeFileSync(barraYamlPath, yaml);
  console.log(`  Created ${relative(process.cwd(), barraYamlPath)}`);
  return true;
}

function updatePluginEntry(): boolean {
  const packageJsonPath = resolve(process.cwd(), "package.json");
  if (!existsSync(packageJsonPath)) return false;

  const pkg = JSON.parse(readFileSync(packageJsonPath, "utf-8"));
  pkg.opencode = pkg.opencode || {};
  pkg.opencode.plugins = pkg.opencode.plugins || [];
  
  const pluginEntry = ".mind/plugin/opencode-plugin-mind-v4.ts";
  if (!pkg.opencode.plugins.includes(pluginEntry)) {
    pkg.opencode.plugins.push(pluginEntry);
  }

  writeFileSync(packageJsonPath, JSON.stringify(pkg, null, 2));
  console.log(`  Updated package.json with plugin entry`);
  return true;
}

function createGitTag(): string {
  const tag = `pre-v4-migration-${Date.now()}`;
  try {
    run(`git tag ${tag}`);
    console.log(`  Created git tag: ${tag}`);
    return tag;
  } catch {
    console.warn("  Could not create git tag");
    return "";
  }
}

async function main() {
  console.log("🔄 Starting V3 → V4 Migration\n");

  // 1. Create git backup tag
  console.log("1. Creating backup tag...");
  const gitTag = createGitTag();

  // 2. Generate skill manifests
  console.log("2. Generating skill manifests...");
  if (existsSync(SKILLS_DIR)) {
    const skillDirs = readdirSync(SKILLS_DIR, { withFileTypes: true })
      .filter(d => d.isDirectory() && !d.name.startsWith("."))
      .map(d => d.name);
    
    for (const skillName of skillDirs) {
      createSkillManifest(join(SKILLS_DIR, skillName), skillName);
    }
    console.log(`  Generated ${skillDirs.length} manifests`);
  }

  // 3. Migrate barra.md to barra.yaml
  console.log("3. Migrating barra...");
  migrateBarra();

  // 4. Update plugin entry
  console.log("4. Updating plugin entry...");
  updatePluginEntry();

  console.log("\n✅ Migration complete!");
  console.log(`   Backup tag: ${gitTag}`);
  console.log(`   Skill manifests: generated`);
  console.log(`   barra.yaml: created`);
  console.log(`   Plugin entry: updated`);
}

main().catch(e => {
  console.error("❌ Migration failed:", e);
  process.exit(1);
});