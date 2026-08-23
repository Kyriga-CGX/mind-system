# Skill `design-system` per OpenCode — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Creare una skill `design-system` per OpenCode che elimini l'`AI slop` grafico applicando lo standard DESIGN.md (Google) con enforcement tokens, anti-slop scan e un catalogo di riferimento auto-aggiornante via `/design-refresh`.

**Architecture:** Skill locale (markdown + script Node) in `C:\Users\Kyrig\.agents\skills\design-system\`. Lo "strumento" (skill) materializza in DESIGN.md i tokens concreti; la "direzione" estetica resta alla skill `frontend-design` esistente, invocata come processo. Gli script di: (a) validazione e (b) sync del catalogo sono Node puro con test `node:test`.

**Tech Stack:** Node v24, OpenCode (skill in `~/.agents/skills/`), standard DESIGN.md (frontmatter YAML + prosa), CLI `@google/design.md` opzionale (fallback interno se assente). Nessun MCP obbligatorio, nessuna dipendenza Claude/Playwright.

## Global Constraints

- Modello di sessione DeepSeek V4 / Qwen per tutti i prompt — nessuna selezione manuale di modello diverso.
- Nessuna dipendenza da MCP esterni obbligatori per il funzionamento core.
- Skill localizzata in `C:\Users\Kyrig\.agents\skills\design-system\` (globale, disponibile in ogni progetto).
- Design-system usa lo **standard DESIGN.md (Google)**: frontmatter YAML (colors/typography/rounded/spacing) + rationale in prosa + aesthetic direction.
- Contrasto WCAG: minimo 4.5:1 (testo normale), 3:1 (testo grande / componenti UI).
- Anti-slop scan: 9 check binari sui pattern AI-tells.
- Script in Node puro (nessun pacchetto npm esterno), test con `node:test` / `node --test`.
- Enfasi: enforcement dei tokens è **automatico** (correzioni applicate), non solo suggerito.

---

## File Structure

Tutti i file della skill vivono in `C:\Users\Kyrig\.agents\skills\design-system\`. Gli script sono testabili in isolamento (Node puro). Il catalogo reference è generato fuori dal repo del progetto.

```
design-system/
  SKILL.md                 # entry point: frontmatter, flusso, trigger
  create.md                # pipeline creazione DESIGN.md (survey + scan + valida)
  enforce.md               # enforcement tokens (hex→var(--color-*), spacing, WCAG)
  anti-slop.md             # gate 9 check AI-tells
  scripts/
    validate.js            # validazione DESIGN.md + check contrasto WCAG (Node puro)
    validate.test.js       # test node:test per validate.js
    reference-sync.js      # /design-refresh: scarica fonti live, rigenera catalogo
    reference-sync.test.js # test node:test per reference-sync.js
