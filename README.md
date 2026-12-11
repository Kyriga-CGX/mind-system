# mind Orchestration System — V4.0.0

> **Sistema di orchestrazione per agenti AI** — Architettura a 4 strati con skill pack videogiochi integrato.

[![Version](https://img.shields.io/badge/version-4.0.0-blue)](CHANGELOG.md)
[![License](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![Tests](https://img.shields.io/badge/tests-243%2F244%20pass-brightgreen)](CHANGELOG.md#testing)
[![Node](https://img.shields.io/badge/node-%3E%3D18.0.0-green)](package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0+-blue)](tsconfig.json)

---

## 🎯 Overview

`mind` è un **sistema di orchestrazione per agenti AI** che struttura il lavoro in layer separati, garantendo routing corretto, enforcement automatico, observability nativa e qualità verificabile.

**Nuovo in V4:** Architettura a 4 strati + Game Skills Pack integrato (79 skill per 12 engine).

---

## 🏗️ Architettura V4 — 4 Layer

```
┌─────────────────────────────────────────────────────────────────────┐
│ LAYER 1: ROUTER (Decision Engine)                                   │
│ • Decision tree tipizzato (Zod) — 10 intenti                        │
│ • Classifiers: classifyIntent, barraFilter, memoryBoost             │
│ • Fallback chain: creativo→costruire, anomalia→fixare, ...         │
└─────────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────────┐
│ LAYER 2: COORDINATOR (Execution Engine)                             │
│ • FMA Dispatcher: 25 agenti con rotazione per ruolo                 │
│ • State Machine: pipeline con state.json + transizioni validate     │
│ • Blackboard: artifact read/write JSON + file locks                 │
│ • Budget: max 3 parallel, 10 iter, 3 fail stop                     │
└─────────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────────┐
│ LAYER 3: SKILLS (Capability Packages)                               │
│ • Manifest Zod: name, version, provides[], requires[], health{}    │
│ • Registry: loadAll, healthCheck, modelFitCheck                    │
│ • Model-Fit: enum loader locale (ComfyUI /object_info/)            │
│ • Vendoring: vendor-skill CLI, SPDX license check                  │
└─────────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────────┐
│ LAYER 4: GATES + BARRA + METRICS (Quality Contracts)               │
│ • Gates: Visual, Contract, Security, Performance, Regression       │
│ • Barra: Schema YAML Zod, merger esplicito, validator automatico   │
│ • Metrics: 8 metriche built-in, collector + reporter CLI           │
└─────────────────────────────────────────────────────────────────────┘
```

---

## 🎮 Game Skills Pack (Integrato)

**79 skill per 12 engine** in `.mind/skills/mind-game-skills/`:

| Categoria | Engine/Skill | Count |
|-----------|--------------|-------|
| **Engine** | Godot, Unity, Unreal, Ebitengine, Web (Phaser/Pixi/three.js), Bevy, Roblox, Defold, LÖVE, pygame-ce | ~50 |
| **Discipline** | Physics, AI, Audio, Networking, Shaders, UI/UX, VFX, Procedural, Animation, Collision, Math | 11 |
| **Generi** | Platformer, RPG, Shooter, Roguelike, Survival, Card, Rhythm, Horror, Metroidvania | 8 |
| **Workflow** | Prototyping, Game Jam, Shipping, CI/CD | 4 |

**Struttura skill:**
```
.mind/skills/mind-game-skills/
├── router/                 # Game Router (engine/genre/discipline detection)
├── skills/
│   ├── godot/              # 15 skill (core, 2d, 3d, signals, headless-testing, ...)
│   ├── unity/              # 18 skill (core, 2d, 3d, ecs-dots, addressables, ...)
│   ├── unreal/             # 12 skill (core, cpp-gas, blueprints, niagara, ...)
│   ├── disciplines/        # 11 skill cross-engine
│   ├── genres/             # 8 skill per genere
│   └── workflows/          # 4 skill (prototyping, game-jam, shipping, ci-cd)
├── templates/              # SKILL.template.md
├── scripts/                # validate-skills.py, run-trigger-evals.py, migrate-v1-to-v2.mjs
└── references/             # 20+ file (engine-adapters, VERSION-SUPPORT, blender, asset-provenienza, ...)
```

---

## 🔧 Plugin V2 Native

`opencode-plugin-mind-v4.ts` — 3 hook:

| Hook | Funzione |
|------|----------|
| `prompt` | Inject `MIND_BARRA` (global+project), `MIND_ROUTE`, `MIND_LOOP` |
| `tool.execute.before` | Secret detection (regex), Model-fit (ComfyUI enum), Gate stub |
| `experimental.idle` | Persist skills-used + barra su session end |

---

## 🎯 8 Intent Principali

| Intent | Descrizione | Pipeline? |
|--------|-------------|-----------|
| `costruire` | Feature UI+BE+integrazione | ✅ |
| `design-ui` | UI/UX, redesign, icona/marchio | ✅ (Design Track) |
| `fixare` | Bug, comportamento inatteso | ❌ (singola) |
| `esplorare` | Capire codice, onboarding | ❌ (read-only) |
| `decidere` | Architettura, libreria, strategia | ❌ (consult → ADR) |
| `rilasciare` | Release, deploy, incidente | ❌ (singola) |
| `scrivere` | Docs, copy, i18n, dati | ❌ (singola) |
| `manutenere` | Sistema mind (sync, forge, eval) | ❌ (singola) |
| `security` | Auth, dati sensibili, pagamenti | ✅ |
| `onboarding` | Setup progetto nuovo | ✅ |

---

## 🚀 Quick Start

### Prerequisiti
- Node.js ≥ 18.0.0
- npm ≥ 9.0.0
- Git ≥ 2.30

### Installazione
```bash
# Clone repo
git clone https://github.com/Kyriga-CGX/mind-system.git
cd mind-system

# Installa dipendenze
npm install

# Verifica health check
npx ecosystem-health-check

# Esegui test suite
npm test
```

### Primo utilizzo
```bash
# Metrics dashboard
npx metrics-report --since 24h

# Vendoring skill esterna
npx vendor-skill https://github.com/user/repo --skill mind-new-skill

# Migrazione V3→V4
node scripts/migrate-v3-to-v4.mjs
```

---

## 📋 Comandi Utili

| Comando | Descrizione |
|---------|-------------|
| `npm test` | Test suite completa (243/244 pass) |
| `npm run lint` | Lint + typecheck |
| `npx ecosystem-health-check` | Preflight sync + init progetto |
| `npx metrics-report --since 24h` | Dashboard metriche |
| `npx vendor-skill <url> --skill <name>` | Vendoring skill esterna |
| `node scripts/discord-announce.mjs --process-queue` | Processa coda Discord |
| `node scripts/migrate-v3-to-v4.mjs` | Migrazione V3→V4 one-shot |

---

## 📁 Struttura Progetto

```
.
├── .mind/
│   ├── plugin/opencode-plugin-mind-v4.ts    # Plugin V2 nativo
│   ├── router/                              # Router tipizzato (Zod)
│   ├── coordinator/                         # FMA dispatcher, state machine, budget
│   ├── skills/                              # Skill packages + mind-game-skills/
│   ├── gates/                               # Visual, Contract, Security, Performance, Regression
│   ├── barra/                               # Schema YAML Zod, merger, validator
│   ├── metrics/                             # Collector + reporter CLI
│   ├── skills/mind-game-skills/             # Game Skills Pack (79 skill)
│   ├── barra.yaml                           # Config qualità progetto
│   └── sdd/orchestration-v4/                # Ledger implementazione
├── scripts/                                 # discord-announce, migrate, vendor-skill, metrics-report
├── docs/architecture/                       # Architettura V4 docs
├── announces/                               # Release notes + patchnotes
├── tests/integration/                       # Integration tests
├── CHANGELOG.md                             # Storico versioni
├── VERSION                                  # Versione corrente
├── package.json
└── tsconfig.json
```

---

## 📚 Documentazione

| File | Descrizione |
|------|-------------|
| [CHANGELOG.md](CHANGELOG.md) | Storico versioni completo |
| [docs/architecture/v4-layers.md](docs/architecture/v4-layers.md) | Architettura dettagliata V4 |
| [.mind/barra.md](.mind/barra.md) | Criteri qualità + rifiuti |
| [.mind/skills/mind-game-skills/router/SKILL.md](.mind/skills/mind-game-skills/router/SKILL.md) | Game Router |
| [.mind/skills/mind-game-skills/templates/SKILL.template.md](.mind/skills/mind-game-skills/templates/SKILL.template.md) | Template skill |

---

## 🎮 Game Development

### Quick Start: Nuovo Gioco
```bash
# 1. Health check
npx ecosystem-health-check

# 2. Onboarding progetto
# Il router rileva "nuovo progetto" → carica skill onboarding

# 3. Sviluppo
# mind-game-pipeline: Brief → Verb/Combat → Feel → Loop → Direction → UI/UX → Slice → Content → Test → Build
```

### Skill Pack Structure
```
.mind/skills/mind-game-skills/
├── router/                     # Game Router
├── skills/
│   ├── godot/ (15 skill)       # core, 2d, 3d, signals, headless-testing, 2d-topdown, ...
│   ├── unity/ (18 skill)       # core, 2d, 3d, ecs-dots, addressables, input-system, ...
│   ├── unreal/ (12 skill)      # core, cpp-gas, blueprints, niagara, blueprints, umg, ...
│   ├── disciplines/ (11)       # physics, ai, audio, networking, shaders, ui-ux, vfx, procedural, animation, collision, math
│   ├── genres/ (8)             # platformer, rpg, shooter, roguelike, survival, card, rhythm, horror
│   └── workflows/ (4)          # prototyping, game-jam, shipping, ci-cd
├── templates/SKILL.template.md
├── scripts/validate-skills.py
└── references/ (20+ files)
```

---

## 🔧 Configuration

### Environment Variables (`.env`)
```bash
# Discord webhooks (per announce)
DISCORD_WEBHOOK_ANNOUNCE=https://discord.com/api/webhooks/...
DISCORD_WEBHOOK_PATCHNOTES=https://discord.com/api/webhooks/...

# Discord role ID per mention
DISCORD_ROLE_ID=1575272897583386755

# ComfyUI per model-fit
COMFYUI_BASE_URL=http://127.0.0.1:8188

# Context7 MCP
CONTEXT7_API_KEY=...

# OpenAI API
OPENAI_API_KEY=...

# Supermemory
SUPERMEMORY_API_KEY=...
```

### Barra Progetto (`.mind/barra.yaml`)
```yaml
version: 4
global:
  criteria:
    - id: "unexpected-choice"
      rule: "output must contain a decision no template would make"
      verify: "llm-judge"
    - id: "noise-removal"
      rule: "remove detail -> if reaction unchanged, was noise"
      verify: "ablation-test"
  antiSlop:
    naming: "stop-slop/references/naming.md"
    docs: "no 'Comprehensive Guide', no 'In today's digital world'"
    microcopy: "no 'Ops!', no poetic empty states"
project:
  criteria:
    - id: "15m-identification"
      rule: "screenshot at 15m, no badge, 3/3 name model"
      verify: "human-eval"
  antiSlop: {}
  rifiuti: []
```

---

## 📊 Metriche & Observability

### 8 Metriche Built-in
| Metrica | Tipo | Soglia Warning | Soglia Critica |
|---------|------|----------------|----------------|
| `routing_accuracy` | gauge | < 90% | < 80% |
| `skill_usage_rate` | gauge | < 60% | < 40% |
| `consecutive_no_skill` | counter | ≥ 3 | ≥ 5 |
| `rejection_rate` | gauge | > 20% | > 35% |
| `gate_pass_rate` | gauge | < 95% | < 90% |
| `model_fit_accuracy` | gauge | > 20% error | > 35% error |
| `pipeline_duration_seconds` | histogram | — | — |
| `subagent_parallel_count` | gauge | > 3 | > 4 |

### Dashboard CLI
```bash
# Dashboard ASCII
npx metrics-report --since 24h

# JSON export
npx metrics-report --since 24h --format json

# Alerts only
npx metrics-report --since 24h --format alerts
```

---

## 🔄 Versioning & Release

### Semantic Versioning
```
MAJOR.MINOR.PATCH[-suffix]
```

### Release Process
```bash
# 1. Update VERSION
echo "4.1.0" > VERSION

# 2. Update CHANGELOG.md
# (add entry under ## [4.1.0] - YYYY-MM-DD)

# 3. Commit & Tag
git add VERSION CHANGELOG.md
git commit -m "chore: release 4.1.0"
git tag V4.1.0
git push origin master --tags

# 4. GitHub Release
gh release create V4.1.0 --title "V4.1.0" --notes-file CHANGELOG.md

# 5. Discord Announce
node scripts/discord-announce.mjs --version 4.1.0 --project mind-system --post

# 6. Processa coda Discord
node scripts/discord-announce.mjs --process-queue
```

---

## 🧪 Testing

```bash
# Test suite completa
npm test

# Solo validazione skill
cd .mind/skills/mind-game-skills && python scripts/validate-skills.py

# Trigger evals
cd .mind/skills/mind-game-skills && python scripts/run-trigger-evals.py --check-missing

# Solo integration tests
npm test -- tests/integration/
```

### Coverage
- **243/244 test pass** (1 flaky noto in state-machine)
- **Validator**: OK
- **Trigger evals**: Router coverage OK

---

## 🤝 Contributing

### Skill Development
```bash
# 1. Usa template
cp .mind/skills/mind-game-skills/templates/SKILL.template.md \
   .mind/skills/mind-game-skills/skills/<category>/<skill-name>/SKILL.md

# 2. Sviluppa skill
# - Frontmatter: name, description
# - ## When to Use table
# - ## Workflow steps
# - ## Gotchas (symptom/cause/fix)
# - ## Version Notes
# - ## Checklist

# 3. Valida
python scripts/validate-skills.py --strict

# 4. Trigger evals
python scripts/run-trigger-evals.py --check-missing
```

### PR Guidelines
- Conventional commits: `feat(core): ...`, `fix(router): ...`, `docs: ...`
- Max 500 righe per SKILL.md
- `## Gotchas` obbligatorio
- `## Version notes` datato
- Test passano (`npm test`)

---

## 📄 License

MIT License — see [LICENSE](LICENSE) for details.

---

## 🔗 Links

- **Repo**: https://github.com/Kyriga-CGX/mind-system
- **Release V4.0.0**: https://github.com/Kyriga-CGX/mind-system/releases/tag/V4.0.0
- **Issues**: https://github.com/Kyriga-CGX/mind-system/issues
- **Discord**: https://nemvy.cloud-gx.net/support
- **Docs**: https://github.com/Kyriga-CGX/mind-system/tree/master/docs

---

> **mind V4.0.0** — Architettura a strati, enforcement automatico, observability nativa, game skills pack integrato. Pronto per produzione.