import React, { useMemo } from 'react';
import type { Candidate, CandidateDetailed } from '../../types';
import { Section } from '../ui';
import { addDaysIso, dayLabelEs, getMadridTodayIso, plural } from './panelDates';

interface TrialPeriodsBlockProps {
  candidates: Candidate[];
  candidateDetailedMap: Record<string, CandidateDetailed>;
  onOpenCandidateContratacion: (candidate: Candidate) => void;
}

const MAX_ROWS = 5;
/** Se avisa desde dos semanas antes del fin del periodo de prueba. */
const DAYS_AHEAD = 14;

/**
 * Periodos de prueba que terminan pronto (o ya han terminado) y aún no tienen valoración:
 * contratados con «En periodo de prueba» o sin seguimiento anotado. Cada fila abre su pestaña
 * Contratación para anotar cómo ha ido.
 */
export const TrialPeriodsBlock: React.FC<TrialPeriodsBlockProps> = ({
  candidates,
  candidateDetailedMap,
  onOpenCandidateContratacion,
}) => {
  const todayIso = getMadridTodayIso();
  const pending = useMemo(() => {
    const limit = addDaysIso(todayIso, DAYS_AHEAD);
    const rows: { candidate: Candidate; endIso: string; place: string }[] = [];
    for (const c of candidates) {
      const detailed = candidateDetailedMap[c.id] || c.detailedData;
      if (detailed?.estadoGeneral !== 'Contratado') continue;
      const con = detailed.contratacion;
      const endIso = con?.finPeriodoPrueba || '';
      if (!endIso || endIso > limit) continue;
      if (con?.seguimiento && con.seguimiento !== 'periodo_prueba') continue;
      rows.push({ candidate: c, endIso, place: [con?.puesto, con?.vacanteRef].filter(Boolean).join(' · ') });
    }
    return rows.sort((a, b) => a.endIso.localeCompare(b.endIso));
  }, [candidates, candidateDetailedMap, todayIso]);

  if (pending.length === 0) return null;
  const visible = pending.slice(0, MAX_ROWS);

  return (
    <Section
      title="Periodos de prueba por valorar"
      description="Contratados cuyo periodo de prueba acaba pronto o ya ha acabado, sin valoración anotada."
      footer={
        <span className="text-neutral-500">
          {pending.length > MAX_ROWS
            ? `Se muestran ${MAX_ROWS} de ${pending.length}`
            : plural(pending.length, 'persona', 'personas')}
        </span>
      }
    >
      <ul className="-mx-2 -my-1 divide-y divide-neutral-100">
        {visible.map(({ candidate, endIso, place }) => {
          const overdue = endIso < todayIso;
          return (
            <li key={candidate.id}>
              <button
                type="button"
                onClick={() => onOpenCandidateContratacion(candidate)}
                className="flex w-full items-center gap-4 rounded-lg px-2 py-2.5 text-left transition-colors hover:bg-neutral-50"
              >
                <span className="w-24 shrink-0">
                  <span className={`block text-sm font-medium ${overdue ? 'text-amber-700' : 'text-neutral-900'}`}>
                    {dayLabelEs(endIso, todayIso)}
                  </span>
                  <span className="block text-xs text-neutral-500">{overdue ? 'Ya terminó' : 'Termina'}</span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-neutral-900" title={candidate.name}>
                    {candidate.name}
                  </span>
                  {place ? <span className="block truncate text-xs text-neutral-500">{place}</span> : null}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </Section>
  );
};
