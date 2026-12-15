import { isExcludedFromCriba } from '../../utils/cribaExclusion';
import React from 'react';
import type { Candidate, CandidateDetailed, CribaReturnContext, VacancyItem } from '../../types';
import {
  evaluateCandidateForVacancy,
  getDefaultCribaOptionsForVacancy,
  isNonTeachingVacancy,
  matchesCribaOptions,
} from '../../utils/vacancyMatching';
import { getSchoolsSettings } from '../../utils/fundacionStorage';
import { dedupeCandidatesById, getCandidateRegistrationMs } from '../../utils/candidateDateSort';

/** Días que cuenta una candidatura como «nueva» en el Panel. */
export const NEW_MATCH_DAYS = 7;

export interface VacancyMatchSummary {
  /** Pasan la criba por defecto. */
  aptos: number;
  /** De esos, registrados en los últimos NEW_MATCH_DAYS días. */
  nuevos: number;
}

/** Espera tras el último cambio de la lista antes de calcular. */
const SETTLE_DELAY_MS = 1500;
/** Tiempo máximo de cálculo seguido antes de devolver el control al navegador. */
const SLICE_BUDGET_MS = 12;

/** Contexto para abrir la criba de una vacante con sus filtros por defecto. */
export function buildDefaultCribaContext(vacancy: VacancyItem): CribaReturnContext {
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

type CachedCount = {
  candidates: Candidate[];
  detailed: Record<string, CandidateDetailed>;
  count: number;
  nuevos: number;
  /** Día en que se contó (los «nuevos» dependen de la fecha). */
  day: string;
};

function todayKey(): string {
  return new Date().toDateString();
}

/**
 * Recuentos ya calculados, por vacante. Valen mientras no cambien ni la vacante ni la lista
 * de candidatos ni sus fichas (se comparan por referencia: cualquier cambio de datos crea
 * objetos nuevos). Así, al ir del Panel a Vacantes los números aparecen al instante.
 */
const countCache = new WeakMap<VacancyItem, CachedCount>();

function readCachedCount(
  vacancy: VacancyItem,
  candidates: Candidate[],
  detailed: Record<string, CandidateDetailed>
): VacancyMatchSummary | undefined {
  const hit = countCache.get(vacancy);
  return hit && hit.candidates === candidates && hit.detailed === detailed && hit.day === todayKey()
    ? { aptos: hit.count, nuevos: hit.nuevos }
    : undefined;
}

function readAllCached(
  vacancies: VacancyItem[],
  candidates: Candidate[],
  detailed: Record<string, CandidateDetailed>
): Map<string, VacancyMatchSummary> | null {
  if (vacancies.length === 0 || candidates.length === 0) return new Map();
  const result = new Map<string, VacancyMatchSummary>();
  for (const vacancy of vacancies) {
    const count = readCachedCount(vacancy, candidates, detailed);
    if (count === undefined) return null;
    result.set(vacancy.id, count);
  }
  return result;
}

/**
 * Cuántos candidatos pasan la criba de cada vacante, contados exactamente como los muestra
 * la criba al abrirla (mismos candidatos y mismos filtros por defecto), para que el número
 * del panel y el de la lista coincidan. Devuelve null mientras calcula.
 *
 * El cálculo es secundario: espera a que los datos se queden quietos y se hace en los ratos
 * libres del navegador, en tramos cortos, para no competir con la carga ni con la persona.
 * Solo se calculan las vacantes que no estén ya en la caché.
 */
export function useVacancyMatchCounts(
  vacancies: VacancyItem[],
  candidates: Candidate[],
  candidateDetailedMap: Record<string, CandidateDetailed>
): Map<string, number> | null {
  const summaries = useVacancyMatchSummaries(vacancies, candidates, candidateDetailedMap);
  return React.useMemo(() => {
    if (!summaries) return null;
    const out = new Map<string, number>();
    summaries.forEach((value, key) => out.set(key, value.aptos));
    return out;
  }, [summaries]);
}

/** Como useVacancyMatchCounts, y además cuántos de los aptos son nuevos (últimos 7 días). */
export function useVacancyMatchSummaries(
  vacancies: VacancyItem[],
  candidates: Candidate[],
  candidateDetailedMap: Record<string, CandidateDetailed>
): Map<string, VacancyMatchSummary> | null {
  const [counts, setCounts] = React.useState<Map<string, VacancyMatchSummary> | null>(() =>
    readAllCached(vacancies, candidates, candidateDetailedMap)
  );

  React.useEffect(() => {
    const cachedAll = readAllCached(vacancies, candidates, candidateDetailedMap);
    if (cachedAll) {
      setCounts(cachedAll);
      return;
    }

    let cancelled = false;
    const schools = getSchoolsSettings();
    const pool = dedupeCandidatesById(candidates).filter(
      (cand) => !isExcludedFromCriba(cand, candidateDetailedMap[cand.id])
    );
    const pending = vacancies.filter(
      (v) => readCachedCount(v, candidates, candidateDetailedMap) === undefined
    );
    const cribaOptions = pending.map((v) => getDefaultCribaOptionsForVacancy(v));
    const totals = new Array<number>(pending.length).fill(0);
    const nuevos = new Array<number>(pending.length).fill(0);
    const newSince = Date.now() - NEW_MATCH_DAYS * 24 * 60 * 60 * 1000;
    const day = todayKey();
    let cursor = 0;
    let timerId: number | null = null;
    let idleId: number | null = null;

    const scheduleSlice = () => {
      if (typeof window.requestIdleCallback === 'function') {
        idleId = window.requestIdleCallback(processSlice, { timeout: 1000 });
      } else {
        timerId = window.setTimeout(processSlice, 16);
      }
    };

    const finish = () => {
      pending.forEach((v, vIdx) => {
        countCache.set(v, {
          candidates,
          detailed: candidateDetailedMap,
          count: totals[vIdx],
          nuevos: nuevos[vIdx],
          day,
        });
      });
      setCounts(readAllCached(vacancies, candidates, candidateDetailedMap) ?? new Map());
    };

    const processSlice = () => {
      if (cancelled) return;
      const sliceEnd = performance.now() + SLICE_BUDGET_MS;
      while (cursor < pool.length) {
        const cand = pool[cursor];
        const detailed = candidateDetailedMap[cand.id];
        const isNew = getCandidateRegistrationMs(cand, detailed) >= newSince;
        for (let vIdx = 0; vIdx < pending.length; vIdx++) {
          const ev = evaluateCandidateForVacancy(cand, detailed, pending[vIdx], schools);
          if (matchesCribaOptions(ev, cribaOptions[vIdx], schools)) {
            totals[vIdx] += 1;
            if (isNew) nuevos[vIdx] += 1;
          }
        }
        cursor += 1;
        if (performance.now() > sliceEnd) break;
      }
      if (cursor < pool.length) {
        scheduleSlice();
      } else if (!cancelled) {
        finish();
      }
    };

    // Mientras llegan datos (primera carga, sincronización) la lista cambia varias veces
    // seguidas: esperamos a que se quede quieta antes de empezar.
    timerId = window.setTimeout(scheduleSlice, SETTLE_DELAY_MS);
    return () => {
      cancelled = true;
      if (timerId !== null) window.clearTimeout(timerId);
      if (idleId !== null && typeof window.cancelIdleCallback === 'function') {
        window.cancelIdleCallback(idleId);
      }
    };
  }, [vacancies, candidates, candidateDetailedMap]);

  return counts;
}
