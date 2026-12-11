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
| 2 | Carga relámpago: capa de datos con caché local, sincronización incremental y troceado del código | ✅ Hecho (PR 2) · falta ejecutar el SQL (§ 5) |
| 3 | Motor de propuesta automática de candidatos: rápido, coherente y explicable | ⏳ Siguiente |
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
autenticación aplazado (ver § 7).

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

### PR 2 · Carga relámpago

**Resultado (misma prueba con un navegador real contra la base de datos de producción, 3.537 fichas,
versión anterior frente a la nueva)**

| Momento | Antes | Ahora |
|---------|------:|------:|
| Primera visita en un equipo: lista completa y cifras del panel | ≈ 21 s | **2,5–3,8 s** (las primeras 500 fichas, en ≈ 1,9 s) |
| Volver a abrir la aplicación pasados 10 minutos | ≈ 21 s (la caché caducaba a los 10 min) | **0,43 s** |
| Volver a abrir antes de 10 minutos | 0,39 s | **0,43 s** |
| Abrir *Candidatos* | ≈ 5,6 s | **0,16 s** |
| Abrir *Vacantes*, *Calendario*, *Informes* o *Ajustes* | < 0,07 s | **< 0,05 s** |
| Peticiones a Supabase al abrir | 31–32 | **18–19** |
| JavaScript inicial | 2,70 MB (683 KB gzip) | **1,02 MB (≈ 300 KB gzip)** |
| Escrituras en la base de datos al abrir la aplicación | ninguna | **ninguna** |

**Capa de datos de candidatos (`src/services/candidateStore.ts`, `localCache.ts`)**
- Réplica local en **IndexedDB** con el resumen y la ficha ya reparada de cada candidato: al abrir, el
  panel se pinta con lo último conocido en milisegundos.
- **Sincronización por diferencias**: se descarga el índice `id, updated_at` y solo se piden las fichas
  nuevas o modificadas; se detectan también las borradas. Una vez al día, descarga completa como red
  de seguridad.
- Primera carga en **páginas de 500 en paralelo** (8 a la vez), y cada página se muestra según llega.
- Seguro anti-borrado: si una descarga llega incompleta, la réplica **no** da por borrado lo que no ha
  visto.
- Las escrituras de la propia aplicación y los avisos en tiempo real actualizan la réplica fila a fila
  (antes, cada cambio volvía a descargar miles de fichas).
- Se eliminan las cachés antiguas de `localStorage` (≈ 12 MB que no cabían y caducaban a los 10 min).
- Los importadores (CSV, Google Forms) usan la réplica al día en lugar de descargar todo de nuevo.

**El gran atasco: el aviso "Candidatos coincidentes" del panel**
- Cruzaba todos los candidatos con todas las vacantes abiertas **cada vez que llegaba un bloque de
  datos**, y en cada cruce volvía a reparar la ficha. Con la nueva carga por páginas llegó a ocupar
  ≈ 13 de los 17 s de CPU del arranque.
- Ahora espera a que los datos se asienten, calcula en los ratos libres del navegador en tramos de
  12 ms, y la reparación de cada ficha se calcula una sola vez y se reutiliza para todas las vacantes
  (también beneficia a la criba y al formulario de vacantes).

**Ajustes y tiempo real (`supabaseData.ts`, `supabase.ts`)**
- Un único lector y un único canal por tipo de registro (`app_records`) para todos los componentes,
  aplicando cada cambio recibido sin volver a descargar.
- Los cuatro ajustes heredados se leen en **una** petición (antes, una por ajuste y suscriptor).
- Vacantes y sus metadatos, en paralelo.
- Los borrados de registros (eventos, archivo…) hechos por otra persona llegan ya en tiempo real.

**Código e imágenes**
- Cada vista y modal pesado se descarga al usarse (`React.lazy`); las vistas habituales se precargan
  cuando el navegador está libre. Librerías separadas en bloques que el navegador guarda en caché.
- Ordenación de candidatos por fecha: 41 ms → 4 ms. Contadores de la barra lateral memorizados.
- **Logo de la fundación**: de 2.560 px (287 KB) a 512 px (91 KB) en los ajustes de producción. Copia
  de seguridad del original en la tabla `settings`, fila `backup_fundacion_logo_original`. Al subir un
  logo nuevo, se reduce automáticamente.
