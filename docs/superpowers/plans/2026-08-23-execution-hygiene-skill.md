# Skill `execution-hygiene` per OpenCode — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Creare una skill di processo globale `execution-hygiene` che renda robusto il flusso di lavoro con l'agente (DeepSeek): checkpoint persistente anti-compressione + ricerca web pre-implementazione + gate qualità codice.

**Architecture:** Skill di processo (non di dominio) a 3 componenti in `C:\Users\Kyrig\.agents\skills\execution-hygiene\`: `SKILL.md` (entry, flusso a 3 attivazioni PRIMA/DURANTE/FINE), `checklist.md` (formato del file checkpoint persistente anti-compressione), `quality-rules.md` (metrica di fine-task con 6 regole). Solo istruzioni markdown in italiano; nessun codice eseguibile in v1.

**Tech Stack:** OpenCode + DeepSeek V4, skill globali in `~/.agents/skills/`. Nessun MCP obbligatorio, nessun pacchetto npm, nessun script Node in v1 (verifica manuale della pipeline).

## Global Constraints

- Modello di sessione DeepSeek V4 / Qwen — nessuna selezione manuale di modello diverso.
- Nessuna dipendenza da MCP esterni obbligatori, nessun pacchetto npm.
- Skill localizzata in `C:\Users\Kyrig\.agents\skills\execution-hygiene\` (globale, disponibile in ogni progetto), versionata in un **repo git dedicato**.
- Tutti i `.md` in italiano, **pure istruzioni** — nessun codice eseguibile nei file di istruzioni.
- Frontmatter `SKILL.md`: SOLO `name` + `description` (nessun campo `license`; pattern già adottato da `design-system`/`motion`).
- `name` della skill = `execution-hygiene`.
- Flusso a **3 attivazioni**: PRIMA (ricerca web pre-implementazione), DURANTE (mantenere il checkpoint checklist), FINE (gate qualità).
- Checkpoint: `.superpowers/checklist/<plan>.md` locale al progetto, git-ignored (come il ledger SDD).
- Gate qualità: 6 regole + esecuzione lint/typecheck/test se disponibili + lettura del delta a occhi freschi + nessuna affermazione falsa.
- Nessun modello diverso da DeepSeek V4 / Qwen.

---

## File Structure

Tutti i file della skill vivono in `C:\Users\Kyrig\.agents\skills\execution-hygiene\`. Sono tre file markdown autonomi di istruzioni; non dipendono tra loro in modo eseguibile.

```
execution-hygiene/
  SKILL.md          # entry point: frontmatter + flusso a 3 attivazioni + come integra i loop esistenti
  checklist.md      # formato del file checkpoint persistente (con esempio)
  quality-rules.md  # le 6 regole del gate qualità codice
