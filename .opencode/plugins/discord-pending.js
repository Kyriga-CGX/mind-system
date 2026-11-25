import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync } from "node:fs";
import path from "node:path";

// ---------------------------------------------------------------------------
// discord-pending - plugin OpenCode: segnala in sessione la coda announce.
//
// Meccanismo di iniezione (verificato, ramo primario):
// i docs ufficiali dei plugin opencode (https://opencode.ai/docs/build/plugins/server/
// -> "Hooks" -> "Sessions" -> "Prompt admission") dicono che il prompt-hook
// riceve "an owned, mutable draft": `event.prompt.text`, `event.prompt.files`,
// `event.metadata`, `event.delivery` sono mutabili e "Edits become the
// canonical persisted user input". Quindi il loader OFFRE iniezione: il plugin
// antepone l avviso a `event.prompt.text` ed entra nel contesto della sessione.
// Backstop (ramo secondario, sempre eseguito quando c e pending): riga su
// `<coda>/plugin.log` con rotazione a 1MB (pattern di
// p011-tickets-global.js) + checklist di apertura sessione. Entrambi i rami
// sono coperti da .opencode/plugins/discord-pending.test.mjs (test 3 e 5).
//
// Best-effort: mai lanciare verso OpenCode, coda vuota o JSON malformato ->
// silenzio. Mai segreti: qui transitano solo nomi `flusso versione`.
// ---------------------------------------------------------------------------

export const DEFAULT_QUEUE_DIR = "C:/Users/Kyrig/.config/opencode/mind/discord-pending/";

export function resolveQueueDir() {
  const env = process.env.DISCORD_QUEUE_DIR;
  if (typeof env === "string" && env.trim()) return env;
  return DEFAULT_QUEUE_DIR;
}

// Pura: ritorna ["<flusso> <versione>", ...] per ogni JSON valido in dir/
// non gia presente (stesso nome file) in dir/done/. JSON malformati o senza
// campi flusso/versione stringa -> ignorati in silenzio. Mai lancia.
export function pendingNotices(dir = resolveQueueDir()) {
  try {
    const base = String(dir || "");
    let names;
    try {
      names = readdirSync(base);
    } catch {
      return [];
    }
    const doneDir = path.join(base, "done");
    const out = [];
    for (const name of names.sort()) {
      if (!name.endsWith(".json")) continue;
      const full = path.join(base, name);
      let st;
      try {
        st = statSync(full);
      } catch {
        continue;
      }
      if (!st.isFile()) continue;
      if (existsSync(path.join(doneDir, name))) continue; // gia gestita
      let raw;
      try {
        raw = readFileSync(full, "utf8");
      } catch {
        continue;
      }
      let data;
      try {
        data = JSON.parse(raw);
      } catch {
        continue; // malformato: silenzio
      }
      const flusso = data && data.flusso;
      const versione = data && data.versione;
      if (typeof flusso !== "string" || !flusso) continue;
      if (typeof versione !== "string" || !versione) continue;
      out.push(flusso + " " + versione);
    }
    return out;
  } catch {
    return [];
  }
}

export function buildNotice(notices) {
  const lines = notices.map((n) => "- " + n);
  return (
    "[discord-pending] Coda announce in attesa (" + notices.length + "):\n" +
    lines.join("\n") +
    "\nIstruzione: esegui il flusso announce per ciascuna voce (skill announce Discord) prima di proseguire con altro lavoro."
  );
}

function logLine(message, dir) {
  try {
    const base = String(dir || resolveQueueDir());
    try {
      mkdirSync(base, { recursive: true });
    } catch {
      // best-effort
    }
    const file = path.join(base, "plugin.log");
    if (existsSync(file) && statSync(file).size > 1024 * 1024) renameSync(file, file + ".1");
    appendFileSync(file, new Date().toISOString() + "  " + message + "\n", "utf8");
  } catch {
    // il log non deve mai rompere il flusso
  }
}

export default {
  id: "discord-pending",
  async setup(ctx) {
    try {
      await ctx.session.hook("prompt", (event) => {
        try {
          const dir = resolveQueueDir();
          const notices = pendingNotices(dir);
          if (!notices.length) return; // coda vuota -> silenzio
          const notice = buildNotice(notices);
          logLine("pending: " + notices.join(", "), dir); // backstop audit
          if (event && event.prompt && typeof event.prompt.text === "string") {
            event.prompt.text = notice + "\n\n" + event.prompt.text; // iniezione
          }
        } catch {
          // best-effort: mai bloccare l ammissione del prompt
        }
      });
    } catch {
      // ctx senza session.hook (stub parziale): il plugin resta inerte
    }
  },
};
