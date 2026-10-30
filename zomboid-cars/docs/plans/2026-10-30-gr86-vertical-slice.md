# Piano: Cloud-GX Auto Show — vertical slice GR86

Goal: portare **una** auto (Toyota GR86 ZN8) da foto a veicolo guidabile in B42, passando tutti gli 8 gate dello spec, e misurare le ore reali per auto prima di impegnarsi sulle altre nove.
Architecture: tool Python headless guidati da dati. Tutti i numeri per-auto stanno in `data/cars/<car>.json`; gli script sono generici e non contengono costanti di una singola auto. Blender 5.2 `--background`, niente UI, niente dipendenze oltre `bpy`/`bmesh`.
Tech Stack: Blender 5.2.3 Python 3.13, `trellis-cli` (Vulkan, `D:\trellis-studio`), `qa_check.py` vendorizzato in mind-game-design, PowerShell come runner.
Global Constraints:
- Mod ID `CloudGXAutoShow`, niente trattino
- Un FBX per auto: corpo + parti + armatura + azioni, UV map singola, un materiale
- Ogni `file =` negli script veicolo deve essere `Modello.Nome` (bug ombra)
- Test = script Blender headless che stampano `PASS`/`FAIL` ed escono con codice diverso da 0 su FAIL. Nessun pytest, nessuna dipendenza esterna
- I tool `write`/`edit` sono negati in questo ambiente: i file si scrivono da shell
- Nessun file committato oltre `zomboid-cars/`

For agentic workers: use mind-implementation (multi-subagent parallelo)

---

## Struttura file (prima dei task)

```
zomboid-cars/
  data/cars/gr86.json          dimensioni, pannelli, ruote, sedili, fisica
  data/calibration.json        fattore di scala modello->mondo (misurato, non assunto)
  tools/cgx_common.py          costanti, IO json, assert helper, lettura bbox
  tools/cgx_generate.ps1       wrapper trellis-cli (usa solo la prima volta, poi cache)
  tools/cgx_stage2.py          weld, scala, pivot, decimazione controllata
  tools/cgx_calibrate.py       misura il fattore 1.82 su un modello vanilla
  tools/cgx_silhouette.py      render 3/4 + overlay sul riferimento
  tools/cgx_parts.py           vertex group, armatura, azioni
  tools/cgx_uv.py              layout UV verniciatura + zone mask luci
  tools/cgx_script.py          genera gli script veicolo/parti da JSON
  tools/cgx_gate.py            esegue qa_check + i check specifici del veicolo
  tests/test_stage2.py         vedi Task 3
  tests/test_calibrate.py      vedi Task 2
  tests/test_parts.py          vedi Task 6
  tests/test_uv.py             vedi Task 7
  tests/test_script.py         vedi Task 8
  tests/test_gate.py           vedi Task 9
  mod/CloudGXAutoShow/         il mod vero e proprio
docs/specs/2026-10-30-cloud-gx-auto-show-design.md
docs/plans/2026-10-30-gr86-vertical-slice.md
```

---

## Task 0: Scaffold e convenzioni

### Files
- Create: `tools/cgx_common.py`, `data/cars/gr86.json`

### Interfaces
- Produces: `cgx_common.ROOT -> Path`, `cgx_common.load_car(name) -> dict`, `cgx_common.bbox_world(objs) -> (Vector, Vector)`, `cgx_common.check(cond, label, detail="") -> bool`, `cgx_common.finish() -> None`

### Steps
- [ ] `cgx_common.check` accumula esiti e stampa `PASS <label>` / `FAIL <label> <detail>`; `finish()` stampa il riepilogo e chiama `sys.exit(1)` se c'e' almeno un FAIL
- [ ] `data/cars/gr86.json` con: `name`, `mod_id`, `model`, `dims_real` = `{"length":4.265,"width":1.775,"height":1.310}`, `wheelbase` 2.575, `mass_real` 1275, `cv` 234, `mass_pz` 986, `engine_force` 4366, `seats` 4, `panels` (vuoto, si riempie al Task 5), `wheels` (vuoto, Task 5)
- [ ] Verifica: `blender -b --python tests/test_stage2.py` fallisce con `FileNotFoundError` sul JSON del Task 3 (nessun test ancora) — invece: `python -c "import json,sys;json.load(open('data/cars/gr86.json'))"` esce 0
- [ ] Commit `chore: scaffold zomboid-cars + dati GR86`

