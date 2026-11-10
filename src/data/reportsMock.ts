import { CandidateStatus, VacancyEtapa, Candidate, VacancyItem } from '../types';

export interface TaxonomyTag {
  id: string;
  name: string;
  category: 'zona' | 'etapa' | 'materia' | 'estado' | 'idioma';
  colorBg: string;
  colorText: string;
  colorBorder: string;
}

export const TAXONOMY_ZONAS: TaxonomyTag[] = [
  { id: 'zona-levante', name: 'Levante (incluye Provincia Castellón)', category: 'zona', colorBg: 'bg-amber-100', colorText: 'text-amber-900', colorBorder: 'border-amber-300' },
  { id: 'zona-murcia', name: 'MURCIA (incluye Caravaca y Espinardo)', category: 'zona', colorBg: 'bg-emerald-100', colorText: 'text-emerald-900', colorBorder: 'border-emerald-300' },
  { id: 'zona-centro', name: 'ZONA CENTRO (incluye Madrid, Quintanar y Villacañas)', category: 'zona', colorBg: 'bg-blue-100', colorText: 'text-blue-900', colorBorder: 'border-blue-300' },
  { id: 'zona-zaragoza', name: 'ZARAGOZA', category: 'zona', colorBg: 'bg-violet-100', colorText: 'text-violet-900', colorBorder: 'border-violet-300' },
  { id: 'zona-menorca', name: 'MENORCA', category: 'zona', colorBg: 'bg-cyan-100', colorText: 'text-cyan-900', colorBorder: 'border-cyan-300' },
  { id: 'zona-tarragona', name: 'TARRAGONA (incluye Reus y Tortosa)', category: 'zona', colorBg: 'bg-rose-100', colorText: 'text-rose-900', colorBorder: 'border-rose-300' },
];

export const TAXONOMY_ETAPAS: TaxonomyTag[] = [
  { id: 'AULA_03', name: 'Aula Infantil (0-3)', category: 'etapa', colorBg: 'bg-pink-100', colorText: 'text-pink-900', colorBorder: 'border-pink-300' },
  { id: 'INF', name: 'Infantil (INF)', category: 'etapa', colorBg: 'bg-rose-100', colorText: 'text-rose-900', colorBorder: 'border-rose-300' },
  { id: 'PRIM', name: 'Primaria (PRIM)', category: 'etapa', colorBg: 'bg-emerald-100', colorText: 'text-emerald-900', colorBorder: 'border-emerald-300' },
  { id: 'SEC', name: 'Secundaria (SEC)', category: 'etapa', colorBg: 'bg-sky-100', colorText: 'text-sky-900', colorBorder: 'border-sky-300' },
  { id: 'BACH', name: 'Bachillerato (BACH)', category: 'etapa', colorBg: 'bg-indigo-100', colorText: 'text-indigo-900', colorBorder: 'border-indigo-300' },
  { id: 'CFGM', name: 'Ciclos Form. Grado Medio (Tortosa)', category: 'etapa', colorBg: 'bg-amber-100', colorText: 'text-amber-900', colorBorder: 'border-amber-300' },
  { id: 'FP', name: 'Formación Profesional (Reus)', category: 'etapa', colorBg: 'bg-violet-100', colorText: 'text-violet-900', colorBorder: 'border-violet-300' },
  { id: 'PAS', name: 'Personal PAS', category: 'etapa', colorBg: 'bg-teal-100', colorText: 'text-teal-900', colorBorder: 'border-teal-300' },
];

export const TAXONOMY_MATERIAS: TaxonomyTag[] = [
  { id: 'mat-ciencias', name: 'Ciencias y Matemáticas', category: 'materia', colorBg: 'bg-blue-100', colorText: 'text-blue-900', colorBorder: 'border-blue-300' },
  { id: 'mat-humanidades', name: 'Humanidades, Lengua e Historia', category: 'materia', colorBg: 'bg-amber-100', colorText: 'text-amber-900', colorBorder: 'border-amber-300' },
  { id: 'mat-idiomas', name: 'Idiomas Extranjeros (Inglés/Francés)', category: 'materia', colorBg: 'bg-emerald-100', colorText: 'text-emerald-900', colorBorder: 'border-emerald-300' },
  { id: 'mat-orientacion', name: 'Orientación y Pedagogía', category: 'materia', colorBg: 'bg-purple-100', colorText: 'text-purple-900', colorBorder: 'border-purple-300' },
  { id: 'mat-artistica', name: 'Artes, Música y Ed. Física', category: 'materia', colorBg: 'bg-orange-100', colorText: 'text-orange-900', colorBorder: 'border-orange-300' },
  { id: 'mat-pas', name: 'Administración, Secretaría y Servicios', category: 'materia', colorBg: 'bg-cyan-100', colorText: 'text-cyan-900', colorBorder: 'border-cyan-300' },
];

