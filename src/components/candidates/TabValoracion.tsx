import React, { useEffect, useId, useRef, useState } from 'react';
import { Plus, X } from 'lucide-react';
import type { ValoracionInfo } from '../../types';
import { Button, Section, cx } from '../ui';
import { Dialog } from '../ui/Dialog';
import { FIELD_CLASSES, FormField, TEXTAREA_CLASSES } from '../ui/Field';
import { StatusLabel } from '../ui/StatusLabel';
import { getConfiguredExaminadores } from '../../utils/fundacionStorage';
import { formatIsoDateEs, getTodayIsoDate } from '../../utils/nextCourseAlerts';
import {
  COMPETENCIAS,
  type CompetencyKey,
  EMPTY_VALORACION,
  EVALUATOR_ROLES,
  EVALUATOR_VERDICTS,
  type EvaluatorEntry,
  type EvaluatorVerdict,
  IMPORT_PLACEHOLDER_NOTE,
  INTERVIEW_RESULTS,
  VERDICT_TONE,
  baremoSummary,
  competencyBaremo,
  competencyScore,
  isImportPlaceholderInterview,
} from './valoracionModel';

interface TabValoracionProps {
  valoracion?: ValoracionInfo;
  onChange: (updated: ValoracionInfo) => void;
}

type ReportKey = 'informeRrhh' | 'informeTutor' | 'informeDireccion';

const REPORTS: { key: ReportKey; label: string }[] = [
  { key: 'informeRrhh', label: 'Recursos Humanos' },
  { key: 'informeTutor', label: 'Jefatura de etapa o tutoría' },
  { key: 'informeDireccion', label: 'Dirección' },
];

const SCORES = [1, 2, 3, 4, 5];

/** Examinadores configurados en Ajustes; se actualizan si cambian con la ficha abierta. */
function useExaminers(): string[] {
  const [examiners, setExaminers] = useState<string[]>(() => getConfiguredExaminadores());
  useEffect(() => {
    const sync = () => setExaminers(getConfiguredExaminadores());
    window.addEventListener('dropdowns_settings_changed', sync);
    window.addEventListener('taxonomies_settings_changed', sync);
    return () => {
      window.removeEventListener('dropdowns_settings_changed', sync);
      window.removeEventListener('taxonomies_settings_changed', sync);
    };
  }, []);
  return examiners;
}

/** Una competencia: de 1 a 5, con «Quitar» para dejarla sin valorar. */
const ScoreRow: React.FC<{
  id: string;
  label: string;
  hint: string;
  value: number;
  onChange: (score: number) => void;
}> = ({ id, label, hint, value, onChange }) => (
  <div className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
    <div className="min-w-0">
      <p id={`${id}-nombre`} className="text-sm font-medium text-neutral-900">
        {label}
      </p>
      <p id={`${id}-ayuda`} className="text-xs text-neutral-500">
        {hint}
      </p>
    </div>
    <div className="flex shrink-0 items-center gap-2">
      <div
        role="radiogroup"
        aria-labelledby={`${id}-nombre`}
        aria-describedby={`${id}-ayuda`}
        className="inline-flex rounded-lg border border-neutral-200 bg-white p-0.5"
      >
        {SCORES.map((score) => {
          const selected = value === score;
          return (
            <label
              key={score}
              className={cx(
                'inline-flex h-8 min-w-9 cursor-pointer items-center justify-center rounded-md text-sm tabular-nums transition-colors',
                'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-1 has-[:focus-visible]:outline-brand-600',
                selected ? 'bg-brand-600 font-semibold text-white' : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
              )}
            >
              <input
                type="radio"
                name={id}
                value={score}
                checked={selected}
                onChange={() => onChange(score)}
                className="sr-only"
              />
              {score}
            </label>
          );
        })}
      </div>
      <button
        type="button"
        onClick={() => onChange(0)}
        aria-label={`Quitar la puntuación de ${label}`}
        className={cx(
          'rounded-md px-1.5 py-1 text-xs text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900',
          value ? '' : 'invisible'
        )}
      >
        Quitar
      </button>
    </div>
  </div>
);

