import React from 'react';
import type { AdministracionInfo, DocumentUpload } from '../../types';
import { Section } from '../ui';
import { CheckboxField, FIELD_CLASSES, FormField } from '../ui/Field';

interface TabAdministracionProps {
  administracion?: AdministracionInfo;
  onChange: (updated: AdministracionInfo) => void;
}

type DocumentKey =
  | 'certificadoDelitosSexuales'
  | 'dniEscaneado'
  | 'formRetencionesIrpf'
  | 'certificadoBancario'
  | 'seguridadSocialAdjunto'
  | 'nifAdjunto';

const DOCUMENTS: { key: DocumentKey; label: string; hint?: string }[] = [
  {
    key: 'certificadoDelitosSexuales',
    label: 'Certificado de delitos de naturaleza sexual',
    hint: 'Obligatorio para trabajar con menores.',
  },
  { key: 'dniEscaneado', label: 'Copia del DNI o NIE' },
  { key: 'formRetencionesIrpf', label: 'Modelo 145 del IRPF', hint: 'Para calcular la retención de la nómina.' },
  { key: 'certificadoBancario', label: 'Certificado de titularidad de la cuenta' },
  { key: 'seguridadSocialAdjunto', label: 'Documento de afiliación a la Seguridad Social' },
  { key: 'nifAdjunto', label: 'Tarjeta del NIF', hint: 'Solo si no basta con el DNI.' },
];

const PENDING: DocumentUpload = { estado: 'Pendiente' };

const EMPTY_ADMINISTRACION: AdministracionInfo = {
  formRetencionesIrpf: PENDING,
  dniEscaneado: PENDING,
  iban: '',
  certificadoBancario: PENDING,
  certificadoDelitosSexuales: { estado: 'Pendiente', fechaEmision: '' },
  numSeguridadSocial: '',
  seguridadSocialAdjunto: PENDING,
  nif: '',
  nifAdjunto: PENDING,
  driveSyncStatus: 'pendiente',
};

const isDelivered = (doc?: DocumentUpload) => doc?.estado === 'Válido' || doc?.estado === 'Subido';

/**
 * Papeles para el contrato. Solo se marca qué ha entregado: los documentos se guardan en su
 * carpeta de Drive. El IBAN y el número de la Seguridad Social no se piden aquí (auditoría, § 2.2).
 */
export const TabAdministracion: React.FC<TabAdministracionProps> = ({ administracion, onChange }) => {
  const idPrefix = React.useId();
  const current = administracion || EMPTY_ADMINISTRACION;
  const delivered = DOCUMENTS.filter(({ key }) => isDelivered(current[key])).length;
  const certificado = current.certificadoDelitosSexuales || EMPTY_ADMINISTRACION.certificadoDelitosSexuales;

  const setDelivered = (key: DocumentKey, checked: boolean) => {
    const doc = current[key] || PENDING;
    onChange({ ...current, [key]: { ...doc, estado: checked ? 'Válido' : 'Pendiente' } });
  };

  return (
    <Section
      title="Documentación para el contrato"
      description="Marca lo que ha entregado. Los documentos se guardan en su carpeta de Drive, no aquí."
      footer={
        <span className="text-neutral-600 tabular-nums">
          {delivered === 0
            ? 'Todavía no ha entregado ninguno.'
            : delivered === DOCUMENTS.length
              ? 'Ha entregado todos.'
              : `Ha entregado ${delivered} de ${DOCUMENTS.length}.`}
        </span>
      }
    >
      <ul className="space-y-3">
        {DOCUMENTS.map(({ key, label, hint }) => (
          <li key={key} className="space-y-2">
            <CheckboxField
              label={label}
              hint={hint}
              checked={isDelivered(current[key])}
              onChange={(checked) => setDelivered(key, checked)}
            />
            {key === 'certificadoDelitosSexuales' && isDelivered(certificado) ? (
              <FormField id={`${idPrefix}-fecha-certificado`} label="Fecha de expedición" className="ml-6.5 max-w-[12rem]">
                <input
                  type="date"
                  value={certificado.fechaEmision || ''}
                  onChange={(e) =>
                    onChange({ ...current, certificadoDelitosSexuales: { ...certificado, fechaEmision: e.target.value } })
                  }
                  className={`${FIELD_CLASSES} tabular-nums`}
                />
              </FormField>
            ) : null}
          </li>
        ))}
      </ul>
    </Section>
  );
};
