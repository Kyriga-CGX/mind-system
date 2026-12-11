# Orchestrazione V4 — Architettura a Strati

## Overview

L'Orchestrazione V4 sostituisce l'architettura V3 (plugin V1, routing markdown, skill senza manifest) con un sistema tipizzato, verificabile e osservabile.

## 4 Strati

```
┌─────────────────────────────────────────────────────────────┐
│  LAYER 1: ROUTER (Decision Engine)                          │
│  • Decision tree tipizzato (non tabella markdown)           │
│  • Input: intent + context + barra + memory → Output: Route │
│  • Validazione schema (Zod) su ogni route                   │
│  • Metriche: routing_accuracy, latency, fallback_rate       │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  LAYER 2: COORDINATOR (Execution Engine)                    │
│  • Dispatch subagent (FMA + general + specialized)          │
│  • State machine per pipeline (state.json → stage → gate)   │
│  • Blackboard pattern: artifact read/write, no chat tra agenti
│  • Budget enforcement: max 3 parallel, 10 iter, 3 fail stop │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  LAYER 3: SKILLS (Capability Packages)                      │
│  • Ogni skill = package: manifest.json + SKILL.md + code    │
│  • Manifest: name, version, deps, provides, requires, health│
│  • Health check: `skill.health()` → {ok, latency, deps}     │
│  • Model-fit: enum loader locale, costi (GB/VRAM/sec/dir)   │
│  • Vendoring obbligatorio: nessun URL remoto come dipendenza │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  LAYER 4: GATES (Quality Contracts)                         │
│  • Barra = contratto formale (schema + criteri verificabili)│
│  • Visual gate (FE), Contract gate (API), Security gate,    │
│    Performance gate, Regression gate                        │
│  • Gate = funzione pura: (artifact, criteria) → {pass, evidence}
│  • Evidence stored in `.mind/evidence/<gate>/<run>.json`    │
└─────────────────────────────────────────────────────────────┘
```

## Componenti Chiave

### Plugin V2 Native (`opencode-plugin-mind-v4.ts`)
- Hook `prompt`: calcola la rotta (INTENT/STAGE/GATE) e registra il testo del prompt
- Hook `context`: inietta prefisso stabile + scheda rotta + barra distillata (model-visible)
- Hook `tool.execute.before`: enforce secrets, model-fit e completion guard (niente DONE senza evidenza)
- Hook `tool.execute.after`: registra tool usati e risultati dei gate
- Hook `experimental.idle`: persist skills-used, tool, gate e barra

### Router (`router/`)
- `types.ts`: Zod schemas per Intent, Stage, Gate, Budget, Route
- `classifiers.ts`: `classifyIntent`, `barraFilter`, `memoryBoost`
- `decision-tree.ts`: Funzione pura `decide(input) → Route`
- `default-routes.ts`: 10 intenti (8 base + security + onboarding)

### Coordinator (`coordinator/`)
- `dispatcher.ts`: FMA agents con rotazione per ruolo
- `state-machine.ts`: Pipeline state machine con persistenza
- `blackboard.ts`: Artifact read/write con file locks
- `budget.ts`: Enforcement maxParallel=3, maxIter=10, maxFails=3

### Skills (`skills/`)
- `manifest-schema.ts`: Zod schema per manifest.json
- `registry.ts`: SkillRegistry con loadAll, healthCheck, modelFitCheck
- `model-fit.ts`: Enum loader locale (ComfyUI `/object_info/`)
- `vendor/`: Vendoring engine obbligatorio

### Gates (`gates/`)
- `visual-gate.ts`: FE screenshot diff (pixel/structural)
- `contract-gate.ts`: API contract verification
- `security-gate.ts`: Threat model + findings reproduction
- `performance-gate.ts`: Baseline vs current
- `regression-gate.ts`: Test suite comparison

### Barra (`barra/`)
- `schema.ts`: Zod schema per barra.yaml (global + project)
- `merger.ts`: Merge global + project (explicit override)
- `validator.ts`: Validate output against barra criteria

### Metrics (`metrics/`)
- `collector.ts`: In-memory + file persistence
- `reporter.ts`: CLI dashboard + JSON export
- Built-in metrics: routing_accuracy, skill_usage_rate, consecutive_no_skill, rejection_rate, gate_pass_rate, model_fit_accuracy, pipeline_duration, subagent_parallel_count

## Vendoring Obbligatorio

Qualunque contenuto esterno utile viene **copiato in locale** (`skill/reference/<nome>-vendored.md`) con:
- Fonte (URL)
- Licenza (SPDX)
- Commit hash
- Data di vendoring

