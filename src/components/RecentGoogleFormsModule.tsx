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
import { Candidate, CandidateDetailed, GoogleFormSyncLog, ThemeConfig } from '../types';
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
    const extraMissing = missingCore.length > 0 ? ` · Falta: ${missingCore.join(', ')}` : '';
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
    validationReason: hasCv
      ? 'Guardado en Supabase con ficha completa y CV adjunto.'
      : 'Guardado en Supabase con datos obligatorios completos (sin CV adjunto).',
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

      // 2. Obtener token directo de Google Forms (sin Firebase) o reutilizar el de sesión en memoria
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

  return (
    <section
      aria-label="Últimos formularios registrados de Google Forms"
      className="bg-gradient-to-br from-sky-50/70 via-white to-cyan-50/45 rounded-3xl p-6 sm:p-7 border border-sky-200/80 mb-8"
    >
      {/* Cabecera */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-sky-100/90">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h3 className="text-lg sm:text-xl font-bold text-neutral-950 tracking-tight">
              Últimos Formularios Registrados (Google Forms)
            </h3>
            {!isLoadingLogs && entries.length > 0 && (
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                  counts.incidencias === 0 ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {counts.incidencias === 0 ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Todo correcto</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span className="tabular-nums">
                      {counts.incidencias} {counts.incidencias === 1 ? 'incidencia detectada' : 'incidencias detectadas'}
                    </span>
                  </>
                )}
              </span>
            )}
          </div>

          <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs sm:text-sm text-neutral-500 mt-1 tabular-nums">
            <span>{counts.total} registrados</span>
            <span aria-hidden="true">·</span>
            <span className="text-emerald-700 font-medium">{counts.correctos} correctos</span>
            {counts.revisar > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-700 font-medium">{counts.revisar} por revisar</span>
              </>
            )}
            {counts.errores > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-rose-700 font-medium">{counts.errores} con error</span>
              </>
            )}
            {googleSettings.ultimaSincronizacion && (
              <>
                <span aria-hidden="true">·</span>
                <span>Última comprobación: {googleSettings.ultimaSincronizacion}</span>
              </>
            )}
          </div>
        </div>

        {/* Controles */}
        <div className="flex items-center flex-wrap gap-2.5 shrink-0">
          <div className="flex items-center gap-1 p-1 bg-neutral-100 rounded-xl">
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filterMode === 'all'
                  ? 'bg-white text-neutral-950 shadow-2xs'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              Todos ({counts.total})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('correcto')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filterMode === 'correcto'
                  ? 'bg-white text-emerald-800 shadow-2xs'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              Correctos ({counts.correctos})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('issues')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filterMode === 'issues'
                  ? 'bg-white text-amber-800 shadow-2xs'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              Incidencias ({counts.incidencias})
            </button>
          </div>

          <button
            type="button"
            onClick={handleSyncOrConnect}
            disabled={isSyncing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>
              {isSyncing
                ? 'Comprobando...'
                : googleToken
                ? 'Comprobar ahora'
                : 'Conectar y comprobar'}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenGoogleFormsSettings}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-neutral-200 hover:bg-neutral-50 text-neutral-700 hover:text-neutral-950 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span>Configurar</span>
          </button>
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
        <div className="mt-5 py-10 px-6 text-center bg-neutral-50/70 border border-neutral-200/70 rounded-2xl">
          <FileText className="w-9 h-9 text-neutral-400 mx-auto mb-2.5" />
          <p className="text-sm font-bold text-neutral-800">
            Aún no hay formularios de Google Forms registrados
          </p>
          <p className="text-xs text-neutral-500 mt-1 max-w-md mx-auto">
            Pulsa «Comprobar ahora» para traer las respuestas recientes desde Google Forms o revisa el script instantáneo en Ajustes.
          </p>
          <div className="mt-4 flex items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={handleSyncOrConnect}
              disabled={isSyncing}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>Comprobar Google Forms</span>
            </button>
            <button
              type="button"
              onClick={onOpenGoogleFormsSettings}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-700 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Ver configuración</span>
            </button>
          </div>
        </div>
      ) : filteredEntries.length === 0 ? (
        <div className="mt-5 py-8 px-6 text-center bg-neutral-50/70 border border-neutral-200/70 rounded-2xl">
          <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto mb-2" />
          <p className="text-sm font-semibold text-neutral-800">
            {filterMode === 'issues'
              ? 'No hay incidencias en los formularios registrados'
              : 'No hay registros que coincidan con el filtro'}
          </p>
        </div>
      ) : (
        <div className="mt-5 overflow-x-auto rounded-2xl bg-white/85 border border-sky-100/80 p-3 sm:p-4">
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
                  <span aria-hidden="true" className="text-neutral-300">·</span>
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
                <th className="py-2.5 px-3">Etapa y centros</th>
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
                        <div className="font-mono text-xs font-semibold text-neutral-900 tabular-nums">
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
                        <div className="text-xs text-neutral-500 truncate mt-0.5 tabular-nums">
                          <span>{entry.dni || 'Sin DNI'}</span>
                          <span aria-hidden="true"> · </span>
                          <span>{entry.email || 'Sin email'}</span>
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
                        <p className="text-xs text-neutral-600 mt-0.5 leading-snug max-w-[300px]">
                          {entry.validationReason}
                        </p>
                        <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 mt-1 text-[11px] text-neutral-500">
                          {entry.checks.map((chk) => (
                            <span
                              key={chk.key}
                              className={
                                chk.ok
                                  ? 'text-emerald-700 font-medium'
                                  : chk.optional
                                  ? 'text-neutral-400'
                                  : 'text-rose-600 font-semibold'
                              }
                            >
                              {chk.ok ? '✓' : '✕'} {chk.label}
                            </span>
                          ))}
                        </div>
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
                            <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-neutral-600">
                              <span className="font-semibold text-neutral-900">Detalle del envío</span>
                              {entry.log?.responseId && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono">Respuesta: {entry.log.responseId}</span>
                                </>
                              )}
                              {entry.log?.syncedAt && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="tabular-nums">
                                    Sincronizado: {formatShortDateEs(entry.log.syncedAt)}
                                  </span>
                                </>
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

                          <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-xs">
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
            <div className="mt-3 pt-3 border-t border-neutral-100 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setShowExpandedLimit((v) => !v)}
                className="text-xs font-semibold text-neutral-700 hover:text-neutral-950 transition-colors cursor-pointer"
              >
                {showExpandedLimit ? 'Mostrar los 6 más recientes' : 'Ver hasta los 20 últimos registros'}
              </button>
              <button
                type="button"
                onClick={onOpenGoogleFormsSettings}
                className="text-xs font-semibold text-brand-700 hover:text-brand-900 transition-colors cursor-pointer"
              >
                Ver historial completo en Ajustes
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
