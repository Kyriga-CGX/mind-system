# Skill `orchestrator` per OpenCode — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Creare una skill di processo globale `orchestrator` che sia l'entry point unico del sistema di skill, produca una rotta a passi per ogni tipo di task e deleghi a catena alle skill giuste, risolvendo i conflitti di attivazione su tutto lo stack.

**Architecture:** Skill madre di coordinamento (non di contenuto) a 2 componenti in `C:\Users\Kyrig\.agents\skills\orchestrator\`: `SKILL.md` (entry point: frontmatter catch-all con precedenza dichiarata, come leggere la rotta, integrazione con execution-hygiene, rinvio a routing.md) + `routing.md` (tabella a 9 righe che mappa ogni tipo di task alla sequenza di skill). Solo istruzioni markdown in italiano; nessuno script eseguibile in v1.

**Tech Stack:** OpenCode + DeepSeek V4, skill globali in `~/.agents/skills/`. Nessun MCP obbligatorio, nessun pacchetto npm, nessuno script di routing in v1 (tabella markdown pura).

## Global Constraints

- Modello di sessione DeepSeek V4 / Qwen — nessuna selezione manuale di modello diverso.
- Nessuna dipendenza da MCP esterni obbligatori, nessun pacchetto npm.
- Skill localizzata in `C:\Users\Kyrig\.agents\skills\orchestrator\` (globale), versionata in un **repo git dedicato**.
- Tutti i `.md` in italiano, **pure istruzioni** — nessun codice eseguibile nei file di istruzioni.
- Frontmatter `SKILL.md`: SOLO `name` + `description` (nessun campo `license`; pattern già adottato da `design-system`/`motion`/`execution-hygiene`).
- `name` della skill = `orchestrator`.
- `description` = CATCH-ALL: elenca ogni tipo di task e dichiara la precedenza su `using-superpowers` e sulle skill di cluster.
- `routing.md`: tabella markdown a **9 righe** (9 tipi di task) + precedenze + casi particolari.
- Gate finale di ogni rotta di implementazione = `execution-hygiene` (applica 6 regole + lint/typecheck/test se disponibili + delta a occhi freschi + nessuna affermazione falsa).
- `execution-hygiene` non compare MAI prima delle skill di contenuto nella rotta.
- Nessuna modifica alle skill esistenti (custom o superpowers) — `orchestrator` le coordina soltanto.
- Nessuno script di routing in v1.

---

## File Structure

Tutti i file della skill vivono in `C:\Users\Kyrig\.agents\skills\orchestrator\`. Sono due file markdown autonomi di istruzioni; non c'è codice eseguibile.

```
orchestrator/
  SKILL.md      # entry point: frontmatter catch-all + come leggere la rotta + integrazione + rinvio
  routing.md    # tabella a 9 righe + 5 precedenze + casi particolari
