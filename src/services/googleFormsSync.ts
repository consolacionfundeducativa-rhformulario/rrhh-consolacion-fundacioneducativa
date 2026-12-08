import { ArchiveRecordCandidate, GoogleFormSyncLog, GoogleFormSyncOrigin } from '../types';
import { GoogleIntegrationSettings, INITIAL_GOOGLE_SETTINGS } from '../data/settingsMock';
import { autoHealCandidate } from './canonicalCandidates';
import { mapFormFieldsToCandidate } from '../utils/csvParser';
import {
  buildCandidateLookupIndex,
  findDuplicateMatch,
  mergeCandidateRecords,
  registerCandidateInLookupIndex,
} from '../utils/candidateDuplicates';
import {
  fetchAppRecords,
  fetchCandidatesDetailedBatchFromSupabase,
  fetchCandidatesFromSupabase,
  fetchGoogleFormSyncLogsFromSupabase,
  invalidateCandidatesCache,
  saveCandidateToSupabase,
  upsertGoogleFormSyncLogsToSupabase,
  verifyGoogleFormsSupabaseHealth,
} from './supabase';
import { saveGoogleFormsSettingsRemote } from './supabaseData';
import { clearWorkspaceAccessToken } from './workspaceTokenStore';

export const DEFAULT_GOOGLE_FORM_ID = '1Y1aQBCk-nWzGs58-7xUS172Rx2v1EjkvzNmswxHJQ2k';
export const DEFAULT_GOOGLE_FORM_EDIT_URL = `https://docs.google.com/forms/d/${DEFAULT_GOOGLE_FORM_ID}/edit`;

export interface GoogleFormMetadata {
  formId: string;
  title: string;
  editUrl: string;
  responderUri: string;
  linkedSheetId: string;
  linkedSheetUrl: string;
  linkedSheetName?: string;
  questionTitleById: Record<string, string>;
}

interface GoogleFormApiAnswer {
  questionId?: string;
  textAnswers?: { answers?: Array<{ value?: string }> };
  fileUploadAnswers?: {
    answers?: Array<{ fileId?: string; fileName?: string; mimeType?: string }>;
  };
}

export interface GoogleFormApiResponse {
  responseId: string;
  createTime?: string;
  lastSubmittedTime?: string;
  respondentEmail?: string;
  answers?: Record<string, GoogleFormApiAnswer>;
}

export interface SyncGoogleFormResult {
  metadata: GoogleFormMetadata;
  totalFetched: number;
  newlySyncedCount: number;
  mergedDuplicatesCount?: number;
  errorCount: number;
  skippedCount: number;
  logsMissingTable: boolean;
  supabaseCandidateCount: number;
  logsWritten: GoogleFormSyncLog[];
  updatedSettings: GoogleIntegrationSettings;
}

export function extractGoogleFormId(urlOrId?: string): string {
  const clean = (urlOrId || '').trim();
  if (!clean) return DEFAULT_GOOGLE_FORM_ID;

  // Matches https://docs.google.com/forms/d/{ID}/edit or /viewform
  const match = clean.match(/\/forms\/d\/(?:e\/)?([a-zA-Z0-9_-]+)/);
  if (match && match[1]) {
    return match[1];
  }
  if (/^[a-zA-Z0-9_-]{15,}$/.test(clean)) {
    return clean;
  }
  return DEFAULT_GOOGLE_FORM_ID;
}

function buildFormEditUrl(formId: string, currentUrl?: string): string {
  if (currentUrl && currentUrl.includes(formId)) {
    return currentUrl.trim();
  }
  return `https://docs.google.com/forms/d/${formId}/edit`;
}

export class GoogleApiHttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'GoogleApiHttpError';
    this.status = status;
  }
}

export function isGoogleAuthExpiredError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const status = (err as { status?: number }).status;
  if (status === 401) return true;
  const msg = String((err as { message?: string }).message || '');
  return /\b401\b|caducad|invalid authentication credentials|UNAUTHENTICATED/i.test(msg);
}

function normalizeSubmittedKey(responseId: string, iso?: string): string {
  const ms = iso ? Date.parse(iso) : NaN;
  return Number.isFinite(ms) ? `${responseId}__${ms}` : `${responseId}__${iso || ''}`;
}

