import React, { useState, useRef } from 'react';
import {
  X,
  Printer,
  Download,
  CheckSquare,
  Square,
  Sparkles,
  SlidersHorizontal,
  Table,
  CheckCircle,
  FileSpreadsheet,
  GraduationCap,
  Users,
  Award,
  Layers,
  Loader2
} from 'lucide-react';
import { CandidateReportRow } from '../../data/reportsMock';
import { ThemeConfig } from '../../types';
import { getFundacionSettings } from '../../utils/fundacionStorage';
import { exportElementToPdf, printElementCleanly, safeTriggerPrint } from '../../utils/pdfExport';
import { ConsolacionEmblem } from '../ConsolacionEmblem';

export interface FieldDefinition {
  id: keyof CandidateReportRow | 'ciudadProvincia';
  label: string;
  category: 'identificacion' | 'titulacion' | 'destino' | 'evaluacion';
  defaultSelected: boolean;
  minWidth?: string;
  render?: (cand: CandidateReportRow) => React.ReactNode;
  toCsv?: (cand: CandidateReportRow) => string;
}

export const AVAILABLE_FIELDS: FieldDefinition[] = [
  {
    id: 'refId',
    label: 'Ref.',
    category: 'identificacion',
    defaultSelected: true,
    minWidth: '70px',
    render: (c) => <span className="font-mono font-bold text-neutral-800 text-[10px]">{c.refId}</span>,
    toCsv: (c) => c.refId
  },
  {
    id: 'nombre',
    label: 'Aspirante',
    category: 'identificacion',
    defaultSelected: true,
    minWidth: '130px',
    render: (c) => <span className="font-bold text-neutral-950 text-[11px] leading-tight block">{c.nombre}</span>,
    toCsv: (c) => c.nombre
  },
  {
    id: 'dni',
    label: 'DNI',
    category: 'identificacion',
    defaultSelected: true,
    minWidth: '80px',
    render: (c) => <span className="font-mono text-[10px] text-neutral-600">{c.dni}</span>,
    toCsv: (c) => c.dni
  },
  {
    id: 'telefono',
    label: 'Teléfono',
    category: 'identificacion',
    defaultSelected: false,
    minWidth: '95px',
    render: (c) => <span className="font-mono text-[10px] text-neutral-700">{c.telefono}</span>,
    toCsv: (c) => c.telefono
  },
  {
    id: 'email',
    label: 'Email',
    category: 'identificacion',
    defaultSelected: false,
    minWidth: '130px',
    render: (c) => <span className="text-[10px] text-neutral-700 truncate block max-w-[130px]">{c.email}</span>,
    toCsv: (c) => c.email
  },
  {
    id: 'titulacionPrincipal',
    label: 'Titulación Principal',
    category: 'titulacion',
    defaultSelected: true,
    minWidth: '135px',
    render: (c) => <span className="text-[10px] font-medium text-neutral-900 leading-tight block">{c.titulacionPrincipal}</span>,
    toCsv: (c) => c.titulacionPrincipal
  },
  {
    id: 'masterDocente',
    label: 'Máster Prof.',
    category: 'titulacion',
    defaultSelected: true,
    minWidth: '75px',
    render: (c) => (
      <span
        className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
          c.masterDocente ? 'bg-emerald-100 text-emerald-800' : 'bg-neutral-100 text-neutral-600'
        }`}
      >
        {c.masterDocente ? 'Sí' : 'No'}
      </span>
    ),
    toCsv: (c) => (c.masterDocente ? 'Sí' : 'No')
  },
  {
    id: 'deca',
    label: 'DECA',
    category: 'titulacion',
    defaultSelected: true,
    minWidth: '65px',
    render: (c) => (
      <span
        className={`px-1.5 py-0.5 rounded text-[9px] font-black ${
          c.deca ? 'bg-purple-100 text-purple-900 border border-purple-200' : 'bg-neutral-100 text-neutral-600'
        }`}
      >
        {c.deca ? 'Sí' : 'No'}
      </span>
    ),
    toCsv: (c) => (c.deca ? 'Sí' : 'No')
  },
  {
    id: 'idiomas',
    label: 'Idiomas',
    category: 'titulacion',
    defaultSelected: true,
    minWidth: '105px',
    render: (c) => (
      <div className="flex flex-wrap gap-0.5">
        {c.idiomas.map((i) => (
          <span key={i} className="px-1 py-0.2 rounded text-[9px] font-bold bg-brand-50 text-brand-800 border border-brand-200">
            {i}
          </span>
        ))}
      </div>
    ),
    toCsv: (c) => c.idiomas.join('; ')
  },
  {
    id: 'etapaLabel',
    label: 'Etapa',
    category: 'destino',
    defaultSelected: true,
    minWidth: '85px',
    render: (c) => <span className="text-[10px] font-black text-brand-900">{c.etapaLabel}</span>,
    toCsv: (c) => c.etapaLabel
  },
  {
    id: 'asignatura',
    label: 'Especialidad',
    category: 'destino',
    defaultSelected: true,
    minWidth: '115px',
    render: (c) => <span className="text-[10px] font-semibold text-neutral-900 leading-tight block">{c.asignatura}</span>,
    toCsv: (c) => c.asignatura
  },
  {
    id: 'colegioPreferente',
    label: 'Colegio Preferente',
    category: 'destino',
    defaultSelected: true,
    minWidth: '125px',
    render: (c) => <span className="text-[10px] text-neutral-700 leading-tight block">{c.colegioPreferente.split('(')[0]}</span>,
    toCsv: (c) => c.colegioPreferente
  },
  {
    id: 'experienciaAnios',
    label: 'Exp.',
    category: 'evaluacion',
    defaultSelected: false,
    minWidth: '65px',
    render: (c) => <span className="text-[10px] font-mono text-neutral-800">{c.experienciaAnios} a.</span>,
    toCsv: (c) => `${c.experienciaAnios} años`
  },
  {
    id: 'puntuacion',
    label: 'Baremo',
    category: 'evaluacion',
    defaultSelected: true,
    minWidth: '65px',
    render: (c) => (
      <span className="font-mono font-black text-[10px] text-brand-900 bg-brand-50 px-1.5 py-0.5 rounded border border-brand-200">
        {c.puntuacion}★
      </span>
    ),
    toCsv: (c) => String(c.puntuacion)
  },
  {
    id: 'estado',
    label: 'Estado',
    category: 'evaluacion',
    defaultSelected: true,
    minWidth: '85px',
    render: (c) => (
      <span className="text-[10px] font-bold text-neutral-900 block leading-tight">
        {c.estado}
      </span>
    ),
    toCsv: (c) => c.estado
  },
  {
    id: 'fechaInscripcion',
    label: 'F. Inscripción',
    category: 'evaluacion',
    defaultSelected: false,
    minWidth: '85px',
    render: (c) => <span className="font-mono text-[9px] text-neutral-600">{c.fechaInscripcion}</span>,
    toCsv: (c) => c.fechaInscripcion
  }
];

interface CustomHorizontalPrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  candidates: CandidateReportRow[];
  theme: ThemeConfig;
}

export const CustomHorizontalPrintModal: React.FC<CustomHorizontalPrintModalProps> = ({
  isOpen,
  onClose,
  candidates,
  theme,
}) => {
  const sheetRef = useRef<HTMLDivElement>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [selectedFieldIds, setSelectedFieldIds] = useState<string[]>([
    'refId',
    'nombre',
    'dni',
    'titulacionPrincipal',
    'deca',
    'idiomas',
    'etapaLabel',
    'asignatura',
    'colegioPreferente',
    'puntuacion',
    'estado'
  ]);
  const [downloadToast, setDownloadToast] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleToggleField = (id: string) => {
    if (selectedFieldIds.includes(id)) {
      if (selectedFieldIds.length === 1) return;
      setSelectedFieldIds(selectedFieldIds.filter((f) => f !== id));
    } else {
      setSelectedFieldIds([...selectedFieldIds, id]);
    }
  };

  const handleSelectAll = () => {
    setSelectedFieldIds(AVAILABLE_FIELDS.map((f) => f.id));
  };

  const handlePresetEssentials = () => {
    setSelectedFieldIds(['refId', 'nombre', 'etapaLabel', 'asignatura', 'colegioPreferente', 'puntuacion', 'estado']);
  };

  const handlePresetAcademic = () => {
    setSelectedFieldIds(['refId', 'nombre', 'titulacionPrincipal', 'masterDocente', 'deca', 'idiomas', 'experienciaAnios', 'puntuacion']);
  };

  const handlePresetContact = () => {
    setSelectedFieldIds(['refId', 'nombre', 'dni', 'telefono', 'email', 'colegioPreferente', 'estado']);
  };

  const handlePrintLandscape = async () => {
    setDownloadToast('Abriendo diálogo de impresión apaisada (Landscape A4)...');
    const ok = printElementCleanly(sheetRef.current, 'landscape');
    if (!ok) {
      setDownloadToast('El navegador bloqueó la impresión directa; descargando PDF horizontal para imprimir...');
      await handleDownloadPdf();
      return;
    }
    setTimeout(() => setDownloadToast(null), 4000);
  };

  const handleDownloadPdf = async () => {
    if (isExporting) return;
    setIsExporting(true);
    setDownloadToast('Generando y descargando documento PDF oficial en orientación horizontal (A4 Landscape)...');

    try {
      const success = await exportElementToPdf(sheetRef.current, {
        filename: `claustro_candidatos_horizontal_${new Date().toISOString().split('T')[0]}.pdf`,
        orientation: 'landscape',
        format: 'a4',
        margin: [6, 8, 6, 8],
        scale: 2
      });

      if (success) {
        setDownloadToast('¡PDF horizontal descargado correctamente en su equipo!');
      } else {
        setDownloadToast('Iniciando ventana de guardado...');
        safeTriggerPrint();
      }
    } catch (err) {
      console.error('Error generating landscape PDF:', err);
      setDownloadToast('Generando a través del cuadro del navegador...');
      safeTriggerPrint();
    } finally {
      setIsExporting(false);
      setTimeout(() => setDownloadToast(null), 4000);
    }
  };

  const handleExportCustomCsv = () => {
    const activeDefs = AVAILABLE_FIELDS.filter((f) => selectedFieldIds.includes(f.id));
    const header = activeDefs.map((f) => `"${f.label}"`).join(',');
    const rows = candidates.map((cand) =>
      activeDefs.map((f) => `"${f.toCsv ? f.toCsv(cand) : String((cand as any)[f.id] || '')}"`).join(',')
    );
    const csvContent = '\uFEFF' + [header, ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `claustro_listado_horizontal_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);

    setDownloadToast(`Listado exportado en CSV con ${selectedFieldIds.length} columnas personalizadas.`);
    setTimeout(() => setDownloadToast(null), 3500);
  };

  const activeFields = AVAILABLE_FIELDS.filter((f) => selectedFieldIds.includes(f.id));
  const fundacion = getFundacionSettings();

  return (
    <>
      {/* Robust Print CSS: Hides everything except the landscape print sheet */}
      <style>{`
        @media print {
          @page {
            size: A4 landscape !important;
            margin: 8mm 10mm !important;
          }
          body * {
            visibility: hidden !important;
          }
          .horizontal-print-sheet, .horizontal-print-sheet * {
            visibility: visible !important;
          }
          .horizontal-print-sheet {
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

      <div className="fixed inset-0 z-50 bg-neutral-950/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto print:bg-white print:p-0 print:static">
        <div className="bg-white rounded-3xl max-w-6xl w-full my-4 shadow-2xl border-2 border-neutral-300 animate-in fade-in zoom-in-95 duration-200 max-h-[95vh] flex flex-col overflow-hidden">
          
          {/* Top Bar Header */}
          <div className="px-6 py-4 bg-neutral-900 text-white flex flex-wrap items-center justify-between gap-3 shrink-0 no-print">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-purple-600 text-white flex items-center justify-center shadow-xs">
                <SlidersHorizontal className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-black uppercase tracking-wider text-amber-300 bg-white/10 px-2 py-0.5 rounded-md">
                    ORIENTACIÓN HORIZONTAL (LANDSCAPE)
                  </span>
                  <span className="text-xs text-neutral-300 font-semibold">
                    {candidates.length} aspirantes seleccionados
                  </span>
                </div>
                <h3 className="text-lg font-black text-white mt-0.5">
                  Imprimir Listado por Campos Específicos
                </h3>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={isExporting}
                onClick={handleDownloadPdf}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-white text-xs font-black transition-all cursor-pointer shadow-xs active:scale-98 ${
                  isExporting ? 'bg-emerald-700 opacity-80 cursor-wait' : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
                title="Generar y descargar PDF oficial en horizontal"
              >
                {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                <span>{isExporting ? 'Generando PDF...' : 'Descargar PDF'}</span>
              </button>

              <button
                type="button"
                onClick={handleExportCustomCsv}
                className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-black transition-all cursor-pointer shadow-xs active:scale-98"
                title="Descargar solo las columnas seleccionadas en formato CSV"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-300" />
                <span>Exportar CSV</span>
              </button>

              <button
                type="button"
                onClick={handlePrintLandscape}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-black transition-all shadow-xs cursor-pointer active:scale-98"
                title="Lanzar diálogo de impresión de Windows/Mac en orientación apaisada"
              >
                <Printer className="w-4 h-4" />
                <span>🖨️ Imprimir</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center text-sm font-bold cursor-pointer"
                title="Cerrar modal"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Configurator Controls: Field Selector */}
          <div className="p-4 sm:p-5 bg-neutral-50 border-b border-neutral-200 shrink-0 no-print space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-black uppercase tracking-wider text-neutral-700 font-mono">
                  Campos a incluir en la tabla horizontal:
                </span>
                <span className="text-xs font-black text-purple-700 bg-purple-100 px-2 py-0.5 rounded-full border border-purple-200">
                  {selectedFieldIds.length} de {AVAILABLE_FIELDS.length} seleccionados
                </span>
              </div>

              {/* Presets */}
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-neutral-400 font-bold mr-1">Vistas rápidas:</span>
                <button
                  type="button"
                  onClick={handlePresetEssentials}
                  className="px-2.5 py-1 rounded-lg bg-white border border-neutral-300 hover:bg-neutral-100 text-neutral-800 font-bold transition-colors cursor-pointer"
                >
                  Esenciales
                </button>
                <button
                  type="button"
                  onClick={handlePresetAcademic}
                  className="px-2.5 py-1 rounded-lg bg-white border border-neutral-300 hover:bg-neutral-100 text-neutral-800 font-bold transition-colors cursor-pointer"
                >
                  Académico & DECA
                </button>
                <button
                  type="button"
                  onClick={handlePresetContact}
                  className="px-2.5 py-1 rounded-lg bg-white border border-neutral-300 hover:bg-neutral-100 text-neutral-800 font-bold transition-colors cursor-pointer"
                >
                  Contacto & DNI
                </button>
                <button
                  type="button"
                  onClick={handleSelectAll}
                  className="px-2.5 py-1 rounded-lg bg-purple-100 border border-purple-300 text-purple-900 font-black hover:bg-purple-200 transition-colors cursor-pointer"
                >
                  Seleccionar Todos
                </button>
              </div>
            </div>

            {/* Checkbox pills */}
            <div className="flex flex-wrap gap-1.5 pt-1">
              {AVAILABLE_FIELDS.map((field) => {
                const isChecked = selectedFieldIds.includes(field.id);
                return (
                  <button
                    key={field.id}
                    type="button"
                    onClick={() => handleToggleField(field.id)}
                    className={`px-2.5 py-1 rounded-xl text-xs font-bold border transition-all flex items-center gap-1.5 cursor-pointer ${
                      isChecked
                        ? 'bg-brand-600 text-white border-brand-600 shadow-2xs'
                        : 'bg-white text-neutral-600 border-neutral-200 hover:border-neutral-400'
                    }`}
                  >
                    {isChecked ? (
                      <CheckSquare className="w-3.5 h-3.5 text-white" />
                    ) : (
                      <Square className="w-3.5 h-3.5 text-neutral-400" />
                    )}
                    <span>{field.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Feedback Toast */}
          {downloadToast && (
            <div className="bg-emerald-50 border-b border-emerald-200 px-6 py-2.5 text-xs font-bold text-emerald-900 flex items-center gap-2 no-print">
              <CheckCircle className="w-4 h-4 text-emerald-600" />
              <span>{downloadToast}</span>
            </div>
          )}

          {/* Printable Landscape Preview Area */}
          <div className="p-4 sm:p-8 overflow-y-auto flex-1 bg-neutral-200/80 flex items-start justify-center">
            {/* DIN A4 Landscape Paper Canvas (297mm x 210mm) */}
            <div
              ref={sheetRef}
              className="horizontal-print-sheet bg-white w-full max-w-[297mm] min-h-[210mm] h-auto shrink-0 p-6 sm:p-[12mm] shadow-2xl border border-neutral-300 rounded-2xl flex flex-col justify-between text-neutral-900 print:min-h-0 print:rounded-none print:shadow-none print:border-none print:p-0"
            >
              
              <div>
                {/* 1. Institutional Header */}
                <div className="flex items-start justify-between border-b-2 border-brand-900 pb-4 mb-4 gap-4">
                  <div className="flex items-center gap-3">
                    {fundacion.logoUrl ? (
                      <img src={fundacion.logoUrl} alt="Logo Fundación" className="w-12 h-12 object-contain shrink-0" />
                    ) : (
                      <div className="w-11 h-11 rounded-xl bg-brand-900 text-white flex items-center justify-center p-1.5 shadow-sm shrink-0">
                        <ConsolacionEmblem className="w-8 h-8" />
                      </div>
                    )}
                    <div>
                      <h1 className="font-serif text-base font-black text-brand-950 tracking-tight leading-tight">
                        {fundacion.nombreFundacion}
                      </h1>
                      <p className="text-[11px] font-bold text-brand-800 uppercase tracking-wider">
                        Fundación Educativa · Departamento de Selección y Talento Docente
                      </p>
                      <p className="text-[10px] text-neutral-500 mt-0.5">
                        CIF: {fundacion.cif} · {fundacion.direccionSede} · Tel: {fundacion.telefono}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="inline-block font-mono font-black text-[11px] px-2.5 py-0.5 rounded bg-neutral-100 border border-neutral-300 text-neutral-800">
                      INF-HORIZ-2026/27
                    </span>
                    <p className="text-xs text-neutral-600 font-semibold mt-1">
                      Fecha: {new Date().toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' })}
                    </p>
                    <p className="text-[10px] text-emerald-800 font-bold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 mt-0.5 inline-block">
                      Formato Apaisado (Landscape A4)
                    </p>
                  </div>
                </div>

                {/* Report Title & Active Filters Meta */}
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-base font-black text-neutral-950 uppercase tracking-tight">
                      Listado Tabular de Candidatos por Campos Seleccionados
                    </h2>
                    <p className="text-xs text-neutral-500">
                      Mostrando {candidates.length} expedientes docentes con {activeFields.length} columnas en disposición apaisada.
                    </p>
                  </div>
                  <div className="text-xs text-neutral-500 font-medium font-mono text-right">
                    Página 1 de 1
                  </div>
                </div>

                {/* 2. Custom Horizontal Table */}
                <div className="overflow-x-auto border border-neutral-300 rounded-xl">
                  <table className="w-full text-left text-[10px] border-collapse">
                    <thead>
                      <tr className="bg-brand-900 text-white uppercase text-[9px] font-black tracking-wider">
                        {activeFields.map((f) => (
                          <th
                            key={f.id}
                            style={{ minWidth: f.minWidth }}
                            className="py-1.5 px-2 border-r border-brand-800 last:border-none whitespace-nowrap"
                          >
                            {f.label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-200">
                      {candidates.length === 0 ? (
                        <tr>
                          <td colSpan={activeFields.length} className="py-6 text-center text-neutral-500 font-bold">
                            No hay candidatos que coincidan con la selección actual.
                          </td>
                        </tr>
                      ) : (
                        candidates.map((cand, idx) => (
                          <tr
                            key={cand.id}
                            className={`transition-colors ${
                              idx % 2 === 0 ? 'bg-white' : 'bg-neutral-50/70'
                            }`}
                          >
                            {activeFields.map((f) => (
                              <td
                                key={f.id}
                                className="py-1.5 px-2 border-r border-neutral-200 last:border-none align-middle"
                              >
                                {f.render ? f.render(cand) : String((cand as any)[f.id] || '—')}
                              </td>
                            ))}
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* 3. Footer with Legal & Signatures */}
              <div className="mt-8 pt-4 border-t border-neutral-200 text-[11px] text-neutral-500 flex items-center justify-between">
                <div>
                  <p className="font-semibold text-neutral-700">
                    Claustro · Plataforma Oficial de Recursos Humanos y Selección Docente
                  </p>
                  <p className="text-[10px] text-neutral-400">
                    Documento confidencial conforme a la Ley Orgánica 3/2018 de Protección de Datos Personales (LOPD-GDD).
                  </p>
                </div>

                <div className="text-right">
                  <div className="h-10 w-44 border-b border-dotted border-neutral-400 mb-1 ml-auto"></div>
                  <span className="text-[10px] font-bold text-neutral-600 block">
                    Firma / Sello Dirección de Selección
                  </span>
                </div>
              </div>

            </div>
          </div>

        </div>
      </div>
    </>
  );
};
