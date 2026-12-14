// mind/autorun/core.mjs — decisione del driver di autonomia.
// Nessuna dipendenza da OpenCode: si legge e si testa con node da solo.
//
// Due modalita':
//  - run:      .mind/run/<id>/{state.json,queue.json} (mind-runner, coda di task)
//  - sessione: sessions.json nel director autorun (DUO, senza coda: si riprende
//              da .mind/duo-handoff.md)
// La modalita' sessione esiste perche' il turno finisce comunque (step limit):
// senza un driver esterno che ri-prompt-a, "N ore" non esiste.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';

const HOUR = 3600e3;
const MAX_HOURS = 24;

export const autorunDir = () =>
  process.env.MIND_AUTORUN_DIR || path.join(os.homedir(), '.config', 'opencode', 'mind', 'autorun');

export const sessionsPath = () => path.join(autorunDir(), 'sessions.json');

const AUTONOMY_RE = new RegExp(
  [
    'lavora\\s+(?:per\\s+)?\\d+(?:[.,]\\d+)?\\s*(?:ore|ora|h)\\b',
    'tutta\\s+la\\s+notte',
    'tutto\\s+il\\s+giorno',
    'in\\s+autonomia',
    'autonom[oa]',
    'vai\\s+avanti\\s+da\\s+solo',
    'senza\\s+(?:chiedere|fermarti)',
    'non\\s+fermarti',
    'finch[eé]\\s+non\\s+[eè]\\s+finito',
    'porta\\s+a\\s+termine',
    'continua\\s+da\\s+solo',
    'gira\\s+in\\s+autonomia',
    'fino\\s+a\\s+\\d+(?:[.,]\\d+)?\\s*(?:ore|ora)',
  ].join('|'),
  'i'
);

const readJson = (file) => {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
};

const writeJson = (file, value) => {
  const tmp = file + '.tmp-' + process.pid;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2));
  fs.renameSync(tmp, file);
};

const safeRead = (file) => {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch {
    return '';
  }
};

export const looksAutonomous = (text) => AUTONOMY_RE.test(String(text || ''));

// Durata dal prompt: "lavora 6 ore", "tutta la notte" (8h), "per 3 ore",
// "fino a 2 ore". Tetto 24h. Senza numero e senza marker: null.
export function parseDuration(text, now = Date.now()) {
  const t = String(text || '').toLowerCase();
  if (!looksAutonomous(t)) return null;
  let hours = null;
  const m = t.match(/(?:lavora|lavorare|gira|girare|continua|prosegui|per|fino\s+a)\D{0,16}?(\d+(?:[.,]\d+)?)\s*(?:ore|ora|h)\b/);
  if (m) hours = Number(m[1].replace(',', '.'));
  if (hours == null && /tutta\s+la\s+notte/.test(t)) hours = 8;
  if (hours == null && /tutto\s+il\s+giorno/.test(t)) hours = 8;
  if (hours == null && /mezz['’]?ora/.test(t)) hours = 0.5;
  if (hours == null) hours = 4;
  hours = Math.min(Math.max(hours, 0.25), MAX_HOURS);
  return { hours, expires: new Date(now + hours * HOUR).toISOString() };
}

export function readSessions() {
  return readJson(sessionsPath()) || {};
}

export function writeSessions(store) {
  writeJson(sessionsPath(), store);
}

// Lock per sessione: piu' istanze del plugin (una per location) vedono lo
// stesso sessions.json. Senza lock due istanze invierebbero lo stesso prompt.
// `wx` crea il file in modo esclusivo; scade dopo staleMs senza heartbeat.
const lockPath = (sessionID) => path.join(autorunDir(), 'locks', `${sessionID}.lock`);

export function acquireLock(sessionID, owner, now = Date.now(), staleMs = 300_000) {
  const file = lockPath(sessionID);
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify({ owner, at: now }), { flag: 'wx' });
    return true;
  } catch {
    const cur = readJson(file);
    if (cur && now - (cur.at || 0) < staleMs) return false;
    try {
      fs.rmSync(file, { force: true });
      fs.writeFileSync(file, JSON.stringify({ owner, at: now }), { flag: 'wx' });
      return true;
    } catch {
      return false;
    }
  }
}

export function refreshLock(sessionID, owner, now = Date.now()) {
  try {
    const file = lockPath(sessionID);
    const cur = readJson(file);
    if (cur && cur.owner === owner) fs.writeFileSync(file, JSON.stringify({ owner, at: now }));
  } catch {
    /* best effort */
  }
}

