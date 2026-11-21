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
} from './fundacionStorage';
import {
  resolveEtapasForCandidate,
  resolveMateriaKeysFromTexts,
  resolveZonaIdsFromStrings,
} from '../data/reportsMock';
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
  // Pilar 1: Zona geográfica y zonas/colegios de interés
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
  // Pilar 2: Titulación, etapa y especialidad
  passesTitulacion: boolean;
  etapaMatch: boolean;
  specialtyMatch: boolean;
  titulationLabel: string;
  candidateTitulacion: string;
  candidateEtapas: VacancyEtapa[];
  // Pilar 3: Experiencia y Requisitos
  passesExperiencia: boolean;
  candidateExperienceYears: number;
  requiredExperienceYears: number;
  passesMaster: boolean;
  hasMaster: boolean;
  masterLabel: string;
  passesDeca: boolean;
  hasDeca: boolean;
  passesCatalan: boolean;
  hasCatalan: boolean;
  catalanLevel: string;
  passesIngles: boolean;
  hasIngles: boolean;
  inglesLevel: string;
  passesRequisitos: boolean;
  // Resumen de criba y baremo
  passesAllCriba: boolean;
  failedReasons: string[];
  baremoScore: number;
  matchScore: number;
  afinidad: number;
}

export type ZonaCribaMode = 'zona_or_school' | 'exact_school_only';

export interface CribaFilterOptions {
  enforceZona: boolean;
  zonaMode?: ZonaCribaMode;
  filterZonaId?: string;
  filterSchoolId?: string;
  enforceTitulacion: boolean;
  enforceExperiencia: boolean;
  enforceRequisitos: boolean;
}

export const DEFAULT_CRIBA_OPTIONS: CribaFilterOptions = {
  enforceZona: true,
  zonaMode: 'zona_or_school',
  filterZonaId: '',
  filterSchoolId: '',
  enforceTitulacion: true,
  enforceExperiencia: true,
  enforceRequisitos: true,
};

