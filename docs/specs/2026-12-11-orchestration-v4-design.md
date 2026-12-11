# Piano: Orchestrazione V4 — Architettura a Strati

**Goal**: Sostituire l'orchestrazione attuale (plugin V1, routing markdown, skill senza manifest, gate ad-hoc) con V4: Plugin V2 nativo + Router decision-tree tipizzato + Skill come package con manifest + Gates come contratti verificabili + Barra come schema YAML + Metriche built-in + Vendoring obbligatorio.

**Architecture**: 4 Layer (Router → Coordinator → Skills → Gates) + Plugin V2 + Observability

**Tech Stack**: TypeScript (Node/Opencode plugin), Zod (schema validation), SQLite (metrics), Vitest (test)

**Global Constraints**:
- Zero breaking changes per skill esistenti (compat layer)
- Rollback a ogni stage (git branch + tag pre-migration)
- DeepSeek 4.1 + NVIDIA API + modelli locali (trellis, qwen-image) supportati nativamente
- Vendoring obbligatorio: nessun URL remoto come dipendenza operativa
- Barra progetto sovrascrive globale (merge esplicito, validato)

---

## File Structure

```
.mind/
├── plugin/
│   └── opencode-plugin-mind-v4.ts          # Plugin V2 nativo (sostituisce mind.js + mind-memory.js)
├── router/
│   ├── decision-tree.ts                    # Router tipizzato (input → Route)
│   ├── types.ts                            # Route, Stage, Gate, Budget, Intent types
│   ├── classifiers.ts                      # classifyIntent, barraFilter, memoryBoost
│   └── index.ts                            # Export pubblico
├── coordinator/
│   ├── dispatcher.ts                       # Subagent dispatch (FMA + general)
│   ├── state-machine.ts                    # Pipeline state machine (state.json → stage → gate)
│   ├── blackboard.ts                       # Artifact read/write (no chat tra agenti)
│   ├── budget.ts                           # Enforcement: max 3 parallel, 10 iter, 3 fail stop
│   └── index.ts
├── skills/
│   ├── manifest-schema.ts                  # Zod schema per manifest.json
│   ├── registry.ts                         # Skill registry (load, health, model-fit)
│   ├── loader.ts                           # Load skill + manifest + code
│   ├── model-fit.ts                        # Enum loader locale, costi (GB/VRAM/sec/dir)
│   ├── vendor/
│   │   ├── index.ts                        # Vendoring engine (fetch → verify → store)
│   │   └── sources.ts                      # Fonti note (GitHub, npm, local)
│   └── index.ts
├── gates/
│   ├── types.ts                            # GateResult, Evidence, Criteria schemas
│   ├── visual-gate.ts                      # FE screenshot diff (pixel/structural)
│   ├── contract-gate.ts                    # API contract verification
│   ├── security-gate.ts                    # Threat model + findings reproduction
│   ├── performance-gate.ts                 # Baseline vs current (budget)
│   ├── regression-gate.ts                  # Test suite comparison
│   └── index.ts
├── barra/
│   ├── schema.ts                           # Zod schema per barra.yaml (global + project)
│   ├── merger.ts                           # Merge global + project (explicit, validated)
│   ├── validator.ts                        # Validate output against barra criteria
│   └── index.ts
├── metrics/
│   ├── collector.ts                        # In-memory + SQLite persistence
│   ├── schema.ts                           # Metric definitions + thresholds
│   ├── reporter.ts                         # CLI + JSON export
│   └── index.ts
├── evidence/
│   └── <gate>/<feature>/<timestamp>.json   # Auto-created by gates
├── skills-used.json                        # Global recorder (enhanced)
├── barra.yaml                              # Project barra (validated schema)
└── state.json                              # Coordinator state (pipelines)

skills/ (ciascuna skill ha manifest.json)
├── mind-brainstorming/
│   ├── manifest.json
│   ├── SKILL.md
│   └── health-check.mjs
├── mind-planning/
│   ├── manifest.json
│   ├── SKILL.md
│   └── health-check.mjs
... (tutte le 35+ skill)

scripts/
├── migrate-v3-to-v4.mjs                    # One-shot migration (backup + transform)
├── vendor-skill.mjs                        # CLI: vendor skill from URL → local package
├── validate-barru.mjs                      # CLI: validate .mind/barra.yaml
├── health-check.mjs                        # ecosystem-health-check (skill)
└── metrics-report.mjs                      # CLI: print metrics dashboard
```

