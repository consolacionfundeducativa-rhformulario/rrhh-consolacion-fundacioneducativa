import React, { useState } from 'react';
import { Palette, Check, Sparkles, Info, X } from 'lucide-react';
import { ThemeConfig, ThemeId } from '../types';
import { THEME_OPTIONS } from '../data/mockData';

interface ThemeSelectorProps {
  currentTheme: ThemeConfig;
  onSelectTheme: (themeId: ThemeId) => void;
}

export const ThemeSelector: React.FC<ThemeSelectorProps> = ({
  currentTheme,
  onSelectTheme,
}) => {
  const [showInfoModal, setShowInfoModal] = useState(false);

  return (
    <>
      <div className="bg-white/95 backdrop-blur-md border-b border-neutral-200/90 px-4 py-3 sm:px-6 sticky top-0 z-30 shadow-xs">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-100 text-amber-900 border border-amber-200">
              <Palette className="w-5 h-5" />
            </div>
            <div>
              <span className="text-xs font-black uppercase tracking-wider text-neutral-500 block leading-tight">
                Propuestas de Color y Ambiente
              </span>
              <span className="text-sm font-bold text-neutral-900">
                Selecciona una alternativa cromática para transformar la interfaz:
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {THEME_OPTIONS.map((theme) => {
              const isSelected = currentTheme.id === theme.id;
              return (
                <button
                  key={theme.id}
                  onClick={() => onSelectTheme(theme.id)}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all ${
                    isSelected
                      ? 'bg-neutral-900 text-white shadow-md ring-2 ring-neutral-900/30 ring-offset-2'
                      : 'bg-neutral-100 hover:bg-neutral-200 text-neutral-800 border border-neutral-200'
                  }`}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full shrink-0 border border-white/60 shadow-xs"
                    style={{ backgroundColor: theme.primaryColor }}
                  />
                  <span className="whitespace-nowrap">{theme.name.split('.')[1] || theme.name}</span>
                  {isSelected && <Check className="w-4 h-4 text-amber-300" />}
                </button>
              );
            })}

            <button
              onClick={() => setShowInfoModal(true)}
              className="p-2 text-neutral-600 hover:text-neutral-900 rounded-xl hover:bg-neutral-100 border border-neutral-200 transition-colors"
              title="Ver fundamentación pedagógica y psicología del color"
            >
              <Info className="w-4 h-4 text-blue-600" />
            </button>
          </div>
        </div>
      </div>

      {/* Rationale Modal */}
      {showInfoModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border border-neutral-200 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-4 border-b border-neutral-100">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-blue-100 text-blue-800">
                  <Sparkles className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-xl font-black text-neutral-900">
                    Propuestas de Paleta y Color para Claustro
                  </h3>
                  <p className="text-xs sm:text-sm text-neutral-500 font-medium">
                    Diseñadas para ser visuales, amigables, humanas y con alta legibilidad
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowInfoModal(false)}
                className="p-2 text-neutral-400 hover:text-neutral-700 rounded-xl hover:bg-neutral-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-5 space-y-4 max-h-[65vh] overflow-y-auto pr-1">
              {THEME_OPTIONS.map((theme) => (
                <div
                  key={theme.id}
                  onClick={() => onSelectTheme(theme.id)}
                  className={`p-5 rounded-2xl border-2 transition-all cursor-pointer ${
                    currentTheme.id === theme.id
                      ? 'border-blue-600 bg-blue-50/50 shadow-sm ring-1 ring-blue-500/20'
                      : 'border-neutral-200 hover:border-neutral-300 bg-neutral-50/50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span
                        className="w-5 h-5 rounded-full border-2 border-white shadow-xs"
                        style={{ backgroundColor: theme.primaryColor }}
                      />
                      <h4 className="font-bold text-base text-neutral-900">{theme.name}</h4>
                    </div>
                    {currentTheme.id === theme.id ? (
                      <span className="text-xs font-bold text-blue-700 bg-blue-100 px-3 py-1 rounded-full border border-blue-200">
                        Activa
                      </span>
                    ) : (
                      <span className="text-xs font-semibold text-neutral-500 hover:text-neutral-900">
                        Hacer clic para activar
                      </span>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm font-semibold text-neutral-700 mt-1.5 italic">
                    "{theme.tagline}"
                  </p>
                  <p className="text-xs sm:text-sm text-neutral-600 mt-2 leading-relaxed">
                    {theme.description}
                  </p>
                  <div className="mt-3 pt-3 border-t border-neutral-200/70 flex flex-wrap items-center gap-4 text-xs text-neutral-600">
                    <span>
                      <strong className="text-neutral-900">Banner:</strong> Colorido luminoso (sin negro)
                    </span>
                    <span>·</span>
                    <span>
                      <strong className="text-neutral-900">Tipografía:</strong> Plus Jakarta Sans (Alta legibilidad)
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 flex justify-end">
              <button
                onClick={() => setShowInfoModal(false)}
                className="px-6 py-2.5 bg-neutral-900 text-white text-xs sm:text-sm font-bold rounded-xl hover:bg-neutral-800 transition-colors shadow-sm"
              >
                Cerrar y explorar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
