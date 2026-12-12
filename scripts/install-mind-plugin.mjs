#!/usr/bin/env node
/**
 * Install the mind plugin in the *global* OpenCode config.
 *
 * Default is a dry check; writing requires --apply or --remove and always makes
 * a timestamped backup first. JSONC comments are stripped by the parser, so the
 * backup is the way back.
 *
 *   node scripts/install-mind-plugin.mjs --check
 *   node scripts/install-mind-plugin.mjs --apply
 *   node scripts/install-mind-plugin.mjs --remove
 */

import { existsSync, readFileSync, writeFileSync, copyFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

export function stripJsonComments(text) {
  let out = "";
  let inString = false;
  let inLine = false;
  let inBlock = false;
  let escaped = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const next = text[i + 1];

    if (inLine) {
      if (char === "\n") {
        inLine = false;
        out += char;
      }
      continue;
    }

    if (inBlock) {
      if (char === "*" && next === "/") {
        inBlock = false;
        i++;
      }
      continue;
    }

    if (inString) {
      out += char;
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
      continue;
    }

    if (char === '"') {
      inString = true;
      out += char;
      continue;
    }
    if (char === "/" && next === "/") {
      inLine = true;
      i++;
      continue;
    }
    if (char === "/" && next === "*") {
      inBlock = true;
      i++;
      continue;
    }
    out += char;
  }

  // JSONC allows trailing commas; JSON.parse does not.
  return out.replace(/,\s*([}\]])/g, "$1");
}

export function parseJsonc(text) {
  return JSON.parse(stripJsonComments(text).replace(/^\uFEFF/, ""));
}

export function pluginPath(repoRoot = REPO_ROOT) {
  // OpenCode loads plugins from a directory with package.json/exports; a .ts
  // file path is rejected with "configured plugin path must be a directory".
  return resolve(repoRoot, ".mind", "plugin").replace(/\\/g, "/");
}

export function planConfigChange(text, plugin, mode = "check") {
  const config = parseJsonc(text);
  const current = Array.isArray(config.plugins) ? config.plugins.slice() : [];
  const present = current.includes(plugin);

  if (mode === "check") {
    return { present, changed: false, config, nextText: null, plugins: current };
  }

  let next = current;
  if (mode === "add" && !present) next = [...current, plugin];
  if (mode === "remove") next = current.filter((entry) => entry !== plugin);

  const changed =
    next.length !== current.length || next.some((entry, index) => entry !== current[index]);

  config.plugins = next;
  return {
    present,
    changed,
    config,
    nextText: changed ? `${JSON.stringify(config, null, 2)}\n` : null,
    plugins: next,
  };
}

function arg(name, fallback) {
  const index = process.argv.indexOf(`--${name}`);
  return index === -1 ? fallback : process.argv[index + 1] ?? fallback;
}

function findConfig(configDir) {
  for (const name of ["opencode.jsonc", "opencode.json"]) {
    const file = join(configDir, name);
    if (existsSync(file)) return file;
  }
  return null;
}

export function install({ configDir, repoRoot = REPO_ROOT, mode = "check" } = {}) {
  const dir = configDir || join(homedir(), ".config", "opencode");
  const file = findConfig(dir);
  if (!file) {
    return { ok: false, reason: `no opencode.jsonc/json in ${dir}`, file: null, mode };
  }

  const plugin = pluginPath(repoRoot);
  const text = readFileSync(file, "utf-8");
  const plan = planConfigChange(text, plugin, mode);

  if (mode === "check" || !plan.changed) {
    return { ok: true, file, mode, plugin, present: plan.present, changed: false };
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backup = `${file}.bak-mind-${stamp}`;
  copyFileSync(file, backup);
  writeFileSync(file, plan.nextText, "utf-8");

  return { ok: true, file, backup, mode, plugin, present: plannedPresent(mode), changed: true };
}

function plannedPresent(mode) {
  return mode === "add";
}

function main() {
  const mode = process.argv.includes("--apply")
    ? "add"
    : process.argv.includes("--remove")
      ? "remove"
      : "check";
  const configDir = arg("config-dir", process.env.MIND_CONFIG_DIR);
  const repoRoot = arg("repo", REPO_ROOT);
  const result = install({ configDir, repoRoot, mode });

  if (!result.ok) {
    console.error(result.reason);
    process.exitCode = 2;
    return;
  }

  console.log(`config: ${result.file}`);
  console.log(`plugin: ${result.plugin}`);
  console.log(`mode:   ${result.mode}`);
  console.log(`present: ${result.present}`);
  if (result.backup) console.log(`backup: ${result.backup}`);
  if (result.changed) console.log("changed: restart OpenCode to load the plugin");
  else console.log("changed: no");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
