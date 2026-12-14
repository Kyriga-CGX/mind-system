// Contratto RPC portabile del plugin `mind-sync-status` (./rpc).
// Solo dati + tipi: nessuna importazione runtime, importabile ovunque
// (server, GUI, test). Le JSON Schema restano portabili per rpc.register.
export interface StatusInput {
  remote?: boolean;
  probe?: boolean;
}

export interface SyncStatus {
  installed: string | null;
  installedOn: string | null;
  head: string | null;
  proposals: string[];
  behindOrigin: boolean;
  githubAhead: boolean;
  checkedAt: string;
}

export interface SyncResult {
  commit: string;
  at: string;
  backup: string;
}

export interface SyncNotImplemented {
  error: string;
  detail?: string;
  blocking?: string[];
  already?: string[];
}

const statusInputSchema = {
  type: 'object',
  properties: { remote: { type: 'boolean' }, probe: { type: 'boolean' } },
  additionalProperties: false,
} as const;

const statusOutputSchema = {
  type: 'object',
  properties: {
    installed: { type: ['string', 'null'] },
    installedOn: { type: ['string', 'null'] },
    head: { type: ['string', 'null'] },
    proposals: { type: 'array', items: { type: 'string' } },
    behindOrigin: { type: 'boolean' },
    githubAhead: { type: 'boolean' },
    checkedAt: { type: 'string' },
  },
  required: ['installed', 'installedOn', 'head', 'proposals', 'behindOrigin', 'githubAhead', 'checkedAt'],
  additionalProperties: false,
} as const;

const syncInputSchema = {
  type: 'object',
  properties: {},
  additionalProperties: false,
} as const;

const syncOutputSchema = {
  type: 'object',
  properties: {
    commit: { type: 'string' },
    at: { type: 'string' },
    backup: { type: 'string' },
    // sync() risponde { commit, at, backup } oppure { error } (mai throw).
    // Con error può arrivare detail (stderr di git / script) e, per
    // `local-changes`, gli elenchi blocking/already.
    error: { type: 'string' },
    detail: { type: 'string' },
    blocking: { type: 'array', items: { type: 'string' } },
    already: { type: 'array', items: { type: 'string' } },
  },
  additionalProperties: false,
} as const;

export const syncStatusDefinition = {
  id: 'mind-sync-status',
  methods: {
    status: { input: statusInputSchema, output: statusOutputSchema },
    sync: { input: syncInputSchema, output: syncOutputSchema },
  },
  events: {},
} as const;
