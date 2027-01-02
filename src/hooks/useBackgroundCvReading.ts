import { useEffect, useRef } from 'react';
import type { Candidate, CandidateDetailed } from '../types';
import { applyExtractedCvText, indexCandidateDriveCvPdfs } from '../services/googleDrive';
import { fetchCandidateRowFresh, fetchCandidatesPendingCvText } from '../services/supabase';
import { saveCandidate } from '../services/supabaseData';
import { getWorkspaceAccessToken } from '../services/workspaceTokenStore';

/** CV que se leen en cada tanda automática. */
const BATCH_SIZE = 20;
/** Pausa entre tandas mientras quedan CV por leer. */
const BUSY_INTERVAL_MS = 60 * 1000;
/** Cuando ya está todo leído, cada cuánto se mira si han llegado candidaturas nuevas. */
const IDLE_INTERVAL_MS = 20 * 60 * 1000;
/** Espera tras abrir la aplicación, para no competir con la carga inicial. */
const START_DELAY_MS = 45 * 1000;

/**
 * Lectura automática de los CV de Drive: mientras la aplicación está abierta y hay permiso de
 * Google, lee por tandas los CV que aún no se han leído (primero los más recientes) y guarda su
 * texto en la ficha, para que la criba tenga en cuenta lo que dice cada CV.
 */
export function useBackgroundCvReading(options: {
  enabled: boolean;
  onCandidateSaved: (candidate: Candidate, detailed: CandidateDetailed) => void;
}): void {
  const onSavedRef = useRef(options.onCandidateSaved);
  onSavedRef.current = options.onCandidateSaved;

  useEffect(() => {
    if (!options.enabled) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const schedule = (ms: number) => {
      if (!cancelled) timer = setTimeout(runBatch, ms);
    };

    async function runBatch() {
      const token = getWorkspaceAccessToken();
      // Sin permiso de Google (caduca a la hora de entrar) se espera a que se renueve.
      if (!token) return schedule(BUSY_INTERVAL_MS);
      try {
        const pending = await fetchCandidatesPendingCvText(BATCH_SIZE);
        if (cancelled) return;
        if (pending.length === 0) return schedule(IDLE_INTERVAL_MS);

        const detailedMap: Record<string, CandidateDetailed> = {};
        pending.forEach((p) => {
          detailedMap[p.candidate.id] = p.detailed;
        });
        const res = await indexCandidateDriveCvPdfs(
          pending.map((p) => p.candidate),
          detailedMap,
          token
        );
        // Si el permiso caducó a mitad de tanda, no se marca nada: se reintentará.
        if (cancelled || !getWorkspaceAccessToken()) return schedule(BUSY_INTERVAL_MS);

        const attemptAt = new Date().toISOString();
        for (const { candidate } of pending) {
          if (cancelled) return;
          // Se vuelve a leer la ficha justo antes de guardar, para no pisar cambios recientes.
          const fresh = await fetchCandidateRowFresh(candidate.id);
          if (!fresh) continue;
          const info = res.extractedByCandidateId[candidate.id];
          const withText = info ? applyExtractedCvText(fresh.detailed, info) : fresh.detailed;
          const updated: CandidateDetailed = { ...withText, driveCvScanAttemptAt: attemptAt };
          try {
            await saveCandidate(fresh.candidate, updated);
            onSavedRef.current(fresh.candidate, updated);
          } catch {
            // Se reintentará en otra tanda.
          }
        }
        schedule(BUSY_INTERVAL_MS);
      } catch {
        schedule(BUSY_INTERVAL_MS);
      }
    }

    schedule(START_DELAY_MS);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [options.enabled]);
}
