import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { Candidate, CandidateDetailed, VacancyEtapa, VacancyItem, InterviewEvent, GoogleFormSyncLog } from '../types';
import { SchoolRecord, INITIAL_SCHOOLS } from '../data/settingsMock';
import { getEmptyCandidateDetails } from '../data/candidateDetailsMock';
import { autoHealCandidate } from './canonicalCandidates';
import {
  resolveCandidateRegisteredAt,
  sortCandidatesByRegistrationDateDesc,
} from '../utils/candidateDateSort';
import {
  decodeCsvBuffer,
  hasMonthFirstDatesInRawRows,
  mapFormFieldsToCandidate,
  normalizeUnmappedRawData,
  parseDelimitedText,
} from '../utils/csvParser';

const LEGACY_CANDIDATES_CACHE_KEY = 'claustro_supabase_candidates_v4';
const CANDIDATES_CACHE_KEY = 'claustro_supabase_candidates_v6';
const COL_AG_BACKFILL_FLAG = 'claustro_col_ag_backfill_v2';
const CANDIDATES_CACHE_TTL = 5 * 60 * 1000;
const persistedHealedCandidateIds = new Set<string>();
let inFlightCandidatesFetch: Promise<{
  candidates: Candidate[];
  detailedMap: Record<string, CandidateDetailed>;
}> | null = null;

export function invalidateCandidatesCache(): void {
  inFlightCandidatesFetch = null;
  if (typeof window !== 'undefined') {
    localStorage.removeItem('claustro_supabase_candidates_v1');
    localStorage.removeItem('claustro_supabase_candidates_v2');
    localStorage.removeItem('claustro_supabase_candidates_v3');
    localStorage.removeItem(LEGACY_CANDIDATES_CACHE_KEY);
    localStorage.removeItem('claustro_supabase_candidates_v5');
    localStorage.removeItem(CANDIDATES_CACHE_KEY);
  }
}

let cachedClient: SupabaseClient | null = null;
let lastUrl = '';
let lastKey = '';

export function sanitizeSupabaseUrl(rawUrl: string): string {
  if (!rawUrl) return '';
  let url = rawUrl.trim();
  url = url.replace(/^['"]|['"]$/g, '');

  // 1. If user pasted Supabase dashboard URL:
  // e.g. https://supabase.com/dashboard/project/xyz/... or https://app.supabase.com/project/xyz/...
  const dashboardMatch = url.match(/(?:supabase\.com\/dashboard\/project|app\.supabase\.com\/project)\/([a-zA-Z0-9_-]+)/i);
  if (dashboardMatch && dashboardMatch[1]) {
    return `https://${dashboardMatch[1]}.supabase.co`;
  }

  // 2. Ensure protocol
  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    url = `https://${url}`;
  }

  try {
    const parsed = new URL(url);
    // If hostname is supabase.com (e.g. dashboard URL without /dashboard in regex)
    if (parsed.hostname.toLowerCase().includes('supabase.com')) {
      const parts = parsed.pathname.split('/').filter(Boolean);
      const projectIdx = parts.indexOf('project');
      if (projectIdx !== -1 && parts[projectIdx + 1]) {
        return `https://${parts[projectIdx + 1]}.supabase.co`;
      }
    }
    // Return origin (scheme + host + port), completely stripping /rest/v1, trailing slashes, subpaths
    return parsed.origin;
  } catch {
    // Fallback manual cleanup
    url = url.replace(/\/+$/, '');
    url = url.replace(/\/(rest|auth|storage|graphql)\/v\d+.*$/i, '');
    url = url.replace(/\/+$/, '');
    return url;
  }
}

export function sanitizeSupabaseKey(rawKey: string): string {
  if (!rawKey) return '';
  let key = rawKey.trim();
  key = key.replace(/^['"]|['"]$/g, '');
  key = key.replace(/^Bearer\s+/i, '');
  return key.trim();
}

export function getSupabaseConfig(): { url: string; anonKey: string } {
  const url = (import.meta.env.VITE_SUPABASE_URL as string) || '';
  const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string) || '';

  const cleanUrl = sanitizeSupabaseUrl(url);
  const cleanKey = sanitizeSupabaseKey(anonKey);

  return { url: cleanUrl, anonKey: cleanKey };
}

export function isSupabaseConfigured(): boolean {
  const { url, anonKey } = getSupabaseConfig();
  return Boolean(url && anonKey && url.startsWith('http') && anonKey.length > 20);
}

export function getSupabaseClient(): SupabaseClient | null {
  const { url, anonKey } = getSupabaseConfig();
  if (!url || !anonKey || !url.startsWith('http')) {
    return null;
  }

  if (cachedClient && lastUrl === url && lastKey === anonKey) {
    return cachedClient;
  }

  try {
    cachedClient = createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    });
    lastUrl = url;
    lastKey = anonKey;
    return cachedClient;
  } catch (err) {
    console.error('[Supabase] Error al inicializar cliente:', err);
    return null;
  }
}

// ==============================================================================
// TEST CONNECTION TO SUPABASE
// ==============================================================================
export async function testSupabaseConnection(): Promise<{
  success: boolean;
  message: string;
  candidateCount?: number;
}> {
  const client = getSupabaseClient();
  if (!client) {
    return {
      success: false,
      message: 'Faltan VITE_SUPABASE_URL o VITE_SUPABASE_ANON_KEY en el entorno de compilación.',
    };
  }

  try {
    const { count, error } = await client
      .from('candidates')
      .select('*', { count: 'exact', head: true });

    if (error) {
      if (error.code === '42P01') {
        return {
          success: false,
          message:
            'Conexión establecida con Supabase, pero la tabla "candidates" aún no existe. Ejecuta el script SQL en el SQL Editor de Supabase.',
        };
      }
      if (error.code === 'PGRST125') {
        return {
          success: false,
          message:
            'Error PGRST125 (Ruta URL no válida). La URL debe tener el formato https://[id-proyecto].supabase.co sin subrutas ni /rest/v1.',
        };
      }
      return {
        success: false,
        message: `Error de Supabase: ${error.message} (${error.code})`,
      };
    }

    return {
      success: true,
      message: `¡Conexión PostgreSQL exitosa! Base de datos lista con ${count ?? 0} candidatos registrados.`,
      candidateCount: count ?? 0,
    };
  } catch (err: any) {
    return {
      success: false,
      message: `Fallo de conexión de red o clave no válida: ${err?.message || String(err)}`,
    };
  }
}

export interface SupabaseGoogleFormsHealth {
  ok: boolean;
  configured: boolean;
  candidatesOk: boolean;
  candidateCount: number;
  logsTableOk: boolean;
  logsMissingTable: boolean;
  settingsOk: boolean;
  message: string;
}

export async function verifyGoogleFormsSupabaseHealth(): Promise<SupabaseGoogleFormsHealth> {
  const client = getSupabaseClient();
  if (!client) {
    return {
      ok: false,
      configured: false,
      candidatesOk: false,
      candidateCount: 0,
      logsTableOk: false,
      logsMissingTable: false,
      settingsOk: false,
      message: 'Supabase no está configurado. Define VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.',
    };
  }

  const baseConn = await testSupabaseConnection();
  if (!baseConn.success) {
    return {
      ok: false,
      configured: true,
      candidatesOk: false,
      candidateCount: 0,
      logsTableOk: false,
      logsMissingTable: false,
      settingsOk: false,
      message: baseConn.message,
    };
  }

  const [logsCheck, appRecordsCheck, legacySettingsCheck] = await Promise.all([
    client.from('google_form_sync_logs').select('id').limit(1),
    client.from('app_records').select('id').eq('record_type', 'settings').limit(1),
    client.from('settings').select('id').limit(1),
  ]);

  const logsMissingTable = Boolean(
    logsCheck.error &&
      (logsCheck.error.code === '42P01' || /does not exist/i.test(logsCheck.error.message || ''))
  );
  const logsTableOk = !logsCheck.error;
  const settingsOk = !appRecordsCheck.error || !legacySettingsCheck.error;
  const candidateCount = baseConn.candidateCount ?? 0;

  if (logsCheck.error && !logsMissingTable) {
    return {
      ok: false,
      configured: true,
      candidatesOk: true,
      candidateCount,
      logsTableOk: false,
      logsMissingTable: false,
      settingsOk,
      message: `Error al comprobar la tabla google_form_sync_logs en Supabase: ${logsCheck.error.message}`,
    };
  }

  return {
    ok: true,
    configured: true,
    candidatesOk: true,
    candidateCount,
    logsTableOk,
    logsMissingTable,
    settingsOk,
    message: logsMissingTable
      ? `Supabase conectado (${candidateCount} candidatos), pero falta crear la tabla google_form_sync_logs.`
      : `Supabase conectado correctamente (${candidateCount} candidatos y registro de formularios activos).`,
  };
}