export const TAXONOMY_IDIOMAS: TaxonomyTag[] = [
  { id: 'B2', name: 'Inglés B2 First', category: 'idioma', colorBg: 'bg-blue-100', colorText: 'text-blue-900', colorBorder: 'border-blue-300' },
  { id: 'C1', name: 'Inglés C1 Advanced', category: 'idioma', colorBg: 'bg-emerald-100', colorText: 'text-emerald-900', colorBorder: 'border-emerald-300' },
  { id: 'C2', name: 'Inglés C2 Proficiency', category: 'idioma', colorBg: 'bg-purple-100', colorText: 'text-purple-900', colorBorder: 'border-purple-300' },
  { id: 'CAP_VAL', name: 'Capacitació Valenciano/Catalán', category: 'idioma', colorBg: 'bg-yellow-100', colorText: 'text-yellow-900', colorBorder: 'border-yellow-300' },
];

export const TAXONOMY_ESTADOS: TaxonomyTag[] = [
  { id: 'En Proceso', name: 'En Proceso', category: 'estado', colorBg: 'bg-blue-100', colorText: 'text-blue-900', colorBorder: 'border-blue-300' },
  { id: 'Entrevistado', name: 'Entrevistado', category: 'estado', colorBg: 'bg-amber-100', colorText: 'text-amber-900', colorBorder: 'border-amber-300' },
  { id: 'Apto', name: 'Apto (Bolsa)', category: 'estado', colorBg: 'bg-purple-100', colorText: 'text-purple-900', colorBorder: 'border-purple-300' },
  { id: 'Contratado', name: 'Contratado', category: 'estado', colorBg: 'bg-emerald-100', colorText: 'text-emerald-900', colorBorder: 'border-emerald-300' },
  { id: 'Descartado', name: 'Descartado', category: 'estado', colorBg: 'bg-neutral-200', colorText: 'text-neutral-800', colorBorder: 'border-neutral-300' },
];

export interface FilterTemplate {
  id: string;
  name: string;
  description: string;
  filters: {
    etapas: string[];
    zonas: string[];
    materias: string[];
    estados: string[];
    idiomas: string[];
  };
}

export const SAVED_FILTER_TEMPLATES: FilterTemplate[] = [
  {
    id: 'tmpl-1',
    name: 'Docentes Secundaria y Bachillerato - Zona Centro',
    description: 'Filtrado de docentes acreditados para ESO/Bachillerato en Madrid',
    filters: {
      etapas: ['SEC', 'BACH'],
      zonas: ['zona-centro'],
      materias: ['mat-ciencias', 'mat-humanidades'],
      estados: ['En Proceso', 'Entrevistado', 'Apto'],
      idiomas: []
    }
  },
  {
    id: 'tmpl-2',
    name: 'Aspirantes Primaria Bilingüe C1/C2 - Red Global',
    description: 'Maestros con nivel acreditado C1 o C2 de inglés para proyectos CLIL',
    filters: {
      etapas: ['PRIM'],
      zonas: [],
      materias: ['mat-idiomas'],
      estados: ['En Proceso', 'Apto'],
      idiomas: ['C1', 'C2']
    }
  },
  {
    id: 'tmpl-3',
    name: 'Bolsa de Aptos Disponibles (Sustituciones Urgentes)',
    description: 'Candidatos con evaluación favorable pendientes de asignación',
    filters: {
      etapas: ['INF', 'PRIM', 'SEC', 'BACH', 'PAS'],
      zonas: [],
      materias: [],
      estados: ['Apto'],
      idiomas: []
    }
  },
  {
    id: 'tmpl-4',
    name: 'Personal de Administración y Servicios (PAS) - Levante',
    description: 'Secretaría, recepción y mantenimiento para centros de Castellón y Valencia',
    filters: {
      etapas: ['PAS'],
      zonas: ['zona-levante'],
      materias: ['mat-pas'],
      estados: ['En Proceso', 'Entrevistado'],
      idiomas: []
    }
  }
];

export interface CandidateReportRow {
  id: string;
  refId: string;
  nombre: string;
  dni: string;
  email: string;
  telefono: string;
  etapa: VacancyEtapa;
  etapaLabel: string;
  asignatura: string;
  materiaKey: string;
  zonaId: string;
  colegioPreferente: string;
  puntuacion: number;
  estado: CandidateStatus;
  idiomas: string[];
  fechaInscripcion: string;
  titulacionPrincipal: string;
  masterDocente: boolean;
  experienciaAnios: number;
  deca: boolean;
}

