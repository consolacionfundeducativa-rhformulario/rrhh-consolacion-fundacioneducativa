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
  ShieldCheck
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
  calendarEventsCount?: number;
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
  calendarEventsCount = 0,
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
      badgeColor: 'bg-blue-400/25 text-white font-bold'
    },
    {
      id: 'vacantes',
      label: 'Vacantes',
      icon: <Briefcase className="w-5 h-5" />,
      badge: vacanciesCount > 0 ? String(vacanciesCount) : undefined,
      badgeColor: 'bg-amber-400/30 text-amber-300 font-bold'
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
      badgeColor: 'bg-blue-400/25 text-blue-200 font-bold'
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
        className={`fixed top-0 bottom-0 left-0 z-50 w-72 ${theme.sidebarBg} text-white flex flex-col justify-between transition-all duration-300 border-r border-white/10 lg:translate-x-0 ${
          isOpenMobile ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        } shadow-xl`}
      >
        {/* Top: Brand Header */}
        <div>
          <div className="px-6 py-7 border-b border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-white p-1.5 flex items-center justify-center border border-white/30 shadow-md shrink-0 overflow-hidden">
                <img
                  src={fundacion.logoUrl || DEFAULT_SYSTEM_LOGO_URL}
                  alt="Logo Fundación Educativa Consolación"
                  className="w-full h-full object-contain"
                />
              </div>
              <div>
                <h1 className="text-2xl font-black tracking-tight text-white font-sans flex items-center gap-2">
                  Consolación
                  <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                </h1>
                <p className="text-xs tracking-[0.2em] font-extrabold text-amber-300/90 uppercase mt-0.5">
                  Fundación Educativa
                </p>
              </div>
            </div>
          </div>

          {/* Navigation Items with larger text */}
          <nav className="px-4 py-6 space-y-1.5">
            <p className="px-3 pb-2.5 text-xs font-black uppercase tracking-wider text-white/50">
              Menú Principal
            </p>
            {navItems.map((item) => {
              const isActive = currentNav === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    onSelectNav(item.id);
                    onCloseMobile();
                  }}
                  className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm sm:text-base font-bold transition-all group ${
                    isActive
                      ? `${theme.sidebarActiveBg} shadow-sm`
                      : 'text-white/80 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <div className="flex items-center gap-3.5">
                    <span
                      className={`transition-colors ${
                        isActive ? 'text-amber-300' : 'text-white/70 group-hover:text-white'
                      }`}
                    >
                      {item.icon}
                    </span>
                    <span className="truncate">{item.label}</span>
                  </div>

                  {item.badge && (
                    <span
                      className={`text-xs font-mono px-2.5 py-0.5 rounded-full ${item.badgeColor}`}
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
        <div className="p-5 border-t border-white/10 space-y-4">
          {/* Institution Info */}
          <div className="bg-white/10 rounded-2xl p-3.5 border border-white/15">
            <div className="flex items-center gap-2.5 text-white text-xs sm:text-sm font-bold">
              <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
              <span className="truncate">Colegios Consolación</span>
            </div>
            <p className="text-xs text-white/70 mt-1 truncate">
              Campus Madrid · Convocatoria 26/27
            </p>
          </div>

          {/* Institutional Access Badge */}
          <div className="flex items-center justify-between px-2 pt-1">
            <div className="flex items-center gap-3 min-w-0">
              {user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Admin'}
                  className="w-10 h-10 rounded-xl object-cover border border-amber-300 shadow-md shrink-0"
                />
              ) : (
                <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-400 to-amber-200 text-slate-950 font-black flex items-center justify-center text-sm shadow-md shrink-0">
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
                <div className="flex items-center gap-1.5">
                  <p className="text-xs sm:text-sm font-bold text-white truncate">
                    {user?.displayName || 'Administrador'}
                  </p>
                </div>
                <p className="text-xs text-white/60 truncate font-mono mt-0.5">
                  {user?.email || 'admin@colegiosconsolacion.com'}
                </p>
                <div className="flex items-center gap-1 mt-1">
                  <span className="text-[10px] font-black uppercase text-amber-300 bg-amber-400/20 px-1.5 py-0.5 rounded border border-amber-400/30">
                    Administrador Total
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Cerrar Sesión Button */}
          <button
            onClick={onLogoutClick}
            className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-rose-300 hover:text-white hover:bg-rose-600/30 transition-colors"
          >
            <div className="flex items-center gap-2.5">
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
