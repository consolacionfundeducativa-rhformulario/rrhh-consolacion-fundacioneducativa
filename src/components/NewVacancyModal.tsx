import React, { useState } from 'react';
import { X, Briefcase, Plus, Check } from 'lucide-react';
import { ThemeConfig } from '../types';

interface NewVacancyModalProps {
  isOpen: boolean;
  onClose: () => void;
  theme: ThemeConfig;
  onSuccess: (vacancyTitle: string) => void;
}

export const NewVacancyModal: React.FC<NewVacancyModalProps> = ({
  isOpen,
  onClose,
  theme,
  onSuccess,
}) => {
  const [title, setTitle] = useState('');
  const [department, setDepartment] = useState('Secundaria y Bachillerato');
  const [positions, setPositions] = useState('1');
  const [priority, setPriority] = useState<'alta' | 'media' | 'baja'>('alta');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onSuccess(title);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-neutral-200 animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between pb-4 border-b border-neutral-100">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-50 text-amber-700">
              <Briefcase className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-neutral-900">
                Apertura de Convocatoria Docente
              </h3>
              <p className="text-xs text-neutral-500">
                Nueva vacante para el claustro académico
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-neutral-400 hover:text-neutral-600 rounded-lg hover:bg-neutral-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Título del Puesto / Especialidad Docente *
            </label>
            <input
              type="text"
              required
              placeholder="Ej. Profesor/a de Biología y Geología (Bilingüe)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-neutral-200 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Etapa Educativa
              </label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-neutral-200 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500 bg-white"
              >
                <option value="Infantil">Educación Infantil</option>
                <option value="Primaria">Educación Primaria</option>
                <option value="Secundaria y Bachillerato">Secundaria y Bachillerato</option>
                <option value="Idiomas">Idiomas y Bilingüismo</option>
                <option value="Orientación">Dpto. de Orientación</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Número de Plazas
              </label>
              <input
                type="number"
                min="1"
                max="10"
                value={positions}
                onChange={(e) => setPositions(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-neutral-200 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Nivel de Prioridad
            </label>
            <div className="flex gap-2">
              {(['alta', 'media', 'baja'] as const).map((p) => (
                <button
                  type="button"
                  key={p}
                  onClick={() => setPriority(p)}
                  className={`flex-1 py-2 text-xs font-semibold rounded-lg capitalize border transition-all ${
                    priority === p
                      ? p === 'alta'
                        ? 'bg-rose-50 text-rose-700 border-rose-300'
                        : p === 'media'
                        ? 'bg-amber-50 text-amber-700 border-amber-300'
                        : 'bg-neutral-100 text-neutral-700 border-neutral-300'
                      : 'border-neutral-200 text-neutral-500 hover:bg-neutral-50'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-neutral-100 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-neutral-600 hover:text-neutral-900 rounded-lg hover:bg-neutral-100"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl shadow-xs transition-colors"
            >
              Publicar Convocatoria
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
