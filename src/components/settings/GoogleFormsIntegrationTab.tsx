import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cloud,
  Code2,
  Copy,
  Database,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  RefreshCw,
  RotateCw,
  Save,
  Search,
  Send,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { Candidate, CandidateDetailed, GoogleFormSyncLog } from '../../types';
import { GoogleIntegrationSettings } from '../../data/settingsMock';
import { useAuth } from '../../context/AuthContext';
import {
  buildGoogleFormsAppsScript,
  getSupabaseConfig,
} from '../../services/supabase';
import {
  fetchGoogleFormSyncLogs,
  saveGoogleFormsSettingsRemote,
  subscribeGoogleFormSyncLogs,
} from '../../services/supabaseData';
import {
  DEFAULT_GOOGLE_FORM_EDIT_URL,
  extractGoogleFormId,
  retrySyncLogToSupabase,
  syncGoogleFormToSupabase,
} from '../../services/googleFormsSync';
import { GoogleDriveModule } from './GoogleDriveModule';

interface GoogleFormsIntegrationTabProps {
  googleSettings: GoogleIntegrationSettings;
  setGoogleSettings: React.Dispatch<React.SetStateAction<GoogleIntegrationSettings>>;
  candidates?: Candidate[];
  candidateDetailedMap?: Record<string, CandidateDetailed>;
  onCandidateUpdated?: (candidate: Candidate, detailed: CandidateDetailed) => Promise<void>;
  showToast: (msg: string) => void;
  onOpenPreview: () => void;
}

const MIGRATION_SQL_SNIPPET = `CREATE TABLE IF NOT EXISTS public.google_form_sync_logs (
    id TEXT PRIMARY KEY,
    form_id TEXT NOT NULL,
    response_id TEXT,
    candidate_id TEXT,
    candidate_name TEXT,
    candidate_email TEXT,
    submitted_at TIMESTAMPTZ,
    synced_at TIMESTAMPTZ DEFAULT NOW(),
    origin TEXT NOT NULL DEFAULT 'google_forms_api',
    status TEXT NOT NULL CHECK (status IN ('success', 'error')),
    error_message TEXT,
    error_details JSONB DEFAULT '{}'::jsonb,
    raw_payload JSONB DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_gforms_logs_submitted_desc ON public.google_form_sync_logs(submitted_at DESC NULLS LAST, synced_at DESC);
CREATE INDEX IF NOT EXISTS idx_gforms_logs_status ON public.google_form_sync_logs(status);
ALTER TABLE public.google_form_sync_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Solo personas autorizadas" ON public.google_form_sync_logs;
CREATE POLICY "Solo personas autorizadas" ON public.google_form_sync_logs FOR ALL TO authenticated
    USING ((SELECT public.tiene_acceso())) WITH CHECK ((SELECT public.tiene_acceso()));
REVOKE ALL ON public.google_form_sync_logs FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.google_form_sync_logs TO authenticated;`;

