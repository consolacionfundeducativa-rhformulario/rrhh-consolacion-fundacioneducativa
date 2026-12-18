import React from 'react';
import { CheckCircle2, Mail } from 'lucide-react';
import { Candidate, CandidateDetailed, VacancyItem } from '../../types';
import { Button } from '../ui';
import { Dialog } from '../ui/Dialog';
import { FIELD_CLASSES, FormField } from '../ui/Field';
import {
  buildRejectionEmail,
  openGmailCompose,
  REMITENTE_CONVOCATORIAS,
  toPersonName,
  usableEmail,
} from '../../utils/interviewEmail';

interface RejectionEmailsDialogProps {
  vacancy: VacancyItem | null;
  /** Candidatos asignados a la vacante. */
  candidates: Candidate[];
  candidateDetailedMap?: Record<string, CandidateDetailed>;
  onClose: () => void;
}

/** Contratado o marcado como tal en su ficha: a esa persona no se le escribe. */
function isSelected(cand: Candidate, detailed?: CandidateDetailed): boolean {
  return cand.stage === 'contratado' || (detailed || cand.detailedData)?.estadoGeneral === 'Contratado';
}

/**
 * Al cerrar una vacante: abre en Gmail (cuenta de RRHH), uno a uno, el correo de resultado
 * para cada persona asignada que no ha sido seleccionada.
 */
export const RejectionEmailsDialog: React.FC<RejectionEmailsDialogProps> = ({
  vacancy,
  candidates,
  candidateDetailedMap,
  onClose,
}) => {
  const [positionName, setPositionName] = React.useState('');
  const [opened, setOpened] = React.useState<Set<string>>(() => new Set());
  const [showText, setShowText] = React.useState(false);

  React.useEffect(() => {
    setPositionName(vacancy?.puestoVacante?.trim() || '');
    setOpened(new Set());
    setShowText(false);
  }, [vacancy?.id]);

  const selected = candidates.filter((c) => isSelected(c, candidateDetailedMap?.[c.id]));
  const toNotify = candidates.filter((c) => !isSelected(c, candidateDetailedMap?.[c.id]));
  const preview = buildRejectionEmail({ candidateName: '[Nombre del candidato]', positionName });

  const openFor = (cand: Candidate) => {
    const { subject, body } = buildRejectionEmail({ candidateName: cand.name, positionName });
    if (openGmailCompose(usableEmail(cand.email), subject, body)) {
      setOpened((prev) => new Set(prev).add(cand.id));
    }
  };

  return (
    <Dialog
      open={!!vacancy}
      onClose={onClose}
      size="lg"
      title="Comunicar el resultado a quien no ha sido seleccionado"
      description={`Cada botón abre en Gmail (${REMITENTE_CONVOCATORIAS}) un correo personalizado; revíselo y pulse Enviar.`}
      footer={
        <Button variant="primary" onClick={onClose}>
          Hecho
        </Button>
      }
    >
      <div className="space-y-5">
        <FormField id="rechazo-puesto" label="Puesto (aparece en el correo)">
          <input
            className={FIELD_CLASSES}
            value={positionName}
            onChange={(e) => setPositionName(e.target.value)}
            autoComplete="off"
          />
        </FormField>

        {toNotify.length === 0 ? (
          <p className="rounded-lg bg-neutral-50 px-4 py-6 text-center text-sm text-neutral-600">
            No hay personas asignadas a esta vacante pendientes de comunicar.
          </p>
        ) : (
          <ul className="-my-1 divide-y divide-neutral-100">
            {toNotify.map((cand) => {
              const email = usableEmail(cand.email);
              const done = opened.has(cand.id);
              return (
                <li key={cand.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-neutral-900">{toPersonName(cand.name)}</p>
                    <p className="truncate text-xs text-neutral-500">{email || 'Sin correo válido en su ficha'}</p>
                  </div>
                  {done ? (
                    <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-emerald-700">
                      <CheckCircle2 className="size-4" aria-hidden="true" />
                      Correo abierto en Gmail
                      <button
                        type="button"
                        className="ml-2 text-neutral-500 underline-offset-2 hover:underline"
                        onClick={() => openFor(cand)}
                      >
                        Abrir otra vez
                      </button>
                    </span>
                  ) : (
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={<Mail aria-hidden="true" />}
                      disabled={!email}
                      onClick={() => openFor(cand)}
                    >
                      Abrir correo
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {selected.length > 0 ? (
          <p className="text-xs text-neutral-500">
            No se escribe a quien figura como contratado:{' '}
            {selected.map((c) => toPersonName(c.name)).join(', ')}.
          </p>
        ) : null}

        <div>
          <button
            type="button"
            className="text-sm font-medium text-brand-700 underline-offset-2 hover:underline"
            onClick={() => setShowText((v) => !v)}
            aria-expanded={showText}
          >
            {showText ? 'Ocultar el texto del correo' : 'Ver el texto del correo'}
          </button>
          {showText ? (
            <div className="mt-2 rounded-lg border border-neutral-200 bg-neutral-50 p-4 text-sm leading-relaxed text-neutral-800">
              <p className="mb-3 font-medium text-neutral-900">Asunto: {preview.subject}</p>
              <p className="whitespace-pre-wrap">{preview.body}</p>
              <p className="mt-3 text-xs text-neutral-500">
                Debajo se añade la firma de Gmail de la cuenta de RRHH, con el logotipo y los datos de la institución.
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </Dialog>
  );
};
