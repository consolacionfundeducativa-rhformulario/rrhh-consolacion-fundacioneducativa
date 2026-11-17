import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { Candidate, CandidateDetailed, VacancyItem, InterviewEvent } from '../types';
import { SchoolRecord, INITIAL_SCHOOLS } from '../data/settingsMock';
import { getEmptyCandidateDetails } from '../data/candidateDetailsMock';
import { autoHealCandidate } from './canonicalCandidates';

const CANDIDATES_CACHE_KEY = 'claustro_supabase_candidates_v1';
const CANDIDATES_CACHE_TTL = 5 * 60 * 1000;
export function invalidateCandidatesCache(): void {
  if (typeof window !== 'undefined') localStorage.removeItem(CANDIDATES_CACHE_KEY);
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

export function setSupabaseConfig(url: string, anonKey: string): void {
  throw new Error('La conexión a Supabase se configura mediante variables de entorno.');
}

export function clearSupabaseConfig(): void {
  throw new Error('La conexión a Supabase se configura mediante variables de entorno.');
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
      message: 'Faltan la URL o la Anon Key de Supabase. Configúralas en el panel de Ajustes.',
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
    try {
      const cached = JSON.parse(localStorage.getItem(CANDIDATES_CACHE_KEY) || 'null');
      if (cached && Date.now() - cached.savedAt < CANDIDATES_CACHE_TTL) return cached.value;
    } catch { localStorage.removeItem(CANDIDATES_CACHE_KEY); }
  }

  const PAGE_SIZE = 1000;
  let allRows: any[] = [];
  let from = 0;
  let keepGoing = true;

  while (keepGoing) {
    const to = from + PAGE_SIZE - 1;
    const { data, error } = await client
      .from('candidates')
      .select('*')
      .order('updated_at', { ascending: false })
      .range(from, to);

    if (error) {
      console.error('[Supabase] Error al cargar candidatos:', error);
      throw new Error(`Error al cargar candidatos desde Supabase: ${error.message}`);
    }

    if (!data || data.length === 0) {
      keepGoing = false;
    } else {
      allRows = allRows.concat(data);
      if (data.length < PAGE_SIZE) {
        keepGoing = false;
      } else {
        from += PAGE_SIZE;
      }
    }
  }

  const candidates: Candidate[] = [];
  const detailedMap: Record<string, CandidateDetailed> = {};

  allRows.forEach((row: any) => {
    const rawSummary: Candidate = {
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
    };

    const rawDetailed: CandidateDetailed =
      row.detailed && Object.keys(row.detailed).length > 0
        ? {
            ...getEmptyCandidateDetails(rawSummary),
            ...row.detailed,
            id: row.id,
          }
        : getEmptyCandidateDetails(rawSummary);

    // Auto-heal accents, shifted columns (specialty, department, stages), and school preferences
    const { healedSummary, healedDetailed } = autoHealCandidate(rawSummary, rawDetailed);

    candidates.push(healedSummary);
    detailedMap[row.id] = healedDetailed;
  });

  const result = { candidates, detailedMap };
  if (typeof window !== 'undefined') {
    try { localStorage.setItem(CANDIDATES_CACHE_KEY, JSON.stringify({ savedAt: Date.now(), value: result })); } catch { /* Cache is optional. */ }
  }
  return result;
}

export async function saveCandidateToSupabase(
  candidate: Candidate,
  detailed?: CandidateDetailed,
  rawData?: Record<string, any>
): Promise<void> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase no está configurado. Define VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.');

  const payload = {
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
    raw_data: rawData || {},
    updated_at: new Date().toISOString(),
  };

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

  const { error } = await client.from('candidates').delete().in('id', ids);
  invalidateCandidatesCache();
  if (error) {
    throw new Error(`Error eliminando candidatos en Supabase: ${error.message}`);
  }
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
export async function fetchVacanciesFromSupabase(): Promise<VacancyItem[]> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase no está configurado. Define VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.');

  const { data, error } = await client.from('vacancies').select('*').order('created_at', { ascending: false });
  if (error || !data) {
    throw new Error(`Error al cargar vacantes desde Supabase: ${error?.message || 'respuesta vacía'}`);
  }

  return data.map((r: any) => ({
    id: r.id,
    numRegistro: r.num_registro,
    fechaRegistro: r.fecha_registro,
    codigoColegio: r.codigo_colegio,
    nombreColegio: r.nombre_colegio,
    puestoVacante: r.puesto_vacante,
    etapa: r.etapa,
    nombreAsignatura: r.nombre_asignatura,
    requiereMasterHabilitacion: r.requiere_master_habilitacion,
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
    candidateIds: Array.isArray(r.candidate_ids) ? r.candidate_ids : [],
  }));
}

