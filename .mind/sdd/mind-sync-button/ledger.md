# Ledger — plugin `mind-sync-status`

Piano: `docs/specs/2026-11-25-mind-sync-button-design.md` (Domande)
Spec commit: Domande `484ddb1` · Mockup: `.mind/visual/mind-sync-button/mockup.html`
Repo di lavoro: `F:\OpenCode Project\mind-system` (checkout principale, niente worktree)
Modalità: parallelo (3 subagent, file disgiunti)

| Task | Subagent | File | Stato | Report |
|---|---|---|---|---|
| T1 server RPC + test | ⚗️ Edward Elric | `gui/mind-sync-status/{package.json,src/rpc.ts,src/status.ts,src/index.ts}`, `tests/sync-status.test.mjs` | DONE (commit `d7bd09b`) | test verde 1/1 · zero fetch senza remote |
| T2 wiring sync+config | 🌀 Lan Fan | `sync.ps1`, `config/opencode.jsonc`, `README.md` | DONE (commit `bbf489d`) | sync.test.ps1 33 OK · docs-coherence OK |
| T3 GUI TitlebarItem+dialog+toast | 💪 Alex Louis Armstrong | `gui/mind-sync-status/{src/gui.tsx,vite.config.ts,dist/}` | DONE_WITH_CONCERNS (`ba00629`+`e2d2c49`) | tsc 0 · vite 6.97kB · harness 15/15 · mancano screenshot Desktop reale |
| T5a sync() reale + test | 🛡️ Alphonse Elric | `gui/mind-sync-status/src/status.ts`, `tests/sync-status.test.mjs` | DONE (commit `05bef11`) | suite 26/26 · pull --ff-only · errori come {error} |
| T5b prove Desktop reali | utente+orchestratore | Desktop (pill, dialog, toast) | installed, in attesa occhi utente | plugin distribuito · voce config globale aggiunta e validata |

Vincoli globali: zero rete nel check locale · mai sync senza conferma ·
`.new` mai adottati da soli · `opencode.jsonc` solo riconciliazione manuale ·
ambiente PowerShell (niente `&&`, usare `;`).