// ==============================================================================
// CANDIDATES SERVICE (PostgreSQL)
// ==============================================================================
export async function fetchCandidatesFromSupabase(): Promise<{
  candidates: Candidate[];
  detailedMap: Record<string, CandidateDetailed>;
}> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase no está configurado. Define VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.');
  if (typeof window !== 'undefined') {
    localStorage.removeItem(LEGACY_CANDIDATES_CACHE_KEY);
    localStorage.removeItem('claustro_supabase_candidates_v5');
    try {
      const cached = JSON.parse(localStorage.getItem(CANDIDATES_CACHE_KEY) || 'null');
      if (cached && Date.now() - cached.savedAt < CANDIDATES_CACHE_TTL) {
        const seenCached = new Set<string>();
        const uniqueCached = (cached.value?.candidates || []).filter((c: Candidate) => {
          if (!c?.id || seenCached.has(c.id)) return false;
          seenCached.add(c.id);
          return true;
        });
        return {
          candidates: sortCandidatesByRegistrationDateDesc(uniqueCached),
          detailedMap: cached.value?.detailedMap || {},
        };
      }
    } catch { localStorage.removeItem(CANDIDATES_CACHE_KEY); }
  }

  if (inFlightCandidatesFetch) {
    return inFlightCandidatesFetch;
  }

  const runFetch = async (): Promise<{
    candidates: Candidate[];
    detailedMap: Record<string, CandidateDetailed>;
  }> => {
    const LEAN_COLUMNS_WITH_RAW_TS =
      'id,name,email,phone,specialty,department,stage,stage_label,source,experience_years,education,bilingual_level,rating,applied_date,tags,detailed,created_at,raw_submitted_at:raw_data->>submittedAtIso';
    const LEAN_COLUMNS_BASE =
      'id,name,email,phone,specialty,department,stage,stage_label,source,experience_years,education,bilingual_level,rating,applied_date,tags,detailed,created_at';

    let selectCols = LEAN_COLUMNS_WITH_RAW_TS;
    let pageSize = 200;
    let lastId: string | null = null;
    const allRows: any[] = [];
    const seenRowIds = new Set<string>();
    let keepGoing = true;
    let timeoutRetries = 0;

    // Primary-key cursor pagination avoids unindexed ORDER BY sorts and OFFSET scans on large JSONB tables.
    while (keepGoing) {
      let query = client
        .from('candidates')
        .select(selectCols)
        .order('id', { ascending: true })
        .limit(pageSize);

      if (lastId !== null) {
        query = query.gt('id', lastId);
      }

      const { data, error } = await query;

      if (error) {
        const isTimeout =
          error.code === '57014' || /statement timeout/i.test(error.message || '');
        if (isTimeout && pageSize > 20 && timeoutRetries < 4) {
          pageSize = Math.max(20, Math.floor(pageSize / 2));
          timeoutRetries += 1;
          continue;
        }
        const isSelectSyntaxIssue =
          selectCols === LEAN_COLUMNS_WITH_RAW_TS &&
          (String(error.code || '').startsWith('PGRST') || /raw_submitted_at|raw_data/i.test(error.message || ''));
        if (isSelectSyntaxIssue) {
          selectCols = LEAN_COLUMNS_BASE;
          continue;
        }
        console.error('[Supabase] Error al cargar candidatos:', error);
        throw new Error(`Error al cargar candidatos desde Supabase: ${error.message}`);
      }

      const rows = (data || []) as any[];
      if (rows.length === 0) {
        keepGoing = false;
      } else {
        for (const row of rows) {
          if (row?.id && !seenRowIds.has(row.id)) {
            seenRowIds.add(row.id);
            if (!row.raw_data && typeof row.raw_submitted_at === 'string' && row.raw_submitted_at) {
              row.raw_data = { submittedAtIso: row.raw_submitted_at };
            }
            allRows.push(row);
          }
        }
        lastId = rows[rows.length - 1]?.id ?? lastId;
        if (rows.length < pageSize) {
          keepGoing = false;
        }
      }
    }

    const isPlaceholderName = (v?: string): boolean => {
      const t = (v || '').trim().toLowerCase();
      return !t || t === 'aspirante' || t === 'candidato google forms';
    };
    const isPlaceholderEmail = (v?: string): boolean => {
      const t = (v || '').trim().toLowerCase();
      return !t || /^aspirante@consolacion\.edu$/.test(t);
    };
    const isPlaceholderPhone = (v?: string): boolean => {
      const digits = (v || '').replace(/\D/g, '');
      return !digits || digits === '600000000' || digits === '000000000';
    };

    const brokenRowIds: string[] = [];
    allRows.forEach((row: any) => {
      const rawDni = (row.detailed?.personal?.dni || '').trim();
      const hasValidDetailedPersonal =
        Boolean(row.detailed?.personal) &&
        !isPlaceholderName(row.detailed.personal.nombre) &&
        (!isPlaceholderEmail(row.detailed.personal.email || row.email) || Boolean(rawDni));
      const isBrokenRow =
        !hasValidDetailedPersonal ||
        (isPlaceholderName(row.name) && isPlaceholderEmail(row.email));
      if (isBrokenRow && row.id) {
        brokenRowIds.push(row.id);
      }
    });

    // Fetch heavy raw_data only for broken rows that genuinely need recovery
    if (brokenRowIds.length > 0) {
      const rowById = new Map<string, any>(allRows.map((r) => [r.id, r]));
      const RAW_CHUNK = 40;
      for (let i = 0; i < brokenRowIds.length; i += RAW_CHUNK) {
        const chunkIds = brokenRowIds.slice(i, i + RAW_CHUNK);
        const { data: rawRows } = await client
          .from('candidates')
          .select('id, raw_data')
          .in('id', chunkIds);
        if (Array.isArray(rawRows)) {
          rawRows.forEach((rr: any) => {
            const target = rowById.get(rr.id);
            if (target && rr.raw_data) {
              target.raw_data = rr.raw_data;
              target._hasFullRawData = true;
            }
          });
        }
      }
    }

    // Pre-normalize unmapped raw_data rows to detect MM/DD/YYYY batch date ordering consistently
    const normalizedRawByRowId = new Map<string, { normalized: Record<string, string>; wasLegacyUnmapped: boolean }>();
    const legacyRawObjectsForDateScan: Record<string, string>[] = [];

    allRows.forEach((row: any) => {
      if (!row._hasFullRawData) return;
      const hasRawData = Boolean(row.raw_data && typeof row.raw_data === 'object' && Object.keys(row.raw_data).length > 0);
      if (!hasRawData) return;

      const normRes = normalizeUnmappedRawData(row.raw_data);
      normalizedRawByRowId.set(row.id, normRes);
      if (normRes.wasLegacyUnmapped) {
        legacyRawObjectsForDateScan.push(normRes.normalized);
      }
    });

  const legacyBatchMonthFirst = hasMonthFirstDatesInRawRows(legacyRawObjectsForDateScan);

  if (typeof window !== 'undefined' && !localStorage.getItem(COL_AG_BACKFILL_FLAG)) {
    const needsColAgBackfill = allRows.some((r: any) => {
      const vac = (r.detailed?.postulaA?.vacanteEspecifica || '').trim();
      const rawAg = (r.raw_data?.['Col. AG'] || r.raw_data?.['Nombre de la vacante (si aplica)'] || '').trim();
      return !vac && !rawAg;
    });

    if (needsColAgBackfill) {
      try {
        const res = await fetch('/assets/aistudio/2026_Portal_de_empleo_revisado_9945c064.csv');
        if (res.ok) {
          const buf = await res.arrayBuffer();
          const csvText = decodeCsvBuffer(buf);
          const csvRows = parseDelimitedText(csvText);
          if (csvRows.length > 1) {
            const hdrs = csvRows[0];
            const idxDni = hdrs.indexOf('DNI/NIE');
            const idxEmail = hdrs.indexOf('Email');
            const idxAg = hdrs.indexOf('Col. AG');
            const idxComm = hdrs.indexOf('Comentarios');
            const idxMaster = hdrs.indexOf('Máster / formación complementaria');
            const idxEtapa = hdrs.indexOf('Etapa educativa de interés');

            const byDni = new Map<string, Record<string, string>>();
            const byEmail = new Map<string, Record<string, string>>();

            for (let i = 1; i < csvRows.length; i++) {
              const r = csvRows[i];
              const colAg = idxAg >= 0 ? (r[idxAg] || '').trim() : '';
              const comm = idxComm >= 0 ? (r[idxComm] || '').trim() : '';
              const master = idxMaster >= 0 ? (r[idxMaster] || '').trim() : '';
              const etapa = idxEtapa >= 0 ? (r[idxEtapa] || '').trim() : '';
              if (!colAg && !comm && !master) continue;

              const patch: Record<string, string> = {};
              if (colAg) patch['Col. AG'] = colAg;
              if (comm) patch['Comentarios'] = comm;
              if (master) patch['Máster / formación complementaria'] = master;
              if (etapa) patch['Etapa educativa de interés'] = etapa;

              const dni = idxDni >= 0 ? (r[idxDni] || '').toUpperCase().replace(/\s+/g, '').trim() : '';
              const email = idxEmail >= 0 ? (r[idxEmail] || '').toLowerCase().trim() : '';
              if (dni) byDni.set(dni, patch);
              if (email) byEmail.set(email, patch);
            }

            allRows.forEach((row: any) => {
              const dniKey = (row.detailed?.personal?.dni || row.detailed?.administracion?.nif || '')
                .toUpperCase()
                .replace(/\s+/g, '')
                .trim();
              const emailKey = (row.email || row.detailed?.personal?.email || '').toLowerCase().trim();
              const patch = (dniKey && byDni.get(dniKey)) || (emailKey && byEmail.get(emailKey));
              if (patch) {
                row.raw_data = { ...(patch), ...(row.raw_data || {}) };
              }
            });
          }
        }
      } catch {
        // Master CSV backfill is optional
      }
      try {
        localStorage.setItem(COL_AG_BACKFILL_FLAG, '1');
      } catch {
        // ignore storage quota
      }
    }
  }

  const candidates: Candidate[] = [];
  const detailedMap: Record<string, CandidateDetailed> = {};
  const rowsToPersistInDb: Array<Record<string, any>> = [];

  allRows.forEach((row: any) => {
    const normRes = normalizedRawByRowId.get(row.id);

    let rawSummary: Candidate;
    let rawDetailed: CandidateDetailed;
    let healedFromRaw = false;

    if (normRes) {
      const hydrated = mapFormFieldsToCandidate(normRes.normalized, {
        sourceTag: row.source === 'Google Forms' ? 'Google Forms' : 'Importación CSV',
        submittedAtIso: row.raw_data?.submittedAtIso || row.created_at,
        responseId: row.raw_data?.googleFormResponseId,
        monthFirstTimestamps: normRes.wasLegacyUnmapped ? legacyBatchMonthFirst : false,
      });

      const recoveredRealData =
        !isPlaceholderName(hydrated.summary.name) ||
        !isPlaceholderEmail(hydrated.summary.email) ||
        Boolean(hydrated.detailed.personal.dni);

      if (recoveredRealData) {
        healedFromRaw = true;
        const existingTags = Array.isArray(row.tags) ? row.tags : [];
        const continuityTags = existingTags.filter(
          (t: string) => t === 'Bolsa de Reserva' || t === 'Reactivado' || t.startsWith('Renovado ')
        );
        const mergedTags = Array.from(new Set([...continuityTags, ...(hydrated.summary.tags || [])]));

        const preservedPhone = !isPlaceholderPhone(row.phone) ? row.phone : hydrated.summary.phone;
        const preservedStage = row.stage && row.stage !== 'revision' ? row.stage : hydrated.summary.stage;
        const preservedStageLabel =
          row.stage && row.stage !== 'revision' && row.stage_label
            ? row.stage_label
            : hydrated.summary.stageLabel;

        rawSummary = {
          ...hydrated.summary,
          id: row.id,
          phone: preservedPhone,
          stage: preservedStage,
          stageLabel: preservedStageLabel,
          rating: Number(row.rating) > 0 && Number(row.rating) !== 4.8 ? Number(row.rating) : hydrated.summary.rating,
          tags: mergedTags,
          cursoEscolar: row.detailed?.cursoEscolar,
          renovadoDesdeCurso: row.detailed?.renovadoDesdeCurso,
          historialCursos: Array.isArray(row.detailed?.historialCursos) ? row.detailed.historialCursos : undefined,
        };

        const existingDet = row.detailed || {};
        const hasRealEval =
          (existingDet.valoracion?.evaluadoresProfesionales?.length || 0) > 0 ||
          Boolean(existingDet.valoracion?.reportes?.informeRrhh?.trim()) ||
          Boolean(existingDet.valoracion?.reportes?.informeTutor?.trim()) ||
          Boolean(existingDet.valoracion?.reportes?.informeDireccion?.trim());

        rawDetailed = {
          ...hydrated.detailed,
          id: row.id,
          refId: existingDet.refId || hydrated.detailed.refId,
          fotoUrl: existingDet.fotoUrl || hydrated.detailed.fotoUrl,
          estadoGeneral:
            existingDet.estadoGeneral && existingDet.estadoGeneral !== 'En Proceso'
              ? existingDet.estadoGeneral
              : hydrated.detailed.estadoGeneral,
          cursoEscolar: existingDet.cursoEscolar || hydrated.detailed.cursoEscolar,
          renovadoDesdeCurso: existingDet.renovadoDesdeCurso || hydrated.detailed.renovadoDesdeCurso,
          historialCursos: Array.isArray(existingDet.historialCursos)
            ? existingDet.historialCursos
            : hydrated.detailed.historialCursos,
          valoracion: hasRealEval ? existingDet.valoracion : hydrated.detailed.valoracion,
          administracion: {
            ...(existingDet.administracion || hydrated.detailed.administracion),
            nif: hydrated.detailed.personal.dni || existingDet.administracion?.nif || '',
            driveSyncStatus: hydrated.detailed.administracion.driveSyncStatus,
            ultimaSincronizacionDrive: hydrated.detailed.administracion.ultimaSincronizacionDrive,
          },
          driveIndexedDocs: Array.isArray(existingDet.driveIndexedDocs)
            ? existingDet.driveIndexedDocs
            : hydrated.detailed.driveIndexedDocs,
        };
      } else {
        rawSummary = {
          id: row.id,
          name: row.name,
          email: row.email,
          phone: row.phone || '',
          specialty: row.specialty || '',
          department: row.department || '',
          stage: row.stage || 'revision',
          stageLabel: row.stage_label || 'Revisión Curricular',
          source: row.source || 'Portal Claustro',
          experienceYears: Number(row.experience_years) || 0,
          education: row.education || '',
          bilingualLevel: row.bilingual_level || 'B2',
          rating: Number(row.rating) || 4.5,
          appliedDate: row.applied_date || '',
          tags: Array.isArray(row.tags) ? row.tags : [],
          cursoEscolar: row.detailed?.cursoEscolar,
          renovadoDesdeCurso: row.detailed?.renovadoDesdeCurso,
          historialCursos: Array.isArray(row.detailed?.historialCursos) ? row.detailed.historialCursos : undefined,
        };
        rawDetailed =
          row.detailed && Object.keys(row.detailed).length > 0
            ? { ...getEmptyCandidateDetails(rawSummary), ...row.detailed, id: row.id }
            : getEmptyCandidateDetails(rawSummary);
      }
    } else {
      rawSummary = {
        id: row.id,
        name: row.name,
        email: row.email,
        phone: row.phone || '',
        specialty: row.specialty || '',
        department: row.department || '',
        stage: row.stage || 'revision',
        stageLabel: row.stage_label || 'Revisión Curricular',
        source: row.source || 'Portal Claustro',
        experienceYears: Number(row.experience_years) || 0,
        education: row.education || '',
        bilingualLevel: row.bilingual_level || 'B2',
        rating: Number(row.rating) || 4.5,
        appliedDate: row.applied_date || '',
        tags: Array.isArray(row.tags) ? row.tags : [],
        cursoEscolar: row.detailed?.cursoEscolar,
        renovadoDesdeCurso: row.detailed?.renovadoDesdeCurso,
        historialCursos: Array.isArray(row.detailed?.historialCursos) ? row.detailed.historialCursos : undefined,
      };

      rawDetailed =
        row.detailed && Object.keys(row.detailed).length > 0
          ? {
              ...getEmptyCandidateDetails(rawSummary),
              ...row.detailed,
              id: row.id,
            }
          : getEmptyCandidateDetails(rawSummary);
    }

    // Auto-heal accents, shifted columns (specialty, department, stages), dates, and school preferences
    const { healedSummary, healedDetailed } = autoHealCandidate(rawSummary, rawDetailed, row.raw_data);

    const hasNormalizedChange =
      healedSummary.name !== (row.name || '') ||
      healedSummary.email !== (row.email || '') ||
      healedSummary.department !== (row.department || '') ||
      healedSummary.specialty !== (row.specialty || '') ||
      healedSummary.appliedDate !== (row.applied_date || '') ||
      JSON.stringify(healedSummary.tags || []) !== JSON.stringify(Array.isArray(row.tags) ? row.tags : []) ||
      (healedDetailed.personal?.dni || '') !== (row.detailed?.personal?.dni || '') ||
      (healedDetailed.postulaA?.vacanteEspecifica || '') !== (row.detailed?.postulaA?.vacanteEspecifica || '') ||
      (healedDetailed.postulaA?.comentarios || '') !== (row.detailed?.postulaA?.comentarios || '') ||
      (healedDetailed.titulacion?.master?.estudios || '') !== (row.detailed?.titulacion?.master?.estudios || '') ||
      JSON.stringify(healedDetailed.postulaA?.nivelesEducativos || []) !==
        JSON.stringify(row.detailed?.postulaA?.nivelesEducativos || []) ||
      JSON.stringify(healedDetailed.postulaA?.colegiosInteres || []) !==
        JSON.stringify(row.detailed?.postulaA?.colegiosInteres || []);

    const resolvedRegAt = resolveCandidateRegisteredAt(
      healedSummary.appliedDate,
      row.raw_data,
      row.created_at
    );
    const summaryWithRegAt: Candidate = resolvedRegAt
      ? { ...healedSummary, registeredAt: resolvedRegAt }
      : healedSummary;

    candidates.push(summaryWithRegAt);
    detailedMap[row.id] = healedDetailed;

    if (((healedFromRaw && normRes) || hasNormalizedChange) && !persistedHealedCandidateIds.has(row.id)) {
      persistedHealedCandidateIds.add(row.id);
      const healPatch: Record<string, any> = {
        id: row.id,
        name: healedSummary.name,
        email: healedSummary.email,
        phone: healedSummary.phone || '',
        specialty: healedSummary.specialty || '',
        department: healedSummary.department || '',
        stage: healedSummary.stage || 'revision',
        stage_label: healedSummary.stageLabel || 'Revisión Curricular',
        source: healedSummary.source || 'Portal Claustro',
        experience_years: healedSummary.experienceYears || 0,
        education: healedSummary.education || '',
        bilingual_level: healedSummary.bilingualLevel || 'No especificado',
        rating: healedSummary.rating || 4.8,
        applied_date: healedSummary.appliedDate || '',
        tags: healedSummary.tags || [],
        detailed: healedDetailed,
        updated_at: new Date().toISOString(),
      };
      if (normRes) {
        healPatch.raw_data = normRes.normalized;
      } else if (row._hasFullRawData && row.raw_data) {
        healPatch.raw_data = row.raw_data;
      }
      rowsToPersistInDb.push(healPatch);
    }
  });

  if (rowsToPersistInDb.length > 0 && typeof window !== 'undefined') {
    void (async () => {
      try {
        const CHUNK_SIZE = 100;
        for (let i = 0; i < rowsToPersistInDb.length; i += CHUNK_SIZE) {
          const chunk = rowsToPersistInDb.slice(i, i + CHUNK_SIZE);
          await client.from('candidates').upsert(chunk, { onConflict: 'id' });
        }
        invalidateCandidatesCache();
      } catch (err) {
        console.warn('[Supabase] No se pudo persistir la autoreparación en segundo plano:', err);
      }
    })();
  }

  const sortedCandidates = sortCandidatesByRegistrationDateDesc(candidates);
  const result = { candidates: sortedCandidates, detailedMap };
  if (typeof window !== 'undefined') {
    try { localStorage.setItem(CANDIDATES_CACHE_KEY, JSON.stringify({ savedAt: Date.now(), value: result })); } catch { /* Cache is optional. */ }
  }
  return result;
  };

  const promise = runFetch().finally(() => {
    if (inFlightCandidatesFetch === promise) {
      inFlightCandidatesFetch = null;
    }
  });
  inFlightCandidatesFetch = promise;
  return promise;
}

