import { CalendarEvent, Candidate, CandidateDetailed } from '../types';
import { getCandidateNextCourseSummary } from './nextCourseAlerts';

export interface MadridNowParts {
  year: number;
  month: number; // 0-based
  day: number;
  iso: string;
  hour: number;
  minute: number;
  nowMinutes: number;
}

export const REMINDER_LABELS: Record<CalendarEvent['reminder'], string> = {
  '15m': '15 min antes',
  '1h': '1 hora antes',
  '24h': '24 horas antes',
  '48h': '48 horas antes',
  none: 'Sin recordatorio',
};

export const REMINDER_WINDOW_MINUTES: Record<CalendarEvent['reminder'], number> = {
  '15m': 15,
  '1h': 60,
  '24h': 24 * 60,
  '48h': 48 * 60,
  none: 0,
};

export function getMadridNowParts(): MadridNowParts {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Madrid',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(new Date());

    const y = parseInt(parts.find((p) => p.type === 'year')?.value || '', 10);
    const m = parseInt(parts.find((p) => p.type === 'month')?.value || '', 10);
    const d = parseInt(parts.find((p) => p.type === 'day')?.value || '', 10);
    let h = parseInt(parts.find((p) => p.type === 'hour')?.value || '', 10);
    const min = parseInt(parts.find((p) => p.type === 'minute')?.value || '', 10);
    if (h === 24) h = 0;

    if (y && m && d && !Number.isNaN(h) && !Number.isNaN(min)) {
      const iso = `${y}-${m.toString().padStart(2, '0')}-${d.toString().padStart(2, '0')}`;
      return {
        year: y,
        month: m - 1,
        day: d,
        iso,
        hour: h,
        minute: min,
        nowMinutes: h * 60 + min,
      };
    }
  } catch {
    // Fallback below
  }

  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const d = now.getDate();
  const h = now.getHours();
  const min = now.getMinutes();
  return {
    year: y,
    month: m,
    day: d,
    iso: `${y}-${(m + 1).toString().padStart(2, '0')}-${d.toString().padStart(2, '0')}`,
    hour: h,
    minute: min,
    nowMinutes: h * 60 + min,
  };
}

