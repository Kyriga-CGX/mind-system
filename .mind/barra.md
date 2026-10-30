# Barra - Domande

## Barra

- **Identificazione a 15 m senza etichetta** (pack auto PZ): screenshot in-game del veicolo a ~15 m dall'obiettivo, senza badge ne' scritte; 3 persone su 3 nominano il modello giusto (GR86, MX-5, Type R...). Se serve il badge per rispondere, la sagoma non e' finita.
- **Corollario di scope**: un dettaglio che non cambia l'identificazione a 15 m non entra nel modello. Vale come argomento di taglio, non come preferenza.

## Rifiuti

- 2026-10-29 | assunzione falsificata: "un 27B locale (Q3/Q4, 12-16GB) puo' fare da agente principale in opencode su questa macchina" | atteso: turni usabili nel harness; osservato: prefill 37-40s su ~20k token di system prompt (mind + 60 skill + MCP), thinking non disattivato da --reasoning-budget 0 (risposte in inglese + monologo in content), un one-liner in TypeError su un task banale. Decisione utente: modello scartato, non adatto a questo sistema.
- 2026-10-30 | assunzione falsificata: "l'automazione puo' chiudere la pipeline dei pannelli su una forma media, e i 4 confini si rifiniscono dopo" | atteso: un veicolo provvisorio accettabile per far girare il server | osservato: tagliando i pannelli con box allineati agli assi, il cofano trascina il parafango e le porte si aprono a strappo; stringere i box non converge perche' il confine vero segue il montante. Decisione utente: fermare l'automazione, modellare prima la carrozzeria. Conseguenza per il futuro: vertex group e rig restano automatici, i confini dei pannelli sono lavoro manuale.
- 2026-10-30 | assunzione falsificata: "low-poly = facce piatte e spigoli netti, e' il registro giusto per qualunque veicolo" | atteso: un'auto leggibile in stile PZ | osservato: la GR86 e' una macchina bombata, con superfici che si gonfiano sui passaruota; la versione a 1.060 tris con shade flat e' "spigolosa" e non somiglia. Correzione: suddivisione (Catmull-Clark) + shade smooth, poi shrinkwrap per recuperare il volume perso. Il registro piatto va usato solo per veicoli squadrati (pick-up, van, fuoristrada).
