-- OBSOLETO: abre la tabla a la clave pública. No lo ejecutes; las reglas vigentes están en
-- migrations/20261215_acceso_con_supabase_auth.sql.
-- ==============================================================================
-- MIGRACIÓN GOOGLE FORMS EN TIEMPO REAL -> SUPABASE
-- Fundación Educativa Colegios Consolación
-- ==============================================================================
-- Instrucciones:
-- 1. Abre tu proyecto en https://supabase.com
-- 2. Ve a "SQL Editor" -> "New query"
-- 3. Pega todo este script y pulsa "Run"
-- ==============================================================================

-- 1. Tabla de registro de envíos y errores desde Google Forms hacia Supabase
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

-- Índices para ordenar rápido en orden decreciente y filtrar errores
CREATE INDEX IF NOT EXISTS idx_gforms_logs_submitted_desc
    ON public.google_form_sync_logs(submitted_at DESC NULLS LAST, synced_at DESC);
CREATE INDEX IF NOT EXISTS idx_gforms_logs_status
    ON public.google_form_sync_logs(status);
CREATE INDEX IF NOT EXISTS idx_gforms_logs_form_id
    ON public.google_form_sync_logs(form_id);

-- Políticas de seguridad (RLS) compatibles con la app y Google Apps Script
ALTER TABLE public.google_form_sync_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all operations for google_form_sync_logs" ON public.google_form_sync_logs;
CREATE POLICY "Allow all operations for google_form_sync_logs"
    ON public.google_form_sync_logs
    FOR ALL
    USING (true)
    WITH CHECK (true);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.google_form_sync_logs TO anon, authenticated;

-- 2. Asegurar que Realtime está activo para recibir cambios al instante en la app
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
        IF NOT EXISTS (
            SELECT 1 FROM pg_publication_tables
            WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'candidates'
        ) THEN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.candidates;
        END IF;

        IF NOT EXISTS (
            SELECT 1 FROM pg_publication_tables
            WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'google_form_sync_logs'
        ) THEN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.google_form_sync_logs;
        END IF;

        IF NOT EXISTS (
            SELECT 1 FROM pg_publication_tables
            WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'app_records'
        ) THEN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.app_records;
        END IF;
    END IF;
END $$;