export function addDaysIsoDate(iso: string, deltaDays: number): string {
  const [y, m, d] = iso.split('-').map((n) => parseInt(n, 10));
  const dt = new Date(Date.UTC(y || 2026, (m || 1) - 1, (d || 1) + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function parseIsoDayNumber(iso: string): number {
  const [y, m, d] = iso.split('-').map((n) => parseInt(n, 10));
  if (!y || !m || !d) return NaN;
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

function parseTimeMinutes(time?: string): number {
  if (!time || !/^\d{1,2}:\d{2}/.test(time.trim())) return 9 * 60;
  const [h, m] = time.trim().split(':').map((n) => parseInt(n, 10));
  return (h || 0) * 60 + (m || 0);
}

export interface EventReminderEvaluation {
  isActive: boolean;
  isToday: boolean;
  isUpcoming: boolean;
  isWithinReminderWindow: boolean;
  minutesUntilStart: number | null;
  reminderLabel: string;
}

export function evaluateEventReminder(
  evt: CalendarEvent,
  nowParts: MadridNowParts = getMadridNowParts()
): EventReminderEvaluation {
  const reminderLabel = REMINDER_LABELS[evt.reminder || '15m'] || '15 min antes';
  if (evt.status === 'completado' || evt.status === 'cancelado' || !evt.date) {
    return {
      isActive: false,
      isToday: false,
      isUpcoming: false,
      isWithinReminderWindow: false,
      minutesUntilStart: null,
      reminderLabel,
    };
  }

  const evtDay = parseIsoDayNumber(evt.date);
  const todayDay = parseIsoDayNumber(nowParts.iso);
  if (Number.isNaN(evtDay) || Number.isNaN(todayDay)) {
    return {
      isActive: false,
      isToday: false,
      isUpcoming: false,
      isWithinReminderWindow: false,
      minutesUntilStart: null,
      reminderLabel,
    };
  }

  const dayDiff = evtDay - todayDay;
  const isToday = dayDiff === 0;
  const isUpcoming = dayDiff >= 0;

  const startMinutes = evt.allDay ? 9 * 60 : parseTimeMinutes(evt.startTime);
  const minutesUntilStart = dayDiff * 1440 + (startMinutes - nowParts.nowMinutes);

  const windowMin = REMINDER_WINDOW_MINUTES[evt.reminder || '15m'] || 0;
  // Considered active in window if within reminderLeadTime before start and up to 120 mins after start (same day)
  const isWithinReminderWindow =
    windowMin > 0 && minutesUntilStart <= windowMin && minutesUntilStart >= -120;

  return {
    isActive: isUpcoming,
    isToday,
    isUpcoming,
    isWithinReminderWindow,
    minutesUntilStart,
    reminderLabel,
  };
}

export interface UnifiedReminderItem {
  id: string;
  kind: 'calendar_event' | 'candidate_next_course';
  title: string;
  subtitle: string;
  date: string;
  timeLabel?: string;
  linkedCandidateId?: string;
  linkedName?: string;
  reminderLabel: string;
  isDueNow: boolean;
  isToday: boolean;
  event?: CalendarEvent;
  candidate?: Candidate;
}

export function buildUnifiedReminders(
  events: CalendarEvent[],
  candidates: Candidate[],
  candidateDetailedMap: Record<string, CandidateDetailed>,
  nowParts: MadridNowParts = getMadridNowParts()
): UnifiedReminderItem[] {
  const items: UnifiedReminderItem[] = [];
  const limit15Days = addDaysIsoDate(nowParts.iso, 15);

  for (const evt of events) {
    const evalRes = evaluateEventReminder(evt, nowParts);
    if (!evalRes.isActive) continue;
    if (!evalRes.isToday && !evalRes.isWithinReminderWindow && evt.date > limit15Days) continue;

    const schoolClean = (evt.schoolName || '').split('(')[0].trim();
    const who = evt.linkedName ? `Con: ${evt.linkedName}` : '';
    const subtitleParts = [
      evt.allDay ? 'Todo el día' : `${evt.startTime || '09:00'} - ${evt.endTime || '10:00'}`,
      who,
      schoolClean,
    ].filter(Boolean);

    items.push({
      id: `rem-evt-${evt.id}`,
      kind: 'calendar_event',
      title: evt.title,
      subtitle: subtitleParts.join(' · '),
      date: evt.date,
      timeLabel: evt.allDay ? 'Todo el día' : evt.startTime || '09:00',
      linkedCandidateId: evt.linkedType === 'candidato' ? evt.linkedId : undefined,
      linkedName: evt.linkedName,
      reminderLabel: evalRes.reminderLabel,
      isDueNow: evalRes.isWithinReminderWindow || evalRes.isToday,
      isToday: evalRes.isToday,
      event: evt,
    });
  }

  for (const cand of candidates) {
    const det = candidateDetailedMap[cand.id] || cand.detailedData;
    if (!det || !det.alertaProximoCurso?.activa || det.alertaProximoCurso?.resuelta) continue;
    const summary = getCandidateNextCourseSummary(det, cand);
    if (!summary.hasActiveAlert || !summary.alert) continue;

    items.push({
      id: `rem-cand-${cand.id}`,
      kind: 'candidate_next_course',
      title: `Aviso próximo curso: ${cand.name}`,
      subtitle: `${summary.alert.motivo || 'Seguimiento'} · Curso ${summary.alert.cursoObjetivo}${
        summary.alert.resumen ? ` · ${summary.alert.resumen}` : ''
      }`,
      date: summary.alert.fechaAlerta || nowParts.iso,
      linkedCandidateId: cand.id,
      linkedName: cand.name,
      reminderLabel: summary.isDueOrToday ? 'Fecha cumplida' : `Prioridad ${summary.alert.prioridad}`,
      isDueNow: summary.isDueOrToday,
      isToday: summary.alert.fechaAlerta === nowParts.iso,
      candidate: cand,
    });
  }

  items.sort((a, b) => {
    if (a.isDueNow !== b.isDueNow) return a.isDueNow ? -1 : 1;
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return (a.timeLabel || '99:99').localeCompare(b.timeLabel || '99:99');
  });

  return items;
}
