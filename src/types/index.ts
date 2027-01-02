export type NavItemId =
  | 'panel'
  | 'busqueda'
  | 'candidatos'
  | 'vacantes'
  | 'vacantes-no-docentes'
  | 'calendario'
  | 'listados'
  | 'comparar'
  | 'archivo'
  | 'ajustes';

export type ThemeId = 'academic-blue' | 'sage-emerald' | 'editorial-terracotta' | 'violet-berry';

export interface ThemeConfig {
  id: ThemeId;
  name: string;
  tagline: string;
  description: string;
  primaryColor: string;
  primaryBg: string;
  accentBadge: string;
  sidebarBg: string;
  sidebarActiveBg: string;
  sidebarText: string;
  sidebarMuted: string;
  bannerGradient: string;
  bannerBg: string;
  bannerTextColor: string;
  bannerAccent: string;
  borderSubtle: string;
  fontHeading: string;
}

export type CandidateStatus = 'En Proceso' | 'Entrevistado' | 'Descartado' | 'Apto' | 'Contratado';

export interface PersonalInfo {
  dni: string;
  apellidos: string;
  nombre: string;
  fechaNacimiento: string;
  telefono: string;
  email: string;
  ciudad: string;
  provincia: string;
  fotoCarnetUrl?: string;
  cvArchivo?: string;
  cvTamano?: string;
  cvFechaSubida?: string;
  cvTextoExtraido?: string;
}

export interface DegreeInfo {
  estudios: string;
  universidad: string;
  anioFinalizacion: string;
  documentoAdjunto?: DocumentUpload;
}

export interface TitulacionInfo {
  primeraTitulacion: DegreeInfo;
  segundaTitulacion?: DegreeInfo;
  especialidades: {
    infantil: boolean;
    primaria: boolean;
  };
  master: DegreeInfo & {
    deca: boolean; // Declaración Eclesiástica de Competencia Académica
    decaDocumentoAdjunto?: DocumentUpload;
  };
  idiomas: {
    ingles: string; // A1, A2, B1, B2, C1, C2
    frances: string;
    catalan: string;
    valenciano: string;
    certificacionIngles: string;
    certificadoCapacitacion: boolean;
    certificacionInglesDoc?: DocumentUpload;
    capacitacionDoc?: DocumentUpload;
  };
  documentosAdicionales?: Array<{
    id: string;
    titulo: string;
    entidad: string;
    anio: string;
    documento: DocumentUpload;
  }>;
}

export interface PostulaAInfo {
  practicasCurriculares: boolean;
  centroPracticas?: string;
  vinculacionConsolacion: string;
  nivelesEducativos: string[]; // Infantil, Primaria, Secundaria, Bachillerato, FP
  colegiosInteres: string[];
  vacanteEspecifica: string;
  comoConocioOferta: string;
  cvNombreArchivo?: string;
  cvTamano?: string;
  cvTextoExtraido?: string;
  comentarios?: string;
}

export interface DocumentUpload {
  estado: 'Pendiente' | 'Subido' | 'Válido' | 'Caducado';
  archivo?: string;
  fechaEmision?: string;
  tamano?: string;
  textoExtraido?: string;
}

export interface AdministracionInfo {
  formRetencionesIrpf: DocumentUpload;
  dniEscaneado: DocumentUpload;
  iban: string;
  certificadoBancario: DocumentUpload;
  certificadoDelitosSexuales: DocumentUpload & { fechaEmision: string };
  numSeguridadSocial: string;
  seguridadSocialAdjunto: DocumentUpload;
  nif: string;
  nifAdjunto: DocumentUpload;
  /** Copia de los títulos académicos (grado, máster…). */
  titulacionesAdjunto?: DocumentUpload;
  /** DECA (Declaración Eclesiástica de Competencia Académica). */
  decaAdjunto?: DocumentUpload;
  driveSyncStatus: 'sincronizado' | 'pendiente' | 'sincronizando';
  ultimaSincronizacionDrive?: string;
  documentosAdicionales?: Array<{
    id: string;
    tipo: string;
    descripcion: string;
    documento: DocumentUpload;
  }>;
}

export type TipoPuestoCV = 'docente' | 'pas';
export type PrioridadCriterio = 'indispensable' | 'alta' | 'media' | 'baja';

