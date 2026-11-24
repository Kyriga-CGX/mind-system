# Stable Audio Open 1.0 — pattern SFX (vendored)

- Fonte: https://huggingface.co/stabilityai/stable-audio-open-1.0
- Licenza: Stability Community License (uso personale/ricerca;
   verificare i termini prima di distribuire il gioco)
- Commit riferimento: snapshot modello al 2026-11-24
   (pattern congelato, pesi NON in repo)
- Data vendoring: 2026-11-24

## Nota hardware (questa macchina)

CUDA assente su AMD RX 7900 XT: niente inferenza CUDA locale.
Opzioni: build CPU (lenta, solo take brevi), oppure take generato
altrove e importato. In ogni caso il file finale in repo è un WAV
verificato, non una chiamata al modello a runtime.

## Pattern recipe (obbligatorio per ogni SFX)

Ogni effetto si registra con:

- prompt testuale (es. "short arcade pickup blip, clean sine, 0.4s")
- seed (intero fissato, es. 1234)
- durata in secondi (max ~47 s del modello, noi: 0,3–2,0 s)
- sample rate / canali di export (44,1 kHz mono o stereo)

Esempio recipe:

```text
prompt: "soft wrong-answer buzz, game show, 0.5 seconds"
seed: 7
durata: 0.5
```

## Post-produzione e gate

1. Loudness: normalizzare a -16 LUFS integrato prima dell'import.
2. Audition umana obbligatoria: ascolto in cuffia + su speaker del
   portatile; scartare take con artefatti metallici o code rumorose.
3. Fallback: se il modello non gira qui, take equivalente da Space
   pubblico con provenienza registrata in ASSETS.md
   (nome Space, data, seed/prompt usati, licenza del take).
4. Niente URL vivo a runtime: il gioco legge solo WAV locali.

## SFX minimi dello slice

Raccolta, danno, vittoria — in parallelo ai 3 effetti Effekseer,
stessa semantica, stessi istanti di trigger.
