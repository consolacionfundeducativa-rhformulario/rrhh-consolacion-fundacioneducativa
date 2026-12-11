import React, { useState, useRef, useEffect } from 'react';
import {
  FolderOpen,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  ShieldCheck,
  CheckCircle,
  Clock,
  XCircle,
  Award,
  Sparkles,
  Save,
  Printer,
  Search,
  X,
  Star,
  GraduationCap,
  Briefcase,
  MapPin,
  FileText,
  Archive,
  Calendar,
  CalendarPlus,
  History,
  BellRing,
  BellOff,
  StickyNote
} from 'lucide-react';
import { CandidateDetailed, CandidateStatus, ThemeConfig, Candidate, CribaReturnContext } from '../../types';
import { healBrokenSpanishText } from '../../services/canonicalCandidates';
import { displayProperName } from '../../utils/displayText';
import { sortCandidatesByRegistrationDateDesc } from '../../utils/candidateDateSort';
import { formatIsoDateEs, getCandidateNextCourseSummary } from '../../utils/nextCourseAlerts';

interface CandidateProfileHeaderProps {
  detailedData: CandidateDetailed;
  theme: ThemeConfig;
  allCandidates: Candidate[];
  onSelectCandidateById: (id: string) => void;
  onBackToList: () => void;
  onUpdateStatus: (newStatus: CandidateStatus) => void;
  onSaveData: () => void;
  onOpenPrintModal?: (section?: 'all' | 'personal' | 'titulacion' | 'postulaA' | 'administracion' | 'valoracion') => void;
  onArchiveCandidate?: () => void;
  appliedDate?: string;
  cribaReturnContext?: CribaReturnContext | null;
  onReturnToCriba?: () => void;
  onAssignToVacancy?: () => void;
  onScheduleCalendarEvent?: () => void;
  candidateEventsCount?: number;
  onOpenNextCourseTab?: () => void;
  onResolveNextCourseAlert?: () => void;
}

