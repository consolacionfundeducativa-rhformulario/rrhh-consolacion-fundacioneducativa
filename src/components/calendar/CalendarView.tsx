import React, { useState } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Plus,
  RefreshCw,
  CheckCircle,
  Video,
  Paperclip,
  Clock,
  MapPin,
  Building,
  Users,
  Bell,
  AlertTriangle,
  Flame,
  Filter,
  Check,
  Eye,
  CheckSquare,
  Square,
  Sparkles,
  ExternalLink,
  ChevronDown,
  CalendarCheck,
  CalendarDays,
  ListOrdered
} from 'lucide-react';
import { CalendarEvent, CalendarEventType, CalendarAlert, ThemeConfig, Candidate, VacancyItem } from '../../types';
import {
  CALENDAR_CATEGORIES,
  INITIAL_ALERTS
} from '../../data/calendarMock';
import { SchoolRecord } from '../../data/settingsMock';
import { getSchoolsSettings, resolveSchoolRecord } from '../../utils/fundacionStorage';
import { EventDetailModal } from './EventDetailModal';
import { deleteEvent as deleteCalendarEvent } from '../../services/supabaseData';

interface CalendarViewProps {
  theme: ThemeConfig;
  events?: CalendarEvent[];
  candidates: Candidate[];
  vacancies: VacancyItem[];
  onSaveEvent: (event: CalendarEvent) => Promise<void>;
  onBackToPanel?: () => void;
  onOpenCandidateProfile?: (candidateId: string) => void;
}

type CalendarViewMode = 'mes' | 'semana' | 'dia' | 'agenda';

