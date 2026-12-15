-- ==============================================================================
-- ACCESO SOLO CON SESIÓN DE GOOGLE AUTORIZADA (Supabase Auth)
--
-- Antes, cualquiera con la clave pública (que va dentro de la web) podía leer y cambiar todas las
-- tablas. Desde aquí:
--   · La clave pública sola (rol `anon`) no puede leer ni escribir nada.
--   · Una sesión de Google (rol `authenticated`) solo entra si `public.tiene_acceso()` dice que sí:
--     superadministradores de la lista de abajo, o personas dadas de alta y activas en
--     Ajustes → Usuarios (fila `users_access_config`).
--   · Los scripts de Google (formulario y copia nocturna) usan la clave secreta, que no pasa por
--     estas reglas: guárdala en las propiedades de cada script, nunca en la web.
--
-- Se ejecuta en Supabase → SQL Editor. Se puede ejecutar más de una vez.
-- ==============================================================================

-- 1. ¿Tiene acceso la sesión actual? ---------------------------------------------
CREATE OR REPLACE FUNCTION public.tiene_acceso()
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  correo text := lower(trim(coalesce(auth.jwt() ->> 'email', '')));
  proveedores jsonb := coalesce(auth.jwt() -> 'app_metadata' -> 'providers', '[]'::jsonb);
  lista jsonb;
BEGIN
  -- Solo sesiones abiertas con Google y con correo.
  IF correo = '' OR NOT (proveedores ? 'google') THEN
    RETURN false;
  END IF;

  -- Superadministradores (deben coincidir con ADMIN_EMAILS en src/services/auth.ts).
  IF correo = ANY (ARRAY[
    'mjosecondomina@colegiosconsolacion.com',
    'mjosecondomina@consolacion.org',
    'rhformulario@colegiosconsolacion.com',
    'recursoshumanos@colegiosconsolacion.org'
  ]) THEN
    RETURN true;
  END IF;

  -- Usuarios dados de alta en Ajustes → Usuarios: la copia más reciente de la lista.
  SELECT f.data -> 'items' INTO lista
  FROM (
    SELECT data FROM public.app_records WHERE record_type = 'settings' AND id = 'users_access_config'
    UNION ALL
    SELECT data FROM public.settings WHERE id = 'users_access_config'
  ) f
  ORDER BY coalesce(f.data ->> 'updatedAt', '') DESC
  LIMIT 1;

  RETURN EXISTS (
    SELECT 1
    FROM jsonb_array_elements(coalesce(lista, '[]'::jsonb)) AS u
    WHERE lower(trim(u ->> 'email')) = correo
      AND coalesce(u ->> 'activo', 'true') <> 'false'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.tiene_acceso() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.tiene_acceso() TO authenticated;

-- 2. Reglas de cada tabla ---------------------------------------------------------
DO $$
DECLARE
  tabla text;
  regla record;
BEGIN
  FOREACH tabla IN ARRAY ARRAY[
    'candidates', 'vacancies', 'schools', 'events', 'settings',
    'app_records', 'google_form_sync_logs', 'admins'
  ] LOOP
    IF to_regclass('public.' || tabla) IS NULL THEN
      CONTINUE;
    END IF;

    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tabla);

    -- Fuera todas las reglas anteriores («Allow all operations…» y similares).
    FOR regla IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = tabla LOOP
      EXECUTE format('DROP POLICY %I ON public.%I', regla.policyname, tabla);
    END LOOP;

    EXECUTE format(
      'CREATE POLICY "Solo personas autorizadas" ON public.%I FOR ALL TO authenticated '
      'USING ((SELECT public.tiene_acceso())) WITH CHECK ((SELECT public.tiene_acceso()))',
      tabla
    );

    EXECUTE format('REVOKE ALL ON public.%I FROM anon', tabla);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated', tabla);
  END LOOP;
END;
$$;

-- 3. Comprobación: debe salir una fila por tabla, todas con «Solo personas autorizadas».
SELECT tablename, policyname, roles
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename;
