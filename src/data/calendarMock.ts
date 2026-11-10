import { CalendarEvent, CalendarEventType, CalendarAlert } from '../types';

export interface CalendarCategoryConfig {
  id: CalendarEventType;
  label: string;
  description: string;
  colorName: string;
  bgBadge: string;
  textBadge: string;
  borderBadge: string;
  dotColor: string;
  calendarBarColor: string;
  iconBg: string;
}

export const CALENDAR_CATEGORIES: CalendarCategoryConfig[] = [
  {
    id: 'entrevistas',
    label: 'Entrevistas y Selección',
    description: 'Entrevistas a candidatos, pruebas didácticas, tribunales y comités de selección.',
    colorName: 'Azul',
    bgBadge: 'bg-blue-100',
    textBadge: 'text-blue-900',
    borderBadge: 'border-blue-300',
    dotColor: 'bg-blue-600',
    calendarBarColor: 'bg-blue-600 text-white hover:bg-blue-700',
    iconBg: 'bg-blue-100 text-blue-700'
  },
  {
    id: 'contratos',
    label: 'Vencimiento de Contratos',
    description: 'Finalización de contratos temporales, fin de sustituciones por IT, bajas y excedencias.',
    colorName: 'Rojo / Alerta',
    bgBadge: 'bg-rose-100',
    textBadge: 'text-rose-900',
    borderBadge: 'border-rose-300',
    dotColor: 'bg-rose-600',
    calendarBarColor: 'bg-rose-600 text-white hover:bg-rose-700',
    iconBg: 'bg-rose-100 text-rose-700'
  },
  {
    id: 'prueba',
    label: 'Periodos de Prueba',
    description: 'Cierre de período de prueba de docentes recién incorporados y personal de nuevo ingreso.',
    colorName: 'Naranja',
    bgBadge: 'bg-amber-100',
    textBadge: 'text-amber-900',
    borderBadge: 'border-amber-300',
    dotColor: 'bg-amber-600',
    calendarBarColor: 'bg-amber-500 text-neutral-950 font-bold hover:bg-amber-600',
    iconBg: 'bg-amber-100 text-amber-800'
  },
  {
    id: 'vacantes',
    label: 'Hitos de Vacantes',
    description: 'Fecha límite de recepción de CVs, publicación en portales y cierre de convocatorias.',
    colorName: 'Verde',
    bgBadge: 'bg-emerald-100',
    textBadge: 'text-emerald-900',
    borderBadge: 'border-emerald-300',
    dotColor: 'bg-emerald-600',
    calendarBarColor: 'bg-emerald-600 text-white hover:bg-emerald-700',
    iconBg: 'bg-emerald-100 text-emerald-800'
  },
  {
    id: 'onboarding',
    label: 'Onboarding y Seguimiento',
    description: 'Reuniones de acogida, entrega de informes de tutoría y evaluaciones de continuidad.',
    colorName: 'Morado',
    bgBadge: 'bg-purple-100',
    textBadge: 'text-purple-900',
    borderBadge: 'border-purple-300',
    dotColor: 'bg-purple-600',
    calendarBarColor: 'bg-purple-600 text-white hover:bg-purple-700',
    iconBg: 'bg-purple-100 text-purple-800'
  },
  {
    id: 'ausencias',
    label: 'Ausencias y Reincorporaciones',
    description: 'Altas y bajas médicas planificadas, retornos de excedencias y licencias retribuidas.',
    colorName: 'Amarillo',
    bgBadge: 'bg-yellow-100',
    textBadge: 'text-yellow-950',
    borderBadge: 'border-yellow-300',
    dotColor: 'bg-yellow-500',
    calendarBarColor: 'bg-yellow-500 text-neutral-950 font-bold hover:bg-yellow-600',
    iconBg: 'bg-yellow-100 text-yellow-800'
  }
];

export const INITIAL_CALENDAR_EVENTS: CalendarEvent[] = [];

export const INITIAL_ALERTS: CalendarAlert[] = [];
