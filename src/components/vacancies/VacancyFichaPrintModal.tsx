import React, { useRef, useState } from 'react';
import { X, Printer, Download, Loader2, CheckCircle } from 'lucide-react';
import { VacancyItem, Candidate, ThemeConfig } from '../../types';
import { getFundacionSettings, resolveSchoolRecord } from '../../utils/fundacionStorage';
import { getVacancyEtapas, isNonTeachingVacancy } from '../../utils/vacancyMatching';
import { exportElementToPdf, printElementCleanly, safeTriggerPrint } from '../../utils/pdfExport';
import { ConsolacionEmblem } from '../ConsolacionEmblem';

interface VacancyFichaPrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  vacancy: VacancyItem;
  assignedCandidates?: Candidate[];
  theme: ThemeConfig;
}

const ETAPA_FULL_LABEL: Record<string, string> = {
  AULA_03: 'Aula Infantil (0-3)',
  INF: 'Educación Infantil (INF)',
  PRIM: 'Educación Primaria (PRIM)',
  SEC: 'Educación Secundaria (SEC)',
  BACH: 'Bachillerato (BACH)',
  CFGM: 'Ciclos Formativos Grado Medio (CFGM)',
  FP: 'Formación Profesional (FP)',
  PAS: 'Personal de Administración y Servicios (PAS)',
};

