import React, { useState } from 'react';
import {
  Briefcase,
  Plus,
  Search,
  Filter,
  Building,
  School,
  Calendar,
  CalendarPlus,
  Users,
  CheckCircle,
  Clock,
  AlertCircle,
  Eye,
  Edit,
  Globe,
  Download,
  Trash2,
  Sparkles,
  LayoutGrid,
  ListFilter,
  Check,
  ChevronRight,
  Flame,
  UserCheck,
  X,
  ArrowUpRight,
  BookOpen,
  GraduationCap,
  FileText,
  UserCog,
  Archive
} from 'lucide-react';
import { VacancyItem, VacancyStatus, VacancyEtapa, VacancyPriority, ThemeConfig, Candidate, CandidateDetailed, CribaReturnContext, CalendarEvent } from '../../types';
import { dedupeCandidatesById, sortCandidatesByRegistrationDateDesc } from '../../utils/candidateDateSort';
import {
  VACANCY_STATUS_CONFIG,
  PRIORIDADES_CONFIG,
  SUBCATEGORIAS_PAS,
} from '../../data/vacanciesMock';
import { SchoolRecord } from '../../data/settingsMock';
import { getActiveDropdownOptions, getSchoolsSettings, resolveSchoolRecord } from '../../utils/fundacionStorage';
import { VacancyFormModal } from './VacancyFormModal';
import { VacancyCandidateMatchModal } from './VacancyCandidateMatchModal';
import { VacancyFichaPrintModal } from './VacancyFichaPrintModal';
import { EventDetailModal } from '../calendar/EventDetailModal';
import { saveVacancy, deleteVacancy, saveEvent as saveCalendarEventRemote, deleteEvent as deleteCalendarEventRemote } from '../../services/supabaseData';
import {
  buildVacancyRegistrationNumber,
  formatVacancyCourseCode,
  getAcademicCourseLabelFromCode,
} from '../../utils/vacancyCode';
import { resolvePerfilMatchesFromTexts } from '../../data/reportsMock';
import { normalizeSearchText } from '../../utils/candidateKeywordSearch';
import { matchesMultilingualQuery } from '../../utils/multilingualMatch';
import { getVacancyEtapas, isNonTeachingVacancy, isPerfilesYPasVacancy } from '../../utils/vacancyMatching';
import { vacancyPhase } from '../../utils/vacancyStatus';
import {
  authenticateGoogleDrive,
  indexCandidateDriveCvPdfs,
} from '../../services/googleDrive';
import { getWorkspaceAccessToken } from '../../services/firebaseAuth';

