// Test del driver di autonomia: durata dal prompt, continuita' senza .mind/run,
// guardiani (DONE, no-progress, user-took-over) e giro del plugin.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(os.tmpdir(), 'mind-autorun-test');
fs.rmSync(root, { recursive: true, force: true });

const proj = path.join(root, 'proj');
const mindDir = path.join(proj, '.mind');
fs.mkdirSync(mindDir, { recursive: true });
const handoff = path.join(mindDir, 'duo-handoff.md');
fs.writeFileSync(handoff, 'PROSSIMO: scrivere T1\n');

process.env.MIND_AUTORUN_DIR = path.join(root, 'state');
process.env.MIND_AUTORUN_COOLDOWN_MS = '5';

const core = await import('file://' + path.join(here, '..', 'plugins', 'autorun', 'core.mjs'));

// 1. Autonomia e durata prese dal prompt.
assert.equal(core.looksAutonomous('lavora per 8 ore, non fermarti'), true, 'frase autonoma riconosciuta');
assert.equal(core.looksAutonomous('fammi un riassunto'), false, 'frase normale non arma');
const six = core.parseDuration('lavora 6 ore', 0);
assert.equal(six.hours, 6, 'ore lette dal prompt');
assert.equal(six.expires, new Date(6 * 3600e3).toISOString(), 'scadenza = adesso + 6h');
assert.equal(core.parseDuration('tutta la notte', 0).hours, 8, 'notte = 8h');
assert.equal(core.parseDuration('lavora 48 ore', 0).hours, 24, 'tetto 24h');
assert.equal(core.parseDuration('fammi un riassunto', 0), null, 'nessuna durata senza autonomia');

// 2. Sessione armata senza .mind/run: il driver deve continuare.
const store = {};
core.armSession(store, { sessionID: 'ses_a', directory: proj, text: 'lavora 2 ore', now: 0 });
let dec = core.decide({ directory: proj, sessionID: 'ses_a', now: 1000, sessions: store });
assert.equal(dec.action, 'continue', 'continua senza .mind/run');
assert.match(dec.prompt, /duo-handoff/, 'il prompt riprende dall handoff');

// 3. DONE nell handoff: stop pulito.
fs.writeFileSync(handoff, 'DONE — obiettivo raggiunto\n');
dec = core.decide({ directory: proj, sessionID: 'ses_a', now: 2000, sessions: store });
assert.equal(dec.reason, 'done', 'DONE ferma il driver');
assert.equal(store.ses_a.active, false, 'store disattivato');

// 4. Due giri identici: no-progress.
fs.writeFileSync(handoff, 'PROSSIMO: T1\n');
const store2 = {};
core.armSession(store2, { sessionID: 'ses_b', directory: proj, text: 'lavora 2 ore', now: 0 });
assert.equal(core.decide({ directory: proj, sessionID: 'ses_b', now: 1000, sessions: store2 }).action, 'continue');
assert.equal(core.decide({ directory: proj, sessionID: 'ses_b', now: 2000, sessions: store2 }).action, 'continue');
dec = core.decide({ directory: proj, sessionID: 'ses_b', now: 3000, sessions: store2 });
assert.equal(dec.reason, 'no-progress', 'due giri senza progresso fermano');
assert.equal(store2.ses_b.active, false, 'store2 disattivato');

// 5. Scadenza.
const store3 = {};
core.armSession(store3, { sessionID: 'ses_c', directory: proj, text: 'lavora 1 ora', now: 0 });
dec = core.decide({ directory: proj, sessionID: 'ses_c', now: 2 * 3600e3, sessions: store3 });
assert.equal(dec.reason, 'expired', 'scadenza rispettata');
assert.equal(store3.ses_c.active, false, 'store3 disattivato');

// 5b. Lock per sessione: due istanze del plugin non devono inviare lo stesso prompt.
assert.equal(core.acquireLock('ses_lock', 'a', 0, 1000), true, 'primo lock');
assert.equal(core.acquireLock('ses_lock', 'b', 500, 1000), false, 'secondo lock rifiutato');
assert.equal(core.acquireLock('ses_lock', 'b', 2000, 1000), true, 'lock scaduto viene ripreso');
core.releaseLock('ses_lock', 'b');
assert.equal(core.acquireLock('ses_lock', 'c', 3000, 1000), true, 'rilascio permette il lock');
core.releaseLock('ses_lock', 'c');

// 5c. Auto-continuazione: handoff con PROSSIMO:, fresco, non gia visto.
const fresh = Date.now();
assert.equal(core.autoArmEligible('PROSSIMO: T1\n', fresh, fresh), 'ok', 'handoff con prossimo passo');
assert.equal(core.autoArmEligible('DONE\nPROSSIMO: T1\n', fresh, fresh), 'done', 'DONE vince');
assert.equal(core.autoArmEligible('solo note\n', fresh, fresh), 'no-next', 'senza prossimo passo non arma');
assert.equal(core.autoArmEligible('PROSSIMO: T1\n', fresh - 20 * 60e3, fresh), 'stale', 'handoff vecchio non arma');
assert.equal(core.autoArmEligible('PROSSIMO: T1\n', fresh, fresh, core.hashText('PROSSIMO: T1\n')), 'seen', 'stesso handoff non riarma');

