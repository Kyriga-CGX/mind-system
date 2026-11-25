# Piano: hook annunci Discord

Goal: push di un tag `announce/<flusso>/<versione>` validato in locale e accodato;
la sessione lo esegue con le skill. Zero rete fuori dai post, zero segreti maneggiati.

Architecture: hook git pre-push (valida + accoda + blocca se invalido) e plugin
opencode prompt-hook (segnala la coda in sessione). Contratto condiviso: JSON
`{tag, flusso, versione, data, repo}` in coda globale.

Tech Stack: Node 24 stdlib (entrambi i file), git CLI nei test e2e.

Global Constraints:
- Mai rete dal hook git. Mai valori di segreti letti o stampati (solo nomi chiavi).
- Tag trigger: `announce/<flusso>/<versione>`, flusso `[a-z0-9-]+`, versione come script (`/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/`, `v`/`V` tollerate nel tag).
- Coda default: `C:/Users/Kyrig/.config/opencode/mind/discord-pending/` (+ `done/`), override via env `DISCORD_QUEUE_DIR` (i test usano temp).
- Idempotenza: tag gia in pending/ o done/ -> exit 0 senza duplicati.

For agentic workers: use mind-implementation (multi-subagent parallelo; default modificabile al gate di handoff: lutente puo chiedere agente singolo)

## File structure

- Create: scripts/git-hook-pre-push.mjs (hook eseguibile, shebang node)
- Create: scripts/install-hooks.mjs (installa il hook in .git/hooks/pre-push, default cwd, flag --repo DIR)
- Create: scripts/git-hook-pre-push.test.mjs (unit parse/valida + e2e push verso bare locale)
- Create: .opencode/plugins/discord-pending.js (plugin prompt-hook) -- se Domande non ha .opencode/, crearlo
- Create: .opencode/plugins/discord-pending.test.mjs (unit su ctx stub: coda piena/vuota/malformata)
- Runtime (non committati): discord-pending/*.json, discord-pending/done/*.json

## Task 1: hook git pre-push + installer

### Files
- Create: scripts/git-hook-pre-push.mjs
- Create: scripts/install-hooks.mjs
- Test: scripts/git-hook-pre-push.test.mjs

### Interfaces
- Consumes: stdin pre-push `<localSHA> <remoteSHA> <localRef> <remoteRef>` per riga; repo root da `git rev-parse --show-toplevel`; env `DISCORD_QUEUE_DIR` opzionale.
- Produces: exit 0 + file coda (tag valido e nuovo); exit 0 silenzioso (ref non announce o tag gia gestito); exit 1 + motivo su stderr (tag malformato, CHANGELOG/announces mancante, .env senza nomi webhook).

### Steps
- [ ] Scrivi test che fallisce: `scripts/git-hook-pre-push.test.mjs` (node:test): (1) parse righe stdin: solo `refs/tags/announce/<f>/<v>` selezionati; (2) validazione: tag `announce/x/up` rifiutato, `announce/game-design/v0.0.1-2` ok; (3) e2e: repo temp + bare locale, installa hook, `git push origin refs/tags/announce/demo/v0.0.9` -> exit 0 + JSON in coda temp; (4) re-push stesso tag -> exit 0 senza duplicati; (5) push branch normale -> exit 0, coda vuota; (6) tag senza CHANGELOG ne announces -> exit 1. Comando: `node --test scripts/git-hook-pre-push.test.mjs` -> fallisce (file assenti).
- [ ] Esegui e verifica il fallimento: incolla output.
- [ ] Implementa: parse stdin, filtro tag, validazione (formato, CHANGELOG sezione o `announces/<flusso>-<versione>.md`, nomi chiavi in `.env`), scrittura coda idempotente, installer con shebang + chmod posix dove serve.
- [ ] Esegui e verifica: suite verde + `node scripts/install-hooks.mjs --repo <tmp>` installa file identico.
- [ ] Commit (solo i 3 file, niente coda).

## Task 2: plugin opencode discord-pending

### Files
- Create: .opencode/plugins/discord-pending.js
- Test: .opencode/plugins/discord-pending.test.mjs

### Interfaces
- Consumes: `DISCORD_QUEUE_DIR` (stesso default del Task 1); ctx stub `{session:{hook(name,fn)}, event:{subscribe(){}}}` nei test, ctx reale in opencode.
- Produces: su hook "prompt", se pending/ ha richieste non in done/: avviso testuale con elenco `flusso versione` + istruzione di eseguire il flusso announce; coda vuota o JSON malformato -> silenzio, mai throw.

### Steps
- [ ] Scrivi test che fallisce: fixture pending/ con 1 JSON valido + 1 malformato: (1) `pendingNotices(dir)` ritorna 1 voce `game-design v0.0.1-2`; (2) dir vuota -> []; (3) handler prompt-hook con ctx stub chiama il surfacing senza lanciare; (4) JSON malformato ignorato. Comando: `node --test .opencode/plugins/discord-pending.test.mjs` -> fallisce.
- [ ] Esegui e verifica il fallimento: incolla output.
- [ ] Implementa: export `pendingNotices(dir)` pura + `setup(ctx)` pattern p011 (prompt-hook, best-effort try/catch, log su `discord-pending/plugin.log` con rotazione 1MB). Meccanismo di iniezione avviso: verifica sui docs dei plugin opencode in implementazione con evidenza citata; se il loader non offre iniezione, avviso su log + checklist apertura sessione (documentata in spec) come backstop coperto da test (3).
- [ ] Esegui e verifica: suite verde.
- [ ] Commit.
