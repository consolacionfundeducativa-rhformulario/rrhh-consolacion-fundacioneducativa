import React, { useState } from 'react';
import {
  Archive,
  ArrowUpRight,
  Calendar,
  CalendarPlus,
  FileText,
  Mail,
  Pencil,
  Plus,
  Trash2,
  UserCheck,
  UserSearch,
  Users,
} from 'lucide-react';
import { SEGUIMIENTO_LABEL } from '../candidates/TabContratacion';
import { VacancyItem, VacancyStatus, VacancyEtapa, ThemeConfig, Candidate, CandidateDetailed, CribaReturnContext, CalendarEvent } from '../../types';
import { dedupeCandidatesById, sortCandidatesByRegistrationDateDesc } from '../../utils/candidateDateSort';
import { SchoolRecord } from '../../data/settingsMock';
import { getSchoolsSettings, resolveSchoolRecord } from '../../utils/fundacionStorage';
import { saveVacancy, deleteVacancy, saveEvent as saveCalendarEventRemote, deleteEvent as deleteCalendarEventRemote } from '../../services/supabaseData';
import {
  buildVacancyRegistrationNumber,
  formatVacancyCourseCode,
  getAcademicCourseLabelFromCode,
} from '../../utils/vacancyCode';
import { resolvePerfilMatchesFromTexts } from '../../data/reportsMock';
import { matchesMultilingualQuery } from '../../utils/multilingualMatch';
import { getVacancyEtapas, isNonTeachingVacancy } from '../../utils/vacancyMatching';
import {
  isVacancyActive,
  vacancyPhase,
  VACANCY_PHASE_BY_STATUS,
  VACANCY_PHASE_TONE,
  type VacancyPhase,
} from '../../utils/vacancyStatus';
import {
  ETAPA_SHORT_LABEL,
  vacancyDeadline,
  vacancyDetailLine,
  vacancyPlace,
  vacancyProfileSummary,
  vacancyRequirements,
  vacancySchoolFullName,
  vacancyTitle,
} from '../../utils/vacancyDisplay';
import { schoolShortName } from '../../utils/schoolDisplay';
import { joinEs } from '../../utils/displayText';
import { formatCount, formatShortIsoEs, getMadridTodayIso } from '../panel/panelDates';
import { useVacancyMatchCounts } from '../panel/useVacancyMatchCounts';
import { Button, PageHeader, StatCard } from '../ui';
import { ActionMenu } from '../ui/ActionMenu';
import { RejectionEmailsDialog } from './RejectionEmailsDialog';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Dialog } from '../ui/Dialog';
import { SearchField, Select } from '../ui/Field';
import { StatusLabel } from '../ui/StatusLabel';
import {
  authenticateGoogleDrive,
  indexCandidateDriveCvPdfs,
} from '../../services/googleDrive';
import { getWorkspaceAccessToken } from '../../services/workspaceTokenStore';

interface VacanciesViewProps {
  theme: ThemeConfig;
  /** Códigos de las vacantes archivadas: su número no se vuelve a usar. */
  archivedVacancyCodes?: string[];
  mode?: 'docente' | 'no_docente';
  onBackToPanel: () => void;
  onNavigateToCandidatesWithFilter?: (vacancyTitle: string) => void;
  onOpenCandidateProfile?: (candidateId: string, cribaContext?: CribaReturnContext) => void;
  resumeCribaContext?: CribaReturnContext | null;
  onConsumeResumeCriba?: () => void;
  candidates?: Candidate[];
  candidateDetailedMap?: Record<string, CandidateDetailed>;
  onCandidateDetailedUpdated?: (candidate: Candidate, updatedDetailed: CandidateDetailed) => Promise<void> | void;
  onEnsureAllCandidateDetails?: () => Promise<Record<string, CandidateDetailed>>;
  isLoadingAllDetails?: boolean;
  vacancies?: VacancyItem[];
  onUpdateVacancies?: (vacancies: VacancyItem[]) => void;
  onArchiveVacancy?: (vac: VacancyItem) => Promise<void> | void;
  academicYear?: string;
  calendarEvents?: CalendarEvent[];
  onSaveCalendarEvent?: (event: CalendarEvent) => Promise<void>;
  /** Abre el formulario de vacante nueva al entrar (botón "Nueva vacante" del panel). */
  requestCreate?: boolean;
  onCreateRequestHandled?: () => void;
}

/*
 * El formulario (más de 3.000 líneas), la criba, la ficha y la cita solo se descargan al
 * abrirlos; los dos primeros se precargan en cuanto la lista está pintada y el navegador
 * queda libre, así que abrirlos sigue siendo inmediato.
 */
const loadVacancyFormModal = () => import('./VacancyFormModal');
const loadVacancyCandidateMatchModal = () => import('./VacancyCandidateMatchModal');
const VacancyFormModal = React.lazy(() =>
  loadVacancyFormModal().then((module) => ({ default: module.VacancyFormModal }))
);
const VacancyCandidateMatchModal = React.lazy(() =>
  loadVacancyCandidateMatchModal().then((module) => ({ default: module.VacancyCandidateMatchModal }))
);
const VacancyFichaPrintModal = React.lazy(() =>
  import('./VacancyFichaPrintModal').then((module) => ({ default: module.VacancyFichaPrintModal }))
);
const EventDetailModal = React.lazy(() =>
  import('../calendar/EventDetailModal').then((module) => ({ default: module.EventDetailModal }))
);

/** Lo que se ve si una ventana tarda en llegar (conexión lenta y sin precarga). */
function ModalLoadingFallback() {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/40 animate-fade-in"
      role="status"
      aria-live="polite"
    >
      <span className="rounded-xl bg-white px-4 py-3 text-sm font-medium text-neutral-600 shadow-lg">Abriendo…</span>
    </div>
  );
}

const EMPTY_CANDIDATES: Candidate[] = [];
const EMPTY_DETAILED: Record<string, CandidateDetailed> = {};
const STATUS_OPTIONS = Object.keys(VACANCY_PHASE_BY_STATUS) as VacancyStatus[];
const ETAPA_FILTER_OPTIONS: VacancyEtapa[] = ['AULA_03', 'INF', 'PRIM', 'SEC', 'BACH', 'CFGM', 'FP'];
const NO_DEADLINE = '9999-12-31';
/** Primero las que siguen buscando a alguien; luego las cubiertas y las descartadas. */
const PHASE_ORDER: Record<VacancyPhase, number> = { abierta: 0, seleccion: 0, cubierta: 1, descartada: 2 };

