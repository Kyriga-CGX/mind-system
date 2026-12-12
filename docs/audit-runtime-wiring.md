# Audit runtime wiring — mind-system V4

Data: 2026-12-12
Scopo: stabilire quali componenti dell'orchestrazione sono davvero invocati dal runtime
OpenCode e quali esistono solo come librerie, documenti o test isolati.

Metodo: lettura del codice reale, della configurazione OpenCode attiva e dei tipi del
pacchetto `@opencode/plugin`; `npm test` come baseline. Nessuna affermazione basata su memoria.

## Baseline test

Comando:

```powershell
npm test
```

Output essenziale:

```
Test Files  4 failed | 17 passed (21)
     Tests  1 failed | 243 passed (244)
```

Fallimenti:
- `.mind/coordinator/state-machine.test.ts > rejects gate when not at a gate point`
  (il test contraddice il codice: dopo `passGate` il codice mette `pendingGate = true`).
- `scripts/discord-announce.test.mjs`, `scripts/git-hook-pre-push.test.mjs`,
  `.opencode/plugins/discord-pending.test.mjs`: `No test suite found`. Sono file
  `node:test`, non vitest, e vengono raccolti comunque dalla glob di vitest.

Questi fallimenti sono preesistenti e non introdotti da questo lavoro.

## Configurazione attiva

`.mind/plugin/opencode-plugin-mind-v4.ts` è dichiarato solo in `package.json`
(`"opencode": { "plugins": [...] }`). La configurazione che OpenCode carica davvero è
`~/.config/opencode/opencode.jsonc`, che elenca:

```jsonc
"plugins": ["@tarquinen/opencode-dcp@3.2.0", "./plugins/mind-sync-status"],
"skills": ["~/.config/opencode/mind/skills"]
```

Il plugin mind-v4 **non è nella lista**. La skill sono 61 nella cartella globale; il repo
ne contiene 3 (`ecosystem-health-check`, `mind-game-skills`, `vendor`).

Conseguenza: allo stato attuale il plugin non viene eseguito da OpenCode. Anche se lo
fosse, l'API usata non è quella reale (vedi sotto).

## Componenti collegati / scollegati

| Componente | Stato | Prova |
|---|---|---|
| Router (`decide`, `classifyIntent`) | libreria, non chiamato dal plugin | `.mind/plugin/opencode-plugin-mind-v4.ts:111` → `MIND_ROUTE: null` |
| Barra | caricata una volta in `setup` | `opencode-plugin-mind-v4.ts:92-93`; nessuna rilettura |
| Iniezione contesto | metadata, non visibile al modello | i tipi reali dicono: `metadata` "is not sent to the model" (`@opencode/ai` / `session.d.ts`) |
| Gate su write/edit | stub | `opencode-plugin-mind-v4.ts:189-192` |
| skills-used | array vuoto hardcoded | `opencode-plugin-mind-v4.ts:206` |
| Visual gate | screenshot placeholder | `.mind/gates/visual-gate.ts:7-11, 44-46` |
| Playable gate | non esiste | nessun file |
| State machine | gate unico per tutti gli stage; nessuna evidenza obbligatoria | `.mind/coordinator/state-machine.ts:85-116` |
| `memoryBoost` | calcola score ma `preferredRoute: null` | `.mind/router/classifiers.ts:235-238` |
| Classifier security/onboarding | assenti | `.mind/router/classifiers.ts:11-112` |
| Rotte duplicate | due `DEFAULT_ROUTES` divergenti | `types.ts:158-239` vs `default-routes.ts:33-129` |
| Budget | controlla il burst prima di iterazioni/fallimenti | `.mind/coordinator/budget.ts:56-99` |
| Preflight | solo booleani auto-dichiarati | `.mind/coordinator/budget.ts:104-106` |
| Lock blackboard | non atomico, nessun stale lock | `.mind/coordinator/blackboard.ts:34-57` |
| JSON illeggibile | `null` silenzioso | `blackboard.ts:144-149, 253-262` |
| Dispatcher | path Windows hardcoded, citazioni casuali | `.mind/coordinator/dispatcher.ts:60,106` |

## Mismatch API del plugin

Il plugin usa una forma inventata:

```ts
ctx.session.hook("prompt", (event) => { event.metadata.MIND_ROUTE = ... })
```

L'API reale (`@opencode/plugin@2.5.1`) offre:
- `session.hook("prompt", SessionPrompt)` — legge `prompt.prompt.text`, ma il `metadata`
  è "for reading only; it is not sent to the model";
- `session.hook("context", SessionContext)` — espone `system: SystemPart[]`, cioè il punto
  in cui un testo diventa **visibile al modello**;
- `tool.hook("execute.before", …)` con `input: unknown` (non `output.args`);
- `tool.hook("execute.after", …)` per registrare l'esito dei tool;
- `storage.get/set` per la persistenza.

`SystemPart` supporta `cache: { type: "ephemeral" | "persistent" }`, quindi il prefisso
stabile può essere marcato per la prompt cache.