/** Ventana para añadir el dictamen de una persona del tribunal. */
const AddEvaluationDialog: React.FC<{
  open: boolean;
  onClose: () => void;
  examiners: string[];
  onAdd: (entry: EvaluatorEntry) => void;
}> = ({ open, onClose, examiners, onAdd }) => {
  const formId = useId();
  const firstFieldRef = useRef<HTMLSelectElement>(null);
  const [nombre, setNombre] = useState('');
  const [rol, setRol] = useState('');
  const [dictamen, setDictamen] = useState<EvaluatorVerdict | ''>('');
  const [notas, setNotas] = useState('');

  useEffect(() => {
    if (!open) return;
    setNombre('');
    setRol('');
    setDictamen('');
    setNotas('');
  }, [open]);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!nombre.trim() || !dictamen) return;
    onAdd({
      id: `eval-${Date.now()}`,
      nombre: nombre.trim(),
      rol,
      fecha: getTodayIsoDate(),
      dictamen,
      notas: notas.trim(),
    });
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Añadir una evaluación"
      description="Se guarda con los demás cambios de la ficha."
      initialFocusRef={firstFieldRef}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" type="submit" form={formId}>
            Añadir
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} className="space-y-4">
        <FormField
          id={`${formId}-nombre`}
          label="Quién evalúa"
          hint={examiners.length ? undefined : 'No hay examinadores: se añaden en Ajustes.'}
        >
          <select
            ref={firstFieldRef}
            required
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            className={FIELD_CLASSES}
          >
            <option value="">Elige a una persona</option>
            {examiners.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id={`${formId}-rol`} label="Cargo">
            <select value={rol} onChange={(e) => setRol(e.target.value)} className={FIELD_CLASSES}>
              <option value="">Sin indicar</option>
              {EVALUATOR_ROLES.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
          </FormField>
          <FormField id={`${formId}-dictamen`} label="Dictamen">
            <select
              required
              value={dictamen}
              onChange={(e) => setDictamen(e.target.value as EvaluatorVerdict | '')}
              className={FIELD_CLASSES}
            >
              <option value="">Elige el dictamen</option>
              {EVALUATOR_VERDICTS.map((verdict) => (
                <option key={verdict} value={verdict}>
                  {verdict}
                </option>
              ))}
            </select>
          </FormField>
        </div>
        <FormField id={`${formId}-notas`} label="Motivos u observaciones">
          <textarea rows={3} value={notas} onChange={(e) => setNotas(e.target.value)} className={TEXTAREA_CLASSES} />
        </FormField>
      </form>
    </Dialog>
  );
};

/**
 * Valoración: la entrevista, el dictamen de cada persona del tribunal, las competencias (de las
 * que sale el baremo) y los informes escritos. Se guarda con la barra de la ficha.
 */
