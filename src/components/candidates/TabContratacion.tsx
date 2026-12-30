import React from 'react';
import type {
  ArchiveRecordVacancy,
  ContratacionInfo,
  DecisionTrasContratacion,
  SeguimientoContratacion,
  VacancyItem,
} from '../../types';
import type { SchoolRecord } from '../../data/settingsMock';
import { Button, Section } from '../ui';
import { FIELD_CLASSES, FormField, TEXTAREA_CLASSES } from '../ui/Field';
import { academicYearOfIso, vacancyAcademicYear } from '../../utils/academicYear';

export const SEGUIMIENTO_LABEL: Record<SeguimientoContratacion, string> = {
  periodo_prueba: 'En periodo de prueba',
  superado: 'Periodo de prueba superado',
  no_superado: 'No supera el periodo de prueba',
  baja_voluntaria: 'Baja voluntaria',
};

export const DECISION_LABEL: Record<DecisionTrasContratacion, string> = {
  pendiente: 'Pendiente de decidir',
  sigue_activo: 'Sigue activo en la base de datos',
  pasa_archivo: 'Pasa a archivo',
};

interface TabContratacionProps {
  candidateId: string;
  contratacion?: ContratacionInfo;
  estadoGeneral?: string;
  vacancies?: VacancyItem[];
  /** Vacantes archivadas: también se pueden elegir, sin reactivarlas. */
  archivedVacancies?: ArchiveRecordVacancy[];
  schools: SchoolRecord[];
  onChange: (updated: ContratacionInfo) => void;
  /**
   * Cierra una contratación que no ha seguido (no supera la prueba o baja): sale de la vacante,
   * pasa a «Descartado», puede reabrir la vacante y, si la decisión es «Pasa a archivo», se archiva.
   */
  onCloseFailedHire?: (options: { reopenVacancy: boolean }) => Promise<void>;
}

/** Resultados del seguimiento con los que la contratación termina. */
export const isFailedFollowUp = (s?: SeguimientoContratacion) => s === 'no_superado' || s === 'baja_voluntaria';

/**
 * Contratación y seguimiento: de qué vacante se le contrata, cuándo, y cómo va el periodo de
 * prueba, para decidir después si sigue activo en la base de datos o pasa a archivo.
 */
