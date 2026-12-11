# Artefatti della pipeline

Template da copiare. Ogni file sostituisce la chat: se non e' scritto, non esiste.

## GDD.md e FEATURES.md

Usa `mind-game-design/references/game-docs.md`: una pagina di contratto, indice con stati ammessi e link locali. Verifica con `tools/game-docs-check.mjs`; non duplicare numeri di tuning o licenze nel GDD.

## 00-brief.md

```markdown
# <nome> — brief

## Fantasia
Il giocatore <verbo>, e il mondo <risposta>. La tensione e' <trade-off>.

## Contesto
- Piattaforma: <PC / mobile / console / web>
- Durata sessione: <min>
- Pubblico e contesto: <chi, dove, perche'>
- Adapter: <unity|godot> <versione> — render <...>, UI <...>, input <...>
- Tool: <MCP/CLI scelto>

## Scope (bloccato per Vertical Slice)
- Giocatori: **1P locale (Single Player)**
- Archetipi / Armi: **1**
- Micro-area: **1**
- Contenuto: 5-15 min
- Feature rinviate: vedi `BACKLOG-POST-SLICE.md` (vietato fino a G6B)

## Divieti (3)
1. <...>
2. <...>
3. <...>

## Criterio di successo (osservabile)
<es. clip 30-60s con checklist G2 superata; G6A PASS; almeno 4 tester su 5 completano la slice in G6B>

## Rischi dichiarati
- <ipotesi piu' fragile>
```

## BACKLOG-POST-SLICE.md

```markdown
# Backlog Post-Slice (VIETATO fino al superamento di G6B)

Ogni feature di espansione identificata in Stage 0 va parcheggiata qui e non puo' entrare in codice o dati prima di G6B:
- Multiplayer / Co-op
- Classi / Armi aggiuntive oltre la prima
- Fazioni / Reputazione
- Economia avanzata / Crafting / Hub esteso
```

## 01-verbi.md (profilo Hook-First)

```markdown
# Carte-verbo

## Carta 1
Verbo:
Input:
Risposta (entro 100 ms):
Tensione:
Vincolo:
Firma:
Test di morte: skin <P/F> | mediana <P/F> | swap <P/F> | seconda sessione <P/F> | tensione <P/F>
Rischio:

## Carta 2
...

## Carta 3
...

## Scelta
Carta scelta: <n>
Motivo: <...>
Esclusi: <n> perche' <...>; <n> perche' <...>
```

## 01-combat-spec.md (profilo Combat-First)

```markdown
# Combat Spec — <nome>

## Triangolo Tattico
1. Leggere: <tell visivo/sonoro nemico>
2. Sbilanciare / Schivare: <parry, dodge con i-frames, rottura postura>
3. Punire: <finestra di danno / esecuzione, costo dell'avidita'>

## Action Economy (esportata in .tres / .json)
| Risorsa / Azione | Valore | Range | Unita' | Motivo |
|---|---|---|---|---|
| Stamina max / regen | ... | ... | pt / pt/s | ... |
| Costo attacco / schivata / parata | ... | ... | pt | ... |
| Focus max / guadagno per colpo | ... | ... | pt | ... |

## Frame Data & Feel (60 fps)
| Mossa | Startup | Active | Recovery | Hitstop | Input Buffer | i-frames |
|---|---|---|---|---|---|---|
| Attacco leggero 1 | ... | ... | ... | ... | ... | - |
| Attacco pesante | ... | ... | ... | ... | ... | - |
| Schivata | ... | ... | ... | - | ... | ... |
| Parata / Parry | ... | ... | ... | ... | ... | - |

## Postura / Stagger (2 archetipi base)
| Archetipo | Soglia Postura | Decadimento/s | Finestra Punizione | Tell principale |
|---|---|---|---|---|
| Base (leggero) | ... | ... | ... | ... |
| Pesante / Scudo | ... | ... | ... | ... |
```

## 02-prova.md

