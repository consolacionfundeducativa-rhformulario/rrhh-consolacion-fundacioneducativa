/**
 * Réplica local de la tabla `candidates`: resumen + ficha completa ya reparada (autoHeal).
 *
 * Cómo carga los datos:
 *  1. Al abrir la aplicación lee la réplica guardada en IndexedDB y la entrega al instante.
 *  2. En segundo plano descarga el índice `id, updated_at` (pocos KB) y lo compara con la réplica:
 *     solo pide las filas nuevas o modificadas y quita las borradas.
 *  3. Sin réplica (primer uso) descarga todo en páginas paralelas y entrega cada página según
 *     llega, para que las cifras y la lista aparezcan enseguida.
 *  4. Los cambios en tiempo real y las escrituras de la propia aplicación mantienen la réplica
 *     al día.
 *
 * La aplicación se suscribe con `subscribeCandidateStore` y recibe siempre cambios incrementales
 * (`upserted` y `deletedIds`).
 */
import { Candidate, CandidateDetailed } from '../types';
import {
  CANDIDATE_ROW_COLUMNS,
  getSupabaseClient,
  mapSupabaseRowToCandidateDetailed,
  mapSupabaseRowToCandidateSummary,
  setCandidateDetailLookup,
  setCandidateWriteObserver,
} from './supabase';
import {
  CANDIDATES_STORE,
  META_STORE,
  idbDeleteMany,
  idbGet,
  idbGetAll,
  idbPutMany,
} from './localCache';
import { sortCandidatesByRegistrationDateDesc } from '../utils/candidateDateSort';

/** Súbela cuando cambie el mapeo o la reparación de fichas: obliga a recalcular la réplica. */
export const CANDIDATE_RECORD_VERSION = 2;

const PAGE_SIZE = 500;
const MAX_PARALLEL_REQUESTS = 8;
const IDS_PER_REQUEST = 100;
/** Red de seguridad: una descarga completa al día por si alguna fila cambió sin tocar `updated_at`. */
const FULL_RESYNC_INTERVAL_MS = 24 * 60 * 60 * 1000;
const META_KEY = 'candidates';
const PERSIST_CHUNK = 250;

export interface CandidateRecord {
  id: string;
  updatedAt: string | null;
  createdAt: string | null;
  v: number;
  summary: Candidate;
  detailed: CandidateDetailed;
}

export type CandidateChangeSource = 'sync' | 'realtime';

export interface CandidateStoreChange {
  source: CandidateChangeSource;
  upserted: CandidateRecord[];
  deletedIds: string[];
}

export interface CandidateSyncResult {
  mode: 'full' | 'delta';
  changed: number;
  deleted: number;
  total: number;
}

interface CandidatesMeta {
  lastSyncAt: number;
  lastFullSyncAt: number;
  count: number;
}

type Listener = (change: CandidateStoreChange) => void;

const records = new Map<string, CandidateRecord>();
const listeners = new Set<Listener>();
let localLoad: Promise<void> | null = null;
let inFlightSync: Promise<CandidateSyncResult> | null = null;

// ----------------------------------------------------------------------------
// Utilidades
// ----------------------------------------------------------------------------

const yieldToMain = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

function emit(change: CandidateStoreChange): void {
  if (change.upserted.length === 0 && change.deletedIds.length === 0) return;
  listeners.forEach((listener) => {
    try {
      listener(change);
    } catch (error) {
      console.error('[candidateStore] Error en un suscriptor', error);
    }
  });
}

function applyToMemory(upserted: CandidateRecord[], deletedIds: string[]): void {
  for (const record of upserted) records.set(record.id, record);
  for (const id of deletedIds) records.delete(id);
}

export function buildCandidateRecord(row: any): CandidateRecord {
  return {
    id: row.id,
    updatedAt: row.updated_at ?? null,
    createdAt: row.created_at ?? null,
    v: CANDIDATE_RECORD_VERSION,
    summary: mapSupabaseRowToCandidateSummary(row),
    detailed: mapSupabaseRowToCandidateDetailed(row),
  };
}

/** Convierte filas en registros cediendo el hilo cada ~12 ms para no congelar la interfaz. */
async function buildRecordsInSlices(rows: any[]): Promise<CandidateRecord[]> {
  const built: CandidateRecord[] = [];
  let sliceStart = performance.now();
  for (const row of rows) {
    if (!row?.id) continue;
    built.push(buildCandidateRecord(row));
    if (performance.now() - sliceStart > 12) {
      await yieldToMain();
      sliceStart = performance.now();
    }
  }
  return built;
}

