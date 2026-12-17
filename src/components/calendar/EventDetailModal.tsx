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
  AlertCircle,
  Mail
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
import { normalizeMultilingualText } from '../../utils/multilingualMatch';


const FUNDACION_NOMBRE = 'Consolación Fundación Educativa';
// Cuenta de Gmail desde la que salen las convocatorias.
const REMITENTE_CONVOCATORIAS = 'recursoshumanos@colegiosconsolacion.com';

interface EventDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (event: CalendarEvent) => void;
  onDelete?: (eventId: string) => void;
  eventToEdit?: CalendarEvent | null;
  initialPreset?: Partial<CalendarEvent> | null;
  defaultDate?: string;
  theme: ThemeConfig;
  candidates: Candidate[];
  vacancies: VacancyItem[];
  onOpenCandidateProfile?: (candidateId: string) => void;
}

const QUICK_EVENT_PRESETS: Array<{
  id: string;
  label: string;
  category: CalendarEvent['category'];
  locationType: CalendarEvent['locationType'];
  titlePrefix: string;
}> = [
  { id: 'entrevista', label: 'Entrevista personal', category: 'entrevistas', locationType: 'presencial', titlePrefix: 'Entrevista personal' },
  { id: 'videollamada', label: 'Entrevista online', category: 'entrevistas', locationType: 'videollamada', titlePrefix: 'Entrevista online' },
  { id: 'visita', label: 'Visita al colegio', category: 'entrevistas', locationType: 'presencial', titlePrefix: 'Visita al colegio' },
  { id: 'prueba', label: 'Prueba didáctica', category: 'prueba', locationType: 'presencial', titlePrefix: 'Prueba didáctica' },
  { id: 'reunion', label: 'Reunión selección', category: 'vacantes', locationType: 'presencial', titlePrefix: 'Reunión de selección' },
];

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

