---
name: mind-game-pipeline
description: >
  Pipeline end-to-end per videogiochi: brief -> verbo/spec -> feel in grigio -> loop -> direzione/UI ->
  beauty corner in-engine -> vertical slice con playtest esterno -> contenuto -> test -> build -> verifica.
  Attivazione: "voglio fare un gioco",
  "portalo a una vertical slice", "pipeline per il gioco", "sviluppa il gioco
  end-to-end". Usa cinque agenti dedicati (game-director, game-art-director, game-ui-designer,
  feel-engineer, playtest-critic) e la dottrina di mind-game-design. NON e' per un intervento puntuale su concept,
  feel, loop o direzione (→ mind-game-design), NON per UI web (→ mind-pipeline), NON per app mobile
  (→ mind-mobile-pipeline), NON per un motore specifico: il motore e' un adapter registrato.
---

# mind-game-pipeline — Dal verbo alla build

La pipeline esiste per impedire la sequenza che produce slop: **contenuto -> arte -> "e' un gioco?"**. Qui l'ordine e' invertito: prima si prova il verbo, poi si costruisce il mondo.

## Leggi di ferro

| # | Legge | Conseguenza |
|---|-------|-------------|
| 1 | **Lo stato vive su file, non nella chat.** | Ogni stage scrive il suo file in `.mind/games/<slug>/` e aggiorna `state.json`. |
| 2 | **Nessuno stage senza gate.** | Un gate non superato non si aggira: si torna allo stage che lo ha prodotto. |
| 3 | **Niente arte prima del verbo.** | Stage 2 in grigio, una scena, zero asset. |
| 4 | **Niente contenuto prima della slice.** | Stage 7 solo dopo i gate G6A e G6B. |
| 5 | **La divertibilita' e' un'evidenza.** | Clip registrata + comportamento osservato. Mai "sembra divertente". |
| 6 | **Kill e' un esito.** | Dopo 3 prove senza replay desire il concept si chiude con postmortem. |
| 7 | **Ogni asset ha un passaporto.** | `ASSETS.md` aggiornato prima del build. Nessun "da verificare". |
| 8 | **Un solo adapter per progetto.** | Motore, versione, pipeline e tool MCP registrati in `00-brief.md` e `state.json`. |
| 9 | **Gate finale unico.** | `mind-verification` con evidenza fresca, poi memoria. |
| 10 | **Build verde non significa presentazione finita.** | Stage 6A applica `presentation-gate.md`: stessa camera, asset/UI/audio finali e tre letture. |
| 11 | **Un'evidenza assente blocca, non si commenta.** | Senza prova di produzione o tester esterni lo stato e' `BLOCKED`; vietati `KEEP`, release e contenuto oltre la slice. |
| 12 | **Niente motore senza task routing.** | `task-routing.md` seleziona al massimo 3 playbook engine/genere/disciplina e salva `routing-<stage>.json` prima del codice. |

## Quando si attiva

| Richiesta | Rotta |
|---|---|
| Gioco end-to-end (concetto → build giocabile) | `mind-game-pipeline` |
| Solo concept/verbo, feel, loop, direzione, playtest | `mind-game-design` (rotta singola) |
| Prototipo usa-e-getta da una domanda, senza produzione | `mind-game-design` F2b (`prototype-fast.md`), non questa pipeline |
| Feature con UI+BE (non gioco) | `mind-pipeline` |
| App mobile | `mind-mobile-pipeline` |
| Solo build/release di un gioco gia' pronto | `mind-release-pipeline` |
| Bug riproducibile | `mind-debugging` |
| Asset raster / icone | `mind-image` / `mind-mark` |
| Asset 3D (prop, kit, blockout) | adapter Blender: `tools/blender` (→ `mind-game-design/references/blender.md`) |
| Asset unici non modellabili a parole | image→3D locale (trellis.cpp, Vulkan) + QA obbligatorio (→ `mind-game-design/references/generative-3d.md`) |
| Dubbio | se attraversa ≥3 fasi con consegna unica e stato su file → pipeline |

## Stato condiviso

Cartella: `.mind/games/<slug>/` (slug kebab-case, derivato dal verbo o dal mondo, mai un nome-style-AI).

