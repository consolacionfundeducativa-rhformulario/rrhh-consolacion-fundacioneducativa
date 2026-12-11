import type { SchoolRecord } from '../data/settingsMock';

/**
 * Nombre corto de un centro para listas y tablas. Todos los colegios se llaman
 * «Colegio Ntra. Sra. Consolación-<lugar>», así que lo que los distingue es el lugar:
 * se usa la ciudad (con sus tildes). Lo que no es un colegio (la Sede Central) conserva
 * su propio nombre. El nombre completo se reserva para el título emergente.
 */
export function schoolShortName(school?: Pick<SchoolRecord, 'nombre' | 'ciudad'> | null, rawName?: string): string {
  const fullName = (school?.nombre || rawName || '').replace(/\s*\([^)]*\)\s*$/, '').trim();
  const dash = fullName.indexOf('-');
  const afterDash = dash >= 0 ? fullName.slice(dash + 1).trim() : '';
  const isColegio = /^colegio\b/i.test(fullName);
  if (!isColegio && afterDash) return afterDash;

  const cityFromRaw = rawName?.match(/\(([^)]+)\)\s*$/)?.[1]?.trim();
  return school?.ciudad?.trim() || cityFromRaw || afterDash || fullName;
}
