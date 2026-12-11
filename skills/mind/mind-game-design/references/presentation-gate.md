# Presentation gate — la scena reale deve raggiungere il target

Una build verde dimostra che il gioco funziona. Non dimostra che sia finito, leggibile o bello. Il presentation gate trasforma la direzione approvata in una scena giocabile di qualità finale e obbliga tre persone/ruoli a leggere le prove.

Questa è l'unica fonte di verità per il gate visivo/audio dei giochi. Pipeline e agenti la richiamano senza riformularla.

## Quando scatta

- Sempre allo **Stage 6A**, prima della vertical slice completa.
- Di nuovo dopo G6A se un diff tocca scene, camera, luci, materiali, texture, modelli, animazioni, VFX, font, UI, audio o post-processing nel percorso critico.
- Il trigger è il diff dei file, non la sensazione dell'agente. Se non puoi produrre una prova aggiornata, lo stato è `BLOCKED`.

Il greybox dello Stage 2 non richiede questo gate. Non è consentito usare il greybox come presentazione finale.

## Input obbligatori

1. Keyframe approvato a G4 e `04-direzione.md`.
2. `ASSETS.md` completo per tutto ciò che appare o si sente.
3. `05-uiux.md` e UI implementata nel percorso di prova.
4. Build/scena avviabile senza editor, hash e versione del motore.
5. Camera, aspect ratio, risoluzione e hardware target dichiarati.

Se il target non è raggiungibile con il budget disponibile, torna a G4 e fai approvare un nuovo target. Non abbassare il target in silenzio dopo aver visto il risultato.

## Prova da costruire

Una sola **beauty corner** giocabile di 30-60 secondi: stesso verbo, stessa camera e stesso aspect ratio del gioco. Contiene un asset eroe, l'ambiente immediato, un'interazione, animazioni/VFX, HUD e audio nel loro stato di produzione.

Non è una scena cinematic, un render Blender, una concept image o un mockup separato. Il giocatore deve poter ripetere il verbo dentro la scena.

## File di evidenza

Cartella: `.mind/games/<slug>/visual/06-production/`.

| File | Contenuto obbligatorio |
|---|---|
| `target.png` | Keyframe approvato, senza ritocchi successivi |
| `ingame-16x9.png` | Frame reale alla camera di gioco, senza gizmos |
| `ingame-21x9.png` | Stessa scena, composizione e UI a 21:9 |
| `ingame-4x3.png` | Stessa scena, composizione e UI a 4:3 |
| `grayscale.png` | Frame 16:9 in scala di grigi per la gerarchia dei valori |
| `gameplay.mp4` | 30-60 s con input, risposta, animazioni, VFX e audio sincronizzati |
| `visual.md` | Autolettura dell'implementer: requisito → file → atteso → visto → esito |
| `review.md` | Revisione indipendente del `playtest-critic`, in contesto fresco |
| `evidence.json` | 12 criteri, evidenza per riga e tre review leggibili dal gate checker |

`06-production.md` collega questi file, registra build/hash, i tre esiti e la decisione dell'orchestratore. I file mancanti non si sostituiscono con descrizioni testuali.

Schema minimo di `evidence.json`:

```json
{
  "schema": 1,
  "reviews": { "implementer": "pass", "independent": "pass", "orchestrator": "pass" },
  "criteria": [
    { "id": 1, "status": "pass", "evidence": "ingame-16x9.png" }
  ]
}
```

`criteria` contiene esattamente gli ID 1-12. Uno stato `na` richiede `brief_exclusion` non vuota e già approvata; `fail` o una review diversa da `pass` bloccano. Verifica meccanica: `node tools/game-gate-check.mjs --production .mind/games/<slug>`. Il checker valida file e dichiarazioni, non sostituisce le tre letture.

Se il brief esclude esplicitamente un aspect ratio o l'audio, l'esclusione deve essere già presente a G0/G4. Un'aggiunta retroattiva per aggirare il gate non è valida.

## Rubrica binaria

Ogni riga richiede `PASS` o `FAIL` con riferimento a file e, per la clip, timestamp. `N/A` è ammesso solo se il brief lo escludeva prima della produzione.

