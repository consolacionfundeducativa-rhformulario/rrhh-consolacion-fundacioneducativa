import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Sparkles,
  Users,
  Search,
  CheckCircle,
  ExternalLink,
  Plus,
  Check,
  MapPin,
  Briefcase,
  RotateCcw,
  Printer,
  FileSpreadsheet,
  Navigation,
  FileText,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { VacancyItem, Candidate, CandidateDetailed, CribaReturnContext } from '../../types';
import { getSchoolsSettings, resolveSchoolRecord } from '../../utils/fundacionStorage';
import { TAXONOMY_ZONAS } from '../../data/reportsMock';
import {
  CribaFilterOptions,
  DEFAULT_CRIBA_OPTIONS,
  compareCandidateEvaluations,
  computeCribaFunnelStats,
  evaluateCandidateForVacancy,
  getDefaultCribaOptionsForVacancy,
  getVacancyEtapas,
  isNonTeachingVacancy,
  matchesCribaOptions,
  resolveEffectiveCribaFlags,
} from '../../utils/vacancyMatching';
import { getCandidateMatchedPerfiles } from '../../utils/candidateKeywordSearch';
import { matchesMultilingualQuery } from '../../utils/multilingualMatch';
import {
  authenticateGoogleDrive,
  indexCandidateDriveCvPdfs,
} from '../../services/googleDrive';
import { getWorkspaceAccessToken } from '../../services/firebaseAuth';
import { dedupeCandidatesById } from '../../utils/candidateDateSort';
import { CandidateColegiosInteresBadge } from './CandidateColegiosInteresBadge';
import {
  VacancyCribaPrintModal,
  exportCribaToSpreadsheet,
} from './VacancyCribaPrintModal';

/** Filas de la criba que se pintan de cada vez. */
const CRIBA_ROW_BATCH = 50;

interface VacancyCandidateMatchModalProps {
  isOpen: boolean;
  onClose: () => void;
  vacancy: VacancyItem;
  allCandidates: Candidate[];
  candidateDetailedMap?: Record<string, CandidateDetailed>;
  onCandidateDetailedUpdated?: (candidate: Candidate, updatedDetailed: CandidateDetailed) => Promise<void> | void;
  onEnsureAllCandidateDetails?: () => Promise<Record<string, CandidateDetailed>>;
  isLoadingAllDetails?: boolean;
  onAssignCandidate: (vacancyId: string, candidateId: string) => void;
  onAssignMultipleCandidates?: (vacancyId: string, candidateIds: string[]) => void;
  onOpenCandidateProfile?: (candidateId: string, cribaContext?: CribaReturnContext) => void;
  assignedCandidateIds?: string[];
  initialCribaState?: Partial<CribaReturnContext> | null;
}

