@orchestrazione
**orchestrazione V0.2.0 - note di versione**

In breve
Una sola porta d'ingresso: `mind-orchestrator` è il primary agent di default, dichiara la rotta prima di caricare le skill e lascia `duo`/`cloudgx-coder` selezionabili a mano.

Cosa cambia
- **mind-orchestrator come prima scelta.** Nuovo primary agent in `config/agents/mind-orchestrator.md`: dichiara INTENT→STAGE→GATE, carica la skill della rotta, scrive il brief e dispaccia i subagent.
- **Default dichiarato.** `config/opencode.jsonc` imposta `default_agent: "mind-orchestrator"`; `duo` resta disponibile per i modelli locali.
- **Protezione dal pruning.** `mind-orchestrator.md` è in `config/protected-agents.txt`, così il sync non lo rimuove.
- **README allineato.** Il conteggio agenti passa a 12 e descrive la nuova prima scelta.

Come provarlo
- `powershell -NoProfile -ExecutionPolicy Bypass -File tests/sync.test.ps1` → `TEST OK`.
- Apri una nuova sessione OpenCode: l'agente selezionato è `mind-orchestrator`; chiedi "che rotta prendi?" e deve rispondere con INTENT/STAGE/GATE.
