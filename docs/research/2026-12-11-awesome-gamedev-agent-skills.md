# awesome-gamedev-agent-skills: valutazione e integrazione mind

Data: 11 dicembre 2026
Fonte unica del ciclo: https://github.com/gamedev-skills/awesome-gamedev-agent-skills
Commit acquisito e verificato nel clone locale: `38c4a0267b7fc7e454a53186992ba30d209f04ac`.

## Verdetto

La fonte è utile come **fornitore selettivo di adapter, checker e playbook**, non come orchestratore da installare. `using-mind` resta il router globale e `mind-game-pipeline` resta la pipeline. Le capability upstream vengono lette dentro i singoli stage, al massimo tre per task, senza aggiungere 79 descrizioni al catalogo.

La scelta che un'installazione standard non farebbe è separare due domande:

1. **Quali istruzioni servono a questo task?** → `tools/game-router.mjs` + registry machine-readable.
2. **Quale evidenza dimostra che il risultato è finito?** → scala statico/headless/export/eseguibile/renderer/dispositivo/playtest, con G6A e G6B indipendenti.

Una build verde non risponde alla seconda domanda.

## Fonte, licenza e maturità

- 79 skill su 12 motori, più discipline, generi e workflow.
- Licenza Apache-2.0; copyright e trademark notes conservati in `LICENSE` e `NOTICE` nel vendor.
- Il commit è pinato; `main` e il sito generato non sono dipendenze operative.
- Il repository dichiara controlli sui motori e test reali, ma la propria pagina `evals/RESULTS.md` elenca come non eseguiti Unity Editor, Unreal Editor, Roblox Studio e build Godot C# .NET.
- Il vendoring conserva `docs/VERSION-SUPPORT.md`, ma la versione del progetto reale ha precedenza sulle baseline upstream.

## Cosa misura davvero il 98,7%

`evals/RESULTS.md` descrive 366 prompt e, per Opus 5.5 con descrizioni v2, riporta:

- precision 0,973 e recall 0,963;
- 98,7% sulla classe `should`;
- 80,0% sulla classe `combo`;
- judge automatico, non utenti.

Il numero pubblicizzato non è quindi un'accuratezza end-to-end. Inoltre, nei casi should/combo la selezione può contenere elementi extra senza fallire il requisito di inclusione: non dimostra l'exact-set minimo. Solo `unity-build-size` e `game-docs` hanno un outcome A/B descritto; non esiste una validazione equivalente sulla qualità visiva o sul divertimento dei giochi prodotti.

Conseguenza: i prompt upstream non diventano golden truth. Il router mind usa exact-set, failure injection, split oltre tre capability e test locali separati dal routing globale.

## Decisioni di integrazione

| Area upstream | Decisione mind | Motivo |
|---|---|---|
| Router globale | Non adottato; vendorizzate solo detection e custom-engine reference | Evita un secondo router e ownership duplicate |
| 79 skill nel discovery | Rifiutato | Costo di contesto e routing parallelo |
| 15 capability selezionate | Vendorizzate in `upstream-docs`, nessun `SKILL.md` attivo | Playbook on-demand per engine/task/genere |
| Godot checker e asset tools | Adottati con test copiati | Contratti CLI e failure injection utili |
| `prototype-fast` | Pattern riscritto in `references/prototype-fast.md` | Brief/containment utili; hard-code dei valori incompatibile con mind |
| `game-docs` | Pattern riscritto su `.mind/games` + checker locale | Evita un secondo sistema documentale |
| `game-feel`, `level-design`, `game-ui-ux`, `rpg`, `platformer`, save | On-demand, non regole universali | Numeri e pattern vanno verificati sul progetto |
| Installer/marketplace/sponsor | Esclusi | Non necessari al runtime |
| CI e claim engine-checked | Non usati come prova del gioco | CI/headless non misurano resa, divertimento o playtest |

Il dettaglio di file inclusi, esclusi e limiti è nel [VENDOR.md](../../skills/mind/mind-game-design/references/vendor/awesome-gamedev-agent-skills/VENDOR.md).

## Difetti della pipeline precedente

La baseline su 18 casi è documentata in [2026-12-11-game-pipeline-eval.md](../eval/2026-12-11-game-pipeline-eval.md): 6 PASS e 12 FAIL.

- G4 approvava la direzione, ma nessun gate misurava il risultato finale contro il keyframe.
- G6 verificava il completamento della slice, non la qualità di produzione.
- L'assenza di playtest esterno poteva restare una nota aperta invece di bloccare la chiusura.
- Engine e adapter erano registrati, ma non esisteva una composizione testabile engine + genere + disciplina.
- Prototipo rapido e docs vivevano senza un percorso/checker dedicato.

Il caso Raphael confermava il rischio: build e numeri di test verdi, mentre arte/audio di produzione e playtest esterno restavano aperti. Questo non viene trattato come prova statistica, ma come golden failure del gate.

## Nuova architettura

### Task routing

`game-router-registry.json` contiene moduli, path, keyword, priorità e default. `game-router.mjs`:

- rileva Godot/Unity e versione dai file reali;
- gestisce engine testuale solo se manca un fingerprint;
- restituisce `routed`, `unknown`, `ambiguous`, `conflict`, `unsupported` o `split-required`;
- seleziona engine → genere → disciplina, massimo 3;
- salva `routing-<stage>.json` prima del codice;
- ha `--check` per path, default e assenza di `SKILL.md` nel vendor.

### Production gate

`presentation-gate.md` è l'unica fonte di G6A. Una beauty corner giocabile di 30-60 secondi usa la camera reale e produce target, tre aspect ratio, grayscale, clip con audio, autolettura e review. Dodici criteri binari coprono composizione, valori, palette, silhouette, luce/materia, famiglie asset, ambiente, VFX, UI, audio, import e leggibilità.

Implementer, revisore indipendente e orchestratore leggono le prove. L'art director non si auto-approva; un file mancante produce `BLOCKED`.

### Human gate

G6B richiede 5 persone esterne, non sviluppatori e non AI, con clip separate. Almeno 4/5 completano senza aiuto e nessun bloccante resta aperto. Un cold-run AI può affiancare la review tecnica, ma non conta come tester. Senza persone o prove la pipeline non emette KEEP.

`game-gate-check.mjs` rende i gate controllabili: `evidence.json` contiene 12 criteri e tre review; `06-playtest.json` contiene 5 record umani con clip e completamenti. Il modo `--final` richiede anche G0-G9, docs valide e `publication_status=keep`. Il tool valida struttura e dichiarazioni, non sostituisce la lettura estetica né prova l'identità dei tester.

### Docs e prototipo

`GDD.md` resta entro una pagina; `FEATURES.md` collega ogni stato a un artefatto e, per production/slice/shipped, a una prova. `game-docs-check.mjs` valida link, stati e blocked reason, dichiarando esplicitamente di non verificare la verità semantica.

`prototype-fast.md` aggiunge un percorso breve QUESTION/KEEP IF/KILL IF/TIMEBOX con greybox, dati esterni, clip e keep/retune/kill. Non è una scorciatoia per una vertical slice publisher.

## Verifica del subset

Comando eseguito nella radice del vendor:

```powershell
python -m unittest discover -s tests -p "test_*.py" -v
```

Risultato: **53 test eseguiti, OK, 3 skip**. Gli skip riguardano caratteri non consentiti nei filename Windows, creazione symlink e permessi POSIX. Pillow era già disponibile; nessuna dipendenza è stata installata.

La verifica dei checker non viene presentata come verifica di un gioco o dei motori completi.
