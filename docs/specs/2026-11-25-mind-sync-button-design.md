# Design — Tasto sync orchestratore (TitlebarItem Desktop)

Data: 2026-11-25 · Stato: approvato nel mockup, da pianificare
Mockup: `.mind/visual/mind-sync-button/mockup.html` (filo minimale, 560px)

## Scopo

Una pill in alto a destra nella finestra OpenCode Desktop avvisa quando
l'orchestrazione mind è out-of-date rispetto al repo `mind-system`;
il click apre una dialog centrale con stato + conferma, il toast conferma il sync.

## Non-obiettivi

- Niente sync automatico/silenzioso (rifiuto 2026-11-01 in barra: la scelta è dell'utente).
- Niente adozione automatica dei file `.new` (solo confronto).
- Niente TUI in questa iterazione (solo Desktop).

## Architettura (approccio A — plugin GUI dedicato)

Nuovo pacchetto plugin `mind-sync-status` nel repo `mind-system`:

- **Parte server** (`.`, `@opencode/plugin`): riusa la logica di check che già
  esiste in `plugins/mind.js` (`buildUpdateNotice`: manifest commit vs HEAD,
  plugin hash, `pendingProposals` per i `.new`). La espone via **RPC**
  (`./rpc`) con un metodo `status()` → `{ installed, installedOn, head,
  proposals[], behindOrigin }` e un metodo `sync()` che esegue pull + sync
  solo su richiesta. Il check GitHub (fetch origin) avviene **solo** quando
  la GUI lo chiede (click), mai all'avvio.
- **Parte GUI** (`./gui-experimental`, `@opencode/plugin/gui`, bundle `.cjs`
  via preset Vite): `TitlebarItem` (3 stati: OK verde / UPDATE ambra /
  verifica spinner), `dialog` centrale (stato + `Sincronizza` / `Diff` /
  `Dopo`), `toast` di conferma post-sync con commit + data + cartella backup.

## Componenti e flusso dati

1. All'apertura finestra: la GUI chiama `status()` → check **locale**
   (zero rete, stesso costo dell'avviso odierno) → pill OK/UPDATE.
2. Click sulla pill: la GUI chiede `status({ remote: true })` → il server fa
   fetch origin → dialog con riga GitHub ("N commit da origin").
3. `Sincronizza`: dialog di conferma → `sync()` → toast con
   `{ commit, data, backup }`. `Dopo`: chiude, nessun re-prompt in sessione.
4. `Diff`: apre pannello con diff proposte `.new` (sola lettura).

## Gestione errori

- Server irraggiungibile / fetch fallito: pill in stato neutro + tooltip
  con l'errore, mai blocco della finestra.
- `sync()` fallito a metà: toast di errore + backup esistente indicato;
  nessun file adottato parzialmente.

## Testing

- `tests/sync-status.test.mjs`: contratto RPC (`status`/`sync` shape),
  stati pill per matrice {allineato, uninstalled, .new, behind},
  nessuna rete nel check locale (fetch solo con `remote: true`).
- Mockup letto a video prima della consegna (gate visual esistente).

## Self-review

- Placeholder: nessuno. Ambiguità residue: nessuna (sede=Desktop,
  click=dialog con conferma, verità=ibrida — decise il 2026-11-25).
- Scope: un solo plugin, niente TUI, niente modifiche a `mind.js`.
  Nessuna contraddizione con la barra (scelta esplicita preservata).
