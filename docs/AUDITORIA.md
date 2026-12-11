# Auditoría y hoja de ruta: Plataforma de Selección y Talento

Fundación Educativa Consolación · Equipo de Recursos Humanos

Este documento es el **cuaderno de bitácora** de la revisión de la aplicación. Recoge lo que se ha
medido, lo que se ha hecho en cada PR y lo que queda pendiente, en orden. Para avanzar basta con
decir **"sigue con lo siguiente"**: se toma el primer bloque sin marcar de la hoja de ruta.

---

## 1. Hoja de ruta

| # | Bloque | Estado |
|---|--------|--------|
| 1 | Limpieza del repositorio y protección de datos personales | ✅ Hecho (PR 1) |
| 2 | Carga relámpago: capa de datos con caché local, sincronización incremental y troceado del código | ⏳ Siguiente |
| 3 | Motor de propuesta automática de candidatos: rápido, coherente y explicable | Pendiente |
| 4 | Sistema de diseño: tokens, componentes base y coherencia entre secciones | Pendiente |
| 5 | Flujos de trabajo y simplificación de funciones (Ajustes, lo último) | Pendiente |
| — | Autenticación y seguridad de acceso a datos (RLS) | 🕊️ Aplazado a petición del equipo: se revisará más adelante |

---

## 2. ⚠️ Decisiones urgentes que corresponden al equipo

### 2.1. El repositorio es **público** y su historial contiene datos personales

- `github.com/consolacionfundeducativa-rhformulario/rrhh-consolacion-fundacioneducativa` es visible
  para cualquiera.
- Hasta la PR 1, la rama `main` incluía:
  - `public/assets/aistudio/*.csv`: exportaciones del portal de empleo con DNI, nombres, fechas de
    nacimiento, teléfonos y correos de miles de personas candidatas (≈3,9 MB).
  - `src/data/canonicalRegistry.json`: 25,5 MB de registros indexados por DNI.
- Como estaban en `public/`, **Vercel los servía en producción** (`/assets/aistudio/...csv`). La
  PR 1 los elimina, así que al desplegarse dejan de servirse.
- **Siguen en el historial de git** del repositorio público.

**Recomendación (en este orden):**

1. **Hacer el repositorio privado ya.** GitHub → repositorio → *Settings* → *General* → *Danger
   Zone* → *Change repository visibility* → *Make private*. El propietario es una cuenta personal,
   así que Vercel sigue desplegando sin cambios.
2. **Purgar el historial** con `git filter-repo` y forzar la subida de `main`. Esto reescribe el
   historial y hay que autorizarlo expresamente; si se autoriza, se hace desde aquí.
   Después, pedir a GitHub Support que elimine las vistas en caché y las referencias de PR antiguas.
3. Valorar con la persona Delegada de Protección de Datos si procede registrar el incidente
   (RGPD, art. 33).

### 2.2. La base de datos acepta lecturas y escrituras de cualquiera que tenga la clave pública

La clave `anon` de Supabase va dentro del JavaScript de la web (es normal), pero las políticas RLS
actuales son "permitir todo". Cualquiera que abra la web puede leer o modificar los
3.536 expedientes con una simple llamada REST. Es la prioridad número uno del bloque de
autenticación aplazado (ver § 6).

---

## 3. Diagnóstico inicial (mediciones reales, 11/12/2026)

### 3.1. Volumen de datos en Supabase

| Tabla | Filas |
|-------|------:|
| `candidates` | 3.536 |
| `vacancies` | 15 |
| `schools` | 18 |
| `app_records` | 37 (settings 4, archived_candidates 20, events 6, archived_vacancies 7) |
| `settings` (heredada) | 4 |
| `google_form_sync_logs` | 158 |
| `admins` | 3 |

### 3.2. Por qué la aplicación tarda en cargar

