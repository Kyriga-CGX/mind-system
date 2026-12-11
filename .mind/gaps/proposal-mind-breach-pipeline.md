# Proposta: mind-breach-pipeline (2026-10-09)

## Evidenza (FASE 1)
- `mind-breach` esiste nel repo ma è skill singola: niente stage, niente stato su file, niente run multi-sessione.
- `mind-breach` non è sincronizzata in locale (verificato: path locale assente).
- Nessun adapter HackerOne: niente import scope policy, niente severity mapping, niente report pronto all'invio.
- Richiesta esplicita utente (bug hunting pesante su programmi HackerOne).

## Classifica (FASE 2): Copertura
Non esiste pipeline a stage per assessment offensivi né adapter HackerOne.

## Proposta (FASE 3)
- **Nome**: `mind-breach-pipeline` (Tipo: pipeline).
- **Problema**: assessment pesanti (recon→catene→report→retest) oggi non hanno stato, ripresa né formato bounty-ready.
- **Copre**: 7 stage (scope→recon→SAST→probe→catene→report→retest) con artefatti in `.mind/breach/<target>/`;
  adapter bounty generico (scope in/out dalla policy del programma — HackerOne, Bugcrowd, Intigriti, YesWeHack —, severity con CVSS, report steps-to-reproduce+impact pronto all'invio);
  matrice auth endpoint×ruolo; scope enforcement automatico per probe; KB pattern via mind-memory.
- **NON copre**: esecuzione offensiva (resta a `mind-breach`, motore della pipeline);
  difesa/hardening (→ `mind-security`); audit formale (→ `mind-security-audit-pipeline`);
  risposta a incidenti (→ `mind-incident`). Niente duplicazione.
- **Costo**: ~110 righe SKILL.md; +1 riga routing (sicurezza/breach); +1 riga catalogo README.
- **Leggi di ferro ereditate**: gate auth sempre, solo target autorizzati, mai payload distruttivi,
  scope enforcement prima di ogni probe, nessun report senza PoC.
