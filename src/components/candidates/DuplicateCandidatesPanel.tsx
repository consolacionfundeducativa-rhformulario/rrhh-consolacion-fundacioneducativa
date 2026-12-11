/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  GitMerge,
  Search,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  ExternalLink,
  Award,
  FileCheck,
  Briefcase,
  Trash2,
  Users,
  X,
  Archive,
  Sparkles,
} from 'lucide-react';
import {
  ArchiveRecordCandidate,
  Candidate,
  CandidateDetailed,
  ThemeConfig,
  VacancyItem,
} from '../../types';
import {
  detectDuplicateClusters,
  DuplicateCluster,
  mergeCandidateRecords,
} from '../../utils/candidateDuplicates';

export interface MergeClusterPayload {
  masterCandidate: Candidate;
  masterDetailed: CandidateDetailed;
  redundantIds: string[];
  updatedVacancies: VacancyItem[];
}

interface DuplicateCandidatesPanelProps {
  theme: ThemeConfig;
  candidates: Candidate[];
  detailedMap: Record<string, CandidateDetailed>;
  vacancies?: VacancyItem[];
  archivedCandidates?: ArchiveRecordCandidate[];
  onMergeCluster: (payload: MergeClusterPayload) => Promise<void>;
  onMergeBatch?: (payloads: MergeClusterPayload[]) => Promise<void>;
  onOpenCandidateProfile?: (candidateId: string) => void;
  onRefreshScan?: () => Promise<void>;
  showToast?: (msg: string) => void;
  onClose?: () => void;
}

