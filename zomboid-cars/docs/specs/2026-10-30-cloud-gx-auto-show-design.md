# Cloud-GX Auto Show — design

Mod di veicoli per Project Zomboid **B42.21**, privata, per il server Viewpoint (`ProjectZomboidV101stPerson01`, 8-12 giocatori). Non pubblicata su Workshop.
Data: 2026-10-30.

---

## 1. Perché esiste

Nel `MODLIST-v1.md` del server c'è già scritto che **per B42 non esistono veicoli moderni post-2000**: KI5, Filibuster Rhymes e Motorious Zone fanno per scelta auto ≤1993, perché PZ è Kentucky 1993. Quindi non c'è niente da riusare e niente da cui copiare: ogni pezzo va costruito.

Criterio di riuscita, in `.mind/barra.md`:
> screenshot in-game del veicolo a ~15 m, senza badge né scritte; 3 persone su 3 nominano il modello giusto.

Corollario: **un dettaglio che non cambia l'identificazione a 15 m non entra nel modello.** È l'argomento di taglio ufficiale di questo progetto.

## 2. Vincoli misurati (non stimati)

Misurati il 2026-10-30 con `trellis-cli` (Vulkan, RX 7900 XT), `blender 5.2`, `qa_check.py` vendorizzato.

| # | Vincolo o fatto misurato | Fonte |
|---|---|---|
| C1 | Un veicolo PZ è **una mesh + una UV map + una texture**, `shader = vehicle` | `media/models_X/vehicles/`, script modello |
| C2 | Le parti apribili sono **vertex group + armatura animata**, nello stesso FBX del corpo | guida TIS + guide Steam parti animati |
| C3 | Scala veicolo **×1.82**; le offset di ruote/sedili/collisioni nello script sono in unità mondo | Wenopal, guide veicoli |
| C4 | **La texture esce specchiata sinistra-destra** in gioco: le scritte vanno dipinte invertite | Wenopal |
| C5 | Fisica clampata: `mass` utile ≤ ~1160, `engineForce` ≤ ~7000, **4 ruote simulate**, raggio ruota 0.15 | Wenopal |
| C6 | KI5 è **"On Lockdown"**: vietato alterare o reimpacchettare i suoi modelli | pagina Workshop KI5 |
| C7 | Studio su GR86 con trellis: 134.782 tris, 1 UV map, **0 facce UV a area zero, 0 overlap**, 6.617 isole | probe 2026-10-30 |
| C8 | Dopo weld a 0,0004: **2 isole, 198 bordi aperti** — le isole erano vertici duplicati in export | probe |
| C9 | A 12k tris per decimazione la superficie **si sfascia** (passaruota, sottoporta) | `probe/dec_34.png` |
| C10 | Tempo di generazione: **6 min/auto** a res 512 | probe |

### Verdetto sul generativo

**Sottofondo, non asset.** Produce in 6 minuti la cosa in cui si sbaglia di più (le proporzioni) e nient'altro di ciò che serve. Non produce, perché non sono nella foto:

- abitacolo (sedili, plancia, volante)
- cristalli come superfici separate (in PZ parabrezza e finestrini hanno danno proprio)
- mask delle luci
- pannelli separabili (nel generato il confine cofano/parafango è colore, non geometria)
- superficie a facce piatte e spigoli netti (serve retopologia, non decimazione — C9)

Guadagno misurato: blockout da 4-8 h a 2-3 h per carrozzeria.

## 3. Il pack

Nome: **Cloud-GX Auto Show**. Mod ID: `CloudGXAutoShow` (niente trattino: va in path e chiavi).

