import React from 'react';
import {
  Palette,
  Check,
  Sparkles,
  Info,
  CheckCircle2,
  Sliders,
  Eye,
  Sun,
  Compass,
  Heart,
  BookOpen
} from 'lucide-react';
import { ThemeConfig, ThemeId } from '../../types';
import { THEME_OPTIONS } from '../../data/mockData';

interface ThemeSettingsTabProps {
  currentTheme: ThemeConfig;
  onSelectTheme: (themeId: ThemeId) => void;
  showToast: (msg: string) => void;
}

export const ThemeSettingsTab: React.FC<ThemeSettingsTabProps> = ({
  currentTheme,
  onSelectTheme,
  showToast,
}) => {
  const handleApplyTheme = (theme: ThemeConfig) => {
    onSelectTheme(theme.id);
    showToast(`Propuesta cromática aplicada: ${theme.name}`);
  };

  return (
    <div className="space-y-6">
      {/* Informative Header Banner */}
      <div className="bg-gradient-to-r from-brand-900 via-indigo-900 to-purple-950 p-6 sm:p-8 rounded-3xl text-white shadow-sm border border-neutral-200">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-md text-amber-300 flex items-center justify-center shrink-0 border border-white/20">
              <Palette className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-amber-300 bg-white/10 px-2.5 py-0.5 rounded-full">
                  IDENTIDAD VISUAL Y ERGONOMÍA
                </span>
                <span className="text-xs text-brand-200 font-bold">4 Propuestas Exclusivas</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-black text-white mt-1">
                Propuestas de Color, Tipografía y Ambiente
              </h3>
              <p className="text-xs sm:text-sm text-brand-100 max-w-2xl mt-1 leading-relaxed">
                Selecciona la atmósfera visual que mejor responda al momento institucional. Cada propuesta ha sido formulada para ofrecer descanso ocular en jornadas prolongadas de selección, alto contraste y calidez vocacional.
              </p>
            </div>
          </div>

          <div className="bg-white/10 backdrop-blur-md px-4 py-3 rounded-2xl border border-white/15 shrink-0 text-right">
            <span className="text-[10px] font-bold text-amber-300 uppercase block">Tema Activo Actualmente</span>
            <span className="text-sm font-black text-white block mt-0.5">{currentTheme.name}</span>
          </div>
        </div>
      </div>

      {/* Grid of 4 Curated Theme Proposals */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {THEME_OPTIONS.map((themeOption, idx) => {
          const isActive = currentTheme.id === themeOption.id;

          const themeIcons = [Compass, BookOpen, Heart, Sun];
          const IconComponent = themeIcons[idx % themeIcons.length];

          return (
            <div
              key={themeOption.id}
              className={`bg-white rounded-3xl p-6 sm:p-7 border-2 transition-all flex flex-col justify-between shadow-xs ${
                isActive
                  ? 'border-brand-600 ring-4 ring-brand-600/15 shadow-md'
                  : 'border-neutral-200/90 hover:border-neutral-300 hover:shadow-sm'
              }`}
            >
              <div>
                {/* Header of the Theme Card */}
                <div className="flex items-start justify-between gap-4 pb-4 border-b border-neutral-100">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-11 h-11 rounded-2xl flex items-center justify-center text-white shadow-xs shrink-0"
                      style={{ backgroundColor: themeOption.primaryColor }}
                    >
                      <IconComponent className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider text-neutral-400 block font-mono">
                        OPCIÓN {idx + 1}
                      </span>
                      <h4 className="text-lg font-black text-neutral-950 leading-tight">
                        {themeOption.name}
                      </h4>
                    </div>
                  </div>

                  {isActive ? (
                    <span className="px-3 py-1 rounded-full text-xs font-black bg-brand-100 text-brand-800 border border-brand-200 flex items-center gap-1.5 shrink-0 shadow-2xs">
                      <CheckCircle2 className="w-3.5 h-3.5 text-brand-600" />
                      <span>Activa</span>
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-neutral-100 text-neutral-500 border border-neutral-200 shrink-0">
                      Disponible
                    </span>
                  )}
                </div>

                {/* Tagline & Rationale */}
                <div className="my-4 space-y-2">
                  <p className="text-xs font-black text-neutral-800 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    <span>{themeOption.tagline}</span>
                  </p>
                  <p className="text-xs text-neutral-600 leading-relaxed font-medium">
                    {themeOption.description}
                  </p>
                </div>

                {/* Color Swatches Strip */}
                <div className="bg-neutral-50 p-3.5 rounded-2xl border border-neutral-200/80 mb-5">
                  <span className="text-[10px] font-black uppercase tracking-wider text-neutral-400 block mb-2 font-mono">
                    Muestrario de Gama Cromática:
                  </span>
                  <div className="grid grid-cols-4 gap-2 text-center text-[10px] font-bold">
                    <div>
                      <div
                        className="h-8 rounded-xl shadow-2xs border border-black/10 mb-1"
                        style={{ backgroundColor: themeOption.primaryColor }}
                      />
                      <span className="text-neutral-600">Principal</span>
                    </div>
                    <div>
                      <div
                        className="h-8 rounded-xl shadow-2xs border border-black/10 mb-1 flex items-center justify-center text-white text-[9px] font-mono"
                        style={{ backgroundColor: themeOption.primaryBg.includes('blue') ? '#1d4ed8' : themeOption.primaryBg.includes('emerald') ? '#047857' : themeOption.primaryBg.includes('orange') ? '#c2410c' : '#6d28d9' }}
                      >
                        Botón
                      </div>
                      <span className="text-neutral-600">Acción</span>
                    </div>
                    <div>
                      <div
                        className="h-8 rounded-xl shadow-2xs border border-black/10 mb-1 flex items-center justify-center text-neutral-900 font-bold text-[9px]"
                        style={{ backgroundColor: '#fef08a' }}
                      >
                        Ámbar
                      </div>
                      <span className="text-neutral-600">Acento</span>
                    </div>
                    <div>
                      <div
                        className="h-8 rounded-xl shadow-2xs border border-black/10 mb-1"
                        style={{ backgroundColor: themeOption.sidebarBg.replace('bg-[', '').replace(']', '') }}
                      />
                      <span className="text-neutral-600">Navegación</span>
                    </div>
                  </div>
                </div>

                {/* Mini UI Simulated Header Preview */}
                <div className="rounded-2xl overflow-hidden border border-neutral-200 text-xs mb-5 shadow-2xs">
                  <div className={`${themeOption.bannerBg} p-3.5 text-white flex items-center justify-between`}>
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-lg bg-white/20 flex items-center justify-center font-bold text-[10px]">
                        C
                      </div>
                      <span className="font-bold text-xs">Claustro Docente</span>
                    </div>
                    <span className="px-2 py-0.5 rounded text-[10px] font-black bg-white/20 text-white">
                      Vista previa
                    </span>
                  </div>
                  <div className="p-3 bg-white flex items-center justify-between gap-2 border-t border-neutral-100">
                    <span className="text-[11px] text-neutral-600 font-medium">Bolsa Docente 2026/27</span>
                    <span className="px-2.5 py-1 rounded-lg text-[10px] font-black bg-brand-50 text-brand-900 border border-brand-200">
                      10 Aspirantes
                    </span>
                  </div>
                </div>
              </div>

              {/* Action Button */}
              <button
                type="button"
                onClick={() => handleApplyTheme(themeOption)}
                className={`w-full py-3 rounded-2xl text-xs sm:text-sm font-black transition-all cursor-pointer flex items-center justify-center gap-2 ${
                  isActive
                    ? 'bg-neutral-900 text-white shadow-xs cursor-default'
                    : 'bg-neutral-100 hover:bg-neutral-200 text-neutral-900 border border-neutral-300 hover:border-neutral-400 active:scale-98'
                }`}
              >
                {isActive ? (
                  <>
                    <Check className="w-4 h-4 text-amber-300" />
                    <span>Propuesta Activa Actualmente</span>
                  </>
                ) : (
                  <>
                    <Palette className="w-4 h-4 text-neutral-600" />
                    <span>Aplicar Propuesta {idx + 1}</span>
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