```

Nota: il checkpoin runtime `.superpowers/checklist/<plan>.md` NON fa parte della skill; è generato per-progetto dall'agente seguendo `checklist.md`.

---

### Task 1: Prerequisiti + SKILL.md

**Files:**
- Create: `C:\Users\Kyrig\.agents\skills\execution-hygiene\SKILL.md`
- (Setup) repo git dedicato in `C:\Users\Kyrig\.agents\skills\execution-hygiene`

**Interfaces:**
- Consumes: nulla (primo task).
- Produces: `SKILL.md` con frontmatter `name: execution-hygiene` + `description` con trigger per eseguire-piani/task/checkpoint/compressione/qualità-codice; flusso a 3 attivazioni (PRIMA ricerca web, DURANTE checkpoint, FINE gate qualità); manda a `checklist.md` e `quality-rules.md`; dichiara che si combina con subagent-driven-development/executing-plans ma vale anche per task singoli.

- [ ] **Step 1: Setup repo git dedicato + identità**

```powershell
New-Item -ItemType Directory -Force -Path "C:\Users\Kyrig\.agents\skills\execution-hygiene" | Out-Null
git -C "C:\Users\Kyrig\.agents\skills\execution-hygiene" init
git -C "C:\Users\Kyrig\.agents\skills\execution-hygiene" config user.name "Kyrig"
git -C "C:\Users\Kyrig\.agents\skills\execution-hygiene" config user.email "kyrig@local.local"
```

Expected: repo initialized, identità locale impostata (NON globale).

- [ ] **Step 2: Commit baseline**

```powershell
git -C "C:\Users\Kyrig\.agents\skills\execution-hygiene" commit -m "chore: init execution-hygiene skill repo" --allow-empty
```

Expected: commit baseline `chore: init execution-hygiene skill repo`.

- [ ] **Step 3: Workspace SDD + ledger**

Crea `.superpowers/sdd/2026-08-23-execution-hygiene-skill/progress.md` con una riga che nomina il piano, e `.superpowers/sdd/.gitignore` contenente `*`. (Lo script ufficiale `sdd-workspace` è bash e non gira su Windows — replica la logica a mano: `<repo>/.superpowers/sdd/<plan-basename>/` con `.gitignore` = `*`.)

- [ ] **Step 4: Scrivere SKILL.md**

Scrivi `SKILL.md` (in italiano, pure istruzioni, niente codice). Struttura:
- Frontmatter YAML: `name: execution-hygiene` e `description` con i trigger (es.
  "governa il flusso di esecuzione con l'agente: esegui piano, task, checkpoint, compressione, qualità codice").
- **Scopo**: igiene di esecuzione, NON contenuto. Regola per qualsiasi piano/task (UI o BE).
- **Flusso a 3 attivazioni**:
  - **PRIMA** (prima di implementare una feature/bug): ricerca web con soglia di profondità — approfondita per feature nuove o bug non standard; leggera (apri contesto / nessuna) per fix banali o classici. Se esiste già un esempio o una soluzione nota, usala.
  - **DURANTE**: tieni `.superpowers/checklist/<plan>.md`, marca ogni voce; "salva partita" quando la compressione cancella la memoria.
  - **FINE** (gate qualità): applica le 6 regole, esegui lint/typecheck/test se disponibili e registra l'esito, rileggi il delta a occhi freschi per regressioni, dichiara solo ciò che hai verificato.
- **Integrazione**: si attiva con subagent-driven-development / executing-plans; vale anche per un singolo task. Non aggiunge una coda di revisione separata: ridefinisce "task completo".
- **Rinvio**: "Vedi `checklist.md` per il formato del checkpoint" e "Vedi `quality-rules.md` per le 6 regole".

- [ ] **Step 5: Verifica frontmatter**

```powershell
Get-Content -LiteralPath "C:\Users\Kyrig\.agents\skills\execution-hygiene\SKILL.md" -TotalCount 5
```

Expected: il frontmatter inizia con `name: execution-hygiene` e contiene `description`. Nessun campo `license`.

- [ ] **Step 6: Commit**

```powershell
git -C "C:\Users\Kyrig\.agents\skills\execution-hygiene" add SKILL.md
git -C "C:\Users\Kyrig\.agents\skills\execution-hygiene" commit -m "feat(execution-hygiene): skill entry + 3-activation flow"
```

Expected: commit `feat(execution-hygiene): skill entry + 3-activation flow`.

---

### Task 2: checklist.md (formato del checkpoint persistente)

**Files:**
- Create: `C:\Users\Kyrig\.agents\skills\execution-hygiene\checklist.md`

**Interfaces:**
- Consumes: il pattern `SKILL.md` (flusso DURANTE che mantiene il checkpoint).
- Produces: il formato documentato del file `.superpowers/checklist/<plan>.md`. Non è codice: è un template/istruzioni che l'agente segue per creare il checkpoint per-progetto.

- [ ] **Step 1: Scrivere checklist.md**

Scrivi `checklist.md` (in italiano, pure istruzioni) con:
- **Scopo**: mappa anti-compressione. A inizio ripresa (post-compressione) rileggi `checklist.md` e riparti dalle voci non `[x]`.
- **Posizione**: `.superpowers/checklist/<plan>.md`, locale al progetto, git-ignored (come `progress.md` del ledger SDD).
- **Formato**: header con nome piano + data; UNA riga per voce con stato: `[ ]` non iniziato / `[~]` in corso / `[x]` completato. Le voci sono elementi concreti (pagina, componente, file), non verbi generici («validare il carrello», non «lavora su check»).
- **Uso critico**: a inizio lavoro e dopo ogni compressione, rileggi il file e prosegui dalla prima voce non `[x]`. Marca `[~]` quando in corso e `[x]` quando completo. Non marcare `[x]` una voce realmente non completata.
- **Esempio completo** (blocco markdown con un header, 3-4 voci in stati diversi, mostra la convenzione).

- [ ] **Step 2: Verifica contenuto**

```powershell
Select-String -LiteralPath "C:\Users\Kyrig\.agents\skills\execution-hygiene\checklist.md" -Pattern '\[ \]','\[~\]','\[x\]' | Measure-Object | Select-Object -ExpandProperty Count
```

Expected: >=3 (la convenzione di stato è documentata con esempio).

- [ ] **Step 3: Commit**

```powershell
git -C "C:\Users\Kyrig\.agents\skills\execution-hygiene" add checklist.md
git -C "C:\Users\Kyrig\.agents\skills\execution-hygiene" commit -m "feat(execution-hygiene): checkpoint checklist format"
```

Expected: commit `feat(execution-hygiene): checkpoint checklist format`.

---

### Task 3: quality-rules.md + smoke finale

**Files:**
- Create: `C:\Users\Kyrig\.agents\skills\execution-hygiene\quality-rules.md`

**Interfaces:**
- Consumes: il gate qualità del `SKILL.md` (attivazione FINE).
- Produces: le 6 regole del gate qualità codice, il criterio di "task completo" senza coda di revisione separata.

- [ ] **Step 1: Scrivere quality-rules.md**

Scrivi `quality-rules.md` (in italiano, pure istruzioni) con le **6 regole** (una per sezione, con cosa controllare e un esempio di come applicarla):
1. **Naming chiaro** — nomi coerenti col dominio, leggibili; niente `x`, `temp`, `data` generici senza contesto.
2. **Separazione delle responsabilità** — una funzione/componente = un compito; se un blocco fa troppo, spezza.
3. **DRY** — niente logica duplicata: se un pattern compare due volte, estrailo.
4. **Gestione errori** — fallimenti NON muti: segnala in superficie (log/throw/errore user-facing a seconda del contesto); niente `catch` vuoto.
5. **Niente hardcoded** — valori/magic number → costanti; se `design-system` o `motion` sono presenti nel progetto, usa i token.
6. **Testability** — codice testabile: no accoppiamento rigido che rende i test fragili; pura logica separata dall'I/O.

Poi documenta la **sequenza del gate qualità** all'attivazione FINE:
1. Applica le 6 regole al codice scritto.
2. Esegui lint/typecheck/test se disponibili e registra l'esito.
3. Rileggi il delta a occhi freschi per regressioni visibili.
4. Dichiara solo ciò che hai realmente verificato — nessuna affermazione falsa (es. segnala se un tool non era disponibile).

- [ ] **Step 2: Verifica 6 regole**

```powershell
Select-String -LiteralPath "C:\Users\Kyrig\.agents\skills\execution-hygiene\quality-rules.md" -Pattern 'naming','separazione','DRY','errori','hardcoded','testability' | Measure-Object | Select-Object -ExpandProperty Count
```

Expected: >=6 (tutte le 6 regole presenti e denominate).

- [ ] **Step 3: Smoke finale**

```powershell
Get-ChildItem -LiteralPath "C:\Users\Kyrig\.agents\skills\execution-hygiene" -File | Select-Object -ExpandProperty Name
```

Expected: `SKILL.md`, `checklist.md`, `quality-rules.md` presenti; nessun `.js`/`.test` (nessun codice eseguibile in v1). Verifica su file reale UTF-8 (niente mojibake) e che ogni `.md` sia in italiano e senza blocchi di codice eseguibile.

- [ ] **Step 4: Commit stato finale**

```powershell
git -C "C:\Users\Kyrig\.agents\skills\execution-hygiene" add quality-rules.md
git -C "C:\Users\Kyrig\.agents\skills\execution-hygiene" commit -m "feat(execution-hygiene): quality gate rules"
```

Expected: commit `feat(execution-hygiene): quality gate rules`. Working tree pulito.

---

## Self-Review

**Spec coverage:**
- Flusso a 3 attivazioni (PRIMA ricerca web / DURANTE checkpoint / FINE gate) → Task 1 (SKILL.md).
- Frontmatter `name: execution-hygiene` + `description`, nessun `license` → Task 1.
- Formato checkpoint + esempio + uso critico anti-compressione → Task 2 (checklist.md).
- 6 regole gate qualità → Task 3 (quality-rules.md).
- Sequenza gate (applica regole, lint/typecheck/test, delta, no affermazioni false) → Task 3.
- Integrazione con i loop esistenti (no coda separata) → Task 1 (SKILL.md "Integrazione").
- Separazione file di stato (ledger/checklist/quality) → implicitamente in SKILL.md + checklist.md.
- Repo git dedicato + identità locale → Task 1 (Step 1-2).
- Nessun MCP obbligatorio / nessun modello diverso / nessun npm → rispettato, solo markdown.

**Placeholder scan:** Nessun TBD/TODO. I blocchi `--allow-empty` e i comandi di verifica sono concreti. Nessun codice eseguibile richiesto oltre agli script di verifica PowerShell (che sono istruzioni per l'agente, non artefatti della skill).

**Type consistency:** Nessuna firma/funzione in gioco (solo markdown). Il nome del checkpoint `.superpowers/checklist/<plan>.md` è usato coerentemente in Task 1 (DURANTE) e Task 2. Le 6 regole sono denominate identicamente in Task 1 (rinvio a quality-rules) e Task 3.

**Gap notato (follow-up, fuori scope v1):**
- Eventuale script Node di scaffolding del checkpoint — fuori scope v1 (verifica manuale).
- Coerenza terminologica cross-skill con `design-system`/`motion` (verificata alla final review).

## Execution Handoff

Plan complete and saved to `docs/superpowers/plans/2026-08-23-execution-hygiene-skill.md`.

**Two execution options:**

**1. Subagent-Driven (recommended)** — I dispatch a fresh subagent per task, review between tasks, fast iteration.

**2. Inline Execution** — Execute tasks in this session using executing-plans, batch execution with checkpoints.

**Which approach?**
