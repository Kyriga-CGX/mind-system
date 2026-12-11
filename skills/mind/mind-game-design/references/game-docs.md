# Game docs — una casa per fatto, link e stato

La documentazione di gioco non è un secondo progetto. Il GDD orienta, gli artefatti di stage spiegano le decisioni, codice e dati contengono i valori reali. Un fatto ha una sola casa; gli altri file linkano.

## File obbligatori

Dentro `.mind/games/<slug>/`:

- `GDD.md`: massimo una pagina con fantasia, verbo/triangolo, scope, divieti, target di successo, adapter e link agli artefatti correnti.
- `FEATURES.md`: indice delle feature, non un backlog narrativo.

```markdown
# Feature index

| Feature | Stato | Artefatto | Prova | Owner |
|---|---|---|---|---|
| Movimento | greybox | `01-verbi.md` | `02-prova.md` | feel-engineer |
| Beauty corner | production | `06-production.md` | `visual/06-production/review.md` | game-art-director |
| Multiplayer | cut | `BACKLOG-POST-SLICE.md` |  | game-director |
```

Stati ammessi: `idea`, `greybox`, `production`, `slice`, `shipped`, `blocked`, `cut`.

- `idea` e `greybox` richiedono un artefatto; `production`, `slice` e `shipped` richiedono anche una prova locale esistente.
- `blocked` richiede la ragione nel file di stage o `state.json`; non vale come stato intermedio per nascondere una prova mancante.
- `cut` resta nel backlog con il motivo, senza occupare build o produzione.
- Ogni feature cambia stato solo dopo la stessa evidenza richiesta dal gate; non dopo una promessa in chat.

## Igiene

1. Numeri di tuning solo nei file dati; GDD e note citano il path, non copiano il valore.
2. Licenze solo in `ASSETS.md`; il piano asset linka il ledger.
3. Modifica piccola alla casa del fatto, poi aggiorna `FEATURES.md`; niente riscritture del GDD per accumulo.
4. Un link o una prova mancante blocca il gate corrente.
5. Il checker verifica struttura, stati e link, non la verità semantica. A G8/G10 i valori e i claim vanno comunque confrontati con codice, test e build.

Verifica:

```powershell
node "<mind-game-design>/tools/game-docs-check.mjs" ".mind/games/<slug>"
```

Exit code: 0 indice valido, 1 link/stato/prova mancante, 2 uso o file illeggibile. Il successo non significa "documentazione allineata al codice": significa solo che ogni riga punta a file esistenti con lo stato dichiarato.