export const VacancyFichaPrintModal: React.FC<VacancyFichaPrintModalProps> = ({
  isOpen,
  onClose,
  vacancy,
  assignedCandidates = [],
}) => {
  const sheetRef = useRef<HTMLDivElement>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  if (!isOpen) return null;

  const fundacion = getFundacionSettings();
  const isPasVacancy = isNonTeachingVacancy(vacancy);
  const school = resolveSchoolRecord(vacancy.codigoColegio, vacancy.nombreColegio);
  const schoolCode = school?.codigo || vacancy.codigoColegio || '—';
  const schoolName = school?.nombre || vacancy.nombreColegio || '—';
  const schoolCity = school?.ciudad ? `${school.ciudad}${school.provincia ? ` (${school.provincia})` : ''}` : '—';

  const handlePrint = async () => {
    setToast('Preparando impresión de la ficha técnica...');
    const ok = printElementCleanly(sheetRef.current, 'portrait');
    if (!ok) {
      await handleDownloadPdf();
      return;
    }
    setTimeout(() => setToast(null), 3500);
  };

  const handleDownloadPdf = async () => {
    if (isExporting) return;
    setIsExporting(true);
    setToast('Generando documento PDF oficial de la vacante...');
    try {
      const safeCode = (vacancy.numRegistro || vacancy.id || 'vacante').replace(/[^a-zA-Z0-9-_]/g, '_');
      const ok = await exportElementToPdf(sheetRef.current, {
        filename: `ficha_vacante_${safeCode}.pdf`,
        orientation: 'portrait',
        format: 'a4',
        margin: 8,
        scale: 2,
      });
      if (ok) {
        setToast('Ficha técnica descargada en PDF correctamente.');
      } else {
        safeTriggerPrint();
      }
    } catch (err) {
      console.error('Error exportando ficha de vacante:', err);
      safeTriggerPrint();
    } finally {
      setIsExporting(false);
      setTimeout(() => setToast(null), 4000);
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
          .vacancy-ficha-print-sheet, .vacancy-ficha-print-sheet * {
            visibility: visible !important;
          }
          .vacancy-ficha-print-sheet {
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
        className="fixed inset-0 z-[60] bg-neutral-950/75 flex items-center justify-center p-2 sm:p-4 overflow-y-auto print:bg-white print:p-0 print:static"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="bg-white rounded-2xl max-w-6xl w-full my-2 shadow-2xl border border-neutral-300 max-h-[96vh] flex flex-col overflow-hidden">
          {/* Top toolbar */}
          <div className="px-5 py-4 bg-neutral-900 text-white flex flex-wrap items-center justify-between gap-3 shrink-0 no-print">
            <div>
              <div className="flex items-center gap-2">
                <p className="text-xs font-mono text-amber-300 font-bold">
                  {vacancy.numRegistro || 'Sin código'}
                </p>
                <span className="text-2xs font-bold uppercase tracking-wider text-neutral-300 bg-white/10 px-2 py-0.5 rounded">
                  DIN A4 Vertical
                </span>
              </div>
              <h3 className="text-sm sm:text-base font-bold text-white mt-0.5">
                Ficha Técnica de Vacante — {vacancy.puestoVacante || 'Sin denominación'}
              </h3>
            </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Imprimir</span>
            </button>
            <button
              type="button"
              disabled={isExporting}
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              <span>{isExporting ? 'Generando...' : 'Descargar PDF'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-neutral-800 hover:bg-rose-600 text-white text-xs font-bold cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>Cerrar</span>
            </button>
          </div>
        </div>

        {toast && (
          <div className="bg-emerald-50 border-b border-emerald-200 px-5 py-2 text-xs font-semibold text-emerald-900 flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-600" />
            <span>{toast}</span>
          </div>
        )}

        {/* A4 Sheet */}
        <div className="p-4 sm:p-8 overflow-y-auto flex-1 bg-neutral-200/70 flex items-start justify-center">
          <div
            ref={sheetRef}
            className="vacancy-ficha-print-sheet bg-white w-full max-w-[210mm] min-h-[297mm] h-auto shrink-0 p-8 sm:p-[14mm] shadow-lg border border-neutral-300 text-neutral-900 rounded-lg flex flex-col justify-between gap-6 print:min-h-0 print:shadow-none print:border-none print:rounded-none print:p-0"
          >
            <div className="space-y-6">
            {/* Header */}
            <div className="flex items-start justify-between border-b-2 border-brand-900 pb-4 gap-4">
              <div className="flex items-center gap-3">
                {fundacion.logoUrl ? (
                  <img src={fundacion.logoUrl} alt="Logo" className="w-12 h-12 object-contain shrink-0" />
                ) : (
                  <div className="w-11 h-11 rounded-xl bg-brand-900 text-white flex items-center justify-center p-2 shrink-0">
                    <ConsolacionEmblem className="w-7 h-7" />
                  </div>
                )}
                <div>
                  <h1 className="font-serif text-lg font-bold text-brand-950 leading-tight">
                    {fundacion.nombreFundacion}
                  </h1>
                  <p className="text-xs font-semibold text-brand-800">
                    Ficha Oficial de Vacante y Convocatoria
                  </p>
                  <p className="text-2xs text-neutral-500">
                    CIF: {fundacion.cif} · {fundacion.direccionSede}
                  </p>
                </div>
              </div>
              <div className="text-right shrink-0">
                <span className="inline-block font-mono font-bold text-xs px-2.5 py-1 rounded bg-neutral-100 border border-neutral-300 text-neutral-900">
                  {vacancy.numRegistro || '—'}
                </span>
                <p className="text-2xs text-neutral-500 mt-1">
                  Fecha registro: {vacancy.fechaRegistro || '—'}
                </p>
              </div>
            </div>

            {/* Bloque 1: Identificación y Ubicación */}
            <section className="space-y-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-brand-900 border-b border-neutral-200 pb-1">
                1. Identificación y Centro de Destino
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-neutral-50 border border-neutral-200">
                  <span className="text-neutral-500 block text-2xs">Puesto Vacante</span>
                  <span className="font-bold text-sm text-neutral-950">{vacancy.puestoVacante || '—'}</span>
                </div>
                <div className="p-3 rounded-lg bg-neutral-50 border border-neutral-200">
                  <span className="text-neutral-500 block text-2xs">Colegio / Sede (Código {schoolCode})</span>
                  <span className="font-bold text-neutral-950">{schoolName}</span>
                  <span className="block text-2xs text-neutral-600">{schoolCity}</span>
                </div>
              </div>
              {vacancy.ordenProximidadGeografica && (
                <div className="p-2.5 rounded-lg bg-teal-50 border border-teal-200 text-xs text-teal-950 font-semibold">
                  Ordenación prioritaria: por proximidad geográfica respecto al colegio de la vacante.
                </div>
              )}
            </section>

            {/* Bloque 2: Etapa, Especialidad y Requisitos (o Palabras CV para No Docentes) */}
            <section className="space-y-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-brand-900 border-b border-neutral-200 pb-1">
                {isPasVacancy ? '2. Área No Docente, Búsqueda en CV (PDF) y Experiencia' : '2. Etapa, Especialidad y Requisitos'}
              </h2>
              {isPasVacancy ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="p-2.5 rounded-lg border border-neutral-200">
                    <span className="text-neutral-500 block text-2xs">Categoría</span>
                    <span className="font-bold text-neutral-900">Vacante No Docente</span>
                  </div>
                  <div className="p-2.5 rounded-lg border border-neutral-200">
                    <span className="text-neutral-500 block text-2xs">Experiencia y Plazas</span>
                    <span className="font-bold text-neutral-900 tabular-nums">
                      {vacancy.experienciaMinima ?? 0} años · {vacancy.plazas || 1} {(vacancy.plazas || 1) > 1 ? 'plazas' : 'plaza'}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-lg border border-neutral-200 sm:col-span-3 bg-neutral-50">
                    <span className="text-neutral-500 block text-2xs">Palabras clave a buscar en el CV (PDF)</span>
                    <span className="font-bold text-neutral-900">
                      {vacancy.keywordsCv || vacancy.subcategoriaPas || 'Sin palabras clave especificadas'}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                  <div className="p-2.5 rounded-lg border border-neutral-200">
                    <span className="text-neutral-500 block text-2xs">Etapas Educativas</span>
                    <span className="font-bold text-neutral-900">
                      {getVacancyEtapas(vacancy).length > 0
                        ? getVacancyEtapas(vacancy)
                            .map((et) => ETAPA_FULL_LABEL[et] || et)
                            .join(' · ')
                        : '—'}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-lg border border-neutral-200">
                    <span className="text-neutral-500 block text-2xs">Especialidad / Asignatura</span>
                    <span className="font-bold text-neutral-900">
                      {vacancy.nombreAsignatura || '—'}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-lg border border-neutral-200">
                    <span className="text-neutral-500 block text-2xs">Experiencia y Plazas</span>
                    <span className="font-bold text-neutral-900 tabular-nums">
                      {vacancy.experienciaMinima ?? 0} años · {vacancy.plazas || 1} {(vacancy.plazas || 1) > 1 ? 'plazas' : 'plaza'}
                    </span>
                  </div>
                  {(vacancy.primeraTitulacion || vacancy.segundaTitulacion) && (
                    <>
                      <div className="p-2.5 rounded-lg border border-neutral-200">
                        <span className="text-neutral-500 block text-2xs">1ª Titulación</span>
                        <span className="font-bold text-neutral-900">
                          {vacancy.primeraTitulacion || '—'}
                        </span>
                      </div>
                      <div className="p-2.5 rounded-lg border border-neutral-200">
                        <span className="text-neutral-500 block text-2xs">2ª Titulación</span>
                        <span className="font-bold text-neutral-900">
                          {vacancy.segundaTitulacion || '—'}
                        </span>
                      </div>
                    </>
                  )}
                  <div className="p-2.5 rounded-lg border border-neutral-200">
                    <span className="text-neutral-500 block text-2xs">Máster / Habilitación</span>
                    <span className="font-bold text-neutral-900">
                      {vacancy.requiereMasterHabilitacion ? 'Sí requerido' : 'No requerido'}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-lg border border-neutral-200">
                    <span className="text-neutral-500 block text-2xs">DECA</span>
                    <span className="font-bold text-neutral-900">
                      {vacancy.requiereDeca ? 'Sí requerido' : 'No requerido'}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-lg border border-neutral-200">
                    <span className="text-neutral-500 block text-2xs">Catalán / Valenciano</span>
                    <span className="font-bold text-neutral-900">
                      {vacancy.requiereCatalan ? 'Sí requerido' : 'No requerido'}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-lg border border-neutral-200">
                    <span className="text-neutral-500 block text-2xs">Inglés</span>
                    <span className="font-bold text-neutral-900">
                      {vacancy.requiereIngles ? 'Sí requerido' : 'No requerido'}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-lg border border-neutral-200">
                    <span className="text-neutral-500 block text-2xs">Francés</span>
                    <span className="font-bold text-neutral-900">
                      {vacancy.requiereFrances ? 'Sí requerido' : 'No requerido'}
                    </span>
                  </div>
                </div>
              )}
            </section>

            {/* Bloque 3: Gestión, Prioridad, Estado y Responsable */}
            <section className="space-y-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-brand-900 border-b border-neutral-200 pb-1">
                3. Estado, Prioridad, Motivos y Responsable
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-2.5 rounded-lg border border-neutral-200">
                  <span className="text-neutral-500 block text-2xs">Estado del Proceso</span>
                  <span className="font-bold text-neutral-900">{vacancy.estadoProceso || '—'}</span>
                </div>
                <div className="p-2.5 rounded-lg border border-neutral-200">
                  <span className="text-neutral-500 block text-2xs">Prioridad</span>
                  <span className="font-bold text-neutral-900">{vacancy.prioridad || '—'}</span>
                </div>
                <div className="p-2.5 rounded-lg border border-neutral-200">
                  <span className="text-neutral-500 block text-2xs">Responsable de Selección</span>
                  <span className="font-bold text-neutral-900">{vacancy.responsableSeleccion || 'Sin asignar'}</span>
                </div>
                <div className="p-2.5 rounded-lg border border-neutral-200">
                  <span className="text-neutral-500 block text-2xs">Motivo de la Vacante</span>
                  <span className="font-semibold text-neutral-900">{vacancy.motivoVacante || '—'}</span>
                </div>
                <div className="p-2.5 rounded-lg border border-neutral-200">
                  <span className="text-neutral-500 block text-2xs">Tipo de Cobertura</span>
                  <span className="font-semibold text-neutral-900">{vacancy.motivoCobertura || '—'}</span>
                </div>
                <div className="p-2.5 rounded-lg border border-neutral-200">
                  <span className="text-neutral-500 block text-2xs">Canal y Fecha Límite</span>
                  <span className="font-semibold text-neutral-900">
                    {vacancy.canalReclutamiento || '—'} {vacancy.fechaLimite ? `· Límite: ${vacancy.fechaLimite}` : ''}
                  </span>
                </div>
              </div>
            </section>

            {/* Bloque 4: Candidatos Asignados y Observaciones */}
            <section className="space-y-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-brand-900 border-b border-neutral-200 pb-1">
                4. Candidatos Vinculados ({assignedCandidates.length}) y Observaciones
              </h2>
              {assignedCandidates.length > 0 ? (
                <table className="w-full text-left text-xs border border-neutral-200">
                  <thead className="bg-neutral-100 text-neutral-700 font-bold">
                    <tr>
                      <th className="py-2 px-3">Nombre</th>
                      <th className="py-2 px-3">Especialidad / Titulación</th>
                      <th className="py-2 px-3">Fase</th>
                      <th className="py-2 px-3 text-right">Baremo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200">
                    {assignedCandidates.map((c) => (
                      <tr key={c.id}>
                        <td className="py-2 px-3 font-semibold text-neutral-900">{c.name}</td>
                        <td className="py-2 px-3 text-neutral-700">{c.specialty || c.education || '—'}</td>
                        <td className="py-2 px-3 text-neutral-700">{c.stageLabel}</td>
                        <td className="py-2 px-3 text-right font-mono font-bold">{c.rating} ★</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="text-xs text-neutral-500 italic">Sin candidatos vinculados a esta plaza.</p>
              )}

              {vacancy.observaciones && (
                <div className="p-3 rounded-lg bg-neutral-50 border border-neutral-200 text-xs">
                  <span className="text-neutral-500 block text-2xs font-semibold mb-1">Observaciones</span>
                  <p className="text-neutral-800 whitespace-pre-wrap">{vacancy.observaciones}</p>
                </div>
              )}
            </section>

            </div>

            <div className="pt-4 border-t border-neutral-200 text-2xs text-neutral-500 flex items-center justify-between">
              <span>{fundacion.nombreFundacion} · Gestión de Vacantes · Formato DIN A4</span>
              <span>Emitido el {new Date().toLocaleDateString('es-ES')}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
    </>
  );
};
