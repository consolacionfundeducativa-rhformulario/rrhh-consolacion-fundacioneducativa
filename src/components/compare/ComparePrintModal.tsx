import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Printer,
  Download,
  Loader2,
  Sparkles,
  CheckCircle2
} from 'lucide-react';
import {
  CandidateCompareData,
  CANDIDATE_COLOR_PALETTES,
  RADAR_COMPETENCIES,
  BAR_ASPECTS
} from '../../data/compareMock';
import { VacancyItem, ThemeConfig, ComparativeReport } from '../../types';
import { exportElementToPdf, printElementCleanly, safeTriggerPrint } from '../../utils/pdfExport';
import { getFundacionSettings } from '../../utils/fundacionStorage';

interface ComparePrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  candidates: CandidateCompareData[];
  referenceVacancy?: VacancyItem | null;
  matchScores: Record<string, number>;
  activeReport?: ComparativeReport | null;
  theme: ThemeConfig;
}

export const ComparePrintModal: React.FC<ComparePrintModalProps> = ({
  isOpen,
  onClose,
  candidates,
  referenceVacancy,
  matchScores,
  activeReport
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

  const fundacion = getFundacionSettings();

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const handlePrint = async () => {
    showToast('Lanzando diálogo de impresión del informe completo...');
    const ok = printElementCleanly(sheetRef.current, 'landscape');
    if (!ok) {
      showToast('El navegador bloqueó la impresión directa; descargando PDF horizontal completo...');
      await handleDownloadPdf();
    }
  };

  const handleDownloadPdf = async () => {
    if (isExporting) return;
    setIsExporting(true);
    showToast('Generando PDF oficial del informe comparativo completo...');

    try {
      const success = await exportElementToPdf(sheetRef.current, {
        filename: `Informe_Comparativo_${candidates.length}_Candidatos_${new Date().toISOString().split('T')[0]}.pdf`,
        orientation: 'landscape',
        format: 'a4',
        margin: [6, 8, 6, 8],
        scale: 2
      });

      if (success) {
        showToast('¡PDF del informe comparativo descargado con éxito!');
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
  const radarRadius = 72;
  const centerX = 140;
  const centerY = 135;

  const getCoordinates = (value: number, index: number, customRadius?: number) => {
    const angle = (Math.PI * 2 / numAxes) * index - Math.PI / 2;
    const r = customRadius !== undefined ? customRadius : (value / 5) * radarRadius;
    const x = centerX + r * Math.cos(angle);
    const y = centerY + r * Math.sin(angle);
    return { x, y, angle };
  };

  const topCandidate = [...candidates].sort(
    (a, b) => (matchScores[b.id] || 0) - (matchScores[a.id] || 0) || b.score - a.score
  )[0];

  const reportNotes = activeReport?.notes || [];
  const reportSharedWith = activeReport?.sharedWith || [];
  const recommendedName =
    activeReport?.recommendedCandidateName ||
    (topCandidate ? `${topCandidate.name} (Mayor encaje: ${matchScores[topCandidate.id] || Math.round(topCandidate.score * 20)}%)` : '');

  return (
    <>
      <style>{`
        @media print {
          @page {
            size: A4 landscape !important;
            margin: 8mm 10mm !important;
          }
          body * {
            visibility: hidden !important;
          }
          .compare-print-sheet, .compare-print-sheet * {
            visibility: visible !important;
          }
          .compare-print-sheet {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            max-width: none !important;
            min-height: auto !important;
            height: auto !important;
            margin: 0 !important;
            padding: 0 !important;
            border: none !important;
            border-radius: 0 !important;
            box-shadow: none !important;
            background: white !important;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>
      <div
        className="fixed inset-0 z-50 bg-neutral-950/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto print:bg-white print:p-0 print:static"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="bg-white rounded-3xl max-w-6xl w-full my-4 shadow-2xl border-2 border-neutral-300 animate-in fade-in zoom-in-95 duration-150 max-h-[95vh] flex flex-col overflow-hidden">
          {/* Top bar */}
          <div className="px-5 sm:px-6 py-4 bg-neutral-950 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0 border-b border-neutral-800 no-print">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand-600 text-white flex items-center justify-center font-bold shrink-0">
              <Printer className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-black uppercase tracking-wider text-amber-300 bg-white/10 px-2 py-0.5 rounded-md">
                  INFORME COMPARATIVO COMPLETO · A4 HORIZONTAL
                </span>
                <span className="text-xs text-neutral-300 font-semibold">
                  {fundacion.nombreFundacion}
                </span>
              </div>
              <h3 className="text-sm sm:text-base font-black text-white mt-0.5">
                {activeReport?.title || `Informe Ejecutivo Comparativo (${candidates.length} candidatos evaluados)`}
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap justify-end">
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-black transition-all shadow-xs cursor-pointer active:scale-98 shrink-0"
            >
              <Printer className="w-4 h-4" />
              <span>Imprimir A4</span>
            </button>
            <button
              type="button"
              disabled={isExporting}
              onClick={handleDownloadPdf}
              className={`flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-white text-xs font-bold transition-colors cursor-pointer shrink-0 ${
                isExporting ? 'bg-emerald-700 opacity-80 cursor-wait' : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
            >
              {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              <span>{isExporting ? 'Generando PDF...' : 'Descargar PDF'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-neutral-800 hover:bg-rose-600 hover:border-rose-600 text-white text-xs font-black border border-neutral-700 transition-all cursor-pointer shrink-0 shadow-xs"
              title="Salir de la vista previa (Tecla ESC)"
            >
              <X className="w-4 h-4" />
              <span>Salir</span>
            </button>
          </div>
        </div>

        {/* Scrollable Printable DIN A4 Landscape Container */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 bg-neutral-200/70 flex items-start justify-center">
          <div
            ref={sheetRef}
            className="compare-print-sheet bg-white w-full max-w-[297mm] min-h-[210mm] h-auto shrink-0 p-6 sm:p-[12mm] shadow-2xl border border-neutral-300 text-neutral-900 rounded-lg space-y-6 flex flex-col justify-between print:min-h-0 print:rounded-none print:shadow-none print:border-none print:p-0"
          >
            {/* 1. Formal Institutional Header */}
            <div className="flex items-start justify-between border-b-2 border-brand-900 pb-4 gap-4">
              <div className="flex items-center gap-3.5">
                {fundacion.logoUrl ? (
                  <img src={fundacion.logoUrl} alt="Logo" className="w-12 h-12 object-contain shrink-0" />
                ) : (
                  <div className="w-11 h-11 rounded-xl bg-brand-900 text-white flex items-center justify-center font-black text-base shrink-0">
                    C
                  </div>
                )}
                <div>
                  <h1 className="font-serif text-xl sm:text-2xl font-black text-brand-950 tracking-tight leading-none">
                    {fundacion.nombreFundacion}
                  </h1>
                  <p className="text-xs font-black text-brand-800 uppercase tracking-widest mt-1">
                    {activeReport?.title || 'Claustro · Informe Técnico Comparativo de Selección'}
                  </p>
                  <p className="text-[11px] text-neutral-600 mt-0.5">
                    {referenceVacancy
                      ? `Vacante de referencia: ${referenceVacancy.numRegistro} · ${referenceVacancy.puestoVacante} (${referenceVacancy.nombreColegio})`
                      : activeReport?.vacancyTitle
                      ? `Vacante vinculada: ${activeReport.vacancyTitle}`
                      : 'Evaluación comparativa integral del cuerpo de aspirantes docentes'}
                  </p>
                </div>
              </div>

              <div className="text-right shrink-0">
                <span className="inline-block font-mono font-black text-xs px-2.5 py-1 rounded bg-neutral-100 border border-neutral-300 text-neutral-800">
                  REF: {activeReport?.id ? activeReport.id.slice(0, 14).toUpperCase() : 'COM-2026-X'}
                </span>
                <p className="text-xs text-neutral-500 font-semibold mt-1">
                  Fecha emisión: {new Date().toLocaleDateString('es-ES')}
                </p>
                <p className="text-[10px] text-emerald-800 font-bold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 mt-1 inline-block">
                  {activeReport?.status ? `✓ ${activeReport.status}` : '✓ Informe Comparativo Completo'}
                </p>
              </div>
            </div>

            {/* 2. Bloque 1: Matriz Comparativa Integral (Perfil, Méritos, Etapas y Destino) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-black uppercase tracking-wider text-brand-950">
                  1. Matriz Comparativa Integral: Encaje, Formación, Idiomas y Destino ({candidates.length} aspirantes)
                </h2>
                <span className="text-[10px] text-neutral-500 font-semibold">
                  Todos los bloques de evaluación integrados
                </span>
              </div>

              <table className="w-full text-left text-[11px] border-collapse border border-neutral-300">
                <thead>
                  <tr className="bg-neutral-100 text-neutral-800 border-b border-neutral-300">
                    <th className="py-2 px-2.5 font-bold w-44 bg-neutral-200/70">Criterio Evaluado</th>
                    {candidates.map((cand, idx) => {
                      const palette = CANDIDATE_COLOR_PALETTES[idx % CANDIDATE_COLOR_PALETTES.length];
                      const letter = String.fromCharCode(65 + idx);
                      return (
                        <th
                          key={cand.id}
                          className={`py-2 px-2.5 font-black text-center text-xs ${palette.badgeBg} ${palette.badgeText} border-l border-neutral-300`}
                        >
                          <div className="flex items-center justify-center gap-1.5">
                            <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${palette.accentBar}`} />
                            <span className="truncate">
                              ({letter}) {cand.name}
                            </span>
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 text-[10.5px]">
                  <tr>
                    <td className="py-1.5 px-2.5 font-bold text-neutral-700 bg-neutral-50">Ref / Fase actual</td>
                    {candidates.map((c) => (
                      <td key={c.id} className="py-1.5 px-2.5 text-center font-semibold border-l border-neutral-200">
                        <span className="font-mono text-[10px]">{c.refId}</span> · <strong>{c.status}</strong>
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="py-1.5 px-2.5 font-bold text-neutral-700 bg-neutral-50">Fecha registro formulario</td>
                    {candidates.map((c) => (
                      <td key={c.id} className="py-1.5 px-2.5 text-center font-mono font-semibold text-neutral-800 border-l border-neutral-200">
                        {c.appliedDate || 'Sin fecha'}
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="py-1.5 px-2.5 font-bold text-neutral-700 bg-neutral-50">Baremo General / Encaje</td>
                    {candidates.map((c) => {
                      const mScore = matchScores[c.id] || Math.round((c.score / 5) * 100);
                      return (
                        <td key={c.id} className="py-1.5 px-2.5 text-center border-l border-neutral-200">
                          <span className="font-bold text-neutral-900 mr-2">{c.score} / 5.0 ★</span>
                          <span className="px-2 py-0.5 rounded bg-brand-50 border border-brand-200 font-black text-brand-900">
                            {mScore}% encaje
                          </span>
                        </td>
                      );
                    })}
                  </tr>

                  <tr>
                    <td className="py-1.5 px-2.5 font-bold text-neutral-700 bg-neutral-50">Titulación principal</td>
                    {candidates.map((c) => (
                      <td key={c.id} className="py-1.5 px-2.5 text-neutral-900 border-l border-neutral-200 align-top">
                        <strong className="block">{c.titulacionPrincipal}</strong>
                        <span className="text-[10px] text-neutral-500">{c.universidad}</span>
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="py-1.5 px-2.5 font-bold text-neutral-700 bg-neutral-50">2ª Titulación / Especialidad</td>
                    {candidates.map((c) => (
                      <td key={c.id} className="py-1.5 px-2.5 text-neutral-800 border-l border-neutral-200">
                        {c.segundaTitulacion || <span className="text-neutral-400">No consta</span>}
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="py-1.5 px-2.5 font-bold text-neutral-700 bg-neutral-50">Habilitación Máster / CAP</td>
                    {candidates.map((c) => (
                      <td key={c.id} className="py-1.5 px-2.5 text-neutral-800 border-l border-neutral-200">
                        {c.masterDocente}
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="py-1.5 px-2.5 font-bold text-neutral-700 bg-neutral-50">Idiomas y Capacitación</td>
                    {candidates.map((c) => (
                      <td key={c.id} className="py-1.5 px-2.5 text-neutral-800 border-l border-neutral-200">
                        <span className="font-semibold block">
                          {c.idiomas.length > 0
                            ? c.idiomas.map((i) => `${i.idioma}: ${i.nivel}`).join(' · ')
                            : 'Sin idiomas acreditados'}
                        </span>
                        {c.capacitacionValenciano && (
                          <span className="text-[9.5px] font-bold text-purple-800">
                            ✓ Capacitació en Valenciano
                          </span>
                        )}
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="py-1.5 px-2.5 font-bold text-neutral-700 bg-neutral-50">DECA y Experiencia</td>
                    {candidates.map((c) => (
                      <td key={c.id} className="py-1.5 px-2.5 text-center border-l border-neutral-200">
                        <span className={`font-bold ${c.deca ? 'text-emerald-800' : 'text-neutral-500'}`}>
                          {c.deca ? '✓ Con DECA' : 'Sin DECA'}
                        </span>
                        <span className="mx-1.5 text-neutral-300">·</span>
                        <span className="font-bold text-neutral-900">{c.experienceYears} años exp.</span>
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="py-1.5 px-2.5 font-bold text-neutral-700 bg-neutral-50">Etapas a las que opta</td>
                    {candidates.map((c) => (
                      <td key={c.id} className="py-1.5 px-2.5 text-center font-bold text-neutral-900 border-l border-neutral-200">
                        {c.etapasOpta.join(' · ')}
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="py-1.5 px-2.5 font-bold text-neutral-700 bg-neutral-50">Colegios / Sedes de interés</td>
                    {candidates.map((c) => (
                      <td key={c.id} className="py-1.5 px-2.5 text-neutral-800 border-l border-neutral-200 align-top">
                        {c.zonasInteres.join(' · ')}
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="py-1.5 px-2.5 font-bold text-neutral-700 bg-neutral-50">Prácticas en Red Consolación</td>
                    {candidates.map((c) => (
                      <td key={c.id} className="py-1.5 px-2.5 text-center border-l border-neutral-200">
                        {c.practicasCurriculares
                          ? `✓ ${c.centroPracticas || 'Centro Red Consolación'}`
                          : 'No realizadas en la red'}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>

            {/* 3. Bloque 2: Desglose de Competencias (7 ejes), Aspectos Pedagógicos y Gráfico Radar */}
            <div className="grid grid-cols-12 gap-5 items-start break-inside-avoid">
              {/* Left: Numeric Competencies & Pedagogical Aspects */}
              <div className="col-span-12 lg:col-span-8 space-y-3">
                <h2 className="text-xs font-black uppercase tracking-wider text-emerald-950">
                  2. Evaluación Competencial (7 Ejes) y Aspectos Pedagógicos Clave (Escala 1 a 5)
                </h2>

                <table className="w-full text-left text-[10.5px] border-collapse border border-neutral-300">
                  <thead>
                    <tr className="bg-emerald-50 text-emerald-950 border-b border-neutral-300">
                      <th className="py-1.5 px-2.5 font-bold">Dimensión Evaluada</th>
                      {candidates.map((c, idx) => {
                        const letter = String.fromCharCode(65 + idx);
                        return (
                          <th key={c.id} className="py-1.5 px-2.5 font-black text-center border-l border-neutral-300">
                            ({letter}) {c.name.split(' ')[0]}
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200">
                    {RADAR_COMPETENCIES.map((comp) => (
                      <tr key={comp.key}>
                        <td className="py-1 px-2.5 font-semibold text-neutral-700 bg-neutral-50/70">
                          {comp.label}
                        </td>
                        {candidates.map((c) => {
                          const val = (c.competencies as Record<string, number>)[comp.key] ?? 3;
                          return (
                            <td key={c.id} className="py-1 px-2.5 text-center font-mono font-bold text-neutral-900 border-l border-neutral-200">
                              {val.toFixed(1)}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                    <tr className="bg-amber-50/60 border-t-2 border-neutral-300">
                      <td colSpan={candidates.length + 1} className="py-1 px-2.5 font-black text-[10px] uppercase tracking-wider text-amber-950">
                        Aspectos Pedagógicos Clave
                      </td>
                    </tr>
                    {BAR_ASPECTS.map((aspect) => (
                      <tr key={aspect.key}>
                        <td className="py-1 px-2.5 font-semibold text-neutral-700 bg-neutral-50/70">
                          {aspect.label}
                        </td>
                        {candidates.map((c) => {
                          const val = (c.aspects as Record<string, number>)[aspect.key] ?? 3.5;
                          return (
                            <td key={c.id} className="py-1 px-2.5 text-center font-mono font-bold text-neutral-900 border-l border-neutral-200">
                              {val.toFixed(1)}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Right: Labeled SVG Radar Chart */}
              <div className="col-span-12 lg:col-span-4 p-3.5 rounded-xl border border-neutral-300 bg-neutral-50/70 flex flex-col items-center justify-between">
                <span className="text-[11px] font-black uppercase text-neutral-800 tracking-wider text-center block mb-1">
                  Radar Comparativo (7 Ejes)
                </span>

                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="260"
                  height="250"
                  viewBox="0 0 280 270"
                  className="w-full max-w-[260px] h-auto"
                >
                  {[1, 2, 3, 4, 5].map((lvl) => {
                    const pts = Array.from({ length: numAxes })
                      .map((_, i) => {
                        const pt = getCoordinates(lvl, i);
                        return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
                      })
                      .join(' ');
                    return (
                      <polygon
                        key={lvl}
                        points={pts}
                        fill="none"
                        stroke="#cbd5e1"
                        strokeWidth="0.9"
                      />
                    );
                  })}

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
                        strokeWidth="0.9"
                      />
                    );
                  })}

                  {RADAR_COMPETENCIES.map((comp, i) => {
                    const { x, y, angle } = getCoordinates(5, i, radarRadius + 18);
                    let textAnchor: 'start' | 'middle' | 'end' = 'middle';
                    if (Math.cos(angle) > 0.3) textAnchor = 'start';
                    if (Math.cos(angle) < -0.3) textAnchor = 'end';
                    return (
                      <text
                        key={comp.key}
                        x={x}
                        y={y + 3}
                        textAnchor={textAnchor}
                        fontSize="8.5"
                        fontWeight="700"
                        fill="#334155"
                      >
                        {comp.shortLabel}
                      </text>
                    );
                  })}

                  {candidates.map((cand, idx) => {
                    const palette = CANDIDATE_COLOR_PALETTES[idx % CANDIDATE_COLOR_PALETTES.length];
                    const pts = RADAR_COMPETENCIES.map((comp, i) => {
                      const val = (cand.competencies as Record<string, number>)[comp.key] || 3;
                      const pt = getCoordinates(val, i);
                      return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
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
                          const val = (cand.competencies as Record<string, number>)[comp.key] || 3;
                          const pt = getCoordinates(val, i);
                          return (
                            <circle
                              key={i}
                              cx={pt.x}
                              cy={pt.y}
                              r="2.8"
                              fill={palette.svgStroke}
                            />
                          );
                        })}
                      </g>
                    );
                  })}
                </svg>

                <div className="flex flex-wrap items-center justify-center gap-2.5 mt-1">
                  {candidates.map((c, idx) => {
                    const palette = CANDIDATE_COLOR_PALETTES[idx % CANDIDATE_COLOR_PALETTES.length];
                    const letter = String.fromCharCode(65 + idx);
                    return (
                      <span key={c.id} className="text-[10px] font-bold flex items-center gap-1 text-neutral-800">
                        <span className={`w-2.5 h-2.5 rounded-full ${palette.accentBar}`} />
                        <span>({letter}) {c.name.split(' ')[0]}</span>
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* 4. Bloque 3: Conclusiones, Candidato Recomendado, Notas del Equipo y Compartido */}
            <div className="border border-indigo-200 rounded-xl p-4 bg-indigo-50/40 space-y-2.5 break-inside-avoid">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-black text-indigo-950 uppercase tracking-wider">
                  3. Propuesta de Selección, Conclusiones y Notas del Equipo Evaluador
                </span>
                {recommendedName && (
                  <span className="text-[11px] font-bold text-emerald-900 bg-emerald-100 border border-emerald-300 px-2.5 py-0.5 rounded-md">
                    Propuesta destacada: {recommendedName}
                  </span>
                )}
              </div>

              <p className="text-[11px] text-neutral-800 leading-relaxed bg-white p-3 rounded-lg border border-indigo-100">
                {activeReport?.conclusion?.trim()
                  ? activeReport.conclusion.trim()
                  : `Comparativa técnica realizada sobre ${candidates.length} aspirantes${
                      referenceVacancy
                        ? ` para la vacante ${referenceVacancy.numRegistro} (${referenceVacancy.puestoVacante} en ${referenceVacancy.nombreColegio})`
                        : ''
                    }. Se ponderan el porcentaje de encaje curricular, habilitaciones docentes, idiomas, DECA, competencias pedagógicas y sedes de interés.`}
              </p>

              {reportNotes.length > 0 ? (
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-900 block">
                    Notas registradas por el equipo ({reportNotes.length}):
                  </span>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {reportNotes.map((n) => (
                      <div
                        key={n.id}
                        className="bg-white rounded-lg p-2.5 border border-neutral-200 text-[10.5px]"
                      >
                        <div className="flex items-center justify-between gap-2 text-neutral-500 mb-0.5">
                          <span className="font-bold text-neutral-900">{n.authorName}</span>
                          <span>{new Date(n.createdAt).toLocaleDateString('es-ES')}</span>
                        </div>
                        {n.candidateName && (
                          <span className="inline-block text-[9.5px] font-bold text-indigo-800 bg-indigo-50 px-1.5 py-0.5 rounded mb-1">
                            Sobre: {n.candidateName}
                          </span>
                        )}
                        <p className="text-neutral-700 leading-snug">{n.text}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-[10.5px] text-neutral-600 italic">
                  No se han añadido notas individuales adicionales en este informe.
                </p>
              )}

              {reportSharedWith.length > 0 && (
                <p className="text-[10.5px] text-indigo-950">
                  <strong>Compartido con el equipo:</strong> {reportSharedWith.join(' · ')}
                </p>
              )}
            </div>

            {/* 5. Formal Dictamen & Signature Block */}
            <div className="border border-neutral-300 rounded-xl p-4 bg-neutral-50/50 break-inside-avoid">
              <span className="text-xs font-black text-neutral-900 uppercase tracking-wider block mb-1">
                4. Diligencia y Firmas del Tribunal Técnico de Selección:
              </span>
              <p className="text-[11px] text-neutral-700 leading-relaxed font-serif">
                A la vista de los perfiles competenciales analizados, la acreditación de méritos académicos, la solvencia pedagógica y el alineamiento con el ideario pastoral y carácter propio de {fundacion.nombreFundacion}, se documenta el presente dictamen comparativo para resolución de la Dirección y Equipo de Titularidad.
              </p>

              <div className="grid grid-cols-2 gap-8 pt-7 mt-3 border-t border-neutral-300 text-center text-xs">
                <div>
                  <div className="w-48 border-b border-neutral-400 mx-auto mb-1"></div>
                  <span className="font-bold text-neutral-900 block">Dirección de Recursos Humanos y Selección</span>
                  <span className="text-[10px] text-neutral-500">{fundacion.nombreFundacion}</span>
                </div>
                <div>
                  <div className="w-48 border-b border-neutral-400 mx-auto mb-1"></div>
                  <span className="font-bold text-neutral-900 block">Equipo de Titularidad / Dirección Pedagógica</span>
                  <span className="text-[10px] text-neutral-500">Red de Centros Educativos Consolación</span>
                </div>
              </div>
            </div>

            {/* Print Footer note */}
            <div className="pt-2 border-t border-neutral-200 flex items-center justify-between text-[10px] text-neutral-400">
              <span>Claustro · Informe Comparativo Completo · Formato DIN A4 Apaisado</span>
              <span>Documento confidencial amparado por la normativa de protección de datos (RGPD).</span>
            </div>
          </div>
        </div>

        {/* Bottom Control Bar */}
        <div className="px-6 py-3.5 bg-neutral-900 border-t border-neutral-800 text-white flex flex-wrap items-center justify-between gap-3 shrink-0 no-print">
          <div className="flex items-center gap-2 text-xs text-neutral-300">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Informe completo de {candidates.length} candidatos (matriz, competencias, radar, sedes, notas y dictamen)</span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-black shadow-xs transition-all cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Imprimir A4</span>
            </button>
            <button
              type="button"
              disabled={isExporting}
              onClick={handleDownloadPdf}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-white text-xs font-bold transition-all cursor-pointer ${
                isExporting ? 'bg-emerald-700 opacity-80 cursor-wait' : 'bg-emerald-600 hover:bg-emerald-700'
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

      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-neutral-950 text-white text-xs sm:text-sm font-bold px-5 py-3.5 rounded-2xl shadow-2xl border border-neutral-700 flex items-center gap-3 animate-in fade-in slide-in-from-bottom-2 no-print">
          <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
    </>
  );
};
