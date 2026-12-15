# mind

**Orchestrazione per agenti di codice.** Decide la rotta, sceglie le skill, impone i gate di
qualità, e registra perché una cosa è "fatta bene" — invece di lasciarlo all'improvvisazione del
modello.

`v4.1.1` · licenza MIT · 77 skill disponibili (61 mind + 9 agents + 7 Game Pack) · 19 pipeline · test 357/357

---

## Cos'è

`mind` è un livello di orchestrazione che sta sopra un agente di coding (in questo caso OpenCode).
Non genera contenuto: **instrada**. Prende una richiesta, ne riconosce l'intento, la manda alla
skill giusta, impone i gate prima di dichiarare "fatto", e lascia traccia su file di ogni decisione
— così la sessione successiva riparte dal fatto, non dalla memoria della chat.

Il repository contiene quattro cose:

1. **l'orchestratore** e il routing (come si sceglie la rotta);
2. **le skill** (i metodi di lavoro: 61, divise in dominio e pipeline);
3. **le pipeline** (i flussi multi-fase con stato su file e gate);
4. il **Game Skills Pack** (skill per lo sviluppo di videogiochi, integrato).

---

## L'idea

Un agente senza struttura è veloce sul primo passo e disastroso sul decimo. `mind` nasce da poche
scelte che un template non farebbe:

- **La rotta si dichiara prima di agire.** Ogni lavoro parte con `INTENT → STAGE → GATE`, e l'intento
  cambia la rotta, non il tono della risposta.
- **I gate sono contratti, non buone intenzioni.** "Fatto" significa che un comando ha girato e
  l'output è citato. Se manca la prova, lo stato è `BLOCKED`, non "quasi finito".
- **La barra è scritta, e si falsifica.** Cosa rende buono un lavoro sta in `barra.md`: criteri
  verificabili più un registro dei rifiuti (date, assunzione smentita, cosa si è osservato). Un
  rifiuto d'approccio non si perde: diventa una riga che la sessione successiva legge.
- **Il vendoring è obbligatorio.** Nessuna skill dipende da un URL remoto che domani sparisce: il
  contenuto utile si copia in locale con licenza, commit e data.
- **L'anti-slop vale ovunque.** Nomi, documenti, micro-copy: niente "Kairos/Nova/Nexus", niente
  "Comprehensive Guide", niente "Ops! Qualcosa è andato storto".

Il risultato non è più codice: è **meno lavoro rifatto**, perché la decisione presa e il perché
restano scritti.

---

## Architettura

Quattro strati, ciascuno con una responsabilità sola.

```
┌───────────────────────────────────────────────────────────────┐
│ 1 · ROUTER        intento → rotta                              │
│   decision tree tipizzato (Zod), 11 intenti, 9 sistemi, filtro barra,     │
│   memoria delle rotte che hanno funzionato, fallback conservativo
├───────────────────────────────────────────────────────────────┤
│ 2 · COORDINATOR   esecuzione e stato                           │
│   dispatch subagent, state machine su file, blackboard degli    │
│   artefatti, budget (3 in parallelo, 10 iterazioni, stop a 3)   │
├───────────────────────────────────────────────────────────────┤
│ 3 · SKILLS        metodi di lavoro                             │
│   package con manifest (Zod), health check, model-fit locale,   │
│   vendoring obbligatorio                                        │
├───────────────────────────────────────────────────────────────┤
│ 4 · GATES + BARRA + METRICHE   qualità verificabile            │
│   gate come funzioni pure con evidenza JSON; barra come schema  │
│   YAML (globale + progetto); 8 metriche persistite con soglie   │
└───────────────────────────────────────────────────────────────┘
```

Il plugin nativo (`opencode-plugin-mind-v4.ts`) aggancia il sistema a cinque punti: calcola la rotta
a ogni prompt, la inietta nel hook `context` come `SystemPart` **visibile al modello** (i metadata
non vengono inviati), applica segreti/model-fit/completion guard prima di ogni tool, registra l'esito
dopo, e persiste skill/tool/gate a fine sessione. Non è decorazione: è dove l'orchestrazione tocca davvero il runtime.

---

## Le skill

Il conteggio è verificabile, non dichiarato: `node scripts/verify-skills.mjs` legge le tre radici
che OpenCode carica. Al 2026-12-12 risultano **60 skill mind**, **9 in `~/.agents`** (frontend-design,
design-system, motion, stop-slop, …) e **7 nel Game Pack** del repo: **76 totali** deduplicate.

