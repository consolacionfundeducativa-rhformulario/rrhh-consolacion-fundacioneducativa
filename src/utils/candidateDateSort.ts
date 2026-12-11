import type { Candidate, CandidateDetailed } from '../types';

const PLACEHOLDER_DATE_RE = /^(marca\s*temporal|fecha(\s+de)?\s+registro|sin\s+fecha|[-—]+)$/i;

/**
 * Parses candidate registration dates or timestamps into epoch milliseconds
 * preserving time-of-day precision when available. Returns -1 when invalid/empty.
 *
 * Supported formats:
 * - DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY (with optional HH:mm[:ss])
 * - YYYY-MM-DD, YYYY/MM/DD (with optional [T ]HH:mm[:ss][.sss][Z|+HH:MM])
 * - Standard ISO / Date.parse strings
 */
export function parseCandidateRegistrationMs(raw?: string): number {
  if (!raw) return -1;
  const trimmed = String(raw).trim();
  if (!trimmed || PLACEHOLDER_DATE_RE.test(trimmed)) return -1;

  // ISO or SQL timestamps with explicit timezone (e.g. Z or +02:00 / -05:00)
  if (/^\d{4}-\d{1,2}-\d{1,2}[T\s]\d{1,2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed)) {
    const ms = Date.parse(trimmed.replace(' ', 'T'));
    return Number.isNaN(ms) ? -1 : ms;
  }

  // YYYY-MM-DD or YYYY/MM/DD or YYYY.MM.DD with optional local HH:mm[:ss]
  const ymd = trimmed.match(
    /^(\d{4})[/.-](\d{1,2})[/.-](\d{1,2})(?:[\sT]+(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?)?$/
  );
  if (ymd) {
    const year = parseInt(ymd[1], 10);
    const month = parseInt(ymd[2], 10);
    const day = parseInt(ymd[3], 10);
    if (month < 1 || month > 12 || day < 1 || day > 31) return -1;
    const hour = ymd[4] ? parseInt(ymd[4], 10) : 0;
    const min = ymd[5] ? parseInt(ymd[5], 10) : 0;
    const sec = ymd[6] ? parseInt(ymd[6], 10) : 0;
    const ms = new Date(year, month - 1, day, hour, min, sec).getTime();
    return Number.isNaN(ms) ? -1 : ms;
  }

  // DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY with optional HH:mm[:ss]
  const dmy = trimmed.match(
    /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})(?:[\sT]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/
  );
  if (dmy) {
    const day = parseInt(dmy[1], 10);
    const month = parseInt(dmy[2], 10);
    let year = parseInt(dmy[3], 10);
    if (year < 100) year += 2000;
    if (month < 1 || month > 12 || day < 1 || day > 31) return -1;
    const hour = dmy[4] ? parseInt(dmy[4], 10) : 0;
    const min = dmy[5] ? parseInt(dmy[5], 10) : 0;
    const sec = dmy[6] ? parseInt(dmy[6], 10) : 0;
    const ms = new Date(year, month - 1, day, hour, min, sec).getTime();
    return Number.isNaN(ms) ? -1 : ms;
  }

  const parsed = Date.parse(trimmed);
  return Number.isNaN(parsed) ? -1 : parsed;
}

/**
 * Parses a date string into local midnight milliseconds (day granularity),
 * suitable for inclusive date-range filtering (Desde / Hasta).
 */
export function parseDateOnlyDayMs(raw?: string): number {
  const fullMs = parseCandidateRegistrationMs(raw);
  if (fullMs === -1) return -1;
  const dt = new Date(fullMs);
  return new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()).getTime();
}

function sameOrAdjacentCalendarDay(msA: number, msB: number): boolean {
  if (msA === -1 || msB === -1) return false;
  return Math.abs(msA - msB) <= 36 * 60 * 60 * 1000;
}

/**
 * Resolves the highest-precision registration timestamp string available for a DB row
 * without allowing batch-import `created_at` to override historical Form dates.
 */
export function resolveCandidateRegisteredAt(
  appliedDate?: string,
  rawData?: Record<string, any>,
  createdAt?: string
): string | undefined {
  const appliedDayMs = parseDateOnlyDayMs(appliedDate);

  const rawSubmitted = typeof rawData?.submittedAtIso === 'string' ? rawData.submittedAtIso.trim() : '';
  const rawSubmittedMs = parseCandidateRegistrationMs(rawSubmitted);
  if (rawSubmittedMs !== -1 && (appliedDayMs === -1 || sameOrAdjacentCalendarDay(rawSubmittedMs, appliedDayMs))) {
    return rawSubmitted;
  }

  const rawMarca = typeof rawData?.['Marca temporal'] === 'string' ? rawData['Marca temporal'].trim() : '';
  const rawMarcaMs = parseCandidateRegistrationMs(rawMarca);
  if (rawMarcaMs !== -1 && (appliedDayMs === -1 || sameOrAdjacentCalendarDay(rawMarcaMs, appliedDayMs))) {
    return rawMarca;
  }

  const cleanApplied = (appliedDate || '').trim();
  const rawCreated = typeof createdAt === 'string' ? createdAt.trim() : '';
  const rawCreatedMs = parseCandidateRegistrationMs(rawCreated);
  if (rawCreatedMs !== -1 && (appliedDayMs === -1 || sameOrAdjacentCalendarDay(rawCreatedMs, appliedDayMs))) {
    return rawCreated;
  }

  return cleanApplied || undefined;
}

