import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  FolderArchive,
  History,
  MessageSquarePlus,
  Save,
  ShieldCheck,
  Sparkles,
  StickyNote,
  Trash2,
  Users
} from 'lucide-react';
import {
  ArchiveRecordCandidate,
  Candidate,
  CandidateDetailed,
  CandidateNextCourseAlert,
  CandidateNextCourseNote,
  CandidateNextCoursePriority,
} from '../../types';
import { ANIOS_NATURALES, CURSOS_ESCOLARES } from '../../data/archiveMock';
import {
  formatIsoDateEs,
  getTodayIsoDate,
  isNextCourseAlertDue,
  NEXT_COURSE_MOTIVOS,
  resolveNextAcademicCourse,
  resolveNextNaturalYear,
} from '../../utils/nextCourseAlerts';

export interface IncludeBolsaPayload {
  sourceCourse: string;
  targetCourse: string;
  anioNatural: number;
  observaciones: string;
  keepActiveInNextCourse: boolean;
  alertaProximoCurso?: CandidateNextCourseAlert;
  notaProximoCurso?: CandidateNextCourseNote;
}

interface TabIncluirBolsaProps {
  candidate: Candidate;
  detailed: CandidateDetailed;
  academicYear?: string;
  archivedBolsaRecord?: ArchiveRecordCandidate;
  onIncludeInBolsa: (payload: IncludeBolsaPayload) => Promise<void> | void;
  onUpdateNextCourseData: (
    alerta: CandidateNextCourseAlert | undefined,
    notas: CandidateNextCourseNote[],
    feedbackMsg: string
  ) => Promise<void> | void;
}

const normalizeCourseLabel = (course?: string): string => {
  if (!course) return '2026/27';
  if (CURSOS_ESCOLARES.includes(course)) return course;
  const match = course.match(/(\d{4})\s*\/\s*(\d{2,4})/);
  if (match) {
    const shortEnd = match[2].slice(-2);
    const normalized = `${match[1]}/${shortEnd}`;
    if (CURSOS_ESCOLARES.includes(normalized)) return normalized;
  }
  return '2026/27';
};

