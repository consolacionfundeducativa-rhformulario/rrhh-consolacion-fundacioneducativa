import React from 'react';
import { Users, Briefcase, CheckCircle2, TrendingUp, AlertCircle, ArrowUpRight, Sparkles } from 'lucide-react';
import { ThemeConfig } from '../types';

interface KpiCardsProps {
  theme: ThemeConfig;
  onFilterCandidates: () => void;
  onFilterVacancies: () => void;
  onFilterCompleted: () => void;
  candidatesCount?: number;
  advancedCandidatesCount?: number;
  vacanciesCount?: number;
  totalVacanciesCount?: number;
  completedCount?: number;
}

export const KpiCards: React.FC<KpiCardsProps> = ({
  theme,
  onFilterCandidates,
  onFilterVacancies,
  onFilterCompleted,
  candidatesCount = 0,
  advancedCandidatesCount = 0,
  vacanciesCount = 0,
  totalVacanciesCount,
  completedCount = 0,
}) => {
  const totalVacs = totalVacanciesCount ?? vacanciesCount;

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
      {/* Tarjeta 1: CANDIDATOS ACTIVOS */}
      <div
        onClick={onFilterCandidates}
        className="bg-gradient-to-br from-brand-50/90 via-brand-50/35 to-white rounded-3xl p-6 sm:p-7 border-2 border-brand-200/80 hover:border-brand-300 shadow-sm hover:shadow-md transition-all cursor-pointer group relative overflow-hidden"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-brand-500 text-white flex items-center justify-center shadow-md shadow-brand-500/20 group-hover:scale-105 transition-transform">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <span className="text-xs sm:text-sm font-black uppercase tracking-wider text-brand-900 block">
                CANDIDATOS ACTIVOS
              </span>
              <span className="text-xs sm:text-sm text-neutral-500 font-medium">
                Convocatoria en curso
              </span>
            </div>
          </div>
          <div className="p-2 rounded-xl bg-brand-50 text-brand-600 group-hover:bg-brand-600 group-hover:text-white transition-colors">
            <ArrowUpRight className="w-5 h-5" />
          </div>
        </div>

        <div className="mt-5 flex items-baseline justify-between">
          <div className="text-4xl sm:text-5xl font-black text-neutral-950 font-sans tracking-tight tabular-nums">
            {candidatesCount}
          </div>
          <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-emerald-800 bg-emerald-100 border border-emerald-200 px-3 py-1 rounded-xl">
            <TrendingUp className="w-4 h-4 text-emerald-600" />
            <span>Selección activa</span>
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-neutral-100 flex items-center justify-between text-xs sm:text-sm">
          <span className="font-bold text-brand-950">
            En proceso de selección
          </span>
          <span className="font-semibold text-neutral-500">
            {advancedCandidatesCount} en fase avanzada
          </span>
        </div>
      </div>

      {/* Tarjeta 2: VACANTES ABIERTAS */}
      <div
        onClick={onFilterVacancies}
        className="bg-gradient-to-br from-amber-50/90 via-amber-50/35 to-white rounded-3xl p-6 sm:p-7 border-2 border-amber-200/80 hover:border-amber-300 shadow-sm hover:shadow-md transition-all cursor-pointer group relative overflow-hidden"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-amber-500 text-white flex items-center justify-center shadow-md shadow-amber-500/20 group-hover:scale-105 transition-transform">
              <Briefcase className="w-6 h-6" />
            </div>
            <div>
              <span className="text-xs sm:text-sm font-black uppercase tracking-wider text-amber-950 block">
                VACANTES ACTIVAS
              </span>
              <span className="text-xs sm:text-sm text-neutral-500 font-medium">
                Claustro docente y PAS
              </span>
            </div>
          </div>
          <div className="p-2 rounded-xl bg-amber-50 text-amber-700 group-hover:bg-amber-500 group-hover:text-white transition-colors">
            <ArrowUpRight className="w-5 h-5" />
          </div>
        </div>

        <div className="mt-5 flex items-baseline justify-between">
          <div className="text-4xl sm:text-5xl font-black text-neutral-950 font-sans tracking-tight tabular-nums">
            {vacanciesCount}
          </div>
          <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-amber-900 bg-amber-100 border border-amber-300 px-3 py-1 rounded-xl">
            <AlertCircle className="w-4 h-4 text-amber-700" />
            <span>
              {totalVacs > 0
                ? `${totalVacs} ${totalVacs === 1 ? 'convocatoria' : 'convocatorias'}`
                : 'Sin vacantes'}
            </span>
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-neutral-100 flex items-center justify-between text-xs sm:text-sm">
          <span className="font-bold text-amber-950">
            Pendientes de cubrir
          </span>
          <span className="font-semibold text-neutral-500">
            {vacanciesCount > 0
              ? `${vacanciesCount} ${vacanciesCount === 1 ? 'plaza activa' : 'plazas activas'}`
              : totalVacs > 0
              ? `${totalVacs} cerradas/archivadas`
              : 'Al día'}
          </span>
        </div>
      </div>

      {/* Tarjeta 3: PROCESOS FINALIZADOS */}
      <div
        onClick={onFilterCompleted}
        className="bg-gradient-to-br from-emerald-50/90 via-emerald-50/35 to-white rounded-3xl p-6 sm:p-7 border-2 border-emerald-200/80 hover:border-emerald-300 shadow-sm hover:shadow-md transition-all cursor-pointer group relative overflow-hidden"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-md shadow-emerald-600/20 group-hover:scale-105 transition-transform">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <span className="text-xs sm:text-sm font-black uppercase tracking-wider text-emerald-950 block">
                PROCESOS FINALIZADOS
              </span>
              <span className="text-xs sm:text-sm text-neutral-500 font-medium">
                {completedCount > 0 ? `${completedCount} cerrados` : 'Historial limpio'}
              </span>
            </div>
          </div>
          <div className="p-2 rounded-xl bg-emerald-50 text-emerald-700 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
            <ArrowUpRight className="w-5 h-5" />
          </div>
        </div>

        <div className="mt-5 flex items-baseline justify-between">
          <div className="text-4xl sm:text-5xl font-black text-neutral-950 font-sans tracking-tight tabular-nums">
            {completedCount}
          </div>
          <div className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-neutral-700 bg-neutral-100 px-3 py-1 rounded-xl">
            <span className="font-black text-emerald-700">{completedCount}</span> resueltos
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-neutral-100 flex items-center justify-between text-xs sm:text-sm">
          <span className="font-bold text-emerald-950">
            Contrataciones y cierres
          </span>
          <span className="font-semibold text-neutral-500">
            Datos en tiempo real
          </span>
        </div>
      </div>
    </div>
  );
};
