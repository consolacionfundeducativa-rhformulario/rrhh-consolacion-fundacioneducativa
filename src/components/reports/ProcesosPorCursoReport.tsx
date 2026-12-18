import React from 'react';
import { Download, ExternalLink } from 'lucide-react';
import type {
  ArchiveRecordCandidate,
  ArchiveRecordVacancy,
  Candidate,
  CandidateDetailed,
  CandidateStatus,
  VacancyItem,
} from '../../types';
import { Button } from '../ui';
import { Select } from '../ui/Field';
import { CANDIDATE_STATUS_OPTIONS } from '../candidates/candidateStatus';
import { SEGUIMIENTO_LABEL } from '../candidates/TabContratacion';
import { vacancyAcademicYear } from '../../utils/academicYear';
import { getSchoolsSettings } from '../../utils/fundacionStorage';
import { toPersonName } from '../../utils/interviewEmail';

interface ProcesosPorCursoReportProps {
  vacancies: VacancyItem[];
  archivedVacancies: ArchiveRecordVacancy[];
  /** Toda la base (no solo el curso activo): un contratado puede venir de otro curso. */
  candidates: Candidate[];
  archivedCandidates: ArchiveRecordCandidate[];
  candidateDetailedMap?: Record<string, CandidateDetailed>;
  academicYear?: string;
  onOpenCandidateProfile?: (candidateId: string) => void;
  onEnsureCandidateDetail?: (candidateId: string) => Promise<CandidateDetailed | null | undefined>;
}

interface ProcessRow {
  key: string;
  curso: string;
  codigoColegio: string;
  colegio: string;
  ref: string;
  puesto: string;
  estadoProceso: string;
  archivada: boolean;
  candidateIds: string[];
}

const ARCHIVADA = 'Archivada';

/**
 * Procesos de vacantes por curso escolar (abiertos y archivados), con cuántas candidaturas
 * quedaron en cada estado y acceso a la ficha de quien fue contratado para su seguimiento.
 */