Il repository **non duplica** le 60 skill mind: contiene l'orchestratore e il Game Skills Pack.
Se una skill esterna manca, il conteggio lo mostra; il validator del Game Pack non la inventa.

### Orchestrazione e sistema

| Skill | Cosa fa |
|-------|---------|
| `using-mind` | entry point: dichiara la rotta e sceglie la skill |
| `mind-setup` | configurazione iniziale del progetto |
| `mind-recall` · `mind-forge` · `mind-scout` · `mind-eval` | contesto storico · nuove skill · novità esterne · valutazione |
| `mind-system-sync` · `ecosystem-health-check` | manutenzione e salute dell'ecosistema |
| `mind-runner` | esecuzione autonoma con coda su file |
| `mind-git` | versionamento (branch, commit, worktree, PR) |

### Dominio (41)

Raggruppate per mestiere:

| Area | Skill |
|------|-------|
| Progettare e costruire | `mind-brainstorming`, `mind-planning`, `mind-implementation`, `mind-refactor`, `mind-architecture`, `mind-api` |
| Design e marchio | `mind-design-explore`, `mind-mark`, `mind-image` (+ `frontend-design`, `design-system`, `motion`) |
| Diagnosi e verifica | `mind-debugging`, `mind-testing`, `mind-verification`, `mind-performance`, `mind-explore` |
| Sicurezza | `mind-security`, `mind-breach`, `mind-auth-gate` |
| Dati e documenti | `mind-data`, `mind-documents`, `mind-docs`, `mind-copy`, `mind-i18n` |
| Rilascio e infrastruttura | `mind-release`, `mind-devops`, `mind-incident`, `mind-migration`, `mind-decommission-pipeline` |
| Conoscenza | `mind-research`, `mind-consult`, `mind-stack-watch` |
| Artefatti senza sorgente | `mind-reverse` |
| Con/dispositivi | `mind-hardware` |

### Pipeline (19)

Flussi multi-fase con stato su file, gate e rollback. Si usano **solo** quando un task attraversa
almeno tre fasi con una consegna unica; altrimenti si usa la rotta singola del dominio.

| Pipeline | Quando |
|----------|--------|
| `mind-pipeline` | feature end-to-end (UI + BE + integrazione + sicurezza) |
| `mind-design-pipeline` | UI/identità visiva con due gate utente (direzione, mockup) |
| `mind-game-pipeline` | videogioco dal verbo alla build (vedi sotto) |
| `mind-release-pipeline` | chiusura versione: versioning → changelog → tag → publish |
| `mind-migration-pipeline` | cambio stack/framework/DB con rollback e cutover |
| `mind-onboarding-pipeline` | progetto nuovo o agente che entra in un repo |
| `mind-security-audit-pipeline` | audit di sicurezza completo |
| `mind-breach-pipeline` | assessment offensivo autorizzato (scope + gate) |
| `mind-performance-pipeline` | diagnosi e ottimizzazione con baseline → profilo → rimisura |
| `mind-research-pipeline` | ricerca tecnica con fonti verificate |
| `mind-reverse-pipeline` | reverse engineering multi-sessione di un artefatto |
| altri | `mobile`, `ml`, `data`, `infra`, `observability`, `incident`, `feature-rollout`, `decommission` |

---

## Il ciclo di una rotta

```
richiesta
   └─ INTENT   riconosciuto (costruire, gioco, fixare, design-ui, decidere, esplorare,
               rilasciare, scrivere, manutenere, security, onboarding)
      └─ SISTEMA  macro-workflow (implementazione, design, debug, security, release,
                  migration-data, game, research, reverse) con 2–6 skill
         └─ STAGE  la sequenza della skill (es. brainstorming → planning → implementation)
            └─ GATE  mente-verification: comando eseguito + output citato
               └─ EVIDENZA  .mind/evidence/… oppure .mind/visual/…  →  DONE / BLOCKED
```

Un esempio reale: *"aggiungi il login OAuth"* → `costruire` → sistema `implementazione` → brainstorming
(spec) → planning (piano) → implementation (TDD, subagent su file disgiunti) → verification (test
verdi citati). Se il diff tocca il frontend, il gate visivo lascia uno screenshot in `.mind/visual/`
letto, con la tabella `atteso → visto`. Senza, il task non si chiude.

---

## Sistemi (macro-workflow)

Il router non ha 19 intenti. Ha **11 intenti** e, sopra, **6 sistemi + 3 rotte speciali**. Ogni
sistema dichiara le 2–6 skill da caricare e il gate; la pipeline resta la fonte di verità dei suoi
stage.

