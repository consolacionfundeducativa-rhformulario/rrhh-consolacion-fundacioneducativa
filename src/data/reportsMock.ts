import { CandidateStatus, VacancyEtapa, Candidate, VacancyItem, CandidateDetailed } from '../types';
import { getCandidateDetails } from './candidateDetailsMock';
import { autoHealCandidate } from '../services/canonicalCandidates';
import { resolveSchoolRecord, getDropdownsSettings } from '../utils/fundacionStorage';
import { matchesMultilingualQuery, normalizeMultilingualText } from '../utils/multilingualMatch';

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
  { id: 'zona-centro', name: 'ZONA CENTRO (incluye Madrid, Quintanar y Villacañas)', category: 'zona', colorBg: 'bg-brand-100', colorText: 'text-brand-900', colorBorder: 'border-brand-300' },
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
  { id: 'asig-infantil-primaria', name: 'Infantil y Primaria (Tutoría)', category: 'materia', colorBg: 'bg-teal-100', colorText: 'text-teal-900', colorBorder: 'border-teal-300' },
  { id: 'asig-matematicas', name: 'Matemáticas y Matemáticas Aplicadas', category: 'materia', colorBg: 'bg-brand-100', colorText: 'text-brand-900', colorBorder: 'border-brand-300' },
  { id: 'asig-lengua', name: 'Lengua Castellana y Literatura', category: 'materia', colorBg: 'bg-amber-100', colorText: 'text-amber-900', colorBorder: 'border-amber-300' },
  { id: 'asig-fisica-quimica', name: 'Física y Química', category: 'materia', colorBg: 'bg-sky-100', colorText: 'text-sky-900', colorBorder: 'border-sky-300' },
  { id: 'asig-biologia-geologia', name: 'Biología y Geología', category: 'materia', colorBg: 'bg-emerald-100', colorText: 'text-emerald-900', colorBorder: 'border-emerald-300' },
  { id: 'asig-ingles', name: 'Lengua Extranjera: Inglés', category: 'materia', colorBg: 'bg-indigo-100', colorText: 'text-indigo-900', colorBorder: 'border-indigo-300' },
  { id: 'asig-frances', name: 'Lengua Extranjera: Francés', category: 'materia', colorBg: 'bg-violet-100', colorText: 'text-violet-900', colorBorder: 'border-violet-300' },
  { id: 'asig-valenciano-catalan', name: 'Valenciano / Catalán', category: 'materia', colorBg: 'bg-yellow-100', colorText: 'text-yellow-900', colorBorder: 'border-yellow-300' },
  { id: 'asig-geografia-historia', name: 'Geografía e Historia', category: 'materia', colorBg: 'bg-orange-100', colorText: 'text-orange-900', colorBorder: 'border-orange-300' },
  { id: 'asig-filosofia', name: 'Filosofía y Valores Éticos', category: 'materia', colorBg: 'bg-stone-100', colorText: 'text-stone-900', colorBorder: 'border-stone-300' },
  { id: 'asig-religion', name: 'Religión Católica y Moral', category: 'materia', colorBg: 'bg-fuchsia-100', colorText: 'text-fuchsia-900', colorBorder: 'border-fuchsia-300' },
  { id: 'asig-ed-fisica', name: 'Educación Física y Psicomotricidad', category: 'materia', colorBg: 'bg-lime-100', colorText: 'text-lime-900', colorBorder: 'border-lime-300' },
  { id: 'asig-plastica', name: 'Educación Plástica, Visual y Dibujo', category: 'materia', colorBg: 'bg-pink-100', colorText: 'text-pink-900', colorBorder: 'border-pink-300' },
  { id: 'asig-musica', name: 'Música y Artes Escénicas', category: 'materia', colorBg: 'bg-rose-100', colorText: 'text-rose-900', colorBorder: 'border-rose-300' },
  { id: 'asig-tecnologia', name: 'Tecnología, Programación y Robótica', category: 'materia', colorBg: 'bg-cyan-100', colorText: 'text-cyan-900', colorBorder: 'border-cyan-300' },
  { id: 'asig-economia', name: 'Economía, ADE y Empresa', category: 'materia', colorBg: 'bg-neutral-100', colorText: 'text-neutral-900', colorBorder: 'border-neutral-300' },
  { id: 'asig-orientacion', name: 'Orientación Educativa, Psicopedagogía y PT/AL', category: 'materia', colorBg: 'bg-purple-100', colorText: 'text-purple-900', colorBorder: 'border-purple-300' },
  { id: 'asig-clasicas', name: 'Latín, Griego y Cultura Clásica', category: 'materia', colorBg: 'bg-amber-100', colorText: 'text-amber-900', colorBorder: 'border-amber-300' },
  { id: 'asig-fp', name: 'Formación Profesional y Ciclos', category: 'materia', colorBg: 'bg-indigo-100', colorText: 'text-indigo-900', colorBorder: 'border-indigo-300' },
  { id: 'asig-pas', name: 'Administración y Servicios (PAS)', category: 'materia', colorBg: 'bg-teal-100', colorText: 'text-teal-900', colorBorder: 'border-teal-300' },
];