export const TabValoracion: React.FC<TabValoracionProps> = ({ valoracion, onChange }) => {
  const id = useId();
  const examiners = useExaminers();
  const [isAdding, setIsAdding] = useState(false);

  const current: ValoracionInfo = {
    ...EMPTY_VALORACION,
    ...valoracion,
    entrevista: { ...EMPTY_VALORACION.entrevista, ...valoracion?.entrevista },
    competencias: { ...EMPTY_VALORACION.competencias, ...valoracion?.competencias },
    reportes: { ...EMPTY_VALORACION.reportes, ...valoracion?.reportes },
  };
  const entrevista = current.entrevista;
  const tribunal = entrevista.entrevistadores || [];
  const available = examiners.filter((name) => !tribunal.includes(name));
  const evaluaciones = current.evaluadoresProfesionales || [];
  const resultOptions = INTERVIEW_RESULTS.some((option) => option.value === entrevista.resultado)
    ? INTERVIEW_RESULTS
    : [{ value: entrevista.resultado, label: entrevista.resultado }, ...INTERVIEW_RESULTS];

  const setEntrevista = (patch: Partial<ValoracionInfo['entrevista']>) =>
    onChange({ ...current, entrevista: { ...entrevista, ...patch } });

  const rate = (key: CompetencyKey, score: number) => {
    const competencias = { ...current.competencias, [key]: score };
    onChange({
      ...current,
      competencias,
      reportes: { ...current.reportes, baremoCalculado: competencyBaremo(competencias).baremo },
    });
  };

  return (
    <div className="space-y-6">
      <Section title="Entrevista">
        {isImportPlaceholderInterview(entrevista) ? (
          <p className="mb-4 text-sm text-amber-800">{IMPORT_PLACEHOLDER_NOTE}</p>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[11rem_13rem_minmax(0,1fr)]">
          <FormField id={`${id}-fecha`} label="Fecha">
            <input
              type="date"
              value={entrevista.fecha || ''}
              onChange={(e) => setEntrevista({ fecha: e.target.value })}
              className={cx(FIELD_CLASSES, 'tabular-nums')}
            />
          </FormField>
          <FormField id={`${id}-resultado`} label="Resultado">
            <select
              value={entrevista.resultado}
              onChange={(e) => setEntrevista({ resultado: e.target.value as ValoracionInfo['entrevista']['resultado'] })}
              className={FIELD_CLASSES}
            >
              {resultOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </FormField>
          <fieldset className="min-w-0 sm:col-span-2 lg:col-span-1">
            <legend className="mb-1.5 text-sm font-medium text-neutral-800">Quién entrevistó</legend>
            {tribunal.length ? (
              <ul className="mb-2 flex flex-wrap gap-2">
                {tribunal.map((name, index) => (
                  <li
                    key={`${name}-${index}`}
                    className="inline-flex max-w-full items-center gap-1 rounded-lg border border-neutral-200 bg-neutral-50 py-1 pr-1 pl-2.5 text-sm text-neutral-800"
                  >
                    <span className="truncate">{name}</span>
                    <button
                      type="button"
                      onClick={() => setEntrevista({ entrevistadores: tribunal.filter((_, i) => i !== index) })}
                      aria-label={`Quitar a ${name}`}
                      className="inline-flex size-6 shrink-0 items-center justify-center rounded-md text-neutral-500 hover:bg-neutral-200 hover:text-neutral-900"
                    >
                      <X className="size-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            <select
              aria-label="Añadir a alguien del tribunal"
              value=""
              disabled={available.length === 0}
              onChange={(e) => {
                if (e.target.value) setEntrevista({ entrevistadores: [...tribunal, e.target.value] });
              }}
              className={FIELD_CLASSES}
            >
              <option value="">
                {available.length
                  ? 'Añadir a alguien del tribunal'
                  : examiners.length
                    ? 'Ya están todos los examinadores'
                    : 'No hay examinadores: se añaden en Ajustes'}
              </option>
              {available.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </fieldset>
        </div>
      </Section>

      <Section
        title="Evaluaciones del tribunal"
        description="El dictamen de cada persona del tribunal, con sus motivos."
        actions={
          <Button size="sm" icon={<Plus aria-hidden="true" />} onClick={() => setIsAdding(true)}>
            Añadir una evaluación
          </Button>
        }
      >
        {evaluaciones.length ? (
          <ul className="divide-y divide-neutral-100">
            {evaluaciones.map((ev) => (
              <li
                key={ev.id}
                className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between sm:gap-6"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-neutral-900">{ev.nombre}</p>
                  <p className="text-xs text-neutral-500 tabular-nums">
                    {[ev.rol, formatIsoDateEs(ev.fecha)].filter(Boolean).join(', ')}
                  </p>
                  {ev.notas ? <p className="mt-1.5 text-sm whitespace-pre-line text-neutral-700">{ev.notas}</p> : null}
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <StatusLabel tone={VERDICT_TONE[ev.dictamen] || 'neutral'}>{ev.dictamen}</StatusLabel>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      onChange({ ...current, evaluadoresProfesionales: evaluaciones.filter((item) => item.id !== ev.id) })
                    }
                    aria-label={`Quitar la evaluación de ${ev.nombre}`}
                  >
                    Quitar
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-neutral-500">Todavía no hay evaluaciones.</p>
        )}
      </Section>

      <Section
        title="Competencias"
        description="De 1 a 5. El baremo es la media de las valoradas, sobre 10."
        footer={<span className="text-neutral-600 tabular-nums">{baremoSummary(current.competencias)}</span>}
      >
        <div className="divide-y divide-neutral-100">
          {COMPETENCIAS.map(({ key, label, hint }) => (
            <ScoreRow
              key={key}
              id={`${id}-${key}`}
              label={label}
              hint={hint}
              value={competencyScore(current.competencias, key)}
              onChange={(score) => rate(key, score)}
            />
          ))}
        </div>
      </Section>

      <Section title="Informes escritos">
        <div className="space-y-4">
          {REPORTS.map(({ key, label }) => (
            <FormField key={key} id={`${id}-${key}`} label={label}>
              <textarea
                rows={3}
                value={current.reportes[key] || ''}
                onChange={(e) => onChange({ ...current, reportes: { ...current.reportes, [key]: e.target.value } })}
                className={TEXTAREA_CLASSES}
              />
            </FormField>
          ))}
        </div>
      </Section>

      <AddEvaluationDialog
        open={isAdding}
        onClose={() => setIsAdding(false)}
        examiners={examiners}
        onAdd={(entry) => {
          onChange({ ...current, evaluadoresProfesionales: [...evaluaciones, entry] });
          setIsAdding(false);
        }}
      />
    </div>
  );
};
