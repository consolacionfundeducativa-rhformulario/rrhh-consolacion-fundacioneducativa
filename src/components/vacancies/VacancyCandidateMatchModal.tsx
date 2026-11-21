import React, { useMemo, useState } from 'react';
import {
  X,
  Sparkles,
  Users,
  Search,
  CheckCircle,
  ExternalLink,
  Plus,
  Check,
  MapPin,
  GraduationCap,
  Briefcase,
  ShieldCheck,
  RotateCcw,
} from 'lucide-react';
import { VacancyItem, Candidate, CandidateDetailed } from '../../types';
import { getSchoolsSettings, resolveSchoolRecord } from '../../utils/fundacionStorage';
import { TAXONOMY_ZONAS } from '../../data/reportsMock';
import {
  CribaFilterOptions,
  DEFAULT_CRIBA_OPTIONS,
  compareCandidateEvaluations,
  evaluateCandidateForVacancy,
  matchesCribaOptions,
} from '../../utils/vacancyMatching';
import { CandidateColegiosInteresBadge } from './CandidateColegiosInteresBadge';

interface VacancyCandidateMatchModalProps {
  isOpen: boolean;
  onClose: () => void;
  vacancy: VacancyItem;
  allCandidates: Candidate[];
  candidateDetailedMap?: Record<string, CandidateDetailed>;
  onAssignCandidate: (vacancyId: string, candidateId: string) => void;
  onAssignMultipleCandidates?: (vacancyId: string, candidateIds: string[]) => void;
  onOpenCandidateProfile?: (candidateId: string) => void;
  assignedCandidateIds?: string[];
}

