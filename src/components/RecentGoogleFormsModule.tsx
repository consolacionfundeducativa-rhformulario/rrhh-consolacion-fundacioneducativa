import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ExternalLink,
  FileText,
  RefreshCw,
  RotateCw,
  Settings2,
  Trash2,
  XCircle,
} from 'lucide-react';
import { Candidate, CandidateDetailed, CribaReturnContext, GoogleFormSyncLog, ThemeConfig, VacancyItem } from '../types';
import { isVacancyActive } from '../utils/vacancyStatus';
import { vacancyTitle } from '../utils/vacancyDisplay';
import { buildDefaultCribaContext } from './panel/useVacancyMatchCounts';
import {
  evaluateCandidateForVacancy,
  getDefaultCribaOptionsForVacancy,
  matchesCribaOptions,
} from '../utils/vacancyMatching';
import { getSchoolsSettings } from '../utils/fundacionStorage';
import { isExcludedFromCriba, isHiredCandidate } from '../utils/cribaExclusion';
import { Button, SegmentedControl } from './ui';
import { GoogleIntegrationSettings } from '../data/settingsMock';
import { useAuth } from '../context/AuthContext';
import {
  isSupabaseConfigured,
  verifyGoogleFormsSupabaseHealth,
} from '../services/supabase';
import {
  deleteCandidates,
  deleteGoogleFormSyncLogs,
  fetchGoogleFormSyncLogs,
  subscribeGoogleFormSyncLogs,
} from '../services/supabaseData';
import {
  clearWorkspaceAccessToken,
  getWorkspaceAccessToken,
  subscribeWorkspaceToken,
} from '../services/workspaceTokenStore';
import {
  connectGoogleFormsOAuth,
  GOOGLE_OAUTH_POPUP_CLOSED,
} from '../services/googleFormsOAuth';
import {
  isGoogleAuthExpiredError,
  retrySyncLogToSupabase,
  syncGoogleFormToSupabase,
} from '../services/googleFormsSync';

interface RecentGoogleFormsModuleProps {
  theme: ThemeConfig;
  candidates: Candidate[];
  candidateDetailedMap: Record<string, CandidateDetailed>;
  googleSettings: GoogleIntegrationSettings;
  onGoogleSettingsUpdated?: (next: GoogleIntegrationSettings) => void;
  onOpenCandidateDetail: (candidate: Candidate) => void;
  onEnsureCandidateDetailsBatch?: (candidateIds: string[]) => Promise<Record<string, CandidateDetailed>>;
  onOpenGoogleFormsSettings: () => void;
  onDeleteCandidates?: (ids: string[]) => Promise<void>;
  showToast: (msg: string) => void;
  /** Vacantes, para decir en cuáles abiertas encaja cada candidatura. */
  vacancies?: VacancyItem[];
  onOpenVacancyCriba?: (cribaContext: CribaReturnContext) => void;
  /** Ids de las fichas activas del curso: las archivadas no entran en la criba. */
  activeCandidateIds?: Set<string>;
}

type ValidationStatus = 'correcto' | 'revisar' | 'error';

interface FieldCheckItem {
  key: string;
  label: string;
  ok: boolean;
  optional?: boolean;
}

interface UnifiedFormEntry {
  key: string;
  sourceType: 'sync_log' | 'candidate_fallback';
  log?: GoogleFormSyncLog;
  candidate?: Candidate;
  detailed?: CandidateDetailed;
  submittedIso: string;
  timestampMs: number;
  originText: string;
  displayName: string;
  dni: string;
  email: string;
  etapa: string;
  colegios: string[];
  cvUrl: string;
  validationStatus: ValidationStatus;
  validationLabel: string;
  validationReason: string;
  checks: FieldCheckItem[];
}

const DEFAULT_FALLBACK_DRIVE_FOLDER =
  'https://drive.google.com/drive/folders/1KCdGQnnyx4KQi4sJptFvyoCpdZsS9jVq';

