// Stato locale mind (riuso della logica di plugins/mind-update.js e del
// confronto manifest-vs-HEAD + scan .new di plugins/mind.js, senza rete).
// Zero rete per default: origin si legge dal ref locale, aggiornato solo da
// un pull/fetch esplicito dell'utente (rifiuto 2026-11-01 in barra: la scelta
// e' dell'utente). La rete si tocca solo con { remote: true } (click sulla
// pill nella GUI: fetch pieno) o { probe: true } (timer GUI ogni 15 min,
// approvato dall'utente: solo `git ls-remote`, niente fetch/oggetti), mai
// all'avvio.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

export interface StatusInput {
  remote?: boolean;
  /** Sonda leggera: `git ls-remote` (niente fetch, niente oggetti), mai fetch. */
  probe?: boolean;
}

export interface StatusDeps {
  /** Directory di config (default: OPENCODE_CONFIG_DIR o ~/.config/opencode). */
  configDir?: string;
  /** Repo mind (default: manifest.repo da installed.json). */
  repo?: string | null;
  /** Fetch verso origin, iniettabile per i test (default: git fetch reale). */
  runFetch?: (repo: string) => unknown;
  /** Ls-remote verso origin, iniettabile per i test (default: git ls-remote reale). */
  runLsRemote?: (repo: string) => string | null;
}

export interface SyncStatus {
  installed: string | null;
  installedOn: string | null;
  head: string | null;
  proposals: string[];
  behindOrigin: boolean;
  /** GitHub avanti rispetto a HEAD (solo con probe:true, senza fetch). */
  githubAhead: boolean;
  checkedAt: string;
}

export interface SyncDeps extends StatusDeps {
  /** Pull fast-forward, iniettabile per i test (default: git pull --ff-only reale). */
  runPull?: (repo: string) => unknown;
  /** Esecuzione di sync.ps1, iniettabile per i test (default: powershell reale). */
  runScript?: (repo: string, configDir: string) => unknown;
}

export interface SyncOk {
  commit: string;
  at: string;
  backup: string;
}

export interface SyncError {
  error: string;
  /** Testo utile del motivo (stderr di git, messaggio dello script). */
  detail?: string;
  /** File modificati qui che l'arrivo cambia: git rifiuta di sovrascriverli. */
  blocking?: string[];
  /** File modificati qui ma gia' identici alla versione in arrivo: non bloccano. */
  already?: string[];
}

// --- Lettura ref come file, senza processi (da plugins/mind-update.js) ---

const gitDirOf = (repo: string): string | null => {
  const dot = path.join(repo, '.git');
  let st: fs.Stats;
  try {
    st = fs.statSync(dot);
  } catch {
    return null;
  }
  if (st.isDirectory()) return dot;
  try {
    const m = fs.readFileSync(dot, 'utf8').match(/^gitdir:\s*(.+)$/m);
    if (!m) return null;
    const target = m[1].trim();
    return path.isAbsolute(target) ? target : path.resolve(repo, target);
  } catch {
    return null;
  }
};

const fromPackedRefs = (gitDir: string, ref: string): string | null => {
  try {
    const lines = fs.readFileSync(path.join(gitDir, 'packed-refs'), 'utf8').split(/\r?\n/);
    for (const line of lines) {
      if (!line || line.startsWith('#') || line.startsWith('^')) continue;
      const cut = line.indexOf(' ');
      if (cut < 0) continue;
      if (line.slice(cut + 1).trim() === ref) return line.slice(0, cut).trim();
    }
  } catch {
    // nessun packed-refs: il ref puo' essere solo loose
  }
  return null;
};

const readRef = (repo: string, ref: string, depth = 0): string | null => {
  if (depth > 3) return null;
  const gitDir = gitDirOf(repo);
  if (!gitDir) return null;
  try {
    const raw = fs.readFileSync(path.join(gitDir, ref), 'utf8').trim();
    if (/^[0-9a-f]{40,64}$/.test(raw)) return raw;
    if (raw.startsWith('ref: ')) return readRef(repo, raw.slice(5).trim(), depth + 1);
  } catch {
    // ref non loose: si prova nei packed-refs
  }
  return fromPackedRefs(gitDir, ref);
};

const headOf = (repo: string): { ref: string | null; sha: string } | null => {
  const gitDir = gitDirOf(repo);
  if (!gitDir) return null;
  let head: string;
  try {
    head = fs.readFileSync(path.join(gitDir, 'HEAD'), 'utf8').trim();
  } catch {
    return null;
  }
  if (head.startsWith('ref: ')) {
    const ref = head.slice(5).trim();
    const sha = readRef(repo, ref);
    return sha ? { ref, sha } : null;
  }
  return /^[0-9a-f]{40,64}$/.test(head) ? { ref: null, sha: head } : null;
};

