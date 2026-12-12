import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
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
      timeout: 30000,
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
  for (const s of ['In breve', 'Cosa cambia', 'Come provarlo']) {
    assert.ok(payload.patchnote.content.includes(s), 'manca sezione: ' + s);
  }
  assert.match(payload.patchnote.content, /PDF/);
  assert.match(payload.patchnote.content, /cloud-gx\.net\/supporto/);
  assert.match(payload.patchnote.content, /nemvy\.cloud-gx\.net\/support/);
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
function runAsync(args, cwd, env = {}) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [SCRIPT, ...args], {
      cwd,
      env: { ...process.env, ...env },
    });
    let out = '';
    let err = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { err += d; });
    const killer = setTimeout(() => {
      child.kill('SIGKILL');
      resolve({ exit: null, out: out + err + 'TIMEOUT', timedOut: true });
    }, 20000);
    child.on('exit', (code) => {
      clearTimeout(killer);
      resolve({ exit: code, out: out + err, timedOut: false });
    });
    child.on('error', (e) => {
      clearTimeout(killer);
      resolve({ exit: null, out: String((e && e.message) || e), timedOut: false });
    });
  });
}
import http from 'node:http';

function startMock({ failPatchnotes = false } = {}) {
  const received = [];
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      received.push({ url: req.url, body });
      if (failPatchnotes && req.url === '/patchnotes') {
        res.writeHead(400);
        res.end('no');
      } else {
        res.writeHead(204);
        res.end();
      }
    });
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, received, port: server.address().port });
    });
  });
}

function mockEnv(port) {
  return {
    DISCORD_WEBHOOK_ANNOUNCE: 'http://127.0.0.1:' + port + '/announce',
    DISCORD_WEBHOOK_PATCHNOTES: 'http://127.0.0.1:' + port + '/patchnotes',
  };
}

test('T2: --post con mock riceve 2 POST diversi, exit 0', async () => {
  const { server, received, port } = await startMock();
  try {
    const dir = fixture();
    const r = await runAsync(['--version', '1.2.3', '--project', 'Domande', '--post'], dir, mockEnv(port));
    assert.equal(r.exit, 0, r.out);
    assert.equal(received.length, 2);
    assert.equal(received[0].url, '/announce');
    assert.equal(received[1].url, '/patchnotes');
    const a = JSON.parse(received[0].body);
    const p = JSON.parse(received[1].body);
    assert.ok(a.content.length > 0 && p.content.length > 0);
    assert.notEqual(a.content, p.content);
  } finally {
    server.closeAllConnections(); server.close();
  }
});

test('T2: --post senza env -> exit 2 e zero richieste in rete', async () => {
  const { server, received, port } = await startMock();
  void port;
  try {
    const dir = fixture();
    const r = await runAsync(['--version', '1.2.3', '--project', 'Domande', '--post'], dir, {
      DISCORD_WEBHOOK_ANNOUNCE: '',
      DISCORD_WEBHOOK_PATCHNOTES: '',
    });
    assert.equal(r.exit, 2, r.out);
    assert.equal(received.length, 0);
  } finally {
    server.closeAllConnections(); server.close();
  }
});

test('T2: errore HTTP su un canale -> exit 1 con solo status', async () => {
  const { server, received, port } = await startMock({ failPatchnotes: true });
  try {
    const dir = fixture();
    const r = await runAsync(['--version', '1.2.3', '--project', 'Domande', '--post'], dir, mockEnv(port));
    assert.equal(r.exit, 1, r.out);
    assert.match(r.out, /HTTP 400/);
    assert.ok(!r.out.includes('127.0.0.1'), 'le URL non devono finire nei log');
    assert.equal(received.length, 2);
  } finally {
    server.closeAllConnections(); server.close();
  }
});

test('T3: entrambi i messaggi iniziano con il tag ruolo, nessun altro @', async () => {
  const dir = fixture();
  const r = await runAsync(['--version', '1.2.3', '--project', 'Domande', '--dry-run'], dir, {
    DISCORD_ROLE_ID: '123',
  });
  assert.equal(r.exit, 0, r.out);
  const payload = JSON.parse(r.out);
  for (const k of ['announce', 'patchnote']) {
    const body = payload[k].content;
    assert.match(body, /^<@&123> /, k + ' senza tag ruolo in testa');
    const rest = body.split('<@&123>').join('').split('assistenza@cloud-gx.net').join('');
    assert.ok(!rest.includes('@'), k + ' contiene @ non permessi (solo tag ruolo ed email supporto)');
  }
});

