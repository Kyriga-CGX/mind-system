# Tre mini-slice — stesso verbo, tre dimensioni (Godot 4.7.2)

Goal:
- Dimostrare che i 3 pezzi vendorizzati (bridge Blender verify + Effekseer VFX + SFX via Stable Audio Open) permettono giochi belli in 2D, 2.5D iso, 3D stilizzato, confrontabili tra loro.

Architecture:
- Un progetto Godot 4.7.2 unico, tre scene: `slice_2d/`, `slice_25d/`, `slice_3d/`. Nucleo condiviso: `core/loop.gd` (verbo + timer), `core/audio_bus.tres`, `core/vfx.tres`.
- Vendoring prima del codice (resilienza): `mind-game-design/references/vendor/mcp-for-blender-pattern.md`, `vendor/effekseer-cc0.md`, `vendor/stable-audio-sfx-pattern.md` con URL+licenza+commit+data. Nessuna dipendenza viva a runtime.

Verbo unico:
- RACCOGLI sotto pressione: raccogli 5 frammenti in 60s, minaccia che pattuglia. Tensione: ogni frammento aggiunge 5s ma la minaccia accelera. Stessa regola nelle tre viste, solo camera/input cambiano.

Bello = verificabile (scelto dall utente):
- Clip 60s per slice, giocabile senza spiegazioni oltre i comandi.
- Silhouette giocatore/minaccia/ricompensa leggibili a 64px e in grigio.
- Audio: 3 SFX (raccolta, danno, vittoria) + 1 loop ambiente, -16 LUFS, nessun placeholder nel percorso critico.
- Rifiuti rispettati: nessuna forma organica via solo parametri (lezione 2026-10-30), smooth+subdiv per volumi bombati, confini manuali dove serve, estetica da GAME.md con esempio non da aggettivi.

Componenti per slice:
- 2D: TileMapLayer + Parallax2D, Effekseer runtime Godot (effetti CC0 da contribute.html) + GPUParticles2D solo dove il runtime non basta, SFX mono.
- 2.5D iso: TileMap iso/grid, sprite billboard + ombre blob, stesso VFX con asse Z finto.
- 3D stilizzato: kit modulare Blender (prop descrivibili a parole) + 1 hero da image-to-3D con gate IoU, PBR+skybox, GPUParticles3D, luce 1 dir + ambient.

Flusso dati:
- `data/tuning.cfg` (tempi, velocita, range, motivo) letto dalle tre scene. Nessun numero magico nel codice.

Errori:
- Se bridge Blender giu: si lavora da script headless, gate non si aggira.
- Se SFX non generabile in locale (CUDA assente su AMD): si usano take dagli Space HF con recipe registrata, mai binari senza provenienza in ASSETS.md.

Testing:
- Headless: `godot --headless --path . --test` (GUT o runner), import smoke, screenshot a timestamp per silhouette 64px.
- Playtest G2: 3 persone a freddo, retry volontario = pass.

Non-obiettivi:
- Niente fotorealismo, niente online/modding in queste slice, niente personaggi animati recitati (solo capsule + 1 hero statico o con animazione base).