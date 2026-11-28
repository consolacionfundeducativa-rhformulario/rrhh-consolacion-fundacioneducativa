import { Candidate, CandidateDetailed, VacancyEtapa, VacancyItem } from '../types';
import { SchoolRecord } from '../data/settingsMock';
import { getCandidateDetails } from '../data/candidateDetailsMock';
import { autoHealCandidate } from '../services/canonicalCandidates';
import {
  resolveSchoolRecord,
  getSchoolsSettings,
  normalizeSchoolZone,
  schoolZoneToZonaId,
  LEGACY_SCHOOL_CODE_MAP,
  getActiveDropdownOptions,
} from './fundacionStorage';
import {
  resolveEtapasForCandidate,
  resolveMateriaKeysFromTexts,
  resolvePerfilMatchesFromTexts,
  resolveZonaIdsFromStrings,
} from '../data/reportsMock';
import { SUBCATEGORIAS_PAS } from '../data/vacanciesMock';
import { buildValoracionAutomatica } from './candidateScoring';

export type VacancyMatchTarget = Omit<VacancyItem, 'etapa' | 'prioridad'> & {
  etapa: VacancyEtapa | string;
  prioridad?: string;
};

export type ZoneMatchStatus =
  | 'exact_school'
  | 'zone_match'
  | 'residence_match'
  | 'interest_mismatch'
  | 'residence_mismatch'
  | 'unspecified'
  | 'no_vacancy_school';

export interface CandidateVacancyEvaluation {
  candidate: Candidate;
  detailed: CandidateDetailed;
  // Criterio 1: Colegio elegido (zona)
  passesZona: boolean;
  zoneStatus: ZoneMatchStatus;
  zonePriority: number; // 3 = exact_school, 2 = zone_match, 1 = residence_match/no_vacancy_school, 0 = mismatch/unspecified
  zoneLabel: string;
  vacancyZoneLabel: string;
  vacancyLocation: string;
  candidateInterestSchools: string[];
  candidateDeclaredZonas: string[];
  candidateDeclaredZonaIds: string[];
  vacancyZonaIds: string[];
  candidateResidence: string;
  // Proximidad geográfica de residencia respecto al centro de la vacante
  residenceProximityTier: number; // 4 = misma localidad, 3 = <=35 km / misma provincia cercana, 2 = <=110 km / misma provincia, 1 = otra ubicación en mapa, 0 = sin especificar
  residenceDistanceKm: number | null;
  residenceProximityLabel: string;
  // Criterio 2 y 3: Etapa y Especialidad / Asignatura
  passesTitulacion: boolean;
  etapaMatch: boolean;
  specialtyMatch: boolean;
  titulationLabel: string;
  candidateTitulacion: string;
  candidateEtapas: VacancyEtapa[];
  // Criterio 4: Requiere Máster
  passesMaster: boolean;
  hasMaster: boolean;
  masterLabel: string;
  // Información DECA (solo informativa si aplica especialidad Religión)
  passesDeca: boolean;
  hasDeca: boolean;
  // Criterio 5: Idiomas (Catalán/Valenciano + Capacitació, Inglés, Francés)
  passesCatalan: boolean;
  hasCatalan: boolean;
  catalanLevel: string;
  hasCapacitacion: boolean;
  passesIngles: boolean;
  hasIngles: boolean;
  inglesLevel: string;
  passesFrances: boolean;
  hasFrances: boolean;
  francesLevel: string;
  passesIdiomas: boolean;
  languagesCount: number;
  passesRequisitos: boolean;
  // Experiencia adicional
  passesExperiencia: boolean;
  candidateExperienceYears: number;
  requiredExperienceYears: number;
  // Clasificación Perfiles y PAS vs Personal Docente
  isPasVacancy: boolean;
  hasPasProfileSignal: boolean;
  isPureDocenteCandidate: boolean;
  passesPasRole: boolean;
  // Resumen de criba y baremo
  passesCore6Criba: boolean;
  passesAllCriba: boolean;
  failedReasons: string[];
  baremoScore: number;
  matchScore: number;
  afinidad: number;
}

export type ZonaCribaMode = 'zona_or_school' | 'exact_school_only';

export interface CribaFilterOptions {
  enforceZona: boolean; // 1. Colegio elegido / Zona
  zonaMode?: ZonaCribaMode;
  filterZonaId?: string;
  filterSchoolId?: string;
  enforceEtapa?: boolean; // 2. Etapa
  enforceEspecialidad?: boolean; // 3. Especialidad - asignatura
  enforceMaster?: boolean; // 4. Requiere Máster
  enforceDeca?: boolean; // Eliminado de la pantalla de criba (conservado por compatibilidad)
  enforceIdiomas?: boolean; // 5. Idiomas
  excludeDocentesInPas?: boolean; // En vacantes Perfiles y PAS, excluir personal exclusivamente docente
  sortByResidenceProximity?: boolean; // Ordenar resultados por proximidad geográfica de residencia
  // Legacy / agregados compatibles
  enforceTitulacion: boolean;
  enforceExperiencia: boolean;
  enforceRequisitos: boolean;
}

export const DEFAULT_CRIBA_OPTIONS: CribaFilterOptions = {
  enforceZona: true,
  zonaMode: 'zona_or_school',
  filterZonaId: '',
  filterSchoolId: '',
  enforceEtapa: true,
  enforceEspecialidad: true,
  enforceMaster: true,
  enforceDeca: false,
  enforceIdiomas: true,
  excludeDocentesInPas: true,
  sortByResidenceProximity: false,
  enforceTitulacion: true,
  enforceExperiencia: true,
  enforceRequisitos: true,
};

export interface CribaFunnelStats {
  total: number;
  step1Zona: number;
  stepPasRole: number;
  step2Etapa: number;
  step3Especialidad: number;
  step4Master: number;
  step5Deca: number;
  step6Idiomas: number;
  afterExperiencia: number;
}

export function resolveEffectiveCribaFlags(options: CribaFilterOptions, isPasVacancy = false) {
  if (isPasVacancy) {
    return {
      enforceZona: options.enforceZona,
      enforceEtapa: false,
      enforceEspecialidad: options.enforceEspecialidad ?? false,
      enforceMaster: false,
      enforceDeca: false,
      enforceIdiomas: false,
      enforceExperiencia: options.enforceExperiencia,
      excludeDocentesInPas: options.excludeDocentesInPas ?? true,
      sortByResidenceProximity: Boolean(options.sortByResidenceProximity),
    };
  }

  const enforceEtapa = options.enforceEtapa ?? options.enforceTitulacion;
  const enforceEspecialidad = options.enforceEspecialidad ?? options.enforceTitulacion;
  const enforceMaster = options.enforceMaster ?? options.enforceRequisitos;
  const enforceIdiomas = options.enforceIdiomas ?? options.enforceRequisitos;

  return {
    enforceZona: options.enforceZona,
    enforceEtapa,
    enforceEspecialidad,
    enforceMaster,
    enforceDeca: false,
    enforceIdiomas,
    enforceExperiencia: options.enforceExperiencia,
    excludeDocentesInPas: options.excludeDocentesInPas ?? true,
    sortByResidenceProximity: Boolean(options.sortByResidenceProximity),
  };
}