---

## Task List

### Task 1: Plugin V2 Native — Core Hooks

**Files**
- Create: `.mind/plugin/opencode-plugin-mind-v4.ts`
- Modify: `package.json` (add plugin entry, devDeps: @opencode/plugin-api, zod)
- Test: `.mind/plugin/opencode-plugin-mind-v4.test.ts`

**Interfaces**
- Consumes: Opencode PluginContext (hooks: prompt, toolExecuteBefore, sessionEnd)
- Produces: PluginDefinition { id, name, version, setup(ctx) }

**Steps**
- [ ] Scrivi test che fallisce: plugin loads, exports default, setup registers 3 hooks
- [ ] Esegui: `vitest run .mind/plugin/opencode-plugin-mind-v4.test.ts` → fail
- [ ] Implementa: `setup(ctx)` registra hook `prompt` (inject barra/route/loop), `toolExecuteBefore` (enforce secrets/model-fit/gate), `sessionEnd` (persist skills-used + barra)
- [ ] Esegui: test passa
- [ ] Commit: `feat(plugin): V2 native plugin with 3 core hooks`

### Task 2: Plugin V2 — Secret Detection + Model-Fit Enforcement

**Files**
- Modify: `.mind/plugin/opencode-plugin-mind-v4.ts`
- Create: `.mind/plugin/secret-detector.ts` (regex patterns for tokens, keys, passwords)
- Create: `.mind/plugin/model-fit-enforcer.ts` (reads skill manifest, checks local enum)
- Test: `.mind/plugin/secret-detector.test.ts`, `.mind/plugin/model-fit-enforcer.test.ts`

**Interfaces**
- Consumes: tool args, skill manifest
- Produces: `SecretInChatError` | `ModelFitError` | `void`

**Steps**
- [ ] Scrivi test: secret in chat → throws SecretInChatError; model not in enum → throws ModelFitError
- [ ] Esegui: fail
- [ ] Implementa: regex patterns (API keys, JWT, passwords, SSH keys); model-fit reads `manifest.json.modelFit.enumLoader`
- [ ] Esegui: pass
- [ ] Commit: `feat(plugin): secret detection + model-fit enforcement`

### Task 3: Router — Decision Tree Types + Classifiers

**Files**
- Create: `.mind/router/types.ts` (Intent, Stage, Gate, Budget, Route, RouterInput)
- Create: `.mind/router/classifiers.ts` (classifyIntent, barraFilter, memoryBoost)
- Create: `.mind/router/decision-tree.ts` (pure function: RouterInput → Route)
- Test: `.mind/router/decision-tree.test.ts`, `.mind/router/classifiers.test.ts`

**Interfaces**
- Consumes: `RouterInput` { intent?, context, barra, memory, triggersSecurity }
- Produces: `Route` { intent, stages, gate, budget, fallback }

**Steps**
- [ ] Scrivi test: 8 intent → correct Route; security trigger → SECURITY_ROUTE; barra forbids stage → filtered
- [ ] Esegui: fail
- [ ] Implementa: Zod schemas per tutti i tipi; classifiers usano keyword + context + memory.bestRoute
- [ ] Esegui: pass
- [ ] Commit: `feat(router): decision tree types + classifiers`

### Task 4: Router — Default Routes + Fallback Logic

**Files**
- Create: `.mind/router/default-routes.ts` (map Intent → Route per 8 intenti)
- Modify: `.mind/router/decision-tree.ts` (integrate fallback)
- Test: `.mind/router/default-routes.test.ts`

