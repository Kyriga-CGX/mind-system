# Third-Party Notices and Credits

Il progetto `mind` (questo repository) è distribuito con licenza **MIT** (vedi `LICENSE`).
Contiene, adatta o trae ispirazione da materiale di terze parti. Sotto trovi le attribuzioni
richieste dalle rispettive licenze.

---

## Game Skills Pack

La struttura del *Game Skills Pack* (`mind-game-skills/`) — formato `SKILL.md`, router per
engine/genere/disciplina, validatore, trigger eval, separazione `references/`/`scripts/`/`assets/`
— è stata progettata seguendo il modello di due progetti open source. Il testo delle skill di
questo repository è **scritto da zero**; dei progetti citati si riusano solo i *pattern di
authoring*, non il contenuto.

### awesome-gamedev-agent-skills

- **Autore**: Abhishek Barali e contributori (organizzazione `gamedev-skills`)
- **Fonte**: https://github.com/gamedev-skills/awesome-gamedev-agent-skills
- **Licenza**: Apache License 2.0
- **Uso**: ispirazione per formato skill, router, authoring standard (version pinning, `## Gotchas`,
  trigger eval, `Not for` nelle descrizioni). Nessun testo o codice copiato.

### antigravity-awesome-skills (mdskills)

- **Autore**: sickn33 e contributori
- **Fonte**: https://github.com/sickn33/antigravity-awesome-skills (catalogo su https://mdskills.ai)
- **Licenza**: MIT
- **Uso**: ispirazione per la tassonomia di routing (piattaforma → dimensione → genere) e per
  l'organizzazione delle skill di dominio. Nessun testo copiato.

### Anthropic — Agent Skills authoring guidance

- **Fonte**: https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices
- **Uso**: principi generali di authoring delle skill (descrizione come trigger, `Not for` per il
  confine con la skill vicina, body snello, `## Gotchas` con sintomo → causa → fix, note di
  versione datate). Concetti, non testo.

---

## Strumenti e servizi citati

Questi sono citati come integrazioni opzionali, non inclusi nel repository e soggetti alle
rispettive licenze:

| Nome | Ruolo | Licenza / Note |
|------|-------|----------------|
| **Godot** | engine (adapter) | MIT |
| **Unity** | engine (adapter) | licenza proprietaria Unity |
| **Unreal Engine** | engine (adapter) | licenza proprietaria Epic Games |
| **Blender** | modellazione 3D (script `bpy`) | GPL-2.0-or-later |
| **ComfyUI** | runtime modelli locali (model-fit) | GPL-3.0 |
| **Poly Haven** | asset CC0 | CC0 |
| **Context7** | documentazione librerie via MCP | servizio di terze parti |
| **opencode** | harness dell'agente | vedere il progetto opencode |

Le skill di gioco **non** includono codice di questi progetti: gli adapter puntano a server MCP
esterni o a script locali dell'utente.

---

## Asset

Le immagini, i modelli 3D e gli asset di gioco **non** fanno parte di questo repository
(vedi `.gitignore`). Ogni asset prodotto da un progetto gioco deve avere una riga di provenienza,
licenza e provenienza AI nel ledger `ASSETS.md` del progetto.

---

> Ogni voce di attribuzione è verificabile sulla fonte citata. Se una licenza cambia, la si
> aggiorna qui e si allinea il file `LICENSE`/`NOTICE` corrispondente.
