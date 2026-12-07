import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  X,
  Calendar,
  Clock,
  MapPin,
  Video,
  Users,
  Bell,
  Trash2,
  Save,
  CheckCircle,
  ExternalLink,
  Building,
  Paperclip,
  CalendarPlus,
  Link2,
  Search,
  AlertCircle
} from 'lucide-react';
import { CalendarEvent, ThemeConfig, Candidate, VacancyItem } from '../../types';
import { CALENDAR_CATEGORIES } from '../../data/calendarMock';
import { SchoolRecord } from '../../data/settingsMock';
import {
  getConfiguredExaminadores,
  getSchoolsSettings,
  resolveSchoolRecord,
} from '../../utils/fundacionStorage';
import { sortCandidatesByRegistrationDateDesc } from '../../utils/candidateDateSort';

interface EventDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (event: CalendarEvent) => void;
  onDelete?: (eventId: string) => void;
  eventToEdit?: CalendarEvent | null;
  defaultDate?: string;
  theme: ThemeConfig;
  candidates: Candidate[];
  vacancies: VacancyItem[];
}

function getMadridTodayIso(): string {
  try {
    const parts = new Intl.DateTimeFormat('es-ES', {
      timeZone: 'Europe/Madrid',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // fallback below
  }
  const now = new Date();
  return `${now.getFullYear()}-${(now.getMonth() + 1).toString().padStart(2, '0')}-${now.getDate().toString().padStart(2, '0')}`;
}

const TIME_SLOTS_08_20: string[] = (() => {
  const slots: string[] = [];
  for (let hour = 8; hour <= 20; hour++) {
    for (let min = 0; min < 60; min += 15) {
      if (hour === 20 && min > 0) break;
      slots.push(`${hour.toString().padStart(2, '0')}:${min.toString().padStart(2, '0')}`);
    }
  }
  return slots;
})();

const START_TIME_SLOTS = TIME_SLOTS_08_20.filter((t) => t < '20:00');

function timeToMinutes(t?: string): number {
  if (!t || !/^\d{2}:\d{2}$/.test(t)) return -1;
  const [h, m] = t.split(':').map((n) => parseInt(n, 10));
  return h * 60 + m;
}

function normalizeStartEndTimes(start?: string, end?: string): { startTime: string; endTime: string } {
  const minMin = 8 * 60;
  const maxMin = 20 * 60;
  let sMin = timeToMinutes(start);
  if (sMin < minMin || sMin >= maxMin) {
    sMin = 9 * 60;
  }
  const sStr = `${Math.floor(sMin / 60).toString().padStart(2, '0')}:${(sMin % 60).toString().padStart(2, '0')}`;

  let eMin = timeToMinutes(end);
  if (eMin <= sMin || eMin > maxMin) {
    eMin = Math.min(maxMin, sMin + 60);
    if (eMin <= sMin) eMin = maxMin;
  }
  const eStr = `${Math.floor(eMin / 60).toString().padStart(2, '0')}:${(eMin % 60).toString().padStart(2, '0')}`;
  return { startTime: sStr, endTime: eStr };
}

function normalizeExternalUrl(rawUrl?: string): string | null {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(trimmed)) return `https://${trimmed}`;
  return null;
}

function buildGoogleCalendarUrl(evt: CalendarEvent): string {
  const title = encodeURIComponent(evt.title.trim() || 'Evento Colegios Consolación');
  const detailsParts: string[] = [];
  if (evt.notes?.trim()) detailsParts.push(evt.notes.trim());
  if (evt.meetUrl?.trim()) detailsParts.push(`Enlace: ${evt.meetUrl.trim()}`);
  if (evt.interviewers?.length) detailsParts.push(`Entrevistadores: ${evt.interviewers.join(', ')}`);
  const details = encodeURIComponent(detailsParts.join('\n'));
  const location = encodeURIComponent(
    [evt.schoolName, evt.locationDetails].filter(Boolean).join(' - ')
  );

  const dateCompact = (evt.date || getMadridTodayIso()).replace(/-/g, '');
  let datesParam = `${dateCompact}/${dateCompact}`;
  if (!evt.allDay && evt.startTime && evt.endTime) {
    const startCompact = `${dateCompact}T${evt.startTime.replace(':', '')}00`;
    const endCompact = `${dateCompact}T${evt.endTime.replace(':', '')}00`;
    datesParam = `${startCompact}/${endCompact}`;
  }

  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${datesParam}&details=${details}&location=${location}`;
}

export const EventDetailModal: React.FC<EventDetailModalProps> = ({
  isOpen,
  onClose,
  onSave,
  onDelete,
  eventToEdit,
  defaultDate,
  candidates,
  vacancies,
}) => {
  const resolvedDefaultDate = defaultDate || getMadridTodayIso();

  const [schools, setSchools] = useState<SchoolRecord[]>(() =>
    [...getSchoolsSettings()].sort((a, b) => (a.codigo || '').localeCompare(b.codigo || '', undefined, { numeric: true }))
  );

  const [configuredExaminers, setConfiguredExaminers] = useState<string[]>(() =>
    getConfiguredExaminadores()
  );

  const [candidateSearch, setCandidateSearch] = useState('');
  const [vacancySearch, setVacancySearch] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const candidatesRef = useRef(candidates);
  const vacanciesRef = useRef(vacancies);
  candidatesRef.current = candidates;
  vacanciesRef.current = vacancies;

  useEffect(() => {
    const syncSchools = () => {
      setSchools(
        [...getSchoolsSettings()].sort((a, b) =>
          (a.codigo || '').localeCompare(b.codigo || '', undefined, { numeric: true })
        )
      );
    };
    const syncExaminers = () => {
      setConfiguredExaminers(getConfiguredExaminadores());
    };
    syncSchools();
    syncExaminers();
    window.addEventListener('schools_settings_changed', syncSchools);
    window.addEventListener('taxonomies_settings_changed', syncExaminers);
    window.addEventListener('dropdowns_settings_changed', syncExaminers);
    return () => {
      window.removeEventListener('schools_settings_changed', syncSchools);
      window.removeEventListener('taxonomies_settings_changed', syncExaminers);
      window.removeEventListener('dropdowns_settings_changed', syncExaminers);
    };
  }, [isOpen]);

  const initialDefaultSchool = resolveSchoolRecord('09', 'Madrid', schools) || schools[0];
  const defaultInterviewers = configuredExaminers.length > 0 ? [configuredExaminers[0]] : [];

  const [formData, setFormData] = useState<CalendarEvent>({
    id: '',
    title: '',
    category: 'entrevistas',
    date: resolvedDefaultDate,
    startTime: '09:00',
    endTime: '10:00',
    allDay: false,
    schoolCode: initialDefaultSchool?.codigo || 'ALL',
    schoolName: initialDefaultSchool
      ? `${initialDefaultSchool.nombre} (${initialDefaultSchool.ciudad})`
      : 'Todos los Centros (Corporativo / Red)',
    locationType: 'presencial',
    locationDetails: '',
    meetUrl: '',
    linkedType: 'ninguno',
    linkedId: '',
    linkedName: '',
    interviewers: defaultInterviewers,
    reminder: '15m',
    hasAttachments: false,
    attachmentName: '',
    notes: '',
    status: 'pendiente'
  });

  useEffect(() => {
    if (!isOpen) return;

    const currentSchools = [...getSchoolsSettings()].sort((a, b) =>
      (a.codigo || '').localeCompare(b.codigo || '', undefined, { numeric: true })
    );
    const currentExaminers = getConfiguredExaminadores();
    const fallbackSchool = resolveSchoolRecord('09', 'Madrid', currentSchools) || currentSchools[0];

    setFormError(null);
    setConfirmingDelete(false);
    setCandidateSearch('');
    setVacancySearch('');

    if (eventToEdit) {
      const matched =
        eventToEdit.schoolCode === 'ALL'
          ? undefined
          : resolveSchoolRecord(eventToEdit.schoolCode, eventToEdit.schoolName, currentSchools);
      setFormData({
        ...eventToEdit,
        date: eventToEdit.date || resolvedDefaultDate,
        startTime: eventToEdit.startTime || '09:00',
        endTime: eventToEdit.endTime || '10:00',
        schoolCode: matched ? matched.codigo : eventToEdit.schoolCode || 'ALL',
        schoolName: matched
          ? `${matched.nombre} (${matched.ciudad})`
          : eventToEdit.schoolName || 'Todos los Centros (Corporativo / Red)',
        locationDetails: eventToEdit.locationDetails || '',
        meetUrl: eventToEdit.meetUrl || '',
        linkedType: eventToEdit.linkedType || 'ninguno',
        linkedId: eventToEdit.linkedId || '',
        linkedName: eventToEdit.linkedName || '',
        interviewers: Array.isArray(eventToEdit.interviewers) ? eventToEdit.interviewers : [],
        reminder: eventToEdit.reminder || '15m',
        hasAttachments: Boolean(eventToEdit.hasAttachments || eventToEdit.attachmentName?.trim()),
        attachmentName: eventToEdit.attachmentName || '',
        notes: eventToEdit.notes || '',
        status: eventToEdit.status || 'pendiente',
      });
    } else {
      setFormData({
        id: `evt-${Date.now()}`,
        title: '',
        category: 'entrevistas',
        date: resolvedDefaultDate,
        startTime: '09:00',
        endTime: '10:00',
        allDay: false,
        schoolCode: fallbackSchool?.codigo || 'ALL',
        schoolName: fallbackSchool
          ? `${fallbackSchool.nombre} (${fallbackSchool.ciudad})`
          : 'Todos los Centros (Corporativo / Red)',
        locationType: 'presencial',
        locationDetails: '',
        meetUrl: '',
        linkedType: 'ninguno',
        linkedId: '',
        linkedName: '',
        interviewers: currentExaminers.length > 0 ? [currentExaminers[0]] : [],
        reminder: '15m',
        hasAttachments: false,
        attachmentName: '',
        notes: '',
        status: 'pendiente'
      });
    }
  }, [eventToEdit, resolvedDefaultDate, isOpen]);

  const filteredCandidates = useMemo(() => {
    const q = candidateSearch.trim().toLowerCase();
    const sorted = sortCandidatesByRegistrationDateDesc(candidates);
    const list = q
      ? sorted.filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            (c.detailedData?.personal?.dni || '').toLowerCase().includes(q) ||
            (c.email || '').toLowerCase().includes(q) ||
            (c.specialty || '').toLowerCase().includes(q)
        )
      : sorted;

    const sliced = list.slice(0, 100);
    if (formData.linkedType === 'candidato' && formData.linkedId) {
      const selected = candidates.find((c) => c.id === formData.linkedId);
      if (selected && !sliced.some((c) => c.id === selected.id)) {
        return [selected, ...sliced];
      }
    }
    return sliced;
  }, [candidates, candidateSearch, formData.linkedType, formData.linkedId]);

  const filteredVacancies = useMemo(() => {
    const q = vacancySearch.trim().toLowerCase();
    const list = q
      ? vacancies.filter(
          (v) =>
            v.numRegistro.toLowerCase().includes(q) ||
            v.puestoVacante.toLowerCase().includes(q) ||
            v.nombreColegio.toLowerCase().includes(q)
        )
      : vacancies;

    if (formData.linkedType === 'vacante' && formData.linkedId) {
      const selected = vacancies.find((v) => v.id === formData.linkedId);
      if (selected && !list.some((v) => v.id === selected.id)) {
        return [selected, ...list];
      }
    }
    return list;
  }, [vacancies, vacancySearch, formData.linkedType, formData.linkedId]);

  const startOptions = useMemo(() => {
    const current = formData.startTime || '09:00';
    if (START_TIME_SLOTS.includes(current)) return START_TIME_SLOTS;
    return [current, ...START_TIME_SLOTS];
  }, [formData.startTime]);

  const endOptions = useMemo(() => {
    const sMin = timeToMinutes(formData.startTime || '09:00');
    const validSlots = TIME_SLOTS_08_20.filter((t) => timeToMinutes(t) > sMin);
    const currentEnd = formData.endTime || '10:00';
    if (!validSlots.includes(currentEnd) && currentEnd) {
      return [currentEnd, ...validSlots];
    }
    return validSlots;
  }, [formData.startTime, formData.endTime]);

  if (!isOpen) return null;

  const currentCategory = CALENDAR_CATEGORIES.find((c) => c.id === formData.category) || CALENDAR_CATEGORIES[0];

  const validMeetUrl = normalizeExternalUrl(formData.meetUrl);

  const handleSchoolChange = (code: string) => {
    if (code === 'ALL') {
      setFormData({
        ...formData,
        schoolCode: 'ALL',
        schoolName: 'Todos los Centros (Corporativo / Red)'
      });
      return;
    }
    const found = schools.find((c) => c.codigo === code);
    setFormData({
      ...formData,
      schoolCode: code,
      schoolName: found ? `${found.nombre} (${found.ciudad})` : 'Colegios Consolación'
    });
  };

  const handleStartTimeChange = (newStart: string) => {
    const { startTime, endTime } = normalizeStartEndTimes(newStart, formData.endTime);
    const endMinutes = timeToMinutes(formData.endTime);
    const startMinutes = timeToMinutes(newStart);
    setFormData({
      ...formData,
      startTime,
      endTime: endMinutes > startMinutes && endMinutes <= 20 * 60 ? formData.endTime : endTime,
    });
  };

  const handleLinkTypeChange = (type: 'candidato' | 'vacante' | 'empleado' | 'ninguno') => {
    if (type === 'candidato') {
      const cand = candidatesRef.current[0];
      setFormData({
        ...formData,
        linkedType: 'candidato',
        linkedId: cand ? cand.id : '',
        linkedName: cand ? cand.name : ''
      });
    } else if (type === 'vacante') {
      const vac = vacanciesRef.current[0];
      setFormData({
        ...formData,
        linkedType: 'vacante',
        linkedId: vac ? vac.id : '',
        linkedName: vac ? `${vac.numRegistro} (${vac.puestoVacante})` : ''
      });
    } else {
      setFormData({
        ...formData,
        linkedType: type,
        linkedId: '',
        linkedName: ''
      });
    }
  };

  const handleToggleInterviewer = (interviewerName: string) => {
    if (formData.interviewers.includes(interviewerName)) {
      setFormData({
        ...formData,
        interviewers: formData.interviewers.filter((i) => i !== interviewerName)
      });
    } else {
      setFormData({
        ...formData,
        interviewers: [...formData.interviewers, interviewerName]
      });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      setFormError('Introduce el Título del Evento o Asunto antes de guardar.');
      return;
    }
    if (!formData.date) {
      setFormError('Selecciona la fecha del evento.');
      return;
    }
    if (!formData.allDay) {
      const sMin = timeToMinutes(formData.startTime);
      const eMin = timeToMinutes(formData.endTime);
      if (sMin < 8 * 60 || eMin > 20 * 60) {
        setFormError('El horario del evento debe estar comprendido entre las 08:00 y las 20:00 h.');
        return;
      }
      if (eMin <= sMin) {
        setFormError('La hora de fin debe ser posterior a la hora de inicio.');
        return;
      }
    }

    setFormError(null);
    onSave({
      ...formData,
      title: formData.title.trim(),
      locationDetails: formData.locationDetails.trim(),
      meetUrl: (formData.meetUrl || '').trim(),
      attachmentName: (formData.attachmentName || '').trim(),
      hasAttachments: Boolean((formData.attachmentName || '').trim()),
      notes: (formData.notes || '').trim(),
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-neutral-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-3xl w-full my-6 shadow-2xl border-2 border-neutral-200 animate-in fade-in zoom-in-95 duration-200 max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header with Category Color bar */}
        <div className="px-6 py-5 border-b flex items-center justify-between shrink-0 bg-neutral-50">
          <div className="flex items-center gap-3.5">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center font-bold text-lg shadow-xs ${currentCategory.iconBg}`}>
              <Calendar className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`text-xs font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${currentCategory.bgBadge} ${currentCategory.textBadge} ${currentCategory.borderBadge}`}>
                  {currentCategory.label}
                </span>
                <span className="text-xs text-neutral-500 font-semibold font-mono">
                  {formData.date}
                </span>
              </div>
              <h3 className="text-xl sm:text-2xl font-black text-neutral-950 mt-1">
                {eventToEdit ? 'Editar Evento / Recordatorio' : 'Nuevo Evento en Calendario'}
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={buildGoogleCalendarUrl(formData)}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-neutral-300 hover:bg-neutral-100 text-neutral-700 text-xs font-bold transition-colors cursor-pointer"
              title="Abrir borrador en Google Calendar"
            >
              <CalendarPlus className="w-4 h-4 text-blue-600" />
              <span>Google Calendar</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-neutral-400 hover:text-neutral-900 rounded-xl hover:bg-neutral-100 transition-colors cursor-pointer"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* Scrollable Form Body */}
        <form
          id="event-form"
          autoComplete="off"
          onSubmit={handleSubmit}
          className="p-6 sm:p-8 overflow-y-auto space-y-6 flex-1 text-sm bg-neutral-50/30"
        >
          {/* Título del Evento */}
          <div>
            <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2">
              Título del Evento / Asunto *
            </label>
            <input
              type="text"
              required
              autoComplete="off"
              value={formData.title}
              onChange={(e) => {
                setFormData({ ...formData, title: e.target.value });
                if (formError) setFormError(null);
              }}
              placeholder="Ej. Entrevista personal / Reunión de selección"
              className="w-full px-4 py-3.5 text-base font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 bg-white text-neutral-950 shadow-2xs placeholder:text-neutral-400"
            />
          </div>

          {/* Categoría (Selector con código de colores) */}
          <div>
            <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2.5">
              Categoría del Evento (Con código de color) *
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {CALENDAR_CATEGORIES.map((cat) => {
                const isSelected = formData.category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setFormData({ ...formData, category: cat.id })}
                    className={`p-3 rounded-2xl border-2 text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                      isSelected
                        ? `${cat.bgBadge} ${cat.borderBadge} shadow-xs ring-2 ring-blue-500 scale-101`
                        : 'border-neutral-200 bg-white hover:bg-neutral-50'
                    }`}
                  >
                    <span className={`w-3.5 h-3.5 rounded-full shrink-0 ${cat.dotColor}`} />
                    <div className="min-w-0">
                      <span className={`text-xs font-black block truncate ${isSelected ? cat.textBadge : 'text-neutral-900'}`}>
                        {cat.label}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Fecha, Horas (08:00 - 20:00 h) y Todo el día */}
          <div className="p-5 rounded-2xl bg-white border-2 border-neutral-200/90 space-y-4 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-neutral-100">
              <span className="text-xs font-black text-neutral-800 uppercase tracking-wider flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-blue-600" />
                <span>Horario y Programación (08:00 – 20:00 h)</span>
              </span>
              <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-neutral-700">
                <input
                  type="checkbox"
                  checked={formData.allDay}
                  onChange={(e) => setFormData({ ...formData, allDay: e.target.checked })}
                  className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
                />
                <span>Evento de todo el día</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div className={formData.allDay ? 'sm:col-span-2' : 'sm:col-span-2'}>
                <label className="block text-xs font-bold text-neutral-700 mb-1.5">
                  Fecha *
                </label>
                <input
                  type="date"
                  required
                  value={formData.date}
                  onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                  className="w-full px-3 py-2.5 text-sm font-mono font-bold rounded-xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 bg-white text-neutral-950"
                />
              </div>

              {!formData.allDay && (
                <>
                  <div>
                    <label className="block text-xs font-bold text-neutral-700 mb-1.5">
                      Hora Inicio
                    </label>
                    <select
                      value={formData.startTime || '09:00'}
                      onChange={(e) => handleStartTimeChange(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm font-mono font-bold rounded-xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 bg-white text-neutral-950 cursor-pointer"
                    >
                      {startOptions.map((slot) => (
                        <option key={slot} value={slot}>
                          {slot} h
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-neutral-700 mb-1.5">
                      Hora Fin
                    </label>
                    <select
                      value={formData.endTime || '10:00'}
                      onChange={(e) => setFormData({ ...formData, endTime: e.target.value })}
                      className="w-full px-3 py-2.5 text-sm font-mono font-bold rounded-xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 bg-white text-neutral-950 cursor-pointer"
                    >
                      {endOptions.map((slot) => (
                        <option key={slot} value={slot}>
                          {slot} h
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Colegio de adscripción y Ubicación */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Building className="w-3.5 h-3.5 text-blue-600" />
                <span>Colegio / Centro *</span>
              </label>
              <select
                value={formData.schoolCode}
                onChange={(e) => handleSchoolChange(e.target.value)}
                className="w-full px-3.5 py-3 text-sm font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 bg-white text-neutral-950 shadow-2xs"
              >
                <option value="ALL">Todos los Centros (Corporativo / Red)</option>
                {schools.map((col) => (
                  <option key={col.id || col.codigo} value={col.codigo}>
                    {col.codigo} · {col.nombre} ({col.ciudad})
                  </option>
                ))}
              </select>
            </div>

            {/* Ubicación / Canal */}
            <div>
              <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-blue-600" />
                <span>Ubicación o Formato *</span>
              </label>
              <div className="flex gap-2">
                <select
                  value={formData.locationType}
                  onChange={(e) => setFormData({ ...formData, locationType: e.target.value as any })}
                  className="w-1/2 px-3 py-3 text-xs font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 bg-white text-neutral-950 shadow-2xs"
                >
                  <option value="presencial">Presencial</option>
                  <option value="videollamada">Videollamada</option>
                  <option value="interno">Trámite Interno</option>
                </select>
                <input
                  type="text"
                  autoComplete="off"
                  value={formData.locationDetails}
                  onChange={(e) => setFormData({ ...formData, locationDetails: e.target.value })}
                  placeholder="Ej. Despacho Dirección / Aula"
                  className="w-1/2 px-3 py-3 text-xs font-semibold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 bg-white text-neutral-950 shadow-2xs placeholder:text-neutral-400"
                />
              </div>
            </div>
          </div>

          {/* Enlace del Evento / Videollamada (siempre limpio y sin autocompletado) */}
          <div className={`p-4 rounded-2xl border-2 space-y-2 ${
            formData.locationType === 'videollamada'
              ? 'bg-blue-50/70 border-blue-200'
              : 'bg-white border-neutral-200/90'
          }`}>
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="calendar-event-link-input"
                className="text-xs font-black text-neutral-800 uppercase tracking-wider flex items-center gap-1.5"
              >
                {formData.locationType === 'videollamada' ? (
                  <Video className="w-4 h-4 text-blue-600 shrink-0" />
                ) : (
                  <Link2 className="w-4 h-4 text-blue-600 shrink-0" />
                )}
                <span>
                  {formData.locationType === 'videollamada'
                    ? 'Enlace de Videollamada / Reunión'
                    : 'Enlace del Evento (Opcional)'}
                </span>
              </label>

              <div className="flex items-center gap-2">
                {validMeetUrl && (
                  <a
                    href={validMeetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 hover:text-blue-900 bg-blue-100/80 px-2.5 py-1 rounded-lg border border-blue-200"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>Abrir enlace</span>
                  </a>
                )}
                {(formData.meetUrl || '').length > 0 && (
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, meetUrl: '' })}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-neutral-500 hover:text-rose-600 px-2 py-1 rounded-lg hover:bg-neutral-100 cursor-pointer"
                    title="Vaciar enlace"
                  >
                    <X className="w-3 h-3" />
                    <span>Limpiar</span>
                  </button>
                )}
              </div>
            </div>

            <input
              id="calendar-event-link-input"
              name="calendar_event_link"
              type="text"
              inputMode="url"
              autoComplete="off"
              data-lpignore="true"
              value={formData.meetUrl || ''}
              onChange={(e) => setFormData({ ...formData, meetUrl: e.target.value })}
              placeholder="Pega aquí el enlace del evento o reunión..."
              className="w-full px-3.5 py-2.5 text-xs font-mono font-semibold rounded-xl border border-neutral-300 focus:outline-none focus:border-blue-600 bg-white text-neutral-950 placeholder:text-neutral-400"
            />
          </div>

          {/* Vinculación opcional: Candidato, Vacante, Empleado */}
          <div className="p-5 rounded-2xl bg-white border-2 border-neutral-200/90 space-y-3.5 shadow-2xs">
            <span className="text-xs font-black text-neutral-800 uppercase tracking-wider block">
              Vinculación Opcional del Evento
            </span>
            <div className="flex flex-wrap gap-2">
              {(['ninguno', 'candidato', 'vacante', 'empleado'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => handleLinkTypeChange(t)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold capitalize transition-all cursor-pointer ${
                    formData.linkedType === t
                      ? 'bg-neutral-900 text-white'
                      : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                  }`}
                >
                  {t === 'ninguno' ? 'Sin vincular' : t}
                </button>
              ))}
            </div>

            {formData.linkedType === 'candidato' && (
              <div className="space-y-2">
                <label className="block text-xs font-bold text-neutral-700">
                  Seleccionar Candidato Postulante:
                </label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    autoComplete="off"
                    value={candidateSearch}
                    onChange={(e) => setCandidateSearch(e.target.value)}
                    placeholder="Buscar candidato por nombre, DNI o especialidad..."
                    className="w-full pl-8 pr-3 py-2 text-xs font-semibold rounded-xl border border-neutral-200 bg-neutral-50 focus:bg-white focus:outline-none focus:border-blue-500 text-neutral-900"
                  />
                </div>
                <select
                  value={formData.linkedId || ''}
                  onChange={(e) => {
                    const cand = candidates.find((c) => c.id === e.target.value);
                    setFormData({
                      ...formData,
                      linkedId: e.target.value,
                      linkedName: cand ? cand.name : ''
                    });
                  }}
                  className="w-full px-3.5 py-2.5 text-xs font-bold rounded-xl border-2 border-neutral-200 bg-white text-neutral-900"
                >
                  {filteredCandidates.length === 0 ? (
                    <option value="">Sin coincidencias</option>
                  ) : (
                    filteredCandidates.map((cand) => (
                      <option key={cand.id} value={cand.id}>
                        {cand.name} — {cand.specialty} ({cand.education})
                      </option>
                    ))
                  )}
                </select>
              </div>
            )}

            {formData.linkedType === 'vacante' && (
              <div className="space-y-2">
                <label className="block text-xs font-bold text-neutral-700">
                  Seleccionar Vacante Oficial:
                </label>
                {vacancies.length > 8 && (
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      autoComplete="off"
                      value={vacancySearch}
                      onChange={(e) => setVacancySearch(e.target.value)}
                      placeholder="Filtrar vacante por registro, puesto o colegio..."
                      className="w-full pl-8 pr-3 py-2 text-xs font-semibold rounded-xl border border-neutral-200 bg-neutral-50 focus:bg-white focus:outline-none focus:border-blue-500 text-neutral-900"
                    />
                  </div>
                )}
                <select
                  value={formData.linkedId || ''}
                  onChange={(e) => {
                    const vac = vacancies.find((v) => v.id === e.target.value);
                    setFormData({
                      ...formData,
                      linkedId: e.target.value,
                      linkedName: vac ? `${vac.numRegistro} (${vac.puestoVacante})` : ''
                    });
                  }}
                  className="w-full px-3.5 py-2.5 text-xs font-bold rounded-xl border-2 border-neutral-200 bg-white text-neutral-900"
                >
                  {filteredVacancies.length === 0 ? (
                    <option value="">No hay vacantes disponibles</option>
                  ) : (
                    filteredVacancies.map((vac) => (
                      <option key={vac.id} value={vac.id}>
                        {vac.numRegistro} · {vac.puestoVacante} ({vac.nombreColegio.split('(')[1]?.replace(')', '') || vac.codigoColegio})
                      </option>
                    ))
                  )}
                </select>
              </div>
            )}

            {formData.linkedType === 'empleado' && (
              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">
                  Nombre del Empleado / Docente:
                </label>
                <input
                  type="text"
                  autoComplete="off"
                  value={formData.linkedName || ''}
                  onChange={(e) => setFormData({ ...formData, linkedName: e.target.value })}
                  placeholder="Nombre y departamento del empleado"
                  className="w-full px-3 py-2 text-xs font-bold rounded-xl border-2 border-neutral-200 bg-white text-neutral-900"
                />
              </div>
            )}
          </div>

          {/* Entrevistadores / Examinadores configurados */}
          <div>
            <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-blue-600" />
              <span>
                Entrevistadores / Examinadores ({configuredExaminers.length})
              </span>
            </label>
            <div className="flex flex-wrap gap-2">
              {Array.from(
                new Set([
                  ...configuredExaminers,
                  ...(eventToEdit ? formData.interviewers : []),
                ])
              ).map((examinerName) => {
                const isSelected = formData.interviewers.includes(examinerName);
                return (
                  <button
                    key={examinerName}
                    type="button"
                    onClick={() => handleToggleInterviewer(examinerName)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 border ${
                      isSelected
                        ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                        : 'bg-white text-neutral-700 border-neutral-200 hover:border-blue-300'
                    }`}
                  >
                    <span>{examinerName}</span>
                    {isSelected && <CheckCircle className="w-3.5 h-3.5 ml-0.5" />}
                  </button>
                );
              })}
              {configuredExaminers.length === 0 && (
                <span className="text-xs text-neutral-500">
                  No hay examinadores configurados en Ajustes.
                </span>
              )}
            </div>
          </div>

          {/* Estado, Recordatorio y Documentación Adjunta */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <CheckCircle className="w-3.5 h-3.5 text-blue-600" />
                <span>Estado del Evento</span>
              </label>
              <select
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value as CalendarEvent['status'] })}
                className="w-full px-3.5 py-3 text-xs font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 bg-white text-neutral-950 shadow-2xs"
              >
                <option value="pendiente">Pendiente</option>
                <option value="completado">Completado</option>
                <option value="cancelado">Cancelado</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Bell className="w-3.5 h-3.5 text-blue-600" />
                <span>Recordatorio</span>
              </label>
              <select
                value={formData.reminder}
                onChange={(e) => setFormData({ ...formData, reminder: e.target.value as any })}
                className="w-full px-3.5 py-3 text-xs font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 bg-white text-neutral-950 shadow-2xs"
              >
                <option value="15m">15 minutos antes</option>
                <option value="1h">1 hora antes</option>
                <option value="24h">24 horas antes (1 día)</option>
                <option value="48h">48 horas antes (2 días)</option>
                <option value="none">Sin recordatorio</option>
              </select>
            </div>

            {/* Documentos adjuntos */}
            <div>
              <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Paperclip className="w-3.5 h-3.5 text-blue-600" />
                <span>Documentación Adjunta</span>
              </label>
              <input
                type="text"
                autoComplete="off"
                value={formData.attachmentName || ''}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    attachmentName: e.target.value,
                    hasAttachments: !!e.target.value.trim(),
                  })
                }
                placeholder="Nombre o referencia del documento"
                className="w-full px-3.5 py-3 text-xs font-semibold rounded-2xl border-2 border-neutral-200 bg-white text-neutral-900 shadow-2xs placeholder:text-neutral-400"
              />
            </div>
          </div>

          {/* Notas u Observaciones */}
          <div>
            <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2">
              Notas u Observaciones Adicionales
            </label>
            <textarea
              rows={3}
              autoComplete="off"
              value={formData.notes || ''}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder="Instrucciones para el tribunal, aspectos a evaluar u observaciones del evento..."
              className="w-full px-4 py-3 text-xs sm:text-sm font-medium rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 bg-white text-neutral-950 shadow-2xs placeholder:text-neutral-400"
            />
          </div>

          {formError && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{formError}</span>
            </div>
          )}
        </form>

        {/* Footer */}
        <div className="px-6 py-4.5 bg-neutral-100 border-t-2 border-neutral-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div>
            {eventToEdit && onDelete && (
              confirmingDelete ? (
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-rose-700">¿Eliminar evento?</span>
                  <button
                    type="button"
                    onClick={() => {
                      onDelete(eventToEdit.id);
                      onClose();
                    }}
                    className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    Sí, eliminar
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingDelete(false)}
                    className="px-3 py-1.5 rounded-xl bg-white border border-neutral-300 text-neutral-700 hover:bg-neutral-50 text-xs font-bold transition-colors cursor-pointer"
                  >
                    No
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(true)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-rose-600 hover:bg-rose-50 text-xs font-bold transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Eliminar Evento</span>
                </button>
              )
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl border-2 border-neutral-300 text-neutral-700 hover:text-neutral-950 hover:bg-white text-xs sm:text-sm font-bold transition-colors cursor-pointer"
            >
              Cancelar
            </button>

            <button
              type="submit"
              form="event-form"
              className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-black transition-all shadow-md shadow-blue-600/30 active:scale-98 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{eventToEdit ? 'Actualizar Evento' : 'Guardar Evento'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
