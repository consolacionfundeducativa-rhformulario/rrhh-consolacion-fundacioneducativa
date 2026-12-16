import type { Candidate, CandidateDetailed, CribaExclusion } from '../types';

/**
 * Exclusión de la criba: una persona no aparece entre los candidatos de las vacantes.
 * - temporal: hasta el final del mes indicado (`hasta`, «AAAA-MM»), incluido.
 * - definitiva: siempre, hasta que se quite a mano.
 * Si ya está asignada a una vacante, se sigue viendo en esa vacante.
 */

const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

function currentYearMonth(now: Date): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function getCribaExclusion(
  cand?: Pick<Candidate, 'detailedData'> | null,
  detailed?: CandidateDetailed | null
): CribaExclusion | undefined {
  return detailed?.exclusionCriba || cand?.detailedData?.exclusionCriba || undefined;
}

export function isCribaExclusionActive(exclusion: CribaExclusion | undefined, now: Date = new Date()): boolean {
  if (!exclusion) return false;
  if (exclusion.tipo === 'definitiva') return true;
  if (!exclusion.hasta || !/^\d{4}-\d{2}$/.test(exclusion.hasta)) return false;
  return currentYearMonth(now) <= exclusion.hasta;
}

/** Ya tiene contrato: su ficha dice «Contratado» (o el resumen está en la etapa contratado). */
export function isHiredCandidate(
  cand: Pick<Candidate, 'detailedData'> & { stage?: Candidate['stage'] } | null | undefined,
  detailed?: CandidateDetailed | null
): boolean {
  const estado = detailed?.estadoGeneral || cand?.detailedData?.estadoGeneral;
  return estado === 'Contratado' || cand?.stage === 'contratado';
}

/**
 * No entra en la criba: quien ya está contratado, o quien tiene una exclusión de la criba
 * en vigor. (Las fichas archivadas ya no llegan a la criba: se quitan antes, por curso.)
 */
export function isExcludedFromCriba(
  cand: Pick<Candidate, 'detailedData'> & { stage?: Candidate['stage'] } | null | undefined,
  detailed?: CandidateDetailed | null,
  now: Date = new Date()
): boolean {
  if (isHiredCandidate(cand, detailed)) return true;
  return isCribaExclusionActive(getCribaExclusion(cand, detailed), now);
}

/** «Fuera de la criba hasta marzo de 2027» / «Fuera de la criba definitivamente». */
export function describeCribaExclusion(exclusion: CribaExclusion | undefined): string {
  if (!exclusion) return '';
  if (exclusion.tipo === 'definitiva') return 'Fuera de la criba definitivamente';
  const [y, m] = (exclusion.hasta || '').split('-');
  const mes = MESES[Number(m) - 1];
  return mes && y ? `Fuera de la criba hasta ${mes} de ${y}` : 'Fuera de la criba';
}

export function formatYearMonthEs(hasta?: string): string {
  const [y, m] = (hasta || '').split('-');
  const mes = MESES[Number(m) - 1];
  return mes && y ? `${mes} de ${y}` : '';
}