/** origin come ref locale: nessun fetch, nessuna rete. */
const originHead = (repo: string): { ref: string; sha: string } | null => {
  for (const ref of ['refs/remotes/origin/main', 'refs/remotes/origin/master']) {
    const sha = readRef(repo, ref);
    if (sha) return { ref, sha };
  }
  return null;
};

/** Data leggibile (AAAA-MM-GG) dell'installazione, dal manifest. */
const installedOn = (manifest: { at?: unknown } | null): string | null => {
  const d = new Date(((manifest && manifest.at) as string) || '');
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
};

/** Due file con lo stesso testo. La fine riga non conta: un template in LF e
 *  una copia locale in CRLF hanno lo stesso contenuto, e un diff di soli
 *  ritorni a capo non e' una proposta da adottare (barra.md, 08-12-2026). */
const sameContent = (a: string, b: string): boolean => {
  const text = (p: string): string =>
    fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  try {
    return text(a) === text(b);
  } catch {
    return false;
  }
};

/** Proposte in attesa: sync.ps1 scrive <file>.new accanto alla destinazione
 * invece di sovrascrivere. Si guardano solo radice e mind/, non tutto
 * l'albero (da pendingProposals in plugins/mind.js).
 *  Una proposta identica al file a cui si riferisce non ha niente da adottare:
 *  e' una .new gia' applicata a mano che sync.ps1 non cancella. Contarla
 *  teneva la pill su UPDATE con un diff vuoto (barra.md.new == barra.md,
 *  visto l'08-12-2026), quindi si salta. Se il file base manca, invece, la
 *  proposta resta: non c'e' niente con cui confrontarla. */
const pendingProposals = (configDir: string): string[] => {
  const found: string[] = [];
  for (const dir of [configDir, path.join(configDir, 'mind')]) {
    let names: string[];
    try {
      names = fs.readdirSync(dir);
    } catch {
      continue;
    }
    for (const name of names) {
      if (!name.endsWith('.new')) continue;
      const full = path.join(dir, name);
      try {
        if (!fs.statSync(full).isFile()) continue;
        // .new identico al file base: proposta gia' applicata, non c'e' un diff
        if (sameContent(full, full.slice(0, -'.new'.length))) continue;
        found.push(full);
      } catch {
        // sparito nel frattempo: si ignora
      }
    }
  }
  return found;
};

const defaultConfigDir = (): string => {
  const envDir = process.env.OPENCODE_CONFIG_DIR;
  return envDir ? path.resolve(envDir) : path.join(os.homedir(), '.config', 'opencode');
};

const readManifest = (configDir: string): { commit?: unknown; at?: unknown; repo?: unknown; stamp?: unknown } | null => {
  try {
    const raw = fs.readFileSync(path.join(configDir, 'mind', 'installed.json'), 'utf8');
    const data = JSON.parse(raw) as unknown;
    return data && typeof data === 'object' ? (data as { commit?: unknown }) : null;
  } catch {
    return null;
  }
};

/** Fetch esplicito verso origin: l'unico punto che tocca la rete.
 * Best-effort: un fetch fallito non deve mai bloccare lo status. */
const defaultFetch = (repo: string): void => {
  try {
    spawnSync('git', ['fetch', 'origin'], {
      cwd: repo,
      stdio: 'ignore',
      windowsHide: true,
      timeout: 30000,
    });
  } catch {
    // rete assente o remote non configurato: resta il confronto locale
  }
};

/** Sonda leggera verso origin: `git ls-remote` (solo annunci dei ref,
 *  niente oggetti, niente aggiornamento dei ref locali). Best-effort come
 *  il fetch: un fallimento vale "non so", mai un blocco. */
const defaultLsRemote = (repo: string): string | null => {
  for (const branch of ['main', 'master']) {
    try {
      const res = spawnSync('git', ['ls-remote', 'origin', branch], {
        cwd: repo,
        encoding: 'utf8',
        windowsHide: true,
        timeout: 15000,
      });
      const line = (res.stdout || '').split('\n').find((l) => /^[0-9a-f]{40}\t/.test(l));
      if (line) return line.slice(0, 40);
    } catch {
      // si prova il branch successivo, poi null
    }
  }
  return null;
};

/** Stato di allineamento repo <-> installato. Senza `remote` non tocca
 * la rete: confronto locale manifest-vs-HEAD + scan .new. */
