# Project-011 - coda di lavoro personale

Data: 2026-10-28
Stato: bozza per review
Nome: provvisorio (Project-011), naming definitivo rimandato. Vedi Decisioni aperte.

## Problema

Lo stato dei progetti esiste già, ma è distribuito su disco, git, schede di sessione, piani e memoria. Per sapere cosa fare adesso bisogna farselo raccontare da OpenCode, cioè ricostruire il contesto a mano ogni volta.

Obiettivo: una coda che risponde a **"cosa faccio adesso?"** leggendo i fatti già scritti, raggiungibile dal telefono e dal PC, che non richieda di reinserire nulla a mano.

Riferimento visivo dichiarato: il template Pane (Code and Chill), per il guscio di vetro e l'isola. Non si replica il prodotto (7 pagine, nessun backend, dati finti), si riusa il linguaggio e la tecnica.

## Non obiettivi della v1

Board kanban, calendario, team, insights, CRUD dei progetti, scrittura nei file di progetto, sync bidirezionale, modello locale per dedurre azioni, multiuser, notifiche push native.

## Architettura

Due pezzi, un confine.

```
PC (Windows)                          steam (Ubuntu 22.04, 192.168.50.80)
+-----------------------+             +-------------------------------------+
| publisher (Node)      |  POST TLS   | nginx -> web container (127.0.0.1)  |
| legge i file, redige, | ----------> | /api/publish  (service token CF)    |
| valida, invia         |             | /api/queue    (Access)              |
+-----------------------+             | /api/state    (Access)              |
                                      | queue.json + state.json             |
                                      +-------------------------------------+
                                                    ^  cloudflared tunnel
                                                    |  Cloudflare Access (OTP)
                                              browser (PC, telefono)
```

- **Publisher**: Node, zero dipendenze, avviato da Task Scheduler ogni 15 minuti o a mano. Non espone porte.
- **Host**: container Docker sul server `steam`, in ascolto solo su loopback, nginx davanti, `cloudflared` come tunnel, Cloudflare Access con OTP via email sul hostname pubblico.
- **Storage**: due file JSON con scrittura atomica (tmp + rename), niente database. Postgres c'è ma una tabella per una riga sola è manutenzione senza guadagno.
- **Frontend**: HTML, CSS, TypeScript compilato con esbuild, nessun framework. Manifest e service worker per l'installazione (PWA). Nessuna risorsa da CDN o font remoti.

## Flusso dati

1. Il publisher raccoglie le fonti, normalizza in item, redige, valida contro lo schema, invia.
2. La webapp legge `GET /api/queue` e `GET /api/state`, unisce per id, ordina, rende.
3. Le azioni dell'utente vanno a `POST /api/state` con `{id, action, until?}` dove `action` è `done`, `snooze`, `pin`.

Il publisher non conosce lo stato dell'utente. La webapp non conosce i file. L'unico contratto è lo schema del payload.

## Fonti e regole di estrazione

Radice configurabile in `publisher.config.json`, default `F:\OpenCode Project`.

| Fonte | Percorso | Regola | kind | Item se |
|---|---|---|---|---|
| Schede di sessione | `~/.config/opencode/mind/sessions/*.md` | righe `chiave: valore`; prossimo passo = `/^(?:prossimo passo|resta)\s*:\s*(.+)$/i` | `session` | esiste una riga prossimo passo e `updated` è più recente di 7 giorni |
| Pipeline | `<radice>/**/.mind/**/state.json` | campo stage e gate pendente | `gate` | il gate non è chiuso |
| Piani | `<radice>/**/docs/plans/*.md` | conteggio di `/^- \[ \]/gm` | `plan` | almeno un task aperto |
| Git | ogni directory con `.git` fino a 2 livelli | `git status --porcelain`, `git log -1 --format=%cI` | `work` | almeno un file non committato |
| Barra | `<radice>/**/.mind/barra.md` | ultima riga della sezione `## Rifiuti` | `decision` | la riga esiste |
| Segnali di sistema | `~/.config/opencode/mind/gaps/skills-used.json` | `consecutiveNoSkill >= soglia` | `signal` | soglia superata |

Il project di un item è **l'ultimo segmento** del path, mai il path intero.

## Payload: lista bianca

Il publisher non spedisce mai il contenuto di un file. Costruisce il payload campo per campo.

```json
{
  "schema": 1,
  "generatedAt": "2026-10-28T21:00:00Z",
  "publisherVersion": "0.1.0",
  "items": [
    {
      "id": "sha1:...",
      "kind": "gate",
      "project": "Progetto n2",
      "title": "Gate G1 in attesa: scelta direzione",
      "detail": "stage 2 di 10",
      "status": "active",
      "ageDays": 14,
      "score": 88,
      "reasons": ["gate aperto", "fermo da 14 giorni"],
      "sources": [{ "file": ".mind/design/aios-2030/state.json", "line": 12 }]
    }
  ]
}
```

Esce: nome progetto (ultimo segmento), titolo derivato da campi dichiarati e troncato a 200 caratteri, detail breve, status dichiarato, età in giorni, punteggio, motivi, riferimenti relativi alla radice.

Non esce mai: path assoluti, nome utente Windows, il campo `current` per intero, prosa di piani e spec, contenuto o diff di codice, messaggi di commit, remote URL, nomi di branch, qualunque cosa provenga da memoria o log di sessione.

Lista bianca e non lista nera per costruzione: un token incollato per errore dentro una scheda vive in un campo che non spediamo, quindi non esiste pattern da indovinare. Sopra la lista bianca, come rete: redazione di pattern noti (`sk-`, `ghp_`, `AKIA`, blocchi di chiave privata, esadecimali lunghi) e troncamento.

