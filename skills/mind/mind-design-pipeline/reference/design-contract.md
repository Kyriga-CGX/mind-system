# Contratto di design — reference, layout, gate visivo

Tre modelli da compilare prima e dopo un artefatto visivo. Un artefatto senza questi tre file e un mockup indovinato.

## 1. Teardown di reference (`00-reference-teardown.md`)

Per ogni reference (2-3, non dieci), compila:

| Campo | Cosa scrivere | Esempio |
|---|---|---|
| Fonte | URL, data, screenshot in `.mind/visual/` | ATLauncher packs tab, 2026-12-08 |
| Zone | le grandi aree e le proporzioni | rail sx 88 px · lista centrale fluida · rail dx 190 px |
| Griglia | colonne, gutter, max width | 1 colonna lista, gutter 0, max width 960 |
| Tipografia | display / testo / dati, scala, case, tracking | display condensed 700; testo 14/1.5; dati mono 12 uppercase .08em |
| Palette a ruoli | fondo, superficie, recesso, ink, accento, stati, con hex misurati | fondo #1E1E1E · superficie #252525 · accento #7AB55C |
| Materiale | piatto / vetro / lamiera / strati, profondita, texture | piatto con seam 1 px, nessuna ombra |
| Componenti | lista, card, slot, leva, timbro: anatomia | riga pack = thumb 260 + testo + 3 bottoni |
| Motion | cosa si muove, durata, easing | hover riga 120 ms ease-out; nessun load |
| Tre regole trasferibili | regole, non aspetti | (1) navigazione a parole, non a pillole (2) densita alta (3) un solo accento |

**Cosa NON copiare**: marchio, illustrazioni, contenuti, identita proprietaria. Si trasferisce la regola, non il pixel.

**Un riferimento si cita per decisione**: se la regola nomina un colore o un font, non e una regola. "Rail tipografico a destra" e una regola; "usa il verde di ATLauncher" no.

Se il riferimento e un URL e lo script di teardown e disponibile (`design-system/scripts/teardown/teardown.mjs`), usa la scheda numerica: scala tipografica, radius, spazi, easing, contrasto. L'occhio da solo non misura.

## 2. Contratto di layout (`01-layout-contract.md`)

Un elenco di elementi non e un layout. Prima di dispatchare, scrivi:

```
GRIGLIA: 4 colonne x 1 riga, gap 12, max-width 1440, padding 24
ZONE:
- header .rack-bar: riga, 56 px, brand a sx, sorgente al centro, azione a dx
- main .bench: griglia 4x1, ogni slot 1/4
- slot .slot: 3 righe (timbri / conteggio / leva), padding 16
ELEMENTO FIRMA: leva con binario e tacca (uno solo)
MOTION FIRMA: la leva scatta di 2 px quando i tre timbri combaciano (120 ms)
ORDINE DOM: header > nav > main(.bench > 4 .slot) > footer
STATI: default · hover · focus-visible · disabled · empty · error
TEST 25%: a 25% di zoom si contano 4 slot e 3 timbri per slot
```

Regole:
- **Zone e proporzioni prima dei componenti.** Se il layout non dice dove sta cosa, il modello sceglie una lista.
- **Un solo elemento firma e una sola motion firma.** Due firme sono rumore.
- **Gli stati si scrivono prima**, non si scoprono dopo.
- **La griglia e il contratto**: il locale puo cambiare CSS e contenuti, non la struttura.

## 3. Gate visivo (`10-quality.md`)

Dopo aver costruito, screenshots **letti** (non solo salvati) a:

- 1440 px, 768 px, 390 px;
- 25% di zoom (test dei 15 metri: la silhouette deve raccontare il prodotto);
- dark e light se il prodotto li prevede.

Checklist binaria:

| # | Check | PASS se |
|---|---|---|
| V1 | Griglia | il conteggio delle zone coincide con il contratto |
| V2 | Gerarchia | un solo CTA primario; i secondari non competono |
| V3 | Firma | l'elemento firma si vede a 25% e non e un bottone generico |
| V4 | Materiale | la superficie ha un ruolo (piatto dichiarato, vetro, lamiera), non e "grigio di default" |
| V5 | Tipografia | display e dati distinti; nessun font di sistema se il brief ne chiede uno |
| V6 | Contrasto | testo 4.5:1, UI 3:1, misurato non stimato |
| V7 | Controlli | nessun `<select>`, scrollbar, checkbox al default del browser (o NATIVA PER SCELTA con motivo) |
| V8 | Stati | disabled, empty, error, focus visibili e coerenti |
| V9 | Motion | `prefers-reduced-motion` rispettato; una sola coreografia di load |
| V10 | Anti-slop | nessuna card a raggio grande + neon + gradiente arcobaleno senza motivo |

Un FAIL non giustificato blocca la consegna. "Funziona" non e un criterio; "a 15 metri si riconosce" si.

## Il caso misurato (8 dicembre 2026)

Brief ricco, 5 schermate, palette e DOM elencati. Risultato: 4 righe impilate, 3 chip, bottoni neri a tutta larghezza. I test meccanici passavano (`5`, `4`, `0`), il gate visivo no: mancavano la griglia, i tre timbri con stato, i conteggi, la leva. Causa: **nessun contratto di layout**. Il modello ha riempito il vuoto con il pattern che conosceva.