export interface CriterioBaremacion {
  id: string;
  orden: number;
  nombre: string;
  descripcion: string;
  prioridad: PrioridadCriterio;
  puntuacionMaxima: number;
  puntuacionObtenida: number;
  cumpleRequisito: boolean;
  fuenteDatos: string;
  justificacion: string;
}

export interface ValoracionAutomaticaInfo {
  tipoPuesto: TipoPuestoCV;
  fechaCalculo: string;
  puntuacionGlobal: number; // 0 a 10
  porcentajeAfinidad: number; // 0 a 100
  nivelIdoneidad: 'Afinidad Excelente' | 'Afinidad Alta' | 'Afinidad Media' | 'Requiere Revisión';
  resumenEstadistico: string;
  puntosFuertes: string[];
  aspectosMejora: string[];
  criteriosDocente: CriterioBaremacion[];
  criteriosPas: CriterioBaremacion[];
}

export interface ValoracionInfo {
  entrevista: {
    fecha: string;
    entrevistadores: string[];
    resultado: 'En Proceso' | 'Entrevistado' | 'Descartado' | 'Apto' | 'No apto' | 'Finalista' | 'Contratado';
  };
  competencias: {
    trabajoEquipo: number; // 1-5
    comunicacion: number;
    organizacion: number;
    orientacionAprendizaje: number;
    responsabilidad: number;
    gestionAula: number;
    compromisoProyecto: number;
  };
  aspectosValorables: {
    formacionComplementaria: { checked: boolean; calificacion: number; observaciones: string };
    experienciaEducativa: { checked: boolean; calificacion: number; observaciones: string };
    competenciaDigital: { checked: boolean; calificacion: number; observaciones: string };
    metodologias: { checked: boolean; calificacion: number; observaciones: string };
    idiomasValoracion: { checked: boolean; calificacion: number; observaciones: string };
    proyectosEducativos: { checked: boolean; calificacion: number; observaciones: string };
  };
  reportes: {
    informeRrhh: string;
    informeTutor: string;
    informeDireccion: string;
    baremoCalculado: number;
  };
  evaluadoresProfesionales?: Array<{
    id: string;
    nombre: string;
    rol: string;
    fecha: string;
    /** Antigua: era siempre 10 (competencias fijas en 5). No se enseña ni se guarda ya. */
    puntuacionMedia?: number;
    dictamen: 'Apto' | 'No apto' | 'Finalista' | 'Contratado';
    notas: string;
    competencias?: {
      trabajoEquipo: number;
      comunicacion: number;
      organizacion: number;
      orientacionAprendizaje: number;
      responsabilidad: number;
      gestionAula: number;
      compromisoProyecto: number;
    };
  }>;
  valoracionAutomatica?: ValoracionAutomaticaInfo;
}

/** Exclusión de la criba de vacantes (ver src/utils/cribaExclusion.ts). */
export interface CribaExclusion {
  tipo: 'temporal' | 'definitiva';
  /** Último mes excluido, «AAAA-MM» (solo temporal). */
  hasta?: string;
  motivo?: string;
  /** Cuándo y quién la puso. */
  fecha: string;
  por?: string;
}

/** Seguimiento de una persona contratada: periodo de prueba y decisión posterior. */
export type SeguimientoContratacion = 'periodo_prueba' | 'superado' | 'no_superado' | 'baja_voluntaria';
export type DecisionTrasContratacion = 'pendiente' | 'sigue_activo' | 'pasa_archivo';

export interface ContratacionInfo {
  /** Vacante por la que se le contrata (id y referencia, p. ej. «col15-2627-PRIM-01»). */
  vacanteId?: string;
  vacanteRef?: string;
  puesto?: string;
  codigoColegio?: string;
  cursoEscolar?: string; // «2026/27»
  fechaContratacion?: string; // AAAA-MM-DD
  finPeriodoPrueba?: string; // AAAA-MM-DD
  seguimiento?: SeguimientoContratacion;
  decision?: DecisionTrasContratacion;
  observaciones?: string;
}