## Task 1: Generazione del sottofondo

### Files
- Create: `tools/cgx_generate.ps1`

### Interfaces
- Consumes: foto 3/4 in `zomboid-cars/refs/gr86.jpg`
- Produces: `zomboid-cars/work/gr86/raw.glb`, log in `work/gr86/trellis.log`

### Steps
- [ ] `cgx_generate.ps1 -Car gr86`: se `work/<car>/raw.glb` esiste, esce 0 senza rigenerare (cache: 6 minuti di GPU non si buttano)
- [ ] altrimenti lancia `trellis-cli.exe <ref.jpg> <raw.glb> --res 512 --models D:\trellis-studio\models --bg-removal birefnet -s 42`, tee del log
- [ ] Verifica: `Test-Path work/gr86/raw.glb` e dimensione > 1 MB. Misurato sul probe: 5,6 MB, 363 s
- [ ] Commit `feat(gen): wrapper trellis con cache`

## Task 2: Calibrazione del fattore di scala

Il valore "1,82" e' documentato dalle guide ma **non e' verificato su questa build**. Va misurato prima di costruire qualunque offset, altrimenti ruote e aree di ingresso nascono sbagliate e si scopre dopo 4 ore.

### Files
- Create: `tools/cgx_calibrate.py`, `data/calibration.json`, `tests/test_calibrate.py`

### Interfaces
- Produces: `data/calibration.json` = `{"factor": <float>, "source_car": <str>, "bbox_model": [x,y,z], "script_extents": [x,y,z], "measured_at": <iso>}`

### Steps
- [ ] Precondizione: una copia locale del gioco (o `media/models_X` estratta dal server via docker) in `zomboid-cars/refs/vanilla/`
- [ ] `cgx_calibrate.py` importa un modello vanilla con script noto, misura la bbox, legge `extents` dallo script e calcola `factor = bbox_y / extents_y`
- [ ] `tests/test_calibrate.py` verifica che `factor` esista e stia in `[1.0, 3.0]`
- [ ] Se la cartella vanilla non c'e': il task si blocca con messaggio esplicito, non si assume 1,82
- [ ] Commit `feat(calib): fattore di scala modello->mondo misurato`

## Task 3: Pulizia e normalizzazione del sottofondo

### Files
- Create: `tools/cgx_stage2.py`, `tests/test_stage2.py`

### Interfaces
- Consumes: `work/<car>/raw.glb`
- Produces: `work/<car>/clean.blend` con un solo oggetto mesh, scala reale, pivot a terra al centro, <= 150.000 tris

### Steps
- [ ] `cgx_stage2.py --car gr86` fa, in quest'ordine: import GLB; `bmesh.ops.remove_doubles(dist=0.0004)`; scala uniforme portando la lunghezza a `dims_real.length`; trasla per `min_z = 0` e centro XY su `(0,0)`; ruota l'asse lungo su +Y
- [ ] `tests/test_stage2.py` apre `clean.blend` e verifica con `cgx_common.check`: un solo oggetto mesh; `islands <= 8`; `boundary_edges <= 5000`; ogni dimensione entro il 3% da `dims_real`; `abs(min_z) <= 0.005`
- [ ] Numero di riferimento misurato sul probe: dopo weld, 2 isole e 198 bordi aperti — se il test trova centinaia di isole, il weld non ha funzionato
- [ ] Commit `feat(stage2): weld, scala reale, pivot a terra`

## Task 4: Confronto silhouette (strumento per l'occhio umano)