const REPORT_NAMES_POOL = [
  'Elena Ramos Morales', 'Marcos Valenzuela Soria', 'Sofía Navarro Beltrán', 'David Ortiz Cárdenas',
  'Lucía Méndez Garrido', 'Guillermo Sanz Piquer', 'Carmen Blanco Ruiz', 'Alejandro Gómez Navarro',
  'Ana Belén Torres Pastor', 'Javier Jimeno Herrero', 'Beatriz Pastor Gil', 'Carlos Valls Monzó',
  'María Dolores Giner', 'Vicente Martí Albiol', 'Pilar Sanchis Blasco', 'Fernando Almerich',
  'Teresa Carceller', 'Joaquín Sorolla Benítez', 'Inmaculada Conesa', 'Santiago Ruiz Picasso',
  'Cristina Vidal Sastre', 'Alberto Blasco Pla', 'Nuria Benlloch Font', 'Enrique Doménech',
  'Rosa María Morant', 'Salvador Gascó Marco', 'Amparo Estelles', 'Francisco Javier Piquer',
  'Dolores Cerdà', 'José Vicente Navarro', 'Montserrat Costa', 'Rafael Albiach',
  'Carmen Rosa Pastor', 'Miguel Ángel Soriano', 'Purificación Martí', 'Tomás Beltrán'
];

const REPORT_ETAPAS_CONFIG: Array<{ etapa: VacancyEtapa; label: string; materia: string; asig: string; tit: string; master: boolean }> = [
  { etapa: 'SEC', label: 'Secundaria', materia: 'mat-ciencias', asig: 'Matemáticas y Física', tit: 'Grado en Matemáticas + Máster', master: true },
  { etapa: 'BACH', label: 'Bachillerato', materia: 'mat-humanidades', asig: 'Lengua Castellana y Literatura', tit: 'Lic. en Filología Hispánica + Máster', master: true },
  { etapa: 'PRIM', label: 'Primaria', materia: 'mat-idiomas', asig: 'Educación Primaria Bilingüe & Science', tit: 'Grado en Magisterio Primaria Mención Inglés', master: false },
  { etapa: 'SEC', label: 'Secundaria', materia: 'mat-orientacion', asig: 'Orientación Educativa y Psicopedagogía', tit: 'Licenciatura en Psicología + Máster', master: true },
  { etapa: 'INF', label: 'Infantil', materia: 'mat-artistica', asig: 'Tutoría de Educación Infantil (0-6 años)', tit: 'Grado en Maestro de Educación Infantil', master: false },
  { etapa: 'SEC', label: 'Secundaria', materia: 'mat-ciencias', asig: 'Tecnología, Programación, IA y Robótica', tit: 'Grado en Ingeniería Informática + Máster', master: true },
  { etapa: 'PRIM', label: 'Primaria', materia: 'mat-humanidades', asig: 'Tutoría de Educación Primaria (Troncales)', tit: 'Grado en Magisterio Primaria', master: false },
  { etapa: 'PAS', label: 'Personal PAS', materia: 'mat-pas', asig: 'Administración, Secretaría y Finanzas', tit: 'Grado en ADE + Gestión Escolar', master: false },
  { etapa: 'CFGM', label: 'Ciclos Form. Grado Medio', materia: 'mat-ciencias', asig: 'Cuidados Auxiliares / Sanidad (Tortosa)', tit: 'Titulación FP Grado Medio & Sanidad', master: false },
  { etapa: 'FP', label: 'Formación Profesional', materia: 'mat-pas', asig: 'Sistemas Microinformáticos y Redes (Reus)', tit: 'Técnico Superior / Grado en FP', master: false },
];

const REPORT_ZONAS_CONFIG = [
  { zonaId: 'zona-centro', colegio: 'Colegio Ntra. Sra. de la Consolación (Madrid)' },
  { zonaId: 'zona-levante', colegio: 'Colegio Consolación (Castellón)' },
  { zonaId: 'zona-levante', colegio: 'Colegio Consolación (Villarreal)' },
  { zonaId: 'zona-levante', colegio: 'Colegio Consolación (Burriana)' },
  { zonaId: 'zona-cataluna', colegio: 'Colegio Consolación (Tortosa)' },
  { zonaId: 'zona-cataluna', colegio: 'Colegio Consolación (Reus)' },
  { zonaId: 'zona-mancha', colegio: 'Colegio Consolación (Villacañas)' },
];

const REPORT_ESTADOS_CONFIG: CandidateStatus[] = [
  'Apto', 'En Proceso', 'Entrevistado', 'Contratado', 'En Proceso', 'Apto', 'Entrevistado', 'Descartado'
];

export const CANDIDATES_REPORT_DATA: CandidateReportRow[] = [];