export interface CandidateDetailed {
  refId: string; // Ej. "Ref: 01/2026"
  id: string;
  contratacion?: ContratacionInfo;
  exclusionCriba?: CribaExclusion;
  fotoUrl?: string;
  driveFolderUrl: string;
  estadoGeneral: CandidateStatus;
  tipoPerfil?: 'docente' | 'no_docente' | 'ambos' | 'pendiente_clasificar';
  personal: PersonalInfo;
  titulacion: TitulacionInfo;
  postulaA: PostulaAInfo;
  administracion: AdministracionInfo;
  valoracion: ValoracionInfo;
  driveIndexedDocs?: Array<{
    fileId: string;
    name: string;
    mimeType?: string;
    webViewLink?: string;
    textoExtraido?: string;
    indexedAt: string;
  }>;
  /** Cuándo intentó la lectura automática abrir el CV de Drive (para no repetirlo en cada tanda). */
  driveCvScanAttemptAt?: string;
  cursoEscolar?: string;
  renovadoDesdeCurso?: string;
  historialCursos?: CandidateCourseHistoryEntry[];
  alertaProximoCurso?: CandidateNextCourseAlert;
  notasProximoCurso?: CandidateNextCourseNote[];
}

export type CandidateNextCoursePriority = 'alta' | 'media' | 'normal';

export interface CandidateNextCourseNote {
  id: string;
  texto: string;
  categoria?: string;
  cursoObjetivo: string;
  anioObjetivo: number;
  fechaCreacion: string; // YYYY-MM-DD
  autor?: string;
}

export interface CandidateNextCourseAlert {
  activa: boolean;
  cursoObjetivo: string;
  anioObjetivo: number;
  fechaAlerta?: string; // YYYY-MM-DD
  prioridad: CandidateNextCoursePriority;
  motivo: string;
  resumen?: string;
  actualizadaEn?: string; // YYYY-MM-DD
  resuelta?: boolean;
}

/** Lo que pide «Incluir en la bolsa» (una ficha o varias). */
export interface IncludeBolsaPayload {
  sourceCourse: string;
  targetCourse: string;
  anioNatural: number;
  observaciones: string;
  /** `true`: pasa al directorio del curso de destino; `false`: solo se guarda en Archivo. */
  keepActiveInNextCourse: boolean;
  alertaProximoCurso?: CandidateNextCourseAlert;
  notaProximoCurso?: CandidateNextCourseNote;
}

export interface CandidateCourseHistoryEntry {
  id: string;
  cursoEscolar: string;
  fecha: string;
  accion: 'archivado' | 'renovado' | 'reactivado';
  motivoLabel: string;
  observaciones?: string;
}

export interface Candidate {
  id: string;
  name: string;
  email: string;
  phone: string;
  specialty: string;
  department: string;
  tipoPerfil?: 'docente' | 'no_docente' | 'ambos' | 'pendiente_clasificar';
  stage: 'revision' | 'competencias' | 'entrevista' | 'simulacion' | 'oferta' | 'contratado' | 'descartado';
  stageLabel: string;
  source: 'Portal Claustro' | 'LinkedIn Educa' | 'Recomendación Claustro' | 'Máster Profesorado' | 'Colegio Oficial';
  experienceYears: number;
  education: string;
  bilingualLevel?: string;
  rating: number; // 1 to 5
  avatarUrl?: string;
  appliedDate: string;
  registeredAt?: string;
  tags: string[];
  city?: string;
  province?: string;
  cursoEscolar?: string;
  renovadoDesdeCurso?: string;
  historialCursos?: CandidateCourseHistoryEntry[];
  detailedData?: CandidateDetailed;
}

export type VacancyStatus =
  | 'Abierta'
  | 'En proceso'
  | 'Entrevista'
  | 'Descartada'
  | 'Apto para otras vacantes'
  | 'Finalista'
  | 'Decisión'
  | 'Incorporación'
  | 'Seguimiento'
  | 'Cerrada';

export type VacancyEtapa = 'INF' | 'PRIM' | 'SEC' | 'BACH' | 'PAS' | 'CFGM' | 'FP' | 'AULA_03';

export type VacancyPriority = 'Alta' | 'Media' | 'Normal';