test('T3: il POST include allowed_mentions roles', async () => {
  const { server, received, port } = await startMock();
  try {
    const dir = fixture();
    const r = await runAsync(['--version', '1.2.3', '--project', 'Domande', '--post'], dir, {
      ...mockEnv(port),
      DISCORD_ROLE_ID: '123',
    });
    assert.equal(r.exit, 0, r.out);
    for (const rec of received) {
      const body = JSON.parse(rec.body);
      assert.match(body.content, /^<@&123> /);
      assert.deepEqual(body.allowed_mentions, { parse: ['roles'] });
    }
  } finally {
    server.closeAllConnections(); server.close();
  }
});

test('T4: toni sempre seri e mai ripetuti nel ciclo', async () => {
  const dir = fixture();
  const seen = new Set();
  for (let i = 0; i < 3; i++) {
    const r = await runAsync(['--version', '1.2.3', '--project', 'Domande', '--dry-run'], dir, { DISCORD_ROLE_ID: '123' });
    assert.equal(r.exit, 0, r.out);
    const payload = JSON.parse(r.out);
    assert.ok(['diretto', 'istituzionale', 'essenziale'].includes(payload.announce.tone), 'tono non serio: ' + payload.announce.tone);
    seen.add(payload.announce.tone);
  }
  assert.equal(seen.size, 3);
});

test('T4: --post legge gli URL da .env senza env di processo', async () => {
  const { server, received, port } = await startMock();
  try {
    const dir = fixture();
    fs.writeFileSync(
      path.join(dir, '.env'),
      'DISCORD_WEBHOOK_ANNOUNCE=http://127.0.0.1:' + port + '/announce\nDISCORD_WEBHOOK_PATCHNOTES=http://127.0.0.1:' + port + '/patchnotes\n'
    );
    const r = await runAsync(['--version', '1.2.3', '--project', 'Domande', '--post'], dir, { DISCORD_ROLE_ID: '123' }, ['DISCORD_WEBHOOK_ANNOUNCE', 'DISCORD_WEBHOOK_PATCHNOTES']);
    assert.equal(r.exit, 0, r.out);
    assert.equal(received.length, 2);
  } finally {
    server.closeAllConnections(); server.close();
  }
});

test('T5: versione con suffisso ammessa, formato flusso con V maiuscola', async () => {
  const dir = fixture({ version: '0.0.1-1' });
  const r = await runAsync(['--version', '0.0.1-1', '--project', 'Game Design', '--dry-run', '--tone', 'flusso'], dir, { DISCORD_ROLE_ID: '123' });
  assert.equal(r.exit, 0, r.out);
  const payload = JSON.parse(r.out);
  assert.match(payload.announce.content, /^<@&123> Game Design V0\.0\.1-1: .+\. Dettagli nella patch-note\./);
});

test('T5: versione malformata -> exit 2', async () => {
  const dir = fixture();
  const r = await runAsync(['--version', 'abc', '--project', 'Game Design', '--dry-run'], dir, { DISCORD_ROLE_ID: '123' });
  assert.equal(r.exit, 2, r.out);
});

test('T6: voci con Impatto e Prova finiscono nelle sezioni giuste', async () => {
  const dir = fixture({ version: '0.0.2' });
  fs.writeFileSync(
    path.join(dir, 'CHANGELOG.md'),
    '# Changelog\n\n## [0.0.2] - 2026-11-25\n\n' +
      '- Aggiunto profilo Stealth.\n' +
      '  Impatto: puoi progettare missioni furtive senza disegnare le regole da zero.\n' +
      '  Prova: monta un livello di prova e aggira due guardie con il profilo Stealth.\n' +
      '- Corretto bilanciamento boss finale.\n'
  );
  const r = await runAsync(['--version', '0.0.2', '--project', 'Game Design', '--dry-run'], dir, { DISCORD_ROLE_ID: '123' });
  assert.equal(r.exit, 0, r.out);
  const payload = JSON.parse(r.out);
  const pn = payload.patchnote.content;
  assert.match(pn, /Puoi progettare missioni furtive/);
  assert.match(pn, /Monta un livello di prova e aggira due guardie/);
  assert.match(pn, /Corretto bilanciamento boss finale/);
  assert.ok(!pn.includes('percorri le voci sopra una per una'), 'fallback generico non deve comparire');
});

