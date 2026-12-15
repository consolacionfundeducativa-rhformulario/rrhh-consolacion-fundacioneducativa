-- OBSOLETO: abre la tabla a la clave pública. No lo ejecutes; las reglas vigentes están en
-- migrations/20261215_acceso_con_supabase_auth.sql.
-- Ejecutar una vez en Supabase SQL Editor para habilitar archivo, calendario,
-- comparativas y ajustes compartidos desde la aplicación.
CREATE TABLE IF NOT EXISTS public.app_records (
  id TEXT NOT NULL,
  record_type TEXT NOT NULL CHECK (record_type IN (
    'archived_candidates', 'archived_vacancies', 'events',
    'comparative_reports', 'settings'
  )),
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (record_type, id)
);

CREATE INDEX IF NOT EXISTS idx_app_records_type_updated
  ON public.app_records(record_type, updated_at DESC);

ALTER TABLE public.app_records ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.app_records TO anon, authenticated;

DROP POLICY IF EXISTS "Allow all operations for app_records" ON public.app_records;
CREATE POLICY "Allow all operations for app_records"
  ON public.app_records FOR ALL USING (true) WITH CHECK (true);
