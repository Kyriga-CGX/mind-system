import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'discord-announce.mjs');

function fixture({ version = '1.2.3', changelog = true } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'discord-announce-'));
  if (version) fs.writeFileSync(path.join(dir, 'VERSION'), version + '\n');
  if (changelog) {
    fs.writeFileSync(
      path.join(dir, 'CHANGELOG.md'),
      '# Changelog\n\n## [' + version + '] - 2026-11-25\n\n' +
        '- Aggiunto esportazione report in PDF.\n' +
        '- Corretto blocco interfaccia al salvataggio.\n'
    );
  }
  return dir;
}

function run(args, cwd, env = {}) {
  try {
    const out = execFileSync(process.execPath, [SCRIPT, ...args], {
      cwd,
      encoding: 'utf8',
      env: { ...process.env, ...env },
    });
    return { exit: 0, out };
  } catch (e) {
    return { exit: e.status, out: String(e.stdout || '') + String(e.stderr || '') };
  }
}

test('T1: VERSION mancante e senza --version -> exit 2', () => {
  const dir = fixture({ version: null, changelog: false });
  const r = run(['--dry-run'], dir);
  assert.equal(r.exit, 2, r.out);
});

test('T1: dry-run ok, annuncio contiene progetto + versione', () => {
  const dir = fixture();
  const r = run(['--version', '1.2.3', '--project', 'Domande', '--dry-run'], dir);
  assert.equal(r.exit, 0, r.out);
  const payload = JSON.parse(r.out);
  assert.match(payload.announce.content, /Domande/);
  assert.match(payload.announce.content, /1\.2\.3/);
});

test('T1: patch-note con 3 sezioni + voce changelog, max 1900 char', () => {
  const dir = fixture();
  const r = run(['--version', '1.2.3', '--project', 'Domande', '--dry-run'], dir);
  assert.equal(r.exit, 0, r.out);
  const payload = JSON.parse(r.out);
  for (const s of ['Cosa e cambiato', 'Cosa puoi farci', 'Come provarlo']) {
    assert.ok(payload.patchnote.content.includes(s), 'manca sezione: ' + s);
  }
  assert.match(payload.patchnote.content, /PDF/);
  assert.ok(payload.patchnote.content.length <= 1900, 'patch-note troppo lunga');
});

test('T1: due dry-run consecutivi usano toni diversi', () => {
  const dir = fixture();
  const a = JSON.parse(
    run(['--version', '1.2.3', '--project', 'Domande', '--dry-run'], dir).out
  );
  const b = JSON.parse(
    run(['--version', '1.2.3', '--project', 'Domande', '--dry-run'], dir).out
  );
  assert.notEqual(a.announce.tone, b.announce.tone);
});