- **Imagen de cabecera**: de 951 KB (JPG) a 111 KB (WebP).

**Verificación**: `tsc --noEmit` ✔ · `vite build` ✔ · prueba con Playwright contra producción con
todas las escrituras bloqueadas: primera y segunda visita, navegación por secciones y sincronización
por diferencias (ficha nueva, modificada y borrada) ✔. Único error en consola: el canal en tiempo real,
que el entorno de pruebas no permite abrir.

---

## 5. Pendiente de aplicar en Supabase (PR 2)

Archivo: [`supabase/migrations/20261211_rendimiento.sql`](../supabase/migrations/20261211_rendimiento.sql)

1. Abrir el proyecto en **supabase.com** → menú izquierdo **SQL Editor** → **New query**.
2. Copiar **todo** el contenido del archivo y pegarlo.
3. Pulsar **Run**. Al final aparece una tabla con las cinco tablas que tienen tiempo real activo.

Se puede ejecutar más de una vez; no borra ni modifica datos. Hace dos cosas:
- **`updated_at` siempre al día**: si alguien cambia una ficha desde fuera de la aplicación (editor de
  tablas, Apps Script…), la marca de tiempo se actualiza igualmente y la sincronización por
  diferencias lo detecta. Sin el SQL, esos cambios se recogen igualmente en la descarga completa diaria.
- **Tiempo real** activado en `candidates`, `vacancies`, `schools`, `app_records` y
  `google_form_sync_logs`, para que lo que cambia un usuario aparezca al momento a los demás.

---

## 6. Próximo bloque: PR 3, motor de propuesta automática (plan)

Objetivo: que la propuesta de candidatos para una vacante sea **instantánea, coherente en todas las
pantallas y explicable** ("por qué aparece este candidato").

1. **Perfil del candidato precalculado** una sola vez (zonas declaradas y de residencia, centros de
   interés, materias, etapas, idiomas) y **contexto de la vacante** precalculado (centro, zona, etapas,
   tipo docente/PAS). Evaluar un par pasa a ser una comparación barata.
2. **Una sola regla por criterio** compartida por la criba, los filtros y el aviso del panel
   (hoy `passesZonaResidencia` y el filtro equivalente discrepan cuando no hay residencia).
3. Distinguir "interés en **todos** los centros" de "interés en **este** centro".
4. Candidato con interés en el centro exacto y residencia lejana: mismo veredicto en filtro y criba.
5. El aviso del panel: abrir directamente la vacante propuesta (hoy solo cambia a *Vacantes*).
6. Comparar resultados del motor nuevo con el actual sobre los datos reales antes de sustituirlo.

---

## 7. Hallazgos pendientes (por prioridad)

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
- Los cambios hechos fuera de la aplicación sin tocar `updated_at` solo se recogen en la descarga
  completa diaria hasta que se ejecute el SQL de la PR 2 (§ 5).
- El panel muestra "3.459 docentes · 200 PAS" (3.659) con 3.530 candidatos activos: la distribución
  cuenta algunas fichas dos veces. Se revisará con el motor de la PR 3.
- Sembrado automático de examinadores por colegio (`fundacionStorage.ts`): si la lista de
  examinadores quedara vacía en Supabase, un navegador nuevo la rellenaría y la subiría. Hoy no ocurre
  (la lista por defecto ya trae examinadores), pero conviene que solo se siembre a petición desde
  *Ajustes*.

### Interfaz (bloques 4 y 5)
- El módulo de Google Forms del panel descarga 150 registros de sincronización con su contenido
  completo (83 KB) en cada arranque.
- La imagen de cabecera es una fotografía genérica generada por IA, no un colegio de Consolación:
  proponer una fotografía real de la red (arquitectura, luz, comunidad educativa).

### Código
- 67 exportaciones sin uso (informe `knip`), casi todas funciones que solo se usan dentro de su
  archivo. Se irán limpiando al tocar cada módulo.
- ~~`src/utils/multilingualMatch.ts` se importa de forma estática y dinámica a la vez~~ (resuelto
  con el troceado del código en la PR 2).
