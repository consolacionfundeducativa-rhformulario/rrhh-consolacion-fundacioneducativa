import React, { useMemo, useState, useEffect } from 'react';
import {
  Search,
  X,
  ArrowLeft,
  FileText,
  Cloud,
  ChevronRight,
  ChevronLeft,
  FolderOpen,
  ExternalLink,
  RefreshCw,
  Users,
  BookOpen,
} from 'lucide-react';
import { Candidate, CandidateDetailed, ThemeConfig } from '../../types';
import {
  buildHighlightRegex,
  countCandidatesWithExtractedDocs,
  DriveKeywordCandidateHit,
  getCandidateMatchedPerfiles,
  normalizeSearchText,
  searchCandidatesByKeywords,
} from '../../utils/candidateKeywordSearch';
import { matchesMultilingualQuery } from '../../utils/multilingualMatch';
import {
  authenticateGoogleDrive,
  getConfiguredDriveRootFolderId,
  searchDriveFilesForKeywords,
} from '../../services/googleDrive';
import { getWorkspaceAccessToken, subscribeWorkspaceToken } from '../../services/workspaceTokenStore';
import { getActiveDropdownOptions } from '../../utils/fundacionStorage';
import { SUBCATEGORIAS_PAS } from '../../data/vacanciesMock';

interface KeywordSearchViewProps {
  query: string;
  onQueryChange: (nextQuery: string) => void;
  candidates: Candidate[];
  detailedMap: Record<string, CandidateDetailed>;
  theme: ThemeConfig;
  onBackToPanel: () => void;
  onOpenCandidateProfile: (candidateId: string, tabId?: 1 | 2 | 3 | 4 | 5) => void;
  onEnsureAllCandidateDetails?: () => Promise<Record<string, CandidateDetailed>>;
  isLoadingAllDetails?: boolean;
}

const HighlightedText: React.FC<{ text: string; query: string }> = ({ text, query }) => {
  const regex = useMemo(() => buildHighlightRegex(query), [query]);
  if (!regex || !text) return <>{text}</>;

  const parts = text.split(regex);
  return (
    <>
      {parts.map((part, idx) =>
        idx % 2 === 1 ? (
          <mark
            key={idx}
            className="bg-amber-200/90 text-neutral-950 font-semibold px-0.5 rounded-xs"
          >
            {part}
          </mark>
        ) : (
          <React.Fragment key={idx}>{part}</React.Fragment>
        )
      )}
    </>
  );
};

