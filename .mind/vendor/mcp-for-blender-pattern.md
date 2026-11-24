# mcp-for-blender — pattern vendored (resiliente, offline-first)

- Fonte: https://github.com/ahujasid/mcp-for-blender
- Licenza: MIT
- Commit: main al 2026-11-24
- Data vendoring: 2026-11-24

## Cosa vendorizziamo (pattern, non codice vivo)

Questo file congela il PATTERN d'uso di mcp-for-blender, non una
dipendenza runtime. Niente URL vivo a runtime: nessun fetch, nessun
auto-update, nessuna automazione silenziosa. Ogni uso passa da
conferma esplicita dell'utente (rifiuto 2026-11-01).

## Pattern

1. Blender espone via MCP le operazioni di scena (mesh, materiali,
   viewport render) a un client esterno.
2. Verifica multi-angolo obbligatoria: dopo ogni modifica alla
   carrozzeria si catturano almeno 3 viste (frontale 3/4, laterale,
   posteriore 3/4) a ~15 m in stile screenshot in-game, senza badge.
   Il giudizio resta visivo: la forma organica NON si chiude via soli
   parametri numerici (rifiuto 2026-10-30 carrozzeria — 9 sagome
   diverse tutte sbagliate). I numeri assistono, l'occhio decide.
3. Registro di shading: superfici bombate (es. GR86, passaruota
   gonfi) = suddivisione Catmull-Clark + shade smooth + shrinkwrap
   per recuperare il volume; shade flat solo per veicoli squadrati
   (pick-up, van, fuoristrada) (rifiuto 2026-10-30 low-poly).
4. Confini pannelli = lavoro manuale sul montante; niente box
   allineati agli assi che trascinano cofano/parafango
   (rifiuto 2026-10-30 pannelli).
5. Asset di scena solo CC0: HDRI/skybox e texture da Poly Haven
   (licenza CC0). Provenienza di ogni file in ASSETS.md.

## Headless fallback (senza MCP / senza GUI)

Se il server MCP o Blender GUI non è disponibile:

1. `blender --background --python script.py` per build/export
   (glTF/FBX) verificabili via log.
2. Render still multi-angolo con `blender -b file.blend -o out -f N`
   come sostituto della viewport MCP.
3. Verifica umana delle 3 viste prima di promuovere qualsiasi mesh.

## Non-obiettivi

- Nessuna pretesa di convergenza parametrica sulla forma.
- Nessun download automatico di modelli/asset.