| File | Contenuto | Owner |
|---|---|---|
| `state.json` | intent, stage, gate superati, tentativi, decisioni, domande aperte, budget | orchestratore |
| `routing-<stage>.json` | engine/versione, exact-set di playbook e path da leggere per il task dello stage | orchestratore + owner dello stage |
| `GDD.md` / `FEATURES.md` | contratto di una pagina e indice feature con stato, artefatto, prova e owner | game-director + owner dello stage |
| `00-brief.md` | fantasia, piattaforma, durata, scope (1P/1 arma/1 micro-area), divieti, criterio di successo, adapter | game-director |
| `BACKLOG-POST-SLICE.md` | feature rinviate (multiplayer, classi, fazioni, economia avanzata) — vietato fino a G6B | game-director |
| `01-verbi.md` / `01-combat-spec.md` | `Hook-First`: 3 carte + test di morte; `Combat-First`: Triangolo Tattico + Combat Spec | game-director + feel-engineer |
| `02-prova.md` | build grigia, parametri, misura input→risposta, clip, playtest | feel-engineer + playtest-critic |
| `03-loop.md` | quattro livelli, sconfitta, rischio/ricompensa, tabella tuning, metriche | game-director + feel-engineer |
| `04-direzione.md` | GAME.md: frase, riferimenti, palette, silhouette, camera, firma, linguaggio visivo UI, audio | game-art-director |
| `ASSETS.md` | ledger provenienza/licenza/AI/budget | game-art-director |
| `05-uiux.md` | flusso, HUD, schermate, stati, input, accessibilita', localizzazione, performance UI | game-ui-designer |
| `06-production.md` | beauty corner, target/frame/clip, rubrica, autolettura, review e decisione orchestratore | game-art-director + feel-engineer + playtest-critic |
| `06-slice.md` / `06-playtest.md` + `06-playtest.json` | slice, report/clip dei 5 esterni e gate leggibile dal checker | feel-engineer + playtest-critic |
| `07-contenuto.md` | template dati, tooling, localizzazione, accessibilita' | feel-engineer |
| `08-test.md` | test automatici, playthrough, performance, regressioni | mind-testing + playtest-critic |
| `09-build.md` | build riproducibile, versione, piattaforma, disclosure, rollback | mind-devops / mind-release |
| `10-verifica.md` | gate finale, verdetto keep/kill, postmortem, memoria | mind-verification |

Ogni stage legge solo i file che gli servono. Nessun subagent riceve la storia completa: riceve il brief, i path e il criterio del gate. Prima di toccare motore, codice o asset, lo stage applica `mind-game-design/references/task-routing.md`, salva `routing-<stage>.json` e legge solo i playbook selezionati; `split-required` o motore ambiguo bloccano lo stage. Ogni stage aggiorna `FEATURES.md` dopo la propria evidenza, mai prima.

## Stage

### Stage 0 — Brief e divieti

