import React, { useState } from 'react';
import {
  X,
  Sparkles,
  Users,
  Search,
  Award,
  CheckCircle,
  ExternalLink,
  Plus,
  Check,
  Building,
  GraduationCap,
  Star,
  ShieldCheck
} from 'lucide-react';
import { VacancyItem, Candidate } from '../../types';
import { getCandidateDetails } from '../../data/candidateDetailsMock';
import { buildValoracionAutomatica } from '../../utils/candidateScoring';
import { resolveSchoolRecord } from '../../utils/fundacionStorage';

interface VacancyCandidateMatchModalProps {
  isOpen: boolean;
  onClose: () => void;
  vacancy: VacancyItem;
  allCandidates: Candidate[];
  onAssignCandidate: (vacancyId: string, candidateId: string) => void;
  onOpenCandidateProfile?: (candidateId: string) => void;
  assignedCandidateIds?: string[];
}

export const VacancyCandidateMatchModal: React.FC<VacancyCandidateMatchModalProps> = ({
  isOpen,
  onClose,
  vacancy,
  allCandidates,
  onAssignCandidate,
  onOpenCandidateProfile,
  assignedCandidateIds = [],
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [minAfinidad, setMinAfinidad] = useState<number>(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Automatically compute score and sort candidates by competencies / automatic valuation
  const scoredCandidates = allCandidates.map((cand) => {
    const detailed = getCandidateDetails(cand);
    const tipo = vacancy.etapa === 'PAS' ? 'pas' : 'docente';
    const autoVal = buildValoracionAutomatica(detailed, tipo);

    // Calculate match boost if specialty matches vacancy
    const vacancyTitleLower = (vacancy.puestoVacante + ' ' + vacancy.nombreAsignatura).toLowerCase();
    const candSpecLower = (cand.specialty + ' ' + cand.department + ' ' + cand.education).toLowerCase();
    
    let matchBonus = 0;
    if (vacancyTitleLower.split(' ').some((word) => word.length > 3 && candSpecLower.includes(word))) {
      matchBonus = 1.2;
    }

    const finalScore = Math.min(10, parseFloat((autoVal.puntuacionGlobal + matchBonus * 0.3).toFixed(1)));
    const afinidad = Math.round(finalScore * 10);

    return {
      cand,
      detailed,
      autoVal,
      finalScore,
      afinidad,
    };
  });

  // Sort descending by highest competencies and automatic valuation score
  scoredCandidates.sort((a, b) => b.finalScore - a.finalScore);

  const filteredScored = scoredCandidates.filter((item) => {
    const matchesSearch =
      item.cand.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.cand.specialty.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.cand.department.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.detailed.personal.ciudad.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesAfinidad = item.afinidad >= minAfinidad;
    return matchesSearch && matchesAfinidad;
  });

  return (
    <div className="fixed inset-0 z-50 bg-neutral-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-4xl w-full my-6 shadow-2xl border-2 border-neutral-300 flex flex-col max-h-[92vh] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        
        {/* TOP HEADER */}
        <div className="px-6 py-5 bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white flex items-center justify-between shrink-0 border-b border-white/10">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center font-black shadow-md">
              <Sparkles className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono font-black uppercase text-amber-300 bg-white/10 px-2 py-0.5 rounded">
                  {vacancy.numRegistro}
                </span>
                {(() => {
                  const school = resolveSchoolRecord(vacancy.codigoColegio, vacancy.nombreColegio);
                  return (
                    <span className="text-xs text-blue-200 font-bold">
                      [{school?.codigo || vacancy.codigoColegio}] {school?.nombre || vacancy.nombreColegio.split('(')[0]}
                    </span>
                  );
                })()}
              </div>
              <h3 className="text-base sm:text-lg font-black text-white mt-0.5">
                Búsqueda y Ranking Automático de Candidatos por Competencias
              </h3>
              <p className="text-xs text-blue-200 font-medium">
                Plaza: {vacancy.puestoVacante} ({vacancy.nombreAsignatura})
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2.5 rounded-2xl bg-white/10 hover:bg-rose-600 text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {toastMessage && (
          <div className="bg-emerald-600 text-white px-6 py-2.5 text-xs font-bold flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-200" />
              <span>{toastMessage}</span>
            </div>
            <button onClick={() => setToastMessage(null)} className="text-white/80 hover:text-white cursor-pointer">✕</button>
          </div>
        )}

        {/* SEARCH AND FILTER TOOLBAR */}
        <div className="px-6 py-4 bg-neutral-100 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filtrar por nombre, especialidad o ciudad..."
              className="w-full pl-10 pr-4 py-2.5 text-xs font-semibold rounded-xl border border-neutral-300 focus:outline-none focus:border-blue-600 bg-white text-neutral-900"
            />
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 bg-white px-3 py-2 rounded-xl border border-neutral-300">
              <span className="font-bold text-neutral-700">Afinidad Mínima:</span>
              <select
                value={minAfinidad}
                onChange={(e) => setMinAfinidad(parseInt(e.target.value, 10))}
                className="bg-transparent font-black text-blue-900 focus:outline-none cursor-pointer"
              >
                <option value="0">Todas (0%)</option>
                <option value="70">Alta (≥ 70%)</option>
                <option value="85">Sobresaliente (≥ 85%)</option>
                <option value="90">Excelente (≥ 90%)</option>
              </select>
            </div>

            <span className="text-xs font-black text-neutral-700 bg-blue-50 px-3 py-2 rounded-xl border border-blue-200">
              {filteredScored.length} candidatos ordenados
            </span>
          </div>
        </div>

        {/* CANDIDATE RANKING LIST */}
        <div className="p-6 overflow-y-auto flex-1 space-y-3.5 bg-neutral-50/50">
          {filteredScored.length === 0 ? (
            <div className="p-12 text-center text-neutral-500 bg-white rounded-3xl border border-neutral-200">
              <Users className="w-12 h-12 text-neutral-300 mx-auto mb-3" />
              <p className="font-black text-base text-neutral-900">No hay candidatos que cumplan los filtros</p>
              <p className="text-xs text-neutral-500 mt-1">Pruebe a cambiar el término de búsqueda o rebajar la afinidad mínima.</p>
            </div>
          ) : (
            filteredScored.map((item, index) => {
              const isAssigned = assignedCandidateIds.includes(item.cand.id);

              return (
                <div
                  key={item.cand.id}
                  className={`p-4 sm:p-5 rounded-2xl border-2 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white ${
                    isAssigned ? 'border-purple-300 bg-purple-50/40' : 'border-neutral-200 hover:border-blue-300 shadow-2xs'
                  }`}
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    {/* Rank Number Badge */}
                    <div className={`w-9 h-9 rounded-xl font-black text-xs flex items-center justify-center shrink-0 shadow-2xs ${
                      index === 0 ? 'bg-amber-400 text-slate-950' :
                      index === 1 ? 'bg-slate-300 text-slate-900' :
                      index === 2 ? 'bg-amber-700 text-white' :
                      'bg-neutral-100 text-neutral-700'
                    }`}>
                      #{index + 1}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="font-black text-sm sm:text-base text-neutral-950 truncate">
                          {item.cand.name}
                        </h4>
                        <span className="text-[11px] font-mono font-bold text-neutral-500">
                          ({item.detailed.refId})
                        </span>
                        {isAssigned && (
                          <span className="text-[10px] font-black text-purple-800 bg-purple-100 px-2 py-0.5 rounded border border-purple-200">
                            ✓ Asignado a esta plaza
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-neutral-600 font-bold mt-0.5">
                        {item.cand.specialty} · <span className="text-neutral-500 font-normal">{item.detailed.personal.ciudad}</span>
                      </p>

                      <div className="flex items-center gap-2 mt-2 flex-wrap text-xs">
                        <span className="font-mono font-black text-blue-900 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                          ★ Baremación: {item.finalScore} / 10
                        </span>
                        <span className="font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                          {item.afinidad}% Afinidad
                        </span>
                        {(() => {
                          const hasDeca = Boolean(item.detailed.titulacion.master?.deca);
                          const catLevel = item.detailed.titulacion.idiomas?.catalan?.trim();
                          const hasCatalan = Boolean(catLevel && catLevel.toLowerCase() !== 'no' && catLevel.toLowerCase() !== 'ninguno');
                          const engLevel = item.detailed.titulacion.idiomas?.ingles?.trim();
                          const hasIngles = Boolean(engLevel && engLevel.toLowerCase() !== 'no' && engLevel.toLowerCase() !== 'ninguno');
                          return (
                            <>
                              <span className={`font-semibold px-2 py-0.5 rounded ${
                                vacancy.requiereDeca
                                  ? hasDeca
                                    ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                                    : 'bg-rose-50 text-rose-800 border border-rose-200'
                                  : 'text-neutral-700 bg-neutral-100'
                              }`}>
                                DECA: {hasDeca ? 'Sí' : 'No'}
                              </span>
                              <span className={`font-semibold px-2 py-0.5 rounded ${
                                vacancy.requiereCatalan
                                  ? hasCatalan
                                    ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                                    : 'bg-rose-50 text-rose-800 border border-rose-200'
                                  : 'text-neutral-700 bg-neutral-100'
                              }`}>
                                Catalán: {hasCatalan ? catLevel : 'No'}
                              </span>
                              <span className={`font-semibold px-2 py-0.5 rounded ${
                                vacancy.requiereIngles
                                  ? hasIngles
                                    ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                                    : 'bg-rose-50 text-rose-800 border border-rose-200'
                                  : 'text-neutral-700 bg-neutral-100'
                              }`}>
                                Inglés: {hasIngles ? engLevel : 'Sin acreditar'}
                              </span>
                            </>
                          );
                        })()}
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    {onOpenCandidateProfile && (
                      <button
                        type="button"
                        onClick={() => onOpenCandidateProfile(item.cand.id)}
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
                          onAssignCandidate(vacancy.id, item.cand.id);
                          showToast(`¡Candidato/a ${item.cand.name} asignado/a correctamente a la vacante!`);
                        }}
                        className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black shadow-xs transition-all active:scale-98 flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-4 h-4 text-amber-300" />
                        <span>Asignar a Plaza</span>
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
        <div className="px-6 py-4 bg-white border-t border-neutral-200 flex items-center justify-between text-xs text-neutral-500 shrink-0">
          <span>Ranking calculado por el motor de competencias y baremación estadística de Claustro.</span>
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