export const ProcesosPorCursoReport: React.FC<ProcesosPorCursoReportProps> = ({
  vacancies,
  archivedVacancies,
  candidates,
  archivedCandidates,
  candidateDetailedMap,
  academicYear,
  onOpenCandidateProfile,
  onEnsureCandidateDetail,
}) => {
  const schools = React.useMemo(
    () => [...getSchoolsSettings()].sort((a, b) => (a.codigo || '').localeCompare(b.codigo || '', undefined, { numeric: true })),
    []
  );
  const schoolName = React.useCallback(
    (codigo: string, fallback: string) => schools.find((s) => s.codigo === codigo)?.nombre.trim() || fallback,
    [schools]
  );

  const rows = React.useMemo<ProcessRow[]>(() => {
    const list: ProcessRow[] = vacancies.map((v) => ({
      key: v.id,
      curso: vacancyAcademicYear(v),
      codigoColegio: v.codigoColegio,
      colegio: schoolName(v.codigoColegio, v.nombreColegio),
      ref: v.numRegistro,
      puesto: v.puestoVacante,
      estadoProceso: v.estadoProceso,
      archivada: false,
      candidateIds: Array.from(new Set(v.candidateIds || [])),
    }));
    const seen = new Set(list.map((r) => r.key));
    for (const a of archivedVacancies) {
      const v = a.originalVacancy;
      const id = v?.id || a.vacancyId || a.id;
      if (seen.has(id)) continue;
      seen.add(id);
      list.push({
        key: `arch-${a.id}`,
        curso: a.cursoEscolar || (v ? vacancyAcademicYear(v) : ''),
        codigoColegio: v?.codigoColegio || '',
        colegio: v ? schoolName(v.codigoColegio, v.nombreColegio) : a.colegio,
        ref: a.codigoConvocatoria || v?.numRegistro || '',
        puesto: a.puestoVacante || v?.puestoVacante || '',
        estadoProceso: ARCHIVADA,
        archivada: true,
        candidateIds: Array.from(new Set(v?.candidateIds || [])),
      });
    }
    return list.sort(
      (a, b) =>
        b.curso.localeCompare(a.curso) ||
        a.codigoColegio.localeCompare(b.codigoColegio, undefined, { numeric: true }) ||
        a.ref.localeCompare(b.ref, undefined, { numeric: true })
    );
  }, [vacancies, archivedVacancies, schoolName]);

  const cursos = React.useMemo(() => Array.from(new Set(rows.map((r) => r.curso).filter(Boolean))).sort().reverse(), [rows]);
  const estadosProceso = React.useMemo(() => Array.from(new Set(rows.map((r) => r.estadoProceso))).sort(), [rows]);

  const [curso, setCurso] = React.useState<string>(() => academicYear || 'all');
  const [colegio, setColegio] = React.useState('all');
  const [estadoProceso, setEstadoProceso] = React.useState('all');
  const [estadoCandidatura, setEstadoCandidatura] = React.useState<'all' | CandidateStatus>('all');

  const candidateById = React.useMemo(() => new Map(candidates.map((c) => [c.id, c])), [candidates]);
  const archivedById = React.useMemo(
    () => new Map(archivedCandidates.map((c) => [c.candidateId, c])),
    [archivedCandidates]
  );

  const filtered = rows.filter(
    (r) =>
      (curso === 'all' || r.curso === curso) &&
      (colegio === 'all' || r.codigoColegio === colegio) &&
      (estadoProceso === 'all' || r.estadoProceso === estadoProceso)
  );

  // Las fichas se cargan bajo demanda: se piden las de las candidaturas que se ven.
  const neededIds = React.useMemo(
    () => Array.from(new Set(filtered.flatMap((r) => r.candidateIds))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filtered.map((r) => r.key).join('|')]
  );
  React.useEffect(() => {
    if (!onEnsureCandidateDetail) return;
    for (const id of neededIds) {
      if (!candidateDetailedMap?.[id] && candidateById.has(id)) void onEnsureCandidateDetail(id);
    }
  }, [neededIds, candidateDetailedMap, candidateById, onEnsureCandidateDetail]);

  const detailOf = (id: string) => candidateDetailedMap?.[id] || candidateById.get(id)?.detailedData;
  const statusOf = (id: string): CandidateStatus | 'Archivado' => {
    const d = detailOf(id);
    if (d?.estadoGeneral) return d.estadoGeneral;
    if (!candidateById.has(id) && archivedById.has(id)) return 'Archivado';
    return 'En Proceso';
  };
  const nameOf = (id: string) =>
    toPersonName(candidateById.get(id)?.name || archivedById.get(id)?.candidateName || id);

  const statusColumns: Array<CandidateStatus | 'Archivado'> = [...CANDIDATE_STATUS_OPTIONS, 'Archivado'];

  const shown = filtered
    .map((r) => {
      const counts: Record<string, number> = {};
      for (const id of r.candidateIds) {
        const st = statusOf(id);
        counts[st] = (counts[st] || 0) + 1;
      }
      const hired = r.candidateIds.filter((id) => statusOf(id) === 'Contratado');
      return { ...r, counts, hired };
    })
    .filter((r) => estadoCandidatura === 'all' || (r.counts[estadoCandidatura] || 0) > 0);

  const totals: Record<string, number> = {};
  for (const r of shown) for (const [k, n] of Object.entries(r.counts)) totals[k] = (totals[k] || 0) + n;
  const totalCandidaturas = shown.reduce((acc, r) => acc + r.candidateIds.length, 0);

  const exportCsv = () => {
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const header = ['Curso', 'Colegio', 'Vacante', 'Puesto', 'Estado del proceso', 'Candidaturas', ...statusColumns, 'Contratados'];
    const lines = [header.map(esc).join(';')];
    for (const r of shown) {
      lines.push(
        [
          r.curso,
          r.colegio,
          r.ref,
          r.puesto,
          r.estadoProceso,
          r.candidateIds.length,
          ...statusColumns.map((s) => r.counts[s] || 0),
          r.hired.map(nameOf).join(', '),
        ]
          .map(esc)
          .join(';')
      );
    }
    const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `procesos_${curso === 'all' ? 'todos' : curso.replace('/', '-')}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="text-base font-semibold text-neutral-900">Procesos de vacantes por curso escolar</h2>
            <p className="mt-0.5 text-sm text-neutral-500">
              Vacantes abiertas y archivadas, cuántas candidaturas quedaron en cada estado y quién fue contratado.
            </p>
          </div>
          <Button size="sm" variant="secondary" icon={<Download aria-hidden="true" />} onClick={exportCsv} disabled={shown.length === 0}>
            Exportar a Excel (CSV)
          </Button>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Select label="Curso escolar" value={curso} onChange={(e) => setCurso(e.target.value)} active={curso !== 'all'}>
            <option value="all">Todos los cursos</option>
            {Array.from(new Set([...(academicYear ? [academicYear] : []), ...cursos])).map((c) => (
              <option key={c} value={c}>
                Curso {c}
              </option>
            ))}
          </Select>
          <Select label="Colegio" value={colegio} onChange={(e) => setColegio(e.target.value)} active={colegio !== 'all'}>
            <option value="all">Todos los colegios</option>
            {schools.map((s) => (
              <option key={s.codigo} value={s.codigo}>
                {s.nombre.trim()}
              </option>
            ))}
          </Select>
          <Select
            label="Estado del proceso"
            value={estadoProceso}
            onChange={(e) => setEstadoProceso(e.target.value)}
            active={estadoProceso !== 'all'}
          >
            <option value="all">Todos los estados del proceso</option>
            {estadosProceso.map((e) => (
              <option key={e} value={e}>
                {e}
              </option>
            ))}
          </Select>
          <Select
            label="Estado de la candidatura"
            value={estadoCandidatura}
            onChange={(e) => setEstadoCandidatura(e.target.value as 'all' | CandidateStatus)}
            active={estadoCandidatura !== 'all'}
          >
            <option value="all">Cualquier estado de candidatura</option>
            {CANDIDATE_STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                Con algún {s.toLowerCase()}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] text-left text-sm">
            <thead className="bg-neutral-50 text-xs font-medium text-neutral-600">
              <tr>
                <th className="px-3 py-3">Curso</th>
                <th className="px-3 py-3">Colegio</th>
                <th className="px-3 py-3">Vacante</th>
                <th className="px-3 py-3">Estado del proceso</th>
                <th className="px-3 py-3 text-right">Candidaturas</th>
                {statusColumns.map((s) => (
                  <th key={s} className="px-2 py-3 text-right whitespace-nowrap">
                    {s}
                  </th>
                ))}
                <th className="px-3 py-3">Contratado/a · seguimiento</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {shown.length === 0 ? (
                <tr>
                  <td colSpan={6 + statusColumns.length} className="px-3 py-10 text-center text-neutral-500">
                    No hay procesos con estos filtros.
                  </td>
                </tr>
              ) : (
                shown.map((r) => (
                  <tr key={r.key} className="align-top">
                    <td className="px-3 py-3 whitespace-nowrap tabular-nums">{r.curso || '—'}</td>
                    <td className="px-3 py-3">{r.colegio}</td>
                    <td className="px-3 py-3">
                      <span className="block font-medium text-neutral-900">{r.puesto}</span>
                      <span className="text-xs text-neutral-500 tabular-nums">{r.ref}</span>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">{r.estadoProceso}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{r.candidateIds.length}</td>
                    {statusColumns.map((s) => (
                      <td key={s} className="px-2 py-3 text-right tabular-nums text-neutral-700">
                        {r.counts[s] || <span className="text-neutral-300">0</span>}
                      </td>
                    ))}
                    <td className="px-3 py-3">
                      {r.hired.length === 0 ? (
                        <span className="text-neutral-400">—</span>
                      ) : (
                        <ul className="space-y-1">
                          {r.hired.map((id) => {
                            const c = detailOf(id)?.contratacion;
                            const extra = [
                              c?.fechaContratacion ? `desde ${c.fechaContratacion.split('-').reverse().join('/')}` : 'sin fecha de contratación',
                              c?.seguimiento ? SEGUIMIENTO_LABEL[c.seguimiento] : '',
                            ]
                              .filter(Boolean)
                              .join(' · ');
                            return (
                              <li key={id}>
                                <button
                                  type="button"
                                  className="inline-flex items-center gap-1 font-medium text-brand-700 underline-offset-2 hover:underline"
                                  onClick={() => onOpenCandidateProfile?.(id)}
                                  title="Abrir la ficha para anotar el seguimiento"
                                >
                                  {nameOf(id)}
                                  <ExternalLink className="size-3.5" aria-hidden="true" />
                                </button>
                                <span className="block text-xs text-neutral-500">{extra}</span>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {shown.length > 0 ? (
              <tfoot className="bg-neutral-50 text-sm font-medium text-neutral-900">
                <tr>
                  <td className="px-3 py-3" colSpan={4}>
                    {shown.length} {shown.length === 1 ? 'proceso' : 'procesos'}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">{totalCandidaturas}</td>
                  {statusColumns.map((s) => (
                    <td key={s} className="px-2 py-3 text-right tabular-nums">
                      {totals[s] || 0}
                    </td>
                  ))}
                  <td className="px-3 py-3" />
                </tr>
              </tfoot>
            ) : null}
          </table>
        </div>
      </div>
      <p className="text-xs text-neutral-500">
        Al pulsar el nombre de un contratado se abre su ficha; en la pestaña «Contratación» se anota la fecha de contratación y el seguimiento del periodo de prueba.
      </p>
    </div>
  );
};
