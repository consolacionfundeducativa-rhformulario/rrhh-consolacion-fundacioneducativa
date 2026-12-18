import React, { useMemo } from 'react';
import { CalendarEvent, Candidate } from '../../types';
import { StatCard } from '../ui';
import {
  addDaysIso,
  dayLabelEs,
  formatCount,
  getMadridTodayIso,
  getUpcomingInterviews,
  parseCandidateDateToIso,
  plural,
} from './panelDates';

interface PanelStatsProps {
  candidates: Candidate[];
  calendarEvents: CalendarEvent[];
  openVacanciesCount: number;
  openDocenteVacancies: number;
  openNoDocenteVacancies: number;
  hiredCount: number;
  aptoCount: number;
  interviewedCount: number;
  onOpenCandidates: () => void;
  onOpenVacancies: () => void;
  onOpenCalendar: () => void;
  /** Abre Candidatos filtrado por «Contratado». */
  onOpenHired?: () => void;
}

/** Las cuatro cifras del día: candidatos, vacantes, próxima entrevista y contrataciones. */
export const PanelStats: React.FC<PanelStatsProps> = ({
  candidates,
  calendarEvents,
  openVacanciesCount,
  openDocenteVacancies,
  openNoDocenteVacancies,
  hiredCount,
  aptoCount,
  interviewedCount,
  onOpenCandidates,
  onOpenVacancies,
  onOpenCalendar,
  onOpenHired,
}) => {
  const stats = useMemo(() => {
    const todayIso = getMadridTodayIso();
    const sevenDaysAgoIso = addDaysIso(todayIso, -6);

    let todayCount = 0;
    let last7DaysCount = 0;
    for (const c of candidates) {
      const dateIso = parseCandidateDateToIso(c.appliedDate);
      if (!dateIso) continue;
      if (dateIso === todayIso) todayCount += 1;
      if (dateIso >= sevenDaysAgoIso && dateIso <= todayIso) last7DaysCount += 1;
    }

    const upcoming = getUpcomingInterviews(calendarEvents, todayIso);
    const next = upcoming[0] || null;
    let nextLabel = '';
    if (next) {
      const day = dayLabelEs(next.date, todayIso);
      nextLabel = next.startTime ? `${day}, ${next.startTime}` : day;
    }
    return { todayCount, last7DaysCount, next, nextLabel, upcomingCount: upcoming.length };
  }, [candidates, calendarEvents]);

  const newHint =
    stats.todayCount > 0
      ? `${plural(stats.todayCount, 'nuevo', 'nuevos')} hoy y ${formatCount(stats.last7DaysCount)} esta semana`
      : stats.last7DaysCount > 0
      ? `${plural(stats.last7DaysCount, 'nuevo', 'nuevos')} esta semana`
      : 'Ninguno nuevo esta semana';

  const vacancyParts: string[] = [];
  if (openDocenteVacancies > 0) vacancyParts.push(plural(openDocenteVacancies, 'docente', 'docentes'));
  if (openNoDocenteVacancies > 0) vacancyParts.push(plural(openNoDocenteVacancies, 'no docente', 'no docentes'));

  const pending: string[] = [];
  if (aptoCount > 0) pending.push(plural(aptoCount, 'apto', 'aptos'));
  if (interviewedCount > 0) pending.push(plural(interviewedCount, 'entrevistado', 'entrevistados'));

  return (
    <section aria-label="Cifras del día" className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        label="Candidatos activos"
        value={formatCount(candidates.length)}
        hint={newHint}
        onClick={onOpenCandidates}
        actionLabel="ver candidatos"
      />
      <StatCard
        label="Vacantes abiertas"
        value={formatCount(openVacanciesCount)}
        hint={vacancyParts.length ? vacancyParts.join(' y ') : 'Ninguna abierta'}
        onClick={onOpenVacancies}
        actionLabel="ver vacantes"
      />
      <StatCard
        label="Próxima entrevista"
        value={stats.next ? <span className="text-2xl">{stats.nextLabel}</span> : <span className="text-2xl text-neutral-400">Sin citas</span>}
        hint={
          stats.next
            ? stats.next.linkedName || stats.next.title
            : 'No hay entrevistas pendientes'
        }
        onClick={onOpenCalendar}
        actionLabel="abrir calendario"
      />
      <StatCard
        label="Contratados este curso"
        value={formatCount(hiredCount)}
        hint={pending.length ? `Pendientes de decisión: ${pending.join(' y ')}` : 'Nadie pendiente de decisión'}
        onClick={onOpenHired || onOpenCandidates}
        actionLabel="ver contratados"
      />
    </section>
  );
};