export const VacancyCandidateMatchModal: React.FC<VacancyCandidateMatchModalProps> = ({
  isOpen,
  onClose,
  vacancy,
  allCandidates,
  candidateDetailedMap,
  onAssignCandidate,
  onAssignMultipleCandidates,
  onOpenCandidateProfile,
  assignedCandidateIds = [],
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [minAfinidad, setMinAfinidad] = useState<number>(0);
  const [cribaOptions, setCribaOptions] = useState<CribaFilterOptions>(DEFAULT_CRIBA_OPTIONS);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const schools = useMemo(() => getSchoolsSettings(), [isOpen, vacancy.codigoColegio]);
  const targetSchool = useMemo(
    () => resolveSchoolRecord(vacancy.codigoColegio, vacancy.nombreColegio, schools),
    [vacancy.codigoColegio, vacancy.nombreColegio, schools]
  );

  const sortedSchools = useMemo(
    () =>
      [...schools].sort((a, b) =>
        (a.codigo || '').localeCompare(b.codigo || '', undefined, { numeric: true })
      ),
    [schools]
  );

  const evaluations = useMemo(() => {
    const list = allCandidates.map((cand) =>
      evaluateCandidateForVacancy(cand, candidateDetailedMap?.[cand.id], vacancy, schools)
    );
    list.sort(compareCandidateEvaluations);
    return list;
  }, [allCandidates, candidateDetailedMap, vacancy, schools]);

  if (!isOpen) return null;

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3200);
  };

  const filteredEvaluations = evaluations.filter((ev) => {
    if (!matchesCribaOptions(ev, cribaOptions, schools)) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = ev.candidate.name.toLowerCase().includes(q);
      const matchSpec = ev.candidate.specialty.toLowerCase().includes(q);
      const matchTit = ev.candidateTitulacion.toLowerCase().includes(q);
      const matchCity = ev.candidateResidence.toLowerCase().includes(q);
      const matchInterests = ev.candidateInterestSchools.some((s) => s.toLowerCase().includes(q));
      if (!matchName && !matchSpec && !matchTit && !matchCity && !matchInterests) return false;
    }

    if (ev.afinidad < minAfinidad) return false;
    return true;
  });

  const unassignedFilteredIds = filteredEvaluations
    .filter((ev) => !assignedCandidateIds.includes(ev.candidate.id))
    .map((ev) => ev.candidate.id);

  const strictEligibleCount = evaluations.filter((ev) => ev.passesAllCriba).length;

  const locationDropdownValue = cribaOptions.filterSchoolId
    ? `school:${cribaOptions.filterSchoolId}`
    : cribaOptions.filterZonaId
    ? `zona:${cribaOptions.filterZonaId}`
    : !cribaOptions.enforceZona
    ? 'any_location'
    : cribaOptions.zonaMode === 'exact_school_only'
    ? 'exact_school_only'
    : 'zona_or_school';

  const handleLocationDropdownChange = (val: string) => {
    if (val === 'zona_or_school') {
      setCribaOptions((prev) => ({
        ...prev,
        enforceZona: true,
        zonaMode: 'zona_or_school',
        filterZonaId: '',
        filterSchoolId: '',
      }));
    } else if (val === 'exact_school_only') {
      setCribaOptions((prev) => ({
        ...prev,
        enforceZona: true,
        zonaMode: 'exact_school_only',
        filterZonaId: '',
        filterSchoolId: '',
      }));
    } else if (val === 'any_location') {
      setCribaOptions((prev) => ({
        ...prev,
        enforceZona: false,
        zonaMode: 'zona_or_school',
        filterZonaId: '',
        filterSchoolId: '',
      }));
    } else if (val.startsWith('zona:')) {
      setCribaOptions((prev) => ({
        ...prev,
        enforceZona: true,
        zonaMode: 'zona_or_school',
        filterZonaId: val.slice(5),
        filterSchoolId: '',
      }));
    } else if (val.startsWith('school:')) {
      setCribaOptions((prev) => ({
        ...prev,
        enforceZona: true,
        zonaMode: 'zona_or_school',
        filterZonaId: '',
        filterSchoolId: val.slice(7),
      }));
    }
  };

  const handleAssignFiltered = () => {
    if (unassignedFilteredIds.length === 0) return;
    if (onAssignMultipleCandidates) {
      onAssignMultipleCandidates(vacancy.id, unassignedFilteredIds);
    } else {
      unassignedFilteredIds.forEach((id) => onAssignCandidate(vacancy.id, id));
    }
    showToast(`${unassignedFilteredIds.length} candidatos asignados a ${vacancy.numRegistro}`);
  };

  const toggleCriba = (
    key: 'enforceTitulacion' | 'enforceExperiencia' | 'enforceRequisitos'
  ) => {
    setCribaOptions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleResetFilters = () => {
    setCribaOptions(DEFAULT_CRIBA_OPTIONS);
    setSearchQuery('');
    setMinAfinidad(0);
  };

  const activeRequirementsSummary = [
    vacancy.requiereMasterHabilitacion ? 'Máster' : null,
    vacancy.requiereDeca ? 'DECA' : null,
    vacancy.requiereCatalan ? 'Catalán' : null,
    vacancy.requiereIngles ? 'Inglés' : null,
  ].filter(Boolean) as string[];

  const hasCustomFilters =
    locationDropdownValue !== 'zona_or_school' ||
    !cribaOptions.enforceTitulacion ||
    !cribaOptions.enforceExperiencia ||
    !cribaOptions.enforceRequisitos ||
    searchQuery.trim() !== '' ||
    minAfinidad > 0;

  return (
    <div className="fixed inset-0 z-50 bg-neutral-950/65 backdrop-blur-xs flex items-center justify-center p-2 sm:p-5 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-5xl w-full my-4 shadow-2xl border border-neutral-200 flex flex-col max-h-[92vh] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* CABECERA CLARA Y SENCILLA */}
        <div className="px-6 py-5 bg-white border-b border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-mono font-bold text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-lg border border-blue-200">
                {vacancy.numRegistro}
              </span>
              <span className="text-xs font-semibold text-neutral-700 truncate">
                {targetSchool?.nombre || vacancy.nombreColegio?.split('(')[0] || 'Sin centro'}
              </span>
              {targetSchool && (
                <>
                  <span className="text-neutral-300">·</span>
                  <span className="text-xs text-neutral-600">
                    {targetSchool.ciudad} ({targetSchool.provincia})
                  </span>
                  <span className="text-neutral-300">·</span>
                  <span className="text-xs font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-200">
                    Zona {targetSchool.zona}
                  </span>
                </>
              )}
            </div>
            <h3 className="text-xl font-black text-neutral-950">
              Selección de candidatos
            </h3>
            <p className="text-xs sm:text-sm text-neutral-600 truncate">
              {vacancy.puestoVacante || 'Sin denominación'}
              {vacancy.etapa ? ` · ${vacancy.etapa}` : ''}
              {(vacancy.etapa === 'PAS' ? vacancy.subcategoriaPas : vacancy.nombreAsignatura)
                ? ` · ${vacancy.etapa === 'PAS' ? vacancy.subcategoriaPas : vacancy.nombreAsignatura}`
                : ''}
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {unassignedFilteredIds.length > 0 && (
              <button
                type="button"
                onClick={handleAssignFiltered}
                className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold shadow-sm transition-all flex items-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-amber-200" />
                <span>Asignar aptos ({unassignedFilteredIds.length})</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2.5 rounded-xl text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 transition-colors cursor-pointer"
              aria-label="Cerrar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {toastMessage && (
          <div className="bg-emerald-600 text-white px-6 py-2.5 text-xs font-bold flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-200" />
              <span>{toastMessage}</span>
            </div>
            <button onClick={() => setToastMessage(null)} className="text-white/80 hover:text-white cursor-pointer">
              ✕
            </button>
          </div>
        )}

        {/* BARRA DE FILTROS AMIGABLE Y COMPACTA */}
        <div className="px-6 py-4 bg-neutral-50 border-b border-neutral-200 space-y-3 shrink-0">
          {/* Fila 1: Buscador + Desplegable único de Zona / Colegio de interés + Contador */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
            <div className="md:col-span-5 relative">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar por nombre, titulación o colegio..."
                className="w-full h-10 pl-10 pr-8 text-sm rounded-xl border border-neutral-300 focus:outline-none focus:border-blue-600 bg-white text-neutral-900"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="md:col-span-5 relative flex items-center">
              <MapPin className="w-4 h-4 text-blue-600 absolute left-3.5 pointer-events-none" />
              <select
                aria-label="Filtrar por Zona o Colegio de interés"
                value={locationDropdownValue}
                onChange={(e) => handleLocationDropdownChange(e.target.value)}
                className="w-full h-10 pl-10 pr-3 rounded-xl border border-neutral-300 bg-white text-sm font-semibold text-neutral-800 focus:outline-none focus:border-blue-600 cursor-pointer truncate"
              >
                <option value="zona_or_school">Colegio de la vacante o su zona</option>
                <option value="exact_school_only">Solo este colegio exacto</option>
                <option value="any_location">Cualquier zona (sin filtro)</option>
                <optgroup label="Por zona de interés">
                  {TAXONOMY_ZONAS.filter((z) => z.id !== 'zona-sin-sede').map((z) => (
                    <option key={z.id} value={`zona:${z.id}`}>
                      Zona: {z.name}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Por colegio de interés concreto">
                  {sortedSchools.map((s) => (
                    <option key={s.id} value={`school:${s.id}`}>
                      [{s.codigo}] {s.nombre.replace(/^Colegio\s*/i, '').trim()} ({s.ciudad})
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>

            <div className="md:col-span-2 text-right">
              <span className="inline-flex items-center px-3 py-1.5 rounded-xl bg-white border border-neutral-200 text-xs font-bold text-neutral-700">
                {filteredEvaluations.length} de {allCandidates.length}
              </span>
            </div>
          </div>

          {/* Fila 2: Criterios sencillos + Afinidad + Reset */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-neutral-500 font-semibold mr-1">Criterios:</span>

              <button
                type="button"
                onClick={() => toggleCriba('enforceTitulacion')}
                className={`px-3 py-1.5 rounded-lg border font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                  cribaOptions.enforceTitulacion
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                    : 'bg-white text-neutral-600 border-neutral-300 hover:bg-neutral-100'
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5" />
                <span>Titulación y etapa</span>
              </button>

              <button
                type="button"
                onClick={() => toggleCriba('enforceExperiencia')}
                className={`px-3 py-1.5 rounded-lg border font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                  cribaOptions.enforceExperiencia
                    ? 'bg-amber-50 text-amber-800 border-amber-300'
                    : 'bg-white text-neutral-600 border-neutral-300 hover:bg-neutral-100'
                }`}
              >
                <Briefcase className="w-3.5 h-3.5" />
                <span>Experiencia ({vacancy.experienciaMinima || 0}+ años)</span>
              </button>

              <button
                type="button"
                onClick={() => toggleCriba('enforceRequisitos')}
                className={`px-3 py-1.5 rounded-lg border font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                  cribaOptions.enforceRequisitos
                    ? 'bg-purple-50 text-purple-800 border-purple-300'
                    : 'bg-white text-neutral-600 border-neutral-300 hover:bg-neutral-100'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>
                  Requisitos
                  {activeRequirementsSummary.length > 0
                    ? ` (${activeRequirementsSummary.join(', ')})`
                    : ''}
                </span>
              </button>
            </div>

            <div className="flex items-center gap-2.5">
              <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-lg border border-neutral-300">
                <span className="text-neutral-500">Afinidad:</span>
                <select
                  value={minAfinidad}
                  onChange={(e) => setMinAfinidad(parseInt(e.target.value, 10))}
                  className="bg-transparent font-semibold text-neutral-900 focus:outline-none cursor-pointer"
                >
                  <option value="0">Todas</option>
                  <option value="60">≥ 60%</option>
                  <option value="75">≥ 75%</option>
                  <option value="85">≥ 85%</option>
                </select>
              </div>

              {hasCustomFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="inline-flex items-center gap-1 text-blue-700 hover:underline font-semibold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restablecer</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* LISTADO LIMPIO Y ESPACIOSO DE CANDIDATOS */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-3 bg-white">
          {filteredEvaluations.length === 0 ? (
            <div className="py-12 px-6 text-center text-neutral-500 bg-neutral-50 rounded-2xl border border-neutral-200 space-y-3">
              <Users className="w-10 h-10 text-neutral-300 mx-auto" />
              <div>
                <p className="font-bold text-base text-neutral-900">
                  No hay candidatos que coincidan con estos filtros
                </p>
                <p className="text-xs sm:text-sm text-neutral-500 mt-1 max-w-md mx-auto">
                  Prueba ampliando el filtro de ubicación o desactivando algún criterio para ver más perfiles disponibles.
                </p>
              </div>
              <div className="flex items-center justify-center gap-2 flex-wrap pt-1">
                <button
                  type="button"
                  onClick={() =>
                    setCribaOptions({
                      enforceZona: false,
                      enforceTitulacion: false,
                      enforceExperiencia: false,
                      enforceRequisitos: false,
                      zonaMode: 'zona_or_school',
                      filterZonaId: '',
                      filterSchoolId: '',
                    })
                  }
                  className="px-4 py-2 rounded-xl bg-white border border-neutral-300 hover:bg-neutral-100 text-neutral-800 text-xs font-bold cursor-pointer"
                >
                  Ver todos los candidatos ({allCandidates.length})
                </button>
              </div>
            </div>
          ) : (
            filteredEvaluations.map((ev) => {
              const isAssigned = assignedCandidateIds.includes(ev.candidate.id);

              return (
                <div
                  key={ev.candidate.id}
                  className={`p-4 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                    isAssigned
                      ? 'border-purple-200 bg-purple-50/35'
                      : ev.passesAllCriba
                      ? 'border-neutral-200 hover:border-blue-300 bg-white'
                      : 'border-neutral-200/80 bg-neutral-50/50'
                  }`}
                >
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    {/* Avatar sencillo */}
                    <div
                      className={`w-10 h-10 rounded-full font-bold text-xs flex items-center justify-center shrink-0 ${
                        ev.passesAllCriba
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-neutral-200 text-neutral-700'
                      }`}
                    >
                      {ev.candidate.name
                        .split(' ')
                        .map((n) => n[0])
                        .slice(0, 2)
                        .join('')}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      {/* Nombre + Estado claro */}
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="font-bold text-sm sm:text-base text-neutral-950">
                          {ev.candidate.name}
                        </h4>

                        {ev.passesAllCriba ? (
                          <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                            Apto · {ev.afinidad}%
                          </span>
                        ) : (
                          <span
                            className="text-xs font-medium text-amber-800 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200"
                            title={ev.failedReasons.join(' | ')}
                          >
                            {ev.failedReasons[0] || `Afinidad ${ev.afinidad}%`}
                          </span>
                        )}

                        {ev.zoneStatus === 'exact_school' && (
                          <span className="text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                            Colegio exacto
                          </span>
                        )}
                        {ev.zoneStatus === 'zone_match' && (
                          <span className="text-[11px] font-semibold text-blue-800 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200">
                            Misma zona ({targetSchool?.zona || ev.vacancyZoneLabel})
                          </span>
                        )}
                        {ev.zoneStatus === 'residence_match' && (
                          <span className="text-[11px] font-medium text-neutral-700 bg-neutral-100 px-2 py-0.5 rounded-full border border-neutral-200">
                            Reside en zona
                          </span>
                        )}

                        {isAssigned && (
                          <span className="text-xs font-semibold text-purple-700 bg-purple-50 px-2.5 py-0.5 rounded-full border border-purple-200">
                            ✓ Asignado
                          </span>
                        )}
                      </div>

                      {/* Titulación, experiencia y requisitos relevantes en una línea limpia */}
                      <div className="flex items-center gap-2 flex-wrap text-xs text-neutral-600">
                        <span className="font-medium text-neutral-800">
                          {ev.candidateTitulacion}
                        </span>
                        <span className="text-neutral-300">·</span>
                        <span>{ev.candidateExperienceYears} años exp.</span>

                        {(vacancy.requiereMasterHabilitacion || ev.hasMaster) && (
                          <>
                            <span className="text-neutral-300">·</span>
                            <span className={ev.passesMaster ? 'text-emerald-700 font-medium' : 'text-rose-700 font-medium'}>
                              Máster: {ev.hasMaster ? 'Sí' : 'No'}
                            </span>
                          </>
                        )}
                        {(vacancy.requiereDeca || ev.hasDeca) && (
                          <>
                            <span className="text-neutral-300">·</span>
                            <span className={ev.passesDeca ? 'text-emerald-700 font-medium' : 'text-rose-700 font-medium'}>
                              DECA: {ev.hasDeca ? 'Sí' : 'No'}
                            </span>
                          </>
                        )}
                        {(vacancy.requiereCatalan || ev.hasCatalan) && (
                          <>
                            <span className="text-neutral-300">·</span>
                            <span className={ev.passesCatalan ? 'text-emerald-700 font-medium' : 'text-rose-700 font-medium'}>
                              Catalán: {ev.hasCatalan ? ev.catalanLevel : 'No'}
                            </span>
                          </>
                        )}
                        {(vacancy.requiereIngles || ev.hasIngles) && (
                          <>
                            <span className="text-neutral-300">·</span>
                            <span className={ev.passesIngles ? 'text-emerald-700 font-medium' : 'text-rose-700 font-medium'}>
                              Inglés: {ev.hasIngles ? ev.inglesLevel : 'No'}
                            </span>
                          </>
                        )}
                      </div>

                      {/* Colegios de interés: visible y con tarjeta completa al pasar el ratón */}
                      <CandidateColegiosInteresBadge
                        evaluation={ev}
                        targetSchool={targetSchool}
                        vacancyCode={vacancy.codigoColegio}
                        vacancyName={vacancy.nombreColegio}
                        compact
                      />
                    </div>
                  </div>

                  {/* Acciones simples a la derecha */}
                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    {onOpenCandidateProfile && (
                      <button
                        type="button"
                        onClick={() => onOpenCandidateProfile(ev.candidate.id)}
                        className="px-3 py-2 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-700 text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Ver ficha</span>
                      </button>
                    )}

                    {!isAssigned ? (
                      <button
                        type="button"
                        onClick={() => {
                          onAssignCandidate(vacancy.id, ev.candidate.id);
                          showToast(`${ev.candidate.name} asignado/a a la vacante`);
                        }}
                        className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Asignar</span>
                      </button>
                    ) : (
                      <span className="px-3.5 py-2 rounded-xl bg-purple-100 text-purple-800 text-xs font-bold flex items-center gap-1.5">
                        <Check className="w-3.5 h-3.5" />
                        <span>Asignado</span>
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* PIE SENCILLO */}
        <div className="px-6 py-3.5 bg-neutral-50 border-t border-neutral-200 flex items-center justify-between gap-3 text-xs text-neutral-500 shrink-0">
          <span>
            {strictEligibleCount} candidatos cumplen todos los requisitos de la vacante.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white font-bold cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