Owner: `game-director`. Produce `00-brief.md`, `GDD.md` e `FEATURES.md` secondo `mind-game-design/references/game-docs.md`.
- Fantasia del giocatore in una frase; piattaforma; durata sessione; pubblico.
- **3 divieti** espliciti (cosa il gioco non fara').
- Criterio di successo osservabile.
- Adapter: motore, versione, render/UI/input, tool MCP/CLI (→ `mind-game-design/references/engine-adapters.md`).
- **Scope Lock della Slice:** Rigorosamente **1P locale (Single Player)**, 1 archetipo/arma, 1 micro-area, 5-15 minuti. Eventuali feature multiplayer, classi multiple, fazioni ed economia avanzata vanno in `BACKLOG-POST-SLICE.md` e sono vietati fino al superamento di G6B.

**Gate G0**: la frase contiene l'esperienza core; i divieti sono 3 e verificabili; lo scope della slice e' bloccato su 1P/1 arma/1 micro-area; l'adapter e' registrato; `routing-00.json` ha `status=routed`, engine/versione ed exact-set verificato; GDD e feature index hanno link validi. *(Nota: il Keyframe visivo e la palette si spostano all'inizio dello Stage 4 per non bloccare il greybox dello Stage 2).*

### Stage 1 — Core Loop e Combat Spec (Hook-First / Combat-First)

Owner: `game-director` + `feel-engineer`, decisione dell'utente. Produce `01-verbi.md` (Hook-First) oppure `01-combat-spec.md` (Combat-First).
- **Profilo `Hook-First` (concept inediti a singolo input):** 3 carte-verbo + test di morte (→ `verbo-e-inventiva.md`).
- **Profilo `Combat-First` (Action-RPG / Souls-like):** sostituisce le carte-verbo gimmick con il **Triangolo Tattico** (es. *Leggere → Sbilanciare → Punire*) e richiede una **Combat Spec numerica** prima di aprire il motore (Action Economy, Stamina, Focus, Frame Data: Startup/Active/Recovery, Hitstop, Input Buffering, i-frames, Postura/Stagger) gia' strutturata per essere esportata in file `Resource` (`.tres`) o `.json`.

**Gate G1 (utente)**: meccanica core approvata e spec numerica pronta per il motore, senza gimmick fuori tono.

### Stage 2 — Prova di feel (60 secondi, in grigio)

Owner: `feel-engineer`; osserva `playtest-critic`. Produce `02-prova.md` + clip.
- Una scena in grigio (greybox), primitivi, nessun asset, nessun audio di produzione.
- Tutti i parametri esposti in file dati esterni al codice (`Resource` `.tres` / `.json` modificabili a caldo, o `ScriptableObject`); zero numeri magici negli script.
- Misura input→risposta a frame (target < 100 ms), verifica di **Input Buffering**, **Hitstop**, **i-frames** e **risposta Postura/Stagger** (→ `feel.md`).
- **Verifica G2 (Dual-Mode):**
  - *Modalita' Solo/Dev (obbligatoria):* checklist tecnica di feel verificata dal developer su clip di 30-60s (input→risposta < 100ms, input buffering, hitstop, risposta postura) contro 2 archetipi nemici base.
  - *Modalita' Esterna (opzionale allo Stage 2, obbligatoria allo Stage 6B):* 5 tester esterni a freddo; un agente non conta come tester.

**Gate G2**: checklist tecnica di feel superata su clip 30-60s (e 3/5 tester se eseguiti in Stage 2), **oppure** una sola ipotesi di correzione numerica nei dati e nuova prova (max 3 prove).

### Stage 3 — Loop e numeri

Owner: `game-director` + `feel-engineer`. Produce `03-loop.md`.
- Quattro livelli di loop, sconfitta, rischio/ricompensa, economia.
- Tutte le costanti in un file dati con valore, range, unita', motivo, testato si/no (→ `loop-e-numeri.md`).
- Metriche target dichiarate prima di misurare.

**Gate G3**: ogni numero ha una riga con motivo e range; nessun numero magico nel codice; la sconfitta insegna qualcosa; le metriche target sono osservabili.

### Stage 4 — Direzione visiva e audio

Owner: `game-art-director`. Produce `04-direzione.md` + `ASSETS.md`.
- Keyframe iniziale (spostato da G0): 1-2 immagini del look target + scelta utente registrata, palette campionata dal keyframe.
- GAME.md: frase, 3 riferimenti (≥2 fuori dai videogiochi), palette a ruoli, silhouette, camera, **un** effetto firma, UI, audio (→ `direzione-visiva-audio.md`).
- Piano asset con fonte, licenza, AI si/no, costo, priorita' (→ `asset-provenienza.md`).
- Asset 3D: generati da script (`tools/blender/gen_*.py`) e validati prima dell'import; il `.fbx` e' un artefatto, lo script e' la fonte (→ `blender.md`).
- Prima di modellare: cerca in CC0 con `tools/polyhaven/ph.mjs` (Poly Haven, md5 verificato e riga di ledger automatica). L'ordine e' CC0 -> interno -> AI -> comprato (→ `asset-provenienza.md`).
- 12 check anti-slop compilati (→ `anti-slop-giochi.md`).
- Hero-first: UN asset eroe approvato a scala di gioco prima del set; famiglie dal seed,
  manifest con approvazioni, QA deterministico (→ `famiglie-asset.md`).

**Gate G4 (utente)**: direzione approvata prima di produrre un asset; nessun asset con "uso commerciale: da verificare"; i 12 check passano o le deviazioni sono motivate dal brief.

### Stage 5 — UI/UX

Owner: `game-ui-designer` + `game-art-director`. Produce `05-uiux.md` + wireframe.
- **Flusso** completo: prima apertura → titolo → gioco → pausa → morte/riprova → impostazioni → uscita, con vie d'uscita e caricamenti onesti.
- **HUD** minimo: ogni elemento deve rendere possibile una decisione.
- **Schermate** con matrice di stati: default, focus, press, disabled, loading, empty, error, offline, conferma.
- **Wireframe** con contenuto reale, 16:9 / 21:9 / 4:3, safe area mobile, stringa piu' lunga.
- **Input**: matrice tastiera/gamepad/touch, rimappatura, hold/toggle, glifi dinamici, focus visibile.
- **Accessibilita'**: sottotitoli, scala UI, contrasto, riduzione shake/flash, assist, ridondanza dei canali.
- **Localizzazione**: chiavi esterne, stringa piu' lunga, RTL, font, niente testo in texture.
- **Performance UI**: canvas, atlanti, niente layout per frame, overdraw (→ `mind-game-design/references/ui-ux-gioco.md`).
- **Controlli del motore**: dropdown, scrollbar, slider, toggle e input field con il tema di progetto, mai con la skin di default; lista del dropdown e scrollbar comprese (→ `mind-game-design/references/controlli-motore.md`).

**Gate G5**: ogni schermata ha wireframe e matrice di stati; ogni flusso ha una via d'uscita; accessibilita' minima presente; gioco raggiungibile in ≤3 input (salvo motivo dichiarato); percorso gamepad completo; i cinque scatti mostrano zero controlli con la skin di default del motore.

### Stage 6A — Prova di produzione (beauty corner)

Owner: `game-art-director` + `feel-engineer`; revisione indipendente di `playtest-critic`; lettura finale dell'orchestratore. Produce `06-production.md` + `.mind/games/<slug>/visual/06-production/`.
- 30-60 secondi giocabili con il verbo reale, la camera reale e un percorso che contiene asset eroe, ambiente, interazione, animazioni/VFX, HUD e audio di produzione.
- Applica senza riformularla `mind-game-design/references/presentation-gate.md`: target e tre frame, grayscale, clip con audio, rubrica a 12 criteri e tre letture.
- Nessun placeholder, default del motore o asset temporaneo nel percorso visibile. Ogni file presente ha una riga completa in `ASSETS.md`.
- Se il target e' irraggiungibile, si torna a G4 per una nuova approvazione; non si sposta la camera e non si rigenera il target per nascondere il divario.

**Gate G6A**: tutte le righe valide della rubrica passano; implementer, revisore indipendente e orchestratore hanno letto le prove; `review.md` non contiene FAIL o non-verificato. `node tools/game-gate-check.mjs --production .mind/games/<slug>` deve restituire G6A OK. Se manca un file, un tool o un revisore: **BLOCKED**, non PASS.

### Stage 6B — Vertical slice e playtest esterno

Owner: `feel-engineer` + `game-art-director`; giudica `playtest-critic`. Produce `06-slice.md` + `06-playtest.md`.
- 5 minuti, inizio-fine, tutti i sistemi, stessa qualita' dimostrata in G6A e in un'area completa.
- Menu, pausa, impostazioni minime, uscita; salvataggio se richiesto.
- Accessibilita' minima: rimappatura, sottotitoli, scala UI, riduzione shake/particelle.
- Nessun placeholder nel percorso critico; nessuna regressione visiva/audio rispetto a G6A senza rieseguire quel gate.
- **5 tester esterni a freddo**, non sviluppatori e non agenti AI. Sessioni e clip separate; nessuna spiegazione oltre ai comandi. Un cold-run dell'agente puo' trovare difetti ma non conta come tester umano.

**Gate G6B**: almeno **4/5** tester arrivano alla fine senza aiuto; nessun dead end o bloccante aperto; la build parte da sola; report, clip e verdetto sono collegati. `node tools/game-gate-check.mjs --playtest .mind/games/<slug>` deve restituire G6B OK. Se i tester non sono disponibili: **BLOCKED**; vietato dichiarare la slice riuscita o pubblicabile.

### Stage 7 — Contenuto e tooling

Owner: `feel-engineer`. Produce `07-contenuto.md`.
- Template di livello/incontro data-only: aggiungere contenuto non richiede codice.
- Livelli: grafo stanze + reachability con chiavi + beat di ritmo come dati; blockout
  prima del vestito, dress solo dopo i check (→ `livello-design.md`).
- Quest giocabile minima se il gioco ha NPC/luoghi: obiettivo HUD + dialoghi + marker
  + inventario + salvataggio (→ `mind-game-design/references/quest-base.md`).
- Tool di authoring se servono; documentati.
- Localizzazione: chiavi esterne, nessuna stringa hardcoded.
- Performance con il contenuto completo, non solo con la scena di prova.
- Lista di taglio applicata: cio' che non entra e' dichiarato.

**Gate G7**: aggiungere un livello richiede solo dati; nessuna stringa hardcoded; il budget performance regge con il contenuto; la lista di taglio e' rispettata.

### Stage 8 — Test e performance

Owner: `mind-testing` + `playtest-critic`. Produce `08-test.md`.
- EditMode per logica, PlayMode per interazione; suite verde.
- Playthrough automatico o scriptato del percorso critico.
- Performance misurata sul target: frame time, GC, memoria, caricamento.
- Regressione: i numeri di feel e le meccaniche restano quelli approvati.
- Soak test (30 minuti) per leak e stati bloccati.

**Gate G8**: suite verde senza skip/only; playthrough completo; budget rispettati sul target; nessuna regressione sui numeri del gate G3.

### Stage 9 — Build e distribuzione

Owner: `mind-devops` + `mind-release`. Produce `09-build.md`.
- Build riproducibile: script versionato, stessa versione di motore/package, log pulito.
- Versione semantica, changelog, checksum.
- Piattaforma target verificata (avvio, input, risoluzione, salvataggio).
- Store/itch: pagina, requisiti, **disclosure del contenuto AI** secondo la politica corrente.
- Rollback: build precedente nota e funzionante.

**Gate G9**: build riproducibile e avviabile su target pulito; log senza errori; disclosure e licenze a posto; rollback pronto.

### Stage 10 — Verifica e postmortem

Owner: `mind-verification`. Produce `10-verifica.md`.
- Evidenza fresca su tutto il delta: test, build, performance, requisiti di `00-brief.md`.
- L'orchestratore riapre personalmente le prove G6A e i report/clip G6B; verifica che tutti i gate G0-G9 siano passati nell'ordine e che nessun `BLOCKED` sia aperto.
- Aggiorna `FEATURES.md` solo dopo le prove ed esegue `node tools/game-docs-check.mjs .mind/games/<slug>`: link/stati/prove devono risultare validi; il checker non sostituisce il confronto semantico con codice e build.
- Esegue `node tools/game-gate-check.mjs --final .mind/games/<slug>`: richiede G0-G9, G6A/G6B, docs valide, `10-verifica.md` e `publication_status=keep`; un errore lascia lo stato BLOCKED/ITERATE.
- Verdetto: **KEEP** (si pubblica) / **ITERATE** (una sola lista di fix) / **KILL** (postmortem). Test o build verdi non compensano G6A/G6B mancanti.
- Postmortem: cosa ha funzionato, dove si e' perso tempo, cosa cambia nel prossimo progetto.
- Memoria: pattern, decisioni, errori, adapter.

**Gate G10**: ogni criterio del brief ha evidenza; G6A e G6B sono superati e riletti; feature index e link/prove passano il docs checker; il final gate checker restituisce G10 OK; nessun `BLOCKED` e' aperto; nessuna affermazione senza output; il verdetto e' scritto. Se manca una prova obbligatoria lo stato resta `BLOCKED`, anche se tutto il resto e' verde.

## Budget e stop

- Max **2 concept** e **3 prove di feel** per progetto.
- Max **3 subagent paralleli**; solo su file disgiunti.
- Max **10 iterazioni** per stage; stop a **3 fallimenti consecutivi**.
- Timebox di default in `state.json`: brief 1 g, feel 2 g, loop 2 g, direzione 2 g, UI/UX 2 g, produzione 3 g, slice 11 g, contenuto 2 settimane, test/build 3 g.
- Allo scadere del timebox si **decide** (taglio, kill, rinvio esplicito), non si proroga in silenzio.

## state.json

Lo schema JSON completo e' in `references/artefatti.md`, sezione `state.json`.

Lo stage successivo aggiorna `current_stage` e `gates_passed` **solo** dopo aver scritto l'evidenza. Se un subagent si perde, si riparte dall'ultimo gate superato leggendo il file, non dalla memoria della chat. `publication_status=blocked` richiede `blocked_reason`, owner e prova mancante; solo la stessa prova, rieseguita e letta, puo' sbloccarlo. Una build tecnica puo' esistere come `candidate`, ma `keep` richiede G10.

## Anti-pattern

Le trappole e i ritorni canonici sono in `references/anti-pattern.md`. Due blocchi restano sempre visibili: build verde senza G6A/G6B = `BLOCKED`; motore aperto prima del task routing = Stage da rifare.

## COORDINAMENTO

Owner: `game-director` (0/1/3), `feel-engineer` (2/3/6/7), `game-art-director` (4/6), `game-ui-designer` (5/6), `playtest-critic` (2/6/8). `mind-testing` chiude 8, `mind-devops`/`mind-release` 9, `mind-verification` 10. `mind-game-design` resta la dottrina; security, i18n, asset, copy, architettura, git e debugging sono mappati in `references/coordinamento.md`.

## Gate finale

Nessun gioco e' "fatto" senza: G6A con presentazione finale verificata, G6B con 5 tester esterni e almeno 4/5 completamenti, build riproducibile su target pulito, suite verde, playthrough completo, performance misurate, feature index verificato, licenze e disclosure a posto, verdetto scritto. Se manca una prova obbligatoria la pipeline e' `BLOCKED`, non chiusa.
