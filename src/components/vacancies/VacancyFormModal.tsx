import { isExcludedFromCriba } from '../../utils/cribaExclusion';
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
import { getWorkspaceAccessToken } from '../../services/workspaceTokenStore';
import {
  compareCandidateRegistrationDateDesc,
  dedupeCandidatesById,
  sortCandidatesByRegistrationDateDesc,
} from '../../utils/candidateDateSort';
import { TAXONOMY_ZONAS } from '../../data/reportsMock';
import { VacancyFichaPrintModal } from './VacancyFichaPrintModal';
import { VacancyCribaPrintModal, exportCribaToSpreadsheet } from './VacancyCribaPrintModal';
import { CandidateColegiosInteresBadge } from './CandidateColegiosInteresBadge';
import { Button, SegmentedControl } from '../ui';
import { FIELD_CLASSES, TEXTAREA_CLASSES, SearchField, Select } from '../ui/Field';
import { Switch } from '../ui/Switch';
import { ToggleChip } from '../ui/ToggleChip';
import { useDialogPanel } from '../ui/useDialogPanel';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { experienceLabel, isPlaceholderValue, joinEs, yearsLabel } from '../../utils/displayText';
import { schoolShortName } from '../../utils/schoolDisplay';
import { vacancyRequirements, vacancyTitle } from '../../utils/vacancyDisplay';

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

const REQUISITO_OPTIONS = [
  { key: 'requiereMasterHabilitacion', label: 'Máster de habilitación docente', hint: 'Máster de Profesorado o CAP' },
  { key: 'requiereDeca', label: 'DECA', hint: 'Declaración Eclesiástica de Competencia Académica' },
  { key: 'requiereCatalan', label: 'Catalán o valenciano', hint: 'Acreditación oficial o Capacitació' },
  { key: 'requiereIngles', label: 'Inglés', hint: 'Nivel B2, C1 o C2 acreditado' },
  { key: 'requiereFrances', label: 'Francés', hint: 'Segunda lengua extranjera acreditada' },
] as const;

