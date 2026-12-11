import React from 'react';
import {
  X,
  Mail,
  Phone,
  GraduationCap,
  Briefcase,
  CheckCircle,
  Calendar,
  Share2,
  Star,
  ExternalLink
} from 'lucide-react';
import { Candidate, ThemeConfig } from '../types';

interface CandidateModalProps {
  candidate: Candidate | null;
  onClose: () => void;
  theme: ThemeConfig;
  onOpenFullProfile?: (cand: Candidate) => void;
}

export const CandidateModal: React.FC<CandidateModalProps> = ({
  candidate,
  onClose,
  theme,
  onOpenFullProfile,
}) => {
  if (!candidate) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border-2 border-neutral-200 animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-start justify-between pb-5 border-b border-neutral-200">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-brand-900 to-indigo-700 text-amber-300 font-black text-xl flex items-center justify-center border-2 border-white shadow-md">
              {candidate.name
                .split(' ')
                .map((n) => n[0])
                .slice(0, 2)
                .join('')}
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h3 className="text-xl sm:text-2xl font-black text-neutral-950">
                  {candidate.name}
                </h3>
                <div className="flex items-center gap-1 bg-amber-100 text-amber-900 border border-amber-300 px-2.5 py-0.5 rounded-lg text-xs font-bold">
                  <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                  <span>{candidate.rating}</span>
                </div>
              </div>
              <p className="text-sm font-semibold text-neutral-600 mt-0.5">
                {candidate.specialty} · {candidate.department}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 text-neutral-400 hover:text-neutral-700 rounded-xl hover:bg-neutral-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="mt-6 space-y-6">
          {/* Quick contact strip */}
          <div className="flex flex-wrap gap-4 text-xs sm:text-sm text-neutral-700 bg-neutral-50 p-4 rounded-2xl border border-neutral-200 font-medium">
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-brand-600" />
              <span>{candidate.email}</span>
            </div>
            <div className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-brand-600" />
              <span>{candidate.phone}</span>
            </div>
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-brand-600" />
              <span>Inscrito: {candidate.appliedDate}</span>
            </div>
          </div>

          {/* Current Stage */}
          <div>
            <h4 className="text-xs font-black uppercase tracking-wider text-neutral-500 mb-2">
              Estado Actual del Proceso
            </h4>
            <div className="flex items-center justify-between p-4 rounded-2xl bg-brand-50 border-2 border-brand-200 text-sm">
              <div className="flex items-center gap-2.5">
                <CheckCircle className="w-5 h-5 text-brand-600" />
                <span className="font-bold text-brand-950">{candidate.stageLabel}</span>
              </div>
              <span className="text-brand-800 font-bold text-xs">
                Fuente: {candidate.source}
              </span>
            </div>
          </div>

          {/* Education & Academic Experience */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 sm:p-5 rounded-2xl border-2 border-neutral-200 bg-white">
              <div className="flex items-center gap-2 text-xs font-black text-neutral-700 uppercase mb-2">
                <GraduationCap className="w-4 h-4 text-brand-600" />
                <span>Titulación Académica</span>
              </div>
              <p className="text-sm font-bold text-neutral-950">
                {candidate.education}
              </p>
              {candidate.bilingualLevel && (
                <p className="text-xs text-brand-700 mt-2 font-bold bg-brand-50 p-2 rounded-lg border border-brand-100">
                  Nivel de Idioma: {candidate.bilingualLevel}
                </p>
              )}
            </div>

            <div className="p-4 sm:p-5 rounded-2xl border-2 border-neutral-200 bg-white">
              <div className="flex items-center gap-2 text-xs font-black text-neutral-700 uppercase mb-2">
                <Briefcase className="w-4 h-4 text-brand-600" />
                <span>Experiencia Acreditada</span>
              </div>
              <p className="text-sm font-bold text-neutral-950">
                {candidate.experienceYears} años en centros educativos
              </p>
              <p className="text-xs text-neutral-500 mt-1 font-medium">
                Acreditación oficial docente y máster universitario.
              </p>
            </div>
          </div>

          {/* Competency tags */}
          <div>
            <h4 className="text-xs font-black uppercase tracking-wider text-neutral-500 mb-2">
              Competencias y Habilidades Destacadas
            </h4>
            <div className="flex flex-wrap gap-2">
              {candidate.tags.map((tag, i) => (
                <span
                  key={i}
                  className="px-3.5 py-1.5 bg-neutral-100 text-neutral-800 text-xs sm:text-sm rounded-xl border border-neutral-200 font-bold"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Modal Actions */}
        <div className="mt-8 pt-5 border-t border-neutral-200 flex flex-wrap items-center justify-between gap-3">
          <button
            onClick={() => {
              alert(`Enlace de expediente copiado para ${candidate.name}`);
            }}
            className="flex items-center gap-1.5 text-xs sm:text-sm text-neutral-600 hover:text-neutral-950 font-bold"
          >
            <Share2 className="w-4 h-4" />
            <span>Compartir expediente</span>
          </button>

          <div className="flex items-center gap-2.5">
            <button
              onClick={onClose}
              className="px-4 py-2.5 text-xs sm:text-sm font-bold text-neutral-700 hover:text-neutral-950 rounded-xl hover:bg-neutral-100 transition-colors"
            >
              Cerrar
            </button>
            {onOpenFullProfile && (
              <button
                onClick={() => {
                  onClose();
                  onOpenFullProfile(candidate);
                }}
                className="px-5 py-2.5 text-xs sm:text-sm font-black text-white bg-brand-600 hover:bg-brand-700 rounded-xl transition-colors shadow-sm"
              >
                Abrir Ficha Completa (5 Pestañas)
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