export const TAXONOMY_IDIOMAS: TaxonomyTag[] = [
  { id: 'B2', name: 'Inglés B2 First', category: 'idioma', colorBg: 'bg-brand-100', colorText: 'text-brand-900', colorBorder: 'border-brand-300' },
  { id: 'C1', name: 'Inglés C1 Advanced', category: 'idioma', colorBg: 'bg-emerald-100', colorText: 'text-emerald-900', colorBorder: 'border-emerald-300' },
  { id: 'C2', name: 'Inglés C2 Proficiency', category: 'idioma', colorBg: 'bg-purple-100', colorText: 'text-purple-900', colorBorder: 'border-purple-300' },
  { id: 'FRANCES', name: 'Francés Acreditado', category: 'idioma', colorBg: 'bg-indigo-100', colorText: 'text-indigo-900', colorBorder: 'border-indigo-300' },
  { id: 'CAP_VAL', name: 'Capacitació Valenciano/Catalán', category: 'idioma', colorBg: 'bg-yellow-100', colorText: 'text-yellow-900', colorBorder: 'border-yellow-300' },
];

export const TAXONOMY_ESTADOS: TaxonomyTag[] = [
  { id: 'En Proceso', name: 'En Proceso', category: 'estado', colorBg: 'bg-brand-100', colorText: 'text-brand-900', colorBorder: 'border-brand-300' },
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
    perfiles?: string[];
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
      materias: ['asig-matematicas', 'asig-fisica-quimica', 'asig-biologia-geologia', 'asig-lengua', 'asig-geografia-historia'],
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
      materias: ['asig-ingles', 'asig-infantil-primaria'],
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
      materias: ['asig-pas'],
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
  perfilKeys: string[];
  perfilesDisplay: string[];
  zonaId: string;
  zonaIds: string[];
  colegioPreferente: string;
  colegiosTodos: string[];
  puntuacion: number;
  estado: CandidateStatus;
  idiomas: string[];
  idiomaKeys: string[];
  fechaInscripcion: string;
  registeredAt?: string;
  titulacionPrincipal: string;
  masterDocente: boolean;
  experienciaAnios: number;
  deca: boolean;
}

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
  perfilKeys: string[];
  perfilesDisplay: string[];
  asignatura: string;
  subcategoriaPas?: string;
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

export const FUNNEL_STATS = {
  candidaturasRecibidas: 10,
  preseleccionados: 8,
  entrevistados: 6,
  finalistas: 3,
  contratados: 1
};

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
  return normalizeMultilingualText(s);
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

