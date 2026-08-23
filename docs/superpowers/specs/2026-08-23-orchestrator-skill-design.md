# Skill `orchestrator` per OpenCode — Design

**Data:** 2026-08-23
**Stato:** Design approvato — da implementare

## Obiettivo

Creare una skill di processo globale `orchestrator` che diventi l'**entry point unico** del flusso di lavoro con l'agente: dato un task in ingresso, produce una **rotta** — lista ordinata di passi, ognuno corrispondente a una skill da attivare o a un'azione — e delega a catena. Risolve i conflitti di attivazione tra le skill esistenti (soprattutto il cluster design/anti-slop) e ordina l'intero stack (skill custom + superpowers) per tipo di task.

## Architettura

Skill di processo globale (non di dominio) a 2 componenti, tutte in markdown puro italiano, senza codice eseguibile. `orchestrator` sta AL DI SOPRA di `execution-hygiene`: decide **QUALE** skill/ciclo attivare (routing), mentre `execution-hygiene` governa **COME** eseguire il ciclo (PRIMA ricerca / DURANTE checkpoint / FINE gate qualità).

```
orchestrator/
  SKILL.md      # entry point: frontmatter catch-all + come leggere una rotta + precedenza globale
  routing.md    # tabella routing per tipo di task + regole di precedenza/risoluzione conflitti
```

## Componenti

### 1. SKILL.md
- Frontmatter: `name: orchestrator` + `description` **catch-all** — elenca ogni tipo di task (UI, backend, nuova feature, bug, domanda su libreria/framework, testo/copy, esecuzione piano, init progetto, review codice) e dichiara esplicitamente: *entry point globale, ha precedenza su using-superpowers e su tutte le skill di cluster*.
- Nessun campo `license` (pattern già adottato da `execution-hygiene`, `design-system`, `motion`).
- Corpo:
  - **Scopo**: ordinare il flusso; non sostituisce nessuna skill, le coordina.
  - **Come leggere una rotta**: la rotta è dichiarata all'inizio del task, come lista ordinata di passi; si delega alla prima skill e poi a catena.
  - **Integrazione con execution-hygiene**: orchestrator decide il "quale", hygiene governa il "come" (gate finale su ogni rotta di implementazione).
  - **Rinvio**: "Vedi `routing.md` per la tabella completa e le precedenze".

### 2. routing.md
Tabella di routing per tipo di task (rotta a passi, alto livello):

| Tipo task | Rotta a passi |
|---|---|
| Nuova feature / lavoro creativo | brainstorming → spec → writing-plans → subagent-driven-development/executing-plans |
| Costruire/modificare UI | frontend-design (direzione) → design-md (se manca DESIGN.md) → design-system (enforce) → motion (solo se il task tocca animazioni) → gate |
| Animazione / motion / 3D | motion → frontend-design (se serve direzione estetica) → gate |
| Prosa / testi / copy | stop-slop |
| Bug / comportamento anomalo | systematic-debugging → test-driven-development → gate |
| Domanda su libreria/framework | context7-mcp |
| Esecuzione piano | executing-plans / subagent-driven-development + execution-hygiene |
| Init nuovo progetto | ecosystem-health-check → orchestrator → design-md/DESIGN.md se UI |
| Review codice | requesting-code-review / receiving-code-review |
| Ambiguo / non in tabella | route conservativa: creativo→brainstorming, bug→debugging, domanda→context7 |

**Gate finale**: ogni rotta di implementazione termina con il gate `execution-hygiene` (6 regole + lint/typecheck/test + delta a occhi freschi + nessuna affermazione falsa).

## Precedenze anti-conflitto (ordine di priorità)

1. `orchestrator` > `using-superpowers`: la description di orchestrator dichiara di essere l'entry globale; using-superpowers resta installato ma non è più il primo gate.
2. Dentro una UI: `frontend-design` (direzione estetica) PRIMA di `design-system` (enforce token) — non si sceglie lo stile dopo aver applicato i token.
3. `design-md` PRIMA di `design-system` solo se il progetto non ha DESIGN.md (capture prima di enforce).
4. `motion` si attiva solo se il task tocca animazioni/3D/micro-interazioni; altrimenti escluso dalla rotta UI (no rumore).
5. `execution-hygiene` sempre come gate finale su ogni rotta di implementazione — mai prima delle skill di contenuto.

## Casi particolari

- **Task che tocca UI + logica BE**: rotta sequenziale per dominio — prima il dominio predominante, poi l'altro. Il gate finale copre l'intero delta, non un singolo file.
- **Dubbio su quale tipo di task è**: route conservativa in base alla dominante (creativo→brainstorming, anomalo→debugging, domanda→context7); la rotta si può rifare se si scopre che il task era altro.

## Verifica (smoke, come le skill precedenti)

- File presenti: `SKILL.md`, `routing.md`; frontmatter `name: orchestrator` + `description`, nessun `license`.
- `routing.md` copre tutti i 9 tipi di task; ogni skill custom esistente (`design-system`, `motion`, `stop-slop`, `frontend-design`, `design-md`, `execution-hygiene`, `context7-mcp`, `ecosystem-health-check`) appare in almeno una rotta.
- Precedenze esplicite (nessun conflitto irrisolto nella tabella).
- Markdown in italiano, puro, senza codice eseguibile; UTF-8.

## File e repository

- Skill localizzata in `C:\Users\Kyrig\.agents\skills\orchestrator\` (globale), versionata in un **repo git dedicato** con identità locale `Kyrig // kyrig@local.local`.
- .md in italiano, pure istruzioni; codice/identificatori in inglese dove necessario.
- Nessun MCP obbligatorio, nessun pacchetto npm, nessuno script Node in v1.

## Fuori scope (v1)

- Nessuna modifica al package superpowers (terze parti) né alle skill custom esistenti.
- Nessuno script di routing eseguibile: la tabella è consultata manualmente dall'agente.