`--dry-run` stampa il payload esatto e non invia nulla. Va guardato almeno una volta prima di accendere il timer.

## Punteggio

| Condizione | Punti |
|---|---|
| gate pendente | +50 |
| piano con task aperti e sessione chiusa | +30 |
| rifiuto registrato da rivedere | +25 |
| file non committati | +20 |
| fermo da più di 7 giorni | +15 |
| toccato nelle ultime 24 ore | -20 |

Pareggio risolto per età decrescente. Ogni voce mostra i motivi che l'hanno portata lì: nessun punteggio opaco.

Dedup: stesso `kind + project + titolo normalizzato` da fonti diverse produce una riga con più `sources`.

Id: `sha1(kind + "|" + project + "|" + titolo normalizzato)`. Deve restare identico tra esecuzioni, altrimenti il "rimandato" si azzera a ogni push.

## Interfaccia

Una schermata. Guscio di vetro con sidebar usata come filtro per progetto, toolbar con ricerca. Il contenuto è una coda in tre fasci:

- **Adesso**: punteggio alto.
- **In attesa**: gate aperti, rifiuti da rivedere, decisioni non chiuse.
- **Ferme**: nessun segnale da più di 7 giorni.

Riga: titolo, progetto, età, espansione con fonti e motivi. Sul PC il riferimento apre l'editor, dal telefono è testo copiabile. Tre azioni: fatto, rimanda (1 o 7 giorni), fissa.

Isola in alto: timer focus da 25 minuti legato alla voce in lavorazione, e comparsa quando il publisher porta una voce nuova. Stato compatto, aperto, nascosto.

Telefono: stessa coda a tutta larghezza, isola come sheet in basso.

Stati che l'interfaccia deve gestire esplicitamente: coda vuota (con istruzione per avviare il publisher), dati vecchi (ultimo push più vecchio di 2 ore, mostrato in evidenza), errore di rete, sessione scaduta.

Token visivi, tipografia e motion: fase di design successiva (`frontend-design` per la direzione, `design-system` per i token e `DESIGN.md`, `motion` solo per isola e passaggi di stato).

## Sicurezza

Asset: la coda e ciò che rivela del lavoro in corso. Avversario: scanner che trovano il hostname, browser o telefono compromesso, token finito in un log. Danno: nomi di progetti e attività, non credenziali.

- TLS obbligatorio, HSTS, `noindex` e header `X-Robots-Tag`.
- Cloudflare Access (OTP email) su tutto tranne `/api/publish`.
- Service token separato per il publisher, ruotabile in un comando, mai nel repo: variabile d'ambiente o credenziale Windows.
- CSP restrittiva, nessuna risorsa esterna, nessun font remoto.
- Rate limit nginx su `/api/publish`.
- Payload costruito per lista bianca, `--dry-run` obbligatorio prima dell'accensione.
- Verifica: `curl` senza token deve dare 403, con token sbagliato 401, con token giusto 200 e schema valido.

## Test

Si testano estrattore e redattore, non la UI.

Fixture: schede di sessione finte, `state.json` finti, repo git temporaneo, barra finta, `skills-used.json` finto.

Casi obbligatori:

1. Campo mancante in una scheda: l'item non nasce, nessuna eccezione.
2. Token finto in ogni campo sorgente: non compare nel payload, oppure il campo è redatto.
3. Stesso item da tre fonti diverse: una riga con tre `sources`.
4. Id identico tra due esecuzioni sugli stessi file.
5. `state.json` malformato: la fonte viene saltata, il resto del payload si costruisce.
6. Progetto senza `.mind`, senza piani e senza modifiche: produce solo un item `ferme` con l'età.
7. Payload conforme allo schema: validazione con lo stesso validator usato in ricezione.

Verifica end-to-end: publisher in `--dry-run`, poi push reale, poi `GET /api/queue` dal telefono, poi un'azione di rimando che sopravvive al push successivo.

## Fasi

1. Infra: verifica come è esposta `nemvy.cloud-gx.net` (tunnel o porta), `cloudflared` su `steam`, vhost nginx, Access sul nuovo hostname.
2. Publisher: raccolta, estrazione, redazione, schema, `--dry-run`, test (TDD).
3. Webapp: shell, coda, dettaglio, azioni, stato.
4. Design: `frontend-design`, `design-system` (`DESIGN.md`), `motion` per isola e transizioni.
5. PWA, layout telefono, isola con timer.
6. Verifica end-to-end, documentazione, memoria.

## Criteri "fatto bene"

1. Ogni voce dichiara la sua fonte; cancellando quella fonte, la voce sparisce al refresh successivo.
2. Il payload contiene solo i campi della lista bianca; un test con un token finto in ogni campo sorgente dimostra che non esce.
3. Dal telefono si capisce cosa fare senza scrollare: se serve scorrere per decidere, ha fallito.

## Decisioni aperte

- **Nome definitivo e hostname.** Placeholder: Project-011, hostname provvisorio `project-011.cloud-gx.net`. Candidati proposti e non scelti: `coda`, `bandolo`, `adesso`.
- **Esposizione attuale di nemvy**: la verifica dal PC mostra `200`, `server: nginx/1.18.0 (Ubuntu)` e nessun header `cf-ray`, quindi oggi non passa dal proxy Cloudflare. Da confermare su `steam` prima di configurare Access.
- **Radice dei progetti**: oggi `F:\OpenCode Project`. Se in futuro cambia, è una riga di configurazione, non un refactor.