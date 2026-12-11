# Task routing — engine, genere, disciplina prima del motore

`using-mind` resta l'unico router globale. Questo è un selettore locale di playbook tecnici dentro `mind-game-design`: non crea skill, non cambia INTENT e non sostituisce i gate.

## Regola

Prima di aprire il motore o produrre asset, instrada il task corrente e salva il risultato:

```powershell
node "<mind-game-design>/tools/game-router.mjs" --root "<progetto>" --task "<task specifico>" --out ".mind/games/<slug>/routing-<stage>.json"
```

Per un progetto nuovo senza fingerprint, nomina il motore nella richiesta oppure usa `--engine godot|unity` dopo averlo scelto con l'utente. Il registry supporta Godot e Unity; per un motore custom leggi `vendor/awesome-gamedev-agent-skills/router/references/custom-engines.md` e registra l'adapter prima del codice.

Il comando `--check` verifica registry, path, integrità di tutti gli hash vendor e assenza di `SKILL.md` auto-caricabili:

```powershell
node "<mind-game-design>/tools/game-router.mjs" --check
```

## Exact-set e budget

- Un task produce **1 engine + 0..1 genere + 0..1 disciplina**, mai più di **3 playbook**.
- Leggi soltanto i path in `selected`, nell'ordine engine → genere → disciplina. I path sono relativi alla cartella `mind-game-design`.
- Non leggere il catalogo intero, gli altri documenti in `upstream-docs/` o il router upstream.
- `split-required` scatta anche con due generi o due discipline dentro il budget di tre: dividi il task e riesegui. Non scartare una capability solo per rientrare nel budget.
- Le esclusioni esplicite (`senza`, `without`, `no`, `non`, `nessun...`) non selezionano la capability negata nella stessa clausola; `non solo` e `not only` restano richieste positive. Se la frase mescola esclusioni e requisiti in modo ambiguo, dividi il task invece di forzare il routing.
- `unknown`, `ambiguous`, `conflict` e `unsupported` bloccano il codice. Risolvi il motore con un fingerprint, una scelta utente o un adapter registrato; mai indovinare API.
- La versione rilevata dal progetto vince sulle baseline vendorizzate. Se è `unknown` o più recente, dichiara il limite e consulta la documentazione ufficiale prima di usare API version-sensitive.

Dopo la lettura, il file di stage riporta una tabella `Playbook | path | decisione applicata`. Se un playbook non ha cambiato nessuna decisione, il routing era probabilmente sbagliato: rieseguilo sul task reale.

## Slot per stage

| Stage | Task da instradare | Evidenza attesa |
|---|---|---|
| G0 | Detection engine/versione + adapter | `routing-00.json`, nessun engine caricato da supposizione |
| G2 | Controller, combat/feel, test della scena grigia | Playbook engine + eventuale genere/feel prima degli script |
| G3 | Statistiche, inventario, economia, salvataggio richiesti dal loop | Genere/disciplina solo se presenti nel task |
| G4 | Direzione e produzione della famiglia asset | `create-game-assets` + importer engine quando serve |
| G5 | HUD, menu, focus, safe area, accessibilità | `game-ui-ux` + adapter UI del motore |
| G6A | Beauty corner e import degli asset | Routing produzione + `presentation-gate.md`; nessun check headless conta come prova visiva |
| G6B | Slice, persistenza e percorso critico | Solo le capability della slice; tester umani restano obbligatori |
| G7 | Livello, gating, contenuto data-only | `level-design` o genere pertinente |
| G8 | Test headless, failure injection, performance | Runner/test del motore + prova sul target |
| G9 | Export e pacchetto | `godot-export` o build pipeline Unity registrata |

## Scala di evidenza

Ogni affermazione dichiara il livello raggiunto:

1. **Lint/statico**: path, sintassi testuale, manifest.
2. **Compile/headless**: codice caricato, logica o scena istanziata, exit code reale.
3. **Export**: preset e pacchetto prodotti senza errori.
4. **Eseguibile**: build avviata fuori dall'editor.
5. **Renderer target**: frame e clip letti alla camera e risoluzione reali.
6. **Dispositivo**: input, performance e persistenza misurati sull'hardware target.
7. **Playtest umano**: comportamento osservato su persone esterne.

Un livello non può impersonare il successivo. In particolare: parser ≠ compilatore, headless ≠ resa visiva, screenshot editor ≠ build, cold-run AI ≠ tester umano.

## Esecuzione dei tool vendorizzati

- Non installare dipendenze o eseguire installer upstream automaticamente.
- Leggi il tool prima dell'uso, verifica gli argomenti e usa exit code 0/1/2 come contratto: 0 pass, 1 difetto trovato, 2 uso/ambiente non valido.
- Caricare scene o script può eseguire codice del progetto: fallo solo su progetto autorizzato e fidato.
- I checker statici non sostituiscono compile/test; i check raster non sostituiscono `presentation-gate.md`.
- I test upstream copiati provano i checker, non il gioco e non tutte le versioni dei motori.