export async function saveVacancyToSupabase(vac: VacancyItem): Promise<void> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase no está configurado. Define VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.');

  const payload = {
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

  const { error } = await client.from('vacancies').upsert(payload, { onConflict: 'id' });
  if (error) {
    throw new Error(`Error en Supabase: ${error.message}`);
  }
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
  const { error } = await client.from('app_records').delete().eq('record_type', recordType).in('id', ids);
  if (error) throw new Error(`Error eliminando ${recordType} de Supabase: ${error.message}`);
}

export function subscribeAppRecords<T>(recordType: AppRecordType, callback: (records: T[]) => void): () => void {
  let active = true;
  const refresh = () => fetchAppRecords<T>(recordType).then((rows) => { if (active) callback(rows); }).catch((error) => console.error(error));
  void refresh();
  const channel = getSupabaseClient()?.channel(`app-records-${recordType}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'app_records', filter: `record_type=eq.${recordType}` }, refresh)
    .subscribe();
  const timer = window.setInterval(refresh, 30_000);
  return () => { active = false; window.clearInterval(timer); if (channel) void getSupabaseClient()?.removeChannel(channel); };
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
// SCRIPT DE GOOGLE FORMS A SUPABASE AUTOMÁTICO (Apps Script)
// ==============================================================================
export const GOOGLE_APPS_SCRIPT_SAMPLE = `/**
 * Código para Google Apps Script (Extensiones > Apps Script en la hoja de cálculo de Google Forms).
 * Envía cada nueva respuesta del formulario directamente a Supabase al instante.
 */
function onFormSubmit(e) {
  var SUPABASE_URL = "https://TU-PROYECTO.supabase.co";
  var SUPABASE_ANON_KEY = "TU-CLAVE-ANON-KEY";

  var row = e.namedValues;
  var dni = (row['DNI'] ? row['DNI'][0] : (row['DNI '] ? row['DNI '][0] : '')).trim();
  var nombre = (row['Nombre'] ? row['Nombre'][0] : '').trim();
  var apellidos = (row['Apellidos'] ? row['Apellidos'][0] : (row[' '] ? row[' '][0] : '')).trim();
  var id = 'cand-' + (dni ? dni.toLowerCase().replace(/\\s/g, '') : Date.now());

  var payload = {
    id: id,
    name: nombre + ' ' + apellidos,
    email: (row['Email de contacto'] ? row['Email de contacto'][0] : '').trim(),
    phone: (row['Teléfono de contacto'] ? row['Teléfono de contacto'][0] : '').trim(),
    specialty: (row['1ª Titulación: Estudios de Grado/Licenciatura'] ? row['1ª Titulación: Estudios de Grado/Licenciatura'][0] : 'Docencia'),
    department: (row['Etapa'] ? row['Etapa'][0] : 'Educación Primaria'),
    stage: 'revision',
    stage_label: 'Revisión Curricular',
    source: 'Google Forms',
    bilingual_level: (row['Nivel de Idiomas (acreditados) [Inglés]'] ? row['Nivel de Idiomas (acreditados) [Inglés]'][0] : 'B2'),
    education: (row['1ª Titulación: Estudios de Grado/Licenciatura'] ? row['1ª Titulación: Estudios de Grado/Licenciatura'][0] : 'Grado'),
    rating: 4.8,
    applied_date: Utilities.formatDate(new Date(), "Europe/Madrid", "dd/MM/yyyy"),
    raw_data: row,
    updated_at: new Date().toISOString()
  };

  var options = {
    method: 'post',
    contentType: 'application/json',
    headers: {
      'apikey': SUPABASE_ANON_KEY,
      'Authorization': 'Bearer ' + SUPABASE_ANON_KEY,
      'Prefer': 'resolution=merge-duplicates'
    },
    payload: JSON.stringify(payload)
  };

  UrlFetchApp.fetch(SUPABASE_URL + '/rest/v1/candidates', options);
}
`;