export const KeywordSearchView: React.FC<KeywordSearchViewProps> = ({
  query,
  onQueryChange,
  candidates,
  detailedMap,
  theme,
  onBackToPanel,
  onOpenCandidateProfile,
  onEnsureAllCandidateDetails,
  isLoadingAllDetails = false,
}) => {
  const [scopeFilter, setScopeFilter] = useState<'all' | 'docs' | 'profile'>('all');
  const [stageFilter, setStageFilter] = useState<string>('todas');
  const [perfilFilter, setPerfilFilter] = useState<string>('todos');
  const [dropdownsVersion, setDropdownsVersion] = useState<number>(0);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const pageSize = 30;

  // Google Drive cloud PDF/Doc live search state
  const [hasDriveToken, setHasDriveToken] = useState<boolean>(() => Boolean(getWorkspaceAccessToken()));
  const [driveSearching, setDriveSearching] = useState<boolean>(false);
  const [driveHits, setDriveHits] = useState<DriveKeywordCandidateHit[]>([]);
  const [driveSearchedQuery, setDriveSearchedQuery] = useState<string>('');
  const [driveError, setDriveError] = useState<string | null>(null);

  useEffect(() => {
    if (onEnsureAllCandidateDetails) {
      void onEnsureAllCandidateDetails();
    }
  }, [onEnsureAllCandidateDetails]);

  useEffect(() => {
    const syncDropdowns = () => setDropdownsVersion((v) => v + 1);
    window.addEventListener('dropdowns_settings_changed', syncDropdowns);
    const unsubToken = subscribeWorkspaceToken((token) => {
      setHasDriveToken(Boolean(token));
    });
    return () => {
      window.removeEventListener('dropdowns_settings_changed', syncDropdowns);
      unsubToken();
    };
  }, []);

  const perfilesPasOptions = useMemo(
    () => getActiveDropdownOptions('pasSubcategorias', SUBCATEGORIAS_PAS),
    [dropdownsVersion]
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [query, scopeFilter, stageFilter, perfilFilter]);

  useEffect(() => {
    if (!query.trim()) {
      setDriveHits([]);
      setDriveSearchedQuery('');
      setDriveError(null);
    }
  }, [query]);

  const docsIndexedCount = useMemo(
    () => countCandidatesWithExtractedDocs(candidates, detailedMap),
    [candidates, detailedMap]
  );

  const effectiveQuery = useMemo(() => {
    if (query.trim()) return query;
    return perfilFilter !== 'todos' ? perfilFilter : '';
  }, [query, perfilFilter]);

  const deferredEffectiveQuery = React.useDeferredValue(effectiveQuery);

  const rawResults = useMemo(() => {
    if (!deferredEffectiveQuery.trim()) return [];
    const activeDriveHits =
      driveSearchedQuery.trim().toLowerCase() === deferredEffectiveQuery.trim().toLowerCase() ? driveHits : [];
    return searchCandidatesByKeywords(candidates, detailedMap, deferredEffectiveQuery, activeDriveHits);
  }, [candidates, detailedMap, deferredEffectiveQuery, driveHits, driveSearchedQuery]);

  const stageAndPerfilResults = useMemo(() => {
    return rawResults.filter((r) => {
      if (stageFilter !== 'todas' && r.candidate.stage !== stageFilter) return false;
      if (perfilFilter !== 'todos') {
        const targetNorm = normalizeSearchText(perfilFilter);
        const matchedPerfiles = getCandidateMatchedPerfiles(r.candidate, r.detailed).map(normalizeSearchText);
        const rawSpec = `${r.candidate.specialty} ${r.candidate.department} ${r.detailed.postulaA?.vacanteEspecifica || ''} ${r.detailed.personal?.cvTextoExtraido || ''} ${r.detailed.postulaA?.cvTextoExtraido || ''}`;
        if (!matchedPerfiles.includes(targetNorm) && !matchesMultilingualQuery(rawSpec, perfilFilter)) {
          return false;
        }
      }
      return true;
    });
  }, [rawResults, stageFilter, perfilFilter]);

  const docsMatchCount = useMemo(
    () => stageAndPerfilResults.filter((r) => r.hasDocumentMatch).length,
    [stageAndPerfilResults]
  );
  const profileOnlyCount = useMemo(
    () => stageAndPerfilResults.filter((r) => !r.hasDocumentMatch).length,
    [stageAndPerfilResults]
  );

  const filteredResults = useMemo(() => {
    if (scopeFilter === 'docs') {
      return stageAndPerfilResults.filter((r) => r.hasDocumentMatch);
    }
    if (scopeFilter === 'profile') {
      return stageAndPerfilResults.filter((r) => !r.hasDocumentMatch);
    }
    return stageAndPerfilResults;
  }, [stageAndPerfilResults, scopeFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredResults.length / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const paginatedResults = filteredResults.slice((safePage - 1) * pageSize, safePage * pageSize);

  const handleSearchInGoogleDrive = async () => {
    const cleanQ = effectiveQuery.trim();
    if (!cleanQ) return;
    setDriveError(null);
    setDriveSearching(true);
    try {
      let token = getWorkspaceAccessToken();
      if (!token) {
        token = await authenticateGoogleDrive();
      }
      const hits = await searchDriveFilesForKeywords(
        cleanQ,
        getConfiguredDriveRootFolderId(),
        token
      );
      setDriveHits(hits);
      setDriveSearchedQuery(cleanQ);
    } catch (err: any) {
      setDriveError(
        err?.message || 'No se pudo consultar el contenido de los archivos en Google Drive.'
      );
    } finally {
      setDriveSearching(false);
    }
  };

  const quickExamples = [
    'DECA',
    'Valenciano',
    'Inglés C1',
    'Infantil',
    'Matemáticas',
    'Orientación',
    ...perfilesPasOptions.slice(0, 3),
  ];

  return (
    <div className="space-y-5">
      {/* Cabecera de Búsqueda */}
      <div className="bg-white rounded-2xl border border-neutral-200/90 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-neutral-100">
          <div>
            <button
              type="button"
              onClick={onBackToPanel}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-500 hover:text-neutral-900 mb-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Volver al panel</span>
            </button>
            <h2 className="text-xl sm:text-2xl font-bold text-neutral-950 tracking-tight">
              Búsqueda integral por palabras
            </h2>
            <p className="text-xs sm:text-sm text-neutral-500 mt-0.5">
              Busca en todos los campos de la ficha del candidato, perfiles y PAS, informes de valoración, CV y documentos PDF o Word adjuntos.
            </p>
          </div>

          <div className="text-xs text-neutral-500 flex items-center gap-2 shrink-0 tabular-nums flex-wrap">
            {isLoadingAllDetails && (
              <span className="px-2 py-0.5 rounded-lg bg-brand-50 text-brand-700 border border-brand-200 font-semibold">
                Indexando expedientes completos...
              </span>
            )}
            <span>{candidates.length.toLocaleString('es-ES')} candidatos indexados</span>
            <span aria-hidden="true">·</span>
            <span>{docsIndexedCount.toLocaleString('es-ES')} con texto PDF/Doc local</span>
          </div>
        </div>

        {/* Barra de búsqueda principal + botón Google Drive */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (hasDriveToken && effectiveQuery.trim()) {
              void handleSearchInGoogleDrive();
            }
          }}
          className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Escribe una o varias palabras (ej. deca valenciano, administración, secretaría, mantenimiento)..."
              className="w-full pl-10 pr-10 py-3 rounded-xl border border-neutral-300 bg-neutral-50/70 focus:bg-white focus:outline-none focus:border-brand-600 text-sm text-neutral-950 font-medium"
            />
            {query && (
              <button
                type="button"
                onClick={() => onQueryChange('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-neutral-400 hover:text-neutral-700 rounded-lg cursor-pointer"
                aria-label="Limpiar búsqueda"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            disabled={!effectiveQuery.trim() || driveSearching}
            onClick={handleSearchInGoogleDrive}
            className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-50 disabled:opacity-50 text-xs sm:text-sm font-semibold text-neutral-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {driveSearching ? (
              <RefreshCw className="w-4 h-4 animate-spin text-brand-600" />
            ) : (
              <Cloud className={`w-4 h-4 ${hasDriveToken ? 'text-emerald-600' : 'text-brand-600'}`} />
            )}
            <span>
              {driveSearching
                ? 'Buscando en Drive...'
                : hasDriveToken
                  ? 'Buscar también en Google Drive (PDF/Docs)'
                  : 'Conectar Drive y buscar en PDFs'}
            </span>
          </button>
        </form>

        {driveError && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium">
            {driveError}
          </div>
        )}

        {driveSearchedQuery && !driveError && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-600 bg-neutral-50 border border-neutral-200 rounded-xl px-3.5 py-2.5">
            <span>
              Google Drive consultado para <strong>"{driveSearchedQuery}"</strong> ·{' '}
              <span className="tabular-nums font-semibold">
                {driveHits.length} archivo(s) coincidente(s)
              </span>{' '}
              en la nube.
            </span>
            {driveHits.length > 0 && (
              <span className="text-neutral-500 truncate max-w-md">
                Archivos: {driveHits.slice(0, 3).map((h) => h.fileName).join(', ')}
                {driveHits.length > 3 ? ` (+${driveHits.length - 3})` : ''}
              </span>
            )}
          </div>
        )}

        {/* Controles de filtrado y métricas (incluye selector de Perfiles y PAS) */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          {effectiveQuery.trim() ? (
            <div className="inline-flex items-center gap-1 p-1 bg-neutral-100 rounded-xl">
              <button
                type="button"
                onClick={() => setScopeFilter('all')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  scopeFilter === 'all'
                    ? 'bg-white text-neutral-950 shadow-2xs'
                    : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                Todos ({stageAndPerfilResults.length.toLocaleString('es-ES')})
              </button>
              <button
                type="button"
                onClick={() => setScopeFilter('docs')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  scopeFilter === 'docs'
                    ? 'bg-white text-neutral-950 shadow-2xs'
                    : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                En PDF / Documentos ({docsMatchCount.toLocaleString('es-ES')})
              </button>
              <button
                type="button"
                onClick={() => setScopeFilter('profile')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  scopeFilter === 'profile'
                    ? 'bg-white text-neutral-950 shadow-2xs'
                    : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                Solo Ficha / Informes ({profileOnlyCount.toLocaleString('es-ES')})
              </button>
            </div>
          ) : (
            <span className="text-xs font-medium text-neutral-500">
              Filtra directamente por Perfil / PAS o escribe palabras clave arriba
            </span>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filtrar por Perfil o PAS"
              value={perfilFilter}
              onChange={(e) => setPerfilFilter(e.target.value)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium border focus:outline-none focus:border-teal-600 cursor-pointer ${
                perfilFilter !== 'todos'
                  ? 'bg-teal-50 text-teal-900 border-teal-300 font-semibold'
                  : 'bg-white text-neutral-800 border-neutral-200'
              }`}
            >
              <option value="todos">Todos los Perfiles y PAS</option>
              {perfilesPasOptions.map((perfil) => (
                <option key={perfil} value={perfil}>
                  {perfil}
                </option>
              ))}
            </select>

            <select
              aria-label="Filtrar resultados por fase"
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl text-xs font-medium bg-white text-neutral-800 border border-neutral-200 focus:outline-none focus:border-brand-600 cursor-pointer"
            >
              <option value="todas">Todas las fases</option>
              <option value="revision">Revisión Curricular</option>
              <option value="competencias">Cuestionario Competencias</option>
              <option value="entrevista">Entrevista Dirección</option>
              <option value="simulacion">Simulación de Clase</option>
              <option value="oferta">Oferta Final</option>
              <option value="contratado">Contratado</option>
              <option value="descartado">Descartado</option>
            </select>

            {effectiveQuery.trim() && (
              <span className="text-xs text-neutral-500 tabular-nums">
                {filteredResults.length.toLocaleString('es-ES')} resultado
                {filteredResults.length === 1 ? '' : 's'}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Cuerpo de Resultados o Estado Inicial / Vacío */}
      {!effectiveQuery.trim() ? (
        <div className="bg-white rounded-2xl border border-neutral-200/90 p-8 sm:p-12 text-center space-y-5">
          <div className="w-12 h-12 rounded-2xl bg-neutral-100 text-neutral-700 flex items-center justify-center mx-auto">
            <BookOpen className="w-6 h-6" />
          </div>
          <div className="space-y-1.5 max-w-lg mx-auto">
            <h3 className="text-base sm:text-lg font-bold text-neutral-950">
              Introduce una o varias palabras clave para listar candidatos
            </h3>
            <p className="text-xs sm:text-sm text-neutral-500">
              Se analizarán datos personales, titulaciones, perfiles y PAS, máster, DECA, idiomas, colegios elegidos, informes de valoración y el texto completo extraído de CVs y documentos adjuntos (PDF, DOCX, DOC).
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {quickExamples.map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => onQueryChange(sample)}
                className="px-3 py-1.5 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-xs font-semibold transition-colors cursor-pointer"
              >
                {sample}
              </button>
            ))}
          </div>
        </div>
      ) : filteredResults.length === 0 ? (
        <div className="bg-white rounded-2xl border border-neutral-200/90 p-10 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-neutral-100 text-neutral-500 flex items-center justify-center mx-auto">
            <Users className="w-6 h-6" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h3 className="text-base font-bold text-neutral-950">
              No hay candidatos que coincidan con "{effectiveQuery}"
            </h3>
            <p className="text-xs sm:text-sm text-neutral-500">
              Prueba con términos más amplios, comprueba los filtros de perfil o fase, o ejecuta la búsqueda en los PDFs y Google Docs almacenados en Google Drive.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                onQueryChange('');
                setScopeFilter('all');
                setStageFilter('todas');
                setPerfilFilter('todos');
              }}
              className="px-4 py-2 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-xs font-semibold cursor-pointer"
            >
              Limpiar búsqueda
            </button>
            {driveSearchedQuery.toLowerCase() !== effectiveQuery.trim().toLowerCase() && (
              <button
                type="button"
                onClick={handleSearchInGoogleDrive}
                disabled={driveSearching}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold cursor-pointer"
              >
                <Cloud className="w-4 h-4" />
                <span>Buscar en archivos de Google Drive</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-neutral-200/90 divide-y divide-neutral-200/80 overflow-hidden">
          {paginatedResults.map((item) => {
            const { candidate: cand, detailed: det, matchedSections } = item;
            const schoolsText =
              det.postulaA?.colegiosInteres?.slice(0, 2).join(', ') ||
              cand.city ||
              'Sin sede indicada';

            return (
              <div
                key={cand.id}
                className="p-4 sm:p-5 hover:bg-neutral-50/80 transition-colors space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() =>
                          onOpenCandidateProfile(cand.id, matchedSections[0]?.tabId || 1)
                        }
                        className="text-base font-bold text-neutral-950 hover:text-brand-700 text-left cursor-pointer"
                      >
                        <HighlightedText text={cand.name} query={effectiveQuery} />
                      </button>
                      {det.refId && (
                        <span className="text-xs font-mono text-neutral-500 tabular-nums">
                          {det.refId}
                        </span>
                      )}
                    </div>

                    {/* Metadatos limpios sin pills */}
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-neutral-600">
                      <span>{cand.specialty || 'Docencia'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{cand.department || 'General'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{cand.stageLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{schoolsText}</span>
                      {cand.email && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{cand.email}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {det.driveFolderUrl && det.driveFolderUrl.includes('drive.google.com') && (
                      <a
                        href={det.driveFolderUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-700 text-xs font-semibold whitespace-nowrap shrink-0"
                      >
                        <FolderOpen className="w-3.5 h-3.5 text-neutral-500" />
                        <span>Drive</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        onOpenCandidateProfile(cand.id, matchedSections[0]?.tabId || 1)
                      }
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${theme.primaryBg} hover:opacity-90`}
                    >
                      <span>Abrir ficha</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Fragmentos coincidentes en ficha y documentos PDF/Word */}
                <div className="space-y-1.5 pl-0 sm:pl-1">
                  {matchedSections.map((sec, idx) => (
                    <div
                      key={`${cand.id}-${sec.label}-${idx}`}
                      className="flex flex-col sm:flex-row sm:items-baseline gap-1.5 sm:gap-2.5 text-xs bg-neutral-50/90 border border-neutral-200/70 rounded-xl px-3 py-2"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenCandidateProfile(cand.id, sec.tabId)}
                        className="inline-flex items-center gap-1.5 font-semibold text-brand-800 hover:underline shrink-0 text-left cursor-pointer"
                      >
                        {sec.source === 'documento_cv' ||
                        sec.source === 'documento_adjunto' ||
                        sec.source === 'drive' ? (
                          <FileText className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                        ) : null}
                        <span>{sec.label}</span>
                        {sec.docName && (
                          <span className="font-mono text-2xs text-neutral-600">
                            ({sec.docName})
                          </span>
                        )}
                      </button>

                      <span className="text-neutral-700 leading-relaxed flex-1 min-w-0 break-words">
                        <HighlightedText text={sec.snippet} query={effectiveQuery} />
                      </span>

                      {sec.driveUrl && sec.source === 'drive' && (
                        <a
                          href={sec.driveUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-2xs font-semibold text-brand-700 hover:underline shrink-0"
                        >
                          <span>Abrir archivo</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}

          {/* Paginación */}
          {totalPages > 1 && (
            <div className="px-5 py-3.5 bg-neutral-50/70 flex flex-wrap items-center justify-between gap-3 text-xs text-neutral-600">
              <span className="tabular-nums">
                Mostrando {(safePage - 1) * pageSize + 1}–
                {Math.min(safePage * pageSize, filteredResults.length)} de{' '}
                {filteredResults.length.toLocaleString('es-ES')} candidatos
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-100 disabled:opacity-40 font-semibold cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Anterior</span>
                </button>
                <span className="px-2 font-mono tabular-nums">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-100 disabled:opacity-40 font-semibold cursor-pointer"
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
