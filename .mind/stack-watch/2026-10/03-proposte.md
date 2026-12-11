# 03-proposte.md — run 2026-10

## P1 — node 24.18.0 → 24.21.0 LTS
- Integrazione: update patch sulla stessa linea LTS Krypton (sicurezza + fix, 08/09/2026).
- Costo: ~10 min, reinstallazione binari. Rischio: basso (stessa major, LTS).
- NON adottare se: dipendenze native compilate contro 24.18 senza rebuild testato → allora resta e pianifica rebuild.
- Alternativa scartata: node 26.x (Current, non LTS) → solo quando diventa LTS.

## P2 — npm 11.16.0 → 11.19.x (`npm i -g npm@11`)
- Integrazione: update globale npm, allineato a quanto shippa node 26.7+ (21/09/2026).
- Costo: ~2 min. Rischio: basso.
- NON adottare se: progetti con lockfile generati da 11.16 e CI pinnata → aggiorna CI insieme.

## P3 — git 2.55.0 → 2.56.0
- Integrazione: update git Windows (release 28/09/2026, 104 contributori).
- Costo: ~5 min (installer). Rischio: basso.
- NON adottare se: hook/script che parsano output git fragile → verifica `git --version` + smoke test hook dopo update.

## P4 — opencode: verifica versione installata vs v1.18.34 (30/09/2026)
- Integrazione: apri changelog in app / download pagina ufficiale; aggiorna se indietro (fix MCP browser, redazione credenziali in debug output, timeout provider 5 min).
- Costo: verifica ~2 min, update ~10 min. Rischio: basso.
- NON adottare se: versione già ≥ 1.18.34.
