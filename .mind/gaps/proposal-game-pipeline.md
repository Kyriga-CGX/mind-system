# Proposta — game pipeline

Data: 2026-10-25
Tipo: copertura (skill + agenti + pipeline)

## Evidenza

- Richiesta utente 2026-10-25: "crea agenti appositi e builda una pipeline davvero eccellente" per fare videogiochi con Unity, evitando slop e con inventiva.
- Ricerca 2026-10-25: ecosistema MCP Unity (mcp-unity, CoplayDev, IvanMurzak, Unity CLI ufficiale) + reference di game design. Nessuna skill mind copriva il dominio videogiochi: `mind-pipeline` e' per UI+BE, `mind-design-pipeline` per UI, `mind-mobile-pipeline` per app.
- Deriva trovata e chiusa: la config deployata conteneva mark/image (25 ott) non presente nel repo; portata nel source of truth prima del sync.

## Cosa copre

- `mind-game-design`: dottrina (verbo/invenzione, feel, loop, anti-slop 12 check, direzione, playtest, asset/licenze, scope, adapter).
- `mind-game-pipeline`: 10 stage, gate G0-G9, stato in `.mind/games/<slug>/`.
- Agenti: `game-director`, `game-art-director`, `feel-engineer`, `playtest-critic` (read-only).
- Registrazione: using-mind (SKILL + routing + fma-agents), orchestrator (SKILL + routing), README, system-diagram, test.

## Cosa NON copre

- UI web/app → mind-pipeline / mind-mobile-pipeline.
- Asset raster o segno → mind-image / mind-mark.
- Bug riproducibili → mind-debugging; performance → mind-performance.
- Release di un gioco gia' pronto → mind-release-pipeline.
- Motore specifico: Unity e Godot sono adapter, non la dottrina.

## Nome

Scelto `mind-game-pipeline` / `mind-game-design` (funzione, routabile). Alternative: `mind-playable-pipeline` (dottrina esplicita, meno chiaro il dominio), `mind-game-slice-pipeline` (piu' stretto). Rinominabile senza toccare i gate.

## Costo

- 2 skill, 11 reference, 4 agenti, 6 file di registrazione, 1 test.
- Nessuna modifica distruttiva: solo aggiunte; i file esistenti sono aggiornati per registrazione.