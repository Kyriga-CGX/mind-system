# Prototype fast — una domanda, una scena, una decisione

Per un'ipotesi usa-e-getta non serve la pipeline completa. Serve rispondere a una domanda falsificabile con la scena più piccola possibile. Questo percorso vive in `mind-game-design`, non è una vertical slice e non produce contenuto finale.

## Brief di cinque righe

```markdown
QUESTION: <cosa vogliamo scoprire>
INPUT: <gesto e verbo da provare>
KEEP IF: <comportamento/metrica osservabile, deciso prima>
KILL IF: <risultato che chiude l'ipotesi>
TIMEBOX: <durata scelta; default 2 ore>
```

Aggiungi una sola ipotesi di tuning alla volta. I 3-5 parametri che cambiano stanno in un piccolo file dati con valore/unità, mai numeri magici nel codice: prototipo veloce non significa tuning nascosto.

## Containment

- Una scena grigia, primitive, un bersaglio/ostacolo, nessun asset o audio di produzione.
- Solo il verbo della domanda; niente menu, save, meta-progressione, account o contenuto extra.
- Debug HUD minimo con i valori che rispondono alla domanda; non costruire un framework.
- Registra clip 30-60 s, misura input→risposta e conserva i log necessari.
- Il cold-run AI può verificare la meccanica, ma non sostituisce persone esterne quando `KEEP IF` richiede comportamento umano.

## Esito

| Esito | Quando | Cosa resta |
|---|---|---|
| KEEP | Il criterio prefissato è raggiunto | Clip, dati, risultato; la scena entra in F2/G2 o viene ricostruita pulita |
| RETUNE | Una variabile ha un effetto promettente ma il criterio non è raggiunto | Una sola nuova ipotesi entro il timebox |
| KILL | `KILL IF` è raggiunto, il tempo è finito o la terza prova fallisce | Postmortem breve e parametri provati; niente contenuto di produzione |

Se manca la build, la clip o la misura richiesta, il risultato è `BLOCKED`, non KEEP.

Una vertical slice per publisher, con menu, arte finale o contenuto, segue `mind-game-pipeline`: chiamarla prototype-fast per saltare i gate è vietato.