```markdown
# Prova di feel

- Build/scena:
- Data:
- Clip: <path> (durata: <s>)

## Parametri
| Parametro | Valore | Range | Motivo |
|---|---|---|---|
| ... | ... | ... | ... |

## Misura input -> risposta
| Prova | Frame | ms | Note |
|---|---|---|---|
| 1 | ... | ... | ... |

Peggiore: <ms>. Target: <100 ms.

## Playtest
| Tester | Capisce il verbo (30 s) | Morti | Retry volontari | Lo rifarebbe? | Note |
|---|---|---|---|---|---|
| T1 | ... | ... | ... | ... | ... |

## Verdetto
KEEP / ITERATE (ipotesi: <una>) / KILL (motivo: <...>)
```

## 03-loop.md

```markdown
# Loop e numeri

## Livelli
- Momento (1-5 s): <decisione>
- Incontro (30-120 s): <decisione>
- Sessione (5-20 min): <decisione>
- Meta (ore): <decisione>

## Sconfitta
Cosa perde:
Quando:
Recupero:
Cosa impara:

## Rischio / ricompensa
Rischio scelto:
Visibile:
Proporzione:
Costo opportunita':

## Tuning
| Nome | Valore | Range | Unita' | Motivo | Testato |
|---|---|---|---|---|---|
| ... | ... | ... | ... | ... | ... |

## Metriche target
- ...
```

## 04-direzione.md

Usa il template `GAME.md` in `direzione-visiva-audio.md`. Aggiungi in fondo:

```markdown
## Asset plan
| Asset | Tipo | Fonte | Licenza | AI | Costo | Priorita' |
|---|---|---|---|---|---|---|
| ... | ... | ... | ... | ... | ... | ... |
```

## ASSETS.md

```markdown
# Asset ledger

| File | Tipo | Fonte | Autore | Licenza | Modifica | AI | Uso commerciale | Attribuzione | Verificato |
|---|---|---|---|---|---|---|---|---|---|
| ... | ... | ... | ... | ... | ... | ... | ... | ... | ... |
```

## 05-uiux.md

```markdown
# UI/UX — <nome>
## Flusso
<prima apertura -> titolo -> gioco -> pausa -> morte/riprova -> impostazioni -> uscita>
## HUD
| Elemento | Cosa comunica | Quando | Perche' e' necessario |
|---|---|---|---|
## Schermate
| Schermata | Scopo | Stati | Wireframe |
|---|---|---|---|
## Input
| Azione | Tastiera | Gamepad | Touch | Rimappabile | Hold/Toggle |
|---|---|---|---|---|---|
## Accessibilita'
<checklist compilata>
## Localizzazione
<lingue, stringa piu' lunga, font, RTL>
## Performance
<canvas, atlanti, budget>
## Test
<tempo al primo input, input al gioco, errori osservati>
```

## 06-production.md

Applica `mind-game-design/references/presentation-gate.md`; non creare una rubrica alternativa.

```markdown
# Prova di produzione

- Build/scena/hash:
- Motore/versione:
- Camera/FOV/aspect ratio:
- Hardware target:
- Keyframe approvato a G4:

## Evidenza
- Target: `visual/06-production/target.png`
- In-game: `ingame-16x9.png`, `ingame-21x9.png`, `ingame-4x3.png`
- Valori: `grayscale.png`
- Clip con audio: `gameplay.mp4`
- Autolettura: `visual.md`
- Review indipendente: `review.md`
- Gate strutturato: `evidence.json` (schema in `presentation-gate.md`)

## Rubrica
| # | Criterio | Evidenza/timestamp | Implementer | Review | Orchestratore |
|---|---|---|---|---|---|

## Esito
PASS / ITERATE (una ipotesi) / BLOCKED (prova mancante)
```

## 06-slice.md

```markdown
# Vertical slice

## Definizione
- Durata: <5 min>
- Percorso: inizio -> fine
- Area finale: <...>
- Fuori scope: <...>

## Checklist
- [ ] Avvio senza editor
- [ ] Giocabile senza spiegazioni oltre ai comandi
- [ ] Nessun placeholder nel percorso critico
- [ ] Menu, pausa, impostazioni, uscita
- [ ] Salvataggio/caricamento (se richiesto)
- [ ] Accessibilita' minima
- [ ] Frame rate sul target

## Evidenza
- Clip: <path>
- Build: <hash/data>
- Report critico: <esito + bloccanti>
```

