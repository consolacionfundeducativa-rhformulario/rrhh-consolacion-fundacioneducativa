import React, { useRef, useState } from 'react';
import {
  X,
  Printer,
  Download,
  Loader2,
  MapPin,
  ShieldCheck,
  CheckCircle2
} from 'lucide-react';
import {
  CandidateVacancyEvaluation,
  VacancyMatchTarget,
  getVacancyEtapas,
  isNonTeachingVacancy,
} from '../../utils/vacancyMatching';
import { getFundacionSettings } from '../../utils/fundacionStorage';
import { exportElementToPdf, printElementCleanly, safeTriggerPrint } from '../../utils/pdfExport';
import { experienceLabel } from '../../utils/displayText';

export interface ExportCribaCsvParams {
  vacancy: VacancyMatchTarget;
  evaluations: CandidateVacancyEvaluation[];
  assignedCandidateIds?: string[];
  schoolLabel?: string;
  activeStepsSummary?: string;
}

export function exportCribaToSpreadsheet({
  vacancy,
  evaluations,
  assignedCandidateIds = [],
}: ExportCribaCsvParams): void {
  const escapeCell = (val: string | number | boolean | undefined | null) =>
    `"${String(val ?? '').replace(/"/g, '""')}"`;

  const isPasVacancy = isNonTeachingVacancy(vacancy);

  const headers = isPasVacancy
    ? [
        'Ranking',
        'Candidato/a',
        'DNI / NIE',
        'Lugar de residencia',
        'Proximidad geográfica',
        'Teléfono',
        'Email',
        'Afinidad (%)',
        'Apto No Docente',
        'Asignado a vacante',
        '1. Zona / Colegio',
        'Perfil No Docente',
        'Palabras encontradas en CV (PDF)',
        'Estado lectura PDF',
        'Fragmento CV / PDF',
        'Experiencia (años)',
        'Colegios de interés',
        'Observación / Motivo criba',
      ]
    : [
        'Ranking',
        'Candidato/a',
        'DNI / NIE',
        'Lugar de residencia',
        'Proximidad geográfica',
        'Teléfono',
        'Email',
        'Afinidad (%)',
        'Apto 6/6',
        'Asignado a vacante',
        '1. Colegio',
        '2. Zona residencia',
        '3. Etapa',
        '4. Titulación',
        '5. Máster',
        '6. Idiomas',
        'Idiomas acreditados',
        'Titulación principal',
        'Experiencia (años)',
        'Colegios de interés',
        'Observación / Motivo criba',
      ];

  const rows = evaluations.map((ev, idx) => {
    const idiomasDesc = isPasVacancy
      ? ''
      : [
          ev.hasCatalan ? `Cat/Val: ${ev.catalanLevel}` : null,
          ev.catalanUnverified ? 'Cat/Val: sin comprobar' : null,
          ev.hasIngles ? `Inglés: ${ev.inglesLevel}` : null,
          ev.hasFrances ? `Francés: ${ev.francesLevel}` : null,
        ]
          .filter(Boolean)
          .join(' | ') || 'Sin idiomas';

    const isAssigned = assignedCandidateIds.includes(ev.candidate.id);
    const dni = ev.detailed?.personal?.dni || '';
    const phone = ev.detailed?.personal?.telefono || ev.candidate.phone || '';
    const email = ev.detailed?.personal?.email || ev.candidate.email || '';

    const rowValues = isPasVacancy
      ? [
          idx + 1,
          ev.candidate.name,
          dni,
          ev.candidateResidence || 'No especificado',
          ev.residenceProximityLabel || 'Sin especificar',
          phone,
          email,
          `${ev.afinidad}%`,
          ev.passesCore6Criba && ev.passesExperiencia ? 'Sí' : 'Parcial',
          isAssigned ? 'Sí' : 'No',
          ev.passesZona ? `Sí (${ev.zoneLabel})` : `No (${ev.zoneLabel})`,
          ev.passesPasRole
            ? ev.hasPasProfileSignal
              ? 'Sí (Perfil No Docente)'
              : 'Sí (No docente)'
            : 'No (Perfil docente)',
          ev.matchedCvKeywords.length > 0 ? ev.matchedCvKeywords.join(', ') : 'Sin coincidencias',
          ev.matchedCvInPdf
            ? 'Encontrado en PDF'
            : ev.hasCvPdfText
            ? 'PDF leído (sin palabras)'
            : 'PDF pendiente de lectura',
          ev.cvKeywordSnippet || ev.candidateTitulacion || '',
          ev.candidateExperienceYears || '',
          ev.candidateInterestSchools.join(' | ') || 'Sin centros declarados',
          ev.failedReasons.join(' | ') || 'Cumple criterios No Docente',
        ]
      : [
          idx + 1,
          ev.candidate.name,
          dni,
          ev.candidateResidence || 'No especificado',
          ev.residenceProximityLabel || 'Sin especificar',
          phone,
          email,
          `${ev.afinidad}%`,
          ev.passesCore6Criba && ev.passesExperiencia ? 'Sí' : 'Parcial',
          isAssigned ? 'Sí' : 'No',
          ev.passesZona ? `Sí (${ev.zoneLabel})` : `No (${ev.zoneLabel})`,
          ev.passesZonaResidencia ? `Sí (${ev.residenceZoneLabel || ev.candidateResidence || 'Zona'})` : `No (${ev.candidateResidence || 'Sin especificar'})`,
          ev.etapaMatch ? 'Sí' : 'No',
          ev.specialtyMatch ? 'Sí' : 'No',
          ev.passesMaster ? (ev.hasMaster ? 'Sí' : 'No requerido') : 'No',
          ev.passesIdiomas ? 'Sí' : 'No',
          idiomasDesc,
          ev.candidateTitulacion,
          ev.candidateExperienceYears || '',
          ev.candidateInterestSchools.join(' | ') || 'Sin centros declarados',
          ev.failedReasons.join(' | ') || 'Cumple todos los criterios',
        ];

    return rowValues.map(escapeCell).join(';');
  });

  const csvContent = '\uFEFF' + [headers.map(escapeCell).join(';'), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeCode = (vacancy.numRegistro || vacancy.puestoVacante || 'vacante')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .toLowerCase();
  link.href = url;
  link.download = `criba_${safeCode}_${new Date().toISOString().split('T')[0]}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

interface VacancyCribaPrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  vacancy: VacancyMatchTarget;
  evaluations: CandidateVacancyEvaluation[];
  assignedCandidateIds?: string[];
  schoolLabel?: string;
  zoneLabel?: string;
  activeStepsSummary: string;
}

export const VacancyCribaPrintModal: React.FC<VacancyCribaPrintModalProps> = ({
  isOpen,
  onClose,
  vacancy,
  evaluations,
  assignedCandidateIds = [],
  schoolLabel,
  zoneLabel,
  activeStepsSummary,
}) => {
  const sheetRef = useRef<HTMLDivElement>(null);
  const [orientation, setOrientation] = useState<'landscape' | 'portrait'>('landscape');
  const [includeContact, setIncludeContact] = useState(true);
  const [includeInterests, setIncludeInterests] = useState(true);
  const [includeFirma, setIncludeFirma] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const fundacion = getFundacionSettings();
  const emissionDate = new Date().toLocaleDateString('es-ES');
  const isPasVacancy = isNonTeachingVacancy(vacancy);

  const handlePrint = async () => {
    setToastMessage('Abriendo diálogo de impresión en formato DIN A4...');
    const ok = printElementCleanly(sheetRef.current, orientation);
    if (!ok) {
      await handleDownloadPdf();
      return;
    }
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleDownloadPdf = async () => {
    if (isExporting) return;
    setIsExporting(true);
    setToastMessage('Generando PDF DIN A4 de la criba ordenada...');
    try {
      const safeCode = (vacancy.numRegistro || 'criba').replace(/[^a-zA-Z0-9_-]/g, '_');
      const ok = await exportElementToPdf(sheetRef.current, {
        filename: `criba_afines_${safeCode}_${new Date().toISOString().split('T')[0]}.pdf`,
        orientation,
        format: 'a4',
        margin: orientation === 'landscape' ? [6, 8, 6, 8] : [8, 8, 8, 8],
        scale: 2,
      });
      if (ok) {
        setToastMessage('Documento PDF DIN A4 descargado correctamente.');
      } else {
        safeTriggerPrint();
      }
    } catch (err) {
      console.error('Error al generar PDF de criba:', err);
      safeTriggerPrint();
    } finally {
      setIsExporting(false);
      setTimeout(() => setToastMessage(null), 3500);
    }
  };

  return (
    <>
      <style>{`
        @media print {
          @page {
            size: ${orientation === 'landscape' ? 'A4 landscape' : 'A4 portrait'} !important;
            margin: 10mm !important;
          }
          body * {
            visibility: hidden !important;
          }
          .criba-printable-sheet, .criba-printable-sheet * {
            visibility: visible !important;
          }
          .criba-printable-sheet {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            max-width: none !important;
            min-height: auto !important;
            margin: 0 !important;
            padding: 0 !important;
            border: none !important;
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
        <div className="bg-white rounded-2xl max-w-[96vw] w-full my-2 shadow-2xl border-2 border-neutral-300 flex flex-col overflow-hidden max-h-[96vh]">
          {/* Barra superior de control (no imprimible) */}
          <div className="px-5 sm:px-6 py-4 bg-neutral-950 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0 border-b border-neutral-800 no-print">
            <div>
              <span className="text-2xs font-black uppercase tracking-wider text-amber-300 bg-white/10 px-2 py-0.5 rounded-lg">
                INFORME OFICIAL DIN A4 · CRIBA DE CANDIDATOS AFINES
              </span>
              <h3 className="text-sm sm:text-base font-black text-white mt-1">
                {vacancy.numRegistro || 'Vacante'} · {vacancy.puestoVacante || (isPasVacancy ? 'Puesto No Docente' : 'Puesto docente')} ({evaluations.length} candidatos)
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handlePrint}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs shadow-sm cursor-pointer transition-colors"
              >
                <Printer className="w-4 h-4" />
                <span>Imprimir DIN A4</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={isExporting}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold text-xs shadow-sm cursor-pointer transition-colors"
              >
                {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                <span>{isExporting ? 'Generando...' : 'Descargar PDF'}</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl text-neutral-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                aria-label="Cerrar vista previa"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {toastMessage && (
            <div className="px-6 py-2 bg-emerald-600 text-white text-xs font-semibold flex items-center gap-2 no-print">
              <CheckCircle2 className="w-4 h-4" />
              <span>{toastMessage}</span>
            </div>
          )}

          {/* Opciones de columnas y orientación DIN A4 */}
          <div className="px-6 py-3 bg-neutral-100 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-3 text-xs no-print">
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-1.5 font-semibold text-neutral-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeContact}
                  onChange={(e) => setIncludeContact(e.target.checked)}
                  className="rounded border-neutral-300 text-brand-600"
                />
                <span>Incluir teléfono y email</span>
              </label>
              <label className="inline-flex items-center gap-1.5 font-semibold text-neutral-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeInterests}
                  onChange={(e) => setIncludeInterests(e.target.checked)}
                  className="rounded border-neutral-300 text-brand-600"
                />
                <span>Incluir colegios de interés</span>
              </label>
              <label className="inline-flex items-center gap-1.5 font-semibold text-neutral-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeFirma}
                  onChange={(e) => setIncludeFirma(e.target.checked)}
                  className="rounded border-neutral-300 text-brand-600"
                />
                <span>Bloque de firma</span>
              </label>
            </div>

            <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-neutral-300">
              <button
                type="button"
                onClick={() => setOrientation('landscape')}
                className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                  orientation === 'landscape' ? 'bg-neutral-900 text-white' : 'text-neutral-600 hover:bg-neutral-100'
                }`}
              >
                DIN A4 Horizontal
              </button>
              <button
                type="button"
                onClick={() => setOrientation('portrait')}
                className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                  orientation === 'portrait' ? 'bg-neutral-900 text-white' : 'text-neutral-600 hover:bg-neutral-100'
                }`}
              >
                DIN A4 Vertical
              </button>
            </div>
          </div>

          {/* Hoja DIN A4 Imprimible */}
          <div className="overflow-y-auto flex-1 bg-neutral-200/70 p-4 sm:p-6">
            <div
              ref={sheetRef}
              className={`criba-printable-sheet mx-auto bg-white shadow-lg border border-neutral-300 p-6 sm:p-8 text-neutral-900 space-y-5 ${
                orientation === 'landscape' ? 'max-w-[297mm]' : 'max-w-[210mm]'
              }`}
            >
              {/* Membrete institucional */}
              <div className="flex items-start justify-between gap-4 pb-4 border-b-2 border-brand-900">
                <div className="space-y-1">
                  <p className="text-2xs font-bold uppercase tracking-wider text-brand-800">
                    {fundacion.nombreFundacion || 'Consolación Fundación Educativa'} · Selección y RRHH
                  </p>
                  <h1 className="text-lg sm:text-xl font-black text-neutral-950">
                    Informe de Criba Ordenada — Candidatos Afines (DIN A4)
                  </h1>
                  <p className="text-xs text-neutral-600">
                    <strong>Vacante:</strong> {vacancy.numRegistro || 'Sin registro'} ·{' '}
                    <strong>{vacancy.puestoVacante || (isPasVacancy ? 'Puesto No Docente' : 'Puesto docente')}</strong>
                    {!isPasVacancy && getVacancyEtapas(vacancy).length > 0
                      ? ` (${getVacancyEtapas(vacancy).join(', ')})`
                      : isPasVacancy
                      ? ' (No Docente)'
                      : ''}
                    {!isPasVacancy && (vacancy.primeraTitulacion || vacancy.segundaTitulacion)
                      ? ` · ${[
                          vacancy.primeraTitulacion ? `1ª: ${vacancy.primeraTitulacion}` : null,
                          vacancy.segundaTitulacion ? `2ª: ${vacancy.segundaTitulacion}` : null,
                        ]
                          .filter(Boolean)
                          .join(' / ')}`
                      : ''}
                    {schoolLabel ? ` · ${schoolLabel}` : ''}
                    {zoneLabel ? ` · Zona ${zoneLabel}` : ''}
                  </p>
                </div>
                <div className="text-right text-2xs text-neutral-600 shrink-0 tabular-nums">
                  <p className="font-bold text-neutral-900">Emitido: {emissionDate}</p>
                  <p>Resultados filtrados: {evaluations.length}</p>
                </div>
              </div>

              {/* Resumen de criterios aplicados */}
              <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 text-xs space-y-1">
                <p className="font-bold text-neutral-800">
                  {isPasVacancy
                    ? 'Criterios de criba aplicados (Vacantes No Docentes · Búsqueda por palabras en CV / PDF, sin Etapas, Asignaturas, Idiomas ni DECA):'
                    : 'Criterios de criba aplicados (Orden estricto 1 → 6):'}
                </p>
                <p className="text-neutral-700 leading-relaxed">{activeStepsSummary}</p>
              </div>

              {/* Tabla de candidatos */}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-2xs">
                  <thead>
                    <tr className="bg-brand-950 text-white">
                      <th className="py-2 px-2 font-bold border border-brand-900 text-center w-8">#</th>
                      <th className="py-2 px-2.5 font-bold border border-brand-900">Candidato/a</th>
                      <th className="py-2 px-2.5 font-bold border border-brand-900">Residencia y proximidad</th>
                      {includeContact && (
                        <th className="py-2 px-2.5 font-bold border border-brand-900">Contacto</th>
                      )}
                      <th className="py-2 px-2.5 font-bold border border-brand-900">
                        {isPasVacancy ? 'CV (PDF) y Exp.' : 'Titulación y Exp.'}
                      </th>
                      <th className="py-2 px-2.5 font-bold border border-brand-900">
                        {isPasVacancy ? 'Criba No Docente (Zona / PDF)' : 'Criba 1→6 e Idiomas'}
                      </th>
                      {includeInterests && (
                        <th className="py-2 px-2.5 font-bold border border-brand-900">Colegios de interés</th>
                      )}
                      <th className="py-2 px-2 font-bold border border-brand-900 text-center">Afinidad</th>
                    </tr>
                  </thead>
                  <tbody>
                    {evaluations.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-8 text-center text-neutral-500 border border-neutral-200">
                          No hay candidatos en la criba actual.
                        </td>
                      </tr>
                    ) : (
                      evaluations.map((ev, idx) => {
                        const isAssigned = assignedCandidateIds.includes(ev.candidate.id);
                        const phone = ev.detailed?.personal?.telefono || ev.candidate.phone || '—';
                        const email = ev.detailed?.personal?.email || ev.candidate.email || '—';
                        const idiomasDesc = isPasVacancy
                          ? ''
                          : [
                              ev.hasCatalan ? `Cat/Val: ${ev.catalanLevel}` : null,
                              ev.catalanUnverified ? 'Cat/Val: sin comprobar' : null,
                              ev.hasIngles ? `Inglés: ${ev.inglesLevel}` : null,
                              ev.hasFrances ? `Francés: ${ev.francesLevel}` : null,
                            ]
                              .filter(Boolean)
                              .join(' · ');

                        return (
                          <tr
                            key={ev.candidate.id}
                            className={idx % 2 === 0 ? 'bg-white' : 'bg-neutral-50/70'}
                          >
                            <td className="py-2 px-2 border border-neutral-200 text-center font-mono font-bold text-neutral-600">
                              {idx + 1}
                            </td>
                            <td className="py-2 px-2.5 border border-neutral-200 align-top">
                              <p className="font-bold text-neutral-950">{ev.candidate.name}</p>
                              {isAssigned && (
                                <span className="inline-block mt-0.5 text-2xs font-bold text-purple-800 bg-purple-100 px-1.5 py-0.5 rounded">
                                  Asignado a vacante
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-2.5 border border-neutral-200 align-top">
                              <span className="inline-flex items-start gap-1 text-neutral-800 font-medium">
                                <MapPin className="w-3 h-3 text-brand-700 shrink-0 mt-0.5" />
                                <span>{ev.candidateResidence || 'No especificada'}</span>
                              </span>
                              {ev.residenceProximityTier > 0 && (
                                <p className="text-2xs font-bold text-teal-800 mt-0.5 pl-4">
                                  {ev.residenceProximityLabel}
                                </p>
                              )}
                            </td>
                            {includeContact && (
                              <td className="py-2 px-2.5 border border-neutral-200 align-top text-neutral-700">
                                <p className="font-mono">{phone}</p>
                                <p className="break-all text-2xs text-neutral-600">{email}</p>
                              </td>
                            )}
                            <td className="py-2 px-2.5 border border-neutral-200 align-top">
                              <p className="font-semibold text-neutral-900">
                                {isPasVacancy
                                  ? ev.cvKeywordSnippet || ev.candidateTitulacion
                                  : ev.candidateTitulacion}
                              </p>
                              <p className="text-2xs text-neutral-600">
                                {experienceLabel(ev.candidateExperienceYears)}
                                {!isPasVacancy ? ` · ${ev.candidateEtapas.join(', ') || 'Sin etapa'}` : ''}
                              </p>
                            </td>
                            <td className="py-2 px-2.5 border border-neutral-200 align-top space-y-0.5">
                              {isPasVacancy ? (
                                <>
                                  <p className="text-2xs font-semibold text-neutral-800">
                                    {ev.passesZona ? '✓' : '✕'} 1. Zona ·{' '}
                                    {ev.passesPasRole
                                      ? ev.hasPasProfileSignal
                                        ? '✓ No Docente'
                                        : '✓ Sin docencia'
                                      : '✕ Docente'}{' '}
                                    ·{' '}
                                    {ev.cvKeywordTokens.length > 0
                                      ? ev.matchedCvInPdf
                                        ? `✓ En PDF (${ev.matchedCvKeywords.join(', ')})`
                                        : ev.matchedCvKeywords.length > 0
                                        ? `✓ En perfil (${ev.matchedCvKeywords.join(', ')})`
                                        : ev.hasCvPdfText
                                        ? '✕ Sin palabras en PDF'
                                        : '– PDF pendiente'
                                      : ev.hasCvPdfText
                                      ? '✓ PDF leído'
                                      : '– PDF pendiente'}
                                  </p>
                                </>
                              ) : (
                                <p className="text-2xs font-semibold text-neutral-800">
                                  {ev.passesZona ? '✓' : '✕'} 1. Col. ·{' '}
                                  {ev.passesZonaResidencia ? '✓' : '✕'} 2. Z.Res. ·{' '}
                                  {ev.etapaMatch ? '✓' : '✕'} 3. Etapa ·{' '}
                                  {ev.specialtyMatch ? '✓' : '✕'} 4. Tit. ·{' '}
                                  {ev.passesMaster ? (ev.hasMaster ? '✓' : '–') : '✕'} 5. Máster ·{' '}
                                  {ev.passesIdiomas ? (ev.languagesCount > 0 ? '✓' : '–') : '✕'} 6. Idiomas
                                </p>
                              )}
                              {!isPasVacancy && idiomasDesc && (
                                <p className="text-2xs text-emerald-800 font-medium">{idiomasDesc}</p>
                              )}
                            </td>
                            {includeInterests && (
                              <td className="py-2 px-2.5 border border-neutral-200 align-top text-2xs text-neutral-700">
                                {ev.candidateInterestSchools.slice(0, 4).join(', ') || 'Sin centros declarados'}
                                {ev.candidateInterestSchools.length > 4
                                  ? ` (+${ev.candidateInterestSchools.length - 4})`
                                  : ''}
                              </td>
                            )}
                            <td className="py-2 px-2 border border-neutral-200 text-center align-top tabular-nums">
                              <span
                                className={`inline-block px-2 py-0.5 rounded font-bold ${
                                  ev.passesCore6Criba && ev.passesExperiencia
                                    ? 'bg-emerald-100 text-emerald-900'
                                    : 'bg-amber-100 text-amber-900'
                                }`}
                              >
                                {ev.afinidad}%
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {includeFirma && (
                <div className="pt-4 grid grid-cols-2 gap-8 text-xs text-neutral-700 border-t border-neutral-200">
                  <div>
                    <p className="font-bold text-neutral-900 mb-8">Responsable de Selección / RRHH:</p>
                    <div className="border-t border-neutral-400 pt-1 text-2xs">
                      Firma y fecha ({emissionDate})
                    </div>
                  </div>
                  <div>
                    <p className="font-bold text-neutral-900 mb-8">Vº Bº Dirección del Centro:</p>
                    <div className="border-t border-neutral-400 pt-1 text-2xs">
                      Firma y sello ({schoolLabel || 'Colegio Consolación'})
                    </div>
                  </div>
                </div>
              )}

              <div className="pt-2 border-t border-neutral-200 flex items-center justify-between text-2xs text-neutral-500">
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
                  Documentación confidencial RGPD · {fundacion.nombreFundacion || 'Consolación Fundación Educativa'}
                </span>
                <span>Formato DIN A4 · Generado el {emissionDate}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