export interface VacancyReportRow {
  id: string;
  codigo: string;
  colegio: string;
  zonaId: string;
  etapa: VacancyEtapa;
  puesto: string;
  motivoCobertura: string;
  diasAbierta: number;
  plazas: number;
  candidatosTotal: number;
  candidatoFinalista?: string;
  estado: string;
  fechaPublicacion: string;
  timeToHireEstimado: number; // en días
}

export const VACANCIES_REPORT_DATA: VacancyReportRow[] = [];

export const FUNNEL_STATS = {
  candidaturasRecibidas: 10,
  preseleccionados: 8,
  entrevistados: 6,
  finalistas: 3,
  contratados: 1
};

export const TIME_TO_HIRE_BY_ZONE = [
  { zona: 'Levante (Castellón)', promedioDias: 18, vacantesCubiertas: 8, satisfaccion: '98%' },
  { zona: 'MURCIA (Caravaca y Espinardo)', promedioDias: 19, vacantesCubiertas: 3, satisfaccion: '95%' },
  { zona: 'ZONA CENTRO (Madrid, Quintanar y Villacañas)', promedioDias: 21, vacantesCubiertas: 6, satisfaccion: '96%' },
  { zona: 'ZARAGOZA', promedioDias: 17, vacantesCubiertas: 2, satisfaccion: '97%' },
  { zona: 'MENORCA', promedioDias: 20, vacantesCubiertas: 2, satisfaccion: '94%' },
  { zona: 'TARRAGONA (Reus y Tortosa)', promedioDias: 16, vacantesCubiertas: 5, satisfaccion: '95%' }
];

export const VACANCY_MOTIVES_PIE = [
  { motivo: 'Jubilación / Prejubilación', porcentaje: 32, count: 5, color: '#3b82f6' },
  { motivo: 'Bajas IT / Maternidad', porcentaje: 28, count: 4, color: '#f97316' },
  { motivo: 'Nuevos Puestos / Expansión', porcentaje: 22, count: 3, color: '#10b981' },
  { motivo: 'Excedencias Temporales', porcentaje: 12, count: 2, color: '#8b5cf6' },
  { motivo: 'Relevo / Reducción', porcentaje: 6, count: 1, color: '#06b6d4' }
];

export const mapCandidateToReportRow = (cand: Candidate): CandidateReportRow => {
  const stageUpper = (cand.stageLabel || '').toUpperCase();
  let etapa: VacancyEtapa = 'SEC';
  if (stageUpper.includes('INF') || stageUpper.includes('0-3')) etapa = 'INF';
  else if (stageUpper.includes('PRIM')) etapa = 'PRIM';
  else if (stageUpper.includes('BACH')) etapa = 'BACH';
  else if (stageUpper.includes('PAS')) etapa = 'PAS';
  else if (stageUpper.includes('FP') || stageUpper.includes('CICL')) etapa = 'FP';

  const dni = cand.detailedData?.personal?.dni || '—';
  const refId = `Ref: ${cand.id.slice(-4).toUpperCase()}/2026`;
  const estado: CandidateStatus =
    cand.stage === 'contratado'
      ? 'Contratado'
      : cand.stage === 'descartado'
      ? 'Descartado'
      : cand.stage === 'entrevista'
      ? 'Entrevistado'
      : 'En Proceso';

  return {
    id: cand.id,
    refId,
    nombre: cand.name,
    dni,
    email: cand.email,
    telefono: cand.phone,
    etapa,
    etapaLabel: cand.stageLabel || 'Docente',
    asignatura: cand.specialty || 'General',
    materiaKey: 'mat-ciencias',
    zonaId: 'zona-centro',
    colegioPreferente: cand.department || 'Colegio Consolación',
    puntuacion: cand.rating || 0,
    estado,
    idiomas: cand.bilingualLevel ? [cand.bilingualLevel] : ['B2'],
    fechaInscripcion: cand.appliedDate || new Date().toLocaleDateString('es-ES'),
    titulacionPrincipal: cand.education || 'Titulación Universitaria',
    masterDocente: true,
    experienciaAnios: cand.experienceYears || 0,
    deca: false,
  };
};

export const mapVacancyToReportRow = (vac: VacancyItem): VacancyReportRow => {
  return {
    id: vac.id,
    codigo: vac.numRegistro || vac.id,
    colegio: vac.nombreColegio || 'Colegio Consolación',
    zonaId: 'zona-levante',
    etapa: vac.etapa,
    puesto: vac.puestoVacante,
    motivoCobertura: vac.motivoCobertura || 'Externa',
    diasAbierta: 1,
    plazas: vac.plazas || 1,
    candidatosTotal: vac.totalCandidatos || vac.candidateIds?.length || 0,
    estado: vac.estadoProceso,
    fechaPublicacion: vac.fechaRegistro || 'Hoy',
    timeToHireEstimado: 30,
  };
};

