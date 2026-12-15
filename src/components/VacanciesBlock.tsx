import React from 'react';
import { ArrowRight, Briefcase, Plus } from 'lucide-react';
import type { Candidate, CandidateDetailed, CribaReturnContext, VacancyItem } from '../types';
import { vacancyPlace, vacancyTitle } from '../utils/vacancyDisplay';
import { isVacancyActive, vacancyPhase, VACANCY_PHASE_LABEL, type VacancyPhase } from '../utils/vacancyStatus';
import { Button, Section } from './ui';
import { formatCount, formatShortIsoEs, getMadridTodayIso } from './panel/panelDates';
import { buildDefaultCribaContext, NEW_MATCH_DAYS, useVacancyMatchSummaries } from './panel/useVacancyMatchCounts';

interface VacanciesBlockProps {
  onViewAllVacancies: () => void;
  onNewVacancy: () => void;
  /** Abre la criba de la vacante con sus filtros por defecto. */
  onOpenVacancyCriba: (cribaContext: CribaReturnContext) => void;
  vacancies?: VacancyItem[];
  candidates: Candidate[];
  candidateDetailedMap: Record<string, CandidateDetailed>;
}

const PHASES: VacancyPhase[] = ['abierta', 'seleccion', 'cubierta', 'descartada'];
const MAX_ROWS = 6;
const NO_DEADLINE = '9999-12-31';

function deadlineLabel(fechaLimite: string | undefined, todayIso: string): { text: string; urgent: boolean } {
  if (!fechaLimite) return { text: 'Sin fecha límite', urgent: false };
  const date = formatShortIsoEs(fechaLimite);
  if (fechaLimite < todayIso) return { text: `Plazo vencido el ${date}`, urgent: true };
  if (fechaLimite === todayIso) return { text: 'El plazo vence hoy', urgent: true };
  return { text: `Plazo hasta el ${date}`, urgent: false };
}

/**
 * Vacantes en el panel: cuántas hay en cada fase y las que siguen buscando a alguien,
 * primero las de plazo más próximo (las vencidas arriba, porque piden una decisión), con
 * los candidatos aptos de cada una. Cada fila abre la criba de su vacante.
 */
