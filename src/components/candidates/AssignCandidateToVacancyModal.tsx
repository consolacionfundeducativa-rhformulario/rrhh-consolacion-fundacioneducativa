import React, { useState } from 'react';
import { X, Briefcase, CheckCircle, Sparkles, Building, MapPin } from 'lucide-react';
import { VacancyItem } from '../../types';
import { isNonTeachingVacancy } from '../../utils/vacancyMatching';
import { isVacancyActive } from '../../utils/vacancyStatus';

interface AssignCandidateToVacancyModalProps {
  isOpen: boolean;
  onClose: () => void;
  candidateNames: string[];
  vacancies: VacancyItem[];
  onConfirmAssign: (vacancyId: string) => Promise<void>;
}

export const AssignCandidateToVacancyModal: React.FC<AssignCandidateToVacancyModalProps> = ({
  isOpen,
  onClose,
  candidateNames,
  vacancies,
  onConfirmAssign,
}) => {
  const activeVacancies = vacancies.filter(isVacancyActive);
  // La selección inicial sale de la misma lista que se muestra: antes podía quedar
  // elegida una vacante cerrada que no aparecía en el desplegable.
  const [selectedVacancyId, setSelectedVacancyId] = useState<string>(activeVacancies[0]?.id || '');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const targetVacancy = vacancies.find((v) => v.id === selectedVacancyId);
  const targetIsNoDocente = targetVacancy ? isNonTeachingVacancy(targetVacancy) : false;

  const handleAssign = async () => {
    if (!selectedVacancyId) return;
    setLoading(true);
    try {
      await onConfirmAssign(selectedVacancyId);
      onClose();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-neutral-950/65 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-neutral-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="px-6 py-5 bg-neutral-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-brand-600 text-white">
              <Briefcase className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black">Asignar Candidato a Vacante</h3>
              <p className="text-xs text-neutral-300">
                {candidateNames.length === 1
                  ? `Aspirante: ${candidateNames[0]}`
                  : `${candidateNames.length} aspirantes seleccionados`}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="space-y-2">
            <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider">
              Seleccionar plaza / vacante de destino
            </label>
            <select
              value={selectedVacancyId}
              onChange={(e) => setSelectedVacancyId(e.target.value)}
              className="w-full px-3.5 py-3 rounded-2xl border-2 border-neutral-300 text-sm font-bold text-neutral-900 bg-white focus:outline-none focus:border-brand-600 shadow-2xs cursor-pointer"
            >
              {activeVacancies.length === 0 ? (
                <option value="">No hay vacantes abiertas disponibles</option>
              ) : (
                activeVacancies.map((vac) => (
                  <option key={vac.id} value={vac.id}>
                    [{vac.numRegistro}] {isNonTeachingVacancy(vac) ? '[No Docente] ' : ''}{vac.puestoVacante} — {vac.nombreColegio}
                  </option>
                ))
              )}
            </select>
          </div>

          {targetVacancy && (
            <div className="p-4 rounded-2xl bg-brand-50 border border-brand-200 space-y-2 text-xs">
              <div className="flex items-center gap-2 text-brand-900 font-bold">
                <Building className="w-4 h-4 text-brand-600 shrink-0" />
                <span>{targetVacancy.nombreColegio}</span>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-neutral-600">
                <span>Ref: <strong className="font-mono text-neutral-900">{targetVacancy.numRegistro}</strong></span>
                {targetIsNoDocente ? (
                  <>
                    <span>Categoría: <strong className="text-teal-800">No Docente</strong></span>
                    {targetVacancy.keywordsCv && (
                      <span>Palabras CV: <strong className="text-neutral-900">{targetVacancy.keywordsCv}</strong></span>
                    )}
                  </>
                ) : (
                  <span>Etapa: <strong className="font-neutral-900">{targetVacancy.etapa}</strong></span>
                )}
                <span>Inscritos actuales: <strong className="font-neutral-900">{targetVacancy.totalCandidatos || targetVacancy.candidateIds?.length || 0}</strong></span>
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl border border-neutral-300 text-neutral-700 hover:bg-neutral-50 text-xs font-bold transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={!selectedVacancyId || loading || activeVacancies.length === 0}
              onClick={handleAssign}
              className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white text-xs sm:text-sm font-black transition shadow-md cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-amber-300" />
              <span>{loading ? 'Asignando...' : `Asignar (${candidateNames.length})`}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
