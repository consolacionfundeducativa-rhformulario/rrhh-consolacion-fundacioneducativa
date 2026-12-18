import React from 'react';
import type {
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
  schools: SchoolRecord[];
  onChange: (updated: ContratacionInfo) => void;
}

/**
 * Contratación y seguimiento: de qué vacante se le contrata, cuándo, y cómo va el periodo de
 * prueba, para decidir después si sigue activo en la base de datos o pasa a archivo.
 */
export const TabContratacion: React.FC<TabContratacionProps> = ({
  candidateId,
  contratacion,
  estadoGeneral,
  vacancies = [],
  schools,
  onChange,
}) => {
  const idPrefix = React.useId();
  const current: ContratacionInfo = contratacion || {};
  const set = (patch: Partial<ContratacionInfo>) => onChange({ ...current, ...patch });

  const assigned = React.useMemo(
    () => vacancies.filter((v) => (v.candidateIds || []).includes(candidateId)),
    [vacancies, candidateId]
  );

  const chooseVacancy = (vacId: string) => {
    const vac = vacancies.find((v) => v.id === vacId);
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
          hint={assigned.length === 0 ? 'No está asignado a ninguna vacante abierta: escriba los datos a mano.' : undefined}
        >
          <select
            className={FIELD_CLASSES}
            value={current.vacanteId || ''}
            onChange={(e) => chooseVacancy(e.target.value)}
          >
            <option value="">{current.vacanteRef && !current.vacanteId ? current.vacanteRef : '— Elegir vacante —'}</option>
            {(assigned.length ? assigned : vacancies).map((v) => (
              <option key={v.id} value={v.id}>
                {v.numRegistro} · {v.puestoVacante}
              </option>
            ))}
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
          hint="«Pasa a archivo» solo lo anota: el archivo se hace como siempre, desde Archivo."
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

      {empty && assigned.length === 1 ? (
        <Button className="mt-4" size="sm" variant="secondary" onClick={() => chooseVacancy(assigned[0].id)}>
          Rellenar con su vacante ({assigned[0].numRegistro})
        </Button>
      ) : null}
    </Section>
  );
};