| Problema | Medida | Causa |
|----------|--------|-------|
| JavaScript principal enorme | **2,70 MB** (683 KB gzip) en un solo archivo | Todas las vistas y modales se importan de golpe; nada se carga bajo demanda |
| Resumen de candidatos lento | ~8 peticiones **secuenciales** (250 + 500…) → 5–7 s | Paginación en serie; el servidor admite 1.000 filas por petición en paralelo (4×1.000 = **1,1 s**) |
| Detalle de candidatos muy lento | ~15 peticiones secuenciales de 250 → **≈20 s** | Igual que arriba; en paralelo (4×1.000) = **1,9 s** |
| Caché poco útil | `localStorage`, caduca a los 10 min y antes de usarse hace una comprobación bloqueante | El navegador no puede guardar 12 MB de detalle en `localStorage`; hace falta IndexedDB |
| Ajustes descargados ~9 veces | ~2,6 MB redundantes en cada arranque | Cada suscriptor de ajustes hace su propia lectura y abre su propio canal en tiempo real |
| Logo de la fundación | **287 KB** dentro del registro de ajustes | PNG de 2.560×2.560 guardado en base64 |
| ~25 peticiones y ~15 canales en tiempo real al arrancar | — | Una suscripción por tabla y por ajuste |
| Banner de "candidatos para vacantes abiertas" del panel | **≈43 s de CPU** (15 vacantes × 3.536) y, además, con datos incompletos | Cada par candidato-vacante recalcula todo desde cero; el panel no tiene el detalle cargado; se reinicia con cada cambio de datos |
| Criba de una vacante | **≈3 s** bloqueando la pantalla | Mismo motivo: `autoHealCandidate` y la resolución de centros/zonas se repiten por cada par |
| Recordatorios de la barra lateral | Se recalculan en cada renderizado | Falta memorizar el cálculo |
| Imagen de cabecera | 951 KB (JPG) | Sin optimizar |

### 3.3. Coherencia del motor de propuesta (detalle en el bloque 3)

- `passesZonaResidencia` devuelve *falso* si no hay residencia, mientras que el filtro equivalente lo
  da por *válido*: un mismo candidato aparece o no según la pantalla.
- Un interés global ("todos los centros") se trata como si fuera interés en el centro exacto.
- Un candidato con interés en el centro exacto pero residencia lejana pasa el filtro y no la criba.
- El banner del panel evalúa sin el detalle cargado: propone candidatos con información parcial.

---

## 4. Registro de cambios

### PR 1 · Limpieza del repositorio y protección de datos personales

**Datos personales fuera del repositorio y de la web**
- Eliminados `public/assets/aistudio/` (CSV con datos de candidatos y 21 capturas de pantalla) y
  `src/data/canonicalRegistry.json` (25,5 MB indexados por DNI, sin uso en el código).
- Eliminados los botones de importación que descargaban esos CSV públicos
  (`MassiveCsvImportModal`).
- Sustituidas por **datos ficticios** las filas de ejemplo que reproducían personas reales
  (`MassiveCsvImportModal`, `FormImportView`). Quitado el DNI fijo que `DirectoryPrintModal` mostraba
  cuando faltaba el dato y la tabla heredada `LEGACY_CARINA_KEY_TO_COL_INDEX` de `csvParser`, construida
  con los datos de una persona.
- La importación desde Google Forms (`CandidatesView`) ya **no inventa datos**: antes rellenaba
  experiencia, valoración, segunda titulación, entrevista e incluso DNI, teléfono y correo de una
  persona real cuando faltaban. Ahora deja el campo vacío.

**Restos de AI Studio, Firebase y código muerto**
- Fuera `metadata.json`, `src/assets/` (imagen duplicada), `ThemeSelector`, `GoogleFormsInboxView`,
  el registro canónico (`findCanonicalCandidate` siempre devolvía `null`) y la función
  `normalizeUnmappedRawData` (sin uso).
