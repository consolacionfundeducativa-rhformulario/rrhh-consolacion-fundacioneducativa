import { Candidate, CandidateDetailed, ArchiveRecordCandidate, MotivoArchivoCandidato } from '../types';
import { MOTIVOS_CANDIDATOS_CONFIG } from '../data/archiveMock';
import { getCandidateDetails } from '../data/candidateDetailsMock';
import { getCandidateRegistrationMs } from './candidateDateSort';
import {
  saveArchivedCandidate,
  deleteCandidates,
  fetchCandidatesDetailedBatchFromSupabase,
} from '../services/supabaseData';

const ONE_YEAR_MS = 365.25 * 24 * 60 * 60 * 1000;
const AUTO_ARCHIVE_CHECKED_KEY = 'consolacion_auto_archive_checked_date_v1';

export async function runAutomatic1YearRgpdArchiving(
  activeCandidates: Candidate[],
  candidateDetailedMap: Record<string, CandidateDetailed>,
  archivedCandidates: ArchiveRecordCandidate[],
  onArchiveRecords: (newRecords: ArchiveRecordCandidate[], idsToRemove: string[]) => void,
  showToast?: (msg: string) => void
): Promise<void> {
  if (typeof window === 'undefined' || activeCandidates.length === 0) return;
  const todayStr = new Date().toISOString().split('T')[0];
  try {
    const lastChecked = window.localStorage?.getItem(AUTO_ARCHIVE_CHECKED_KEY);
    if (lastChecked === todayStr) {
      return; // Already checked today
    }
    window.localStorage?.setItem(AUTO_ARCHIVE_CHECKED_KEY, todayStr);
  } catch {
    // storage restricted
  }

  const nowMs = Date.now();
  const thresholdMs = nowMs - ONE_YEAR_MS;

  // Already archived candidate IDs or candidates explicitly held in Bolsa de Reserva
  const archivedIds = new Set(archivedCandidates.map((a) => a.candidateId));
  const bolsaArchivedMap = new Map(
    archivedCandidates
      .filter((a) => a.motivoArchivo === 'bolsa_reserva')
      .map((a) => [a.candidateId, a])
  );
  const expiredCandidates: Candidate[] = [];

  for (const cand of activeCandidates) {
    if (!cand) continue;
    const bolsaArch = bolsaArchivedMap.get(cand.id);
    if (archivedIds.has(cand.id) && !bolsaArch) continue;

    const cachedDet = candidateDetailedMap[cand.id];
    const isBolsa = Boolean(
      cand.cursoEscolar ||
      cachedDet?.cursoEscolar ||
      bolsaArch ||
      cand.tags?.some((t) => /bolsa|reserva|proximo curso|renovado/i.test(t))
    );
    if (isBolsa) continue;

    const regMs = getCandidateRegistrationMs(cand, cachedDet);
    if (regMs === -1) continue; // Undated candidates are preserved until manual review

    if (regMs <= thresholdMs) {
      expiredCandidates.push(cand);
    }
  }

  if (expiredCandidates.length === 0) return;

  // Hydrate full detailed records ONLY for the candidates about to be archived
  const missingDetailIds = expiredCandidates
    .map((c) => c.id)
    .filter((id) => !candidateDetailedMap[id]);
  let hydratedDetailsMap: Record<string, CandidateDetailed> = { ...candidateDetailedMap };
  if (missingDetailIds.length > 0) {
    try {
      const batch = await fetchCandidatesDetailedBatchFromSupabase({ candidateIds: missingDetailIds });
      hydratedDetailsMap = { ...hydratedDetailsMap, ...batch };
    } catch (err) {
      console.error('Error hydrating details before automatic RGPD archive:', err);
    }
  }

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

  const newArchiveRecords: ArchiveRecordCandidate[] = expiredCandidates.map((candidate, idx) => {
    const det = hydratedDetailsMap[candidate.id] || getCandidateDetails(candidate);
    const colegioPreferente =
      det.postulaA?.colegiosInteres?.[0] || candidate.city || 'Colegio Consolación';
    const etapaStr =
      det.postulaA?.nivelesEducativos?.join(', ') || candidate.department || '';
    const cleanObs =
      'Archivado 100% automático por vencimiento legal RGPD (1 año desde la fecha de envío del currículum).';

    const archiveHistoryEntry = {
      id: `hist-auto-${stamp}-${idx}`,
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
      id: `arch-auto-${candidate.id}-${stamp}-${idx}`,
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

  const idsToArchive = expiredCandidates.map((c) => c.id);
  onArchiveRecords(newArchiveRecords, idsToArchive);

  try {
    await Promise.all(newArchiveRecords.map((rec) => saveArchivedCandidate(rec)));
    await deleteCandidates(idsToArchive);
    if (showToast) {
      showToast(`Archivo automático RGPD: se han archivado ${idsToArchive.length} currículums con más de 1 año de antigüedad.`);
    }
  } catch (err) {
    console.error('Error in automatic 1-year archival sync:', err);
  }
}
