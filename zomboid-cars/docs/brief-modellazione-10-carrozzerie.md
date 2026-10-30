# Brief di modellazione — le 10 carrozzerie

Come passare dal sottofondo generato a un corpo a pannelli che in Project Zomboid si riconosce a 15 metri.
Criterio di riuscita (`.mind/barra.md`): screenshot in-game, nessun badge, **3 persone su 3 nominano il modello giusto**.

---

## 1. Tre regole sul sottofondo

1. **Il sottofondo non è l'asset.** Ti da' ingombro, proporzioni e l'andamento delle superfici. Non ha pannelli, non ha cristalli, non ha passaruota chiusi. Non copiarlo: ci costruisci sopra.
2. **Ricostruisci tutto cio' che in una foto non si vede.** Cristalli, passaruota, sottoscocca, cowl, e la faccia interna dei pannelli (una portiera aperta senza spessore si vede da dentro).
3. **Parti dal muso e dalla coda, non dal tetto.** E' l'ordine che il generato impone: tetto e fiancate escono buoni, le estremita' no. Se lavori al contrario ti trovi dieci macchine perfette a meta' e irriconoscibili dove conta.

## 2. Ordine di lavoro (per ogni auto)

| # | passo | cosa fare | ore |
|---|---|---|---|
| 1 | chiusura | chiudi buchi e lame: passaruota, sottoporta, coda sfrangiata. Niente facce aperte prima di tagliare | 0,5-1 |
| 2 | simmetria | taglia il corpo a meta', tieni la meta' buona, specchia. Il generato e' quasi simmetrico ma non mai | 0,5 |
| 3 | muso | paraurti, griglia, fari, presa d'aria, splitter. E' la meta' del punteggio a 15 m | 1,5-2,5 |
| 4 | coda | fanali, paraurti, diffusore, scarico, alettone | 1-2 |
| 5 | cristalli | parabrezza, laterali, lunotto come superfici separate con spessore | 0,5-1 |
| 6 | taglio pannelli | 4 porte, cofano, baule: chiusi, con spessore, cerniera dichiarata | 1,5-2 |
| 7 | pulizia | facce piatte, spigoli netti, niente subdivision oltre il livello 1 | 0,5 |
| 8 | overlay | `cgx_silhouette.py` e confronto con la foto | 0,5 |

## 3. Le sei parti e le cerniere

- Nome dei vertex group **identico** al nome dell'osso: `DoorFL`, `DoorFR`, `DoorRL`, `DoorRR`, `Hood`, `Trunk`
- Cerniera porta anteriore: sul montante, a 0,7-0,8 m da terra, arretrata di 5 cm rispetto al bordo anteriore della porta
- Cofano: cerniera davanti (verso il muso), apertura verso l'alto e indietro
- Baule: cerniera sul tetto, apertura verso l'alto
- Ogni parte **chiusa e con spessore**: da aperta si guarda dentro, e un pannello a foglio unico si vede subito

## 4. Misure

Interasse dichiarato dalla scheda tecnica. Assi e sbalzi misurati sul sottofondo con 	ools/cgx_measure.py. **La colonna 'coerenza' certifica solo che i due picchi distano un interasse, non che siano centrati sulla gomma**: dove dice *da rifare* la misura non regge nemmeno quello. In ogni caso gli assi definitivi si misurano sul modello finito, non sul sottofondo — e' quello che finisce nello script veicolo. dove la colonna dice *da rifare*, la misura e' inaffidabile perche' il profilo e' contaminato dal vicino di parcheggio, e gli assi si prendono dai passaruota del modello finale.