const PAS_EXPLICIT_ROLE_REGEX =
  /\b(pas|administracion y servicios|administracio i serveis|servicios generales|serveis generals|secretaria|recepcion|recepcio|porteria|porter[oa]|conserje|conserge|conserjeria|consergeria|mantenimiento|manteniment|limpieza|limpienza|neteja|netejador[ae]?|cocina|cocinero|cocinera|cuina|cuiner[a]?|comedor|menjador|hosteleria|hostaleria|guarderia|escoleta|escola matinera|matinera|matutina|vetllador[ae]?s?|vetlador[ae]?s?|vetllara|velador[ae]?s?|lleure|acollida|auxiliar administrativo|auxiliar administratiu|auxiliar de cocina|auxiliar de comedor|monitor[ae]? de comedor|monitora|educador[ae]? social|integrador[ae]? social|trabajador[ae]? social)\b/;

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

  if (/0-3|aula infantil|bressol|llar d infants/.test(combined)) etapas.add('AULA_03');
  if (/infantil|parvulari/.test(combined)) etapas.add('INF');
  if (/primaria/.test(combined)) etapas.add('PRIM');
  if (/secundaria|\beso\b/.test(combined)) etapas.add('SEC');
  if (/bachillerato|batxillerat/.test(combined)) etapas.add('BACH');
  if (/cfgm|grado medio|grau mitja/.test(combined)) etapas.add('CFGM');
  if (/\bfp\b|formacion profesional|formacio professional|ciclo|cicle/.test(combined)) etapas.add('FP');
  if (PAS_EXPLICIT_ROLE_REGEX.test(combined)) {
    etapas.add('PAS');
  }

  // Always check explicit PAS role indicators in vacanteEspecifica, comentarios, specialty, education, and titles
  // so candidates who apply for Vetlladora / Comedor / Limpieza / Mantenimiento / PAS also match Personal PAS
  const pasExtraNorm = normText(
    [
      cand.specialty,
      cand.education,
      detailed?.titulacion?.primeraTitulacion?.estudios || '',
      detailed?.titulacion?.segundaTitulacion?.estudios || '',
      detailed?.titulacion?.master?.estudios || '',
      detailed?.postulaA?.vacanteEspecifica || '',
      detailed?.postulaA?.comentarios || '',
    ]
      .filter(Boolean)
      .join(' | ')
  );
  if (pasExtraNorm && PAS_EXPLICIT_ROLE_REGEX.test(pasExtraNorm)) {
    etapas.add('PAS');
  }

  // If department is Orientación and no specific levels came in, cover Infantil/Primaria/Secundaria
  if (etapas.size === 0 && /orientacion|orientacio/.test(combined)) {
    etapas.add('INF');
    etapas.add('PRIM');
    etapas.add('SEC');
  }

  // Fallback check on specialty/education and extracted CV text
  if (etapas.size === 0) {
    const eduNorm = normText(
      [
        cand.specialty,
        cand.education,
        detailed?.titulacion?.primeraTitulacion?.estudios || '',
        detailed?.titulacion?.segundaTitulacion?.estudios || '',
        detailed?.postulaA?.vacanteEspecifica || '',
        detailed?.postulaA?.comentarios || '',
        detailed?.personal?.cvTextoExtraido || '',
        detailed?.postulaA?.cvTextoExtraido || '',
      ].join(' ')
    );
    if (/infantil|parvulari|educacio infantil/.test(eduNorm)) etapas.add('INF');
    if (/primaria|educacio primaria/.test(eduNorm)) etapas.add('PRIM');
    if (/secundaria|batxillerat|bachillerato|\beso\b/.test(eduNorm)) etapas.add('SEC');
    if (PAS_EXPLICIT_ROLE_REGEX.test(eduNorm)) {
      etapas.add('PAS');
    }
  }

  return Array.from(etapas);
}

