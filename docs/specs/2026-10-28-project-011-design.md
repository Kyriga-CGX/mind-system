# Project-011 - coda di lavoro personale

Data: 2026-10-28
Stato: bozza per review (rev. 2: Postgres condiviso con Nemvy, esercizio locale)
Nome: provvisorio (Project-011), naming e hostname rimandati. Vedi Decisioni aperte.

## Problema

Lo stato dei progetti esiste già, ma è distribuito su disco, git, schede di sessione, piani e memoria. Per sapere cosa fare adesso bisogna farselo raccontare da OpenCode, cioè ricostruire il contesto a mano ogni volta.

Obiettivo: una coda che risponde a **"cosa faccio adesso?"** leggendo i fatti già scritti, raggiungibile dal telefono e dal PC, che non richieda di reinserire nulla a mano.

Riferimento visivo dichiarato: il template Pane (Code and Chill), per il guscio di vetro e l'isola. Non si replica il prodotto (7 pagine, nessun backend, dati finti), si riusa il linguaggio e la tecnica.

## Non obiettivi della v1

Esposizione su internet, login e form di autenticazione (il modello dei ruoli invece c'e', vedi "Ruoli e permessi"), board kanban, calendario, team, insights, CRUD dei progetti, scrittura nei file di progetto, sync bidirezionale, modello locale per dedurre azioni, notifiche push native.

## Architettura

Tre pezzi, due confini.

```
PC (Windows)                       steam (Ubuntu 22.04, 192.168.50.80)
+-----------------------+          +--------------------------------------+
| publisher (Node)      |  POST    | web app (Node) 127.0.0.1:4174        |
| legge i file, redige, | -------> | /api/publish   (token)               |
| valida, invia         |  LAN     | /api/queue, /api/state               |
+-----------------------+          +------------------+-------------------+
                                                      | pg (rete locale)
                                                      v
                                   Postgres AMP Dashboard01 :5434
                                   database dedicato, ruolo dedicato
```

- **Publisher**: Node sul PC, zero dipendenze, avviato da Task Scheduler ogni 15 minuti o a mano. Non espone porte e non conosce il database.
- **Web app**: Node su `steam`, in ascolto su `127.0.0.1:4174` per ora, raggiunta dal PC e dal telefono in LAN. Nessun nginx, nessun TLS in questa fase.
- **Postgres**: lo stesso motore che usa Nemvy (istanza AMP `Dashboard01`, `192.168.50.80:5434`), con **database e ruolo dedicati**. Il server è l'unico client del database.
- **Frontend**: HTML, CSS, TypeScript compilato con esbuild, nessun framework. Nel servizio Node, niente build separata in v1.

## Flusso dati

1. Il publisher raccoglie le fonti, normalizza in item, redige, valida contro lo schema, invia.
2. La web app valida di nuovo, scrive uno snapshot in Postgres, risponde 200.
3. Il browser legge `GET /api/queue` e `GET /api/state`, unisce per id, ordina, rende.
4. Le azioni dell'utente vanno a `POST /api/state` con `{id, action, until?}`, dove `action` è `done`, `snooze`, `pin`.

Il publisher non conosce né il database né lo stato dell'utente. La web app non conosce i file. L'unico contratto è lo schema del payload.

## Persistenza

Database dedicato sul motore condiviso. Quattro tabelle, tutte append-only tranne l'ultimo stato.

| Tabella | Colonne | Scopo |
|---|---|---|
| `snapshot` | `id`, `generated_at`, `publisher_version`, `item_count`, `payload_hash` | una riga per push riuscito |
| `item` | `snapshot_id`, `item_id`, `kind`, `project`, `title`, `detail`, `status`, `age_days`, `score`, `reasons jsonb`, `sources jsonb` | le voci di quello snapshot |
| `action` | `item_id`, `actor`, `action`, `until`, `created_at` | fatto, rimanda, fissa, con chi l'ha fatto. Append-only: l'ultima vince |
| `run` | `started_at`, `finished_at`, `ok`, `item_count`, `error`, `triggered_by` | log di ogni esecuzione del publisher e di chi l'ha forzata |

"Loggare" è coperto da `run` (esecuzioni, errori, durata) e da `action` (cosa hai fatto e quando). La freschezza della coda si legge da `max(run.finished_at) where ok`, non da un file.

Niente ORM: SQL esplicito con `pg`, migrazioni come file `.sql` numerati applicati da uno script. Drizzle resta una scelta di Nemvy, non un obbligo qui.

## Ruoli e permessi

I ruoli sono quelli già in uso in `cloud-gx-aios`: `admin`, `operator`, `viewer`. Project-011 non inventa un secondo modello di identità.

| Azione | admin | operator | viewer |
|---|---|---|---|
| Vedere coda, fonti e motivi | sì | sì | sì |
| `POST /api/state` (fatto, rimanda, fissa) | sì | sì | no |
| Forzare un push del publisher | sì | no | no |
| Potare lo storico, cambiare configurazione | sì | no | no |
| `POST /api/publish` | token macchina, non un ruolo umano | | |