| # | Criterio | PASS soltanto se |
|---|---|---|
| 1 | Camera e composizione | Inquadratura, FOV, scala e punto focale realizzano il target nella camera effettiva di gioco |
| 2 | Gerarchia dei valori | In `grayscale.png` giocatore, minaccia e obiettivo si distinguono senza affidarsi al colore |
| 3 | Palette a ruoli | Sfondo, terreno, giocatore, minaccia, ricompensa e UI rispettano i ruoli approvati |
| 4 | Silhouette e scala | Le forme si leggono alla dimensione reale e durante il movimento; niente proporzioni incoerenti |
| 5 | Luce e materia | Luci, materiali e post-processing producono il linguaggio del target, non quello di default del motore |
| 6 | Famiglia degli asset | Densità, proporzioni, pivot, texel density, filtri e stile sono coerenti fra tutti gli elementi visibili |
| 7 | Ambiente finito | La scena non contiene primitive, texture di debug, vuoti accidentali o ripetizioni non registiche |
| 8 | Animazione e VFX | Ogni effetto ha una causa, rinforza l'evento e non copre tell, hitbox o informazioni necessarie |
| 9 | UI integrata | Font, icone, focus e controlli appartengono allo stesso sistema; zero skin/font di default |
| 10 | Audio di produzione | SFX, ambiente, musica e UI previsti dal brief sono presenti, sincronizzati, senza clipping o file temporanei |
| 11 | Qualità d'import | Nessun seam, z-fighting, alone, alpha sbagliata, normal map errata, pixel filtering o compressione distruttiva visibile |
| 12 | Leggibilità in gioco | La scena resta comprensibile in movimento e ai tre aspect ratio; nessuna informazione critica è tagliata |

Il confronto non è una somiglianza pixel-perfect. Deve essere equivalente l'esperienza visiva: composizione, gerarchia, materia, densità e leggibilità. Un frame più "carino" ma diverso dal target è comunque un FAIL finché il nuovo target non viene approvato a G4.

## Tre letture, nessuna auto-approvazione

1. **Implementer** (`feel-engineer` + `game-art-director`): produce la beauty corner, legge personalmente tutte le immagini e la clip, compila `visual.md` e corregge i FAIL prima della review.
2. **Revisore indipendente** (`playtest-critic` in una sessione fresca): riceve solo brief, target, rubrica e path delle prove. Legge target e risultato, compila `review.md`, non modifica nulla. Il proprio gusto non è un criterio: deve citare la riga della rubrica e l'evidenza.
3. **Orchestratore**: apre personalmente target, tre frame, grayscale e clip. Non può accettare il report del revisore come sostituto delle immagini. Registra in `06-production.md` se concorda o dove diverge.

L'art director non approva da solo il proprio risultato. Il revisore non può trasformare un FAIL in una nota aperta.

## Bloccanti automatici

- Editor viewport con gizmos, camera diversa, angolo scelto solo per nascondere difetti.
- Crop che esclude placeholder o UI rotta.
- Keyframe rigenerato dopo il risultato per renderlo più simile.
- Asset o audio con licenza ignota, file provvisori, primitivi o font di default.
- Report senza immagini lette, screenshot senza build/hash, clip senza audio quando previsto.
- Qualsiasi riga della rubrica `FAIL`, senza file o non verificata.
- Review scritta dallo stesso autore della scena.

## Esiti

- **PASS**: tutte le righe valide passano e le tre letture sono registrate. Si entra nello Stage 6B.
- **ITERATE**: una sola ipotesi di correzione, owner e nuova prova sullo stesso scenario. Massimo tre cicli, poi si torna a G4 o si taglia lo scope con decisione utente.
- **BLOCKED**: manca motore, tool, file, licenza, revisore o qualsiasi evidenza obbligatoria. G6A non passa; contenuto, release e `KEEP` restano vietati.

`BLOCKED` non è `ITERATE`, non è `DONE_WITH_CONCERNS` e non può diventare `KEEP` grazie a test tecnici verdi.