test('T6: changelog senza Impatto/Prova usa il default verificabile', async () => {
  const dir = fixture();
  const r = await runAsync(['--version', '1.2.3', '--project', 'Domande', '--dry-run'], dir, { DISCORD_ROLE_ID: '123' });
  assert.equal(r.exit, 0, r.out);
  const pn = JSON.parse(r.out).patchnote.content;
  assert.match(pn, /Esegui i test del repo e apri una nuova sessione/);
});

test('T7: --post da file converte @orchestrazione nel tag, exit 0', async () => {
  const { server, received, port } = await startMock();
  try {
    const dir = fixture({ version: null, changelog: false });
    fs.writeFileSync(path.join(dir, 'announce.txt'), '@orchestrazione Game Design V0.0.1-1: nuovi profili.');
    fs.writeFileSync(path.join(dir, 'patchnote.txt'), '@orchestrazione **Note**\n\n**In breve**\nCorpo di prova.\n\n**Cosa cambia**\n- Nuovi profili.\n\n**Come provarlo**\nProva i profili. Per segnalazioni: scrivi a assistenza@cloud-gx.net oppure usa il form di supporto su https://nemvy.cloud-gx.net/support (necessita di registrazione).');
    const r = await runAsync(['--post', '--announce-file', 'announce.txt', '--patchnote-file', 'patchnote.txt'], dir, {
      ...mockEnv(port),
      DISCORD_ROLE_ID: '123',
    });
    assert.equal(r.exit, 0, r.out);
    assert.equal(received.length, 2);
    for (const rec of received) {
      const body = JSON.parse(rec.body);
      assert.match(body.content, /<@&123>/);
      assert.ok(!body.content.includes('@orchestrazione'), 'tag letterale non deve partire');
    }
    assert.match(JSON.parse(received[0].body).content, /nuovi profili/);
  } finally {
    server.closeAllConnections(); server.close();
  }
});

test('T7: altro @ nel testo -> exit 2 e zero rete', async () => {
  const { server, received, port } = await startMock();
  try {
    const dir = fixture({ version: null, changelog: false });
    fs.writeFileSync(path.join(dir, 'announce.txt'), '@everyone guardate qui');
    fs.writeFileSync(path.join(dir, 'patchnote.txt'), '@orchestrazione ok');
    const r = await runAsync(['--post', '--announce-file', 'announce.txt', '--patchnote-file', 'patchnote.txt'], dir, {
      ...mockEnv(port),
      DISCORD_ROLE_ID: '123',
    });
    assert.equal(r.exit, 2, r.out);
    assert.equal(received.length, 0);
  } finally {
    server.closeAllConnections(); server.close();
  }
});

test('T8: senza changelog e senza file autore non genera un annuncio generico', async () => {
  const dir = fixture({ version: '1.2.3', changelog: false });
  const r = await runAsync(['--version', '1.2.3', '--project', 'Domande', '--dry-run'], dir, { DISCORD_ROLE_ID: '123' });
  assert.equal(r.exit, 2, r.out);
  assert.match(r.out, /nessun changelog/);
});

test('T8: file con email di supporto passa, altro @ no', async () => {
  const { server, received, port } = await startMock();
  try {
    const dir = fixture({ version: null, changelog: false });
    fs.writeFileSync(path.join(dir, 'announce.txt'), '@orchestrazione Game Design V0.0.1-1: nuovi profili.');
    fs.writeFileSync(path.join(dir, 'patchnote.txt'), '@orchestrazione **Note**\n\n**In breve**\nCorpo di prova.\n\n**Cosa cambia**\n- Nuovi profili.\n\n**Come provarlo**\nProva i profili. Per segnalazioni: scrivi a assistenza@cloud-gx.net oppure usa il form di supporto su https://nemvy.cloud-gx.net/support (necessita di registrazione).');
    const r = await runAsync(['--post', '--announce-file', 'announce.txt', '--patchnote-file', 'patchnote.txt'], dir, {
      ...mockEnv(port),
      DISCORD_ROLE_ID: '123',
    });
    assert.equal(r.exit, 0, r.out);
    assert.equal(received.length, 2);
    assert.match(JSON.parse(received[1].body).content, /assistenza@cloud-gx.net/);
  } finally {
    server.closeAllConnections(); server.close();
  }
});

