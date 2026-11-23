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
} from '../data/settingsMock';
import { Candidate, CandidateDetailed, VacancyItem, CalendarEvent, ArchiveRecordCandidate, ArchiveRecordVacancy, ComparativeReport, GoogleFormSyncLog } from '../types';
import {
  getSupabaseClient, fetchCandidatesFromSupabase, fetchSchoolsFromSupabase, fetchVacanciesFromSupabase, invalidateCandidatesCache,
  saveCandidateToSupabase, deleteMultipleCandidatesFromSupabase, batchUpsertCandidatesToSupabase,
  saveVacancyToSupabase, deleteVacancyFromSupabase, saveSchoolToSupabase, deleteSchoolFromSupabase,
  upsertSchoolsToSupabase, fetchAppRecords, upsertAppRecord, deleteAppRecord, subscribeAppRecords,
  fetchGoogleFormSyncLogsFromSupabase, upsertGoogleFormSyncLogsToSupabase, FetchSyncLogsResult,
} from './supabase';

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

export const subscribeGoogleFormsSettings = (cb: (value: GoogleIntegrationSettings) => void) =>
  subscribeAppRecords<GoogleIntegrationSettings & { id: string }>('settings', (rows) => {
    const found = rows.find((r) => r.id === 'google_forms_config');
    cb(found ? { ...INITIAL_GOOGLE_SETTINGS, ...found } : INITIAL_GOOGLE_SETTINGS);
  });
export const saveGoogleFormsSettingsRemote = (value: GoogleIntegrationSettings) =>
  upsertAppRecord('settings', { ...value, id: 'google_forms_config' });

export const subscribeDropdownsSettings = (cb: (value: DropdownSettingsBundle) => void) =>
  subscribeAppRecords<DropdownSettingsBundle & { id: string }>('settings', (rows) => {
    const found = rows.find((r) => r.id === 'dropdowns_config');
    if (found && found.data) {
      cb({
        data: found.data,
        labels: found.labels || INITIAL_DROPDOWN_CATEGORY_LABELS,
      });
    }
  });
export const saveDropdownsSettingsRemote = (value: DropdownSettingsBundle) =>
  upsertAppRecord('settings', { ...value, id: 'dropdowns_config' });

export const subscribeTaxonomiesSettings = (cb: (items: TaxonomyColorSetting[]) => void) =>
  subscribeAppRecords<{ id: string; items?: TaxonomyColorSetting[] }>('settings', (rows) => {
    const found = rows.find((r) => r.id === 'taxonomies_config');
    if (found && Array.isArray(found.items) && found.items.length > 0) {
      cb(found.items);
    }
  });
export const saveTaxonomiesSettingsRemote = (items: TaxonomyColorSetting[]) =>
  upsertAppRecord('settings', { id: 'taxonomies_config', items });

export const fetchGoogleFormSyncLogs = (limit = 150) => fetchGoogleFormSyncLogsFromSupabase(limit);
export const upsertGoogleFormSyncLogs = (logs: GoogleFormSyncLog[]) => upsertGoogleFormSyncLogsToSupabase(logs);
export const subscribeGoogleFormSyncLogs = (callback: (result: FetchSyncLogsResult) => void) =>
  subscribeTable('google_form_sync_logs', () => fetchGoogleFormSyncLogsFromSupabase(150), callback);

export async function deleteAllCandidates(): Promise<number> {
  const { candidates } = await fetchCandidatesFromSupabase();
  await deleteMultipleCandidatesFromSupabase(candidates.map((candidate) => candidate.id));
  return candidates.length;
}

