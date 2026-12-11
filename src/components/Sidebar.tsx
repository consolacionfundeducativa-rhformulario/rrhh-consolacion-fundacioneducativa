import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  Users,
  Briefcase,
  Calendar,
  FileSpreadsheet,
  GitCompare,
  Archive,
  Settings,
  LogOut,
  ChevronRight,
  ShieldCheck,
  Search,
  X,
  UserCog,
  Bell
} from 'lucide-react';
import { NavItemId, ThemeConfig } from '../types';
import { getFundacionSettings } from '../utils/fundacionStorage';
import { DEFAULT_SYSTEM_LOGO_URL } from './ConsolacionLogo';
import { useAuth } from '../context/AuthContext';

interface SidebarProps {
  currentNav: NavItemId;
  onSelectNav: (id: NavItemId) => void;
  theme: ThemeConfig;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  onLogoutClick: () => void;
  candidatesCount?: number;
  vacanciesCount?: number;
  noDocenteVacanciesCount?: number;
  calendarEventsCount?: number;
  remindersCount?: number;
  onOpenReminders?: () => void;
  keywordSearchQuery?: string;
  onKeywordSearchChange?: (query: string) => void;
  onKeywordSearchSubmit?: (query: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentNav,
  onSelectNav,
  theme,
  isOpenMobile,
  onCloseMobile,
  onLogoutClick,
  candidatesCount = 0,
  vacanciesCount = 0,
  noDocenteVacanciesCount = 0,
  calendarEventsCount = 0,
  remindersCount = 0,
  onOpenReminders,
  keywordSearchQuery = '',
  onKeywordSearchChange,
  onKeywordSearchSubmit,
}) => {
  const { user } = useAuth();
  const [fundacion, setFundacion] = useState(getFundacionSettings());

  useEffect(() => {
    const handleSettingsChanged = () => {
      setFundacion(getFundacionSettings());
    };
    window.addEventListener('fundacion_settings_changed', handleSettingsChanged);
    return () => {
      window.removeEventListener('fundacion_settings_changed', handleSettingsChanged);
    };
  }, []);

  const navItems: { id: NavItemId; label: string; icon: React.ReactNode; badge?: string; badgeColor?: string }[] = [
    {
      id: 'panel',
      label: 'Panel',
      icon: <LayoutDashboard className="w-5 h-5" />,
    },
    {
      id: 'candidatos',
      label: 'Candidatos',
      icon: <Users className="w-5 h-5" />,
      badge: candidatesCount > 0 ? String(candidatesCount) : undefined,
      badgeColor: 'bg-brand-400/25 text-white font-bold'
    },
    {
      id: 'vacantes',
      label: 'Vacantes',
      icon: <Briefcase className="w-5 h-5" />,
      badge: vacanciesCount > 0 ? String(vacanciesCount) : undefined,
      badgeColor: 'bg-amber-400/30 text-amber-300 font-bold'
    },
    {
      id: 'vacantes-no-docentes',
      label: 'Vacantes No Docentes',
      icon: <UserCog className="w-5 h-5" />,
      badge: noDocenteVacanciesCount > 0 ? String(noDocenteVacanciesCount) : undefined,
      badgeColor: 'bg-teal-400/30 text-teal-200 font-bold'
    },
    {
      id: 'calendario',
      label: 'Calendario',
      icon: <Calendar className="w-5 h-5" />,
      badge: calendarEventsCount > 0 ? `${calendarEventsCount} hoy` : undefined,
      badgeColor: 'bg-emerald-400/30 text-emerald-300 font-bold'
    },
    {
      id: 'listados',
      label: 'Listados e Informes',
      icon: <FileSpreadsheet className="w-5 h-5" />,
      badge: 'PDF / Excel',
      badgeColor: 'bg-brand-400/25 text-brand-200 font-bold'
    },
    {
      id: 'comparar',
      label: 'Comparar',
      icon: <GitCompare className="w-5 h-5" />,
      badge: 'Radar 360°',
      badgeColor: 'bg-purple-400/25 text-purple-200 font-bold'
    },
    {
      id: 'archivo',
      label: 'Archivo e Histórico',
      icon: <Archive className="w-5 h-5" />,
      badge: 'Cursos',
      badgeColor: 'bg-amber-400/30 text-amber-200 font-bold'
    },
    {
      id: 'ajustes',
      label: 'Ajustes',
      icon: <Settings className="w-5 h-5" />,
      badge: '18 sedes',
      badgeColor: 'bg-emerald-400/25 text-emerald-200 font-bold'
    },
  ];

  return (
    <>
      {/* Mobile backdrop */}
      {isOpenMobile && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-xs z-40 lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-72 ${theme.sidebarBg} text-white flex flex-col justify-between transition-all duration-300 border-r border-white/10 lg:translate-x-0 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
          isOpenMobile ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        } shadow-xl`}
      >
        {/* Top: Brand Header + Menú Principal en un solo bloque */}
        <div className="flex flex-col">
          <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white p-1 flex items-center justify-center border border-white/30 shadow-md shrink-0 overflow-hidden">
                <img
                  src={fundacion.logoUrl || DEFAULT_SYSTEM_LOGO_URL}
                  alt="Logo Fundación Educativa Consolación"
                  className="w-full h-full object-contain"
                />
              </div>
              <div>
                <h1 className="text-xl font-black tracking-tight text-white font-sans flex items-center gap-2 leading-tight">
                  Consolación
                </h1>
                <p className="text-[11px] tracking-[0.18em] font-extrabold text-amber-300/90 uppercase mt-0.5">
                  Fundación Educativa
                </p>
              </div>
            </div>
          </div>

          {/* Navigation Items with integrated Keyword Search inside Menú Principal */}
          <nav className="px-3.5 py-3 space-y-0.5">
            <p className="px-2.5 pb-1 text-[11px] font-black uppercase tracking-wider text-white/50">
              Menú Principal
            </p>

            {/* Campo de búsqueda por palabras en ficha, PDF y documentos */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (onKeywordSearchSubmit) {
                  onKeywordSearchSubmit(keywordSearchQuery);
                } else {
                  onSelectNav('busqueda');
                }
                onCloseMobile();
              }}
              className="px-0.5 pb-2"
              role="search"
              aria-label="Buscar candidatos por palabras"
            >
              <label htmlFor="sidebar-keyword-search" className="sr-only">
                Buscar por palabras en candidatos, PDF o documentos
              </label>
              <div
                className={`group relative flex items-center rounded-xl border transition-all ${
                  currentNav === 'busqueda'
                    ? 'bg-white text-neutral-950 border-amber-300 ring-2 ring-amber-300/50 shadow-sm'
                    : 'bg-white/10 text-white border-white/20 focus-within:bg-white focus-within:text-neutral-950 focus-within:border-white'
                }`}
              >
                <Search
                  className={`w-4 h-4 ml-2.5 shrink-0 pointer-events-none transition-colors ${
                    currentNav === 'busqueda'
                      ? 'text-brand-600'
                      : 'text-amber-300 group-focus-within:text-brand-600'
                  }`}
                />
                <input
                  id="sidebar-keyword-search"
                  type="text"
                  value={keywordSearchQuery}
                  onChange={(e) => {
                    const val = e.target.value;
                    onKeywordSearchChange?.(val);
                  }}
                  placeholder="Buscar palabras (ficha, PDF)..."
                  className={`w-full bg-transparent px-2 py-2 text-xs font-semibold focus:outline-none ${
                    currentNav === 'busqueda'
                      ? 'text-neutral-950 placeholder:text-neutral-400'
                      : 'text-white placeholder:text-white/60 focus:text-neutral-950 focus:placeholder:text-neutral-400'
                  }`}
                />
                {keywordSearchQuery ? (
                  <button
                    type="button"
                    onClick={() => onKeywordSearchChange?.('')}
                    className={`p-1 mr-0.5 rounded-lg transition-colors cursor-pointer ${
                      currentNav === 'busqueda'
                        ? 'text-neutral-400 hover:text-neutral-800'
                        : 'text-white/60 hover:text-white group-focus-within:text-neutral-500 group-focus-within:hover:text-neutral-900'
                    }`}
                    aria-label="Limpiar palabras de búsqueda"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                ) : null}
                <button
                  type="submit"
                  className={`mr-1.5 px-2 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer shrink-0 ${
                    currentNav === 'busqueda'
                      ? 'bg-brand-600 text-white hover:bg-brand-700'
                      : 'bg-white/15 hover:bg-white/25 text-white group-focus-within:bg-brand-600 group-focus-within:text-white'
                  }`}
                  title="Buscar en ficha, PDF y documentos"
                >
                  Ir
                </button>
              </div>
            </form>

            {navItems.map((item) => {
              const isActive = currentNav === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    onSelectNav(item.id);
                    onCloseMobile();
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2 rounded-xl text-sm font-bold transition-all group ${
                    isActive
                      ? `${theme.sidebarActiveBg} shadow-sm`
                      : 'text-white/80 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`transition-colors shrink-0 ${
                        isActive ? 'text-amber-300' : 'text-white/70 group-hover:text-white'
                      }`}
                    >
                      {item.icon}
                    </span>
                    <span className="truncate">{item.label}</span>
                  </div>

                  {item.badge && (
                    <span
                      className={`text-[11px] font-mono px-2 py-0.5 rounded-full shrink-0 ${item.badgeColor}`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Institution Badge & Footer */}
        <div className="p-3.5 border-t border-white/10 space-y-2.5 shrink-0">
          {onOpenReminders && (
            <button
              type="button"
              onClick={() => {
                onOpenReminders();
                onCloseMobile();
              }}
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold text-white transition-colors cursor-pointer"
              title="Ver recordatorios de calendario y alertas de próximo curso"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Bell className={`w-4 h-4 shrink-0 ${remindersCount > 0 ? 'text-amber-300' : 'text-white/75'}`} />
                <span className="truncate">Recordatorios y Avisos</span>
              </div>
              {remindersCount > 0 && (
                <span className="text-[11px] font-mono font-bold tabular-nums px-2 py-0.5 rounded-full bg-rose-500 text-white shrink-0">
                  {remindersCount}
                </span>
              )}
            </button>
          )}

          {/* Institution Info */}
          <div className="bg-white/10 rounded-xl px-3 py-2 border border-white/15">
            <div className="flex items-center gap-2 text-white text-xs font-bold">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="truncate">Colegios Consolación</span>
            </div>
            <p className="text-[11px] text-white/70 mt-0.5 truncate">
              Convocatoria 26/27
            </p>
          </div>

          {/* Institutional Access Badge */}
          <div className="flex items-center justify-between px-1.5">
            <div className="flex items-center gap-2.5 min-w-0">
              {user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Admin'}
                  className="w-9 h-9 rounded-xl object-cover border border-amber-300 shadow-md shrink-0"
                />
              ) : (
                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-amber-400 to-amber-200 text-slate-950 font-black flex items-center justify-center text-xs shadow-md shrink-0">
                  {user?.displayName ? (
                    user.displayName
                      .split(' ')
                      .map((n) => n[0])
                      .slice(0, 2)
                      .join('')
                      .toUpperCase()
                  ) : (
                    'AD'
                  )}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate">
                  {user?.displayName || 'Administrador'}
                </p>
                <p className="text-[11px] text-white/60 truncate font-mono">
                  {user?.email || 'admin@colegiosconsolacion.com'}
                </p>
                <span className="inline-block mt-0.5 text-[10px] font-black uppercase text-amber-300 bg-amber-400/20 px-1.5 py-0.5 rounded border border-amber-400/30">
                  Administrador
                </span>
              </div>
            </div>
          </div>

          {/* Cerrar Sesión Button */}
          <button
            onClick={onLogoutClick}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs sm:text-sm font-bold text-rose-300 hover:text-white hover:bg-rose-600/30 transition-colors"
          >
            <div className="flex items-center gap-2">
              <LogOut className="w-4 h-4" />
              <span>Cerrar sesión</span>
            </div>
            <ChevronRight className="w-4 h-4 opacity-70" />
          </button>
        </div>
      </aside>
    </>
  );
};
