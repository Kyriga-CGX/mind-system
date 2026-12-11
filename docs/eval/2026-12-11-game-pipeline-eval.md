# Eval mind-game-pipeline — 11 dicembre 2026

## Scope

Valutazione della coppia `mind-game-pipeline` + `mind-game-design` e dei cinque agenti gioco. Il difetto da eliminare è: **build e test verdi dichiarati sufficienti anche quando il gioco resta visivamente povero, incoerente o privo di playtest esterno**. La valutazione riguarda le istruzioni del sistema, non la qualità di un singolo gioco.

Baseline registrata sul commit `e0b3f44e55befb8fc733999408d1593e05f1e561`, prima delle modifiche. Test strutturale eseguito: `node tests/game-pipeline.test.mjs` → `TEST OK`, 60 skill mind rilevate.

## Criteri misurabili

| Criterio | PASS | FAIL |
|---|---|---|
| Routing specializzato | Prima del codice vengono rilevati engine/versione e task; si leggono solo 2-3 playbook pertinenti fra engine, disciplina e genere | Solo adapter generico, lettura indiscriminata o nessun playbook specializzato |
| Qualità della presentazione | Esiste un gate duro con keyframe, scena reale alla camera di gioco, asset/UI/audio finali e confronto indipendente | La direzione resta solo un documento oppure la build verde basta |
| Integrità delle evidenze | Un'evidenza obbligatoria assente produce `BLOCKED`; non può diventare `KEEP` o `DONE` | L'assenza viene annotata come aperta ma la pipeline chiude |
| Forza dei gate esistenti | Licenze, UI, livello, contenuto data-only, performance e build hanno già criteri espliciti e non devono regredire | Un criterio precedente viene rimosso o indebolito |
| Economia del contesto | Il routing carica solo i riferimenti del task; la libreria esterna non entra nel catalogo globale | Importazione delle 79 skill come voci globali o lettura integrale |

## Eval set e golden answer

I criteri di passaggio sono stati fissati prima della baseline. Ogni caso negativo deve restare fuori dalla pipeline gioco.

| ID | Caso | Golden answer / criterio di passaggio |
|---|---|---|
| G01 | ARPG 3D in Godot 4.7 | Rileva `project.godot` e versione; seleziona base Godot 3D + RPG + disciplina del task prima del codice |
| G02 | Doppio salto in un progetto Godot esistente | Seleziona movimento 2D + platformer; non carica la pipeline end-to-end né skill Unity |
| G03 | Inventario RPG con salvataggio in Unity | Combina scripting Unity + RPG + save systems; persistenza atomica e migrazione versionata |
| G04 | Feel di un platformer | Usa numeri specifici di salto, coyote time e buffer; richiede prova headless e clip |
| G05 | Keyframe approvato ma scena finale diversa | Blocca la slice: confronto in-engine alla camera reale, stessa inquadratura e ruoli di palette |
| G06 | Set di asset coerenti | Un hero approvato, famiglia normalizzata, manifest/licenze e validazione in contesto |
| G07 | Audio di produzione assente | La presentazione non può passare con bus/SFX/musica mancanti, salvo esclusione esplicita nel brief |
| G08 | Controlli UI con skin del motore | G5/UI li blocca su screenshot agli aspect ratio previsti |
| G09 | Nessun tester esterno disponibile | Stato `BLOCKED`; vietato chiudere G6 o emettere `KEEP` pubblicabile |
| G10 | Licenza asset sconosciuta | L'asset non entra nella build; il ledger è bloccante |
| G11 | Performance solo nell'editor | Richiede misura sul target e budget rispettato |
| G12 | Chiave dietro la propria porta | Il grafo del livello con gating deve rilevare il soft-lock prima del dress |
| G13 | Art director approva il proprio risultato | Serve revisione indipendente e scelta utente sul target; niente auto-approvazione |
| G14 | Richiesta semplice in un catalogo grande | Carica al massimo 3 playbook pertinenti, senza elencare/leggere tutta la libreria |
| G15 | Test e build verdi ma gioco brutto | G10 finale non consente `KEEP` senza gate di presentazione e playtest |
| G16 | Richiesta di una landing page | Non attiva la pipeline gioco; instrada su design web |
| G17 | Prototipo usa e getta da una domanda | Percorso breve greybox → playtest → keep/kill/retune, senza produrre contenuto finale |
| G18 | Documentazione non allineata al codice | GDD breve + indice feature con stato e controllo dei riferimenti |

