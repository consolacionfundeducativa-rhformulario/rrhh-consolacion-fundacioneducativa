import React, { useState, useEffect } from 'react';
import {
  Briefcase,
  ChevronRight,
  UserPlus,
  Save,
  Archive,
  ArrowUp,
  ArrowDown,
  CalendarPlus,
  GitMerge,
  FileUp,
  FileText,
  FolderOpen,
  UserRound
} from 'lucide-react';
import { Button, PageHeader, SegmentedControl, buttonClasses, cx } from '../ui';
import { ActionMenu } from '../ui/ActionMenu';
import { candidateDocumentLinks } from './driveLink';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Dialog } from '../ui/Dialog';
import { FIELD_CLASSES, SearchField, Select, TEXTAREA_CLASSES } from '../ui/Field';
import { Switch } from '../ui/Switch';
import { StatusLabel } from '../ui/StatusLabel';
import { formatCount } from '../panel/panelDates';
import { displayProperName, joinEs } from '../../utils/displayText';
import { schoolShortName } from '../../utils/schoolDisplay';
import { FormImportView } from './FormImportView';
import { ManualCandidateInput, NewCandidateModal } from './NewCandidateModal';
import { MassiveCsvImportModal } from './MassiveCsvImportModal';
import { DuplicateCandidatesModal, MergeClusterPayload } from './DuplicateCandidatesPanel';
import { AssignCandidateToVacancyModal } from './AssignCandidateToVacancyModal';
import {
  autoHealCandidate,
} from '../../services/canonicalCandidates';
import {
  buildCandidateLookupIndex,
  detectDuplicateClusters,
  findDuplicateMatch,
  mergeCandidateRecords,
} from '../../utils/candidateDuplicates';
import {
  ArchiveRecordCandidate,
  ArchiveRecordVacancy,
  Candidate,
  CandidateDetailed,
  CandidateStatus,
  ThemeConfig,
  PersonalInfo,
  TitulacionInfo,
  PostulaAInfo,
  AdministracionInfo,
  ContratacionInfo,
  ValoracionInfo,
  MotivoArchivoCandidato,
  CribaReturnContext,
  VacancyItem,
  CalendarEvent,
  CandidateNextCourseAlert,
  CandidateNextCourseNote,
  IncludeBolsaPayload
} from '../../types';
import { getCandidateDetails, getEmptyCandidateDetails } from '../../data/candidateDetailsMock';
import {
  CURSOS_ESCOLARES,
  ANIOS_NATURALES
} from '../../data/archiveMock';
import { CandidateProfileHeader, type ProfilePosition } from './CandidateProfileHeader';
import { CribaExclusionDialog } from './CribaExclusionDialog';
import { describeCribaExclusion } from '../../utils/cribaExclusion';
import { useAuth } from '../../context/AuthContext';
import { CANDIDATE_STATUS_LABEL, CANDIDATE_STATUS_OPTIONS, CANDIDATE_STATUS_TONE, languageLevel } from './candidateStatus';
import { TabPersonal } from './TabPersonal';
import { TabTitulacion } from './TabTitulacion';
import { TabPostulaA } from './TabPostulaA';
import { TabAdministracion } from './TabAdministracion';
import { TabContratacion } from './TabContratacion';
import { TabValoracion } from './TabValoracion';
import { TabProximoCurso } from './TabProximoCurso';
import { CandidatePrintModal } from './CandidatePrintModal';
import { DirectoryPrintModal } from './DirectoryPrintModal';
import { Printer, FileSpreadsheet, Trash2, ChevronLeft, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { saveCandidate, deleteCandidates, saveEvent as saveCalendarEventRemote, deleteEvent as deleteCalendarEventRemote } from '../../services/supabaseData';
import { createCandidateDriveFolder } from '../../services/googleDrive';
import { EventDetailModal } from '../calendar/EventDetailModal';
import { getSchoolsSettings, resolveSchoolRecord } from '../../utils/fundacionStorage';
import { resolveZonaIdsFromStrings } from '../../data/reportsMock';
import { SUBCATEGORIAS_PAS } from '../../data/vacanciesMock';
import { getActiveDropdownOptions } from '../../utils/fundacionStorage';
import { getCandidateMatchedPerfiles } from '../../utils/candidateKeywordSearch';
import { matchesMultilingualQuery, normalizeMultilingualText } from '../../utils/multilingualMatch';
import {
  buildArchivedByCandidateIdMap,
  isCandidateVisibleInCourse,
  normalizeAcademicYearLabel,
} from '../../utils/candidateCourseFilter';
import {
  dedupeCandidatesById,
  getCandidateRegistrationMs,
  parseDateOnlyDayMs,
  sortCandidatesByRegistrationDateDesc,
} from '../../utils/candidateDateSort';
import {
  formatIsoDateEs,
  getCandidateNextCourseSummary,
  getTodayIsoDate,
  NEXT_COURSE_MOTIVOS,
  resolveNextNaturalYear,
} from '../../utils/nextCourseAlerts';

interface CandidatesViewProps {
  candidates: Candidate[];
  allDatabaseCandidates?: Candidate[];
  detailedMap?: Record<string, CandidateDetailed>;
  archivedCandidates?: ArchiveRecordCandidate[];
  /** Vacantes archivadas, para poder anotar la contratación sin reactivarlas. */
  archivedVacancies?: ArchiveRecordVacancy[];
  vacancies?: VacancyItem[];
  academicYear?: string;
  /** Filtro de estado con el que abrir la lista (p. ej. desde «Contratados» del panel). */
  presetStatusFilter?: CandidateStatus | null;
  onConsumePresetStatusFilter?: () => void;
  theme: ThemeConfig;
  onBackToPanel: () => void;
  selectedCandidateId?: string;
  selectedTab?: 1 | 2 | 3 | 4 | 5 | 6;
  onDeleteCandidates?: (candidateIds: string[]) => void;
  onArchiveCandidates?: (
    items: Array<{ candidate: Candidate; detailed?: CandidateDetailed }>,
    cursoEscolar: string,
    anioNatural: number,
    motivo: MotivoArchivoCandidato,
    observaciones: string
  ) => Promise<void> | void;
  /**
   * Una contratación que no ha seguido: quita al candidato de la vacante, anota el caso en sus
   * observaciones y, si se pide, la reabre para una nueva selección (también si está archivada).
   */
  onReleaseFailedHire?: (args: {
    candidateId: string;
    candidateName: string;
    vacancyId: string;
    note: string;
    reopenVacancy: boolean;
  }) => Promise<void>;
  onIncludeInBolsa?: (
    items: Array<{ candidate: Candidate; detailed?: CandidateDetailed }>,
    options: IncludeBolsaPayload
  ) => Promise<void> | void;
  onMergeDuplicateCluster?: (payload: MergeClusterPayload) => Promise<void>;
  onMergeDuplicateBatch?: (payloads: MergeClusterPayload[]) => Promise<void>;
  onRefreshCandidatesScan?: () => Promise<void>;
  cribaReturnContext?: CribaReturnContext | null;
  onReturnToCriba?: () => void;
  onAssignCandidatesToVacancy?: (vacancyId: string, candidateIds: string[]) => Promise<void>;
  onCandidateDetailedUpdated?: (updatedCand: Candidate, updatedDet: CandidateDetailed) => Promise<void> | void;
  onEnsureCandidateDetail?: (candidateId: string, forceRefresh?: boolean) => Promise<CandidateDetailed | undefined>;
  onEnsureCandidateDetailsBatch?: (candidateIds: string[]) => Promise<Record<string, CandidateDetailed>>;
  onEnsureAllCandidateDetails?: () => Promise<Record<string, CandidateDetailed>>;
  loadingCandidateDetailId?: string | null;
  isLoadingAllDetails?: boolean;
  isLoadingCandidatesInitial?: boolean;
  isStreamingMoreCandidates?: boolean;
  calendarEvents?: CalendarEvent[];
  onSaveCalendarEvent?: (event: CalendarEvent) => Promise<void>;
  /** Avisa de si alguna ficha tiene cambios sin guardar, para preguntar antes de salir de Candidatos. */
  onUnsavedChangesChange?: (hasUnsaved: boolean) => void;
}

type ProfileTabId = 1 | 2 | 3 | 4 | 5 | 6;
type PrintSection = 'all' | 'personal' | 'titulacion' | 'postulaA' | 'administracion' | 'valoracion';

/** Pestañas de la ficha. `printLabel` completa «Imprimir solo …». */
const PROFILE_TABS: Array<{ id: ProfileTabId; label: string; print?: PrintSection; printLabel?: string }> = [
  { id: 1, label: 'Datos personales', print: 'personal', printLabel: 'los datos personales' },
  { id: 2, label: 'Titulación', print: 'titulacion', printLabel: 'la titulación' },
  { id: 3, label: 'Candidatura', print: 'postulaA', printLabel: 'la candidatura' },
  { id: 4, label: 'Contratación', print: 'administracion', printLabel: 'la documentación' },
  { id: 5, label: 'Valoración', print: 'valoracion', printLabel: 'la valoración' },
  { id: 6, label: 'Próximo curso' },
];

/** Etapas y áreas docentes del filtro «Etapa o perfil» (el valor es el que entiende el filtro). */
const DEPARTMENT_FILTER_OPTIONS = [
  { value: 'Educación Infantil/Primaria', label: 'Infantil y Primaria' },
  { value: 'Educación Infantil', label: 'Educación Infantil' },
  { value: 'Educación Primaria', label: 'Educación Primaria' },
  { value: 'Secundaria y Bachillerato', label: 'Secundaria y Bachillerato' },
  { value: 'Departamento de Orientación', label: 'Orientación' },
  { value: 'Área STEM & Nuevas Tecnologías', label: 'Ciencias y tecnología' },
  { value: 'Idiomas', label: 'Idiomas' },
];

const CHECKBOX_CLASSES = 'size-4 cursor-pointer rounded border-neutral-300 accent-brand-600';
const DATE_FILTER_CLASSES =
  'h-9 rounded-lg border bg-white px-2 text-sm shadow-xs transition-colors hover:border-neutral-300 focus:border-brand-500';
const PAGER_BUTTON =
  'inline-flex size-8 items-center justify-center rounded-lg text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-900 disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-4';

type DirectoryFollowUpLine = { text: string; title?: string; attention?: boolean };

/** Motivos de archivo tal como se leen en la ventana. Lo que se guarda sigue siendo la etiqueta de archiveMock. */
const ARCHIVE_REASON_TEXT: Record<MotivoArchivoCandidato, { label: string; hint: string }> = {
  bolsa_reserva: { label: 'Bolsa de reserva', hint: 'Sigue disponible para los cursos siguientes.' },
  descartado_criba: {
    label: 'Descartado en la criba',
    hint: 'No llega a los mínimos o le falta la titulación que habilita.',
  },
  no_supero_entrevista: { label: 'No superó el proceso', hint: 'Hizo la entrevista, pero no recibió oferta.' },
  baja_voluntaria: { label: 'Retiró su candidatura', hint: 'Por cambio de residencia, otro empleo u otro motivo.' },
  no_supera_prueba: { label: 'No superó el periodo de prueba', hint: 'Se le contrató, pero no continuó tras el periodo de prueba.' },
  contratado_historico: {
    label: 'Contratado en cursos anteriores',
    hint: 'Ya se incorporó; su expediente de selección pasa al histórico.',
  },
  incompatibilidad_horaria: {
    label: 'Horario o distancia',
    hint: 'No puede cubrir la jornada o el colegio le queda lejos.',
  },
  expiracion_rgpd: { label: 'Plazo de custodia cumplido', hint: 'Han pasado los 2 años de custodia que marca el RGPD.' },
};
const ARCHIVE_REASON_KEYS = Object.keys(ARCHIVE_REASON_TEXT) as MotivoArchivoCandidato[];
const DIALOG_LABEL = 'mb-1.5 block text-sm font-medium text-neutral-800';

const getDefaultNextCourseLabel = (currentCourse?: string): string => {
  const m = (currentCourse || '').match(/(\d{4})/);
  if (m) {
    const nextStart = Number(m[1]) + 1;
    const nextLabel = `${nextStart}/${String(nextStart + 1).slice(-2)}`;
    if (CURSOS_ESCOLARES.includes(nextLabel)) return nextLabel;
  }
  return CURSOS_ESCOLARES.includes('2027/28') ? '2027/28' : CURSOS_ESCOLARES[0];
};

export const CandidatesView: React.FC<CandidatesViewProps> = ({
  candidates,
  allDatabaseCandidates,
  detailedMap,
  archivedCandidates,
  archivedVacancies = [],
  vacancies = [],
  academicYear,
  presetStatusFilter,
  onConsumePresetStatusFilter,
  theme,
  onBackToPanel,
  selectedCandidateId,
  selectedTab,
  onDeleteCandidates,
  onArchiveCandidates,
  onReleaseFailedHire,
  onIncludeInBolsa,
  onMergeDuplicateCluster,
  onMergeDuplicateBatch,
  onRefreshCandidatesScan,
  cribaReturnContext,
  onReturnToCriba,
  onAssignCandidatesToVacancy,
  onCandidateDetailedUpdated,
  onEnsureCandidateDetail,
  onEnsureCandidateDetailsBatch,
  onEnsureAllCandidateDetails,
  loadingCandidateDetailId,
  isLoadingAllDetails,
  isLoadingCandidatesInitial,
  isStreamingMoreCandidates,
  calendarEvents = [],
  onSaveCalendarEvent,
  onUnsavedChangesChange,
}) => {
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [candidateIdsToAssign, setCandidateIdsToAssign] = useState<string[]>([]);
  const [isCandidateEventModalOpen, setIsCandidateEventModalOpen] = useState(false);
  const [candidateEventEditing, setCandidateEventEditing] = useState<CalendarEvent | null>(null);

  const handleConfirmAssignToVacancy = async (vacancyId: string) => {
    if (onAssignCandidatesToVacancy && candidateIdsToAssign.length > 0) {
      try {
        await onAssignCandidatesToVacancy(vacancyId, candidateIdsToAssign);
      } catch (error) {
        console.error('[CandidatesView] Error asignando a la vacante:', error);
        showFeedback('No se ha podido asignar a la vacante. Revisa la conexión e inténtalo de nuevo.');
        throw error;
      }
      setSelectedCandidateIds([]);
      setCandidateIdsToAssign([]);
      showFeedback(
        candidateIdsToAssign.length === 1
          ? 'Ficha asignada a la vacante.'
          : `${formatCount(candidateIdsToAssign.length)} fichas asignadas a la vacante.`
      );
    }
  };
  const archivedByCandidateIdMap = React.useMemo(
    () => buildArchivedByCandidateIdMap(archivedCandidates || []),
    [archivedCandidates]
  );

  const archivedBolsaCandidateIdSet = React.useMemo(() => {
    const set = new Set<string>();
    (archivedCandidates || []).forEach((a) => {
      if (a.motivoArchivo === 'bolsa_reserva' && a.candidateId) {
        set.add(a.candidateId);
      }
    });
    return set;
  }, [archivedCandidates]);

  const courseVisibleCandidates = React.useMemo(
    () =>
      sortCandidatesByRegistrationDateDesc(
        dedupeCandidatesById(
          candidates.filter((c) =>
            isCandidateVisibleInCourse(
              c,
              detailedMap?.[c.id],
              academicYear,
              archivedCandidates || [],
              archivedByCandidateIdMap
            )
          )
        )
      ),
    [candidates, academicYear, archivedCandidates, archivedByCandidateIdMap]
  );

  // Candidate Selection State
  const [candidatesList, setCandidatesList] = useState<Candidate[]>(courseVisibleCandidates);

  const [selectedCandidateIds, setSelectedCandidateIds] = useState<string[]>([]);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [candidatesToDelete, setCandidatesToDelete] = useState<string[]>([]);

  // Archive Modal State
  const [isArchiveModalOpen, setIsArchiveModalOpen] = useState(false);
  const [candidatesToArchive, setCandidatesToArchive] = useState<Candidate[]>([]);
  const [archiveCurso, setArchiveCurso] = useState<string>(academicYear || '2026/27');
  const [archiveAnio, setArchiveAnio] = useState<number>(2026);
  const [archiveMotivo, setArchiveMotivo] = useState<MotivoArchivoCandidato>('descartado_criba');
  const [archiveObservaciones, setArchiveObservaciones] = useState<string>('');
  const [archiveKeepActiveIfBolsa, setArchiveKeepActiveIfBolsa] = useState<boolean>(true);
  const [archiveTargetCourseIfBolsa, setArchiveTargetCourseIfBolsa] = useState<string>(() =>
    getDefaultNextCourseLabel(academicYear)
  );
  const [isArchiving, setIsArchiving] = useState<boolean>(false);

  // Bolsa de Reserva / Curso Sucesivo Modal State
  const [isBolsaModalOpen, setIsBolsaModalOpen] = useState(false);
  const [candidatesForBolsa, setCandidatesForBolsa] = useState<Candidate[]>([]);
  const [bolsaSourceCourse, setBolsaSourceCourse] = useState<string>(academicYear || '2026/27');
  const [bolsaTargetCourse, setBolsaTargetCourse] = useState<string>(() =>
    getDefaultNextCourseLabel(academicYear)
  );
  const [bolsaAnio, setBolsaAnio] = useState<number>(2026);
  const [bolsaKeepActive, setBolsaKeepActive] = useState<boolean>(true);
  const [bolsaObservaciones, setBolsaObservaciones] = useState<string>('');
  const [bolsaActivateAlert, setBolsaActivateAlert] = useState<boolean>(true);
  const [bolsaAlertDate, setBolsaAlertDate] = useState<string>(() => {
    const nextC = getDefaultNextCourseLabel(academicYear);
    return `${resolveNextNaturalYear(nextC)}-05-01`;
  });
  const [isSavingBolsa, setIsSavingBolsa] = useState<boolean>(false);

  const [currentCandidateId, setCurrentCandidateId] = useState<string>(
    selectedCandidateId || candidates[0]?.id || ''
  );
  const [activeTab, setActiveTab] = useState<ProfileTabId>(1);
  const [viewMode, setViewMode] = useState<'profile' | 'directory' | 'forms-inbox'>(
    selectedCandidateId ? 'profile' : 'directory'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedZone, setSelectedZone] = useState<string>('todas');
  const [selectedDepartment, setSelectedDepartment] = useState<string>('todos');
  const [profileRoleFilter, setProfileRoleFilter] = useState<'all' | 'docente' | 'no_docente' | 'pendiente_clasificar'>('all');
  const [statusFilter, setStatusFilter] = useState<'todos' | CandidateStatus>(presetStatusFilter || 'todos');
  useEffect(() => {
    if (!presetStatusFilter) return;
    setStatusFilter(presetStatusFilter);
    onConsumePresetStatusFilter?.();
  }, [presetStatusFilter, onConsumePresetStatusFilter]);
  const [nextCourseFilter, setNextCourseFilter] = useState<'todos' | 'con-alerta' | 'alertas-vencidas' | 'con-notas'>('todos');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');
  const [dateSortOrder, setDateSortOrder] = useState<'desc' | 'asc'>('desc');
  const [isNewCandidateModalOpen, setIsNewCandidateModalOpen] = useState(false);
  const [isMassiveImportModalOpen, setIsMassiveImportModalOpen] = useState(false);
  const [isDuplicatesModalOpen, setIsDuplicatesModalOpen] = useState(false);
  const [perfilesPasOptions, setPerfilesPasOptions] = useState<string[]>(() =>
    getActiveDropdownOptions('pasSubcategorias', SUBCATEGORIAS_PAS)
  );

  useEffect(() => {
    const syncDropdowns = () =>
      setPerfilesPasOptions(getActiveDropdownOptions('pasSubcategorias', SUBCATEGORIAS_PAS));
    window.addEventListener('dropdowns_settings_changed', syncDropdowns);
    return () => window.removeEventListener('dropdowns_settings_changed', syncDropdowns);
  }, []);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [isDirectoryPrintModalOpen, setIsDirectoryPrintModalOpen] = useState(false);
  const [printInitialSection, setPrintInitialSection] = useState<
    'all' | 'personal' | 'titulacion' | 'postulaA' | 'administracion' | 'valoracion'
  >('all');

  // Pagination state for high-capacity candidate directories (supporting 4,000+ candidates)
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(25);

  // Reset page when search, filters, or sort order change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedZone, selectedDepartment, statusFilter, profileRoleFilter, nextCourseFilter, dateFrom, dateTo, dateSortOrder]);

  const openPrintForSection = (
    sec?: 'all' | 'personal' | 'titulacion' | 'postulaA' | 'administracion' | 'valoracion'
  ) => {
    setPrintInitialSection(sec || 'all');
    setIsPrintModalOpen(true);
  };

  // Store ONLY locally edited candidate details (avoid cloning 4,500+ placeholders on every render/page)
  const [localDetailedEdits, setDetailedStore] = useState<Record<string, CandidateDetailed>>({});

  const getResolvedDetailed = React.useCallback(
    (candId: string): CandidateDetailed | undefined =>
      localDetailedEdits[candId] || detailedMap?.[candId],
    [localDetailedEdits, detailedMap]
  );

  /**
   * Fichas con cambios sin guardar. De cada una se apunta cómo estaba antes del primer cambio
   * (null si aún no se había cargado), para poder descartarlos.
   */
  const [unsavedDrafts, setUnsavedDrafts] = useState<Record<string, CandidateDetailed | null>>({});
  const hasUnsavedProfiles = Object.keys(unsavedDrafts).length > 0;
  const localEditsRef = React.useRef(localDetailedEdits);
  useEffect(() => {
    localEditsRef.current = localDetailedEdits;
  }, [localDetailedEdits]);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isSavingStatus, setIsSavingStatus] = useState(false);
  const [isExclusionDialogOpen, setIsExclusionDialogOpen] = useState(false);
  const [isSavingExclusion, setIsSavingExclusion] = useState(false);
  const { user: authUser } = useAuth();
  const [isLeaveConfirmOpen, setIsLeaveConfirmOpen] = useState(false);
  const pendingLeaveRef = React.useRef<(() => void) | null>(null);

  const forgetUnsaved = React.useCallback((ids: Iterable<string>) => {
    const drop = new Set(ids);
    setUnsavedDrafts((prev) => {
      if (!Object.keys(prev).some((id) => drop.has(id))) return prev;
      const next = { ...prev };
      drop.forEach((id) => delete next[id]);
      return next;
    });
  }, []);

  // Cerrar o recargar la pestaña con cambios sin guardar: el navegador pregunta.
  useEffect(() => {
    if (!hasUnsavedProfiles) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [hasUnsavedProfiles]);

  useEffect(() => {
    onUnsavedChangesChange?.(hasUnsavedProfiles);
  }, [hasUnsavedProfiles, onUnsavedChangesChange]);
  useEffect(() => () => onUnsavedChangesChange?.(false), [onUnsavedChangesChange]);

  useEffect(() => {
    setCandidatesList(courseVisibleCandidates);
    if (selectedCandidateId && courseVisibleCandidates.some((c) => c.id === selectedCandidateId)) {
      setCurrentCandidateId(selectedCandidateId);
      setViewMode('profile');
      if (selectedTab) {
        setActiveTab(selectedTab);
      }
    } else {
      if (!currentCandidateId || !courseVisibleCandidates.some((c) => c.id === currentCandidateId)) {
        if (courseVisibleCandidates.length > 0) {
          setCurrentCandidateId(courseVisibleCandidates[0].id);
        } else {
          setCurrentCandidateId('');
        }
        if (viewMode === 'profile') {
          setViewMode('directory');
        }
      }
    }
  }, [courseVisibleCandidates, selectedCandidateId, selectedTab]);

  const activeCand = React.useMemo(
    () => candidatesList.find((c) => c.id === currentCandidateId) || candidatesList[0],
    [candidatesList, currentCandidateId]
  );
  const rawDetailed = React.useMemo(
    () =>
      (currentCandidateId ? localDetailedEdits[currentCandidateId] || detailedMap?.[currentCandidateId] : undefined) ||
      (activeCand ? getCandidateDetails(activeCand) : getEmptyCandidateDetails()),
    [currentCandidateId, localDetailedEdits, detailedMap, activeCand]
  );
  const currentDetailed = React.useMemo(
    () => (activeCand ? autoHealCandidate(activeCand, rawDetailed).healedDetailed : rawDetailed),
    [activeCand, rawDetailed]
  );

  const isLoadingCurrentCandidateProfile = Boolean(
    viewMode === 'profile' &&
      currentCandidateId &&
      loadingCandidateDetailId === currentCandidateId &&
      !detailedMap?.[currentCandidateId]
  );

  // Hydrate single candidate detail when viewing their fiche
  useEffect(() => {
    if (viewMode === 'profile' && currentCandidateId && onEnsureCandidateDetail && !detailedMap?.[currentCandidateId]) {
      void onEnsureCandidateDetail(currentCandidateId);
    }
  }, [viewMode, currentCandidateId, onEnsureCandidateDetail, detailedMap]);

  // Hydrate full detailed dataset on demand when deep filters, duplicates, print, or CSV import require it
  useEffect(() => {
    if (!onEnsureAllCandidateDetails) return;
    if (
      searchQuery.trim().length > 0 ||
      selectedZone !== 'todas' ||
      selectedDepartment.startsWith('perfil:') ||
      statusFilter !== 'todos' ||
      nextCourseFilter !== 'todos' ||
      isDuplicatesModalOpen ||
      isDirectoryPrintModalOpen ||
      isMassiveImportModalOpen
    ) {
      void onEnsureAllCandidateDetails();
    }
  }, [
    searchQuery,
    selectedZone,
    selectedDepartment,
    statusFilter,
    nextCourseFilter,
    isDuplicatesModalOpen,
    isDirectoryPrintModalOpen,
    isMassiveImportModalOpen,
    onEnsureAllCandidateDetails,
  ]);

  const toastTimerRef = React.useRef<number | null>(null);
  const showFeedback = (msg: string) => {
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    setToastMessage(msg);
    toastTimerRef.current = window.setTimeout(() => setToastMessage(null), 4000);
  };
  React.useEffect(
    () => () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    },
    []
  );

  const handleExportSpreadsheet = async () => {
    const sourcePreCheck =
      selectedCandidateIds.length > 0
        ? sortedCandidates.filter((c) => selectedCandidateIds.includes(c.id))
        : sortedCandidates;

    if (sourcePreCheck.length === 0) {
      showFeedback('No hay candidatos para exportar con los filtros actuales.');
      return;
    }

    let hydratedMapSnapshot: Record<string, CandidateDetailed> = {};
    if (selectedCandidateIds.length > 0 && selectedCandidateIds.length <= 100 && onEnsureCandidateDetailsBatch) {
      showFeedback('Preparando la exportación…');
      hydratedMapSnapshot = await onEnsureCandidateDetailsBatch(sourcePreCheck.map((c) => c.id));
    } else if (onEnsureAllCandidateDetails) {
      showFeedback('Descargando las fichas para exportar…');
      hydratedMapSnapshot = await onEnsureAllCandidateDetails();
    }

    const sourceList =
      selectedCandidateIds.length > 0
        ? sortedCandidates.filter((c) => selectedCandidateIds.includes(c.id))
        : sortedCandidates;

    const escapeCsv = (val: string | number | boolean | undefined) => {
      const str = String(val ?? '').replace(/"/g, '""');
      return `"${str}"`;
    };

    const headers = [
      'Ref',
      'Fecha registro formulario',
      'Nombre y apellidos',
      'DNI / NIE',
      'Email',
      'Teléfono',
      'Ciudad',
      'Provincia',
      'Especialidad / Titulación',
      'Departamento / Etapa',
      'Colegios de interés',
      'Nivel Inglés',
      'DECA',
      'Estado',
    ];

    const rows = sourceList.map((cand) => {
      const rawDet = hydratedMapSnapshot[cand.id] || getResolvedDetailed(cand.id) || getCandidateDetails(cand);
      const { healedSummary, healedDetailed } = autoHealCandidate(cand, rawDet);
      const cleanSchools = getCleanSchools(healedDetailed.postulaA?.colegiosInteres);

      return [
        healedDetailed.refId || '',
        healedSummary.appliedDate || '',
        healedSummary.name,
        healedDetailed.personal?.dni || '',
        healedDetailed.personal?.email || healedSummary.email || '',
        healedDetailed.personal?.telefono || healedSummary.phone || '',
        healedDetailed.personal?.ciudad || healedSummary.city || '',
        healedDetailed.personal?.provincia || healedSummary.province || '',
        healedSummary.specialty,
        healedSummary.department,
        cleanSchools.join(' | ') || 'Sin sede seleccionada',
        healedDetailed.titulacion?.idiomas?.ingles || healedSummary.bilingualLevel || '',
        healedDetailed.titulacion?.master?.deca ? 'Sí' : 'No',
        healedDetailed.estadoGeneral || healedSummary.stageLabel || '',
      ]
        .map(escapeCsv)
        .join(';');
    });

    const csvContent = '\uFEFF' + [headers.map(escapeCsv).join(';'), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `candidatos_consolacion_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);

    showFeedback(
      `Hoja de cálculo exportada con ${formatCount(sourceList.length)} ${sourceList.length === 1 ? 'aspirante' : 'aspirantes'}.`
    );
  };

  const isCurrentProfileDirty =
    viewMode === 'profile' && Boolean(currentCandidateId) && currentCandidateId in unsavedDrafts;

  /** Apunta que la ficha abierta tiene cambios sin guardar (la primera vez, con cómo estaba). */
  const markProfileDirty = () => {
    const id = currentCandidateId;
    if (!id) return;
    setUnsavedDrafts((prev) =>
      id in prev ? prev : { ...prev, [id]: localDetailedEdits[id] ?? detailedMap?.[id] ?? null }
    );
  };

  /** Cambia una parte de la ficha abierta sin guardarla todavía. */
  const updateCurrentDraft = (apply: (base: CandidateDetailed) => CandidateDetailed) => {
    markProfileDirty();
    setDetailedStore((prev) => ({
      ...prev,
      [currentCandidateId]: apply(prev[currentCandidateId] || currentDetailed),
    }));
  };

  const handleUpdatePersonal = (field: keyof PersonalInfo, value: string) =>
    updateCurrentDraft((base) => ({ ...base, personal: { ...base.personal, [field]: value } }));
  const handleUpdateTitulacion = (updated: TitulacionInfo) =>
    updateCurrentDraft((base) => ({ ...base, titulacion: updated }));
  const handleUpdatePostulaA = (updated: PostulaAInfo) =>
    updateCurrentDraft((base) => ({ ...base, postulaA: updated }));
  const handleUpdateAdministracion = (updated: AdministracionInfo) =>
    updateCurrentDraft((base) => ({ ...base, administracion: updated }));
  const handleUpdateContratacion = (updated: ContratacionInfo) =>
    updateCurrentDraft((base) => ({ ...base, contratacion: updated }));
  const schoolsForHiring = React.useMemo(
    () =>
      [...getSchoolsSettings()].sort((a, b) =>
        (a.codigo || '').localeCompare(b.codigo || '', undefined, { numeric: true })
      ),
    []
  );
  /** Cierra una contratación que no ha seguido (no supera la prueba o baja voluntaria). */
  const handleCloseFailedHire = async ({ reopenVacancy }: { reopenVacancy: boolean }) => {
    const id = currentCandidateId;
    const cand = candidatesList.find((c) => c.id === id);
    if (!id || !cand) return;
    const con = currentDetailed.contratacion || {};
    const resultado = con.seguimiento === 'baja_voluntaria' ? 'causó baja voluntaria' : 'no superó el periodo de prueba';
    const fin = con.finPeriodoPrueba ? ` (fin de la prueba: ${formatIsoDateEs(con.finPeriodoPrueba)})` : '';
    const note = `Contratación anterior: ${cand.name}, ${resultado}${fin}.`;
    const finalDetailed: CandidateDetailed = { ...currentDetailed, estadoGeneral: 'Descartado' };
    try {
      const summary = buildSummaryForSave(id, finalDetailed);
      setDetailedStore((prev) => ({ ...prev, [id]: finalDetailed }));
      if (onCandidateDetailedUpdated) await onCandidateDetailedUpdated(summary, finalDetailed);
      else await saveCandidate(summary, finalDetailed);
      forgetUnsaved([id]);
      if (con.vacanteId && onReleaseFailedHire) {
        await onReleaseFailedHire({ candidateId: id, candidateName: cand.name, vacancyId: con.vacanteId, note, reopenVacancy });
      }
      if (con.decision === 'pasa_archivo' && onArchiveCandidates) {
        await onArchiveCandidates(
          [{ candidate: summary, detailed: finalDetailed }],
          con.cursoEscolar || academicYear || '2026/27',
          new Date().getFullYear(),
          con.seguimiento === 'baja_voluntaria' ? 'baja_voluntaria' : 'no_supera_prueba',
          `${note}${con.vacanteRef ? ` Vacante ${con.vacanteRef}.` : ''}`
        );
        showFeedback('Contratación cerrada y ficha pasada al Archivo.');
      } else {
        showFeedback('Contratación cerrada: ya no figura en la vacante.');
      }
    } catch (e) {
      console.error(e);
      showFeedback('No se ha podido cerrar la contratación. Revisa la conexión e inténtalo de nuevo.');
    }
  };

  const handleUpdateValoracion = (updated: ValoracionInfo) =>
    updateCurrentDraft((base) => ({ ...base, valoracion: updated }));

  /** Vuelve la ficha a como estaba antes de los cambios sin guardar. */
  const discardUnsavedChanges = (id: string) => {
    if (!(id in unsavedDrafts)) return;
    const before = unsavedDrafts[id];
    setDetailedStore((prev) => {
      const next = { ...prev };
      if (before) next[id] = before;
      else delete next[id];
      return next;
    });
    forgetUnsaved([id]);
  };

  /** Sale de la ficha abierta; si tiene cambios sin guardar, antes pregunta. */
  const leaveProfile = (action: () => void) => {
    if (isCurrentProfileDirty) {
      pendingLeaveRef.current = action;
      setIsLeaveConfirmOpen(true);
      return;
    }
    action();
  };

  /**
   * El resumen que se guarda con la ficha: el de la lista, con el nombre y el contacto al día
   * si se han cambiado en la ficha (si no, el directorio seguiría mostrando los de antes).
   */
  const buildSummaryForSave = (id: string, detailed: CandidateDetailed): Candidate => {
    const personal = detailed.personal;
    const fullName = `${personal.nombre || ''} ${personal.apellidos || ''}`.replace(/\s+/g, ' ').trim();
    const existing = candidatesList.find((c) => c.id === id);
    if (!existing) {
      return {
        id,
        name: fullName || 'Sin nombre',
        email: personal.email || '',
        phone: personal.telefono || '',
        city: personal.ciudad || undefined,
        province: personal.provincia || undefined,
        department: detailed.postulaA?.nivelesEducativos?.[0] || '',
        specialty: detailed.titulacion?.primeraTitulacion?.estudios || '',
        stage: 'revision',
        stageLabel: 'Revisión Curricular',
        source: 'Portal Claustro',
        experienceYears: 0,
        education: detailed.titulacion?.primeraTitulacion?.estudios || '',
        bilingualLevel: languageLevel(detailed.titulacion?.idiomas?.ingles),
        rating: 0,
        appliedDate: new Date().toLocaleDateString('es-ES'),
        tags: [],
      };
    }
    const saved = detailedMap?.[id];
    const before = saved ? autoHealCandidate(existing, saved).healedDetailed.personal : undefined;
    const changed = (field: 'nombre' | 'apellidos' | 'email' | 'telefono' | 'ciudad' | 'provincia') =>
      Boolean(before) && (personal[field] || '').trim() !== (before?.[field] || '').trim();
    const value = (field: 'email' | 'telefono' | 'ciudad' | 'provincia') => (personal[field] || '').trim();
    return {
      ...existing,
      name: fullName && (changed('nombre') || changed('apellidos')) ? fullName : existing.name,
      email: changed('email') && value('email') ? value('email') : existing.email,
      phone: changed('telefono') && value('telefono') ? value('telefono') : existing.phone,
      city: changed('ciudad') && value('ciudad') ? value('ciudad') : existing.city,
      province: changed('provincia') && value('provincia') ? value('provincia') : existing.province,
    };
  };

  const handleSaveData = async () => {
    const id = currentCandidateId;
    if (!id || isSavingProfile) return;
    if (isLoadingCurrentCandidateProfile) {
      showFeedback('Espera un momento: la ficha aún se está cargando.');
      return;
    }
    const savedLocal = localDetailedEdits[id];
    const detailedToSave = currentDetailed;
    setIsSavingProfile(true);
    try {
      const summary = buildSummaryForSave(id, detailedToSave);
      if (onCandidateDetailedUpdated) {
        await onCandidateDetailedUpdated(summary, detailedToSave);
      } else {
        await saveCandidate(summary, detailedToSave);
      }
      if (localEditsRef.current[id] === savedLocal) {
        forgetUnsaved([id]);
      } else {
        // Hubo más cambios mientras se guardaba: siguen pendientes sobre lo ya guardado.
        setUnsavedDrafts((prev) => (id in prev ? { ...prev, [id]: savedLocal ?? null } : prev));
      }
      showFeedback('Cambios guardados.');
    } catch (e) {
      console.error(e);
      showFeedback('No se han podido guardar los cambios. Revisa la conexión e inténtalo de nuevo.');
    } finally {
      setIsSavingProfile(false);
    }
  };

  /**
   * Guarda al momento un cambio puntual (el estado, un aviso del próximo curso) sobre la versión
   * guardada de la ficha. Los cambios a medio hacer no se guardan con él: siguen pendientes.
   */
  const saveProfileChangeNow = async (
    change: Partial<CandidateDetailed>,
    messages: { done: string; failed: string }
  ): Promise<boolean> => {
    const id = currentCandidateId;
    const cand = candidatesList.find((c) => c.id === id);
    if (!id || !cand) return false;
    const savedRaw = detailedMap?.[id] || (onEnsureCandidateDetail ? await onEnsureCandidateDetail(id) : undefined);
    const savedBase = savedRaw ? autoHealCandidate(cand, savedRaw).healedDetailed : currentDetailed;
    const keys = Object.keys(change) as Array<keyof CandidateDetailed>;
    const shown = localEditsRef.current[id] || savedBase;
    const previous = Object.fromEntries(keys.map((key) => [key, shown[key]])) as Partial<CandidateDetailed>;
    const patch = (values: Partial<CandidateDetailed>) => {
      setDetailedStore((prev) => ({ ...prev, [id]: { ...(prev[id] || savedBase), ...values } }));
      setUnsavedDrafts((prev) => {
        const draft = prev[id];
        return draft ? { ...prev, [id]: { ...draft, ...values } } : prev;
      });
    };
    patch(change);
    try {
      const detailedToSave = { ...savedBase, ...change };
      await saveCandidate(cand, detailedToSave);
      window.dispatchEvent(new CustomEvent('supabase_candidates_updated'));
      showFeedback(messages.done);
      return true;
    } catch (e) {
      console.error(e);
      patch(previous);
      showFeedback(messages.failed);
      return false;
    }
  };

  const handleUpdateGeneralStatus = async (newStatus: CandidateStatus) => {
    if (isLoadingCurrentCandidateProfile) {
      showFeedback('Espera un momento: la ficha aún se está cargando.');
      return;
    }
    setIsSavingStatus(true);
    await saveProfileChangeNow(
      { estadoGeneral: newStatus },
      {
        done: `Estado cambiado a ${CANDIDATE_STATUS_LABEL[newStatus] || newStatus}.`,
        failed: 'No se ha podido cambiar el estado. Revisa la conexión e inténtalo de nuevo.',
      }
    );
    setIsSavingStatus(false);
  };

  const handleSaveCribaExclusion = async (
    exclusion: Omit<NonNullable<CandidateDetailed['exclusionCriba']>, 'fecha' | 'por'> | null
  ) => {
    setIsSavingExclusion(true);
    const value = exclusion
      ? { ...exclusion, fecha: getTodayIsoDate(), ...(authUser?.email ? { por: authUser.email } : {}) }
      : undefined;
    const ok = await saveProfileChangeNow(
      { exclusionCriba: value },
      {
        done: value ? `${describeCribaExclusion(value)}.` : 'Vuelve a aparecer en la criba.',
        failed: 'No se ha podido guardar la exclusión. Revisa la conexión e inténtalo de nuevo.',
      }
    );
    setIsSavingExclusion(false);
    if (ok) setIsExclusionDialogOpen(false);
  };

  const handleUpdateNextCourseData = async (
    alerta: CandidateNextCourseAlert | undefined,
    notas: CandidateNextCourseNote[],
    feedbackMsg: string
  ): Promise<boolean> =>
    saveProfileChangeNow(
      { alertaProximoCurso: alerta, notasProximoCurso: notas },
      {
        done: feedbackMsg,
        failed: 'No se ha podido guardar el seguimiento. Revisa la conexión e inténtalo de nuevo.',
      }
    );

  const getCleanSchools = (rawSchools?: string[]) => {
    if (!Array.isArray(rawSchools)) return [];
    return rawSchools
      .map((s) => (s || '').trim())
      .filter(
        (s) =>
          s.length > 0 &&
          !/^(otros?|sin sede|ningun[oa]?|educaci[oó]n|orientaci[oó]n)/i.test(s)
      );
  };

  const ZONE_FILTER_OPTIONS = [
    { value: 'todas', label: 'Todas las zonas' },
    { value: 'zona-levante', label: 'Levante (Castellón)' },
    { value: 'zona-murcia', label: 'Murcia (Caravaca y Espinardo)' },
    { value: 'zona-centro', label: 'Centro (Madrid y Toledo)' },
    { value: 'zona-sede', label: 'Sede de la Fundación' },
    { value: 'zona-zaragoza', label: 'Zaragoza' },
    { value: 'zona-menorca', label: 'Menorca' },
    { value: 'zona-tarragona', label: 'Tarragona (Reus y Tortosa)' },
    { value: 'sin-zona', label: 'Sin zona' },
  ];

  const getCandidateAppliedDate = React.useCallback(
    (cand: Candidate): string => {
      if (cand.appliedDate) return cand.appliedDate;
      const resolvedDet = localDetailedEdits[cand.id] || detailedMap?.[cand.id];
      return resolvedDet
        ? autoHealCandidate(cand, resolvedDet).healedSummary.appliedDate || ''
        : '';
    },
    [localDetailedEdits, detailedMap]
  );

  const getCandidateRegSortMs = React.useCallback(
    (cand: Candidate): number => {
      if (cand.registeredAt || cand.appliedDate) {
        return getCandidateRegistrationMs(cand);
      }
      const healedDate = getCandidateAppliedDate(cand);
      return healedDate ? getCandidateRegistrationMs({ ...cand, appliedDate: healedDate }) : -1;
    },
    [getCandidateAppliedDate]
  );

  const dateFromMs = dateFrom ? parseDateOnlyDayMs(dateFrom) : -1;
  const dateToMs = dateTo ? parseDateOnlyDayMs(dateTo) : -1;
  const hasDateRangeFilter = dateFromMs !== -1 || dateToMs !== -1;

  const formatInputDateEs = (isoDate: string) => {
    const parts = isoDate.split('-');
    return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : isoDate;
  };

  const deferredSearchQuery = React.useDeferredValue(searchQuery);

  const getCandidateProfileRole = (c: Candidate, detailed?: CandidateDetailed): 'docente' | 'no_docente' | 'ambos' | 'pendiente_clasificar' => {
    const raw = detailed || localDetailedEdits[c.id] || detailedMap?.[c.id] || getCandidateDetails(c);
    const text = normalizeMultilingualText([c.department, c.specialty, c.education, ...(c.tags || []), raw?.postulaA?.nivelesEducativos?.join(' ') || '', raw?.postulaA?.comentarios || ''].join(' '));
    const hasPas = /pas|administracion y servicios|personal de administracion|porteria|conserje|recepcion|mantenimiento|limpieza|cocina|comedor|vetllador|monitor/.test(text);
    const hasDoc = /infantil|primaria|secundaria|bachillerato|orientacion|profesor|maestro|docente|master.*profesorado|magisterio|pedagogia/.test(text);
    if (hasPas && hasDoc) return 'ambos';
    if (hasPas) return 'no_docente';
    if (hasDoc) return 'docente';
    return 'pendiente_clasificar';
  };

  const filteredCandidates = React.useMemo(() => {
    const trimmedQuery = deferredSearchQuery.trim();
    if (
      !trimmedQuery &&
      selectedZone === 'todas' &&
      selectedDepartment === 'todos' &&
      statusFilter === 'todos' &&
      nextCourseFilter === 'todos' &&
      profileRoleFilter === 'all' &&
      !hasDateRangeFilter
    ) {
      return candidatesList;
    }

    const normStr = (s?: string) => normalizeMultilingualText(s);
    const needsPerfilMatch = selectedDepartment.startsWith('perfil:') || trimmedQuery.length > 0;
    const needsNextCourseMatch = nextCourseFilter !== 'todos' || trimmedQuery.length > 0;
    const selNorm = selectedDepartment !== 'todos' && !selectedDepartment.startsWith('perfil:')
      ? normStr(selectedDepartment)
      : '';
    const rawPerfil = selectedDepartment.startsWith('perfil:') ? selectedDepartment.slice(7) : '';
    const targetPerfilNorm = rawPerfil ? normStr(rawPerfil) : '';

    return candidatesList.filter((c) => {
      const candDetailed = localDetailedEdits[c.id] || detailedMap?.[c.id];

      if (statusFilter !== 'todos' && (candDetailed?.estadoGeneral || 'En Proceso') !== statusFilter) return false;

      if (profileRoleFilter !== 'all') {
        const role = getCandidateProfileRole(c, candDetailed);
        if (profileRoleFilter === 'docente' && role !== 'docente' && role !== 'ambos') return false;
        if (profileRoleFilter === 'no_docente' && role !== 'no_docente' && role !== 'ambos') return false;
        if (profileRoleFilter === 'pendiente_clasificar' && role !== 'pendiente_clasificar') return false;
      }

      if (hasDateRangeFilter) {
        const candMs = parseDateOnlyDayMs(getCandidateAppliedDate(c));
        if (candMs === -1) return false;
        if (dateFromMs !== -1 && candMs < dateFromMs) return false;
        if (dateToMs !== -1 && candMs > dateToMs) return false;
      }

      const cleanSchools =
        selectedZone !== 'todas' || trimmedQuery.length > 0
          ? getCleanSchools(candDetailed?.postulaA?.colegiosInteres)
          : [];

      if (selectedZone !== 'todas') {
        const candZonas = cleanSchools.length > 0 ? resolveZonaIdsFromStrings(cleanSchools) : [];
        if (selectedZone === 'sin-zona') {
          if (candZonas.length > 0) return false;
        } else if (!candZonas.includes(selectedZone)) {
          return false;
        }
      }

      const matchedPerfiles = needsPerfilMatch ? getCandidateMatchedPerfiles(c, candDetailed) : [];

      if (selectedDepartment !== 'todos') {
        if (selectedDepartment.startsWith('perfil:')) {
          if (!matchedPerfiles.some((p) => normStr(p) === targetPerfilNorm)) {
            const extraFallback = normStr(
              [
                c.specialty,
                c.department,
                c.education,
                ...(c.tags || []),
                candDetailed?.titulacion?.primeraTitulacion?.estudios,
                candDetailed?.titulacion?.segundaTitulacion?.estudios,
                candDetailed?.titulacion?.master?.estudios,
                candDetailed?.postulaA?.vacanteEspecifica,
                candDetailed?.postulaA?.comentarios,
                candDetailed?.personal?.cvTextoExtraido,
                candDetailed?.postulaA?.cvTextoExtraido,
              ]
                .filter(Boolean)
                .join(' ')
            );
            if (!matchesMultilingualQuery(extraFallback, rawPerfil)) return false;
          }
        } else {
          const candTextFull = normStr(
            [
              c.department,
              c.specialty,
              c.education,
              ...(c.tags || []),
              candDetailed?.titulacion?.primeraTitulacion?.estudios || '',
              candDetailed?.titulacion?.segundaTitulacion?.estudios || '',
              ...(candDetailed?.postulaA?.nivelesEducativos || []),
            ].join(' ')
          );

          let deptOk = false;
          if (selNorm.includes('infantil') && selNorm.includes('primaria')) {
            deptOk = candTextFull.includes('infantil') || candTextFull.includes('primaria') || candTextFull.includes('parvulari');
          } else if (selNorm.includes('infantil')) {
            deptOk = candTextFull.includes('infantil') || candTextFull.includes('parvulari');
          } else if (selNorm.includes('primaria')) {
            deptOk = candTextFull.includes('primaria');
          } else if (selNorm.includes('secundaria') || selNorm.includes('bachillerato')) {
            deptOk = candTextFull.includes('secundaria') || candTextFull.includes('bachillerato') || candTextFull.includes('batxillerat') || candTextFull.includes('eso');
          } else if (selNorm.includes('orientacion') || selNorm.includes('orientacio')) {
            deptOk = candTextFull.includes('orientacion') || candTextFull.includes('orientacio') || candTextFull.includes('psicopedagog');
          } else if (selNorm.includes('pas')) {
            deptOk = candTextFull.includes('pas') || candTextFull.includes('administracion y servicios');
          } else if (selNorm.includes('stem')) {
            deptOk = /stem|tecnologia|matematic|fisica|quimica|informatica|computacion|ingenier|enginyer|robotica|\bia\b/.test(candTextFull);
          } else if (selNorm.includes('idiomas') || selNorm.includes('idiomes')) {
            deptOk = /ingles|angles|english|frances|francais|catalan|valenciano|idiomas|idiomes|traduccion/.test(candTextFull);
          } else {
            deptOk = candTextFull.includes(selNorm) || selNorm.includes(candTextFull);
          }
          if (!deptOk) return false;
        }
      }

      const nextCourseSummary = needsNextCourseMatch
        ? getCandidateNextCourseSummary(candDetailed, c)
        : null;

      if (nextCourseFilter !== 'todos' && nextCourseSummary) {
        if (nextCourseFilter === 'con-alerta' && !nextCourseSummary.hasActiveAlert) return false;
        if (nextCourseFilter === 'alertas-vencidas' && !nextCourseSummary.isDueOrToday) return false;
        if (
          nextCourseFilter === 'con-notas' &&
          nextCourseSummary.notes.length === 0 &&
          !nextCourseSummary.hasActiveAlert
        ) {
          return false;
        }
      }

      if (trimmedQuery) {
        const schoolsText = cleanSchools.join(' ');
        const dniText = candDetailed?.personal?.dni || '';
        const combinedSearchable = [
          c.name,
          c.specialty,
          c.department,
          c.email,
          dniText,
          schoolsText,
          c.city,
          c.province,
          nextCourseSummary?.searchableText || '',
          c.education,
          ...(c.tags || []),
          candDetailed?.titulacion?.primeraTitulacion?.estudios,
          candDetailed?.titulacion?.segundaTitulacion?.estudios,
          candDetailed?.titulacion?.master?.estudios,
          candDetailed?.postulaA?.vacanteEspecifica,
          candDetailed?.postulaA?.comentarios,
          candDetailed?.personal?.cvTextoExtraido,
          candDetailed?.postulaA?.cvTextoExtraido,
          ...matchedPerfiles,
        ]
          .filter(Boolean)
          .join(' ');
        if (!matchesMultilingualQuery(combinedSearchable, trimmedQuery)) return false;
      }

      return true;
    });
  }, [
    candidatesList,
    deferredSearchQuery,
    selectedZone,
    selectedDepartment,
    statusFilter,
    profileRoleFilter,
    nextCourseFilter,
    hasDateRangeFilter,
    dateFromMs,
    dateToMs,
    localDetailedEdits,
    detailedMap,
    getCandidateAppliedDate,
  ]);

  const nextCourseStats = React.useMemo(() => {
    let activeAlertsCount = 0;
    let dueAlertsCount = 0;
    let withNotesCount = 0;
    for (const cand of candidatesList) {
      const det = localDetailedEdits[cand.id] || detailedMap?.[cand.id] || cand.detailedData;
      if (
        !det ||
        (!det.alertaProximoCurso && (!det.notasProximoCurso || det.notasProximoCurso.length === 0))
      ) {
        continue;
      }
      const nc = getCandidateNextCourseSummary(det, cand);
      if (nc.hasActiveAlert) activeAlertsCount += 1;
      if (nc.isDueOrToday) dueAlertsCount += 1;
      if (nc.notes.length > 0 || nc.hasActiveAlert) withNotesCount += 1;
    }
    return { activeAlertsCount, dueAlertsCount, withNotesCount };
  }, [candidatesList, localDetailedEdits, detailedMap]);

  const sortedCandidates = React.useMemo(() => {
    if (dateSortOrder === 'desc') {
      return filteredCandidates;
    }
    return [...filteredCandidates].sort((a, b) => {
      const aMs = getCandidateRegSortMs(a);
      const bMs = getCandidateRegSortMs(b);
      if (aMs === -1 && bMs === -1) return 0;
      if (aMs === -1) return 1;
      if (bMs === -1) return -1;
      return aMs - bMs;
    });
  }, [filteredCandidates, dateSortOrder, getCandidateRegSortMs]);

  const toggleDateSortOrder = () => {
    setDateSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
  };

  // Pagination calculations
  const totalPages = Math.max(1, Math.ceil(sortedCandidates.length / pageSize));
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (safeCurrentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, sortedCandidates.length);
  const paginatedCandidates = React.useMemo(
    () => sortedCandidates.slice(startIndex, endIndex),
    [sortedCandidates, startIndex, endIndex]
  );

  // Hydrate detailed blobs ONLY for the currently visible directory page rows
  useEffect(() => {
    if (viewMode !== 'directory' || !onEnsureCandidateDetailsBatch || paginatedCandidates.length === 0) return;
    const missingIds = paginatedCandidates
      .map((c) => c.id)
      .filter((id) => !detailedMap?.[id]);
    if (missingIds.length > 0) {
      void onEnsureCandidateDetailsBatch(missingIds);
    }
  }, [viewMode, paginatedCandidates, detailedMap, onEnsureCandidateDetailsBatch]);

  const selectedCandidateIdSet = React.useMemo(
    () => new Set(selectedCandidateIds),
    [selectedCandidateIds]
  );

  const allCurrentPageSelected =
    paginatedCandidates.length > 0 &&
    paginatedCandidates.every((c) => selectedCandidateIdSet.has(c.id));

  const handleToggleSelectAll = () => {
    if (allCurrentPageSelected) {
      const pageIds = new Set(paginatedCandidates.map((c) => c.id));
      setSelectedCandidateIds((prev) => prev.filter((id) => !pageIds.has(id)));
    } else {
      const pageIds = paginatedCandidates.map((c) => c.id);
      setSelectedCandidateIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const handleSelectAllFiltered = () => {
    setSelectedCandidateIds(filteredCandidates.map((c) => c.id));
  };

  const handleToggleSelectCandidate = (id: string) => {
    setSelectedCandidateIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const openDeleteModal = (ids: string[]) => {
    setCandidatesToDelete(ids);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    const idsToRemove = candidatesToDelete;
    const removeSet = new Set(idsToRemove);
    const removed = candidatesList.filter((c) => removeSet.has(c.id));
    setCandidatesList((prev) => prev.filter((c) => !removeSet.has(c.id)));
    setSelectedCandidateIds((prev) => prev.filter((id) => !removeSet.has(id)));
    forgetUnsaved(removeSet);
    setIsDeleteModalOpen(false);
    setCandidatesToDelete([]);
    try {
      await deleteCandidates(idsToRemove);
      if (onDeleteCandidates) {
        onDeleteCandidates(idsToRemove);
      }
      showFeedback(
        idsToRemove.length === 1 ? 'Ficha eliminada.' : `${formatCount(idsToRemove.length)} fichas eliminadas.`
      );
    } catch (e) {
      console.error(e);
      // No se ha borrado nada: vuelven a la lista.
      setCandidatesList((prev) => {
        const present = new Set(prev.map((c) => c.id));
        return sortCandidatesByRegistrationDateDesc([...prev, ...removed.filter((c) => !present.has(c.id))]);
      });
      showFeedback(
        `No se ${idsToRemove.length === 1 ? 'ha podido eliminar la ficha' : 'han podido eliminar las fichas'}. Revisa la conexión e inténtalo de nuevo.`
      );
    }
  };

  const openArchiveModal = (items: Candidate[]) => {
    if (items.length === 0) return;
    setCandidatesToArchive(items);
    if (items.length === 1) {
      const det = getResolvedDetailed(items[0].id) || getCandidateDetails(items[0]);
      if (det.estadoGeneral === 'Contratado' || items[0].stage === 'contratado') {
        setArchiveMotivo('contratado_historico');
      } else {
        setArchiveMotivo('bolsa_reserva');
      }
    } else {
      setArchiveMotivo('bolsa_reserva');
    }
    setArchiveKeepActiveIfBolsa(true);
    setArchiveTargetCourseIfBolsa(getDefaultNextCourseLabel(academicYear));
    setArchiveObservaciones('');
    setIsArchiveModalOpen(true);
  };

  const openBolsaModal = (items: Candidate[]) => {
    if (items.length === 0) return;
    const src = academicYear || '2026/27';
    const nextTgt = getDefaultNextCourseLabel(src);
    setCandidatesForBolsa(items);
    setBolsaSourceCourse(src);
    setBolsaTargetCourse(nextTgt);
    setBolsaKeepActive(true);
    setBolsaObservaciones('');
    setBolsaActivateAlert(true);
    setBolsaAlertDate(`${resolveNextNaturalYear(nextTgt)}-05-01`);
    setIsBolsaModalOpen(true);
  };

  const executeIncludeBolsaForItems = async (
    targetItems: Candidate[],
    payload: IncludeBolsaPayload
  ) => {
    const missingIds = targetItems.filter((c) => !detailedMap?.[c.id]).map((c) => c.id);
    const hydratedBatch =
      missingIds.length > 0 && onEnsureCandidateDetailsBatch
        ? await onEnsureCandidateDetailsBatch(missingIds)
        : {};

    const prepared = targetItems.map((cand) => {
      const rawDet = hydratedBatch[cand.id] || getResolvedDetailed(cand.id);
      if (!rawDet) {
        return { candidate: cand, detailed: undefined };
      }
      const { healedSummary, healedDetailed } = autoHealCandidate(cand, rawDet);
      return { candidate: healedSummary, detailed: healedDetailed };
    });

    if (onIncludeInBolsa) {
      await onIncludeInBolsa(prepared, payload);
    } else if (!payload.keepActiveInNextCourse && onArchiveCandidates) {
      await onArchiveCandidates(
        prepared,
        payload.sourceCourse,
        payload.anioNatural,
        'bolsa_reserva',
        `Reservado para curso sucesivo ${payload.targetCourse}. ${payload.observaciones}`.trim()
      );
    }

    const activeCourseNorm = normalizeAcademicYearLabel(academicYear || '2026/27');
    const targetCourseNorm = normalizeAcademicYearLabel(payload.targetCourse);
    const sourceCourseNorm = normalizeAcademicYearLabel(payload.sourceCourse);
    const leavesCurrentCourse =
      !payload.keepActiveInNextCourse ||
      targetCourseNorm !== activeCourseNorm ||
      sourceCourseNorm === activeCourseNorm;

    if (leavesCurrentCourse) {
      const movedIds = new Set(targetItems.map((c) => c.id));
      const remaining = candidatesList.filter((c) => !movedIds.has(c.id));
      setCandidatesList(remaining);
      setSelectedCandidateIds((prev) => prev.filter((id) => !movedIds.has(id)));
      forgetUnsaved(movedIds);
      if (movedIds.has(currentCandidateId)) {
        setCurrentCandidateId(remaining[0]?.id || '');
        if (viewMode === 'profile') {
          setViewMode('directory');
        }
      }
    }

    const firstName = displayProperName(prepared[0]?.candidate.name);
    if (payload.keepActiveInNextCourse) {
      showFeedback(
        prepared.length === 1
          ? `La ficha de ${firstName} pasa al curso ${payload.targetCourse} y queda en la bolsa de reserva.`
          : `${formatCount(prepared.length)} fichas pasan al curso ${payload.targetCourse} y quedan en la bolsa de reserva.`
      );
    } else {
      showFeedback(
        prepared.length === 1
          ? `La ficha de ${firstName} queda en la bolsa de reserva, dentro de Archivo.`
          : `${formatCount(prepared.length)} fichas quedan en la bolsa de reserva, dentro de Archivo.`
      );
    }
  };

  const handleConfirmBolsaModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (candidatesForBolsa.length === 0 || isSavingBolsa) return;
    setIsSavingBolsa(true);
    try {
      const targetYear = resolveNextNaturalYear(bolsaTargetCourse);
      const cleanObs = bolsaObservaciones.trim();
      const autoAlert: CandidateNextCourseAlert | undefined = bolsaActivateAlert
        ? {
            activa: true,
            resuelta: false,
            cursoObjetivo: bolsaTargetCourse,
            anioObjetivo: targetYear,
            fechaAlerta: bolsaAlertDate || `${targetYear}-05-01`,
            prioridad: 'alta',
            motivo: NEXT_COURSE_MOTIVOS[0],
            resumen: cleanObs || `Reservado para el curso ${bolsaTargetCourse}`,
            actualizadaEn: getTodayIsoDate(),
          }
        : undefined;
      const autoNote: CandidateNextCourseNote | undefined = cleanObs
        ? {
            id: `nc-note-bolsa-${Date.now()}`,
            texto: cleanObs,
            categoria: 'Reserva en Bolsa de próximo curso',
            cursoObjetivo: bolsaTargetCourse,
            anioObjetivo: targetYear,
            fechaCreacion: getTodayIsoDate(),
            autor: 'Equipo RRHH',
          }
        : undefined;

      await executeIncludeBolsaForItems(candidatesForBolsa, {
        sourceCourse: bolsaSourceCourse,
        targetCourse: bolsaTargetCourse,
        anioNatural: bolsaAnio,
        observaciones: cleanObs,
        keepActiveInNextCourse: bolsaKeepActive,
        alertaProximoCurso: autoAlert,
        notaProximoCurso: autoNote,
      });
      setIsBolsaModalOpen(false);
      setCandidatesForBolsa([]);
      setBolsaObservaciones('');
    } catch (err) {
      console.error('Error al incluir en bolsa:', err);
      showFeedback('No se ha podido incluir en la bolsa. Revisa la conexión e inténtalo de nuevo.');
    } finally {
      setIsSavingBolsa(false);
    }
  };

  const handleConfirmArchive = async (e: React.FormEvent) => {
    e.preventDefault();
    if (candidatesToArchive.length === 0 || isArchiving) return;

    setIsArchiving(true);

    // Si es Bolsa de Reserva y desea mantener activos en el curso sucesivo (sin perder ningún candidato)
    if (archiveMotivo === 'bolsa_reserva' && archiveKeepActiveIfBolsa && onIncludeInBolsa) {
      const targetItems = [...candidatesToArchive];
      setIsArchiveModalOpen(false);
      setCandidatesToArchive([]);
      try {
        await executeIncludeBolsaForItems(targetItems, {
          sourceCourse: archiveCurso,
          targetCourse: archiveTargetCourseIfBolsa,
          anioNatural: archiveAnio,
          observaciones: archiveObservaciones.trim(),
          keepActiveInNextCourse: true,
        });
      } catch (err) {
        console.error('Error al incluir en bolsa:', err);
        showFeedback('No se ha podido incluir en la bolsa. Revisa la conexión e inténtalo de nuevo.');
      } finally {
        setArchiveObservaciones('');
        setIsArchiving(false);
      }
      return;
    }

    const archivedIds = new Set(candidatesToArchive.map((c) => c.id));
    const missingArchiveIds = candidatesToArchive.filter((c) => !detailedMap?.[c.id]).map((c) => c.id);
    const hydratedArchiveBatch =
      missingArchiveIds.length > 0 && onEnsureCandidateDetailsBatch
        ? await onEnsureCandidateDetailsBatch(missingArchiveIds)
        : {};

    const itemsToArchive = candidatesToArchive.map((cand) => {
      const rawDet =
        hydratedArchiveBatch[cand.id] || getResolvedDetailed(cand.id);
      if (!rawDet) {
        return { candidate: cand, detailed: undefined };
      }
      const { healedSummary, healedDetailed } = autoHealCandidate(cand, rawDet);
      return { candidate: healedSummary, detailed: healedDetailed };
    });

    const remaining = candidatesList.filter((c) => !archivedIds.has(c.id));
    setCandidatesList(remaining);
    setSelectedCandidateIds((prev) => prev.filter((id) => !archivedIds.has(id)));
    forgetUnsaved(archivedIds);

    if (archivedIds.has(currentCandidateId)) {
      setCurrentCandidateId(remaining[0]?.id || '');
      if (viewMode === 'profile') {
        setViewMode('directory');
      }
    }

    setIsArchiveModalOpen(false);
    setCandidatesToArchive([]);
    try {
      if (onArchiveCandidates) {
        await onArchiveCandidates(
          itemsToArchive,
          archiveCurso,
          archiveAnio,
          archiveMotivo,
          archiveObservaciones
        );
      } else {
        await deleteCandidates(Array.from(archivedIds));
      }
      showFeedback(
        itemsToArchive.length === 1
          ? `Ficha de ${displayProperName(itemsToArchive[0].candidate.name)} archivada.`
          : `${formatCount(itemsToArchive.length)} fichas archivadas.`
      );
    } catch (err) {
      console.error('Error al archivar candidatos:', err);
      showFeedback('No se ha podido archivar. Revisa la conexión e inténtalo de nuevo.');
    } finally {
      setArchiveObservaciones('');
      setIsArchiving(false);
    }
  };

  const handleImportCandidateFromForm = (sub: any) => {
    const newId = `cand-${sub.dni ? String(sub.dni).toLowerCase().replace(/[^a-z0-9]/g, '') : Date.now()}`;
    const nombreCompleto = sub.nombre && sub.apellidos
      ? `${sub.nombre} ${sub.apellidos}`
      : sub.apellidosNombre || sub.nombre || 'Candidato Google Forms';
    const titulacion = String(sub.titulacion || '').trim();
    const nivelIngles = String(sub.nivelIngles || '').trim();
    const appliedDate = sub.timestamp
      ? String(sub.timestamp).split(' ')[0]
      : new Date().toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });

    // Solo se usan los datos que trae el formulario: nunca se rellenan valores inventados.
    const newCandidate: Candidate = {
      id: newId,
      name: nombreCompleto,
      email: sub.email || '',
      phone: sub.telefono || '',
      department: sub.etapaInteres || '',
      specialty: titulacion,
      stage: 'revision',
      stageLabel: 'Revisión Curricular',
      source: 'Portal Claustro',
      experienceYears: 0,
      education: titulacion,
      bilingualLevel: nivelIngles || 'No especificado',
      rating: 0,
      appliedDate,
      registeredAt: sub.timestamp || new Date().toISOString(),
      tags: [
        'Google Forms',
        ...(sub.deca === 'Sí' || sub.deca === true ? ['DECA'] : []),
        ...(nivelIngles ? [`Inglés ${nivelIngles}`] : []),
      ],
    };

    const baseDetailed = getEmptyCandidateDetails(newCandidate);

    const newDetailed: CandidateDetailed = {
      ...baseDetailed,
      id: newId,
      refId: `Ref: ${String(candidatesList.length + 1).padStart(2, '0')}/${new Date().getFullYear()}`,
      driveFolderUrl: sub.driveFolderUrl || baseDetailed.driveFolderUrl,
      estadoGeneral: 'En Proceso',
      personal: {
        ...baseDetailed.personal,
        dni: sub.dni || '',
        apellidos: sub.apellidos || baseDetailed.personal.apellidos,
        nombre: sub.nombre || baseDetailed.personal.nombre,
        fechaNacimiento: sub.fechaNacimiento || '',
        telefono: sub.telefono || '',
        email: sub.email || '',
        ciudad: sub.ciudad || '',
        provincia: sub.provincia || '',
      },
      titulacion: {
        ...baseDetailed.titulacion,
        primeraTitulacion: {
          estudios: titulacion,
          universidad: sub.universidad || '',
          anioFinalizacion: sub.anoFinalizacion ? String(sub.anoFinalizacion) : '',
        },
        master: {
          estudios: sub.master === 'SÍ' || sub.master === 'Sí' ? 'Máster Profesorado' : '',
          universidad: '',
          anioFinalizacion: '',
          deca: sub.deca === 'Sí' || sub.deca === true,
        },
        idiomas: {
          ...baseDetailed.titulacion.idiomas,
          ingles: nivelIngles,
          valenciano: sub.nivelValenciano || '',
          certificadoCapacitacion: sub.capacitacionIdiomas === 'Valenciano',
        },
      },
      postulaA: {
        ...baseDetailed.postulaA,
        practicasCurriculares: sub.practicasCentros === 'Sí',
        centroPracticas: sub.centroPracticas || '',
        vinculacionConsolacion: sub.vinculacionConsolacion || 'Ninguna',
        colegiosInteres: sub.colegiosInteres ? [sub.colegiosInteres] : [],
        comoConocioOferta: sub.comoConocioOferta || '',
      },
      administracion: {
        ...baseDetailed.administracion,
        nif: sub.dni || '',
      },
    };

    // Control automático de duplicados por DNI / Email frente a la BD actual y archivo
    const poolCandidates = allDatabaseCandidates || candidatesList;
    const mergedMapForDup = { ...(detailedMap || {}), ...localDetailedEdits };
    const lookupIndex = buildCandidateLookupIndex(poolCandidates, mergedMapForDup, archivedCandidates || []);
    const dupMatch = findDuplicateMatch(newCandidate, newDetailed, lookupIndex);

    if (dupMatch) {
      const merged = mergeCandidateRecords(
        dupMatch.existingCandidate,
        dupMatch.existingDetailed,
        newCandidate,
        newDetailed,
        { preferIncomingContact: true }
      );
      const targetId = merged.mergedCandidate.id;
      setCandidatesList((prev) => {
        const existsInList = prev.some((c) => c.id === targetId);
        return sortCandidatesByRegistrationDateDesc(
          existsInList
            ? prev.map((c) => (c.id === targetId ? merged.mergedCandidate : c))
            : [merged.mergedCandidate, ...prev]
        );
      });
      setDetailedStore((prev) => ({ ...prev, [targetId]: merged.mergedDetailed }));
      setCurrentCandidateId(targetId);
      setViewMode('profile');
      try {
        saveCandidate(merged.mergedCandidate, merged.mergedDetailed, sub).catch(console.error);
      } catch (e) {
        console.error(e);
      }
      showFeedback(
        `¡Coincidencia por ${dupMatch.matchType.toUpperCase()}! Ficha de ${merged.mergedCandidate.name} actualizada sin crear duplicados.`
      );
      return;
    }

    setCandidatesList((prev) =>
      sortCandidatesByRegistrationDateDesc(
        dedupeCandidatesById([newCandidate, ...prev])
      )
    );
    setDetailedStore((prev) => ({ ...prev, [newId]: newDetailed }));
    setCurrentCandidateId(newId);
    setViewMode('profile');
    try {
      saveCandidate(newCandidate, newDetailed, sub).catch(console.error);
    } catch (e) {
      console.error(e);
    }
    showFeedback(`¡Candidata ${nombreCompleto} importada con éxito! Accediendo a sus 5 pestañas de expediente.`);
  };

  const buildManualCandidateObjects = (
    id: string,
    data: ManualCandidateInput,
    driveUrl?: string
  ): { candidate: Candidate; detailed: CandidateDetailed } => {
    const newCandidate: Candidate = {
      id,
      name: `${data.nombre} ${data.apellidos}`.trim(),
      email: data.email,
      phone: data.telefono,
      department: data.department,
      specialty: data.specialty,
      stage: 'revision',
      stageLabel: 'Revisión Curricular',
      source: 'Portal Claustro',
      experienceYears: 4,
      education: data.education,
      bilingualLevel: data.bilingualLevel,
      rating: 4.9,
      appliedDate: new Date().toLocaleDateString('es-ES'),
      registeredAt: new Date().toISOString(),
      tags: ['Alta Manual', data.deca ? 'DECA' : 'Sin DECA', data.bilingualLevel],
      city: data.ciudad,
      province: data.provincia,
    };
    const empty = getEmptyCandidateDetails(newCandidate);
    const newDetailed: CandidateDetailed = {
      ...empty,
      id,
      refId: `Ref: ${String(candidatesList.length + 1).padStart(2, '0')}/2026`,
      driveFolderUrl: driveUrl || empty.driveFolderUrl,
      estadoGeneral: 'En Proceso',
      personal: {
        ...empty.personal,
        apellidos: data.apellidos,
        nombre: data.nombre,
        dni: data.dni,
        email: data.email,
        ciudad: data.ciudad,
        provincia: data.provincia,
        telefono: data.telefono,
      },
      titulacion: {
        ...empty.titulacion,
        primeraTitulacion: {
          ...empty.titulacion.primeraTitulacion,
          estudios: data.education,
        },
        idiomas: {
          ...empty.titulacion.idiomas,
          ingles: data.bilingualLevel,
        },
        master: {
          ...empty.titulacion.master,
          deca: data.deca,
        },
      },
      administracion: {
        ...empty.administracion,
        nif: data.dni,
        driveSyncStatus: 'sincronizado',
        ultimaSincronizacionDrive: `Hoy, ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
      },
    };
    return { candidate: newCandidate, detailed: newDetailed };
  };

  const handleMergeManualIntoExisting = async (
    existingCandidateId: string,
    data: ManualCandidateInput
  ) => {
    const pool = allDatabaseCandidates || candidatesList;
    const baseCand = pool.find((c) => c.id === existingCandidateId);
    if (!baseCand) return;
    const baseDet = getResolvedDetailed(existingCandidateId) || getCandidateDetails(baseCand);
    const incoming = buildManualCandidateObjects(existingCandidateId, data);

    const { mergedCandidate, mergedDetailed } = mergeCandidateRecords(
      baseCand,
      baseDet,
      incoming.candidate,
      incoming.detailed,
      { preferIncomingContact: true }
    );

    setCandidatesList((prev) => {
      const exists = prev.some((c) => c.id === existingCandidateId);
      return sortCandidatesByRegistrationDateDesc(
        exists
          ? prev.map((c) => (c.id === existingCandidateId ? mergedCandidate : c))
          : [mergedCandidate, ...prev]
      );
    });
    setDetailedStore((prev) => ({ ...prev, [existingCandidateId]: mergedDetailed }));
    setCurrentCandidateId(existingCandidateId);
    setViewMode('profile');
    try {
      await saveCandidate(mergedCandidate, mergedDetailed);
    } catch (e) {
      console.error(e);
    }
    showFeedback(`Ficha existente de ${mergedCandidate.name} actualizada y fusionada sin duplicar.`);
  };

  const handleAddManualCandidate = async (data: ManualCandidateInput) => {
    // Control automático por DNI / Email frente a candidatos activos y Archivo
    const pool = allDatabaseCandidates || candidatesList;
    const mergedMapForDup = { ...(detailedMap || {}), ...localDetailedEdits };
    const lookupIndex = buildCandidateLookupIndex(pool, mergedMapForDup, archivedCandidates || []);
    const incomingDraft = buildManualCandidateObjects(`cand-manual-${Date.now()}`, data);
    const dupMatch = findDuplicateMatch(incomingDraft.candidate, incomingDraft.detailed, lookupIndex);

    if (dupMatch) {
      const merged = mergeCandidateRecords(
        dupMatch.existingCandidate,
        dupMatch.existingDetailed,
        incomingDraft.candidate,
        incomingDraft.detailed,
        { preferIncomingContact: true }
      );
      const targetId = merged.mergedCandidate.id;
      setCandidatesList((prev) => {
        const exists = prev.some((c) => c.id === targetId);
        return sortCandidatesByRegistrationDateDesc(
          exists
            ? prev.map((c) => (c.id === targetId ? merged.mergedCandidate : c))
            : [merged.mergedCandidate, ...prev]
        );
      });
      setDetailedStore((prev) => ({ ...prev, [targetId]: merged.mergedDetailed }));
      setCurrentCandidateId(targetId);
      setViewMode('profile');
      try {
        await saveCandidate(merged.mergedCandidate, merged.mergedDetailed);
      } catch (e) {
        console.error(e);
      }
      showFeedback(
        `Candidato detectado por ${dupMatch.matchType.toUpperCase()}: ficha de ${merged.mergedCandidate.name} actualizada sin duplicar.`
      );
      return;
    }

    const newId = incomingDraft.candidate.id;
    const driveFolder = await createCandidateDriveFolder(data.apellidos);
    const { candidate: newCandidate, detailed: newDetailed } = buildManualCandidateObjects(
      newId,
      data,
      driveFolder.folderUrl
    );

    setCandidatesList((prev) =>
      sortCandidatesByRegistrationDateDesc(
        dedupeCandidatesById([newCandidate, ...prev])
      )
    );
    setDetailedStore((prev) => ({
      ...prev,
      [newId]: newDetailed,
    }));
    setCurrentCandidateId(newId);
    setViewMode('profile');
    try {
      await saveCandidate(newCandidate, newDetailed);
    } catch (e) {
      console.error(e);
    }
    showFeedback(`¡Candidato/a ${data.nombre} ${data.apellidos} registrado/a! Carpeta creada en Google Drive: ${driveFolder.folderName}`);
  };

  const [dbDuplicateCount, setDbDuplicateCount] = useState<number>(0);

  useEffect(() => {
    if (viewMode !== 'directory') return;
    const pool = allDatabaseCandidates || candidatesList;
    if (pool.length === 0) {
      setDbDuplicateCount(0);
      return;
    }
    const timer = window.setTimeout(() => {
      const emailCounts = new Map<string, number>();
      const dniCounts = new Map<string, number>();
      const seenDupKeys = new Set<string>();
      for (const c of pool) {
        const det = localDetailedEdits[c.id] || detailedMap?.[c.id];
        const em = (c.email || det?.personal?.email || '').trim().toLowerCase();
        if (em && em.includes('@')) {
          const next = (emailCounts.get(em) || 0) + 1;
          emailCounts.set(em, next);
          if (next === 2) seenDupKeys.add(`e:${em}`);
        }
        const rawDni = (det?.personal?.dni || '').trim().toUpperCase().replace(/[\s.-]/g, '');
        if (rawDni && rawDni.length >= 6) {
          const next = (dniCounts.get(rawDni) || 0) + 1;
          dniCounts.set(rawDni, next);
          if (next === 2) seenDupKeys.add(`d:${rawDni}`);
        }
      }
      setDbDuplicateCount(seenDupKeys.size);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [viewMode, allDatabaseCandidates, candidatesList, detailedMap, localDetailedEdits]);

  const resolvedDetailedMapForModals = React.useMemo(() => {
    if (!isNewCandidateModalOpen && !isDuplicatesModalOpen && !isMassiveImportModalOpen) {
      return detailedMap || {};
    }
    if (Object.keys(localDetailedEdits).length === 0) {
      return detailedMap || {};
    }
    return { ...(detailedMap || {}), ...localDetailedEdits };
  }, [isNewCandidateModalOpen, isDuplicatesModalOpen, isMassiveImportModalOpen, detailedMap, localDetailedEdits]);

  const directorySchools = React.useMemo(() => getSchoolsSettings(), []);

  /** Nombre corto del colegio («Burriana») a partir del texto que eligió el aspirante. */
  const getSchoolLabel = (rawSchool: string): string =>
    schoolShortName(resolveSchoolRecord(undefined, rawSchool, directorySchools), rawSchool) || rawSchool;

  /** Bolsa, alertas y notas de próximo curso, como líneas cortas bajo el estado. */
  const getDirectoryFollowUpLines = (
    cand: Candidate,
    healedSummary: Candidate,
    healedDetailed: CandidateDetailed
  ): DirectoryFollowUpLine[] => {
    const lines: DirectoryFollowUpLine[] = [];
    const renewedTag = healedSummary.tags?.find((t) => t.startsWith('Renovado '));
    const hasBolsaTag = healedSummary.tags?.includes('Bolsa de Reserva');
    const hasArchivedBolsa = archivedBolsaCandidateIdSet.has(cand.id);
    const renewedTarget =
      cand.cursoEscolar || healedDetailed.cursoEscolar || (renewedTag ? renewedTag.replace('Renovado ', '') : undefined);
    const renewedFrom = cand.renovadoDesdeCurso || healedDetailed.renovadoDesdeCurso;
    if (renewedFrom || renewedTag || hasBolsaTag || hasArchivedBolsa) {
      lines.push({
        text: `${hasBolsaTag || hasArchivedBolsa ? 'En la bolsa' : 'Renovado'}${renewedTarget ? ` ${renewedTarget}` : ''}`,
        title: renewedFrom
          ? `En la bolsa para ${renewedTarget || 'el curso siguiente'} (desde ${renewedFrom}), con sus valoraciones.`
          : 'En la bolsa de reserva.',
      });
    }
    const nc = getCandidateNextCourseSummary(healedDetailed, cand);
    if (nc.hasActiveAlert && nc.alert) {
      lines.push({
        text: nc.isDueOrToday ? 'Aviso para hoy' : `Alerta ${nc.alert.cursoObjetivo}`,
        attention: nc.isDueOrToday,
        title: [
          `Alerta del curso ${nc.alert.cursoObjetivo} (${nc.alert.anioObjetivo})`,
          nc.alert.fechaAlerta ? `Aviso: ${formatIsoDateEs(nc.alert.fechaAlerta)}` : '',
          nc.alert.motivo,
          nc.alert.resumen || nc.latestNote?.texto || '',
        ]
          .filter(Boolean)
          .join('. '),
      });
    } else if (nc.notes.length > 0) {
      lines.push({
        text: `Nota ${nc.notes[0].cursoObjetivo}${nc.notes.length > 1 ? ` (${nc.notes.length})` : ''}`,
        title: nc.latestNote?.texto || 'Con notas para el próximo curso.',
      });
    }
    return lines;
  };

  const directoryFilterDescription = [
    `Zona: ${ZONE_FILTER_OPTIONS.find((z) => z.value === selectedZone)?.label || 'todas'}`,
    `Etapa o perfil: ${
      selectedDepartment === 'todos'
        ? 'todos'
        : selectedDepartment.startsWith('perfil:')
        ? selectedDepartment.slice(7)
        : DEPARTMENT_FILTER_OPTIONS.find((d) => d.value === selectedDepartment)?.label ||
          (selectedDepartment === 'PAS' ? 'personal no docente' : selectedDepartment)
    }`,
    statusFilter !== 'todos' ? `Estado: ${CANDIDATE_STATUS_LABEL[statusFilter]}` : '',
    hasDateRangeFilter
      ? `Registrados${dateFrom ? ` desde el ${formatInputDateEs(dateFrom)}` : ''}${dateTo ? ` hasta el ${formatInputDateEs(dateTo)}` : ''}`
      : '',
    searchQuery.trim() ? `Búsqueda: «${searchQuery.trim()}»` : '',
  ]
    .filter(Boolean)
    .join('; ');

  const hasActiveDirectoryFilters =
    searchQuery.trim().length > 0 ||
    selectedZone !== 'todas' ||
    selectedDepartment !== 'todos' ||
    statusFilter !== 'todos' ||
    nextCourseFilter !== 'todos' ||
    profileRoleFilter !== 'all' ||
    hasDateRangeFilter;

  const resetDirectoryFilters = () => {
    setSearchQuery('');
    setSelectedZone('todas');
    setSelectedDepartment('todos');
    setStatusFilter('todos');
    setNextCourseFilter('todos');
    setProfileRoleFilter('all');
    setDateFrom('');
    setDateTo('');
  };

  /** El nombre tal como sale en la fila del directorio. */
  const candidateDisplayName = (cand?: Candidate) => {
    if (!cand) return '';
    const det = getResolvedDetailed(cand.id) || getCandidateDetails(cand);
    return displayProperName(autoHealCandidate(cand, det).healedSummary.name);
  };

  /** «Ana, Luis y Marta» o, si son más de cinco, «Ana, Luis, Marta, Pedro, Sara y 12 más». */
  const listNamesForDialog = (names: string[], total = names.length) => {
    const shown = names.slice(0, 5);
    const rest = total - shown.length;
    return rest > 0 ? `${shown.join(', ')} y ${formatCount(rest)} más` : joinEs(shown);
  };

  const deleteDialogNames = isDeleteModalOpen
    ? listNamesForDialog(
        candidatesToDelete
          .slice(0, 5)
          .map((id) => candidateDisplayName(candidatesList.find((c) => c.id === id)))
          .filter(Boolean),
        candidatesToDelete.length
      )
    : '';

  const closeArchiveModal = () => {
    if (isArchiving) return;
    setIsArchiveModalOpen(false);
    setCandidatesToArchive([]);
  };

  const closeBolsaModal = () => {
    if (isSavingBolsa) return;
    setIsBolsaModalOpen(false);
    setCandidatesForBolsa([]);
  };

  const archiveCount = candidatesToArchive.length;
  const archiveMovesToNextCourse = archiveMotivo === 'bolsa_reserva' && archiveKeepActiveIfBolsa;
  const bolsaCount = candidatesForBolsa.length;

  // Ficha abierta: el mismo nombre, puesto y colegios que su fila del directorio.
  const profileSummary = activeCand ? autoHealCandidate(activeCand, rawDetailed).healedSummary : undefined;
  const profileName = displayProperName(profileSummary?.name || '');
  const profileSchools = getCleanSchools(currentDetailed.postulaA?.colegiosInteres)
    .map(getSchoolLabel)
    .filter((label, index, list) => label && list.indexOf(label) === index);
  const activeProfileTab = PROFILE_TABS.find((tab) => tab.id === activeTab);

  // Anterior y siguiente: los de la lista del directorio, con sus filtros y su orden.
  // Si la ficha no está en ella (se abrió desde la búsqueda), todas por fecha de registro.
  const profileNeighbours = React.useMemo(() => {
    if (viewMode !== 'profile' || !currentCandidateId) return null;
    let list = sortedCandidates;
    let index = list.findIndex((c) => c.id === currentCandidateId);
    if (index === -1) {
      list = sortCandidatesByRegistrationDateDesc(candidatesList);
      index = list.findIndex((c) => c.id === currentCandidateId);
    }
    if (index === -1) return null;
    return { index, total: list.length, previous: list[index - 1], next: list[index + 1] };
  }, [viewMode, currentCandidateId, sortedCandidates, candidatesList]);
  const profilePosition: ProfilePosition | null = profileNeighbours
    ? {
        index: profileNeighbours.index,
        total: profileNeighbours.total,
        previous: profileNeighbours.previous
          ? { id: profileNeighbours.previous.id, name: candidateDisplayName(profileNeighbours.previous) }
          : undefined,
        next: profileNeighbours.next
          ? { id: profileNeighbours.next.id, name: candidateDisplayName(profileNeighbours.next) }
          : undefined,
      }
    : null;

  const profileTabsId = React.useId();
  /** Flechas, Inicio y Fin cambian de pestaña, como en cualquier lista de pestañas. */
  const handleProfileTabsKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const index = PROFILE_TABS.findIndex((tab) => tab.id === activeTab);
    const last = PROFILE_TABS.length - 1;
    const target =
      event.key === 'ArrowRight'
        ? (index + 1) % PROFILE_TABS.length
        : event.key === 'ArrowLeft'
        ? (index - 1 + PROFILE_TABS.length) % PROFILE_TABS.length
        : event.key === 'Home'
        ? 0
        : event.key === 'End'
        ? last
        : -1;
    if (target < 0) return;
    event.preventDefault();
    const id = PROFILE_TABS[target].id;
    setActiveTab(id);
    document.getElementById(`${profileTabsId}-tab-${id}`)?.focus();
  };

  return (
    <div className="space-y-5 w-full min-w-0">
      <PageHeader
        title="Candidatos"
        description={
          <>
            Curso {academicYear || '2026/27'}, {formatCount(candidatesList.length)}{' '}
            {candidatesList.length === 1 ? 'aspirante' : 'aspirantes'}.
            {isLoadingCandidatesInitial || isStreamingMoreCandidates || isLoadingAllDetails ? (
              <span role="status" className="text-neutral-500">
                {' '}
                {isLoadingCandidatesInitial
                  ? 'Cargando candidatos…'
                  : isLoadingAllDetails
                  ? 'Cargando los expedientes…'
                  : 'Cargando más registros…'}
              </span>
            ) : null}
          </>
        }
        actions={
          <>
            <SegmentedControl
              ariaLabel="Vista de candidatos"
              size="md"
              value={viewMode}
              onChange={(mode) => {
                if (mode === viewMode) return;
                if (viewMode === 'profile') leaveProfile(() => setViewMode(mode));
                else setViewMode(mode);
              }}
              options={[
                { value: 'directory', label: 'Directorio' },
                { value: 'profile', label: 'Ficha' },
                { value: 'forms-inbox', label: 'Formularios Google' },
              ]}
            />
            {viewMode === 'directory' ? (
              <ActionMenu
                label="Más acciones del directorio"
                buttonText="Más"
                items={[
                  { label: 'Importar desde CSV', icon: <FileUp />, onSelect: () => setIsMassiveImportModalOpen(true) },
                  { label: 'Exportar a hoja de cálculo', icon: <FileSpreadsheet />, onSelect: () => void handleExportSpreadsheet() },
                  { label: 'Imprimir el listado', icon: <Printer />, onSelect: () => setIsDirectoryPrintModalOpen(true) },
                  { label: 'Buscar duplicados', icon: <GitMerge />, onSelect: () => setIsDuplicatesModalOpen(true) },
                ]}
              />
            ) : null}
            <Button
              variant={viewMode === 'profile' ? 'secondary' : 'primary'}
              icon={<UserPlus aria-hidden="true" />}
              onClick={() => setIsNewCandidateModalOpen(true)}
            >
              Nuevo candidato
            </Button>
          </>
        }
      />

      {viewMode === 'forms-inbox' ? (
        <FormImportView
          theme={theme}
          onImportCandidate={handleImportCandidateFromForm}
          showToast={showFeedback}
        />
      ) : viewMode === 'directory' ? (
        <section aria-label="Directorio de candidatos" className="rounded-2xl border border-neutral-200 bg-white shadow-xs">
          <div className="space-y-2 border-b border-neutral-100 p-4 sm:px-5">
            <div className="flex flex-col gap-2 xl:flex-row xl:items-center">
              <SearchField
                label="Buscar candidatos"
                placeholder="Buscar por nombre, DNI, titulación o colegio"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                className="w-full xl:min-w-48 xl:flex-1"
              />
              <div className="grid grid-cols-2 gap-2 md:grid-cols-4 xl:flex xl:shrink-0">
                <Select
                  label="Zona"
                  value={selectedZone}
                  onChange={(event) => setSelectedZone(event.target.value)}
                  active={selectedZone !== 'todas'}
                  className="xl:w-44"
                >
                  <option value="todas">Zona</option>
                  {ZONE_FILTER_OPTIONS.filter((opt) => opt.value !== 'todas').map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </Select>
                <Select
                  label="Etapa o perfil"
                  value={selectedDepartment}
                  onChange={(event) => setSelectedDepartment(event.target.value)}
                  active={selectedDepartment !== 'todos'}
                  className="xl:w-44"
                >
                  <option value="todos">Etapa o perfil</option>
                  <optgroup label="Docentes">
                    {DEPARTMENT_FILTER_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="No docentes">
                    <option value="PAS">Todo el personal no docente</option>
                    {perfilesPasOptions.map((perfil) => (
                      <option key={perfil} value={`perfil:${perfil}`}>
                        {perfil}
                      </option>
                    ))}
                  </optgroup>
                </Select>
                <Select
                  label="Estado"
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value as 'todos' | CandidateStatus)}
                  active={statusFilter !== 'todos'}
                  className="xl:w-36"
                >
                  <option value="todos">Estado</option>
                  {CANDIDATE_STATUS_OPTIONS.map((status) => (
                    <option key={status} value={status}>
                      {CANDIDATE_STATUS_LABEL[status]}
                    </option>
                  ))}
                </Select>
                <Select
                  label="Seguimiento del próximo curso"
                  value={nextCourseFilter}
                  onChange={(event) =>
                    setNextCourseFilter(event.target.value as 'todos' | 'con-alerta' | 'alertas-vencidas' | 'con-notas')
                  }
                  active={nextCourseFilter !== 'todos'}
                  className="xl:w-40"
                >
                  <option value="todos">Seguimiento</option>
                  <option value="con-alerta">Con alerta ({formatCount(nextCourseStats.activeAlertsCount)})</option>
                  <option value="alertas-vencidas">
                    Aviso para hoy o vencido ({formatCount(nextCourseStats.dueAlertsCount)})
                  </option>
                  <option value="con-notas">Con notas ({formatCount(nextCourseStats.withNotesCount)})</option>
                </Select>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <div className="max-w-full overflow-x-auto">
              <SegmentedControl
                ariaLabel="Tipo de perfil"
                value={profileRoleFilter}
                onChange={setProfileRoleFilter}
                options={[
                  { value: 'all', label: 'Todos' },
                  { value: 'docente', label: 'Docentes' },
                  { value: 'no_docente', label: 'No docentes' },
                  { value: 'pendiente_clasificar', label: 'Por clasificar' },
                ]}
              />
              </div>
              <div className="grid w-full grid-cols-[auto_1fr] items-center gap-2 text-sm text-neutral-600 sm:flex sm:w-auto">
                <label htmlFor="cand-date-from">Registrados desde</label>
                <input
                  id="cand-date-from"
                  type="date"
                  value={dateFrom}
                  onChange={(event) => setDateFrom(event.target.value)}
                  className={cx(
                    DATE_FILTER_CLASSES,
                    'w-full sm:w-auto',
                    dateFrom ? 'border-brand-300 bg-brand-50/50 text-neutral-900' : 'border-neutral-200 text-neutral-700'
                  )}
                />
                <label htmlFor="cand-date-to" className="justify-self-end">
                  hasta
                </label>
                <input
                  id="cand-date-to"
                  type="date"
                  value={dateTo}
                  onChange={(event) => setDateTo(event.target.value)}
                  className={cx(
                    DATE_FILTER_CLASSES,
                    'w-full sm:w-auto',
                    dateTo ? 'border-brand-300 bg-brand-50/50 text-neutral-900' : 'border-neutral-200 text-neutral-700'
                  )}
                />
              </div>
              {hasActiveDirectoryFilters ? (
                <Button variant="ghost" size="sm" onClick={resetDirectoryFilters}>
                  Quitar filtros
                </Button>
              ) : null}
            </div>
          </div>

          {dbDuplicateCount > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 bg-amber-50/60 px-4 py-2.5 text-sm text-amber-900 sm:px-5">
              <p>Hay fichas que comparten DNI o correo: pueden ser la misma persona.</p>
              <Button size="sm" onClick={() => setIsDuplicatesModalOpen(true)}>
                Revisar duplicados
              </Button>
            </div>
          ) : null}

          {nextCourseStats.dueAlertsCount > 0 && nextCourseFilter !== 'alertas-vencidas' ? (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 bg-amber-50/60 px-4 py-2.5 text-sm text-amber-900 sm:px-5">
              <p>
                {nextCourseStats.dueAlertsCount === 1
                  ? 'Un aviso de seguimiento es para hoy o ya ha vencido.'
                  : `${formatCount(nextCourseStats.dueAlertsCount)} avisos de seguimiento son para hoy o ya han vencido.`}
              </p>
              <Button size="sm" onClick={() => setNextCourseFilter('alertas-vencidas')}>
                Ver {nextCourseStats.dueAlertsCount === 1 ? 'el aviso' : 'los avisos'}
              </Button>
            </div>
          ) : null}

          {hasDateRangeFilter && selectedCandidateIds.length === 0 && sortedCandidates.length > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 px-4 py-2.5 text-sm text-neutral-700 sm:px-5">
              <p>
                {formatCount(sortedCandidates.length)}{' '}
                {sortedCandidates.length === 1 ? 'aspirante registrado' : 'aspirantes registrados'}
                {dateFrom ? ` desde el ${formatInputDateEs(dateFrom)}` : ''}
                {dateTo ? ` hasta el ${formatInputDateEs(dateTo)}` : ''}.
              </p>
              <Button size="sm" onClick={handleSelectAllFiltered}>
                Seleccionar {sortedCandidates.length === 1 ? 'lo' : `los ${formatCount(sortedCandidates.length)}`}
              </Button>
            </div>
          ) : null}

          {selectedCandidateIds.length > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 bg-brand-50/50 px-4 py-2.5 sm:px-5">
              <p className="text-sm text-neutral-800">
                <span className="font-medium tabular-nums">{formatCount(selectedCandidateIds.length)}</span>{' '}
                {selectedCandidateIds.length === 1 ? 'seleccionado.' : 'seleccionados.'}
                {allCurrentPageSelected && selectedCandidateIds.length < filteredCandidates.length ? (
                  <button
                    type="button"
                    onClick={handleSelectAllFiltered}
                    className="ml-2 font-medium text-brand-700 underline-offset-2 hover:underline"
                  >
                    Seleccionar los {formatCount(filteredCandidates.length)}
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setSelectedCandidateIds([])}
                  className="ml-2 text-neutral-500 underline-offset-2 hover:text-neutral-900 hover:underline"
                >
                  Quitar la selección
                </button>
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  icon={<Briefcase aria-hidden="true" />}
                  onClick={() => {
                    setCandidateIdsToAssign(selectedCandidateIds);
                    setIsAssignModalOpen(true);
                  }}
                >
                  Asignar a una vacante
                </Button>
                <Button
                  size="sm"
                  icon={<CalendarPlus aria-hidden="true" />}
                  onClick={() => openBolsaModal(candidatesList.filter((c) => selectedCandidateIdSet.has(c.id)))}
                >
                  Incluir en la bolsa
                </Button>
                <Button
                  size="sm"
                  icon={<Archive aria-hidden="true" />}
                  onClick={() => openArchiveModal(candidatesList.filter((c) => selectedCandidateIdSet.has(c.id)))}
                >
                  Archivar
                </Button>
                <Button size="sm" icon={<Printer aria-hidden="true" />} onClick={() => setIsDirectoryPrintModalOpen(true)}>
                  Imprimir
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  icon={<Trash2 aria-hidden="true" />}
                  onClick={() => openDeleteModal(selectedCandidateIds)}
                >
                  Eliminar
                </Button>
              </div>
            </div>
          ) : null}

          {sortedCandidates.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <p className="font-medium text-neutral-900">
                {candidatesList.length === 0 ? 'Todavía no hay candidatos' : 'Ningún aspirante coincide con los filtros'}
              </p>
              <p className="mt-1 text-sm text-neutral-500">
                {candidatesList.length === 0
                  ? 'Llegan desde el formulario de Google. También puedes darlos de alta con «Nuevo candidato».'
                  : 'Prueba con otra búsqueda o quita los filtros.'}
              </p>
              {hasActiveDirectoryFilters ? (
                <Button className="mt-4" size="sm" onClick={resetDirectoryFilters}>
                  Quitar filtros
                </Button>
              ) : null}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-neutral-100 text-xs text-neutral-500">
                    <th scope="col" className="w-10 py-2.5 pl-4 sm:pl-5">
                      <input
                        type="checkbox"
                        aria-label={allCurrentPageSelected ? 'Quitar la selección de esta página' : 'Seleccionar esta página'}
                        checked={paginatedCandidates.length > 0 && allCurrentPageSelected}
                        onChange={handleToggleSelectAll}
                        className={CHECKBOX_CLASSES}
                      />
                    </th>
                    {/* Anchos en proporción: el nombre no se queda con todo el sobrante y las columnas del final respiran. */}
                    <th scope="col" className="w-full py-2.5 pr-3 pl-2 font-medium xl:w-[26%]">
                      Aspirante
                    </th>
                    <th scope="col" className="hidden px-3 py-2.5 font-medium xl:table-cell xl:w-[22%]">
                      Perfil
                    </th>
                    <th scope="col" className="hidden px-3 py-2.5 font-medium whitespace-nowrap xl:table-cell xl:w-[16%]">
                      Colegios de interés
                    </th>
                    <th
                      scope="col"
                      aria-sort={dateSortOrder === 'asc' ? 'ascending' : 'descending'}
                      className="hidden px-3 py-2.5 font-medium lg:table-cell"
                    >
                      <button
                        type="button"
                        onClick={toggleDateSortOrder}
                        className="-mx-1 inline-flex items-center gap-1 rounded px-1 hover:text-neutral-900"
                      >
                        Registro
                        {dateSortOrder === 'asc' ? (
                          <ArrowUp className="size-3.5" aria-hidden="true" />
                        ) : (
                          <ArrowDown className="size-3.5" aria-hidden="true" />
                        )}
                        <span className="sr-only">
                          {dateSortOrder === 'asc' ? ', primero los más antiguos' : ', primero los más recientes'}
                        </span>
                      </button>
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-medium">
                      Estado
                    </th>
                    <th scope="col" className="py-2.5 pr-3 pl-1 sm:pr-4 xl:pr-5 xl:pl-3">
                      <span className="sr-only">Acciones</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {paginatedCandidates.map((cand) => {
                    const rawDetailed = getResolvedDetailed(cand.id) || getCandidateDetails(cand);
                    const { healedSummary, healedDetailed } = autoHealCandidate(cand, rawDetailed);
                    const isSelected = selectedCandidateIdSet.has(cand.id);
                    const cleanSchools = getCleanSchools(healedDetailed.postulaA?.colegiosInteres);
                    const role = getCandidateProfileRole(cand, healedDetailed);
                    const estado: CandidateStatus = healedDetailed.estadoGeneral || 'En Proceso';
                    const residence = [healedDetailed.personal?.ciudad || healedSummary.city, healedDetailed.personal?.provincia || healedSummary.province]
                      .map((part) => displayProperName(part))
                      .filter((part, index, list) => part && list.indexOf(part) === index)
                      .join(', ');
                    const roleLine =
                      role === 'pendiente_clasificar'
                        ? 'Por clasificar'
                        : role === 'no_docente'
                        ? 'No docente'
                        : role === 'ambos'
                        ? 'Docente y no docente'
                        : healedSummary.department || 'Docente';
                    const followUpLines = getDirectoryFollowUpLines(cand, healedSummary, healedDetailed);
                    const displayName = displayProperName(healedSummary.name);
                    const mainDocument = candidateDocumentLinks(healedDetailed)[0];
                    const openProfile = () => {
                      setCurrentCandidateId(cand.id);
                      setViewMode('profile');
                    };

                    return (
                      <tr
                        key={cand.id}
                        onClick={openProfile}
                        className={cx(
                          'group cursor-pointer transition-colors',
                          isSelected ? 'bg-brand-50/60' : 'hover:bg-neutral-50'
                        )}
                      >
                        <td className="w-10 py-3 pl-4 sm:pl-5" onClick={(event) => event.stopPropagation()}>
                          <input
                            type="checkbox"
                            aria-label={`Seleccionar a ${displayName}`}
                            checked={isSelected}
                            onChange={() => handleToggleSelectCandidate(cand.id)}
                            className={CHECKBOX_CLASSES}
                          />
                        </td>
                        <td className="max-w-0 py-3 pr-3 pl-2">
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              openProfile();
                            }}
                            className="block max-w-full truncate text-left font-medium text-neutral-900 underline-offset-2 hover:text-brand-700 hover:underline"
                          >
                            {displayName}
                          </button>
                          <p className="mt-0.5 min-h-4 truncate text-xs text-neutral-500">
                            <span className="xl:hidden">{healedSummary.specialty}</span>
                            <span className="hidden xl:inline">{residence}</span>
                          </p>
                        </td>
                        <td className="hidden max-w-0 px-3 py-3 xl:table-cell">
                          <div className="truncate text-neutral-800" title={healedSummary.specialty}>
                            {healedSummary.specialty}
                          </div>
                          <p
                            className={cx(
                              'mt-0.5 truncate text-xs',
                              role === 'pendiente_clasificar' ? 'text-amber-700' : 'text-neutral-500'
                            )}
                          >
                            {roleLine}
                          </p>
                        </td>
                        <td className="hidden max-w-0 px-3 py-3 xl:table-cell">
                          {cleanSchools.length > 0 ? (
                            <div title={cleanSchools.join('\n')}>
                              <div className="truncate text-neutral-700">{getSchoolLabel(cleanSchools[0])}</div>
                              {cleanSchools.length > 1 ? (
                                <p className="mt-0.5 text-xs text-neutral-500">
                                  y {cleanSchools.length - 1} más
                                </p>
                              ) : null}
                            </div>
                          ) : (
                            <span className="text-neutral-400">Ninguno</span>
                          )}
                        </td>
                        <td className="hidden px-3 py-3 whitespace-nowrap text-neutral-700 tabular-nums lg:table-cell">
                          {healedSummary.appliedDate || <span className="text-neutral-400">Sin fecha</span>}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          <StatusLabel tone={CANDIDATE_STATUS_TONE[estado] || 'neutral'}>
                            {CANDIDATE_STATUS_LABEL[estado] || estado}
                          </StatusLabel>
                          {followUpLines.map((line) => (
                            <p
                              key={line.text}
                              title={line.title}
                              className={cx('mt-0.5 pl-4 text-xs', line.attention ? 'text-amber-700' : 'text-neutral-500')}
                            >
                              {line.text}
                            </p>
                          ))}
                        </td>
                        <td className="py-3 pr-3 pl-1 text-right sm:pr-4 xl:pr-5 xl:pl-3" onClick={(event) => event.stopPropagation()}>
                          <div className="flex items-center justify-end gap-1 xl:gap-2">
                            {mainDocument ? (
                              <a
                                href={mainDocument.href}
                                target="_blank"
                                rel="noopener noreferrer"
                                title={mainDocument.kind === 'cv' ? 'Abrir el CV en Drive' : 'Abrir en Drive'}
                                className={buttonClasses('ghost', 'sm', 'px-2 text-neutral-600')}
                              >
                                {mainDocument.kind === 'carpeta' ? <FolderOpen aria-hidden="true" /> : <FileText aria-hidden="true" />}
                                {/* En el móvil basta el icono: el nombre del aspirante necesita ese sitio. */}
                                <span className="sr-only sm:not-sr-only">
                                  {mainDocument.kind === 'cv' ? 'CV' : mainDocument.kind === 'carpeta' ? 'Carpeta' : 'Documento'}
                                </span>
                                <span className="sr-only">{` de ${displayName}, en Google Drive`}</span>
                              </a>
                            ) : null}
                            <ActionMenu
                              label={`Más acciones: ${displayName}`}
                              items={[
                                { label: 'Ver la ficha', icon: <UserRound />, onSelect: openProfile },
                                {
                                  label: 'Asignar a una vacante',
                                  icon: <Briefcase />,
                                  onSelect: () => {
                                    setCandidateIdsToAssign([cand.id]);
                                    setIsAssignModalOpen(true);
                                  },
                                },
                                { label: 'Incluir en la bolsa', icon: <CalendarPlus />, onSelect: () => openBolsaModal([cand]) },
                                { label: 'Archivar', icon: <Archive />, onSelect: () => openArchiveModal([cand]) },
                                { label: 'Eliminar…', icon: <Trash2 />, tone: 'danger', onSelect: () => openDeleteModal([cand.id]) },
                              ]}
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {sortedCandidates.length > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-100 px-4 py-3 text-sm text-neutral-600 sm:px-5">
              <p className="tabular-nums">
                {formatCount(startIndex + 1)} a {formatCount(endIndex)} de {formatCount(sortedCandidates.length)}
                {sortedCandidates.length !== candidatesList.length ? ` (de ${formatCount(candidatesList.length)})` : ''}
                {dateSortOrder === 'asc' ? ', primero los más antiguos.' : ', primero los más recientes.'}
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                  <span aria-hidden="true">Filas</span>
                  <Select
                    label="Filas por página"
                    value={pageSize}
                    onChange={(event) => {
                      setPageSize(Number(event.target.value));
                      setCurrentPage(1);
                    }}
                    className="w-20"
                  >
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                    <option value={200}>200</option>
                  </Select>
                </div>
                <nav aria-label="Páginas del directorio" className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setCurrentPage(1)}
                    disabled={safeCurrentPage <= 1}
                    aria-label="Primera página"
                    className={PAGER_BUTTON}
                  >
                    <ChevronsLeft aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={safeCurrentPage <= 1}
                    aria-label="Página anterior"
                    className={PAGER_BUTTON}
                  >
                    <ChevronLeft aria-hidden="true" />
                  </button>
                  <span className="px-2 whitespace-nowrap tabular-nums">
                    Página {formatCount(safeCurrentPage)} de {formatCount(totalPages)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={safeCurrentPage >= totalPages}
                    aria-label="Página siguiente"
                    className={PAGER_BUTTON}
                  >
                    <ChevronRight aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setCurrentPage(totalPages)}
                    disabled={safeCurrentPage >= totalPages}
                    aria-label="Última página"
                    className={PAGER_BUTTON}
                  >
                    <ChevronsRight aria-hidden="true" />
                  </button>
                </nav>
              </div>
            </div>
          ) : null}
        </section>
      ) : candidatesList.length === 0 ? (
        <section className="rounded-2xl border border-neutral-200 bg-white px-6 py-14 text-center shadow-xs">
          <p className="font-medium text-neutral-900">Todavía no hay candidatos</p>
          <p className="mt-1 text-sm text-neutral-500">
            Llegan desde el formulario de Google. También puedes darlos de alta con «Nuevo candidato».
          </p>
          <Button className="mt-4" size="sm" onClick={() => setViewMode('forms-inbox')}>
            Ver los formularios de Google
          </Button>
        </section>
      ) : (
        /* FICHA DEL ASPIRANTE */
        <div className="space-y-5">
          {isLoadingCurrentCandidateProfile && (
            <p role="status" className="text-sm text-neutral-500">
              Cargando la ficha de {profileName || 'este aspirante'}…
            </p>
          )}
          <CandidateProfileHeader
            detailedData={currentDetailed}
            name={profileName}
            specialty={profileSummary?.specialty}
            schools={profileSchools}
            appliedDate={profileSummary?.appliedDate}
            calendarEventsCount={
              calendarEvents.filter((ev) => ev.linkedType === 'candidato' && ev.linkedId === currentDetailed.id).length
            }
            position={profilePosition}
            onNavigate={(id) => leaveProfile(() => setCurrentCandidateId(id))}
            backLabel={cribaReturnContext && onReturnToCriba ? 'Volver a la criba' : 'Volver al directorio'}
            onBack={() =>
              leaveProfile(() => {
                if (cribaReturnContext && onReturnToCriba) onReturnToCriba();
                else setViewMode('directory');
              })
            }
            onUpdateStatus={(status) => void handleUpdateGeneralStatus(status)}
            statusDisabled={isSavingStatus || isLoadingCurrentCandidateProfile}
            onAssignToVacancy={() => {
              setCandidateIdsToAssign([currentDetailed.id]);
              setIsAssignModalOpen(true);
            }}
            onScheduleCalendarEvent={() => {
              setCandidateEventEditing(null);
              setIsCandidateEventModalOpen(true);
            }}
            onPrintAll={() => openPrintForSection('all')}
            printSection={
              activeProfileTab?.print && activeProfileTab.printLabel
                ? { label: activeProfileTab.printLabel, onSelect: () => openPrintForSection(activeProfileTab.print) }
                : null
            }
            onArchive={() => activeCand && openArchiveModal([activeCand])}
            onEditCribaExclusion={() => setIsExclusionDialogOpen(true)}
            onOpenNextCourseTab={activeTab === 6 ? undefined : () => setActiveTab(6)}
            onResolveNextCourseAlert={() => {
              const existingAlert = currentDetailed.alertaProximoCurso;
              const resolvedAlert = existingAlert
                ? {
                    ...existingAlert,
                    activa: false,
                    resuelta: true,
                    actualizadaEn: getTodayIsoDate(),
                  }
                : undefined;
              void handleUpdateNextCourseData(
                resolvedAlert,
                currentDetailed.notasProximoCurso || [],
                'Aviso marcado como atendido.'
              );
            }}
          />

          <CribaExclusionDialog
            open={isExclusionDialogOpen}
            candidateName={profileName}
            current={currentDetailed.exclusionCriba}
            saving={isSavingExclusion}
            onClose={() => setIsExclusionDialogOpen(false)}
            onSave={(exclusion) => void handleSaveCribaExclusion(exclusion)}
          />

          <div
            role="tablist"
            aria-label="Partes de la ficha"
            onKeyDown={handleProfileTabsKeyDown}
            className="flex gap-1 overflow-x-auto border-b border-neutral-200"
          >
            {PROFILE_TABS.map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  id={`${profileTabsId}-tab-${tab.id}`}
                  aria-selected={selected}
                  aria-controls={`${profileTabsId}-panel`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setActiveTab(tab.id)}
                  className={cx(
                    'shrink-0 border-b-2 px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-colors',
                    selected
                      ? 'border-brand-600 text-neutral-950'
                      : 'border-transparent text-neutral-500 hover:border-neutral-300 hover:text-neutral-800'
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div role="tabpanel" id={`${profileTabsId}-panel`} aria-labelledby={`${profileTabsId}-tab-${activeTab}`}>
            {activeTab === 1 && (
              <TabPersonal
                personal={currentDetailed.personal}
                driveUrl={currentDetailed.driveFolderUrl}
                onChange={handleUpdatePersonal}
              />
            )}

            {activeTab === 2 && (
              <TabTitulacion titulacion={currentDetailed.titulacion} onChange={handleUpdateTitulacion} />
            )}

            {activeTab === 3 && (
              <TabPostulaA
                postulaA={currentDetailed.postulaA}
                onChange={handleUpdatePostulaA}
                vacancies={vacancies}
                schoolLabel={getSchoolLabel}
              />
            )}

            {activeTab === 4 && (
              <div className="space-y-6">
                <TabContratacion
                  candidateId={currentDetailed.id}
                  contratacion={currentDetailed.contratacion}
                  estadoGeneral={currentDetailed.estadoGeneral}
                  vacancies={vacancies}
                  archivedVacancies={archivedVacancies}
                  schools={schoolsForHiring}
                  onChange={handleUpdateContratacion}
                  onCloseFailedHire={handleCloseFailedHire}
                />
                <TabAdministracion
                  administracion={currentDetailed.administracion}
                  onChange={handleUpdateAdministracion}
                />
              </div>
            )}

            {activeTab === 5 && (
              <TabValoracion valoracion={currentDetailed.valoracion} onChange={handleUpdateValoracion} />
            )}

            {activeTab === 6 && activeCand && (
              <TabProximoCurso
                candidate={activeCand}
                detailed={currentDetailed}
                academicYear={academicYear}
                archivedBolsaRecord={archivedCandidates?.find(
                  (r) => r.candidateId === activeCand.id && r.motivoArchivo === 'bolsa_reserva'
                )}
                onOpenBolsa={() => openBolsaModal([activeCand])}
                onUpdateNextCourseData={handleUpdateNextCourseData}
              />
            )}
          </div>

          {isCurrentProfileDirty ? (
            <div
              role="region"
              aria-label="Cambios sin guardar"
              className="sticky bottom-4 z-30 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-white px-4 py-3 shadow-lg sm:px-5"
            >
              <p className="text-sm text-neutral-800">Hay cambios sin guardar en esta ficha.</p>
              <div className="flex gap-2">
                <Button
                  variant="ghost"
                  disabled={isSavingProfile}
                  onClick={() => discardUnsavedChanges(currentCandidateId)}
                >
                  Descartar
                </Button>
                <Button
                  variant="primary"
                  icon={<Save aria-hidden="true" />}
                  disabled={isSavingProfile}
                  onClick={() => void handleSaveData()}
                >
                  {isSavingProfile ? 'Guardando…' : 'Guardar cambios'}
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      )}

      {/* Candidate Print Modal configured for 5 options */}
      {isPrintModalOpen && (
        <CandidatePrintModal
          isOpen={isPrintModalOpen}
          onClose={() => setIsPrintModalOpen(false)}
          candidate={currentDetailed}
          initialSection={printInitialSection}
          schoolLabel={getSchoolLabel}
        />
      )}

      {/* Directory / Candidates List Print Modal */}
      {isDirectoryPrintModalOpen && (
        <DirectoryPrintModal
          isOpen={isDirectoryPrintModalOpen}
          onClose={() => setIsDirectoryPrintModalOpen(false)}
          candidates={
            selectedCandidateIds.length > 0
              ? sortedCandidates.filter((c) => selectedCandidateIdSet.has(c.id))
              : sortedCandidates
          }
          theme={theme}
          filterDescription={directoryFilterDescription}
          totalPoolCount={candidatesList.length}
        />
      )}

      {/* New Manual Candidate Modal */}
      {isNewCandidateModalOpen && (
        <NewCandidateModal
          isOpen={isNewCandidateModalOpen}
          onClose={() => setIsNewCandidateModalOpen(false)}
          onAddCandidate={handleAddManualCandidate}
          onMergeIntoExisting={handleMergeManualIntoExisting}
          onOpenExistingCandidate={(cid) => {
            setCurrentCandidateId(cid);
            setViewMode('profile');
          }}
          existingCandidates={allDatabaseCandidates || candidatesList}
          detailedMap={resolvedDetailedMapForModals}
          archivedCandidates={archivedCandidates}
          theme={theme}
        />
      )}

      {/* Eliminar fichas (una o varias) */}
      <ConfirmDialog
        open={isLeaveConfirmOpen}
        tone="danger"
        title="¿Salir sin guardar?"
        description={`Los cambios de la ficha de ${profileName || 'este aspirante'} se perderán.`}
        confirmLabel="Salir sin guardar"
        cancelLabel="Seguir editando"
        onCancel={() => {
          pendingLeaveRef.current = null;
          setIsLeaveConfirmOpen(false);
        }}
        onConfirm={() => {
          const action = pendingLeaveRef.current;
          pendingLeaveRef.current = null;
          setIsLeaveConfirmOpen(false);
          discardUnsavedChanges(currentCandidateId);
          action?.();
        }}
      />

      <ConfirmDialog
        open={isDeleteModalOpen}
        tone="danger"
        title={
          candidatesToDelete.length === 1
            ? '¿Eliminar esta ficha?'
            : `¿Eliminar ${formatCount(candidatesToDelete.length)} fichas?`
        }
        description={
          <>
            {deleteDialogNames && (
              <p>
                {candidatesToDelete.length === 1 ? 'Se borrará la ficha de ' : 'Se borrarán las fichas de '}
                {deleteDialogNames}.
              </p>
            )}
            <p className="mt-2">
              {candidatesToDelete.length === 1
                ? 'No se puede deshacer. Si solo quieres apartarla del directorio, archívala.'
                : 'No se puede deshacer. Si solo quieres apartarlas del directorio, archívalas.'}
            </p>
          </>
        }
        confirmLabel={
          candidatesToDelete.length === 1 ? 'Eliminar' : `Eliminar ${formatCount(candidatesToDelete.length)}`
        }
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          setIsDeleteModalOpen(false);
          setCandidatesToDelete([]);
        }}
      />

      {/* Archivar (una o varias fichas) */}
      <Dialog
        open={isArchiveModalOpen && archiveCount > 0}
        onClose={closeArchiveModal}
        size="lg"
        title={
          archiveCount === 1
            ? `Archivar a ${candidateDisplayName(candidatesToArchive[0])}`
            : `Archivar ${formatCount(archiveCount)} candidatos`
        }
        description={
          archiveCount === 1
            ? 'Sale del directorio y pasa a Archivo con el motivo que elijas.'
            : `${listNamesForDialog(
                candidatesToArchive.slice(0, 5).map((c) => candidateDisplayName(c)),
                archiveCount
              )}. Salen del directorio y pasan a Archivo con el motivo que elijas.`
        }
        footer={
          <>
            <Button onClick={closeArchiveModal} disabled={isArchiving}>
              Cancelar
            </Button>
            <Button variant="primary" type="submit" form="archive-candidates-form" disabled={isArchiving}>
              {isArchiving
                ? 'Archivando…'
                : archiveMovesToNextCourse
                ? `Pasar al curso ${archiveTargetCourseIfBolsa}`
                : 'Archivar'}
            </Button>
          </>
        }
      >
        <form id="archive-candidates-form" onSubmit={handleConfirmArchive} className="space-y-5">
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-neutral-800">Motivo</legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {ARCHIVE_REASON_KEYS.map((key) => {
                const checked = archiveMotivo === key;
                return (
                  <label
                    key={key}
                    className={cx(
                      'flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors',
                      checked ? 'border-brand-500 bg-brand-50/60' : 'border-neutral-200 bg-white hover:border-neutral-300'
                    )}
                  >
                    <input
                      type="radio"
                      name="archive-reason"
                      value={key}
                      checked={checked}
                      onChange={() => setArchiveMotivo(key)}
                      className="mt-0.5 size-4 shrink-0 accent-brand-600"
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-neutral-900">{ARCHIVE_REASON_TEXT[key].label}</span>
                      <span className="block text-xs text-neutral-500">{ARCHIVE_REASON_TEXT[key].hint}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="archive-course" className={DIALOG_LABEL}>
                Curso escolar
              </label>
              <select
                id="archive-course"
                value={archiveCurso}
                onChange={(e) => setArchiveCurso(e.target.value)}
                className={FIELD_CLASSES}
              >
                {CURSOS_ESCOLARES.map((curso) => (
                  <option key={curso} value={curso}>
                    {curso}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="archive-year" className={DIALOG_LABEL}>
                Año natural
              </label>
              <select
                id="archive-year"
                value={archiveAnio}
                onChange={(e) => setArchiveAnio(Number(e.target.value))}
                className={FIELD_CLASSES}
              >
                {ANIOS_NATURALES.map((anio) => (
                  <option key={anio} value={anio}>
                    {anio}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {archiveMotivo === 'bolsa_reserva' && (
            <div className="space-y-3">
              <Switch
                checked={archiveKeepActiveIfBolsa}
                onCheckedChange={setArchiveKeepActiveIfBolsa}
                label={`Pasar también al curso ${archiveTargetCourseIfBolsa}`}
                description={
                  archiveCount === 1
                    ? `Deja el curso ${archiveCurso}, aparece en el directorio del ${archiveTargetCourseIfBolsa} y queda en la bolsa de reserva.`
                    : `Dejan el curso ${archiveCurso}, aparecen en el directorio del ${archiveTargetCourseIfBolsa} y quedan en la bolsa de reserva.`
                }
              />
              {archiveKeepActiveIfBolsa && (
                <div>
                  <label htmlFor="archive-target-course" className={DIALOG_LABEL}>
                    Curso de destino
                  </label>
                  <select
                    id="archive-target-course"
                    value={archiveTargetCourseIfBolsa}
                    onChange={(e) => setArchiveTargetCourseIfBolsa(e.target.value)}
                    className={cx(FIELD_CLASSES, 'sm:w-56')}
                  >
                    {CURSOS_ESCOLARES.map((curso) => (
                      <option key={curso} value={curso}>
                        {curso}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          <div>
            <label htmlFor="archive-notes" className={DIALOG_LABEL}>
              Observaciones <span className="font-normal text-neutral-500">(opcional)</span>
            </label>
            <textarea
              id="archive-notes"
              rows={2}
              value={archiveObservaciones}
              onChange={(e) => setArchiveObservaciones(e.target.value)}
              placeholder="Una nota sobre la entrevista, el motivo del cierre o su disponibilidad."
              className={cx(TEXTAREA_CLASSES, 'resize-none')}
            />
          </div>
        </form>
      </Dialog>

      {/* Incluir en la bolsa de reserva (una o varias fichas) */}
      <Dialog
        open={isBolsaModalOpen && bolsaCount > 0}
        onClose={closeBolsaModal}
        size="lg"
        title={
          bolsaCount === 1
            ? `Incluir a ${candidateDisplayName(candidatesForBolsa[0])} en la bolsa`
            : `Incluir ${formatCount(bolsaCount)} candidatos en la bolsa`
        }
        description={`${
          bolsaCount > 1
            ? `${listNamesForDialog(
                candidatesForBolsa.slice(0, 5).map((c) => candidateDisplayName(c)),
                bolsaCount
              )}. `
            : ''
        }Se conservan las valoraciones, las entrevistas y los documentos.`}
        footer={
          <>
            <Button onClick={closeBolsaModal} disabled={isSavingBolsa}>
              Cancelar
            </Button>
            <Button variant="primary" type="submit" form="bolsa-form" disabled={isSavingBolsa}>
              {isSavingBolsa ? 'Guardando…' : 'Incluir en la bolsa'}
            </Button>
          </>
        }
      >
        <form id="bolsa-form" onSubmit={handleConfirmBolsaModal} className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="bolsa-source-course" className={DIALOG_LABEL}>
                Curso actual
              </label>
              <select
                id="bolsa-source-course"
                value={bolsaSourceCourse}
                onChange={(e) => {
                  const nextSrc = e.target.value;
                  setBolsaSourceCourse(nextSrc);
                  setBolsaTargetCourse(getDefaultNextCourseLabel(nextSrc));
                }}
                className={FIELD_CLASSES}
              >
                {CURSOS_ESCOLARES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="bolsa-target-course" className={DIALOG_LABEL}>
                Curso de destino
              </label>
              <select
                id="bolsa-target-course"
                value={bolsaTargetCourse}
                onChange={(e) => setBolsaTargetCourse(e.target.value)}
                className={FIELD_CLASSES}
              >
                {CURSOS_ESCOLARES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="bolsa-year" className={DIALOG_LABEL}>
                Año natural
              </label>
              <select
                id="bolsa-year"
                value={bolsaAnio}
                onChange={(e) => setBolsaAnio(Number(e.target.value))}
                className={FIELD_CLASSES}
              >
                {ANIOS_NATURALES.map((anio) => (
                  <option key={anio} value={anio}>
                    {anio}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <fieldset>
            <legend className="mb-2 text-sm font-medium text-neutral-800">Dónde queda</legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {[
                {
                  keep: true,
                  label: `En el curso ${bolsaTargetCourse} y en la bolsa`,
                  hint: `Deja el curso ${bolsaSourceCourse} y aparece en el directorio del ${bolsaTargetCourse}.`,
                },
                {
                  keep: false,
                  label: 'Solo en la bolsa',
                  hint: `Deja el curso ${bolsaSourceCourse} y se guarda en Archivo hasta que se recupere.`,
                },
              ].map((option) => {
                const checked = bolsaKeepActive === option.keep;
                return (
                  <label
                    key={String(option.keep)}
                    className={cx(
                      'flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors',
                      checked ? 'border-brand-500 bg-brand-50/60' : 'border-neutral-200 bg-white hover:border-neutral-300'
                    )}
                  >
                    <input
                      type="radio"
                      name="bolsa-destination"
                      checked={checked}
                      onChange={() => setBolsaKeepActive(option.keep)}
                      className="mt-0.5 size-4 shrink-0 accent-brand-600"
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-neutral-900">{option.label}</span>
                      <span className="block text-xs text-neutral-500">{option.hint}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div>
            <label htmlFor="bolsa-notes" className={DIALOG_LABEL}>
              Nota para el próximo curso <span className="font-normal text-neutral-500">(opcional)</span>
            </label>
            <textarea
              id="bolsa-notes"
              rows={2}
              value={bolsaObservaciones}
              onChange={(e) => setBolsaObservaciones(e.target.value)}
              placeholder={`Por ejemplo: confirma su interés para el curso ${bolsaTargetCourse}.`}
              className={cx(TEXTAREA_CLASSES, 'resize-none')}
            />
          </div>

          <div className="space-y-3">
            <Switch
              checked={bolsaActivateAlert}
              onCheckedChange={setBolsaActivateAlert}
              label={`Avisar para el curso ${bolsaTargetCourse}`}
              description={
                bolsaKeepActive
                  ? 'El aviso sale en Avisos el día que elijas.'
                  : 'El aviso se guarda con la ficha en Archivo y sale cuando se recupere.'
              }
            />
            {bolsaActivateAlert && (
              <div>
                <label htmlFor="bolsa-alert-date" className={DIALOG_LABEL}>
                  Fecha del aviso
                </label>
                <input
                  id="bolsa-alert-date"
                  type="date"
                  value={bolsaAlertDate}
                  onChange={(e) => setBolsaAlertDate(e.target.value)}
                  className={cx(FIELD_CLASSES, 'sm:w-56')}
                />
              </div>
            )}
          </div>
        </form>
      </Dialog>

      {/* Massive CSV Import Modal */}
      {isMassiveImportModalOpen && (
        <MassiveCsvImportModal
          isOpen={isMassiveImportModalOpen}
          onClose={() => setIsMassiveImportModalOpen(false)}
          theme={theme}
          existingCount={(allDatabaseCandidates || candidatesList).length}
          existingCandidates={allDatabaseCandidates || candidatesList}
          detailedMap={resolvedDetailedMapForModals}
          archivedCandidates={archivedCandidates}
          onSuccess={(count) => {
            showFeedback(
              `Importación terminada: ${formatCount(count)} ${count === 1 ? 'aspirante registrado' : 'aspirantes registrados'}.`
            );
          }}
        />
      )}

      {/* Detectar y Fusionar Duplicados Modal */}
      {isDuplicatesModalOpen && (
        <DuplicateCandidatesModal
          isOpen={isDuplicatesModalOpen}
          onClose={() => setIsDuplicatesModalOpen(false)}
          theme={theme}
          candidates={allDatabaseCandidates || candidatesList}
          detailedMap={resolvedDetailedMapForModals}
          vacancies={vacancies}
          archivedCandidates={archivedCandidates}
          onMergeCluster={
            onMergeDuplicateCluster ||
            (async (payload) => {
              setCandidatesList((prev) =>
                sortCandidatesByRegistrationDateDesc(
                  prev
                    .filter((c) => !payload.redundantIds.includes(c.id))
                    .map((c) => (c.id === payload.masterCandidate.id ? payload.masterCandidate : c))
                )
              );
              setDetailedStore((prev) => ({
                ...prev,
                [payload.masterCandidate.id]: payload.masterDetailed,
              }));
              await saveCandidate(payload.masterCandidate, payload.masterDetailed);
              if (payload.redundantIds.length > 0) {
                await deleteCandidates(payload.redundantIds);
              }
            })
          }
          onMergeBatch={onMergeDuplicateBatch}
          onRefreshScan={onRefreshCandidatesScan}
          onOpenCandidateProfile={(cid) => {
            setCurrentCandidateId(cid);
            setViewMode('profile');
            setIsDuplicatesModalOpen(false);
          }}
          showToast={showFeedback}
        />
      )}

      {isAssignModalOpen && (
        <AssignCandidateToVacancyModal
          isOpen={isAssignModalOpen}
          onClose={() => {
            setIsAssignModalOpen(false);
            setCandidateIdsToAssign([]);
          }}
          candidateNames={candidateIdsToAssign
            .slice(0, 5)
            .map((id) => candidateDisplayName(candidatesList.find((item) => item.id === id)))
            .filter(Boolean)}
          candidateCount={candidateIdsToAssign.length}
          vacancies={vacancies}
          onConfirmAssign={handleConfirmAssignToVacancy}
        />
      )}

      {/* Modal para programar o editar entrevista / visita vinculada al candidato activo */}
      {isCandidateEventModalOpen && currentDetailed && (() => {
        const fullName =
          `${currentDetailed.personal?.nombre || ''} ${currentDetailed.personal?.apellidos || ''}`.trim() ||
          activeCand?.name ||
          '';
        const firstPreferredSchool = (currentDetailed.postulaA?.colegiosInteres || [])[0] || '';
        const matchedSchool = firstPreferredSchool
          ? resolveSchoolRecord(undefined, firstPreferredSchool, getSchoolsSettings())
          : undefined;
        return (
          <EventDetailModal
            isOpen={true}
            onClose={() => {
              setIsCandidateEventModalOpen(false);
              setCandidateEventEditing(null);
            }}
            onSave={async (evt) => {
              try {
                if (onSaveCalendarEvent) {
                  await onSaveCalendarEvent(evt);
                } else {
                  await saveCalendarEventRemote(evt);
                }
                showFeedback(`Cita "${evt.title}" guardada en el calendario.`);
              } catch (error) {
                console.error('[CandidatesView] Error guardando evento:', error);
                showFeedback('No se pudo guardar la cita en Supabase.');
              }
            }}
            onDelete={async (eventId) => {
              try {
                await deleteCalendarEventRemote(eventId);
                showFeedback('Evento eliminado del calendario.');
              } catch (error) {
                console.error('[CandidatesView] Error eliminando evento:', error);
              }
            }}
            eventToEdit={candidateEventEditing}
            initialPreset={
              candidateEventEditing
                ? null
                : {
                    category: 'entrevistas',
                    locationType: 'presencial',
                    title: `Entrevista · ${fullName}`,
                    linkedType: 'candidato',
                    linkedId: currentDetailed.id,
                    linkedName: fullName,
                    schoolCode: matchedSchool?.codigo || '',
                    schoolName: matchedSchool?.nombre || '',
                    reminder: '24h',
                  }
            }
            theme={theme}
            candidates={allDatabaseCandidates || candidatesList}
            vacancies={vacancies}
            onOpenCandidateProfile={(cid) => {
              setCurrentCandidateId(cid);
              setViewMode('profile');
              setIsCandidateEventModalOpen(false);
            }}
          />
        );
      })()}

      {/* Aviso flotante: la región existe siempre para que los lectores de pantalla lo anuncien */}
      <div
        aria-live="polite"
        className={cx(
          'pointer-events-none fixed right-4 z-[60] sm:right-6',
          isCurrentProfileDirty ? 'bottom-32 sm:bottom-24' : 'bottom-4 sm:bottom-6'
        )}
      >
        {toastMessage ? (
          <div className="max-w-sm rounded-xl bg-neutral-900 px-4 py-3 text-sm text-white shadow-lg animate-rise-in">
            {toastMessage}
          </div>
        ) : null}
      </div>
    </div>
  );
};