test('T9: file senza @orchestrazione iniziale -> exit 2, zero rete', async () => {
  const { server, received, port } = await startMock();
  try {
    const dir = fixture({ version: null, changelog: false });
    fs.writeFileSync(path.join(dir, 'announce.txt'), 'Senza menzione: nuovi profili. Dettagli nella patch-note.');
    fs.writeFileSync(path.join(dir, 'patchnote.txt'), '@orchestrazione **Note**\n\n**In breve**\nB.\n\n**Cosa cambia**\n- V.\n\n**Come provarlo**\nP. Per segnalazioni: scrivi a assistenza@cloud-gx.net oppure usa il form di supporto su https://nemvy.cloud-gx.net/support (necessita di registrazione).');
    const r = await runAsync(['--post', '--announce-file', 'announce.txt', '--patchnote-file', 'patchnote.txt'], dir, { ...mockEnv(port), DISCORD_ROLE_ID: '123' });
    assert.equal(r.exit, 2, r.out);
    assert.equal(received.length, 0);
  } finally { server.closeAllConnections(); server.close(); }
});

test('T10: --process-queue usa i file autore, un solo mention e sposta in done', async () => {
  const { server, received, port } = await startMock();
  try {
    const dir = fixture({ version: null, changelog: false });
    const announces = path.join(dir, 'announces');
    const queue = path.join(dir, 'queue');
    fs.mkdirSync(announces, { recursive: true });
    fs.mkdirSync(queue, { recursive: true });
    fs.writeFileSync(
      path.join(announces, 'orchestrazione-0.2.0.announce.md'),
      '@orchestrazione\n**orchestrazione V0.2.0 - mind-orchestrator è la prima scelta.**'
    );
    fs.writeFileSync(
      path.join(announces, 'orchestrazione-0.2.0.patchnote.md'),
      '@orchestrazione\n**orchestrazione V0.2.0 - note di versione**\n\n' +
        'In breve\nSintesi vera.\n\n' +
        'Cosa cambia\n- **mind-orchestrator come prima scelta.** Dettaglio.\n\n' +
        'Come provarlo\n- `powershell -File tests/sync.test.ps1`.'
    );
    fs.writeFileSync(
      path.join(queue, 'orchestrazione-0.2.0.json'),
      JSON.stringify({
        tag: 'announce/orchestrazione/V0.2.0',
        flusso: 'orchestrazione',
        versione: '0.2.0',
        repo: 'mind-system',
      })
    );
    const r = await runAsync(['--process-queue'], dir, {
      ...mockEnv(port),
      DISCORD_QUEUE_DIR: queue,
      DISCORD_ROLE_ID: '123',
    });
    assert.equal(r.exit, 0, r.out);
    assert.equal(received.length, 2);
    for (const rec of received) {
      const content = JSON.parse(rec.body).content;
      assert.equal((content.match(/<@&123>/g) || []).length, 1, 'mention duplicato');
      assert.ok(!content.includes('@orchestrazione'), 'mention letterale rimasto');
    }
    const patchnote = JSON.parse(received[1].body).content;
    assert.match(patchnote, /cloud-gx\.net\/supporto/);
    assert.match(patchnote, /nemvy\.cloud-gx\.net\/support/);
    assert.equal(fs.existsSync(path.join(queue, 'done', 'orchestrazione-0.2.0.json')), true);
  } finally {
    server.closeAllConnections();
    server.close();
  }
});

test('T9: patch-note senza sezioni -> exit 2, zero rete', async () => {
  const { server, received, port } = await startMock();
  try {
    const dir = fixture({ version: null, changelog: false });
    fs.writeFileSync(path.join(dir, 'announce.txt'), '@orchestrazione vfx V0.0.1-2: cose. Dettagli nella patch-note.');
    fs.writeFileSync(path.join(dir, 'patchnote.txt'), '@orchestrazione testo libero senza struttura.');
    const r = await runAsync(['--post', '--announce-file', 'announce.txt', '--patchnote-file', 'patchnote.txt'], dir, { ...mockEnv(port), DISCORD_ROLE_ID: '123' });
    assert.equal(r.exit, 2, r.out);
    assert.match(r.out, /sezione/);
    assert.equal(received.length, 0);
  } finally { server.closeAllConnections(); server.close(); }
});
