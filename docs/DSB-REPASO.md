# Repaso de interfaz (checklist reanudable)

Repaso pantalla a pantalla para aplicar el sistema de diseño (reglas en
[`AUDITORIA.md` § 6](AUDITORIA.md#6-sistema-de-diseño-reglas-y-lo-que-queda)). Cada pantalla pasa por
tres pasadas: **pulido** (peor caso de datos, saltos de diseño, móvil, animaciones y criterio),
**antitics** (lo que delata una interfaz hecha en serie: rótulos en mayúsculas, píldoras, degradados,
franjas de color, puntitos «·» entre datos, texto de relleno) y **detalles** (radios concéntricos,
sombras, iconos, zonas táctiles, cifras tabulares, alineación).

Al retomar: seguir por la primera casilla sin marcar. Un commit por pantalla y pasada; `tsc` y
`vite build` entre pasos; capturas antes y después con los datos reales y las escrituras bloqueadas.

## 0. Fundamentos

- [x] Tokens en `src/index.css`: marca por tema, neutros cálidos, tamaño mínimo de 11 px, tres radios,
      foco visible, movimiento reducido (PR 4).
- [x] Componentes base en `src/components/ui/`: `Button`, `PageHeader`, `Section`, `StatCard`,
      `SegmentedControl` (PR 4).
- [x] Etiqueta de estado (`StatusLabel`), buscador y desplegable (`Field`), ventana (`Dialog`),
      confirmación (`ConfirmDialog`), menú de acciones (`ActionMenu`) y botón `destructive` (PR 5).
- [x] Formularios: clases de campo comunes (`FIELD_CLASSES`, `TEXTAREA_CLASSES`), interruptor
      (`Switch`), filtro que se activa con un clic (`ToggleChip`) y foco y Escape de las ventanas
      grandes (`useDialogPanel`) (PR 6).
- [x] Nombres propios escritos en mayúsculas (`displayProperName`) y menú con texto para la
      cabecera (`ActionMenu` con `buttonText`) (PR 7).
- [x] Campo con su etiqueta y su ayuda enlazadas (`FormField`), punto de color del estado
      (`StatusDot`) y menú de una sola elección con la marca en la opción actual (`ActionMenu` con
      `checked` y `buttonIcon`) (PR 8).
- [x] Pestañas de verdad y barra de cambios sin guardar: se usan en la ficha del aspirante
      (§ 6 de la auditoría). Se sacan a `ui/` cuando las pida otra pantalla.
- [x] Casilla con su etiqueta y su ayuda (`CheckboxField`) y ayuda en ámbar para avisar de un dato
      que parece descolocado (`FormField` con `hintTone="attention"`) (PR 9).
- [x] Hoja imprimible que dice lo mismo que la pantalla: partes a elegir, ficha anónima, «No
      consta», filas que no se parten y títulos que no se quedan solos al pie; PDF con los colores
      bien en toda la aplicación (`pdfExport.ts`) (PR 10).
- [ ] Tabla y estado vacío como componentes: Vacantes y Candidatos ya se dibujan igual (cabecera
      gris, filas con separador, menú «⋯» al final, estado vacío con «Quitar filtros»), pero cada
      una lo escribe a mano. Se sacan a `ui/` cuando los pida una tercera pantalla (Archivo o
      Informes).
- [ ] Aviso flotante como componente: hoy cada pantalla pinta el suyo (§ 7 de la auditoría).

## 1. Pantallas (por orden de uso)

| # | Pantalla | Archivos principales | Estado |
|---|----------|----------------------|--------|
| 1 | Marco común: barra lateral | `Sidebar.tsx` | [x] PR 4 |
| 1b | Marco común: buscador, avisos, cerrar sesión | `SearchModal.tsx`, `calendar/RemindersDrawerModal.tsx`, `LogoutModal.tsx` | [ ] |
| 2 | Panel | `DashboardHeader.tsx`, `panel/*`, `VacanciesBlock.tsx`, `RecentGoogleFormsModule.tsx` | [x] PR 4 |
| 3 | Vacantes (docentes y no docentes) | `vacancies/VacanciesView.tsx` | [x] PR 5 |
| 4 | Vacante: formulario y criba | `vacancies/VacancyFormModal.tsx`, `vacancies/VacancyCandidateMatchModal.tsx`, `vacancies/CandidateColegiosInteresBadge.tsx` | [x] PR 6 (queda trocear el formulario) |
| 5 | Candidatos: directorio | `candidates/CandidatesView.tsx`, `candidates/AssignCandidateToVacancyModal.tsx` | [x] PR 7 |
| 6 | Candidatos: ficha del aspirante (cabecera, pestañas, guardar y datos personales) | `candidates/CandidateProfileHeader.tsx`, `candidates/TabPersonal.tsx`, `candidates/candidateStatus.ts` | [x] PR 8 |
| 6b | Candidatos: pestañas Titulación, Candidatura y Documentación | `candidates/TabTitulacion.tsx`, `candidates/TabPostulaA.tsx`, `candidates/TabAdministracion.tsx`, `candidates/fichaHints.ts` | [x] PR 9 |
| 6c | Candidatos: Valoración y la ficha imprimible | `candidates/TabValoracion.tsx`, `candidates/valoracionModel.ts`, `candidates/CandidatePrintModal.tsx` | [x] PR 10 |
| 6d | Candidatos: Próximo curso (la vista previa de un candidato, sin uso, se borra) | `candidates/TabProximoCurso.tsx` | [x] PR 12 |
| 7 | Candidatos: altas e importación | `candidates/NewCandidateModal.tsx`, `candidates/MassiveCsvImportModal.tsx`, `candidates/FormImportView.tsx`, `candidates/DuplicateCandidatesPanel.tsx` | [ ] siguiente |
| 8 | Calendario | `calendar/CalendarView.tsx`, `calendar/EventDetailModal.tsx` | [ ] |
| 9 | Listados e informes | `reports/ReportsView.tsx`, `reports/ScheduledReportModal.tsx` | [ ] |
| 10 | Comparar | `compare/CompareView.tsx`, `compare/ShareCommitteeModal.tsx` | [ ] |
| 11 | Archivo e histórico | `archive/ArchiveView.tsx` | [ ] |
| 12 | Búsqueda por palabras | `search/KeywordSearchView.tsx` | [ ] |
| 13 | Impresión (listado, vacante, criba, comparar, informes) | `*PrintModal.tsx` | [ ] la ficha del aspirante, hecha en la PR 10 |
| 14 | Ajustes (lo último) | `settings/*` | [ ] |
| — | Inicio de sesión | `auth/LoginView.tsx` | aplazado con la autenticación |

## 2. Inventario de tics (sloplint, toda la aplicación)

| Momento | Fallos | Reflejos | Avisos |
|---------|-------:|---------:|-------:|
| Antes de la PR 4 | 635 | 67 | 236 |
| Después de la PR 4 | 306 | 50 | 164 |
| Después de la PR 5 (Vacantes) | 290 | 44 | 159 |
| Después de la PR 6 (formulario y criba) | 245 | 44 | 154 |
| Después de la PR 7 (directorio de Candidatos) | 235 | 43 | 147 |
| Después de la PR 8 (ficha: marco y datos personales) | 223 | 41 | 147 |
| Después de la PR 9 (Titulación, Candidatura y Documentación) | 223 | 40 | 142 |
| Después de la PR 10 (Valoración y ficha imprimible) | 205 | 32 | 136 |
| Después de la PR 12 (Próximo curso) | 200 | 31 | 130 |

Los más repetidos antes de empezar: rótulos en mayúsculas espaciadas (271), `transition-all` (250),
letra monoespaciada fuera de códigos, efecto cristal, paleta sin tokens, puntitos «·» entre datos,
emojis, degradados y rótulos sobre los títulos. Se vuelve a medir al cerrar cada bloque.

Falsos positivos conocidos: «sin estilo de foco» (el foco es global, en `index.css`), «paleta por
defecto» con `neutral-*` (es nuestra gama cálida, redefinida como token) y «animación sin
alternativa para movimiento reducido» (también es global, en `index.css`).