Serve al Task 5: senza, "somiglia" e' un'opinione.

### Files
- Create: `tools/cgx_silhouette.py`

### Interfaces
- Consumes: `work/<car>/clean.blend`, `refs/<car>.jpg`
- Produces: `work/<car>/silhouette.png` — 3 viste (laterale, 3/4, frontale) con il render al 50% sopra la foto in scala

### Steps
- [ ] `cgx_silhouette.py --car gr86 --obj Body` renderizza workbench da 3 camere ortografiche allineate agli assi, con la lunghezza del modello mappata sulla lunghezza dell'auto nella foto
- [ ] l'overlay e' un blend 50/50: i bordi che non coincidono si vedono a occhio nudo
- [ ] Verifica: il file esiste e non e' vuoto (PNG > 20 KB)
- [ ] Commit `feat(qa): overlay silhouette su riferimento`

## Task 5: Carrozzeria a pannelli — MANUALE

Questo task non e' delegabile a un subagent: e' l'unica fase che richiede occhio. Il piano fissa solo l'accettazione.

### Files
- Modify: `work/<car>/body.blend`
- Modify: `data/cars/gr86.json` (blocco `panels`, `wheels`)

### Interfaces
- Produces: un oggetto `Body` + 6 oggetti parte (`DoorFL`, `DoorFR`, `DoorRL`, `DoorRR`, `Hood`, `Trunk`), ognuno chiuso e watertight

### Steps
- [ ] Costruisci la carrozzeria sopra il sottofondo: facce piatte, spigoli netti, niente subdivision surface oltre il livello 1
- [ ] Taglia le 6 parti lungo le linee di pannello, chiudendo i bordi aperti (le porte devono avere uno spessore, altrimenti da aperte si vede il vuoto)
- [ ] Compila `panels` nel JSON: per ogni parte, il piano di taglio e l'asse di rotazione (cerniera) in coordinate auto
- [ ] Accettazione: `cgx_silhouette.py` produce un overlay in cui, sulle tre viste, lo scarto massimo sui profili e' <= 3% della lunghezza
- [ ] Accettazione umana: il test dei 15 m (spec §9.7) sul solo corpo, con 3 persone
- [ ] Commit `feat(body): carrozzeria GR86 a pannelli`

## Task 6: Parti, armatura, animazioni

### Files
- Create: `tools/cgx_parts.py`, `tests/test_parts.py`

### Interfaces
- Consumes: `body.blend`, `panels` dal JSON
- Produces: `work/<car>/rigged.blend` con un'armatura `CGX` e le azioni `DoorFLOpen`, `DoorFROpen`, `DoorRLOpen`, `DoorRROpen`, `HoodOpen`, `TrunkOpen`

### Steps
- [ ] `cgx_parts.py` crea un vertex group per parte con nome identico all'osso, un osso per parte posizionato sulla cerniera dichiarata nel JSON, e un'azione per parte di 20 frame ruotata di 70 gradi sull'asse corretto
- [ ] join di tutti gli oggetti in un solo `Body` mantenendo i vertex group (PZ vuole un solo modello)
- [ ] `tests/test_parts.py`: esistono esattamente 6 vertex group con i nomi attesi; ogni gruppo ha >= 50 vertici; i gruppi sono disgiunti (nessun vertice in due gruppi); esistono 6 azioni; l'armatura ha 6 ossa + root
- [ ] Verifica: `qa_check` con `profile=game` non riporta `floating` sulle parti
- [ ] Commit `feat(rig): 6 parti animate sulla cerniera`

## Task 7: UV e texture

### Files
- Create: `tools/cgx_uv.py`, `tests/test_uv.py`

### Interfaces
- Produces: `work/<car>/final.fbx` con una sola UV map `UVMap` e un solo materiale; `media/textures/Vehicles/CloudGX_GT86_Tex.png` 2048x2048

