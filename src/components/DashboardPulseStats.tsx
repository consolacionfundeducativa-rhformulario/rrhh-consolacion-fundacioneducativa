import React, { useMemo } from 'react';
import {
  Building2,
  CalendarClock,
  ChevronRight,
  GraduationCap,
  UserPlus,
} from 'lucide-react';
import { CalendarEvent, Candidate, CandidateDetailed, ThemeConfig, VacancyEtapa } from '../types';
import { resolveEtapasForCandidate } from '../data/reportsMock';

interface DashboardPulseStatsProps {
  theme: ThemeConfig;
  candidates: Candidate[];
  candidateDetailedMap: Record<string, CandidateDetailed>;
  calendarEvents: CalendarEvent[];
  onOpenCandidates: () => void;
  onOpenCalendar: () => void;
  onOpenReports: () => void;
}

const ETAPA_DISPLAY: Record<VacancyEtapa, string> = {
  AULA_03: 'Aula Infantil 0-3',
  INF: 'Educación Infantil',
  PRIM: 'Educación Primaria',
  SEC: 'Secundaria (ESO)',
  BACH: 'Bachillerato',
  CFGM: 'Grado Medio (CFGM)',
  FP: 'Formación Profesional',
  PAS: 'Perfiles y PAS',
};

function getMadridTodayIso(): string {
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

function parseCandidateDateToIso(value?: string): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  // YYYY-MM-DD...
  const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const y = isoMatch[1];
    const m = isoMatch[2].padStart(2, '0');
    const d = isoMatch[3].padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const esMatch = trimmed.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{2,4})/);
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

