import React, { useState, useEffect } from 'react';
import {
  User,
  GraduationCap,
  Briefcase,
  FolderLock,
  Award,
  Search,
  Users,
  ChevronRight,
  Sparkles,
  Cloud,
  UserCheck,
  UserPlus,
  Save,
  Building2,
  Archive,
  X,
  Calendar,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  CalendarPlus,
  CheckCircle2,
  ShieldCheck,
  GitMerge,
  BellRing,
  StickyNote
} from 'lucide-react';
import { FormImportView } from './FormImportView';
import { ManualCandidateInput, NewCandidateModal } from './NewCandidateModal';
import { MassiveCsvImportModal } from './MassiveCsvImportModal';
import { DuplicateCandidatesModal, MergeClusterPayload } from './DuplicateCandidatesPanel';
import { AssignCandidateToVacancyModal } from './AssignCandidateToVacancyModal';
import { isSupabaseConfigured } from '../../services/supabase';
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
  Candidate,
  CandidateDetailed,
  CandidateStatus,
  ThemeConfig,
  PersonalInfo,
  TitulacionInfo,
  PostulaAInfo,
  AdministracionInfo,
  ValoracionInfo,
  MotivoArchivoCandidato,
  CribaReturnContext,
  VacancyItem,
  CalendarEvent,
  CandidateNextCourseAlert,
  CandidateNextCourseNote
} from '../../types';
import { getCandidateDetails, getEmptyCandidateDetails } from '../../data/candidateDetailsMock';
import {
  CURSOS_ESCOLARES,
  ANIOS_NATURALES,
  MOTIVOS_CANDIDATOS_CONFIG
} from '../../data/archiveMock';
import { CandidateProfileHeader } from './CandidateProfileHeader';
import { TabPersonal } from './TabPersonal';
import { TabTitulacion } from './TabTitulacion';
import { TabPostulaA } from './TabPostulaA';
import { TabAdministracion } from './TabAdministracion';
import { TabValoracion } from './TabValoracion';
import { TabIncluirBolsa, IncludeBolsaPayload } from './TabIncluirBolsa';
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
  vacancies?: VacancyItem[];
  academicYear?: string;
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
}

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
  vacancies = [],
  academicYear,
  theme,
  onBackToPanel,
  selectedCandidateId,
  selectedTab,
  onDeleteCandidates,
  onArchiveCandidates,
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
}) => {
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [candidateIdsToAssign, setCandidateIdsToAssign] = useState<string[]>([]);
  const [isCandidateEventModalOpen, setIsCandidateEventModalOpen] = useState(false);
  const [candidateEventEditing, setCandidateEventEditing] = useState<CalendarEvent | null>(null);

  const handleConfirmAssignToVacancy = async (vacancyId: string) => {
    if (onAssignCandidatesToVacancy && candidateIdsToAssign.length > 0) {
      await onAssignCandidatesToVacancy(vacancyId, candidateIdsToAssign);
      setSelectedCandidateIds([]);
      setCandidateIdsToAssign([]);
      showFeedback(`${candidateIdsToAssign.length} aspirante(s) asignado(s) a la vacante correctamente.`);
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
  const [activeTab, setActiveTab] = useState<1 | 2 | 3 | 4 | 5 | 6>(1);
  const [viewMode, setViewMode] = useState<'profile' | 'directory' | 'forms-inbox'>(
    selectedCandidateId ? 'profile' : 'directory'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedZone, setSelectedZone] = useState<string>('todas');
  const [selectedDepartment, setSelectedDepartment] = useState<string>('todos');
  const [profileRoleFilter, setProfileRoleFilter] = useState<'all' | 'docente' | 'no_docente' | 'pendiente_clasificar'>('all');
  const [selectedStage, setSelectedStage] = useState<string>('todas');
  const [nextCourseFilter, setNextCourseFilter] = useState<'todos' | 'con-alerta' | 'alertas-vencidas' | 'con-notas'>('todos');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');
  const [dateSortOrder, setDateSortOrder] = useState<'default' | 'desc' | 'asc'>('desc');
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
  }, [searchQuery, selectedZone, selectedDepartment, selectedStage, nextCourseFilter, dateFrom, dateTo, dateSortOrder]);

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
    nextCourseFilter,
    isDuplicatesModalOpen,
    isDirectoryPrintModalOpen,
    isMassiveImportModalOpen,
    onEnsureAllCandidateDetails,
  ]);

  const showFeedback = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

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
      showFeedback('Preparando expedientes completos para la exportación...');
      hydratedMapSnapshot = await onEnsureCandidateDetailsBatch(sourcePreCheck.map((c) => c.id));
    } else if (onEnsureAllCandidateDetails) {
      showFeedback('Descargando expedientes detallados para exportar...');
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
      'Fase actual',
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
      `Hoja de cálculo exportada con ${sourceList.length.toLocaleString('es-ES')} aspirantes.`
    );
  };

  const handleUpdatePersonal = (field: keyof PersonalInfo, value: string) => {
    setDetailedStore((prev) => {
      const base = prev[currentCandidateId] || currentDetailed;
      return {
        ...prev,
        [currentCandidateId]: {
          ...base,
          personal: {
            ...base.personal,
            [field]: value,
          },
        },
      };
    });
  };

  const handleUpdateTitulacion = (updated: TitulacionInfo) => {
    setDetailedStore((prev) => {
      const base = prev[currentCandidateId] || currentDetailed;
      return {
        ...prev,
        [currentCandidateId]: {
          ...base,
          titulacion: updated,
        },
      };
    });
  };

  const handleUpdatePostulaA = (updated: PostulaAInfo) => {
    setDetailedStore((prev) => {
      const base = prev[currentCandidateId] || currentDetailed;
      return {
        ...prev,
        [currentCandidateId]: {
          ...base,
          postulaA: updated,
        },
      };
    });
  };

  const handleUpdateAdministracion = (updated: AdministracionInfo) => {
    setDetailedStore((prev) => {
      const base = prev[currentCandidateId] || currentDetailed;
      return {
        ...prev,
        [currentCandidateId]: {
          ...base,
          administracion: updated,
        },
      };
    });
  };

  const handleUpdateValoracion = (updated: ValoracionInfo) => {
    setDetailedStore((prev) => {
      const base = prev[currentCandidateId] || currentDetailed;
      return {
        ...prev,
        [currentCandidateId]: {
          ...base,
          valoracion: updated,
        },
      };
    });
  };

  const handleUpdateGeneralStatus = async (newStatus: CandidateStatus) => {
    if (isLoadingCurrentCandidateProfile) {
      showFeedback('Espera un instante a que termine de cargarse la ficha completa.');
      return;
    }
    const baseDet =
      !detailedMap?.[currentCandidateId] && onEnsureCandidateDetail
        ? (await onEnsureCandidateDetail(currentCandidateId)) || currentDetailed
        : currentDetailed;
    const updated = {
      ...baseDet,
      estadoGeneral: newStatus,
    };
    setDetailedStore((prev) => ({
      ...prev,
      [currentCandidateId]: updated,
    }));
    const cand = candidatesList.find((c) => c.id === currentCandidateId);
    if (cand) {
      try {
        await saveCandidate(cand, updated);
        window.dispatchEvent(new CustomEvent('supabase_candidates_updated'));
      } catch (e) {
        console.error(e);
      }
    }
    showFeedback(`Estado de ${updated.personal.nombre} actualizado a: ${newStatus}`);
  };

  const handleSaveData = async () => {
    if (isLoadingCurrentCandidateProfile) {
      showFeedback('Espera a que termine de cargar el expediente antes de guardar.');
      return;
    }
    const existingCand = candidatesList.find((c) => c.id === currentCandidateId);
    const summaryCand: Candidate = existingCand || {
      id: currentCandidateId,
      name: `${currentDetailed.personal.nombre} ${currentDetailed.personal.apellidos}`.trim() || 'Aspirante Docente',
      email: currentDetailed.personal.email,
      phone: currentDetailed.personal.telefono,
      department: currentDetailed.postulaA?.nivelesEducativos?.[0] || 'Secundaria y Bachillerato',
      specialty: currentDetailed.titulacion?.primeraTitulacion?.estudios || 'Docente',
      stage: 'revision',
      stageLabel: 'Revisión Curricular',
      source: 'Portal Claustro',
      experienceYears: 2,
      education: currentDetailed.titulacion?.primeraTitulacion?.estudios || 'Grado',
      bilingualLevel: currentDetailed.titulacion?.idiomas?.ingles || 'B2',
      rating: 4.8,
      appliedDate: new Date().toLocaleDateString('es-ES'),
      tags: ['Guardado', currentDetailed.titulacion?.master?.deca ? 'DECA' : 'Sin DECA']
    };

    try {
      if (onCandidateDetailedUpdated) {
        await onCandidateDetailedUpdated(summaryCand, currentDetailed);
      } else {
        await saveCandidate(summaryCand, currentDetailed);
      }
      showFeedback('Ficha del docente guardada correctamente en Supabase.');
    } catch (e) {
      console.error(e);
      showFeedback('No se pudo guardar la ficha en Supabase.');
    }
  };

  const handleUpdateNextCourseData = async (
    alerta: CandidateNextCourseAlert | undefined,
    notas: CandidateNextCourseNote[],
    feedbackMsg: string
  ) => {
    const baseDet =
      !detailedMap?.[currentCandidateId] && onEnsureCandidateDetail
        ? (await onEnsureCandidateDetail(currentCandidateId)) || currentDetailed
        : currentDetailed;
    const updatedDetailed: CandidateDetailed = {
      ...baseDet,
      alertaProximoCurso: alerta,
      notasProximoCurso: notas,
    };
    setDetailedStore((prev) => ({
      ...prev,
      [currentCandidateId]: updatedDetailed,
    }));

    const existingCand = candidatesList.find((c) => c.id === currentCandidateId);
    const summaryCand: Candidate = existingCand || {
      id: currentCandidateId,
      name: `${updatedDetailed.personal.nombre} ${updatedDetailed.personal.apellidos}`.trim() || 'Aspirante',
      email: updatedDetailed.personal.email,
      phone: updatedDetailed.personal.telefono,
      department: updatedDetailed.postulaA?.nivelesEducativos?.[0] || 'Secundaria y Bachillerato',
      specialty: updatedDetailed.titulacion?.primeraTitulacion?.estudios || 'Docente',
      stage: 'revision',
      stageLabel: 'Revisión Curricular',
      source: 'Portal Claustro',
      experienceYears: 2,
      education: updatedDetailed.titulacion?.primeraTitulacion?.estudios || 'Grado',
      bilingualLevel: updatedDetailed.titulacion?.idiomas?.ingles || 'B2',
      rating: 4.8,
      appliedDate: new Date().toLocaleDateString('es-ES'),
      tags: ['Guardado'],
    };

    try {
      if (onCandidateDetailedUpdated) {
        await onCandidateDetailedUpdated(summaryCand, updatedDetailed);
      } else {
        await saveCandidate(summaryCand, updatedDetailed);
      }
      showFeedback(feedbackMsg);
    } catch (e) {
      console.error('Error guardando nota/alerta de próximo curso:', e);
      showFeedback('No se pudo guardar la nota/alerta en Supabase.');
    }
  };

  // 6 módulos del expediente
  const tabsConfig = [
    {
      id: 1 as const,
      label: '1. Personal',
      icon: <User className="w-4 h-4 shrink-0" />,
      sub: 'Datos de contacto y CV',
      activeDot: 'bg-blue-600',
      activeBtn: 'bg-blue-600 text-white border-blue-600 shadow-xs',
      idleBtn: 'bg-blue-50/50 hover:bg-blue-50 text-blue-900 border-blue-200/80',
      idleIcon: 'text-blue-600',
    },
    {
      id: 2 as const,
      label: '2. Titulación',
      icon: <GraduationCap className="w-4 h-4 shrink-0" />,
      sub: 'Estudios, máster, DECA e idiomas',
      activeDot: 'bg-emerald-600',
      activeBtn: 'bg-emerald-600 text-white border-emerald-600 shadow-xs',
      idleBtn: 'bg-emerald-50/50 hover:bg-emerald-50 text-emerald-900 border-emerald-200/80',
      idleIcon: 'text-emerald-600',
    },
    {
      id: 3 as const,
      label: '3. Postula a',
      icon: <Briefcase className="w-4 h-4 shrink-0" />,
      sub: 'Etapas y colegios de interés',
      activeDot: 'bg-amber-600',
      activeBtn: 'bg-amber-600 text-white border-amber-600 shadow-xs',
      idleBtn: 'bg-amber-50/50 hover:bg-amber-50 text-amber-900 border-amber-200/80',
      idleIcon: 'text-amber-600',
    },
    {
      id: 4 as const,
      label: '4. Administración',
      icon: <FolderLock className="w-4 h-4 shrink-0" />,
      sub: 'Documentación y Google Drive',
      activeDot: 'bg-cyan-600',
      activeBtn: 'bg-cyan-600 text-white border-cyan-600 shadow-xs',
      idleBtn: 'bg-cyan-50/50 hover:bg-cyan-50 text-cyan-900 border-cyan-200/80',
      idleIcon: 'text-cyan-600',
    },
    {
      id: 5 as const,
      label: '5. Valoración',
      icon: <Award className="w-4 h-4 shrink-0" />,
      sub: 'Entrevistas y baremación',
      activeDot: 'bg-purple-600',
      activeBtn: 'bg-purple-600 text-white border-purple-600 shadow-xs',
      idleBtn: 'bg-purple-50/50 hover:bg-purple-50 text-purple-900 border-purple-200/80',
      idleIcon: 'text-purple-600',
    },
    {
      id: 6 as const,
      label: '6. Próx. Curso / Bolsa',
      icon: <CalendarPlus className="w-4 h-4 shrink-0" />,
      sub: 'Notas, alertas para próximo curso/año y Bolsa de Reserva',
      activeDot: 'bg-teal-600',
      activeBtn: 'bg-teal-600 text-white border-teal-600 shadow-xs',
      idleBtn: 'bg-teal-50/70 hover:bg-teal-50 text-teal-900 border-teal-200/90',
      idleIcon: 'text-teal-700',
    },
  ];

  const getStatusBadgeClasses = (estado: CandidateStatus) => {
    switch (estado) {
      case 'Contratado':
        return 'bg-emerald-50 text-emerald-800 border-emerald-200';
      case 'Apto':
        return 'bg-blue-50 text-blue-800 border-blue-200';
      case 'Entrevistado':
        return 'bg-amber-50 text-amber-800 border-amber-200';
      case 'Descartado':
        return 'bg-rose-50 text-rose-800 border-rose-200';
      case 'En Proceso':
      default:
        return 'bg-neutral-100 text-neutral-800 border-neutral-200';
    }
  };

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
    { value: 'zona-centro', label: 'Zona Centro (Madrid y Toledo)' },
    { value: 'zona-sede', label: 'SEDE Fundación Educativa' },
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
      selectedStage === 'todas' &&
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
      if (selectedStage !== 'todas' && c.stage !== selectedStage) return false;

      const candDetailed = localDetailedEdits[c.id] || detailedMap?.[c.id];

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
    selectedStage,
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
    if (dateSortOrder === 'default' || dateSortOrder === 'desc') {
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
    setDateSortOrder((prev) =>
      prev === 'default' ? 'desc' : prev === 'desc' ? 'asc' : 'default'
    );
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
    setCandidatesList((prev) => prev.filter((c) => !idsToRemove.includes(c.id)));
    setSelectedCandidateIds((prev) => prev.filter((id) => !idsToRemove.includes(id)));
    setIsDeleteModalOpen(false);
    setCandidatesToDelete([]);
    try {
      await deleteCandidates(idsToRemove);
      if (onDeleteCandidates) {
        onDeleteCandidates(idsToRemove);
      }
      showFeedback(`Se han eliminado ${idsToRemove.length} candidatos de la base de datos.`);
    } catch (e) {
      console.error(e);
      showFeedback('Error al eliminar candidatos de Supabase.');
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
      if (movedIds.has(currentCandidateId)) {
        setCurrentCandidateId(remaining[0]?.id || '');
        if (viewMode === 'profile') {
          setViewMode('directory');
        }
      }
    }

    if (payload.keepActiveInNextCourse) {
      showFeedback(
        prepared.length === 1
          ? `${prepared[0].candidate.name} retirado/a del curso ${payload.sourceCourse}, incluido/a para Curso ${payload.targetCourse} y guardado/a en Bolsa de Reserva.`
          : `${prepared.length} candidatos retirados del curso ${payload.sourceCourse}, incluidos para Curso ${payload.targetCourse} y guardados en Bolsa de Reserva.`
      );
    } else {
      showFeedback(
        prepared.length === 1
          ? `${prepared[0].candidate.name} retirado/a del curso ${payload.sourceCourse} y custodiado/a en Archivo e Histórico → Bolsa de Reserva (${payload.targetCourse}).`
          : `${prepared.length} candidatos retirados del curso ${payload.sourceCourse} y custodiados en Archivo e Histórico → Bolsa de Reserva (${payload.targetCourse}).`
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
      showFeedback('Error al registrar la inclusión en Bolsa de Reserva.');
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
        showFeedback('Error al sincronizar Bolsa de Reserva.');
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

    if (archivedIds.has(currentCandidateId)) {
      setCurrentCandidateId(remaining[0]?.id || '');
      if (viewMode === 'profile') {
        setViewMode('directory');
      }
    }

    setIsArchiveModalOpen(false);
    setCandidatesToArchive([]);
    const motivoLabel = MOTIVOS_CANDIDATOS_CONFIG[archiveMotivo]?.label || archiveMotivo;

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
          ? `${itemsToArchive[0].candidate.name} archivado/a en Archivo e Histórico (${motivoLabel}).`
          : `${itemsToArchive.length} candidatos archivados en Archivo e Histórico (${motivoLabel}).`
      );
    } catch (err) {
      console.error('Error al archivar candidatos:', err);
      showFeedback('Error al mover los expedientes a Archivo e Histórico.');
    } finally {
      setArchiveObservaciones('');
      setIsArchiving(false);
    }
  };

  const handleImportCandidateFromForm = (sub: any) => {
    const newId = `cand-${sub.dni ? String(sub.dni).toLowerCase().replace(/\s/g, '') : Date.now()}`;
    const nombreCompleto = sub.nombre && sub.apellidos
      ? `${sub.nombre} ${sub.apellidos}`
      : sub.apellidosNombre || 'Candidato Google Forms';

    const newCandidate: Candidate = {
      id: newId,
      name: nombreCompleto,
      email: sub.email,
      phone: sub.telefono,
      department: sub.etapaInteres || 'Secundaria y Bachillerato',
      specialty: sub.titulacion?.includes('Bellas Artes') ? 'Bellas Artes y Religión' : sub.titulacion || 'Docencia',
      stage: 'revision',
      stageLabel: 'Revisión Curricular',
      source: 'Portal Claustro',
      experienceYears: 6,
      education: sub.titulacion || 'Grado Universitario',
      bilingualLevel: sub.nivelIngles || 'B1',
      rating: 4.8,
      appliedDate: sub.timestamp ? sub.timestamp.split(' ')[0] : '02/10/2026',
      registeredAt: sub.timestamp || new Date().toISOString(),
      tags: ['Google Forms', 'DECA', sub.nivelIngles || 'B1']
    };

    const baseDetailed = getCandidateDetails(newCandidate);

    const newDetailed: CandidateDetailed = {
      ...baseDetailed,
      id: newId,
      refId: `Ref: ${String(candidatesList.length + 1).padStart(2, '0')}/2026`,
      driveFolderUrl: sub.driveFolderUrl || baseDetailed.driveFolderUrl,
      estadoGeneral: 'Apto',
      personal: {
        ...baseDetailed.personal,
        dni: sub.dni || '19100820X',
        apellidos: sub.apellidos || 'CONDOMINA RAMON',
        nombre: sub.nombre || 'MARIA JOSE',
        fechaNacimiento: sub.fechaNacimiento || '1966-06-14',
        telefono: sub.telefono || '666316290',
        email: sub.email || 'majocon@gmail.com',
        ciudad: sub.ciudad || 'FAURA',
        provincia: sub.provincia || 'Valencia'
      },
      titulacion: {
        ...baseDetailed.titulacion,
        primeraTitulacion: {
          estudios: sub.titulacion || 'Licenciatura en Bellas Artes',
          universidad: sub.universidad || 'Universidad de Valencia',
          anioFinalizacion: String(sub.anoFinalizacion || '2000')
        },
        segundaTitulacion: {
          estudios: 'Especialidad en Religión Católica',
          universidad: 'Diócesis / Instituto Superior',
          anioFinalizacion: '2002'
        },
        master: {
          estudios: sub.master === 'SÍ' ? 'Máster Profesorado' : 'Sin Máster requerido',
          universidad: '',
          anioFinalizacion: '',
          deca: sub.deca === 'Sí' || sub.deca === true
        },
        idiomas: {
          ingles: sub.nivelIngles || 'B1',
          frances: '',
          catalan: '',
          valenciano: sub.nivelValenciano || 'B1',
          certificacionIngles: 'Acreditación Oficial B1',
          certificadoCapacitacion: sub.capacitacionIdiomas === 'Valenciano' || true
        }
      },
      postulaA: {
        ...baseDetailed.postulaA,
        practicasCurriculares: sub.practicasCentros === 'Sí',
        centroPracticas: sub.centroPracticas || 'Castellón de la Plana',
        vinculacionConsolacion: sub.vinculacionConsolacion || 'Antiguo/a alumno/a',
        nivelesEducativos: ['Secundaria', 'Bachillerato'],
        colegiosInteres: [sub.colegiosInteres || 'Colegio Consolación (Castellón de la Plana)'],
        vacanteEspecifica: 'Profesor/a Educación Plástica y Religión',
        comoConocioOferta: sub.comoConocioOferta || 'Página web del centro',
        cvNombreArchivo: 'CV_Maria_Jose_Condomina.pdf',
        cvTamano: '1.2 MB'
      },
      administracion: {
        ...baseDetailed.administracion,
        nif: sub.dni || '19100820X',
        driveSyncStatus: 'sincronizado',
        ultimaSincronizacionDrive: 'Hoy, ' + (sub.timestamp || '18:30')
      },
      valoracion: {
        ...baseDetailed.valoracion,
        entrevista: {
          fecha: '2026-10-02',
          entrevistadores: ['Comité de Selección Colegios Consolación'],
          resultado: 'Apto'
        }
      }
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

  return (
    <div className="space-y-5 w-full min-w-0">
      {/* BARRA SUPERIOR LIMPIA: TÍTULO Y VISTAS DE CANDIDATOS */}
      <div className="bg-white rounded-2xl border border-neutral-200/90 shadow-2xs px-5 py-4 sm:px-6 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-lg sm:text-xl font-bold text-neutral-950 tracking-tight">
              Candidatos
            </h2>
            <span className="text-xs font-medium text-neutral-500 tabular-nums">
              · Curso {academicYear || '2026/27'} · {candidatesList.length.toLocaleString('es-ES')} aspirantes
            </span>
            {(isLoadingCandidatesInitial || isStreamingMoreCandidates || isLoadingAllDetails) && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-pulse" />
                {isLoadingCandidatesInitial
                  ? 'Cargando candidatos...'
                  : isLoadingAllDetails
                  ? 'Cargando expedientes detallados...'
                  : 'Cargando más registros...'}
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm text-neutral-500 mt-0.5">
            Directorio de aspirantes, expediente en 6 pasos (incluye Bolsa de Reserva) e importación desde Google Forms.
          </p>
        </div>

        {/* Selector de vista con colores diferenciados */}
        <div className="inline-flex flex-wrap items-center gap-2 self-start xl:self-auto shrink-0">
          <button
            type="button"
            onClick={() => setViewMode('directory')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 border ${
              viewMode === 'directory'
                ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200'
            }`}
          >
            <Users className={`w-4 h-4 shrink-0 ${viewMode === 'directory' ? 'text-amber-300' : 'text-slate-600'}`} />
            <span>Directorio</span>
            <span className={`text-xs font-mono tabular-nums ${viewMode === 'directory' ? 'text-slate-300' : 'text-slate-500'}`}>
              {candidatesList.length.toLocaleString('es-ES')}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('profile')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 border ${
              viewMode === 'profile'
                ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                : 'bg-blue-50 hover:bg-blue-100 text-blue-800 border-blue-200'
            }`}
          >
            <UserCheck className={`w-4 h-4 shrink-0 ${viewMode === 'profile' ? 'text-white' : 'text-blue-600'}`} />
            <span>Ficha del aspirante</span>
            <span className={`text-xs max-w-[110px] truncate hidden sm:inline ${viewMode === 'profile' ? 'text-blue-100' : 'text-blue-600'}`}>
              · {currentDetailed.personal.nombre.split(' ')[0]}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('forms-inbox')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 border ${
              viewMode === 'forms-inbox'
                ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border-indigo-200'
            }`}
          >
            <Cloud className={`w-4 h-4 shrink-0 ${viewMode === 'forms-inbox' ? 'text-white' : 'text-indigo-600'}`} />
            <span>Formularios Google</span>
          </button>
        </div>
      </div>

      {viewMode === 'forms-inbox' ? (
        <FormImportView
          theme={theme}
          onImportCandidate={handleImportCandidateFromForm}
          showToast={showFeedback}
        />
      ) : viewMode === 'directory' ? (
        /* DIRECTORIO DE CANDIDATOS */
        <div className="bg-white rounded-2xl border border-neutral-200/90 shadow-2xs p-5 sm:p-6">
          {/* Filtros y acciones en dos grupos ordenados */}
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3.5 pb-5 mb-4 border-b border-neutral-100">
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              <div className="relative flex-1 min-w-[220px] max-w-xs">
                <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Buscar por nombre, perfil, especialidad, colegio o DNI..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-3.5 py-2 text-sm rounded-xl border border-neutral-200 bg-neutral-50/50 focus:bg-white focus:outline-none focus:border-blue-600 text-neutral-900"
                />
              </div>

              <select
                aria-label="Filtrar por zona"
                value={selectedZone}
                onChange={(e) => setSelectedZone(e.target.value)}
                className={`px-3 py-2 rounded-xl text-xs sm:text-sm font-medium border focus:outline-none focus:border-blue-600 cursor-pointer ${
                  selectedZone !== 'todas'
                    ? 'bg-blue-50 text-blue-900 border-blue-300'
                    : 'bg-white text-neutral-800 border-neutral-200'
                }`}
              >
                {ZONE_FILTER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filtrar por departamento o perfil"
                value={selectedDepartment}
                onChange={(e) => setSelectedDepartment(e.target.value)}
                className={`px-3 py-2 rounded-xl text-xs sm:text-sm font-medium border focus:outline-none focus:border-blue-600 cursor-pointer ${
                  selectedDepartment !== 'todos'
                    ? 'bg-cyan-50 text-cyan-950 border-cyan-300'
                    : 'bg-white text-neutral-800 border-neutral-200'
                }`}
              >
                <option value="todos">Todos los departamentos y perfiles</option>
                <optgroup label="Departamentos docentes">
                  <option value="Educación Infantil/Primaria">Educación Infantil y Primaria</option>
                  <option value="Educación Infantil">Educación Infantil</option>
                  <option value="Educación Primaria">Educación Primaria</option>
                  <option value="Secundaria y Bachillerato">Secundaria y Bachillerato</option>
                  <option value="Departamento de Orientación">Departamento de Orientación</option>
                  <option value="Área STEM & Nuevas Tecnologías">Área STEM & Nuevas Tecnologías</option>
                  <option value="Idiomas">Idiomas</option>
                </optgroup>
                <optgroup label="No Docentes / PAS">
                  <option value="PAS">PAS (Administración y Servicios)</option>
                  {perfilesPasOptions.map((perfil) => (
                    <option key={perfil} value={`perfil:${perfil}`}>
                      {perfil}
                    </option>
                  ))}
                </optgroup>
              </select>

              <select
                aria-label="Filtrar por fase"
                value={selectedStage}
                onChange={(e) => setSelectedStage(e.target.value)}
                className="px-3 py-2 rounded-xl text-xs sm:text-sm font-medium bg-white text-neutral-800 border border-neutral-200 focus:outline-none focus:border-blue-600 cursor-pointer"
              >
                <option value="todas">Todas las fases</option>
                <option value="revision">Revisión Curricular</option>
                <option value="competencias">Cuestionario Competencias</option>
                <option value="entrevista">Entrevista Dirección</option>
                <option value="simulacion">Simulación de Clase</option>
                <option value="oferta">Oferta Final</option>
                <option value="contratado">Contratado</option>
                <option value="descartado">Descartado</option>
              </select>

              <select
                aria-label="Filtrar por notas y alertas de próximo curso"
                value={nextCourseFilter}
                onChange={(e) =>
                  setNextCourseFilter(
                    e.target.value as 'todos' | 'con-alerta' | 'alertas-vencidas' | 'con-notas'
                  )
                }
                className={`px-3 py-2 rounded-xl text-xs sm:text-sm font-medium border focus:outline-none focus:border-amber-600 cursor-pointer ${
                  nextCourseFilter !== 'todos'
                    ? 'bg-amber-50 text-amber-950 border-amber-300'
                    : 'bg-white text-neutral-800 border-neutral-200'
                }`}
              >
                <option value="todos">Alertas próx. curso: Todas</option>
                <option value="con-alerta">
                  Con alerta activa ({nextCourseStats.activeAlertsCount})
                </option>
                <option value="alertas-vencidas">
                  Alertas vencidas / hoy ({nextCourseStats.dueAlertsCount})
                </option>
                <option value="con-notas">
                  Con notas o alertas próx. curso ({nextCourseStats.withNotesCount})
                </option>
              </select>

              <select
                aria-label="Ordenar por fecha de entrada"
                value={dateSortOrder}
                onChange={(e) => setDateSortOrder(e.target.value as 'default' | 'desc' | 'asc')}
                className={`px-3 py-2 rounded-xl text-xs sm:text-sm font-medium border focus:outline-none focus:border-blue-600 cursor-pointer ${
                  dateSortOrder !== 'default'
                    ? 'bg-indigo-50 text-indigo-900 border-indigo-300'
                    : 'bg-white text-neutral-800 border-neutral-200'
                }`}
              >
                <option value="default">Orden original</option>
                <option value="desc">Fecha entrada: Más recientes</option>
                <option value="asc">Fecha entrada: Más antiguos</option>
              </select>

              {/* Filtro por rango de fecha (Desde / Hasta) para selección y archivo masivo */}
              <div
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs ${
                  hasDateRangeFilter
                    ? 'bg-blue-50 border-blue-300 text-blue-950'
                    : 'bg-white border-neutral-200 text-neutral-700'
                }`}
              >
                <Calendar className={`w-3.5 h-3.5 shrink-0 ${hasDateRangeFilter ? 'text-blue-600' : 'text-neutral-400'}`} />
                <label className="text-[11px] font-semibold text-neutral-500" htmlFor="cand-date-from">
                  Desde
                </label>
                <input
                  id="cand-date-from"
                  type="date"
                  aria-label="Fecha registro desde"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="bg-transparent text-xs font-medium text-neutral-900 focus:outline-none cursor-pointer"
                />
                <span className="text-neutral-300">–</span>
                <label className="text-[11px] font-semibold text-neutral-500" htmlFor="cand-date-to">
                  Hasta
                </label>
                <input
                  id="cand-date-to"
                  type="date"
                  aria-label="Fecha registro hasta"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="bg-transparent text-xs font-medium text-neutral-900 focus:outline-none cursor-pointer"
                />
                {hasDateRangeFilter && (
                  <button
                    type="button"
                    onClick={() => {
                      setDateFrom('');
                      setDateTo('');
                    }}
                    className="p-0.5 text-neutral-400 hover:text-neutral-800 rounded cursor-pointer"
                    title="Limpiar filtro de fechas"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <span className="text-xs font-medium text-neutral-500 tabular-nums whitespace-nowrap px-1">
                {sortedCandidates.length.toLocaleString('es-ES')} de {candidatesList.length.toLocaleString('es-ES')}
              </span>
            </div>

            {/* Píldoras de filtro rápido por perfil docente / no docente / por clasificar */}
            <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-neutral-100 mt-3">
              <span className="text-xs font-bold text-neutral-500 uppercase tracking-wider mr-1">Perfil candidato:</span>
              <button
                type="button"
                onClick={() => setProfileRoleFilter('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  profileRoleFilter === 'all'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-neutral-100 hover:bg-neutral-200 text-neutral-700'
                }`}
              >
                Todos ({candidatesList.length})
              </button>
              <button
                type="button"
                onClick={() => setProfileRoleFilter('docente')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  profileRoleFilter === 'docente'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-blue-50 hover:bg-blue-100 text-blue-800'
                }`}
              >
                Docentes
              </button>
              <button
                type="button"
                onClick={() => setProfileRoleFilter('no_docente')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  profileRoleFilter === 'no_docente'
                    ? 'bg-teal-600 text-white shadow-xs'
                    : 'bg-teal-50 hover:bg-teal-100 text-teal-800'
                }`}
              >
                No Docentes (PAS)
              </button>
              <button
                type="button"
                onClick={() => setProfileRoleFilter('pendiente_clasificar')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  profileRoleFilter === 'pendiente_clasificar'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'bg-amber-50 hover:bg-amber-100 text-amber-900'
                }`}
              >
                Por clasificar
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0 pt-2">
              <button
                type="button"
                onClick={() => setIsNewCandidateModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold transition-colors shadow-2xs cursor-pointer whitespace-nowrap shrink-0"
                title="Registrar un nuevo candidato manualmente"
              >
                <UserPlus className="w-4 h-4 shrink-0" />
                <span>Nuevo candidato</span>
              </button>

              <button
                type="button"
                onClick={() => setIsMassiveImportModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs sm:text-sm font-semibold transition-colors shadow-2xs cursor-pointer whitespace-nowrap shrink-0"
                title="Importar candidatos por CSV a Supabase"
              >
                <FileSpreadsheet className="w-4 h-4 shrink-0" />
                <span>Importar CSV</span>
              </button>

              <button
                type="button"
                onClick={handleExportSpreadsheet}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold transition-colors shadow-2xs cursor-pointer whitespace-nowrap shrink-0"
                title="Descargar el listado actual compatible con Excel y Google Sheets"
              >
                <FileSpreadsheet className="w-4 h-4 shrink-0" />
                <span>Exportar a Hoja de cálculo</span>
              </button>

              <button
                type="button"
                onClick={() => setIsDuplicatesModalOpen(true)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors shadow-2xs cursor-pointer whitespace-nowrap shrink-0 border ${
                  dbDuplicateCount > 0
                    ? 'bg-amber-50 hover:bg-amber-100 text-amber-950 border-amber-300'
                    : 'bg-neutral-50 hover:bg-neutral-100 text-neutral-700 border-neutral-200'
                }`}
                title="Detectar y fusionar candidatos duplicados por DNI, Email o Nombre y Teléfono"
              >
                <GitMerge className={`w-4 h-4 shrink-0 ${dbDuplicateCount > 0 ? 'text-amber-700' : 'text-neutral-500'}`} />
                <span>Duplicados</span>
                {dbDuplicateCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-amber-600 text-white text-[10px] font-bold tabular-nums">
                    {dbDuplicateCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setIsDirectoryPrintModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-semibold transition-colors shadow-2xs cursor-pointer whitespace-nowrap shrink-0"
                title="Imprimir el listado actual o generar PDF"
              >
                <Printer className="w-4 h-4 shrink-0" />
                <span>Imprimir</span>
              </button>
            </div>
          </div>

          {/* Barra rápida de Alertas y Notas para Próximo Curso / Año */}
          {(nextCourseStats.activeAlertsCount > 0 || nextCourseStats.withNotesCount > 0) && (
            <div className="mb-4 px-4 py-2.5 rounded-2xl bg-amber-50/70 border border-amber-200/90 flex flex-wrap items-center justify-between gap-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-2 text-amber-950">
                <BellRing className="w-4 h-4 text-amber-700 shrink-0" />
                <span>
                  Seguimiento próximo curso / año:{' '}
                  <strong>{nextCourseStats.activeAlertsCount}</strong> alerta
                  {nextCourseStats.activeAlertsCount === 1 ? '' : 's'} activa
                  {nextCourseStats.activeAlertsCount === 1 ? '' : 's'}
                  {nextCourseStats.dueAlertsCount > 0 && (
                    <span className="ml-1.5 font-semibold text-rose-700">
                      ({nextCourseStats.dueAlertsCount} vencida{nextCourseStats.dueAlertsCount === 1 ? '' : 's'} / hoy)
                    </span>
                  )}
                  {' · '}
                  <strong>{nextCourseStats.withNotesCount}</strong> con notas o reserva
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {nextCourseStats.activeAlertsCount > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setNextCourseFilter((prev) => (prev === 'con-alerta' ? 'todos' : 'con-alerta'))
                    }
                    className={`px-2.5 py-1 rounded-lg font-semibold border transition-colors cursor-pointer ${
                      nextCourseFilter === 'con-alerta'
                        ? 'bg-amber-600 text-white border-amber-600'
                        : 'bg-white hover:bg-amber-100 text-amber-900 border-amber-300'
                    }`}
                  >
                    Ver con alerta ({nextCourseStats.activeAlertsCount})
                  </button>
                )}
                {nextCourseStats.dueAlertsCount > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setNextCourseFilter((prev) =>
                        prev === 'alertas-vencidas' ? 'todos' : 'alertas-vencidas'
                      )
                    }
                    className={`px-2.5 py-1 rounded-lg font-semibold border transition-colors cursor-pointer ${
                      nextCourseFilter === 'alertas-vencidas'
                        ? 'bg-rose-600 text-white border-rose-600'
                        : 'bg-white hover:bg-rose-50 text-rose-800 border-rose-300'
                    }`}
                  >
                    Vencidas / hoy ({nextCourseStats.dueAlertsCount})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    setNextCourseFilter((prev) => (prev === 'con-notas' ? 'todos' : 'con-notas'))
                  }
                  className={`px-2.5 py-1 rounded-lg font-semibold border transition-colors cursor-pointer ${
                    nextCourseFilter === 'con-notas'
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white hover:bg-indigo-50 text-indigo-900 border-indigo-200'
                  }`}
                >
                  Con notas ({nextCourseStats.withNotesCount})
                </button>
                {nextCourseFilter !== 'todos' && (
                  <button
                    type="button"
                    onClick={() => setNextCourseFilter('todos')}
                    className="px-2 py-1 rounded-lg text-neutral-600 hover:text-neutral-900 hover:bg-white cursor-pointer"
                  >
                    Ver todos
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Barra rápida de selección y archivo masivo cuando hay filtro de fecha */}
          {hasDateRangeFilter && (
            <div className="mb-4 px-4 py-3 rounded-2xl bg-blue-50/80 border border-blue-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs sm:text-sm text-blue-950">
                <Calendar className="w-4 h-4 text-blue-600 shrink-0" />
                <span>
                  Filtro de fecha
                  {dateFrom ? ` desde ${formatInputDateEs(dateFrom)}` : ''}
                  {dateTo ? ` hasta ${formatInputDateEs(dateTo)}` : ''}:{' '}
                  <strong className="font-bold">
                    {sortedCandidates.length.toLocaleString('es-ES')} aspirante{sortedCandidates.length === 1 ? '' : 's'}
                  </strong>
                </span>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {sortedCandidates.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={handleSelectAllFiltered}
                      className="px-3 py-1.5 rounded-xl bg-white hover:bg-blue-100 text-blue-800 border border-blue-300 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Seleccionar todos ({sortedCandidates.length.toLocaleString('es-ES')})
                    </button>
                    <button
                      type="button"
                      onClick={() => openBolsaModal(sortedCandidates)}
                      className="px-3.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 shadow-2xs"
                    >
                      <CalendarPlus className="w-3.5 h-3.5" />
                      <span>Incluir en Bolsa ({sortedCandidates.length.toLocaleString('es-ES')})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openArchiveModal(sortedCandidates)}
                      className="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 shadow-2xs"
                    >
                      <Archive className="w-3.5 h-3.5" />
                      <span>Archivar por fecha ({sortedCandidates.length.toLocaleString('es-ES')})</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setDateFrom('');
                    setDateTo('');
                  }}
                  className="px-2.5 py-1.5 rounded-xl text-xs font-medium text-neutral-600 hover:text-neutral-900 hover:bg-white cursor-pointer"
                >
                  Quitar filtro
                </button>
              </div>
            </div>
          )}

          {/* Banner si Supabase está activo y hay pocos registros */}
          {isSupabaseConfigured() && candidatesList.length < 50 && (
            <div className="mb-5 p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <p className="text-sm font-bold text-emerald-950">
                  Base de datos Supabase conectada ({candidatesList.length} registros en vista)
                </p>
                <p className="text-xs text-emerald-800 mt-0.5">
                  Puedes cargar el listado completo de aspirantes mediante importación CSV cuando lo necesites.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsMassiveImportModalOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <FileSpreadsheet className="w-4 h-4 shrink-0" />
                <span>Importar listado CSV</span>
              </button>
            </div>
          )}

          {/* Barra de Acciones en Lote cuando hay selección */}
          {selectedCandidateIds.length > 0 && (
            <div className="mb-5 p-3.5 rounded-2xl bg-neutral-900 text-white flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="w-7 h-7 rounded-lg bg-blue-600 text-white font-bold text-xs flex items-center justify-center tabular-nums">
                  {selectedCandidateIds.length}
                </span>
                <div className="flex items-center gap-3">
                  <p className="text-xs sm:text-sm font-semibold text-white">
                    {selectedCandidateIds.length} aspirante{selectedCandidateIds.length > 1 ? 's' : ''} seleccionado{selectedCandidateIds.length > 1 ? 's' : ''}
                  </p>
                  <button
                    type="button"
                    onClick={() => setSelectedCandidateIds([])}
                    className="text-xs text-neutral-400 hover:text-white underline cursor-pointer"
                  >
                    Deseleccionar
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    const selectedItems = candidatesList.filter((c) => selectedCandidateIds.includes(c.id));
                    openBolsaModal(selectedItems);
                  }}
                  className="px-3.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  title="Incluir en curso sucesivo y en Archivo e Histórico → Bolsa de Reserva"
                >
                  <CalendarPlus className="w-3.5 h-3.5" />
                  <span>Incluir en Bolsa ({selectedCandidateIds.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const selectedItems = candidatesList.filter((c) => selectedCandidateIds.includes(c.id));
                    openArchiveModal(selectedItems);
                  }}
                  className="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Archive className="w-3.5 h-3.5" />
                  <span>Archivar ({selectedCandidateIds.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => openDeleteModal(selectedCandidateIds)}
                  className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Eliminar ({selectedCandidateIds.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setCandidateIdsToAssign(selectedCandidateIds);
                    setIsAssignModalOpen(true);
                  }}
                  className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  title="Asignar aspirantes seleccionados a una vacante concreta"
                >
                  <Briefcase className="w-3.5 h-3.5" />
                  <span>Asignar a Vacante ({selectedCandidateIds.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsDirectoryPrintModalOpen(true)}
                  className="px-3.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Imprimir selección</span>
                </button>
              </div>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="text-xs font-semibold uppercase tracking-wider text-neutral-500 border-b border-neutral-200">
                  <th className="pb-3 pl-2.5 w-9 text-center">
                    <input
                      type="checkbox"
                      checked={paginatedCandidates.length > 0 && allCurrentPageSelected}
                      onChange={handleToggleSelectAll}
                      className="w-4 h-4 rounded border-neutral-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                      title={allCurrentPageSelected ? 'Deseleccionar aspirantes de esta página' : 'Seleccionar aspirantes de esta página'}
                    />
                  </th>
                  <th className="pb-3 pl-1.5 pr-3">Aspirante</th>
                  <th className="pb-3 pr-3">Especialidad y etapa</th>
                  <th className="pb-3 pr-3">Colegios de interés</th>
                  <th className="pb-3 pr-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={toggleDateSortOrder}
                      className={`inline-flex items-center gap-1.5 font-semibold uppercase tracking-wider cursor-pointer transition-colors px-2 py-1 -ml-2 rounded-lg ${
                        dateSortOrder !== 'default'
                          ? 'text-indigo-700 bg-indigo-50 hover:bg-indigo-100'
                          : 'text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100'
                      }`}
                      title="Ordenar candidatos por fecha de entrada / registro del formulario"
                    >
                      <span>Fecha registro</span>
                      {dateSortOrder === 'desc' ? (
                        <ArrowDown className="w-3.5 h-3.5 text-indigo-600" />
                      ) : dateSortOrder === 'asc' ? (
                        <ArrowUp className="w-3.5 h-3.5 text-indigo-600" />
                      ) : (
                        <ArrowUpDown className="w-3.5 h-3.5 opacity-70" />
                      )}
                    </button>
                  </th>
                  <th className="pb-3 pr-3 whitespace-nowrap">Fase actual</th>
                  <th className="pb-3 text-right pr-2.5 whitespace-nowrap">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {sortedCandidates.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-14 text-center text-neutral-500">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <Users className="w-10 h-10 text-neutral-300 mx-auto" />
                        <p className="font-bold text-base text-neutral-900">No se encontraron aspirantes en el directorio</p>
                        <p className="text-xs text-neutral-500 max-w-sm mx-auto">
                          Actualmente no hay registros que coincidan con los filtros. Puedes importar datos desde Google Forms o registrar un nuevo aspirante.
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  paginatedCandidates.map((cand) => {
                  const rawDetailed = getResolvedDetailed(cand.id) || getCandidateDetails(cand);
                  const { healedSummary, healedDetailed } = autoHealCandidate(cand, rawDetailed);
                  const isSelected = selectedCandidateIdSet.has(cand.id);
                  const cleanSchools = getCleanSchools(healedDetailed.postulaA?.colegiosInteres);
                  const primarySchool = cleanSchools[0] || '';
                  const extraSchoolsCount = Math.max(0, cleanSchools.length - 1);

                  return (
                    <tr
                      key={cand.id}
                      onClick={() => {
                        setCurrentCandidateId(cand.id);
                        setViewMode('profile');
                      }}
                      className={`transition-colors cursor-pointer group ${
                        isSelected ? 'bg-blue-50/70' : 'hover:bg-neutral-50/90'
                      }`}
                    >
                      <td className="py-3.5 pl-2.5 text-center" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleSelectCandidate(cand.id)}
                          className="w-4 h-4 rounded border-neutral-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                        />
                      </td>
                      <td className="py-3.5 pl-1.5 pr-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-xl bg-slate-900 text-amber-300 font-bold flex items-center justify-center text-xs shrink-0">
                            {healedSummary.name[0]}
                            {healedSummary.name.split(' ')[1]?.[0] || ''}
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-sm text-neutral-950 group-hover:text-blue-700 transition-colors truncate max-w-[175px]">
                              {healedSummary.name}
                            </p>
                            <p className="text-xs text-neutral-500 tabular-nums mt-0.5 truncate max-w-[175px]">
                              {healedDetailed.refId} · DNI {healedDetailed.personal.dni || 'Sin DNI'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 pr-3">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p
                            className="font-semibold text-[13px] text-neutral-900 line-clamp-2 whitespace-normal leading-snug max-w-[165px]"
                            title={healedSummary.specialty}
                          >
                            {healedSummary.specialty}
                          </p>
                          {(() => {
                            const rType = getCandidateProfileRole(cand, healedDetailed);
                            const b = rType === 'docente'
                              ? { label: 'Docente', cls: 'bg-blue-50 text-blue-800 border-blue-200' }
                              : rType === 'no_docente'
                              ? { label: 'No Docente / PAS', cls: 'bg-teal-50 text-teal-800 border-teal-200' }
                              : rType === 'ambos'
                              ? { label: 'Ambos', cls: 'bg-indigo-50 text-indigo-800 border-indigo-200' }
                              : { label: 'Por clasificar', cls: 'bg-amber-50 text-amber-900 border-amber-200' };
                            return (
                              <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold border whitespace-nowrap ${b.cls}`}>
                                {b.label}
                              </span>
                            );
                          })()}
                        </div>
                        <p className="text-xs text-neutral-500 truncate max-w-[165px] mt-0.5" title={healedSummary.department}>
                          {healedSummary.department}
                        </p>
                      </td>
                      <td className="py-3.5 pr-3">
                        {primarySchool ? (
                          <div className="min-w-[140px] max-w-[190px]" title={cleanSchools.join(', ')}>
                            <div className="flex items-start gap-1.5 text-[13px] font-medium text-neutral-900 leading-snug">
                              <Building2 className="w-3.5 h-3.5 text-neutral-400 shrink-0 mt-0.5" />
                              <span className="line-clamp-2 whitespace-normal break-words">{primarySchool}</span>
                            </div>
                            {extraSchoolsCount > 0 && (
                              <p className="text-[11px] text-neutral-500 pl-5 mt-0.5 leading-tight">
                                +{extraSchoolsCount} colegio{extraSchoolsCount > 1 ? 's' : ''} más
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-neutral-400 italic">
                            Sin sede seleccionada
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 pr-3 whitespace-nowrap">
                        {healedSummary.appliedDate ? (
                          <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold text-neutral-700 tabular-nums">
                            <Calendar className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                            <span>{healedSummary.appliedDate}</span>
                          </span>
                        ) : (
                          <span className="text-xs text-neutral-400 italic">Sin fecha</span>
                        )}
                      </td>
                      <td className="py-3.5 pr-3 whitespace-nowrap">
                        {(() => {
                          const renewedTag = healedSummary.tags?.find((t) => t.startsWith('Renovado '));
                          const hasBolsaTag = healedSummary.tags?.includes('Bolsa de Reserva');
                          const hasArchivedBolsa = archivedBolsaCandidateIdSet.has(cand.id);
                          const renewedTarget =
                            cand.cursoEscolar ||
                            healedDetailed.cursoEscolar ||
                            (renewedTag ? renewedTag.replace('Renovado ', '') : undefined);
                          const renewedFrom = cand.renovadoDesdeCurso || healedDetailed.renovadoDesdeCurso;
                          const isRenewed = Boolean(
                            renewedFrom || renewedTag || hasBolsaTag || hasArchivedBolsa
                          );
                          const ncSummary = getCandidateNextCourseSummary(healedDetailed, cand);

                          return (
                            <div className="flex flex-col items-start gap-1">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-lg text-xs font-semibold border whitespace-nowrap ${getStatusBadgeClasses(
                                  healedDetailed.estadoGeneral
                                )}`}
                              >
                                {healedDetailed.estadoGeneral}
                              </span>
                              {isRenewed && (
                                <span
                                  className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-teal-50 text-teal-800 border border-teal-200 whitespace-nowrap"
                                  title={
                                    renewedFrom
                                      ? `Incluido en Bolsa para ${renewedTarget || 'curso sucesivo'} (desde ${renewedFrom}) conservando valoraciones previas`
                                      : 'Incluido en Bolsa de Reserva'
                                  }
                                >
                                  {hasBolsaTag || hasArchivedBolsa
                                    ? `Bolsa ${renewedTarget || ''}`
                                    : `Renovado ${renewedTarget || ''}`}
                                </span>
                              )}
                              {ncSummary.hasActiveAlert && ncSummary.alert && (
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border whitespace-nowrap ${
                                    ncSummary.isDueOrToday
                                      ? 'bg-rose-50 text-rose-800 border-rose-200'
                                      : 'bg-amber-50 text-amber-900 border-amber-200'
                                  }`}
                                  title={[
                                    `Alerta Curso ${ncSummary.alert.cursoObjetivo} (${ncSummary.alert.anioObjetivo})`,
                                    ncSummary.alert.fechaAlerta ? `Aviso: ${formatIsoDateEs(ncSummary.alert.fechaAlerta)}` : '',
                                    ncSummary.alert.motivo,
                                    ncSummary.alert.resumen || ncSummary.latestNote?.texto || '',
                                  ]
                                    .filter(Boolean)
                                    .join(' · ')}
                                >
                                  <BellRing className="w-3 h-3 shrink-0" />
                                  <span>
                                    {ncSummary.isDueOrToday ? 'Aviso hoy' : `Alerta ${ncSummary.alert.cursoObjetivo}`}
                                  </span>
                                </span>
                              )}
                              {!ncSummary.hasActiveAlert && ncSummary.notes.length > 0 && (
                                <span
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-indigo-50 text-indigo-800 border border-indigo-200 whitespace-nowrap"
                                  title={ncSummary.latestNote?.texto || 'Con notas para próximo curso'}
                                >
                                  <StickyNote className="w-3 h-3 shrink-0" />
                                  <span>
                                    Nota {ncSummary.notes[0].cursoObjetivo} ({ncSummary.notes.length})
                                  </span>
                                </span>
                              )}
                            </div>
                          );
                        })()}
                      </td>
                      <td className="py-3.5 text-right pr-2.5 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setCandidateIdsToAssign([cand.id]);
                              setIsAssignModalOpen(true);
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                            title="Asignar candidato a una vacante"
                          >
                            <Briefcase className="w-3.5 h-3.5 text-blue-600" />
                            <span>Asignar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openBolsaModal([cand])}
                            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                            title="Incluir en curso sucesivo y en Archivo e Histórico (Bolsa de Reserva)"
                          >
                            <CalendarPlus className="w-3.5 h-3.5" />
                            <span>Bolsa</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openArchiveModal([cand])}
                            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                            title="Archivar candidato y enviar al histórico"
                          >
                            <Archive className="w-3.5 h-3.5" />
                            <span>Archivar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openDeleteModal([cand.id])}
                            className="p-1.5 text-neutral-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            title="Eliminar candidato definitivamente"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setCurrentCandidateId(cand.id);
                              setViewMode('profile');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-2xs"
                          >
                            <span>Ver ficha</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                }))}
              </tbody>
            </table>
          </div>

          {/* Quick notice when current page is selected to allow selecting entire database */}
          {allCurrentPageSelected && filteredCandidates.length > paginatedCandidates.length && (
            <div className="mt-3 py-2 px-4 bg-blue-50 border border-blue-200 rounded-xl text-xs flex items-center justify-between text-blue-900 animate-in fade-in">
              <span>
                Están seleccionados los <strong>{paginatedCandidates.length}</strong> aspirantes de esta página.
              </span>
              {selectedCandidateIds.length < filteredCandidates.length ? (
                <button
                  type="button"
                  onClick={handleSelectAllFiltered}
                  className="font-black underline hover:text-blue-700 cursor-pointer ml-3"
                >
                  Seleccionar los {filteredCandidates.length.toLocaleString()} aspirantes filtrados
                </button>
              ) : (
                <span className="font-bold text-emerald-800">
                  ¡Todos los {filteredCandidates.length.toLocaleString()} aspirantes están seleccionados!
                </span>
              )}
            </div>
          )}

          {/* Enterprise Pagination Controls Bar */}
          {filteredCandidates.length > 0 && (
            <div className="mt-5 pt-4 border-t border-neutral-100 flex flex-wrap items-center justify-between gap-4">
              {/* Left: Range and total information */}
              <div className="flex items-center gap-3 text-xs text-neutral-600 font-medium">
                <span>
                  Mostrando <strong className="text-neutral-900 font-bold">{startIndex + 1}</strong> a{' '}
                  <strong className="text-neutral-900 font-bold">{endIndex}</strong> de{' '}
                  <strong className="text-neutral-900 font-bold font-mono">{filteredCandidates.length.toLocaleString()}</strong> aspirantes
                </span>
              </div>

              {/* Center / Right: Page Size Selector + Pagination Controls */}
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1.5 text-xs text-neutral-600">
                  <span>Filas por página:</span>
                  <select
                    value={pageSize}
                    onChange={(e) => {
                      setPageSize(Number(e.target.value));
                      setCurrentPage(1);
                    }}
                    className="px-2 py-1.5 rounded-lg border border-neutral-300 text-xs font-bold bg-white text-neutral-800 focus:outline-none focus:border-blue-600 cursor-pointer"
                  >
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                    <option value={200}>200</option>
                  </select>
                </div>

                {/* Page Navigation */}
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setCurrentPage(1)}
                    disabled={safeCurrentPage <= 1}
                    className="p-1.5 rounded-lg border border-neutral-300 text-neutral-700 hover:bg-neutral-100 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                    title="Primera página"
                  >
                    <ChevronsLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={safeCurrentPage <= 1}
                    className="p-1.5 rounded-lg border border-neutral-300 text-neutral-700 hover:bg-neutral-100 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                    title="Página anterior"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  <span className="px-3 py-1 text-xs font-bold font-mono text-neutral-800 bg-neutral-100 rounded-lg border border-neutral-200">
                    Página {safeCurrentPage} de {totalPages}
                  </span>

                  <button
                    type="button"
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={safeCurrentPage >= totalPages}
                    className="p-1.5 rounded-lg border border-neutral-300 text-neutral-700 hover:bg-neutral-100 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                    title="Página siguiente"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setCurrentPage(totalPages)}
                    disabled={safeCurrentPage >= totalPages}
                    className="p-1.5 rounded-lg border border-neutral-300 text-neutral-700 hover:bg-neutral-100 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                    title="Última página"
                  >
                    <ChevronsRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : candidatesList.length === 0 ? (
        <div className="bg-white rounded-3xl border border-neutral-200/90 shadow-sm p-10 sm:p-14 text-center max-w-2xl mx-auto space-y-5 my-6">
          <div className="w-16 h-16 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto shadow-inner">
            <Users className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h3 className="text-xl sm:text-2xl font-black text-neutral-900 tracking-tight">
              Base de Datos Preparada y Limpia
            </h3>
            <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed max-w-lg mx-auto">
              Actualmente no hay candidatos registrados en la plataforma. Puedes importar respuestas directamente desde el formulario de Google vinculado o registrar nuevos docentes manualmente.
            </p>
          </div>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setViewMode('forms-inbox')}
              className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs sm:text-sm shadow-md shadow-purple-600/20 cursor-pointer transition-all"
            >
              <Cloud className="w-4 h-4 text-amber-300" />
              <span>Bandeja Forms & Drive</span>
            </button>
            <button
              type="button"
              onClick={() => setIsNewCandidateModalOpen(true)}
              className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm shadow-md shadow-blue-600/20 cursor-pointer transition-all"
            >
              <UserPlus className="w-4 h-4" />
              <span>Nuevo Candidato Manual</span>
            </button>
          </div>
        </div>
      ) : (
        /* VISTA DE EXPEDIENTE DEL ASPIRANTE (5 MÓDULOS CLAROS) */
        <div className="space-y-5">
          {isLoadingCurrentCandidateProfile && (
            <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-blue-50 border border-blue-200 text-xs sm:text-sm font-semibold text-blue-900">
              <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
              <span>Cargando expediente detallado de {activeCand?.name || 'candidato'} desde Supabase...</span>
            </div>
          )}
          {/* 1. CABECERA EJECUTIVA */}
          <CandidateProfileHeader
            detailedData={currentDetailed}
            theme={theme}
            allCandidates={candidatesList}
            appliedDate={activeCand ? autoHealCandidate(activeCand, rawDetailed).healedSummary.appliedDate : ''}
            onSelectCandidateById={(id) => setCurrentCandidateId(id)}
            onBackToList={() => setViewMode('directory')}
            onUpdateStatus={handleUpdateGeneralStatus}
            onSaveData={handleSaveData}
            onOpenPrintModal={openPrintForSection}
            onArchiveCandidate={() => activeCand && openArchiveModal([activeCand])}
            cribaReturnContext={cribaReturnContext}
            onReturnToCriba={onReturnToCriba}
            onAssignToVacancy={() => {
              setCandidateIdsToAssign([currentDetailed.id]);
              setIsAssignModalOpen(true);
            }}
            onScheduleCalendarEvent={() => {
              setCandidateEventEditing(null);
              setIsCandidateEventModalOpen(true);
            }}
            candidateEventsCount={
              calendarEvents.filter(
                (ev) => ev.linkedType === 'candidato' && ev.linkedId === currentDetailed.id
              ).length
            }
            onOpenNextCourseTab={() => setActiveTab(6)}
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
                'Alerta de próximo curso marcada como atendida.'
              );
            }}
          />

          {/* 2. BARRA LIMPIA CON COLORES DE LOS 6 MÓDULOS DEL EXPEDIENTE */}
          <div className="bg-white rounded-2xl border border-neutral-200/90 shadow-2xs p-3 sm:p-4 space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
              {tabsConfig.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-left transition-all cursor-pointer border ${
                      isActive ? tab.activeBtn : tab.idleBtn
                    }`}
                  >
                    <span className={isActive ? 'text-white' : tab.idleIcon}>
                      {tab.icon}
                    </span>
                    <div className="min-w-0">
                      <span className="text-xs sm:text-sm font-semibold block truncate">
                        {tab.label}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-neutral-100 px-1 text-xs text-neutral-500">
              <span>
                {tabsConfig.find((t) => t.id === activeTab)?.sub}
              </span>
              <button
                type="button"
                onClick={() => {
                  const sectionMap: Record<number, 'all' | 'personal' | 'titulacion' | 'postulaA' | 'administracion' | 'valoracion'> = {
                    1: 'personal',
                    2: 'titulacion',
                    3: 'postulaA',
                    4: 'administracion',
                    5: 'valoracion',
                    6: 'all'
                  };
                  openPrintForSection(sectionMap[activeTab] || 'all');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-xs font-semibold text-amber-900 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                <Printer className="w-3.5 h-3.5 text-amber-700" />
                <span>{activeTab === 6 ? 'Imprimir ficha completa' : 'Imprimir o PDF de esta sección'}</span>
              </button>
            </div>
          </div>

          {/* 3. CONTENIDO DEL MÓDULO ACTIVO (SIN TARJETAS ANIDADAS) */}
          <div className="transition-all duration-200">
            {activeTab === 1 && (
              <TabPersonal
                personal={currentDetailed.personal}
                appliedDate={activeCand ? autoHealCandidate(activeCand, rawDetailed).healedSummary.appliedDate : ''}
                onChange={handleUpdatePersonal}
              />
            )}

            {activeTab === 2 && (
              <TabTitulacion
                titulacion={currentDetailed.titulacion}
                onChange={handleUpdateTitulacion}
                candidateDetailed={currentDetailed}
                candidateSummary={activeCand}
                onSave={handleSaveData}
              />
            )}

            {activeTab === 3 && (
              <TabPostulaA
                postulaA={currentDetailed.postulaA}
                onChange={handleUpdatePostulaA}
              />
            )}

            {activeTab === 4 && (
              <TabAdministracion
                administracion={currentDetailed.administracion}
                candidateApellidos={currentDetailed.personal.apellidos}
                candidateName={`${currentDetailed.personal.nombre} ${currentDetailed.personal.apellidos}`.trim() || activeCand?.name}
                driveFolderUrl={currentDetailed.driveFolderUrl}
                onDriveFolderLinked={(folderUrl) => {
                  setDetailedStore((prev) => {
                    const base = prev[currentCandidateId] || currentDetailed;
                    return {
                      ...prev,
                      [currentCandidateId]: {
                        ...base,
                        driveFolderUrl: folderUrl,
                      },
                    };
                  });
                }}
                onChange={handleUpdateAdministracion}
              />
            )}

            {activeTab === 5 && (
              <TabValoracion
                valoracion={currentDetailed.valoracion}
                onChange={handleUpdateValoracion}
                theme={theme}
                candidate={currentDetailed}
                onOpenPrintModal={openPrintForSection}
              />
            )}

            {activeTab === 6 && activeCand && (
              <TabIncluirBolsa
                candidate={activeCand}
                detailed={currentDetailed}
                academicYear={academicYear}
                archivedBolsaRecord={archivedCandidates?.find(
                  (r) => r.candidateId === activeCand.id && r.motivoArchivo === 'bolsa_reserva'
                )}
                onIncludeInBolsa={(payload) => executeIncludeBolsaForItems([activeCand], payload)}
                onUpdateNextCourseData={handleUpdateNextCourseData}
              />
            )}
          </div>

          {/* Barra inferior única de guardado */}
          <div className="bg-white rounded-2xl border border-neutral-200/90 shadow-2xs px-5 py-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h4 className="font-semibold text-sm text-neutral-900">
                Guardar cambios del expediente
              </h4>
              <p className="text-xs text-neutral-500">
                Actualiza la ficha de {currentDetailed.personal.nombre} {currentDetailed.personal.apellidos} en la base de datos.
              </p>
            </div>
            <button
              type="button"
              onClick={handleSaveData}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold transition-colors shadow-2xs cursor-pointer whitespace-nowrap shrink-0"
            >
              <Save className="w-4 h-4 shrink-0" />
              <span>Guardar cambios</span>
            </button>
          </div>
        </div>
      )}

      {/* Candidate Print Modal configured for 5 options */}
      {isPrintModalOpen && (
        <CandidatePrintModal
          isOpen={isPrintModalOpen}
          onClose={() => setIsPrintModalOpen(false)}
          candidate={currentDetailed}
          theme={theme}
          initialSection={printInitialSection}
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
          filterDescription={`Zona: ${ZONE_FILTER_OPTIONS.find((z) => z.value === selectedZone)?.label || 'Todas las zonas'} · Departamento: ${selectedDepartment === 'todos' ? 'Todos los Departamentos' : selectedDepartment} · Fase: ${selectedStage === 'todas' ? 'Todas las Fases' : selectedStage}${hasDateRangeFilter ? ` · Fecha${dateFrom ? ` desde ${formatInputDateEs(dateFrom)}` : ''}${dateTo ? ` hasta ${formatInputDateEs(dateTo)}` : ''}` : ''}${searchQuery ? ` · Búsqueda: "${searchQuery}"` : ''}`}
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

      {/* Modal de Confirmación de Eliminación (Individual o en Lote) */}
      {isDeleteModalOpen && (
        <div className="fixed inset-0 z-50 bg-neutral-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border-2 border-neutral-200 space-y-5 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-800 flex items-center justify-center shrink-0">
                <Trash2 className="w-6 h-6 text-rose-600" />
              </div>
              <div>
                <h3 className="text-xl font-black text-neutral-950">
                  ¿Eliminar {candidatesToDelete.length} candidato{candidatesToDelete.length > 1 ? 's' : ''}?
                </h3>
                <p className="text-xs text-neutral-500 font-medium mt-0.5">
                  Esta acción dará de baja los expedientes seleccionados de la base de datos de Claustro.
                </p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 max-h-52 overflow-y-auto space-y-2">
              <span className="text-[10px] font-black uppercase text-neutral-400 block font-mono">
                Aspirantes que se eliminarán:
              </span>
              {candidatesToDelete.map((id) => {
                const c = candidatesList.find((item) => item.id === id);
                return (
                  <div key={id} className="flex items-center justify-between text-xs py-1.5 border-b border-neutral-200/60 last:border-none">
                    <span className="font-bold text-neutral-900">{c?.name || id}</span>
                    <span className="text-[10px] text-neutral-500">{c?.specialty}</span>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-neutral-100">
              <button
                type="button"
                onClick={() => {
                  setIsDeleteModalOpen(false);
                  setCandidatesToDelete([]);
                }}
                className="px-5 py-2.5 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-800 font-bold text-xs cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-6 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs flex items-center gap-2 shadow-xs cursor-pointer active:scale-98"
              >
                <Trash2 className="w-4 h-4" />
                <span>Sí, Eliminar Definitivamente ({candidatesToDelete.length})</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal para Archivar Candidato(s) y Enviar al Histórico */}
      {isArchiveModalOpen && (
        <div className="fixed inset-0 z-50 bg-neutral-950/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border border-neutral-200 space-y-5 animate-in fade-in zoom-in-95 duration-200 my-8">
            <div className="flex items-start justify-between gap-4 border-b border-neutral-100 pb-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-amber-100 border border-amber-200 text-amber-800 flex items-center justify-center shrink-0">
                  <Archive className="w-6 h-6 text-amber-700" />
                </div>
                <div>
                  <h3 className="text-lg sm:text-xl font-bold text-neutral-950">
                    {candidatesToArchive.length === 1
                      ? `Archivar a ${candidatesToArchive[0].name}`
                      : `Archivar ${candidatesToArchive.length} candidatos`}
                  </h3>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    Desaparecerán del directorio activo de Candidatos y pasarán a Archivo e Histórico según el motivo seleccionado.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsArchiveModalOpen(false);
                  setCandidatesToArchive([]);
                }}
                className="p-2 rounded-xl text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 transition-colors cursor-pointer"
                aria-label="Cerrar modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmArchive} className="space-y-5">
              {/* Resumen de candidatos si hay varios o detalle del único candidato */}
              <div className="p-3.5 rounded-2xl bg-neutral-50 border border-neutral-200 max-h-36 overflow-y-auto space-y-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 block">
                  {candidatesToArchive.length === 1 ? 'Expediente a archivar:' : `Expedientes seleccionados (${candidatesToArchive.length.toLocaleString('es-ES')}):`}
                </span>
                {candidatesToArchive.slice(0, 50).map((cand) => (
                  <div key={cand.id} className="flex items-center justify-between gap-2 text-xs py-1 border-b border-neutral-200/60 last:border-none">
                    <span className="font-semibold text-neutral-900 truncate">{cand.name}</span>
                    <span className="text-neutral-500 truncate">{cand.specialty} · {cand.department}</span>
                  </div>
                ))}
                {candidatesToArchive.length > 50 && (
                  <p className="text-[11px] font-semibold text-amber-800 pt-1">
                    ...y {(candidatesToArchive.length - 50).toLocaleString('es-ES')} aspirantes más.
                  </p>
                )}
              </div>

              {/* Motivo de archivo */}
              <div className="space-y-2.5">
                <label className="text-xs font-bold uppercase tracking-wider text-neutral-700 block">
                  Motivo de archivo
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(Object.entries(MOTIVOS_CANDIDATOS_CONFIG) as [
                    MotivoArchivoCandidato,
                    typeof MOTIVOS_CANDIDATOS_CONFIG[MotivoArchivoCandidato]
                  ][]).map(([key, cfg]) => {
                    const isSelectedMotivo = archiveMotivo === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setArchiveMotivo(key)}
                        className={`text-left p-3 rounded-xl border transition-all cursor-pointer ${
                          isSelectedMotivo
                            ? 'bg-amber-50 border-amber-500 ring-2 ring-amber-500/20'
                            : 'bg-white border-neutral-200 hover:border-amber-300 hover:bg-amber-50/30'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className={`text-xs font-bold ${isSelectedMotivo ? 'text-amber-950' : 'text-neutral-900'}`}>
                            {cfg.label}
                          </span>
                          <span className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center shrink-0 ${
                            isSelectedMotivo ? 'border-amber-600 bg-amber-600' : 'border-neutral-300 bg-white'
                          }`}>
                            {isSelectedMotivo && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                          </span>
                        </div>
                        <p className="text-[11px] text-neutral-500 mt-1 leading-snug">
                          {cfg.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Curso escolar y Año natural */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-neutral-700 block mb-1.5">
                    Curso escolar
                  </label>
                  <select
                    value={archiveCurso}
                    onChange={(e) => setArchiveCurso(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 bg-neutral-50 focus:bg-white focus:outline-none focus:border-amber-500 text-sm font-medium text-neutral-900 cursor-pointer"
                  >
                    {CURSOS_ESCOLARES.map((curso) => (
                      <option key={curso} value={curso}>
                        Curso {curso}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-neutral-700 block mb-1.5">
                    Año natural
                  </label>
                  <select
                    value={archiveAnio}
                    onChange={(e) => setArchiveAnio(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 bg-neutral-50 focus:bg-white focus:outline-none focus:border-amber-500 text-sm font-medium text-neutral-900 cursor-pointer"
                  >
                    {ANIOS_NATURALES.map((anio) => (
                      <option key={anio} value={anio}>
                        {anio}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Opción de no-pérdida cuando se selecciona Bolsa de Reserva */}
              {archiveMotivo === 'bolsa_reserva' && (
                <div className="p-4 rounded-2xl bg-teal-50/80 border border-teal-200 space-y-3">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={archiveKeepActiveIfBolsa}
                      onChange={(e) => setArchiveKeepActiveIfBolsa(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded border-teal-300 text-teal-600 focus:ring-teal-500 cursor-pointer"
                    />
                    <span className="text-xs text-teal-950 leading-relaxed">
                      <strong>Incluir en el curso sucesivo + Bolsa de Reserva:</strong>{' '}
                      retira el expediente del listado del curso actual ({archiveCurso}), lo asigna al{' '}
                      <strong>Curso {archiveTargetCourseIfBolsa}</strong> y lo custodia también en{' '}
                      <strong>Archivo e Histórico → Bolsa de Reserva</strong>.
                    </span>
                  </label>
                  {archiveKeepActiveIfBolsa && (
                    <div className="pl-6">
                      <label className="block text-[11px] font-semibold text-teal-900 mb-1">
                        Curso sucesivo destino
                      </label>
                      <select
                        value={archiveTargetCourseIfBolsa}
                        onChange={(e) => setArchiveTargetCourseIfBolsa(e.target.value)}
                        className="px-3 py-1.5 rounded-lg border border-teal-300 bg-white text-xs font-semibold text-teal-950 focus:outline-none focus:border-teal-600 cursor-pointer"
                      >
                        {CURSOS_ESCOLARES.map((curso) => (
                          <option key={curso} value={curso}>
                            Curso {curso}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              )}

              {/* Observaciones */}
              <div>
                <label className="text-xs font-semibold text-neutral-700 block mb-1.5">
                  Observaciones (opcional)
                </label>
                <textarea
                  rows={2}
                  value={archiveObservaciones}
                  onChange={(e) => setArchiveObservaciones(e.target.value)}
                  placeholder="Añade una nota sobre la entrevista, motivos de cierre o disponibilidad futura..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 bg-neutral-50 focus:bg-white focus:outline-none focus:border-amber-500 text-sm text-neutral-900 resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-neutral-100">
                <button
                  type="button"
                  onClick={() => {
                    setIsArchiveModalOpen(false);
                    setCandidatesToArchive([]);
                  }}
                  className="px-5 py-2.5 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-800 font-semibold text-xs sm:text-sm cursor-pointer transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isArchiving}
                  className={`px-6 py-2.5 rounded-xl disabled:opacity-60 text-white font-semibold text-xs sm:text-sm flex items-center gap-2 shadow-xs cursor-pointer transition-colors ${
                    archiveMotivo === 'bolsa_reserva' && archiveKeepActiveIfBolsa
                      ? 'bg-teal-600 hover:bg-teal-700'
                      : 'bg-amber-600 hover:bg-amber-700'
                  }`}
                >
                  {archiveMotivo === 'bolsa_reserva' && archiveKeepActiveIfBolsa ? (
                    <CalendarPlus className="w-4 h-4" />
                  ) : (
                    <Archive className="w-4 h-4" />
                  )}
                  <span>
                    {isArchiving
                      ? 'Procesando...'
                      : archiveMotivo === 'bolsa_reserva' && archiveKeepActiveIfBolsa
                      ? `Incluir en Curso ${archiveTargetCourseIfBolsa} y Bolsa (${candidatesToArchive.length})`
                      : `Confirmar y Archivar (${candidatesToArchive.length})`}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Rápido: 6. Incluir en Bolsa (Curso Sucesivo y Archivo e Histórico) */}
      {isBolsaModalOpen && (
        <div className="fixed inset-0 z-50 bg-neutral-950/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border border-neutral-200 space-y-5 animate-in fade-in zoom-in-95 duration-200 my-8">
            <div className="flex items-start justify-between gap-4 border-b border-neutral-100 pb-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-teal-100 border border-teal-200 text-teal-800 flex items-center justify-center shrink-0">
                  <CalendarPlus className="w-6 h-6 text-teal-700" />
                </div>
                <div>
                  <h3 className="text-lg sm:text-xl font-bold text-neutral-950">
                    {candidatesForBolsa.length === 1
                      ? `Incluir a ${candidatesForBolsa[0].name} en Bolsa`
                      : `Incluir ${candidatesForBolsa.length} candidatos en Bolsa`}
                  </h3>
                  <p className="text-xs sm:text-sm text-neutral-500 mt-0.5">
                    Incorpora al curso sucesivo y registra en Archivo e Histórico → Bolsa de Reserva sin perder datos
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsBolsaModalOpen(false);
                  setCandidatesForBolsa([]);
                }}
                className="p-2 text-neutral-400 hover:text-neutral-700 rounded-xl hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmBolsaModal} className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-neutral-50 border border-neutral-200 max-h-32 overflow-y-auto space-y-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 block">
                  {candidatesForBolsa.length === 1
                    ? 'Expediente seleccionado:'
                    : `${candidatesForBolsa.length.toLocaleString('es-ES')} expedientes seleccionados:`}
                </span>
                {candidatesForBolsa.slice(0, 40).map((cand) => (
                  <div
                    key={cand.id}
                    className="flex items-center justify-between gap-2 text-xs py-1 border-b border-neutral-200/60 last:border-none"
                  >
                    <span className="font-semibold text-neutral-900 truncate">{cand.name}</span>
                    <span className="text-neutral-500 truncate">{cand.specialty}</span>
                  </div>
                ))}
                {candidatesForBolsa.length > 40 && (
                  <p className="text-[11px] font-semibold text-teal-800 pt-1">
                    ...y {(candidatesForBolsa.length - 40).toLocaleString('es-ES')} candidatos más.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-semibold text-neutral-700 block mb-1">
                    Curso actual (origen)
                  </label>
                  <select
                    value={bolsaSourceCourse}
                    onChange={(e) => {
                      const nextSrc = e.target.value;
                      setBolsaSourceCourse(nextSrc);
                      setBolsaTargetCourse(getDefaultNextCourseLabel(nextSrc));
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-200 bg-neutral-50 focus:bg-white focus:outline-none focus:border-teal-600 text-sm font-medium text-neutral-900 cursor-pointer"
                  >
                    {CURSOS_ESCOLARES.map((c) => (
                      <option key={c} value={c}>
                        Curso {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-neutral-700 block mb-1">
                    Curso sucesivo destino
                  </label>
                  <select
                    value={bolsaTargetCourse}
                    onChange={(e) => setBolsaTargetCourse(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-teal-300 bg-teal-50/50 focus:bg-white focus:outline-none focus:border-teal-600 text-sm font-semibold text-teal-950 cursor-pointer"
                  >
                    {CURSOS_ESCOLARES.map((c) => (
                      <option key={c} value={c}>
                        Curso {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-neutral-700 block mb-1">
                    Año natural
                  </label>
                  <select
                    value={bolsaAnio}
                    onChange={(e) => setBolsaAnio(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-200 bg-neutral-50 focus:bg-white focus:outline-none focus:border-teal-600 text-sm font-medium text-neutral-900 cursor-pointer"
                  >
                    {ANIOS_NATURALES.map((anio) => (
                      <option key={anio} value={anio}>
                        {anio}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setBolsaKeepActive(true)}
                  className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                    bolsaKeepActive
                      ? 'bg-teal-50 border-teal-500 ring-2 ring-teal-500/20'
                      : 'bg-white border-neutral-200 hover:border-teal-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-teal-950">
                      Pasar a Curso {bolsaTargetCourse} + Bolsa de Reserva
                    </span>
                    <CheckCircle2
                      className={`w-4 h-4 shrink-0 ${bolsaKeepActive ? 'text-teal-600' : 'text-neutral-300'}`}
                    />
                  </div>
                  <p className="text-[11px] text-neutral-600 mt-1 leading-snug">
                    Desaparece del listado del curso {bolsaSourceCourse}, queda asignado al Curso {bolsaTargetCourse} y guardado en Archivo e Histórico → Bolsa de Reserva.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setBolsaKeepActive(false)}
                  className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                    !bolsaKeepActive
                      ? 'bg-amber-50 border-amber-500 ring-2 ring-amber-500/20'
                      : 'bg-white border-neutral-200 hover:border-amber-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-neutral-900">
                      Mover solo a Bolsa de Reserva (Archivo)
                    </span>
                    <CheckCircle2
                      className={`w-4 h-4 shrink-0 ${!bolsaKeepActive ? 'text-amber-600' : 'text-neutral-300'}`}
                    />
                  </div>
                  <p className="text-[11px] text-neutral-600 mt-1 leading-snug">
                    Desaparece del listado del curso {bolsaSourceCourse} y queda custodiado íntegro en Archivo e Histórico → Bolsa de Reserva hasta su activación.
                  </p>
                </button>
              </div>

              <div>
                <label className="text-xs font-semibold text-neutral-700 block mb-1">
                  Observaciones / nota de disponibilidad para próximo curso (opcional)
                </label>
                <textarea
                  rows={2}
                  value={bolsaObservaciones}
                  onChange={(e) => setBolsaObservaciones(e.target.value)}
                  placeholder={`Ej. Confirmado interés para el curso ${bolsaTargetCourse}...`}
                  className="w-full px-3.5 py-2 rounded-xl border border-neutral-200 bg-neutral-50 focus:bg-white focus:outline-none focus:border-teal-600 text-sm text-neutral-900 resize-none"
                />
              </div>

              <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                <label className="inline-flex items-center gap-2 text-amber-950 font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={bolsaActivateAlert}
                    onChange={(e) => setBolsaActivateAlert(e.target.checked)}
                    className="w-4 h-4 rounded border-amber-300 text-amber-600 focus:ring-amber-500 cursor-pointer"
                  />
                  <span>Activar alerta de seguimiento para Curso {bolsaTargetCourse}</span>
                </label>
                {bolsaActivateAlert && (
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold text-amber-900">Fecha aviso:</span>
                    <input
                      type="date"
                      value={bolsaAlertDate}
                      onChange={(e) => setBolsaAlertDate(e.target.value)}
                      className="px-2.5 py-1 rounded-lg border border-amber-300 bg-white text-xs font-medium text-neutral-900"
                    />
                  </div>
                )}
              </div>

              <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 flex items-center gap-2.5 text-xs text-emerald-950">
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>
                  Se mantienen íntegras las valoraciones del tribunal, entrevistas y documentación previa.
                </span>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-neutral-100">
                <button
                  type="button"
                  onClick={() => {
                    setIsBolsaModalOpen(false);
                    setCandidatesForBolsa([]);
                  }}
                  className="px-5 py-2.5 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-800 font-semibold text-xs sm:text-sm cursor-pointer transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSavingBolsa}
                  className="px-6 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white font-semibold text-xs sm:text-sm flex items-center gap-2 shadow-xs cursor-pointer transition-colors"
                >
                  <CalendarPlus className="w-4 h-4" />
                  <span>
                    {isSavingBolsa
                      ? 'Guardando...'
                      : `Confirmar Inclusión (${candidatesForBolsa.length})`}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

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
            showFeedback(`¡Importación completada! Se han registrado ${count.toLocaleString()} aspirantes docentes en Supabase.`);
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
          candidateNames={candidateIdsToAssign.map((id) => {
            const c = candidatesList.find((item) => item.id === id);
            const det = getResolvedDetailed(id);
            return det ? `${det.personal.nombre} ${det.personal.apellidos}` : c?.name || id;
          })}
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

      {/* Floating Action / Toast Feedback */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-neutral-900 text-white text-sm font-bold px-5 py-3.5 rounded-2xl shadow-2xl border border-neutral-700 animate-in fade-in slide-in-from-bottom-2 duration-200 flex items-center gap-3">
          <Sparkles className="w-5 h-5 text-amber-400" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
};
