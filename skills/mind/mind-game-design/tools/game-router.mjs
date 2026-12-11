#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { inspectVendorIntegrity } from './vendor-integrity.mjs';

const toolsDir = path.dirname(fileURLToPath(import.meta.url));
const designRoot = path.resolve(toolsDir, '..');
const registryPath = path.join(toolsDir, 'game-router-registry.json');

export function loadRegistry() {
  return JSON.parse(fs.readFileSync(registryPath, 'utf8'));
}

function readIfExists(file) {
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
}

function parseArgs(argv) {
  const args = { root: process.cwd(), task: '', engine: '', out: '', check: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--check') args.check = true;
    else if (arg === '--root') args.root = argv[++i] || '';
    else if (arg === '--task') args.task = argv[++i] || '';
    else if (arg === '--engine') args.engine = (argv[++i] || '').toLowerCase();
    else if (arg === '--out') args.out = argv[++i] || '';
    else if (arg === '--help' || arg === '-h') args.help = true;
    else throw new Error(`Argomento sconosciuto: ${arg}`);
  }
  return args;
}

export function detectEngine(root, explicit = '', task = '') {
  const supported = new Set(['godot', 'unity']);
  if (explicit && !supported.has(explicit)) {
    return { status: 'unsupported', engine: explicit, evidence: [], version: 'unknown' };
  }

  const signals = [];
  const godotFile = path.join(root, 'project.godot');
  const unityVersionFile = path.join(root, 'ProjectSettings', 'ProjectVersion.txt');
  if (fs.existsSync(godotFile)) signals.push({ engine: 'godot', file: godotFile });
  if (fs.existsSync(path.join(root, 'Assets')) && fs.existsSync(unityVersionFile)) {
    signals.push({ engine: 'unity', file: unityVersionFile });
  }

  const named = ['godot', 'unity'].filter((name) => new RegExp(`\\b${name}\\b`, 'i').test(task));
  if (!explicit && signals.length === 0 && named.length === 1) {
    signals.push({ engine: named[0], file: 'richiesta testuale' });
  }
  if (!explicit && signals.length === 0 && named.length > 1) {
    return { status: 'ambiguous', engine: 'unknown', evidence: named, version: 'unknown' };
  }
  if (!explicit && signals.length > 1) {
    return { status: 'ambiguous', engine: 'unknown', evidence: signals.map((s) => s.file), version: 'unknown' };
  }

  const engine = explicit || signals[0]?.engine || 'unknown';
  if (engine === 'unknown') return { status: 'unknown', engine, evidence: [], version: 'unknown' };
  if (!explicit && named.length === 1 && signals[0] && named[0] !== signals[0].engine) {
    return { status: 'conflict', engine: 'unknown', evidence: [signals[0].file, task], version: 'unknown' };
  }

  let version = 'unknown';
  const evidence = signals.map((s) => s.file);
  if (engine === 'godot' && fs.existsSync(godotFile)) {
    const source = readIfExists(godotFile);
    const match = source.match(/PackedStringArray\(\s*"(\d+\.\d+(?:\.\d+)?)"/);
    if (match) version = match[1];
  }
  if (engine === 'unity' && fs.existsSync(unityVersionFile)) {
    const source = readIfExists(unityVersionFile);
    const match = source.match(/m_EditorVersion:\s*(\S+)/);
    if (match) version = match[1];
  }
  return { status: 'ok', engine, version, evidence };
}

function clauseStartBefore(text, index) {
  const boundaries = /[,;.\n!?]|\b(?:ma|però|pero|but|however|tuttavia)\b/giu;
  let start = 0;
  for (const match of text.slice(0, index).matchAll(boundaries)) start = match.index + match[0].length;
  return start;
}

function isNegatedOccurrence(text, index) {
  const clause = text.slice(clauseStartBefore(text, index), index);
  const negations = [...clause.matchAll(/\b(?:senza|without|no|non|nessun(?:o|a|i|e)?|exclude|excluding|avoid|skip)\b/giu)];
  if (!negations.length) return false;
  const last = negations.at(-1);
  const fromCue = clause.slice(last.index);
  if (/^(?:non\s+solo|not\s+only)\b/iu.test(fromCue)) return false;
  const afterCue = fromCue.slice(last[0].length);
  return !/\b(?:aggiungi|aggiungere|implementa|implementare|crea|create|add|con|with)\b/iu.test(afterCue);
}

function scoreModule(module, task) {
  const haystack = task.toLowerCase();
  const matched = module.keywords.filter((keyword) => {
    const needle = keyword.toLowerCase();
    let index = haystack.indexOf(needle);
    while (index !== -1) {
      if (!isNegatedOccurrence(haystack, index)) return true;
      index = haystack.indexOf(needle, index + needle.length);
    }
    return false;
  });
  return { module, score: matched.length, matched };
}

function byScoreThenPriority(a, b) {
  return (b.score - a.score) || (b.module.priority - a.module.priority) || a.module.id.localeCompare(b.module.id);
}

function publicModule(entry) {
  return {
    id: entry.module.id,
    kind: entry.module.kind,
    path: entry.module.path,
    matched: entry.matched,
  };
}

export function routeTask({ root, task, engine = '' }) {
  const registry = loadRegistry();
  if (!task.trim()) throw new Error('La richiesta --task e obbligatoria');
  const detected = detectEngine(root, engine, task);
  if (detected.status !== 'ok') {
    return {
      schema: 1,
      status: detected.status,
      engine: detected.engine,
      engine_version: detected.version,
      evidence: detected.evidence,
      selected: [],
      message: 'Motore assente, ambiguo o non supportato. Registra un adapter esplicito prima del codice.',
    };
  }

  const scored = registry.modules.map((module) => scoreModule(module, task));
  const engineCandidates = scored
    .filter((entry) => entry.module.kind === 'engine' && entry.module.engine === detected.engine)
    .sort(byScoreThenPriority);
  const engineChoice = engineCandidates.find((entry) => entry.score > 0)
    || engineCandidates.find((entry) => entry.module.id === registry.engine_defaults[detected.engine]);
  if (!engineChoice) throw new Error(`Default engine mancante: ${detected.engine}`);

  const genres = scored
    .filter((entry) => entry.module.kind === 'genre' && entry.score > 0)
    .sort(byScoreThenPriority);
  const disciplines = scored
    .filter((entry) => entry.module.kind === 'discipline' && entry.score > 0)
    .sort(byScoreThenPriority);
  const required = [engineChoice, ...genres, ...disciplines];
  const violations = [];
  if (genres.length > 1) violations.push(`generi multipli: ${genres.map((entry) => entry.module.id).join(', ')}`);
  if (disciplines.length > 1) violations.push(`discipline multiple: ${disciplines.map((entry) => entry.module.id).join(', ')}`);
  if (required.length > registry.max_playbooks) violations.push(`${required.length} playbook totali`);
  const selected = violations.length === 0 ? required : [];
  const output = {
    schema: 1,
    status: selected.length ? 'routed' : 'split-required',
    engine: detected.engine,
    engine_version: detected.version,
    evidence: detected.evidence,
    task,
    max_playbooks: registry.max_playbooks,
    selected: selected.map(publicModule),
    required: required.map(publicModule),
    read_before_code: true,
    catalog_global: false,
  };
  if (!selected.length) {
    output.message = `La richiesta supera il contratto 1 engine + 0..1 genere + 0..1 disciplina (massimo ${registry.max_playbooks}): ${violations.join('; ')}. Dividila in task; nessun playbook e stato scelto automaticamente.`;
  }
  return output;
}

export function checkRegistry() {
  const registry = loadRegistry();
  const errors = [];
  const ids = new Set();
  if (registry.max_playbooks !== 3) errors.push('max_playbooks deve essere 3');
  for (const module of registry.modules) {
    if (ids.has(module.id)) errors.push(`ID duplicato: ${module.id}`);
    ids.add(module.id);
    if (!fs.existsSync(path.join(designRoot, module.path))) errors.push(`Path mancante: ${module.path}`);
    if (!Array.isArray(module.keywords) || module.keywords.length === 0) errors.push(`Keyword mancanti: ${module.id}`);
  }
  for (const [engine, id] of Object.entries(registry.engine_defaults)) {
    if (!registry.modules.some((module) => module.id === id && module.engine === engine)) {
      errors.push(`Default invalido: ${engine} -> ${id}`);
    }
  }
  const vendorRoot = path.join(designRoot, 'references', 'vendor', 'awesome-gamedev-agent-skills');
  const integrity = inspectVendorIntegrity(vendorRoot);
  errors.push(...integrity.errors);
  const stack = [vendorRoot];
  while (stack.length) {
    const current = stack.pop();
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) stack.push(full);
      else if (entry.name === 'SKILL.md') errors.push(`SKILL.md auto-caricabile nel vendor: ${full}`);
    }
  }
  if (errors.length) throw new Error(errors.join('\n'));
  return { modules: registry.modules.length, max_playbooks: registry.max_playbooks, vendor_files: integrity.files };
}

function usage() {
  return 'Uso: node game-router.mjs --root <progetto> --task "<richiesta>" [--engine godot|unity] [--out routing.json]\n'
    + '     node game-router.mjs --check';
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(usage());
    return 0;
  }
  if (args.check) {
    const result = checkRegistry();
    console.log(`REGISTRY OK: ${result.modules} moduli, max ${result.max_playbooks} playbook, zero SKILL.md nel vendor, ${result.vendor_files}/${result.vendor_files} hash`);
    return 0;
  }
  const result = routeTask(args);
  const json = `${JSON.stringify(result, null, 2)}\n`;
  if (args.out) {
    const out = path.resolve(args.out);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, json, 'utf8');
  }
  process.stdout.write(json);
  return result.status === 'routed' ? 0 : 2;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = main();
  } catch (error) {
    console.error(error.message);
    console.error(usage());
    process.exitCode = 1;
  }
}