function addDaysIso(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map((n) => parseInt(n, 10));
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function formatShortIsoEs(isoDate: string): string {
  const [y, m, d] = isoDate.split('-');
  if (!y || !m || !d) return isoDate;
  return `${d}/${m}/${y}`;
}

export const DashboardPulseStats: React.FC<DashboardPulseStatsProps> = ({
  candidates,
  candidateDetailedMap,
  calendarEvents,
  onOpenCandidates,
  onOpenCalendar,
  onOpenReports,
}) => {
  const stats = useMemo(() => {
    const todayIso = getMadridTodayIso();
    const tomorrowIso = addDaysIso(todayIso, 1);
    const sevenDaysAgoIso = addDaysIso(todayIso, -6);
    const monthPrefix = todayIso.slice(0, 7);

    let todayCount = 0;
    let last7DaysCount = 0;
    let thisMonthCount = 0;
    let latestIso = '';

    // Cada candidato cuenta una sola vez: solo docente, solo PAS o ambos.
    let docenteCount = 0;
    let pasCount = 0;
    let bothCount = 0;

    const etapaCounts = new Map<VacancyEtapa, number>();
    const schoolCounts = new Map<string, number>();

    candidates.forEach((c) => {
      const det = candidateDetailedMap[c.id] || c.detailedData;
      const dateIso = parseCandidateDateToIso(c.appliedDate);

      if (dateIso) {
        if (dateIso === todayIso) todayCount += 1;
        if (dateIso >= sevenDaysAgoIso && dateIso <= todayIso) last7DaysCount += 1;
        if (dateIso.startsWith(monthPrefix)) thisMonthCount += 1;
        if (!latestIso || dateIso > latestIso) latestIso = dateIso;
      }

      const etapas = resolveEtapasForCandidate(c, det);
      const hasDocente = etapas.some((e) => e !== 'PAS');
      const hasPas = etapas.includes('PAS');
      if (hasDocente && hasPas) bothCount += 1;
      else if (hasDocente) docenteCount += 1;
      else if (hasPas) pasCount += 1;

      etapas.forEach((et) => {
        etapaCounts.set(et, (etapaCounts.get(et) || 0) + 1);
      });

      const schools = det?.postulaA?.colegiosInteres || [];
      schools.forEach((rawSchool) => {
        const clean = (rawSchool || '').trim();
        if (!clean || /sin sede seleccionada/i.test(clean)) return;
        schoolCounts.set(clean, (schoolCounts.get(clean) || 0) + 1);
      });
    });

    // Próximas entrevistas
    const upcomingInterviews = calendarEvents
      .filter(
        (ev) =>
          ev.category === 'entrevistas' &&
          ev.status !== 'cancelado' &&
          ev.status !== 'completado' &&
          Boolean(ev.date) &&
          ev.date >= todayIso
      )
      .sort((a, b) => {
        if (a.date !== b.date) return a.date.localeCompare(b.date);
        return (a.startTime || '99:99').localeCompare(b.startTime || '99:99');
      });

    const nextInterview = upcomingInterviews[0] || null;
    const todayInterviewsCount = upcomingInterviews.filter((ev) => ev.date === todayIso).length;
    const completedInterviewsCount = calendarEvents.filter(
      (ev) => ev.category === 'entrevistas' && ev.status === 'completado'
    ).length;

    let nextInterviewDateLabel = '';
    if (nextInterview) {
      if (nextInterview.date === todayIso) nextInterviewDateLabel = 'Hoy';
      else if (nextInterview.date === tomorrowIso) nextInterviewDateLabel = 'Mañana';
      else nextInterviewDateLabel = formatShortIsoEs(nextInterview.date);
    }

    const totalCandidates = candidates.length;
    const percentOf = (count: number) =>
      totalCandidates > 0 ? Math.round((count / totalCandidates) * 100) : 0;
    const docentePct = percentOf(docenteCount);
    const pasPct = percentOf(pasCount);
    const bothPct = percentOf(bothCount);

    let topEtapa: { label: string; count: number } | null = null;
    etapaCounts.forEach((count, key) => {
      if (!topEtapa || count > topEtapa.count) {
        topEtapa = { label: ETAPA_DISPLAY[key] || key, count };
      }
    });

    let topSchool: { name: string; count: number } | null = null;
    schoolCounts.forEach((count, name) => {
      if (!topSchool || count > topSchool.count) {
        topSchool = { name, count };
      }
    });

    return {
      todayCount,
      last7DaysCount,
      thisMonthCount,
      latestDateEs: latestIso ? formatShortIsoEs(latestIso) : '',
      nextInterview,
      nextInterviewDateLabel,
      todayInterviewsCount,
      upcomingInterviewsCount: upcomingInterviews.length,
      completedInterviewsCount,
      docenteCount,
      pasCount,
      bothCount,
      docentePct,
      pasPct,
      bothPct,
      topEtapa: topEtapa as { label: string; count: number } | null,
      topSchool: topSchool as { name: string; count: number } | null,
      schoolsCoveredCount: schoolCounts.size,
    };
  }, [candidates, candidateDetailedMap, calendarEvents]);

  return (
    <section
      aria-label="Indicadores operativos del día"
      className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-8"
    >
      {/* 1. Registros del día */}
      <button
        type="button"
        onClick={onOpenCandidates}
        className="text-left bg-sky-50/65 hover:bg-sky-50 rounded-2xl p-5 border border-sky-200/85 hover:border-sky-300 transition-colors flex flex-col justify-between cursor-pointer group"
      >
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-neutral-500">
              Registros del día
            </span>
            <UserPlus className="w-4 h-4 text-brand-600 shrink-0" />
          </div>

          <div className="mt-2.5 flex items-baseline gap-2.5">
            <span className="text-2xl sm:text-3xl font-bold text-neutral-950 tracking-tight tabular-nums">
              {stats.todayCount}
            </span>
            <span className="text-xs font-medium text-neutral-500">
              {stats.todayCount === 1 ? 'nuevo hoy' : 'nuevos hoy'}
            </span>
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-neutral-100 flex items-center justify-between gap-2 text-xs text-neutral-600 tabular-nums">
          <span className="truncate">
            7 días: <strong className="text-neutral-900">{stats.last7DaysCount}</strong>
            <span aria-hidden="true"> · </span>
            Mes: <strong className="text-neutral-900">{stats.thisMonthCount}</strong>
          </span>
          <ChevronRight className="w-3.5 h-3.5 text-neutral-400 group-hover:text-brand-600 group-hover:translate-x-0.5 transition-all shrink-0" />
        </div>
      </button>

      {/* 2. Próxima entrevista */}
      <button
        type="button"
        onClick={onOpenCalendar}
        className="text-left bg-emerald-50/65 hover:bg-emerald-50 rounded-2xl p-5 border border-emerald-200/85 hover:border-emerald-300 transition-colors flex flex-col justify-between cursor-pointer group"
      >
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-neutral-500">
              Próxima entrevista
            </span>
            <CalendarClock className="w-4 h-4 text-emerald-600 shrink-0" />
          </div>

          {stats.nextInterview ? (
            <div className="mt-2.5">
              <div className="text-base sm:text-lg font-bold text-neutral-950 truncate">
                {stats.nextInterview.linkedName || stats.nextInterview.title}
              </div>
              <div className="text-xs text-emerald-700 font-semibold mt-0.5 tabular-nums truncate">
                {stats.nextInterviewDateLabel}
                {stats.nextInterview.startTime ? ` · ${stats.nextInterview.startTime}` : ''}
                {stats.nextInterview.schoolName ? ` · ${stats.nextInterview.schoolName}` : ''}
              </div>
            </div>
          ) : (
            <div className="mt-2.5">
              <div className="text-lg font-bold text-neutral-900">
                Sin citas próximas
              </div>
              <div className="text-xs text-neutral-500 mt-0.5">
                Agenda disponible en Calendario
              </div>
            </div>
          )}
        </div>

        <div className="mt-4 pt-3 border-t border-neutral-100 flex items-center justify-between gap-2 text-xs text-neutral-600 tabular-nums">
          <span className="truncate">
            {stats.upcomingInterviewsCount > 0
              ? `${stats.todayInterviewsCount} hoy · ${stats.upcomingInterviewsCount} pendientes`
              : `${stats.completedInterviewsCount} entrevistas completadas`}
          </span>
          <ChevronRight className="w-3.5 h-3.5 text-neutral-400 group-hover:text-emerald-600 group-hover:translate-x-0.5 transition-all shrink-0" />
        </div>
      </button>

      {/* 3. Docentes vs Perfiles PAS */}
      <button
        type="button"
        onClick={onOpenCandidates}
        className="text-left bg-violet-50/65 hover:bg-violet-50 rounded-2xl p-5 border border-violet-200/85 hover:border-violet-300 transition-colors flex flex-col justify-between cursor-pointer group"
      >
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-neutral-500">
              Distribución Docente / PAS
            </span>
            <GraduationCap className="w-4 h-4 text-violet-600 shrink-0" />
          </div>

          <div className="mt-2.5 flex items-baseline justify-between gap-2 tabular-nums">
            <div>
              <span className="text-xl sm:text-2xl font-bold text-neutral-950">
                {stats.docenteCount}
              </span>
              <span className="text-xs text-neutral-500 ml-1">docentes</span>
            </div>
            <div>
              <span className="text-xl sm:text-2xl font-bold text-neutral-950">
                {stats.pasCount}
              </span>
              <span className="text-xs text-neutral-500 ml-1">PAS</span>
            </div>
          </div>

          <div className="mt-2.5 h-1.5 w-full rounded-full bg-neutral-100 overflow-hidden flex">
            <div
              className="h-full bg-brand-600 transition-all duration-300"
              style={{ width: `${stats.docentePct}%` }}
            />
            <div
              className="h-full bg-violet-500 transition-all duration-300"
              style={{ width: `${stats.pasPct}%` }}
            />
            <div
              className="h-full bg-indigo-300 transition-all duration-300"
              style={{ width: `${stats.bothPct}%` }}
            />
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-neutral-100 flex items-center justify-between gap-2 text-xs text-neutral-600 tabular-nums">
          <span className="truncate">
            {stats.bothCount > 0
              ? `${stats.bothCount} optan a docente y PAS`
              : `${stats.docentePct}% docentes · ${stats.pasPct}% PAS`}
          </span>
          <ChevronRight className="w-3.5 h-3.5 text-neutral-400 group-hover:text-violet-600 group-hover:translate-x-0.5 transition-all shrink-0" />
        </div>
      </button>

      {/* 4. Centro y etapa más solicitados */}
      <button
        type="button"
        onClick={onOpenReports}
        className="text-left bg-amber-50/65 hover:bg-amber-50 rounded-2xl p-5 border border-amber-200/85 hover:border-amber-300 transition-colors flex flex-col justify-between cursor-pointer group"
      >
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-neutral-500">
              Mayor demanda por centro
            </span>
            <Building2 className="w-4 h-4 text-amber-600 shrink-0" />
          </div>

          {stats.topSchool ? (
            <div className="mt-2.5">
              <div className="text-sm sm:text-base font-bold text-neutral-950 truncate" title={stats.topSchool.name}>
                {stats.topSchool.name}
              </div>
              <div className="text-xs text-amber-700 font-semibold mt-0.5 tabular-nums">
                {stats.topSchool.count} candidaturas interesadas
              </div>
            </div>
          ) : candidates.length > 0 && Object.keys(candidateDetailedMap).length === 0 ? (
            <div className="mt-2.5">
              <div className="text-lg font-bold text-neutral-900">
                Demanda bajo demanda
              </div>
              <div className="text-xs text-neutral-500 mt-0.5">
                Pulsa para analizar {candidates.length.toLocaleString('es-ES')} fichas en Listados
              </div>
            </div>
          ) : (
            <div className="mt-2.5">
              <div className="text-lg font-bold text-neutral-900">
                Sin centros asignados
              </div>
              <div className="text-xs text-neutral-500 mt-0.5">
                Pendiente de solicitudes
              </div>
            </div>
          )}
        </div>

        <div className="mt-4 pt-3 border-t border-neutral-100 flex items-center justify-between gap-2 text-xs text-neutral-600 tabular-nums">
          <span className="truncate">
            {stats.topEtapa
              ? `Top etapa: ${stats.topEtapa.label} (${stats.topEtapa.count})`
              : `${stats.schoolsCoveredCount} centros con interés`}
          </span>
          <ChevronRight className="w-3.5 h-3.5 text-neutral-400 group-hover:text-amber-600 group-hover:translate-x-0.5 transition-all shrink-0" />
        </div>
      </button>
    </section>
  );
};
