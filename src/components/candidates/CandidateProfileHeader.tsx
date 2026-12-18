import React from 'react';
import {
  Archive,
  ArrowLeft,
  Ban,
  Briefcase,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  FileText,
  FolderOpen,
  Printer,
} from 'lucide-react';
import type { CandidateDetailed, CandidateStatus } from '../../types';
import { Button, buttonClasses, cx } from '../ui';
import { ActionMenu, type ActionMenuItem } from '../ui/ActionMenu';
import { StatusDot } from '../ui/StatusLabel';
import { displayCase, joinEs } from '../../utils/displayText';
import { formatIsoDateEs, getCandidateNextCourseSummary } from '../../utils/nextCourseAlerts';
import {
  CANDIDATE_STATUS_LABEL,
  CANDIDATE_STATUS_OPTIONS,
  CANDIDATE_STATUS_TONE,
  languageLevel,
} from './candidateStatus';
import { candidateDocumentLinks, documentActionLabel } from './driveLink';
import { describeCribaExclusion, formatYearMonthEs, isCribaExclusionActive } from '../../utils/cribaExclusion';
import { gmailComposeUrl, REMITENTE_CONVOCATORIAS } from '../../utils/interviewEmail';

export interface ProfileNeighbour {
  id: string;
  name: string;
}

export interface ProfilePosition {
  /** Posición de la ficha en la lista, empezando en 0. */
  index: number;
  total: number;
  previous?: ProfileNeighbour;
  next?: ProfileNeighbour;
}

interface CandidateProfileHeaderProps {
  detailedData: CandidateDetailed;
  /** El nombre tal y como sale en el directorio. */
  name: string;
  specialty?: string;
  /** Colegios que eligió, con su nombre corto («Burriana»). */
  schools: string[];
  appliedDate?: string;
  calendarEventsCount?: number;
  /** Dónde está la ficha dentro de la lista del directorio, con sus filtros y su orden. */
  position?: ProfilePosition | null;
  onNavigate: (candidateId: string) => void;
  backLabel: string;
  onBack: () => void;
  onUpdateStatus: (status: CandidateStatus) => void;
  statusDisabled?: boolean;
  onAssignToVacancy?: () => void;
  onScheduleCalendarEvent?: () => void;
  onPrintAll?: () => void;
  /** Imprimir solo la pestaña abierta. */
  printSection?: { label: string; onSelect: () => void } | null;
  onArchive?: () => void;
  onOpenNextCourseTab?: () => void;
  onResolveNextCourseAlert?: () => void;
  /** Abre la ventana para excluir de la criba (o cambiar o quitar la exclusión). */
  onEditCribaExclusion?: () => void;
}

const HISTORY_ACTION: Record<'archivado' | 'renovado' | 'reactivado', string> = {
  archivado: 'archivado',
  renovado: 'renovado',
  reactivado: 'reactivado',
};

/** Hasta tres colegios por su nombre; si son más, los dos primeros y «y N más». */
function schoolsSummary(schools: string[]): string {
  if (schools.length <= 3) return joinEs(schools);
  return `${schools.slice(0, 2).join(', ')} y ${schools.length - 2} más`;
}

/** Termina en punto, sin duplicarlo. */
function sentence(text?: string): string {
  const clean = (text || '').trim();
  if (!clean) return '';
  return /[.!?…]$/.test(clean) ? clean : `${clean}.`;
}

