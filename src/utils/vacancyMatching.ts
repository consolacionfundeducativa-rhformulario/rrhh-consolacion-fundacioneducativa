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
  getDropdownsSettings,
} from './fundacionStorage';
import {
  resolveEtapasForCandidate,
  resolveMateriaKeysFromTexts,
  resolvePerfilMatchesFromTexts,
  resolveZonaIdsFromStrings,
} from '../data/reportsMock';
import { SUBCATEGORIAS_PAS } from '../data/vacanciesMock';
import { buildValoracionAutomatica } from './candidateScoring';
import {
  matchesMultilingualQuery,
  multilingualTokenMatchesText,
  normalizeMultilingualText,
  tokenizeMultilingualQuery,
} from './multilingualMatch';
import { extractBestSnippet } from './candidateKeywordSearch';
import { compareCandidateRegistrationDateDesc } from './candidateDateSort';
import { hasShiftedLanguages, isEnglishMention, isMagisterioMention } from './importedFields';

export type VacancyMatchTarget = Omit<VacancyItem, 'etapa' | 'prioridad'> & {
  etapa: VacancyEtapa | string;
  prioridad?: string;
};

export type ZoneMatchStatus =
  | 'exact_school'
  | 'zone_match'
  /** Declara disponibilidad en toda la red ("todos los centros"): pasa, pero por detrás de quien elige el colegio. */
  | 'network_wide'
  | 'residence_match'
  | 'interest_mismatch'
  | 'residence_mismatch'
  | 'unspecified'
  | 'no_vacancy_school';

export interface CandidateVacancyEvaluation {
  candidate: Candidate;
  detailed: CandidateDetailed;
  // Criterio 1: Colegio elegido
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
  // Criterio 2: Zona de residencia y proximidad geográfica respecto al centro de la vacante
  passesZonaResidencia: boolean;
  residenceZonaIds: string[];
  residenceZoneLabel: string;
  residenceProximityTier: number; // 4 = misma localidad, 3 = <=40 km / misma provincia cercana, 2 = <=120 km / misma provincia, 1 = otra ubicación en mapa, 0 = sin especificar
  residenceDistanceKm: number | null;
  residenceProximityLabel: string;
  // Criterio 3 y 4: Etapa y Titulación / Especialidad (1ª y 2ª titulación)
  passesTitulacion: boolean;
  etapaMatch: boolean;
  specialtyMatch: boolean;
  titulationLabel: string;
  candidateTitulacion: string;
  candidateEtapas: VacancyEtapa[];
  // Criterio 5: Requiere Máster
  passesMaster: boolean;
  hasMaster: boolean;
  masterLabel: string;
  // Información DECA (solo informativa si aplica especialidad Religión)
  passesDeca: boolean;
  hasDeca: boolean;
  // Criterio 6: Idiomas (Catalán/Valenciano + Capacitació, Inglés, Francés)
  passesCatalan: boolean;
  hasCatalan: boolean;
  /**
   * La vacante pide catalán o valenciano y la ficha, importada con los idiomas corridos, no trae
   * ninguno: no se puede comprobar y no descarta. En la lista va detrás de quien sí lo acredita.
   */
  catalanUnverified: boolean;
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
  // Clasificación Perfiles y PAS vs Personal Docente y Vacantes No Docentes (lectura CV/PDF)
  isPasVacancy: boolean;
  isNoDocenteVacancy: boolean;
  hasPasProfileSignal: boolean;
  isPureDocenteCandidate: boolean;
  passesPasRole: boolean;
  cvKeywordTokens: string[];
  matchedCvKeywords: string[];
  matchedCvInPdf: boolean;
  hasCvPdfText: boolean;
  cvKeywordSnippet: string;
  cvKeywordMatchScore: number;
  // Resumen de criba y baremo
  passesCore6Criba: boolean;
  passesAllCriba: boolean;
  /** Ya se le contrató para esta misma vacante y no superó el periodo de prueba (o causó baja). */
  failedPreviousHire: boolean;
  failedReasons: string[];
  baremoScore: number;
  matchScore: number;
  afinidad: number;
}

export type ZonaCribaMode = 'zona_or_school' | 'exact_school_only';

export interface CribaFilterOptions {
  enforceZona: boolean; // 1. Colegio
  enforceZonaResidencia?: boolean; // 2. Zona residencia
  zonaMode?: ZonaCribaMode;
  filterZonaId?: string;
  filterSchoolId?: string;
  enforceEtapa?: boolean; // 3. Etapa
  enforceEspecialidad?: boolean; // 4. Titulación / Especialidad
  enforceCvKeywords?: boolean; // 3 (No docente). Palabras clave en currículum / PDF
  enforceMaster?: boolean; // 5. Máster
  enforceDeca?: boolean; // DECA: solo descarta si la vacante la pide
  enforceIdiomas?: boolean; // 6. Idiomas
  excludeDocentesInPas?: boolean; // En vacantes Perfiles y PAS / No docentes, excluir personal exclusivamente docente
  sortByResidenceProximity?: boolean; // Ordenar resultados por proximidad geográfica de residencia
  // Legacy / agregados compatibles
  enforceTitulacion: boolean;
  enforceExperiencia: boolean;
  enforceRequisitos: boolean;
}

export const DEFAULT_CRIBA_OPTIONS: CribaFilterOptions = {
  enforceZona: true,
  enforceZonaResidencia: true,
  zonaMode: 'zona_or_school',
  filterZonaId: '',
  filterSchoolId: '',
  enforceEtapa: true,
  enforceEspecialidad: true,
  enforceCvKeywords: false,
  enforceMaster: true,
  enforceDeca: true,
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
  step2ZonaResidencia: number;
  stepPasRole: number;
  step2Etapa: number;
  step3Especialidad: number;
  stepCvKeywords: number;
  step4Master: number;
  step5Deca: number;
  step6Idiomas: number;
  afterExperiencia: number;
}

export function resolveEffectiveCribaFlags(
  options: CribaFilterOptions,
  isPasOrNoDocenteVacancy = false
) {
  if (isPasOrNoDocenteVacancy) {
    return {
      enforceZona: options.enforceZona,
      enforceZonaResidencia: options.enforceZonaResidencia ?? false,
      enforceEtapa: false,
      enforceEspecialidad: options.enforceEspecialidad ?? false,
      enforceCvKeywords: options.enforceCvKeywords ?? false,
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
    enforceZonaResidencia: options.enforceZonaResidencia ?? true,
    enforceEtapa,
    enforceEspecialidad,
    enforceCvKeywords: false,
    enforceMaster,
    enforceDeca: options.enforceDeca ?? true,
    enforceIdiomas,
    enforceExperiencia: options.enforceExperiencia,
    excludeDocentesInPas: options.excludeDocentesInPas ?? true,
    sortByResidenceProximity: Boolean(options.sortByResidenceProximity),
  };
}

/**
 * El texto (CV, titulaciones, comentarios) dice que tiene la DECA: «DECA» o «Declaración
 * Eclesiástica de Competencia Académica», sin un «sin» o «no tengo» justo delante.
 */
export function mentionsDeca(text?: string): boolean {
  const t = norm(text);
  if (!t) return false;
  const re = /\bdeca\b|declaracion eclesiastica|declaracio eclesiastica/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(t))) {
    const before = t.slice(Math.max(0, m.index - 20), m.index);
    if (!/\b(sin|no tengo|no dispongo de|no tiene|falta|pendiente de)( la)? $/.test(before)) return true;
  }
  return false;
}

function norm(s?: string): string {
  return normalizeMultilingualText(s);
}

/** Intereses que significan "me vale cualquier centro de la red". */
const GLOBAL_INTEREST_RE = /todos los centros|toda la red|cualquier centro|toda espana|movilidad nacional|indiferente/;
/** Entradas de "colegios de interés" que no dicen nada (se ignoran). */
const IGNORED_INTEREST_RE = /^(otros|sin sede|ninguno|ninguna|no aplica|-|—)$/i;
/** Asignatura o titulación que en realidad dice "no se exige ninguna" (incluye las añadidas a mano en Ajustes). */
const NO_REQUIREMENT_RE = /^(sin especificar|otra \/ no aplica|no aplica|no procede|no requiere|no se requiere|ninguna|ninguno|n\/a|-|—)$/;

const DEGREE_PREFIX_RE =
  /^(?:(?:titulo|grado|graduado|graduada|licenciatura|licenciado|licenciada|llicenciatura|diplomatura|diplomado|diplomada|doble grado|master|universitario|universitaria|oficial)\s+)+(?:(?:en|de|in)\s+)?/;

/** «grado en psicologia» → «psicologia». */
function stripDegreePrefix(normalized: string): string {
  return normalized.replace(DEGREE_PREFIX_RE, '').trim();
}

