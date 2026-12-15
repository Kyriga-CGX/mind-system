# Changelog

## [4.1.1] - 2026-12-15

### Chiusura audit #57

**Playable Gate**
- Check `visual-change`: screenshot before/after confrontati pixel per pixel con `pngjs`; soglia
  documentata canale > 12 (0-255) e almeno 0,5% di pixel cambiati (`MIN_VISUAL_CHANGE_RATIO`). La
  telemetria da sola non basta piu.
- Nuova fixture `three-lying`: scena ferma che dichiara movimento; il gate restituisce `FAIL`
  (non `BLOCKED`), con `player-movement` PASS e `visual-change` FAIL.
- Test unitari del pixel diff (identiche, sotto soglia, sopra soglia, dimensioni diverse) e test
  della fixture bugiarda.

**Router e plugin**
- Nuovo modulo `context-signals.ts`: `hasCode` da manifest/sorgenti del workspace, `isGame` ed
  `engine` da marker Godot/Unity o da skill/gate della sessione, trigger sicurezza da
  `.mind/auth-gate.md` o da skill/gate di sicurezza.
- `decideFromText(text, context, triggersSecurity)` accetta il trigger; il plugin non passa piu
  `{} as Context`.
- Test: i segnali cambiano la rotta (esplorare -> costruire, gioco, security) e il contesto resta
  compatto in `localModel`.

**Documentazione, conteggi e test**
- README: 77 skill (61 mind + 9 agents + 7 Game Pack), test 357/357 + 40/40 node, sezione clone vs
  configurazione locale, stato Playable Gate con fixture bugiarda, misura contesto aggiornata.
- `package-lock.json`: versione allineata (era 4.0.0).
- `vitest.config.ts`: `fileParallelism: false` per evitare errori WebGL/Edge intermittenti dei
  test Playable Gate in parallelo.

## [4.1.0] - 2026-12-12

### Runtime wiring e Playable Gate

**Plugin (runtime reale)**
- Riscritto `opencode-plugin-mind-v4.ts` sui hook reali di `@opencode/plugin@2.5.1`.
- Wiring repo-scoped in `opencode.jsonc`; OpenCode richiede una **directory** (`./.mind/plugin`), non
  il file `.ts` (altrimenti `configured plugin path must be a directory`).
- Installazione **globale** con `scripts/install-mind-plugin.mjs`; il repo non dichiara più il
  plugin per evitare il doppio caricamento. Guardia anti-doppia iniezione nel hook `context`.
