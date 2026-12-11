# Diagnosi LLM locale — CloudGX-30B-A3B vs Qwen4-35B-A3B

Data: 2026-12-06. Macchina: AMD Radeon RX 7900 XT 20 GB, RAM 31,1 GB, Windows.
Runtime usato per le misure: llama.cpp build **b12631** (`F:\OpenCode Project\Project-DualCode\.tools\llama`, backend Vulkan), cioè il binario già presente sul sistema.

## Metodo

- `llama-bench` sulla profondità crescente (il tg è misurato alla fine del prompt, quindi a quella profondità).
- `llama-server` con `-c 131072 -np 1 -fa on -ctk q8_0 -ctv q8_0 --cache-reuse 256`.
- Sonda HTTP `scripts/llm-prefill-probe.mjs` per leggere `cache_n` e `prompt_ms` dalle risposte di `/completion`.
- VRAM letta con `Get-Counter '\GPU Adapter Memory(*)\Dedicated Usage'`. Nota: `Win32_VideoController.AdapterRAM` dichiara 4 GB per un overflow a 32 bit; la scheda è da 20 GB.

## Modello: CloudGX-Coder-30B-A3B-v4-Q4_K_M

Pesi 17,28 GB su disco. Con il desktop che occupa 2,62 GB, la VRAM libera è **17,4 GB**: il modello non ci sta con la cache del contesto.

### Decodifica e prefill per profondità

| Contesto | prefill (tok/s) | decode (tok/s) | VRAM |
|---:|---:|---:|---|
| 512 | 807 | 64,3 | ~17,6 GB |
| 32.768 | 557 | 67,1 | ~19,2 GB |
| 65.536 | 285 | **116,4** | ~20,5 GB (in parte GTT) |
| 131.072 | ~200 (stimato) | **5,0** | 19,68 GB, satura + spill |
| 98.304 | non completato in 15 min | — | oltre il limite |

Il decode a 65k è **più alto** che a 512 perché le prime due misure partono a GPU fredda, a clock bassi; il prefill lungo porta la scheda a regime. A regime il 30B-A3B fa ~116 tok/s, coerente con i ~130 tok/s misurati a mano.

Il crollo a 131k non è del modello: è lo **spill** in memoria di sistema. KV q8_0 ≈ 50 KB/token, quindi 131k ≈ 6,5 GB che si sommano a 17,28 GB di pesi.

### Cache di prompt (llama-server, 131k configurati, prompt da ~51,5k token)

| Scenario | prompt_n | cache_n | prompt_ms | tok/s prefill | wall |
|---|---:|---:|---:|---:|---:|
| Freddo | 51.523 | 0 | 137.994 | 373 | 150,8 s |
| Identico | 1 | 51.522 | 204 | — | 13,0 s |
| Esteso in coda | 671 | 51.524 | 3.234 | 208 | 15,9 s |
| Testa cambiata | 51.540 | 0 | 116.000 | 444 | 127,9 s |

Conclusione: la cache funziona. Un prefisso stabile costa **0,2 s** per turno; un prefisso che cambia in testa costa **~2 minuti** ogni volta, a 51k token.

## Il setup realmente in uso

`Project-DualCode/.mind/artefatti/b2-prompt-v2/prima.md`:

> worker: llama-server b11721, 9b, -c 131072 --parallel 1, 8030

VRAM registrata: 8,02 GB. I 130k di contesto e i ~130 tok/s sono del **Qwen3.8-9B-heretic** (5,5 GB), non del 30B. Per il 9B quei numeri sono coerenti: 8 GB di VRAM lasciano spazio a tutta la KV.

## Cosa non regge, e perché

1. Il 30B a 131k di contesto non è sostenibile su 20 GB di VRAM: 5 tok/s, e prefill nell'ordine delle centinaia di secondi.
2. Il ROCm Windows (`llama-b13026-bin-win-rocm-10.0-x64`) **non rileva** la scheda su questa macchina: fallback CPU a 19,5 tok/s. Il percorso utile è Vulkan.
3. Qwen4-35B-A3B Q4_K_M sono ~32,8 GB di pesi: con 31,1 GB di RAM non ci sta. Gli unici quant utilizzabili sono IQ3 e sotto, e a 130k di contesto serve Q2.

## Regola operativa

- Contesto ≤ 64k: CloudGX a ~116 tok/s, KV dentro la VRAM.
- Contesto > 64k: o si riduce il quant, o si accetta lo spill, o si cambia modello.
- Harness: il prefisso del prompt deve restare identico. Se cambia, ogni turno ripaga il prefill.