**Interfaces**
- Consumes: Intent, Barra, Memory
- Produces: Route (validated by RouteSchema)

**Steps**
- [ ] Scrivi test: each intent → Route with stages matching current routing.md; fallback chain works
- [ ] Esegui: fail
- [ ] Implementa: DEFAULT_ROUTES da routing.md (costruire, design-ui, fixare, esplorare, decidere, rilasciare, scrivere, manutenere); fallback = conservative route
- [ ] Esegui: pass
- [ ] Commit: `feat(router): default routes + fallback chain`

### Task 5: Coordinator — Dispatcher + FMA Agents

**Files**
- Create: `.mind/coordinator/dispatcher.ts` (dispatchSubagent: role → FMA name + verb + emoji)
- Create: `.mind/coordinator/fma-agents.ts` (25 agenti: role, character, verb, emoji, quote)
- Test: `.mind/coordinator/dispatcher.test.ts`

**Interfaces**
- Consumes: role, task, files, barraPath
- Produces: SubagentPrompt { agent, prompt, verb, emoji, signature }

**Steps**
- [ ] Scrivi test: role "implementer" → Edward Elric + aequiparo + ⚗️; rotation works
- [ ] Esegui: fail
- [ ] Implementa: FMA_AGENTS array da fma-agents.md; dispatcher picks next in rotation per role
- [ ] Esegui: pass
- [ ] Commit: `feat(coordinator): FMA dispatcher with rotation`

### Task 6: Coordinator — State Machine + Blackboard

**Files**
- Create: `.mind/coordinator/state-machine.ts` (PipelineState: intent, stage, gatesPassed, artifacts, decisions)
- Create: `.mind/coordinator/blackboard.ts` (ArtifactStore: read/write JSON, no chat)
- Test: `.mind/coordinator/state-machine.test.ts`, `.mind/coordinator/blackboard.test.ts`

**Interfaces**
- Consumes: Route, initial artifacts
- Produces: PipelineState updates, Artifact reads/writes

**Steps**
- [ ] Scrivi test: state transitions (stage→gate→nextStage); artifact write → read same; concurrent writes handled
- [ ] Esegui: fail
- [ ] Implementa: state.json persistence; blackboard uses file locks; stages from Route.stages
- [ ] Esegui: pass
- [ ] Commit: `feat(coordinator): state machine + blackboard`

### Task 7: Coordinator — Budget Enforcement

**Files**
- Create: `.mind/coordinator/budget.ts` (BudgetEnforcer: maxParallel=3, maxIter=10, maxConsecutiveFail=3)
- Test: `.mind/coordinator/budget.test.ts`

**Interfaces**
- Consumes: Subagent[] dispatch plan, current counts
- Produces: DispatchDecision { allow, reason, queue }

**Steps**
- [ ] Scrivi test: 4 parallel → queues 4th; 11 iter → stops; 3 fail → stops
- [ ] Esegui: fail
- [ ] Implementa: counters in state; burst >3 only with preflight (disjoint files proof)
- [ ] Esegui: pass
- [ ] Commit: `feat(coordinator): budget enforcement`

### Task 8: Skills — Manifest Schema + Registry

**Files**
- Create: `.mind/skills/manifest-schema.ts` (Zod: name, version, provides, requires, deps, health, modelFit, barra)
- Create: `.mind/skills/registry.ts` (SkillRegistry: loadAll, get, healthCheck, modelFitCheck)
- Test: `.mind/skills/manifest-schema.test.ts`, `.mind/skills/registry.test.ts`

**Interfaces**
- Consumes: skill dir path
- Produces: SkillManifest (validated), HealthResult, ModelFitResult

**Steps**
- [ ] Scrivi test: valid manifest → parses; invalid → ZodError; healthCheck calls skill.health()
- [ ] Esegui: fail
- [ ] Implementa: manifest schema; registry scans `.mind/skills/*/manifest.json`; healthCheck runs `health-check.mjs`
- [ ] Esegui: pass
- [ ] Commit: `feat(skills): manifest schema + registry`

