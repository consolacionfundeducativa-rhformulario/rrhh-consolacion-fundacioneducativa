import React, { useState } from 'react';
import { Briefcase, ArrowRight, CheckCircle2, Plus } from 'lucide-react';
import { ThemeConfig } from '../types';
import { DEPARTMENT_STATS } from '../data/mockData';

import { VacancyItem } from '../types';

interface VacanciesBlockProps {
  theme: ThemeConfig;
  onViewAllVacancies: () => void;
  onNewVacancy: () => void;
  vacancies?: VacancyItem[];
}

export const VacanciesBlock: React.FC<VacanciesBlockProps> = ({
  theme,
  onViewAllVacancies,
  onNewVacancy,
  vacancies = [],
}) => {
  const abiertasCount = vacancies.filter((v) => v.estadoProceso === 'Abierta').length;
  const seleccionCount = vacancies.filter((v) => ['En proceso', 'Entrevista', 'Finalista', 'Decisión'].includes(v.estadoProceso)).length;
  const cubiertasCount = vacancies.filter((v) => ['Incorporación', 'Seguimiento', 'Cerrada'].includes(v.estadoProceso)).length;
  const descartadasCount = vacancies.filter((v) => v.estadoProceso === 'Descartada').length;

  const statusSummary = [
    { label: 'Abiertas', count: abiertasCount, bg: 'bg-emerald-50 border-emerald-200 text-emerald-950', dot: 'bg-emerald-500' },
    { label: 'En Selección', count: seleccionCount, bg: 'bg-blue-50 border-blue-200 text-blue-950', dot: 'bg-blue-600' },
    { label: 'Descartadas', count: descartadasCount, bg: 'bg-amber-50 border-amber-200 text-amber-950', dot: 'bg-amber-500' },
    { label: 'Cubiertas', count: cubiertasCount, bg: 'bg-purple-50 border-purple-200 text-purple-950', dot: 'bg-purple-600' },
  ];

  return (
    <div className="bg-white rounded-3xl p-6 sm:p-7 border border-neutral-200/90 shadow-xs flex flex-col justify-between h-full">
      <div>
        {/* Block Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-neutral-100">
          <div>
            <span className="text-xs font-black uppercase tracking-wider text-amber-600 block">
              VACANTES
            </span>
            <h3 className="text-lg sm:text-xl font-black text-neutral-900 mt-0.5">
              Estado de las Convocatorias
            </h3>
          </div>

          <button
            onClick={onNewVacancy}
            className="text-xs sm:text-sm font-bold text-neutral-800 hover:text-neutral-950 px-4 py-2 rounded-xl border border-neutral-300 hover:bg-neutral-50 transition-colors flex items-center gap-1.5 shadow-2xs"
          >
            <Plus className="w-4 h-4 text-blue-600" />
            <span>Añadir Vacante</span>
          </button>
        </div>

        {/* Status Indicators Pill Bar with larger text and bright backgrounds */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5">
          {statusSummary.map((item, idx) => (
            <div
              key={idx}
              className={`p-3.5 rounded-2xl border flex flex-col justify-between ${item.bg}`}
            >
              <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider">
                <span className={`w-2.5 h-2.5 rounded-full ${item.dot}`} />
                <span className="truncate">{item.label}</span>
              </div>
              <div className="text-2xl sm:text-3xl font-black font-sans tracking-tight tabular-nums mt-1.5">
                {item.count}
              </div>
            </div>
          ))}
        </div>

        {/* Progress Bars by Academic Area or Empty State */}
        <div className="mt-6 space-y-4">
          <div className="flex items-center justify-between text-xs sm:text-sm font-bold text-neutral-500 uppercase tracking-wider px-1">
            <span>Convocatorias de Selección</span>
            <span>Estado</span>
          </div>

          {vacancies.length === 0 ? (
            <div className="p-8 text-center bg-neutral-50/70 border border-neutral-200/60 rounded-2xl">
              <Briefcase className="w-10 h-10 text-neutral-400 mx-auto mb-2" />
              <p className="text-sm font-bold text-neutral-700">Sin vacantes activas en este momento</p>
              <p className="text-xs text-neutral-500 mt-1 max-w-sm mx-auto">
                La base de datos de selección está limpia. Crea nuevas convocatorias cuando surjan necesidades en los colegios.
              </p>
              <button
                onClick={onNewVacancy}
                className="mt-4 text-xs font-bold px-4 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors inline-flex items-center gap-1.5 shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Crear Primera Vacante</span>
              </button>
            </div>
          ) : (
            vacancies.slice(0, 4).map((vac) => {
              const isCovered = ['Incorporación', 'Seguimiento', 'Cerrada'].includes(vac.estadoProceso);
              return (
                <div
                  key={vac.id}
                  className="p-3.5 rounded-2xl border border-neutral-100 hover:border-neutral-200 hover:bg-neutral-50/70 transition-all cursor-pointer"
                  onClick={onViewAllVacancies}
                >
                  <div className="flex items-center justify-between text-xs sm:text-sm mb-1.5">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-neutral-900 truncate max-w-[200px]">
                        {vac.puestoVacante}
                      </span>
                      <span className="text-neutral-500 font-medium text-xs">
                        ({vac.nombreColegio?.split('(')[1]?.replace(')', '') || vac.etapa})
                      </span>
                    </div>
                    <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-neutral-100 text-neutral-700">
                      {vac.estadoProceso}
                    </span>
                  </div>
                  <div className="w-full bg-neutral-100 rounded-full h-2 overflow-hidden flex">
                    <div
                      className={`h-full rounded-full transition-all duration-700 ${
                        isCovered ? 'bg-emerald-500 w-full' : 'bg-blue-600 w-1/2'
                      }`}
                    />
                  </div>
                  <div className="flex items-center justify-between mt-1.5 text-xs text-neutral-500">
                    <span>{vac.plazas} plaza{vac.plazas > 1 ? 's' : ''} ofertada{vac.plazas > 1 ? 's' : ''}</span>
                    <span>Límite: {vac.fechaLimite || 'Abierta'}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Footer link */}
      <div className="mt-6 pt-4 border-t border-neutral-100 flex items-center justify-between text-xs sm:text-sm">
        <span className="text-neutral-500 font-medium">
          {vacancies.length === 0
            ? 'Sin convocatorias registradas'
            : `${vacancies.length} convocatoria${vacancies.length === 1 ? '' : 's'} en seguimiento`}
        </span>
        <button
          onClick={onViewAllVacancies}
          className="font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1.5 transition-colors group"
        >
          <span>Gestionar vacantes</span>
          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
        </button>
      </div>
    </div>
  );
};