- Il router viene chiamato a ogni prompt; `MIND_ROUTE` non è più `null`.
- La rotta è iniettata come `SystemPart` nel hook `context`: è **visibile al modello**, non solo nei
  metadata (che l'API dichiara non inviati al modello).
- Prefisso stabile con cache `persistent`; scheda variabile dopo il prefisso.
- Barra distillata per task e riletta su cambio `mtime`; il materiale di altri progetti non entra.
- `execute.before` applica secret detection, model-fit e guardia di completamento; `execute.after`
  registra tool e risultati dei gate; `experimental.idle` persiste skill, tool e gate reali.
- Modalità `localModel` / `MIND_LOCAL_MODEL=1`: contesto ridotto e niente persona.

**Router**
- Fonte unica delle rotte in `router/types.ts`; `default-routes.ts` è solo un re-export.
- Nuova rotta `gioco` con stage piccoli (`game-boot` → `game-polish`) e gate `playable`.
- Classifier copre `security`, `onboarding`, `gioco`; `memoryBoost` restituisce `preferredRoute`.
- **Sistemi**: 6 macro-workflow (`implementazione`, `design`, `debug`, `security`, `release`,
  `migration-data`) + 3 rotte speciali (`game`, `research`, `reverse`). Ogni sistema dichiara 2–6
  skill e un gate; la scheda iniettata mostra `SYSTEM`, `PIPELINE` e `SKILLS`.
- `security` ha tre modi: `audit` (gate verification), `bug-hunting` e `red-team` (gate auth).
- `reverse` (REA) richiede `auth`; `migration-data` sostituisce gli stage di manutenzione.
- Filtro skill opt-in (`skillFilter` / `MIND_SKILL_FILTER=1`) con probe in
  `.mind/diag/skill-transform.jsonl`; spento di default perché distruttivo.
- Misura del costo: `scripts/measure-skill-context.mjs` (76 skill, 30.905 char di descrizioni;
  un sistema usa 850–3.276 char).

**Coordinator**
- State machine: evidenza obbligatoria per chiudere uno stage; niente salto di stage obbligatori.
- Budget: limiti di iterazioni/fallimenti controllati prima del burst; preflight verifica davvero
  file disgiunti, presenza file e brief con obiettivi + verifica.
- Blackboard: lock atomico (`wx`), recupero stale lock, errori JSON diagnostici (`ArtifactReadError`).
- Dispatcher: brief compatti, persona/citazioni off in modalità locale, niente path Windows hardcoded.

**Gates**
- Nuovo `playable-gate.ts` con adapter `web-three` (Edge headless via CDP) e `godot` (BLOCKED se
  assente). Misura spostamento, camera, frame, errori console; salva PNG e JSON.
- Fixture: scena corretta (PASS) e cubo fermo (FAIL).
- Adapter Godot: parser `PLAYABLE_PROBE` (movimento misurabile quando esiste un harness in-engine;
  altrimenti BLOCKED, mai PASS).
- `visual-gate.ts` usa screenshot reali e confronto pixel/SSIM con `pngjs`; niente placeholder.
- Test end-to-end `tests/integration/playable-flow.test.ts`: prompt → rotta `gioco` → brief builder →
  FAIL sul cubo fermo → PASS sul template con PNG e telemetria.

**Game pack**
- Skill `three-3d`, template `.mind/templates/three-3d` (verificato dal gate) e `godot-3d`
  (strutturale, BLOCKED senza Godot).
- Runner `scripts/run-playable-gate.ts` con exit code 0/2/3 per PASS/FAIL/BLOCKED.

**Announce Discord**
- Formato unico "In breve / Cosa cambia / Come provarlo"; niente fallback generico.
- Il titolo usa il flusso (`orchestrazione`, `game-pipeline`), non il repo; un solo mention.
- La coda usa i file `announces/<flusso>-<versione>.{announce,patchnote}.md` se presenti; senza
  changelog e senza file autore non posta nulla.
- Footer segnalazioni con `https://www.cloud-gx.net/supporto` e `https://nemvy.cloud-gx.net/support`.

**Riproducibilità**
- `vitest.config.ts` esclude le suite `node:test` (`npm run test:node` le esegue).
- `npm run typecheck` (`tsc --noEmit`) esce 0.
- `npm run verify` incatena typecheck + vitest + node:test + Playable Gate sul template.
- Metriche persistite in `.mind/metrics.jsonl`: il collector scrive JSONL, la dashboard legge il
  file anche da un altro processo; le soglie rispettano la direzione (`high`/`low`).
- `scripts/verify-skills.mjs` rende verificabile il conteggio: 60 mind + 9 agents + 7 Game Pack = 76 totali.
- `scripts/install-mind-plugin.mjs` verifica/installa il plugin nella config globale con backup;
  `--check` non scrive.
- Trigger eval: i casi con skill non ancora scritte sono `SKIP`, non `FAIL`; `--strict` li tratta
  come errore.
- `docs/audit-runtime-wiring.md` documenta cosa è collegato e cosa no.

## [4.0.0] - 2026-12-11

### Orchestrazione V4 - Architettura a Strati

#### Nuove Funzionalità

**Plugin V2 Nativo**
- `opencode-plugin-mind-v4.ts`: Plugin V2 nativo con 3 hook (`prompt`, `tool.execute.before`, `experimental.idle`)
- Sostituisce `mind.js` + `mind-memory.js` (erano V1, non compatibili con Opencode V2)
- Inject automatico: `MIND_BARRA` (global+project), `MIND_ROUTE`, `MIND_LOOP`
- Enforcement: secret detection (regex), model-fit (ComfyUI enum loader), gate stub

**Router Tipizzato (Layer 1)**
- Decision tree tipizzato con Zod, non tabella markdown; 10 intenti (8 base + security + onboarding)
- Classifiers: `classifyIntent` (keyword scoring), `barraFilter`, `memoryBoost`
- Fallback chain: creativo→costruire, anomalia→fixare, domanda→decidere, default→esplorare
- Pipeline detection: ≥3 stage + stato su file + consegna unica

**Coordinator (Layer 2)**
- FMA Dispatcher: 25 agenti con rotazione per ruolo (verbi latini, emoji, citazioni)
- State Machine: Pipeline state machine con persistenza `state.json`, transizioni validate
- Blackboard: Artifact read/write JSON con file locks, no chat tra agenti
- Budget Enforcement: maxParallel=3, maxIter=10, maxConsecutiveFails=3; burst >3 solo con preflight

**Skills come Package (Layer 3)**
- Manifest Schema (Zod): name, version, provides[], requires[], deps[], health{}, modelFit{}, barra{}
- SkillRegistry: `loadAll`, `get`, `healthCheck`, `modelFitCheck`
- Model-Fit: Enum loader locale (ComfyUI `/object_info/UnetLoaderGGUF`), calcolo costi (GB/VRAM/sec/dir)
- Vendoring Engine: `vendor-skill` CLI, fetch → verify SPDX license → store → manifest update

**Gates come Contratti (Layer 4)**
- Visual Gate: FE screenshot diff (pixelDiff + structuralSimilarity), evidence in `.mind/evidence/visual-gate/`
- Contract Gate: API contract verification vs OpenAPI spec
- Security Gate: Threat model + findings reproduction
- Performance Gate: Baseline vs current (budget enforcement)
- Regression Gate: Test suite before/after comparison
- Evidence JSON: Salvato in `.mind/evidence/<gate>/<run>.json`

**Barra come Schema YAML (Layer 4b)**
- Schema Zod: Criterion, AntiSlop, Rifiuto, BarraGlobal, BarraProject, MergedBarra
- Merger: Project overrides global (criteria by id, antiSlop deep merge, rifiuti concatenati)
- Validator: `validateOutput(output, barra)` → `{pass, violations[]}` con check: method-declaration, show-dont-tell, anti-slop naming/phrases

**Metriche Built-in (Layer 5)**
- Collector: In-memory + file persistence (JSON), flush periodico
- 8 Metriche: routing_accuracy, skill_usage_rate, consecutive_no_skill, rejection_rate, gate_pass_rate, model_fit_accuracy, pipeline_duration_seconds, subagent_parallel_count
- Reporter: CLI dashboard ASCII + JSON export, alert thresholds
- CLI: `metrics-report.mjs --since 24h --format dashboard|json|alerts`

**Vendoring Engine**
- VendorEngine: fetch → verify SPDX license → store in reference/ → update manifest.requires
- CLI: `vendor-skill <url> --skill <name>` (GitHub, npm, local)
- Fonti: GitHubSource, NpmSource, LocalSource
- Output: `skill/reference/<name>-vendored.md` con header (source, license, commit, date)

**Ecosystem Health Check**
- Skill: `ecosystem-health-check` (preflight per `mind-system-sync` + init progetto)
- Check: Plugin V2 load, Context7 MCP, skill manifests, backup, divergenze post-sync, barra files
- Output: `HealthReport` strutturato con overall PASS/WARN/FAIL

**Onboarding Pipeline**
- Route: `onboarding` (setup → digest → architecture → baseline-tests → first-task)
- Trigger: "primo lavoro su progetto nuovo" / "new project"

**Migrazione V3→V4**
- Script: `scripts/migrate-v3-to-v4.mjs` (one-shot)
- Actions: git tag backup, genera manifest per skill, converte barra.md→yaml, aggiorna package.json plugin entry, crea health-check skill
- Rollback: `git checkout pre-v4-migration-<timestamp>`

**Game Skills Pack (Integrato)**
- `.mind/skills/mind-game-skills/` con 79 skill per 12 engine
- Router + Validator + Template + 6 skill base (godot/unity/unreal + genre-platformer + discipline-physics)
- Validator + Trigger evals + Migration script V1→V2

#### Bug Fixes
- Plugin V1 → V2: risolve "failed to load plugin" su Opencode V2
- Secret detection: regex per API keys (OpenAI, Anthropic, NVIDIA, GitHub, JWT, SSH, generic)
- Model-fit: usa enum loader locale (`UnetLoaderGGUF`), non `/models/*`
- State machine: pendingGate logic corretta (gate passa → lavoro → gate pending)
- Blackboard: file locks per concorrenza, versioning artifact
- Budget: burst >3 richiede preflight con proof file disgiunti

#### Breaking Changes
| V3 | V4 |
|----|----|
| Plugin: `mind.js` + `mind-memory.js` | `opencode-plugin-mind-v4.ts` (V2 native) |
| Routing: markdown table | `router/decision-tree.ts` (TypeScript + Zod) |
| Skill: no manifest | `manifest.json` obbligatorio (Zod) |
| Routing: hardcoded | `classifyIntent` + `barraFilter` + `memoryBoost` |
| Barra: `.md` | `barra.yaml` (Zod + merger) |
| Gates: ad-hoc | Gates come funzioni pure + evidence JSON |
| Metriche: none | 8 metriche built-in + dashboard |
| Dipendenze: URL remoti | Vendoring obbligatorio (`vendor-skill`) |

#### Migrazione
```bash
# 1. Backup automatico (git tag)
node scripts/migrate-v3-to-v4.mjs

# 2. Verifica
npm test
npx ecosystem-health-check
npx metrics-report --since 1h
```

## [0.1.0] - 2026-11-25

- Aggiunto annunci Discord automatici per nuove versioni e patch-note.
- Aggiunto tasto di sincronizzazione orchestratore con anteprima del filo minimo.
- Aggiunto nuovo progetto Project-CB-002-Raphael con lavoro un filo alla volta.
- Deciso un solo filo di lavoro alla volta per alzare la qualita.