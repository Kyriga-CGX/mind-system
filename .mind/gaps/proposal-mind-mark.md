# Proposta mind-mark (approvata)

Data: 2026-10-22. Stato: **approvata, forgiata, instradata**.

## Lacuna (categoria: copertura)

Nessuna skill del sistema produce icone o marchi di applicazione. Verifica eseguita su:
- 9 skill attive in `~/.agents/skills` (nessun dominio immagine)
- 56 skill mind in `~/.config/opencode/mind/skills` (nessun dominio immagine)
- `~/.agents/skill-sources/open-design/skills`: presenti `imagegen` (44 righe, wrapper API), `imagegen-frontend-web/mobile`, `brandkit` (board di identita), `fal-*`, `venice-image-*` — **non installati** e nessuno con specifiche app icon (iOS alpha, squircle macOS, adaptive Android, favicon set).

Richiesta utente: "skill per generare icone per app o immagini per app fatte bene e antislop".

## Confini

| Copre | Non copre |
|---|---|
| app icon iOS/iPadOS/macOS, adaptive + monochrome Android, favicon, tray, icone store | UI, pagine, token, design system (→ frontend-design, design-system) |
| metodo: dal 16px in su, monocromo prima del colore, test di collisione | animazione dell'icona (→ motion) |
| export riproducibile da master SVG + specifiche verificate online | illustrazioni, foto, asset raster generati da modello (chiave in env) |

## Perche non duplica nulla

`frontend-design` da direzione estetica di UI; `design-system` da token; `motion` anima; `mind-design-explore` confronta direzioni di prodotto. Nessuna dice come si costruisce un segno che regge a 16px, ne come si esporta per piattaforma.

## File creati

- `~/.config/opencode/mind/skills/mind-mark/SKILL.md` (12.035 byte)
- `~/.config/opencode/mind/skills/mind-mark/references/specifiche.md` (3.624 byte)

## Routing aggiornato

- `using-mind/SKILL.md`: intent `design-ui` + Design Track
- `using-mind/routing.md`: tabella, esempio, dettaglio rotte, Design Track 3b, handoff, casi particolari
- `orchestrator/SKILL.md`: descrizione + regola di rotta
- `orchestrator/routing.md`: riga tabella, precedenza 16, caso particolare

## Verifica pendente

`mind-eval` comportamentale (casi normali / limite / negativi) non ancora eseguita: la skill e instradata e caricabile, la valutazione di risposta e il passo successivo se richiesto.