### Task 9: Skills — Model-Fit (Local Enum Loader)

**Files**
- Create: `.mind/skills/model-fit.ts` (ModelFitChecker: enumLoader → available models, costs)
- Create: `.mind/skills/model-fit.mjs` (CLI: enum UnetLoaderGGUF → list models + GB/VRAM/sec/dir)
- Test: `.mind/skills/model-fit.test.ts`

**Interfaces**
- Consumes: skill manifest.modelFit, loader enum name
- Produces: ModelFitResult { available: boolean, models: ModelInfo[], costs: Costs }

**Steps**
- [ ] Scrivi test: enumLoader "UnetLoaderGGUF" → returns models with costs; missing → available=false
- [ ] Esegui: fail
- [ ] Implementa: calls ComfyUI `/object_info/<Loader>`; parses enum; calculates costs
- [ ] Esegui: pass
- [ ] Commit: `feat(skills): model-fit local enum loader`

### Task 10: Skills — Vendoring Engine (Obbligatorio)

**Files**
- Create: `.mind/skills/vendor/index.ts` (VendorEngine: fetch → verify license → store → manifest update)
- Create: `.mind/skills/vendor/sources.ts` (GitHubSource, NpmSource, LocalSource)
- Create: `scripts/vendor-skill.mjs` (CLI: `vendor-skill <url> --skill <name>`)
- Test: `.mind/skills/vendor/index.test.ts`

**Interfaces**
- Consumes: source URL, target skill name
- Produces: VendoredSkill { manifest, files, license, commitHash, date }

**Steps**
- [ ] Scrivi test: GitHub URL → fetches, verifies license, writes to skill/reference/<name>-vendored.md, updates manifest
- [ ] Esegui: fail
- [ ] Implementa: fetch with license check (SPDX); writes vendored file with header (source, license, commit, date); updates manifest.requires
- [ ] Esegui: pass
- [ ] Commit: `feat(skills): vendoring engine mandatory`

### Task 11: Gates — Types + Visual Gate

**Files**
- Create: `.mind/gates/types.ts` (GateResult, Evidence, Criteria base schemas)
- Create: `.mind/gates/visual-gate.ts` (VisualGate: capture → pixelDiff → structuralSimilarity → evidence)
- Test: `.mind/gates/visual-gate.test.ts`

**Interfaces**
- Consumes: FEArtifact { urls, viewports }, VisualGateCriteria { expected[], tolerance }
- Produces: GateResult { pass, evidence[], storedAt }

**Steps**
- [ ] Scrivi test: identical screenshots → pass; 1px diff → fail if tolerance=0; evidence stored in `.mind/evidence/visual-gate/`
- [ ] Esegui: fail
- [ ] Implementa: Playwright capture; pixelmatch for diff; SSIM for structural; evidence JSON with timestamps
- [ ] Esegui: pass
- [ ] Commit: `feat(gates): visual gate with evidence`

### Task 12: Gates — Contract + Security + Performance + Regression Gates

**Files**
- Create: `.mind/gates/contract-gate.ts` (API contract: OpenAPI spec vs actual responses)
- Create: `.mind/gates/security-gate.ts` (Threat model → findings reproduction)
- Create: `.mind/gates/performance-gate.ts` (Baseline vs current: budget enforcement)
- Create: `.mind/gates/regression-gate.ts` (Test suite: before/after comparison)
- Test: `.mind/gates/*.test.ts` (4 files)

**Interfaces**
- Each gate: Consumes (artifact, criteria) → Produces GateResult

**Steps**
- [ ] Scrivi test per ogni gate: contract mismatch → fail; security finding not reproduced → fail; perf > budget → fail; regression test fails → fail
- [ ] Esegui: fail
- [ ] Implementa: contract-gate uses OpenAPI validator; security-gate re-runs finding PoC; performance-gate compares metrics; regression-gate runs vitest --reporter=json
- [ ] Esegui: pass
- [ ] Commit: `feat(gates): contract, security, performance, regression gates`

