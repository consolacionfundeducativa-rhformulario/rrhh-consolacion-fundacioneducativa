-- ==============================================================================
-- FUNDACIÓN EDUCATIVA COLEGIOS CONSOLACIÓN
-- SCRIPT DE INICIALIZACIÓN DE BASE DE DATOS POSTGRESQL (SUPABASE)
-- ==============================================================================
-- Instrucciones:
-- 1. Accede a tu proyecto en https://supabase.com
-- 2. Ve al menú lateral "SQL Editor" -> "New query"
-- 3. Pega todo el contenido de este archivo y pulsa "Run" (ejecutar)
-- 4. ¡Listo! Todas las tablas, índices y administradores quedarán configurados.
-- ==============================================================================

-- 1. TABLA DE CANDIDATOS / ASPIRANTES DOCENTES (Capacidad ilimitada)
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

-- Índices de alto rendimiento para búsqueda instantánea en 4.000+ candidatos
CREATE INDEX IF NOT EXISTS idx_candidates_email ON public.candidates(email);
CREATE INDEX IF NOT EXISTS idx_candidates_name ON public.candidates(name);
CREATE INDEX IF NOT EXISTS idx_candidates_specialty ON public.candidates(specialty);
CREATE INDEX IF NOT EXISTS idx_candidates_department ON public.candidates(department);
CREATE INDEX IF NOT EXISTS idx_candidates_stage ON public.candidates(stage);
CREATE INDEX IF NOT EXISTS idx_candidates_bilingual ON public.candidates(bilingual_level);
CREATE INDEX IF NOT EXISTS idx_candidates_created_at_desc ON public.candidates(created_at DESC, id ASC);
CREATE INDEX IF NOT EXISTS idx_candidates_updated_at_desc ON public.candidates(updated_at DESC NULLS LAST, id ASC);

-- 2. TABLA DE COLEGIOS DE LA FUNDACIÓN CONSOLACIÓN (18 Sedes)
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

-- 3. TABLA DE VACANTES Y CONVOCATORIAS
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
    requiere_deca BOOLEAN DEFAULT FALSE,
    requiere_catalan BOOLEAN DEFAULT FALSE,
    requiere_ingles BOOLEAN DEFAULT FALSE,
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

-- 4. TABLA DE ADMINISTRADORES AUTORIZADOS
CREATE TABLE IF NOT EXISTS public.admins (
    uid TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    display_name TEXT,
    photo_url TEXT,
    role TEXT DEFAULT 'admin',
    last_login TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. TABLA DE EVENTOS DE ENTREVISTAS Y PRUEBAS
CREATE TABLE IF NOT EXISTS public.events (
    id TEXT PRIMARY KEY,
    candidate_id TEXT,
    candidate_name TEXT NOT NULL,
    candidate_specialty TEXT,
    time TEXT,
    date TEXT,
    type TEXT,
    interviewers JSONB DEFAULT '[]'::jsonb,
    status TEXT DEFAULT 'Programada',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. TABLA DE CONFIGURACIONES INSTITUCIONALES
CREATE TABLE IF NOT EXISTS public.settings (
    id TEXT PRIMARY KEY,
    data JSONB NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. Datos auxiliares de la aplicación (archivo, eventos e informes guardados)
CREATE TABLE IF NOT EXISTS public.app_records (
    id TEXT NOT NULL,
    record_type TEXT NOT NULL CHECK (record_type IN ('archived_candidates', 'archived_vacancies', 'events', 'comparative_reports', 'settings')),
    data JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (record_type, id)
);
CREATE INDEX IF NOT EXISTS idx_app_records_type_updated ON public.app_records(record_type, updated_at DESC);

-- ==============================================================================
-- PRE-REGISTRO DE SUPERADMINISTRADORES AUTORIZADOS
-- ==============================================================================
INSERT INTO public.admins (uid, email, display_name, role)
VALUES
    ('admin_rhformulario', 'rhformulario@colegiosconsolacion.com', 'Sede Central · RRHH Formulario', 'admin'),
    ('admin_mjosecondomina', 'mjosecondomina@colegiosconsolacion.com', 'María José Condomina', 'admin'),
    ('admin_recursoshumanos', 'recursoshumanos@colegiosconsolacion.com', 'Equipo de Recursos Humanos', 'admin')
ON CONFLICT (email) DO UPDATE
SET display_name = EXCLUDED.display_name, role = 'admin', last_login = NOW();

-- ==============================================================================
-- CONFIGURACIÓN DE POLÍTICAS DE ACCESO (ROW LEVEL SECURITY)
-- Permite lectura y escritura inmediata a través de la API anónima de la aplicación
-- ==============================================================================
ALTER TABLE public.candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.schools ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vacancies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all operations for candidates" ON public.candidates FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all operations for schools" ON public.schools FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all operations for vacancies" ON public.vacancies FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all operations for admins" ON public.admins FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all operations for events" ON public.events FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all operations for settings" ON public.settings FOR ALL USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Allow all operations for app_records" ON public.app_records;
CREATE POLICY "Allow all operations for app_records" ON public.app_records FOR ALL USING (true) WITH CHECK (true);

-- 8. Registro de envíos en tiempo real y errores desde Google Forms hacia Supabase
CREATE TABLE IF NOT EXISTS public.google_form_sync_logs (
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
CREATE INDEX IF NOT EXISTS idx_gforms_logs_form_id ON public.google_form_sync_logs(form_id);

ALTER TABLE public.google_form_sync_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow all operations for google_form_sync_logs" ON public.google_form_sync_logs;
CREATE POLICY "Allow all operations for google_form_sync_logs" ON public.google_form_sync_logs FOR ALL USING (true) WITH CHECK (true);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.candidates, public.schools, public.vacancies, public.admins, public.events, public.settings, public.app_records, public.google_form_sync_logs TO anon, authenticated;

