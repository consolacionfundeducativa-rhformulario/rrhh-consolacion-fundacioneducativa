import React, { useState, useRef } from 'react';
import {
  X,
  Printer,
  Download,
  Eye,
  EyeOff,
  ShieldCheck,
  CheckCircle,
  FileText,
  School,
  Building,
  GraduationCap,
  Award,
  Sparkles,
  Layers,
  Star,
  Loader2
} from 'lucide-react';
import { CandidateReportRow, VacancyReportRow } from '../../data/reportsMock';
import { ThemeConfig, CandidateDetailed } from '../../types';
import { getFundacionSettings } from '../../utils/fundacionStorage';
import { exportElementToPdf, printElementCleanly, safeTriggerPrint } from '../../utils/pdfExport';
import { ConsolacionEmblem } from '../ConsolacionEmblem';

interface PrintPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  reportType: 'candidatos' | 'vacantes' | 'dossier_individual' | 'dossier_comparativo';
  selectedCandidates: CandidateReportRow[];
  selectedVacancies?: VacancyReportRow[];
  detailedMap?: Record<string, CandidateDetailed>;
  theme: ThemeConfig;
}

export const PrintPreviewModal: React.FC<PrintPreviewModalProps> = ({
  isOpen,
  onClose,
  reportType,
  selectedCandidates,
  selectedVacancies = [],
  detailedMap = {},
  theme,
}) => {
  const sheetRef = useRef<HTMLDivElement>(null);
  const [isExporting, setIsExporting] = useState(false);

  // Configurator options
  const [includePersonal, setIncludePersonal] = useState(true);
  const [includeTitulacion, setIncludeTitulacion] = useState(true);
  const [includePostula, setIncludePostula] = useState(true);
  const [includeAdmin, setIncludeAdmin] = useState(true);
  const [includeValoracion, setIncludeValoracion] = useState(true);
  const [anonymousMode, setAnonymousMode] = useState(false); // Modo CV Ciego
  const [downloadToast, setDownloadToast] = useState<string | null>(null);

  React.useEffect(() => {
    if (isOpen) {
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') onClose();
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handlePrint = async () => {
    setDownloadToast('Abriendo diálogo de impresión del documento...');
    const ok = printElementCleanly(sheetRef.current, 'portrait');
    if (!ok) {
      setDownloadToast('El navegador bloqueó la impresión directa; generando PDF para imprimir...');
      await handleDownloadPdf();
      return;
    }
    setTimeout(() => setDownloadToast(null), 4000);
  };

  const handleDownloadPdf = async () => {
    if (isExporting) return;
    setIsExporting(true);
    setDownloadToast('Generando documento PDF oficial de alta resolución membretado para su descarga...');

    try {
      const typeLabel = reportType.replace('_', '-');
      const filename = `informe_claustro_${typeLabel}_${new Date().toISOString().split('T')[0]}.pdf`;
      const success = await exportElementToPdf(sheetRef.current, {
        filename,
        orientation: 'portrait',
        format: 'a4',
        margin: 8,
        scale: 2
      });

      if (success) {
        setDownloadToast('¡Documento PDF descargado correctamente en su dispositivo!');
      } else {
        setDownloadToast('Iniciando ventana de guardado...');
        safeTriggerPrint();
      }
    } catch (err) {
      console.error('Error generating PDF:', err);
      setDownloadToast('Generando a través del cuadro del navegador...');
      safeTriggerPrint();
    } finally {
      setIsExporting(false);
      setTimeout(() => setDownloadToast(null), 4000);
    }
  };

  return (
    <>
      {/* Robust CSS for Clean A4 Printing */}
      <style>{`
        @media print {
          @page {
            size: A4 portrait !important;
            margin: 10mm !important;
          }
          body * {
            visibility: hidden !important;
          }
          .preview-print-sheet, .preview-print-sheet * {
            visibility: visible !important;
          }
          .preview-print-sheet {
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
        <div className="bg-white rounded-3xl max-w-5xl w-full my-4 shadow-2xl border-2 border-neutral-300 animate-in fade-in zoom-in-95 duration-150 max-h-[94vh] flex flex-col overflow-hidden">
          {/* Modal Top Control Bar */}
          <div className="px-5 sm:px-6 py-4 bg-neutral-950 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0 border-b border-neutral-800 no-print">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-brand-600 text-white flex items-center justify-center font-bold shrink-0">
                <Printer className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-black uppercase tracking-wider text-amber-300 bg-white/10 px-2 py-0.5 rounded-md">
                    VISTA PREVIA DE IMPRESIÓN (A4)
                  </span>
                  <span className="text-xs text-neutral-300 font-semibold hidden sm:inline">
                    Membrete Oficial Colegios Consolación
                  </span>
                </div>
                <h3 className="text-sm sm:text-base font-black text-white mt-0.5">
                  {reportType === 'candidatos'
                    ? `Listado Oficial de Aspirantes (${selectedCandidates.length} registros)`
                    : reportType === 'dossier_comparativo'
                    ? `Dossier del Candidato (${selectedCandidates.length} aspirante${selectedCandidates.length > 1 ? 's' : ''})`
                    : reportType === 'vacantes'
                    ? `Informe Ejecutivo de Seguimiento (${selectedVacancies.length} plazas)`
                    : `Dossier Técnico del Candidato`}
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
                <span>Imprimir</span>
              </button>
              <button
                type="button"
                disabled={isExporting}
                onClick={handleDownloadPdf}
                className={`flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-white text-xs font-bold transition-all cursor-pointer shrink-0 ${
                  isExporting
                    ? 'bg-emerald-700 opacity-80 cursor-wait'
                    : 'bg-emerald-600 hover:bg-emerald-700 shadow-xs active:scale-98'
                }`}
              >
                {isExporting ? <Loader2 className="w-4 h-4 animate-spin text-white" /> : <Download className="w-4 h-4" />}
                <span>{isExporting ? 'Generando PDF...' : 'Descargar PDF'}</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-neutral-800 hover:bg-rose-600 hover:border-rose-600 text-white text-xs font-black border border-neutral-700 transition-all cursor-pointer shrink-0 shadow-xs"
                title="Salir del informe (Tecla ESC)"
              >
                <X className="w-4 h-4" />
                <span>Salir</span>
              </button>
            </div>
          </div>

        {/* Configurator Banner: CV Ciego & Section Checkboxes */}
        <div className="bg-neutral-100 px-6 py-3 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-4 text-xs no-print">
          {/* Modo CV Ciego Toggle */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setAnonymousMode(!anonymousMode)}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl border-2 font-black transition-all cursor-pointer ${
                anonymousMode
                  ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                  : 'bg-white text-neutral-800 border-neutral-300 hover:border-purple-400'
              }`}
            >
              {anonymousMode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4 text-purple-600" />}
              <span>Modo CV Ciego / Anonimizado: {anonymousMode ? 'ACTIVADO' : 'DESACTIVADO'}</span>
            </button>
            <span className="text-[11px] text-neutral-500 hidden md:inline">
              Oculta nombre, foto, DNI y edad para comités evaluadores imparciales.
            </span>
          </div>

          {/* Section toggles for dossier */}
          {(reportType === 'dossier_individual' || reportType === 'dossier_comparativo') && (
            <div className="flex items-center gap-3 flex-wrap">
              <span className="font-bold text-neutral-600">Secciones a incluir:</span>
              <label className="flex items-center gap-1.5 cursor-pointer font-semibold text-neutral-800">
                <input
                  type="checkbox"
                  checked={includePersonal}
                  onChange={(e) => setIncludePersonal(e.target.checked)}
                  className="rounded text-brand-600"
                />
                <span>Personal</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer font-semibold text-neutral-800">
                <input
                  type="checkbox"
                  checked={includeTitulacion}
                  onChange={(e) => setIncludeTitulacion(e.target.checked)}
                  className="rounded text-brand-600"
                />
                <span>Titulación</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer font-semibold text-neutral-800">
                <input
                  type="checkbox"
                  checked={includePostula}
                  onChange={(e) => setIncludePostula(e.target.checked)}
                  className="rounded text-brand-600"
                />
                <span>Postula a / Sedes</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer font-semibold text-neutral-800">
                <input
                  type="checkbox"
                  checked={includeValoracion}
                  onChange={(e) => setIncludeValoracion(e.target.checked)}
                  className="rounded text-brand-600"
                />
                <span>Baremo / Valoración</span>
              </label>
            </div>
          )}
        </div>

        {/* Download notification banner */}
        {downloadToast && (
          <div className="bg-emerald-50 border-b border-emerald-200 px-6 py-2.5 text-xs font-bold text-emerald-900 flex items-center gap-2 no-print">
            <CheckCircle className="w-4 h-4 text-emerald-600" />
            <span>{downloadToast}</span>
          </div>
        )}

        {/* Scrollable Printable A4 Sheet Container */}
        <div className="p-4 sm:p-8 overflow-y-auto flex-1 bg-neutral-200/70 flex items-start justify-center">
          {/* DIN A4 White Paper Sheet (210mm x 297mm) */}
          <div
            ref={sheetRef}
            className="preview-print-sheet bg-white w-full max-w-[210mm] min-h-[297mm] h-auto shrink-0 p-8 sm:p-[14mm] shadow-xl border border-neutral-300 text-neutral-900 rounded-lg flex flex-col justify-between print:min-h-0 print:rounded-none print:shadow-none print:border-none print:p-0"
          >
            {/* 1. Institutional Letterhead Header */}
            <div>
              {(() => {
                const fundacion = getFundacionSettings();
                return (
                  <div className="flex items-start justify-between border-b-2 border-brand-900 pb-5 mb-6 gap-4">
                    <div className="flex items-center gap-3.5">
                      {fundacion.logoUrl ? (
                        <img src={fundacion.logoUrl} alt="Logo Fundación" className="w-14 h-14 object-contain shrink-0" />
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-brand-900 text-white flex items-center justify-center p-2 shadow-sm shrink-0">
                          <ConsolacionEmblem className="w-8 h-8" />
                        </div>
                      )}
                      <div>
                        <h1 className="font-serif text-xl font-black text-brand-950 tracking-tight leading-none">
                          {fundacion.nombreFundacion}
                        </h1>
                        <p className="text-xs font-bold text-brand-800 uppercase tracking-wider mt-0.5">
                          Fundación Educativa · Selección y Claustro Docente
                        </p>
                        <p className="text-[11px] text-neutral-500 mt-0.5">
                          CIF: {fundacion.cif} · {fundacion.direccionSede} · Tel: {fundacion.telefono}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="inline-block font-mono font-black text-xs px-2.5 py-1 rounded bg-neutral-100 border border-neutral-300 text-neutral-800">
                        COD: CLAU-INF-2026-X
                      </span>
                      <p className="text-xs text-neutral-500 font-semibold mt-1">
                        Fecha: {new Date().toLocaleDateString('es-ES')}
                      </p>
                      <p className="text-[10px] text-emerald-800 font-bold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 mt-1 inline-block">
                        ✓ Verificado RGPD
                      </p>
                    </div>
                  </div>
                );
              })()}

              {/* Title of the Report */}
              <div className="mb-6">
                <h2 className="text-xl font-black text-neutral-950 uppercase tracking-tight">
                  {reportType === 'candidatos'
                    ? 'Informe de Listado y Calificación de Candidatos'
                    : reportType === 'dossier_comparativo'
                    ? 'Dossier del Candidato (Expediente y Evaluación)'
                    : reportType === 'vacantes'
                    ? 'Informe Técnico de Convocatorias y Cobertura de Vacantes'
                    : 'Ficha Curricular y Dossier del Candidato'}
                </h2>
                <p className="text-xs text-neutral-600 mt-1">
                  Generado desde la plataforma "Claustro" para consulta de la Dirección General y Tribunales de Selección.
                </p>
              </div>

              {/* Anonymous Mode Disclaimer */}
              {anonymousMode && (
                <div className="p-3 mb-6 bg-purple-50 border border-purple-200 rounded-xl text-xs text-purple-950 font-bold flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-purple-700 shrink-0" />
                  <span>
                    DOCUMENTO EN MODO CV CIEGO: La identidad nominal, imagen, edad y DNI han sido disociados para garantizar la imparcialidad objetiva del proceso de selección.
                  </span>
                </div>
              )}

              {/* 2. Content Body based on reportType */}
              {reportType === 'vacantes' ? (
                /* Vacancies Table Report */
                <div className="space-y-4">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-brand-900 text-white uppercase text-[10px] font-black">
                        <th className="py-2.5 px-3">Código</th>
                        <th className="py-2.5 px-3">Centro Docente</th>
                        <th className="py-2.5 px-3">Etapa</th>
                        <th className="py-2.5 px-3">Puesto Vacante</th>
                        <th className="py-2.5 px-3">Días Abierta</th>
                        <th className="py-2.5 px-3">Aspirantes</th>
                        <th className="py-2.5 px-3">Estado</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-200 border-b border-neutral-200">
                      {selectedVacancies.map((v, i) => (
                        <tr key={v.id} className={i % 2 === 0 ? 'bg-white' : 'bg-neutral-50'}>
                          <td className="py-2.5 px-3 font-mono font-bold">{v.codigo}</td>
                          <td className="py-2.5 px-3 font-semibold">{v.colegio.split('(')[0]}</td>
                          <td className="py-2.5 px-3 font-black text-brand-900">{v.etapa}</td>
                          <td className="py-2.5 px-3 font-bold">{v.puesto}</td>
                          <td className="py-2.5 px-3 font-mono">{v.diasAbierta} días</td>
                          <td className="py-2.5 px-3 font-bold text-center">{v.candidatosTotal}</td>
                          <td className="py-2.5 px-3 font-bold text-neutral-800">{v.estado}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (reportType === 'dossier_comparativo' || reportType === 'dossier_individual') ? (
                /* Dossier Individual o Comparativo de Candidatos */
                <div className="space-y-6">
                  {selectedCandidates.map((cand, idx) => {
                    const detail = detailedMap?.[cand.id];
                    return (
                      <div key={cand.id} className="p-4 rounded-xl border border-neutral-300 bg-neutral-50/50 space-y-3 break-inside-avoid">
                        <div className="flex items-start justify-between border-b border-neutral-200 pb-2">
                          <div className="flex items-center gap-3">
                            <span className="w-7 h-7 rounded-full bg-brand-900 text-white font-black text-xs flex items-center justify-center shrink-0">
                              {idx + 1}
                            </span>
                            <div>
                              <h4 className="font-black text-sm text-neutral-950">
                                {anonymousMode ? `Aspirante #${cand.refId.replace('Ref: ', '')} (Anonimizado)` : cand.nombre}
                              </h4>
                              <span className="text-[11px] text-neutral-500 font-mono">
                                {cand.refId} · {cand.etapaLabel} · {cand.asignatura}
                              </span>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <span className="text-xs font-mono font-black text-brand-900 bg-brand-100 px-2.5 py-0.5 rounded border border-brand-200">
                              Baremo: {cand.puntuacion} ★
                            </span>
                          </div>
                        </div>

                        {includePersonal && !anonymousMode && (
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs bg-white p-2.5 rounded-lg border border-neutral-200">
                            <div>
                              <span className="font-bold text-neutral-500 block text-[10px] uppercase">DNI / Identificación</span>
                              <span className="font-mono font-semibold text-neutral-900">{cand.dni || '—'}</span>
                            </div>
                            <div>
                              <span className="font-bold text-neutral-500 block text-[10px] uppercase">Teléfono</span>
                              <span className="font-medium text-neutral-900">{cand.telefono || '—'}</span>
                            </div>
                            <div>
                              <span className="font-bold text-neutral-500 block text-[10px] uppercase">Correo Electrónico</span>
                              <span className="font-medium text-neutral-900 break-all">{cand.email || '—'}</span>
                            </div>
                          </div>
                        )}

                        {includeTitulacion && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                            <div>
                              <span className="font-bold text-neutral-500 block text-[10px] uppercase">Titulación Académica:</span>
                              <span className="font-medium text-neutral-900">{cand.titulacionPrincipal}</span>
                              {detail?.titulacion?.master?.estudios && (
                                <span className="block text-[11px] text-neutral-600 mt-0.5">
                                  Máster: {detail.titulacion.master.estudios}
                                </span>
                              )}
                            </div>
                            <div>
                              <span className="font-bold text-neutral-500 block text-[10px] uppercase">Idiomas y Acreditaciones:</span>
                              <span className="font-medium text-neutral-900">
                                {cand.idiomas.join(', ')} {cand.deca ? '· Con DECA' : ''}
                              </span>
                            </div>
                          </div>
                        )}

                        {includePostula && (
                          <div className="text-xs bg-white p-2.5 rounded-lg border border-neutral-200">
                            <span className="font-bold text-neutral-500 block text-[10px] uppercase mb-0.5">
                              Centros y Etapas de Interés:
                            </span>
                            <span className="font-medium text-neutral-900">
                              {cand.colegiosTodos.length > 0 ? cand.colegiosTodos.join(', ') : cand.colegioPreferente}
                            </span>
                          </div>
                        )}

                        {includeValoracion && (
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] pt-1.5 border-t border-neutral-200 text-neutral-600">
                            <span>Experiencia: <strong>{cand.experienciaAnios} años</strong></span>
                            <span>Fecha Alta: <strong>{cand.fechaInscripcion}</strong></span>
                            <span className="font-bold text-neutral-900">Estado: {cand.estado}</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                /* Candidates Table List Report */
                <div className="space-y-4">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-brand-900 text-white uppercase text-[10px] font-black">
                        <th className="py-2.5 px-3">Ref</th>
                        <th className="py-2.5 px-3">Candidato/a</th>
                        <th className="py-2.5 px-3">Etapa / Área</th>
                        <th className="py-2.5 px-3">Materia / Especialidad</th>
                        <th className="py-2.5 px-3">Baremo</th>
                        <th className="py-2.5 px-3">Idiomas</th>
                        <th className="py-2.5 px-3">Estado</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-200 border-b border-neutral-200">
                      {selectedCandidates.map((c, i) => (
                        <tr key={c.id} className={i % 2 === 0 ? 'bg-white' : 'bg-neutral-50'}>
                          <td className="py-2.5 px-3 font-mono font-bold">{c.refId}</td>
                          <td className="py-2.5 px-3 font-bold text-neutral-950">
                            {anonymousMode ? `Aspirante #${c.refId.replace('Ref: ', '')}` : c.nombre}
                          </td>
                          <td className="py-2.5 px-3 font-black text-brand-900">{c.etapa}</td>
                          <td className="py-2.5 px-3">{c.asignatura}</td>
                          <td className="py-2.5 px-3 font-mono font-bold text-neutral-900">{c.puntuacion} ★</td>
                          <td className="py-2.5 px-3 font-semibold">{c.idiomas.join(', ')}</td>
                          <td className="py-2.5 px-3 font-bold">{c.estado}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* 3. Formal Institutional Footer on A4 Sheet */}
            <div className="mt-12 pt-6 border-t border-neutral-300 text-[11px] text-neutral-500 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div>
                <p className="font-bold text-neutral-700">Comisión de Selección Docente · Colegios Consolación</p>
                <p>Documento oficial emitido telemáticamente. Válido sin firma manuscrita según política interna de selección.</p>
              </div>

              <div className="text-right font-mono text-[10px]">
                <span>Página 1 de 1</span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Control Bar - Always Visible */}
        <div className="px-6 py-3.5 bg-neutral-900 border-t border-neutral-800 text-white flex flex-wrap items-center justify-between gap-3 shrink-0 no-print">
          <div className="flex items-center gap-2 text-xs text-neutral-300">
            <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
            <span>Documento oficial de selección listo para expedición</span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-black shadow-xs transition-all cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Imprimir</span>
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
    </div>

    {/* Toast feedback */}
    {downloadToast && (
      <div className="fixed bottom-6 right-6 z-50 bg-neutral-950 text-white text-xs sm:text-sm font-bold px-5 py-3.5 rounded-2xl shadow-2xl border border-neutral-700 flex items-center gap-3 animate-in fade-in slide-in-from-bottom-2">
        <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
        <span>{downloadToast}</span>
      </div>
    )}
  </>
  );
};
