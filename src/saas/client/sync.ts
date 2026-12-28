/**
 * eWebCity Edu SaaS — workspace sync.
 *
 * The school app keeps working against fast local browser storage (Dexie tables, a key-value store and
 * localStorage). This module makes the server the source of truth:
 *  - on sign-in the whole school workspace is downloaded into storage that belongs to that school only;
 *  - every change is queued, saved to a durable outbox and pushed to the server within about a second;
 *  - an outbox left over from a closed tab is pushed before the next download.
 */
import { createStore, get as idbGet, set as idbSet, del as idbDel, keys as idbKeys, clear as idbClear, setMany, type UseStore } from 'idb-keyval';
import { encodeValue, decodeValue } from './codec';
import { saasApi, saasContext, getTenantStorageNamespace, SaasApiError } from './context';

// ---------------------------------------------------------------- status & events
export type SyncStatus = 'idle' | 'saving' | 'error' | 'blocked';
export interface SyncState {
  status: SyncStatus;
  pending: number;
  lastSavedAt: Date | null;
  message: string | null;
  blockedCode: string | null;
}
const syncState: SyncState = { status: 'idle', pending: 0, lastSavedAt: null, message: null, blockedCode: null };
const listeners = new Set<(s: SyncState) => void>();
function emit() {
  const snapshot = { ...syncState };
  listeners.forEach((l) => l(snapshot));
}
export function subscribeSync(fn: (s: SyncState) => void): () => void {
  listeners.add(fn);
  fn({ ...syncState });
  return () => listeners.delete(fn);
}
export function getSyncState(): SyncState {
  return { ...syncState };
}

// ---------------------------------------------------------------- stores
let kvStore: UseStore | null = null;
let outboxStore: UseStore | null = null;
function ns() { return getTenantStorageNamespace(); }
export function getKvStore(): UseStore {
  if (!kvStore) kvStore = createStore(`ewc-kv-${ns()}`, 'kv');
  return kvStore;
}
function getOutboxStore(): UseStore {
  if (!outboxStore) outboxStore = createStore(`ewc-outbox-${ns()}`, 'outbox');
  return outboxStore;
}

const syncEnabled = () => saasContext.isSchoolSession;
let suppress = 0; // > 0 while downloading the workspace, so hydration writes are not pushed back
export const isSyncSuppressed = () => suppress > 0;

// ---------------------------------------------------------------- queue
type Op =
  | { type: 'kv'; key: string; value: unknown }
  | { type: 'row'; tbl: string; key: string; data: unknown }
  | { type: 'clear'; tbl: string };

const pendingKv = new Map<string, unknown>(); // raw values (encoded at flush time)
const pendingRows = new Map<string, { tbl: string; key: string; data: unknown }>();
const pendingClears = new Set<string>();
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let flushing: Promise<void> | null = null;
let retryDelay = 2000;

function pendingCount() {
  return pendingKv.size + pendingRows.size + pendingClears.size;
}

function enqueue(op: Op) {
  if (!syncEnabled() || suppress > 0) return;
  if (op.type === 'kv') pendingKv.set(op.key, op.value);
  else if (op.type === 'row') pendingRows.set(`${op.tbl}\u0000${op.key}`, { tbl: op.tbl, key: op.key, data: op.data });
  else {
    pendingClears.add(op.tbl);
    for (const k of Array.from(pendingRows.keys())) if (k.startsWith(`${op.tbl}\u0000`)) pendingRows.delete(k);
  }
  syncState.pending = pendingCount();
  if (syncState.status !== 'blocked') syncState.status = 'saving';
  emit();
  scheduleFlush(800);
}

function scheduleFlush(ms: number) {
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = setTimeout(() => { flushTimer = null; void flushNow(); }, ms);
}

// Large persisted app-state blobs (zustand: '{"state":{...},"version":n}') are split per top-level field,
// and only fields that changed since the last save are sent. This keeps each save small for big schools.
const SPLIT_MARK = '::state.';
const SPLIT_META = '::meta';
const lastFieldJson = new Map<string, Map<string, string>>();

