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
  fetchCandidatesFromSupabase,
  fetchCandidateDetailedFromSupabase,
  fetchCandidatesDetailedBatchFromSupabase,
  fetchCandidateSummaryById,
  getCachedCandidatesSummarySync,
  mapSupabaseRowToCandidateSummary,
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
  fetchAppRecords,
  upsertAppRecord,
  deleteAppRecord,
  deleteAppRecords,
  subscribeAppRecords,
  fetchGoogleFormSyncLogsFromSupabase,
  upsertGoogleFormSyncLogsToSupabase,
  deleteGoogleFormSyncLogsFromSupabase,
  FetchSyncLogsResult,
} from './supabase';

export {
  fetchCandidateDetailedFromSupabase,
  fetchCandidatesDetailedBatchFromSupabase,
  fetchCandidateSummaryById,
  getCachedCandidatesSummarySync,
};

export interface BatchImportProgress {
  total: number;
  processed: number;
  currentBatch: number;
  totalBatches: number;
  percentage: number;
  currentCandidateName?: string;
}

let tableChannelSeq = 0;

function subscribeTable<T>(table: string, read: () => Promise<T>, callback: (value: T) => void): () => void {
  let active = true;
  const refresh = () => read().then((value) => { if (active) callback(value); }).catch((error) => console.error(`[Supabase] ${table}`, error));
  void refresh();
  const channel = getSupabaseClient()?.channel(`data-${table}-${++tableChannelSeq}`)
    .on('postgres_changes', { event: '*', schema: 'public', table }, refresh).subscribe();
  return () => { active = false; if (channel) void getSupabaseClient()?.removeChannel(channel); };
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

export interface CandidateRealtimePatch {
  eventType: 'INSERT' | 'UPDATE' | 'DELETE';
  candidateId: string;
  summary?: Candidate | null;
}

export function subscribeCandidatesRealtime(handlers: {
  onPatch: (patch: CandidateRealtimePatch) => void;
  onFallbackRefresh?: () => void;
}): () => void {
  let active = true;
  let fallbackTimer = 0;

  const channel = getSupabaseClient()
    ?.channel(`data-candidates-rt-${++tableChannelSeq}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'candidates' },
      async (payload: any) => {
        if (!active) return;
        const eventType = payload?.eventType as 'INSERT' | 'UPDATE' | 'DELETE' | undefined;
        const newRow = payload?.new;
        const oldRow = payload?.old;
        const candidateId: string | undefined = newRow?.id || oldRow?.id;

        if (!candidateId || !eventType) {
          window.clearTimeout(fallbackTimer);
          fallbackTimer = window.setTimeout(() => {
            if (!active) return;
            invalidateCandidatesCache();
            handlers.onFallbackRefresh?.();
          }, 400);
          return;
        }

        invalidateCandidatesCache([candidateId]);

        if (eventType === 'DELETE') {
          handlers.onPatch({ eventType: 'DELETE', candidateId });
          return;
        }

        // If payload.new has summary columns, map directly; otherwise fetch single summary row
        let summary: Candidate | null = null;
        if (newRow && typeof newRow.name === 'string') {
          summary = mapSupabaseRowToCandidateSummary(newRow);
        } else {
          summary = await fetchCandidateSummaryById(candidateId).catch(() => null);
        }

        if (!active) return;
        if (summary) {
          handlers.onPatch({ eventType, candidateId, summary });
        } else {
          handlers.onFallbackRefresh?.();
        }
      }
    )
    .subscribe();

  return () => {
    active = false;
    window.clearTimeout(fallbackTimer);
    if (channel) void getSupabaseClient()?.removeChannel(channel);
  };
}

export function subscribeCandidates(callback: (candidates: Candidate[], detailed: Record<string, CandidateDetailed>) => void): () => void {
  const read = () => fetchCandidatesFromSupabase();
  let active = true;
  let realtimeTimer = 0;
  const refresh = (force = false) => {
    if (force) invalidateCandidatesCache();
    void read().then((result) => { if (active) callback(result.candidates, result.detailedMap); }).catch((error) => console.error('[Supabase] candidates', error));
  };
  void refresh();
  const channel = getSupabaseClient()?.channel(`data-candidates-${++tableChannelSeq}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'candidates' }, () => {
      window.clearTimeout(realtimeTimer);
      realtimeTimer = window.setTimeout(() => refresh(true), 400);
    }).subscribe();
  return () => { active = false; window.clearTimeout(realtimeTimer); if (channel) void getSupabaseClient()?.removeChannel(channel); };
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
export const subscribeFundacionSettings = (cb: (value: FundacionSettings) => void) => subscribeAppRecords<FundacionSettings & { id: string }>('settings', (rows) => cb(rows.find((r) => r.id === 'fundacion') || INITIAL_FUNDACION_SETTINGS));
export const saveFundacionSettingsRemote = (value: FundacionSettings) => upsertAppRecord('settings', { ...value, id: 'fundacion' });

export const subscribeGoogleFormsSettings = (cb: (value: GoogleIntegrationSettings) => void) => {
  let active = true;
  void (async () => {
    const [appRows, legacyRow] = await Promise.all([
      fetchAppRecords<GoogleIntegrationSettings & { id: string }>('settings').catch(() => []),
      readLegacySettingsRow<GoogleIntegrationSettings>('google_forms_config'),
    ]);
    const appRow = appRows.find((r) => r.id === 'google_forms_config') || null;
    if (!active) return;
    if (appRow || legacyRow) {
      const merged =
        appRow && legacyRow
          ? { ...INITIAL_GOOGLE_SETTINGS, ...legacyRow, ...appRow }
          : { ...INITIAL_GOOGLE_SETTINGS, ...(appRow || legacyRow) };
      cb(merged);
    }
  })();

  const unsub = subscribeAppRecords<GoogleIntegrationSettings & { id: string }>('settings', (rows) => {
    const found = rows.find((r) => r.id === 'google_forms_config');
    if (found) {
      cb({ ...INITIAL_GOOGLE_SETTINGS, ...found });
    }
  });
  return () => {
    active = false;
    unsub();
  };
};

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

async function readLegacySettingsRow<T>(id: string): Promise<T | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  try {
    const { data, error } = await client
      .from('settings')
      .select('data, updated_at')
      .eq('id', id)
      .maybeSingle();
    if (!error && data?.data) {
      return {
        ...(data.data as Record<string, any>),
        updatedAt: (data.data as any)?.updatedAt || data.updated_at || undefined,
      } as T;
    }
  } catch {
    // ignore fallback read errors
  }
  return null;
}