## 06-playtest.md

```markdown
# Playtest esterno G6B

- Build/hash:
- Criteri dati prima delle sessioni: almeno 4/5 completano senza aiuto; zero bloccanti aperti
- Reclutamento: 5 persone esterne, non sviluppatori e non AI

| Tester | Clip | Completato senza aiuto | Tempo | Morti | Retry | Confusione/timestamp | Bloccante |
|---|---|---|---|---|---|---|---|

## Esito
PASS / ITERATE / KILL / BLOCKED

## Nota
Un cold-run di un agente e' una review tecnica, non una riga di questa tabella.
```

`06-playtest.json` segue lo schema in `mind-game-design/references/playtest.md`; `game-gate-check.mjs --playtest` richiede 5 record umani, clip, zero bloccanti e almeno 4 completamenti.

## 08-test.md

```markdown
# Test e performance

## Suite
| Tipo | Comando | Esito | Evidenza |
|---|---|---|---|
| EditMode | ... | ... | ... |
| PlayMode | ... | ... | ... |

## Playthrough
- Percorso: <...>
- Esito: <completo / bloccato a ...>
- Clip: <path>

## Performance (target: <device>)
| Metrica | Budget | Misurato | Esito |
|---|---|---|---|
| Frame time | ... | ... | ... |
| GC alloc | ... | ... | ... |
| Memoria | ... | ... | ... |
| Caricamento | ... | ... | ... |

## Regressione feel
| Parametro | Valore approvato (G3) | Valore attuale | Esito |
|---|---|---|---|

## Soak
- Durata: 30 min
- Esito:
```

## 09-build.md

```markdown
# Build

- Versione:
- Piattaforma:
- Script di build:
- Log: <path> (errori: 0)
- Checksum:
- Build precedente (rollback):
- Disclosure AI:
- Store/itch: <stato>

## Verifica su target pulito
- [ ] Avvio
- [ ] Input
- [ ] Risoluzione
- [ ] Salvataggio
```

## 10-verifica.md

```markdown
# Verifica finale

## Criteri del brief -> evidenza
| Criterio (00-brief) | Evidenza | Esito |
|---|---|---|
| ... | ... | ... |

## Gate
| Gate | Evidenza | Esito |
|---|---|---|
| G0-G9, inclusi G6A/G6B | ... | ... |

## Checker
- Docs: <comando + DOCS OK>
- Final gate: <comando + G10 OK>

## Verdetto
KEEP / ITERATE (lista fix) / KILL; se manca una prova obbligatoria resta BLOCKED e questo file non chiude la pipeline

## Postmortem
- Cosa ha funzionato:
- Dove si e' perso tempo:
- Decisione da cambiare:
- Cosa resta riutilizzabile:

## Memoria
<cosa salvare>
```

## state.json

```json
{
  "schema_version": 2,
  "intent": "<richiesta originale, citata>",
  "slug": "<slug>",
  "publication_status": "in_progress|blocked|candidate|keep",
  "blocked_reason": "",
  "engine": "unity|godot",
  "engine_version": "<versione>",
  "platforms": ["pc"],
  "session_length_min": 10,
  "scope": { "mechanics": 1, "level_types": 1, "content_min": 15 },
  "current_stage": 2,
  "gates_passed": ["G0", "G1"],
  "concept_attempts": 1,
  "probe_attempts": 1,
  "decisions": [{ "data": "2026-12-11", "cosa": "...", "perche": "..." }],
  "open_questions": [],
  "calls_used": 0,
  "timebox_days": { "brief": 1, "feel": 2, "loop": 2, "direction": 2, "uiux": 2, "production": 3, "slice": 11, "content": 14, "test": 3 }
}
```

`blocked` richiede `blocked_reason` valorizzata. `candidate` puo' essere una build tecnica non pubblicabile; `keep` richiede il final gate checker G10 OK.
