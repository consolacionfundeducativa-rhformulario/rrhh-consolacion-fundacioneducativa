import { CalendarEvent, Candidate, VacancyItem } from '../types';
import { SchoolRecord } from '../data/settingsMock';

/**
 * Correo de convocatoria a entrevista (texto de RRHH). Se personaliza con el nombre del
 * candidato, el puesto, el día, la hora y el lugar; si la entrevista es por videollamada,
 * el lugar y el mapa se sustituyen por el enlace de la reunión.
 */

export const FUNDACION_NOMBRE = 'Consolación Fundación Educativa';
export const REMITENTE_CONVOCATORIAS = 'recursoshumanos@colegiosconsolacion.com';
export const TELEFONO_RRHH = '614 449 481';
export const FIRMA_RRHH = 'Ester Aguilar Viciano';
const DURACION_POR_DEFECTO = '30-45';

const LOWER_WORDS = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'e', 'i']);

/** "MARÍA JOSÉ CONDOMINA RAMÓN" → "María José Condomina Ramón". */
export function toPersonName(raw: string): string {
  const clean = (raw || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  return clean
    .toLocaleLowerCase('es-ES')
    .split(' ')
    .map((word, i) =>
      i > 0 && LOWER_WORDS.has(word)
        ? word
        : word
            .split('-')
            .map((part) => part.charAt(0).toLocaleUpperCase('es-ES') + part.slice(1))
            .join('-')
    )
    .join(' ');
}

function parseIsoDate(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12);
}

/** "2026-12-18" → "viernes, 18 de diciembre de 2026". */
export function formatLongDate(iso: string, withYear = true): string {
  const d = parseIsoDate(iso);
  if (!d) return iso || '';
  const text = new Intl.DateTimeFormat('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    ...(withYear ? { year: 'numeric' } : {}),
  }).format(d);
  return text;
}

/** Día anterior a la entrevista, para la fecha límite de confirmación. */
export function previousDayIso(iso: string): string {
  const d = parseIsoDate(iso);
  if (!d) return '';
  d.setDate(d.getDate() - 1);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function minutesBetween(start?: string, end?: string): number | null {
  const toMin = (t?: string) => {
    const m = /^(\d{1,2}):(\d{2})/.exec(t || '');
    return m ? Number(m[1]) * 60 + Number(m[2]) : null;
  };
  const a = toMin(start);
  const b = toMin(end);
  if (a === null || b === null || b <= a) return null;
  return b - a;
}

function joinNames(names: string[]): string {
  const list = names.map((n) => n.trim()).filter(Boolean);
  if (list.length <= 1) return list[0] || '';
  return `${list.slice(0, -1).join(', ')} y ${list[list.length - 1]}`;
}

/**
 * Puesto al que se convoca: el de la vacante vinculada o, si el evento es de un candidato,
 * el de la vacante a la que está asignado (mejor la del mismo colegio), o su especialidad.
 */
export function guessPositionName(
  event: Pick<CalendarEvent, 'linkedType' | 'linkedId' | 'schoolCode'>,
  vacancies: VacancyItem[],
  _candidate?: Candidate
): string {
  if (event.linkedType === 'vacante') {
    const vac = vacancies.find((v) => v.id === event.linkedId);
    return vac?.puestoVacante?.trim() || '';
  }
  if (event.linkedType === 'candidato' && event.linkedId) {
    const assigned = vacancies.filter((v) => (v.candidateIds || []).includes(event.linkedId!));
    const best =
      assigned.find((v) => v.codigoColegio === event.schoolCode && v.estadoProceso !== 'Cerrada') ||
      assigned.find((v) => v.estadoProceso !== 'Cerrada') ||
      assigned[0];
    // La especialidad del candidato es su titulación, no un puesto: sin vacante se deja vacío
    // para que RRHH lo escriba en la cita.
    return best?.puestoVacante?.trim() || '';
  }
  return '';
}

export interface InterviewEmailInput {
  event: CalendarEvent;
  candidateName: string;
  positionName: string;
  school?: SchoolRecord;
}

/** Enlace corto y legible: https://maps.google.com/?q=Artana+1+12520+Nules+Castellon */
export function googleMapsUrl(address: string): string {
  const q = address
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9ñÑ]+/g, ' ')
    .trim()
    .replace(/ñ/g, 'n')
    .replace(/Ñ/g, 'N')
    .split(/\s+/)
    .join('+');
  return `https://maps.google.com/?q=${q}`;
}