- Ogni riga di `action` porta `actor`: id utente, oppure `machine` per il publisher. Ogni riga di `run` porta `triggered_by`: `publisher` o `admin:<id>`.
- In v1 l'identità è uno **stub**: un unico resolver che restituisce `{ id: 'local', role: 'admin' }`. Il permesso è applicato dallo stesso middleware che domani leggerà il JWT di AIOS, quindi la matrice non cambia quando arriva il login.
- Quando si espone: il resolver verifica il JWT emesso da `cloud-gx-aios` (stesso segreto, tabella `users` esistente, ruoli `admin`, `operator`, `viewer`). Nessuna tabella utenti duplicata.
- Questa è struttura, non sicurezza: in locale chiunque sulla LAN può chiamare l'API. Diventa protezione solo con l'identità.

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

Stati che l'interfaccia deve gestire esplicitamente: coda vuota (con istruzione per avviare il publisher), dati vecchi (ultimo `run` riuscito più vecchio di 2 ore, mostrato in evidenza), errore di rete, database non raggiungibile.

Token visivi, tipografia e motion: fase di design successiva (`frontend-design` per la direzione, `design-system` per i token e `DESIGN.md`, `motion` solo per isola e passaggi di stato).

## Sicurezza

Questa fase è **solo rete locale**: nessuna esposizione su internet, nessun TLS, nessuna autenticazione utente. Le decisioni che rendono possibile esporla senza rifare l'app vanno prese ora.

- Il publisher usa un token già dal primo giorno, anche in LAN: evita scritture accidentali da altri dispositivi.
- Credenziali del database solo sul server, mai sul PC, mai nel repository, mai in chat.
- Ruolo Postgres dedicato con permessi limitati al proprio database: `SELECT`, `INSERT` sulle tabelle del progetto, nessun accesso a `atrium`.
- Il server ascolta su `127.0.0.1` e viene reso raggiungibile in LAN solo dal firewall per la porta 4174, non da `0.0.0.0`.
- CSP restrittiva, nessuna risorsa esterna, nessun font remoto, `X-Robots-Tag: noindex`.
- Payload costruito per lista bianca, `--dry-run` obbligatorio prima dell'accensione.
- Permessi applicati da un unico middleware, con identità risolta in un punto solo: quando si espone si cambia il resolver, non i controller.

Rischi noti dell'ambiente, da non peggiorare: i Postgres delle istanze AMP ascoltano su `0.0.0.0` sulle porte 5432-5436 e le password compaiono in `ps aux`. Il database del progetto non deve aggiungere un'altra porta esposta, e il ruolo dedicato non deve poter leggere `atrium`.

## Test

Si testano estrattore, redattore e validatore, non la UI.

Fixture: schede di sessione finte, `state.json` finti, repo git temporaneo, barra finta, `skills-used.json` finto.

Casi obbligatori:

1. Campo mancante in una scheda: l'item non nasce, nessuna eccezione.
2. Token finto in ogni campo sorgente: non compare nel payload, oppure il campo è redatto.
3. Stesso item da tre fonti diverse: una riga con tre `sources`.
4. Id identico tra due esecuzioni sugli stessi file.
5. `state.json` malformato: la fonte viene saltata, il resto del payload si costruisce.
6. Progetto senza `.mind`, senza piani e senza modifiche: produce solo un item `ferme` con l'età.
7. Payload conforme allo schema: validazione con lo stesso validator usato in ricezione.
8. Migrazione applicata due volte: nessun errore, nessun dato duplicato.

Verifica end-to-end: publisher in `--dry-run`, poi push reale in LAN, poi `GET /api/queue` dal telefono, poi un'azione di rimando che sopravvive al push successivo.

## Fasi

1. Database: database e ruolo dedicati sul motore `Dashboard01`, migrazioni iniziali, script di applicazione.
2. Publisher: raccolta, estrazione, redazione, schema, `--dry-run`, test (TDD).
3. Web app: API, validazione, scrittura snapshot, permessi con stub e test di permesso, coda, dettaglio, azioni.
4. Design: `frontend-design`, `design-system` (`DESIGN.md`), `motion` per isola e transizioni.
5. Layout telefono, isola con timer, installazione sulla home screen.
6. Verifica end-to-end, documentazione, memoria.

Fuori da queste fasi: nginx, TLS, autenticazione, esposizione pubblica. Diventano il progetto successivo quando il nome è deciso.

## Criteri "fatto bene"

1. Ogni voce dichiara la sua fonte; cancellando quella fonte, la voce sparisce al refresh successivo.
2. Il payload contiene solo i campi della lista bianca; un test con un token finto in ogni campo sorgente dimostra che non esce.
3. Dal telefono si capisce cosa fare senza scrollare: se serve scorrere per decidere, ha fallito.

## Decisioni aperte

- **Nome definitivo e hostname.** Placeholder: Project-011. Candidati proposti e non scelti: `coda`, `bandolo`, `adesso`. L'hostname pubblico si decide insieme al nome, e con esso nginx, TLS e autenticazione.
- **Esposizione attuale di `nemvy`**: DNS su No-IP, record A verso l'IP pubblico, porte 80 e 443 inoltrate. Resta così finché non si decide la migrazione a Cloudflare, che è un progetto separato con rollback.
- **Radice dei progetti**: oggi `F:\OpenCode Project`. Se cambia, è una riga di configurazione, non un refactor.