function norm(s?: string): string {
  return (s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function isPerfilesYPasText(text?: string): boolean {
  const n = norm(text);
  if (!n || n === 'otros' || n === 'otra / no aplica') return false;

  const activePasOptions = getActiveDropdownOptions('pasSubcategorias', SUBCATEGORIAS_PAS)
    .map((opt) => norm(opt))
    .filter((opt) => opt && opt !== 'otros');

  if (activePasOptions.includes(n)) {
    return true;
  }

  return /\b(porteria|porter[oa]|conserjeria|conserje|recepcion|mantenimiento|limpieza|desinfeccion|cocina|comedor|hosteleria|secretaria academica|administracion y contabilidad|guarderia matinal|monitor de comedor|monitores de apoyo|servicios generales|personal de administracion y servicios|personal pas|bedel|ordenanza)\b/.test(
    n
  );
}

export function isPerfilesYPasVacancy(
  vacancy?: Partial<VacancyMatchTarget> | null
): boolean {
  if (!vacancy) return false;
  if (vacancy.etapa === 'PAS') return true;
  if ((vacancy.subcategoriaPas || '').trim().length > 0) return true;

  if (isPerfilesYPasText(vacancy.nombreAsignatura)) return true;

  const titleNorm = norm(vacancy.puestoVacante);
  if (
    titleNorm &&
    !/\b(profesor|profesora|maestro|maestra|docente|tutoria)\b/.test(titleNorm) &&
    isPerfilesYPasText(vacancy.puestoVacante)
  ) {
    return true;
  }

  return false;
}

export function getDefaultCribaOptionsForVacancy(
  vacancy?: Partial<VacancyMatchTarget> | null
): CribaFilterOptions {
  if (isPerfilesYPasVacancy(vacancy)) {
    return {
      enforceZona: true,
      zonaMode: 'zona_or_school',
      filterZonaId: '',
      filterSchoolId: '',
      enforceEtapa: false,
      enforceEspecialidad: false,
      enforceMaster: false,
      enforceDeca: false,
      enforceIdiomas: false,
      excludeDocentesInPas: true,
      sortByResidenceProximity: false,
      enforceTitulacion: false,
      enforceExperiencia: (Number(vacancy?.experienciaMinima) || 0) > 0,
      enforceRequisitos: false,
    };
  }
  return { ...DEFAULT_CRIBA_OPTIONS };
}

function classifyCandidateRoleProfile(
  cand: Candidate,
  detailed: CandidateDetailed
): { hasPasSignal: boolean; isPureDocente: boolean } {
  const nivelesNorm = norm(
    [...(detailed.postulaA?.nivelesEducativos || []), cand.department || ''].join(' | ')
  );

  const explicitTeachingNiveles =
    /0-3|aula infantil|infantil|primaria|secundaria|\beso\b|bachillerato|orientacion|\bfp\b|formacion profesional|cfgm|cfgs/.test(
      nivelesNorm
    );

  // Regla estricta: todo candidato que opta a etapas educativas docentes queda excluido de PAS
  if (explicitTeachingNiveles) {
    return { hasPasSignal: false, isPureDocente: true };
  }

  const explicitPasNiveles =
    /\bpas\b|administracion y servicios|personal de administracion|servicios generales|porteria|porter[oa]|conserj|recepcion|mantenimiento|limpiez|cocin|comedor|hosteleria|secretaria|guarderia/.test(
      nivelesNorm
    );

  const tit1 = detailed.titulacion?.primeraTitulacion?.estudios || '';
  const tit2 = detailed.titulacion?.segundaTitulacion?.estudios || '';
  const masterStr = detailed.titulacion?.master?.estudios || '';
  const vacanteEsp = detailed.postulaA?.vacanteEspecifica || '';
  const comentarios = detailed.postulaA?.comentarios || '';

  const vacanteEspClean = norm(vacanteEsp).replace(
    /\b(personal\s+no\s+docente|no\s+docente|apoyo\s+docente|auxiliar\s+del?\s+profesor(?:ado)?|ayudante\s+del?\s+profesor(?:ado)?)\b/g,
    ' '
  );
  const comentariosClean = norm(comentarios).replace(
    /\b(personal\s+no\s+docente|no\s+docente|apoyo\s+docente|auxiliar\s+del?\s+profesor(?:ado)?|ayudante\s+del?\s+profesor(?:ado)?)\b/g,
    ' '
  );

  const allCandidateTextNorm = norm(
    [
      nivelesNorm,
      vacanteEsp,
      comentarios,
      cand.specialty || '',
      cand.education || '',
      tit1,
      tit2,
      masterStr,
      ...(cand.tags || []),
    ].join(' | ')
  );

  const pasSpecificKeywords =
    /\b(pas|porteria|porter[oa]|conserje|conserjeria|recepcion|recepcionista|telefonista|mantenimiento|electricista|fontaner|instalaciones|limpieza|limpiador|limpiadora|desinfeccion|netejadora?|cocina|cociner[oa]|cuina|pinche|comedor|menjador|hosteleria|secretario|secretaria|administrativ[oa]|auxiliar administrativo|contabilidad|contable|guarderia matinal|escuela matutina|matinera|monitor|monitora|monitores|vetlladora|lleure|servicios generales|bedel|ordenanza|prevencion de riesgos|recursos humanos|relaciones laborales|auxiliar de cocina|trabajo social|integracion social|educacion social|enfermer[oa]?|tecnico it|soporte tecnico)\b/.test(
      allCandidateTextNorm
    );

  const perfilMatches = resolvePerfilMatchesFromTexts(
    [
      cand.specialty,
      cand.department,
      vacanteEsp,
      ...(detailed.postulaA?.nivelesEducativos || []),
      cand.education,
      tit1,
      tit2,
    ],
    []
  );

  const hasPasSignal = explicitPasNiveles || pasSpecificKeywords || perfilMatches.labels.length > 0;

  // Quien seleccionó explícitamente etapa PAS (y ninguna etapa educativa docente) es candidato PAS válido
  if (explicitPasNiveles) {
    return { hasPasSignal: true, isPureDocente: false };
  }

  // En perfiles "Otros" o sin etapa explícita, comprobamos credenciales docentes reales en campos académicos/rol
  const structuredAcademicNorm = norm(
    [
      tit1,
      tit2,
      masterStr,
      cand.specialty || '',
      cand.education || '',
      vacanteEspClean,
      ...(cand.tags || []),
    ].join(' | ')
  );

  const explicitTeacherComment =
    /\b(master.*profesorado|master.*formacion.*profesor|master.*secundaria|habilitacion docente|docente de\b|profesor[ae]? de\b|profesora?\s+fp|maestr[oa]\s+de\b|tutoria)\b/.test(
      comentariosClean
    );

  const teachingCreds =
    /\b(magisterio|maestr[oa]|profesor|profesora|docente|pedagogia terapeutica|audicion y lenguaje|educacion infantil|educacion primaria|educacion secundaria|master.*profesorado|master.*formacion.*profesor|master.*secundaria|\bmupes\b|\bmaes\b|\bcap\b|\bdeca\b|tutoria|language assistant|auxiliar de conversacion)\b/.test(
      structuredAcademicNorm
    ) ||
    explicitTeacherComment ||
    Boolean(detailed.titulacion?.especialidades?.infantil) ||
    Boolean(detailed.titulacion?.especialidades?.primaria) ||
    Boolean(detailed.titulacion?.master?.deca);

  return { hasPasSignal, isPureDocente: teachingCreds };
}

const ZONA_DISPLAY_MAP: Record<string, string> = {
  'zona-levante': 'Levante (Castellón)',
  'zona-murcia': 'Murcia (Caravaca y Espinardo)',
  'zona-centro': 'Zona Centro (Madrid, Quintanar, Villacañas)',
  'zona-sede': 'Sede Fundación Educativa',
  'zona-zaragoza': 'Zaragoza',
  'zona-menorca': 'Menorca',
  'zona-tarragona': 'Tarragona (Reus y Tortosa)',
};

function formatZonaList(zonaIds: string[]): string {
  if (zonaIds.length === 0) return 'Sin zona';
  return zonaIds.map((id) => ZONA_DISPLAY_MAP[id] || id).join(', ');
}

function isNegativeOrEmpty(val?: string): boolean {
  const n = norm(val);
  return (
    !n ||
    /^(no|ninguno|ninguna|no especificado|no especificada|sin especificar|sin acreditar|no aplica|n\/a|-|—)$/.test(
      n
    )
  );
}

function cleanLanguageLevel(val?: string): string {
  const trimmed = (val || '').trim();
  if (isNegativeOrEmpty(trimmed)) return '';
  return trimmed;
}

function hasValidEnglishCredential(
  inglesRaw?: string,
  bilingualRaw?: string,
  tags: string[] = []
): { hasIngles: boolean; level: string } {
  const raw = cleanLanguageLevel(inglesRaw) || cleanLanguageLevel(bilingualRaw);
  const combined = norm(`${raw} ${tags.join(' ')}`);

  if (raw) {
    const u = raw.toUpperCase();
    // Require at least B1/B2/C1/C2/Nativo/Bilingüe/First/Advanced/Proficiency/Sí
    if (/(B1|B2|C1|C2|NATIV|BILING|FIRST|ADVANCED|PROFICIENCY|APTIS|TOEFL|IELTS|CAMBRIDGE|EOI|^S[IÍ]$)/.test(u)) {
      return { hasIngles: true, level: raw };
    }
    if (/(A1|A2)/.test(u)) {
      return { hasIngles: false, level: `${raw} (insuficiente)` };
    }
    return { hasIngles: true, level: raw };
  }

  if (/(ingles|english)\s*(b1|b2|c1|c2|nativ|biling)/i.test(combined)) {
    return { hasIngles: true, level: 'Acreditado' };
  }

  return { hasIngles: false, level: '' };
}

function hasValidCatalanValencianoCredential(
  catalanRawInput?: string,
  valencianoRawInput?: string,
  certificadoCapacitacion?: boolean,
  tags: string[] = []
): { hasCatalan: boolean; level: string; hasCapacitacion: boolean } {
  const catRaw = cleanLanguageLevel(catalanRawInput);
  const valRaw = cleanLanguageLevel(valencianoRawInput);
  const hasCapacitacion =
    Boolean(certificadoCapacitacion) ||
    tags.some((t) => /capacitaci[oó]|cap_val/i.test(t));
  const hasTag = tags.some((t) => /catal[aá]n|valencian[oa]|mitj[aà]|sufici[eè]ncia/i.test(t));

  const validCat = catRaw && !/^(A1|A2)$/i.test(catRaw.trim()) ? catRaw : '';
  const validVal = valRaw && !/^(A1|A2)$/i.test(valRaw.trim()) ? valRaw : '';

  const parts: string[] = [];
  if (validCat) parts.push(`Cat. ${validCat}`);
  if (validVal) parts.push(`Val. ${validVal}`);
  if (hasCapacitacion) parts.push('Capacitació');

  const hasCatalan = Boolean(validCat || validVal || hasCapacitacion || hasTag);
  const level = parts.length > 0 ? parts.join(' · ') : hasTag ? 'Acreditado' : '';

  return { hasCatalan, level, hasCapacitacion };
}

function hasValidFrenchCredential(
  francesRawInput?: string,
  tags: string[] = []
): { hasFrances: boolean; level: string } {
  const raw = cleanLanguageLevel(francesRawInput);
  const combined = norm(`${raw} ${tags.join(' ')}`);

  if (raw) {
    const u = raw.toUpperCase();
    if (/(B1|B2|C1|C2|NATIV|BILING|DELF|DALF|EOI|^S[IÍ]$)/.test(u)) {
      return { hasFrances: true, level: raw };
    }
    if (/(A1|A2)/.test(u)) {
      return { hasFrances: false, level: `${raw} (insuficiente)` };
    }
    return { hasFrances: true, level: raw };
  }

  if (/(frances|francais)\s*(b1|b2|c1|c2|nativ|biling|delf|dalf)/i.test(combined)) {
    return { hasFrances: true, level: 'Acreditado' };
  }

  return { hasFrances: false, level: '' };
}

export function getZonePriority(status: ZoneMatchStatus): number {
  switch (status) {
    case 'exact_school':
      return 3;
    case 'zone_match':
      return 2;
    case 'residence_match':
    case 'no_vacancy_school':
      return 1;
    default:
      return 0;
  }
}

type GeoPoint = { lat: number; lng: number };

const SPAIN_CITY_AND_PROVINCE_COORDS: Record<string, GeoPoint> = {
  // Centros Consolación y entorno directo
  'alcora': { lat: 40.0746, lng: -0.2138 },
  "l'alcora": { lat: 40.0746, lng: -0.2138 },
  'benicarlo': { lat: 40.4165, lng: 0.4271 },
  'burriana': { lat: 39.8891, lng: -0.0836 },
  'borriana': { lat: 39.8891, lng: -0.0836 },
  'caravaca de la cruz': { lat: 38.1073, lng: -1.8635 },
  'caravaca': { lat: 38.1073, lng: -1.8635 },
  'castellon de la plana': { lat: 39.9864, lng: -0.0513 },
  'castello de la plana': { lat: 39.9864, lng: -0.0513 },
  'castellon': { lat: 39.9864, lng: -0.0513 },
  'castello': { lat: 39.9864, lng: -0.0513 },
  'ciutadella de menorca': { lat: 40.0011, lng: 3.8414 },
  'ciutadella': { lat: 40.0011, lng: 3.8414 },
  'ciudadela': { lat: 40.0011, lng: 3.8414 },
  'menorca': { lat: 39.95, lng: 4.05 },
  'espinardo': { lat: 38.0156, lng: -1.1539 },
  'madrid': { lat: 40.4168, lng: -3.7038 },
  'nules': { lat: 39.8531, lng: -0.1553 },
  'onda': { lat: 39.9647, lng: -0.2647 },
  'quintanar de la orden': { lat: 39.5955, lng: -3.0472 },
  'reus': { lat: 41.1561, lng: 1.1069 },
  'tortosa': { lat: 40.8125, lng: 0.5216 },
  'villacanas': { lat: 39.6272, lng: -3.3375 },
  'vila-real': { lat: 39.9369, lng: -0.1008 },
  'vilareal': { lat: 39.9369, lng: -0.1008 },
  'villarreal': { lat: 39.9369, lng: -0.1008 },
  'vinaros': { lat: 40.4706, lng: 0.4744 },
  'vinaroz': { lat: 40.4706, lng: 0.4744 },
  'zaragoza': { lat: 41.6488, lng: -0.8891 },
  // Municipios cercanos a los centros (Tarragona, Castellón, Murcia, Toledo, Madrid, Menorca, Aragón)
  'tarragona': { lat: 41.1189, lng: 1.2445 },
  'salou': { lat: 41.0772, lng: 1.1395 },
  'cambrils': { lat: 41.0667, lng: 1.0597 },
  'vila-seca': { lat: 41.1108, lng: 1.1453 },
  'vilaseca': { lat: 41.1108, lng: 1.1453 },
  'valls': { lat: 41.2856, lng: 1.2489 },
  'riudoms': { lat: 41.1394, lng: 1.0519 },
  'mont-roig del camp': { lat: 41.0875, lng: 0.9578 },
  'el vendrell': { lat: 41.2206, lng: 1.5356 },
  'vendrell': { lat: 41.2206, lng: 1.5356 },
  'calafell': { lat: 41.2014, lng: 1.5683 },
  'amposta': { lat: 40.7089, lng: 0.5794 },
  'deltebre': { lat: 40.7192, lng: 0.7136 },
  'alcanar': { lat: 40.5436, lng: 0.4811 },
  'roquetes': { lat: 40.8211, lng: 0.5019 },
  'sant carles de la rapita': { lat: 40.6186, lng: 0.5919 },
  'la rapita': { lat: 40.6186, lng: 0.5919 },
  'mora d ebre': { lat: 41.0919, lng: 0.6408 },
  'almassora': { lat: 39.9447, lng: -0.0625 },
  'almazora': { lat: 39.9447, lng: -0.0625 },
  'benicassim': { lat: 40.0558, lng: 0.0642 },
  'benicasim': { lat: 40.0558, lng: 0.0642 },
  'moncofa': { lat: 39.8072, lng: -0.1453 },
  'moncofar': { lat: 39.8072, lng: -0.1453 },
  'peniscola': { lat: 40.3592, lng: 0.4067 },
  'oropesa': { lat: 40.0925, lng: 0.1372 },
  'la vall d uixo': { lat: 39.8233, lng: -0.2339 },
  'vall d uixo': { lat: 39.8233, lng: -0.2339 },
  'betxi': { lat: 39.9286, lng: -0.1972 },
  'borriol': { lat: 40.0431, lng: -0.0725 },
  'segorbe': { lat: 39.8522, lng: -0.4889 },
  'sagunto': { lat: 39.6797, lng: -0.2781 },
  'sagunt': { lat: 39.6797, lng: -0.2781 },
  'calig': { lat: 40.4619, lng: 0.3547 },
  'alcala de xivert': { lat: 40.3044, lng: 0.2256 },
  'torreblanca': { lat: 40.2206, lng: 0.195 },
  'murcia': { lat: 37.9922, lng: -1.1307 },
  'molina de segura': { lat: 38.0539, lng: -1.2133 },
  'alcantarilla': { lat: 37.9692, lng: -1.2133 },
  'las torres de cotillas': { lat: 38.0272, lng: -1.2428 },
  'cehegin': { lat: 38.0933, lng: -1.7975 },
  'bullas': { lat: 38.0469, lng: -1.6711 },
  'mula': { lat: 38.0419, lng: -1.4919 },
  'calasparra': { lat: 38.2314, lng: -1.6989 },
  'moratalla': { lat: 38.1872, lng: -1.8906 },
  'lorca': { lat: 37.6712, lng: -1.7017 },
  'cartagena': { lat: 37.6257, lng: -0.9966 },
  'toledo': { lat: 39.8628, lng: -4.0273 },
  'alcazar de san juan': { lat: 39.3894, lng: -3.2089 },
  'madridejos': { lat: 39.4689, lng: -3.5289 },
  'consuegra': { lat: 39.4611, lng: -3.6064 },
  'mora': { lat: 39.685, lng: -3.7764 },
  'mota del cuervo': { lat: 39.5019, lng: -2.8689 },
  'miguel esteban': { lat: 39.5275, lng: -3.0792 },
  'el toboso': { lat: 39.515, lng: -2.9972 },
  'alcobendas': { lat: 40.5475, lng: -3.642 },
  'san sebastian de los reyes': { lat: 40.547, lng: -3.6261 },
  'pozuelo de alarcon': { lat: 40.435, lng: -3.8136 },
  'getafe': { lat: 40.3057, lng: -3.7324 },
  'leganes': { lat: 40.3272, lng: -3.7635 },
  'alcala de henares': { lat: 40.4819, lng: -3.3635 },
  'mostoles': { lat: 40.3223, lng: -3.865 },
  'las rozas': { lat: 40.4929, lng: -3.8737 },
  'majadahonda': { lat: 40.473, lng: -3.8722 },
  'mao': { lat: 39.8885, lng: 4.2658 },
  'mahon': { lat: 39.8885, lng: 4.2658 },
  'ferreries': { lat: 39.9831, lng: 4.0014 },
  'es mercadal': { lat: 39.9875, lng: 4.0933 },
  'alaior': { lat: 39.9342, lng: 4.1403 },
  'es castell': { lat: 39.8806, lng: 4.2903 },
  'sant lluis': { lat: 39.8492, lng: 4.2583 },
  // Capitales y provincias españolas principales
  'barcelona': { lat: 41.3874, lng: 2.1686 },
  'lleida': { lat: 41.6176, lng: 0.62 },
  'lerida': { lat: 41.6176, lng: 0.62 },
  'girona': { lat: 41.9794, lng: 2.8214 },
  'gerona': { lat: 41.9794, lng: 2.8214 },
  'valencia': { lat: 39.4699, lng: -0.3763 },
  'alicante': { lat: 38.3452, lng: -0.481 },
  'alacant': { lat: 38.3452, lng: -0.481 },
  'teruel': { lat: 40.3456, lng: -1.1065 },
  'huesca': { lat: 42.1401, lng: -0.4089 },
  'cuenca': { lat: 40.0704, lng: -2.1374 },
  'ciudad real': { lat: 38.9848, lng: -3.9274 },
  'albacete': { lat: 38.9943, lng: -1.8585 },
  'guadalajara': { lat: 40.6337, lng: -3.1674 },
  'palma': { lat: 39.5696, lng: 2.6502 },
  'palma de mallorca': { lat: 39.5696, lng: 2.6502 },
  'illes balears': { lat: 39.6953, lng: 3.0176 },
  'baleares': { lat: 39.6953, lng: 3.0176 },
  'sevilla': { lat: 37.3891, lng: -5.9845 },
  'malaga': { lat: 36.7213, lng: -4.4214 },
  'granada': { lat: 37.1773, lng: -3.5986 },
  'cordoba': { lat: 37.8882, lng: -4.7794 },
  'bilbao': { lat: 43.263, lng: -2.935 },
  'vizcaya': { lat: 43.263, lng: -2.935 },
  'bizkaia': { lat: 43.263, lng: -2.935 },
  'san sebastian': { lat: 43.3183, lng: -1.9812 },
  'donostia': { lat: 43.3183, lng: -1.9812 },
  'gipuzkoa': { lat: 43.3183, lng: -1.9812 },
  'vitoria': { lat: 42.8467, lng: -2.6716 },
  'alava': { lat: 42.8467, lng: -2.6716 },
  'pamplona': { lat: 42.8125, lng: -1.6458 },
  'navarra': { lat: 42.8125, lng: -1.6458 },
  'logrono': { lat: 42.4627, lng: -2.445 },
  'la rioja': { lat: 42.4627, lng: -2.445 },
  'santander': { lat: 43.4623, lng: -3.8099 },
  'cantabria': { lat: 43.4623, lng: -3.8099 },
  'oviedo': { lat: 43.3619, lng: -5.8494 },
  'asturias': { lat: 43.3619, lng: -5.8494 },
  'a coruna': { lat: 43.3623, lng: -8.4115 },
  'la coruna': { lat: 43.3623, lng: -8.4115 },
  'vigo': { lat: 42.2406, lng: -8.7207 },
  'pontevedra': { lat: 42.431, lng: -8.6444 },
  'santiago de compostela': { lat: 42.8782, lng: -8.5448 },
  'valladolid': { lat: 41.6523, lng: -4.7245 },
  'salamanca': { lat: 40.9701, lng: -5.6635 },
  'burgos': { lat: 42.3439, lng: -3.6969 },
  'leon': { lat: 42.5987, lng: -5.5671 },
  'segovia': { lat: 40.9429, lng: -4.1088 },
  'avila': { lat: 40.6566, lng: -4.6812 },
  'soria': { lat: 41.7666, lng: -2.479 },
  'palencia': { lat: 42.0095, lng: -4.5288 },
  'zamora': { lat: 41.5035, lng: -5.7468 },
  'badajoz': { lat: 38.8794, lng: -6.9707 },
  'caceres': { lat: 39.4753, lng: -6.3724 },
  'jaen': { lat: 37.7796, lng: -3.7849 },
  'almeria': { lat: 36.834, lng: -2.4637 },
  'cadiz': { lat: 36.5271, lng: -6.2886 },
  'huelva': { lat: 37.2614, lng: -6.9447 },
  'las palmas': { lat: 28.1235, lng: -15.4363 },
  'santa cruz de tenerife': { lat: 28.4636, lng: -16.2518 },
};

function findGeoPoint(text?: string): GeoPoint | null {
  const n = norm(text).replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!n) return null;
  if (SPAIN_CITY_AND_PROVINCE_COORDS[n]) return SPAIN_CITY_AND_PROVINCE_COORDS[n];

  // Try matching longest key contained in normalized text
  let bestKey = '';
  for (const key of Object.keys(SPAIN_CITY_AND_PROVINCE_COORDS)) {
    if (key.length > bestKey.length && n.includes(key)) {
      bestKey = key;
    }
  }
  return bestKey ? SPAIN_CITY_AND_PROVINCE_COORDS[bestKey] : null;
}

function haversineDistanceKm(a: GeoPoint, b: GeoPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return Math.round(2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)));
}