export const getStatus = (input: StatusInput, deps: StatusDeps = {}): SyncStatus => {
  const cfg = deps.configDir ?? defaultConfigDir();
  const manifest = readManifest(cfg);
  const repo = deps.repo !== undefined ? deps.repo : (manifest && typeof manifest.repo === 'string' ? manifest.repo : null);

  const head = repo ? headOf(repo) : null;
  const installed = manifest && typeof manifest.commit === 'string' ? manifest.commit : null;

  // Il fetch avviene SOLO su richiesta esplicita (click sulla pill).
  if (input.remote && repo) {
    try {
      (deps.runFetch ?? defaultFetch)(repo);
    } catch {
      // vedi defaultFetch: mai bloccare lo status
    }
  }

  // La sonda leggera (ls-remote, niente fetch/oggetti) scatta solo con
  // probe:true (timer GUI ogni 15 min, approvato dall'utente): dice se
  // GitHub e' avanti senza scaricare niente e senza muovere i ref locali.
  let githubAhead = false;
  if (input.probe && repo) {
    try {
      const sha = (deps.runLsRemote ?? defaultLsRemote)(repo);
      githubAhead = Boolean(sha && head && sha !== head.sha);
    } catch {
      // vedi defaultLsRemote: mai bloccare lo status
    }
  }

  const origin = repo ? originHead(repo) : null;
  return {
    installed,
    installedOn: installedOn(manifest),
    head: head ? head.sha : null,
    proposals: pendingProposals(cfg),
    behindOrigin: Boolean(head && origin && origin.sha !== head.sha),
    githubAhead,
    checkedAt: new Date().toISOString(),
  };
};

/** Comandi git nei percorsi di sync: output catturato, mai eccezioni. */
const gitCapture = (repo: string, args: string[]) =>
  spawnSync('git', args, { cwd: repo, encoding: 'utf8', windowsHide: true, timeout: 30000 });

/** File tracciati con modifiche locali (index o work tree). Gli untracked non
 *  contano: non entrano nel merge fast-forward, e il caso "untracked che
 *  l'arrivo crea" lo riporta git stesso nel suo stderr. */
const dirtyTracked = (repo: string): string[] => {
  const res = gitCapture(repo, ['status', '--porcelain', '-z', '-uno']);
  if (res.status !== 0 || typeof res.stdout !== 'string') return [];
  const entries = res.stdout.split('\0');
  const files: string[] = [];
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    if (entry.length < 4) continue;
    files.push(entry.slice(3));
    // rename/copy: la voce successiva e' il path di origine, non un file suo
    if (entry[0] === 'R' || entry[0] === 'C') i++;
  }
  return files;
};

/** Il range from..to tocca il path? (`git diff --quiet`: 1 = differenze) */
const touchedBy = (repo: string, from: string, to: string, file: string): boolean =>
  gitCapture(repo, ['diff', '--quiet', from, to, '--', file]).status === 1;

/** La copia di lavoro e' identica alla versione del commit? */
const sameAsCommit = (repo: string, commit: string, file: string): boolean =>
  gitCapture(repo, ['diff', '--quiet', commit, '--', file]).status === 0;

/** Perche' `git pull --ff-only` puo' rifiutarsi prima di toccare la rete: git
 *  non sovrascrive un file modificato in locale, nemmeno quando la copia
 *  locale e' identica alla versione in arrivo (misurato: `merge --ff-only`
 *  abortisce lo stesso). Qui si dice QUALI file e in che stato sono, invece di
 *  lasciare che git abortisca con un messaggio che il chiamante buttava via:
 *   - `blocking`: modificato qui e diverso dalla versione in arrivo -> committalо
 *     o stash, altrimenti il pull non parte (la modifica non e' in origin);
 *   - `already`: la copia locale e' gia' identica alla versione in arrivo -> la
 *     modifica e' gia' nel repo remoto: ripristinare il file non perde niente.
 *  Gli altri file sporchi restano fuori: l'arrivo non li tocca e non bloccano. */
const localChanges = (repo: string, head: string, origin: string): { blocking: string[]; already: string[] } => {
  const blocking: string[] = [];
  const already: string[] = [];
  for (const file of dirtyTracked(repo)) {
    if (!touchedBy(repo, head, origin, file)) continue;
    if (sameAsCommit(repo, origin, file)) already.push(file);
    else blocking.push(file);
  }
  return { blocking, already };
};

/** Messaggio d'errore in una riga: e' quello che il toast puo' mostrare. */
const errText = (e: unknown): string => {
  const raw =
    e && typeof e === 'object' && 'message' in e ? String((e as { message: unknown }).message) : String(e);
  return raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 3)
    .join(' ');
};

/** Pull esplicito verso origin: solo fast-forward, mai force, mai merge.
 *  Fallisce (mai Half-state) se la storia e' divergente, se la rete manca o se
 *  ci sono modifiche locali da sovrascrivere: il chiamante riceve
 *  `{ error: 'pull-failed', detail }` e niente viene sovrascritto a meta'. */
