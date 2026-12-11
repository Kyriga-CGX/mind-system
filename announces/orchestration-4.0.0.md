# Orchestrazione V4 — Architettura a Strati

**Versione**: 4.0.0  
**Data**: 2026-12-11  
**Autore**: @orchestrazione iniziale  

## In breve

L'Orchestrazione V4 sostituisce l'architettura V3 (plugin V1, routing markdown, skill senza manifest) con un sistema **tipizzato, verificabile e osservabile** basato su 4 strati: Router → Coordinator → Skills → Gates.

## Cosa cambia

### Nuovo
- **Plugin V2 nativo** (`opencode-plugin-mind-v4.ts`) — sostituisce `mind.js` + `mind-memory.js` (erano V1 su piattaforma V2)
- **Router tipizzato** — Decision tree con Zod, non tabella markdown; 10 intenti (8 base + security + onboarding)
- **Skill come package** — Ogni skill ha `manifest.json` (Zod), health check, model-fit, vendoring obbligatorio
- **Gates come contratti** — Visual, Contract, Security, Performance, Regression gates con evidence JSON
- **Barra come schema YAML** — Merge global+project esplicito, validator automatico
- **Metriche built-in** — 8 metriche con soglie, dashboard CLI + JSON
- **Vendoring engine** — `vendor-skill <url> --skill <name>` per copiare dipendenze esterne in locale
- **Ecosystem health check** — Skill `ecosystem-health-check` per preflight sync e init progetto
- **Onboarding pipeline** — Route `onboarding` per setup guidato nuovi progetti

### Migliorato
- **Coordinator** — State machine + Blackboard + Budget enforcement (max 3 parallel, 10 iter, 3 fail stop)
- **FMA Agents** — 25 agenti con rotazione per ruolo, verbi latini, emoji
- **Barra** — Schema YAML + merger esplicito + validator automatico
- **Metrics** — Collector in-memory + file, dashboard CLI + JSON, alert thresholds

### Rimosso
- Plugin V1 (`mind.js`, `mind-memory.js`) — non compatibili con Opencode V2
- Routing tabella markdown — sostituito da decision tree tipizzato
- Skill senza manifest — ora ogni skill ha `manifest.json` validato
- URL remoti come dipendenze — vendoring obbligatorio

## Come provarlo

```bash
# Installa dipendenze
npm install

# Esegui test
npm test

# Health check ecosistema
npx ecosystem-health-check

# Metrics dashboard
npx metrics-report --since 24h

# Vendoring skill esterna
npx vendor-skill https://github.com/user/repo --skill mind-new-skill

# Migrazione V3→V4 (one-shot)
node scripts/migrate-v3-to-v4.mjs
```

## File principali

| File | Descrizione |
|------|-------------|
| `.mind/plugin/opencode-plugin-mind-v4.ts` | Plugin V2 nativo (3 hook) |
| `.mind/router/` | Router tipizzato (types, classifiers, decision-tree, default-routes) |
| `.mind/coordinator/` | Coordinator (dispatcher, state-machine, blackboard, budget) |
| `.mind/skills/*/manifest.json` | Manifest per skill (Zod) |
| `.mind/gates/` | Gates: visual, contract, security, performance, regression |
| `.mind/barra/` | Barra schema, merger, validator |
| `.mind/metrics/` | Collector, reporter, schema |
| `.mind/skills/ecosystem-health-check/` | Health check skill |
| `scripts/migrate-v3-to-v4.mjs` | Migrazione one-shot V3→V4 |
| `scripts/vendor-skill.mjs` | CLI vendoring |
| `scripts/metrics-report.mjs` | CLI metrics dashboard |

## Migrazione da V3

Esegui lo script di migrazione (crea git tag di backup):

```bash
node scripts/migrate-v3-to-v4.mjs
```

Lo script:
1. Crea git tag `pre-v4-migration-<timestamp>`
2. Genera `manifest.json` per ogni skill in `.mind/skills/`
3. Converte `barra.md` → `barra.yaml`
4. Aggiorna `package.json` con plugin entry `.mind/plugin/opencode-plugin-mind-v4.ts`
5. Crea skill `ecosystem-health-check`

## Breaking Changes

| V3 | V4 |
|----|----|
| `mind.js` + `mind-memory.js` plugin | `opencode-plugin-mind-v4.ts` (V2 native) |
| Routing markdown table | `router/decision-tree.ts` (TypeScript + Zod) |
| Skill senza manifest | `manifest.json` obbligatorio per skill |
| Routing hardcoded | `classifyIntent` + `barraFilter` + `memoryBoost` |
| Barra markdown | `barra.yaml` (schema Zod + merger) |
| Gate ad-hoc | Gates come funzioni pure con evidence JSON |
| Nessuna metrica | 8 metriche built-in + dashboard |
| URL remoti in skill | Vendoring obbligatorio (`vendor-skill`) |

## Verifica post-migrazione

```bash
# Test suite completa
npm test

# Health check
npx ecosystem-health-check

# Metrics baseline
npx metrics-report --since 1h

# Verifica plugin
grep "mind-v4" package.json
```

## Supporto

Per segnalazioni: nemvy.cloud-gx.net/support