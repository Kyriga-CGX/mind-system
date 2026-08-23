# Skill `execution-hygiene` per OpenCode — Design

**Data:** 2026-08-23
**Stato:** approvata (utente m0318, m0320)

## Obiettivo

Rendere più robusto il flusso di lavoro con l'agente (DeepSeek V4): i prompt non vengono sempre eseguiti bene, la memory di contesto viene compressa (perdita di checkpoint) e il codice tende a contenere difetti. La skill introduce **igiene di esecuzione**: checkpoint persistente anti-compressione, ricerca web pre-implementazione e un gate di qualità del codice. È una skill di **processo**, non di dominio: si applica a qualsiasi piano/task (UI, backend, script).

## Architettura

3 componenti distinti, ognuno con una responsabilità netta:

| Componente | Ruolo |
|---|---|
| `SKILL.md` | Entry point: quando attivarsi e come (PRIMA/DURANTE/FINE). |
| `checklist.md` | Formato del file checkpoint persistente anti-compressione. |
| `quality-rules.md` | Le 6 regole del gate di qualità di fine-task. |

La skill governa il **flusso**, non il contenuto. Si attiva quando l'agente sta per eseguire un piano o un task, si integra con `subagent-driven-development`/`executing-plans` ma vale anche per un singolo task.

## Tabella componenti

Tutti i file vivono in `C:\Users\Kyrig\.agents\skills\execution-hygiene\`:

- `SKILL.md` — frontmatter `name: execution-hygiene` + `description` con trigger (esegui piano, task, checkpoint, compressione, qualità codice). Flusso a 3 attivazioni.
- `checklist.md` — documento di istruzioni (non codice) che descrive il formato del checkpoint file.
- `quality-rules.md` — documento con le 6 regole + l'uso del gate qualità.

Nessun script Node per questa v1: il file checkpoint è markdown. Futuro: eventuale script Node puro per inizializzare/tornare entrambi se richiesto (fuori scope).

## Flusso — le 3 attivazioni

### PRIMA (per ogni feature o bug)

Ricerca web per constatare se esiste già una soluzione/un esempio, con **soglia di profondità**:

- **Approfondita** — feature nuove, bug non standard, integrazioni mai viste: ricerca web completa, apri i candidati migliori, estrai lo schema da usare.
- **Leggera / salta** — fix banali, pattern classici, refactor noti: apri il contesto o salta la ricerca.

Se esiste già un esempio o una soluzione nota, usala come base (non reinventare).

### DURANTE

Mantieni il file checkpoint del piano (`.superpowers/checklist/<plan>.md`), marcando ogni voce a mano a mano che la completi. **Salva-partita**: quando la memory di contesto viene compressa, la checklist è ciò che ti dice dove sei tornato — rileggila a inizio ripresa e riparti dalle voci non `[x]`.

### FINE (gate qualità)

Prima di dichiarare un task completo, applica il gate (vedi sotto) e registra l'esito nel report/review.

## Formato checkpoint (`checklist.md`)

Il file è locale al progetto, git-ignored (stesso pattern di `progress.md`):

```
.superpowers/checklist/<plan>.md
```

Formato:

- **Header** (righe 1-3): nome piano + data.
- **Una riga per voce** (pagina / componente / file — non un verbo generico), con stato in testa:
  - `[ ]` — non iniziato
  - `[~]` — in corso
  - `[x]` — completato

Esempio:

```
# Piano — dashboard auth
Data: 2026-08-23

[~] pages/login.tsx
[x] lib/auth.ts
[ ] components/NavBar.tsx
```

**Uso critico:** a inizio ripresa post-compressione, rileggi `checklist.md` e riparti dalle voci che non sono `[x]`. Non fidarti della memoria di sessione.

## Gate qualità di fine task (`quality-rules.md`)

Le **6 regole** applicate al codice appena scritto:

1. **Naming** — nomi chiari, coerenti con il dominio.
2. **Separazione delle responsabilità** — una funzione/componente = un compito.
3. **DRY** — niente logica duplicata; estrai in una funzione riusabile.
4. **Gestione errori** — fallimenti non muti; segnala in superficie (es. errori visibili, non swallowed).
5. **Niente hardcoded** — valori/magic number → costanti. Se `design-system`/`motion` presenti, usa i token per proprietà visive.
6. **Testability** — codice testabile; niente accoppiamento rigido che renda i test fragili.

### Sequenza del gate (PRIMA di dichiarare `task complete`)

1. Applica le 6 regole al codice scritto.
2. Se gli strumenti esistono (lint / typecheck / test), eseguili e **registra l'esito**.
3. Rileggi il delta a occhi freschi, cercando regressioni visibili.
4. Dichiara **solo ciò che hai realmente verificato** — se una regola non è rispettata o uno strumento non è disponibile, segnalalo; nessuna affermazione falsa.

**Integrazione:** il gate è parte del loop di review già esistente (subagent-driven-development), non una coda separata. Ridefinisce cosa significa "task completo" senza aggiungere revisioni extra.

## Separazione tra i file di stato

- **Ledger SDD** (`progress.md`) = coordinamento: cosa l'agente ha fatto.
- **Checkpoint** (`checklist.md`) = mappa anti-compressione: punto in cui sei nel piano.
- **Quality-rules** = metro di fine-task.

Tre ruoli diversi, tre file separati.

## Dipendenze

- Nessun MCP obbligatorio.
- Nessun pacchetto npm esterno (`node`/`node:test` solo se in futuro si aggiungono script).
- Nessun modello diverso da DeepSeek V4 / Qwen.
- Git-ignored per `.superpowers/checklist/`.

## Test / verifica

Per la v1, verifica manuale:

- Il file `checklist.md` è leggibile e il formato è esplicito (header + righe con stato).
- `quality-rules.md` elenca esattamente 6 regole.
- Criterio di completamento dei task futuri: pipeline `verifica PRIMA → checkpoint DURANTE → gate FINE`.

## Questioni aperte

- Repo git dedicato per la skill: `C:\Users\Kyrig\.agents\skills\execution-hygiene` (identità locale `Kyrig // kyrig@local.local`, `master`). Commit baseline `chore: init execution-hygiene skill repo`.
- Eventuale script Node per scaffolding/riepilogo delle checklist (fuori scope v1).
- Coerenza terminologica con `design-system`/`motion` (stesso stile).

## Criteri di completamento

- File `.md` in italiano, pure istruzioni (niente codice eseguibile).
- Frontmatter `SKILL.md`: solo `name` + `description`.
- Flusso a 3 attivazioni (PRIMA/DURANTE/FINE) esplicito.
- Le 6 regole di quadro qualità presenti.
- Formato checkpoint documentato con esempio.
- Nessun MCP obbligatorio, nessun modello diverso da DeepSeek V4.
- Commit nel repo git dedicato.
