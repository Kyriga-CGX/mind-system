// latency-report.mjs - verifica della regola sulla latenza per turno.
// Uso: node latency-report.mjs [nSessioni]   (default 6)
// Legge il DB locale di opencode in sola lettura.
import { DatabaseSync } from "node:sqlite";
const DB = "C:/Users/Kyrig/.local/share/opencode/opencode.db";
const N = Number(process.argv[2] || 6);
const db = new DatabaseSync(DB, { readOnly: true });
const q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : 0; };

const sessions = db.prepare("select id, title from session_v2 where directory like '%Domande%' and time_updated > ? order by time_updated desc limit ?").all(Date.now() - 1000 * 60 * 60 * 24 * 30, N);

let turns = 0, calls = 0, repeats = 0, prefill = 0, gen = 0, mono = 0;
const rows = [];
for (const s of sessions) {
  const msgs = db.prepare("select data from session_message where session_id=? and type='assistant' order by seq asc").all(s.id);
  const seen = new Map();
  let st = 0, sc = 0, sr = 0, sp = 0, sg = 0, smono = 0;
  for (const m of msgs) {
    const d = JSON.parse(m.data); const t = d.time || {};
    if (!t.completed || !t.streamed) continue;
    st++; sp += t.streamed - t.created; sg += t.completed - t.streamed;
    const tools = (d.content || []).filter(c => c.type === "tool");
    if (tools.length === 1) smono++;
    for (const c of tools) {
      sc++;
      const inp = (c.state && c.state.input) || {};
      const key = c.name + "::" + JSON.stringify(inp);
      const n = (seen.get(key) || 0) + 1; seen.set(key, n);
      if (n > 1) sr++;
    }
  }
  turns += st; calls += sc; repeats += sr; prefill += sp; gen += sg; mono += smono;
  rows.push({ title: (s.title || "").slice(0, 36), st, sc, sr, sp, smono });
}

console.log("LATENZA - ultime " + sessions.length + " sessioni del progetto");
console.log("turni | mono-tool | tool call | ripetute | prefill mediano | gen mediano");
for (const r of rows) {
  console.log(String(r.st).padStart(5) + " | " + String(r.smono).padStart(9) + " | " + String(r.sc).padStart(9) + " | " + String(r.sr).padStart(8) + " | " + String(Math.round(r.sp / Math.max(1, r.st))).padStart(14) + "ms | " + (r.title || ""));
}
console.log("\nTOTALE turni " + turns + " | tool call " + calls + " | ripetute identiche " + repeats + " (" + Math.round(100 * repeats / Math.max(1, calls)) + "%)");
console.log("turni mono-tool " + mono + " (" + Math.round(100 * mono / Math.max(1, turns)) + "%)");
console.log("prefill mediano per turno " + Math.round(prefill / Math.max(1, turns)) + "ms | gen mediano per turno " + Math.round(gen / Math.max(1, turns)) + "ms");
console.log("\nCRITERIO DI SUCCESSO della regola: ripetute identiche < 5% delle tool call.");