export const VacancyCandidateMatchModal: React.FC<VacancyCandidateMatchModalProps> = ({
  isOpen,
  onClose,
  vacancy,
  allCandidates,
  candidateDetailedMap,
  onCandidateDetailedUpdated,
  onEnsureAllCandidateDetails,
  isLoadingAllDetails = false,
  onAssignCandidate,
  onAssignMultipleCandidates,
  onOpenCandidateProfile,
  assignedCandidateIds = [],
  initialCribaState,
}) => {
  const isPasVacancy = useMemo(() => isNonTeachingVacancy(vacancy), [vacancy]);

  const sanitizeCribaOptions = (opts: CribaFilterOptions): CribaFilterOptions => {
    if (!isPasVacancy) return opts;
    return {
      ...opts,
      enforceEtapa: false,
      enforceMaster: false,
      enforceDeca: false,
      enforceIdiomas: false,
      enforceTitulacion: false,
      enforceRequisitos: false,
      enforceCvKeywords: opts.enforceCvKeywords ?? Boolean((vacancy.keywordsCv || '').trim()),
      excludeDocentesInPas: opts.excludeDocentesInPas ?? true,
    };
  };

  const [searchQuery, setSearchQuery] = useState(initialCribaState?.searchQuery ?? '');
  const [liveKeywordsCv, setLiveKeywordsCv] = useState<string>(vacancy.keywordsCv || '');
  const [minAfinidad, setMinAfinidad] = useState<number>(initialCribaState?.minAfinidad ?? 0);
  const [cribaOptions, setCribaOptions] = useState<CribaFilterOptions>(() =>
    initialCribaState?.cribaOptions
      ? sanitizeCribaOptions(initialCribaState.cribaOptions)
      : getDefaultCribaOptionsForVacancy(vacancy)
  );
  const [isCribaPrintOpen, setIsCribaPrintOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isScanningPdfs, setIsScanningPdfs] = useState(false);
  const [pdfScanProgress, setPdfScanProgress] = useState<string | null>(null);
  const [isFullScreen, setIsFullScreen] = useState(true);

  useEffect(() => {
    if (!isOpen) return;
    if (onEnsureAllCandidateDetails) {
      void onEnsureAllCandidateDetails();
    }
    setLiveKeywordsCv(vacancy.keywordsCv || '');
    if (initialCribaState && (!initialCribaState.vacancyId || initialCribaState.vacancyId === vacancy.id)) {
      setSearchQuery(initialCribaState.searchQuery ?? '');
      setMinAfinidad(initialCribaState.minAfinidad ?? 0);
      if (initialCribaState.cribaOptions) {
        setCribaOptions(sanitizeCribaOptions(initialCribaState.cribaOptions));
      } else {
        setCribaOptions(getDefaultCribaOptionsForVacancy(vacancy));
      }
    } else {
      setSearchQuery('');
      setMinAfinidad(0);
      setCribaOptions(getDefaultCribaOptionsForVacancy(vacancy));
    }
  }, [isOpen, vacancy.id, vacancy.keywordsCv, vacancy.ordenProximidadGeografica, initialCribaState, isPasVacancy]);

  const schools = useMemo(() => getSchoolsSettings(), [isOpen, vacancy.codigoColegio]);
  const targetSchool = useMemo(
    () => resolveSchoolRecord(vacancy.codigoColegio, vacancy.nombreColegio, schools),
    [vacancy.codigoColegio, vacancy.nombreColegio, schools]
  );

  const sortedSchools = useMemo(
    () =>
      [...schools].sort((a, b) =>
        (a.codigo || '').localeCompare(b.codigo || '', undefined, { numeric: true })
      ),
    [schools]
  );

  const selectedFilterSchool = useMemo(
    () =>
      cribaOptions.filterSchoolId
        ? schools.find((s) => s.id === cribaOptions.filterSchoolId)
        : undefined,
    [cribaOptions.filterSchoolId, schools]
  );

  const effectiveTargetSchool = selectedFilterSchool || targetSchool;

  const effectiveVacancyForEval = useMemo(
    () => ({
      ...vacancy,
      ...(isPasVacancy ? { keywordsCv: liveKeywordsCv } : {}),
      ...(selectedFilterSchool
        ? {
            codigoColegio: selectedFilterSchool.codigo,
            nombreColegio: `${selectedFilterSchool.nombre} (${selectedFilterSchool.ciudad})`,
          }
        : {}),
    }),
    [vacancy, selectedFilterSchool, isPasVacancy, liveKeywordsCv]
  );

  const deferredVacancyForEval = React.useDeferredValue(effectiveVacancyForEval);

  const evaluations = useMemo(() => {
    if (!isOpen) return [];
    const uniqueCandidates = dedupeCandidatesById(allCandidates);
    const list = uniqueCandidates.map((cand) =>
      evaluateCandidateForVacancy(
        cand,
        candidateDetailedMap?.[cand.id],
        deferredVacancyForEval,
        schools
      )
    );
    list.sort((a, b) =>
      compareCandidateEvaluations(a, b, {
        sortByResidenceProximity: Boolean(cribaOptions.sortByResidenceProximity),
      })
    );
    return list;
  }, [
    isOpen,
    allCandidates,
    candidateDetailedMap,
    deferredVacancyForEval,
    schools,
    cribaOptions.sortByResidenceProximity,
  ]);

  const funnelStats = useMemo(
    () => computeCribaFunnelStats(isOpen ? evaluations : [], cribaOptions, schools),
    [isOpen, evaluations, cribaOptions, schools]
  );

  const vacancyEtapas = useMemo(() => getVacancyEtapas(vacancy), [vacancy]);

  // Filas que se pintan: en tandas, para no montar miles de filas de golpe («ranking completo»).
  const [rowLimit, setRowLimit] = useState(CRIBA_ROW_BATCH);
  useEffect(() => {
    setRowLimit(CRIBA_ROW_BATCH);
  }, [isOpen, evaluations, cribaOptions, searchQuery]);

  if (!isOpen) return null;

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3600);
  };

  const handleScanDriveCvPdfs = async () => {
    if (isScanningPdfs) return;
    setIsScanningPdfs(true);
    setPdfScanProgress('Preparando expedientes y conectando con Google Drive...');
    try {
      const hydratedMap = onEnsureAllCandidateDetails
        ? await onEnsureAllCandidateDetails()
        : candidateDetailedMap || {};
      let token = getWorkspaceAccessToken();
      if (!token) {
        token = await authenticateGoogleDrive();
      }
      const res = await indexCandidateDriveCvPdfs(
        allCandidates,
        hydratedMap,
        token,
        (current, total, candidateName) => {
          setPdfScanProgress(`Leyendo PDF ${current}/${total}: ${candidateName}`);
        }
      );

      const entries = Object.entries(res.extractedByCandidateId);
      if (onCandidateDetailedUpdated && entries.length > 0) {
        for (const [candId, info] of entries) {
          const cand = allCandidates.find((c) => c.id === candId);
          const det = hydratedMap?.[candId] || candidateDetailedMap?.[candId] || cand?.detailedData;
          if (!cand || !det) continue;
          const prevDocs = det.driveIndexedDocs || [];
          const nextDocs = [
            ...prevDocs.filter((d) => d.fileId !== info.fileId),
            {
              fileId: info.fileId,
              name: info.fileName,
              mimeType: 'application/pdf',
              webViewLink: info.webViewLink,
              textoExtraido: info.textoExtraido,
              indexedAt: new Date().toISOString(),
            },
          ];
          const updatedDet: CandidateDetailed = {
            ...det,
            personal: {
              ...det.personal,
              cvArchivo: det.personal?.cvArchivo || info.fileName,
              cvTextoExtraido: det.personal?.cvTextoExtraido || info.textoExtraido,
            },
            driveIndexedDocs: nextDocs,
          };
          await onCandidateDetailedUpdated(cand, updatedDet);
        }
      }

      showToast(
        res.scannedCount === 0
          ? 'Todos los candidatos con enlace PDF ya tienen su currículum leído.'
          : `PDFs escaneados: ${res.scannedCount} · Currículums leídos y guardados: ${res.updatedCount}.`
      );
    } catch (err: any) {
      showToast(err?.message || 'No se pudieron leer los PDFs desde Google Drive.');
    } finally {
      setIsScanningPdfs(false);
      setPdfScanProgress(null);
    }
  };

  const flags = resolveEffectiveCribaFlags(cribaOptions, isPasVacancy);

  const filteredEvaluations = evaluations.filter((ev) => {
    if (!matchesCribaOptions(ev, cribaOptions, schools)) return false;

    if (searchQuery.trim()) {
      const candDet = candidateDetailedMap?.[ev.candidate.id] || ev.detailed;
      const matchedPerfiles = getCandidateMatchedPerfiles(ev.candidate, candDet);
      const indexedDocsText = (candDet?.driveIndexedDocs || [])
        .map((d) => `${d.name || ''} ${d.textoExtraido || ''}`)
        .join(' ');
      const reportesText = candDet?.valoracion?.reportes
        ? [candDet.valoracion.reportes.informeRrhh, candDet.valoracion.reportes.informeTutor, candDet.valoracion.reportes.informeDireccion].filter(Boolean).join(' ')
        : '';
      const searchable = [
        ev.candidate.name,
        ev.candidate.specialty,
        ev.candidate.department,
        ev.candidate.email,
        ev.candidate.phone,
        candDet?.personal?.dni || '',
        candDet?.postulaA?.comentarios || '',
        reportesText,
        ev.candidateTitulacion,
        ev.masterLabel,
        ev.candidateResidence,
        ev.candidateEtapas.join(' '),
        ev.candidateInterestSchools.join(' '),
        candDet?.personal?.cvTextoExtraido || '',
        candDet?.postulaA?.cvTextoExtraido || '',
        indexedDocsText,
        ...ev.matchedCvKeywords,
        ...matchedPerfiles,
      ].join(' ');
      if (!matchesMultilingualQuery(searchable, searchQuery)) return false;
    }

    if (ev.afinidad < minAfinidad) return false;
    return true;
  });

  const unassignedFilteredIds = filteredEvaluations
    .filter((ev) => !assignedCandidateIds.includes(ev.candidate.id))
    .map((ev) => ev.candidate.id);

  const strictEligibleCount = evaluations.filter((ev) => ev.passesCore6Criba && ev.passesExperiencia).length;

  const locationDropdownValue = cribaOptions.filterSchoolId
    ? `school:${cribaOptions.filterSchoolId}`
    : cribaOptions.filterZonaId
    ? `zona:${cribaOptions.filterZonaId}`
    : !cribaOptions.enforceZona
    ? 'any_location'
    : cribaOptions.zonaMode === 'exact_school_only'
    ? 'exact_school_only'
    : 'zona_or_school';

  const handleLocationDropdownChange = (val: string) => {
    if (val === 'zona_or_school') {
      setCribaOptions((prev) => ({
        ...prev,
        enforceZona: true,
        zonaMode: 'zona_or_school',
        filterZonaId: '',
        filterSchoolId: '',
      }));
    } else if (val === 'exact_school_only') {
      setCribaOptions((prev) => ({
        ...prev,
        enforceZona: true,
        zonaMode: 'exact_school_only',
        filterZonaId: '',
        filterSchoolId: '',
      }));
    } else if (val === 'any_location') {
      setCribaOptions((prev) => ({
        ...prev,
        enforceZona: false,
        zonaMode: 'zona_or_school',
        filterZonaId: '',
        filterSchoolId: '',
      }));
    } else if (val.startsWith('zona:')) {
      setCribaOptions((prev) => ({
        ...prev,
        enforceZona: true,
        zonaMode: 'zona_or_school',
        filterZonaId: val.slice(5),
        filterSchoolId: '',
      }));
    } else if (val.startsWith('school:')) {
      setCribaOptions((prev) => ({
        ...prev,
        enforceZona: true,
        zonaMode: 'zona_or_school',
        filterZonaId: '',
        filterSchoolId: val.slice(7),
      }));
    }
  };

  const toggleStep = (
    key:
      | 'enforceZona'
      | 'enforceZonaResidencia'
      | 'enforceEtapa'
      | 'enforceEspecialidad'
      | 'enforceCvKeywords'
      | 'enforceMaster'
      | 'enforceIdiomas'
      | 'enforceExperiencia'
      | 'excludeDocentesInPas'
      | 'sortByResidenceProximity'
  ) => {
    setCribaOptions((prev) => {
      if (key === 'sortByResidenceProximity') {
        return {
          ...prev,
          sortByResidenceProximity: !prev.sortByResidenceProximity,
        };
      }
      const resolved = resolveEffectiveCribaFlags(prev, isPasVacancy);
      const next: CribaFilterOptions = {
        ...prev,
        enforceZonaResidencia: resolved.enforceZonaResidencia,
        enforceEtapa: resolved.enforceEtapa,
        enforceEspecialidad: resolved.enforceEspecialidad,
        enforceCvKeywords: resolved.enforceCvKeywords,
        enforceMaster: resolved.enforceMaster,
        enforceDeca: false,
        enforceIdiomas: resolved.enforceIdiomas,
        excludeDocentesInPas: resolved.excludeDocentesInPas,
        [key]: !resolved[key],
      };
      next.enforceTitulacion = isPasVacancy
        ? false
        : Boolean(next.enforceEtapa && next.enforceEspecialidad);
      next.enforceRequisitos = isPasVacancy
        ? false
        : Boolean(next.enforceMaster && next.enforceIdiomas);
      return next;
    });
  };

  const handleAssignFiltered = () => {
    if (unassignedFilteredIds.length === 0) return;
    if (onAssignMultipleCandidates) {
      onAssignMultipleCandidates(vacancy.id, unassignedFilteredIds);
    } else {
      unassignedFilteredIds.forEach((id) => onAssignCandidate(vacancy.id, id));
    }
    showToast(`${unassignedFilteredIds.length} candidatos asignados a ${vacancy.numRegistro}`);
  };

  const defaultOptionsForVacancy = getDefaultCribaOptionsForVacancy(vacancy);

  const handleResetFilters = () => {
    setCribaOptions(defaultOptionsForVacancy);
    setSearchQuery('');
    setLiveKeywordsCv(vacancy.keywordsCv || '');
    setMinAfinidad(0);
  };

  const activeIdiomasReq = [
    vacancy.requiereCatalan ? 'Cat./Val.' : null,
    vacancy.requiereIngles ? 'Inglés' : null,
    vacancy.requiereFrances ? 'Francés' : null,
  ].filter(Boolean) as string[];

  const hasCustomFilters = isPasVacancy
    ? locationDropdownValue !== 'zona_or_school' ||
      !flags.enforceZona ||
      !flags.excludeDocentesInPas ||
      flags.enforceCvKeywords !== Boolean(defaultOptionsForVacancy.enforceCvKeywords) ||
      liveKeywordsCv.trim() !== (vacancy.keywordsCv || '').trim() ||
      flags.enforceExperiencia !== Boolean(defaultOptionsForVacancy.enforceExperiencia) ||
      Boolean(cribaOptions.sortByResidenceProximity) !== Boolean(defaultOptionsForVacancy.sortByResidenceProximity) ||
      searchQuery.trim() !== '' ||
      minAfinidad > 0
    : locationDropdownValue !== 'zona_or_school' ||
      !flags.enforceZona ||
      !flags.enforceZonaResidencia ||
      !flags.enforceEtapa ||
      !flags.enforceEspecialidad ||
      !flags.enforceMaster ||
      !flags.enforceIdiomas ||
      !flags.enforceExperiencia ||
      Boolean(cribaOptions.sortByResidenceProximity) !== Boolean(defaultOptionsForVacancy.sortByResidenceProximity) ||
      searchQuery.trim() !== '' ||
      minAfinidad > 0;

  const etapasDisplay = vacancyEtapas.length > 0 ? vacancyEtapas.join(' · ') : 'Todas';
  const titulacionesDisplay = [
    vacancy.nombreAsignatura,
    vacancy.primeraTitulacion ? `1ª: ${vacancy.primeraTitulacion}` : null,
    vacancy.segundaTitulacion ? `2ª: ${vacancy.segundaTitulacion}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const subjectDisplay = isPasVacancy
    ? liveKeywordsCv.trim() || vacancy.subcategoriaPas || vacancy.nombreAsignatura || 'Lectura CV PDF'
    : titulacionesDisplay || 'Sin especificar';

  const cribaSteps = isPasVacancy
    ? [
        {
          num: 1,
          key: 'enforceZona' as const,
          label: 'Colegio (zona)',
          detail: effectiveTargetSchool?.zona || 'Zona vacante',
          active: flags.enforceZona,
          count: funnelStats.step1Zona,
        },
        {
          num: 2,
          key: 'excludeDocentesInPas' as const,
          label: 'Solo No Docentes',
          detail: 'Excluye perfil exclusivamente docente',
          active: flags.excludeDocentesInPas,
          count: funnelStats.stepPasRole,
        },
        {
          num: 3,
          key: 'enforceCvKeywords' as const,
          label: 'Palabras CV (PDF)',
          detail: liveKeywordsCv.trim() || 'Todas / Sin palabras clave',
          active: flags.enforceCvKeywords,
          count: funnelStats.stepCvKeywords,
        },
      ]
    : [
        {
          num: 1,
          key: 'enforceZona' as const,
          label: 'Colegio',
          detail: effectiveTargetSchool?.zona || 'Zona vacante',
          active: flags.enforceZona,
          count: funnelStats.step1Zona,
        },
        {
          num: 2,
          key: 'enforceZonaResidencia' as const,
          label: 'Zona residencia',
          detail: effectiveTargetSchool?.zona || effectiveTargetSchool?.ciudad || 'Residencia en zona',
          active: flags.enforceZonaResidencia,
          count: funnelStats.step2ZonaResidencia,
        },
        {
          num: 3,
          key: 'enforceEtapa' as const,
          label: 'Etapa',
          detail: etapasDisplay,
          active: flags.enforceEtapa,
          count: funnelStats.step2Etapa,
        },
        {
          num: 4,
          key: 'enforceEspecialidad' as const,
          label: 'Titulación',
          detail: subjectDisplay,
          active: flags.enforceEspecialidad,
          count: funnelStats.step3Especialidad,
        },
        {
          num: 5,
          key: 'enforceMaster' as const,
          label: 'Máster',
          detail: vacancy.requiereMasterHabilitacion ? 'Requerido' : 'No req.',
          active: flags.enforceMaster,
          count: funnelStats.step4Master,
        },
        {
          num: 6,
          key: 'enforceIdiomas' as const,
          label: 'Idiomas',
          detail: activeIdiomasReq.length > 0 ? activeIdiomasReq.join(', ') : 'No req.',
          active: flags.enforceIdiomas,
          count: funnelStats.step6Idiomas,
        },
      ];

  const activeStepsSummary = [
    ...cribaSteps.map((s) => `${s.num}. ${s.label}: ${s.active ? s.detail : 'Omitido'}`),
    cribaOptions.sortByResidenceProximity
      ? 'Orden: Proximidad geográfica de residencia'
      : null,
    searchQuery.trim() ? `Búsqueda: "${searchQuery.trim()}"` : null,
    minAfinidad > 0 ? `Afinidad ≥ ${minAfinidad}%` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const handleExportCribaCsv = () => {
    exportCribaToSpreadsheet({
      vacancy: effectiveVacancyForEval,
      evaluations: filteredEvaluations,
      assignedCandidateIds,
      schoolLabel: targetSchool?.nombre || vacancy.nombreColegio,
      activeStepsSummary,
    });
    showToast(`Exportada hoja de cálculo con ${filteredEvaluations.length} candidatos de la criba.`);
  };

  const buildCurrentCribaContext = (): CribaReturnContext => ({
    vacancyId: vacancy.id,
    vacancyCode: vacancy.numRegistro,
    vacancyTitle: vacancy.puestoVacante,
    source: 'match-modal',
    returnNav: isPasVacancy ? 'vacantes-no-docentes' : 'vacantes',
    searchQuery,
    minAfinidad,
    cribaOptions,
  });

  return (
    <div
      className={`fixed inset-0 z-50 bg-neutral-950/65 flex items-center justify-center ${
        isFullScreen ? 'p-0' : 'p-2 sm:p-5 overflow-y-auto'
      }`}
    >
      <div
        className={`bg-white flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150 ${
          isFullScreen
            ? 'w-full h-full max-w-none max-h-none rounded-none border-0'
            : 'rounded-2xl max-w-6xl w-full my-2 shadow-2xl border border-neutral-200 max-h-[94vh]'
        }`}
      >
        {/* CABECERA CLARA Y SENCILLA */}
        <div className="px-6 py-5 bg-white border-b border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-mono font-bold text-brand-700 bg-brand-50 px-2.5 py-0.5 rounded-lg border border-brand-200">
                {vacancy.numRegistro}
              </span>
              <span className="text-xs font-semibold text-neutral-700 truncate">
                {targetSchool?.nombre || vacancy.nombreColegio?.split('(')[0] || 'Sin centro'}
              </span>
              {targetSchool && (
                <>
                  <span className="text-neutral-300">·</span>
                  <span className="text-xs text-neutral-600">
                    {targetSchool.ciudad} ({targetSchool.provincia})
                  </span>
                  <span className="text-neutral-300">·</span>
                  <span className="text-xs font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-lg border border-indigo-200">
                    Zona {targetSchool.zona}
                  </span>
                </>
              )}
            </div>
            <h3 className="text-xl font-black text-neutral-950">
              {isPasVacancy
                ? 'Buscar candidatos afines · Vacante No Docente (Lectura CV / PDF)'
                : 'Buscar candidatos afines · Criba ordenada (1 → 6)'}
            </h3>
            <p className="text-xs sm:text-sm text-neutral-600 truncate">
              {vacancy.puestoVacante || 'Sin denominación'}
              {isPasVacancy ? ' · No Docente' : vacancyEtapas.length > 0 ? ` · ${etapasDisplay}` : ''}
              {subjectDisplay !== 'Sin especificar' ? ` · ${subjectDisplay}` : ''}
            </p>
            {isLoadingAllDetails && (
              <p className="text-xs font-semibold text-brand-700 bg-brand-50 border border-brand-200 rounded-lg px-2.5 py-1 inline-block mt-1">
                Cargando expedientes detallados para completar la criba...
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            {isPasVacancy && (
              <button
                type="button"
                disabled={isScanningPdfs}
                onClick={handleScanDriveCvPdfs}
                className="px-3 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-xs"
                title="Leer y extraer texto de currículums PDF almacenados en Google Drive"
              >
                <FileText className="w-4 h-4" />
                <span>{isScanningPdfs ? (pdfScanProgress || 'Leyendo PDFs...') : 'Leer PDFs de CV (Drive)'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleExportCribaCsv}
              className="px-3 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              title="Exportar candidatos de la criba actual a Excel / CSV"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
              <span>Exportar Excel</span>
            </button>
            <button
              type="button"
              onClick={() => setIsCribaPrintOpen(true)}
              className="px-3 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              title="Imprimir o descargar en PDF (DIN A4) los resultados de esta criba"
            >
              <Printer className="w-4 h-4 text-amber-700" />
              <span>Imprimir / PDF</span>
            </button>
            {unassignedFilteredIds.length > 0 && (
              <button
                type="button"
                onClick={handleAssignFiltered}
                className="px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs sm:text-sm font-bold shadow-sm transition flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4 text-amber-200" />
                <span>Asignar aptos ({unassignedFilteredIds.length})</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsFullScreen((prev) => !prev)}
              className="p-2.5 rounded-xl text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 transition-colors cursor-pointer"
              title={isFullScreen ? 'Reducir ventana' : 'Ampliar a ventana completa'}
              aria-label={isFullScreen ? 'Reducir ventana' : 'Ampliar a ventana completa'}
            >
              {isFullScreen ? <Minimize2 className="w-5 h-5" /> : <Maximize2 className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2.5 rounded-xl text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 transition-colors cursor-pointer"
              aria-label="Cerrar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {toastMessage && (
          <div className="bg-emerald-600 text-white px-6 py-2.5 text-xs font-bold flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-200" />
              <span>{toastMessage}</span>
            </div>
            <button onClick={() => setToastMessage(null)} className="text-white/80 hover:text-white cursor-pointer">
              ✕
            </button>
          </div>
        )}

        {/* BARRA DE FILTROS Y EMBUDO SECUENCIAL */}
        <div className="px-6 py-4 bg-neutral-50 border-b border-neutral-200 space-y-3 shrink-0">
          {isPasVacancy && (
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 p-3 rounded-2xl bg-teal-50/80 border border-teal-200">
              <span className="text-xs font-black text-teal-950 uppercase tracking-wider shrink-0 flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-teal-700" />
                <span>Palabras en CV (PDF):</span>
              </span>
              <input
                type="text"
                value={liveKeywordsCv}
                onChange={(e) => {
                  const next = e.target.value;
                  setLiveKeywordsCv(next);
                  setCribaOptions((prev) => ({
                    ...prev,
                    enforceCvKeywords: Boolean(next.trim()),
                  }));
                }}
                placeholder="Ej. mantenimiento, electricidad, contabilidad, limpieza, cocina, monitor..."
                className="flex-1 h-9 px-3 rounded-xl border border-teal-300 bg-white text-xs sm:text-sm font-bold text-neutral-950 focus:outline-none focus:border-teal-600"
              />
              {liveKeywordsCv.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    setLiveKeywordsCv('');
                    setCribaOptions((prev) => ({ ...prev, enforceCvKeywords: false }));
                  }}
                  className="text-xs font-bold text-teal-800 hover:underline px-2 shrink-0 cursor-pointer"
                >
                  Limpiar
                </button>
              )}
            </div>
          )}

          {/* Fila 1: Buscador + Zona/Colegio + Afinidad + Reset */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
            <div className="md:col-span-4 relative">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isPasVacancy
                    ? 'Buscar dentro de CV (PDF), nombre o colegio...'
                    : 'Buscar por nombre, perfil, titulación o colegio...'
                }
                className="w-full h-10 pl-10 pr-8 text-sm rounded-xl border border-neutral-300 focus:outline-none focus:border-brand-600 bg-white text-neutral-900"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="md:col-span-5 relative flex items-center">
              <MapPin className="w-4 h-4 text-brand-600 absolute left-3.5 pointer-events-none" />
              <select
                aria-label="Filtrar por Zona o Colegio de interés"
                value={locationDropdownValue}
                onChange={(e) => handleLocationDropdownChange(e.target.value)}
                className="w-full h-10 pl-10 pr-3 rounded-xl border border-neutral-300 bg-white text-sm font-semibold text-neutral-800 focus:outline-none focus:border-brand-600 cursor-pointer truncate"
              >
                <option value="zona_or_school">1. Colegio elegido o su zona</option>
                <option value="exact_school_only">1. Solo este colegio exacto</option>
                <option value="any_location">1. Cualquier zona (sin filtro)</option>
                <optgroup label="Por zona de interés">
                  {TAXONOMY_ZONAS.filter((z) => z.id !== 'zona-sin-sede').map((z) => (
                    <option key={z.id} value={`zona:${z.id}`}>
                      Zona: {z.name}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Por colegio de interés concreto">
                  {sortedSchools.map((s) => (
                    <option key={s.id} value={`school:${s.id}`}>
                      [{s.codigo}] {s.nombre.replace(/^Colegio\s*/i, '').trim()} ({s.ciudad})
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>

            <div className="md:col-span-3 flex items-center justify-end gap-2">
              <div className="flex items-center gap-1.5 h-10 bg-white px-2.5 rounded-xl border border-neutral-300 text-xs">
                <span className="text-neutral-500">Afinidad:</span>
                <select
                  value={minAfinidad}
                  onChange={(e) => setMinAfinidad(parseInt(e.target.value, 10))}
                  className="bg-transparent font-semibold text-neutral-900 focus:outline-none cursor-pointer"
                >
                  <option value="0">Todas</option>
                  <option value="60">≥ 60%</option>
                  <option value="75">≥ 75%</option>
                  <option value="85">≥ 85%</option>
                </select>
              </div>

              <span className="inline-flex items-center h-10 px-3 rounded-xl bg-white border border-neutral-200 text-xs font-bold text-neutral-800 tabular-nums shrink-0">
                {filteredEvaluations.length} / {allCandidates.length}
              </span>
            </div>
          </div>

          {/* Fila 2: Embudo secuencial estricto */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-2xs text-neutral-600">
              <span className="font-semibold">
                {isPasVacancy
                  ? 'Criba No Docente (1. Colegio/Zona → 2. Solo No Docentes → 3. Palabras en CV PDF · Sin Etapas, Asignaturas, Idiomas ni DECA):'
                  : 'Orden estricto de criba (haz clic para activar o relajar cada paso):'}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleStep('sortByResidenceProximity')}
                  aria-pressed={Boolean(cribaOptions.sortByResidenceProximity)}
                  title="Ordenar los candidatos de más cercano a más lejano según su localidad/provincia de residencia respecto al colegio de la vacante"
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-bold cursor-pointer transition ${
                    cribaOptions.sortByResidenceProximity
                      ? 'bg-teal-600 text-white border-teal-700 shadow-xs hover:bg-teal-700'
                      : 'bg-white text-neutral-700 border-neutral-300 hover:border-teal-400 hover:text-teal-800 hover:bg-teal-50/50'
                  }`}
                >
                  <Navigation className="w-3 h-3" />
                  <span>
                    {cribaOptions.sortByResidenceProximity
                      ? 'Ordenado: Proximidad geográfica de residencia ✓'
                      : 'Ordenar por proximidad geográfica de residencia'}
                  </span>
                </button>
                {(vacancy.experienciaMinima || 0) > 0 && (
                  <button
                    type="button"
                    onClick={() => toggleStep('enforceExperiencia')}
                    aria-pressed={flags.enforceExperiencia}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-bold cursor-pointer transition ${
                      flags.enforceExperiencia
                        ? 'bg-amber-500 text-white border-amber-600 shadow-xs hover:bg-amber-600'
                        : 'bg-white text-neutral-500 border-dashed border-neutral-300 hover:border-neutral-400 hover:text-neutral-700'
                    }`}
                  >
                    {flags.enforceExperiencia ? (
                      <Check className="w-3 h-3 stroke-[3]" />
                    ) : (
                      <Briefcase className="w-3 h-3" />
                    )}
                    <span>+ Exp. {vacancy.experienciaMinima}+ a.</span>
                  </button>
                )}
                {hasCustomFilters && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="inline-flex items-center gap-1 text-brand-700 hover:underline font-semibold cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Restablecer</span>
                  </button>
                )}
              </div>
            </div>

            <div
              className={`grid gap-2.5 ${
                isPasVacancy
                  ? 'grid-cols-1 sm:grid-cols-3'
                  : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6'
              }`}
            >
              {cribaSteps.map((step) => (
                <button
                  key={step.key}
                  type="button"
                  onClick={() => toggleStep(step.key)}
                  aria-pressed={step.active}
                  title={`${step.num}. ${step.label}: ${step.detail} (${step.count} candidatos superan hasta este paso). Estado: ${step.active ? 'Activo (clic para omitir)' : 'Omitido (clic para activar)'}`}
                  className={`text-left px-3 py-2.5 rounded-xl border transition cursor-pointer flex flex-col justify-between gap-1.5 ${
                    step.active
                      ? 'bg-brand-600 text-white border-brand-700 shadow-md ring-2 ring-brand-500/25 hover:bg-brand-700'
                      : 'bg-neutral-100/80 text-neutral-400 border-dashed border-neutral-300 hover:bg-white hover:border-neutral-400 hover:text-neutral-600'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5 w-full">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {step.active ? (
                        <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-white text-brand-600 shrink-0 shadow-2xs">
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        </span>
                      ) : (
                        <span className="inline-flex items-center justify-center w-4 h-4 rounded-full border border-neutral-300 bg-white/80 shrink-0" />
                      )}
                      <span
                        className={`text-2xs truncate ${
                          step.active ? 'font-extrabold text-white' : 'font-semibold text-neutral-500'
                        }`}
                      >
                        {step.num}. {step.label}
                      </span>
                    </div>
                    <span
                      className={`text-2xs font-mono font-black tabular-nums px-1.5 py-0.5 rounded-lg shrink-0 ${
                        step.active
                          ? step.count > 0
                            ? 'bg-white text-brand-700'
                            : 'bg-rose-500 text-white'
                          : 'bg-neutral-200/80 text-neutral-500 font-semibold'
                      }`}
                    >
                      {step.count}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-1 w-full">
                    <span
                      className={`text-2xs truncate ${
                        step.active ? 'text-brand-100 font-medium' : 'text-neutral-400 italic'
                      }`}
                    >
                      {step.active ? step.detail : 'Omitido'}
                    </span>
                    <span
                      className={`text-2xs font-bold uppercase tracking-wider shrink-0 px-1.5 py-0.5 rounded ${
                        step.active
                          ? 'bg-brand-700/80 text-brand-50'
                          : 'bg-neutral-200/60 text-neutral-400'
                      }`}
                    >
                      {step.active ? 'Activo' : 'Off'}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* LISTADO LIMPIO Y ESPACIOSO DE CANDIDATOS */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-3 bg-white">
          {filteredEvaluations.length === 0 ? (
            <div className="py-12 px-6 text-center text-neutral-500 bg-neutral-50 rounded-2xl border border-neutral-200 space-y-3">
              <Users className="w-10 h-10 text-neutral-300 mx-auto" />
              <div>
                <p className="font-bold text-base text-neutral-900">
                  No hay candidatos que superen todos los filtros activos
                </p>
                <p className="text-xs sm:text-sm text-neutral-500 mt-1 max-w-md mx-auto">
                  {isPasVacancy
                    ? 'Revisa el criterio de Zona/Colegio o el filtro de perfil PAS/No docente, o pulsa abajo para ver el ranking completo.'
                    : 'Revisa los contadores del embudo (1 → 6) para ver en qué criterio se reduce la bolsa, o pulsa abajo para ver el ranking completo ordenado.'}
                </p>
              </div>
              <div className="flex items-center justify-center gap-2 flex-wrap pt-1">
                <button
                  type="button"
                  onClick={() =>
                    setCribaOptions({
                      enforceZona: false,
                      enforceZonaResidencia: false,
                      enforceEtapa: false,
                      enforceEspecialidad: false,
                      enforceMaster: false,
                      enforceDeca: false,
                      enforceIdiomas: false,
                      excludeDocentesInPas: false,
                      sortByResidenceProximity: cribaOptions.sortByResidenceProximity,
                      enforceTitulacion: false,
                      enforceExperiencia: false,
                      enforceRequisitos: false,
                      zonaMode: 'zona_or_school',
                      filterZonaId: '',
                      filterSchoolId: '',
                    })
                  }
                  className="px-4 py-2 rounded-xl bg-white border border-neutral-300 hover:bg-neutral-100 text-neutral-800 text-xs font-bold cursor-pointer"
                >
                  Ver ranking completo ({allCandidates.length})
                </button>
              </div>
            </div>
          ) : (
            filteredEvaluations.slice(0, rowLimit).map((ev, index) => {
              const isAssigned = assignedCandidateIds.includes(ev.candidate.id);
              const passesFull6 = ev.passesCore6Criba;

              return (
                <div
                  key={ev.candidate.id}
                  className={`p-4 rounded-2xl border transition flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                    isAssigned
                      ? 'border-purple-200 bg-purple-50/35'
                      : passesFull6
                      ? 'border-neutral-200 hover:border-brand-300 bg-white'
                      : 'border-neutral-200/80 bg-neutral-50/50'
                  }`}
                >
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    {/* Posición ranking + Iniciales */}
                    <div className="flex flex-col items-center gap-1 shrink-0">
                      <div
                        className={`w-10 h-10 rounded-full font-bold text-xs flex items-center justify-center ${
                          passesFull6
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-neutral-200 text-neutral-700'
                        }`}
                      >
                        {ev.candidate.name
                          .split(' ')
                          .map((n) => n[0])
                          .slice(0, 2)
                          .join('')}
                      </div>
                      <span className="text-2xs font-mono font-bold text-neutral-400">
                        #{index + 1}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1 space-y-2">
                      {/* Nombre + Estado claro */}
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="font-bold text-sm sm:text-base text-neutral-950">
                          {ev.candidate.name}
                        </h4>

                        {passesFull6 && ev.passesExperiencia ? (
                          <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                            {isPasVacancy ? `Apto No Docente · ${ev.afinidad}%` : `Apto 6/6 · ${ev.afinidad}%`}
                          </span>
                        ) : (
                          <span
                            className="text-xs font-medium text-amber-800 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200"
                            title={ev.failedReasons.join(' | ')}
                          >
                            {ev.failedReasons[0] || `Afinidad ${ev.afinidad}%`}
                          </span>
                        )}

                        {ev.zoneStatus === 'exact_school' && (
                          <span className="text-2xs font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                            Colegio exacto
                          </span>
                        )}
                        {ev.zoneStatus === 'zone_match' && (
                          <span className="text-2xs font-semibold text-brand-800 bg-brand-50 px-2 py-0.5 rounded-full border border-brand-200">
                            Misma zona ({effectiveTargetSchool?.zona || ev.vacancyZoneLabel})
                          </span>
                        )}
                        {ev.zoneStatus === 'network_wide' && (
                          <span className="text-2xs font-semibold text-sky-800 bg-sky-50 px-2 py-0.5 rounded-full border border-sky-200">
                            Toda la red
                          </span>
                        )}
                        {ev.zoneStatus === 'residence_match' && (
                          <span className="text-2xs font-medium text-neutral-700 bg-neutral-100 px-2 py-0.5 rounded-full border border-neutral-200">
                            Reside en zona
                          </span>
                        )}

                        {isAssigned && (
                          <span className="text-xs font-semibold text-purple-700 bg-purple-50 px-2.5 py-0.5 rounded-full border border-purple-200">
                            ✓ Asignado
                          </span>
                        )}
                      </div>

                      {/* Barra compacta con el desglose */}
                      {isPasVacancy ? (
                        <div className="space-y-1.5">
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 text-2xs">
                            <div
                              className={`px-2 py-1 rounded-lg border truncate ${
                                ev.passesZona
                                  ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                                  : 'bg-rose-50/70 border-rose-200 text-rose-800'
                              }`}
                              title={ev.zoneLabel}
                            >
                              {ev.passesZona ? '✓' : '✕'} 1. Zona
                            </div>
                            <div
                              className={`px-2 py-1 rounded-lg border truncate ${
                                ev.passesPasRole
                                  ? ev.hasPasProfileSignal
                                    ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                                    : 'bg-teal-50/70 border-teal-200 text-teal-900'
                                  : 'bg-rose-50/70 border-rose-200 text-rose-800'
                              }`}
                            >
                              {ev.passesPasRole
                                ? ev.hasPasProfileSignal
                                  ? '✓ Perfil No Docente'
                                  : '✓ No docente'
                                : '✕ Perfil docente'}
                            </div>
                            <div
                              className={`px-2 py-1 rounded-lg border truncate ${
                                ev.cvKeywordTokens.length > 0
                                  ? ev.matchedCvInPdf
                                    ? 'bg-emerald-50/80 border-emerald-300 text-emerald-900 font-bold'
                                    : ev.matchedCvKeywords.length > 0
                                    ? 'bg-teal-50 border-teal-200 text-teal-900 font-semibold'
                                    : ev.hasCvPdfText
                                    ? 'bg-rose-50/70 border-rose-200 text-rose-800'
                                    : 'bg-amber-50 border-amber-200 text-amber-900'
                                  : ev.hasCvPdfText
                                  ? 'bg-emerald-50/60 border-emerald-200 text-emerald-900'
                                  : 'bg-neutral-100 border-neutral-200 text-neutral-600'
                              }`}
                              title={
                                ev.matchedCvKeywords.length > 0
                                  ? `Palabras encontradas: ${ev.matchedCvKeywords.join(', ')}`
                                  : undefined
                              }
                            >
                              {ev.cvKeywordTokens.length > 0
                                ? ev.matchedCvInPdf
                                  ? `✓ En PDF: ${ev.matchedCvKeywords.join(', ')}`
                                  : ev.matchedCvKeywords.length > 0
                                  ? `✓ En ficha: ${ev.matchedCvKeywords.join(', ')}`
                                  : ev.hasCvPdfText
                                  ? '✕ Sin coincidencia en PDF'
                                  : '– PDF pendiente de leer'
                                : ev.hasCvPdfText
                                ? '✓ CV PDF leído'
                                : '– PDF pendiente de leer'}
                            </div>
                          </div>

                          {ev.cvKeywordSnippet && (
                            <p className="text-xs text-teal-950 bg-teal-50/80 border border-teal-200 rounded-xl px-3 py-1.5 leading-relaxed">
                              <strong className="text-teal-800">Extracto CV / PDF:</strong> {ev.cvKeywordSnippet}
                            </p>
                          )}
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-6 gap-1.5 text-2xs">
                          <div
                            className={`px-2 py-1 rounded-lg border truncate ${
                              ev.passesZona
                                ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                                : 'bg-rose-50/70 border-rose-200 text-rose-800'
                            }`}
                            title={ev.zoneLabel}
                          >
                            {ev.passesZona ? '✓' : '✕'} 1. Colegio
                          </div>
                          <div
                            className={`px-2 py-1 rounded-lg border truncate ${
                              ev.passesZonaResidencia
                                ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                                : 'bg-rose-50/70 border-rose-200 text-rose-800'
                            }`}
                            title={ev.residenceZoneLabel || ev.candidateResidence || 'Sin especificar'}
                          >
                            {ev.passesZonaResidencia ? '✓' : '✕'} 2. Z. Resid.
                          </div>
                          <div
                            className={`px-2 py-1 rounded-lg border truncate ${
                              ev.etapaMatch
                                ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                                : 'bg-rose-50/70 border-rose-200 text-rose-800'
                            }`}
                            title={`Etapas CV: ${ev.candidateEtapas.join(', ')}`}
                          >
                            {ev.etapaMatch ? '✓' : '✕'} 3. Etapa
                          </div>
                          <div
                            className={`px-2 py-1 rounded-lg border truncate ${
                              ev.specialtyMatch
                                ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                                : 'bg-rose-50/70 border-rose-200 text-rose-800'
                            }`}
                            title={ev.candidateTitulacion}
                          >
                            {ev.specialtyMatch ? '✓' : '✕'} 4. Titulación
                          </div>
                          <div
                            className={`px-2 py-1 rounded-lg border truncate ${
                              ev.passesMaster
                                ? ev.hasMaster
                                  ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                                  : 'bg-neutral-100 border-neutral-200 text-neutral-700'
                                : 'bg-rose-50/70 border-rose-200 text-rose-800'
                            }`}
                            title={ev.masterLabel}
                          >
                            {ev.passesMaster ? (ev.hasMaster ? '✓' : '–') : '✕'} 5. Máster
                          </div>
                          <div
                            className={`px-2 py-1 rounded-lg border truncate ${
                              ev.passesIdiomas
                                ? ev.languagesCount > 0
                                  ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                                  : 'bg-neutral-100 border-neutral-200 text-neutral-700'
                                : 'bg-rose-50/70 border-rose-200 text-rose-800'
                            }`}
                            title={[
                              ev.hasCatalan ? `Cat./Val.: ${ev.catalanLevel}` : null,
                              ev.hasIngles ? `Inglés: ${ev.inglesLevel}` : null,
                              ev.hasFrances ? `Francés: ${ev.francesLevel}` : null,
                            ]
                              .filter(Boolean)
                              .join(' · ') || 'Sin idiomas acreditados'}
                          >
                            {ev.passesIdiomas ? (ev.languagesCount > 0 ? '✓' : '–') : '✕'} 6. Idiomas
                          </div>
                        </div>
                      )}

                      {/* Residencia, experiencia (y titulación/idiomas solo en docentes) */}
                      <div className="flex items-center gap-2 flex-wrap text-xs text-neutral-600">
                        {!isPasVacancy && (
                          <>
                            <span className="font-medium text-neutral-800">
                              {ev.candidateTitulacion}
                            </span>
                            <span className="text-neutral-300">·</span>
                          </>
                        )}
                        <span className="inline-flex items-center gap-1 text-neutral-800 font-medium bg-neutral-100 px-2 py-0.5 rounded-lg border border-neutral-200">
                          <MapPin className="w-3 h-3 text-brand-600 shrink-0" />
                          <span>Residencia: <strong>{ev.candidateResidence || 'No especificada'}</strong></span>
                          {ev.residenceProximityTier > 0 && (
                            <span className="ml-1 px-1.5 py-0.5 rounded text-2xs font-bold bg-teal-50 text-teal-800 border border-teal-200">
                              {ev.residenceProximityLabel}
                            </span>
                          )}
                        </span>
                        <span className="text-neutral-300">·</span>
                        <span>{ev.candidateExperienceYears} años exp.</span>
                        {!isPasVacancy && ev.hasCatalan && (
                          <>
                            <span className="text-neutral-300">·</span>
                            <span className="text-emerald-700 font-medium">
                              Cat./Val.: {ev.catalanLevel}
                            </span>
                          </>
                        )}
                        {!isPasVacancy && ev.hasIngles && (
                          <>
                            <span className="text-neutral-300">·</span>
                            <span className="text-emerald-700 font-medium">
                              Inglés: {ev.inglesLevel}
                            </span>
                          </>
                        )}
                        {!isPasVacancy && ev.hasFrances && (
                          <>
                            <span className="text-neutral-300">·</span>
                            <span className="text-emerald-700 font-medium">
                              Francés: {ev.francesLevel}
                            </span>
                          </>
                        )}
                      </div>

                      {/* Colegios de interés: visible y con tarjeta completa al pasar el ratón */}
                      <CandidateColegiosInteresBadge
                        evaluation={ev}
                        targetSchool={effectiveTargetSchool}
                        vacancyCode={effectiveVacancyForEval.codigoColegio}
                        vacancyName={effectiveVacancyForEval.nombreColegio}
                        compact
                      />
                    </div>
                  </div>

                  {/* Acciones simples a la derecha */}
                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    {onOpenCandidateProfile && (
                      <button
                        type="button"
                        onClick={() => onOpenCandidateProfile(ev.candidate.id, buildCurrentCribaContext())}
                        className="px-3 py-2 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-700 text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Ver ficha</span>
                      </button>
                    )}

                    {!isAssigned ? (
                      <button
                        type="button"
                        onClick={() => {
                          onAssignCandidate(vacancy.id, ev.candidate.id);
                          showToast(`${ev.candidate.name} asignado/a a la vacante`);
                        }}
                        className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Asignar</span>
                      </button>
                    ) : (
                      <span className="px-3.5 py-2 rounded-xl bg-purple-100 text-purple-800 text-xs font-bold flex items-center gap-1.5">
                        <Check className="w-3.5 h-3.5" />
                        <span>Asignado</span>
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
          {filteredEvaluations.length > rowLimit && (
            <div className="flex items-center justify-between gap-3 px-6 py-3 text-sm">
              <span className="text-neutral-500 tabular-nums">
                Se muestran {rowLimit.toLocaleString('es-ES')} de {filteredEvaluations.length.toLocaleString('es-ES')}
              </span>
              <button
                type="button"
                onClick={() => setRowLimit((n) => n + CRIBA_ROW_BATCH)}
                className="rounded-lg border border-neutral-200 bg-white px-3 py-1.5 font-medium text-neutral-800 shadow-xs transition-colors hover:bg-neutral-50"
              >
                Mostrar {Math.min(CRIBA_ROW_BATCH, filteredEvaluations.length - rowLimit)} más
              </button>
            </div>
          )}
        </div>

        {/* PIE SENCILLO */}
        <div className="px-6 py-3.5 bg-neutral-50 border-t border-neutral-200 flex items-center justify-between gap-3 text-xs text-neutral-500 shrink-0">
          <span>
            {isPasVacancy
              ? `${strictEligibleCount} candidatos aptos por Zona, perfil No Docente y lectura CV/PDF (sin Etapas, Asignaturas, Idiomas ni DECA).`
              : `${strictEligibleCount} candidatos superan los 6 criterios de la criba en el orden establecido.`}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white font-bold cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      </div>

      {/* Modal de Impresión y PDF DIN A4 de la Criba Ordenada */}
      <VacancyCribaPrintModal
        isOpen={isCribaPrintOpen}
        onClose={() => setIsCribaPrintOpen(false)}
        vacancy={effectiveVacancyForEval}
        evaluations={filteredEvaluations}
        assignedCandidateIds={assignedCandidateIds}
        schoolLabel={effectiveTargetSchool?.nombre || vacancy.nombreColegio}
        zoneLabel={effectiveTargetSchool?.zona}
        activeStepsSummary={activeStepsSummary}
      />
    </div>
  );
};
