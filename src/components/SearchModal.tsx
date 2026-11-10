import React, { useState } from 'react';
import { Search, X, Users, Briefcase, ChevronRight } from 'lucide-react';
import { MOCK_CANDIDATES, MOCK_VACANCIES } from '../data/mockData';
import { Candidate } from '../types';

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectCandidate: (candidate: Candidate) => void;
  candidates?: Candidate[];
}

export const SearchModal: React.FC<SearchModalProps> = ({
  isOpen,
  onClose,
  onSelectCandidate,
  candidates,
}) => {
  const [query, setQuery] = useState('');

  if (!isOpen) return null;

  const candidatePool = candidates && candidates.length > 0 ? candidates : MOCK_CANDIDATES;

  const filteredCandidates = candidatePool.filter(
    (c) =>
      c.name.toLowerCase().includes(query.toLowerCase()) ||
      c.specialty.toLowerCase().includes(query.toLowerCase()) ||
      (c.department && c.department.toLowerCase().includes(query.toLowerCase())) ||
      (c.tags && c.tags.some((t) => t.toLowerCase().includes(query.toLowerCase())))
  );

  const filteredVacancies = MOCK_VACANCIES.filter(
    (v) =>
      v.title.toLowerCase().includes(query.toLowerCase()) ||
      v.department.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-start justify-center pt-20 p-4">
      <div className="bg-white rounded-2xl max-w-xl w-full p-4 shadow-2xl border border-neutral-200 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center gap-3 px-3 py-2 border-b border-neutral-100">
          <Search className="w-5 h-5 text-neutral-400" />
          <input
            autoFocus
            type="text"
            placeholder="Buscar por nombre, especialidad docente (ej. Matemáticas, Bilingüe)..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full text-sm bg-transparent focus:outline-none text-neutral-800 placeholder:text-neutral-400"
          />
          <button
            onClick={onClose}
            className="p-1 text-neutral-400 hover:text-neutral-600 rounded-md"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-3 max-h-80 overflow-y-auto space-y-4 px-2 py-1">
          {/* Candidates Results */}
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-neutral-400 px-2 mb-1.5">
              <Users className="w-3.5 h-3.5" />
              <span>Candidatos ({filteredCandidates.length})</span>
            </div>
            {filteredCandidates.length === 0 ? (
              <p className="text-xs text-neutral-400 px-2 py-1">No se encontraron aspirantes docentes</p>
            ) : (
              <div className="space-y-1">
                {filteredCandidates.slice(0, 15).map((cand) => (
                  <div
                    key={cand.id}
                    onClick={() => {
                      onSelectCandidate(cand);
                      onClose();
                    }}
                    className="flex items-center justify-between p-2.5 rounded-xl hover:bg-neutral-50 cursor-pointer text-xs transition-colors"
                  >
                    <div>
                      <p className="font-semibold text-neutral-900">{cand.name}</p>
                      <p className="text-neutral-500">{cand.specialty}</p>
                    </div>
                    <span className="text-blue-600 font-semibold flex items-center gap-1">
                      {cand.stageLabel}
                      <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                ))}
                {filteredCandidates.length > 15 && (
                  <p className="text-[10px] text-center text-neutral-400 py-1 font-medium">
                    Mostrando 15 de {filteredCandidates.length.toLocaleString()} candidatos coincidentes.
                  </p>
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
              {filteredVacancies.map((vac) => (
                <div
                  key={vac.id}
                  className="flex items-center justify-between p-2.5 rounded-xl hover:bg-neutral-50 cursor-pointer text-xs transition-colors"
                >
                  <div>
                    <p className="font-semibold text-neutral-900">{vac.title}</p>
                    <p className="text-neutral-500">{vac.department} · {vac.level}</p>
                  </div>
                  <span className="text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md font-semibold">
                    {vac.statusLabel}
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