export function releaseLock(sessionID, owner) {
  try {
    const file = lockPath(sessionID);
    const cur = readJson(file);
    if (cur && cur.owner === owner) fs.rmSync(file, { force: true });
  } catch {
    /* best effort */
  }
}

export function armSession(store, { sessionID, directory = null, text = '', now = Date.now(), maxRounds = 96 }) {
  const d = parseDuration(text, now) || { hours: 4, expires: new Date(now + 4 * HOUR).toISOString() };
  store[sessionID] = {
    active: true,
    directory,
    hours: d.hours,
    expires: d.expires,
    armed_at: new Date(now).toISOString(),
    armed_by: 'prompt',
    rounds: 0,
    max_rounds: maxRounds,
    cooldown_ms: Number(process.env.MIND_AUTORUN_COOLDOWN_MS || 5000),
    last_hash: '',
    unchanged: 0,
    last_prompt_at: 0,
    owner: null,
    owner_at: 0,
  };
  writeSessions(store);
  return store[sessionID];
}

export function disarmSession(store, sessionID, reason) {
  const s = store[sessionID];
  if (s) {
    s.active = false;
    s.stopped_reason = reason;
    s.stopped_at = new Date().toISOString();
    // Ricorda l handoff com'era: lo stesso contenuto non deve riarmare da solo
    // (altrimenti no-progress/expired diventano un loop che brucia token).
    try {
      const dir = s.directory;
      if (dir) {
        const text = safeRead(path.join(dir, '.mind', 'duo-handoff.md'));
        if (text) s.autostart_hash = hashText(text);
      }
    } catch {
      /* best effort */
    }
    writeSessions(store);
  }
  return { action: 'none', reason, run: null, task: null, prompt: null };
}

export function findRuns(directory) {
  const base = path.join(directory, '.mind', 'run');
  let names;
  try {
    names = fs.readdirSync(base);
  } catch {
    return [];
  }
  const runs = [];
  for (const name of names) {
    const dir = path.join(base, name);
    const statePath = path.join(dir, 'state.json');
    const queuePath = path.join(dir, 'queue.json');
    try {
      if (!fs.statSync(dir).isDirectory()) continue;
      if (!fs.existsSync(statePath) || !fs.existsSync(queuePath)) continue;
      runs.push({
        id: name,
        dir,
        statePath,
        queuePath,
        ledgerPath: path.join(dir, 'ledger.md'),
        state: readJson(statePath) || {},
        queue: readJson(queuePath) || [],
        mtime: fs.statSync(statePath).mtimeMs,
      });
    } catch {
      /* ignora directory illeggibili */
    }
  }
  runs.sort((a, b) => b.mtime - a.mtime);
  return runs;
}

export function findRun(directory) {
  return findRuns(directory)[0] || null;
}

export function armRun(run, by = 'user', now = Date.now(), sessionID = null, text = '') {
  if (!run) return { ok: false, reason: 'no-run' };
  const prev = run.state.autonomy || {};
  const d = parseDuration(text, now);
  const expires = prev.expires || run.state.scadenza || (d ? d.expires : new Date(now + 24 * HOUR).toISOString());
  run.state.autonomy = {
    active: true,
    mode: 'hook',
    armed_at: prev.armed_at || new Date(now).toISOString(),
    armed_by: by,
    session: sessionID || prev.session || run.state.sessione_attiva || null,
    round: prev.round || 0,
    unchanged: 0,
    last_hash: '',
    last_prompt_at: 0,
    max_rounds: prev.max_rounds || 96,
    cooldown_ms: prev.cooldown_ms || Number(process.env.MIND_AUTORUN_COOLDOWN_MS || 15000),
    expires,
  };
  writeJson(run.statePath, run.state);
  return { ok: true, run };
}

export function disarm(run, reason) {
  try {
    const fresh = readJson(run.statePath) || run.state;
    fresh.autonomy = { ...(fresh.autonomy || {}), active: false, stopped_reason: reason, stopped_at: new Date().toISOString() };
    writeJson(run.statePath, fresh);
  } catch {
    /* best effort */
  }
  return { action: 'none', reason, run: null, task: null, prompt: null };
}

const gitStatus = (dir) => {
  try {
    const r = spawnSync('git', ['status', '--porcelain'], { cwd: dir, encoding: 'utf8', timeout: 3000, windowsHide: true });
    return r.status === 0 ? r.stdout || '' : '';
  } catch {
    return '';
  }
};

