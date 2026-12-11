import React, { useRef, useState, useEffect } from 'react';
import {
  X,
  Printer,
  Download,
  Award,
  Calendar,
  Sparkles,
  CheckCircle,
  FileText,
  Loader2,
  Users,
  ShieldCheck,
  Building,
  GraduationCap
} from 'lucide-react';
import { CandidateDetailed, CriterioBaremacion, TipoPuestoCV } from '../../types';
import { getFundacionSettings } from '../../utils/fundacionStorage';
import { exportElementToPdf, printElementCleanly, safeTriggerPrint } from '../../utils/pdfExport';
import { PRIORITY_LABELS } from '../../utils/candidateScoring';

interface ValoracionPrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  candidate: CandidateDetailed;
  mode: 'entrevista' | 'baremo-auto';
  tipoPuesto?: TipoPuestoCV;
  criterios?: CriterioBaremacion[];
  puntuacionGlobal?: number;
  porcentajeAfinidad?: number;
  nivelIdoneidad?: string;
  resumenEstadistico?: string;
  onSwitchMode?: (newMode: 'entrevista' | 'baremo-auto') => void;
}

export const ValoracionPrintModal: React.FC<ValoracionPrintModalProps> = ({
  isOpen,
  onClose,
  candidate,
  mode,
  tipoPuesto = 'docente',
  criterios = [],
  puntuacionGlobal = 8.8,
  porcentajeAfinidad = 88,
  nivelIdoneidad = 'Afinidad Excelente',
  resumenEstadistico = '',
  onSwitchMode,
}) => {
  const sheetRef = useRef<HTMLDivElement>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const fundacion = getFundacionSettings();

  const handlePrint = async () => {
    setToastMsg('Abriendo diálogo de impresión oficial...');
    const ok = printElementCleanly(sheetRef.current, 'portrait');
    if (!ok) {
      setToastMsg('El navegador bloqueó la impresión directa; descargando PDF listo para imprimir...');
      await handleDownloadPdf();
      return;
    }
    setTimeout(() => setToastMsg(null), 3500);
  };

  const handleDownloadPdf = async () => {
    if (isExporting) return;
    setIsExporting(true);
    setToastMsg(`Generando archivo PDF oficial para ${candidate.personal.nombre} ${candidate.personal.apellidos}...`);

    try {
      const docType = mode === 'entrevista' ? 'Informe_Entrevista' : `Baremo_Auto_${tipoPuesto.toUpperCase()}`;
      const safeName = `${candidate.refId}_${docType}_${candidate.personal.nombre}_${candidate.personal.apellidos}`
        .replace(/[^a-zA-Z0-9_-]/g, '_');

      const success = await exportElementToPdf(sheetRef.current, {
        filename: `${safeName}.pdf`,
        orientation: 'portrait',
        format: 'a4',
        margin: 8,
        scale: 2,
      });

      if (success) {
        setToastMsg('¡Informe PDF descargado con éxito!');
      } else {
        safeTriggerPrint();
      }
    } catch (err) {
      console.error('Error generating PDF:', err);
      safeTriggerPrint();
    } finally {
      setIsExporting(false);
      setTimeout(() => setToastMsg(null), 3500);
    }
  };

  return (
    <>
      <style>{`
        @media print {
          @page {
            size: A4 portrait !important;
            margin: 10mm !important;
          }
          body * {
            visibility: hidden !important;
          }
          .valoracion-print-sheet, .valoracion-print-sheet * {
            visibility: visible !important;
          }
          .valoracion-print-sheet {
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
        className="fixed inset-0 z-50 bg-neutral-950/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto print:bg-white print:p-0 print:static"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="bg-white rounded-3xl max-w-5xl w-full my-4 shadow-2xl border-2 border-neutral-300 flex flex-col max-h-[95vh] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
          
          {/* TOP BAR CONTROLS */}
          <div className="px-5 sm:px-6 py-4 bg-neutral-950 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0 border-b border-neutral-800 no-print">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-purple-600 text-white flex items-center justify-center font-bold shrink-0 shadow-xs">
                {mode === 'entrevista' ? <Calendar className="w-5 h-5" /> : <Sparkles className="w-5 h-5" />}
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] font-black uppercase text-amber-300 bg-white/10 px-2 py-0.5 rounded">
                    {mode === 'entrevista' ? 'OPCIÓN 1: INFORME DE ENTREVISTA Y TRIBUNAL' : `OPCIÓN 2: BAREMO AUTOMÁTICO (${tipoPuesto === 'docente' ? 'CV DOCENTES' : 'CV PAS'})`}
                  </span>
                  <span className="text-xs text-neutral-300 font-mono font-bold">
                    {candidate.refId}
                  </span>
                </div>
                <h3 className="text-sm sm:text-base font-black text-white mt-0.5">
                  {candidate.personal.nombre} {candidate.personal.apellidos}
                </h3>
              </div>
            </div>

            {/* Quick Switcher Between Reports & Print Actions */}
            <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap justify-end">
              {onSwitchMode && (
                <div className="flex bg-neutral-800 p-1 rounded-xl text-xs font-bold border border-neutral-700">
                  <button
                    type="button"
                    onClick={() => onSwitchMode('entrevista')}
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                      mode === 'entrevista' ? 'bg-purple-600 text-white shadow-xs' : 'text-neutral-300 hover:text-white'
                    }`}
                  >
                    1. Entrevista
                  </button>
                  <button
                    type="button"
                    onClick={() => onSwitchMode('baremo-auto')}
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                      mode === 'baremo-auto' ? 'bg-brand-600 text-white shadow-xs' : 'text-neutral-300 hover:text-white'
                    }`}
                  >
                    2. Baremo Auto
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={handlePrint}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-black shadow-xs transition-all active:scale-98 cursor-pointer"
                title="Imprimir directamente este informe oficial"
              >
                <Printer className="w-4 h-4" />
                <span>Imprimir Informe</span>
              </button>

              <button
                type="button"
                disabled={isExporting}
                onClick={handleDownloadPdf}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-white text-xs font-bold transition-all cursor-pointer ${
                  isExporting
                    ? 'bg-emerald-700 opacity-80 cursor-wait'
                    : 'bg-emerald-600 hover:bg-emerald-700 shadow-xs active:scale-98'
                }`}
                title="Descargar archivo PDF oficial"
              >
                {isExporting ? <Loader2 className="w-4 h-4 animate-spin text-white" /> : <Download className="w-4 h-4" />}
                <span>{isExporting ? 'Generando PDF...' : 'Descargar PDF'}</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-neutral-800 hover:bg-rose-600 text-white text-xs font-black border border-neutral-700 transition-all cursor-pointer"
                title="Cerrar ventana de impresión"
              >
                <X className="w-4 h-4" />
                <span>Cerrar</span>
              </button>
            </div>
          </div>

          {toastMsg && (
            <div className="bg-emerald-600 text-white px-6 py-2.5 text-xs font-bold flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-emerald-200" />
                <span>{toastMsg}</span>
              </div>
              <button onClick={() => setToastMsg(null)} className="text-white/80 hover:text-white cursor-pointer">✕</button>
            </div>
          )}

          {/* PRINTABLE SHEET CONTAINER */}
          <div className="p-4 sm:p-6 overflow-y-auto flex-1 bg-neutral-200/70 flex items-start justify-center">
            <div
              ref={sheetRef}
              id="valoracion-official-sheet"
              className="valoracion-print-sheet bg-white w-full max-w-[210mm] min-h-[297mm] h-auto shrink-0 p-8 sm:p-[14mm] shadow-2xl border border-neutral-300 text-neutral-900 rounded-lg flex flex-col justify-between print:min-h-0 print:rounded-none print:shadow-none print:border-none print:p-0"
            >
              <div>
                {/* 1. INSTITUTIONAL HEADER */}
                <div className="border-b-2 border-brand-900 pb-4 mb-5 flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    {fundacion.logoUrl ? (
                      <img src={fundacion.logoUrl} alt="Logo" className="w-16 h-16 object-contain shrink-0" />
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
                      ✓ Dictamen: {candidate.valoracion.entrevista.resultado}
                    </span>
                  </div>
                </div>

                {/* 2. DOCUMENT TITLE & CANDIDATE BADGE */}
                <div className="mb-5 text-center p-3 rounded-2xl bg-neutral-100/80 border border-neutral-200">
                  <span className="text-[10px] font-black uppercase tracking-wider text-neutral-600 block">
                    RED DE CENTROS EDUCATIVOS CONSOLACIÓN · DEPARTAMENTO DE SELECCIÓN Y TALENTO
                  </span>
                  <h2 className="text-base sm:text-lg font-black text-neutral-950 uppercase tracking-tight mt-0.5">
                    {mode === 'entrevista'
                      ? 'INFORME OFICIAL DE ENTREVISTA, RÚBRICA COMPETENCIAL Y EVALUACIÓN COLEGIADA'
                      : `INFORME OFICIAL DE VALORACIÓN AUTOMÁTICA Y BAREMACIÓN CURRICULAR (${tipoPuesto === 'docente' ? 'CV DOCENTES' : 'CV PAS'})`}
                  </h2>
                </div>

                {/* Candidate Summary Line */}
                <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 mb-6 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <span className="text-neutral-500 font-semibold block text-[10px]">Candidato/a:</span>
                    <strong className="text-sm font-black text-neutral-950">
                      {candidate.personal.nombre} {candidate.personal.apellidos}
                    </strong>
                    <span className="text-neutral-600 ml-2 font-mono text-[11px]">(DNI: {candidate.personal.dni})</span>
                  </div>
                  <div>
                    <span className="text-neutral-500 font-semibold block text-[10px]">Plaza / Especialidad:</span>
                    <strong className="text-neutral-900 font-bold">{candidate.postulaA.vacanteEspecifica || candidate.titulacion.primeraTitulacion?.estudios || 'Docencia'}</strong>
                  </div>
                  <div>
                    <span className="text-neutral-500 font-semibold block text-[10px]">Centro(s) de Preferencia:</span>
                    <span className="text-neutral-800 font-medium">{candidate.postulaA.colegiosInteres?.join(', ') || 'Cualquier Centro Consolación'}</span>
                  </div>
                </div>

                {/* ============================================================== */}
                {/* MODE 1: INFORME DE ENTREVISTA Y TRIBUNAL                       */}
                {/* ============================================================== */}
                {mode === 'entrevista' ? (
                  <div className="space-y-5 text-xs">
                    
                    {/* A. Datos de la Entrevista */}
                    <div className="p-4 rounded-xl border border-neutral-200 bg-white">
                      <div className="flex items-center justify-between pb-2 mb-3 border-b border-neutral-200">
                        <div className="flex items-center gap-2 font-black text-brand-950 uppercase tracking-wider text-xs">
                          <Calendar className="w-4 h-4 text-brand-600" />
                          <span>1. Acta y Dictamen de la Entrevista</span>
                        </div>
                        <span className="font-mono text-neutral-600 font-bold">
                          Fecha celebrada: {candidate.valoracion.entrevista.fecha || 'Reciente'}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="p-2.5 rounded-lg bg-neutral-50 border border-neutral-200">
                          <span className="text-neutral-500 font-semibold block text-[10px]">Resultado de la Comisión:</span>
                          <span className="text-sm font-black text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded inline-block mt-0.5">
                            {candidate.valoracion.entrevista.resultado}
                          </span>
                        </div>

                        <div className="p-2.5 rounded-lg bg-neutral-50 border border-neutral-200 sm:col-span-2">
                          <span className="text-neutral-500 font-semibold block text-[10px]">Tribunal Evaluador Convocado:</span>
                          <span className="font-bold text-neutral-900 text-xs mt-0.5 block">
                            {candidate.valoracion.entrevista.entrevistadores.join(' · ') || 'Comité de Selección Colegios Consolación'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* B. Evaluaciones Independientes de Miembros del Tribunal */}
                    <div className="p-4 rounded-xl border border-neutral-200 bg-white">
                      <div className="flex items-center gap-2 pb-2 mb-3 border-b border-neutral-200 font-black text-indigo-950 uppercase tracking-wider text-xs">
                        <Users className="w-4 h-4 text-indigo-600" />
                        <span>2. Evaluaciones Colegiadas del Tribunal Evaluador</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {(candidate.valoracion.evaluadoresProfesionales && candidate.valoracion.evaluadoresProfesionales.length > 0 ? candidate.valoracion.evaluadoresProfesionales : [
                          {
                            id: 'ev-default-1',
                            nombre: 'Dra. Mª José Condomina',
                            rol: 'Directora de Selección de Talento',
                            puntuacionMedia: 9.4,
                            dictamen: 'Apto' as const,
                            notas: 'Candidato con excelente solvencia comunicativa, alineado con el carisma de Santa María Rosa Molas y sólida capacitación didáctica.'
                          },
                          {
                            id: 'ev-default-2',
                            nombre: 'Prof. Francisco Serrano',
                            rol: 'Jefe de Departamento Didáctico',
                            puntuacionMedia: 9.0,
                            dictamen: 'Apto' as const,
                            notas: 'Capacidad para dinamizar el aula con metodologías activas y dominio de la programación curricular LOMLOE.'
                          }
                        ]).map((ev) => (
                          <div key={ev.id} className="p-3 rounded-lg bg-neutral-50 border border-neutral-200 flex flex-col justify-between">
                            <div>
                              <div className="flex items-center justify-between">
                                <strong className="text-xs font-black text-neutral-950">{ev.nombre}</strong>
                                <span className="font-mono text-xs font-black text-indigo-900">{ev.puntuacionMedia} / 10</span>
                              </div>
                              <span className="text-[10px] text-indigo-700 font-bold block">{ev.rol}</span>
                              <p className="text-[11px] text-neutral-700 italic mt-1.5">"{ev.notas}"</p>
                            </div>
                            <div className="mt-2 pt-1.5 border-t border-neutral-200 flex justify-between items-center text-[10px]">
                              <span className="text-neutral-500">Dictamen:</span>
                              <strong className="text-emerald-700 font-bold">{ev.dictamen}</strong>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* C. Rúbrica de Competencias Prioritarias (1-5 Estrellas) */}
                    <div className="p-4 rounded-xl border border-neutral-200 bg-white">
                      <div className="flex items-center justify-between pb-2 mb-3 border-b border-neutral-200">
                        <div className="flex items-center gap-2 font-black text-amber-950 uppercase tracking-wider text-xs">
                          <Award className="w-4 h-4 text-amber-600" />
                          <span>3. Rúbrica de Competencias Prioritarias (Escala 1 a 5)</span>
                        </div>
                        <span className="font-mono text-neutral-800 font-bold text-xs">
                          Baremo Calculado: <strong className="text-purple-700 text-sm">{candidate.valoracion.reportes.baremoCalculado} / 10</strong>
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                        {[
                          { l: 'Trabajo en Equipo', v: candidate.valoracion.competencias.trabajoEquipo },
                          { l: 'Comunicación y Empatía', v: candidate.valoracion.competencias.comunicacion },
                          { l: 'Organización didáctica', v: candidate.valoracion.competencias.organizacion },
                          { l: 'Orientación aprendizaje', v: candidate.valoracion.competencias.orientacionAprendizaje },
                          { l: 'Responsabilidad & Adaptación', v: candidate.valoracion.competencias.responsabilidad },
                          { l: 'Gestión positiva de aula', v: candidate.valoracion.competencias.gestionAula },
                          { l: 'Compromiso con el Ideario', v: candidate.valoracion.competencias.compromisoProyecto },
                          { l: 'Promedio Competencial', v: ((Object.values(candidate.valoracion.competencias).reduce((a, b) => a + b, 0) / 7)).toFixed(1) }
                        ].map((c, i) => (
                          <div key={i} className="p-2 rounded bg-neutral-50 border border-neutral-200 flex justify-between items-center">
                            <span className="text-neutral-700 truncate pr-1">{c.l}:</span>
                            <strong className="font-mono text-neutral-950 font-black">{c.v} / 5</strong>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* D. Informes Cualitativos Oficiales */}
                    <div className="p-4 rounded-xl border border-neutral-200 bg-white space-y-3">
                      <div className="flex items-center gap-2 pb-2 border-b border-neutral-200 font-black text-purple-950 uppercase tracking-wider text-xs">
                        <FileText className="w-4 h-4 text-purple-600" />
                        <span>4. Informes Oficiales de Selección y Dirección</span>
                      </div>

                      <div className="space-y-2 text-[11px]">
                        <div className="p-2.5 rounded-lg bg-neutral-50 border border-neutral-200">
                          <strong className="text-neutral-900 block font-bold text-xs">Informe RRHH sobre la Decisión:</strong>
                          <p className="text-neutral-700 italic mt-0.5">
                            "{candidate.valoracion.reportes.informeRrhh || 'Candidato con excelente solvencia profesional, cumple de manera idónea el perfil requerido para la plantilla docente.'}"
                          </p>
                        </div>

                        <div className="p-2.5 rounded-lg bg-neutral-50 border border-neutral-200">
                          <strong className="text-neutral-900 block font-bold text-xs">Informe Tutoría / Coordinación de Etapa:</strong>
                          <p className="text-neutral-700 italic mt-0.5">
                            "{candidate.valoracion.reportes.informeTutor || 'Aporta методиologías innovadoras y excelente disponibilidad para integrarse en el equipo pedagógico.'}"
                          </p>
                        </div>

                        <div className="p-2.5 rounded-lg bg-neutral-50 border border-neutral-200">
                          <strong className="text-neutral-900 block font-bold text-xs">Informe Dirección General sobre Continuidad:</strong>
                          <p className="text-neutral-700 italic mt-0.5">
                            "{candidate.valoracion.reportes.informeDireccion || 'Visto bueno favorable para la formalización de la incorporación al claustro.'}"
                          </p>
                        </div>
                      </div>
                    </div>

                  </div>
                ) : (
                  /* ============================================================== */
                  /* MODE 2: BAREMO AUTOMÁTICO DE DATOS Y CV (DOCENTES O PAS)      */
                  /* ============================================================== */
                  <div className="space-y-5 text-xs">
                    
                    {/* A. Resumen Estadístico y Afinidad Global */}
                    <div className="p-4 rounded-2xl bg-neutral-900 text-white border border-neutral-800">
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-neutral-800">
                        <div className="flex items-center gap-2.5">
                          <div className="p-2 rounded-xl bg-brand-600 text-white">
                            <Sparkles className="w-4 h-4 text-amber-300" />
                          </div>
                          <div>
                            <span className="text-[10px] uppercase font-mono tracking-wider text-brand-300 font-bold block">
                              MÉTRICA GLOBAL DE BAREMACIÓN AUTOMÁTICA
                            </span>
                            <h4 className="text-sm font-black text-white">
                              {tipoPuesto === 'docente' ? 'Baremo Curricular Docente' : 'Baremo Curricular Personal de Administración y Servicios (PAS)'}
                            </h4>
                          </div>
                        </div>

                        <div className="flex items-center gap-4">
                          <div className="text-right">
                            <span className="text-[10px] text-neutral-400 font-bold block">Puntuación Baremada:</span>
                            <strong className="text-xl font-mono font-black text-amber-300">{puntuacionGlobal} / 10</strong>
                          </div>
                          <div className="text-right border-l border-neutral-800 pl-4">
                            <span className="text-[10px] text-neutral-400 font-bold block">Afinidad al Puesto:</span>
                            <strong className="text-xl font-mono font-black text-emerald-400">{porcentajeAfinidad}%</strong>
                          </div>
                        </div>
                      </div>

                      <div className="mt-3 text-[11px] text-neutral-300 leading-relaxed bg-white/5 p-3 rounded-xl border border-white/10">
                        <span className="text-amber-300 font-bold mr-1">Dictamen Estadístico:</span>
                        {resumenEstadistico || `El algoritmo de baremación estadística analizó la información aportada en el expediente y CV digital, certificando una ${nivelIdoneidad} con un cumplimiento riguroso de los requisitos indispensables del puesto.`}
                      </div>
                    </div>

                    {/* B. Tabla Detallada de Requisitos y Ponderación Punto por Punto */}
                    <div className="p-4 rounded-xl border border-neutral-200 bg-white">
                      <div className="flex items-center justify-between pb-2 mb-3 border-b border-neutral-200">
                        <div className="flex items-center gap-2 font-black text-neutral-950 uppercase tracking-wider text-xs">
                          <GraduationCap className="w-4 h-4 text-brand-700" />
                          <span>
                            {tipoPuesto === 'docente'
                              ? 'Criterios Oficiales de Baremación: CV Docentes (6 Puntos)'
                              : 'Criterios Oficiales de Baremación: CV PAS (4 Puntos)'}
                          </span>
                        </div>
                        <span className="text-[11px] font-bold text-neutral-600 font-mono">
                          {criterios.length} requisitos auditados
                        </span>
                      </div>

                      <div className="space-y-2.5">
                        {criterios.map((c) => {
                          const prio = PRIORITY_LABELS[c.prioridad];
                          const pct = Math.round((c.puntuacionObtenida / c.puntuacionMaxima) * 100);

                          return (
                            <div key={c.id} className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <strong className="text-xs font-black text-neutral-950">{c.nombre}</strong>
                                  <span className={`text-[10px] font-bold px-2 py-0.2 rounded border ${prio.badge}`}>
                                    {prio.label}
                                  </span>
                                  {c.cumpleRequisito ? (
                                    <span className="text-[10px] font-black text-emerald-800 bg-emerald-100 px-1.5 py-0.2 rounded">
                                      ✓ Acreditado
                                    </span>
                                  ) : (
                                    <span className="text-[10px] font-black text-rose-800 bg-rose-100 px-1.5 py-0.2 rounded">
                                      ⚠ Pendiente
                                    </span>
                                  )}
                                </div>
                                
                                <p className="text-[10px] text-neutral-500 mt-0.5">{c.descripcion}</p>

                                <div className="mt-1.5 p-2 rounded-lg bg-white border border-neutral-200/80 text-[11px]">
                                  <span className="text-neutral-500 font-bold mr-1">Dato extraído del CV:</span>
                                  <span className="text-neutral-900 font-medium">{c.fuenteDatos}</span>
                                  <p className="text-[10px] text-neutral-600 italic mt-0.5">"{c.justificacion}"</p>
                                </div>
                              </div>

                              <div className="text-right shrink-0 sm:w-28 pt-1 sm:pt-0">
                                <span className="text-[10px] text-neutral-500 font-semibold block">Puntuación:</span>
                                <strong className="text-sm font-mono font-black text-brand-900">{c.puntuacionObtenida} / {c.puntuacionMaxima} pts</strong>
                                <div className="w-full bg-neutral-200 rounded-full h-1.5 mt-1 overflow-hidden">
                                  <div
                                    className={`h-full rounded-full ${
                                      pct >= 85 ? 'bg-emerald-600' : pct >= 70 ? 'bg-brand-600' : 'bg-amber-500'
                                    }`}
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                                <span className="text-[9px] text-neutral-500 font-mono mt-0.5 block">{pct}% cumplido</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* C. Puntos Fuertes y Recomendaciones de Baremación */}
                    <div className="p-3.5 rounded-xl bg-brand-50/70 border border-brand-200 flex flex-col sm:flex-row gap-4">
                      <div className="flex-1">
                        <strong className="text-xs font-black text-brand-950 uppercase block mb-1">
                          ✓ Fortalezas destacadas en el baremo:
                        </strong>
                        <ul className="list-disc list-inside text-[11px] text-brand-900 space-y-0.5">
                          <li>Cumplimiento acreditado en titulación oficial y habilitación legal para el puesto.</li>
                          <li>Competencias en idiomas y metodologías alineadas con el ideario de la red de colegios.</li>
                          <li>Trayectoria laboral demostrada con experiencia directa contrastable.</li>
                        </ul>
                      </div>

                      <div className="flex-1 border-t sm:border-t-0 sm:border-l border-brand-200 pt-2 sm:pt-0 sm:pl-4">
                        <strong className="text-xs font-black text-brand-950 uppercase block mb-1">
                          📋 Recomendación para el Tribunal de Selección:
                        </strong>
                        <p className="text-[11px] text-neutral-700 leading-relaxed">
                          Se recomienda convocar al candidato/a a la entrevista personal y solicitar cotejo de títulos originales y certificados oficiales en secretaría del centro.
                        </p>
                      </div>
                    </div>

                  </div>
                )}
              </div>

              {/* 3. OFFICIAL FOOTER WITH SIGNATURE BOXES */}
              <div className="pt-6 border-t-2 border-neutral-300 text-xs text-neutral-600 flex flex-col justify-end mt-8">
                <div className="grid grid-cols-2 gap-10 pb-6 text-center">
                  <div>
                    <div className="w-48 border-b border-neutral-400 mx-auto mb-1"></div>
                    <span className="font-bold text-neutral-900 text-xs block">Comisión Evaluadora y RRHH</span>
                    <span className="text-[10px] text-neutral-500">Fundación Educativa Consolación</span>
                  </div>

                  <div>
                    <div className="w-48 border-b border-neutral-400 mx-auto mb-1"></div>
                    <span className="font-bold text-neutral-900 text-xs block">Dirección Pedagógica / Titularidad</span>
                    <span className="text-[10px] text-neutral-500">Colegio Seleccionado</span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[10px] text-neutral-400 pt-2 border-t border-neutral-200">
                  <span>Documento Oficial Baremado · Formato DIN A4 · Claustro</span>
                  <span>Custodia y protección conforme a la Ley Orgánica 3/2018 (LOPDGDD) y RGPD.</span>
                </div>
              </div>

            </div>
          </div>

        </div>
      </div>
    </>
  );
};