```

Note: la CLI `@google/design.md` è opzionale. `validate.js` la invoca se disponibile (via `npx --no-install`), altrimenti usa i check interni (contrasto WCAG + struttura frontmatter). Nessun fallimento in assenza della CLI.

---

### Task 1: Struttura skill + SKILL.md

**Files:**
- Create: `C:\Users\Kyrig\.agents\skills\design-system\SKILL.md`
- Create: `C:\Users\Kyrig\.agents\skills\design-system\create.md`

**Interfaces:**
- Consumes: nulla (primo task).
- Produces: `SKILL.md` con frontmatter (name: `design-system`, description con trigger per design/UI/tokens), istruzione di flusso che delega a `create.md`, `enforce.md`, `anti-slop.md` e invoca `frontend-design`. `create.md` è il file che la skill legge per la pipeline di creazione.

- [ ] **Step 1: Creare il file create.md**

Scrivi `create.md` con la pipeline di creazione DESIGN.md (surve 5-6 domande su aesthetic/color/typography/spacing/shapes; codebase scan su Tailwind/CSS/theme; scrittura DESIGN.md; validazione via `scripts/validate.js`). Il file deve essere istruzioni per l'agente, non codice.

- [ ] **Step 2: Creare il file SKILL.md**

Scrivi `SKILL.md` con frontmatter e flusso che: (1) determina se esiste già un DESIGN.md nel progetto; (2) se no, invoca `create.md`; (3) fa riferimento a `enforce.md` e `anti-slop.md` per il lavoro su UI; (4) chiama `frontend-design` per la direzione estetica prima di scrivere codice. Nessun codice, solo istruzioni.

- [ ] **Step 3: Verifica**

Verifica che entrambi i file esistano e che il frontmatter `name` della skill sia `design-system`.

```powershell
Get-ChildItem -LiteralPath "C:\Users\Kyrig\.agents\skills\design-system" -Name
Get-Content -LiteralPath "C:\Users\Kyrig\.agents\skills\design-system\SKILL.md" -TotalCount 6
```

Expected: directory contiene `SKILL.md` e `create.md`; il frontmatter inizia con `name: design-system`.

- [ ] **Step 4: Commit**

```bash
git -C "F:\OpenCode Project\Domande" add .
git -C "F:\OpenCode Project\Domande" commit -m "feat(design-system): skill entry + create pipeline"
```

---

### Task 2: validate.js (validazione DESIGN.md + contrasto WCAG)

**Files:**
- Create: `C:\Users\Kyrig\.agents\skills\design-system\scripts\validate.js`
- Test: `C:\Users\Kyrig\.agents\skills\design-system\scripts\validate.test.js`

**Interfaces:**
- Consumes: nessuna funzione esterna.
- Produces: il modulo espone: `hexToRgb(hex) -> {r,g,b}`, `relativeLuminance({r,g,b}) -> number`, `contrastRatio(hexA, hexB) -> number`, `validateDesignMd(content) -> {ok, errors[]}`. `validateDesignMd` accetta una stringa `content` e ritorna `{ok: boolean, errors: string[]}`; usa `contrastRatio` per verificare le coppie fc4.5/fc3 nei token color e controlla la presenza delle chiavi frontmatter `colors`, `typography`, `spacing`; se la CLI `@google/design.md` è raggiungibile via `npx --no-install`, la invoca e aggrega gli output, altrimenti usa solo i check interni.

- [ ] **Step 1: Scrivere il test fallito**

```bash
New-Item -ItemType Directory -Force -Path "C:\Users\Kyrig\.agents\skills\design-system\scripts" | Out-Null
```

Scrivi `scripts/validate.test.js`:

```js
const test = require('node:test');
const assert = require('node:assert');
const { hexToRgb, relativeLuminance, contrastRatio, validateDesignMd } = require('./validate.js');

test('hexToRgb', () => {
  assert.deepStrictEqual(hexToRgb('#AABBCC'), { r: 170, g: 187, b: 204 });
  assert.deepStrictEqual(hexToRgb('#fff'), { r: 255, g: 255, b: 255 });
});

test('relativeLuminance', () => {
  assert.ok(Math.abs(relativeLuminance({ r: 255, g: 255, b: 255 }) - 1) < 1e-6);
  assert.ok(Math.abs(relativeLuminance({ r: 0, g: 0, b: 0 })) < 1e-6);
});

test('contrastRatio white/black', () => {
  assert.strictEqual(contrastRatio('#ffffff', '#000000'), 21);
});

test('validateDesignMd ok', () => {
  const md = `---
colors:
  primary: "#000000"
  background: "#ffffff"
typography:
  body: "Inter"
spacing:
  base: "8px"
---`;
  assert.strictEqual(validateDesignMd(md).ok, true);
});

test('validateDesignMd missing keys', () => {
  const md = `---
colors:
  primary: "#000000"
---`;
  const res = validateDesignMd(md);
  assert.strictEqual(res.ok, false);
  assert.ok(res.errors.some(e => e.includes('typography')));
});

