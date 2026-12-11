-- =============================================================================
-- Rendimiento y tiempo real · 11/12/2026
-- -----------------------------------------------------------------------------
-- Dónde se ejecuta: Supabase → SQL Editor → New query → pegar todo → Run.
-- Se puede ejecutar más de una vez sin problema (no borra ni modifica datos).
--
-- Qué hace:
--  1. Garantiza que `updated_at` cambia siempre que se modifica una fila, aunque el
--     cambio venga de fuera de la aplicación (editor de tablas de Supabase, Apps
--     Script, importaciones…). La aplicación descarga solo las fichas cuyo
--     `updated_at` ha cambiado, así que esta es su red de seguridad.
--     Si quien escribe ya pone un `updated_at` nuevo (la aplicación lo hace siempre),
--     se respeta tal cual.
--  2. Activa el tiempo real en todas las tablas que escucha la aplicación, para que
--     los cambios de un usuario aparezcan al momento en las pantallas de los demás.
-- =============================================================================

-- 1. updated_at siempre al día -------------------------------------------------
CREATE OR REPLACE FUNCTION public.tocar_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.updated_at IS NULL THEN
    NEW.updated_at := pg_catalog.now();
  ELSIF TG_OP = 'UPDATE' AND NEW.updated_at IS NOT DISTINCT FROM OLD.updated_at THEN
    NEW.updated_at := pg_catalog.now();
  END IF;
  RETURN NEW;
END;
$$;

DO $$
DECLARE
  tabla text;
BEGIN
  FOREACH tabla IN ARRAY ARRAY['candidates', 'vacancies', 'schools', 'app_records', 'settings', 'events'] LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = tabla AND column_name = 'updated_at'
    ) THEN
      EXECUTE format('DROP TRIGGER IF EXISTS tocar_updated_at ON public.%I', tabla);
      EXECUTE format(
        'CREATE TRIGGER tocar_updated_at BEFORE INSERT OR UPDATE ON public.%I '
        'FOR EACH ROW EXECUTE FUNCTION public.tocar_updated_at()',
        tabla
      );
    END IF;
  END LOOP;
END $$;

-- 2. Tiempo real en las tablas que usa la aplicación ------------------------------
DO $$
DECLARE
  tabla text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    RAISE NOTICE 'No existe la publicación supabase_realtime: actívala en Database → Publications.';
    RETURN;
  END IF;
  FOREACH tabla IN ARRAY ARRAY['candidates', 'vacancies', 'schools', 'app_records', 'google_form_sync_logs'] LOOP
    IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = tabla)
       AND NOT EXISTS (
         SELECT 1 FROM pg_publication_tables
         WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = tabla
       ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tabla);
    END IF;
  END LOOP;
END $$;

-- Comprobación (opcional): debe listar las cinco tablas.
SELECT tablename AS tabla_en_tiempo_real
FROM pg_publication_tables
WHERE pubname = 'supabase_realtime' AND schemaname = 'public'
ORDER BY tablename;
