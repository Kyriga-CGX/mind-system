// scripts/git-hook-pre-push.test.mjs
// Suite for scripts/git-hook-pre-push.mjs + scripts/install-hooks.mjs.
// Method: unit tests on pure parse functions, e2e pushes to a LOCAL bare
// repo only. No external network. Fixture .env files carry only key NAMES
// with empty values (never real secrets).
import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  parsePrePushLines,
  selectAnnounceRows,
  parseAnnounceRef,
  normalizeVersion,
} from './git-hook-pre-push.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const HOOK_SRC = path.join(HERE, 'git-hook-pre-push.mjs');
const INSTALLER = path.join(HERE, 'install-hooks.mjs');
const SHA_A = 'a'.repeat(40);
const SHA_B = 'b'.repeat(40);
const ZERO = '0'.repeat(40);
const GIT_IDENTITY = {
  GIT_AUTHOR_NAME: 'hook-test',
  GIT_AUTHOR_EMAIL: 'hook-test@localhost',
  GIT_COMMITTER_NAME: 'hook-test',
  GIT_COMMITTER_EMAIL: 'hook-test@localhost',
};

const tmpRoots = [];
function mkTemp(prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tmpRoots.push(dir);
  return dir;
}

function git(dir, args, extraEnv) {
  const r = spawnSync('git', args, {
    cwd: dir,
    encoding: 'utf8',
    env: { ...process.env, ...GIT_IDENTITY, ...extraEnv },
  });
  assert.equal(r.status, 0, 'git ' + args.join(' ') + ' failed: ' + (r.stderr || ''));
  return r;
}

// Push that may legitimately fail (hook exit 1): returns the result.
function gitPush(dir, args, extraEnv) {
  return spawnSync('git', args, {
    cwd: dir,
    encoding: 'utf8',
    env: { ...process.env, ...GIT_IDENTITY, ...extraEnv },
  });
}

function queueFiles(queueDir) {
  if (!fs.existsSync(queueDir)) return [];
  return fs.readdirSync(queueDir).filter((f) => f.endsWith('.json')).sort();
}
// Builds: temp repo + local bare remote + installed hook. Returns paths.
// options: { changelog: string|null, envKeys: bool, announceFiles: object }
function makeRepoWithHook(options = {}) {
  const { changelog = null, envKeys = true, announceFiles = {} } = options;
  const repo = mkTemp('hook-repo-');
  const bare = mkTemp('hook-bare-');
  const queue = mkTemp('hook-queue-');
  git(repo, ['init']);
  git(bare, ['init', '--bare']);
  fs.writeFileSync(path.join(repo, 'README.md'), 'hook e2e fixture\n', 'utf8');
  if (changelog !== null) fs.writeFileSync(path.join(repo, 'CHANGELOG.md'), changelog, 'utf8');
  if (envKeys) {
    fs.writeFileSync(
      path.join(repo, '.env'),
      'DISCORD_WEBHOOK_ANNOUNCE=\nDISCORD_WEBHOOK_PATCHNOTES=\n',
      'utf8'
    );
  }
  for (const [name, content] of Object.entries(announceFiles)) {
    const p = path.join(repo, 'announces', name);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, content, 'utf8');
  }
  git(repo, ['add', '-A']);
  git(repo, ['commit', '-m', 'fixture']);
  git(repo, ['remote', 'add', 'origin', bare]);
  // Install the hook exactly like a user would (flag --repo ...).
  const inst = spawnSync('node', [INSTALLER, '--repo', repo], { encoding: 'utf8' });
  assert.equal(inst.status, 0, 'installer failed: ' + (inst.stderr || ''));
  const installed = path.join(repo, '.git', 'hooks', 'pre-push');
  assert.equal(
    fs.readFileSync(installed, 'utf8'),
    fs.readFileSync(HOOK_SRC, 'utf8'),
    'installed hook must be byte-identical to the source'
  );
  // ... and again via default cwd (no flag): same bytes.
  const inst2 = spawnSync('node', [INSTALLER], { cwd: repo, encoding: 'utf8' });
  assert.equal(inst2.status, 0, 'installer (cwd default) failed: ' + (inst2.stderr || ''));
  assert.equal(
    fs.readFileSync(installed, 'utf8'),
    fs.readFileSync(HOOK_SRC, 'utf8'),
    'installed hook must stay byte-identical via cwd default'
  );
  return { repo, bare, queue };
}