async function persistRecords(upserted: CandidateRecord[], deletedIds: string[] = []): Promise<void> {
  for (let i = 0; i < upserted.length; i += PERSIST_CHUNK) {
    await idbPutMany(CANDIDATES_STORE, upserted.slice(i, i + PERSIST_CHUNK));
    if (i + PERSIST_CHUNK < upserted.length) await yieldToMain();
  }
  if (deletedIds.length > 0) await idbDeleteMany(CANDIDATES_STORE, deletedIds);
}

const readMeta = () => idbGet<CandidatesMeta>(META_STORE, META_KEY);
const writeMeta = (meta: CandidatesMeta) => idbPutMany(META_STORE, [meta], META_KEY);

function requireClient() {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase no está configurado. Define VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.');
  }
  return client;
}

// ----------------------------------------------------------------------------
// Descarga en paralelo
// ----------------------------------------------------------------------------

async function fetchPage(
  columns: string,
  pageIndex: number,
  attempt = 0
): Promise<{ rows: any[]; total: number | null }> {
  const from = pageIndex * PAGE_SIZE;
  // La primera página pide también el total de filas, para comprobar que no falta ninguna.
  const { data, error, count } = await requireClient()
    .from('candidates')
    .select(columns, pageIndex === 0 ? { count: 'exact' } : undefined)
    .order('id', { ascending: true })
    .range(from, from + PAGE_SIZE - 1);
  if (error) {
    if (attempt < 2) {
      await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)));
      return fetchPage(columns, pageIndex, attempt + 1);
    }
    throw new Error(`Error al cargar candidatos desde Supabase: ${error.message}`);
  }
  return { rows: (data as any[]) ?? [], total: typeof count === 'number' ? count : null };
}

/**
 * Descarga todas las filas en páginas de 500, varias a la vez. Empieza con las páginas que
 * caben en `expectedRows` (+1) y, si la última llega llena, pide otra tanda en paralelo.
 * Cada página se entrega a `onPage` en cuanto llega.
 *
 * `complete` indica si llegaron al menos tantas filas como decía el servidor: si no (una fila
 * borrada a mitad de descarga, un límite de filas distinto en el servidor…), quien llama no debe
 * dar por borradas las filas que no ha visto.
 */
async function fetchAllPages(
  columns: string,
  expectedRows: number,
  onPage?: (rows: any[]) => Promise<void> | void
): Promise<{ rows: any[]; complete: boolean }> {
  const collected: any[] = [];
  const pageHandlers: Promise<void>[] = [];
  let firstPage = 0;
  let pagesInRound = Math.max(1, Math.ceil(expectedRows / PAGE_SIZE) + 1);
  let serverTotal: number | null = null;

  for (;;) {
    const results: any[][] = new Array(pagesInRound);
    let cursor = 0;
    const worker = async () => {
      while (cursor < pagesInRound) {
        const slot = cursor++;
        const page = await fetchPage(columns, firstPage + slot);
        if (page.total !== null) serverTotal = page.total;
        results[slot] = page.rows;
        if (onPage && page.rows.length > 0) pageHandlers.push(Promise.resolve(onPage(page.rows)));
      }
    };
    await Promise.all(
      Array.from({ length: Math.min(MAX_PARALLEL_REQUESTS, pagesInRound) }, () => worker())
    );
    for (const rows of results) collected.push(...rows);
    const last = results[results.length - 1];
    if (!last || last.length < PAGE_SIZE) break;
    firstPage += pagesInRound;
    pagesInRound = MAX_PARALLEL_REQUESTS;
  }

  await Promise.all(pageHandlers);
  // Una inserción durante la descarga puede desplazar filas entre páginas: deduplicamos.
  const seen = new Set<string>();
  const rows = collected.filter((row) => {
    if (!row?.id || seen.has(row.id)) return false;
    seen.add(row.id);
    return true;
  });
  return { rows, complete: serverTotal === null || rows.length >= serverTotal };
}