- Eliminados los datos simulados que no usaba nadie (≈470 líneas en `src/data/*Mock.ts`).
- Dependencias que no se usaban: `@google/genai`, `express`, `dotenv`, `motion`, `autoprefixer`,
  `esbuild`, `@types/express`, `@types/html2pdf.js`. Se declara `jspdf`, que se usaba sin estar
  en `package.json`. `bun.lock` regenerado.
- `vite.config.ts` sin la configuración específica de AI Studio. `.env.example` reducido a las
  variables que de verdad se usan.
- `index.html`: título "Consolación · Selección y Talento", `noindex` (es una herramienta interna),
  sin las tres fuentes de Google que se descargaban pero no se aplicaban (Plus Jakarta Sans,
  Cinzel, Cabinet Grotesk), y `preconnect` a Supabase para arrancar antes.
- Scripts SQL ordenados en `supabase/` (`schema.sql` y `legacy_*.sql`).

**Se mantiene a propósito**
- Firebase **Auth** (inicio de sesión con Google y token de Workspace para Drive/Forms) sigue
  intacto: es el acceso en producción. `firebase-applet-config.json` es la configuración pública
  de la app web de Firebase.

**Verificación**: `tsc --noEmit` ✔ · `vite build` ✔ · `public/` pasa de 6,8 MB a 0,9 MB.

---

## 5. Próximo bloque: PR 2, carga relámpago (plan)

Objetivo: **ver las cifras al instante** y tener la lista completa en uno o dos segundos, sin
bloquear la interfaz.

1. **Caché en IndexedDB** de resúmenes y detalle: al abrir, se pinta lo último conocido en
   milisegundos y se sincroniza en segundo plano.
2. **Sincronización incremental**: se descarga el índice `id, updated_at` (~10 KB gzip) y solo se
   piden las filas nuevas o cambiadas. Detecta también los borrados.
3. **Peticiones en paralelo** de 1.000 filas (en vez de 250 en serie).
4. **Detalle en segundo plano**, por lotes y sin bloquear, con actualizaciones agrupadas del estado.
5. **Una sola lectura y un solo canal en tiempo real** para todos los ajustes; vacantes y metadatos
   en paralelo.
6. **Troceado del código** con `React.lazy`: cada vista y los modales pesados (PDF, Excel) se
   descargan al usarse.
7. Logo reducido al subirlo (y el actual, con copia de seguridad previa) e imagen de cabecera
   optimizada.
8. SQL listo para copiar y pegar en Supabase (marca de tiempo `updated_at` del servidor e índices),
   con instrucciones paso a paso en este documento.

---

## 6. Hallazgos pendientes (por prioridad)

### Seguridad y RGPD (bloque de autenticación, aplazado)
1. **RLS "permitir todo"** con la clave pública (§ 2.2). Hay que pasar a políticas basadas en el
   usuario autenticado (Supabase Auth o JWT de Firebase verificado).
2. **Botones "Acceso rápido directo"** en la pantalla de inicio de sesión: entran como
   administrador **sin verificar identidad**.
3. Cualquier cuenta `@colegiosconsolacion.com` se considera administradora.
4. La sesión se restaura desde `localStorage` sin volver a comprobarla.
5. El proyecto de Firebase es uno generado automáticamente por AI Studio (`gen-lang-client-…`);
   conviene moverlo a un proyecto institucional. Los permisos solicitados incluyen acceso
   completo a Drive (`auth/drive`); se puede reducir a `drive.file`.

### Datos
- Hay 1 candidato importado a partir de la fila de cabecera de un CSV ("Marca temporal" en
  `raw_data`): revisar y eliminar.
- Las marcas `updated_at` las pone el navegador: si el reloj de un equipo va mal, la
  sincronización puede fallar. El SQL de la PR 2 lo resuelve con un *trigger* en el servidor.

### Código
- 67 exportaciones sin uso (informe `knip`), casi todas funciones que solo se usan dentro de su
  archivo. Se irán limpiando al tocar cada módulo.
- `src/utils/multilingualMatch.ts` se importa de forma estática y dinámica a la vez (aviso de
  Vite): se resolverá con el troceado del código.
