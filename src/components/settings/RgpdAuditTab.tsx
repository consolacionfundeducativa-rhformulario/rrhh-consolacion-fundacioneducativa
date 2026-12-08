import React, { useState } from 'react';
import {
  FolderArchive,
  Clock,
  ShieldAlert,
  Play,
  CheckCircle2,
  AlertCircle,
  Users,
  Database,
  Search,
} from 'lucide-react';
import { Candidate, CandidateDetailed, ArchiveRecordCandidate, MotivoArchivoCandidato, ThemeConfig } from '../../types';
import { MOTIVOS_CANDIDATOS_CONFIG } from '../../data/archiveMock';
import { getCandidateDetails } from '../../data/candidateDetailsMock';
import { getCandidateRegistrationMs } from '../../utils/candidateDateSort';
import { saveArchivedCandidate, deleteCandidates } from '../../services/supabaseData';
import { fetchCandidatesDetailedBatchFromSupabase } from '../../services/supabase';

interface RgpdAuditTabProps {
  candidates: Candidate[];
  candidateDetailedMap: Record<string, CandidateDetailed>;
  archivedCandidates: ArchiveRecordCandidate[];
  onCandidatesArchived: (newRecords: ArchiveRecordCandidate[], idsToRemove: string[]) => void;
  showToast: (msg: string) => void;
  theme: ThemeConfig;
  onEnsureAllCandidateDetails?: () => Promise<Record<string, CandidateDetailed>>;
  isLoadingAllDetails?: boolean;
}

const ONE_YEAR_MS = 365.25 * 24 * 60 * 60 * 1000;