### Steps
- [ ] `cgx_uv.py` fa `smart_project` sulle facce grandi, isola in un'area dedicata dell'atlante la regione "vernice" (carrozzeria esterna) e la regione "luci", poi scrive la texture con le zone mask nei canali previsti
- [ ] `tests/test_uv.py`: una sola UV map; `uv_zero_area_faces == 0`; `uv_overlap_pct < 0.5`; `uv_coverage_pct >= 60`; la texture esiste ed e' 2048x2048
- [ ] Nota C4: prima dell'export, mirror orizzontale delle sole zone con testo (in questa auto: nessuna, ma il check va nel gate per le altre)
- [ ] Commit `feat(uv): atlante verniciatura + mask luci`

## Task 8: Generatore di script veicolo

### Files
- Create: `tools/cgx_script.py`, `tests/test_script.py`
- Create (output): `mod/CloudGXAutoShow/media/scripts/vehicles/cloudgx_gt86.txt`, `mod/CloudGXAutoShow/media/scripts/Vehicles_CloudGX.txt`, `mod/CloudGXAutoShow/media/scripts/CloudGX_Parts.txt`

### Interfaces
- Consumes: `data/cars/gr86.json` + i valori fisici dello spec §6 (`mass_pz`, `engine_force`)
- Produces: i tre script sopra, piu' le chiavi di traduzione

### Steps
- [ ] `cgx_script.py --car gr86` parte da un template derivato da uno script vanilla quattro posti (copiato in `data/templates/sedan4.txt`) e sostituisce solo i valori del JSON: `mass`, `engineForce`, `maxSpeed`, offset ruote, offset sedili, box di ingresso, `file = CloudGX.CloudGX_GT86`
- [ ] `tests/test_script.py`: il file esiste; contiene esattamente una riga `file =` e il valore contiene un punto; tutti i 7 blocchi parte (`part`) sono presenti; `mass` e `engineForce` coincidono col JSON; nessun carattere non-ASCII
- [ ] `CloudGX_Parts.txt` genera gli item `CloudGX.GT86DoorFL` ... `CloudGX.GT86Trunk` con `WorldStaticModel` per ogni parte
- [ ] Commit `feat(script): generatore da JSON + item delle parti`

## Task 9: Gate completo e prova in gioco

### Files
- Create: `tools/cgx_gate.py`, `tests/test_gate.py`
- Create: `mod/CloudGXAutoShow/mod.info`, `media/lua/shared/CloudGX/Distribution.lua`, `Translate/`

### Interfaces
- Produces: report `work/<car>/gate.json` con gli 8 esiti dello spec §9

