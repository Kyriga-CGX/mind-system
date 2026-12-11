#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const STATUSES = new Set(['idea', 'greybox', 'production', 'slice', 'shipped', 'blocked', 'cut']);
const PROOF_STATUSES = new Set(['production', 'slice', 'shipped']);

function localLink(cell) {
  const value = cell.trim();
  if (!value) return null;
  const markdown = value.match(/\[[^\]]+\]\(([^)]+)\)/);
  const raw = (markdown ? markdown[1] : value.replace(/`/g, '')).split('#')[0].trim();
  if (!raw || /^[a-z]+:\/\//i.test(raw) || path.isAbsolute(raw)) return null;
  return raw;
}

function insideRoot(root, relative) {
  const resolved = path.resolve(root, relative);
  return resolved.startsWith(`${path.resolve(root)}${path.sep}`) && fs.existsSync(resolved) && fs.statSync(resolved).isFile();
}

export function checkDocs(gameRoot) {
  const root = path.resolve(gameRoot);
  const errors = [];
  const gdd = path.join(root, 'GDD.md');
  const index = path.join(root, 'FEATURES.md');
  if (!fs.existsSync(gdd)) errors.push('GDD.md mancante');
  if (!fs.existsSync(index)) errors.push('FEATURES.md mancante');
  if (errors.length) return { errors, features: 0 };

  const gddLines = fs.readFileSync(gdd, 'utf8').split(/\r?\n/);
  if (gddLines.length > 80) errors.push(`GDD.md supera una pagina operativa: ${gddLines.length} righe > 80`);

  const lines = fs.readFileSync(index, 'utf8').split(/\r?\n/);
  const rows = lines.filter((line) => /^\s*\|.*\|\s*$/.test(line));
  if (rows.length < 3) return { errors: [...errors, 'FEATURES.md non contiene una tabella con almeno una feature'], features: 0 };

  const seen = new Set();
  let features = 0;
  for (let indexRow = 2; indexRow < rows.length; indexRow += 1) {
    const cells = rows[indexRow].trim().slice(1, -1).split('|').map((cell) => cell.trim());
    if (cells.length !== 5) {
      errors.push(`riga ${indexRow + 1}: attese 5 colonne, trovate ${cells.length}`);
      continue;
    }
    const [feature, status, artifactCell, proofCell] = cells;
    if (!feature) {
      errors.push(`riga ${indexRow + 1}: feature vuota`);
      continue;
    }
    features += 1;
    if (seen.has(feature.toLowerCase())) errors.push(`${feature}: nome duplicato`);
    seen.add(feature.toLowerCase());
    if (!STATUSES.has(status)) errors.push(`${feature}: stato non ammesso "${status}"`);

    const artifact = localLink(artifactCell);
    if (!artifact || !insideRoot(root, artifact)) {
      errors.push(`${feature}: artefatto locale mancante o fuori dalla cartella di gioco`);
      continue;
    }
    if (PROOF_STATUSES.has(status)) {
      const proof = localLink(proofCell);
      if (!proof || !insideRoot(root, proof)) errors.push(`${feature}: prova obbligatoria mancante per stato ${status}`);
    }
    if (status === 'blocked') {
      const artifactText = fs.readFileSync(path.resolve(root, artifact), 'utf8');
      const stateFile = path.join(root, 'state.json');
      let reason = '';
      if (fs.existsSync(stateFile)) {
        try { reason = JSON.parse(fs.readFileSync(stateFile, 'utf8')).blocked_reason || ''; } catch { reason = ''; }
      }
      if (!artifactText.includes('BLOCKED') && !reason.trim()) errors.push(`${feature}: blocked senza blocked_reason`);
    }
  }
  if (features === 0) errors.push('nessuna feature valida');
  return { errors, features };
}

function main() {
  const args = process.argv.slice(2);
  if (args.length !== 1 || args[0] === '--help' || args[0] === '-h') {
    console.log('Uso: node game-docs-check.mjs <cartella .mind/games/slug>');
    return args.length === 1 ? 0 : 2;
  }
  const result = checkDocs(args[0]);
  for (const error of result.errors) console.error(`FAIL ${error}`);
  if (result.errors.length) {
    console.error(`DOCS FAIL: ${result.errors.length} errori`);
    return 1;
  }
  console.log(`DOCS OK: ${result.features} feature, link e stati validi; verita semantica non verificata`);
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