/** Filtro de estado: una fase, el plazo vencido o un estado exacto ("estado:Finalista"). */
type StatusFilter = 'all' | 'activas' | 'vencido' | 'seguimiento' | VacancyPhase | `estado:${string}`;

/** Cubierta y con la persona contratada en periodo de prueba: no se archiva sola. */
const isInFollowUp = (v: VacancyItem) => v.estadoProceso === 'Seguimiento' || v.estadoProceso === 'Incorporación';

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toLocaleUpperCase('es') || '')
    .join('');
}

export const VacanciesView: React.FC<VacanciesViewProps> = ({
  theme,
  archivedVacancyCodes,
  mode = 'docente',
  onNavigateToCandidatesWithFilter,
  onOpenCandidateProfile,
  resumeCribaContext,
  onConsumeResumeCriba,
  candidates,
  candidateDetailedMap,
  onCandidateDetailedUpdated,
  onEnsureAllCandidateDetails,
  isLoadingAllDetails = false,
  vacancies: propVacancies,
  onUpdateVacancies,
  onArchiveVacancy,
  academicYear,
  calendarEvents = [],
  onSaveCalendarEvent,
  requestCreate = false,
  onCreateRequestHandled,
}) => {
  const candidatePool = React.useMemo(
    () => dedupeCandidatesById(candidates || []),
    [candidates]
  );
  const isNoDocenteMode = mode === 'no_docente';

  // Live schools from Ajustes -> Ficha del centro
  const [schools, setSchools] = useState<SchoolRecord[]>(() =>
    [...getSchoolsSettings()].sort((a, b) => (a.codigo || '').localeCompare(b.codigo || '', undefined, { numeric: true }))
  );

  React.useEffect(() => {
    const syncSchools = () => {
      setSchools(
        [...getSchoolsSettings()].sort((a, b) =>
          (a.codigo || '').localeCompare(b.codigo || '', undefined, { numeric: true })
        )
      );
    };
    window.addEventListener('schools_settings_changed', syncSchools);
    return () => window.removeEventListener('schools_settings_changed', syncSchools);
  }, []);

  // Full Vacancies Store State (keeps both Docente and No Docente intact when mutating)
  const [allVacancies, setAllVacancies] = useState<VacancyItem[]>(propVacancies || []);

  React.useEffect(() => {
    if (propVacancies !== undefined) {
      setAllVacancies(propVacancies);
    }
  }, [propVacancies]);

  const vacancies = React.useMemo(
    () =>
      allVacancies.filter((v) =>
        isNoDocenteMode ? isNonTeachingVacancy(v) : !isNonTeachingVacancy(v)
      ),
    [allVacancies, isNoDocenteMode]
  );

  const applyAllVacanciesUpdate = (updater: (full: VacancyItem[]) => VacancyItem[]) => {
    const nextFull = updater(allVacancies);
    setAllVacancies(nextFull);
    if (onUpdateVacancies) {
      onUpdateVacancies(nextFull);
    }
    return nextFull;
  };

  // Filtros
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [colegioFilter, setColegioFilter] = useState<string>('all');
  const [etapaFilter, setEtapaFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');

  // Al pasar de docentes a no docentes, la etapa deja de tener sentido.
  React.useEffect(() => {
    setEtapaFilter('all');
  }, [mode]);

  // Ventanas
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingVacancy, setEditingVacancy] = useState<VacancyItem | null>(null);
  const [selectedVacancyForLinkedCandidates, setSelectedVacancyForLinkedCandidates] = useState<VacancyItem | null>(null);
  const [selectedVacancyForRejections, setSelectedVacancyForRejections] = useState<VacancyItem | null>(null);
  const [selectedVacancyForMatching, setSelectedVacancyForMatching] = useState<VacancyItem | null>(null);
  const [selectedVacancyForFicha, setSelectedVacancyForFicha] = useState<VacancyItem | null>(null);
  const [vacancyPendingDelete, setVacancyPendingDelete] = useState<VacancyItem | null>(null);
  const [isDeletingVacancy, setIsDeletingVacancy] = useState(false);
  const [restoredMatchCribaState, setRestoredMatchCribaState] = useState<CribaReturnContext | null>(null);
  const [restoredFormCribaState, setRestoredFormCribaState] = useState<CribaReturnContext | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = React.useRef<number | null>(null);
  const [candidateEventDraft, setCandidateEventDraft] = useState<{
    editing: CalendarEvent | null;
    preset: Partial<CalendarEvent> | null;
  } | null>(null);
  const [isScanningDrivePdfs, setIsScanningDrivePdfs] = useState(false);
  const [driveScanMessage, setDriveScanMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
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

  const openScheduleEventForAssignedCandidate = (
    cand: Candidate,
    vacancyContext: {
      numRegistro: string;
      puestoVacante: string;
      codigoColegio?: string;
      nombreColegio?: string;
      responsableSeleccion?: string;
    }
  ) => {
    const resolvedSchool = resolveSchoolRecord(
      vacancyContext.codigoColegio,
      vacancyContext.nombreColegio,
      getSchoolsSettings()
    );
    setCandidateEventDraft({
      editing: null,
      preset: {
        category: 'entrevistas',
        locationType: 'presencial',
        title: `Entrevista · ${cand.name}`,
        linkedType: 'candidato',
        linkedId: cand.id,
        linkedName: cand.name,
        schoolCode: resolvedSchool?.codigo || vacancyContext.codigoColegio || '',
        schoolName: resolvedSchool?.nombre || vacancyContext.nombreColegio || '',
        interviewers: vacancyContext.responsableSeleccion
          ? [vacancyContext.responsableSeleccion]
          : [],
        reminder: '24h',
        notes: `Proceso vacante ${vacancyContext.numRegistro} · ${vacancyContext.puestoVacante}`,
      },
    });
  };

  React.useEffect(() => {
    if (!resumeCribaContext) return;
    const expectedNav = resumeCribaContext.returnNav || 'vacantes';
    const currentNavId = isNoDocenteMode ? 'vacantes-no-docentes' : 'vacantes';
    if (expectedNav !== currentNavId) return;

    const targetVac = vacancies.find((v) => v.id === resumeCribaContext.vacancyId);
    if (!targetVac) return;
    if (resumeCribaContext.source === 'form-modal') {
      setRestoredFormCribaState(resumeCribaContext);
      setEditingVacancy(targetVac);
      setIsModalOpen(true);
    } else {
      setRestoredMatchCribaState(resumeCribaContext);
      setSelectedVacancyForMatching(targetVac);
    }
    onConsumeResumeCriba?.();
  }, [resumeCribaContext, vacancies, onConsumeResumeCriba, isNoDocenteMode]);

  // Precarga del formulario y de la criba cuando el navegador queda libre.
  React.useEffect(() => {
    const preload = () => {
      void loadVacancyFormModal().catch(() => {});
      void loadVacancyCandidateMatchModal().catch(() => {});
    };
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (handle: number) => void;
    };
    if (w.requestIdleCallback) {
      const handle = w.requestIdleCallback(preload, { timeout: 3000 });
      return () => w.cancelIdleCallback?.(handle);
    }
    const timer = window.setTimeout(preload, 1500);
    return () => window.clearTimeout(timer);
  }, []);

  React.useEffect(() => {
    if ((isModalOpen || selectedVacancyForMatching) && onEnsureAllCandidateDetails) {
      void onEnsureAllCandidateDetails();
    }
  }, [isModalOpen, selectedVacancyForMatching, onEnsureAllCandidateDetails]);

  const handleScanDrivePdfs = async () => {
    if (isScanningDrivePdfs) return;
    setIsScanningDrivePdfs(true);
    setDriveScanMessage('Conectando con Google Drive…');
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
        (current, total) => {
          setDriveScanMessage(`Leyendo CV ${current} de ${total}…`);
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

      const summary =
        res.scannedCount === 0
          ? 'Todos los CV en PDF de Drive ya estaban leídos.'
          : `Se han leído ${res.updatedCount} de ${res.scannedCount} CV, empezando por los más recientes${
              res.skippedCount > 0 ? `; ${res.skippedCount} no se han podido abrir` : ''
            }.${res.remainingCount > 0 ? ` Quedan ${res.remainingCount} por leer: vuelva a pulsar para seguir.` : ''}`;
      setDriveScanMessage(summary);
      showToast(summary);
    } catch (err: any) {
      const errMsg = err?.message || 'No se ha podido conectar con Google Drive para leer los CV.';
      setDriveScanMessage(errMsg);
      showToast(errMsg);
    } finally {
      setIsScanningDrivePdfs(false);
    }
  };

  const handleAssignCandidateFromMatch = async (vacancyId: string, candidateId: string) => {
    let targetUpdated: VacancyItem | undefined;
    const nextFull = applyAllVacanciesUpdate((full) =>
      full.map((v) => {
        if (v.id === vacancyId) {
          const currentIds = v.candidateIds || [];
          if (!currentIds.includes(candidateId)) {
            const newIds = [...currentIds, candidateId];
            targetUpdated = {
              ...v,
              candidateIds: newIds,
              totalCandidatos: newIds.length,
            };
            return targetUpdated;
          }
        }
        return v;
      })
    );
    if (selectedVacancyForMatching && selectedVacancyForMatching.id === vacancyId) {
      setSelectedVacancyForMatching(nextFull.find((v) => v.id === vacancyId) || null);
    }
    if (targetUpdated) {
      try {
        await saveVacancy(targetUpdated);
        showToast('Candidato asignado a la vacante.');
      } catch (e) {
        console.error(e);
        showToast('Se ha asignado aquí, pero no se ha podido guardar. Revisa la conexión.');
      }
    }
  };

  const handleAssignMultipleFromMatch = async (vacancyId: string, candidateIds: string[]) => {
    if (candidateIds.length === 0) return;
    let targetUpdated: VacancyItem | undefined;
    const nextFull = applyAllVacanciesUpdate((full) =>
      full.map((v) => {
        if (v.id === vacancyId) {
          const merged = Array.from(new Set([...(v.candidateIds || []), ...candidateIds]));
          targetUpdated = {
            ...v,
            candidateIds: merged,
            totalCandidatos: merged.length,
          };
          return targetUpdated;
        }
        return v;
      })
    );
    if (selectedVacancyForMatching && selectedVacancyForMatching.id === vacancyId) {
      setSelectedVacancyForMatching(nextFull.find((v) => v.id === vacancyId) || null);
    }
    if (targetUpdated) {
      try {
        await saveVacancy(targetUpdated);
        showToast(`${candidateIds.length} candidatos asignados a la vacante.`);
      } catch (e) {
        console.error(e);
        showToast('Se han asignado aquí, pero no se ha podido guardar. Revisa la conexión.');
      }
    }
  };

  const resolvedAcademicYearLabel =
    academicYear || getAcademicCourseLabelFromCode(formatVacancyCourseCode());

  // Para numerar, cuentan también las vacantes archivadas (cerradas): su número no se repite.
  const vacanciesForNumbering = React.useMemo(
    () => [
      ...allVacancies,
      ...(archivedVacancyCodes || [])
        .filter(Boolean)
        .map((code) => ({ id: `archivada:${code}`, numRegistro: code }) as VacancyItem),
    ],
    [allVacancies, archivedVacancyCodes]
  );

  const nextRegistrationNumber = buildVacancyRegistrationNumber({
    cursoOrDate: academicYear,
    etapa: isNoDocenteMode ? 'PAS' : undefined,
    vacancyCategory: isNoDocenteMode ? 'no_docente' : 'docente',
    existingVacancies: vacanciesForNumbering,
  });

  const handleOpenCreateModal = () => {
    setRestoredFormCribaState(null);
    setEditingVacancy(null);
    setIsModalOpen(true);
  };

  React.useEffect(() => {
    if (!requestCreate) return;
    setRestoredFormCribaState(null);
    setEditingVacancy(null);
    setIsModalOpen(true);
    onCreateRequestHandled?.();
  }, [requestCreate, onCreateRequestHandled]);

  const handleOpenEditModal = (vac: VacancyItem) => {
    setRestoredFormCribaState(null);
    setEditingVacancy(vac);
    setIsModalOpen(true);
  };

  const openCriba = (vac: VacancyItem) => {
    setRestoredMatchCribaState(null);
    setSelectedVacancyForMatching(vac);
  };

  const handleArchiveVacancyClick = async (vac: VacancyItem) => {
    const closedVac: VacancyItem = { ...vac, estadoProceso: 'Cerrada' };
    if (onArchiveVacancy) {
      await onArchiveVacancy(closedVac);
      showToast(`Vacante ${vac.numRegistro} archivada. Puedes reactivarla desde Archivo e histórico.`);
      return;
    }
    await handleSaveVacancy(closedVac);
  };

  const handleSaveVacancy = async (savedItem: VacancyItem) => {
    const exists = allVacancies.some((v) => v.id === savedItem.id);
    if (savedItem.estadoProceso === 'Cerrada' && onArchiveVacancy) {
      await onArchiveVacancy(savedItem);
      showToast(`Vacante ${savedItem.numRegistro} cerrada y archivada.`);
      return;
    }

    applyAllVacanciesUpdate((full) =>
      exists ? full.map((v) => (v.id === savedItem.id ? savedItem : v)) : [savedItem, ...full]
    );
    try {
      await saveVacancy(savedItem);
      showToast(
        exists ? `Vacante ${savedItem.numRegistro} guardada.` : `Vacante ${savedItem.numRegistro} creada.`
      );
    } catch (e) {
      console.error(e);
      showToast('No se ha podido guardar la vacante. Revisa la conexión e inténtalo de nuevo.');
    }
  };

  const handleDeleteVacancy = async (id: string, title: string) => {
    applyAllVacanciesUpdate((full) => full.filter((v) => v.id !== id));
    try {
      await deleteVacancy(id);
      showToast(`Vacante «${title}» eliminada.`);
    } catch (e) {
      console.error(e);
      showToast('No se ha podido eliminar la vacante. Revisa la conexión e inténtalo de nuevo.');
    }
  };

  const confirmDeleteVacancy = async () => {
    const vac = vacancyPendingDelete;
    if (!vac) return;
    setIsDeletingVacancy(true);
    try {
      await handleDeleteVacancy(vac.id, vacancyTitle(vac));
    } finally {
      setIsDeletingVacancy(false);
      setVacancyPendingDelete(null);
    }
  };

  // Filtrado
  const todayIso = getMadridTodayIso();
  const isOverdue = (v: VacancyItem) => vacancyDeadline(v, todayIso).state === 'overdue';

  const matchesStatusFilter = (v: VacancyItem): boolean => {
    if (statusFilter === 'all') return v.estadoProceso !== 'Cerrada';
    if (statusFilter === 'activas') return isVacancyActive(v);
    if (statusFilter === 'vencido') return isOverdue(v);
    if (statusFilter === 'seguimiento') return isInFollowUp(v);
    if (statusFilter.startsWith('estado:')) return v.estadoProceso === statusFilter.slice('estado:'.length);
    return vacancyPhase(v) === statusFilter;
  };

  const filteredVacancies = vacancies.filter((v) => {
    const resolvedSchool = resolveSchoolRecord(v.codigoColegio, v.nombreColegio, schools);
    const effectiveCode = resolvedSchool?.codigo || v.codigoColegio;
    const effectiveName = resolvedSchool ? `${resolvedSchool.nombre} (${resolvedSchool.ciudad})` : v.nombreColegio;

    const vacEtapas = getVacancyEtapas(v);
    const matchedPerfiles = resolvePerfilMatchesFromTexts(
      [
        v.puestoVacante,
        v.nombreAsignatura,
        v.primeraTitulacion || '',
        v.segundaTitulacion || '',
        v.subcategoriaPas || '',
        v.observaciones || '',
      ],
      vacEtapas
    );

    const searchable = [
      v.puestoVacante,
      v.numRegistro,
      v.keywordsCv || '',
      isNoDocenteMode ? '' : v.nombreAsignatura,
      isNoDocenteMode ? '' : v.primeraTitulacion || '',
      isNoDocenteMode ? '' : v.segundaTitulacion || '',
      v.subcategoriaPas || '',
      isNoDocenteMode ? '' : vacEtapas.join(' '),
      v.observaciones || '',
      effectiveName,
      effectiveCode,
      v.responsableSeleccion,
      ...(isNoDocenteMode ? [] : matchedPerfiles.labels),
    ].join(' ');

    const matchesSearch = !searchQuery.trim() || matchesMultilingualQuery(searchable, searchQuery);
    const matchesColegio = colegioFilter === 'all' || effectiveCode === colegioFilter;
    const matchesEtapa =
      isNoDocenteMode || etapaFilter === 'all' || vacEtapas.includes(etapaFilter as VacancyEtapa);
    const matchesPriority = priorityFilter === 'all' || v.prioridad === priorityFilter;

    return matchesSearch && matchesStatusFilter(v) && matchesColegio && matchesEtapa && matchesPriority;
  });

  // Primero las que siguen buscando a alguien, por plazo (las vencidas arriba), como en el panel.
  const sortedVacancies = [...filteredVacancies].sort((a, b) => {
    const byPhase = PHASE_ORDER[vacancyPhase(a)] - PHASE_ORDER[vacancyPhase(b)];
    if (byPhase !== 0) return byPhase;
    return (a.fechaLimite || NO_DEADLINE).localeCompare(b.fechaLimite || NO_DEADLINE);
  });

  const hasActiveFilters =
    statusFilter !== 'all' ||
    colegioFilter !== 'all' ||
    (!isNoDocenteMode && etapaFilter !== 'all') ||
    priorityFilter !== 'all' ||
    searchQuery.trim() !== '';

  const resetFilters = () => {
    setStatusFilter('all');
    setColegioFilter('all');
    setEtapaFilter('all');
    setPriorityFilter('all');
    setSearchQuery('');
  };

  // Cifras de cabecera
  const abiertasCount = vacancies.filter((v) => vacancyPhase(v) === 'abierta').length;
  const enSeleccionCount = vacancies.filter((v) => vacancyPhase(v) === 'seleccion').length;
  const cubiertasCount = vacancies.filter((v) => vacancyPhase(v) === 'cubierta').length;
  const overdueCount = vacancies.filter(isOverdue).length;

  // Aptos de cada vacante activa: mismo cálculo (y misma caché) que el panel.
  const activeVacancies = React.useMemo(() => vacancies.filter(isVacancyActive), [vacancies]);
  const matchCounts = useVacancyMatchCounts(
    activeVacancies,
    candidates || EMPTY_CANDIDATES,
    candidateDetailedMap || EMPTY_DETAILED
  );

  const linkedVacancy = selectedVacancyForLinkedCandidates;
  const linkedCandidates = linkedVacancy
    ? sortCandidatesByRegistrationDateDesc(
        Array.from(new Set(linkedVacancy.candidateIds || []))
          .map((id) => candidatePool.find((c) => c.id === id))
          .filter(Boolean) as Candidate[]
      )
    : [];


  const rejectionCandidates = React.useMemo(
    () =>
      selectedVacancyForRejections
        ? sortCandidatesByRegistrationDateDesc(
            Array.from(new Set(selectedVacancyForRejections.candidateIds || []))
              .map((id) => candidatePool.find((c) => c.id === id))
              .filter(Boolean) as Candidate[]
          )
        : [],
    [selectedVacancyForRejections, candidatePool]
  );

  /** Personas contratadas por cada vacante, con su contratación (para el seguimiento). */
  const hiredByVacancy = React.useMemo(() => {
    const map = new Map<string, { name: string; detailed: CandidateDetailed }[]>();
    const add = (vacId: string, name: string, detailed: CandidateDetailed) => {
      const list = map.get(vacId) || [];
      if (!list.some((h) => h.detailed.id === detailed.id)) list.push({ name, detailed });
      map.set(vacId, list);
    };
    const byId = new Map(candidatePool.map((c) => [c.id, c]));
    for (const c of candidatePool) {
      const det = candidateDetailedMap?.[c.id] || c.detailedData;
      const vacId = det?.estadoGeneral === 'Contratado' ? det.contratacion?.vacanteId : undefined;
      if (det && vacId) add(vacId, c.name, det);
    }
    for (const v of vacancies) {
      for (const id of v.candidateIds || []) {
        const c = byId.get(id);
        const det = c ? candidateDetailedMap?.[id] || c.detailedData : undefined;
        if (c && det?.estadoGeneral === 'Contratado' && (!det.contratacion?.vacanteId || det.contratacion.vacanteId === v.id)) {
          add(v.id, c.name, det);
        }
      }
    }
    return map;
  }, [candidatePool, candidateDetailedMap, vacancies]);

  const markInFollowUp = async (vac: VacancyItem) => {
    await handleSaveVacancy({ ...vac, estadoProceso: 'Seguimiento' });
  };

  const renderRow = (vac: VacancyItem) => {
    const title = vacancyTitle(vac);
    const place = vacancyPlace(vac, schools);
    const profile = vacancyProfileSummary(vac);
    const detail = vacancyDetailLine(vac);
    const requirements = vacancyRequirements(vac);
    const deadline = vacancyDeadline(vac, todayIso);
    const phase = vacancyPhase(vac);
    const active = isVacancyActive(vac);
    const aptos = active ? matchCounts?.get(vac.id) : undefined;
    const assigned = new Set(vac.candidateIds || []).size;
    const detailTooltip = [
      vac.numRegistro,
      vacancySchoolFullName(vac, schools),
      profile,
      requirements.length > 0 ? `Requiere ${joinEs(requirements)}` : '',
    ]
      .filter(Boolean)
      .join('. ');
    const deadlineAttention = deadline.state === 'overdue' || deadline.state === 'today';

    return (
      <tr
        key={vac.id}
        className="group cursor-pointer transition-colors hover:bg-neutral-50"
        onClick={() => handleOpenEditModal(vac)}
      >
        <td className="max-w-0 py-3 pr-3 pl-4 sm:pl-5">
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              handleOpenEditModal(vac);
            }}
            className="block max-w-full truncate text-left font-medium text-neutral-900 underline-offset-2 hover:text-brand-700 hover:underline"
          >
            {title}
          </button>
          {/* En pantallas estrechas no hay columna Centro: aquí va el lugar; en anchas, el detalle. */}
          <p className="mt-0.5 min-h-4 truncate text-xs text-neutral-500" title={detailTooltip}>
            <span className="xl:hidden">{place}</span>
            <span className="hidden xl:inline">{detail}</span>
          </p>
        </td>
        <td className="hidden max-w-0 px-3 py-3 xl:table-cell">
          <div className="truncate text-neutral-700" title={vacancySchoolFullName(vac, schools)}>
            {place}
          </div>
        </td>
        <td className="px-3 py-3 whitespace-nowrap">
          <StatusLabel tone={VACANCY_PHASE_TONE[phase]}>{vac.estadoProceso}</StatusLabel>
          {active && vac.prioridad ? (
            <p className="mt-0.5 pl-4 text-xs text-neutral-500">Prioridad {vac.prioridad.toLocaleLowerCase('es')}</p>
          ) : null}
          {!active
            ? (hiredByVacancy.get(vac.id) || []).slice(0, 2).map(({ name, detailed }) => {
                const con = detailed.contratacion;
                const followUp = con?.seguimiento && con.seguimiento !== 'periodo_prueba'
                  ? SEGUIMIENTO_LABEL[con.seguimiento]
                  : con?.finPeriodoPrueba
                  ? `Prueba hasta el ${formatShortIsoEs(con.finPeriodoPrueba)}`
                  : 'Sin fin de prueba anotado';
                return (
                  <p key={detailed.id} className="mt-0.5 max-w-56 truncate pl-4 text-xs text-neutral-600" title={`${name}. ${followUp}`}>
                    {name.split(' ').slice(0, 2).join(' ')} · {followUp}
                  </p>
                );
              })
            : null}
          {deadlineAttention ? (
            <p className="mt-0.5 pl-4 text-xs text-amber-700 sm:hidden">
              {deadline.state === 'today' ? 'Vence hoy' : 'Plazo vencido'}
            </p>
          ) : null}
        </td>
        <td className="hidden px-3 py-3 whitespace-nowrap tabular-nums sm:table-cell">
          {deadline.state === 'none' ? (
            <span className="text-neutral-400">Sin fecha</span>
          ) : (
            <>
              <span className={deadlineAttention ? 'font-medium text-amber-700' : 'text-neutral-700'}>
                {formatShortIsoEs(deadline.iso)}
              </span>
              {deadlineAttention ? (
                <p className="mt-0.5 text-xs text-amber-700">
                  {deadline.state === 'today' ? 'Vence hoy' : 'Vencido'}
                </p>
              ) : null}
            </>
          )}
        </td>
        <td className="hidden px-3 py-3 whitespace-nowrap md:table-cell">
          {!active ? null : aptos === undefined ? (
            <span className="block h-5 w-16 animate-pulse rounded bg-neutral-100" aria-label="Calculando aptos" />
          ) : (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                openCriba(vac);
              }}
              title="Abrir la criba de esta vacante"
              className={`tabular-nums underline-offset-2 hover:text-brand-700 hover:underline ${
                aptos > 0 ? 'font-medium text-neutral-900' : 'text-neutral-500'
              }`}
            >
              {aptos === 0 ? 'Sin aptos' : `${formatCount(aptos)} ${aptos === 1 ? 'apto' : 'aptos'}`}
            </button>
          )}
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              setSelectedVacancyForLinkedCandidates(vac);
            }}
            className={`block text-xs text-neutral-500 tabular-nums underline-offset-2 hover:text-brand-700 hover:underline ${
              active ? 'mt-0.5' : ''
            }`}
          >
            {assigned === 0 ? 'Nadie asignado' : `${assigned} ${assigned === 1 ? 'asignado' : 'asignados'}`}
          </button>
        </td>
        <td className="hidden max-w-0 px-3 py-3 2xl:table-cell">
          <div className="truncate text-neutral-700" title={vac.responsableSeleccion || undefined}>
            {vac.responsableSeleccion ? vac.responsableSeleccion.split('(')[0].trim() : (
              <span className="text-neutral-400">Sin asignar</span>
            )}
          </div>
        </td>
        <td className="py-3 pr-3 pl-1 text-right sm:pr-4 xl:pr-5 xl:pl-3" onClick={(event) => event.stopPropagation()}>
          <ActionMenu
            label={`Más acciones: ${title}`}
            items={[
              { label: 'Abrir la criba', icon: <UserSearch />, onSelect: () => openCriba(vac) },
              { label: 'Candidatos asignados', icon: <Users />, onSelect: () => setSelectedVacancyForLinkedCandidates(vac) },
              { label: 'Comunicar resultado a no seleccionados', icon: <Mail />, onSelect: () => setSelectedVacancyForRejections(vac) },
              { label: 'Editar vacante', icon: <Pencil />, onSelect: () => handleOpenEditModal(vac) },
              { label: 'Ficha para imprimir', icon: <FileText />, onSelect: () => setSelectedVacancyForFicha(vac) },
              ...(active
                ? [{ label: 'Cubierta: pasar a seguimiento', icon: <UserCheck />, onSelect: () => void markInFollowUp(vac) }]
                : []),
              {
                label: isInFollowUp(vac) ? 'Archivar (seguimiento terminado)' : 'Archivar',
                icon: <Archive />,
                onSelect: () => void handleArchiveVacancyClick(vac),
              },
              { label: 'Eliminar…', icon: <Trash2 />, tone: 'danger', onSelect: () => setVacancyPendingDelete(vac) },
            ]}
          />
        </td>
      </tr>
    );
  };

  return (
    <div>
      <PageHeader
        title={isNoDocenteMode ? 'Vacantes no docentes' : 'Vacantes'}
        description={
          isNoDocenteMode
            ? `Personal no docente y de servicios del curso ${resolvedAcademicYearLabel}. Los candidatos se buscan por palabras clave en su CV.`
            : `Plazas docentes del curso ${resolvedAcademicYearLabel}.`
        }
        actions={
          <>
            <Button
              variant="secondary"
              icon={<FileText aria-hidden="true" />}
              onClick={handleScanDrivePdfs}
              disabled={isScanningDrivePdfs}
              title="Lee el texto de los CV en PDF guardados en Google Drive (primero los más recientes) para que la criba tenga en cuenta lo que dice cada CV"
            >
              {isScanningDrivePdfs ? 'Leyendo CV…' : 'Leer CV de Drive'}
            </Button>
            <Button variant="primary" icon={<Plus aria-hidden="true" />} onClick={handleOpenCreateModal}>
              Nueva vacante
            </Button>
          </>
        }
      />

      {driveScanMessage ? (
        <p role="status" className="-mt-3 mb-6 text-sm text-neutral-600">
          {driveScanMessage}
        </p>
      ) : null}

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label="Abiertas"
          value={formatCount(abiertasCount)}
          hint="Reciben candidaturas"
          onClick={() => setStatusFilter('abierta')}
          actionLabel="ver solo las abiertas"
        />
        <StatCard
          label="En selección"
          value={formatCount(enSeleccionCount)}
          hint="Con entrevistas o por decidir"
          onClick={() => setStatusFilter('seleccion')}
          actionLabel="ver solo las que están en selección"
        />
        <StatCard
          label="Plazo vencido"
          value={formatCount(overdueCount)}
          tone={overdueCount > 0 ? 'warning' : 'default'}
          hint={overdueCount > 0 ? 'Activas y fuera de plazo' : 'Ninguna activa fuera de plazo'}
          onClick={() => setStatusFilter('vencido')}
          actionLabel="ver solo las de plazo vencido"
        />
        <StatCard
          label="Cubiertas"
          value={formatCount(cubiertasCount)}
          hint="En incorporación o seguimiento"
          onClick={() => setStatusFilter('cubierta')}
          actionLabel="ver solo las cubiertas"
        />
      </div>

      <section aria-label="Lista de vacantes" className="rounded-2xl border border-neutral-200 bg-white shadow-xs">
        <div className="flex flex-col gap-2 border-b border-neutral-100 p-4 sm:px-5 xl:flex-row xl:items-center">
          <SearchField
            label="Buscar vacantes"
            placeholder="Buscar vacante"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            className="w-full xl:w-auto xl:max-w-md xl:min-w-40 xl:flex-1"
          />
          <div
            className={`grid grid-cols-2 gap-2 xl:flex xl:shrink-0 ${
              isNoDocenteMode ? 'md:grid-cols-3' : 'md:grid-cols-4'
            }`}
          >
          <Select
            label="Estado"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
            active={statusFilter !== 'all'}
            className="xl:w-40"
          >
            <option value="all">Estado</option>
            <option value="activas">Activas</option>
            <option value="abierta">Abiertas</option>
            <option value="seleccion">En selección</option>
            <option value="vencido">Plazo vencido</option>
            <option value="cubierta">Cubiertas</option>
            <option value="seguimiento">En seguimiento</option>
            <option value="descartada">Descartadas</option>
            <optgroup label="Estado exacto">
              {STATUS_OPTIONS.map((status) => (
                <option key={status} value={`estado:${status}`}>
                  {status}
                </option>
              ))}
            </optgroup>
          </Select>
          <Select
            label="Centro"
            value={colegioFilter}
            onChange={(event) => setColegioFilter(event.target.value)}
            active={colegioFilter !== 'all'}
            className="xl:w-44"
          >
            <option value="all">Centro</option>
            {schools.map((school) => (
              <option key={school.id || school.codigo} value={school.codigo}>
                {schoolShortName(school)} ({school.codigo})
              </option>
            ))}
          </Select>
          {!isNoDocenteMode ? (
            <Select
              label="Etapa"
              value={etapaFilter}
              onChange={(event) => setEtapaFilter(event.target.value)}
              active={etapaFilter !== 'all'}
              className="xl:w-36"
            >
              <option value="all">Etapa</option>
              {ETAPA_FILTER_OPTIONS.map((etapa) => (
                <option key={etapa} value={etapa}>
                  {ETAPA_SHORT_LABEL[etapa]}
                </option>
              ))}
            </Select>
          ) : null}
          <Select
            label="Prioridad"
            value={priorityFilter}
            onChange={(event) => setPriorityFilter(event.target.value)}
            active={priorityFilter !== 'all'}
            className="xl:w-40"
          >
            <option value="all">Prioridad</option>
            <option value="Alta">Prioridad alta</option>
            <option value="Media">Prioridad media</option>
            <option value="Normal">Prioridad normal</option>
          </Select>
          </div>
        </div>

        {sortedVacancies.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="font-medium text-neutral-900">
              {vacancies.length === 0 ? 'Todavía no hay vacantes' : 'Ninguna vacante coincide con los filtros'}
            </p>
            <p className="mt-1 text-sm text-neutral-500">
              {vacancies.length === 0
                ? 'Crea la primera con «Nueva vacante».'
                : 'Prueba con otra búsqueda o quita los filtros.'}
            </p>
            {hasActiveFilters ? (
              <Button className="mt-4" variant="secondary" size="sm" onClick={resetFilters}>
                Quitar filtros
              </Button>
            ) : null}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-neutral-100 text-xs text-neutral-500">
                  {/* Anchos en proporción: el título no se queda con todo el sobrante y las columnas del final respiran. */}
                  <th scope="col" className="w-full py-2.5 pr-3 pl-4 font-medium sm:pl-5 xl:w-[34%]">
                    Vacante
                  </th>
                  <th scope="col" className="hidden px-3 py-2.5 font-medium xl:table-cell xl:w-[18%]">
                    Centro
                  </th>
                  <th scope="col" className="px-3 py-2.5 font-medium">
                    Estado
                  </th>
                  <th scope="col" className="hidden px-3 py-2.5 font-medium sm:table-cell">
                    Plazo
                  </th>
                  <th scope="col" className="hidden px-3 py-2.5 font-medium md:table-cell">
                    Candidatos
                  </th>
                  <th scope="col" className="hidden px-3 py-2.5 font-medium 2xl:table-cell 2xl:w-[16%]">
                    Responsable
                  </th>
                  <th scope="col" className="py-2.5 pr-3 pl-1 sm:pr-4 xl:pr-5 xl:pl-3">
                    <span className="sr-only">Acciones</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">{sortedVacancies.map(renderRow)}</tbody>
            </table>
          </div>
        )}

        {sortedVacancies.length > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-100 px-4 py-3 text-sm text-neutral-600 sm:px-5">
            <span>
              {sortedVacancies.length === vacancies.length
                ? `${formatCount(vacancies.length)} ${vacancies.length === 1 ? 'vacante' : 'vacantes'}, por plazo.`
                : `Se muestran ${formatCount(sortedVacancies.length)} de ${formatCount(vacancies.length)} vacantes.`}
            </span>
            {hasActiveFilters ? (
              <Button variant="ghost" size="sm" onClick={resetFilters}>
                Quitar filtros
              </Button>
            ) : null}
          </div>
        ) : null}
      </section>

      <RejectionEmailsDialog
        vacancy={selectedVacancyForRejections}
        candidates={rejectionCandidates}
        candidateDetailedMap={candidateDetailedMap}
        onClose={() => setSelectedVacancyForRejections(null)}
      />

      {/* Candidatos asignados a una vacante */}
      <Dialog
        open={!!linkedVacancy}
        onClose={() => {
          // Con una cita abierta encima, Escape es para la cita.
          if (!candidateEventDraft) setSelectedVacancyForLinkedCandidates(null);
        }}
        size="lg"
        title="Candidatos asignados"
        description={linkedVacancy ? `${vacancyTitle(linkedVacancy)}, ${vacancyPlace(linkedVacancy, schools)}.` : null}
        footer={
          linkedVacancy ? (
            <>
              {onNavigateToCandidatesWithFilter ? (
                <Button
                  variant="ghost"
                  className="sm:mr-auto"
                  onClick={() => {
                    setSelectedVacancyForLinkedCandidates(null);
                    onNavigateToCandidatesWithFilter(linkedVacancy.puestoVacante);
                  }}
                >
                  Ver en Candidatos
                </Button>
              ) : null}
              {linkedCandidates.length > 0 ? (
                <Button
                  variant="secondary"
                  icon={<Mail aria-hidden="true" />}
                  onClick={() => {
                    setSelectedVacancyForLinkedCandidates(null);
                    setSelectedVacancyForRejections(linkedVacancy);
                  }}
                >
                  Comunicar resultado
                </Button>
              ) : null}
              <Button
                variant="secondary"
                onClick={() => {
                  setSelectedVacancyForLinkedCandidates(null);
                  handleOpenEditModal(linkedVacancy);
                }}
              >
                Cambiar asignación
              </Button>
            </>
          ) : null
        }
      >
        {linkedVacancy && linkedCandidates.length === 0 ? (
          <div className="py-8 text-center">
            <p className="font-medium text-neutral-900">Todavía no hay nadie asignado</p>
            <p className="mt-1 text-sm text-neutral-500">En la criba ves quién encaja y lo asignas desde allí.</p>
            <Button
              className="mt-4"
              variant="primary"
              size="sm"
              icon={<UserSearch aria-hidden="true" />}
              onClick={() => {
                setSelectedVacancyForLinkedCandidates(null);
                openCriba(linkedVacancy);
              }}
            >
              Abrir la criba
            </Button>
          </div>
        ) : linkedVacancy ? (
          <ul className="-my-1 divide-y divide-neutral-100">
            {linkedCandidates.map((cand) => {
              const candEvents = calendarEvents
                .filter((ev) => ev.linkedType === 'candidato' && ev.linkedId === cand.id)
                .sort((a, b) => a.date.localeCompare(b.date));
              const estado = (candidateDetailedMap?.[cand.id] || cand.detailedData)?.estadoGeneral;
              const subline = [cand.specialty, estado && estado !== 'En Proceso' ? estado : '']
                .filter(Boolean)
                .join(', ');
              return (
                <li key={cand.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-start gap-3">
                    <span
                      className="flex size-9 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-xs font-semibold text-neutral-700"
                      aria-hidden="true"
                    >
                      {initials(cand.name)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-medium text-neutral-900">{cand.name}</p>
                      {subline ? <p className="truncate text-xs text-neutral-500">{subline}</p> : null}
                      {candEvents.length > 0 ? (
                        <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1">
                          {candEvents.map((ev) => (
                            <button
                              key={ev.id}
                              type="button"
                              onClick={() => setCandidateEventDraft({ editing: ev, preset: null })}
                              className="inline-flex min-w-0 items-center gap-1.5 text-xs text-brand-700 underline-offset-2 hover:underline"
                              title="Ver o cambiar la cita"
                            >
                              <Calendar className="size-3.5 shrink-0" aria-hidden="true" />
                              <span className="tabular-nums">
                                {formatShortIsoEs(ev.date)}
                                {!ev.allDay && ev.startTime ? `, ${ev.startTime}` : ''}
                              </span>
                              <span className="max-w-48 truncate text-neutral-600">{ev.title}</span>
                            </button>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-2 pl-12 sm:pl-0">
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={<CalendarPlus aria-hidden="true" />}
                      title="Crear una entrevista, visita o reunión con este candidato"
                      onClick={() =>
                        openScheduleEventForAssignedCandidate(cand, {
                          numRegistro: linkedVacancy.numRegistro,
                          puestoVacante: linkedVacancy.puestoVacante,
                          codigoColegio: linkedVacancy.codigoColegio,
                          nombreColegio: linkedVacancy.nombreColegio,
                          responsableSeleccion: linkedVacancy.responsableSeleccion,
                        })
                      }
                    >
                      Citar
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={<ArrowUpRight aria-hidden="true" />}
                      onClick={() => {
                        setSelectedVacancyForLinkedCandidates(null);
                        if (onOpenCandidateProfile) {
                          onOpenCandidateProfile(cand.id);
                        } else if (onNavigateToCandidatesWithFilter) {
                          onNavigateToCandidatesWithFilter(cand.name);
                        }
                      }}
                    >
                      Ficha
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : null}
      </Dialog>

      <ConfirmDialog
        open={!!vacancyPendingDelete}
        title="¿Eliminar esta vacante?"
        description={
          vacancyPendingDelete
            ? `«${vacancyTitle(vacancyPendingDelete)}» se borrará para siempre; los candidatos no se tocan. Si solo quieres sacarla de la lista, archívala y podrás reactivarla.`
            : null
        }
        confirmLabel="Eliminar"
        tone="danger"
        busy={isDeletingVacancy}
        onCancel={() => setVacancyPendingDelete(null)}
        onConfirm={() => void confirmDeleteVacancy()}
      />

      {/* Formulario de vacante nueva o de edición */}
      {isModalOpen && (
        <React.Suspense fallback={<ModalLoadingFallback />}>
          <VacancyFormModal
            isOpen={true}
            onClose={() => {
              setIsModalOpen(false);
              setRestoredFormCribaState(null);
            }}
            onSave={handleSaveVacancy}
            onViewLinkedCandidates={(vac) => setSelectedVacancyForLinkedCandidates(vac)}
            vacancyToEdit={editingVacancy}
            vacancyMode={mode}
            theme={theme}
            nextRegistrationNumber={nextRegistrationNumber}
            existingVacancies={vacanciesForNumbering}
            academicYear={academicYear}
            availableCandidates={candidatePool}
            candidateDetailedMap={candidateDetailedMap}
            onCandidateDetailedUpdated={onCandidateDetailedUpdated}
            onEnsureAllCandidateDetails={onEnsureAllCandidateDetails}
            isLoadingAllDetails={isLoadingAllDetails}
            onOpenCandidateProfile={onOpenCandidateProfile}
            onScheduleCandidateEvent={openScheduleEventForAssignedCandidate}
            initialCribaState={restoredFormCribaState}
          />
        </React.Suspense>
      )}

      {/* Criba: candidatos que encajan con la vacante */}
      {selectedVacancyForMatching && (
        <React.Suspense fallback={<ModalLoadingFallback />}>
          <VacancyCandidateMatchModal
            isOpen={true}
            onClose={() => {
              setSelectedVacancyForMatching(null);
              setRestoredMatchCribaState(null);
            }}
            vacancy={selectedVacancyForMatching}
            allCandidates={candidatePool}
            candidateDetailedMap={candidateDetailedMap}
            onCandidateDetailedUpdated={onCandidateDetailedUpdated}
            onEnsureAllCandidateDetails={onEnsureAllCandidateDetails}
            isLoadingAllDetails={isLoadingAllDetails}
            onAssignCandidate={handleAssignCandidateFromMatch}
            onAssignMultipleCandidates={handleAssignMultipleFromMatch}
            onOpenCandidateProfile={onOpenCandidateProfile}
            assignedCandidateIds={selectedVacancyForMatching.candidateIds || []}
            initialCribaState={restoredMatchCribaState}
          />
        </React.Suspense>
      )}

      {/* Ficha de la vacante para imprimir o guardar en PDF */}
      {selectedVacancyForFicha && (
        <React.Suspense fallback={<ModalLoadingFallback />}>
          <VacancyFichaPrintModal
            isOpen={true}
            onClose={() => setSelectedVacancyForFicha(null)}
            vacancy={selectedVacancyForFicha}
            assignedCandidates={candidatePool.filter((c) =>
              (selectedVacancyForFicha.candidateIds || []).includes(c.id)
            )}
            theme={theme}
          />
        </React.Suspense>
      )}

      {/* Cita (entrevista, visita o reunión) con un candidato asignado */}
      {candidateEventDraft && (
        <React.Suspense fallback={<ModalLoadingFallback />}>
          <EventDetailModal
            isOpen={true}
            onClose={() => setCandidateEventDraft(null)}
            onSave={async (evt) => {
              try {
                if (onSaveCalendarEvent) {
                  await onSaveCalendarEvent(evt);
                } else {
                  await saveCalendarEventRemote(evt);
                }
                showToast(`Cita «${evt.title}» guardada en el calendario.`);
              } catch (error) {
                console.error('[VacanciesView] Error guardando evento:', error);
                showToast('No se ha podido guardar la cita. Revisa la conexión e inténtalo de nuevo.');
              }
            }}
            onDelete={async (eventId) => {
              try {
                await deleteCalendarEventRemote(eventId);
                showToast('Cita eliminada del calendario.');
              } catch (error) {
                console.error('[VacanciesView] Error eliminando evento:', error);
                showToast('No se ha podido eliminar la cita.');
              }
            }}
            eventToEdit={candidateEventDraft.editing}
            initialPreset={candidateEventDraft.preset}
            theme={theme}
            candidates={candidatePool}
            vacancies={allVacancies}
            onOpenCandidateProfile={(cid) => {
              setCandidateEventDraft(null);
              setSelectedVacancyForLinkedCandidates(null);
              onOpenCandidateProfile?.(cid);
            }}
          />
        </React.Suspense>
      )}

      {/* Aviso flotante: la región existe siempre para que los lectores de pantalla lo anuncien */}
      <div aria-live="polite" className="pointer-events-none fixed right-4 bottom-4 z-[60] sm:right-6 sm:bottom-6">
        {toastMessage ? (
          <div className="max-w-sm rounded-xl bg-neutral-900 px-4 py-3 text-sm text-white shadow-lg animate-rise-in">
            {toastMessage}
          </div>
        ) : null}
      </div>
    </div>
  );
};
