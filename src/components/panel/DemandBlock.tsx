import React, { useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { Candidate, CandidateDetailed, VacancyEtapa } from '../../types';
import { resolveEtapasForCandidate } from '../../data/reportsMock';
import { Section, SegmentedControl } from '../ui';
import { formatCount, plural } from './panelDates';

interface DemandBlockProps {
  candidates: Candidate[];
  candidateDetailedMap: Record<string, CandidateDetailed>;
  onOpenReports: () => void;
}

const ETAPA_ORDER: Array<{ id: VacancyEtapa; label: string }> = [
  { id: 'AULA_03', label: 'Aula Infantil 0-3' },
  { id: 'INF', label: 'Infantil' },
  { id: 'PRIM', label: 'Primaria' },
  { id: 'SEC', label: 'Secundaria' },
  { id: 'BACH', label: 'Bachillerato' },
  { id: 'CFGM', label: 'Grado Medio' },
  { id: 'FP', label: 'Formación Profesional' },
  { id: 'PAS', label: 'Personal no docente (PAS)' },
];

const TOP_SCHOOLS = 8;

type View = 'etapa' | 'centro';

/** A qué etapas y centros optan los candidatos (un candidato puede optar a varios). */
export const DemandBlock: React.FC<DemandBlockProps> = ({ candidates, candidateDetailedMap, onOpenReports }) => {
  const [view, setView] = useState<View>('etapa');

  const data = useMemo(() => {
    const etapaCounts = new Map<VacancyEtapa, number>();
    const schoolCounts = new Map<string, number>();
    let docente = 0;
    let pas = 0;
    let both = 0;
    for (const c of candidates) {
      const det = candidateDetailedMap[c.id] || c.detailedData;
      const etapas = resolveEtapasForCandidate(c, det);
      const hasDocente = etapas.some((e) => e !== 'PAS');
      const hasPas = etapas.includes('PAS');
      if (hasDocente && hasPas) both += 1;
      else if (hasDocente) docente += 1;
      else if (hasPas) pas += 1;
      for (const et of etapas) etapaCounts.set(et, (etapaCounts.get(et) || 0) + 1);
      for (const raw of det?.postulaA?.colegiosInteres || []) {
        const clean = (raw || '').trim();
        if (!clean || /sin sede seleccionada/i.test(clean)) continue;
        schoolCounts.set(clean, (schoolCounts.get(clean) || 0) + 1);
      }
    }
    const etapas = ETAPA_ORDER.map((e) => ({ key: e.id, label: e.label, count: etapaCounts.get(e.id) || 0 })).filter(
      (e) => e.count > 0
    );
    const schools = [...schoolCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, TOP_SCHOOLS)
      .map(([label, count]) => ({ key: label, label, count }));
    return { etapas, schools, docente, pas, both, schoolsTotal: schoolCounts.size };
  }, [candidates, candidateDetailedMap]);

  const rows = view === 'etapa' ? data.etapas : data.schools;
  const max = rows.reduce((m, r) => Math.max(m, r.count), 0);
  const total = candidates.length;

  const split: string[] = [];
  if (data.docente > 0) split.push(plural(data.docente, 'solo docente', 'solo docentes'));
  if (data.pas > 0) split.push(`${formatCount(data.pas)} solo PAS`);
  if (data.both > 0) split.push(`${formatCount(data.both)} ambos`);

  return (
    <Section
      title={view === 'etapa' ? 'Candidatos por etapa' : 'Centros más solicitados'}
      description={
        view === 'etapa'
          ? 'Un candidato puede optar a varias etapas.'
          : `Los ${Math.min(TOP_SCHOOLS, data.schoolsTotal)} con más candidatos interesados.`
      }
      actions={
        <SegmentedControl<View>
          ariaLabel="Ver demanda por"
          value={view}
          onChange={setView}
          options={[
            { value: 'etapa', label: 'Etapa' },
            { value: 'centro', label: 'Centro' },
          ]}
        />
      }
      footer={
        <>
          <span className="text-neutral-500">{split.length ? split.join(', ') : 'Sin candidatos todavía'}</span>
          <button
            type="button"
            onClick={onOpenReports}
            className="group inline-flex items-center gap-1 font-medium text-brand-700 hover:text-brand-800"
          >
            Ver informes
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </button>
        </>
      }
    >
      {rows.length === 0 ? (
        <p className="py-6 text-center text-sm text-neutral-500">
          {total === 0 ? 'Aún no hay candidatos en este curso.' : 'Cargando las fichas de los candidatos…'}
        </p>
      ) : (
        <ul className="space-y-3">
          {rows.map((row) => (
            <li key={row.key}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0 truncate text-neutral-800" title={row.label}>
                  {row.label}
                </span>
                <span className="shrink-0 tabular-nums text-neutral-900">
                  {formatCount(row.count)}
                  <span className="ml-1.5 inline-block w-10 text-right text-xs text-neutral-500">
                    {total > 0 ? `${Math.round((row.count / total) * 100)} %` : ''}
                  </span>
                </span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-neutral-100">
                <div
                  className="h-full rounded-full bg-brand-500 transition-[width] duration-300"
                  style={{ width: `${max > 0 ? (row.count / max) * 100 : 0}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
};
