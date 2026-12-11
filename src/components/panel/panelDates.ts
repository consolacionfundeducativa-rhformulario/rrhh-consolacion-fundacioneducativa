/** Fechas del panel en hora de Madrid. */
export function getMadridTodayIso(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Madrid',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function parseCandidateDateToIso(value?: string): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}-${isoMatch[3].padStart(2, '0')}`;
  }

  const esMatch = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})/);
  if (esMatch) {
    const d = esMatch[1].padStart(2, '0');
    const m = esMatch[2].padStart(2, '0');
    let y = parseInt(esMatch[3], 10);
    if (y < 100) y += 2000;
    const monthNum = parseInt(m, 10);
    const dayNum = parseInt(d, 10);
    if (monthNum >= 1 && monthNum <= 12 && dayNum >= 1 && dayNum <= 31) {
      return `${y}-${m}-${d}`;
    }
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10);
}

export function addDaysIso(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map((n) => parseInt(n, 10));
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

export function formatShortIsoEs(isoDate: string): string {
  const [y, m, d] = isoDate.split('-');
  if (!y || !m || !d) return isoDate;
  return `${d}/${m}/${y}`;
}

const NUMBER_ES = new Intl.NumberFormat('es-ES');
export function formatCount(n: number): string {
  return NUMBER_ES.format(n);
}

/** "1 candidato" / "3 candidatos" */
export function plural(n: number, one: string, many: string): string {
  return `${formatCount(n)} ${n === 1 ? one : many}`;
}

/** "Hoy", "Mañana" o la fecha corta. */
export function dayLabelEs(isoDate: string, todayIso: string): string {
  if (isoDate === todayIso) return 'Hoy';
  if (isoDate === addDaysIso(todayIso, 1)) return 'Mañana';
  return formatShortIsoEs(isoDate);
}

/**
 * Entrevistas pendientes desde hoy, en orden de fecha y hora. La misma regla para la
 * tarjeta «Próxima entrevista» y para la lista del panel.
 */
export function getUpcomingInterviews<T extends { category: string; status: string; date: string; startTime?: string }>(
  events: T[],
  todayIso: string
): T[] {
  return events
    .filter(
      (ev) =>
        ev.category === 'entrevistas' &&
        ev.status !== 'cancelado' &&
        ev.status !== 'completado' &&
        Boolean(ev.date) &&
        ev.date >= todayIso
    )
    .sort((a, b) =>
      a.date !== b.date ? a.date.localeCompare(b.date) : (a.startTime || '99:99').localeCompare(b.startTime || '99:99')
    );
}