| # | Auto | Piattaforma | Trazione | Massa reale | CV |
|---|---|---|---|---|---|
| 1 | Mazda MX-5 (ND) | B | RWD | 1.058 | 184 |
| 2 | Honda S2000 (AP2) | B | RWD | 1.250 | 240 |
| 3 | Toyota GR86 (ZN8) | B | RWD | 1.275 | 234 |
| 4 | BMW M3 G80 | B | RWD | 1.730 | 510 |
| 5 | Hyundai i20N | A | FWD | 1.190 | 204 |
| 6 | VW Golf GTI Mk8 | A | FWD | 1.462 | 245 |
| 7 | Honda Civic Type R FK8 | A | FWD | 1.380 | 320 |
| 8 | Mitsubishi Eclipse gen 4 | A | FWD | 1.500 | 162 |
| 9 | Audi RS3 Sportback 8Y | C | AWD | 1.570 | 400 |
| 10 | Toyota Corolla GR | C | AWD | 1.435 | 304 |

Nota: "Golf" è stata letta come GTI Mk8 (245 CV). Se intendevi la 1.5 eTSI da 150 CV, cambia solo la riga 6 e la sua fisica.

Le tre piattaforme (A FWD, B RWD, C AWD) non sono estetica: determinano **quali pezzi si scambiano**. Un cerchio, un sedile, un turbo trovato nel mondo monta su qualunque auto della stessa piattaforma. Il pack diventa una progressione (dalla Eclipse scassata alla M3), non dieci mod slegati.

## 4. Struttura del mod

```
CloudGXAutoShow/
  mod.info                      id=CloudGXAutoShow, name=Cloud-GX Auto Show, poster=poster.png
  poster.png
  media/
    models_X/vehicles/          CloudGX_<Car>.fbx        (un FBX per auto: corpo + parti + armatura + animazioni)
    textures/Vehicles/          CloudGX_<Car>_Tex.png    (vernice + mask luci nello stesso file)
    scripts/
      Vehicles_CloudGX.txt      script modello, shader = vehicle, un blocco per auto
      vehicles/
        cloudgx_<car>.txt       script veicolo: fisica, ruote, sedili, aree, luci, bagagliaio
      CloudGX_Parts.txt         item script delle parti staccabili (porte, cofani, baule)
    lua/shared/CloudGX/
      Distribution.lua          VehicleZoneDistribution
      Parts.lua                 tabelle di scambio pezzi per piattaforma
    Translate/
      IG_UI_it.txt / IG_UI_en.txt   nomi visualizzati
```

Il nome del file modello nello script veicolo **deve avere il modulo** (`file = CloudGX.CloudGX_GT86`), altrimenti l'auto appare come ombra (bug "ghost vehicle").

## 5. Pipeline per auto

| # | Stage | Chi | Ore |
|---|---|---|---|
| 1 | foto 3/4 → `trellis-cli --res 512` → GLB | script | 0,1 |
| 2 | weld (`remove_doubles` 0,0004) + scala a 1,82 + pivot a terra | script | 0,2 |
| 3 | **carrozzeria a pannelli sopra il sottofondo** (porte, cofano, baule, passaruota) | mani | 5-7 |
| 4 | UV di verniciatura + mask luci + texture | script + mani | 2-3 |
| 5 | vertex group per parte, armatura, animazioni apri/chiudi | script | 1,5-2 |
| 6 | script veicolo da vanilla più simile + taratura fisica | script | 3-4 |
| 7 | test in gioco, fix, screenshot a 15 m | misto | 2-3 |

**~14-19 h per auto** dopo il kit. Il kit condiviso costa 40-60 h una volta sola. Totale **180-250 h**.

### Cosa è condivisibile e cosa no (senza bugie)

| condivisibile | non condivisibile |
|---|---|
| set cerchi (3 misure), con gomme | **cristalli**: la forma è del corpo |
| 2 abitacoli (coupé, berlina/hatch) | carrozzeria |
| sottoscocca, box collisione, aree di ingresso | UV e texture |
| item delle parti e tabelle di scambio | offset ruote/sedili |

## 6. Fisica: cosa si può e cosa non si può

Il clamp di C5 impedisce di rappresentare una M3. La mappa si fa **su due scale separate**, e va documentata perché è una decisione, non un'approssimazione:

**Massa** — lineare tra 1.050 e 1.730 kg reali → 900-1.160 PZ:

```
mass_pz = 900 + (massa_reale - 1050) * (260 / 680)
```

**engineForce** — preserva il rapporto potenza/peso dopo il clamp, normalizzato a 7000 sulla M3:

