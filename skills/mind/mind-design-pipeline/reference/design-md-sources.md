# Fonti DESIGN.md reali — metodo d'uso (awesome-design-md)

Fonte: https://github.com/VoltAgent/awesome-design-md · HEAD `fcc7028` · consultato 2026-12-01 · licenza MIT. Formato Google Stitch + sezioni estese. Nessun file remoto come dipendenza operativa: se usi un DESIGN.md reale, copialo in `reference/` del progetto con header fonte/licenza/commit/data.

## Quando usarlo

Solo se il brief è affine a un mestiere già mappato (software, fintech, ecommerce, media, automotive…) e la `create.md` di design-system rischia di partire dalla pagina bianca verso i 3 default AI. Altrimenti survey normale.

## Metodo (4 passi, niente copia-incolla del brand)

1. **Scegli 1 affine per mestiere**, mai per nome (es. "dashboard tecnica scura", non "copia Linear"). Un solo file.
2. **Vendora**: copia il file in `reference/<mestiere>-design-vendored.md` con header fonte+licenza+commit+data. È la base spiritata, non la consegna.
3. **Divergi**: `mind-design-explore` 2 direzioni contro la base (palette, type, layout, signature). Il brief vince sempre; se il risultato è riconoscibile come il brand d'origine, è FAIL → torna a enforce.
4. **Enforce + prove**: token `var(--*)`, contrasto 4.5:1/3:1, `preview.html`-style catalog minimo (swatch, type scale, bottoni, card) in `.mind/visual/`, Lust QA.

## Cosa NON fare

- Mai 84 file nel repo, mai link vivo come dipendenza: 1 file vendored per progetto, max.
- Mai consegnare l'identità di un altro (marchi, font proprietari → sostituti liberi: Inter/Geist per sans, JetBrains/Geist Mono per mono).
- Light/dark solo se il brief lo chiede; niente seconda cromia decorativa.

Esempio vendored: `awesome-linear-vendored.md` (Linear, dark tecnica) — vedi file accanto.
