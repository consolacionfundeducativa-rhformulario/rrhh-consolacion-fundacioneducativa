import React from 'react';
import type { PostulaAInfo, VacancyItem } from '../../types';
import { COLEGIOS_CONSOLACION } from '../../data/candidateDetailsMock';
import { isVacancyActive } from '../../utils/vacancyStatus';
import { Section } from '../ui';
import { CheckboxField, FIELD_CLASSES, FormField, TEXTAREA_CLASSES } from '../ui/Field';
import { practicasCentreHint, vacancyHint } from './fichaHints';

interface TabPostulaAProps {
  postulaA: PostulaAInfo;
  onChange: (updated: PostulaAInfo) => void;
  /** Vacantes abiertas, para «Vacante a la que se presenta». */
  vacancies?: VacancyItem[];
  /** Nombre corto del colegio («Burriana») a partir de su nombre completo. */
  schoolLabel?: (rawSchool: string) => string;
}

const normalize = (value: string): string =>
  (value || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const NIVELES: { id: string; label: string; test: RegExp }[] = [
  { id: 'Infantil', label: 'Infantil', test: /\binfantil\b/ },
  { id: 'Primaria', label: 'Primaria', test: /\bprimaria\b/ },
  { id: 'Secundaria', label: 'Secundaria (ESO)', test: /\bsecundaria\b|\beso\b/ },
  { id: 'Bachillerato', label: 'Bachillerato', test: /\bbachillerato\b/ },
  { id: 'FP', label: 'Formación Profesional', test: /\bfp\b|formacion profesional/ },
  { id: 'PAS', label: 'Administración y servicios', test: /\bpas\b|administracion y servicios/ },
];

/** Respuestas más repetidas del formulario, como sugerencias. */
const VINCULACION_SUGGESTIONS = ['Ninguna', 'Antiguo/a alumno/a', 'Voluntariado', 'ONGD', 'MCM', 'Prácticas curriculares'];

const ALIASES: [RegExp, RegExp][] = [
  [/vinaro[sz]/, /vinaro[sz]/],
  [/vila ?real|villarreal/, /vila ?real|villarreal/],
  [/ciudadela|ciutadella/, /ciudadela|ciutadella/],
  [/alcora/, /alcora/],
];

/** Localidad del nombre completo: «Colegio Consolación (Murcia - Espinardo)» → «murcia espinardo». */
const placeOf = (col: string): string => normalize(col.match(/\(([^)]+)\)/)?.[1] || col);

/** Colegio de la lista al que corresponde lo que eligió el aspirante. */
function matchSchoolOption(stored: string): string | undefined {
  const item = normalize(stored);
  if (!item) return undefined;
  const exact = COLEGIOS_CONSOLACION.find((col) => normalize(col) === item);
  if (exact) return exact;
  const matches = COLEGIOS_CONSOLACION.filter((col) => {
    const option = normalize(col);
    if (item.length >= 4 && option.includes(item)) return true;
    return ALIASES.some(([a, b]) => a.test(item) && b.test(option));
  });
  if (matches.length <= 1) return matches[0];
  // Con varias, la de la localidad que empieza así («Murcia» es Espinardo, no Caravaca) y, en
  // Madrid, el colegio de Chamartín: la Sede, solo si lo dice.
  const byPlace = matches.filter((col) => placeOf(col).startsWith(item));
  const pool = byPlace.length > 0 ? byPlace : matches;
  const isSede = (col: string) => /\bsede\b/i.test(col);
  return /\bsede\b/.test(item) ? pool.find(isSede) || pool[0] : pool.find((col) => !isSede(col)) || pool[0];
}