```
engineForce_pz = 7000 * (CV / kg) / 0.295
```

| Auto | mass | engineForce | 0-100 target (s) |
|---|---|---|---|
| M3 G80 | 1.160 | 7.000 | 5,3 |
| RS3 | 1.099 | 6.051 | 5,1 |
| Type R FK8 | 1.026 | 5.505 | 7,7 |
| Corolla GR | 1.047 | 5.031 | 6,8 |
| S2000 | 977 | 4.556 | 8,1 |
| GR86 | 986 | 4.366 | 8,5 |
| MX-5 | 903 | 4.129 | 8,8 |
| i20N | 954 | 4.058 | 8,4 |
| Golf GTI | 1.057 | 3.987 | 8,4 |
| Eclipse | 1.072 | 2.563 | 12,8 |

**Decisione**: la velocità massima si tiene bassa (**140-155 km/h** sulle veloci) e si investe tutto in **accelerazione e cambio corto**. Su una mappa da 4 km la punta è inutile e pericolosa (fisica, streaming, collisioni); "moderno" si sente nel pedale e nei rapporti, non nel fondoscala. Questi numeri sono **punti di partenza**, la taratura si fa col cronometro in gioco.

## 7. Spawn

Solo `VehicleZoneDistribution`, pesi bassi, nessuna modifica di mappa in v1. Le sportive pesano su zone residenziali di pregio e parcheggi (stesso ragionamento dei pack esistenti), le hatch sulle zone commerciali.
Nessuna auto nei primi 3 giorni di gioco: dopo un'apocalisse non se ne trovano di nuove.

## 8. Cosa NON c'è (tagli espliciti)

