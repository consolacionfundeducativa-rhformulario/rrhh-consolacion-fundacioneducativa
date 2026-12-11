import React, { useMemo, useState, useEffect } from 'react';
import {
  X,
  Briefcase,
  Calendar,
  CalendarPlus,
  School,
  Building,
  GraduationCap,
  Layers,
  FileText,
  CheckCircle,
  HelpCircle,
  Save,
  Share2,
  Download,
  AlertCircle,
  Users,
  Search,
  Plus,
  Clock,
  Flame,
  Check,
  UserCheck,
  ChevronRight,
  Sparkles,
  UserPlus,
  Trash2,
  ExternalLink,
  Award,
  Filter,
  CheckSquare,
  Square,
  MapPin,
  ShieldCheck,
  AlertTriangle,
  Printer,
  FileSpreadsheet,
  Navigation,
  Maximize2,
  Minimize2
} from 'lucide-react';
import { VacancyItem, VacancyStatus, VacancyEtapa, VacancyPriority, ThemeConfig, Candidate, CandidateDetailed, CribaReturnContext } from '../../types';
import {
  ASIGNATURAS_CATALOGO,
  SUBCATEGORIAS_PAS,
  MOTIVOS_VACANTE,
  MOTIVOS_COBERTURA,
  CANALES_RECLUTAMIENTO,
  VACANCY_STATUS_CONFIG,
  PRIORIDADES_CONFIG
} from '../../data/vacanciesMock';
import { SchoolRecord } from '../../data/settingsMock';
import {
  getSchoolsSettings,
  resolveSchoolRecord,
  getActiveDropdownOptions,
  getActiveExaminadoresItems,
  registerCustomAsignaturaIfMissing,
  markDropdownsSynced,
} from '../../utils/fundacionStorage';
import { saveDropdownsSettingsRemote } from '../../services/supabaseData';
import { isSupabaseConfigured } from '../../services/supabase';
import {
  buildVacancyRegistrationNumber,
  formatVacancyCourseCode,
  getAcademicCourseLabelFromCode,
} from '../../utils/vacancyCode';
import {
  CribaFilterOptions,
  DEFAULT_CRIBA_OPTIONS,
  compareCandidateEvaluations,
  computeCribaFunnelStats,
  evaluateCandidateForVacancy,
  getDefaultCribaOptionsForVacancy,
  getVacancyEtapas,
  isNonTeachingVacancy,
  isPerfilesYPasText,
  isPerfilesYPasVacancy,
  matchesCribaOptions,
  resolveEffectiveCribaFlags,
} from '../../utils/vacancyMatching';
import {
  authenticateGoogleDrive,
  indexCandidateDriveCvPdfs,
} from '../../services/googleDrive';
import { getWorkspaceAccessToken } from '../../services/firebaseAuth';
import {
  compareCandidateRegistrationDateDesc,
  dedupeCandidatesById,
  sortCandidatesByRegistrationDateDesc,
} from '../../utils/candidateDateSort';
import { TAXONOMY_ZONAS } from '../../data/reportsMock';
import { VacancyFichaPrintModal } from './VacancyFichaPrintModal';
import { VacancyCribaPrintModal, exportCribaToSpreadsheet } from './VacancyCribaPrintModal';
import { CandidateColegiosInteresBadge } from './CandidateColegiosInteresBadge';

type VacancyFormState = Omit<VacancyItem, 'etapa' | 'prioridad'> & {
  etapa: VacancyEtapa | '';
  prioridad: VacancyPriority | '';
};

const COURSE_OPTIONS = [
  { code: '2526', label: '2025/26' },
  { code: '2627', label: '2026/27' },
  { code: '2728', label: '2027/28' },
];

const NO_DOCENTE_KEYWORD_SUGGESTIONS = [
  'mantenimiento',
  'administración',
  'contabilidad',
  'recepción',
  'conserjería',
  'limpieza',
  'cocina',
  'comedor',
  'monitor',
  'vetlladora',
  'enfermería',
  'informática',
];

const DOCENTE_ETAPA_OPTIONS: Array<{ id: VacancyEtapa; label: string; shortLabel: string }> = [
  { id: 'AULA_03', label: 'Aula Infantil (0-3)', shortLabel: '0-3' },
  { id: 'INF', label: 'Educación Infantil (INF)', shortLabel: 'INF' },
  { id: 'PRIM', label: 'Educación Primaria (PRIM)', shortLabel: 'PRIM' },
  { id: 'SEC', label: 'Educación Secundaria (SEC)', shortLabel: 'SEC' },
  { id: 'BACH', label: 'Bachillerato (BACH)', shortLabel: 'BACH' },
  { id: 'CFGM', label: 'Ciclos Form. Grado Medio (CFGM)', shortLabel: 'CFGM' },
  { id: 'FP', label: 'Formación Profesional (FP)', shortLabel: 'FP' },
];

const TITULACION_SUGGESTIONS: string[] = [
  'Grado en Educación Infantil',
  'Grado en Educación Primaria',
  'Grado en Educación Primaria (Mención Inglés)',
  'Grado en Educación Primaria (Mención Educación Física)',
  'Grado en Educación Primaria (Mención Música)',
  'Grado en Pedagogía Terapéutica / Educación Especial',
  'Grado en Audición y Lenguaje / Logopedia',
  'Grado en Psicología',
  'Grado en Pedagogía / Psicopedagogía',
  'Grado en Matemáticas',
  'Grado en Física',
  'Grado en Química',
  'Grado en Biología',
  'Grado en Ciencias Ambientales / Geología',
  'Grado en Lengua y Literatura Españolas / Filología Hispánica',
  'Grado en Estudios Ingleses / Filología Inglesa',
  'Grado en Filología Catalana / Valenciana',
  'Grado en Estudios Franceses / Filología Francesa',
  'Grado en Traducción e Interpretación',
  'Grado en Historia / Geografía e Historia',
  'Grado en Filosofía / Humanidades',
  'Grado en Ciencias de la Actividad Física y del Deporte (CAFYD)',
  'Grado en Bellas Artes / Diseño',
  'Grado en Música / Título Superior de Conservatorio',
  'Grado en Ingeniería Informática / Telecomunicaciones',
  'Grado en Ingeniería Industrial / Tecnología',
  'Grado en Economía / ADE',
  'Grado en Derecho',
  'Grado en Enfermería / Farmacia',
  'Técnico Superior en Educación Infantil',
];

/** Filas de la criba que se pintan de cada vez. */
const CRIBA_ROW_BATCH = 50;

interface VacancyFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (vacancy: VacancyItem) => void;
  onViewLinkedCandidates?: (vacancy: VacancyItem) => void;
  vacancyToEdit?: VacancyItem | null;
  vacancyMode?: 'docente' | 'no_docente';
  theme: ThemeConfig;
  nextRegistrationNumber: string;
  existingVacancies?: VacancyItem[];
  academicYear?: string;
  availableCandidates?: Candidate[];
  candidateDetailedMap?: Record<string, CandidateDetailed>;
  onCandidateDetailedUpdated?: (candidate: Candidate, updatedDetailed: CandidateDetailed) => Promise<void> | void;
  onEnsureAllCandidateDetails?: () => Promise<Record<string, CandidateDetailed>>;
  isLoadingAllDetails?: boolean;
  onOpenCandidateProfile?: (candidateId: string, cribaContext?: CribaReturnContext) => void;
  onScheduleCandidateEvent?: (
    candidate: Candidate,
    vacancyContext: {
      numRegistro: string;
      puestoVacante: string;
      codigoColegio?: string;
      nombreColegio?: string;
      responsableSeleccion?: string;
    }
  ) => void;
  initialCribaState?: Partial<CribaReturnContext> | null;
}

