# mind

**Orchestrazione per agenti di codice.** Decide la rotta, sceglie le skill, impone i gate di
qualità, e registra perché una cosa è "fatta bene" — invece di lasciarlo all'improvvisazione del
modello.

`v4.0.0` · licenza MIT · 61 skill · 19 pipeline · test 243/244

---

## Cos'è

`mind` è un livello di orchestrazione che sta sopra un agente di coding (in questo caso OpenCode).
Non genera contenuto: **instrada**. Prende una richiesta, ne riconosce l'intento, la manda alla
skill giusta, impone i gate prima di dichiarare "fatto", e lascia traccia su file di ogni decisione
— così la sessione successiva riparte dal fatto, non dalla memoria della chat.

Il repository contiene quattro cose:

1. **l'orchestratore** e il routing (come si sceglie la rotta);
2. **le skill** (i metodi di lavoro: 61, divise in dominio e pipeline);
3. **le pipeline** (i flussi multi-fase con stato su file e gate);
4. il **Game Skills Pack** (skill per lo sviluppo di videogiochi, integrato).

---

## L'idea

Un agente senza struttura è veloce sul primo passo e disastroso sul decimo. `mind` nasce da poche
scelte che un template non farebbe:

- **La rotta si dichiara prima di agire.** Ogni lavoro parte con `INTENT → STAGE → GATE`, e l'intento
  cambia la rotta, non il tono della risposta.
- **I gate sono contratti, non buone intenzioni.** "Fatto" significa che un comando ha girato e
  l'output è citato. Se manca la prova, lo stato è `BLOCKED`, non "quasi finito".
- **La barra è scritta, e si falsifica.** Cosa rende buono un lavoro sta in `barra.md`: criteri
  verificabili più un registro dei rifiuti (date, assunzione smentita, cosa si è osservato). Un
  rifiuto d'approccio non si perde: diventa una riga che la sessione successiva legge.
- **Il vendoring è obbligatorio.** Nessuna skill dipende da un URL remoto che domani sparisce: il
  contenuto utile si copia in locale con licenza, commit e data.
- **L'anti-slop vale ovunque.** Nomi, documenti, micro-copy: niente "Kairos/Nova/Nexus", niente
  "Comprehensive Guide", niente "Ops! Qualcosa è andato storto".

Il risultato non è più codice: è **meno lavoro rifatto**, perché la decisione presa e il perché
restano scritti.

---

## Architettura

Quattro strati, ciascuno con una responsabilità sola.

```
┌───────────────────────────────────────────────────────────────┐
│ 1 · ROUTER        intento → rotta                              │
│   decision tree tipizzato (Zod), 10 intenti, filtro barra,     │
│   memoria delle rotte che hanno funzionato, fallback conservativo
├───────────────────────────────────────────────────────────────┤
│ 2 · COORDINATOR   esecuzione e stato                           │
│   dispatch subagent, state machine su file, blackboard degli    │
│   artefatti, budget (3 in parallelo, 10 iterazioni, stop a 3)   │
├───────────────────────────────────────────────────────────────┤
│ 3 · SKILLS        metodi di lavoro                             │
│   package con manifest (Zod), health check, model-fit locale,   │
│   vendoring obbligatorio                                        │
├───────────────────────────────────────────────────────────────┤
│ 4 · GATES + BARRA + METRICHE   qualità verificabile            │
│   gate come funzioni pure con evidenza JSON; barra come schema  │
│   YAML (globale + progetto); 8 metriche con soglie              │
└───────────────────────────────────────────────────────────────┘
```

Il plugin nativo (`opencode-plugin-mind-v4.ts`) aggancia il sistema a tre punti: inietta la barra e
la rotta nel prompt, controlla segreti e model-fit prima di ogni tool, e persiste lo stato a fine
sessione. Non è decorazione: è dove l'orchestrazione tocca davvero il runtime.

---

## Le skill

**61 skill**, in due famiglie più l'orchestratore.

### Orchestrazione e sistema

| Skill | Cosa fa |
|-------|---------|
| `using-mind` | entry point: dichiara la rotta e sceglie la skill |
| `mind-setup` | configurazione iniziale del progetto |
| `mind-recall` · `mind-forge` · `mind-scout` · `mind-eval` | contesto storico · nuove skill · novità esterne · valutazione |
| `mind-system-sync` · `ecosystem-health-check` | manutenzione e salute dell'ecosistema |
| `mind-runner` | esecuzione autonoma con coda su file |
| `mind-git` | versionamento (branch, commit, worktree, PR) |

### Dominio (41)

Raggruppate per mestiere:

