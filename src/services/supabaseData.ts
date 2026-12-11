import {
  SchoolRecord,
  INITIAL_SCHOOLS,
  FundacionSettings,
  INITIAL_FUNDACION_SETTINGS,
  GoogleIntegrationSettings,
  INITIAL_GOOGLE_SETTINGS,
  INITIAL_DROPDOWN_CATEGORY_LABELS,
  DropdownSettingsBundle,
  TaxonomyColorSetting,
  UserPermissionItem,
} from '../data/settingsMock';
import { Candidate, CandidateDetailed, VacancyItem, CalendarEvent, ArchiveRecordCandidate, ArchiveRecordVacancy, ComparativeReport, GoogleFormSyncLog } from '../types';
import {
  getSupabaseClient,
  fetchCandidateDetailedFromSupabase,
  fetchCandidatesDetailedBatchFromSupabase,
  fetchSchoolsFromSupabase,
  fetchVacanciesFromSupabase,
  invalidateCandidatesCache,
  saveCandidateToSupabase,
  deleteMultipleCandidatesFromSupabase,
  batchUpsertCandidatesToSupabase,
  saveVacancyToSupabase,
  deleteVacancyFromSupabase,
  saveSchoolToSupabase,
  deleteSchoolFromSupabase,
  upsertSchoolsToSupabase,
  upsertAppRecord,
  deleteAppRecord,
  deleteAppRecords,
  subscribeAppRecords,
  fetchGoogleFormSyncLogsFromSupabase,
  upsertGoogleFormSyncLogsToSupabase,
  deleteGoogleFormSyncLogsFromSupabase,
  FetchSyncLogsResult,
} from './supabase';
import {
  applyServerCandidateRow,
  refreshCandidateRecord,
  removeCandidateRecords,
  syncCandidates,
} from './candidateStore';

export { fetchCandidateDetailedFromSupabase, fetchCandidatesDetailedBatchFromSupabase };

export interface BatchImportProgress {
  total: number;
  processed: number;
  currentBatch: number;
  totalBatches: number;
  percentage: number;
  currentCandidateName?: string;
}

let tableChannelSeq = 0;

/** Lee una tabla y la vuelve a leer cuando cambia (agrupando ráfagas de cambios en una sola lectura). */
function subscribeTable<T>(table: string, read: () => Promise<T>, callback: (value: T) => void): () => void {
  let active = true;
  let timer = 0;
  const refresh = () => read().then((value) => { if (active) callback(value); }).catch((error) => console.error(`[Supabase] ${table}`, error));
  const scheduleRefresh = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => void refresh(), 300);
  };
  void refresh();
  const channel = getSupabaseClient()?.channel(`data-${table}-${++tableChannelSeq}`)
    .on('postgres_changes', { event: '*', schema: 'public', table }, scheduleRefresh).subscribe();
  return () => {
    active = false;
    window.clearTimeout(timer);
    if (channel) void getSupabaseClient()?.removeChannel(channel);
  };
}

export async function ensureSchoolsInitialized(): Promise<void> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase no está configurado.');
  const { data, error } = await client.from('schools').select('id').limit(1);
  if (error) throw new Error(`No se pudo comprobar el directorio de colegios en Supabase: ${error.message}`);
  if (!data?.length) await upsertSchoolsToSupabase(INITIAL_SCHOOLS);
}
export function subscribeSchools(callback: (schools: SchoolRecord[]) => void): () => void {
  return subscribeTable('schools', fetchSchoolsFromSupabase, callback);
}
export const saveSchool = saveSchoolToSupabase;
export const deleteSchool = deleteSchoolFromSupabase;

/**
 * Cambios en tiempo real de la tabla `candidates`. Cada aviso actualiza la réplica local
 * (candidateStore), que a su vez avisa a la aplicación. Si el aviso llega sin la fila completa,
 * se descarga solo esa fila; si llega sin identificador, se sincroniza por diferencias.
 */