### Steps
- [ ] `cgx_gate.py` esegue in sequenza: qa_check, i test dei task 3/6/7/8, la presenza dei file del mod, e stampa la tabella degli 8 gate con PASS/FAIL
- [ ] `Distribution.lua`: peso basso per la GR86, solo zone residenziali di pregio, nessuno spawn nei primi 3 giorni
- [ ] `tests/test_gate.py`: `gate.json` esiste e i gate 1-7 sono tutti PASS (il gate 8 e' MP manuale)
- [ ] Prova manuale, da registrare in `work/gr86/session.md`: avvio SP, `/addvehicle`, 6 parti che cadono, 4 porte animate, 4 posti, 0-100 cronometrato, screenshot a 15 m con 3 testimoni
- [ ] Prova MP sul server Viewpoint: 12 client, 15 minuti, memoria stabile, nessun desync
- [ ] Commit `feat(gate): verifiche e spawn`

## Task 10: Consuntivo

### Files
- Create: `docs/plans/2026-10-30-gr86-consuntivo.md`
- Modify: `docs/specs/2026-10-30-cloud-gx-auto-show-design.md` (solo le ore stimate, se diverse)

### Steps
- [ ] Ore reali per stage, con la differenza rispetto alle 14-19 stimate
- [ ] Decisione scritta: si procede con le altre 9, o si chiude a 4 (condizione gia' fissata nello spec §11)
- [ ] Commit `docs: consuntivo vertical slice GR86`

---

## Self-review del piano

- **Copertura spec**: gate 1-8 → Task 9; tagli §8 → nessun task li introduce; C1-C5 → Task 3/6/7/8; C7-C10 → Task 1/3; §11 ordine → Task 10 fissa la decisione
- **Placeholder**: nessun TBD. Le uniche cose non scritte in codice sono i valori di `panels` e `wheels`, che per costruzione si misurano sul modello (Task 5), non si inventano
- **Coerenza firme**: `load_car` (T0) usato da T3, T6, T8; `check/finish` (T0) usati da tutti i test; `bbox_world` (T0) usato da T2, T3, T4
- **Ordine**: T2 (calibrazione) prima di T5 e T8 perche' gli offset dipendono dal fattore; T4 prima di T5 perche' serve l'overlay per accettare la carrozzeria; T8 dopo T3 perche' il generatore legge le dimensioni normalizzate
---

## Emendamenti dopo l'esecuzione dei Task 0-4 (2026-10-30)

**A1 — Task 2 cambiato per decisione utente.** Il fattore di scala non si misura: si usa **1,82 documentato** e si verifica in gioco al Task 9. `data/calibration.json` lo registra con `verified: false`, il motivo, il rischio e il fallback (`tools/cgx_calibrate.py`, da scrivere quando esiste una copia locale di `media/models_X`). `tests/test_calibrate.py` verifica che l'assunzione sia dichiarata, non che sia vera.

**A2 — Task 4 consegnato senza overlay.** L'overlay 50/50 contro la foto era impossibile da rendere onesto: una foto 3/4 ha prospettiva, un render ortografico no. Sostituito con **3 viste ortografiche a scala reale con griglia metrica da 0,5 m** piu' un 3/4 prospettico. Diventa una misura solo contro un disegno tecnico ortografico; contro la foto resta un giudizio a occhio. La condizione di accettazione del Task 5 ("scarto <= 3% sui profili") resta **sospesa finche' non c'e' quel disegno**.

### Tre cose che il piano non poteva sapere

1. `ob.bound_box` mente dopo `data.transform()`: resta in cache e restituisce le dimensioni di prima. Il primo `clean.blend` e' stato salvato con il pivot sbagliato. `cgx_common.bbox_world` ora legge i vertici veri.
2. Normalizzare solo la lunghezza produce un nastro largo 53 cm: X e Y devono scalare insieme, solo Z e' indipendente. L'ha trovato `test_stage2.py`, non l'occhio.
3. Il generato e' **alto 1,423 m invece di 1,310** (+8,6%) e **largo 2,265** perche' include gli specchietti. La normalizzazione e' quindi anisotropa: X+Y sulla lunghezza, Z sull'altezza, larghezza non forzata.

### Cosa manca nella mesh generata (visto a scala reale)

- **nessun cristallo come geometria**: nella prima immagine textured il parabrezza scuro era texture cotta, non una superficie. Da modellare.
- **passaruota anteriore sinistro bucato**: da chiudere prima di tagliare le parti.
- **cowl fuso col cofano**: la linea di separazione non esiste, va costruita.
**A3 — La larghezza non si misura sul bbox.** Il bbox e' dominato dagli outlier: nella matte entra spesso il vicino di parcheggio, e il sottofondo risulta largo il doppio. Metrica sostituita con il **99esimo percentile di |x| nella fascia z 0,35-0,90** (passaruota e specchietti) e banda `[0,93 * larghezza, larghezza + 0,65]`. Con il bbox fallivano 3 auto su 9 di cui solo 1 realmente rotta (Golf: p99 3,515 m contro 1,789 attesi). Civic e S2000 sforavano di 10 cm, cioe' niente.

**Implicazione per le altre nove**: il sottofondo prodotto in serie contiene, quando la foto e' affollata, pezzi delle auto vicine. Va guardato prima di modellarci sopra, e il rimedio e' cambiare riferimento, non tagliare la mesh (un taglio lascia una faccia piatta al posto del vicino).