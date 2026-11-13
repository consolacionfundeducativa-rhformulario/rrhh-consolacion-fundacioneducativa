/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Menu, Bell, Search, Sparkles } from 'lucide-react';
import { NavItemId, ThemeId, Candidate, VacancyItem } from './types';
import { THEME_OPTIONS, MOCK_CANDIDATES } from './data/mockData';
import { INITIAL_VACANCIES } from './data/vacanciesMock';
import { getFundacionSettings } from './utils/fundacionStorage';
import { DEFAULT_SYSTEM_LOGO_URL } from './components/ConsolacionLogo';
import { Sidebar } from './components/Sidebar';
import { DashboardHeader } from './components/DashboardHeader';
import { KpiCards } from './components/KpiCards';
import { DistributionBlock } from './components/DistributionBlock';
import { VacanciesBlock } from './components/VacanciesBlock';
import { RecentActivityAndInterviews } from './components/RecentActivityAndInterviews';
import { CandidatesView } from './components/candidates/CandidatesView';
import { VacanciesView } from './components/vacancies/VacanciesView';
import { CalendarView } from './components/calendar/CalendarView';
import { ReportsView } from './components/reports/ReportsView';
import { CompareView } from './components/compare/CompareView';
import { ArchiveView } from './components/archive/ArchiveView';
import { SettingsView } from './components/settings/SettingsView';
import { PlaceholderView } from './components/PlaceholderView';
import { CandidateModal } from './components/CandidateModal';
import { NewVacancyModal } from './components/NewVacancyModal';
import { SearchModal } from './components/SearchModal';
import { LogoutModal } from './components/LogoutModal';
import { useAuth } from './context/AuthContext';
import { LoginView } from './components/auth/LoginView';
import {
  subscribeCandidates,
  subscribeVacancies,
  migrateSchoolsToFirestore,
  syncInitialCandidatesToFirestore,
  seedTwoTestCandidatesToFirestore,
  deleteMultipleCandidatesFromFirestore,
  saveVacancyToFirestore,
} from './services/firebase';
import {
  isSupabaseConfigured,
  fetchCandidatesFromSupabase,
  fetchVacanciesFromSupabase,
} from './services/supabase';

