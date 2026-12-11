import React, { useMemo, useState } from 'react';
import { VacancyItem } from '../../types';
import { isVacancyActive } from '../../utils/vacancyStatus';
import { vacancyPlace, vacancyProfileSummary, vacancyTitle } from '../../utils/vacancyDisplay';
import { getSchoolsSettings } from '../../utils/fundacionStorage';
import { joinEs } from '../../utils/displayText';
import { formatCount } from '../panel/panelDates';
import { Button } from '../ui';
import { Dialog } from '../ui/Dialog';
import { FIELD_CLASSES } from '../ui/Field';

interface AssignCandidateToVacancyModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Los primeros nombres, tal como salen en el directorio (basta con cinco). */
  candidateNames: string[];
  /** Cuántos candidatos se asignan en total. */
  candidateCount: number;
  vacancies: VacancyItem[];
  /** Si falla, avisa y lanza el error: la ventana sigue abierta para reintentar. */
  onConfirmAssign: (vacancyId: string) => Promise<void>;
}

/** Asigna uno o varios candidatos del directorio a una vacante abierta. */
export const AssignCandidateToVacancyModal: React.FC<AssignCandidateToVacancyModalProps> = ({
  isOpen,
  onClose,
  candidateNames,
  candidateCount,
  vacancies,
  onConfirmAssign,
}) => {
  const schools = useMemo(() => getSchoolsSettings(), []);
  // Solo vacantes abiertas o en selección. Si dos se llamarían igual, se añade su referencia.
  const options = useMemo(() => {
    const active = vacancies.filter(isVacancyActive);
    const labels = active.map((vac) => [vacancyTitle(vac), vacancyPlace(vac, schools)].filter(Boolean).join(', '));
    const repeated = new Set(labels.filter((label, index) => labels.indexOf(label) !== index));
    return active.map((vac, index) => ({
      vac,
      label: repeated.has(labels[index]) && vac.numRegistro ? `${labels[index]} (${vac.numRegistro})` : labels[index],
    }));
  }, [vacancies, schools]);
  const [selectedVacancyId, setSelectedVacancyId] = useState<string>(options[0]?.vac.id || '');
  const [loading, setLoading] = useState(false);

  const target = options.find((option) => option.vac.id === selectedVacancyId)?.vac;
  const assigned = target ? new Set(target.candidateIds || []).size : 0;
  const shownNames = candidateNames.slice(0, 5);
  const rest = candidateCount - shownNames.length;
  const namesText = rest > 0 ? `${shownNames.join(', ')} y ${formatCount(rest)} más` : joinEs(shownNames);
  const targetLine = target
    ? `${[
        vacancyProfileSummary(target),
        assigned === 0
          ? 'Todavía sin candidatos asignados'
          : assigned === 1
          ? '1 candidato asignado'
          : `${formatCount(assigned)} candidatos asignados`,
      ]
        .filter(Boolean)
        .join('. ')}.`
    : '';

  const close = () => {
    if (!loading) onClose();
  };

  const handleAssign = async () => {
    if (!target) return;
    setLoading(true);
    try {
      await onConfirmAssign(target.id);
      onClose();
    } catch {
      // Quien asigna ya ha avisado del error; la ventana sigue abierta para reintentar.
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog
      open={isOpen}
      onClose={close}
      title="Asignar a una vacante"
      description={candidateCount === 1 ? namesText : `${formatCount(candidateCount)} candidatos: ${namesText}.`}
      footer={
        <>
          <Button onClick={close} disabled={loading}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={handleAssign} disabled={!target || loading}>
            {loading ? 'Asignando…' : 'Asignar'}
          </Button>
        </>
      }
    >
      {options.length === 0 ? (
        <p className="text-sm text-neutral-600">
          No hay vacantes abiertas. Abre una en Vacantes para poder asignar candidatos.
        </p>
      ) : (
        <div>
          <label htmlFor="assign-vacancy" className="mb-1.5 block text-sm font-medium text-neutral-800">
            Vacante
          </label>
          <select
            id="assign-vacancy"
            value={selectedVacancyId}
            onChange={(e) => setSelectedVacancyId(e.target.value)}
            className={FIELD_CLASSES}
          >
            {options.map(({ vac, label }) => (
              <option key={vac.id} value={vac.id}>
                {label}
              </option>
            ))}
          </select>
          {targetLine && <p className="mt-2 text-sm text-neutral-600">{targetLine}</p>}
        </div>
      )}
    </Dialog>
  );
};