function computeResidenceProximity(
  candCity: string,
  candProvince: string,
  targetSchool?: SchoolRecord,
  vacancyLocation?: string
): { tier: number; distanceKm: number | null; label: string } {
  const hasCandLocation = Boolean(candCity || candProvince);
  if (!hasCandLocation) {
    return { tier: 0, distanceKm: null, label: 'Sin residencia' };
  }

  const targetCity = norm(targetSchool?.ciudad || vacancyLocation);
  const targetProv = norm(targetSchool?.provincia || '');
  const candCityNorm = norm(candCity);
  const candProvNorm = norm(candProvince);

  const sameCity =
    Boolean(targetCity && candCityNorm) &&
    (candCityNorm === targetCity ||
      (candCityNorm.length >= 4 && targetCity.includes(candCityNorm)) ||
      (targetCity.length >= 4 && candCityNorm.includes(targetCity)));

  const sameProvince =
    Boolean(targetProv && candProvNorm) &&
    (candProvNorm === targetProv ||
      candProvNorm.includes(targetProv) ||
      targetProv.includes(candProvNorm));

  const targetCoords =
    findGeoPoint(targetSchool?.ciudad) ||
    findGeoPoint(targetSchool?.provincia) ||
    findGeoPoint(vacancyLocation);
  const candCoords = findGeoPoint(candCity) || findGeoPoint(candProvince);

  let distanceKm: number | null = null;
  if (sameCity) {
    distanceKm = 0;
  } else if (targetCoords && candCoords) {
    distanceKm = haversineDistanceKm(candCoords, targetCoords);
  }

  if (sameCity || (distanceKm !== null && distanceKm <= 10)) {
    return {
      tier: 4,
      distanceKm: distanceKm ?? 0,
      label: distanceKm && distanceKm > 0 ? `~${distanceKm} km · Muy cerca` : 'Misma localidad',
    };
  }

  if ((distanceKm !== null && distanceKm <= 40) || (sameProvince && distanceKm === null)) {
    return {
      tier: 3,
      distanceKm,
      label: distanceKm !== null ? `~${distanceKm} km` : 'Misma provincia',
    };
  }

  if ((distanceKm !== null && distanceKm <= 120) || sameProvince) {
    return {
      tier: 2,
      distanceKm,
      label:
        distanceKm !== null
          ? sameProvince
            ? `~${distanceKm} km · Misma prov.`
            : `~${distanceKm} km`
          : 'Misma provincia',
    };
  }

  return {
    tier: 1,
    distanceKm,
    label: distanceKm !== null ? `~${distanceKm} km` : candProvince || candCity,
  };
}

