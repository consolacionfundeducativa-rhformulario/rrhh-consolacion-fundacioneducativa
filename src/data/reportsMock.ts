import { CandidateStatus, VacancyEtapa, Candidate, VacancyItem, CandidateDetailed } from '../types';
import { getCandidateDetails } from './candidateDetailsMock';
import { autoHealCandidate } from '../services/canonicalCandidates';
import { resolveSchoolRecord } from '../utils/fundacionStorage';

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
  { id: 'zona-sede', name: 'SEDE Fundación Educativa', category: 'zona', colorBg: 'bg-indigo-100', colorText: 'text-indigo-900', colorBorder: 'border-indigo-300' },
  { id: 'zona-zaragoza', name: 'ZARAGOZA', category: 'zona', colorBg: 'bg-violet-100', colorText: 'text-violet-900', colorBorder: 'border-violet-300' },
  { id: 'zona-menorca', name: 'MENORCA', category: 'zona', colorBg: 'bg-cyan-100', colorText: 'text-cyan-900', colorBorder: 'border-cyan-300' },
  { id: 'zona-tarragona', name: 'TARRAGONA (incluye Reus y Tortosa)', category: 'zona', colorBg: 'bg-rose-100', colorText: 'text-rose-900', colorBorder: 'border-rose-300' },
  { id: 'zona-sin-sede', name: 'Sin sede seleccionada', category: 'zona', colorBg: 'bg-neutral-200', colorText: 'text-neutral-800', colorBorder: 'border-neutral-400' },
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
  { id: 'mat-infprim', name: 'Magisterio Infantil y Primaria (Tutoría)', category: 'materia', colorBg: 'bg-teal-100', colorText: 'text-teal-900', colorBorder: 'border-teal-300' },
  { id: 'mat-ciencias', name: 'Ciencias, Matemáticas y STEM', category: 'materia', colorBg: 'bg-blue-100', colorText: 'text-blue-900', colorBorder: 'border-blue-300' },
  { id: 'mat-humanidades', name: 'Humanidades, Lengua, Historia y Religión', category: 'materia', colorBg: 'bg-amber-100', colorText: 'text-amber-900', colorBorder: 'border-amber-300' },
  { id: 'mat-idiomas', name: 'Idiomas Extranjeros (Inglés/Francés)', category: 'materia', colorBg: 'bg-emerald-100', colorText: 'text-emerald-900', colorBorder: 'border-emerald-300' },
  { id: 'mat-orientacion', name: 'Orientación, Psicología y Pedagogía (PT/AL)', category: 'materia', colorBg: 'bg-purple-100', colorText: 'text-purple-900', colorBorder: 'border-purple-300' },
  { id: 'mat-artistica', name: 'Artes, Música y Ed. Física', category: 'materia', colorBg: 'bg-orange-100', colorText: 'text-orange-900', colorBorder: 'border-orange-300' },
  { id: 'mat-pas', name: 'Administración, Secretaría y Servicios (PAS)', category: 'materia', colorBg: 'bg-cyan-100', colorText: 'text-cyan-900', colorBorder: 'border-cyan-300' },
];

export const TAXONOMY_IDIOMAS: TaxonomyTag[] = [
  { id: 'B2', name: 'Inglés B2 First', category: 'idioma', colorBg: 'bg-blue-100', colorText: 'text-blue-900', colorBorder: 'border-blue-300' },
  { id: 'C1', name: 'Inglés C1 Advanced', category: 'idioma', colorBg: 'bg-emerald-100', colorText: 'text-emerald-900', colorBorder: 'border-emerald-300' },
  { id: 'C2', name: 'Inglés C2 Proficiency', category: 'idioma', colorBg: 'bg-purple-100', colorText: 'text-purple-900', colorBorder: 'border-purple-300' },
  { id: 'FRANCES', name: 'Francés Acreditado', category: 'idioma', colorBg: 'bg-indigo-100', colorText: 'text-indigo-900', colorBorder: 'border-indigo-300' },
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
    colegioId?: string;
    materias: string[];
    estados: string[];
    idiomas: string[];
    onlyDeca?: boolean;
  };
}

