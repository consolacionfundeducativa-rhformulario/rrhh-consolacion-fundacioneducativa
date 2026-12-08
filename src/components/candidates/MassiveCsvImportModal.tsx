/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from 'react';
import {
  X,
  FileSpreadsheet,
  Upload,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  ArrowRight,
  Database,
  ExternalLink,
  Layers,
  GraduationCap,
  RefreshCw,
  FolderOpen,
  ClipboardPaste,
  FileText
} from 'lucide-react';
import { ArchiveRecordCandidate, Candidate, CandidateDetailed, ThemeConfig } from '../../types';
import {
  parseDelimitedText,
  convertCsvRowsToCandidates,
  ParsedCsvCandidate,
  decodeCsvBuffer
} from '../../utils/csvParser';
import {
  deduplicateIncomingBatch,
  DeduplicatedBatchResult,
} from '../../utils/candidateDuplicates';
import {
  fetchAppRecords,
  fetchCandidatesDetailedBatchFromSupabase,
  fetchCandidatesFromSupabase,
  invalidateCandidatesCache,
  isSupabaseConfigured,
} from '../../services/supabase';
import {
  batchUpsertCandidates,
  BatchImportProgress
} from '../../services/supabaseData';

interface MassiveCsvImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  theme: ThemeConfig;
  onSuccess: (count: number) => void;
  existingCount?: number;
  existingCandidates?: Candidate[];
  detailedMap?: Record<string, CandidateDetailed>;
  archivedCandidates?: ArchiveRecordCandidate[];
}

const SAMPLE_CSV_CONTENT = `Marca temporal,DNI , ,Nombre,Fecha de nacimiento,Teléfono de contacto,Email de contacto,Ciudad de residencia,Provincia,1ª Titulación: Estudios de Grado/Licenciatura,Universidad 1ª Titulación,Año de finalización 1ª Titulación,2ª Titulación (opcional): Estudios de Grado/Licenciatura,Universidad 2ª Titulación,Año de finalización 2ª Titulación,Especialidad Maestro/a en Educación Infantil,Especialidad Maestro/a en Educación Primaria,Estudios de Máster,Universidad del Máster,Año de finalización del Máster,DECA,Nivel de Idiomas (acreditados) [Inglés],Nivel de Idiomas (acreditados) [Francés],Nivel de Idiomas (acreditados) [Catalán],Nivel de Idiomas (acreditados) [Valenciano],Certificación del Inglés (entidad/instituto/organización que acredita el título),Certificado de capacitación para la enseñanza de idiomas,¿Has realizado prácticas curriculares en alguno de nuestros centros?,"En caso afirmativo en la pregunta anterior, por favor indica el centro",Vinculación con la familia Consolación,Etapa,Colegio(s) de interés ,Nombre de la vacante (si aplica),¿Cómo has conocido la oferta?,Acepto la Política de Privacidad y la Ley Orgánica de Protección de Datos ,,Mi CV
1/01/2021 10:03:42,45839359Z,CALLADO CERRILLO,VANESA,15/06/1992,679577470,vacace92@gmail.com,Villena,Alicante,Maestro/a Educación Infantil,UNIVERSIDAD DE ALICANTE,2015,,,,,,,,,Sí,B2,,,C1,BRITISH COUNCIL,Valenciano,No,,Ninguna,Educación Infantil,"Alcora, Burriana, Castellón de la Plana, Nules, Onda, Vila-real, Benicarló, Vinaroz, Tortosa, Reus, Caravaca, Espinardo, Quintanar de la Orden, Villacañas, Zaragoza, Madrid, Ciudadela",,Página web del centro,"Sí, acepto",,https://drive.google.com/open?id=1qDDNBsWvutmyrbQlpRsJUN0lm1MhbEhq
2/01/2021 11:48:12,48854852T,García Buendía,María José,15/11/1996,675760996,mariajogarcia.96@gmail.com,Murcia,Murcia,Maestro/a en Educación Primaria,Universidad Católica San Antonio de Murcia (UCAM),2018,,,,,Inglés,Máster en Neuropsicología y Educación,Universidad Internacional de La Rioja (UNIR),2020,Sí,B2,,,,Cambridge y Escuela Oficial de Idiomas,Inglés,No,,Ninguna,Educación Primaria,"Caravaca, Espinardo",,"No hay oferta, incluyo mi CV en la base de datos para futuras vacantes","Sí, acepto",,https://drive.google.com/open?id=1lgnbQzJI98O6arU2alcO7MiZnlj3xHaY
2/01/2021 12:23:22,48659679M,González Serrano,Ana Isabel,19/10/1995,608141437,serranogon.ana@gmail.com,Murcia,Murcia,Maestro/a en Educación Primaria,Universidad Católica de San Antonio,2019,,,,Inglés,Audición y Lenguaje,,,,Sí,B2,,,,UCAM,Inglés,No,,Ninguna,Educación Primaria,Espinardo,,"No hay oferta, incluyo mi CV en la base de datos para futuras vacantes","Sí, acepto",,https://drive.google.com/open?id=16S-RNGwkLQi_r_hAnUgUH_DKTWnBYHTT`;