async function fetchRowsByIds(ids: string[]): Promise<any[]> {
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += IDS_PER_REQUEST) chunks.push(ids.slice(i, i + IDS_PER_REQUEST));
  const rows: any[] = [];
  let cursor = 0;
  const worker = async () => {
    while (cursor < chunks.length) {
      const chunk = chunks[cursor++];
      const { data, error } = await requireClient()
        .from('candidates')
        .select(CANDIDATE_ROW_COLUMNS)
        .in('id', chunk);
      if (error) throw new Error(`Error al cargar candidatos desde Supabase: ${error.message}`);
      rows.push(...((data as any[]) ?? []));
    }
  };
  await Promise.all(Array.from({ length: Math.min(MAX_PARALLEL_REQUESTS, chunks.length) }, () => worker()));
  return rows;
}

// ----------------------------------------------------------------------------
// Sincronización
// ----------------------------------------------------------------------------

async function runFullSync(meta: CandidatesMeta | undefined): Promise<CandidateSyncResult> {
  const startedAt = Date.now();
  const expected = Math.max(records.size, meta?.count ?? 0, PAGE_SIZE * (MAX_PARALLEL_REQUESTS - 1));
  const received = new Set<string>();
  const upserted: CandidateRecord[] = [];

  const { complete } = await fetchAllPages(CANDIDATE_ROW_COLUMNS, expected, async (rows) => {
    const built = await buildRecordsInSlices(rows);
    built.forEach((record) => received.add(record.id));
    upserted.push(...built);
    applyToMemory(built, []);
    emit({ source: 'sync', upserted: built, deletedIds: [] });
  });

  // Solo damos por borrado lo que falta si la descarga ha sido completa.
  const deletedIds = complete ? Array.from(records.keys()).filter((id) => !received.has(id)) : [];
  applyToMemory([], deletedIds);
  emit({ source: 'sync', upserted: [], deletedIds });

  await persistRecords(upserted, deletedIds);
  await writeMeta({
    lastSyncAt: startedAt,
    // Si faltó algo, la próxima sincronización vuelve a ser completa.
    lastFullSyncAt: complete ? startedAt : meta?.lastFullSyncAt ?? 0,
    count: received.size,
  });
  return { mode: 'full', changed: upserted.length, deleted: deletedIds.length, total: received.size };
}

async function runDeltaSync(meta: CandidatesMeta): Promise<CandidateSyncResult> {
  const startedAt = Date.now();
  const { rows: index, complete } = await fetchAllPages('id,updated_at', records.size);

  const serverIds = new Set<string>();
  const changedIds: string[] = [];
  for (const row of index) {
    serverIds.add(row.id);
    const known = records.get(row.id);
    if (
      !known ||
      known.v !== CANDIDATE_RECORD_VERSION ||
      (known.updatedAt ?? null) !== (row.updated_at ?? null)
    ) {
      changedIds.push(row.id);
    }
  }
  const deletedIds = complete ? Array.from(records.keys()).filter((id) => !serverIds.has(id)) : [];

  // Si ha cambiado casi todo, sale más a cuenta la descarga completa.
  if (changedIds.length > Math.max(300, index.length / 2)) {
    return runFullSync(meta);
  }

  const rows = changedIds.length > 0 ? await fetchRowsByIds(changedIds) : [];
  const upserted = await buildRecordsInSlices(rows);
  applyToMemory(upserted, deletedIds);
  emit({ source: 'sync', upserted, deletedIds });

  await persistRecords(upserted, deletedIds);
  await writeMeta({ lastSyncAt: startedAt, lastFullSyncAt: meta.lastFullSyncAt, count: serverIds.size });
  return { mode: 'delta', changed: upserted.length, deleted: deletedIds.length, total: serverIds.size };
}

// ----------------------------------------------------------------------------
// API pública
// ----------------------------------------------------------------------------

