import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import type {
  ArchiveRecordCandidate,
  Candidate,
  CandidateDetailed,
  CandidateNextCourseAlert,
  CandidateNextCourseNote,
} from '../../types';
import { Button, Section, cx } from '../ui';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { FIELD_CLASSES, FormField, TEXTAREA_CLASSES } from '../ui/Field';
import { StatusLabel, type StatusTone } from '../ui/StatusLabel';
import { CURSOS_ESCOLARES } from '../../data/archiveMock';
import {
  formatIsoDateEs,
  getTodayIsoDate,
  isNextCourseAlertDue,
  NEXT_COURSE_MOTIVOS,
  resolveNextAcademicCourse,
  resolveNextNaturalYear,
} from '../../utils/nextCourseAlerts';

interface TabProximoCursoProps {
  candidate: Candidate;
  detailed: CandidateDetailed;
  /** Curso que se está viendo en la aplicación («2026/27»). */
  academicYear?: string;
  /** Registro de la ficha en Archivo, si se guardó en la bolsa. */
  archivedBolsaRecord?: ArchiveRecordCandidate;
  /** Abre «Incluir en la bolsa», la misma ventana que en el directorio. */
  onOpenBolsa: () => void;
  /** Guarda al momento el aviso y las notas; no esperan en la barra de cambios de la ficha. */
  onUpdateNextCourseData: (
    alerta: CandidateNextCourseAlert | undefined,
    notas: CandidateNextCourseNote[],
    feedbackMsg: string
  ) => Promise<boolean>;
}

/** Las fechas en que se suele llamar: la campaña de mayo y junio y el comienzo de curso. */
const CAMPAIGN_DATES = [
  { monthDay: '05-01', label: '1 de mayo' },
  { monthDay: '06-15', label: '15 de junio' },
  { monthDay: '09-01', label: '1 de septiembre' },
];

const courseStartYear = (course?: string): number => Number((course || '').match(/\d{4}/)?.[0] || 0);

/** El curso siguiente al que se está viendo («2026/27» → «2027/28»). */
function nextCourseOf(academicYear?: string): string {
  const next = resolveNextAcademicCourse(academicYear);
  if (CURSOS_ESCOLARES.includes(next)) return next;
  return CURSOS_ESCOLARES.includes('2027/28') ? '2027/28' : CURSOS_ESCOLARES[0];
}

interface AlertDraft {
  curso: string;
  fecha: string;
  motivo: string;
  resumen: string;
}

/** El aviso activo tal cual; si no hay, uno nuevo para el 1 de mayo del curso siguiente. */
function draftFrom(alert: CandidateNextCourseAlert | undefined, fallbackCourse: string): AlertDraft {
  if (alert?.activa && !alert.resuelta) {
    return {
      curso: alert.cursoObjetivo || fallbackCourse,
      fecha: alert.fechaAlerta || '',
      motivo: alert.motivo || NEXT_COURSE_MOTIVOS[0],
      resumen: alert.resumen || '',
    };
  }
  return {
    curso: fallbackCourse,
    fecha: `${resolveNextNaturalYear(fallbackCourse)}-05-01`,
    motivo: NEXT_COURSE_MOTIVOS[0],
    resumen: '',
  };
}

const alertKey = (alert?: CandidateNextCourseAlert): string => JSON.stringify(alert ?? null);

/** La lista de opciones con el valor guardado delante, si no estaba en ella. */
const withValue = (options: string[], value: string): string[] =>
  value && !options.includes(value) ? [value, ...options] : options;

/** «Reserva en Bolsa…» → «reserva en Bolsa…», para ir dentro de una frase. */
const lowerFirst = (text: string): string => text.charAt(0).toLocaleLowerCase('es') + text.slice(1);