// Impronta del progresso: handoff, piano, ledger, code e stato del worktree.
// Se non cambia per due giri il driver si ferma invece di bruciare token.
export function progressHash(directory) {
  const files = ['.mind/duo-handoff.md', '.mind/duo-next.md', '.mind/ledger.md'].map((f) => safeRead(path.join(directory, f)));
  const queue = findRuns(directory).map((r) => JSON.stringify(r.queue));
  return crypto
    .createHash('sha1')
    .update(files.join('\n') + '\n' + queue.join('\n') + '\n' + gitStatus(directory))
    .digest('hex');
}

export const isDone = (handoff) => /^\s*DONE\b/im.test(String(handoff || ''));

export const hashText = (text) => crypto.createHash('sha1').update(String(text || '')).digest('hex');

// Auto-continuazione: un handoff con una riga PROSSIMO: (non DONE, scritto da
// poco) dichiara che il lavoro non e' finito. `seenHash` impedisce di riarmare
// lo stesso handoff dopo che l'utente ha ripreso il controllo.
export function autoArmEligible(text, mtimeMs, now = Date.now(), seenHash = null) {
  const t = String(text || '');
  if (!t) return 'missing';
  if (isDone(t)) return 'done';
  if (!/^\s*(PROSSIMO|NEXT)\s*:/im.test(t)) return 'no-next';
  if (now - (mtimeMs || 0) > 15 * 60e3) return 'stale';
  if (seenHash && seenHash === hashText(t)) return 'seen';
  return 'ok';
}

export function buildPrompt(run, task) {
  const git = fs.existsSync(path.join(run.dir, '..', '..', '..', '.git'));
  const vincolo = git
    ? 'se il task passa i test, commit atomico con messaggio che nomina il task'
    : 'nessun commit (cartella senza git)';
  return [
    `DRIVER AUTONOMO (${run.id}) — task ${task.id}: ${task.titolo}.`,
    `Leggi ${run.queuePath}. Esegui SOLO questo task fino a: ${task.done_when || 'criterio non scritto: scrivilo prima di iniziare'}.`,
    `Vincoli del giro: aggiorna queue.json (stato/tentativi/nota) e ledger.md prima di chiudere, anche se il task non e' finito; un task per giro; ${vincolo}; nessun deploy.`,
    'Niente riepilogo finale e nessun elenco di prossimi passi: la coda e\' il prossimo passo.',
    `Se ti serve una decisione umana scrivi ${path.join(run.dir, 'HOLD')} con la domanda e chiedila; altrimenti prosegui.`,
  ].join('\n');
}

export function buildSessionPrompt(s, directory) {
  const handoff = path.join(directory, '.mind', 'duo-handoff.md');
  return [
    `DRIVER AUTONOMO — giro ${s.rounds}/${s.max_rounds || 96}, budget ${s.hours}h (scade ${s.expires}).`,
    `Riprendi da ${handoff}: esegui SOLO il prossimo passo scritto li, fino al suo criterio di verifica.`,
    'Prima di chiudere il turno aggiorna lo stesso file: obiettivo, stato, file toccati, prossimo passo in una riga. Se l obiettivo e raggiunto scrivi DONE nella prima riga.',
    'Un dispatch cloudgx-coder per turno. Niente riepilogo finale e nessun elenco di prossimi passi a voce: il prossimo passo sta nel file.',
    `Se serve una decisione umana scrivi ${path.join(directory, '.mind', 'HOLD')} con la domanda e fermati.`,
  ].join('\n');
}

// Contratto appeso al prompt dell'utente: e' quello che rende riprendibile il
// turno successivo senza tenere lo stato nella testa del modello.
export function buildContract(d) {
  return [
    `<AUTONOMIA ore="${d.hours}" fino="${d.expires}">`,
    'Contratto di continuita: prima di chiudere ogni turno scrivi .mind/duo-handoff.md con obiettivo, stato, file toccati e il prossimo passo in una riga.',
    'Quando l obiettivo e raggiunto scrivi DONE nella prima riga dello stesso file. Il driver riprendera da quel file; senza aggiornarlo, si ferma per assenza di progresso.',
    '</AUTONOMIA>',
  ].join('\n');
}

const none = (reason, run = null) => ({ action: 'none', reason, run, task: null, prompt: null });