function parseDateToMs(value?: string): number {
  if (!value) return 0;
  const trimmed = value.trim();
  if (!trimmed) return 0;

  // DD/MM/YYYY or DD/MM/YYYY HH:mm(:ss)
  const esMatch = trimmed.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{2,4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (esMatch) {
    const day = parseInt(esMatch[1], 10);
    const month = parseInt(esMatch[2], 10);
    let year = parseInt(esMatch[3], 10);
    if (year < 100) year += 2000;
    const hour = esMatch[4] ? parseInt(esMatch[4], 10) : 12;
    const min = esMatch[5] ? parseInt(esMatch[5], 10) : 0;
    const sec = esMatch[6] ? parseInt(esMatch[6], 10) : 0;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return new Date(year, month - 1, day, hour, min, sec).getTime();
    }
  }

  const parsed = Date.parse(trimmed);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function formatShortDateEs(value?: string): string {
  if (!value) return 'Sin fecha';
  const ms = parseDateToMs(value);
  if (!ms) return value;
  const dt = new Date(ms);
  const hasTime = /T\d{2}:\d{2}|\d{1,2}:\d{2}/.test(value);
  if (hasTime) {
    return dt.toLocaleString('es-ES', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  return dt.toLocaleDateString('es-ES', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function originLabelText(origin?: GoogleFormSyncLog['origin']): string {
  if (origin === 'apps_script_push') return 'Push en vivo';
  if (origin === 'manual_sync') return 'Revisión manual';
  if (origin === 'google_forms_api') return 'API Forms';
  return 'Base de datos';
}

function readRawField(raw: Record<string, any> | undefined, keys: string[]): string {
  if (!raw || typeof raw !== 'object') return '';
  for (const k of keys) {
    const v = raw[k];
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      return String(v).trim();
    }
  }
  return '';
}

function isPlaceholderName(name: string): boolean {
  const n = name.trim().toLowerCase();
  return (
    !n ||
    n === 'aspirante' ||
    n === 'aspirante google forms' ||
    n === 'sin nombre' ||
    n === 'candidato'
  );
}

function isRealEmail(email: string): boolean {
  const e = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return false;
  if (/^(cand-|aspirante).*@consolacion\.edu$/i.test(e)) return false;
  return true;
}

function isValidDni(dni: string): boolean {
  const clean = dni.trim().toUpperCase().replace(/[\s.-]/g, '');
  if (!clean || clean === 'SINDNI' || clean === 'NA' || clean === 'NONE') return false;
  return clean.length >= 7 && /[0-9]/.test(clean);
}

function isGoogleFormsCandidate(c: Candidate, detailed?: CandidateDetailed): boolean {
  const tags = c.tags || [];
  if (tags.some((t) => /google\s*forms|push\s*instant[aá]neo/i.test(t))) return true;
  if (detailed?.refId && /^Ref:\s*GF\//i.test(detailed.refId)) return true;
  if (c.id.startsWith('cand-gf-')) return true;
  return false;
}

function evaluateEntry(params: {
  sourceType: 'sync_log' | 'candidate_fallback';
  log?: GoogleFormSyncLog;
  candidate?: Candidate;
  detailed?: CandidateDetailed;
}): Omit<UnifiedFormEntry, 'key' | 'submittedIso' | 'timestampMs' | 'originText'> {
  const { sourceType, log, candidate, detailed } = params;
  const raw = log?.rawPayload;

  const rawNombre = [
    readRawField(raw, ['Nombre']),
    readRawField(raw, ['Apellidos', 'Apellido']),
  ]
    .filter(Boolean)
    .join(' ')
    .trim();

  const displayName =
    candidate?.name ||
    (log?.candidateName && !isPlaceholderName(log.candidateName) ? log.candidateName : '') ||
    rawNombre ||
    log?.candidateName ||
    'Aspirante sin identificar';

  const dni =
    detailed?.personal?.dni ||
    readRawField(raw, ['DNI ', 'DNI', 'DNI / NIE', 'DNI/NIE', 'NIF', 'Documento']) ||
    '';

  const email =
    (candidate?.email && isRealEmail(candidate.email) ? candidate.email : '') ||
    (detailed?.personal?.email && isRealEmail(detailed.personal.email) ? detailed.personal.email : '') ||
    (log?.candidateEmail && isRealEmail(log.candidateEmail) ? log.candidateEmail : '') ||
    readRawField(raw, ['Email de contacto', 'Email', 'Correo electrónico', 'Dirección de correo electrónico']) ||
    candidate?.email ||
    log?.candidateEmail ||
    '';

  const etapa =
    candidate?.department ||
    detailed?.postulaA?.nivelesEducativos?.join(', ') ||
    readRawField(raw, ['Etapa educativa de interés', 'Etapa', 'Etapa educativa', 'Perfil / Etapa']) ||
    '';

  const rawColegios = readRawField(raw, [
    'Colegio(s) de interés ',
    'Colegio(s) de interés',
    'Colegios de interés',
    'Localidades de interés',
    'Centro(s) de interés',
  ]);
  const colegiosFromDet = (detailed?.postulaA?.colegiosInteres || []).filter(
    (s) => s && !/sin sede seleccionada/i.test(s)
  );
  const colegios =
    colegiosFromDet.length > 0
      ? colegiosFromDet
      : rawColegios
      ? rawColegios
          .split(/[,;\n]/)
          .map((s) => s.trim())
          .filter(Boolean)
      : [];

  const detDrive = detailed?.driveFolderUrl || '';
  const rawCv = readRawField(raw, ['Mi CV', 'Enlace CV', 'CV', 'Currículum', 'Adjunta tu CV']);
  const cvUrl =
    (detDrive && detDrive !== DEFAULT_FALLBACK_DRIVE_FOLDER ? detDrive : '') ||
    rawCv ||
    '';

  const hasNombre = !isPlaceholderName(displayName);
  const hasDni = isValidDni(dni);
  const hasEmail = isRealEmail(email);
  const hasEtapa = Boolean(
    etapa &&
      !/por clasificar|sin etapa|no especificad/i.test(etapa)
  );
  const hasColegios = colegios.length > 0;
  const hasCv = Boolean(
    cvUrl ||
      detailed?.personal?.cvArchivo ||
      detailed?.postulaA?.cvNombreArchivo
  );

  const checks: FieldCheckItem[] = [
    { key: 'nombre', label: 'Nombre', ok: hasNombre },
    { key: 'dni', label: 'DNI/NIE', ok: hasDni },
    { key: 'email', label: 'Email', ok: hasEmail },
    { key: 'etapa', label: 'Etapa', ok: hasEtapa },
    { key: 'colegios', label: 'Colegio(s)', ok: hasColegios },
    { key: 'cv', label: 'CV', ok: hasCv, optional: true },
  ];

  if (log?.status === 'error') {
    return {
      sourceType,
      log,
      candidate,
      detailed,
      displayName,
      dni,
      email,
      etapa,
      colegios,
      cvUrl,
      validationStatus: 'error',
      validationLabel: 'Error al registrar',
      validationReason: log.errorMessage || 'Fallo al guardar el formulario en Supabase.',
      checks,
    };
  }

  const missingCore = checks.filter((c) => !c.optional && !c.ok).map((c) => c.label);

  if (sourceType === 'sync_log' && !candidate) {
    const extraMissing = missingCore.length > 0 ? `. Falta: ${missingCore.join(', ')}` : '';
    return {
      sourceType,
      log,
      candidate,
      detailed,
      displayName,
      dni,
      email,
      etapa,
      colegios,
      cvUrl,
      validationStatus: 'revisar',
      validationLabel: 'Revisar registro',
      validationReason: `Registrado en log, pero la ficha no figura en candidatos activos${extraMissing}.`,
      checks,
    };
  }

  if (missingCore.length > 0) {
    return {
      sourceType,
      log,
      candidate,
      detailed,
      displayName,
      dni,
      email,
      etapa,
      colegios,
      cvUrl,
      validationStatus: 'revisar',
      validationLabel: 'Datos incompletos',
      validationReason: `Falta: ${missingCore.join(', ')}`,
      checks,
    };
  }

  return {
    sourceType,
    log,
    candidate,
    detailed,
    displayName,
    dni,
    email,
    etapa,
    colegios,
    cvUrl,
    validationStatus: 'correcto',
    validationLabel: 'Correcto',
    validationReason: hasCv ? 'Ficha completa con CV.' : 'Ficha completa, sin CV adjunto.',
    checks,
  };
}

export const RecentGoogleFormsModule: React.FC<RecentGoogleFormsModuleProps> = ({
  candidates,
  candidateDetailedMap,
  googleSettings,
  onGoogleSettingsUpdated,
  onOpenCandidateDetail,
  onEnsureCandidateDetailsBatch,
  onOpenGoogleFormsSettings,
  onDeleteCandidates,
  showToast,
  vacancies,
  onOpenVacancyCriba,
  activeCandidateIds,
}) => {
  const { user } = useAuth();
  const [googleToken, setGoogleToken] = useState<string | null>(() => getWorkspaceAccessToken());
  const [logs, setLogs] = useState<GoogleFormSyncLog[]>([]);
  const [isLoadingLogs, setIsLoadingLogs] = useState<boolean>(isSupabaseConfigured());
  const [logsMissingTable, setLogsMissingTable] = useState(false);
  const [logsError, setLogsError] = useState<string | undefined>(undefined);
  const [filterMode, setFilterMode] = useState<'all' | 'correcto' | 'issues'>('all');
  const [showExpandedLimit, setShowExpandedLimit] = useState(false);
  const [expandedRowKey, setExpandedRowKey] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [retryingLogId, setRetryingLogId] = useState<string | null>(null);
  const [selectedIssueKeys, setSelectedIssueKeys] = useState<Set<string>>(() => new Set());
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [alsoDeleteLinkedCandidates, setAlsoDeleteLinkedCandidates] = useState(true);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => subscribeWorkspaceToken(setGoogleToken), []);

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setIsLoadingLogs(false);
      setLogsError('Falta configurar VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY para conectar con Supabase.');
      return;
    }

    const unsub = subscribeGoogleFormSyncLogs((res) => {
      setLogs(res.logs);
      setLogsMissingTable(res.missingTable);
      setLogsError(res.missingTable ? undefined : res.error);
      setIsLoadingLogs(false);
    });

    const handleSyncUpdated = async () => {
      const res = await fetchGoogleFormSyncLogs(150);
      setLogs(res.logs);
      setLogsMissingTable(res.missingTable);
      setLogsError(res.missingTable ? undefined : res.error);
      setIsLoadingLogs(false);
    };

    window.addEventListener('google_form_sync_updated', handleSyncUpdated);
    return () => {
      unsub();
      window.removeEventListener('google_form_sync_updated', handleSyncUpdated);
    };
  }, []);

  const candidateLookup = useMemo(() => {
    const byId = new Map<string, Candidate>();
    const byEmail = new Map<string, Candidate>();
    const byDni = new Map<string, Candidate>();
    const byName = new Map<string, Candidate>();

    candidates.forEach((c) => {
      byId.set(c.id, c);
      if (c.email && isRealEmail(c.email)) {
        byEmail.set(c.email.trim().toLowerCase(), c);
      }
      const det = candidateDetailedMap[c.id] || c.detailedData;
      const dni = det?.personal?.dni?.trim().toUpperCase().replace(/[\s.-]/g, '');
      if (dni && isValidDni(dni)) {
        byDni.set(dni, c);
      }
      if (c.name && !isPlaceholderName(c.name)) {
        byName.set(c.name.trim().toLowerCase(), c);
      }
    });

    return { byId, byEmail, byDni, byName };
  }, [candidates, candidateDetailedMap]);

  const entries = useMemo<UnifiedFormEntry[]>(() => {
    const matchedCandidateIds = new Set<string>();
    const result: UnifiedFormEntry[] = [];

    const sortedLogs = [...logs].sort((a, b) => {
      const tA = parseDateToMs(a.submittedAt || a.syncedAt);
      const tB = parseDateToMs(b.submittedAt || b.syncedAt);
      return tB - tA;
    });

    sortedLogs.forEach((log) => {
      let cand = log.candidateId ? candidateLookup.byId.get(log.candidateId) : undefined;
      if (!cand && log.rawPayload) {
        const rawDni = readRawField(log.rawPayload, ['DNI ', 'DNI', 'DNI / NIE', 'DNI/NIE', 'NIF'])
          .toUpperCase()
          .replace(/[\s.-]/g, '');
        if (rawDni) cand = candidateLookup.byDni.get(rawDni);
      }
      if (!cand && log.candidateEmail && isRealEmail(log.candidateEmail)) {
        cand = candidateLookup.byEmail.get(log.candidateEmail.trim().toLowerCase());
      }
      if (!cand && log.candidateName && !isPlaceholderName(log.candidateName)) {
        cand = candidateLookup.byName.get(log.candidateName.trim().toLowerCase());
      }

      if (cand) {
        matchedCandidateIds.add(cand.id);
      }

      const det = cand ? (candidateDetailedMap[cand.id] || cand.detailedData) : undefined;
      const evaluated = evaluateEntry({
        sourceType: 'sync_log',
        log,
        candidate: cand,
        detailed: det,
      });

      const submittedIso = log.submittedAt || log.syncedAt || '';
      result.push({
        key: `log:${log.id}`,
        submittedIso,
        timestampMs: parseDateToMs(submittedIso),
        originText: originLabelText(log.origin),
        ...evaluated,
      });
    });

    // Complementar con candidatos marcados como Google Forms en la BD si no tienen entrada en logs
    candidates.forEach((cand) => {
      if (matchedCandidateIds.has(cand.id)) return;
      const det = candidateDetailedMap[cand.id] || cand.detailedData;
      if (!isGoogleFormsCandidate(cand, det)) return;

      const evaluated = evaluateEntry({
        sourceType: 'candidate_fallback',
        candidate: cand,
        detailed: det,
      });

      const submittedIso = cand.appliedDate || '';
      result.push({
        key: `cand:${cand.id}`,
        submittedIso,
        timestampMs: parseDateToMs(submittedIso),
        originText: 'Base de datos',
        ...evaluated,
      });
    });

    return result.sort((a, b) => b.timestampMs - a.timestampMs);
  }, [logs, candidates, candidateDetailedMap, candidateLookup]);

  const counts = useMemo(() => {
    let correctos = 0;
    let revisar = 0;
    let errores = 0;
    entries.forEach((e) => {
      if (e.validationStatus === 'correcto') correctos += 1;
      else if (e.validationStatus === 'revisar') revisar += 1;
      else errores += 1;
    });
    return {
      total: entries.length,
      correctos,
      revisar,
      errores,
      incidencias: revisar + errores,
    };
  }, [entries]);

  const filteredEntries = useMemo(() => {
    const list = entries.filter((item) => {
      if (filterMode === 'correcto') return item.validationStatus === 'correcto';
      if (filterMode === 'issues') return item.validationStatus !== 'correcto';
      return true;
    });
    return list.slice(0, showExpandedLimit ? 20 : 6);
  }, [entries, filterMode, showExpandedLimit]);

  const activeVacancies = useMemo(() => (vacancies || []).filter((v) => isVacancyActive(v)), [vacancies]);

  /** Para cada candidatura visible: vacantes abiertas cuya criba (por defecto) pasa, o 'excluida'. */
  const vacancyFitByCandidate = useMemo(() => {
    const map = new Map<string, VacancyItem[] | 'excluida' | 'contratado' | 'archivado'>();
    if (activeVacancies.length === 0) return map;
    const schools = getSchoolsSettings();
    const options = activeVacancies.map((v) => getDefaultCribaOptionsForVacancy(v));
    for (const entry of filteredEntries) {
      const cand = entry.candidate;
      if (!cand || map.has(cand.id)) continue;
      const detailed = candidateDetailedMap[cand.id] || entry.detailed;
      if (isHiredCandidate(cand, detailed)) {
        map.set(cand.id, 'contratado');
        continue;
      }
      if (activeCandidateIds && !activeCandidateIds.has(cand.id)) {
        map.set(cand.id, 'archivado');
        continue;
      }
      if (isExcludedFromCriba(cand, detailed)) {
        map.set(cand.id, 'excluida');
        continue;
      }
      map.set(
        cand.id,
        activeVacancies.filter((vac, i) =>
          matchesCribaOptions(evaluateCandidateForVacancy(cand, detailed, vac, schools), options[i], schools)
        )
      );
    }
    return map;
  }, [filteredEntries, activeVacancies, candidateDetailedMap, activeCandidateIds]);

  useEffect(() => {
    if (!onEnsureCandidateDetailsBatch) return;
    const recentCandidateIds = Array.from(
      new Set([
        ...filteredEntries.map((e) => e.candidate?.id).filter((id): id is string => Boolean(id)),
        ...candidates.slice(0, 20).map((c) => c.id),
      ])
    ).slice(0, 25);
    const missing = recentCandidateIds.filter((id) => !candidateDetailedMap[id]);
    if (missing.length > 0) {
      void onEnsureCandidateDetailsBatch(missing);
    }
  }, [filteredEntries, candidates, candidateDetailedMap, onEnsureCandidateDetailsBatch]);

  useEffect(() => {
    if (filterMode !== 'issues') {
      setSelectedIssueKeys(new Set());
      setIsConfirmingDelete(false);
      return;
    }
    const visibleKeys = new Set(filteredEntries.map((e) => e.key));
    setSelectedIssueKeys((prev) => {
      let changed = false;
      const next = new Set<string>();
      prev.forEach((k) => {
        if (visibleKeys.has(k)) {
          next.add(k);
        } else {
          changed = true;
        }
      });
      if (next.size === 0) setIsConfirmingDelete(false);
      return changed ? next : prev;
    });
  }, [filterMode, filteredEntries]);

  const selectedEntries = useMemo(
    () =>
      filterMode === 'issues'
        ? filteredEntries.filter((e) => selectedIssueKeys.has(e.key))
        : [],
    [filterMode, filteredEntries, selectedIssueKeys]
  );

  const allVisibleIssuesSelected =
    filterMode === 'issues' &&
    filteredEntries.length > 0 &&
    filteredEntries.every((e) => selectedIssueKeys.has(e.key));

  const linkedCandidatesFromLogsCount = useMemo(
    () =>
      selectedEntries.filter((e) => e.sourceType === 'sync_log' && Boolean(e.candidate?.id)).length,
    [selectedEntries]
  );

  const fallbackCandidatesCount = useMemo(
    () =>
      selectedEntries.filter((e) => e.sourceType === 'candidate_fallback' && Boolean(e.candidate?.id)).length,
    [selectedEntries]
  );

  const toggleIssueSelection = (key: string) => {
    setSelectedIssueKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      if (next.size === 0) setIsConfirmingDelete(false);
      return next;
    });
  };

  const toggleSelectAllVisibleIssues = () => {
    if (allVisibleIssuesSelected) {
      setSelectedIssueKeys(new Set());
      setIsConfirmingDelete(false);
    } else {
      setSelectedIssueKeys(new Set(filteredEntries.map((e) => e.key)));
    }
  };

  const handleConfirmDeleteSelected = async () => {
    if (selectedEntries.length === 0 || isDeleting) return;
    setIsDeleting(true);
    try {
      const logIdsToDelete = Array.from(
        new Set(
          selectedEntries
            .map((e) => e.log?.id)
            .filter((id): id is string => Boolean(id))
        )
      );

      const candidateIdsToDelete = Array.from(
        new Set(
          selectedEntries
            .filter(
              (e) =>
                Boolean(e.candidate?.id) &&
                (e.sourceType === 'candidate_fallback' || alsoDeleteLinkedCandidates)
            )
            .map((e) => e.candidate!.id)
        )
      );

      if (logIdsToDelete.length > 0) {
        const res = await deleteGoogleFormSyncLogs(logIdsToDelete);
        if (res.error && !res.missingTable) {
          throw new Error(res.error);
        }
        const logIdSet = new Set(logIdsToDelete);
        setLogs((prev) => prev.filter((l) => !logIdSet.has(l.id)));
      }

      if (candidateIdsToDelete.length > 0) {
        if (onDeleteCandidates) {
          await onDeleteCandidates(candidateIdsToDelete);
        } else {
          await deleteCandidates(candidateIdsToDelete);
        }
      }

      setSelectedIssueKeys(new Set());
      setIsConfirmingDelete(false);
      window.dispatchEvent(new CustomEvent('google_form_sync_updated'));
      window.dispatchEvent(new CustomEvent('supabase_candidates_updated'));

      const parts: string[] = [];
      if (logIdsToDelete.length > 0) {
        parts.push(`${logIdsToDelete.length} registro(s) de formulario`);
      }
      if (candidateIdsToDelete.length > 0) {
        parts.push(`${candidateIdsToDelete.length} ficha(s) de candidato`);
      }
      showToast(
        parts.length > 0
          ? `Eliminados: ${parts.join(' y ')}.`
          : 'Incidencias seleccionadas eliminadas.'
      );
    } catch (err: any) {
      showToast(err?.message || 'Error al borrar las incidencias seleccionadas.');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSyncOrConnect = async () => {
    if (isSyncing) return;
    setIsSyncing(true);
    let supabaseHealth: Awaited<ReturnType<typeof verifyGoogleFormsSupabaseHealth>> | null = null;

    try {
      // 1. Verificar primero la conexión con Supabase y sus tablas
      supabaseHealth = await verifyGoogleFormsSupabaseHealth();
      setLogsMissingTable(supabaseHealth.logsMissingTable);

      if (!supabaseHealth.ok) {
        setLogsError(supabaseHealth.message);
        showToast(supabaseHealth.message);
        return;
      }

      setLogsError(undefined);

      // Refrescar logs actuales de Supabase por si hubo entradas recientes por Push Instantáneo
      if (!supabaseHealth.logsMissingTable) {
        const currentLogs = await fetchGoogleFormSyncLogs(150);
        setLogs(currentLogs.logs);
        setLogsMissingTable(currentLogs.missingTable);
      }

      // 2. Obtener token directo de Google Forms  o reutilizar el de sesión en memoria
      const hadCachedToken = Boolean(getWorkspaceAccessToken());
      let token = getWorkspaceAccessToken();
      if (!token) {
        token = await connectGoogleFormsOAuth({ loginHint: user?.email });
      }

      // 3. Comprobar el formulario en Google Forms y sincronizar con Supabase
      let result;
      try {
        result = await syncGoogleFormToSupabase({
          accessToken: token,
          settings: googleSettings,
          fullSync: false,
          origin: 'manual_sync',
        });
      } catch (syncErr: any) {
        if (hadCachedToken && isGoogleAuthExpiredError(syncErr)) {
          clearWorkspaceAccessToken();
          const freshToken = await connectGoogleFormsOAuth({
            loginHint: user?.email,
            forceConsent: true,
          });
          result = await syncGoogleFormToSupabase({
            accessToken: freshToken,
            settings: googleSettings,
            fullSync: false,
            origin: 'manual_sync',
          });
        } else {
          throw syncErr;
        }
      }

      onGoogleSettingsUpdated?.(result.updatedSettings);
      setLogsMissingTable(result.logsMissingTable);

      if (!result.logsMissingTable) {
        const refreshed = await fetchGoogleFormSyncLogs(150);
        setLogs(refreshed.logs);
        setLogsMissingTable(refreshed.missingTable);
        setLogsError(refreshed.missingTable ? undefined : refreshed.error);
      }

      if (result.errorCount > 0) {
        showToast(
          `Comprobación completada: ${result.totalFetched} respuesta(s) en Google Forms y ${result.errorCount} incidencia(s) al guardar en Supabase.`
        );
      } else if (result.newlySyncedCount > 0) {
        showToast(
          `Google Forms y Supabase conectados: ${result.newlySyncedCount} formulario(s) nuevo(s) registrado(s) (${result.supabaseCandidateCount} candidatos en BD).`
        );
      } else {
        showToast(
          `Todo correcto (Google Forms + Supabase): ${result.totalFetched} respuesta(s) revisada(s), sin envíos pendientes (${result.supabaseCandidateCount} candidatos en BD).`
        );
      }
    } catch (err: any) {
      if (err?.code === GOOGLE_OAUTH_POPUP_CLOSED && supabaseHealth?.ok) {
        showToast(
          `Supabase verificado (${supabaseHealth.candidateCount} candidatos). Autoriza el acceso a Google Forms para revisar respuestas pendientes.`
        );
      } else {
        showToast(err?.message || 'No se pudo completar la comprobación con Google Forms y Supabase.');
      }
    } finally {
      setIsSyncing(false);
    }
  };

  const handleRetryLog = async (log: GoogleFormSyncLog) => {
    setRetryingLogId(log.id);
    try {
      await retrySyncLogToSupabase(log);
      showToast(`Formulario de "${log.candidateName || log.responseId}" registrado correctamente.`);
    } catch (err: any) {
      showToast(`No se pudo reintentar: ${err?.message || 'Error desconocido'}`);
    } finally {
      setRetryingLogId(null);
    }
  };

  const summaryParts = [
    `${counts.correctos} ${counts.correctos === 1 ? 'correcta' : 'correctas'}`,
    counts.revisar > 0 ? `${counts.revisar} por revisar` : '',
    counts.errores > 0 ? `${counts.errores} con error` : '',
  ].filter(Boolean);
  const summaryText =
    counts.total === 0
      ? 'Respuestas del formulario de Google.'
      : `${counts.total} ${counts.total === 1 ? 'respuesta' : 'respuestas'} del formulario de Google: ` +
        (summaryParts.length > 1
          ? `${summaryParts.slice(0, -1).join(', ')} y ${summaryParts[summaryParts.length - 1]}.`
          : `${summaryParts[0]}.`);

  return (
    <section
      aria-label="Últimos formularios registrados de Google Forms"
      className="mb-6 rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs sm:p-6"
    >
      {/* Cabecera */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-neutral-900">Últimas inscripciones</h2>
          <p className="mt-0.5 text-sm text-neutral-500 tabular-nums">{summaryText}</p>
          {googleSettings.ultimaSincronizacion && (
            <p className="mt-0.5 text-xs text-neutral-400 tabular-nums">
              Última comprobación: {googleSettings.ultimaSincronizacion}
            </p>
          )}
        </div>

        {/* Controles */}
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <SegmentedControl<'all' | 'correcto' | 'issues'>
            ariaLabel="Filtrar inscripciones"
            value={filterMode}
            onChange={setFilterMode}
            options={[
              { value: 'all', label: `Todas (${counts.total})` },
              { value: 'correcto', label: `Correctas (${counts.correctos})` },
              { value: 'issues', label: `Incidencias (${counts.incidencias})` },
            ]}
          />
          <Button
            size="sm"
            onClick={handleSyncOrConnect}
            disabled={isSyncing}
            icon={<RefreshCw className={isSyncing ? 'animate-spin' : undefined} aria-hidden="true" />}
          >
            {isSyncing ? 'Comprobando…' : googleToken ? 'Comprobar ahora' : 'Conectar y comprobar'}
          </Button>
          <Button size="sm" variant="ghost" onClick={onOpenGoogleFormsSettings} icon={<Settings2 aria-hidden="true" />}>
            Configurar
          </Button>
        </div>
      </div>

      {/* Aviso si falta tabla de logs o error puntual */}
      {(logsMissingTable || logsError) && (
        <div className="mt-4 p-3.5 rounded-xl border border-amber-200 bg-amber-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-amber-900">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">
                {logsMissingTable
                  ? 'La tabla de auditoría en tiempo real (google_form_sync_logs) aún no está creada en Supabase.'
                  : `No se pudo leer el registro de sincronización: ${logsError}`}
              </p>
              <p className="text-amber-800 mt-0.5">
                Mientras tanto se muestran y validan los formularios guardados en la base de candidatos.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenGoogleFormsSettings}
            className="px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-900 hover:bg-amber-100 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            Abrir ajustes SQL
          </button>
        </div>
      )}

      {/* Contenido principal: Loading / Empty / Tabla */}
      {isLoadingLogs && entries.length === 0 ? (
        <div className="mt-5 space-y-2.5">
          {[1, 2, 3, 4].map((row) => (
            <div
              key={row}
              className="h-12 rounded-xl bg-neutral-100/80 animate-pulse border border-neutral-100"
            />
          ))}
        </div>
      ) : entries.length === 0 ? (
        <div className="mt-4 py-8 px-6 text-center">
          <FileText className="size-8 text-neutral-300 mx-auto mb-2" aria-hidden="true" />
          <p className="text-sm font-medium text-neutral-800">
            Aún no hay formularios de Google Forms registrados
          </p>
          <p className="text-xs text-neutral-500 mt-1 max-w-md mx-auto">
            Pulsa «Comprobar ahora» para traer las respuestas recientes desde Google Forms o revisa el script instantáneo en Ajustes.
          </p>
          <div className="mt-4 flex items-center justify-center gap-2.5">
            <Button
              size="sm"
              onClick={handleSyncOrConnect}
              disabled={isSyncing}
              icon={<RefreshCw className={isSyncing ? 'animate-spin' : undefined} aria-hidden="true" />}
            >
              Comprobar Google Forms
            </Button>
            <Button size="sm" variant="ghost" onClick={onOpenGoogleFormsSettings}>
              Ver configuración
            </Button>
          </div>
        </div>
      ) : filteredEntries.length === 0 ? (
        <div className="mt-4 py-8 px-6 text-center">
          <CheckCircle2 className="size-8 text-emerald-600 mx-auto mb-2" aria-hidden="true" />
          <p className="text-sm font-medium text-neutral-800">
            {filterMode === 'issues'
              ? 'No hay incidencias en los formularios registrados'
              : 'No hay registros que coincidan con el filtro'}
          </p>
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto">
          {filterMode === 'issues' && (
            <div className="mb-3 space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl bg-neutral-50 border border-neutral-200/80">
                <div className="flex items-center flex-wrap gap-3 text-xs text-neutral-700">
                  <label className="inline-flex items-center gap-2 font-semibold cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={allVisibleIssuesSelected}
                      onChange={toggleSelectAllVisibleIssues}
                      className="w-4 h-4 rounded border-neutral-300 text-neutral-900 focus:ring-neutral-900 cursor-pointer"
                    />
                    <span>
                      {allVisibleIssuesSelected
                        ? 'Deseleccionar todos'
                        : `Seleccionar todos (${filteredEntries.length})`}
                    </span>
                  </label>
                          <span className="tabular-nums font-medium text-neutral-600">
                    {selectedEntries.length === 0
                      ? 'Ninguna incidencia seleccionada'
                      : `${selectedEntries.length} seleccionada(s)`}
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {selectedEntries.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedIssueKeys(new Set());
                        setIsConfirmingDelete(false);
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-700 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Limpiar
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={selectedEntries.length === 0 || isDeleting}
                    onClick={() => setIsConfirmingDelete(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span className="tabular-nums">
                      Borrar{selectedEntries.length > 0 ? ` (${selectedEntries.length})` : ''}
                    </span>
                  </button>
                </div>
              </div>

              {isConfirmingDelete && selectedEntries.length > 0 && (
                <div className="px-4 py-3 rounded-xl border border-rose-200 bg-rose-50/70 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="space-y-1 text-xs text-rose-950">
                    <p className="font-bold">
                      ¿Confirmas borrar {selectedEntries.length} incidencia(s) seleccionada(s)?
                    </p>
                    {fallbackCandidatesCount > 0 && (
                      <p className="text-rose-800">
                        Se eliminarán {fallbackCandidatesCount} ficha(s) incompleta(s) de la base de datos.
                      </p>
                    )}
                    {linkedCandidatesFromLogsCount > 0 && (
                      <label className="inline-flex items-center gap-2 text-rose-900 cursor-pointer select-none pt-0.5">
                        <input
                          type="checkbox"
                          checked={alsoDeleteLinkedCandidates}
                          onChange={(e) => setAlsoDeleteLinkedCandidates(e.target.checked)}
                          className="w-3.5 h-3.5 rounded border-rose-300 text-rose-600 focus:ring-rose-500 cursor-pointer"
                        />
                        <span>
                          Eliminar también las {linkedCandidatesFromLogsCount} ficha(s) de candidato asociada(s) en la base de datos
                        </span>
                      </label>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setIsConfirmingDelete(false)}
                      disabled={isDeleting}
                      className="px-3 py-1.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-700 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmDeleteSelected}
                      disabled={isDeleting}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{isDeleting ? 'Borrando...' : 'Confirmar borrado'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          <table className="w-full text-left border-collapse min-w-[760px]">
            <thead>
              <tr className="border-b border-neutral-200 text-xs font-semibold text-neutral-500">
                {filterMode === 'issues' && (
                  <th className="py-2.5 pr-2 w-9">
                    <input
                      type="checkbox"
                      checked={allVisibleIssuesSelected}
                      onChange={toggleSelectAllVisibleIssues}
                      aria-label="Seleccionar todas las incidencias visibles"
                      className="w-4 h-4 rounded border-neutral-300 text-neutral-900 focus:ring-neutral-900 cursor-pointer"
                    />
                  </th>
                )}
                <th className="py-2.5 pr-4">Fecha y origen</th>
                <th className="py-2.5 px-3">Candidato</th>
                <th className="py-2.5 px-3">{activeVacancies.length > 0 ? 'Etapa, centros y vacantes' : 'Etapa y centros'}</th>
                <th className="py-2.5 px-3">Comprobación de datos</th>
                <th className="py-2.5 pl-3 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 text-xs sm:text-sm">
              {filteredEntries.map((entry) => {
                const isExpanded = expandedRowKey === entry.key;
                const isSelected = selectedIssueKeys.has(entry.key);
                const isRetrying = Boolean(entry.log && retryingLogId === entry.log.id);
                const firstSchool = entry.colegios[0] || 'Sin sede seleccionada';
                const extraSchools = entry.colegios.length > 1 ? ` (+${entry.colegios.length - 1})` : '';

                return (
                  <React.Fragment key={entry.key}>
                    <tr
                      className={`transition-colors align-top ${
                        isSelected ? 'bg-rose-50/40 hover:bg-rose-50/60' : 'hover:bg-neutral-50/80'
                      }`}
                    >
                      {filterMode === 'issues' && (
                        <td className="py-3.5 pr-2 w-9 align-top">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleIssueSelection(entry.key)}
                            aria-label={`Seleccionar incidencia de ${entry.displayName}`}
                            className="w-4 h-4 mt-0.5 rounded border-neutral-300 text-neutral-900 focus:ring-neutral-900 cursor-pointer"
                          />
                        </td>
                      )}
                      {/* 1. Fecha y origen */}
                      <td className="py-3.5 pr-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-neutral-900 tabular-nums">
                          {formatShortDateEs(entry.submittedIso)}
                        </div>
                        <div className="text-xs text-neutral-500 mt-0.5">
                          {entry.originText}
                        </div>
                      </td>

                      {/* 2. Candidato */}
                      <td className="py-3.5 px-3 max-w-[230px]">
                        <div className="font-semibold text-neutral-950 truncate" title={entry.displayName}>
                          {entry.displayName}
                        </div>
                        <div className="text-xs text-neutral-500 truncate mt-0.5" title={entry.email || undefined}>
                          {entry.email || 'Sin email'}
                        </div>
                      </td>

                      {/* 3. Etapa y colegios */}
                      <td className="py-3.5 px-3 max-w-[220px]">
                        <div className="font-medium text-neutral-800 truncate" title={entry.etapa || 'Sin etapa'}>
                          {entry.etapa || 'Sin etapa'}
                        </div>
                        <div
                          className={`text-xs truncate mt-0.5 ${
                            entry.colegios.length > 0 ? 'text-neutral-500' : 'text-amber-700 font-medium'
                          }`}
                          title={entry.colegios.join(', ')}
                        >
                          {firstSchool}
                          {extraSchools}
                        </div>
                        {(() => {
                          const fit = entry.candidate ? vacancyFitByCandidate.get(entry.candidate.id) : undefined;
                          if (fit === undefined) return null;
                          if (fit === 'contratado') {
                            return <div className="mt-1 text-xs text-neutral-400">Ya tiene contrato: fuera de la criba</div>;
                          }
                          if (fit === 'archivado') {
                            return <div className="mt-1 text-xs text-neutral-400">Ficha archivada: fuera de la criba</div>;
                          }
                          if (fit === 'excluida') {
                            return <div className="mt-1 text-xs text-neutral-400">Fuera de la criba</div>;
                          }
                          if (fit.length === 0) {
                            return <div className="mt-1 text-xs text-neutral-400">No encaja en las vacantes abiertas</div>;
                          }
                          const shown = fit.slice(0, 2);
                          return (
                            <div className="mt-1 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 text-xs">
                              <span className="font-medium text-brand-700">Encaja en</span>
                              {shown.map((vac, i) => (
                                <React.Fragment key={vac.id}>
                                  {onOpenVacancyCriba ? (
                                    <button
                                      type="button"
                                      onClick={() => onOpenVacancyCriba(buildDefaultCribaContext(vac))}
                                      title={`Abrir la criba de ${vac.numRegistro || vacancyTitle(vac)}`}
                                      className="max-w-[160px] truncate text-brand-700 underline decoration-brand-200 underline-offset-2 hover:decoration-brand-600"
                                    >
                                      {vacancyTitle(vac)}
                                    </button>
                                  ) : (
                                    <span className="max-w-[160px] truncate text-brand-700">{vacancyTitle(vac)}</span>
                                  )}
                                  {i < shown.length - 1 ? <span className="-ml-1.5 text-neutral-500">,</span> : null}
                                </React.Fragment>
                              ))}
                              {fit.length > 2 ? (
                                <span className="text-neutral-500" title={fit.slice(2).map((v) => vacancyTitle(v)).join('\n')}>
                                  y {fit.length - 2} más
                                </span>
                              ) : null}
                            </div>
                          );
                        })()}
                      </td>

                      {/* 4. Comprobación / si está correcto */}
                      <td className="py-3.5 px-3">
                        <div className="flex items-center gap-1.5">
                          {entry.validationStatus === 'correcto' ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          ) : entry.validationStatus === 'revisar' ? (
                            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                          ) : (
                            <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                          )}
                          <span
                            className={`text-xs font-bold ${
                              entry.validationStatus === 'correcto'
                                ? 'text-emerald-700'
                                : entry.validationStatus === 'revisar'
                                ? 'text-amber-700'
                                : 'text-rose-700'
                            }`}
                          >
                            {entry.validationLabel}
                          </span>
                        </div>
                        {(entry.validationStatus !== 'correcto' || !entry.checks.some((chk) => chk.key === 'cv' && chk.ok)) && (
                          <p className="text-xs text-neutral-500 mt-0.5 leading-snug max-w-[300px]">
                            {entry.validationReason}
                          </p>
                        )}
                      </td>

                      {/* 5. Acciones */}
                      <td className="py-3.5 pl-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {entry.validationStatus === 'error' && entry.log && (
                            <button
                              type="button"
                              onClick={() => handleRetryLog(entry.log!)}
                              disabled={isRetrying}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                            >
                              <RotateCw className={`w-3.5 h-3.5 ${isRetrying ? 'animate-spin' : ''}`} />
                              <span>{isRetrying ? 'Reintentando' : 'Reintentar'}</span>
                            </button>
                          )}

                          {entry.candidate && (
                            <button
                              type="button"
                              onClick={() => onOpenCandidateDetail(entry.candidate!)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-neutral-200 hover:border-brand-300 hover:bg-brand-50/60 text-neutral-800 hover:text-brand-700 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <span>Ver ficha</span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setExpandedRowKey(isExpanded ? null : entry.key)}
                            className="p-1.5 rounded-lg text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 transition-colors cursor-pointer"
                            aria-label={isExpanded ? 'Ocultar detalle del envío' : 'Ver detalle del envío'}
                            title="Ver detalle completo de la respuesta"
                          >
                            {isExpanded ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>

                    {isExpanded && (
                      <tr className="bg-neutral-50/70">
                        <td
                          colSpan={filterMode === 'issues' ? 6 : 5}
                          className="px-4 py-3 text-xs text-neutral-700 border-b border-neutral-200/70"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                            <div className="flex items-center flex-wrap gap-x-4 gap-y-1 text-neutral-600">
                              <span className="font-semibold text-neutral-900">Detalle del envío</span>
                              {entry.log?.responseId && <span>Respuesta {entry.log.responseId}</span>}
                              {entry.log?.syncedAt && (
                                <span className="tabular-nums">Sincronizado el {formatShortDateEs(entry.log.syncedAt)}</span>
                              )}
                            </div>
                            {entry.cvUrl && entry.cvUrl.startsWith('http') && (
                              <a
                                href={entry.cvUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-brand-700 hover:text-brand-900 font-semibold whitespace-nowrap shrink-0"
                              >
                                <span>Abrir CV en Drive</span>
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            )}
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-4 gap-2 text-xs">
                            <div>
                              <span className="text-neutral-500">DNI/NIE:</span>{' '}
                              <span className="font-medium text-neutral-900 tabular-nums">{entry.dni || 'No indicado'}</span>
                            </div>
                            <div>
                              <span className="text-neutral-500">Titulación / Perfil:</span>{' '}
                              <span className="font-medium text-neutral-900">
                                {entry.candidate?.specialty ||
                                  readRawField(entry.log?.rawPayload, [
                                    '1ª Titulación: Estudios de Grado/Licenciatura',
                                    '1ª Titulación',
                                    'Titulación',
                                  ]) ||
                                  'No especificada'}
                              </span>
                            </div>
                            <div>
                              <span className="text-neutral-500">Teléfono:</span>{' '}
                              <span className="font-medium text-neutral-900 tabular-nums">
                                {entry.candidate?.phone ||
                                  entry.detailed?.personal?.telefono ||
                                  readRawField(entry.log?.rawPayload, ['Teléfono de contacto', 'Teléfono']) ||
                                  'No indicado'}
                              </span>
                            </div>
                            <div>
                              <span className="text-neutral-500">Localidad:</span>{' '}
                              <span className="font-medium text-neutral-900">
                                {entry.candidate?.city ||
                                  entry.detailed?.personal?.ciudad ||
                                  readRawField(entry.log?.rawPayload, ['Ciudad de residencia', 'Localidad']) ||
                                  'No indicada'}
                              </span>
                            </div>
                          </div>

                          {entry.colegios.length > 0 && (
                            <div className="mt-2 text-xs">
                              <span className="text-neutral-500">Centros seleccionados:</span>{' '}
                              <span className="font-medium text-neutral-900">
                                {entry.colegios.join(', ')}
                              </span>
                            </div>
                          )}
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>

          {entries.filter((e) =>
            filterMode === 'all'
              ? true
              : filterMode === 'correcto'
              ? e.validationStatus === 'correcto'
              : e.validationStatus !== 'correcto'
          ).length > 6 && (
            <div className="mt-2 flex items-center justify-between gap-3 border-t border-neutral-100 pt-3 text-sm">
              <button
                type="button"
                onClick={() => setShowExpandedLimit((v) => !v)}
                className="font-medium text-neutral-600 transition-colors hover:text-neutral-900"
              >
                {showExpandedLimit ? 'Mostrar solo las 6 últimas' : 'Mostrar las 20 últimas'}
              </button>
              <button
                type="button"
                onClick={onOpenGoogleFormsSettings}
                className="font-medium whitespace-nowrap text-brand-700 transition-colors hover:text-brand-800"
              >
                Historial completo en Ajustes
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