function matchBuiltInMateriaKeys(combined: string): Set<string> {
  const keys = new Set<string>();

  if (/maestr|mestr|magisteri|educacion infantil|educacio infantil|educacion primaria|educacio primaria|\binfantil\b|\bprimaria\b|aula 0-3|parvulari|bressol|tutoria/.test(combined)) {
    keys.add('asig-infantil-primaria');
  }

  if (/matematic|matematiques|estadistic|algebra|calculo|calcul/.test(combined)) {
    keys.add('asig-matematicas');
  }

  if (/lengua castellana|llengua castellana|filologia hisp|literatura|lengua y literatura|llengua i literatura|estudios hispanicos|estudis hispanics|lengua espanola|llengua espanyola|\bcastellano\b|\bcastella\b/.test(combined)) {
    keys.add('asig-lengua');
  }

  const withoutEdFisica = combined.replace(/educacion fisica|educacio fisica|actividad fisica|activitat fisica|psicomotricidad|psicomotricitat/g, ' ');
  if (/quimic|fisica y quimic|fisica i quimic|ciencias fisic|ciencies fisic|grado en fisic|grau en fisic|lic.*fisic|llic.*fisic|\bfisic[ao]s?\b|\bfisiques\b/.test(withoutEdFisica)) {
    keys.add('asig-fisica-quimica');
  }

  if (/biolog|geolog|ambient|ciencias naturales|ciencies naturals|ciencies de la naturalesa|\bnaturales\b|\bnaturals\b|anatomia|bioquim|veterinar|enfermer|infermer|farmac|nutricion|nutricio/.test(combined)) {
    keys.add('asig-biologia-geologia');
  }

  if (/\bingles\b|\bangles\b|\banglesa\b|\benglish\b|estudios ingleses|estudis anglesos|filologia inglesa|filologia anglesa|mencion ingles|mencio angles|bilingu|\bclil\b/.test(combined)) {
    keys.add('asig-ingles');
  }

  if (/\bfrances\b|\bfrancesa\b|\bfrancais\b|estudios franceses|estudis francesos|filologia francesa/.test(combined)) {
    keys.add('asig-frances');
  }

  if (/\bvalenciano\b|\bvalenciana\b|\bvalencia\b|\bcatalan\b|\bcatalana\b|\bcatala\b|filologia catalana|lengua valenciana|llengua valenciana|lengua catalana|llengua catalana|capacitacio|suficiencia|jqcv|cieacova/.test(combined)) {
    keys.add('asig-valenciano-catalan');
  }

  if (/geografia|historia|ciencias sociales|ciencies socials|\bsociales\b|\bsocials\b|patrimoni|arqueolog/.test(combined)) {
    keys.add('asig-geografia-historia');
  }

  if (/filosofia|valores eticos|valors etics|\betica\b|ciudadania|ciutadania|humanidades|humanitats/.test(combined)) {
    keys.add('asig-filosofia');
  }

  if (/religion|religio|teologia|ciencias religiosas|ciencies religioses|moral catolica/.test(combined)) {
    keys.add('asig-religion');
  }

  if (/educacion fisica|educacio fisica|actividad fisica|activitat fisica|\bcafyd\b|\bcafd\b|\binef\b|deporte|esport|psicomotricidad|psicomotricitat/.test(combined)) {
    keys.add('asig-ed-fisica');
  }

  const withoutHistoriaArte = combined.replace(/historia del arte|historia de l art|artes escenicas|arts esceniques/g, ' ');
  if (/plastica|dibujo|dibuix|bellas artes|belles arts|expresion plastica|expressio plastica|visual y audiovisual|visual i audiovisual|diseno grafico|disseny grafic|\barte\b|\bartes\b|\barts\b/.test(withoutHistoriaArte)) {
    keys.add('asig-plastica');
  }

  if (/musica|conservatori|lenguaje musical|llenguatge musical|artes escenicas|arts esceniques|canto|cant|instrument/.test(combined)) {
    keys.add('asig-musica');
  }

  if (/tecnolog|informatic|programacion|programacio|robotic|ingenier|enginyer|telecomunicacion|telecomunicacio|industrial|sistemas|sistemes|\btic\b|digital/.test(combined)) {
    keys.add('asig-tecnologia');
  }

  if (/economia|\bade\b|direccion de empresas|direccio d empreses|finanzas|finances|comercio|comerc|marketing|\bempresa\b/.test(combined)) {
    keys.add('asig-economia');
  }

  if (
    /orientacion|orientacio|psicolog|psicopedagog|pedagogia terapeutica|\bpedagogia\b|audicion y lenguaje|audicio i llenguatge|logoped|trabajo social|treball social|educacion social|educacio social|\bpt\b|\bal\b|integracion social|integracio social|diversidad|diversitat|necessitats educatives/.test(
      combined
    )
  ) {
    keys.add('asig-orientacion');
  }

  if (/\blatin\b|\bllati\b|\bgriego\b|\bgrec\b|cultura clasica|cultura classica|filologia clasica|filologia classica/.test(combined)) {
    keys.add('asig-clasicas');
  }

  if (/formacion profesional|formacio professional|\bcfgm\b|\bcfgs\b|ciclo formativo|cicle formatiu|grado medio|grau mitja|grado superior|grau superior|sanitaria|sanitari|cuidados auxiliares|cures auxiliars/.test(combined)) {
    keys.add('asig-fp');
  }

  if (
    /\bpas\b|administracion y servicios|administracio i serveis|secretaria|recepcion|recepcio|porteria|conserjeria|consergeria|mantenimiento|manteniment|limpieza|limpienza|neteja|netejador|comedor|menjador|cocina|cuina|hosteleria|hostaleria|auxiliar administrativo|auxiliar administratiu|recursos humanos|recursos humans|contabilidad|comptabilitat|gestion escolar|gestio escolar|vetllador|vetlador|vetllara|velador|lleure|matinera/.test(
      combined
    )
  ) {
    keys.add('asig-pas');
  }

  return keys;
}