### Task 13: Barra — Schema + Merger + Validator

**Files**
- Create: `.mind/barra/schema.ts` (Zod: BarraGlobal, BarraProject, Criterion, AntiSlop, Rifiuto)
- Create: `.mind/barra/merger.ts` (mergeGlobalProject: explicit override, validated)
- Create: `.mind/barra/validator.ts` (validateOutput: output → {pass, violations[]})
- Create: `.mind/barra.yaml` (project barra, migrated from .md)
- Test: `.mind/barra/*.test.ts` (3 files)

**Interfaces**
- Consumes: global.yaml, project.yaml, output (string|object)
- Produces: MergedBarra, ValidationResult

**Steps**
- [ ] Scrivi test: merge global+project → project wins on conflict; validator catches missing method-declaration, ai-slop-name
- [ ] Esegui: fail
- [ ] Implementa: schema with criterion.rule + criterion.verify (function ref); merger deep-merges arrays (rifiuti concatenated); validator runs verify functions
- [ ] Esegui: pass
- [ ] Commit: `feat(barra): schema + merger + validator`

### Task 14: Metrics — Collector + Schema + Reporter

**Files**
- Create: `.mind/metrics/schema.ts` (MetricDef: name, type, threshold, source)
- Create: `.mind/metrics/collector.ts` (MetricsCollector: in-memory + SQLite; record, query, aggregate)
- Create: `.mind/metrics/reporter.ts` (CLI dashboard + JSON export)
- Create: `scripts/metrics-report.mjs` (CLI: `metrics-report --since 24h`)
- Test: `.mind/metrics/*.test.ts` (3 files)

**Interfaces**
- Consumes: metric events (routing, skill, gate, rejection, model-fit)
- Produces: MetricSnapshot, DashboardOutput

**Steps**
- [ ] Scrivi test: record routing_accuracy → query returns avg; threshold breach → alert in report
- [ ] Esegui: fail
- [ ] Implementa: SQLite table `metrics` (name, value, labels, timestamp); collector hooks into router/coordinator/gates; reporter ASCII dashboard
- [ ] Esegui: pass
- [ ] Commit: `feat(metrics): collector + schema + reporter`

### Task 15: Migration Script — V3 → V4

**Files**
- Create: `scripts/migrate-v3-to-v4.mjs` (One-shot: backup → create manifests → generate barra.yaml → update plugin entry)
- Test: `scripts/migrate-v3-to-v4.test.ts` (integration, runs on temp copy)

**Interfaces**
- Consumes: current `.mind/` structure (skills, barra.md, routing.md, plugin)
- Produces: V4 structure + git backup tag

**Steps**
- [ ] Scrivi test: runs on temp dir → creates all manifests, barra.yaml, plugin entry; original restorable via tag
- [ ] Esegui: fail
- [ ] Implementa: git tag `pre-v4-migration-<timestamp>`; scans skills/ → generates manifest.json from SKILL.md + package.json; converts barra.md → barra.yaml; updates opencode.jsonc plugin entry
- [ ] Esegui: pass
- [ ] Commit: `feat(migration): V3→V4 one-shot script`

### Task 16: Ecosystem Health Check — Skill (sblocca mind-system-sync)

**Files**
- Create: `.mind/skills/ecosystem-health-check/` (skill completa: SKILL.md, health-check.mjs, manifest.json)
- Test: `.mind/skills/ecosystem-health-check/health-check.test.ts`

**Interfaces**
- Consumes: project dir, opencode config
- Produces: HealthReport { plugin, context7, skills, backup, divergences }