function decideRun(run, now) {
  const auto = run.state.autonomy;
  if (fs.existsSync(path.join(run.dir, 'STOP'))) return none('stop-file', run);
  if (fs.existsSync(path.join(run.dir, 'HOLD'))) return none('hold', run);

  const expires = Date.parse(auto.expires || run.state.scadenza || '');
  if (Number.isFinite(expires) && now > expires) return disarm(run, 'expired');

  const tasks = Array.isArray(run.queue) ? run.queue : [];
  const pending = tasks.filter((t) => t && (t.stato === 'pending' || t.stato === 'running'));
  if (!pending.length) return disarm(run, 'queue-done');
  if ((auto.round || 0) >= (auto.max_rounds || 96)) return disarm(run, 'max-rounds');

  const cooldown = auto.cooldown_ms || 15000;
  if (now - (auto.last_prompt_at || 0) < cooldown) return none('cooldown', run);

  const hash = crypto
    .createHash('sha1')
    .update(tasks.map((t) => `${t.id}|${t.stato}|${t.tentativi || 0}`).join('\n'))
    .digest('hex');
  const unchanged = auto.last_hash === hash ? (auto.unchanged || 0) + 1 : 0;
  if (unchanged >= 2) {
    run.state.autonomy = { ...auto, last_hash: hash, unchanged };
    writeJson(run.statePath, run.state);
    return disarm(run, 'no-progress');
  }

  const task = pending[0];
  run.state.autonomy = {
    ...auto,
    round: (auto.round || 0) + 1,
    unchanged,
    last_hash: hash,
    last_prompt_at: now,
  };
  writeJson(run.statePath, run.state);
  return { action: 'continue', reason: 'pending', run, task, prompt: buildPrompt(run, task) };
}

function decideSession(store, sessionID, s, directory, now) {
  const dir = directory || s.directory;
  if (!dir) return none('no-directory');
  if (fs.existsSync(path.join(dir, '.mind', 'STOP'))) return disarmSession(store, sessionID, 'stop-file');
  if (fs.existsSync(path.join(dir, '.mind', 'HOLD'))) return disarmSession(store, sessionID, 'hold');

  const expires = Date.parse(s.expires || '');
  if (Number.isFinite(expires) && now > expires) return disarmSession(store, sessionID, 'expired');

  if (isDone(safeRead(path.join(dir, '.mind', 'duo-handoff.md')))) return disarmSession(store, sessionID, 'done');
  if ((s.rounds || 0) >= (s.max_rounds || 96)) return disarmSession(store, sessionID, 'max-rounds');

  const cooldown = s.cooldown_ms || 5000;
  if (now - (s.last_prompt_at || 0) < cooldown) return none('cooldown');

  const hash = progressHash(dir);
  const unchanged = s.last_hash === hash ? (s.unchanged || 0) + 1 : 0;
  if (unchanged >= 2) return disarmSession(store, sessionID, 'no-progress');

  s.rounds = (s.rounds || 0) + 1;
  s.unchanged = unchanged;
  s.last_hash = hash;
  s.last_prompt_at = now;
  s.directory = dir;
  writeSessions(store);
  return { action: 'continue', reason: 'session', run: null, task: null, prompt: buildSessionPrompt(s, dir) };
}

// decide: run classico prima, sessione DUO poi. Un run legato a un'altra
// sessione non viene toccato, per non duplicare il lavoro.
export function decide({ directory, sessionID = null, now = Date.now(), sessions = null }) {
  const store = sessions || readSessions();
  const armed = findRuns(directory).filter((r) => r.state.autonomy && r.state.autonomy.active === true);
  for (const r of armed) {
    const bound = r.state.autonomy.session || r.state.sessione_attiva;
    if (sessionID && bound && bound !== sessionID) continue;
    return decideRun(r, now);
  }
  const s = sessionID ? store[sessionID] : null;
  if (!s || s.active !== true) return none('not-armed');
  return decideSession(store, sessionID, s, directory || s.directory, now);
}

export function status(directory, sessionID = null) {
  const run = findRun(directory);
  const store = readSessions();
  const session = sessionID ? store[sessionID] || null : null;
  const tasks = run && Array.isArray(run.queue) ? run.queue : [];
  return {
    run: run ? run.id : null,
    armed: !!(run && run.state.autonomy && run.state.autonomy.active),
    session: sessionID || (run && run.state.autonomy && run.state.autonomy.session) || null,
    session_armed: !!(session && session.active),
    session_hours: session ? session.hours : null,
    session_expires: session ? session.expires : null,
    stopped_reason: session ? session.stopped_reason || null : run && run.state.autonomy ? run.state.autonomy.stopped_reason || null : null,
    round: session ? session.rounds || 0 : run && run.state.autonomy ? run.state.autonomy.round || 0 : 0,
    pending: tasks.filter((t) => t && t.stato === 'pending').length,
    running: tasks.filter((t) => t && t.stato === 'running').length,
    done: tasks.filter((t) => t && t.stato === 'done').length,
    blocked: tasks.filter((t) => t && t.stato === 'blocked').length,
  };
}
