# Changelog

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