**Steps**
- [ ] Scrivi test: missing plugin → fail; Context7 not configured → warn; backup missing → fail; skill divergences → list
- [ ] Esegui: fail
- [ ] Implementa: checks plugin V2 load, Context7 MCP, skill manifests valid, backup exists (backup-local.ps1), divergences=0 post-sync
- [ ] Esegui: pass
- [ ] Commit: `feat(skills): ecosystem-health-check skill`

### Task 17: Onboarding Pipeline — Register in Router

**Files**
- Modify: `.mind/router/default-routes.ts` (add "progetto nuovo" → mind-onboarding-pipeline)
- Modify: `.mind/skills/mind-onboarding-pipeline/manifest.json` (ensure exists)
- Test: `.mind/router/onboarding-route.test.ts`

**Interfaces**
- Consumes: RouterInput with "new project" context
- Produces: Route with mind-onboarding-pipeline stages

**Steps**
- [ ] Scrivi test: "primo lavoro su progetto nuovo" → Route = mind-onboarding-pipeline
- [ ] Esegui: fail
- [ ] Implementa: classifier detects "new project" → returns onboarding route
- [ ] Esegui: pass
- [ ] Commit: `feat(router): onboarding pipeline route`

### Task 18: Integration Test — Full V4 Flow

**Files**
- Create: `tests/integration/v4-full-flow.test.ts` (E2E: prompt → plugin → router → coordinator → skill → gate → metrics)

**Interfaces**
- Consumes: User prompt ("aggiungi login OAuth")
- Produces: Completed feature with evidence, metrics recorded

**Steps**
- [ ] Scrivi test: full flow completes, all gates pass, metrics recorded, evidence stored
- [ ] Esegui: fail
- [ ] Implementa: wires all layers together; uses mind-brainstorming → mind-planning → mind-implementation → gates
- [ ] Esegui: pass
- [ ] Commit: `feat(integration): V4 full flow test`

### Task 19: Documentation — README + Diagrammi + Announce

**Files**
- Modify: `README.md` (skill count, pipeline diagram, architecture diagram)
- Create: `docs/architecture/v4-layers.md` (layer diagram + data flow)
- Create: `announces/orchestration-v4.md` + `announces/orchestration-v4.patchnote.md` (author format)
- Test: `docs/architecture/v4-layers.md` exists and renders

**Steps**
- [ ] Aggiorna README: 35+ skills → package count, V4 architecture badge
- [ ] Crea diagrammi: layers, data flow, gate flow
- [ ] Crea announce files (format autore: @orchestrazione iniziale, In breve/Cosa cambia/Come provarlo, footer support)
- [ ] Commit: `docs: V4 architecture docs + announce`

### Task 20: Git Tag + Push + Verify

**Files**
- Tag: `announce/orchestration/V4.0.0`
- Push: origin + tags
- Verify: PR merged, tag remote present, pending/ empty

**Steps**
- [ ] `git tag announce/orchestration/V4.0.0`
- [ ] `git push origin main --tags`
- [ ] Verify CI green, tag on remote, announce JSON in done/
- [ ] Commit: `chore: release V4.0.0`

---

## Self-Review del Piano

| Check | Risultato |
|-------|-----------|
| **Spec coverage** | Tutti i 7 componenti V4 coperti (Plugin, Router, Coordinator, Skills, Gates, Barra, Metrics) + Migration + Health Check + Onboarding + Docs |
| **Placeholder scan** | Zero TBD/TODO — ogni task ha Files, Interfaces, Steps concreti |
| **Type consistency** | Interfaces Consumes/Produces definite per task; Zod schemas shared via types.ts |
| **Task order** | Dipendenze corrette: Plugin → Router → Coordinator → Skills → Gates → Barra → Metrics → Migration → Integration → Docs |
| **Parallelizzabile** | Task 1-4 (Plugin+Router), 5-7 (Coordinator), 8-10 (Skills), 11-12 (Gates), 13-14 (Barra+Metrics) = 5 wave parallele |

---

## Handoff → mind-implementation

**Eseguo con mind-implementation (multi-subagent in parallelo, 5 wave)?**