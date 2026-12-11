# Anti-pattern della game pipeline

Le trappole generali di design sono in `mind-game-design`, sezione Anti-pattern. Questa lista copre il punto in cui la pipeline le intercetta; non va copiata nel corpo della skill.

| Anti-pattern | Correzione |
|---|---|
| Partire dal genere o dal tema senza spec | Stage 1: triangolo tattico + Combat Spec (Combat-First) o verbo + vincolo (Hook) |
| Generare asset per "vedere come viene" | Stage 2 in grigio; Stage 4 solo dopo approvazione |
| Saltare il playtest perche' "si sente" | G2 richiede comportamento osservato |
| Trattare il juice come rifinitura | Il feedback nasce nel feel, non dopo |
| Vertical slice = demo | La slice e' il gioco in miniatura, con menu e fine |
| UI come skin della direzione artistica | Stage 5: flusso, stati, input e accessibilita' prima della slice |
| Contenuto per mascherare un loop debole | Torna a G2/G3 |
| Aggiungere sistemi invece di profondita' | Una meccanica, un tipo di livello |
| Build "funziona sul mio editor" | G9 su target pulito |
| Build verde ma scena povera o incoerente | G6A: target-frame, rubrica e tre letture prima della slice |
| Playtest esterno elencato fra i lavori aperti | `BLOCKED`: G6B non passa e G10 non puo' emettere KEEP |
| Asset senza licenza | `ASSETS.md` bloccante |
| Continuare per orgoglio | KILL documentato, postmortem, memoria |
| Chat come stato | `state.json` + file di stage |
| Aprire il motore prima del task routing | `routing-<stage>.json`, exact-set max 3 e split se serve |
| Confondere un check headless con la resa finale | Scala di evidenza in `task-routing.md` + G6A |
| Chiamare "prototipo" una slice publisher per saltare i gate | `prototype-fast.md` solo per greybox usa-e-getta; altrimenti pipeline completa |
