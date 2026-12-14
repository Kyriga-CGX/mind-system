// mind-autorun — driver di autonomia per OpenCode V2.
//
// Un turno finisce sempre: per step limit o perche' il modello si ferma. "N ore"
// senza un driver esterno non esiste. Questo plugin tiene il loop:
//
//  - dal prompt: "lavora 6 ore", "tutta la notte", "non fermarti" armano la
//    sessione per la durata letta dal testo (tetto 24h) e appendono il contratto
//    di continuita' al prompt (.mind/duo-handoff.md + DONE);
//  - dopo ogni turno: `session.wait`, poi `session.synthetic` con il prossimo
//    passo. Synthetic non riattraversa il prompt hook, quindi il loop non si
//    ri-arma da solo;
//  - guardiani: scadenza, DONE, STOP/HOLD, 2 giri senza progresso
//    (hash di handoff+ledger+git status), max round, prompt umano che riprende
//    il controllo;
//  - modalita' run (.mind/run/<id>): resta per mind-runner, invariata.
//
// Per provarlo senza consumare token: MIND_AUTORUN_DRY=1 (logga e non invia).

import fs from 'node:fs';
import path from 'node:path';
import {
  decide,
  armSession,
  disarmSession,
  readSessions,
  writeSessions,
  looksAutonomous,
  parseDuration,
  buildContract,
  autoArmEligible,
  hashText,
  acquireLock,
  refreshLock,
  releaseLock,
  autorunDir,
} from './autorun/core.mjs';

const logFile = () => path.join(autorunDir(), 'autorun.log');
const DRY = process.env.MIND_AUTORUN_DRY === '1';

