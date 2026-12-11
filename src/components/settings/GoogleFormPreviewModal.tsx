import React, { useState } from 'react';
import {
  X,
  ExternalLink,
  Copy,
  CheckCircle,
  FileText,
  Sparkles,
  ArrowRight,
  Database,
  FolderOpen,
  Send,
  ShieldCheck,
  Check
} from 'lucide-react';
import { GoogleIntegrationSettings } from '../../data/settingsMock';
import { ThemeConfig } from '../../types';

interface GoogleFormPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: GoogleIntegrationSettings;
  theme: ThemeConfig;
  onSimulateIngestion: () => void;
}

export const GoogleFormPreviewModal: React.FC<GoogleFormPreviewModalProps> = ({
  isOpen,
  onClose,
  settings,
  theme,
  onSimulateIngestion,
}) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleCopy = () => {
    navigator.clipboard?.writeText(settings.googleFormUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 bg-neutral-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-3xl w-full my-6 shadow-2xl border-2 border-neutral-200 animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[92vh] overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 bg-gradient-to-r from-purple-800 via-indigo-700 to-brand-800 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center font-bold text-white border border-white/20">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <span className="text-xs font-black uppercase text-amber-300">
                PORTAL EXTERNO DE CANDIDATURAS
              </span>
              <h3 className="text-xl font-black text-white">
                Formulario de Recogida de Datos (Google Forms)
              </h3>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 text-white/70 hover:text-white rounded-xl hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 sm:p-7 overflow-y-auto space-y-6 flex-1 text-sm bg-neutral-50/50">
          {/* Shareable Link Box */}
          <div className="p-4 rounded-2xl bg-white border-2 border-neutral-200 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-neutral-800 uppercase tracking-wider">
                Enlace Público de Inscripción para Aspirantes:
              </span>
              <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 flex items-center gap-1">
                <Check className="w-3 h-3" />
                <span>Formulario Activo</span>
              </span>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={settings.googleFormUrl}
                className="w-full px-3.5 py-2.5 font-mono text-xs font-medium rounded-xl border border-neutral-300 bg-neutral-50 text-neutral-800 focus:outline-none select-all"
              />
              <button
                type="button"
                onClick={handleCopy}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold transition-all shadow-xs cursor-pointer shrink-0"
              >
                {copied ? <CheckCircle className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? '¡Copiado!' : 'Copiar'}</span>
              </button>
              <a
                href={settings.googleFormUrl}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-bold transition-all shadow-xs cursor-pointer shrink-0"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Abrir en Google Forms</span>
              </a>
            </div>

            <p className="text-[11px] text-neutral-500 font-medium">
              Comparte este enlace en la web de Colegios Consolación, redes sociales o portales de empleo. Cada aspirante que complete el formulario será registrado automáticamente en Claustro.
            </p>
          </div>

          {/* Form Preview Mockup Card */}
          <div className="rounded-2xl border-2 border-purple-200 bg-white p-5 space-y-4 shadow-xs">
            <div className="border-b border-neutral-200 pb-3">
              <span className="text-[10px] font-black uppercase text-purple-700 bg-purple-50 px-2 py-0.5 rounded border border-purple-200 inline-block mb-1">
                Colegios Consolación · Convocatoria Docente 2026/27
              </span>
              <h4 className="font-serif text-lg font-black text-neutral-950">
                Formulario Oficial de Incorporación de Talento Docente
              </h4>
              <p className="text-xs text-neutral-600 mt-1">
                Por favor, cumplimente todos los campos académicos y adjunte su CV en formato PDF. Sus datos serán procesados con absoluta confidencialidad por el Departamento Central de Recursos Humanos.
              </p>
            </div>

            {/* Simulated Questions Preview */}
            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 flex items-center justify-between">
                <div>
                  <span className="font-bold text-neutral-800 block">1. Datos Personales y Contacto *</span>
                  <span className="text-[11px] text-neutral-500">Nombre, Apellidos, DNI/NIE, Fecha de Nacimiento, Teléfono y Correo electrónico</span>
                </div>
                <span className="font-mono text-[10px] font-bold text-brand-700 bg-brand-50 px-2 py-0.5 rounded">➔ Pestaña 1: Personal</span>
              </div>

              <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 flex items-center justify-between">
                <div>
                  <span className="font-bold text-neutral-800 block">2. Titulación Universitaria y Especialidad *</span>
                  <span className="text-[11px] text-neutral-500">Grado/Licenciatura, Universidad de egreso, Año de finalización y Máster de Profesorado</span>
                </div>
                <span className="font-mono text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">➔ Pestaña 2: Titulación</span>
              </div>

              <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 flex items-center justify-between">
                <div>
                  <span className="font-bold text-neutral-800 block">3. Acreditación de Idiomas y DECA *</span>
                  <span className="text-[11px] text-neutral-500">Nivel de inglés (B2/C1/C2), Capacitació Valenciano/Catalán y tenencia de la DECA</span>
                </div>
                <span className="font-mono text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded">➔ Pestaña 2: Idiomas</span>
              </div>

              <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 flex items-center justify-between">
                <div>
                  <span className="font-bold text-neutral-800 block">4. Centros Consolación de Preferencia y Etapa *</span>
                  <span className="text-[11px] text-neutral-500">Selección de colegios (Alcora, Benicarló, Burriana, Castellón, Madrid...) y etapas (INF, PRIM, SEC, BACH, PAS)</span>
                </div>
                <span className="font-mono text-[10px] font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded">➔ Pestaña 3: Postulación</span>
              </div>

              <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 flex items-center justify-between">
                <div>
                  <span className="font-bold text-neutral-800 block">5. Subida de Documentación (PDF / Drive) *</span>
                  <span className="text-[11px] text-neutral-500">Curriculum Vitae actualizado, DNI anverso/reverso y títulos oficiales escaneados</span>
                </div>
                <span className="font-mono text-[10px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">➔ Google Drive Central</span>
              </div>
            </div>
          </div>

          {/* Quick Simulation Trigger */}
          <div className="p-4 rounded-2xl bg-brand-50 border-2 border-brand-200 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div>
              <span className="font-black text-xs text-brand-950 block">
                ¿Deseas probar la recogida y colocación automática?
              </span>
              <span className="text-[11px] text-brand-800 font-medium">
                Ejecuta una simulación para ver cómo los datos viajan desde el formulario hasta la ficha del candidato en Claustro.
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                onClose();
                onSimulateIngestion();
              }}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-black transition-all shadow-xs cursor-pointer shrink-0 active:scale-98"
            >
              <Sparkles className="w-4 h-4 text-amber-300" />
              <span>Simular Ingesta en Vivo</span>
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-neutral-100 border-t-2 border-neutral-200 flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-bold transition-colors cursor-pointer"
          >
            Cerrar Vista Previa
          </button>
        </div>
      </div>
    </div>
  );
};
