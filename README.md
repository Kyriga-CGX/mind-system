# mind Orchestration System — V4.0.0

> **Sistema di orchestrazione per agenti AI** — Architettura a 4 strati con skill pack videogiochi integrato.

[![Version](https://img.shields.io/badge/version-4.0.0-blue)](CHANGELOG.md)
[![License](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![Tests](https://img.shields.io/badge/tests-243%2F244%20pass-brightgreen)](#testing)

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

```bash
# Installa dipendenze
npm install

# Verifica health check
npx ecosystem-health-check

# Esegui test suite
npm test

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

## 📚 Documentazione

| File | Descrizione |
|------|-------------|
| [CHANGELOG.md](CHANGELOG.md) | Storico versioni |
| [docs/architecture/v4-layers.md](docs/architecture/v4-layers.md) | Architettura dettagliata V4 |
| [.mind/barra.md](.mind/barra.md) | Criteri qualità + rifiuti |
| [.mind/skills/mind-game-skills/router/SKILL.md](.mind/skills/mind-game-skills/router/SKILL.md) | Game Router |
| [.mind/skills/mind-game-skills/templates/SKILL.template.md](.mind/skills/mind-game-skills/templates/SKILL.template.md) | Template skill |

---

## 🏷️ Versioning & Release

```bash
# Tag V4.0.0
git tag V4.0.0
git push origin master --tags

# GitHub Release
gh release create V4.0.0 --title "V4.0.0" --notes-file CHANGELOG.md

# Discord Announce
node scripts/discord-announce.mjs --version 4.0.0 --project opencode-mind --post

# Processa coda Discord
node scripts/discord-announce.mjs --process-queue
```

---

## 🔗 Links

- **Repo**: https://github.com/Kyriga-CGX/mind-system
- **Release V4.0.0**: https://github.com/Kyriga-CGX/mind-system/releases/tag/V4.0.0
- **Issues**: https://github.com/Kyriga-CGX/mind-system/issues
- **Discord**: https://nemvy.cloud-gx.net/support

---

## 📄 License

MIT License — see [LICENSE](LICENSE) for details.

---

> **mind V4.0.0** — Architettura a strati, enforcement automatico, observability nativa, game skills pack integrato. Pronto per produzione.