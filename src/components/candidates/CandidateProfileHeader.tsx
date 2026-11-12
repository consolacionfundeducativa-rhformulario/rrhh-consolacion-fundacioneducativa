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
  FileText
} from 'lucide-react';
import { CandidateDetailed, CandidateStatus, ThemeConfig, Candidate } from '../../types';
import { healBrokenSpanishText } from '../../services/canonicalCandidates';

interface CandidateProfileHeaderProps {
  detailedData: CandidateDetailed;
  theme: ThemeConfig;
  allCandidates: Candidate[];
  onSelectCandidateById: (id: string) => void;
  onBackToList: () => void;
  onUpdateStatus: (newStatus: CandidateStatus) => void;
  onSaveData: () => void;
  onOpenPrintModal?: (section?: 'all' | 'personal' | 'titulacion' | 'postulaA' | 'administracion' | 'valoracion') => void;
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
}) => {
  const [driveNotification, setDriveNotification] = useState(false);
  const [statusDropdownOpen, setStatusDropdownOpen] = useState(false);
  const [printDropdownOpen, setPrintDropdownOpen] = useState(false);
  
  // Searchable candidate switcher state
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [candidateSearchQuery, setCandidateSearchQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  const currentIndex = allCandidates.findIndex((c) => c.id === detailedData.id);
  const prevCandidate = currentIndex > 0 ? allCandidates[currentIndex - 1] : null;
  const nextCandidate = currentIndex < allCandidates.length - 1 ? allCandidates[currentIndex + 1] : null;

  useEffect(() => {
    if (isSearchOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [isSearchOpen]);

  const filteredCandidates = allCandidates.filter((cand) => {
    const q = candidateSearchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      cand.name.toLowerCase().includes(q) ||
      cand.specialty.toLowerCase().includes(q) ||
      cand.department.toLowerCase().includes(q) ||
      cand.education.toLowerCase().includes(q)
    );
  });

  const statusConfig: Record<
    CandidateStatus,
    { bg: string; text: string; border: string; icon: React.ReactNode }
  > = {
    'En Proceso': {
      bg: 'bg-blue-100',
      text: 'text-blue-900',
      border: 'border-blue-300',
      icon: <Clock className="w-4 h-4 text-blue-700" />,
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

  const fullName = healBrokenSpanishText(`${detailedData.personal.nombre} ${detailedData.personal.apellidos}`);
  const preferredSchool = healBrokenSpanishText(
    detailedData.postulaA.colegiosInteres?.[0]?.split('(')[0]?.trim() || detailedData.personal.ciudad
  );
  const decaStatus = detailedData.titulacion.master?.deca;
  const englishLevel = detailedData.titulacion.idiomas?.ingles || 'B2';
  const valencianLevel = detailedData.titulacion.idiomas?.valenciano;
  const ratingValue = detailedData.valoracion.reportes?.baremoCalculado || 4.8;

  return (
    <div className="bg-white rounded-3xl border border-neutral-200/90 shadow-sm p-5 sm:p-7">
      
      {/* 1. TOP COMMAND BAR: Navigation, Fast Candidate Search & Sequential Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-neutral-100">
        
        {/* Left Navigation: Back & Breadcrumb */}
        <div className="flex items-center gap-2.5">
          <button
            onClick={onBackToList}
            className="flex items-center gap-2 text-xs sm:text-sm font-black text-neutral-700 hover:text-neutral-950 px-3.5 py-2 rounded-xl bg-neutral-100 hover:bg-neutral-200 transition-colors cursor-pointer"
            title="Volver a la vista del directorio general"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver al Directorio</span>
          </button>

          <span className="text-neutral-300">/</span>
          <span className="text-xs sm:text-sm font-mono font-bold text-neutral-800 bg-neutral-100 px-2.5 py-1 rounded-lg">
            {detailedData.refId}
          </span>
        </div>

        {/* Right Controls: Fast Searchable Switcher, Prev/Next & Save */}
        <div className="flex items-center gap-2 flex-wrap relative">
          
          {/* Searchh Candidate Button / Dropdown Popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsSearchOpen(!isSearchOpen)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-neutral-300 hover:border-neutral-400 bg-white hover:bg-neutral-50 text-xs font-bold text-neutral-800 transition-all cursor-pointer shadow-2xs"
              title="Buscar y cambiar a otro candidato directamente"
            >
              <Search className="w-3.5 h-3.5 text-blue-600" />
              <span className="hidden sm:inline">Cambiar Aspirante</span>
              <span className="sm:hidden">Buscar</span>
            </button>

            {/* Floating Search Popover */}
            {isSearchOpen && (
              <div className="absolute right-0 top-11 z-40 bg-white rounded-2xl shadow-2xl border-2 border-neutral-200 p-3 w-80 sm:w-96 animate-in fade-in zoom-in-95 text-xs">
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-neutral-100">
                  <span className="font-black text-neutral-900 text-xs flex items-center gap-1.5">
                    <Search className="w-3.5 h-3.5 text-blue-600" />
                    <span>Seleccionar Candidato ({allCandidates.length})</span>
                  </span>
                  <button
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
                    placeholder="Escribe nombre, especialidad o titulación..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-neutral-200 text-xs text-neutral-900 focus:outline-none focus:border-blue-600 bg-neutral-50"
                  />
                </div>

                <div className="max-h-56 overflow-y-auto divide-y divide-neutral-100">
                  {filteredCandidates.length === 0 ? (
                    <p className="text-center py-4 text-neutral-400 font-medium">No se encontraron candidatos</p>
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
                          className={`w-full text-left p-2 rounded-xl hover:bg-blue-50/80 transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                            cand.id === detailedData.id ? 'bg-blue-50 font-bold text-blue-900' : 'text-neutral-800'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="font-bold truncate text-xs">{cand.name}</p>
                            <p className="text-[11px] text-neutral-500 truncate">{cand.specialty}</p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0 text-[11px] text-amber-600 font-bold">
                            <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                            <span>{cand.rating}</span>
                          </div>
                        </button>
                      ))}
                      {filteredCandidates.length > 40 && (
                        <p className="text-center py-2 text-[10px] text-neutral-400 bg-neutral-50 font-medium">
                          Mostrando 40 de {filteredCandidates.length.toLocaleString()} resultados. Escribe para afinar la búsqueda.
                        </p>
                      )}
                    </>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Sequential Prev / Next Navigator */}
          <div className="flex items-center rounded-xl border border-neutral-300 bg-neutral-50 p-0.5">
            <button
              disabled={!prevCandidate}
              onClick={() => prevCandidate && onSelectCandidateById(prevCandidate.id)}
              className="p-1.5 rounded-lg text-neutral-700 hover:text-neutral-950 disabled:opacity-30 disabled:pointer-events-none hover:bg-white transition-colors cursor-pointer"
              title={prevCandidate ? `Anterior: ${prevCandidate.name}` : 'Primer candidato'}
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs font-mono font-bold text-neutral-700 px-2 tabular-nums">
              {currentIndex + 1} / {allCandidates.length}
            </span>
            <button
              disabled={!nextCandidate}
              onClick={() => nextCandidate && onSelectCandidateById(nextCandidate.id)}
              className="p-1.5 rounded-lg text-neutral-700 hover:text-neutral-950 disabled:opacity-30 disabled:pointer-events-none hover:bg-white transition-colors cursor-pointer"
              title={nextCandidate ? `Siguiente: ${nextCandidate.name}` : 'Último candidato'}
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Save Changes Button */}
          <button
            onClick={onSaveData}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-black transition-all shadow-xs cursor-pointer active:scale-98"
            title="Guardar cambios del expediente"
          >
            <Save className="w-3.5 h-3.5 text-amber-300" />
            <span>Guardar cambios</span>
          </button>
        </div>
      </div>

      {/* 2. MAIN EXECUTIVE CANDIDATE SUMMARY CARD */}
      <div className="mt-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        
        {/* Left: Avatar + Identity + Executive Badges */}
        <div className="flex items-start sm:items-center gap-4 sm:gap-5">
          {/* Avatar with Verified Shield */}
          <div className="relative shrink-0">
            {detailedData.personal.fotoCarnetUrl ? (
              <img
                src={detailedData.personal.fotoCarnetUrl}
                alt={fullName}
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border-2 border-white shadow-md bg-neutral-100"
              />
            ) : (
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-tr from-blue-900 via-indigo-800 to-blue-700 text-amber-300 font-black text-xl sm:text-2xl flex items-center justify-center border-2 border-white shadow-md font-sans">
                {detailedData.personal.nombre[0]}
                {detailedData.personal.apellidos[0]}
              </div>
            )}
            <div className="absolute -bottom-1 -right-1 p-1 bg-white rounded-full shadow-xs">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
            </div>
          </div>

          {/* Candidate Details */}
          <div>
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <h2 className="text-xl sm:text-2xl font-black text-neutral-950 tracking-tight font-sans">
                {fullName}
              </h2>
              <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-md bg-neutral-100 text-neutral-700 border border-neutral-200">
                {detailedData.refId}
              </span>
            </div>

            <p className="text-xs sm:text-sm text-neutral-600 font-bold mt-0.5">
              {detailedData.postulaA.vacanteEspecifica || 'Docente Acreditado'} · <span className="text-blue-800">{preferredSchool}</span>
            </p>

            {/* Key Executive Chips: Baremo, Experience, DECA, Languages, Contact */}
            <div className="flex flex-wrap items-center gap-2 mt-2.5 text-xs">
              {/* Score / Baremo */}
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-900 border border-amber-200 font-black">
                <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                <span>{ratingValue} / 5.0</span>
              </span>

              {/* Experience */}
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-900 border border-blue-200 font-bold">
                <Briefcase className="w-3 h-3 text-blue-700" />
                <span>Docencia acreditada</span>
              </span>

              {/* DECA Status */}
              <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold border ${
                decaStatus ? 'bg-purple-50 text-purple-900 border-purple-200' : 'bg-neutral-100 text-neutral-600 border-neutral-200'
              }`}>
                <GraduationCap className="w-3 h-3" />
                <span>{decaStatus ? 'DECA Oficial: Sí' : 'DECA: No'}</span>
              </span>

              {/* Languages */}
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 text-emerald-900 border border-emerald-200 font-bold">
                <span>Inglés {englishLevel}</span>
                {valencianLevel && <span className="opacity-75">· Val/Cat {valencianLevel}</span>}
              </span>

              {/* Quick Contact snippet */}
              <span className="text-neutral-500 font-mono text-[11px] hidden sm:inline">
                DNI: {detailedData.personal.dni} · {detailedData.personal.email}
              </span>
            </div>
          </div>
        </div>

        {/* Right: Actions (Google Drive, Print Dossier, General Status) */}
        <div className="flex flex-wrap items-center gap-2.5 sm:self-center">
          
          {/* Google Drive Link Button */}
          <div className="relative">
            <button
              onClick={handleOpenDrive}
              className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white hover:bg-neutral-50 text-neutral-800 text-xs font-bold border-2 border-neutral-200 shadow-2xs hover:border-neutral-300 transition-all cursor-pointer group"
              title="Abrir carpeta de Google Drive vinculada al aspirante"
            >
              <svg className="w-4 h-4" viewBox="0 0 87.3 78" xmlns="http://www.w3.org/2000/svg">
                <path d="m6.6 66.85 3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3l13.75-23.8h-27.5c0 1.55.4 3.1 1.2 4.5z" fill="#0066da"/>
                <path d="m43.65 25-13.75-23.8c-1.35.8-2.5 1.9-3.3 3.3l-25.4 44c-.8 1.4-1.2 2.95-1.2 4.5h27.5z" fill="#00ac47"/>
                <path d="m73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75 7.65-13.25c.8-1.4 1.2-2.95 1.2-4.5h-27.502l5.852 11.5z" fill="#ea4335"/>
                <path d="m43.65 25 13.75-23.8c-1.35-.8-2.9-1.2-4.5-1.2h-18.5c-1.6 0-3.15.45-4.5 1.25z" fill="#00832d"/>
                <path d="m59.8 53h-32.3l-13.75 23.8c1.35.8 2.9 1.2 4.5 1.2h50.8c1.6 0 3.15-.45 4.5-1.2z" fill="#2684fc"/>
                <path d="m73.4 26.5-12.7-22c-.8-1.4-1.95-2.5-3.3-3.3l-13.75 23.8 16.15 28h27.45c0-1.55-.4-3.1-1.2-4.5z" fill="#ffba00"/>
              </svg>
              <span>Carpeta Drive</span>
              <ExternalLink className="w-3.5 h-3.5 text-neutral-400 group-hover:text-neutral-700" />
            </button>

            {driveNotification && (
              <div className="absolute right-0 top-12 z-30 bg-neutral-900 text-white text-xs py-2 px-3.5 rounded-xl shadow-xl whitespace-nowrap animate-in fade-in slide-in-from-top-1 border border-neutral-700">
                Carpeta en Drive: <span className="text-amber-300 font-mono font-bold">1KCdGQnnyx4KQi4sJptFvyoCpdZsS9jVq ({(detailedData.personal.apellidos || 'DOCUMENTACIÓN').toUpperCase()})</span>
              </div>
            )}
          </div>

          {/* Dossier Print Button */}
          <button
            type="button"
            onClick={() => onOpenPrintModal?.('all')}
            className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-black shadow-xs transition-all cursor-pointer active:scale-98"
            title="Generar e imprimir el dossier completo del candidato con las 5 opciones"
          >
            <Printer className="w-4 h-4 text-amber-300" />
            <span>Imprimir Dossier</span>
          </button>

          {/* Interactive General Status Badge */}
          <div className="relative">
            <button
              onClick={() => setStatusDropdownOpen(!statusDropdownOpen)}
              className={`flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-black border-2 transition-all cursor-pointer ${currentStatusStyle.bg} ${currentStatusStyle.text} ${currentStatusStyle.border} shadow-2xs`}
              title="Cambiar fase / estado general del candidato"
            >
              {currentStatusStyle.icon}
              <span>{detailedData.estadoGeneral}</span>
              <ChevronRight className="w-3.5 h-3.5 opacity-70 rotate-90" />
            </button>

            {statusDropdownOpen && (
              <div className="absolute right-0 top-12 z-30 bg-white rounded-2xl shadow-2xl border-2 border-neutral-200 py-1.5 w-48 animate-in fade-in zoom-in-95 text-xs">
                <p className="px-3 py-1 font-black uppercase tracking-wider text-neutral-400 text-[10px]">
                  Fase del Proceso
                </p>
                {(['En Proceso', 'Entrevistado', 'Apto', 'Contratado', 'Descartado'] as CandidateStatus[]).map(
                  (st) => {
                    const stStyle = statusConfig[st];
                    const isCurrent = detailedData.estadoGeneral === st;
                    return (
                      <button
                        key={st}
                        onClick={() => {
                          onUpdateStatus(st);
                          setStatusDropdownOpen(false);
                        }}
                        className={`w-full text-left px-3 py-2 font-bold flex items-center justify-between transition-colors cursor-pointer ${
                          isCurrent ? 'bg-neutral-100 font-black text-neutral-950' : 'hover:bg-neutral-50 text-neutral-800'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <span className={`w-2.5 h-2.5 rounded-full ${stStyle.bg.replace('100', '500')}`} />
                          {st}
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

    </div>
  );
};
