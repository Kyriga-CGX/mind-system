# 02 — Specifica tecnica

- **Modello**: `qwen-image-2.1-UC-Q4_K_M.gguf` + `qwen3vl_8b_heretic-Q4_K_M.gguf` (`type: qwen_image`) + `qwen_image_2.1_vae_bf16.safetensors`
- **Sampler**: `euler` / `simple`, `steps: 32`, `cfg: 2.5`, `ModelSamplingAuraFlow shift: 3.1`, `832x1024`
- **Candidati**: 2 seed (`104729`, `289411`) con stessa specifica per confronto affiancato.

## Scheda 6 righe

- `soggetto`: donna italiana sui trent'anni, capelli castano scuro mossi raccolti morbidamente dietro con qualche ciocca libera sul collo, lentiggini leggere su zigomi e naso, maglione spesso in lana grezza color crema.
- `inquadratura`: mezzo busto (spalle e testa, niente mani nel frame), busto leggermente ruotato di 3/4, sguardo calmo e diretto verso la camera.
- `ottica`: 85mm f/2.0, messa a fuoco nitida sugli occhi, caduta naturale verso lo sfondo.
- `luce`: luce naturale morbida da finestra laterale a sinistra, lato destro del viso in leggera penombra naturale, nessun flash o luce da studio artificiale.
- `materia`: grana fotografica sottile, pelle naturale con pori visibili non ritoccata, fibre della lana, muro intonacato grigio-caldo opaco sullo sfondo.
- `composizione`: soggetto sul terzo destro che guarda leggermente verso sinistra, aria sopra la testa.
- `NON`: text, watermark, signature, logo, plastic skin, HDR, oversaturated, harsh studio rim light, hands in frame, deformed eyes, jewelry, symmetrical passport pose.
