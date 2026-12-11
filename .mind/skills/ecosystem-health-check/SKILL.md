---
name: ecosystem-health-check
description: Verifica la salute dell'ecosistema opencode (integrità skill installate, configurazione Context7 MCP, freschezza del backup) e guida gli aggiornamenti automatici. Da eseguire all'init di ogni nuovo progetto.
---
# ecosystem-health-check — Preflight dell'Ecosistema

Questa skill è il **preflight obbligatorio** per `mind-system-sync` e per l'init di nuovi progetti. Controlla che l'ecosistema sia sano prima di qualsiasi operazione.

## Leggi di ferro

1. **SEMPRE PRIMA DI SYNC**: `mind-system-sync` deve invocare questa skill come FASE 1 (preflight).
2. **SEMPRE ALL'INIT PROGETTO**: Al primo lavoro su un progetto nuovo, eseguire questa skill prima di iniziare.
3. **ZERO TOLLERANZA**: Se un check critico fallisce, bloccare l'operazione e richiedere fix.
4. **REPORT STRUTTURATO**: Output sempre come oggetto strutturato, non solo log.

## Quando si attiva

| Trigger | Azione |
|---------|--------|
| "init progetto" / primo lavoro su progetto nuovo | Esegui health check completo |
| `mind-system-sync` FASE 1 (preflight) | Esegui check pre-sync |
| "verifica salute ecosistema" / "ecosystem health" | Esegui check completo |

## Check eseguiti

| Check | Criticità | Descrizione |
|-------|-----------|-------------|
| Plugin V2 load | CRITICO | Il plugin `mind-v4` si carica senza errori |
| Context7 MCP | CRITICO | Context7 configurato e raggiungibile |
| Skill manifests | CRITICO | Tutte le skill hanno `manifest.json` valido |
| Backup esistente | CRITICO | Backup locale recente (`backup-local.ps1`) |
| Divergenze post-sync | ALTO | Dopo sync, divergenze = 0 |
| Skill health | MEDIO | `health-check.mjs` di ogni skill passa |
| Barra files | MEDIO | `barra.md` globale e progetto esistono e validi |
| Routing consistency | MEDIO | `routing.md` coerente con skill installate |

## Output

```typescript
interface HealthReport {
  plugin: { ok: boolean; version: string; error?: string };
  context7: { ok: boolean; reachable: boolean; error?: string };
  skills: { ok: boolean; total: number; withManifest: number; healthy: number; errors: string[] };
  backup: { ok: boolean; path: string; ageHours: number; error?: string };
  divergences: { ok: boolean; count: number; details: string[] };
  barra: { ok: boolean; global: boolean; project: boolean; valid: boolean };
  overall: "PASS" | "WARN" | "FAIL";
}
```

## Steps

1. **Plugin Check**: Tenta caricare plugin `mind-v4`, verifica versione.
2. **Context7 Check**: Tenta query Context7 (es. `resolve-library-id` per "react").
3. **Skills Scan**: Scansiona `.mind/skills/*/manifest.json`, valida con Zod.
4. **Backup Check**: Verifica esistenza e età backup da `backup-local.ps1`.
5. **Divergenze**: Se post-sync, confronta stato atteso vs reale.
6. **Barra**: Legge e valida `barra.yaml` globale e progetto.
7. **Report**: Restituisce `HealthReport` strutturato.

## Done Criteria

- Tutti i check CRITICI = PASS
- Nessuna divergenza post-sync
- Report JSON valido