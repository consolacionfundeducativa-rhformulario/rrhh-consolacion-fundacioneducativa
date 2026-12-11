import React, { useMemo, useState } from 'react';
import {
  Bell,
  BellRing,
  Calendar,
  ChevronRight,
  Clock,
  ExternalLink,
  UserCheck,
  X,
  CheckCircle,
} from 'lucide-react';
import { CalendarEvent, Candidate, CandidateDetailed } from '../../types';
import {
  buildUnifiedReminders,
  getMadridNowParts,
  UnifiedReminderItem,
} from '../../utils/calendarReminders';

interface RemindersDrawerModalProps {
  isOpen: boolean;
  onClose: () => void;
  calendarEvents: CalendarEvent[];
  candidates: Candidate[];
  candidateDetailedMap: Record<string, CandidateDetailed>;
  onOpenCalendar: () => void;
  onEditEvent: (event: CalendarEvent) => void;
  onOpenCandidateProfile: (candidateId: string, tabId?: 1 | 2 | 3 | 4 | 5 | 6) => void;
  onEnableBrowserNotifications?: () => Promise<NotificationPermission | 'unsupported'>;
  browserNotificationPermission?: NotificationPermission | 'unsupported';
}

export const RemindersDrawerModal: React.FC<RemindersDrawerModalProps> = ({
  isOpen,
  onClose,
  calendarEvents,
  candidates,
  candidateDetailedMap,
  onOpenCalendar,
  onEditEvent,
  onOpenCandidateProfile,
  onEnableBrowserNotifications,
  browserNotificationPermission = 'default',
}) => {
  const [filterTab, setFilterTab] = useState<'activos' | 'todos'>('activos');
  const [notifFeedback, setNotifFeedback] = useState<string | null>(null);

  const nowParts = useMemo(() => getMadridNowParts(), [isOpen]);

  const allReminders = useMemo(
    () =>
      isOpen
        ? buildUnifiedReminders(calendarEvents, candidates, candidateDetailedMap, nowParts)
        : [],
    [isOpen, calendarEvents, candidates, candidateDetailedMap, nowParts]
  );

  if (!isOpen) return null;

  const displayed: UnifiedReminderItem[] =
    filterTab === 'activos' ? allReminders.filter((r) => r.isDueNow) : allReminders;

  const activeCount = allReminders.filter((r) => r.isDueNow).length;

  const handleRequestBrowserNotifs = async () => {
    if (!onEnableBrowserNotifications) return;
    const perm = await onEnableBrowserNotifications();
    if (perm === 'granted') {
      setNotifFeedback('Avisos del navegador activados.');
    } else if (perm === 'denied') {
      setNotifFeedback('Permiso bloqueado en el navegador. Actívalo desde el icono de candado de la barra de direcciones.');
    } else if (perm === 'unsupported') {
      setNotifFeedback('Este navegador no admite notificaciones de escritorio.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-neutral-950/55 backdrop-blur-xs flex justify-end"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white h-full shadow-2xl border-l border-neutral-200 flex flex-col animate-in slide-in-from-right duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-neutral-200 flex items-center justify-between gap-3 bg-neutral-50 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-brand-600 text-white flex items-center justify-center shrink-0">
              <BellRing className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-lg font-bold text-neutral-950 truncate">
                Notificaciones y Recordatorios
              </h3>
              <p className="text-xs text-neutral-500">
                Citas en ventana de aviso, eventos de hoy y alertas de candidatos
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 text-neutral-400 hover:text-neutral-900 rounded-xl hover:bg-neutral-200/70 transition-colors cursor-pointer shrink-0"
            aria-label="Cerrar recordatorios"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Location hint & Browser Notification Permission */}
        <div className="px-6 py-3.5 bg-brand-50/70 border-b border-brand-100 flex flex-col gap-2.5 shrink-0">
          <p className="text-xs text-brand-950 leading-relaxed">
            Los avisos también aparecen en <strong>Calendario → Notificaciones y Alertas</strong> y en los avisos de la ventana cuando llega la hora de cada recordatorio ({activeCount} activos ahora · {allReminders.length} próximos).
          </p>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 p-1 bg-white rounded-lg border border-brand-200">
              <button
                type="button"
                onClick={() => setFilterTab('activos')}
                className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  filterTab === 'activos'
                    ? 'bg-brand-600 text-white'
                    : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                Activos hoy ({activeCount})
              </button>
              <button
                type="button"
                onClick={() => setFilterTab('todos')}
                className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  filterTab === 'todos'
                    ? 'bg-brand-600 text-white'
                    : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                Próximos 15 días ({allReminders.length})
              </button>
            </div>

            {browserNotificationPermission !== 'unsupported' &&
              browserNotificationPermission !== 'granted' && (
                <button
                  type="button"
                  onClick={handleRequestBrowserNotifs}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-neutral-50 border border-brand-300 text-brand-800 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Bell className="w-3.5 h-3.5" />
                  <span>Activar avisos PC</span>
                </button>
              )}

            {browserNotificationPermission === 'granted' && (
              <span className="text-[11px] font-semibold text-emerald-700 inline-flex items-center gap-1">
                <CheckCircle className="w-3.5 h-3.5" />
                <span>Avisos PC activos</span>
              </span>
            )}
          </div>

          {notifFeedback && (
            <p className="text-[11px] font-semibold text-brand-900">{notifFeedback}</p>
          )}
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {displayed.length === 0 ? (
            <div className="py-14 text-center space-y-2 text-neutral-500">
              <Calendar className="w-10 h-10 text-neutral-300 mx-auto" />
              <p className="text-sm font-bold text-neutral-800">
                No hay recordatorios pendientes en esta vista
              </p>
              <p className="text-xs max-w-xs mx-auto">
                Cuando programes entrevistas o reuniones con recordatorio (15m, 1h, 24h o 48h), aparecerán aquí automáticamente.
              </p>
            </div>
          ) : (
            displayed.map((item) => (
              <div
                key={item.id}
                className={`p-4 rounded-2xl border transition-colors space-y-2.5 ${
                  item.isDueNow
                    ? 'bg-amber-50/60 border-amber-300'
                    : 'bg-white border-neutral-200 hover:border-brand-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-neutral-700">
                    <Clock className="w-3.5 h-3.5 text-brand-600 shrink-0" />
                    <span className="font-mono tabular-nums">{item.date}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.reminderLabel}</span>
                  </span>
                  {item.isDueNow && (
                    <span className="text-[11px] font-bold text-amber-900">
                      Aviso activo
                    </span>
                  )}
                </div>

                <div>
                  <h4 className="text-sm font-bold text-neutral-950">{item.title}</h4>
                  <p className="text-xs text-neutral-600 mt-0.5">{item.subtitle}</p>
                </div>

                <div className="pt-2 border-t border-black/5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-3">
                    {item.event && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onEditEvent(item.event!);
                        }}
                        className="font-bold text-brand-700 hover:text-brand-900 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <span>Ver / editar evento</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    )}

                    {item.linkedCandidateId && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenCandidateProfile(
                            item.linkedCandidateId!,
                            item.kind === 'candidate_next_course' ? 6 : undefined
                          );
                        }}
                        className="font-bold text-emerald-700 hover:text-emerald-900 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>Abrir ficha</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-neutral-200 bg-neutral-50 flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenCalendar();
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold transition-colors cursor-pointer"
          >
            <Calendar className="w-4 h-4" />
            <span>Ir al Calendario completo</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-100 text-neutral-700 text-xs font-bold transition-colors cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
