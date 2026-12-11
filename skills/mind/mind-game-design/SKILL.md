---
name: mind-game-design
description: >
  Metodo di design di videogiochi che parte dal verbo e non dal genere: carte-verbo con vincolo,
  prova di feel a 60 secondi in grigio, loop e numeri nei dati, direzione visiva/audio con un solo
  effetto firma, playtest come prova falsificabile, anti-slop a 12 check. Attivazione: "ho un'idea di
  gioco", "definisci il concept", "il salto non si sente", "bilanciare il loop", "che direzione
  visiva", "perche' non e' divertente", review anti-slop di un gioco. Si usa da sola per un intervento
  puntuale (concept, feel, loop, direzione, playtest) o dentro mind-game-pipeline. NON e' per il
  progetto end-to-end (→ mind-game-pipeline), NON per UI web (→ frontend-design/design-system), NON
  per produrre file immagine (→ mind-image/mind-mark), NON per bug di codice (→ mind-debugging), NON
  per copy/naming (→ mind-copy/stop-slop).
---

# mind-game-design — Il verbo prima del tema

Un gioco non e' un tema, un genere o una lista di feature. E' **un verbo che il giocatore ripete per scelta**. Questa skill difende quella frase: dal concept al playtest, ogni passo produce una prova, non un aggettivo.

## Leggi di ferro

