/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Menu, Bell, Search, Sparkles } from 'lucide-react';
import {
  NavItemId,
  ThemeId,
  Candidate,
  CandidateDetailed,
  VacancyItem,
  CalendarEvent,
  ArchiveRecordCandidate,
  ArchiveRecordVacancy,
  CandidateCourseHistoryEntry,
  MotivoArchivoCandidato,
  MotivoArchivoVacante,
  CribaReturnContext,
  CandidateNextCourseAlert,
  CandidateNextCourseNote,
} from './types';
import { THEME_OPTIONS } from './data/mockData';
import { GoogleIntegrationSettings, INITIAL_GOOGLE_SETTINGS } from './data/settingsMock';
import { MOTIVOS_CANDIDATOS_CONFIG, MOTIVOS_VACANTES_CONFIG } from './data/archiveMock';
import { getCandidateDetails } from './data/candidateDetailsMock';
import {
  getFundacionSettings,
  saveFundacionSettings,
  getSchoolsSettings,
  saveSchoolsSettings,
  resolveSchoolRecord,
  getDropdownsBundle,
  getDropdownsSyncMeta,
  markDropdownsSynced,
  mergeRemoteDropdownsSettings,
  ensurePerSchoolExaminadoresFromLiveSchools,
  getTaxonomiesBundle,
  getTaxonomiesSyncMeta,
  markTaxonomiesSynced,
  mergeRemoteTaxonomiesSettings,
  getUsersAccessBundle,
  getUsersAccessSyncMeta,
  markUsersAccessSynced,
  mergeRemoteUsersAccessSettings,
} from './utils/fundacionStorage';
import { buildVacancyRegistrationNumber } from './utils/vacancyCode';
import { isCandidateVisibleInCourse, normalizeAcademicYearLabel } from './utils/candidateCourseFilter';
import { dedupeCandidatesById, sortCandidatesByRegistrationDateDesc } from './utils/candidateDateSort';
import { isNonTeachingVacancy } from './utils/vacancyMatching';
import { runAutomatic1YearRgpdArchiving } from './utils/autoArchiveRgpd';
import { DEFAULT_SYSTEM_LOGO_URL } from './components/ConsolacionLogo';
import { Sidebar } from './components/Sidebar';
import { DashboardHeader } from './components/DashboardHeader';
import { KpiCards } from './components/KpiCards';
import { DashboardPulseStats } from './components/DashboardPulseStats';
import { DistributionBlock } from './components/DistributionBlock';
import { VacanciesBlock } from './components/VacanciesBlock';
import { RecentGoogleFormsModule } from './components/RecentGoogleFormsModule';
import { RecentActivityAndInterviews } from './components/RecentActivityAndInterviews';
import { CandidatesView } from './components/candidates/CandidatesView';
import { OpenVacancyMatchBanner } from './components/candidates/OpenVacancyMatchBanner';
import { VacanciesView } from './components/vacancies/VacanciesView';
import { CalendarView } from './components/calendar/CalendarView';
import { ReportsView } from './components/reports/ReportsView';
import { CompareView } from './components/compare/CompareView';
import { ArchiveView } from './components/archive/ArchiveView';
import { SettingsTab, SettingsView } from './components/settings/SettingsView';
import { PlaceholderView } from './components/PlaceholderView';
import { CandidateModal } from './components/CandidateModal';
import { NewVacancyModal } from './components/NewVacancyModal';
import { SearchModal } from './components/SearchModal';
import { KeywordSearchView } from './components/search/KeywordSearchView';
import { LogoutModal } from './components/LogoutModal';
import { useAuth } from './context/AuthContext';
import { LoginView } from './components/auth/LoginView';
import {
  subscribeCandidates,
  subscribeVacancies,
  subscribeSchools,
  subscribeFundacionSettings,
  subscribeGoogleFormsSettings,
  subscribeDropdownsSettings,
  subscribeTaxonomiesSettings,
  subscribeEvents,
  ensureSchoolsInitialized,
  saveCandidate,
  deleteCandidates,
  saveVacancy,
  deleteVacancy,
  subscribeArchivedCandidates,
  saveArchivedCandidate,
  deleteArchivedCandidate,
  deleteArchivedCandidates,
  subscribeArchivedVacancies,
  saveArchivedVacancy,
  deleteArchivedVacancy,
  saveEvent,
  saveDropdownsSettingsRemote,
  saveTaxonomiesSettingsRemote,
  subscribeUsersAccessSettings,
  saveUsersAccessSettingsRemote,
} from './services/supabaseData';
import { setConfiguredDriveRootFolderId } from './services/googleDrive';
import {
  fetchCandidatesFromSupabase,
  fetchVacanciesFromSupabase,
  fetchAppRecords,
  invalidateCandidatesCache,
  isSupabaseConfigured,
} from './services/supabase';
import type { MergeClusterPayload } from './components/candidates/DuplicateCandidatesPanel';