const ICON_BUTTON =
  'cursor-pointer rounded-lg p-1.5 text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-700';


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

  // Copia de lo cargado al abrir: si al cerrar el formulario es distinto, se pide confirmación.
  const formBaselineRef = React.useRef<string | null>(null);
  const initializeFormData = (data: VacancyFormState) => {
    formBaselineRef.current = JSON.stringify(data);
    setFormData(data);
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
      initializeFormData({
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
      initializeFormData({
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
    // Fuera quien está excluido de la criba, salvo que ya esté asignado a esta vacante.
    const assignedNow = new Set(formData.candidateIds || []);
    const list = candidatePool
      .filter((cand) => assignedNow.has(cand.id) || !isExcludedFromCriba(cand, candidateDetailedMap?.[cand.id]))
      .map((cand) =>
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
    formData.candidateIds,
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

  const [isDiscardConfirmOpen, setIsDiscardConfirmOpen] = useState(false);

  /** Cierra; si hay cambios sin guardar, antes pregunta. */
  const requestClose = () => {
    if (formBaselineRef.current !== null && formBaselineRef.current !== JSON.stringify(formData)) {
      setIsDiscardConfirmOpen(true);
      return;
    }
    onClose();
  };

  // Foco dentro al abrir y Escape para cerrar (salvo con otra ventana encima).
  const panelRef = useDialogPanel(isOpen, requestClose, isFichaPrintOpen || isCribaPrintOpen || isDiscardConfirmOpen);

  // Si la vacante pide DECA, se leen solos los CV (aún sin leer) de quien pasa los demás
  // filtros y no tiene la DECA marcada: así la DECA escrita en el CV también cuenta.
  const scanCvsRef = React.useRef<((subset: Candidate[]) => Promise<void>) | null>(null);
  const autoDecaScanDoneRef = React.useRef<string | null>(null);
  useEffect(() => {
    if (!isOpen || isPasVacancy || !formData.requiereDeca || candidateEvaluations.length === 0) return;
    if (autoDecaScanDoneRef.current === formData.id || isScanningPdfs) return;
    if (!getWorkspaceAccessToken()) return; // sin conexión con Google no se lee sin preguntar
    const withoutDeca = { ...cribaOptions, enforceDeca: false };
    const pending = candidateEvaluations
      .filter((ev) => !ev.hasDeca && !ev.hasCvPdfText && matchesCribaOptions(ev, withoutDeca, matchSchools))
      .map((ev) => ev.candidate);
    autoDecaScanDoneRef.current = formData.id;
    if (pending.length > 0) void scanCvsRef.current?.(pending);
  }, [isOpen, isPasVacancy, formData.id, formData.requiereDeca, candidateEvaluations, cribaOptions, matchSchools, isScanningPdfs]);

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

  const handleScanDriveCvPdfs = async (subset?: Candidate[]) => {
    if (isScanningPdfs) return;
    const isDecaAutoScan = Array.isArray(subset);
    setIsScanningPdfs(true);
    setPdfScanNotice(null);
    setPdfScanProgress('Preparando expedientes y conectando con Google Drive...');
    try {
      const hydratedMap =
        !isDecaAutoScan && onEnsureAllCandidateDetails
          ? await onEnsureAllCandidateDetails()
          : candidateDetailedMap || {};
      let token = getWorkspaceAccessToken();
      if (!token) {
        token = await authenticateGoogleDrive();
      }
      const res = await indexCandidateDriveCvPdfs(
        isDecaAutoScan ? subset : candidatePool,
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

      if (isDecaAutoScan) {
        if (res.updatedCount > 0) setPdfScanNotice(`Leídos ${res.updatedCount} CV para buscar la DECA.`);
      } else {
        setPdfScanNotice(
          res.scannedCount === 0
            ? 'Todos los candidatos con CV en PDF ya lo tienen leído.'
            : `CV en PDF leídos: ${res.scannedCount}. Textos guardados: ${res.updatedCount}.`
        );
      }
    } catch (err: any) {
      setPdfScanNotice(err?.message || 'No se pudieron leer los PDFs desde Google Drive.');
    } finally {
      setIsScanningPdfs(false);
      setPdfScanProgress(null);
    }
  };

  scanCvsRef.current = (subset) => handleScanDriveCvPdfs(subset);

  const toggleCribaStep = (
    key:
      | 'enforceZona'
      | 'enforceZonaResidencia'
      | 'enforceEtapa'
      | 'enforceEspecialidad'
      | 'enforceCvKeywords'
      | 'enforceMaster'
      | 'enforceDeca'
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
        enforceDeca: resolved.enforceDeca,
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
          effectiveCribaFlags.enforceDeca && formData.requiereDeca ? '6. DECA' : null,
          effectiveCribaFlags.enforceIdiomas ? '7. Idiomas' : null,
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
    .join('; ') || 'Sin filtros restrictivos';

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
  const especialidadResumen = isPasVacancy
    ? formData.keywordsCv || formData.subcategoriaPas || 'Sin palabras clave'
    : isPlaceholderValue(formData.nombreAsignatura) ? 'Sin especificar' : formData.nombreAsignatura;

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
    <>
    <div
      className={`fixed inset-0 z-50 bg-neutral-950/40 flex items-center justify-center animate-fade-in ${
        isFullScreen ? 'p-0' : 'p-2 sm:p-4 overflow-y-auto'
      }`}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="vacancy-form-title"
        className={`bg-white flex flex-col overflow-hidden outline-none animate-rise-in ${
          isFullScreen
            ? 'w-full h-full max-w-none max-h-none rounded-none border-0'
            : 'rounded-2xl max-w-6xl w-full my-2 shadow-xl border border-neutral-200 max-h-[94vh]'
        }`}
      >
        {/* Cabecera */}
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-neutral-200 px-4 py-3 sm:px-6 sm:py-4">
          <div className="min-w-0">
            <h2 id="vacancy-form-title" className="truncate text-lg font-semibold text-neutral-900">
              {vacancyToEdit ? vacancyTitle(vacancyToEdit) : isPasVacancy ? 'Nueva vacante no docente' : 'Nueva vacante'}
            </h2>
            <p className="mt-0.5 truncate text-sm text-neutral-500">
              {[
                formData.numRegistro,
                `curso ${getAcademicCourseLabelFromCode(cursoCodigo)}`,
                vacancyToEdit && isPasVacancy ? 'personal no docente' : '',
              ]
                .filter(Boolean)
                .join(', ')}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <Button variant="secondary" size="sm" onClick={handleExportFicha} className="mr-1 max-sm:hidden">
              <Download className="size-4" aria-hidden="true" />
              Ficha imprimible
            </Button>
            <button
              type="button"
              onClick={() => setIsFullScreen((prev) => !prev)}
              className="rounded-lg p-2 text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900 max-sm:hidden"
              title={isFullScreen ? 'Reducir ventana' : 'Ampliar a pantalla completa'}
              aria-label={isFullScreen ? 'Reducir ventana' : 'Ampliar a pantalla completa'}
            >
              {isFullScreen ? <Minimize2 className="size-5" /> : <Maximize2 className="size-5" />}
            </button>
            <button
              type="button"
              onClick={requestClose}
              className="rounded-lg p-2 text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900"
              title="Cerrar"
              aria-label="Cerrar"
            >
              <X className="size-5" />
            </button>
          </div>
        </div>

        {/* Barra de resumen en vivo sincronizada con las columnas del listado */}
        <div className="px-6 py-3 bg-neutral-50 border-b border-neutral-200 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-x-4 gap-y-2.5 text-sm shrink-0 max-sm:hidden">
          <div>
            <span className="text-xs text-neutral-500 block">Colegio</span>
            <span className="font-medium text-neutral-900 truncate block">
              {formData.codigoColegio
                ? `${schoolShortName(
                    resolveSchoolRecord(formData.codigoColegio, formData.nombreColegio, matchSchools),
                    formData.nombreColegio
                  )} (${formData.codigoColegio})`
                : 'Sin seleccionar'}
            </span>
          </div>
          <div>
            <span className="text-xs text-neutral-500 block">
              {isPasVacancy ? 'Categoría' : 'Etapas'}
            </span>
            <span className="font-medium text-neutral-900 truncate block">
              {isPasVacancy
                ? 'No docente'
                : selectedDocenteEtapas.length > 0
                ? selectedDocenteEtapas.join(', ')
                : 'Sin seleccionar'}
            </span>
          </div>
          <div>
            <span className="text-xs text-neutral-500 block">
              {isPasVacancy ? 'Palabras en el CV' : 'Especialidad'}
            </span>
            <span className="font-medium text-neutral-900 truncate block" title={especialidadResumen}>
              {especialidadResumen}
            </span>
          </div>
          <div>
            <span className="text-xs text-neutral-500 block">Prioridad</span>
            <span className="font-medium text-neutral-900 truncate block">
              {currentPriorityConfig ? currentPriorityConfig.label : 'Sin seleccionar'}
            </span>
          </div>
          <div>
            <span className="text-xs text-neutral-500 block">Estado</span>
            <span className="font-medium text-neutral-900 truncate block">
              {currentStatusConfig.label}
            </span>
          </div>
          <div>
            <span className="text-xs text-neutral-500 block">Responsable</span>
            <span className="font-medium text-neutral-900 truncate block" title={formData.responsableSeleccion || 'Sin asignar'}>
              {formData.responsableSeleccion || 'Sin asignar'}
            </span>
          </div>
          <p className="col-span-2 sm:col-span-3 lg:col-span-6 border-t border-neutral-200/70 pt-2 text-xs text-neutral-600">
            {isPasVacancy
              ? 'Se buscan las palabras clave en el CV de cada candidato; no se piden etapa, asignatura, idiomas ni DECA.'
              : (() => {
                  const reqs = vacancyRequirements(formData);
                  return reqs.length > 0 ? `Requiere ${joinEs(reqs)}.` : 'Sin requisitos de máster, DECA ni idiomas.';
                })()}
            {formData.ordenProximidadGeografica ? ' Los candidatos se ordenan por cercanía al centro.' : ''}
          </p>
        </div>

        {validationError && (
          <div role="alert" className="flex shrink-0 items-center gap-2 border-b border-rose-200 bg-rose-50 px-6 py-2.5 text-sm text-rose-800">
            <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
            <span>{validationError}</span>
          </div>
        )}

        {/* Scrollable Form Body organized by the 4 logical blocks */}
        <form
          id="vacancy-form"
          onSubmit={handleSubmit}
          className="p-3 sm:p-6 lg:p-8 overflow-y-auto space-y-4 sm:space-y-6 flex-1 text-sm bg-neutral-50"
        >
          {/* ========================================================
              BLOQUE 1: IDENTIFICACIÓN Y UBICACIÓN
             ======================================================== */}
          <div className="p-4 sm:p-6 rounded-2xl bg-white border border-neutral-200 shadow-xs space-y-5">
            <div className="flex items-center gap-3 pb-3 border-b border-neutral-100">
              <div className="size-7 shrink-0 rounded-lg bg-neutral-100 text-neutral-700 font-semibold text-sm flex items-center justify-center">
                1
              </div>
              <div>
                <h4 className="text-base font-semibold text-neutral-900">
                  Identificación y ubicación
                </h4>
                <p className="text-xs text-neutral-500">
                  Centro, puesto, curso y fecha. El código de la vacante se genera solo.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
              {/* Código de la vacante (se genera solo) */}
              <div className="md:col-span-4">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <label htmlFor="vacancy-num-registro" className="block text-sm font-medium text-neutral-800">
                    Código de la vacante
                  </label>
                  {vacancyToEdit && (
                    <button
                      type="button"
                      onClick={handleRegenerateRegistrationNumber}
                      className="cursor-pointer text-xs font-medium text-brand-700 hover:underline"
                    >
                      Recalcular
                    </button>
                  )}
                </div>
                <input
                  id="vacancy-num-registro"
                  type="text"
                  readOnly
                  value={formData.numRegistro}
                  className="h-10 w-full rounded-lg border border-neutral-200 bg-neutral-50 px-3 font-mono text-sm text-neutral-700"
                />
              </div>

              {/* Curso Escolar */}
              <div className="md:col-span-4">
                <label className="block text-sm font-medium text-neutral-800 mb-2">
                  Curso escolar *
                </label>
                <select
                  value={cursoCodigo}
                  onChange={(e) => handleCursoChange(e.target.value)}
                  className={FIELD_CLASSES}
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
              </div>

              {/* Fecha de Registro (Datepicker) */}
              <div className="md:col-span-4">
                <label className="block text-sm font-medium text-neutral-800 mb-2">
                  Fecha de registro *
                </label>
                <div className="relative">
                  <input
                    type="date"
                    required
                    value={formData.fechaRegistro}
                    onChange={(e) => setFormData({ ...formData, fechaRegistro: e.target.value })}
                    className={FIELD_CLASSES}
                  />
                </div>
              </div>

              {/* Colegio (lista de Ajustes, Ficha del centro) */}
              <div className="md:col-span-6">
                <label htmlFor="vacancy-colegio" className="block text-sm font-medium text-neutral-800 mb-2">
                  Colegio *
                </label>
                <select
                  id="vacancy-colegio"
                  required
                  value={formData.codigoColegio}
                  onChange={(e) => handleColegioChange(e.target.value)}
                  className={FIELD_CLASSES}
                >
                  <option value="">Selecciona un colegio</option>
                  {!hasCurrentCodeInOptions && formData.codigoColegio && (
                    <option value={formData.codigoColegio}>
                      {formData.codigoColegio}: {formData.nombreColegio}
                    </option>
                  )}
                  {filteredColegios.map((col) => (
                    <option key={col.id || col.codigo} value={col.codigo}>
                      {col.codigo}: {col.nombre} ({col.ciudad})
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-neutral-500">La lista de colegios se edita en Ajustes.</p>
              </div>

              {/* Puesto Vacante (Campo de texto libre) */}
              <div className="md:col-span-6">
                <label htmlFor="vacancy-puesto" className="block text-sm font-medium text-neutral-800 mb-2">
                  Puesto *
                </label>
                <input
                  id="vacancy-puesto"
                  type="text"
                  required
                  value={formData.puestoVacante}
                  onChange={(e) => setFormData({ ...formData, puestoVacante: e.target.value })}
                  placeholder="Ej. Maestro/a de Educación Infantil"
                  className={FIELD_CLASSES}
                />
              </div>

              {/* Orden por cercanía al colegio */}
              <div className="md:col-span-12">
                <Switch
                  checked={Boolean(formData.ordenProximidadGeografica)}
                  onCheckedChange={() => handleToggleOrdenProximidad()}
                  icon={<Navigation />}
                  label="Ordenar los candidatos por cercanía al colegio"
                  description="En la criba aparecen primero quienes viven más cerca del centro."
                />
              </div>
            </div>
          </div>

          {/* ========================================================
              BLOQUE 2: PERFIL Y CLASIFICACIÓN DEL PUESTO / PALABRAS EN CV (PDF)
             ======================================================== */}
          <div className="p-4 sm:p-6 rounded-2xl bg-white border border-neutral-200 shadow-xs space-y-5">
            <div className="flex items-center gap-3 pb-3 border-b border-neutral-100">
              <div className="size-7 shrink-0 rounded-lg bg-neutral-100 text-neutral-700 font-semibold text-sm flex items-center justify-center">
                2
              </div>
              <div>
                <h4 className="text-base font-semibold text-neutral-900">
                  {isPasVacancy
                    ? 'Palabras clave del CV y experiencia'
                    : 'Perfil del puesto'}
                </h4>
                <p className="text-xs text-neutral-500">
                  {isPasVacancy
                    ? 'Se buscan estas palabras en el CV de cada candidato.'
                    : 'Etapa educativa, asignatura, máster, idiomas y experiencia.'}
                </p>
              </div>
            </div>

            {isPasVacancy ? (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                {/* Palabras clave a buscar en CV (PDF) */}
                <div className="md:col-span-8">
                  <div className="mb-2 flex items-baseline justify-between gap-2">
                    <label htmlFor="vacancy-keywords-cv" className="block text-sm font-medium text-neutral-800">
                      Palabras clave del CV *
                    </label>
                    <span className="text-xs text-neutral-500 tabular-nums">
                      {funnelStats.stepCvKeywords.toLocaleString('es-ES')}{' '}
                      {funnelStats.stepCvKeywords === 1 ? 'coincidencia' : 'coincidencias'}
                    </span>
                  </div>
                  <input
                    id="vacancy-keywords-cv"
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
                    placeholder="Ej. mantenimiento, electricidad, contabilidad, cocina"
                    className={FIELD_CLASSES}
                  />
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="mr-1 text-xs text-neutral-500">Sugerencias:</span>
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
                          aria-pressed={isAdded}
                          className={`cursor-pointer rounded-lg border px-2 py-0.5 text-xs transition-colors ${
                            isAdded
                              ? 'border-brand-300 bg-brand-50 text-brand-800'
                              : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300'
                          }`}
                        >
                          {isAdded ? '✓ ' : '+ '}{kw}
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-2 text-xs text-neutral-500">
                    Sepáralas con comas. Basta con que el CV en PDF contenga una de ellas.
                  </p>
                </div>

                {/* Área orientativa opcional (sin etapas docentes) */}
                <div className="md:col-span-4 space-y-3">
                  <div>
                    <label className="block text-sm font-medium text-neutral-800 mb-2">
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
                      className={FIELD_CLASSES}
                    >
                      <option value="">Cualquier perfil no docente</option>
                      {pasSubcategoriasOptions.map((pas) => (
                        <option key={pas} value={pas}>
                          {pas}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-neutral-800 mb-2">
                        Experiencia mínima
                      </label>
                      <select
                        value={formData.experienciaMinima}
                        onChange={(e) => setFormData({ ...formData, experienciaMinima: parseInt(e.target.value, 10) })}
                        className={FIELD_CLASSES}
                      >
                        <option value="0">Sin experiencia</option>
                        <option value="1">1 año</option>
                        <option value="2">2 años</option>
                        <option value="3">3 años</option>
                        <option value="5">5 años o más</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-neutral-800 mb-2">
                        Plazas *
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="15"
                        value={formData.plazas}
                        onChange={(e) => setFormData({ ...formData, plazas: parseInt(e.target.value, 10) || 1 })}
                        className={FIELD_CLASSES}
                      />
                    </div>
                  </div>
                </div>

                <div className="md:col-span-12 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-4">
                  <p className="max-w-prose text-xs text-neutral-600">
                    En las vacantes no docentes no se piden etapa, asignatura, idiomas, máster ni DECA: la criba busca las palabras clave en los CV en PDF.
                  </p>
                  <Button size="sm" disabled={isScanningPdfs} onClick={() => void handleScanDriveCvPdfs()}>
                    <FileText aria-hidden="true" />
                    {isScanningPdfs ? pdfScanProgress || 'Leyendo los PDF…' : 'Leer los CV en PDF (Drive)'}
                  </Button>
                </div>
                {pdfScanNotice && (
                  <p role="status" className="md:col-span-12 text-xs text-neutral-600">
                    {pdfScanNotice}
                  </p>
                )}
              </div>
            ) : (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
              {/* Etapas (selección múltiple) */}
              <fieldset className="md:col-span-12">
                <legend className="mb-2 text-sm font-medium text-neutral-800">Etapas *</legend>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                  {DOCENTE_ETAPA_OPTIONS.map((opt) => {
                    const isSelected = selectedDocenteEtapas.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleToggleEtapa(opt.id)}
                        aria-pressed={isSelected}
                        className={`flex cursor-pointer items-center gap-2.5 rounded-xl border p-3 text-left transition-colors ${
                          isSelected
                            ? 'border-brand-500 bg-brand-50/60'
                            : 'border-neutral-200 bg-white hover:border-neutral-300'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`flex size-4 shrink-0 items-center justify-center rounded border ${
                            isSelected ? 'border-brand-600 bg-brand-600 text-white' : 'border-neutral-300 bg-white'
                          }`}
                        >
                          {isSelected && <Check className="size-3 stroke-[3]" />}
                        </span>
                        <span className="min-w-0">
                          <span className="block text-sm font-medium text-neutral-900">
                            {opt.label.replace(/\s*\([^)]*\)\s*$/, '')}
                          </span>
                          <span className="block truncate text-xs text-neutral-500">{opt.shortLabel}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 text-xs text-neutral-500">
                  Puedes marcar varias. La primera forma parte del código de la vacante.
                </p>
              </fieldset>

              {/* Especialidad o asignatura */}
              <div className="md:col-span-12">
                <label htmlFor="vacancy-asignatura" className="block text-sm font-medium text-neutral-800 mb-2">
                  Especialidad o asignatura *
                </label>
                {!isCustomAsignatura ? (
                  <>
                    <select
                      id="vacancy-asignatura"
                      value={formData.nombreAsignatura}
                      onChange={(e) => handleAsignaturaChange(e.target.value)}
                      className={FIELD_CLASSES}
                    >
                      <option value="">Selecciona especialidad, asignatura o perfil</option>
                      <optgroup label="Asignaturas y materias">
                        {asignaturasOptions.map((asig) => (
                          <option key={asig} value={asig}>
                            {asig}
                          </option>
                        ))}
                      </optgroup>
                      <option value="__custom__">Otra (escribir el nombre)</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => setIsCustomAsignatura(true)}
                      className="mt-1.5 cursor-pointer text-xs font-medium text-brand-700 hover:underline"
                    >
                      Escribir otro nombre
                    </button>
                  </>
                ) : (
                  <>
                    <div className="flex items-center gap-2">
                      <input
                        id="vacancy-asignatura"
                        type="text"
                        value={customAsignaturaText}
                        onChange={(e) => handleCustomAsignaturaInput(e.target.value)}
                        placeholder="Nombre de la asignatura o especialidad"
                        className={FIELD_CLASSES}
                      />
                      <Button
                        onClick={() => {
                          setIsCustomAsignatura(false);
                          setFormData({ ...formData, nombreAsignatura: '' });
                        }}
                      >
                        Usar el catálogo
                      </Button>
                    </div>
                    <label className="mt-2 inline-flex cursor-pointer items-center gap-2 text-xs text-neutral-700 select-none">
                      <input
                        type="checkbox"
                        checked={saveCustomAsignaturaToCatalog}
                        onChange={(e) => setSaveCustomAsignaturaToCatalog(e.target.checked)}
                        className="size-4 rounded accent-brand-600"
                      />
                      <span>Guardar también en el catálogo de asignaturas</span>
                    </label>
                  </>
                )}
              </div>

              <datalist id="titulacion-suggestions-list">
                {TITULACION_SUGGESTIONS.map((t) => (
                  <option key={t} value={t} />
                ))}
              </datalist>

              {/* Primera titulación */}
              <div className="md:col-span-6">
                <label htmlFor="vacancy-titulacion-1" className="block text-sm font-medium text-neutral-800 mb-2">
                  Primera titulación
                </label>
                <input
                  id="vacancy-titulacion-1"
                  type="text"
                  list="titulacion-suggestions-list"
                  value={formData.primeraTitulacion || ''}
                  onChange={(e) => setFormData({ ...formData, primeraTitulacion: e.target.value })}
                  placeholder="Ej. Grado en Educación Primaria"
                  className={FIELD_CLASSES}
                />
              </div>

              {/* Segunda titulación */}
              <div className="md:col-span-6">
                <label htmlFor="vacancy-titulacion-2" className="block text-sm font-medium text-neutral-800 mb-2">
                  Segunda titulación (opcional)
                </label>
                <input
                  id="vacancy-titulacion-2"
                  type="text"
                  list="titulacion-suggestions-list"
                  value={formData.segundaTitulacion || ''}
                  onChange={(e) => setFormData({ ...formData, segundaTitulacion: e.target.value })}
                  placeholder="Ej. Grado en Física, mención en Inglés"
                  className={FIELD_CLASSES}
                />
                <p className="mt-1 text-xs text-neutral-500">También cuenta en la criba.</p>
              </div>

              {/* Experiencia mínima */}
              <div className="md:col-span-6">
                <label htmlFor="vacancy-experiencia" className="block text-sm font-medium text-neutral-800 mb-2">
                  Experiencia mínima *
                </label>
                <select
                  id="vacancy-experiencia"
                  value={formData.experienciaMinima}
                  onChange={(e) => setFormData({ ...formData, experienciaMinima: parseInt(e.target.value, 10) })}
                  className={FIELD_CLASSES}
                >
                  <option value="0">Sin experiencia</option>
                  <option value="1">1 año</option>
                  <option value="2">2 años</option>
                  <option value="3">3 años</option>
                  <option value="5">5 años o más</option>
                </select>
              </div>

              {/* Plazas */}
              <div className="md:col-span-6">
                <label htmlFor="vacancy-plazas" className="block text-sm font-medium text-neutral-800 mb-2">
                  Plazas *
                </label>
                <input
                  id="vacancy-plazas"
                  type="number"
                  min="1"
                  max="15"
                  value={formData.plazas}
                  onChange={(e) => setFormData({ ...formData, plazas: parseInt(e.target.value, 10) || 1 })}
                  className={FIELD_CLASSES}
                />
              </div>

              {/* Requisitos */}
              <fieldset className="md:col-span-12">
                <legend className="mb-2 text-sm font-medium text-neutral-800">Requisitos</legend>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {REQUISITO_OPTIONS.map((req) => {
                    const checked = Boolean(formData[req.key]);
                    return (
                      <label
                        key={req.key}
                        className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors ${
                          checked ? 'border-brand-500 bg-brand-50/60' : 'border-neutral-200 bg-white hover:border-neutral-300'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const value = e.target.checked;
                            setFormData((prev) => ({ ...prev, [req.key]: value }));
                          }}
                          className="mt-0.5 size-4 shrink-0 rounded accent-brand-600"
                        />
                        <span className="min-w-0">
                          <span className="block text-sm font-medium text-neutral-900">{req.label}</span>
                          <span className="block text-xs text-neutral-500">{req.hint}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            </div>
            )}
          </div>

          {/* ========================================================
              BLOQUE 3: MOTIVOS Y CANALIZACIÓN DE RECLUTAMIENTO
             ======================================================== */}
          <div className="p-4 sm:p-6 rounded-2xl bg-white border border-neutral-200 shadow-xs space-y-5">
            <div className="flex items-center gap-3 pb-3 border-b border-neutral-100">
              <div className="size-7 shrink-0 rounded-lg bg-neutral-100 text-neutral-700 font-semibold text-sm flex items-center justify-center">
                3
              </div>
              <div>
                <h4 className="text-base font-semibold text-neutral-900">
                  Motivo y canal de reclutamiento
                </h4>
                <p className="text-xs text-neutral-500">
                  Por qué se abre la plaza y por dónde llegan los candidatos.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {/* Motivo de la Vacante (Desplegable) */}
              <div>
                <label className="block text-sm font-medium text-neutral-800 mb-2">
                  Motivo de la vacante
                </label>
                <select
                  value={formData.motivoVacante}
                  onChange={(e) => setFormData({ ...formData, motivoVacante: e.target.value })}
                  className={FIELD_CLASSES}
                >
                  <option value="">Sin especificar</option>
                  {motivosVacanteOptions.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              {/* Motivo de Cobertura (Desplegable) */}
              <div>
                <label className="block text-sm font-medium text-neutral-800 mb-2">
                  Motivo de cobertura
                </label>
                <select
                  value={formData.motivoCobertura}
                  onChange={(e) => setFormData({ ...formData, motivoCobertura: e.target.value })}
                  className={FIELD_CLASSES}
                >
                  <option value="">Sin especificar</option>
                  {motivosCoberturaOptions.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              {/* Canal de Reclutamiento (Desplegable) */}
              <div>
                <label className="block text-sm font-medium text-neutral-800 mb-2">
                  Canal de reclutamiento
                </label>
                <select
                  value={formData.canalReclutamiento}
                  onChange={(e) => setFormData({ ...formData, canalReclutamiento: e.target.value })}
                  className={FIELD_CLASSES}
                >
                  <option value="">Sin especificar</option>
                  {canalesReclutamientoOptions.map((canal) => (
                    <option key={canal} value={canal}>
                      {canal}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* ========================================================
              BLOQUE 4: ESTADO Y SEGUIMIENTO DEL PROCESO
             ======================================================== */}
          <div className="p-4 sm:p-6 rounded-2xl bg-white border border-neutral-200 shadow-xs space-y-5">
            <div className="flex items-center gap-3 pb-3 border-b border-neutral-100">
              <div className="size-7 shrink-0 rounded-lg bg-neutral-100 text-neutral-700 font-semibold text-sm flex items-center justify-center">
                4
              </div>
              <div>
                <h4 className="text-base font-semibold text-neutral-900">
                  Estado y seguimiento
                </h4>
                <p className="text-xs text-neutral-500">
                  Estado, plazo, prioridad, responsable y candidatos asignados.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
              {/* Estado */}
              <div className="md:col-span-6">
                <label htmlFor="vacancy-estado" className="block text-sm font-medium text-neutral-800 mb-2">
                  Estado *
                </label>
                <select
                  id="vacancy-estado"
                  value={formData.estadoProceso}
                  onChange={(e) => setFormData({ ...formData, estadoProceso: e.target.value as VacancyStatus })}
                  className={FIELD_CLASSES}
                >
                  {(Object.keys(VACANCY_STATUS_CONFIG) as VacancyStatus[]).map((st) => (
                    <option key={st} value={st}>
                      {VACANCY_STATUS_CONFIG[st].label}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-neutral-500">{currentStatusConfig.desc}.</p>
              </div>

              {/* Prioridad */}
              <div className="md:col-span-6">
                <span id="vacancy-prioridad-label" className="block text-sm font-medium text-neutral-800 mb-2">
                  Prioridad *
                </span>
                <div
                  role="group"
                  aria-labelledby="vacancy-prioridad-label"
                  className="inline-flex rounded-lg bg-neutral-100 p-0.5"
                >
                  {(['Alta', 'Media', 'Normal'] as VacancyPriority[]).map((p) => {
                    const isSelected = formData.prioridad === p;
                    return (
                      <button
                        key={p}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => setFormData({ ...formData, prioridad: p })}
                        className={`cursor-pointer rounded-md px-4 py-1.5 text-sm font-medium transition-colors ${
                          isSelected ? 'bg-white text-neutral-900 shadow-xs' : 'text-neutral-600 hover:text-neutral-900'
                        }`}
                      >
                        {p}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Fecha Límite de Recepción (Datepicker) */}
              <div className="md:col-span-6">
                <label htmlFor="vacancy-fecha-limite" className="block text-sm font-medium text-neutral-800 mb-2">
                  Fecha límite para recibir solicitudes
                </label>
                <input
                  id="vacancy-fecha-limite"
                  type="date"
                  value={formData.fechaLimite || ''}
                  onChange={(e) => setFormData({ ...formData, fechaLimite: e.target.value })}
                  className={FIELD_CLASSES}
                />
              </div>

              {/* Responsable de la selección (lista de Ajustes, Examinadores) */}
              <div className="md:col-span-6">
                <label htmlFor="vacancy-responsable" className="block text-sm font-medium text-neutral-800 mb-2">
                  Responsable de la selección
                </label>
                <select
                  id="vacancy-responsable"
                  value={formData.responsableSeleccion}
                  onChange={(e) => setFormData({ ...formData, responsableSeleccion: e.target.value })}
                  className={FIELD_CLASSES}
                >
                  <option value="">Sin responsable</option>
                  {formData.responsableSeleccion &&
                    !knownResponsables.some(
                      (r) => normResponsableKey(r.nombre) === normResponsableKey(formData.responsableSeleccion)
                    ) && (
                      <option value={formData.responsableSeleccion}>{formData.responsableSeleccion}</option>
                    )}
                  {knownResponsables.map((resp) => (
                    <option key={resp.nombre} value={resp.nombre}>
                      {resp.cargo ? `${resp.nombre} (${resp.cargo})` : resp.nombre}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-neutral-500">Opcional. La lista se edita en Ajustes, Examinadores.</p>
              </div>

              {/* Observaciones / Notas internas (Área de texto enriquecido / textarea) */}
              <div className="md:col-span-12">
                <label htmlFor="vacancy-observaciones" className="block text-sm font-medium text-neutral-800 mb-2">
                  Observaciones internas
                </label>
                <textarea
                  id="vacancy-observaciones"
                  rows={3}
                  value={formData.observaciones || ''}
                  onChange={(e) => setFormData({ ...formData, observaciones: e.target.value })}
                  placeholder="Horario, bilingüismo, criterios de baremación o notas del tribunal"
                  className={TEXTAREA_CLASSES}
                />
              </div>
              {/* Candidatos asignados y criba */}
              <div className="md:col-span-12 space-y-4 border-t border-neutral-100 pt-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <h5 className="text-sm font-semibold text-neutral-900">
                    Candidatos asignados{' '}
                    <span className="font-normal text-neutral-500 tabular-nums">({assignedCandidates.length})</span>
                  </h5>
                  <div className="flex flex-wrap items-center gap-2">
                    {assignedCandidates.length > 0 && (
                      <Button size="sm" variant="ghost" onClick={handleRemoveAllAssigned}>
                        Quitar todos
                      </Button>
                    )}
                    <Button size="sm" disabled={activeCribaEvaluations.length === 0} onClick={handleAssignRecommended}>
                      {activeCribaEvaluations.length > 0
                        ? `Asignar los ${activeCribaEvaluations.length.toLocaleString('es-ES')} aptos`
                        : 'Ningún candidato apto'}
                    </Button>
                    <Button
                      size="sm"
                      aria-expanded={isCandidateCatalogExpanded}
                      onClick={() => setIsCandidateCatalogExpanded(!isCandidateCatalogExpanded)}
                    >
                      {isCandidateCatalogExpanded ? 'Ocultar la criba' : 'Ver la criba'}
                    </Button>
                  </div>
                </div>

                {assignedCandidates.length > 0 && (
                  <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {assignedCandidates.map((cand) => {
                      const ev = evaluationById.get(cand.id);
                      return (
                        <li
                          key={cand.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-white p-3"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-neutral-900">{cand.name}</p>
                            <p className="truncate text-xs text-neutral-500">
                              {[ev ? `${ev.afinidad}% de afinidad` : '', cand.specialty].filter(Boolean).join(', ')}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-0.5">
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
                                className={ICON_BUTTON}
                                title="Citar en el calendario"
                                aria-label={`Citar a ${cand.name} en el calendario`}
                              >
                                <CalendarPlus className="size-4" aria-hidden="true" />
                              </button>
                            )}
                            {onOpenCandidateProfile && (
                              <button
                                type="button"
                                onClick={() => onOpenCandidateProfile(cand.id, buildCurrentCribaContext())}
                                className={ICON_BUTTON}
                                title="Ver ficha"
                                aria-label={`Ver la ficha de ${cand.name}`}
                              >
                                <ExternalLink className="size-4" aria-hidden="true" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleRemoveCandidate(cand.id)}
                              className={ICON_BUTTON}
                              title="Quitar"
                              aria-label={`Quitar a ${cand.name}`}
                            >
                              <X className="size-4" aria-hidden="true" />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}

                {/* Buscador y criba sencilla */}
                {isCandidateCatalogExpanded && (
                  <div className="rounded-xl border border-neutral-200 bg-white p-4 space-y-3">
                    {/* Búsqueda, zona y vista */}
                    <div className="flex flex-wrap items-center gap-2">
                      <SearchField
                        label="Buscar candidatos"
                        value={candidateSearchQuery}
                        onChange={(e) => setCandidateSearchQuery(e.target.value)}
                        placeholder="Nombre, titulación o colegio"
                        className="min-w-56 flex-1"
                      />
                      <Select
                        label="Zona o colegio de interés"
                        value={locationDropdownValue}
                        onChange={(e) => handleLocationDropdownChange(e.target.value)}
                        active={locationDropdownValue !== 'zona_or_school'}
                        className="w-full sm:w-72"
                      >
                        <option value="zona_or_school">Colegio de la vacante o su zona</option>
                        <option value="exact_school_only">Solo este colegio</option>
                        <option value="any_location">Cualquier zona</option>
                        <optgroup label="Por zona de interés">
                          {TAXONOMY_ZONAS.filter((z) => z.id !== 'zona-sin-sede').map((z) => (
                            <option key={z.id} value={`zona:${z.id}`}>
                              Zona: {z.name}
                            </option>
                          ))}
                        </optgroup>
                        <optgroup label="Por colegio de interés">
                          {schools.map((s) => (
                            <option key={s.id} value={`school:${s.id}`}>
                              {s.codigo}: {s.nombre.replace(/^Colegio\s*/i, '').trim()} ({s.ciudad})
                            </option>
                          ))}
                        </optgroup>
                      </Select>
                      <SegmentedControl
                        ariaLabel="Candidatos que se muestran"
                        value={candidateTabFilter}
                        onChange={setCandidateTabFilter}
                        options={[
                          { value: 'recommended', label: `Aptos (${activeCribaEvaluations.length})` },
                          { value: 'assigned', label: `Asignados (${assignedCandidates.length})` },
                          { value: 'all', label: `Todos (${candidatePool.length})` },
                        ]}
                      />
                    </div>

                    {/* Filtros de la criba */}
                    <div className="space-y-2 border-t border-neutral-100 pt-3">
                      {isLoadingAllDetails && (
                        <p role="status" className="text-xs text-neutral-500">
                          Cargando los expedientes para afinar la criba…
                        </p>
                      )}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-medium text-neutral-800">Filtros de la criba</span>
                        <div className="flex flex-wrap items-center gap-2">
                          <ToggleChip
                            pressed={Boolean(cribaOptions.sortByResidenceProximity)}
                            onClick={() => toggleCribaStep('sortByResidenceProximity')}
                            icon={<Navigation aria-hidden="true" />}
                            title="Ordenar de más cerca a más lejos del colegio según la localidad de residencia"
                          >
                            Por cercanía
                          </ToggleChip>
                          {(formData.experienciaMinima || 0) > 0 && (
                            <ToggleChip
                              pressed={effectiveCribaFlags.enforceExperiencia}
                              onClick={() => toggleCribaStep('enforceExperiencia')}
                              icon={<Briefcase aria-hidden="true" />}
                            >
                              {yearsLabel(formData.experienciaMinima || 0)} de experiencia
                            </ToggleChip>
                          )}
                          {filteredEvaluations.length > 0 && (
                            <>
                              <Button
                                size="sm"
                                onClick={() =>
                                  exportCribaToSpreadsheet({
                                    vacancy: formData,
                                    evaluations: filteredEvaluations,
                                    assignedCandidateIds,
                                    schoolLabel: targetVacancySchool?.nombre || formData.nombreColegio,
                                    activeStepsSummary,
                                  })
                                }
                                title="Exportar esta criba a Excel (.csv) con los datos y el lugar de residencia"
                              >
                                <FileSpreadsheet aria-hidden="true" />
                                Exportar Excel
                              </Button>
                              <Button size="sm" onClick={() => setIsCribaPrintOpen(true)} title="Imprimir o guardar en PDF (DIN A4)">
                                <Printer aria-hidden="true" />
                                Imprimir
                              </Button>
                              <Button size="sm" onClick={handleAssignAllFiltered}>
                                Asignar los {filteredEvaluations.length.toLocaleString('es-ES')} mostrados
                              </Button>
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
                                label: 'Colegio o zona',
                                active: effectiveCribaFlags.enforceZona,
                                count: funnelStats.step1Zona,
                              },
                              {
                                num: 2,
                                key: 'excludeDocentesInPas' as const,
                                label: 'Solo no docentes',
                                active: effectiveCribaFlags.excludeDocentesInPas,
                                count: funnelStats.stepPasRole,
                              },
                              {
                                num: 3,
                                key: 'enforceCvKeywords' as const,
                                label: 'Palabras en el CV',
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
                                label: 'Zona de residencia',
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
                                key: 'enforceDeca' as const,
                                label: 'DECA',
                                active: effectiveCribaFlags.enforceDeca,
                                count: funnelStats.step5Deca,
                              },
                              {
                                num: 7,
                                key: 'enforceIdiomas' as const,
                                label: 'Idiomas',
                                active: effectiveCribaFlags.enforceIdiomas,
                                count: funnelStats.step6Idiomas,
                              },
                            ];

                        return (
                          <div
                            className={`grid gap-2 ${
                              isPasVacancy ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2 sm:grid-cols-4 xl:grid-cols-7'
                            }`}
                          >
                            {stepList.map((step) => (
                              <button
                                key={step.key}
                                type="button"
                                onClick={() => toggleCribaStep(step.key)}
                                aria-pressed={step.active}
                                title={
                                  step.active
                                    ? `${step.label}: se aplica. Pulsa para quitar el filtro.`
                                    : `${step.label}: no se aplica. Pulsa para aplicar el filtro.`
                                }
                                className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs transition-colors ${
                                  step.active
                                    ? 'border-brand-500 bg-brand-50/60 text-neutral-900'
                                    : 'border-neutral-200 bg-white text-neutral-500 hover:border-neutral-300'
                                }`}
                              >
                                <span className="flex min-w-0 items-center gap-1.5">
                                  <span
                                    aria-hidden="true"
                                    className={`flex size-3.5 shrink-0 items-center justify-center rounded ${
                                      step.active ? 'bg-brand-600 text-white' : 'border border-neutral-300 bg-white'
                                    }`}
                                  >
                                    {step.active && <Check className="size-2.5 stroke-[3]" />}
                                  </span>
                                  <span className="truncate font-medium">
                                    {step.num}. {step.label}
                                  </span>
                                </span>
                                <span
                                  className={`shrink-0 tabular-nums ${
                                    step.active && step.count === 0 ? 'font-medium text-rose-700' : 'text-neutral-500'
                                  }`}
                                >
                                  {step.count.toLocaleString('es-ES')}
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
                          <Users className="mx-auto size-8 text-neutral-300" aria-hidden="true" />
                          <p className="text-sm font-medium text-neutral-800">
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
                                isAssigned ? 'bg-brand-50/50 hover:bg-brand-50' : 'hover:bg-neutral-50'
                              }`}
                            >
                              <div className="flex items-start gap-3 min-w-0 flex-1">
                                <div
                                  aria-hidden="true"
                                  className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded border transition-colors ${
                                    isAssigned ? 'border-brand-600 bg-brand-600 text-white' : 'border-neutral-300 bg-white'
                                  }`}
                                >
                                  {isAssigned && <Check className="size-3 stroke-[3]" />}
                                </div>

                                <div className="min-w-0 flex-1 space-y-1.5">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="text-xs tabular-nums text-neutral-400">{idx + 1}.</span>
                                    <span className="text-sm font-medium text-neutral-900">{cand.name}</span>
                                    {ev.passesCore6Criba && ev.passesExperiencia ? (
                                      <span className="text-xs font-medium text-emerald-700">
                                        Apto, {ev.afinidad}% de afinidad
                                      </span>
                                    ) : (
                                      <span
                                        className="text-xs text-amber-800"
                                        title={ev.failedReasons.join('. ')}
                                      >
                                        {ev.failedReasons[0] || `Afinidad ${ev.afinidad}%`}
                                      </span>
                                    )}
                                  </div>

                                  {isPasVacancy ? (
                                    <div className="space-y-1">
                                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
                                        <span className={ev.passesZona ? 'text-emerald-700' : 'text-rose-700'}>
                                          {ev.passesZona ? '✓' : '✕'} Zona
                                        </span>
                                        <span
                                          className={
                                            ev.passesPasRole
                                              ? ev.hasPasProfileSignal
                                                ? 'text-emerald-700'
                                                : 'text-emerald-700'
                                              : 'text-rose-700'
                                          }
                                        >
                                          {ev.passesPasRole
                                            ? ev.hasPasProfileSignal
                                              ? '✓ Perfil no docente'
                                              : '✓ No docente'
                                            : '✕ Perfil docente'}
                                        </span>
                                        <span
                                          className={
                                            ev.cvKeywordTokens.length > 0
                                              ? ev.matchedCvInPdf
                                                ? 'text-emerald-700'
                                                : ev.matchedCvKeywords.length > 0
                                                ? 'text-emerald-700'
                                                : ev.hasCvPdfText
                                                ? 'text-rose-700'
                                                : 'text-amber-700'
                                              : ev.hasCvPdfText
                                              ? 'text-emerald-700'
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
                                        <p className="line-clamp-2 rounded-lg bg-neutral-50 px-2.5 py-1 text-xs text-neutral-700">
                                          <strong className="font-medium text-neutral-800">En el CV:</strong> {ev.cvKeywordSnippet}
                                        </p>
                                      )}
                                    </div>
                                  ) : (
                                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
                                      <span className={ev.passesZona ? 'text-emerald-700' : 'text-rose-700'}>
                                        {ev.passesZona ? '✓' : '✕'} Colegio
                                      </span>
                                      <span className={ev.passesZonaResidencia ? 'text-emerald-700' : 'text-rose-700'}>
                                        {ev.passesZonaResidencia ? '✓' : '✕'} Zona de residencia
                                      </span>
                                      <span className={ev.etapaMatch ? 'text-emerald-700' : 'text-rose-700'}>
                                        {ev.etapaMatch ? '✓' : '✕'} Etapa
                                      </span>
                                      <span className={ev.specialtyMatch ? 'text-emerald-700' : 'text-rose-700'}>
                                        {ev.specialtyMatch ? '✓' : '✕'} Titulación
                                      </span>
                                      <span className={ev.passesMaster ? 'text-emerald-700' : 'text-rose-700'}>
                                        {ev.passesMaster ? (ev.hasMaster ? '✓' : '–') : '✕'} Máster
                                      </span>
                                      <span className={ev.passesIdiomas ? 'text-emerald-700' : 'text-rose-700'}>
                                        {ev.passesIdiomas ? (ev.languagesCount > 0 ? '✓' : '–') : '✕'} Idiomas
                                      </span>
                                    </div>
                                  )}

                                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-600">
                                    {!isPasVacancy ? (
                                      <span className="truncate">
                                        {ev.candidateTitulacion}, {experienceLabel(ev.candidateExperienceYears).toLowerCase()}
                                      </span>
                                    ) : (
                                      <span className="truncate">{experienceLabel(ev.candidateExperienceYears)}</span>
                                    )}
                                    <span className="inline-flex shrink-0 items-center gap-1 text-xs text-neutral-600">
                                      <MapPin className="size-3.5 text-neutral-400" aria-hidden="true" />
                                      <span>Residencia: {ev.candidateResidence || 'no especificada'}</span>
                                      {ev.residenceProximityTier > 0 && (
                                        <span className="text-neutral-500">({ev.residenceProximityLabel})</span>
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
                                    className="flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100"
                                  >
                                    <ExternalLink className="size-3.5" aria-hidden="true" />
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

        {/* Acciones */}
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-neutral-200 bg-neutral-50/60 px-6 py-3">
          <Button variant="ghost" onClick={requestClose}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={(e) => handleSubmit(e as any)}>
            <Save className="size-4" aria-hidden="true" />
            {vacancyToEdit ? 'Guardar cambios' : 'Crear vacante'}
          </Button>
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
    <ConfirmDialog
      open={isDiscardConfirmOpen}
      title="¿Salir sin guardar?"
      description="Los cambios de esta vacante se perderán."
      confirmLabel="Salir sin guardar"
      cancelLabel="Seguir editando"
      tone="danger"
      onCancel={() => setIsDiscardConfirmOpen(false)}
      onConfirm={() => {
        setIsDiscardConfirmOpen(false);
        onClose();
      }}
    />
    </>
  );
};
