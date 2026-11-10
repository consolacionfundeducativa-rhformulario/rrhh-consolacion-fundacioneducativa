import React from 'react';
import { PlusCircle, Search, CalendarDays, ShieldCheck } from 'lucide-react';
import { ThemeConfig } from '../types';
import { useAuth } from '../context/AuthContext';

interface DashboardHeaderProps {
  theme: ThemeConfig;
  onNewVacancyClick: () => void;
  onSearchClick: () => void;
  academicYear: string;
  setAcademicYear: (year: string) => void;
}

export const DashboardHeader: React.FC<DashboardHeaderProps> = ({
  theme,
  onNewVacancyClick,
  onSearchClick,
  academicYear,
  setAcademicYear,
}) => {
  const { user } = useAuth();
  return (
    <div
      className={`relative rounded-3xl overflow-hidden shadow-lg border border-white/20 mb-8 ${theme.bannerBg} text-white transition-all duration-500`}
    >
      {/* Background Architectural campus image blended with luminous color (NO BLACK) */}
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
        <img
          src="/src/assets/images/banner_academic_architecture_1790836038929.jpg"
          alt="Claustro e instalaciones académicas"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center opacity-30 mix-blend-overlay scale-105"
        />
        {/* Bright luminous theme gradient: NO BLACK */}
        <div className={`absolute inset-0 bg-gradient-to-r ${theme.bannerGradient}`} />
        <div className="absolute inset-0 bg-gradient-to-t from-white/10 via-transparent to-white/15" />
      </div>

      {/* Content Layer with larger, crisp typography */}
      <div className="relative z-10 p-6 sm:p-8 lg:p-10 flex flex-col justify-between min-h-[240px]">
        {/* Top Tag & Selector */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-black tracking-widest uppercase bg-white/20 text-white backdrop-blur-md border border-white/30 shadow-xs">
              <span className="w-2 h-2 rounded-full bg-amber-300 animate-pulse" />
              PANEL ADMINISTRADOR
            </span>
            <span className="text-white/40 text-sm hidden sm:inline">|</span>
            <span className="text-xs sm:text-sm font-semibold text-white/90 hidden sm:inline flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-300" />
              <span>{user?.email || 'rhformulario@colegiosconsolacion.com'}</span>
            </span>
          </div>

          {/* Academic Year Selector with clear, large typography */}
          <div className="flex items-center gap-2">
            <div className="flex items-center bg-white/20 hover:bg-white/25 backdrop-blur-md rounded-xl p-1.5 border border-white/30 text-sm text-white shadow-xs transition-colors">
              <CalendarDays className="w-4 h-4 text-white/90 ml-2 mr-2" />
              <select
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                className="bg-transparent text-white font-bold text-xs sm:text-sm pr-3 py-1 focus:outline-none cursor-pointer"
              >
                <option value="2026/27" className="bg-slate-900 text-white font-medium">
                  Curso Escolar 2026/27 (Activo)
                </option>
                <option value="2025/26" className="bg-slate-900 text-white font-medium">
                  Curso Escolar 2025/26 (Histórico)
                </option>
                <option value="2027/28" className="bg-slate-900 text-white font-medium">
                  Curso Escolar 2027/28 (Planificación)
                </option>
              </select>
            </div>
          </div>
        </div>

        {/* Hero Title & Actions */}
        <div className="mt-6 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-white font-sans text-balance drop-shadow-xs">
              Panel de talento
            </h2>
            <p className="mt-2.5 text-base sm:text-lg text-white/95 leading-relaxed font-medium">
              Supervisión en tiempo real de convocatorias abiertas, entrevistas pedagógicas y evaluación del cuerpo docente.
            </p>
          </div>

          {/* Action Buttons: High visibility, large touch targets */}
          <div className="flex items-center gap-3 shrink-0 flex-wrap">
            <button
              onClick={onSearchClick}
              className="flex items-center gap-2 px-5 py-3 rounded-xl bg-white/20 hover:bg-white/30 text-white text-sm font-bold backdrop-blur-md border border-white/30 transition-all shadow-sm active:scale-98"
            >
              <Search className="w-4 h-4 text-white" />
              <span>Buscar docente o plaza</span>
            </button>

            <button
              onClick={onNewVacancyClick}
              className={`flex items-center gap-2 px-5 py-3 rounded-xl ${theme.bannerAccent} text-sm font-black transition-all shadow-md hover:shadow-lg active:scale-98`}
            >
              <PlusCircle className="w-4 h-4" />
              <span>Nueva vacante</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
