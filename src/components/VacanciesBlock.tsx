import React from 'react';
import { Briefcase, ArrowRight, Plus } from 'lucide-react';
import { ThemeConfig, VacancyItem } from '../types';
import { resolveSchoolRecord } from '../utils/fundacionStorage';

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
  const cubiertasStatuses = ['Incorporación', 'Seguimiento', 'Cerrada'];
  const seleccionStatuses = ['En proceso', 'Entrevista', 'Finalista', 'Decisión', 'Apto para otras vacantes'];

  const cubiertasCount = vacancies.filter((v) => cubiertasStatuses.includes(v.estadoProceso)).length;
  const descartadasCount = vacancies.filter((v) => v.estadoProceso === 'Descartada').length;
  const seleccionCount = vacancies.filter((v) => seleccionStatuses.includes(v.estadoProceso)).length;
  const abiertasCount = vacancies.filter(
    (v) =>
      !cubiertasStatuses.includes(v.estadoProceso) &&
      v.estadoProceso !== 'Descartada' &&
      !seleccionStatuses.includes(v.estadoProceso)
  ).length;

  const statusSummary = [
    { label: 'Abiertas', count: abiertasCount, bg: 'bg-emerald-50 border-emerald-200 text-emerald-950', dot: 'bg-emerald-500' },
    { label: 'En Selección', count: seleccionCount, bg: 'bg-brand-50 border-brand-200 text-brand-950', dot: 'bg-brand-600' },
    { label: 'Descartadas', count: descartadasCount, bg: 'bg-amber-50 border-amber-200 text-amber-950', dot: 'bg-amber-500' },
    { label: 'Cubiertas', count: cubiertasCount, bg: 'bg-purple-50 border-purple-200 text-purple-950', dot: 'bg-purple-600' },
  ];

  return (
    <div className="bg-gradient-to-br from-amber-50/60 via-white to-orange-50/40 rounded-3xl p-6 sm:p-7 border border-amber-200/80 shadow-xs flex flex-col justify-between h-full">
      <div>
        {/* Block Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-amber-100/80">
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
            className="text-xs sm:text-sm font-bold text-neutral-800 hover:text-neutral-950 px-4 py-2 rounded-xl border border-neutral-300 hover:bg-neutral-50 transition-colors flex items-center gap-1.5 shadow-2xs cursor-pointer"
          >
            <Plus className="w-4 h-4 text-brand-600" />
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

        {/* Lista completa (con scroll si hay muchas) de convocatorias */}
        <div className="mt-6 space-y-3">
          <div className="flex items-center justify-between text-xs sm:text-sm font-bold text-neutral-500 uppercase tracking-wider px-1">
            <span>Convocatorias de Selección ({vacancies.length})</span>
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
                className="mt-4 text-xs font-bold px-4 py-2 bg-brand-600 text-white rounded-xl hover:bg-brand-700 transition-colors inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Crear Primera Vacante</span>
              </button>
            </div>
          ) : (
            <div className="max-h-72 overflow-y-auto space-y-2.5 pr-1">
              {vacancies.map((vac) => {
                const isCovered = cubiertasStatuses.includes(vac.estadoProceso);
                const resolvedSchool = resolveSchoolRecord(vac.codigoColegio, vac.nombreColegio);
                const schoolCity = resolvedSchool?.ciudad || vac.nombreColegio?.split('(')[1]?.replace(')', '').trim() || '';
                return (
                  <div
                    key={vac.id}
                    className="p-3.5 rounded-2xl bg-white/85 border border-amber-100/80 hover:border-amber-300 hover:bg-white transition-all cursor-pointer"
                    onClick={onViewAllVacancies}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs sm:text-sm mb-1.5">
                      <div className="flex items-center gap-2 min-w-0">
                        {vac.numRegistro && (
                          <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-700 border border-neutral-200 shrink-0">
                            {vac.numRegistro}
                          </span>
                        )}
                        <span className="font-bold text-neutral-900 truncate">
                          {vac.puestoVacante || 'Sin denominación'}
                        </span>
                        <span className="text-neutral-500 font-medium text-xs shrink-0">
                          ({schoolCity || vac.etapa || '—'})
                        </span>
                      </div>
                      <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-neutral-100 text-neutral-700 shrink-0">
                        {vac.estadoProceso || 'Abierta'}
                      </span>
                    </div>
                    <div className="w-full bg-neutral-100 rounded-full h-2 overflow-hidden flex">
                      <div
                        className={`h-full rounded-full transition-all duration-700 ${
                          isCovered ? 'bg-emerald-500 w-full' : 'bg-brand-600 w-1/2'
                        }`}
                      />
                    </div>
                    <div className="flex items-center justify-between mt-1.5 text-xs text-neutral-500">
                      <span>{vac.plazas || 1} {(vac.plazas || 1) > 1 ? 'plazas ofertadas' : 'plaza ofertada'}</span>
                      <span>Límite: {vac.fechaLimite || 'Abierta'}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Footer link */}
      <div className="mt-6 pt-4 border-t border-amber-100/80 flex items-center justify-between text-xs sm:text-sm">
        <span className="text-neutral-500 font-medium">
          {vacancies.length === 0
            ? 'Sin convocatorias registradas'
            : `${vacancies.length} convocatoria${vacancies.length === 1 ? '' : 's'} en seguimiento`}
        </span>
        <button
          onClick={onViewAllVacancies}
          className="font-bold text-brand-600 hover:text-brand-800 flex items-center gap-1.5 transition-colors group"
        >
          <span>Gestionar vacantes</span>
          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
        </button>
      </div>
    </div>
  );
};