export const CalendarView: React.FC<CalendarViewProps> = ({
  theme,
  events: remoteEvents = [],
  candidates,
  vacancies,
  onSaveEvent,
  onBackToPanel,
  onOpenCandidateProfile,
}) => {
  // Navigation & View Mode
  const [viewMode, setViewMode] = useState<CalendarViewMode>('mes');
  const [currentYear, setCurrentYear] = useState<number>(2026);
  const [currentMonth, setCurrentMonth] = useState<number>(10); // 0-indexed: 10 = Noviembre
  const [selectedDay, setSelectedDay] = useState<number>(5); // 5 de Noviembre (Today)
  const [selectedSchool, setSelectedSchool] = useState<string>('ALL');
  const [schools, setSchools] = useState<SchoolRecord[]>(() =>
    [...getSchoolsSettings()].sort((a, b) => (a.codigo || '').localeCompare(b.codigo || '', undefined, { numeric: true }))
  );

  React.useEffect(() => {
    const syncSchools = () => {
      setSchools(
        [...getSchoolsSettings()].sort((a, b) =>
          (a.codigo || '').localeCompare(b.codigo || '', undefined, { numeric: true })
        )
      );
    };
    window.addEventListener('schools_settings_changed', syncSchools);
    return () => window.removeEventListener('schools_settings_changed', syncSchools);
  }, []);

  // Categories Filter (all active by default)
  const [activeCategories, setActiveCategories] = useState<Set<CalendarEventType>>(
    new Set<CalendarEventType>(['entrevistas', 'contratos', 'prueba', 'vacantes', 'onboarding', 'ausencias'])
  );

  // Events & Alerts Store State
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [alerts, setAlerts] = useState<CalendarAlert[]>(INITIAL_ALERTS);

  // Modals & Interactivity
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [newEventDefaultDate, setNewEventDefaultDate] = useState<string>('2026-10-01');
  const [syncing, setSyncing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState('Hace 3 min');
  const [activeAlertTab, setActiveAlertTab] = useState<'hoy' | 'esta_semana' | 'proximos_15_dias'>('hoy');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  React.useEffect(() => setEvents(remoteEvents), [remoteEvents]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleSyncNow = () => {
    setSyncing(true);
    setTimeout(() => {
      setSyncing(false);
      setLastSyncTime('Justo ahora');
      showToast('Sincronización bidireccional completada con Google Calendar y Outlook.');
    }, 900);
  };

  const toggleCategory = (catId: CalendarEventType) => {
    const next = new Set(activeCategories);
    if (next.has(catId)) {
      if (next.size > 1) {
        next.delete(catId);
      } else {
        showToast('Debe haber al menos una categoría activa.');
      }
    } else {
      next.add(catId);
    }
    setActiveCategories(next);
  };

  const handleSelectAllCategories = () => {
    setActiveCategories(new Set(['entrevistas', 'contratos', 'prueba', 'vacantes', 'onboarding', 'ausencias']));
  };

  const handleDeselectAllCategories = () => {
    // Keep at least one
    setActiveCategories(new Set(['entrevistas']));
  };

  const handleOpenCreateModal = (dateStr?: string) => {
    setEditingEvent(null);
    setNewEventDefaultDate(dateStr || `2026-10-${selectedDay.toString().padStart(2, '0')}`);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (event: CalendarEvent) => {
    setEditingEvent(event);
    setIsModalOpen(true);
  };

  const handleSaveEvent = async (savedEvent: CalendarEvent) => {
    try {
      await onSaveEvent(savedEvent);
    } catch (error) {
      console.error('[Supabase] Error guardando evento:', error);
      showToast('No se pudo guardar el evento en Supabase.');
      return;
    }
    const exists = events.some((e) => e.id === savedEvent.id);
    if (exists) {
      setEvents(events.map((e) => (e.id === savedEvent.id ? savedEvent : e)));
      showToast(`Evento "${savedEvent.title}" actualizado con éxito.`);
    } else {
      setEvents([savedEvent, ...events]);
      showToast(`Nuevo evento programado en el calendario.`);
    }
  };

  const handleDeleteEvent = async (id: string) => {
    try {
      const event = events.find((item) => item.id === id);
      if (event) await deleteCalendarEvent(id);
    } catch (error) {
      console.error('[Supabase] Error eliminando evento:', error);
      showToast('No se pudo eliminar el evento de Supabase.');
      return;
    }
    setEvents(events.filter((e) => e.id !== id));
    showToast(`Evento eliminado correctamente.`);
  };

  const handleResolveAlert = (alertId: string) => {
    setAlerts(alerts.filter((a) => a.id !== alertId));
    showToast('Alerta marcada como atendida.');
  };

  // Month navigation
  const monthNames = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
  ];

  const handlePrevPeriod = () => {
    if (viewMode === 'mes') {
      if (currentMonth === 0) {
        setCurrentMonth(11);
        setCurrentYear(currentYear - 1);
      } else {
        setCurrentMonth(currentMonth - 1);
      }
    } else if (viewMode === 'dia') {
      setSelectedDay(Math.max(1, selectedDay - 1));
    } else if (viewMode === 'semana') {
      setSelectedDay(Math.max(1, selectedDay - 7));
    }
  };

  const handleNextPeriod = () => {
    if (viewMode === 'mes') {
      if (currentMonth === 11) {
        setCurrentMonth(0);
        setCurrentYear(currentYear + 1);
      } else {
        setCurrentMonth(currentMonth + 1);
      }
    } else if (viewMode === 'dia') {
      setSelectedDay(Math.min(31, selectedDay + 1));
    } else if (viewMode === 'semana') {
      setSelectedDay(Math.min(31, selectedDay + 7));
    }
  };

  const handleTodayClick = () => {
    setCurrentYear(2026);
    setCurrentMonth(10); // Noviembre
    setSelectedDay(5);
    showToast('Regresando al día de hoy (5 de Noviembre de 2026).');
  };

  // Filter events based on active categories and school filter
  const filteredEvents = events.filter((evt) => {
    const matchesCategory = activeCategories.has(evt.category);
    const resolvedEvtSchool = evt.schoolCode === 'ALL' ? undefined : resolveSchoolRecord(evt.schoolCode, evt.schoolName, schools);
    const effectiveEvtCode = resolvedEvtSchool?.codigo || evt.schoolCode;
    const matchesSchool = selectedSchool === 'ALL' || effectiveEvtCode === selectedSchool || evt.schoolCode === 'ALL';
    return matchesCategory && matchesSchool;
  });

  // Events map by date: '2026-10-01' -> CalendarEvent[]
  const eventsByDate = filteredEvents.reduce<Record<string, CalendarEvent[]>>((acc, evt) => {
    if (!acc[evt.date]) acc[evt.date] = [];
    acc[evt.date].push(evt);
    return acc;
  }, {});

  // Days of November 2026 (starts on Sunday Nov 1, 2026)
  // Calendar grid: Sun Nov 1 ... Mon Nov 30
  const daysInGrid: { dayNumber: number; isCurrentMonth: boolean; dateStr: string; isToday: boolean }[] = [];

  // Nov 1 is Sunday. To show Monday as start of week: Oct 26 (Mon) ... Oct 31 (Sat)
  for (let d = 26; d <= 31; d++) {
    daysInGrid.push({ dayNumber: d, isCurrentMonth: false, dateStr: `2026-10-${d}`, isToday: false });
  }

  // 30 days of November
  for (let d = 1; d <= 30; d++) {
    const dStr = `2026-11-${d.toString().padStart(2, '0')}`;
    daysInGrid.push({
      dayNumber: d,
      isCurrentMonth: true,
      dateStr: dStr,
      isToday: d === 5 && currentMonth === 10 && currentYear === 2026
    });
  }

  // Filtered alerts by urgency tab
  const filteredAlerts = alerts.filter((a) => a.urgency === activeAlertTab);

  return (
    <div className="space-y-6">
      {/* 1. BARRA SUPERIOR DE CONTROL Y NAVEGACIÓN DEL CALENDARIO */}
      <div className="bg-white p-5 sm:p-7 rounded-3xl border-2 border-neutral-200/90 shadow-sm flex flex-col xl:flex-row xl:items-center justify-between gap-5">
        {/* Left: View selector & Date Navigation */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 flex-wrap">
          {/* View Mode Toggle: [Mes] | [Semana] | [Día] | [Lista / Agenda] */}
          <div className="flex items-center bg-neutral-100 p-1.5 rounded-2xl border border-neutral-200 shadow-2xs">
            {(
              [
                { id: 'mes', label: 'Mes' },
                { id: 'semana', label: 'Semana' },
                { id: 'dia', label: 'Día' },
                { id: 'agenda', label: 'Lista / Agenda' }
              ] as const
            ).map((vm) => (
              <button
                key={vm.id}
                onClick={() => setViewMode(vm.id)}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-black transition-all cursor-pointer ${
                  viewMode === vm.id
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-neutral-700 hover:text-neutral-950 hover:bg-neutral-200/70'
                }`}
              >
                {vm.label}
              </button>
            ))}
          </div>

          {/* Date Controls: <, Hoy, > and Period Label */}
          <div className="flex items-center gap-2">
            <div className="flex items-center bg-white border-2 border-neutral-200 rounded-2xl p-1 shadow-2xs">
              <button
                onClick={handlePrevPeriod}
                className="p-2 hover:bg-neutral-100 rounded-xl text-neutral-700 hover:text-neutral-950 transition-colors cursor-pointer"
                title="Período anterior"
              >
                <ChevronLeft className="w-5 h-5 stroke-[2.5]" />
              </button>
              <button
                onClick={handleTodayClick}
                className="px-3.5 py-1.5 text-xs font-black text-blue-700 hover:bg-blue-50 rounded-xl transition-colors cursor-pointer"
              >
                Hoy
              </button>
              <button
                onClick={handleNextPeriod}
                className="p-2 hover:bg-neutral-100 rounded-xl text-neutral-700 hover:text-neutral-950 transition-colors cursor-pointer"
                title="Período siguiente"
              >
                <ChevronRight className="w-5 h-5 stroke-[2.5]" />
              </button>
            </div>

            {/* Central Period Label */}
            <div className="px-3 py-1.5">
              <h2 className="text-xl sm:text-2xl font-black text-neutral-950 tracking-tight flex items-center gap-2">
                <span>{monthNames[currentMonth]} {currentYear}</span>
                {viewMode === 'dia' && (
                  <span className="text-sm font-bold text-neutral-500 font-mono">
                    · Día {selectedDay}
                  </span>
                )}
                {viewMode === 'semana' && (
                  <span className="text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-lg border border-blue-200">
                    Semana 40
                  </span>
                )}
              </h2>
            </div>
          </div>
        </div>

        {/* Right: School Filter, Sync Status & Action Button */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Quick Filter por Centro / Colegio */}
          <div className="flex items-center bg-white border-2 border-neutral-200 rounded-2xl px-3 py-2 shadow-2xs">
            <Building className="w-4 h-4 text-blue-600 mr-2 shrink-0" />
            <select
              value={selectedSchool}
              onChange={(e) => setSelectedSchool(e.target.value)}
              className="bg-transparent text-xs sm:text-sm font-bold text-neutral-900 focus:outline-none cursor-pointer pr-1"
            >
              <option value="ALL">Todos los Centros Consolación</option>
              {schools.map((col) => (
                <option key={col.id || col.codigo} value={col.codigo}>
                  {col.codigo} · {col.nombre}
                </option>
              ))}
            </select>
          </div>

          {/* External Sync Status Badge */}
          <div
            onClick={handleSyncNow}
            className="flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-emerald-50 border-2 border-emerald-200 text-emerald-900 text-xs font-bold cursor-pointer hover:bg-emerald-100 transition-colors shadow-2xs"
            title="Hacer clic para forzar sincronización con Google Calendar y Outlook"
          >
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <span className="hidden md:inline font-black">Google Calendar / Outlook</span>
            <span className="text-emerald-700 font-medium">({syncing ? 'Sincronizando...' : lastSyncTime})</span>
            <RefreshCw className={`w-3.5 h-3.5 text-emerald-700 ${syncing ? 'animate-spin' : ''}`} />
          </div>

          {/* Primary Action Button: "+ Nuevo Evento / Recordatorio" */}
          <button
            onClick={() => handleOpenCreateModal()}
            className="flex items-center gap-2.5 px-6 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-sm sm:text-base font-black transition-all shadow-md shadow-blue-600/30 active:scale-98 cursor-pointer shrink-0"
          >
            <Plus className="w-5 h-5 stroke-[3]" />
            <span>+ Nuevo Evento</span>
          </button>
        </div>
      </div>

      {/* =========================================================================
          1. ÁREA PRINCIPAL DEL CALENDARIO (A TODO LO ANCHO - COMPLETO Y ESPACIOSO)
         ========================================================================= */}
      <div className="w-full space-y-4">
          {/* Subheader info & Filter indicator */}
          <div className="flex items-center justify-between text-xs text-neutral-500 px-2">
            <span>
              Mostrando <strong className="text-neutral-900 font-bold">{filteredEvents.length}</strong> eventos activos con los filtros aplicados
            </span>
            <span className="font-semibold">
              Semana laboral española (Lunes a Domingo)
            </span>
          </div>

          {/* VISTA MES (Default) */}
          {viewMode === 'mes' && (
            <div className="bg-white rounded-3xl border-2 border-neutral-200/90 shadow-sm overflow-hidden">
              {/* Day Headers (LUN to DOM) */}
              <div className="grid grid-cols-7 text-center py-3 bg-neutral-100/90 border-b-2 border-neutral-200 text-xs font-black text-neutral-700 tracking-wider">
                <span>LUN</span>
                <span>MAR</span>
                <span>MIÉ</span>
                <span>JUE</span>
                <span>VIE</span>
                <span className="text-blue-700">SÁB</span>
                <span className="text-blue-700">DOM</span>
              </div>

              {/* Calendar Days Grid */}
              <div className="grid grid-cols-7 divide-x divide-y divide-neutral-200/70 border-b border-neutral-200/70">
                {daysInGrid.map((dayItem, idx) => {
                  const dayEvents = eventsByDate[dayItem.dateStr] || [];
                  const isDaySelected = selectedDay === dayItem.dayNumber && dayItem.isCurrentMonth;

                  return (
                    <div
                      key={idx}
                      onClick={() => {
                        if (dayItem.isCurrentMonth) setSelectedDay(dayItem.dayNumber);
                      }}
                      className={`min-h-[110px] p-2 flex flex-col justify-between transition-colors relative group ${
                        !dayItem.isCurrentMonth
                          ? 'bg-neutral-50/50 text-neutral-300'
                          : dayItem.isToday
                          ? 'bg-blue-50/40 text-neutral-950 font-bold'
                          : 'bg-white hover:bg-neutral-50/80 text-neutral-900'
                      }`}
                    >
                      {/* Top Day row */}
                      <div className="flex items-center justify-between mb-1.5">
                        <span
                          className={`text-xs font-mono font-black w-6 h-6 rounded-full flex items-center justify-center ${
                            dayItem.isToday
                              ? 'bg-blue-600 text-white shadow-xs'
                              : isDaySelected
                              ? 'bg-neutral-900 text-white'
                              : dayItem.isCurrentMonth
                              ? 'text-neutral-800'
                              : 'text-neutral-400'
                          }`}
                        >
                          {dayItem.dayNumber}
                        </span>

                        {dayItem.isToday && (
                          <span className="text-[10px] font-black uppercase text-blue-700 bg-blue-100 px-1.5 py-0.2 rounded-md border border-blue-200">
                            Hoy
                          </span>
                        )}

                        {dayItem.isCurrentMonth && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenCreateModal(dayItem.dateStr);
                            }}
                            className="opacity-0 group-hover:opacity-100 p-1 hover:bg-neutral-200 text-neutral-500 rounded-lg transition-all cursor-pointer"
                            title="Añadir evento en este día"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {/* Day Events Badges */}
                      <div className="space-y-1.5 flex-1 overflow-hidden">
                        {dayEvents.slice(0, 3).map((evt) => {
                          const catConfig = CALENDAR_CATEGORIES.find((c) => c.id === evt.category) || CALENDAR_CATEGORIES[0];

                          return (
                            <div
                              key={evt.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenEditModal(evt);
                              }}
                              className={`px-2 py-1 rounded-xl text-[11px] font-black transition-all cursor-pointer truncate shadow-2xs flex items-center justify-between gap-1 ${catConfig.calendarBarColor}`}
                              title={`${evt.startTime ? evt.startTime + ' - ' : ''}${evt.title}`}
                            >
                              <div className="flex items-center gap-1 min-w-0">
                                {evt.startTime && (
                                  <span className="font-mono text-[10px] opacity-90 shrink-0">
                                    {evt.startTime}
                                  </span>
                                )}
                                <span className="truncate">{evt.title}</span>
                              </div>

                              <div className="flex items-center gap-1 shrink-0 opacity-80">
                                {evt.locationType === 'videollamada' && (
                                  <Video className="w-2.5 h-2.5" />
                                )}
                                {evt.hasAttachments && (
                                  <Paperclip className="w-2.5 h-2.5" />
                                )}
                              </div>
                            </div>
                          );
                        })}

                        {dayEvents.length > 3 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedDay(dayItem.dayNumber);
                              setViewMode('dia');
                            }}
                            className="text-[10px] font-black text-blue-700 hover:underline block text-center w-full"
                          >
                            +{dayEvents.length - 3} más...
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* VISTA SEMANA */}
          {viewMode === 'semana' && (
            <div className="bg-white rounded-3xl border-2 border-neutral-200/90 shadow-sm p-5 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-neutral-200">
                <span className="text-xs font-black uppercase text-neutral-500">
                  Semana del 28 de Septiembre al 4 de Octubre de 2026
                </span>
                <span className="text-xs font-bold text-blue-600">
                  7 Días Laborables y Lectivos
                </span>
              </div>

              <div className="space-y-3">
                {daysInGrid.slice(0, 7).map((d) => {
                  const dayEvents = eventsByDate[d.dateStr] || [];
                  return (
                    <div
                      key={d.dateStr}
                      className={`p-4 rounded-2xl border-2 transition-all ${
                        d.isToday ? 'bg-blue-50/50 border-blue-300' : 'bg-neutral-50/50 border-neutral-200'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-black text-sm px-2.5 py-0.5 rounded-lg bg-white border border-neutral-300 text-neutral-900">
                            {d.dayNumber} {monthNames[9]}
                          </span>
                          {d.isToday && (
                            <span className="text-xs font-black uppercase text-blue-700 bg-blue-100 px-2 py-0.5 rounded-md border border-blue-200">
                              Hoy
                            </span>
                          )}
                        </div>

                        <button
                          onClick={() => handleOpenCreateModal(d.dateStr)}
                          className="text-xs font-bold text-blue-600 hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Añadir</span>
                        </button>
                      </div>

                      {dayEvents.length === 0 ? (
                        <p className="text-xs text-neutral-400 italic">No hay eventos ni citas agendadas.</p>
                      ) : (
                        <div className="space-y-2">
                          {dayEvents.map((evt) => {
                            const cat = CALENDAR_CATEGORIES.find((c) => c.id === evt.category) || CALENDAR_CATEGORIES[0];
                            return (
                              <div
                                key={evt.id}
                                onClick={() => handleOpenEditModal(evt)}
                                className={`p-3 rounded-xl border flex items-center justify-between gap-3 cursor-pointer hover:shadow-xs transition-all ${cat.bgBadge} ${cat.borderBadge}`}
                              >
                                <div className="flex items-center gap-2.5">
                                  <span className={`w-3 h-3 rounded-full shrink-0 ${cat.dotColor}`} />
                                  <div>
                                    <span className="text-xs font-mono font-bold text-neutral-600 mr-2">
                                      {evt.allDay ? 'Todo el día' : `${evt.startTime} - ${evt.endTime}`}
                                    </span>
                                    <span className="text-xs sm:text-sm font-black text-neutral-950">
                                      {evt.title}
                                    </span>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 shrink-0 text-xs">
                                  {evt.locationType === 'videollamada' && (
                                    <span className="flex items-center gap-1 font-bold text-blue-700">
                                      <Video className="w-3.5 h-3.5" />
                                      <span>Meet</span>
                                    </span>
                                  )}
                                  {evt.hasAttachments && (
                                    <Paperclip className="w-3.5 h-3.5 text-neutral-500" />
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* VISTA DÍA */}
          {viewMode === 'dia' && (
            <div className="bg-white rounded-3xl border-2 border-neutral-200/90 shadow-sm p-6 space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-neutral-200">
                <div>
                  <span className="text-xs font-black uppercase text-blue-700 tracking-wider">
                    Vista Diaria Detallada
                  </span>
                  <h3 className="text-xl font-black text-neutral-950">
                    {selectedDay === 1 ? 'Jueves, 1 de Octubre de 2026 (Hoy)' : `Día ${selectedDay} de Octubre de 2026`}
                  </h3>
                </div>

                <button
                  onClick={() => handleOpenCreateModal(`2026-10-${selectedDay.toString().padStart(2, '0')}`)}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Añadir Evento</span>
                </button>
              </div>

              {/* Day Events Cards */}
              <div className="space-y-3.5">
                {(eventsByDate[`2026-10-${selectedDay.toString().padStart(2, '0')}`] || []).length === 0 ? (
                  <div className="py-12 text-center text-neutral-500">
                    <CalendarIcon className="w-10 h-10 text-neutral-300 mx-auto mb-2" />
                    <p className="font-bold text-base text-neutral-800">No hay citas en este día</p>
                    <p className="text-xs">Usa el botón superior para programar una reunión o entrevista.</p>
                  </div>
                ) : (
                  (eventsByDate[`2026-10-${selectedDay.toString().padStart(2, '0')}`] || []).map((evt) => {
                    const cat = CALENDAR_CATEGORIES.find((c) => c.id === evt.category) || CALENDAR_CATEGORIES[0];
                    return (
                      <div
                        key={evt.id}
                        onClick={() => handleOpenEditModal(evt)}
                        className={`p-5 rounded-2xl border-2 transition-all cursor-pointer hover:shadow-md ${cat.bgBadge} ${cat.borderBadge}`}
                      >
                        <div className="flex items-start justify-between gap-3 mb-2">
                          <div className="flex items-center gap-2">
                            <span className={`w-3 h-3 rounded-full ${cat.dotColor}`} />
                            <span className={`text-xs font-black uppercase tracking-wider ${cat.textBadge}`}>
                              {cat.label}
                            </span>
                          </div>
                          <span className="font-mono font-bold text-xs bg-white px-2.5 py-1 rounded-lg border border-neutral-300">
                            {evt.allDay ? 'Todo el día' : `${evt.startTime} - ${evt.endTime}`}
                          </span>
                        </div>

                        <h4 className="text-base font-black text-neutral-950 mb-2">
                          {evt.title}
                        </h4>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-neutral-700 pt-2 border-t border-black/5">
                          <div className="flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-blue-600" />
                            <span>{evt.locationDetails} ({evt.schoolName.split('(')[0]})</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Users className="w-3.5 h-3.5 text-purple-600" />
                            <span>Convocados: {evt.interviewers.join(', ')}</span>
                          </div>
                        </div>

                        {evt.notes && (
                          <p className="text-xs text-neutral-600 mt-2.5 bg-white/70 p-2.5 rounded-xl border border-neutral-200">
                            {evt.notes}
                          </p>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* VISTA AGENDA / LISTA */}
          {viewMode === 'agenda' && (
            <div className="bg-white rounded-3xl border-2 border-neutral-200/90 shadow-sm p-6 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-neutral-200">
                <span className="text-xs font-black uppercase text-neutral-500">
                  Agenda Cronológica de Hitos y Entrevistas (Octubre 2026)
                </span>
                <span className="text-xs font-bold text-neutral-700">
                  {filteredEvents.length} Citas Registradas
                </span>
              </div>

              <div className="space-y-3">
                {filteredEvents
                  .sort((a, b) => a.date.localeCompare(b.date))
                  .map((evt) => {
                    const cat = CALENDAR_CATEGORIES.find((c) => c.id === evt.category) || CALENDAR_CATEGORIES[0];
                    return (
                      <div
                        key={evt.id}
                        onClick={() => handleOpenEditModal(evt)}
                        className={`p-4 rounded-2xl border-2 transition-all cursor-pointer hover:shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${cat.bgBadge} ${cat.borderBadge}`}
                      >
                        <div className="flex items-center gap-3.5">
                          <div className="w-12 h-12 rounded-xl bg-white border border-neutral-200 flex flex-col items-center justify-center shrink-0">
                            <span className="text-[10px] font-bold text-neutral-500 uppercase">
                              {monthNames[parseInt(evt.date.split('-')[1], 10) - 1]?.slice(0, 3)}
                            </span>
                            <span className="text-base font-black text-neutral-900 leading-none">
                              {parseInt(evt.date.split('-')[2], 10)}
                            </span>
                          </div>

                          <div>
                            <div className="flex items-center gap-2">
                              <span className={`w-2 h-2 rounded-full ${cat.dotColor}`} />
                              <span className={`text-[10px] font-black uppercase ${cat.textBadge}`}>
                                {cat.label}
                              </span>
                              <span className="text-xs font-mono font-bold text-neutral-600">
                                · {evt.allDay ? 'Todo el día' : `${evt.startTime} - ${evt.endTime}`}
                              </span>
                            </div>
                            <h4 className="font-black text-sm sm:text-base text-neutral-950 mt-0.5">
                              {evt.title}
                            </h4>
                            <p className="text-xs text-neutral-600 mt-0.5">
                              {evt.locationDetails} · {evt.schoolName}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 text-xs">
                          {evt.locationType === 'videollamada' && (
                            <span className="px-2.5 py-1 rounded-lg bg-blue-600 text-white font-bold flex items-center gap-1">
                              <Video className="w-3.5 h-3.5" />
                              <span>Meet</span>
                            </span>
                          )}
                          {evt.hasAttachments && (
                            <span className="p-1.5 rounded-lg bg-white border border-neutral-200 text-neutral-600">
                              <Paperclip className="w-3.5 h-3.5" />
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}
        </div>

      {/* =========================================================================
          2. SECCIÓN INFERIOR: CATEGORÍAS, EVENTOS DEL DÍA / MÉTRICAS Y NOTIFICACIONES
         ========================================================================= */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 items-start pt-2">
        {/* =========================================================================
            A. FILTROS POR CATEGORÍA DE EVENTO (Con código de colores)
           ========================================================================= */}
        <div className="space-y-5">
          <div className="bg-white p-5 sm:p-6 rounded-3xl border-2 border-neutral-200/90 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
              <div className="flex items-center gap-2">
                <Filter className="w-4 h-4 text-blue-600" />
                <h3 className="font-black text-sm uppercase tracking-wider text-neutral-900">
                  Categorías de Eventos
                </h3>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] font-bold">
                <button
                  onClick={handleSelectAllCategories}
                  className="text-blue-600 hover:underline cursor-pointer"
                >
                  Todas
                </button>
                <span>·</span>
                <button
                  onClick={handleDeselectAllCategories}
                  className="text-neutral-500 hover:underline cursor-pointer"
                >
                  Limpiar
                </button>
              </div>
            </div>

            <p className="text-xs text-neutral-500 font-medium">
              Activa o desactiva casillas para filtrar los hitos y eventos en el calendario:
            </p>

            {/* Categories List with Colored Checkboxes & Event Counts */}
            <div className="space-y-2.5">
              {CALENDAR_CATEGORIES.map((cat) => {
                const isChecked = activeCategories.has(cat.id);
                const count = events.filter((e) => e.category === cat.id).length;

                return (
                  <div
                    key={cat.id}
                    onClick={() => toggleCategory(cat.id)}
                    className={`p-3 rounded-2xl border-2 transition-all cursor-pointer flex items-center justify-between gap-3 ${
                      isChecked
                        ? `${cat.bgBadge} ${cat.borderBadge} shadow-2xs`
                        : 'border-neutral-200/80 bg-neutral-50/60 opacity-60 hover:opacity-100'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="shrink-0 text-neutral-700">
                        {isChecked ? (
                          <CheckSquare className="w-4 h-4 text-blue-700 stroke-[2.5]" />
                        ) : (
                          <Square className="w-4 h-4 text-neutral-400" />
                        )}
                      </div>
                      <span className={`w-3 h-3 rounded-full shrink-0 ${cat.dotColor}`} />
                      <div className="min-w-0">
                        <span className={`text-xs font-black block truncate ${isChecked ? cat.textBadge : 'text-neutral-800'}`}>
                          {cat.label}
                        </span>
                        <span className="text-[10px] text-neutral-500 font-medium block truncate">
                          {cat.colorName}
                        </span>
                      </div>
                    </div>

                    <span className="text-xs font-mono font-black px-2 py-0.5 rounded-lg bg-white/80 border border-neutral-200 text-neutral-700 shrink-0">
                      {count}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Quick Helper Tip */}
            <div className="p-3.5 rounded-2xl bg-blue-50/60 border border-blue-200 text-blue-950 text-xs font-medium flex items-start gap-2.5">
              <Sparkles className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              <span>
                Haz clic en cualquier celda del calendario para ver o añadir eventos para esa fecha.
              </span>
            </div>
          </div>
        </div>

        {/* =========================================================================
            B. EVENTOS DEL DÍA SELECCIONADO Y MÉTRICAS DEL MES
           ========================================================================= */}
        <div className="space-y-5">
          {/* Tarjeta de Eventos del Día Seleccionado */}
          <div className="bg-white p-5 sm:p-6 rounded-3xl border-2 border-neutral-200/90 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
              <div className="flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-blue-600" />
                <h3 className="font-black text-sm uppercase tracking-wider text-neutral-900">
                  Eventos del Día {selectedDay} de {monthNames[currentMonth]}
                </h3>
              </div>
              <button
                onClick={() => handleOpenCreateModal(`2026-10-${selectedDay.toString().padStart(2, '0')}`)}
                className="text-xs font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ Añadir</span>
              </button>
            </div>

            {/* List of events on selectedDay */}
            {(() => {
              const dayStr = `2026-10-${selectedDay.toString().padStart(2, '0')}`;
              const dayEvts = eventsByDate[dayStr] || [];

              if (dayEvts.length === 0) {
                return (
                  <div className="py-6 text-center text-neutral-500 bg-neutral-50/60 rounded-2xl border border-neutral-200/70 p-4">
                    <CalendarCheck className="w-8 h-8 text-neutral-300 mx-auto mb-1.5" />
                    <p className="font-bold text-xs text-neutral-800">Sin eventos para el día {selectedDay}</p>
                    <p className="text-[11px] text-neutral-500 mt-0.5">Haz clic en el botón superior para crear una cita o entrevista.</p>
                  </div>
                );
              }

              return (
                <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1">
                  {dayEvts.map((evt) => {
                    const cat = CALENDAR_CATEGORIES.find((c) => c.id === evt.category) || CALENDAR_CATEGORIES[0];
                    return (
                      <div
                        key={evt.id}
                        onClick={() => handleOpenEditModal(evt)}
                        className={`p-3 rounded-2xl border transition-all cursor-pointer hover:shadow-xs ${cat.bgBadge} ${cat.borderBadge}`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className={`text-[10px] font-black uppercase ${cat.textBadge}`}>
                            {cat.label}
                          </span>
                          <span className="font-mono text-[10px] font-bold text-neutral-600 bg-white/80 px-2 py-0.5 rounded-md border border-neutral-200">
                            {evt.allDay ? 'Todo el día' : `${evt.startTime} - ${evt.endTime}`}
                          </span>
                        </div>
                        <h4 className="font-black text-xs sm:text-sm text-neutral-950 truncate">
                          {evt.title}
                        </h4>
                        <div className="flex items-center gap-1 text-[11px] text-neutral-600 mt-1 truncate">
                          <MapPin className="w-3 h-3 text-neutral-400 shrink-0" />
                          <span className="truncate">{evt.schoolName.split('(')[0]}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>

          {/* Tarjeta de Métricas del Mes */}
          <div className="bg-white p-5 sm:p-6 rounded-3xl border-2 border-neutral-200/90 shadow-sm space-y-3">
            <h4 className="font-black text-xs uppercase tracking-wider text-neutral-500">
              Métricas del Mes ({monthNames[currentMonth]} {currentYear})
            </h4>
            <div className="grid grid-cols-2 gap-3 text-center">
              <div className="p-3 rounded-2xl bg-blue-50 border border-blue-200">
                <span className="text-2xl font-black text-blue-900 block font-sans">
                  {events.filter((e) => e.category === 'entrevistas').length}
                </span>
                <span className="text-[11px] font-bold text-blue-800">Entrevistas</span>
              </div>
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200">
                <span className="text-2xl font-black text-rose-900 block font-sans">
                  {events.filter((e) => e.category === 'contratos').length}
                </span>
                <span className="text-[11px] font-bold text-rose-800">Vencimientos</span>
              </div>
              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
                <span className="text-2xl font-black text-emerald-900 block font-sans">
                  {events.filter((e) => e.category === 'vacantes').length}
                </span>
                <span className="text-[11px] font-bold text-emerald-800">Hitos Vacantes</span>
              </div>
              <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200">
                <span className="text-2xl font-black text-amber-900 block font-sans">
                  {events.filter((e) => e.category === 'prueba').length}
                </span>
                <span className="text-[11px] font-bold text-amber-800">Per. Prueba</span>
              </div>
            </div>
          </div>
        </div>

        {/* =========================================================================
            C. NOTIFICACIONES Y ALERTAS
           ========================================================================= */}
        <div className="space-y-4">
          <div className="bg-white p-5 sm:p-6 rounded-3xl border-2 border-neutral-200/90 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-rose-600" />
                <h3 className="font-black text-sm uppercase tracking-wider text-neutral-900">
                  Notificaciones y Alertas
                </h3>
              </div>
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping" />
            </div>

            {/* Urgency Tabs: "Hoy" | "Esta Semana" | "Próximos 15 días" */}
            <div className="grid grid-cols-3 gap-1 bg-neutral-100 p-1 rounded-2xl border border-neutral-200">
              {(
                [
                  { id: 'hoy', label: 'Hoy' },
                  { id: 'esta_semana', label: 'Semana' },
                  { id: 'proximos_15_dias', label: '15 días' }
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveAlertTab(tab.id)}
                  className={`py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                    activeAlertTab === tab.id
                      ? 'bg-white text-neutral-950 shadow-xs'
                      : 'text-neutral-500 hover:text-neutral-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* List of active urgency alerts */}
            <div className="space-y-3">
              {filteredAlerts.length === 0 ? (
                <div className="py-8 text-center text-neutral-400">
                  <CheckCircle className="w-8 h-8 mx-auto text-emerald-400 mb-1" />
                  <p className="text-xs font-bold text-neutral-700">Sin alertas pendientes</p>
                  <p className="text-[11px]">Todos los hitos para este lapso están al día.</p>
                </div>
              ) : (
                filteredAlerts.map((alt) => {
                  const cat = CALENDAR_CATEGORIES.find((c) => c.id === alt.category) || CALENDAR_CATEGORIES[0];
                  return (
                    <div
                      key={alt.id}
                      className="p-3.5 rounded-2xl border-2 border-neutral-200/90 bg-neutral-50/60 hover:bg-white hover:border-blue-400 transition-all shadow-2xs space-y-2 group"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className={`w-2.5 h-2.5 rounded-full ${cat.dotColor}`} />
                          <span className="text-[10px] font-black uppercase text-neutral-500">
                            {cat.label}
                          </span>
                        </div>
                        <span className="text-[10px] font-mono font-bold text-neutral-400">
                          {alt.date}
                        </span>
                      </div>

                      <h4 className="text-xs sm:text-sm font-black text-neutral-950 leading-tight">
                        {alt.title}
                      </h4>

                      <p className="text-xs text-neutral-600 font-medium">
                        {alt.description}
                      </p>

                      <div className="flex items-center justify-between pt-2 border-t border-neutral-200/70 text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            if (alt.eventId) {
                              const ev = events.find((e) => e.id === alt.eventId);
                              if (ev) handleOpenEditModal(ev);
                            } else {
                              showToast(`Accediendo a: ${alt.title}`);
                            }
                          }}
                          className="font-bold text-blue-700 hover:text-blue-900 flex items-center gap-1 cursor-pointer"
                        >
                          <span>{alt.actionLabel || 'Ver detalle'}</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleResolveAlert(alt.id)}
                          className="text-[11px] font-bold text-neutral-400 hover:text-emerald-700 cursor-pointer"
                          title="Marcar como atendida"
                        >
                          Atender
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Bottom info link */}
            <div className="pt-2 border-t border-neutral-100 flex items-center justify-between text-[11px] text-neutral-500">
              <span>Sincronización periódica activa</span>
              <span className="font-bold text-emerald-700">En línea</span>
            </div>
          </div>
        </div>
      </div>

      {/* Modal de Creación / Detalle de Evento */}
      <EventDetailModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSaveEvent}
        onDelete={handleDeleteEvent}
        eventToEdit={editingEvent}
        defaultDate={newEventDefaultDate}
        theme={theme}
        candidates={candidates}
        vacancies={vacancies}
      />

      {/* Floating Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-neutral-900 text-white text-sm font-bold px-5 py-3.5 rounded-2xl shadow-2xl border border-neutral-700 animate-in fade-in slide-in-from-bottom-2 duration-200 flex items-center gap-3">
          <Sparkles className="w-5 h-5 text-amber-400" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
};