```

Nota: `orchestrator` non produce file di stato runtime; delega a catena (brainstorming → spec → writing-plans → subagent-driven-development/executing-plans), e il gate qualità resta `execution-hygiene`.

---

### Task 1: Prerequisiti + SKILL.md

**Files:**
- Create: `C:\Users\Kyrig\.agents\skills\orchestrator\SKILL.md`
- (Setup) repo git dedicato in `C:\Users\Kyrig\.agents\skills\orchestrator`

**Interfaces:**
- Consumes: nulla (primo task).
- Produces: `SKILL.md` con frontmatter `name: orchestrator` + `description` catch-all che elenca i tipi di task e dichiara precedenza su `using-superpowers` e sulle skill di cluster; sezioni: scopo (coordinare, non sostituire), come leggere la rotta, integrazione con `execution-hygiene`, rinvio a `routing.md`.

- [ ] **Step 1: Setup repo git dedicato + identità**

```powershell
New-Item -ItemType Directory -Force -Path "C:\Users\Kyrig\.agents\skills\orchestrator" | Out-Null
git -C "C:\Users\Kyrig\.agents\skills\orchestrator" init
git -C "C:\Users\Kyrig\.agents\skills\orchestrator" config user.name "Kyrig"
git -C "C:\Users\Kyrig\.agents\skills\orchestrator" config user.email "kyrig@local.local"
```

Expected: repo initialized, identità locale impostata (NON globale).

- [ ] **Step 2: Commit baseline**

```powershell
git -C "C:\Users\Kyrig\.agents\skills\orchestrator" commit -m "chore: init orchestrator skill repo" --allow-empty
```

Expected: commit baseline `chore: init orchestrator skill repo`.

- [ ] **Step 3: Workspace SDD + ledger**

Crea `.superpowers/sdd/2026-08-23-orchestrator-skill/progress.md` con una riga che nomina il piano, e `.superpowers/sdd/.gitignore` contenente `*`. (Lo script ufficiale `sdd-workspace` è bash e non gira su Windows — replica la logica a mano: `<repo>/.superpowers/sdd/<plan-basename>/` con `.gitignore` = `*`.)

- [ ] **Step 4: Scrivere SKILL.md**

Scrivi `SKILL.md` (in italiano, pure istruzioni, niente codice). Struttura:
- Frontmatter YAML: `name: orchestrator` e `description` catch-all che elenca i tipi di task (nuova feature/lavoro creativo, costruire/modificare UI, animazione/motion/3D, prosa/testi/copy, bug, domanda libreria/framework, esecuzione piano, init progetto, review codice) e dichiara la precedenza: "entry point globale del sistema di skill; precede using-superpowers e le skill di cluster".
- **Scopo**: coordinare le skill, NON sostituirle né produrre contenuto. Produce una rotta (sequenza di skill) e delega a catena.
- **Come leggere la rotta**: la rotta è una sequenza di skill in ordine; esegui la prima, poi la successiva sul risultato; il gate finale `execution-hygiene` chiude ogni rotta di implementazione.
- **Integrazione con `execution-hygiene`**: orchestrator decide QUALE skill (sopra), execution-hygiene governa COME si esegue (PRIMA/DURANTE/FINE — dentro ogni rotta). execution-hygiene è SEMPRE il gate finale, mai prima delle skill di contenuto.
- **Rinvio**: "Vedi `routing.md` per la tabella di routing completa, le precedenze e i casi particolari."

- [ ] **Step 5: Verifica frontmatter**

```powershell
Get-Content -LiteralPath "C:\Users\Kyrig\.agents\skills\orchestrator\SKILL.md" -TotalCount 5
```

Expected: il frontmatter inizia con `name: orchestrator` e contiene `description` con i tipi di task e la precedenza. Nessun campo `license`.

- [ ] **Step 6: Commit**

```powershell
git -C "C:\Users\Kyrig\.agents\skills\orchestrator" add SKILL.md
git -C "C:\Users\Kyrig\.agents\skills\orchestrator" commit -m "feat(orchestrator): skill entry + catch-all description"
```

Expected: commit `feat(orchestrator): skill entry + catch-all description`.

---

### Task 2: routing.md (tabella di routing a 9 righe)

**Files:**
- Create: `C:\Users\Kyrig\.agents\skills\orchestrator\routing.md`

**Interfaces:**
- Consumes: l'entry point `SKILL.md` (rinvio a routing.md per la tabella).
- Produces: la tabella a 9 righe (9 tipi di task), le 5 precedenze e i casi particolari. Non è codice: è istruzioni markdown che l'agente segue per instradare ogni task.

- [ ] **Step 1: Scrivere routing.md**

Scrivi `routing.md` (in italiano, pure istruzioni) con:
- **Intro**: la tabella è la fonte unica per instradare un task; quando in dubbio sul tipo, usa la route conservativa (sezione casi particolari).
- **Tabella di routing a 9 righe** (intestazione + 9 tipi). Riga per tipo, con la colonna "Rotta":

| Tipo di task | Rotta |
|---|---|
| Nuova feature / lavoro creativo | brainstorming → spec → writing-plans → subagent-driven-development/executing-plans |
| Costruire o modificare UI | frontend-design (direzione) → design-md (solo se manca DESIGN.md) → design-system (enforce) → motion (solo se tocca animazioni) → gate |
| Animazione / motion / 3D | motion → frontend-design (solo se serve direzione) → gate |
| Prosa / testi / copy | stop-slop |
| Bug | systematic-debugging → test-driven-development → gate |
| Domanda libreria / framework | context7-mcp |
| Esecuzione piano | executing-plans / subagent-driven-development + execution-hygiene |
| Init progetto | ecosystem-health-check → orchestrator → design-md/DESIGN.md (solo se UI) |
| Review codice | requesting-code-review / receiving-code-review |

- **Precedenze (5)** — come nel design approvato:
  1. `orchestrator` ha precedenza su `using-superpowers` e sulle skill di cluster (è l'entry point).
  2. Dentro la rotta UI, `frontend-design` (direzione) PRIMA di `design-system` (enforce).
  3. `design-md` PRIMA di `design-system` SOLO se manca `DESIGN.md`.
  4. `motion` entra nella rotta SOLO se il task tocca animazioni.
  5. `execution-hygiene` è SEMPRE il gate finale, mai prima delle skill di contenuto.
- **Casi particolari**:
  - Task UI+BE: rotta sequenziale per il dominio predominante; il gate `execution-hygiene` copre l'intero delta.
  - Dubbio sul tipo di task: route conservativa (creativo → brainstorming; bug → systematic-debugging; domanda → context7-mcp); se la rotta si rivela sbagliata, rifalla sul tipo reale.
  - Il gate finale `execution-hygiene` si applica a ogni rotta di implementazione (6 regole + lint/typecheck/test se disponibili + delta a occhi freschi + nessuna affermazione falsa).

- [ ] **Step 2: Verifica 9 righe tabella**

```powershell
(Get-Content -LiteralPath "C:\Users\Kyrig\.agents\skills\orchestrator\routing.md" | Select-String -Pattern '^\| ' | Measure-Object).Count
```

Expected: >=10 (intestazione + 9 righe di tipo).

- [ ] **Step 3: Verifica copertura skill custom**

```powershell
Select-String -LiteralPath "C:\Users\Kyrig\.agents\skills\orchestrator\routing.md" -Pattern 'design-system','motion','stop-slop','frontend-design','design-md','execution-hygiene','context7-mcp','ecosystem-health-check' | Measure-Object | Select-Object -ExpandProperty Count
```

Expected: >=8 (ogni skill custom compare in almeno una rotta).

- [ ] **Step 4: Verifica precedenze**

```powershell
Select-String -LiteralPath "C:\Users\Kyrig\.agents\skills\orchestrator\routing.md" -Pattern 'precedenz','using-superpowers','gate finale' | Measure-Object | Select-Object -ExpandProperty Count
```

Expected: >=3 (precedenze esplicite e presenza di `using-superpowers`).

- [ ] **Step 5: Commit**

```powershell
git -C "C:\Users\Kyrig\.agents\skills\orchestrator" add routing.md
git -C "C:\Users\Kyrig\.agents\skills\orchestrator" commit -m "feat(orchestrator): routing table + precedences"
```

Expected: commit `feat(orchestrator): routing table + precedences`.

---

### Task 3: Smoke finale

**Files:**
- Create: nessuno (verifica).

**Interfaces:**
- Consumes: `SKILL.md` (Task 1) + `routing.md` (Task 2).
- Produces: conferma che la skill è completa e coerente con la spec.

- [ ] **Step 1: Verifica file presenti**

```powershell
Get-ChildItem -LiteralPath "C:\Users\Kyrig\.agents\skills\orchestrator" -File | Select-Object -ExpandProperty Name
```

Expected: `SKILL.md`, `routing.md` presenti; nessun `.js`/`.test` (nessun codice eseguibile in v1).

- [ ] **Step 2: Verifica frontmatter e no license**

```powershell
Get-Content -LiteralPath "C:\Users\Kyrig\.agents\skills\orchestrator\SKILL.md" -TotalCount 5
```

Expected: frontmatter con `name: orchestrator` + `description` catch-all (tipi di task + precedenza su using-superpowers); nessun campo `license`.

- [ ] **Step 3: Verifica UTF-8 e lingua**

Verifica su file reale che `SKILL.md` e `routing.md` siano UTF-8 (niente mojibake) e in italiano (solo identificatori/codice in inglese, nessun blocco di codice eseguibile).

- [ ] **Step 4: Coerenza con la spec**

Verifica che `SKILL.md` (Task 1) e `routing.md` (Task 2) coprano: 9 tipi di task in tabella; 5 precedenze esplicite; gate finale `execution-hygiene`; `execution-hygiene` mai prima delle skill di contenuto; nessuna skill esistente modificata.

- [ ] **Step 5: Commit stato finale / pulizia**

```powershell
git -C "C:\Users\Kyrig\.agents\skills\orchestrator" status
```

Expected: working tree pulito (nessun file da committare dopo il Task 2; se ci sono modifiche non committate dai passi di verifica, non committarle — non fanno parte della skill).

---

## Self-Review

**Spec coverage:**
- Entry point globale che produce rotta a passi → Task 1 (SKILL.md: scopo + come leggere la rotta).
- Description catch-all con tipi di task e precedenza su using-superpowers → Task 1.
- Tabella routing a 9 righe → Task 2.
- 5 precedenze → Task 2.
- Casi particolari (UI+BE, dubbio tipo, gate finale) → Task 2.
- Gate finale execution-hygiene su ogni rotta di implementazione → Task 1 (integrazione) + Task 2 (casi particolari).
- Repo git dedicato + identità locale → Task 1 (Step 1-2).
- Nessuna modifica a skill esistenti / nessuno script di routing → rispettato, solo markdown.
- Verifica smoke (frontmatter, 9 righe, copertura skill custom, precedenze, UTF-8) → Task 2 + Task 3.

**Placeholder scan:** Nessun TBD/TODO. I comandi di verifica sono concreti. La tabella è riportata integralmente (non "simile a"). Nessun codice eseguibile richiesto oltre gli script di verifica PowerShell (istruzioni per l'agente, non artefatti della skill).

**Type consistency:** Nessuna firma/funzione in gioco (solo markdown). I nomi delle skill sono identici in tutto il piano (design-system, motion, stop-slop, frontend-design, design-md, execution-hygiene, context7-mcp, ecosystem-health-check, brainstorming, writing-plans, systematic-debugging, test-driven-development, subagent-driven-development, executing-plans, requesting-code-review, receiving-code-review, using-superpowers). Il gate `execution-hygiene` è sempre finale, coerente con la precedenza 5.

**Gap notato (follow-up, fuori scope v1):**
- Eventuale script di routing interattivo — fuori scope v1 (tabella markdown pura, come da spec).
- Coerenza terminologica cross-skill (ita/en) — già gestita dal pattern consolidato.

## Execution Handoff

Plan complete and saved to `docs/superpowers/plans/2026-08-23-orchestrator-skill.md`.

**Two execution options:**

**1. Subagent-Driven (recommended)** — I dispatch a fresh subagent per task, review between tasks, fast iteration.

**2. Inline Execution** — Execute tasks in this session using executing-plans, batch execution with checkpoints.

**Which approach?**