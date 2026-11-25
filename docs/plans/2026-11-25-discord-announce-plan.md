# Piano: discord-announce

Goal: uno script che prepara annuncio creativo + patch-note chiara da
VERSION + CHANGELOG.md + git log, li mostra in dry-run e li posta ai due
webhook Discord solo con --post dopo ok esplicito di Kyriga.

Architecture: un solo script stdlib, nessun server, nessuna dipendenza npm.
I test usano un mock HTTP locale (node:http su 127.0.0.1, porta effimera):
mai rete reale nei test, mai URL veri nel repo.

Tech Stack: Node 24 stdlib (fetch, node:test, node:assert, node:http, node:fs).

Global Constraints:
- I valori webhook non stanno mai in repo, chat, log, memoria o test.
  Solo nomi: DISCORD_WEBHOOK_ANNOUNCE, DISCORD_WEBHOOK_PATCHNOTES da `.env`.
- Default sempre --dry-run (nessuna rete). --post richiede entrambe le env.
- Exit codes: 0 ok, 2 errore config (env/VERSION/CHANGELOG/arg), 1 errore HTTP.
- Su errore HTTP stampa solo lo status, mai corpo o URL.

For agentic workers: use mind-implementation (multi-subagent parallelo; default modificabile al gate di handoff: lutente puo chiedere agente singolo)

## File structure

- Create: scripts/discord-announce.mjs
- Create: scripts/discord-announce.test.mjs
- Create (se mancano, li crea lo script al primo --version): VERSION, CHANGELOG.md
- Modify: .gitignore (aggiungere riga `.env`)
- Runtime non committato: .mind/discord/last-tone.txt

## Task 1: core dry-run (parse, VERSION/CHANGELOG, 2 builder, toni)

### Files
- Create: scripts/discord-announce.mjs
- Create: scripts/discord-announce.test.mjs

### Interfaces
- Consumes: argv `--version X.Y.Z --project Nome --dry-run --tone N(opz)`;
  file VERSION (una riga semver); CHANGELOG.md (sezione `## [X.Y.Z] - data`).
- Produces (stdout, exit 0): JSON `{ announce: { content }, patchnote: { content } }`.
  Annuncio: contiene progetto + versione, tono fra 6, diverso dal precedente
  (letto/scritto in .mind/discord/last-tone.txt). Patch-note: contiene le sezioni
  `Cosa e cambiato / Cosa puoi farci / Come provarlo`, max 1800 caratteri.
  Errori config -> stderr + exit 2. Con --dry-run nessuna chiamata di rete.

### Steps
- [ ] Scrivi test che fallisce: scripts/discord-announce.test.mjs (node:test +
  node:assert) con 4 casi: (1) VERSION mancante -> exit 2;
  (2) dry-run ok, announce.content contiene versione e nome progetto;
  (3) patchnote.content contiene le 3 sezioni e menziona 1 voce CHANGELOG;
  (4) due dry-run consecutivi usano toni diversi (ledger).
  Comando: `node --test scripts/discord-announce.test.mjs` -> fallisce
  (script ancora assente).
- [ ] Esegui e verifica il fallimento: incolla output del runner.
- [ ] Implementa in scripts/discord-announce.mjs: parse argv manuale;
  validazione semver `/^\d+\.\d+\.\d+$/`; lettura VERSION (se manca e --version
  dato, lo crea); lettura sezione CHANGELOG (se manca, errore che dice cosa
  aggiungere); 6 toni a rotazione con ledger last-tone.txt (se --tone dato,
  usa quello e aggiorna il ledger); builder annuncio; builder patch-note
  (contesto: voci CHANGELOG + `git log <ultimo-tag>..HEAD --oneline`, max 20
  righe, hash mai inclusi nel testo); --dry-run stampa JSON e non tocca rete.
- [ ] Esegui e verifica il passaggio: `node --test
  scripts/discord-announce.test.mjs` tutto verde + `node
  scripts/discord-announce.mjs --version 0.0.0-test --project Domande --dry-run`
  stampa JSON valido (verifica con `node -e` JSON.parse).
- [ ] Commit (solo script + test, niente VERSION di prova committata).

## Task 2: post reale via env + .gitignore (mock nei test)

### Files
- Modify: scripts/discord-announce.mjs (aggiunge --post)
- Modify: scripts/discord-announce.test.mjs (aggiunge 3 casi mock)
- Modify: .gitignore (aggiungere `.env`)

### Interfaces
- Consumes: env DISCORD_WEBHOOK_ANNOUNCE + DISCORD_WEBHOOK_PATCHNOTES;
  flag --post (richiede entrambe le env, altrimenti exit 2 prima di rete).
- Produces: POST `{"content": ...}` ai due URL; exit 0 se entrambi 2xx,
  exit 1 con `Discord post fallito: HTTP <status>` (solo status, mai URL/corpo).
  --dry-run resta senza rete anche con env impostate.

### Steps
- [ ] Scrivi test che falliscono: nel test, avvia mock node:http su
  127.0.0.1:0 che risponde 204 e registra i corpi; 3 casi: (1) --post con env
  puntate al mock -> entrambi i POST ricevuti con content non vuoto e diverso
  fra loro; (2) env mancante -> exit 2 e zero richieste al mock;
  (3) mock che risponde 400 su un canale -> exit 1. Comando: `node --test
  scripts/discord-announce.test.mjs` -> i 3 nuovi casi falliscono
  (--post non implementato).
- [ ] Esegui e verifica il fallimento: incolla output del runner.
- [ ] Implementa: con --post, leggi le due env (mancante -> stderr quale nome
  manca + exit 2, nessuna rete); fetch POST JSON ai due URL in sequenza
  (announce poi patchnote); se un POST non e 2xx -> exit 1 con solo status.
  Aggiungi riga `.env` a .gitignore. Mai loggare valori env o URL.
- [ ] Esegui e verifica il passaggio: `node --test
  scripts/discord-announce.test.mjs` tutto verde (7/7); prova manuale
  `node scripts/discord-announce.mjs --version 0.0.0-test --dry-run` con mock
  spento e senza env -> exit 0 senza rete.
- [ ] Commit (verificare con `git status --short` e `git diff --cached --stat`
  che nessun URL o `.env` finisca nel commit).

## Task 3: tag ruolo @orchestrazione (entrambi i messaggi)

- Modify: scripts/discord-announce.mjs (prefisso `<@&ID>` + allowed_mentions roles nel POST; id da DISCORD_ROLE_ID con fallback `1575272897583386755`), scripts/discord-announce.test.mjs (2 casi: tag in testa + unico @; allowed_mentions nel body).
- Doc: spec sezione 6. Verifica: suite 9/9.

## Task 5: formato per-flusso (V maiuscola, suffissi, tono flusso) + policy auto-post dal 2026-11-25

## Task 6: voci con Impatto/Prova + maiuscola auto (sezioni davvero informative, fallback se assenti)

## Task 7: post da file d'autore (conversione @orchestrazione, rifiuto altri @)

## Task 8: CTA supporto email+form, scudo @ compatibile con email