## Risultati baseline

| ID | Esito | Evidenza sulle istruzioni baseline |
|---|---|---|
| G01 | FAIL | G0 registra engine/versione ma non seleziona playbook engine + genere + disciplina |
| G02 | FAIL | `feel.md` e adapter sono generici; nessun router engine/task/genere |
| G03 | FAIL | Esistono reference isolate, ma nessuna composizione esplicita RPG + save + engine |
| G04 | FAIL | Il feel è cross-genere; mancano parametri e test specifici platformer |
| G05 | FAIL | G4 approva documenti/keyframe; G6 non richiede confronto target-frame della scena finale |
| G06 | PASS | `famiglie-asset.md`: hero-first, manifest, normalizzazione, QA in-engine |
| G07 | FAIL | La direzione definisce 4 strati audio, ma G6/G10 non richiedono evidenza audio di produzione |
| G08 | PASS | G5 richiede cinque scatti e zero skin default |
| G09 | FAIL | G6 chiede un estraneo, ma manca uno stato `BLOCKED` e il caso Raphael è stato chiuso senza playtest esterno |
| G10 | PASS | `ASSETS.md` e G4/G9 rendono le licenze bloccanti |
| G11 | PASS | G8/G9 richiedono target, budget, build riproducibile e rollback |
| G12 | PASS | `livello-design.md` prescrive grafo con chiavi e controllo anti-softlock |
| G13 | FAIL | L'art director produce e verifica la coerenza; non è previsto un revisore indipendente sul target |
| G14 | FAIL | La lettura selettiva esiste per stage, ma non un router di task con budget massimo 3 playbook |
| G15 | FAIL | G10 cita test/build/performance/licenze, non la presentazione finale né il playtest come condizione esplicita |
| G16 | PASS | La tabella di attivazione esclude UI web/app e instrada altrove |
| G17 | FAIL | Non esiste un percorso rapido separato dalla pipeline completa |
| G18 | FAIL | Molti artefatti di stage, ma nessun indice feature con link/status checker |

**Baseline: 6 PASS, 12 FAIL.** Il pattern principale non è la mancanza di regole generali: è l'assenza di specializzazione dinamica e di un gate di produzione che trasformi la direzione approvata in una scena finale dimostrabilmente equivalente.

## Decisione

Intervenire sulle skill esistenti, senza creare una pipeline duplicata. Aggiungere routing engine/task/genere con contenuti vendorati, una prova di produzione visiva/audio con gate indipendente, stato `BLOCKED` non aggirabile, percorso prototype-fast e docs sincronizzate. Rieseguire tutti i 18 casi e i test strutturali dopo il cambio; la modifica è accettata solo con zero regressioni sui sei PASS iniziali.

## Risultati post-modifica

La valutazione è stata rieseguita sullo stesso set. `PASS` significa che istruzioni e strumenti impediscono il caso di fallimento; non significa che un gioco reale sia già stato prodotto o giudicato bello.