/** Se suscribe a los cambios de la réplica. Devuelve la función para darse de baja. */
export function subscribeCandidateStore(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getCandidateRecord(id: string): CandidateRecord | undefined {
  return records.get(id);
}

export function getCandidateRecordCount(): number {
  return records.size;
}

/** Todos los registros en memoria (réplica local + lo sincronizado en esta sesión). */
export function getAllCandidateRecords(): CandidateRecord[] {
  return Array.from(records.values());
}

/**
 * Carga en memoria la réplica guardada en el navegador (una sola vez). No avisa a los
 * suscriptores: quien la espere lee después `getAllCandidateRecords()`. Se lanza en cuanto se
 * importa el módulo para ganar tiempo mientras React arranca.
 */
export function loadLocalCandidates(): Promise<void> {
  if (!localLoad) {
    localLoad = (async () => {
      const stored = await idbGetAll<CandidateRecord>(CANDIDATES_STORE);
      const valid = stored.filter(
        (record) => record?.id && record.summary && record.detailed && !records.has(record.id)
      );
      applyToMemory(valid, []);
    })().catch((error) => {
      console.error('[candidateStore] No se pudo leer la caché local', error);
    });
  }
  return localLoad;
}

/**
 * Sincroniza la réplica con Supabase: completa la primera vez (o una vez al día) y por
 * diferencias el resto. Si ya hay una sincronización en curso, devuelve esa misma.
 */
export function syncCandidates(options?: { full?: boolean }): Promise<CandidateSyncResult> {
  if (inFlightSync) return inFlightSync;
  inFlightSync = (async () => {
    await loadLocalCandidates();
    const meta = await readMeta();
    const needsFull =
      options?.full ||
      records.size === 0 ||
      !meta ||
      Date.now() - meta.lastFullSyncAt > FULL_RESYNC_INTERVAL_MS;
    return needsFull ? runFullSync(meta) : runDeltaSync(meta!);
  })().finally(() => {
    inFlightSync = null;
  });
  return inFlightSync;
}

/** Devuelve todos los candidatos al día (réplica + cambios del servidor). */
export async function getFreshCandidateDataset(): Promise<{
  candidates: Candidate[];
  detailedMap: Record<string, CandidateDetailed>;
}> {
  await syncCandidates();
  const candidates: Candidate[] = [];
  const detailedMap: Record<string, CandidateDetailed> = {};
  records.forEach((record) => {
    candidates.push(record.summary);
    detailedMap[record.id] = record.detailed;
  });
  return { candidates: sortCandidatesByRegistrationDateDesc(candidates), detailedMap };
}

/** Aplica una fila recibida del servidor (tiempo real o lectura individual). */
export function applyServerCandidateRow(row: any): CandidateRecord | null {
  if (!row?.id) return null;
  const record = buildCandidateRecord(row);
  applyToMemory([record], []);
  emit({ source: 'realtime', upserted: [record], deletedIds: [] });
  void persistRecords([record]);
  return record;
}

/** Descarga y aplica una fila concreta (cuando el aviso en tiempo real llega incompleto). */
export async function refreshCandidateRecord(id: string): Promise<CandidateRecord | null> {
  const rows = await fetchRowsByIds([id]);
  if (rows.length === 0) {
    removeCandidateRecords([id]);
    return null;
  }
  return applyServerCandidateRow(rows[0]);
}

export function removeCandidateRecords(ids: string[]): void {
  const present = ids.filter((id) => records.has(id));
  if (present.length === 0) return;
  applyToMemory([], present);
  emit({ source: 'realtime', upserted: [], deletedIds: present });
  void persistRecords([], present);
}

// ----------------------------------------------------------------------------
// Integración con las escrituras de supabase.ts
// ----------------------------------------------------------------------------

// Las fichas ya cargadas sirven también a las lecturas por id de supabase.ts.
setCandidateDetailLookup((id) => records.get(id)?.detailed);

// Cada escritura correcta de la aplicación actualiza la réplica (sin avisar a los suscriptores:
// la aplicación ya ha actualizado su estado; el eco en tiempo real lo confirmará).
setCandidateWriteObserver(({ upsertedRows, deletedIds }) => {
  if (deletedIds.length > 0) {
    applyToMemory([], deletedIds);
    void persistRecords([], deletedIds);
  }
  if (upsertedRows.length === 0) return;
  const updated: CandidateRecord[] = [];
  for (const row of upsertedRows) {
    if (!row?.id) continue;
    const previous = records.get(row.id);
    const merged = { created_at: previous?.createdAt ?? null, ...row };
    if (row.detailed === undefined) {
      // Guardado solo del resumen: conservamos la ficha que ya teníamos. Sin ficha previa no
      // podemos reconstruir el registro; la próxima sincronización lo descargará.
      if (!previous) continue;
      updated.push({
        ...previous,
        updatedAt: row.updated_at ?? previous.updatedAt,
        summary: mapSupabaseRowToCandidateSummary(merged),
      });
    } else {
      updated.push(buildCandidateRecord(merged));
    }
  }
  applyToMemory(updated, []);
  void persistRecords(updated);
});

if (typeof window !== 'undefined') {
  void loadLocalCandidates();
}