export const CandidateProfileHeader: React.FC<CandidateProfileHeaderProps> = ({
  detailedData,
  theme,
  allCandidates,
  onSelectCandidateById,
  onBackToList,
  onUpdateStatus,
  onSaveData,
  onOpenPrintModal,
  onArchiveCandidate,
  appliedDate,
  cribaReturnContext,
  onReturnToCriba,
  onAssignToVacancy,
  onScheduleCalendarEvent,
  candidateEventsCount = 0,
  onOpenNextCourseTab,
  onResolveNextCourseAlert,
}) => {
  const [driveNotification, setDriveNotification] = useState(false);
  const [statusDropdownOpen, setStatusDropdownOpen] = useState(false);
  const [printDropdownOpen, setPrintDropdownOpen] = useState(false);
  const [showCourseHistory, setShowCourseHistory] = useState(false);
  
  // Searchable candidate switcher state
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [candidateSearchQuery, setCandidateSearchQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  const orderedCandidates = React.useMemo(
    () => sortCandidatesByRegistrationDateDesc(allCandidates),
    [allCandidates]
  );

  const currentIndex = orderedCandidates.findIndex((c) => c.id === detailedData.id);
  const prevCandidate = currentIndex > 0 ? orderedCandidates[currentIndex - 1] : null;
  const nextCandidate = currentIndex < orderedCandidates.length - 1 ? orderedCandidates[currentIndex + 1] : null;

  useEffect(() => {
    if (isSearchOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [isSearchOpen]);

  const filteredCandidates = React.useMemo(() => {
    if (!isSearchOpen) return [];
    const q = candidateSearchQuery.toLowerCase().trim();
    if (!q) return orderedCandidates;
    return orderedCandidates.filter((cand) => {
      return (
        cand.name.toLowerCase().includes(q) ||
        cand.specialty.toLowerCase().includes(q) ||
        cand.department.toLowerCase().includes(q) ||
        cand.education.toLowerCase().includes(q)
      );
    });
  }, [isSearchOpen, orderedCandidates, candidateSearchQuery]);

  const statusConfig: Record<
    CandidateStatus,
    { bg: string; text: string; border: string; icon: React.ReactNode }
  > = {
    'En Proceso': {
      bg: 'bg-brand-100',
      text: 'text-brand-900',
      border: 'border-brand-300',
      icon: <Clock className="w-4 h-4 text-brand-700" />,
    },
    'Entrevistado': {
      bg: 'bg-amber-100',
      text: 'text-amber-900',
      border: 'border-amber-300',
      icon: <Sparkles className="w-4 h-4 text-amber-700" />,
    },
    'Apto': {
      bg: 'bg-emerald-100',
      text: 'text-emerald-900',
      border: 'border-emerald-300',
      icon: <CheckCircle className="w-4 h-4 text-emerald-700" />,
    },
    'Contratado': {
      bg: 'bg-purple-100',
      text: 'text-purple-900',
      border: 'border-purple-300',
      icon: <Award className="w-4 h-4 text-purple-700" />,
    },
    'Descartado': {
      bg: 'bg-rose-100',
      text: 'text-rose-900',
      border: 'border-rose-300',
      icon: <XCircle className="w-4 h-4 text-rose-700" />,
    },
  };

  const currentStatusStyle = statusConfig[detailedData.estadoGeneral] || statusConfig['En Proceso'];

  const handleOpenDrive = () => {
    setDriveNotification(true);
    setTimeout(() => setDriveNotification(false), 4500);
    const surname = (detailedData.personal.apellidos || 'DOCUMENTACION').toUpperCase().trim();
    const folderUrl = detailedData.driveFolderUrl || `https://drive.google.com/drive/folders/1KCdGQnnyx4KQi4sJptFvyoCpdZsS9jVq?q=${encodeURIComponent(surname)}`;
    window.open(folderUrl, '_blank');
  };

  const fullName = displayProperName(
    healBrokenSpanishText(`${detailedData.personal.nombre} ${detailedData.personal.apellidos}`)
  );
  const preferredSchool = healBrokenSpanishText(
    detailedData.postulaA.colegiosInteres?.[0]?.split('(')[0]?.trim() || detailedData.personal.ciudad
  );
  const decaStatus = detailedData.titulacion.master?.deca;
  const englishLevel = detailedData.titulacion.idiomas?.ingles || 'B2';
  const valencianLevel = detailedData.titulacion.idiomas?.valenciano;
  const ratingValue = detailedData.valoracion.reportes?.baremoCalculado || 4.8;
  const nextCourseSummary = getCandidateNextCourseSummary(detailedData);

  return (
    <div className="bg-white rounded-2xl border border-neutral-200 p-5 sm:p-6 space-y-5 w-full min-w-0">
      {/* 1. Barra superior de navegación y acciones rápidas */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-neutral-100 min-w-0">
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          {cribaReturnContext && onReturnToCriba && (
            <button
              type="button"
              onClick={onReturnToCriba}
              className="flex items-center gap-1.5 font-bold text-white bg-teal-600 hover:bg-teal-700 px-3.5 py-2 rounded-xl shadow-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title={`Cerrar ficha y volver directamente a la criba${cribaReturnContext.vacancyCode ? ` (${cribaReturnContext.vacancyCode})` : ''}`}
            >
              <ArrowLeft className="w-4 h-4" />
              <span>
                Cerrar y volver a la criba
                {cribaReturnContext.vacancyCode ? ` (${cribaReturnContext.vacancyCode})` : ''}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onBackToList}
            className="flex items-center gap-1.5 font-semibold text-neutral-800 hover:text-neutral-950 px-3 py-2 rounded-xl bg-neutral-100 hover:bg-neutral-200 border border-neutral-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            title="Volver al directorio de candidatos"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver al directorio</span>
          </button>

          <span className="text-neutral-300">/</span>
          <span className="font-mono font-semibold text-neutral-600 tabular-nums whitespace-nowrap">
            {detailedData.refId}
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap relative">
          {/* Selector rápido de aspirante */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsSearchOpen(!isSearchOpen)}
              className="flex items-center gap-2 px-3 py-2 rounded-xl border border-indigo-200 hover:border-indigo-300 bg-indigo-50 hover:bg-indigo-100 text-xs font-semibold text-indigo-900 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="Buscar y cambiar a otro aspirante"
            >
              <Search className="w-3.5 h-3.5 text-indigo-600" />
              <span className="hidden sm:inline">Cambiar aspirante</span>
              <span className="sm:hidden">Buscar</span>
            </button>

            {isSearchOpen && (
              <div className="absolute right-0 top-11 z-40 bg-white rounded-2xl shadow-xl border border-neutral-200 p-3 w-80 sm:w-96 text-xs">
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-neutral-100">
                  <span className="font-bold text-neutral-900 flex items-center gap-1.5">
                    <Search className="w-3.5 h-3.5 text-brand-600" />
                    <span>Seleccionar aspirante ({allCandidates.length.toLocaleString()})</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setIsSearchOpen(false);
                      setCandidateSearchQuery('');
                    }}
                    className="p-1 hover:bg-neutral-100 rounded-lg text-neutral-400 hover:text-neutral-700 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="relative mb-2">
                  <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-2.5" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={candidateSearchQuery}
                    onChange={(e) => setCandidateSearchQuery(e.target.value)}
                    placeholder="Nombre, especialidad o titulación..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-neutral-200 text-xs text-neutral-900 focus:outline-none focus:border-brand-600 bg-neutral-50"
                  />
                </div>

                <div className="max-h-56 overflow-y-auto divide-y divide-neutral-100">
                  {filteredCandidates.length === 0 ? (
                    <p className="text-center py-4 text-neutral-400 font-medium">No se encontraron aspirantes</p>
                  ) : (
                    <>
                      {filteredCandidates.slice(0, 40).map((cand) => (
                        <button
                          key={cand.id}
                          type="button"
                          onClick={() => {
                            onSelectCandidateById(cand.id);
                            setIsSearchOpen(false);
                            setCandidateSearchQuery('');
                          }}
                          className={`w-full text-left p-2 rounded-xl hover:bg-brand-50/80 transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                            cand.id === detailedData.id ? 'bg-brand-50 font-bold text-brand-900' : 'text-neutral-800'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="font-semibold truncate text-xs">{cand.name}</p>
                            <p className="text-2xs text-neutral-500 truncate">{cand.specialty}</p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0 text-2xs text-amber-600 font-semibold tabular-nums">
                            <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                            <span>{cand.rating}</span>
                          </div>
                        </button>
                      ))}
                      {filteredCandidates.length > 40 && (
                        <p className="text-center py-2 text-2xs text-neutral-400 bg-neutral-50 font-medium">
                          Mostrando 40 de {filteredCandidates.length.toLocaleString()} resultados. Escribe para afinar.
                        </p>
                      )}
                    </>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Navegación Anterior / Siguiente */}
          <div className="flex items-center rounded-xl border border-neutral-200 bg-neutral-50 p-0.5 shrink-0">
            <button
              type="button"
              disabled={!prevCandidate}
              onClick={() => prevCandidate && onSelectCandidateById(prevCandidate.id)}
              className="p-1.5 rounded-lg text-neutral-700 hover:text-neutral-950 disabled:opacity-30 disabled:pointer-events-none hover:bg-white transition-colors cursor-pointer"
              title={prevCandidate ? `Anterior: ${prevCandidate.name}` : 'Primer aspirante'}
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs font-mono font-semibold text-neutral-700 px-2 tabular-nums whitespace-nowrap">
              {currentIndex + 1} / {orderedCandidates.length}
            </span>
            <button
              type="button"
              disabled={!nextCandidate}
              onClick={() => nextCandidate && onSelectCandidateById(nextCandidate.id)}
              className="p-1.5 rounded-lg text-neutral-700 hover:text-neutral-950 disabled:opacity-30 disabled:pointer-events-none hover:bg-white transition-colors cursor-pointer"
              title={nextCandidate ? `Siguiente: ${nextCandidate.name}` : 'Último aspirante'}
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Guardar cambios */}
          <button
            type="button"
            onClick={onSaveData}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors shadow-2xs cursor-pointer whitespace-nowrap shrink-0"
            title="Guardar cambios del expediente"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Guardar</span>
          </button>
        </div>
      </div>

      {/* 2. Identidad y resumen claro del aspirante */}
      <div className="space-y-4 min-w-0">
        <div className="flex items-start sm:items-center gap-4 min-w-0">
          <div className="relative shrink-0">
            {detailedData.personal.fotoCarnetUrl ? (
              <img
                src={detailedData.personal.fotoCarnetUrl}
                alt={fullName}
                className="w-16 h-16 rounded-2xl object-cover border border-neutral-200 bg-neutral-100"
              />
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-neutral-900 text-amber-300 font-bold text-xl flex items-center justify-center">
                {detailedData.personal.nombre[0]}
                {detailedData.personal.apellidos[0]}
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1 space-y-1">
            <h2 className="text-xl sm:text-2xl font-bold text-neutral-950 tracking-tight truncate">
              {fullName}
            </h2>

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-neutral-600">
              <span className="font-semibold text-brand-800">{preferredSchool || 'Sin sede seleccionada'}</span>
              <span aria-hidden="true" className="text-neutral-300">·</span>
              <span className="font-mono text-xs text-neutral-500">DNI {detailedData.personal.dni || '—'}</span>
              <span aria-hidden="true" className="text-neutral-300">·</span>
              <span className="text-xs text-neutral-600 truncate max-w-[260px]">{detailedData.personal.email || '—'}</span>
              {detailedData.personal.telefono && (
                <>
                  <span aria-hidden="true" className="text-neutral-300">·</span>
                  <span className="font-mono text-xs text-neutral-500">{detailedData.personal.telefono}</span>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-500 pt-0.5 tabular-nums">
              <span className="inline-flex items-center gap-1 font-semibold text-neutral-700">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                {ratingValue} / 5.0
              </span>
              <span aria-hidden="true" className="text-neutral-300">·</span>
              <span>{decaStatus ? 'DECA acreditada' : 'Sin DECA'}</span>
              <span aria-hidden="true" className="text-neutral-300">·</span>
              <span>Inglés {englishLevel}{valencianLevel ? ` / Val-Cat ${valencianLevel}` : ''}</span>
              {appliedDate && (
                <>
                  <span aria-hidden="true" className="text-neutral-300">·</span>
                  <span className="inline-flex items-center gap-1 font-medium text-neutral-700">
                    <Calendar className="w-3.5 h-3.5 text-brand-600" />
                    <span>Registro formulario: <strong className="font-mono">{appliedDate}</strong></span>
                  </span>
                </>
              )}
              {(detailedData.cursoEscolar || detailedData.renovadoDesdeCurso) && (
                <>
                  <span aria-hidden="true" className="text-neutral-300">·</span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-teal-50 text-teal-800 border border-teal-200 font-semibold">
                    <CalendarPlus className="w-3.5 h-3.5 text-teal-700" />
                    <span>
                      {detailedData.renovadoDesdeCurso
                        ? `Curso ${detailedData.cursoEscolar || ''} (Renovado desde ${detailedData.renovadoDesdeCurso})`
                        : `Curso ${detailedData.cursoEscolar}`}
                    </span>
                  </span>
                </>
              )}
              {detailedData.historialCursos && detailedData.historialCursos.length > 0 && (
                <>
                  <span aria-hidden="true" className="text-neutral-300">·</span>
                  <button
                    type="button"
                    onClick={() => setShowCourseHistory((prev) => !prev)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-neutral-800 border border-neutral-200 font-semibold transition-colors cursor-pointer"
                    title="Ver trazabilidad en cursos anteriores"
                  >
                    <History className="w-3.5 h-3.5 text-neutral-600" />
                    <span>Historial cursos ({detailedData.historialCursos.length})</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Acciones: Drive, Imprimir, Vacante, Cita, Alerta, Archivar y Fase Actual */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3.5 border-t border-neutral-100 w-full min-w-0">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <div className="relative">
            <button
              type="button"
              onClick={handleOpenDrive}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold transition-colors shadow-2xs cursor-pointer whitespace-nowrap shrink-0"
              title="Abrir carpeta de Google Drive vinculada al aspirante"
            >
              <FolderOpen className="w-4 h-4 text-sky-100" />
              <span>Carpeta Drive</span>
              <ExternalLink className="w-3.5 h-3.5 text-sky-100" />
            </button>

            {driveNotification && (
              <div className="absolute right-0 top-12 z-30 bg-neutral-900 text-white text-xs py-2 px-3.5 rounded-xl shadow-xl whitespace-nowrap border border-neutral-700">
                Abriendo carpeta en Google Drive ({(detailedData.personal.apellidos || 'DOCUMENTACIÓN').toUpperCase()})
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onOpenPrintModal?.('all')}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors shadow-2xs cursor-pointer whitespace-nowrap shrink-0"
            title="Imprimir o descargar en PDF el dossier completo"
          >
            <Printer className="w-4 h-4 text-amber-100" />
            <span>Imprimir dossier</span>
          </button>

          {onAssignToVacancy && (
            <button
              type="button"
              onClick={onAssignToVacancy}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold transition-colors shadow-2xs cursor-pointer whitespace-nowrap shrink-0"
              title="Asignar candidato a una vacante concreta"
            >
              <Briefcase className="w-4 h-4 text-amber-200" />
              <span>Asignar a Vacante</span>
            </button>
          )}

          {onScheduleCalendarEvent && (
            <button
              type="button"
              onClick={onScheduleCalendarEvent}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200 text-xs font-bold transition-colors shadow-2xs cursor-pointer whitespace-nowrap shrink-0"
              title="Programar entrevista, visita al colegio o reunión en el calendario"
            >
              <Calendar className="w-4 h-4 text-indigo-600" />
              <span>
                {candidateEventsCount > 0
                  ? `Citar / Evento (${candidateEventsCount})`
                  : 'Citar / Evento'}
              </span>
            </button>
          )}

          {onOpenNextCourseTab && (
            <button
              type="button"
              onClick={onOpenNextCourseTab}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                nextCourseSummary.hasActiveAlert
                  ? nextCourseSummary.isDueOrToday
                    ? 'bg-rose-50 hover:bg-rose-100 text-rose-900 border-rose-300'
                    : 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300'
                  : nextCourseSummary.notes.length > 0
                  ? 'bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border-indigo-200'
                  : 'bg-teal-50 hover:bg-teal-100 text-teal-900 border-teal-200'
              }`}
              title="Notas, alertas para próximo curso o incluir en Bolsa"
            >
              <BellRing className="w-3.5 h-3.5" />
              <span>
                {nextCourseSummary.hasActiveAlert
                  ? `Alerta ${nextCourseSummary.alert?.cursoObjetivo || ''}`
                  : nextCourseSummary.notes.length > 0
                  ? `Notas próx. curso (${nextCourseSummary.notes.length})`
                  : '+ Alerta próx. curso'}
              </span>
            </button>
          )}

          {onArchiveCandidate && (
            <button
              type="button"
              onClick={onArchiveCandidate}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="Archivar candidato en Archivo e Histórico"
            >
              <Archive className="w-4 h-4 text-amber-700" />
              <span>Archivar</span>
            </button>
          )}
          </div>

          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setStatusDropdownOpen(!statusDropdownOpen)}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${currentStatusStyle.bg} ${currentStatusStyle.text} ${currentStatusStyle.border}`}
              title="Cambiar fase actual del candidato"
            >
              {currentStatusStyle.icon}
              <span>{detailedData.estadoGeneral}</span>
              <ChevronRight className="w-3.5 h-3.5 opacity-70 rotate-90" />
            </button>

            {statusDropdownOpen && (
              <div className="absolute right-0 top-12 z-30 bg-white rounded-2xl shadow-xl border border-neutral-200 py-1.5 w-48 text-xs">
                <p className="px-3 py-1.5 font-bold text-neutral-400 text-2xs">
                  Fase del proceso
                </p>
                {(['En Proceso', 'Entrevistado', 'Apto', 'Contratado', 'Descartado'] as CandidateStatus[]).map(
                  (st) => {
                    const stStyle = statusConfig[st];
                    const isCurrent = detailedData.estadoGeneral === st;
                    return (
                      <button
                        type="button"
                        key={st}
                        onClick={() => {
                          onUpdateStatus(st);
                          setStatusDropdownOpen(false);
                        }}
                        className={`w-full text-left px-3 py-2 font-semibold flex items-center justify-between transition-colors cursor-pointer whitespace-nowrap ${
                          isCurrent ? 'bg-neutral-100 font-bold text-neutral-950' : 'hover:bg-neutral-50 text-neutral-800'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          {stStyle.icon}
                          <span>{st}</span>
                        </span>
                        {isCurrent && <CheckCircle className="w-3.5 h-3.5 text-neutral-900" />}
                      </button>
                    );
                  }
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 2B. Aviso de Alerta y Notas para Próximo Curso / Año */}
      {(nextCourseSummary.hasActiveAlert || nextCourseSummary.notes.length > 0) && (
        <div
          className={`rounded-xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            nextCourseSummary.isDueOrToday
              ? 'bg-rose-50/90 border-rose-300 text-rose-950'
              : nextCourseSummary.hasActiveAlert
              ? 'bg-amber-50/80 border-amber-300 text-amber-950'
              : 'bg-indigo-50/70 border-indigo-200 text-indigo-950'
          }`}
        >
          <div className="flex items-start gap-2.5 min-w-0">
            {nextCourseSummary.hasActiveAlert ? (
              <BellRing
                className={`w-4 h-4 shrink-0 mt-0.5 ${
                  nextCourseSummary.isDueOrToday ? 'text-rose-700' : 'text-amber-700'
                }`}
              />
            ) : (
              <StickyNote className="w-4 h-4 shrink-0 mt-0.5 text-indigo-700" />
            )}
            <div className="min-w-0 text-xs space-y-0.5">
              {nextCourseSummary.hasActiveAlert && nextCourseSummary.alert ? (
                <p className="font-bold flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span>
                    {nextCourseSummary.isDueOrToday ? 'Alerta vencida / hoy' : 'Alerta próximo curso'}:{' '}
                    Curso {nextCourseSummary.alert.cursoObjetivo} ({nextCourseSummary.alert.anioObjetivo})
                  </span>
                  {nextCourseSummary.alert.fechaAlerta && (
                    <span className="font-mono text-2xs px-1.5 py-0.5 rounded bg-white/80 border border-black/10">
                      Aviso: {formatIsoDateEs(nextCourseSummary.alert.fechaAlerta)}
                    </span>
                  )}
                  <span className="font-normal text-2xs opacity-90">
                    · {nextCourseSummary.alert.motivo}
                  </span>
                </p>
              ) : (
                <p className="font-bold">
                  Notas guardadas para próximo curso ({nextCourseSummary.notes.length})
                </p>
              )}

              {(nextCourseSummary.alert?.resumen || nextCourseSummary.latestNote) && (
                <p className="text-xs opacity-90 line-clamp-2">
                  {nextCourseSummary.alert?.resumen ||
                    (nextCourseSummary.latestNote
                      ? `[${nextCourseSummary.latestNote.cursoObjetivo}] ${nextCourseSummary.latestNote.texto}`
                      : '')}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {nextCourseSummary.hasActiveAlert && onResolveNextCourseAlert && (
              <button
                type="button"
                onClick={onResolveNextCourseAlert}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-neutral-50 border border-neutral-300 text-neutral-800 text-xs font-semibold cursor-pointer transition-colors"
                title="Marcar alerta como atendida"
              >
                <BellOff className="w-3.5 h-3.5" />
                <span>Atendida</span>
              </button>
            )}
            {onOpenNextCourseTab && (
              <button
                type="button"
                onClick={onOpenNextCourseTab}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-semibold cursor-pointer transition-colors"
              >
                <span>Ver notas / alerta</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* 3. Historial por Cursos Escolares (si existe trazabilidad de archivo/renovación) */}
      {showCourseHistory && detailedData.historialCursos && detailedData.historialCursos.length > 0 && (
        <div className="pt-4 border-t border-neutral-100">
          <div className="flex items-center justify-between mb-2.5">
            <h3 className="text-xs font-bold text-neutral-800 flex items-center gap-1.5">
              <History className="w-4 h-4 text-teal-600" />
              <span>Historial por Cursos Escolares (Evaluaciones y documentos previos conservados)</span>
            </h3>
            <button
              type="button"
              onClick={() => setShowCourseHistory(false)}
              className="text-xs text-neutral-500 hover:text-neutral-800 cursor-pointer"
            >
              Ocultar
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {detailedData.historialCursos.map((entry) => (
              <div
                key={entry.id}
                className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 text-xs space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`px-2 py-0.5 rounded-lg font-semibold border ${
                      entry.accion === 'renovado'
                        ? 'bg-teal-50 text-teal-800 border-teal-200'
                        : entry.accion === 'reactivado'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}
                  >
                    Curso {entry.cursoEscolar} · {entry.accion === 'renovado' ? 'Renovado' : entry.accion === 'reactivado' ? 'Reactivado' : 'Archivado'}
                  </span>
                  <span className="font-mono text-2xs text-neutral-500 tabular-nums">{entry.fecha}</span>
                </div>
                <p className="font-semibold text-neutral-900">{entry.motivoLabel}</p>
                {entry.observaciones && (
                  <p className="text-neutral-600 leading-snug">{entry.observaciones}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