/** La frase aparece como palabra(s) completa(s): «pedagogia» no vale dentro de «psicopedagogia». */
function hasWholePhrase(haystackNorm: string, phraseNorm: string): boolean {
  if (!haystackNorm || !phraseNorm) return false;
  const escaped = phraseNorm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`).test(haystackNorm);
}

/** Frase de un comentario que declara una titulación, mención o especialidad. */
const CREDENTIAL_COMMENT_RE =
  /\b(mencion|mencio|especialidad|especialitat|habilitad[oa]|habilitacion|graduad[oa]|licenciad[oa]|diplomad[oa]|grado en|titulad[oa]|titulacion|master|postgrado)\b/;

function isNoRequirementValue(normalized: string): boolean {
  return !normalized || NO_REQUIREMENT_RE.test(normalized);
}

export function isPerfilesYPasText(text?: string): boolean {
  const n = norm(text);
  if (n === 'otros' || isNoRequirementValue(n)) return false;

  const activePasOptions = getActiveDropdownOptions('pasSubcategorias', SUBCATEGORIAS_PAS)
    .map((opt) => norm(opt))
    .filter((opt) => opt && opt !== 'otros');

  if (activePasOptions.includes(n)) {
    return true;
  }

  return /\b(porteria|porter[oa]?|conserjeria|consergeria|conserje|conserge|recepcion|recepcio|mantenimiento|manteniment|limpieza|neteja|netejadora?|desinfeccion|desinfeccio|cocina|cuina|comedor|menjador|hosteleria|hostaleria|secretaria academica|administracion y contabilidad|administracio i comptabilitat|guarderia matinal|matinera|escoleta|monitor de comedor|monitores de apoyo|monitors|vetlladora|lleure|servicios generales|serveis generals|personal de administracion y servicios|personal de administracio i serveis|personal pas|bedel|ordenanza|ordenanca)\b/.test(
    n
  );
}

export function isPerfilesYPasVacancy(
  vacancy?: Partial<VacancyMatchTarget> | null
): boolean {
  if (!vacancy) return false;
  if (vacancy.vacancyCategory === 'no_docente') return true;
  if (/^col[^-]+-\d+-ND-/i.test(vacancy.numRegistro || '')) return true;
  if (vacancy.etapa === 'PAS') return true;
  if ((vacancy.subcategoriaPas || '').trim().length > 0) return true;

  if (isPerfilesYPasText(vacancy.nombreAsignatura)) return true;

  const titleNorm = norm(vacancy.puestoVacante);
  if (
    titleNorm &&
    !/\b(profesor|profesora|professor|professora|maestro|maestra|mestre|mestra|docente|docent|tutoria)\b/.test(titleNorm) &&
    isPerfilesYPasText(vacancy.puestoVacante)
  ) {
    return true;
  }

  return false;
}

export function isNonTeachingVacancy(
  vacancy?: Partial<VacancyMatchTarget> | null
): boolean {
  return isPerfilesYPasVacancy(vacancy);
}

export function getVacancyEtapas(
  vacancy?: Partial<VacancyMatchTarget> | null
): VacancyEtapa[] {
  if (!vacancy) return [];
  if (isPerfilesYPasVacancy(vacancy)) return ['PAS'];
  const list = Array.isArray(vacancy.etapas)
    ? vacancy.etapas.filter((e): e is VacancyEtapa => Boolean(e) && e !== 'PAS')
    : [];
  if (list.length > 0) {
    return Array.from(new Set(list));
  }
  if (vacancy.etapa && vacancy.etapa !== 'PAS') {
    return [vacancy.etapa as VacancyEtapa];
  }
  return [];
}

export function getDefaultCribaOptionsForVacancy(
  vacancy?: Partial<VacancyMatchTarget> | null
): CribaFilterOptions {
  const defaultGeoSort = Boolean(vacancy?.ordenProximidadGeografica);
  if (isPerfilesYPasVacancy(vacancy)) {
    const hasKeywords = Boolean((vacancy?.keywordsCv || '').trim());
    return {
      enforceZona: true,
      enforceZonaResidencia: false,
      zonaMode: 'zona_or_school',
      filterZonaId: '',
      filterSchoolId: '',
      enforceEtapa: false,
      enforceEspecialidad: false,
      enforceCvKeywords: hasKeywords,
      enforceMaster: false,
      enforceDeca: false,
      enforceIdiomas: false,
      excludeDocentesInPas: true,
      sortByResidenceProximity: defaultGeoSort,
      enforceTitulacion: false,
      enforceExperiencia: (Number(vacancy?.experienciaMinima) || 0) > 0,
      enforceRequisitos: false,
    };
  }
  return {
    ...DEFAULT_CRIBA_OPTIONS,
    sortByResidenceProximity: defaultGeoSort,
  };
}

function classifyCandidateRoleProfile(
  cand: Candidate,
  detailed: CandidateDetailed
): { hasPasSignal: boolean; isPureDocente: boolean } {
  const nivelesNorm = norm(
    [...(detailed.postulaA?.nivelesEducativos || []), cand.department || ''].join(' | ')
  );

  const explicitTeachingNiveles =
    /0-3|aula infantil|bressol|infantil|parvulari|primaria|secundaria|\beso\b|bachillerato|batxillerat|orientacion|orientacio|\bfp\b|formacion profesional|formacio professional|cfgm|cfgs/.test(
      nivelesNorm
    );

  const pasNivelesRe =
    /\bpas\b|administracion y servicios|administracio i serveis|personal de administracion|servicios generales|serveis generals|porteria|porter[oa]?|conserj|conserg|recepcion|recepcio|mantenimiento|manteniment|limpiez|neteja|netejador|cocin|cuin|comedor|menjador|hosteleria|hostaleria|secretaria|guarderia|escoleta|vetllador|vetlladora|monitores|monitors/;
  // Lo que el candidato marcó en el formulario (etapas y vacante específica) manda sobre sus comentarios libres.
  const pasInStructured = pasNivelesRe.test(nivelesNorm + ' ' + norm(detailed.postulaA?.vacanteEspecifica || ''));
  const pasInComments = pasNivelesRe.test(norm(detailed.postulaA?.comentarios || ''));
  const explicitPasNiveles = pasInStructured || (!explicitTeachingNiveles && pasInComments);

  // Quien marcó solo etapas docentes sigue siendo docente aunque en los comentarios mencione
  // comedor, monitor, secretaría…
  if (explicitTeachingNiveles && !pasInStructured) {
    return { hasPasSignal: false, isPureDocente: true };
  }

  const tit1 = detailed.titulacion?.primeraTitulacion?.estudios || '';
  const tit2 = detailed.titulacion?.segundaTitulacion?.estudios || '';
  const masterStr = detailed.titulacion?.master?.estudios || '';
  const vacanteEsp = detailed.postulaA?.vacanteEspecifica || '';
  const comentarios = detailed.postulaA?.comentarios || '';
  const cvTexto = [detailed.personal?.cvTextoExtraido || '', detailed.postulaA?.cvTextoExtraido || ''].filter(Boolean).join(' | ');

  const vacanteEspClean = norm(vacanteEsp).replace(
    /\b(personal\s+no\s+docente|personal\s+no\s+docent|no\s+docente|no\s+docent|apoyo\s+docente|auxiliar\s+del?\s+profesor(?:ado|at)?|ayudante\s+del?\s+profesor(?:ado|at)?)\b/g,
    ' '
  );
  const comentariosClean = norm(comentarios).replace(
    /\b(personal\s+no\s+docente|personal\s+no\s+docent|no\s+docente|no\s+docent|apoyo\s+docente|auxiliar\s+del?\s+profesor(?:ado|at)?|ayudante\s+del?\s+profesor(?:ado|at)?)\b/g,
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
      cvTexto,
      ...(cand.tags || []),
    ].join(' | ')
  );

  const pasSpecificKeywords =
    /\b(pas|porteria|porter[oa]?|conserje|conserge|conserjeria|consergeria|recepcion|recepcio|recepcionista|telefonista|mantenimiento|manteniment|electricista|fontaner|lampista|instalaciones|installacions|limpieza|limpiador|limpiadora|desinfeccion|desinfeccio|neteja|netejador|netejadora|cocina|cociner[oa]|cuina|cuiner[a]?|pinche|comedor|menjador|hosteleria|hostaleria|secretario|secretaria|secretari|administrativ[oa]|administratiu|auxiliar administrativo|auxiliar administratiu|contabilidad|comptabilitat|contable|comptable|guarderia matinal|escuela matutina|escoleta|matinera|monitor|monitora|monitores|monitors|vetllador|vetlladora|lleure|servicios generales|serveis generals|bedel|ordenanza|ordenanca|prevencion de riesgos|prevencio de riscos|recursos humanos|recursos humans|relaciones laborales|relacions laborals|auxiliar de cocina|auxiliar de cuina|trabajo social|treball social|integracion social|integracio social|educacion social|educacio social|enfermer[oa]?|infermer[a]?|tecnico it|tecnic it|soporte tecnico|suport tecnic)\b/.test(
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
      cvTexto,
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
    /\b(master.*profesorado|master.*professorat|master.*formacion.*profesor|master.*formacio.*professor|master.*secundaria|habilitacion docente|habilitacio docent|docente de\b|docent de\b|profesor[ae]? de\b|professor[a]? de\b|profesora?\s+fp|maestr[oa]\s+de\b|mestr[ea]\s+de\b|tutoria)\b/.test(
      comentariosClean
    );

  const teachingCreds =
    /\b(magisterio|magisteri|maestr[oa]|mestr[ea]|profesor|profesora|professor|professora|docente|docent|pedagogia terapeutica|audicion y lenguaje|audicio i llenguatge|educacion infantil|educacio infantil|educacion primaria|educacio primaria|educacion secundaria|educacio secundaria|master.*profesorado|master.*professorat|master.*formacion.*profesor|master.*formacio.*professor|master.*secundaria|\bmupes\b|\bmaes\b|\bcap\b|\bdeca\b|tutoria|language assistant|auxiliar de conversacion)\b/.test(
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

/** Etiqueta de nivel de idioma («Inglés No», «Valenciano C1»), no de titulación ni de mención. */
const LANGUAGE_LEVEL_TAG_RE = /^(ingl[eé]s|franc[eé]s|catal[aá]n|valenciano)\s/i;

function cleanLanguageLevel(val?: string): string {
  const trimmed = (val || '').trim();
  if (isNegativeOrEmpty(trimmed)) return '';
  return trimmed;
}

/** Quien certifica el inglés: exámenes y entidades que acreditan un nivel. */
const ENGLISH_CERT_RE =
  /cambridge|trinity|aptis|toefl|toeic|ielts|linguaskill|l[ae]nguage ?cert|anglia|oxford|pearson|\bpte\b|british council|escuela oficial|\beoi\b|first certificate|advanced|proficiency|cacles|\bacles\b/;
/** Titulaciones y menciones de inglés. */
const ENGLISH_DEGREE_RE =
  /filologia inglesa|filologia anglesa|estudios ingleses|estudis anglesos|lengua y literatura inglesas|english studies|mencio\w*\W+(en\W+)?(lengua extranjera\W+|llengua estrangera\W+)?(ingles|angles)|lengua extranjera\W+ingles|llengua (estrangera\W+)?anglesa/;

/**
 * Inglés: el nivel que consta en la ficha (Titulación, idiomas); un A1 o A2 no basta. Si no hay
 * nivel, valen otras pruebas que también constan en ella: una etiqueta con nivel, la mención o la
 * titulación de inglés, o quién lo certifica.
 * En las fichas con los idiomas corridos (`hasShiftedLanguages`), el nivel de inglés está en la
 * casilla de francés, y el «Sí» o «No» de inglés (y su etiqueta) no cuenta: parece la respuesta a DECA.
 * El nivel bilingüe del resumen no cuenta: la importación antigua ponía B2, o C1 por tener valenciano,
 * sin que la persona hubiera indicado su inglés.
 */
function hasValidEnglishCredential(input: {
  level?: string;
  levelInFrenchBox: boolean;
  certificacion?: string;
  masterStudies?: string;
  degreesNorm: string;
  tags: string[];
}): { hasIngles: boolean; level: string } {
  const raw = cleanLanguageLevel(input.level);
  if (raw) {
    const shown = input.levelInFrenchBox ? `${raw} (en la casilla de francés)` : raw;
    const u = raw.toUpperCase();
    // Require at least B1/B2/C1/C2/Nativo/Bilingüe/First/Advanced/Proficiency/Sí
    if (/(B1|B2|C1|C2|NATIV|BILING|FIRST|ADVANCED|PROFICIENCY|APTIS|TOEFL|IELTS|CAMBRIDGE|EOI|^S[IÍ]$)/.test(u)) {
      return { hasIngles: true, level: shown };
    }
    if (/(A1|A2)/.test(u)) {
      return { hasIngles: false, level: `${shown} (insuficiente)` };
    }
    return { hasIngles: true, level: shown };
  }

  const tagsNorm = norm(input.tags.join(' | '));
  const tagLevelRe = input.levelInFrenchBox
    ? /(ingles|english)\s*(b1|b2|c1|c2|nativ|biling)/
    : /(ingles|english)\s*(b1|b2|c1|c2|nativ|biling|si\b)/;
  if (tagLevelRe.test(tagsNorm)) {
    return { hasIngles: true, level: 'Acreditado' };
  }
  if (input.tags.some((t) => /^esp\b/i.test(t.trim()) && isEnglishMention(t)) || isEnglishMention(input.masterStudies)) {
    return { hasIngles: true, level: 'Mención de Inglés' };
  }
  if (ENGLISH_DEGREE_RE.test(input.degreesNorm)) {
    return { hasIngles: true, level: 'Titulación de inglés' };
  }
  const cert = norm(input.certificacion);
  if (ENGLISH_CERT_RE.test(cert) && !(/valencia|catala|frances|aleman|italia/.test(cert) && !/ingles|english/.test(cert))) {
    if (/\b(a1|a2)\b/.test(cert)) return { hasIngles: false, level: 'Certificado A1 o A2 (insuficiente)' };
    return { hasIngles: true, level: 'Certificado, sin nivel' };
  }

  return { hasIngles: false, level: '' };
}

function hasValidCatalanValencianoCredential(
  catalanRawInput?: string,
  valencianoRawInput?: string,
  certificadoCapacitacion?: boolean,
  tags: string[] = [],
  languagesShifted = false
): { hasCatalan: boolean; level: string; hasCapacitacion: boolean; unverified: boolean } {
  const catRaw = cleanLanguageLevel(catalanRawInput);
  const valRaw = cleanLanguageLevel(valencianoRawInput);
  const hasCapacitacion =
    Boolean(certificadoCapacitacion) ||
    tags.some((t) => /capacitaci[oó]|cap_val/i.test(t));
  const hasTag = tags.some((t) => /catal[aá]n?|valencian[oa]?|mitj[aà]|sufici[eè]ncia/i.test(t));

  const isInsufficient = (v: string) => /^(A1|A2|ELEMENTAL)$/i.test(norm(v));
  const validCat = catRaw && !isInsufficient(catRaw) ? catRaw : '';
  const validVal = valRaw && !isInsufficient(valRaw) ? valRaw : '';

  const parts: string[] = [];
  if (validCat) parts.push(`Cat. ${validCat}`);
  if (validVal) parts.push(`Val. ${validVal}`);
  if (hasCapacitacion) parts.push('Capacitació');

  const hasCatalan = Boolean(validCat || validVal || hasCapacitacion || hasTag);
  const level = parts.length > 0 ? parts.join(', ') : hasTag ? 'Acreditado' : '';
  // Con los idiomas corridos, el valenciano muchas veces no llegó a importarse: sin ningún dato de
  // catalán o valenciano no se puede comprobar, y no descarta (como la residencia).
  const unverified = languagesShifted && !hasCatalan;

  return { hasCatalan, level: unverified ? 'sin comprobar' : level, hasCapacitacion, unverified };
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
    case 'network_wide':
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
      label: distanceKm && distanceKm > 0 ? `~${distanceKm} km, muy cerca` : 'Misma localidad',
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

  // Flujo específico para vacantes No Docentes / Perfiles y PAS (sin Etapa, Máster ni Idiomas)
  if (a.isPasVacancy || b.isPasVacancy) {
    // 1. Colegio elegido / Zona
    if (a.passesZona !== b.passesZona) {
      return a.passesZona ? -1 : 1;
    }
    // 2. Excluir / relegar personal exclusivamente docente frente a perfiles no docentes
    if (a.passesPasRole !== b.passesPasRole) {
      return a.passesPasRole ? -1 : 1;
    }
    // 3. Coincidencias de palabras clave en Currículum / PDF
    if (a.cvKeywordTokens.length > 0 || b.cvKeywordTokens.length > 0) {
      if (a.matchedCvInPdf !== b.matchedCvInPdf) {
        return a.matchedCvInPdf ? -1 : 1;
      }
      if (b.matchedCvKeywords.length !== a.matchedCvKeywords.length) {
        return b.matchedCvKeywords.length - a.matchedCvKeywords.length;
      }
      if (b.cvKeywordMatchScore !== a.cvKeywordMatchScore) {
        return b.cvKeywordMatchScore - a.cvKeywordMatchScore;
      }
    }
    // 4. Candidatos con señal explícita PAS/no docente antes que perfiles neutros
    if (a.hasPasProfileSignal !== b.hasPasProfileSignal) {
      return a.hasPasProfileSignal ? -1 : 1;
    }
    // 5. Especificidad del colegio/zona (colegio exacto > zona > residencia)
    if (b.zonePriority !== a.zonePriority) {
      return b.zonePriority - a.zonePriority;
    }
    // 6. Afinidad con el perfil concreto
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
    if (b.candidateExperienceYears !== a.candidateExperienceYears) {
      return b.candidateExperienceYears - a.candidateExperienceYears;
    }
    return compareCandidateRegistrationDateDesc(a.candidate, b.candidate);
  }

  // 1. Colegio
  if (a.passesZona !== b.passesZona) {
    return a.passesZona ? -1 : 1;
  }
  // 2. Zona residencia
  if (a.passesZonaResidencia !== b.passesZonaResidencia) {
    return a.passesZonaResidencia ? -1 : 1;
  }
  // 3. Etapa
  if (a.etapaMatch !== b.etapaMatch) {
    return a.etapaMatch ? -1 : 1;
  }
  // 4. Titulación / Especialidad
  if (a.specialtyMatch !== b.specialtyMatch) {
    return a.specialtyMatch ? -1 : 1;
  }
  // 5. Máster
  if (a.passesMaster !== b.passesMaster) {
    return a.passesMaster ? -1 : 1;
  }
  // 6. Idiomas
  if (a.passesIdiomas !== b.passesIdiomas) {
    return a.passesIdiomas ? -1 : 1;
  }

  // Especificidad de Colegio y cercanía de residencia
  if (b.zonePriority !== a.zonePriority) {
    return b.zonePriority - a.zonePriority;
  }
  // Catalán o valenciano acreditado antes que sin comprobar
  if (a.catalanUnverified !== b.catalanUnverified) {
    return a.catalanUnverified ? 1 : -1;
  }
  if (b.residenceProximityTier !== a.residenceProximityTier) {
    return b.residenceProximityTier - a.residenceProximityTier;
  }

  // Experiencia mínima solicitada si aplica
  if (a.passesExperiencia !== b.passesExperiencia) {
    return a.passesExperiencia ? -1 : 1;
  }

  // Méritos positivos siguiendo el mismo orden (5. Máster -> 6. Idiomas)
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
  if (b.candidateExperienceYears !== a.candidateExperienceYears) {
    return b.candidateExperienceYears - a.candidateExperienceYears;
  }
  return compareCandidateRegistrationDateDesc(a.candidate, b.candidate);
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
/**
 * Colegios ya resueltos a partir de cada texto de interés, por lista de centros. Los textos se
 * repiten entre cientos de candidatos ("Colegio Ntra. Sra. Consolación-Burriana"): cada uno se
 * resuelve una vez. El resultado se comparte, por eso es de solo lectura.
 */
const interestSchoolsCache = new WeakMap<SchoolRecord[], Map<string, readonly SchoolRecord[]>>();
const INTEREST_SCHOOLS_CACHE_LIMIT = 5000;
const NO_SCHOOLS: readonly SchoolRecord[] = Object.freeze([]);

export function resolveSchoolsFromInterestText(
  interestText: string,
  schoolsList?: SchoolRecord[]
): readonly SchoolRecord[] {
  const schools = schoolsList && schoolsList.length > 0 ? schoolsList : getSchoolsSettings();
  const raw = (interestText || '').trim();
  if (!raw || schools.length === 0) return NO_SCHOOLS;
  let memo = interestSchoolsCache.get(schools);
  if (!memo) {
    memo = new Map();
    interestSchoolsCache.set(schools, memo);
  }
  const hit = memo.get(raw);
  if (hit) return hit;
  const resolved = resolveSchoolsFromInterestTextUncached(raw, schools);
  if (memo.size >= INTEREST_SCHOOLS_CACHE_LIMIT) memo.clear();
  memo.set(raw, resolved);
  return resolved;
}

function resolveSchoolsFromInterestTextUncached(raw: string, schools: SchoolRecord[]): readonly SchoolRecord[] {

  const parts = raw.split(/[;\n]/).map((p) => p.trim()).filter(Boolean);
  const resolved: SchoolRecord[] = [];
  const seenIds = new Set<string>();

  for (const part of parts) {
    const t = norm(part);
    if (!t || isZoneOnlyDeclaration(t)) continue;
    if (GLOBAL_INTEREST_RE.test(t)) continue;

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

/** Palabras genéricas que no sirven para comparar una titulación con la asignatura de la vacante. */
const SPECIALTY_STOP_WORDS = new Set([
  'para', 'otra', 'aplica', 'general', 'profesor', 'profesora', 'professor', 'professora',
  'maestro', 'maestra', 'mestre', 'mestra', 'docente', 'docent', 'puesto', 'lloc', 'educacion',
  'educacio', 'etapa', 'curso', 'curs', 'escolar', 'sustitucion', 'substitucio', 'baja', 'baixa',
  'vacante', 'vacant', 'grado', 'grau', 'licenciatura', 'licenciado', 'licenciada', 'llicenciat',
  'llicenciada', 'diplomatura', 'diplomado', 'diplomada', 'diplomat', 'titulo', 'titol',
  'titulacion', 'titulacio', 'estudios', 'estudis', 'universitario', 'universitaria',
  'universitari', 'mencion', 'mencio', 'especialidad', 'especialitat', 'tecnico', 'tecnic',
  'superior', 'ciclo', 'cicle', 'master',
]);

function matchesSingleSpecialtyTarget(
  targetRaw: string,
  ctx: VacancyMatchContext,
  allEduTextNorm: string,
  degreeTextNorm: string,
  getCandMateriaKeys: () => string[],
  candEtapas: VacancyEtapa[],
  langFlags: LanguageFlags
): boolean {
  const { isPasVacancy, effectiveEtapas, hasInfOrPrimVacancy } = ctx;
  const subjNorm = norm(targetRaw);
  if (isNoRequirementValue(subjNorm)) return true;

  // 1. Specific domain rules for canonical school subjects (solo cuando NO es Perfiles y PAS)
  if (!isPasVacancy) {
    if (/matematic/.test(subjNorm)) {
      return /matematic|estadistic|fisic|ingenier|enginyer|arquitect|\bstem\b|actuar|econom/.test(allEduTextNorm);
    }
    if (/fisica y quimica|fisica i quimica|fisic|quimic/.test(subjNorm)) {
      return /fisic|quimic|ingenier|enginyer|bioquim|farmac|materiales|materials|ciencias|ciencies/.test(allEduTextNorm);
    }
    if (/biologia|geologia|ciencias naturales|ciencies naturals|naturales|naturals|anatomia/.test(subjNorm)) {
      return /biolog|geolog|ambient|bioquim|sanidad|sanitat|enfermer|infermer|farmac|veterin|nutricion|nutricio|naturales|naturals|ciencias|ciencies/.test(
        allEduTextNorm
      );
    }
    if (/tecnologia|digitalizacion|digitalitzacio|robotica|\bia\b|inteligencia artificial|programacion|programacio/.test(subjNorm)) {
      return /tecnolog|ingenier|enginyer|informatic|industrial|telecom|arquitect|robotic|electron|programacion|programacio/.test(
        allEduTextNorm
      );
    }
    if (/informatica|computacion|computacio|sistemas|sistemes|redes|xarxes/.test(subjNorm)) {
      return /informatic|computac|software|sistemas|sistemes|telecom|ingenier|enginyer|datos|dades|\btic\b/.test(allEduTextNorm);
    }
    if (/lengua castellana|llengua castellana|literatura|filologia hisp/.test(subjNorm)) {
      return /filologia hisp|hispanica|lengua|llengua|literatura|humanidades|humanitats|periodismo|periodisme|comunicacion|comunicacio|espanol|espanyol|castellano|castella/.test(
        allEduTextNorm
      );
    }
    if (/lengua catalana|llengua catalana|llengua valenciana|valenciano|valencia|catalan|catala|filologia catalana/.test(subjNorm)) {
      return (
        /catalan|catala|valenciano|valencia|filologia catalana|capacitacio|suficiencia|mitja|jqcv|cieacova/.test(allEduTextNorm) ||
        langFlags.hasCatalan
      );
    }
    if (/latin|llati|griego|grec|cultura clasica|cultura classica|filologia clas/.test(subjNorm)) {
      return /latin|llati|griego|grec|clasic|classic|filologia clasica|filologia classica|humanidades|humanitats/.test(allEduTextNorm);
    }
    if (/geografia e historia|geografia i historia|historia|ciencias sociales|ciencies socials/.test(subjNorm)) {
      return /historia|geografia|humanidades|humanitats|arte|art\b|sociolog|politica|arqueolog|clasic|classic/.test(allEduTextNorm);
    }
    if (/filosofia|valores eticos|valors etics|ciudadania|ciutadania/.test(subjNorm)) {
      return /filosof|humanidades|humanitats|etica|teolog|politica|sociolog/.test(allEduTextNorm);
    }
    if (/economia|empresa|fol|iniciativa emprendedora|emprenedoria|\bade\b|administracion y direccion/.test(subjNorm)) {
      return /econom|\bade\b|administracion y direccion|administracio i direccio|finanz|financ|empresarial|comercio|comerc|contab|comptab|derecho|dret|relaciones laborales|relacions laborals/.test(
        allEduTextNorm
      );
    }
    if (/ingles|angles|english|filologia inglesa|estudios ingleses/.test(subjNorm)) {
      return (
        /ingles|angles|english|filologia inglesa|filologia anglesa|estudios ingleses|estudis anglesos|traduccion|traduccio|mencion ingles|mencio angles|lenguas modernas|llengues modernes|bilingu/.test(
          allEduTextNorm
        ) ||
        (langFlags.hasIngles && hasInfOrPrimVacancy)
      );
    }
    if (/frances|filologia francesa/.test(subjNorm)) {
      return (
        /frances|francais|filologia francesa|estudis francesos|traduccion|traduccio|lenguas modernas|llengues modernes|mencion frances|mencio frances/.test(
          allEduTextNorm
        ) ||
        (langFlags.hasFrances && hasInfOrPrimVacancy)
      );
    }
    if (/educacion fisica|educacio fisica|cafyd|ccafd|cafd|inef/.test(subjNorm)) {
      return /educacion fisica|educacio fisica|cafyd|ccafd|cafd|inef|actividad fisica|activitat fisica|deporte|esport|mencion.*fisica|mencio.*fisica/.test(
        allEduTextNorm
      );
    }
    if (/musica|conservatori/.test(subjNorm)) {
      return /music|conservatorio|conservatori|magisterio.*music|magisteri.*music/.test(allEduTextNorm);
    }
    if (/dibujo|dibuix|artes plasticas|arts plastiques|plastica|visual|bellas artes|belles arts/.test(subjNorm)) {
      return /bellas artes|belles arts|dibujo|dibuix|diseno|disseny|arquitect|audiovisual|plastica|artes|arts/.test(allEduTextNorm);
    }
    if (/religion|religio|teologia|ciencias religiosas/.test(subjNorm)) {
      return (
        langFlags.hasDeca ||
        /religion|religio|teologia|ciencias religiosas|ciencies religioses|\bdeca\b/.test(allEduTextNorm)
      );
    }
    if (/pedagogia terapeutica|\bpt\b|audicion y lenguaje|audicio i llenguatge|\bal\b|educacion especial|educacio especial/.test(subjNorm)) {
      return /pedagogia terapeutica|\bpt\b|audicion y lenguaje|audicio i llenguatge|\bal\b|logoped|educacion especial|educacio especial|psicopedagog|pedagog/.test(
        allEduTextNorm
      );
    }
    if (/orientacion|orientacio|psicopedagog|psicolog/.test(subjNorm)) {
      return /orientacion|orientacio|psicolog|psicopedagog|pedagog/.test(allEduTextNorm);
    }
    if (/tutoria|generalista|educacion infantil|educacio infantil|educacion primaria|educacio primaria/.test(subjNorm)) {
      return /infantil|parvulari|primaria|magisterio|magisteri|maestr|mestr|pedagog/.test(allEduTextNorm);
    }

    // FP / Ciclos formativos
    if (/cuidados auxiliares|cures auxiliars|tcae|enfermeria|infermeria|farmacia|parafarmacia|sanitaria|sanitari/.test(subjNorm)) {
      return /enfermer|infermer|farmac|medicina|biolog|sanidad|sanitat|sanitari|tcae|auxiliar|nutricion|nutricio|fisioterap/.test(
        allEduTextNorm
      );
    }
    if (/dependencia|sociocultural|integracion social|integracio social|atencion a personas|atencio a persones/.test(subjNorm)) {
      return /trabajo social|treball social|educacion social|educacio social|integracion social|integracio social|psicolog|pedagog|enfermer|infermer|dependencia/.test(
        allEduTextNorm
      );
    }
    if (/gestion administrativa|gestio administrativa|administracion y finanzas|administracio i finances/.test(subjNorm)) {
      return /econom|\bade\b|administrac|finanz|financ|contab|comptab|gestion|gestio|derecho|dret|empresarial/.test(allEduTextNorm);
    }
  }

  // PAS subcategories y Perfiles y PAS (evaluado sin la etiqueta genérica del departamento PAS)
  if (/secretaria|administracion|administracio|contabilidad|comptabilitat/.test(subjNorm)) {
    return /administrativ[oa]|administratiu|auxiliar administrativo|auxiliar administratiu|administracion\b|administracio\b|administracion escolar|secretar|contab|comptab|finanz|financ|\bade\b|empresarial|gestion|gestio|oficina|econom|recursos humanos|recursos humans|relaciones laborales|relacions laborals/.test(
      allEduTextNorm
    );
  }
  if (/recepcion|recepcio|porteria|porter[oa]?|conserjeria|consergeria|conserje|conserge|informacion|informacio/.test(subjNorm)) {
    return /porteria|porter[oa]?|recepc|conserj|conserg|atencion al publico|atencio al public|telefon|ordenanza|ordenanca|bedel|control de acceso|control d acces|servicios generales|serveis generals/.test(
      allEduTextNorm
    );
  }
  if (/mantenimiento|manteniment|instalaciones|installacions/.test(subjNorm)) {
    return /mantenim|oficial|electric|fontan|lampist|carpinter|fuster|pintor|climatiz|jardin|instalaciones|installacions|obras|obres|servicios generales|serveis generals|prevencion de riesgos|prevencio de riscos/.test(
      allEduTextNorm
    );
  }
  if (/limpieza|neteja|desinfeccion|desinfeccio/.test(subjNorm)) {
    return /limp|desinfecc|neteja|netejador|netejadora|servicios generales|serveis generals|camarera de pisos/.test(allEduTextNorm);
  }
  if (/cocina|cuina|comedor|menjador|hosteleria|hostaleria/.test(subjNorm)) {
    return /cocin|cuin|pinche|comedor|menjador|hosteler|hostaler|restaurac|catering|manipulador de alimentos|manipulador d aliments|alimentacion|alimentacio/.test(
      allEduTextNorm
    );
  }
  if (/apoyo educativo|suport educatiu|servicios auxiliares|serveis auxiliars|monitores|monitors|guarderia|matinal|matinera|vetllador|lleure/.test(subjNorm)) {
    return /apoyo|suport|auxiliar|guarderia|escoleta|matinal|escuela matutina|matinera|monitor|vetlladora|lleure|comedor|menjador|patio|pati|ludoteca|tiempo libre|servicios generales|serveis generals|integracion social|integracio social|educacion social|educacio social/.test(
      allEduTextNorm
    );
  }
  if (/tecnico it|tecnic it|sistemas|sistemes/.test(subjNorm)) {
    return /informatic|sistemas|sistemes|tecnic|redes|xarxes|soporte|suport|teleco|programacion|programacio/.test(allEduTextNorm);
  }
  if (/educador social|educadora social|integrador social|integradora social|trabajo social|treball social/.test(subjNorm)) {
    return /educacion social|educacio social|educador social|trabajo social|treball social|integracion social|integracio social|servicios a la comunidad|serveis a la comunitat/.test(
      allEduTextNorm
    );
  }
  if (/enfermer|infermer|sanidad|sanitat|sanitario|sanitaria|primeros auxilios|primers auxilis/.test(subjNorm)) {
    return /enfermer|infermer|\btcae\b|auxiliar de enfermeria|auxiliar d infermeria|primeros auxilios|primers auxilis|sanitari/.test(allEduTextNorm);
  }

  // 2. Fallback: direct text / multilingual keyword or canonical materia cluster overlap
  if (
    matchesMultilingualQuery(allEduTextNorm, subjNorm, true) ||
    matchesMultilingualQuery(degreeTextNorm, subjNorm, true)
  ) {
    return true;
  }

  const tokens = subjNorm
    .split(/[\s,()/-]+/)
    .filter((w) => w.length > 3 && !SPECIALTY_STOP_WORDS.has(w));

  if (
    tokens.some(
      (w) =>
        matchesMultilingualQuery(allEduTextNorm, w, true) ||
        matchesMultilingualQuery(degreeTextNorm, w, true)
    )
  ) {
    return true;
  }

  const vacMateriaKeys = getTargetMateriaKeys(ctx, targetRaw);
  if (vacMateriaKeys.length === 0) return false;
  const candMateriaKeys = getCandMateriaKeys();
  return (
    vacMateriaKeys.some((k) => candMateriaKeys.includes(k)) &&
    (effectiveEtapas.length === 0 || effectiveEtapas.some((et) => candEtapas.includes(et)))
  );
}

function evaluateSpecialtyMatch(
  ctx: VacancyMatchContext,
  allEduTextNorm: string,
  degreeTextNorm: string,
  getCandMateriaKeys: () => string[],
  candEtapas: VacancyEtapa[],
  langFlags: LanguageFlags
): boolean {
  if (ctx.specialtyTargets.length === 0) return true;
  return ctx.specialtyTargets.some((target) =>
    matchesSingleSpecialtyTarget(
      target,
      ctx,
      allEduTextNorm,
      degreeTextNorm,
      getCandMateriaKeys,
      candEtapas,
      langFlags
    )
  );
}

// ============================================================================
// MOTOR DE EVALUACIÓN · perfil del candidato + contexto de la vacante
// ----------------------------------------------------------------------------
// Evaluar a un candidato para una vacante combina dos partes independientes:
//  · el PERFIL del candidato (ficha reparada, textos normalizados, etapas, idiomas, centros de
//    interés…), que se calcula una sola vez por ficha y sirve para todas las vacantes;
//  · el CONTEXTO de la vacante (centro, zona, etapas, tipo docente/PAS, palabras clave…), que se
//    calcula una sola vez por vacante y sirve para todos los candidatos.
// Evaluar un par solo compara ambas partes; lo costoso (titulación, proximidad, coincidencia con
// el centro, baremo) queda memorizado en el perfil.
// Las cachés se invalidan solas: dependen de la identidad de los objetos (ficha, resumen,
// vacante, lista de colegios y desplegables), que cambia cada vez que se guardan.
// ============================================================================

type LanguageFlags = {
  hasIngles: boolean;
  hasCatalan: boolean;
  hasFrances: boolean;
  hasDeca: boolean;
};

type ResidenceProximity = { tier: number; distanceKm: number | null; label: string };

type DropdownsVersion = ReturnType<typeof getDropdownsSettings>;


const NO_DOCENTE_STOP_WORDS = new Set([
  'de', 'del', 'la', 'el', 'los', 'las', 'en', 'y', 'o', 'para', 'con', 'por', 'un', 'una',
  'no', 'docente', 'docent', 'personal', 'puesto', 'vacante', 'colegio', 'consolacion', 'centro',
]);

interface VacancyMatchContext {
  vacancy: VacancyMatchTarget;
  schools: SchoolRecord[];
  dropdowns: DropdownsVersion;
  targetSchool: SchoolRecord | undefined;
  targetCityNorm: string;
  targetProvinceNorm: string;
  vacancyZonaIds: string[];
  vacancyLocation: string;
  vacancyZoneLabel: string;
  noTargetSchoolSelected: boolean;
  /** Identifica el centro de la vacante para memorizar la coincidencia exacta con el centro. */
  schoolKey: string;
  /** Identifica la ubicación del centro para memorizar la proximidad de residencia. */
  locationKey: string;
  isPasVacancy: boolean;
  isNoDocenteVacancy: boolean;
  effectiveEtapas: VacancyEtapa[];
  vacEtapaLabel: string;
  hasInfOrPrimVacancy: boolean;
  /** Asignatura y titulaciones (o subperfil PAS) con las que se compara la titulación del candidato. */
  specialtyTargets: string[];
  /**
   * Titulaciones exigidas en la vacante (primera y segunda titulación), ya normalizadas y sin
   * «grado en», «licenciatura en»… Si hay alguna, el candidato debe tener una de ellas como
   * titulación (no basta con que aparezca en el CV o en la vacante que pidió).
   */
  requiredDegrees: string[];
  specialtyKey: string;
  targetMateriaKeys: Map<string, string[]>;
  vacTitulacionDesc: string;
  cvKeywordTokens: string[];
  hasExplicitKeywords: boolean;
  requiredExperienceYears: number;
}

interface CandidateInterestForSchools {
  schools: SchoolRecord[];
  matchedSchoolIds: Set<string>;
  declaredZonaIds: string[];
  declaredZonaLabels: string[];
  directSchoolMatches: Map<string, boolean>;
}

interface CandidateMatchProfile {
  source: Candidate;
  dropdowns: DropdownsVersion;
  summary: Candidate;
  detailed: CandidateDetailed;
  rawInterests: string[];
  hasGlobalInterest: boolean;
  allInterestsZoneOnly: boolean;
  interest: CandidateInterestForSchools | null;
  candCity: string;
  candProvince: string;
  candCityNorm: string;
  candProvinceNorm: string;
  candResidence: string;
  residenceZonaIds: string[];
  tit1: string;
  tit2: string;
  masterStr: string;
  vacanteEsp: string;
  /** Textos normalizados con los que comparan los criterios (los originales no se guardan: ver `buildCandidateRawTexts`). */
  cvPdfNorm: string;
  hasCvPdfText: boolean;
  candEtapas: VacancyEtapa[];
  declaredNivelesNorm: string;
  degreeTextNorm: string;
  academicCredentialsNorm: string;
  /** Solo las titulaciones de la ficha (primera, segunda y estudios), para las titulaciones exigidas. */
  degreeTitlesNorm: string;
  degreeAndVacanteNorm: string;
  pasAndProfileTextNorm: string;
  engCheck: { hasIngles: boolean; level: string };
  catCheck: { hasCatalan: boolean; level: string; hasCapacitacion: boolean; unverified: boolean };
  frCheck: { hasFrances: boolean; level: string; unverified: boolean };
  hasDeca: boolean;
  langFlags: LanguageFlags;
  languagesCount: number;
  roleProfile: { hasPasSignal: boolean; isPureDocente: boolean };
  hasMaster: boolean;
  masterLabel: string;
  candidateTitulacion: string;
  candidateExperienceYears: number;
  etapaMatches: Map<VacancyEtapa, boolean>;
  materiaKeys: Map<string, string[]>;
  specialtyMatches: Map<string, boolean>;
  proximity: Map<string, ResidenceProximity>;
  keywordMatches: Map<string, { inPdf: boolean; inProfile: boolean }>;
  keywordSnippets: Map<string, string>;
  baremo: Map<string, number>;
}

// ----------------------------------------------------------------------------
// Contexto de la vacante
// ----------------------------------------------------------------------------

function buildVacancyMatchContext(
  vacancy: VacancyMatchTarget,
  schools: SchoolRecord[],
  dropdowns: DropdownsVersion
): VacancyMatchContext {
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

  const isPasVacancy = isPerfilesYPasVacancy(vacancy);
  const isNoDocenteVacancy =
    vacancy.vacancyCategory === 'no_docente' ||
    /^col[^-]+-\d+-ND-/i.test(vacancy.numRegistro || '') ||
    isPasVacancy;
  const effectiveEtapas = getVacancyEtapas(vacancy);

  let specialtyTargets: string[];
  if (isPasVacancy) {
    specialtyTargets = [vacancy.subcategoriaPas || vacancy.nombreAsignatura || vacancy.puestoVacante || ''];
  } else {
    const rawTargets = [vacancy.nombreAsignatura, vacancy.primeraTitulacion, vacancy.segundaTitulacion]
      .map((t) => (t || '').trim())
      .filter((t) => {
        const n = norm(t);
        return !isNoRequirementValue(n);
      });
    specialtyTargets =
      rawTargets.length > 0
        ? rawTargets
        : vacancy.puestoVacante?.trim()
        ? [vacancy.puestoVacante.trim()]
        : [];
  }

  const requiredDegrees = isPasVacancy
    ? []
    : [vacancy.primeraTitulacion, vacancy.segundaTitulacion]
        .map((t) => norm(t))
        .filter((n) => n && !isNoRequirementValue(n))
        .map((n) => stripDegreePrefix(n))
        .filter(Boolean);

  // Palabras clave del currículum (vacantes no docentes)
  const rawKeywordsSource = (vacancy.keywordsCv || '').trim()
    ? vacancy.keywordsCv || ''
    : isNoDocenteVacancy
    ? [vacancy.subcategoriaPas || '', vacancy.puestoVacante || ''].filter(Boolean).join(' ')
    : '';
  const cvKeywordTokens = isNoDocenteVacancy
    ? tokenizeMultilingualQuery(rawKeywordsSource.replace(/[,;|/]+/g, ' ')).filter(
        (t) => t.length >= 2 && !NO_DOCENTE_STOP_WORDS.has(t)
      )
    : [];

  return {
    vacancy,
    schools,
    dropdowns,
    targetSchool,
    targetCityNorm: norm(targetSchool?.ciudad),
    targetProvinceNorm: norm(targetSchool?.provincia),
    vacancyZonaIds,
    vacancyLocation,
    vacancyZoneLabel,
    noTargetSchoolSelected: !targetSchool && !vacancy.codigoColegio && !vacancy.nombreColegio,
    schoolKey: [targetSchool?.id ?? '', vacancy.codigoColegio ?? '', vacancy.nombreColegio ?? ''].join('\u0001'),
    locationKey: [targetSchool?.ciudad ?? '', targetSchool?.provincia ?? '', vacancyLocation].join('\u0001'),
    isPasVacancy,
    isNoDocenteVacancy,
    effectiveEtapas,
    vacEtapaLabel: isPasVacancy ? 'PAS' : effectiveEtapas.join(' / '),
    hasInfOrPrimVacancy: effectiveEtapas.some((e) => e === 'INF' || e === 'PRIM' || e === 'AULA_03'),
    specialtyTargets,
    requiredDegrees,
    specialtyKey: JSON.stringify([isPasVacancy, effectiveEtapas, specialtyTargets, requiredDegrees]),
    targetMateriaKeys: new Map(),
    vacTitulacionDesc: [vacancy.nombreAsignatura, vacancy.primeraTitulacion, vacancy.segundaTitulacion]
      .map((x) => (x || '').trim())
      .filter(Boolean)
      .join(' / '),
    cvKeywordTokens,
    hasExplicitKeywords: Boolean(vacancy.keywordsCv?.trim()),
    requiredExperienceYears: Number(vacancy.experienciaMinima) || 0,
  };
}

const vacancyContextCache = new WeakMap<object, VacancyMatchContext>();

function getVacancyMatchContext(vacancy: VacancyMatchTarget, schools: SchoolRecord[]): VacancyMatchContext {
  const dropdowns = getDropdownsSettings();
  const cached = vacancyContextCache.get(vacancy);
  if (cached && cached.schools === schools && cached.dropdowns === dropdowns) return cached;
  const context = buildVacancyMatchContext(vacancy, schools, dropdowns);
  vacancyContextCache.set(vacancy, context);
  return context;
}

function getTargetMateriaKeys(ctx: VacancyMatchContext, target: string): string[] {
  let keys = ctx.targetMateriaKeys.get(target);
  if (!keys) {
    keys = resolveMateriaKeysFromTexts([target], ctx.effectiveEtapas);
    ctx.targetMateriaKeys.set(target, keys);
  }
  return keys;
}

// ----------------------------------------------------------------------------
// Perfil del candidato
// ----------------------------------------------------------------------------

/**
 * Textos originales de la ficha que se comparan con la vacante: texto de los PDF (CV y documentos
 * adjuntos), CV con nombres de archivo, y perfil completo (CV, vacante pedida, comentarios,
 * titulaciones y etiquetas). No se guardan en el perfil, que solo conserva su versión normalizada:
 * con CV leídos de Drive ocuparían varias copias por candidato. Se recalculan cuando hacen falta.
 */
function buildCandidateRawTexts(
  summary: Candidate,
  detailed: CandidateDetailed
): { cvPdfRaw: string; cvTexto: string; pasAndProfileTextRaw: string } {
  const extraAttachedDocsText = [
    detailed.titulacion?.primeraTitulacion?.documentoAdjunto?.textoExtraido || '',
    detailed.titulacion?.segundaTitulacion?.documentoAdjunto?.textoExtraido || '',
    ...(detailed.titulacion?.documentosAdicionales || []).map(
      (d) => [d.titulo, d.documento?.textoExtraido].filter(Boolean).join(' ')
    ),
    ...(detailed.administracion?.documentosAdicionales || []).map(
      (d) => [d.tipo, d.descripcion, d.documento?.textoExtraido].filter(Boolean).join(' ')
    ),
    ...(detailed.driveIndexedDocs || []).map((d) => [d.name, d.textoExtraido].filter(Boolean).join(' ')),
  ]
    .filter(Boolean)
    .join(' | ');

  const cvPdfRaw = [
    detailed.personal?.cvTextoExtraido || '',
    detailed.postulaA?.cvTextoExtraido || '',
    extraAttachedDocsText,
  ]
    .filter(Boolean)
    .join(' | ');

  const cvTexto = [cvPdfRaw, detailed.personal?.cvArchivo || '', detailed.postulaA?.cvNombreArchivo || '']
    .filter(Boolean)
    .join(' | ');

  const pasAndProfileTextRaw = [
    cvTexto,
    (detailed.postulaA?.vacanteEspecifica || '').trim(),
    detailed.postulaA?.comentarios || '',
    (detailed.titulacion?.primeraTitulacion?.estudios || '').trim(),
    (detailed.titulacion?.segundaTitulacion?.estudios || '').trim(),
    summary.education,
    summary.specialty,
    ...(summary.tags || []),
  ]
    .filter(Boolean)
    .join(' · ');

  return { cvPdfRaw, cvTexto, pasAndProfileTextRaw };
}

function buildCandidateMatchProfile(
  source: Candidate,
  baseDetailed: CandidateDetailed,
  dropdowns: DropdownsVersion
): CandidateMatchProfile {
  const { healedSummary, healedDetailed } = autoHealCandidate(source, baseDetailed);

  const rawInterests = (healedDetailed.postulaA?.colegiosInteres || [])
    .map((c) => c.trim())
    .filter((c) => c && !IGNORED_INTEREST_RE.test(norm(c)));

  const candCity = (healedDetailed.personal?.ciudad || healedSummary.city || '').trim();
  const candProvince = (healedDetailed.personal?.provincia || healedSummary.province || '').trim();

  const tit1 = (healedDetailed.titulacion?.primeraTitulacion?.estudios || '').trim();
  const tit2 = (healedDetailed.titulacion?.segundaTitulacion?.estudios || '').trim();
  const masterStr = (healedDetailed.titulacion?.master?.estudios || '').trim();
  const vacanteEsp = (healedDetailed.postulaA?.vacanteEspecifica || '').trim();

  const { cvPdfRaw, cvTexto, pasAndProfileTextRaw } = buildCandidateRawTexts(healedSummary, healedDetailed);

  const degreeTextNorm = norm(
    [tit1, tit2, healedSummary.education, healedSummary.specialty, cvTexto].join(' | ')
  );
  const tags = healedSummary.tags || [];
  // De los comentarios libres solo cuentan las frases que hablan de una titulación o mención
  // («Tengo la mención de música también»), no las preferencias («me interesa el comedor»).
  const credentialComments = (healedDetailed.postulaA?.comentarios || '')
    .split(/[.;\n]+/)
    .filter((sentence) => CREDENTIAL_COMMENT_RE.test(norm(sentence)))
    .join(' | ');
  const academicCredentialsNorm = norm(
    [
      tit1,
      tit2,
      masterStr,
      healedSummary.education,
      healedSummary.specialty,
      cvTexto,
      credentialComments,
      // Las etiquetas de nivel de idioma («Inglés No», «Valenciano C1») no son una titulación.
      ...tags.filter((t) => !LANGUAGE_LEVEL_TAG_RE.test(t.trim())),
    ].join(' | ')
  );

  // Idiomas y DECA (también apoyan especialidades de lengua y Religión)
  const idiomas = healedDetailed.titulacion?.idiomas;
  const languagesShifted = hasShiftedLanguages(idiomas?.ingles);
  const engCheck = hasValidEnglishCredential({
    level: languagesShifted ? idiomas?.frances : idiomas?.ingles,
    levelInFrenchBox: languagesShifted,
    certificacion: idiomas?.certificacionIngles,
    masterStudies: masterStr,
    degreesNorm: norm([tit1, tit2, masterStr].join(' | ')),
    tags,
  });
  const catCheck = hasValidCatalanValencianoCredential(
    idiomas?.catalan,
    idiomas?.valenciano,
    idiomas?.certificadoCapacitacion,
    tags,
    languagesShifted
  );
  // Con los idiomas corridos, la casilla de francés trae el inglés: el francés no se puede comprobar.
  const frCheck = languagesShifted
    ? { hasFrances: false, level: 'sin comprobar', unverified: true }
    : { ...hasValidFrenchCredential(idiomas?.frances, tags), unverified: false };
  const hasDeca =
    Boolean(healedDetailed.titulacion?.master?.deca) ||
    (healedSummary.tags || []).some((t) => /\bdeca\b/i.test(t) && !/sin deca/i.test(t)) ||
    mentionsDeca(
      [masterStr, tit1, tit2, healedSummary.education, cvTexto, healedDetailed.postulaA?.comentarios].join(' | ')
    );

  // Una mención de Magisterio en el campo del máster (importación antigua) no es un máster.
  const masterIsMention = isMagisterioMention(masterStr);
  const hasMaster =
    (!isNegativeOrEmpty(masterStr) && masterStr.length > 2 && !masterIsMention) ||
    /master.*profesorado|master.*professorat|master.*formacion.*profesor|master.*formacio.*professor|master.*secundaria|master.*educacion secundaria|master.*educacio secundaria|\bmupes\b|\bmaes\b|\bcap\b|certificado de aptitud pedagogica|certificat d aptitud pedagogica|habilitacion docente|habilitacio docent/.test(
      academicCredentialsNorm
    );

  const expObs = healedDetailed.valoracion?.aspectosValorables?.experienciaEducativa?.observaciones || '';
  const expObsNum = expObs.match(/\d+/)?.[0];

  return {
    source,
    dropdowns,
    summary: healedSummary,
    detailed: healedDetailed,
    rawInterests,
    hasGlobalInterest: rawInterests.some((item) => GLOBAL_INTEREST_RE.test(norm(item))),
    allInterestsZoneOnly: rawInterests.every((item) => isZoneOnlyDeclaration(norm(item))),
    interest: null,
    candCity,
    candProvince,
    candCityNorm: norm(candCity),
    candProvinceNorm: norm(candProvince),
    candResidence: [candCity, candProvince].filter(Boolean).join(', '),
    residenceZonaIds: resolveZonaIdsFromStrings([candCity, candProvince].filter(Boolean), ''),
    tit1,
    tit2,
    masterStr,
    vacanteEsp,
    cvPdfNorm: norm(cvPdfRaw),
    hasCvPdfText: cvPdfRaw.replace(/\s+/g, '').length > 35,
    candEtapas: resolveEtapasForCandidate(healedSummary, healedDetailed),
    declaredNivelesNorm: norm(
      [...(healedDetailed.postulaA?.nivelesEducativos || []), healedSummary.department || ''].join(' | ')
    ),
    degreeTextNorm,
    academicCredentialsNorm,
    degreeAndVacanteNorm: norm([degreeTextNorm, vacanteEsp].join(' | ')),
    degreeTitlesNorm: norm([tit1, tit2, healedSummary.education].join(' | ')),
    pasAndProfileTextNorm: norm(pasAndProfileTextRaw),
    engCheck,
    catCheck,
    frCheck,
    hasDeca,
    langFlags: {
      hasIngles: engCheck.hasIngles,
      hasCatalan: catCheck.hasCatalan,
      hasFrances: frCheck.hasFrances,
      hasDeca,
    },
    languagesCount:
      (catCheck.hasCatalan ? 1 : 0) +
      (engCheck.hasIngles ? 1 : 0) +
      (frCheck.hasFrances ? 1 : 0) +
      (catCheck.hasCapacitacion ? 0.5 : 0),
    roleProfile: classifyCandidateRoleProfile(healedSummary, healedDetailed),
    hasMaster,
    masterLabel: !isNegativeOrEmpty(masterStr) && !masterIsMention
      ? masterStr
      : hasMaster
      ? 'Máster/CAP detectado'
      : 'Sin Máster/CAP',
    candidateTitulacion:
      tit1 && tit2
        ? `${tit1}; ${tit2}`
        : tit1 || healedSummary.education || healedSummary.specialty || 'Sin titulación registrada',
    candidateExperienceYears:
      typeof healedSummary.experienceYears === 'number' && healedSummary.experienceYears > 0
        ? healedSummary.experienceYears
        : expObsNum
        ? parseInt(expObsNum, 10)
        : 0,
    etapaMatches: new Map(),
    materiaKeys: new Map(),
    specialtyMatches: new Map(),
    proximity: new Map(),
    keywordMatches: new Map(),
    keywordSnippets: new Map(),
    baremo: new Map(),
  };
}

const candidateProfileCache = new WeakMap<object, CandidateMatchProfile>();

function getCandidateMatchProfile(cand: Candidate, detailedInput?: CandidateDetailed): CandidateMatchProfile {
  const explicitDetailed = detailedInput || cand.detailedData;
  // Sin ficha, la de respaldo se genera nueva en cada llamada: se memoriza por el resumen.
  const cacheKey: object = explicitDetailed || cand;
  const dropdowns = getDropdownsSettings();
  const cached = candidateProfileCache.get(cacheKey);
  if (cached && cached.source === cand && cached.dropdowns === dropdowns) return cached;
  const profile = buildCandidateMatchProfile(cand, explicitDetailed || getCandidateDetails(cand), dropdowns);
  candidateProfileCache.set(cacheKey, profile);
  return profile;
}

/** Centros y zonas que declara el candidato, según la lista de colegios vigente. */
function getInterestForSchools(p: CandidateMatchProfile, schools: SchoolRecord[]): CandidateInterestForSchools {
  if (p.interest && p.interest.schools === schools) return p.interest;
  const declaredZonaSet = new Set<string>();
  const matchedSchoolIds = new Set<string>();
  p.rawInterests.forEach((interest) => {
    const matchedSchools = resolveSchoolsFromInterestText(interest, schools);
    if (matchedSchools.length > 0) {
      matchedSchools.forEach((s) => {
        matchedSchoolIds.add(s.id);
        const sz = schoolZoneToZonaId(normalizeSchoolZone(s.zona, s.codigo, s.ciudad));
        if (sz) declaredZonaSet.add(sz);
      });
    } else {
      resolveZonaIdsFromStrings([interest], '').forEach((z) => declaredZonaSet.add(z));
    }
  });
  const declaredZonaIds = Array.from(declaredZonaSet);
  p.interest = {
    schools,
    matchedSchoolIds,
    declaredZonaIds,
    declaredZonaLabels: declaredZonaIds.map((id) => ZONA_DISPLAY_MAP[id] || id),
    directSchoolMatches: new Map(),
  };
  return p.interest;
}

function interestsMatchVacancySchool(
  p: CandidateMatchProfile,
  interest: CandidateInterestForSchools,
  ctx: VacancyMatchContext
): boolean {
  let matches = interest.directSchoolMatches.get(ctx.schoolKey);
  if (matches === undefined) {
    matches = p.rawInterests.some((item) =>
      matchesTargetSchoolDirectly(
        item,
        ctx.targetSchool,
        ctx.vacancy.codigoColegio,
        ctx.vacancy.nombreColegio,
        ctx.schools
      )
    );
    interest.directSchoolMatches.set(ctx.schoolKey, matches);
  }
  return matches;
}

function getResidenceProximity(p: CandidateMatchProfile, ctx: VacancyMatchContext): ResidenceProximity {
  let proximity = p.proximity.get(ctx.locationKey);
  if (!proximity) {
    proximity = computeResidenceProximity(p.candCity, p.candProvince, ctx.targetSchool, ctx.vacancyLocation);
    p.proximity.set(ctx.locationKey, proximity);
  }
  return proximity;
}

/** ¿Encaja el candidato en esta etapa? Solo depende del candidato: se memoriza por etapa. */
function candidateMatchesEtapa(p: CandidateMatchProfile, et: VacancyEtapa): boolean {
  const cached = p.etapaMatches.get(et);
  if (cached !== undefined) return cached;
  const especialidades = p.detailed.titulacion?.especialidades;
  const { declaredNivelesNorm, degreeTextNorm, academicCredentialsNorm } = p;
  let result = true;
  if (et === 'AULA_03') {
    result =
      /0-3|aula infantil|infantil|bressol|parvulari/.test(declaredNivelesNorm) ||
      Boolean(especialidades?.infantil) ||
      /infantil|parvulari|bressol|0-3|0-6|puericult|tecnico superior en educacion infantil|tecnic superior en educacio infantil|\btei\b/.test(
        degreeTextNorm
      );
  } else if (et === 'INF') {
    result =
      /infantil|parvulari/.test(declaredNivelesNorm) ||
      Boolean(especialidades?.infantil) ||
      /infantil|parvulari|magisterio.*infantil|magisteri.*infantil|maestr[oa].*infantil|mestr[ea].*infantil/.test(degreeTextNorm) ||
      (/(ingles|angles|musica|educacion fisica|educacio fisica|religion|religio|audicion|audicio|pedagogia terapeutica|orientacion|orientacio|psicopedagog)/.test(
        degreeTextNorm
      ) &&
        /infantil|primaria|parvulari/.test(declaredNivelesNorm));
  } else if (et === 'PRIM') {
    result =
      /primaria/.test(declaredNivelesNorm) ||
      Boolean(especialidades?.primaria) ||
      /primaria|magisterio|magisteri|maestr[oa]|mestr[ea]|audicion|audicio|pedagogia terapeutica|educacion fisica|educacio fisica|musica/.test(
        degreeTextNorm
      );
  } else if (et === 'SEC' || et === 'BACH') {
    const hasDeclaredSecBach = /secundaria|bachillerato|batxillerat|\beso\b|orientacion|orientacio/.test(
      declaredNivelesNorm
    );
    const hasSecondarySpecificDegree =
      /filolog|matematic|fisic|quimic|biolog|geolog|historia|geograf|filosof|econom|\bade\b|psicolog|cafyd|ccafd|cafd|inef|informatic|ingenier|enginyer|arquitect|bellas artes|belles arts|traduccion|traduccio|estudios ingleses|estudis anglesos|estudios hispanicos|estudis hispanics|ciencias ambientales|ciencies ambientals|derecho|dret|periodismo|periodisme|master.*profesorado|master.*professorat|master.*secundaria|\bmupes\b|\bmaes\b|\bcap\b/.test(
        academicCredentialsNorm
      );
    const isExplicitMagisterioOnly =
      /\b(magisterio|magisteri|maestr[oa]|mestr[ea]|educacion infantil|educacio infantil|educacion primaria|educacio primaria|puericult|parvulari)\b/.test(
        degreeTextNorm
      ) &&
      !hasSecondarySpecificDegree &&
      !hasDeclaredSecBach;
    result =
      !isExplicitMagisterioOnly &&
      (hasDeclaredSecBach ||
        hasSecondarySpecificDegree ||
        /\b(licenciad|llicenciat|llicenciada)/.test(degreeTextNorm));
  } else if (et === 'CFGM' || et === 'FP') {
    const hasDeclaredFp = /\bfp\b|formacion profesional|formacio professional|cfgm|cfgs|ciclo|cicle|secundaria|bachillerato|batxillerat/.test(
      declaredNivelesNorm
    );
    const hasFpSpecificDegree =
      /\bfp\b|ciclo|cicle|tecnico superior|tecnic superior|\btcae\b|sanidad|sanitat|enfermer|infermer|farmac|auxiliar|administrac|informatic|ingenier|enginyer|econom|\bade\b|biolog|quimic|matematic|hosteleria|hostaleria|integracion social|integracio social|dependencia|habilitacion docente|habilitacio docent|master.*profesorado|master.*professorat|\bmupes\b|\bcap\b/.test(
        academicCredentialsNorm
      );
    const isMagisterioOnlyForFp =
      /\b(magisterio|magisteri|maestr[oa]|mestr[ea]|educacion primaria|educacio primaria)\b/.test(degreeTextNorm) &&
      !hasFpSpecificDegree &&
      !/\bfp\b|formacion profesional|formacio professional|cfgm|cfgs|ciclo|cicle/.test(declaredNivelesNorm);
    result = !isMagisterioOnlyForFp && (hasDeclaredFp || hasFpSpecificDegree);
  }
  p.etapaMatches.set(et, result);
  return result;
}

function getCandidateMateriaKeys(p: CandidateMatchProfile, etapaMatch: boolean, isPasVacancy: boolean): string[] {
  const key = `${etapaMatch ? 1 : 0}${isPasVacancy ? 1 : 0}`;
  let keys = p.materiaKeys.get(key);
  if (!keys) {
    keys = resolveMateriaKeysFromTexts(
      [
        p.summary.specialty,
        p.summary.education,
        p.tit1,
        p.tit2,
        p.masterStr,
        buildCandidateRawTexts(p.summary, p.detailed).cvTexto,
        etapaMatch ? p.vacanteEsp : '',
        isPasVacancy ? '' : p.summary.department,
      ],
      p.candEtapas
    );
    p.materiaKeys.set(key, keys);
  }
  return keys;
}

function getKeywordMatch(p: CandidateMatchProfile, token: string): { inPdf: boolean; inProfile: boolean } {
  let match = p.keywordMatches.get(token);
  if (!match) {
    match = {
      inPdf: multilingualTokenMatchesText(p.cvPdfNorm, token, true),
      inProfile: multilingualTokenMatchesText(p.pasAndProfileTextNorm, token, true),
    };
    p.keywordMatches.set(token, match);
  }
  return match;
}

/**
 * Fragmento del texto donde aparecen las palabras clave, para enseñar por qué encaja el candidato:
 * del texto de los PDF si coinciden ahí; si no, del perfil completo.
 */
function getKeywordSnippet(
  p: CandidateMatchProfile,
  matchedCvInPdf: boolean,
  matchedInPdfTokens: string[],
  matchedCvKeywords: string[]
): string {
  if (!matchedCvInPdf && matchedCvKeywords.length === 0) return '';
  const key = `${matchedCvInPdf ? 1 : 0}\u0001${matchedInPdfTokens.join('\u0001')}\u0002${matchedCvKeywords.join('\u0001')}`;
  let snippet = p.keywordSnippets.get(key);
  if (snippet === undefined) {
    const raw = buildCandidateRawTexts(p.summary, p.detailed);
    snippet =
      matchedCvInPdf && raw.cvPdfRaw
        ? extractBestSnippet(raw.cvPdfRaw, matchedInPdfTokens, 90)
        : matchedCvKeywords.length > 0 && raw.pasAndProfileTextRaw
        ? extractBestSnippet(raw.pasAndProfileTextRaw, matchedCvKeywords, 90)
        : '';
    p.keywordSnippets.set(key, snippet);
  }
  return snippet;
}

function getBaremoScore(p: CandidateMatchProfile, tipoPuesto: 'pas' | 'docente'): number {
  let score = p.baremo.get(tipoPuesto);
  if (score === undefined) {
    score = buildValoracionAutomatica(p.detailed, tipoPuesto).puntuacionGlobal;
    p.baremo.set(tipoPuesto, score);
  }
  return score;
}

// ----------------------------------------------------------------------------
// Evaluación de un par candidato–vacante
// ----------------------------------------------------------------------------

function evaluateProfileForVacancy(p: CandidateMatchProfile, ctx: VacancyMatchContext): CandidateVacancyEvaluation {
  const { vacancy, targetSchool, vacancyZonaIds, vacancyLocation, isPasVacancy, isNoDocenteVacancy } = ctx;
  const { candCity, candProvince, candResidence, residenceZonaIds, rawInterests, roleProfile } = p;
  const interest = getInterestForSchools(p, ctx.schools);
  const declaredZonaIds = interest.declaredZonaIds;
  const residenceProximity = getResidenceProximity(p, ctx);

  // --------------------------------------------------------------------------
  // CRITERIO 1: COLEGIO ELEGIDO (ZONA)
  // --------------------------------------------------------------------------
  let zoneStatus: ZoneMatchStatus = 'unspecified';
  let passesZona = false;
  let zoneLabel = 'Sin zona ni centros en CV';

  const choseThisSchool =
    (targetSchool ? interest.matchedSchoolIds.has(targetSchool.id) : false) ||
    interestsMatchVacancySchool(p, interest, ctx);

  // De más a menos concreto: este colegio > su zona > toda la red > residencia.
  if (vacancyZonaIds.length === 0 && !targetSchool && !vacancy.codigoColegio && !vacancy.nombreColegio) {
    zoneStatus = 'no_vacancy_school';
    passesZona = true;
    zoneLabel = 'Vacante sin centro asignado aún';
  } else if (choseThisSchool) {
    zoneStatus = 'exact_school';
    passesZona = true;
    zoneLabel = `Postula a este colegio (${targetSchool?.ciudad || vacancyLocation || 'exacto'})`;
  } else if (
    declaredZonaIds.length > 0 &&
    vacancyZonaIds.some((z) => declaredZonaIds.includes(z))
  ) {
    zoneStatus = 'zone_match';
    passesZona = true;
    zoneLabel = `Misma zona de interés (${formatZonaList(
      declaredZonaIds.filter((z) => vacancyZonaIds.includes(z))
    )})`;
  } else if (p.hasGlobalInterest) {
    zoneStatus = 'network_wide';
    passesZona = true;
    zoneLabel = 'Disponibilidad en toda la red';
  } else if (rawInterests.length > 0 && (declaredZonaIds.length > 0 || !p.allInterestsZoneOnly)) {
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
      p.candProvinceNorm === ctx.targetProvinceNorm) ||
    (targetSchool?.codigo !== '08' &&
      targetSchool?.ciudad &&
      candCity &&
      (p.candCityNorm.includes(ctx.targetCityNorm) || ctx.targetCityNorm.includes(p.candCityNorm)))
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
  // CRITERIO 2: ZONA DE RESIDENCIA
  // --------------------------------------------------------------------------
  const noTargetSchoolSelected = ctx.noTargetSchoolSelected;
  const sameResidenceZona =
    residenceZonaIds.length > 0 && vacancyZonaIds.some((z) => residenceZonaIds.includes(z));
  const sameResidenceProvince = Boolean(
    targetSchool?.provincia &&
      candProvince &&
      (p.candProvinceNorm === ctx.targetProvinceNorm ||
        p.candProvinceNorm.includes(ctx.targetProvinceNorm) ||
        ctx.targetProvinceNorm.includes(p.candProvinceNorm))
  );
  const sameResidenceCity = Boolean(
    targetSchool?.ciudad &&
      candCity &&
      (p.candCityNorm.includes(ctx.targetCityNorm) || ctx.targetCityNorm.includes(p.candCityNorm))
  );
  // Vive cerca del centro: misma zona, provincia o localidad, o a menos de ~120 km.
  const livesNearby = noTargetSchoolSelected
    ? true
    : sameResidenceZona ||
      sameResidenceProvince ||
      sameResidenceCity ||
      residenceProximity.tier >= 2;
  // La residencia solo se exige a quien no ha elegido este colegio, su zona ni toda la red.
  // Si no consta la residencia no se puede comprobar, y no descarta.
  const residenceWaiver = residenceWaiverReason(zoneStatus, residenceProximity.tier);
  const passesZonaResidencia = livesNearby || residenceWaiver !== null;

  const residenceZoneLabel = noTargetSchoolSelected
    ? candResidence
      ? `Reside en ${candResidence}`
      : 'Vacante sin centro'
    : !candResidence
    ? 'Sin residencia indicada'
    : livesNearby
    ? `${candResidence} (${residenceProximity.label})`
    : `${candResidence}${residenceProximity.distanceKm !== null ? ` (~${residenceProximity.distanceKm} km)` : ' (otra zona)'}${residenceWaiver ? `, ${residenceWaiver}` : ''}`;

  // --------------------------------------------------------------------------
  // PERFIL PAS / NO DOCENTE
  // --------------------------------------------------------------------------
  const passesPasRole = !isPasVacancy || !roleProfile.isPureDocente;

  // --------------------------------------------------------------------------
  // CRITERIO 3: ETAPA (admite múltiples etapas en la vacante; no aplica en PAS)
  // --------------------------------------------------------------------------
  const etapaMatch =
    isPasVacancy || ctx.effectiveEtapas.length === 0
      ? true
      : ctx.effectiveEtapas.some((et) => candidateMatchesEtapa(p, et));

  // --------------------------------------------------------------------------
  // BÚSQUEDA POR PALABRAS EN CURRÍCULUM / PDF (Vacantes No Docentes)
  // --------------------------------------------------------------------------
  const cvKeywordTokens = ctx.cvKeywordTokens;
  const matchedInPdfTokens: string[] = [];
  const matchedInProfileTokens: string[] = [];
  for (const token of cvKeywordTokens) {
    const match = getKeywordMatch(p, token);
    if (match.inPdf) matchedInPdfTokens.push(token);
    if (match.inProfile) matchedInProfileTokens.push(token);
  }
  const matchedCvKeywords = cvKeywordTokens.length > 0 ? matchedInProfileTokens : [];
  const matchedCvInPdf = matchedInPdfTokens.length > 0;
  const cvKeywordMatchScore =
    cvKeywordTokens.length > 0
      ? Math.min(
          1,
          (matchedInProfileTokens.length / cvKeywordTokens.length) * 0.8 +
            (matchedInPdfTokens.length / cvKeywordTokens.length) * 0.2
        )
      : 1;
  const cvKeywordSnippet = getKeywordSnippet(p, matchedCvInPdf, matchedInPdfTokens, matchedCvKeywords);

  // --------------------------------------------------------------------------
  // CRITERIO 4: TITULACIÓN / ESPECIALIDAD (en PAS, subperfil PAS / palabras del CV)
  // --------------------------------------------------------------------------
  const keywordBranch = isNoDocenteVacancy && cvKeywordTokens.length > 0;
  let specialtyMatch: boolean;
  if (ctx.requiredDegrees.length > 0) {
    // La vacante exige titulación concreta: tiene que figurar como titulación en la ficha.
    specialtyMatch = ctx.requiredDegrees.some((deg) => hasWholePhrase(p.degreeTitlesNorm, deg));
  } else if (keywordBranch && matchedCvKeywords.length > 0) {
    specialtyMatch = true;
  } else {
    const usesProfileText = keywordBranch || isPasVacancy;
    const cacheKey = `${ctx.specialtyKey}|${usesProfileText ? 'perfil' : 'academico'}|${etapaMatch ? 1 : 0}`;
    const cached = p.specialtyMatches.get(cacheKey);
    if (cached !== undefined) {
      specialtyMatch = cached;
    } else {
      specialtyMatch = evaluateSpecialtyMatch(
        ctx,
        usesProfileText ? p.pasAndProfileTextNorm : p.academicCredentialsNorm,
        p.degreeAndVacanteNorm,
        () => getCandidateMateriaKeys(p, etapaMatch, isPasVacancy),
        p.candEtapas,
        p.langFlags
      );
      p.specialtyMatches.set(cacheKey, specialtyMatch);
    }
  }

  const passesTitulacion = isPasVacancy
    ? passesPasRole && specialtyMatch
    : etapaMatch && specialtyMatch;
  const vacTitulacionDesc = ctx.vacTitulacionDesc;
  let titulationLabel = isPasVacancy
    ? matchedCvInPdf
      ? `Coincidencia en CV/PDF (${matchedInPdfTokens.length}/${cvKeywordTokens.length})`
      : roleProfile.hasPasSignal
      ? 'Perfil PAS / No docente compatible'
      : passesPasRole
      ? 'Perfil no docente compatible'
      : 'Perfil exclusivamente docente'
    : 'Cumple etapa y titulación';
  if (!isPasVacancy) {
    if (!etapaMatch && !specialtyMatch) {
      titulationLabel = 'No coincide etapa ni titulación';
    } else if (!etapaMatch) {
      titulationLabel = `Etapa CV (${p.candEtapas.join('/')}) distinta a ${ctx.vacEtapaLabel}`;
    } else if (!specialtyMatch) {
      titulationLabel = `Titulación no afín a ${vacTitulacionDesc || vacancy.puestoVacante}`;
    }
  }

  // --------------------------------------------------------------------------
  // CRITERIO 5: REQUIERE MÁSTER (no aplica en Perfiles y PAS / No Docentes)
  // --------------------------------------------------------------------------
  const hasMaster = p.hasMaster;
  const passesMaster = isPasVacancy || !vacancy.requiereMasterHabilitacion || hasMaster;
  const passesDeca = isPasVacancy || !vacancy.requiereDeca || p.hasDeca;

  // --------------------------------------------------------------------------
  // CRITERIO 6: IDIOMAS (no aplica en Perfiles y PAS / No Docentes)
  // --------------------------------------------------------------------------
  const { catCheck, engCheck, frCheck } = p;
  // Ficha importada con los idiomas corridos y sin catalán ni valenciano: no descarta, sin comprobar.
  const catalanUnverified = !isPasVacancy && Boolean(vacancy.requiereCatalan) && catCheck.unverified;
  const passesCatalan = isPasVacancy || !vacancy.requiereCatalan || catCheck.hasCatalan || catalanUnverified;
  const passesIngles = isPasVacancy || !vacancy.requiereIngles || engCheck.hasIngles;
  const passesFrances = isPasVacancy || !vacancy.requiereFrances || frCheck.hasFrances || frCheck.unverified;
  const passesIdiomas = isPasVacancy || (passesCatalan && passesIngles && passesFrances);
  const languagesCount = p.languagesCount;
  const passesRequisitos = isPasVacancy ? true : passesMaster && passesIdiomas;

  // --------------------------------------------------------------------------
  // EXPERIENCIA MÍNIMA (complementario)
  // --------------------------------------------------------------------------
  const candidateExperienceYears = p.candidateExperienceYears;
  const requiredExperienceYears = ctx.requiredExperienceYears;
  // Sin experiencia anotada no se puede comprobar, y no descarta (como la residencia).
  const passesExperiencia = candidateExperienceYears === 0 || candidateExperienceYears >= requiredExperienceYears;

  // --------------------------------------------------------------------------
  // RESULTADO GLOBAL Y PUNTUACIÓN COMBINADA
  // --------------------------------------------------------------------------
  const failedReasons: string[] = [];
  if (!passesZona) failedReasons.push(`1. Colegio: ${zoneLabel}`);
  if (isPasVacancy) {
    if (!passesPasRole) {
      failedReasons.push('Perfil docente (vacante no docente)');
    }
    if (cvKeywordTokens.length > 0 && matchedCvKeywords.length === 0) {
      failedReasons.push('Sin palabras clave en CV/PDF');
    }
  } else {
    if (!passesZonaResidencia) {
      failedReasons.push(`2. Zona residencia: ${residenceZoneLabel}`);
    }
    if (!etapaMatch) {
      failedReasons.push(`3. Etapa: CV (${p.candEtapas.join('/') || 'sin etapa'}) distinta a ${ctx.vacEtapaLabel || 'vacante'}`);
    }
    if (!specialtyMatch) {
      failedReasons.push(`4. Titulación: no afín a ${vacTitulacionDesc || vacancy.puestoVacante}`);
    }
    if (!passesMaster) failedReasons.push('5. Falta Máster / Habilitación docente');
    if (!passesCatalan) failedReasons.push('6. Falta Catalán / Valenciano requerido');
    if (!passesIngles) failedReasons.push('6. Falta Inglés requerido');
    if (!passesFrances) failedReasons.push('6. Falta Francés requerido');
  }
  if (!passesExperiencia) {
    failedReasons.push(`Exp.: ${candidateExperienceYears}a < ${requiredExperienceYears}a req.`);
  }

  const failedPreviousHire =
    p.detailed?.contratacion?.vacanteId === vacancy.id &&
    (p.detailed.contratacion.seguimiento === 'no_superado' || p.detailed.contratacion.seguimiento === 'baja_voluntaria');
  if (failedPreviousHire) failedReasons.unshift('Ya se le contrató para esta vacante y no continuó');

  const passesKeywordsCriteria = cvKeywordTokens.length === 0 || matchedCvKeywords.length > 0;

  const passesCore6Criba = isPasVacancy
    ? passesZona && passesPasRole && (isNoDocenteVacancy && ctx.hasExplicitKeywords ? passesKeywordsCriteria : true)
    : passesZona && passesZonaResidencia && etapaMatch && specialtyMatch && passesMaster && passesIdiomas;
  const passesAllCriba = passesCore6Criba && passesExperiencia && !failedPreviousHire;

  const baremoScore = getBaremoScore(p, isPasVacancy ? 'pas' : 'docente');

  let weightedPoints = 0;
  if (isPasVacancy) {
    // Vacantes No Docentes / PAS: Zona/Colegio + palabras en PDF/CV + perfil no docente
    if (zoneStatus === 'exact_school') weightedPoints += 3.6;
    else if (zoneStatus === 'zone_match' || zoneStatus === 'network_wide') weightedPoints += 2.8;
    else if (zoneStatus === 'residence_match' || zoneStatus === 'no_vacancy_school') weightedPoints += 2.0;

    if (cvKeywordTokens.length > 0) {
      weightedPoints += cvKeywordMatchScore * 3.8;
      if (matchedCvInPdf) weightedPoints += 0.4;
    } else if (specialtyMatch) {
      weightedPoints += 2.2;
    }

    if (roleProfile.hasPasSignal) weightedPoints += 1.4;
    else if (!roleProfile.isPureDocente) weightedPoints += 0.8;

    if (passesExperiencia) {
      weightedPoints += Math.min(0.5, 0.2 + candidateExperienceYears * 0.04);
    }
    weightedPoints += (baremoScore / 10) * 0.5;
  } else {
    // 1. Colegio -> max 2.5
    if (zoneStatus === 'exact_school') weightedPoints += 2.5;
    else if (zoneStatus === 'zone_match' || zoneStatus === 'network_wide') weightedPoints += 2.0;
    else if (zoneStatus === 'residence_match' || zoneStatus === 'no_vacancy_school') weightedPoints += 1.4;

    // 2. Zona residencia -> max 1.5 (puntúa la cercanía real; la exención solo evita el descarte)
    if (livesNearby) {
      if (residenceProximity.tier >= 4) weightedPoints += 1.5;
      else if (residenceProximity.tier === 3) weightedPoints += 1.3;
      else weightedPoints += 1.1;
    }

    // 3. Etapa -> max 2.0
    if (etapaMatch) weightedPoints += 2.0;

    // 4. Titulación / Especialidad -> max 2.0
    if (specialtyMatch) weightedPoints += 2.0;

    // 5. Máster -> max 0.9
    if (passesMaster) {
      weightedPoints += hasMaster ? 0.9 : 0.7;
    }

    // 6. Idiomas -> max 0.7
    if (passesIdiomas) {
      weightedPoints += 0.4 + Math.min(0.3, languagesCount * 0.1);
    }

    // Desempate Baremo & Experiencia -> max 0.4
    if (passesExperiencia) {
      weightedPoints += Math.min(0.2, 0.08 + candidateExperienceYears * 0.025);
    }
    weightedPoints += (baremoScore / 10) * 0.2;
  }

  const matchScore = parseFloat(Math.min(10, Math.max(0.5, weightedPoints)).toFixed(1));
  const afinidad = Math.min(100, Math.round(matchScore * 10));

  return {
    candidate: p.summary,
    detailed: p.detailed,
    passesZona,
    zoneStatus,
    zonePriority,
    zoneLabel,
    vacancyZoneLabel: ctx.vacancyZoneLabel,
    vacancyLocation,
    candidateInterestSchools: rawInterests,
    candidateDeclaredZonas: interest.declaredZonaLabels,
    candidateDeclaredZonaIds: declaredZonaIds,
    vacancyZonaIds,
    candidateResidence: candResidence,
    passesZonaResidencia,
    residenceZonaIds,
    residenceZoneLabel,
    residenceProximityTier: residenceProximity.tier,
    residenceDistanceKm: residenceProximity.distanceKm,
    residenceProximityLabel: residenceProximity.label,
    passesTitulacion,
    etapaMatch,
    specialtyMatch,
    titulationLabel,
    candidateTitulacion: p.candidateTitulacion,
    candidateEtapas: p.candEtapas,
    passesExperiencia,
    candidateExperienceYears,
    requiredExperienceYears,
    isPasVacancy,
    isNoDocenteVacancy,
    hasPasProfileSignal: roleProfile.hasPasSignal,
    isPureDocenteCandidate: roleProfile.isPureDocente,
    passesPasRole,
    cvKeywordTokens,
    matchedCvKeywords,
    matchedCvInPdf,
    hasCvPdfText: p.hasCvPdfText,
    cvKeywordSnippet,
    cvKeywordMatchScore,
    passesMaster,
    hasMaster,
    masterLabel: p.masterLabel,
    passesDeca,
    hasDeca: p.hasDeca,
    passesCatalan,
    hasCatalan: catCheck.hasCatalan,
    catalanUnverified,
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
    failedPreviousHire,
    failedReasons,
    baremoScore,
    matchScore,
    afinidad,
  };
}

/**
 * Evalúa a un candidato para una vacante con los seis criterios de la criba (colegio, zona de
 * residencia, etapa, titulación, máster e idiomas; en vacantes no docentes, perfil y palabras
 * clave del CV), más experiencia y puntuación de afinidad.
 */
export function evaluateCandidateForVacancy(
  cand: Candidate,
  detailedInput: CandidateDetailed | undefined,
  vacancy: VacancyMatchTarget,
  schoolsInput?: SchoolRecord[]
): CandidateVacancyEvaluation {
  const schools = schoolsInput && schoolsInput.length > 0 ? schoolsInput : getSchoolsSettings();
  return evaluateProfileForVacancy(
    getCandidateMatchProfile(cand, detailedInput),
    getVacancyMatchContext(vacancy, schools)
  );
}

/**
 * Motivo por el que no se exige la residencia, o null si se exige.
 * No se exige a quien ha elegido este colegio, su zona o toda la red, ni a quien no indica residencia.
 */
function residenceWaiverReason(zoneStatus: ZoneMatchStatus, residenceProximityTier: number): string | null {
  if (zoneStatus === 'exact_school') return 'eligió este colegio';
  if (zoneStatus === 'zone_match') return 'eligió esta zona';
  if (zoneStatus === 'network_wide') return 'disponible en toda la red';
  if (residenceProximityTier === 0) return 'sin residencia indicada';
  return null;
}

function passesZonaCriteria(
  evalResult: CandidateVacancyEvaluation,
  options: CribaFilterOptions,
  schools: SchoolRecord[]
): boolean {
  const hasGlobalInterest = evalResult.candidateInterestSchools.some((item) =>
    GLOBAL_INTEREST_RE.test(norm(item))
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
    if (
      options.zonaMode === 'exact_school_only' &&
      evalResult.zoneStatus !== 'exact_school' &&
      evalResult.zoneStatus !== 'network_wide'
    ) {
      return false;
    }
  }
  return true;
}

function passesZonaResidenciaCriteria(
  evalResult: CandidateVacancyEvaluation,
  options: CribaFilterOptions,
  enforceZonaResidencia: boolean
): boolean {
  if (!enforceZonaResidencia) return true;
  if (options.filterZonaId && !options.filterSchoolId) {
    // Filtrando por otra zona: se exige residir en ella, con las mismas exenciones.
    if (residenceWaiverReason(evalResult.zoneStatus, evalResult.residenceProximityTier) !== null) return true;
    return evalResult.residenceZonaIds.includes(options.filterZonaId);
  }
  return evalResult.passesZonaResidencia;
}

export function matchesCribaOptions(
  evalResult: CandidateVacancyEvaluation,
  options: CribaFilterOptions,
  schoolsList?: SchoolRecord[]
): boolean {
  const schools = schoolsList && schoolsList.length > 0 ? schoolsList : getSchoolsSettings();
  const flags = resolveEffectiveCribaFlags(options, evalResult.isPasVacancy);

  if (evalResult.failedPreviousHire) return false;
  if (!passesZonaCriteria(evalResult, options, schools)) return false;

  if (evalResult.isPasVacancy) {
    if (flags.excludeDocentesInPas && !evalResult.passesPasRole) return false;
    if (flags.enforceCvKeywords && evalResult.cvKeywordTokens.length > 0 && evalResult.matchedCvKeywords.length === 0) {
      return false;
    }
    if (flags.enforceEspecialidad && !evalResult.specialtyMatch) return false;
    if (flags.enforceExperiencia && !evalResult.passesExperiencia) return false;
    return true;
  }

  if (!passesZonaResidenciaCriteria(evalResult, options, flags.enforceZonaResidencia)) return false;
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
 * En vacantes docentes: 1. Colegio → 2. Zona residencia → 3. Etapa → 4. Titulación → 5. Máster → 6. Idiomas.
 * En vacantes No Docentes / PAS: 1. Colegio/Zona → Solo No Docentes → Palabras en CV / PDF.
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
  let step2ZonaResidencia = 0;
  let stepPasRole = 0;
  let step2Etapa = 0;
  let step3Especialidad = 0;
  let stepCvKeywords = 0;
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
      step2ZonaResidencia++;
      step2Etapa++;

      const okCvKeywords =
        !flags.enforceCvKeywords ||
        ev.cvKeywordTokens.length === 0 ||
        ev.matchedCvKeywords.length > 0;
      if (okCvKeywords) {
        stepCvKeywords++;
      }

      const okSpec = okCvKeywords && (!flags.enforceEspecialidad || ev.specialtyMatch);
      if (!okSpec) continue;
      step3Especialidad++;
      step4Master++;
      step5Deca++;
      step6Idiomas++;

      const okExp = !flags.enforceExperiencia || ev.passesExperiencia;
      if (okExp) afterExperiencia++;
      continue;
    }

    const ok2Res = passesZonaResidenciaCriteria(ev, options, flags.enforceZonaResidencia);
    if (!ok2Res) continue;
    step2ZonaResidencia++;

    const ok3Etapa = !flags.enforceEtapa || ev.etapaMatch;
    if (!ok3Etapa) continue;
    step2Etapa++;

    const ok4Tit = !flags.enforceEspecialidad || ev.specialtyMatch;
    if (!ok4Tit) continue;
    step3Especialidad++;
    stepCvKeywords++;

    const ok5Master = !flags.enforceMaster || ev.passesMaster;
    if (!ok5Master) continue;
    step4Master++;

    const ok5Deca = !flags.enforceDeca || ev.passesDeca;
    if (!ok5Deca) continue;
    step5Deca++;

    const ok6Idiomas = !flags.enforceIdiomas || ev.passesIdiomas;
    if (!ok6Idiomas) continue;
    step6Idiomas++;

    const okExp = !flags.enforceExperiencia || ev.passesExperiencia;
    if (okExp) afterExperiencia++;
  }

  return {
    total: evaluations.length,
    step1Zona,
    step2ZonaResidencia,
    stepPasRole,
    step2Etapa,
    step3Especialidad,
    stepCvKeywords,
    step4Master,
    step5Deca,
    step6Idiomas,
    afterExperiencia,
  };
}