export const CandidateProfileHeader: React.FC<CandidateProfileHeaderProps> = ({
  detailedData,
  name,
  specialty,
  schools,
  appliedDate,
  calendarEventsCount = 0,
  position,
  onNavigate,
  backLabel,
  onBack,
  onUpdateStatus,
  statusDisabled = false,
  onAssignToVacancy,
  onScheduleCalendarEvent,
  onPrintAll,
  printSection,
  onArchive,
  onOpenNextCourseTab,
  onResolveNextCourseAlert,
  onEditCribaExclusion,
}) => {
  const [showHistory, setShowHistory] = React.useState(false);
  const historyId = React.useId();

  const personal = detailedData.personal;
  const status: CandidateStatus = detailedData.estadoGeneral || 'En Proceso';
  const statusLabel = CANDIDATE_STATUS_LABEL[status] || status;
  const nextCourse = getCandidateNextCourseSummary(detailedData);
  const history = detailedData.historialCursos || [];
  const documents = candidateDocumentLinks(detailedData);

  const idiomas = detailedData.titulacion?.idiomas;
  const languages = [
    ['Inglés', languageLevel(idiomas?.ingles)],
    ['Valenciano', languageLevel(idiomas?.valenciano)],
    ['Catalán', languageLevel(idiomas?.catalan)],
  ]
    .filter(([, level]) => level)
    .map(([language, level]) => `${language} ${level}`);

  const meta = [
    appliedDate ? `Registrado el ${appliedDate}` : '',
    detailedData.renovadoDesdeCurso ? `Renovado desde el curso ${detailedData.renovadoDesdeCurso}` : '',
    detailedData.titulacion?.master?.deca ? 'Con DECA' : 'Sin DECA',
    ...languages,
    calendarEventsCount > 0
      ? `${calendarEventsCount} ${calendarEventsCount === 1 ? 'cita' : 'citas'} en el calendario`
      : '',
  ].filter(Boolean);

  const moreItems: ActionMenuItem[] = [
    ...(onPrintAll ? [{ label: 'Imprimir la ficha completa', icon: <Printer />, onSelect: onPrintAll }] : []),
    ...(printSection ? [{ label: `Imprimir solo ${printSection.label}`, icon: <Printer />, onSelect: printSection.onSelect }] : []),
    ...(onEditCribaExclusion
      ? [
          {
            label: detailedData.exclusionCriba ? 'Cambiar la exclusión de la criba' : 'Excluir de la criba',
            icon: <Ban />,
            onSelect: onEditCribaExclusion,
          },
        ]
      : []),
    ...(onArchive ? [{ label: 'Archivar', icon: <Archive />, onSelect: onArchive }] : []),
  ];

  const exclusion = detailedData.exclusionCriba;
  const exclusionActive = isCribaExclusionActive(exclusion);

  const alert = nextCourse.alert;
  const alertDate = alert?.fechaAlerta ? formatIsoDateEs(alert.fechaAlerta) : '';

  return (
    <section aria-label={`Ficha de ${name}`} className="rounded-2xl border border-neutral-200 bg-white shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 px-3 py-2 sm:px-4">
        <Button variant="ghost" size="sm" icon={<ArrowLeft aria-hidden="true" />} onClick={onBack}>
          {backLabel}
        </Button>
        {position && position.total > 1 ? (
          <nav aria-label="Otras fichas de la lista" className="flex items-center gap-1 text-sm text-neutral-600">
            <button
              type="button"
              disabled={!position.previous}
              onClick={() => position.previous && onNavigate(position.previous.id)}
              aria-label={position.previous ? `Ficha anterior: ${position.previous.name}` : 'No hay ficha anterior'}
              title={position.previous?.name}
              className="inline-flex size-8 items-center justify-center rounded-lg text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-900 disabled:pointer-events-none disabled:opacity-40"
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
            </button>
            <span className="px-1 tabular-nums">
              {position.index + 1} de {position.total}
            </span>
            <button
              type="button"
              disabled={!position.next}
              onClick={() => position.next && onNavigate(position.next.id)}
              aria-label={position.next ? `Ficha siguiente: ${position.next.name}` : 'No hay ficha siguiente'}
              title={position.next?.name}
              className="inline-flex size-8 items-center justify-center rounded-lg text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-900 disabled:pointer-events-none disabled:opacity-40"
            >
              <ChevronRight className="size-4" aria-hidden="true" />
            </button>
          </nav>
        ) : null}
      </div>

      <div className="px-4 py-5 sm:px-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 gap-4">
            {personal.fotoCarnetUrl ? (
              <img
                src={personal.fotoCarnetUrl}
                alt=""
                className="size-16 shrink-0 rounded-xl border border-neutral-200 bg-neutral-100 object-cover"
              />
            ) : null}
            <div className="min-w-0">
              <h2 className="text-xl font-semibold tracking-tight text-neutral-950 sm:text-2xl">{name}</h2>
              {specialty || schools.length > 0 ? (
                <p className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-sm text-neutral-800">
                  {specialty ? <span>{displayCase(specialty)}</span> : null}
                  {schools.length > 0 ? (
                    <span title={schools.length > 3 ? schools.join('\n') : undefined}>
                      {schools.length === 1 ? 'Colegio' : 'Colegios'}: {schoolsSummary(schools)}
                    </span>
                  ) : null}
                </p>
              ) : null}
              <p className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-sm text-neutral-600">
                {personal.dni ? <span className="tabular-nums">DNI {personal.dni}</span> : null}
                {personal.email ? (
                  <a
                    href={gmailComposeUrl(personal.email)}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={`Escribir desde ${REMITENTE_CONVOCATORIAS}`}
                    className="min-w-0 break-all hover:text-brand-700 hover:underline">
                    {personal.email}
                  </a>
                ) : null}
                {personal.telefono ? (
                  <a href={`tel:${personal.telefono.replace(/\s+/g, '')}`} className="tabular-nums hover:text-brand-700 hover:underline">
                    {personal.telefono}
                  </a>
                ) : null}
              </p>
              <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-0.5 text-sm text-neutral-500">
                {meta.map((item) => (
                  <span key={item}>{item}</span>
                ))}
                {history.length > 0 ? (
                  <button
                    type="button"
                    aria-expanded={showHistory}
                    aria-controls={showHistory ? historyId : undefined}
                    onClick={() => setShowHistory((open) => !open)}
                    className="text-neutral-700 underline decoration-neutral-300 underline-offset-2 hover:text-neutral-950 hover:decoration-neutral-500"
                  >
                    {showHistory ? 'Ocultar el historial' : `Historial de cursos (${history.length})`}
                  </button>
                ) : null}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 lg:shrink-0 lg:justify-end">
            <ActionMenu
              label={`Estado: ${statusLabel}. Cambiar el estado`}
              buttonText={statusLabel}
              buttonIcon={<StatusDot tone={CANDIDATE_STATUS_TONE[status]} />}
              items={CANDIDATE_STATUS_OPTIONS.map((option) => ({
                label: CANDIDATE_STATUS_LABEL[option],
                icon: (
                  <span className="flex size-4 items-center justify-center">
                    <StatusDot tone={CANDIDATE_STATUS_TONE[option]} />
                  </span>
                ),
                checked: option === status,
                disabled: statusDisabled,
                onSelect: () => {
                  if (option !== status) onUpdateStatus(option);
                },
              }))}
            />
            {documents.length === 1 ? (
              <a
                href={documents[0].href}
                target="_blank"
                rel="noopener noreferrer"
                title="Se abre en Google Drive, en otra pestaña"
                className={buttonClasses('secondary', 'md')}
              >
                {documents[0].kind === 'carpeta' ? <FolderOpen aria-hidden="true" /> : <FileText aria-hidden="true" />}
                {documentActionLabel(documents[0].kind)}
                <span className="sr-only">, en Google Drive</span>
              </a>
            ) : documents.length > 1 ? (
              <ActionMenu
                label={`Documentos (${documents.length}) en Google Drive`}
                buttonText={`Documentos (${documents.length})`}
                buttonIcon={<FileText aria-hidden="true" />}
                items={documents.map((document) => ({
                  label: document.label,
                  icon: document.kind === 'carpeta' ? <FolderOpen /> : <FileText />,
                  onSelect: () => window.open(document.href, '_blank', 'noopener,noreferrer'),
                }))}
              />
            ) : null}
            {onAssignToVacancy ? (
              <Button icon={<Briefcase aria-hidden="true" />} onClick={onAssignToVacancy}>
                Asignar a una vacante
              </Button>
            ) : null}
            {onScheduleCalendarEvent ? (
              <Button icon={<CalendarDays aria-hidden="true" />} onClick={onScheduleCalendarEvent}>
                Citar
              </Button>
            ) : null}
            {moreItems.length > 0 ? <ActionMenu label="Más acciones de la ficha" buttonText="Más" items={moreItems} /> : null}
          </div>
        </div>

        {exclusion ? (
          <div
            className={cx(
              'mt-5 flex flex-col gap-3 rounded-xl px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between',
              exclusionActive ? 'border border-rose-200 bg-rose-50 text-rose-950' : 'bg-neutral-50 text-neutral-700'
            )}
          >
            <p className="min-w-0">
              <span className="font-medium">
                {exclusionActive
                  ? `${describeCribaExclusion(exclusion)}.`
                  : `Estuvo fuera de la criba hasta ${formatYearMonthEs(exclusion.hasta)}; ya vuelve a aparecer.`}
              </span>{' '}
              {exclusion.motivo ? sentence(exclusion.motivo) : ''}
            </p>
            {onEditCribaExclusion ? (
              <Button size="sm" variant="ghost" className="self-start sm:self-auto" onClick={onEditCribaExclusion}>
                Cambiar o quitar
              </Button>
            ) : null}
          </div>
        ) : null}

        {nextCourse.hasActiveAlert && alert ? (
          <div
            className={cx(
              'mt-5 flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950',
              'sm:flex-row sm:items-center sm:justify-between'
            )}
          >
            <p className="min-w-0">
              <span className="font-medium">
                {nextCourse.isDueOrToday
                  ? `Aviso pendiente para el curso ${alert.cursoObjetivo}${alertDate ? `, desde el ${alertDate}` : ''}.`
                  : `Aviso para el curso ${alert.cursoObjetivo}${alertDate ? ` el ${alertDate}` : ''}.`}
              </span>{' '}
              {[sentence(alert.motivo), sentence(alert.resumen)].filter(Boolean).join(' ')}
            </p>
            <div className="flex shrink-0 flex-wrap gap-2">
              {onResolveNextCourseAlert ? (
                <Button size="sm" onClick={onResolveNextCourseAlert}>
                  Marcar como atendido
                </Button>
              ) : null}
              {onOpenNextCourseTab ? (
                <Button size="sm" variant="ghost" onClick={onOpenNextCourseTab}>
                  Ver el seguimiento
                </Button>
              ) : null}
            </div>
          </div>
        ) : nextCourse.notes.length > 0 ? (
          <div className="mt-5 flex flex-col gap-2 rounded-xl bg-neutral-50 px-4 py-3 text-sm text-neutral-700 sm:flex-row sm:items-center sm:justify-between">
            <p className="min-w-0 line-clamp-2">
              {nextCourse.notes.length === 1
                ? 'Tiene una nota para el próximo curso: '
                : `Tiene ${nextCourse.notes.length} notas para el próximo curso. La última: `}
              {nextCourse.latestNote?.texto}
            </p>
            {onOpenNextCourseTab ? (
              <Button size="sm" variant="ghost" className="self-start sm:self-auto" onClick={onOpenNextCourseTab}>
                {nextCourse.notes.length === 1 ? 'Ver la nota' : 'Ver las notas'}
              </Button>
            ) : null}
          </div>
        ) : null}

        {showHistory && history.length > 0 ? (
          <ul
            id={historyId}
            aria-label="Historial de cursos"
            className="mt-5 divide-y divide-neutral-100 rounded-xl border border-neutral-200 text-sm"
          >
            {history.map((entry) => (
              <li key={entry.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 px-4 py-2.5">
                <div className="min-w-0">
                  <p className="text-neutral-900">
                    <span className="font-medium">
                      Curso {entry.cursoEscolar}: {HISTORY_ACTION[entry.accion] || entry.accion}
                    </span>
                    {entry.motivoLabel ? <span className="text-neutral-600">. {sentence(displayCase(entry.motivoLabel))}</span> : null}
                  </p>
                  {entry.observaciones ? <p className="mt-0.5 text-neutral-500">{entry.observaciones}</p> : null}
                </div>
                <span className="text-neutral-500 tabular-nums">{entry.fecha}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  );
};
