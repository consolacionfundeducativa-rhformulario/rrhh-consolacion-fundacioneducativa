import {
  Candidate,
  CandidateDetailed,
  CandidateNextCourseAlert,
  CandidateNextCourseNote,
} from '../types';

export const NEXT_COURSE_MOTIVOS: string[] = [
  'Prioritario para vacantes del próximo curso',
  'Contactar en campaña de verano / sustituciones',
  'Pendiente acreditar Máster / DECA / Idioma',
  'Disponibilidad diferida para próximo año',
  'Reserva para ampliación de plantilla / nuevas líneas',
  'Excelente valoración en entrevista (mantener en radar)',
];

export const getTodayIsoDate = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const formatIsoDateEs = (isoDate?: string): string => {
  if (!isoDate) return '';
  const m = isoDate.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  return isoDate;
};

export const resolveNextAcademicCourse = (currentAcademicYear?: string): string => {
  const match = (currentAcademicYear || '').match(/(\d{4})/);
  if (match) {
    const nextStart = Number(match[1]) + 1;
    const nextShort = String(nextStart + 1).slice(-2);
    return `${nextStart}/${nextShort}`;
  }
  return '2027/28';
};

export const resolveNextNaturalYear = (targetCourse?: string): number => {
  const match = (targetCourse || '').match(/(\d{4})/);
  if (match) return Number(match[1]);
  return new Date().getFullYear() + 1;
};

export const isNextCourseAlertDue = (alert?: CandidateNextCourseAlert): boolean => {
  if (!alert || !alert.activa || alert.resuelta) return false;
  if (!alert.fechaAlerta) return false;
  const todayIso = getTodayIsoDate();
  return alert.fechaAlerta <= todayIso;
};

export interface CandidateNextCourseSummary {
  alert?: CandidateNextCourseAlert;
  hasActiveAlert: boolean;
  isDueOrToday: boolean;
  notes: CandidateNextCourseNote[];
  latestNote?: CandidateNextCourseNote;
  searchableText: string;
}

export function getCandidateNextCourseSummary(
  detailed?: CandidateDetailed,
  candidate?: Candidate
): CandidateNextCourseSummary {
  const srcDetailed = detailed || candidate?.detailedData;
  const alert = srcDetailed?.alertaProximoCurso;
  const notes = Array.isArray(srcDetailed?.notasProximoCurso)
    ? srcDetailed.notasProximoCurso
    : [];
  const hasActiveAlert = Boolean(alert && alert.activa && !alert.resuelta);
  const isDueOrToday = isNextCourseAlertDue(alert);
  const latestNote = notes[0];
  const searchableText = [
    alert?.motivo,
    alert?.resumen,
    alert?.cursoObjetivo,
    alert?.anioObjetivo ? String(alert.anioObjetivo) : '',
    ...notes.flatMap((n) => [n.texto, n.categoria, n.cursoObjetivo, String(n.anioObjetivo)]),
  ]
    .filter(Boolean)
    .join(' ');

  return {
    alert,
    hasActiveAlert,
    isDueOrToday,
    notes,
    latestNote,
    searchableText,
  };
}