| # | Legge | Conseguenza operativa |
|---|-------|----------------------|
| 1 | **Il core loop comanda sullo scope.** | Doppio profilo: `Hook-First` (concept inediti a singolo input: il genere e' un output) oppure `Combat-First` (Action-RPG/Souls-like: si fissa subito il **Triangolo Tattico** e la Combat Spec numerica senza gimmick da minigioco). |
| 2 | **Niente arte prima che il verbo regga.** | Stage di prova in grigio: primitivi, una scena, nessun asset. |
| 3 | **La divertibilita' e' un'ipotesi falsificabile.** | Clip registrata + comportamento osservato + una domanda binaria. Mai un voto. |
| 4 | **I numeri stanno nei dati.** | Ogni costante ha valore, range, unita' e motivo in un file di tuning. Zero numeri magici nel codice. |
| 5 | **Il design e' un contratto di vincoli, non un GDD.** | Una pagina: verbo, loop, sconfitta, numeri, divieti, firma. La prosa che non si puo' testare e' rumore. |
| 6 | **Un solo effetto firma.** | Un elemento memorabile (meccanica, visivo o audio). Il resto e' restraint. |
| 7 | **Ogni asset ha un passaporto.** | Provenienza, licenza, modifica, AI si/no. Nessun file senza riga nel ledger. |
| 8 | **Kill e' un esito legittimo.** | Il processo puo' chiudersi con "non diverte" + postmortem. E' un successo del metodo, non un fallimento. |
| 9 | **La UI non e' un layer: e' la grammatica del gioco.** | Flusso, HUD, stati, input e accessibilita' si progettano prima della slice, non dopo. |
| 10 | **Prima il playbook del task, poi il motore.** | `references/task-routing.md`: engine/versione + genere + disciplina, exact-set massimo 3 e prova separata per ogni livello. |

## Quando si attiva

| Richiesta | Rotta |
|---|---|
| Concept, verbo, twist, "che gioco ci faccio con questa idea" | `mind-game-design` (F0-F1) |
| "Il salto e' moscio", "non si sente il colpo", tuning del feel | `mind-game-design` (F2) + `feel-engineer` |
| Prototipo usa-e-getta da una domanda, senza arte/contenuto finale | `mind-game-design` (F2b, `references/prototype-fast.md`) |
| Loop, economia, difficolta', numeri, bilanciamento | `mind-game-design` (F3) |
| Direzione visiva/audio, palette, silhouette, UI di gioco | `mind-game-design` (F4) + `game-art-director` |
| Flusso, HUD, menu, pausa, morte, impostazioni, input, accessibilita' | `mind-game-design` (F4b) + `game-ui-designer` |
| "Perche' non diverte?", playtest, review anti-slop | `mind-game-design` (F5) + `playtest-critic` |
| Gioco end-to-end (concetto → slice → build) | `mind-game-pipeline` |
| UI web/app non di gioco | `frontend-design` → `design-system` |
| Produrre o convertire file immagine | `mind-image` (segno nuovo → `mind-mark`) |
| Bug di codice, crash, regressione | `mind-debugging` |
| Nome del gioco, testi, store copy | `mind-copy` → `stop-slop` |

## Il metodo in 6 fasi

### F0 — Contesto e vincoli (senza vincoli non c'e' invenzione)

- [ ] Piattaforma, durata sessione, target (chi gioca e in che contesto), scope bloccato per la slice (**1P locale**, 1 archetipo/arma, 1 micro-area; multiplayer/classi/fazioni/economia avanzata in `BACKLOG-POST-SLICE.md`, vietato fino a G6B).
- [ ] Motore e adapter scelti e registrati (→ `references/engine-adapters.md`).
- [ ] Task routing eseguito e salvato prima del motore: `node tools/game-router.mjs --root <progetto> --task "<task>" --out <routing.json>`; leggi solo i `selected` (→ `references/task-routing.md`).
- [ ] **Divieti**: 3 cose che questo gioco non fara' (niente crafting, niente open world, niente dialoghi).
- [ ] Criterio di successo osservabile (es. "3 tester su 5 rifanno il livello senza chiederglielo").
- [ ] `GDD.md` di una pagina e `FEATURES.md` con link/stato secondo `references/game-docs.md`; ogni fase aggiorna l'indice solo dopo la prova.
- [ ] Niente Keyframe visivo ne' palette in F0: si spostano all'inizio di F4 per non bloccare il greybox.

Senza un divieto il modello produce la mediana del training set. Il divieto e' il generatore.

Ogni fase che tocca motore o asset riesegue `references/task-routing.md` sul proprio task. Un routing precedente non copre una disciplina nuova; oltre 3 capability la richiesta si divide, non si tagliano playbook a caso. Il file di fase cita i playbook letti e la decisione applicata.

### F1 — Core Loop: `Hook-First` (Carte-Verbo) o `Combat-First` (Triangolo Tattico + Combat Spec)

- [ ] **Profilo `Hook-First` (concept inediti a singolo input):** Genera 3 carte-verbo con un input dominante e un vincolo (→ `references/verbo-e-inventiva.md`).
- [ ] **Profilo `Combat-First` (Action-RPG / Souls-like):** Niente gimmick o minigiochi. Sostituisci le carte-verbo con il **Triangolo Tattico** (es. *Leggere → Sbilanciare → Punire*) e produci la **Combat Spec numerica** prima di aprire il motore:
  - **Action Economy:** Stamina, Focus/Mana, costo dell'avidita' (animazioni non cancellabili).
  - **Frame Data & Feel:** Startup, Active, Recovery (in ms/frame), Hitstop, Input Buffering (ms), i-frames.
  - **Reazione Nemica:** Postura/Stagger, *tell* visivi leggibili prima del colpo, finestre di punizione.
  - **Esportazione dati:** Parametri gia' pronti per `Resource` (`.tres`) o `.json` (zero numeri magici).
- [ ] Ogni carta Hook: `input → verbo → risposta del mondo → tensione → cosa la rende non-mediana`.
- [ ] Applica i test di morte alle Hook: skin, mediana, swap, seconda sessione.
- [ ] Sceglie l'utente. Una sola opzione sopravvive; le scartate restano con il motivo di esclusione.

Template della carta:

```
CARTA <n>
Verbo:            <cosa fa il giocatore, al presente>
Input:            <un solo input dominante>
Risposta:         <cosa cambia nel mondo, entro 100 ms>
Tensione:         <la scelta che il verbo impone>
Vincolo:          <la restrizione che lo rende non-generico>
Firma:            <l'unica cosa che si ricordera'>
Test di morte:    skin <passa/fallisce> | mediana <passa/fallisce> | swap <passa/fallisce>
```

### F2 — Prova di feel (60 secondi, in grigio)

- [ ] Una scena, primitivi, nessun asset, nessun audio di produzione.
- [ ] Solo il verbo scelto, ripetibile, con un bersaglio o un ostacolo.
- [ ] Taratura con numeri espliciti (→ `references/feel.md`), una variabile per volta.
- [ ] Misura input→risposta a frame (target percepito < 100 ms).
- [ ] Registra una clip di 30-60 secondi come evidenza.
- [ ] Playtest a freddo con 3-5 persone (opzionale in F2/Stage 2; **5 esterni obbligatori** alla vertical slice in F5/Stage 6B) (→ `references/playtest.md`).

Gate: in **Solo/Dev** vale la checklist tecnica di feel verificata dal developer sulla clip 30-60s (input→risposta < 100ms, input buffering, hitstop, risposta postura/stagger) contro 2 archetipi nemici base; **con tester esterni**, almeno 3 su 5 rifanno l'azione senza che venga chiesto. Massimo 3 prove con una sola ipotesi di correzione per volta.

### F2b — Prototype fast (alternativa breve, non vertical slice)

Per una singola domanda usa-e-getta applica `references/prototype-fast.md`: `QUESTION / KEEP IF / KILL IF / TIMEBOX`, una scena grigia, debug HUD minimo, 3-5 parametri nei dati e clip. Esiti **KEEP / RETUNE / KILL**, oppure `BLOCKED` se manca la prova. Niente menu, arte finale, save o contenuto. Se serve una slice per publisher si passa a `mind-game-pipeline`; il nome "prototipo" non cancella i gate.

### F3 — Loop e numeri

- [ ] Quattro livelli di loop: momento (1-5 s), incontro (30-120 s), sessione (5-20 min), meta (ore).
- [ ] Sconfitta: cosa perde il giocatore, in quanto tempo, puo' recuperare, cosa impara.
- [ ] Rischio/ricompensa: il rischio e' scelto, visibile, proporzionato.
- [ ] Economia: fonti e pozzi, tetto, inflazione; in single-player e' pacing, non monetizzazione.
- [ ] Tutte le costanti in un file dati, con range e motivo (→ `references/loop-e-numeri.md`).
- [ ] Metriche target dichiarate: tempo alla prima vittoria, morti per incontro, tempo di completamento.

### F4 — Direzione visiva e audio

- [ ] Una frase: "Questo gioco sembra ___ e suona come ___."
- [ ] 3 riferimenti, almeno 2 fuori dai videogiochi.
- [ ] Palette a ruoli (sfondo, terreno, giocatore, minaccia, ricompensa, UI) con contrasto verificato.
- [ ] Regola di silhouette: giocatore/minaccia/ricompensa leggibili a 64 px e in scala di grigi.
- [ ] **Un** effetto firma; al massimo 2 effetti secondari.
- [ ] Audio a 4 strati (musica, ambiente, SFX, UI), silenzio usato come strumento.
- [ ] UI: un solo linguaggio, niente default del motore; dropdown, scrollbar, slider e toggle col tema di progetto (→ `references/controlli-motore.md`).
- [ ] UI/UX: flusso, HUD, schermate, stati, input e accessibilita' (→ F4b, `references/ui-ux-gioco.md`).
- [ ] Piano asset con licenze e provenienza (→ `references/asset-provenienza.md`).
- [ ] Asset 3D da script versionati, non da `.blend` modificati a mano senza traccia (→ `references/blender.md`, gate `validate_asset.py`). Per ciò che è unico e non descrivibile a parole: image→3D locale con trellis.cpp, poi QA (→ `references/generative-3d.md`).

Gate: l'utente approva `GAME.md` prima che venga prodotto un solo asset.

### F4b — UI/UX

La UI non e' la pelle del gioco: e' il modo in cui il giocatore capisce cosa puo' fare e cosa e' successo. Si progetta **prima** della slice, con la stessa serieta' del verbo (→ `references/ui-ux-gioco.md`).

- [ ] **Flusso** completo: prima apertura → titolo → gioco → pausa → morte/riprova → impostazioni → uscita, con vie d'uscita e caricamenti onesti.
- [ ] **HUD**: solo cio' che serve a decidere adesso; ogni elemento con una motivazione.
- [ ] **Schermate**: una per funzione, ognuna con **matrice di stati** (default, focus, press, disabled, loading, empty, error, offline, conferma).
- [ ] **Wireframe** con contenuto reale, 16:9 / 21:9 / 4:3, safe area mobile, stringa piu' lunga.
- [ ] **Input**: matrice tastiera/gamepad/touch, rimappatura, hold/toggle, glifi dinamici, focus visibile.
- [ ] **Accessibilita'**: sottotitoli, scala UI, contrasto, riduzione shake/flash, assist, ridondanza dei canali.
- [ ] **Localizzazione**: chiavi esterne, stringa piu' lunga, RTL, font, niente testo in texture.
- [ ] **Performance UI**: canvas, atlanti, niente layout per frame, overdraw.
- [ ] **Controlli del motore** (→ `references/controlli-motore.md`): un tema per progetto, zero sprite/skin di default in build, lista del dropdown e scrollbar comprese.
- [ ] **Onboarding**: insegna con il livello; massimo 3 righe prima del primo gesto; tutorial saltabile.

Gate: nessuna schermata senza wireframe e stati; nessun flusso senza via d'uscita; il gioco si raggiunge in ≤3 input (salvo motivo dichiarato); accessibilita' minima presente; percorso gamepad completo; nessun controllo con la pelle di default del motore.

### F4c — Prova di produzione (dentro la pipeline)

- [ ] Prima della vertical slice, costruisci una beauty corner giocabile di 30-60 secondi con camera, asset, UI, VFX e audio di produzione.
- [ ] Applica `references/presentation-gate.md`: stessa inquadratura del target, tre aspect ratio, grayscale, clip e rubrica a 12 criteri.
- [ ] L'implementer legge le prove, il `playtest-critic` le rivede in contesto fresco, l'orchestratore le apre personalmente. L'art director non si auto-approva.
- [ ] Qualsiasi evidenza mancante o riga non verificata produce `BLOCKED`; test e build verdi non sbloccano il gate.

### F5 — Playtest e verdetto

- [ ] 5 tester esterni a freddo, persone reali e non sviluppatori o agenti AI, nessuna spiegazione oltre ai comandi.
- [ ] Osserva: primo gesto, punto di confusione, morti, retry volontari, momento migliore, abbandono.
- [ ] Domande non pilotanti: "cosa stavi cercando di fare?", "cosa ti aspettavi?", "lo rifaresti? perche'?".
- [ ] Registra clip + tabella per tester.
- [ ] Verdetto esplicito: **KEEP** / **ITERATE** (una sola ipotesi) / **KILL** (con motivo). Dentro la pipeline, se i 5 tester non sono disponibili il risultato e' **BLOCKED**, non un KEEP con una nota aperta.

## Anti-slop: 12 check binari

Dettaglio, esempi PASS/FAIL e tells AI in `references/anti-slop-giochi.md`.

| # | Check | FAIL se |
|---|-------|---------|
| 1 | Verbo prima del genere | Il pitch e' "un <genere> con <tema>" senza triangolo tattico ne' carta-verbo |
| 2 | Look non di default | Primitivi, skybox, font o luci del motore in una build consegnata |
| 3 | Juice con causa | Shake/particelle/suono su ogni evento, senza gerarchia |
| 4 | Loop prima del contenuto | Livelli o asset prodotti prima della prova di feel |
| 5 | Design testabile | Oltre una pagina di prosa prima di qualcosa di giocabile |
| 6 | Insegnare, non spiegare | Piu' di 3 righe di tutorial prima del primo gesto |
| 7 | Difficolta' non numerica | Solo HP/danno moltiplicati per "difficile" |
| 8 | Narrazione guadagnata | Lore in blocco prima che il giocatore sia coinvolto |
| 9 | Coerenza degli asset | Asset di stili diversi accostati senza regia |
| 10 | Scelta reale | Scelte senza conseguenza osservabile |
| 11 | Scala guadagnata | Open world/100 livelli al primo progetto |
| 12 | UI intenzionale | Testi, bottoni e icone del motore o misti |

## Contratto di design (una pagina)

```markdown
# <nome> — contratto di design
Verbo: <frase>
Vincolo: <la restrizione che genera il gioco>
Loop: <momento> -> <incontro> -> <sessione> -> <meta>
Sconfitta: <cosa perde, quando, cosa impara>
Numeri chiave: <costante = valore (range) — motivo>
Firma: <l'unica cosa memorabile>
Divieti: <3 cose che non faremo>
Successo: <criterio osservabile>
Rischio aperto: <l'ipotesi piu' fragile>
```

## Anti-pattern

| Anti-pattern | Correzione |
|---|---|
| "Facciamo un platformer" senza spec | F1-Hook: verbo + vincolo, il genere arriva dopo; F1-Combat: triangolo tattico + Combat Spec dal riferimento |
| Progettare il mondo prima del verbo | F2 in grigio, una scena |
| Chiamare "juice" l'effetto decorativo | La risposta deve nascere dal verbo, non aggiunta dopo |
| Bilanciare a sensazione | File dati + range + metrica target |
| Tutorial per spiegare un verbo confuso | Se serve spiegarlo, il verbo e' confuso: torna a F1 |
| 20 pagine di GDD | Una pagina di contratto + prototipo |
| Asset presi "da internet" | Ledger con licenza, o non entrano |
| Continuare per orgoglio | Kill dopo 3 prove senza replay desire |
| UI come skin della direzione artistica | F4b: flusso, stati, input e accessibilita' prima della slice |
| Menu che si spiega con un tutorial | Se serve spiegarlo, il menu e' sbagliato |

## COORDINAMENTO

- **→ mind-game-pipeline**: la pipeline orchestra queste fasi con stato su file e gate; questa skill e' la dottrina che ogni stage applica.
- **→ game-director**: F0, F1, F3; scrive brief, carte-verbo, loop.
- **→ feel-engineer**: F2 e implementazione; numeri nei dati, evidenza misurata.
- **→ game-art-director**: F4; `GAME.md`, palette, silhouette, firma, piano asset.
- **→ game-ui-designer**: F4b; flusso, HUD, schermate, stati, input, accessibilita', localizzazione, performance UI.
- **→ playtest-critic**: F5; read-only, giudizio avversariale con evidenza.
- **→ frontend-design / design-system**: solo la UI di gioco (HUD, menu) quando serve un sistema di token.
- **→ mind-image / mind-mark**: produzione file immagine e segno (icona, logo).
- **→ mind-copy / stop-slop**: nome, testi, store page.
- **→ mind-testing / mind-verification**: test automatici, build, gate finale.
- **→ mind-debugging**: un difetto riproducibile non e' un problema di design.
- **→ mind-consult (sage)**: decisione strategica (motore, piattaforma, monetizzazione) prima di impegnare settimane.

## Gate

Nessun concept e' "pronto" senza: (1) una carta-verbo con vincolo (Hook) oppure triangolo tattico + Combat Spec (Combat-First), (2) una prova di feel registrata, (3) un contratto di una pagina con numeri e divieti. Se manca uno dei tre, la fase non e' chiusa.
