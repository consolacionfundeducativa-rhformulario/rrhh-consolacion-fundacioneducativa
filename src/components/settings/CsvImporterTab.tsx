import React, { useState, useRef } from 'react';
import {
  FileSpreadsheet,
  Upload,
  CheckCircle2,
  AlertTriangle,
  Database,
  Sparkles,
  Trash2,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  ExternalLink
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

interface CsvImporterTabProps {
  theme: ThemeConfig;
  showToast: (msg: string) => void;
  onCandidatesImported?: () => void;
  existingCandidates?: Candidate[];
  detailedMap?: Record<string, CandidateDetailed>;
  archivedCandidates?: ArchiveRecordCandidate[];
}

const SAMPLE_CSV_CONTENT = `Marca temporal\tDNI \t\tNombre\tFecha de nacimiento\tTeléfono de contacto\tEmail de contacto\tCiudad de residencia\tProvincia\t1ª Titulación: Estudios de Grado/Licenciatura\tUniversidad 1ª Titulación\tAño de finalización 1ª Titulación\t2ª Titulación (opcional): Estudios de Grado/Licenciatura\tUniversidad 2ª Titulación\tAño de finalización 2ª Titulación\tEspecialidad Maestro/a en Educación Infantil\tEspecialidad Maestro/a en Educación Primaria\tEstudios de Máster\tUniversidad del Máster\tAño de finalización del Máster\tDECA\tNivel de Idiomas (acreditados) [Inglés]\tNivel de Idiomas (acreditados) [Francés]\tNivel de Idiomas (acreditados) [Catalán]\tNivel de Idiomas (acreditados) [Valenciano]\tCertificación del Inglés (entidad/instituto/organización que acredita el título)\tCertificado de capacitación para la enseñanza de idiomas\t¿Has realizado prácticas curriculares en alguno de nuestros centros?\tEn caso afirmativo en la pregunta anterior, por favor indica el centro\tVinculación con la familia Consolación\tEtapa\tColegio(s) de interés \tNombre de la vacante (si aplica)\t¿Cómo has conocido la oferta?\tAcepto la Política de Privacidad y la Ley Orgánica de Protección de Datos \t\tMi CV\t\t\t
02/10/2026 10:15:20\t48652391K\t\tLucía Romero Morales\t15/04/1995\t644112233\tlucia.romero@colegiosconsolacion.com\tCastellón de la Plana\tCastellón\tGrado en Magisterio en Educación Primaria\tUniversitat Jaume I (UJI)\t2018\t\t\t\t\tMención en Lengua Extranjera (Inglés)\tMáster Universitario en Innovación Pedagógica\tUniversidad de Valencia\t2020\tSí\tC1\t\t\tC1\tCambridge English: Advanced (CAE)\tCapacitació en Valencià\tSí\tColegio Consolación Castellón\tAntigua Alumna\tPRIM\tColegio Ntra. Sra. Consolación-Castellón\tTutor/a Primaria Bilingüe\tWeb oficial Colegios Consolación\tSí\t\thttps://drive.google.com/file/d/sample-cv-1/view\t\t\t
02/10/2026 11:30:45\t53124890B\t\tMarc Valls Forcadell\t22/09/1992\t655889900\tmarc.valls@colegiosconsolacion.com\tTortosa\tTarragona\tGrado en Matemáticas\tUniversitat de Barcelona\t2015\tGrado en Física\tUniversitat Autònoma de Barcelona\t2018\t\t\tMáster en Profesorado de Secundaria y Bachillerato\tUNIR\t2019\tNo\tB2\tB1\tC2\t\tFirst Certificate in English (FCE)\tCapacitació Docent\tNo\t\tFamiliar de alumno\tSEC\tColegio Ntra. Sra. Consolación-Tortosa\tProfesor/a Matemáticas y Física ESO\tPortal Colejobs\tSí\t\thttps://drive.google.com/file/d/sample-cv-2/view\t\t\t
03/10/2026 09:05:12\t05987321P\t\tBeatriz Sanchis Gómez\t08/11/1997\t611223344\tbeatriz.sanchis@colegiosconsolacion.com\tMadrid\tMadrid\tGrado en Educación Infantil\tUniversidad Complutense de Madrid\t2020\t\t\t\tPsicomotricidad y Estimulación Temprana\t\tMáster en Neuropsicología y Educación\tUniversidad de Navarra\t2022\tSí\tC1\t\t\t\tTrinity College ISE III\tHabilitación Lingüística Comunidad de Madrid\tSí\tColegio Ntra. Sra. Consolación-Madrid\tSimpatizante / Carisma\tINF\tColegio Ntra. Sra. Consolación-Madrid\tMaestra Educación Infantil 3-6 años\tRedes Sociales Institucionales\tSí\t\thttps://drive.google.com/file/d/sample-cv-3/view\t\t\t
03/10/2026 14:20:00\t49120876Z\t\tDavid Ortiz Cárdenas\t03/03/1990\t699334455\tdavid.ortiz@colegiosconsolacion.com\tMurcia\tMurcia\tGrado en Psicología\tUniversidad de Murcia\t2013\t\t\t\t\t\tMáster en Orientación Educativa y Psicopedagogía\tUniversidad de Murcia\t2015\tSí\tB2\t\t\t\tAptis General British Council\t\tNo\t\tNinguna\tSEC\tColegio Ntra. Sra. Consolación-Espinardo, Colegio Ntra. Sra. Consolación-Caravaca\tOrientador/a Educativo\tRecomendación de docente del centro\tSí\t\thttps://drive.google.com/file/d/sample-cv-4/view\t\t\t`;

export const CsvImporterTab: React.FC<CsvImporterTabProps> = ({
  theme,
  showToast,
  onCandidatesImported,
  existingCandidates = [],
  detailedMap = {},
  archivedCandidates = [],
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [fileSize, setFileSize] = useState<string>('');
  const [isParsing, setIsParsing] = useState<boolean>(false);
  const [parsedCandidates, setParsedCandidates] = useState<ParsedCsvCandidate[]>([]);
  const [parseErrors, setParseErrors] = useState<string[]>([]);
  const [dedupeStats, setDedupeStats] = useState<DeduplicatedBatchResult['stats'] | null>(null);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);

  // Ingestion progress
  const [isImporting, setIsImporting] = useState<boolean>(false);
  const [importProgress, setImportProgress] = useState<BatchImportProgress | null>(null);
  const [importCompleted, setImportCompleted] = useState<boolean>(false);
  const [savedCount, setSavedCount] = useState<number>(0);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [searchFilter, setSearchFilter] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const ITEMS_PER_PAGE = 8;

  // Process and tokenize text content from CSV
  const processCsvText = (text: string, name: string, sizeBytes: number) => {
    setIsParsing(true);
    setFileName(name);
    setFileSize((sizeBytes / 1024).toFixed(1) + ' KB');
    setImportCompleted(false);
    setParseErrors([]);

    setTimeout(() => {
      try {
        const rows = parseDelimitedText(text);
        const { candidates, errors } = convertCsvRowsToCandidates(rows, existingCandidates.length + 1);
        setParsedCandidates(candidates);
        setParseErrors(errors);
        if (candidates.length > 0) {
          const preview = deduplicateIncomingBatch(
            candidates.map((c) => ({ summary: c.summary, detailed: c.detailed, formRawData: c.raw })),
            existingCandidates,
            detailedMap,
            archivedCandidates
          );
          setDedupeStats(preview.stats);
        } else {
          setDedupeStats(null);
        }
        setIsParsing(false);
        setCurrentPage(1);
        showToast(`Archivo procesado: se han interpretado ${candidates.length.toLocaleString()} candidatos.`);
      } catch (err: any) {
        setIsParsing(false);
        showToast('Error al leer el archivo CSV: ' + (err.message || 'formato inválido'));
      }
    }, 60);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;
    setFile(selectedFile);
    const reader = new FileReader();
    reader.onload = (event) => {
      const buffer = event.target?.result as ArrayBuffer;
      const text = decodeCsvBuffer(buffer);
      processCsvText(text, selectedFile.name, selectedFile.size);
    };
    reader.readAsArrayBuffer(selectedFile);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const droppedFile = e.dataTransfer.files?.[0];
    if (!droppedFile) return;
    setFile(droppedFile);
    const reader = new FileReader();
    reader.onload = (event) => {
      const buffer = event.target?.result as ArrayBuffer;
      const text = decodeCsvBuffer(buffer);
      processCsvText(text, droppedFile.name, droppedFile.size);
    };
    reader.readAsArrayBuffer(droppedFile);
  };

  const handleLoadSampleData = () => {
    processCsvText(SAMPLE_CSV_CONTENT, 'Prueba_4_filas_Respuestas_Google_Forms.csv', SAMPLE_CSV_CONTENT.length);
  };

  const handleClear = () => {
    setFile(null);
    setFileName('');
    setFileSize('');
    setParsedCandidates([]);
    setParseErrors([]);
    setDedupeStats(null);
    setImportCompleted(false);
    setSavedCount(0);
    setImportProgress(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Import candidate records into Supabase in batches with automatic DNI/Email deduplication.
  const handleExecuteImport = async () => {
    if (parsedCandidates.length === 0) return;

    setIsImporting(true);
    setImportCompleted(false);

    setImportProgress({
      total: parsedCandidates.length,
      processed: 0,
      currentBatch: 1,
      totalBatches: Math.ceil(parsedCandidates.length / 500),
      percentage: 0
    });

    try {
      let liveCandidates = existingCandidates;
      let liveDetailed = detailedMap;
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
          liveDetailed = detailedBatchRes;
          liveArchived = archRes;
        } catch {
          // Fallback to provided props
        }
      }

      const rawPayload = parsedCandidates.map((c) => ({
        summary: c.summary,
        detailed: c.detailed,
        formRawData: c.raw
      }));

      const deduped = deduplicateIncomingBatch(rawPayload, liveCandidates, liveDetailed, liveArchived);
      setDedupeStats(deduped.stats);

      const res = await batchUpsertCandidates(deduped.records, (p) => {
        setImportProgress({
          total: p.total,
          processed: p.processed,
          currentBatch: Math.ceil(p.processed / 500),
          totalBatches: Math.ceil(p.total / 500),
          percentage: p.percentage
        });
      });

      setSavedCount(res.successCount);
      setImportCompleted(true);
      setIsImporting(false);
      window.dispatchEvent(new Event('supabase_candidates_updated'));
      showToast(
        `¡Importación completada! ${res.successCount.toLocaleString()} expedientes guardados (${deduped.stats.updatedExistingCount} fusionados por DNI/Email).`
      );
      if (onCandidatesImported) {
        onCandidatesImported();
      }
    } catch (err: any) {
      setIsImporting(false);
      showToast('Error durante la importación a Supabase: ' + (err.message || 'error desconocido'));
    }
  };

  // Filter parsed candidates
  const filteredList = parsedCandidates.filter((c) => {
    if (!searchFilter.trim()) return true;
    const q = searchFilter.toLowerCase();
    const s = c.summary;
    const p = c.detailed?.personal;
    return (
      s.name.toLowerCase().includes(q) ||
      (p?.dni || '').toLowerCase().includes(q) ||
      s.email.toLowerCase().includes(q) ||
      s.specialty.toLowerCase().includes(q) ||
      s.department.toLowerCase().includes(q) ||
      (p?.ciudad || '').toLowerCase().includes(q)
    );
  });

  const totalPages = Math.ceil(filteredList.length / ITEMS_PER_PAGE);
  const paginatedList = filteredList.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white p-6 sm:p-7 rounded-3xl border-2 border-neutral-200/90 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-black uppercase tracking-wider text-purple-900 bg-purple-100 px-3 py-1 rounded-full border border-purple-200 flex items-center gap-1.5">
              <FileSpreadsheet className="w-3.5 h-3.5 text-purple-700" />
              IMPORTADOR MASIVO CSV
            </span>
            <span className="text-xs font-bold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              Capacidad hasta 5.000 Filas
            </span>
          </div>

          <h3 className="text-2xl font-black text-neutral-950 mt-2 tracking-tight">
            Importación Directa de Respuestas de Google Forms
          </h3>

          <p className="text-xs sm:text-sm text-neutral-600 font-medium mt-1 max-w-3xl leading-relaxed">
            Carga el archivo exportado desde tu Google Sheets / Google Forms con las 34 columnas oficiales. El sistema valida los datos en tiempo real, calcula baremación automática e inserta los expedientes por lotes directamente en Cloud Supabase.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleLoadSampleData}
            className="px-4 py-2.5 rounded-2xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-black transition-all cursor-pointer flex items-center gap-2 shadow-2xs active:scale-98"
          >
            <Sparkles className="w-4 h-4 text-amber-600" />
            <span>Cargar CSV de Prueba (4 filas)</span>
          </button>
        </div>
      </div>

      {/* Upload & Drop Zone */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-3xl p-6 sm:p-7 border-2 border-neutral-200/90 shadow-xs space-y-4">
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`border-3 border-dashed rounded-3xl p-8 sm:p-10 transition-all flex flex-col items-center justify-center text-center cursor-pointer ${
              isDragOver
                ? 'border-purple-600 bg-purple-50/70 scale-[1.01]'
                : file
                ? 'border-emerald-400 bg-emerald-50/30'
                : 'border-neutral-300 hover:border-purple-400 bg-neutral-50/60 hover:bg-neutral-50'
            }`}
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.tsv,.txt"
              onChange={handleFileChange}
              className="hidden"
            />

            <div className="w-16 h-16 rounded-3xl bg-purple-100 text-purple-700 flex items-center justify-center mb-4 shadow-sm">
              <Upload className="w-8 h-8" />
            </div>

            <h4 className="text-base sm:text-lg font-black text-neutral-950">
              {fileName ? fileName : 'Arrastra aquí tu archivo CSV o haz clic para seleccionarlo'}
            </h4>

            <p className="text-xs text-neutral-500 font-medium mt-1.5 max-w-md">
              {fileSize
                ? `Tamaño detectado: ${fileSize} · Delimitador compatible con comas, punto y coma y tabulaciones`
                : 'Soporta hasta 5.000 filas de respuestas de Google Forms (codificación UTF-8 / Windows-1252)'}
            </p>

            <div className="mt-4 flex items-center gap-2">
              <span className="text-[11px] font-black uppercase text-purple-800 bg-purple-100 px-3 py-1 rounded-full border border-purple-200">
                .CSV
              </span>
              <span className="text-[11px] font-black uppercase text-neutral-700 bg-neutral-200 px-3 py-1 rounded-full">
                .TSV
              </span>
              <span className="text-[11px] font-black uppercase text-neutral-700 bg-neutral-200 px-3 py-1 rounded-full">
                Google Sheets
              </span>
            </div>
          </div>

          {/* Action Bar when file is loaded */}
          {parsedCandidates.length > 0 && (
            <div className="pt-2 space-y-3">
              {dedupeStats && (
                <div className="p-3.5 rounded-2xl bg-sky-50 border border-sky-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-sky-950">
                    Control automático de duplicados (DNI / Email):
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded-lg bg-white border border-sky-200 font-bold text-emerald-800">
                      {dedupeStats.newCount.toLocaleString()} nuevos
                    </span>
                    <span className="px-2 py-0.5 rounded-lg bg-white border border-sky-200 font-bold text-blue-800">
                      {dedupeStats.updatedExistingCount.toLocaleString()} fusionados con BD
                    </span>
                    {dedupeStats.mergedWithinFileCount > 0 && (
                      <span className="px-2 py-0.5 rounded-lg bg-white border border-amber-200 font-bold text-amber-800">
                        {dedupeStats.mergedWithinFileCount.toLocaleString()} duplicados internos unificados
                      </span>
                    )}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-bold text-neutral-700">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>{parsedCandidates.length.toLocaleString()} registros preparados para importación</span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleClear}
                    className="px-4 py-2.5 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-700 text-xs font-bold cursor-pointer transition-all flex items-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-neutral-500" />
                    <span>Descartar archivo</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleExecuteImport}
                    disabled={isImporting || importCompleted}
                    className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-purple-700 to-indigo-700 hover:from-purple-800 hover:to-indigo-800 text-white text-xs font-black shadow-md shadow-purple-600/20 cursor-pointer transition-all flex items-center gap-2 active:scale-98 disabled:opacity-50"
                  >
                    <Database className={`w-4 h-4 ${isImporting ? 'animate-spin' : ''}`} />
                    <span>
                      {isImporting
                        ? 'Importando a Supabase...'
                        : importCompleted
                        ? '✓ Importación Completada'
                        : `Importar ${parsedCandidates.length.toLocaleString()} Candidatos a Supabase`}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Info & Schema Card */}
        <div className="bg-white rounded-3xl p-6 sm:p-7 border-2 border-neutral-200/90 shadow-xs flex flex-col justify-between space-y-4">
          <div>
            <div className="w-10 h-10 rounded-2xl bg-blue-100 text-blue-800 flex items-center justify-center font-bold mb-3 shadow-2xs">
              <ShieldCheck className="w-5 h-5 text-blue-700" />
            </div>

            <h4 className="text-base font-black text-neutral-950">
              Estructura Oficial Mapeada (34 Campos)
            </h4>

            <p className="text-xs text-neutral-600 font-medium mt-1 leading-relaxed">
              El importador reconoce las cabeceras estándar del formulario de la Fundación:
            </p>

            <ul className="mt-3 space-y-2 text-xs text-neutral-700 font-medium">
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                <span><strong>Identificación:</strong> Marca temporal, DNI, Nombre completo, Fecha nac.</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                <span><strong>Contacto:</strong> Teléfono, Email, Ciudad, Provincia</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-purple-500" />
                <span><strong>Titulación:</strong> 1ª y 2ª Titulación, Especialidades Infantil/Primaria</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                <span><strong>Idiomas:</strong> DECA, Inglés, Valenciano, Francés, Capacitació</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                <span><strong>Fundación:</strong> Prácticas en centros, Colegios interés, CV en Drive</span>
              </li>
            </ul>
          </div>

          <div className="p-3.5 rounded-2xl bg-neutral-50 border border-neutral-200 text-[11px] text-neutral-600">
            🔒 <strong>Lotes de 250 registros</strong> para garantizar alta velocidad y estabilidad en Supabase sin sobrecargar la cuota de escritura.
          </div>
        </div>
      </div>

      {/* Import Progress Bar */}
      {isImporting && importProgress && (
        <div className="bg-white p-6 rounded-3xl border-2 border-purple-200 shadow-lg space-y-3 animate-in fade-in">
          <div className="flex items-center justify-between text-xs font-bold text-neutral-800">
            <span className="flex items-center gap-2 text-purple-900 font-black">
              <RefreshCw className="w-4 h-4 animate-spin text-purple-700" />
              Sincronizando con Cloud Supabase (Lote {importProgress.currentBatch} de {importProgress.totalBatches})
            </span>
            <span className="font-mono text-neutral-600">
              {importProgress.processed} / {importProgress.total} registros ({importProgress.percentage}%)
            </span>
          </div>

          <div className="w-full h-3 rounded-full bg-neutral-100 overflow-hidden border border-neutral-200">
            <div
              className="h-full bg-gradient-to-r from-purple-600 via-indigo-600 to-emerald-500 transition-all duration-300"
              style={{
                width: `${importProgress.percentage}%`
              }}
            />
          </div>
        </div>
      )}

      {/* Success Banner */}
      {importCompleted && (
        <div className="bg-emerald-50 border-2 border-emerald-300 p-6 rounded-3xl shadow-sm flex items-center justify-between gap-4 animate-in fade-in">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-base font-black text-emerald-950">
                ¡{savedCount.toLocaleString()} Expedientes Docentes Guardados con Éxito!
              </h4>
              <p className="text-xs text-emerald-800 font-medium mt-0.5">
                Todos los candidatos han sido creados en la colección oficial de Cloud Supabase y ya están accesibles en el Directorio General y en los filtros de selección.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClear}
            className="px-4 py-2 rounded-xl bg-white border border-emerald-300 text-emerald-900 font-bold text-xs hover:bg-emerald-100 cursor-pointer shrink-0"
          >
            Importar otro archivo
          </button>
        </div>
      )}

      {/* Parsed Data Preview Table */}
      {parsedCandidates.length > 0 && (
        <div className="bg-white rounded-3xl border-2 border-neutral-200/90 shadow-xs p-6 sm:p-7 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-neutral-100">
            <div>
              <h4 className="text-lg font-black text-neutral-950">
                Vista Previa de los Candidatos Detectados ({parsedCandidates.length.toLocaleString()})
              </h4>
              <p className="text-xs text-neutral-500 font-medium">
                Revisa la extracción de campos antes de confirmar el guardado masivo en la base de datos:
              </p>
            </div>

            <div className="flex items-center gap-3">
              <input
                type="text"
                placeholder="Filtrar por nombre, DNI, titulación..."
                value={searchFilter}
                onChange={(e) => {
                  setSearchFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="px-3.5 py-2 text-xs rounded-xl border border-neutral-200 focus:outline-none focus:border-purple-600 bg-neutral-50 font-medium w-64"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="font-black uppercase tracking-wider text-neutral-600 bg-neutral-50/80 border-b border-neutral-200">
                  <th className="py-3 pl-4">Candidato / DNI</th>
                  <th className="py-3">Contacto</th>
                  <th className="py-3">Titulación Principal</th>
                  <th className="py-3">Etapa / Colegios</th>
                  <th className="py-3 text-center">Idiomas / DECA</th>
                  <th className="py-3 text-center">Baremo</th>
                  <th className="py-3 text-right pr-4">Enlace CV</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 font-medium">
                {paginatedList.map((item) => {
                  const cand = item.summary;
                  const pers = item.detailed?.personal;
                  const tit = item.detailed?.titulacion;
                  const post = item.detailed?.postulaA;
                  const cvUrl = pers?.cvArchivo;

                  return (
                    <tr key={cand.id} className="hover:bg-neutral-50/80 transition-colors">
                      <td className="py-3.5 pl-4">
                        <div>
                          <span className="font-bold text-neutral-950 text-sm block">
                            {cand.name}
                          </span>
                          <div className="flex items-center gap-2 mt-0.5 font-mono text-[11px] text-neutral-500">
                            <span>{pers?.dni || 'Sin DNI'}</span>
                            <span>·</span>
                            <span>{pers?.ciudad || ''} {pers?.provincia ? `(${pers.provincia})` : ''}</span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5">
                        <div className="text-neutral-700">
                          <span className="block font-medium">{cand.email}</span>
                          <span className="text-[11px] text-neutral-500 font-mono">{cand.phone}</span>
                        </div>
                      </td>

                      <td className="py-3.5">
                        <span className="font-bold text-neutral-900 block max-w-xs truncate">
                          {cand.education || tit?.primeraTitulacion?.estudios}
                        </span>
                        <span className="text-[11px] text-neutral-500 block truncate max-w-xs">
                          {tit?.primeraTitulacion?.universidad} {tit?.primeraTitulacion?.anioFinalizacion ? `(${tit.primeraTitulacion.anioFinalizacion})` : ''}
                        </span>
                      </td>

                      <td className="py-3.5">
                        <span className="inline-block px-2 py-0.5 text-[10px] font-black rounded-md bg-purple-100 text-purple-900 mb-1">
                          {cand.stageLabel || 'DOCENTE'}
                        </span>
                        <span className="text-[11px] text-neutral-600 block truncate max-w-[200px]" title={cand.department}>
                          {cand.department || 'Cualquier centro'}
                        </span>
                      </td>

                      <td className="py-3.5 text-center">
                        <div className="flex items-center justify-center gap-1 flex-wrap">
                          {cand.bilingualLevel && (
                            <span className="px-1.5 py-0.5 rounded bg-blue-100 text-blue-900 font-bold text-[10px]">
                              {cand.bilingualLevel}
                            </span>
                          )}
                          {tit?.master?.deca && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-bold text-[10px]">
                              DECA
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 text-center">
                        <span className="font-black text-sm text-neutral-950 font-mono px-2 py-1 rounded-lg bg-neutral-100 border border-neutral-200">
                          {cand.rating.toFixed(1)}
                        </span>
                      </td>

                      <td className="py-3.5 text-right pr-4">
                        {cvUrl ? (
                          <a
                            href={cvUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 font-bold text-[11px] transition-colors"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>Abrir CV</span>
                          </a>
                        ) : (
                          <span className="text-neutral-400 text-[11px]">Sin archivo</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-3 border-t border-neutral-100 text-xs">
              <span className="text-neutral-500 font-medium">
                Página {currentPage} de {totalPages} ({filteredList.length.toLocaleString()} candidatos)
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="px-3 py-1.5 rounded-lg border border-neutral-200 text-neutral-700 hover:bg-neutral-50 disabled:opacity-40 cursor-pointer flex items-center gap-1 font-bold"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Anterior</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="px-3 py-1.5 rounded-lg border border-neutral-200 text-neutral-700 hover:bg-neutral-50 disabled:opacity-40 cursor-pointer flex items-center gap-1 font-bold"
                >
                  <span>Siguiente</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
