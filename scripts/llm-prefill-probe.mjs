// Sonda del prefill e della cache di prompt di llama-server.
// Misura: quanto prompt viene riprocessato a ogni richiesta (cache_n) e a che
// velocita' (prompt_per_second). Serve a dire se un harness "rallenta" perche'
// ri-prefilla tutto il contesto o perche' la decode e' lenta.
//
// Uso:
//   node scripts/llm-prefill-probe.mjs --url http://127.0.0.1:8099 --tokens 48000
//
// Non scarica nulla e non modifica il server: fa quattro POST /completion.

const DEFAULT_URL = "http://127.0.0.1:8099";

const argv = process.argv.slice(2);
function flag(name, fallback) {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback;
}

const URL_BASE = flag("url", DEFAULT_URL);
const TARGET_TOKENS = Number(flag("tokens", "48000"));
const PREDICT = Number(flag("predict", "64"));

// Testo di riempimento deterministico: frasi italiane, nessun simbolo raro.
const SENTENCES = [
  "Il motore di inferenza alloca il contesto una volta e poi riusa il prefisso comune.",
  "Ogni turno di conversazione aggiunge token in coda e lascia intatta la testa del prompt.",
  "Se la testa cambia, la cache non trova nulla da riusare e riparte da zero.",
  "La velocita' di decodifica resta la stessa, cambia solo il tempo prima del primo token.",
  "Un harness che inietta un timestamp in apertura rompe la cache a ogni richiesta.",
  "La misura che conta e' quanti token di prompt vengono rielaborati, non quanti se ne inviano.",
  "Con un contesto lungo il costo del prefill cresce in modo lineare.",
  "La scheda video tiene i pesi, mentre la cache del contesto occupa memoria a parte.",
  "Un modello a esperti attiva solo una frazione dei parametri per ogni token.",
  "Il collo di bottiglia si sposta dalla banda della memoria al processamento del prompt.",
];

function buildBody(approxTokens) {
  const targetChars = Math.round(approxTokens * 3.6);
  const out = [];
  let n = 0;
  let chars = 0;
  while (chars < targetChars) {
    const s = `${n % 97}. ${SENTENCES[n % SENTENCES.length]}`;
    out.push(s);
    chars += s.length + 1;
    n += 1;
  }
  return out.join(" ");
}

const body = buildBody(TARGET_TOKENS);
const suffix = buildBody(600);
const nonce = `sessione-${Date.now()}`;

async function complete(prompt, label) {
  const t0 = Date.now();
  const res = await fetch(`${URL_BASE}/completion`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      prompt,
      n_predict: PREDICT,
      temperature: 0,
      top_k: 1,
      cache_prompt: true,
      stream: false,
    }),
  });
  const wall = Date.now() - t0;
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`${label}: HTTP ${res.status} ${text.slice(0, 300)}`);
  }
  const j = await res.json();
  const t = j.timings ?? {};
  return {
    label,
    sent_tokens_est: Math.round(prompt.length / 3.6),
    prompt_n: t.prompt_n ?? null,
    cache_n: t.cache_n ?? null,
    prompt_ms: t.prompt_ms ?? null,
    prompt_per_s: t.prompt_per_second ? Number(t.prompt_per_second.toFixed(1)) : null,
    predicted_n: t.predicted_n ?? null,
    predicted_per_s: t.predicted_per_second ? Number(t.predicted_per_second.toFixed(1)) : null,
    wall_s: Number((wall / 1000).toFixed(2)),
  };
}

const runs = [];

console.log(`server: ${URL_BASE}  contesto richiesto: ~${TARGET_TOKENS} token  (${body.length} caratteri)`);

try {
  runs.push(await complete(body, "1 freddo"));
  runs.push(await complete(body, "2 identico"));
  runs.push(await complete(body + " " + suffix, "3 esteso in coda"));
  runs.push(await complete(`${nonce}\n${body}`, "4 testa cambiata"));
} catch (err) {
  console.error(`ERRORE: ${err.message}`);
  process.exit(1);
}

const pad = (v, n) => String(v ?? "-").padStart(n);
console.log("");
console.log(`${"scenario".padEnd(20)} ${"prompt_n".padStart(9)} ${"cache_n".padStart(8)} ${"prompt_ms".padStart(10)} ${"p/s".padStart(7)} ${"gen p/s".padStart(8)} ${"wall s".padStart(7)}`);
for (const r of runs) {
  console.log(`${r.label.padEnd(20)} ${pad(r.prompt_n, 9)} ${pad(r.cache_n, 8)} ${pad(r.prompt_ms, 10)} ${pad(r.prompt_per_s, 7)} ${pad(r.predicted_per_s, 8)} ${pad(r.wall_s, 7)}`);
}

const warm = runs[1];
const drifted = runs[3];
console.log("");
if (warm.cache_n !== null && warm.cache_n > warm.prompt_n * 0.9) {
  console.log(`CACHE: il prefisso viene riusato (${warm.cache_n}/${warm.prompt_n} token). Un harness lento non e' colpa della cache.`);
} else {
  console.log(`CACHE: il prefisso NON viene riusato (${warm.cache_n ?? "?"} su ${warm.prompt_n} token): ogni turno ripaga il prefill.`);
}
if (drifted.prompt_n !== null) {
  console.log(`TESTA CHE CAMBIA: ${drifted.cache_n ?? "?"} token riusati su ${drifted.prompt_n}; ${drifted.wall_s}s prima del primo token.`);
}