export const TabProximoCurso: React.FC<TabProximoCursoProps> = ({
  candidate,
  detailed,
  academicYear,
  archivedBolsaRecord,
  onOpenBolsa,
  onUpdateNextCourseData,
}) => {
  const id = useId();
  const defaultCourse = useMemo(() => nextCourseOf(academicYear), [academicYear]);
  /** Del curso que se ve en adelante: un aviso no se pone para un curso que ya pasó. */
  const courseOptions = useMemo(() => {
    const from = courseStartYear(academicYear);
    return CURSOS_ESCOLARES.filter((c) => courseStartYear(c) >= from).sort();
  }, [academicYear]);

  const alert = detailed.alertaProximoCurso;
  const hasActiveAlert = Boolean(alert?.activa && !alert.resuelta);
  const alertIsDue = isNextCourseAlertDue(alert);
  const notes = useMemo(
    () => (Array.isArray(detailed.notasProximoCurso) ? detailed.notasProximoCurso : []),
    [detailed.notasProximoCurso]
  );

  const [draft, setDraft] = useState<AlertDraft>(() => draftFrom(alert, defaultCourse));
  const [noteText, setNoteText] = useState('');
  const [noteCourse, setNoteCourse] = useState(() => (hasActiveAlert && alert?.cursoObjetivo) || defaultCourse);
  const [noteToDelete, setNoteToDelete] = useState<CandidateNextCourseNote | null>(null);
  const [busy, setBusy] = useState<null | 'alert' | 'resolve' | 'note'>(null);
  /** El aviso de antes y el que se envía al guardar: si la ficha pasa por ellos, el cambio es nuestro. */
  const ownAlertKeysRef = useRef<string[]>([]);
  const contextRef = useRef(`${detailed.id}|${defaultCourse}`);

  // Otra ficha, o el aviso cambió desde fuera (p. ej. «Marcar como atendido» en la cabecera).
  // Al guardar, la ficha enseña el aviso nuevo y, si falla, vuelve al de antes: en los dos casos
  // el borrador se queda como está, para no perder lo escrito.
  useEffect(() => {
    const context = `${detailed.id}|${defaultCourse}`;
    const sameContext = contextRef.current === context;
    contextRef.current = context;
    if (sameContext && ownAlertKeysRef.current.includes(alertKey(detailed.alertaProximoCurso))) return;
    ownAlertKeysRef.current = [];
    setDraft(draftFrom(detailed.alertaProximoCurso, defaultCourse));
  }, [detailed.id, detailed.alertaProximoCurso, defaultCourse]);

  useEffect(() => {
    const a = detailed.alertaProximoCurso;
    setNoteText('');
    setNoteCourse((a?.activa && !a.resuelta && a.cursoObjetivo) || defaultCourse);
    setNoteToDelete(null);
    // Solo al cambiar de ficha: el curso de la nota no sigue al aviso mientras se escribe.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detailed.id, defaultCourse]);

  const draftYear = courseStartYear(draft.curso) || resolveNextNaturalYear(draft.curso);

  const changeCourse = (curso: string) => {
    const year = courseStartYear(curso) || resolveNextNaturalYear(curso);
    // La fecha se va con el curso: el 1 de mayo de 2027 pasa a ser el 1 de mayo de 2028.
    const monthDay = /^\d{4}-\d{2}-\d{2}$/.test(draft.fecha) ? draft.fecha.slice(5) : '05-01';
    setDraft((prev) => ({ ...prev, curso, fecha: `${year}-${monthDay}` }));
  };

  const saveAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy('alert');
    try {
      const next: CandidateNextCourseAlert = {
        activa: true,
        resuelta: false,
        cursoObjetivo: draft.curso,
        anioObjetivo: Number(draft.fecha.slice(0, 4)) || resolveNextNaturalYear(draft.curso),
        fechaAlerta: draft.fecha || undefined,
        prioridad: hasActiveAlert && alert ? alert.prioridad : 'alta',
        motivo: draft.motivo,
        resumen: draft.resumen.trim() || undefined,
        actualizadaEn: getTodayIsoDate(),
      };
      ownAlertKeysRef.current = [alertKey(alert), alertKey(next)];
      await onUpdateNextCourseData(
        next,
        notes,
        draft.fecha ? `Aviso guardado para el ${formatIsoDateEs(draft.fecha)}.` : `Aviso guardado para el curso ${draft.curso}.`
      );
    } finally {
      setBusy(null);
    }
  };

  const resolveAlert = async () => {
    if (busy || !alert) return;
    setBusy('resolve');
    try {
      await onUpdateNextCourseData(
        { ...alert, activa: false, resuelta: true, actualizadaEn: getTodayIsoDate() },
        notes,
        'Aviso marcado como atendido.'
      );
    } finally {
      setBusy(null);
    }
  };

  const addNote = async (e: React.FormEvent) => {
    e.preventDefault();
    const texto = noteText.trim();
    if (!texto || busy) return;
    setBusy('note');
    try {
      const note: CandidateNextCourseNote = {
        id: `nc-note-${Date.now()}`,
        texto,
        cursoObjetivo: noteCourse,
        anioObjetivo: resolveNextNaturalYear(noteCourse),
        fechaCreacion: getTodayIsoDate(),
      };
      if (await onUpdateNextCourseData(alert, [note, ...notes], 'Nota guardada.')) setNoteText('');
    } finally {
      setBusy(null);
    }
  };

  const deleteNote = async () => {
    if (!noteToDelete || busy) return;
    setBusy('note');
    try {
      await onUpdateNextCourseData(
        alert,
        notes.filter((n) => n.id !== noteToDelete.id),
        'Nota borrada.'
      );
      setNoteToDelete(null);
    } finally {
      setBusy(null);
    }
  };

  const alertStatus: { tone: StatusTone; text: string } = hasActiveAlert
    ? alertIsDue
      ? { tone: 'warning', text: `Pendiente desde el ${formatIsoDateEs(alert?.fechaAlerta)}` }
      : alert?.fechaAlerta
      ? { tone: 'brand', text: `Avisará el ${formatIsoDateEs(alert.fechaAlerta)}` }
      : { tone: 'brand', text: 'Activo, sin fecha' }
    : alert?.resuelta && alert.actualizadaEn
    ? { tone: 'muted', text: `Sin aviso: el último se atendió el ${formatIsoDateEs(alert.actualizadaEn)}` }
    : { tone: 'muted', text: 'Sin aviso' };

  const bolsaCourse =
    detailed.cursoEscolar ||
    candidate.cursoEscolar ||
    candidate.tags?.find((t) => t.startsWith('Renovado '))?.replace('Renovado ', '');
  const inBolsa = Boolean(
    archivedBolsaRecord ||
      candidate.tags?.includes('Bolsa de Reserva') ||
      detailed.renovadoDesdeCurso ||
      candidate.renovadoDesdeCurso
  );

  const alertFormId = `${id}-aviso`;
  const field = (name: string) => `${id}-${name}`;

  return (
    <div className="space-y-5">
      <Section
        title="Aviso de seguimiento"
        description="Para acordarse de esta persona el día que elijas: sale en la ficha, en el directorio y en los recordatorios."
        actions={<StatusLabel tone={alertStatus.tone}>{alertStatus.text}</StatusLabel>}
        footer={
          <>
            {hasActiveAlert ? (
              <Button variant="ghost" size="sm" onClick={resolveAlert} disabled={Boolean(busy)}>
                Marcar como atendido
              </Button>
            ) : (
              <span />
            )}
            <Button type="submit" form={alertFormId} disabled={Boolean(busy)}>
              {busy === 'alert' ? 'Guardando…' : hasActiveAlert ? 'Guardar el aviso' : 'Activar el aviso'}
            </Button>
          </>
        }
      >
        <form id={alertFormId} onSubmit={saveAlert} className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
          <FormField id={field('curso')} label="Curso">
            <select value={draft.curso} onChange={(e) => changeCourse(e.target.value)} className={FIELD_CLASSES}>
              {withValue(courseOptions, draft.curso).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </FormField>

          <FormField
            id={field('fecha')}
            label="Fecha del aviso"
            hint={
              <>
                Campaña de {draftYear}:{' '}
                {CAMPAIGN_DATES.map((preset, index) => (
                  <React.Fragment key={preset.monthDay}>
                    {index > 0 ? (index === CAMPAIGN_DATES.length - 1 ? ' o ' : ', ') : null}
                    <button
                      type="button"
                      onClick={() => setDraft((prev) => ({ ...prev, fecha: `${draftYear}-${preset.monthDay}` }))}
                      className="font-medium text-brand-700 underline-offset-2 hover:underline"
                    >
                      {preset.label}
                    </button>
                  </React.Fragment>
                ))}
                .
              </>
            }
          >
            <input
              type="date"
              value={draft.fecha}
              onChange={(e) => setDraft((prev) => ({ ...prev, fecha: e.target.value }))}
              className={FIELD_CLASSES}
            />
          </FormField>

          <FormField id={field('motivo')} label="Motivo">
            <select
              value={draft.motivo}
              onChange={(e) => setDraft((prev) => ({ ...prev, motivo: e.target.value }))}
              className={FIELD_CLASSES}
            >
              {withValue(NEXT_COURSE_MOTIVOS, draft.motivo).map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </FormField>

          <FormField
            id={field('resumen')}
            label={
              <>
                Qué hay que hacer <span className="font-normal text-neutral-500">(opcional)</span>
              </>
            }
          >
            <input
              type="text"
              value={draft.resumen}
              onChange={(e) => setDraft((prev) => ({ ...prev, resumen: e.target.value }))}
              placeholder="Por ejemplo: llamar si sale una vacante de Inglés en Primaria."
              className={FIELD_CLASSES}
            />
          </FormField>
        </form>
      </Section>

      <Section
        title="Notas para el próximo curso"
        description="Lo que conviene saber el curso que viene: disponibilidad, compromisos, lo que quedó pendiente. Se encuentran con el buscador del directorio."
      >
        {notes.length ? (
          <ul className="mb-5 divide-y divide-neutral-100 border-b border-neutral-100">
            {notes.map((note) => (
              <li key={note.id} className="flex items-start justify-between gap-4 py-3 first:pt-0">
                <div className="min-w-0">
                  <p className="text-sm whitespace-pre-line text-neutral-900">{note.texto}</p>
                  <p className="mt-0.5 text-xs text-neutral-500 tabular-nums">
                    {[
                      `Curso ${note.cursoObjetivo}`,
                      note.categoria ? lowerFirst(note.categoria) : '',
                      formatIsoDateEs(note.fechaCreacion),
                    ]
                      .filter(Boolean)
                      .join(', ')}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setNoteToDelete(note)}
                  disabled={Boolean(busy)}
                  aria-label={`Borrar la nota del ${formatIsoDateEs(note.fechaCreacion)}`}
                >
                  Borrar
                </Button>
              </li>
            ))}
          </ul>
        ) : null}

        <form onSubmit={addNote} className="space-y-3">
          <FormField id={field('nota')} label={notes.length ? 'Otra nota' : 'Nueva nota'}>
            <textarea
              rows={3}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Por ejemplo: disponible a jornada completa desde septiembre; termina el máster en junio."
              className={cx(TEXTAREA_CLASSES, 'resize-y')}
            />
          </FormField>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <FormField id={field('nota-curso')} label="Para el curso" className="w-40">
              <select value={noteCourse} onChange={(e) => setNoteCourse(e.target.value)} className={FIELD_CLASSES}>
                {withValue(courseOptions, noteCourse).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </FormField>
            <Button type="submit" disabled={!noteText.trim() || Boolean(busy)}>
              {busy === 'note' && !noteToDelete ? 'Guardando…' : 'Añadir la nota'}
            </Button>
          </div>
        </form>
      </Section>

      <Section
        title="Bolsa de reserva"
        description="Para contar con esta persona el curso que viene, con sus valoraciones, entrevistas y documentos."
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          {inBolsa ? (
            <div className="min-w-0 space-y-1">
              <StatusLabel tone="success">
                {bolsaCourse ? `En la bolsa para el curso ${bolsaCourse}` : 'En la bolsa'}
              </StatusLabel>
              {archivedBolsaRecord ? (
                <p className="pl-4 text-sm text-neutral-500 tabular-nums">
                  Guardada en Archivo el {archivedBolsaRecord.fechaArchivo}, desde el curso{' '}
                  {archivedBolsaRecord.cursoEscolar}.
                </p>
              ) : null}
            </div>
          ) : (
            <StatusLabel tone="muted">No está en la bolsa</StatusLabel>
          )}
          <Button onClick={onOpenBolsa}>Incluir en la bolsa</Button>
        </div>
      </Section>

      <ConfirmDialog
        open={Boolean(noteToDelete)}
        title="¿Borrar esta nota?"
        description={noteToDelete ? `«${noteToDelete.texto.length > 140 ? `${noteToDelete.texto.slice(0, 140)}…` : noteToDelete.texto}»` : undefined}
        confirmLabel="Borrar la nota"
        tone="danger"
        busy={busy === 'note'}
        onConfirm={deleteNote}
        onCancel={() => setNoteToDelete(null)}
      />
    </div>
  );
};
