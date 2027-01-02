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
  IncludeBolsaPayload,
  CandidateStatus,
} from './types';
import { THEME_OPTIONS } from './data/themes';
import { GoogleIntegrationSettings, INITIAL_GOOGLE_SETTINGS } from './data/settingsMock';
import { MOTIVOS_CANDIDATOS_CONFIG, MOTIVOS_VACANTES_CONFIG } from './data/archiveMock';
import { getCandidateDetails } from './data/candidateDetailsMock';
import {
  getFundacionSettings,
  findUserAccessByEmail,
  acceptUserInvitation,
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
import {
  buildVacancyRegistrationNumber,
  formatVacancyCourseCode,
  getAcademicCourseLabelFromCode,
} from './utils/vacancyCode';
import {
  buildArchivedByCandidateIdMap,
  isCandidateVisibleInCourse,
  normalizeAcademicYearLabel,
} from './utils/candidateCourseFilter';
import { dedupeCandidatesById, sortCandidatesByRegistrationDateDesc } from './utils/candidateDateSort';
import { isNonTeachingVacancy } from './utils/vacancyMatching';
import { isVacancyActive } from './utils/vacancyStatus';
import { runAutomatic1YearRgpdArchiving } from './utils/autoArchiveRgpd';
import { displayProperName } from './utils/displayText';
import { formatCount } from './components/panel/panelDates';
import { DEFAULT_SYSTEM_LOGO_URL } from './components/ConsolacionLogo';
import { Sidebar } from './components/Sidebar';
import { DashboardHeader } from './components/DashboardHeader';
import { VacanciesBlock } from './components/VacanciesBlock';
import { PanelStats } from './components/panel/PanelStats';
import { DemandBlock } from './components/panel/DemandBlock';
import { InterviewsBlock } from './components/panel/InterviewsBlock';
import { TrialPeriodsBlock } from './components/panel/TrialPeriodsBlock';
import { RecentGoogleFormsModule } from './components/RecentGoogleFormsModule';
import type { SettingsTab } from './components/settings/SettingsView';
import { PlaceholderView } from './components/PlaceholderView';
import { LogoutModal } from './components/LogoutModal';
import {
  buildUnifiedReminders,
  evaluateEventReminder,
  getMadridNowParts,
  REMINDER_LABELS,
} from './utils/calendarReminders';
import { useAuth } from './context/AuthContext';
import {
  subscribeCandidatesRealtime,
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
  deleteEvent,
  saveDropdownsSettingsRemote,
  saveTaxonomiesSettingsRemote,
  subscribeUsersAccessSettings,
  saveUsersAccessSettingsRemote,
  fetchCandidateDetailedFromSupabase,
  fetchCandidatesDetailedBatchFromSupabase,
} from './services/supabaseData';
import { setConfiguredDriveRootFolderId } from './services/googleDrive';
import { invalidateCandidatesCache, isSupabaseConfigured } from './services/supabase';
import { useBackgroundCvReading } from './hooks/useBackgroundCvReading';
import {
  CandidateStoreChange,
  getAllCandidateRecords,
  loadLocalCandidates,
  subscribeCandidateStore,
  syncCandidates,
} from './services/candidateStore';
import type { MergeClusterPayload } from './components/candidates/DuplicateCandidatesPanel';

/**
 * Carga diferida de vistas y modales pesados: cada sección se descarga la primera vez que se
 * abre (y las más usadas se precargan en segundo plano), en lugar de venir todas en el
 * JavaScript inicial.
 */
function lazyNamed<M extends Record<K, React.ComponentType<any>>, K extends keyof M>(
  loader: () => Promise<M>,
  key: K
): React.LazyExoticComponent<M[K]> {
  return React.lazy(() => loader().then((module) => ({ default: module[key] })));
}

/** Tema de color elegido en Ajustes (se guarda en este navegador). */
const THEME_STORAGE_KEY = 'consolacion_theme_v1';

const loadCandidatesView = () => import('./components/candidates/CandidatesView');
const loadVacanciesView = () => import('./components/vacancies/VacanciesView');
const loadCalendarView = () => import('./components/calendar/CalendarView');
const loadReportsView = () => import('./components/reports/ReportsView');
const loadCompareView = () => import('./components/compare/CompareView');
const loadArchiveView = () => import('./components/archive/ArchiveView');
const loadSettingsView = () => import('./components/settings/SettingsView');
const loadKeywordSearchView = () => import('./components/search/KeywordSearchView');
const loadSearchModal = () => import('./components/SearchModal');

const CandidatesView = lazyNamed(loadCandidatesView, 'CandidatesView');
const VacanciesView = lazyNamed(loadVacanciesView, 'VacanciesView');
const CalendarView = lazyNamed(loadCalendarView, 'CalendarView');
const ReportsView = lazyNamed(loadReportsView, 'ReportsView');
const CompareView = lazyNamed(loadCompareView, 'CompareView');
const ArchiveView = lazyNamed(loadArchiveView, 'ArchiveView');
const SettingsView = lazyNamed(loadSettingsView, 'SettingsView');
const KeywordSearchView = lazyNamed(loadKeywordSearchView, 'KeywordSearchView');
const SearchModal = lazyNamed(loadSearchModal, 'SearchModal');
const RemindersDrawerModal = lazyNamed(
  () => import('./components/calendar/RemindersDrawerModal'),
  'RemindersDrawerModal'
);
const EventDetailModal = lazyNamed(() => import('./components/calendar/EventDetailModal'), 'EventDetailModal');
const LoginView = lazyNamed(() => import('./components/auth/LoginView'), 'LoginView');
const ConfirmDialog = lazyNamed(() => import('./components/ui/ConfirmDialog'), 'ConfirmDialog');

/** Vistas que se precargan cuando el navegador está libre, para que abrirlas sea inmediato. */
const PRELOADED_VIEWS = [loadCandidatesView, loadVacanciesView, loadSearchModal, loadCalendarView];

function ViewLoadingFallback() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center" role="status" aria-live="polite">
      <div className="flex items-center gap-3 text-sm font-medium text-neutral-500">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-neutral-300 border-t-brand-600" />
        Cargando…
      </div>
    </div>
  );
}

/**
 * Puerta de entrada: la aplicación (y la carga de datos) solo arranca con una sesión de Google
 * autorizada. Antes, la base de datos no devuelve nada.
 */
export default function App() {
  const { user, isAuthorized, loading: authLoading } = useAuth();

  if (authLoading) {
    const logoUrl = getFundacionSettings().logoUrl || DEFAULT_SYSTEM_LOGO_URL;
    return (
      <div className="min-h-screen bg-neutral-900 flex flex-col items-center justify-center p-6 text-white space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-white p-2 border border-white/20 shadow-2xl flex items-center justify-center animate-pulse">
          <img src={logoUrl} alt="Logo" className="w-full h-full object-contain" />
        </div>
        <div className="text-center">
          <p className="font-bold text-base text-white">Comprobando el acceso…</p>
          <p className="text-xs text-neutral-400 mt-1">Colegios Consolación · Claustro Talento</p>
        </div>
      </div>
    );
  }

  if (!user || !isAuthorized) {
    return (
      <React.Suspense fallback={<ViewLoadingFallback />}>
        <LoginView />
      </React.Suspense>
    );
  }

  return <AuthorizedApp key={user.uid} />;
}

