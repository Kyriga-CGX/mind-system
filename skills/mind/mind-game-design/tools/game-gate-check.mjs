#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkDocs } from './game-docs-check.mjs';

function readJson(root, relative, errors) {
  const file = path.join(root, relative);
  if (!fs.existsSync(file)) {
    errors.push(`${relative}: file JSON mancante`);
    return null;
  }
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function requireFile(root, relative, errors) {
  const file = path.resolve(root, relative);
  if (!file.startsWith(`${path.resolve(root)}${path.sep}`)) {
    errors.push(`${relative}: prova fuori dalla cartella di gioco`);
    return;
  }
  if (!fs.existsSync(file) || !fs.statSync(file).isFile() || fs.statSync(file).size === 0) {
    errors.push(`${relative}: prova mancante o vuota`);
  }
}

export function checkProduction(gameRoot) {
  const root = path.resolve(gameRoot);
  const errors = [];
  const base = 'visual/06-production';
  for (const name of ['target.png', 'ingame-16x9.png', 'ingame-21x9.png', 'ingame-4x3.png', 'grayscale.png', 'gameplay.mp4', 'visual.md', 'review.md']) {
    requireFile(root, `${base}/${name}`, errors);
  }
  requireFile(root, '06-production.md', errors);
  const evidence = readJson(root, `${base}/evidence.json`, errors);
  if (!evidence) return { errors, passed: 0 };
  for (const role of ['implementer', 'independent', 'orchestrator']) {
    if (evidence.reviews?.[role] !== 'pass') errors.push(`evidence.json: review ${role} non PASS`);
  }
  if (!Array.isArray(evidence.criteria) || evidence.criteria.length !== 12) {
    errors.push('evidence.json: servono esattamente 12 criteri');
  } else {
    const ids = new Set();
    for (const criterion of evidence.criteria) {
      ids.add(criterion.id);
      if (!Number.isInteger(criterion.id) || criterion.id < 1 || criterion.id > 12) errors.push(`criterio invalido: ${criterion.id}`);
      if (!criterion.evidence?.trim()) errors.push(`criterio ${criterion.id}: evidenza testuale mancante`);
      if (criterion.status === 'na') {
        if (!criterion.brief_exclusion?.trim()) errors.push(`criterio ${criterion.id}: N/A senza esclusione approvata nel brief`);
      } else if (criterion.status !== 'pass') {
        errors.push(`criterio ${criterion.id}: stato ${criterion.status || 'mancante'} non PASS`);
      }
    }
    if (ids.size !== 12) errors.push('evidence.json: ID criteri duplicati o incompleti');
  }
  return { errors, passed: errors.length ? 0 : 1 };
}

export function checkPlaytest(gameRoot) {
  const root = path.resolve(gameRoot);
  const errors = [];
  requireFile(root, '06-playtest.md', errors);
  const evidence = readJson(root, '06-playtest.json', errors);
  if (!evidence) return { errors, passed: 0, completions: 0 };
  const testers = Array.isArray(evidence.testers) ? evidence.testers : [];
  if (testers.length < 5) errors.push(`tester insufficienti: ${testers.length} < 5`);
  const ids = new Set();
  let completions = 0;
  for (const [index, tester] of testers.entries()) {
    const id = tester.id || `riga-${index + 1}`;
    if (ids.has(id)) errors.push(`${id}: identificativo duplicato`);
    ids.add(id);
    if (tester.external !== true || tester.developer !== false || tester.agent !== false) {
      errors.push(`${id}: non risulta una persona esterna umana (external=true, developer=false, agent=false)`);
    }
    if (!tester.clip?.trim()) errors.push(`${id}: clip mancante`);
    else requireFile(root, tester.clip, errors);
    if (tester.completed_unaided === true) completions += 1;
    if (!Number.isInteger(tester.blockers_open) || tester.blockers_open !== 0) {
      errors.push(`${id}: bloccanti aperti non zero o non dichiarati`);
    }
  }
  if (completions < 4) errors.push(`completamenti senza aiuto insufficienti: ${completions} < 4`);
  return { errors, passed: errors.length ? 0 : 1, completions };
}

export function checkFinal(gameRoot) {
  const root = path.resolve(gameRoot);
  const production = checkProduction(root);
  const playtest = checkPlaytest(root);
  const errors = [...production.errors, ...playtest.errors];
  requireFile(root, '10-verifica.md', errors);
  const state = readJson(root, 'state.json', errors);
  if (state) {
    const required = ['G0', 'G1', 'G2', 'G3', 'G4', 'G5', 'G6A', 'G6B', 'G7', 'G8', 'G9'];
    const passed = new Set(Array.isArray(state.gates_passed) ? state.gates_passed : []);
    for (const gate of required) if (!passed.has(gate)) errors.push(`state.json: gate ${gate} non superato`);
    if (state.publication_status !== 'keep') errors.push('state.json: publication_status non keep');
    if (state.blocked_reason?.trim()) errors.push(`state.json: blocked_reason ancora aperta: ${state.blocked_reason}`);
  }
  const docs = checkDocs(root);
  errors.push(...docs.errors.map((error) => `docs: ${error}`));
  return { errors, passed: errors.length ? 0 : 1, completions: playtest.completions };
}

function main() {
  const args = process.argv.slice(2);
  const mode = args[0];
  if (!['--production', '--playtest', '--final'].includes(mode) || !args[1] || args.length !== 2) {
    console.log('Uso: node game-gate-check.mjs --production|--playtest|--final <cartella .mind/games/slug>');
    return 2;
  }
  const check = mode === '--production' ? checkProduction : mode === '--playtest' ? checkPlaytest : checkFinal;
  const result = check(args[1]);
  for (const error of result.errors) console.error(`FAIL ${error}`);
  if (result.errors.length) {
    console.error(`GATE FAIL: ${result.errors.length} errori`);
    return 1;
  }
  const label = mode === '--production' ? 'G6A' : mode === '--playtest' ? 'G6B' : 'G10';
  const completions = result.completions === undefined ? '' : `, ${result.completions}/5+ completamenti`;
  console.log(`${label} OK: evidenza strutturata presente${completions}; qualita, lettura umana e identita dei tester restano responsabilita dei ruoli`);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = main();
  } catch (error) {
    console.error(`ERRORE ${error.message}`);
    process.exitCode = 2;
  }
}
