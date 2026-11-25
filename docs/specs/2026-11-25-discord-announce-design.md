# Design: annunci Discord versioni + patch-note (Domande)

Data: 2026-11-25. Stato: approvato, da pianificare.

## 1. Obiettivo
Quando una PR viene accettata e la versione viene bumpata, su frase utente
"Sto facendo l'annuncio su discord:" preparare due messaggi diversi e postarli
solo dopo ok esplicito di Kyriga:
- webhook A (announce): annuncio creativo nuova versione disponibile.
- webhook B (patchnotes): patch-note ricca, non troppo tecnica.

## 2. Non-obiettivi
- Niente bot Discord, niente lettura da Discord, niente auto-post in CI.
- Niente hosting h24. Solo on-demand da questa sessione a PC acceso.

## 3. Sorgente verita (default progetto: Domande, override con --project)
- `VERSION` in root (es. 0.3.0, semver, una riga).
- `CHANGELOG.md` in root con sezione `## [X.Y.Z] - YYYY-MM-DD`.
- Se assenti al primo giro, lo script li crea con la versione dichiarata.
- Flusso: "committa su github" -> commit+push+PR. A PR accettata -> bump
  VERSION + voce CHANGELOG -> trigger annuncio -> dry-run -> ok -> post.

## 4. Segreti (legge ferrea)
- I due URL webhook NON stanno mai in chat, repo, log, memoria o spec.
  Solo riferimenti: DISCORD_WEBHOOK_ANNOUNCE e DISCORD_WEBHOOK_PATCHNOTES.
- Lettura da `.env` locale git-ignorato, caricato dallo script in automatico (le env di processo vincono). Aggiungere `.env` a `.gitignore`.
- I valori incollati in chat il 2026-11-25 restano in opencode.db: da ruotare
  nel Developer Portal. Fino alla rotazione sono da considerarsi esposti.
- Senza env impostato lo script abortisce con errore esplicito, mai post parziale.

## 5. Componenti
- `scripts/discord-announce.mjs` (unico file, node stdlib, fetch nativa):
  args `--version X.Y.Z --dry-run/--post --tone N`. Alternativa per testi d'autore: `--announce-file/--patchnote-file` (post del contenuto cosi com'e, `@orchestrazione` convertito nel tag, qualsiasi altro @ -> exit 2).
  Legge VERSION + CHANGELOG + `git log ultima-tag..HEAD` per il contesto.
- `.mind/discord/last-tone.txt`: ricorda ultimo tono usato (anti-ripetizione).
- Nessuna dipendenza npm nuova.

## 6. Contenuti
- Annuncio (webhook A): breve, creativo, mai identico al precedente.
  4 toni seri a rotazione (diretto, istituzionale, essenziale, flusso; niente toni giocosi: progetto serio). Formato flusso: `<NomeFlusso> V<versione>: <cosa>. Dettagli nella patch-note.` Versione con suffisso ammesso (es. 0.0.1-1), V maiuscola. Voci changelog con `Impatto:` e `Prova:` opzionali `Come provarlo` chiude sempre con i contatti di supporto (email + form con registrazione). (maiuscola automatica): se presenti alimentano le sezioni, altrimenti fallback.
  domanda-coinvolgente, retro). Una versione = un tono, mai lo stesso due volte.
  Contiene solo: nome progetto + versione + una riga sul perche aggiornare.
- Tag ruolo: entrambi i messaggi iniziano con <@&ROLE_ID> (docs.discord.com, Message Formatting); id da env DISCORD_ROLE_ID con fallback sul ruolo orchestrazione; nessun altro @ nel testo. POST con allowed_mentions parse roles.
- Patch-note (webhook B): ricca e chiara, non tecnica. Sezioni fisse:
  Cosa e cambiato / Cosa puoi farci / Come provarlo. Max ~1900 caratteri (margine sui 2000 di Discord), mai riempitivo: se il materiale e poco si chiede altro invece di allungare. Sostanza senza filler (decisione 2026-11-25),
  niente hash, niente gergo interno.
- Gate consenso (dal 2026-11-25 autorizzazione permanente di Kyriga) - Ogni pipeline ha la propria versione (es. Game Design V0.0.1-1): nome + versione nell'annuncio sono quelli del flusso, non del repo.: al trigger posto diretto e riporto contenuto + esito HTTP; prima serviva ok esplicito
  "si, pushalo" di Kyriga. Vale solo il consenso scritto in questa sessione.

## 7. Errori
- Env mancante -> exit 2, messaggio quale variabile manca, nessun post.
- HTTP non-2xx da Discord -> exit 1, stampa status senza corpo segreto,
  nessun retry automatico sul canale vero (solo su canale prova su richiesta).
- VERSION malformata o CHANGELOG senza sezione -> exit 2, dice cosa sistemare.

## 8. Testing / verifica
- `node scripts/discord-announce.mjs --dry-run` stampa i due payload senza rete.
- Prova rete solo verso canale prova e solo dopo ok, con output HTTP citato.
- Gate finale mind-verification: comandi eseguiti + output citati, niente "fatto" a parole.

## 9. Alternative scartate
- Bot completo: YAGNI, per postare bastano webhook.
- Auto-post su tag in CI: viola il vincolo solo-su-consenso di Kyriga.

