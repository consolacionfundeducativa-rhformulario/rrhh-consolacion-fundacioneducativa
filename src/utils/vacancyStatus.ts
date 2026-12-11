import type { VacancyItem, VacancyStatus } from '../types';

/**
 * Fase de una vacante, la misma en todas las pantallas (Panel, Vacantes, propuesta de
 * candidatos y asignación). Antes cada pantalla tenía su propia lista de estados.
 */
export type VacancyPhase = 'abierta' | 'seleccion' | 'cubierta' | 'descartada';

export const VACANCY_PHASE_BY_STATUS: Record<VacancyStatus, VacancyPhase> = {
  Abierta: 'abierta',
  'En proceso': 'seleccion',
  Entrevista: 'seleccion',
  Finalista: 'seleccion',
  Decisión: 'seleccion',
  'Apto para otras vacantes': 'seleccion',
  Incorporación: 'cubierta',
  Seguimiento: 'cubierta',
  Cerrada: 'cubierta',
  Descartada: 'descartada',
};

export const VACANCY_PHASE_LABEL: Record<VacancyPhase, string> = {
  abierta: 'Abiertas',
  seleccion: 'En selección',
  cubierta: 'Cubiertas',
  descartada: 'Descartadas',
};

/** Color del punto de estado: verde abierta, marca en selección, gris al terminar. */
export const VACANCY_PHASE_TONE: Record<VacancyPhase, 'success' | 'brand' | 'neutral' | 'muted'> = {
  abierta: 'success',
  seleccion: 'brand',
  cubierta: 'neutral',
  descartada: 'muted',
};

export function vacancyPhase(vacancy: Pick<VacancyItem, 'estadoProceso'>): VacancyPhase {
  return VACANCY_PHASE_BY_STATUS[vacancy.estadoProceso] ?? 'abierta';
}

/** La vacante aún busca a alguien: abierta o en selección. */
export function isVacancyActive(vacancy: Pick<VacancyItem, 'estadoProceso'>): boolean {
  const phase = vacancyPhase(vacancy);
  return phase === 'abierta' || phase === 'seleccion';
}
