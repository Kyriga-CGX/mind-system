import { Plugin, TitlebarItem } from "@opencode/plugin/gui"
import type { Rpc } from "@opencode/plugin/rpc"
import { createSignal, For, Show, type JSX } from "solid-js"
// Contratto reale di T1 (stesso pacchetto, `src/rpc.ts`). La GUI consuma
// solo questo shape:
//   status({ remote? }) → { installed, installedOn, head, proposals[], behindOrigin, githubAhead, checkedAt }
//   sync()              → { commit, at, backup } | { error, detail?, blocking?, already? }
import { syncStatusDefinition } from "./rpc.js"

// Gli schema sono JSON Schema letterali (esempio ufficiale
// https://opencode.ai/docs/build/plugins/rpc); l'asserzione colma solo il
// branding nominale di effect, a runtime l'oggetto è identico. I metodi
// restano `unknown` in TS e vengono ristretti da narrowSnapshot/narrowResult.
const MindSyncStatus = syncStatusDefinition as unknown as Rpc.PortableDefinition

export interface SyncSnapshot {
  installed: string | null
  installedOn: string | null
  head: string | null
  proposals: string[]
  behindOrigin: boolean
  githubAhead: boolean
  checkedAt: string
}

export interface SyncResult {
  commit: string
  at: string
  backup: string
}

/** Rifiuto di sync(): non è una promessa mancata, è un motivo. Il server
 *  risponde `{ error, detail?, blocking?, already? }` e il flag di sync non
 *  fallisce mai a livello RPC. `blocking`/`already` arrivano solo per
 *  `local-changes`; la GUI li usa per dire cosa fare. */
export class SyncRejected extends Error {
  readonly code: string
  readonly detail: string | null
  readonly blocking: string[]
  readonly already: string[]
  constructor(code: string, detail: string | null, blocking: string[], already: string[]) {
    super(code)
    this.name = "SyncRejected"
    this.code = code
    this.detail = detail
    this.blocking = blocking
    this.already = already
  }
}

const stringList = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((p): p is string => typeof p === "string") : []

/** Restringe la risposta JSON Schema (`unknown` in TS) allo shape di T1. */
export function narrowSnapshot(raw: unknown): SyncSnapshot {
  const o = raw as Record<string, unknown>
  if (typeof o !== "object" || o === null) {
    throw new Error("risposta status() non valida")
  }
  const proposals = Array.isArray(o.proposals)
    ? o.proposals.filter((p): p is string => typeof p === "string")
    : []
  return {
    installed: typeof o.installed === "string" ? o.installed : null,
    installedOn: typeof o.installedOn === "string" ? o.installedOn : null,
    head: typeof o.head === "string" ? o.head : null,
    proposals,
    behindOrigin: o.behindOrigin === true,
    githubAhead: o.githubAhead === true,
    checkedAt: typeof o.checkedAt === "string" ? o.checkedAt : "",
  }
}

export function narrowResult(raw: unknown): SyncResult {
  const o = raw as Record<string, unknown>
  if (typeof o !== "object" || o === null) {
    throw new Error("risposta sync() non valida")
  }
  if (typeof o.error === "string") {
    throw new SyncRejected(
      o.error,
      typeof o.detail === "string" && o.detail.length > 0 ? o.detail : null,
      stringList(o.blocking),
      stringList(o.already),
    )
  }
  if (typeof o.commit !== "string" || typeof o.at !== "string" || typeof o.backup !== "string") {
    throw new Error("risposta sync() non valida")
  }
  return { commit: o.commit, at: o.at, backup: o.backup }
}

/** Matrice stati pill (spec § Testing): allineato → OK, tutto il resto → UPDATE. */
export function needsUpdate(s: SyncSnapshot): boolean {
  if (s.installed === null || s.installed !== s.head) return true
  if (s.proposals.length > 0) return true
  if (s.githubAhead) return true
  return s.behindOrigin
}

export function pillLabel(s: SyncSnapshot | null, verifying: boolean): string {
  if (verifying || s === null) return "MIND · …"
  return needsUpdate(s) ? "MIND · UPDATE" : "MIND · OK"
}