export const VacancyFormModal: React.FC<VacancyFormModalProps> = ({
  isOpen,
  onClose,
  onSave,
  onViewLinkedCandidates,
  vacancyToEdit,
  vacancyMode = 'docente',
  theme,
  nextRegistrationNumber,
  existingVacancies = [],
  academicYear,
  availableCandidates,
  candidateDetailedMap,
  onCandidateDetailedUpdated,
  onEnsureAllCandidateDetails,
  isLoadingAllDetails = false,
  onOpenCandidateProfile,
  onScheduleCandidateEvent,
  initialCribaState,
}) => {
  const [schools, setSchools] = useState<SchoolRecord[]>(() =>
    [...getSchoolsSettings()].sort((a, b) => (a.codigo || '').localeCompare(b.codigo || '', undefined, { numeric: true }))
  );

  useEffect(() => {
    const syncSchools = () => {
      const next = [...getSchoolsSettings()].sort((a, b) =>
        (a.codigo || '').localeCompare(b.codigo || '', undefined, { numeric: true })
      );
      setSchools(next);
    };
    syncSchools();
    window.addEventListener('schools_settings_changed', syncSchools);
    return () => window.removeEventListener('schools_settings_changed', syncSchools);
  }, [isOpen]);

  const initialDate = new Date().toISOString().split('T')[0];
  const defaultCourseCode = formatVacancyCourseCode(academicYear || initialDate);
  const initialIsNoDocente = vacancyMode === 'no_docente' || isNonTeachingVacancy(vacancyToEdit);
  const [isFullScreen, setIsFullScreen] = useState(true);

  // Form State (sin valores inventados al crear una vacante nueva)
  const [cursoCodigo, setCursoCodigo] = useState<string>(defaultCourseCode);
  const [formData, setFormData] = useState<VacancyFormState>({
    id: '',
    numRegistro: nextRegistrationNumber,
    fechaRegistro: initialDate,
    codigoColegio: '',
    nombreColegio: '',
    puestoVacante: '',
    vacancyCategory: initialIsNoDocente ? 'no_docente' : 'docente',
    etapa: initialIsNoDocente ? 'PAS' : '',
    etapas: initialIsNoDocente ? ['PAS'] : [],
    subcategoriaPas: '',
    nombreAsignatura: '',
    primeraTitulacion: '',
    segundaTitulacion: '',
    ordenProximidadGeografica: false,
    keywordsCv: '',
    requiereMasterHabilitacion: false,
    requiereDeca: false,
    requiereCatalan: false,
    requiereIngles: false,
    requiereFrances: false,
    experienciaMinima: 0,
    motivoVacante: '',
    motivoCobertura: '',
    canalReclutamiento: '',
    estadoProceso: 'Abierta',
    prioridad: '',
    responsableSeleccion: '',
    totalCandidatos: 0,
    plazas: 1,
    publicada: true,
    fechaLimite: '',
    observaciones: '',
    candidateIds: [],
  });

  const [colegioSearch, setColegioSearch] = useState('');
  const [isCustomAsignatura, setIsCustomAsignatura] = useState(false);
  const [customAsignaturaText, setCustomAsignaturaText] = useState('');
  const [saveCustomAsignaturaToCatalog, setSaveCustomAsignaturaToCatalog] = useState(true);
  const [isFichaPrintOpen, setIsFichaPrintOpen] = useState(false);
  const [isCribaPrintOpen, setIsCribaPrintOpen] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isScanningPdfs, setIsScanningPdfs] = useState(false);
  const [pdfScanProgress, setPdfScanProgress] = useState<string | null>(null);
  const [pdfScanNotice, setPdfScanNotice] = useState<string | null>(null);

  // Candidate Assignment State
  const candidatePool: Candidate[] = useMemo(
    () => dedupeCandidatesById(availableCandidates || []),
    [availableCandidates]
  );
  const [candidateSearchQuery, setCandidateSearchQuery] = useState(initialCribaState?.searchQuery ?? '');
  // Filas de la criba que se pintan: en tandas, para no montar miles de filas de golpe.
  const [criteriaRowLimit, setCriteriaRowLimit] = useState(CRIBA_ROW_BATCH);
  const [candidateTabFilter, setCandidateTabFilter] = useState<'all' | 'assigned' | 'recommended'>(
    initialCribaState?.candidateTabFilter ?? 'recommended'
  );
  const [cribaOptions, setCribaOptions] = useState<CribaFilterOptions>(() =>
    initialCribaState?.cribaOptions ||
    getDefaultCribaOptionsForVacancy(
      vacancyToEdit || (initialIsNoDocente ? { vacancyCategory: 'no_docente', etapa: 'PAS' } : null)
    )
  );
  const [isCandidateCatalogExpanded, setIsCandidateCatalogExpanded] = useState(
    initialCribaState?.isCatalogExpanded ?? true
  );
  const [dropdownsVersion, setDropdownsVersion] = useState(0);

  useEffect(() => {
    if (isOpen && onEnsureAllCandidateDetails) {
      void onEnsureAllCandidateDetails();
    }
  }, [isOpen, onEnsureAllCandidateDetails]);

  useEffect(() => {
    if (!isOpen) {
      setIsCribaPrintOpen(false);
      setPdfScanNotice(null);
      setPdfScanProgress(null);
      return;
    }
    const modeSeed =
      vacancyToEdit ||
      (vacancyMode === 'no_docente' ? { vacancyCategory: 'no_docente' as const, etapa: 'PAS' as const } : null);
    const baseDefaults = getDefaultCribaOptionsForVacancy(modeSeed);
    const isPasEdit = isNonTeachingVacancy(modeSeed);
    if (
      initialCribaState &&
      (!initialCribaState.vacancyId || !vacancyToEdit || initialCribaState.vacancyId === vacancyToEdit.id)
    ) {
      setCandidateSearchQuery(initialCribaState.searchQuery ?? '');
      setCandidateTabFilter(initialCribaState.candidateTabFilter ?? 'recommended');
      if (initialCribaState.cribaOptions) {
        setCribaOptions(
          isPasEdit
            ? {
                ...initialCribaState.cribaOptions,
                enforceEtapa: false,
                enforceMaster: false,
                enforceDeca: false,
                enforceIdiomas: false,
                enforceTitulacion: false,
                enforceRequisitos: false,
                enforceCvKeywords: initialCribaState.cribaOptions.enforceCvKeywords ?? Boolean((vacancyToEdit?.keywordsCv || '').trim()),
                excludeDocentesInPas: initialCribaState.cribaOptions.excludeDocentesInPas ?? true,
              }
            : initialCribaState.cribaOptions
        );
      } else {
        setCribaOptions(baseDefaults);
      }
      setIsCandidateCatalogExpanded(initialCribaState.isCatalogExpanded ?? true);
    } else {
      setCandidateSearchQuery('');
      setCandidateTabFilter('recommended');
      setCribaOptions(baseDefaults);
      setIsCandidateCatalogExpanded(true);
    }
  }, [isOpen, vacancyToEdit?.id, vacancyMode, initialCribaState]);

  useEffect(() => {
    const syncAllSettings = () => setDropdownsVersion((v) => v + 1);
    if (isOpen) {
      syncAllSettings();
    }
    window.addEventListener('dropdowns_settings_changed', syncAllSettings);
    window.addEventListener('taxonomies_settings_changed', syncAllSettings);
    window.addEventListener('users_access_changed', syncAllSettings);
    window.addEventListener('schools_settings_changed', syncAllSettings);
    return () => {
      window.removeEventListener('dropdowns_settings_changed', syncAllSettings);
      window.removeEventListener('taxonomies_settings_changed', syncAllSettings);
      window.removeEventListener('users_access_changed', syncAllSettings);
      window.removeEventListener('schools_settings_changed', syncAllSettings);
    };
  }, [isOpen]);

  const asignaturasOptions = useMemo(
    () => getActiveDropdownOptions('asignaturas', ASIGNATURAS_CATALOGO),
    [dropdownsVersion]
  );
  const pasSubcategoriasOptions = useMemo(
    () => getActiveDropdownOptions('pasSubcategorias', SUBCATEGORIAS_PAS),
    [dropdownsVersion]
  );
  const motivosVacanteOptions = useMemo(
    () => getActiveDropdownOptions('motivosVacante', MOTIVOS_VACANTE),
    [dropdownsVersion]
  );
  const motivosCoberturaOptions = useMemo(
    () => getActiveDropdownOptions('motivosCobertura', MOTIVOS_COBERTURA),
    [dropdownsVersion]
  );
  const canalesReclutamientoOptions = useMemo(
    () => getActiveDropdownOptions('canalesReclutamiento', CANALES_RECLUTAMIENTO),
    [dropdownsVersion]
  );

  const normResponsableKey = (value: string): string =>
    (value || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, ' ')
      .trim();

  const buildKnownResponsables = (): Array<{ nombre: string; cargo: string }> => {
    const seen = new Set<string>();
    const options: Array<{ nombre: string; cargo: string }> = [];
    for (const item of getActiveExaminadoresItems()) {
      const nombre = (item.name || '').trim();
      if (!nombre) continue;
      const key = normResponsableKey(nombre);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      options.push({
        nombre,
        cargo: (item.notes || '').trim(),
      });
    }
    return options;
  };

  useEffect(() => {
    const currentSchools = [...getSchoolsSettings()].sort((a, b) =>
      (a.codigo || '').localeCompare(b.codigo || '', undefined, { numeric: true })
    );
    const todayIso = new Date().toISOString().split('T')[0];

    if (vacancyToEdit) {
      const matched = resolveSchoolRecord(
        vacancyToEdit.codigoColegio,
        vacancyToEdit.nombreColegio,
        currentSchools
      );
      const effectiveCode = matched ? matched.codigo : vacancyToEdit.codigoColegio;
      const parsedCourseMatch = (vacancyToEdit.numRegistro || '').match(/^col[^-]+-(\d{4})-/i);
      const resolvedCourse = parsedCourseMatch
        ? parsedCourseMatch[1]
        : formatVacancyCourseCode(academicYear || vacancyToEdit.fechaRegistro || todayIso);

      const isPasVac = isNonTeachingVacancy(vacancyToEdit) || vacancyMode === 'no_docente';
      const initialEtapas = isPasVac ? (['PAS'] as VacancyEtapa[]) : getVacancyEtapas(vacancyToEdit);
      setCursoCodigo(resolvedCourse);
      setFormData({
        ...vacancyToEdit,
        vacancyCategory: isPasVac ? 'no_docente' : 'docente',
        etapa: isPasVac ? 'PAS' : (initialEtapas[0] || vacancyToEdit.etapa || ''),
        etapas: initialEtapas,
        subcategoriaPas: isPasVac
          ? vacancyToEdit.subcategoriaPas || vacancyToEdit.nombreAsignatura || ''
          : vacancyToEdit.subcategoriaPas || '',
        primeraTitulacion: isPasVac ? '' : (vacancyToEdit.primeraTitulacion || ''),
        segundaTitulacion: isPasVac ? '' : (vacancyToEdit.segundaTitulacion || ''),
        ordenProximidadGeografica: Boolean(vacancyToEdit.ordenProximidadGeografica),
        keywordsCv: isPasVac ? vacancyToEdit.keywordsCv || '' : '',
        codigoColegio: effectiveCode,
        nombreColegio: matched
          ? `${matched.nombre} (${matched.ciudad})`
          : vacancyToEdit.nombreColegio,
        requiereMasterHabilitacion: isPasVac ? false : Boolean(vacancyToEdit.requiereMasterHabilitacion),
        requiereDeca: isPasVac ? false : Boolean(vacancyToEdit.requiereDeca),
        requiereCatalan: isPasVac ? false : Boolean(vacancyToEdit.requiereCatalan),
        requiereIngles: isPasVac ? false : Boolean(vacancyToEdit.requiereIngles),
        requiereFrances: isPasVac ? false : Boolean(vacancyToEdit.requiereFrances),
        candidateIds: vacancyToEdit.candidateIds || [],
        totalCandidatos: vacancyToEdit.candidateIds ? vacancyToEdit.candidateIds.length : (vacancyToEdit.totalCandidatos || 0),
      });

      const latestAsignaturas = getActiveDropdownOptions('asignaturas', ASIGNATURAS_CATALOGO);
      const latestPerfilesPas = getActiveDropdownOptions('pasSubcategorias', SUBCATEGORIAS_PAS);
      const isKnownAsig =
        latestAsignaturas.includes(vacancyToEdit.nombreAsignatura) ||
        latestPerfilesPas.includes(vacancyToEdit.nombreAsignatura);
      if (!isKnownAsig && vacancyToEdit.nombreAsignatura && !isPasVac) {
        setIsCustomAsignatura(true);
        setCustomAsignaturaText(vacancyToEdit.nombreAsignatura);
        setSaveCustomAsignaturaToCatalog(true);
      } else {
        setIsCustomAsignatura(false);
        setCustomAsignaturaText('');
        setSaveCustomAsignaturaToCatalog(true);
      }

      const knownResps = buildKnownResponsables();
      const resp = (vacancyToEdit.responsableSeleccion || '').trim();
      const matchedResp = resp
        ? knownResps.find((r) => normResponsableKey(r.nombre) === normResponsableKey(resp))
        : undefined;
      if (matchedResp && matchedResp.nombre !== resp) {
        setFormData((prev) => ({ ...prev, responsableSeleccion: matchedResp.nombre }));
      }
      setValidationError(null);
    } else {
      const freshCourseCode = formatVacancyCourseCode(academicYear || todayIso);
      const isNoDocenteNew = vacancyMode === 'no_docente';
      const initialReg = buildVacancyRegistrationNumber({
        codigoColegio: '',
        cursoOrDate: freshCourseCode,
        etapa: isNoDocenteNew ? 'PAS' : '',
        vacancyCategory: isNoDocenteNew ? 'no_docente' : 'docente',
        existingVacancies,
      });
      setCursoCodigo(freshCourseCode);
      setFormData({
        id: `vac-${Date.now()}`,
        numRegistro: initialReg,
        fechaRegistro: todayIso,
        codigoColegio: '',
        nombreColegio: '',
        puestoVacante: '',
        vacancyCategory: isNoDocenteNew ? 'no_docente' : 'docente',
        etapa: isNoDocenteNew ? 'PAS' : '',
        etapas: isNoDocenteNew ? ['PAS'] : [],
        subcategoriaPas: '',
        nombreAsignatura: '',
        primeraTitulacion: '',
        segundaTitulacion: '',
        ordenProximidadGeografica: false,
        keywordsCv: '',
        requiereMasterHabilitacion: false,
        requiereDeca: false,
        requiereCatalan: false,
        requiereIngles: false,
        requiereFrances: false,
        experienciaMinima: 0,
        motivoVacante: '',
        motivoCobertura: '',
        canalReclutamiento: '',
        estadoProceso: 'Abierta',
        prioridad: '',
        responsableSeleccion: '',
        totalCandidatos: 0,
        plazas: 1,
        publicada: true,
        fechaLimite: '',
        observaciones: '',
        candidateIds: [],
      });
      setIsCustomAsignatura(false);
      setCustomAsignaturaText('');
      setValidationError(null);
    }
  }, [vacancyToEdit, vacancyMode, isOpen]);

  const selectedFilterSchool = useMemo(
    () =>
      cribaOptions.filterSchoolId
        ? schools.find((s) => s.id === cribaOptions.filterSchoolId)
        : undefined,
    [cribaOptions.filterSchoolId, schools]
  );

  const effectiveVacancyForEval = useMemo(
    () => ({
      ...formData,
      ...(selectedFilterSchool
        ? {
            codigoColegio: selectedFilterSchool.codigo,
            nombreColegio: `${selectedFilterSchool.nombre} (${selectedFilterSchool.ciudad})`,
          }
        : {}),
    }),
    [
      formData.id,
      formData.codigoColegio,
      formData.nombreColegio,
      formData.etapa,
      formData.etapas,
      formData.vacancyCategory,
      formData.nombreAsignatura,
      formData.primeraTitulacion,
      formData.segundaTitulacion,
      formData.subcategoriaPas,
      formData.keywordsCv,
      formData.requiereMasterHabilitacion,
      formData.requiereDeca,
      formData.requiereCatalan,
      formData.requiereIngles,
      formData.requiereFrances,
      formData.experienciaMinima,
      formData.ordenProximidadGeografica,
      formData.candidateIds,
      selectedFilterSchool,
    ]
  );

  const deferredVacancyForEval = React.useDeferredValue(effectiveVacancyForEval);

  // La criba se calcula con la misma lista de centros que el Panel y la criba de la lista
  // (la de Ajustes, sin reordenar): mismos resultados y cachés compartidas. `schools`, ordenada
  // por código, queda para los desplegables. Se relee cuando Ajustes cambia los centros.
  const matchSchools = useMemo(() => getSchoolsSettings(), [schools]);

  // Evaluación completa de criba (Zona/Interés CV, Titulación/Etapa, Experiencia y Requisitos)
  // Debe ejecutarse antes de cualquier `return null` para mantener constante el orden de hooks en React.
  const candidateEvaluations = useMemo(() => {
    if (!isOpen) return [];
    const list = candidatePool.map((cand) =>
      evaluateCandidateForVacancy(cand, candidateDetailedMap?.[cand.id], deferredVacancyForEval, matchSchools)
    );
    list.sort((a, b) =>
      compareCandidateEvaluations(a, b, {
        sortByResidenceProximity: Boolean(cribaOptions.sortByResidenceProximity),
      })
    );
    return list;
  }, [
    isOpen,
    candidatePool,
    candidateDetailedMap,
    deferredVacancyForEval,
    matchSchools,
    cribaOptions.sortByResidenceProximity,
  ]);

  const evaluationById = useMemo(() => {
    const map = new Map<string, (typeof candidateEvaluations)[number]>();
    candidateEvaluations.forEach((ev) => map.set(ev.candidate.id, ev));
    return map;
  }, [candidateEvaluations]);

  // Al cambiar la vacante, los filtros o la búsqueda se vuelve a la primera tanda.
  useEffect(() => {
    setCriteriaRowLimit(CRIBA_ROW_BATCH);
  }, [isOpen, candidateEvaluations, cribaOptions, candidateTabFilter, candidateSearchQuery]);

  const funnelStats = useMemo(
    () => computeCribaFunnelStats(candidateEvaluations, cribaOptions, matchSchools),
    [candidateEvaluations, cribaOptions, matchSchools]
  );

  const targetVacancySchool = useMemo(
    () => selectedFilterSchool || resolveSchoolRecord(formData.codigoColegio, formData.nombreColegio, matchSchools),
    [selectedFilterSchool, formData.codigoColegio, formData.nombreColegio, matchSchools]
  );

  const isPasVacancy = vacancyMode === 'no_docente' || isNonTeachingVacancy(formData);

  const selectedDocenteEtapas: VacancyEtapa[] = useMemo(() => {
    if (isPasVacancy) return ['PAS'];
    const arr = Array.isArray(formData.etapas)
      ? formData.etapas.filter((e): e is VacancyEtapa => Boolean(e) && e !== 'PAS')
      : [];
    if (arr.length > 0) return Array.from(new Set(arr));
    if (formData.etapa && formData.etapa !== 'PAS') return [formData.etapa as VacancyEtapa];
    return [];
  }, [isPasVacancy, formData.etapas, formData.etapa]);

  const knownResponsables = useMemo(
    () => buildKnownResponsables(),
    [dropdownsVersion]
  );

  if (!isOpen) return null;

  const updateRegistrationCodeIfCreating = (nextState: VacancyFormState, nextCurso = cursoCodigo) => {
    if (vacancyToEdit) return nextState;
    const isNd = vacancyMode === 'no_docente' || nextState.vacancyCategory === 'no_docente' || nextState.etapa === 'PAS';
    return {
      ...nextState,
      numRegistro: buildVacancyRegistrationNumber({
        codigoColegio: nextState.codigoColegio,
        cursoOrDate: nextCurso,
        etapa: nextState.etapa,
        vacancyCategory: isNd ? 'no_docente' : 'docente',
        existingVacancies,
      }),
    };
  };

  const handleRegenerateRegistrationNumber = () => {
    const isNd = vacancyMode === 'no_docente' || formData.vacancyCategory === 'no_docente' || formData.etapa === 'PAS';
    const nextCode = buildVacancyRegistrationNumber({
      codigoColegio: formData.codigoColegio,
      cursoOrDate: cursoCodigo,
      etapa: formData.etapa,
      vacancyCategory: isNd ? 'no_docente' : 'docente',
      existingVacancies,
      excludeVacancyId: vacancyToEdit?.id,
    });
    setFormData((prev) => ({ ...prev, numRegistro: nextCode }));
  };

  const handleCursoChange = (newCurso: string) => {
    setCursoCodigo(newCurso);
    setFormData((prev) => updateRegistrationCodeIfCreating(prev, newCurso));
  };

  const handleColegioChange = (cod: string) => {
    const col = schools.find((c) => c.codigo === cod);
    setFormData((prev) => {
      const next: VacancyFormState = {
        ...prev,
        codigoColegio: cod,
        nombreColegio: col ? `${col.nombre} (${col.ciudad})` : '',
      };
      return updateRegistrationCodeIfCreating(next);
    });
  };

  const handleToggleEtapa = (targetEtapa: VacancyEtapa) => {
    setFormData((prev) => {
      const currentList = (
        Array.isArray(prev.etapas) && prev.etapas.length > 0
          ? prev.etapas
          : prev.etapa && prev.etapa !== 'PAS'
          ? [prev.etapa as VacancyEtapa]
          : []
      ).filter((e): e is VacancyEtapa => Boolean(e) && e !== 'PAS');

      const exists = currentList.includes(targetEtapa);
      const nextEtapas = exists
        ? currentList.filter((e) => e !== targetEtapa)
        : [...currentList, targetEtapa];
      const hadSecOrBach = currentList.some((e) => e === 'SEC' || e === 'BACH');
      const hasSecOrBach = nextEtapas.some((e) => e === 'SEC' || e === 'BACH');

      const nextMaster =
        !hadSecOrBach && hasSecOrBach
          ? true
          : hadSecOrBach && !hasSecOrBach
          ? false
          : prev.requiereMasterHabilitacion;

      const next: VacancyFormState = {
        ...prev,
        etapas: nextEtapas,
        etapa: nextEtapas[0] || '',
        requiereMasterHabilitacion: nextMaster,
        subcategoriaPas: '',
      };
      return updateRegistrationCodeIfCreating(next);
    });
  };

  const handleToggleOrdenProximidad = () => {
    const nextVal = !formData.ordenProximidadGeografica;
    setFormData((prev) => ({
      ...prev,
      ordenProximidadGeografica: nextVal,
    }));
    setCribaOptions((prev) => ({
      ...prev,
      sortByResidenceProximity: nextVal,
    }));
  };

  const handleAsignaturaChange = (asig: string) => {
    if (asig === '__custom__') {
      setIsCustomAsignatura(true);
      setFormData({ ...formData, nombreAsignatura: customAsignaturaText });
    } else {
      setIsCustomAsignatura(false);
      const isPasProfileOption =
        (pasSubcategoriasOptions.includes(asig) && !asignaturasOptions.includes(asig)) ||
        isPerfilesYPasText(asig);
      if (isPasProfileOption) {
        setFormData((prev) => {
          const next: VacancyFormState = {
            ...prev,
            etapa: 'PAS',
            subcategoriaPas: asig,
            nombreAsignatura: asig,
            requiereMasterHabilitacion: false,
            requiereDeca: false,
            requiereCatalan: false,
            requiereIngles: false,
            requiereFrances: false,
          };
          return updateRegistrationCodeIfCreating(next);
        });
        setCribaOptions(
          getDefaultCribaOptionsForVacancy({
            ...formData,
            etapa: 'PAS',
            subcategoriaPas: asig,
            nombreAsignatura: asig,
          })
        );
        return;
      }
      const isRel = /religi[oó]n/i.test(asig);
      const isCatVal = /valenciano|catal[aá]n/i.test(asig);
      const isIng = /ingl[eé]s/i.test(asig);
      const isFra = /franc[eé]s/i.test(asig);
      setFormData((prev) => ({
        ...prev,
        nombreAsignatura: asig,
        requiereDeca: isRel ? true : prev.requiereDeca,
        requiereCatalan: isCatVal ? true : prev.requiereCatalan,
        requiereIngles: isIng ? true : prev.requiereIngles,
        requiereFrances: isFra ? true : prev.requiereFrances,
      }));
    }
  };

  const handleCustomAsignaturaInput = (val: string) => {
    setCustomAsignaturaText(val);
    setFormData({ ...formData, nombreAsignatura: val });
  };

  const effectiveCribaFlags = resolveEffectiveCribaFlags(cribaOptions, isPasVacancy);

  const handleScanDriveCvPdfs = async () => {
    if (isScanningPdfs) return;
    setIsScanningPdfs(true);
    setPdfScanNotice(null);
    setPdfScanProgress('Preparando expedientes y conectando con Google Drive...');
    try {
      const hydratedMap = onEnsureAllCandidateDetails
        ? await onEnsureAllCandidateDetails()
        : candidateDetailedMap || {};
      let token = getWorkspaceAccessToken();
      if (!token) {
        token = await authenticateGoogleDrive();
      }
      const res = await indexCandidateDriveCvPdfs(
        candidatePool,
        hydratedMap,
        token,
        (current, total, candidateName) => {
          setPdfScanProgress(`Leyendo CV PDF ${current}/${total}: ${candidateName}`);
        }
      );

      const entries = Object.entries(res.extractedByCandidateId);
      if (onCandidateDetailedUpdated && entries.length > 0) {
        for (const [candId, info] of entries) {
          const cand = candidatePool.find((c) => c.id === candId);
          const det = hydratedMap?.[candId] || candidateDetailedMap?.[candId] || cand?.detailedData;
          if (!cand || !det) continue;
          const prevDocs = det.driveIndexedDocs || [];
          const nextDocs = [
            ...prevDocs.filter((d) => d.fileId !== info.fileId),
            {
              fileId: info.fileId,
              name: info.fileName,
              mimeType: 'application/pdf',
              webViewLink: info.webViewLink,
              textoExtraido: info.textoExtraido,
              indexedAt: new Date().toISOString(),
            },
          ];
          const updatedDet: CandidateDetailed = {
            ...det,
            personal: {
              ...det.personal,
              cvArchivo: det.personal?.cvArchivo || info.fileName,
              cvTextoExtraido: det.personal?.cvTextoExtraido || info.textoExtraido,
            },
            driveIndexedDocs: nextDocs,
          };
          await onCandidateDetailedUpdated(cand, updatedDet);
        }
      }

      setPdfScanNotice(
        res.scannedCount === 0
          ? 'Todos los candidatos con enlace PDF de Drive ya tienen su CV leído e indexado.'
          : `PDFs escaneados: ${res.scannedCount} · Textos extraídos y guardados: ${res.updatedCount}.`
      );
    } catch (err: any) {
      setPdfScanNotice(err?.message || 'No se pudieron leer los PDFs desde Google Drive.');
    } finally {
      setIsScanningPdfs(false);
      setPdfScanProgress(null);
    }
  };

  const toggleCribaStep = (
    key:
      | 'enforceZona'
      | 'enforceZonaResidencia'
      | 'enforceEtapa'
      | 'enforceEspecialidad'
      | 'enforceCvKeywords'
      | 'enforceMaster'
      | 'enforceIdiomas'
      | 'enforceExperiencia'
      | 'excludeDocentesInPas'
      | 'sortByResidenceProximity'
  ) => {
    if (key === 'sortByResidenceProximity') {
      const nextVal = !cribaOptions.sortByResidenceProximity;
      setCribaOptions((prev) => ({
        ...prev,
        sortByResidenceProximity: nextVal,
      }));
      setFormData((prev) => ({
        ...prev,
        ordenProximidadGeografica: nextVal,
      }));
      return;
    }
    setCribaOptions((prev) => {
      const resolved = resolveEffectiveCribaFlags(prev, isPasVacancy);
      const next: CribaFilterOptions = {
        ...prev,
        enforceZonaResidencia: resolved.enforceZonaResidencia,
        enforceEtapa: resolved.enforceEtapa,
        enforceEspecialidad: resolved.enforceEspecialidad,
        enforceCvKeywords: resolved.enforceCvKeywords,
        enforceMaster: resolved.enforceMaster,
        enforceDeca: false,
        enforceIdiomas: resolved.enforceIdiomas,
        excludeDocentesInPas: resolved.excludeDocentesInPas,
        [key]: !resolved[key],
      };
      next.enforceTitulacion = isPasVacancy
        ? false
        : Boolean(next.enforceEtapa && next.enforceEspecialidad);
      next.enforceRequisitos = isPasVacancy
        ? false
        : Boolean(next.enforceMaster && next.enforceIdiomas);
      return next;
    });
  };

  const assignedCandidateIds = Array.from(new Set(formData.candidateIds || []));
  const assignedCandidates = sortCandidatesByRegistrationDateDesc(
    candidatePool.filter((c) => assignedCandidateIds.includes(c.id))
  );

  const activeCribaEvaluations = candidateEvaluations.filter((ev) =>
    matchesCribaOptions(ev, cribaOptions, matchSchools)
  );

  const locationDropdownValue = cribaOptions.filterSchoolId
    ? `school:${cribaOptions.filterSchoolId}`
    : cribaOptions.filterZonaId
    ? `zona:${cribaOptions.filterZonaId}`
    : !cribaOptions.enforceZona
    ? 'any_location'
    : cribaOptions.zonaMode === 'exact_school_only'
    ? 'exact_school_only'
    : 'zona_or_school';

  const handleLocationDropdownChange = (val: string) => {
    if (val === 'zona_or_school') {
      setCribaOptions((prev) => ({
        ...prev,
        enforceZona: true,
        zonaMode: 'zona_or_school',
        filterZonaId: '',
        filterSchoolId: '',
      }));
    } else if (val === 'exact_school_only') {
      setCribaOptions((prev) => ({
        ...prev,
        enforceZona: true,
        zonaMode: 'exact_school_only',
        filterZonaId: '',
        filterSchoolId: '',
      }));
    } else if (val === 'any_location') {
      setCribaOptions((prev) => ({
        ...prev,
        enforceZona: false,
        zonaMode: 'zona_or_school',
        filterZonaId: '',
        filterSchoolId: '',
      }));
    } else if (val.startsWith('zona:')) {
      setCribaOptions((prev) => ({
        ...prev,
        enforceZona: true,
        zonaMode: 'zona_or_school',
        filterZonaId: val.slice(5),
        filterSchoolId: '',
      }));
    } else if (val.startsWith('school:')) {
      setCribaOptions((prev) => ({
        ...prev,
        enforceZona: true,
        zonaMode: 'zona_or_school',
        filterZonaId: '',
        filterSchoolId: val.slice(7),
      }));
    }
  };

  const filteredEvaluations = candidateEvaluations
    .filter((ev) => {
      const cand = ev.candidate;
      if (candidateSearchQuery.trim()) {
        const q = candidateSearchQuery.toLowerCase();
        const det = candidateDetailedMap?.[cand.id] || ev.detailed;
        const pdfTexts = [
          det?.personal?.cvTextoExtraido || '',
          det?.postulaA?.cvTextoExtraido || '',
          ...(det?.driveIndexedDocs || []).map((d) => `${d.name || ''} ${d.textoExtraido || ''}`),
        ].join(' ').toLowerCase();
        const matchName = cand.name.toLowerCase().includes(q);
        const matchSpec = cand.specialty.toLowerCase().includes(q);
        const matchEdu = ev.candidateTitulacion.toLowerCase().includes(q);
        const matchDept = cand.department.toLowerCase().includes(q);
        const matchCity = ev.candidateResidence.toLowerCase().includes(q);
        const matchInterests = ev.candidateInterestSchools.some((s) => s.toLowerCase().includes(q));
        const matchTags = (cand.tags || []).some((t) => t.toLowerCase().includes(q));
        const matchPdf = pdfTexts.includes(q);
        if (!matchName && !matchSpec && !matchEdu && !matchDept && !matchCity && !matchInterests && !matchTags && !matchPdf) {
          return false;
        }
      }
      if (candidateTabFilter === 'assigned') {
        return assignedCandidateIds.includes(cand.id);
      }
      if (candidateTabFilter === 'recommended') {
        return matchesCribaOptions(ev, cribaOptions, matchSchools);
      }
      return true;
    })
    .sort((a, b) =>
      candidateTabFilter === 'recommended'
        ? 0
        : compareCandidateRegistrationDateDesc(a.candidate, b.candidate)
    );

  const handleToggleCandidate = (candidateId: string) => {
    const current = formData.candidateIds || [];
    const next = current.includes(candidateId)
      ? current.filter((id) => id !== candidateId)
      : [...current, candidateId];
    setFormData({
      ...formData,
      candidateIds: next,
      totalCandidatos: next.length,
    });
  };

  const handleRemoveCandidate = (candidateId: string) => {
    const current = formData.candidateIds || [];
    const next = current.filter((id) => id !== candidateId);
    setFormData({
      ...formData,
      candidateIds: next,
      totalCandidatos: next.length,
    });
  };

  const handleAssignAllFiltered = () => {
    const currentSet = new Set(formData.candidateIds || []);
    filteredEvaluations.forEach((ev) => currentSet.add(ev.candidate.id));
    const next = Array.from(currentSet);
    setFormData({
      ...formData,
      candidateIds: next,
      totalCandidatos: next.length,
    });
  };

  const handleRemoveAllAssigned = () => {
    setFormData({
      ...formData,
      candidateIds: [],
      totalCandidatos: 0,
    });
  };

  const buildCurrentCribaContext = (): CribaReturnContext => ({
    vacancyId: formData.id || vacancyToEdit?.id || '',
    vacancyCode: formData.numRegistro,
    vacancyTitle: formData.puestoVacante,
    source: 'form-modal',
    returnNav: isPasVacancy ? 'vacantes-no-docentes' : 'vacantes',
    searchQuery: candidateSearchQuery,
    minAfinidad: 0,
    cribaOptions: {
      ...cribaOptions,
      enforceDeca: false,
      enforceTitulacion: Boolean(effectiveCribaFlags.enforceEtapa && effectiveCribaFlags.enforceEspecialidad),
      enforceRequisitos: Boolean(effectiveCribaFlags.enforceMaster && effectiveCribaFlags.enforceIdiomas),
    },
    candidateTabFilter,
    isCatalogExpanded: isCandidateCatalogExpanded,
  });

  const activeStepsSummary = (
    isPasVacancy
      ? [
          effectiveCribaFlags.enforceZona
            ? cribaOptions.filterSchoolId
              ? '1. Colegio concreto'
              : cribaOptions.filterZonaId
              ? `1. Zona (${TAXONOMY_ZONAS.find((z) => z.id === cribaOptions.filterZonaId)?.name || 'Seleccionada'})`
              : cribaOptions.zonaMode === 'exact_school_only'
              ? '1. Solo colegio vacante'
              : '1. Colegio / Zona'
            : null,
          effectiveCribaFlags.excludeDocentesInPas ? '2. Solo No Docentes' : null,
          effectiveCribaFlags.enforceCvKeywords
            ? `3. Palabras en CV (PDF): ${formData.keywordsCv || formData.subcategoriaPas || 'Activas'}`
            : null,
          effectiveCribaFlags.enforceExperiencia ? `Exp. ${formData.experienciaMinima || 0}+ años` : null,
          cribaOptions.sortByResidenceProximity ? 'Orden: Proximidad geográfica de residencia' : null,
          candidateTabFilter === 'assigned'
            ? 'Vista: Solo asignados'
            : candidateTabFilter === 'all'
            ? 'Vista: Todos los candidatos'
            : null,
        ]
      : [
          effectiveCribaFlags.enforceZona
            ? cribaOptions.filterSchoolId
              ? '1. Colegio concreto'
              : cribaOptions.filterZonaId
              ? `1. Zona (${TAXONOMY_ZONAS.find((z) => z.id === cribaOptions.filterZonaId)?.name || 'Seleccionada'})`
              : cribaOptions.zonaMode === 'exact_school_only'
              ? '1. Solo colegio vacante'
              : '1. Colegio'
            : null,
          effectiveCribaFlags.enforceZonaResidencia ? '2. Zona residencia' : null,
          effectiveCribaFlags.enforceEtapa ? '3. Etapa' : null,
          effectiveCribaFlags.enforceEspecialidad ? '4. Titulación' : null,
          effectiveCribaFlags.enforceMaster ? '5. Máster' : null,
          effectiveCribaFlags.enforceIdiomas ? '6. Idiomas' : null,
          effectiveCribaFlags.enforceExperiencia ? `Exp. ${formData.experienciaMinima || 0}+ años` : null,
          cribaOptions.sortByResidenceProximity ? 'Orden: Proximidad geográfica' : null,
          candidateTabFilter === 'assigned'
            ? 'Vista: Solo asignados'
            : candidateTabFilter === 'all'
            ? 'Vista: Todos los candidatos'
            : null,
        ]
  )
    .filter(Boolean)
    .join(' · ') || 'Sin filtros restrictivos';

  const handleAssignRecommended = () => {
    if (activeCribaEvaluations.length === 0) return;
    const currentSet = new Set(formData.candidateIds || []);
    activeCribaEvaluations.forEach((ev) => currentSet.add(ev.candidate.id));
    const next = Array.from(currentSet);
    setFormData({
      ...formData,
      candidateIds: next,
      totalCandidatos: next.length,
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.codigoColegio.trim()) {
      setValidationError('Por favor, seleccione el Colegio / Código del centro.');
      return;
    }
    if (!formData.puestoVacante.trim()) {
      setValidationError('Por favor, indique la denominación del Puesto Vacante a cubrir.');
      return;
    }
    if (!isPasVacancy && selectedDocenteEtapas.length === 0) {
      setValidationError('Por favor, seleccione al menos una Etapa Educativa para la vacante.');
      return;
    }
    const cleanKeywordsCv = (formData.keywordsCv || '').trim();
    const cleanTit1 = (formData.primeraTitulacion || '').trim();
    const cleanTit2 = (formData.segundaTitulacion || '').trim();
    const effectiveSubject = isPasVacancy
      ? (cleanKeywordsCv || formData.subcategoriaPas || formData.nombreAsignatura || formData.puestoVacante || '').trim()
      : (formData.nombreAsignatura || cleanTit1 || cleanTit2 || '').trim();
    if (!effectiveSubject) {
      setValidationError(
        isPasVacancy
          ? 'Por favor, indique las palabras clave a buscar en el CV (PDF).'
          : 'Por favor, indique la Especialidad, Asignatura o Titulación requerida.'
      );
      return;
    }
    if (!formData.prioridad) {
      setValidationError('Por favor, seleccione la Prioridad de la vacante (Alta, Media o Normal).');
      return;
    }

    setValidationError(null);
    if (!isPasVacancy && isCustomAsignatura && saveCustomAsignaturaToCatalog && (formData.nombreAsignatura || '').trim()) {
      const supabaseActive = isSupabaseConfigured();
      const { added, bundle } = registerCustomAsignaturaIfMissing((formData.nombreAsignatura || '').trim(), {
        pendingSync: supabaseActive,
      });
      if (added && supabaseActive) {
        void saveDropdownsSettingsRemote(bundle)
          .then(() => markDropdownsSynced(bundle.updatedAt))
          .catch(() => {});
      }
    }
    const finalEtapas: VacancyEtapa[] = isPasVacancy ? ['PAS'] : selectedDocenteEtapas;
    const finalItem: VacancyItem = {
      ...formData,
      vacancyCategory: isPasVacancy ? 'no_docente' : 'docente',
      etapa: (isPasVacancy ? 'PAS' : finalEtapas[0]) as VacancyEtapa,
      etapas: finalEtapas,
      subcategoriaPas: isPasVacancy ? (formData.subcategoriaPas || cleanKeywordsCv || formData.puestoVacante) : '',
      keywordsCv: isPasVacancy ? cleanKeywordsCv : '',
      primeraTitulacion: isPasVacancy ? '' : cleanTit1 || undefined,
      segundaTitulacion: isPasVacancy ? '' : cleanTit2 || undefined,
      ordenProximidadGeografica: Boolean(formData.ordenProximidadGeografica),
      requiereMasterHabilitacion: isPasVacancy ? false : Boolean(formData.requiereMasterHabilitacion),
      requiereDeca: isPasVacancy ? false : Boolean(formData.requiereDeca),
      requiereCatalan: isPasVacancy ? false : Boolean(formData.requiereCatalan),
      requiereIngles: isPasVacancy ? false : Boolean(formData.requiereIngles),
      requiereFrances: isPasVacancy ? false : Boolean(formData.requiereFrances),
      prioridad: formData.prioridad as VacancyPriority,
      nombreAsignatura: effectiveSubject,
      candidateIds: formData.candidateIds || [],
      totalCandidatos: formData.candidateIds ? formData.candidateIds.length : formData.totalCandidatos,
      publicada: true,
    };
    onSave(finalItem);
    onClose();
  };

  const handleExportFicha = () => {
    setIsFichaPrintOpen(true);
  };

  const currentStatusConfig = VACANCY_STATUS_CONFIG[formData.estadoProceso] || VACANCY_STATUS_CONFIG['Abierta'];
  const currentPriorityConfig = formData.prioridad ? PRIORIDADES_CONFIG[formData.prioridad] : null;
  const titResumenParts = [
    formData.nombreAsignatura,
    formData.primeraTitulacion ? `1ª: ${formData.primeraTitulacion}` : '',
    formData.segundaTitulacion ? `2ª: ${formData.segundaTitulacion}` : '',
  ].filter(Boolean);
  const especialidadResumen = isPasVacancy
    ? (formData.keywordsCv || formData.subcategoriaPas || 'Sin palabras clave')
    : (titResumenParts.join(' · ') || 'Sin especificar');

  // Filtered colleges for search (live from Ajustes -> Ficha del centro)
  const selectableSchools = schools.filter(
    (s) => s.activo !== false || s.codigo === formData.codigoColegio
  );
  const filteredColegios = selectableSchools.filter(
    (c) =>
      c.nombre.toLowerCase().includes(colegioSearch.toLowerCase()) ||
      c.ciudad.toLowerCase().includes(colegioSearch.toLowerCase()) ||
      c.codigo.toLowerCase().includes(colegioSearch.toLowerCase())
  );
  const hasCurrentCodeInOptions = filteredColegios.some((c) => c.codigo === formData.codigoColegio);

  // Quick states
  const coreStates: { id: VacancyStatus; label: string; color: string }[] = [
    { id: 'Abierta', label: 'Abierta', color: 'bg-emerald-500 text-white' },
    { id: 'En proceso', label: 'En Selección', color: 'bg-brand-600 text-white' },
    { id: 'Entrevista', label: 'Entrevista', color: 'bg-orange-500 text-white' },
    { id: 'Finalista', label: 'Pausada / Finalista', color: 'bg-amber-500 text-white' },
    { id: 'Cerrada', label: 'Cubierta', color: 'bg-purple-600 text-white' },
    { id: 'Descartada', label: 'Cancelada', color: 'bg-neutral-500 text-white' },
  ];

  const itemForPrint: VacancyItem = {
    ...formData,
    vacancyCategory: isPasVacancy ? 'no_docente' : 'docente',
    etapa: (isPasVacancy ? 'PAS' : (selectedDocenteEtapas[0] || formData.etapa || 'INF')) as VacancyEtapa,
    etapas: isPasVacancy ? ['PAS'] : selectedDocenteEtapas,
    prioridad: (formData.prioridad || 'Normal') as VacancyPriority,
    nombreAsignatura:
      formData.nombreAsignatura ||
      (isPasVacancy ? (formData.keywordsCv || formData.subcategoriaPas || '') : ''),
  };

  return (
    <div
      className={`fixed inset-0 z-50 bg-neutral-950/60 flex items-center justify-center ${
        isFullScreen ? 'p-0' : 'p-2 sm:p-4 overflow-y-auto'
      }`}
    >
      <div
        className={`bg-white shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200 ${
          isFullScreen
            ? 'w-full h-full max-w-none max-h-none rounded-none border-0'
            : 'rounded-2xl max-w-6xl w-full my-2 shadow-2xl border-2 border-neutral-200 max-h-[94vh]'
        }`}
      >
        {/* Modal Header */}
        <div
          className={`px-6 py-4 text-white flex items-center justify-between shrink-0 shadow-sm ${
            isPasVacancy
              ? 'bg-gradient-to-r from-teal-700 via-emerald-700 to-cyan-700'
              : 'bg-gradient-to-r from-brand-700 via-indigo-600 to-sky-600'
          }`}
        >
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center border border-white/30 text-white shadow-xs">
              <Briefcase className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-black uppercase tracking-wider text-amber-300 bg-black/25 px-2.5 py-0.5 rounded-full border border-white/20">
                  {isPasVacancy
                    ? vacancyToEdit
                      ? 'FICHA VACANTE NO DOCENTE'
                      : 'NUEVA VACANTE NO DOCENTE'
                    : vacancyToEdit
                    ? 'FICHA DE CONVOCATORIA'
                    : 'NUEVA VACANTE DE CLAUSTRO'}
                </span>
                <span className="text-xs font-mono font-bold text-white bg-white/15 px-2.5 py-0.5 rounded-lg border border-white/25">
                  {formData.numRegistro}
                </span>
                <span className="text-xs font-bold text-white/90 bg-white/15 px-2 py-0.5 rounded-lg border border-white/25">
                  Curso {getAcademicCourseLabelFromCode(cursoCodigo)}
                </span>
              </div>
              <h3 className="text-xl sm:text-2xl font-black text-white mt-1">
                {vacancyToEdit
                  ? `Ficha: ${vacancyToEdit.puestoVacante}`
                  : isPasVacancy
                  ? 'Registro de Vacante No Docente (Búsqueda en CV/PDF)'
                  : 'Registro de Convocatoria Docente'}
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportFicha}
              className="hidden sm:flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition-colors border border-white/25 cursor-pointer"
              title="Abrir Ficha Técnica imprimible y PDF"
            >
              <Download className="w-4 h-4" />
              <span>Exportar Ficha</span>
            </button>
            <button
              type="button"
              onClick={() => setIsFullScreen((prev) => !prev)}
              className="p-2.5 text-white/85 hover:text-white rounded-xl hover:bg-white/15 transition-colors cursor-pointer"
              title={isFullScreen ? 'Reducir ventana' : 'Ampliar a ventana completa'}
            >
              {isFullScreen ? <Minimize2 className="w-5 h-5" /> : <Maximize2 className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2.5 text-white/80 hover:text-white rounded-xl hover:bg-white/15 transition-colors cursor-pointer"
              title="Cerrar"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* Barra de resumen en vivo sincronizada con las columnas del listado */}
        <div className="px-6 py-3 bg-neutral-50 border-b border-neutral-200 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs shrink-0">
          <div>
            <span className="text-2xs font-bold uppercase text-neutral-500 block">Colegio</span>
            <span className="font-bold text-neutral-900 truncate block">
              {formData.codigoColegio ? `${formData.codigoColegio} · ${formData.nombreColegio.split('(')[0].trim()}` : 'Sin seleccionar'}
            </span>
          </div>
          <div>
            <span className="text-2xs font-bold uppercase text-neutral-500 block">
              {isPasVacancy ? 'Categoría' : 'Etapas'}
            </span>
            <span className="font-bold text-neutral-900 truncate block">
              {isPasVacancy
                ? 'No Docente'
                : selectedDocenteEtapas.length > 0
                ? selectedDocenteEtapas.join(' · ')
                : 'Sin seleccionar'}
            </span>
          </div>
          <div>
            <span className="text-2xs font-bold uppercase text-neutral-500 block">
              {isPasVacancy ? 'Palabras CV (PDF)' : 'Especialidad y Titulación'}
            </span>
            <span className="font-bold text-neutral-900 truncate block" title={especialidadResumen}>
              {especialidadResumen}
            </span>
          </div>
          <div>
            <span className="text-2xs font-bold uppercase text-neutral-500 block">Prioridad</span>
            <span className="font-bold text-neutral-900 truncate block">
              {currentPriorityConfig ? currentPriorityConfig.label : 'Sin seleccionar'}
            </span>
          </div>
          <div>
            <span className="text-2xs font-bold uppercase text-neutral-500 block">Estado del Proceso</span>
            <span className="font-bold text-neutral-900 truncate block">
              {currentStatusConfig.label}
            </span>
          </div>
          <div>
            <span className="text-2xs font-bold uppercase text-neutral-500 block">Responsable</span>
            <span className="font-bold text-neutral-900 truncate block" title={formData.responsableSeleccion || 'Sin asignar'}>
              {formData.responsableSeleccion || 'Sin asignar'}
            </span>
          </div>
          <div className="col-span-2 sm:col-span-3 lg:col-span-6 pt-1.5 border-t border-neutral-200/70 flex flex-wrap items-center gap-2 text-2xs">
            <span className="font-bold uppercase text-neutral-500 mr-1">Criterios:</span>
            <span
              className={`px-2 py-0.5 rounded font-semibold border ${
                formData.ordenProximidadGeografica
                  ? 'bg-teal-50 text-teal-900 border-teal-300'
                  : 'bg-white text-neutral-500 border-neutral-200'
              }`}
            >
              Proximidad geográfica: {formData.ordenProximidadGeografica ? 'Activada' : 'Por criba estándar'}
            </span>
            {isPasVacancy ? (
              <span className="px-2.5 py-0.5 rounded font-semibold border bg-teal-50 text-teal-900 border-teal-200">
                Vacante No Docente · Lectura de palabras en el currículum (PDF) · Sin Etapas, Asignaturas, Idiomas acreditados ni DECA
              </span>
            ) : (
              <>
                <span className={`px-2 py-0.5 rounded font-semibold border ${formData.requiereMasterHabilitacion ? 'bg-emerald-50 text-emerald-900 border-emerald-200' : 'bg-white text-neutral-500 border-neutral-200'}`}>
                  Máster: {formData.requiereMasterHabilitacion ? 'Sí' : 'No'}
                </span>
                <span className={`px-2 py-0.5 rounded font-semibold border ${formData.requiereDeca ? 'bg-amber-50 text-amber-900 border-amber-200' : 'bg-white text-neutral-500 border-neutral-200'}`}>
                  DECA: {formData.requiereDeca ? 'Sí' : 'No'}
                </span>
                <span className={`px-2 py-0.5 rounded font-semibold border ${formData.requiereCatalan ? 'bg-sky-50 text-sky-900 border-sky-200' : 'bg-white text-neutral-500 border-neutral-200'}`}>
                  Catalán: {formData.requiereCatalan ? 'Sí' : 'No'}
                </span>
                <span className={`px-2 py-0.5 rounded font-semibold border ${formData.requiereIngles ? 'bg-indigo-50 text-indigo-900 border-indigo-200' : 'bg-white text-neutral-500 border-neutral-200'}`}>
                  Inglés: {formData.requiereIngles ? 'Sí' : 'No'}
                </span>
              </>
            )}
          </div>
        </div>

        {validationError && (
          <div className="bg-rose-100 text-rose-950 px-6 py-2.5 text-xs font-bold flex items-center justify-between border-b border-rose-300 shrink-0">
            <span>{validationError}</span>
            <AlertCircle className="w-4 h-4 text-rose-700" />
          </div>
        )}

        {/* Scrollable Form Body organized by the 4 logical blocks */}
        <form
          id="vacancy-form"
          onSubmit={handleSubmit}
          className="p-6 sm:p-8 overflow-y-auto space-y-8 flex-1 text-sm bg-neutral-50/40"
        >
          {/* ========================================================
              BLOQUE 1: IDENTIFICACIÓN Y UBICACIÓN
             ======================================================== */}
          <div className="p-6 rounded-2xl bg-brand-50/50 border-2 border-brand-200/90 shadow-2xs space-y-5">
            <div className="flex items-center gap-3 pb-3 border-b border-brand-200">
              <div className="w-8 h-8 rounded-xl bg-brand-600 text-white font-black text-sm flex items-center justify-center shadow-xs">
                1
              </div>
              <div>
                <h4 className="text-lg font-black text-brand-950">
                  BLOQUE 1: Identificación y Ubicación
                </h4>
                <p className="text-xs font-semibold text-brand-800">
                  {isPasVacancy
                    ? 'Código automático No Docente (colegio + curso + ND + correlativo, ej. col13-2627-ND-01), fecha, centro y puesto.'
                    : 'Código automático (colegio + curso + etapa + correlativo, ej. col13-2627-INF-01), fecha, centro y puesto.'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
              {/* Nº de Registro */}
              <div className="md:col-span-4">
                <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2 flex items-center justify-between gap-2">
                  <span>Nº de Registro</span>
                  {vacancyToEdit && (
                    <button
                      type="button"
                      onClick={handleRegenerateRegistrationNumber}
                      className="text-2xs font-bold text-brand-700 hover:underline cursor-pointer"
                    >
                      Recalcular código
                    </button>
                  )}
                </label>
                <input
                  type="text"
                  disabled
                  value={formData.numRegistro}
                  className="w-full px-4 py-3 text-sm font-mono font-black rounded-2xl border-2 border-neutral-300 bg-neutral-200/80 text-neutral-800 cursor-not-allowed"
                />
                <p className="text-2xs text-neutral-500 font-medium mt-1">
                  Formato:{' '}
                  <span className="font-mono">
                    {isPasVacancy
                      ? 'col{colegio}-{curso}-ND-{nº}'
                      : 'col{colegio}-{curso}-{etapa}-{nº}'}
                  </span>
                </p>
              </div>

              {/* Curso Escolar */}
              <div className="md:col-span-4">
                <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2">
                  Curso Escolar *
                </label>
                <select
                  value={cursoCodigo}
                  onChange={(e) => handleCursoChange(e.target.value)}
                  className="w-full px-4 py-3 text-sm font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-brand-600 bg-white text-neutral-950 shadow-2xs"
                >
                  {!COURSE_OPTIONS.some((c) => c.code === cursoCodigo) && (
                    <option value={cursoCodigo}>
                      {getAcademicCourseLabelFromCode(cursoCodigo)} ({cursoCodigo})
                    </option>
                  )}
                  {COURSE_OPTIONS.map((c) => (
                    <option key={c.code} value={c.code}>
                      Curso {c.label} ({c.code})
                    </option>
                  ))}
                </select>
                <p className="text-2xs text-neutral-500 font-medium mt-1">
                  Año lectivo integrado en el código.
                </p>
              </div>

              {/* Fecha de Registro (Datepicker) */}
              <div className="md:col-span-4">
                <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2">
                  Fecha de Registro *
                </label>
                <div className="relative">
                  <input
                    type="date"
                    required
                    value={formData.fechaRegistro}
                    onChange={(e) => setFormData({ ...formData, fechaRegistro: e.target.value })}
                    className="w-full px-4 py-3 text-sm font-mono font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-brand-600 bg-white text-neutral-950 shadow-2xs"
                  />
                </div>
                <p className="text-2xs text-neutral-500 font-medium mt-1">
                  Fecha oficial de alta en registro.
                </p>
              </div>

              {/* Código del Colegio (Desplegable sincronizado desde Ajustes -> Ficha del centro) */}
              <div className="md:col-span-6">
                <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2 flex items-center justify-between">
                  <span>Código del Colegio *</span>
                  <span
                    className="text-2xs text-brand-800 font-bold bg-brand-100 px-2 py-0.5 rounded-full border border-brand-200"
                    title="Sincronizado en tiempo real con Ajustes > Ficha del centro"
                  >
                    * Nutre desde Ajustes
                  </span>
                </label>
                <div className="space-y-1.5">
                  <select
                    required
                    value={formData.codigoColegio}
                    onChange={(e) => handleColegioChange(e.target.value)}
                    className="w-full px-4 py-3 text-sm font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-brand-600 bg-white text-neutral-950 shadow-2xs"
                  >
                    <option value="">— Selecciona un colegio —</option>
                    {!hasCurrentCodeInOptions && formData.codigoColegio && (
                      <option value={formData.codigoColegio}>
                        {formData.codigoColegio} · {formData.nombreColegio}
                      </option>
                    )}
                    {filteredColegios.map((col) => (
                      <option key={col.id || col.codigo} value={col.codigo}>
                        {col.codigo} · {col.nombre} ({col.ciudad})
                      </option>
                    ))}
                  </select>
                </div>
                <p className="text-2xs text-neutral-500 font-medium mt-1">
                  {formData.codigoColegio ? (
                    <>
                      Código oficial en Ajustes: <span className="font-mono font-bold text-brand-700">{formData.codigoColegio}</span>
                    </>
                  ) : (
                    'Pendiente de seleccionar centro de destino.'
                  )}
                </p>
              </div>

              {/* Puesto Vacante (Campo de texto libre) */}
              <div className="md:col-span-6">
                <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2">
                  Puesto Vacante (Texto libre) *
                </label>
                <input
                  type="text"
                  required
                  value={formData.puestoVacante}
                  onChange={(e) => setFormData({ ...formData, puestoVacante: e.target.value })}
                  placeholder="Ej. Maestro/a de Educación Infantil, Profesor/a de Matemáticas..."
                  className="w-full px-4 py-3 text-sm font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-brand-600 bg-white text-neutral-950 shadow-2xs placeholder:text-neutral-400"
                />
                <p className="text-2xs text-neutral-500 font-medium mt-1">
                  Denominación oficial de la plaza ofertada.
                </p>
              </div>

              {/* Orden por proximidad geográfica en Bloque 1 */}
              <div className="md:col-span-12">
                <button
                  type="button"
                  onClick={handleToggleOrdenProximidad}
                  aria-pressed={Boolean(formData.ordenProximidadGeografica)}
                  className={`w-full p-4 rounded-2xl border-2 text-left transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer ${
                    formData.ordenProximidadGeografica
                      ? 'border-teal-600 bg-teal-50/90 shadow-xs'
                      : 'border-brand-200/80 bg-white hover:border-teal-400 hover:bg-teal-50/30'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        formData.ordenProximidadGeografica
                          ? 'bg-teal-600 text-white'
                          : 'bg-brand-100 text-brand-700'
                      }`}
                    >
                      <Navigation className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="text-sm font-black text-neutral-950 block">
                        Ordenar por proximidad geográfica respecto al colegio
                      </span>
                      <span className="text-xs text-neutral-600 font-medium block mt-0.5">
                        Prioriza automáticamente en la criba (Bloque 4) los candidatos cuya localidad o provincia de residencia sea más cercana al centro seleccionado.
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    <span
                      className={`px-3 py-1.5 rounded-xl text-xs font-black border ${
                        formData.ordenProximidadGeografica
                          ? 'bg-teal-600 text-white border-teal-700'
                          : 'bg-neutral-100 text-neutral-600 border-neutral-300'
                      }`}
                    >
                      {formData.ordenProximidadGeografica ? '✓ Activo (Más cercanos primero)' : 'Activar orden geográfico'}
                    </span>
                  </div>
                </button>
              </div>
            </div>
          </div>

          {/* ========================================================
              BLOQUE 2: PERFIL Y CLASIFICACIÓN DEL PUESTO / PALABRAS EN CV (PDF)
             ======================================================== */}
          <div className="p-6 rounded-2xl bg-emerald-50/50 border-2 border-emerald-200/90 shadow-2xs space-y-5">
            <div className="flex items-center gap-3 pb-3 border-b border-emerald-200">
              <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white font-black text-sm flex items-center justify-center shadow-xs">
                2
              </div>
              <div>
                <h4 className="text-lg font-black text-emerald-950">
                  {isPasVacancy
                    ? 'BLOQUE 2: Palabras clave en el Currículum (PDF) y Experiencia'
                    : 'BLOQUE 2: Perfil y Clasificación del Puesto'}
                </h4>
                <p className="text-xs font-semibold text-emerald-800">
                  {isPasVacancy
                    ? 'Lectura directa de palabras dentro del CV en PDF (sin etapas educativas, asignaturas, idiomas acreditados ni DECA).'
                    : 'Etapa educativa, asignatura, máster, idiomas y experiencia.'}
                </p>
              </div>
            </div>

            {isPasVacancy ? (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                {/* Palabras clave a buscar en CV (PDF) */}
                <div className="md:col-span-8 space-y-2">
                  <label className="block text-xs font-black text-teal-950 uppercase tracking-wider flex items-center justify-between gap-2">
                    <span>Palabras clave a buscar en el CV (PDF) *</span>
                    <span className="text-2xs font-bold text-teal-800 bg-teal-100 px-2.5 py-0.5 rounded-full border border-teal-200">
                      Coincidencias actuales: {funnelStats.stepCvKeywords}
                    </span>
                  </label>
                  <input
                    type="text"
                    value={formData.keywordsCv || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFormData((prev) => ({
                        ...prev,
                        keywordsCv: val,
                        nombreAsignatura: val || prev.subcategoriaPas || prev.puestoVacante,
                      }));
                      if (val.trim()) {
                        setCribaOptions((prev) => ({
                          ...prev,
                          enforceCvKeywords: true,
                        }));
                      }
                    }}
                    placeholder="Ej. mantenimiento, electricidad, fontanería, contabilidad, limpieza, cocina, administración..."
                    className="w-full px-4 py-3 text-sm font-bold rounded-2xl border-2 border-teal-300 focus:outline-none focus:border-teal-600 bg-white text-neutral-950 shadow-2xs placeholder:text-neutral-400"
                  />
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-2xs font-bold text-neutral-500 mr-1">Sugerencias:</span>
                    {NO_DOCENTE_KEYWORD_SUGGESTIONS.map((kw) => {
                      const currentList = (formData.keywordsCv || '')
                        .split(/[,;\n]+/)
                        .map((x) => x.trim().toLowerCase())
                        .filter(Boolean);
                      const isAdded = currentList.includes(kw.toLowerCase());
                      return (
                        <button
                          key={kw}
                          type="button"
                          onClick={() => {
                            const rawTokens = (formData.keywordsCv || '')
                              .split(/[,;\n]+/)
                              .map((x) => x.trim())
                              .filter(Boolean);
                            const nextTokens = isAdded
                              ? rawTokens.filter((x) => x.toLowerCase() !== kw.toLowerCase())
                              : [...rawTokens, kw];
                            const nextStr = nextTokens.join(', ');
                            setFormData((prev) => ({
                              ...prev,
                              keywordsCv: nextStr,
                              nombreAsignatura: nextStr || prev.subcategoriaPas || prev.puestoVacante,
                            }));
                            if (nextStr.trim()) {
                              setCribaOptions((prev) => ({ ...prev, enforceCvKeywords: true }));
                            }
                          }}
                          className={`px-2 py-0.5 rounded-lg text-2xs font-bold border transition-colors cursor-pointer ${
                            isAdded
                              ? 'bg-teal-600 text-white border-teal-700'
                              : 'bg-white text-neutral-700 border-neutral-200 hover:border-teal-400 hover:bg-teal-50'
                          }`}
                        >
                          {isAdded ? '✓ ' : '+ '}{kw}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-2xs text-neutral-600 font-medium">
                    Separe varias palabras por comas o espacios. El sistema buscará cualquiera de estas palabras leyendo el texto extraído de los currículums en PDF y documentos adjuntos.
                  </p>
                </div>

                {/* Área orientativa opcional (sin etapas docentes) */}
                <div className="md:col-span-4 space-y-3">
                  <div>
                    <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2">
                      Perfil orientativo (opcional)
                    </label>
                    <select
                      value={formData.subcategoriaPas || ''}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          subcategoriaPas: e.target.value,
                          nombreAsignatura: prev.keywordsCv || e.target.value || prev.puestoVacante,
                        }))
                      }
                      className="w-full px-4 py-3 text-sm font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-teal-600 bg-white text-neutral-950 shadow-2xs"
                    >
                      <option value="">— Cualquier perfil no docente —</option>
                      {pasSubcategoriasOptions.map((pas) => (
                        <option key={pas} value={pas}>
                          {pas}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-2xs font-black text-neutral-800 uppercase tracking-wider mb-1.5">
                        Exp. mínima
                      </label>
                      <select
                        value={formData.experienciaMinima}
                        onChange={(e) => setFormData({ ...formData, experienciaMinima: parseInt(e.target.value, 10) })}
                        className="w-full px-3 py-2.5 text-xs font-bold rounded-xl border-2 border-neutral-200 focus:outline-none focus:border-emerald-600 bg-white text-neutral-950 shadow-2xs"
                      >
                        <option value="0">0 años</option>
                        <option value="1">1 año</option>
                        <option value="2">2 años</option>
                        <option value="3">3 años</option>
                        <option value="5">+5 años</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-2xs font-black text-neutral-800 uppercase tracking-wider mb-1.5">
                        Plazas *
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="15"
                        value={formData.plazas}
                        onChange={(e) => setFormData({ ...formData, plazas: parseInt(e.target.value, 10) || 1 })}
                        className="w-full px-3 py-2.5 text-xs font-bold rounded-xl border-2 border-neutral-200 focus:outline-none focus:border-emerald-600 bg-white text-neutral-950 shadow-2xs"
                      />
                    </div>
                  </div>
                </div>

                <div className="md:col-span-12 p-3.5 rounded-2xl border border-teal-200 bg-teal-50/70 flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-start gap-2.5">
                    <ShieldCheck className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" />
                    <p className="text-xs text-teal-900 font-medium leading-relaxed">
                      <strong>Vacante No Docente:</strong> quedan desactivados automáticamente los datos de etapas educativas, asignaturas/materias, idiomas acreditados, Máster de Profesorado y DECA. La búsqueda lee las palabras indicadas dentro del currículum PDF.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isScanningPdfs}
                    onClick={handleScanDriveCvPdfs}
                    className="px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer shadow-xs"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>{isScanningPdfs ? (pdfScanProgress || 'Leyendo PDFs...') : 'Leer PDFs de CV (Drive)'}</span>
                  </button>
                </div>
                {pdfScanNotice && (
                  <div className="md:col-span-12 px-4 py-2 rounded-xl bg-teal-100 text-teal-950 text-xs font-bold border border-teal-300">
                    {pdfScanNotice}
                  </div>
                )}
              </div>
            ) : (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
              {/* Etapa Educativa / Área (Selección múltiple) */}
              <div className="md:col-span-12">
                <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2.5 flex items-center justify-between gap-2 flex-wrap">
                  <span>Etapa Educativa / Área (puede seleccionar varias etapas) *</span>
                  <span className="text-2xs font-bold text-emerald-900 bg-emerald-100 px-2.5 py-0.5 rounded-full border border-emerald-300">
                    {selectedDocenteEtapas.length === 0
                      ? 'Ninguna seleccionada'
                      : `${selectedDocenteEtapas.length} ${selectedDocenteEtapas.length === 1 ? 'etapa' : 'etapas'}: ${selectedDocenteEtapas.join(' · ')}`}
                  </span>
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                  {DOCENTE_ETAPA_OPTIONS.map((opt) => {
                    const isSelected = selectedDocenteEtapas.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleToggleEtapa(opt.id)}
                        aria-pressed={isSelected}
                        className={`p-3 rounded-2xl border-2 text-left transition flex items-center gap-2.5 cursor-pointer ${
                          isSelected
                            ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                            : 'border-neutral-200 bg-white text-neutral-800 hover:border-emerald-400 hover:bg-emerald-50/50'
                        }`}
                      >
                        <span
                          className={`w-5 h-5 rounded-lg border flex items-center justify-center shrink-0 ${
                            isSelected
                              ? 'border-white bg-white text-emerald-700'
                              : 'border-neutral-300 bg-neutral-50'
                          }`}
                        >
                          {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </span>
                        <div className="min-w-0">
                          <span className="text-xs font-black block leading-tight truncate">
                            {opt.shortLabel}
                          </span>
                          <span
                            className={`text-2xs font-medium block truncate ${
                              isSelected ? 'text-emerald-50' : 'text-neutral-500'
                            }`}
                          >
                            {opt.label.replace(/\s*\([^)]*\)\s*$/, '')}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
                <p className="text-2xs text-neutral-500 font-medium mt-1.5">
                  Selecciona una o varias etapas educativas (ej. Secundaria y Bachillerato). La primera etapa seleccionada forma parte del código de registro.
                </p>
              </div>

              {/* Especialidad / Asignatura / Perfil + 1ª y 2ª Titulación */}
              <div className="md:col-span-12 p-4 sm:p-5 rounded-2xl bg-white border-2 border-emerald-200/80 space-y-4">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-black text-emerald-950 uppercase tracking-wider flex items-center gap-1.5">
                    <GraduationCap className="w-4 h-4 text-emerald-700" />
                    <span>Especialidad y Titulaciones Requeridas *</span>
                  </span>
                  <span className="text-2xs text-neutral-500 font-medium">
                    Incluye Especialidad/Asignatura, 1ª Titulación y 2ª Titulación
                  </span>
                </div>

                <datalist id="titulacion-suggestions-list">
                  {TITULACION_SUGGESTIONS.map((t) => (
                    <option key={t} value={t} />
                  ))}
                </datalist>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                  {/* Especialidad / Asignatura */}
                  <div className="md:col-span-12">
                    <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                      <span>Especialidad / Asignatura / Perfil *</span>
                      <span className="text-2xs text-neutral-500 font-medium">
                        Catálogo o texto libre
                      </span>
                    </label>
                    {!isCustomAsignatura ? (
                      <div className="space-y-1.5">
                        <select
                          value={formData.nombreAsignatura}
                          onChange={(e) => handleAsignaturaChange(e.target.value)}
                          className="w-full px-4 py-3 text-sm font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-emerald-600 bg-white text-neutral-950 shadow-2xs"
                        >
                          <option value="">— Selecciona especialidad, asignatura o perfil —</option>
                          <optgroup label="Asignaturas y Materias">
                            {asignaturasOptions.map((asig) => (
                              <option key={asig} value={asig}>
                                {asig}
                              </option>
                            ))}
                          </optgroup>
                          <option value="__custom__">+ Añadir texto / Especialidad personalizada...</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => setIsCustomAsignatura(true)}
                          className="text-xs font-bold text-emerald-700 hover:text-emerald-900 underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Escribir nombre personalizado</span>
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={customAsignaturaText}
                            onChange={(e) => handleCustomAsignaturaInput(e.target.value)}
                            placeholder="Escriba la asignatura o especialidad..."
                            className="w-full px-4 py-3 text-sm font-bold rounded-2xl border-2 border-emerald-400 focus:outline-none focus:border-emerald-600 bg-white text-neutral-950 shadow-2xs"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setIsCustomAsignatura(false);
                              setFormData({ ...formData, nombreAsignatura: '' });
                            }}
                            className="px-3 py-3 rounded-2xl border-2 border-neutral-300 text-neutral-700 hover:bg-neutral-100 text-xs font-bold shrink-0 cursor-pointer"
                          >
                            Catálogo
                          </button>
                        </div>
                        <label className="inline-flex items-center gap-2 text-2xs font-semibold text-emerald-900 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={saveCustomAsignaturaToCatalog}
                            onChange={(e) => setSaveCustomAsignaturaToCatalog(e.target.checked)}
                            className="w-3.5 h-3.5 rounded border-emerald-400 text-emerald-600 focus:ring-emerald-500"
                          />
                          <span>Guardar también en el catálogo de Asignaturas (Tablas Maestras)</span>
                        </label>
                      </div>
                    )}
                  </div>

                  {/* 1ª Titulación */}
                  <div className="md:col-span-6">
                    <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-1.5">
                      1ª Titulación
                    </label>
                    <input
                      type="text"
                      list="titulacion-suggestions-list"
                      value={formData.primeraTitulacion || ''}
                      onChange={(e) => setFormData({ ...formData, primeraTitulacion: e.target.value })}
                      placeholder="Ej. Grado en Matemáticas, Grado en Educación Primaria..."
                      className="w-full px-4 py-3 text-sm font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-emerald-600 bg-white text-neutral-950 shadow-2xs placeholder:text-neutral-400"
                    />
                    <p className="text-2xs text-neutral-500 font-medium mt-1">
                      Titulación principal o preferente para cubrir la especialidad.
                    </p>
                  </div>

                  {/* 2ª Titulación */}
                  <div className="md:col-span-6">
                    <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-1.5">
                      2ª Titulación (Opcional / Alternativa)
                    </label>
                    <input
                      type="text"
                      list="titulacion-suggestions-list"
                      value={formData.segundaTitulacion || ''}
                      onChange={(e) => setFormData({ ...formData, segundaTitulacion: e.target.value })}
                      placeholder="Ej. Grado en Física, Ingeniería Industrial, Mención Inglés..."
                      className="w-full px-4 py-3 text-sm font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-emerald-600 bg-white text-neutral-950 shadow-2xs placeholder:text-neutral-400"
                    />
                    <p className="text-2xs text-neutral-500 font-medium mt-1">
                      Segunda titulación válida o habilitación complementaria en la criba.
                    </p>
                  </div>
                </div>
              </div>

              {/* Requiere Máster / Habilitación Docente */}
              <div className="md:col-span-6">
                <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2.5">
                  Requiere Máster / Habilitación Docente *
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label
                    className={`flex items-center gap-3 p-3.5 rounded-2xl border-2 cursor-pointer transition ${
                      formData.requiereMasterHabilitacion
                        ? 'border-emerald-500 bg-emerald-50/80 shadow-2xs'
                        : 'border-neutral-200 bg-white hover:bg-neutral-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="master"
                      checked={formData.requiereMasterHabilitacion === true}
                      onChange={() => setFormData({ ...formData, requiereMasterHabilitacion: true })}
                      className="w-4 h-4 text-emerald-600 focus:ring-emerald-500"
                    />
                    <div>
                      <span className="text-sm font-black text-neutral-950 block">Sí (Requerido)</span>
                      <span className="text-2xs text-neutral-500">Máster de Profesorado o CAP</span>
                    </div>
                  </label>

                  <label
                    className={`flex items-center gap-3 p-3.5 rounded-2xl border-2 cursor-pointer transition ${
                      !formData.requiereMasterHabilitacion
                        ? 'border-emerald-500 bg-emerald-50/80 shadow-2xs'
                        : 'border-neutral-200 bg-white hover:bg-neutral-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="master"
                      checked={formData.requiereMasterHabilitacion === false}
                      onChange={() => setFormData({ ...formData, requiereMasterHabilitacion: false })}
                      className="w-4 h-4 text-emerald-600 focus:ring-emerald-500"
                    />
                    <div>
                      <span className="text-sm font-black text-neutral-950 block">No (No requerido)</span>
                      <span className="text-2xs text-neutral-500">Magisterio o exento</span>
                    </div>
                  </label>
                </div>
              </div>

              {/* Experiencia Mínima Exigida */}
              <div className="md:col-span-3">
                <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2">
                  Experiencia Mínima Exigida *
                </label>
                <select
                  value={formData.experienciaMinima}
                  onChange={(e) => setFormData({ ...formData, experienciaMinima: parseInt(e.target.value, 10) })}
                  className="w-full px-4 py-3 text-sm font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-emerald-600 bg-white text-neutral-950 shadow-2xs"
                >
                  <option value="0">0 años (Sin experiencia)</option>
                  <option value="1">1 año</option>
                  <option value="2">2 años</option>
                  <option value="3">3 años</option>
                  <option value="5">+5 años</option>
                </select>
                <p className="text-2xs text-neutral-500 font-medium mt-1">
                  Años en puestos afines.
                </p>
              </div>

              {/* Plazas convocadas */}
              <div className="md:col-span-3">
                <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2">
                  Número de Plazas *
                </label>
                <input
                  type="number"
                  min="1"
                  max="15"
                  value={formData.plazas}
                  onChange={(e) => setFormData({ ...formData, plazas: parseInt(e.target.value, 10) || 1 })}
                  className="w-full px-4 py-3 text-sm font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-emerald-600 bg-white text-neutral-950 shadow-2xs"
                />
                <p className="text-2xs text-neutral-500 font-medium mt-1">
                  Vacantes a cubrir.
                </p>
              </div>

              {/* Requisitos de Titulación e Idiomas: solo vacantes docentes */}
              <div className="md:col-span-12 pt-3 border-t border-emerald-200/80">
                <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-3">
                  Requisitos Adicionales de Habilitación e Idiomas (¿Son requeridos?)
                </label>
                <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
                  {/* DECA */}
                  <div className="p-3.5 rounded-2xl border-2 border-emerald-200/70 bg-white space-y-2.5">
                    <div>
                      <span className="text-xs font-black text-neutral-900 uppercase tracking-wide block">
                        5. DECA
                      </span>
                      <span className="text-2xs text-neutral-500">
                        Declaración Eclesiástica de Competencia Académica
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <label
                        className={`flex items-center justify-center gap-2 p-2.5 rounded-xl border-2 cursor-pointer text-xs font-black transition ${
                          formData.requiereDeca
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-950'
                            : 'border-neutral-200 bg-neutral-50 text-neutral-600 hover:bg-neutral-100'
                        }`}
                      >
                        <input
                          type="radio"
                          name="deca_req"
                          checked={Boolean(formData.requiereDeca) === true}
                          onChange={() => setFormData({ ...formData, requiereDeca: true })}
                          className="w-3.5 h-3.5 text-emerald-600"
                        />
                        <span>Sí requerido</span>
                      </label>
                      <label
                        className={`flex items-center justify-center gap-2 p-2.5 rounded-xl border-2 cursor-pointer text-xs font-black transition ${
                          !formData.requiereDeca
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-950'
                            : 'border-neutral-200 bg-neutral-50 text-neutral-600 hover:bg-neutral-100'
                        }`}
                      >
                        <input
                          type="radio"
                          name="deca_req"
                          checked={Boolean(formData.requiereDeca) === false}
                          onChange={() => setFormData({ ...formData, requiereDeca: false })}
                          className="w-3.5 h-3.5 text-emerald-600"
                        />
                        <span>No requerido</span>
                      </label>
                    </div>
                  </div>

                  {/* CATALÁN / VALENCIANO */}
                  <div className="p-3.5 rounded-2xl border-2 border-emerald-200/70 bg-white space-y-2.5">
                    <div>
                      <span className="text-xs font-black text-neutral-900 uppercase tracking-wide block">
                        6a. Catalán / Valenciano
                      </span>
                      <span className="text-2xs text-neutral-500">
                        Acreditación oficial o Capacitació
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <label
                        className={`flex items-center justify-center gap-2 p-2.5 rounded-xl border-2 cursor-pointer text-xs font-black transition ${
                          formData.requiereCatalan
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-950'
                            : 'border-neutral-200 bg-neutral-50 text-neutral-600 hover:bg-neutral-100'
                        }`}
                      >
                        <input
                          type="radio"
                          name="catalan_req"
                          checked={Boolean(formData.requiereCatalan) === true}
                          onChange={() => setFormData({ ...formData, requiereCatalan: true })}
                          className="w-3.5 h-3.5 text-emerald-600"
                        />
                        <span>Sí requerido</span>
                      </label>
                      <label
                        className={`flex items-center justify-center gap-2 p-2.5 rounded-xl border-2 cursor-pointer text-xs font-black transition ${
                          !formData.requiereCatalan
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-950'
                            : 'border-neutral-200 bg-neutral-50 text-neutral-600 hover:bg-neutral-100'
                        }`}
                      >
                        <input
                          type="radio"
                          name="catalan_req"
                          checked={Boolean(formData.requiereCatalan) === false}
                          onChange={() => setFormData({ ...formData, requiereCatalan: false })}
                          className="w-3.5 h-3.5 text-emerald-600"
                        />
                        <span>No requerido</span>
                      </label>
                    </div>
                  </div>

                  {/* INGLÉS */}
                  <div className="p-3.5 rounded-2xl border-2 border-emerald-200/70 bg-white space-y-2.5">
                    <div>
                      <span className="text-xs font-black text-neutral-900 uppercase tracking-wide block">
                        6b. Inglés
                      </span>
                      <span className="text-2xs text-neutral-500">
                        Titulación o nivel acreditado B2 / C1 / C2
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <label
                        className={`flex items-center justify-center gap-2 p-2.5 rounded-xl border-2 cursor-pointer text-xs font-black transition ${
                          formData.requiereIngles
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-950'
                            : 'border-neutral-200 bg-neutral-50 text-neutral-600 hover:bg-neutral-100'
                        }`}
                      >
                        <input
                          type="radio"
                          name="ingles_req"
                          checked={Boolean(formData.requiereIngles) === true}
                          onChange={() => setFormData({ ...formData, requiereIngles: true })}
                          className="w-3.5 h-3.5 text-emerald-600"
                        />
                        <span>Sí requerido</span>
                      </label>
                      <label
                        className={`flex items-center justify-center gap-2 p-2.5 rounded-xl border-2 cursor-pointer text-xs font-black transition ${
                          !formData.requiereIngles
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-950'
                            : 'border-neutral-200 bg-neutral-50 text-neutral-600 hover:bg-neutral-100'
                        }`}
                      >
                        <input
                          type="radio"
                          name="ingles_req"
                          checked={Boolean(formData.requiereIngles) === false}
                          onChange={() => setFormData({ ...formData, requiereIngles: false })}
                          className="w-3.5 h-3.5 text-emerald-600"
                        />
                        <span>No requerido</span>
                      </label>
                    </div>
                  </div>

                  {/* FRANCÉS */}
                  <div className="p-3.5 rounded-2xl border-2 border-emerald-200/70 bg-white space-y-2.5">
                    <div>
                      <span className="text-xs font-black text-neutral-900 uppercase tracking-wide block">
                        6c. Francés
                      </span>
                      <span className="text-2xs text-neutral-500">
                        Segunda lengua extranjera acreditada
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <label
                        className={`flex items-center justify-center gap-2 p-2.5 rounded-xl border-2 cursor-pointer text-xs font-black transition ${
                          formData.requiereFrances
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-950'
                            : 'border-neutral-200 bg-neutral-50 text-neutral-600 hover:bg-neutral-100'
                        }`}
                      >
                        <input
                          type="radio"
                          name="frances_req"
                          checked={Boolean(formData.requiereFrances) === true}
                          onChange={() => setFormData({ ...formData, requiereFrances: true })}
                          className="w-3.5 h-3.5 text-emerald-600"
                        />
                        <span>Sí requerido</span>
                      </label>
                      <label
                        className={`flex items-center justify-center gap-2 p-2.5 rounded-xl border-2 cursor-pointer text-xs font-black transition ${
                          !formData.requiereFrances
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-950'
                            : 'border-neutral-200 bg-neutral-50 text-neutral-600 hover:bg-neutral-100'
                        }`}
                      >
                        <input
                          type="radio"
                          name="frances_req"
                          checked={Boolean(formData.requiereFrances) === false}
                          onChange={() => setFormData({ ...formData, requiereFrances: false })}
                          className="w-3.5 h-3.5 text-emerald-600"
                        />
                        <span>No requerido</span>
                      </label>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            )}
          </div>

          {/* ========================================================
              BLOQUE 3: MOTIVOS Y CANALIZACIÓN DE RECLUTAMIENTO
             ======================================================== */}
          <div className="p-6 rounded-2xl bg-amber-50/50 border-2 border-amber-200/90 shadow-2xs space-y-5">
            <div className="flex items-center gap-3 pb-3 border-b border-amber-200">
              <div className="w-8 h-8 rounded-xl bg-amber-500 text-white font-black text-sm flex items-center justify-center shadow-xs">
                3
              </div>
              <div>
                <h4 className="text-lg font-black text-amber-950">
                  BLOQUE 3: Motivos y Canalización de Reclutamiento
                </h4>
                <p className="text-xs font-semibold text-amber-800">
                  Motivo de la vacante, causa de cobertura y vía de captación curricular.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {/* Motivo de la Vacante (Desplegable) */}
              <div>
                <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2">
                  Motivo de la Vacante
                </label>
                <select
                  value={formData.motivoVacante}
                  onChange={(e) => setFormData({ ...formData, motivoVacante: e.target.value })}
                  className="w-full px-4 py-3 text-sm font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-amber-500 bg-white text-neutral-950 shadow-2xs"
                >
                  <option value="">— Sin especificar —</option>
                  {motivosVacanteOptions.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
                <p className="text-2xs text-neutral-500 font-medium mt-1">
                  Causa laboral que origina la vacante.
                </p>
              </div>

              {/* Motivo de Cobertura (Desplegable) */}
              <div>
                <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2">
                  Motivo de Cobertura
                </label>
                <select
                  value={formData.motivoCobertura}
                  onChange={(e) => setFormData({ ...formData, motivoCobertura: e.target.value })}
                  className="w-full px-4 py-3 text-sm font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-amber-500 bg-white text-neutral-950 shadow-2xs"
                >
                  <option value="">— Sin especificar —</option>
                  {motivosCoberturaOptions.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <p className="text-2xs text-neutral-500 font-medium mt-1">
                  Interna, externa o sustitución temporal.
                </p>
              </div>

              {/* Canal de Reclutamiento (Desplegable) */}
              <div>
                <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2">
                  Canal de Reclutamiento
                </label>
                <select
                  value={formData.canalReclutamiento}
                  onChange={(e) => setFormData({ ...formData, canalReclutamiento: e.target.value })}
                  className="w-full px-4 py-3 text-sm font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-amber-500 bg-white text-neutral-950 shadow-2xs"
                >
                  <option value="">— Sin especificar —</option>
                  {canalesReclutamientoOptions.map((canal) => (
                    <option key={canal} value={canal}>
                      {canal}
                    </option>
                  ))}
                </select>
                <p className="text-2xs text-neutral-500 font-medium mt-1">
                  Canal prioritario de captación.
                </p>
              </div>
            </div>
          </div>

          {/* ========================================================
              BLOQUE 4: ESTADO Y SEGUIMIENTO DEL PROCESO
             ======================================================== */}
          <div className="p-6 rounded-2xl bg-purple-50/50 border-2 border-purple-200/90 shadow-2xs space-y-5">
            <div className="flex items-center gap-3 pb-3 border-b border-purple-200">
              <div className="w-8 h-8 rounded-xl bg-purple-600 text-white font-black text-sm flex items-center justify-center shadow-xs">
                4
              </div>
              <div>
                <h4 className="text-lg font-black text-purple-950">
                  BLOQUE 4: Estado y Seguimiento del Proceso
                </h4>
                <p className="text-xs font-semibold text-purple-800">
                  Estado, fecha límite, prioridad, asignación de reclutador y candidatos postulados.
                </p>
              </div>
            </div>

            {/* Badges Interactivos para Estado del Proceso (Abierta, En Selección, Pausada, Cubierta, Cancelada) */}
            <div>
              <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2">
                Estado del Proceso (Badges Interactivos o Desplegable) *
              </label>
              <div className="flex flex-wrap gap-2.5 mb-3">
                {coreStates.map((st) => {
                  const isSelected = formData.estadoProceso === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setFormData({ ...formData, estadoProceso: st.id })}
                      className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-black border-2 transition flex items-center gap-2 cursor-pointer ${
                        isSelected
                          ? 'border-purple-600 bg-purple-600 text-white shadow-sm scale-102'
                          : 'border-neutral-200 bg-white text-neutral-700 hover:border-purple-300 hover:bg-purple-50'
                      }`}
                    >
                      <span className={`w-2.5 h-2.5 rounded-full ${isSelected ? 'bg-white' : 'bg-neutral-400'}`} />
                      <span>{st.label}</span>
                      {isSelected && <Check className="w-3.5 h-3.5 ml-0.5" />}
                    </button>
                  );
                })}
              </div>

              {/* Selector completo de estados oficiales */}
              <div className="flex items-center gap-3">
                <select
                  value={formData.estadoProceso}
                  onChange={(e) => setFormData({ ...formData, estadoProceso: e.target.value as VacancyStatus })}
                  className="w-full px-4 py-3 text-sm font-bold rounded-2xl border-2 border-purple-200 focus:outline-none focus:border-purple-600 bg-white text-neutral-950 shadow-2xs"
                >
                  {(Object.keys(VACANCY_STATUS_CONFIG) as VacancyStatus[]).map((st) => (
                    <option key={st} value={st}>
                      {st} — {VACANCY_STATUS_CONFIG[st].desc}
                    </option>
                  ))}
                </select>
                <div className="shrink-0">
                  <span className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-black border ${currentStatusConfig.badge}`}>
                    <span className={`w-2.5 h-2.5 rounded-full ${currentStatusConfig.dot}`} />
                    <span>{currentStatusConfig.label}</span>
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
              {/* Prioridad / Urgencia: Alta, Media, Normal */}
              <div className="md:col-span-6">
                <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5 text-rose-600" />
                  <span>Prioridad / Urgencia *</span>
                </label>
                <div className="grid grid-cols-3 gap-2.5">
                  {(['Alta', 'Media', 'Normal'] as VacancyPriority[]).map((p) => {
                    const isSelected = formData.prioridad === p;
                    const colorScheme =
                      p === 'Alta'
                        ? 'border-rose-400 bg-rose-50 text-rose-900'
                        : p === 'Media'
                        ? 'border-amber-400 bg-amber-50 text-amber-900'
                        : 'border-emerald-400 bg-emerald-50 text-emerald-900';

                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setFormData({ ...formData, prioridad: p })}
                        className={`p-3 rounded-2xl border-2 text-center text-xs font-black transition cursor-pointer ${
                          isSelected
                            ? `${colorScheme} shadow-xs scale-102 ring-2 ring-offset-1 ${
                                p === 'Alta' ? 'ring-rose-500' : p === 'Media' ? 'ring-amber-500' : 'ring-emerald-500'
                              }`
                            : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
                        }`}
                      >
                        <span className="block text-sm">{p}</span>
                        <span className="text-2xs font-semibold opacity-75">
                          {p === 'Alta' ? 'Urgente' : p === 'Media' ? 'Planificada' : 'Ordinaria'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Fecha Límite de Recepción (Datepicker) */}
              <div className="md:col-span-6">
                <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2">
                  Fecha Límite de Recepción de Solicitudes
                </label>
                <input
                  type="date"
                  value={formData.fechaLimite || ''}
                  onChange={(e) => setFormData({ ...formData, fechaLimite: e.target.value })}
                  className="w-full px-4 py-3 text-sm font-mono font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-purple-600 bg-white text-neutral-950 shadow-2xs"
                />
                <p className="text-2xs text-neutral-500 font-medium mt-1">
                  Fecha de cierre para recepción de candidaturas.
                </p>
              </div>

              {/* Asignar Responsable de Selección (misma lista que Ajustes -> 3. Examinadores / Tribunal) */}
              <div className="md:col-span-6">
                <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2 flex items-center justify-between gap-1.5">
                  <span className="flex items-center gap-1.5">
                    <UserCheck className="w-3.5 h-3.5 text-purple-600" />
                    <span>Responsable de Selección</span>
                  </span>
                  <span className="text-2xs font-medium text-neutral-500">
                    Ajustes → 3. Examinadores / Tribunal
                  </span>
                </label>
                <div className="flex items-center gap-2">
                  <select
                    value={formData.responsableSeleccion}
                    onChange={(e) => setFormData({ ...formData, responsableSeleccion: e.target.value })}
                    className="w-full px-4 py-3 text-sm font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-purple-600 bg-white text-neutral-950 shadow-2xs"
                  >
                    <option value="">— Sin responsable asignado —</option>
                    {formData.responsableSeleccion &&
                      !knownResponsables.some(
                        (r) => normResponsableKey(r.nombre) === normResponsableKey(formData.responsableSeleccion)
                      ) && (
                        <option value={formData.responsableSeleccion}>
                          {formData.responsableSeleccion} (valor previo)
                        </option>
                      )}
                    {knownResponsables.map((resp) => (
                      <option key={resp.nombre} value={resp.nombre}>
                        {resp.cargo ? `${resp.nombre} — (${resp.cargo})` : resp.nombre}
                      </option>
                    ))}
                  </select>
                  {formData.responsableSeleccion && (
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, responsableSeleccion: '' })}
                      className="px-3 py-3 rounded-2xl border-2 border-neutral-200 text-neutral-600 hover:text-rose-700 hover:border-rose-300 hover:bg-rose-50 text-xs font-bold shrink-0 cursor-pointer transition-colors"
                      title="Quitar responsable asignado"
                    >
                      Quitar
                    </button>
                  )}
                </div>
                <p className="text-2xs text-neutral-500 font-medium mt-1">
                  Opcional. Persona encargada de entrevistas y seguimiento en el centro.
                </p>
              </div>

              {/* Observaciones / Notas internas (Área de texto enriquecido / textarea) */}
              <div className="md:col-span-12">
                <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2">
                  Observaciones / Notas Internas de la Plaza (Textarea)
                </label>
                <textarea
                  rows={3}
                  value={formData.observaciones || ''}
                  onChange={(e) => setFormData({ ...formData, observaciones: e.target.value })}
                  placeholder="Detalles sobre horario lectivo, bilingüismo, coordinación docente, criterios específicos de baremación o notas del tribunal..."
                  className="w-full px-4 py-3 text-sm font-medium rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-purple-600 bg-white text-neutral-950 shadow-2xs placeholder:text-neutral-400"
                />
              </div>
              {/* Selección y Asignación de Candidatos (integrada de forma clara y sencilla) */}
              <div className="md:col-span-12 pt-4 border-t border-purple-200/80 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="text-sm font-black text-neutral-900 flex items-center gap-2">
                      <Users className="w-4 h-4 text-purple-600" />
                      <span>Selección y Criba de Candidatos</span>
                    </span>
                    <span className="text-xs font-bold text-purple-800 bg-purple-100 px-2.5 py-0.5 rounded-full">
                      {assignedCandidates.length === 0
                        ? 'Sin asignar'
                        : `${assignedCandidates.length} ${assignedCandidates.length === 1 ? 'asignado' : 'asignados'}`}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      disabled={activeCribaEvaluations.length === 0}
                      onClick={handleAssignRecommended}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                        activeCribaEvaluations.length > 0
                          ? 'bg-brand-600 hover:bg-brand-700 text-white shadow-xs cursor-pointer'
                          : 'bg-neutral-100 text-neutral-400 border border-neutral-200 cursor-not-allowed'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5 text-amber-200" />
                      <span>
                        {activeCribaEvaluations.length > 0
                          ? `Autoseleccionar (${activeCribaEvaluations.length} aptos)`
                          : '0 candidatos aptos'}
                      </span>
                    </button>

                    {assignedCandidates.length > 0 && (
                      <button
                        type="button"
                        onClick={handleRemoveAllAssigned}
                        className="px-3 py-2 rounded-xl text-neutral-600 hover:text-rose-700 hover:bg-rose-50 border border-neutral-300 bg-white text-xs font-semibold transition flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Limpiar</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setIsCandidateCatalogExpanded(!isCandidateCatalogExpanded)}
                      className="px-3 py-2 rounded-xl bg-white hover:bg-neutral-100 text-neutral-700 border border-neutral-300 text-xs font-semibold transition cursor-pointer"
                    >
                      {isCandidateCatalogExpanded ? 'Ocultar lista' : 'Ver lista'}
                    </button>
                  </div>
                </div>

                {/* Candidatos ya asignados (resumen claro) */}
                {assignedCandidates.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {assignedCandidates.map((cand) => {
                      const ev = evaluationById.get(cand.id);
                      return (
                        <div
                          key={cand.id}
                          className="p-3 rounded-2xl bg-white border border-purple-200 flex items-center justify-between gap-2 shadow-2xs"
                        >
                          <div className="min-w-0">
                            <p className="font-bold text-xs text-neutral-950 truncate">{cand.name}</p>
                            <p className="text-2xs text-neutral-500 truncate">
                              {cand.specialty}
                              {ev ? ` · ${ev.afinidad}% afinidad` : ''}
                            </p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {onScheduleCandidateEvent && (
                              <button
                                type="button"
                                onClick={() =>
                                  onScheduleCandidateEvent(cand, {
                                    numRegistro: formData.numRegistro,
                                    puestoVacante: formData.puestoVacante,
                                    codigoColegio: formData.codigoColegio,
                                    nombreColegio: formData.nombreColegio,
                                    responsableSeleccion: formData.responsableSeleccion,
                                  })
                                }
                                className="p-1 text-indigo-600 hover:text-indigo-800 rounded-lg hover:bg-indigo-50 cursor-pointer"
                                title="Citar entrevista, visita o reunión en calendario"
                              >
                                <CalendarPlus className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {onOpenCandidateProfile && (
                              <button
                                type="button"
                                onClick={() => onOpenCandidateProfile(cand.id, buildCurrentCribaContext())}
                                className="p-1 text-neutral-400 hover:text-brand-600 rounded-lg hover:bg-neutral-100 cursor-pointer"
                                title="Ver ficha"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleRemoveCandidate(cand.id)}
                              className="p-1 text-neutral-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 cursor-pointer"
                              title="Quitar"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Buscador y criba sencilla */}
                {isCandidateCatalogExpanded && (
                  <div className="bg-white rounded-2xl border border-neutral-200 p-4 space-y-3.5">
                    {/* Fila única de búsqueda y ubicación */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
                      <div className="md:col-span-5 relative">
                        <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={candidateSearchQuery}
                          onChange={(e) => setCandidateSearchQuery(e.target.value)}
                          placeholder="Buscar por nombre, titulación o colegio..."
                          className="w-full h-10 pl-9 pr-8 text-xs sm:text-sm rounded-xl border border-neutral-300 focus:outline-none focus:border-brand-600 bg-white text-neutral-900"
                        />
                        {candidateSearchQuery && (
                          <button
                            type="button"
                            onClick={() => setCandidateSearchQuery('')}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      <div className="md:col-span-4 relative flex items-center">
                        <MapPin className="w-4 h-4 text-brand-600 absolute left-3 pointer-events-none" />
                        <select
                          aria-label="Filtrar por Zona o Colegio de interés"
                          value={locationDropdownValue}
                          onChange={(e) => handleLocationDropdownChange(e.target.value)}
                          className="w-full h-10 pl-9 pr-3 rounded-xl border border-neutral-300 bg-white text-xs sm:text-sm font-semibold text-neutral-800 focus:outline-none focus:border-brand-600 cursor-pointer truncate"
                        >
                          <option value="zona_or_school">Colegio de la vacante o su zona</option>
                          <option value="exact_school_only">Solo este colegio exacto</option>
                          <option value="any_location">Cualquier zona (sin filtro)</option>
                          <optgroup label="Por zona de interés">
                            {TAXONOMY_ZONAS.filter((z) => z.id !== 'zona-sin-sede').map((z) => (
                              <option key={z.id} value={`zona:${z.id}`}>
                                Zona: {z.name}
                              </option>
                            ))}
                          </optgroup>
                          <optgroup label="Por colegio de interés concreto">
                            {schools.map((s) => (
                              <option key={s.id} value={`school:${s.id}`}>
                                [{s.codigo}] {s.nombre.replace(/^Colegio\s*/i, '').trim()} ({s.ciudad})
                              </option>
                            ))}
                          </optgroup>
                        </select>
                      </div>

                      <div className="md:col-span-3 flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setCandidateTabFilter('recommended')}
                          className={`px-2.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                            candidateTabFilter === 'recommended'
                              ? 'bg-brand-600 text-white'
                              : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                          }`}
                        >
                          Aptos ({activeCribaEvaluations.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setCandidateTabFilter('assigned')}
                          className={`px-2.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                            candidateTabFilter === 'assigned'
                              ? 'bg-purple-600 text-white'
                              : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                          }`}
                        >
                          Asig. ({assignedCandidates.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setCandidateTabFilter('all')}
                          className={`px-2.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                            candidateTabFilter === 'all'
                              ? 'bg-neutral-900 text-white'
                              : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                          }`}
                        >
                          Todos ({candidatePool.length})
                        </button>
                      </div>
                    </div>

                    {/* Criba ordenada */}
                    <div className="space-y-2 pt-2 border-t border-neutral-100">
                      {isLoadingAllDetails && (
                        <div className="px-3 py-1.5 rounded-lg bg-brand-50 border border-brand-200 text-2xs font-semibold text-brand-800">
                          Cargando expedientes detallados para afinar la criba...
                        </div>
                      )}
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-2xs font-semibold text-neutral-600">
                          {isPasVacancy
                            ? 'Criba Vacante No Docente (1. Colegio/Zona → 2. Solo No Docentes → 3. Palabras en CV PDF):'
                            : 'Criba ordenada (1. Colegio → 2. Zona residencia → 3. Etapa → 4. Titulación → 5. Máster → 6. Idiomas):'}
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => toggleCribaStep('sortByResidenceProximity')}
                            aria-pressed={Boolean(cribaOptions.sortByResidenceProximity)}
                            title="Ordenar los candidatos de más cercano a más lejano según su localidad/provincia de residencia respecto al colegio de la vacante"
                            className={`px-2.5 py-1 rounded-lg border text-2xs font-bold flex items-center gap-1 cursor-pointer transition ${
                              cribaOptions.sortByResidenceProximity
                                ? 'bg-teal-600 text-white border-teal-700 shadow-2xs hover:bg-teal-700'
                                : 'bg-white text-neutral-700 border-neutral-300 hover:border-teal-400 hover:text-teal-800'
                            }`}
                          >
                            <Navigation className="w-3 h-3" />
                            <span>
                              {cribaOptions.sortByResidenceProximity
                                ? 'Proximidad geográfica ✓'
                                : 'Ordenar por proximidad geográfica'}
                            </span>
                          </button>
                          {(formData.experienciaMinima || 0) > 0 && (
                            <button
                              type="button"
                              onClick={() => toggleCribaStep('enforceExperiencia')}
                              aria-pressed={effectiveCribaFlags.enforceExperiencia}
                              className={`px-2.5 py-1 rounded-lg border text-2xs font-bold flex items-center gap-1 cursor-pointer transition ${
                                effectiveCribaFlags.enforceExperiencia
                                  ? 'bg-amber-500 text-white border-amber-600 shadow-2xs hover:bg-amber-600'
                                  : 'bg-white text-neutral-500 border-dashed border-neutral-300 hover:border-neutral-400'
                              }`}
                            >
                              {effectiveCribaFlags.enforceExperiencia ? (
                                <Check className="w-3 h-3 stroke-[3]" />
                              ) : (
                                <Briefcase className="w-3 h-3" />
                              )}
                              <span>+ Exp. {formData.experienciaMinima}+ a.</span>
                            </button>
                          )}
                          {filteredEvaluations.length > 0 && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  exportCribaToSpreadsheet({
                                    vacancy: formData,
                                    evaluations: filteredEvaluations,
                                    assignedCandidateIds,
                                    schoolLabel: targetVacancySchool?.nombre || formData.nombreColegio,
                                    activeStepsSummary,
                                  })
                                }
                                className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-800 text-2xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
                                title="Exportar esta criba a Excel (.csv) con datos y lugar de residencia"
                              >
                                <FileSpreadsheet className="w-3.5 h-3.5" />
                                <span>Exportar Excel</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setIsCribaPrintOpen(true)}
                                className="px-2.5 py-1 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-2xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
                                title="Imprimir o descargar PDF en formato DIN A4 de la criba realizada"
                              >
                                <Printer className="w-3.5 h-3.5" />
                                <span>Imprimir / PDF</span>
                              </button>
                              <button
                                type="button"
                                onClick={handleAssignAllFiltered}
                                className="text-xs font-bold text-brand-700 hover:underline cursor-pointer"
                              >
                                Asignar mostrados ({filteredEvaluations.length})
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {(() => {
                        const stepList = isPasVacancy
                          ? [
                              {
                                num: 1,
                                key: 'enforceZona' as const,
                                label: 'Colegio (zona)',
                                active: effectiveCribaFlags.enforceZona,
                                count: funnelStats.step1Zona,
                              },
                              {
                                num: 2,
                                key: 'excludeDocentesInPas' as const,
                                label: 'Solo No Docentes',
                                active: effectiveCribaFlags.excludeDocentesInPas,
                                count: funnelStats.stepPasRole,
                              },
                              {
                                num: 3,
                                key: 'enforceCvKeywords' as const,
                                label: 'Palabras CV (PDF)',
                                active: effectiveCribaFlags.enforceCvKeywords,
                                count: funnelStats.stepCvKeywords,
                              },
                            ]
                          : [
                              {
                                num: 1,
                                key: 'enforceZona' as const,
                                label: 'Colegio',
                                active: effectiveCribaFlags.enforceZona,
                                count: funnelStats.step1Zona,
                              },
                              {
                                num: 2,
                                key: 'enforceZonaResidencia' as const,
                                label: 'Zona residencia',
                                active: effectiveCribaFlags.enforceZonaResidencia,
                                count: funnelStats.step2ZonaResidencia,
                              },
                              {
                                num: 3,
                                key: 'enforceEtapa' as const,
                                label: 'Etapa',
                                active: effectiveCribaFlags.enforceEtapa,
                                count: funnelStats.step2Etapa,
                              },
                              {
                                num: 4,
                                key: 'enforceEspecialidad' as const,
                                label: 'Titulación',
                                active: effectiveCribaFlags.enforceEspecialidad,
                                count: funnelStats.step3Especialidad,
                              },
                              {
                                num: 5,
                                key: 'enforceMaster' as const,
                                label: 'Máster',
                                active: effectiveCribaFlags.enforceMaster,
                                count: funnelStats.step4Master,
                              },
                              {
                                num: 6,
                                key: 'enforceIdiomas' as const,
                                label: 'Idiomas',
                                active: effectiveCribaFlags.enforceIdiomas,
                                count: funnelStats.step6Idiomas,
                              },
                            ];

                        return (
                          <div
                            className={`grid gap-2 text-2xs ${
                              isPasVacancy
                                ? 'grid-cols-1 sm:grid-cols-3'
                                : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6'
                            }`}
                          >
                            {stepList.map((step) => (
                              <button
                                key={step.key}
                                type="button"
                                onClick={() => toggleCribaStep(step.key)}
                                aria-pressed={step.active}
                                title={`${step.num}. ${step.label} (${step.active ? 'Activo — clic para omitir' : 'Omitido — clic para activar'})`}
                                className={`px-2.5 py-2 rounded-xl border flex items-center justify-between gap-1.5 cursor-pointer transition ${
                                  step.active
                                    ? 'bg-brand-600 text-white border-brand-700 shadow-sm ring-1 ring-brand-500/25 font-bold hover:bg-brand-700'
                                    : 'bg-neutral-100/80 text-neutral-400 border-dashed border-neutral-300 font-medium hover:bg-white hover:border-neutral-400 hover:text-neutral-600'
                                }`}
                              >
                                <span className="flex items-center gap-1.5 min-w-0">
                                  {step.active ? (
                                    <span className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-white text-brand-600 shrink-0">
                                      <Check className="w-2.5 h-2.5 stroke-[3]" />
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full border border-neutral-300 bg-white shrink-0" />
                                  )}
                                  <span className="truncate">{step.num}. {step.label}</span>
                                </span>
                                <span
                                  className={`font-mono font-black tabular-nums px-1.5 py-0.5 rounded text-2xs shrink-0 ${
                                    step.active
                                      ? step.count > 0
                                        ? 'bg-white text-brand-700'
                                        : 'bg-rose-500 text-white'
                                      : 'bg-neutral-200/80 text-neutral-500 font-semibold'
                                  }`}
                                >
                                  {step.count}
                                </span>
                              </button>
                            ))}
                          </div>
                        );
                      })()}
                    </div>

                    {/* Lista limpia de candidatos */}
                    <div className="min-h-[240px] max-h-[420px] overflow-y-auto divide-y divide-neutral-100 rounded-xl border border-neutral-200">
                      {filteredEvaluations.length === 0 ? (
                        <div className="p-8 text-center text-neutral-500 space-y-2">
                          <Users className="w-9 h-9 mx-auto text-neutral-300" />
                          <p className="text-sm font-bold text-neutral-800">
                            No hay candidatos con estos filtros
                          </p>
                          <p className="text-xs text-neutral-500">
                            Puedes cambiar la ubicación arriba o pulsar «Todos» para ver la bolsa completa.
                          </p>
                        </div>
                      ) : (
                        filteredEvaluations.slice(0, criteriaRowLimit).map((ev, idx) => {
                          const cand = ev.candidate;
                          const isAssigned = assignedCandidateIds.includes(cand.id);

                          return (
                            <div
                              key={cand.id}
                              onClick={() => handleToggleCandidate(cand.id)}
                              className={`p-3.5 flex items-start justify-between gap-3 cursor-pointer transition-colors ${
                                isAssigned ? 'bg-purple-50/60 hover:bg-purple-50' : 'hover:bg-neutral-50'
                              }`}
                            >
                              <div className="flex items-start gap-3 min-w-0 flex-1">
                                <div
                                  className={`w-5 h-5 mt-0.5 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                                    isAssigned
                                      ? 'border-purple-600 bg-purple-600 text-white'
                                      : 'border-neutral-300 bg-white'
                                  }`}
                                >
                                  {isAssigned && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                                </div>

                                <div className="min-w-0 flex-1 space-y-1.5">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="text-2xs font-mono font-bold text-neutral-400">
                                      #{idx + 1}
                                    </span>
                                    <span className="font-bold text-sm text-neutral-950">{cand.name}</span>
                                    {ev.passesCore6Criba && ev.passesExperiencia ? (
                                      <span className="text-2xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                                        {isPasVacancy ? `Apto No Docente · ${ev.afinidad}%` : `Apto 6/6 · ${ev.afinidad}%`}
                                      </span>
                                    ) : (
                                      <span
                                        className="text-2xs font-medium text-amber-800 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200"
                                        title={ev.failedReasons.join(' | ')}
                                      >
                                        {ev.failedReasons[0] || `Afinidad ${ev.afinidad}%`}
                                      </span>
                                    )}
                                  </div>

                                  {isPasVacancy ? (
                                    <div className="space-y-1">
                                      <div className="flex items-center gap-1.5 flex-wrap text-2xs">
                                        <span className={ev.passesZona ? 'text-emerald-700 font-semibold' : 'text-rose-700'}>
                                          {ev.passesZona ? '✓' : '✕'} 1.Zona
                                        </span>
                                        <span className="text-neutral-300">·</span>
                                        <span
                                          className={
                                            ev.passesPasRole
                                              ? ev.hasPasProfileSignal
                                                ? 'text-emerald-700 font-semibold'
                                                : 'text-teal-700 font-semibold'
                                              : 'text-rose-700 font-semibold'
                                          }
                                        >
                                          {ev.passesPasRole
                                            ? ev.hasPasProfileSignal
                                              ? '✓ Perfil No Docente'
                                              : '✓ No docente'
                                            : '✕ Perfil docente'}
                                        </span>
                                        <span className="text-neutral-300">·</span>
                                        <span
                                          className={
                                            ev.cvKeywordTokens.length > 0
                                              ? ev.matchedCvInPdf
                                                ? 'text-emerald-700 font-bold'
                                                : ev.matchedCvKeywords.length > 0
                                                ? 'text-teal-700 font-semibold'
                                                : ev.hasCvPdfText
                                                ? 'text-rose-700 font-semibold'
                                                : 'text-amber-700 font-medium'
                                              : ev.hasCvPdfText
                                              ? 'text-emerald-700 font-semibold'
                                              : 'text-neutral-500'
                                          }
                                        >
                                          {ev.cvKeywordTokens.length > 0
                                            ? ev.matchedCvInPdf
                                              ? `✓ En PDF (${ev.matchedCvKeywords.join(', ')})`
                                              : ev.matchedCvKeywords.length > 0
                                              ? `✓ En perfil (${ev.matchedCvKeywords.join(', ')})`
                                              : ev.hasCvPdfText
                                              ? '✕ Sin palabras en PDF'
                                              : '– PDF pendiente de leer'
                                            : ev.hasCvPdfText
                                            ? '✓ CV PDF leído'
                                            : '– PDF pendiente de leer'}
                                        </span>
                                      </div>
                                      {ev.cvKeywordSnippet && (
                                        <p className="text-2xs text-teal-950 bg-teal-50/80 border border-teal-200 rounded-lg px-2.5 py-1 line-clamp-2">
                                          <strong className="text-teal-800">CV/PDF:</strong> {ev.cvKeywordSnippet}
                                        </p>
                                      )}
                                    </div>
                                  ) : (
                                    <div className="flex items-center gap-1.5 flex-wrap text-2xs">
                                      <span className={ev.passesZona ? 'text-emerald-700 font-semibold' : 'text-rose-700'}>
                                        {ev.passesZona ? '✓' : '✕'} 1.Colegio
                                      </span>
                                      <span className="text-neutral-300">·</span>
                                      <span className={ev.passesZonaResidencia ? 'text-emerald-700 font-semibold' : 'text-rose-700'}>
                                        {ev.passesZonaResidencia ? '✓' : '✕'} 2.Zona res.
                                      </span>
                                      <span className="text-neutral-300">·</span>
                                      <span className={ev.etapaMatch ? 'text-emerald-700 font-semibold' : 'text-rose-700'}>
                                        {ev.etapaMatch ? '✓' : '✕'} 3.Etapa
                                      </span>
                                      <span className="text-neutral-300">·</span>
                                      <span className={ev.specialtyMatch ? 'text-emerald-700 font-semibold' : 'text-rose-700'}>
                                        {ev.specialtyMatch ? '✓' : '✕'} 4.Titulación
                                      </span>
                                      <span className="text-neutral-300">·</span>
                                      <span className={ev.passesMaster ? 'text-emerald-700 font-semibold' : 'text-rose-700'}>
                                        {ev.passesMaster ? (ev.hasMaster ? '✓' : '–') : '✕'} 5.Máster
                                      </span>
                                      <span className="text-neutral-300">·</span>
                                      <span className={ev.passesIdiomas ? 'text-emerald-700 font-semibold' : 'text-rose-700'}>
                                        {ev.passesIdiomas ? (ev.languagesCount > 0 ? '✓' : '–') : '✕'} 6.Idiomas
                                      </span>
                                    </div>
                                  )}

                                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-600">
                                    {!isPasVacancy ? (
                                      <span className="truncate">{ev.candidateTitulacion} · {ev.candidateExperienceYears} años exp.</span>
                                    ) : (
                                      <span className="truncate">{ev.candidateExperienceYears} años exp.</span>
                                    )}
                                    <span className="inline-flex items-center gap-1 text-2xs font-semibold text-neutral-700 bg-neutral-100 px-2 py-0.5 rounded-lg border border-neutral-200 shrink-0">
                                      <MapPin className="w-3 h-3 text-neutral-500" />
                                      <span>Residencia: {ev.candidateResidence || 'No especificada'}</span>
                                      {ev.residenceProximityTier > 0 && (
                                        <span className="ml-1 px-1.5 py-0.2 rounded text-2xs font-bold bg-teal-50 text-teal-800 border border-teal-200">
                                          {ev.residenceProximityLabel}
                                        </span>
                                      )}
                                    </span>
                                  </div>

                                  <div onClick={(e) => e.stopPropagation()}>
                                    <CandidateColegiosInteresBadge
                                      evaluation={ev}
                                      targetSchool={targetVacancySchool}
                                      vacancyCode={formData.codigoColegio}
                                      vacancyName={formData.nombreColegio}
                                      compact
                                    />
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                {onOpenCandidateProfile && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onOpenCandidateProfile(cand.id, buildCurrentCribaContext());
                                    }}
                                    className="px-2.5 py-1.5 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-neutral-700 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                                  >
                                    <ExternalLink className="w-3.5 h-3.5" />
                                    <span>Ficha</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                    {filteredEvaluations.length > criteriaRowLimit && (
                      <div className="mt-3 flex items-center justify-between gap-3 text-sm">
                        <span className="text-neutral-500 tabular-nums">
                          Se muestran {criteriaRowLimit.toLocaleString('es-ES')} de{' '}
                          {filteredEvaluations.length.toLocaleString('es-ES')}
                        </span>
                        <button
                          type="button"
                          onClick={() => setCriteriaRowLimit((n) => n + CRIBA_ROW_BATCH)}
                          className="rounded-lg border border-neutral-200 bg-white px-3 py-1.5 font-medium text-neutral-800 shadow-xs transition-colors hover:bg-neutral-50"
                        >
                          Mostrar {Math.min(CRIBA_ROW_BATCH, filteredEvaluations.length - criteriaRowLimit)} más
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </form>

        {/* Modal Actions Footer */}
        <div className="px-6 py-5 bg-neutral-100 border-t-2 border-neutral-200 flex flex-wrap items-center justify-between gap-4 shrink-0">
          <button
            type="button"
            onClick={handleExportFicha}
            className="flex items-center gap-2 text-xs sm:text-sm font-bold text-neutral-700 hover:text-neutral-950 px-3 py-2 rounded-xl hover:bg-neutral-200 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4 text-brand-600" />
            <span>Ver / Descargar Ficha Técnica (.PDF)</span>
          </button>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl border-2 border-neutral-300 text-neutral-700 hover:text-neutral-950 hover:bg-white text-xs sm:text-sm font-bold transition-colors cursor-pointer"
            >
              Cancelar
            </button>

            <button
              type="button"
              onClick={(e) => handleSubmit(e as any)}
              className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs sm:text-sm font-black transition shadow-md shadow-brand-600/30 active:scale-98 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>Guardar Vacante</span>
            </button>
          </div>
        </div>
      </div>

      {/* Modal de Ficha Imprimible y Exportación a PDF */}
      <VacancyFichaPrintModal
        isOpen={isFichaPrintOpen}
        onClose={() => setIsFichaPrintOpen(false)}
        vacancy={itemForPrint}
        assignedCandidates={assignedCandidates}
        theme={theme}
      />

      {/* Modal de Impresión y PDF DIN A4 de la Criba Ordenada */}
      <VacancyCribaPrintModal
        isOpen={isCribaPrintOpen}
        onClose={() => setIsCribaPrintOpen(false)}
        vacancy={formData}
        evaluations={filteredEvaluations}
        assignedCandidateIds={assignedCandidateIds}
        schoolLabel={targetVacancySchool?.nombre || formData.nombreColegio}
        zoneLabel={targetVacancySchool?.zona}
        activeStepsSummary={activeStepsSummary}
      />
    </div>
  );
};
