# mind-forge — proposal: mind-stack-watch (FASE 3, pre-gate, NESSUN file skill creato)

Stato: proposta, in attesa di approvazione. Non creare la skill senza secondo gate esplicito.

## Nome proposto

`mind-stack-watch` (pipeline, non skill singola)

## Problema + evidenza

- Problema: l'utente vuole sapere periodicamente "cosa c'è di nuovo integrabile col mio sistema" (programmi/server che usa) senza doverlo chiedere ogni volta.
- Evidenza: 1 richiesta esplicita (questa sessione). Debole per gli standard forge (serve ripetizione), ma categoria = Copertura confermata: nessuna skill esistente fa watch proattivo integrato allo stack.
- Anti-duplicazione (verificato su `skills/` + `routing.md` v2):
  - `mind-research` = ricerca on-demand comparativa con fonti → NON watch, NON conosce lo stack.
  - `mind-research-pipeline` = scelta documentata tra opzioni → NON monitoraggio periodico.
  - `mind-docs`/`mind-memory` = conservano, non osservano.
  - Conclusione: nessun duplicato. La pipeline riusa `mind-research` (+ `context7-mcp` per docs) come STAGE interno invece di duplicarlo.

## Cosa copre / NON copre

- Copre: inventario stack (file `stack-inventory.md`, previa tua fornitura lista programmi/server) → watch fonti su cadenza richiesta (solo on-demand, es. "check mensile") → filtro rilevanza per il tuo stack → proposta integrazione con costo/rischio → verifica.
- NON copre: monitoraggio realtime/daemon (vietato dal budget: niente loop autonomi), deploy automatico (resta a `mind-devops`/`mind-release`), security audit (resta a `mind-security-audit-pipeline`), notizie generiche non integrabili.

## Tipo e regola pipeline

- Tipo: pipeline di dominio (variante dello STAGE `decidere`), NON voce di routing fissa: si attiva solo su tua richiesta ("fai lo stack-watch di ottobre"), mai da sola.
- Regola rispettata: consegna unica (report) + ≥3 stage (inventario → osserva → filtra → propone → verifica) + stato su file `.mind/stack-watch/state.json`. Senza inventario e senza stato su file, la pipeline NON parte (torna a `mind-research` on-demand).

## Costo stimato

- Nuovi file: 1 SKILL.md (~120 righe) + 1 voce routing in using-mind/orchestrator + `stack-inventory.md` + `state.json` per run.
- Costo per run: 3-6 chiamate (research mirato + context7 solo sui candidati filtrati, non scansione cieca). Tetto: max 10 iterazioni, stop a 3 fail (budget standard).
- Rischio principale: rumore (segnalazioni inutili) → mitigato dal filtro stack + soglia "solo se integrabile con evidenza".

## Gate richiesto (rispondi con una opzione)

1. `Forgia` → scrivo la skill + registro la rotta + chiedo l'inventario stack per il primo run.
2. `Resta lean` → nessuna skill nuova; uso `mind-research` on-demand quando mi chiedi "novità per X".
3. `Solo inventario` → prima creiamo `stack-inventory.md` dai tuoi programmi/server, e rivalutiamo la pipeline al terzo utilizzo reale.