/**
 * Las etiquetas derivadas de los desplegables solo cambian cuando se guardan los desplegables:
 * se calculan una vez por versión de los ajustes (la identidad del objeto cambia al guardar).
 */
function memoizeByDropdowns<T>(build: (dropdowns: ReturnType<typeof getDropdownsSettings>) => T): () => T {
  let lastDropdowns: ReturnType<typeof getDropdownsSettings> | null = null;
  let lastValue: T;
  return () => {
    const dropdowns = getDropdownsSettings();
    if (dropdowns !== lastDropdowns) {
      lastValue = build(dropdowns);
      lastDropdowns = dropdowns;
    }
    return lastValue;
  };
}

const getCustomAsignaturaTagsMemo = memoizeByDropdowns(buildCustomAsignaturaTags);

export function getCustomAsignaturaTags(): TaxonomyTag[] {
  return getCustomAsignaturaTagsMemo();
}

/** Nombres normalizados de las asignaturas personalizadas (para buscarlas en textos). */
const getCustomAsignaturaNormsMemo = memoizeByDropdowns(() =>
  getCustomAsignaturaTags().map((tag) => ({ id: tag.id, norm: normText(tag.name) }))
);

function buildCustomAsignaturaTags(dropdowns: ReturnType<typeof getDropdownsSettings>): TaxonomyTag[] {
  const items = (dropdowns.asignaturas || []).filter((a) => a.active);
  const customTags: TaxonomyTag[] = [];
  const seenNorms = new Set<string>();

  for (const item of items) {
    const normalized = normText(item.name);
    if (!normalized || seenNorms.has(normalized)) continue;
    const builtIn = matchBuiltInMateriaKeys(normalized);
    if (builtIn.size === 0) {
      seenNorms.add(normalized);
      customTags.push({
        id: `custom-asig-${item.id}`,
        name: item.name.trim(),
        category: 'materia',
        colorBg: 'bg-amber-100',
        colorText: 'text-amber-900',
        colorBorder: 'border-amber-300',
      });
    }
  }
  return customTags;
}

export function getAllTaxonomyMaterias(): TaxonomyTag[] {
  return [...TAXONOMY_MATERIAS, ...getCustomAsignaturaTags()];
}

const PERFIL_STOP_WORDS = new Set([
  'para',
  'otra',
  'otro',
  'aplica',
  'general',
  'personal',
  'servicios',
  'perfil',
  'perfiles',
  'area',
  'obras',
  'apoyo',
]);

const getPerfilTaxonomyTagsMemo = memoizeByDropdowns(buildPerfilTaxonomyTags);

export function getPerfilTaxonomyTags(): TaxonomyTag[] {
  return getPerfilTaxonomyTagsMemo();
}

const getPerfilNormsMemo = memoizeByDropdowns(() =>
  getPerfilTaxonomyTags().map((tag) => ({ id: tag.id, name: tag.name, norm: normText(tag.name) }))
);

