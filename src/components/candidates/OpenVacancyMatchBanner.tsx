import React from 'react';
import { Sparkles, Briefcase, ChevronRight } from 'lucide-react';
import { Candidate, CandidateDetailed, VacancyItem, ThemeConfig } from '../../types';
import { evaluateCandidateForVacancy } from '../../utils/vacancyMatching';
import { getSchoolsSettings } from '../../utils/fundacionStorage';

/** Espera tras el último cambio de la lista antes de calcular. */
const SETTLE_DELAY_MS = 1500;
/** Tiempo máximo de cálculo seguido antes de devolver el control al navegador. */
const SLICE_BUDGET_MS = 12;

interface OpenVacancyMatchBannerProps {
  vacancies: VacancyItem[];
  candidates: Candidate[];
  candidateDetailedMap: Record<string, CandidateDetailed>;
  onOpenVacancyCandidates: (vacancy: VacancyItem) => void;
  theme: ThemeConfig;
}

export const OpenVacancyMatchBanner: React.FC<OpenVacancyMatchBannerProps> = ({
  vacancies = [],
  candidates = [],
  candidateDetailedMap = {},
  onOpenVacancyCandidates,
}) => {
  const openVacancies = React.useMemo(
    () =>
      vacancies.filter(
        (v) => !['Cerrada', 'Descartada', 'Incorporación'].includes(v.estadoProceso)
      ),
    [vacancies]
  );

  const [matches, setMatches] = React.useState<
    Array<{ vacancy: VacancyItem; topCandidateName: string; matchCount: number }>
  >([]);

  React.useEffect(() => {
    if (openVacancies.length === 0 || candidates.length === 0) {
      setMatches([]);
      return;
    }

    let cancelled = false;
    const schools = getSchoolsSettings();
    const counts = new Array<number>(openVacancies.length).fill(0);
    const topNames = new Array<string>(openVacancies.length).fill('');
    let cursor = 0;
    let timerId: number | null = null;
    let idleId: number | null = null;

    // El cálculo es secundario: se hace en los ratos libres del navegador, en tramos cortos,
    // para no competir con la carga de datos ni con lo que esté haciendo la persona.
    const scheduleSlice = () => {
      if (typeof window.requestIdleCallback === 'function') {
        idleId = window.requestIdleCallback(processSlice, { timeout: 1000 });
      } else {
        timerId = window.setTimeout(processSlice, 16);
      }
    };

    const processSlice = () => {
      if (cancelled) return;
      const sliceEnd = performance.now() + SLICE_BUDGET_MS;
      while (cursor < candidates.length) {
        const cand = candidates[cursor];
        const detailed = candidateDetailedMap[cand.id];
        for (let vIdx = 0; vIdx < openVacancies.length; vIdx++) {
          const ev = evaluateCandidateForVacancy(cand, detailed, openVacancies[vIdx], schools);
          if (ev.afinidad >= 70 || ev.passesAllCriba) {
            counts[vIdx] += 1;
            if (!topNames[vIdx]) topNames[vIdx] = cand.name;
          }
        }
        cursor += 1;
        if (performance.now() > sliceEnd) break;
      }
      if (cursor < candidates.length) {
        scheduleSlice();
      } else if (!cancelled) {
        const nextMatches: Array<{
          vacancy: VacancyItem;
          topCandidateName: string;
          matchCount: number;
        }> = [];
        for (let vIdx = 0; vIdx < openVacancies.length; vIdx++) {
          if (counts[vIdx] > 0) {
            nextMatches.push({
              vacancy: openVacancies[vIdx],
              topCandidateName: topNames[vIdx],
              matchCount: counts[vIdx],
            });
          }
        }
        setMatches(nextMatches);
      }
    };

    // Mientras llegan datos (primera carga, sincronización) la lista cambia varias veces seguidas:
    // esperamos a que se quede quieta antes de empezar.
    timerId = window.setTimeout(scheduleSlice, SETTLE_DELAY_MS);
    return () => {
      cancelled = true;
      if (timerId !== null) window.clearTimeout(timerId);
      if (idleId !== null && typeof window.cancelIdleCallback === 'function') {
        window.cancelIdleCallback(idleId);
      }
    };
  }, [openVacancies, candidates, candidateDetailedMap]);

  if (openVacancies.length === 0 || candidates.length === 0 || matches.length === 0) return null;
  const featured = matches.slice(0, 2);

  return (
    <div className="mb-6 p-4 sm:p-5 rounded-3xl bg-gradient-to-r from-purple-900 via-indigo-900 to-slate-900 text-white shadow-xl border border-purple-500/30 flex flex-col lg:flex-row lg:items-center justify-between gap-4 animate-in fade-in duration-300">
      <div className="flex items-start gap-3.5">
        <div className="w-10 h-10 rounded-2xl bg-amber-400 text-neutral-950 flex items-center justify-center shrink-0 font-black shadow-md mt-0.5">
          <Sparkles className="w-5 h-5 fill-neutral-950" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/30">
              Candidatos Coincidentes (Opción 1 Activa)
            </span>
          </div>
          <h4 className="text-base sm:text-lg font-black mt-1 text-white">
            Hay nuevos currículums que cumplen con tus vacantes abiertas
          </h4>
          <p className="text-xs sm:text-sm text-purple-200 mt-0.5">
            El sistema ha detectado perfiles idénticos o afines listos para incorporarse a las ternas de selección.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2.5 flex-wrap shrink-0">
        {featured.map((item) => (
          <button
            key={item.vacancy.id}
            type="button"
            onClick={() => onOpenVacancyCandidates(item.vacancy)}
            className="flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs sm:text-sm font-bold transition-all cursor-pointer backdrop-blur-md"
          >
            <Briefcase className="w-4 h-4 text-amber-300" />
            <div className="text-left">
              <p className="font-black text-white truncate max-w-[180px]">{item.vacancy.puestoVacante}</p>
              <p className="text-[11px] text-amber-200 font-semibold">
                {item.matchCount} {item.matchCount === 1 ? 'candidato apto' : 'candidatos aptos'}
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-white/70 ml-1" />
          </button>
        ))}
      </div>
    </div>
  );
};
