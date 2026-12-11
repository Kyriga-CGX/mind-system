# 01 — Fonti e gradino della scala

- **Gradino scelto**: **4 — Modello generativo locale** (`Qwen-Image 2.1 UC Q4_K_M`), richiesto esplicitamente dall'utente come test dell'integrazione locale (`"ti chiedo di generarmi anche con QwenImage 2.1 una donna"`).
- **Verifica presenza (`model-fit.mjs`)**:
  - Motore: `http://127.0.0.1:8189` — ComfyUI `0.42.0`
  - GPU: `cuda:0 AMD Radeon RX 7900 XT : native` (`21.5 GB` VRAM totali, `21.3 GB` liberi)
  - Stato: `Qwen-Image 2.1 UC Q4_K_M -> PRESENTE` (nessun download richiesto; misurato su macchina: `10.84 GB` su disco, picco VRAM `12.19 GB`, ~`80 s` a `1024x1024 / 50 step`).
- **Stato CloudGX-Duo**: `127.0.0.1:8081` non risponde (`llama-server` spento) perche' su 21.5 GB VRAM non convive con ComfyUI (`D:\CloudGX-Duo\Switch-GPU.ps1` / `README.md`).
- **Riferimenti di luce/materia**:
  1. Ritratto editoriale in luce naturale laterale da finestra (stile fotografia su medio formato 85mm f/2, ombre morbide direzionate).
  2. Maglieria grezza in lana color crema e intonaco caldo opaco per dare materia reale a pelle, capelli e tessuto senza sfondi artificiali.
- **Divieti**: testo, firme, loghi, watermark, filtri HDR o iper-saturazione, pelle cerosa/plastica, simmetria frontale rigida da fototessera, mani in primo piano.
