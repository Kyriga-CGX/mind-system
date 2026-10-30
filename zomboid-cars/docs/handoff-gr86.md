# Handoff — da qui in poi il Blender lo prendi tu

Tutto quello che serve per continuare senza rifare niente. Stato al 2026-10-30.

## Dove sono le cose

| cosa | percorso |
|---|---|
| corpo pulito GR86 (base di lavoro) | `work/gr86/body_a20.blend` |
| sottofondo originale a 134k (riferimento superficie) | `work/gr86/clean.blend` |
| corpo con pannelli e rig attuale (da rifare) | `work/gr86/body_parts_rig.blend` |
| dati dell'auto (quote, fisica, pannelli) | `data/cars/gr86.json` |
| brief con elementi firma per tutte e dieci | `docs/brief-modellazione-10-carrozzerie.md` |
| spec e piano | `docs/specs/`, `docs/plans/` |

## Cosa non va rifatto

Il corpo a 2.086 triangoli è chiuso, simmetrico esatto, con passaruota tondi e quote giuste (lunghezza 4,265 · tetto 1,310 da terra · sottoporta 0,170). **Parti da quello**, non dal blob.

Il `test_body.py` è la sua rete di sicurezza: 9 controlli, eseguito con

```
blender -b work/gr86/body_a20.blend --python tests/test_body.py -- --car gr86
```

## Cosa devi fare (in quest'ordine)

1. **Muso e coda.** Apri `body_a20.blend` e lavora sulle estremità: griglia, fari, paraurti, fanali, diffusore. Gli *elementi firma* del brief sono l'unica cosa che conta per il test dei 15 m — se il resto è approssimativo non importa.
2. **Piano del parabrezza e montanti.** Ora il padiglione si fonde col cofano: crea un piano di parabrezza distinto e i due montanti anteriori. È il difetto più visibile della forma attuale.
3. **Cristalli come superfici separate**, con spessore. In questa forma non esistono: il parabrezza che vedevi nelle prime immagini era texture cotta, non geometria.
4. **Taglia le quattro parti a mano**, seguendo il montante e non un box: `DoorFL`, `DoorFR`, `Hood`, `Trunk`. Ogni parte chiusa e con spessore (Solidify 25 mm basta). **Crea il vertex group con lo stesso nome della parte** e assegnaci i vertici.
5. **Rigenera il rig** senza toccare nient'altro:

```
blender -b work/gr86/body_parts.blend --python tools/cgx_parts.py -- gr86 --rig --rig-only
```

`--rig-only` non taglia niente: legge i vertex group che hai fatto, mette le ossa sulle cerniere dichiarate in `panels` del JSON, e crea le quattro azioni. Se un gruppo manca si blocca e te lo dice.

6. **Controlla le cerniere a occhio**:

```
blender -b work/gr86/body_parts_rig.blend --python tools/cgx_render_open.py -- gr86
```

Ti scrive `work/gr86/open_34.png` e `open_side.png`. Se una parte si apre a strappo, la cerniera nel JSON è nel posto sbagliato: `hinge` è il punto di rotazione, `axis` l'asse (`Z` per le porte, `X` per cofano e baule), `angle` di quanti gradi apre.

## Quando la forma è quella giusta

```
blender -b work/gr86/clean.blend --python tools/cgx_rebuild.py -- gr86 6000 0.035 20 0.375
blender -b work/gr86/body_a20.blend --python tests/test_body.py -- --car gr86
blender -b work/gr86/body_a20.blend --python tools/cgx_silhouette.py -- --car gr86 --tag mio_
```

Se rifai la carrozzeria da zero sopra il blob, salta il primo comando e usa il tuo file: gli altri due funzionano lo stesso.

## Le trappole già pagate — non ripagarle

- **`min_z` non è zero.** Il punto più basso della carrozzeria è il sottoporta (~0,17 m). Se lo porti a 0 la macchina striscia sull'asfalto.
- **L'altezza di scheda è tetto-da-terra**, non tetto-meno-sottoporta. Scalare sulla differenza gonfia il corpo del 10-19%.
- **I booleani si fanno prima di semplificare.** Su una mesh già passata dalla dissolvenza planare il solver EXACT cancella geometria: il pavimento sparisce e i triangoli calano.
- **`ob.bound_box` mente** dopo una `data.transform()`. Misura dai vertici.
- **La larghezza non si misura sul bbox**: nella matte del generato entra il vicino di parcheggio. Usa il 99esimo percentile di |x| tra z 0,35 e 0,90.
- **Le ruote non fanno parte del corpo.** In PZ sono parti separate: un corpo senza ruote è corretto.

## Accettazione

1. `test_body.py` verde
2. le quattro parti si aprono senza strappi e senza trascinare la carrozzeria
3. `cgx_silhouette.py` a confronto con la foto di riferimento
4. **screenshot in-game a ~15 m, nessun badge, 3 persone su 3 dicono il modello giusto**
5. ore reali segnate in `work/gr86/session.md`

Il punto 4 è l'unico che conta davvero. Se al primo giro nessuno dei tre indovina, il problema non è il dettaglio: è la proporzione, e va rifatta prima di aggiungere altro.