| Sistema | Skill (oltre `using-mind`) | Gate |
|---|---|---|
| `implementazione` | brainstorming, planning, implementation, testing, verification, git | verification |
| `design` | frontend-design, design-system, design-explore, motion, mark, verification | mind-verification |
| `debug` | debugging, implementation, testing, verification | mind-verification |
| `security` | audit: security + audit-pipeline · bug-hunting/red-team: auth-gate + breach + breach-pipeline | verification / auth |
| `release` | release, release-pipeline, devops, verification | mind-verification |
| `migration-data` | migration, data, data-pipeline, verification | mind-verification |
| `game` | game-pipeline + three-3d/godot-3d + physics | playable |
| `research` | consult, research, research-pipeline | approval |
| `reverse` (REA) | auth-gate, reverse, reverse-pipeline, verification | auth |

Il filtro del registry è **opt-in** (`skillFilter` o `MIND_SKILL_FILTER=1`): la scheda iniettata
elenca le skill del sistema, il transform le nasconde dal registry. È disattivato di default perché
il transform è distruttivo e va validato in una sessione live. Il probe scrive
`.mind/diag/skill-transform.jsonl` con ciò che ha visto.

Costo misurato con `node scripts/measure-skill-context.mjs` su 77 skill: tutte le descrizioni sono
**31.702 caratteri (~7.926 token)**; un sistema ne usa **850–3.276** (riduzione ~90–97%). I corpi
passano da 609 KB a 19–70 KB. Il taglio è reale solo se il filtro è attivo; senza filtro resta un
guadagno di attenzione, non di token.

---

## Playable Gate

Una scena che "sembra" un gioco non è un gioco. Il Playable Gate avvia il progetto in un browser
headless reale (Edge/Chrome via DevTools Protocol) o in Godot, simula il tasto di movimento, misura
lo spostamento del player e salva tre PNG prima/durante/dopo più un JSON di telemetria.

- **PASS**: frame reali, player spostato oltre soglia, camera coerente, zero errori console, PNG validi
  e **cambio visivo misurato**: gli screenshot before/after sono confrontati pixel per pixel
  (soglia documentata: canale > 12 su 255, almeno 0,5% di pixel cambiati). La telemetria da sola
  non basta: una scena che dichiara movimento restando ferma è un FAIL.
- **FAIL**: l'engine gira ma una misura non torna (cubo fermo o telemetria bugiarda).
- **BLOCKED**: manca browser o Godot. Non è successo e non si dichiara DONE.

```bash
npx tsx scripts/run-playable-gate.ts --engine three --project .mind/templates/three-3d
```

Fixture del gate: `three-correct` (PASS), `three-broken` (ferma, FAIL) e `three-lying`
(telemetria falsa con immagine ferma, FAIL su `visual-change`).

La rotta `gioco` spezza il lavoro in `game-boot → game-movement → game-camera → game-interaction →
game-loop → game-polish`; nessuno stage si chiude senza il gate `playable`. Un solo builder possiede
il codice finché movimento e camera non passano.

---

## Game Skills Pack

Skill per lo sviluppo di videogiochi, **integrato** nell'orchestrazione (non un repo a parte):
`.mind/skills/mind-game-skills/`. È pensato per essere **engine-agnostico** — non solo Godot, ma
Godot, Unity, Unreal, Ebitengine, web (Phaser/Pixi/three.js), Bevy, Roblox, Defold, LÖVE e altri —
e per coprire l'intera produzione: codice, **Blender** (terreni, personaggi, oggetti, armi), audio,
procedurale, UI/UX, test, build.

L'architettura è pronta per **79 skill su 12 engine**, organizzate in quattro gruppi:

