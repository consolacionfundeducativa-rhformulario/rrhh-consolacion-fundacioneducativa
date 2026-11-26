import React, { useState, useEffect } from 'react';
import {
  X,
  Share2,
  CheckCircle,
  Send,
  Lock,
  UserPlus,
  Users
} from 'lucide-react';
import { getConfiguredExaminadores } from '../../utils/fundacionStorage';
import { CandidateCompareData } from '../../data/compareMock';
import { ComparativeReport, ThemeConfig } from '../../types';

interface ShareCommitteeModalProps {
  isOpen: boolean;
  onClose: () => void;
  candidates: CandidateCompareData[];
  theme: ThemeConfig;
  report?: ComparativeReport | null;
  vacancyTitle?: string;
  onShareSuccess: (msg: string) => void;
  onShareConfirm?: (payload: {
    recipients: string[];
    noteText: string;
  }) => Promise<void> | void;
}

export const ShareCommitteeModal: React.FC<ShareCommitteeModalProps> = ({
  isOpen,
  onClose,
  candidates,
  report,
  vacancyTitle,
  onShareSuccess,
  onShareConfirm
}) => {
  const [configuredExaminers, setConfiguredExaminers] = useState<string[]>(() =>
    getConfiguredExaminadores()
  );
  const [selectedRecipients, setSelectedRecipients] = useState<string[]>(() => {
    const initial = getConfiguredExaminadores();
    return initial.length > 0 ? [initial[0]] : [];
  });
  const [customRecipientInput, setCustomRecipientInput] = useState('');
  const [customRecipients, setCustomRecipients] = useState<string[]>([]);
  const [message, setMessage] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const syncExaminers = () => {
      setConfiguredExaminers(getConfiguredExaminadores());
    };
    window.addEventListener('taxonomies_settings_changed', syncExaminers);
    window.addEventListener('dropdowns_settings_changed', syncExaminers);
    return () => {
      window.removeEventListener('taxonomies_settings_changed', syncExaminers);
      window.removeEventListener('dropdowns_settings_changed', syncExaminers);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const latestExaminers = getConfiguredExaminadores();
    setConfiguredExaminers(latestExaminers);
    const knownNames = new Set(latestExaminers);
    const preShared = report?.sharedWith || [];
    const customFromReport = preShared.filter((r) => !knownNames.has(r));

    setCustomRecipients(customFromReport);
    setSelectedRecipients(
      preShared.length > 0
        ? preShared
        : latestExaminers.length > 0
        ? [latestExaminers[0]]
        : []
    );

    const candCount = report?.candidateNames?.length || candidates.length;
    const contextLabel = report?.title
      ? `el informe "${report.title}"`
      : vacancyTitle
      ? `la comparativa para ${vacancyTitle}`
      : `la comparativa técnica de los ${candCount} candidatos finalistas`;

    setMessage(
      report?.conclusion?.trim()
        ? `Comparto con el equipo ${contextLabel}. Conclusión preliminar: ${report.conclusion.trim()}`
        : `Adjunto ${contextLabel} para su revisión, notas y valoración conjunta en equipo.`
    );
    setCustomRecipientInput('');
    setCopiedLink(false);
    setIsSubmitting(false);
  }, [isOpen, report, candidates.length, vacancyTitle]);

  if (!isOpen) return null;

  const toggleRecipient = (label: string) => {
    setSelectedRecipients((prev) => {
      if (prev.includes(label)) {
        return prev.length > 1 ? prev.filter((m) => m !== label) : prev;
      }
      return [...prev, label];
    });
  };

  const handleAddCustomRecipient = () => {
    const val = customRecipientInput.trim();
    if (!val) return;
    if (!customRecipients.includes(val) && !configuredExaminers.includes(val)) {
      setCustomRecipients((prev) => [...prev, val]);
    }
    if (!selectedRecipients.includes(val)) {
      setSelectedRecipients((prev) => [...prev, val]);
    }
    setCustomRecipientInput('');
  };

  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?comparativa=${encodeURIComponent(report?.id || 'evaluacion-activa')}`
      : 'https://claustro.colegiosconsolacion.com/evaluacion/com-2026';

  const handleCopyLink = () => {
    navigator.clipboard?.writeText(shareUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      if (onShareConfirm) {
        await onShareConfirm({
          recipients: selectedRecipients,
          noteText: message.trim()
        });
      }
      onShareSuccess(
        `Informe comparativo compartido con ${selectedRecipients.length} ${
          selectedRecipients.length === 1 ? 'miembro' : 'miembros'
        } del equipo.`
      );
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-neutral-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border-2 border-neutral-200 space-y-5 animate-in fade-in zoom-in-95 duration-150 my-4">
        <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold shrink-0">
              <Share2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="text-xs font-black uppercase text-indigo-700">
                Colaboración de Equipo y Tribunal
              </span>
              <h3 className="text-lg font-black text-neutral-950 truncate">
                {report?.title ? `Compartir: ${report.title}` : 'Compartir Informe Comparativo'}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-neutral-400 hover:text-neutral-900 rounded-lg cursor-pointer shrink-0"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSend} className="space-y-4 text-xs">
          {/* Members selector */}
          <div>
            <label className="block font-black text-neutral-800 uppercase tracking-wider mb-2">
              Miembros del Equipo Convocados *
            </label>
            <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
              {configuredExaminers.map((examinerName) => {
                const isChecked = selectedRecipients.includes(examinerName);
                return (
                  <div
                    key={examinerName}
                    onClick={() => toggleRecipient(examinerName)}
                    className={`p-3 rounded-2xl border-2 flex items-center justify-between cursor-pointer transition-all ${
                      isChecked
                        ? 'border-indigo-500 bg-indigo-50/70 text-indigo-950 shadow-2xs'
                        : 'border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-700'
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <span className="font-black text-sm block truncate">{examinerName}</span>
                      <span className="text-[11px] text-neutral-500 font-medium block truncate">
                        Examinador / Tribunal configurado en Ajustes
                      </span>
                    </div>
                    {isChecked && <CheckCircle className="w-4 h-4 text-indigo-600 shrink-0" />}
                  </div>
                );
              })}

              {customRecipients.map((name) => {
                const isChecked = selectedRecipients.includes(name);
                return (
                  <div
                    key={name}
                    onClick={() => toggleRecipient(name)}
                    className={`p-3 rounded-2xl border-2 flex items-center justify-between cursor-pointer transition-all ${
                      isChecked
                        ? 'border-indigo-500 bg-indigo-50/70 text-indigo-950 shadow-2xs'
                        : 'border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-700'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Users className="w-4 h-4 text-indigo-600 shrink-0" />
                      <span className="font-bold text-sm truncate">{name}</span>
                    </div>
                    {isChecked && <CheckCircle className="w-4 h-4 text-indigo-600 shrink-0" />}
                  </div>
                );
              })}
            </div>

            {/* Add custom teammate */}
            <div className="mt-2.5 flex items-center gap-2">
              <input
                type="text"
                value={customRecipientInput}
                onChange={(e) => setCustomRecipientInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustomRecipient();
                  }
                }}
                placeholder="Añadir dirección o compañero (nombre o email)..."
                className="flex-1 px-3 py-2 rounded-xl border border-neutral-200 bg-neutral-50 focus:bg-white text-xs text-neutral-900 focus:outline-none focus:border-indigo-600"
              />
              <button
                type="button"
                onClick={handleAddCustomRecipient}
                className="px-3 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 font-bold inline-flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Añadir</span>
              </button>
            </div>
          </div>

          {/* Observations message / team note */}
          <div>
            <label className="block font-black text-neutral-800 uppercase tracking-wider mb-1.5">
              Nota para el Equipo (se guardará en el informe)
            </label>
            <textarea
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs font-medium rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-indigo-600 bg-white text-neutral-950"
            />
          </div>

          {/* Enlace seguro */}
          <div className="p-3 bg-neutral-100 rounded-2xl flex items-center justify-between gap-2 border border-neutral-200">
            <div className="flex items-center gap-2 min-w-0">
              <Lock className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="text-[11px] text-neutral-600 truncate font-mono">
                {shareUrl}
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopyLink}
              className="px-3 py-1 rounded-xl bg-white border border-neutral-300 hover:bg-neutral-50 text-[11px] font-bold text-neutral-800 shrink-0 cursor-pointer"
            >
              {copiedLink ? '¡Copiado!' : 'Copiar'}
            </button>
          </div>

          {/* Action buttons */}
          <div className="pt-3 border-t border-neutral-100 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-neutral-300 text-neutral-700 font-bold hover:bg-neutral-100 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-black shadow-xs cursor-pointer active:scale-98"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isSubmitting ? 'Compartiendo...' : 'Compartir en Equipo'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