function norm(s?: string): string {
  return (s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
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

function hasValidEnglishCredential(inglesRaw?: string, bilingualRaw?: string, tags: string[] = []): { hasIngles: boolean; level: string } {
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

export function compareCandidateEvaluations(
  a: CandidateVacancyEvaluation,
  b: CandidateVacancyEvaluation
): number {
  if (a.passesAllCriba !== b.passesAllCriba) {
    return a.passesAllCriba ? -1 : 1;
  }
  if (b.zonePriority !== a.zonePriority) {
    return b.zonePriority - a.zonePriority;
  }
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
  hasIngles: boolean
): boolean {
  const subjectRaw =
    vacancy.etapa === 'PAS'
      ? vacancy.subcategoriaPas || vacancy.nombreAsignatura || vacancy.puestoVacante
      : vacancy.nombreAsignatura || vacancy.puestoVacante;

  const subjNorm = norm(subjectRaw);
  if (!subjNorm || subjNorm === 'sin especificar') return true;

  // 1. Specific domain rules for canonical school subjects
  if (/matematic/.test(subjNorm)) {
    return /matematic|estadistic|fisic|ingenier|arquitect|\bstem\b|actuar|econom/.test(allEduTextNorm);
  }
  if (/fisica y quimica|fisic|quimic/.test(subjNorm)) {
    return /fisic|quimic|ingenier|bioquim|farmac|materiales|ciencias/.test(allEduTextNorm);
  }
  if (/biologia|geologia|ciencias naturales|naturales/.test(subjNorm)) {
    return /biolog|geolog|ambient|bioquim|sanidad|enfermer|farmac|veterin|nutricion|naturales/.test(allEduTextNorm);
  }
  if (/tecnologia|digitalizacion|robotica/.test(subjNorm)) {
    return /tecnolog|ingenier|informatic|industrial|telecom|arquitect|robotic|electron/.test(allEduTextNorm);
  }
  if (/informatica|computacion/.test(subjNorm)) {
    return /informatic|computac|software|sistemas|telecom|ingenier|datos/.test(allEduTextNorm);
  }
  if (/lengua castellana|literatura/.test(subjNorm)) {
    return /filologia hisp|hispanica|lengua|literatura|humanidades|periodismo|comunicacion|espanol/.test(allEduTextNorm);
  }
  if (/lengua catalana|valenciano/.test(subjNorm)) {
    return /catalan|valenciano|filologia catalana|capacitacio/.test(allEduTextNorm);
  }
  if (/geografia e historia|historia|ciencias sociales/.test(subjNorm)) {
    return /historia|geografia|humanidades|arte|sociolog|politica|arqueolog|clasic/.test(allEduTextNorm);
  }
  if (/filosofia/.test(subjNorm)) {
    return /filosof|humanidades|etica|teolog/.test(allEduTextNorm);
  }
  if (/economia|empresa/.test(subjNorm)) {
    return /econom|\bade\b|administracion y direccion|finanz|empresarial|comercio|contab/.test(allEduTextNorm);
  }
  if (/ingles|english/.test(subjNorm)) {
    return (
      /ingles|english|filologia inglesa|estudios ingleses|traduccion|mencion ingles|lenguas modernas|bilingu/.test(
        allEduTextNorm
      ) ||
      (hasIngles && (vacancy.etapa === 'INF' || vacancy.etapa === 'PRIM' || vacancy.etapa === 'AULA_03'))
    );
  }
  if (/frances/.test(subjNorm)) {
    return /frances|francais|filologia francesa|traduccion|lenguas modernas/.test(allEduTextNorm);
  }
  if (/educacion fisica/.test(subjNorm)) {
    return /educacion fisica|cafyd|ccafd|inef|actividad fisica|deporte|mencion.*fisica/.test(allEduTextNorm);
  }
  if (/musica/.test(subjNorm)) {
    return /music|conservatorio|magisterio.*music/.test(allEduTextNorm);
  }
  if (/dibujo|artes plasticas|plastica|visual/.test(subjNorm)) {
    return /bellas artes|dibujo|diseno|arquitect|audiovisual|plastica|artes/.test(allEduTextNorm);
  }
  if (/religion/.test(subjNorm)) {
    return /religion|teologia|ciencias religiosas|\bdeca\b/.test(allEduTextNorm);
  }
  if (/pedagogia terapeutica|\bpt\b|audicion y lenguaje|\bal\b|educacion especial/.test(subjNorm)) {
    return /pedagogia terapeutica|\bpt\b|audicion y lenguaje|\bal\b|logoped|educacion especial|psicopedagog|pedagog/.test(
      allEduTextNorm
    );
  }
  if (/orientacion/.test(subjNorm)) {
    return /orientacion|psicolog|psicopedagog|pedagog/.test(allEduTextNorm);
  }
  if (/tutoria|generalista|educacion infantil|educacion primaria/.test(subjNorm)) {
    return /infantil|primaria|magisterio|maestro|pedagog/.test(allEduTextNorm);
  }

  // PAS subcategories
  if (/secretaria|administracion/.test(subjNorm)) {
    return /pas|administrac|secretar|finanz|contab|\bade\b|gestion|oficina|auxiliar/.test(allEduTextNorm);
  }
  if (/recepcion|conserjeria|atencion/.test(subjNorm)) {
    return /pas|recepc|conserj|atencion|secretar|administrac|auxiliar|turismo/.test(allEduTextNorm);
  }
  if (/mantenimiento|servicios generales|limpieza|comedor|cocina/.test(subjNorm)) {
    return /pas|mantenim|electric|fontan|servicios|limp|cocin|comedor|hosteleria|auxiliar/.test(
      allEduTextNorm
    );
  }
  if (/tecnico it|sistemas/.test(subjNorm)) {
    return /informatic|sistemas|tecnic|redes|soporte|teleco/.test(allEduTextNorm);
  }

  // 2. Fallback: exact keyword or canonical materia cluster overlap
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

  // Only accept broad cluster match if candidate ALSO matches the stage
  return vacMateriaKeys.some((k) => candMateriaKeys.includes(k)) && (
    !vacancy.etapa || candEtapas.includes(vacancy.etapa as VacancyEtapa)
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
  // PILAR 1: COLEGIO, UBICACIÓN Y ZONA GEOGRÁFICA VS ELECCIÓN DEL CANDIDATO
  // --------------------------------------------------------------------------
  const targetSchool = resolveSchoolRecord(vacancy.codigoColegio, vacancy.nombreColegio, schools);

  // Resolver la zona oficial de la vacante sin contaminar Sede Central (08) con Madrid Zona Centro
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

  // Resolver escuelas concretas elegidas por el candidato y derivar sus zonas desde Ajustes + texto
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
  // Solo coincidencias directas de localidad/provincia (sin expandir Valencia->Castellón ni Barcelona->Tarragona)
  const residenceZonaIds = resolveZonaIdsFromStrings(
    [candCity, candProvince].filter(Boolean),
    ''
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
  } else if (rawInterests.length > 0) {
    // El candidato indicó colegios/zonas concretos y NO incluyen este colegio ni su zona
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
  // PILAR 2: TITULACIÓN, ETAPA EDUCATIVA Y ESPECIALIDAD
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
  const allEduTextNorm = norm(
    [
      tit1,
      tit2,
      masterStr,
      healedSummary.education,
      healedSummary.specialty,
      healedSummary.department,
      vacanteEsp,
      ...(healedDetailed.postulaA?.nivelesEducativos || []),
      ...(healedSummary.tags || []),
    ].join(' | ')
  );

  // Check English and Catalan first so they can inform specialist matching too
  const engCheck = hasValidEnglishCredential(
    healedDetailed.titulacion?.idiomas?.ingles,
    healedSummary.bilingualLevel,
    healedSummary.tags || []
  );

  const catRaw = cleanLanguageLevel(healedDetailed.titulacion?.idiomas?.catalan);
  const hasCatalanTag = (healedSummary.tags || []).some((t) => /catal[aá]n/i.test(t));
  const hasCatalan = Boolean(catRaw || hasCatalanTag);
  const catalanLevel = catRaw || (hasCatalanTag ? 'Acreditado' : '');

  const hasDeca =
    Boolean(healedDetailed.titulacion?.master?.deca) ||
    (healedSummary.tags || []).some((t) => /\bdeca\b/i.test(t));

  let etapaMatch = true;
  const vacEtapa = (vacancy.etapa || '') as VacancyEtapa | '';
  if (vacEtapa === 'AULA_03') {
    etapaMatch =
      /0-3|aula infantil|infantil/.test(declaredNivelesNorm) ||
      Boolean(healedDetailed.titulacion?.especialidades?.infantil) ||
      /infantil|0-3|0-6|puericult/.test(degreeTextNorm);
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
    const onlyInfantil =
      /infantil/.test(degreeTextNorm) &&
      !/secundaria|bachillerato|eso|filolog|matematic|fisic|quimic|biolog|historia|ingenier|psicolog|cafyd|bellas artes|econom|informatic/.test(
        degreeTextNorm
      ) &&
      !/secundaria|bachillerato|eso|orientacion/.test(declaredNivelesNorm);

    etapaMatch =
      !onlyInfantil &&
      (/secundaria|bachillerato|\beso\b|orientacion/.test(declaredNivelesNorm) ||
        /licenciad|grado|ingenier|filolog|matematic|fisic|quimic|biolog|geolog|historia|geograf|filosof|econom|\bade\b|psicolog|cafyd|informatic|bellas artes|traduccion|master.*profesorado|\bcap\b/.test(
          allEduTextNorm
        ));
  } else if (vacEtapa === 'CFGM' || vacEtapa === 'FP') {
    etapaMatch =
      /\bfp\b|formacion profesional|cfgm|ciclo|secundaria|bachillerato/.test(declaredNivelesNorm) ||
      /fp|ciclo|tecnic|sanidad|enfermer|farmac|auxiliar|administrac|informatic|ingenier|econom|\bade\b|biolog|quimic|matematic/.test(
        allEduTextNorm
      );
  } else if (vacEtapa === 'PAS') {
    etapaMatch =
      /\bpas\b|administracion/.test(declaredNivelesNorm) ||
      /\bpas\b|administrac|secretar|recepc|mantenim|conserj|limp|cocin|comedor|contab|finanz|\bade\b|rrhh|auxiliar/.test(
        allEduTextNorm
      );
  }

  const candMateriaKeys = resolveMateriaKeysFromTexts(
    [
      healedSummary.specialty,
      healedSummary.education,
      tit1,
      tit2,
      masterStr,
      vacanteEsp,
      healedSummary.department,
    ],
    candEtapas
  );

  const specialtyMatch = evaluateSpecialtyMatch(
    vacancy,
    allEduTextNorm,
    degreeTextNorm,
    candMateriaKeys,
    candEtapas,
    engCheck.hasIngles
  );

  const passesTitulacion = etapaMatch && specialtyMatch;
  const candidateTitulacion = tit1 || healedSummary.education || healedSummary.specialty || 'Sin titulación registrada';
  let titulationLabel = 'Cumple titulación y etapa';
  if (!etapaMatch && !specialtyMatch) {
    titulationLabel = 'No coincide etapa ni especialidad';
  } else if (!etapaMatch) {
    titulationLabel = `Etapa CV (${candEtapas.join('/')}) distinta a ${vacEtapa}`;
  } else if (!specialtyMatch) {
    titulationLabel = `Titulación no afín a ${vacancy.nombreAsignatura || vacancy.subcategoriaPas || vacancy.puestoVacante}`;
  }

  // --------------------------------------------------------------------------
  // PILAR 3: EXPERIENCIA Y REQUISITOS (Máster, DECA, Catalán, Inglés)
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

  const hasMaster =
    (!isNegativeOrEmpty(masterStr) && masterStr.length > 2) ||
    /master.*profesorado|master.*formacion.*profesor|\bcap\b|habilitacion docente|\bmaes\b/.test(
      allEduTextNorm
    );
  const masterLabel = !isNegativeOrEmpty(masterStr)
    ? masterStr
    : hasMaster
    ? 'Máster/CAP detectado'
    : 'Sin Máster/CAP';

  const passesMaster = !vacancy.requiereMasterHabilitacion || hasMaster;
  const passesDeca = !vacancy.requiereDeca || hasDeca;
  const passesCatalan = !vacancy.requiereCatalan || hasCatalan;
  const passesIngles = !vacancy.requiereIngles || engCheck.hasIngles;
  const passesRequisitos = passesMaster && passesDeca && passesCatalan && passesIngles;

  // --------------------------------------------------------------------------
  // RESULTADO GLOBAL Y PUNTUACIÓN COMBINADA
  // --------------------------------------------------------------------------
  const failedReasons: string[] = [];
  if (!passesZona) failedReasons.push(`Zona/Interés: ${zoneLabel}`);
  if (!passesTitulacion) failedReasons.push(`Titulación: ${titulationLabel}`);
  if (!passesExperiencia) {
    failedReasons.push(`Experiencia: ${candidateExperienceYears}a < ${requiredExperienceYears}a req.`);
  }
  if (!passesMaster) failedReasons.push('Falta Máster / Habilitación docente');
  if (!passesDeca) failedReasons.push('Falta DECA requerida');
  if (!passesCatalan) failedReasons.push('Falta Catalán requerido');
  if (!passesIngles) failedReasons.push('Falta Inglés requerido');

  const passesAllCriba =
    passesZona && passesTitulacion && passesExperiencia && passesRequisitos;

  const tipoPuesto = vacEtapa === 'PAS' ? 'pas' : 'docente';
  const autoVal = buildValoracionAutomatica(healedDetailed, tipoPuesto);
  const baremoScore = autoVal.puntuacionGlobal;

  let weightedPoints = 0;
  // Geography (max 3.5): clear separation between exact school > same zone > residence > mismatch
  if (zoneStatus === 'exact_school') weightedPoints += 3.5;
  else if (zoneStatus === 'zone_match') weightedPoints += 2.3;
  else if (zoneStatus === 'residence_match' || zoneStatus === 'no_vacancy_school') weightedPoints += 1.2;
  else weightedPoints += 0.0;

  // Titulacion & Specialty (max 3.0)
  if (etapaMatch && specialtyMatch) weightedPoints += 3.0;
  else if (etapaMatch || specialtyMatch) weightedPoints += 1.4;
  else weightedPoints += 0.1;

  // Experiencia (max 1.5)
  if (passesExperiencia) {
    weightedPoints += Math.min(1.5, 0.9 + candidateExperienceYears * 0.12);
  } else {
    weightedPoints += 0.2;
  }

  // Requisitos & Baremo (max 2.0)
  let reqPoints = 0;
  if (passesMaster) reqPoints += 0.35;
  if (passesDeca) reqPoints += 0.3;
  if (passesCatalan) reqPoints += 0.3;
  if (passesIngles) reqPoints += 0.3;
  reqPoints += (baremoScore / 10) * 0.75;
  weightedPoints += reqPoints;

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
    passesTitulacion,
    etapaMatch,
    specialtyMatch,
    titulationLabel,
    candidateTitulacion,
    candidateEtapas: candEtapas,
    passesExperiencia,
    candidateExperienceYears,
    requiredExperienceYears,
    passesMaster,
    hasMaster,
    masterLabel,
    passesDeca,
    hasDeca,
    passesCatalan,
    hasCatalan,
    catalanLevel,
    passesIngles,
    hasIngles: engCheck.hasIngles,
    inglesLevel: engCheck.level,
    passesRequisitos,
    passesAllCriba,
    failedReasons,
    baremoScore,
    matchScore,
    afinidad,
  };
}

export function matchesCribaOptions(
  evalResult: CandidateVacancyEvaluation,
  options: CribaFilterOptions,
  schoolsList?: SchoolRecord[]
): boolean {
  const schools = schoolsList && schoolsList.length > 0 ? schoolsList : getSchoolsSettings();

  if (options.filterSchoolId) {
    const targetSchool = schools.find((s) => s.id === options.filterSchoolId);
    if (targetSchool) {
      const hasSchoolMatch = evalResult.candidateInterestSchools.some((colText) =>
        matchesTargetSchoolDirectly(colText, targetSchool, targetSchool.codigo, targetSchool.nombre, schools)
      );
      if (!hasSchoolMatch) return false;
    }
  } else if (options.filterZonaId) {
    const effectiveZones =
      evalResult.candidateDeclaredZonaIds.length > 0
        ? evalResult.candidateDeclaredZonaIds
        : resolveZonaIdsFromStrings([evalResult.candidateResidence], '');
    if (!effectiveZones.includes(options.filterZonaId)) return false;
  } else if (options.enforceZona) {
    if (!evalResult.passesZona) return false;
    if (options.zonaMode === 'exact_school_only' && evalResult.zoneStatus !== 'exact_school') {
      return false;
    }
  }

  if (options.enforceTitulacion && !evalResult.passesTitulacion) return false;
  if (options.enforceExperiencia && !evalResult.passesExperiencia) return false;
  if (options.enforceRequisitos && !evalResult.passesRequisitos) return false;
  return true;
}
