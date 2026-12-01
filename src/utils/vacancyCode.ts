import { VacancyEtapa, VacancyItem } from '../types';

/**
 * Normaliza el código del colegio configurado en Ajustes -> Ficha del centro
 * al prefijo oficial de registro de vacante: ej. "13" -> "col13", "08" -> "col08".
 */
export function formatVacancySchoolPrefix(codigoColegio?: string): string {
  const raw = (codigoColegio || '').trim();
  if (!raw) return 'col00';
  const cleaned = raw.replace(/^col[-_\s]*/i, '').trim();
  if (!cleaned) return 'col00';
  return `col${cleaned.toLowerCase()}`;
}

/**
 * Calcula el código de curso escolar de 4 dígitos (ej. "2627" para 2026/27)
 * a partir de una cadena de curso ("2026/27", "26-27", "2627") o fecha ("YYYY-MM-DD").
 */
export function formatVacancyCourseCode(cursoOrDate?: string): string {
  const raw = (cursoOrDate || '').trim();

  if (/^\d{4}$/.test(raw) && !raw.startsWith('20')) {
    return raw;
  }

  const courseMatch = raw.match(/^(?:20)?(\d{2})\s*[-/]\s*(?:20)?(\d{2})$/);
  if (courseMatch) {
    return `${courseMatch[1]}${courseMatch[2]}`;
  }

  let year: number | null = null;
  let month: number | null = null;

  const isoMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    year = parseInt(isoMatch[1], 10);
    month = parseInt(isoMatch[2], 10);
  } else {
    const esMatch = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (esMatch) {
      month = parseInt(esMatch[2], 10);
      year = parseInt(esMatch[3], 10);
    }
  }

  if (year === null || month === null || Number.isNaN(year) || Number.isNaN(month)) {
    const now = new Date();
    year = now.getFullYear();
    month = now.getMonth() + 1;
  }

  // El curso escolar va de septiembre (9) a agosto (8)
  const startYear = month >= 9 ? year : year - 1;
  const endYear = startYear + 1;
  return `${String(startYear).slice(-2)}${String(endYear).slice(-2)}`;
}

/**
 * Formatea el código de etapa para el identificador de vacante (INF, PRIM, SEC, BACH, PAS, CFGM, FP, AULA03).
 */
export function formatVacancyEtapaCode(etapa?: VacancyEtapa | string): string {
  const clean = (etapa || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  return clean || '---';
}

export function getAcademicCourseLabelFromCode(courseCode: string): string {
  if (/^\d{4}$/.test(courseCode)) {
    return `20${courseCode.slice(0, 2)}/${courseCode.slice(2, 4)}`;
  }
  return '2026/27';
}

/**
 * Genera el número oficial de registro de vacante con el formato:
 *   numero colegio + curso + etapa + numero correlativo
 * Ejemplo: col13-2627-INF-01 (colegio 13 Reus, curso 26-27, etapa Infantil, correlativo 01)
 */
export function buildVacancyRegistrationNumber(params: {
  codigoColegio?: string;
  cursoOrDate?: string;
  etapa?: VacancyEtapa | string;
  vacancyCategory?: 'docente' | 'no_docente';
  existingVacancies?: VacancyItem[];
  excludeVacancyId?: string;
}): string {
  const isNoDocente = params.vacancyCategory === 'no_docente';
  const effectiveEtapa = isNoDocente ? 'ND' : params.etapa;
  const hasSchool = Boolean((params.codigoColegio || '').trim());
  const hasEtapa = Boolean((effectiveEtapa || '').trim());

  const schoolPart = hasSchool ? formatVacancySchoolPrefix(params.codigoColegio) : 'colXX';
  const coursePart = formatVacancyCourseCode(params.cursoOrDate);
  const etapaPart = hasEtapa ? formatVacancyEtapaCode(effectiveEtapa) : 'ETAPA';
  const prefix = `${schoolPart}-${coursePart}-${etapaPart}-`;

  if (!hasSchool || !hasEtapa) {
    return `${prefix}01`;
  }

  const existing = params.existingVacancies || [];
  let maxSeq = 0;
  const prefixLower = prefix.toLowerCase();

  for (const vac of existing) {
    if (params.excludeVacancyId && vac.id === params.excludeVacancyId) continue;
    const reg = (vac.numRegistro || '').trim();
    if (reg.toLowerCase().startsWith(prefixLower)) {
      const tail = reg.slice(prefix.length);
      const numMatch = tail.match(/^(\d+)/);
      if (numMatch) {
        const parsed = parseInt(numMatch[1], 10);
        if (!Number.isNaN(parsed) && parsed > maxSeq) {
          maxSeq = parsed;
        }
      }
    }
  }

  const nextSeq = String(maxSeq + 1).padStart(2, '0');
  return `${prefix}${nextSeq}`;
}
