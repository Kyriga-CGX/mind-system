#!/usr/bin/env node
// scripts/install-hooks.mjs
// Installs scripts/git-hook-pre-push.mjs as the git pre-push hook.
// Usage: node scripts/install-hooks.mjs [--repo DIR] (default: cwd).
// The source is the hook NEXT TO this installer; the installed file is
// byte-identical to it; +x set where applicable.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const HOOK_SRC = path.join(HERE, 'git-hook-pre-push.mjs');

function usageFail(msg) {
  process.stderr.write('install-hooks: ' + msg + ' (uso: node scripts/install-hooks.mjs [--repo DIR])\n');
  process.exit(2);
}

function parseArgs(argv) {
  let repo = process.cwd();
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--repo') {
      const v = argv[i + 1];
      if (!v) usageFail('--repo richiede una directory');
      repo = v;
      i++;
    } else {
      usageFail('argomento sconosciuto: ' + argv[i]);
    }
  }
  return path.resolve(repo);
}

function hooksDir(repo) {
  const dotGit = path.join(repo, '.git');
  let st;
  try {
    st = fs.statSync(dotGit);
  } catch {
    process.stderr.write('install-hooks: non un repo git: ' + repo + '\n');
    process.exit(1);
  }
  if (st.isFile()) {
    // Worktree: .git contiene "gitdir: <path>".
    const text = fs.readFileSync(dotGit, 'utf8').trim();
    const m = /^gitdir:\s*(.+)$/.exec(text);
    if (!m) {
      process.stderr.write('install-hooks: .git illeggibile in ' + repo + '\n');
      process.exit(1);
    }
    return path.join(path.resolve(repo, m[1]), 'hooks');
  }
  return path.join(dotGit, 'hooks');
}

function main() {
  const repo = parseArgs(process.argv.slice(2));
  if (!fs.existsSync(HOOK_SRC)) {
    process.stderr.write('install-hooks: sorgente assente: ' + HOOK_SRC + '\n');
    process.exit(1);
  }
  const dir = hooksDir(repo);
  fs.mkdirSync(dir, { recursive: true });
  const dest = path.join(dir, 'pre-push');
  fs.copyFileSync(HOOK_SRC, dest);
  try {
    fs.chmodSync(dest, 0o755);
  } catch {
    // Windows: niente bit eseguibile, il contenuto resta identico.
  }
  process.stdout.write('install-hooks: installato ' + dest + '\n');
}

main();