## Priorità

1. **P0 — Playable Gate**: senza un gate che misura movimento reale, il sistema non può
   distinguere una scena viva da un cubo fermo. È il difetto che produce "quadrati che non
   si muovono".
2. **P1 — Wiring del plugin**: router chiamato a ogni prompt, scheda rotta iniettata nel
   `context` hook, barra distillata e riletta su modifica, evidenza di gate registrata.
3. **P1 — Rotta game**: riconoscere engine/dimensione/genere e spezzare gli stage.
4. **P2 — Bug strutturali**: fonte unica delle rotte, classifier security/onboarding,
   `memoryBoost`, state machine con evidenza, budget, preflight, lock, errori JSON.
5. **P2 — Dieta contesto / dispatcher**: modalità local-model, persona off, brief compatti,
   niente path hardcoded.
6. **P3 — Riproducibilità**: typecheck, README onesto, manifest skill esterne.

## Vincoli ambientali

- Node 24.18; `ws` disponibile; `vite`/`vitest` disponibili.
- Edge presente (`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`);
  nessun Playwright/Puppeteer. Il gate web userà Edge headless via CDP.
- Godot non installato: l'adapter Godot deve restituire `BLOCKED`, mai `PASS`.
- 3 file non tracciati dell'utente (`.mind/duo-brief.md`, `.mind/duo-handoff.md`,
  `.mind/visual/mind-sync-button/bloccato.html`) non vanno toccati né committati.

## Post-fix (2026-12-12)

Stato dopo le correzioni di questa sessione; i test citati sono in `npm test`.

| Problema di baseline | Stato | Evidenza |
|---|---|---|
| plugin non caricato | risolto: path directory | log `configured plugin path must be a directory` → fix `./.mind/plugin`; dopo il reload `loading plugin id="…\\.mind\\plugin" entrypoint=…opencode-plugin-mind-v4.ts` |
| plugin caricato due volte | risolto: una sola fonte | rimosso dal `opencode.jsonc` del repo; resta solo globale; guardia anti-doppia iniezione nel hook `context` |
| `MIND_ROUTE: null` | risolto | `opencode-plugin-mind-v4.test.ts` → rotta `gioco`, gate `playable` |
| rotta nei metadata, non visibile | risolto | hook `context` inietta due `SystemPart`; test dedicato |
| barra caricata una volta | risolto | `BarraCache` rilegge su `mtime`; test "reads a barra change without restarting" |
| gate write/edit stub | risolto | `completion-guard.ts`; test "blocks DONE without gate evidence" |
| skills-used sempre vuote | risolto | test "persists real skills, tools and gates on idle" |
| visual gate placeholder | risolto | screenshot reali + pixel/SSIM con `pngjs`; 7 test |
| nessun playable gate | risolto | `playable-gate.ts` + fixture PASS/FAIL + Godot BLOCKED |
| rotte duplicate | risolto | `default-routes.ts` re-esporta da `types.ts`; test di uguaglianza |
| classifier security/onboarding | risolto | test dedicati |
| `memoryBoost` null | risolto | restituisce `preferredRoute`; test |
| state machine senza evidenza | risolto | `stageEvidence` obbligatoria; test |
| budget burst prima dei limiti | risolto | test "does not let a valid preflight bypass ..." |
| preflight a booleani | risolto | deriva file disgiunti e brief completi; test |
| lock non atomico / stale | risolto | `openSync("wx")` + stale recovery; test |
| JSON illeggibile → null | risolto | `ArtifactReadError` + log; test |
| Godot senza misura | migliorato | parser `PLAYABLE_PROBE`; senza harness resta BLOCKED |
| trigger eval rumoroso | risolto | casi con skill assenti → SKIP; `--strict` per il gate |
| plugin solo repo-scoped | strumento pronto | `scripts/install-mind-plugin.mjs --check/--apply` con backup |
| verifica non aggregata | risolto | `npm run verify` (typecheck + vitest + node:test + gate) |
| scenario finale non testato end-to-end | risolto | `tests/integration/playable-flow.test.ts` |
| metriche solo in memoria | risolto | collector scrive JSONL, dashboard legge il file, soglie per direzione |
| 19 pipeline non collegate | risolto a sistemi | 6 sistemi + 3 rotte speciali in `router/systems.ts`; test per ogni mapping |
| skill registry non filtrato | parziale, opt-in | `skills.transform` + probe `.mind/diag/skill-transform.jsonl`; spento di default |
| costo contesto non misurato | risolto | `scripts/measure-skill-context.mjs`: 30.905 char → 850–3.276 per sistema |

Parzialmente risolto: il filtro delle skill esiste ma è **opt-in** e distruttivo; va validato in una
sessione live prima di attivarlo. Senza filtro, le descrizioni delle 76 skill restano nel system
prompt deciso da OpenCode; la scheda iniettata riduce la scelta e le skill da caricare, non i token
delle descrizioni.
