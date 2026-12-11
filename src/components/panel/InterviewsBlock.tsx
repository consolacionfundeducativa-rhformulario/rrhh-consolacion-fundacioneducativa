import React, { useMemo } from 'react';
import { ArrowRight } from 'lucide-react';
import type { CalendarEvent, Candidate } from '../../types';
import { Section } from '../ui';
import { dayLabelEs, getMadridTodayIso, getUpcomingInterviews, plural } from './panelDates';

interface InterviewsBlockProps {
  calendarEvents: CalendarEvent[];
  candidates: Candidate[];
  onOpenCandidateDetail: (candidate: Candidate) => void;
  onOpenCalendar: () => void;
}

const MAX_ROWS = 5;

const MODALITY: Record<CalendarEvent['locationType'], string> = {
  presencial: 'Presencial',
  videollamada: 'Videollamada',
  interno: 'Reunión interna',
};

/** Próximas entrevistas del calendario; cada fila abre la ficha del candidato si está enlazado. */
export const InterviewsBlock: React.FC<InterviewsBlockProps> = ({
  calendarEvents,
  candidates,
  onOpenCandidateDetail,
  onOpenCalendar,
}) => {
  const todayIso = getMadridTodayIso();
  const upcoming = useMemo(() => getUpcomingInterviews(calendarEvents, todayIso), [calendarEvents, todayIso]);
  const visible = upcoming.slice(0, MAX_ROWS);
  // Sin citas no aporta nada: la tarjeta «Próxima entrevista» ya lo dice.
  if (visible.length === 0) return null;

  const openEvent = (event: CalendarEvent) => {
    const name = (event.linkedName || '').trim().toLowerCase();
    const candidate =
      (event.linkedType === 'candidato' && event.linkedId
        ? candidates.find((c) => c.id === event.linkedId)
        : undefined) || (name ? candidates.find((c) => c.name.trim().toLowerCase() === name) : undefined);
    if (candidate) onOpenCandidateDetail(candidate);
    else onOpenCalendar();
  };

  return (
    <Section
      title="Próximas entrevistas"
      footer={
        <>
          <span className="text-neutral-500">
            {upcoming.length > MAX_ROWS
              ? `Se muestran ${MAX_ROWS} de ${upcoming.length}`
              : plural(upcoming.length, 'cita pendiente', 'citas pendientes')}
          </span>
          <button
            type="button"
            onClick={onOpenCalendar}
            className="group inline-flex items-center gap-1 font-medium text-brand-700 hover:text-brand-800"
          >
            Abrir calendario
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </button>
        </>
      }
    >
      <ul className="-mx-2 -my-1 divide-y divide-neutral-100">
        {visible.map((event) => {
          const who = event.linkedName || event.title;
          const where = [MODALITY[event.locationType], event.schoolName].filter(Boolean).join(', ');
          return (
            <li key={event.id}>
              <button
                type="button"
                onClick={() => openEvent(event)}
                className="flex w-full items-center gap-4 rounded-lg px-2 py-2.5 text-left transition-colors hover:bg-neutral-50"
              >
                <span className="w-20 shrink-0">
                  <span className="block text-sm font-medium text-neutral-900">{dayLabelEs(event.date, todayIso)}</span>
                  <span className="block text-xs tabular-nums text-neutral-500">{event.startTime || 'Sin hora'}</span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-neutral-900" title={who}>
                    {who}
                  </span>
                  <span className="block truncate text-xs text-neutral-500">{where}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </Section>
  );
};