export async function saveCandidateToSupabase(
  candidate: Candidate,
  detailed?: CandidateDetailed,
  rawData?: Record<string, any>
): Promise<void> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase no está configurado. Define VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.');

  const payload: Record<string, any> = {
    id: candidate.id,
    name: candidate.name,
    email: candidate.email,
    phone: candidate.phone,
    specialty: candidate.specialty,
    department: candidate.department,
    stage: candidate.stage,
    stage_label: candidate.stageLabel,
    source: candidate.source,
    experience_years: candidate.experienceYears,
    education: candidate.education,
    bilingual_level: candidate.bilingualLevel,
    rating: candidate.rating,
    applied_date: candidate.appliedDate,
    tags: candidate.tags || [],
    detailed: detailed || {},
    updated_at: new Date().toISOString(),
  };
  if (rawData !== undefined) {
    payload.raw_data = rawData;
  }

  const { error } = await client.from('candidates').upsert(payload, { onConflict: 'id' });
  invalidateCandidatesCache();
  if (error) {
    throw new Error(`Error en Supabase: ${error.message}`);
  }
}

export async function deleteMultipleCandidatesFromSupabase(ids: string[]): Promise<void> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase no está configurado. Define VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.');
  if (ids.length === 0) return;

  const CHUNK_SIZE = 100;
  for (let i = 0; i < ids.length; i += CHUNK_SIZE) {
    const chunk = ids.slice(i, i + CHUNK_SIZE);
    const { error } = await client.from('candidates').delete().in('id', chunk);
    if (error) {
      invalidateCandidatesCache();
      throw new Error(`Error eliminando candidatos en Supabase: ${error.message}`);
    }
  }
  invalidateCandidatesCache();
}