/**
 * Comparador estricto en orden jerárquico para la criba de vacantes (1 → 5):
 * 1. Colegio elegido (zona) -> passesZona (y al desempatar, exact_school > zone_match > residence_match)
 * 2. Etapa -> etapaMatch
 * 3. Especialidad - asignatura -> specialtyMatch
 * 4. Requiere Máster -> passesMaster
 * 5. Idiomas -> passesIdiomas
 * Cuando `sortByResidenceProximity` está activo, prioriza primero la cercanía geográfica
 * de la residencia del candidato respecto al colegio de la vacante (en km / localidad / provincia).
 */
export function compareCandidateEvaluations(
  a: CandidateVacancyEvaluation,
  b: CandidateVacancyEvaluation,
  options?: { sortByResidenceProximity?: boolean }
): number {
  if (options?.sortByResidenceProximity) {
    const aHas = a.residenceProximityTier > 0;
    const bHas = b.residenceProximityTier > 0;
    if (aHas !== bHas) {
      return aHas ? -1 : 1;
    }
    const aScoreDist =
      a.residenceDistanceKm !== null
        ? a.residenceDistanceKm
        : a.residenceProximityTier > 0
        ? 5000 - a.residenceProximityTier * 800
        : 99999;
    const bScoreDist =
      b.residenceDistanceKm !== null
        ? b.residenceDistanceKm
        : b.residenceProximityTier > 0
        ? 5000 - b.residenceProximityTier * 800
        : 99999;
    if (aScoreDist !== bScoreDist) {
      return aScoreDist - bScoreDist;
    }
    if (b.residenceProximityTier !== a.residenceProximityTier) {
      return b.residenceProximityTier - a.residenceProximityTier;
    }
  }

  // Flujo específico para vacantes de Perfiles y PAS (sin Etapa, Máster ni Idiomas)
  if (a.isPasVacancy || b.isPasVacancy) {
    // 1. Colegio elegido / Zona
    if (a.passesZona !== b.passesZona) {
      return a.passesZona ? -1 : 1;
    }
    // 2. Excluir / relegar personal exclusivamente docente frente a perfiles PAS o no docentes
    if (a.passesPasRole !== b.passesPasRole) {
      return a.passesPasRole ? -1 : 1;
    }
    // 3. Candidatos con señal explícita PAS antes que perfiles neutros
    if (a.hasPasProfileSignal !== b.hasPasProfileSignal) {
      return a.hasPasProfileSignal ? -1 : 1;
    }
    // 4. Especificidad del colegio/zona (colegio exacto > zona > residencia)
    if (b.zonePriority !== a.zonePriority) {
      return b.zonePriority - a.zonePriority;
    }
    // 5. Afinidad con el perfil PAS concreto (ej. Portería, Conserjería, etc.)
    if (a.specialtyMatch !== b.specialtyMatch) {
      return a.specialtyMatch ? -1 : 1;
    }
    if (a.passesExperiencia !== b.passesExperiencia) {
      return a.passesExperiencia ? -1 : 1;
    }
    if (b.matchScore !== a.matchScore) {
      return b.matchScore - a.matchScore;
    }
    if (b.baremoScore !== a.baremoScore) {
      return b.baremoScore - a.baremoScore;
    }
    return b.candidateExperienceYears - a.candidateExperienceYears;
  }

  // 1. Colegio elegido / Zona (cumplimiento)
  if (a.passesZona !== b.passesZona) {
    return a.passesZona ? -1 : 1;
  }
  // 2. Etapa
  if (a.etapaMatch !== b.etapaMatch) {
    return a.etapaMatch ? -1 : 1;
  }
  // 3. Especialidad - asignatura
  if (a.specialtyMatch !== b.specialtyMatch) {
    return a.specialtyMatch ? -1 : 1;
  }
  // 4. Requiere Máster
  if (a.passesMaster !== b.passesMaster) {
    return a.passesMaster ? -1 : 1;
  }
  // 5. Idiomas
  if (a.passesIdiomas !== b.passesIdiomas) {
    return a.passesIdiomas ? -1 : 1;
  }

  // Especificidad del Paso 1: Colegio exacto (3) > Misma zona (2) > Reside en zona (1)
  if (b.zonePriority !== a.zonePriority) {
    return b.zonePriority - a.zonePriority;
  }

  // Experiencia mínima solicitada si aplica
  if (a.passesExperiencia !== b.passesExperiencia) {
    return a.passesExperiencia ? -1 : 1;
  }

  // Méritos positivos siguiendo el mismo orden (4. Máster -> 5. Idiomas)
  if (a.hasMaster !== b.hasMaster) {
    return a.hasMaster ? -1 : 1;
  }
  if (b.languagesCount !== a.languagesCount) {
    return b.languagesCount - a.languagesCount;
  }

  // Puntuación global y experiencia
  if (b.matchScore !== a.matchScore) {
    return b.matchScore - a.matchScore;
  }
  if (b.baremoScore !== a.baremoScore) {
    return b.baremoScore - a.baremoScore;
  }
  return b.candidateExperienceYears - a.candidateExperienceYears;
}

function isZoneOnlyDeclaration(normText: string): boolean {
  if (!normText) return false;
  if (
    /provincia|comunidad valenciana|region de murcia|catalun|aragon|castilla-la mancha|castilla la mancha|islas baleares|illes balears|zona levante|zona centro|zona murcia|zona tarragona|toda la zona/.test(
      normText
    )
  ) {
    return true;
  }
  if (normText === 'levante' || normText === 'zona centro' || normText === 'tarragona' || normText === 'toledo') {
    return true;
  }
  if (/^(colegio|ntra\.?\s*sra\.?|nuestra senora)?\s*(de la\s*)?consolacion$/.test(normText)) {
    return true;
  }
  return false;
}

/**
 * Resuelve qué centro(s) oficiales concretos representa una entrada de `postulaA.colegiosInteres`,
 * evitando falsos positivos por coincidencia de provincia (p. ej. "Vinaròs - Castellón" != "Castellón de la Plana",
 * "Caravaca de la Cruz - Murcia" != "Espinardo - Murcia", "Sede Central" != "Madrid - Chamartín").
 */
export function resolveSchoolsFromInterestText(
  interestText: string,
  schoolsList?: SchoolRecord[]
): SchoolRecord[] {
  const schools = schoolsList && schoolsList.length > 0 ? schoolsList : getSchoolsSettings();
  const raw = (interestText || '').trim();
  if (!raw || schools.length === 0) return [];

  const parts = raw.split(/[;\n]/).map((p) => p.trim()).filter(Boolean);
  const resolved: SchoolRecord[] = [];
  const seenIds = new Set<string>();

  for (const part of parts) {
    const t = norm(part);
    if (!t || isZoneOnlyDeclaration(t)) continue;
    if (/todos los centros|toda la red|cualquier centro|toda espana|movilidad nacional|indiferente/.test(t)) {
      continue;
    }

    const upper = part.trim().toUpperCase();
    // 1. Direct code / ID / legacy code match
    const byCode = schools.find(
      (s) =>
        s.id.toUpperCase() === upper ||
        s.codigo.toUpperCase() === upper ||
        (LEGACY_SCHOOL_CODE_MAP[upper] && s.codigo.toUpperCase() === LEGACY_SCHOOL_CODE_MAP[upper])
    );
    if (byCode) {
      if (!seenIds.has(byCode.id)) {
        seenIds.add(byCode.id);
        resolved.push(byCode);
      }
      continue;
    }

    // 2. Canonical specificity-scored resolution
    const matched = resolveSchoolRecord(undefined, part, schools);
    if (matched && !seenIds.has(matched.id)) {
      seenIds.add(matched.id);
      resolved.push(matched);
    }
  }

  return resolved;
}