export const TabIncluirBolsa: React.FC<TabIncluirBolsaProps> = ({
  candidate,
  detailed,
  academicYear,
  archivedBolsaRecord,
  onIncludeInBolsa,
  onUpdateNextCourseData,
}) => {
  const defaultSource = useMemo(() => normalizeCourseLabel(academicYear), [academicYear]);
  const defaultTarget = useMemo(() => {
    const next = resolveNextAcademicCourse(defaultSource);
    return CURSOS_ESCOLARES.includes(next) ? next : CURSOS_ESCOLARES[0];
  }, [defaultSource]);

  // Estado de Bolsa de Reserva
  const [sourceCourse, setSourceCourse] = useState<string>(defaultSource);
  const [targetCourse, setTargetCourse] = useState<string>(defaultTarget);
  const [anioNatural, setAnioNatural] = useState<number>(() => {
    const m = defaultSource.match(/(\d{4})/);
    return m ? Number(m[1]) : 2026;
  });
  const [keepActiveInNextCourse, setKeepActiveInNextCourse] = useState<boolean>(true);
  const [observaciones, setObservaciones] = useState<string>('');
  const [createAlertOnBolsa, setCreateAlertOnBolsa] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Estado de Alerta para Próximo Curso / Año
  const existingAlert = detailed.alertaProximoCurso;
  const existingNotes = useMemo(
    () => (Array.isArray(detailed.notasProximoCurso) ? detailed.notasProximoCurso : []),
    [detailed.notasProximoCurso]
  );

  const [alertActiva, setAlertActiva] = useState<boolean>(
    Boolean(existingAlert?.activa && !existingAlert?.resuelta)
  );
  const [alertCurso, setAlertCurso] = useState<string>(
    existingAlert?.cursoObjetivo || defaultTarget
  );
  const [alertAnio, setAlertAnio] = useState<number>(
    existingAlert?.anioObjetivo || resolveNextNaturalYear(existingAlert?.cursoObjetivo || defaultTarget)
  );
  const [alertFecha, setAlertFecha] = useState<string>(
    existingAlert?.fechaAlerta || `${resolveNextNaturalYear(defaultTarget)}-05-01`
  );
  const [alertPrioridad, setAlertPrioridad] = useState<CandidateNextCoursePriority>(
    existingAlert?.prioridad || 'alta'
  );
  const [alertMotivo, setAlertMotivo] = useState<string>(
    existingAlert?.motivo || NEXT_COURSE_MOTIVOS[0]
  );
  const [alertResumen, setAlertResumen] = useState<string>(existingAlert?.resumen || '');
  const [isSavingAlert, setIsSavingAlert] = useState<boolean>(false);

  // Estado de nueva Nota para Próximo Curso / Año
  const [noteText, setNoteText] = useState<string>('');
  const [noteCategoria, setNoteCategoria] = useState<string>(NEXT_COURSE_MOTIVOS[0]);
  const [noteCurso, setNoteCurso] = useState<string>(existingAlert?.cursoObjetivo || defaultTarget);
  const [noteAnio, setNoteAnio] = useState<number>(
    existingAlert?.anioObjetivo || resolveNextNaturalYear(defaultTarget)
  );
  const [isSavingNote, setIsSavingNote] = useState<boolean>(false);

  // Sincronizar campos si el usuario cambia de candidato
  useEffect(() => {
    const a = detailed.alertaProximoCurso;
    const target = a?.cursoObjetivo || defaultTarget;
    const yr = a?.anioObjetivo || resolveNextNaturalYear(target);
    setAlertActiva(Boolean(a?.activa && !a?.resuelta));
    setAlertCurso(target);
    setAlertAnio(yr);
    setAlertFecha(a?.fechaAlerta || `${yr}-05-01`);
    setAlertPrioridad(a?.prioridad || 'alta');
    setAlertMotivo(a?.motivo || NEXT_COURSE_MOTIVOS[0]);
    setAlertResumen(a?.resumen || '');
    setNoteCurso(target);
    setNoteAnio(yr);
  }, [detailed.id, detailed.alertaProximoCurso, defaultTarget]);

  const historyList = detailed.historialCursos || candidate.historialCursos || [];
  const activeBolsaCourse =
    detailed.cursoEscolar ||
    candidate.cursoEscolar ||
    candidate.tags?.find((t) => t.startsWith('Renovado '))?.replace('Renovado ', '');
  const isAlreadyInBolsa = Boolean(
    archivedBolsaRecord ||
      candidate.tags?.includes('Bolsa de Reserva') ||
      detailed.renovadoDesdeCurso ||
      candidate.renovadoDesdeCurso
  );

  const alertIsDue = isNextCourseAlertDue(existingAlert);

  const applyPresetAlertDate = (monthDay: string) => {
    const baseYear = alertAnio || resolveNextNaturalYear(alertCurso);
    setAlertFecha(`${baseYear}-${monthDay}`);
  };

  const handleSaveAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingAlert) return;
    setIsSavingAlert(true);
    try {
      const nextAlert: CandidateNextCourseAlert = {
        activa: true,
        resuelta: false,
        cursoObjetivo: alertCurso,
        anioObjetivo: alertAnio,
        fechaAlerta: alertFecha || undefined,
        prioridad: alertPrioridad,
        motivo: alertMotivo,
        resumen: alertResumen.trim() || undefined,
        actualizadaEn: getTodayIsoDate(),
      };
      setAlertActiva(true);
      await onUpdateNextCourseData(
        nextAlert,
        existingNotes,
        `Alerta para Curso ${alertCurso} (${alertAnio}) guardada en Supabase.`
      );
    } finally {
      setIsSavingAlert(false);
    }
  };

  const handleResolveOrDisableAlert = async () => {
    if (isSavingAlert) return;
    setIsSavingAlert(true);
    try {
      const resolvedAlert: CandidateNextCourseAlert | undefined = existingAlert
        ? {
            ...existingAlert,
            activa: false,
            resuelta: true,
            actualizadaEn: getTodayIsoDate(),
          }
        : undefined;
      setAlertActiva(false);
      await onUpdateNextCourseData(
        resolvedAlert,
        existingNotes,
        'Alerta de próximo curso marcada como atendida / desactivada.'
      );
    } finally {
      setIsSavingAlert(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanText = noteText.trim();
    if (!cleanText || isSavingNote) return;
    setIsSavingNote(true);
    try {
      const newNote: CandidateNextCourseNote = {
        id: `nc-note-${Date.now()}`,
        texto: cleanText,
        categoria: noteCategoria,
        cursoObjetivo: noteCurso,
        anioObjetivo: noteAnio,
        fechaCreacion: getTodayIsoDate(),
        autor: 'Equipo RRHH',
      };
      const updatedNotes = [newNote, ...existingNotes];
      await onUpdateNextCourseData(
        existingAlert,
        updatedNotes,
        `Nota para Curso ${noteCurso} (${noteAnio}) guardada en el expediente.`
      );
      setNoteText('');
    } finally {
      setIsSavingNote(false);
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    const updatedNotes = existingNotes.filter((n) => n.id !== noteId);
    await onUpdateNextCourseData(
      existingAlert,
      updatedNotes,
      'Nota eliminada del expediente.'
    );
  };

  const handleSubmitBolsa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const targetYear = resolveNextNaturalYear(targetCourse);
      const obsTrim = observaciones.trim();
      const autoAlert: CandidateNextCourseAlert | undefined = createAlertOnBolsa
        ? {
            activa: true,
            resuelta: false,
            cursoObjetivo: targetCourse,
            anioObjetivo: targetYear,
            fechaAlerta: alertFecha || `${targetYear}-05-01`,
            prioridad: alertPrioridad,
            motivo: alertMotivo,
            resumen: obsTrim || alertResumen.trim() || `Reservado para el curso ${targetCourse}`,
            actualizadaEn: getTodayIsoDate(),
          }
        : undefined;

      const autoNote: CandidateNextCourseNote | undefined = obsTrim
        ? {
            id: `nc-note-bolsa-${Date.now()}`,
            texto: obsTrim,
            categoria: 'Reserva en Bolsa de próximo curso',
            cursoObjetivo: targetCourse,
            anioObjetivo: targetYear,
            fechaCreacion: getTodayIsoDate(),
            autor: 'Equipo RRHH',
          }
        : undefined;

      await onIncludeInBolsa({
        sourceCourse,
        targetCourse,
        anioNatural,
        observaciones: obsTrim,
        keepActiveInNextCourse,
        alertaProximoCurso: autoAlert,
        notaProximoCurso: autoNote,
      });
      setObservaciones('');
    } finally {
      setIsSubmitting(false);
    }
  };

  const prioridadOptions: Array<{
    id: CandidateNextCoursePriority;
    label: string;
    activeClass: string;
  }> = [
    {
      id: 'alta',
      label: 'Prioritaria',
      activeClass: 'bg-rose-50 text-rose-900 border-rose-400 ring-2 ring-rose-400/20',
    },
    {
      id: 'media',
      label: 'Seguimiento',
      activeClass: 'bg-amber-50 text-amber-900 border-amber-400 ring-2 ring-amber-400/20',
    },
    {
      id: 'normal',
      label: 'Recordatorio',
      activeClass: 'bg-teal-50 text-teal-900 border-teal-400 ring-2 ring-teal-400/20',
    },
  ];

  return (
    <div className="space-y-5">
      {/* BLOQUE 1: NOTAS Y ALERTAS PARA PRÓXIMO CURSO O AÑO */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Alerta de Próximo Curso / Año */}
        <div className="xl:col-span-6 bg-white rounded-2xl border border-neutral-200/90 shadow-2xs p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-neutral-100">
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                  alertIsDue
                    ? 'bg-rose-50 border-rose-200 text-rose-700'
                    : alertActiva
                    ? 'bg-amber-50 border-amber-200 text-amber-700'
                    : 'bg-neutral-100 border-neutral-200 text-neutral-600'
                }`}
              >
                {alertActiva ? <BellRing className="w-5 h-5" /> : <Bell className="w-5 h-5" />}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold text-neutral-950">
                    Alerta para próximo curso / año
                  </h3>
                  {alertActiva ? (
                    <span
                      className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                        alertIsDue
                          ? 'bg-rose-50 text-rose-800 border-rose-200'
                          : 'bg-amber-50 text-amber-900 border-amber-200'
                      }`}
                    >
                      {alertIsDue
                        ? `Aviso vencido / hoy (${formatIsoDateEs(existingAlert?.fechaAlerta)})`
                        : `Activa · Curso ${existingAlert?.cursoObjetivo || alertCurso}`}
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-neutral-100 text-neutral-600 border border-neutral-200">
                      Sin alerta activa
                    </span>
                  )}
                </div>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Marca al candidato con fecha de recordatorio para llamarlo o recuperarlo el próximo curso sin perder su expediente actual.
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={handleSaveAlert} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Curso objetivo
                </label>
                <select
                  value={alertCurso}
                  onChange={(e) => {
                    const nextC = e.target.value;
                    setAlertCurso(nextC);
                    const nextY = resolveNextNaturalYear(nextC);
                    setAlertAnio(nextY);
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-200 bg-neutral-50 focus:bg-white focus:outline-none focus:border-amber-500 text-sm font-medium text-neutral-900 cursor-pointer"
                >
                  {CURSOS_ESCOLARES.map((c) => (
                    <option key={c} value={c}>
                      Curso {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Año objetivo
                </label>
                <select
                  value={alertAnio}
                  onChange={(e) => setAlertAnio(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-200 bg-neutral-50 focus:bg-white focus:outline-none focus:border-amber-500 text-sm font-medium text-neutral-900 cursor-pointer"
                >
                  {ANIOS_NATURALES.map((anio) => (
                    <option key={anio} value={anio}>
                      Año {anio}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Fecha recordatorio
                </label>
                <input
                  type="date"
                  value={alertFecha}
                  onChange={(e) => setAlertFecha(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-200 bg-neutral-50 focus:bg-white focus:outline-none focus:border-amber-500 text-sm font-medium text-neutral-900 cursor-pointer"
                />
              </div>
            </div>

            {/* Accesos rápidos de fecha de campaña */}
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-neutral-500 font-medium mr-1">Fechas campaña:</span>
              <button
                type="button"
                onClick={() => applyPresetAlertDate('05-01')}
                className="px-2.5 py-1 rounded-lg bg-neutral-100 hover:bg-amber-50 hover:text-amber-900 text-neutral-700 border border-neutral-200 font-semibold transition-colors cursor-pointer"
              >
                1 mayo {alertAnio}
              </button>
              <button
                type="button"
                onClick={() => applyPresetAlertDate('06-15')}
                className="px-2.5 py-1 rounded-lg bg-neutral-100 hover:bg-amber-50 hover:text-amber-900 text-neutral-700 border border-neutral-200 font-semibold transition-colors cursor-pointer"
              >
                15 junio {alertAnio}
              </button>
              <button
                type="button"
                onClick={() => applyPresetAlertDate('09-01')}
                className="px-2.5 py-1 rounded-lg bg-neutral-100 hover:bg-amber-50 hover:text-amber-900 text-neutral-700 border border-neutral-200 font-semibold transition-colors cursor-pointer"
              >
                1 septiembre {alertAnio}
              </button>
            </div>

            {/* Prioridad */}
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                Prioridad de la alerta
              </label>
              <div className="grid grid-cols-3 gap-2">
                {prioridadOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAlertPrioridad(opt.id)}
                    className={`px-3 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                      alertPrioridad === opt.id
                        ? opt.activeClass
                        : 'bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Motivo */}
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Motivo del recordatorio
              </label>
              <select
                value={alertMotivo}
                onChange={(e) => setAlertMotivo(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-neutral-200 bg-neutral-50 focus:bg-white focus:outline-none focus:border-amber-500 text-sm font-medium text-neutral-900 cursor-pointer"
              >
                {NEXT_COURSE_MOTIVOS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            {/* Resumen de alerta */}
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Consigna / aviso breve para el equipo
              </label>
              <input
                type="text"
                value={alertResumen}
                onChange={(e) => setAlertResumen(e.target.value)}
                placeholder="Ej. Llamar en mayo si sale vacante de Inglés Primaria o sustitución..."
                className="w-full px-3.5 py-2 rounded-xl border border-neutral-200 bg-neutral-50 focus:bg-white focus:outline-none focus:border-amber-500 text-sm text-neutral-900"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-neutral-100">
              {alertActiva ? (
                <button
                  type="button"
                  disabled={isSavingAlert}
                  onClick={handleResolveOrDisableAlert}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <BellOff className="w-3.5 h-3.5" />
                  <span>Marcar atendida / quitar</span>
                </button>
              ) : (
                <span className="text-[11px] text-neutral-400">
                  Se guardará directamente en Supabase
                </span>
              )}

              <button
                type="submit"
                disabled={isSavingAlert}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-xs sm:text-sm font-semibold transition-colors shadow-2xs cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>{isSavingAlert ? 'Guardando...' : alertActiva ? 'Actualizar alerta' : 'Activar alerta'}</span>
              </button>
            </div>
          </form>
        </div>

        {/* Cuaderno de Notas para Próximo Curso / Año */}
        <div className="xl:col-span-6 bg-white rounded-2xl border border-neutral-200/90 shadow-2xs p-5 sm:p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-neutral-100">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center shrink-0">
                  <StickyNote className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold text-neutral-950">
                      Notas para próximo curso / año
                    </h3>
                    <span className="px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-indigo-50 text-indigo-800 border border-indigo-200">
                      {existingNotes.length} nota{existingNotes.length === 1 ? '' : 's'}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    Anota observaciones de entrevista, disponibilidad, sustituciones o compromisos para el año siguiente. Se buscan desde el directorio.
                  </p>
                </div>
              </div>
            </div>

            <form onSubmit={handleAddNote} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Curso referencia
                  </label>
                  <select
                    value={noteCurso}
                    onChange={(e) => {
                      const nextC = e.target.value;
                      setNoteCurso(nextC);
                      setNoteAnio(resolveNextNaturalYear(nextC));
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-200 bg-neutral-50 focus:bg-white focus:outline-none focus:border-indigo-500 text-xs sm:text-sm font-medium text-neutral-900 cursor-pointer"
                  >
                    {CURSOS_ESCOLARES.map((c) => (
                      <option key={c} value={c}>
                        Curso {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Año
                  </label>
                  <select
                    value={noteAnio}
                    onChange={(e) => setNoteAnio(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-200 bg-neutral-50 focus:bg-white focus:outline-none focus:border-indigo-500 text-xs sm:text-sm font-medium text-neutral-900 cursor-pointer"
                  >
                    {ANIOS_NATURALES.map((anio) => (
                      <option key={anio} value={anio}>
                        {anio}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Tipo de nota
                  </label>
                  <select
                    value={noteCategoria}
                    onChange={(e) => setNoteCategoria(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-200 bg-neutral-50 focus:bg-white focus:outline-none focus:border-indigo-500 text-xs sm:text-sm font-medium text-neutral-900 cursor-pointer"
                  >
                    {NEXT_COURSE_MOTIVOS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <textarea
                  rows={3}
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder={`Escribe una nota sobre ${candidate.name} para el curso ${noteCurso} (ej. disponible jornada completa desde septiembre, finaliza máster en junio)...`}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 bg-neutral-50 focus:bg-white focus:outline-none focus:border-indigo-500 text-sm text-neutral-900 resize-none"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={!noteText.trim() || isSavingNote}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold transition-colors shadow-2xs cursor-pointer"
                >
                  <MessageSquarePlus className="w-4 h-4" />
                  <span>{isSavingNote ? 'Guardando nota...' : 'Añadir nota para próximo curso'}</span>
                </button>
              </div>
            </form>

            {/* Historial de notas guardadas */}
            <div className="space-y-2 pt-2 border-t border-neutral-100 max-h-64 overflow-y-auto pr-1">
              {existingNotes.length === 0 ? (
                <p className="text-xs text-neutral-500 bg-neutral-50 border border-neutral-200/80 rounded-xl p-3.5">
                  Aún no hay notas registradas para próximos cursos en este expediente.
                </p>
              ) : (
                existingNotes.map((note) => (
                  <div
                    key={note.id}
                    className="p-3 rounded-xl bg-indigo-50/40 border border-indigo-200/80 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-900 font-semibold">
                          Curso {note.cursoObjetivo} ({note.anioObjetivo})
                        </span>
                        {note.categoria && (
                          <span className="text-[11px] font-medium text-neutral-600">
                            · {note.categoria}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] text-neutral-500 tabular-nums">
                          <Calendar className="w-3 h-3" />
                          {formatIsoDateEs(note.fechaCreacion)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteNote(note.id)}
                          className="p-1 text-neutral-400 hover:text-rose-600 hover:bg-white rounded-lg transition-colors cursor-pointer"
                          title="Eliminar nota"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-neutral-900 leading-relaxed text-xs sm:text-[13px] whitespace-pre-wrap">
                      {note.texto}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* BLOQUE 2: TARJETA PRINCIPAL DE INCLUSIÓN EN BOLSA Y CURSO SUCESIVO */}
      <div className="bg-white rounded-2xl border border-neutral-200/90 shadow-2xs p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-neutral-100">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-teal-50 border border-teal-200 text-teal-700 flex items-center justify-center shrink-0">
              <CalendarPlus className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base sm:text-lg font-bold text-neutral-950">
                  Incluir en Bolsa de Reserva y Curso Sucesivo
                </h3>
                {isAlreadyInBolsa && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-xs font-semibold bg-teal-50 text-teal-800 border border-teal-200">
                    <CheckCircle2 className="w-3.5 h-3.5 text-teal-700" />
                    <span>
                      En Bolsa{activeBolsaCourse ? ` · Curso ${activeBolsaCourse}` : ''}
                    </span>
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-neutral-600 mt-1 max-w-2xl">
                Traslada a <strong>{candidate.name}</strong> al próximo curso escolar y añade su expediente en{' '}
                <strong>Archivo e Histórico → Bolsa de Reserva</strong> conservando todas sus valoraciones, notas, alertas y documentos.
              </p>
            </div>
          </div>
        </div>

        {/* Estado actual de vinculación a Bolsa si existe */}
        {archivedBolsaRecord && (
          <div className="p-4 rounded-xl bg-teal-50/70 border border-teal-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <FolderArchive className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" />
              <div className="text-xs sm:text-sm text-teal-950 space-y-0.5">
                <p className="font-semibold">
                  Ya consta en Archivo e Histórico → Bolsa de Reserva (registrado el {archivedBolsaRecord.fechaArchivo})
                </p>
                <p className="text-xs text-teal-800">
                  Curso archivado: <strong>{archivedBolsaRecord.cursoEscolar}</strong>
                  {archivedBolsaRecord.observaciones ? ` · ${archivedBolsaRecord.observaciones}` : ''}
                </p>
              </div>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmitBolsa} className="space-y-5">
          {/* Selección de cursos */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                Curso escolar actual (origen)
              </label>
              <select
                value={sourceCourse}
                onChange={(e) => {
                  const nextSrc = e.target.value;
                  setSourceCourse(nextSrc);
                  const nextTgt = resolveNextAcademicCourse(nextSrc);
                  setTargetCourse(CURSOS_ESCOLARES.includes(nextTgt) ? nextTgt : CURSOS_ESCOLARES[0]);
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 bg-neutral-50 focus:bg-white focus:outline-none focus:border-teal-600 text-sm font-medium text-neutral-900 cursor-pointer"
              >
                {CURSOS_ESCOLARES.map((c) => (
                  <option key={c} value={c}>
                    Curso {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                Curso sucesivo (destino en bolsa)
              </label>
              <select
                value={targetCourse}
                onChange={(e) => setTargetCourse(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-teal-300 bg-teal-50/40 focus:bg-white focus:outline-none focus:border-teal-600 text-sm font-semibold text-teal-950 cursor-pointer"
              >
                {CURSOS_ESCOLARES.map((c) => (
                  <option key={c} value={c}>
                    Curso {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                Año natural de registro
              </label>
              <select
                value={anioNatural}
                onChange={(e) => setAnioNatural(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 bg-neutral-50 focus:bg-white focus:outline-none focus:border-teal-600 text-sm font-medium text-neutral-900 cursor-pointer"
              >
                {ANIOS_NATURALES.map((anio) => (
                  <option key={anio} value={anio}>
                    {anio}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Modalidad clara para no perder candidatos */}
          <div className="space-y-2.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700">
              Ubicación del expediente (para no perder ningún candidato)
            </label>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setKeepActiveInNextCourse(true)}
                className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
                  keepActiveInNextCourse
                    ? 'bg-teal-50 border-teal-500 ring-2 ring-teal-500/20'
                    : 'bg-white border-neutral-200 hover:border-teal-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-teal-950">
                    <Users className="w-4 h-4 text-teal-700 shrink-0" />
                    <span>Pasar a Curso {targetCourse} + Bolsa de Reserva</span>
                  </span>
                  <span
                    className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                      keepActiveInNextCourse ? 'border-teal-600 bg-teal-600' : 'border-neutral-300 bg-white'
                    }`}
                  >
                    {keepActiveInNextCourse && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                  </span>
                </div>
                <p className="text-xs text-neutral-600 mt-1.5 leading-relaxed">
                  <strong>Recomendado:</strong> desaparece del listado del curso actual ({sourceCourse}), pasa al{' '}
                  <strong>Curso {targetCourse}</strong> y queda también custodiado en{' '}
                  <strong>Archivo e Histórico → Bolsa de Reserva</strong>.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setKeepActiveInNextCourse(false)}
                className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
                  !keepActiveInNextCourse
                    ? 'bg-amber-50 border-amber-500 ring-2 ring-amber-500/20'
                    : 'bg-white border-neutral-200 hover:border-amber-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-neutral-900">
                    <FolderArchive className="w-4 h-4 text-amber-700 shrink-0" />
                    <span>Custodiar solo en Archivo e Histórico (Bolsa de Reserva)</span>
                  </span>
                  <span
                    className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                      !keepActiveInNextCourse ? 'border-amber-600 bg-amber-600' : 'border-neutral-300 bg-white'
                    }`}
                  >
                    {!keepActiveInNextCourse && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                  </span>
                </div>
                <p className="text-xs text-neutral-600 mt-1.5 leading-relaxed">
                  Desaparece del listado del curso actual ({sourceCourse}) y traslada la ficha completa a{' '}
                  <strong>Archivo e Histórico → Bolsa de Reserva</strong> para renovarla cuando comience el{' '}
                  <strong>Curso {targetCourse}</strong>.
                </p>
              </button>
            </div>
          </div>

          {/* Observaciones */}
          <div className="space-y-2.5">
            <label className="block text-xs font-semibold text-neutral-700">
              Observaciones de continuidad / disponibilidad (opcional)
            </label>
            <textarea
              rows={2}
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              placeholder={`Ej. El/la candidato/a confirma interés para vacantes y sustituciones del curso ${targetCourse}.`}
              className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 bg-neutral-50 focus:bg-white focus:outline-none focus:border-teal-600 text-sm text-neutral-900 resize-none"
            />
            <label className="inline-flex items-center gap-2 text-xs text-neutral-700 cursor-pointer">
              <input
                type="checkbox"
                checked={createAlertOnBolsa}
                onChange={(e) => setCreateAlertOnBolsa(e.target.checked)}
                className="w-4 h-4 rounded border-neutral-300 text-teal-600 focus:ring-teal-500 cursor-pointer"
              />
              <span>
                Activar automáticamente alerta de seguimiento para el curso {targetCourse} (con la nota indicada arriba)
              </span>
            </label>
          </div>

          {/* Garantía de conservación de expediente */}
          <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 flex items-center gap-3 text-xs text-emerald-950">
            <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0" />
            <span>
              Se conservan íntegros todos los datos personales, titulaciones, documentación en Drive, entrevistas, baremos y valoraciones previas del tribunal.
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-neutral-100">
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-xs sm:text-sm font-semibold transition-colors shadow-2xs cursor-pointer"
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>
                {isSubmitting
                  ? 'Registrando en bolsa...'
                  : keepActiveInNextCourse
                  ? `Incluir en Curso ${targetCourse} y Bolsa de Reserva`
                  : `Enviar a Bolsa de Reserva (${targetCourse})`}
              </span>
            </button>
          </div>
        </form>
      </div>

      {/* BLOQUE 3: Trazabilidad histórica por cursos */}
      <div className="bg-white rounded-2xl border border-neutral-200/90 shadow-2xs p-5 sm:p-6 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-sm font-bold text-neutral-900 flex items-center gap-2">
            <History className="w-4 h-4 text-teal-700" />
            <span>Trazabilidad del aspirante por cursos escolares</span>
          </h4>
          <span className="text-xs font-mono text-neutral-500">
            {historyList.length} movimiento{historyList.length === 1 ? '' : 's'}
          </span>
        </div>

        {historyList.length === 0 ? (
          <p className="text-xs text-neutral-500 bg-neutral-50 border border-neutral-200/80 rounded-xl p-4">
            Aún no hay renovaciones ni pases a Bolsa de Reserva registrados en este expediente. Al pulsar el botón superior quedará documentado aquí y en Archivo e Histórico.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {historyList.map((entry) => (
              <div
                key={entry.id}
                className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 text-xs space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`px-2 py-0.5 rounded-md font-semibold border ${
                      entry.accion === 'renovado'
                        ? 'bg-teal-50 text-teal-800 border-teal-200'
                        : entry.accion === 'reactivado'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}
                  >
                    Curso {entry.cursoEscolar} ·{' '}
                    {entry.accion === 'renovado'
                      ? 'Bolsa / Renovado'
                      : entry.accion === 'reactivado'
                      ? 'Reactivado'
                      : 'Archivado'}
                  </span>
                  <span className="font-mono text-[11px] text-neutral-500 tabular-nums">{entry.fecha}</span>
                </div>
                <p className="font-semibold text-neutral-900">{entry.motivoLabel}</p>
                {entry.observaciones && (
                  <p className="text-neutral-600 leading-relaxed">{entry.observaciones}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