function trySplitStateBlob(key: string, value: unknown): Array<{ key: string; value: unknown }> | null {
  if (typeof value !== 'string' || value.length < 20000 || !value.startsWith('{"state":')) return null;
  let parsed: any;
  try { parsed = JSON.parse(value); } catch { return null; }
  if (!parsed || typeof parsed.state !== 'object' || parsed.state === null) return null;
  const prev = lastFieldJson.get(key) || new Map<string, string>();
  const next = new Map<string, string>();
  const ops: Array<{ key: string; value: unknown }> = [];
  for (const [field, fieldValue] of Object.entries(parsed.state)) {
    const json = JSON.stringify(fieldValue ?? null);
    next.set(field, json);
    if (prev.get(field) !== json) ops.push({ key: `${key}${SPLIT_MARK}${field}`, value: fieldValue ?? null });
  }
  for (const field of prev.keys()) if (!next.has(field)) ops.push({ key: `${key}${SPLIT_MARK}${field}`, value: null });
  const metaJson = JSON.stringify({ version: parsed.version ?? 0, fields: Array.from(next.keys()) });
  if (prev.get(SPLIT_META) !== metaJson) ops.push({ key: `${key}${SPLIT_META}`, value: JSON.parse(metaJson) });
  next.set(SPLIT_META, metaJson);
  if (!lastFieldJson.has(key)) ops.push({ key, value: null }); // drop any old single-blob copy on the server
  lastFieldJson.set(key, next);
  return ops;
}

/** Rebuilds split app-state blobs after download and remembers what the server already has. */
function joinSplitBlobs(kv: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const groups = new Map<string, { meta?: any; fields: Record<string, unknown> }>();
  for (const [k, v] of Object.entries(kv)) {
    const mi = k.indexOf(SPLIT_MARK);
    if (mi > 0) {
      const base = k.slice(0, mi);
      const g = groups.get(base) || { fields: {} };
      g.fields[k.slice(mi + SPLIT_MARK.length)] = v;
      groups.set(base, g);
    } else if (k.endsWith(SPLIT_META)) {
      const base = k.slice(0, -SPLIT_META.length);
      const g = groups.get(base) || { fields: {} };
      g.meta = v;
      groups.set(base, g);
    } else {
      out[k] = v;
    }
  }
  for (const [base, g] of groups) {
    const state: Record<string, unknown> = {};
    const order: string[] = Array.isArray(g.meta?.fields) ? g.meta.fields : Object.keys(g.fields);
    const remembered = new Map<string, string>();
    for (const f of order) {
      if (f in g.fields) { state[f] = g.fields[f]; remembered.set(f, JSON.stringify(g.fields[f] ?? null)); }
    }
    const version = g.meta?.version ?? 0;
    remembered.set(SPLIT_META, JSON.stringify({ version, fields: Object.keys(state) }));
    lastFieldJson.set(base, remembered);
    out[base] = JSON.stringify({ state, version });
  }
  return out;
}

async function buildBatch() {
  const kv: Array<{ key: string; value: unknown }> = [];
  for (const [key, value] of pendingKv) {
    const split = value === undefined ? null : trySplitStateBlob(key, value);
    if (split) { kv.push(...split); continue; }
    if (value === undefined && lastFieldJson.has(key)) {
      for (const f of lastFieldJson.get(key)!.keys()) kv.push({ key: f === SPLIT_META ? `${key}${SPLIT_META}` : `${key}${SPLIT_MARK}${f}`, value: null });
      lastFieldJson.delete(key);
    }
    kv.push({ key, value: value === undefined ? null : await encodeValue(value) });
  }
  const rows: Array<{ tbl: string; key: string; data: unknown }> = [];
  for (const r of pendingRows.values()) rows.push({ tbl: r.tbl, key: r.key, data: r.data === null ? null : await encodeValue(r.data) });
  const clear = Array.from(pendingClears);
  pendingKv.clear();
  pendingRows.clear();
  pendingClears.clear();
  return { kv, rows, clear };
}

type Batch = Awaited<ReturnType<typeof buildBatch>>;