/** Nombre de quien entrevista, sin las siglas mal escritas de la lista («RHH» → «RRHH»). */
function cleanInterviewer(name: string): string {
  return name.replace(/\(\s*R\.?H\.?H\.?\s*\)/i, '(RRHH)').replace(/\s+/g, ' ').trim();
}

/** Entre dos grafías del mismo nombre, la que conserva las tildes. */
export function bestNameSpelling(...names: (string | undefined)[]): string {
  const list = names.map((n) => (n || '').trim()).filter(Boolean);
  const accents = (n: string) => (n.match(/[áéíóúüñÁÉÍÓÚÜÑàèòÀÈÒçÇ]/g) || []).length;
  return list.sort((a, b) => accents(b) - accents(a))[0] || '';
}

export function buildInterviewEmail({ event, candidateName, positionName, school }: InterviewEmailInput) {
  const nombre = toPersonName(candidateName) || 'candidato/a';
  const puesto = positionName.trim() || '[indique el puesto]';
  const online = event.locationType === 'videollamada';
  const atiende = joinNames((event.interviewers || []).map(cleanInterviewer)) || 'el equipo de Recursos Humanos';
  const minutos = minutesBetween(event.startTime, event.endTime);
  const duracion = minutos ? String(minutos) : DURACION_POR_DEFECTO;
  const limite = previousDayIso(event.date);

  const tidy = (t?: string) => (t || '').replace(/\s+,/g, ',').replace(/,(?=\S)/g, ', ').replace(/\s+/g, ' ').trim();
  // «Colegio Ntra. Sra. Consolación-Nules» → «Colegio Consolación Nules».
  const centro = tidy(school?.nombre || event.schoolName)
    .replace(/Ntra\.?\s*Sra\.?\s*/i, '')
    .replace(/\s*-\s*/g, ' ');
  const direccion = tidy(school?.direccion);
  const lugar = [centro, direccion, event.locationDetails?.trim()].filter(Boolean).join(', ');

  const subject = ['Convocatoria de entrevista', positionName.trim(), FUNDACION_NOMBRE].filter(Boolean).join(' · ');

  const lines: string[] = [
    `Estimado/a ${nombre}:`,
    '',
    `En primer lugar, queremos agradecerte tu interés en formar parte de ${FUNDACION_NOMBRE} y el tiempo dedicado a tu candidatura para el puesto de ${puesto}.`,
    '',
    `Tras revisar tu perfil, nos gustaría invitarte a una entrevista ${online ? 'por videollamada' : 'personal'} con nuestro equipo. Los detalles son los siguientes:`,
    '',
    `📅 Día: ${formatLongDate(event.date)}`,
    `🕒 Hora: ${event.startTime || ''} h`,
  ];
  if (online) {
    lines.push(`💻 Enlace de la reunión: ${event.meetUrl?.trim() || '[enlace de la reunión]'}`);
  } else {
    lines.push(`📍 Lugar: ${lugar || '[lugar]'}`);
    if (direccion || centro) lines.push(`🗺️ Localización en Google Maps: ${googleMapsUrl(direccion || centro)}`);
  }
  lines.push(`👤 Te atenderá: ${atiende}`, `⏱️ Duración aproximada: ${duracion} minutos`, '');

  if (online) {
    lines.push(
      'Te recomendamos conectarte unos minutos antes de la hora indicada y comprobar que la cámara y el micrófono funcionan correctamente. Si lo deseas, puedes tener a mano una copia actualizada de tu currículum.'
    );
  } else {
    lines.push(
      `Te recomendamos llegar con unos 10 minutos de antelación. Al llegar, indica en recepción que vienes a una entrevista con ${atiende}. Si lo deseas, puedes traer una copia actualizada de tu currículum.`
    );
  }
  if (event.notes?.trim()) lines.push('', event.notes.trim());

  lines.push(
    '',
    `Por favor, confirma tu asistencia respondiendo a este correo electrónico antes del ${limite ? formatLongDate(limite, false) : '[fecha límite]'}. En caso de no poder asistir en la fecha y hora indicadas, háznoslo saber cuanto antes y buscaremos una alternativa.`,
    '',
    `Para cualquier duda, puedes contactarnos en el ${TELEFONO_RRHH} o en este mismo correo.`,
    '',
    `Quedamos a la espera de tu confirmación y de poder conocerte${online ? '' : ' en persona'}.`,
    '',
    'Un cordial saludo,',
    '',
    FIRMA_RRHH
  );

  return { subject, body: lines.join('\n') };
}

