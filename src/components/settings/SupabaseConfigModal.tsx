import React, { useState, useEffect } from 'react';
import {
  X,
  Database,
  CheckCircle2,
  AlertTriangle,
  Copy,
  ExternalLink,
  RefreshCw,
  Sparkles,
  KeyRound,
  FileCode2,
  Check
} from 'lucide-react';
import {
  getSupabaseConfig,
  setSupabaseConfig,
  clearSupabaseConfig,
  testSupabaseConnection,
  isSupabaseConfigured,
  sanitizeSupabaseUrl,
  sanitizeSupabaseKey
} from '../../services/supabase';

interface SupabaseConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConnectionSuccess?: () => void;
}

export const SupabaseConfigModal: React.FC<SupabaseConfigModalProps> = ({
  isOpen,
  onClose,
  onConnectionSuccess,
}) => {
  const [url, setUrl] = useState('');
  const [anonKey, setAnonKey] = useState('');
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    success: boolean;
    message: string;
    candidateCount?: number;
  } | null>(null);
  const [copiedSql, setCopiedSql] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);

  useEffect(() => {
    if (isOpen) {
      const config = getSupabaseConfig();
      setUrl(config.url);
      setAnonKey(config.anonKey);
      setTestResult(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSaveAndTest = async () => {
    if (!url.trim() || !anonKey.trim()) {
      setTestResult({
        success: false,
        message: 'Por favor, introduce tanto la URL del proyecto como la Anon Public Key de Supabase.',
      });
      return;
    }

    const cleanUrl = sanitizeSupabaseUrl(url);
    const cleanKey = sanitizeSupabaseKey(anonKey);

    setUrl(cleanUrl);
    setAnonKey(cleanKey);
    setSupabaseConfig(cleanUrl, cleanKey);
    setIsTesting(true);
    setTestResult(null);

    try {
      const result = await testSupabaseConnection();
      setTestResult(result);
      if (result.success && onConnectionSuccess) {
        onConnectionSuccess();
      }
    } catch (err: any) {
      setTestResult({
        success: false,
        message: `Error al conectar: ${err?.message || String(err)}`,
      });
    } finally {
      setIsTesting(false);
    }
  };

  const handleClear = () => {
    clearSupabaseConfig();
    setUrl('');
    setAnonKey('');
    setTestResult(null);
  };

  const handleCopySql = () => {
    const sqlText = `-- TABLAS SUPABASE PARA COLEGIOS CONSOLACIÓN
CREATE TABLE IF NOT EXISTS public.candidates (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT,
    specialty TEXT,
    department TEXT,
    stage TEXT DEFAULT 'revision',
    stage_label TEXT DEFAULT 'Revisión Curricular',
    source TEXT DEFAULT 'Portal Claustro',
    experience_years NUMERIC DEFAULT 0,
    education TEXT,
    bilingual_level TEXT,
    rating NUMERIC DEFAULT 4.5,
    applied_date TEXT,
    tags JSONB DEFAULT '[]'::jsonb,
    detailed JSONB DEFAULT '{}'::jsonb,
    raw_data JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_candidates_email ON public.candidates(email);
CREATE INDEX IF NOT EXISTS idx_candidates_name ON public.candidates(name);
CREATE INDEX IF NOT EXISTS idx_candidates_specialty ON public.candidates(specialty);
CREATE INDEX IF NOT EXISTS idx_candidates_department ON public.candidates(department);

CREATE TABLE IF NOT EXISTS public.schools (
    id TEXT PRIMARY KEY,
    codigo TEXT NOT NULL,
    nombre TEXT NOT NULL,
    ciudad TEXT NOT NULL,
    provincia TEXT NOT NULL,
    comunidad_autonoma TEXT,
    zona TEXT,
    direccion TEXT,
    telefono TEXT,
    tutor_rrhh_nombre TEXT,
    tutor_rrhh_email TEXT,
    etapas_impartidas JSONB DEFAULT '[]'::jsonb,
    drive_folder_url TEXT,
    total_docentes NUMERIC DEFAULT 0,
    activo BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.vacancies (
    id TEXT PRIMARY KEY,
    num_registro TEXT NOT NULL,
    fecha_registro TEXT,
    codigo_colegio TEXT,
    nombre_colegio TEXT,
    puesto_vacante TEXT NOT NULL,
    etapa TEXT,
    nombre_asignatura TEXT,
    requiere_master_habilitacion BOOLEAN DEFAULT TRUE,
    experiencia_minima NUMERIC DEFAULT 0,
    motivo_vacante TEXT,
    motivo_cobertura TEXT,
    canal_reclutamiento TEXT,
    estado_proceso TEXT DEFAULT 'Abierta',
    prioridad TEXT DEFAULT 'Media',
    responsable_seleccion TEXT,
    total_candidatos NUMERIC DEFAULT 0,
    plazas NUMERIC DEFAULT 1,
    publicada BOOLEAN DEFAULT TRUE,
    fecha_limite TEXT,
    observaciones TEXT,
    candidate_ids JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.admins (
    uid TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    display_name TEXT,
    photo_url TEXT,
    role TEXT DEFAULT 'admin',
    last_login TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO public.admins (uid, email, display_name, role)
VALUES
    ('admin_rhformulario', 'rhformulario@colegiosconsolacion.com', 'Sede Central · RRHH Formulario', 'admin'),
    ('admin_mjosecondomina', 'mjosecondomina@colegiosconsolacion.com', 'María José Condomina', 'admin'),
    ('admin_recursoshumanos', 'recursoshumanos@colegiosconsolacion.com', 'Equipo de Recursos Humanos', 'admin')
ON CONFLICT (email) DO UPDATE SET last_login = NOW();

ALTER TABLE public.candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.schools ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vacancies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all candidates" ON public.candidates FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all schools" ON public.schools FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all vacancies" ON public.vacancies FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all admins" ON public.admins FOR ALL USING (true) WITH CHECK (true);
`;

    navigator.clipboard.writeText(sqlText);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 3000);
  };

  const configured = isSupabaseConfigured();

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border border-neutral-200 animate-in fade-in zoom-in-95 duration-150 my-auto flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-start justify-between pb-4 border-b border-neutral-100 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white shadow-md shadow-emerald-500/20">
              <Database className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-xl sm:text-2xl font-black text-neutral-950 tracking-tight">
                  Conexión a Supabase (PostgreSQL)
                </h3>
                {configured ? (
                  <span className="text-[10px] font-black uppercase text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded border border-emerald-300">
                    Configurado
                  </span>
                ) : (
                  <span className="text-[10px] font-black uppercase text-amber-800 bg-amber-100 px-2 py-0.5 rounded border border-amber-300">
                    Pendiente de Claves
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-neutral-600 mt-0.5 font-medium">
                Base de datos PostgreSQL sin límites de lecturas ni cuotas diarias.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-neutral-400 hover:text-neutral-700 rounded-xl hover:bg-neutral-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto py-5 space-y-6 pr-1">
          {/* Step Guide */}
          <div className="bg-neutral-50 rounded-2xl p-4 border border-neutral-200 space-y-3">
            <h4 className="text-xs font-black uppercase tracking-wider text-neutral-700 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-600" />
              <span>Pasos rápidos para conectar tu proyecto:</span>
            </h4>
            <ol className="text-xs text-neutral-600 space-y-2 list-decimal list-inside leading-relaxed font-medium">
              <li>
                Entra en{' '}
                <a
                  href="https://supabase.com/dashboard"
                  target="_blank"
                  rel="noreferrer"
                  className="font-bold text-emerald-700 underline inline-flex items-center gap-0.5"
                >
                  supabase.com <ExternalLink className="w-3 h-3" />
                </a>{' '}
                y crea un nuevo proyecto gratuito.
              </li>
              <li>
                En el menú lateral de Supabase, entra en <strong>SQL Editor</strong>, pulsa <strong>New query</strong>,
                pega el script de tablas y pulsa <strong>Run</strong>.
              </li>
              <li>
                En <strong>Project Settings -&gt; API</strong>, copia tu <strong>Project URL</strong> y tu{' '}
                <strong>anon public key</strong> y pégalas aquí abajo.
              </li>
            </ol>

            {/* Quick Copy SQL Button */}
            <div className="pt-1">
              <button
                type="button"
                onClick={handleCopySql}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-neutral-300 hover:border-emerald-600 text-neutral-800 text-xs font-bold transition-all shadow-xs cursor-pointer active:scale-98"
              >
                {copiedSql ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-600" />
                    <span className="text-emerald-700 font-black">¡Script SQL Copiado al Portapapeles!</span>
                  </>
                ) : (
                  <>
                    <FileCode2 className="w-4 h-4 text-emerald-600" />
                    <span>Copiar Script SQL Completo (tablas, índices y admins)</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Form Fields */}
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-black uppercase tracking-wider text-neutral-700 mb-1.5">
                Project URL (Supabase)
              </label>
              <input
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                onBlur={() => {
                  if (url.trim()) {
                    const cleaned = sanitizeSupabaseUrl(url);
                    if (cleaned !== url) setUrl(cleaned);
                  }
                }}
                placeholder="https://abcdefghijklm.supabase.co"
                className="w-full px-4 py-3 rounded-xl border-2 border-neutral-200 focus:outline-none focus:border-emerald-600 text-xs sm:text-sm font-mono text-neutral-900 bg-white"
              />
              {url.trim() && sanitizeSupabaseUrl(url) !== url.trim() && (
                <p className="text-[11px] text-emerald-700 font-semibold mt-1">
                  ✓ Se normalizará a: <code className="bg-emerald-50 px-1 py-0.5 rounded font-mono">{sanitizeSupabaseUrl(url)}</code>
                </p>
              )}
              <p className="text-[11px] text-neutral-500 mt-1">
                La URL de tu proyecto en Supabase (ej. <code>https://xyz.supabase.co</code>, sin /rest/v1 ni subdirectorios).
              </p>
            </div>

            <div>
              <label className="block text-xs font-black uppercase tracking-wider text-neutral-700 mb-1.5">
                Anon Public Key (API Key pública)
              </label>
              <textarea
                rows={3}
                value={anonKey}
                onChange={(e) => setAnonKey(e.target.value)}
                placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                className="w-full px-4 py-2.5 rounded-xl border-2 border-neutral-200 focus:outline-none focus:border-emerald-600 text-xs font-mono text-neutral-900 bg-white resize-none"
              />
              <p className="text-[11px] text-neutral-500 mt-1">
                Clave pública segura para el cliente web (en Project Settings &gt; API &gt; anon public).
              </p>
            </div>
          </div>

          {/* Test Connection Result Box */}
          {testResult && (
            <div
              className={`p-4 rounded-2xl border text-xs flex items-start gap-3 animate-in fade-in duration-200 ${
                testResult.success
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                  : 'bg-rose-50 border-rose-300 text-rose-900'
              }`}
            >
              {testResult.success ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              )}
              <div className="flex-1">
                <p className="font-bold text-sm">
                  {testResult.success ? 'Conexión Establecida' : 'Error al conectar con Supabase'}
                </p>
                <p className="mt-0.5 text-xs opacity-90 leading-relaxed">{testResult.message}</p>
                {testResult.candidateCount !== undefined && (
                  <p className="mt-1 font-mono font-bold">
                    Registros detectados en tabla candidates: {testResult.candidateCount.toLocaleString()}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="pt-4 border-t border-neutral-100 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div>
            {configured && (
              <button
                type="button"
                onClick={handleClear}
                className="text-xs text-rose-600 hover:text-rose-800 font-bold underline cursor-pointer"
              >
                Desconectar / Limpiar credenciales
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-neutral-300 hover:bg-neutral-100 text-neutral-700 font-bold text-xs transition-colors cursor-pointer"
            >
              Cerrar
            </button>
            <button
              type="button"
              onClick={handleSaveAndTest}
              disabled={isTesting}
              className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs sm:text-sm shadow-md shadow-emerald-600/20 transition-all flex items-center gap-2 cursor-pointer active:scale-98 disabled:opacity-50"
            >
              {isTesting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin text-white" />
                  <span>Verificando conexión PostgreSQL...</span>
                </>
              ) : (
                <>
                  <KeyRound className="w-4 h-4 text-amber-300" />
                  <span>Guardar y Probar Conexión</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
