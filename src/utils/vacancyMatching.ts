import { Candidate, CandidateDetailed, VacancyEtapa, VacancyItem } from '../types';
import { SchoolRecord } from '../data/settingsMock';
import { getCandidateDetails } from '../data/candidateDetailsMock';
import { autoHealCandidate } from '../services/canonicalCandidates';
import { resolveSchoolRecord, getSchoolsSettings } from './fundacionStorage';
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
  zoneLabel: string;
  vacancyZoneLabel: string;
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

export function matchesTargetSchoolDirectly(
  interestText: string,
  targetSchool?: SchoolRecord,
  vacancyCode?: string,
  vacancyName?: string
): boolean {
  const t = norm(interestText);
  if (!t) return false;

  const targetCode = norm(targetSchool?.codigo || vacancyCode);
  const targetName = norm(targetSchool?.nombre || vacancyName);
  const targetCity = norm(targetSchool?.ciudad);

  // Distinguish Sede Central (08) from Madrid Chamartín (09)
  const isSedeTarget = targetCode === '08' || (/sede central|fundacion consolacion|fundacion educativa/.test(targetName) && !/chamartin|ntra\.?\s*sra/.test(targetName));
  if (isSedeTarget) {
    return /sede central|sede consolacion|fundacion consolacion|fundacion educativa|col-cen-08|\bsede\b/.test(t);
  }

  const isMadridChamartin = targetCode === '09' || /chamartin|ntra\.?\s*sra/.test(targetName);
  if (isMadridChamartin) {
    if (/sede central|fundacion consolacion|fundacion educativa/.test(t) && !/chamartin|ntra/.test(t)) {
      return false;
    }
    return /chamartin|ntra\.?\s*sra|nuestra senora|\bmadrid\b/.test(t);
  }

  if (targetCity && targetCity.length >= 4) {
    // Handle common variants like Alcora/L'Alcora, Vila-real/Villarreal, Vinaròs/Vinaroz, Castellón/Castelló
    const cityVariants = [targetCity];
    if (targetCity.includes('alcora')) cityVariants.push('alcora', 'puertolas');
    if (targetCity.includes('vila-real')) cityVariants.push('vilareal', 'villarreal', 'vila-real');
    if (targetCity.includes('vinaros')) cityVariants.push('vinaros', 'vinaroz');
    if (targetCity.includes('castellon')) cityVariants.push('castellon', 'castello');
    if (targetCity.includes('ciutadella')) cityVariants.push('ciutadella', 'ciudadela', 'menorca');
    if (targetCity.includes('espinardo') || targetCity.includes('murcia')) cityVariants.push('espinardo', 'murcia');
    if (targetCity.includes('quintanar')) cityVariants.push('quintanar');
    if (targetCity.includes('villacanas')) cityVariants.push('villacanas');
    if (targetCity.includes('caravaca')) cityVariants.push('caravaca');
    if (targetCity.includes('benicarlo')) cityVariants.push('benicarlo');
    if (targetCity.includes('burriana')) cityVariants.push('burriana');
    if (targetCity.includes('nules')) cityVariants.push('nules');
    if (targetCity.includes('onda')) cityVariants.push('onda');
    if (targetCity.includes('reus')) cityVariants.push('reus');
    if (targetCity.includes('tortosa')) cityVariants.push('tortosa');
    if (targetCity.includes('zaragoza')) cityVariants.push('zaragoza');

    if (cityVariants.some((v) => t.includes(v))) return true;
  }

  if (targetName && targetName.length > 6 && t.includes(targetName)) return true;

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
  // PILAR 1: ZONA GEOGRÁFICA Y COLEGIOS DE INTERÉS DEL CURRÍCULUM
  // --------------------------------------------------------------------------
  const targetSchool = resolveSchoolRecord(vacancy.codigoColegio, vacancy.nombreColegio, schools);
  const vacancyZonaIds =
    vacancy.codigoColegio || vacancy.nombreColegio
      ? resolveZonaIdsFromStrings([
          targetSchool?.nombre || '',
          targetSchool?.ciudad || '',
          targetSchool?.provincia || '',
          targetSchool?.zona || '',
          vacancy.nombreColegio || '',
          vacancy.codigoColegio || '',
        ])
      : [];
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

  const declaredZonaIds = resolveZonaIdsFromStrings(rawInterests, '');
  const candCity = (healedDetailed.personal?.ciudad || healedSummary.city || '').trim();
  const candProvince = (healedDetailed.personal?.provincia || healedSummary.province || '').trim();
  const candResidence = [candCity, candProvince].filter(Boolean).join(', ');
  const residenceZonaIds = resolveZonaIdsFromStrings(
    [candCity, candProvince].filter(Boolean),
    [candCity, candProvince].filter(Boolean).join(' ')
  );

  let zoneStatus: ZoneMatchStatus = 'unspecified';
  let passesZona = false;
  let zoneLabel = 'Sin zona ni centros en CV';

  if (vacancyZonaIds.length === 0 && !targetSchool && !vacancy.codigoColegio && !vacancy.nombreColegio) {
    zoneStatus = 'no_vacancy_school';
    passesZona = true;
    zoneLabel = 'Vacante sin centro asignado aún';
  } else if (
    hasGlobalInterest ||
    rawInterests.some((interest) =>
      matchesTargetSchoolDirectly(interest, targetSchool, vacancy.codigoColegio, vacancy.nombreColegio)
    )
  ) {
    zoneStatus = 'exact_school';
    passesZona = true;
    zoneLabel = hasGlobalInterest
      ? 'Disponibilidad en toda la red'
      : 'Solicita este colegio en su CV';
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
        ? `CV postula a: ${formatZonaList(declaredZonaIds)}`
        : `CV postula a otros centros (${rawInterests[0]})`;
  } else if (
    (residenceZonaIds.length > 0 && vacancyZonaIds.some((z) => residenceZonaIds.includes(z))) ||
    (targetSchool?.provincia &&
      candProvince &&
      norm(candProvince).includes(norm(targetSchool.provincia))) ||
    (targetSchool?.ciudad && candCity && norm(candCity).includes(norm(targetSchool.ciudad)))
  ) {
    zoneStatus = 'residence_match';
    passesZona = true;
    zoneLabel = `Residencia en zona (${candResidence})`;
  } else if (candCity || candProvince) {
    zoneStatus = 'residence_mismatch';
    passesZona = false;
    zoneLabel = `Residencia en otra zona (${candResidence})`;
  }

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
  // Geography (max 3.0)
  if (zoneStatus === 'exact_school') weightedPoints += 3.0;
  else if (zoneStatus === 'zone_match') weightedPoints += 2.5;
  else if (zoneStatus === 'residence_match' || zoneStatus === 'no_vacancy_school') weightedPoints += 1.9;
  else weightedPoints += 0.2;

  // Titulacion & Specialty (max 3.0)
  if (etapaMatch && specialtyMatch) weightedPoints += 3.0;
  else if (etapaMatch || specialtyMatch) weightedPoints += 1.4;
  else weightedPoints += 0.2;

  // Experiencia (max 1.5)
  if (passesExperiencia) {
    weightedPoints += Math.min(1.5, 0.9 + candidateExperienceYears * 0.12);
  } else {
    weightedPoints += 0.3;
  }

  // Requisitos & Baremo (max 2.5)
  let reqPoints = 0;
  if (passesMaster) reqPoints += 0.5;
  if (passesDeca) reqPoints += 0.4;
  if (passesCatalan) reqPoints += 0.4;
  if (passesIngles) reqPoints += 0.4;
  reqPoints += (baremoScore / 10) * 0.8;
  weightedPoints += reqPoints;

  const matchScore = parseFloat(Math.min(10, Math.max(0.5, weightedPoints)).toFixed(1));
  const afinidad = Math.min(100, Math.round(matchScore * 10));

  return {
    candidate: healedSummary,
    detailed: healedDetailed,
    passesZona,
    zoneStatus,
    zoneLabel,
    vacancyZoneLabel,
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
        matchesTargetSchoolDirectly(colText, targetSchool, targetSchool.codigo, targetSchool.nombre)
      );
      if (!hasSchoolMatch) return false;
    }
  } else if (options.filterZonaId) {
    const effectiveZones =
      evalResult.candidateDeclaredZonaIds.length > 0
        ? evalResult.candidateDeclaredZonaIds
        : resolveZonaIdsFromStrings([evalResult.candidateResidence], evalResult.candidateResidence);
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