describe('git-hook-pre-push', () => {
  it('(1) parse seleziona solo i tag announce', () => {
    const stdin = [
      SHA_A + ' ' + SHA_B + ' refs/heads/main refs/heads/main',
      SHA_A + ' ' + SHA_B + ' refs/tags/v1.2.3 refs/tags/v1.2.3',
      SHA_A + ' ' + SHA_B + ' refs/tags/announce/demo/0.0.9 refs/tags/announce/demo/0.0.9',
      SHA_A + ' ' + SHA_B + ' refs/tags/announce/game-design/v0.0.1-2 refs/tags/announce/game-design/v0.0.1-2',
      SHA_A + ' ' + SHA_B + ' refs/tags/announce/solo refs/tags/announce/solo',
      ZERO + ' ' + SHA_B + ' refs/tags/announce/demo/0.0.9 refs/tags/announce/demo/0.0.9',
    ].join('\n');
    const selected = selectAnnounceRows(parsePrePushLines(stdin));
    assert.deepEqual(
      selected.map((s) => s.tag),
      ['announce/demo/0.0.9', 'announce/game-design/v0.0.1-2']
    );
  });

  it('(2) versione up rifiutata, v0.0.1-2 ok', () => {
    assert.equal(normalizeVersion('up'), null);
    assert.equal(normalizeVersion('v0.0.1-2'), '0.0.1-2');
    assert.throws(
      () => parseAnnounceRef('refs/tags/announce/x/up'),
      /malformato/
    );
    const ok = parseAnnounceRef('refs/tags/announce/game-design/v0.0.1-2');
    assert.equal(ok.flusso, 'game-design');
    assert.equal(ok.versione, '0.0.1-2');
  });

  it('(3) e2e: push tag announce -> exit 0 + JSON in coda', () => {
    const { repo, queue } = makeRepoWithHook({
      changelog: '# Changelog\n\n## [0.0.9] - 2026-11-26\n\n- Prova hook.\n',
    });
    git(repo, ['tag', 'announce/demo/0.0.9']);
    const r = gitPush(repo, ['push', 'origin', 'refs/tags/announce/demo/0.0.9'], {
      DISCORD_QUEUE_DIR: queue,
    });
    assert.equal(r.status, 0, 'push respinto: ' + (r.stderr || ''));
    const files = queueFiles(queue);
    assert.deepEqual(files, ['demo-0.0.9.json']);
    const payload = JSON.parse(fs.readFileSync(path.join(queue, files[0]), 'utf8'));
    assert.equal(payload.tag, 'announce/demo/0.0.9');
    assert.equal(payload.flusso, 'demo');
    assert.equal(payload.versione, '0.0.9');
    assert.ok(typeof payload.data === 'string' && payload.data.length > 0);
    assert.equal(payload.repo, path.basename(repo));
    assert.deepEqual(Object.keys(payload).sort(), ['data', 'flusso', 'repo', 'tag', 'versione']);
  });
  it('(4) re-push stesso tag -> exit 0 senza duplicati', () => {
    const { repo, queue } = makeRepoWithHook({
      changelog: '# Changelog\n\n## [0.0.9] - 2026-11-26\n\n- Prova hook.\n',
    });
    git(repo, ['tag', 'announce/demo/0.0.9']);
    const first = gitPush(repo, ['push', 'origin', 'refs/tags/announce/demo/0.0.9'], {
      DISCORD_QUEUE_DIR: queue,
    });
    assert.equal(first.status, 0, 'primo push respinto: ' + (first.stderr || ''));
    assert.deepEqual(queueFiles(queue), ['demo-0.0.9.json']);
    // Stesso input pre-push rinviato all-hook: resta un solo file.
    const line = SHA_A + ' ' + ZERO + ' refs/tags/announce/demo/0.0.9 refs/tags/announce/demo/0.0.9';
    const again = spawnSync('node', [HOOK_SRC], {
      cwd: repo,
      input: line + '\n',
      encoding: 'utf8',
      env: { ...process.env, ...GIT_IDENTITY, DISCORD_QUEUE_DIR: queue },
    });
    assert.equal(again.status, 0, 're-invio respinto: ' + (again.stderr || ''));
    assert.deepEqual(queueFiles(queue), ['demo-0.0.9.json']);
  });

  it('(5) push branch -> exit 0, coda vuota', () => {
    const { repo, queue } = makeRepoWithHook({});
    fs.writeFileSync(path.join(repo, 'nota.txt'), 'riga\n', 'utf8');
    git(repo, ['add', '-A']);
    git(repo, ['commit', '-m', 'seconda']);
    const r = gitPush(repo, ['push', 'origin', 'HEAD:refs/heads/e2e-branch'], {
      DISCORD_QUEUE_DIR: queue,
    });
    assert.equal(r.status, 0, 'push branch respinto: ' + (r.stderr || ''));
    assert.deepEqual(queueFiles(queue), []);
  });

  it('(6) tag senza CHANGELOG ne announces -> exit 1', () => {
    const { repo, queue } = makeRepoWithHook({ envKeys: true });
    git(repo, ['tag', 'announce/demo/9.9.9']);
    const r = gitPush(repo, ['push', 'origin', 'refs/tags/announce/demo/9.9.9'], {
      DISCORD_QUEUE_DIR: queue,
    });
    assert.notEqual(r.status, 0, 'push invalido accettato, atteso rifiuto');
    assert.match(r.stderr || '', /senza prova locale/);
    assert.deepEqual(queueFiles(queue), []);
  });
});

after(() => {
  for (const dir of tmpRoots) {
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch {
      // best effort: i temp restano al massimo come residui
    }
  }
});
