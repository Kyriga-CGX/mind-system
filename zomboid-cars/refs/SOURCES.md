# Riferimenti visivi — provenienza e licenza

Ogni sottofondo nasce da **una foto** passata a `trellis-cli`. La licenza della foto non e' un dettaglio: la mesh generata e' un'opera derivata, e finche' il mod resta privato (8-12 persone, nessuna distribuzione) non ci sono obblighi. **Se un domani va su Workshop, le foto BY-SA contaminano i modelli**: BY-SA e' copyleft, quindi il derivato andrebbe distribuito con la stessa licenza e con attribuzione.

| auto | file Commons | licenza | effetto se un giorno pubblichiamo |
|---|---|---|---|
| gr86 | File:2022 Toyota GR86 Premium in Halo, Front Right, 04-10-2022.jpg | **da verificare** | bloccante finche' non si sa |
| m3 | File:2021 BMW M3 Competition Auto 2.jpg | CC BY-SA 4.0 | attribuzione + share-alike |
| rs3 | File:Audi RS3 Sportback (52031547618).jpg | CC BY-SA 2.0 | attribuzione + share-alike |
| civic | File:2017 Honda Civic Type R FK8 in Championship White, front right, 08-04-2024.jpg | CC BY-SA 4.0 | attribuzione + share-alike |
| corolla | File:2022 Toyota GR Corolla Morizo Edition (Japan) front view 01.png | CC BY 3.0 | solo attribuzione |
| s2000 | File:Black s2000 front view 1.JPG | CC BY-SA 3.0 | attribuzione + share-alike |
| mx5 | File:2015 Mazda MX-5 (ND) Roadster GT convertible (2018-10-30) 01.jpg | CC BY-SA 4.0 | attribuzione + share-alike |
| i20n | File:2022 Hyundai i20 N T-GDi 10.jpg | CC BY-SA 4.0 | attribuzione + share-alike |
| golf | File:Volkswagen Golf GTI Mk8 Dolphin Gray Metallic (5).jpg | CC BY-SA 4.0 | attribuzione + share-alike |
| eclipse | File:2006 Mitsubishi Eclipse GS in Titanium Gray Pearl, front left, 09-19-2026.jpg | CC0 | nessun effetto |

## Regola

1. Il sottofondo e' **riferimento di volume**, non l'asset spedito. La carrozzeria a pannelli e' modellata a mano sopra: e' quella che finisce nel mod.
2. Se il mod resta privato: nessun obbligo, si procede.
3. Se si pubblica: prima si sostituiscono i riferimenti BY-SA con **CC0** (l'Eclipse e' l'unica gia' CC0) o con foto proprie, altrimenti il pack esce BY-SA con attribuzione in `credits`.
4. Le foto restano in `refs/`, che e' **git-ignorata**: nel repo non entrano i file, solo questa tabella.

## Come sono state scelte

## Riferimenti scartati

| auto | file | motivo |
|---|---|---|
| corolla | File:2023-2025 Toyota GR Corolla RZ rear.jpg | ripresa posteriore: il frontale sarebbe stato inventato |
| eclipse | File:Guantanamo Bay Gazette -- 2012-07-28.pdf | non e' un'immagine (era un PDF) |
| rs3 | File:Audi RS3 Sportback (55070804738).jpg | ripresa posteriore |
| golf | File:VOLKSWAGEN GOLF GTI (Mk8 CD1) China (14).jpg | due auto parcheggiate a contatto: finite nella matte, sottofondo largo 3,6 m invece di 1,79 |
| golf | ritaglio di (14) | tagliava il posteriore dell'auto |

## Ricerca su Wikimedia Commons, filtro sull'estensione (niente PDF/SVG: la prima Eclipse era un *Guantanamo Bay Gazette*), penalita' per interni, motori, badge e **viste posteriori** (la prima Corolla era ripresa da dietro), preferenza per le viste frontali 3/4 con la macchina intera in cornice.
## Carrozzeria (modello 3D)

Il corpo dell'auto NON e' piu' generato: viene da un modello esterno. La provenienza va registrata qui appena arriva il file.

| auto | file | fonte | licenza | cosa include | data |
|---|---|---|---|---|---|
| GR86 | non disponibile | - | - | - | - |

| equipaggio di prova | kenney_car-kit (sedan-sports) | kenney.nl | **CC0**, nessuna attribuzione richiesta | UV si, 2.088 tris, ruote separate, nessun interno | 2026-10-30 |

**Da verificare prima di usarlo**: licenza che consenta l'uso in un mod (personale o distribuito), UV presenti, ruote separate dal corpo, interni presenti o assenti dichiarati, numero di triangoli di partenza.

**Attenzione**: i modelli "GR86 gratis" che circolano su Sketchfab sono in gran parte rip da giochi (3D Warehouse, CSR2). Licenza vuota o assente. Per una GR86 legittima serve un modello comprato (Hum3D, TurboSquid) o un CC0 generico.