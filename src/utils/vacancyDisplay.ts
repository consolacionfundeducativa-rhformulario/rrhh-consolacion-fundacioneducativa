import type { VacancyEtapa, VacancyItem } from '../types';
import type { SchoolRecord } from '../data/settingsMock';
import { resolveSchoolRecord } from './fundacionStorage';
import { schoolShortName } from './schoolDisplay';
import { displayCase, isPlaceholderValue, joinEs } from './displayText';
import { getVacancyEtapas, isNonTeachingVacancy } from './vacancyMatching';
import { isVacancyActive } from './vacancyStatus';

/** Cómo se nombra una vacante en listas, igual en el Panel y en Vacantes. */
export function vacancyTitle(vac: Pick<VacancyItem, 'puestoVacante'>): string {
  return displayCase(vac.puestoVacante) || 'Vacante sin nombre';
}

/** Lugar de la vacante: el nombre corto de su centro. */
export function vacancyPlace(vac: VacancyItem, schools?: SchoolRecord[]): string {
  const school = resolveSchoolRecord(vac.codigoColegio, vac.nombreColegio, schools);
  return schoolShortName(school, vac.nombreColegio) || vac.etapa || '';
}

/** Nombre completo del centro, para el título emergente. */
export function vacancySchoolFullName(vac: VacancyItem, schools?: SchoolRecord[]): string {
  const school = resolveSchoolRecord(vac.codigoColegio, vac.nombreColegio, schools);
  return school ? `${school.nombre.trim()} (${school.ciudad})` : (vac.nombreColegio || '').trim();
}

export const ETAPA_SHORT_LABEL: Record<VacancyEtapa, string> = {
  AULA_03: 'Aula 0-3',
  INF: 'Infantil',
  PRIM: 'Primaria',
  SEC: 'Secundaria',
  BACH: 'Bachillerato',
  CFGM: 'Grado medio',
  FP: 'FP',
  PAS: 'Personal no docente',
};

/**
 * Perfil por partes: etapa(s) y especialidad («Primaria», «Música»). En las no docentes,
 * la categoría o, si no hay, la titulación pedida. Los valores de relleno («NO PROCEDE»)
 * no cuentan.
 */
export function vacancyProfileParts(vac: VacancyItem): string[] {
  if (isNonTeachingVacancy(vac)) {
    const category = (vac.subcategoriaPas || '').trim();
    if (category) return [category];
    return isPlaceholderValue(vac.nombreAsignatura) ? [] : [displayCase(vac.nombreAsignatura)];
  }
  const etapas = joinEs(getVacancyEtapas(vac).map((e) => ETAPA_SHORT_LABEL[e] || e));
  const subject = isPlaceholderValue(vac.nombreAsignatura) ? '' : displayCase(vac.nombreAsignatura);
  return [etapas, subject].filter(Boolean);
}

/** Perfil en una línea («Primaria, Música»), para títulos emergentes y fichas. */
export function vacancyProfileSummary(vac: VacancyItem): string {
  return vacancyProfileParts(vac).join(', ') || (isNonTeachingVacancy(vac) ? 'Personal no docente' : '');
}

const PALABRAS_VACIAS = new Set(['a', 'de', 'del', 'e', 'el', 'en', 'la', 'las', 'los', 'o', 'u', 'y']);

function significantWords(text: string): string[] {
  return text
    .toLocaleLowerCase('es')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^\p{L}\d]+/u)
    .filter((word) => word && !PALABRAS_VACIAS.has(word));
}

/**
 * Línea de detalle bajo el título de una vacante: lo que el título no dice ya. Si el puesto
 * es «Primaria. Música», repetir «Primaria, Música» debajo no aporta; en ese caso se
 * muestran los requisitos.
 */
export function vacancyDetailLine(vac: VacancyItem): string {
  const titleWords = new Set(significantWords(vac.puestoVacante || ''));
  const parts = vacancyProfileParts(vac).filter((part) => {
    const words = significantWords(part);
    return words.length > 0 && !words.every((word) => titleWords.has(word));
  });
  if (parts.length > 0) return parts.join(', ');
  const requirements = vacancyRequirements(vac);
  return requirements.length > 0 ? `Requiere ${joinEs(requirements)}` : '';
}

type RequirementFlags = Pick<
  VacancyItem,
  'requiereMasterHabilitacion' | 'requiereDeca' | 'requiereCatalan' | 'requiereIngles' | 'requiereFrances'
>;

/** Requisitos marcados en la vacante (o en el formulario que se está editando), en palabras. */
export function vacancyRequirements(vac: RequirementFlags & Parameters<typeof isNonTeachingVacancy>[0]): string[] {
  const list: string[] = [];
  if (!isNonTeachingVacancy(vac) && vac.requiereMasterHabilitacion) list.push('máster de habilitación');
  if (!isNonTeachingVacancy(vac) && vac.requiereDeca) list.push('DECA');
  if (vac.requiereCatalan) list.push('catalán o valenciano');
  if (vac.requiereIngles) list.push('inglés');
  if (vac.requiereFrances) list.push('francés');
  return list;
}

export type DeadlineState = 'none' | 'overdue' | 'today' | 'upcoming';

/**
 * Situación del plazo. «Vencido» solo cuenta si la vacante sigue activa: a una cubierta
 * se le pasa el plazo sin que eso pida nada.
 */
export function vacancyDeadline(
  vac: Pick<VacancyItem, 'fechaLimite' | 'estadoProceso'>,
  todayIso: string
): { state: DeadlineState; iso: string } {
  const iso = (vac.fechaLimite || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}/.test(iso)) return { state: 'none', iso: '' };
  const day = iso.slice(0, 10);
  if (!isVacancyActive(vac)) return { state: 'upcoming', iso: day };
  if (day < todayIso) return { state: 'overdue', iso: day };
  if (day === todayIso) return { state: 'today', iso: day };
  return { state: 'upcoming', iso: day };
}