export function subscribeCandidatesRealtime(): () => void {
  let active = true;
  let fallbackTimer = 0;

  const channel = getSupabaseClient()
    ?.channel(`data-candidates-rt-${++tableChannelSeq}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'candidates' }, (payload: any) => {
      if (!active) return;
      const eventType = payload?.eventType as 'INSERT' | 'UPDATE' | 'DELETE' | undefined;
      const newRow = payload?.new;
      const candidateId: string | undefined = newRow?.id || payload?.old?.id;

      if (!candidateId || !eventType) {
        window.clearTimeout(fallbackTimer);
        fallbackTimer = window.setTimeout(() => {
          if (active) void syncCandidates().catch((error) => console.error('[Supabase] candidates', error));
        }, 400);
        return;
      }

      invalidateCandidatesCache([candidateId]);
      if (eventType === 'DELETE') {
        removeCandidateRecords([candidateId]);
        return;
      }
      if (newRow && typeof newRow.name === 'string' && newRow.detailed !== undefined) {
        applyServerCandidateRow(newRow);
      } else {
        void refreshCandidateRecord(candidateId).catch((error) => console.error('[Supabase] candidates', error));
      }
    })
    .subscribe();

  return () => {
    active = false;
    window.clearTimeout(fallbackTimer);
    if (channel) void getSupabaseClient()?.removeChannel(channel);
  };
}

export const subscribeVacancies = (callback: (vacancies: VacancyItem[]) => void) => subscribeTable('vacancies', fetchVacanciesFromSupabase, callback);

export async function saveCandidate(candidate: Candidate, detailed?: CandidateDetailed, raw?: Record<string, any>): Promise<void> {
  await saveCandidateToSupabase(candidate, detailed, raw);
}
export const deleteCandidates = (ids: string[]) => deleteMultipleCandidatesFromSupabase(ids);
export const batchUpsertCandidates = batchUpsertCandidatesToSupabase;
export const saveVacancy = saveVacancyToSupabase;
export const deleteVacancy = deleteVacancyFromSupabase;

export const subscribeArchivedCandidates = (cb: (items: ArchiveRecordCandidate[]) => void) => subscribeAppRecords('archived_candidates', cb);
export const saveArchivedCandidate = (record: ArchiveRecordCandidate) => upsertAppRecord('archived_candidates', record);
export const deleteArchivedCandidate = (id: string) => deleteAppRecord('archived_candidates', id);
export const deleteArchivedCandidates = (ids: string[]) => deleteAppRecords('archived_candidates', ids);
export const subscribeArchivedVacancies = (cb: (items: ArchiveRecordVacancy[]) => void) => subscribeAppRecords('archived_vacancies', cb);
export const saveArchivedVacancy = (record: ArchiveRecordVacancy) => upsertAppRecord('archived_vacancies', record);
export const deleteArchivedVacancy = (id: string) => deleteAppRecord('archived_vacancies', id);
export const subscribeEvents = (cb: (items: CalendarEvent[]) => void) => subscribeAppRecords('events', cb);
export const saveEvent = (record: CalendarEvent) => upsertAppRecord('events', record);
export const deleteEvent = (id: string) => deleteAppRecord('events', id);
export const subscribeComparativeReports = (cb: (items: ComparativeReport[]) => void) => subscribeAppRecords('comparative_reports', cb);
export const saveComparativeReport = (record: ComparativeReport) => upsertAppRecord('comparative_reports', record);
export const deleteComparativeReport = (id: string) => deleteAppRecord('comparative_reports', id);
export const subscribeFundacionSettings = (cb: (value: FundacionSettings) => void) => {
  let lastRow: unknown;
  return subscribeAppRecords<FundacionSettings & { id: string }>('settings', (rows) => {
    const row = rows.find((r) => r.id === 'fundacion');
    // El registro de la fundación puede pesar cientos de KB (logo): solo se avisa si cambia.
    if (row && row === lastRow) return;
    lastRow = row;
    cb(row || INITIAL_FUNDACION_SETTINGS);
  });
};
export const saveFundacionSettingsRemote = (value: FundacionSettings) => upsertAppRecord('settings', { ...value, id: 'fundacion' });

/**
 * Suscripción a un ajuste que vive en `app_records` (y, por compatibilidad, también en la tabla
 * heredada `settings`). La primera entrega combina ambas fuentes con `onInitial`; los cambios
 * posteriores llegan por `onAppChange`. Todos los ajustes comparten una sola descarga y un solo
 * canal en tiempo real.
 */
function subscribeSettingWithLegacy<T>(
  id: string,
  onInitial: (appRow: T | null, legacyRow: T | null) => void,
  onAppChange: (appRow: T) => void
): () => void {
  let active = true;
  let legacyRow: T | null | undefined;
  let appRow: T | null | undefined;
  let initialSent = false;
  const maybeSendInitial = () => {
    if (!active || initialSent || legacyRow === undefined || appRow === undefined) return;
    initialSent = true;
    onInitial(appRow, legacyRow);
  };
  void readLegacySettingsRow<T>(id).then((row) => {
    legacyRow = row;
    maybeSendInitial();
  });
  const unsubscribe = subscribeAppRecords<T & { id: string }>('settings', (rows) => {
    const found = (rows.find((r) => r.id === id) as T | undefined) ?? null;
    if (!initialSent) {
      appRow = found;
      maybeSendInitial();
      return;
    }
    if (found && active) onAppChange(found);
  });
  return () => {
    active = false;
    unsubscribe();
  };
}

export const subscribeGoogleFormsSettings = (cb: (value: GoogleIntegrationSettings) => void) =>
  subscribeSettingWithLegacy<GoogleIntegrationSettings & { id?: string }>(
    'google_forms_config',
    (appRow, legacyRow) => {
      if (appRow || legacyRow) {
        cb({ ...INITIAL_GOOGLE_SETTINGS, ...(legacyRow || {}), ...(appRow || {}) });
      }
    },
    (appRow) => cb({ ...INITIAL_GOOGLE_SETTINGS, ...appRow })
  );

export const saveGoogleFormsSettingsRemote = async (value: GoogleIntegrationSettings): Promise<void> => {
  const payload = { ...value, id: 'google_forms_config' };
  const updatedAt = new Date().toISOString();
  let appRecordsOk = false;
  let appRecordsErr: unknown = null;
  try {
    await upsertAppRecord('settings', payload);
    appRecordsOk = true;
  } catch (err) {
    appRecordsErr = err;
  }
  const legacyOk = await writeLegacySettingsRow('google_forms_config', payload, updatedAt);
  if (!appRecordsOk && !legacyOk) {
    throw (
      appRecordsErr instanceof Error
        ? appRecordsErr
        : new Error('No se pudo guardar la configuración de Google Forms en Supabase.')
    );
  }
};

const LEGACY_SETTINGS_IDS = ['google_forms_config', 'dropdowns_config', 'taxonomies_config', 'users_access_config'];
let legacySettingsCache: { at: number; promise: Promise<Map<string, { data: any; updated_at: string | null }>> } | null = null;

/** Lee de una vez todos los ajustes de la tabla heredada `settings` (se reutiliza 10 s). */
function readAllLegacySettingsRows(): Promise<Map<string, { data: any; updated_at: string | null }>> {
  if (legacySettingsCache && Date.now() - legacySettingsCache.at < 10_000) return legacySettingsCache.promise;
  const client = getSupabaseClient();
  if (!client) return Promise.resolve(new Map());
  const promise = (async () => {
    const map = new Map<string, { data: any; updated_at: string | null }>();
    try {
      const { data, error } = await client
        .from('settings')
        .select('id, data, updated_at')
        .in('id', LEGACY_SETTINGS_IDS);
      if (!error) {
        for (const row of (data as any[]) || []) {
          if (row?.id) map.set(row.id, { data: row.data, updated_at: row.updated_at ?? null });
        }
      }
    } catch {
      // la tabla heredada es opcional
    }
    return map;
  })();
  legacySettingsCache = { at: Date.now(), promise };
  return promise;
}

async function readLegacySettingsRow<T>(id: string): Promise<T | null> {
  const row = (await readAllLegacySettingsRows()).get(id);
  if (!row?.data) return null;
  return {
    ...(row.data as Record<string, any>),
    updatedAt: (row.data as any)?.updatedAt || row.updated_at || undefined,
  } as T;
}

async function writeLegacySettingsRow(id: string, payload: Record<string, any>, updatedAt: string): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  try {
    const { error } = await client
      .from('settings')
      .upsert({ id, data: payload, updated_at: updatedAt }, { onConflict: 'id' });
    legacySettingsCache = null;
    return !error;
  } catch {
    return false;
  }
}

function pickNewerUpdatedAt(a?: string, b?: string): 'a' | 'b' {
  const ta = a ? Date.parse(a) : 0;
  const tb = b ? Date.parse(b) : 0;
  return tb > ta ? 'b' : 'a';
}

export const subscribeDropdownsSettings = (cb: (value: DropdownSettingsBundle) => void) => {
  let active = true;
  let lastEmittedKey = '';
  const emitIfValid = (candidate?: (DropdownSettingsBundle & { updatedAt?: string }) | null) => {
    if (!active || !candidate || !candidate.data) return;
    const key = `${candidate.updatedAt || ''}:${Object.keys(candidate.data).length}`;
    if (key && key === lastEmittedKey) return;
    lastEmittedKey = key;
    cb({
      data: candidate.data,
      labels: candidate.labels || INITIAL_DROPDOWN_CATEGORY_LABELS,
      updatedAt: candidate.updatedAt,
    });
  };

  return subscribeSettingWithLegacy<DropdownSettingsBundle & { updatedAt?: string }>(
    'dropdowns_config',
    (appRow, legacyRow) => {
      if (appRow && legacyRow) {
        emitIfValid(pickNewerUpdatedAt(appRow.updatedAt, legacyRow.updatedAt) === 'b' ? legacyRow : appRow);
      } else {
        emitIfValid(appRow || legacyRow);
      }
    },
    (appRow) => {
      if (appRow.data) emitIfValid(appRow);
    }
  );
};

export const saveDropdownsSettingsRemote = async (value: DropdownSettingsBundle): Promise<void> => {
  const updatedAt = value.updatedAt || new Date().toISOString();
  const payload = {
    id: 'dropdowns_config',
    data: value.data,
    labels: value.labels,
    updatedAt,
  };
  let appRecordsOk = false;
  let appRecordsErr: unknown = null;
  try {
    await upsertAppRecord('settings', payload);
    appRecordsOk = true;
  } catch (err) {
    appRecordsErr = err;
  }
  const legacyOk = await writeLegacySettingsRow('dropdowns_config', payload, updatedAt);
  if (!appRecordsOk && !legacyOk) {
    throw (appRecordsErr instanceof Error ? appRecordsErr : new Error('No se pudo guardar Tablas Maestras en Supabase.'));
  }
};

export const subscribeTaxonomiesSettings = (cb: (items: TaxonomyColorSetting[], updatedAt?: string) => void) => {
  let active = true;
  let lastEmittedKey = '';
  const emitIfValid = (candidate?: { items?: TaxonomyColorSetting[]; updatedAt?: string } | null) => {
    if (!active || !candidate || !Array.isArray(candidate.items) || candidate.items.length === 0) return;
    const key = `${candidate.updatedAt || ''}:${candidate.items.length}`;
    if (key && key === lastEmittedKey) return;
    lastEmittedKey = key;
    cb(candidate.items, candidate.updatedAt);
  };

  return subscribeSettingWithLegacy<{ items?: TaxonomyColorSetting[]; updatedAt?: string }>(
    'taxonomies_config',
    (appRow, legacyRow) => {
      if (appRow && legacyRow) {
        emitIfValid(pickNewerUpdatedAt(appRow.updatedAt, legacyRow.updatedAt) === 'b' ? legacyRow : appRow);
      } else {
        emitIfValid(appRow || legacyRow);
      }
    },
    (appRow) => {
      if (Array.isArray(appRow.items) && appRow.items.length > 0) emitIfValid(appRow);
    }
  );
};

export const saveTaxonomiesSettingsRemote = async (
  items: TaxonomyColorSetting[],
  updatedAt: string = new Date().toISOString()
): Promise<void> => {
  const payload = { id: 'taxonomies_config', items, updatedAt };
  let appRecordsOk = false;
  let appRecordsErr: unknown = null;
  try {
    await upsertAppRecord('settings', payload);
    appRecordsOk = true;
  } catch (err) {
    appRecordsErr = err;
  }
  const legacyOk = await writeLegacySettingsRow('taxonomies_config', payload, updatedAt);
  if (!appRecordsOk && !legacyOk) {
    throw (appRecordsErr instanceof Error ? appRecordsErr : new Error('No se pudieron guardar las taxonomías en Supabase.'));
  }
};

export const subscribeUsersAccessSettings = (cb: (items: UserPermissionItem[], updatedAt?: string) => void) => {
  let active = true;
  let lastEmittedKey = '';
  const emitIfValid = (candidate?: { items?: UserPermissionItem[]; updatedAt?: string } | null) => {
    if (!active || !candidate || !Array.isArray(candidate.items)) return;
    const key = `${candidate.updatedAt || ''}:${candidate.items.length}:${candidate.items.map((u) => `${u.id}:${u.activo}:${u.invitationStatus || ''}`).join(',')}`;
    if (key && key === lastEmittedKey) return;
    lastEmittedKey = key;
    cb(candidate.items, candidate.updatedAt);
  };

  return subscribeSettingWithLegacy<{ items?: UserPermissionItem[]; updatedAt?: string }>(
    'users_access_config',
    (appRow, legacyRow) => {
      if (appRow && legacyRow) {
        emitIfValid(pickNewerUpdatedAt(appRow.updatedAt, legacyRow.updatedAt) === 'b' ? legacyRow : appRow);
      } else {
        emitIfValid(appRow || legacyRow);
      }
    },
    (appRow) => {
      if (Array.isArray(appRow.items)) emitIfValid(appRow);
    }
  );
};

export const saveUsersAccessSettingsRemote = async (
  items: UserPermissionItem[],
  updatedAt: string = new Date().toISOString()
): Promise<void> => {
  const payload = { id: 'users_access_config', items, updatedAt };
  let appRecordsOk = false;
  let appRecordsErr: unknown = null;
  try {
    await upsertAppRecord('settings', payload);
    appRecordsOk = true;
  } catch (err) {
    appRecordsErr = err;
  }
  const legacyOk = await writeLegacySettingsRow('users_access_config', payload, updatedAt);
  if (!appRecordsOk && !legacyOk) {
    throw (appRecordsErr instanceof Error ? appRecordsErr : new Error('No se pudieron guardar los usuarios y permisos en Supabase.'));
  }
};

export const fetchGoogleFormSyncLogs = (limit = 150) => fetchGoogleFormSyncLogsFromSupabase(limit);
export const upsertGoogleFormSyncLogs = (logs: GoogleFormSyncLog[]) => upsertGoogleFormSyncLogsToSupabase(logs);
export const deleteGoogleFormSyncLogs = (ids: string[]) => deleteGoogleFormSyncLogsFromSupabase(ids);
export const subscribeGoogleFormSyncLogs = (callback: (result: FetchSyncLogsResult) => void) =>
  subscribeTable('google_form_sync_logs', () => fetchGoogleFormSyncLogsFromSupabase(150), callback);