async function saveOutbox(batch: Batch) {
  const existing = ((await idbGet('batches', getOutboxStore())) as Batch[] | undefined) || [];
  existing.push(batch);
  await idbSet('batches', existing, getOutboxStore());
}

/** Changes the server refused because the signed-in role is not allowed to make them. */
let lastDenied: { count: number; reason: string } | null = null;
function noteDenied(res: any) {
  if (res && res.deniedCount > 0) lastDenied = { count: (lastDenied?.count || 0) + res.deniedCount, reason: res.denied?.[0]?.reason || 'Your role does not allow this change.' };
}

async function sendBatch(batch: Batch) {
  // Split very large batches so a single request stays well under the server limit.
  const MAX = 20 * 1024 * 1024;
  const size = JSON.stringify(batch).length;
  if (size <= MAX || batch.rows.length + batch.kv.length <= 1) {
    noteDenied(await saasApi('/sync/push', { body: batch }));
    return;
  }
  await saasApi('/sync/push', { body: { kv: [], rows: [], clear: batch.clear } });
  let chunk: Batch = { kv: [], rows: [], clear: [] };
  let chunkSize = 0;
  const push = async () => {
    if (chunk.kv.length || chunk.rows.length) noteDenied(await saasApi('/sync/push', { body: chunk }));
    chunk = { kv: [], rows: [], clear: [] };
    chunkSize = 0;
  };
  for (const item of batch.kv) {
    const s = JSON.stringify(item).length;
    if (chunkSize + s > MAX) await push();
    chunk.kv.push(item); chunkSize += s;
  }
  for (const item of batch.rows) {
    const s = JSON.stringify(item).length;
    if (chunkSize + s > MAX) await push();
    chunk.rows.push(item); chunkSize += s;
  }
  await push();
}

export function flushNow(): Promise<void> {
  if (flushing) return flushing.then(() => (pendingCount() ? flushNow() : undefined));
  if (!pendingCount()) return Promise.resolve();
  flushing = (async () => {
    const batch = await buildBatch();
    await saveOutbox(batch).catch(() => {});
    try {
      await drainOutbox();
      retryDelay = 2000;
      if (lastDenied) {
        // The server refused part of the save. Say so plainly instead of showing "saved".
        syncState.status = 'blocked';
        syncState.blockedCode = 'ACCESS_DENIED';
        syncState.message = `${lastDenied.count} change${lastDenied.count === 1 ? ' was' : 's were'} not saved. ${lastDenied.reason} Reload the page to see the stored records.`;
        lastDenied = null;
      } else {
        syncState.status = pendingCount() ? 'saving' : 'idle';
        syncState.message = null;
        syncState.blockedCode = null;
        syncState.lastSavedAt = new Date();
      }
    } catch (err: any) {
      if (err instanceof SaasApiError && err.status === 402) {
        syncState.status = 'blocked';
        syncState.blockedCode = err.code || 'SUBSCRIPTION_INACTIVE';
        syncState.message = err.message;
        // Plan-limit rejections are dropped from the outbox so they don't block later saves.
        if (err.code === 'PLAN_LIMIT') { await idbDel('batches', getOutboxStore()).catch(() => {}); lastFieldJson.clear(); }
      } else if (err instanceof SaasApiError && err.status === 401) {
        syncState.status = 'error';
        syncState.message = 'Your session has ended. Please sign in again — unsaved changes are kept on this device.';
      } else {
        syncState.status = 'error';
        syncState.message = 'Offline or server unreachable. Changes are kept on this device and will be retried.';
        scheduleFlush(retryDelay);
        retryDelay = Math.min(retryDelay * 2, 60000);
      }
    } finally {
      syncState.pending = pendingCount();
      emit();
    }
  })().finally(() => { flushing = null; });
  return flushing;
}

/** Pushes every saved outbox batch, oldest first. Throws if the server rejects one. */
export async function drainOutbox(): Promise<void> {
  const store = getOutboxStore();
  let batches = ((await idbGet('batches', store)) as Batch[] | undefined) || [];
  while (batches.length) {
    await sendBatch(batches[0]);
    batches = batches.slice(1);
    if (batches.length) await idbSet('batches', batches, store);
    else await idbDel('batches', store);
  }
}