| Area | Skill |
|------|-------|
| Progettare e costruire | `mind-brainstorming`, `mind-planning`, `mind-implementation`, `mind-refactor`, `mind-architecture`, `mind-api` |
| Design e marchio | `mind-design-explore`, `mind-mark`, `mind-image` (+ `frontend-design`, `design-system`, `motion`) |
| Diagnosi e verifica | `mind-debugging`, `mind-testing`, `mind-verification`, `mind-performance`, `mind-explore` |
| Sicurezza | `mind-security`, `mind-breach`, `mind-auth-gate` |
| Dati e documenti | `mind-data`, `mind-documents`, `mind-docs`, `mind-copy`, `mind-i18n` |
| Rilascio e infrastruttura | `mind-release`, `mind-devops`, `mind-incident`, `mind-migration`, `mind-decommission-pipeline` |
| Conoscenza | `mind-research`, `mind-consult`, `mind-stack-watch` |
| Artefatti senza sorgente | `mind-reverse` |
| Con/dispositivi | `mind-hardware` |

### Pipeline (19)

Flussi multi-fase con stato su file, gate e rollback. Si usano **solo** quando un task attraversa
almeno tre fasi con una consegna unica; altrimenti si usa la rotta singola del dominio.

| Pipeline | Quando |
|----------|--------|
| `mind-pipeline` | feature end-to-end (UI + BE + integrazione + sicurezza) |
| `mind-design-pipeline` | UI/identità visiva con due gate utente (direzione, mockup) |
| `mind-game-pipeline` | videogioco dal verbo alla build (vedi sotto) |
| `mind-release-pipeline` | chiusura versione: versioning → changelog → tag → publish |
| `mind-migration-pipeline` | cambio stack/framework/DB con rollback e cutover |
| `mind-onboarding-pipeline` | progetto nuovo o agente che entra in un repo |
| `mind-security-audit-pipeline` | audit di sicurezza completo |
| `mind-breach-pipeline` | assessment offensivo autorizzato (scope + gate) |
| `mind-performance-pipeline` | diagnosi e ottimizzazione con baseline → profilo → rimisura |
| `mind-research-pipeline` | ricerca tecnica con fonti verificate |
| `mind-reverse-pipeline` | reverse engineering multi-sessione di un artefatto |
| altri | `mobile`, `ml`, `data`, `infra`, `observability`, `incident`, `feature-rollout`, `decommission` |

---

## Il ciclo di una rotta

```
richiesta
   └─ INTENT   riconosciuto (costruire, fixare, design-ui, decidere, esplorare,
               rilasciare, scrivere, manutenere, security, onboarding)
      └─ STAGE  la sequenza della skill (es. brainstorming → planning → implementation)
         └─ GATE  mente-verification: comando eseguito + output citato
            └─ EVIDENZA  .mind/evidence/… oppure .mind/visual/…  →  DONE / BLOCKED
```

Un esempio reale: *"aggiungi il login OAuth"* → `costruire` → brainstorming (spec) → planning
(piano) → implementation (TDD, subagent su file disgiunti) → verification (test verdi citati). Se
il diff tocca il frontend, il gate visivo lascia uno screenshot in `.mind/visual/` letto, con la
tabella `atteso → visto`. Senza, il task non si chiude.

---

## Game Skills Pack

Skill per lo sviluppo di videogiochi, **integrato** nell'orchestrazione (non un repo a parte):
`.mind/skills/mind-game-skills/`. È pensato per essere **engine-agnostico** — non solo Godot, ma
Godot, Unity, Unreal, Ebitengine, web (Phaser/Pixi/three.js), Bevy, Roblox, Defold, LÖVE e altri —
e per coprire l'intera produzione: codice, **Blender** (terreni, personaggi, oggetti, armi), audio,
procedurale, UI/UX, test, build.

L'architettura è pronta per **79 skill su 12 engine**, organizzate in quattro gruppi:

