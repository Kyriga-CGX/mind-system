# Vendored subset — awesome-gamedev-agent-skills

- Fonte: https://github.com/gamedev-skills/awesome-gamedev-agent-skills
- Commit pin: `38c4a0267b7fc7e454a53186992ba30d209f04ac` (7 dicembre 2026)
- Data vendoring: 11 dicembre 2026
- Licenza: Apache-2.0; vedere `LICENSE` e `NOTICE` inclusi.
- Autore upstream: Abhishek Barali e contributor. Nessuna affiliazione o endorsement dei titolari dei motori è implicita.

## Perché questo subset

Il subset fornisce adapter, checker e playbook on-demand a `mind-game-design`. Non sostituisce `using-mind` o `mind-game-pipeline`, non entra nel catalogo globale delle skill e non introduce un secondo router.

Sono incluse 15 capability su 79:

- Godot: `godot-gdscript`, `godot-nodes-scenes`, `godot-3d-essentials`, `godot-gdscript-headless-testing`, `godot-export`, `godot-2d-movement`.
- Unity: `unity-csharp-scripting`, `unity-scriptableobjects`.
- Discipline: `create-game-assets`, `game-feel`, `level-design`, `game-ui-ux`, `save-systems`.
- Generi: `rpg`, `platformer`.

Sono incluse inoltre:

- `router/references/engine-detection.md` e `custom-engines.md` per fingerprint e fallback, non il router upstream.
- `docs/VERSION-SUPPORT.md` per le baseline datate; la versione del progetto reale ha sempre precedenza.
- `evals/RESULTS.md` e `evals/README.md` per conservare metodo e limiti delle eval dichiarate.
- `tests/test_check_godot_project.py` e `tests/test_asset_tools.py` per i checker inclusi.

## Modifiche locali

- Ogni `SKILL.md` upstream è stato spostato senza cambiarne il contenuto in `upstream-docs/<nome>.md`. In questo modo resta consultabile ma non viene auto-caricato come skill.
- Non sono stati modificati gli altri file upstream in questo vendoring. I wrapper e le regole mind vivono fuori dal subset.
- `SHA256SUMS.txt` fotografa i file acquisiti; va rigenerato a ogni sync deliberato del subset. Per i file testuali gli hash normalizzano CRLF in LF, così il controllo resta identico su Windows e Unix; i binari usano i byte originali.

## Esclusioni deliberate

- Le altre 64 skill, il router completo, installer, marketplace, sito e sponsor: non necessari al runtime mind, con overlap di ownership e costo di routing.
- I 366 prompt upstream come golden truth: extra skill non fanno fallire molti casi e alcune ownership sono obsolete per il metodo mind.
- `prototype-fast`: si adottano brief, containment e keep/kill/retune nei nostri artefatti, mantenendo i numeri nei dati invece dell'hard-code consentito upstream.
- `game-docs`: si adotta il controllo link/status nel formato `.mind/games`, non un secondo sistema documentale.
- Binari di motori, Pillow o altre dipendenze: non distribuiti qui; le rispettive licenze e installazioni restano separate.
- `tests/test_godot_examples.py`: attraversa capability escluse; i test locali coprono solo i moduli effettivamente vendorizzati.

## Limiti ereditati

- La CI upstream sul commit è verde, ma non configura Unity Editor, Unreal Editor o Roblox Studio; non prova quei runtime.
- La pass rate pubblicizzata del 98,7% riguarda i prompt `should`, non l'accuratezza complessiva né l'exact-set minimo.
- Le eval sono per lo più model-judge e single-run; solo due skill hanno outcome A/B pubblicati.
- Un parser statico non è un compilatore; un check headless non valuta look, divertimento o soft-lock reali.
- Gli helper raster misurano vincoli tecnici, non provano silhouette, seam, pivot, topologia, licenza o produzione final-ready.
- Le API version-sensitive vanno ricontrollate sulla versione del progetto e sulla documentazione ufficiale prima dell'uso.

Questi limiti sono il motivo per cui la scala di evidenza mind resta: lint → compile/headless → export → eseguibile → frame sul renderer target → dispositivo → playtest umano. Nessun livello sostituisce il successivo.

## Verifica locale del vendoring

Il 11 dicembre 2026, da questa directory: `python -m unittest discover -s tests -p "test_*.py" -v` → **53 test eseguiti, OK, 3 skip**. Skip: filename con controlli non consentiti da Windows, symlink non creabili, permessi POSIX. Pillow era già presente; nessuna installazione eseguita.
