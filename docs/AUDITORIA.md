# Auditoría y hoja de ruta: Plataforma de Selección y Talento

Fundación Educativa Consolación · Equipo de Recursos Humanos

Este documento es el **cuaderno de bitácora** de la revisión de la aplicación. Recoge lo que se ha
medido, lo que se ha hecho en cada PR y lo que queda pendiente, en orden. Para avanzar basta con
decir **"sigue con lo siguiente"**: se toma el primer bloque sin marcar de la hoja de ruta.

> Numeración: aquí las PR se cuentan por bloques. En GitHub, la PR 1 es la #2, la PR 2 la #3, la
> PR 3 la #4, las PR 4 y 5 (sistema de diseño: Panel y Vacantes) van juntas en la #5, la PR 6
> (formulario de vacante y criba) es la #6, la PR 7 (directorio de Candidatos) es la #7, la PR 8
> (ficha del aspirante) es la #8, la PR 9 (pestañas de la ficha) es la #9, la PR 10 (valoración e
> impresión de la ficha) es la #10, la PR 11 (la criba con las fichas importadas) es la #11, la
> PR 12 (Próximo curso) es la #12, la PR 13 (los documentos de Drive a la vista) es la #13, la
> PR 14 (la copia automática cada noche) es la #14, la PR 15 (las columnas de Candidatos y
> Vacantes) es la #15 y la PR 16 (lo nuevo del informe técnico) es la #16. La reparación de datos
> del 12/12/2026 se hizo sin PR (§ 4).

---

## 1. Hoja de ruta

| # | Bloque | Estado |
|---|--------|--------|
| 1 | Limpieza del repositorio y protección de datos personales | ✅ Hecho (PR 1) |
| 2 | Carga relámpago: capa de datos con caché local, sincronización incremental y troceado del código | ✅ Hecho (PR 2) · SQL aplicado el 12/12/2026 (§ 5) |
| 3 | Motor de propuesta automática de candidatos: rápido, coherente y explicable | ✅ Hecho (PR 3) · lee bien las fichas importadas (PR 11) |
| 4 | Sistema de diseño (1.ª parte): tokens, componentes base, Panel y barra lateral; copia de seguridad real | ✅ Hecho (PR 4) · copia automática cada noche (PR 14; § 2.3) |
| 5 | Sistema de diseño (2.ª parte): Vacantes y criba, Candidatos, Calendario, Informes, Archivo, Comparar | ⏳ En curso: Vacantes (PR 5), formulario de vacante y criba (PR 6), directorio de Candidatos (PR 7), marco de la ficha con sus datos personales (PR 8), las pestañas Titulación, Candidatura y Documentación (PR 9), la Valoración con la ficha imprimible (PR 10), Próximo curso (PR 12) y el reparto del ancho en las tablas de Candidatos y Vacantes (PR 15) hechos; siguen las altas (§ 6) |
| 6 | Flujos de trabajo y simplificación de funciones (Ajustes, lo último) | Pendiente |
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
- Tampoco han salido de los **despliegues antiguos de Vercel**: cada despliegue anterior a la PR 1
  conserva su propia dirección con los CSV dentro. Desde aquí no se puede comprobar si la
  protección de despliegues de Vercel los cierra.
- Tráfico del repositorio a 15/12/2026, últimos 14 días (GitHub → *Insights* → *Traffic*): 444
  clonaciones desde 170 orígenes distintos y 30 visitas de 3 personas. Parte de las clonaciones son
  de Vercel y de Claude Code; del resto no se sabe. Es un dato para la valoración del punto 3.

**Recomendación (en este orden):**