function formatDateTimeEs(iso?: string): string {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString('es-ES', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function originLabel(origin: GoogleFormSyncLog['origin']): string {
  if (origin === 'apps_script_push') return 'Push Instantáneo (Google Form)';
  if (origin === 'manual_sync') return 'Revisión Manual';
  return 'API Google Forms';
}

export const GoogleFormsIntegrationTab: React.FC<GoogleFormsIntegrationTabProps> = ({
  googleSettings,
  setGoogleSettings,
  candidates = [],
  candidateDetailedMap = {},
  onCandidateUpdated,
  showToast,
  onOpenPreview,
}) => {
  const { workspaceToken, connectWorkspace } = useAuth();
  const [logs, setLogs] = useState<GoogleFormSyncLog[]>([]);
  const [logsMissingTable, setLogsMissingTable] = useState(false);
  const [logsError, setLogsError] = useState<string | undefined>(undefined);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [retryingLogId, setRetryingLogId] = useState<string | null>(null);
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);
  const [logFilter, setLogFilter] = useState<'all' | 'success' | 'error'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [activeCodeTab, setActiveCodeTab] = useState<'appscript' | 'sql'>('appscript');
  const [isScriptOpen, setIsScriptOpen] = useState(false);
  const [isSavingLinks, setIsSavingLinks] = useState(false);

  useEffect(() => {
    const unsub = subscribeGoogleFormSyncLogs((res) => {
      setLogs(res.logs);
      setLogsMissingTable(res.missingTable);
      setLogsError(res.missingTable ? undefined : res.error);
    });

    const handleSyncUpdated = async () => {
      const res = await fetchGoogleFormSyncLogs(150);
      setLogs(res.logs);
      setLogsMissingTable(res.missingTable);
      setLogsError(res.missingTable ? undefined : res.error);
    };

    window.addEventListener('google_form_sync_updated', handleSyncUpdated);
    return () => {
      unsub();
      window.removeEventListener('google_form_sync_updated', handleSyncUpdated);
    };
  }, []);

  const formId = useMemo(
    () => extractGoogleFormId(googleSettings.googleFormUrl || googleSettings.googleFormId),
    [googleSettings.googleFormUrl, googleSettings.googleFormId]
  );

  const supabaseConfig = getSupabaseConfig();
  const generatedAppsScript = useMemo(
    () => buildGoogleFormsAppsScript(supabaseConfig.url, supabaseConfig.anonKey, formId),
    [supabaseConfig.url, supabaseConfig.anonKey, formId]
  );

  const successCount = useMemo(() => logs.filter((l) => l.status === 'success').length, [logs]);
  const errorCount = useMemo(() => logs.filter((l) => l.status === 'error').length, [logs]);
  const hasPushLogs = useMemo(() => logs.some((l) => l.origin === 'apps_script_push'), [logs]);

  const filteredLogs = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return [...logs]
      .sort((a, b) => {
        const tA = new Date(a.submittedAt || a.syncedAt || 0).getTime();
        const tB = new Date(b.submittedAt || b.syncedAt || 0).getTime();
        return tB - tA;
      })
      .filter((log) => {
        if (logFilter !== 'all' && log.status !== logFilter) return false;
        if (!q) return true;
        return (
          (log.candidateName || '').toLowerCase().includes(q) ||
          (log.candidateEmail || '').toLowerCase().includes(q) ||
          (log.responseId || '').toLowerCase().includes(q) ||
          (log.errorMessage || '').toLowerCase().includes(q)
        );
      });
  }, [logs, logFilter, searchTerm]);

  const copyText = (text: string, label: string) => {
    navigator.clipboard?.writeText(text);
    showToast(`${label} copiado al portapapeles.`);
  };

  const runManualReview = async (token: string, fullSync: boolean) => {
    setIsSyncing(true);
    try {
      const result = await syncGoogleFormToSupabase({
        accessToken: token,
        settings: googleSettings,
        fullSync,
        origin: 'manual_sync',
      });
      setGoogleSettings(result.updatedSettings);
      setLogsMissingTable(result.logsMissingTable);
      if (result.errorCount > 0) {
        showToast(
          `Revisión completada con ${result.errorCount} error(es). Revisa el "Registro de Errores".`
        );
      } else if (result.newlySyncedCount > 0) {
        const mergedMsg =
          result.mergedDuplicatesCount && result.mergedDuplicatesCount > 0
            ? ` (${result.mergedDuplicatesCount} actualizadas/fusionadas por DNI o Email sin duplicar)`
            : '';
        showToast(
          `Sincronizada(s) ${result.newlySyncedCount} respuesta(s) pendiente(s) directamente en Supabase${mergedMsg}.`
        );
      } else {
        showToast('Todo al día: no faltaba ninguna respuesta por pasar a Supabase.');
      }
    } catch (err: any) {
      showToast(err?.message || 'Error al revisar cambios en Google Forms.');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleConnectAndReview = async () => {
    setIsConnecting(true);
    try {
      const token = await connectWorkspace();
      if (token) {
        showToast('Google Workspace conectado. Revisando formulario y enlace de Excel...');
        await runManualReview(token, false);
      }
    } catch (err: any) {
      showToast(err?.message || 'No se pudo conectar con Google Workspace.');
    } finally {
      setIsConnecting(false);
    }
  };

  const handleSaveSettings = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIsSavingLinks(true);
    try {
      const cleanFormId = extractGoogleFormId(googleSettings.googleFormUrl);
      const updated: GoogleIntegrationSettings = {
        ...googleSettings,
        googleFormId: cleanFormId,
        googleFormUrl: googleSettings.googleFormUrl.trim() || DEFAULT_GOOGLE_FORM_EDIT_URL,
        linkedSheetUrl: googleSettings.linkedSheetUrl.trim(),
      };
      await saveGoogleFormsSettingsRemote(updated);
      setGoogleSettings(updated);
      showToast('Enlaces de Google Forms y Excel vinculado guardados en Supabase.');
    } catch (err: any) {
      showToast(err?.message || 'No se pudieron guardar los enlaces en Supabase.');
    } finally {
      setIsSavingLinks(false);
    }
  };

  const handleRetryErrorLog = async (log: GoogleFormSyncLog) => {
    setRetryingLogId(log.id);
    try {
      await retrySyncLogToSupabase(log);
      showToast(`Candidato "${log.candidateName || log.responseId}" reenviado correctamente a Supabase.`);
    } catch (err: any) {
      showToast(`Reintento fallido: ${err?.message || 'Error desconocido'}`);
    } finally {
      setRetryingLogId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Cabecera: Push Instantáneo (sin polling) + Botón de Revisión bajo demanda */}
      <div className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-sky-50 border border-sky-200 text-sky-700 flex items-center justify-center shrink-0">
            <Cloud className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base sm:text-lg font-bold text-neutral-950">
                Google Forms → Supabase (Push Instantáneo)
              </h3>
              <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-lg inline-flex items-center gap-1.5">
                <Send className="w-3 h-3" />
                <span>{hasPushLogs ? 'Push Instantáneo Activo' : 'Push Directo (Sin Sondeos)'}</span>
              </span>
            </div>
            <p className="text-xs sm:text-sm text-neutral-500 mt-0.5">
              Cada envío en Google Forms empuja los datos al instante directamente a Supabase. Además puedes pulsar el botón para revisar cambios no sincronizados.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap shrink-0">
          {!workspaceToken ? (
            <button
              type="button"
              onClick={handleConnectAndReview}
              disabled={isConnecting || isSyncing}
              className="gsi-material-button"
            >
              <div className="gsi-material-button-content-wrapper">
                <div className="gsi-material-button-icon">
                  <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" style={{ display: 'block' }}>
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                  </svg>
                </div>
                <span className="gsi-material-button-contents">
                  {isConnecting || isSyncing ? 'Revisando...' : 'Conectar y Revisar Cambios'}
                </span>
              </div>
            </button>
          ) : (
            <>
              <span className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 rounded-xl inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Google Conectado</span>
              </span>
              <button
                type="button"
                onClick={() => runManualReview(workspaceToken, false)}
                disabled={isSyncing}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-sky-700 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>Revisar Pendientes</span>
              </button>
              <button
                type="button"
                onClick={() => runManualReview(workspaceToken, true)}
                disabled={isSyncing}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
              >
                <Database className="w-3.5 h-3.5" />
                <span>{isSyncing ? 'Sincronizando...' : 'Re-sincronizar Todo'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Aviso si falta ejecutar la migración SQL en Supabase */}
      {logsMissingTable && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-sm font-bold text-amber-950">
                Migración pendiente en Supabase: tabla <code className="font-mono">google_form_sync_logs</code>
              </h4>
              <p className="text-xs text-amber-900 mt-0.5">
                Ejecuta el script SQL en el SQL Editor de Supabase para guardar y ver aquí cada envío instantáneo y sus posibles errores.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => copyText(MIGRATION_SQL_SNIPPET, 'SQL de migración Supabase')}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer shrink-0"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Copiar SQL de Migración</span>
          </button>
        </div>
      )}

      {/* 1. LINK DEL GOOGLE FORMS + 2. LINK AL EXCEL VINCULADO */}
      <form onSubmit={handleSaveSettings} className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-2xs space-y-3 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-sm font-bold text-neutral-900 flex items-center gap-2">
                <FileText className="w-4 h-4 text-purple-600" />
                <span>1. Link del Google Forms</span>
              </span>
              <span className="text-2xs font-mono text-purple-800 bg-purple-50 px-2 py-0.5 rounded-lg border border-purple-200">
                ID: {formId.slice(0, 14)}…
              </span>
            </div>

            <input
              type="url"
              value={googleSettings.googleFormUrl}
              onChange={(e) => setGoogleSettings({ ...googleSettings, googleFormUrl: e.target.value })}
              placeholder={DEFAULT_GOOGLE_FORM_EDIT_URL}
              className="w-full px-3.5 py-2.5 font-mono text-xs rounded-xl border border-neutral-200 bg-neutral-50 text-neutral-900 focus:outline-none focus:border-purple-600 select-all"
            />

            {googleSettings.googleFormResponderUrl && (
              <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-purple-50/70 border border-purple-100 text-xs">
                <span className="text-purple-900 font-medium truncate">
                  Enlace público aspirantes: <span className="font-mono">{googleSettings.googleFormResponderUrl}</span>
                </span>
                <button
                  type="button"
                  onClick={() => copyText(googleSettings.googleFormResponderUrl, 'Enlace público del formulario')}
                  className="text-purple-700 hover:text-purple-900 font-semibold shrink-0 cursor-pointer"
                >
                  Copiar
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap pt-1">
            <button
              type="button"
              onClick={() => copyText(googleSettings.googleFormUrl, 'Link del Google Forms')}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-semibold cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Copiar link</span>
            </button>
            <a
              href={googleSettings.googleFormUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Abrir Google Forms</span>
            </a>
            <button
              type="button"
              onClick={onOpenPreview}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-900 border border-purple-200 text-xs font-semibold cursor-pointer"
            >
              <span>Vista Previa</span>
            </button>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-2xs space-y-3 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-sm font-bold text-neutral-900 flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                <span>2. Link al Excel vinculado al Google Forms</span>
              </span>
              {googleSettings.linkedSheetId ? (
                <span className="text-2xs font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-200">
                  Detectado automáticamente
                </span>
              ) : (
                <span className="text-2xs font-medium text-neutral-600 bg-neutral-100 px-2 py-0.5 rounded-lg border border-neutral-200">
                  Pulsa «Conectar» o pega el enlace
                </span>
              )}
            </div>

            <input
              type="url"
              value={googleSettings.linkedSheetUrl}
              onChange={(e) => setGoogleSettings({ ...googleSettings, linkedSheetUrl: e.target.value })}
              placeholder="https://docs.google.com/spreadsheets/d/..."
              className="w-full px-3.5 py-2.5 font-mono text-xs rounded-xl border border-neutral-200 bg-neutral-50 text-neutral-900 focus:outline-none focus:border-emerald-600 select-all"
            />
          </div>

          <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                disabled={!googleSettings.linkedSheetUrl}
                onClick={() => copyText(googleSettings.linkedSheetUrl, 'Link al Excel vinculado')}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 disabled:bg-neutral-300 text-white text-xs font-semibold cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copiar link</span>
              </button>
              {googleSettings.linkedSheetUrl && (
                <a
                  href={googleSettings.linkedSheetUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Abrir Excel vinculado</span>
                </a>
              )}
            </div>

            <button
              type="submit"
              disabled={isSavingLinks}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isSavingLinks ? 'Guardando...' : 'Guardar Enlaces'}</span>
            </button>
          </div>
        </div>
      </form>

      {/* MÓDULO DE GOOGLE DRIVE: CARPETA RAÍZ Y CARPETAS DE CANDIDATOS POR APELLIDOS */}
      <GoogleDriveModule
        googleSettings={googleSettings}
        setGoogleSettings={setGoogleSettings}
        candidates={candidates}
        candidateDetailedMap={candidateDetailedMap}
        onCandidateUpdated={onCandidateUpdated}
        showToast={showToast}
      />

      {/* ACTIVACIÓN DEL PUSH INSTANTÁNEO EN EL FORMULARIO (1 ÚNICA VEZ) */}
      <div className="bg-white rounded-2xl border border-indigo-200 shadow-2xs overflow-hidden">
        <button
          type="button"
          onClick={() => setIsScriptOpen((prev) => !prev)}
          className="w-full p-5 flex items-center justify-between gap-4 text-left bg-indigo-50/50 hover:bg-indigo-50 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <Send className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-sm sm:text-base font-bold text-neutral-950">
                Push Instantáneo Automático (Al enviarse el Google Form → Supabase al momento)
              </h4>
              <p className="text-xs text-neutral-600 mt-0.5">
                Se ejecuta en los servidores de Google en cuanto un candidato pulsa Enviar (0 consultas periódicas, funciona aunque la app esté cerrada).
              </p>
            </div>
          </div>
          {isScriptOpen ? <ChevronUp className="w-5 h-5 text-indigo-700 shrink-0" /> : <ChevronDown className="w-5 h-5 text-indigo-700 shrink-0" />}
        </button>

        {isScriptOpen && (
          <div className="p-5 border-t border-indigo-100 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200">
                <span className="font-bold text-indigo-700 block mb-1">Paso 1 · Abre Apps Script en tu Form</span>
                <p className="text-neutral-600">
                  En tu Google Form, arriba a la derecha haz clic en <strong>⋮ → Editor de secuencias de comandos</strong>.
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200">
                <span className="font-bold text-indigo-700 block mb-1">Paso 2 · Pega el script con tu Supabase</span>
                <p className="text-neutral-600">
                  Copia el código inferior (ya incluye tu URL de Supabase) y pulsa <strong>Guardar</strong>. Después, en el engranaje <strong>Configuración del proyecto → Propiedades del script</strong>, añade <code className="font-mono">SUPABASE_CLAVE_SECRETA</code> con la clave secreta de Supabase.
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200">
                <span className="font-bold text-indigo-700 block mb-1">Paso 3 · Crea el Activador</span>
                <p className="text-neutral-600">
                  En el reloj (<strong>Activadores</strong>) → <strong>+ Añadir activador</strong>: función <code className="font-mono">onFormSubmitRealtime</code>, evento <strong>Al enviarse el formulario</strong>.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="inline-flex rounded-xl border border-neutral-200 bg-neutral-50 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setActiveCodeTab('appscript')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
                    activeCodeTab === 'appscript' ? 'bg-white text-indigo-900 shadow-2xs' : 'text-neutral-600'
                  }`}
                >
                  <Code2 className="w-3.5 h-3.5" />
                  <span>Código Google Apps Script (Push)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveCodeTab('sql')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
                    activeCodeTab === 'sql' ? 'bg-white text-emerald-900 shadow-2xs' : 'text-neutral-600'
                  }`}
                >
                  <Database className="w-3.5 h-3.5" />
                  <span>SQL Migración Supabase</span>
                </button>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <a
                  href={googleSettings.googleFormUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-900 text-xs font-semibold"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Abrir Form para pegar</span>
                </a>
                <button
                  type="button"
                  onClick={() =>
                    copyText(
                      activeCodeTab === 'appscript' ? generatedAppsScript : MIGRATION_SQL_SNIPPET,
                      activeCodeTab === 'appscript' ? 'Código Push Apps Script' : 'SQL de Migración'
                    )
                  }
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-semibold cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{activeCodeTab === 'appscript' ? 'Copiar Apps Script' : 'Copiar SQL'}</span>
                </button>
              </div>
            </div>

            <pre className="p-4 rounded-xl bg-neutral-950 text-neutral-200 font-mono text-2xs overflow-x-auto max-h-64 border border-neutral-800">
              {activeCodeTab === 'appscript' ? generatedAppsScript : MIGRATION_SQL_SNIPPET}
            </pre>
          </div>
        )}
      </div>

      {/* 3. REGISTROS RECIENTES EN ORDEN DECRECIENTE Y 4. REGISTRO DE ERRORES */}
      <div className="bg-white rounded-2xl border border-neutral-200 shadow-2xs overflow-hidden">
        <div className="p-5 border-b border-neutral-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h4 className="text-sm sm:text-base font-bold text-neutral-950 flex items-center gap-2">
                <Database className="w-4 h-4 text-sky-600" />
                <span>3. Registros Recientes (Orden Decreciente) y Estado en Supabase</span>
              </h4>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 tabular-nums">
                {successCount} correctos en Supabase
              </span>
              <span
                className={`text-xs font-semibold px-2.5 py-0.5 rounded-lg border tabular-nums ${
                  errorCount > 0
                    ? 'bg-rose-50 text-rose-800 border-rose-200'
                    : 'bg-neutral-50 text-neutral-600 border-neutral-200'
                }`}
              >
                {errorCount} errores
              </span>
            </div>
            <p className="text-xs text-neutral-500 mt-1">
              Ordenados del envío más reciente al más antiguo. Verifica en tiempo real qué candidaturas entraron en Supabase y revisa o reintenta errores.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar aspirante, email o error..."
                className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-neutral-200 bg-neutral-50 focus:outline-none focus:border-sky-600 w-52"
              />
            </div>

            <div className="inline-flex rounded-xl border border-neutral-200 bg-neutral-50 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setLogFilter('all')}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
                  logFilter === 'all' ? 'bg-white text-neutral-950 shadow-2xs' : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                Todos ({logs.length})
              </button>
              <button
                type="button"
                onClick={() => setLogFilter('success')}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
                  logFilter === 'success' ? 'bg-emerald-600 text-white' : 'text-neutral-600 hover:text-emerald-700'
                }`}
              >
                Correctos ({successCount})
              </button>
              <button
                type="button"
                onClick={() => setLogFilter('error')}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
                  logFilter === 'error' ? 'bg-rose-600 text-white' : 'text-rose-700 hover:bg-rose-50'
                }`}
              >
                Registro de Errores ({errorCount})
              </button>
            </div>
          </div>
        </div>

        {logsError && (
          <div className="px-5 py-3 bg-rose-50 border-b border-rose-200 text-xs text-rose-800 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Error leyendo registros de Supabase: {logsError}</span>
          </div>
        )}

        <div className="overflow-x-auto">
          {filteredLogs.length === 0 ? (
            <div className="py-12 px-6 text-center space-y-2">
              <Database className="w-8 h-8 text-neutral-300 mx-auto" />
              <p className="text-sm font-semibold text-neutral-700">
                {logFilter === 'error'
                  ? 'No hay errores registrados al pasar a Supabase.'
                  : 'Aún no hay registros recibidos desde Google Forms.'}
              </p>
              <p className="text-xs text-neutral-500 max-w-md mx-auto">
                Cada nueva respuesta enviada en Google Forms aparecerá aquí al instante gracias al Push directo, o puedes pulsar «Conectar y Revisar Cambios» arriba para traer respuestas anteriores.
              </p>
            </div>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-neutral-50 text-neutral-600 font-semibold border-b border-neutral-200">
                  <th className="py-3 px-4">Fecha Envío Form ↓</th>
                  <th className="py-3 px-4">Candidato / Email</th>
                  <th className="py-3 px-4">Origen</th>
                  <th className="py-3 px-4">Estado en Supabase</th>
                  <th className="py-3 px-4">Detalle / Error</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {filteredLogs.map((log) => {
                  const isExpanded = expandedLogId === log.id;
                  const isErr = log.status === 'error';
                  return (
                    <React.Fragment key={log.id}>
                      <tr className={isErr ? 'bg-rose-50/40 hover:bg-rose-50/70' : 'hover:bg-neutral-50/70'}>
                        <td className="py-3 px-4 font-mono text-neutral-800 whitespace-nowrap tabular-nums">
                          {formatDateTimeEs(log.submittedAt)}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-neutral-950">{log.candidateName || 'Sin nombre'}</div>
                          <div className="text-2xs text-neutral-500 font-mono">
                            {log.candidateEmail || log.responseId || log.id}
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-neutral-600">
                          {originLabel(log.origin)}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {isErr ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-rose-100 text-rose-900 border border-rose-300 font-semibold">
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Error en Supabase</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Guardado en Supabase</span>
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 max-w-xs">
                          {isErr ? (
                            <span className="text-rose-800 font-medium line-clamp-2" title={log.errorMessage}>
                              {log.errorMessage || 'Error no especificado'}
                            </span>
                          ) : (
                            <span className="text-neutral-500 font-mono">
                              ID: {log.candidateId || '—'} · Sync: {formatDateTimeEs(log.syncedAt)}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {isErr && (
                              <button
                                type="button"
                                onClick={() => handleRetryErrorLog(log)}
                                disabled={retryingLogId === log.id}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold cursor-pointer disabled:opacity-50"
                              >
                                <RotateCw className={`w-3 h-3 ${retryingLogId === log.id ? 'animate-spin' : ''}`} />
                                <span>Reintentar</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setExpandedLogId(isExpanded ? null : log.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-700 font-semibold cursor-pointer"
                            >
                              {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                              <span>Datos</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr className="bg-neutral-950 text-neutral-200">
                          <td colSpan={6} className="p-4">
                            <div className="space-y-2">
                              {isErr && log.errorMessage && (
                                <div className="p-2.5 rounded-lg bg-rose-950/70 border border-rose-700 text-rose-200 font-mono text-xs">
                                  <strong>Error exacto:</strong> {log.errorMessage}
                                </div>
                              )}
                              <div className="text-2xs font-semibold text-neutral-400">
                                Respuesta recibida desde Google Forms ({log.responseId || log.id}):
                              </div>
                              <pre className="text-2xs font-mono overflow-x-auto max-h-56 text-emerald-300">
                                {JSON.stringify(log.rawPayload || {}, null, 2)}
                              </pre>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