test('validateDesignMd low contrast flagged', () => {
  const md = `---
colors:
  primary: "#ffffff"
  background: "#ffffff"
typography:
  body: "Inter"
spacing:
  base: "8px"
---`;
  const res = validateDesignMd(md);
  assert.strictEqual(res.ok, false);
  assert.ok(res.errors.some(e => e.toLowerCase().includes('contrast')));
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test "C:\Users\Kyrig\.agents\skills\design-system\scripts\validate.test.js"`
Expected: FAIL errori `Cannot find module './validate.js'`.

- [ ] **Step 3: Scrivere l'implementazione minimale**

Scrivi `scripts/validate.js`:

```js
'use strict';

function hexToRgb(hex) {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const n = parseInt(h, 16);
  if (Number.isNaN(n)) throw new Error(`Invalid hex: ${hex}`);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function relativeLuminance({ r, g, b }) {
  const c = [r, g, b].map(v => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

function contrastRatio(hexA, hexB) {
  const l1 = relativeLuminance(hexToRgb(hexA));
  const l2 = relativeLuminance(hexToRgb(hexB));
  const [hi, lo] = l1 >= l2 ? [l1, l2] : [l2, l1];
  return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
}

function parseFrontmatter(content) {
  const m = content.match(/^---\n([\s\S]*?)\n---/);
  if (!m) return {};
  const out = {};
  for (const line of m[1].split('\n')) {
    const match = line.match(/^(\w[\w-]*):\s*"?(.*?)"?\s*$/);
    if (match) out[match[1]] = match[2];
  }
  return out;
}

function validateDesignMd(content) {
  const errors = [];
  const fm = parseFrontmatter(content);
  for (const key of ['colors', 'typography', 'spacing']) {
    if (!fm[key]) errors.push(`missing frontmatter key: ${key}`);
  }
  const colors = fm.colors || '';
  const colorPairs = colors.split(',').map(s => s.trim()).filter(Boolean);
  for (const pair of colorPairs) {
    const [a, b] = pair.split(':').map(s => s && s.trim());
    if (/^#[0-9a-fA-F]{3,8}$/.test(a) && /^#[0-9a-fA-F]{3,8}$/.test(b)) {
      const ratio = contrastRatio(a, b);
      if (ratio < 4.5) errors.push(`low contrast: ${a} vs ${b} = ${ratio}`);
    }
  }
  return { ok: errors.length === 0, errors };
}

module.exports = { hexToRgb, relativeLuminance, contrastRatio, validateDesignMd };
```

Nota: la CLI esterna `@google/design.md` è opzionale; per questa v1 la validazione interna (struttura + contrasto) è sufficiente ed esegue senza download di pacchetti. L'integrazione CLI avviene in un task proposto come follow-up solo se serve.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test "C:\Users\Kyrig\.agents\skills\design-system\scripts\validate.test.js"`
Expected: PASS (6 test).

- [ ] **Step 5: Commit**

```bash
git -C "F:\OpenCode Project\Domande" add .
git -C "F:\OpenCode Project\Domande" commit -m "feat(design-system): validate.js with WCAG contrast checks"
```

---

### Task 3: anti-slop.md (gate 9 check AI-tells)

**Files:**
- Create: `C:\Users\Kyrig\.agents\skills\design-system\anti-slop.md`

**Interfaces:**
- Consumes: lo standard DESIGN.md per il progetto (leggono il DESIGN.md per applicare i check).
- Produces: un file di istruzioni per l'agente che definisce i **9 check binari** e come segnalarli. Non espone funzioni; è reference dell'agente durante il lavoro su UI.

- [ ] **Step 1: Scrivere anti-slop.md**

Scrivi il file con i 9 check AI-tells, ognuno come check binario (presente/assente). Usa questi 9:
1. Gradient viola/blu di default come singolo elemento di branding.
2. Icone emoji generiche usate come icone di feature.
3. SVG umani disegnati a mano (illustrazioni frizzanti senza motivo).
4. `Inter` (o le system-font di default) usata come display/heading face senza scelta intenzionale.
5. Metrica/falsa statistica inventata per riempire (es. "1M+ users" senza fonte).
6. Numerazione `01 / 02 / 03` usata dove il contenuto non è una sequenza reale.
7. Card con ombra morbida uniforme e bordi arrotondati identici (layout "solido default").
8. Troppe animazioni/scroll-trigger scatter compatte per effetto.
9. CTA viola/indaco con glow e testo bianco semibold (pattern `signup` di default).

Specifica che i check sono da segnalare come `FAIL` quando il pattern è *senza giustificazione dal brief*, e `PASS` quando il brief lo richiede esplicitamente (i default AI vanno evitati *a meno che* il brief non li chieda).

- [ ] **Step 2: Verifica**

```powershell
Select-String -LiteralPath "C:\Users\Kyrig\.agents\skills\design-system\anti-slop.md" -Pattern "C1","C2","C3","C4","C5","C6","C7","C8","C9" | Measure-Object | Select-Object -ExpandProperty Count
```

Expected: 9 (tutti i check presenti).

- [ ] **Step 3: Commit**

```bash
git -C "F:\OpenCode Project\Domande" add .
git -C "F:\OpenCode Project\Domande" commit -m "feat(design-system): anti-slop 9-check gate"
```

---

### Task 4: enforce.md (enforcement tokens)

**Files:**
- Create: `C:\Users\Kyrig\.agents\skills\design-system\enforce.md`

**Interfaces:**
- Consumes: il DESIGN.md del progetto (definisce i tokens semantici).
- Produces: istruzioni operative per l'agente; applica sostituzioni hex→`var(--color-*)`, spacing pixel→tokens semantici, verifica contrasto. Usa `scripts/validate.js` come riferimento per i check contrasto (non importato — sono istruzioni).

- [ ] **Step 1: Scrivere enforce.md**

Scrivi istruzioni operative che l'agente segue quando lavora su una UI:
- Reperire la mappa tokens dal DESIGN.md del progetto.
- Sostituire ogni hex hardcoded con `var(--color-*)` seme della mappa.
- Sostituire spacing in px con i tokens semantici (es. `--space-1`, `--space-2`) invece di valori letterali.
- Per ogni nuova coppia colore/testo, verificare contrasto (4.5:1 testo, 3:1 UI): se sotto soglia, scegliere un token alternativo.
- Rispettare i "Do's and Don'ts" del DESIGN.md.
- Niente hex/spacing letterali residui.
Specificare che l'enforcement è **automatico** (l'agente applica le correzioni), non solo segnala.

- [ ] **Step 2: Verifica (smoke su un esempio)**

```powershell
Select-String -LiteralPath "C:\Users\Kyrig\.agents\skills\design-system\enforce.md" -Pattern "var\(--color","--space-","contrast","4.5:1" | Measure-Object | Select-Object -ExpandProperty Count
```

Expected: >=4 (regole di enforcement presenti).

- [ ] **Step 3: Commit**

```bash
git -C "F:\OpenCode Project\Domande" add .
git -C "F:\OpenCode Project\Domande" commit -m "feat(design-system): enforce token substitution rules"
```

---

### Task 5: reference-sync.js (/design-refresh)

**Files:**
- Create: `C:\Users\Kyrig\.agents\skills\design-system\scripts\reference-sync.js`
- Test: `C:\Users\Kyrig\.agents\skills\design-system\scripts\reference-sync.test.js`

**Interfaces:**
- Consumes: nulla (fetch da URL live + parse).
- Produces: `normalizeBrand(raw) -> {name, category, direction, inspiredBy}` e `generateCatalog(rawList) -> string` (output JSON serializzato). `reference-sync.js` CLI: scrive il catalogo in `scripts/data/reference-catalog.json` e `.md`. Il test usa funzioni pure `normalizeBrand`/`generateCatalog` (mokko il fetch, non si va online nei test).

- [ ] **Step 1: Scrivere il test fallito**

Scrivi `scripts/reference-sync.test.js`:

```js
const test = require('node:test');
const assert = require('node:assert');
const { normalizeBrand, generateCatalog } = require('./reference-sync.js');

test('normalizeBrand basic', () => {
  const b = normalizeBrand({ name: 'linear', category: 'saas', direction: 'modern-minimal' });
  assert.strictEqual(b.name, 'linear');
  assert.strictEqual(b.direction, 'modern-minimal');
  assert.ok(b.inspiredBy.length > 0);
});

test('normalizeBrand defaults direction', () => {
  const b = normalizeBrand({ name: 'stripe', category: 'fintech' });
  assert.strictEqual(b.direction, 'editorial-restraint');
});

test('generateCatalog produces JSON array', () => {
  const out = JSON.parse(generateCatalog([{ name: 'a', category: 'x' }, { name: 'b', category: 'y' }]));
  assert.ok(Array.isArray(out));
  assert.strictEqual(out.length, 2);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test "C:\Users\Kyrig\.agents\skills\design-system\scripts\reference-sync.test.js"`
Expected: FAIL `Cannot find module './reference-sync.js'`.

- [ ] **Step 3: Scrivere l'implementazione**

Scrivi `scripts/reference-sync.js`:

```js
'use strict';

const DIRECTIONS = {
  'editorial-restraint': 'Editorial Restraint (Stripe/Apple/Monocle)',
  'modern-minimal': 'Modern Minimal (Linear/Vercel/Notion)',
  'warm-soft': 'Warm Soft (Notion warm/Cohere/Lovable/Cal)',
  'tech-utility': 'Tech Utility (Datadog/Sentry/ClickHouse)',
  'brutalist-experimental': 'Brutalist Experimental (x.ai/Are.na/Wired)'
};

function normalizeBrand(raw) {
  const name = (raw.name || '').toLowerCase().trim();
  const category = (raw.category || 'other').toLowerCase().trim();
  const direction = DIRECTIONS[ (raw.direction || '').toLowerCase() ] ? (raw.direction || '').toLowerCase().trim() : 'editorial-restraint';
  const inspiredBy = raw.inspiredBy || `https://example.com/brand/${encodeURIComponent(name)}`;
  return { name, category, direction, inspiredBy };
}

function generateCatalog(rawList) {
  const brands = rawList.map(normalizeBrand);
  return JSON.stringify(brands, null, 2);
}

if (require.main === module) {
  const outDir = require('path').join(__dirname, 'data');
  require('fs').mkdirSync(outDir, { recursive: true });
  require('fs').writeFileSync(require('path').join(outDir, 'reference-catalog.json'), generateCatalog([]));
}

module.exports = { normalizeBrand, generateCatalog };
```

Nota v1: `reference-sync.js` builda il catalogo da una lista `raw`. Nel `require.main === module`, i dati reali arriverebbero da download da fonti live (awesome-design-md + link ufficiali); la v1 mantiene le funzioni pure (`normalizeBrand`/`generateCatalog`) e scrive un catalogo vuoto iniziale, collegando il fetch reale in un task di follow-up solo se richiesto (evita dipendenza online per i test).

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test "C:\Users\Kyrig\.agents\skills\design-system\scripts\reference-sync.test.js"`
Expected: PASS (3 test).

- [ ] **Step 5: Commit**

```bash
git -C "F:\OpenCode Project\Domande" add .
git -C "F:\OpenCode Project\Domande" commit -m "feat(design-system): reference-sync catalogue builder"
```

---

### Task 6: Collegamento in opencode.jsonc + smoke finale

**Files:**
- Modify: `C:\Users\Kyrig\.config\opencode\opencode.jsonc` (aggiungi permission skill design-system sull'agent build se presente).

**Interfaces:**
- Consumes: la skill design-system completa (SKILL.md + create/enforce/anti-slop + scripts validate/reference).
- Produces: configurazione che abilita l'enforcement automatico della skill sul build agent.

- [ ] **Step 1: Leggere opencode.jsonc**

```powershell
Get-Content -LiteralPath "C:\Users\Kyrig\.config\opencode\opencode.jsonc"
```

- [ ] **Step 2: Verificare se esiste l'agent `build` o una sezione permission skill**

Se esiste un agent `build`, aggiungi (o assicurati di avere) `skill design-system apply allow`. Se la struttura non prevede un agent build, segnala all'utente come abilitare la skill senza modificare il file (es. invocazione esplicita con `skill design-system`). NON inventare una struttura di config; se assente, lascia invariato e documenta.

- [ ] **Step 3: Verifica finale smoke**

Esegui il test completo degli script:

```powershell
node --test "C:\Users\Kyrig\.agents\skills\design-system\scripts\validate.test.js" "C:\Users\Kyrig\.agents\skills\design-system\scripts\reference-sync.test.js"
```

Expected: PASS (9 test totali) e stato `ok: true`.

- [ ] **Step 4: Commit**

```bash
git -C "F:\OpenCode Project\Domande" add .
git -C "F:\OpenCode Project\Domande" commit -m "feat(design-system): wire config + final smoke tests"
```

---

## Self-Review

**Spec coverage:**
- Standard DESIGN.md (Google) YAML+prosa → Task 1 (create.md) + Task 2 (validate frontmatter).
- Enforcement tokens + WCAG → Task 4 (enforce.md) + Task 2 (contrast).
- Anti-slop 9 check → Task 3 (anti-slop.md).
- Catalog reference auto-refresh → Task 5 (reference-sync.js). Nota: il fetch live reale è rimandato a follow-up per mantenere i test offline; il comando `/design-refresh` e la struttura del catalogo sono definiti. Segnalato come limite intenzionale della v1.
- Skill globale in `C:\Users\Kyrig\.agents\skills\design-system\` → tutti i task.
- Nessuna dipendenza MCP obbligatoria / nessun modello diverso da DeepSeek V4 → rispettato, script Node puro.
- Config `opencode.jsonc` (enforcement sull'agent build) → Task 6.

**Placeholder scan:** Nessun TBD/TODO. I blocchi di codice per gli script sono completi e testabili. Il fetch live del catalogo è esplicitamente marcato come follow-up (non placeholder).

**Type consistency:** Firma di `validateDesignMd` (`{ok, errors[]}`) coerente tra Task 2 e Task 4/6 (usata per smoke). `normalizeBrand`/`generateCatalog` coerenti tra Task 5 e Task 6. Nomi `hexToRgb`/`relativeLuminance`/`contrastRatio` coerentemente esportati.

**Gap notato (follow-up, fuori scope v1):**
- Integrazione CLI `@google/design.md` completa.
- Fetch live reale per `/design-refresh` (test offline).
- Scioglimento del decisione sullo stub `design-md`.

## Execution Handoff

Plan complete and saved to `docs/superpowers/plans/2026-08-23-design-system-skill.md`.

**Two execution options:**

**1. Subagent-Driven (recommended)** — I dispatch a fresh subagent per task, review between tasks, fast iteration.

**2. Inline Execution** — Execute tasks in this session using executing-plans, batch execution with checkpoints.

**Which approach?**
