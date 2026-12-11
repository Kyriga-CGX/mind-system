# Ledger: Panda bot musicale TS6 (!play YouTube + !fm radio)

- Task 1 (accessi+rilievi): DONE. plink ripristinato in Temp/opencode, ssh-exec.ps1 esteso con -AsRoot. Rilievi: 58GB RAM, 60GB liberi, Cloud-GX01 UP, voce UDP 9987, filetransfer TCP 30033, panel 8180 libera.
- Task 2 (installazione): DONE. Panda 1.7.0 via installer ufficiale (--server 127.0.0.1:9987 --port 8180). service active, panel su 8180, yt-dlp+deno+ffmpeg ok.
- Task 3 (connessione+comandi): DONE parziale. Log: Connected to Cloud-GX TS 6 Server. Config: prefix !, search youtube-first, radio on, library 5GB. Da fare utente: cambio password admin panel, scelta canale (o !join), test !play/!fm.
- Metodo: after (infra, verifica via systemctl/journalctl/ss).

- Task 4 (secondo bot Pinguino, prefix $): DONE. Entrambi connected. Da verificare: playlist + skip.
- Emoji Pinguino ok, entrambi connected. Helper ssh-runfile.ps1 creato.
- Task 5 (auto-park): DONE. Mover via API Panda, timer attivo. Nessuna modifica a TS.
- 2026-12-01: VPS ok, TS6 morto per licenza beta13.1 scaduta. Update manuale a beta14, bot riconnessi, mover ok.
