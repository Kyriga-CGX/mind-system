# kb-search — Design (2026-10-08)

Base di conoscenza dei runbook del server `steam`, interrogata dagli agenti opencode.
Approccio A (keyword via script, zero infrastruttura). Approvato dall'utente il 08/10/2026.

## Scopo

Evitare che gli agenti rileggano ogni volta i runbook interi prima di operare sul server.
Successo: le 5 query storiche ritrovano la sezione giusta leggendo solo gli snippet.

## Non-obiettivi

- Nessuna ricerca semantica / embeddings (rivalutare solo oltre la soglia §5).
- Niente file, container o servizi nuovi sul server `steam`.
- Nessuna modifica ai progetti esistenti (solo +1 regola in `Gestione Server/AGENTS.md`).

## Architettura

1. **Corpus** — i runbook restano `.md` nei progetti sul PC, versionati in git:
   - `Domande/ts6/README.md` (accesso SSH, architettura AMP/TS6, procedure update)
   - `Gestione Server/AGENTS.md` (connessione, regole di intervento, struttura istanze)
   - `Gestione Server/MODIFICHE-SERVER.md` (registro fix con soluzioni)
   - Ogni nuovo runbook server si aggiunge a questa lista (regola, non automazione).
2. **`kb-search`** — script PowerShell sul PC (accanto agli altri helper, `Temp\opencode`).
   Input: query testuale. Output: top-3 match `file:riga + snippet` (ranking: titoli > tabelle > testo).
3. **Convenzione** — regola in `Gestione Server/AGENTS.md`: prima di operare sul server,
   `kb-search`; se non trova, lettura intera + aggiunta alias al corpus.

## Flusso dati

Bisogno agente → `kb-search "<query>"` → top-3 snippet con `file:riga` → lettura mirata
delle sole righe → esecuzione. Nessun file intero letto nel caso felice.

## Gestione errori

| Caso | Comportamento |
|---|---|
| Nessun match | Lettura intera come oggi + aggiunta alias al corpus |
| Script assente/percorso errato | Fallback esplicito a lettura diretta, mai blocco |
| Corpus oltre soglia | Rivalutazione verso embeddings (vedi §5) |

## Testing

5 query storiche, rieseguibili a ogni modifica del corpus. Ognuna deve restituire la sezione giusta:
1. "TS6 non parte" → `MODIFICHE-SERVER.md` fix Cloud-GX01 / `ts6/README.md` §4
2. "errore X11" → `AGENTS.md` regola 1 / `MODIFICHE-SERVER.md` fix Mannaggiaadio01
3. "restart singola istanza" → `AGENTS.md` regola 2
4. "password sudo" → `AGENTS.md` connessione / `ts6/README.md` §1
5. "backup prima di modifiche" → `AGENTS.md` regola 4

## Soglia di rivalutazione

Corpus > 20 file o > 5000 righe → si rivaluta l'approccio B (embeddings locali su server).
Sotto soglia, keyword resta la scelta (YAGNI).
