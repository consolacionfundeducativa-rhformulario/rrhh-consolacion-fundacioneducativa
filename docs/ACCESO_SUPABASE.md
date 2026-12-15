# Acceso con Google a través de Supabase: puesta en marcha

Se hace **una vez** y **en este orden**. Si se publica la aplicación antes de los pasos 1 y 2,
nadie podrá entrar. Si se hace el paso 5 antes del 4, el formulario deja de meter candidatos.

Donde pone `TU-APP`, usa la dirección de la aplicación en Vercel (por ejemplo
`https://seleccion-consolacion.vercel.app`).

## 1. Google Cloud: el «cliente» de Google (10 min)

1. Entra en <https://console.cloud.google.com> con la cuenta de la Fundación
   (`rhformulario@colegiosconsolacion.com`) y crea un proyecto: «Selección Consolación».
2. **APIs y servicios → Biblioteca**: activa **Google Drive API** y **Google Forms API**.
3. **Google Auth Platform → Público (pantalla de consentimiento)**:
   - Si todas las cuentas que van a entrar son del mismo Google Workspace, elige **Interno**.
   - Si no (por ejemplo `@consolacion.org` y `@colegiosconsolacion.com` son organizaciones
     distintas), elige **Externo** y pulsa **Publicar aplicación**. Google enseñará el aviso de
     «aplicación no verificada» la primera vez: «Configuración avanzada» → «Ir a…».
4. **Google Auth Platform → Clientes → Crear cliente** → tipo **Aplicación web**:
   - **Orígenes de JavaScript autorizados**: `TU-APP` y `http://localhost:3000`
   - **URI de redirección autorizados**:
     `https://bhkuiostozcaakpbucjq.supabase.co/auth/v1/callback`
   - Guarda y copia el **ID de cliente** y el **secreto de cliente**.

## 2. Supabase: activar Google (3 min)

En <https://supabase.com/dashboard>, proyecto de la aplicación:

1. **Authentication → Sign In / Providers → Google**: actívalo, pega el ID y el secreto de
   cliente del paso 1 y guarda.
2. En esa misma lista, **Email**: desactívalo (así solo se puede entrar con Google).
   No toques «Allow new users to sign up»: debe seguir activado.
3. **Authentication → URL Configuration**:
   - **Site URL**: `TU-APP`
   - **Redirect URLs** → «Add URL»: `TU-APP/**` y `http://localhost:3000/**`

## 3. Vercel: publicar (2 min)

1. **Project Settings → Environment Variables**: crea o cambia `VITE_GOOGLE_CLIENT_ID` con el
   ID de cliente del paso 1 (Production y Preview).
2. Fusiona la rama con los cambios y espera a que se publique.
3. Prueba: abre `TU-APP`, pulsa **Entrar con Google** y entra con un superadministrador.

## 4. Los dos scripts de Google: darles la clave secreta (5 min)

La base de datos ya no aceptará la clave pública. Los scripts usarán la **clave secreta**:
Supabase → **Project Settings → API Keys** → «Secret keys» (o `service_role` en «Legacy API
Keys»). Da acceso completo: no la pegues en el código, ni en un correo, ni en un chat.

**Script del formulario** (mete cada respuesta en la aplicación):
1. En la aplicación: **Ajustes → Google Forms** → copia el código del script.
2. En el Google Form: **⋮ → Editor de secuencias de comandos** → borra el código, pega el nuevo
   y guarda (el activador que ya tenías se conserva).
3. Engranaje **Configuración del proyecto → Propiedades del script → Añadir propiedad**:
   `SUPABASE_CLAVE_SECRETA` = la clave secreta. Guarda.
4. Elige `testSupabasePush` y pulsa **Ejecutar**: en el registro debe salir `HTTP 200`.

**Copia nocturna** (si la tenías instalada): lo mismo desde **Ajustes → Copias de seguridad**;
al final ejecuta `hacerCopia` para comprobar que funciona.

## 5. Supabase: cerrar la base de datos (1 min)

1. **SQL Editor → New query**: pega entero
   `supabase/migrations/20261215_acceso_con_supabase_auth.sql` y pulsa **Run**.
2. Abajo sale una fila por tabla, todas con «Solo personas autorizadas».
3. Comprobación: abre `TU-APP` en una ventana de incógnito con una cuenta de Google que no esté
   dada de alta: debe decir «Cuenta sin acceso» y no ver nada.

## 6. Opcional: borrar Firebase

Cuando todo lo anterior funcione: <https://console.firebase.google.com> → proyecto
`gen-lang-client-0374394699` → Configuración del proyecto → **Eliminar proyecto**. Hazlo solo
después de haber puesto `VITE_GOOGLE_CLIENT_ID` (paso 3), porque hasta entonces la renovación del
permiso de Drive usa el cliente de ese proyecto.

## Quién puede entrar

- **Superadministradores** (fijos en el código y en la base de datos):
  `mjosecondomina@colegiosconsolacion.com`, `mjosecondomina@consolacion.org`,
  `rhformulario@colegiosconsolacion.com`, `recursoshumanos@colegiosconsolacion.com`.
  Para cambiarlos hay que tocar `ADMIN_EMAILS` en `src/services/auth.ts` **y** la lista de
  `public.tiene_acceso()`, y volver a ejecutar el SQL.
- **Cualquier otra persona**: solo si está dada de alta y **activa** en Ajustes → Usuarios.
  Al desactivarla o borrarla deja de entrar (y de leer datos) en cuanto se guarda el cambio.
