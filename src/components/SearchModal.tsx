import React, { useState, useMemo } from 'react';
import { Search, X, Users, Briefcase, ChevronRight, FileText, ArrowRight } from 'lucide-react';
import { Candidate, CandidateDetailed, VacancyEtapa, VacancyItem } from '../types';
import { normalizeSearchText, searchCandidatesByKeywords } from '../utils/candidateKeywordSearch';
import { resolvePerfilMatchesFromTexts } from '../data/reportsMock';
import { sortCandidatesByRegistrationDateDesc } from '../utils/candidateDateSort';
import { matchesMultilingualQuery } from '../utils/multilingualMatch';

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectCandidate: (candidate: Candidate, tabId?: 1 | 2 | 3 | 4 | 5) => void;
  onOpenFullSearch?: (query: string) => void;
  candidates?: Candidate[];
  detailedMap?: Record<string, CandidateDetailed>;
  vacancies?: VacancyItem[];
  isLoadingAllDetails?: boolean;
}

export const SearchModal: React.FC<SearchModalProps> = ({
  isOpen,
  onClose,
  onSelectCandidate,
  onOpenFullSearch,
  candidates = [],
  detailedMap = {},
  vacancies = [],
  isLoadingAllDetails = false,
}) => {
  const [query, setQuery] = useState('');
  const deferredQuery = React.useDeferredValue(query);

  const candidateMatches = useMemo(() => {
    if (!isOpen) return [];
    if (!deferredQuery.trim()) {
      return candidates.slice(0, 12).map((c) => ({
        candidate: c,
        matchedSections: [] as { label: string; snippet: string; tabId: 1 | 2 | 3 | 4 | 5; source: string }[],
      }));
    }
    return searchCandidatesByKeywords(candidates, detailedMap, deferredQuery);
  }, [isOpen, candidates, detailedMap, deferredQuery]);

  const filteredVacancies = useMemo(() => {
    if (!isOpen) return [];
    const q = normalizeSearchText(deferredQuery);
    if (!q) return vacancies.slice(0, 5);
    return vacancies.filter((v) => {
      const vacEtapas =
        Array.isArray(v.etapas) && v.etapas.length > 0
          ? v.etapas
          : v.etapa
          ? [v.etapa as VacancyEtapa]
          : [];
      const matchedPerfiles = resolvePerfilMatchesFromTexts(
        [
          v.puestoVacante,
          v.nombreAsignatura,
          v.primeraTitulacion || '',
          v.segundaTitulacion || '',
          v.subcategoriaPas || '',
          v.observaciones || '',
        ],
        vacEtapas
      );
      const searchable = normalizeSearchText(
        [
          v.puestoVacante,
          vacEtapas.join(' '),
          v.nombreColegio,
          v.nombreAsignatura,
          v.primeraTitulacion || '',
          v.segundaTitulacion || '',
          v.subcategoriaPas || '',
          v.numRegistro,
          v.observaciones || '',
          ...matchedPerfiles.labels,
        ].join(' ')
      );
      return matchesMultilingualQuery(searchable, deferredQuery);
    });
  }, [isOpen, vacancies, deferredQuery]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-start justify-center pt-16 p-4">
      <div className="bg-white rounded-2xl max-w-2xl w-full p-4 shadow-2xl border border-neutral-200 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center gap-3 px-3 py-2 border-b border-neutral-100">
          <Search className="w-5 h-5 text-neutral-400 shrink-0" />
          <input
            autoFocus
            type="text"
            placeholder="Buscar palabras en toda la ficha, perfiles y PAS, informes, CV PDF o documentos..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && query.trim() && onOpenFullSearch) {
                onOpenFullSearch(query);
                onClose();
              }
            }}
            className="w-full text-sm bg-transparent focus:outline-none text-neutral-800 placeholder:text-neutral-400"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="p-1 text-neutral-400 hover:text-neutral-600 rounded-md cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-neutral-400 hover:text-neutral-600 rounded-md cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-3 max-h-96 overflow-y-auto space-y-4 px-2 py-1">
          {/* Candidates Results */}
          <div>
            <div className="flex items-center justify-between gap-2 px-2 mb-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                <Users className="w-3.5 h-3.5" />
                <span>
                  Candidatos ({query.trim() ? candidateMatches.length.toLocaleString('es-ES') : `Últimos ${candidateMatches.length}`})
                </span>
                {isLoadingAllDetails && (
                  <span className="normal-case font-semibold text-brand-700 bg-brand-50 px-1.5 py-0.5 rounded">
                    Indexando expedientes...
                  </span>
                )}
              </div>

              {query.trim() && onOpenFullSearch && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenFullSearch(query);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-900 cursor-pointer"
                >
                  <span>Abrir listado completo ({candidateMatches.length})</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {candidateMatches.length === 0 ? (
              <p className="text-xs text-neutral-400 px-2 py-2">
                No se encontraron aspirantes docentes para "{query}"
              </p>
            ) : (
              <div className="space-y-1.5">
                {candidateMatches.slice(0, 15).map((match) => {
                  const cand = match.candidate;
                  const topHit = match.matchedSections[0];
                  return (
                    <div
                      key={cand.id}
                      onClick={() => {
                        onSelectCandidate(cand, topHit?.tabId);
                        onClose();
                      }}
                      className="p-2.5 rounded-xl hover:bg-neutral-50 border border-transparent hover:border-neutral-200 cursor-pointer text-xs transition-colors space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="font-semibold text-neutral-900">{cand.name}</p>
                          <p className="text-neutral-500">
                            {cand.specialty} · {cand.department}
                          </p>
                        </div>
                        <span className="text-brand-600 font-semibold flex items-center gap-1 shrink-0">
                          {cand.stageLabel}
                          <ChevronRight className="w-3.5 h-3.5" />
                        </span>
                      </div>

                      {topHit && (
                        <div className="text-[11px] text-neutral-600 flex items-center gap-1.5 bg-neutral-100/70 px-2 py-1 rounded-lg">
                          {(topHit.source === 'documento_cv' ||
                            topHit.source === 'documento_adjunto' ||
                            topHit.source === 'drive') && (
                            <FileText className="w-3 h-3 text-rose-600 shrink-0" />
                          )}
                          <span className="font-semibold text-neutral-800 shrink-0">
                            {topHit.label}:
                          </span>
                          <span className="truncate">{topHit.snippet}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
                {candidateMatches.length > 15 && onOpenFullSearch && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenFullSearch(query);
                      onClose();
                    }}
                    className="w-full text-center py-2 text-xs font-semibold text-brand-700 hover:bg-brand-50 rounded-xl cursor-pointer transition-colors"
                  >
                    Ver los {candidateMatches.length.toLocaleString('es-ES')} candidatos coincidentes en listado completo →
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Vacancies Results */}
          <div className="pt-2 border-t border-neutral-100">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-neutral-400 px-2 mb-1.5">
              <Briefcase className="w-3.5 h-3.5" />
              <span>Convocatorias ({filteredVacancies.length})</span>
            </div>
            <div className="space-y-1">
              {filteredVacancies.slice(0, 6).map((vac) => (
                <div
                  key={vac.id}
                  className="flex items-center justify-between p-2.5 rounded-xl hover:bg-neutral-50 text-xs transition-colors"
                >
                  <div>
                    <p className="font-semibold text-neutral-900">{vac.puestoVacante}</p>
                    <p className="text-neutral-500">
                      {vac.nombreColegio} · {vac.etapa}
                      {vac.subcategoriaPas || vac.nombreAsignatura
                        ? ` · ${vac.subcategoriaPas || vac.nombreAsignatura}`
                        : ''}
                    </p>
                  </div>
                  <span className="text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md font-semibold">
                    {vac.estadoProceso}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
