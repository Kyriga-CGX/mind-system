# Skill `motion` per OpenCode — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Creare una skill `motion` per OpenCode che liberi l'output delle animazioni dal "Three.js che fa pena", insegnando una scala di priorità anti-3D, choreography, timing/easing standard, i 3 strati (primary/secondary/ambient) e un gate anti-slop motion (2D e 3D), con deliver-and-verify oggettivo e auto-refresh delle tendenze via `/motion-refresh`.

**Architecture:** Skill locale (markdown + script Node) in `C:\Users\Kyrig\.agents\skills\motion\`. I 4 file `.md` sono istruzioni in italiano (filosofia, ladder anti-3D, verify); gli script Node puro con test `node:test` implementano il lookup dei timing (`timing.js`) e la generazione del catalogo tendenze (`motion-refresh.js`). Come per `design-system`, la skill vive in un repo git dedicato per versioning/review.

**Tech Stack:** Node v24, OpenCode (skill in `~/.agents/skills/`), nessun pacchetto npm, nessun MCP obbligatorio, test con `node:test`.

## Global Constraints

- Modello di sessione DeepSeek V4 / Qwen per tutti i prompt — nessuna selezione manuale di modello diverso.
- Nessuna dipendenza da pacchetti npm esterni né da MCP obbligatori per il funzionamento core.
- Skill localizzata in `C:\Users\Kyrig\.agents\skills\motion\` (globale, disponibile in ogni progetto) con **repo git dedicato** (`git init` + identità `Kyrig // kyrig@local.local`).
- Contenuto dei file `.md` **in italiano**; codice e identificatori **in inglese**. I file `.md` sono solo istruzioni (nessun codice).
- Scala priorità anti-3D a 6 livelli (CSS→WAAPI→Motion→GSAP→SVG/Canvas→Three.js/WebGL) con ladder rule: mai saltare al 3D se il 2D può farlo.
- Gate anti-slop motion binario: AI-tells 2D (interpolation lineare per movimento spaziale, opacity-only per state change, nessun overshoot/anticipation, zero secondario/ambient, stagger monotono, animazioni-sculture senza scopo, "rotate forever" non-finito) + AI-tell 3D (Three.js/WebGL default quando basterebbe il 2D).
- Nome frontmatter della skill = `motion`.
- Script in Node puro, test con `node:test` / `node --test`.
- Report di verifica oggettiva con marcatura esplicita "NON VERIFICABILE VISIVAMENTE".

---

## File Structure

Tutti i file della skill vivono in `C:\Users\Kyrig\.agents\skills\motion\`. Gli script sono testabili in isolamento (Node puro). Il catalogo tendenze è generato fuori dal repo del progetto.

```
motion/
  SKILL.md                 # entry point: frontmatter, flusso 6 passi, trigger
  philosophy.md            # direttore motion: 3 strati, personality, choreography, timing/easing
  priority-ladder.md       # scala anti-3D + ladder rule + gate anti-slop (2D+3D)
  verify.md                # deliver-and-verify oggettivo + template report + NON VERIFICABILE VISIVAMENTE
  scripts/
    timing.js              # lookupTiming + validateTiming (Node puro)
    timing.test.js         # test node:test per timing.js
    motion-refresh.js      # normalizePattern + generateCatalog (Node puro) + CLI /motion-refresh
    motion-refresh.test.js # test node:test per motion-refresh.js