export function matchesTargetSchoolDirectly(
  interestText: string,
  targetSchool?: SchoolRecord,
  vacancyCode?: string,
  vacancyName?: string,
  schoolsList?: SchoolRecord[]
): boolean {
  const t = norm(interestText);
  if (!t || isZoneOnlyDeclaration(t)) return false;

  const schools = schoolsList && schoolsList.length > 0 ? schoolsList : getSchoolsSettings();
  const resolvedTarget =
    targetSchool || resolveSchoolRecord(vacancyCode, vacancyName, schools);

  // Use canonical school resolution when the target school is a known center
  if (resolvedTarget) {
    const matchedInterestSchools = resolveSchoolsFromInterestText(interestText, schools);
    if (matchedInterestSchools.length > 0) {
      return matchedInterestSchools.some(
        (s) =>
          s.id === resolvedTarget.id ||
          (resolvedTarget.codigo && s.codigo === resolvedTarget.codigo) ||
          norm(s.nombre) === norm(resolvedTarget.nombre)
      );
    }
  }

  // Fallback for unregistered custom schools without code
  const targetCode = norm(resolvedTarget?.codigo || vacancyCode);
  const targetName = norm(resolvedTarget?.nombre || vacancyName);
  const targetCity = norm(resolvedTarget?.ciudad);

  if (targetCode && norm(interestText) === targetCode) return true;

  const isSedeTarget =
    targetCode === '08' ||
    (/sede central|fundacion consolacion|fundacion educativa/.test(targetName) &&
      !/chamartin|ntra\.?\s*sra/.test(targetName));
  if (isSedeTarget) {
    return /sede central|sede consolacion|fundacion consolacion|fundacion educativa|col-cen-08|\bsede\b/.test(
      t
    );
  }

  const isMadridChamartin = targetCode === '09' || /chamartin|ntra\.?\s*sra/.test(targetName);
  if (isMadridChamartin) {
    if (/sede central|fundacion consolacion|fundacion educativa/.test(t) && !/chamartin|ntra/.test(t)) {
      return false;
    }
    return /chamartin|ntra\.?\s*sra|nuestra senora|\bmadrid\b/.test(t);
  }

  if (targetName && targetName.length > 6 && t.includes(targetName)) return true;

  // Avoid matching generic province tokens (Castellón, Murcia) when interest names another municipality
  if (targetCity && targetCity.length >= 4 && t.includes(targetCity)) {
    const isCastellonCapital = targetCity.includes('castellon');
    if (
      isCastellonCapital &&
      /\b(alcora|benicarlo|burriana|nules|onda|vila-?real|vilareal|villarreal|vinaro[sz])\b/.test(t)
    ) {
      return false;
    }
    return true;
  }

  return false;
}

function evaluateSpecialtyMatch(
  vacancy: VacancyMatchTarget,
  allEduTextNorm: string,
  degreeTextNorm: string,
  candMateriaKeys: string[],
  candEtapas: VacancyEtapa[],
  langFlags: {
    hasIngles: boolean;
    hasCatalan: boolean;
    hasFrances: boolean;
    hasDeca: boolean;
  }
): boolean {
  const isPasVacancy = isPerfilesYPasVacancy(vacancy);
  const subjectRaw = isPasVacancy
    ? vacancy.subcategoriaPas || vacancy.nombreAsignatura || vacancy.puestoVacante
    : vacancy.nombreAsignatura || vacancy.puestoVacante;

  const subjNorm = norm(subjectRaw);
  if (!subjNorm || subjNorm === 'sin especificar' || subjNorm === 'otra / no aplica') return true;

  // 1. Specific domain rules for canonical school subjects (solo cuando NO es Perfiles y PAS)
  if (!isPasVacancy) {
    if (/matematic/.test(subjNorm)) {
      return /matematic|estadistic|fisic|ingenier|arquitect|\bstem\b|actuar|econom/.test(allEduTextNorm);
    }
    if (/fisica y quimica|fisic|quimic/.test(subjNorm)) {
      return /fisic|quimic|ingenier|bioquim|farmac|materiales|ciencias/.test(allEduTextNorm);
    }
    if (/biologia|geologia|ciencias naturales|naturales|anatomia/.test(subjNorm)) {
      return /biolog|geolog|ambient|bioquim|sanidad|enfermer|farmac|veterin|nutricion|naturales|ciencias/.test(
        allEduTextNorm
      );
    }
    if (/tecnologia|digitalizacion|robotica|\bia\b|inteligencia artificial|programacion/.test(subjNorm)) {
      return /tecnolog|ingenier|informatic|industrial|telecom|arquitect|robotic|electron|programacion/.test(
        allEduTextNorm
      );
    }
    if (/informatica|computacion|sistemas microinformaticos|redes/.test(subjNorm)) {
      return /informatic|computac|software|sistemas|telecom|ingenier|datos|\btic\b/.test(allEduTextNorm);
    }
    if (/lengua castellana|literatura/.test(subjNorm)) {
      return /filologia hisp|hispanica|lengua|literatura|humanidades|periodismo|comunicacion|espanol/.test(
        allEduTextNorm
      );
    }
    if (/lengua catalana|valenciano|catalan/.test(subjNorm)) {
      return (
        /catalan|valenciano|filologia catalana|capacitacio/.test(allEduTextNorm) ||
        langFlags.hasCatalan
      );
    }
    if (/latin|griego|cultura clasica/.test(subjNorm)) {
      return /latin|griego|clasic|filologia clasica|humanidades/.test(allEduTextNorm);
    }
    if (/geografia e historia|historia|ciencias sociales/.test(subjNorm)) {
      return /historia|geografia|humanidades|arte|sociolog|politica|arqueolog|clasic/.test(allEduTextNorm);
    }
    if (/filosofia|valores eticos|ciudadania/.test(subjNorm)) {
      return /filosof|humanidades|etica|teolog|politica|sociolog/.test(allEduTextNorm);
    }
    if (/economia|empresa|fol|iniciativa emprendedora/.test(subjNorm)) {
      return /econom|\bade\b|administracion y direccion|finanz|empresarial|comercio|contab|derecho|relaciones laborales/.test(
        allEduTextNorm
      );
    }
    if (/ingles|english/.test(subjNorm)) {
      return (
        /ingles|english|filologia inglesa|estudios ingleses|traduccion|mencion ingles|lenguas modernas|bilingu/.test(
          allEduTextNorm
        ) ||
        (langFlags.hasIngles &&
          (vacancy.etapa === 'INF' || vacancy.etapa === 'PRIM' || vacancy.etapa === 'AULA_03'))
      );
    }
    if (/frances/.test(subjNorm)) {
      return (
        /frances|francais|filologia francesa|traduccion|lenguas modernas|mencion frances/.test(
          allEduTextNorm
        ) ||
        (langFlags.hasFrances &&
          (vacancy.etapa === 'INF' || vacancy.etapa === 'PRIM' || vacancy.etapa === 'AULA_03'))
      );
    }
    if (/educacion fisica/.test(subjNorm)) {
      return /educacion fisica|cafyd|ccafd|inef|actividad fisica|deporte|mencion.*fisica/.test(
        allEduTextNorm
      );
    }
    if (/musica/.test(subjNorm)) {
      return /music|conservatorio|magisterio.*music/.test(allEduTextNorm);
    }
    if (/dibujo|artes plasticas|plastica|visual/.test(subjNorm)) {
      return /bellas artes|dibujo|diseno|arquitect|audiovisual|plastica|artes/.test(allEduTextNorm);
    }
    if (/religion/.test(subjNorm)) {
      return (
        langFlags.hasDeca ||
        /religion|teologia|ciencias religiosas|\bdeca\b/.test(allEduTextNorm)
      );
    }
    if (/pedagogia terapeutica|\bpt\b|audicion y lenguaje|\bal\b|educacion especial/.test(subjNorm)) {
      return /pedagogia terapeutica|\bpt\b|audicion y lenguaje|\bal\b|logoped|educacion especial|psicopedagog|pedagog/.test(
        allEduTextNorm
      );
    }
    if (/orientacion|psicopedagog/.test(subjNorm)) {
      return /orientacion|psicolog|psicopedagog|pedagog/.test(allEduTextNorm);
    }
    if (/tutoria|generalista|educacion infantil|educacion primaria/.test(subjNorm)) {
      return /infantil|primaria|magisterio|maestro|pedagog/.test(allEduTextNorm);
    }

    // FP / Ciclos formativos
    if (/cuidados auxiliares|tcae|enfermeria|farmacia|parafarmacia|sanitaria/.test(subjNorm)) {
      return /enfermer|farmac|medicina|biolog|sanidad|sanitari|tcae|auxiliar|nutricion|fisioterap/.test(
        allEduTextNorm
      );
    }
    if (/dependencia|sociocultural|integracion social|atencion a personas/.test(subjNorm)) {
      return /trabajo social|educacion social|integracion social|psicolog|pedagog|enfermer|dependencia/.test(
        allEduTextNorm
      );
    }
    if (/gestion administrativa|administracion y finanzas/.test(subjNorm)) {
      return /econom|\bade\b|administrac|finanz|contab|gestion|derecho|empresarial/.test(allEduTextNorm);
    }
  }

  // PAS subcategories y Perfiles y PAS (evaluado sin la etiqueta genérica del departamento PAS)
  if (/secretaria|administracion|contabilidad/.test(subjNorm)) {
    return /administrativ[oa]|auxiliar administrativo|administracion\b|administracion escolar|secretar|contab|finanz|\bade\b|empresarial|gestion|oficina|econom|recursos humanos|relaciones laborales/.test(
      allEduTextNorm
    );
  }
  if (/recepcion|porteria|porter[oa]|conserjeria|conserje|informacion/.test(subjNorm)) {
    return /porteria|porter[oa]|recepc|conserj|atencion al publico|telefon|ordenanza|bedel|control de acceso|servicios generales/.test(
      allEduTextNorm
    );
  }
  if (/mantenimiento|instalaciones/.test(subjNorm)) {
    return /mantenim|oficial|electric|fontan|carpinter|pintor|climatiz|jardin|instalaciones|obras|servicios generales|prevencion de riesgos/.test(
      allEduTextNorm
    );
  }
  if (/limpieza|desinfeccion/.test(subjNorm)) {
    return /limp|desinfecc|netejadora?|servicios generales|camarera de pisos/.test(allEduTextNorm);
  }
  if (/cocina|comedor|hosteleria/.test(subjNorm)) {
    return /cocin|cuina|pinche|comedor|menjador|hosteler|restaurac|catering|manipulador de alimentos|alimentacion/.test(
      allEduTextNorm
    );
  }
  if (/apoyo educativo|servicios auxiliares|monitores|guarderia|matinal/.test(subjNorm)) {
    return /apoyo|auxiliar|guarderia|matinal|escuela matutina|matinera|monitor|vetlladora|lleure|comedor|patio|ludoteca|tiempo libre|servicios generales|integracion social|educacion social/.test(
      allEduTextNorm
    );
  }
  if (/tecnico it|sistemas/.test(subjNorm)) {
    return /informatic|sistemas|tecnic|redes|soporte|teleco|programacion/.test(allEduTextNorm);
  }
  if (/educador social|integrador social|trabajo social/.test(subjNorm)) {
    return /educacion social|educador social|trabajo social|integracion social|servicios a la comunidad/.test(
      allEduTextNorm
    );
  }
  if (/enfermer|sanidad|sanitario|primeros auxilios/.test(subjNorm)) {
    return /enfermer|\btcae\b|auxiliar de enfermeria|primeros auxilios|sanitari/.test(allEduTextNorm);
  }

  // 2. Fallback: direct text / keyword or canonical materia cluster overlap (including custom asignaturas)
  if (allEduTextNorm.includes(subjNorm) || degreeTextNorm.includes(subjNorm)) {
    return true;
  }

  const stopWords = new Set([
    'para',
    'otra',
    'aplica',
    'general',
    'profesor',
    'profesora',
    'maestro',
    'maestra',
    'docente',
    'puesto',
    'educacion',
    'etapa',
    'curso',
    'escolar',
    'sustitucion',
    'baja',
    'vacante',
  ]);
  const tokens = subjNorm
    .split(/[\s,()/-]+/)
    .filter((w) => w.length > 3 && !stopWords.has(w));

  if (tokens.some((w) => allEduTextNorm.includes(w) || degreeTextNorm.includes(w))) {
    return true;
  }

  const vacMateriaKeys = resolveMateriaKeysFromTexts(
    [vacancy.nombreAsignatura, vacancy.subcategoriaPas || '', vacancy.puestoVacante],
    vacancy.etapa ? [vacancy.etapa as VacancyEtapa] : []
  );

  return (
    vacMateriaKeys.some((k) => candMateriaKeys.includes(k)) &&
    (!vacancy.etapa || candEtapas.includes(vacancy.etapa as VacancyEtapa))
  );
}