// ==============================================================================
// MASSIVE INGESTION TO SUPABASE (HASTA 10.000 FILAS EN SEGUNDOS)
// ==============================================================================
export async function batchUpsertCandidatesToSupabase(
  records: { summary: Candidate; detailed?: CandidateDetailed; formRawData?: Record<string, any> }[],
  onProgress?: (progress: {
    total: number;
    processed: number;
    percentage: number;
    currentName?: string;
  }) => void
): Promise<{ successCount: number; errorCount: number; errors: string[] }> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase no está configurado. Añade la URL y la Anon Key.');
  }

  const BATCH_SIZE = 500; // PostgreSQL handles 500 rows per upsert effortlessly
  const total = records.length;
  let processed = 0;
  let successCount = 0;
  let errorCount = 0;
  const errors: string[] = [];

  for (let i = 0; i < total; i += BATCH_SIZE) {
    const chunk = records.slice(i, i + BATCH_SIZE);
    const rows = chunk.map((item) => ({
      id: item.summary.id,
      name: item.summary.name,
      email: item.summary.email,
      phone: item.summary.phone || '',
      specialty: item.summary.specialty || '',
      department: item.summary.department || '',
      stage: item.summary.stage || 'revision',
      stage_label: item.summary.stageLabel || 'Revisión Curricular',
      source: item.summary.source || 'Portal Claustro',
      experience_years: item.summary.experienceYears || 0,
      education: item.summary.education || '',
      bilingual_level: item.summary.bilingualLevel || 'B2',
      rating: item.summary.rating || 4.5,
      applied_date: item.summary.appliedDate || '',
      tags: item.summary.tags || [],
      detailed: item.detailed || {},
      raw_data: item.formRawData || {},
      updated_at: new Date().toISOString(),
    }));

    const { error } = await client.from('candidates').upsert(rows, { onConflict: 'id' });

    if (error) {
      console.error(`Error en lote Supabase ${i / BATCH_SIZE + 1}:`, error);
      errorCount += chunk.length;
      errors.push(`Error en bloque ${i + 1}-${i + chunk.length}: ${error.message}`);
    } else {
      successCount += chunk.length;
    }
    invalidateCandidatesCache();

    processed += chunk.length;
    if (onProgress) {
      onProgress({
        total,
        processed,
        percentage: Math.min(100, Math.round((processed / total) * 100)),
        currentName: chunk[chunk.length - 1]?.summary.name,
      });
    }

    // Small yield for UI refresh
    await new Promise((r) => setTimeout(r, 20));
  }

  return { successCount, errorCount, errors };
}