export function hasUnsavedChanges(): boolean {
  return pendingCount() > 0 || flushing !== null || syncState.status === 'error';
}

// ---------------------------------------------------------------- key-value API (replaces direct idb-keyval use)
export async function kvGet<T = any>(key: IDBValidKey): Promise<T | undefined> {
  return idbGet<T>(key, getKvStore());
}
export async function kvSet(key: IDBValidKey, value: unknown): Promise<void> {
  await idbSet(key, value, getKvStore());
  enqueue({ type: 'kv', key: String(key), value });
}
export async function kvDel(key: IDBValidKey): Promise<void> {
  await idbDel(key, getKvStore());
  enqueue({ type: 'kv', key: String(key), value: undefined });
}
export async function kvKeys(): Promise<IDBValidKey[]> {
  return idbKeys(getKvStore());
}

// ---------------------------------------------------------------- localStorage mirror
const LS_PREFIX = 'ls:';
const LS_LOCAL_ONLY = (key: string) => key.startsWith('ewc-saas') || key === 'sessionToken' || key.startsWith('debug');
let lsPatched = false;
let lsOriginal: { setItem: Storage['setItem']; removeItem: Storage['removeItem']; clear: Storage['clear'] } | null = null;

export function installLocalStorageMirror(): void {
  if (lsPatched || typeof window === 'undefined' || !window.localStorage) return;
  lsPatched = true;
  const proto = Storage.prototype;
  lsOriginal = { setItem: proto.setItem, removeItem: proto.removeItem, clear: proto.clear };
  const orig = lsOriginal;
  proto.setItem = function (this: Storage, key: string, value: string) {
    orig.setItem.call(this, key, value);
    if (this === window.localStorage && !LS_LOCAL_ONLY(key)) enqueue({ type: 'kv', key: LS_PREFIX + key, value: String(value) });
  };
  proto.removeItem = function (this: Storage, key: string) {
    orig.removeItem.call(this, key);
    if (this === window.localStorage && !LS_LOCAL_ONLY(key)) enqueue({ type: 'kv', key: LS_PREFIX + key, value: undefined });
  };
  proto.clear = function (this: Storage) {
    if (this === window.localStorage) {
      const keys: string[] = [];
      for (let i = 0; i < this.length; i++) { const k = this.key(i); if (k && !LS_LOCAL_ONLY(k)) keys.push(k); }
      orig.clear.call(this);
      keys.forEach((k) => enqueue({ type: 'kv', key: LS_PREFIX + k, value: undefined }));
      return;
    }
    orig.clear.call(this);
  };
}

function hydrateLocalStorage(kv: Record<string, unknown>) {
  const ls = window.localStorage;
  const set = (lsOriginal?.setItem || Storage.prototype.setItem).bind(ls);
  const remove = (lsOriginal?.removeItem || Storage.prototype.removeItem).bind(ls);
  const toRemove: string[] = [];
  for (let i = 0; i < ls.length; i++) { const k = ls.key(i); if (k && !LS_LOCAL_ONLY(k)) toRemove.push(k); }
  toRemove.forEach((k) => remove(k));
  for (const [key, value] of Object.entries(kv)) {
    if (!key.startsWith(LS_PREFIX)) continue;
    try { set(key.slice(LS_PREFIX.length), typeof value === 'string' ? value : JSON.stringify(value)); } catch { /* quota */ }
  }
}

// ---------------------------------------------------------------- Dexie middleware
function rowKeyToString(key: unknown): string {
  if (typeof key === 'string') return key;
  if (typeof key === 'number') return String(key);
  return JSON.stringify(key);
}

