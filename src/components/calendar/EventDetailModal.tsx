import React, { useState, useEffect } from 'react';
import {
  X,
  Calendar,
  Clock,
  MapPin,
  Video,
  Users,
  Bell,
  FileText,
  Trash2,
  Save,
  CheckCircle,
  ExternalLink,
  Briefcase,
  UserCheck,
  Building,
  Paperclip,
  Share2,
  CalendarPlus,
  Sparkles
} from 'lucide-react';
import { CalendarEvent, CalendarEventType, ThemeConfig, Candidate, VacancyItem } from '../../types';
import { CALENDAR_CATEGORIES } from '../../data/calendarMock';
import { SchoolRecord } from '../../data/settingsMock';
import {
  getConfiguredExaminadores,
  getSchoolsSettings,
  resolveSchoolRecord,
} from '../../utils/fundacionStorage';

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

export const EventDetailModal: React.FC<EventDetailModalProps> = ({
  isOpen,
  onClose,
  onSave,
  onDelete,
  eventToEdit,
  defaultDate = '2026-10-01',
  theme,
  candidates,
  vacancies,
}) => {
  const [schools, setSchools] = useState<SchoolRecord[]>(() =>
    [...getSchoolsSettings()].sort((a, b) => (a.codigo || '').localeCompare(b.codigo || '', undefined, { numeric: true }))
  );

  const [configuredExaminers, setConfiguredExaminers] = useState<string[]>(() =>
    getConfiguredExaminadores()
  );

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
    date: defaultDate,
    startTime: '10:00',
    endTime: '11:00',
    allDay: false,
    schoolCode: initialDefaultSchool?.codigo || '09',
    schoolName: initialDefaultSchool
      ? `${initialDefaultSchool.nombre} (${initialDefaultSchool.ciudad})`
      : 'Colegio Ntra. Sra. Consolación-Madrid (Madrid)',
    locationType: 'presencial',
    locationDetails: 'Despacho Dirección Pedagógica',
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

  const [notificationSent, setNotificationSent] = useState(false);

  useEffect(() => {
    const currentSchools = [...getSchoolsSettings()].sort((a, b) =>
      (a.codigo || '').localeCompare(b.codigo || '', undefined, { numeric: true })
    );
    const currentExaminers = getConfiguredExaminadores();
    const fallbackSchool = resolveSchoolRecord('09', 'Madrid', currentSchools) || currentSchools[0];

    if (eventToEdit) {
      const matched =
        eventToEdit.schoolCode === 'ALL'
          ? undefined
          : resolveSchoolRecord(eventToEdit.schoolCode, eventToEdit.schoolName, currentSchools);
      setFormData({
        ...eventToEdit,
        schoolCode: matched ? matched.codigo : eventToEdit.schoolCode,
        schoolName: matched ? `${matched.nombre} (${matched.ciudad})` : eventToEdit.schoolName,
      });
    } else {
      setFormData({
        id: `evt-${Date.now()}`,
        title: '',
        category: 'entrevistas',
        date: defaultDate,
        startTime: '10:00',
        endTime: '11:00',
        allDay: false,
        schoolCode: fallbackSchool?.codigo || '09',
        schoolName: fallbackSchool
          ? `${fallbackSchool.nombre} (${fallbackSchool.ciudad})`
          : 'Colegio Ntra. Sra. Consolación-Madrid (Madrid)',
        locationType: 'presencial',
        locationDetails: 'Despacho Dirección Pedagógica',
        meetUrl: '',
        linkedType: 'candidato',
        linkedId: candidates[0]?.id || '',
        linkedName: candidates[0]?.name || '',
        interviewers: currentExaminers.length > 0 ? [currentExaminers[0]] : [],
        reminder: '15m',
        hasAttachments: false,
        attachmentName: '',
        notes: '',
        status: 'pendiente'
      });
    }
  }, [eventToEdit, defaultDate, isOpen, candidates]);

  if (!isOpen) return null;

  const currentCategory = CALENDAR_CATEGORIES.find((c) => c.id === formData.category) || CALENDAR_CATEGORIES[0];

  const handleSchoolChange = (code: string) => {
    const found = schools.find((c) => c.codigo === code);
    setFormData({
      ...formData,
      schoolCode: code,
      schoolName: found ? `${found.nombre} (${found.ciudad})` : 'Colegios Consolación'
    });
  };

  const handleLinkTypeChange = (type: 'candidato' | 'vacante' | 'empleado' | 'ninguno') => {
    if (type === 'candidato') {
      const cand = candidates[0];
      setFormData({
        ...formData,
        linkedType: 'candidato',
        linkedId: cand ? cand.id : '',
        linkedName: cand ? cand.name : ''
      });
    } else if (type === 'vacante') {
      const vac = vacancies[0];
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
      alert('Por favor, introduce el Título del Evento o Asunto.');
      return;
    }
    onSave(formData);
    onClose();
  };

  const handleSyncToGoogle = () => {
    setNotificationSent(true);
    setTimeout(() => setNotificationSent(false), 3000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-neutral-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-3xl w-full my-6 shadow-2xl border-2 border-neutral-200 animate-in fade-in zoom-in-95 duration-200 max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header with Category Color bar */}
        <div className={`px-6 py-5 border-b flex items-center justify-between shrink-0 bg-neutral-50`}>
          <div className="flex items-center gap-3.5">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center font-bold text-lg shadow-xs ${currentCategory.iconBg}`}>
              <Calendar className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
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
            <button
              type="button"
              onClick={handleSyncToGoogle}
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-neutral-300 hover:bg-neutral-100 text-neutral-700 text-xs font-bold transition-colors cursor-pointer"
              title="Sincronizar con Google Calendar / Outlook"
            >
              <CalendarPlus className="w-4 h-4 text-blue-600" />
              <span>Sincronizar</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 text-neutral-400 hover:text-neutral-900 rounded-xl hover:bg-neutral-100 transition-colors cursor-pointer"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        {notificationSent && (
          <div className="bg-blue-100 text-blue-900 px-6 py-2.5 text-xs font-bold flex items-center justify-between border-b border-blue-200">
            <span className="flex items-center gap-1.5">
              <CheckCircle className="w-4 h-4 text-blue-600" />
              Evento programado para sincronización con Google Calendar y Outlook de los convocados.
            </span>
          </div>
        )}

        {/* Scrollable Form Body */}
        <form
          id="event-form"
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
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              placeholder="Ej. Entrevista didáctica - Dra. Elena Ramos (Matemáticas Bachillerato)"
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

          {/* Fecha, Horas y Todo el día */}
          <div className="p-5 rounded-2xl bg-white border-2 border-neutral-200/90 space-y-4 shadow-2xs">
            <div className="flex items-center justify-between pb-2 border-b border-neutral-100">
              <span className="text-xs font-black text-neutral-800 uppercase tracking-wider flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-blue-600" />
                <span>Horario y Programación</span>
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

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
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
                    <input
                      type="time"
                      value={formData.startTime || '10:00'}
                      onChange={(e) => setFormData({ ...formData, startTime: e.target.value })}
                      className="w-full px-3 py-2.5 text-sm font-mono font-bold rounded-xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 bg-white text-neutral-950"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-neutral-700 mb-1.5">
                      Hora Fin
                    </label>
                    <input
                      type="time"
                      value={formData.endTime || '11:00'}
                      onChange={(e) => setFormData({ ...formData, endTime: e.target.value })}
                      className="w-full px-3 py-2.5 text-sm font-mono font-bold rounded-xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 bg-white text-neutral-950"
                    />
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Colegio de adscripción */}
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
                  value={formData.locationDetails}
                  onChange={(e) => setFormData({ ...formData, locationDetails: e.target.value })}
                  placeholder="Aula 104 / Despacho Dirección"
                  className="w-1/2 px-3 py-3 text-xs font-semibold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 bg-white text-neutral-950 shadow-2xs"
                />
              </div>
            </div>
          </div>

          {/* Enlace Meet si es videollamada */}
          {formData.locationType === 'videollamada' && (
            <div className="p-4 rounded-2xl bg-blue-50/70 border-2 border-blue-200 flex items-center gap-3">
              <Video className="w-5 h-5 text-blue-600 shrink-0" />
              <input
                type="url"
                value={formData.meetUrl || ''}
                onChange={(e) => setFormData({ ...formData, meetUrl: e.target.value })}
                placeholder="https://meet.google.com/abc-defg-hij o enlace de Teams"
                className="w-full px-3 py-2 text-xs font-mono font-semibold rounded-xl border border-blue-300 focus:outline-none focus:border-blue-600 bg-white text-neutral-950"
              />
            </div>
          )}

          {/* Vinculación opcional: Candidato, Vacante, Empleado */}
          <div className="p-5 rounded-2xl bg-white border-2 border-neutral-200/90 space-y-3.5 shadow-2xs">
            <span className="text-xs font-black text-neutral-800 uppercase tracking-wider block">
              Vinculación Opcional del Evento
            </span>
            <div className="flex gap-2">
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
              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">
                  Seleccionar Candidato Postulante:
                </label>
                <select
                  value={formData.linkedId}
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
                  {candidates.map((cand) => (
                    <option key={cand.id} value={cand.id}>
                      {cand.name} — {cand.specialty} ({cand.education})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {formData.linkedType === 'vacante' && (
              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">
                  Seleccionar Vacante Oficial:
                </label>
                <select
                  value={formData.linkedId}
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
                  {vacancies.map((vac) => (
                    <option key={vac.id} value={vac.id}>
                      {vac.numRegistro} · {vac.puestoVacante} ({vac.nombreColegio.split('(')[1]?.replace(')', '') || vac.codigoColegio})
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
                  value={formData.linkedName || ''}
                  onChange={(e) => setFormData({ ...formData, linkedName: e.target.value })}
                  placeholder="Ej. Dña. Patricia Soler (Dpto. Primaria)"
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

          {/* Recordatorio / Notificación automática */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Bell className="w-3.5 h-3.5 text-blue-600" />
                <span>Recordatorio / Notificación Automática</span>
              </label>
              <select
                value={formData.reminder}
                onChange={(e) => setFormData({ ...formData, reminder: e.target.value as any })}
                className="w-full px-3.5 py-3 text-xs font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 bg-white text-neutral-950 shadow-2xs"
              >
                <option value="15m">15 minutos antes (Email + Notificación app)</option>
                <option value="1h">1 hora antes</option>
                <option value="24h">24 horas antes (1 día previo)</option>
                <option value="48h">48 horas antes (2 días previos)</option>
                <option value="none">Sin recordatorio</option>
              </select>
            </div>

            {/* Documentos adjuntos */}
            <div>
              <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Paperclip className="w-3.5 h-3.5 text-blue-600" />
                <span>Documentación Adjunta (PDF / Baremo)</span>
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={formData.attachmentName || ''}
                  onChange={(e) => setFormData({ ...formData, attachmentName: e.target.value, hasAttachments: !!e.target.value })}
                  placeholder="Ej. Baremo_Fisica_EvAU.pdf"
                  className="w-full px-3 py-3 text-xs font-semibold rounded-2xl border-2 border-neutral-200 bg-white text-neutral-900 shadow-2xs"
                />
              </div>
            </div>
          </div>

          {/* Notas u Observaciones */}
          <div>
            <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2">
              Notas u Observaciones Adicionales
            </label>
            <textarea
              rows={3}
              value={formData.notes || ''}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder="Instrucciones para los miembros del tribunal, temas pedagógicos a evaluar, enlace de presentación..."
              className="w-full px-4 py-3 text-xs sm:text-sm font-medium rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 bg-white text-neutral-950 shadow-2xs placeholder:text-neutral-400"
            />
          </div>
        </form>

        {/* Footer */}
        <div className="px-6 py-4.5 bg-neutral-100 border-t-2 border-neutral-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div>
            {eventToEdit && onDelete && (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('¿Seguro que deseas eliminar este evento del calendario?')) {
                    onDelete(eventToEdit.id);
                    onClose();
                  }
                }}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-rose-600 hover:bg-rose-50 text-xs font-bold transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>Eliminar Evento</span>
              </button>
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
              type="button"
              onClick={(e) => handleSubmit(e as any)}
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