// ==============================================================================
// SCHOOLS SERVICE (18 Sedes en Supabase)
// ==============================================================================
export async function fetchSchoolsFromSupabase(): Promise<SchoolRecord[]> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase no está configurado. Define VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.');

  const { data, error } = await client.from('schools').select('*').order('nombre');
  if (error) throw new Error(`Error al cargar colegios desde Supabase: ${error.message}`);
  if (!data || data.length === 0) return INITIAL_SCHOOLS;

  return data.map((r: any) => ({
    id: r.id,
    codigo: r.codigo,
    nombre: r.nombre,
    ciudad: r.ciudad,
    provincia: r.provincia,
    comunidadAutonoma: r.comunidad_autonoma || '',
    zona: r.zona || '',
    direccion: r.direccion || '',
    telefono: r.telefono || '',
    tutorRrhhNombre: r.tutor_rrhh_nombre || '',
    tutorRrhhEmail: r.tutor_rrhh_email || '',
    etapasImpartidas: Array.isArray(r.etapas_impartidas) ? r.etapas_impartidas : [],
    driveFolderUrl: r.drive_folder_url || '',
    totalDocentes: Number(r.total_docentes) || 0,
    activo: r.activo ?? true,
  }));
}

export async function upsertSchoolsToSupabase(schools: SchoolRecord[]): Promise<void> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase no está configurado. Define VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.');
  if (schools.length === 0) return;

  const rows = schools.map((s) => ({
    id: s.id || `sch-${s.codigo.toLowerCase()}`,
    codigo: s.codigo,
    nombre: s.nombre,
    ciudad: s.ciudad,
    provincia: s.provincia,
    comunidad_autonoma: s.comunidadAutonoma,
    zona: s.zona,
    direccion: s.direccion,
    telefono: s.telefono,
    tutor_rrhh_nombre: s.tutorRrhhNombre,
    tutor_rrhh_email: s.tutorRrhhEmail,
    etapas_impartidas: s.etapasImpartidas,
    drive_folder_url: s.driveFolderUrl,
    total_docentes: s.totalDocentes,
    activo: s.activo,
    updated_at: new Date().toISOString(),
  }));

  const { error } = await client.from('schools').upsert(rows, { onConflict: 'id' });
  if (error) {
    throw new Error(`Error guardando colegios en Supabase: ${error.message}`);
  }
}

// ==============================================================================
// VACANCIES SERVICE (PostgreSQL)
// ==============================================================================
type VacancyReqMeta = {
  requiereDeca?: boolean;
  requiereCatalan?: boolean;
  requiereIngles?: boolean;
  requiereFrances?: boolean;
  vacancyCategory?: 'docente' | 'no_docente';
  keywordsCv?: string;
  subcategoriaPas?: string;
  etapas?: VacancyEtapa[];
  primeraTitulacion?: string;
  segundaTitulacion?: string;
  ordenProximidadGeografica?: boolean;
};

async function fetchVacancyReqMetaMap(client: ReturnType<typeof getSupabaseClient>): Promise<Record<string, VacancyReqMeta>> {
  if (!client) return {};
  try {
    const { data, error } = await client
      .from('settings')
      .select('data')
      .eq('id', 'vacancy_requirements_meta')
      .maybeSingle();
    if (!error && data?.data && typeof data.data === 'object') {
      return data.data as Record<string, VacancyReqMeta>;
    }
  } catch {
    // ignore fallback error
  }
  return {};
}

async function saveVacancyReqMetaEntry(
  client: ReturnType<typeof getSupabaseClient>,
  vacancyId: string,
  meta: VacancyReqMeta
): Promise<void> {
  if (!client) return;
  const current = await fetchVacancyReqMetaMap(client);
  const next = {
    ...current,
    [vacancyId]: meta,
  };
  await client.from('settings').upsert(
    {
      id: 'vacancy_requirements_meta',
      data: next,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' }
  );
}

export async function fetchVacanciesFromSupabase(): Promise<VacancyItem[]> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase no está configurado. Define VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.');

  const { data, error } = await client.from('vacancies').select('*').order('created_at', { ascending: false });
  if (error || !data) {
    throw new Error(`Error al cargar vacantes desde Supabase: ${error?.message || 'respuesta vacía'}`);
  }

  const metaMap = await fetchVacancyReqMetaMap(client);

  return data.map((r: any) => {
    const fallbackMeta = metaMap[r.id] || {};
    const inferredCategory: 'docente' | 'no_docente' =
      fallbackMeta.vacancyCategory ||
      r.vacancy_category ||
      (/^col[^-]+-\d+-ND-/i.test(r.num_registro || '') || r.etapa === 'PAS' ? 'no_docente' : 'docente');
    const hydratedEtapas: VacancyEtapa[] =
      inferredCategory === 'no_docente'
        ? ['PAS']
        : Array.isArray(fallbackMeta.etapas) && fallbackMeta.etapas.length > 0
        ? fallbackMeta.etapas
        : r.etapa
        ? [r.etapa as VacancyEtapa]
        : [];
    return {
      id: r.id,
      numRegistro: r.num_registro,
      fechaRegistro: r.fecha_registro,
      codigoColegio: r.codigo_colegio,
      nombreColegio: r.nombre_colegio,
      puestoVacante: r.puesto_vacante,
      vacancyCategory: inferredCategory,
      keywordsCv: fallbackMeta.keywordsCv ?? r.keywords_cv ?? undefined,
      etapa: (hydratedEtapas[0] || r.etapa) as VacancyEtapa,
      etapas: hydratedEtapas,
      subcategoriaPas: fallbackMeta.subcategoriaPas ?? r.subcategoria_pas ?? undefined,
      nombreAsignatura: r.nombre_asignatura,
      primeraTitulacion: fallbackMeta.primeraTitulacion ?? r.primera_titulacion ?? undefined,
      segundaTitulacion: fallbackMeta.segundaTitulacion ?? r.segunda_titulacion ?? undefined,
      ordenProximidadGeografica:
        fallbackMeta.ordenProximidadGeografica ?? r.orden_proximidad_geografica ?? false,
      requiereMasterHabilitacion: r.requiere_master_habilitacion,
      requiereDeca: r.requiere_deca ?? fallbackMeta.requiereDeca ?? false,
      requiereCatalan: r.requiere_catalan ?? fallbackMeta.requiereCatalan ?? false,
      requiereIngles: r.requiere_ingles ?? fallbackMeta.requiereIngles ?? false,
      requiereFrances: r.requiere_frances ?? fallbackMeta.requiereFrances ?? false,
      experienciaMinima: Number(r.experiencia_minima) || 0,
      motivoVacante: r.motivo_vacante,
      motivoCobertura: r.motivo_cobertura,
      canalReclutamiento: r.canal_reclutamiento,
      estadoProceso: r.estado_proceso,
      prioridad: r.prioridad,
      responsableSeleccion: r.responsable_seleccion,
      totalCandidatos: Number(r.total_candidatos) || 0,
      plazas: Number(r.plazas) || 1,
      publicada: r.publicada ?? true,
      fechaLimite: r.fecha_limite,
      observaciones: r.observaciones,
      candidateIds: Array.isArray(r.candidate_ids) ? Array.from(new Set<string>(r.candidate_ids)) : [],
    };
  });
}