export const DuplicateCandidatesPanel: React.FC<DuplicateCandidatesPanelProps> = ({
  candidates,
  detailedMap,
  vacancies = [],
  archivedCandidates = [],
  onMergeCluster,
  onMergeBatch,
  onOpenCandidateProfile,
  onRefreshScan,
  showToast,
  onClose,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [reasonFilter, setReasonFilter] = useState<'all' | 'alta' | 'media'>('all');
  const [includeHeuristic, setIncludeHeuristic] = useState(true);
  const [selectedMasterByCluster, setSelectedMasterByCluster] = useState<Record<string, string>>({});
  const [mergingClusterId, setMergingClusterId] = useState<string | null>(null);
  const [isBatchMerging, setIsBatchMerging] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{ done: number; total: number } | null>(null);
  const [confirmBatchExact, setConfirmBatchExact] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showArchiveMatches, setShowArchiveMatches] = useState(false);

  const detection = useMemo(
    () =>
      detectDuplicateClusters(candidates, detailedMap, vacancies, archivedCandidates, {
        includeNamePhoneHeuristic: includeHeuristic,
      }),
    [candidates, detailedMap, vacancies, archivedCandidates, includeHeuristic]
  );

  const filteredClusters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return detection.clusters.filter((cluster) => {
      if (reasonFilter !== 'all' && cluster.confidence !== reasonFilter) return false;
      if (!q) return true;
      return (
        cluster.matchedKeys.some((k) => k.toLowerCase().includes(q)) ||
        cluster.members.some(
          (m) =>
            m.candidate.name.toLowerCase().includes(q) ||
            m.dni.toLowerCase().includes(q) ||
            m.email.toLowerCase().includes(q) ||
            m.phone.toLowerCase().includes(q)
        )
      );
    });
  }, [detection.clusters, reasonFilter, searchQuery]);

  const exactClusters = useMemo(
    () => detection.clusters.filter((c) => c.confidence === 'alta'),
    [detection.clusters]
  );

  const buildMergePayload = (cluster: DuplicateCluster): MergeClusterPayload => {
    const chosenMasterId = selectedMasterByCluster[cluster.id] || cluster.recommendedMasterId;
    const masterMember =
      cluster.members.find((m) => m.candidate.id === chosenMasterId) || cluster.members[0];
    const others = cluster.members.filter((m) => m.candidate.id !== masterMember.candidate.id);

    let accCand = masterMember.candidate;
    let accDet = masterMember.detailed;
    for (const other of others) {
      const merged = mergeCandidateRecords(accCand, accDet, other.candidate, other.detailed, {
        preferIncomingContact: false,
      });
      accCand = merged.mergedCandidate;
      accDet = merged.mergedDetailed;
    }

    const redundantIds = others.map((m) => m.candidate.id);
    const redundantSet = new Set(redundantIds);

    const updatedVacancies: VacancyItem[] = [];
    vacancies.forEach((vac) => {
      const ids = vac.candidateIds || [];
      if (ids.some((id) => redundantSet.has(id))) {
        const nextIds = Array.from(
          new Set(ids.map((id) => (redundantSet.has(id) ? accCand.id : id)))
        );
        updatedVacancies.push({
          ...vac,
          candidateIds: nextIds,
          totalCandidatos: Math.max(vac.totalCandidatos || 0, nextIds.length),
        });
      }
    });

    return {
      masterCandidate: accCand,
      masterDetailed: accDet,
      redundantIds,
      updatedVacancies,
    };
  };

  const handleMergeSingleCluster = async (cluster: DuplicateCluster) => {
    setMergingClusterId(cluster.id);
    try {
      const payload = buildMergePayload(cluster);
      await onMergeCluster(payload);
      showToast?.(
        `Grupo fusionado en "${payload.masterCandidate.name}" (${payload.redundantIds.length} ficha(s) redundante(s) eliminada(s)).`
      );
    } catch (err: any) {
      console.error('Error fusionando grupo:', err);
      showToast?.(`Error al fusionar grupo: ${err?.message || 'error inesperado'}`);
    } finally {
      setMergingClusterId(null);
    }
  };

  const handleMergeAllExact = async () => {
    if (exactClusters.length === 0) return;
    setConfirmBatchExact(false);
    setIsBatchMerging(true);
    setBatchProgress({ done: 0, total: exactClusters.length });
    try {
      const payloads = exactClusters.map((c) => buildMergePayload(c));
      if (onMergeBatch) {
        await onMergeBatch(payloads);
        setBatchProgress({ done: payloads.length, total: payloads.length });
      } else {
        for (let i = 0; i < payloads.length; i++) {
          await onMergeCluster(payloads[i]);
          setBatchProgress({ done: i + 1, total: payloads.length });
        }
      }
      const totalDeleted = payloads.reduce((sum, p) => sum + p.redundantIds.length, 0);
      showToast?.(
        `¡Limpieza completada! ${payloads.length} grupos exactos fusionados y ${totalDeleted} registros duplicados eliminados.`
      );
    } catch (err: any) {
      console.error('Error en fusión masiva:', err);
      showToast?.(`Error durante la fusión en lote: ${err?.message || 'error inesperado'}`);
    } finally {
      setIsBatchMerging(false);
      setBatchProgress(null);
    }
  };

  const handleRefresh = async () => {
    if (!onRefreshScan) return;
    setIsRefreshing(true);
    try {
      await onRefreshScan();
      showToast?.('Escaneo de duplicados actualizado con la base de datos.');
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Cabecera */}
      <div className="bg-white rounded-2xl border border-neutral-200 shadow-2xs p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 border border-amber-200 text-amber-800 flex items-center justify-center shrink-0">
              <GitMerge className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-lg sm:text-xl font-bold text-neutral-950 tracking-tight">
                  Detectar y Fusionar Candidatos Duplicados
                </h3>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-50 text-sky-800 border border-sky-200">
                  Control Híbrido DNI · Email · Teléfono
                </span>
              </div>
              <p className="text-xs sm:text-sm text-neutral-600 mt-1 max-w-3xl">
                Localiza expedientes repetidos en la base de datos, conserva íntegras las valoraciones, entrevistas, documentos, Drive y vacantes asignadas al fusionar, y elimina las copias sobrantes.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            {onRefreshScan && (
              <button
                type="button"
                onClick={handleRefresh}
                disabled={isRefreshing || isBatchMerging}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-800 text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                <span>Reescanear BD</span>
              </button>
            )}
            {exactClusters.length > 0 && (
              <button
                type="button"
                onClick={() => setConfirmBatchExact(true)}
                disabled={isBatchMerging}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-bold shadow-xs cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4" />
                <span>Fusionar todos los exactos ({exactClusters.length})</span>
              </button>
            )}
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 cursor-pointer"
                aria-label="Cerrar gestor de duplicados"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>

        {/* Confirmación segura dentro de UI para fusión masiva de exactos */}
        {confirmBatchExact && (
          <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs sm:text-sm font-bold text-amber-950">
                  ¿Confirmar la fusión automática de {exactClusters.length} grupo(s) por DNI / Email exacto?
                </p>
                <p className="text-xs text-amber-900 mt-0.5">
                  Cada grupo se consolidará en su ficha recomendada manteniendo valoraciones, notas, CV, colegios y asignaciones a vacantes. Las fichas redundantes serán eliminadas.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmBatchExact(false)}
                className="px-3.5 py-2 rounded-xl bg-white border border-amber-300 text-amber-950 text-xs font-semibold cursor-pointer hover:bg-amber-100/60"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleMergeAllExact}
                className="px-4 py-2 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
              >
                <GitMerge className="w-3.5 h-3.5" />
                <span>Sí, fusionar {exactClusters.length} grupos</span>
              </button>
            </div>
          </div>
        )}

        {isBatchMerging && batchProgress && (
          <div className="p-4 rounded-2xl bg-neutral-900 text-white space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="flex items-center gap-2">
                <RefreshCw className="w-4 h-4 animate-spin text-amber-400" />
                Fusionando grupos duplicados y reasignando vacantes...
              </span>
              <span className="font-mono text-amber-300">
                {batchProgress.done} / {batchProgress.total}
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-neutral-800 overflow-hidden">
              <div
                className="h-full bg-amber-500 transition-all duration-200"
                style={{
                  width: `${Math.round((batchProgress.done / Math.max(1, batchProgress.total)) * 100)}%`,
                }}
              />
            </div>
          </div>
        )}

        {/* KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200">
            <span className="text-[11px] font-semibold text-neutral-500 block">Expedientes analizados</span>
            <span className="text-2xl font-bold text-neutral-950 tabular-nums mt-0.5 block">
              {detection.totalScanned.toLocaleString('es-ES')}
            </span>
          </div>
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200">
            <span className="text-[11px] font-semibold text-rose-800 block">Exactos (DNI / Email)</span>
            <span className="text-2xl font-bold text-rose-950 tabular-nums mt-0.5 block">
              {detection.highConfidenceCount.toLocaleString('es-ES')}
            </span>
          </div>
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200">
            <span className="text-[11px] font-semibold text-amber-800 block">Nombre + Teléfono</span>
            <span className="text-2xl font-bold text-amber-950 tabular-nums mt-0.5 block">
              {detection.mediumConfidenceCount.toLocaleString('es-ES')}
            </span>
          </div>
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
            <span className="text-[11px] font-semibold text-emerald-800 block">Copias eliminables</span>
            <span className="text-2xl font-bold text-emerald-950 tabular-nums mt-0.5 block">
              {detection.redundantRecordsCount.toLocaleString('es-ES')}
            </span>
          </div>
        </div>

        {/* Filtros */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-neutral-100">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar por nombre, DNI, email o teléfono..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm rounded-xl border border-neutral-200 bg-neutral-50 focus:bg-white focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="inline-flex rounded-xl bg-neutral-100 p-1 text-xs font-semibold">
              {[
                { id: 'all', label: `Todos (${detection.clusters.length})` },
                { id: 'alta', label: `DNI / Email exacto (${detection.highConfidenceCount})` },
                { id: 'media', label: `Nombre + Tel. (${detection.mediumConfidenceCount})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setReasonFilter(tab.id as 'all' | 'alta' | 'media')}
                  className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                    reasonFilter === tab.id
                      ? 'bg-white text-neutral-950 shadow-2xs'
                      : 'text-neutral-600 hover:text-neutral-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-neutral-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeHeuristic}
              onChange={(e) => setIncludeHeuristic(e.target.checked)}
              className="rounded border-neutral-300 text-amber-600 focus:ring-amber-500 cursor-pointer"
            />
            <span>Incluir coincidencia por Nombre + Teléfono</span>
          </label>
        </div>
      </div>

      {/* Lista de grupos o estado limpio */}
      {filteredClusters.length === 0 ? (
        <div className="bg-white rounded-2xl border border-neutral-200 p-10 text-center space-y-2.5">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <h4 className="text-base sm:text-lg font-bold text-neutral-950">
            {detection.clusters.length === 0
              ? 'Base de datos libre de duplicados'
              : 'Sin coincidencias para el filtro aplicado'}
          </h4>
          <p className="text-xs sm:text-sm text-neutral-500 max-w-md mx-auto">
            {detection.clusters.length === 0
              ? 'No se han encontrado candidatos repetidos por DNI, Email ni Nombre + Teléfono en la base de datos actual.'
              : 'Prueba a limpiar el cuadro de búsqueda o cambiar el filtro de confianza.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredClusters.map((cluster) => {
            const chosenMasterId =
              selectedMasterByCluster[cluster.id] || cluster.recommendedMasterId;
            const previewPayload = buildMergePayload(cluster);
            const isBusy = mergingClusterId === cluster.id || isBatchMerging;

            return (
              <div
                key={cluster.id}
                className="bg-white rounded-2xl border border-neutral-200 shadow-2xs overflow-hidden"
              >
                {/* Cluster header */}
                <div className="px-5 py-3.5 bg-neutral-50/90 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${
                        cluster.confidence === 'alta'
                          ? 'bg-rose-50 text-rose-900 border-rose-200'
                          : 'bg-amber-50 text-amber-900 border-amber-200'
                      }`}
                    >
                      {cluster.reasonLabel}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-white border border-neutral-200 text-neutral-700">
                      {cluster.members.length} fichas detectadas
                    </span>
                    {cluster.matchedKeys.map((mk) => (
                      <span
                        key={mk}
                        className="px-2.5 py-1 rounded-lg text-xs font-mono font-semibold bg-sky-50 text-sky-900 border border-sky-200"
                      >
                        {mk}
                      </span>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleMergeSingleCluster(cluster)}
                    disabled={isBusy}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold shadow-2xs cursor-pointer transition-colors"
                  >
                    {mergingClusterId === cluster.id ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <GitMerge className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {mergingClusterId === cluster.id
                        ? 'Fusionando...'
                        : `Fusionar en ficha seleccionada (eliminar ${cluster.members.length - 1})`}
                    </span>
                  </button>
                </div>

                {/* Members comparison grid */}
                <div className="p-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                  {cluster.members.map((member) => {
                    const isSelectedMaster = member.candidate.id === chosenMasterId;
                    const isRecommended = member.candidate.id === cluster.recommendedMasterId;

                    return (
                      <div
                        key={member.candidate.id}
                        onClick={() =>
                          setSelectedMasterByCluster((prev) => ({
                            ...prev,
                            [cluster.id]: member.candidate.id,
                          }))
                        }
                        className={`rounded-xl border-2 p-4 transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                          isSelectedMaster
                            ? 'border-emerald-500 bg-emerald-50/40 ring-2 ring-emerald-500/15'
                            : 'border-neutral-200 bg-white hover:border-neutral-300'
                        }`}
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <input
                                type="radio"
                                name={`master-${cluster.id}`}
                                checked={isSelectedMaster}
                                onChange={() =>
                                  setSelectedMasterByCluster((prev) => ({
                                    ...prev,
                                    [cluster.id]: member.candidate.id,
                                  }))
                                }
                                className="text-emerald-600 focus:ring-emerald-500 cursor-pointer shrink-0"
                              />
                              <span className="font-bold text-sm text-neutral-950 truncate">
                                {member.candidate.name}
                              </span>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              {isSelectedMaster && (
                                <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-bold">
                                  Principal
                                </span>
                              )}
                              {isRecommended && !isSelectedMaster && (
                                <span className="px-2 py-0.5 rounded-md bg-brand-100 text-brand-800 text-[10px] font-bold">
                                  Recomendada
                                </span>
                              )}
                              {!isSelectedMaster && (
                                <span className="px-2 py-0.5 rounded-md bg-neutral-100 text-neutral-600 text-[10px] font-semibold inline-flex items-center gap-1">
                                  <Trash2 className="w-2.5 h-2.5" />
                                  Se fusiona
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="text-xs text-neutral-700 space-y-1 font-medium">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-neutral-500">DNI:</span>
                              <span className="font-mono font-semibold text-neutral-900">
                                {member.dni || 'Sin DNI'}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-neutral-500">Email:</span>
                              <span className="truncate max-w-[190px] font-mono text-[11px]">
                                {member.email || member.candidate.email || '—'}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-neutral-500">Teléfono:</span>
                              <span className="font-mono">
                                {member.phone || member.candidate.phone || '—'}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-neutral-500">Registro / Curso:</span>
                              <span>
                                {member.candidate.appliedDate || '—'}
                                {member.candidate.cursoEscolar ? ` · ${member.candidate.cursoEscolar}` : ''}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-neutral-500">Fase / Especialidad:</span>
                              <span className="truncate max-w-[180px]">
                                {member.candidate.stageLabel} · {member.candidate.specialty}
                              </span>
                            </div>
                          </div>

                          {/* Badges de valor para decidir con seguridad */}
                          <div className="flex flex-wrap items-center gap-1.5 pt-1">
                            {member.hasEvaluation && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-100 text-purple-900 text-[10px] font-bold">
                                <Award className="w-3 h-3" />
                                Con valoración
                              </span>
                            )}
                            {member.hasDocuments && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-brand-100 text-brand-900 text-[10px] font-bold">
                                <FileCheck className="w-3 h-3" />
                                Docs admin.
                              </span>
                            )}
                            {member.assignedVacancyCount > 0 && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[10px] font-bold">
                                <Briefcase className="w-3 h-3" />
                                {member.assignedVacancyCount} vacante(s)
                              </span>
                            )}
                            <span className="px-2 py-0.5 rounded-md bg-neutral-100 text-neutral-600 text-[10px] font-mono">
                              {member.detailed.refId || member.candidate.id.slice(0, 12)}
                            </span>
                          </div>
                        </div>

                        {onOpenCandidateProfile && (
                          <div className="pt-2 border-t border-neutral-200/70 flex items-center justify-between">
                            <span className="text-[11px] text-neutral-500">
                              Completitud: <strong>{member.completenessScore} pts</strong>
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenCandidateProfile(member.candidate.id);
                              }}
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-brand-700 hover:text-brand-900 cursor-pointer"
                            >
                              <span>Ver ficha</span>
                              <ExternalLink className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Merge result preview strip */}
                <div className="px-5 py-3 bg-emerald-50/70 border-t border-emerald-200 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-950">
                  <div className="flex items-center gap-2 flex-wrap">
                    <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>
                      <strong>Resultado tras fusionar:</strong>{' '}
                      {previewPayload.masterCandidate.name} ·{' '}
                      DNI {previewPayload.masterDetailed.personal.dni || '—'} ·{' '}
                      {previewPayload.masterDetailed.postulaA.colegiosInteres.length} colegio(s) ·{' '}
                      Etapa: {previewPayload.masterCandidate.stageLabel}
                    </span>
                  </div>
                  {previewPayload.updatedVacancies.length > 0 && (
                    <span className="font-semibold text-emerald-900">
                      Se actualizarán {previewPayload.updatedVacancies.length} vacante(s) vinculadas sin perder asignaciones
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Cruce informativo con Archivo e Histórico / Bolsa de Reserva */}
      {detection.archiveCrossMatches.length > 0 && (
        <div className="bg-white rounded-2xl border border-teal-200 shadow-2xs overflow-hidden">
          <button
            type="button"
            onClick={() => setShowArchiveMatches((prev) => !prev)}
            className="w-full px-5 py-3.5 bg-teal-50/80 hover:bg-teal-50 flex items-center justify-between gap-3 text-left cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <Archive className="w-4 h-4 text-teal-700 shrink-0" />
              <div>
                <span className="text-xs sm:text-sm font-bold text-teal-950 block">
                  Candidatos activos que también constan en Archivo e Histórico / Bolsa de Reserva ({detection.archiveCrossMatches.length})
                </span>
                <span className="text-xs text-teal-800">
                  Coincidencia por DNI o Email con fichas de cursos anteriores o Bolsa de Reserva (solo informativo).
                </span>
              </div>
            </div>
            <span className="text-xs font-bold text-teal-800 shrink-0">
              {showArchiveMatches ? 'Ocultar' : 'Ver listado'}
            </span>
          </button>

          {showArchiveMatches && (
            <div className="divide-y divide-neutral-100">
              {detection.archiveCrossMatches.slice(0, 30).map((item) => (
                <div
                  key={`${item.activeCandidate.id}-${item.archiveRecord.id}`}
                  className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <Users className="w-3.5 h-3.5 text-teal-700" />
                      <span className="font-bold text-neutral-950">{item.activeCandidate.name}</span>
                      <span className="px-2 py-0.5 rounded bg-teal-50 text-teal-900 border border-teal-200 font-mono text-[11px]">
                        {item.matchedBy.toUpperCase()}: {item.matchedValue}
                      </span>
                    </div>
                    <p className="text-neutral-600 pl-5">
                      Registro en Archivo: <strong>{item.archiveRecord.motivoLabel}</strong> · Curso{' '}
                      {item.archiveRecord.cursoEscolar}
                    </p>
                  </div>
                  {onOpenCandidateProfile && (
                    <button
                      type="button"
                      onClick={() => onOpenCandidateProfile(item.activeCandidate.id)}
                      className="px-3 py-1.5 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-neutral-800 font-semibold cursor-pointer"
                    >
                      Ver ficha activa
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

interface DuplicateCandidatesModalProps extends DuplicateCandidatesPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DuplicateCandidatesModal: React.FC<DuplicateCandidatesModalProps> = ({
  isOpen,
  onClose,
  ...panelProps
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-neutral-950/70 backdrop-blur-xs flex items-start justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="w-full max-w-6xl my-4 animate-in fade-in zoom-in-95 duration-200">
        <DuplicateCandidatesPanel {...panelProps} onClose={onClose} />
      </div>
    </div>
  );
};
