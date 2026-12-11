# Manutenzione C: / database OpenCode

Misura di partenza (2026-12-05): C: 243,1 GB, 177,6 usati, 65,4 liberi.

## Perche'

- `pagefile.sys` 30,4 GB + `hiberfil.sys` 12,4 GB + `swapfile.sys` 0,3 GB = 43,1 GB di file di sistema.
- `opencode.db` 10,4 GB + 0,5 GB di WAL, con ~6 GB di pagine libere interne (800 sessioni, 126k messaggi, 515k parti).
- `AppData` 32 GB, `Windows` 39 GB, `Program Files` + `(x86)` 29,7 GB.

## Ordine consigliato

1. **`01-vacuum-opencode.ps1`** — con OpenCode completamente chiuso (desktop, CLI e pty).
   - Copia il DB in `D:\backup-opencode\` (~11 GB su D:).
   - Esegue checkpoint del WAL + `VACUUM` + `integrity_check` con il bun a 64 bit.
   - Recupero atteso: ~6 GB su C:. Il backup si cancella solo dopo aver verificato che le sessioni si aprano.
2. **`02-free-c.ps1`** — PowerShell **come amministratore**, risponde a 3 domande (default: no).
   - Pagefile fisso 16 GB: recupero ~14 GB al riavvio.
   - Ibernazione off: recupero ~12 GB subito (se non usi la sospensione su disco).
   - Temp > 7 giorni: ~0,5-1 GB.
3. Riavvio per applicare il pagefile.

## Rollback

- Pagefile: Pannello di controllo > Sistema > Avanzate > Prestazioni > Avanzate > Memoria virtuale > "Gestione automatica per tutte le unita", poi riavvio. (Valore registro originale misurato: `?:\pagefile.sys`.)
- Ibernazione: `powercfg /h on` da admin.
- DB: ripristinare il file da `D:\backup-opencode\`. A OpenCode chiuso.

## Note

- `C:` e `Z:` sono la stessa NVMe (Fanxiang S880 1 TB). Z: ha 395 GB liberi ma non e' contiguo a C: (in mezzo c'e' la partizione Recovery da 0,9 GB), quindi non si puo' estendere C: senza spostare la recovery con un tool di partizione.
- L'HDD `E:` (ST3500630AS) e' in `Predictive Failure`: non usarlo per backup.

## SMART E: (2026-12-05, letto con privilegi admin)

`Get-StorageReliabilityCounter` + `MSStorageDriver_FailurePredictData`:

| Attributo | Valore normalizzato | Worst | Raw |
|---|---|---|---|
| 5 Reallocated Sectors | **1** | **1** | **6.907 settori** |
| 187 Reported Uncorrectable | **1** | **1** | **567** |
| 10 Spin Retry | 92 | **1** | 0 (eventi passati) |
| 9 Power-On Hours | 27 | 27 | **64.203 h (~7,3 anni)** |
| 197 Pending Sectors | 100 | 100 | 0 |
| 198 Offline Uncorrectable | 100 | 100 | 0 |
| 199 UltraDMA CRC | 200 | 200 | 0 |
| 194 Temperature | 46 | 66 | 46 C |

Contatori Windows: `ReadErrorsCorrected 6875`, `ReadErrorsUncorrected 0`,
`StartStopCycleCount 19970`, `ReadLatencyMax 274.854 ms`, `FlushLatencyMax 10.509 ms`.
`PredictFailure: True` solo per ST3500630AS; i due SSD danno False.

Verdetto: pool di settori di riserva esaurito (attributo 5 a 1), errori
non correggibili registrati, retry di spin-up, 7,3 anni di servizio.
Sostituire; non scriverci piu' sopra.

Report completo: `Z:\backup-e\smart-e-report.txt`.
File critici salvati in `Z:\backup-e\critici\` (38 file, SHA-256 verificati,
manifest in `Z:\backup-e\critici\MANIFEST.csv`).
