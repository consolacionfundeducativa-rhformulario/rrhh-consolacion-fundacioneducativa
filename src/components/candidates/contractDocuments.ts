import type { AdministracionInfo, DocumentUpload } from '../../types';

/**
 * Papeles que se piden para el contrato. La ficha solo anota si los ha entregado: los documentos
 * se guardan en su carpeta de Drive, y ni el IBAN ni el número de la Seguridad Social se piden
 * aquí (auditoría, § 2.2). Los usan la pestaña Documentación y la ficha imprimible.
 */
export type ContractDocumentKey =
  | 'certificadoDelitosSexuales'
  | 'dniEscaneado'
  | 'formRetencionesIrpf'
  | 'certificadoBancario'
  | 'seguridadSocialAdjunto'
  | 'nifAdjunto'
  | 'titulacionesAdjunto'
  | 'decaAdjunto';

export const CONTRACT_DOCUMENTS: { key: ContractDocumentKey; label: string; hint?: string }[] = [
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
  { key: 'titulacionesAdjunto', label: 'Titulaciones', hint: 'Copia de los títulos: grado, máster…' },
  { key: 'decaAdjunto', label: 'DECA', hint: 'Declaración Eclesiástica de Competencia Académica.' },
];

const PENDING: DocumentUpload = { estado: 'Pendiente' };

/** Lo que vale para una ficha que aún no tiene este apartado: las que llegan del formulario no lo traen. */
export const EMPTY_ADMINISTRACION: AdministracionInfo = {
  formRetencionesIrpf: PENDING,
  dniEscaneado: PENDING,
  iban: '',
  certificadoBancario: PENDING,
  certificadoDelitosSexuales: { estado: 'Pendiente', fechaEmision: '' },
  numSeguridadSocial: '',
  seguridadSocialAdjunto: PENDING,
  nif: '',
  nifAdjunto: PENDING,
  titulacionesAdjunto: PENDING,
  decaAdjunto: PENDING,
  driveSyncStatus: 'pendiente',
};

/** «Válido» o «Subido»: lo ha entregado. «Pendiente» o «Caducado»: no. */
export const isDocumentDelivered = (doc?: DocumentUpload): boolean =>
  doc?.estado === 'Válido' || doc?.estado === 'Subido';

export function countDeliveredDocuments(administracion?: AdministracionInfo): number {
  const current = administracion || EMPTY_ADMINISTRACION;
  return CONTRACT_DOCUMENTS.filter(({ key }) => isDocumentDelivered(current[key])).length;
}

/** «Todavía no ha entregado ninguno.», «Ha entregado 2 de 6.» o «Ha entregado todos.» */
export function deliveredDocumentsLabel(delivered: number): string {
  if (delivered === 0) return 'Todavía no ha entregado ninguno.';
  if (delivered >= CONTRACT_DOCUMENTS.length) return 'Ha entregado todos.';
  return `Ha entregado ${delivered} de ${CONTRACT_DOCUMENTS.length}.`;
}