export function shortHash(full: string): string {
  return full.slice(0, 7)
}

export function fmtErr(err: unknown): string {
  if (typeof err === "object" && err !== null && "message" in err) {
    const m = (err as { message?: unknown }).message
    // Nome del costruttore incluso: dice SE l'errore viene dal transport RPC,
    // dall'handler o dal sistema (fondamentale per il debug dal toast).
    const name = (err as { name?: unknown }).name
    const prefix = typeof name === "string" && name.length > 0 && name !== "Error" ? name + ": " : ""
    if (typeof m === "string" && m.length > 0) return prefix + m
  }
  return String(err)
}

// ── Stile FILO MINIMALE (dal mockup approvato, stessi token) ──
const LINE = "#ece7d9"
const MUTED = "#8a8474"

function Row(props: { label: string; children: JSX.Element }) {
  return (
    <div
      style={{
        display: "flex",
        "justify-content": "space-between",
        gap: "8px",
        padding: "5px 0",
        "border-bottom": `1px dotted ${LINE}`,
        "font-size": "11px",
      }}
    >
      <span style={{ color: MUTED, flex: "0 0 auto" }}>{props.label}</span>
      {/* min-width:0 + overflow-wrap: la colonna destra deve poter stringere.
          Senza, la riga Proposte (path assoluti, senza spazi) sbordava dal dialog. */}
      <b style={{ "font-weight": 600, "text-align": "right", "min-width": 0, "overflow-wrap": "anywhere" }}>
        {props.children}
      </b>
    </div>
  )
}

function Code(props: { children: string }) {
  return (
    <code
      style={{
        background: "#f3f0e7",
        color: "#2a2721",
        padding: "0 5px",
        "border-radius": "4px",
        "font-size": "10.5px",
        // I path assoluti non hanno punti di a capo: si spezzano solo con una
        // regola esplicita, restando dentro la propria colonna.
        "overflow-wrap": "anywhere",
        "line-height": 1.5,
        "max-width": "100%",
        display: "inline-block",
      }}
    >
      {props.children}
    </code>
  )
}

const PUNTA1 =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none"><g><animateTransform attributeName="transform" type="rotate" from="0 8 8" to="360 8 8" dur="6s" repeatCount="indefinite"/><path d="M8 2 A6 6 0 0 1 14 8" stroke="#2e7d46" stroke-width="1.8" stroke-linecap="round"/></g></svg>'
const PUNTA2 =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none"><g><animate attributeName="opacity" values="1;.55;1" dur="1.6s" repeatCount="indefinite"/><animateTransform attributeName="transform" type="rotate" from="0 8 8" to="360 8 8" dur="1.2s" repeatCount="indefinite"/><path d="M8 2 A6 6 0 0 1 14 8" stroke="#9a6a14" stroke-width="1.8" stroke-linecap="round"/><path d="M8 14 A6 6 0 0 1 2 8" stroke="#9a6a14" stroke-width="1.8" stroke-linecap="round"/></g></svg>'

