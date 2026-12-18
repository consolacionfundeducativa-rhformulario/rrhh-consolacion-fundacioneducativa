import type { VacancyItem } from '../types';

/** Curso escolar de una fecha (de septiembre a agosto): «2026-12-18» → «2026/27». */
export function academicYearOfIso(iso?: string): string {
  const m = /^(\d{4})-(\d{2})/.exec(iso || '');
  if (!m) return '';
  const year = Number(m[1]);
  const start = Number(m[2]) >= 9 ? year : year - 1;
  return `${start}/${String((start + 1) % 100).padStart(2, '0')}`;
}

/**
 * Curso escolar de una vacante: el que lleva su número de registro («col15-2627-PRIM-01»)
 * o, si no, el de su fecha de registro.
 */
export function vacancyAcademicYear(vac: Pick<VacancyItem, 'numRegistro' | 'fechaRegistro'>): string {
  const m = /(?:^|-)(\d{2})(\d{2})(?:-|$)/.exec(vac.numRegistro || '');
  if (m && (Number(m[1]) + 1) % 100 === Number(m[2])) return `20${m[1]}/${m[2]}`;
  return academicYearOfIso(vac.fechaRegistro);
}