export const RgpdAuditTab: React.FC<RgpdAuditTabProps> = ({
  candidates = [],
  candidateDetailedMap = {},
  archivedCandidates = [],
  onCandidatesArchived,
  showToast,
  onEnsureAllCandidateDetails,
  isLoadingAllDetails = false,
}) => {
  const [isExecuting, setIsExecuting] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const nowMs = Date.now();
  const thresholdMs = nowMs - ONE_YEAR_MS;
  const archivedIds = new Set(archivedCandidates.map((a) => a.candidateId));

  const auditedCandidates = candidates.map((cand) => {
    const detailed = candidateDetailedMap[cand.id] || getCandidateDetails(cand);
    const isArchived = archivedIds.has(cand.id);
    const isBolsa = Boolean(
      cand.cursoEscolar ||
      detailed.cursoEscolar ||
      cand.tags?.some((t) => /bolsa|reserva|proximo curso/i.test(t))
    );
    const regMs = getCandidateRegistrationMs(cand, detailed);
    const isExpired = !isArchived && !isBolsa && regMs !== -1 && regMs <= thresholdMs;

    let antiguedadDias = -1;
    if (regMs !== -1) {
      antiguedadDias = Math.floor((nowMs - regMs) / (1000 * 60 * 60 * 24));
    }

    return {
      candidate: cand,
      detailed,
      isArchived,
      isBolsa,
      regMs,
      antiguedadDias,
      isExpired,
    };
  });

  const expiredList = auditedCandidates.filter((item) => item.isExpired);
  const activeValidList = auditedCandidates.filter((item) => !item.isArchived && !item.isExpired);

  const filteredExpired = expiredList.filter((item) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      item.candidate.name.toLowerCase().includes(q) ||
      item.candidate.email?.toLowerCase().includes(q) ||
      item.candidate.specialty.toLowerCase().includes(q) ||
      item.candidate.appliedDate?.toLowerCase().includes(q)
    );
  });

  const handleRunBatchArchival = async () => {
    if (expiredList.length === 0 || isExecuting) return;
    setIsExecuting(true);
    try {
      const missingIds = expiredList
        .map((item) => item.candidate.id)
        .filter((id) => !candidateDetailedMap[id]);
      const hydratedBatch =
        missingIds.length > 0
          ? await fetchCandidatesDetailedBatchFromSupabase({ candidateIds: missingIds }).catch(
              () => ({} as Record<string, CandidateDetailed>)
            )
          : {};

      const academicYear = '2026/27';
      const naturalYear = new Date().getFullYear();
      const motivo: MotivoArchivoCandidato = 'expiracion_rgpd';
      const motivoCfg = MOTIVOS_CANDIDATOS_CONFIG[motivo];
      const nowDateStr = new Date().toLocaleDateString('es-ES', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
      const stamp = Date.now();

      const newArchiveRecords: ArchiveRecordCandidate[] = expiredList.map(({ candidate, detailed }, idx) => {
        const det =
          hydratedBatch[candidate.id] ||
          candidateDetailedMap[candidate.id] ||
          detailed ||
          getCandidateDetails(candidate);
        const colegioPreferente =
          det.postulaA?.colegiosInteres?.[0] || candidate.city || 'Colegio Consolación';
        const etapaStr =
          det.postulaA?.nivelesEducativos?.join(', ') || candidate.department || '';
        const cleanObs =
          'Archivado manual/asistido desde Ajustes · Auditoría RGPD (currículum con antigüedad superior a 1 año).';

        const archiveHistoryEntry = {
          id: `hist-audit-${stamp}-${idx}`,
          cursoEscolar: academicYear,
          fecha: nowDateStr,
          accion: 'archivado' as const,
          motivoLabel: motivoCfg?.label || 'Expiración RGPD (1 año)',
          observaciones: cleanObs,
        };
        const prevHistory = det.historialCursos || candidate.historialCursos || [];
        const nextHistory = [archiveHistoryEntry, ...prevHistory];

        const updatedCand: Candidate = {
          ...candidate,
          cursoEscolar: academicYear,
          historialCursos: nextHistory,
        };
        const updatedDet: CandidateDetailed = {
          ...det,
          cursoEscolar: academicYear,
          historialCursos: nextHistory,
        };

        return {
          id: `arch-audit-${candidate.id}-${stamp}-${idx}`,
          candidateId: candidate.id,
          candidateName: candidate.name,
          email: candidate.email || det.personal?.email || '',
          phone: candidate.phone || det.personal?.telefono || '',
          specialty: candidate.specialty,
          department: candidate.department,
          colegioPreferente,
          etapa: etapaStr,
          puntuacion: det.valoracion?.reportes?.baremoCalculado || candidate.rating,
          cursoEscolar: academicYear,
          anioNatural: naturalYear,
          fechaArchivo: nowDateStr,
          motivoArchivo: motivo,
          motivoLabel: motivoCfg?.label || 'Expiración RGPD (1 año)',
          observaciones: cleanObs,
          deseaContinuarProximoCurso: false,
          historialCursos: nextHistory,
          originalCandidate: updatedCand,
          originalDetailed: updatedDet,
        };
      });

      const idsToRemove = expiredList.map((item) => item.candidate.id);
      onCandidatesArchived(newArchiveRecords, idsToRemove);

      await Promise.all(newArchiveRecords.map((rec) => saveArchivedCandidate(rec)));
      await deleteCandidates(idsToRemove);

      showToast(`Auditoría RGPD: Se han archivado con éxito ${idsToRemove.length} currículums vencidos de la base de datos.`);
    } catch (err) {
      console.error('Error executing RGPD batch archival:', err);
      showToast('Error al archivar los registros en Supabase.');
    } finally {
      setIsExecuting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-white p-6 rounded-3xl border-2 border-neutral-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-800 flex items-center justify-center shrink-0">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-lg font-black text-neutral-950">
              Auditoría y RGPD (Curriculums con más de 1 año)
            </h3>
            <p className="text-xs sm:text-sm text-neutral-600 font-medium">
              Controla y archiva automáticamente los currículums de la base de datos que superan 1 año desde su fecha de envío (Art. 5.1.e RGPD).
            </p>
            {isLoadingAllDetails && (
              <p className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1 inline-block mt-1">
                Cargando expedientes completos para auditoría...
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            disabled={expiredList.length === 0 || isExecuting}
            onClick={() => void handleRunBatchArchival()}
            className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs sm:text-sm font-black transition-all shadow-md cursor-pointer active:scale-98"
          >
            <Play className="w-4 h-4 fill-white" />
            <span>{isExecuting ? 'Archivando...' : `Archivar ${expiredList.length} Vencidos Ahora`}</span>
          </button>
        </div>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border-2 border-neutral-200 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-xs font-black uppercase tracking-wider text-neutral-500 block">
              Total Fichas en BD
            </span>
            <span className="text-3xl font-black text-neutral-950 mt-1 block">
              {candidates.length}
            </span>
            <span className="text-xs text-neutral-500 font-semibold">Candidatos activos</span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-neutral-100 text-neutral-800 flex items-center justify-center">
            <Users className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border-2 border-rose-200 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-xs font-black uppercase tracking-wider text-rose-800 block">
              Vencidos (&gt; 1 año)
            </span>
            <span className="text-3xl font-black text-rose-950 mt-1 block">
              {expiredList.length}
            </span>
            <span className="text-xs text-rose-700 font-semibold">Pendientes de archivado RGPD</span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-rose-100 text-rose-800 flex items-center justify-center">
            <Clock className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border-2 border-emerald-200 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-xs font-black uppercase tracking-wider text-emerald-800 block">
              Vigentes (&lt; 1 año / Bolsa)
            </span>
            <span className="text-3xl font-black text-emerald-950 mt-1 block">
              {activeValidList.length}
            </span>
            <span className="text-xs text-emerald-700 font-semibold">En plazo legal o reserva</span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Detailed List of Expired Candidates */}
      <div className="bg-white rounded-3xl border-2 border-neutral-200 shadow-xs overflow-hidden space-y-4">
        <div className="p-5 sm:p-6 border-b border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-neutral-50/80">
          <div>
            <h4 className="text-base font-black text-neutral-900">
              Listado de Candidatos que Superan el Plazo Legal (1 Año)
            </h4>
            <p className="text-xs text-neutral-500 font-medium">
              Estos expedientes serán trasladados al Archivo Histórico automáticamente o al pulsar el botón superior.
            </p>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-3" />
            <input
              type="text"
              placeholder="Buscar en vencidos..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 pr-4 py-2 text-xs font-semibold rounded-xl border border-neutral-200 bg-white text-neutral-900 focus:outline-none focus:border-rose-600 w-60"
            />
          </div>
        </div>

        <div className="overflow-x-auto px-5 pb-6">
          <table className="w-full text-left text-xs sm:text-sm border-collapse">
            <thead>
              <tr className="text-xs font-black uppercase tracking-wider text-neutral-500 bg-neutral-100/80 border-b border-neutral-200">
                <th className="py-3.5 pl-4 pr-3">Candidato / Especialidad</th>
                <th className="py-3.5 px-3">Fecha de Envío (Original)</th>
                <th className="py-3.5 px-3">Antigüedad Exacta</th>
                <th className="py-3.5 px-3 text-center">Estado RGPD</th>
                <th className="py-3.5 pr-4 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 font-medium">
              {filteredExpired.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-neutral-500">
                    <FolderArchive className="w-10 h-10 text-neutral-300 mx-auto mb-2" />
                    <p className="font-bold text-neutral-800">No hay currículums vencidos en este momento</p>
                    <p className="text-xs text-neutral-500 mt-1">Todos los registros activos están en plazo legal (&lt; 1 año) o en Bolsa de Reserva.</p>
                  </td>
                </tr>
              ) : (
                filteredExpired.map((item) => {
                  const cand = item.candidate;
                  return (
                    <tr key={cand.id} className="hover:bg-rose-50/30 transition-colors">
                      <td className="py-3.5 pl-4 pr-3">
                        <p className="font-black text-neutral-950">{cand.name}</p>
                        <p className="text-xs text-neutral-500 font-semibold">{cand.specialty || cand.department || 'Sin especialidad'}</p>
                      </td>
                      <td className="py-3.5 px-3 font-mono text-xs text-neutral-700">
                        {cand.appliedDate || 'No consta'}
                      </td>
                      <td className="py-3.5 px-3 font-mono text-xs font-black text-rose-700">
                        {item.antiguedadDias !== -1 ? `${item.antiguedadDias} días (> 365 días)` : 'Sin fecha válida'}
                      </td>
                      <td className="py-3.5 px-3 text-center">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-100 text-rose-900 text-[11px] font-black border border-rose-300">
                          <AlertCircle className="w-3 h-3" />
                          <span>Vencido RGPD</span>
                        </span>
                      </td>
                      <td className="py-3.5 pr-4 text-right">
                        <span className="text-xs font-bold text-neutral-500 italic">Listo para archivar</span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
