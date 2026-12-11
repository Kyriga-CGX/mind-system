# Prove visual — scrollbar N2

Screenshot SENZA `--hide-scrollbars` (Edge headless, 880x760): la barra deve vedersi, stilizzata.

| # | requisito | file | atteso | visto | esito |
|---|---|---|---|---|---|
| 1 | panel scrollabile con thumb dai token | `01-panel.png` | barra sottile scura a destra del panel, radius, non grigio win95 | barra sottile scura visibile sul bordo destro del panel | PASS |
| 2 | textarea con stessa ricetta | `01-panel.png` | stessa barra del panel | barra identica a destra della textarea | PASS |
| 3 | tema scuro senza superfici bianche native | `01-panel.png` | tutto dark, `color-scheme: dark` | pagina/panel/textarea dark, nessun bianco nativo | PASS |