export function evaluateCandidateForVacancy(
  cand: Candidate,
  detailedInput: CandidateDetailed | undefined,
  vacancy: VacancyMatchTarget,
  schoolsInput?: SchoolRecord[]
): CandidateVacancyEvaluation {
  const schools = schoolsInput && schoolsInput.length > 0 ? schoolsInput : getSchoolsSettings();
  const baseDetailed = detailedInput || cand.detailedData || getCandidateDetails(cand);
  const { healedSummary, healedDetailed } = autoHealCandidate(cand, baseDetailed);

  // --------------------------------------------------------------------------
  // CRITERIO 1: COLEGIO ELEGIDO (ZONA)
  // --------------------------------------------------------------------------
  const targetSchool = resolveSchoolRecord(vacancy.codigoColegio, vacancy.nombreColegio, schools);

  const vacancyZonaSet = new Set<string>();
  if (targetSchool) {
    const normalizedSchoolZone = normalizeSchoolZone(
      targetSchool.zona,
      targetSchool.codigo,
      targetSchool.ciudad
    );
    const canonicalZonaId = schoolZoneToZonaId(normalizedSchoolZone);
    if (canonicalZonaId) {
      vacancyZonaSet.add(canonicalZonaId);
    } else {
      resolveZonaIdsFromStrings([targetSchool.zona, targetSchool.nombre], '').forEach((z) =>
        vacancyZonaSet.add(z)
      );
    }
  } else if (vacancy.codigoColegio || vacancy.nombreColegio) {
    resolveZonaIdsFromStrings(
      [vacancy.nombreColegio || '', vacancy.codigoColegio || ''],
      ''
    ).forEach((z) => vacancyZonaSet.add(z));
  }
  const vacancyZonaIds = Array.from(vacancyZonaSet);

  const vacancyLocation = targetSchool
    ? [targetSchool.ciudad, targetSchool.provincia].filter(Boolean).join(', ')
    : (vacancy.nombreColegio?.match(/\(([^)]+)\)/)?.[1] || '').trim();

  const vacancyZoneLabel =
    vacancyZonaIds.length > 0
      ? formatZonaList(vacancyZonaIds)
      : targetSchool?.zona || 'Centro sin seleccionar';

  const rawInterests = (healedDetailed.postulaA?.colegiosInteres || [])
    .map((c) => c.trim())
    .filter((c) => c && !/^(otros|sin sede|ninguno|ninguna|no aplica|-|—)$/i.test(norm(c)));

  const hasGlobalInterest = rawInterests.some((item) =>
    /todos los centros|toda la red|cualquier centro|toda espana|movilidad nacional|indiferente/.test(
      norm(item)
    )
  );

  const declaredZonaSet = new Set<string>();
  const matchedInterestSchoolIds = new Set<string>();
  rawInterests.forEach((interest) => {
    const matchedSchools = resolveSchoolsFromInterestText(interest, schools);
    if (matchedSchools.length > 0) {
      matchedSchools.forEach((s) => {
        matchedInterestSchoolIds.add(s.id);
        const sz = schoolZoneToZonaId(normalizeSchoolZone(s.zona, s.codigo, s.ciudad));
        if (sz) declaredZonaSet.add(sz);
      });
    } else {
      resolveZonaIdsFromStrings([interest], '').forEach((z) => declaredZonaSet.add(z));
    }
  });
  const declaredZonaIds = Array.from(declaredZonaSet);

  const candCity = (healedDetailed.personal?.ciudad || healedSummary.city || '').trim();
  const candProvince = (healedDetailed.personal?.provincia || healedSummary.province || '').trim();
  const candResidence = [candCity, candProvince].filter(Boolean).join(', ');
  const residenceZonaIds = resolveZonaIdsFromStrings(
    [candCity, candProvince].filter(Boolean),
    ''
  );
  const residenceProximity = computeResidenceProximity(
    candCity,
    candProvince,
    targetSchool,
    vacancyLocation
  );

  let zoneStatus: ZoneMatchStatus = 'unspecified';
  let passesZona = false;
  let zoneLabel = 'Sin zona ni centros en CV';

  const isExactSchoolMatch =
    hasGlobalInterest ||
    (targetSchool ? matchedInterestSchoolIds.has(targetSchool.id) : false) ||
    rawInterests.some((interest) =>
      matchesTargetSchoolDirectly(
        interest,
        targetSchool,
        vacancy.codigoColegio,
        vacancy.nombreColegio,
        schools
      )
    );

  if (vacancyZonaIds.length === 0 && !targetSchool && !vacancy.codigoColegio && !vacancy.nombreColegio) {
    zoneStatus = 'no_vacancy_school';
    passesZona = true;
    zoneLabel = 'Vacante sin centro asignado aún';
  } else if (isExactSchoolMatch) {
    zoneStatus = 'exact_school';
    passesZona = true;
    zoneLabel = hasGlobalInterest
      ? 'Disponibilidad en toda la red'
      : `Postula a este colegio (${targetSchool?.ciudad || vacancyLocation || 'exacto'})`;
  } else if (
    declaredZonaIds.length > 0 &&
    vacancyZonaIds.some((z) => declaredZonaIds.includes(z))
  ) {
    zoneStatus = 'zone_match';
    passesZona = true;
    zoneLabel = `Misma zona de interés (${formatZonaList(
      declaredZonaIds.filter((z) => vacancyZonaIds.includes(z))
    )})`;
  } else if (
    rawInterests.length > 0 &&
    (declaredZonaIds.length > 0 || !rawInterests.every((item) => isZoneOnlyDeclaration(norm(item))))
  ) {
    zoneStatus = 'interest_mismatch';
    passesZona = false;
    zoneLabel =
      declaredZonaIds.length > 0
        ? `Postula a: ${formatZonaList(declaredZonaIds)}`
        : `Postula a otros centros (${rawInterests[0]})`;
  } else if (
    (residenceZonaIds.length > 0 && vacancyZonaIds.some((z) => residenceZonaIds.includes(z))) ||
    (targetSchool?.codigo !== '08' &&
      targetSchool?.provincia &&
      candProvince &&
      norm(candProvince) === norm(targetSchool.provincia)) ||
    (targetSchool?.codigo !== '08' &&
      targetSchool?.ciudad &&
      candCity &&
      (norm(candCity).includes(norm(targetSchool.ciudad)) ||
        norm(targetSchool.ciudad).includes(norm(candCity))))
  ) {
    zoneStatus = 'residence_match';
    passesZona = true;
    zoneLabel = `Sin colegio marcado · Reside en zona (${candResidence})`;
  } else if (candCity || candProvince) {
    zoneStatus = 'residence_mismatch';
    passesZona = false;
    zoneLabel = `Residencia en otra zona (${candResidence})`;
  }

  const zonePriority = getZonePriority(zoneStatus);

  // --------------------------------------------------------------------------
  // PREPARACIÓN DATOS ACADÉMICOS E IDIOMAS
  // --------------------------------------------------------------------------
  const tit1 = (healedDetailed.titulacion?.primeraTitulacion?.estudios || '').trim();
  const tit2 = (healedDetailed.titulacion?.segundaTitulacion?.estudios || '').trim();
  const masterStr = (healedDetailed.titulacion?.master?.estudios || '').trim();
  const vacanteEsp = (healedDetailed.postulaA?.vacanteEspecifica || '').trim();

  const candEtapas = resolveEtapasForCandidate(healedSummary, healedDetailed);
  const declaredNivelesNorm = norm(
    [
      ...(healedDetailed.postulaA?.nivelesEducativos || []),
      healedSummary.department || '',
    ].join(' | ')
  );
  const degreeTextNorm = norm([tit1, tit2, healedSummary.education, healedSummary.specialty].join(' | '));
  const academicCredentialsNorm = norm(
    [
      tit1,
      tit2,
      masterStr,
      healedSummary.education,
      healedSummary.specialty,
      ...(healedSummary.tags || []),
    ].join(' | ')
  );

  // Idiomas y DECA evaluados previamente para apoyar especialidades de lengua/Religión
  const engCheck = hasValidEnglishCredential(
    healedDetailed.titulacion?.idiomas?.ingles,
    healedSummary.bilingualLevel,
    healedSummary.tags || []
  );

  const catCheck = hasValidCatalanValencianoCredential(
    healedDetailed.titulacion?.idiomas?.catalan,
    healedDetailed.titulacion?.idiomas?.valenciano,
    healedDetailed.titulacion?.idiomas?.certificadoCapacitacion,
    healedSummary.tags || []
  );

  const frCheck = hasValidFrenchCredential(
    healedDetailed.titulacion?.idiomas?.frances,
    healedSummary.tags || []
  );

  const hasDeca =
    Boolean(healedDetailed.titulacion?.master?.deca) ||
    (healedSummary.tags || []).some((t) => /\bdeca\b/i.test(t));

  const isPasVacancy = isPerfilesYPasVacancy(vacancy);
  const roleProfile = classifyCandidateRoleProfile(healedSummary, healedDetailed);
  const passesPasRole = !isPasVacancy || !roleProfile.isPureDocente;

  // --------------------------------------------------------------------------
  // CRITERIO 2: ETAPA (No aplica en Perfiles y PAS)
  // --------------------------------------------------------------------------
  let etapaMatch = true;
  const vacEtapa = (isPasVacancy ? 'PAS' : vacancy.etapa || '') as VacancyEtapa | '';
  if (isPasVacancy) {
    // En Perfiles y PAS no se criba por etapas docentes ni se penaliza por etapa
    etapaMatch = true;
  } else if (vacEtapa === 'AULA_03') {
    etapaMatch =
      /0-3|aula infantil|infantil/.test(declaredNivelesNorm) ||
      Boolean(healedDetailed.titulacion?.especialidades?.infantil) ||
      /infantil|0-3|0-6|puericult|tecnico superior en educacion infantil|\btei\b/.test(
        degreeTextNorm
      );
  } else if (vacEtapa === 'INF') {
    etapaMatch =
      /infantil/.test(declaredNivelesNorm) ||
      Boolean(healedDetailed.titulacion?.especialidades?.infantil) ||
      /infantil|magisterio.*infantil|maestro.*infantil/.test(degreeTextNorm) ||
      (/(ingles|musica|educacion fisica|religion|audicion|pedagogia terapeutica|orientacion|psicopedagog)/.test(
        degreeTextNorm
      ) &&
        /infantil|primaria/.test(declaredNivelesNorm));
  } else if (vacEtapa === 'PRIM') {
    etapaMatch =
      /primaria/.test(declaredNivelesNorm) ||
      Boolean(healedDetailed.titulacion?.especialidades?.primaria) ||
      /primaria|magisterio|maestro|audicion|pedagogia terapeutica|educacion fisica|musica/.test(
        degreeTextNorm
      );
  } else if (vacEtapa === 'SEC' || vacEtapa === 'BACH') {
    const hasDeclaredSecBach = /secundaria|bachillerato|\beso\b|orientacion/.test(
      declaredNivelesNorm
    );
    const hasSecondarySpecificDegree =
      /filolog|matematic|fisic|quimic|biolog|geolog|historia|geograf|filosof|econom|\bade\b|psicolog|cafyd|ccafd|inef|informatic|ingenier|arquitect|bellas artes|traduccion|estudios ingleses|estudios hispanicos|ciencias ambientales|derecho|periodismo|master.*profesorado|master.*secundaria|\bmupes\b|\bmaes\b|\bcap\b/.test(
        academicCredentialsNorm
      );
    const isExplicitMagisterioOnly =
      /\b(magisterio|maestr[oa]|educacion infantil|educacion primaria|puericult)\b/.test(
        degreeTextNorm
      ) &&
      !hasSecondarySpecificDegree &&
      !hasDeclaredSecBach;

    etapaMatch =
      !isExplicitMagisterioOnly &&
      (hasDeclaredSecBach ||
        hasSecondarySpecificDegree ||
        /\blicenciad/.test(degreeTextNorm));
  } else if (vacEtapa === 'CFGM' || vacEtapa === 'FP') {
    const hasDeclaredFp = /\bfp\b|formacion profesional|cfgm|cfgs|ciclo|secundaria|bachillerato/.test(
      declaredNivelesNorm
    );
    const hasFpSpecificDegree =
      /\bfp\b|ciclo|tecnico superior|\btcae\b|sanidad|enfermer|farmac|auxiliar|administrac|informatic|ingenier|econom|\bade\b|biolog|quimic|matematic|hosteleria|integracion social|dependencia|habilitacion docente|master.*profesorado|\bmupes\b|\bcap\b/.test(
        academicCredentialsNorm
      );
    const isMagisterioOnlyForFp =
      /\b(magisterio|maestr[oa]|educacion primaria)\b/.test(degreeTextNorm) &&
      !hasFpSpecificDegree &&
      !/\bfp\b|formacion profesional|cfgm|cfgs|ciclo/.test(declaredNivelesNorm);

    etapaMatch = !isMagisterioOnlyForFp && (hasDeclaredFp || hasFpSpecificDegree);
  }

  const pasAndProfileTextNorm = norm(
    [
      tit1,
      tit2,
      masterStr,
      vacanteEsp,
      healedDetailed.postulaA?.comentarios || '',
      healedSummary.education,
      healedSummary.specialty,
      ...(healedSummary.tags || []),
    ].join(' | ')
  );

  // --------------------------------------------------------------------------
  // CRITERIO 3: ESPECIALIDAD - ASIGNATURA (en PAS evalúa subperfil PAS)
  // --------------------------------------------------------------------------
  const candMateriaKeys = resolveMateriaKeysFromTexts(
    [
      healedSummary.specialty,
      healedSummary.education,
      tit1,
      tit2,
      masterStr,
      etapaMatch ? vacanteEsp : '',
      isPasVacancy ? '' : healedSummary.department,
    ],
    candEtapas
  );

  const specialtyMatch = evaluateSpecialtyMatch(
    vacancy,
    isPasVacancy ? pasAndProfileTextNorm : academicCredentialsNorm,
    norm([degreeTextNorm, vacanteEsp].join(' | ')),
    candMateriaKeys,
    candEtapas,
    {
      hasIngles: engCheck.hasIngles,
      hasCatalan: catCheck.hasCatalan,
      hasFrances: frCheck.hasFrances,
      hasDeca,
    }
  );

  const passesTitulacion = isPasVacancy
    ? passesPasRole && specialtyMatch
    : etapaMatch && specialtyMatch;
  const candidateTitulacion =
    tit1 || healedSummary.education || healedSummary.specialty || 'Sin titulación registrada';
  let titulationLabel = isPasVacancy
    ? roleProfile.hasPasSignal
      ? 'Perfil PAS compatible'
      : passesPasRole
      ? 'Perfil no docente compatible'
      : 'Perfil exclusivamente docente'
    : 'Cumple etapa y especialidad';
  if (!isPasVacancy) {
    if (!etapaMatch && !specialtyMatch) {
      titulationLabel = 'No coincide etapa ni especialidad';
    } else if (!etapaMatch) {
      titulationLabel = `Etapa CV (${candEtapas.join('/')}) distinta a ${vacEtapa}`;
    } else if (!specialtyMatch) {
      titulationLabel = `Especialidad no afín a ${vacancy.nombreAsignatura || vacancy.subcategoriaPas || vacancy.puestoVacante}`;
    }
  }

  // --------------------------------------------------------------------------
  // CRITERIO 4: REQUIERE MÁSTER (No aplica en Perfiles y PAS)
  // --------------------------------------------------------------------------
  const hasMaster =
    (!isNegativeOrEmpty(masterStr) && masterStr.length > 2) ||
    /master.*profesorado|master.*formacion.*profesor|master.*secundaria|master.*educacion secundaria|\bmupes\b|\bmaes\b|\bcap\b|certificado de aptitud pedagogica|habilitacion docente/.test(
      academicCredentialsNorm
    );
  const masterLabel = !isNegativeOrEmpty(masterStr)
    ? masterStr
    : hasMaster
    ? 'Máster/CAP detectado'
    : 'Sin Máster/CAP';

  const passesMaster = isPasVacancy || !vacancy.requiereMasterHabilitacion || hasMaster;

  const passesDeca = true;

  // --------------------------------------------------------------------------
  // CRITERIO 5: IDIOMAS (No aplica en Perfiles y PAS)
  // --------------------------------------------------------------------------
  const passesCatalan = isPasVacancy || !vacancy.requiereCatalan || catCheck.hasCatalan;
  const passesIngles = isPasVacancy || !vacancy.requiereIngles || engCheck.hasIngles;
  const passesFrances = isPasVacancy || !vacancy.requiereFrances || frCheck.hasFrances;
  const passesIdiomas = isPasVacancy || (passesCatalan && passesIngles && passesFrances);

  const languagesCount =
    (catCheck.hasCatalan ? 1 : 0) +
    (engCheck.hasIngles ? 1 : 0) +
    (frCheck.hasFrances ? 1 : 0) +
    (catCheck.hasCapacitacion ? 0.5 : 0);

  const passesRequisitos = isPasVacancy
    ? true
    : passesMaster && passesIdiomas;

  // --------------------------------------------------------------------------
  // EXPERIENCIA MÍNIMA (Complementario)
  // --------------------------------------------------------------------------
  const expObs = healedDetailed.valoracion?.aspectosValorables?.experienciaEducativa?.observaciones || '';
  const expObsNum = expObs.match(/\d+/)?.[0];
  const candidateExperienceYears =
    typeof healedSummary.experienceYears === 'number' && healedSummary.experienceYears > 0
      ? healedSummary.experienceYears
      : expObsNum
      ? parseInt(expObsNum, 10)
      : 0;
  const requiredExperienceYears = Number(vacancy.experienciaMinima) || 0;
  const passesExperiencia = candidateExperienceYears >= requiredExperienceYears;

  // --------------------------------------------------------------------------
  // RESULTADO GLOBAL Y PUNTUACIÓN COMBINADA
  // --------------------------------------------------------------------------
  const failedReasons: string[] = [];
  if (!passesZona) failedReasons.push(`1. Colegio/Zona: ${zoneLabel}`);
  if (isPasVacancy) {
    if (!passesPasRole) {
      failedReasons.push('Perfil docente (vacante de Perfiles y PAS)');
    }
  } else {
    if (!etapaMatch) {
      failedReasons.push(`2. Etapa: CV (${candEtapas.join('/')}) distinta a ${vacEtapa || 'vacante'}`);
    }
    if (!specialtyMatch) {
      failedReasons.push(
        `3. Asignatura: no afín a ${vacancy.nombreAsignatura || vacancy.subcategoriaPas || vacancy.puestoVacante}`
      );
    }
    if (!passesMaster) failedReasons.push('4. Falta Máster / Habilitación docente');
    if (!passesCatalan) failedReasons.push('5. Falta Catalán / Valenciano requerido');
    if (!passesIngles) failedReasons.push('5. Falta Inglés requerido');
    if (!passesFrances) failedReasons.push('5. Falta Francés requerido');
  }
  if (!passesExperiencia) {
    failedReasons.push(`Exp.: ${candidateExperienceYears}a < ${requiredExperienceYears}a req.`);
  }

  const passesCore6Criba = isPasVacancy
    ? passesZona && passesPasRole
    : passesZona && etapaMatch && specialtyMatch && passesMaster && passesIdiomas;
  const passesAllCriba = passesCore6Criba && passesExperiencia;

  const tipoPuesto = isPasVacancy ? 'pas' : 'docente';
  const autoVal = buildValoracionAutomatica(healedDetailed, tipoPuesto);
  const baremoScore = autoVal.puntuacionGlobal;

  let weightedPoints = 0;
  if (isPasVacancy) {
    // Vacantes de Perfiles y PAS: criba centrada exclusivamente en Zona/Colegio + perfil PAS/no docente (SIN Idiomas, Máster, DECA ni Etapas)
    if (zoneStatus === 'exact_school') weightedPoints += 4.8;
    else if (zoneStatus === 'zone_match') weightedPoints += 3.8;
    else if (zoneStatus === 'residence_match' || zoneStatus === 'no_vacancy_school') weightedPoints += 2.8;

    if (roleProfile.hasPasSignal) weightedPoints += 2.7;
    else if (!roleProfile.isPureDocente) weightedPoints += 1.6;

    if (specialtyMatch) weightedPoints += 1.3;

    if (passesExperiencia) {
      weightedPoints += Math.min(0.6, 0.2 + candidateExperienceYears * 0.05);
    }
    weightedPoints += (baremoScore / 10) * 0.6;
  } else {
    // 1. Colegio elegido (zona) -> max 3.2
    if (zoneStatus === 'exact_school') weightedPoints += 3.2;
    else if (zoneStatus === 'zone_match') weightedPoints += 2.5;
    else if (zoneStatus === 'residence_match' || zoneStatus === 'no_vacancy_school') weightedPoints += 1.8;
    else weightedPoints += 0.0;

    // 2. Etapa -> max 2.3
    if (etapaMatch) weightedPoints += 2.3;

    // 3. Especialidad - asignatura -> max 2.2
    if (specialtyMatch) weightedPoints += 2.2;

    // 4. Requiere Máster -> max 1.0
    if (passesMaster) {
      weightedPoints += hasMaster ? 1.0 : 0.75;
    }

    // 5. Idiomas -> max 0.8
    if (passesIdiomas) {
      weightedPoints += 0.45 + Math.min(0.35, languagesCount * 0.1);
    }

    // Desempate Baremo & Experiencia -> max 0.5
    if (passesExperiencia) {
      weightedPoints += Math.min(0.25, 0.1 + candidateExperienceYears * 0.03);
    }
    weightedPoints += (baremoScore / 10) * 0.25;
  }

  const matchScore = parseFloat(Math.min(10, Math.max(0.5, weightedPoints)).toFixed(1));
  const afinidad = Math.min(100, Math.round(matchScore * 10));

  return {
    candidate: healedSummary,
    detailed: healedDetailed,
    passesZona,
    zoneStatus,
    zonePriority,
    zoneLabel,
    vacancyZoneLabel,
    vacancyLocation,
    candidateInterestSchools: rawInterests,
    candidateDeclaredZonas: declaredZonaIds.map((id) => ZONA_DISPLAY_MAP[id] || id),
    candidateDeclaredZonaIds: declaredZonaIds,
    vacancyZonaIds,
    candidateResidence: candResidence,
    residenceProximityTier: residenceProximity.tier,
    residenceDistanceKm: residenceProximity.distanceKm,
    residenceProximityLabel: residenceProximity.label,
    passesTitulacion,
    etapaMatch,
    specialtyMatch,
    titulationLabel,
    candidateTitulacion,
    candidateEtapas: candEtapas,
    passesExperiencia,
    candidateExperienceYears,
    requiredExperienceYears,
    isPasVacancy,
    hasPasProfileSignal: roleProfile.hasPasSignal,
    isPureDocenteCandidate: roleProfile.isPureDocente,
    passesPasRole,
    passesMaster,
    hasMaster,
    masterLabel,
    passesDeca,
    hasDeca,
    passesCatalan,
    hasCatalan: catCheck.hasCatalan,
    catalanLevel: catCheck.level,
    hasCapacitacion: catCheck.hasCapacitacion,
    passesIngles,
    hasIngles: engCheck.hasIngles,
    inglesLevel: engCheck.level,
    passesFrances,
    hasFrances: frCheck.hasFrances,
    francesLevel: frCheck.level,
    passesIdiomas,
    languagesCount,
    passesRequisitos,
    passesCore6Criba,
    passesAllCriba,
    failedReasons,
    baremoScore,
    matchScore,
    afinidad,
  };
}

