/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import type { DegreeInfo, TitulacionInfo } from '../../types';
import { Section } from '../ui';
import { CheckboxField, FIELD_CLASSES, FormField } from '../ui/Field';
import {
  languageOptions,
  languageSelectValue,
  languageHint,
  masterHint,
  secondDegreeHint,
  yearHint,
} from './fichaHints';

interface TabTitulacionProps {
  titulacion: TitulacionInfo;
  onChange: (updated: TitulacionInfo) => void;
}

type LanguageKey = 'ingles' | 'frances' | 'catalan' | 'valenciano';

const LANGUAGES: { key: LanguageKey; label: string }[] = [
  { key: 'ingles', label: 'Inglés' },
  { key: 'frances', label: 'Francés' },
  { key: 'catalan', label: 'Catalán' },
  { key: 'valenciano', label: 'Valenciano' },
];

const EMPTY_DEGREE: DegreeInfo = { estudios: '', universidad: '', anioFinalizacion: '' };

interface DegreeFieldsProps {
  idPrefix: string;
  legend: string;
  degree?: DegreeInfo;
  studiesHint?: string;
  onChange: (patch: Partial<DegreeInfo>) => void;
}

/** Estudios, universidad y año de una titulación. */
const DegreeFields: React.FC<DegreeFieldsProps> = ({ idPrefix, legend, degree, studiesHint, onChange }) => (
  <fieldset className="min-w-0">
    <legend className="mb-3 text-sm font-semibold text-neutral-900">{legend}</legend>
    <div className="grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1.5fr)_7rem]">
      <FormField id={`${idPrefix}-estudios`} label="Estudios" hint={studiesHint} hintTone="attention">
        <input
          type="text"
          value={degree?.estudios || ''}
          onChange={(e) => onChange({ estudios: e.target.value })}
          autoComplete="off"
          className={FIELD_CLASSES}
        />
      </FormField>
      <FormField id={`${idPrefix}-universidad`} label="Universidad">
        <input
          type="text"
          value={degree?.universidad || ''}
          onChange={(e) => onChange({ universidad: e.target.value })}
          autoComplete="off"
          className={FIELD_CLASSES}
        />
      </FormField>
      <FormField id={`${idPrefix}-anio`} label="Año" hint={yearHint(degree?.anioFinalizacion)} hintTone="attention">
        <input
          type="text"
          inputMode="numeric"
          value={degree?.anioFinalizacion || ''}
          onChange={(e) => onChange({ anioFinalizacion: e.target.value })}
          autoComplete="off"
          className={`${FIELD_CLASSES} tabular-nums`}
        />
      </FormField>
    </div>
  </fieldset>
);

export const TabTitulacion: React.FC<TabTitulacionProps> = ({ titulacion, onChange }) => {
  const idPrefix = React.useId();
  const fieldId = (name: string) => `${idPrefix}-${name}`;

  const first = titulacion.primeraTitulacion || EMPTY_DEGREE;
  const second = titulacion.segundaTitulacion;
  const master = titulacion.master || { ...EMPTY_DEGREE, deca: false };
  const idiomas = titulacion.idiomas || {
    ingles: '',
    frances: '',
    catalan: '',
    valenciano: '',
    certificacionIngles: '',
    certificadoCapacitacion: false,
  };
  const especialidades = titulacion.especialidades || { infantil: false, primaria: false };

  const setIdiomas = (patch: Partial<TitulacionInfo['idiomas']>) =>
    onChange({ ...titulacion, idiomas: { ...idiomas, ...patch } });

  return (
    <div className="space-y-5">
      <Section title="Estudios">
        <div className="space-y-6">
          <DegreeFields
            idPrefix={fieldId('primera')}
            legend="Primera titulación"
            degree={first}
            onChange={(patch) => onChange({ ...titulacion, primeraTitulacion: { ...first, ...patch } })}
          />
          <DegreeFields
            idPrefix={fieldId('segunda')}
            legend="Segunda titulación"
            degree={second}
            studiesHint={secondDegreeHint(second?.estudios, first.anioFinalizacion)}
            onChange={(patch) =>
              onChange({ ...titulacion, segundaTitulacion: { ...EMPTY_DEGREE, ...second, ...patch } })
            }
          />
          <DegreeFields
            idPrefix={fieldId('master')}
            legend="Máster"
            degree={master}
            studiesHint={masterHint(master.estudios)}
            onChange={(patch) => onChange({ ...titulacion, master: { ...master, ...patch } })}
          />
          <fieldset className="min-w-0">
            <legend className="mb-3 text-sm font-semibold text-neutral-900">Especialidad de Magisterio</legend>
            <div className="flex flex-wrap gap-x-8 gap-y-2">
              <CheckboxField
                label="Educación Infantil"
                checked={Boolean(especialidades.infantil)}
                onChange={(checked) =>
                  onChange({ ...titulacion, especialidades: { ...especialidades, infantil: checked } })
                }
              />
              <CheckboxField
                label="Educación Primaria"
                checked={Boolean(especialidades.primaria)}
                onChange={(checked) =>
                  onChange({ ...titulacion, especialidades: { ...especialidades, primaria: checked } })
                }
              />
            </div>
          </fieldset>
        </div>
      </Section>

      <Section title="DECA e idiomas">
        <div className="space-y-5">
          <CheckboxField
            label="Tiene la DECA"
            hint="Declaración Eclesiástica de Competencia Académica: la piden para dar Religión."
            checked={Boolean(master.deca)}
            onChange={(checked) => onChange({ ...titulacion, master: { ...master, deca: checked } })}
          />

          <div className="grid grid-cols-2 gap-x-5 gap-y-4 lg:grid-cols-4">
            {LANGUAGES.map(({ key, label }) => (
              <FormField
                key={key}
                id={fieldId(key)}
                label={label}
                hint={languageHint(key, idiomas)}
                hintTone="attention"
              >
                <select
                  value={languageSelectValue(idiomas[key])}
                  onChange={(e) => setIdiomas({ [key]: e.target.value })}
                  className={`${FIELD_CLASSES} cursor-pointer`}
                >
                  {languageOptions(idiomas[key]).map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </FormField>
            ))}
          </div>

          <FormField
            id={fieldId('certificacion')}
            label="Quién certifica el inglés"
            hint="Cambridge, Escuela Oficial de Idiomas, Trinity…"
            className="sm:max-w-md"
          >
            <input
              type="text"
              value={idiomas.certificacionIngles || ''}
              onChange={(e) => setIdiomas({ certificacionIngles: e.target.value })}
              autoComplete="off"
              className={FIELD_CLASSES}
            />
          </FormField>

          <CheckboxField
            label="Certificado de capacitación para la enseñanza de idiomas"
            checked={Boolean(idiomas.certificadoCapacitacion)}
            onChange={(checked) => setIdiomas({ certificadoCapacitacion: checked })}
          />
        </div>
      </Section>
    </div>
  );
};