function AuthorizedApp() {
  const { user, logout } = useAuth();
  const [currentNav, setCurrentNav] = useState<NavItemId>('panel');
  // Candidatos avisa si alguna ficha tiene cambios sin guardar: antes de salir, se pregunta.
  const candidatesUnsavedRef = React.useRef(false);
  const handleCandidatesUnsavedChange = React.useCallback((hasUnsaved: boolean) => {
    candidatesUnsavedRef.current = hasUnsaved;
  }, []);
  const [isUnsavedLeaveOpen, setIsUnsavedLeaveOpen] = useState(false);
  const pendingNavRef = React.useRef<(() => void) | null>(null);
  const guardCandidatesExit = (action: () => void) => {
    if (currentNav === 'candidatos' && candidatesUnsavedRef.current) {
      pendingNavRef.current = action;
      setIsUnsavedLeaveOpen(true);
      return;
    }
    action();
  };
  const [themeId, setThemeId] = useState<ThemeId>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved && THEME_OPTIONS.some((t) => t.id === saved)) return saved as ThemeId;
    } catch {
      // Sin acceso a localStorage: tema por defecto
    }
    return 'academic-blue';
  });
  // El tema colorea toda la aplicación a través de las variables --brand-* (src/index.css)
  React.useEffect(() => {
    document.documentElement.dataset.theme = themeId;
    try {
      localStorage.setItem(THEME_STORAGE_KEY, themeId);
    } catch {
      // Sin acceso a localStorage: el tema dura lo que la sesión
    }
  }, [themeId]);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  // "Nueva vacante" desde el panel: abre el formulario al llegar a Vacantes
  const [pendingNewVacancy, setPendingNewVacancy] = useState(false);
  const openNewVacancyForm = React.useCallback(() => {
    setPendingNewVacancy(true);
    React.startTransition(() => setCurrentNav('vacantes'));
  }, []);
  const handleNewVacancyRequestHandled = React.useCallback(() => setPendingNewVacancy(false), []);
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

  const currentUserEmailRef = React.useRef(user?.email || '');
  currentUserEmailRef.current = user?.email || '';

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

    let invitationMarked = false;
    const unsubRemote = subscribeUsersAccessSettings((items, remoteUpdatedAt) => {
      const status = mergeRemoteUsersAccessSettings(items, remoteUpdatedAt);
      // La primera vez que entra una persona invitada, su invitación queda como aceptada.
      const myEmail = (currentUserEmailRef.current || '').toLowerCase().trim();
      if (!invitationMarked && myEmail) {
        invitationMarked = true;
        const mine = findUserAccessByEmail(myEmail);
        if (mine && mine.activo !== false && mine.invitationStatus !== 'aceptada') {
          acceptUserInvitation(myEmail);
        }
      }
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
  const [candidateDetailedMap, setCandidateDetailedMap] = useState<Record<string, CandidateDetailed>>({});
  const [vacancies, setVacancies] = useState<VacancyItem[]>([]);
  const [archivedCandidates, setArchivedCandidates] = useState<ArchiveRecordCandidate[]>([]);
  const [archivedVacancies, setArchivedVacancies] = useState<ArchiveRecordVacancy[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>([]);
  const [candidatesStatusPreset, setCandidatesStatusPreset] = useState<CandidateStatus | null>(null);
  const clearCandidatesStatusPreset = React.useCallback(() => setCandidatesStatusPreset(null), []);
  const [isLoadingCandidatesInitial, setIsLoadingCandidatesInitial] = useState<boolean>(true);
  const [isStreamingMoreCandidates, setIsStreamingMoreCandidates] = useState<boolean>(false);
  const [loadingCandidateDetailId, setLoadingCandidateDetailId] = useState<string | null>(null);
  const [isLoadingAllDetails, setIsLoadingAllDetails] = useState<boolean>(false);

  // Las referencias de candidatos se adelantan al estado (applyCandidateStoreChange las actualiza
  // al instante y el estado llega después, en una transición). Solo se copian del estado cuando
  // este cambia, para que un renderizado intermedio no las devuelva a una versión anterior.
  const candidatesRef = React.useRef<Candidate[]>(candidates);
  const candidatesStateRef = React.useRef(candidates);
  if (candidatesStateRef.current !== candidates) {
    candidatesStateRef.current = candidates;
    candidatesRef.current = candidates;
  }
  const candidateDetailedMapRef = React.useRef<Record<string, CandidateDetailed>>(candidateDetailedMap);
  const candidateDetailedMapStateRef = React.useRef(candidateDetailedMap);
  if (candidateDetailedMapStateRef.current !== candidateDetailedMap) {
    candidateDetailedMapStateRef.current = candidateDetailedMap;
    candidateDetailedMapRef.current = candidateDetailedMap;
  }
  const archivedCandidatesRef = React.useRef<ArchiveRecordCandidate[]>(archivedCandidates);
  archivedCandidatesRef.current = archivedCandidates;
  const vacanciesRef = React.useRef<VacancyItem[]>(vacancies);
  vacanciesRef.current = vacancies;
  const archivedVacanciesRef = React.useRef<ArchiveRecordVacancy[]>(archivedVacancies);
  archivedVacanciesRef.current = archivedVacancies;
  const archivingVacancyIdsRef = React.useRef<Set<string>>(new Set());
  const loadedDetailedIdsRef = React.useRef<Set<string>>(new Set());
  const allDetailsLoadedRef = React.useRef<boolean>(false);
  const selectedProfileIdRef = React.useRef<string>('');
  const [courseScopeVersion, setCourseScopeVersion] = useState<number>(0);

  const archivedByCandidateIdMap = React.useMemo(
    () => buildArchivedByCandidateIdMap(archivedCandidates),
    [archivedCandidates]
  );

  const activeCandidatesForCourse = React.useMemo(
    () =>
      candidates.filter((c) =>
        isCandidateVisibleInCourse(
          c,
          candidateDetailedMapRef.current[c.id],
          academicYear,
          archivedCandidates,
          archivedByCandidateIdMap
        )
      ),
    [candidates, courseScopeVersion, academicYear, archivedCandidates, archivedByCandidateIdMap]
  );

  const archivedVacancyCodes = React.useMemo(
    () => archivedVacancies.map((r) => r.codigoConvocatoria || r.originalVacancy?.numRegistro || ''),
    [archivedVacancies]
  );

  const activeCandidateIds = React.useMemo(
    () => new Set(activeCandidatesForCourse.map((c) => c.id)),
    [activeCandidatesForCourse]
  );

  const kpiMetrics = React.useMemo(() => {
    // El estado real de cada candidato es estadoGeneral (la ficha); el campo stage del
    // resumen no se actualiza nunca y siempre vale "revision".
    let hiredCount = 0;
    let aptoCount = 0;
    let interviewedCount = 0;
    for (const c of activeCandidatesForCourse) {
      const estado = (candidateDetailedMap[c.id] || c.detailedData)?.estadoGeneral;
      if (estado === 'Contratado') hiredCount += 1;
      else if (estado === 'Apto') aptoCount += 1;
      else if (estado === 'Entrevistado') interviewedCount += 1;
    }
    let openVacanciesCount = 0;
    let openDocenteVacancies = 0;
    let openNoDocenteVacancies = 0;
    let docenteVacanciesCount = 0;
    let noDocenteVacanciesCount = 0;
    for (const v of vacancies) {
      const nonTeaching = isNonTeachingVacancy(v);
      if (nonTeaching) noDocenteVacanciesCount += 1;
      else docenteVacanciesCount += 1;
      if (isVacancyActive(v)) {
        openVacanciesCount += 1;
        if (nonTeaching) openNoDocenteVacancies += 1;
        else openDocenteVacancies += 1;
      }
    }
    return {
      hiredCount,
      aptoCount,
      interviewedCount,
      openVacanciesCount,
      openDocenteVacancies,
      openNoDocenteVacancies,
      docenteVacanciesCount,
      noDocenteVacanciesCount,
    };
  }, [activeCandidatesForCourse, candidateDetailedMap, vacancies]);

  // Modals and selection state
  const [selectedCandidateIdForProfile, setSelectedCandidateIdForProfile] = useState<string>('');
  selectedProfileIdRef.current = selectedCandidateIdForProfile;
  const [selectedCandidateTabForProfile, setSelectedCandidateTabForProfile] = useState<1 | 2 | 3 | 4 | 5 | 6 | undefined>(undefined);
  const [pendingCribaReturn, setPendingCribaReturn] = useState<CribaReturnContext | null>(null);
  const [resumeCribaContext, setResumeCribaContext] = useState<CribaReturnContext | null>(null);
  const [keywordSearchQuery, setKeywordSearchQuery] = useState<string>('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isRemindersOpen, setIsRemindersOpen] = useState(false);
  const [editingEventFromDrawer, setEditingEventFromDrawer] = useState<CalendarEvent | null>(null);
  const [browserNotifPermission, setBrowserNotifPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );
  const triggeredReminderKeysRef = React.useRef<Set<string>>(new Set());
  const [isLogoutOpen, setIsLogoutOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const currentTheme = THEME_OPTIONS.find((t) => t.id === themeId) || THEME_OPTIONS[0];

  const showToast = React.useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  }, []);

  const handleSaveCalendarEvent = React.useCallback(async (event: CalendarEvent) => {
    await saveEvent(event);
    setCalendarEvents((prev) => {
      const exists = prev.some((e) => e.id === event.id);
      return exists ? prev.map((e) => (e.id === event.id ? event : e)) : [event, ...prev];
    });
  }, []);

  const handleDeleteCalendarEvent = React.useCallback(async (eventId: string) => {
    await deleteEvent(eventId);
    setCalendarEvents((prev) => prev.filter((e) => e.id !== eventId));
  }, []);

  const handleEnableBrowserNotifications = React.useCallback(async (): Promise<NotificationPermission | 'unsupported'> => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setBrowserNotifPermission('unsupported');
      return 'unsupported';
    }
    try {
      const perm = await Notification.requestPermission();
      setBrowserNotifPermission(perm);
      if (perm === 'granted') {
        showToast('Avisos de escritorio activados para tus recordatorios.');
      }
      return perm;
    } catch {
      return Notification.permission;
    }
  }, [showToast]);

  const hasCourseDifference = React.useCallback((detMap: Record<string, CandidateDetailed>): boolean => {
    const byId = new Map<string, Candidate>();
    for (const c of candidatesRef.current) byId.set(c.id, c);
    for (const [id, det] of Object.entries(detMap)) {
      const detCourse = normalizeAcademicYearLabel(det?.cursoEscolar);
      if (!detCourse) continue;
      const summaryCourse = normalizeAcademicYearLabel(byId.get(id)?.cursoEscolar);
      if (detCourse !== summaryCourse) return true;
    }
    return false;
  }, []);

  const ensureCandidateDetailedLoaded = React.useCallback(
    async (candidateId: string, forceRefresh = false): Promise<CandidateDetailed | undefined> => {
      if (!candidateId) return undefined;
      if (!forceRefresh && loadedDetailedIdsRef.current.has(candidateId)) {
        return candidateDetailedMapRef.current[candidateId];
      }
      setLoadingCandidateDetailId(candidateId);
      try {
        const det = await fetchCandidateDetailedFromSupabase(candidateId, forceRefresh);
        loadedDetailedIdsRef.current.add(candidateId);
        candidateDetailedMapRef.current = {
          ...candidateDetailedMapRef.current,
          [candidateId]: det,
        };
        setCandidateDetailedMap((prev) => ({
          ...prev,
          [candidateId]: det,
        }));
        if (hasCourseDifference({ [candidateId]: det })) {
          setCourseScopeVersion((v) => v + 1);
        }
        return det;
      } catch (err) {
        console.error('[Supabase] Error loading candidate detailed record:', err);
        return candidateDetailedMapRef.current[candidateId];
      } finally {
        setLoadingCandidateDetailId((prev) => (prev === candidateId ? null : prev));
      }
    },
    [hasCourseDifference]
  );

  const ensureCandidateDetailsBatch = React.useCallback(
    async (candidateIds: string[]): Promise<Record<string, CandidateDetailed>> => {
      const uniqueIds = Array.from(new Set(candidateIds.filter(Boolean)));
      const missingIds = uniqueIds.filter((id) => !loadedDetailedIdsRef.current.has(id));
      if (missingIds.length === 0) {
        const ready: Record<string, CandidateDetailed> = {};
        uniqueIds.forEach((id) => {
          if (candidateDetailedMapRef.current[id]) {
            ready[id] = candidateDetailedMapRef.current[id];
          }
        });
        return ready;
      }
      try {
        const batch = await fetchCandidatesDetailedBatchFromSupabase({
          candidateIds: missingIds,
        });
        Object.keys(batch).forEach((id) => loadedDetailedIdsRef.current.add(id));
        candidateDetailedMapRef.current = {
          ...candidateDetailedMapRef.current,
          ...batch,
        };
        React.startTransition(() => {
          setCandidateDetailedMap((prev) => ({ ...prev, ...batch }));
        });
        if (hasCourseDifference(batch)) {
          setCourseScopeVersion((v) => v + 1);
        }
        return batch;
      } catch (err) {
        console.error('[Supabase] Error hydrating candidate details batch:', err);
        return {};
      }
    },
    [hasCourseDifference]
  );

  /**
   * Aplica al estado los cambios de la réplica local de candidatos (candidateStore): altas,
   * modificaciones y bajas. Actualiza también las referencias al momento para que el código que
   * las lee justo después vea los datos nuevos.
   */
  const applyCandidateStoreChange = React.useCallback((change: Pick<CandidateStoreChange, 'upserted' | 'deletedIds'>) => {
    const { upserted, deletedIds } = change;
    if (upserted.length === 0 && deletedIds.length === 0) return;
    const deleted = new Set(deletedIds);
    const summaryById = new Map<string, Candidate>();
    for (const record of upserted) {
      summaryById.set(record.id, record.summary);
      loadedDetailedIdsRef.current.add(record.id);
    }
    deletedIds.forEach((id) => loadedDetailedIdsRef.current.delete(id));

    const mergeCandidates = (prev: Candidate[]): Candidate[] => {
      const next: Candidate[] = [];
      const seen = new Set<string>();
      for (const c of prev) {
        if (deleted.has(c.id) || seen.has(c.id)) continue;
        seen.add(c.id);
        next.push(summaryById.get(c.id) ?? c);
      }
      summaryById.forEach((summary, id) => {
        if (!seen.has(id) && !deleted.has(id)) next.push(summary);
      });
      return sortCandidatesByRegistrationDateDesc(next);
    };
    const mergeDetails = (prev: Record<string, CandidateDetailed>): Record<string, CandidateDetailed> => {
      const next = { ...prev };
      for (const record of upserted) next[record.id] = record.detailed;
      for (const id of deletedIds) delete next[id];
      return next;
    };

    candidatesRef.current = mergeCandidates(candidatesRef.current);
    candidateDetailedMapRef.current = mergeDetails(candidateDetailedMapRef.current);
    React.startTransition(() => {
      setCandidates(mergeCandidates);
      setCandidateDetailedMap(mergeDetails);
      setCourseScopeVersion((v) => v + 1);
    });
  }, []);

  /**
   * Con la réplica local, las fichas completas llegan junto con los candidatos. Esta función
   * espera a la sincronización en curso (o, con `forceRefresh`, lanza una por diferencias).
   */
  const ensureAllCandidateDetailsLoaded = React.useCallback(
    async (forceRefresh = false): Promise<Record<string, CandidateDetailed>> => {
      if (allDetailsLoadedRef.current && !forceRefresh) {
        return candidateDetailedMapRef.current;
      }
      setIsLoadingAllDetails(true);
      try {
        await syncCandidates();
        allDetailsLoadedRef.current = true;
      } catch (err) {
        console.error('[Supabase] Error al sincronizar las fichas de candidatos:', err);
      } finally {
        setIsLoadingAllDetails(false);
      }
      return candidateDetailedMapRef.current;
    },
    []
  );

  React.useEffect(() => {
    let active = true;
    let archivedLoaded = false;
    let candidatesLoaded = false;
    let autoArchiveRan = false;

    const maybeRunAutoArchive = () => {
      if (!active || autoArchiveRan || !archivedLoaded || !candidatesLoaded) return;
      autoArchiveRan = true;
      void runAutomatic1YearRgpdArchiving(
        candidatesRef.current,
        candidateDetailedMapRef.current,
        archivedCandidatesRef.current,
        (newRecords, idsToRemove) => {
          const idSet = new Set(idsToRemove);
          setCandidates((prev) => prev.filter((c) => !idSet.has(c.id)));
          setCandidateDetailedMap((prev) => {
            const next = { ...prev };
            idsToRemove.forEach((id) => {
              delete next[id];
              loadedDetailedIdsRef.current.delete(id);
            });
            return next;
          });
          setArchivedCandidates((prev) => [...newRecords, ...prev]);
        },
        showToast
      );
    };

    let vacanciesLoaded = false;
    let archivedVacanciesLoaded = false;

    const resolveVacancyCourseAndYear = (vac: VacancyItem): { curso: string; anioNatural: number } => {
      const codeMatch = (vac.numRegistro || '').match(/-(\d{4})-/);
      const curso = codeMatch
        ? getAcademicCourseLabelFromCode(codeMatch[1])
        : vac.fechaRegistro
        ? getAcademicCourseLabelFromCode(formatVacancyCourseCode(vac.fechaRegistro))
        : academicYear || '2026/27';
      const yearMatch = (vac.fechaRegistro || '').match(/^(\d{4})/);
      const anioNatural = yearMatch ? Number(yearMatch[1]) : new Date().getFullYear();
      return {
        curso,
        anioNatural: Number.isNaN(anioNatural) ? new Date().getFullYear() : anioNatural,
      };
    };

    const maybeArchiveClosedVacancies = () => {
      if (!active || !vacanciesLoaded || !archivedVacanciesLoaded) return;
      const closedList = vacanciesRef.current.filter((v) => v.estadoProceso === 'Cerrada');
      if (closedList.length === 0) return;
      closedList.forEach((closedVac) => {
        if (archivingVacancyIdsRef.current.has(closedVac.id)) return;
        const { curso, anioNatural } = resolveVacancyCourseAndYear(closedVac);
        void handleArchiveVacancyRecord(
          closedVac,
          curso,
          'cubierta_cerrada',
          'Vacante cerrada y archivada automáticamente.',
          anioNatural
        );
      });
    };

    // 1. Start lightweight data & realtime subscriptions IMMEDIATELY (do not wait for full candidate load)
    const unsubVacancies = subscribeVacancies((liveVacancies) => {
      vacanciesRef.current = liveVacancies;
      setVacancies(liveVacancies);
      vacanciesLoaded = true;
      maybeArchiveClosedVacancies();
    });
    const unsubArchivedCandidates = subscribeArchivedCandidates((records) => {
      setArchivedCandidates(records);
      archivedLoaded = true;
      maybeRunAutoArchive();
    });
    const unsubArchivedVacancies = subscribeArchivedVacancies((records) => {
      archivedVacanciesRef.current = records;
      setArchivedVacancies(records);
      archivedVacanciesLoaded = true;
      maybeArchiveClosedVacancies();
    });
    const unsubEvents = subscribeEvents(setCalendarEvents);

    void ensureSchoolsInitialized().catch((error) => {
      console.error('[Supabase school directory initialization failed]', error);
    });
    const unsubSchools = subscribeSchools((liveSchools) => {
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

    // 2. Candidatos: réplica local al instante, sincronización por diferencias en segundo plano
    //    y cambios en tiempo real. Todo llega por la suscripción a candidateStore.
    const unsubCandidateStore = subscribeCandidateStore((change) => {
      if (!active) return;
      applyCandidateStoreChange(change);
      if (change.upserted.length > 0) setIsLoadingCandidatesInitial(false);
    });
    const unsubCandidatesRealtime = subscribeCandidatesRealtime();

    const runCandidateSync = async (isStartup: boolean) => {
      try {
        await syncCandidates();
        allDetailsLoadedRef.current = true;
        if (active && isStartup) {
          candidatesLoaded = true;
          maybeRunAutoArchive();
        }
      } catch (error) {
        console.error('[Supabase] Error al sincronizar candidatos', error);
      } finally {
        if (active) {
          setIsLoadingCandidatesInitial(false);
          setIsStreamingMoreCandidates(false);
          setIsLoadingAllDetails(false);
        }
      }
    };

    void (async () => {
      await loadLocalCandidates();
      if (!active) return;
      const cachedRecords = getAllCandidateRecords();
      if (cachedRecords.length > 0) {
        applyCandidateStoreChange({ upserted: cachedRecords, deletedIds: [] });
        allDetailsLoadedRef.current = true;
        setIsLoadingCandidatesInitial(false);
      } else {
        setIsStreamingMoreCandidates(true);
        setIsLoadingAllDetails(true);
      }
      await runCandidateSync(true);
    })();

    // Tras importaciones o ediciones externas: sincronización por diferencias.
    const handleSupabaseEvent = () => {
      void runCandidateSync(false);
    };
    window.addEventListener('supabase_candidates_updated', handleSupabaseEvent);

    // Al volver a la pestaña tras un rato (portátil suspendido, etc.) nos ponemos al día.
    let hiddenAt = 0;
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now();
      } else if (hiddenAt && Date.now() - hiddenAt > 2 * 60 * 1000) {
        hiddenAt = 0;
        void runCandidateSync(false);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      active = false;
      unsubCandidateStore();
      unsubCandidatesRealtime();
      unsubVacancies();
      unsubSchools();
      unsubArchivedCandidates();
      unsubArchivedVacancies();
      unsubEvents();
      window.removeEventListener('supabase_candidates_updated', handleSupabaseEvent);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [applyCandidateStoreChange, showToast]);

  // Automatically fetch single candidate detail when opening their profile
  React.useEffect(() => {
    if (selectedCandidateIdForProfile) {
      void ensureCandidateDetailedLoaded(selectedCandidateIdForProfile);
    }
  }, [selectedCandidateIdForProfile, ensureCandidateDetailedLoaded]);

  // Lazily hydrate full details only when entering global analysis/search/compare views or SearchModal
  React.useEffect(() => {
    if (currentNav === 'listados' || currentNav === 'busqueda' || currentNav === 'comparar') {
      void ensureAllCandidateDetailsLoaded();
    }
  }, [currentNav, ensureAllCandidateDetailsLoaded]);

  React.useEffect(() => {
    if (isSearchOpen) {
      void ensureAllCandidateDetailsLoaded();
    }
  }, [isSearchOpen, ensureAllCandidateDetailsLoaded]);

  // Contadores de la barra lateral (eventos de hoy y recordatorios activos). Se recalculan cuando
  // cambian los datos o cada minuto, no en cada pintado de la aplicación.
  const [clockTick, setClockTick] = useState(0);
  React.useEffect(() => {
    const timer = window.setInterval(() => setClockTick((t) => t + 1), 60 * 1000);
    return () => window.clearInterval(timer);
  }, []);
  const sidebarReminderCounts = React.useMemo(() => {
    const nowParts = getMadridNowParts();
    const todayCalendarEventsCount = calendarEvents.filter(
      (ev) => ev.status !== 'completado' && ev.status !== 'cancelado' && ev.date === nowParts.iso
    ).length;
    // Los avisos de seguimiento, de las fichas de cualquier curso: quien pasa a la bolsa del curso
    // siguiente sale del directorio de este, y su aviso tiene que sonar igualmente.
    const activeRemindersCount = buildUnifiedReminders(
      calendarEvents,
      candidates,
      candidateDetailedMap,
      nowParts
    ).filter((item) => item.isDueNow || item.isToday).length;
    return { todayCalendarEventsCount, activeRemindersCount };
    // clockTick fuerza el recálculo cada minuto.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calendarEvents, candidates, candidateDetailedMap, clockTick]);

  // Precarga de las vistas más usadas cuando el navegador queda libre.
  React.useEffect(() => {
    if (!user) return;
    const preload = () => PRELOADED_VIEWS.forEach((load) => void load().catch(() => {}));
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (handle: number) => void;
    };
    if (w.requestIdleCallback) {
      const handle = w.requestIdleCallback(preload, { timeout: 4000 });
      return () => w.cancelIdleCallback?.(handle);
    }
    const timer = window.setTimeout(preload, 2000);
    return () => window.clearTimeout(timer);
  }, [user]);

  // Real-time in-app & browser reminder watcher (runs every 60s on calendarEvents)
  React.useEffect(() => {
    const checkDueReminders = () => {
      const nowParts = getMadridNowParts();
      for (const evt of calendarEvents) {
        const evalRes = evaluateEventReminder(evt, nowParts);
        if (!evalRes.isWithinReminderWindow) continue;
        const triggerKey = `${evt.id}::${evt.reminder}::${evt.date}::${evt.startTime || 'allDay'}`;
        if (triggeredReminderKeysRef.current.has(triggerKey)) continue;
        triggeredReminderKeysRef.current.add(triggerKey);

        const withWhom = evt.linkedName ? ` · Con: ${evt.linkedName}` : '';
        const whenStr = evt.allDay ? 'Hoy' : evt.startTime || '';
        const remText = evt.reminder !== 'none' ? ` (${REMINDER_LABELS[evt.reminder]})` : '';
        const msg = `Recordatorio${remText}: ${evt.title}${withWhom}${whenStr ? ` · ${whenStr}` : ''}`;
        showToast(msg);

        if (
          typeof window !== 'undefined' &&
          'Notification' in window &&
          Notification.permission === 'granted'
        ) {
          try {
            new Notification(evt.title, {
              body: `${evt.linkedName ? `Con: ${evt.linkedName} · ` : ''}${whenStr || 'Hoy'} · ${evt.schoolName || 'Consolación'}`,
            });
          } catch {
            // Ignore notification failures in restricted iframe contexts
          }
        }
      }
    };

    checkDueReminders();
    const timer = window.setInterval(checkDueReminders, 60_000);
    return () => window.clearInterval(timer);
  }, [calendarEvents, showToast]);

  /** Si la ficha es de otro curso (p. ej. pasó a la bolsa del siguiente), la aplicación pasa a ese curso. */
  const showCandidateCourse = (candidateId: string) => {
    const cand = candidates.find((c) => c.id === candidateId);
    if (!cand) return;
    const det = candidateDetailedMapRef.current[cand.id];
    if (isCandidateVisibleInCourse(cand, det, academicYear, archivedCandidates, archivedByCandidateIdMap)) return;
    const course = normalizeAcademicYearLabel(cand.cursoEscolar || det?.cursoEscolar);
    if (!course || course === normalizeAcademicYearLabel(academicYear)) return;
    setAcademicYear(course);
    showToast(`Esta ficha es del curso ${course}: la aplicación pasa a ese curso.`);
  };

  const handleOpenCandidateFullProfile = (cand: Candidate, tabId?: 1 | 2 | 3 | 4 | 5) => {
    setPendingCribaReturn(null);
    setSelectedCandidateIdForProfile(cand.id);
    setSelectedCandidateTabForProfile(tabId);
    setCurrentNav('candidatos');
    void ensureCandidateDetailedLoaded(cand.id);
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

  /**
   * Contratación que no ha seguido: quita al candidato de la vacante, anota el caso en sus
   * observaciones y, si se pide, la reabre (también si estaba archivada).
   */
  const handleReleaseFailedHire = async ({
    candidateId,
    vacancyId,
    note,
    reopenVacancy,
  }: {
    candidateId: string;
    candidateName: string;
    vacancyId: string;
    note: string;
    reopenVacancy: boolean;
  }) => {
    const release = (v: VacancyItem): VacancyItem => {
      const ids = (v.candidateIds || []).filter((id) => id !== candidateId);
      const obs = (v.observaciones || '').trim();
      return {
        ...v,
        candidateIds: ids,
        totalCandidatos: ids.length,
        observaciones: obs.includes(note) ? obs : [obs, note].filter(Boolean).join('\n'),
        estadoProceso: reopenVacancy && !isVacancyActive(v) ? 'Abierta' : v.estadoProceso,
      };
    };

    const active = vacanciesRef.current.find((v) => v.id === vacancyId);
    if (active) {
      const updated = release(active);
      vacanciesRef.current = vacanciesRef.current.map((v) => (v.id === vacancyId ? updated : v));
      setVacancies((prev) => prev.map((v) => (v.id === vacancyId ? updated : v)));
      try {
        await saveVacancy(updated);
        showToast(
          reopenVacancy && updated.estadoProceso !== active.estadoProceso
            ? `Vacante ${updated.numRegistro} reabierta para una nueva selección.`
            : `Vacante ${updated.numRegistro} actualizada.`
        );
      } catch (e) {
        console.error(e);
        showToast('No se ha podido actualizar la vacante en Supabase.');
      }
      return;
    }

    const archived = archivedVacanciesRef.current.find(
      (r) => r.vacancyId === vacancyId || r.originalVacancy?.id === vacancyId
    );
    if (!archived?.originalVacancy) return;
    const releasedVac = release(archived.originalVacancy);
    if (reopenVacancy) {
      await handleReactivateVacancyRecord({ ...archived, originalVacancy: { ...releasedVac, estadoProceso: 'Abierta' } });
    } else {
      const record = { ...archived, originalVacancy: releasedVac };
      archivedVacanciesRef.current = archivedVacanciesRef.current.map((r) => (r.id === record.id ? record : r));
      setArchivedVacancies((prev) => prev.map((r) => (r.id === record.id ? record : r)));
      try {
        await saveArchivedVacancy(record);
      } catch (e) {
        console.error(e);
        showToast('No se ha podido actualizar la vacante archivada.');
      }
    }
  };

  const handleCandidateDetailedUpdated = async (
    updatedCand: Candidate,
    updatedDet: CandidateDetailed
  ) => {
    // Primero se guarda; solo si se ha guardado, el resto de pantallas lo dan por bueno.
    await saveCandidate(updatedCand, updatedDet);
    loadedDetailedIdsRef.current.add(updatedCand.id);
    setCandidates((prev) =>
      prev.map((c) => (c.id === updatedCand.id ? updatedCand : c))
    );
    setCandidateDetailedMap((prev) => ({
      ...prev,
      [updatedCand.id]: updatedDet,
    }));
  };

  // Lectura automática de los CV de Drive, por tandas, mientras la aplicación está abierta.
  useBackgroundCvReading({
    enabled: isSupabaseConfigured(),
    // Solo se refrescan las fichas que ya estaban cargadas en pantalla.
    onCandidateSaved: (savedCand, savedDet) => {
      setCandidateDetailedMap((prev) =>
        prev[savedCand.id] ? { ...prev, [savedCand.id]: savedDet } : prev
      );
    },
  });

  const handleArchiveCandidatesList = async (
    items: Array<{ candidate: Candidate; detailed?: CandidateDetailed }>,
    cursoEscolar: string,
    anioNatural: number,
    motivo: MotivoArchivoCandidato,
    observaciones: string
  ) => {
    if (items.length === 0) return;

    // Ensure full detailed records are loaded before archiving so nothing is lost in Archive
    const missingDetailIds = items
      .filter((i) => !i.detailed && !loadedDetailedIdsRef.current.has(i.candidate.id))
      .map((i) => i.candidate.id);
    const hydratedMap =
      missingDetailIds.length > 0 ? await ensureCandidateDetailsBatch(missingDetailIds) : {};

    const motivoCfg = MOTIVOS_CANDIDATOS_CONFIG[motivo];
    const nowDateStr = new Date().toLocaleDateString('es-ES', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
    const stamp = Date.now();

    const newArchiveRecords: ArchiveRecordCandidate[] = items.map(({ candidate, detailed }, idx) => {
      const det =
        detailed ||
        hydratedMap[candidate.id] ||
        candidateDetailedMapRef.current[candidate.id] ||
        getCandidateDetails(candidate);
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
    if (archivingVacancyIdsRef.current.has(vac.id)) return;
    archivingVacancyIdsRef.current.add(vac.id);

    try {
      const existingArchive = archivedVacanciesRef.current.find(
        (r) => r.vacancyId === vac.id || (vac.numRegistro && r.codigoConvocatoria === vac.numRegistro)
      );

      if (existingArchive) {
        vacanciesRef.current = vacanciesRef.current.filter((v) => v.id !== vac.id);
        setVacancies((prev) => prev.filter((v) => v.id !== vac.id));
        try {
          await deleteVacancy(vac.id);
        } catch (err) {
          console.error('Error al limpiar vacante ya archivada:', err);
        }
        return;
      }

      const motivoCfg = MOTIVOS_VACANTES_CONFIG[motivo];
      const newRecord: ArchiveRecordVacancy = {
        id: `arch-vac-${vac.id}`,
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

      vacanciesRef.current = vacanciesRef.current.filter((v) => v.id !== vac.id);
      archivedVacanciesRef.current = [newRecord, ...archivedVacanciesRef.current];
      setVacancies((prev) => prev.filter((v) => v.id !== vac.id));
      setArchivedVacancies((prev) =>
        prev.some((r) => r.id === newRecord.id) ? prev : [newRecord, ...prev]
      );

      await saveArchivedVacancy(newRecord);
      await deleteVacancy(vac.id);
    } catch (error) {
      console.error('Error al archivar vacante:', error);
      showToast('Error al guardar el archivo de la vacante.');
    } finally {
      archivingVacancyIdsRef.current.delete(vac.id);
    }
  };

  const handleVacanciesUpdated = async (nextList: VacancyItem[]) => {
    const closedVacancies = nextList.filter(
      (v) => v.estadoProceso === 'Cerrada' && vacanciesRef.current.some((old) => old.id === v.id && old.estadoProceso !== 'Cerrada')
    );

    const activeOnly = nextList.filter((v) => !closedVacancies.some((c) => c.id === v.id));
    vacanciesRef.current = activeOnly;
    setVacancies(activeOnly);

    for (const closedVac of closedVacancies) {
      await handleArchiveVacancyRecord(
        closedVac,
        academicYear || '2026/27',
        'cubierta_cerrada',
        'Vacante cerrada y archivada automáticamente.'
      );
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
    options: IncludeBolsaPayload
  ) => {
    if (!items.length) return;
    const missingDetailIds = items
      .filter((i) => !i.detailed && !loadedDetailedIdsRef.current.has(i.candidate.id))
      .map((i) => i.candidate.id);
    const hydratedBolsaMap =
      missingDetailIds.length > 0 ? await ensureCandidateDetailsBatch(missingDetailIds) : {};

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
      const base =
        det ||
        hydratedBolsaMap[cand.id] ||
        candidateDetailedMapRef.current[cand.id] ||
        getCandidateDetails(cand);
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
          ? `Ficha de ${displayProperName(items[0].candidate.name)} guardada en la bolsa para el curso ${targetCourse}.`
          : `${formatCount(items.length)} fichas guardadas en la bolsa para el curso ${targetCourse}.`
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
      const baseDet =
        detailed ||
        hydratedBolsaMap[candidate.id] ||
        candidateDetailedMapRef.current[candidate.id] ||
        getCandidateDetails(candidate);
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
          ? `Ficha de ${displayProperName(items[0].candidate.name)} en la bolsa: pasa al curso ${targetCourse}.`
          : `${formatCount(items.length)} fichas en la bolsa: pasan al curso ${targetCourse}.`
      );
    } catch (error) {
      console.error('Error al incluir en Bolsa de Reserva:', error);
      showToast('No se ha podido incluir en la bolsa. Revisa la conexión e inténtalo de nuevo.');
    }
  };

  const handleReactivateVacancyRecord = async (record: ArchiveRecordVacancy) => {
    const fallbackSchool = resolveSchoolRecord(undefined, record.colegio) || getSchoolsSettings()[0];
    const baseRestored: VacancyItem = record.originalVacancy || {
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

    const restoredVac: VacancyItem = {
      ...baseRestored,
      estadoProceso: baseRestored.estadoProceso === 'Cerrada' ? 'Abierta' : baseRestored.estadoProceso,
    };

    archivedVacanciesRef.current = archivedVacanciesRef.current.filter((r) => r.id !== record.id);
    if (!vacanciesRef.current.some((v) => v.id === restoredVac.id)) {
      vacanciesRef.current = [restoredVac, ...vacanciesRef.current];
    }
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
    await ensureAllCandidateDetailsLoaded(true);
  };

  return (
    <div className="min-h-screen bg-neutral-100/70 text-neutral-900 font-sans selection:bg-brand-200">
      {/* Fixed Left Sidebar */}
      {(() => {
        const { todayCalendarEventsCount, activeRemindersCount } = sidebarReminderCounts;

        return (
          <>
            <Sidebar
              currentNav={currentNav}
              onSelectNav={(id) => {
                const go = () => {
                  if (id !== 'candidatos') {
                    setPendingCribaReturn(null);
                  }
                  if (id !== 'ajustes') {
                    setInitialSettingsTab(undefined);
                  }
                  React.startTransition(() => {
                    setCurrentNav(id);
                  });
                };
                if (id === 'candidatos') go();
                else guardCandidatesExit(go);
              }}
              theme={currentTheme}
              isOpenMobile={isMobileMenuOpen}
              onCloseMobile={() => setIsMobileMenuOpen(false)}
              onLogoutClick={() => setIsLogoutOpen(true)}
              candidatesCount={activeCandidatesForCourse.length}
              vacanciesCount={kpiMetrics.docenteVacanciesCount}
              noDocenteVacanciesCount={kpiMetrics.noDocenteVacanciesCount}
              calendarEventsCount={todayCalendarEventsCount}
              remindersCount={activeRemindersCount}
              onOpenReminders={() => setIsRemindersOpen(true)}
              keywordSearchQuery={keywordSearchQuery}
              onKeywordSearchChange={(nextQuery) => {
                setKeywordSearchQuery(nextQuery);
                // Con una ficha a medio guardar no se salta a la búsqueda al escribir: con Intro, sí (y pregunta).
                const holdForUnsaved = currentNav === 'candidatos' && candidatesUnsavedRef.current;
                if (nextQuery.trim().length >= 2 && currentNav !== 'busqueda' && !holdForUnsaved) {
                  setPendingCribaReturn(null);
                  React.startTransition(() => {
                    setCurrentNav('busqueda');
                  });
                }
              }}
              onKeywordSearchSubmit={(submittedQuery) => {
                setKeywordSearchQuery(submittedQuery);
                guardCandidatesExit(() => {
                  setPendingCribaReturn(null);
                  React.startTransition(() => {
                    setCurrentNav('busqueda');
                  });
                });
              }}
            />

            {/* Main Content Area */}
            <div className="lg:pl-72 flex flex-col min-h-screen min-w-0">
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
                    <span className="block text-sm leading-tight font-semibold text-neutral-900">Consolación</span>
                    <span className="block text-xs leading-tight text-neutral-500">Fundación Educativa</span>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setIsRemindersOpen(true)}
                    className="relative p-2 text-neutral-600 hover:text-neutral-900 rounded-lg hover:bg-neutral-100"
                    aria-label="Abrir recordatorios y avisos"
                    title="Recordatorios y Avisos"
                  >
                    <Bell className="w-5 h-5" />
                    {activeRemindersCount > 0 && (
                      <span className="absolute top-0.5 right-0.5 min-w-4 h-4 px-1 rounded-full bg-rose-600 text-white text-2xs font-semibold flex items-center justify-center tabular-nums">
                        {activeRemindersCount}
                      </span>
                    )}
                  </button>
                  <button
                    onClick={() => setIsSearchOpen(true)}
                    className="p-2 text-neutral-600 hover:text-neutral-900 rounded-lg hover:bg-neutral-100"
                    aria-label="Buscar"
                  >
                    <Search className="w-5 h-5" />
                  </button>
                </div>
              </div>

        {/* Body Container */}
        <main
          className={`flex-1 p-4 sm:p-6 lg:px-8 lg:py-6 w-full mx-auto min-w-0 ${
            currentNav === 'candidatos' ? 'max-w-none' : 'max-w-[1680px]'
          }`}
        >
          <React.Suspense fallback={<ViewLoadingFallback />}>
          {currentNav === 'panel' ? (
            <div>
              {/* A. CABECERA / BANNER SUPERIOR */}
              <DashboardHeader
                onNewVacancyClick={openNewVacancyForm}
                onSearchClick={() => setIsSearchOpen(true)}
                academicYear={academicYear}
                setAcademicYear={setAcademicYear}
              />

              {/* B. CIFRAS DEL DÍA */}
              <PanelStats
                candidates={activeCandidatesForCourse}
                calendarEvents={calendarEvents}
                openVacanciesCount={kpiMetrics.openVacanciesCount}
                openDocenteVacancies={kpiMetrics.openDocenteVacancies}
                openNoDocenteVacancies={kpiMetrics.openNoDocenteVacancies}
                hiredCount={kpiMetrics.hiredCount}
                aptoCount={kpiMetrics.aptoCount}
                interviewedCount={kpiMetrics.interviewedCount}
                onOpenCandidates={() => React.startTransition(() => setCurrentNav('candidatos'))}
                onOpenVacancies={() => React.startTransition(() => setCurrentNav('vacantes'))}
                onOpenCalendar={() => React.startTransition(() => setCurrentNav('calendario'))}
                onOpenHired={() => {
                  setCandidatesStatusPreset('Contratado');
                  React.startTransition(() => setCurrentNav('candidatos'));
                }}
              />

              {/* C. VACANTES (con sus aptos), PRÓXIMAS ENTREVISTAS Y DEMANDA */}
              <div className="mb-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
                <VacanciesBlock
                  onViewAllVacancies={() => React.startTransition(() => setCurrentNav('vacantes'))}
                  onNewVacancy={openNewVacancyForm}
                  onOpenVacancyCriba={(cribaContext) => {
                    setResumeCribaContext(cribaContext);
                    setCurrentNav(cribaContext.returnNav || 'vacantes');
                  }}
                  vacancies={vacancies}
                  candidates={activeCandidatesForCourse}
                  candidateDetailedMap={candidateDetailedMap}
                />
                <div className="grid gap-6">
                  <InterviewsBlock
                    calendarEvents={calendarEvents}
                    candidates={activeCandidatesForCourse}
                    onOpenCandidateDetail={(candidate) => handleOpenCandidateFullProfile(candidate)}
                    onOpenCalendar={() => React.startTransition(() => setCurrentNav('calendario'))}
                  />
                  <TrialPeriodsBlock
                    candidates={activeCandidatesForCourse}
                    candidateDetailedMap={candidateDetailedMap}
                    onOpenCandidateContratacion={(candidate) => handleOpenCandidateFullProfile(candidate, 4)}
                  />
                  <DemandBlock
                    candidates={activeCandidatesForCourse}
                    candidateDetailedMap={candidateDetailedMap}
                    onOpenReports={() => React.startTransition(() => setCurrentNav('listados'))}
                  />
                </div>
              </div>

              {/* D. ÚLTIMOS FORMULARIOS REGISTRADOS DE GOOGLE FORMS Y VALIDACIÓN */}
              <RecentGoogleFormsModule
                theme={currentTheme}
                vacancies={vacancies}
                activeCandidateIds={activeCandidateIds}
                onOpenVacancyCriba={(cribaContext) => {
                  setResumeCribaContext(cribaContext);
                  setCurrentNav(cribaContext.returnNav || 'vacantes');
                }}
                candidates={candidates}
                candidateDetailedMap={candidateDetailedMap}
                googleSettings={googleSettings}
                onGoogleSettingsUpdated={setGoogleSettings}
                onOpenCandidateDetail={(candidate) => handleOpenCandidateFullProfile(candidate)}
                onEnsureCandidateDetailsBatch={ensureCandidateDetailsBatch}
                onOpenGoogleFormsSettings={() => {
                  setInitialSettingsTab('integracion');
                  React.startTransition(() => setCurrentNav('ajustes'));
                }}
                onDeleteCandidates={async (idsToRemove) => {
                  await deleteCandidates(idsToRemove);
                  const idSet = new Set(idsToRemove);
                  setCandidates((prev) => prev.filter((c) => !idSet.has(c.id)));
                  setCandidateDetailedMap((prev) => {
                    const next = { ...prev };
                    idsToRemove.forEach((id) => {
                      delete next[id];
                      loadedDetailedIdsRef.current.delete(id);
                    });
                    return next;
                  });
                }}
                showToast={showToast}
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
              isLoadingAllDetails={isLoadingAllDetails}
              onEnsureAllCandidateDetails={() => ensureAllCandidateDetailsLoaded()}
            />
          ) : currentNav === 'candidatos' ? (
            /* Componente Completo para el Menú CANDIDATOS con 6 Módulos */
            <CandidatesView
              candidates={activeCandidatesForCourse}
              allDatabaseCandidates={candidates}
              detailedMap={candidateDetailedMap}
              archivedCandidates={archivedCandidates}
              archivedVacancies={archivedVacancies}
              vacancies={vacancies}
              academicYear={academicYear}
              presetStatusFilter={candidatesStatusPreset}
              onConsumePresetStatusFilter={clearCandidatesStatusPreset}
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
                idsToRemove.forEach((id) => loadedDetailedIdsRef.current.delete(id));
                try {
                  await deleteCandidates(idsToRemove);
                  showToast(`Se han eliminado ${idsToRemove.length} candidatos del sistema.`);
                } catch (e) {
                  console.error(e);
                  showToast('Error al eliminar candidatos de Supabase.');
                }
              }}
              onArchiveCandidates={handleArchiveCandidatesList}
              onReleaseFailedHire={handleReleaseFailedHire}
              onIncludeInBolsa={handleIncludeCandidatesInBolsa}
              onMergeDuplicateCluster={async (payload) => handleMergeDuplicatePayloads([payload])}
              onMergeDuplicateBatch={handleMergeDuplicatePayloads}
              onRefreshCandidatesScan={handleRefreshAllCandidatesScan}
              onAssignCandidatesToVacancy={handleAssignCandidatesToVacancy}
              onCandidateDetailedUpdated={handleCandidateDetailedUpdated}
              onEnsureCandidateDetail={ensureCandidateDetailedLoaded}
              onEnsureCandidateDetailsBatch={ensureCandidateDetailsBatch}
              onEnsureAllCandidateDetails={() => ensureAllCandidateDetailsLoaded()}
              loadingCandidateDetailId={loadingCandidateDetailId}
              isLoadingAllDetails={isLoadingAllDetails}
              isLoadingCandidatesInitial={isLoadingCandidatesInitial}
              isStreamingMoreCandidates={isStreamingMoreCandidates}
              calendarEvents={calendarEvents}
              onSaveCalendarEvent={handleSaveCalendarEvent}
              onUnsavedChangesChange={handleCandidatesUnsavedChange}
            />
          ) : currentNav === 'vacantes' ? (
            /* Componente Completo para el Menú VACANTES DOCENTES */
            <VacanciesView
              archivedVacancyCodes={archivedVacancyCodes}
              theme={currentTheme}
              mode="docente"
              requestCreate={pendingNewVacancy}
              onCreateRequestHandled={handleNewVacancyRequestHandled}
              candidates={activeCandidatesForCourse}
              candidateDetailedMap={candidateDetailedMap}
              onCandidateDetailedUpdated={handleCandidateDetailedUpdated}
              onEnsureAllCandidateDetails={() => ensureAllCandidateDetailsLoaded()}
              isLoadingAllDetails={isLoadingAllDetails}
              vacancies={vacancies}
              academicYear={academicYear}
              onUpdateVacancies={handleVacanciesUpdated}
              onArchiveVacancy={(vac) => {
                const codeMatch = (vac.numRegistro || '').match(/-(\d{4})-/);
                const curso = codeMatch
                  ? getAcademicCourseLabelFromCode(codeMatch[1])
                  : academicYear || '2026/27';
                const yearMatch = (vac.fechaRegistro || '').match(/^(\d{4})/);
                const anio = yearMatch ? Number(yearMatch[1]) : new Date().getFullYear();
                return handleArchiveVacancyRecord(
                  vac,
                  curso,
                  'cubierta_cerrada',
                  'Vacante cerrada y archivada desde Gestión de Vacantes.',
                  Number.isNaN(anio) ? new Date().getFullYear() : anio
                );
              }}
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
              calendarEvents={calendarEvents}
              onSaveCalendarEvent={handleSaveCalendarEvent}
            />
          ) : currentNav === 'vacantes-no-docentes' ? (
            /* Componente Completo para el Menú VACANTES NO DOCENTES (búsqueda por CV/PDF) */
            <VacanciesView
              archivedVacancyCodes={archivedVacancyCodes}
              theme={currentTheme}
              mode="no_docente"
              candidates={activeCandidatesForCourse}
              candidateDetailedMap={candidateDetailedMap}
              onCandidateDetailedUpdated={handleCandidateDetailedUpdated}
              onEnsureAllCandidateDetails={() => ensureAllCandidateDetailsLoaded()}
              isLoadingAllDetails={isLoadingAllDetails}
              vacancies={vacancies}
              academicYear={academicYear}
              onUpdateVacancies={handleVacanciesUpdated}
              onArchiveVacancy={(vac) => {
                const codeMatch = (vac.numRegistro || '').match(/-(\d{4})-/);
                const curso = codeMatch
                  ? getAcademicCourseLabelFromCode(codeMatch[1])
                  : academicYear || '2026/27';
                const yearMatch = (vac.fechaRegistro || '').match(/^(\d{4})/);
                const anio = yearMatch ? Number(yearMatch[1]) : new Date().getFullYear();
                return handleArchiveVacancyRecord(
                  vac,
                  curso,
                  'cubierta_cerrada',
                  'Vacante no docente cerrada y archivada desde Gestión de Vacantes.',
                  Number.isNaN(anio) ? new Date().getFullYear() : anio
                );
              }}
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
              calendarEvents={calendarEvents}
              onSaveCalendarEvent={handleSaveCalendarEvent}
            />
          ) : currentNav === 'calendario' ? (
            /* Componente Completo para el Menú CALENDARIO */
            <CalendarView
              theme={currentTheme}
              events={calendarEvents}
              candidates={activeCandidatesForCourse}
              vacancies={vacancies}
              onSaveEvent={handleSaveCalendarEvent}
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
              archivedVacancies={archivedVacancies}
              allDatabaseCandidates={candidates}
              academicYear={academicYear}
              onBackToPanel={() => setCurrentNav('panel')}
              onOpenCandidateProfile={(candidateId) => {
                setPendingCribaReturn(null);
                setSelectedCandidateIdForProfile(candidateId);
                setCurrentNav('candidatos');
                showToast(`Abriendo ficha completa del aspirante...`);
              }}
              onEnsureAllCandidateDetails={() => ensureAllCandidateDetailsLoaded()}
              onEnsureCandidateDetail={ensureCandidateDetailedLoaded}
              isLoadingAllDetails={isLoadingAllDetails}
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
              onEnsureCandidateDetailsBatch={ensureCandidateDetailsBatch}
              onEnsureAllCandidateDetails={() => ensureAllCandidateDetailsLoaded()}
              isLoadingAllDetails={isLoadingAllDetails}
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
              archivedVacancies={archivedVacancies}
              calendarEvents={calendarEvents}
              onEnsureAllCandidateDetails={() => ensureAllCandidateDetailsLoaded()}
              isLoadingAllDetails={isLoadingAllDetails}
              onCandidateUpdated={async (updatedCand, updatedDet) => {
                loadedDetailedIdsRef.current.add(updatedCand.id);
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
          </React.Suspense>
        </main>

            </div>
          </>
        );
      })()}

      {isUnsavedLeaveOpen ? (
        <React.Suspense fallback={null}>
          <ConfirmDialog
            open
            tone="danger"
            title="¿Salir sin guardar?"
            description="Hay cambios en una ficha de Candidatos que no se han guardado. Si sales ahora, se perderán."
            confirmLabel="Salir sin guardar"
            cancelLabel="Seguir editando"
            onCancel={() => {
              pendingNavRef.current = null;
              setIsUnsavedLeaveOpen(false);
            }}
            onConfirm={() => {
              const action = pendingNavRef.current;
              pendingNavRef.current = null;
              setIsUnsavedLeaveOpen(false);
              candidatesUnsavedRef.current = false;
              action?.();
            }}
          />
        </React.Suspense>
      ) : null}

      {/* Search Modal */}
      {isSearchOpen && (
      <React.Suspense fallback={null}>
      <SearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onSelectCandidate={(cand, tabId) => handleOpenCandidateFullProfile(cand, tabId)}
        onOpenFullSearch={(q) => {
          setKeywordSearchQuery(q);
          guardCandidatesExit(() => setCurrentNav('busqueda'));
        }}
        candidates={activeCandidatesForCourse}
        detailedMap={candidateDetailedMap}
        vacancies={vacancies}
        isLoadingAllDetails={isLoadingAllDetails}
      />
      </React.Suspense>
      )}

      {/* Global Reminders Drawer */}
      {isRemindersOpen && (
      <React.Suspense fallback={null}>
      <RemindersDrawerModal
        isOpen={isRemindersOpen}
        onClose={() => setIsRemindersOpen(false)}
        calendarEvents={calendarEvents}
        candidates={candidates}
        candidateDetailedMap={candidateDetailedMap}
        onOpenCalendar={() => {
          setIsRemindersOpen(false);
          setCurrentNav('calendario');
        }}
        onEditEvent={(evt) => {
          setIsRemindersOpen(false);
          setEditingEventFromDrawer(evt);
        }}
        onOpenCandidateProfile={(candidateId, tabId) => {
          setIsRemindersOpen(false);
          showCandidateCourse(candidateId);
          setPendingCribaReturn(null);
          setSelectedCandidateIdForProfile(candidateId);
          setSelectedCandidateTabForProfile(tabId);
          setCurrentNav('candidatos');
        }}
        onEnableBrowserNotifications={handleEnableBrowserNotifications}
        browserNotificationPermission={browserNotifPermission}
      />
      </React.Suspense>
      )}

      {/* Event Detail Modal opened directly from Reminders Drawer */}
      {editingEventFromDrawer && (
        <React.Suspense fallback={null}>
        <EventDetailModal
          isOpen={true}
          onClose={() => setEditingEventFromDrawer(null)}
          onSave={async (evt) => {
            await handleSaveCalendarEvent(evt);
            showToast(`Evento "${evt.title}" actualizado.`);
          }}
          onDelete={async (eventId) => {
            await handleDeleteCalendarEvent(eventId);
            showToast('Evento eliminado del calendario.');
          }}
          eventToEdit={editingEventFromDrawer}
          theme={currentTheme}
          candidates={activeCandidatesForCourse}
          vacancies={vacancies}
          onOpenCandidateProfile={(cid) => {
            setEditingEventFromDrawer(null);
            setPendingCribaReturn(null);
            setSelectedCandidateIdForProfile(cid);
            setSelectedCandidateTabForProfile(undefined);
            setCurrentNav('candidatos');
          }}
        />
        </React.Suspense>
      )}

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
        <div className="fixed bottom-6 right-6 z-50 bg-neutral-900 text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-xl border border-neutral-700 animate-in fade-in slide-in-from-bottom-2 duration-200 flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-amber-400" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