interface VacanciesViewProps {
  theme: ThemeConfig;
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

export const VacanciesView: React.FC<VacanciesViewProps> = ({
  theme,
  mode = 'docente',
  onBackToPanel,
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

  // Filters State
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [colegioFilter, setColegioFilter] = useState<string>('all');
  const [etapaFilter, setEtapaFilter] = useState<string>('all');
  const [perfilFilter, setPerfilFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [perfilesPasOptions, setPerfilesPasOptions] = useState<string[]>(() =>
    getActiveDropdownOptions('pasSubcategorias', SUBCATEGORIAS_PAS)
  );

  React.useEffect(() => {
    const syncDropdowns = () =>
      setPerfilesPasOptions(getActiveDropdownOptions('pasSubcategorias', SUBCATEGORIAS_PAS));
    window.addEventListener('dropdowns_settings_changed', syncDropdowns);
    return () => window.removeEventListener('dropdowns_settings_changed', syncDropdowns);
  }, []);

  // Reset mode-specific filters if switching between Vacantes and Vacantes No Docentes
  React.useEffect(() => {
    setEtapaFilter('all');
    setPerfilFilter('all');
  }, [mode]);

  // Display Mode: Table vs Grid Cards
  const [displayMode, setDisplayMode] = useState<'table' | 'cards'>('table');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingVacancy, setEditingVacancy] = useState<VacancyItem | null>(null);
  const [selectedVacancyForLinkedCandidates, setSelectedVacancyForLinkedCandidates] = useState<VacancyItem | null>(null);
  const [selectedVacancyForMatching, setSelectedVacancyForMatching] = useState<VacancyItem | null>(null);
  const [selectedVacancyForFicha, setSelectedVacancyForFicha] = useState<VacancyItem | null>(null);
  const [restoredMatchCribaState, setRestoredMatchCribaState] = useState<CribaReturnContext | null>(null);
  const [restoredFormCribaState, setRestoredFormCribaState] = useState<CribaReturnContext | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [candidateEventDraft, setCandidateEventDraft] = useState<{
    editing: CalendarEvent | null;
    preset: Partial<CalendarEvent> | null;
  } | null>(null);
  const [isScanningDrivePdfs, setIsScanningDrivePdfs] = useState(false);
  const [driveScanMessage, setDriveScanMessage] = useState<string | null>(null);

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

  React.useEffect(() => {
    if ((isModalOpen || selectedVacancyForMatching) && onEnsureAllCandidateDetails) {
      void onEnsureAllCandidateDetails();
    }
  }, [isModalOpen, selectedVacancyForMatching, onEnsureAllCandidateDetails]);

  const handleScanDrivePdfs = async () => {
    if (isScanningDrivePdfs) return;
    setIsScanningDrivePdfs(true);
    setDriveScanMessage('Preparando expedientes y conectando con Google Drive para leer CVs en PDF...');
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
          setDriveScanMessage(`Leyendo PDF (${current}/${total}): ${candidateName}...`);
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
          ? 'Todos los candidatos con enlace PDF de Drive ya tienen su CV leído e indexado.'
          : `Lectura PDF completada: ${res.updatedCount} CV(s) leídos de ${res.scannedCount} escaneados${res.skippedCount > 0 ? ` (${res.skippedCount} sin archivo accesible)` : ''}.`;
      setDriveScanMessage(summary);
      showToast(summary);
    } catch (err: any) {
      const errMsg = err?.message || 'No se pudo conectar con Google Drive para leer los PDFs.';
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
        showToast('Candidato asignado a la plaza y sincronizado en Supabase.');
      } catch (e) {
        console.error(e);
        showToast('Asignado localmente (error al guardar en Supabase).');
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
        showToast(`${candidateIds.length} candidatos elegibles asignados y guardados en Supabase.`);
      } catch (e) {
        console.error(e);
        showToast('Asignados localmente (error al guardar en Supabase).');
      }
    }
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const resolvedAcademicYearLabel =
    academicYear || getAcademicCourseLabelFromCode(formatVacancyCourseCode());

  const nextRegistrationNumber = buildVacancyRegistrationNumber({
    cursoOrDate: academicYear,
    etapa: isNoDocenteMode ? 'PAS' : undefined,
    vacancyCategory: isNoDocenteMode ? 'no_docente' : 'docente',
    existingVacancies: allVacancies,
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

  const handleArchiveVacancyClick = async (vac: VacancyItem) => {
    const closedVac: VacancyItem = { ...vac, estadoProceso: 'Cerrada' };
    if (onArchiveVacancy) {
      await onArchiveVacancy(closedVac);
      showToast(`Convocatoria ${vac.numRegistro} movida a Archivo e Histórico.`);
      return;
    }
    await handleSaveVacancy(closedVac);
  };

  const handleSaveVacancy = async (savedItem: VacancyItem) => {
    const exists = allVacancies.some((v) => v.id === savedItem.id);
    if (savedItem.estadoProceso === 'Cerrada' && onArchiveVacancy) {
      await onArchiveVacancy(savedItem);
      showToast(`Convocatoria ${savedItem.numRegistro} cerrada y movida a Archivo e Histórico.`);
      return;
    }

    applyAllVacanciesUpdate((full) =>
      exists ? full.map((v) => (v.id === savedItem.id ? savedItem : v)) : [savedItem, ...full]
    );
    try {
      await saveVacancy(savedItem);
      showToast(
        exists
          ? `Convocatoria ${savedItem.numRegistro} actualizada con éxito en Supabase.`
          : `Nueva vacante ${savedItem.numRegistro} guardada con éxito en Supabase.`
      );
    } catch (e) {
      console.error(e);
      showToast(`Error al sincronizar vacante con Supabase`);
    }
  };

  const handleDeleteVacancy = async (id: string, title: string) => {
    applyAllVacanciesUpdate((full) => full.filter((v) => v.id !== id));
    try {
      await deleteVacancy(id);
      showToast(`Convocatoria "${title}" eliminada de Supabase.`);
    } catch (e) {
      console.error(e);
      showToast('Error al eliminar vacante de Supabase');
    }
  };

  // Filter computation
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

    const matchesStatus = statusFilter === 'all'
      ? v.estadoProceso !== 'Cerrada'
      : v.estadoProceso === statusFilter;
    const matchesColegio = colegioFilter === 'all' || effectiveCode === colegioFilter;
    const matchesEtapa =
      isNoDocenteMode || etapaFilter === 'all' || vacEtapas.includes(etapaFilter as VacancyEtapa);
    const matchesPerfil = (() => {
      if (isNoDocenteMode || perfilFilter === 'all') return true;
      const targetNorm = normalizeSearchText(perfilFilter);
      if (matchedPerfiles.labels.some((p) => normalizeSearchText(p) === targetNorm)) return true;
      return matchesMultilingualQuery(
        `${v.subcategoriaPas || ''} ${v.nombreAsignatura} ${v.primeraTitulacion || ''} ${v.segundaTitulacion || ''} ${v.puestoVacante}`,
        perfilFilter
      );
    })();
    const matchesPriority = priorityFilter === 'all' || v.prioridad === priorityFilter;

    return (
      matchesSearch &&
      matchesStatus &&
      matchesColegio &&
      matchesEtapa &&
      matchesPerfil &&
      matchesPriority
    );
  });

  // Fast KPI Counts
  const totalVacancies = vacancies.length;
  const abiertasCount = vacancies.filter((v) => vacancyPhase(v) === 'abierta').length;
  const enSeleccionCount = vacancies.filter((v) => vacancyPhase(v) === 'seleccion').length;
  const cubiertasCount = vacancies.filter((v) => vacancyPhase(v) === 'cubierta').length;

  const etapaColorBadge: Record<VacancyEtapa, { bg: string; text: string }> = {
    INF: { bg: 'bg-amber-100 border-amber-300', text: 'text-amber-900' },
    PRIM: { bg: 'bg-emerald-100 border-emerald-300', text: 'text-emerald-900' },
    SEC: { bg: 'bg-brand-100 border-brand-300', text: 'text-brand-900' },
    BACH: { bg: 'bg-purple-100 border-purple-300', text: 'text-purple-900' },
    PAS: { bg: 'bg-teal-100 border-teal-300', text: 'text-teal-900' },
    CFGM: { bg: 'bg-orange-100 border-orange-300', text: 'text-orange-900' },
    FP: { bg: 'bg-violet-100 border-violet-300', text: 'text-violet-900' },
    AULA_03: { bg: 'bg-pink-100 border-pink-300', text: 'text-pink-900' },
  };

  return (
    <div className="space-y-6">
      {/* Top Banner and Actions Bar with Vibrant Theme styling and Larger fonts (NO BLACK) */}
      <div className="bg-white p-6 sm:p-8 rounded-2xl border-2 border-neutral-200/90 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div
            className={`w-16 h-16 rounded-2xl text-white shadow-md flex items-center justify-center shrink-0 ${
              isNoDocenteMode
                ? 'bg-gradient-to-br from-teal-500 to-emerald-600 shadow-teal-500/25'
                : 'bg-gradient-to-br from-amber-500 to-orange-500 shadow-amber-500/25'
            }`}
          >
            {isNoDocenteMode ? <UserCog className="w-8 h-8" /> : <Briefcase className="w-8 h-8" />}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`text-xs font-black uppercase tracking-wider px-3 py-1 rounded-full border ${
                  isNoDocenteMode
                    ? 'text-teal-900 bg-teal-100 border-teal-300'
                    : 'text-amber-800 bg-amber-100 border-amber-300'
                }`}
              >
                {isNoDocenteMode
                  ? 'GESTIÓN DE VACANTES NO DOCENTES · LECTURA CV (PDF)'
                  : 'GESTIÓN DE PLAZAS DOCENTES'}
              </span>
              <span className="text-xs text-neutral-500 font-bold">· Curso Escolar {resolvedAcademicYearLabel}</span>
            </div>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-neutral-950 mt-1">
              {isNoDocenteMode ? 'Vacantes No Docentes' : 'Convocatorias de Vacantes'}
            </h2>
            <p className="text-sm sm:text-base text-neutral-600 font-medium">
              {isNoDocenteMode
                ? 'Plazas de personal no docente y servicios. Búsqueda de candidatos afines leyendo palabras clave en el CV (PDF), sin etapas, asignaturas, idiomas acreditados ni DECA.'
                : 'Listado general, filtros avanzados y formulario de apertura de plazas colegiadas.'}
            </p>
            {isNoDocenteMode && driveScanMessage && (
              <p className="text-xs font-bold text-teal-800 bg-teal-50 border border-teal-200 rounded-xl px-3 py-1.5 mt-2 inline-block">
                {driveScanMessage}
              </p>
            )}
          </div>
        </div>

        {/* Prominent Action Buttons */}
        <div className="flex items-center gap-3 shrink-0 flex-wrap">
          {isNoDocenteMode && (
            <button
              type="button"
              onClick={handleScanDrivePdfs}
              disabled={isScanningDrivePdfs}
              className="flex items-center gap-2 px-4 sm:px-5 py-3.5 rounded-2xl bg-teal-50 hover:bg-teal-100 text-teal-900 border-2 border-teal-300 text-sm font-black transition shadow-xs cursor-pointer disabled:opacity-60"
              title="Leer e indexar el texto de los CV en PDF almacenados en Google Drive para búsquedas por palabras"
            >
              <FileText className="w-4 h-4 text-teal-700" />
              <span>{isScanningDrivePdfs ? 'Leyendo PDFs...' : 'Leer PDFs de CV (Drive)'}</span>
            </button>
          )}
          <button
            onClick={handleOpenCreateModal}
            className={`flex items-center gap-3 px-6 sm:px-7 py-3.5 sm:py-4 rounded-2xl text-white text-base font-black transition shadow-lg active:scale-98 cursor-pointer ${
              isNoDocenteMode
                ? 'bg-teal-600 hover:bg-teal-700 shadow-teal-600/30'
                : 'bg-brand-600 hover:bg-brand-700 shadow-brand-600/30'
            }`}
          >
            <Plus className="w-5 h-5 stroke-[3]" />
            <span>{isNoDocenteMode ? '+ Nueva Vacante No Docente' : '+ Nueva Vacante'}</span>
          </button>
        </div>
      </div>

      {/* KPI Metric Summary Row with large fonts & cheerful colors */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        <div className="bg-white rounded-2xl p-5 sm:p-6 border-2 border-neutral-200/90 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-black uppercase tracking-wider text-neutral-500 block">
              Total Convocatorias
            </span>
            <span className="text-3xl sm:text-4xl font-black text-neutral-950 font-sans tabular-nums mt-1 block">
              {totalVacancies}
            </span>
            <span className="text-xs text-neutral-500 font-bold">Plazas registradas</span>
          </div>
          <div className="w-13 h-13 rounded-2xl bg-neutral-100 text-neutral-800 flex items-center justify-center">
            <Briefcase className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 sm:p-6 border-2 border-emerald-200/90 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-black uppercase tracking-wider text-emerald-800 block">
              Plazas Abiertas
            </span>
            <span className="text-3xl sm:text-4xl font-black text-emerald-950 font-sans tabular-nums mt-1 block">
              {abiertasCount}
            </span>
            <span className="text-xs text-emerald-700 font-bold">Recepción activa</span>
          </div>
          <div className="w-13 h-13 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center">
            <Globe className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 sm:p-6 border-2 border-brand-200/90 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-black uppercase tracking-wider text-brand-800 block">
              En Selección / Entrevistas
            </span>
            <span className="text-3xl sm:text-4xl font-black text-brand-950 font-sans tabular-nums mt-1 block">
              {enSeleccionCount}
            </span>
            <span className="text-xs text-brand-700 font-bold">Tribunal pedagógico</span>
          </div>
          <div className="w-13 h-13 rounded-2xl bg-brand-100 text-brand-800 flex items-center justify-center">
            <Users className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 sm:p-6 border-2 border-purple-200/90 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-black uppercase tracking-wider text-purple-800 block">
              Plazas Cubiertas
            </span>
            <span className="text-3xl sm:text-4xl font-black text-purple-950 font-sans tabular-nums mt-1 block">
              {cubiertasCount}
            </span>
            <span className="text-xs text-purple-700 font-bold">Incorporadas o cerradas</span>
          </div>
          <div className="w-13 h-13 rounded-2xl bg-purple-100 text-purple-800 flex items-center justify-center">
            <CheckCircle className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Interactive Filters Bar with Larger Inputs and Display Mode Toggle */}
      <div className="bg-white p-6 sm:p-7 rounded-2xl border-2 border-neutral-200/90 shadow-xs space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          {/* Fast Search input */}
          <div className={`${isNoDocenteMode ? 'md:col-span-5' : 'md:col-span-4'} relative`}>
            <Search className="w-5 h-5 text-neutral-400 absolute left-4 top-3.5" />
            <input
              type="text"
              placeholder={
                isNoDocenteMode
                  ? 'Buscar por puesto, palabras clave en CV, código, colegio o reclutador...'
                  : 'Buscar por puesto, perfil, código, asignatura, colegio o reclutador...'
              }
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-12 pr-4 py-3.5 text-sm sm:text-base font-semibold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-brand-600 text-neutral-900 bg-neutral-50/60 shadow-2xs placeholder:text-neutral-400"
            />
          </div>

          {/* Filter by Estado */}
          <div className="md:col-span-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-4 py-3.5 text-sm font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-brand-600 bg-white text-neutral-900 shadow-2xs cursor-pointer"
            >
              <option value="all">Todos los Estados (10 Fases)</option>
              {(Object.keys(VACANCY_STATUS_CONFIG) as VacancyStatus[]).map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          {/* Filter by Colegio */}
          <div className="md:col-span-3">
            <select
              value={colegioFilter}
              onChange={(e) => setColegioFilter(e.target.value)}
              className="w-full px-4 py-3.5 text-sm font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-brand-600 bg-white text-neutral-900 shadow-2xs cursor-pointer"
            >
              <option value="all">Todos los Colegios Consolación</option>
              {schools.map((col) => (
                <option key={col.id || col.codigo} value={col.codigo}>
                  {col.codigo} · {col.nombre}
                </option>
              ))}
            </select>
          </div>

          {/* Filter by Etapa (only docente) & Display Toggle */}
          <div className={`${isNoDocenteMode ? 'md:col-span-1 justify-end' : 'md:col-span-2'} flex items-center gap-2`}>
            {!isNoDocenteMode && (
              <select
                value={etapaFilter}
                onChange={(e) => setEtapaFilter(e.target.value)}
                className="w-full px-3 py-3.5 text-sm font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-brand-600 bg-white text-neutral-900 shadow-2xs cursor-pointer"
              >
                <option value="all">Todas Etapas</option>
                <option value="AULA_03">Aula Infantil (0-3)</option>
                <option value="INF">Educación Infantil (INF)</option>
                <option value="PRIM">Educación Primaria (PRIM)</option>
                <option value="SEC">Educación Secundaria (SEC)</option>
                <option value="BACH">Bachillerato (BACH)</option>
                <option value="CFGM">Ciclos Form. Grado Medio (Tortosa)</option>
                <option value="FP">Formación Profesional (Reus)</option>
              </select>
            )}

            {/* Display Switcher (Table vs Cards) */}
            <div className="flex items-center bg-neutral-100 p-1.5 rounded-2xl border border-neutral-200 shrink-0">
              <button
                onClick={() => setDisplayMode('table')}
                className={`p-2 rounded-xl transition cursor-pointer ${
                  displayMode === 'table' ? 'bg-white text-brand-600 shadow-xs' : 'text-neutral-500 hover:text-neutral-900'
                }`}
                title="Vista de Tabla"
              >
                <ListFilter className="w-5 h-5" />
              </button>
              <button
                onClick={() => setDisplayMode('cards')}
                className={`p-2 rounded-xl transition cursor-pointer ${
                  displayMode === 'cards' ? 'bg-white text-brand-600 shadow-xs' : 'text-neutral-500 hover:text-neutral-900'
                }`}
                title="Vista de Tarjetas"
              >
                <LayoutGrid className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Quick Filter Pill Badges */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs pt-3 border-t border-neutral-200">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-neutral-600">Prioridad:</span>
            {(['all', 'Alta', 'Media', 'Normal'] as const).map((p) => (
              <button
                key={p}
                onClick={() => setPriorityFilter(p)}
                className={`px-3 py-1 rounded-xl font-bold transition cursor-pointer ${
                  priorityFilter === p
                    ? 'bg-neutral-900 text-white'
                    : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
                }`}
              >
                {p === 'all' ? 'Todas' : p}
              </button>
            ))}

            {!isNoDocenteMode && (
              <select
                aria-label="Filtrar por Perfil o Especialidad"
                value={perfilFilter}
                onChange={(e) => setPerfilFilter(e.target.value)}
                className={`ml-2 px-3 py-1.5 rounded-xl border text-xs font-bold focus:outline-none focus:border-teal-600 cursor-pointer max-w-[240px] ${
                  perfilFilter !== 'all'
                    ? 'border-teal-400 bg-teal-50 text-teal-950'
                    : 'border-neutral-200 bg-white text-neutral-800'
                }`}
              >
                <option value="all">Todos los Perfiles</option>
                {perfilesPasOptions.map((perfil) => (
                  <option key={perfil} value={perfil}>
                    {perfil}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex items-center gap-3">
            <span className="text-neutral-500 font-medium">
              Mostrando <strong className="text-neutral-900 font-bold">{filteredVacancies.length}</strong> de {vacancies.length} vacantes
            </span>
            {(statusFilter !== 'all' || colegioFilter !== 'all' || (!isNoDocenteMode && (etapaFilter !== 'all' || perfilFilter !== 'all')) || priorityFilter !== 'all' || searchQuery) && (
              <button
                onClick={() => {
                  setStatusFilter('all');
                  setColegioFilter('all');
                  setEtapaFilter('all');
                  setPerfilFilter('all');
                  setPriorityFilter('all');
                  setSearchQuery('');
                }}
                className="font-black text-brand-600 hover:underline cursor-pointer"
              >
                Restablecer filtros
              </button>
            )}
          </div>
        </div>
      </div>

      {/* VISTA 1: TABLA GENERAL DE VACANTES */}
      {displayMode === 'table' ? (
        <div className="bg-white rounded-2xl border-2 border-neutral-200/90 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="text-xs font-black uppercase tracking-wider text-neutral-600 bg-neutral-100/90 border-b-2 border-neutral-200">
                  <th className="py-4 pl-6 pr-4">Nº Registro / Puesto</th>
                  <th className="py-4 px-4">Colegio & Ubicación</th>
                  <th className="py-4 px-4">
                    {isNoDocenteMode ? 'Palabras clave CV (PDF)' : 'Etapa & Especialidad'}
                  </th>
                  <th className="py-4 px-3 text-center">Prioridad</th>
                  <th className="py-4 px-4">Estado del Proceso</th>
                  <th className="py-4 px-3 text-center">Aspirantes</th>
                  <th className="py-4 px-4">Responsable</th>
                  <th className="py-4 pr-6 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 font-medium">
                {filteredVacancies.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-14 text-center text-neutral-500">
                      <Briefcase className="w-12 h-12 text-neutral-300 mx-auto mb-3" />
                      <p className="font-bold text-lg text-neutral-900">No se encontraron convocatorias</p>
                      <p className="text-sm mt-1">Prueba modificando los filtros o el término de búsqueda.</p>
                    </td>
                  </tr>
                ) : (
                  filteredVacancies.map((vac) => {
                    const stConfig = VACANCY_STATUS_CONFIG[vac.estadoProceso] || VACANCY_STATUS_CONFIG['Abierta'];
                    const prConfig = vac.prioridad ? PRIORIDADES_CONFIG[vac.prioridad] : null;
                    const vacEtapas = getVacancyEtapas(vac);
                    const especialidadText =
                      vac.etapa === 'PAS'
                        ? (vac.subcategoriaPas || vac.nombreAsignatura || 'Sin especificar')
                        : (vac.nombreAsignatura || 'Sin especificar');
                    const titulacionesExtra = [
                      vac.primeraTitulacion ? `1ª: ${vac.primeraTitulacion}` : null,
                      vac.segundaTitulacion ? `2ª: ${vac.segundaTitulacion}` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ');

                    return (
                      <tr
                        key={vac.id}
                        className="hover:bg-brand-50/40 transition-colors group cursor-pointer"
                        onClick={() => handleOpenEditModal(vac)}
                      >
                        {/* Nº Registro & Puesto */}
                        <td className="py-4.5 pl-6 pr-4">
                          <div className="flex items-start gap-3">
                            <span className="font-mono font-black text-2xs px-2.5 py-1 rounded-xl bg-neutral-100 text-neutral-800 border border-neutral-300 shrink-0 mt-0.5">
                              {vac.numRegistro || '—'}
                            </span>
                            <div className="space-y-1">
                              <p className="font-black text-base text-neutral-950 group-hover:text-brand-600 transition-colors leading-snug">
                                {vac.puestoVacante || 'Sin denominación'}
                              </p>
                              <div className="flex items-center gap-2 text-xs text-neutral-500 flex-wrap">
                                <span className="font-bold text-neutral-700">{vac.plazas || 1} {(vac.plazas || 1) > 1 ? 'plazas' : 'plaza'}</span>
                                {vac.motivoVacante && (
                                  <>
                                    <span className="text-neutral-300">·</span>
                                    <span>{vac.motivoVacante}</span>
                                  </>
                                )}
                                {vac.fechaRegistro && (
                                  <>
                                    <span className="text-neutral-300">·</span>
                                    <span className="font-mono text-neutral-500">Alta: {vac.fechaRegistro}</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Colegio & Ubicación */}
                        <td className="py-4.5 px-4">
                          {(() => {
                            const resolvedSchool = resolveSchoolRecord(vac.codigoColegio, vac.nombreColegio, schools);
                            const displayCode = resolvedSchool?.codigo || vac.codigoColegio || '—';
                            const displayName = resolvedSchool
                              ? resolvedSchool.nombre
                              : (vac.nombreColegio ? vac.nombreColegio.split('(')[0].trim() : 'Sin centro');
                            const displayCity = resolvedSchool
                              ? resolvedSchool.ciudad
                              : (vac.nombreColegio ? vac.nombreColegio.split('(')[1]?.replace(')', '').trim() || '' : '');
                            return (
                              <div className="space-y-1">
                                <p className="font-black text-sm text-neutral-950 flex items-center gap-1.5">
                                  <Building className="w-3.5 h-3.5 text-brand-600 shrink-0" />
                                  <span className="font-mono text-2xs font-black px-1.5 py-0.5 rounded bg-brand-50 text-brand-800 border border-brand-200 shrink-0">
                                    {displayCode}
                                  </span>
                                  <span>{displayName}</span>
                                </p>
                                {displayCity && (
                                  <p className="text-xs text-neutral-500 font-medium pl-5">
                                    {displayCity}
                                  </p>
                                )}
                              </div>
                            );
                          })()}
                        </td>

                        {/* Etapa & Especialidad OR Palabras clave CV (No Docente) */}
                        <td className="py-4.5 px-4">
                          {isNonTeachingVacancy(vac) ? (
                            <div className="space-y-1.5">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-2xs font-black px-2.5 py-0.5 rounded-lg border bg-teal-100 border-teal-300 text-teal-900">
                                  No Docente
                                </span>
                                {vac.subcategoriaPas && (
                                  <span className="text-2xs font-bold text-neutral-700 bg-neutral-100 px-2 py-0.5 rounded-lg border border-neutral-200">
                                    {vac.subcategoriaPas}
                                  </span>
                                )}
                              </div>
                              {vac.keywordsCv ? (
                                <div className="flex items-center gap-1 flex-wrap">
                                  {vac.keywordsCv
                                    .split(/[,;\n]+/)
                                    .map((k) => k.trim())
                                    .filter(Boolean)
                                    .slice(0, 5)
                                    .map((kw) => (
                                      <span
                                        key={kw}
                                        className="text-2xs font-bold text-teal-900 bg-teal-50 px-2 py-0.5 rounded-lg border border-teal-200"
                                      >
                                        {kw}
                                      </span>
                                    ))}
                                </div>
                              ) : (
                                <p className="text-xs text-neutral-600 font-medium">
                                  Búsqueda en CV/PDF por puesto
                                </p>
                              )}
                            </div>
                          ) : (
                            <div className="space-y-1.5">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {isPerfilesYPasVacancy(vac) ? (
                                  <span className="text-2xs font-black px-2.5 py-0.5 rounded-lg border bg-teal-100 border-teal-300 text-teal-900">
                                    PAS
                                  </span>
                                ) : vacEtapas.length > 0 ? (
                                  vacEtapas.map((et) => {
                                    const st = etapaColorBadge[et] || { bg: 'bg-neutral-100 border-neutral-300', text: 'text-neutral-800' };
                                    return (
                                      <span key={et} className={`text-2xs font-black px-2 py-0.5 rounded-lg border ${st.bg} ${st.text}`}>
                                        {et}
                                      </span>
                                    );
                                  })
                                ) : (
                                  <span className="text-2xs font-black px-2.5 py-0.5 rounded-lg border bg-neutral-100 border-neutral-300 text-neutral-800">
                                    —
                                  </span>
                                )}
                                {!isPerfilesYPasVacancy(vac) && vac.requiereMasterHabilitacion && (
                                  <span className="text-2xs font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-lg border border-emerald-200">
                                    Máster Req.
                                  </span>
                                )}
                                {!isPerfilesYPasVacancy(vac) && vac.requiereDeca && (
                                  <span className="text-2xs font-bold text-amber-900 bg-amber-100 px-2 py-0.5 rounded-lg border border-amber-200">
                                    DECA Req.
                                  </span>
                                )}
                                {vac.requiereCatalan && (
                                  <span className="text-2xs font-bold text-sky-900 bg-sky-100 px-2 py-0.5 rounded-lg border border-sky-200">
                                    Cat./Val. Req.
                                  </span>
                                )}
                                {vac.requiereIngles && (
                                  <span className="text-2xs font-bold text-indigo-900 bg-indigo-100 px-2 py-0.5 rounded-lg border border-indigo-200">
                                    Inglés Req.
                                  </span>
                                )}
                                {vac.requiereFrances && (
                                  <span className="text-2xs font-bold text-violet-900 bg-violet-100 px-2 py-0.5 rounded-lg border border-violet-200">
                                    Francés Req.
                                  </span>
                                )}
                                {vac.ordenProximidadGeografica && (
                                  <span className="text-2xs font-bold text-teal-900 bg-teal-50 px-2 py-0.5 rounded-lg border border-teal-200">
                                    Proximidad geo.
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-neutral-800 font-bold">
                                {especialidadText}
                              </p>
                              {titulacionesExtra && (
                                <p className="text-2xs text-neutral-600 font-medium">
                                  {titulacionesExtra}
                                </p>
                              )}
                            </div>
                          )}
                        </td>

                        {/* Prioridad */}
                        <td className="py-4.5 px-3 text-center">
                          {prConfig ? (
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold border ${prConfig.badge}`}>
                              <span className={`w-2 h-2 rounded-full ${prConfig.dot}`} />
                              <span>{vac.prioridad}</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2.5 py-1 rounded-xl text-xs font-medium bg-neutral-100 text-neutral-500 border border-neutral-200">
                              —
                            </span>
                          )}
                        </td>

                        {/* Estado del Proceso */}
                        <td className="py-4.5 px-4">
                          <span
                            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-black border ${stConfig.badge} shadow-2xs`}
                          >
                            <span className={`w-2.5 h-2.5 rounded-full ${stConfig.dot}`} />
                            <span>{stConfig.label}</span>
                          </span>
                        </td>

                        {/* Candidatos Postulados */}
                        <td className="py-4.5 px-3 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            {vac.candidateIds && vac.candidateIds.length > 0 && (
                              <div className="flex -space-x-1.5 overflow-hidden">
                                {Array.from(new Set(vac.candidateIds)).slice(0, 3).map((candId) => {
                                  const cand = candidatePool.find((c) => c.id === candId);
                                  if (!cand) return null;
                                  return (
                                    <div
                                      key={cand.id}
                                      className="inline-block h-6 w-6 rounded-full ring-2 ring-white bg-gradient-to-tr from-purple-600 to-indigo-600 text-white text-2xs font-black flex items-center justify-center shadow-2xs"
                                      title={`${cand.name} (${cand.specialty})`}
                                    >
                                      {cand.name.split(' ').map((n) => n[0]).slice(0, 2).join('')}
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedVacancyForLinkedCandidates(vac);
                              }}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-600 text-purple-900 hover:text-white font-mono font-black text-xs transition-colors cursor-pointer border border-purple-200"
                              title="Ver y gestionar candidatos asignados a esta plaza"
                            >
                              <Users className="w-3.5 h-3.5" />
                              <span>{vac.candidateIds ? vac.candidateIds.length : vac.totalCandidatos}</span>
                            </button>
                          </div>
                        </td>

                        {/* Responsable de Selección */}
                        <td className="py-4.5 px-4">
                          {vac.responsableSeleccion ? (
                            <div className="flex items-center gap-1.5 text-xs text-neutral-800 font-bold">
                              <UserCheck className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                              <span>{vac.responsableSeleccion.split('(')[0]}</span>
                            </div>
                          ) : (
                            <span className="text-xs text-neutral-400 italic">Sin asignar</span>
                          )}
                        </td>

                        {/* Acciones */}
                        <td className="py-4.5 pr-6 text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => setSelectedVacancyForFicha(vac)}
                              className="p-2 text-indigo-700 hover:text-indigo-950 rounded-xl hover:bg-indigo-50 transition-colors cursor-pointer"
                              title="Ver Ficha Técnica imprimible / PDF"
                            >
                              <FileText className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => {
                                setRestoredMatchCribaState(null);
                                setSelectedVacancyForMatching(vac);
                              }}
                              className="p-2 text-amber-700 hover:text-amber-900 rounded-xl hover:bg-amber-50 transition-colors cursor-pointer"
                              title={
                                isNonTeachingVacancy(vac)
                                  ? 'Buscar candidatos afines leyendo palabras clave en su CV (PDF)'
                                  : isPerfilesYPasVacancy(vac)
                                  ? 'Buscar candidatos afines (Perfiles y PAS: 1. Colegio sin requisitos docentes)'
                                  : 'Buscar candidatos afines (Criba: 1. Colegio · 2. Zona residencia · 3. Etapa · 4. Titulación · 5. Máster · 6. Idiomas)'
                              }
                            >
                              <Sparkles className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleOpenEditModal(vac)}
                              className="p-2 text-neutral-600 hover:text-brand-600 rounded-xl hover:bg-neutral-100 transition-colors cursor-pointer"
                              title="Editar vacante"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleArchiveVacancyClick(vac)}
                              className="p-2 text-amber-700 hover:text-amber-950 rounded-xl hover:bg-amber-50 transition-colors cursor-pointer"
                              title="Archivar vacante en Archivo e Histórico"
                            >
                              <Archive className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteVacancy(vac.id, vac.puestoVacante)}
                              className="p-2 text-neutral-400 hover:text-rose-600 rounded-xl hover:bg-rose-50 transition-colors cursor-pointer"
                              title="Eliminar definitivamente"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : filteredVacancies.length === 0 ? (
        <div className="bg-white rounded-2xl border-2 border-neutral-200/90 shadow-xs p-14 text-center text-neutral-500">
          <Briefcase className="w-12 h-12 text-neutral-300 mx-auto mb-3" />
          <p className="font-bold text-lg text-neutral-900">No se encontraron convocatorias</p>
          <p className="text-sm mt-1">Prueba modificando los filtros o creando una nueva vacante con el botón superior.</p>
        </div>
      ) : (
        /* VISTA 2: CUADRÍCULA DE TARJETAS VISUALES CON ESPACIADO ELEGANTE */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredVacancies.map((vac) => {
            const stConfig = VACANCY_STATUS_CONFIG[vac.estadoProceso] || VACANCY_STATUS_CONFIG['Abierta'];
            const prConfig = vac.prioridad ? PRIORIDADES_CONFIG[vac.prioridad] : null;
            const vacEtapas = getVacancyEtapas(vac);
            const especialidadText =
              vac.etapa === 'PAS'
                ? (vac.subcategoriaPas || vac.nombreAsignatura || 'Sin especificar')
                : (vac.nombreAsignatura || 'Sin especificar');
            const titulacionesExtra = [
              vac.primeraTitulacion ? `1ª: ${vac.primeraTitulacion}` : null,
              vac.segundaTitulacion ? `2ª: ${vac.segundaTitulacion}` : null,
            ]
              .filter(Boolean)
              .join(' · ');

            return (
              <div
                key={vac.id}
                onClick={() => handleOpenEditModal(vac)}
                className="bg-white rounded-2xl p-6 sm:p-7 border-2 border-neutral-200/90 hover:border-brand-400 transition shadow-sm hover:shadow-md cursor-pointer flex flex-col justify-between group space-y-5"
              >
                <div className="space-y-4">
                  {/* Fila superior: Ref + Prioridad + Estado */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-black text-xs px-2.5 py-1 rounded-xl bg-neutral-100 text-neutral-800 border border-neutral-200">
                      {vac.numRegistro || '—'}
                    </span>
                    <div className="flex items-center gap-1.5 flex-wrap justify-end">
                      {prConfig ? (
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-xs font-bold border ${prConfig.badge}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${prConfig.dot}`} />
                          <span>{vac.prioridad}</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg text-xs font-medium bg-neutral-100 text-neutral-500 border border-neutral-200">
                          —
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-black border ${stConfig.badge}`}
                      >
                        <span className={`w-2.5 h-2.5 rounded-full ${stConfig.dot}`} />
                        <span>{stConfig.label}</span>
                      </span>
                    </div>
                  </div>

                  {/* Título y Motivo */}
                  <div>
                    <h3 className="font-black text-lg sm:text-xl text-neutral-950 group-hover:text-brand-600 transition-colors leading-snug">
                      {vac.puestoVacante || 'Sin denominación'}
                    </h3>
                    <p className="text-xs text-neutral-500 font-semibold mt-1">
                      {vac.motivoVacante ? `${vac.motivoVacante} · ` : ''}
                      {vac.fechaRegistro ? `Registrada ${vac.fechaRegistro}` : ''}
                    </p>
                  </div>

                  {/* Colegio */}
                  {(() => {
                    const resolvedSchool = resolveSchoolRecord(vac.codigoColegio, vac.nombreColegio, schools);
                    const displayCode = resolvedSchool?.codigo || vac.codigoColegio || '—';
                    const displayName = resolvedSchool
                      ? resolvedSchool.nombre
                      : (vac.nombreColegio ? vac.nombreColegio.split('(')[0].trim() : 'Sin centro');
                    const displayCity = resolvedSchool
                      ? resolvedSchool.ciudad
                      : (vac.nombreColegio ? vac.nombreColegio.split('(')[1]?.replace(')', '').trim() || '' : '');
                    return (
                      <div className="p-3 rounded-2xl bg-neutral-50 border border-neutral-200/80 space-y-1">
                        <p className="text-xs sm:text-sm font-bold text-neutral-900 flex items-center gap-1.5">
                          <Building className="w-4 h-4 text-brand-600 shrink-0" />
                          <span className="font-mono text-2xs font-black px-1.5 py-0.5 rounded bg-brand-50 text-brand-800 border border-brand-200 shrink-0">
                            {displayCode}
                          </span>
                          <span>{displayName}</span>
                        </p>
                        {displayCity && (
                          <p className="text-2xs font-semibold text-neutral-500 pl-5">
                            {displayCity}
                          </p>
                        )}
                      </div>
                    );
                  })()}

                  {/* Etapa & Especialidad OR Palabras clave CV (No Docente) */}
                  {isNonTeachingVacancy(vac) ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-black px-2.5 py-1 rounded-lg border bg-teal-100 border-teal-300 text-teal-900">
                        No Docente
                      </span>
                      {vac.keywordsCv ? (
                        vac.keywordsCv
                          .split(/[,;\n]+/)
                          .map((k) => k.trim())
                          .filter(Boolean)
                          .slice(0, 5)
                          .map((kw) => (
                            <span
                              key={kw}
                              className="text-xs font-bold text-teal-900 bg-teal-50 px-2.5 py-1 rounded-lg border border-teal-200"
                            >
                              {kw}
                            </span>
                          ))
                      ) : (
                        <span className="text-xs font-bold text-neutral-700 bg-neutral-100 px-2.5 py-1 rounded-lg border border-neutral-200">
                          {vac.subcategoriaPas || 'Búsqueda en CV (PDF)'}
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        {isPerfilesYPasVacancy(vac) ? (
                          <span className="text-xs font-black px-2.5 py-1 rounded-lg border bg-teal-100 border-teal-300 text-teal-900">
                            PAS
                          </span>
                        ) : vacEtapas.length > 0 ? (
                          vacEtapas.map((et) => {
                            const st = etapaColorBadge[et] || { bg: 'bg-neutral-100 border-neutral-300', text: 'text-neutral-800' };
                            return (
                              <span key={et} className={`text-xs font-black px-2.5 py-1 rounded-lg border ${st.bg} ${st.text}`}>
                                {et}
                              </span>
                            );
                          })
                        ) : (
                          <span className="text-xs font-black px-2.5 py-1 rounded-lg border bg-neutral-100 border-neutral-300 text-neutral-800">
                            —
                          </span>
                        )}
                        <span className="text-xs font-bold text-neutral-800 bg-neutral-100 px-2.5 py-1 rounded-lg border border-neutral-200">
                          {especialidadText}
                        </span>
                        {!isPerfilesYPasVacancy(vac) && vac.requiereMasterHabilitacion && (
                          <span className="text-2xs font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-lg border border-emerald-200">
                            Máster Req.
                          </span>
                        )}
                        {!isPerfilesYPasVacancy(vac) && vac.requiereDeca && (
                          <span className="text-2xs font-bold text-amber-900 bg-amber-100 px-2 py-0.5 rounded-lg border border-amber-200">
                            DECA Req.
                          </span>
                        )}
                        {vac.requiereCatalan && (
                          <span className="text-2xs font-bold text-sky-900 bg-sky-100 px-2 py-0.5 rounded-lg border border-sky-200">
                            Cat./Val. Req.
                          </span>
                        )}
                        {vac.requiereIngles && (
                          <span className="text-2xs font-bold text-indigo-900 bg-indigo-100 px-2 py-0.5 rounded-lg border border-indigo-200">
                            Inglés Req.
                          </span>
                        )}
                        {vac.requiereFrances && (
                          <span className="text-2xs font-bold text-violet-900 bg-violet-100 px-2 py-0.5 rounded-lg border border-violet-200">
                            Francés Req.
                          </span>
                        )}
                        {vac.ordenProximidadGeografica && (
                          <span className="text-2xs font-bold text-teal-900 bg-teal-50 px-2 py-0.5 rounded-lg border border-teal-200">
                            Proximidad geo.
                          </span>
                        )}
                      </div>
                      {titulacionesExtra && (
                        <p className="text-2xs font-semibold text-neutral-600">
                          {titulacionesExtra}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Responsable */}
                  <div className="flex items-center gap-2 text-xs text-neutral-600 font-semibold pt-1">
                    <UserCheck className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                    <span>
                      Responsable:{' '}
                      <strong className={vac.responsableSeleccion ? 'text-neutral-800' : 'text-neutral-400 font-normal italic'}>
                        {vac.responsableSeleccion || 'Sin asignar'}
                      </strong>
                    </span>
                  </div>
                </div>

                {/* Footer de la tarjeta */}
                <div className="pt-4 border-t border-neutral-100 flex items-center justify-between text-xs sm:text-sm">
                  <div className="flex items-center gap-2.5">
                    <span className="font-black text-neutral-800">
                      {vac.plazas || 1} {(vac.plazas || 1) > 1 ? 'plazas' : 'plaza'}
                    </span>
                    <span className="text-neutral-300">·</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedVacancyForLinkedCandidates(vac);
                      }}
                      className="text-purple-700 hover:text-purple-950 font-black flex items-center gap-1.5 hover:underline cursor-pointer"
                    >
                      {vac.candidateIds && vac.candidateIds.length > 0 && (
                        <div className="flex -space-x-1.5 overflow-hidden">
                          {Array.from(new Set(vac.candidateIds)).slice(0, 3).map((candId) => {
                            const cand = candidatePool.find((c) => c.id === candId);
                            if (!cand) return null;
                            return (
                              <div
                                key={cand.id}
                                className="inline-block h-5 w-5 rounded-full ring-1.5 ring-white bg-gradient-to-tr from-purple-600 to-indigo-600 text-white text-2xs font-black flex items-center justify-center"
                                title={cand.name}
                              >
                                {cand.name.split(' ').map((n) => n[0]).slice(0, 2).join('')}
                              </div>
                            );
                          })}
                        </div>
                      )}
                      <Users className="w-4 h-4" />
                      <span>
                        {vac.candidateIds
                          ? `${vac.candidateIds.length} ${vac.candidateIds.length === 1 ? 'candidato asignado' : 'candidatos asignados'}`
                          : `${vac.totalCandidatos} candidatos`}
                      </span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleArchiveVacancyClick(vac);
                      }}
                      className="p-1.5 rounded-xl bg-neutral-100 hover:bg-amber-100 text-neutral-600 hover:text-amber-900 transition-colors cursor-pointer border border-neutral-200 hover:border-amber-300"
                      title="Archivar vacante en Archivo e Histórico"
                    >
                      <Archive className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedVacancyForFicha(vac);
                      }}
                      className="px-2 py-1 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 font-bold text-xs flex items-center gap-1 transition-colors cursor-pointer border border-indigo-200"
                      title="Ver Ficha Técnica imprimible y PDF"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Ficha</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedVacancyForMatching(vac);
                      }}
                      className="px-2.5 py-1 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 font-black text-xs flex items-center gap-1 transition-colors cursor-pointer border border-amber-300 shadow-2xs"
                      title={
                        isNonTeachingVacancy(vac)
                          ? 'Buscar candidatos afines leyendo palabras clave en su CV (PDF)'
                          : isPerfilesYPasVacancy(vac)
                          ? 'Buscar candidatos afines (Perfiles y PAS: 1. Colegio/Zona sin requisitos docentes)'
                          : 'Ranking automático de candidatos afines por competencias'
                      }
                    >
                      <Sparkles className="w-3.5 h-3.5 text-amber-700" />
                      <span>{isNonTeachingVacancy(vac) ? 'Afines (CV)' : 'Ranking IA'}</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Linked Candidates Drawer / Modal */}
      {selectedVacancyForLinkedCandidates && (() => {
        const vac = selectedVacancyForLinkedCandidates;
        const uniqueLinkedIds = Array.from(new Set(vac.candidateIds || []));
        const linkedCandidates = sortCandidatesByRegistrationDateDesc(
          uniqueLinkedIds
            .map((id) => candidatePool.find((c) => c.id === id))
            .filter(Boolean) as Candidate[]
        );

        return (
          <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-2 sm:p-4">
            <div className="bg-white rounded-2xl max-w-5xl w-full p-6 sm:p-7 shadow-2xl border-2 border-neutral-200 animate-in fade-in zoom-in-95 duration-200 max-h-[94vh] flex flex-col">
              <div className="flex items-center justify-between pb-4 border-b border-neutral-200">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-purple-100 text-purple-700 flex items-center justify-center shadow-xs">
                    <Users className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-xs font-mono font-bold text-neutral-500">
                      {vac.numRegistro}
                    </span>
                    <h3 className="text-lg font-black text-neutral-950">
                      Candidatos Asignados a la Plaza
                    </h3>
                    <p className="text-xs text-neutral-600 font-medium">
                      {vac.puestoVacante} ({linkedCandidates.length} {linkedCandidates.length === 1 ? 'perfil asignado' : 'perfiles asignados'})
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setSelectedVacancyForLinkedCandidates(null)}
                  className="p-2 text-neutral-400 hover:text-neutral-900 rounded-xl hover:bg-neutral-100 cursor-pointer"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="py-4 overflow-y-auto space-y-3 flex-1">
                {linkedCandidates.length === 0 ? (
                  <div className="p-8 text-center text-neutral-500 bg-neutral-50 rounded-2xl border border-dashed border-neutral-300 space-y-3">
                    <Users className="w-10 h-10 text-neutral-400 mx-auto opacity-60" />
                    <div>
                      <p className="font-bold text-sm text-neutral-900">
                        No hay candidatos asignados a esta plaza todavía
                      </p>
                      <p className="text-xs text-neutral-500 mt-1">
                        Puedes asignar candidatos abriendo la ficha de la vacante.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedVacancyForLinkedCandidates(null);
                        handleOpenEditModal(vac);
                      }}
                      className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold transition shadow-xs inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Asignar Candidatos en la Ficha</span>
                    </button>
                  </div>
                ) : (
                  linkedCandidates.map((cand) => {
                    const candEvents = calendarEvents
                      .filter((ev) => ev.linkedType === 'candidato' && ev.linkedId === cand.id)
                      .sort((a, b) => a.date.localeCompare(b.date));

                    return (
                      <div
                        key={cand.id}
                        className="p-4 rounded-2xl border border-neutral-200 hover:border-purple-400 hover:bg-purple-50/30 transition flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="flex items-start gap-3.5 min-w-0 flex-1">
                          <div className="w-11 h-11 rounded-full bg-gradient-to-tr from-purple-600 to-indigo-600 text-white font-black text-sm flex items-center justify-center shadow-xs shrink-0">
                            {cand.name.split(' ').map((n) => n[0]).slice(0, 2).join('')}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4 className="font-black text-sm sm:text-base text-neutral-950 truncate">
                                {cand.name}
                              </h4>
                              <span className="text-xs font-mono font-bold text-brand-700 tabular-nums">
                                {cand.rating} ★
                              </span>
                            </div>
                            <p className="text-xs text-neutral-600 font-medium mt-0.5 truncate">
                              {cand.specialty} · {cand.education}
                            </p>
                            <div className="flex items-center gap-2 text-xs text-neutral-500 mt-1 flex-wrap">
                              <span className="font-semibold text-emerald-700">
                                {cand.stageLabel}
                              </span>
                              <span>·</span>
                              <span>{cand.experienceYears} años exp.</span>
                            </div>

                            {candEvents.length > 0 && (
                              <div className="mt-2 pt-2 border-t border-neutral-200/70 flex flex-wrap items-center gap-2">
                                <span className="text-2xs font-bold text-neutral-500">
                                  Citas programadas:
                                </span>
                                {candEvents.map((ev) => (
                                  <button
                                    key={ev.id}
                                    type="button"
                                    onClick={() =>
                                      setCandidateEventDraft({ editing: ev, preset: null })
                                    }
                                    className="inline-flex items-center gap-1.5 text-2xs font-bold text-indigo-800 hover:text-indigo-950 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                                    title="Ver o editar evento en calendario"
                                  >
                                    <Calendar className="w-3 h-3 shrink-0" />
                                    <span className="font-mono">{ev.date}</span>
                                    {!ev.allDay && ev.startTime && (
                                      <span className="font-mono">{ev.startTime}</span>
                                    )}
                                    <span className="truncate max-w-[180px]">{ev.title}</span>
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              openScheduleEventForAssignedCandidate(cand, {
                                numRegistro: vac.numRegistro,
                                puestoVacante: vac.puestoVacante,
                                codigoColegio: vac.codigoColegio,
                                nombreColegio: vac.nombreColegio,
                                responsableSeleccion: vac.responsableSeleccion,
                              })
                            }
                            className="px-3 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                            title="Crear entrevista, visita al colegio o reunión vinculada a este candidato"
                          >
                            <CalendarPlus className="w-3.5 h-3.5 text-indigo-600" />
                            <span>Citar / Evento</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setSelectedVacancyForLinkedCandidates(null);
                              if (onOpenCandidateProfile) {
                                onOpenCandidateProfile(cand.id);
                              } else if (onNavigateToCandidatesWithFilter) {
                                onNavigateToCandidatesWithFilter(cand.name);
                              }
                            }}
                            className="px-3.5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold transition shadow-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                          >
                            <span>Ver Ficha</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="pt-4 border-t border-neutral-200 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedVacancyForLinkedCandidates(null);
                    handleOpenEditModal(vac);
                  }}
                  className="px-3.5 py-2 rounded-xl border border-purple-200 bg-purple-50 hover:bg-purple-100 text-purple-900 text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-purple-700" />
                  <span>Modificar Asignación de Candidatos</span>
                </button>

                <button
                  onClick={() => {
                    setSelectedVacancyForLinkedCandidates(null);
                    if (onNavigateToCandidatesWithFilter) {
                      onNavigateToCandidatesWithFilter(vac.puestoVacante);
                    }
                  }}
                  className="px-4 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  Abrir en Módulo de Candidatos
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Formulario / Modal de Creación y Edición de Vacante */}
      <VacancyFormModal
        isOpen={isModalOpen}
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
        existingVacancies={allVacancies}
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

      {/* Modal de Búsqueda y Ranking Automático de Candidatos */}
      {selectedVacancyForMatching && (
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
      )}

      {/* Modal de Ficha Técnica Imprimible y PDF */}
      {selectedVacancyForFicha && (
        <VacancyFichaPrintModal
          isOpen={true}
          onClose={() => setSelectedVacancyForFicha(null)}
          vacancy={selectedVacancyForFicha}
          assignedCandidates={candidatePool.filter((c) =>
            (selectedVacancyForFicha.candidateIds || []).includes(c.id)
          )}
          theme={theme}
        />
      )}

      {/* Modal para programar o editar entrevista/visita vinculado a un candidato asignado */}
      {candidateEventDraft && (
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
              setToastMessage(`Evento "${evt.title}" guardado en el calendario.`);
              setTimeout(() => setToastMessage(null), 3500);
            } catch (error) {
              console.error('[VacanciesView] Error guardando evento:', error);
              setToastMessage('No se pudo guardar el evento en Supabase.');
              setTimeout(() => setToastMessage(null), 3500);
            }
          }}
          onDelete={async (eventId) => {
            try {
              await deleteCalendarEventRemote(eventId);
              setToastMessage('Evento eliminado del calendario.');
              setTimeout(() => setToastMessage(null), 3500);
            } catch (error) {
              console.error('[VacanciesView] Error eliminando evento:', error);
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
      )}

      {/* Floating Feedback Toast */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-neutral-900 text-white text-sm font-bold px-5 py-3.5 rounded-2xl shadow-2xl border border-neutral-700 animate-in fade-in slide-in-from-bottom-2 duration-200 flex items-center gap-3">
          <Sparkles className="w-5 h-5 text-amber-400" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
};
