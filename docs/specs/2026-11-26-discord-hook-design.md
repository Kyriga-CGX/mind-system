# Design: hook annunci Discord (git + sessione)

Data: 2026-11-26. Stato: approvato, da pianificare.

## 1. Obiettivo
Push di un tag `announce/<flusso>/<versione>` = richiesta di annuncio che si
esegue da sola con le regole della skill (formato per-flusso, solo tag ruolo,
CTA supporto, stile discorsivo, auto-post). Niente cloud, niente duplicati.

## 2. Componenti
- `scripts/git-hook-pre-push.mjs` + `scripts/install-hooks.mjs`: il secondo
  installa il primo come `.git/hooks/pre-push` nei repo indicati.
  (Gli hook git non si versionano: si versiona il sorgente + installer.)
- Coda globale `~/.config/opencode/mind/discord-pending/<flusso>-<versione>.json`
  (tag, flusso, versione, data, repo, autore) + `done/` per gli evasi.
  Globale perche il tag puo nascere in un repo e la sessione vivere in un altro.
- Plugin `discord-pending-global.js` in `~/.config/opencode/plugins/` (pattern
  `p011-tickets-global.js`: prompt-hook, best-effort, mai bloccare, log su file).
  Se la coda non e vuota lo segnala in sessione; l`agente esegue con le skill
  e sposta la richiesta in `done/`.

## 3. Formato tag e validazione (hook git, zero rete)
- Tag: `announce/<flusso>/<versione>`, versione `X.Y.Z[-suffisso]`
  (es. `announce/game-design/v0.0.1-2`; la `v` del tag diventa `V` nel messaggio).
- Controlli: formato tag ok; nel repo esiste sezione CHANGELOG per la versione
  oppure `announces/<flusso>-<versione>.md`; `.env` con i nomi webhook presente
  (valori mai letti, mai stampati).
- Ko -> push bloccato (exit 1) con messaggio su cosa manca. Ok -> scrive la
  coda e lascia passare. Mai rete, mai post parziali dal hook.

## 4. Esecuzione (sessione, con le skill)
- L`agente legge la coda, salta i tag gia in `done/`, esegue il flusso announce
  (file d`autore se presente, altrimenti builder; conversione @orchestrazione,
  rifiuto altri @, CTA supporto, auto-post) e sposta in `done/`.
- Ledger + memoria aggiornati. Un tag = un annuncio, mai duplicati.

## 5. Incertezza dichiarata
- Come il plugin inietta l`avviso nel prompt si verifica sui docs dei plugin
  opencode in implementazione. Fallback garantito: controllo coda nel giro di
  apertura sessione (si aggiunge a `sessions/`).

## 6. Testing
- Hook: repo di prova con push finto (tag valido -> coda scritta, push libero;
  tag invalido -> push bloccato con motivo). Mai rete nei test.
- Plugin: dir pending finta -> segnalazione presente; coda vuota -> silenzio.
- Suite esistente `scripts/discord-announce.test.mjs` resta verde (19+ test).
