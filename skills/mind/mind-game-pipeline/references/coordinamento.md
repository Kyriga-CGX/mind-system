# Coordinamento della game pipeline

- **mind-game-design**: dottrina e reference (verbo, feel, loop, anti-slop, direzione, playtest, asset, scope, adapter). La pipeline orchestra, la dottrina decide il contenuto.
- **game-director**: Stage 0, 1, 3.
- **feel-engineer**: Stage 2, 3, 6A/6B, 7.
- **game-art-director**: Stage 4, 6A/6B (produzione visiva e audio).
- **game-ui-designer**: Stage 5 (UI/UX), 6A/6B (UI implementata).
- **playtest-critic**: Stage 2, review indipendente 6A, playtest 6B, 8 (read-only).
- **mind-testing**: Stage 8.
- **mind-devops / mind-release**: Stage 9.
- **mind-verification**: Stage 10, gate finale.
- **mind-security**: se il gioco ha account, acquisti, telemetria, dati personali o multiplayer, threat model prima del codice.
- **mind-i18n**: Stage 7, se ci sono lingue.
- **mind-image / mind-mark**: asset raster, icone, marchio.
- **mind-copy / stop-slop**: nome, testi, store page.
- **mind-consult (sage)**: decisione strategica su motore, piattaforma o monetizzazione prima di impegnare settimane.
- **mind-architecture**: decisione strutturale che vincola il progetto, ad esempio multiplayer autoritativo o persistenza.
- **mind-git**: commit per stage, worktree per subagent paralleli, LFS per binari.
- **mind-debugging**: un difetto riproducibile va alla root cause, non "aggiustato" nel gate.

Ogni subagent riceve solo brief, path e criterio del gate. I file sono il blackboard; la chat completa non viene propagata.