export interface VacancyItem {
  id: string;
  numRegistro: string; // ej. "VAC-2026-001"
  fechaRegistro: string; // "2026-10-01"
  codigoColegio: string; // ej. "08" o código configurado en Ajustes -> Ficha del centro
  nombreColegio: string;
  puestoVacante: string;
  vacancyCategory?: 'docente' | 'no_docente';
  keywordsCv?: string;
  etapa: VacancyEtapa;
  etapas?: VacancyEtapa[];
  subcategoriaPas?: string;
  nombreAsignatura: string;
  primeraTitulacion?: string;
  segundaTitulacion?: string;
  ordenProximidadGeografica?: boolean;
  requiereMasterHabilitacion: boolean;
  requiereDeca?: boolean;
  requiereCatalan?: boolean;
  requiereIngles?: boolean;
  requiereFrances?: boolean;
  experienciaMinima: number; // en años
  motivoVacante: string;
  motivoCobertura: string;
  canalReclutamiento: string;
  estadoProceso: VacancyStatus;
  prioridad: VacancyPriority;
  responsableSeleccion: string;
  totalCandidatos: number;
  plazas: number;
  publicada: boolean;
  fechaLimite?: string;
  observaciones?: string;
  candidateIds?: string[]; // IDs de aspirantes/candidatos asignados a la plaza
}

export interface Vacancy {
  id: string;
  title: string;
  department: string;
  level: string; // e.g., 'Secundaria y Bachillerato'
  openPositions: number;
  totalApplicants: number;
  status: 'abierta' | 'seleccion' | 'pausada' | 'cubierta';
  statusLabel: string;
  priority: 'alta' | 'media' | 'baja';
  deadline: string;
  vacancyItem?: VacancyItem;
}

export type CalendarEventType =
  | 'entrevistas' // Entrevistas y Selección (Azul)
  | 'contratos' // Vencimiento de Contratos (Rojo)
  | 'prueba' // Periodos de Prueba (Naranja)
  | 'vacantes' // Hitos de Vacantes (Verde)
  | 'onboarding' // Onboarding y Seguimiento (Morado)
  | 'ausencias'; // Ausencias y Reincorporaciones (Amarillo)

export interface CalendarEvent {
  id: string;
  title: string;
  category: CalendarEventType;
  date: string; // YYYY-MM-DD
  startTime?: string;
  endTime?: string;
  allDay: boolean;
  schoolCode: string;
  schoolName: string;
  locationType: 'presencial' | 'videollamada' | 'interno';
  locationDetails: string;
  meetUrl?: string;
  linkedType?: 'candidato' | 'vacante' | 'empleado' | 'ninguno';
  linkedId?: string;
  linkedName?: string;
  /** Puesto al que se convoca; aparece en el correo de convocatoria. */
  positionName?: string;
  interviewers: string[];
  reminder: 'none' | '15m' | '1h' | '24h' | '48h';
  hasAttachments: boolean;
  attachmentName?: string;
  notes?: string;
  status: 'pendiente' | 'completado' | 'cancelado';
}

export interface CalendarAlert {
  id: string;
  title: string;
  description: string;
  urgency: 'hoy' | 'esta_semana' | 'proximos_15_dias';
  category: CalendarEventType;
  date: string;
  linkedItem?: string;
  linkedCandidateId?: string;
  linkedName?: string;
  reminderLabel?: string;
  actionLabel?: string;
  eventId?: string;
}

export interface InterviewEvent {
  id: string;
  candidateName: string;
  candidateSpecialty: string;
  time: string;
  date: string;
  type: 'Presencial (Despacho Dirección)' | 'Prueba Unidad Didáctica (Aula 104)' | 'Online (Google Meet)';
  interviewers: string[];
  status: 'confirmada' | 'en_curso' | 'completada';
}

// =========================================================================
// TIPOS Y MODELOS PARA EL SISTEMA DE ARCHIVO E HISTÓRICO DOCENTE
// =========================================================================

export type MotivoArchivoVacante =
  | 'vencida_plazo'
  | 'cubierta_cerrada'
  | 'anulada_direccion'
  | 'desierta'
  | 'duplicada'
  | 'cambio_necesidad';

export type MotivoArchivoCandidato =
  | 'bolsa_reserva'
  | 'descartado_criba'
  | 'no_supero_entrevista'
  | 'baja_voluntaria'
  | 'no_supera_prueba'
  | 'contratado_historico'
  | 'expiracion_rgpd'
  | 'incompatibilidad_horaria';