export async function saveVacancyToSupabase(vac: VacancyItem): Promise<void> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase no está configurado. Define VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.');

  const basePayload = {
    id: vac.id,
    num_registro: vac.numRegistro,
    fecha_registro: vac.fechaRegistro,
    codigo_colegio: vac.codigoColegio,
    nombre_colegio: vac.nombreColegio,
    puesto_vacante: vac.puestoVacante,
    etapa: vac.etapa,
    nombre_asignatura: vac.nombreAsignatura,
    requiere_master_habilitacion: vac.requiereMasterHabilitacion,
    experiencia_minima: vac.experienciaMinima,
    motivo_vacante: vac.motivoVacante,
    motivo_cobertura: vac.motivoCobertura,
    canal_reclutamiento: vac.canalReclutamiento,
    estado_proceso: vac.estadoProceso,
    prioridad: vac.prioridad,
    responsable_seleccion: vac.responsableSeleccion,
    total_candidatos: vac.totalCandidatos,
    plazas: vac.plazas,
    publicada: vac.publicada,
    fecha_limite: vac.fechaLimite,
    observaciones: vac.observaciones,
    candidate_ids: vac.candidateIds || [],
    updated_at: new Date().toISOString(),
  };

  const extendedPayload = {
    ...basePayload,
    requiere_deca: Boolean(vac.requiereDeca),
    requiere_catalan: Boolean(vac.requiereCatalan),
    requiere_ingles: Boolean(vac.requiereIngles),
    requiere_frances: Boolean(vac.requiereFrances),
  };

  const metaToPersist: VacancyReqMeta = {
    requiereDeca: Boolean(vac.requiereDeca),
    requiereCatalan: Boolean(vac.requiereCatalan),
    requiereIngles: Boolean(vac.requiereIngles),
    requiereFrances: Boolean(vac.requiereFrances),
    vacancyCategory: vac.vacancyCategory,
    keywordsCv: vac.keywordsCv,
    subcategoriaPas: vac.subcategoriaPas,
    etapas: vac.etapas && vac.etapas.length > 0 ? vac.etapas : vac.etapa ? [vac.etapa] : [],
    primeraTitulacion: vac.primeraTitulacion?.trim() || undefined,
    segundaTitulacion: vac.segundaTitulacion?.trim() || undefined,
    ordenProximidadGeografica: Boolean(vac.ordenProximidadGeografica),
  };

  const { error } = await client.from('vacancies').upsert(extendedPayload, { onConflict: 'id' });
  if (error) {
    const msg = (error.message || '').toLowerCase();
    const isMissingColumn =
      error.code === 'PGRST204' ||
      error.code === '42703' ||
      msg.includes('requiere_deca') ||
      msg.includes('requiere_catalan') ||
      msg.includes('requiere_ingles') ||
      msg.includes('requiere_frances');
    if (isMissingColumn) {
      // Retry with whichever columns exist (strip only missing optional columns)
      const safeExtended: Record<string, any> = { ...basePayload };
      if (!msg.includes('requiere_deca')) safeExtended.requiere_deca = Boolean(vac.requiereDeca);
      if (!msg.includes('requiere_catalan')) safeExtended.requiere_catalan = Boolean(vac.requiereCatalan);
      if (!msg.includes('requiere_ingles')) safeExtended.requiere_ingles = Boolean(vac.requiereIngles);

      const { error: safeError } = await client.from('vacancies').upsert(safeExtended, { onConflict: 'id' });
      if (safeError) {
        const { error: baseError } = await client.from('vacancies').upsert(basePayload, { onConflict: 'id' });
        if (baseError) {
          throw new Error(`Error en Supabase: ${baseError.message}`);
        }
      }
      await saveVacancyReqMetaEntry(client, vac.id, metaToPersist);
      return;
    }
    throw new Error(`Error en Supabase: ${error.message}`);
  }

  await saveVacancyReqMetaEntry(client, vac.id, metaToPersist);
}

export async function deleteVacancyFromSupabase(id: string): Promise<void> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase no está configurado. Define VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.');

  const { error } = await client.from('vacancies').delete().eq('id', id);
  if (error) {
    throw new Error(`Error eliminando vacante en Supabase: ${error.message}`);
  }
}

export type AppRecordType = 'archived_candidates' | 'archived_vacancies' | 'events' | 'comparative_reports' | 'settings';

export async function fetchAppRecords<T>(recordType: AppRecordType): Promise<T[]> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase no está configurado. Define VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.');
  const { data, error } = await client.from('app_records').select('id, data').eq('record_type', recordType).order('updated_at', { ascending: false });
  if (error) throw new Error(`Error al cargar ${recordType} desde Supabase: ${error.message}`);
  return (data || []).map((row: any) => ({ ...row.data, id: row.id } as T));
}

export async function upsertAppRecord(recordType: AppRecordType, record: { id: string; [key: string]: any }): Promise<void> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase no está configurado. Define VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.');
  const { error } = await client.from('app_records').upsert({
    id: record.id,
    record_type: recordType,
    data: record,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'record_type,id' });
  if (error) throw new Error(`Error guardando ${recordType} en Supabase: ${error.message}`);
}

export async function deleteAppRecord(recordType: AppRecordType, id: string): Promise<void> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase no está configurado. Define VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.');
  const { error } = await client.from('app_records').delete().eq('record_type', recordType).eq('id', id);
  if (error) throw new Error(`Error eliminando ${recordType} de Supabase: ${error.message}`);
}

export async function deleteAppRecords(recordType: AppRecordType, ids: string[]): Promise<void> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase no está configurado. Define VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.');
  if (!ids.length) return;

  const CHUNK_SIZE = 100;
  for (let i = 0; i < ids.length; i += CHUNK_SIZE) {
    const chunk = ids.slice(i, i + CHUNK_SIZE);
    const { error } = await client.from('app_records').delete().eq('record_type', recordType).in('id', chunk);
    if (error) throw new Error(`Error eliminando ${recordType} de Supabase: ${error.message}`);
  }
}

let appRecordChannelSeq = 0;

export function subscribeAppRecords<T>(recordType: AppRecordType, callback: (records: T[]) => void): () => void {
  let active = true;
  const refresh = () => fetchAppRecords<T>(recordType).then((rows) => { if (active) callback(rows); }).catch((error) => console.error(error));
  void refresh();
  const channelName = `app-records-${recordType}-${++appRecordChannelSeq}`;
  const channel = getSupabaseClient()?.channel(channelName)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'app_records', filter: `record_type=eq.${recordType}` }, refresh)
    .subscribe();
  return () => { active = false; if (channel) void getSupabaseClient()?.removeChannel(channel); };
}

export async function saveSchoolToSupabase(school: SchoolRecord): Promise<void> {
  await upsertSchoolsToSupabase([school]);
}

export async function deleteSchoolFromSupabase(id: string): Promise<void> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase no está configurado. Define VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.');
  const { error } = await client.from('schools').delete().eq('id', id);
  if (error) throw new Error(`Error eliminando colegio de Supabase: ${error.message}`);
}

// ==============================================================================
// GOOGLE FORMS SYNC LOGS SERVICE (PostgreSQL)
// ==============================================================================
export interface FetchSyncLogsResult {
  logs: GoogleFormSyncLog[];
  missingTable: boolean;
  error?: string;
}

export async function fetchGoogleFormSyncLogsFromSupabase(limit = 150): Promise<FetchSyncLogsResult> {
  const client = getSupabaseClient();
  if (!client) {
    return { logs: [], missingTable: false, error: 'Supabase no está configurado.' };
  }

  const { data, error } = await client
    .from('google_form_sync_logs')
    .select('*')
    .order('submitted_at', { ascending: false, nullsFirst: false })
    .order('synced_at', { ascending: false })
    .limit(limit);

  if (error) {
    const isMissing = error.code === '42P01' || /does not exist/i.test(error.message);
    return {
      logs: [],
      missingTable: isMissing,
      error: isMissing
        ? 'Falta crear la tabla "google_form_sync_logs" en Supabase.'
        : error.message,
    };
  }

  const logs: GoogleFormSyncLog[] = (data || []).map((row: any) => ({
    id: row.id,
    formId: row.form_id,
    responseId: row.response_id || undefined,
    candidateId: row.candidate_id || undefined,
    candidateName: row.candidate_name || undefined,
    candidateEmail: row.candidate_email || undefined,
    submittedAt: row.submitted_at || row.synced_at || new Date().toISOString(),
    syncedAt: row.synced_at || new Date().toISOString(),
    origin: row.origin || 'google_forms_api',
    status: row.status === 'error' ? 'error' : 'success',
    errorMessage: row.error_message || undefined,
    errorDetails: row.error_details || undefined,
    rawPayload: row.raw_payload || undefined,
  }));

  return { logs, missingTable: false };
}

export async function upsertGoogleFormSyncLogsToSupabase(logs: GoogleFormSyncLog[]): Promise<{ missingTable: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client || logs.length === 0) {
    return { missingTable: false };
  }

  const rows = logs.map((log) => ({
    id: log.id,
    form_id: log.formId,
    response_id: log.responseId || null,
    candidate_id: log.candidateId || null,
    candidate_name: log.candidateName || null,
    candidate_email: log.candidateEmail || null,
    submitted_at: log.submittedAt || new Date().toISOString(),
    synced_at: log.syncedAt || new Date().toISOString(),
    origin: log.origin || 'google_forms_api',
    status: log.status,
    error_message: log.errorMessage || null,
    error_details: log.errorDetails || {},
    raw_payload: log.rawPayload || {},
  }));

  const { error } = await client.from('google_form_sync_logs').upsert(rows, { onConflict: 'id' });
  if (error) {
    const isMissing = error.code === '42P01' || /does not exist/i.test(error.message);
    return {
      missingTable: isMissing,
      error: error.message,
    };
  }
  return { missingTable: false };
}

export async function deleteGoogleFormSyncLogsFromSupabase(ids: string[]): Promise<{ missingTable: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client || ids.length === 0) {
    return { missingTable: false };
  }

  const CHUNK_SIZE = 100;
  for (let i = 0; i < ids.length; i += CHUNK_SIZE) {
    const chunk = ids.slice(i, i + CHUNK_SIZE);
    const { error } = await client.from('google_form_sync_logs').delete().in('id', chunk);
    if (error) {
      const isMissing = error.code === '42P01' || /does not exist/i.test(error.message);
      return {
        missingTable: isMissing,
        error: error.message,
      };
    }
  }
  return { missingTable: false };
}