1. **Hacer el repositorio privado**, pero no antes de cambiar cómo se publica. GitHub → repositorio →
   *Settings* → *General* → *Danger Zone* → *Change repository visibility* → *Make private*.
   ⚠️ Corrección (12/12/2026): en el plan gratuito de Vercel, con el repositorio privado solo se
   publican los commits de la cuenta dueña del equipo de Vercel ([docs](https://vercel.com/docs/git),
   «Using Hobby teams»), y los cambios de estas PR los firma otra cuenta de GitHub. Hecho privado sin
   más, la aplicación dejaría de actualizarse. Se resuelve con el bloque de autenticación: que
   publique la propia cuenta de Vercel, que firme la cuenta dueña o pasar a Pro.
2. **Purgar el historial** con `git filter-repo` y forzar la subida de `main`. Esto reescribe el
   historial y hay que autorizarlo expresamente; si se autoriza, se hace desde aquí.
   Después, pedir a GitHub Support que elimine las vistas en caché y las referencias de PR antiguas.
3. Valorar con la persona Delegada de Protección de Datos si procede registrar el incidente
   (RGPD, art. 33).
4. **Borrar en Vercel los despliegues anteriores a la PR 1** (proyecto → *Deployments*), que
   conservan los CSV. No depende de nada y se puede hacer ya.

### 2.2. La base de datos acepta lecturas y escrituras de cualquiera que tenga la clave pública

La clave `anon` de Supabase va dentro del JavaScript de la web (es normal), pero las políticas RLS
actuales son "permitir todo". Cualquiera que abra la web puede leer o modificar los
3.580 expedientes (15/12/2026) con una simple llamada REST. Es la prioridad número uno del bloque de
autenticación aplazado (ver § 7). Mientras siga así, la ficha no pide datos bancarios ni de la
Seguridad Social (IBAN, NAF): la pestaña Documentación solo anota qué papeles ha entregado cada
persona (PR 9).

### 2.3. Poner en marcha la copia automática cada noche

El plan gratuito de Supabase no hace copias de la base de datos ([docs](https://supabase.com/docs/guides/platform/backups):
«Automatic backups: Not included»). Desde la PR 14, *Ajustes → Copias de seguridad → Copia
automática cada noche* explica cómo instalar, en unos minutos y una sola vez, un script de Google que
guarda cada noche una copia de toda la base de datos en Google Drive. Conviene instalarlo con una
cuenta del equipo, no con la de una sola persona. Hasta entonces, y antes de cualquier cambio en
bloque (como las reparaciones de datos del § 7), hay que descargar la copia completa a mano.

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

### 3.3. Coherencia del motor de propuesta (resuelto en la PR 3)

- ~~`passesZonaResidencia` devuelve *falso* si no hay residencia, mientras que el filtro equivalente lo
  da por *válido*: un mismo candidato aparece o no según la pantalla.~~
- ~~Un interés global ("todos los centros") se trata como si fuera interés en el centro exacto.~~
- ~~Un candidato con interés en el centro exacto pero residencia lejana pasa el filtro y no la criba.~~
- ~~El banner del panel evalúa sin el detalle cargado~~: con la réplica local de la PR 2 las fichas
  completas llegan con los candidatos, y el aviso espera a que los datos se asienten.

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

### PR 3 · Motor de propuesta automática

**Resultado (datos reales: 3.536 fichas y las 15 vacantes abiertas)**

| Momento | Antes | Ahora |
|---------|------:|------:|
| Abrir la criba de una vacante | 1,8–4 s | **40–50 ms** (con los perfiles ya calculados) |
| Cada cambio en la criba (palabras clave, filtros) o en el formulario de vacante | 1,8–4 s | **30–80 ms** |
| Aviso del panel (15 vacantes × 3.536 candidatos) | ≈ 33 s de cálculo | **≈ 3 s**, en ratos libres y sin bloquear la pantalla (0 tareas largas medidas en el navegador) |
| Del aviso a la criba de la vacante | llevaba a *Vacantes* y había que buscarla | **un clic**: abre su criba (0,85 s en la prueba) |
| Número del aviso frente a la lista de la criba | no coincidían | **coinciden** (241 y 241 en la prueba) |

**Primero, el mismo resultado, demostrado.** Antes de sustituir el motor se ejecutaron los dos sobre
los datos reales: 256 escenarios (las vacantes reales; las mismas sin centro y con todos los
requisitos; cada etapa con 17 asignaturas; 10 perfiles PAS con y sin palabras clave) × 3.536
candidatos = **905.216 evaluaciones, sin una sola diferencia** en ningún dato, filtro ni contador
del embudo. El motor nuevo hizo el mismo trabajo **27 veces más rápido** (575 s → 21 s).

**Cómo (`src/utils/vacancyMatching.ts`)**
- **Perfil del candidato**, calculado una vez por ficha: ficha reparada, titulaciones y textos ya
  normalizados, etapas, idiomas, centros y zonas de interés, residencia. Lo que depende de cada
  vacante (titulación, cercanía, baremo…) se memoriza la primera vez.
- **Contexto de la vacante**, calculado una vez: centro, zona, etapas, docente o PAS, asignaturas y
  palabras clave.
- Evaluar un par pasa a ser una comparación barata. Las memorias se renuevan solas cuando cambia la
  ficha, la vacante, la lista de colegios o las listas maestras.
- Las listas de asignaturas y perfiles de *Ajustes* se preparan una vez (antes, miles de veces por
  criba).
- El perfil solo guarda los textos normalizados: si se leen los CV de Drive, no se duplican en memoria.

**Coherencia: una sola regla en todas las pantallas.** Un informe compara los dos motores en las
mismas 905.216 evaluaciones y comprueba que solo cambia lo previsto (0 cambios fuera de lo previsto):
- **"Apto" significa lo mismo en todas partes**: aparecer en la lista de la criba al abrirla. Antes no
  coincidían en 3.715 evaluaciones (la ficha decía "no apto" a quien la criba sí listaba); ahora, en 0.
  La causa era la residencia: la criba ya eximía a quien había elegido el colegio, su zona o toda la
  red, o no había indicado residencia, pero el sello "apto" no. Ahora hay una sola regla
  (`residenceWaiverReason`) y la etiqueta dice el motivo ("· eligió este colegio").
  Cambios: residencia de *no* a *sí* en 196.343 evaluaciones (121.946 sin residencia indicada, 58.417
  por elegir el colegio, 15.980 por elegir la zona) y "apto" de *no* a *sí* en esas 3.715. Ningún
  caso de *sí* a *no*.
- **Las listas de la criba no cambian**: 0 diferencias con los filtros por defecto, con "solo este
  colegio exacto" y filtrando por cada una de las 7 zonas.
- **"Toda la red" deja de contarse como "este colegio"**: quien marque "todos los centros" aparecerá
  como *Toda la red* (etiqueta propia), con la prioridad de su zona y algo menos de puntuación que quien
  elige el colegio exacto. Hoy ningún candidato lo declara, así que no cambia ninguna evaluación.
- **"NO REQUIERE" ya no vacía la lista**: las dos vacantes de Infantil de Castellón tenían 0 aptos
  porque su asignatura ("NO REQUIERE", "NO PROCEDE", añadidas a mano en *Ajustes*) se buscaba como si
  fuera una titulación. Ahora se tratan como "Otra / No aplica": **131 aptos** cada una. Las otras 13
  vacantes abiertas no cambian.
- **El aviso del panel cuenta lo que muestra la criba**. El cálculo anterior (afinidad ≥ 70 % o apto)
  sumaba 4.715 candidatos en las 15 vacantes abiertas, mientras sus cribas listaban 944: prometía cinco
  veces más de lo que había. Ahora suma exactamente las listas: 1.206.

**Panel**
- *Distribución docente / PAS*: cada candidato cuenta una vez. Antes, "3.459 docentes · 200 PAS"
  sumaba 3.659 con 3.530 candidatos (quien opta a ambos contaba dos veces); ahora, "3.327 docentes ·
  68 PAS", con "132 optan a docente y PAS" al pie.
- El aviso de vacantes se ordena por número de aptos, explica qué significa "apto" y enlaza al resto
  de vacantes ("y N vacantes más"). Cada botón abre directamente la criba de esa vacante.

**Verificación**: `tsc --noEmit` ✔ · `vite build` ✔ · equivalencia del motor sobre 905.216
evaluaciones ✔ · informe de coherencia sobre las mismas evaluaciones: 0 cambios fuera de los
previstos ✔ · prueba en navegador contra producción con las escrituras bloqueadas: el aviso y la
criba coinciden y el aviso no bloquea la pantalla ✔.

### PR 4 · Sistema de diseño (primera parte)

Objetivo: que toda la aplicación hable **el mismo idioma visual**, con menos ruido y más calma, y
que el Panel enseñe primero lo que de verdad pide atención. Las reglas del sistema están en § 6.

**En toda la aplicación**
- **Un solo color de marca que sigue al tema elegido** (azul, verde salvia, terracota o violeta).
  Antes el tema solo teñía la barra lateral y la cabecera del Panel, y se perdía al recargar; ahora
  tiñe botones, enlaces, foco y selección en todas las pantallas (1.234 colores fijos sustituidos) y
  se recuerda entre visitas. Las impresiones respetan el tema.
- **Neutros cálidos** (gama piedra) en lugar de grises fríos (229 usos de `slate` unificados).
- **Tipografía**: 667 tamaños sueltos de 9 a 11 px pasan a un único tamaño mínimo de 11 px
  (`text-2xs`), reservado a metadatos de tablas densas; el texto de lectura va a 12 px o más.
  *Decisión:* el plan decía 12 px como mínimo, pero subirlo todo de golpe descuadraba las tablas
  densas (vacantes, criba, informes); se sube pantalla a pantalla al rehacerlas.
- **Tres radios** (8, 12 y 16 px): 194 esquinas unificadas.
- **Sin desenfoques de fondo** (65) y **transiciones concretas** en lugar de `transition-all` (250):
  menos trabajo para el navegador al pasar el ratón por listas largas.
- **Foco visible y uniforme** al navegar con teclado, cifras tabulares en las tablas y movimiento
  reducido para quien lo tiene pedido en su sistema.
- **Una sola regla de fase de vacante** (abierta, en selección, cubierta, descartada) en Panel,
  Vacantes, propuesta de candidatos y «Asignar a vacante» (`utils/vacancyStatus.ts`). Antes cada
  pantalla usaba su propia lista. Con los datos de hoy (13 abiertas, 2 en proceso, 1 finalista) no
  cambia ningún número.
- **Componentes base** en `src/components/ui/`: `Button`, `PageHeader`, `Section`, `StatCard` y
  `SegmentedControl`.

**Panel** (capturas antes y después con los datos reales)

| | Antes | Ahora |
|---|---|---|
| Lo primero que se ve | Cabecera a todo color «Portal de Empleo» con rótulo, correo y texto de bienvenida | Título, curso, «Buscar» y «Nueva vacante» (abre el formulario directamente) |
| Cifras | 7 tarjetas en dos filas; «Procesos finalizados: 0» y «0 en fase avanzada» salían de un campo que nunca cambia (todas las fichas dicen «Revisión») | 4 cifras: candidatos activos (2 nuevos hoy y 32 esta semana), vacantes abiertas (13 docentes y 3 no docentes), próxima entrevista y **contratados este curso: 2** (estado real de la ficha) |
| Distribución | Donut al 100 % «Revisión curricular» y «Última baremación: hoy a las 08:30» (texto fijo) | Demanda por etapa o por centro |
| Aptos por vacante | Aviso morado que aparecía a los segundos, empujaba la página y destacaba 2 vacantes | **En cada fila de vacantes**, todas; la fila abre su criba. Mismo cálculo exacto que la criba |
| Plazos | No se veían | Las activas por plazo: **5 con el plazo vencido** salen arriba, en ámbar |
| Entrevistas y candidatos | «Candidatos destacados» con ★ 4.8, fase y origen por defecto (no eran datos) | Próximas entrevistas, solo si hay citas |
| Últimas inscripciones | Cabecera en dos líneas, comprobación campo a campo en cada fila | Una frase de resumen; el detalle solo cuando falta algo; el DNI pasa al desplegable |

**Barra lateral**: solo cifras útiles (candidatos, vacantes, no docentes, citas de hoy); fuera las
etiquetas decorativas («PDF / Excel», «Radar 360°», «Cursos», «18 sedes»), la tarjeta fija
«Convocatoria 26/27», la etiqueta «Administrador» (todo el que entra lo es) y la franja de color del
elemento activo; cerrar sesión pasa a un botón junto al usuario.

**Copia de seguridad real** (*Ajustes → Copias de seguridad*). La pantalla era simulada: exportaba
una lista de ejemplo vacía (0 candidatos y 0 vacantes), sus «puntos de restauración» no se guardaban
en ningún sitio (con un tamaño al azar) y «Restaurar» decía «restaurada con éxito» sin hacer nada.
Ahora descarga una copia completa en JSON (candidatos con su ficha, vacantes, archivo, calendario y
ajustes) y las vacantes en CSV, y avisa de que el archivo lleva datos personales. Recuperar desde una
copia se hace en Supabase: desde el navegador podría sobrescribir el trabajo de otras personas. Prueba
con los datos reales: 3.536 candidatos (todos con ficha), 16 vacantes, 28 registros de archivo, 6
citas y 18 colegios; 12,8 MB en 0,25 s.

**Criba sin bloqueos.** El formulario de vacante y la criba pintaban de golpe todas las filas (hasta
3.536, cada una con decenas de elementos): abrir el formulario de una vacante nueva tardaba 4,8 s y, la
segunda vez, la página se quedaba congelada más de 30 s. Ahora se pintan en tandas de 50 («Mostrar 50
más»); contadores, «Asignar mostrados», «Autoseleccionar» e impresión siguen usando la lista entera.
Abrir el formulario: **2,4 s la primera vez** (incluye descargar su código) **y 1 s las siguientes**.

En la ficha, *Vacante específica a la que aplica* leía la misma lista vacía y mostraba «Candidatura
espontánea» aunque la ficha dijera otra cosa: ahora ofrece las vacantes activas y conserva lo guardado.

**Rastreo de tics de interfaz** (`sloplint`, toda la aplicación): 635 fallos, 67 reflejos y 236 avisos
antes; **306, 50 y 164** después. Lo que queda está en las pantallas de la segunda parte.

**Verificación**: `tsc --noEmit` ✔ · `vite build` ✔ · capturas de todas las secciones contra
producción con las escrituras bloqueadas (0 escrituras, sin errores salvo el canal en tiempo real,
que el entorno de pruebas no permite) ✔. *Cómo se probó el peor caso:* la aplicación lee directamente
de Supabase y no tiene datos de prueba, así que se usaron los datos reales (3.529 candidatos activos,
16 vacantes) como caso de mucho volumen, y la lectura del código para los estados vacíos (sin
vacantes, sin citas, sin inscripciones).

### PR 5 · Vacantes (sistema de diseño, segunda parte)

Objetivo: que la lista de vacantes se lea de un vistazo, que cada acción esté donde se busca y que
abrir una vacante sea inmediato.

**Lista de vacantes** (docentes y no docentes comparten pantalla)

| | Antes | Ahora |
|---|---|---|
| Cabecera | «+ + Nueva Vacante», rótulo en mayúsculas, cifras con degradados | Título, curso y un solo botón principal, «Nueva vacante»; en no docentes, «Leer CV de Drive» como secundario |
| Cifras | Totales sin acción | Abiertas, En selección, **Plazo vencido** (en ámbar si hay alguna) y Cubiertas; cada cifra filtra la lista |
| Vista | Tabla o tarjetas, a elegir | Solo tabla: las tarjetas decían lo mismo con menos vacantes por pantalla |
| Filtros | Estado, centro, etapa, prioridad y «Perfil» | Buscador, estado, centro, etapa y prioridad. «Perfil» ofrecía categorías de personal no docente en la lista docente y nunca encontraba nada; el buscador ya lo cubre |
| Títulos | Tal cual se escribieron («ACOLLIDA PRIMARIA», «maestro frances») | En tipo oración al mostrarlos («Acollida primaria»), respetando siglas (PT, AL, DECA, ESO…). Lo guardado no cambia |
| Fila | Nº de registro, nombre completo del colegio, píldoras de prioridad, siete iconos | Puesto y lo que pide (sin repetir lo que ya dice el título), centro abreviado («Reus»), estado con su punto de color y prioridad, plazo (en ámbar si ha vencido o vence hoy), aptos (abre la criba) y asignados (abre la lista). El nº de registro queda en la ficha |
| Orden | El de la base de datos | Primero las que siguen buscando a alguien, por plazo |
| Acciones | Iconos en cada fila | Pulsar la fila abre la vacante; lo demás, en el menú «⋯» (criba, asignados, editar, ficha, archivar, eliminar) |
| Eliminar | Borraba sin preguntar | Pide confirmación y recuerda que archivar se puede deshacer desde *Archivo e histórico* |
| Avisos | «Guardado en Supabase», emojis | Frases llanas: «Vacante Infantil guardada.», «No se ha podido guardar la vacante. Revisa la conexión e inténtalo de nuevo.» |

**Aptos al instante.** El recuento de aptos se guarda en memoria al calcularlo en el Panel: al pasar
a Vacantes aparece a la vez que la tabla (0,1 s) y es el mismo número.

**Abrir una vacante, de 2,8 s a 0,5 s.** Al abrir el formulario se evalúan los 3.536 candidatos para
su criba, y cada vez se volvían a normalizar los mismos textos miles de veces: nombres de colegios,
colegios de interés («Colegio Ntra. Sra. Consolación-Burriana» lo eligen cientos de personas) y
nombres con tildes. Ahora cada texto se resuelve una vez y se recuerda. Son funciones puras: los
aptos de las 16 vacantes salen idénticos. El formulario evalúa además con la misma lista de centros
que el Panel y la criba (antes usaba una copia reordenada, que no aprovechaba lo ya calculado).

| | Antes | Ahora |
|---|---|---|
| Editar una vacante (después de pasar por el Panel) | 1,1 s | 0,5 s |
| Nueva vacante | 1,1 s | 0,2 s |
| Abrir la criba | 0,7 s | 0,4 s |
| Editar una vacante nada más entrar | 2,8 s, con el navegador bloqueado 2 s | 0,9 s |

Las mismas memorias aceleran *Candidatos* (corrige las tildes de cada nombre al pintarlo) y el
recuento del Panel. Además, el formulario, la criba, la ficha imprimible y la cita se descargan al
abrirlos, con precarga en segundo plano: el código de la pantalla de Vacantes baja de 188 KB a 33 KB.

**Piezas nuevas del sistema** (`src/components/ui/`): `Dialog` (ventana con el foco dentro, Escape y
fondo que cierra), `ConfirmDialog`, `ActionMenu` (menú «⋯» que se maneja con el teclado y se abre
hacia arriba si abajo no cabe), `StatusLabel` (punto y texto), `SearchField` y `Select`, y el botón
`destructive`, solo para confirmar borrados. Para mostrar datos: `utils/displayText.ts` (tipo
oración respetando siglas), `utils/schoolDisplay.ts` (nombre corto del centro) y
`utils/vacancyDisplay.ts` (título, lugar, requisitos y plazo de una vacante).

**Verificación**: `tsc --noEmit` ✔ · `vite build` ✔ · pruebas en el navegador con los datos reales y
las escrituras bloqueadas ✔: menú con teclado (el foco entra al primer elemento y vuelve al botón con
Escape), confirmación de borrado (el foco empieza en «Cancelar»), ventana de asignados, la cifra
«Plazo vencido» como filtro (3 de 13), buscador, formulario y criba que abren y cierran; sin
desbordes a 1.280, 1.024 y 390 px; 0 escrituras y sin errores. Rastreo de tics en toda la aplicación:
306, 50 y 164 → **290, 44 y 159**.

### PR 6 · Formulario de vacante y criba (sistema de diseño, tercera parte)

Objetivo: crear o editar una vacante y revisar su criba sin ruido, con el teclado y sin perder lo
escrito por un descuido.

**Formulario de vacante**

| | Antes | Ahora |
|---|---|---|
| Cerrar | Con la X o «Cancelar»; Escape no hacía nada y lo escrito se perdía sin avisar | Escape, la X o «Cancelar»; si hay cambios sin guardar, pregunta «¿Salir sin guardar?». El foco entra en la ventana al abrirla y vuelve a donde estaba al cerrarla |
| Cabecera | Degradado de tres colores (verde azulado en no docentes), rótulo en mayúsculas («NUEVA VACANTE DE CLAUSTRO») y el código en una píldora | Título de la vacante, nº de registro y curso; «Ficha imprimible», ampliar y cerrar |
| Resumen | Rótulos en mayúsculas («ESTADO DEL PROCESO», «CRITERIOS») y requisitos en píldoras | Centro, etapas, especialidad («Sin especificar» si falta), prioridad, estado y responsable, y una frase con lo que pide |
| Campos | Alturas, bordes y rótulos distintos en cada bloque | Un solo estilo de campo (40 px, borde fino, foco de marca) |
| Etapas | Casillas con el texto cortado | El nombre completo y el código debajo; se pueden marcar varias |
| Requisitos | El máster en un bloque y el resto en otro («¿Son requeridos?») | Cinco casillas iguales, cada una con su explicación: máster de habilitación, DECA, catalán o valenciano, inglés y francés |
| Prioridad | Tres baldosas rojo, ámbar y verde | Control segmentado: Alta, Media, Normal. El color queda para lo que pide atención |
| Pie | «Ver / Descargar Ficha Técnica (.PDF)» y «Guardar Vacante» con sombra de color | «Cancelar» y un solo botón principal: «Guardar cambios» o «Crear vacante» |
| Móvil (390 px) | El resumen ocupaba media pantalla | El resumen y la ficha imprimible se ocultan; márgenes más estrechos |

**Criba** (la ventana que se abre desde la lista y la que va dentro del formulario)

| | Antes | Ahora |
|---|---|---|
| Cerrar | Con la X o «Cerrar»; Escape no hacía nada | También con Escape; si el buscador tiene texto, la primera vez lo vacía |
| Cabecera | Botones ámbar y de marca con destellos («Asignar aptos») | «Criba: Infantil», nº de registro, centro y zona. Las acciones, en la barra de la lista: Exportar Excel, Imprimir y un único principal, «Asignar N candidatos» |
| Filtros | Seis baldosas de color de marca macizo, con el texto cortado; «+ Exp. 3+ a.» | Seis pasos en tono claro, con su detalle entero («Se pide», «Sin aplicar») y cuántos quedan; el que se queda en 0 sale en rojo. «Por cercanía» y «3 años de experiencia», como filtros que se activan con un clic |
| Cada candidato | Avatar con iniciales y hasta seis píldoras de colores | Nombre, «Apto, 94 % de afinidad» o el motivo por el que no pasa, las comprobaciones en verde o rojo y una línea con titulación, residencia, experiencia e idiomas |
| Colegios de interés | Píldoras de colores | Texto: en verde el colegio de la vacante, en negro los de su zona; el detalle, al pulsar |

**Textos**: fuera los puntitos «·» y los guiones en los datos; «1 año», no «1 años»; los colegios
del desplegable, «03: Colegio… (Burriana)».

**Piezas nuevas del sistema** (`src/components/ui/`): `Switch` (interruptor con texto),
`ToggleChip` (filtro que se activa y desactiva), `useDialogPanel` (foco y Escape de cualquier
ventana grande) y las clases comunes de campo `FIELD_CLASSES` y `TEXTAREA_CLASSES`. En
`utils/displayText.ts`, `yearsLabel`.

**Más ligero**: el formulario pasa de 3.239 a 2.726 líneas y de 86 a 60 KB; la criba, de 1.384 a
1.132 líneas y de 34 a 25 KB. Las dos se siguen abriendo igual de rápido: editar una vacante 0,45 s,
nueva vacante 0,19 s, la criba 0,41 s.

**Verificación**: `tsc --noEmit` ✔ · `vite build` ✔ · pruebas en el navegador con los datos reales y
las escrituras bloqueadas ✔: Escape en el formulario (cierra, y pregunta si hay cambios), en la criba
(vacía el buscador y luego cierra) y con la ventana de confirmación abierta; los aptos de las 13
vacantes docentes, iguales que antes; la criba del formulario (1.213, 1.213, 1.179, 177, 177 y 34
candidatos por paso); marcar DECA; la vacante no docente («Educador social»); sin desbordes a 1.280,
1.024 y 390 px; 0 escrituras y sin errores. Rastreo de tics en toda la aplicación: 290, 44 y 159 →
**245, 44 y 154**.

### PR 7 · Candidatos: directorio (sistema de diseño, cuarta parte)

Objetivo: encontrar a un aspirante, ver de un vistazo su perfil y su estado, y actuar sobre uno o
sobre muchos sin que la pantalla se salga por los lados.

| | Antes | Ahora |
|---|---|---|
| Cabecera | Tres pestañas grandes, una descripción de dos líneas y, junto a los filtros, cuatro botones de colores distintos (azul, morado, verde y blanco), el último cortado por la derecha | «Directorio, Ficha, Formularios Google», un menú «Más» (importar desde CSV, exportar a hoja de cálculo, imprimir el listado, buscar duplicados) y un solo botón principal: «Nuevo candidato» |
| Filtros | Cinco desplegables apilados de anchos distintos, uno por «fase» que no filtraba nada (todas las fichas están en la misma), y el perfil en cuatro píldoras de colores | Una fila: buscador, Zona, Etapa o perfil, Estado (En proceso, Entrevistado, Apto, Contratado, Descartado) y Seguimiento, con cuántas fichas hay en cada opción. Debajo, Todos, Docentes, No docentes y Por clasificar, y el rango de fechas de registro. «Quitar filtros» aparece cuando hay alguno puesto |
| Avisos | Una franja fija («Seguimiento próximo curso / año: 1 alerta activa · 1 con notas o reserva») | Solo cuando hace falta: una línea ámbar si hay fichas que comparten DNI o correo («Revisar duplicados») y otra si hay avisos de seguimiento para hoy o vencidos |
| Filas | Avatar con iniciales, referencia y DNI a la vista, píldora «Docente», el colegio cortado, la fecha en letra de máquina y tres botones de colores que se salían por la derecha | Nombre con mayúsculas de nombre propio aunque se escribiera todo en mayúsculas, y residencia; perfil (titulación y etapa, «Por clasificar» en ámbar); colegios de interés por su nombre corto («Tortosa y 1 más»); fecha de registro; estado con su punto de color y las notas de seguimiento. Las acciones, en el menú «⋯» de cada fila. El DNI ya no se enseña en la lista, pero se puede buscar por él |
| Selección | Botones de colores | Barra de marca: «2 seleccionados», «Seleccionar los 3530», y Asignar a una vacante, Incluir en la bolsa, Archivar, Imprimir y Eliminar |
| Pie | «Mostrando 1 a 25 de 3,530», con coma inglesa | «1 a 25 de 3530, primero los más recientes», filas por página y paginación con nombres para lectores de pantalla |
| Ancho | A 1.440 px la página medía 1.642 px de ancho | Sin desbordes a 1.440, 1.280, 1.024 y 390 px |
| Ventanas de la fila | Eliminar, archivar, incluir en la bolsa y asignar a una vacante: iconos grandes de colores, rótulos en mayúsculas y botones ámbar, verde azulado o con destellos; ninguna se cerraba con Escape | Todas con la ventana común: Escape, foco dentro y de vuelta al cerrar. Eliminar dice a quién se borra y empieza en «Cancelar». Archivar: siete motivos en lenguaje llano, curso y año y, si es bolsa de reserva, el interruptor «Pasar también al curso 2027/28». La bolsa: cursos, «Dónde queda» y el aviso de seguimiento con su fecha. Asignar: las vacantes abiertas por su nombre y su colegio |

**Arreglos**
- Las pestañas Docentes, No docentes y Por clasificar no estaban entre lo que recalcula la lista ni
  entre lo que vuelve a la página 1: a veces no filtraban hasta que cambiaba otra cosa.
- Si falla el borrado en Supabase, las fichas vuelven a la lista; antes desaparecían igualmente.
- Las ventanas se pintan dentro de la pantalla que las abre; si esa pantalla separa sus bloques con
  `space-y-*`, la ventana recibía un margen de 20 px y el fondo oscuro no llegaba abajo. Corregido en
  `Dialog` y, para las ventanas que aún son las antiguas, con una regla en `index.css`.
- Avisos en castellano llano y con las cifras en español: «Ficha eliminada.», «La ficha de… pasa al
  curso 2027/28 y queda en la bolsa de reserva.», «Importación terminada: N aspirantes
  registrados.»; sin «/a», sin flechas y sin nombrar Supabase. El aviso flotante es el de Vacantes y
  lo anuncian los lectores de pantalla.

**Piezas nuevas del sistema**: `displayProperName` (en `utils/displayText.ts`) pasa a nombre propio
lo que se escribió todo en mayúsculas («CASTELLÓN DE LA PLANA» → «Castellón de la Plana»,
«VILA-REAL» → «Vila-Real»), respeta partículas y apóstrofos y no toca lo que ya trae minúsculas.
`ActionMenu` admite `buttonText` para un menú con texto («Más») además del «⋯».

**Más ligero**: el directorio pasa de 3.651 a 3.252 líneas y de 342 a 313 KB.

**Verificación**: `tsc --noEmit` ✔ · `vite build` ✔ · pruebas en el navegador con los datos reales y
las escrituras bloqueadas ✔: Estado «Contratado» (2 fichas); Por clasificar (2) desde la página 2,
que vuelve a la 1; Docentes (3464) y No docentes (478); orden por fecha en los dos sentidos;
seleccionar 2, la página entera y las 3530, y quitar la selección; los menús de la fila y «Más»; las
cuatro ventanas, de una ficha y de varias (abrir, revisar, cerrar con Escape o «Cancelar»); el rango
de fechas (65 fichas del 1 al 10 de diciembre); una búsqueda sin resultados; abrir la ficha desde el
nombre y volver. Abrir el directorio 0,15 s, buscar 0,6 s, abrir una ficha 1,6 s. Vacantes, igual que
antes. 0 escrituras y sin errores. Rastreo de tics en toda la aplicación: 245, 44 y 154 →
**235, 43 y 147**.

### PR 8 · Candidatos: la ficha del aspirante (sistema de diseño, quinta parte)

Objetivo: que la ficha diga solo lo que es verdad, que se recorra sin perderse y que ningún cambio
se pierda sin avisar.

| | Antes | Ahora |
|---|---|---|
| Datos inventados | «★ 4.8 / 5.0» en todas las fichas (la nota vale 4,8 en las 3.537 y la escala del baremo es sobre 10); «Inglés B2» cuando no constaba el nivel; «Identidad verificada» siempre; «✓ Documento en expediente», un nombre de archivo, «2.4 MB» y «Subido: 15/09/2026» aunque no hubiera nada; botones de ver y descargar el CV que solo enseñaban un mensaje | Ni nota ni estrellas. Los idiomas, solo si consta un nivel de verdad («Inglés B1», «Valenciano C1»). Sin sellos ni archivos de ejemplo: el bloque del CV dice si hay un CV en Drive (y lo abre) y si la búsqueda por palabras ya lo lee |
| Cabecera | Volver, «Ref: GF/2026» en letra de máquina, un buscador «Cambiar aspirante», «1 / 3530» y un botón verde «Guardar»; avatar con iniciales; siete botones de seis colores (Carpeta Drive, Imprimir dossier, Asignar a Vacante, Citar / Evento, Alerta próx. curso, Archivar y la fase) | «Volver al directorio» (o «Volver a la criba») y «3 de 65»: anterior y siguiente recorren la lista del directorio **con sus filtros y su orden**. El nombre; el puesto y los colegios por su nombre corto («Burriana, Nules y 4 más»); DNI, correo y teléfono (se pueden pulsar); registro, DECA, idiomas y citas. A la derecha: el estado con su punto de color, «Asignar a una vacante», «Citar» y «Más» (abrir el CV o la carpeta de Drive, imprimir la ficha o solo la pestaña abierta, archivar) |
| Carpeta de Drive | Si la ficha no tenía enlace, abría la carpeta general de la Fundación filtrada por el apellido | Solo se ofrece si hay enlace propio: «Abrir el CV en Drive» (3.535 fichas enlazan el CV del formulario) o «Abrir la carpeta de Drive» |
| Aviso de próximo curso | Franja rosa, ámbar o índigo con la fecha en letra de máquina, «·» y «Atendida» | Una línea ámbar («Aviso para el curso 2027/28 el 01/05/2027.») con «Marcar como atendido» y «Ver el seguimiento»; las notas sin aviso, en gris |
| Pestañas | Seis botones de seis colores numerados («1. Personal» … «6. Próx. Curso / Bolsa»), una línea de explicación y un botón ámbar de imprimir | Pestañas de verdad (flechas, Inicio y Fin), subrayadas en el color de marca: Datos personales, Titulación, Candidatura, Documentación, Valoración y Próximo curso |
| Guardar | Dos botones verdes «Guardar» siempre a la vista, sin saber si había algo que guardar | Al cambiar algo aparece abajo «Hay cambios sin guardar en esta ficha.» con «Descartar» y «Guardar cambios», el único botón principal. «Nuevo candidato» pasa a secundario en la ficha |
| Salir con cambios | Anterior, siguiente, volver, cambiar de vista o de sección del menú lateral: los cambios se perdían sin avisar | «¿Salir sin guardar?» con «Seguir editando» (donde empieza el foco) y «Salir sin guardar», como en el formulario de vacante. Cerrar o recargar la pestaña también pregunta |
| Datos personales | Rótulos en mayúsculas, iconos dentro de los campos, campos de 48 px con letra de máquina, asteriscos de obligatorio que nada comprobaba y ayudas de relleno | `FormField` y `FIELD_CLASSES`: «Identidad y contacto» en tres columnas y «Currículum». El navegador ya no autocompleta con los datos de quien usa la aplicación |
| Foto | Bloque grande con degradado e iniciales; la foto se guardaba a tamaño original dentro de la ficha | Un botón «Añadir una foto»; se reduce a 320 px antes de guardarla |

**Arreglos**
- Cambiar el nombre, el correo o el teléfono en la ficha y guardar no llegaba al directorio ni a
  las columnas de la base de datos (solo al expediente). Ahora se guardan en los dos sitios.
- Cambiar el estado o un aviso de próximo curso guardaba de paso los cambios a medio hacer de la
  ficha. Ahora guarda solo ese cambio; lo demás sigue pendiente en la barra.
- Si fallaba el cambio de estado, decía «actualizado» igualmente. Ahora lo dice y vuelve al
  estado anterior.
- `App.tsx` daba por guardada una ficha antes de guardarla y la dejaba así si fallaba; ahora
  primero guarda (también para la lectura de CV desde Drive en Vacantes).
- Al guardar una ficha sin resumen se inventaban 2 años de experiencia, inglés B2 y nota 4,8.
  Ahora esos datos quedan vacíos.
- Las pestañas 2 a 5 decían «Paso N de 5» con seis pestañas: fuera.

**Piezas nuevas del sistema**: `FormField` (etiqueta, campo y ayuda enlazada), `StatusDot`,
`ActionMenu` con `checked` (elegir un estado, con la opción marcada y el foco en ella) y
`buttonIcon`; `candidates/candidateStatus.ts` con los estados y `languageLevel`.

**Más ligero**: la cabecera pasa de 691 a 351 líneas, Datos personales de 436 a 307 y la parte de
Candidatos de 313 a 292 KB.

**Verificación**: `tsc --noEmit` ✔ · `vite build` ✔ · pruebas en el navegador con los datos reales y
las escrituras bloqueadas ✔ (37 comprobaciones): sin nota, estrellas ni inglés inventado; «3 de
3530» y, con el filtro Contratado, «1 de 2»; menú «Más» (abrir el CV, imprimir la ficha o la
pestaña, archivar) y Escape; menú de estado con cinco opciones, la actual marcada y con el foco, y
sin conexión avisa y vuelve al anterior; pestañas con flechas, Inicio y Fin; cambiar el teléfono
saca la barra y lo pone en la cabecera; «Descartar» lo deja como estaba; anterior y siguiente
preguntan (Escape sigue en la ficha; «Salir sin guardar» pasa a la siguiente sin los cambios);
guardar sin conexión lo dice y la barra sigue; el menú lateral pregunta antes de ir a Vacantes; de
la criba a la ficha y «Volver a la criba». Sin desbordes a 390 px. Directorio, flujos del
directorio y Vacantes, igual que antes. Las únicas escrituras intentadas son las dos que la prueba
hace fallar a propósito; sin errores. Abrir una ficha: 0,05 s. Rastreo de tics en toda la
aplicación: 235, 43 y 147 → **223, 41 y 147**.

### PR 9 · Candidatos: pestañas Titulación, Candidatura y Documentación (sistema de diseño, sexta parte)

Objetivo: que estas tres pestañas enseñen lo que dice la ficha tal como está guardado, se editen
igual que Datos personales (con la barra «Hay cambios sin guardar» de la PR 8) y dejen de simular
archivos, comprobaciones y envíos a Drive.

| | Antes | Ahora |
|---|---|---|
| Titulación | Un modo «Editar titulación» con su propio «Guardar cambios» verde; cuatro tarjetas de resumen y cuadrados de colores; «Grado Universitario» y «Universidad no especificada» cuando no constaba; nombres de archivo inventados («Certificado_Ingles_B2.pdf»); tarjetas de documentos con estados de ejemplo, «Ver ficha» y «Confirmar acreditación», que no comprobaba nada | Dos bloques siempre editables que se guardan con la barra de la ficha: «Estudios» (primera y segunda titulación, máster y especialidad de Magisterio) y «DECA e idiomas» (la DECA, el nivel de los cuatro idiomas, quién certifica el inglés y el certificado de capacitación). Lo que no consta queda vacío |
| Subir títulos | Un botón por título que guardaba el nombre del archivo pero no el archivo (ninguna de las 3.536 fichas lo había usado) | Fuera: los títulos están en la carpeta de Drive de cada aspirante |
| Idiomas | El desplegable no tenía «Sí» ni «No»: un inglés guardado como «Sí» salía como «Sin acreditar» | Se ve lo guardado: «Sí, sin nivel», «No» o el nivel, de A1 a C2 |
| Etapas | Cinco etapas: faltaba Administración y servicios, que marcan 67 fichas | Seis casillas; lo que no encaja en ninguna sale como «También indicó: …» |
| Colegios | Una lista con buscador y los nombres largos | Casillas con el nombre corto («Sede Central», «Madrid»…); los colegios guardados con otra grafía («Vinaroz», «Ciutadella», «Murcia») se reconocen |
| Vinculación y cómo conoció la oferta | Desplegables con opciones inventadas que no incluían lo guardado: todo el mundo salía con «Sin vinculación previa» y «Web oficial Colegios Consolación» | Campos con lo guardado («Ninguna» en 2.460 fichas, «Antiguo/a alumno/a» en 168); la vinculación sugiere las respuestas más frecuentes |
| CV | Otro bloque de CV, con «1.4 MB» cuando no constaba el tamaño y «Ver resumen» | Fuera: el CV se sube y se lee en Datos personales (PR 8) |
| Documentación | Seis tarjetas con «Subir…» y «Ver»: al subir se guardaban el nombre, el texto leído del documento (DNI, cuenta bancaria…) y, como fecha de expedición, la del día; campos de NIF, NAF e IBAN | «Documentación para el contrato»: seis casillas para marcar lo que ha entregado, con la fecha de expedición del certificado de delitos sexuales, y abajo «Ha entregado 2 de 6». Los documentos se guardan en su carpeta de Drive, no aquí |
| Sincronizar con Google Drive | Creaba una carpeta con los apellidos y subía archivos de texto de relleno con el nombre de cada documento o, si no había ninguno, un .txt con el NIF, el NAF y el IBAN en claro | Fuera |

**Arreglos**
- Avisos en ámbar cuando un dato parece descolocado, sin tocar el dato: «Es el año de la primera
  titulación, no unos estudios.», «Parece una mención de Magisterio, no un máster.», «No parece un
  año.», «Parece la respuesta a si hizo prácticas, no un centro.» y «Parece la lista de colegios
  que eligió, no una vacante.» Ver § 7, *Columnas descolocadas*.
- La vacante ofrece las vacantes activas y conserva lo guardado aunque no sea una de ellas; un
  «undefined» guardado como comentario ya no se enseña.
- La casilla de prácticas y el centro de prácticas se ven siempre. Antes el centro solo salía con
  la casilla marcada (lo está en 15 fichas) y pulsar «No» borraba el centro guardado.
- Documentación: marcar deja el documento como «Válido» y desmarcar, como «Pendiente». La fecha
  de expedición ya no se rellena con la del día.

**Piezas nuevas del sistema**: `CheckboxField` (casilla con su etiqueta y ayuda enlazada),
`FormField` con `hintTone="attention"` (ayuda en ámbar para avisar de algo del dato) y
`candidates/fichaHints.ts` (niveles de idioma y avisos de datos descolocados). Se borra
`syncCandidateFolderAndFilesToDrive` de `googleDrive.ts`; la exportación completa a Drive de
*Ajustes* se revisa con Ajustes.

**Más ligero**: Titulación pasa de 1.127 a 198 líneas, Candidatura de 581 a 232 y Documentación de
623 a 104; la parte de Candidatos, de 292 a 244 KB.

**Verificación**: `tsc --noEmit` ✔ · `vite build` ✔ · pruebas en el navegador con los datos reales y
las escrituras bloqueadas ✔ (41 comprobaciones): sin textos de relleno; los avisos de segunda
titulación, máster, prácticas y vacante salen donde toca y el dato se ve tal cual; un inglés «Sí»
sale como «Sí, sin nivel» y, al cambiarlo a B2, sale la barra y la cabecera dice «Inglés B2»;
«Descartar» lo deja como estaba; marcar un colegio o el certificado de delitos sexuales saca la
barra (y la fecha de expedición, y «Ha entregado 1 de 6»); mirar sin tocar no la saca. Sin
desbordes a 390 px en las tres pestañas. Flujos de la ficha (PR 8) y del directorio (PR 7), igual
que antes; las únicas escrituras intentadas son las dos que la prueba de la PR 8 hace fallar a
propósito. Sin errores. Rastreo de tics en toda la aplicación: 223, 41 y 147 → **223, 40 y 142**.

### PR 10 · Candidatos: Valoración y ficha imprimible sin datos inventados (sistema de diseño, séptima parte)

Objetivo: que la Valoración diga solo lo que alguien ha valorado y que la ficha impresa diga lo
mismo que la pantalla, sin sellos, notas ni informes de ejemplo.

| | Antes | Ahora |
|---|---|---|
| Entrevista | 3.508 fichas traen una entrevista que no ha ocurrido (la ponía la importación: la fecha del día, «Comité de Selección Colegios Consolación» y «En proceso») y la pestaña la enseñaba como hecha | Se enseña tal cual, con un aviso en ámbar: «Parece la entrevista que puso la importación: no consta que se haya hecho.» Fecha, resultado y quién entrevistó van en una fila; el tribunal se elige entre los examinadores de *Ajustes* |
| Evaluaciones del tribunal | Cada evaluación sumaba 10 sobre 10: sus siete competencias venían fijas en 5 y no se podían mover. Sin motivos escritos, ponía «Evaluación registrada en el expediente.» | Una ventana común con quién evalúa, cargo, dictamen (Apto, Finalista o No apto) y motivos. Sin nota: la nota sale de las competencias. Las 4 evaluaciones reales («No apto», con sus motivos) se ven igual, sin el 10 |
| Competencias y baremo | Las competencias sin valorar contaban como un cero (valorar una con un 5 daba un 1,4) y la cabecera enseñaba «Baremo: … / 10» calculado del CV aunque nadie hubiera baremado | Siete competencias de 1 a 5, con flechas del teclado y «Quitar». El baremo es la media de las valoradas, sobre 10, y dice cuántas son: «Baremo: 7 sobre 10, con 2 de las 7 competencias.» Sin valorar: «Sin valorar todavía.» |
| Baremación automática del CV | Una segunda parte con deslizadores que puntuaba el CV con valores de partida inventados (un 6 sobre 10 en metodologías sin ningún dato) | Fuera de la ficha. El cálculo queda solo como desempate de la criba y en la exportación a Drive (§ 7) |
| Informes | Tres informes con sus propios botones de imprimir | Tres campos (Recursos Humanos, Jefatura de etapa o tutoría y Dirección) que se guardan con la barra de la ficha |
| Ficha imprimible | Imprimía «✓ Acreditada (10/10)», «Certificado Delitos Sexuales: ✓ Válido y Vigente» y «✓ Sincronizado» aunque no constara nada, un dictamen favorable de ejemplo y, donde faltaba un dato, «Grado Universitario», «B2», «CV_Oficial_Adjunto.pdf», «Convocatoria 2026» o «Comisión de Selección» | Una sola ventana, «Imprimir la ficha», con casillas para elegir las partes y «Ficha anónima» (sin nombre, foto, DNI, fecha de nacimiento ni contacto). El papel dice lo que dice la pantalla: «No consta» donde falta, las mismas notas en cursiva, «Entregado» o «Pendiente» en cada documento y «Sin valorar» en cada competencia |
| Imprimir la valoración | Una ventana aparte que imprimía informes favorables escritos de antemano (uno con letras cirílicas) y dos evaluaciones inventadas, firmadas con nombres de personas | Fuera: *Más → Imprimir solo la valoración* abre la misma ventana con esa parte marcada |

**Arreglos**
- Las fichas que llegan por el formulario no traen valoración ni documentación (21 hoy). La pestaña
  y la impresión anteriores fallaban al abrirlas, y la fusión de duplicados también; ahora se ven
  vacías.
- La plantilla de las fichas sin valoración ponía como fecha de entrevista la del día, y la
  importación de CSV, además, el comité genérico. Ya no ponen nada. La copia local del navegador
  guardaba esas fechas: sube de versión (`CANDIDATE_RECORD_VERSION` = 2) y cada navegador rehace su
  copia al abrir la aplicación, en segundo plano. Cuatro fichas creadas desde la aplicación el 7 y
  el 8 de diciembre ya guardaron esa fecha (§ 7).
- PDF descargado: cada elemento salía con el color del siguiente (html2pdf envuelve la hoja en un
  contenedor y los colores se copiaban por posición), así que las etiquetas salían en gris, los
  datos en negro al revés y las líneas en negro. Pasaba en **todos los PDF de la aplicación** y se
  arregla en `pdfExport.ts`. En la ficha, además, los saltos de página caen entre filas (antes
  cortaban una línea) y un título no se queda solo al pie de una página.
- Imprimir: la cabecera de la ficha desaparecía (la hoja de estilos de impresión oculta los
  `<header>` de la aplicación) y el navegador proponía guardar el PDF como «Impresión Oficial ·
  Colegios Consolación». Ahora sale la cabecera y el nombre propuesto es el de la ficha.

**Piezas nuevas**: `candidates/valoracionModel.ts` (competencias, resultados, dictámenes y baremo,
los mismos en la pestaña y en el papel), `candidates/contractDocuments.ts` (los seis documentos del
contrato) y `candidates/driveLink.ts` (enlace del CV en Drive, sin la carpeta general).
`exportElementToPdf` acepta `pagebreakMode` y `printElementCleanly`, un título.

**Más ligero**: Valoración pasa de 1.099 a 430 líneas y la ficha imprimible de 897 a 578; se borra la
ventana de imprimir la valoración (628). La parte de Candidatos, de 244 a 197 KB.

**Verificación**: `tsc --noEmit` ✔ · `vite build` ✔ · pruebas en el navegador con los datos reales y
las escrituras bloqueadas ✔ (111 comprobaciones): el aviso de la entrevista importada sale y se va
al quitar el comité o cambiar el resultado; puntuar saca la barra y el baremo («8 sobre 10, con 1
de las 7»), las flechas del teclado mueven la puntuación, «Quitar» y «Descartar» la deshacen; la
ventana de evaluación pide quién y dictamen, se cierra con Escape y devuelve el foco; añadir y
quitar una evaluación o escribir un informe saca la barra. Una ficha nueva del formulario abre
Valoración y Documentación vacías y se imprime con seis «Pendiente» y la fecha «No consta». Las
evaluaciones reales del curso 2027/28 se ven y se imprimen con su dictamen. Ficha imprimible:
ninguno de los textos de relleno; la ficha anónima no lleva DNI ni apellidos y su PDF se llama con
la referencia; sin partes marcadas no se puede imprimir; Escape cierra. El PDF y la impresión del
navegador, revisados página a página. Sin desbordes a 390 px. Flujos de las PR 7, 8 y 9, igual que
antes; las únicas escrituras intentadas son las dos que la prueba de la PR 8 hace fallar a propósito.
Sin errores. Rastreo de tics en toda la aplicación: 223, 40 y 142 → **205, 32 y 136**.

### PR 11 · La criba lee bien las fichas importadas

Objetivo: que la criba descarte solo por lo que consta, y que lo lea en la casilla donde está de
verdad. Salió al escribir la guía del cribado para el equipo.

**Lo que se encontró.** En 3.096 de las 3.537 fichas (la importación antigua), cada dato de idiomas
quedó en la casilla de la derecha de la suya, como ya se sabía de la segunda titulación, el máster,
el centro de prácticas y la vacante (§ 7):
- El «Sí» o «No» de *Inglés* no dice nada del inglés: nombra quién le certifica el inglés el 68 % de
  quienes dicen «Sí» y el 58 % de quienes dicen «No». Parece la respuesta a **DECA**, la columna
  anterior del formulario: la DECA está marcada en 4 de esas 3.096 fichas, frente a 1 de cada 3 en
  las que traen un nivel de inglés, y el «Sí» sube igual que la DECA entre quienes estudiaron en
  universidades católicas (del 43 % al 61 %; la DECA, del 29 % al 44 %).
- *Francés* trae un nivel en el 85 % de esas fichas (frente al 34 % en las que traen un nivel de
  inglés). Con nivel, el 73 % nombra quién le certifica el inglés (Cambridge, EOI, Trinity…); sin
  nivel, el 3 %. Es el nivel de inglés.
- El catalán o el valenciano consta en el 40 % de quienes viven en la Comunitat Valenciana, frente
  al 92 % en las fichas bien importadas: en muchas no llegó a importarse.

| | Antes | Ahora |
|---|---|---|
| Inglés | Contaba el «Sí» de la casilla de inglés (la respuesta a DECA) y descartaba con el «No», aunque el nivel estuviera en francés. Si la casilla estaba vacía, valía el nivel oculto del resumen (B2, o C1 por tener valenciano) | En las fichas corridas, el nivel es el de la casilla de francés: «Inglés: B2 (en la casilla de francés)». Si no hay nivel, valen la mención de Magisterio en Inglés, una titulación de inglés o quién lo certifica. Un A1 o A2 no basta. El nivel oculto ya no cuenta |
| Catalán o valenciano | Sin dato, descartaba | En las fichas corridas sin catalán ni valenciano no se puede comprobar: no descarta, sale en ámbar «Catalán o valenciano sin comprobar» y va detrás de quien sí lo acredita, dentro del mismo grado de interés por el colegio |
| Francés | El nivel de inglés lo acreditaba a 2.826 personas | En las fichas corridas no se puede comprobar y no descarta (hoy ninguna vacante lo pide) |
| Máster | Una mención de Magisterio en la casilla del máster («Pedagogía Terapéutica», «Inglés») contaba como máster (874 fichas) | No cuenta como máster; la mención de Inglés cuenta como inglés |
| Titulación de una asignatura de idioma | Las etiquetas «Inglés No» o «Inglés Sí» (3.151) bastaban para la titulación de una vacante de Inglés | Las etiquetas de nivel de idioma no son una titulación |
| Experiencia | «0 años de experiencia» descartaba si la vacante pedía experiencia | Sin experiencia anotada no descarta y se lee «Experiencia sin indicar» (36 fichas; hoy no cambia ninguna lista) |

La ficha y la ficha impresa enseñan cada idioma tal cual, con una nota en ámbar en las fichas
corridas: «Parece la respuesta a DECA: los idiomas de esta ficha se importaron corridos.», «Parece el
nivel de inglés. La criba lo cuenta como inglés.» y, si falta, «Puede faltar por la importación. La
criba no descarta por valenciano.»

**Efecto, medido con los datos reales** (lista de la criba con las opciones por defecto):

| Vacante | Pide | Antes | Ahora | Valenciano sin comprobar |
|---|---|---|---|---|
| Acollida Primaria, PT/AL (Reus) | Catalán | 65 | 110 | 45 |
| Maestro de francés, Secundaria (Burriana) | Inglés, catalán, máster | 6 | 24 | 2 |
| Primaria, Educación Física (Onda) | Inglés, catalán | 22 | 78 | 49 |
| Maestro Infantil (Onda) | Inglés, catalán | 132 | 335 | 189 |
| Orientador de Primaria (Onda) | Catalán, máster | 71 | 101 | 69 |
| Infantil (Reus) | Inglés, catalán | 90 | 194 | 74 |
| Auxiliar administrativo (Sede, no docente) | — | 1 | 1 | — |
| Vetlladora (Reus) | — | 22 | 22 | — |
| Educador social (Reus, no docente) | — | 22 | 22 | — |
| Infantil (Castellón) | Inglés, catalán | 132 | 335 | 189 |
| Primaria y Secundaria, Ed. Física (Burriana) | Inglés, catalán | 34 | 150 | 93 |
| Infantil, segunda vacante (Castellón) | Inglés, catalán | 132 | 335 | 189 |
| Primaria, Música (Castellón) | Inglés, catalán | 27 | 101 | 63 |
| Maestro de Educación Infantil (Zaragoza) | Inglés | 241 | 268 | — |
| Orientador (Nules) | Catalán, máster | 98 | 119 | 76 |
| Primaria, Inglés (L'Alcora) | Inglés, catalán | 215 | 658 | 377 |

En total, de 1.310 a 2.853 entradas: 669 personas entran en alguna lista y 154 salen de alguna. Salen
porque nada en su ficha dice que tengan inglés, o solo un A1 o A2 (186 salidas), porque su «máster»
era una mención (96) o, en la vacante de Inglés, por no tener ni inglés ni titulación de inglés (40).
Entran sobre todo porque su nivel de inglés estaba en francés: en la vacante de Primaria con inglés,
604 de los 658 lo acreditan así. En las 12 vacantes que piden valenciano, los 50 primeros de la lista
lo acreditan en 6; en las otras 6 hay entre 2 y 33 «sin comprobar», siempre detrás de quien lo
acredita con el mismo interés por el colegio.

**Piezas nuevas**: `utils/importedFields.ts` (qué fichas tienen los idiomas corridos, qué es una
mención de Magisterio), compartido por la criba y las notas de la ficha; `experienceLabel` en
`displayText.ts`.

**Verificación**: `tsc --noEmit` ✔ · `vite build` ✔ · medición con los datos reales de las 16 vacantes
✔ · en el navegador con las escrituras bloqueadas ✔: la criba de Primaria con inglés da 655 de 3.530
(la base ha cambiado un poco desde la descarga), las primeras 162 personas acreditan el valenciano y
desde la 163 salen en ámbar «sin comprobar»; 35 de las 50 primeras leen el inglés en la casilla de
francés; la ficha de una persona «sin comprobar» enseña las tres notas. Sin errores ni escrituras.

### PR 12 · Candidatos: Próximo curso (sistema de diseño, octava parte)

Objetivo: que el seguimiento para el curso siguiente se entienda de un vistazo, con los campos que
se usan, y que sus avisos suenen de verdad.

| | Antes | Ahora |
|---|---|---|
| Aviso | Un icono en un recuadro de color, una píldora de estado y siete campos: curso, año, fecha con tres atajos, prioridad en tres colores, motivo y consigna, con un botón ámbar; abajo, «Se guardará directamente en Supabase» | «Aviso de seguimiento», con su estado en una línea («Avisará el 01/05/2027», «Pendiente desde el…» o «Sin aviso») y cuatro campos: curso, fecha, motivo y qué hay que hacer. Los atajos de campaña van en la ayuda de la fecha («1 de mayo, 15 de junio o 1 de septiembre») y, al cambiar de curso, la fecha se va con él |
| Año y prioridad | Se elegían aparte | Fuera. El año es el de la fecha (en los 6 avisos que hay, coinciden). La prioridad no la cambió nadie (los 6, «alta», la de partida) y solo servía para poner «Prioridad alta» en *Avisos*; se conserva la que tenga cada aviso |
| Notas | Curso, año y tipo para cada nota, en índigo, firmadas «Equipo RRHH» y borradas sin preguntar | El texto y el curso; borrar pide confirmación. Hoy no hay ninguna nota (0 de 3.537 fichas) |
| Bolsa de reserva | Un segundo formulario dentro de la pestaña (curso de origen, curso de destino, año, dos tarjetas de colores, observaciones y otra alerta) que repetía con otros textos la ventana «Incluir en la bolsa» del directorio | El estado («En la bolsa para el curso 2027/28» o «No está en la bolsa») y «Incluir en la bolsa», que abre la misma ventana del directorio |
| Trazabilidad por cursos | Una tercera tarjeta con el historial | Fuera: ya está en la cabecera, en «Historial de cursos» |
| Mensajes | «Alerta para Curso 2027/28 (2027) guardada en Supabase.», «… retirado/a del curso 2026/27, incluido/a para 2027/28 y guardado/a en Bolsa de Reserva.», «Error al guardar en Bolsa de Reserva en Supabase.» | «Aviso guardado para el 01/05/2027.», «Nota guardada.», «Ficha de … en la bolsa: pasa al curso 2027/28.» y, si falla, «No se ha podido incluir en la bolsa. Revisa la conexión e inténtalo de nuevo.» |

**Arreglos**
- **Los avisos de quien pasa a la bolsa del curso siguiente no sonaban.** Al incluir a alguien en la
  bolsa «en el curso 2027/28», la ficha sale del directorio del 2026/27, pero *Avisos* solo buscaba
  entre las fichas del curso que se está viendo, que es 2026/27 al abrir la aplicación; y el aviso
  que pone la bolsa es para el 1 de mayo de 2027, en pleno curso 2026/27. Estaban así 5 de los 6
  avisos que hay. Ahora *Avisos* mira las fichas de todos los cursos y, al abrir una de otro curso,
  la aplicación pasa a ese curso y lo dice: «Esta ficha es del curso 2027/28: la aplicación pasa a
  ese curso.»
- En la ventana de la bolsa, con «Solo en la bolsa» el aviso se guarda con la ficha en Archivo y no
  sale hasta que se recupera; la ventana decía que aparecería el día elegido. Ahora dice lo que pasa.
- Si fallaba guardar el aviso o la nota, se perdía lo escrito. Ahora se queda en el formulario.
- En la cabecera, «Ver el seguimiento» ya no sale cuando la pestaña está abierta.
- Se borran dos ventanas que no abría nada y viajaban en la carga inicial: la vista previa de un
  candidato (`CandidateModal`, con la nota de relleno y estrellas) y la antigua «Nueva vacante»
  (`NewVacancyModal`, que creaba una vacante de Secundaria solo con el título).

**Más ligero**: la pestaña pasa de 970 a 444 líneas y se borran 336 de ventanas sin uso. La carga
inicial, de 315 a 304 KB, y la parte de Candidatos, de 197 a 179 KB.

**Verificación**: `tsc --noEmit` ✔ · `vite build` ✔ · pruebas en el navegador con los datos reales y
las escrituras bloqueadas ✔ (58 comprobaciones). La ficha con aviso enseña su estado, curso, fecha,
motivo y qué hacer; «Ver el seguimiento» abre la pestaña y deja de salir; guardar y «Marcar como
atendido», con la escritura bloqueada, avisan del fallo, no pierden lo escrito y dejan el aviso como
estaba; «Incluir en la bolsa» abre la ventana del directorio, que dice dónde sale el aviso según
el destino, y «Cancelar» la cierra. Una ficha sin
aviso propone el curso 2027/28 y el 1 de mayo de 2027, ofrece los cursos desde el 2026/27, el atajo
«15 de junio» y el cambio de curso mueven la fecha, y la nota espera a tener texto y, si falla, se
queda. Ni «Supabase», ni «·», ni prioridad, año o «Equipo RRHH». Sin desbordes a 390 px. *Avisos*
enseña los 6 avisos (antes, 1); abrir uno del curso 2027/28 pasa a ese curso, abre su ficha en
Próximo curso y la enseña en la bolsa. Sin errores. Rastreo de tics en toda la aplicación: 205, 32
y 136 → **200, 31 y 130**.

### PR 13 · Candidatos: los documentos de Drive a la vista

Objetivo: abrir el PDF que cada aspirante mandó con el formulario sin buscarlo, desde la lista o desde
la ficha.

**Qué se encontró** (contado sin abrir ningún dato): el formulario tiene una sola pregunta para subir
archivos, «Mi CV», y cada respuesta trae un archivo (162 de 162 en el registro del formulario). Las
3.537 fichas guardan el enlace a su PDF (3.535) o a su carpeta (2). Además, 13 fichas tienen 14
enlaces de Drive a otros archivos pegados en los comentarios de la candidatura. Ninguna tiene
documentos leídos de Drive (`driveIndexedDocs`).

| | Antes | Ahora |
|---|---|---|
| Lista de Candidatos | Para ver el CV había que abrir la ficha y buscarlo en «Más» | Cada fila lleva «CV» (o «Carpeta») junto al «⋯»: abre el PDF en Drive, en otra pestaña, sin abrir la ficha |
| Cabecera de la ficha | «Abrir el CV en Drive», escondido en «Más» | «Ver el CV» a la vista, junto al estado. Si hay más documentos, «Documentos (N)»: el CV del formulario primero y después «Otro documento» por cada enlace de Drive de los comentarios o documento leído de Drive, sin repetir |

`candidates/driveLink.ts` reúne los documentos de una ficha (`candidateDocumentLinks`): el CV o la
carpeta, los documentos leídos de Drive y los enlaces de Drive de los comentarios; la carpeta general
de la Fundación no cuenta.

**Verificación**: `tsc --noEmit` ✔ · `vite build` ✔ · pruebas en el navegador con los datos reales, las
escrituras bloqueadas y Drive simulado ✔ (25 comprobaciones): todas las filas de la primera página
llevan su enlace, con el `href` de su ficha, en otra pestaña y sin abrir la ficha; «Ver el CV» abre el
CV y ya no está en «Más»; una ficha con enlaces en los comentarios enseña «Documentos (2)» con «CV del
formulario» y «Otro documento», y cada uno abre el suyo; una ficha con carpeta enseña «Carpeta» en la
lista y «Abrir la carpeta» en la ficha. Sin desbordes a 390 px. Sin errores de la aplicación (el
entorno de pruebas no deja abrir la conexión de tiempo real). Rastreo de tics: sin
cambios (200, 31 y 130).

### PR 14 · Copia automática cada noche

Objetivo: que siempre haya una copia reciente de la base de datos sin que nadie tenga que acordarse
de descargarla.

**Qué se encontró**:
- El plan gratuito de Supabase no hace copias (§ 2.3).
- La copia de *Ajustes* tiene todo con lo que se trabaja (candidatos con su ficha, vacantes, archivo,
  calendario y ajustes), pero hay que descargarla a mano y no lleva el registro del formulario
  (`google_form_sync_logs`), la conexión con Google Forms (ajuste `google_forms_config`), el logo
  original (`backup_fundacion_logo_original`) ni la tabla antigua `admins` (3 filas; la aplicación ya
  no la usa). La estructura de la base de datos está en el repositorio (`supabase/schema.sql` y las
  migraciones).
- El repositorio no sirve para guardar copias: es público y llevan datos personales.
- La base de datos tiene 8 tablas. Leídas con la clave pública, como lo hará el script: 3.537
  candidatos (4 páginas de mil, de unos 4,5 MB), 16 vacantes, 18 colegios, 38 registros de archivo,
  5 ajustes, 0 citas, 162 registros del formulario y 3 administradores; unos 17 MB en total.

| | Antes | Ahora |
|---|---|---|
| Copias | Solo a mano, desde *Ajustes* | Además, cada noche hacia las 3 (hora de Madrid), las 8 tablas en un archivo comprimido (unos 2 o 3 MB) en la carpeta «Copias de seguridad de Selección» de Google Drive. Se guardan 30 días |
| Avisos | Ninguno | Un correo si la copia falla o sale con menos del 80 % de los candidatos de la anterior; ese día no se borra ninguna copia antigua |
| *Ajustes → Copias de seguridad* | «Recuperar datos» hablaba de Supabase | «Copia automática cada noche»: cuatro pasos, «Copiar el código» (con la dirección y la clave pública ya puestas), «Abrir Apps Script» y «Ver el código». Si el navegador no deja copiar, el código queda abierto y seleccionado. «Recuperar datos», en lenguaje llano |

`services/backupAppsScript.ts` genera el script (`buildDailyBackupAppsScript`). `instalar()` deja un
solo activador diario, aunque se ejecute dos veces, y hace la primera copia. `hacerCopia()` lee cada
tabla de mil en mil y en orden (por `id`; `admins`, por `uid`) y guarda
`copia_seleccion_AAAA-MM-DD_HHMM.json.gz`, con el formato `consolacion-seleccion-tablas` v1: el
recuento de cada tabla en `filas` y sus filas, tal cual, en `tablas`. Solo borra de esa carpeta los
archivos `copia_seleccion_*` de más de 30 días, y si la carpeta desaparece crea otra. Las dos tablas
que pueden faltar en otra instalación (`google_form_sync_logs` y `admins`) se saltan; si falta
cualquier otra, o la copia sale sin candidatos, es un fallo y llega el correo.

**Límites**: la copia queda en el Drive de la cuenta que instala el script. Lee con la clave pública,
que hoy puede leerlo todo (§ 2.2): cuando el bloque de autenticación cierre la base de datos, la copia
fallará y avisará, y habrá que darle una clave de solo lectura guardada en las propiedades del
script, nunca en el código. Apps Script corta cada ejecución a los 6 minutos (la copia tarda
segundos) y cada respuesta de la base de datos a los 50 MB (hoy, unos 4,5 MB por página); el archivo
entero, sin comprimir, pesa 17 MB: conviene revisarlo hacia los 10.000 candidatos. Recuperar desde una
copia sigue siendo una tarea técnica.

**Verificación**: `tsc --noEmit` ✔ · `vite build` ✔ · el script, ejecutado con los servicios de
Google simulados y los 3.537 candidatos reales ✔ (27 comprobaciones): un solo activador diario a las
3 de Madrid aunque se instale dos veces; la carpeta y un archivo comprimido con todos los candidatos,
en su orden, y el recuento de cada tabla; páginas de mil; ningún correo si todo va bien. Borra solo
las copias de más de 30 días. Con una bajada fuerte avisa y no borra; con un error 500 avisa, falla
y no deja archivo; sin candidatos, falla. Salta las tablas opcionales que faltan, no las
imprescindibles, y vuelve a crear la carpeta si está en la papelera. Las consultas exactas del
script, contra la base de datos real, responden todas. Pruebas en el navegador con las escrituras
bloqueadas ✔ (19 comprobaciones): las tres secciones en orden, los cuatro pasos, «Abrir Apps Script»
en otra pestaña y el código plegado; «Copiar el código» copia lo mismo que enseña «Ver el código», con
la dirección y la clave reales, y es JavaScript válido; sin portapapeles, el código se abre y queda
seleccionado. Sin desbordes a 390 px. Sin errores de la aplicación. Rastreo de tics: sin cambios
(200, 31 y 130).

### Reparación de datos de las fichas importadas (12/12/2026, sin PR)

Objetivo: quitar de las fichas lo que la importación antigua dejó en la columna de al lado y la
entrevista que nunca ocurrió (§ 7, *Datos*), con el visto bueno del equipo.

**Cómo se hizo**: con la copia de *Ajustes* que el equipo descargó ese mismo día. Primero, un
recuento en seco con las mismas funciones que pintan los avisos en ámbar; después, una prueba con 3
fichas; al final, el resto. Cada ficha se escribió solo si nadie la había cambiado desde que se
leyó (si no, se volvía a leer y a calcular), y solo en los campos de la tabla, más su `updated_at`,
para que los navegadores abiertos recojan el cambio. Las fichas del archivo siguieron las mismas
reglas.

| Reparación | Fichas activas | Archivadas |
|---|---|---|
| 1. Prácticas: marcar la casilla donde el centro decía «Sí» | 155 (otras 4 ya la tenían) | 1 |
| 1. Prácticas: vaciar el centro donde decía «Sí» o «No» | 3.218 | 15 |
| 2. Segunda titulación: vaciar los estudios cuando eran el año de la primera | 2.353 | 10 |
| 3. Vacante: vaciarla cuando era la lista de colegios (todas tienen sus colegios de interés) | 3.321 | 16 |
| 4. Entrevista importada: quitar la fecha y el tribunal (el resultado sigue «En Proceso») | 3.508 | 14 |
| 4. Fecha del alta guardada como fecha de entrevista: quitarla | 4 | — |
| **Fichas cambiadas** | **3.513 de 3.537** | **17 de 21** |

**Lo que no se tocó**: las 9 fichas cuya segunda titulación es un año distinto del de la primera
(puede ser una titulación de verdad sin nombre); la universidad (57 fichas) y el año (58) de las
segundas titulaciones; y los idiomas, la DECA y las menciones del máster, que la criba ya lee bien
(§ 7).

**Resultado**: 0 errores y 0 conflictos. Cada ficha, releída, coincide con lo previsto, y no queda
ningún aviso en ámbar de estos cuatro tipos, tampoco en el archivo. Buscar «comité» devuelve 4
fichas (las que tienen otro resultado u otros entrevistadores), no 3.512. Mientras se aplicaba, la
tabla pasó de 3.537 a 3.536 fichas: alguien eliminó una de las 24 que no había que tocar. Una ficha
reparada se editó desde la aplicación un minuto después y sigue sin avisos.

**Efecto en la criba**, medido con el motor de la aplicación en las 16 vacantes, con sus opciones
por defecto y con las fichas como estaban antes y como quedaron:
- Los aptos son los mismos en las 16 vacantes.
- El orden cambia en 12, entre aspirantes empatados en todos los criterios. El último desempate es
  el baremo automático del CV, que daba un 8 sobre 10 en formación complementaria a quien tenía algo
  en la segunda titulación, aunque fuera el año; ahora el año no suma. En 4 vacantes entran 2
  personas nuevas entre las 10 primeras, y en una («orientador primaria») cambia la primera. La
  afinidad que se ve cambia una décima en 32 filas.
- Medidas por separado, las reparaciones 1, 3 y 4 no cambian nada en la criba: todo el cambio viene
  de la 2. Esto corrige lo que se dijo en la PR 11: el año no decidía quién es apto, pero sí
  desempataba.

**Para deshacer**: la copia de *Ajustes* del 12/12/2026 tiene las fichas como estaban.

### PR 15 · Columnas de Candidatos y Vacantes

Objetivo: que el nombre no se quede con todo el ancho de la tabla y que las columnas del final
(Registro, Estado, «CV» y ⋯) tengan aire.

**Qué se encontró**: la primera columna llevaba `w-full` y se quedaba con todo el sobrante. A
1920 px, en Candidatos, «Aspirante» medía 769 px y dejaba de media 600 px vacíos tras el nombre,
con Registro, Estado y las acciones apretados contra el borde. Perfil y Colegios tenían además un
tope fijo (`max-w-56` y `max-w-48`) que recortaba el texto aunque sobrara sitio. En Vacantes pasaba
lo mismo con «Vacante» (836 px, 703 vacíos) y los topes de Centro y Responsable. A 1280 px, al
revés: el nombre se recortaba.

| Pantalla | Antes | Ahora |
|---|---|---|
| Candidatos, 1920 px | Aspirante 769 px, 600 vacíos tras el nombre; Registro 107, Estado 114 y acciones 120 | Aspirante 407, 239 vacíos; Perfil 345, Colegios 251, Registro 157, Estado 168 y acciones 199 |
| Candidatos, 1440 px | Aspirante 289; acciones 120 | Aspirante 282; acciones 136 |
| Candidatos, 1280 px | Aspirante 129: nombres recortados | Aspirante 211: nombres enteros. Perfil (177) y Colegios (146) recortan con «…» y se leen enteros al pasar el ratón |
| Candidatos, 390 px | Aspirante 94 | Aspirante 118: el enlace al CV enseña solo el icono |
| Vacantes, 1920 px | Vacante 836, 703 vacíos; acciones 52 | Vacante 532, 399 vacíos; Centro 282, Responsable 251 y acciones 78 |
| Vacantes, 1440 y 1280 px | Vacante 525 y 365 | Vacante 369 y 315 |

**Cómo**: anchos en proporción solo desde 1280 px: Aspirante 26 %, Perfil 22 % y Colegios 16 %;
Vacante 34 %, Centro 18 % y, desde 1536 px, Responsable 16 %. Las celdas de texto llevan `max-w-0`
y recortan con «…»; lo que sobra va a las columnas del final, que desde 1280 px tienen más margen y
más separación entre «CV» y ⋯. En el móvil, el enlace al CV enseña solo el icono (el lector de
pantalla sigue diciendo «CV de …, en Google Drive») y el nombre gana ese sitio.

**Verificación**: `tsc --noEmit` ✔ · `vite build` ✔ · mediciones en el navegador con las escrituras
bloqueadas a 1920, 1440, 1280, 768 y 390 px, antes y después: sin desbordes ni errores de la
aplicación; a 768 px, igual que antes. Rastreo de tics: sin cambios (200, 31 y 130).

### PR 16 · Informe técnico y de privacidad (15/12/2026)

Informe para el equipo en Claude Docs, *Informe técnico de la Plataforma de Selección y Talento*:
cómo está hecha y cómo se publica, base de datos, dónde están hoy los datos, privacidad, lo que
pide la ley y alternativas en tres niveles con su coste. Esta PR solo anota aquí lo nuevo que salió
al prepararlo: los despliegues antiguos de Vercel y el tráfico del repositorio (§ 2.1), y la copia
del navegador, los contratos de encargo, la conservación y la librería `xlsx` (§ 7).

---

## 5. SQL de rendimiento en Supabase (PR 2)

✅ **Aplicado el 12/12/2026.** La comprobación del final listó las cinco tablas con tiempo real.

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

## 6. Sistema de diseño: reglas y lo que queda

Una herramienta sobria y luminosa, como un claustro: lo importante (personas, plazas, decisiones)
destaca sin esfuerzo. Estas reglas valen para todo lo que se toque a partir de ahora.

**Tokens** (`src/index.css`)
- **Marca**: `brand-50…950`, que cambia con el tema (`data-theme` en `<html>`). Es el único color de
  acción: botón principal, enlaces, foco, selección.
- **Neutros**: `neutral-50…950` (piedra, cálidos). Texto principal `neutral-900`, secundario
  `neutral-500`, bordes `neutral-200`, separadores `neutral-100`.
- **Colores con significado fijo**: ámbar = plazo o dato que pide atención; verde esmeralda =
  correcto; rosa = error o borrado. Nada más lleva color.
- **Letra**: 11 px (`text-2xs`) solo para metadatos de tablas densas; 12 px (`text-xs`) para textos
  de apoyo; 14 px (`text-sm`) para el cuerpo; títulos de bloque 16 px seminegrita; título de página
  24 px. Mayúsculas solo en siglas.
- **Radios**: 8 px (`rounded-lg`: botones, campos), 12 px (`rounded-xl`: piezas internas), 16 px
  (`rounded-2xl`: bloques). **Sombras**: `shadow-xs` en bloques; las grandes solo en ventanas.

**Componentes** (`src/components/ui/`)
- `PageHeader`: título de la pantalla, descripción opcional y acciones a la derecha. **Un solo
  botón principal por pantalla**; el resto, secundarios o discretos.
- `Section`: bloque blanco con borde fino, título, acciones y pie («Ver todas →»).
- `StatCard`: una cifra con su explicación; si se puede pulsar, es un botón de verdad.
- `Button` (`primary`, `secondary`, `ghost`, `danger`; tamaños 32 y 40 px) y `SegmentedControl`
  para cambiar de vista. `destructive` (rojo lleno) solo para el botón que confirma un borrado.
- `Dialog` para toda ventana nueva (título, descripción, cuerpo y pie con las acciones a la
  derecha); `ConfirmDialog` antes de cualquier acción que no se pueda deshacer.
- `ActionMenu` («⋯») para las acciones secundarias de una fila: la fila solo enseña datos. Con
  `buttonText` sirve también para el menú «Más» de una cabecera, que guarda las acciones de
  uso ocasional (importar, exportar, imprimir) y deja un solo botón principal.
- `StatusLabel` para estados: un punto de color y el texto, sin píldoras.
- `SearchField` y `Select` para las barras de filtros: misma altura (36 px) y el filtro aplicado
  se marca con el color de marca.
- En los formularios, todos los campos con `FIELD_CLASSES` (40 px) o `TEXTAREA_CLASSES`; las
  opciones de sí o no, con `Switch` (interruptor con su explicación) o con casillas cuando son
  varias a la vez; los filtros que se activan y desactivan, con `ToggleChip`.
- Toda ventana grande usa `useDialogPanel`: el foco entra al abrir y vuelve al cerrar, y Escape
  cierra (si hay cambios sin guardar, se pregunta antes con `ConfirmDialog`).
- Las ventanas se pintan en su sitio, sin portal: una capa `fixed inset-0` no debe llevar margen
  (lo garantiza una regla de `index.css`).
- Los avisos flotantes van en una región `aria-live` que existe siempre, con el texto solo, sin
  icono; cada aviso nuevo reinicia el temporizador (Vacantes y Candidatos).
- Las partes de una ficha son pestañas de verdad (`role="tab"`, flechas, Inicio y Fin),
  subrayadas en el color de marca, sin números ni colores.
- Un formulario que se edita en la propia página (la ficha) no se guarda solo: al cambiar algo
  aparece abajo «Hay cambios sin guardar» con «Descartar» y «Guardar cambios», que es entonces el
  único botón principal. Salir pregunta antes («¿Salir sin guardar?», «Seguir editando»). Lo que
  se cambia con un clic (un estado, un aviso) se guarda al momento y solo eso.
- Para elegir un estado, `ActionMenu` con `checked` y el punto del estado en el botón
  (`buttonIcon` con `StatusDot`). Etiqueta, campo y ayuda, con `FormField`.
- **Nunca se rellena un dato que falta**: ni notas, ni niveles, ni archivos, fechas o sellos de
  ejemplo. Si no consta, no se enseña (o se dice que no consta).
- **Un dato que parece descolocado se enseña tal cual**, con una nota en ámbar debajo
  (`FormField hintTone="attention"`) que dice lo que parece («Es un año, no unos estudios.»). La
  pantalla no lo corrige ni lo reinterpreta: eso se decide y se hace en la base de datos.
- Un sí o no es una casilla (`CheckboxField`), con su etiqueta al lado y, si hace falta, una
  ayuda debajo; nunca dos botones de colores. Un desplegable incluye siempre el valor guardado,
  aunque no sea una de sus opciones, para no enseñar otro en su lugar.
- La ficha no guarda copias de documentos ni datos bancarios: anota lo que se ha entregado y enlaza
  la carpeta de Drive.
- Una nota, una media o un baremo solo aparecen si alguien ha puntuado. Lo que no se ha valorado
  dice «Sin valorar» y no cuenta como un cero.
- **El papel dice lo mismo que la pantalla.** Una ficha imprimible enseña lo guardado, con «No
  consta» donde falta y las mismas notas; nunca sellos («✓ Válido»), notas ni textos escritos de
  antemano. Se eligen las partes que salen y, si hace falta, que salga anónima.
- Para imprimir, `printElementCleanly(hoja, orientación, título)`: el título es el nombre que el
  navegador propone al guardar en PDF. Un `<header>` dentro de la hoja lleva la clase
  `print-header`, o la impresión lo oculta. Para descargar el PDF, `exportElementToPdf` con
  `pagebreakMode: ['css', 'legacy']` si la hoja marca sus filas con `break-inside-avoid`; cada fila
  es un bloque propio, porque dentro de una rejilla html2pdf no sabe pasarla a la página siguiente.
- **Lo que exporta `ui/index.ts` entra en el JavaScript inicial.** Las piezas grandes (ventana,
  menú, campos) se importan por su ruta desde las pantallas que se cargan aparte.
- **Textos**: los títulos escritos en mayúsculas se muestran en tipo oración con
  `displayCase` (respeta siglas); los centros, por su nombre corto (`schoolShortName`); los años,
  con `yearsLabel` («1 año», «3 años»); los nombres de personas y lugares escritos en mayúsculas,
  con `displayProperName`. Los datos se separan con comas o en líneas, nunca con «·». Las cifras,
  con `formatCount` (cifras en español: «3530», «10.000»), nunca con `toLocaleString()` sin idioma.

**Lo que queda, por orden de uso** (checklist en [`DSB-REPASO.md`](DSB-REPASO.md))
1. ~~Vacantes (docentes y no docentes)~~: hecho en la PR 5.
2. ~~Formulario de vacante y criba~~: hecho en la PR 6. Queda trocear el formulario (2.726 líneas)
   en bloques y repasar las fichas imprimibles, que se dejan para el paso de impresión.
3. Candidatos: ~~directorio~~ (hecho en la PR 7), ~~marco de la ficha y datos personales~~ (PR 8),
   ~~Titulación, Candidatura y Documentación~~ (PR 9), ~~Valoración y ficha imprimible~~ (PR 10) y
   ~~Próximo curso~~ (PR 12; la vista previa de un candidato no la abría nada y se ha borrado).
   Quedan:
   - Las altas: nuevo candidato, importar desde CSV, Formularios Google y la ventana de duplicados.
     La plantilla de una ficha sin datos (`getEmptyCandidateDetails`) aún pone etapa «Secundaria»,
     vacante «Docencia» y «Alta Manual» cuando no constan, y la referencia «Ref: 01/2026».
   - Las demás fichas imprimibles (listado del directorio, vacante, criba, comparar e informes)
     con las reglas de la PR 10; sus PDF ya salen con los colores bien.
4. Calendario (la cabecera se parte en dos líneas), Informes (botones de siete colores), Comparar
   (pestañas de colores que se desbordan), Archivo («1 cursos registrados»; «Borrado total» en la
   cabecera, demasiado a mano) y la búsqueda por palabras.
5. Ajustes, lo último.

---

## 7. Hallazgos pendientes (por prioridad)

### ~~Funciones que decían funcionar y no lo hacían~~ (resuelto en la PR 4)
- ~~La copia de seguridad de *Ajustes* era simulada~~ y ~~*Vacante específica* leía una lista
  vacía~~: ver PR 4.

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
6. Al cerrar la base de datos, la copia automática cada noche (PR 14) dejará de poder leerla con la
   clave pública: necesitará una clave de solo lectura guardada en las propiedades del script.
7. La copia de las fichas en el navegador (IndexedDB `consolacion-seleccion`) no se borra al cerrar
   sesión: `idbClear` (`src/services/localCache.ts`) no se llama en ningún sitio.
8. Contratos de encargo (RGPD, art. 28): Vercel solo lo ofrece en Pro y Enterprise
   ([DPA](https://vercel.com/legal/dpa)); el de Supabase va con sus condiciones de servicio e
   incluye las cláusulas tipo de la UE ([DPA](https://supabase.com/legal/dpa)).
9. Conservación sin plazo: el archivo guarda la ficha entera para siempre, y
   `google_form_sync_logs` repite nombre, correo y la respuesta entera (225 filas el 15/12/2026).
   El plazo lo fija la Fundación con la persona Delegada de Protección de Datos.

### Datos
- Hay 1 candidato importado a partir de la fila de cabecera de un CSV ("Marca temporal" en
  `raw_data`): revisar y eliminar.
- Hay 2 fichas que comparten DNI y correo: la misma persona inscrita dos veces. El directorio
  avisa; se revisan en *Más → Buscar duplicados*.
- Los cambios hechos fuera de la aplicación sin tocar `updated_at` solo se recogen en la descarga
  completa diaria hasta que se ejecute el SQL de la PR 2 (§ 5).
- ~~El panel muestra "3.459 docentes · 200 PAS" (3.659) con 3.530 candidatos activos~~: resuelto en
  la PR 3 (cada candidato cuenta una vez: docente, PAS o ambos).
- **La vacante de la Sede (auxiliar administrativo) no tiene ningún apto** porque ningún candidato ha
  marcado la Sede entre sus colegios de interés (0 de 3.536), y la criba exige haber elegido el colegio
  o su zona. Si el formulario no ofrece la Sede, conviene añadirla; mientras tanto, en la criba de esa
  vacante se puede cambiar el criterio *Colegio* por *Zona de residencia*. No se ha cambiado la regla:
  es una decisión del equipo.
- **La nota (`rating`) vale 4,8 en las 3.537 fichas**: es un valor de relleno, no una valoración, y
  ninguna ficha tiene baremo calculado. La ficha ya no la enseña; aún sale con estrellas en
  Comparar, en el listado imprimible del directorio («Media Baremación … / 5.0»), en la ficha
  imprimible de la vacante y en la importación de *Ajustes*. Se quita con esas pantallas.
- **Columnas descolocadas en la importación antigua.** Las 171 fichas que guardan la respuesta
  original del formulario tienen cada dato en su sitio (el inglés trae un nivel en 114 y «Sí» o
  «No» en 5). En las otras 3.365, importadas de un CSV anterior, varios campos traen la respuesta
  de la columna de al lado:
  - Segunda titulación: un año en 2.357 fichas, casi siempre el de la primera titulación (2.348).
    Reparado el 12/12/2026 (§ 4).
  - Máster: una mención de Magisterio en 874 (Pedagogía Terapéutica, Inglés, Educación Física,
    Audición y Lenguaje…).
  - Idiomas (3.096 fichas): el «Sí» o «No» de inglés parece la respuesta a DECA, el francés trae el
    nivel de inglés y el valenciano muchas veces no llegó a importarse. La DECA quedó sin marcar
    (4 de 3.096). Las pruebas, en la PR 11.
  - Centro de prácticas: «Sí» o «No» en 3.212 (la respuesta a si hizo prácticas en un colegio de
    la red), con la casilla de prácticas marcada en 5. Reparado el 12/12/2026 (§ 4).
  - Vacante: la lista de colegios que eligió en 3.316, que ya consta en sus colegios de interés.
    Reparado el 12/12/2026 (§ 4).

  La ficha enseña cada dato tal cual con un aviso en ámbar, sin cambiarlo (PR 9 y PR 11); tras la
  reparación del 12/12/2026 solo quedan los de idiomas y máster. La criba los lee donde están de
  verdad desde la PR 11: el inglés en la casilla de francés, la mención no como máster y el
  valenciano que falta como «sin comprobar». El año de la segunda titulación no decidía quién es
  apto, pero sí desempataba hasta la reparación (§ 4).

  **Reparación aplicada el 12/12/2026** en prácticas, segunda titulación y vacante (§ 4).

  Los idiomas, la DECA y las menciones se podrían recolocar (el nivel de francés a inglés, el «Sí» o
  «No» de inglés a DECA, la mención del máster a su especialidad), pero no se ha propuesto: las
  pruebas son fuertes y aun así es una deducción, y el valenciano perdido no se puede recuperar sin
  el CSV original. La criba ya los lee bien sin tocarlos (PR 11).
- **La importación de CSV (`csvParser.ts`) rellena lo que falta con datos de ejemplo**: teléfono
  600000000, correo `{DNI}@consolacion.edu`, 3 años de experiencia si no consta el año del título,
  «Grado Universitario», nota 4,8 y un nombre de archivo de CV hecho con el nombre de la persona.
  Se quita con las altas. La entrevista que no había ocurrido (la fecha del día, «Comité de
  Selección Colegios Consolación» y «En Proceso») ya no la pone (PR 10). La que dejó en 3.508
  fichas, y la fecha del alta que 4 fichas creadas en la aplicación guardaron como entrevista, se
  quitaron el 12/12/2026 (§ 4).
- El script de Google Forms (`supabase.ts`) y la importación de CSV (`csvParser.ts`) ponen
  `bilingual_level = C1` cuando hay valenciano o catalán, aunque no conste el inglés, y si no hay
  CV dejan como enlace de Drive la carpeta general. Se corrige con *Ajustes* y las altas.
- Las 25 fichas que llegan por el formulario comparten la referencia «Ref: GF/2026»: su ficha
  anónima no se puede devolver a su aspirante. Conviene numerarlas al llegar (altas).
- **La criba desempata con el baremo automático del CV** (`buildValoracionAutomatica`, peso 0,5 o
  0,2), que parte de valores inventados (un 6 sobre 10 en metodologías sin ningún dato). Ya no se
  enseña en la ficha; la exportación a Drive de *Ajustes* también lo usa. Revisar si el desempate
  debe ser solo con datos que consten, con Ajustes. La reparación del 12/12/2026 le quitó una de
  esas entradas, el año en la segunda titulación, y cambió el orden de los empatados en 12 vacantes
  (§ 4).
- ~~La búsqueda por palabras indexa la entrevista importada («Entrevistadores: Comité de
  Selección…»): buscar «comité» devuelve casi todas las fichas~~: resuelto con la reparación del
  12/12/2026 (ahora devuelve 4).
- 18 fichas tienen en la lista un nombre distinto del de sus datos personales (y una, las mismas
  palabras en otro orden). La cabecera de la ficha usa el de la lista; al cambiar el nombre en la
  ficha y guardar, se igualan.
- **Ningún candidato tiene todavía el texto de su CV leído** (0 de 3.536). La búsqueda por palabras
  clave de las vacantes no docentes trabaja solo con el perfil (titulación, vacante pedida,
  comentarios). Para que lea los CV hay que pulsar *Leer PDFs de CV (Drive)* en la criba de una
  vacante no docente.
- Sembrado automático de examinadores por colegio (`fundacionStorage.ts`): si la lista de
  examinadores quedara vacía en Supabase, un navegador nuevo la rellenaría y la subiría. Hoy no ocurre
  (la lista por defecto ya trae examinadores), pero conviene que solo se siembre a petición desde
  *Ajustes*.

### Interfaz (bloques 5 y 6)
- El formulario de vacante ya se abre en 0,5 s (PR 5) y se cierra con Escape (PR 6), pero sigue
  siendo un único componente de 2.726 líneas. Trocearlo por bloques (datos, perfil, criterios,
  estado, candidatos y criba) cuando haya que volver a tocarlo.
- La ventana de duplicados no se cierra con Escape y sigue con el estilo antiguo, igual que
  «Nuevo candidato» e «Importar desde CSV»: van con el bloque de altas.
- Los avisos de la cita, de las altas, del Archivo, de las vacantes y de *Ajustes* (y la etiqueta
  «Supabase configurado» de su cabecera) siguen diciendo «Supabase»,
  «registrado/a» o «¡…!»; se reescriben con esas pantallas. Los de guardar y cambiar el estado ya
  están en castellano llano (PR 8), igual que los de Próximo curso y la bolsa (PR 12), y Titulación,
  Candidatura y Documentación ya no tienen avisos propios: sus cambios esperan en la barra de la
  ficha (PR 9).
- *Avisos* (el cajón de recordatorios) pone los avisos de seguimiento en «Próximos 15 días» aunque
  falten meses, separa los datos con «·» y escribe la fecha como 2027-05-01. Se rehace con el
  Calendario.
- El curso que se ve vuelve a 2026/27 cada vez que se abre la aplicación (está fijo en el código) y
  el selector del Panel solo ofrece de 2025/26 a 2027/28, aunque la ventana de la bolsa deja elegir
  hasta 2028/29: una ficha que se pase a la bolsa de 2028/29 no se vería en ningún directorio. Hay
  que decidir cómo se cambia de curso cada septiembre (con Ajustes).
- Cada pantalla pinta su propio aviso flotante (App, Ajustes, Informes, Calendario, Comparar,
  Archivo y las ventanas de impresión), casi todos con destellos y sin anunciarse a los lectores de
  pantalla. Con el marco común, convertir el de Vacantes y Candidatos en componente de `ui/`.
- Al archivar, si falla la escritura en Supabase, `App.tsx` avisa del error pero no lo devuelve, y
  la pantalla dice además «archivada». Hay que decidir allí si se deshace el movimiento y devolver
  el error a quien archiva.
- Cinco pantallas más (Informes, Archivo, Calendario, la cita y el formulario) copian y reordenan
  la lista de centros cada una por su cuenta; al rehacerlas, usar una sola lista ordenada.
- El tema de color guarda campos que ya no usa nadie (degradados de la antigua cabecera, estilo del
  elemento activo de la barra lateral); solo los lee la vista previa de *Ajustes → Apariencia*. Se
  limpiarán con *Ajustes*.
- El módulo de Google Forms del panel descarga 150 registros de sincronización con su contenido
  completo (83 KB) en cada arranque.
- La imagen de cabecera es una fotografía genérica generada por IA, no un colegio de Consolación:
  proponer una fotografía real de la red (arquitectura, luz, comunidad educativa).

### Código
- 67 exportaciones sin uso (informe `knip`), casi todas funciones que solo se usan dentro de su
  archivo. Se irán limpiando al tocar cada módulo.
- ~~`src/utils/multilingualMatch.ts` se importa de forma estática y dinámica a la vez~~ (resuelto
  con el troceado del código en la PR 2).
- `xlsx` 0.18.5 tiene dos avisos de gravedad alta sin arreglo en npm
  ([GHSA-4r6h-8v6p-xvw6](https://github.com/advisories/GHSA-4r6h-8v6p-xvw6),
  [GHSA-5pgg-2g8v-p4x9](https://github.com/advisories/GHSA-5pgg-2g8v-p4x9)). Se usa al importar
  colegios desde Excel (`ExcelImportSchoolsModal.tsx`): el riesgo es abrir un archivo de fuera.