const defaultPull = (repo: string): void => {
  const res = spawnSync('git', ['pull', '--ff-only'], {
    cwd: repo,
    encoding: 'utf8',
    windowsHide: true,
    timeout: 60000,
  });
  if (res.error) throw res.error;
  if (res.status !== 0) {
    // stderr catturato: e' l'unica riga che dice PERCHE' ("Your local changes
    // to the following files would be overwritten..."). Prima finiva perso.
    const msg = `${res.stderr ?? ''}${res.stdout ?? ''}`.trim();
    throw new Error(msg || 'git pull --ff-only fallito');
  }
};

/** Esegue sync.ps1 del repo con gli stessi parametri del sync manuale
 *  (default: backup accanto ai file sovrascritti, KeepBackups 3).
 *  Niente rete qui: il pull sopra e' l'unico punto che la tocca, e solo
 *  quando il check locale ha visto origin avanti. Nessuna scrittura fuori
 *  dal flusso di sync.ps1: ConfigRoot e' l'unica destinazione. */
const defaultScript = (repo: string, configDir: string): void => {
  const args = [
    '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File',
    path.join(repo, 'sync.ps1'), '-ConfigRoot', configDir,
  ];
  let res = spawnSync('pwsh', args, { stdio: 'ignore', windowsHide: true, timeout: 120000 });
  const spawnCode = (e: unknown): string | null =>
    e && typeof e === 'object' && 'code' in e && typeof (e as { code: unknown }).code === 'string'
      ? (e as { code: string }).code
      : null;
  if (res.error && spawnCode(res.error) === 'ENOENT') {
    res = spawnSync('powershell', args, { stdio: 'ignore', windowsHide: true, timeout: 120000 });
  }
  if (res.error) throw res.error;
  if (res.status !== 0) throw new Error('sync.ps1 fallito');
};

/** Sync reale (T5a): gira SOLO su chiamata esplicita dalla dialog (l'handler
 *  RPC `sync` non ha altri chiamanti), mai all'avvio e mai in background.
 *  Se il check locale vede origin avanti: fetch + `git pull --ff-only`;
 *  altrimenti zero rete. Poi sync.ps1 del repo (con backup) e ritorno
 *  `{ commit, at, backup }` letti dal manifest riscritto. Qualunque
 *  fallimento diventa `{ error }`: mai throw verso RPC. */
export const runSync = async (deps: SyncDeps = {}): Promise<SyncOk | SyncError> => {
  try {
    const cfg = deps.configDir ?? defaultConfigDir();
    const manifest = readManifest(cfg);
    const repo = deps.repo !== undefined ? deps.repo : (manifest && typeof manifest.repo === 'string' ? manifest.repo : null);
    if (!repo) return { error: 'no-repo' };

    // Check locale, zero rete: il fetch parte solo se il ref locale di
    // origin e' gia' avanti (mai sync alla cieca sulla rete).
    const local = getStatus({}, { configDir: cfg, repo });
    if (local.behindOrigin) {
      // Prima del pull: git rifiuterebbe di sovrascrivere le modifiche locali,
      // senza dire a chi chiama quali sono. Qui i file si nominano e si
      // distinguono quelli che bloccano davvero da quelli gia' in origin.
      const origin = originHead(repo);
      if (local.head && origin) {
        const report = localChanges(repo, local.head, origin.sha);
        if (report.blocking.length > 0 || report.already.length > 0) {
          return { error: 'local-changes', blocking: report.blocking, already: report.already };
        }
      }
      try {
        (deps.runFetch ?? defaultFetch)(repo);
      } catch {
        // best-effort come in getStatus: decide il pull, che fallisce da
        // solo se non puo' avanzare in fast-forward.
      }
      try {
        (deps.runPull ?? defaultPull)(repo);
      } catch (e) {
        return { error: 'pull-failed', detail: errText(e) };
      }
    }

    try {
      (deps.runScript ?? defaultScript)(repo, cfg);
    } catch (e) {
      return { error: 'sync-failed', detail: errText(e) };
    }

    // sync.ps1 ha riscritto il manifest: commit/at del giro e stamp, che
    // identifica il set di backup `<file>.<stamp>.bak` (cfr. -Restore).
    const after = readManifest(cfg);
    const commit = after && typeof after.commit === 'string' ? after.commit : null;
    const stamp = after && typeof after.stamp === 'string' ? after.stamp : null;
    const at = installedOn(after);
    if (!commit || !stamp || !at) return { error: 'sync-failed' };
    return { commit, at, backup: stamp };
  } catch {
    return { error: 'sync-failed' };
  }
};
