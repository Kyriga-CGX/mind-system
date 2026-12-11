# 02-filtrati.md — run 2026-10

Tenuti (aggancio esplicito a voce di inventario):

| # | Candidato | Voce stack |
|---|---|---|
| 1 | node v24.21.0 LTS | node 24.18.0 |
| 2 | npm v11.19.0 | npm 11.16.0 |
| 3 | Git 2.56.0 | git 2.55.0 |
| 4 | opencode v1.18.34 (verifica versione installata) | opencode |

Scarti motivati:

| Candidato | Motivo scarto |
|---|---|
| gh | installato (2.101.0) più recente di ogni fonte trovata: nessun aggiornamento |
| rustc | nessuna fonte recente: niente proposta senza evidenza (legge 3) |
| PowerShell 5.1 | componente Windows, nessun segnale di update |
| context7-mcp | nessun dato versione: niente proposta senza evidenza |
| node v26.x | linea Current, non LTS: esclusa per policy LTS |
