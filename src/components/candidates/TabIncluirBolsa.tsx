import React, { useMemo, useState } from 'react';
import {
  CalendarPlus,
  CheckCircle2,
  FolderArchive,
  History,
  ShieldCheck,
  Sparkles,
  Users
} from 'lucide-react';
import { ArchiveRecordCandidate, Candidate, CandidateDetailed } from '../../types';
import { ANIOS_NATURALES, CURSOS_ESCOLARES } from '../../data/archiveMock';

export interface IncludeBolsaPayload {
  sourceCourse: string;
  targetCourse: string;
  anioNatural: number;
  observaciones: string;
  keepActiveInNextCourse: boolean;
}

interface TabIncluirBolsaProps {
  candidate: Candidate;
  detailed: CandidateDetailed;
  academicYear?: string;
  archivedBolsaRecord?: ArchiveRecordCandidate;
  onIncludeInBolsa: (payload: IncludeBolsaPayload) => Promise<void> | void;
}

const resolveNextCourse = (currentAcademicYear?: string): string => {
  const match = (currentAcademicYear || '').match(/(\d{4})/);
  if (match) {
    const nextStart = Number(match[1]) + 1;
    const nextShort = String(nextStart + 1).slice(-2);
    const nextLabel = `${nextStart}/${nextShort}`;
    if (CURSOS_ESCOLARES.includes(nextLabel)) {
      return nextLabel;
    }
  }
  return CURSOS_ESCOLARES.includes('2027/28') ? '2027/28' : CURSOS_ESCOLARES[0];
};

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
  onIncludeInBolsa
}) => {
  const defaultSource = useMemo(() => normalizeCourseLabel(academicYear), [academicYear]);
  const defaultTarget = useMemo(() => resolveNextCourse(defaultSource), [defaultSource]);

  const [sourceCourse, setSourceCourse] = useState<string>(defaultSource);
  const [targetCourse, setTargetCourse] = useState<string>(defaultTarget);
  const [anioNatural, setAnioNatural] = useState<number>(() => {
    const m = defaultSource.match(/(\d{4})/);
    return m ? Number(m[1]) : 2026;
  });
  const [keepActiveInNextCourse, setKeepActiveInNextCourse] = useState<boolean>(true);
  const [observaciones, setObservaciones] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      await onIncludeInBolsa({
        sourceCourse,
        targetCourse,
        anioNatural,
        observaciones: observaciones.trim(),
        keepActiveInNextCourse
      });
      setObservaciones('');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Tarjeta principal de inclusión en Bolsa y Curso sucesivo */}
      <div className="bg-white rounded-2xl border border-neutral-200/90 shadow-2xs p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-neutral-100">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-teal-50 border border-teal-200 text-teal-700 flex items-center justify-center shrink-0">
              <CalendarPlus className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base sm:text-lg font-bold text-neutral-950">
                  6. Incluir en Bolsa de Reserva y Curso Sucesivo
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
                Registra a <strong>{candidate.name}</strong> para el próximo curso escolar y añade su expediente en{' '}
                <strong>Archivo e Histórico → Bolsa de Reserva</strong> sin perder ninguna valoración, entrevista ni documento.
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

        <form onSubmit={handleSubmit} className="space-y-5">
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
                  setTargetCourse(resolveNextCourse(nextSrc));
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
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
              Observaciones de continuidad / disponibilidad (opcional)
            </label>
            <textarea
              rows={2}
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              placeholder={`Ej. El/la candidato/a confirma interés para vacantes y sustituciones del curso ${targetCourse}.`}
              className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 bg-neutral-50 focus:bg-white focus:outline-none focus:border-teal-600 text-sm text-neutral-900 resize-none"
            />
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

      {/* Trazabilidad histórica por cursos */}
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
