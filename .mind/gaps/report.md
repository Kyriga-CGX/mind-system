# Report Diagnosi Lacune (`mind-forge` FASE 1-2)

Data: 2026-12-06
Fonti ispezionate:
- Registratore globale: `C:\Users\Kyrig\.config\opencode\mind\gaps\skills-used.json` (200 sessioni registrate, `threshold: 3`)
- Storico sessioni (`mind-recall`, read-only): `C:\Users\Kyrig\.local\share\opencode\opencode.db` (`session_v2`, `session_message`)
- Barra di progetto: `F:\OpenCode Project\Domande\.mind\barra.md`

## 1. Evidenza dal registratore e `mind-recall`

| # | Evidenza | Fonte | Frequenza / Peso |
|---|---|---|---|
| 1 | Sessione `ses_db4c2c49effegwzgh6qWjLOzgS` ("Collegare abbonamenti LLM a opencode senza API", `Domande`): 10 turni, 8 senza skill (`consecutiveNoSkill: 8`), `rejections: 1` senza riga in `barra.md`. Task su `/connect`, OAuth e provider di OpenCode. | `skills-used.json` + `session_v2` / `session_message` | Media (ricorrente quando si configura OpenCode) |
| 2 | Sessione `ses_dde2cfe6bffeJbFxFwPgIfawDW` ("LLM consumer per coding e gaming", `Domande`): 173 turni, 170 senza skill (`consecutiveNoSkill: 65`), `rejections: 6` (nessuna riga `2026-12-02` in `barra.md`). R&D e benchmark ripetuti su LLM locali, VRAM, MoE offload, Unsloth/llama.cpp. | `skills-used.json` + `session_v2` / `session_message` | Alta (sessioni lunghe su GPU/LLM) |
| 3 | Sessione `ses_dc7bf3ed4ffew1YujF2ZTX7LLS` ("Nemvy Community Hub redesign", `Project-www-gx`): 44 turni, 38 senza skill (`consecutiveNoSkill: 27`), `rejections: 1`. | `skills-used.json` + `session_v2` / `session_message` | Alta (perdita di rotta dopo i primi turni) |
| 4 | 36 skill su 61 installate risultano a 0 utilizzi nel registratore (in maggioranza pipeline specialistiche rare: `mind-decommission-pipeline`, `mind-ml-pipeline`, `mind-infra-pipeline`, ecc.). | `skills-used.json` vs `C:\Users\Kyrig\.config\opencode\mind\skills\` | Bassa (normale per pipeline verticali) |

## 2. Classificazione (FASE 2)

| # | Lacuna osservata | Categoria | Rimedio corretto |
|---|---|---|---|
| 1 | Configurazione e troubleshooting di OpenCode stesso (`ses_db4c2c49effegwzgh6qWjLOzgS`): la skill `opencode` esiste gia ma non viene instradata da `using-mind` (e non viene tracciata come `mind-*`). | **Routing** | Aggiornare `using-mind/routing.md` per instradare domande su OpenCode alla skill `opencode`. NON creare una nuova skill. |
| 2 | Caduta del re-routing nelle sessioni lunghe (65 e 27 turni consecutivi senza skill) + `rejections > 0` non registrati in `## Rifiuti` di `barra.md`. | **Qualita / Esecuzione** | `mind-eval` su `using-mind` (regola re-routing a 3 turni e registrazione rifiuti). NON creare una nuova skill. |
| 3 | Prove ripetute di LLM locali, quantizzazione GGUF, VRAM/RAM offload (`llama-bench`, `llama-server`, `Switch-GPU`), oggi fuori dal perimetro di `mind-performance` (orientata a app FE/BE/SQL). | **Copertura** (candidata) | Eventuale nuova skill `mind-llm-bench` (o estensione esplicita di `mind-performance`), solo previa approvazione al Gate FASE 3. |