| Gruppo | Contenuto |
|--------|-----------|
| **Engine** | skill per singolo engine (core, 2D, 3D, pipeline di build, tool MCP dell'editor) |
| **Discipline** | trasversali: fisica, AI, audio, networking, shader, UI/UX, VFX, procedurale, animazione |
| **Generi** | meccaniche per genere: platformer, RPG, shooter, roguelike, survival, card, rhythm, horror |
| **Workflow** | prototipo, game jam, shipping, CI/CD |

Lo stato attuale è onesto: **router + validatore + template + 7 skill di base** già presenti e
testati (`godot-core`, `godot-2d`, `godot-3d`, `unity-core`, `genre-platformer`,
`discipline-physics`, `three-3d`); il catalogo completo è il lavoro successivo, con lo stesso
contratto di authoring (descrizione-trigger, `## Gotchas` sintomo→causa→fix, note di versione
datate, `python .mind/skills/mind-game-skills/scripts/validate-skills.py`).

Il router sceglie al massimo due-tre skill per richiesta — engine + genere + disciplina — invece di
caricare tutto:

```bash
python .mind/skills/mind-game-skills/scripts/validate-skills.py     # contratto di authoring
python .mind/skills/mind-game-skills/scripts/run-trigger-evals.py   # copertura (SKIP se la skill non esiste)
```

---

## Regole di prodotto

Queste non sono opzioni, sono invarianti:

- **Pipeline solo se serve**: consegna unica **e** ≥ 3 stage **e** stato su file. Altrimenti rotta
  singola. La pipeline non è un vanto, è un costo che si paga solo se ripaga.
- **Un giudizio dichiara il metodo**: fonte (docs/schema/codice reale, non memoria), test eseguito
  con l'output, e cosa lo falsificherebbe.
- **Niente segreti in chat**: mai chiedere o ripetere token e chiavi; se compaiono, si consiglia la
  rotazione e si maschera il valore.
- **Vendoring prima di ogni adozione**: contenuto esterno copiato in locale con licenza e commit.
- **Budget espliciti**: max 3 subagent in parallelo (solo su file disgiunti), 10 iterazioni, stop a
  3 fallimenti consecutivi.

---

## Installazione

Requisiti: Node ≥ 18, npm ≥ 9, Git ≥ 2.30. Per il Playable Gate web serve Edge o Chrome
(headless); per il template Godot serve Godot 4.3+ (`GODOT_BIN`). Opzionali: Python (validator del
Game Pack), Blender e ComfyUI (solo per asset e modelli locali).

```bash
git clone https://github.com/Kyriga-CGX/mind-system.git
cd mind-system
npm install
npm test
npm run typecheck
```

Il plugin si installa **globalmente** con l'installer (una sola fonte, niente doppio caricamento):

```bash
node scripts/install-mind-plugin.mjs --check   # dice se è già presente
node scripts/install-mind-plugin.mjs --apply   # aggiunge la directory, con backup
```

OpenCode vuole una **directory** con `package.json` ed `exports`, non il file `.ts`: con il file
risponde `configured plugin path must be a directory` e non carica nulla. L'installer scrive il path
assoluto della directory; il backup della config è accanto al file (`*.bak-mind-*`).

Il `opencode.jsonc` del repo aggiunge solo il Game Pack locale:

```jsonc
{
  "skills": [
    "~/.config/opencode/mind/skills",
    "./.mind/skills/mind-game-skills/skills"
  ]
}
```

Tenere il plugin **solo** nella config globale evita che lo stesso plugin venga caricato due volte
(globale + progetto) e registri hook duplicati.

### Cosa sta nel clone e cosa è locale

Il clone contiene il codice (router, plugin, gate, coordinatore, metriche) e **9 `SKILL.md`
tracciati**: le 7 skill del Game Pack (`.mind/skills/mind-game-skills/skills`), il router del Game
Pack e `ecosystem-health-check`. Le **61 skill mind** vivono in `~/.config/opencode/mind/skills` e
le **9 skill agents** in `~/.agents/skills`: non sono nel repository e un clone pulito non le ha.
Le **19 pipeline** stanno nelle 61 skill mind locali.

`node scripts/verify-skills.mjs` è la verifica: stampa i tre root, il conteggio per root e il totale
deduplicato (al 2026-12-15: 61 + 9 + 7 = 77).

I segreti (webhook, chiavi API) vivono **solo** in `.env`, che è git-ignorato. Il repository non
contiene credenziali: vedi `.gitignore`.

---

## Comandi

| Comando | Cosa fa |
|---------|---------|
| `npm test` | suite vitest (`*.test.ts`) |
| `npm run test:node` | suite `node:test` (`*.test.mjs`) |
| `npm run typecheck` | `tsc --noEmit` sul codice sorgente |
| `npm run verify` | typecheck + vitest + node:test + Playable Gate sul template |
| `node scripts/verify-skills.mjs` | conteggio verificabile delle skill (mind + agents + Game Pack) |
| `node scripts/measure-skill-context.mjs` | misura descrizioni/corpi per sistema (riduzione potenziale) |
| `node scripts/install-mind-plugin.mjs --check` | dice se il plugin è nella config globale (`--apply` per aggiungerlo) |
| `npx tsx scripts/run-playable-gate.ts --engine three --project <dir>` | Playable Gate: PASS/FAIL/BLOCKED con PNG e JSON |
| `npx tsx scripts/route-preview.ts "<prompt>"` | stampa intent, gate, stage e spec game della rotta |
| `python .mind/skills/mind-game-skills/scripts/validate-skills.py` | contratto skill di gioco |
| `python .mind/skills/mind-game-skills/scripts/run-trigger-evals.py` | copertura: PASS/SKIP; `--strict` tratta gli SKIP come errore |
| `node scripts/discord-announce.mjs --process-queue` | consuma la coda; usa `announces/<flusso>-<versione>.{announce,patchnote}.md` se presenti, altrimenti richiede il changelog |
| `npx tsx scripts/metrics-report.mjs --since 24h` | dashboard delle 8 metriche persistite in `.mind/metrics.jsonl` (`--db` per un altro file) |
| `npx tsx scripts/migrate-v3-to-v4.ts` | migrazione una-tantum V3 → V4 |
| `npx tsx scripts/vendor-skill.mjs <url> --skill <nome>` | vendorizza una skill esterna |

La modalità per modelli locali si attiva con `MIND_LOCAL_MODEL=1` o `localModel: true` nelle
opzioni del plugin: scheda rotta più corta, persona e citazioni disattivate, brief subagent compatti.

---

## Struttura del repository

```
.
├── .mind/
│   ├── plugin/                 plugin V2 (prompt, context, tool.before/after, idle)
│   ├── router/                 decision tree tipizzato, fonte unica delle rotte
│   ├── coordinator/            dispatcher, state machine, blackboard, budget
│   ├── skills/                 package delle skill
│   │   ├── mind-game-skills/   Game Skills Pack (router, 7 base, validator)
│   │   ├── vendor/             motore di vendoring
│   │   └── ecosystem-health-check/
│   ├── templates/              slice Three.js e Godot 3D
│   ├── gates/                  playable, visual, contract, security, performance, regression
│   │   ├── playable-adapters/  web-three (Edge/CDP), godot
│   │   └── playable-fixtures/  scena corretta (PASS) e ferma (FAIL)
│   ├── barra/                  schema YAML, merge globale+progetto, validatore
│   └── metrics/                collector, reporter, definizioni
├── scripts/                    announce, metrics, vendor, migrazione, verify-skills, playable gate
├── docs/                       audit runtime, architettura V4, spec e piani
├── announces/                  note di versione
├── opencode.jsonc              wiring repo-scoped di plugin e skill
├── vitest.config.ts · tsconfig.typecheck.json
├── LICENSE · THIRD-PARTY-NOTICES.md · CHANGELOG.md · VERSION
└── package.json
```

Gli asset, i modelli, i binari e il materiale di reverse engineering **non** stanno nel repository:
`.gitignore` li tiene fuori.

---

## Stato

- Test: **357/357** (`npm test`, vitest con `fileParallelism: false`) + **40/40** (`npm run test:node`).
- Typecheck: `npm run typecheck` esce **0** sul codice sorgente (i test restano eseguiti da vitest).
- Validator del Game Pack: **OK** (7 skill). Trigger eval: **2 pass, 8 skip** con il catalogo
  attuale; gli skip sono skill di genere/disciplina non ancora scritte, non bug del router.
- Playable Gate: **PASS** sul template Three.js, **FAIL** sulla fixture ferma, **FAIL** sulla fixture
  bugiarda (`three-lying`, telemetria falsa con immagine ferma), **BLOCKED** su Godot (binario
  assente) e su engine sconosciuti. `BLOCKED` non è mai trattato come successo.
- Metriche: persistite in `.mind/metrics.jsonl`; il plugin registra skill usage, esito gate e durata
  della rotta. La dashboard legge il file, non solo la memoria del processo.
- Architettura V4: stabile. Il Game Pack è in costruzione per contratto, non per accumulo.

---

## Licenza

Distribuito con licenza **MIT** — vedi [`LICENSE`](LICENSE).

## Crediti

Il Game Skills Pack è stato progettato seguendo il modello di authoring di due progetti open source
(ne riusa i pattern, non il testo): **awesome-gamedev-agent-skills** di Abhishek Barali
(Apache-2.0) e **antigravity-awesome-skills / mdskills** di sickn33 (MIT). I principi di authoring
seguono la guida Anthropic sulle Agent Skills. Le attribuzioni complete, con licenze e fonti
verificabili, sono in [`THIRD-PARTY-NOTICES.md`](THIRD-PARTY-NOTICES.md).