// ==============================================================================
// SCRIPT DE GOOGLE FORMS A SUPABASE EN TIEMPO REAL (Apps Script)
// ==============================================================================
export function buildGoogleFormsAppsScript(
  supabaseUrl?: string,
  supabaseAnonKey?: string,
  formId = '1Y1aQBCk-nWzGs58-7xUS172Rx2v1EjkvzNmswxHJQ2k'
): string {
  const safeUrl = supabaseUrl || 'https://TU-PROYECTO.supabase.co';
  const safeKey = supabaseAnonKey || 'TU-VITE-SUPABASE-ANON-KEY';

  return `/**
 * PUSH INSTANTÁNEO (<1s) DESDE GOOGLE FORMS -> SUPABASE (Colegios Consolación)
 * Sin esperas ni sondeos: se dispara en el milisegundo en que alguien envía el formulario.
 *
 * INSTALACIÓN EN TU GOOGLE FORM (1 minuto):
 * 1. Abre tu Google Form -> icono de 3 puntos (⋮) arriba a la derecha -> "Editor de secuencias de comandos".
 * 2. Borra cualquier código previo, pega este script completo y pulsa Guardar (Ctrl+S).
 * 3. Opcional: selecciona "testSupabasePush" arriba y pulsa "Ejecutar" para verificar conexión y permisos.
 * 4. En el menú izquierdo haz clic en el icono del reloj ("Activadores") -> "+ Añadir activador":
 *    - Función que se ejecutará: onFormSubmitRealtime
 *    - Seleccionar origen del evento: Del formulario
 *    - Seleccionar tipo de evento: Al enviarse el formulario
 *    - Pulsa Guardar y autoriza. ¡Listo!
 */
var SUPABASE_URL = "${safeUrl}";
var SUPABASE_ANON_KEY = "${safeKey}";
var FORM_ID = "${formId}";

function onFormSubmitRealtime(e) {
  var responseId = "push-" + Date.now();
  var submittedIso = new Date().toISOString();
  var raw = {};
  var candId = "";
  var fullName = "Aspirante Google Forms";
  var email = "";

  try {
    if (e && e.response) {
      responseId = e.response.getId();
      submittedIso = e.response.getTimestamp().toISOString();
      var itemResponses = e.response.getItemResponses();

      for (var i = 0; i < itemResponses.length; i++) {
        var ir = itemResponses[i];
        var item = ir.getItem();
        var title = String(item.getTitle() || "").trim();
        var itemType = item.getType();
        var ans = ir.getResponse();

        if (itemType === FormApp.ItemType.GRID && Array.isArray(ans)) {
          var gridRows = item.asGridItem().getRows();
          for (var g = 0; g < gridRows.length; g++) {
            var valG = ans[g] ? String(ans[g]).trim() : "";
            if (valG) raw[title + " [" + gridRows[g] + "]"] = valG;
          }
        } else if (itemType === FormApp.ItemType.CHECKBOX_GRID && Array.isArray(ans)) {
          var cbRows = item.asCheckboxGridItem().getRows();
          for (var c = 0; c < cbRows.length; c++) {
            var rowAns = Array.isArray(ans[c]) ? ans[c].join(", ").trim() : String(ans[c] || "").trim();
            if (rowAns) raw[title + " [" + cbRows[c] + "]"] = rowAns;
          }
        } else if (itemType === FormApp.ItemType.FILE_UPLOAD) {
          var fileIds = Array.isArray(ans) ? ans : [ans];
          var links = [];
          for (var f = 0; f < fileIds.length; f++) {
            if (fileIds[f]) links.push("https://drive.google.com/open?id=" + String(fileIds[f]).trim());
          }
          if (links.length > 0) raw[title] = links.join(", ");
        } else {
          raw[title] = Array.isArray(ans) ? ans.join(", ").trim() : String(ans || "").trim();
        }
      }

      if (!raw["Email de contacto"] && e.response.getRespondentEmail) {
        var respEmail = e.response.getRespondentEmail();
        if (respEmail) raw["Email"] = respEmail;
      }
      raw["Marca temporal"] = Utilities.formatDate(new Date(submittedIso), "Europe/Madrid", "dd/MM/yyyy HH:mm:ss");
    } else if (e && e.namedValues) {
      for (var key in e.namedValues) {
        var joined = e.namedValues[key].join(", ").trim();
        if (joined) raw[key] = joined;
      }
    }

    raw["submittedAtIso"] = submittedIso;
    raw["googleFormResponseId"] = responseId;

    var getF = function() {
      for (var i = 0; i < arguments.length; i++) {
        var k = arguments[i];
        if (raw[k] !== undefined && String(raw[k]).trim() !== "") return String(raw[k]).trim();
      }
      return "";
    };

    var dni = getF("DNI ", "DNI", "DNI / NIE", "DNI/NIE", "NIF", "Documento").toUpperCase().replace(/\\s+/g, "");
    var nombre = getF("Nombre") || "Aspirante";
    var apellidos = getF("Apellidos", "Apellido");
    fullName = apellidos ? (nombre + " " + apellidos) : nombre;
    email = getF("Email de contacto", "Email", "Correo electrónico", "Dirección de correo electrónico").toLowerCase();
    var phone = getF("Teléfono de contacto", "Teléfono", "Móvil");
    var fechaNac = getF("Fecha de nacimiento");
    var ciudad = getF("Ciudad de residencia", "Localidad", "Ciudad", "Municipio");
    var provincia = getF("Provincia");

    var etapaRaw = getF("Etapa educativa de interés", "Etapa", "Etapa educativa", "Perfil / Etapa") || "Por clasificar";
    var vacante = getF("Nombre de la vacante (si aplica)", "Vacante específica");
    var etapaNorm = (etapaRaw + " " + vacante).toLowerCase();
    var isPasEtapa = /pas|administraci[oó]n|servicios|mantenimiento|limpiez|conserj|porter|cocin|comedor|recepci|monitor|vetlladora/i.test(etapaNorm);
    var department = "Secundaria y Bachillerato";
    var nivelesEducativos = ["Secundaria", "Bachillerato"];
    if (isPasEtapa) {
      department = "Personal de Administración y Servicios (PAS)";
      nivelesEducativos = ["PAS"];
    } else if (/infantil/i.test(etapaRaw) && /primaria/i.test(etapaRaw)) {
      department = "Educación Infantil y Primaria";
      nivelesEducativos = ["Infantil", "Primaria"];
    } else if (/infantil/i.test(etapaRaw)) {
      department = "Educación Infantil";
      nivelesEducativos = ["Infantil"];
    } else if (/primaria/i.test(etapaRaw)) {
      department = "Educación Primaria";
      nivelesEducativos = ["Primaria"];
    } else if (/orientaci/i.test(etapaRaw)) {
      department = "Departamento de Orientación";
      nivelesEducativos = ["Orientación"];
    }

    var tit1 = getF("1ª Titulación: Estudios de Grado/Licenciatura", "1ª Titulación", "Titulación 1", "Titulación") || (isPasEtapa ? "Personal PAS" : "Docencia Colegiada");
    var univ1 = getF("Universidad 1ª Titulación", "Universidad 1");
    var anio1 = getF("Año de finalización 1ª Titulación", "Año 1");
    var tit2 = getF("2ª Titulación (opcional): Estudios de Grado/Licenciatura", "2ª Titulación", "Titulación 2");
    var univ2 = getF("Universidad 2ª Titulación", "Universidad 2");
    var anio2 = getF("Año de finalización 2ª Titulación", "Año 2");

    var espInf = getF("Especialidad Maestro/a en Educación Infantil");
    var espPri = getF("Especialidad Maestro/a en Educación Primaria");
    var master = getF("Estudios de Máster", "Máster / Formación complementaria", "Máster");
    var univMaster = getF("Universidad del Máster", "Centro del Máster / Formación");
    var anioMaster = getF("Año de finalización del Máster", "Año Máster / Formación");
    var deca = /s[ií]/i.test(getF("DECA"));

    var ingles = getF("Nivel de Idiomas (acreditados) [Inglés]", "Inglés");
    var frances = getF("Nivel de Idiomas (acreditados) [Francés]", "Francés");
    var catalan = getF("Nivel de Idiomas (acreditados) [Catalán]", "Catalán");
    var valenciano = getF("Nivel de Idiomas (acreditados) [Valenciano]", "Valenciano");
    var certIngles = getF("Certificación del Inglés (entidad/instituto/organización que acredita el título)", "Certificación del Inglés").replace(/^[:\\-–\\s]+/, "");
    var capacitacion = getF("Certificado de capacitación para la enseñanza de idiomas", "Capacitación");

    var practicas = getF("¿Has realizado prácticas curriculares en alguno de nuestros centros?");
    var centroPracticas = getF("En caso afirmativo en la pregunta anterior, por favor indica el centro");
    var vinculacion = getF("Vinculación con la familia Consolación", "Vinculación con la institución");
    var colegiosRaw = getF("Colegio(s) de interés ", "Colegio(s) de interés", "Colegios de interés", "Localidades de interés", "Centro(s) de interés");
    var comoConocio = getF("¿Cómo has conocido la oferta?");
    var cvUrl = getF("Mi CV", "Enlace CV", "CV", "Currículum", "Adjunta tu CV");
    if (cvUrl && cvUrl.indexOf("http") !== 0) {
      cvUrl = "https://drive.google.com/open?id=" + cvUrl.split(",")[0].trim();
    }

    var SCHOOL_MAP = {
      "alcora": "Colegio \\"Puértolas Pardo\\" (L'Alcora - Castellón)",
      "benicarlo": "Colegio Consolación (Benicarló - Castellón)",
      "burriana": "Colegio Consolación (Burriana - Castellón)",
      "castellon": "Colegio Consolación (Castellón de la Plana)",
      "castellondelaplana": "Colegio Consolación (Castellón de la Plana)",
      "nules": "Colegio Consolación (Nules - Castellón)",
      "onda": "Colegio Consolación (Onda - Castellón)",
      "vilareal": "Colegio Consolación (Vila-real - Castellón)",
      "villarreal": "Colegio Consolación (Vila-real - Castellón)",
      "vinaros": "Colegio Consolación (Vinaròs - Castellón)",
      "vinaroz": "Colegio Consolación (Vinaròs - Castellón)",
      "caravaca": "Colegio Consolación (Caravaca de la Cruz - Murcia)",
      "espinardo": "Colegio Consolación (Murcia - Espinardo)",
      "murcia": "Colegio Consolación (Murcia - Espinardo)",
      "madrid": "Colegio Ntra. Sra. de la Consolación (Madrid - Chamartín)",
      "quintanar": "Colegio Consolación (Quintanar de la Orden - Toledo)",
      "quintanardelaorden": "Colegio Consolación (Quintanar de la Orden - Toledo)",
      "villacanas": "Colegio Consolación (Villacañas - Toledo)",
      "zaragoza": "Colegio Consolación (Zaragoza)",
      "ciutadella": "Colegio Consolación (Ciutadella - Menorca)",
      "ciudadela": "Colegio Consolación (Ciutadella - Menorca)",
      "reus": "Colegio Consolación (Reus - Tarragona)",
      "tortosa": "Colegio Consolación (Tortosa - Tarragona)"
    };
    candId = dni ? ("cand-" + dni.toLowerCase().replace(/[^a-z0-9]/g, "")) : ("cand-gf-" + responseId);
    var appliedDate = Utilities.formatDate(new Date(submittedIso), "Europe/Madrid", "dd/MM/yyyy");
    var colegiosList = colegiosRaw ? colegiosRaw.split(/[,;\\n]/).map(function(s){
      var clean = s.trim();
      var key = clean.toLowerCase().normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").replace(/[^a-z0-9]/g, "");
      return SCHOOL_MAP[key] || clean;
    }).filter(Boolean) : [];
    var tags = ["Google Forms", "Push Instantáneo"];
    if (deca) tags.push("DECA");
    if (ingles) tags.push("Inglés " + ingles);
    if (valenciano) tags.push("Valenciano " + valenciano);
    if (catalan) tags.push("Catalán " + catalan);

    var detailedPayload = {
      id: candId,
      refId: "Ref: GF/" + appliedDate.slice(-4),
      driveFolderUrl: cvUrl || "https://drive.google.com/drive/folders/1KCdGQnnyx4KQi4sJptFvyoCpdZsS9jVq",
      estadoGeneral: "En Proceso",
      personal: {
        dni: dni,
        apellidos: apellidos,
        nombre: nombre,
        fechaNacimiento: fechaNac,
        telefono: phone,
        email: email || (candId + "@consolacion.edu"),
        ciudad: ciudad,
        provincia: provincia,
        cvArchivo: cvUrl ? ("CV_" + nombre + "_" + apellidos.replace(/\\s+/g, "_") + ".pdf") : "",
        cvTamano: "Enlace Google Drive"
      },
      titulacion: {
        primeraTitulacion: { estudios: tit1, universidad: univ1, anioFinalizacion: anio1 },
        segundaTitulacion: tit2 ? { estudios: tit2, universidad: univ2, anioFinalizacion: anio2 } : undefined,
        especialidades: {
          infantil: Boolean(espInf) && !/^no$/i.test(espInf),
          primaria: Boolean(espPri) && !/^no$/i.test(espPri)
        },
        master: { estudios: master, universidad: univMaster, anioFinalizacion: anioMaster, deca: deca },
        idiomas: {
          ingles: ingles,
          frances: frances,
          catalan: catalan,
          valenciano: valenciano,
          certificacionIngles: certIngles,
          certificadoCapacitacion: Boolean(capacitacion) && !/^no$/i.test(capacitacion)
        }
      },
      postulaA: {
        practicasCurriculares: /s[ií]/i.test(practicas),
        centroPracticas: centroPracticas,
        vinculacionConsolacion: vinculacion,
        nivelesEducativos: nivelesEducativos,
        colegiosInteres: colegiosList,
        vacanteEspecifica: vacante,
        comoConocioOferta: comoConocio,
        cvNombreArchivo: cvUrl ? ("CV_" + nombre + ".pdf") : "",
        cvTamano: "Enlace Google Drive"
      }
    };

    var candidatePayload = {
      id: candId,
      name: fullName,
      email: email || (candId + "@consolacion.edu"),
      phone: phone,
      specialty: tit1,
      department: department,
      stage: "revision",
      stage_label: "Revisión Curricular",
      source: "Portal Claustro",
      experience_years: 3,
      education: tit1,
      bilingual_level: ingles || (valenciano || catalan ? "C1" : "No especificado"),
      rating: 4.8,
      applied_date: appliedDate,
      tags: tags,
      detailed: detailedPayload,
      raw_data: raw,
      updated_at: new Date().toISOString()
    };

    postToSupabase("/rest/v1/candidates", candidatePayload);
    postToSupabase("/rest/v1/google_form_sync_logs", {
      id: FORM_ID + "__" + responseId,
      form_id: FORM_ID,
      response_id: responseId,
      candidate_id: candId,
      candidate_name: fullName,
      candidate_email: email || candidatePayload.email,
      submitted_at: submittedIso,
      synced_at: new Date().toISOString(),
      origin: "apps_script_push",
      status: "success",
      raw_payload: raw
    });
  } catch (err) {
    try {
      postToSupabase("/rest/v1/google_form_sync_logs", {
        id: FORM_ID + "__" + responseId + "__err",
        form_id: FORM_ID,
        response_id: responseId,
        candidate_id: candId || null,
        candidate_name: fullName,
        candidate_email: email || null,
        submitted_at: submittedIso,
        synced_at: new Date().toISOString(),
        origin: "apps_script_push",
        status: "error",
        error_message: String(err && err.message ? err.message : err),
        raw_payload: raw
      });
    } catch (_) {}
  }
}

function testSupabasePush() {
  var res = UrlFetchApp.fetch(SUPABASE_URL + "/rest/v1/google_form_sync_logs?select=id&limit=1", {
    method: "get",
    muteHttpExceptions: true,
    headers: {
      "apikey": SUPABASE_ANON_KEY,
      "Authorization": "Bearer " + SUPABASE_ANON_KEY
    }
  });
  Logger.log("HTTP " + res.getResponseCode() + " -> " + res.getContentText());
}

function postToSupabase(path, payload) {
  var res = UrlFetchApp.fetch(SUPABASE_URL + path, {
    method: "post",
    contentType: "application/json",
    muteHttpExceptions: true,
    headers: {
      "apikey": SUPABASE_ANON_KEY,
      "Authorization": "Bearer " + SUPABASE_ANON_KEY,
      "Prefer": "resolution=merge-duplicates,return=minimal"
    },
    payload: JSON.stringify(payload)
  });
  var code = res.getResponseCode();
  if (code >= 400) {
    throw new Error("Supabase HTTP " + code + ": " + res.getContentText());
  }
}
`;
}

export const GOOGLE_APPS_SCRIPT_SAMPLE = buildGoogleFormsAppsScript();


