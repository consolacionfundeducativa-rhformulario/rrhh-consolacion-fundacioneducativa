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
  AlertTriangle,
  Filter,
} from 'lucide-react';
import { VacancyItem, Candidate, CandidateDetailed } from '../../types';
import { getSchoolsSettings, resolveSchoolRecord } from '../../utils/fundacionStorage';
import {
  CribaFilterOptions,
  DEFAULT_CRIBA_OPTIONS,
  evaluateCandidateForVacancy,
  matchesCribaOptions,
} from '../../utils/vacancyMatching';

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

  const evaluations = useMemo(() => {
    const list = allCandidates.map((cand) =>
      evaluateCandidateForVacancy(cand, candidateDetailedMap?.[cand.id], vacancy, schools)
    );
    list.sort((a, b) => {
      if (a.passesAllCriba !== b.passesAllCriba) {
        return a.passesAllCriba ? -1 : 1;
      }
      if (b.matchScore !== a.matchScore) {
        return b.matchScore - a.matchScore;
      }
      return b.candidateExperienceYears - a.candidateExperienceYears;
    });
    return list;
  }, [allCandidates, candidateDetailedMap, vacancy, schools]);

  if (!isOpen) return null;

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const strictEligibleEvaluations = evaluations.filter((ev) => ev.passesAllCriba);
  const unassignedEligibleIds = strictEligibleEvaluations
    .filter((ev) => !assignedCandidateIds.includes(ev.candidate.id))
    .map((ev) => ev.candidate.id);

  const filteredEvaluations = evaluations.filter((ev) => {
    if (!matchesCribaOptions(ev, cribaOptions)) return false;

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

  const handleAssignAllEligible = () => {
    if (unassignedEligibleIds.length === 0) return;
    if (onAssignMultipleCandidates) {
      onAssignMultipleCandidates(vacancy.id, unassignedEligibleIds);
    } else {
      unassignedEligibleIds.forEach((id) => onAssignCandidate(vacancy.id, id));
    }
    showToast(
      `¡${unassignedEligibleIds.length} candidatos que superan la criba asignados a ${vacancy.numRegistro}!`
    );
  };

  const toggleCriba = (key: keyof CribaFilterOptions) => {
    setCribaOptions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const activeRequirementsSummary = [
    vacancy.requiereMasterHabilitacion ? 'Máster/CAP' : null,
    vacancy.requiereDeca ? 'DECA' : null,
    vacancy.requiereCatalan ? 'Catalán' : null,
    vacancy.requiereIngles ? 'Inglés' : null,
  ].filter(Boolean) as string[];

  return (
    <div className="fixed inset-0 z-50 bg-neutral-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-5xl w-full my-6 shadow-2xl border-2 border-neutral-300 flex flex-col max-h-[92vh] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* TOP HEADER */}
        <div className="px-6 py-5 bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white flex items-center justify-between gap-4 shrink-0 border-b border-white/10">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center font-black shadow-md shrink-0">
              <Sparkles className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-mono font-black uppercase text-amber-300 bg-white/10 px-2 py-0.5 rounded">
                  {vacancy.numRegistro}
                </span>
                <span className="text-xs text-blue-200 font-bold truncate">
                  [{targetSchool?.codigo || vacancy.codigoColegio || '—'}]{' '}
                  {targetSchool?.nombre || vacancy.nombreColegio?.split('(')[0] || 'Sin centro'}
                  {targetSchool?.zona ? ` · Zona: ${targetSchool.zona}` : ''}
                </span>
              </div>
              <h3 className="text-base sm:text-lg font-black text-white mt-0.5">
                Selector Automático y Criba de Candidatos
              </h3>
              <p className="text-xs text-blue-200 font-medium truncate">
                Plaza: {vacancy.puestoVacante || 'Sin denominación'} · Etapa: {vacancy.etapa || '—'} ·{' '}
                {vacancy.etapa === 'PAS'
                  ? vacancy.subcategoriaPas || vacancy.nombreAsignatura || 'Sin especialidad'
                  : vacancy.nombreAsignatura || 'Sin especialidad'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {unassignedEligibleIds.length > 0 && (
              <button
                type="button"
                onClick={handleAssignAllEligible}
                className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
                title="Asignar automáticamente solo a los candidatos que pasan los 3 pilares de criba"
              >
                <Sparkles className="w-4 h-4" />
                <span>Asignar elegibles ({unassignedEligibleIds.length})</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="p-2.5 rounded-2xl bg-white/10 hover:bg-rose-600 text-white transition-colors cursor-pointer"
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

        {/* CRIBA CRITERIA BAR & ACTIVE FILTERS */}
        <div className="px-6 py-3.5 bg-slate-50 border-b border-neutral-200 space-y-3 text-xs shrink-0">
          {/* Active Criba Toggles */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-black text-slate-800 uppercase tracking-wider text-[11px]">
              <Filter className="w-3.5 h-3.5 text-blue-700" />
              <span>Criba automática obligatoria:</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => toggleCriba('enforceZona')}
                className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                  cribaOptions.enforceZona
                    ? 'bg-blue-600 text-white border-blue-700 shadow-2xs'
                    : 'bg-white text-neutral-600 border-neutral-300 hover:bg-neutral-100'
                }`}
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>1. Zona / Interés CV</span>
              </button>

              <button
                type="button"
                onClick={() => toggleCriba('enforceTitulacion')}
                className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                  cribaOptions.enforceTitulacion
                    ? 'bg-emerald-600 text-white border-emerald-700 shadow-2xs'
                    : 'bg-white text-neutral-600 border-neutral-300 hover:bg-neutral-100'
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5" />
                <span>2. Titulación y Etapa</span>
              </button>

              <button
                type="button"
                onClick={() => toggleCriba('enforceExperiencia')}
                className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                  cribaOptions.enforceExperiencia
                    ? 'bg-amber-600 text-white border-amber-700 shadow-2xs'
                    : 'bg-white text-neutral-600 border-neutral-300 hover:bg-neutral-100'
                }`}
              >
                <Briefcase className="w-3.5 h-3.5" />
                <span>3a. Experiencia ({vacancy.experienciaMinima || 0}+ a.)</span>
              </button>

              <button
                type="button"
                onClick={() => toggleCriba('enforceRequisitos')}
                className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                  cribaOptions.enforceRequisitos
                    ? 'bg-purple-600 text-white border-purple-700 shadow-2xs'
                    : 'bg-white text-neutral-600 border-neutral-300 hover:bg-neutral-100'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>
                  3b. Requisitos{' '}
                  {activeRequirementsSummary.length > 0
                    ? `(${activeRequirementsSummary.join(', ')})`
                    : '(Ninguno extra)'}
                </span>
              </button>
            </div>
          </div>

          {/* Search and Summary Counts */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar por nombre, titulación, ciudad o colegio de interés..."
                className="w-full pl-10 pr-4 py-2 text-xs font-semibold rounded-xl border border-neutral-300 focus:outline-none focus:border-blue-600 bg-white text-neutral-900"
              />
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-neutral-300">
                <span className="font-bold text-neutral-700">Afinidad mín.:</span>
                <select
                  value={minAfinidad}
                  onChange={(e) => setMinAfinidad(parseInt(e.target.value, 10))}
                  className="bg-transparent font-black text-blue-900 focus:outline-none cursor-pointer"
                >
                  <option value="0">Todas (0%)</option>
                  <option value="60">Media (≥ 60%)</option>
                  <option value="75">Alta (≥ 75%)</option>
                  <option value="85">Excelente (≥ 85%)</option>
                </select>
              </div>

              <span className="text-xs font-black text-emerald-900 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200">
                {strictEligibleEvaluations.length} pasan toda la criba · Mostrando {filteredEvaluations.length} de{' '}
                {allCandidates.length}
              </span>
            </div>
          </div>
        </div>

        {/* CANDIDATE RANKING LIST */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-3 bg-neutral-50/60">
          {filteredEvaluations.length === 0 ? (
            <div className="p-10 text-center text-neutral-500 bg-white rounded-3xl border border-neutral-200 space-y-3">
              <Users className="w-11 h-11 text-neutral-300 mx-auto" />
              <div>
                <p className="font-black text-base text-neutral-900">
                  Ningún candidato cumple todos los filtros de criba activos
                </p>
                <p className="text-xs text-neutral-500 mt-1 max-w-lg mx-auto">
                  Se están exigiendo los criterios de Zona geográfica/centros de interés del CV, Titulación/Etapa,{' '}
                  {vacancy.experienciaMinima || 0} años de experiencia
                  {activeRequirementsSummary.length > 0
                    ? ` y requisitos (${activeRequirementsSummary.join(', ')})`
                    : ''}
                  . Puedes desactivar temporalmente algún filtro superior para revisar perfiles cercanos.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setCribaOptions({
                    enforceZona: false,
                    enforceTitulacion: false,
                    enforceExperiencia: false,
                    enforceRequisitos: false,
                  })
                }
                className="px-4 py-2 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-xs font-bold cursor-pointer"
              >
                Ver todos los candidatos sin criba para diagnosticar descartes
              </button>
            </div>
          ) : (
            filteredEvaluations.map((ev, index) => {
              const isAssigned = assignedCandidateIds.includes(ev.candidate.id);

              return (
                <div
                  key={ev.candidate.id}
                  className={`p-4 sm:p-5 rounded-2xl border-2 transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white ${
                    isAssigned
                      ? 'border-purple-300 bg-purple-50/40'
                      : ev.passesAllCriba
                      ? 'border-emerald-200 hover:border-blue-400 shadow-2xs'
                      : 'border-neutral-200 opacity-90'
                  }`}
                >
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    {/* Rank Number Badge */}
                    <div
                      className={`w-9 h-9 rounded-xl font-black text-xs flex items-center justify-center shrink-0 shadow-2xs ${
                        !ev.passesAllCriba
                          ? 'bg-rose-100 text-rose-800 border border-rose-200'
                          : index === 0
                          ? 'bg-amber-400 text-slate-950'
                          : index === 1
                          ? 'bg-slate-300 text-slate-900'
                          : index === 2
                          ? 'bg-amber-700 text-white'
                          : 'bg-neutral-100 text-neutral-700'
                      }`}
                    >
                      #{index + 1}
                    </div>

                    <div className="min-w-0 flex-1 space-y-2">
                      {/* Header Name + Score + Assigned */}
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="font-black text-sm sm:text-base text-neutral-950">
                          {ev.candidate.name}
                        </h4>
                        <span className="text-[11px] font-mono font-bold text-neutral-500">
                          ({ev.detailed.refId})
                        </span>
                        {ev.passesAllCriba ? (
                          <span className="text-[10px] font-black text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded border border-emerald-300">
                            ✓ Apto Criba Completa ({ev.afinidad}%)
                          </span>
                        ) : (
                          <span className="text-[10px] font-black text-rose-800 bg-rose-50 px-2 py-0.5 rounded border border-rose-200 flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" />
                            <span>No pasa criba ({ev.afinidad}%)</span>
                          </span>
                        )}
                        {isAssigned && (
                          <span className="text-[10px] font-black text-purple-800 bg-purple-100 px-2 py-0.5 rounded border border-purple-200">
                            ✓ Asignado a esta plaza
                          </span>
                        )}
                      </div>

                      {/* 3-Pillar Breakdown */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-[11px]">
                        {/* Pilar 1: Zona */}
                        <div
                          className={`px-2.5 py-1.5 rounded-xl border ${
                            ev.passesZona
                              ? 'bg-blue-50/70 border-blue-200 text-blue-950'
                              : 'bg-rose-50/80 border-rose-200 text-rose-950'
                          }`}
                        >
                          <span className="font-black block">
                            1. Zona/Interés: {ev.passesZona ? '✓' : '✕'} {ev.zoneLabel}
                          </span>
                          <span className="text-[10px] opacity-80 block truncate">
                            {ev.candidateInterestSchools.length > 0
                              ? `Colegios CV: ${ev.candidateInterestSchools.join(', ')}`
                              : ev.candidateResidence
                              ? `Localidad: ${ev.candidateResidence}`
                              : 'Sin centros ni localidad en CV'}
                          </span>
                        </div>

                        {/* Pilar 2: Titulación */}
                        <div
                          className={`px-2.5 py-1.5 rounded-xl border ${
                            ev.passesTitulacion
                              ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                              : 'bg-rose-50/80 border-rose-200 text-rose-950'
                          }`}
                        >
                          <span className="font-black block truncate" title={ev.candidateTitulacion}>
                            2. Titulación: {ev.passesTitulacion ? '✓' : '✕'} {ev.candidateTitulacion}
                          </span>
                          <span className="text-[10px] opacity-80 block truncate">
                            Etapas CV: {ev.candidateEtapas.join(', ')} · {ev.titulationLabel}
                          </span>
                        </div>

                        {/* Pilar 3: Experiencia & Requisitos */}
                        <div
                          className={`px-2.5 py-1.5 rounded-xl border ${
                            ev.passesExperiencia && ev.passesRequisitos
                              ? 'bg-amber-50/70 border-amber-200 text-amber-950'
                              : 'bg-rose-50/80 border-rose-200 text-rose-950'
                          }`}
                        >
                          <span className="font-black block">
                            3. Exp: {ev.candidateExperienceYears}a{' '}
                            {ev.passesExperiencia ? '✓' : `(Req. ${ev.requiredExperienceYears}a ✕)`}
                          </span>
                          <span className="text-[10px] opacity-80 block truncate">
                            {ev.failedReasons.length > 0
                              ? ev.failedReasons.filter((r) => !r.startsWith('Zona') && !r.startsWith('Titulación')).join(' · ') || 'Cumple experiencia'
                              : 'Cumple todos los requisitos'}
                          </span>
                        </div>
                      </div>

                      {/* Specific Requirement Badges (Máster / DECA / Catalán / Inglés) */}
                      <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
                        <span
                          className={`font-semibold px-2 py-0.5 rounded border ${
                            vacancy.requiereMasterHabilitacion
                              ? ev.hasMaster
                                ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                                : 'bg-rose-50 text-rose-800 border-rose-200'
                              : 'bg-neutral-100 text-neutral-700 border-neutral-200'
                          }`}
                        >
                          Máster: {ev.hasMaster ? 'Sí' : 'No'}
                        </span>
                        <span
                          className={`font-semibold px-2 py-0.5 rounded border ${
                            vacancy.requiereDeca
                              ? ev.hasDeca
                                ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                                : 'bg-rose-50 text-rose-800 border-rose-200'
                              : 'bg-neutral-100 text-neutral-700 border-neutral-200'
                          }`}
                        >
                          DECA: {ev.hasDeca ? 'Sí' : 'No'}
                        </span>
                        <span
                          className={`font-semibold px-2 py-0.5 rounded border ${
                            vacancy.requiereCatalan
                              ? ev.hasCatalan
                                ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                                : 'bg-rose-50 text-rose-800 border-rose-200'
                              : 'bg-neutral-100 text-neutral-700 border-neutral-200'
                          }`}
                        >
                          Catalán: {ev.hasCatalan ? ev.catalanLevel : 'No'}
                        </span>
                        <span
                          className={`font-semibold px-2 py-0.5 rounded border ${
                            vacancy.requiereIngles
                              ? ev.hasIngles
                                ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                                : 'bg-rose-50 text-rose-800 border-rose-200'
                              : 'bg-neutral-100 text-neutral-700 border-neutral-200'
                          }`}
                        >
                          Inglés: {ev.hasIngles ? ev.inglesLevel : ev.inglesLevel || 'Sin acreditar'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 shrink-0 self-end lg:self-center">
                    {onOpenCandidateProfile && (
                      <button
                        type="button"
                        onClick={() => onOpenCandidateProfile(ev.candidate.id)}
                        className="px-3 py-2 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                        title="Abrir expediente completo del candidato"
                      >
                        <ExternalLink className="w-3.5 h-3.5 text-neutral-600" />
                        <span>Ver Ficha</span>
                      </button>
                    )}

                    {!isAssigned ? (
                      <button
                        type="button"
                        onClick={() => {
                          onAssignCandidate(vacancy.id, ev.candidate.id);
                          showToast(`¡Candidato/a ${ev.candidate.name} asignado/a a la vacante!`);
                        }}
                        className={`px-4 py-2 rounded-xl text-white text-xs font-black shadow-xs transition-all active:scale-98 flex items-center gap-1.5 cursor-pointer ${
                          ev.passesAllCriba
                            ? 'bg-blue-600 hover:bg-blue-700'
                            : 'bg-amber-600 hover:bg-amber-700'
                        }`}
                      >
                        <Plus className="w-4 h-4 text-amber-200" />
                        <span>{ev.passesAllCriba ? 'Asignar a Plaza' : 'Asignar igualmente'}</span>
                      </button>
                    ) : (
                      <span className="px-4 py-2 rounded-xl bg-purple-100 text-purple-900 text-xs font-black border border-purple-200 flex items-center gap-1.5">
                        <Check className="w-4 h-4 text-purple-700" />
                        <span>Asignado</span>
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* FOOTER */}
        <div className="px-6 py-4 bg-white border-t border-neutral-200 flex flex-wrap items-center justify-between gap-3 text-xs text-neutral-500 shrink-0">
          <span>
            Criba automática sobre Zona/Interés CV ({vacancy.codigoColegio || 'Centro'}), Titulación/Etapa, Experiencia (
            {vacancy.experienciaMinima || 0}+ años) y Requisitos.
          </span>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-neutral-900 text-white font-black hover:bg-neutral-800 cursor-pointer"
          >
            Cerrar Asistente
          </button>
        </div>
      </div>
    </div>
  );
};