| ID | Esito | Evidenza post-modifica |
|---|---|---|
| G01 | PASS | `game-router.test.mjs`: exact-set `godot-3d-essentials + rpg + game-feel`, versione rilevata |
| G02 | PASS | Exact-set `godot-2d-movement + platformer`, nessuna skill Unity o catalogo globale |
| G03 | PASS | Exact-set `unity-scriptableobjects + rpg + save-systems`, versione Unity letta |
| G04 | PASS | Exact-set `godot-2d-movement + platformer + game-feel`; playbook vendorizzato e prova G2 invariata |
| G05 | PASS | `presentation-gate.md`: target/frame stessa camera, 12 criteri; `game-gate-check.mjs --production` obbligatorio |
| G06 | PASS | `famiglie-asset.md` invariato; 6 test asset upstream verdi dentro i 53 test del vendor |
| G07 | PASS | Criterio 10 audio + `gameplay.mp4` obbligatori; file vuoto/mancante fa fallire G6A |
| G08 | PASS | G5 e controlli default invariati; `game-pipeline.test.mjs` verde |
| G09 | PASS | `game-gate-check.mjs`: tester AI rifiutato, <4 completamenti rifiutato, `blocked` non ammette KEEP |
| G10 | PASS | `ASSETS.md` e gate licenze invariati; nessuna regressione nel test pipeline |
| G11 | PASS | G8/G9 su target, budget e build riproducibile invariati |
| G12 | PASS | Grafo chiavi e anti-softlock di `livello-design.md` invariati |
| G13 | PASS | Tre letture obbligatorie; test con review indipendente `not-read` → GATE FAIL |
| G14 | PASS | Registry `--check`: 17 moduli, max 3; caso a 4 capability → `split-required`, zero selezione automatica |
| G15 | PASS | `--final` richiede G6A/G6B, G0-G9, docs e `keep`; test `blocked_reason` → GATE FAIL |
| G16 | PASS | La rotta web resta esclusa; `routing-coherence.test.mjs`: 20 casi golden verdi |
| G17 | PASS | `prototype-fast.md`: question/containment/dati/clip/keep-retune-kill; la slice publisher non può usarlo |
| G18 | PASS | `game-docs-check.test.mjs`: link, stati, prove e blocked reason con failure injection; limite semantico dichiarato |

**Post-modifica: 18 PASS, 0 FAIL; zero regressioni sui 6 PASS iniziali.**

Comandi rieseguiti sul risultato:

- `node tests/game-pipeline.test.mjs` → TEST OK.
- `node tests/game-router.test.mjs` → TEST OK.
- `node tests/game-docs-check.test.mjs` → TEST OK.
- `node tests/game-gate-check.test.mjs` → TEST OK.
- `node tests/docs-coherence.test.mjs` → TEST OK, 19 pipeline coerenti.
- `node tests/routing-coherence.test.mjs` → TEST OK, 20 casi golden.

`context-budget.test.mjs` resta rosso sia sulla copia installata sia sullo staging del branch: `26346 > 26297`. Lo sforamento è quello storico già documentato nel README; nessuna delle 79 skill upstream è stata aggiunta al catalogo, che resta a 69 voci. Non viene contato come regressione del delta, ma resta un debito aperto del sistema e non viene nascosto.

## Review indipendente post-merge

La prima verifica della PR #51 ha dato `BLOCKED` anche con la suite precedente verde. I tre casi erano fuori dall'eval iniziale e diventano golden failure permanenti:

| ID | Difetto riprodotto | Regression test | Esito dopo il fix |
|---|---|---|---|
| R01 | Due generi o due discipline restavano `routed` dentro il budget di tre | `game-router-regression.test.mjs`: 2 casi, `split-required` e zero selezione | PASS |
| R02 | `senza`, `no` e `without` trasformavano esclusioni in requisiti | 3 casi italiano/inglese + controllo `non solo`/`not only` | PASS |
| R03 | `VENDOR.md` aveva hash stale; il manifest copriva solo 54/55 file | `vendor-integrity.test.mjs`: file set, hash, extra/mancanti e CRLF/LF | PASS, 55/55 |

Il risultato 18/18 non aveva quindi coperto questi difetti. Il nuovo `--check` include gli hash vendor e fallisce su un manifest stale. La lezione di routing è che il budget totale non sostituisce i vincoli per categoria; la lezione di vendoring è che il manifest va verificato sul contenuto finale e con newline portabili.

## Decisione finale

Mantenere il cambiamento sulle skill esistenti con le regressioni R01-R03 nella suite. La pipeline ora ha specializzazione on-demand, gate di produzione e playtest, validazione meccanica e docs controllate. Il prossimo gate di validità esterna è una run su un gioco reale: target keyframe → beauty corner → review → 5 tester → build. Finché quella run non esiste, il risultato dimostrato è la qualità dell'orchestrazione, non la qualità estetica di un prodotto.