function buildPerfilTaxonomyTags(dropdowns: ReturnType<typeof getDropdownsSettings>): TaxonomyTag[] {
  const items = (dropdowns.pasSubcategorias || [])
    .filter((p) => p && p.active)
    .slice()
    .sort((a, b) => (a.order || 0) - (b.order || 0));

  const seenNorms = new Set<string>();
  const tags: TaxonomyTag[] = [];

  for (const item of items) {
    const normalized = normText(item.name);
    if (!normalized || seenNorms.has(normalized)) continue;
    seenNorms.add(normalized);
    tags.push({
      id: `perfil-${item.id}`,
      name: item.name.trim(),
      category: 'materia',
      colorBg: 'bg-teal-100',
      colorText: 'text-teal-900',
      colorBorder: 'border-teal-300',
    });
  }
  return tags;
}

function textMatchesPerfilName(combinedNorm: string, perfilNameNorm: string): boolean {
  if (!combinedNorm || !perfilNameNorm) return false;
  if (combinedNorm.includes(perfilNameNorm)) return true;

  // Domain rules for built-in Perfiles y PAS items across Castellano / Valenciano / Catalán
  if (/administrac|contabilidad|comptabilitat/.test(perfilNameNorm)) {
    if (
      /\b(administrativ[oa]|administratiu|administracio|administracion y servicios|administracion escolar|contabilidad|comptabilitat|contable|comptable|gestion escolar|gestio escolar|auxiliar administrativo|auxiliar administratiu)\b/.test(
        combinedNorm
      )
    ) {
      return true;
    }
  }
  if (/secretaria/.test(perfilNameNorm)) {
    if (/\b(secretari[ao]?|secretaria academica|gestion documental|gestio documental|administracion escolar)\b/.test(combinedNorm)) {
      return true;
    }
  }
  if (/recepcion|recepcio|porteria|informacion|informacio/.test(perfilNameNorm)) {
    if (/\b(recepcion|recepcio|porteria|conserje|conserge|conserjeria|consergeria|atencion al publico|atencio al public|telefonista)\b/.test(combinedNorm)) {
      return true;
    }
  }
  if (/mantenimiento|manteniment|instalaciones|installacions/.test(perfilNameNorm)) {
    if (/\b(mantenimiento|manteniment|oficial de mantenimiento|electricista|fontaner|lampista|instalaciones|installacions|climatizacion|climatitzacio|obras|obres)\b/.test(combinedNorm)) {
      return true;
    }
  }
  if (/limpieza|neteja|desinfeccion|desinfeccio/.test(perfilNameNorm)) {
    if (/\b(limpieza|limpienza|limpiador|limpiadora|neteja|netejador|netejadora|desinfeccion|desinfeccio|servicios generales|serveis generals)\b/.test(combinedNorm)) {
      return true;
    }
  }
  if (/cocina|cuina|comedor|menjador|hosteleria|hostaleria/.test(perfilNameNorm)) {
    if (/\b(cocina|cociner[oa]|cuina|cuiner[a]?|comedor|menjador|hosteleria|hostaleria|pinche|restauracion|restauracio)\b/.test(combinedNorm)) {
      return true;
    }
  }
  if (/vetllador|vetlador|velador/.test(perfilNameNorm)) {
    return /\b(vetllador[ae]?s?|vetlador[ae]?s?|vetllara|velador[ae]?s?|teei|tee|cuidador[ae]?s?)\b/.test(
      combinedNorm
    );
  }
  if (/monitor|guarderia|matinal|matinera|lleure/.test(perfilNameNorm)) {
    if (/\b(monitor[ae]?s?|monitors|guarderia|escoleta|escola matinera|matinal|matinera|matutina|patio|pati|ludoteca|tiempo libre|lleure|vetllador[ae]?s?|vetlador[ae]?s?|vetllara|acollida|acogida|comedor escolar|menjador escolar)\b/.test(combinedNorm)) {
      return true;
    }
  }

  // Multilingual token overlap for any custom Perfil added in Table 4
  const tokens = perfilNameNorm
    .split(/[\s,()/-]+/)
    .filter((w) => w.length > 3 && !PERFIL_STOP_WORDS.has(w));

  if (tokens.length > 0 && matchesMultilingualQuery(combinedNorm, tokens.join(' '), true)) {
    return true;
  }
  return false;
}

