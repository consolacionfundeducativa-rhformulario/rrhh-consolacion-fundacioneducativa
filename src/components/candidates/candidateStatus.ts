import type { CandidateStatus } from '../../types';
import type { StatusTone } from '../ui/StatusLabel';

/** Estados del proceso, en el orden en que se recorren. */
export const CANDIDATE_STATUS_OPTIONS: CandidateStatus[] = ['En Proceso', 'Entrevistado', 'Apto', 'Contratado', 'Descartado'];

/** Cómo se lee cada estado (el valor guardado no cambia). */
export const CANDIDATE_STATUS_LABEL: Record<CandidateStatus, string> = {
  'En Proceso': 'En proceso',
  Entrevistado: 'Entrevistado',
  Apto: 'Apto',
  Contratado: 'Contratado',
  Descartado: 'Descartado',
};

export const CANDIDATE_STATUS_TONE: Record<CandidateStatus, StatusTone> = {
  'En Proceso': 'neutral',
  Entrevistado: 'brand',
  Apto: 'brand',
  Contratado: 'success',
  Descartado: 'muted',
};

const CEFR_LEVEL = /^(A1|A2|B1|B2|C1|C2)$/i;

/**
 * Nivel de un idioma solo si es un nivel del marco europeo («B2»). «Sí», «No» o un texto
 * libre no dicen el nivel, y en las fichas importadas antes del formulario actual esas
 * columnas no son fiables: mejor no afirmar nada.
 */
export function languageLevel(value?: string | null): string {
  const level = (value || '').trim();
  return CEFR_LEVEL.test(level) ? level.toUpperCase() : '';
}
