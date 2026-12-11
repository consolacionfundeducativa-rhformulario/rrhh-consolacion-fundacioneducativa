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

  const countFormat = new Intl.NumberFormat('es-ES');
  const navItems: { id: NavItemId; label: string; icon: React.ReactNode; count?: string }[] = [
    { id: 'panel', label: 'Panel', icon: <LayoutDashboard /> },
    {
      id: 'candidatos',
      label: 'Candidatos',
      icon: <Users />,
      count: candidatesCount > 0 ? countFormat.format(candidatesCount) : undefined,
    },
    {
      id: 'vacantes',
      label: 'Vacantes',
      icon: <Briefcase />,
      count: vacanciesCount > 0 ? countFormat.format(vacanciesCount) : undefined,
    },
    {
      id: 'vacantes-no-docentes',
      label: 'Vacantes no docentes',
      icon: <UserCog />,
      count: noDocenteVacanciesCount > 0 ? countFormat.format(noDocenteVacanciesCount) : undefined,
    },
    {
      id: 'calendario',
      label: 'Calendario',
      icon: <Calendar />,
      count: calendarEventsCount > 0 ? `${countFormat.format(calendarEventsCount)} hoy` : undefined,
    },
    { id: 'listados', label: 'Listados e informes', icon: <FileSpreadsheet /> },
    { id: 'comparar', label: 'Comparar', icon: <GitCompare /> },
    { id: 'archivo', label: 'Archivo e histórico', icon: <Archive /> },
    { id: 'ajustes', label: 'Ajustes', icon: <Settings /> },
  ];

  const isSearchActive = currentNav === 'busqueda';
  const initials = user?.displayName
    ? user.displayName
        .split(' ')
        .map((n) => n[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : 'AD';

  return (
    <>
      {/* Mobile backdrop */}
      {isOpenMobile && <div className="fixed inset-0 z-40 bg-black/60 lg:hidden" onClick={onCloseMobile} />}

      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 flex w-72 flex-col justify-between overflow-y-auto border-r border-white/10 ${theme.sidebarBg} text-white transition duration-300 [scrollbar-width:none] lg:translate-x-0 [&::-webkit-scrollbar]:hidden ${
          isOpenMobile ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex flex-col">
          {/* Marca */}
          <div className="flex shrink-0 items-center gap-3 border-b border-white/10 px-5 py-4">
            <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-1">
              <img
                src={fundacion.logoUrl || DEFAULT_SYSTEM_LOGO_URL}
                alt="Logo Fundación Educativa Consolación"
                className="size-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <p className="text-base leading-tight font-semibold text-white">Consolación</p>
              <p className="mt-0.5 text-xs text-white/60">Fundación Educativa</p>
            </div>
          </div>

          <nav className="space-y-0.5 px-3 py-3" aria-label="Secciones">
            {/* Búsqueda por palabras en fichas, PDF y documentos */}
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
              className="pb-2"
              role="search"
              aria-label="Buscar candidatos por palabras"
            >
              <label htmlFor="sidebar-keyword-search" className="sr-only">
                Buscar por palabras en fichas, CV y documentos
              </label>
              <div
                className={`group relative flex items-center rounded-lg border transition-colors ${
                  isSearchActive
                    ? 'border-white bg-white text-neutral-900'
                    : 'border-white/15 bg-white/10 text-white focus-within:border-white focus-within:bg-white focus-within:text-neutral-900'
                }`}
              >
                <Search
                  aria-hidden="true"
                  className={`pointer-events-none ml-2.5 size-4 shrink-0 ${
                    isSearchActive ? 'text-neutral-500' : 'text-white/60 group-focus-within:text-neutral-500'
                  }`}
                />
                <input
                  id="sidebar-keyword-search"
                  type="search"
                  enterKeyHint="search"
                  value={keywordSearchQuery}
                  onChange={(e) => onKeywordSearchChange?.(e.target.value)}
                  placeholder="Buscar en fichas y CV"
                  className={`w-full bg-transparent px-2 py-2 text-sm focus:outline-none [&::-webkit-search-cancel-button]:hidden ${
                    isSearchActive
                      ? 'text-neutral-900 placeholder:text-neutral-400'
                      : 'text-white placeholder:text-white/50 focus:text-neutral-900 focus:placeholder:text-neutral-400'
                  }`}
                />
                {keywordSearchQuery ? (
                  <button
                    type="button"
                    onClick={() => onKeywordSearchChange?.('')}
                    className={`mr-1 rounded-md p-1 transition-colors ${
                      isSearchActive
                        ? 'text-neutral-400 hover:text-neutral-800'
                        : 'text-white/60 group-focus-within:text-neutral-500 hover:text-white group-focus-within:hover:text-neutral-900'
                    }`}
                    aria-label="Limpiar la búsqueda"
                  >
                    <X className="size-3.5" />
                  </button>
                ) : null}
              </div>
            </form>

            {navItems.map((item) => {
              const isActive = currentNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => {
                    onSelectNav(item.id);
                    onCloseMobile();
                  }}
                  className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm transition-colors [&_svg]:size-5 [&_svg]:shrink-0 ${
                    isActive ? 'bg-white/15 font-semibold text-white' : 'font-medium text-white/75 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span className={isActive ? 'text-white' : 'text-white/60'} aria-hidden="true">
                      {item.icon}
                    </span>
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.count && (
                    <span className={`shrink-0 text-xs tabular-nums ${isActive ? 'text-white/80' : 'text-white/50'}`}>
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Avisos y sesión */}
        <div className="shrink-0 space-y-1 border-t border-white/10 p-3">
          {onOpenReminders && (
            <button
              type="button"
              onClick={() => {
                onOpenReminders();
                onCloseMobile();
              }}
              className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm font-medium text-white/75 transition-colors hover:bg-white/10 hover:text-white"
              title="Recordatorios del calendario y avisos del próximo curso"
            >
              <span className="flex min-w-0 items-center gap-3">
                <Bell className="size-5 shrink-0 text-white/60" aria-hidden="true" />
                <span className="truncate">Avisos</span>
              </span>
              {remindersCount > 0 && (
                <span className="min-w-5 shrink-0 rounded-full bg-rose-500 px-1.5 text-center text-xs leading-5 font-semibold tabular-nums text-white">
                  {remindersCount}
                </span>
              )}
            </button>
          )}

          <div className="flex items-center gap-3 px-2 pt-2">
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt=""
                className="size-9 shrink-0 rounded-full object-cover"
              />
            ) : (
              <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/15 text-xs font-semibold text-white">
                {initials}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-white" title={user?.displayName || undefined}>
                {user?.displayName || 'Administrador'}
              </p>
              <p className="truncate text-xs text-white/55" title={user?.email || undefined}>
                {user?.email || ''}
              </p>
            </div>
            <button
              type="button"
              onClick={onLogoutClick}
              className="shrink-0 rounded-lg p-2 text-white/60 transition-colors hover:bg-white/10 hover:text-white"
              aria-label="Cerrar sesión"
              title="Cerrar sesión"
            >
              <LogOut className="size-4" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};