| auto | lunghezza | interasse | errore mis. | coerenza | sbalzo A / B |
|---|---|---|---|---|---|| GR86 | 4,265 | 2,575 | 0,10% | coerente | 0,870 / 0,817 |
| Mazda MX-5 | 3,915 | 2,310 | -2,20% | **da rifare** | 0,910 / 0,746 |
| Honda S2000 | 4,135 | 2,400 | -7,17% | **da rifare** | 0,804 / 1,103 |
| Mitsubishi Eclipse gen 4 | 4,565 | 2,575 | -0,66% | coerente | 1,150 / 0,858 |
| Hyundai i20N | 4,075 | 2,580 | -0,47% | coerente | 0,752 / 0,755 |
| VW Golf GTI | 4,287 | 2,620 | -4,18% | **da rifare** | 0,780 / 0,996 |
| Honda Civic Type R | 4,557 | 2,700 | -2,37% | **da rifare** | 0,534 / 1,387 |
| Toyota GR Corolla | 4,410 | 2,640 | 0,01% | coerente | 0,871 / 0,899 |
| Audi RS3 Sportback | 4,389 | 2,631 | -0,19% | coerente | 0,822 / 0,940 |
| BMW M3 G80 | 4,794 | 2,857 | -0,66% | coerente | 0,931 / 1,025 |

## 5. Elementi firma per auto

Sono gli elementi che decidono il test dei 15 m. Se uno di questi e' sbagliato, l'auto non passa, per quanto belle siano le fiancate.

**GR86** — griglia bassa e larghissima con maglia a nido d'ape, fari a LED sottili con DRL a squadra rovesciata, passaruota posteriori molto pronunciati, coda fastback con spoiler integrato e doppio scarico singolo per lato.

**MX-5 (ND)** — muso basso con calandra esagonale nera, fari a LED affusolati che risalgono sul parafango, passaruota molto bombati su corpo corto, abitacolo arretrato, coda corta con fanali tondi incassati.

**S2000** — cofano lunghissimo e abitacolo arretratissimo (proporzione inconfondibile), fari a goccia allungati, coda tronca, doppio scarico tondo. **Decidi prima**: soft top aperto o chiuso. Aperto servono roll bar e interni credibili, chiuso servono le pieghe della capote.

**Eclipse gen 4** — frontale senza calandra tradizionale, con una bocca trapezoidale e fari a goccia che risalgono sul parafango; linea di cintura alta, coda con fanali a C. E' l'auto meno "moderna" del pack: se la sbagli legge come una coupé anni 90.

**i20N** — minigonne e splitter rossi, alettone a due piani sul tetto, calandra a nido d'ape con bordo rosso, cerchi specifici. Il rosso e' cosi' caratterizzante che va tenuto nella texture, non nel modello.

**Golf GTI Mk8** — **la linea rossa** che attraversa calandra e fari: e' l'unico elemento che a 15 m distingue una GTI da una Golf. Fari con firma a baffo, doppio scarico tondo ai lati del paraurti.

**Civic Type R FK8** — **tre scarichi centrali** (due grandi e uno piccolo), alettone posteriore enorme su due supporti, prese d'aria nere sui parafanghi anteriori, winglet rossi sul paraurti.

**GR Corolla** — **tre scarichi centrali**, allargamenti neri sui passaruota, prese d'aria sul cofano, alettone sul tetto.

**RS3 (8Y)** — singleframe enorme a nido d'ape, fari con firma a freccia, passaruota allargati, **doppio scarico ovale per lato**, diffusore posteriore con alette.

**M3 (G80)** — **i reni verticali enormi**: se li riduci a misura "normale" non e' piu' una M3. Power dome sul cofano, passaruota allargati, quadruplo scarico tondo, diffusore con alette verticali.

## 6. Accettazione

1. Passaruota chiusi, nessun buco: `qa_check` profilo `game` senza `boundary` anomali
2. Le 6 parti esistono come geometria chiusa e separata, con spessore
3. Cristalli come superfici proprie, non come regioni di texture
4. `cgx_silhouette.py`: confronto laterale, frontale e dall'alto con la griglia da 50 cm
5. **Test dei 15 m**: screenshot in-game del veicolo a ~15 m, senza badge; 3 persone, 3 su 3
6. Ore reali segnate in `work/<car>/session.md`: e' il numero che decide se il pack arriva a dieci

## 7. Il numero che conta

`docs/plans/2026-10-30-gr86-vertical-slice.md` stima **5-7 ore** di carrozzeria per auto. Se la GR86 sfora le 25 ore totali di slice, lo spec prevede di chiudere il pack a 4 auto e dire perche'. Segna le ore vere mentre lavori, non a fine giornata.