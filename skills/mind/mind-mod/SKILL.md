---
name: mind-mod
description: Crea mod per un gioco host esistente (target oggi: Minecraft Java Edition, loader Fabric o Forge/NeoForge): recon della toolchain dal vivo, struttura del mod (entry point, registrazioni, resource pack), catena asset (riferimenti → base CC0 → blockout → Blender/Blockbench → retopo → UV/bake → texturing → import nel formato dell'host) con QA mesh prima di ogni import, packaging jar e gate d'uso in gioco. Attivazione: "fammi una mod", "un blocco o un item per Minecraft", "estendi la mod", "aggiorna la mod all'ultima versione", "converti il modello per il mio mod". NON è per la generazione 3D (-> mind-game-design/references/generative-3d.md con trellis.cpp, solo come eccezione motivata), NON è per un gioco nuovo (-> mind-game-pipeline), NON è per Bedrock/console o host non Minecraft (adapter futuro, fuori perimetro), NON è per pubblicare la mod (-> mind-devops/mind-release dopo il gate d'uso), NON è per un crash con la mod caricata (-> mind-debugging), NON è per UI web (-> frontend-design/design-system).
---

# mind-mod — mod per gioco host (Minecraft Java: Fabric o Forge/NeoForge)

Una mod su un gioco che esiste già non si improvvisa: la richiesta "fammi una mod / un blocco / un item per Minecraft" ha aperto sessioni da 25+ turni a mano, con versioni scritte da memoria e asset importati senza QA. Questa skill mette fasi, recon della toolchain, pipeline asset e un gate che è il gioco, non la build. Perimetro iniziale: **Minecraft Java Edition, loader Fabric o Forge/NeoForge**. Il resto (Bedrock, altri host) è adapter futuro: si dichiara, non si indovina.

## Leggi di ferro

| # | Legge |
|---|-------|
| 1 | **Recon prima di scrivere codice.** Versioni lette dal vivo (manifest Mojang, meta del loader, mappings), mai da memoria; la toolchain si prova con comandi reali e output citati. |
| 2 | **Mesh base prima del generativo.** Poly Haven/CC0 o Blockbench/Blender vengono prima; il generativo (trellis.cpp, dottrina in `mind-game-design/references/generative-3d.md`) è eccezione motivata e scritta, mai il default. |
| 3 | **QA mesh prima di ogni import.** `qa_check.py --profile game` (boundary, isole, UV, manifold) + scala metrica misurata + pivot + budget facce rispettato. |
| 4 | **Licenza tracciata o blocco.** Riga in `ASSETS.md` o il file non entra nel jar. Licenza non chiara → si chiede, mai assunta CC0. |
| 5 | **Il gate è il gioco, non la build.** Build verde non è "fatto": serve avvio in-game, verifica del contenuto, prove visive lette e lato server. |
| 6 | **Un filo alla volta, scope lock.** Un blocco o un item per volta fino al gate precedente; niente "il mod intero" in una botta. |
| 7 | **Segreti mai in chat/tool.** Keystore di firma e token di pubblicazione per riferimento (variabile d'ambiente o file git-ignorato), mai il valore in output, file tracciati o log. |
| 8 | **Il formato dell'host comanda.** Java Edition: blockstate/model JSON + texture PNG dentro il jar. OBJ/FBX/GLB restano fuori; il master del modello sta in `.bbmodel`/Blender, l'export è generato. |

## Quando si attiva / quando no

| Richiesta | Rotta |
|-----------|-------|
| "Fammi una mod / un blocco / un item / un'entità per Minecraft" (Java, Fabric o Forge/NeoForge) | **mind-mod** |
| "Estendi o aggiusta una mod esistente" | **mind-mod**, dal recon del codice esistente (prima di aggiungere) |
| "Aggiorna la mod all'ultima versione di MC/loader" | **mind-mod** (recon versioni dal vivo, poi il delta) |
| "Converti un modello .bbmodel/.geo.json per il mio mod" | **mind-mod** FASE 2 |
| "Il gioco crasha con la mod caricata" | `mind-debugging` (root cause + test che fallisce), poi rientro in mind-mod |
| "Genera un modello 3D da testo/immagine" | `mind-game-design/references/generative-3d.md` (trellis.cpp) — solo se mind-mod lo chiama ed è motivato (legge 2) |
| "Un gioco nuovo, non una mod su un gioco esistente" | `mind-game-pipeline` |
| "Bedrock / PE / console, o host non Minecraft" | **Fuori perimetro**: adapter futuro, non si procede per ipotesi |
| "Pubblica la mod su Modrinth/CurseForge" | `mind-devops` / `mind-release` dopo il gate d'uso |
| "Icona o marchio del mod / del suo sito" | `mind-mark` → `mind-image` |

## FASE 0 — Recon host (output `00-recon.md`)

- [ ] Host verificato: **Minecraft Java Edition**. Se la richiesta nomina Bedrock, PE, console o un gioco non Minecraft → fuori perimetro (Casi limite), non si procede.
- [ ] Versione MC dal vivo, non da memoria: `curl.exe -s https://launchermeta.mojang.com/mc/game/version_manifest_v2.json` e scelta della release target.
- [ ] Loader e versione dal vivo: Fabric `https://meta.fabricmc.net/v2/versions/loader/<mc-version>`, Forge `https://files.minecraftforge.net/net/minecraftforge/forge/promotions_slim.json`, NeoForge `https://maven.neoforged.net/api/maven/versions/releases/net/neoforged/neoforge`. NeoForge è fork della famiglia Forge: si dichiara, non si mischia nello stesso progetto.
- [ ] Mapping e versione scritti in `00-recon.md`: Fabric = Yarn (`https://maven.fabricmc.net/net/fabricmc/yarn/maven-metadata.xml`), Forge/NeoForge = Mojmap (Parchment opzionale). Il mapping scelto condiziona ogni riferimento nel codice.
- [ ] JDK richiesto dalla versione target (17 per 1.17-1.20.4, 21 da 1.20.5/1.21 in poi): `java -version` con output reale nel file.
- [ ] MDK/template del loader scaricato; Gradle via wrapper del progetto (`gradlew`), dipendenze dichiarate (Fabric API su Fabric).
- [ ] Ambiente di run distinto dal launcher reale: `runClient` di sviluppo con sandbox proprie (`run/`, `.gradle/`), separate dal `.minecraft` dell'utente.
- [ ] Mod esistente da estendere → prima recon del codice: entry point, registrazioni già presenti, versioni in uso, collisioni di id (Casi limite 3).
- [ ] Se serve datapack o resource pack a fianco del jar: formato e chi lo carica dichiarati ora, non dopo.
- [ ] Output `00-recon.md`: tabella versioni + comandi eseguiti + output citato.

**Gate FASE 0**: toolchain provata con comandi reali (`java -version`, `gradlew tasks` o `gradlew --version`, `gradlew runClient` avvia il dev client con la mod vuota). Senza toolchain verde, niente codice.

## FASE 1 — Struttura del mod (output `01-struttura.md`)

- [ ] Entry point: Fabric `ModInitializer` registrato in `fabric.mod.json`; Forge/NeoForge classe `@Mod`. Un solo mod id, minuscolo con underscore.
- [ ] Namespace unico = mod id su tutto: `assets/<modid>/`, `data/<modid>/`, id di registro `<modid>:<nome>`.
- [ ] Registrazioni: Fabric `Registry.register(...)`, Forge/NeoForge `DeferredRegister` — mai id duplicati con vanilla o tra loader.
- [ ] Primo contenuto minimo: UN blocco (o UN item) con BlockItem, blockstate JSON, model JSON, texture, loot table, tab creativa.
- [ ] Layout risorse: `assets/<modid>/textures/{block,item,entity}`, `models/{block,item}`, `blockstates`, `lang/en_us.json`; dati in `data/<modid>/` (recipe, loot table, tag).
- [ ] Naming anti-slop: i nomi derivano dalla funzione del contenuto, niente inventato.
- [ ] Un filo alla volta (legge 6): il gate del primo contenuto passa prima di aprirne un secondo.
- [ ] Output `01-struttura.md`: albero del progetto + convenzioni + comando di run.

**Gate FASE 1**: `gradlew runClient` parte e il contenuto minimo è visibile in gioco (inventario, blockstate, texture, loot).

## FASE 2 — Asset (delega alla dottrina esistente, non riscriverla)

- [ ] Riferimenti prima di modellare: immagini fronte/profilo dell'oggetto reale (raster → `mind-image`).
- [ ] Catena base, in ordine: mesh base CC0/download (`mind-game-design/tools/polyhaven/ph.mjs`) → blockout → modifica in Blender → retopo se serve → UV/bake → texturing → rig/animazione → import/convert al formato host.
- [ ] Generativo solo se motivato e scritto (legge 2): pezzo unico e non descrivibile a parole (creatura, relitto). Personaggi animati: il generativo fa il blockout, retopo e rig restano a mano.
- [ ] Scala nota: nel formato Java 1 blocco = 16 unità nello spazio del modello (`elements` from/to in 0..16), 1 unità corrisponde a 1 pixel di texture.
- [ ] Budget facce dichiarato prima: blocco modello = pochi cuboid (`elements`), item = modello semplice o `item/generated` con texture 16x16, entità = budget scritto (mob semplice ≈ 1.500-3.000 facce).
- [ ] Texel density dichiarata: block/item 16x16 (32x32 solo se il resource pack lo dichiara), entità tipicamente 64x64.
- [ ] Strumento scelto e scritto: Blockbench (progetto "Java Block/Item": cuboid puri, exporta `models/{block,item}/*.json`) vs Blender (forme libere, bake, retopo) — la scelta dipende dal contenuto, non dall'abitudine.
- [ ] QA mesh prima di ogni import (legge 3): `qa_check.py --profile game`, scala metrica misurata, pivot corretto, budget facce rispettato.
- [ ] Import nel formato dell'host (legge 8): blocco/item → JSON Java con `elements`; entità → geometria + animazioni nel modo dichiarato in `00-recon.md` (modello in codice o libreria dedicata). Nessun OBJ/FBX/GLB nel jar.
- [ ] Texture finale: PNG in `textures/`, dimensioni potenza di due, palette dichiarata, nessun watermark.
- [ ] Ledger `ASSETS.md`: fonte (id Poly Haven / modello+seed+versione se generativo / fatto a mano), licenza, data, budget facce, texel density, esito QA.

**Gate FASE 2**: ogni asset importato ha QA pass + riga in `ASSETS.md`; nel jar entra solo il formato nativo dell'host.

## FASE 3 — Packaging (jar, versioni, changelog)

- [ ] `gradlew build` → jar in `build/libs/`.
- [ ] Jar ispezionato, non supposto: `jar tf build/libs/<modid>-<version>.jar` deve contenere il metadata del loader (`fabric.mod.json` o `mods.toml`/`neoforge.mods.toml`), le classi, `assets/<modid>/`, `data/<modid>/`.
- [ ] Versioni: versione del mod + range di compatibilità dichiarati nel metadata (`depends` per Fabric, `versionRange`/`modLoader` per Forge/NeoForge); MC e loader come range, non valore secco.
- [ ] `gradlew test` se ci sono test (logiche pure del mod; il resto si prova in gioco in FASE 4).
- [ ] Datapack/resource pack opzionali confezionati a parte con lo stesso versionamento.
- [ ] Changelog minimo scritto: una riga per build (cosa contiene, su quali versioni).
- [ ] Segreti (legge 7): firma del jar solo con keystore referenziato da variabile d'ambiente o `gradle.properties` git-ignorato.

**Gate FASE 3**: build verde + jar ispezionato + changelog scritto. La build verde NON è il gate finale (legge 5).

## FASE 4 — Gate d'uso (in gioco)

- [ ] Avvio vero con la mod caricata: `runClient` di sviluppo o launcher dedicato con il jar in `mods/`; il profilo di test è scritto in `10-verifica.md` (MC, loader, path).
- [ ] Verifica contenuto: ottenimento/crafting dell'item, piazzamento e rottura del blocco, comportamento (durabilità, tool tier, suono), entità che spawna e si comporta.
- [ ] Prove visive: screenshot in-game (e clip se c'è movimento) in `.mind/mod/<slug>/shots/`, aperti e letti; tabella atteso → visto.
- [ ] Lato server: `runServer` o dedicated server: il contenuto è sincronizzato e non crasha lato server (recipe, loot, datapack).
- [ ] Regressione: se la mod esisteva, i contenuti precedenti funzionano ancora.
- [ ] Warning accettati scritti con motivo (difetti noti, scelte dichiarate).
- [ ] Output `10-verifica.md`: profilo, comandi eseguiti, output, tabella atteso→visto, warning.
- [ ] Memoria: pattern e decisioni salvate a fine rotta.

**Gate FASE 4**: mai dichiarare fatto su build verde sola: servono avvio in-game + screenshot letti + verifica lato server.

## Casi limite

| Caso | Regola |
|------|--------|
| Host non Minecraft, o Bedrock/PE/console invece di Java | Fuori perimetro/adapter: si dichiara e ci si ferma, non si indovinano procedure |
| Asset base senza licenza chiara | Blocco: si chiede, mai assunta CC0 (legge 4) |
| Mod già esistente da estendere | Recon del codice esistente prima di aggiungere (FASE 0) |
| Fork del loader (Forge vs NeoForge) | Si dichiara UN loader in `00-recon.md`; non si mischiano mapping, registry o metadata |

## ASSETS.md / MODELS.md (ledger)

| Campo | Esempio |
|-------|---------|
| Percorso master | `02-asset/rif/<nome>.bbmodel` |
| Tipo fonte | CC0 (id Poly Haven) / generativo (modello, versione pesi, seed, input) / manuale |
| Licenza | CC0, MIT, fatta a mano |
| Budget facce / texel density | 2.400 facce / 64x64 |
| QA | data, esito `qa_check.py`, warning accettati con motivo |
| Destinazione | `assets/<modid>/models/block/<nome>.json` + texture |

## Anti-pattern

| Anti-pattern | Correzione |
|--------------|------------|
| Scrivere versioni da memoria | Recon dal vivo: manifest Mojang, meta loader, mappings. La nomenclatura cambia (1.21.x fino alle release annuali 26.x) |
| Generare 150k facce per un blocco | Base CC0 o cuboid Blockbench; il generativo è eccezione motivata (legge 2) |
| Importare un .obj/.fbx/.glb nel jar | Formato host JSON/PNG; il master resta fuori dal jar (legge 8) |
| Saltare `qa_check.py` prima dell'import | QA sempre, prima di ogni import (legge 3) |
| Asset senza licenza in `ASSETS.md` | Blocco, si chiede (legge 4) |
| Dichiarare "fatto" su build verde | Gate d'uso in gioco (legge 5) |
| Fare "tutta la mod" in una botta | Un filo alla volta, scope lock (legge 6) |
| Mischiare Forge e NeoForge o mapping diversi | Loader e mapping dichiarati in `00-recon.md` |
| Toccare una mod esistente senza recon | Recon del codice prima di aggiungere |
| Keystore o token nel repo | Riferimento d'ambiente, mai il valore (legge 7) |
| Procedure Bedrock indovinate | Fuori perimetro: adapter dedicato |

## Red flags

- Versioni scritte senza comando eseguito → la toolchain non è verificata.
- Loader e mapping assenti da `00-recon.md`.
- Asset in jar senza riga in `ASSETS.md`.
- Build verde citata come consegna senza screenshot in-game.
- `runClient` che non parte con mod vuota.
- Dev world (`run/`) e `.minecraft` reale confusi.

## Strumenti e comandi

```powershell
# Recon versioni dal vivo (endpoint verificati il 2026-12-15; i valori invecchiano, il metodo no)
curl.exe -s https://launchermeta.mojang.com/mc/game/version_manifest_v2.json
curl.exe -s https://meta.fabricmc.net/v2/versions/loader/1.21.1
curl.exe -s https://files.minecraftforge.net/net/minecraftforge/forge/promotions_slim.json
curl.exe -s https://maven.neoforged.net/api/maven/versions/releases/net/neoforged/neoforge
curl.exe -s https://maven.fabricmc.net/net/fabricmc/yarn/maven-metadata.xml

# Toolchain
java -version
.\gradlew --version
.\gradlew runClient
.\gradlew runServer
.\gradlew test
.\gradlew build

# Jar ispezionato
jar tf build\libs\<modid>-<version>.jar
```

Dati verificati dal vivo il 2026-12-15 sulla macchina: manifest Mojang con release `26.4` (8 dicembre 2026) e la serie 1.21.x fino a `1.21.11`; Fabric loader stabile `0.20.1` su 1.21.1; Forge promo `52.1.21` per 1.21.1 e attivo anche sui rami 26.x; Yarn ultimo `1.21.11+build.6`.

## COORDINAMENTO

| Verso | Motivo |
|-------|--------|
| → `mind-brainstorming` / `mind-planning` | Scope della mod: quale contenuto, in che ordine, un filo alla volta (legge 6) |
| → `mind-game-design/references/generative-3d.md` (trellis.cpp, `D:\trellis-studio`) | Solo per il generativo motivato (legge 2): base CC0 prima (`polyhaven/ph.mjs`), poi image→3D trellis.cpp → QA (`qa_check.py`) → riga in `ASSETS.md`; nuovo install solo con i quattro numeri |
| → `mind-game-design/references/generative-3d.md` | Catena post-generazione per asset di gioco: `qa_check.py`, budget facce, decimazione/LOD, texel density, retopo animabili, import, `ASSETS.md`. Dottrina unica: si delega, non si riscrive |
| → `mind-game-design` (tools/polyhaven/ph.mjs) | Base CC0 prima del generativo (legge 2) |
| → `mind-image` | Riferimenti e texture raster: produce l'input con destinazione e divieti |
| → `mind-mark` | Se il mod o il suo sito hanno un marchio/icona: il segno si disegna a 16px prima |
| → `frontend-design` / `design-system` | Se il mod ha UI custom (schermate, config GUI): direzione e token prima del codice |
| → `mind-implementation` | Codice del mod (registrazioni, eventi, rete) con metodo e task tracciati |
| → `mind-testing` | Test sulle logiche pure del mod; il resto si prova in gioco (FASE 4) |
| → `mind-docs` | Changelog, wiki, README del mod dal codice reale |
| → `mind-devops` | CI, build server, pubblicazione Modrinth/CurseForge |
| → `mind-release` | Versionamento, changelog e tag della mod come release |
| → `mind-security` | Dipendenze loader/API, keystore di firma, file scaricati da rete (hash) |
| → `mind-hardware` | Azioni fisiche (driver, periferiche) se il client non parte |
| → `mind-verification` | Gate finale: comandi eseguiti con output citato + prove in-game lette |

## Output

`.mind/mod/<slug>/`

```
00-recon.md        # FASE 0: versioni dal vivo, toolchain provata
01-struttura.md    # FASE 1: albero progetto e convenzioni
02-asset.md        # FASE 2: riferimenti e scelte di formato
ASSETS.md          # ledger asset (licenze, budget, QA)
10-verifica.md     # FASE 4: profilo, comandi, tabella atteso->visto
shots/             # screenshot/clip in-game letti
changelog.md       # una riga per build
```

## Gate finale

Nessuna consegna senza: (1) `00-recon.md` con versioni lette dal vivo e toolchain provata con comandi reali; (2) `01-struttura.md` e primo contenuto minimo visibile in `runClient`; (3) ogni asset con QA pass e riga in `ASSETS.md`, nel formato nativo dell'host; (4) jar ispezionato con `jar tf` + changelog scritto; (5) avvio in-game con la mod caricata, screenshot letti, verifica lato server; (6) `10-verifica.md` completo. La build verde da sola è BLOCKED, non DONE.