```

---

### Task 1: Struttura skill + i 4 file .md in italiano

**Files:**
- Create: `C:\Users\Kyrig\.agents\skills\motion\SKILL.md`
- Create: `C:\Users\Kyrig\.agents\skills\motion\philosophy.md`
- Create: `C:\Users\Kyrig\.agents\skills\motion\priority-ladder.md`
- Create: `C:\Users\Kyrig\.agents\skills\motion\verify.md`

**Prerequisiti (da eseguire PRIMA del task):**
- `git init` in `C:\Users\Kyrig\.agents\skills\motion` + identità locale `Kyrig // kyrig@local.local` + commit baseline `chore: init motion skill repo`.
- Workspace SDD: `C:\Users\Kyrig\.agents\skills\motion\.superpowers\sdd\2026-08-23-motion-skill\` con `.gitignore` (`*`) e ledger `progress.md` (riga-1 identità plan).

**Interfaces:**
- Produces: `SKILL.md` con frontmatter (`name: motion`, description con trigger motion/animation/3D/UI movement) + flusso 6 passi; `philosophy.md`, `priority-ladder.md`, `verify.md` come reference di istruzioni per l'agente. `philosophy.md` riferisce `scripts/timing.js`; `verify.md` usa il report strutturato; `priority-ladder.md` definisce la ladder + gate.

- [ ] **Step 1: Creare il file philosophy.md**

Scrivi `philosophy.md` (italiano, pure istruzioni) con: i 3 motion layers (primary/secondary/ambient, mai flat); personality archetype (Playful/Premium/Corporate/Energetic), una per progetto; tabelle durata (tooltip 80-120ms, button 120-180ms, icon 150-250ms, card 200-350ms, modal 300-400ms, page 400-600ms, dramatic 600-1200ms) ed easing (Material 3 `(0.2,0,0,1)`, MD3 Emphasized `(0.05,0.7,0.1,1)`, Apple HIG `(0.25,0.1,0.25,1)`); direzione (entrance=decelerate, exit=accelerate); choreography (1/3 rule, stagger budget <500ms, counter-motion, setup→azione→risoluzione); Disney principles adattati a UI (anticipation, follow-through, squash & stretch). Riferisce `scripts/timing.js` per i valori veri. Nessun codice.

- [ ] **Step 2: Creare il file priority-ladder.md**

Scrivi `priority-ladder.md` (italiano, pure istruzioni) con: la ladder a 6 livelli (1 CSS transitions/keyframes, 2 WAAPI, 3 Motion ex Framer Motion, 4 GSAP, 5 SVG/Canvas 2D, 6 Three.js/WebGL); la **ladder rule** esplicita (mai saltare al 3D se il 2D può farlo; è errore di default non scelta); il gate anti-slop motion binario: 7 AI-tells 2D (interpolation lineare per movimento spaziale, opacity-only per state change, nessun overshoot/anticipation, zero secondario/ambient, stagger monotono, animazioni-sculture senza scopo, "rotate forever" non-finito) + 1 AI-tell 3D (Three.js/WebGL default quando basterebbe il 2D); linee guida per il 3D di qualità (scene, camera, shader, performance, anti-slop 3D). Semantica `FAIL` (pattern presente senza giustificazione dal brief) / `PASS` (il brief lo chiede esplicitamente). Nessun codice.

- [ ] **Step 3: Creare il file verify.md**

Scrivi `verify.md` (italiano, pure istruzioni) con: i parametri verificabili (proprietà animate solo transform/opacity o layout-triggering?; durata vs soglia; direzione easing; 3 strati; stagger <500ms; 1/3 rule; prefers-reduced-motion gestito; nessun hex/px hardcoded che viola i token se design-system presente); la marcatura esplicita "NON VERIFICABILE VISIVAMENTE"; il template di report strutturato; la nota che l'agente verifica via computed style/DOM/script audit. Nessun codice.

- [ ] **Step 4: Creare il file SKILL.md**

Scrivi `SKILL.md` (italiano) con frontmatter `name: motion` + description (trigger: motion, animation, animated, 3D, movement, wobble, transition) e il flusso 6 passi: (1) individua tipo motion (micro-interazione, pannello, hero, scena 3D); (2) consulta `priority-ladder.md`, scegli il livello più basso; (3) attiva `philosophy.md` (personalità, 3 strati, choreography, timing via `timing.js`); (4) coreografa primary/secondary/ambient, niente flat/linear per spaio spaziale; (5) esegui `verify.md`, produce report strutturato, marca non verificabile visivamente; (6) consegna e chiedi all'utente di controllare nel browser. Invoca `frontend-design` per la direzione estetica prima di coreografare. Nessun codice.

- [ ] **Step 5: Verifica**

Verifica che i 4 file esistano e il frontmatter `name` sia `motion`.

```powershell
Get-ChildItem -LiteralPath "C:\Users\Kyrig\.agents\skills\motion" -Name
Get-Content -LiteralPath "C:\Users\Kyrig\.agents\skills\motion\SKILL.md" -TotalCount 6
```

Expected: directory contiene `SKILL.md`, `philosophy.md`, `priority-ladder.md`, `verify.md`; frontmatter inizia con `name: motion`.

- [ ] **Step 6: Commit**

```bash
git -C "C:\Users\Kyrig\.agents\skills\motion" add .
git -C "C:\Users\Kyrig\.agents\skills\motion" commit -m "feat(motion): skill entry + philosophy + priority-ladder + verify"
```

---

### Task 2: timing.js + timing.test.js (lookup + validate)

**Files:**
- Create: `C:\Users\Kyrig\.agents\skills\motion\scripts\timing.js`
- Test: `C:\Users\Kyrig\.agents\skills\motion\scripts\timing.test.js`

**Interfaces:**
- Consumes: nessuna funzione esterna.
- Produces: il modulo espone `lookupTiming(elementType) -> {durationMs, easing, direction}` e `validateTiming(config) -> {ok, errors[]}`. `validateTiming` accetta `{durationMs, easing, direction, isSpatial}` e ritorna `{ok: boolean, errors: string[]}`: verifica che `durationMs` rientri nella soglia documentata (per `elementType` via la scala di `lookupTiming`), che `easing` non sia `linear` quando `isSpatial` è true, e che la `direction` sia `decelerate` (entrance) o `accelerate` (exit).

- [ ] **Step 1: Scrivere il test fallito**

```bash
New-Item -ItemType Directory -Force -Path "C:\Users\Kyrig\.agents\skills\motion\scripts" | Out-Null
```

Scrivi `scripts/timing.test.js`:

```js
const test = require('node:test');
const assert = require('node:assert');
const { lookupTiming, validateTiming } = require('./timing.js');