export function resolvePerfilMatchesFromTexts(
  texts: string[],
  _etapas: VacancyEtapa[] = []
): { keys: string[]; labels: string[] } {
  const combined = normText(texts.filter(Boolean).join(' | '));
  if (!combined) return { keys: [], labels: [] };

  const keys: string[] = [];
  const labels: string[] = [];

  for (const tag of getPerfilNormsMemo()) {
    if (textMatchesPerfilName(combined, tag.norm)) {
      keys.push(tag.id);
      labels.push(tag.name);
    }
  }

  return { keys, labels };
}

export function resolveMateriaKeysFromTexts(texts: string[], etapas: VacancyEtapa[]): string[] {
  const combined = normText(texts.join(' | '));
  const keys = matchBuiltInMateriaKeys(combined);

  for (const customTag of getCustomAsignaturaNormsMemo()) {
    if (customTag.norm && matchesMultilingualQuery(combined, customTag.norm, true)) {
      keys.add(customTag.id);
    }
  }

  if (keys.size === 0) {
    if (etapas.includes('PAS')) {
      keys.add('asig-pas');
    } else if (etapas.includes('FP') || etapas.includes('CFGM')) {
      keys.add('asig-fp');
    } else if (etapas.includes('INF') || etapas.includes('PRIM') || etapas.includes('AULA_03')) {
      keys.add('asig-infantil-primaria');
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

  const valNivel = (healedDetailed.titulacion?.idiomas?.valenciano || '').trim().toUpperCase();
  const catNivel = (healedDetailed.titulacion?.idiomas?.catalan || '').trim().toUpperCase();

  const specialtySourceTexts = [
    healedSummary.specialty,
    healedSummary.education,
    healedDetailed.titulacion?.primeraTitulacion?.estudios || '',
    healedDetailed.titulacion?.segundaTitulacion?.estudios || '',
    healedDetailed.titulacion?.master?.estudios || '',
    healedDetailed.postulaA?.vacanteEspecifica || '',
    healedSummary.department,
    ...(healedSummary.tags || []),
    healedDetailed.postulaA?.comentarios || '',
    healedDetailed.titulacion?.especialidades?.infantil ? 'Educación Infantil' : '',
    healedDetailed.titulacion?.especialidades?.primaria ? 'Educación Primaria' : '',
    /^(B2|C1|C2)$/.test(valNivel) ? 'Valenciano' : '',
    /^(B2|C1|C2)$/.test(catNivel) ? 'Catalán' : '',
  ];

  const cvExtractedAll = [
    healedDetailed.personal?.cvTextoExtraido || '',
    healedDetailed.postulaA?.cvTextoExtraido || '',
  ].filter(Boolean);

  const directMateriaKeys = resolveMateriaKeysFromTexts(specialtySourceTexts, []);
  const materiaKeys =
    directMateriaKeys.length > 0
      ? resolveMateriaKeysFromTexts(specialtySourceTexts, etapas)
      : resolveMateriaKeysFromTexts([...specialtySourceTexts, ...cvExtractedAll], etapas);
  const perfilMatches = resolvePerfilMatchesFromTexts(
    [...specialtySourceTexts, ...cvExtractedAll],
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
    materiaKey: materiaKeys[0] || '',
    materiaKeys,
    perfilKeys: perfilMatches.keys,
    perfilesDisplay: perfilMatches.labels,
    zonaId: zonaIdPrincipal,
    zonaIds,
    colegioPreferente,
    colegiosTodos,
    puntuacion: healedSummary.rating || 0,
    estado,
    idiomas: idiomasDisplay,
    idiomaKeys: Array.from(idiomaKeys),
    fechaInscripcion: healedSummary.appliedDate || '—',
    registeredAt: healedSummary.registeredAt || healedSummary.appliedDate || '',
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

  const vacTexts = [
    vac.puestoVacante,
    vac.nombreAsignatura,
    vac.subcategoriaPas || '',
    vac.observaciones || '',
  ];
  const materiaKeys = resolveMateriaKeysFromTexts(vacTexts, [vac.etapa]);
  const perfilMatches = resolvePerfilMatchesFromTexts(vacTexts, [vac.etapa]);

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
    perfilKeys: perfilMatches.keys,
    perfilesDisplay: perfilMatches.labels,
    asignatura: vac.nombreAsignatura || vac.subcategoriaPas || '',
    subcategoriaPas: vac.subcategoriaPas,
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