export const TabPostulaA: React.FC<TabPostulaAProps> = ({ postulaA, onChange, vacancies = [], schoolLabel }) => {
  const idPrefix = React.useId();
  const fieldId = (name: string) => `${idPrefix}-${name}`;

  const niveles = postulaA.nivelesEducativos || [];
  const colegios = postulaA.colegiosInteres || [];

  const isNivelChecked = (test: RegExp) => niveles.some((item) => test.test(normalize(item)));
  const otherNiveles = niveles.filter((item) => !NIVELES.some((n) => n.test.test(normalize(item))));

  const toggleNivel = (nivel: (typeof NIVELES)[number], checked: boolean) => {
    const rest = niveles.filter((item) => !nivel.test.test(normalize(item)));
    onChange({ ...postulaA, nivelesEducativos: checked ? [...rest, nivel.id] : rest });
  };

  const schoolOptionOf = React.useMemo(() => {
    const map = new Map<string, string | undefined>();
    for (const item of colegios) map.set(item, matchSchoolOption(item));
    return map;
  }, [colegios]);
  const otherColegios = colegios.filter((item) => !schoolOptionOf.get(item));

  const toggleColegio = (col: string, checked: boolean) => {
    const rest = colegios.filter((item) => schoolOptionOf.get(item) !== col);
    onChange({ ...postulaA, colegiosInteres: checked ? [...rest, col] : rest });
  };

  // Vacantes abiertas y, si la ficha guarda otra (de un curso anterior o del formulario), también
  // esa, para que el desplegable enseñe lo que dice la ficha.
  const vacancyOptions = React.useMemo(() => {
    const labels = vacancies
      .filter(isVacancyActive)
      .map((v) => [v.puestoVacante, v.nombreColegio].filter(Boolean).join(', '))
      .filter(Boolean);
    const current = (postulaA.vacanteEspecifica || '').trim();
    if (current && !labels.includes(current)) labels.unshift(current);
    return Array.from(new Set(labels));
  }, [vacancies, postulaA.vacanteEspecifica]);

  const comments = postulaA.comentarios && postulaA.comentarios !== 'undefined' ? postulaA.comentarios : '';

  return (
    <div className="space-y-5">
      <Section title="Etapas y colegios">
        <div className="space-y-6">
          <fieldset className="min-w-0">
            <legend className="mb-3 text-sm font-semibold text-neutral-900">Etapas a las que se presenta</legend>
            <div className="grid grid-cols-2 gap-x-6 gap-y-2 lg:grid-cols-3">
              {NIVELES.map((nivel) => (
                <CheckboxField
                  key={nivel.id}
                  label={nivel.label}
                  checked={isNivelChecked(nivel.test)}
                  onChange={(checked) => toggleNivel(nivel, checked)}
                />
              ))}
            </div>
            {otherNiveles.length > 0 ? (
              <p className="mt-2 text-xs text-neutral-500">También indicó: {otherNiveles.join(', ')}.</p>
            ) : null}
          </fieldset>

          <fieldset className="min-w-0">
            <legend className="mb-3 text-sm font-semibold text-neutral-900">Colegios que le interesan</legend>
            <div className="grid grid-cols-2 gap-x-6 gap-y-2 lg:grid-cols-3">
              {COLEGIOS_CONSOLACION.map((col) => (
                <CheckboxField
                  key={col}
                  label={schoolLabel ? schoolLabel(col) : col}
                  title={col}
                  checked={colegios.some((item) => schoolOptionOf.get(item) === col)}
                  onChange={(checked) => toggleColegio(col, checked)}
                />
              ))}
            </div>
            {otherColegios.length > 0 ? (
              <p className="mt-2 text-xs text-neutral-500">También indicó: {otherColegios.join(', ')}.</p>
            ) : null}
          </fieldset>
        </div>
      </Section>

      <Section title="Vacante y otros datos">
        <div className="grid grid-cols-1 gap-x-5 gap-y-4 md:grid-cols-2">
          <FormField
            id={fieldId('vacante')}
            label="Vacante a la que se presenta"
            hint={vacancyHint(postulaA.vacanteEspecifica)}
            hintTone="attention"
          >
            <select
              value={postulaA.vacanteEspecifica || ''}
              onChange={(e) => onChange({ ...postulaA, vacanteEspecifica: e.target.value })}
              className={`${FIELD_CLASSES} cursor-pointer`}
            >
              <option value="">Ninguna en concreto</option>
              {vacancyOptions.map((label) => (
                <option key={label} value={label}>
                  {label}
                </option>
              ))}
            </select>
          </FormField>

          <FormField id={fieldId('conocio')} label="Cómo conoció la oferta">
            <input
              type="text"
              value={postulaA.comoConocioOferta || ''}
              onChange={(e) => onChange({ ...postulaA, comoConocioOferta: e.target.value })}
              autoComplete="off"
              className={FIELD_CLASSES}
            />
          </FormField>

          <FormField id={fieldId('vinculacion')} label="Vínculo con la familia Consolación">
            <input
              type="text"
              list={fieldId('vinculacion-sugerencias')}
              value={postulaA.vinculacionConsolacion || ''}
              onChange={(e) => onChange({ ...postulaA, vinculacionConsolacion: e.target.value })}
              autoComplete="off"
              className={FIELD_CLASSES}
            />
          </FormField>
          <datalist id={fieldId('vinculacion-sugerencias')}>
            {VINCULACION_SUGGESTIONS.map((value) => (
              <option key={value} value={value} />
            ))}
          </datalist>

          <div className="min-w-0 space-y-3">
            <CheckboxField
              label="Hizo prácticas en uno de nuestros colegios"
              checked={Boolean(postulaA.practicasCurriculares)}
              onChange={(checked) => onChange({ ...postulaA, practicasCurriculares: checked })}
            />
            <FormField
              id={fieldId('centro-practicas')}
              label="Centro de prácticas"
              hint={practicasCentreHint(postulaA.centroPracticas)}
              hintTone="attention"
            >
              <input
                type="text"
                value={postulaA.centroPracticas || ''}
                onChange={(e) => onChange({ ...postulaA, centroPracticas: e.target.value })}
                autoComplete="off"
                className={FIELD_CLASSES}
              />
            </FormField>
          </div>

          <FormField id={fieldId('comentarios')} label="Comentarios" className="md:col-span-2">
            <textarea
              rows={4}
              value={comments}
              onChange={(e) => onChange({ ...postulaA, comentarios: e.target.value })}
              className={TEXTAREA_CLASSES}
            />
          </FormField>
        </div>
      </Section>
    </div>
  );
};