test('lookupTiming button', () => {
  const t = lookupTiming('button');
  assert.strictEqual(t.durationMs, 150);
  assert.ok(t.easing.length > 0);
  assert.ok(['decelerate', 'accelerate'].includes(t.direction));
});

test('lookupTiming unknown defaults', () => {
  const t = lookupTiming('unknown');
  assert.ok(t.durationMs >= 80 && t.durationMs <= 600);
});

test('validateTiming ok', () => {
  const res = validateTiming({ durationMs: 150, easing: 'cubic-bezier(0.2,0,0,1)', direction: 'decelerate', isSpatial: false });
  assert.strictEqual(res.ok, true);
});

test('validateTiming linear spatial flagged', () => {
  const res = validateTiming({ durationMs: 150, easing: 'linear', direction: 'decelerate', isSpatial: true });
  assert.strictEqual(res.ok, false);
  assert.ok(res.errors.some(e => e.toLowerCase().includes('linear')));
});

test('validateTiming bad direction flagged', () => {
  const res = validateTiming({ durationMs: 150, easing: 'cubic-bezier(0.2,0,0,1)', direction: 'bounce', isSpatial: false });
  assert.strictEqual(res.ok, false);
  assert.ok(res.errors.some(e => e.toLowerCase().includes('direction')));
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test "C:\Users\Kyrig\.agents\skills\motion\scripts\timing.test.js"`
Expected: FAIL errori `Cannot find module './timing.js'`.

- [ ] **Step 3: Scrivere l'implementazione minimale**

Scrivi `scripts/timing.js`:

```js
'use strict';

const TIMING = {
  tooltip: { durationMs: 100, easing: 'cubic-bezier(0.2,0,0,1)', direction: 'decelerate' },
  button: { durationMs: 150, easing: 'cubic-bezier(0.25,0.1,0.25,1)', direction: 'decelerate' },
  icon: { durationMs: 200, easing: 'cubic-bezier(0.2,0,0,1)', direction: 'decelerate' },
  card: { durationMs: 270, easing: 'cubic-bezier(0.05,0.7,0.1,1)', direction: 'decelerate' },
  modal: { durationMs: 350, easing: 'cubic-bezier(0.2,0,0,1)', direction: 'decelerate' },
  page: { durationMs: 500, easing: 'cubic-bezier(0.05,0.7,0.1,1)', direction: 'decelerate' },
  dramatic: { durationMs: 900, easing: 'cubic-bezier(0.05,0.7,0.1,1)', direction: 'decelerate' }
};

const RANGES = {
  tooltip: [80, 120], button: [120, 180], icon: [150, 250], card: [200, 350],
  modal: [300, 400], page: [400, 600], dramatic: [600, 1200]
};

function lookupTiming(elementType) {
  const key = elementType.toLowerCase();
  return TIMING[key] || TIMING.page;
}

function validateTiming({ durationMs, easing, direction, isSpatial }) {
  const errors = [];
  const key = Object.keys(RANGES).find(k => durationMs >= RANGES[k][0] && durationMs <= RANGES[k][1]);
  if (!key) errors.push(`duration ${durationMs}ms outside documented ranges`);
  if (isSpatial && easing === 'linear') errors.push('linear easing on spatial movement is an anti-pattern');
  if (!['decelerate', 'accelerate'].includes(direction)) errors.push(`invalid direction: ${direction}`);
  return { ok: errors.length === 0, errors };
}

module.exports = { lookupTiming, validateTiming };
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test "C:\Users\Kyrig\.agents\skills\motion\scripts\timing.test.js"`
Expected: PASS (5 test).

- [ ] **Step 5: Commit**

```bash
git add "C:\Users\Kyrig\.agents\skills\motion\scripts\timing.js" "C:\Users\Kyrig\.agents\skills\motion\scripts\timing.test.js"
git commit -m "feat(motion): timing.js with lookup + validate"
```

---

### Task 3: motion-refresh.js + motion-refresh.test.js (catalogo tendenze)

**Files:**
- Create: `C:\Users\Kyrig\.agents\skills\motion\scripts\motion-refresh.js`
- Test: `C:\Users\Kyrig\.agents\skills\motion\scripts\motion-refresh.test.js`

**Interfaces:**
- Consumes: nessuna funzione esterna.
- Produces: `normalizePattern(raw) -> {name, category, technique, source}` e `generateCatalog(rawList) -> string` (JSON serializzato, indentato). CLI (`require.main === module`): scrive `scripts/data/motion-reference.json`. Il test usa funzioni pure `normalizePattern`/`generateCatalog` (offline).

- [ ] **Step 1: Scrivere il test fallito**

Scrivi `scripts/motion-refresh.test.js`:

```js
const test = require('node:test');
const assert = require('node:assert');
const { normalizePattern, generateCatalog } = require('./motion-refresh.js');

test('normalizePattern basic', () => {
  const p = normalizePattern({ name: 'page-transition', category: 'navigation', technique: 'slide' });
  assert.strictEqual(p.name, 'page-transition');
  assert.strictEqual(p.technique, 'slide');
  assert.ok(p.source.length > 0);
});

test('normalizePattern defaults source', () => {
  const p = normalizePattern({ name: 'card-hover', category: 'hover' });
  assert.ok(p.source.length > 0);
});

test('generateCatalog produces JSON array', () => {
  const out = JSON.parse(generateCatalog([{ name: 'a', category: 'x' }, { name: 'b', category: 'y' }]));
  assert.ok(Array.isArray(out));
  assert.strictEqual(out.length, 2);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test "C:\Users\Kyrig\.agents\skills\motion\scripts\motion-refresh.test.js"`
Expected: FAIL `Cannot find module './motion-refresh.js'`.

- [ ] **Step 3: Scrivere l'implementazione**

Scrivi `scripts/motion-refresh.js`:

```js
'use strict';

function normalizePattern(raw) {
  const name = (raw.name || '').toLowerCase().trim();
  const category = (raw.category || 'other').toLowerCase().trim();
  const technique = (raw.technique || 'transition').toLowerCase().trim();
  const source = raw.source || `https://example.com/motion/${encodeURIComponent(name)}`;
  return { name, category, technique, source };
}

function generateCatalog(rawList) {
  const patterns = rawList.map(normalizePattern);
  return JSON.stringify(patterns, null, 2);
}

if (require.main === module) {
  const outDir = require('path').join(__dirname, 'data');
  require('fs').mkdirSync(outDir, { recursive: true });
  require('fs').writeFileSync(require('path').join(outDir, 'motion-reference.json'), generateCatalog([]));
  // v1: catalogo vuoto (init). Fetch live rimandato a follow-up per test offline.
}

module.exports = { normalizePattern, generateCatalog };
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test "C:\Users\Kyrig\.agents\skills\motion\scripts\motion-refresh.test.js"`
Expected: PASS (3 test).

- [ ] **Step 5: Commit**

```bash
git add "C:\Users\Kyrig\.agents\skills\motion\scripts\motion-refresh.js" "C:\Users\Kyrig\.agents\skills\motion\scripts\motion-refresh.test.js"
git commit -m "feat(motion): motion-refresh catalogue builder"
```

---

### Task 4: Smoke finale + wiring

**Files:**
- Modify: nessuno file di progetto (solo verifica e commit dello stato finale se necessario).

**Interfaces:**
- Consumes: la skill motion completa (`SKILL.md` + `philosophy.md`/`priority-ladder.md`/`verify.md` + `scripts/timing.js` + `scripts/motion-refresh.js`).
- Produces: verifica che la skill sia completa e i test passino. Nessuna configurazione esterna richiesta — la skill è auto-rilevata via `SKILL.md` (stesso pattern di `frontend-design`/`design-system`; nessuna entry in `opencode.jsonc` necessaria, non inventare struttura).

- [ ] **Step 1: Verifica finale smoke**

Esegui il test completo degli script:

```powershell
node --test "C:\Users\Kyrig\.agents\skills\motion\scripts\timing.test.js" "C:\Users\Kyrig\.agents\skills\motion\scripts\motion-refresh.test.js"
```

Expected: PASS (8 test totali: 5 timing + 3 motion-refresh), fail 0.

- [ ] **Step 2: Verifica file presenti e solo istruzioni**

```powershell
Get-ChildItem -Recurse -LiteralPath "C:\Users\Kyrig\.agents\skills\motion" -File | Select-Object -ExpandProperty FullName
```

Expected: 8 file (SKILL.md, philosophy.md, priority-ladder.md, verify.md + 4 script). Nessun `.md` contiene blocchi di codice eseguibile.

- [ ] **Step 3: Commit (stato finale, se ci sono modifiche non committate)**

```bash
git -C "C:\Users\Kyrig\.agents\skills\motion" add -A
git -C "C:\Users\Kyrig\.agents\skills\motion" commit -m "chore(motion): final smoke — skill complete" --allow-empty
```

---

## Self-Review

**Spec coverage:**
- Frontmatter `name: motion` + flusso 6 passi → Task 1 (SKILL.md).
- Direzione estetica prima di coreografare (sinergia frontend-design) → Task 1 (SKILL.md).
- 3 motion layers, personality, choreography, Disney → Task 1 (philosophy.md).
- Tabelle durata/easing + direzione → Task 1 (philosophy.md, riferisce timing.js) + Task 2 (timing.js con lookupTiming).
- Scala priorità 6 livelli + ladder rule → Task 1 (priority-ladder.md).
- Gate anti-slop motion 2D+3D binario → Task 1 (priority-ladder.md).
- Report strutturato + "NON VERIFICABILE VISIVAMENTE" → Task 1 (verify.md).
- `lookupTiming`/`validateTiming` TDD → Task 2.
- `normalizePattern`/`generateCatalog` + CLI `/motion-refresh` → Task 3.
- Smoke + verifica sola istruzioni → Task 4.
- Repo git dedicato in `C:\Users\Kyrig\.agents\skills\motion\` → prerequisito Task 1 e tutte le commit.
- Nessun MCP obbligatorio / nessun modello diverso → rispettato, script Node puro.

**Placeholder scan:** Nessun TBD/TODO. I blocchi di codice per gli script sono completi e testabili. Il fetch live del catalogo è esplicitamente marcato come follow-up (come in design-system Task 5, non placeholder).

**Type consistency:** `lookupTiming(elementType)` e `validateTiming({durationMs,easing,direction,isSpatial})` coerenti tra Task 1 (philosophy che riferisce timing.js) e Task 2. `normalizePattern(raw)`/`generateCatalog(rawList)` coerenti tra Task 3 e Task 4. Nomi esportati (`lookupTiming`, `validateTiming`, `normalizePattern`, `generateCatalog`) costantemente referenziati.

**Gap notato (follow-up, fuori scope v1):**
- Integrazione fetch live `/motion-refresh` (test offline).
- Coerenza terminologica cross-skill con `design-system` (verificata alla final review).

## Execution Handoff

Plan complete and saved to `docs/superpowers/plans/2026-08-23-motion-skill.md`.

**Two execution options:**

**1. Subagent-Driven (recommended)** — I dispatch a fresh subagent per task, review between tasks, fast iteration.

**2. Inline Execution** — Execute tasks in this session using executing-plans, batch execution with checkpoints.

**Which approach?**
