import React, { useState } from 'react';
import {
  X,
  Mail,
  Calendar,
  Clock,
  CheckCircle,
  Sparkles,
  Save,
  Send,
  Users,
  FileText
} from 'lucide-react';
import { ThemeConfig } from '../../types';

interface ScheduledReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  theme: ThemeConfig;
  onScheduleSuccess: (msg: string) => void;
}

export const ScheduledReportModal: React.FC<ScheduledReportModalProps> = ({
  isOpen,
  onClose,
  theme,
  onScheduleSuccess,
}) => {
  const [frecuencia, setFrecuencia] = useState<'primer_lunes' | 'semanal' | 'quincenal'>('primer_lunes');
  const [hora, setHora] = useState('09:00');
  const [destinatarios, setDestinatarios] = useState(
    'direccion.general@colegiosconsolacion.com, rrhh@colegiosconsolacion.com'
  );
  const [asunto, setAsunto] = useState('Informe Mensual de Talento y Cobertura de Vacantes - Colegios Consolación');
  const [incluirPdf, setIncluirPdf] = useState(true);
  const [incluirAnalitica, setIncluirAnalitica] = useState(true);
  const [modoCiego, setModoCiego] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onScheduleSuccess(
      `Envío programado activado: Se enviará automáticamente ${
        frecuencia === 'primer_lunes'
          ? 'el primer lunes de cada mes'
          : frecuencia === 'semanal'
          ? 'cada semana los viernes'
          : 'cada quince días'
      } a las ${hora}h a Dirección General.`
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-neutral-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-2xl w-full my-6 shadow-2xl border-2 border-neutral-200 animate-in fade-in zoom-in-95 duration-200 overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 bg-gradient-to-r from-brand-700 via-indigo-600 to-brand-800 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center border border-white/30 text-white">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <span className="text-xs font-black uppercase tracking-wider text-amber-300">
                AUTOMATIZACIÓN & REPORTES
              </span>
              <h3 className="text-xl font-black text-white">
                Programador de Informes Periódicos
              </h3>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 text-white/80 hover:text-white rounded-xl hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 sm:p-7 space-y-5 text-sm bg-neutral-50/50">
          <div>
            <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2">
              Frecuencia de Envío Automático *
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { id: 'primer_lunes', title: '1er Lunes de Mes', desc: 'Resumen mensual consolidado' },
                { id: 'semanal', title: 'Semanal (Viernes)', desc: 'Cierre semanal de convocatorias' },
                { id: 'quincenal', title: 'Quincenal', desc: 'Día 1 y 15 de cada mes' }
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFrecuencia(opt.id as any)}
                  className={`p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                    frecuencia === opt.id
                      ? 'border-brand-600 bg-brand-50/80 text-brand-950 shadow-xs ring-2 ring-brand-500/20'
                      : 'border-neutral-200 bg-white text-neutral-800 hover:bg-neutral-50'
                  }`}
                >
                  <span className="text-xs font-black block">{opt.title}</span>
                  <span className="text-[11px] text-neutral-500 font-medium">{opt.desc}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2">
                Hora del Envío
              </label>
              <input
                type="time"
                value={hora}
                onChange={(e) => setHora(e.target.value)}
                className="w-full px-4 py-3 text-sm font-mono font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-brand-600 bg-white text-neutral-900 shadow-2xs"
              />
            </div>

            <div>
              <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2">
                Asunto del Correo
              </label>
              <input
                type="text"
                value={asunto}
                onChange={(e) => setAsunto(e.target.value)}
                className="w-full px-4 py-3 text-xs sm:text-sm font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-brand-600 bg-white text-neutral-900 shadow-2xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2">
              Destinatarios (Correos electrónicos separados por comas) *
            </label>
            <input
              type="text"
              required
              value={destinatarios}
              onChange={(e) => setDestinatarios(e.target.value)}
              className="w-full px-4 py-3 text-xs sm:text-sm font-medium rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-brand-600 bg-white text-neutral-900 shadow-2xs"
            />
            <p className="text-[11px] text-neutral-500 mt-1">
              Recibirán el informe ejecutivo con estadísticas y el documento PDF membretado anexo.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-white border-2 border-neutral-200 space-y-3">
            <span className="text-xs font-black text-neutral-800 uppercase tracking-wider block">
              Opciones de Contenido y Privacidad:
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="flex items-center gap-2 cursor-pointer font-bold text-neutral-800">
                <input
                  type="checkbox"
                  checked={incluirPdf}
                  onChange={(e) => setIncluirPdf(e.target.checked)}
                  className="rounded text-brand-600"
                />
                <span>Adjuntar Ficha A4 (.PDF) oficial</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer font-bold text-neutral-800">
                <input
                  type="checkbox"
                  checked={incluirAnalitica}
                  onChange={(e) => setIncluirAnalitica(e.target.checked)}
                  className="rounded text-brand-600"
                />
                <span>Incluir gráficos de Time-to-Hire</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer font-bold text-purple-900">
                <input
                  type="checkbox"
                  checked={modoCiego}
                  onChange={(e) => setModoCiego(e.target.checked)}
                  className="rounded text-purple-600"
                />
                <span>Anonimizar candidatos (Modo CV Ciego)</span>
              </label>
            </div>
          </div>

          {/* Footer */}
          <div className="pt-4 border-t border-neutral-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl border-2 border-neutral-300 text-neutral-700 hover:bg-neutral-100 text-xs sm:text-sm font-bold transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs sm:text-sm font-black transition-all shadow-md shadow-brand-600/30 active:scale-98 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>Activar Envío Programado</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
