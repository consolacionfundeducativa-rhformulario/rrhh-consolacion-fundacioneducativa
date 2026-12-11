import React from 'react';
import { Sparkles, Briefcase, ChevronRight } from 'lucide-react';
import { Candidate, CandidateDetailed, CribaReturnContext, VacancyItem, ThemeConfig } from '../../types';
import {
  evaluateCandidateForVacancy,
  getDefaultCribaOptionsForVacancy,
  isNonTeachingVacancy,
  matchesCribaOptions,
} from '../../utils/vacancyMatching';
import { getSchoolsSettings } from '../../utils/fundacionStorage';
import { dedupeCandidatesById } from '../../utils/candidateDateSort';

/** Espera tras el último cambio de la lista antes de calcular. */
const SETTLE_DELAY_MS = 1500;
/** Tiempo máximo de cálculo seguido antes de devolver el control al navegador. */
const SLICE_BUDGET_MS = 12;
/** Vacantes que se destacan en el aviso; el resto se ven en Vacantes. */
const FEATURED_COUNT = 2;

interface VacancyMatchSummary {
  vacancy: VacancyItem;
  matchCount: number;
}

interface OpenVacancyMatchBannerProps {
  vacancies: VacancyItem[];
  candidates: Candidate[];
  candidateDetailedMap: Record<string, CandidateDetailed>;
  /** Abre la criba de la vacante tal como la verá la persona (filtros por defecto). */
  onOpenVacancyCriba: (cribaContext: CribaReturnContext) => void;
  /** Abre la lista de vacantes. */
  onOpenVacancies: () => void;
  theme: ThemeConfig;
}

/** Contexto para abrir la criba de una vacante con sus filtros por defecto. */
function buildDefaultCribaContext(vacancy: VacancyItem): CribaReturnContext {
  return {
    vacancyId: vacancy.id,
    vacancyCode: vacancy.numRegistro,
    vacancyTitle: vacancy.puestoVacante,
    returnNav: isNonTeachingVacancy(vacancy) ? 'vacantes-no-docentes' : 'vacantes',
    source: 'match-modal',
    searchQuery: '',
    minAfinidad: 0,
    cribaOptions: getDefaultCribaOptionsForVacancy(vacancy),
  };
}

/**
 * Aviso del panel: cuántos candidatos pasan la criba de cada vacante abierta.
 * Cuenta exactamente lo que muestra la criba de la vacante al abrirla (mismos candidatos y
 * mismos filtros por defecto), para que el número del aviso y el de la lista coincidan.
 */
export const OpenVacancyMatchBanner: React.FC<OpenVacancyMatchBannerProps> = ({
  vacancies = [],
  candidates = [],
  candidateDetailedMap = {},
  onOpenVacancyCriba,
  onOpenVacancies,
}) => {
  const openVacancies = React.useMemo(
    () =>
      vacancies.filter(
        (v) => !['Cerrada', 'Descartada', 'Incorporación'].includes(v.estadoProceso)
      ),
    [vacancies]
  );

  const [matches, setMatches] = React.useState<VacancyMatchSummary[]>([]);

  React.useEffect(() => {
    if (openVacancies.length === 0 || candidates.length === 0) {
      setMatches([]);
      return;
    }

    let cancelled = false;
    const schools = getSchoolsSettings();
    const pool = dedupeCandidatesById(candidates);
    const cribaOptions = openVacancies.map((v) => getDefaultCribaOptionsForVacancy(v));
    const counts = new Array<number>(openVacancies.length).fill(0);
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
      while (cursor < pool.length) {
        const cand = pool[cursor];
        const detailed = candidateDetailedMap[cand.id];
        for (let vIdx = 0; vIdx < openVacancies.length; vIdx++) {
          const ev = evaluateCandidateForVacancy(cand, detailed, openVacancies[vIdx], schools);
          if (matchesCribaOptions(ev, cribaOptions[vIdx], schools)) counts[vIdx] += 1;
        }
        cursor += 1;
        if (performance.now() > sliceEnd) break;
      }
      if (cursor < pool.length) {
        scheduleSlice();
      } else if (!cancelled) {
        const nextMatches: VacancyMatchSummary[] = [];
        for (let vIdx = 0; vIdx < openVacancies.length; vIdx++) {
          if (counts[vIdx] > 0) {
            nextMatches.push({ vacancy: openVacancies[vIdx], matchCount: counts[vIdx] });
          }
        }
        nextMatches.sort((a, b) => b.matchCount - a.matchCount);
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
  const featured = matches.slice(0, FEATURED_COUNT);
  const remaining = matches.length - featured.length;

  return (
    <div className="mb-6 p-4 sm:p-5 rounded-3xl bg-gradient-to-r from-purple-900 via-indigo-900 to-slate-900 text-white shadow-xl border border-purple-500/30 flex flex-col lg:flex-row lg:items-center justify-between gap-4 animate-in fade-in duration-300">
      <div className="flex items-start gap-3.5">
        <div className="w-10 h-10 rounded-2xl bg-amber-400 text-neutral-950 flex items-center justify-center shrink-0 font-black shadow-md mt-0.5">
          <Sparkles className="w-5 h-5 fill-neutral-950" />
        </div>
        <div>
          <h4 className="text-base sm:text-lg font-black text-white">
            {matches.length === 1
              ? 'Una vacante abierta tiene candidatos aptos'
              : `${matches.length} vacantes abiertas tienen candidatos aptos`}
          </h4>
          <p className="text-xs sm:text-sm text-purple-200 mt-0.5">
            Aptos según la criba de cada vacante: colegio, zona, etapa, titulación, máster e idiomas.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2.5 flex-wrap shrink-0">
        {featured.map((item) => (
          <button
            key={item.vacancy.id}
            type="button"
            onClick={() => onOpenVacancyCriba(buildDefaultCribaContext(item.vacancy))}
            title={`Abrir la criba de ${item.vacancy.numRegistro || item.vacancy.puestoVacante}`}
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
        {remaining > 0 && (
          <button
            type="button"
            onClick={onOpenVacancies}
            className="px-3.5 py-2.5 rounded-2xl text-xs sm:text-sm font-bold text-purple-100 hover:text-white hover:bg-white/10 transition-all cursor-pointer"
          >
            {remaining === 1 ? 'y 1 vacante más' : `y ${remaining} vacantes más`}
          </button>
        )}
      </div>
    </div>
  );
};
