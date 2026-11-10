import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Printer,
  Download,
  Award,
  CheckCircle,
  Building,
  GraduationCap,
  ShieldCheck,
  Star,
  FileText,
  Loader2,
  Sparkles
} from 'lucide-react';
import {
  CandidateCompareData,
  CANDIDATE_COLOR_PALETTES,
  RADAR_COMPETENCIES
} from '../../data/compareMock';
import { VacancyItem, ThemeConfig } from '../../types';
import { exportElementToPdf, safeTriggerPrint } from '../../utils/pdfExport';

interface ComparePrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  candidates: CandidateCompareData[];
  referenceVacancy?: VacancyItem | null;
  matchScores: Record<string, number>;
  theme: ThemeConfig;
}

export const ComparePrintModal: React.FC<ComparePrintModalProps> = ({
  isOpen,
  onClose,
  candidates,
  referenceVacancy,
  matchScores,
  theme,
}) => {
  const sheetRef = useRef<HTMLDivElement>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') onClose();
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3800);
  };

  const handlePrint = () => {
    showToast('Lanzando diálogo de impresión...');
    const ok = safeTriggerPrint();
    if (!ok) {
      showToast('Ventana de impresión bloqueada. Utilice "Descargar PDF".');
    }
  };

  const handleDownloadPdf = async () => {
    if (isExporting) return;
    setIsExporting(true);
    showToast('Generando documento PDF oficial en formato horizontal...');

    try {
      const success = await exportElementToPdf(sheetRef.current, {
        filename: `Comparativa_Ejecutiva_${candidates.length}_Aspirantes.pdf`,
        orientation: 'landscape',
        format: 'a4',
        margin: [6, 8, 6, 8],
        scale: 2
      });

      if (success) {
        showToast('¡PDF de la comparativa descargado con éxito!');
      } else {
        showToast('Iniciando diálogo de guardado del navegador...');
        safeTriggerPrint();
      }
    } catch (err) {
      console.error('Error in handleDownloadPdf:', err);
      showToast('Guardando a través del diálogo de impresión...');
      safeTriggerPrint();
    } finally {
      setIsExporting(false);
    }
  };

  // Helper for Radar polygon calculation inside printable A4
  const numAxes = RADAR_COMPETENCIES.length; // 7
  const radarRadius = 85;
  const centerX = 120;
  const centerY = 120;

  const getCoordinates = (value: number, index: number) => {
    const angle = (Math.PI * 2 / numAxes) * index - Math.PI / 2;
    const r = (value / 5) * radarRadius;
    const x = centerX + r * Math.cos(angle);
    const y = centerY + r * Math.sin(angle);
    return { x, y };
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-neutral-950/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-3xl max-w-6xl w-full my-4 shadow-2xl border-2 border-neutral-300 animate-in fade-in zoom-in-95 duration-150 max-h-[95vh] flex flex-col overflow-hidden">
        {/* Top bar */}
        <div className="px-5 sm:px-6 py-4 bg-neutral-950 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0 border-b border-neutral-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold shrink-0">
              <Printer className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-black uppercase tracking-wider text-amber-300 bg-white/10 px-2 py-0.5 rounded-md">
                  VISTA PREVIA A4 HORIZONTAL (LANDSCAPE)
                </span>
                <span className="text-xs text-neutral-300 font-semibold">
                  Membrete Oficial Colegios Consolación
                </span>
              </div>
              <h3 className="text-sm sm:text-base font-black text-white mt-0.5">
                Informe Ejecutivo Comparativo ({candidates.length} candidatos evaluados)
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap justify-end">
            <button
              onClick={handlePrint}
              className="flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black transition-all shadow-xs cursor-pointer active:scale-98 shrink-0"
            >
              <Printer className="w-4 h-4" />
              <span>Imprimir A4</span>
            </button>
            <button
              disabled={isExporting}
              onClick={handleDownloadPdf}
              className={`flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-white text-xs font-bold transition-colors cursor-pointer shrink-0 ${
                isExporting ? 'bg-emerald-700 opacity-80' : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
            >
              {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              <span>{isExporting ? 'Generando...' : 'Descargar PDF'}</span>
            </button>
            <button
              onClick={onClose}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-neutral-800 hover:bg-rose-600 hover:border-rose-600 text-white text-xs font-black border border-neutral-700 transition-all cursor-pointer shrink-0 shadow-xs"
              title="Salir de la vista previa (Tecla ESC)"
            >
              <X className="w-4 h-4" />
              <span>Salir</span>
            </button>
          </div>
        </div>

        {/* Scrollable Printable A4 Landscape Container */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 bg-neutral-200/70 flex justify-center">
          {/* Simulated A4 Landscape Sheet (approx 1050px wide x 740px high) */}
          <div
            ref={sheetRef}
            className="bg-white w-full max-w-[1050px] min-h-[720px] p-8 sm:p-10 shadow-2xl border border-neutral-300 text-neutral-900 rounded-lg flex flex-col justify-between print:shadow-none print:border-none print:p-0"
          >
            {/* 1. Formal Institutional Header */}
            <div>
              <div className="flex items-start justify-between border-b-2 border-blue-900 pb-4 mb-4">
                <div>
                  <h1 className="font-serif text-2xl font-black text-blue-950 tracking-tight leading-none">
                    COLEGIOS CONSOLACIÓN
                  </h1>
                  <p className="text-xs font-black text-blue-800 uppercase tracking-widest mt-1">
                    Claustro · Dictamen Técnico Comparativo de Tribunales de Selección
                  </p>
                  <p className="text-[11px] text-neutral-500 mt-0.5">
                    {referenceVacancy
                      ? `Evaluación vinculada a la vacante: ${referenceVacancy.numRegistro} · ${referenceVacancy.puestoVacante} (${referenceVacancy.nombreColegio})`
                      : 'Evaluación comparativa abierta del cuerpo de aspirantes docentes'}
                  </p>
                </div>

                <div className="text-right">
                  <span className="inline-block font-mono font-black text-xs px-2.5 py-1 rounded bg-neutral-100 border border-neutral-300 text-neutral-800">
                    DICTAMEN REF: COM-2026-X
                  </span>
                  <p className="text-xs text-neutral-500 font-semibold mt-1">
                    Fecha Emisión: {new Date().toLocaleDateString('es-ES')}
                  </p>
                  <p className="text-[10px] text-emerald-800 font-bold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 mt-1 inline-block">
                    ✓ Verificado Tribunal Pedagógico
                  </p>
                </div>
              </div>

              {/* 2. Grid with Side-by-Side Summary & Central Radar Chart */}
              <div className="grid grid-cols-12 gap-5 mb-5 items-start">
                {/* Left: Side-by-side Table Summary (Col span 7) */}
                <div className="col-span-12 lg:col-span-8 space-y-3">
                  <table className="w-full text-left text-xs border-collapse border border-neutral-300">
                    <thead>
                      <tr className="bg-neutral-100 text-neutral-800 border-b border-neutral-300">
                        <th className="py-2 px-2.5 font-bold w-32 bg-neutral-200/70">Criterio Evaluado</th>
                        {candidates.map((cand, idx) => {
                          const palette = CANDIDATE_COLOR_PALETTES[idx % CANDIDATE_COLOR_PALETTES.length];
                          return (
                            <th
                              key={cand.id}
                              className={`py-2 px-2.5 font-black text-center text-xs ${palette.badgeBg} ${palette.badgeText} border-l border-neutral-300`}
                            >
                              <div className="flex items-center justify-center gap-1.5">
                                <span className={`w-2.5 h-2.5 rounded-full ${palette.accentBar}`} />
                                <span className="truncate">{cand.name.split(' ')[0]} {cand.name.split(' ')[1]}</span>
                              </div>
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-200 text-[11px]">
                      {/* Referencia y Estado */}
                      <tr>
                        <td className="py-1.5 px-2.5 font-bold text-neutral-600 bg-neutral-50">Ref / Estado</td>
                        {candidates.map((c) => (
                          <td key={c.id} className="py-1.5 px-2.5 text-center font-semibold border-l border-neutral-200">
                            <span className="font-mono text-[10px]">{c.refId}</span> · <strong>{c.status}</strong>
                          </td>
                        ))}
                      </tr>

                      {/* Baremo Global */}
                      <tr>
                        <td className="py-1.5 px-2.5 font-bold text-neutral-600 bg-neutral-50">Baremo General</td>
                        {candidates.map((c) => (
                          <td key={c.id} className="py-1.5 px-2.5 text-center font-bold text-neutral-900 border-l border-neutral-200">
                            {c.score} ★
                          </td>
                        ))}
                      </tr>

                      {/* Match Score */}
                      <tr>
                        <td className="py-1.5 px-2.5 font-bold text-neutral-600 bg-neutral-50">Encaje Vacante (% Match)</td>
                        {candidates.map((c) => {
                          const mScore = matchScores[c.id] || Math.round(c.score * 20);
                          return (
                            <td key={c.id} className="py-1.5 px-2.5 text-center font-black text-blue-900 border-l border-neutral-200">
                              <span className="px-2 py-0.5 rounded bg-blue-50 border border-blue-200">
                                {mScore}%
                              </span>
                            </td>
                          );
                        })}
                      </tr>

                      {/* Titulación Principal */}
                      <tr>
                        <td className="py-1.5 px-2.5 font-bold text-neutral-600 bg-neutral-50">Titulación</td>
                        {candidates.map((c) => (
                          <td key={c.id} className="py-1.5 px-2.5 text-neutral-900 text-[10px] border-l border-neutral-200">
                            {c.titulacionPrincipal}
                          </td>
                        ))}
                      </tr>

                      {/* Máster Docente */}
                      <tr>
                        <td className="py-1.5 px-2.5 font-bold text-neutral-600 bg-neutral-50">Habilitación Máster</td>
                        {candidates.map((c) => (
                          <td key={c.id} className="py-1.5 px-2.5 text-neutral-800 text-[10px] border-l border-neutral-200">
                            {c.masterDocente}
                          </td>
                        ))}
                      </tr>

                      {/* Idiomas */}
                      <tr>
                        <td className="py-1.5 px-2.5 font-bold text-neutral-600 bg-neutral-50">Idiomas Oficiales</td>
                        {candidates.map((c) => (
                          <td key={c.id} className="py-1.5 px-2.5 font-semibold text-neutral-800 text-[10px] border-l border-neutral-200">
                            {c.idiomas.map((i) => `${i.idioma} ${i.nivel}`).join(' · ')}
                          </td>
                        ))}
                      </tr>

                      {/* Experiencia y Prácticas */}
                      <tr>
                        <td className="py-1.5 px-2.5 font-bold text-neutral-600 bg-neutral-50">Experiencia Docente</td>
                        {candidates.map((c) => (
                          <td key={c.id} className="py-1.5 px-2.5 text-neutral-900 text-center font-bold text-[10px] border-l border-neutral-200">
                            {c.experienceYears} años {c.practicasCurriculares ? '(Prácticas Consolación)' : ''}
                          </td>
                        ))}
                      </tr>

                      {/* DECA */}
                      <tr>
                        <td className="py-1.5 px-2.5 font-bold text-neutral-600 bg-neutral-50">DECA Acreditada</td>
                        {candidates.map((c) => (
                          <td key={c.id} className="py-1.5 px-2.5 text-center font-bold text-[10px] border-l border-neutral-200">
                            {c.deca ? '✓ Sí' : '— No'}
                          </td>
                        ))}
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Right: Integrated Spider/Radar Chart (Col span 4) */}
                <div className="col-span-12 lg:col-span-4 p-4 rounded-xl border border-neutral-300 bg-neutral-50/70 flex flex-col items-center justify-between">
                  <span className="text-[11px] font-black uppercase text-neutral-700 tracking-wider text-center block mb-1">
                    Gráfico Comparativo de Competencias
                  </span>

                  <svg className="w-56 h-56" viewBox="0 0 240 240">
                    {/* Concentric Polygons */}
                    {[1, 2, 3, 4, 5].map((lvl) => {
                      const pts = Array.from({ length: numAxes }).map((_, i) => {
                        const pt = getCoordinates(lvl, i);
                        return `${pt.x},${pt.y}`;
                      }).join(' ');
                      return (
                        <polygon
                          key={lvl}
                          points={pts}
                          fill="none"
                          stroke="#cbd5e1"
                          strokeWidth="0.8"
                        />
                      );
                    })}

                    {/* Axes Lines */}
                    {Array.from({ length: numAxes }).map((_, i) => {
                      const pt = getCoordinates(5, i);
                      return (
                        <line
                          key={i}
                          x1={centerX}
                          y1={centerY}
                          x2={pt.x}
                          y2={pt.y}
                          stroke="#cbd5e1"
                          strokeWidth="0.8"
                        />
                      );
                    })}

                    {/* Candidate Polygons */}
                    {candidates.map((cand, idx) => {
                      const palette = CANDIDATE_COLOR_PALETTES[idx % CANDIDATE_COLOR_PALETTES.length];
                      const pts = RADAR_COMPETENCIES.map((comp, i) => {
                        const val = (cand.competencies as any)[comp.key] || 3;
                        const pt = getCoordinates(val, i);
                        return `${pt.x},${pt.y}`;
                      }).join(' ');

                      return (
                        <g key={cand.id}>
                          <polygon
                            points={pts}
                            fill={palette.svgFill}
                            stroke={palette.svgStroke}
                            strokeWidth="2"
                          />
                          {RADAR_COMPETENCIES.map((comp, i) => {
                            const val = (cand.competencies as any)[comp.key] || 3;
                            const pt = getCoordinates(val, i);
                            return (
                              <circle
                                key={i}
                                cx={pt.x}
                                cy={pt.y}
                                r="3"
                                fill={palette.svgStroke}
                              />
                            );
                          })}
                        </g>
                      );
                    })}
                  </svg>

                  {/* Legend below radar */}
                  <div className="flex flex-wrap items-center justify-center gap-2 mt-2">
                    {candidates.map((c, idx) => {
                      const palette = CANDIDATE_COLOR_PALETTES[idx % CANDIDATE_COLOR_PALETTES.length];
                      return (
                        <span key={c.id} className="text-[10px] font-bold flex items-center gap-1 text-neutral-800">
                          <span className={`w-2 h-2 rounded-full ${palette.accentBar}`} />
                          <span>{c.name.split(' ')[0]}</span>
                        </span>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* 3. Formal Dictamen & Signature Block */}
              <div className="border border-neutral-300 rounded-xl p-4 bg-neutral-50/50">
                <span className="text-xs font-black text-neutral-900 uppercase tracking-wider block mb-1">
                  Dictamen Final de la Comisión Técnica de Selección:
                </span>
                <p className="text-[11px] text-neutral-700 leading-relaxed font-serif">
                  A la vista de los perfiles competenciales analizados, la acreditación de méritos académicos, la solvencia pedagógica en la prueba práctica y el alineamiento con el ideario pastoral y el carácter propio de los Colegios Consolación, se eleva la propuesta de adjudicación formal al candidato/a con mayor baremo y adecuación curricular.
                </p>

                {/* Signatures */}
                <div className="grid grid-cols-2 gap-8 pt-8 mt-4 border-t border-neutral-300 text-center text-xs">
                  <div>
                    <div className="w-48 border-b border-neutral-400 mx-auto mb-1"></div>
                    <span className="font-bold text-neutral-900 block">Dra. María José Consolación</span>
                    <span className="text-[10px] text-neutral-500">Dirección de Recursos Humanos y Selección</span>
                  </div>
                  <div>
                    <div className="w-48 border-b border-neutral-400 mx-auto mb-1"></div>
                    <span className="font-bold text-neutral-900 block">Equipo de Titularidad / Dirección Pedagógica</span>
                    <span className="text-[10px] text-neutral-500">Red de Centros Educativos Consolación</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Print Footer note */}
            <div className="pt-3 border-t border-neutral-200 flex items-center justify-between text-[10px] text-neutral-400">
              <span>Claustro · Talento Docente · Formato A4 Landscape</span>
              <span>Documento confidencial con amparo de la legislación de protección de datos (RGPD).</span>
            </div>
          </div>
        </div>

        {/* Bottom Control Bar - Always Visible at the Bottom */}
        <div className="px-6 py-3.5 bg-neutral-900 border-t border-neutral-800 text-white flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 text-xs text-neutral-300">
            <span className="w-2 h-2 rounded-full bg-blue-400"></span>
            <span>Comparativa de {candidates.length} candidatos para comité evaluador</span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black shadow-xs transition-all cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Imprimir A4</span>
            </button>
            <button
              type="button"
              disabled={isExporting}
              onClick={handleDownloadPdf}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-white text-xs font-bold transition-all cursor-pointer ${
                isExporting ? 'bg-emerald-700 opacity-80' : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
            >
              {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              <span>{isExporting ? 'Generando...' : 'Descargar PDF'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black transition-all cursor-pointer shadow-xs"
            >
              <X className="w-4 h-4" />
              <span>Salir / Volver</span>
            </button>
          </div>
        </div>
      </div>

      {/* Toast feedback */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-neutral-950 text-white text-xs sm:text-sm font-bold px-5 py-3.5 rounded-2xl shadow-2xl border border-neutral-700 flex items-center gap-3 animate-in fade-in slide-in-from-bottom-2">
          <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
};