export const VacanciesBlock: React.FC<VacanciesBlockProps> = ({
  onViewAllVacancies,
  onNewVacancy,
  onOpenVacancyCriba,
  vacancies = [],
  candidates,
  candidateDetailedMap,
}) => {
  const todayIso = getMadridTodayIso();

  const { counts, active } = React.useMemo(() => {
    const byPhase: Record<VacancyPhase, number> = { abierta: 0, seleccion: 0, cubierta: 0, descartada: 0 };
    const stillOpen: VacancyItem[] = [];
    for (const vac of vacancies) {
      byPhase[vacancyPhase(vac)] += 1;
      if (isVacancyActive(vac)) stillOpen.push(vac);
    }
    stillOpen.sort((a, b) => (a.fechaLimite || NO_DEADLINE).localeCompare(b.fechaLimite || NO_DEADLINE));
    return { counts: byPhase, active: stillOpen };
  }, [vacancies]);

  const matchCounts = useVacancyMatchSummaries(active, candidates, candidateDetailedMap);
  const visible = active.slice(0, MAX_ROWS);
  const overdue = active.filter((v) => v.fechaLimite && v.fechaLimite < todayIso).length;

  return (
    <Section
      title="Vacantes"
      description={
        overdue > 0
          ? `${overdue} ${overdue === 1 ? 'tiene' : 'tienen'} el plazo vencido y siguen abiertas.`
          : 'Las que siguen buscando a alguien, por plazo.'
      }
      footer={
        vacancies.length > 0 ? (
          <>
            <span className="text-neutral-500">
              {active.length > MAX_ROWS
                ? `Se muestran ${MAX_ROWS} de ${active.length} activas`
                : `${active.length} ${active.length === 1 ? 'activa' : 'activas'} de ${vacancies.length}`}
            </span>
            <button
              type="button"
              onClick={onViewAllVacancies}
              className="group inline-flex items-center gap-1 font-medium text-brand-700 hover:text-brand-800"
            >
              Ver todas
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </button>
          </>
        ) : undefined
      }
    >
      {vacancies.length === 0 ? (
        <div className="py-6 text-center">
          <Briefcase className="mx-auto size-8 text-neutral-300" aria-hidden="true" />
          <p className="mt-2 text-sm font-medium text-neutral-800">Todavía no hay vacantes</p>
          <p className="mx-auto mt-1 max-w-xs text-sm text-neutral-500">
            Crea la primera cuando un colegio necesite cubrir un puesto.
          </p>
          <Button className="mt-4" size="sm" icon={<Plus aria-hidden="true" />} onClick={onNewVacancy}>
            Crear vacante
          </Button>
        </div>
      ) : (
        <div className="@container">
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-neutral-200 bg-neutral-200 @md:grid-cols-4">
            {PHASES.map((phase) => (
              <div key={phase} className="bg-white px-3 py-2.5">
                <dt className="text-xs text-neutral-500">{VACANCY_PHASE_LABEL[phase]}</dt>
                <dd className="mt-0.5 text-xl font-semibold tabular-nums text-neutral-900">{counts[phase]}</dd>
              </div>
            ))}
          </dl>

          {visible.length === 0 ? (
            <p className="pt-6 pb-2 text-center text-sm text-neutral-500">Ninguna vacante está abierta ahora mismo.</p>
          ) : (
            <ul className="-mx-2 mt-4 divide-y divide-neutral-100">
              {visible.map((vac) => {
                const place = vacancyPlace(vac);
                const plazas = vac.plazas || 1;
                const deadline = deadlineLabel(vac.fechaLimite, todayIso);
                const title = vacancyTitle(vac);
                const status = vac.estadoProceso && vac.estadoProceso !== 'Abierta' ? vac.estadoProceso.toLowerCase() : '';
                const summary = matchCounts?.get(vac.id);
                const aptos = summary?.aptos;
                const nuevos = summary?.nuevos ?? 0;
                return (
                  <li key={vac.id}>
                    <button
                      type="button"
                      onClick={() => onOpenVacancyCriba(buildDefaultCribaContext(vac))}
                      title={`Abrir la criba de ${vac.numRegistro || title}`}
                      className="flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left transition-colors hover:bg-neutral-50"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-neutral-900">{title}</span>
                        <span className="block truncate text-xs text-neutral-500">
                          {[place, `${plazas} ${plazas === 1 ? 'plaza' : 'plazas'}`, status].filter(Boolean).join(', ')}
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        {aptos === undefined ? (
                          <span className="ml-auto block h-5 w-16 animate-pulse rounded bg-neutral-100" aria-hidden="true" />
                        ) : (
                          <span
                            className={`block text-sm tabular-nums ${aptos > 0 ? 'font-medium text-neutral-900' : 'text-neutral-500'}`}
                          >
                            {aptos > 0 ? `${formatCount(aptos)} ${aptos === 1 ? 'apto' : 'aptos'}` : 'Sin aptos'}
                          </span>
                        )}
                        {nuevos > 0 ? (
                          <span
                            className="block text-xs font-medium text-brand-700 tabular-nums"
                            title={`Aptos registrados en los últimos ${NEW_MATCH_DAYS} días`}
                          >
                            {nuevos === 1 ? '1 nuevo en 7 días' : `${formatCount(nuevos)} nuevos en 7 días`}
                          </span>
                        ) : null}
                        <span
                          className={`block text-xs tabular-nums ${deadline.urgent ? 'font-medium text-amber-700' : 'text-neutral-500'}`}
                        >
                          {deadline.text}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </Section>
  );
};