export const SAVED_FILTER_TEMPLATES: FilterTemplate[] = [
  {
    id: 'tmpl-1',
    name: 'Docentes Secundaria y Bachillerato - Zona Centro',
    description: 'Filtrado de docentes acreditados para ESO/Bachillerato en Madrid y Castilla-La Mancha',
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
      materias: ['mat-idiomas', 'mat-infprim'],
      estados: ['En Proceso', 'Apto'],
      idiomas: ['C1', 'C2']
    }
  },
  {
    id: 'tmpl-3',
    name: 'Docentes con DECA y Capacitació - Zona Levante',
    description: 'Candidatos para centros de Castellón con DECA y Valenciano/Catalán',
    filters: {
      etapas: ['INF', 'PRIM', 'SEC'],
      zonas: ['zona-levante'],
      materias: [],
      estados: [],
      idiomas: ['CAP_VAL'],
      onlyDeca: true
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
  etapas: VacancyEtapa[];
  etapaLabel: string;
  asignatura: string;
  materiaKey: string;
  materiaKeys: string[];
  zonaId: string;
  zonaIds: string[];
  colegioPreferente: string;
  colegiosTodos: string[];
  puntuacion: number;
  estado: CandidateStatus;
  idiomas: string[];
  idiomaKeys: string[];
  fechaInscripcion: string;
  titulacionPrincipal: string;
  masterDocente: boolean;
  experienciaAnios: number;
  deca: boolean;
}

export const CANDIDATES_REPORT_DATA: CandidateReportRow[] = [];

export interface VacancyReportRow {
  id: string;
  codigo: string;
  schoolId?: string;
  codigoColegio?: string;
  colegio: string;
  zonaId: string;
  zonaIds: string[];
  etapa: VacancyEtapa;
  materiaKeys: string[];
  puesto: string;
  motivoCobertura: string;
  diasAbierta: number;
  plazas: number;
  candidatosTotal: number;
  candidatoFinalista?: string;
  estado: string;
  estadoCategoria: CandidateStatus;
  fechaPublicacion: string;
  timeToHireEstimado: number;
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
  { zona: 'SEDE Fundación Educativa', promedioDias: 15, vacantesCubiertas: 2, satisfaccion: '99%' },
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

// ==============================================================================
// TAXONOMY RESOLUTION HELPERS
// ==============================================================================
function normText(s: string): string {
  return (s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function schoolBelongsToZona(schoolName: string, zonaId: string): boolean {
  const str = normText(schoolName);
  if (!str) return false;
  switch (zonaId) {
    case 'zona-levante':
      return /alcora|puertolas|benicarlo|burriana|castellon|castello|nules|onda|vila-real|vilareal|villarreal|vinaros|vinaroz|levante/.test(
        str
      );
    case 'zona-murcia':
      return /caravaca|espinardo|murcia/.test(str);
    case 'zona-centro':
      if (
        /sede central|fundacion consolacion|fundacion educativa|col-cen-08|\bsede\b/.test(str) &&
        !/chamartin|ntra\.?\s*sra|nuestra senora|quintanar|villacanas/.test(str)
      ) {
        return false;
      }
      return /madrid|chamartin|quintanar|villacanas|toledo|centro/.test(str);
    case 'zona-sede':
      if (/sin sede/.test(str)) return false;
      return /sede central|sede consolacion|fundacion consolacion|fundacion educativa|col-cen-08|\bsede\b/.test(str);
    case 'zona-zaragoza':
      return /zaragoza|aragon/.test(str);
    case 'zona-menorca':
      return /ciutadella|ciudadela|menorca|baleares|balears/.test(str);
    case 'zona-tarragona':
      return /reus|tortosa|tarragona/.test(str);
    default:
      return false;
  }
}

export function resolveZonaIdsFromStrings(texts: string[], fallbackLocation = ''): string[] {
  const zones = new Set<string>();

  const matchZonas = (str: string) => {
    if (!str) return;
    if (schoolBelongsToZona(str, 'zona-levante')) zones.add('zona-levante');
    if (schoolBelongsToZona(str, 'zona-murcia')) zones.add('zona-murcia');
    if (schoolBelongsToZona(str, 'zona-centro')) zones.add('zona-centro');
    if (schoolBelongsToZona(str, 'zona-sede')) zones.add('zona-sede');
    if (schoolBelongsToZona(str, 'zona-zaragoza')) zones.add('zona-zaragoza');
    if (schoolBelongsToZona(str, 'zona-menorca')) zones.add('zona-menorca');
    if (schoolBelongsToZona(str, 'zona-tarragona')) zones.add('zona-tarragona');
  };

  texts.filter(Boolean).forEach((t) => matchZonas(normText(t)));

  // Only inspect fallbackLocation if caller explicitly passed fallbackLocation
  if (zones.size === 0 && fallbackLocation) {
    const fb = normText(fallbackLocation);
    matchZonas(fb);
    if (zones.size === 0) {
      if (/valencia|alicante/.test(fb)) zones.add('zona-levante');
      else if (/barcelona|lleida|lerida|girona|catalun/.test(fb)) zones.add('zona-tarragona');
      else if (/ciudad real|cuenca|guadalajara|albacete|segovia|avila/.test(fb)) zones.add('zona-centro');
    }
  }

  return Array.from(zones);
}

export function resolveEtapasForCandidate(
  cand: Candidate,
  detailed?: CandidateDetailed
): VacancyEtapa[] {
  const etapas = new Set<VacancyEtapa>();
  const sources = [
    ...(detailed?.postulaA?.nivelesEducativos || []),
    cand.department || '',
  ];
  const combined = normText(sources.join(' | '));

  if (/0-3|aula infantil/.test(combined)) etapas.add('AULA_03');
  if (/infantil/.test(combined)) etapas.add('INF');
  if (/primaria/.test(combined)) etapas.add('PRIM');
  if (/secundaria|\beso\b/.test(combined)) etapas.add('SEC');
  if (/bachillerato/.test(combined)) etapas.add('BACH');
  if (/cfgm|grado medio/.test(combined)) etapas.add('CFGM');
  if (/\bfp\b|formacion profesional|ciclo/.test(combined)) etapas.add('FP');
  if (/\bpas\b|administracion y servicios|secretaria|recepcion|mantenimiento|limpieza/.test(combined)) {
    etapas.add('PAS');
  }

  // If department is Orientación and no specific levels came in, cover Infantil/Primaria/Secundaria
  if (etapas.size === 0 && /orientacion/.test(combined)) {
    etapas.add('INF');
    etapas.add('PRIM');
    etapas.add('SEC');
  }

  // Fallback check on specialty/education
  if (etapas.size === 0) {
    const eduNorm = normText(`${cand.specialty} ${cand.education}`);
    if (/infantil/.test(eduNorm)) etapas.add('INF');
    if (/primaria/.test(eduNorm)) etapas.add('PRIM');
    if (/pas|administracion|secretaria/.test(eduNorm)) etapas.add('PAS');
  }

  if (etapas.size === 0) {
    etapas.add('SEC');
  }

  return Array.from(etapas);
}

export function resolveMateriaKeysFromTexts(texts: string[], etapas: VacancyEtapa[]): string[] {
  const combined = normText(texts.join(' | '));
  const keys = new Set<string>();

  if (
    /matematic|fisic|quimic|biolog|geolog|ambient|ingenier|tecnolog|informatic|robotic|estadistic|arquitect|\bstem\b|sanidad|enfermer|farmac|nutricion|veterinar|ciencias naturales|naturales/.test(
      combined
    )
  ) {
    keys.add('mat-ciencias');
  }

  if (
    /filologia hisp|lengua castellana|literatura|historia|geografia|filosofia|humanidades|clasic|latin|griego|periodismo|comunicacion|derecho|religion|teologia|politica|sociologia|ciencias sociales/.test(
      combined
    )
  ) {
    keys.add('mat-humanidades');
  }

  if (
    /ingles|english|frances|francais|aleman|idioma|lengua extranjera|lenguas extranjeras|traduccion|filologia moderna|estudios ingleses|\bele\b|bilingu|mencion ingles|clil/.test(
      combined
    )
  ) {
    keys.add('mat-idiomas');
  }

  if (
    /orientacion|psicolog|psicopedagog|pedagog|logoped|trabajo social|educacion social|audicion y lenguaje|pedagogia terapeutica|\bpt\b|\bal\b|integracion social|diversidad/.test(
      combined
    )
  ) {
    keys.add('mat-orientacion');
  }

  if (
    /bellas artes|\barte\b|musica|conservatorio|educacion fisica|actividad fisica|cafyd|deporte|psicomotricidad|dibujo|plastica|diseno|audiovisual|teatro|danza/.test(
      combined
    )
  ) {
    keys.add('mat-artistica');
  }

  if (
    /\bpas\b|administracion y direccion|\bade\b|finanzas|contabilidad|economia|turismo|secretaria|recepcion|conserjeria|mantenimiento|limpieza|comedor|cocina|auxiliar|relaciones laborales|recursos humanos|gestion escolar/.test(
      combined
    )
  ) {
    keys.add('mat-pas');
  }

  if (/maestro|magisterio|educacion infantil|educacion primaria/.test(combined)) {
    keys.add('mat-infprim');
  }

  if (keys.size === 0) {
    if (etapas.includes('PAS')) keys.add('mat-pas');
    else if (etapas.includes('INF') || etapas.includes('PRIM') || etapas.includes('AULA_03')) {
      keys.add('mat-infprim');
    } else {
      keys.add('mat-humanidades');
    }
  }

  return Array.from(keys);
}

export const mapCandidateToReportRow = (
  cand: Candidate,
  detailedInput?: CandidateDetailed
): CandidateReportRow => {
  const baseDetailed = detailedInput || cand.detailedData || getCandidateDetails(cand);
  const { healedSummary, healedDetailed } = autoHealCandidate(cand, baseDetailed);

  const etapas = resolveEtapasForCandidate(healedSummary, healedDetailed);
  const etapaPrincipal = etapas[0] || 'SEC';

  const colegiosTodos = (healedDetailed.postulaA?.colegiosInteres || []).filter(
    (c) => c && !/^(otros|educacion|orientacion|sin sede)/i.test(normText(c))
  );

  const matchedZonas = colegiosTodos.length > 0 ? resolveZonaIdsFromStrings(colegiosTodos) : [];
  const zonaIds = matchedZonas.length > 0 ? matchedZonas : ['zona-sin-sede'];
  const zonaIdPrincipal = zonaIds[0];

  const materiaKeys = resolveMateriaKeysFromTexts(
    [
      healedSummary.specialty,
      healedSummary.education,
      healedDetailed.titulacion?.primeraTitulacion?.estudios || '',
      healedDetailed.titulacion?.segundaTitulacion?.estudios || '',
      healedDetailed.titulacion?.master?.estudios || '',
      healedDetailed.postulaA?.vacanteEspecifica || '',
      healedSummary.department,
    ],
    etapas
  );

  const deca = Boolean(healedDetailed.titulacion?.master?.deca);
  const idObj = healedDetailed.titulacion?.idiomas;

  const idiomasDisplay: string[] = [];
  const idiomaKeys = new Set<string>();

  const inglesLevel = (idObj?.ingles || '').trim().toUpperCase();
  if (/^(A1|A2|B1|B2|C1|C2)$/.test(inglesLevel)) {
    idiomasDisplay.push(`Inglés ${inglesLevel}`);
    if (inglesLevel === 'B2' || inglesLevel === 'C1' || inglesLevel === 'C2') {
      idiomaKeys.add(inglesLevel);
    }
  } else if (healedSummary.bilingualLevel && /^(B2|C1|C2)$/i.test(healedSummary.bilingualLevel.trim())) {
    const lvl = healedSummary.bilingualLevel.trim().toUpperCase();
    idiomasDisplay.push(`Inglés ${lvl}`);
    idiomaKeys.add(lvl);
  }

  const francesLevel = (idObj?.frances || '').trim().toUpperCase();
  if (/^(A1|A2|B1|B2|C1|C2)$/.test(francesLevel)) {
    idiomasDisplay.push(`Francés ${francesLevel}`);
    idiomaKeys.add('FRANCES');
  }

  const valLevel = (idObj?.valenciano || '').trim().toUpperCase();
  if (/^(A1|A2|B1|B2|C1|C2)$/.test(valLevel)) {
    idiomasDisplay.push(`Val. ${valLevel}`);
    if (valLevel === 'C1' || valLevel === 'C2') idiomaKeys.add('CAP_VAL');
  }

  const catLevel = (idObj?.catalan || '').trim().toUpperCase();
  if (/^(A1|A2|B1|B2|C1|C2)$/.test(catLevel)) {
    idiomasDisplay.push(`Cat. ${catLevel}`);
    if (catLevel === 'C1' || catLevel === 'C2') idiomaKeys.add('CAP_VAL');
  }

  if (idObj?.certificadoCapacitacion) {
    idiomaKeys.add('CAP_VAL');
    if (!idiomasDisplay.some((x) => x.includes('Val.') || x.includes('Cat.'))) {
      idiomasDisplay.push('Capacitación');
    }
  }

  if (idiomasDisplay.length === 0) {
    idiomasDisplay.push('Sin acreditar');
  }

  const estado: CandidateStatus =
    healedSummary.stage === 'contratado'
      ? 'Contratado'
      : healedSummary.stage === 'descartado'
      ? 'Descartado'
      : healedSummary.stage === 'oferta'
      ? 'Apto'
      : healedSummary.stage === 'entrevista' || healedSummary.stage === 'simulacion'
      ? 'Entrevistado'
      : healedDetailed.estadoGeneral || 'En Proceso';

  const locCiudad = healedDetailed.personal?.ciudad || healedSummary.city || '';
  const locProvincia = healedDetailed.personal?.provincia || healedSummary.province || '';
  const locLabel = [locCiudad, locProvincia].filter(Boolean).join(' - ');

  const colegioPreferente =
    colegiosTodos.length > 1
      ? `${colegiosTodos[0]} (+${colegiosTodos.length - 1})`
      : colegiosTodos[0] ||
        (locLabel ? `Sin sede seleccionada (${locLabel})` : 'Sin sede seleccionada');

  const dni = healedDetailed.personal?.dni || '—';
  const refId = healedDetailed.refId || `Ref: ${healedSummary.id.slice(-4).toUpperCase()}/2026`;
  const hasMaster = Boolean((healedDetailed.titulacion?.master?.estudios || '').trim());

  return {
    id: healedSummary.id,
    refId,
    nombre: healedSummary.name,
    dni,
    email: healedSummary.email,
    telefono: healedSummary.phone,
    etapa: etapaPrincipal,
    etapas,
    etapaLabel: etapas.join(', '),
    asignatura: healedSummary.specialty || 'General',
    materiaKey: materiaKeys[0] || 'mat-humanidades',
    materiaKeys,
    zonaId: zonaIdPrincipal,
    zonaIds,
    colegioPreferente,
    colegiosTodos,
    puntuacion: healedSummary.rating || 0,
    estado,
    idiomas: idiomasDisplay,
    idiomaKeys: Array.from(idiomaKeys),
    fechaInscripcion: healedSummary.appliedDate || new Date().toLocaleDateString('es-ES'),
    titulacionPrincipal:
      healedDetailed.titulacion?.primeraTitulacion?.estudios ||
      healedSummary.education ||
      'Titulación Universitaria',
    masterDocente: hasMaster,
    experienciaAnios: healedSummary.experienceYears || 0,
    deca,
  };
};

function computeOpenDays(fechaStr?: string): number {
  const raw = (fechaStr || '').trim();
  if (!raw) return 0;
  let parsed: Date | null = null;
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) {
    parsed = new Date(raw.slice(0, 10));
  } else {
    const m = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (m) {
      parsed = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
    }
  }
  if (!parsed || Number.isNaN(parsed.getTime())) return 0;
  const diffDays = Math.floor((Date.now() - parsed.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(0, diffDays);
}

export const mapVacancyToReportRow = (vac: VacancyItem): VacancyReportRow => {
  const resolvedSchool = resolveSchoolRecord(vac.codigoColegio, vac.nombreColegio);
  const resolvedZonas = resolveZonaIdsFromStrings([
    vac.nombreColegio || '',
    vac.codigoColegio || '',
    resolvedSchool?.nombre || '',
    resolvedSchool?.ciudad || '',
    resolvedSchool?.zona || '',
  ]);
  const zonaIds = resolvedZonas.length > 0 ? resolvedZonas : ['zona-sin-sede'];
  const zonaIdPrincipal = zonaIds[0];

  const materiaKeys = resolveMateriaKeysFromTexts(
    [vac.puestoVacante, vac.nombreAsignatura, vac.subcategoriaPas || '', vac.observaciones || ''],
    [vac.etapa]
  );

  const stNorm = normText(vac.estadoProceso);
  const estadoCategoria: CandidateStatus = stNorm.includes('descart')
    ? 'Descartado'
    : stNorm.includes('cerrada') || stNorm.includes('incorporaci')
    ? 'Contratado'
    : stNorm.includes('apto')
    ? 'Apto'
    : stNorm.includes('entrevista') || stNorm.includes('finalista') || stNorm.includes('decision')
    ? 'Entrevistado'
    : 'En Proceso';

  const diasAbierta = computeOpenDays(vac.fechaRegistro);

  return {
    id: vac.id,
    codigo: vac.numRegistro || vac.id,
    schoolId: resolvedSchool?.id || '',
    codigoColegio: resolvedSchool?.codigo || vac.codigoColegio || '',
    colegio: vac.nombreColegio || '—',
    zonaId: zonaIdPrincipal,
    zonaIds,
    etapa: vac.etapa,
    materiaKeys,
    puesto: vac.puestoVacante,
    motivoCobertura: vac.motivoCobertura || '—',
    diasAbierta,
    plazas: vac.plazas || 1,
    candidatosTotal: vac.totalCandidatos || vac.candidateIds?.length || 0,
    estado: vac.estadoProceso,
    estadoCategoria,
    fechaPublicacion: vac.fechaRegistro || '—',
    timeToHireEstimado: diasAbierta,
  };
};