function passesZonaCriteria(
  evalResult: CandidateVacancyEvaluation,
  options: CribaFilterOptions,
  schools: SchoolRecord[]
): boolean {
  const hasGlobalInterest = evalResult.candidateInterestSchools.some((item) =>
    /todos los centros|toda la red|cualquier centro|toda espana|movilidad nacional|indiferente/.test(
      norm(item)
    )
  );
  if (options.filterSchoolId) {
    if (hasGlobalInterest) return true;
    const targetSchool = schools.find((s) => s.id === options.filterSchoolId);
    if (targetSchool) {
      return evalResult.candidateInterestSchools.some((colText) =>
        matchesTargetSchoolDirectly(colText, targetSchool, targetSchool.codigo, targetSchool.nombre, schools)
      );
    }
    return true;
  }
  if (options.filterZonaId) {
    if (hasGlobalInterest) return true;
    const effectiveZones =
      evalResult.candidateDeclaredZonaIds.length > 0
        ? evalResult.candidateDeclaredZonaIds
        : resolveZonaIdsFromStrings([evalResult.candidateResidence], evalResult.candidateResidence);
    return effectiveZones.includes(options.filterZonaId);
  }
  if (options.enforceZona) {
    if (!evalResult.passesZona) return false;
    if (options.zonaMode === 'exact_school_only' && evalResult.zoneStatus !== 'exact_school') {
      return false;
    }
  }
  return true;
}

