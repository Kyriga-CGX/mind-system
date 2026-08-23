# Skill `motion` per OpenCode — Design (spec)

**Data:** 2026-08-23
**Stato:** Approvata dall'utente (design a 5 sezioni)
**Skill gemella:** `design-system` (già implementata in `C:\Users\Kyrig\.agents\skills\design-system\`)

## Obiettivo

Creare una skill `motion` per OpenCode che liberi l'output delle animazioni dal "Three.js che fa pena" — dove il modello di default stravolume a 3D/over-engineering quando basterebbe un motion 2D/UI ben coreografato. La skill insegna all'agente a pensarci da motion director: una scala di priorità anti-3D, discipline di choreography, timing/easing standard, i 3 strati (primary/secondary/ambient), e un gate anti-slop motion (2D e 3D) per non produrre motion ricco ma brutto.

## Architettura a 3 strati

1. **Direzione** — già coperta da `frontend-design` (estetica) + le discipline motion (personality, choreography, Disney principles). La skill `motion` eredita e applica questa direzione; non la duplica.
2. **Strumento** — la **nuova skill** `motion` (globale, `C:\Users\Kyrig\.agents\skills\motion\`), che insegna la scala anti-3D, il percorso di scelta libreria, choreography, timing/easing, e come verificare oggettivamente il risultato.
3. **Stato** — la reference di pattern/tendenze (auto-alimentata via `/motion-refresh`) + le vere animazioni nel codice dei progetti.

**Sinergie** (non sostituisce):
- `frontend-design` → direzione estetica prima di coreografare (la invoca).
- `design-system` → usa i token (`var(--color-*)`, `--space-*`) se il motion tocca proprietà visive color/spacing.

## Componenti

### Directory: `C:\Users\Kyrig\.agents\skills\motion\`

| File | Responsabilità |
|------|----------------|
| `SKILL.md` | Frontmatter (`name: motion`, descrizione con trigger motion/animation/3D/UI movement). Flusso in 6 passi. Pure istruzioni. |
| `philosophy.md` | Il "direttore motion": i 3 strati (primary/secondary/ambient), personality archetype, choreography (1/3 rule, stagger budget <500ms, counter-motion), Disney principles, tabelle durata/easing + direzione. Riferisce `scripts/timing.js`. |
| `priority-ladder.md` | La ladder (CSS→WAAPI→Motion→GSAP→SVG/Canvas→Three.js/WebGL) con ladder rule e gate anti-slop binario (AI-tells 2D + 3D di qualità). |
| `verify.md` | Deliver-and-verify oggettivo: parametri verificabili + template report strutturato + marcatura "NON VERIFICABILE VISIVAMENTE". |
| `scripts/timing.js` | Node puro: `lookupTiming(elementType) -> {durationMs, easing, direction}`, `validateTiming(...) -> {ok, errors[]}`. |
| `scripts/timing.test.js` | Test `node:test` per `timing.js`. |
| `scripts/motion-refresh.js` | Node puro: `normalizePattern(raw)`, `generateCatalog(rawList) -> string` (JSON). `/motion-refresh` scrive `scripts/data/motion-reference.json`. |
| `scripts/motion-refresh.test.js` | Test `node:test` per `motion-refresh.js` (funzioni pure, offline). |

## Flusso di lavoro dell'agente (in `SKILL.md`)

1. Leggi la richiesta; individua il tipo di motion (micro-interazione, pannello, hero, scena 3D).
2. Consulta `priority-ladder.md`: scegli il livello **più basso** che può farlo. MAI saltare al 3D.
3. Attiva `philosophy.md`: personalità, 3 strati, choreography, timing via `timing.js`.
4. Coreografa (primary/secondary/ambient) — niente flat, niente linear per movimento spaziale.
5. Esegui `verify.md`: produce il report strutturato; marca ciò che non è verificabile visivamente.
6. Consegna; chiedi all'utente di controllare la resa estetica nel browser.

## Scala di priorità anti-3D (priority-ladder.md)

Ladder, dal più semplice:

1. **CSS transitions/keyframes** — micro-interazioni, hover, stati.
2. **WAAPI (Web Animations API)** — timeline precise via JS puro.
3. **Motion** (ex Framer Motion) — React/Vue, micro-interazioni e pannelli.
4. **GSAP** — scroll choreography (marketing page), timeline complesse.
5. **SVG/Canvas 2D** — illustrazioni, data-viz, path morphing.
6. **Three.js/WebGL** — solo se il brief lo richiede davvero o il 2D non basta.

**Ladder rule:** mai saltare al 3D se il 2D può farlo. È un errore di default, non una scelta.

**Gate anti-slop motion (binario, italiano):** AI-tells 2D — interpolation lineare per movimento spaziale, opacity-only per state change, nessun overshoot/anticipation, zero secondario/ambient, stagger monotono, animazioni-sculture senza scopo, "rotate forever" non-finito; AI-tell 3D — Three.js/WebGL default quando basterebbe il 2D. Il 3D di qualità è coperto con linee guida dedicate (scene, camera, shader, performance, anti-slop 3D). Segnala `FAIL` quando il pattern è senza giustificazione dal brief; `PASS` quando il brief lo chiede esplicitamente.

## I 3 strati + choreography + timing (philosophy.md)

- **3 motion layers:** primary (azione principale), secondary (ombre, icone che si spostano), ambient (gradienti, pulsazioni). Mai flat.
- **Personality archetype:** Playful / Premium / Corporate / Energetic — una per progetto, applicata con coerenza.
- **Tabelle durata/easing:** tooltip 80-120ms, button 120-180ms, icon 150-250ms, card 200-350ms, modal 300-400ms, page 400-600ms, dramatic 600-1200ms. Easing standard: Material 3 `(0.2,0,0,1)`, MD3 Emphasized `(0.05,0.7,0.1,1)`, Apple HIG `(0.25,0.1,0.25,1)`.
- **Direzione:** entrance=decelerate, exit=accelerate.
- **Choreography:** 1/3 rule, stagger budget <500ms, counter-motion, setup→azione→risoluzione.
- **Disney principles** adattati a UI (anticipation, follow-through, squash & stretch).

Tutto **implementation-agnostic** (CSS/WAAPI/Motion/GSAP/Lottie/Three.js).

## Deliver-and-verify oggettivo (verify.md)

Poiché il modello di sessione (DeepSeek V4) non è multimodale, la skill produce un **report strutturato** con parametri verificabili oggettivamente:

- Proprietà animate: solo `transform`/`opacity` (GPU-safe) o layout-triggering?
- Durata vs soglia per tipo di elemento.
- Direzione easing (entrance=decel, exit=accel).
- 3 strati presenti (primary/secondary/ambient).
- Totale stagger <500ms; 1/3 rule rispettata.
- `prefers-reduced-motion` gestito.
- Nessun hex/px hardcoded che viola i token (se `design-system` presente).

L'agente verifica via strumenti (computed style, DOM, script audit) e **segnala esplicitamente "NON VERIFICABILE VISIVAMENTE"** per la resa estetica che l'utente controllerà nel browser. Niente affermazioni false.

## Auto-refresh tendenze (motion-refresh.js)

`/motion-refresh` rigenera una reference di pattern/tecniche di tendenza da fonti live (blog trend motion 2026, Awwwards/DesignRush/School of Motion). La filosofia è fissa (in `philosophy.md`); il catalogo di esempi/trend si aggiorna. Struttura a list → JSON.

## Dipendenze

- Node v24 (già disponibile), modulo `node:test` per i test.
- **Nessun** pacchetto npm, **nessun** MCP obbligatorio.
- `motion-refresh.js` fa fetch live da fonti di tendenza ma con fallback offline (funzioni pure testabili).
- Skill globale in `C:\Users\Kyrig\.agents\skills\motion\` — auto-rilevata da OpenCode via `SKILL.md`.

## Test / verifica

- `node --test` su `timing.test.js` + `motion-refresh.test.js` — attesi PASS.
- Smoke: `node scripts/motion-refresh.js` scrive il catalogo (fallback offline, non fallisce).
- Contrasto/report: `validateTiming` produce `{ok, errors[]}`.

## Questioni aperte

1. **Repo git dedicato:** come `design-system`, la skill motion vive in `C:\Users\Kyrig\.agents\skills\motion\` con un repo git dedicato per il versioning/review (identità locale `Kyrig // kyrig@local.local`).
2. **Fetch live `/motion-refresh`:** integrazione completa con fonti live rimandata a follow-up per mantenere i test offline (v1 con funzioni pure catalogo vuoto/init). Stesso limite intenzionale di `design-system` Task 5.
3. **Coerenza terminologica cross-skill:** verificare che i tipi di motion e i nomi dei pattern non collidano con la reference `design-system`.

## Criteri di completamento

- `SKILL.md`, `philosophy.md`, `priority-ladder.md`, `verify.md` in italiano, pure istruzioni.
- `scripts/timing.js` + `scripts/timing.test.js` (TDD) e `scripts/motion-refresh.js` + `scripts/motion-refresh.test.js` (TDD) — test PASS.
- Gate anti-slop motion (2D + 3D) presente e binario.
- Ladder anti-3D con ladder rule esplicita.
- Report strutturato `verify.md` con marcatura "NON VERIFICABILE VISIVAMENTE".
- Nessun MCP obbligatorio; nessun modello diverso da DeepSeek V4.
- Commit nel repo git dedicato (in `C:\Users\Kyrig\.agents\skills\motion\`).