/** Dexie DBCore middleware that queues every write for the server. */
export const dexieSyncMiddleware = {
  stack: 'dbcore' as const,
  name: 'ewcSaasSync',
  create(down: any) {
    return {
      ...down,
      table(tableName: string) {
        const downTable = down.table(tableName);
        const pk = downTable.schema?.primaryKey;
        return {
          ...downTable,
          async mutate(req: any) {
            const res = await downTable.mutate(req);
            if (!syncEnabled() || suppress > 0) return res;
            try {
              if (req.type === 'add' || req.type === 'put') {
                const keys: unknown[] = res.results || req.keys || [];
                req.values.forEach((v: unknown, i: number) => {
                  let key = keys[i];
                  if ((key === undefined || key === null) && pk?.keyPath && v && typeof v === 'object') {
                    key = (v as any)[pk.keyPath as string];
                  }
                  if (key === undefined || key === null) return;
                  if (res.failures && res.failures[i]) return;
                  enqueue({ type: 'row', tbl: tableName, key: rowKeyToString(key), data: v });
                });
              } else if (req.type === 'delete') {
                (req.keys || []).forEach((k: unknown) => enqueue({ type: 'row', tbl: tableName, key: rowKeyToString(k), data: null }));
              } else if (req.type === 'deleteRange') {
                if (req.range?.type === 3 /* Any */) enqueue({ type: 'clear', tbl: tableName });
                else scheduleTableSnapshot(tableName);
              }
            } catch (e) {
              console.warn('[SaaS sync] could not queue change for', tableName, e);
            }
            return res;
          },
        };
      },
    };
  },
};

let dexieRef: any = null;
export function registerDexie(db: any) { dexieRef = db; }
const snapshotTimers = new Map<string, ReturnType<typeof setTimeout>>();
function scheduleTableSnapshot(tbl: string) {
  if (snapshotTimers.has(tbl)) clearTimeout(snapshotTimers.get(tbl)!);
  snapshotTimers.set(tbl, setTimeout(async () => {
    snapshotTimers.delete(tbl);
    if (!dexieRef) return;
    const table = dexieRef.table(tbl);
    const pkPath = table.schema.primKey.keyPath;
    const all = await table.toArray();
    enqueue({ type: 'clear', tbl });
    for (const row of all) {
      const key = typeof pkPath === 'string' ? row[pkPath] : Array.isArray(pkPath) ? pkPath.map((p: string) => row[p]) : undefined;
      if (key !== undefined) enqueue({ type: 'row', tbl, key: rowKeyToString(key), data: row });
    }
  }, 300));
}

// ---------------------------------------------------------------- download (hydrate)
export interface PulledWorkspace {
  kv: Record<string, unknown>;
  rows: Record<string, unknown[]>;
}

/** Downloads the workspace and writes it into this school's local storage (kv + localStorage now, Dexie later). */
export async function pullWorkspace(): Promise<PulledWorkspace> {
  const data = await saasApi<{ kv: Record<string, unknown>; rows: Record<string, unknown[]> }>('/sync/pull');
  data.kv = joinSplitBlobs(data.kv || {});
  suppress++;
  try {
    const store = getKvStore();
    await idbClear(store);
    const entries: [IDBValidKey, unknown][] = [];
    for (const [key, value] of Object.entries(data.kv || {})) {
      if (key.startsWith(LS_PREFIX)) continue;
      entries.push([key, decodeValue(value)]);
    }
    if (entries.length) await setMany(entries, store);
    hydrateLocalStorage(data.kv || {});
  } finally {
    suppress--;
  }
  return { kv: data.kv || {}, rows: data.rows || {} };
}

/** Replaces every Dexie table with the server copy. Called once the school database is open. */
export async function hydrateDexie(db: any, rows: Record<string, unknown[]>): Promise<void> {
  suppress++;
  try {
    await db.open();
    for (const table of db.tables) {
      await table.clear();
      const list = rows[table.name];
      if (list && list.length) {
        const decoded = list.map((r) => decodeValue(r));
        for (let i = 0; i < decoded.length; i += 500) await table.bulkPut(decoded.slice(i, i + 500));
      }
    }
  } finally {
    suppress--;
  }
}

/** Reads a hint the server stored at sign-up (school name, country) for the setup wizard. */
export function readSignupHint(kv: Record<string, unknown>): { schoolName?: string; countryProfileId?: string; ownerName?: string; username?: string; email?: string; phone?: string } | null {
  const v = kv['saas:signup'];
  return v && typeof v === 'object' ? (v as any) : null;
}