const log = (msg) => {
  try {
    fs.mkdirSync(path.dirname(logFile()), { recursive: true });
    fs.appendFileSync(logFile(), `${new Date().toISOString()} ${msg}\n`);
  } catch {
    /* best-effort */
  }
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const TERMINAL = new Set([
  'done',
  'no-progress',
  'expired',
  'max-rounds',
  'stop-file',
  'hold',
  'queue-done',
  'user-took-over',
  'no-session',
]);

const sidOf = (event) => {
  if (!event) return null;
  if (event.sessionID) return event.sessionID;
  if (event.properties && event.properties.sessionID) return event.properties.sessionID;
  if (event.data && event.data.sessionID) return event.data.sessionID;
  return null;
};

export default {
  id: 'mind-autorun',
  async setup(ctx) {
    const here = (ctx.location && ctx.location.directory) || null;
    const instance = `${process.pid}-${Math.random().toString(36).slice(2, 8)}`;
    const loops = new Map();
    const watched = new Set();
    const stable = new Map();
    log(`loaded in ${ctx.app.version} location=${here || 'n/a'} dry=${DRY}`);

    const sessionInfo = async (sessionID) => {
      try {
        return await ctx.session.get({ sessionID });
      } catch {
        return null;
      }
    };

    const send = async (sessionID, text) => {
      if (DRY) return;
      if (typeof ctx.session.synthetic === 'function') {
        await ctx.session.synthetic({ sessionID, text });
        return;
      }
      await ctx.session.prompt({ sessionID, text });
    };

    // session.wait esiste nella V2; il fallback guarda `time.updated` perche'
    // Session non espone piu' busy/idle: il vecchio isBusy() era sempre falso.
    const waitIdle = async (sessionID) => {
      if (typeof ctx.session.wait === 'function') {
        try {
          await ctx.session.wait({ sessionID });
          return;
        } catch {
          /* fallback sotto */
        }
      }
      let last = -1;
      let stable = 0;
      for (let i = 0; i < 600; i++) {
        const info = await sessionInfo(sessionID);
        if (!info) return;
        const updated = (info.time && info.time.updated) || 0;
        if (updated === last) stable++;
        else {
          stable = 0;
          last = updated;
        }
        if (stable >= 2) return;
        await sleep(3000);
      }
    };

    // Dopo l'invio il turno non e' ancora partito: senza questa attesa
    // session.wait tornerebbe subito (sessione ancora idle) e il driver
    // accoderebbe un secondo prompt sopra il primo.
    const waitStarted = async (sessionID, before) => {
      for (let i = 0; i < 40; i++) {
        const info = await sessionInfo(sessionID);
        const updated = (info && info.time && info.time.updated) || 0;
        if (updated > before) return;
        await sleep(500);
      }
    };

    const runLoop = async (sessionID) => {
      if (!acquireLock(sessionID, instance)) {
        log(`lock sid=${sessionID} tenuto da un altra istanza`);
        return;
      }
      const heartbeat = setInterval(() => refreshLock(sessionID, instance), 60_000);
      if (heartbeat.unref) heartbeat.unref();
      try {
        for (let guard = 0; guard < 1000; guard++) {
          const info = await sessionInfo(sessionID);
          if (!info || info.parentID) return;
          const dir = info.directory || null;

          // Rilettura fresca prima di decidere: se un prompt umano ha disarmato
          // nel frattempo, questo giro non deve resuscitare il run.
          const store = readSessions();
          const s = store[sessionID];
          if (!s || s.active !== true) return;
          s.owner = instance;
          s.owner_at = Date.now();
          if (dir) s.directory = dir;

          const decision = decide({ directory: dir, sessionID, sessions: store });
          if (decision.action !== 'continue') {
            log(`skip sid=${sessionID} ${decision.reason}`);
            if (TERMINAL.has(decision.reason)) return;
            await sleep(3000);
            continue;
          }
          log(`fire sid=${sessionID} giro=${s.rounds}/${s.max_rounds} ${decision.reason}`);
          const info0 = await sessionInfo(sessionID);
          const updatedBefore = (info0 && info0.time && info0.time.updated) || 0;
          try {
            await send(sessionID, decision.prompt);
          } catch (err) {
            log(`errore send ${sessionID}: ${err && err.message ? err.message : String(err)}`);
            await sleep(10_000);
            continue;
          }
          await waitStarted(sessionID, updatedBefore);
          await waitIdle(sessionID);
        }
        log(`stop sid=${sessionID} guard-1000`);
      } finally {
        clearInterval(heartbeat);
        releaseLock(sessionID, instance);
      }
    };

    const startLoop = (sessionID) => {
      if (!sessionID || loops.has(sessionID)) return;
      const p = runLoop(sessionID)
        .catch((err) => log(`errore loop ${sessionID}: ${err && err.message ? err.message : String(err)}`))
        .finally(() => loops.delete(sessionID));
      loops.set(sessionID, p);
    };

    // Auto-continuazione: un handoff con PROSSIMO: scritto da poco dice che il
    // lavoro non e' finito, anche senza "lavora N ore". Finestra 2h, poi STOP.
    const maybeAutoArm = async (sessionID) => {
      try {
        const store = readSessions();
        const s = store[sessionID];
        if (s && s.active === true) return false;
        const info = await sessionInfo(sessionID);
        if (!info || info.parentID) return false;
        const dir = info.directory;
        if (!dir) return false;
        const file = path.join(dir, '.mind', 'duo-handoff.md');
        let text;
        let mtime;
        try {
          text = fs.readFileSync(file, 'utf8');
          mtime = fs.statSync(file).mtimeMs;
        } catch {
          return false;
        }
        const verdict = autoArmEligible(text, mtime, Date.now(), s && s.autostart_hash);
        if (verdict !== 'ok') {
          if (verdict !== 'missing') log(`auto-skip sid=${sessionID} ${verdict}`);
          return false;
        }
        const fresh = readSessions();
        if (fresh[sessionID] && fresh[sessionID].active) return false;
        armSession(fresh, { sessionID, directory: dir, text: 'lavora 2 ore' });
        log(`auto-armato sid=${sessionID} handoff=${hashText(text).slice(0, 8)}`);
        startLoop(sessionID);
        return true;
      } catch (err) {
        log(`errore auto-arm ${sessionID}: ${err && err.message ? err.message : String(err)}`);
        return false;
      }
    };

    // Senza session.idle non sappiamo quando il turno e' finito: due poll
    // consecutivi con time.updated fermo valgono come "ferma".
    const tickIdle = async (sessionID) => {
      const info = await sessionInfo(sessionID);
      if (!info) return;
      const updated = (info.time && info.time.updated) || 0;
      const prev = stable.get(sessionID);
      if (!prev || prev.updated !== updated) {
        stable.set(sessionID, { updated, n: 0 });
        return;
      }
      const n = prev.n + 1;
      stable.set(sessionID, { updated, n });
      if (n < 2) return;
      await maybeAutoArm(sessionID);
    };

    // 1) Armatura dal prompt + takeover umano.
    try {
      await ctx.session.hook('prompt', async (event) => {
        try {
          const sessionID = sidOf(event);
          const text = (event && event.prompt && event.prompt.text) || '';
          if (!sessionID || !text) return;
          if (/^\s*DRIVER AUTONOMO/.test(text)) return; // continuazione del driver
          watched.add(sessionID);
          const store = readSessions();
          if (looksAutonomous(text)) {
            const d = parseDuration(text);
            armSession(store, { sessionID, directory: null, text });
            event.prompt.text = text + '\n\n' + buildContract(d);
            log(`armato sid=${sessionID} ore=${d.hours} fino=${d.expires}`);
            startLoop(sessionID);
            return;
          }
          if (store[sessionID] && store[sessionID].active) {
            disarmSession(store, sessionID, 'user-took-over');
            log(`stop sid=${sessionID} user-took-over`);
          }
        } catch (err) {
          log(`errore hook prompt: ${err && err.message ? err.message : String(err)}`);
        }
      });
    } catch (err) {
      log(`hook prompt non registrato: ${err && err.message ? err.message : String(err)}`);
    }

    // 2) Eventi: session.idle quando la build li consegna (non ci contiamo).
    const controller = new AbortController();
    void (async () => {
      try {
        for await (const event of ctx.event.subscribe({ signal: controller.signal })) {
          if (!event || event.type !== 'session.idle') continue;
          const sessionID = sidOf(event);
          if (!sessionID) continue;
          watched.add(sessionID);
          const store = readSessions();
          if (store[sessionID] && store[sessionID].active) startLoop(sessionID);
          else void maybeAutoArm(sessionID);
        }
      } catch (err) {
        log(`stream eventi chiuso: ${err && err.message ? err.message : String(err)}`);
      }
    })();

    // 3) Ripresa e rete di sicurezza: ogni 30s riavvia i loop armati che non
    //    stanno girando (plugin ricaricato, loop morto) e scarta gli scaduti.
    const resume = () => {
      try {
        const store = readSessions();
        for (const [sessionID, s] of Object.entries(store)) {
          watched.add(sessionID);
          if (!s || s.active !== true) continue;
          if (Date.parse(s.expires || '') < Date.now()) {
            disarmSession(store, sessionID, 'expired');
            log(`stop sid=${sessionID} expired`);
            continue;
          }
          startLoop(sessionID);
        }
        for (const sessionID of watched) {
          if (store[sessionID] && store[sessionID].active) continue;
          void tickIdle(sessionID).catch(() => {});
        }
      } catch (err) {
        log(`errore resume: ${err && err.message ? err.message : String(err)}`);
      }
    };
    resume();
    const timer = setInterval(resume, 30_000);
    if (timer.unref) timer.unref();

    return () => {
      controller.abort();
      clearInterval(timer);
    };
  },
};
