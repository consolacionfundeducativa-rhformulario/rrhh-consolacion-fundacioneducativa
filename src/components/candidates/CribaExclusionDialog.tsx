import React from 'react';
import type { CribaExclusion } from '../../types';
import { Button } from '../ui';
import { Dialog } from '../ui/Dialog';
import { FormField, Select, TEXTAREA_CLASSES } from '../ui/Field';

const MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

interface CribaExclusionDialogProps {
  open: boolean;
  candidateName: string;
  current?: CribaExclusion;
  saving?: boolean;
  onClose: () => void;
  /** null: quitar la exclusión. */
  onSave: (exclusion: Omit<CribaExclusion, 'fecha' | 'por'> | null) => void;
}

function defaultUntil(): { month: number; year: number } {
  const d = new Date();
  d.setMonth(d.getMonth() + 3);
  return { month: d.getMonth() + 1, year: d.getFullYear() };
}

/** Excluir de la criba hasta un mes y año, o definitivamente. */
export const CribaExclusionDialog: React.FC<CribaExclusionDialogProps> = ({
  open,
  candidateName,
  current,
  saving = false,
  onClose,
  onSave,
}) => {
  const [tipo, setTipo] = React.useState<CribaExclusion['tipo']>('temporal');
  const [month, setMonth] = React.useState(1);
  const [year, setYear] = React.useState(new Date().getFullYear());
  const [motivo, setMotivo] = React.useState('');

  React.useEffect(() => {
    if (!open) return;
    setTipo(current?.tipo || 'temporal');
    const [y, m] = (current?.hasta || '').split('-').map(Number);
    const fallback = defaultUntil();
    setMonth(m || fallback.month);
    setYear(y || fallback.year);
    setMotivo(current?.motivo || '');
  }, [open, current]);

  const thisYear = new Date().getFullYear();
  const years = [thisYear, thisYear + 1, thisYear + 2, thisYear + 3];
  const hasta = `${year}-${String(month).padStart(2, '0')}`;
  const now = new Date();
  const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const pastDate = tipo === 'temporal' && hasta < thisMonth;

  const save = () => {
    if (pastDate) return;
    onSave({
      tipo,
      ...(tipo === 'temporal' ? { hasta } : {}),
      ...(motivo.trim() ? { motivo: motivo.trim() } : {}),
    });
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Excluir de la criba"
      description={`${candidateName} no aparecerá en la criba de las vacantes. En las vacantes que ya tenga asignadas se sigue viendo.`}
      size="sm"
      footer={
        <>
          {current ? (
            <Button variant="ghost" className="mr-auto" disabled={saving} onClick={() => onSave(null)}>
              Quitar la exclusión
            </Button>
          ) : null}
          <Button variant="secondary" disabled={saving} onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" disabled={saving || pastDate} onClick={save}>
            {saving ? 'Guardando…' : 'Guardar'}
          </Button>
        </>
      }
    >
      <fieldset className="space-y-3">
        <legend className="sr-only">Tipo de exclusión</legend>
        <label className="flex cursor-pointer items-start gap-2.5 text-sm text-neutral-800">
          <input
            type="radio"
            name="tipo-exclusion"
            className="mt-0.5 size-4 accent-brand-600"
            checked={tipo === 'temporal'}
            onChange={() => setTipo('temporal')}
          />
          <span>
            <span className="font-medium">Hasta un mes concreto</span>
            <span className="block text-neutral-500">Vuelve a la criba al empezar el mes siguiente.</span>
          </span>
        </label>
        {tipo === 'temporal' ? (
          <div className="grid grid-cols-2 gap-3 pl-6.5">
            <Select label="Mes" value={month} onChange={(e) => setMonth(Number(e.target.value))}>
              {MESES.map((m, i) => (
                <option key={m} value={i + 1}>
                  {m}
                </option>
              ))}
            </Select>
            <Select label="Año" value={year} onChange={(e) => setYear(Number(e.target.value))}>
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </Select>
            {pastDate ? (
              <p className="col-span-2 text-xs text-amber-800">Ese mes ya ha pasado: elige uno a partir del actual.</p>
            ) : null}
          </div>
        ) : null}
        <label className="flex cursor-pointer items-start gap-2.5 text-sm text-neutral-800">
          <input
            type="radio"
            name="tipo-exclusion"
            className="mt-0.5 size-4 accent-brand-600"
            checked={tipo === 'definitiva'}
            onChange={() => setTipo('definitiva')}
          />
          <span>
            <span className="font-medium">Definitivamente</span>
            <span className="block text-neutral-500">No vuelve a la criba hasta que se quite a mano.</span>
          </span>
        </label>
      </fieldset>

      <FormField id="motivo-exclusion" label="Motivo (opcional)" className="mt-5">
        <textarea
          rows={3}
          className={TEXTAREA_CLASSES}
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          placeholder="Por ejemplo: trabaja en otro centro este curso"
        />
      </FormField>
    </Dialog>
  );
};
