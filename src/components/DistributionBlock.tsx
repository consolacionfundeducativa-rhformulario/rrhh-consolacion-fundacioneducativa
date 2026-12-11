import React, { useState } from 'react';
import { Layers, PieChart as PieIcon, ArrowRight, Info, CheckCircle2 } from 'lucide-react';
import { ThemeConfig } from '../types';
import { STAGE_DISTRIBUTION, SOURCE_DISTRIBUTION } from '../data/mockData';

import { Candidate } from '../types';

interface DistributionBlockProps {
  theme: ThemeConfig;
  onViewAllCandidates: () => void;
  candidates?: Candidate[];
}

export const DistributionBlock: React.FC<DistributionBlockProps> = ({
  theme,
  onViewAllCandidates,
  candidates = [],
}) => {
  const [viewMode, setViewMode] = useState<'stage' | 'source'>('stage');
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  // Compute live distributions with memoization
  const { computedStageData, computedSourceData, totalCount } = React.useMemo(() => {
    const stageCounts: Record<string, number> = {};
    const sourceCounts: Record<string, number> = {};

    candidates.forEach((c) => {
      const s = c.stageLabel || c.stage || 'Revisión Curricular';
      stageCounts[s] = (stageCounts[s] || 0) + 1;
      const src = c.source || 'Portal Claustro';
      sourceCounts[src] = (sourceCounts[src] || 0) + 1;
    });

    const colors = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4', '#64748b'];

    const stageData = Object.entries(stageCounts).map(([stage, count], idx) => ({
      stage,
      count,
      percentage: candidates.length > 0 ? Number(((count / candidates.length) * 100).toFixed(1)) : 0,
      color: colors[idx % colors.length],
    }));

    const sourceData = Object.entries(sourceCounts).map(([source, count], idx) => ({
      source,
      count,
      percentage: candidates.length > 0 ? Number(((count / candidates.length) * 100).toFixed(1)) : 0,
      color: colors[idx % colors.length],
    }));

    return {
      computedStageData: stageData,
      computedSourceData: sourceData,
      totalCount: candidates.length,
    };
  }, [candidates]);

  const data = viewMode === 'stage' ? computedStageData : computedSourceData;

  // SVG donut stroke offsets
  let cumulativePercentage = 0;
  const radius = 68;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className="bg-gradient-to-br from-brand-50/65 via-white to-indigo-50/45 rounded-3xl p-6 sm:p-7 border border-brand-200/80 shadow-xs flex flex-col justify-between h-full">
      <div>
        {/* Block Header with Segmented Filter */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-brand-100/80">
          <div>
            <span className="text-xs font-black uppercase tracking-wider text-brand-600 block">
              DISTRIBUCIÓN
            </span>
            <h3 className="text-lg sm:text-xl font-black text-neutral-900 mt-0.5">
              Candidatos por {viewMode === 'stage' ? 'Fase del Proceso' : 'Fuente de Reclutamiento'}
            </h3>
          </div>

          {/* Interactive Toggle Button with larger text */}
          <div className="flex items-center bg-neutral-100 p-1.5 rounded-2xl text-xs sm:text-sm font-bold">
            <button
              onClick={() => {
                setViewMode('stage');
                setHoveredIndex(null);
              }}
              className={`px-4 py-2 rounded-xl transition-all ${
                viewMode === 'stage'
                  ? 'bg-brand-600 text-white shadow-sm font-extrabold'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              Fase del Proceso
            </button>
            <button
              onClick={() => {
                setViewMode('source');
                setHoveredIndex(null);
              }}
              className={`px-4 py-2 rounded-xl transition-all ${
                viewMode === 'source'
                  ? 'bg-brand-600 text-white shadow-sm font-extrabold'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              Fuente
            </button>
          </div>
        </div>

        {totalCount === 0 ? (
          <div className="mt-6 p-8 text-center bg-neutral-50/70 border border-neutral-200/60 rounded-2xl">
            <Layers className="w-10 h-10 text-neutral-400 mx-auto mb-2" />
            <p className="text-sm font-bold text-neutral-700">Sin candidatos registrados</p>
            <p className="text-xs text-neutral-500 mt-1 max-w-sm mx-auto">
              El panel de distribución y fuentes de captación se actualizará automáticamente en cuanto se registren o importen candidaturas a Supabase.
            </p>
            <button
              onClick={onViewAllCandidates}
              className="mt-4 text-xs font-bold px-4 py-2 bg-brand-600 text-white rounded-xl hover:bg-brand-700 transition-colors inline-flex items-center gap-1.5 shadow-xs"
            >
              <span>Ir a Candidatos</span>
            </button>
          </div>
        ) : (
          /* Visual Chart + Breakdown Layout */
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
            {/* SVG Donut Chart */}
            <div className="sm:col-span-5 flex flex-col items-center justify-center relative">
              <div className="relative w-48 h-48 flex items-center justify-center">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 170 170">
                  {/* Background Ring */}
                  <circle
                    cx="85"
                    cy="85"
                    r={radius}
                    fill="transparent"
                    stroke="#f1f5f9"
                    strokeWidth="24"
                  />

                  {/* Data Segments with vibrant colors */}
                  {data.map((item, idx) => {
                    const strokeDasharray = `${(item.percentage / 100) * circumference} ${circumference}`;
                    const strokeDashoffset = -((cumulativePercentage / 100) * circumference);
                    cumulativePercentage += item.percentage;
                    const isHovered = hoveredIndex === idx;

                    return (
                      <circle
                        key={idx}
                        cx="85"
                        cy="85"
                        r={radius}
                        fill="transparent"
                        stroke={item.color}
                        strokeWidth={isHovered ? 28 : 24}
                        strokeDasharray={strokeDasharray}
                        strokeDashoffset={strokeDashoffset}
                        className="transition-all duration-300 cursor-pointer"
                        onMouseEnter={() => setHoveredIndex(idx)}
                        onMouseLeave={() => setHoveredIndex(null)}
                      />
                    );
                  })}
                </svg>

                {/* Center Metrics in Donut */}
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
                  <span className="text-3xl font-black text-neutral-950 font-sans tracking-tight tabular-nums">
                    {hoveredIndex !== null ? data[hoveredIndex].count : totalCount}
                  </span>
                  <span className="text-xs font-bold text-neutral-600 max-w-[90px] leading-tight truncate mt-0.5">
                    {hoveredIndex !== null
                      ? 'stage' in data[hoveredIndex]
                        ? (data[hoveredIndex] as any).stage
                        : (data[hoveredIndex] as any).source
                      : 'Total Postulantes'}
                  </span>
                </div>
              </div>

              <p className="text-xs font-semibold text-neutral-500 mt-2 text-center">
                {viewMode === 'stage'
                  ? 'Fases pedagógicas activas'
                  : 'Canales de captación docente'}
              </p>
            </div>

            {/* Detailed Distribution List */}
            <div className="sm:col-span-7 space-y-3">
              {data.map((item, idx) => {
                const label = 'stage' in item ? (item as any).stage : (item as any).source;
                const isHovered = hoveredIndex === idx;

                return (
                  <div
                    key={idx}
                    onMouseEnter={() => setHoveredIndex(idx)}
                    onMouseLeave={() => setHoveredIndex(null)}
                    className={`p-2.5 rounded-2xl transition-all cursor-pointer border ${
                      isHovered
                        ? 'bg-neutral-50 border-neutral-300 shadow-xs'
                        : 'border-transparent hover:bg-neutral-50/70'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs sm:text-sm">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-3.5 h-3.5 rounded-full shrink-0 shadow-xs"
                          style={{ backgroundColor: item.color }}
                        />
                        <span
                          className={`truncate font-bold ${
                            isHovered ? 'text-neutral-950' : 'text-neutral-800'
                          }`}
                        >
                          {label}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 tabular-nums font-mono text-xs sm:text-sm">
                        <span className="font-black text-neutral-950">{item.count}</span>
                        <span className="text-neutral-500 font-bold w-14 text-right">
                          ({item.percentage}%)
                        </span>
                      </div>
                    </div>

                    {/* Horizontal Bar with larger height */}
                    <div className="w-full bg-neutral-100 rounded-full h-2.5 mt-2 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${item.percentage}%`,
                          backgroundColor: item.color,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Footer Link with larger text */}
      <div className="mt-6 pt-4 border-t border-brand-100/80 flex items-center justify-between text-xs sm:text-sm">
        <span className="text-neutral-500 font-medium">
          Última baremación: hoy a las 08:30
        </span>
        <button
          onClick={onViewAllCandidates}
          className="font-bold text-brand-600 hover:text-brand-800 flex items-center gap-1.5 transition-colors group"
        >
          <span>Ver todos los candidatos</span>
          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
        </button>
      </div>
    </div>
  );
};
