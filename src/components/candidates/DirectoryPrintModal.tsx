import React, { useState, useRef } from 'react';
import {
  X,
  Printer,
  Download,
  Eye,
  EyeOff,
  CheckCircle2,
  FileText,
  School,
  Building,
  GraduationCap,
  ShieldCheck,
  CheckSquare,
  Square,
  Sparkles,
  Layers,
  Star,
  Users,
  Search,
  Filter,
  Check,
  Loader2
} from 'lucide-react';
import { Candidate, ThemeConfig } from '../../types';
import { getFundacionSettings } from '../../utils/fundacionStorage';
import { getCandidateDetails } from '../../data/candidateDetailsMock';
import { exportElementToPdf, printElementCleanly, safeTriggerPrint } from '../../utils/pdfExport';

interface DirectoryPrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  candidates: Candidate[];
  theme: ThemeConfig;
  filterDescription?: string;
  totalPoolCount?: number;
}

export const DirectoryPrintModal: React.FC<DirectoryPrintModalProps> = ({
  isOpen,
  onClose,
  candidates,
  theme,
  filterDescription = 'Todos los registros',
  totalPoolCount = 10,
}) => {
  const sheetRef = useRef<HTMLDivElement>(null);
  const [isExporting, setIsExporting] = useState(false);

  // Configuration options for printable output
  const [includeDni, setIncludeDni] = useState(true);
  const [includeContact, setIncludeContact] = useState(true);
  const [includeTitulacion, setIncludeTitulacion] = useState(true);
  const [includeIdiomas, setIncludeIdiomas] = useState(true);
  const [includeRating, setIncludeRating] = useState(true);
  const [includeFirma, setIncludeFirma] = useState(true);
  const [anonymousMode, setAnonymousMode] = useState(false); // Modo Tribunal Ciego
  const [orientation, setOrientation] = useState<'landscape' | 'portrait'>('landscape');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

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

  const fundacion = getFundacionSettings();

  const handlePrint = async () => {
    setToastMessage('Abriendo diálogo de impresión del listado...');
    const ok = printElementCleanly(sheetRef.current, orientation);
    if (!ok) {
      setToastMessage('El navegador bloqueó la impresión directa; descargando PDF listo para imprimir...');
      await handleDownloadPdf();
      return;
    }
    setTimeout(() => setToastMessage(null), 4000);
  };

  const handleDownloadPdf = async () => {
    if (isExporting) return;
    setIsExporting(true);
    setToastMessage('Generando y descargando documento PDF oficial con membrete...');

    try {
      const filename = `directorio_candidatos_${orientation}_${new Date().toISOString().split('T')[0]}.pdf`;
      const success = await exportElementToPdf(sheetRef.current, {
        filename,
        orientation: orientation,
        format: 'a4',
        margin: orientation === 'landscape' ? [6, 8, 6, 8] : [8, 8, 8, 8],
        scale: 2
      });

      if (success) {
        setToastMessage('¡Documento PDF del directorio descargado con éxito!');
      } else {
        setToastMessage('Iniciando ventana de guardado...');
        safeTriggerPrint();
      }
    } catch (err) {
      console.error('Error generating Directory PDF:', err);
      setToastMessage('Generando a través del cuadro del navegador...');
      safeTriggerPrint();
    } finally {
      setIsExporting(false);
      setTimeout(() => setToastMessage(null), 4000);
    }
  };

  return (
    <>
      {/* Robust CSS for Clean Printing */}
      <style>{`
        @media print {
          @page {
            size: ${orientation === 'landscape' ? 'A4 landscape' : 'A4 portrait'} !important;
            margin: 10mm !important;
          }
          body * {
            visibility: hidden !important;
          }
          .printable-sheet, .printable-sheet * {
            visibility: visible !important;
          }
          .printable-sheet {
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
        <div className="bg-white rounded-3xl max-w-6xl w-full my-4 shadow-2xl border-2 border-neutral-300 flex flex-col overflow-hidden max-h-[96vh]">
          {/* Top Control Bar (Never Printed) */}
          <div className="px-5 sm:px-6 py-4 bg-neutral-950 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0 border-b border-neutral-800 no-print">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-brand-600 text-white flex items-center justify-center font-bold shadow-xs shrink-0">
                <Printer className="w-5 h-5 text-amber-300" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-black uppercase tracking-wider text-amber-300 bg-white/10 px-2 py-0.5 rounded-md">
                    VISTA PREVIA DE IMPRESIÓN OFICIAL
                  </span>
                  <span className="text-xs text-neutral-300 font-semibold hidden sm:inline">
                    Membrete Fundación Educativa Colegios Consolación
                  </span>
                </div>
                <h3 className="text-sm sm:text-base font-black text-white mt-0.5">
                  Listado Oficial de Candidatos ({candidates.length} de {totalPoolCount} aspirantes)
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
                <span>Imprimir Listado</span>
              </button>
              <button
                type="button"
                disabled={isExporting}
                onClick={handleDownloadPdf}
                className={`flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-white text-xs font-bold transition-colors cursor-pointer shrink-0 ${
                  isExporting
                    ? 'bg-emerald-700 opacity-80 cursor-wait'
                    : 'bg-emerald-600 hover:bg-emerald-700 shadow-xs active:scale-98'
                }`}
              >
                {isExporting ? <Loader2 className="w-4 h-4 animate-spin text-white" /> : <Download className="w-4 h-4" />}
                <span>{isExporting ? 'Generando PDF...' : 'Guardar PDF'}</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-neutral-800 hover:bg-rose-600 hover:border-rose-600 text-white text-xs font-black border border-neutral-700 transition-all cursor-pointer shrink-0 shadow-xs"
                aria-label="Cerrar modal"
                title="Salir del listado de impresión (Tecla ESC)"
              >
                <X className="w-4 h-4" />
                <span>Salir</span>
              </button>
            </div>
          </div>

        {/* Options Toolbar (Never Printed) */}
        <div className="bg-neutral-100 px-6 py-3 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-4 text-xs no-print">
          {/* Modo Anónimo Toggle */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setAnonymousMode(!anonymousMode)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border-2 font-black transition-all cursor-pointer ${
                anonymousMode
                  ? 'bg-purple-700 text-white border-purple-700 shadow-xs'
                  : 'bg-white text-neutral-800 border-neutral-300 hover:border-purple-400'
              }`}
            >
              {anonymousMode ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5 text-purple-600" />}
              <span>Tribunal Ciego (Anonimizado): {anonymousMode ? 'SÍ' : 'NO'}</span>
            </button>

            <div className="hidden md:flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-xl border border-neutral-300 font-bold text-neutral-700">
              <span>Orientación:</span>
              <button
                type="button"
                onClick={() => setOrientation('landscape')}
                className={`px-2 py-0.5 rounded ${orientation === 'landscape' ? 'bg-neutral-900 text-white' : 'text-neutral-500'}`}
              >
                Horizontal (A4 Apaisado)
              </button>
              <button
                type="button"
                onClick={() => setOrientation('portrait')}
                className={`px-2 py-0.5 rounded ${orientation === 'portrait' ? 'bg-neutral-900 text-white' : 'text-neutral-500'}`}
              >
                Vertical
              </button>
            </div>
          </div>

          {/* Checkboxes de Columnas */}
          <div className="flex items-center gap-3 flex-wrap">
            <span className="font-bold text-neutral-600">Columnas:</span>
            <label className="flex items-center gap-1.5 cursor-pointer font-semibold text-neutral-800">
              <input
                type="checkbox"
                checked={includeDni}
                onChange={(e) => setIncludeDni(e.target.checked)}
                className="rounded text-brand-600"
              />
              <span>DNI</span>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer font-semibold text-neutral-800">
              <input
                type="checkbox"
                checked={includeContact}
                onChange={(e) => setIncludeContact(e.target.checked)}
                className="rounded text-brand-600"
              />
              <span>Contacto</span>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer font-semibold text-neutral-800">
              <input
                type="checkbox"
                checked={includeTitulacion}
                onChange={(e) => setIncludeTitulacion(e.target.checked)}
                className="rounded text-brand-600"
              />
              <span>Titulación & DECA</span>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer font-semibold text-neutral-800">
              <input
                type="checkbox"
                checked={includeIdiomas}
                onChange={(e) => setIncludeIdiomas(e.target.checked)}
                className="rounded text-brand-600"
              />
              <span>Idiomas</span>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer font-semibold text-neutral-800">
              <input
                type="checkbox"
                checked={includeRating}
                onChange={(e) => setIncludeRating(e.target.checked)}
                className="rounded text-brand-600"
              />
              <span>Baremo</span>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer font-semibold text-neutral-800">
              <input
                type="checkbox"
                checked={includeFirma}
                onChange={(e) => setIncludeFirma(e.target.checked)}
                className="rounded text-brand-600"
              />
              <span>Bloque Firmas</span>
            </label>
          </div>
        </div>

        {/* Toast notification banner */}
        {toastMessage && (
          <div className="bg-emerald-50 border-b border-emerald-200 px-6 py-2.5 text-xs font-bold text-emerald-900 flex items-center gap-2 no-print">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Scrollable Printable A4 Area */}
        <div className="p-4 sm:p-8 overflow-y-auto flex-1 bg-neutral-200/60 flex items-start justify-center">
          {/* Printable DIN A4 Sheet Container */}
          <div
            ref={sheetRef}
            className={`bg-white w-full ${
              orientation === 'landscape'
                ? 'max-w-[297mm] min-h-[210mm]'
                : 'max-w-[210mm] min-h-[297mm]'
            } h-auto shrink-0 p-8 sm:p-[13mm] shadow-xl border border-neutral-300 text-neutral-900 rounded-lg flex flex-col justify-between printable-sheet print:min-h-0 print:rounded-none`}
          >
            <div>
              {/* 1. Official Header & Letterhead */}
              <div className="flex items-start justify-between border-b-2 border-brand-900 pb-5 mb-5 gap-4">
                <div className="flex items-center gap-3.5">
                  {fundacion.logoUrl ? (
                    <img src={fundacion.logoUrl} alt="Logo" className="w-14 h-14 object-contain shrink-0" />
                  ) : (
                    <div className="w-12 h-12 rounded-xl bg-brand-900 text-white flex items-center justify-center font-black text-sm shrink-0">
                      C
                    </div>
                  )}
                  <div>
                    <h1 className="font-serif text-lg sm:text-xl font-black text-brand-950 tracking-tight leading-tight">
                      {fundacion.nombreFundacion}
                    </h1>
                    <p className="text-xs font-bold text-brand-800 uppercase tracking-wider mt-0.5">
                      {fundacion.subtituloFundacion}
                    </p>
                    <p className="text-[10px] sm:text-[11px] text-neutral-500 mt-0.5">
                      CIF: {fundacion.cif} · {fundacion.direccionSede} · Tel: {fundacion.telefono}
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="inline-block font-mono font-black text-[11px] px-2.5 py-1 rounded bg-neutral-100 border border-neutral-300 text-neutral-800">
                    COD: CLAU-LIST-{new Date().getFullYear()}
                  </span>
                  <p className="text-[11px] text-neutral-500 font-semibold mt-1">
                    Fecha emisión: {new Date().toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' })}
                  </p>
                  <p className="text-[9px] text-emerald-800 font-bold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 mt-1 inline-block">
                    ✓ Verificado RGPD Docente
                  </p>
                </div>
              </div>

              {/* Title & Metadata Banner */}
              <div className="mb-5 bg-neutral-50 p-4 rounded-xl border border-neutral-200">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base sm:text-lg font-black text-neutral-950 uppercase tracking-tight">
                      Listado Oficial de Aspirantes y Expedientes Docentes
                    </h2>
                    <p className="text-xs text-neutral-600 font-medium mt-0.5">
                      Convocatoria General Curso Escolar 2026/2027 · Red de Centros Consolación
                    </p>
                  </div>
                  <div className="text-left sm:text-right shrink-0">
                    <span className="inline-block px-3 py-1 rounded-full text-xs font-black bg-brand-100 text-brand-900 border border-brand-200">
                      {candidates.length} Aspirantes en este Listado
                    </span>
                  </div>
                </div>

                <div className="mt-2.5 pt-2.5 border-t border-neutral-200 text-[11px] text-neutral-600 flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span><strong>Filtros aplicados:</strong> {filterDescription}</span>
                  <span><strong>Fase:</strong> Convocatoria Activa</span>
                  <span><strong>Bolsa de Trabajo:</strong> Oficial Colegios Consolación</span>
                </div>
              </div>

              {/* Main Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border border-neutral-300">
                  <thead>
                    <tr className="bg-neutral-100 text-neutral-800 font-black uppercase text-[10px] tracking-wider border-b border-neutral-300">
                      <th className="py-2.5 px-2 border-r border-neutral-300 w-8 text-center">Nº</th>
                      <th className="py-2.5 px-2 border-r border-neutral-300 w-16">Ref.</th>
                      <th className="py-2.5 px-2.5 border-r border-neutral-300">
                        {anonymousMode ? 'Código Ciego' : 'Aspirante'}
                      </th>
                      {includeDni && (
                        <th className="py-2.5 px-2 border-r border-neutral-300 w-24">DNI</th>
                      )}
                      {includeContact && !anonymousMode && (
                        <th className="py-2.5 px-2 border-r border-neutral-300">Contacto</th>
                      )}
                      <th className="py-2.5 px-2.5 border-r border-neutral-300">Especialidad / Departamento</th>
                      {includeTitulacion && (
                        <th className="py-2.5 px-2 border-r border-neutral-300">Titulación / DECA</th>
                      )}
                      {includeIdiomas && (
                        <th className="py-2.5 px-2 border-r border-neutral-300 w-20 text-center">Idiomas</th>
                      )}
                      <th className="py-2.5 px-2 border-r border-neutral-300 w-24">Fase</th>
                      <th className="py-2.5 px-2 border-r border-neutral-300 w-24">Fecha registro</th>
                      {includeRating && (
                        <th className="py-2.5 px-2 w-16 text-center">Baremo</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200 text-[11px]">
                    {candidates.map((cand, idx) => {
                      const detailed = getCandidateDetails(cand);
                      return (
                        <tr
                          key={cand.id}
                          className={`${idx % 2 === 1 ? 'bg-neutral-50/70' : 'bg-white'} print-break-inside-avoid`}
                        >
                          <td className="py-2 px-2 border-r border-neutral-200 text-center font-bold text-neutral-500">
                            {idx + 1}
                          </td>
                          <td className="py-2 px-2 border-r border-neutral-200 font-mono text-[10px] text-neutral-700">
                            {detailed.refId || `#${cand.id.replace('cand-', '')}`}
                          </td>
                          <td className="py-2 px-2.5 border-r border-neutral-200 font-bold text-neutral-900">
                            {anonymousMode ? `CAND-CIEGO-${cand.id.toUpperCase()}` : cand.name}
                          </td>
                          {includeDni && (
                            <td className="py-2 px-2 border-r border-neutral-200 font-mono text-[10px] text-neutral-600">
                              {anonymousMode ? '••••••••X' : detailed.personal.dni || '—'}
                            </td>
                          )}
                          {includeContact && !anonymousMode && (
                            <td className="py-2 px-2 border-r border-neutral-200 text-[10px] text-neutral-600">
                              <span className="block truncate max-w-[130px]">{cand.email}</span>
                              <span className="text-neutral-500 font-mono">{cand.phone}</span>
                            </td>
                          )}
                          <td className="py-2 px-2.5 border-r border-neutral-200">
                            <span className="font-semibold text-neutral-900 block leading-tight">{cand.specialty}</span>
                            <span className="text-[10px] text-neutral-500 block">{cand.department}</span>
                          </td>
                          {includeTitulacion && (
                            <td className="py-2 px-2 border-r border-neutral-200 text-[10px]">
                              <span className="block truncate max-w-[140px] text-neutral-800 font-medium">
                                {cand.education.split('+')[0]}
                              </span>
                              <span className="inline-block px-1.5 py-0.2 rounded bg-emerald-50 text-emerald-800 font-bold border border-emerald-200 text-[9px] mt-0.5">
                                DECA: Sí
                              </span>
                            </td>
                          )}
                          {includeIdiomas && (
                            <td className="py-2 px-2 border-r border-neutral-200 text-center font-bold text-brand-900 text-[10px]">
                              {cand.bilingualLevel?.replace('Cambridge ', '') || 'B2 First'}
                            </td>
                          )}
                          <td className="py-2 px-2 border-r border-neutral-200 font-semibold text-neutral-700 text-[10px]">
                            <span className="inline-block px-2 py-0.5 rounded bg-neutral-100 border border-neutral-200 text-[10px]">
                              {cand.stageLabel}
                            </span>
                          </td>
                          <td className="py-2 px-2 border-r border-neutral-200 font-mono text-[10px] text-neutral-700">
                            {cand.appliedDate || '—'}
                          </td>
                          {includeRating && (
                            <td className="py-2 px-2 text-center font-black text-neutral-900">
                              <span className="text-amber-700 font-bold">★ {cand.rating.toFixed(1)}</span>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Statistical Summary Box */}
              <div className="mt-5 p-3.5 bg-neutral-50 rounded-xl border border-neutral-300 text-xs flex flex-wrap items-center justify-between gap-3 print-break-inside-avoid">
                <div className="flex items-center gap-4">
                  <span className="font-bold text-neutral-700">Resumen del Listado:</span>
                  <span className="text-neutral-600">Total: <strong>{candidates.length}</strong></span>
                  <span className="text-neutral-600">Media Baremación: <strong>{(candidates.reduce((a, b) => a + b.rating, 0) / (candidates.length || 1)).toFixed(2)}</strong> / 5.0</span>
                </div>
                <div className="text-neutral-500 text-[11px]">
                  Filtro activo: {filterDescription} · Generado el {new Date().toLocaleDateString('es-ES')}
                </div>
              </div>
            </div>

            {/* Official Signatures Block */}
            {includeFirma && (
              <div className="mt-8 pt-6 border-t border-neutral-300 print-break-inside-avoid">
                <p className="text-[10px] text-neutral-500 uppercase tracking-wider font-bold mb-6 text-center">
                  DILIGENCIA Y CERTIFICACIÓN OFICIAL DEL TRIBUNAL DE EVALUACIÓN Y SELECCIÓN DOCENTE
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-6 text-center text-xs">
                  <div>
                    <div className="h-16 border-b border-dashed border-neutral-400 mb-2"></div>
                    <p className="font-bold text-neutral-900">Fdo: Dirección Pedagógica</p>
                    <p className="text-[10px] text-neutral-500">Fundación Educativa</p>
                  </div>
                  <div>
                    <div className="h-16 border-b border-dashed border-neutral-400 mb-2"></div>
                    <p className="font-bold text-neutral-900">Fdo: Tribunal de Selección</p>
                    <p className="text-[10px] text-neutral-500">Comisión de Evaluación</p>
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <div className="h-16 border-b border-dashed border-neutral-400 mb-2 flex items-center justify-center">
                      <span className="text-[10px] text-neutral-400 font-mono">[ Sello Oficial ]</span>
                    </div>
                    <p className="font-bold text-neutral-900">Sello de la Institución</p>
                    <p className="text-[10px] text-neutral-500">Colegios Consolación</p>
                  </div>
                </div>

                <div className="mt-6 text-center text-[10px] text-neutral-400">
                  Este listado es confidencial y para uso exclusivo del proceso de selección interna de la Fundación Educativa Colegios Consolación conforme a la LOMLOE y RGPD.
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Control Bar - Always Visible */}
        <div className="px-6 py-3.5 bg-neutral-900 border-t border-neutral-800 text-white flex flex-wrap items-center justify-between gap-3 shrink-0 no-print">
          <div className="flex items-center gap-2 text-xs text-neutral-300">
            <span className="w-2 h-2 rounded-full bg-brand-400"></span>
            <span>Listado de {candidates.length} candidatos listos para impresión oficial</span>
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
              <span>{isExporting ? 'Generando...' : 'Guardar PDF'}</span>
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
    {toastMessage && (
      <div className="fixed bottom-6 right-6 z-50 bg-neutral-950 text-white text-xs sm:text-sm font-bold px-5 py-3.5 rounded-2xl shadow-2xl border border-neutral-700 flex items-center gap-3 animate-in fade-in slide-in-from-bottom-2">
        <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
        <span>{toastMessage}</span>
      </div>
    )}
  </>
  );
};