export interface ArchiveRecordCandidate {
  id: string;
  candidateId: string;
  candidateName: string;
  email: string;
  phone: string;
  specialty: string;
  department: string;
  cursoEscolar: string; // ej. '2025/26', '2024/25', '2023/24'
  anioNatural: number; // 2025, 2024, etc.
  fechaArchivo: string; // "15/06/2026"
  motivoArchivo: MotivoArchivoCandidato;
  motivoLabel: string;
  observaciones?: string;
  colegioPreferente?: string;
  etapa?: VacancyEtapa | string;
  puntuacion?: number;
  deseaContinuarProximoCurso?: boolean;
  historialCursos?: CandidateCourseHistoryEntry[];
  originalCandidate?: Candidate;
  originalDetailed?: CandidateDetailed;
}

export interface ArchiveRecordVacancy {
  id: string;
  vacancyId: string;
  codigoConvocatoria: string; // ej. "VAC-2025-014"
  puestoVacante: string;
  colegio: string;
  etapa: VacancyEtapa;
  asignatura: string;
  cursoEscolar: string; // ej. '2025/26', '2024/25', '2023/24'
  anioNatural: number; // 2025, 2024, etc.
  fechaArchivo: string; // "30/06/2026"
  fechaLimiteOriginal?: string;
  motivoArchivo: MotivoArchivoVacante;
  motivoLabel: string;
  postulantesHistoricos: number;
  candidatoContratado?: string;
  observaciones?: string;
  originalVacancy?: VacancyItem;
}

export type ArchiveItemType = 'vacante' | 'candidato';

export interface GenericArchiveItem {
  id: string;
  type: ArchiveItemType;
  refCode: string;
  title: string;
  subTitle: string;
  colegio: string;
  etapa?: VacancyEtapa | string;
  cursoEscolar: string;
  anioNatural: number;
  fechaArchivo: string;
  motivoKey: string;
  motivoLabel: string;
  motivoCategoria: 'reserva' | 'vencida' | 'anulada' | 'cubierta' | 'descartada' | 'rgpd' | 'otro';
  observaciones?: string;
  metricLabel: string;
  metricValue: string | number;
  rawRecord: ArchiveRecordVacancy | ArchiveRecordCandidate;
}

export interface ComparativeReportNote {
  id: string;
  authorName: string;
  authorEmail?: string;
  candidateId?: string;
  candidateName?: string;
  text: string;
  createdAt: string;
}

export interface ComparativeReport {
  id: string;
  title: string;
  vacancyId?: string;
  vacancyTitle?: string;
  candidateIds: string[];
  candidateNames: string[];
  conclusion: string;
  recommendedCandidateId?: string;
  recommendedCandidateName?: string;
  status: 'Borrador' | 'En revisión de equipo' | 'Compartido con equipo' | 'Cerrado';
  sharedWith: string[];
  notes: ComparativeReportNote[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type GoogleFormSyncOrigin = 'google_forms_api' | 'apps_script_push' | 'manual_sync';

export interface GoogleFormSyncLog {
  id: string;
  formId: string;
  responseId?: string;
  candidateId?: string;
  candidateName?: string;
  candidateEmail?: string;
  submittedAt: string; // ISO timestamp from Google Form
  syncedAt: string; // ISO timestamp when written/attempted in Supabase
  origin: GoogleFormSyncOrigin;
  status: 'success' | 'error';
  errorMessage?: string;
  errorDetails?: Record<string, any>;
  rawPayload?: Record<string, any>;
}

export interface CribaReturnContext {
  vacancyId: string;
  vacancyCode?: string;
  vacancyTitle?: string;
  returnNav?: 'vacantes' | 'vacantes-no-docentes';
  source: 'match-modal' | 'form-modal';
  searchQuery: string;
  minAfinidad: number;
  cribaOptions: {
    enforceZona: boolean;
    enforceZonaResidencia?: boolean;
    zonaMode?: 'zona_or_school' | 'exact_school_only';
    filterZonaId?: string;
    filterSchoolId?: string;
    enforceEtapa?: boolean;
    enforceEspecialidad?: boolean;
    enforceCvKeywords?: boolean;
    enforceMaster?: boolean;
    enforceDeca?: boolean;
    enforceIdiomas?: boolean;
    enforceTitulacion: boolean;
    enforceExperiencia: boolean;
    enforceRequisitos: boolean;
    excludeDocentesInPas?: boolean;
    sortByResidenceProximity?: boolean;
  };
  candidateTabFilter?: 'all' | 'assigned' | 'recommended';
  isCatalogExpanded?: boolean;
}