export const TabContratacion: React.FC<TabContratacionProps> = ({
  candidateId,
  contratacion,
  estadoGeneral,
  vacancies = [],
  archivedVacancies = [],
  schools,
  onChange,
  onCloseFailedHire,
}) => {
  const [reopenVacancy, setReopenVacancy] = React.useState(true);
  const [isClosing, setIsClosing] = React.useState(false);
  const idPrefix = React.useId();
  const current: ContratacionInfo = contratacion || {};
  const set = (patch: Partial<ContratacionInfo>) => onChange({ ...current, ...patch });

  const archived = React.useMemo(() => {
    const activeIds = new Set(vacancies.map((v) => v.id));
    return archivedVacancies
      .map((r) => r.originalVacancy)
      .filter((v): v is VacancyItem => Boolean(v && v.id && !activeIds.has(v.id)));
  }, [vacancies, archivedVacancies]);

  const allVacancies = React.useMemo(() => [...vacancies, ...archived], [vacancies, archived]);

  const isAssigned = (v: VacancyItem) => (v.candidateIds || []).includes(candidateId);
  const assignedActive = vacancies.filter(isAssigned);
  const assignedArchived = archived.filter(isAssigned);
  const assigned = [...assignedActive, ...assignedArchived];
  const hasAssigned = assigned.length > 0;
  // Si está asignado a alguna vacante, solo se ofrecen esas (abiertas o archivadas); si no, todas.
  const activeOptions = hasAssigned ? assignedActive : vacancies;
  const archivedOptions = hasAssigned ? assignedArchived : archived;

  const chooseVacancy = (vacId: string) => {
    const vac = allVacancies.find((v) => v.id === vacId);
    if (!vac) {
      set({ vacanteId: '', vacanteRef: '' });
      return;
    }
    set({
      vacanteId: vac.id,
      vacanteRef: vac.numRegistro,
      puesto: vac.puestoVacante,
      codigoColegio: vac.codigoColegio,
      cursoEscolar: vacancyAcademicYear(vac) || current.cursoEscolar,
    });
  };

  const isHired = estadoGeneral === 'Contratado';
  const empty = !current.fechaContratacion && !current.vacanteRef && !current.puesto;

  return (
    <Section
      title="Contratación y seguimiento"
      description={
        isHired
          ? 'De qué vacante se le contrata, desde cuándo y cómo va el periodo de prueba.'
          : 'Se rellena cuando se le contrata (estado «Contratado»).'
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField
          id={`${idPrefix}-vacante`}
          label="Vacante (candidatura)"
          hint={
            hasAssigned
              ? undefined
              : 'No está asignado a ninguna vacante: elija una de la lista (también las archivadas) o escriba los datos a mano.'
          }
        >
          <select
            className={FIELD_CLASSES}
            value={current.vacanteId || ''}
            onChange={(e) => chooseVacancy(e.target.value)}
          >
            <option value="">{current.vacanteRef && !current.vacanteId ? current.vacanteRef : '— Elegir vacante —'}</option>
            {activeOptions.length > 0 ? (
              <optgroup label="Vacantes abiertas">
                {activeOptions.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.numRegistro} · {v.puestoVacante}
                  </option>
                ))}
              </optgroup>
            ) : null}
            {archivedOptions.length > 0 ? (
              <optgroup label="Vacantes archivadas">
                {archivedOptions.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.numRegistro} · {v.puestoVacante}
                  </option>
                ))}
              </optgroup>
            ) : null}
          </select>
        </FormField>

        <FormField id={`${idPrefix}-ref`} label="Referencia de la vacante">
          <input
            className={FIELD_CLASSES}
            value={current.vacanteRef || ''}
            onChange={(e) => set({ vacanteRef: e.target.value })}
            placeholder="Ej.: col15-2627-PRIM-01"
          />
        </FormField>

        <FormField id={`${idPrefix}-puesto`} label="Puesto">
          <input
            className={FIELD_CLASSES}
            value={current.puesto || ''}
            onChange={(e) => set({ puesto: e.target.value })}
          />
        </FormField>

        <FormField id={`${idPrefix}-colegio`} label="Colegio">
          <select
            className={FIELD_CLASSES}
            value={current.codigoColegio || ''}
            onChange={(e) => set({ codigoColegio: e.target.value })}
          >
            <option value="">— Elegir colegio —</option>
            {schools.map((s) => (
              <option key={s.codigo} value={s.codigo}>
                {s.nombre.trim()}
              </option>
            ))}
          </select>
        </FormField>

        <FormField id={`${idPrefix}-fecha`} label="Fecha de contratación">
          <input
            type="date"
            className={FIELD_CLASSES}
            value={current.fechaContratacion || ''}
            onChange={(e) =>
              set({
                fechaContratacion: e.target.value,
                cursoEscolar: current.cursoEscolar || academicYearOfIso(e.target.value),
                seguimiento: current.seguimiento || 'periodo_prueba',
                decision: current.decision || 'pendiente',
              })
            }
          />
        </FormField>

        <FormField id={`${idPrefix}-curso`} label="Curso escolar">
          <input
            className={FIELD_CLASSES}
            value={current.cursoEscolar || ''}
            onChange={(e) => set({ cursoEscolar: e.target.value })}
            placeholder="2026/27"
          />
        </FormField>

        <FormField id={`${idPrefix}-prueba`} label="Fin del periodo de prueba">
          <input
            type="date"
            className={FIELD_CLASSES}
            value={current.finPeriodoPrueba || ''}
            onChange={(e) => set({ finPeriodoPrueba: e.target.value })}
          />
        </FormField>

        <FormField id={`${idPrefix}-seguimiento`} label="Seguimiento">
          <select
            className={FIELD_CLASSES}
            value={current.seguimiento || ''}
            onChange={(e) => set({ seguimiento: (e.target.value || undefined) as SeguimientoContratacion | undefined })}
          >
            <option value="">— Sin indicar —</option>
            {(Object.keys(SEGUIMIENTO_LABEL) as SeguimientoContratacion[]).map((k) => (
              <option key={k} value={k}>
                {SEGUIMIENTO_LABEL[k]}
              </option>
            ))}
          </select>
        </FormField>

        <FormField
          id={`${idPrefix}-decision`}
          label="Decisión"
          hint={
            isFailedFollowUp(current.seguimiento)
              ? '«Pasa a archivo»: al cerrar la contratación, pasa al Archivo. «Sigue activo»: queda disponible para otras vacantes.'
              : undefined
          }
          className="sm:col-span-2"
        >
          <select
            className={FIELD_CLASSES}
            value={current.decision || ''}
            onChange={(e) => set({ decision: (e.target.value || undefined) as DecisionTrasContratacion | undefined })}
          >
            <option value="">— Sin indicar —</option>
            {(Object.keys(DECISION_LABEL) as DecisionTrasContratacion[]).map((k) => (
              <option key={k} value={k}>
                {DECISION_LABEL[k]}
              </option>
            ))}
          </select>
        </FormField>

        <FormField id={`${idPrefix}-obs`} label="Observaciones del seguimiento" className="sm:col-span-2">
          <textarea
            className={TEXTAREA_CLASSES}
            rows={3}
            value={current.observaciones || ''}
            onChange={(e) => set({ observaciones: e.target.value })}
          />
        </FormField>
      </div>

      {isHired && isFailedFollowUp(current.seguimiento) && onCloseFailedHire ? (
        <div className="mt-5 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-neutral-800">
          <p className="font-medium text-neutral-900">
            {current.seguimiento === 'no_superado' ? 'No ha superado el periodo de prueba' : 'Ha causado baja voluntaria'}: cierra su contratación
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>
              Sale de los candidatos de la vacante{current.vacanteRef ? ` ${current.vacanteRef}` : ''}: ya no aparece en su
              comparativa, su criba ni en el correo a no seleccionados.
            </li>
            <li>Su estado pasa a «Descartado». Esta pestaña conserva la contratación como historial.</li>
            <li>En la vacante queda anotado en Observaciones.</li>
            <li>
              {current.decision === 'pasa_archivo'
                ? 'Pasa al Archivo con el motivo «No supera el periodo de prueba».'
                : 'Sigue en la base de datos para otras vacantes (para archivarla, elija la decisión «Pasa a archivo»).'}
            </li>
          </ul>
          <label className="mt-3 flex items-center gap-2">
            <input
              type="checkbox"
              checked={reopenVacancy}
              onChange={(e) => setReopenVacancy(e.target.checked)}
              className="size-4 rounded border-neutral-300"
            />
            Reabrir la vacante para una nueva selección
          </label>
          <Button
            className="mt-3"
            size="sm"
            disabled={isClosing}
            onClick={async () => {
              setIsClosing(true);
              try {
                await onCloseFailedHire({ reopenVacancy });
              } finally {
                setIsClosing(false);
              }
            }}
          >
            {isClosing ? 'Cerrando…' : 'Cerrar esta contratación'}
          </Button>
        </div>
      ) : null}

      {!isHired && isFailedFollowUp(current.seguimiento) && current.vacanteRef ? (
        <p className="mt-4 text-sm text-neutral-600">
          Contratación cerrada: ya no figura entre los candidatos de la vacante {current.vacanteRef} y su criba no la vuelve a proponer.
        </p>
      ) : null}

      {empty && assigned.length === 1 ? (
        <Button className="mt-4" size="sm" variant="secondary" onClick={() => chooseVacancy(assigned[0].id)}>
          Rellenar con su vacante ({assigned[0].numRegistro})
        </Button>
      ) : null}
    </Section>
  );
};
