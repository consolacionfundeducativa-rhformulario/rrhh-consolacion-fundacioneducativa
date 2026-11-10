import React, { useState } from 'react';
import {
  X,
  Share2,
  Mail,
  Users,
  CheckCircle,
  Copy,
  Sparkles,
  Send,
  Lock
} from 'lucide-react';
import { RESPONSABLES_SELECCION } from '../../data/vacanciesMock';
import { CandidateCompareData } from '../../data/compareMock';
import { ThemeConfig } from '../../types';

interface ShareCommitteeModalProps {
  isOpen: boolean;
  onClose: () => void;
  candidates: CandidateCompareData[];
  theme: ThemeConfig;
  onShareSuccess: (msg: string) => void;
}

export const ShareCommitteeModal: React.FC<ShareCommitteeModalProps> = ({
  isOpen,
  onClose,
  candidates,
  theme,
  onShareSuccess,
}) => {
  const [selectedMembers, setSelectedMembers] = useState<string[]>([
    RESPONSABLES_SELECCION[0].id,
    RESPONSABLES_SELECCION[1].id
  ]);
  const [message, setMessage] = useState(
    `Adjunto la comparativa técnica de los ${candidates.length} candidatos finalistas evaluados para su deliberación colegiada.`
  );
  const [copiedLink, setCopiedLink] = useState(false);

  if (!isOpen) return null;

  const toggleMember = (id: string) => {
    if (selectedMembers.includes(id)) {
      if (selectedMembers.length > 1) {
        setSelectedMembers(selectedMembers.filter((m) => m !== id));
      }
    } else {
      setSelectedMembers([...selectedMembers, id]);
    }
  };

  const handleCopyLink = () => {
    navigator.clipboard?.writeText(window.location.href);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    onShareSuccess(
      `Comparativa enviada con éxito a ${selectedMembers.length} miembros del Comité de Selección.`
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-neutral-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border-2 border-neutral-200 space-y-5 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold">
              <Share2 className="w-5 h-5" />
            </div>
            <div>
              <span className="text-xs font-black uppercase text-blue-700">Tribunal de Selección</span>
              <h3 className="text-lg font-black text-neutral-950">Compartir Evaluación</h3>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-neutral-400 hover:text-neutral-900 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSend} className="space-y-4 text-xs">
          {/* Members selector */}
          <div>
            <label className="block font-black text-neutral-800 uppercase tracking-wider mb-2">
              Miembros Convocados del Comité *
            </label>
            <div className="space-y-2">
              {RESPONSABLES_SELECCION.map((resp) => {
                const isChecked = selectedMembers.includes(resp.id);
                return (
                  <div
                    key={resp.id}
                    onClick={() => toggleMember(resp.id)}
                    className={`p-3 rounded-2xl border-2 flex items-center justify-between cursor-pointer transition-all ${
                      isChecked
                        ? 'border-blue-500 bg-blue-50/70 text-blue-950 shadow-2xs'
                        : 'border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-700'
                    }`}
                  >
                    <div>
                      <span className="font-black text-sm block">{resp.nombre}</span>
                      <span className="text-[11px] text-neutral-500 font-medium">{resp.cargo}</span>
                    </div>
                    {isChecked && <CheckCircle className="w-4 h-4 text-blue-600 shrink-0" />}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Observations message */}
          <div>
            <label className="block font-black text-neutral-800 uppercase tracking-wider mb-1.5">
              Mensaje / Dictamen Preliminar para el Tribunal
            </label>
            <textarea
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs font-medium rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 bg-white text-neutral-950"
            />
          </div>

          {/* Enlace seguro */}
          <div className="p-3 bg-neutral-100 rounded-2xl flex items-center justify-between gap-2 border border-neutral-200">
            <div className="flex items-center gap-2 min-w-0">
              <Lock className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="text-[11px] text-neutral-600 truncate font-mono">
                https://claustro.colegiosconsolacion.com/evaluacion/com-2026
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
              className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black shadow-xs cursor-pointer active:scale-98"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Enviar al Comité</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