export function matchesCribaOptions(
  evalResult: CandidateVacancyEvaluation,
  options: CribaFilterOptions,
  schoolsList?: SchoolRecord[]
): boolean {
  const schools = schoolsList && schoolsList.length > 0 ? schoolsList : getSchoolsSettings();
  const flags = resolveEffectiveCribaFlags(options, evalResult.isPasVacancy);

  if (!passesZonaCriteria(evalResult, options, schools)) return false;

  if (evalResult.isPasVacancy) {
    if (flags.excludeDocentesInPas && !evalResult.passesPasRole) return false;
    if (flags.enforceEspecialidad && !evalResult.specialtyMatch) return false;
    if (flags.enforceExperiencia && !evalResult.passesExperiencia) return false;
    return true;
  }

  if (flags.enforceEtapa && !evalResult.etapaMatch) return false;
  if (flags.enforceEspecialidad && !evalResult.specialtyMatch) return false;
  if (flags.enforceMaster && !evalResult.passesMaster) return false;
  if (flags.enforceDeca && !evalResult.passesDeca) return false;
  if (flags.enforceIdiomas && !evalResult.passesIdiomas) return false;
  if (flags.enforceExperiencia && !evalResult.passesExperiencia) return false;
  return true;
}

/**
 * Calcula los contadores acumulados del embudo secuencial de criba.
 * En vacantes docentes: 1 → 2 → 3 → 4 → 5 (Idiomas).
 * En vacantes de Perfiles y PAS: 1. Zona → Perfil PAS / No docente → (opcional) Perfil PAS concreto.
 */
export function computeCribaFunnelStats(
  evaluations: CandidateVacancyEvaluation[],
  options: CribaFilterOptions,
  schoolsList?: SchoolRecord[]
): CribaFunnelStats {
  const schools = schoolsList && schoolsList.length > 0 ? schoolsList : getSchoolsSettings();
  const isPasVacancy = evaluations.some((e) => e.isPasVacancy);
  const flags = resolveEffectiveCribaFlags(options, isPasVacancy);

  let step1Zona = 0;
  let stepPasRole = 0;
  let step2Etapa = 0;
  let step3Especialidad = 0;
  let step4Master = 0;
  let step5Deca = 0;
  let step6Idiomas = 0;
  let afterExperiencia = 0;

  for (const ev of evaluations) {
    const ok1 = passesZonaCriteria(ev, options, schools);
    if (!ok1) continue;
    step1Zona++;

    if (ev.isPasVacancy) {
      const okPasRole = !flags.excludeDocentesInPas || ev.passesPasRole;
      if (!okPasRole) continue;
      stepPasRole++;
      step2Etapa++;

      const okSpec = !flags.enforceEspecialidad || ev.specialtyMatch;
      if (!okSpec) continue;
      step3Especialidad++;
      step4Master++;
      step5Deca++;
      step6Idiomas++;

      const okExp = !flags.enforceExperiencia || ev.passesExperiencia;
      if (okExp) afterExperiencia++;
      continue;
    }

    const ok2 = !flags.enforceEtapa || ev.etapaMatch;
    if (!ok2) continue;
    step2Etapa++;

    const ok3 = !flags.enforceEspecialidad || ev.specialtyMatch;
    if (!ok3) continue;
    step3Especialidad++;

    const ok4 = !flags.enforceMaster || ev.passesMaster;
    if (!ok4) continue;
    step4Master++;
    step5Deca++;

    const ok6 = !flags.enforceIdiomas || ev.passesIdiomas;
    if (!ok6) continue;
    step6Idiomas++;

    const okExp = !flags.enforceExperiencia || ev.passesExperiencia;
    if (okExp) afterExperiencia++;
  }

  return {
    total: evaluations.length,
    step1Zona,
    stepPasRole,
    step2Etapa,
    step3Especialidad,
    step4Master,
    step5Deca,
    step6Idiomas,
    afterExperiencia,
  };
}