/**
 * Correo a quien no ha sido seleccionado al cerrar el proceso de una vacante (texto de RRHH).
 * El pie con el logotipo y los datos de la institución lo pone la firma de Gmail de la cuenta
 * de RRHH (ver public/firma-correo.html).
 */
export function buildRejectionEmail({ candidateName, positionName }: { candidateName: string; positionName: string }) {
  const nombre = toPersonName(candidateName) || 'candidato/a';
  const puesto = positionName.trim() || '[indique el puesto]';
  const subject = ['Proceso de selección', positionName.trim(), FUNDACION_NOMBRE].filter(Boolean).join(' · ');
  const body = [
    `Estimado/a ${nombre}:`,
    '',
    `En primer lugar, queremos darte las gracias por el tiempo y el interés que has dedicado al proceso de selección para el puesto de ${puesto} en ${FUNDACION_NOMBRE}. Fue un placer conocerte y conversar contigo.`,
    '',
    'Tras valorar con detenimiento a todas las personas candidatas, te comunicamos que en esta ocasión hemos decidido continuar con otro perfil que se ajusta más a las necesidades concretas del puesto en este momento.',
    '',
    'Valoramos mucho tu trayectoria y lo que nos has aportado durante la entrevista. Si te parece bien, nos gustaría conservar tu currículum en nuestra base de datos para tenerte en cuenta en futuros procesos que puedan encajar con tu perfil. Si prefieres que no lo hagamos, háznoslo saber y lo eliminaremos.',
    '',
    'Te deseamos mucho éxito en tu búsqueda y en tu desarrollo profesional. Gracias de nuevo por confiar en nosotros.',
    '',
    'Un cordial saludo,',
    '',
    FIRMA_RRHH,
  ].join('\n');
  return { subject, body };
}

/** Correo válido (descarta los de relleno de las importaciones). */
export function usableEmail(raw?: string): string {
  const email = (raw || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return '';
  if (/^aspirante@consolacion\.edu$/i.test(email)) return '';
  return email;
}

/**
 * Enlace de Gmail para redactar un correo desde la cuenta de RRHH. La ruta /mail/u/<cuenta>/
 * obliga a usar esa cuenta: si no tiene la sesión abierta en el navegador, Gmail pide entrar en
 * ella en lugar de usar otra cuenta.
 */
export function gmailComposeUrl(to: string, subject = '', body = ''): string {
  const params = new URLSearchParams({ authuser: REMITENTE_CONVOCATORIAS, view: 'cm', fs: '1', to });
  if (subject) params.set('su', subject);
  if (body) params.set('body', body);
  return `https://mail.google.com/mail/u/${REMITENTE_CONVOCATORIAS}/?${params.toString()}`;
}

/**
 * Abre Gmail en una pestaña nueva, en la cuenta de RRHH, con el correo redactado. Si el
 * navegador bloquea la pestaña, lo abre en la misma (nunca en el programa de correo del equipo,
 * que podría enviar desde otra cuenta). Devuelve false si no hay destinatario.
 */
export function openGmailCompose(to: string, subject: string, body: string): boolean {
  if (!to) return false;
  const gmailUrl = gmailComposeUrl(to, subject, body);
  // Sin 'noopener' en las opciones: con él, window.open devuelve null aunque se abra la pestaña.
  const tab = window.open(gmailUrl, '_blank');
  if (tab) {
    tab.opener = null;
  } else {
    window.location.href = gmailUrl;
  }
  return true;
}
