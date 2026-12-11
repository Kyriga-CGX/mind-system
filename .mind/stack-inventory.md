# stack-inventory.md — inventario stack utente (mind-stack-watch)

Ultimo aggiornamento: 2026-10-08. Focus: **server `steam` (VM Ubuntu 22.04.5, 192.168.50.80)**.
Accesso: SSH `kyriga@192.168.50.80` (credenziali in `ts6/README.md`, helper askpass). PC locale solo esecutore.

## Server steam (rilevato via SSH il 08/10/2026)

| Voce | Versione rilevata | Note |
|---|---|---|
| Ubuntu | 22.04.5 LTS, kernel 5.15.0-170 (up 237 gg) | unattended-upgrades attivo |
| Docker | 29.1.3 | containerd attivo |
| n8n (`n8nio/n8n:latest`) | 2.28.4 (container `n8n_vintage_shop`, :5678) | image di 3 mesi fa |
| uptime-kuma (`louislam/uptime-kuma:1`) | image di 11 mesi fa | container `:3001` |
| assistente-famiglia-bot (image locale) | image di 2 mesi fa | `:9090` su loopback |
| nginx | 1.18.0 (Ubuntu) | :80/:443 |
| ntfy | 2.26.3 | push notifications |
| AMP (CubeCoders, `ampbase:debian`) | 8 istanze: AgentControlRoom01, Barabba01, Cloud-GX01, Dashboard01, Mannaggiaadio01, SQL01, Todayisagooddaytodie01, TS6Cloud-GX01 | ADS :8080, SFTP 2223-2232 |
| TeamSpeak 6 (istanza Cloud-GX01) | beta12.1 — **in funzione al 08/10/2026 (conferma utente; nota licenza README precedente superata)** | voce :30033 in LISTEN |
| PostgreSQL | porte 5432-5435 in ascolto (istanze multiple?) | da censire |
| nemvy | dashboard (:3000/:3002?) | da censire |
| node/npm/git/gh/rustc (PC locale) | 24.18 / 11.16 / 2.55 / 2.101 / 1.96.1 | solo tooling locale |