export default function App() {
  const { user, isAuthorized, loading: authLoading, logout } = useAuth();
  const [currentNav, setCurrentNav] = useState<NavItemId>('panel');
  const [themeId, setThemeId] = useState<ThemeId>('academic-blue');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [academicYear, setAcademicYear] = useState('2026/27');

  // Fundacion Settings (logo and info)
  const [fundacion, setFundacion] = useState(getFundacionSettings());

  React.useEffect(() => {
    const handleSettingsChanged = () => {
      setFundacion(getFundacionSettings());
    };
    window.addEventListener('fundacion_settings_changed', handleSettingsChanged);
    return () => {
      window.removeEventListener('fundacion_settings_changed', handleSettingsChanged);
    };
  }, []);

  // Candidates & Vacancies global state synced with Firestore
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [candidateDetailedMap, setCandidateDetailedMap] = useState<Record<string, any>>({});
  const [vacancies, setVacancies] = useState<VacancyItem[]>([]);

  React.useEffect(() => {
    let unsubCandidates = () => {};
    let unsubVacancies = () => {};

    const loadData = async () => {
      // If Supabase is configured, prioritize PostgreSQL
      if (isSupabaseConfigured()) {
        try {
          const [candRes, vacRes] = await Promise.all([
            fetchCandidatesFromSupabase(),
            fetchVacanciesFromSupabase(),
          ]);
          if (candRes.candidates.length > 0) {
            setCandidates(candRes.candidates);
            setCandidateDetailedMap(candRes.detailedMap);
          }
          if (vacRes.length > 0) {
            setVacancies(vacRes);
          }
        } catch (e) {
          console.warn('[Supabase initial load failed, falling back to Firestore]', e);
        }
      }

      // Keep Firestore synced as baseline
      migrateSchoolsToFirestore().catch(console.error);
      syncInitialCandidatesToFirestore().catch(console.error);

      // Real-time subscription to Candidates (Firestore only when Supabase is not configured)
      unsubCandidates = subscribeCandidates((liveCandidates, detailedMap) => {
        if (!isSupabaseConfigured()) {
          setCandidates(liveCandidates);
          if (detailedMap && Object.keys(detailedMap).length > 0) {
            setCandidateDetailedMap(detailedMap);
          }
        }
      });

      // Real-time subscription to Vacancies (Firestore only when Supabase is not configured)
      unsubVacancies = subscribeVacancies((liveVacancies) => {
        if (!isSupabaseConfigured()) {
          setVacancies(liveVacancies);
        }
      });
    };

    loadData();

    // Listen for Supabase connection changes and batch updates
    const handleSupabaseEvent = async () => {
      if (isSupabaseConfigured()) {
        try {
          const [candRes, vacRes] = await Promise.all([
            fetchCandidatesFromSupabase(),
            fetchVacanciesFromSupabase(),
          ]);
          setCandidates(candRes.candidates);
          setCandidateDetailedMap(candRes.detailedMap);
          if (vacRes.length > 0) {
            setVacancies(vacRes);
          }
        } catch (e) {
          console.error('[Supabase reload error]', e);
        }
      }
    };

    window.addEventListener('supabase_config_changed', handleSupabaseEvent);
    window.addEventListener('supabase_candidates_updated', handleSupabaseEvent);

    return () => {
      unsubCandidates();
      unsubVacancies();
      window.removeEventListener('supabase_config_changed', handleSupabaseEvent);
      window.removeEventListener('supabase_candidates_updated', handleSupabaseEvent);
    };
  }, []);

  // Modals and selection state
  const [selectedCandidate, setSelectedCandidate] = useState<Candidate | null>(null);
  const [selectedCandidateIdForProfile, setSelectedCandidateIdForProfile] = useState<string>('');
  const [isNewVacancyOpen, setIsNewVacancyOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isLogoutOpen, setIsLogoutOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const currentTheme = THEME_OPTIONS.find((t) => t.id === themeId) || THEME_OPTIONS[0];

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const handleOpenCandidateFullProfile = (cand: Candidate) => {
    setSelectedCandidateIdForProfile(cand.id);
    setCurrentNav('candidatos');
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
        onSelectNav={(id) => setCurrentNav(id)}
        theme={currentTheme}
        isOpenMobile={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
        onLogoutClick={() => setIsLogoutOpen(true)}
        candidatesCount={candidates.length}
        vacanciesCount={vacancies.length}
        calendarEventsCount={0}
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

              {/* B. SECCIÓN DE MÉTRICAS / TARJETAS KPI */}
              <KpiCards
                theme={currentTheme}
                candidatesCount={candidates.length}
                onFilterCandidates={() => setCurrentNav('candidatos')}
                onFilterVacancies={() => setCurrentNav('vacantes')}
                onFilterCompleted={() => setCurrentNav('listados')}
              />

              {/* C. SECCIÓN DE GRÁFICOS Y ESTADÍSTICAS (2 Bloques) */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
                {/* Bloque 1: Distribución (Fase / Fuente) */}
                <DistributionBlock
                  theme={currentTheme}
                  onViewAllCandidates={() => setCurrentNav('candidatos')}
                  candidates={candidates}
                />

                {/* Bloque 2: Vacantes */}
                <VacanciesBlock
                  theme={currentTheme}
                  onViewAllVacancies={() => setCurrentNav('vacantes')}
                  onNewVacancy={() => setCurrentNav('vacantes')}
                  vacancies={vacancies}
                />
              </div>

              {/* D. SECCIÓN DE MEJORAS RECOMENDADAS: Actividad y Entrevistas */}
              <RecentActivityAndInterviews
                theme={currentTheme}
                onOpenCandidateDetail={(candidate) => handleOpenCandidateFullProfile(candidate)}
                onOpenCalendar={() => setCurrentNav('calendario')}
                candidates={candidates}
              />
            </div>
          ) : currentNav === 'candidatos' ? (
            /* Componente Completo para el Menú CANDIDATOS con 5 Pestañas */
            <CandidatesView
              candidates={candidates}
              detailedMap={candidateDetailedMap}
              theme={currentTheme}
              onBackToPanel={() => setCurrentNav('panel')}
              selectedCandidateId={selectedCandidateIdForProfile}
              onDeleteCandidates={async (idsToRemove) => {
                try {
                  await deleteMultipleCandidatesFromFirestore(idsToRemove);
                  showToast(`Se han eliminado ${idsToRemove.length} candidatos del sistema.`);
                } catch (e) {
                  console.error(e);
                  showToast('Error al eliminar candidatos de Firestore.');
                }
              }}
            />
          ) : currentNav === 'vacantes' ? (
            /* Componente Completo para el Menú VACANTES (Listado y Formulario) */
            <VacanciesView
              theme={currentTheme}
              candidates={candidates}
              vacancies={vacancies}
              onUpdateVacancies={setVacancies}
              onBackToPanel={() => setCurrentNav('panel')}
              onNavigateToCandidatesWithFilter={(vacancyTitle) => {
                setCurrentNav('candidatos');
                showToast(`Filtrando aspirantes para: ${vacancyTitle}`);
              }}
              onOpenCandidateProfile={(candidateId) => {
                setSelectedCandidateIdForProfile(candidateId);
                setCurrentNav('candidatos');
                showToast(`Abriendo perfil detallado del aspirante...`);
              }}
            />
          ) : currentNav === 'calendario' ? (
            /* Componente Completo para el Menú CALENDARIO */
            <CalendarView
              theme={currentTheme}
              onBackToPanel={() => setCurrentNav('panel')}
              onOpenCandidateProfile={(candidateId) => {
                setSelectedCandidateIdForProfile(candidateId);
                setCurrentNav('candidatos');
                showToast(`Abriendo perfil del aspirante desde calendario...`);
              }}
            />
          ) : currentNav === 'listados' ? (
            /* Componente Completo para el Menú LISTADOS E INFORMES */
            <ReportsView
              theme={currentTheme}
              candidates={candidates}
              candidateDetailedMap={candidateDetailedMap}
              vacancies={vacancies}
              onBackToPanel={() => setCurrentNav('panel')}
              onOpenCandidateProfile={(candidateId) => {
                setSelectedCandidateIdForProfile(candidateId);
                setCurrentNav('candidatos');
                showToast(`Abriendo ficha completa del aspirante...`);
              }}
            />
          ) : currentNav === 'comparar' ? (
            /* Componente Completo para el Menú COMPARAR */
            <CompareView
              theme={currentTheme}
              onBackToPanel={() => setCurrentNav('panel')}
              onOpenCandidateProfile={(candidateId) => {
                setSelectedCandidateIdForProfile(candidateId);
                setCurrentNav('candidatos');
                showToast(`Abriendo perfil detallado del aspirante...`);
              }}
            />
          ) : currentNav === 'archivo' ? (
            /* Componente Completo para el Menú ARCHIVO E HISTÓRICO */
            <ArchiveView
              theme={currentTheme}
              onBackToPanel={() => setCurrentNav('panel')}
              activeCandidates={candidates}
              activeVacancies={vacancies}
              onArchiveCandidate={(cand, curso, motivo, obs) => {
                setCandidates((prev) => prev.filter((c) => c.id !== cand.id));
                showToast(`Candidato ${cand.name} archivado en el Curso ${curso}`);
              }}
              onArchiveVacancy={(vac, curso, motivo, obs) => {
                setVacancies((prev) => prev.filter((v) => v.id !== vac.id));
                showToast(`Vacante ${vac.numRegistro} archivada en el Curso ${curso}`);
              }}
              onReactivateCandidate={(candId) => {
                const found = MOCK_CANDIDATES.find((c) => c.id === candId);
                if (found && !candidates.some((c) => c.id === candId)) {
                  setCandidates((prev) => [found, ...prev]);
                }
                showToast('Expediente del candidato reactivado en la bolsa activa.');
              }}
              onReactivateVacancy={(vacId) => {
                const found = INITIAL_VACANCIES.find((v) => v.id === vacId);
                if (found && !vacancies.some((v) => v.id === vacId)) {
                  setVacancies((prev) => [found, ...prev]);
                }
                showToast('Convocatoria reactivada en el panel activo de vacantes.');
              }}
            />
          ) : currentNav === 'ajustes' ? (
            /* Componente Completo para el Menú AJUSTES */
            <SettingsView
              theme={currentTheme}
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
            numRegistro: `VAC-2026-00${vacancies.length + 1}`,
            puestoVacante: title,
            codigoColegio: '01-CAS',
            nombreColegio: 'Colegio Consolación (Castellón de la Plana)',
            nombreAsignatura: title,
            etapa: 'SEC',
            requiereMasterHabilitacion: true,
            experienciaMinima: 1,
            motivoVacante: 'Apertura de Convocatoria',
            motivoCobertura: 'Ampliación de Claustro',
            canalReclutamiento: 'Portal Claustro Consolación',
            fechaRegistro: new Date().toLocaleDateString('es-ES'),
            estadoProceso: 'Abierta',
            prioridad: 'Alta',
            responsableSeleccion: 'Comité de Selección',
            totalCandidatos: 0,
            plazas: 1,
            publicada: true,
            candidateIds: []
          };
          try {
            await saveVacancyToFirestore(newVac);
            showToast(`Convocatoria ${newVac.numRegistro} creada y registrada en Firestore.`);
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
        onSelectCandidate={(cand) => handleOpenCandidateFullProfile(cand)}
        candidates={candidates}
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