async function parseGoogleApiError(res: Response, fallbackMsg: string): Promise<Error> {
  let detail = fallbackMsg;
  try {
    const body = await res.json();
    detail = body?.error?.message || detail;
  } catch {
    try {
      const txt = await res.text();
      if (txt) detail = txt;
    } catch {
      // ignore
    }
  }
  if (res.status === 401) {
    clearWorkspaceAccessToken();
    return new GoogleApiHttpError(
      401,
      `Autorización de Google Forms caducada (401). Pulsa "Conectar y comprobar" para autorizar de nuevo. (${detail})`
    );
  }
  if (res.status === 403) {
    return new GoogleApiHttpError(
      403,
      `Sin permisos de acceso al Google Form o su Excel vinculado (403). Asegúrate de conectar la cuenta propietaria o editora del formulario. (${detail})`
    );
  }
  return new GoogleApiHttpError(res.status, `Google API HTTP ${res.status}: ${detail}`);
}

export async function fetchGoogleFormMetadata(
  formIdOrUrl: string,
  accessToken: string,
  existingSettings?: GoogleIntegrationSettings
): Promise<GoogleFormMetadata> {
  const formId = extractGoogleFormId(formIdOrUrl);
  const safeFormId = encodeURIComponent(formId.trim());

  const res = await fetch(`https://forms.googleapis.com/v1/forms/${safeFormId}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) {
    throw await parseGoogleApiError(res, 'No se pudo leer la estructura del Google Form.');
  }

  const form = await res.json();
  const questionTitleById: Record<string, string> = {};

  if (Array.isArray(form.items)) {
    for (const item of form.items) {
      const baseTitle = (item?.title || '').trim();
      const singleQuestionId = item?.questionItem?.question?.questionId;
      if (singleQuestionId) {
        questionTitleById[singleQuestionId] = baseTitle || singleQuestionId;
      }

      const groupQuestions = item?.questionGroupItem?.questions;
      if (Array.isArray(groupQuestions)) {
        for (const gq of groupQuestions) {
          if (gq?.questionId) {
            const rowTitle = (gq?.rowQuestion?.title || '').trim();
            questionTitleById[gq.questionId] = rowTitle
              ? `${baseTitle} [${rowTitle}]`
              : baseTitle || gq.questionId;
          }
        }
      }
    }
  }

  const linkedSheetId: string = form.linkedSheetId || existingSettings?.linkedSheetId || '';
  let linkedSheetUrl = linkedSheetId
    ? `https://docs.google.com/spreadsheets/d/${linkedSheetId}/edit`
    : existingSettings?.linkedSheetUrl || '';
  let linkedSheetName: string | undefined;

  if (linkedSheetId) {
    try {
      const driveRes = await fetch(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(linkedSheetId)}?fields=id,name,webViewLink`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (driveRes.ok) {
        const driveFile = await driveRes.json();
        linkedSheetName = driveFile.name;
        if (driveFile.webViewLink) {
          linkedSheetUrl = driveFile.webViewLink;
        }
      }
    } catch {
      // Non-blocking: standard spreadsheet edit URL is already constructed
    }
  }

  return {
    formId,
    title: form?.info?.title || 'Formulario de Empleo · Colegios Consolación',
    editUrl: buildFormEditUrl(formId, existingSettings?.googleFormUrl),
    responderUri: form?.responderUri || existingSettings?.googleFormResponderUrl || '',
    linkedSheetId,
    linkedSheetUrl,
    linkedSheetName,
    questionTitleById,
  };
}

export async function fetchGoogleFormResponses(
  formId: string,
  accessToken: string,
  options?: { maxPages?: number }
): Promise<GoogleFormApiResponse[]> {
  const safeFormId = encodeURIComponent(formId.trim());
  const maxPages = options?.maxPages ?? 5;
  let pageToken: string | undefined;
  let page = 0;
  let responses: GoogleFormApiResponse[] = [];

  do {
    const params = new URLSearchParams({ pageSize: '100' });
    if (pageToken) {
      params.set('pageToken', pageToken);
    }

    const res = await fetch(
      `https://forms.googleapis.com/v1/forms/${safeFormId}/responses?${params.toString()}`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );

    if (!res.ok) {
      throw await parseGoogleApiError(res, 'No se pudieron obtener las respuestas del Google Form.');
    }

    const data = await res.json();
    if (Array.isArray(data.responses)) {
      responses = responses.concat(data.responses);
    }
    pageToken = data.nextPageToken;
    page += 1;
  } while (pageToken && page < maxPages);

  // Order descending by lastSubmittedTime / createTime (most recent first)
  responses.sort((a, b) => {
    const tA = new Date(a.lastSubmittedTime || a.createTime || 0).getTime();
    const tB = new Date(b.lastSubmittedTime || b.createTime || 0).getTime();
    return tB - tA;
  });

  return responses;
}

function formatMadridTimestamp(iso?: string): string {
  const dt = iso ? new Date(iso) : new Date();
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleString('es-ES', {
    timeZone: 'Europe/Madrid',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function extractRawFieldsFromFormResponse(
  response: GoogleFormApiResponse,
  questionTitleById: Record<string, string>
): Record<string, string> {
  const submittedAtIso = response.lastSubmittedTime || response.createTime || new Date().toISOString();
  const rawFields: Record<string, string> = {
    'Marca temporal': formatMadridTimestamp(submittedAtIso),
  };

  if (response.respondentEmail) {
    rawFields['Email'] = response.respondentEmail;
  }

  const answers = response.answers || {};
  Object.entries(answers).forEach(([questionId, ansObj]) => {
    const title = questionTitleById[questionId] || ansObj?.questionId || questionId;
    const textVals = (ansObj?.textAnswers?.answers || [])
      .map((a) => (a?.value || '').trim())
      .filter(Boolean);

    const fileLinks = (ansObj?.fileUploadAnswers?.answers || [])
      .map((f) => (f?.fileId ? `https://drive.google.com/open?id=${f.fileId}` : ''))
      .filter(Boolean);

    const combined = [...textVals, ...fileLinks].join(', ').trim();
    if (combined) {
      rawFields[title] = combined;
    }
  });

  return rawFields;
}

let inFlightSyncPromise: Promise<SyncGoogleFormResult> | null = null;

export async function syncGoogleFormToSupabase(params: {
  accessToken: string;
  settings?: GoogleIntegrationSettings;
  fullSync?: boolean;
  origin?: GoogleFormSyncOrigin;
  knownSuccessIds?: Set<string>;
}): Promise<SyncGoogleFormResult> {
  if (inFlightSyncPromise) {
    return inFlightSyncPromise;
  }

  const run = async (): Promise<SyncGoogleFormResult> => {
    const currentSettings = params.settings || INITIAL_GOOGLE_SETTINGS;
    const formId = extractGoogleFormId(currentSettings.googleFormUrl || currentSettings.googleFormId);
    const origin: GoogleFormSyncOrigin = params.origin || (params.fullSync ? 'manual_sync' : 'google_forms_api');

    // 0. Verify Supabase connection & tables before calling Google Forms API
    const supabaseHealth = await verifyGoogleFormsSupabaseHealth();
    if (!supabaseHealth.ok) {
      throw new Error(supabaseHealth.message);
    }

    // 1. Fetch Form Metadata (title, responderUri, linkedSheetId + question dictionary)
    const metadata = await fetchGoogleFormMetadata(formId, params.accessToken, currentSettings);

    // 2. Fetch Google Form Responses (descending by submission time)
    const responses = await fetchGoogleFormResponses(metadata.formId, params.accessToken, {
      maxPages: params.fullSync ? 8 : 2,
    });

    // 3. Determine which responseIds are already confirmed in Supabase logs (unless fullSync)
    let logsMissingTable = supabaseHealth.logsMissingTable;
    let knownSuccessIds = params.knownSuccessIds;
    if (!knownSuccessIds && !params.fullSync && !logsMissingTable) {
      const existingLogs = await fetchGoogleFormSyncLogsFromSupabase(300);
      logsMissingTable = logsMissingTable || existingLogs.missingTable;
      knownSuccessIds = new Set(
        existingLogs.logs
          .filter((l) => l.status === 'success' && l.responseId)
          .map((l) => normalizeSubmittedKey(l.responseId!, l.submittedAt))
      );
    }

    // 3b. Cargar índice actual de candidatos activos y archivados para control automático de duplicados por DNI / Email
    invalidateCandidatesCache();
    const [activeRes, existingDetailedMap, archivedCandidates] = await Promise.all([
      fetchCandidatesFromSupabase({ forceRefresh: true }),
      fetchCandidatesDetailedBatchFromSupabase({ forceRefresh: true }),
      fetchAppRecords<ArchiveRecordCandidate>('archived_candidates').catch(() => [] as ArchiveRecordCandidate[]),
    ]);
    const existingActiveCandidates = activeRes.candidates;
    const lookupIndex = buildCandidateLookupIndex(
      existingActiveCandidates,
      existingDetailedMap,
      archivedCandidates
    );

    const logsWritten: GoogleFormSyncLog[] = [];
    let newlySyncedCount = 0;
    let mergedDuplicatesCount = 0;
    let errorCount = 0;
    let skippedCount = 0;

    for (let idx = 0; idx < responses.length; idx++) {
      const resp = responses[idx];
      const submittedAtIso = resp.lastSubmittedTime || resp.createTime || new Date().toISOString();
      const dedupeKey = normalizeSubmittedKey(resp.responseId, submittedAtIso);

      if (!params.fullSync && knownSuccessIds?.has(dedupeKey)) {
        skippedCount += 1;
        continue;
      }

      const rawFields = extractRawFieldsFromFormResponse(resp, metadata.questionTitleById);
      const syncedAtIso = new Date().toISOString();
      const logId = `${metadata.formId}__${resp.responseId}`;

      try {
        const mapped = mapFormFieldsToCandidate(rawFields, {
          rowNumber: idx + 1,
          indexOffset: idx,
          sourceTag: 'Google Forms',
          submittedAtIso,
          responseId: resp.responseId,
          respondentEmail: resp.respondentEmail,
        });

        // Validate minimum payload integrity so blank/corrupt entries surface in error log
        const hasIdentity = Boolean(
          mapped.detailed.personal.dni ||
          (mapped.detailed.personal.nombre && mapped.detailed.personal.nombre !== 'Aspirante') ||
          resp.respondentEmail ||
          rawFields['Email de contacto']
        );
        if (!hasIdentity) {
          throw new Error('La respuesta no contiene Nombre, DNI ni Email de contacto identificable.');
        }

        const { healedSummary, healedDetailed } = autoHealCandidate(mapped.summary, mapped.detailed);

        // Control automático de duplicados por DNI o Email (incluye candidatos activos y archivo/bolsa)
        const dupMatch = findDuplicateMatch(healedSummary, healedDetailed, lookupIndex);
        let finalSummary = healedSummary;
        let finalDetailed = healedDetailed;
        let mergeMatchedBy: string | undefined;

        if (dupMatch) {
          const { mergedCandidate, mergedDetailed } = mergeCandidateRecords(
            dupMatch.existingCandidate,
            dupMatch.existingDetailed,
            healedSummary,
            healedDetailed,
            { preferIncomingContact: true }
          );
          finalSummary = mergedCandidate;
          finalDetailed = mergedDetailed;
          if (dupMatch.source === 'archived' && dupMatch.archiveRecord && !finalSummary.renovadoDesdeCurso) {
            finalSummary = {
              ...finalSummary,
              renovadoDesdeCurso: dupMatch.archiveRecord.cursoEscolar,
            };
            finalDetailed = {
              ...finalDetailed,
              renovadoDesdeCurso: dupMatch.archiveRecord.cursoEscolar,
            };
          }
          mergedDuplicatesCount += 1;
          mergeMatchedBy = `${dupMatch.matchType}:${dupMatch.matchedValue}`;
        }

        registerCandidateInLookupIndex(lookupIndex, finalSummary, finalDetailed, 'active');

        await saveCandidateToSupabase(finalSummary, finalDetailed, {
          ...rawFields,
          googleFormId: metadata.formId,
          googleFormResponseId: resp.responseId,
          submittedAtIso,
          syncedOrigin: origin,
          ...(mergeMatchedBy ? { dedupeMergedBy: mergeMatchedBy } : {}),
        });

        newlySyncedCount += 1;
        logsWritten.push({
          id: logId,
          formId: metadata.formId,
          responseId: resp.responseId,
          candidateId: finalSummary.id,
          candidateName: finalSummary.name,
          candidateEmail: finalSummary.email,
          submittedAt: submittedAtIso,
          syncedAt: syncedAtIso,
          origin,
          status: 'success',
          rawPayload: rawFields,
        });
      } catch (err: any) {
        errorCount += 1;
        const message = err?.message || String(err) || 'Error desconocido al guardar en Supabase.';
        logsWritten.push({
          id: logId,
          formId: metadata.formId,
          responseId: resp.responseId,
          candidateName: `${rawFields['Nombre'] || ''} ${rawFields['Apellidos'] || ''}`.trim() || 'Sin nombre',
          candidateEmail: rawFields['Email de contacto'] || resp.respondentEmail || '',
          submittedAt: submittedAtIso,
          syncedAt: syncedAtIso,
          origin,
          status: 'error',
          errorMessage: message,
          errorDetails: {
            code: err?.code,
            formId: metadata.formId,
            responseId: resp.responseId,
          },
          rawPayload: rawFields,
        });
      }
    }

    if (logsWritten.length > 0 && !logsMissingTable) {
      const logWriteRes = await upsertGoogleFormSyncLogsToSupabase(logsWritten);
      logsMissingTable = logsMissingTable || logWriteRes.missingTable;
    }

    const nowFormatted = new Date().toLocaleString('es-ES', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });

    const updatedSettings: GoogleIntegrationSettings = {
      ...currentSettings,
      googleFormId: metadata.formId,
      googleFormUrl: metadata.editUrl,
      googleFormResponderUrl: metadata.responderUri || currentSettings.googleFormResponderUrl,
      linkedSheetId: metadata.linkedSheetId || currentSettings.linkedSheetId,
      linkedSheetUrl: metadata.linkedSheetUrl || currentSettings.linkedSheetUrl,
      syncEstado: errorCount > 0 && newlySyncedCount === 0 ? 'Error' : 'Sincronizado',
      ultimaSincronizacion: nowFormatted,
    };

    try {
      await saveGoogleFormsSettingsRemote(updatedSettings);
    } catch (e) {
      console.warn('[GoogleFormsSync] No se pudo guardar la configuración en Supabase:', e);
    }

    if (newlySyncedCount > 0) {
      invalidateCandidatesCache();
      window.dispatchEvent(new CustomEvent('supabase_candidates_updated'));
    }
    window.dispatchEvent(new CustomEvent('google_form_sync_updated'));

    const supabaseCandidateCount =
      existingActiveCandidates.length + Math.max(0, newlySyncedCount - mergedDuplicatesCount);

    return {
      metadata,
      totalFetched: responses.length,
      newlySyncedCount,
      mergedDuplicatesCount,
      errorCount,
      skippedCount,
      logsMissingTable,
      supabaseCandidateCount,
      logsWritten,
      updatedSettings,
    };
  };

  inFlightSyncPromise = run().finally(() => {
    inFlightSyncPromise = null;
  });
  return inFlightSyncPromise;
}

export async function retrySyncLogToSupabase(log: GoogleFormSyncLog): Promise<GoogleFormSyncLog> {
  const rawFields: Record<string, string> = {};
  if (log.rawPayload && typeof log.rawPayload === 'object') {
    Object.entries(log.rawPayload).forEach(([k, v]) => {
      rawFields[k] = typeof v === 'string' ? v : JSON.stringify(v ?? '');
    });
  }

  const syncedAtIso = new Date().toISOString();
  try {
    const mapped = mapFormFieldsToCandidate(rawFields, {
      sourceTag: 'Google Forms',
      submittedAtIso: log.submittedAt,
      responseId: log.responseId,
      respondentEmail: log.candidateEmail,
    });
    const { healedSummary, healedDetailed } = autoHealCandidate(mapped.summary, mapped.detailed);

    let finalSummary = healedSummary;
    let finalDetailed = healedDetailed;
    try {
      invalidateCandidatesCache();
      const [activeRes, detailedBatchRes, archRes] = await Promise.all([
        fetchCandidatesFromSupabase({ forceRefresh: true }).catch(() => ({ candidates: [], detailedMap: {} })),
        fetchCandidatesDetailedBatchFromSupabase({ forceRefresh: true }).catch(() => ({})),
        fetchAppRecords<ArchiveRecordCandidate>('archived_candidates').catch(() => []),
      ]);
      const index = buildCandidateLookupIndex(activeRes.candidates, detailedBatchRes, archRes);
      const dupMatch = findDuplicateMatch(healedSummary, healedDetailed, index);
      if (dupMatch) {
        const merged = mergeCandidateRecords(
          dupMatch.existingCandidate,
          dupMatch.existingDetailed,
          healedSummary,
          healedDetailed,
          { preferIncomingContact: true }
        );
        finalSummary = merged.mergedCandidate;
        finalDetailed = merged.mergedDetailed;
      }
    } catch {
      // Non-blocking fallback
    }

    await saveCandidateToSupabase(finalSummary, finalDetailed, {
      ...rawFields,
      googleFormId: log.formId,
      googleFormResponseId: log.responseId,
      submittedAtIso: log.submittedAt,
      retriedAt: syncedAtIso,
    });

    const updatedLog: GoogleFormSyncLog = {
      ...log,
      candidateId: finalSummary.id,
      candidateName: finalSummary.name,
      candidateEmail: finalSummary.email,
      syncedAt: syncedAtIso,
      status: 'success',
      errorMessage: undefined,
      errorDetails: undefined,
    };
    await upsertGoogleFormSyncLogsToSupabase([updatedLog]);
    invalidateCandidatesCache();
    window.dispatchEvent(new CustomEvent('supabase_candidates_updated'));
    window.dispatchEvent(new CustomEvent('google_form_sync_updated'));
    return updatedLog;
  } catch (err: any) {
    const updatedErrorLog: GoogleFormSyncLog = {
      ...log,
      syncedAt: syncedAtIso,
      status: 'error',
      errorMessage: err?.message || String(err),
    };
    await upsertGoogleFormSyncLogsToSupabase([updatedErrorLog]);
    window.dispatchEvent(new CustomEvent('google_form_sync_updated'));
    throw err;
  }
}
