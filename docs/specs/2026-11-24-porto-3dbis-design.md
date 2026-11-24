# Porto 3d-bis — citta portuale giocabile da guardare (Godot 4.7.2)

Goal:
- Una piccola citta portuale 3D soleggiata, terreno mosso e decorato, con NPC che vivono (case, irrigazione, compere, chiacchiere con fumetti), banditore al negozio, gatto sulle siepi.

Scena: slices-godot/slice_harbor/ (progetto slices-godot esistente, binario F:\Godot\Godot_v4.7.2-stable_win64.exe)

Kit Blender (script in slice_harbor/tools/, FBX in slice_harbor/kit/):
- 3 case diverse per struttura+colore (A: intonaco ocra/tetto terracotta, B: legno scuro/tetto spiovente, C: pietra chiara/tetto piano con terrazza), 1 negozio con tenda + insegna
- marciapiedi modulari che collegano le case, siepi con fiori di 3 colori, 2 tipi conchiglie
- molo in legno (assi + pali), 2 pescherecci (scafo, cabina, albero, reti arrotolate)
- 3 alberi giapponesi: ciliegio (chioma rosa), acero (rosso), pino (verde scuro)
- props portuali: casse, barili, funi, lanterne, boe, gabbie pesce
- terreno heightfield dolce (rumore attenuato sotto edifici/molo/spiaggia), 1m=1unit, pivot basso-centro, snake_case, export -Z forward/Y up

Acqua e spiaggia:
- acqua cristallina: materiale traslucido, fondale sabbioso visibile (mesh fondale sotto), onde animate a riva via shader (spuma che avanza/bagna la sabbia)
- spiaggia con conchiglie sparse, bagnasciuga piu scuro

NPC (GDScript, macchine a stati, zero numeri magici: tutto da data/porto.cfg):
- 4 abitanti: loop casa->irrigazione piante->negozio->chiacchiera a coppie; fumetto Label3D con frasi brevi quando parlano
- 1 banditore al negozio: animazione richiamo + fumetto "venite!"
- 1 gatto: percorso chiuso sopra le siepi, con salti

Luce: sole caldo + sky azzurro, ombre dolci. Nessun placeholder nel percorso critico della veduta.

Gate:
- si avvia nel binario reale, zero errori nel log
- screenshot: vista alto + vista strada con fumetti visibili
- ogni FBX: scala 1, rot 0, pivot corretto (reimport misurato)
- riga ASSETS.md per ogni asset (script generatore, licenza)

Non-obiettivi: dialoghi interattivi, economia, missioni, interno edifici.