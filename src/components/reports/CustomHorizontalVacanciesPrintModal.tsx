import React, { useState, useRef } from 'react';
import {
  X,
  Printer,
  Download,
  CheckSquare,
  Square,
  SlidersHorizontal,
  CheckCircle,
  Briefcase,
  Building,
  Clock,
  Users,
  Award,
  FileSpreadsheet,
  Loader2
} from 'lucide-react';
import { VacancyReportRow } from '../../data/reportsMock';
import { ThemeConfig } from '../../types';
import { getFundacionSettings } from '../../utils/fundacionStorage';
import { exportElementToPdf, printElementCleanly, safeTriggerPrint } from '../../utils/pdfExport';
import { ConsolacionEmblem } from '../ConsolacionEmblem';

export interface VacancyFieldDefinition {
  id: keyof VacancyReportRow;
  label: string;
  category: 'identificacion' | 'centro' | 'gestion' | 'seguimiento';
  defaultSelected: boolean;
  minWidth?: string;
  render?: (vac: VacancyReportRow) => React.ReactNode;
  toCsv?: (vac: VacancyReportRow) => string;
}

export const VACANCY_AVAILABLE_FIELDS: VacancyFieldDefinition[] = [
  {
    id: 'codigo',
    label: 'Código',
    category: 'identificacion',
    defaultSelected: true,
    minWidth: '80px',
    render: (v) => <span className="font-mono font-bold text-neutral-800 text-[10px]">{v.codigo}</span>,
    toCsv: (v) => v.codigo
  },
  {
    id: 'colegio',
    label: 'Colegio',
    category: 'centro',
    defaultSelected: true,
    minWidth: '130px',
    render: (v) => <span className="font-bold text-neutral-900 text-[10px] block leading-tight">{v.colegio.split('(')[0]}</span>,
    toCsv: (v) => v.colegio
  },
  {
    id: 'etapa',
    label: 'Etapa',
    category: 'centro',
    defaultSelected: true,
    minWidth: '70px',
    render: (v) => <span className="font-bold text-brand-900 text-[9px] bg-brand-50 px-1.5 py-0.5 rounded border border-brand-200">{v.etapa}</span>,
    toCsv: (v) => v.etapa
  },
  {
    id: 'puesto',
    label: 'Puesto Vacante',
    category: 'identificacion',
    defaultSelected: true,
    minWidth: '140px',
    render: (v) => <span className="font-semibold text-neutral-950 text-[10px] block leading-tight">{v.puesto}</span>,
    toCsv: (v) => v.puesto
  },
  {
    id: 'motivoCobertura',
    label: 'Motivo Cobertura',
    category: 'gestion',
    defaultSelected: true,
    minWidth: '110px',
    render: (v) => <span className="text-[10px] text-neutral-700 font-normal leading-tight block">{v.motivoCobertura}</span>,
    toCsv: (v) => v.motivoCobertura
  },
  {
    id: 'plazas',
    label: 'Plazas',
    category: 'gestion',
    defaultSelected: true,
    minWidth: '55px',
    render: (v) => <span className="font-mono font-bold text-neutral-900 text-center block text-[10px]">{v.plazas}</span>,
    toCsv: (v) => String(v.plazas)
  },
  {
    id: 'diasAbierta',
    label: 'Días',
    category: 'seguimiento',
    defaultSelected: true,
    minWidth: '60px',
    render: (v) => (
      <span
        className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold ${
          v.diasAbierta > 20 ? 'bg-amber-100 text-amber-900' : 'bg-neutral-100 text-neutral-700'
        }`}
      >
        {v.diasAbierta} d
      </span>
    ),
    toCsv: (v) => `${v.diasAbierta} días`
  },
  {
    id: 'candidatosTotal',
    label: 'Postulantes',
    category: 'seguimiento',
    defaultSelected: true,
    minWidth: '75px',
    render: (v) => (
      <span className="font-mono font-black text-brand-900 bg-brand-50 px-1.5 py-0.5 rounded border border-brand-200 text-center block text-[10px]">
        {v.candidatosTotal}
      </span>
    ),
    toCsv: (v) => String(v.candidatosTotal)
  },
  {
    id: 'candidatoFinalista',
    label: 'Finalista Adjudicado',
    category: 'seguimiento',
    defaultSelected: true,
    minWidth: '125px',
    render: (v) =>
      v.candidatoFinalista ? (
        <span className="text-[10px] font-bold text-neutral-900 flex items-center gap-1 leading-tight">
          <CheckCircle className="w-3 h-3 text-emerald-600 shrink-0" />
          <span className="truncate max-w-[115px]">{v.candidatoFinalista}</span>
        </span>
      ) : (
        <span className="text-[9px] text-neutral-400 italic">En cribado</span>
      ),
    toCsv: (v) => v.candidatoFinalista || 'Sin asignar'
  },
  {
    id: 'estado',
    label: 'Estado',
    category: 'gestion',
    defaultSelected: true,
    minWidth: '75px',
    render: (v) => (
      <span
        className={`px-1.5 py-0.5 rounded text-[9px] font-bold block text-center ${
          v.estado === 'Activa'
            ? 'bg-brand-100 text-brand-900 border border-brand-200'
            : v.estado === 'Cubierta'
            ? 'bg-emerald-100 text-emerald-900 border border-emerald-200'
            : 'bg-neutral-100 text-neutral-700'
        }`}
      >
        {v.estado}
      </span>
    ),
    toCsv: (v) => v.estado
  },
  {
    id: 'fechaPublicacion',
    label: 'F. Publicación',
    category: 'gestion',
    defaultSelected: false,
    minWidth: '85px',
    render: (v) => <span className="font-mono text-[9px] text-neutral-600">{v.fechaPublicacion}</span>,
    toCsv: (v) => v.fechaPublicacion
  },
  {
    id: 'timeToHireEstimado',
    label: 'Time-to-Hire',
    category: 'seguimiento',
    defaultSelected: false,
    minWidth: '80px',
    render: (v) => <span className="font-mono text-[10px] text-neutral-700">{v.timeToHireEstimado} d</span>,
    toCsv: (v) => `${v.timeToHireEstimado} días`
  }
];

interface CustomHorizontalVacanciesPrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  vacancies: VacancyReportRow[];
  theme: ThemeConfig;
}

export const CustomHorizontalVacanciesPrintModal: React.FC<CustomHorizontalVacanciesPrintModalProps> = ({
  isOpen,
  onClose,
  vacancies,
  theme,
}) => {
  const sheetRef = useRef<HTMLDivElement>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [selectedFieldIds, setSelectedFieldIds] = useState<string[]>([
    'codigo',
    'colegio',
    'etapa',
    'puesto',
    'motivoCobertura',
    'plazas',
    'diasAbierta',
    'candidatosTotal',
    'candidatoFinalista',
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
    setSelectedFieldIds(VACANCY_AVAILABLE_FIELDS.map((f) => f.id));
  };

  const handlePresetEssentials = () => {
    setSelectedFieldIds(['codigo', 'colegio', 'etapa', 'puesto', 'plazas', 'estado']);
  };

  const handlePresetAudit = () => {
    setSelectedFieldIds(['codigo', 'colegio', 'etapa', 'puesto', 'motivoCobertura', 'diasAbierta', 'candidatosTotal', 'candidatoFinalista', 'estado']);
  };

  const handlePresetPlanning = () => {
    setSelectedFieldIds(['codigo', 'puesto', 'plazas', 'fechaPublicacion', 'diasAbierta', 'timeToHireEstimado', 'estado']);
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
    setDownloadToast('Generando y descargando documento PDF oficial de vacantes en orientación horizontal (A4 Landscape)...');

    try {
      const success = await exportElementToPdf(sheetRef.current, {
        filename: `claustro_vacantes_horizontal_${new Date().toISOString().split('T')[0]}.pdf`,
        orientation: 'landscape',
        format: 'a4',
        margin: [6, 8, 6, 8],
        scale: 2
      });

      if (success) {
        setDownloadToast('¡PDF de vacantes descargado correctamente en su dispositivo!');
      } else {
        setDownloadToast('Iniciando ventana de guardado...');
        safeTriggerPrint();
      }
    } catch (err) {
      console.error('Error generating vacancies landscape PDF:', err);
      setDownloadToast('Generando a través del cuadro del navegador...');
      safeTriggerPrint();
    } finally {
      setIsExporting(false);
      setTimeout(() => setDownloadToast(null), 4000);
    }
  };

  const handleExportCustomCsv = () => {
    const activeDefs = VACANCY_AVAILABLE_FIELDS.filter((f) => selectedFieldIds.includes(f.id));
    const header = activeDefs.map((f) => `"${f.label}"`).join(',');
    const rows = vacancies.map((vac) =>
      activeDefs.map((f) => `"${f.toCsv ? f.toCsv(vac) : String((vac as any)[f.id] || '')}"`).join(',')
    );
    const csvContent = '\uFEFF' + [header, ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `claustro_vacantes_horizontal_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);

    setDownloadToast(`Listado de vacantes exportado en CSV con ${selectedFieldIds.length} columnas.`);
    setTimeout(() => setDownloadToast(null), 3500);
  };

  const activeFields = VACANCY_AVAILABLE_FIELDS.filter((f) => selectedFieldIds.includes(f.id));
  const fundacion = getFundacionSettings();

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
          .horizontal-print-sheet-vac, .horizontal-print-sheet-vac * {
            visibility: visible !important;
          }
          .horizontal-print-sheet-vac {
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
              <div className="w-10 h-10 rounded-2xl bg-brand-600 text-white flex items-center justify-center shadow-xs">
                <Briefcase className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-black uppercase tracking-wider text-amber-300 bg-white/10 px-2 py-0.5 rounded-md">
                    VACANTES · ORIENTACIÓN HORIZONTAL (LANDSCAPE)
                  </span>
                  <span className="text-xs text-neutral-300 font-semibold">
                    {vacancies.length} convocatorias activas
                  </span>
                </div>
                <h3 className="text-lg font-black text-white mt-0.5">
                  Imprimir Listado de Vacantes por Campos Específicos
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
                title="Generar y descargar PDF oficial de vacantes en horizontal"
              >
                {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                <span>{isExporting ? 'Generando PDF...' : 'Descargar PDF'}</span>
              </button>

              <button
                type="button"
                onClick={handleExportCustomCsv}
                className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-black transition-all cursor-pointer shadow-xs active:scale-98"
                title="Descargar solo las columnas de vacantes seleccionadas en formato CSV"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-300" />
                <span>Exportar CSV</span>
              </button>

              <button
                type="button"
                onClick={handlePrintLandscape}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-black transition-all cursor-pointer shadow-xs active:scale-98"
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
                  Columnas a incluir en la tabla de vacantes:
                </span>
                <span className="text-xs font-black text-brand-700 bg-brand-100 px-2 py-0.5 rounded-full border border-brand-200">
                  {selectedFieldIds.length} de {VACANCY_AVAILABLE_FIELDS.length} columnas seleccionadas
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
                  onClick={handlePresetAudit}
                  className="px-2.5 py-1 rounded-lg bg-white border border-neutral-300 hover:bg-neutral-100 text-neutral-800 font-bold transition-colors cursor-pointer"
                >
                  Auditoría & Seguimiento
                </button>
                <button
                  type="button"
                  onClick={handlePresetPlanning}
                  className="px-2.5 py-1 rounded-lg bg-white border border-neutral-300 hover:bg-neutral-100 text-neutral-800 font-bold transition-colors cursor-pointer"
                >
                  Planificación & Plazos
                </button>
                <button
                  type="button"
                  onClick={handleSelectAll}
                  className="px-2.5 py-1 rounded-lg bg-brand-100 border border-brand-300 text-brand-900 font-black hover:bg-brand-200 transition-colors cursor-pointer"
                >
                  Seleccionar Todas
                </button>
              </div>
            </div>

            {/* Checkbox pills */}
            <div className="flex flex-wrap gap-1.5 pt-1">
              {VACANCY_AVAILABLE_FIELDS.map((field) => {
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
              className="horizontal-print-sheet-vac bg-white w-full max-w-[297mm] min-h-[210mm] h-auto shrink-0 p-6 sm:p-[12mm] shadow-2xl border border-neutral-300 rounded-2xl flex flex-col justify-between text-neutral-900 print:min-h-0 print:rounded-none print:shadow-none print:border-none print:p-0"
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
                      INF-VAC-HORIZ-2026/27
                    </span>
                    <p className="text-xs text-neutral-600 font-semibold mt-1">
                      Fecha: {new Date().toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' })}
                    </p>
                    <p className="text-[10px] text-brand-800 font-bold bg-brand-50 px-2 py-0.5 rounded border border-brand-200 mt-0.5 inline-block">
                      Formato Apaisado (Landscape A4)
                    </p>
                  </div>
                </div>

                {/* Report Title & Meta */}
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-base font-black text-neutral-950 uppercase tracking-tight">
                      Informe Ejecutivo de Vacantes por Columnas Seleccionadas
                    </h2>
                    <p className="text-xs text-neutral-500">
                      Mostrando {vacancies.length} convocatorias docentes con {activeFields.length} columnas en disposición horizontal.
                    </p>
                  </div>
                  <div className="text-xs text-neutral-500 font-medium font-mono text-right">
                    Página 1 de 1
                  </div>
                </div>

                {/* 2. Custom Horizontal Vacancies Table */}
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
                      {vacancies.length === 0 ? (
                        <tr>
                          <td colSpan={activeFields.length} className="py-6 text-center text-neutral-500 font-bold">
                            No hay vacantes que coincidan con la selección actual.
                          </td>
                        </tr>
                      ) : (
                        vacancies.map((vac, idx) => (
                          <tr
                            key={vac.id}
                            className={`transition-colors ${
                              idx % 2 === 0 ? 'bg-white' : 'bg-neutral-50/70'
                            }`}
                          >
                            {activeFields.map((f) => (
                              <td
                                key={f.id}
                                className="py-1.5 px-2 border-r border-neutral-200 last:border-none align-middle"
                              >
                                {f.render ? f.render(vac) : String((vac as any)[f.id] || '—')}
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
                    Claustro · Plataforma Oficial de Gestión de Vacantes y Convocatorias
                  </p>
                  <p className="text-[10px] text-neutral-400">
                    Documento interno para la Coordinación de Recursos Humanos y Direcciones de Centro.
                  </p>
                </div>

                <div className="text-right">
                  <div className="h-10 w-44 border-b border-dotted border-neutral-400 mb-1 ml-auto"></div>
                  <span className="text-[10px] font-bold text-neutral-600 block">
                    Vº Bº Dirección de Titularidad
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