export default function App() {
  const { user, isAuthorized, loading: authLoading, logout } = useAuth();
  const [currentNav, setCurrentNav] = useState<NavItemId>('panel');
  const [themeId, setThemeId] = useState<ThemeId>('academic-blue');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [academicYear, setAcademicYear] = useState('2026/27');

  // Fundacion Settings (logo and info)
  const [fundacion, setFundacion] = useState(getFundacionSettings());
  const [googleSettings, setGoogleSettings] = useState<GoogleIntegrationSettings>(INITIAL_GOOGLE_SETTINGS);
  const [initialSettingsTab, setInitialSettingsTab] = useState<SettingsTab | undefined>(undefined);

  React.useEffect(() => {
    const handleSettingsChanged = () => {
      setFundacion(getFundacionSettings());
    };
    window.addEventListener('fundacion_settings_changed', handleSettingsChanged);
    return () => {
      window.removeEventListener('fundacion_settings_changed', handleSettingsChanged);
    };
  }, []);

  React.useEffect(() => subscribeFundacionSettings((settings) => {
    setFundacion(settings);
    saveFundacionSettings(settings);
  }), []);

  React.useEffect(() => subscribeGoogleFormsSettings((cfg) => {
    setGoogleSettings(cfg);
    setConfiguredDriveRootFolderId(cfg.driveFolderRootId || cfg.driveFolderRootUrl);
  }), []);

  React.useEffect(() => {
    if (isSupabaseConfigured() && getDropdownsSyncMeta().pendingSync) {
      const localBundle = getDropdownsBundle();
      void saveDropdownsSettingsRemote(localBundle)
        .then(() => markDropdownsSynced(localBundle.updatedAt))
        .catch(() => {});
    }
    return subscribeDropdownsSettings((remoteBundle) => {
      const status = mergeRemoteDropdownsSettings(remoteBundle);
      if (status === 'kept_local' && isSupabaseConfigured()) {
        const localBundle = getDropdownsBundle();
        void saveDropdownsSettingsRemote(localBundle)
          .then(() => markDropdownsSynced(localBundle.updatedAt))
          .catch(() => {});
      }
    });
  }, []);

  React.useEffect(() => {
    if (isSupabaseConfigured() && getTaxonomiesSyncMeta().pendingSync) {
      const localTax = getTaxonomiesBundle();
      void saveTaxonomiesSettingsRemote(localTax.items, localTax.updatedAt)
        .then(() => markTaxonomiesSynced(localTax.updatedAt))
        .catch(() => {});
    }
    return subscribeTaxonomiesSettings((items, remoteUpdatedAt) => {
      const status = mergeRemoteTaxonomiesSettings(items, remoteUpdatedAt);
      if (status === 'kept_local' && isSupabaseConfigured()) {
        const localTax = getTaxonomiesBundle();
        void saveTaxonomiesSettingsRemote(localTax.items, localTax.updatedAt)
          .then(() => markTaxonomiesSynced(localTax.updatedAt))
          .catch(() => {});
      }
    });
  }, []);

  React.useEffect(() => {
    const pushPendingUsersIfAny = () => {
      if (!isSupabaseConfigured() || !getUsersAccessSyncMeta().pendingSync) return;
      const localUsers = getUsersAccessBundle();
      void saveUsersAccessSettingsRemote(localUsers.items, localUsers.updatedAt)
        .then(() => markUsersAccessSynced(localUsers.updatedAt))
        .catch(() => {});
    };

    pushPendingUsersIfAny();
    window.addEventListener('users_access_changed', pushPendingUsersIfAny);

    const unsubRemote = subscribeUsersAccessSettings((items, remoteUpdatedAt) => {
      const status = mergeRemoteUsersAccessSettings(items, remoteUpdatedAt);
      if (status === 'kept_local' && isSupabaseConfigured()) {
        const localUsers = getUsersAccessBundle();
        void saveUsersAccessSettingsRemote(localUsers.items, localUsers.updatedAt)
          .then(() => markUsersAccessSynced(localUsers.updatedAt))
          .catch(() => {});
      }
    });

    return () => {
      window.removeEventListener('users_access_changed', pushPendingUsersIfAny);
      unsubRemote();
    };
  }, []);

  // Candidates, Vacancies & Archive global state synced with Supabase
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [candidateDetailedMap, setCandidateDetailedMap] = useState<Record<string, any>>({});
  const [vacancies, setVacancies] = useState<VacancyItem[]>([]);
  const [archivedCandidates, setArchivedCandidates] = useState<ArchiveRecordCandidate[]>([]);
  const [archivedVacancies, setArchivedVacancies] = useState<ArchiveRecordVacancy[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>([]);

  const activeCandidatesForCourse = React.useMemo(
    () =>
      sortCandidatesByRegistrationDateDesc(
        candidates.filter((c) =>
          isCandidateVisibleInCourse(c, candidateDetailedMap[c.id], academicYear, archivedCandidates)
        )
      ),
    [candidates, candidateDetailedMap, academicYear, archivedCandidates]
  );

  React.useEffect(() => {
    let unsubCandidates = () => {};
    let unsubVacancies = () => {};
    let unsubSchools = () => {};
    let unsubArchivedCandidates = () => {};
    let unsubArchivedVacancies = () => {};
    let unsubEvents = () => {};

    const loadData = async () => {
      try {
        const [candRes, vacRes, archivedCand, archivedVac] = await Promise.all([
          fetchCandidatesFromSupabase(), fetchVacanciesFromSupabase(),
          fetchAppRecords<ArchiveRecordCandidate>('archived_candidates'),
          fetchAppRecords<ArchiveRecordVacancy>('archived_vacancies'),
        ]);
        setCandidates(sortCandidatesByRegistrationDateDesc(dedupeCandidatesById(candRes.candidates)));
        setCandidateDetailedMap(candRes.detailedMap);
        setVacancies(vacRes);
        setArchivedCandidates(archivedCand);
        setArchivedVacancies(archivedVac);
      } catch (error) {
        console.error('[Supabase initial load failed]', error);
      }

      // Seed the official school directory only when Supabase has no rows.
      try {
        await ensureSchoolsInitialized();
      } catch (error) {
        console.error('[Supabase school directory initialization failed]', error);
      }
      unsubSchools = subscribeSchools((liveSchools) => {
        if (liveSchools && liveSchools.length > 0) {
          saveSchoolsSettings(liveSchools);
          const syncRes = ensurePerSchoolExaminadoresFromLiveSchools(liveSchools);
          if (syncRes.added > 0 && isSupabaseConfigured()) {
            void saveDropdownsSettingsRemote(syncRes.bundle)
              .then(() => markDropdownsSynced(syncRes.bundle.updatedAt))
              .catch(() => {});
          }
        }
      });
      unsubCandidates = subscribeCandidates((liveCandidates, detailedMap) => {
        const sorted = sortCandidatesByRegistrationDateDesc(dedupeCandidatesById(liveCandidates));
        setCandidates(sorted);
        setCandidateDetailedMap(detailedMap);
        void runAutomatic1YearRgpdArchiving(
          sorted,
          detailedMap,
          archivedCandidates,
          (newRecords, idsToRemove) => {
            const idSet = new Set(idsToRemove);
            setCandidates((prev) => prev.filter((c) => !idSet.has(c.id)));
            setCandidateDetailedMap((prev) => {
              const next = { ...prev };
              idsToRemove.forEach((id) => delete next[id]);
              return next;
            });
            setArchivedCandidates((prev) => [...newRecords, ...prev]);
          },
          showToast
        );
      });
      unsubVacancies = subscribeVacancies(setVacancies);
      unsubArchivedCandidates = subscribeArchivedCandidates((records) => {
        setArchivedCandidates(records);
      });
      unsubArchivedVacancies = subscribeArchivedVacancies((records) => {
        setArchivedVacancies(records);
      });
      unsubEvents = subscribeEvents(setCalendarEvents);
    };

    loadData();

    // Refresh the cached candidate data after imports.
    const handleSupabaseEvent = async () => {
      try {
        invalidateCandidatesCache();
        const candRes = await fetchCandidatesFromSupabase();
        setCandidates(sortCandidatesByRegistrationDateDesc(dedupeCandidatesById(candRes.candidates)));
        setCandidateDetailedMap(candRes.detailedMap);
      } catch (e) {
        console.error('[Supabase reload error]', e);
      }
    };
    window.addEventListener('supabase_candidates_updated', handleSupabaseEvent);

    return () => {
      unsubCandidates();
      unsubVacancies();
      unsubSchools();
      unsubArchivedCandidates();
      unsubArchivedVacancies();
      unsubEvents();
      window.removeEventListener('supabase_candidates_updated', handleSupabaseEvent);
    };
  }, []);

  // Modals and selection state
  const [selectedCandidate, setSelectedCandidate] = useState<Candidate | null>(null);
  const [selectedCandidateIdForProfile, setSelectedCandidateIdForProfile] = useState<string>('');
  const [selectedCandidateTabForProfile, setSelectedCandidateTabForProfile] = useState<1 | 2 | 3 | 4 | 5 | undefined>(undefined);
  const [pendingCribaReturn, setPendingCribaReturn] = useState<CribaReturnContext | null>(null);
  const [resumeCribaContext, setResumeCribaContext] = useState<CribaReturnContext | null>(null);
  const [keywordSearchQuery, setKeywordSearchQuery] = useState<string>('');
  const [isNewVacancyOpen, setIsNewVacancyOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isLogoutOpen, setIsLogoutOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const currentTheme = THEME_OPTIONS.find((t) => t.id === themeId) || THEME_OPTIONS[0];

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const handleOpenCandidateFullProfile = (cand: Candidate, tabId?: 1 | 2 | 3 | 4 | 5) => {
    setPendingCribaReturn(null);
    setSelectedCandidateIdForProfile(cand.id);
    setSelectedCandidateTabForProfile(tabId);
    setCurrentNav('candidatos');
  };

  const handleAssignCandidatesToVacancy = async (vacancyId: string, candidateIds: string[]) => {
    if (candidateIds.length === 0) return;
    let targetUpdated: VacancyItem | undefined;
    const updated = vacancies.map((v) => {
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
    });
    setVacancies(updated);
    if (targetUpdated) {
      try {
        await saveVacancy(targetUpdated);
        showToast(`${candidateIds.length} candidato(s) asignado(s) a la plaza y guardados en Supabase.`);
      } catch (e) {
        console.error(e);
        showToast('Asignados localmente (error al guardar en Supabase).');
      }
    }
  };

  const handleCandidateDetailedUpdated = async (
    updatedCand: Candidate,
    updatedDet: CandidateDetailed
  ) => {
    setCandidates((prev) =>
      prev.map((c) => (c.id === updatedCand.id ? updatedCand : c))
    );
    setCandidateDetailedMap((prev) => ({
      ...prev,
      [updatedCand.id]: updatedDet,
    }));
    await saveCandidate(updatedCand, updatedDet);
  };

  const handleArchiveCandidatesList = async (
    items: Array<{ candidate: Candidate; detailed?: CandidateDetailed }>,
    cursoEscolar: string,
    anioNatural: number,
    motivo: MotivoArchivoCandidato,
    observaciones: string
  ) => {
    if (items.length === 0) return;

    const motivoCfg = MOTIVOS_CANDIDATOS_CONFIG[motivo];
    const nowDateStr = new Date().toLocaleDateString('es-ES', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
    const stamp = Date.now();

    const newArchiveRecords: ArchiveRecordCandidate[] = items.map(({ candidate, detailed }, idx) => {
      const det = detailed || candidateDetailedMap[candidate.id] || getCandidateDetails(candidate);
      const colegioPreferente =
        det.postulaA?.colegiosInteres?.[0] || candidate.city || 'Colegio Consolación';
      const etapaStr =
        det.postulaA?.nivelesEducativos?.join(', ') || candidate.department || '';
      const cleanObs =
        observaciones.trim() ||
        motivoCfg?.desc ||
        'Archivado desde el directorio de Candidatos.';

      const archiveHistoryEntry: CandidateCourseHistoryEntry = {
        id: `hist-${stamp}-${idx}`,
        cursoEscolar,
        fecha: nowDateStr,
        accion: 'archivado',
        motivoLabel: motivoCfg?.label || motivo,
        observaciones: cleanObs,
      };
      const prevHistory =
        det.historialCursos || candidate.historialCursos || [];
      const nextHistory = [archiveHistoryEntry, ...prevHistory];

      const updatedCand: Candidate = {
        ...candidate,
        cursoEscolar,
        historialCursos: nextHistory,
      };
      const updatedDet: CandidateDetailed = {
        ...det,
        cursoEscolar,
        historialCursos: nextHistory,
      };

      return {
        id: `arch-cand-${candidate.id}-${stamp}-${idx}`,
        candidateId: candidate.id,
        candidateName: candidate.name,
        email: candidate.email || det.personal?.email || '',
        phone: candidate.phone || det.personal?.telefono || '',
        specialty: candidate.specialty,
        department: candidate.department,
        colegioPreferente,
        etapa: etapaStr,
        puntuacion: det.valoracion?.reportes?.baremoCalculado || candidate.rating,
        cursoEscolar,
        anioNatural,
        fechaArchivo: nowDateStr,
        motivoArchivo: motivo,
        motivoLabel: motivoCfg?.label || motivo,
        observaciones: cleanObs,
        deseaContinuarProximoCurso: motivo === 'bolsa_reserva',
        historialCursos: nextHistory,
        originalCandidate: updatedCand,
        originalDetailed: updatedDet,
      };
    });

    const idsToArchive = items.map((i) => i.candidate.id);
    const idSet = new Set(idsToArchive);

    // Actualizar estado activo y de archivo inmediatamente
    setCandidates((prev) => prev.filter((c) => !idSet.has(c.id)));
    setCandidateDetailedMap((prev) => {
      const next = { ...prev };
      idsToArchive.forEach((id) => {
        delete next[id];
      });
      return next;
    });
    if (idSet.has(selectedCandidateIdForProfile)) {
      setSelectedCandidateIdForProfile('');
    }
    setArchivedCandidates((prev) => [...newArchiveRecords, ...prev]);

    try {
      await Promise.all(
        newArchiveRecords.map((rec) => saveArchivedCandidate(rec))
      );
      await deleteCandidates(idsToArchive);
    } catch (error) {
      console.error('Error al persistir archivo de candidatos:', error);
      showToast('Error al sincronizar el archivo en Supabase.');
    }
  };

  const handleArchiveVacancyRecord = async (
    vac: VacancyItem,
    curso: string,
    motivo: MotivoArchivoVacante,
    observaciones: string,
    anioNatural = 2026
  ) => {
    const motivoCfg = MOTIVOS_VACANTES_CONFIG[motivo];
    const newRecord: ArchiveRecordVacancy = {
      id: `arch-vac-${vac.id}-${Date.now()}`,
      vacancyId: vac.id,
      codigoConvocatoria: vac.numRegistro,
      puestoVacante: vac.puestoVacante,
      colegio: vac.nombreColegio,
      etapa: vac.etapa,
      asignatura: vac.nombreAsignatura,
      cursoEscolar: curso,
      anioNatural,
      fechaArchivo: new Date().toLocaleDateString('es-ES', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      }),
      motivoArchivo: motivo,
      motivoLabel: motivoCfg?.label || motivo,
      postulantesHistoricos: vac.totalCandidatos || 0,
      observaciones: observaciones.trim() || motivoCfg?.desc || 'Archivado desde Archivo e Histórico.',
      originalVacancy: vac,
    };

    setVacancies((prev) => prev.filter((v) => v.id !== vac.id));
    setArchivedVacancies((prev) => [newRecord, ...prev]);

    try {
      await saveArchivedVacancy(newRecord);
      await deleteVacancy(vac.id);
    } catch (error) {
      console.error('Error al archivar vacante:', error);
      showToast('Error al guardar el archivo de la vacante.');
    }
  };

  const buildRestoredCandidatePayload = (
    record: ArchiveRecordCandidate,
    options?: { targetCourse?: string; renew?: boolean; note?: string }
  ): { restoredCand: Candidate; restoredDetailed: CandidateDetailed } => {
    const nowDateStr = new Date().toLocaleDateString('es-ES', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
    const baseCand: Candidate = record.originalCandidate || {
      id: record.candidateId,
      name: record.candidateName,
      email: record.email || '',
      phone: record.phone || '',
      department: record.department,
      specialty: record.specialty,
      stage: 'revision',
      stageLabel: 'Revisión Curricular',
      source: 'Portal Claustro',
      experienceYears: 2,
      education: record.specialty,
      bilingualLevel: 'B2',
      rating: record.puntuacion || 4.5,
      appliedDate: nowDateStr,
      tags: ['Reactivado'],
    };
    const baseDetailed: CandidateDetailed =
      record.originalDetailed || candidateDetailedMap[baseCand.id] || getCandidateDetails(baseCand);

    const isRenew = Boolean(options?.renew);
    const targetCourse = options?.targetCourse || academicYear || record.cursoEscolar;
    const prevHistory =
      record.historialCursos ||
      baseDetailed.historialCursos ||
      baseCand.historialCursos ||
      [];

    const newEntry: CandidateCourseHistoryEntry = {
      id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      cursoEscolar: targetCourse,
      fecha: nowDateStr,
      accion: isRenew ? 'renovado' : 'reactivado',
      motivoLabel: isRenew
        ? `Renovado desde ${record.cursoEscolar} a ${targetCourse}`
        : `Reactivado desde archivo (${record.cursoEscolar})`,
      observaciones: options?.note?.trim() || record.observaciones,
    };
    const nextHistory = [newEntry, ...prevHistory];

    const filteredTags = (baseCand.tags || []).filter(
      (t) => !t.startsWith('Renovado ') && t !== 'Reactivado'
    );
    const nextTags = isRenew
      ? [`Renovado ${targetCourse}`, ...filteredTags]
      : ['Reactivado', ...filteredTags];

    const nextStage =
      baseCand.stage === 'descartado' ? 'revision' : baseCand.stage;
    const nextStageLabel =
      baseCand.stage === 'descartado'
        ? isRenew
          ? `Revisión (${targetCourse})`
          : 'Revisión Curricular'
        : baseCand.stageLabel;

    const restoredCand: Candidate = {
      ...baseCand,
      stage: nextStage,
      stageLabel: nextStageLabel,
      tags: Array.from(new Set(nextTags)),
      cursoEscolar: targetCourse,
      renovadoDesdeCurso: isRenew ? record.cursoEscolar : baseCand.renovadoDesdeCurso,
      historialCursos: nextHistory,
    };

    const nextEstadoGeneral =
      baseDetailed.estadoGeneral === 'Descartado' ? 'En Proceso' : baseDetailed.estadoGeneral;

    const restoredDetailed: CandidateDetailed = {
      ...baseDetailed,
      estadoGeneral: nextEstadoGeneral,
      cursoEscolar: targetCourse,
      renovadoDesdeCurso: isRenew ? record.cursoEscolar : baseDetailed.renovadoDesdeCurso,
      historialCursos: nextHistory,
    };

    return { restoredCand, restoredDetailed };
  };

  const handleReactivateCandidateRecord = async (record: ArchiveRecordCandidate) => {
    const { restoredCand, restoredDetailed } = buildRestoredCandidatePayload(record, { renew: false });

    setArchivedCandidates((prev) => prev.filter((r) => r.id !== record.id));
    setCandidates((prev) =>
      sortCandidatesByRegistrationDateDesc(
        prev.some((c) => c.id === restoredCand.id)
          ? prev.map((c) => (c.id === restoredCand.id ? restoredCand : c))
          : [restoredCand, ...prev]
      )
    );
    setCandidateDetailedMap((prev) => ({
      ...prev,
      [restoredCand.id]: restoredDetailed,
    }));

    try {
      await saveCandidate(restoredCand, restoredDetailed);
      await deleteArchivedCandidate(record.id);
      showToast(`Expediente de ${restoredCand.name} reactivado en Candidatos.`);
    } catch (error) {
      console.error('Error al reactivar candidato:', error);
      showToast('Error al reactivar el candidato en Supabase.');
    }
  };

  const handleRenewCandidateRecords = async (
    records: ArchiveRecordCandidate[],
    targetCourse: string,
    note?: string
  ) => {
    if (!records.length) return;
    const restoredList = records.map((rec) => ({
      recordId: rec.id,
      ...buildRestoredCandidatePayload(rec, { targetCourse, renew: true, note }),
    }));
    const recordIds = new Set(records.map((r) => r.id));

    setArchivedCandidates((prev) => prev.filter((r) => !recordIds.has(r.id)));
    setCandidates((prev) => {
      const existingIds = new Set(prev.map((c) => c.id));
      const updatedExisting = prev.map((c) => {
        const match = restoredList.find((item) => item.restoredCand.id === c.id);
        return match ? match.restoredCand : c;
      });
      const newlyAdded = restoredList
        .map((item) => item.restoredCand)
        .filter((c) => !existingIds.has(c.id));
      return sortCandidatesByRegistrationDateDesc([...newlyAdded, ...updatedExisting]);
    });
    setCandidateDetailedMap((prev) => {
      const next = { ...prev };
      restoredList.forEach(({ restoredCand, restoredDetailed }) => {
        next[restoredCand.id] = restoredDetailed;
      });
      return next;
    });

    try {
      await Promise.all(
        restoredList.map(async ({ recordId, restoredCand, restoredDetailed }) => {
          await saveCandidate(restoredCand, restoredDetailed);
          await deleteArchivedCandidate(recordId);
        })
      );
      showToast(
        records.length === 1
          ? `${records[0].candidateName} renovado/a para el curso ${targetCourse} conservando todo su historial.`
          : `${records.length} candidatos renovados para el curso ${targetCourse} conservando sus historiales.`
      );
    } catch (error) {
      console.error('Error al renovar candidatos:', error);
      showToast('Error al sincronizar la renovación de curso en Supabase.');
    }
  };

  const handleDeleteArchivedCandidates = async (records: ArchiveRecordCandidate[]) => {
    if (!records.length) return;
    const archiveIdsToDelete = Array.from(new Set(records.map((r) => r.id)));
    const archiveIdSet = new Set(archiveIdsToDelete);

    const remainingArchived = archivedCandidates.filter((r) => !archiveIdSet.has(r.id));
    const remainingCandidateIdRefs = new Set(
      remainingArchived.map((r) => r.candidateId).filter(Boolean)
    );

    const linkedCandidateIdsToDelete = Array.from(
      new Set(
        records
          .map((r) => r.candidateId)
          .filter((cid): cid is string => Boolean(cid) && !remainingCandidateIdRefs.has(cid))
      )
    );
    const linkedCandIdSet = new Set(linkedCandidateIdsToDelete);
    const existingActiveCandIdsToDelete = linkedCandidateIdsToDelete.filter((cid) =>
      candidates.some((c) => c.id === cid)
    );

    const touchedVacancies: VacancyItem[] = [];
    vacancies.forEach((vac) => {
      const ids = vac.candidateIds || [];
      if (ids.some((id) => linkedCandIdSet.has(id))) {
        const nextIds = ids.filter((id) => !linkedCandIdSet.has(id));
        touchedVacancies.push({
          ...vac,
          candidateIds: nextIds,
          totalCandidatos: nextIds.length,
        });
      }
    });
    const touchedVacMap = new Map(touchedVacancies.map((v) => [v.id, v]));

    setArchivedCandidates(remainingArchived);
    if (existingActiveCandIdsToDelete.length > 0) {
      const activeDelSet = new Set(existingActiveCandIdsToDelete);
      setCandidates((prev) => prev.filter((c) => !activeDelSet.has(c.id)));
      setCandidateDetailedMap((prev) => {
        const next = { ...prev };
        existingActiveCandIdsToDelete.forEach((cid) => {
          delete next[cid];
        });
        return next;
      });
      if (selectedCandidateIdForProfile && activeDelSet.has(selectedCandidateIdForProfile)) {
        setSelectedCandidateIdForProfile('');
      }
    }
    if (touchedVacancies.length > 0) {
      setVacancies((prev) => prev.map((v) => touchedVacMap.get(v.id) || v));
    }

    try {
      await deleteArchivedCandidates(archiveIdsToDelete);
      if (existingActiveCandIdsToDelete.length > 0) {
        await deleteCandidates(existingActiveCandIdsToDelete);
      }
      if (touchedVacancies.length > 0) {
        await Promise.all(touchedVacancies.map((v) => saveVacancy(v)));
      }
      invalidateCandidatesCache();
      showToast(
        records.length === 1
          ? `${records[0].candidateName} eliminado definitivamente del Archivo e Histórico.`
          : `${records.length} candidatos eliminados definitivamente del Archivo e Histórico.`
      );
    } catch (error) {
      console.error('Error al borrar definitivamente candidatos del archivo:', error);
      showToast('Error al eliminar definitivamente los registros en Supabase.');
    }
  };

  const handleIncludeCandidatesInBolsa = async (
    items: Array<{ candidate: Candidate; detailed?: CandidateDetailed }>,
    options: {
      sourceCourse: string;
      targetCourse: string;
      anioNatural: number;
      observaciones: string;
      keepActiveInNextCourse: boolean;
      alertaProximoCurso?: CandidateNextCourseAlert;
      notaProximoCurso?: CandidateNextCourseNote;
    }
  ) => {
    if (!items.length) return;
    const {
      sourceCourse,
      targetCourse,
      anioNatural,
      observaciones,
      keepActiveInNextCourse,
      alertaProximoCurso,
      notaProximoCurso,
    } = options;
    const obsTrim = observaciones.trim();

    const enrichWithPlanning = (cand: Candidate, det?: CandidateDetailed) => {
      const base = det || candidateDetailedMap[cand.id] || getCandidateDetails(cand);
      const prevNotes = Array.isArray(base.notasProximoCurso) ? base.notasProximoCurso : [];
      const nextNotes = notaProximoCurso
        ? [{ ...notaProximoCurso, id: `${notaProximoCurso.id}-${cand.id}` }, ...prevNotes]
        : prevNotes;
      const nextDetailed: CandidateDetailed = {
        ...base,
        alertaProximoCurso: alertaProximoCurso || base.alertaProximoCurso,
        notasProximoCurso: nextNotes,
      };
      return { candidate: cand, detailed: nextDetailed };
    };

    if (!keepActiveInNextCourse) {
      const combinedObs = obsTrim
        ? `Reservado para curso sucesivo ${targetCourse}. ${obsTrim}`
        : `Reservado para curso sucesivo ${targetCourse} (Bolsa de Reserva).`;
      const enrichedItems = items.map(({ candidate, detailed }) => enrichWithPlanning(candidate, detailed));
      await handleArchiveCandidatesList(enrichedItems, sourceCourse, anioNatural, 'bolsa_reserva', combinedObs);
      showToast(
        items.length === 1
          ? `${items[0].candidate.name} guardado en Archivo e Histórico → Bolsa de Reserva (${targetCourse}).`
          : `${items.length} candidatos guardados en Archivo e Histórico → Bolsa de Reserva (${targetCourse}).`
      );
      return;
    }

    const nowDateStr = new Date().toLocaleDateString('es-ES', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
    const stamp = Date.now();
    const motivoCfg = MOTIVOS_CANDIDATOS_CONFIG.bolsa_reserva;

    const updatedPairs: Array<{
      updatedCand: Candidate;
      updatedDet: CandidateDetailed;
      bolsaArchiveRecord: ArchiveRecordCandidate;
    }> = items.map(({ candidate, detailed }, idx) => {
      const baseDet = detailed || candidateDetailedMap[candidate.id] || getCandidateDetails(candidate);
      const entryNote = obsTrim || `Incluido para el curso sucesivo ${targetCourse} y custodiado en Bolsa de Reserva.`;

      const newHistoryEntry: CandidateCourseHistoryEntry = {
        id: `hist-bolsa-${stamp}-${idx}`,
        cursoEscolar: targetCourse,
        fecha: nowDateStr,
        accion: 'renovado',
        motivoLabel: `Incluido en Bolsa (${targetCourse})`,
        observaciones: entryNote,
      };
      const prevHistory = baseDet.historialCursos || candidate.historialCursos || [];
      const nextHistory = [newHistoryEntry, ...prevHistory];

      const cleanTags = (candidate.tags || []).filter(
        (t) => !t.startsWith('Renovado ') && t !== 'Bolsa de Reserva'
      );
      const nextTags = Array.from(new Set(['Bolsa de Reserva', `Renovado ${targetCourse}`, ...cleanTags]));

      const nextStage = candidate.stage === 'descartado' ? 'revision' : candidate.stage;
      const nextStageLabel =
        candidate.stage === 'descartado' ? `Revisión (${targetCourse})` : candidate.stageLabel;
      const nextEstadoGeneral =
        baseDet.estadoGeneral === 'Descartado' ? 'En Proceso' : baseDet.estadoGeneral;

      const updatedCand: Candidate = {
        ...candidate,
        stage: nextStage,
        stageLabel: nextStageLabel,
        tags: nextTags,
        cursoEscolar: targetCourse,
        renovadoDesdeCurso: sourceCourse,
        historialCursos: nextHistory,
      };

      const prevNotes = Array.isArray(baseDet.notasProximoCurso) ? baseDet.notasProximoCurso : [];
      const nextNotes = notaProximoCurso
        ? [{ ...notaProximoCurso, id: `${notaProximoCurso.id}-${idx}` }, ...prevNotes]
        : prevNotes;

      const updatedDet: CandidateDetailed = {
        ...baseDet,
        estadoGeneral: nextEstadoGeneral,
        cursoEscolar: targetCourse,
        renovadoDesdeCurso: sourceCourse,
        historialCursos: nextHistory,
        alertaProximoCurso: alertaProximoCurso || baseDet.alertaProximoCurso,
        notasProximoCurso: nextNotes,
      };

      const colegioPreferente =
        updatedDet.postulaA?.colegiosInteres?.[0] || updatedCand.city || 'Colegio Consolación';
      const etapaStr =
        updatedDet.postulaA?.nivelesEducativos?.join(', ') || updatedCand.department || '';

      const existingBolsa = archivedCandidates.find(
        (r) => r.candidateId === updatedCand.id && r.motivoArchivo === 'bolsa_reserva'
      );
      const recordId =
        existingBolsa?.id ||
        `bolsa-${updatedCand.id}-${targetCourse.replace(/[^a-zA-Z0-9]/g, '')}`;

      const bolsaArchiveRecord: ArchiveRecordCandidate = {
        id: recordId,
        candidateId: updatedCand.id,
        candidateName: updatedCand.name,
        email: updatedCand.email || updatedDet.personal?.email || '',
        phone: updatedCand.phone || updatedDet.personal?.telefono || '',
        specialty: updatedCand.specialty,
        department: updatedCand.department,
        colegioPreferente,
        etapa: etapaStr,
        puntuacion: updatedDet.valoracion?.reportes?.baremoCalculado || updatedCand.rating,
        cursoEscolar: sourceCourse,
        anioNatural,
        fechaArchivo: nowDateStr,
        motivoArchivo: 'bolsa_reserva',
        motivoLabel: motivoCfg.label,
        observaciones: `Disponible para curso sucesivo ${targetCourse}. ${entryNote}`,
        deseaContinuarProximoCurso: true,
        historialCursos: nextHistory,
        originalCandidate: updatedCand,
        originalDetailed: updatedDet,
      };

      return { updatedCand, updatedDet, bolsaArchiveRecord };
    });

    // Actualizar campos de curso sucesivo (se filtrará del curso actual vía activeCandidatesForCourse)
    const updatedCandMap = new Map(updatedPairs.map((p) => [p.updatedCand.id, p.updatedCand]));
    setCandidates((prev) => prev.map((c) => updatedCandMap.get(c.id) || c));
    setCandidateDetailedMap((prev) => {
      const next = { ...prev };
      updatedPairs.forEach(({ updatedCand, updatedDet }) => {
        next[updatedCand.id] = updatedDet;
      });
      return next;
    });

    if (
      selectedCandidateIdForProfile &&
      updatedCandMap.has(selectedCandidateIdForProfile) &&
      (normalizeAcademicYearLabel(targetCourse) !== normalizeAcademicYearLabel(academicYear) ||
        normalizeAcademicYearLabel(sourceCourse) === normalizeAcademicYearLabel(academicYear))
    ) {
      setSelectedCandidateIdForProfile('');
    }

    // Upsert en Archivo e Histórico (Bolsa de Reserva) evitando duplicados de registro de bolsa
    const upsertedIds = new Set(updatedPairs.map((p) => p.bolsaArchiveRecord.id));
    setArchivedCandidates((prev) => [
      ...updatedPairs.map((p) => p.bolsaArchiveRecord),
      ...prev.filter((r) => !upsertedIds.has(r.id)),
    ]);

    try {
      await Promise.all(
        updatedPairs.map(async ({ updatedCand, updatedDet, bolsaArchiveRecord }) => {
          await saveCandidate(updatedCand, updatedDet);
          await saveArchivedCandidate(bolsaArchiveRecord);
        })
      );
      showToast(
        items.length === 1
          ? `${items[0].candidate.name} retirado/a del curso ${sourceCourse}, incluido/a para ${targetCourse} y guardado/a en Bolsa de Reserva.`
          : `${items.length} candidatos retirados del curso ${sourceCourse}, incluidos para ${targetCourse} y guardados en Bolsa de Reserva.`
      );
    } catch (error) {
      console.error('Error al incluir en Bolsa de Reserva:', error);
      showToast('Error al guardar en Bolsa de Reserva en Supabase.');
    }
  };

  const handleReactivateVacancyRecord = async (record: ArchiveRecordVacancy) => {
    const fallbackSchool = resolveSchoolRecord(undefined, record.colegio) || getSchoolsSettings()[0];
    const restoredVac: VacancyItem = record.originalVacancy || {
      id: record.vacancyId,
      numRegistro:
        record.codigoConvocatoria ||
        buildVacancyRegistrationNumber({
          codigoColegio: fallbackSchool?.codigo,
          cursoOrDate: record.cursoEscolar || academicYear,
          etapa: record.etapa,
          existingVacancies: vacancies,
        }),
      puestoVacante: record.puestoVacante,
      codigoColegio: fallbackSchool?.codigo || '',
      nombreColegio: fallbackSchool ? `${fallbackSchool.nombre} (${fallbackSchool.ciudad})` : record.colegio,
      nombreAsignatura: record.asignatura || '',
      etapa: (record.etapa as VacancyItem['etapa']) || 'INF',
      requiereMasterHabilitacion: false,
      experienciaMinima: 0,
      motivoVacante: '',
      motivoCobertura: '',
      canalReclutamiento: '',
      fechaRegistro: new Date().toISOString().split('T')[0],
      estadoProceso: 'Abierta',
      prioridad: 'Normal',
      responsableSeleccion: '',
      totalCandidatos: record.postulantesHistoricos || 0,
      plazas: 1,
      publicada: true,
      candidateIds: [],
    };

    setArchivedVacancies((prev) => prev.filter((r) => r.id !== record.id));
    setVacancies((prev) =>
      prev.some((v) => v.id === restoredVac.id) ? prev : [restoredVac, ...prev]
    );

    try {
      await saveVacancy(restoredVac);
      await deleteArchivedVacancy(record.id);
      showToast(`Convocatoria ${restoredVac.numRegistro} reactivada en Vacantes.`);
    } catch (error) {
      console.error('Error al reactivar vacante:', error);
      showToast('Error al reactivar la vacante en Supabase.');
    }
  };

  const handleMergeDuplicatePayloads = async (payloads: MergeClusterPayload[]) => {
    if (payloads.length === 0) return;

    const mergedById = new Map<string, { cand: Candidate; det: CandidateDetailed }>();
    const redundantToMaster = new Map<string, string>();
    const vacancyUpdatesMap = new Map<string, VacancyItem>();

    payloads.forEach((p) => {
      mergedById.set(p.masterCandidate.id, {
        cand: p.masterCandidate,
        det: p.masterDetailed,
      });
      p.redundantIds.forEach((rid) => {
        redundantToMaster.set(rid, p.masterCandidate.id);
      });
      p.updatedVacancies.forEach((vac) => {
        vacancyUpdatesMap.set(vac.id, vac);
      });
    });

    // Apply vacancy updates cascading any overlapping redundant IDs cleanly
    const finalUpdatedVacancies: VacancyItem[] = [];
    vacancies.forEach((vac) => {
      const baseVac = vacancyUpdatesMap.get(vac.id) || vac;
      const ids = baseVac.candidateIds || [];
      if (ids.some((id) => redundantToMaster.has(id)) || vacancyUpdatesMap.has(vac.id)) {
        const nextIds = Array.from(new Set(ids.map((id) => redundantToMaster.get(id) || id)));
        finalUpdatedVacancies.push({
          ...baseVac,
          candidateIds: nextIds,
          totalCandidatos: Math.max(baseVac.totalCandidatos || 0, nextIds.length),
        });
      }
    });
    const finalUpdatedVacMap = new Map(finalUpdatedVacancies.map((v) => [v.id, v]));

    setCandidates((prev) =>
      sortCandidatesByRegistrationDateDesc(
        prev
          .filter((c) => !redundantToMaster.has(c.id))
          .map((c) => mergedById.get(c.id)?.cand || c)
      )
    );
    setCandidateDetailedMap((prev) => {
      const next = { ...prev };
      redundantToMaster.forEach((_masterId, rid) => {
        delete next[rid];
      });
      mergedById.forEach(({ det }, id) => {
        next[id] = det;
      });
      return next;
    });
    if (finalUpdatedVacancies.length > 0) {
      setVacancies((prev) => prev.map((v) => finalUpdatedVacMap.get(v.id) || v));
    }
    if (selectedCandidateIdForProfile && redundantToMaster.has(selectedCandidateIdForProfile)) {
      setSelectedCandidateIdForProfile(redundantToMaster.get(selectedCandidateIdForProfile) || '');
    }

    const masterRecords = Array.from(mergedById.values());
    const allRedundantIds = Array.from(redundantToMaster.keys());

    await Promise.all([
      ...masterRecords.map(({ cand, det }) => saveCandidate(cand, det)),
      ...finalUpdatedVacancies.map((v) => saveVacancy(v)),
    ]);
    if (allRedundantIds.length > 0) {
      await deleteCandidates(allRedundantIds);
    }
    invalidateCandidatesCache();
  };

  const handleRefreshAllCandidatesScan = async () => {
    invalidateCandidatesCache();
    const candRes = await fetchCandidatesFromSupabase();
    setCandidates(sortCandidatesByRegistrationDateDesc(dedupeCandidatesById(candRes.candidates)));
    setCandidateDetailedMap(candRes.detailedMap);
  };

  // Auth Loading state
  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-6 text-white space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-white p-2 border border-white/20 shadow-2xl flex items-center justify-center animate-pulse">
          <img src={fundacion.logoUrl || DEFAULT_SYSTEM_LOGO_URL} alt="Logo" className="w-full h-full object-contain" />
        </div>
        <div className="text-center">
          <p className="font-bold text-base text-white">Verificando credenciales institucionales...</p>
          <p className="text-xs text-slate-400 mt-1">Colegios Consolación · Claustro Talento</p>
        </div>
      </div>
    );
  }

  // Not logged in or not authorized -> Show Login View
  if (!user || !isAuthorized) {
    return <LoginView />;
  }

  return (
    <div className="min-h-screen bg-neutral-100/70 text-neutral-900 font-sans selection:bg-blue-200">
      {/* Fixed Left Sidebar */}
      <Sidebar
        currentNav={currentNav}
        onSelectNav={(id) => {
          if (id !== 'candidatos') {
            setPendingCribaReturn(null);
          }
          if (id !== 'ajustes') {
            setInitialSettingsTab(undefined);
          }
          setCurrentNav(id);
        }}
        theme={currentTheme}
        isOpenMobile={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
        onLogoutClick={() => setIsLogoutOpen(true)}
        candidatesCount={activeCandidatesForCourse.length}
        vacanciesCount={vacancies.filter((v) => !isNonTeachingVacancy(v)).length}
        noDocenteVacanciesCount={vacancies.filter((v) => isNonTeachingVacancy(v)).length}
        calendarEventsCount={0}
        keywordSearchQuery={keywordSearchQuery}
        onKeywordSearchChange={(nextQuery) => {
          setKeywordSearchQuery(nextQuery);
          if (nextQuery.trim().length >= 2 && currentNav !== 'busqueda') {
            setPendingCribaReturn(null);
            setCurrentNav('busqueda');
          }
        }}
        onKeywordSearchSubmit={(submittedQuery) => {
          setKeywordSearchQuery(submittedQuery);
          setPendingCribaReturn(null);
          setCurrentNav('busqueda');
        }}
      />

      {/* Main Content Area */}
      <div className="lg:pl-72 flex flex-col min-h-screen">
        {/* Mobile Header Bar */}
        <div className="lg:hidden flex items-center justify-between px-4 py-3 bg-white border-b border-neutral-200">
          <button
            onClick={() => setIsMobileMenuOpen(true)}
            className="p-2 text-neutral-600 hover:text-neutral-900 rounded-lg hover:bg-neutral-100"
            aria-label="Abrir menú"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-white p-0.5 flex items-center justify-center border border-neutral-200 shadow-xs shrink-0 overflow-hidden">
              <img
                src={fundacion.logoUrl || DEFAULT_SYSTEM_LOGO_URL}
                alt="Logo Fundación Educativa Consolación"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="text-left">
              <span className="font-black text-base text-neutral-900 block leading-tight">
                Consolación
              </span>
              <span className="text-[9px] font-extrabold tracking-wider text-neutral-500 uppercase">
                Fundación Educativa
              </span>
            </div>
          </div>
          <button
            onClick={() => setIsSearchOpen(true)}
            className="p-2 text-neutral-600 hover:text-neutral-900 rounded-lg hover:bg-neutral-100"
          >
            <Search className="w-5 h-5" />
          </button>
        </div>

        {/* Body Container */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {currentNav === 'panel' ? (
            <div>
              {/* A. CABECERA / BANNER SUPERIOR */}
              <DashboardHeader
                theme={currentTheme}
                onNewVacancyClick={() => setCurrentNav('vacantes')}
                onSearchClick={() => setIsSearchOpen(true)}
                academicYear={academicYear}
                setAcademicYear={setAcademicYear}
              />

              {/* A2. ALERTA INTELIGENTE DE NUEVOS CANDIDATOS PARA VACANTES ABIERTAS */}
              <OpenVacancyMatchBanner
                vacancies={vacancies}
                candidates={activeCandidatesForCourse}
                candidateDetailedMap={candidateDetailedMap}
                onOpenVacancyCandidates={(vac) => {
                  setCurrentNav('vacantes');
                }}
                theme={currentTheme}
              />

              {/* B. SECCIÓN DE MÉTRICAS / TARJETAS KPI */}
              <KpiCards
                theme={currentTheme}
                candidatesCount={activeCandidatesForCourse.length}
                advancedCandidatesCount={
                  activeCandidatesForCourse.filter((c) =>
                    ['entrevista', 'simulacion', 'oferta', 'contratado'].includes(c.stage)
                  ).length
                }
                vacanciesCount={
                  vacancies.filter((v) => !['Cerrada', 'Descartada'].includes(v.estadoProceso)).length
                }
                totalVacanciesCount={vacancies.length}
                completedCount={
                  vacancies.filter((v) => ['Cerrada', 'Incorporación', 'Seguimiento'].includes(v.estadoProceso)).length +
                  activeCandidatesForCourse.filter((c) => ['contratado', 'descartado'].includes(c.stage)).length
                }
                onFilterCandidates={() => setCurrentNav('candidatos')}
                onFilterVacancies={() => setCurrentNav('vacantes')}
                onFilterCompleted={() => setCurrentNav('listados')}
              />

              {/* B2. PULSO OPERATIVO DEL DÍA Y PRÓXIMAS CITAS */}
              <DashboardPulseStats
                theme={currentTheme}
                candidates={activeCandidatesForCourse}
                candidateDetailedMap={candidateDetailedMap}
                calendarEvents={calendarEvents}
                onOpenCandidates={() => setCurrentNav('candidatos')}
                onOpenCalendar={() => setCurrentNav('calendario')}
                onOpenReports={() => setCurrentNav('listados')}
              />

              {/* C. SECCIÓN DE GRÁFICOS Y ESTADÍSTICAS (2 Bloques) */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
                {/* Bloque 1: Distribución (Fase / Fuente) */}
                <DistributionBlock
                  theme={currentTheme}
                  onViewAllCandidates={() => setCurrentNav('candidatos')}
                  candidates={activeCandidatesForCourse}
                />

                {/* Bloque 2: Vacantes */}
                <VacanciesBlock
                  theme={currentTheme}
                  onViewAllVacancies={() => setCurrentNav('vacantes')}
                  onNewVacancy={() => setCurrentNav('vacantes')}
                  vacancies={vacancies}
                />
              </div>

              {/* D. ÚLTIMOS FORMULARIOS REGISTRADOS DE GOOGLE FORMS Y VALIDACIÓN */}
              <RecentGoogleFormsModule
                theme={currentTheme}
                candidates={candidates}
                candidateDetailedMap={candidateDetailedMap}
                googleSettings={googleSettings}
                onGoogleSettingsUpdated={setGoogleSettings}
                onOpenCandidateDetail={(candidate) => handleOpenCandidateFullProfile(candidate)}
                onOpenGoogleFormsSettings={() => {
                  setInitialSettingsTab('integracion');
                  setCurrentNav('ajustes');
                }}
                onDeleteCandidates={async (idsToRemove) => {
                  await deleteCandidates(idsToRemove);
                  const idSet = new Set(idsToRemove);
                  setCandidates((prev) => prev.filter((c) => !idSet.has(c.id)));
                  setCandidateDetailedMap((prev) => {
                    const next = { ...prev };
                    idsToRemove.forEach((id) => {
                      delete next[id];
                    });
                    return next;
                  });
                }}
                showToast={showToast}
              />

              {/* E. SECCIÓN DE ACTIVIDAD Y ENTREVISTAS */}
              <RecentActivityAndInterviews
                theme={currentTheme}
                onOpenCandidateDetail={(candidate) => handleOpenCandidateFullProfile(candidate)}
                onOpenCalendar={() => setCurrentNav('calendario')}
                candidates={activeCandidatesForCourse}
                interviews={calendarEvents.filter((event) => event.category === 'entrevistas').map((event) => ({
                  id: event.id,
                  candidateName: event.linkedName || event.title,
                  candidateSpecialty: '',
                  time: event.startTime || '',
                  date: event.date,
                  type: event.locationType === 'videollamada' ? 'Online (Google Meet)' as const : 'Presencial (Despacho Dirección)' as const,
                  interviewers: event.interviewers,
                  status: event.status === 'completado' ? 'completada' as const : 'confirmada' as const,
                }))}
              />
            </div>
          ) : currentNav === 'busqueda' ? (
            <KeywordSearchView
              query={keywordSearchQuery}
              onQueryChange={setKeywordSearchQuery}
              candidates={activeCandidatesForCourse}
              detailedMap={candidateDetailedMap}
              theme={currentTheme}
              onBackToPanel={() => setCurrentNav('panel')}
              onOpenCandidateProfile={(candidateId, tabId) => {
                setPendingCribaReturn(null);
                setSelectedCandidateIdForProfile(candidateId);
                setSelectedCandidateTabForProfile(tabId);
                setCurrentNav('candidatos');
              }}
            />
          ) : currentNav === 'candidatos' ? (
            /* Componente Completo para el Menú CANDIDATOS con 6 Módulos */
            <CandidatesView
              candidates={activeCandidatesForCourse}
              allDatabaseCandidates={candidates}
              detailedMap={candidateDetailedMap}
              archivedCandidates={archivedCandidates}
              vacancies={vacancies}
              academicYear={academicYear}
              theme={currentTheme}
              onBackToPanel={() => {
                setPendingCribaReturn(null);
                setCurrentNav('panel');
              }}
              selectedCandidateId={selectedCandidateIdForProfile}
              selectedTab={selectedCandidateTabForProfile}
              cribaReturnContext={pendingCribaReturn}
              onReturnToCriba={() => {
                if (!pendingCribaReturn) return;
                const returnTarget = pendingCribaReturn.returnNav || 'vacantes';
                setResumeCribaContext(pendingCribaReturn);
                setPendingCribaReturn(null);
                setCurrentNav(returnTarget);
              }}
              onDeleteCandidates={async (idsToRemove) => {
                setCandidates((prev) => prev.filter((c) => !idsToRemove.includes(c.id)));
                try {
                  await deleteCandidates(idsToRemove);
                  showToast(`Se han eliminado ${idsToRemove.length} candidatos del sistema.`);
                } catch (e) {
                  console.error(e);
                  showToast('Error al eliminar candidatos de Supabase.');
                }
              }}
              onArchiveCandidates={handleArchiveCandidatesList}
              onIncludeInBolsa={handleIncludeCandidatesInBolsa}
              onMergeDuplicateCluster={async (payload) => handleMergeDuplicatePayloads([payload])}
              onMergeDuplicateBatch={handleMergeDuplicatePayloads}
              onRefreshCandidatesScan={handleRefreshAllCandidatesScan}
              onAssignCandidatesToVacancy={handleAssignCandidatesToVacancy}
              onCandidateDetailedUpdated={handleCandidateDetailedUpdated}
            />
          ) : currentNav === 'vacantes' ? (
            /* Componente Completo para el Menú VACANTES DOCENTES */
            <VacanciesView
              theme={currentTheme}
              mode="docente"
              candidates={activeCandidatesForCourse}
              candidateDetailedMap={candidateDetailedMap}
              onCandidateDetailedUpdated={handleCandidateDetailedUpdated}
              vacancies={vacancies}
              academicYear={academicYear}
              onUpdateVacancies={setVacancies}
              onBackToPanel={() => setCurrentNav('panel')}
              onNavigateToCandidatesWithFilter={(vacancyTitle) => {
                setPendingCribaReturn(null);
                setCurrentNav('candidatos');
                showToast(`Filtrando aspirantes para: ${vacancyTitle}`);
              }}
              onOpenCandidateProfile={(candidateId, cribaContext) => {
                setPendingCribaReturn(cribaContext || null);
                setSelectedCandidateIdForProfile(candidateId);
                setCurrentNav('candidatos');
              }}
              resumeCribaContext={resumeCribaContext}
              onConsumeResumeCriba={() => setResumeCribaContext(null)}
            />
          ) : currentNav === 'vacantes-no-docentes' ? (
            /* Componente Completo para el Menú VACANTES NO DOCENTES (búsqueda por CV/PDF) */
            <VacanciesView
              theme={currentTheme}
              mode="no_docente"
              candidates={activeCandidatesForCourse}
              candidateDetailedMap={candidateDetailedMap}
              onCandidateDetailedUpdated={handleCandidateDetailedUpdated}
              vacancies={vacancies}
              academicYear={academicYear}
              onUpdateVacancies={setVacancies}
              onBackToPanel={() => setCurrentNav('panel')}
              onNavigateToCandidatesWithFilter={(vacancyTitle) => {
                setPendingCribaReturn(null);
                setCurrentNav('candidatos');
                showToast(`Filtrando aspirantes para: ${vacancyTitle}`);
              }}
              onOpenCandidateProfile={(candidateId, cribaContext) => {
                setPendingCribaReturn(cribaContext || null);
                setSelectedCandidateIdForProfile(candidateId);
                setCurrentNav('candidatos');
              }}
              resumeCribaContext={resumeCribaContext}
              onConsumeResumeCriba={() => setResumeCribaContext(null)}
            />
          ) : currentNav === 'calendario' ? (
            /* Componente Completo para el Menú CALENDARIO */
            <CalendarView
              theme={currentTheme}
              events={calendarEvents}
              candidates={activeCandidatesForCourse}
              vacancies={vacancies}
              onSaveEvent={async (event) => { await saveEvent(event); }}
              onBackToPanel={() => setCurrentNav('panel')}
              onOpenCandidateProfile={(candidateId) => {
                setPendingCribaReturn(null);
                setSelectedCandidateIdForProfile(candidateId);
                setCurrentNav('candidatos');
                showToast(`Abriendo perfil del aspirante desde calendario...`);
              }}
            />
          ) : currentNav === 'listados' ? (
            /* Componente Completo para el Menú LISTADOS E INFORMES */
            <ReportsView
              theme={currentTheme}
              candidates={activeCandidatesForCourse}
              candidateDetailedMap={candidateDetailedMap}
              vacancies={vacancies}
              archivedCandidates={archivedCandidates}
              academicYear={academicYear}
              onBackToPanel={() => setCurrentNav('panel')}
              onOpenCandidateProfile={(candidateId) => {
                setPendingCribaReturn(null);
                setSelectedCandidateIdForProfile(candidateId);
                setCurrentNav('candidatos');
                showToast(`Abriendo ficha completa del aspirante...`);
              }}
            />
          ) : currentNav === 'comparar' ? (
            /* Componente Completo para el Menú COMPARAR */
            <CompareView
              theme={currentTheme}
              candidates={activeCandidatesForCourse}
              candidateDetailedMap={candidateDetailedMap}
              vacancies={vacancies}
              currentUserName={
                user?.displayName ||
                user?.email?.split('@')[0] ||
                'Equipo Selección'
              }
              currentUserEmail={user?.email || ''}
              onBackToPanel={() => setCurrentNav('panel')}
              onOpenCandidateProfile={(candidateId) => {
                setPendingCribaReturn(null);
                setSelectedCandidateIdForProfile(candidateId);
                setCurrentNav('candidatos');
                showToast(`Abriendo perfil detallado del aspirante...`);
              }}
            />
          ) : currentNav === 'archivo' ? (
            /* Componente Completo para el Menú ARCHIVO E HISTÓRICO */
            <ArchiveView
              theme={currentTheme}
              academicYear={academicYear}
              onBackToPanel={() => setCurrentNav('panel')}
              activeCandidates={activeCandidatesForCourse}
              activeVacancies={vacancies}
              archivedCandidates={archivedCandidates}
              archivedVacancies={archivedVacancies}
              onArchiveCandidate={async (cand, curso, motivo, obs, anioNatural = 2026) => {
                await handleArchiveCandidatesList(
                  [{ candidate: cand, detailed: candidateDetailedMap[cand.id] }],
                  curso,
                  anioNatural,
                  motivo,
                  obs
                );
                showToast(`Candidato ${cand.name} archivado en el Curso ${curso}`);
              }}
              onArchiveVacancy={handleArchiveVacancyRecord}
              onReactivateCandidate={handleReactivateCandidateRecord}
              onRenewCandidates={handleRenewCandidateRecords}
              onDeleteArchivedCandidates={handleDeleteArchivedCandidates}
              onReactivateVacancy={handleReactivateVacancyRecord}
            />
          ) : currentNav === 'ajustes' ? (
            /* Componente Completo para el Menú AJUSTES */
            <SettingsView
              theme={currentTheme}
              initialTab={initialSettingsTab}
              candidates={candidates}
              candidateDetailedMap={candidateDetailedMap}
              vacancies={vacancies}
              archivedCandidates={archivedCandidates}
              onCandidateUpdated={async (updatedCand, updatedDet) => {
                setCandidates((prev) =>
                  prev.map((c) => (c.id === updatedCand.id ? updatedCand : c))
                );
                setCandidateDetailedMap((prev) => ({
                  ...prev,
                  [updatedCand.id]: updatedDet,
                }));
                await saveCandidate(updatedCand, updatedDet);
              }}
              onMergeDuplicateCluster={async (payload) => handleMergeDuplicatePayloads([payload])}
              onMergeDuplicateBatch={handleMergeDuplicatePayloads}
              onRefreshCandidatesScan={handleRefreshAllCandidatesScan}
              onOpenCandidateProfile={(candidateId) => {
                setPendingCribaReturn(null);
                setSelectedCandidateIdForProfile(candidateId);
                setCurrentNav('candidatos');
              }}
              onBackToPanel={() => setCurrentNav('panel')}
              onSelectTheme={(id) => {
                setThemeId(id);
                const found = THEME_OPTIONS.find((t) => t.id === id);
                if (found) {
                  showToast(`Paleta aplicada: ${found.name}`);
                }
              }}
            />
          ) : (
            /* Views for any fallback */
            <PlaceholderView
              navId={currentNav}
              theme={currentTheme}
              onBackToPanel={() => setCurrentNav('panel')}
            />
          )}
        </main>

        {/* Quiet institutional footer */}
        <footer className="mt-auto border-t border-neutral-200/80 bg-white/70 py-4 px-6 text-center text-xs text-neutral-400">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
            <span>
              Consolación · Fundación Educativa · Plataforma Integral de Talento y Selección Docente
            </span>
            <span>
              Colegios Consolación © {new Date().getFullYear()} · Entorno Protegido RGPD
            </span>
          </div>
        </footer>
      </div>

      {/* Candidate Profile Inspection Modal */}
      <CandidateModal
        candidate={selectedCandidate}
        onClose={() => setSelectedCandidate(null)}
        theme={currentTheme}
        onOpenFullProfile={(cand) => handleOpenCandidateFullProfile(cand)}
      />

      {/* New Vacancy Modal */}
      <NewVacancyModal
        isOpen={isNewVacancyOpen}
        onClose={() => setIsNewVacancyOpen(false)}
        theme={currentTheme}
        onSuccess={async (title) => {
          const newVac: VacancyItem = {
            id: `vac-${Date.now()}`,
            numRegistro: buildVacancyRegistrationNumber({
              cursoOrDate: academicYear,
              etapa: 'SEC',
              existingVacancies: vacancies,
            }),
            puestoVacante: title,
            codigoColegio: '',
            nombreColegio: '',
            nombreAsignatura: title,
            etapa: 'SEC',
            requiereMasterHabilitacion: true,
            experienciaMinima: 0,
            motivoVacante: '',
            motivoCobertura: '',
            canalReclutamiento: '',
            fechaRegistro: new Date().toISOString().split('T')[0],
            estadoProceso: 'Abierta',
            prioridad: 'Media',
            responsableSeleccion: '',
            totalCandidatos: 0,
            plazas: 1,
            publicada: true,
            candidateIds: []
          };
          try {
            await saveVacancy(newVac);
            showToast(`Convocatoria ${newVac.numRegistro} creada y registrada en Supabase.`);
          } catch (e) {
            console.error(e);
            showToast(`Convocatoria creada: ${title}`);
          }
        }}
      />

      {/* Search Modal */}
      <SearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onSelectCandidate={(cand, tabId) => handleOpenCandidateFullProfile(cand, tabId)}
        onOpenFullSearch={(q) => {
          setKeywordSearchQuery(q);
          setCurrentNav('busqueda');
        }}
        candidates={activeCandidatesForCourse}
        detailedMap={candidateDetailedMap}
        vacancies={vacancies}
      />

      {/* Logout Modal */}
      <LogoutModal
        isOpen={isLogoutOpen}
        onClose={() => setIsLogoutOpen(false)}
        onConfirm={async () => {
          await logout();
          showToast('Sesión cerrada con éxito');
        }}
      />

      {/* Floating Notification Toast */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-xl border border-slate-700 animate-in fade-in slide-in-from-bottom-2 duration-200 flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-amber-400" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