Nessun URL remoto come dipendenza operativa.

## Metriche Built-in

| Metrica | Soglia warning | Soglia critica |
|---------|----------------|----------------|
| routing_accuracy | < 90% | < 80% |
| skill_usage_rate | < 60% | < 40% |
| consecutive_no_skill | ≥ 3 | ≥ 5 |
| rejection_rate | > 20% | > 35% |
| gate_pass_rate | < 95% | < 90% |
| model_fit_accuracy | > 20% error | > 35% error |

## Flusso Dati

```
User Prompt
    ↓
Plugin: inject MIND_BARRA, MIND_ROUTE, MIND_LOOP
    ↓
Router: classifyIntent → barraFilter → memoryBoost → Route
    ↓
Coordinator: create StateMachine → dispatch Subagent (FMA)
    ↓
Subagent: execute with Skill → write Artifacts to Blackboard
    ↓
Gates: verify Artifacts → store Evidence
    ↓
Metrics: record Event → persist
    ↓
Barra: validate Output → violations?
    ↓
Done / Fix Loop
```

## Skill Manifest Example

```json
{
  "name": "mind-brainstorming",
  "version": "2.1.0",
  "description": "Design exploration before implementation",
  "provides": ["brainstorming", "spec-writing", "approach-comparison"],
  "requires": ["mind-memory", "question-tool"],
  "deps": [],
  "health": { "check": "health-check.mjs", "timeoutMs": 5000 },
  "modelFit": { "local": true, "enumLoader": "UnetLoaderGGUF", "costs": { "diskGB": 0, "vramMB": 0, "secPerCall": 2, "dir": "none" } },
  "barra": { "requires": ["method-declaration", "show-dont-tell"], "forbids": ["ai-slop-names", "template-defaults"] }
}
```

## FMA Agents

25 agenti con ruoli, verbi latini, emoji, citazioni:

| Ruolo | Personaggio | Verbo | Emoji |
|-------|-------------|-------|-------|
| Implementer | Edward Elric | aequiparo | ⚗️ |
| Support | Alphonse Elric | protego | 🛡️ |
| Heavy | Alex Louis Armstrong | fabricor | 💪 |
| Fast | Lan Fan | percurro | 🌀 |
| Fix | Winry Rockbell | calibro | 🔧 |
| Debug | Scar | disicio | 💥 |
| Research | Ling Yao | exploro | 🐉 |
| Optimize | Greed | accumulo | 💰 |
| Review | Roy Mustang | inuro | 🔥 |
| Verify | Riza Hawkeye | recenseo | 🎯 |
| Test | Izumi Curtis | exigo | 🌊 |
| Docs | Maes Hughes | adnoto | 📓 |
| Gate | Olivier Mira Armstrong | obsigno | ❄️ |
| Arch | Van Hohenheim | pondero | 🧭 |
| Forge | Sheska | compilo | 📚 |
| Adjudicate | King Bradley | dirimo | ⚔️ |

## Migrazione V3 → V4

Script: `scripts/migrate-v3-to-v4.mjs`
- Crea git tag `pre-v4-migration-<timestamp>`
- Genera `manifest.json` per ogni skill
- Converte `barra.md` → `barra.yaml`
- Aggiorna `package.json` plugin entry
- Crea `ecosystem-health-check` skill

## Health Check

Skill `ecosystem-health-check` verifica:
- Plugin V2 load
- Context7 MCP reachable
- Skill manifests validi
- Backup recente
- Divergenze post-sync = 0
- Barra files validi

## Metriche Dashboard

```
╔══════════════════════════════════════════════════════════════╗
║                    METRICS DASHBOARD                          ║
╠══════════════════════════════════════════════════════════════╣
║ Metric                          │ Value   │ Status  │ Thresh  ║
╠══════════════════════════════════════════════════════════════╣
║ routing_accuracy                │  95.00  │ ✅ ok    │ W:90 C:80 ║
║ skill_usage_rate                │  78.00  │ ✅ ok    │ W:60 C:40 ║
║ consecutive_no_skill            │   0.00  │ ✅ ok    │ W:3 C:5  ║
║ rejection_rate                  │  12.00  │ ✅ ok    │ W:20 C:35║
║ gate_pass_rate                  │  98.00  │ ✅ ok    │ W:95 C:90║
║ model_fit_accuracy              │   5.00  │ ✅ ok    │ W:20 C:35║
╚══════════════════════════════════════════════════════════════╝
```

CLI: `npx metrics-report --since 24h --format dashboard`