export const EventDetailModal: React.FC<EventDetailModalProps> = ({
  isOpen,
  onClose,
  onSave,
  onDelete,
  eventToEdit,
  initialPreset,
  defaultDate,
  candidates,
  vacancies,
  onOpenCandidateProfile,
}) => {
  const resolvedDefaultDate = initialPreset?.date || defaultDate || getMadridTodayIso();

  const [schools, setSchools] = useState<SchoolRecord[]>(() =>
    [...getSchoolsSettings()].sort((a, b) => (a.codigo || '').localeCompare(b.codigo || '', undefined, { numeric: true }))
  );

  const [configuredExaminers, setConfiguredExaminers] = useState<string[]>(() =>
    getConfiguredExaminadores()
  );

  const [candidateSearch, setCandidateSearch] = useState('');
  const deferredCandidateSearch = React.useDeferredValue(candidateSearch);
  const [vacancySearch, setVacancySearch] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [emailNotificationMode, setEmailNotificationMode] = useState<'automatico' | 'manual' | 'sin_correo'>('automatico');
  const [emailNotificationSent, setEmailNotificationSent] = useState(false);
  const [emailPreviewOpen, setEmailPreviewOpen] = useState(false);

  const vacanciesRef = useRef(vacancies);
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
    setEmailNotificationSent(false);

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
      const presetSchool =
        initialPreset?.schoolCode && initialPreset.schoolCode !== 'ALL'
          ? resolveSchoolRecord(initialPreset.schoolCode, initialPreset.schoolName, currentSchools)
          : undefined;
      setFormData({
        id: `evt-${Date.now()}`,
        title: initialPreset?.title || '',
        category: initialPreset?.category || 'entrevistas',
        date: initialPreset?.date || resolvedDefaultDate,
        startTime: initialPreset?.startTime || '09:00',
        endTime: initialPreset?.endTime || '10:00',
        allDay: Boolean(initialPreset?.allDay),
        schoolCode: presetSchool
          ? presetSchool.codigo
          : initialPreset?.schoolCode || fallbackSchool?.codigo || 'ALL',
        schoolName: presetSchool
          ? `${presetSchool.nombre} (${presetSchool.ciudad})`
          : initialPreset?.schoolName ||
            (fallbackSchool
              ? `${fallbackSchool.nombre} (${fallbackSchool.ciudad})`
              : 'Todos los Centros (Corporativo / Red)'),
        locationType: initialPreset?.locationType || 'presencial',
        locationDetails: initialPreset?.locationDetails || '',
        meetUrl: initialPreset?.meetUrl || '',
        linkedType: initialPreset?.linkedType || 'ninguno',
        linkedId: initialPreset?.linkedId || '',
        linkedName: initialPreset?.linkedName || '',
        interviewers:
          initialPreset?.interviewers ||
          (currentExaminers.length > 0 ? [currentExaminers[0]] : []),
        reminder: initialPreset?.reminder || '15m',
        hasAttachments: Boolean(initialPreset?.hasAttachments),
        attachmentName: initialPreset?.attachmentName || '',
        notes: initialPreset?.notes || '',
        status: initialPreset?.status || 'pendiente'
      });
    }
  }, [eventToEdit, initialPreset, resolvedDefaultDate, isOpen]);

  const selectedLinkedCandidate = useMemo(() => {
    if (formData.linkedType !== 'candidato' || !formData.linkedId) return undefined;
    return candidates.find((c) => c.id === formData.linkedId);
  }, [candidates, formData.linkedType, formData.linkedId]);

  // Correo real del candidato vinculado (los correos de relleno de importaciones no sirven).
  const recipientEmail = useMemo(() => {
    const email = (selectedLinkedCandidate?.email || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return '';
    if (/^aspirante@consolacion\.edu$/i.test(email)) return '';
    return email;
  }, [selectedLinkedCandidate]);

  const buildConvocatoriaEmail = (data: CalendarEvent) => {
    const fecha = data.date ? data.date.split('-').reverse().join('/') : '';
    const subject = `Convocatoria oficial: ${data.title || 'Entrevista de selección'} · ${FUNDACION_NOMBRE}`;
    const lines = [
      'Estimado/a aspirante:',
      '',
      `Nos ponemos en contacto desde ${FUNDACION_NOMBRE} para convocarle oficialmente al proceso de selección del curso 2026/27.`,
      '',
      `Fecha: ${fecha}`,
      `Hora: ${data.startTime} a ${data.endTime} (hora peninsular)`,
      `Lugar / Centro: ${data.schoolName}${data.locationDetails ? ` (${data.locationDetails})` : ''}`,
    ];
    if (data.meetUrl) lines.push(`Videollamada: ${data.meetUrl}`);
    if (data.notes) lines.push('', `Instrucciones: ${data.notes}`);
    lines.push(
      '',
      'Por favor, confirme su asistencia respondiendo a este mensaje.',
      '',
      'Atentamente,',
      'Departamento de Selección',
      FUNDACION_NOMBRE
    );
    return { subject, body: lines.join('\n') };
  };

  const openConvocatoriaInMailClient = (data: CalendarEvent) => {
    if (!recipientEmail) return false;
    const { subject, body } = buildConvocatoriaEmail(data);
    // Abre Gmail en una pestaña nueva, ya en la cuenta de RRHH, con el correo redactado.
    const gmailUrl =
      'https://mail.google.com/mail/?' +
      new URLSearchParams({
        authuser: REMITENTE_CONVOCATORIAS,
        view: 'cm',
        fs: '1',
        to: recipientEmail,
        su: subject,
        body,
      }).toString();
    // Sin 'noopener' en las opciones: con él, window.open devuelve null aunque se abra la pestaña.
    const tab = window.open(gmailUrl, '_blank');
    if (tab) {
      tab.opener = null;
    } else {
      // Si el navegador bloquea la pestaña, se usa el programa de correo del equipo.
      window.location.href = `mailto:${encodeURIComponent(recipientEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    }
    return true;
  };

  const filteredCandidates = useMemo(() => {
    if (!isOpen || formData.linkedType !== 'candidato') return [];
    const query = deferredCandidateSearch.trim().toLowerCase();
    const cleanQuery = normalizeMultilingualText(query);
    const sorted = sortCandidatesByRegistrationDateDesc(candidates);
    if (!cleanQuery) return sorted.slice(0, 45);

    return sorted.filter((c) => {
      const fullName = normalizeMultilingualText(`${c.name}`);
      const email = normalizeMultilingualText(c.email);
      const city = normalizeMultilingualText(c.city);
      const spec = normalizeMultilingualText(c.specialty || c.department);
      return (
        fullName.includes(cleanQuery) ||
        email.includes(cleanQuery) ||
        city.includes(cleanQuery) ||
        spec.includes(cleanQuery)
      );
    }).slice(0, 45);
  }, [isOpen, formData.linkedType, deferredCandidateSearch, candidates]);

  const filteredVacancies = useMemo(() => {
    if (!isOpen || formData.linkedType !== 'vacante') return [];
    const query = vacancySearch.trim().toLowerCase();
    const cleanQuery = normalizeMultilingualText(query);
    const list = vacanciesRef.current;
    if (!cleanQuery) return list.slice(0, 40);

    return list.filter((v) => {
      const reg = normalizeMultilingualText(v.numRegistro);
      const puesto = normalizeMultilingualText(v.puestoVacante);
      const colegio = normalizeMultilingualText(v.nombreColegio);
      return reg.includes(cleanQuery) || puesto.includes(cleanQuery) || colegio.includes(cleanQuery);
    }).slice(0, 40);
  }, [isOpen, formData.linkedType, vacancySearch]);

  const handleApplyPreset = (preset: typeof QUICK_EVENT_PRESETS[0]) => {
    const currentTitle = formData.title.trim();
    const linkedSuffix = formData.linkedName ? ` (${formData.linkedName})` : '';
    const nextTitle = currentTitle && !QUICK_EVENT_PRESETS.some((p) => currentTitle.startsWith(p.titlePrefix))
      ? currentTitle
      : `${preset.titlePrefix}${linkedSuffix}`;

    setFormData((prev) => ({
      ...prev,
      category: preset.category,
      locationType: preset.locationType,
      title: nextTitle,
    }));
  };

  const handleToggleInterviewer = (examinerName: string) => {
    setFormData((prev) => {
      const exists = prev.interviewers.includes(examinerName);
      if (exists) {
        return {
          ...prev,
          interviewers: prev.interviewers.filter((name) => name !== examinerName),
        };
      }
      return {
        ...prev,
        interviewers: [...prev.interviewers, examinerName],
      };
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = formData.title.trim();
    if (!cleanTitle) {
      setFormError('Indique un título o motivo para el evento.');
      return;
    }
    if (!formData.date) {
      setFormError('Seleccione una fecha válida para la cita.');
      return;
    }
    const safeStartTime = formData.startTime || '09:00';
    const safeEndTime = formData.endTime || '10:00';
    const { startTime, endTime } = normalizeStartEndTimes(safeStartTime, safeEndTime);

    const savedEvent: CalendarEvent = {
      ...formData,
      title: cleanTitle,
      startTime,
      endTime,
      meetUrl: normalizeExternalUrl(formData.meetUrl) || '',
    };

    if (emailNotificationMode !== 'sin_correo' && formData.linkedType === 'candidato' && !recipientEmail) {
      setFormError(
        'El candidato vinculado no tiene un correo válido en su ficha. Añádalo en la ficha o elija «Solo registrar cita».'
      );
      return;
    }

    onSave(savedEvent);
    if (emailNotificationMode === 'automatico') openConvocatoriaInMailClient(savedEvent);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-neutral-950/60 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-3xl w-full shadow-2xl border-2 border-neutral-200 overflow-hidden flex flex-col my-4 max-h-[92vh] animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-6 py-4.5 bg-neutral-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-brand-600 text-white flex items-center justify-center font-bold shadow-md shadow-brand-600/40">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <span className="text-2xs font-black uppercase tracking-wider text-brand-400 block">
                Agenda Institucional · Colegios Consolación
              </span>
              <h3 className="text-base sm:text-lg font-black tracking-tight text-white">
                {eventToEdit ? 'Editar Cita o Evento' : 'Programar Nueva Cita / Entrevista'}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form id="event-form" onSubmit={handleSubmit} className="p-6 sm:p-8 overflow-y-auto space-y-6 flex-1 text-sm bg-neutral-50/30">
          {/* Quick Presets for new events */}
          {!eventToEdit && (
            <div>
              <label className="block text-xs font-black text-neutral-600 uppercase tracking-wider mb-2">
                Plantillas rápidas de convocatoria
              </label>
              <div className="flex flex-wrap gap-2">
                {QUICK_EVENT_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleApplyPreset(preset)}
                    className="px-3.5 py-2 rounded-xl bg-brand-50 hover:bg-brand-100 text-brand-900 border border-brand-200 text-xs font-bold transition shadow-2xs cursor-pointer flex items-center gap-1.5"
                  >
                    <CalendarPlus className="w-3.5 h-3.5 text-brand-600" />
                    <span>{preset.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Title & Category */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2">
                Título del Evento / Entrevista *
              </label>
              <input
                type="text"
                required
                autoComplete="off"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="Ej. Entrevista personal de dirección — Rocío Sampedro"
                className="w-full px-4 py-3 text-sm font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-brand-600 bg-white text-neutral-950 shadow-2xs"
              />
            </div>

            <div>
              <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2">
                Categoría
              </label>
              <select
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value as any })}
                className="w-full px-3.5 py-3 text-xs font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-brand-600 bg-white text-neutral-950 shadow-2xs cursor-pointer"
              >
                {CALENDAR_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Date & Times */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-brand-600" />
                <span>Fecha *</span>
              </label>
              <input
                type="date"
                required
                value={formData.date}
                onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                className="w-full px-3.5 py-3 text-xs font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-brand-600 bg-white text-neutral-950 shadow-2xs cursor-pointer"
              />
            </div>

            <div>
              <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-brand-600" />
                <span>Hora Inicio</span>
              </label>
              <select
                value={formData.startTime}
                onChange={(e) => {
                  const nStart = e.target.value;
                  const norm = normalizeStartEndTimes(nStart, formData.endTime);
                  setFormData({ ...formData, startTime: norm.startTime, endTime: norm.endTime });
                }}
                className="w-full px-3.5 py-3 text-xs font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-brand-600 bg-white text-neutral-950 shadow-2xs cursor-pointer"
              >
                {START_TIME_SLOTS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-brand-600" />
                <span>Hora Fin</span>
              </label>
              <select
                value={formData.endTime}
                onChange={(e) => setFormData({ ...formData, endTime: e.target.value })}
                className="w-full px-3.5 py-3 text-xs font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-brand-600 bg-white text-neutral-950 shadow-2xs cursor-pointer"
              >
                {TIME_SLOTS_08_20.filter((t) => t > (formData.startTime || '09:00')).map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* School / Center selection */}
          <div>
            <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <Building className="w-3.5 h-3.5 text-brand-600" />
              <span>Colegio / Sede de Referencia</span>
            </label>
            <select
              value={formData.schoolCode}
              onChange={(e) => {
                const code = e.target.value;
                if (code === 'ALL') {
                  setFormData({ ...formData, schoolCode: 'ALL', schoolName: 'Todos los Centros (Corporativo / Red)' });
                } else {
                  const sch = schools.find((s) => s.codigo === code);
                  setFormData({
                    ...formData,
                    schoolCode: code,
                    schoolName: sch ? `${sch.nombre} (${sch.ciudad})` : code,
                  });
                }
              }}
              className="w-full px-3.5 py-3 text-xs font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-brand-600 bg-white text-neutral-950 shadow-2xs cursor-pointer"
            >
              <option value="ALL">🌐 Todos los Centros (Corporativo / Red)</option>
              {schools.map((sch) => (
                <option key={sch.id} value={sch.codigo}>
                  {sch.codigo} · {sch.nombre} ({sch.ciudad})
                </option>
              ))}
            </select>
          </div>

          {/* Location Type & Details / Meet URL */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-brand-600" />
                <span>Modalidad</span>
              </label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'presencial', label: 'Presencial', icon: Building },
                  { id: 'videollamada', label: 'Videollamada', icon: Video },
                ].map((mod) => {
                  const isSel = formData.locationType === mod.id;
                  const Icon = mod.icon;
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() => setFormData({ ...formData, locationType: mod.id as any })}
                      className={`p-3 rounded-2xl border-2 text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                        isSel
                          ? 'border-brand-600 bg-brand-50/80 text-brand-950 shadow-xs'
                          : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
                      }`}
                    >
                      <Icon className={`w-4 h-4 ${isSel ? 'text-brand-600' : 'text-neutral-500'}`} />
                      <span>{mod.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {formData.locationType === 'presencial' ? (
              <div>
                <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2">
                  Ubicación / Despacho / Aula
                </label>
                <input
                  type="text"
                  autoComplete="off"
                  value={formData.locationDetails || ''}
                  onChange={(e) => setFormData({ ...formData, locationDetails: e.target.value })}
                  placeholder="Ej. Despacho de Dirección / Sala de Juntas 2"
                  className="w-full px-3.5 py-3 text-xs font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-brand-600 bg-white text-neutral-950 shadow-2xs"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <Video className="w-3.5 h-3.5 text-brand-600" />
                  <span>Enlace de Videollamada (Meet / Teams)</span>
                </label>
                <input
                  type="url"
                  autoComplete="off"
                  value={formData.meetUrl || ''}
                  onChange={(e) => setFormData({ ...formData, meetUrl: e.target.value })}
                  placeholder="https://meet.google.com/abc-defg-hij"
                  className="w-full px-3.5 py-3 text-xs font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-brand-600 bg-white text-neutral-950 shadow-2xs"
                />
              </div>
            )}
          </div>

          {/* Linking with Candidate or Vacancy */}
          <div className="p-4 rounded-2xl bg-neutral-100/80 border-2 border-neutral-200 space-y-3">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5 text-brand-600" />
                <span>Vincular con Candidato o Vacante</span>
              </label>
              <select
                value={formData.linkedType}
                onChange={(e) => {
                  const val = e.target.value as any;
                  setFormData({
                    ...formData,
                    linkedType: val,
                    linkedId: '',
                    linkedName: val === 'ninguno' || val === 'empleado' ? '' : formData.linkedName,
                  });
                }}
                className="px-3 py-1.5 rounded-xl border border-neutral-300 bg-white text-xs font-bold text-neutral-900 cursor-pointer"
              >
                <option value="ninguno">— Sin vínculo específico —</option>
                <option value="candidato">👤 Candidato / Aspirante</option>
                <option value="vacante">💼 Vacante Abierta</option>
                <option value="empleado">👥 Empleado / Docente</option>
              </select>
            </div>

            {formData.linkedType === 'candidato' && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-3" />
                    <input
                      type="text"
                      value={candidateSearch}
                      onChange={(e) => setCandidateSearch(e.target.value)}
                      placeholder="Buscar candidato por nombre, DNI o especialidad..."
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-neutral-300 bg-white text-xs font-bold text-neutral-900 focus:outline-none focus:border-brand-600"
                    />
                  </div>
                  {formData.linkedName && (
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, linkedId: '', linkedName: '' })}
                      className="px-3 py-2.5 rounded-xl bg-white border border-neutral-300 hover:bg-neutral-50 text-xs font-bold text-neutral-700 shrink-0 cursor-pointer"
                    >
                      Quitar vínculo
                    </button>
                  )}
                </div>

                <div className="p-3 rounded-xl bg-white border border-neutral-200 text-xs font-bold text-brand-900 flex items-center justify-between">
                  <span>Candidato seleccionado: <strong>{formData.linkedName || 'Ninguno seleccionado'}</strong></span>
                  {formData.linkedId && onOpenCandidateProfile && (
                    <button
                      type="button"
                      onClick={() => {
                        if (formData.linkedId) onOpenCandidateProfile(formData.linkedId);
                      }}
                      className="inline-flex items-center gap-1 text-brand-600 hover:text-brand-800 underline cursor-pointer"
                    >
                      <span>Ver ficha</span>
                      <ExternalLink className="w-3 h-3" />
                    </button>
                  )}
                </div>

                <div className="max-h-44 overflow-y-auto divide-y divide-neutral-100 bg-white rounded-xl border border-neutral-200">
                  {filteredCandidates.length === 0 ? (
                    <p className="p-3 text-center text-xs text-neutral-400 font-medium">No se encontraron aspirantes</p>
                  ) : (
                    filteredCandidates.map((cand) => {
                      const cName = cand.name;
                      const isSel = formData.linkedId === cand.id;
                      return (
                        <div
                          key={cand.id}
                          onClick={() => setFormData({ ...formData, linkedId: cand.id, linkedName: cName })}
                          className={`p-2.5 flex items-center justify-between cursor-pointer transition-colors ${
                            isSel ? 'bg-brand-50 font-bold text-brand-950' : 'hover:bg-neutral-50 text-neutral-800'
                          }`}
                        >
                          <div className="min-w-0 pr-2">
                            <span className="font-bold text-xs truncate block">{cName}</span>
                            <span className="text-2xs text-neutral-500 truncate block">
                              {cand.specialty || cand.department || 'Sin especialidad'} · {cand.email || '—'}
                            </span>
                          </div>
                          {isSel && <CheckCircle className="w-4 h-4 text-brand-600 shrink-0" />}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {formData.linkedType === 'vacante' && (
              <div className="space-y-2">
                <input
                  type="text"
                  value={vacancySearch}
                  onChange={(e) => setVacancySearch(e.target.value)}
                  placeholder="Buscar vacante por nº registro, puesto o colegio..."
                  className="w-full px-3 py-2.5 rounded-xl border border-neutral-300 bg-white text-xs font-bold text-neutral-900 focus:outline-none focus:border-brand-600"
                />
                <select
                  value={formData.linkedId}
                  onChange={(e) => {
                    const vId = e.target.value;
                    const vac = vacanciesRef.current.find((v) => v.id === vId);
                    setFormData({
                      ...formData,
                      linkedId: vId,
                      linkedName: vac ? `${vac.numRegistro} — ${vac.puestoVacante} (${vac.nombreColegio})` : '',
                    });
                  }}
                  className="w-full px-3 py-2.5 rounded-xl border border-neutral-300 bg-white text-xs font-bold text-neutral-900 cursor-pointer"
                >
                  <option value="">— Seleccionar vacante de la red —</option>
                  {filteredVacancies.map((vac) => (
                    <option key={vac.id} value={vac.id}>
                      {vac.numRegistro} · {vac.puestoVacante} ({vac.nombreColegio})
                    </option>
                  ))}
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
              <Users className="w-3.5 h-3.5 text-brand-600" />
              <span>
                Entrevistadores / Examinadores ({configuredExaminers.length})
              </span>
            </label>
            <div className="flex flex-wrap gap-2">
              {configuredExaminers.map((examinerName) => {
                const isSelected = formData.interviewers.includes(examinerName);
                return (
                  <button
                    key={examinerName}
                    type="button"
                    onClick={() => handleToggleInterviewer(examinerName)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 border ${
                      isSelected
                        ? 'bg-brand-600 text-white border-brand-600 shadow-xs'
                        : 'bg-white text-neutral-700 border-neutral-200 hover:border-brand-300'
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
                <CheckCircle className="w-3.5 h-3.5 text-brand-600" />
                <span>Estado del Evento</span>
              </label>
              <select
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value as CalendarEvent['status'] })}
                className="w-full px-3.5 py-3 text-xs font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-brand-600 bg-white text-neutral-950 shadow-2xs"
              >
                <option value="pendiente">Pendiente</option>
                <option value="completado">Completado</option>
                <option value="cancelado">Cancelado</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Bell className="w-3.5 h-3.5 text-brand-600" />
                <span>Recordatorio</span>
              </label>
              <select
                value={formData.reminder}
                onChange={(e) => setFormData({ ...formData, reminder: e.target.value as any })}
                className="w-full px-3.5 py-3 text-xs font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-brand-600 bg-white text-neutral-950 shadow-2xs"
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
                <Paperclip className="w-3.5 h-3.5 text-brand-600" />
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

          {/* Opciones de Notificación por Correo al Candidato / Entrevistador */}
          <div className="p-4 rounded-2xl bg-brand-50/70 border-2 border-brand-200/80 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-brand-600 text-white flex items-center justify-center font-bold shrink-0">
                  <Mail className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs sm:text-sm font-black text-brand-950">
                    Notificación de Convocatoria por Correo Electrónico
                  </h4>
                  <p className="text-2xs text-brand-800">
                    {formData.linkedType === 'candidato' && formData.linkedName
                      ? recipientEmail
                        ? `Al guardar se abrirá Gmail (${REMITENTE_CONVOCATORIAS}) con la convocatoria para ${formData.linkedName} (${recipientEmail}), lista para enviar`
                        : `${formData.linkedName} no tiene un correo válido en su ficha`
                      : 'Vincule un candidato para preparar el correo con la fecha, la hora y el lugar de la cita'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setEmailPreviewOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-brand-100 text-brand-900 border border-brand-300 text-xs font-bold transition-colors cursor-pointer shadow-2xs"
                title="Previsualizar correo de convocatoria"
              >
                <span>Ver plantilla de correo</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
              {[
                { id: 'automatico', title: 'Abrir correo al guardar', desc: `Al guardar se abre Gmail con la cuenta ${REMITENTE_CONVOCATORIAS} y la convocatoria escrita; solo tiene que pulsar Enviar` },
                { id: 'manual', title: 'Revisar antes de enviar', desc: 'Guarda la cita; el correo se abre desde «Ver plantilla de correo»' },
                { id: 'sin_correo', title: 'Solo registrar cita', desc: 'No enviar correo en este momento' },
              ].map((opt) => {
                const isSelected = emailNotificationMode === opt.id;
                return (
                  <div
                    key={opt.id}
                    onClick={() => setEmailNotificationMode(opt.id as any)}
                    className={`p-3 rounded-xl border-2 cursor-pointer transition ${
                      isSelected
                        ? 'border-brand-600 bg-white text-brand-950 shadow-xs ring-1 ring-brand-500/20'
                        : 'border-brand-200/60 bg-brand-50/40 text-brand-900 hover:bg-brand-50'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold text-xs">{opt.title}</span>
                      {isSelected && <CheckCircle className="w-3.5 h-3.5 text-brand-600 shrink-0" />}
                    </div>
                    <span className="text-2xs text-neutral-600 block leading-relaxed">{opt.desc}</span>
                  </div>
                );
              })}
            </div>

            {emailNotificationSent && (
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-bold flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Texto de la convocatoria copiado. Péguelo en un correo nuevo para enviarlo.</span>
              </div>
            )}
          </div>

          {/* Modal de Vista Previa de Plantilla de Correo */}
          {emailPreviewOpen && (
            <div className="fixed inset-0 z-60 bg-neutral-950/60 flex items-center justify-center p-4 overflow-y-auto">
              <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border-2 border-neutral-200 space-y-4 animate-in fade-in zoom-in-95 duration-150">
                <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-brand-100 text-brand-700 flex items-center justify-center font-bold">
                      <Mail className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="text-2xs font-black uppercase text-brand-700">{FUNDACION_NOMBRE}</span>
                      <h3 className="text-base font-black text-neutral-950">Vista Previa · Convocatoria Oficial</h3>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEmailPreviewOpen(false)}
                    className="p-1.5 text-neutral-400 hover:text-neutral-900 rounded-lg cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 space-y-3 text-xs text-neutral-800">
                  <div>
                    <strong className="text-neutral-500 block text-2xs uppercase">Asunto:</strong>
                    <span className="font-bold text-neutral-950">
                      {buildConvocatoriaEmail(formData).subject}
                    </span>
                  </div>
                  <div>
                    <strong className="text-neutral-500 block text-2xs uppercase">Remitente:</strong>
                    <span className="font-mono text-neutral-900">{REMITENTE_CONVOCATORIAS}</span>
                  </div>
                  <div>
                    <strong className="text-neutral-500 block text-2xs uppercase">Destinatario:</strong>
                    <span className="font-mono text-neutral-900">
                      {recipientEmail
                        ? `${formData.linkedName || 'Candidato'} <${recipientEmail}>`
                        : 'Sin correo: vincule un candidato con correo en su ficha'}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-neutral-200 space-y-2 text-neutral-700 leading-relaxed">
                    <p>Estimado/a aspirante,</p>
                    <p>
                      Nos ponemos en contacto desde <strong>{FUNDACION_NOMBRE}</strong> para convocarle oficialmente al proceso de selección del curso 2026/27.
                    </p>
                    <div className="p-3 rounded-xl bg-white border border-neutral-200 space-y-1 font-medium">
                      <p>📅 <strong>Fecha:</strong> {formData.date ? formData.date.split('-').reverse().join('/') : ''}</p>
                      <p>⏰ <strong>Hora:</strong> {formData.startTime} a {formData.endTime} (Hora peninsular)</p>
                      <p>📍 <strong>Lugar / Centro:</strong> {formData.schoolName} {formData.locationDetails ? `(${formData.locationDetails})` : ''}</p>
                      {formData.meetUrl && <p>💻 <strong>Videollamada:</strong> <a href={formData.meetUrl} target="_blank" rel="noreferrer" className="text-brand-600 underline">{formData.meetUrl}</a></p>}
                    </div>
                    {formData.notes && <p><strong>Instrucciones:</strong> {formData.notes}</p>}
                    <p className="text-2xs text-neutral-500 pt-1">
                      Por favor, confirme su asistencia respondiendo a este mensaje. Atentamente, Departamento de Selección · {FUNDACION_NOMBRE}.
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      const { subject, body } = buildConvocatoriaEmail(formData);
                      navigator.clipboard?.writeText(`Asunto: ${subject}\n\n${body}`);
                      setEmailNotificationSent(true);
                      setEmailPreviewOpen(false);
                    }}
                    className="px-4 py-2 rounded-xl bg-brand-50 hover:bg-brand-100 text-brand-900 border border-brand-200 text-xs font-bold transition-colors cursor-pointer"
                  >
                    Copiar texto del correo
                  </button>
                  <button
                    type="button"
                    disabled={!recipientEmail}
                    onClick={() => {
                      openConvocatoriaInMailClient(formData);
                      setEmailPreviewOpen(false);
                    }}
                    className="px-5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    Abrir en Gmail
                  </button>
                </div>
              </div>
            </div>
          )}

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
              className="w-full px-4 py-3 text-xs sm:text-sm font-medium rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-brand-600 bg-white text-neutral-950 shadow-2xs placeholder:text-neutral-400"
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
              className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs sm:text-sm font-black transition shadow-md shadow-brand-600/30 active:scale-98 cursor-pointer"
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