| Gruppo | Contenuto |
|--------|-----------|
| **Engine** | skill per singolo engine (core, 2D, 3D, pipeline di build, tool MCP dell'editor) |
| **Discipline** | trasversali: fisica, AI, audio, networking, shader, UI/UX, VFX, procedurale, animazione |
| **Generi** | meccaniche per genere: platformer, RPG, shooter, roguelike, survival, card, rhythm, horror |
| **Workflow** | prototipo, game jam, shipping, CI/CD |

Lo stato attuale è onesto: **router + validatore + template + 6 skill di base** già presenti e
testati (`godot-core`, `godot-2d`, `godot-3d`, `unity-core`, `genre-platformer`,
`discipline-physics`); il catalogo completo è il lavoro successivo, con lo stesso contratto di
authoring (descrizione-trigger, `## Gotchas` sintomo→causa→fix, note di versione datate,
`python scripts/validate-skills.py`).

Il router sceglie al massimo due-tre skill per richiesta — engine + genere + disciplina — invece di
caricare tutto:

```bash
python scripts/validate-skills.py            # contratto di authoring
python scripts/run-trigger-evals.py          # il router carica le skill giuste?
```

---

## Regole di prodotto

Queste non sono opzioni, sono invarianti:

- **Pipeline solo se serve**: consegna unica **e** ≥ 3 stage **e** stato su file. Altrimenti rotta
  singola. La pipeline non è un vanto, è un costo che si paga solo se ripaga.
- **Un giudizio dichiara il metodo**: fonte (docs/schema/codice reale, non memoria), test eseguito
  con l'output, e cosa lo falsificherebbe.
- **Niente segreti in chat**: mai chiedere o ripetere token e chiavi; se compaiono, si consiglia la
  rotazione e si maschera il valore.
- **Vendoring prima di ogni adozione**: contenuto esterno copiato in locale con licenza e commit.
- **Budget espliciti**: max 3 subagent in parallelo (solo su file disgiunti), 10 iterazioni, stop a
  3 fallimenti consecutivi.

---

## Installazione

Requisiti: Node ≥ 18, npm ≥ 9, Git ≥ 2.30. Opzionali: Python (validator del Game Pack), Blender e
ComfyUI (solo per asset e modelli locali).

```bash
git clone https://github.com/Kyriga-CGX/mind-system.git
cd mind-system
npm install
npm test
```

Il plugin si registra da `package.json`:

```json
{
  "opencode": { "plugins": [".mind/plugin/opencode-plugin-mind-v4.ts"] }
}
```

I segreti (webhook, chiavi API) vivono **solo** in `.env`, che è git-ignorato. Il repository non
contiene credenziali: vedi `.gitignore`.

---

## Comandi

| Comando | Cosa fa |
|---------|---------|
| `npm test` | suite completa (`vitest run`) |
| `python .mind/skills/mind-game-skills/scripts/validate-skills.py` | contratto skill di gioco |
| `python .mind/skills/mind-game-skills/scripts/run-trigger-evals.py` | copertura del router di gioco |
| `node scripts/discord-announce.mjs --process-queue` | consuma la coda degli annunci |
| `node scripts/metrics-report.mjs --since 24h` | dashboard delle 8 metriche |
| `node scripts/migrate-v3-to-v4.mjs` | migrazione una-tantum V3 → V4 |
| `node scripts/vendor-skill.mjs <url> --skill <nome>` | vendorizza una skill esterna |

---

## Struttura del repository

```
.
├── .mind/
│   ├── plugin/                 plugin V2 (prompt, tool.before, idle)
│   ├── router/                 decision tree tipizzato
│   ├── coordinator/            dispatcher, state machine, blackboard, budget
│   ├── skills/                 package delle skill
│   │   ├── mind-game-skills/   Game Skills Pack (router, 6 base, validator)
│   │   ├── vendor/             motore di vendoring
│   │   └── ecosystem-health-check/
│   ├── gates/                  visual, contract, security, performance, regression
│   ├── barra/                  schema YAML, merge globale+progetto, validatore
│   └── metrics/                collector, reporter, definizioni
├── scripts/                    announce, metrics, vendor, migrazione
├── docs/architecture/          architettura V4
├── announces/                  note di versione
├── LICENSE · THIRD-PARTY-NOTICES.md · CHANGELOG.md · VERSION
└── package.json
```

Gli asset, i modelli, i binari e il materiale di reverse engineering **non** stanno nel repository:
`.gitignore` li tiene fuori.

---

## Stato

- Test: **243/244** (un test dello state-machine ha una logica contraddittoria scritta nel test
  stesso; il comportamento del codice è quello previsto).
- Validator del Game Pack: **OK**. Trigger eval: il router copre i casi base; il catalogo generi è in
  espansione.
- Architettura V4: stabile. Il Game Pack è in costruzione per contratto, non per accumulo.

---

## Licenza

Distribuito con licenza **MIT** — vedi [`LICENSE`](LICENSE).

## Crediti

Il Game Skills Pack è stato progettato seguendo il modello di authoring di due progetti open source
(ne riusa i pattern, non il testo): **awesome-gamedev-agent-skills** di Abhishek Barali
(Apache-2.0) e **antigravity-awesome-skills / mdskills** di sickn33 (MIT). I principi di authoring
seguono la guida Anthropic sulle Agent Skills. Le attribuzioni complete, con licenze e fonti
verificabili, sono in [`THIRD-PARTY-NOTICES.md`](THIRD-PARTY-NOTICES.md).