// 6. Plugin: il prompt autonomo arma e appende il contratto, il loop invia un
//    synthetic e si ferma quando l handoff dice DONE.
fs.writeFileSync(handoff, 'PROSSIMO: T1\n');
const plugin = (await import('file://' + path.join(here, '..', 'plugins', 'mind-autorun.js'))).default;
const hooks = {};
const sent = [];
const sentBy = {};
let tick = 0;
const idleQueue = [];
const idleWaiters = [];
const pushIdle = (ev) => {
  if (idleWaiters.length) idleWaiters.shift()(ev);
  else idleQueue.push(ev);
};
const ctx = {
  app: { version: 'test' },
  location: { directory: proj },
  session: {
    hook: async (name, fn) => { hooks[name] = fn; },
    get: async ({ sessionID }) => ({ id: sessionID, directory: proj, time: { updated: ++tick } }),
    synthetic: async ({ sessionID, text }) => {
      sent.push(text);
      sentBy[sessionID] = (sentBy[sessionID] || 0) + 1;
      fs.writeFileSync(handoff, 'DONE — chiuso dal test\n');
    },
    wait: async () => {},
    prompt: async ({ text }) => { sent.push(text); },
  },
  event: {
    subscribe: async function* () {
      for (;;) {
        const ev = idleQueue.length ? idleQueue.shift() : await new Promise((r) => idleWaiters.push(r));
        yield ev;
      }
    },
  },
};
const dispose = await plugin.setup(ctx);
assert.ok(hooks.prompt, 'hook prompt registrato');

const ev = { sessionID: 'ses_plugin', prompt: { text: 'lavora 2 ore' } };
await hooks.prompt(ev);
assert.match(ev.prompt.text, /AUTONOMIA/, 'contratto di continuita appeso al prompt');
const armed = core.readSessions();
assert.equal(armed.ses_plugin && armed.ses_plugin.active, true, 'sessione armata dal plugin');

await new Promise((r) => setTimeout(r, 250));
assert.equal(sent.length, 1, 'un solo prompt di continuazione');
assert.match(sent[0], /duo-handoff/, 'la continuazione riprende dall handoff');
const after = core.readSessions();
assert.equal(after.ses_plugin.active, false, 'loop chiuso dopo DONE');
assert.equal(after.ses_plugin.stopped_reason, 'done', 'motivo dello stop registrato');

// 7. Un prompt umano mentre il driver gira: il driver molla.fs.writeFileSync(handoff, 'PROSSIMO: T1\n');
await hooks.prompt({ sessionID: 'ses_plugin2', prompt: { text: 'lavora 1 ora' } });
await hooks.prompt({ sessionID: 'ses_plugin2', prompt: { text: 'aspetta, cambio idea' } });
const takeover = core.readSessions();
assert.equal(takeover.ses_plugin2.active, false, 'prompt umano disarma');
assert.equal(takeover.ses_plugin2.stopped_reason, 'user-took-over', 'motivo takeover');

// 8. Regressione modalita' run (.mind/run): la coda resta il driver quando c'e'.
const runDir = path.join(proj, '.mind', 'run', '20261210-1200');
fs.mkdirSync(runDir, { recursive: true });
fs.writeFileSync(
  path.join(runDir, 'state.json'),
  JSON.stringify({ run_id: '20261210-1200', sessione_attiva: 'ses_run' }, null, 2)
);
const queueFile = path.join(runDir, 'queue.json');
fs.writeFileSync(queueFile, JSON.stringify([{ id: 'T1', titolo: 'uno', stato: 'pending', tentativi: 0 }], null, 2));
const run = core.findRun(proj);
core.armRun(run, 'test', 0, 'ses_run', 'lavora 2 ore');
const armedRun = core.findRun(proj).state.autonomy;
assert.equal(armedRun.expires, new Date(2 * 3600e3).toISOString(), 'armRun legge le ore dal prompt');
dec = core.decide({ directory: proj, sessionID: 'ses_run', now: 1000 });
assert.equal(dec.reason, 'pending', 'la coda pending continua');
fs.writeFileSync(queueFile, JSON.stringify([{ id: 'T1', titolo: 'uno', stato: 'done', tentativi: 1 }], null, 2));
dec = core.decide({ directory: proj, sessionID: 'ses_run', now: 4000 });
assert.equal(dec.reason, 'queue-done', 'coda finita ferma il driver');

// 9. Auto-continuazione: senza "lavora N ore", un handoff con PROSSIMO: arma
//    la sessione quando arriva session.idle.
fs.writeFileSync(handoff, 'PROSSIMO: T-auto\n');
pushIdle({ type: 'session.idle', properties: { sessionID: 'ses_auto' } });
await new Promise((r) => setTimeout(r, 250));
assert.equal(sentBy.ses_auto, 1, 'auto-armato e un solo invio');
assert.match(sent[sent.length - 1], /DRIVER AUTONOMO/, 'la continuazione e del driver');
const auto = core.readSessions();
assert.equal(auto.ses_auto.active, false, 'loop chiuso dopo DONE');
assert.equal(auto.ses_auto.stopped_reason, 'done', 'motivo auto-arm');

// 10. Dopo no-progress lo stesso handoff non deve riarmare da solo.
const store4 = {};
core.armSession(store4, { sessionID: 'ses_np', directory: proj, text: 'lavora 2 ore', now: 0 });
fs.writeFileSync(handoff, 'PROSSIMO: T-np\n');
core.decide({ directory: proj, sessionID: 'ses_np', now: 1000, sessions: store4 });
core.decide({ directory: proj, sessionID: 'ses_np', now: 2000, sessions: store4 });
const np = core.decide({ directory: proj, sessionID: 'ses_np', now: 3000, sessions: store4 });
assert.equal(np.reason, 'no-progress', 'fermo per assenza di progresso');
assert.equal(store4.ses_np.autostart_hash, core.hashText('PROSSIMO: T-np\n'), 'hash dell handoff registrato al disarmo');
assert.equal(
  core.autoArmEligible('PROSSIMO: T-np\n', Date.now(), Date.now(), store4.ses_np.autostart_hash),
  'seen',
  'lo stesso handoff non riarma'
);

if (typeof dispose === 'function') dispose();
console.log('autorun: tutti i test verdi');
