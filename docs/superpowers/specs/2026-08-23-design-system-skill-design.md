# Progettazione skill `design-system` per OpenCode + DeepSeek V4

Data: 2026-08-23
Stato: DRAFT (in attesa di revisione utente)

## Obiettivo

Creare una skill locale `design-system` per OpenCode che elimini l'`AI slop` grafico nelle UI/UX, mantenendo il design system aggiornato nel tempo. La skill usa lo **standard DESIGN.md (Google)** come fondamento, applica i tokens tramite enforcement, e tiene il passo con lo stile grafico grazie a un catalogo di riferimento auto-aggiornante tramite il comando `/design-refresh`.

## Ambito

**Perseguito:** design-system UI/UX (creazione, enforcement tokens, anti-slop scan, catalogo reference auto-refresh). SKIP del thread B (agenti role-based per SDD con dispatch parallelo), che resta separato e non coperto da questa spec.

**NON incluso:** dipendenze Claude Code, Playwright MCP, squad di subagent paralleli, sitema `ui-review` con grading a 3 livelli (rimandato). La skill deve girare su OpenCode con il modello di sessione (DeepSeek V4) e nessun tool MCP esterno obbligatorio.

## Vincoli di stack

- OpenCode + DeepSeek V4 (primario) o Qwen. NON targettizzare Claude/Codex/Cursor/Gemini.
- Modello di sessione usato per tutti i prompt (nessuna selezione manuale di modello diverso).
- Nessuna dipendenza da MCP esterni obbligatori per il funzionamento core.
- La skill vive in `C:\Users\Kyrig\.agents\skills\design-system\` (globale, disponibile in qualunque progetto).

## Architettura: 3 strati

1. **Strumento** — skill `design-system` (nuova): crea, applica e valida il `DESIGN.md`; esegue enforcement dei tokens e anti-slop scan.
2. **Direzione** — skill `frontend-design` esistente: invocata come processo per definire *personalità*, *signature element*, *restraint* prima di scrivere codice. Sorgente della direzione estetica; la skill design-system è lo strumento che la materializza in tokens concreti.
3. **Stato** — `DESIGN.md` in root del progetto (frontmatter YAML + prosa rationale + aesthetic direction) + catalogo reference (file JSON/MD generato, fuori dal repo del progetto) + tokens applicati nel codice.

### Relazione con skill esistenti

- `frontend-design` (già esistente, 55 righe, ben scritta): resta intatta. È il processo di *direzione*.
- `design-md` (esistente, STUB vuoto): questa spec chiarisce il suo ruolo ma NON la sostituisce automaticamente. La skill design-system è un componente distinto; lo stub design-md va rimosso/sostituito in un follow-up decisionale (fuori scope qui). Nella spec si segnala la decisione.

## Componenti della skill `design-system`

Direttorio: `C:\Users\Kyrig\.agents\skills\design-system\`

| File | Ruolo |
|------|-------|
| `SKILL.md` | Instruction di sistema: frontmatter (name, description, license, triggers), flusso step-by-step, come invocare frontend-design, riferimenti ai sub-file. |
| `create.md` | Pipeline creazione DESIGN.md: (a) survey 5-6 domande su aesthetic/color/typography/spacing/shapes; (b) codebase scan da Tailwind/CSS/theme files se esistono; (c) scrittura `DESIGN.md`; (d) validazione con CLI. |
| `enforce.md` | Enforcement tokens: sostituzione hex→`var(--color-*)`, spacing pixel→tokens semantici, verifica contrasto WCAG 4.5:1 / 3:1. |
| `anti-slop.md` | Gate anti-slop: 9 check binari sui pattern AI-tells (es. gradient viola di default, Inter come display face, icone emoji generiche, SVG umani disegnati a mano, metri inventati). |
| `scripts/reference-sync` | Script per `/design-refresh`: scarica da fonti live e rigenera il catalogo JSON/MD. |
| `scripts/validate` | Invoca CLI `@google/design.md`, esige zero errori prima del save. |

### Flusso di vita del DESIGN.md

1. **Creare** — survey + codebase scan → `DESIGN.md` (YAML colors/typography/rounded/spacing + rationale prosa + aesthetic direction).
2. **Applicare** — durante lavoro su UI: enforcement tokens automatico + gate anti-slop (correzioni applicate in automatico, non solo suggerite).
3. **Aggiornare** — `/design-refresh` rigenera il catalogo di brand reali.
4. **Fonte di verità** — ogni nuova UI legge il `DESIGN.md` del progetto, non reinventa.

## Catalogo reference (auto-refresh)

- Comando `/design-refresh` scarica da fonti live (awesome-design-md + link reali) e rigenera il catalogo.
- Organizza `~80 brand reali` per categoria: AI/LLM (claude, cohere, mistral, ollama, x.ai...), dev tools (vercel, cursor, supabase, mongodb, hashicorp, sentry, posthog, sanity, resend, mintlify, opencode.ai, volta, ibm, clickhouse, framer, webflow, expo...), SaaS (linear.app, notion, figma, miro, airtable, cal, intercom, raycast, superhuman, zapier, lovable, shopify, slack...), consumer/lifestyle (apple, airbnb, spotify, pinterest, uber, nike, starbucks, theverge, wired, meta, playstation, nintendo...), fintech/commerce (stripe, coinbase, mastercard, revolut, wise, binance, kraken...), auto/luxury (tesla, bmw, ferrari, lamborghini, bugatti, renault, spacex...), enterprise (nvidia, vodafone, clay, hp, dell...).
- Output: file JSON + MD con color/typography/spacing/component patterns + direzione OKLch.
- **Ruolo:** il catalogo è un *repertorio di esempi* da cui partire, NON un set di modelli da copiare. La direzione estetica resta a `frontend-design`.

### Direzioni OKLch (riferimento per la palette)

Editorial Restraint (Stripe/Apple/Monocle), Modern Minimal (Linear/Vercel/Notion), Warm Soft (Notion warm/Cohere/Lovable/Cal), Tech Utility (Datadog/Sentry/ClickHouse), Brutalist Experimental (x.ai/Are.na/Wired).

## Dipendenze

- `@google/design.md` (CLI npm) per validate/export tokens — opzionale ma raccomandato; se assente, si usa validazione interna (contrasto WCAG + patter).
- Nessuna dipendenza Claude/Playwright MCP.
- `opencode.jsonc`: aggiungere permission `skill design-system apply allow` per abilitare l'enforcement automatico sull'agent build.

## Test / Verifica

- Validazione output DESIGN.md con CLI (deve passare senza errori) o check interno.
- Unit test su `scripts/reference-sync` (parsing catalogo, gestione errori download) e su check contrasto.
- Smoke test end-to-end: creare un design da zero, verificare che enforcement produca tokens corretti e che il gate anti-slop segnali/blocchi i 9 pattern.

## Questioni aperte (da chiudere in implementazione)

1. **design-md stub**: rimuovere/sostituire lo stub esistente? (per ora segnalato, non risolto qui).
2. **Cache/refresh**: come trattare i fallimenti di download (retry, fallback a catalogo cached).
3. **Firma catalogo**: granularità dei `reference-sync` (per-dir vs aggiornamento incrementale).

## Criteri di completamento

- La skill `design-system` crea, applica e valida `DESIGN.md` in un progetto campione.
- `enforce.md` sostituisce hex/spacing hardcoded con tokens semantici e rispetta WCAG.
- `anti-slop.md` segnala/blocca i 9 pattern AI-tells.
- `/design-refresh` rigenera il catalogo reference da fonti live.
- Nessuna dipendenza da MCP obbligatori; esegue correttamente su OpenCode + DeepSeek V4.
