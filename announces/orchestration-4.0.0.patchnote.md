# Patchnote: Orchestrazione V4 (4.0.0)

## Nuove Funzionalità

### Plugin V2 Nativo
- **opencode-plugin-mind-v4.ts**: Plugin V2 nativo con 3 hook (`prompt`, `tool.execute.before`, `experimental.idle`)
- Sostituisce `mind.js` + `mind-memory.js` (erano V1, non compatibili con Opencode V2)
- Inject automatico: `MIND_BARRA` (global+project), `MIND_ROUTE`, `MIND_LOOP`
- Enforcement: secret detection (regex), model-fit (ComfyUI enum loader), gate stub

### Router Tipizzato (Layer 1)
- **Decision tree tipizzato** (`router/decision-tree.ts`): Funzione pura `decide(input) → Route`
- **Zod schemas** per Intent, Stage, Gate, Budget, Route, RouterInput
- **Classifiers**: `classifyIntent` (keyword scoring), `barraFilter`, `memoryBoost`
- **10 intenti**: 8 base (`costruire`, `design-ui`, `fixare`, `esplorare`, `decidere`, `rilasciare`, `scrivere`, `manutenere`) + `security` + `onboarding`
- **Fallback chain**: creativo→costruire, anomalia→fixare, domanda→decidere, default→esplorare
- **Pipeline detection**: ≥3 stage + stato su file + consegna unica

### Coordinator (Layer 2)
- **Dispatcher FMA**: 25 agenti con rotazione per ruolo (verbi latini, emoji, citazioni)
- **State Machine**: Pipeline state machine con persistenza `state.json`, transizioni validate
- **Blackboard**: Artifact read/write JSON con file locks, no chat tra agenti
- **Budget Enforcement**: maxParallel=3, maxIter=10, maxConsecutiveFails=3; burst >3 solo con preflight

### Skills come Package (Layer 3)
- **Manifest Schema** (Zod): name, version, provides[], requires[], deps[], health{}, modelFit{}, barra{}
- **SkillRegistry**: `loadAll`, `get`, `healthCheck`, `modelFitCheck`
- **Model-Fit**: Enum loader locale (ComfyUI `/object_info/UnetLoaderGGUF`), calcolo costi (GB/VRAM/sec/dir)
- **Vendoring Engine**: `VendorEngine` + `vendor-skill.mjs` CLI; fetch → verify SPDX license → store → manifest update
- **Health Check**: `health-check.mjs` per skill (timeout 5s default)

### Gates come Contratti (Layer 4)
- **Visual Gate**: FE screenshot diff (pixelDiff + structuralSimilarity), evidence in `.mind/evidence/visual-gate/`
- **Contract Gate**: API contract verification vs OpenAPI spec
- **Security Gate**: Threat model + findings reproduction
- **Performance Gate**: Baseline vs current (budget enforcement)
- **Regression Gate**: Test suite before/after comparison
- **Evidence JSON**: Salvato in `.mind/evidence/<gate>/<run>.json`

### Barra come Schema YAML
- **Schema Zod**: `Criterion`, `AntiSlop`, `Rifiuto`, `BarraGlobal`, `BarraProject`, `MergedBarra`
- **Merger**: Project overrides global (criteria by id, antiSlop deep merge, rifiuti concatenati)
- **Validator**: `validateOutput(output, barra)` → `{pass, violations[]}` con check: method-declaration, show-dont-tell, anti-slop naming/phrases

### Metriche Built-in (Layer 5)
- **Collector**: In-memory + file persistence (JSON), flush periodico
- **8 Metriche**: routing_accuracy, skill_usage_rate, consecutive_no_skill, rejection_rate, gate_pass_rate, model_fit_accuracy, pipeline_duration_seconds, subagent_parallel_count
- **Reporter**: CLI dashboard ASCII + JSON export, alert thresholds
- **CLI**: `metrics-report.mjs --since 24h --format dashboard|json|alerts`

### Vendoring Engine
- **VendorEngine**: `fetch → verify SPDX license → store in reference/ → update manifest.requires`
- **CLI**: `vendor-skill <url> --skill <name>` (GitHub, npm, local)
- **Fonti**: GitHubSource, NpmSource, LocalSource
- **Output**: `skill/reference/<name>-vendored.md` con header (source, license, commit, date)

### Ecosystem Health Check
- **Skill**: `ecosystem-health-check` (preflight per `mind-system-sync` + init progetto)
- **Check**: Plugin V2 load, Context7 MCP, skill manifests, backup, divergenze post-sync, barra files
- **Output**: `HealthReport` strutturato con overall PASS/WARN/FAIL

### Onboarding Pipeline
- **Route**: `onboarding` (setup → digest → architecture → baseline-tests → first-task)
- **Trigger**: "primo lavoro su progetto nuovo" / "new project"

### Migrazione V3→V4
- **Script**: `scripts/migrate-v3-to-v4.mjs` (one-shot)
- **Actions**: git tag backup, genera manifest per skill, converte barra.md→yaml, aggiorna package.json plugin entry, crea health-check skill
- **Rollback**: `git checkout pre-v4-migration-<timestamp>`

## Bug Fixes
- Plugin V1 → V2: risolve "failed to load plugin" su Opencode V2
- Secret detection: regex per API keys (OpenAI, Anthropic, NVIDIA, GitHub, JWT, SSH, generic)
- Model-fit: usa enum loader locale (`UnetLoaderGGUF`), non `/models/*`
- State machine: pendingGate logic corretta (gate passa → lavoro → gate pending)
- Blackboard: file locks per concorrenza, versioning artifact
- Budget: burst >3 richiede preflight con proof file disgiunti

## Breaking Changes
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

## Migrazione
```bash
# 1. Backup automatico (git tag)
node scripts/migrate-v3-to-v4.mjs

# 2. Verifica
npm test
npx ecosystem-health-check
npx metrics-report --since 1h
```

## File Principali
```
.mind/
├── plugin/opencode-plugin-mind-v4.ts
├── router/ (types, classifiers, decision-tree, default-routes)
├── coordinator/ (dispatcher, state-machine, blackboard, budget)
├── skills/ (manifest-schema, registry, model-fit, vendor/)
├── gates/ (visual-gate, contract-gate, security-gate, performance-gate, regression-gate)
├── barra/ (schema, merger, validator, barra.yaml)
├── metrics/ (collector, reporter, schema)
├── skills/ecosystem-health-check/
scripts/
├── migrate-v3-to-v4.mjs
├── vendor-skill.mjs
└── metrics-report.mjs
tests/integration/v4-full-flow.test.ts
docs/architecture/v4-layers.md
```

## Verifica Post-Migrazione
```bash
npm test                    # 243/244 test pass (1 known flaky)
npx ecosystem-health-check  # PASS
npx metrics-report --since 1h
grep "mind-v4" package.json # plugin entry
```