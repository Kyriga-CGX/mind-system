# Effekseer — effetti CC0 vendored (pattern)

- Fonte: https://effekseer.github.io/en/
- Fonte licenza effetti: https://effekseer.github.io/en/contribute.html
- Licenza effetti: CC0
- Runtime Godot: https://github.com/effekseer/EffekseerForGodot4
- Commit riferimento: main al 2026-11-24 (pattern congelato, non dipendenza viva)
- Data vendoring: 2026-11-24

## Perché Effekseer

Effetti particellari d'autore con licenza CC0 per gli effetti di
esempio (vedi pagina contribute), runtime Godot 4 via
EffekseerForGodot4. Niente URL vivo a runtime: gli `.efkefc`
scelti si copiano in repo e si referenziano per path locale.

## 3 effetti scelti

1. Raccolta (pickup / domanda risposta giusta): scoppio radiale
   breve + sparkle ascendente, ~0,6 s, niente scia persistente.
2. Danno (risposta sbagliata): flash rosso + shockwave a terra,
   ~0,5 s, feedback leggibile a 15 m senza testo.
3. Vittoria (slice completata): fontana verticale + pioggia di
   coriandoli lenta, ~1,5 s, chiude la scena senza coprire la UI.

I nomi file esatti si fissano al momento dell'import (cercare tra i
sample CC0 quello più vicino e registrarlo in ASSETS.md con
provenienza e licenza).

## Integrazione Godot 4.7.2

- Plugin EffekseerForGodot4 nel progetto, effetti precaricati.
- Un emitter per evento, `play()` esplicito da codice di gioco;
   nessuna emissione automatica in background.
- Test d'uso: screenshot a 48 px e a tutto schermo; se l'effetto
   copre il bersaglio, si riduce scala/durata prima di cambiare asset.
