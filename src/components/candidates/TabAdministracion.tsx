import React from 'react';
import type { AdministracionInfo } from '../../types';
import { Section } from '../ui';
import { CheckboxField, FIELD_CLASSES, FormField } from '../ui/Field';
import {
  CONTRACT_DOCUMENTS,
  type ContractDocumentKey,
  EMPTY_ADMINISTRACION,
  countDeliveredDocuments,
  deliveredDocumentsLabel,
  isDocumentDelivered,
} from './contractDocuments';

interface TabAdministracionProps {
  administracion?: AdministracionInfo;
  onChange: (updated: AdministracionInfo) => void;
}

/**
 * Papeles para el contrato. Solo se marca qué ha entregado: los documentos se guardan en su
 * carpeta de Drive. El IBAN y el número de la Seguridad Social no se piden aquí (auditoría, § 2.2).
 */
export const TabAdministracion: React.FC<TabAdministracionProps> = ({ administracion, onChange }) => {
  const idPrefix = React.useId();
  const current = administracion || EMPTY_ADMINISTRACION;
  const delivered = countDeliveredDocuments(current);
  const certificado = current.certificadoDelitosSexuales || EMPTY_ADMINISTRACION.certificadoDelitosSexuales;

  const setDelivered = (key: ContractDocumentKey, checked: boolean) => {
    const doc = current[key] || { estado: 'Pendiente' };
    onChange({ ...current, [key]: { ...doc, estado: checked ? 'Válido' : 'Pendiente' } });
  };

  return (
    <Section
      title="Documentación para el contrato"
      description="Marca lo que ha entregado. Los documentos se guardan en su carpeta de Drive, no aquí."
      footer={
        <span className="text-neutral-600 tabular-nums">{deliveredDocumentsLabel(delivered)}</span>
      }
    >
      <ul className="space-y-3">
        {CONTRACT_DOCUMENTS.map(({ key, label, hint }) => (
          <li key={key} className="space-y-2">
            <CheckboxField
              label={label}
              hint={hint}
              checked={isDocumentDelivered(current[key])}
              onChange={(checked) => setDelivered(key, checked)}
            />
            {key === 'certificadoDelitosSexuales' && isDocumentDelivered(certificado) ? (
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