/**
 * Extracts the best registration timestamp (ms) from a Candidate summary
 * (and optionally CandidateDetailed / rawData fallback). Returns -1 if undated.
 */
export function getCandidateRegistrationMs(
  cand?: Pick<Candidate, 'appliedDate' | 'registeredAt'>,
  detailed?: CandidateDetailed,
  rawData?: Record<string, any>
): number {
  if (!cand && !rawData) return -1;

  const regMs = parseCandidateRegistrationMs(cand?.registeredAt);
  const appliedFullMs = parseCandidateRegistrationMs(cand?.appliedDate);

  if (regMs !== -1) {
    if (appliedFullMs === -1 || sameOrAdjacentCalendarDay(regMs, appliedFullMs)) {
      return regMs;
    }
  }

  if (rawData) {
    const rawSubMs = parseCandidateRegistrationMs(rawData.submittedAtIso);
    if (rawSubMs !== -1 && (appliedFullMs === -1 || sameOrAdjacentCalendarDay(rawSubMs, appliedFullMs))) {
      return rawSubMs;
    }
    const rawMarcaMs = parseCandidateRegistrationMs(rawData['Marca temporal']);
    if (rawMarcaMs !== -1 && (appliedFullMs === -1 || sameOrAdjacentCalendarDay(rawMarcaMs, appliedFullMs))) {
      return rawMarcaMs;
    }
  }

  if (appliedFullMs !== -1) return appliedFullMs;

  const histDate = detailed?.historialCursos?.[0]?.fecha;
  const histMs = parseCandidateRegistrationMs(histDate);
  return histMs !== -1 ? histMs : -1;
}

/**
 * Fecha de registro ya calculada, por candidato. Al ordenar miles de candidatos cada uno se
 * compara muchas veces: así su fecha se interpreta una sola vez. Se guarda junto con los dos
 * textos de origen y solo vale mientras no cambien.
 */
const registrationMsCache = new WeakMap<object, { registeredAt?: string; appliedDate?: string; ms: number }>();

function getSummaryRegistrationMs(cand: Pick<Candidate, 'appliedDate' | 'registeredAt'>): number {
  const hit = registrationMsCache.get(cand);
  if (hit && hit.registeredAt === cand.registeredAt && hit.appliedDate === cand.appliedDate) return hit.ms;
  const ms = getCandidateRegistrationMs(cand);
  registrationMsCache.set(cand, { registeredAt: cand.registeredAt, appliedDate: cand.appliedDate, ms });
  return ms;
}

/**
 * Comparator sorting candidates by registration date descending
 * (most recently received registrations first; undated records last).
 */
export function compareCandidateRegistrationDateDesc(
  a: Pick<Candidate, 'appliedDate' | 'registeredAt'>,
  b: Pick<Candidate, 'appliedDate' | 'registeredAt'>
): number {
  const aMs = getSummaryRegistrationMs(a);
  const bMs = getSummaryRegistrationMs(b);
  if (aMs === -1 && bMs === -1) return 0;
  if (aMs === -1) return 1;
  if (bMs === -1) return -1;
  return bMs - aMs;
}

/**
 * Deduplicates a list of records by `id` while preserving array order.
 */
export function dedupeCandidatesById<T extends { id?: string }>(list: readonly T[]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of list) {
    const id = item?.id;
    if (id) {
      if (seen.has(id)) continue;
      seen.add(id);
    }
    out.push(item);
  }
  return out;
}

/**
 * Returns a new array of candidates sorted by registration date descending
 * (most recent first).
 */
export function sortCandidatesByRegistrationDateDesc<T extends Pick<Candidate, 'appliedDate' | 'registeredAt'>>(
  list: readonly T[]
): T[] {
  // Calcula la fecha de cada candidato una sola vez (no en cada comparación) y ordena de forma
  // estable: mismo resultado que compareCandidateRegistrationDateDesc, mucho más rápido.
  const keyed = list.map((item) => ({ item, ms: getCandidateRegistrationMs(item) }));
  keyed.sort((a, b) => {
    if (a.ms === -1 && b.ms === -1) return 0;
    if (a.ms === -1) return 1;
    if (b.ms === -1) return -1;
    return b.ms - a.ms;
  });
  return keyed.map((entry) => entry.item);
}