async function writeLegacySettingsRow(id: string, payload: Record<string, any>, updatedAt: string): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  try {
    const { error } = await client
      .from('settings')
      .upsert({ id, data: payload, updated_at: updatedAt }, { onConflict: 'id' });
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

  void (async () => {
    const [legacyRow, appRows] = await Promise.all([
      readLegacySettingsRow<DropdownSettingsBundle & { updatedAt?: string }>('dropdowns_config'),
      fetchAppRecords<DropdownSettingsBundle & { id: string; updatedAt?: string }>('settings').catch(() => []),
    ]);
    const appRow = appRows.find((r) => r.id === 'dropdowns_config') || null;
    if (appRow && legacyRow) {
      emitIfValid(pickNewerUpdatedAt(appRow.updatedAt, legacyRow.updatedAt) === 'b' ? legacyRow : appRow);
    } else {
      emitIfValid(appRow || legacyRow);
    }
  })();

  return subscribeAppRecords<DropdownSettingsBundle & { id: string; updatedAt?: string }>('settings', (rows) => {
    const found = rows.find((r) => r.id === 'dropdowns_config');
    if (found && found.data) {
      emitIfValid(found);
    }
  });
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

  void (async () => {
    const [legacyRow, appRows] = await Promise.all([
      readLegacySettingsRow<{ items?: TaxonomyColorSetting[]; updatedAt?: string }>('taxonomies_config'),
      fetchAppRecords<{ id: string; items?: TaxonomyColorSetting[]; updatedAt?: string }>('settings').catch(() => []),
    ]);
    const appRow = appRows.find((r) => r.id === 'taxonomies_config') || null;
    if (appRow && legacyRow) {
      emitIfValid(pickNewerUpdatedAt(appRow.updatedAt, legacyRow.updatedAt) === 'b' ? legacyRow : appRow);
    } else {
      emitIfValid(appRow || legacyRow);
    }
  })();

  return subscribeAppRecords<{ id: string; items?: TaxonomyColorSetting[]; updatedAt?: string }>('settings', (rows) => {
    const found = rows.find((r) => r.id === 'taxonomies_config');
    if (found && Array.isArray(found.items) && found.items.length > 0) {
      emitIfValid(found);
    }
  });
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

  void (async () => {
    const [legacyRow, appRows] = await Promise.all([
      readLegacySettingsRow<{ items?: UserPermissionItem[]; updatedAt?: string }>('users_access_config'),
      fetchAppRecords<{ id: string; items?: UserPermissionItem[]; updatedAt?: string }>('settings').catch(() => []),
    ]);
    const appRow = appRows.find((r) => r.id === 'users_access_config') || null;
    if (appRow && legacyRow) {
      emitIfValid(pickNewerUpdatedAt(appRow.updatedAt, legacyRow.updatedAt) === 'b' ? legacyRow : appRow);
    } else {
      emitIfValid(appRow || legacyRow);
    }
  })();

  return subscribeAppRecords<{ id: string; items?: UserPermissionItem[]; updatedAt?: string }>('settings', (rows) => {
    const found = rows.find((r) => r.id === 'users_access_config');
    if (found && Array.isArray(found.items)) {
      emitIfValid(found);
    }
  });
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

export async function deleteAllCandidates(): Promise<number> {
  const { candidates } = await fetchCandidatesFromSupabase();
  await deleteMultipleCandidatesFromSupabase(candidates.map((candidate) => candidate.id));
  return candidates.length;
}