- **armature, crafting e riciclo delle parti** (li ha KI5, non ci servono per identificare un'auto a 15 m)
- **suoni motore propri**: si riusano quelli vanilla per classe, altrimenti servono 10 registrazioni
- **tile di mappa** e concessionari costruiti
- **sistema di verniciatura custom** (le texture sono già varianti)
- **interni 3D navigabili**: solo se la mod `Vehicle Interiors` del server li richiede, e in quel caso è uno stage separato

## 9. Gate di verifica

Niente è "fatto" senza output.

1. il mod carica in SP senza errori in console
2. `/addvehicle` spawna l'auto, non l'ombra (C1, il `file =` deve avere il modulo)
3. le 6 parti si staccano e cadono a terra come oggetti con modello 3D
4. le animazioni aprono 4 porte + cofano + baule
5. si entra e si esce da tutti i posti, l'area di ingresso è dove sta la maniglia
6. 0-100 cronometrato in gioco entro ±15% dal target
7. **test dei 15 m**: screenshot senza badge, 3 persone, 3 su 3 (barra)
8. MP: 12 client, 10 auto spawnate, 15 minuti, nessun desync, memoria del server stabile

## 10. Rischi

| rischio | mitigazione |
|---|---|
| la carrozzeria a pannelli è la fase in cui si sbaglia e non è scriptabile | **una sola auto** in vertical slice prima delle altre dieci |
| le offset ×1.82 (C3) fanno impazzire ruote e aree | tutto lo script nasce da un vanilla copiato, non da zero |
| il generato sotto-sottofondo può ingannare sulle proporzioni | confronto con la scheda tecnica (passo, lunghezza, larghezza) al metro |
| 10 auto in zona su server con 10 GB heap | test MP allo stage 3, non alla fine |
| brand reali | mod privata, nessuna pubblicazione Workshop = nessun DMCA |
| foto di riferimento BY-SA contaminano le mesh derivate | efs/SOURCES.md con licenza per auto; pubblicazione solo dopo averle sostituite con CC0 o foto proprie |

## 11. Ordine di lavoro

1. **Vertical slice: GR86.** Una sola auto, dal trellis al gate 7. Serve a scoprire dove la pipeline mente.
2. Kit condiviso (cerchi, abitacoli, script generator, tabelle parti) estratto dalla slice.
3. Piattaforma B (S2000, MX-5, M3) — condividono tutto tranne il corpo.
4. Piattaforma A (i20N, Golf, Type R, Eclipse).
5. Piattaforma C (RS3, Corolla GR).
6. Gate MP con tutte e dieci.

Se la slice sfora le 25 h, il pack non si fa a 10: si chiude a 4 e si dice perché.
---

## Limite dichiarato: la carrozzeria (2026-10-30)

La forma dell'auto **non e' ottenibile per via script** con gli strumenti disponibili. Misurato, non supposto: nove tentativi (blob decimato a pannelli, loft a sezioni scelte a mano, loft in due pezzi, shrinkwrap su blob denso e su blob decimato, suddivisione, sfumatura per angolo, estremita' a fasce, sezioni misurate dal blob). Ognuno produce una macchina diversa e sbagliata; il caso piu' noto e' stato l'orientamento invertito (muso a -Y costruito a +Y), che ha fatto leggere il risultato come una Camaro.

Causa: la forma di un'auto e' un **giudizio visivo sulla superficie**, non un sistema di equazioni. I parametri (sezioni, larghezze, altezze) sono necessari ma non sufficienti: manca il giudizio su come si gonfiano le superfici, e senza vederlo mentre si costruisce non si converge.

**Cosa resta valido e accetta qualunque carrozzeria**: `cgx_build.ps1` (passaruota, regioni firma, vernice, sfumatura, ruote), `cgx_texture.py` (atlante per regioni + mask luci), i test, i sottofondi, il ledger licenze.

**Conseguenza pratica**: per avere una GR86 riconoscibile serve partire da un modello esistente (comprato o CC0). La pipeline lo accetta: si sostituisce il corpo e i passi 3-6 rifanno passaruota, regioni, vernice e ruote. In alternativa si accetta una coupé low-poly generica e si dichiara.
### Correzione: il budget di triangoli (2026-10-30, misurato)

In questo spec avevo scritto "le auto di PZ stanno tra 3.000 e 6.000 triangoli". **Era sbagliato e non l'avevo misurato.** Letto direttamente dal FBX vanilla `Vehicles_LuxuryCar.fbx` (ASCII, contando `PolygonVertexIndex`): **1.602 vertici, 870 triangoli**.

Conseguenze:
- il margine reale e' ~120x, non 20x: una scansione da 141.507 triangoli non e' "un po' sopra", e' fuori scala
- ridurre per decimazione **distrugge** una scansione: provato a 8.000 (17x) e il risultato sono schegge; a 3.000 il decimatore non ci arriva nemmeno, si ferma a 8.665
- separare le ruote non aiuta: sono 8.983 triangoli, il 6% del totale
- quindi una scansione e' un RIFERIMENTO, non un asset: per entrare in gioco serve retopologia manuale o un modello low-poly nato per i videogiochi

Nota pratica: PZ non ha un limite tecnico a 870. Un'auto da 5-8k funziona. Il problema non e' il tetto, e' che la decimazione di una scansione non conserva la forma.

## Decisione di chiusura (2026-10-30): replicare le auto vere non si fa

Dopo le prove misurate di questa sessione, la decisione e' di abbandonare la replica delle 10 auto reali: silhouette, dettagli e topologia di una macchina specifica richiedono un modello 3D autorevole (comprato o modellato a mano). Generazione, ricostruzione a sezioni e decimazione hanno mostrato un tetto ben sotto la soglia dei 15 metri.

Cosa resta valido: ingestione di un kit esterno (cgx_ingest, cgx_fitkit, cgx_scaleall); tre texture PZ shell/mask/lights (cgx_pztex); export FBX a 295 unita' (cgx_export); generatore di script veicolo sullo schema reale di B42 (cgx_script); catena di verifica.

Due strade: (1) pack in stile Kenney, CC0, circa 15 carrozzerie, coerente e consegnabile, non auto vere e va dichiarato; (2) una singola auto vera quando sara' disponibile un modello game-ready dichiarato tale, che la pipeline accetta senza modifiche.

Non si riprende la modellazione procedurale della carrozzeria: falsificata con 9 tentativi documentati.

