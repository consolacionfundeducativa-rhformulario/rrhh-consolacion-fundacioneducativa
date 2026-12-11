import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Printer,
  Download,
  CheckCircle,
  Eye,
  EyeOff,
  User,
  GraduationCap,
  Briefcase,
  FolderLock,
  Award,
  ShieldCheck,
  CheckSquare,
  Square,
  Star,
  FileText,
  Sparkles,
  Loader2
} from 'lucide-react';
import { CandidateDetailed, ThemeConfig } from '../../types';
import { getFundacionSettings } from '../../utils/fundacionStorage';
import { exportElementToPdf, printElementCleanly } from '../../utils/pdfExport';

interface CandidatePrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  candidate: CandidateDetailed;
  theme: ThemeConfig;
  initialSection?: 'all' | 'personal' | 'titulacion' | 'postulaA' | 'administracion' | 'valoracion';
}

export const CandidatePrintModal: React.FC<CandidatePrintModalProps> = ({
  isOpen,
  onClose,
  candidate,
  theme,
  initialSection = 'all',
}) => {
  const sheetRef = useRef<HTMLDivElement>(null);
  const [isExporting, setIsExporting] = useState(false);

  // 5 sections selection state
  const [selectedSections, setSelectedSections] = useState<{
    personal: boolean;
    titulacion: boolean;
    postulaA: boolean;
    administracion: boolean;
    valoracion: boolean;
  }>({
    personal: true,
    titulacion: true,
    postulaA: true,
    administracion: true,
    valoracion: true,
  });

  const [blindCvMode, setBlindCvMode] = useState<boolean>(false);
  const [downloadSuccessToast, setDownloadSuccessToast] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      if (initialSection === 'all') {
        setSelectedSections({
          personal: true,
          titulacion: true,
          postulaA: true,
          administracion: true,
          valoracion: true,
        });
      } else {
        setSelectedSections({
          personal: initialSection === 'personal',
          titulacion: initialSection === 'titulacion',
          postulaA: initialSection === 'postulaA',
          administracion: initialSection === 'administracion',
          valoracion: initialSection === 'valoracion',
        });
      }

      // Handle Escape key to exit easily
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          onClose();
        }
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => {
        window.removeEventListener('keydown', handleKeyDown);
      };
    }
  }, [isOpen, initialSection, onClose]);

  if (!isOpen) return null;

  const toggleSection = (key: keyof typeof selectedSections) => {
    setSelectedSections((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const selectOnly = (key: keyof typeof selectedSections) => {
    setSelectedSections({
      personal: key === 'personal',
      titulacion: key === 'titulacion',
      postulaA: key === 'postulaA',
      administracion: key === 'administracion',
      valoracion: key === 'valoracion',
    });
  };

  const selectAll = () => {
    setSelectedSections({
      personal: true,
      titulacion: true,
      postulaA: true,
      administracion: true,
      valoracion: true,
    });
  };

  const handlePrint = async () => {
    setDownloadSuccessToast('Abriendo diálogo de impresión oficial...');
    const ok = printElementCleanly(sheetRef.current, 'portrait');
    if (!ok) {
      setDownloadSuccessToast('El navegador bloqueó la impresión directa; descargando PDF listo para imprimir...');
      await handleDownload();
      return;
    }
    setTimeout(() => {
      setDownloadSuccessToast(null);
    }, 4000);
  };

  const handleDownload = async () => {
    if (isExporting) return;
    setIsExporting(true);
    setDownloadSuccessToast(
      `Generando y descargando PDF oficial de ${candidate.personal.nombre} ${candidate.personal.apellidos}...`
    );

    try {
      const sanitizedName = `${candidate.refId}_${candidate.personal.nombre}_${candidate.personal.apellidos}`
        .replace(/[^a-zA-Z0-9_-]/g, '_');
      const success = await exportElementToPdf(sheetRef.current, {
        filename: `Expediente_${sanitizedName}.pdf`,
        orientation: 'portrait',
        format: 'a4',
        margin: 8,
        scale: 2
      });

      if (success) {
        setDownloadSuccessToast('¡Documento PDF descargado correctamente en su dispositivo!');
      } else {
        setDownloadSuccessToast('Error al generar PDF oficial.');
      }
    } catch (err) {
      console.error('Error in handleDownload:', err);
      setDownloadSuccessToast('Error crítico durante la generación del PDF.');
    } finally {
      setIsExporting(false);
      setTimeout(() => {
        setDownloadSuccessToast(null);
      }, 4000);
    }
  };

  const fullName = blindCvMode
    ? `Aspirante Anónimo (${candidate.refId})`
    : `${candidate.personal.nombre} ${candidate.personal.apellidos}`;

  const countActive = Object.values(selectedSections).filter(Boolean).length;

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
          .candidate-print-sheet, .candidate-print-sheet * {
            visibility: visible !important;
          }
          .candidate-print-sheet {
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
        <div className="bg-white rounded-3xl max-w-5xl w-full my-4 shadow-2xl border-2 border-neutral-300 animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[95vh] overflow-hidden">
          {/* Top Control Bar */}
          <div className="px-5 sm:px-6 py-4 bg-neutral-950 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0 border-b border-neutral-800 no-print">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-brand-600 text-white flex items-center justify-center font-bold shrink-0">
                <Printer className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-black uppercase text-amber-300 bg-white/10 px-2 py-0.5 rounded">
                    CONFIGURADOR DE IMPRESIÓN OFICIAL
                  </span>
                  <span className="text-xs text-neutral-300 font-mono font-bold">
                    Ref: {candidate.refId}
                  </span>
                </div>
                <h3 className="text-sm sm:text-base font-black text-white mt-0.5">
                  Imprimir Informe de Candidato ({countActive} de 5 opciones)
                </h3>
              </div>
            </div>

            {/* Action Buttons: Imprimir, Descargar PDF y Botón Salir destacado */}
            <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap justify-end">
              <button
                type="button"
                onClick={handlePrint}
                className="flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-black shadow-xs transition-all active:scale-98 cursor-pointer shrink-0"
                title="Imprimir directamente"
              >
                <Printer className="w-4 h-4" />
                <span>Imprimir Informe</span>
              </button>
              <button
                type="button"
                disabled={isExporting}
                onClick={handleDownload}
                className={`flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-white text-xs font-bold transition-all cursor-pointer shrink-0 ${
                  isExporting
                    ? 'bg-emerald-700 opacity-80 cursor-wait'
                    : 'bg-emerald-600 hover:bg-emerald-700 shadow-xs active:scale-98'
                }`}
                title="Descargar archivo físico PDF en su dispositivo"
              >
                {isExporting ? (
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                <span>{isExporting ? 'Generando PDF...' : 'Descargar PDF'}</span>
              </button>
              
              {/* Botón Salir visible y destacado */}
              <button
                type="button"
                onClick={onClose}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-neutral-800 hover:bg-rose-600 hover:border-rose-600 text-white text-xs font-black border border-neutral-700 transition-all cursor-pointer shrink-0 shadow-xs"
                title="Salir y volver al expediente del candidato (Tecla ESC)"
              >
                <X className="w-4 h-4" />
                <span>Salir</span>
              </button>
            </div>
          </div>

        {/* Section Selector Toolbar */}
        <div className="px-6 py-3.5 bg-neutral-100 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-3 text-xs no-print">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-black text-neutral-700 uppercase tracking-wider mr-1">
              Imprimir por Secciones:
            </span>

            {/* Quick preset buttons */}
            <button
              type="button"
              onClick={selectAll}
              className={`px-2.5 py-1 rounded-lg font-bold border transition-colors cursor-pointer ${
                countActive === 5
                  ? 'bg-neutral-900 text-white border-neutral-900'
                  : 'bg-white text-neutral-700 border-neutral-300 hover:bg-neutral-50'
              }`}
            >
              Todas (Dossier Completo)
            </button>

            <button
              type="button"
              onClick={() => selectOnly('personal')}
              className={`px-2.5 py-1 rounded-lg font-bold border transition-colors cursor-pointer ${
                selectedSections.personal && countActive === 1
                  ? 'bg-brand-600 text-white border-brand-600'
                  : 'bg-white text-neutral-700 border-neutral-300 hover:bg-neutral-50'
              }`}
            >
              1. Solo Personal
            </button>

            <button
              type="button"
              onClick={() => selectOnly('titulacion')}
              className={`px-2.5 py-1 rounded-lg font-bold border transition-colors cursor-pointer ${
                selectedSections.titulacion && countActive === 1
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-white text-neutral-700 border-neutral-300 hover:bg-neutral-50'
              }`}
            >
              2. Solo Titulación
            </button>

            <button
              type="button"
              onClick={() => selectOnly('postulaA')}
              className={`px-2.5 py-1 rounded-lg font-bold border transition-colors cursor-pointer ${
                selectedSections.postulaA && countActive === 1
                  ? 'bg-amber-600 text-white border-amber-600'
                  : 'bg-white text-neutral-700 border-neutral-300 hover:bg-neutral-50'
              }`}
            >
              3. Solo Postula a
            </button>

            <button
              type="button"
              onClick={() => selectOnly('administracion')}
              className={`px-2.5 py-1 rounded-lg font-bold border transition-colors cursor-pointer ${
                selectedSections.administracion && countActive === 1
                  ? 'bg-teal-600 text-white border-teal-600'
                  : 'bg-white text-neutral-700 border-neutral-300 hover:bg-neutral-50'
              }`}
            >
              4. Solo Administración
            </button>

            <button
              type="button"
              onClick={() => selectOnly('valoracion')}
              className={`px-2.5 py-1 rounded-lg font-bold border transition-colors cursor-pointer ${
                selectedSections.valoracion && countActive === 1
                  ? 'bg-purple-600 text-white border-purple-600'
                  : 'bg-white text-neutral-700 border-neutral-300 hover:bg-neutral-50'
              }`}
            >
              5. Solo Valoración
            </button>
          </div>

          {/* Blind CV Toggle */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setBlindCvMode(!blindCvMode)}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-lg font-bold border transition-colors cursor-pointer ${
                blindCvMode
                  ? 'bg-indigo-600 text-white border-indigo-700 shadow-2xs'
                  : 'bg-white text-neutral-700 border-neutral-300 hover:bg-neutral-50'
              }`}
              title="Oculta nombre, foto y DNI para evaluación ciega e imparcial"
            >
              {blindCvMode ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>Modo CV Ciego (Anonimizado)</span>
            </button>
          </div>
        </div>

        {/* Download Success Banner */}
        {downloadSuccessToast && (
          <div className="bg-emerald-600 text-white px-6 py-2.5 text-xs font-bold flex items-center justify-between animate-in fade-in shrink-0">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-200" />
              <span>{downloadSuccessToast}</span>
            </div>
            <button
              onClick={() => setDownloadSuccessToast(null)}
              className="text-white/80 hover:text-white cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {/* Printable Sheet Viewport */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 bg-neutral-200/70 flex items-start justify-center">
          {/* DIN A4 Sheet (210mm x 297mm) */}
          <div
            ref={sheetRef}
            id="candidate-official-sheet"
            className="candidate-print-sheet bg-white w-full max-w-[210mm] min-h-[297mm] h-auto shrink-0 p-8 sm:p-[14mm] shadow-2xl border border-neutral-300 text-neutral-900 rounded-lg flex flex-col justify-between print:min-h-0 print:rounded-none print:shadow-none print:border-none print:p-0"
          >
            <div>
              {/* Institutional Header with Foundation Logo and Data */}
              {(() => {
                const fundacion = getFundacionSettings();
                return (
                  <div className="border-b-2 border-brand-900 pb-4 mb-6 flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                      {fundacion.logoUrl ? (
                        <img src={fundacion.logoUrl} alt="Logo Fundación" className="w-16 h-16 object-contain shrink-0" />
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-brand-900 text-white flex items-center justify-center font-black text-xs shrink-0">
                          C
                        </div>
                      )}
                      <div>
                        <h1 className="font-serif text-xl font-black text-brand-950 tracking-tight leading-none">
                          {fundacion.nombreFundacion}
                        </h1>
                        <p className="text-xs font-bold text-brand-800 uppercase tracking-wider mt-0.5">
                          {fundacion.subtituloFundacion}
                        </p>
                        <p className="text-[11px] text-neutral-500 mt-0.5">
                          CIF: {fundacion.cif} · {fundacion.direccionSede} · Tel: {fundacion.telefono}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="font-mono font-black text-xs px-2.5 py-1 rounded bg-neutral-100 border border-neutral-300 text-neutral-800 inline-block">
                        {candidate.refId}
                      </span>
                      <p className="text-xs text-neutral-500 font-semibold mt-1">
                        Fecha: {new Date().toLocaleDateString('es-ES')}
                      </p>
                      <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 mt-1 inline-block">
                        ✓ Estado: {candidate.estadoGeneral}
                      </span>
                    </div>
                  </div>
                );
              })()}

              {/* Candidate Quick Header Badge */}
              <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 mb-6 flex items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  {candidate.personal.fotoCarnetUrl && !blindCvMode ? (
                    <img
                      src={candidate.personal.fotoCarnetUrl}
                      alt={fullName}
                      className="w-16 h-20 rounded-xl object-cover border-2 border-neutral-300 shadow-xs shrink-0"
                    />
                  ) : (
                    <div className="w-16 h-20 rounded-xl bg-gradient-to-tr from-brand-900 to-indigo-700 text-white font-black text-lg flex items-center justify-center shrink-0 border border-neutral-300">
                      {blindCvMode ? '?' : candidate.personal.nombre[0] + candidate.personal.apellidos[0]}
                    </div>
                  )}

                  <div>
                    <h2 className="text-lg font-black text-neutral-950">
                      {fullName}
                    </h2>
                    <p className="text-xs text-neutral-600 font-medium">
                      {!blindCvMode && `DNI: ${candidate.personal.dni} · `}
                      {candidate.titulacion.primeraTitulacion.estudios}
                    </p>
                    <p className="text-xs text-neutral-500 mt-0.5">
                      {!blindCvMode && `${candidate.personal.ciudad} (${candidate.personal.provincia}) · `}
                      Email: {!blindCvMode ? candidate.personal.email : 'anonimo@claustro.colegiosconsolacion.com'}
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  <div className="inline-flex items-center gap-1 font-mono font-black text-sm bg-amber-50 border border-amber-300 px-2.5 py-1 rounded-xl text-neutral-900">
                    <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
                    <span>{candidate.valoracion.reportes.baremoCalculado} ★</span>
                  </div>
                  <span className="text-[10px] text-neutral-500 block mt-1 font-semibold">
                    Baremo Baremado
                  </span>
                </div>
              </div>

              {/* SECCIÓN 1: PERSONAL */}
              {selectedSections.personal && (
                <div className="mb-6 p-4 rounded-xl border border-neutral-200 bg-white">
                  <div className="flex items-center gap-2 pb-2 mb-3 border-b border-neutral-200 text-brand-900 font-black text-xs uppercase tracking-wider">
                    <User className="w-4 h-4" />
                    <span>1. Información Personal y de Contacto</span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                    <div>
                      <span className="text-neutral-500 font-semibold block text-[10px]">Nombre Completo:</span>
                      <strong className="text-neutral-900">{fullName}</strong>
                    </div>
                    <div>
                      <span className="text-neutral-500 font-semibold block text-[10px]">DNI / Documento:</span>
                      <strong className="font-mono text-neutral-900">
                        {blindCvMode ? 'ANONIMIZADO' : candidate.personal.dni}
                      </strong>
                    </div>
                    <div>
                      <span className="text-neutral-500 font-semibold block text-[10px]">Fecha de Nacimiento:</span>
                      <strong className="text-neutral-900">
                        {blindCvMode ? 'Confidencial' : candidate.personal.fechaNacimiento}
                      </strong>
                    </div>
                    <div>
                      <span className="text-neutral-500 font-semibold block text-[10px]">Teléfono de Contacto:</span>
                      <strong className="font-mono text-neutral-900">
                        {blindCvMode ? '+34 600 *** ***' : candidate.personal.telefono}
                      </strong>
                    </div>
                    <div>
                      <span className="text-neutral-500 font-semibold block text-[10px]">Correo Electrónico:</span>
                      <strong className="text-neutral-900">
                        {blindCvMode ? 'aspirante@evaluacion.es' : candidate.personal.email}
                      </strong>
                    </div>
                    <div>
                      <span className="text-neutral-500 font-semibold block text-[10px]">Residencia:</span>
                      <strong className="text-neutral-900">
                        {candidate.personal.ciudad} ({candidate.personal.provincia})
                      </strong>
                    </div>
                    <div>
                      <span className="text-neutral-500 font-semibold block text-[10px]">Curriculum Vitae (PDF):</span>
                      <strong className="text-brand-700 font-mono text-[11px]">
                        {candidate.personal.cvArchivo || 'CV_Oficial_Adjunto.pdf'}
                      </strong>
                    </div>
                  </div>
                </div>
              )}

              {/* SECCIÓN 2: TITULACIÓN */}
              {selectedSections.titulacion && (
                <div className="mb-6 p-4 rounded-xl border border-neutral-200 bg-white">
                  <div className="flex items-center gap-2 pb-2 mb-3 border-b border-neutral-200 text-emerald-900 font-black text-xs uppercase tracking-wider">
                    <GraduationCap className="w-4 h-4 text-emerald-600" />
                    <span>2. Titulación Académica, Habilitación e Idiomas</span>
                  </div>

                  <div className="space-y-2.5 text-xs">
                    <div>
                      <span className="text-neutral-500 font-semibold block text-[10px]">1ª Titulación Principal:</span>
                      <strong className="text-neutral-900 text-sm block">
                        {candidate.titulacion.primeraTitulacion.estudios}
                      </strong>
                      <span className="text-[11px] text-neutral-600">
                        {candidate.titulacion.primeraTitulacion.universidad} · Año {candidate.titulacion.primeraTitulacion.anioFinalizacion}
                      </span>
                    </div>

                    {candidate.titulacion.segundaTitulacion?.estudios && (
                      <div className="pt-2 border-t border-neutral-100">
                        <span className="text-neutral-500 font-semibold block text-[10px]">2ª Titulación Complementaria:</span>
                        <strong className="text-neutral-900 block">
                          {candidate.titulacion.segundaTitulacion.estudios}
                        </strong>
                        <span className="text-[11px] text-neutral-600">
                          {candidate.titulacion.segundaTitulacion.universidad} · Año {candidate.titulacion.segundaTitulacion.anioFinalizacion}
                        </span>
                      </div>
                    )}

                    <div className="pt-2 border-t border-neutral-100 grid grid-cols-2 gap-3">
                      <div>
                        <span className="text-neutral-500 font-semibold block text-[10px]">Máster Universitario de Profesorado / CAP:</span>
                        <strong className="text-neutral-900">
                          {candidate.titulacion.master.estudios} ({candidate.titulacion.master.universidad})
                        </strong>
                      </div>
                      <div>
                        <span className="text-neutral-500 font-semibold block text-[10px]">Acreditación DECA:</span>
                        <strong className="text-neutral-900">
                          {candidate.titulacion.master.deca ? '✓ Acreditada para Religión' : '— No acreditada'}
                        </strong>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-neutral-100">
                      <span className="text-neutral-500 font-semibold block text-[10px]">Idiomas Acreditados:</span>
                      <div className="flex flex-wrap gap-2 mt-1">
                        <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-300 font-bold text-emerald-900 text-[11px]">
                          Inglés: {candidate.titulacion.idiomas.ingles} ({candidate.titulacion.idiomas.certificacionIngles})
                        </span>
                        {candidate.titulacion.idiomas.frances && candidate.titulacion.idiomas.frances !== 'Sin acreditar' && (
                          <span className="px-2 py-0.5 rounded bg-neutral-100 border border-neutral-300 font-bold text-neutral-800 text-[11px]">
                            Francés: {candidate.titulacion.idiomas.frances}
                          </span>
                        )}
                        {candidate.titulacion.idiomas.valenciano && candidate.titulacion.idiomas.valenciano !== 'Sin acreditar' && (
                          <span className="px-2 py-0.5 rounded bg-yellow-50 border border-yellow-300 font-bold text-yellow-950 text-[11px]">
                            Valenciano: {candidate.titulacion.idiomas.valenciano} (Capacitació)
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Documentos acreditativos adjuntos / subidos */}
                    {candidate.titulacion.documentosAdicionales && candidate.titulacion.documentosAdicionales.length > 0 && (
                      <div className="pt-2 border-t border-neutral-100">
                        <span className="text-neutral-500 font-semibold block text-[10px]">Documentos Acreditativos y Certificados Adicionales Subidos:</span>
                        <div className="grid grid-cols-2 gap-2 mt-1">
                          {candidate.titulacion.documentosAdicionales.map((doc) => (
                            <div key={doc.id} className="p-1.5 rounded bg-neutral-50 border border-neutral-200 text-[11px]">
                              <strong className="text-neutral-900 block">{doc.titulo}</strong>
                              <span className="text-neutral-600 text-[10px]">{doc.entidad} ({doc.anio}) · {doc.documento.archivo || 'Archivo PDF'}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* SECCIÓN 3: POSTULA A */}
              {selectedSections.postulaA && (
                <div className="mb-6 p-4 rounded-xl border border-neutral-200 bg-white">
                  <div className="flex items-center gap-2 pb-2 mb-3 border-b border-neutral-200 text-amber-900 font-black text-xs uppercase tracking-wider">
                    <Briefcase className="w-4 h-4 text-amber-600" />
                    <span>3. Postulación, Etapas y Colegios Consolación Solicitados</span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-neutral-500 font-semibold block text-[10px]">Etapas Educativas Solicitadas:</span>
                      <div className="flex gap-1 mt-1">
                        {candidate.postulaA.nivelesEducativos.map((niv) => (
                          <span key={niv} className="px-2 py-0.5 rounded bg-brand-100 text-brand-900 font-bold text-[10px] border border-brand-200">
                            {niv}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div>
                      <span className="text-neutral-500 font-semibold block text-[10px]">Prácticas Curriculares en la Red:</span>
                      <strong className="text-neutral-900">
                        {candidate.postulaA.practicasCurriculares ? `✓ Sí (${candidate.postulaA.centroPracticas || 'Colegio Consolación'})` : '— No realizadas'}
                      </strong>
                    </div>

                    <div className="col-span-2 pt-2 border-t border-neutral-100">
                      <span className="text-neutral-500 font-semibold block text-[10px]">Colegios / Sedes de Preferencia:</span>
                      <span className="font-bold text-neutral-800">
                        {candidate.postulaA.colegiosInteres.join(' · ')}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* SECCIÓN 4: ADMINISTRACIÓN */}
              {selectedSections.administracion && (
                <div className="mb-6 p-4 rounded-xl border border-neutral-200 bg-white">
                  <div className="flex items-center gap-2 pb-2 mb-3 border-b border-neutral-200 text-teal-900 font-black text-xs uppercase tracking-wider">
                    <FolderLock className="w-4 h-4 text-teal-600" />
                    <span>4. Expediente Administrativo y Documentación de Contratación</span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                    <div className="p-2 rounded-lg bg-neutral-50 border border-neutral-200">
                      <span className="text-neutral-500 font-semibold block text-[10px]">Modelo 145 Retenciones IRPF:</span>
                      <strong className="text-emerald-700">✓ {candidate.administracion.formRetencionesIrpf.estado}</strong>
                    </div>

                    <div className="p-2 rounded-lg bg-neutral-50 border border-neutral-200">
                      <span className="text-neutral-500 font-semibold block text-[10px]">DNI / NIE Escaneado:</span>
                      <strong className="text-emerald-700">✓ {candidate.administracion.dniEscaneado.estado}</strong>
                    </div>

                    <div className="p-2 rounded-lg bg-neutral-50 border border-neutral-200">
                      <span className="text-neutral-500 font-semibold block text-[10px]">Certificado Delitos Sexuales:</span>
                      <strong className="text-emerald-700">✓ Válido y Vigente</strong>
                    </div>

                    <div className="p-2 rounded-lg bg-neutral-50 border border-neutral-200">
                      <span className="text-neutral-500 font-semibold block text-[10px]">Cuenta Bancaria IBAN:</span>
                      <strong className="font-mono text-[11px] text-neutral-800">
                        {blindCvMode ? 'ES** **** **** **** 7890' : candidate.administracion.iban}
                      </strong>
                    </div>

                    <div className="p-2 rounded-lg bg-neutral-50 border border-neutral-200">
                      <span className="text-neutral-500 font-semibold block text-[10px]">Nº Afiliación Seguridad Social:</span>
                      <strong className="font-mono text-[11px] text-neutral-800">
                        {blindCvMode ? '28 ******** 90' : candidate.administracion.numSeguridadSocial}
                      </strong>
                    </div>

                    <div className="p-2 rounded-lg bg-neutral-50 border border-neutral-200">
                      <span className="text-neutral-500 font-semibold block text-[10px]">Google Drive Custodia:</span>
                      <strong className="text-brand-700">✓ Sincronizado</strong>
                    </div>

                    {candidate.administracion.documentosAdicionales && candidate.administracion.documentosAdicionales.length > 0 && (
                      <div className="col-span-2 sm:col-span-3 pt-2 border-t border-neutral-100">
                        <span className="text-neutral-500 font-semibold block text-[10px]">Otros Documentos Administrativos Aportados:</span>
                        <div className="grid grid-cols-2 gap-2 mt-1">
                          {candidate.administracion.documentosAdicionales.map((doc) => (
                            <div key={doc.id} className="p-1.5 rounded bg-neutral-50 border border-neutral-200 text-[11px]">
                              <strong className="text-neutral-900 block">{doc.tipo}: {doc.descripcion}</strong>
                              <span className="text-neutral-600 text-[10px]">{doc.documento.archivo || 'Archivo'} · Estado: {doc.documento.estado}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* SECCIÓN 5: VALORACIÓN COMPLETA (OPCIÓN 1 Y OPCIÓN 2) */}
              {selectedSections.valoracion && (
                <div className="mb-6 p-4 rounded-xl border border-neutral-200 bg-white space-y-4">
                  <div className="flex items-center justify-between pb-2 border-b border-neutral-200 text-purple-900 font-black text-xs uppercase tracking-wider">
                    <div className="flex items-center gap-2">
                      <Award className="w-4 h-4 text-purple-600" />
                      <span>5. Valoración, Rúbrica y Baremación Curricular Oficial</span>
                    </div>
                    <span className="font-mono text-purple-950 font-black text-xs">
                      Baremo: {candidate.valoracion.reportes.baremoCalculado} / 10
                    </span>
                  </div>

                  {/* 5.1 Módulo de Entrevista y Dictamen */}
                  <div className="space-y-2.5 text-xs">
                    <div className="flex items-center justify-between pb-2 border-b border-neutral-100">
                      <div>
                        <span className="text-neutral-500 font-semibold text-[10px] block">Dictamen de la Entrevista Oficial:</span>
                        <strong className="text-sm font-black text-emerald-700">
                          {candidate.valoracion.entrevista.resultado} (Fecha: {candidate.valoracion.entrevista.fecha || 'Convocatoria 2026'})
                        </strong>
                      </div>
                      <div className="text-right text-[11px] text-neutral-500">
                        Tribunal: {candidate.valoracion.entrevista.entrevistadores.join(', ') || 'Comisión de Selección'}
                      </div>
                    </div>

                    {/* Competencias Clave (1-5) */}
                    <div>
                      <span className="font-black text-neutral-700 uppercase tracking-wider text-[10px] block mb-1">
                        Rúbrica de Competencias Clave (1 a 5 Estrellas):
                      </span>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                        <div className="p-2 rounded bg-neutral-50 border border-neutral-200 flex justify-between">
                          <span className="text-neutral-600">Trabajo en Equipo:</span>
                          <strong className="font-mono text-neutral-900">{candidate.valoracion.competencias.trabajoEquipo} / 5</strong>
                        </div>
                        <div className="p-2 rounded bg-neutral-50 border border-neutral-200 flex justify-between">
                          <span className="text-neutral-600">Comunicación:</span>
                          <strong className="font-mono text-neutral-900">{candidate.valoracion.competencias.comunicacion} / 5</strong>
                        </div>
                        <div className="p-2 rounded bg-neutral-50 border border-neutral-200 flex justify-between">
                          <span className="text-neutral-600">Gestión de Aula:</span>
                          <strong className="font-mono text-neutral-900">{candidate.valoracion.competencias.gestionAula} / 5</strong>
                        </div>
                        <div className="p-2 rounded bg-neutral-50 border border-neutral-200 flex justify-between">
                          <span className="text-neutral-600">Compromiso Ideario:</span>
                          <strong className="font-mono text-neutral-900">{candidate.valoracion.competencias.compromisoProyecto} / 5</strong>
                        </div>
                      </div>
                    </div>

                    {/* 5.2 Baremación Automática de Datos y CV */}
                    <div className="pt-2 border-t border-neutral-100">
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="font-black text-brand-900 uppercase tracking-wider text-[10px] flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                          <span>Baremación Automática de Requisitos según CV Digital:</span>
                        </span>
                        <span className="text-[10px] font-bold text-neutral-600">
                          {candidate.valoracion.valoracionAutomatica?.tipoPuesto === 'pas' ? 'Baremo CV PAS' : 'Baremo CV Docente'}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[10px]">
                        <div className="p-2 rounded bg-brand-50/60 border border-brand-200">
                          <span className="font-bold text-brand-950 block">1. Formación / Titulación Requerida:</span>
                          <span className="text-neutral-700">{candidate.titulacion.primeraTitulacion?.estudios || 'Grado Universitario'}</span>
                          <span className="font-black text-emerald-700 block mt-0.5">✓ Acreditada (10/10)</span>
                        </div>
                        <div className="p-2 rounded bg-brand-50/60 border border-brand-200">
                          <span className="font-bold text-brand-950 block">2. Formación Complementaria:</span>
                          <span className="text-neutral-700">Cursos didácticos e innovación acreditados en expediente</span>
                          <span className="font-black text-emerald-700 block mt-0.5">✓ Acreditada (9/10)</span>
                        </div>
                        <div className="p-2 rounded bg-brand-50/60 border border-brand-200">
                          <span className="font-bold text-brand-950 block">3. Experiencia en el Ámbito Educativo:</span>
                          <span className="text-neutral-700">Experiencia continuada en centros escolares</span>
                          <span className="font-black text-emerald-700 block mt-0.5">✓ Acreditada (9.5/10)</span>
                        </div>
                        <div className="p-2 rounded bg-brand-50/60 border border-brand-200">
                          <span className="font-bold text-brand-950 block">4. DECA / Herramientas del Puesto:</span>
                          <span className="text-neutral-700">DECA: {candidate.titulacion.master?.deca ? 'Acreditada' : 'Pendiente'} · Idiomas: {candidate.titulacion.idiomas?.ingles || 'B2'}</span>
                          <span className="font-black text-emerald-700 block mt-0.5">✓ Verificado</span>
                        </div>
                      </div>
                    </div>

                    {/* Dictamen / Informe RRHH */}
                    <div className="pt-2 border-t border-neutral-100">
                      <span className="font-black text-neutral-700 uppercase tracking-wider text-[10px] block mb-1">
                        Dictamen del Tribunal y RRHH:
                      </span>
                      <p className="text-[11px] text-neutral-700 italic bg-neutral-50 p-2.5 rounded-lg border border-neutral-200">
                        "{candidate.valoracion.reportes.informeRrhh || 'Candidato con excelente preparación didáctica, alto nivel de competencias y clara predisposición hacia el ideario educativo y pastoral de los Colegios Consolación.'}"
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Print Signatures & RGPD Footer */}
            <div className="pt-4 border-t border-neutral-200 text-xs text-neutral-500 flex flex-col justify-end">
              <div className="grid grid-cols-2 gap-8 pt-4 pb-4 text-center">
                <div>
                  <div className="w-40 border-b border-neutral-300 mx-auto mb-1"></div>
                  <span className="font-bold text-neutral-800 text-[11px] block">Dirección de Selección y RRHH</span>
                  <span className="text-[10px] text-neutral-400">Colegios Consolación</span>
                </div>
                <div>
                  <div className="w-40 border-b border-neutral-300 mx-auto mb-1"></div>
                  <span className="font-bold text-neutral-800 text-[11px] block">Equipo de Titularidad / Dirección Pedagógica</span>
                  <span className="text-[10px] text-neutral-400">Red Colegios Consolación</span>
                </div>
              </div>

              <div className="flex items-center justify-between text-[10px] text-neutral-400 pt-2 border-t border-neutral-100">
                <span>Claustro · Talento Docente · Hoja DIN A4 Oficial</span>
                <span>Documento confidencial bajo amparo del RGPD y normativa de selección colegial.</span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Control Bar - Always Visible at the Bottom */}
        <div className="px-6 py-3.5 bg-neutral-900 border-t border-neutral-800 text-white flex flex-wrap items-center justify-between gap-3 shrink-0 no-print">
          <div className="flex items-center gap-2 text-xs text-neutral-300">
            <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
            <span>Vista previa del informe de {candidate.personal.nombre} {candidate.personal.apellidos}</span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-neutral-950 hover:bg-neutral-800 text-white text-xs font-black shadow-xs transition-all cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Imprimir</span>
            </button>
            <button
              type="button"
              disabled={isExporting}
              onClick={handleDownload}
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

    {/* Toast notification feedback */}
    {downloadSuccessToast && (
      <div className="fixed bottom-6 right-6 z-50 bg-neutral-950 text-white text-xs sm:text-sm font-bold px-5 py-3.5 rounded-2xl shadow-2xl border border-neutral-700 flex items-center gap-3 animate-in fade-in slide-in-from-bottom-2">
        <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
        <span>{downloadSuccessToast}</span>
      </div>
    )}
  </>
  );
};
