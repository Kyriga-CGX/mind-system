// Misura il costo reale di una sessione DUO leggendo il database di opencode.
// Serve a verificare il budget: passi per turno, richieste totali, dispatch paralleli.
// Uso: node tools/duo-budget.mjs [--session <id>] [--sessions N] [--max-steps 12]
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';

const args = process.argv.slice(2);
const argOf = (name, def) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};
const DB = path.join(process.env.USERPROFILE || process.env.HOME, '.local', 'share', 'opencode', 'opencode.db');
const MAX_STEPS = Number(argOf('--max-steps', 12));
const MAX_REQUESTS = Number(argOf('--max-requests', 300));
const ONLY = argOf('--session', null);
const COUNT = Number(argOf('--sessions', 5));

const db = new DatabaseSync(DB, { readOnly: true });
const sessions = ONLY
  ? db.prepare(`select id, title, tokens_input, tokens_output, tokens_cache_read from session_v2 where id = ?`).all(ONLY)
  : db.prepare(`select id, title, tokens_input, tokens_output, tokens_cache_read from session_v2
      where agent = 'duo' order by time_updated desc limit ?`).all(COUNT);

if (!sessions.length) {
  console.log('nessuna sessione duo trovata');
  process.exit(2);
}

const msgs = db.prepare(`select seq, type from session_message where session_id = ? order by seq asc`);
const dispatches = db.prepare(`select time_created, data from session_part where session_id = ? and type = 'tool'
  and (data like '%"name":"task"%' or data like '%"name":"subagent"%') order by time_created asc`);

let failed = 0;
for (const s of sessions) {
  const rows = msgs.all(s.id);
  const turns = [];
  let current = null;
  for (const r of rows) {
    if (r.type === 'user') {
      current = { steps: 0 };
      turns.push(current);
    } else if (r.type === 'assistant' && current) {
      current.steps++;
    }
  }
  const steps = turns.map((t) => t.steps);
  const max = steps.length ? Math.max(...steps) : 0;
  const avg = steps.length ? Math.round(steps.reduce((a, b) => a + b, 0) / steps.length) : 0;
  const requests = steps.reduce((a, b) => a + b, 0);

  const d = dispatches.all(s.id).map((x) => x.time_created).sort((a, b) => a - b);
  // sotto i 10 s sono dispatch ravvicinati: con una sola slot si accodano e ripagano il prefill
  const parallel = d.slice(1).filter((t, i) => t - d[i] < 10000).length;

  const over = max > MAX_STEPS || requests > MAX_REQUESTS;
  if (over) failed++;
  console.log(`${s.id} | ${(s.title || '').slice(0, 50)}`);
  console.log(`  turni ${turns.length} | richieste ${requests} | input ${(s.tokens_input / 1e6).toFixed(1)}M | cache read ${(s.tokens_cache_read / 1e6).toFixed(0)}M`);
  console.log(`  passi per turno: max ${max} | media ${avg}`);
  console.log(`  dispatch ${d.length} | paralleli ${parallel}`);
  console.log(`  esito: ${over ? 'SOPRA il budget' : 'dentro il budget'}`);
}

process.exit(failed ? 1 : 0);