export const MassiveCsvImportModal: React.FC<MassiveCsvImportModalProps> = ({
  isOpen,
  onClose,
  theme,
  onSuccess,
  existingCount = 0,
  existingCandidates = [],
  detailedMap = {},
  archivedCandidates = [],
}) => {
  const [inputMode, setInputMode] = useState<'file' | 'paste'>('file');
  const [rawText, setRawText] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [parsedCandidates, setParsedCandidates] = useState<ParsedCsvCandidate[]>([]);
  const [parseErrors, setParseErrors] = useState<string[]>([]);
  const [dedupePreviewStats, setDedupePreviewStats] = useState<DeduplicatedBatchResult['stats'] | null>(null);

  // Ingestion status
  const [isImporting, setIsImporting] = useState(false);
  const [importProgress, setImportProgress] = useState<BatchImportProgress | null>(null);
  const [importResult, setImportResult] = useState<{
    successCount: number;
    errorCount: number;
    errors: string[];
    dedupeStats?: DeduplicatedBatchResult['stats'];
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleProcessText = (content: string, name?: string) => {
    setIsParsing(true);
    setParseErrors([]);
    setImportResult(null);
    setImportProgress(null);

    // Yield to let UI show loading state
    setTimeout(() => {
      try {
        const rows = parseDelimitedText(content);
        const { candidates, errors } = convertCsvRowsToCandidates(rows, existingCount + 1);
        setParsedCandidates(candidates);
        setParseErrors(errors);
        if (candidates.length > 0) {
          const preview = deduplicateIncomingBatch(
            candidates.map((c) => ({ summary: c.summary, detailed: c.detailed, formRawData: c.raw })),
            existingCandidates,
            detailedMap,
            archivedCandidates
          );
          setDedupePreviewStats(preview.stats);
        } else {
          setDedupePreviewStats(null);
        }
        if (name) setFileName(name);
      } catch (err) {
        console.error(err);
        setParseErrors([
          `Error al parsear el archivo CSV: ${err instanceof Error ? err.message : String(err)}`
        ]);
      } finally {
        setIsParsing(false);
      }
    }, 40);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      const buffer = event.target?.result as ArrayBuffer;
      const text = decodeCsvBuffer(buffer);
      setRawText(text);
      handleProcessText(text, file.name);
    };
    reader.readAsArrayBuffer(file);
  };

  const handleLoadOfficialCsv = async () => {
    setIsParsing(true);
    setParseErrors([]);
    setFileName('2026_Portal_de_empleo_revisado.csv');
    try {
      const resp = await fetch('/assets/aistudio/2026_Portal_de_empleo_revisado_9945c064.csv');
      const buffer = await resp.arrayBuffer();
      const text = decodeCsvBuffer(buffer);
      setRawText(text);
      handleProcessText(text, '2026_Portal_de_empleo_revisado.csv (4.406 aspirantes)');
    } catch (err: any) {
      console.error(err);
      setParseErrors([`Error al cargar el archivo del sistema: ${err?.message || String(err)}`]);
      setIsParsing(false);
    }
  };

  const handleLoadPortal8Csv = async () => {
    setIsParsing(true);
    setParseErrors([]);
    setFileName('wwwPortal de empleo (8).csv');
    try {
      const resp = await fetch('/assets/aistudio/wwwPortal_de_empleo__8__c515773b.csv');
      const buffer = await resp.arrayBuffer();
      const text = decodeCsvBuffer(buffer);
      setRawText(text);
      handleProcessText(text, 'wwwPortal de empleo (8).csv (18 registros)');
    } catch (err: any) {
      console.error(err);
      setParseErrors([`Error al cargar Portal de empleo (8): ${err?.message || String(err)}`]);
      setIsParsing(false);
    }
  };

  const handleLoadSample = () => {
    setFileName('ejemplo_formulario_consolacion.csv');
    setRawText(SAMPLE_CSV_CONTENT);
    handleProcessText(SAMPLE_CSV_CONTENT, 'ejemplo_formulario_consolacion.csv');
  };

  const handleStartImport = async () => {
    if (parsedCandidates.length === 0) return;

    const chunkSize = 500;

    setIsImporting(true);
    setImportProgress({
      total: parsedCandidates.length,
      processed: 0,
      currentBatch: 0,
      totalBatches: Math.ceil(parsedCandidates.length / chunkSize),
      percentage: 0
    });

    try {
      let liveCandidates = existingCandidates;
      let liveDetailedMap = detailedMap;
      let liveArchived = archivedCandidates;

      if (isSupabaseConfigured()) {
        try {
          invalidateCandidatesCache();
          const [activeRes, detailedBatchRes, archRes] = await Promise.all([
            fetchCandidatesFromSupabase({ forceRefresh: true }),
            fetchCandidatesDetailedBatchFromSupabase({ forceRefresh: true }),
            fetchAppRecords<ArchiveRecordCandidate>('archived_candidates').catch(() => liveArchived),
          ]);
          liveCandidates = activeRes.candidates;
          liveDetailedMap = detailedBatchRes;
          liveArchived = archRes;
        } catch {
          // Fallback to props if network check fails
        }
      }

      const rawPayload = parsedCandidates.map((c) => ({
        summary: c.summary,
        detailed: c.detailed,
        formRawData: c.raw
      }));

      const deduped = deduplicateIncomingBatch(
        rawPayload,
        liveCandidates,
        liveDetailedMap,
        liveArchived
      );
      setDedupePreviewStats(deduped.stats);

      const res = await batchUpsertCandidates(deduped.records, (p) => {
        setImportProgress({
          total: p.total,
          processed: p.processed,
          currentBatch: Math.ceil(p.processed / chunkSize),
          totalBatches: Math.ceil(p.total / chunkSize),
          percentage: p.percentage,
          currentCandidateName: p.currentName
        });
      });

      setImportResult({
        successCount: res.successCount,
        errorCount: res.errorCount,
        errors: res.errors,
        dedupeStats: deduped.stats,
      });

      if (res.successCount > 0) {
        window.dispatchEvent(new Event('supabase_candidates_updated'));
        onSuccess(res.successCount);
      }
    } catch (e) {
      console.error(e);
      setParseErrors([
        `Fallo crítico durante la importación: ${e instanceof Error ? e.message : String(e)}`
      ]);
    } finally {
      setIsImporting(false);
    }
  };

  const resetAll = () => {
    setParsedCandidates([]);
    setParseErrors([]);
    setDedupePreviewStats(null);
    setImportProgress(null);
    setImportResult(null);
    setRawText('');
    setFileName(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-4xl w-full p-6 sm:p-8 shadow-2xl border border-neutral-200 animate-in fade-in zoom-in-95 duration-200 my-auto flex flex-col max-h-[92vh]">
        {/* Header Bar */}
        <div className="flex items-start justify-between pb-4 border-b border-neutral-100 shrink-0">
          <div className="flex items-center gap-3.5">
            <div className="p-3.5 rounded-2xl bg-gradient-to-tr from-purple-700 to-indigo-600 text-white shadow-md shadow-purple-500/25 shrink-0">
              <FileSpreadsheet className="w-6 h-6 text-amber-300" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-xl sm:text-2xl font-black text-neutral-950 tracking-tight">
                  Importador Masivo CSV (hasta 5.000 filas)
                </h3>
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-md border border-emerald-300 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                  <span>Base de datos Supabase</span>
                </span>
              </div>
              <p className="text-xs sm:text-sm text-neutral-600 font-medium mt-0.5">
                Importación directa a Supabase PostgreSQL, procesada por lotes.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={isImporting}
            className="p-2 text-neutral-400 hover:text-neutral-700 rounded-xl hover:bg-neutral-100 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Center Body */}
        <div className="flex-1 overflow-y-auto py-5 space-y-6 pr-1">
          {/* Step 1: Input controls if not yet imported */}
          {!importResult && (
            <div className="space-y-4">
              {/* Mode switch */}
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex bg-neutral-100 p-1 rounded-xl text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setInputMode('file')}
                    className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg transition-all cursor-pointer ${
                      inputMode === 'file'
                        ? 'bg-white text-neutral-900 shadow-xs font-black'
                        : 'text-neutral-500 hover:text-neutral-900'
                    }`}
                  >
                    <Upload className="w-4 h-4" />
                    <span>Subir archivo (.csv / .tsv)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setInputMode('paste')}
                    className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg transition-all cursor-pointer ${
                      inputMode === 'paste'
                        ? 'bg-white text-neutral-900 shadow-xs font-black'
                        : 'text-neutral-500 hover:text-neutral-900'
                    }`}
                  >
                    <ClipboardPaste className="w-4 h-4" />
                    <span>Pegar texto / filas</span>
                  </button>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={handleLoadPortal8Csv}
                    className="flex items-center gap-1.5 text-xs font-black text-indigo-800 hover:text-indigo-950 bg-indigo-50 hover:bg-indigo-100 px-3 py-1.5 rounded-lg border border-indigo-300 transition-all cursor-pointer shadow-xs active:scale-98"
                    title="Carga directamente la hoja de cálculo adjunta (wwwPortal de empleo (8).csv)"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Cargar Portal de empleo (8) (18 filas)</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleLoadOfficialCsv}
                    className="flex items-center gap-1.5 text-xs font-black text-emerald-800 hover:text-emerald-950 bg-emerald-50 hover:bg-emerald-100 px-3.5 py-1.5 rounded-lg border border-emerald-300 transition-all cursor-pointer shadow-xs active:scale-98"
                    title="Carga directamente el archivo oficial con 4.406 aspirantes docentes"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Cargar archivo 2026 (4.406 candidatos)</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleLoadSample}
                    className="flex items-center gap-1.5 text-xs font-semibold text-neutral-600 hover:text-neutral-900 bg-neutral-50 hover:bg-neutral-100 px-2.5 py-1.5 rounded-lg border border-neutral-200 transition-all cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    <span>Ejemplo (3 filas)</span>
                  </button>
                </div>
              </div>

              {inputMode === 'file' ? (
                /* Drag and drop upload zone */
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-3xl p-8 text-center cursor-pointer transition-all hover:bg-neutral-50 ${
                    fileName
                      ? 'border-purple-500 bg-purple-50/20'
                      : 'border-neutral-300 hover:border-neutral-400'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv,.tsv,.txt"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <div className="w-14 h-14 rounded-2xl bg-purple-100 text-purple-700 flex items-center justify-center mx-auto mb-3">
                    <Upload className="w-7 h-7" />
                  </div>
                  {fileName ? (
                    <div>
                      <p className="font-black text-base text-purple-950">{fileName}</p>
                      <p className="text-xs text-neutral-500 mt-1">
                        Archivo cargado y analizado · Haz clic para cambiar de archivo
                      </p>
                    </div>
                  ) : (
                    <div>
                      <p className="font-black text-base text-neutral-900">
                        Arrastra aquí tu archivo CSV o haz clic para seleccionar
                      </p>
                      <p className="text-xs text-neutral-500 mt-1 max-w-md mx-auto">
                        Compatible con exportaciones de Google Forms, Google Sheets y Excel. Admite hasta 5.000 líneas con comas, comillas y saltos.
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                /* Direct paste textarea */
                <div className="space-y-2">
                  <textarea
                    rows={6}
                    value={rawText}
                    onChange={(e) => {
                      setRawText(e.target.value);
                      handleProcessText(e.target.value, 'pegado_manual.csv');
                    }}
                    placeholder="Pega aquí el contenido con las cabeceras (o selección de filas copiadas directamente de Google Sheets o Excel)..."
                    className="w-full p-4 rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-purple-600 text-xs font-mono text-neutral-900 bg-neutral-50/60 leading-relaxed"
                  />
                </div>
              )}
            </div>
          )}

          {/* Parse errors banner */}
          {parseErrors.length > 0 && (
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs space-y-1">
              <div className="flex items-center gap-2 font-black">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>Advertencias durante el análisis del archivo:</span>
              </div>
              <ul className="list-disc list-inside pl-1 space-y-0.5">
                {parseErrors.map((err, idx) => (
                  <li key={idx}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Step 2: Pre-flight Summary Chips */}
          {parsedCandidates.length > 0 && !importResult && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-2xl bg-neutral-50 border border-neutral-200/90">
                  <span className="text-[10px] font-black uppercase tracking-wider text-neutral-500 block">
                    Total Filas Válidas
                  </span>
                  <span className="text-2xl font-black text-neutral-950 font-mono mt-0.5 block">
                    {parsedCandidates.length.toLocaleString()}
                  </span>
                </div>

                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200">
                  <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 block">
                    Con DECA Acreditada
                  </span>
                  <span className="text-2xl font-black text-emerald-900 font-mono mt-0.5 block">
                    {parsedCandidates.filter((c) => c.detailed.titulacion.master.deca).length.toLocaleString()}
                  </span>
                </div>

                <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200">
                  <span className="text-[10px] font-black uppercase tracking-wider text-blue-700 block">
                    Con Idiomas B2/C1
                  </span>
                  <span className="text-2xl font-black text-blue-900 font-mono mt-0.5 block">
                    {parsedCandidates.filter((c) => c.summary.bilingualLevel && !['B1', 'No especificado'].includes(c.summary.bilingualLevel)).length.toLocaleString()}
                  </span>
                </div>

                <div className="p-3.5 rounded-2xl bg-purple-50 border border-purple-200">
                  <span className="text-[10px] font-black uppercase tracking-wider text-purple-700 block">
                    Enlace CV Drive
                  </span>
                  <span className="text-2xl font-black text-purple-900 font-mono mt-0.5 block">
                    {parsedCandidates.filter((c) => c.detailed.driveFolderUrl).length.toLocaleString()}
                  </span>
                </div>
              </div>

              {dedupePreviewStats && (
                <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div className="space-y-0.5">
                    <span className="font-bold text-sky-950 block">
                      Control automático de duplicados por DNI y Email activo
                    </span>
                    <p className="text-sky-800">
                      Se conservarán las valoraciones, notas y entrevistas previas al actualizar expedientes existentes.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <span className="px-2.5 py-1 rounded-lg bg-white border border-sky-200 font-bold text-emerald-800">
                      {dedupePreviewStats.newCount.toLocaleString()} nuevos
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-white border border-sky-200 font-bold text-blue-800">
                      {dedupePreviewStats.updatedExistingCount.toLocaleString()} fusionados con BD
                    </span>
                    {dedupePreviewStats.mergedWithinFileCount > 0 && (
                      <span className="px-2.5 py-1 rounded-lg bg-white border border-amber-200 font-bold text-amber-800">
                        {dedupePreviewStats.mergedWithinFileCount.toLocaleString()} duplicados internos unificados
                      </span>
                    )}
                    {dedupePreviewStats.matchedInArchiveCount > 0 && (
                      <span className="px-2.5 py-1 rounded-lg bg-white border border-teal-200 font-bold text-teal-800">
                        {dedupePreviewStats.matchedInArchiveCount.toLocaleString()} con historial en Archivo/Bolsa
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* Sample Table Preview (First 5 records) */}
              <div className="border border-neutral-200 rounded-2xl overflow-hidden shadow-2xs">
                <div className="bg-neutral-100/90 px-4 py-2.5 border-b border-neutral-200 flex items-center justify-between text-xs font-black text-neutral-700">
                  <span>Vista Previa de los Primeros Registros (5 de {parsedCandidates.length})</span>
                  <span className="font-mono font-medium text-neutral-500">Mapeo Verificado</span>
                </div>
                <div className="overflow-x-auto max-h-56">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-neutral-50 text-[10px] font-black uppercase tracking-wider text-neutral-500 border-b border-neutral-200">
                        <th className="py-2.5 pl-4 pr-2">DNI</th>
                        <th className="py-2.5 px-3">Nombre Completo</th>
                        <th className="py-2.5 px-3">Titulación</th>
                        <th className="py-2.5 px-2 text-center">DECA</th>
                        <th className="py-2.5 px-2">Idiomas</th>
                        <th className="py-2.5 px-3">Colegios de Interés</th>
                        <th className="py-2.5 pr-4 text-right">CV Drive</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100 font-medium">
                      {parsedCandidates.slice(0, 5).map((cand, idx) => (
                        <tr key={cand.summary.id || idx} className="hover:bg-neutral-50/80">
                          <td className="py-2 pl-4 pr-2 font-mono font-bold text-neutral-900">
                            {cand.detailed.personal.dni || 'Sin DNI'}
                          </td>
                          <td className="py-2 px-3 font-bold text-neutral-950">
                            {cand.summary.name}
                          </td>
                          <td className="py-2 px-3 text-neutral-700 truncate max-w-xs" title={cand.summary.education}>
                            {cand.summary.education}
                          </td>
                          <td className="py-2 px-2 text-center">
                            {cand.detailed.titulacion.master.deca ? (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                Sí
                              </span>
                            ) : (
                              <span className="text-neutral-400 text-[10px]">No</span>
                            )}
                          </td>
                          <td className="py-2 px-2 text-blue-700 font-bold">
                            {cand.summary.bilingualLevel || 'B2'}
                          </td>
                          <td className="py-2 px-3 text-neutral-600 truncate max-w-xs">
                            {cand.detailed.postulaA.colegiosInteres?.join(', ') || 'Todos'}
                          </td>
                          <td className="py-2 pr-4 text-right">
                            {cand.detailed.driveFolderUrl ? (
                              <a
                                href={cand.detailed.driveFolderUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-bold text-purple-700 hover:text-purple-900 hover:underline"
                              >
                                <span>Ver CV</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            ) : (
                              <span className="text-neutral-400 text-[10px]">-</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* Step 3: Live Progress during Ingestion */}
          {isImporting && importProgress && (
            <div className="p-6 rounded-3xl bg-neutral-900 text-white space-y-4 shadow-xl">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-purple-600 text-white flex items-center justify-center animate-spin">
                    <RefreshCw className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-black text-sm text-white">
                      Escribiendo lotes en Supabase...
                    </h4>
                    <p className="text-xs text-neutral-400 mt-0.5">
                      Lote {importProgress.currentBatch} de {importProgress.totalBatches} ({importProgress.processed.toLocaleString()} de {importProgress.total.toLocaleString()} aspirantes)
                    </p>
                  </div>
                </div>
                <span className="font-mono font-black text-2xl text-amber-400">
                  {importProgress.percentage}%
                </span>
              </div>

              {/* Progress bar */}
              <div className="w-full bg-neutral-800 rounded-full h-3.5 overflow-hidden p-0.5 border border-neutral-700">
                <div
                  className="bg-gradient-to-r from-purple-500 to-indigo-400 h-full rounded-full transition-all duration-200"
                  style={{ width: `${importProgress.percentage}%` }}
                />
              </div>

              {importProgress.currentCandidateName && (
                <p className="text-[11px] text-neutral-400 truncate">
                  Último registro procesado: <strong className="text-white">{importProgress.currentCandidateName}</strong>
                </p>
              )}
            </div>
          )}

          {/* Step 4: Import Result Screen (Error, Warning or Success) */}
          {importResult && (
            <div>
              {importResult.successCount === 0 ? (
                /* Total Failure / Quota Exceeded Card */
                <div className="p-8 rounded-3xl bg-rose-50 border-2 border-rose-300 text-center space-y-4 my-2">
                  <div className="w-16 h-16 rounded-full bg-rose-600 text-white flex items-center justify-center mx-auto shadow-lg shadow-rose-600/30">
                    <AlertTriangle className="w-9 h-9" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-2xl font-black text-rose-950">
                      Error en la Importación Masiva
                    </h4>
                    <p className="text-sm text-rose-800 max-w-lg mx-auto">
                      No se ha podido guardar ningún registro en Supabase (<strong>{importResult.errorCount.toLocaleString()} aspirantes rechazados</strong>).
                    </p>
                  </div>

                  {/* Errors display */}
                  {importResult.errors && importResult.errors.length > 0 && (
                    <div className="text-left bg-white/90 p-4 rounded-2xl border border-rose-200 text-xs font-mono text-rose-900 max-h-40 overflow-y-auto space-y-1">
                      <p className="font-bold text-rose-950 uppercase font-sans text-[11px]">
                        Diagnóstico de importación:
                      </p>
                      {importResult.errors.slice(0, 5).map((err, i) => (
                        <p key={i} className="text-rose-700 break-words">• {err}</p>
                      ))}
                    </div>
                  )}

                  <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={resetAll}
                      className="px-6 py-2.5 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-bold text-xs transition-colors cursor-pointer"
                    >
                      Reintentar importación
                    </button>
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-5 py-2.5 rounded-xl bg-neutral-200 hover:bg-neutral-300 text-neutral-800 font-bold text-xs transition-colors cursor-pointer"
                    >
                      Cerrar
                    </button>
                  </div>
                </div>
              ) : importResult.errorCount > 0 ? (
                /* Partial Import Card */
                <div className="p-8 rounded-3xl bg-amber-50 border-2 border-amber-300 text-center space-y-4 my-2">
                  <div className="w-16 h-16 rounded-full bg-amber-500 text-white flex items-center justify-center mx-auto shadow-lg shadow-amber-500/30">
                    <AlertTriangle className="w-9 h-9" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-2xl font-black text-amber-950">
                      Importación Parcial ({importResult.successCount.toLocaleString()} guardados)
                    </h4>
                    <p className="text-sm text-amber-800 max-w-lg mx-auto">
                      Se han guardado con éxito <strong>{importResult.successCount.toLocaleString()}</strong> candidatos, pero{' '}
                      <strong>{importResult.errorCount.toLocaleString()}</strong> no pudieron escribirse (posible límite de cuota diaria alcanzado).
                    </p>
                  </div>

                  <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-6 py-2.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-white font-bold text-xs transition-colors cursor-pointer"
                    >
                      Ver registros guardados en el Directorio
                    </button>
                    <button
                      type="button"
                      onClick={resetAll}
                      className="px-5 py-2.5 rounded-xl bg-white border border-amber-300 text-amber-900 font-bold text-xs transition-colors cursor-pointer"
                    >
                      Probar de nuevo
                    </button>
                  </div>
                </div>
              ) : (
                /* Complete Success Card */
                <div className="p-8 rounded-3xl bg-emerald-50 border-2 border-emerald-300 text-center space-y-4 my-2">
                  <div className="w-16 h-16 rounded-full bg-emerald-600 text-white flex items-center justify-center mx-auto shadow-lg shadow-emerald-600/30">
                    <CheckCircle2 className="w-9 h-9" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-2xl font-black text-emerald-950">
                      ¡Importación Masiva Completada con Éxito!
                    </h4>
                    <p className="text-sm text-emerald-800 max-w-lg mx-auto">
                      Se han sincronizado{' '}
                      <strong className="font-black">{importResult.successCount.toLocaleString()}</strong> expedientes
                      docentes en Supabase
                      {importResult.dedupeStats
                        ? ` (${importResult.dedupeStats.newCount.toLocaleString()} nuevos · ${importResult.dedupeStats.updatedExistingCount.toLocaleString()} actualizados por DNI/Email · ${importResult.dedupeStats.mergedWithinFileCount.toLocaleString()} duplicados del CSV unificados).`
                        : ' listos para consulta, baremación y selección.'}
                    </p>
                  </div>

                  <div className="pt-3 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-6 py-3 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white font-black text-sm shadow-md shadow-emerald-700/20 cursor-pointer transition-all flex items-center gap-2"
                    >
                      <span>Ver Candidatos en el Directorio</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={resetAll}
                      className="px-4 py-3 rounded-2xl bg-white hover:bg-neutral-100 text-emerald-900 border border-emerald-300 font-bold text-xs cursor-pointer transition-all"
                    >
                      Importar otro archivo
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="pt-4 border-t border-neutral-100 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <span className="text-xs text-neutral-500 font-medium">
            {parsedCandidates.length > 0 && !importResult
              ? `${parsedCandidates.length.toLocaleString()} candidatos listos para importar`
              : 'Selecciona o pega un archivo para comenzar'}
          </span>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isImporting}
              className="px-4 py-2.5 rounded-xl border border-neutral-300 hover:bg-neutral-100 text-neutral-700 font-bold text-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              Cerrar
            </button>

            {parsedCandidates.length > 0 && !importResult && (
              <button
                type="button"
                onClick={handleStartImport}
                disabled={isImporting}
                className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-black text-xs sm:text-sm shadow-md shadow-purple-700/25 cursor-pointer transition-all active:scale-98 disabled:opacity-50"
              >
                {isImporting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-amber-300" />
                    <span>Importando...</span>
                  </>
                ) : (
                  <>
                    <Database className="w-4 h-4 text-amber-300" />
                    <span>
                      {`Importar ${parsedCandidates.length.toLocaleString()} candidatos a Supabase`}
                    </span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>

    </div>
  );
};