export default Plugin.define({
  icons: { punta1: PUNTA1, punta2: PUNTA2 },
  setup(ctx) {
    const ui = ctx.ui
    const [snap, setSnap] = createSignal<SyncSnapshot | null>(null)
    const [verifying, setVerifying] = createSignal(false)

    const refresh = async (remote: boolean): Promise<SyncSnapshot | null> => {
      if (remote) setVerifying(true)
      try {
        // ctx.client va letto al momento della chiamata (cambia dopo un restart).
        const raw = await ctx.client.rpc(MindSyncStatus).status(remote ? { remote: true } : {})
        const s = narrowSnapshot(raw)
        setSnap(s)
        return s
      } catch {
        return snap()
      } finally {
        if (remote) setVerifying(false)
      }
    }

    const openDiff = (s: SyncSnapshot | null) => {
      ctx.dialogs.open((dialog) => (
        <ui.Dialog
          title="Proposte in attesa"
          description="Sola lettura: nessun file .new viene adottato da solo."
          footer={
            <span style={{ display: "flex", gap: "8px", "justify-content": "flex-end" }}>
              <ui.Button variant="neutral" onClick={() => dialog.close()}>
                Chiudi
              </ui.Button>
            </span>
          }
        >
          <Show
            when={s !== null && s.proposals.length > 0}
            fallback={<p style={{ color: MUTED, "font-size": "11px" }}>Nessuna proposta in attesa.</p>}
          >
            <div style={{ padding: "2px 0 6px" }}>
              <For each={s?.proposals ?? []}>
                {(name) => (
                  <div style={{ padding: "5px 0", "border-bottom": `1px dotted ${LINE}` }}>
                    <Code>{name}</Code>
                  </div>
                )}
              </For>
              <p style={{ color: MUTED, "font-size": "10.5px" }}>
                Confronta a mano in `config/opencode.jsonc`: adozione solo per riconciliazione esplicita.
              </p>
            </div>
          </Show>
        </ui.Dialog>
      ))
    }

    /** Perche' il pull non parte: git non sovrascrive le modifiche locali.
     *  Il dialogo dice QUALI file bloccano, quali sono gia' identici a origin
     *  (niente da rifare) e a che punto e' il repo: senza questo il toast
     *  diceva solo "pull-failed". */
    const openBlocked = (err: SyncRejected) => {
      const s = snap()
      const list = (files: string[]) => (
        <span
          style={{
            display: "inline-flex",
            "flex-direction": "column",
            "align-items": "flex-end",
            gap: "3px",
            "max-width": "100%",
          }}
        >
          <For each={files}>{(f) => <Code>{f}</Code>}</For>
        </span>
      )
      ctx.dialogs.open((dialog) => (
        <ui.Dialog
          title="Aggiornamento bloccato"
          footer={
            <ui.Button variant="contrast" onClick={() => dialog.close()}>
              Chiudi
            </ui.Button>
          }
        >
          <div style={{ padding: "2px 0 6px" }}>
            <Row label="Da committare o stash">
              <Show when={err.blocking.length > 0} fallback="nessuno">{list(err.blocking)}</Show>
            </Row>
            <Row label="Gia' in origin">
              <Show when={err.already.length > 0} fallback="nessuno">{list(err.already)}</Show>
            </Row>
            <Row label="Repo">
              <Code>{shortHash(s?.head ?? "?")}</Code> ·{" "}
              {s?.behindOrigin === true ? "dietro origin" : "allineato a origin"}
            </Row>
          </div>
          <p style={{ color: MUTED, "font-size": "10.5px", margin: "6px 0 0" }}>
            Committa o metti in stash i file della prima riga; quelli gia' in origin si possono ripristinare
            senza perdere niente. Il pull resta fast-forward: nessuna modifica viene sovrascritta.
          </p>
        </ui.Dialog>
      ))
    }

    const doSync = async (closeStatus: () => void) => {
      const ok = await ctx.dialogs.confirm({
        title: "Sincronizzare l'orchestratore?",
        description:
          "Esegue pull del repo mind-system e aggiorna i file locali. I file .new restano da approvare a mano.",
        confirm: "Sincronizza",
      })
      if (!ok) return
      const working = ctx.toast.show({ variant: "loading", title: "Sincronizzazione in corso…", persistent: true })
      try {
        const r = narrowResult(await ctx.client.rpc(MindSyncStatus).sync({}))
        working.dismiss()
        closeStatus()
        ctx.toast.show({
          variant: "success",
          title: "Orchestratore aggiornato.",
          description: `${shortHash(r.commit)} installato il ${r.at} · backup ${r.backup}`,
        })
        await refresh(false)
      } catch (err) {
        working.dismiss()
        if (err instanceof SyncRejected && err.code === "local-changes") {
          closeStatus()
          openBlocked(err)
          return
        }
        if (err instanceof SyncRejected) {
          ctx.toast.show({
            variant: "error",
            title: "Sincronizzazione fallita.",
            description: [err.code, err.detail].filter(Boolean).join(" · "),
          })
          return
        }
        ctx.toast.show({ variant: "error", title: "Sincronizzazione fallita.", description: fmtErr(err) })
      }
    }

    const openStatus = async () => {
      setVerifying(true)
      let error: string | null = null
      let s: SyncSnapshot | null = null
      try {
        const raw = await ctx.client.rpc(MindSyncStatus).status({ remote: true })
        s = narrowSnapshot(raw)
        setSnap(s)
      } catch (err) {
        error = fmtErr(err)
        s = snap()
      } finally {
        setVerifying(false)
      }
      const current = s
      const failure = error
      ctx.dialogs.open((dialog) => (
        <ui.Dialog
          title="Aggiornamento orchestratore"
          footer={
            <span style={{ display: "flex", gap: "8px", "justify-content": "flex-end" }}>
              <ui.Button variant="neutral" onClick={() => dialog.close()}>
                Dopo
              </ui.Button>
              <ui.Button variant="neutral" onClick={() => openDiff(current)}>
                Diff
              </ui.Button>
              <ui.Button variant="contrast" onClick={() => void doSync(dialog.close)}>
                Sincronizza
              </ui.Button>
            </span>
          }
        >
          <div style={{ padding: "2px 0 6px" }}>
            <Row label="Installato">
              <Show when={current !== null} fallback="sconosciuto">
                <Code>{shortHash(current?.installed ?? "?")}</Code> · {current?.installedOn ?? "?"}
              </Show>
            </Row>
            <Row label="Repo">
              <Show when={current !== null} fallback="sconosciuto">
                <Code>{shortHash(current?.head ?? "?")}</Code>
              </Show>
            </Row>
            <Row label="Proposte">
              <Show when={current !== null && current.proposals.length > 0} fallback="nessuna">
                {/* Una proposta per riga: due path inline non entrano nella
                    colonna destra del dialog. */}
                <span
                  style={{
                    display: "inline-flex",
                    "flex-direction": "column",
                    "align-items": "flex-end",
                    gap: "3px",
                    "max-width": "100%",
                  }}
                >
                  <For each={current?.proposals ?? []}>{(name) => <Code>{name}</Code>}</For>
                </span>
              </Show>
            </Row>
            <Row label="GitHub">
              <Show when={current !== null} fallback={failure ?? "non verificato"}>
                {current?.behindOrigin === true
                  ? "dietro origin"
                  : current?.githubAhead === true
                    ? "GitHub avanti (sonda)"
                    : "allineato"}
              </Show>
            </Row>
          </div>
          <Show when={failure !== null}>
            <p style={{ color: "#9a6a14", "font-size": "10.5px" }}>{failure}</p>
          </Show>
        </ui.Dialog>
      ))
    }

    // Due Punte (da Time Machine, scelta utente 2026-11-25): un arco verde
    // lento (6s) = ok, due archi oro veloci (1.2s, scelta utente 2026-11-28)
    // = da aggiornare. Icona custom dichiarata sopra. Lo stato si legge
    // DENTRO la factory: l'host la ri-esegue solo sui segnali letti dentro.
    ctx.add(TitlebarItem, (): TitlebarItem => {
      const s = snap()
      const upd = s !== null && needsUpdate(s)
      return {
        id: "mind-sync",
        label: pillLabel(s, verifying()),
        title: "Stato sync orchestratore",
        icon: upd ? ctx.icons.punta2 : ctx.icons.punta1,
        busy: verifying(),
        run: () => void openStatus(),
      }
    })

    // Check locale all'apertura finestra: zero rete (stesso costo dell'avviso odierno).
    void refresh(false)

    // Timer silenziosi (mai busy, mai dialog): re-check locale ogni 5 min
    // (nuovi commit dopo l'apertura) + sonda GitHub ogni 5 min
    // (ls-remote, niente fetch — approvata dall'utente). Cleanup al dispose.
    const quiet = async (probe: boolean) => {
      try {
        const raw = await ctx.client.rpc(MindSyncStatus).status(probe ? { probe: true } : {})
        setSnap(narrowSnapshot(raw))
      } catch {
        // resta l'ultimo stato noto, mai un errore a video da solo
      }
    }
    const localTimer = setInterval(() => void quiet(false), 5 * 60 * 1000)
    const probeTimer = setInterval(() => void quiet(true), 5 * 60 * 1000)
    return () => {
      clearInterval(localTimer)
      clearInterval(probeTimer)
    }
  },
})
