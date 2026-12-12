import type { ValoracionInfo } from '../../types';
import type { StatusTone } from '../ui/StatusLabel';

/**
 * Lo que comparten la pestaña Valoración y la ficha imprimible: competencias, resultados de la
 * entrevista, dictámenes y el cálculo del baremo. Así la pantalla y el papel dicen lo mismo.
 */

export type CompetencyKey = keyof ValoracionInfo['competencias'];
export type InterviewResult = ValoracionInfo['entrevista']['resultado'];
export type EvaluatorEntry = NonNullable<ValoracionInfo['evaluadoresProfesionales']>[number];
export type EvaluatorVerdict = EvaluatorEntry['dictamen'];

export const COMPETENCIAS: { key: CompetencyKey; label: string; hint: string }[] = [
  { key: 'trabajoEquipo', label: 'Trabajo en equipo', hint: 'Coordinación con el claustro y los departamentos.' },
  { key: 'comunicacion', label: 'Comunicación', hint: 'Trato con familias, alumnado y compañeros.' },
  { key: 'organizacion', label: 'Organización y planificación', hint: 'Programaciones, tiempos y evaluación.' },
  { key: 'orientacionAprendizaje', label: 'Atención a la diversidad', hint: 'Adaptaciones, refuerzo y aprendizaje activo.' },
  { key: 'responsabilidad', label: 'Responsabilidad y autonomía', hint: 'Iniciativa y respuesta ante los imprevistos.' },
  { key: 'gestionAula', label: 'Gestión del aula y convivencia', hint: 'Clima del aula y mediación.' },
  {
    key: 'compromisoProyecto',
    label: 'Compromiso con el proyecto educativo',
    hint: 'Afinidad con el ideario de los colegios Consolación.',
  },
];

/** Resultados de la entrevista, en el orden del proceso; el valor guardado no cambia. */
export const INTERVIEW_RESULTS: { value: InterviewResult; label: string }[] = [
  { value: 'En Proceso', label: 'En proceso' },
  { value: 'Entrevistado', label: 'Entrevistado' },
  { value: 'Apto', label: 'Apto' },
  { value: 'Finalista', label: 'Finalista' },
  { value: 'Contratado', label: 'Contratado' },
  { value: 'No apto', label: 'No apto' },
  { value: 'Descartado', label: 'Descartado' },
];

export const interviewResultLabel = (value?: string): string =>
  INTERVIEW_RESULTS.find((option) => option.value === value)?.label || value || '';

/** Dictámenes que puede dar una persona del tribunal (contratar no lo decide una sola). */
export const EVALUATOR_VERDICTS: EvaluatorVerdict[] = ['Apto', 'Finalista', 'No apto'];

export const VERDICT_TONE: Record<EvaluatorVerdict, StatusTone> = {
  Apto: 'brand',
  Finalista: 'brand',
  Contratado: 'success',
  'No apto': 'muted',
};

export const EVALUATOR_ROLES = [
  'Dirección pedagógica',
  'Coordinación de etapa',
  'Jefatura de departamento',
  'Orientación',
  'Recursos Humanos',
  'Dirección titular o gerencia',
];

/** Tribunal genérico que ponía la importación de CSV en todas las fichas. */
export const IMPORT_COMMITTEE = 'Comité de Selección Colegios Consolación';

/**
 * La importación de CSV creaba en cada ficha una entrevista que no ha ocurrido: la fecha del día
 * de la importación, ese tribunal genérico y «En proceso» (3.514 fichas; auditoría, § 7). La ficha
 * la enseña tal cual, con una nota, hasta que alguien la cambie o se limpie en la base de datos.
 */
export function isImportPlaceholderInterview(entrevista?: Partial<ValoracionInfo['entrevista']> | null): boolean {
  const members = entrevista?.entrevistadores || [];
  return entrevista?.resultado === 'En Proceso' && members.length === 1 && members[0] === IMPORT_COMMITTEE;
}

export const IMPORT_PLACEHOLDER_NOTE = 'Parece la entrevista que puso la importación: no consta que se haya hecho.';

const EMPTY_ASPECT = { checked: false, calificacion: 0, observaciones: '' };

/** Lo que vale para una ficha que aún no tiene este apartado: las que llegan del formulario no lo traen. */
export const EMPTY_VALORACION: ValoracionInfo = {
  entrevista: { fecha: '', entrevistadores: [], resultado: 'En Proceso' },
  competencias: {
    trabajoEquipo: 0,
    comunicacion: 0,
    organizacion: 0,
    orientacionAprendizaje: 0,
    responsabilidad: 0,
    gestionAula: 0,
    compromisoProyecto: 0,
  },
  aspectosValorables: {
    formacionComplementaria: EMPTY_ASPECT,
    experienciaEducativa: EMPTY_ASPECT,
    competenciaDigital: EMPTY_ASPECT,
    metodologias: EMPTY_ASPECT,
    idiomasValoracion: EMPTY_ASPECT,
    proyectosEducativos: EMPTY_ASPECT,
  },
  reportes: { informeRrhh: '', informeTutor: '', informeDireccion: '', baremoCalculado: 0 },
  evaluadoresProfesionales: [],
};

/** Puntuación guardada de una competencia: de 1 a 5, o 0 si no se ha valorado. */
export function competencyScore(
  competencias: Partial<ValoracionInfo['competencias']> | null | undefined,
  key: CompetencyKey
): number {
  const value = Math.round(Number(competencias?.[key]));
  return value >= 1 && value <= 5 ? value : 0;
}

/**
 * Baremo sobre 10: la media de las competencias valoradas, por dos. Las que no se han valorado no
 * cuentan como un cero (alguna no aplica a todos los puestos), pero se dice cuántas son.
 */
export function competencyBaremo(competencias?: Partial<ValoracionInfo['competencias']> | null): {
  baremo: number;
  rated: number;
} {
  const values = COMPETENCIAS.map(({ key }) => competencyScore(competencias, key)).filter((value) => value > 0);
  if (values.length === 0) return { baremo: 0, rated: 0 };
  const average = values.reduce((sum, value) => sum + value, 0) / values.length;
  return { baremo: Math.round(average * 20) / 10, rated: values.length };
}

/** «7,1» */
export const formatScore = (value: number): string =>
  value.toLocaleString('es-ES', { maximumFractionDigits: 1 });

/** «Sin valorar todavía.», «Baremo: 7,1 sobre 10.» o «…, con 5 de las 7 competencias.» */
export function baremoSummary(competencias?: Partial<ValoracionInfo['competencias']> | null): string {
  const { baremo, rated } = competencyBaremo(competencias);
  if (rated === 0) return 'Sin valorar todavía.';
  const base = `Baremo: ${formatScore(baremo)} sobre 10`;
  return rated === COMPETENCIAS.length ? `${base}.` : `${base}, con ${rated} de las ${COMPETENCIAS.length} competencias.`;
}
