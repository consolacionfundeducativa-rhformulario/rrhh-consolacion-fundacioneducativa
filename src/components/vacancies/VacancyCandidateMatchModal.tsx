import { isExcludedFromCriba } from '../../utils/cribaExclusion';
import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Users,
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
import { getWorkspaceAccessToken } from '../../services/workspaceTokenStore';
import { dedupeCandidatesById } from '../../utils/candidateDateSort';
import { CandidateColegiosInteresBadge } from './CandidateColegiosInteresBadge';
import {
  VacancyCribaPrintModal,
  exportCribaToSpreadsheet,
} from './VacancyCribaPrintModal';
import { Button } from '../ui';
import { FIELD_CLASSES, SearchField, Select } from '../ui/Field';
import { ToggleChip } from '../ui/ToggleChip';
import { useDialogPanel } from '../ui/useDialogPanel';
import { displayCase, experienceLabel, isPlaceholderValue, yearsLabel } from '../../utils/displayText';
import { schoolShortName } from '../../utils/schoolDisplay';
import { vacancyTitle } from '../../utils/vacancyDisplay';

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

  const assignedKey = assignedCandidateIds.join('|');
  const evaluations = useMemo(() => {
    if (!isOpen) return [];
    // Fuera quien está excluido de la criba, salvo que ya esté asignado a esta vacante.
    const assignedNow = new Set(assignedKey ? assignedKey.split('|') : []);
    const uniqueCandidates = dedupeCandidatesById(allCandidates).filter(
      (cand) => assignedNow.has(cand.id) || !isExcludedFromCriba(cand, candidateDetailedMap?.[cand.id])
    );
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
    assignedKey,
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

  // Foco dentro al abrir y Escape para cerrar (salvo con la impresión abierta encima).
  const panelRef = useDialogPanel(isOpen, onClose, isCribaPrintOpen);

  // Si la vacante pide DECA, se leen solos los CV (aún sin leer) de quien pasa los demás
  // filtros y no tiene la DECA marcada: así la DECA escrita en el CV también cuenta.
  const scanCvsRef = React.useRef<((subset: Candidate[]) => Promise<void>) | null>(null);
  const autoDecaScanDoneRef = React.useRef<string | null>(null);
  useEffect(() => {
    if (!isOpen || isPasVacancy || !vacancy.requiereDeca || evaluations.length === 0) return;
    if (autoDecaScanDoneRef.current === vacancy.id || isScanningPdfs) return;
    if (!getWorkspaceAccessToken()) return; // sin conexión con Google no se lee sin preguntar
    const withoutDeca = { ...cribaOptions, enforceDeca: false };
    const pending = evaluations
      .filter((ev) => !ev.hasDeca && !ev.hasCvPdfText && matchesCribaOptions(ev, withoutDeca, schools))
      .map((ev) => ev.candidate);
    autoDecaScanDoneRef.current = vacancy.id;
    if (pending.length > 0) void scanCvsRef.current?.(pending);
  }, [isOpen, isPasVacancy, vacancy.id, vacancy.requiereDeca, evaluations, cribaOptions, schools, isScanningPdfs]);

  if (!isOpen) return null;

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3600);
  };

  const handleScanDriveCvPdfs = async (subset?: Candidate[]) => {
    if (isScanningPdfs) return;
    const isDecaAutoScan = Array.isArray(subset);
    setIsScanningPdfs(true);
    setPdfScanProgress('Preparando expedientes y conectando con Google Drive...');
    try {
      const hydratedMap =
        !isDecaAutoScan && onEnsureAllCandidateDetails
          ? await onEnsureAllCandidateDetails()
          : candidateDetailedMap || {};
      let token = getWorkspaceAccessToken();
      if (!token) {
        token = await authenticateGoogleDrive();
      }
      const res = await indexCandidateDriveCvPdfs(
        isDecaAutoScan ? subset : allCandidates,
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

      if (isDecaAutoScan) {
        if (res.updatedCount > 0) showToast(`Leídos ${res.updatedCount} CV para buscar la DECA.`);
      } else {
        showToast(
          res.scannedCount === 0
            ? 'Todos los candidatos con CV en PDF ya lo tienen leído.'
            : `CV en PDF leídos: ${res.scannedCount}. Textos guardados: ${res.updatedCount}.`
        );
      }
    } catch (err: any) {
      showToast(err?.message || 'No se pudieron leer los PDFs desde Google Drive.');
    } finally {
      setIsScanningPdfs(false);
      setPdfScanProgress(null);
    }
  };

  scanCvsRef.current = (subset) => handleScanDriveCvPdfs(subset);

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
      | 'enforceDeca'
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
        enforceDeca: resolved.enforceDeca,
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
    vacancy.requiereCatalan ? 'Catalán o valenciano' : null,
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
      !flags.enforceDeca ||
      !flags.enforceIdiomas ||
      !flags.enforceExperiencia ||
      Boolean(cribaOptions.sortByResidenceProximity) !== Boolean(defaultOptionsForVacancy.sortByResidenceProximity) ||
      searchQuery.trim() !== '' ||
      minAfinidad > 0;

  const etapasDisplay = vacancyEtapas.length > 0 ? vacancyEtapas.join(', ') : 'Todas';
  const titulacionesDisplay = [vacancy.nombreAsignatura, vacancy.primeraTitulacion, vacancy.segundaTitulacion]
    .filter((value): value is string => Boolean(value) && !isPlaceholderValue(value))
    .join(', ');

  const subjectDisplay = isPasVacancy
    ? liveKeywordsCv.trim() || vacancy.subcategoriaPas || vacancy.nombreAsignatura || 'Sin palabras clave'
    : titulacionesDisplay || 'Sin especificar';

  const cribaSteps = isPasVacancy
    ? [
        {
          num: 1,
          key: 'enforceZona' as const,
          label: 'Colegio o zona',
          detail: displayCase(effectiveTargetSchool?.zona) || 'Zona de la vacante',
          active: flags.enforceZona,
          count: funnelStats.step1Zona,
        },
        {
          num: 2,
          key: 'excludeDocentesInPas' as const,
          label: 'Solo no docentes',
          detail: 'Sin perfiles solo docentes',
          active: flags.excludeDocentesInPas,
          count: funnelStats.stepPasRole,
        },
        {
          num: 3,
          key: 'enforceCvKeywords' as const,
          label: 'Palabras en el CV',
          detail: liveKeywordsCv.trim() || 'Sin palabras clave',
          active: flags.enforceCvKeywords,
          count: funnelStats.stepCvKeywords,
        },
      ]
    : [
        {
          num: 1,
          key: 'enforceZona' as const,
          label: 'Colegio',
          detail: displayCase(effectiveTargetSchool?.zona) || 'Zona de la vacante',
          active: flags.enforceZona,
          count: funnelStats.step1Zona,
        },
        {
          num: 2,
          key: 'enforceZonaResidencia' as const,
          label: 'Zona de residencia',
          detail: displayCase(effectiveTargetSchool?.zona || effectiveTargetSchool?.ciudad) || 'Residencia en la zona',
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
          detail: vacancy.requiereMasterHabilitacion ? 'Se pide' : 'No se pide',
          active: flags.enforceMaster,
          count: funnelStats.step4Master,
        },
        {
          num: 6,
          key: 'enforceDeca' as const,
          label: 'DECA',
          detail: vacancy.requiereDeca ? 'Se pide (ficha o CV)' : 'No se pide',
          active: flags.enforceDeca,
          count: funnelStats.step5Deca,
        },
        {
          num: 7,
          key: 'enforceIdiomas' as const,
          label: 'Idiomas',
          detail: activeIdiomasReq.length > 0 ? activeIdiomasReq.join(', ') : 'No se piden',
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
    .join('; ');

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

  const zonaVacante = effectiveTargetSchool?.zona;
  const cribaSubtitle = [
    vacancy.numRegistro,
    vacancy.codigoColegio
      ? `${schoolShortName(targetSchool, vacancy.nombreColegio)} (${vacancy.codigoColegio})`
      : vacancy.nombreColegio || 'sin colegio',
    zonaVacante ? `zona ${displayCase(zonaVacante)}` : '',
    isPasVacancy ? 'personal no docente' : '',
  ]
    .filter(Boolean)
    .join(', ');

  const iconButton = 'rounded-lg p-2 text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900';

  const checkClass = (ok: boolean) => (ok ? 'text-emerald-700' : 'text-rose-700');

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/40 animate-fade-in ${
        isFullScreen ? 'p-0' : 'p-2 sm:p-5 overflow-y-auto'
      }`}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="criba-title"
        className={`flex flex-col overflow-hidden bg-white outline-none animate-rise-in ${
          isFullScreen
            ? 'h-full w-full max-w-none max-h-none rounded-none border-0'
            : 'my-2 w-full max-w-6xl max-h-[94vh] rounded-2xl border border-neutral-200 shadow-xl'
        }`}
      >
        {/* Cabecera */}
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-neutral-200 px-4 py-3 sm:px-6 sm:py-4">
          <div className="min-w-0">
            <h2 id="criba-title" className="truncate text-lg font-semibold text-neutral-900">
              Criba: {vacancyTitle(vacancy) || 'vacante sin nombre'}
            </h2>
            <p className="mt-0.5 truncate text-sm text-neutral-500">{cribaSubtitle}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => setIsFullScreen((prev) => !prev)}
              className={`${iconButton} max-sm:hidden`}
              title={isFullScreen ? 'Reducir ventana' : 'Ampliar a pantalla completa'}
              aria-label={isFullScreen ? 'Reducir ventana' : 'Ampliar a pantalla completa'}
            >
              {isFullScreen ? <Minimize2 className="size-5" /> : <Maximize2 className="size-5" />}
            </button>
            <button type="button" onClick={onClose} className={iconButton} title="Cerrar" aria-label="Cerrar">
              <X className="size-5" />
            </button>
          </div>
        </div>

        {toastMessage && (
          <div
            role="status"
            className="flex shrink-0 items-center justify-between gap-3 border-b border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800 sm:px-6"
          >
            <span className="flex items-center gap-2">
              <CheckCircle className="size-4 shrink-0" aria-hidden="true" />
              {toastMessage}
            </span>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              className="rounded-lg p-1 text-emerald-700 transition-colors hover:bg-emerald-100"
              aria-label="Cerrar aviso"
            >
              <X className="size-4" />
            </button>
          </div>
        )}

        {/* Filtros */}
        <div className="shrink-0 space-y-3 border-b border-neutral-200 bg-neutral-50 px-4 py-3 sm:px-6 sm:py-4">
          {isPasVacancy && (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <label htmlFor="criba-keywords" className="shrink-0 text-sm font-medium text-neutral-800">
                Palabras en el CV
              </label>
              <input
                id="criba-keywords"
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
                placeholder="Ej. mantenimiento, electricidad, contabilidad, cocina"
                className={`${FIELD_CLASSES} sm:flex-1`}
              />
              <div className="flex shrink-0 items-center gap-2">
                {liveKeywordsCv.trim() && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setLiveKeywordsCv('');
                      setCribaOptions((prev) => ({ ...prev, enforceCvKeywords: false }));
                    }}
                  >
                    Vaciar
                  </Button>
                )}
                <Button
                  size="sm"
                  disabled={isScanningPdfs}
                  onClick={() => void handleScanDriveCvPdfs()}
                  title="Leer y guardar el texto de los CV en PDF que están en Google Drive"
                >
                  <FileText aria-hidden="true" />
                  {isScanningPdfs ? pdfScanProgress || 'Leyendo los PDF…' : 'Leer los CV en PDF (Drive)'}
                </Button>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <SearchField
              label="Buscar en la criba"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isPasVacancy ? 'Nombre, colegio o texto del CV' : 'Nombre, titulación o colegio'}
              className="min-w-56 flex-1"
            />
            <Select
              label="Zona o colegio de interés"
              value={locationDropdownValue}
              onChange={(e) => handleLocationDropdownChange(e.target.value)}
              active={locationDropdownValue !== 'zona_or_school'}
              className="w-full sm:w-72"
            >
              <option value="zona_or_school">Colegio de la vacante o su zona</option>
              <option value="exact_school_only">Solo este colegio</option>
              <option value="any_location">Cualquier zona</option>
              <optgroup label="Por zona de interés">
                {TAXONOMY_ZONAS.filter((z) => z.id !== 'zona-sin-sede').map((z) => (
                  <option key={z.id} value={`zona:${z.id}`}>
                    Zona: {z.name}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Por colegio de interés">
                {sortedSchools.map((sch) => (
                  <option key={sch.id} value={`school:${sch.id}`}>
                    {sch.codigo}: {sch.nombre.replace(/^Colegio\s*/i, '').trim()} ({sch.ciudad})
                  </option>
                ))}
              </optgroup>
            </Select>
            <Select
              label="Afinidad mínima"
              value={String(minAfinidad)}
              onChange={(e) => setMinAfinidad(parseInt(e.target.value, 10))}
              active={minAfinidad > 0}
              className="w-full sm:w-48"
            >
              <option value="0">Cualquier afinidad</option>
              <option value="60">Afinidad desde el 60%</option>
              <option value="75">Afinidad desde el 75%</option>
              <option value="85">Afinidad desde el 85%</option>
            </Select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-medium text-neutral-800">Filtros de la criba</span>
            <div className="flex flex-wrap items-center gap-2">
              <ToggleChip
                pressed={Boolean(cribaOptions.sortByResidenceProximity)}
                onClick={() => toggleStep('sortByResidenceProximity')}
                icon={<Navigation aria-hidden="true" />}
                title="Ordenar de más cerca a más lejos del colegio según la localidad de residencia"
              >
                Por cercanía
              </ToggleChip>
              {(vacancy.experienciaMinima || 0) > 0 && (
                <ToggleChip
                  pressed={flags.enforceExperiencia}
                  onClick={() => toggleStep('enforceExperiencia')}
                  icon={<Briefcase aria-hidden="true" />}
                >
                  {yearsLabel(vacancy.experienciaMinima || 0)} de experiencia
                </ToggleChip>
              )}
              {hasCustomFilters && (
                <Button size="sm" variant="ghost" onClick={handleResetFilters}>
                  <RotateCcw aria-hidden="true" />
                  Restablecer
                </Button>
              )}
            </div>
          </div>

          {!isPasVacancy && vacancy.requiereDeca && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-600">
              <p className="max-w-prose">
                Esta vacante pide DECA. Cuenta la casilla de la ficha y también la DECA escrita en el CV: los CV sin leer se leen
                solos al abrir la criba (hasta 60 cada vez).
              </p>
              <Button
                size="sm"
                variant="ghost"
                disabled={isScanningPdfs}
                onClick={() => {
                  const withoutDeca = { ...cribaOptions, enforceDeca: false };
                  const pending = evaluations
                    .filter((ev) => !ev.hasDeca && !ev.hasCvPdfText && matchesCribaOptions(ev, withoutDeca, schools))
                    .map((ev) => ev.candidate);
                  if (pending.length === 0) {
                    showToast('No quedan CV por leer entre quienes pasan los demás filtros.');
                    return;
                  }
                  void handleScanDriveCvPdfs(pending);
                }}
              >
                <FileText aria-hidden="true" />
                {isScanningPdfs ? pdfScanProgress || 'Leyendo los CV…' : 'Leer más CV para la DECA'}
              </Button>
            </div>
          )}

          <div
            className={`grid gap-2 ${
              isPasVacancy ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2 sm:grid-cols-4 xl:grid-cols-7'
            }`}
          >
            {cribaSteps.map((step) => (
              <button
                key={step.key}
                type="button"
                onClick={() => toggleStep(step.key)}
                aria-pressed={step.active}
                title={`${step.num}. ${step.label}: ${step.detail}. ${step.count.toLocaleString('es-ES')} candidatos llegan hasta aquí. ${
                  step.active ? 'Pulsa para quitar el filtro.' : 'Pulsa para aplicar el filtro.'
                }`}
                className={`flex min-w-0 cursor-pointer flex-col gap-0.5 rounded-lg border px-2.5 py-2 text-left text-xs transition-colors ${
                  step.active
                    ? 'border-brand-500 bg-brand-50/60 text-neutral-900'
                    : 'border-neutral-200 bg-white text-neutral-500 hover:border-neutral-300'
                }`}
              >
                <span className="flex w-full items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span
                      aria-hidden="true"
                      className={`flex size-3.5 shrink-0 items-center justify-center rounded ${
                        step.active ? 'bg-brand-600 text-white' : 'border border-neutral-300 bg-white'
                      }`}
                    >
                      {step.active && <Check className="size-2.5 stroke-[3]" />}
                    </span>
                    <span className="truncate font-medium">
                      {step.num}. {step.label}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 tabular-nums ${
                      step.active && step.count === 0
                        ? 'font-medium text-rose-700'
                        : step.active
                        ? 'text-neutral-700'
                        : 'text-neutral-400'
                    }`}
                  >
                    {step.count.toLocaleString('es-ES')}
                  </span>
                </span>
                <span className="truncate pl-5 text-neutral-500">{step.active ? step.detail : 'Sin aplicar'}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Candidatos */}
        <div className="flex-1 overflow-y-auto bg-white">
          <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 bg-white px-4 py-2.5 sm:px-6">
            <p className="text-sm text-neutral-600 tabular-nums">
              {filteredEvaluations.length.toLocaleString('es-ES')} de {allCandidates.length.toLocaleString('es-ES')}{' '}
              candidatos
              {isLoadingAllDetails && <span className="text-neutral-400">, cargando los expedientes…</span>}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" onClick={handleExportCribaCsv} title="Exportar esta criba a Excel (.csv)">
                <FileSpreadsheet aria-hidden="true" />
                Exportar Excel
              </Button>
              <Button size="sm" onClick={() => setIsCribaPrintOpen(true)} title="Imprimir o guardar en PDF (DIN A4)">
                <Printer aria-hidden="true" />
                Imprimir
              </Button>
              {unassignedFilteredIds.length > 0 && (
                <Button size="sm" variant="primary" onClick={handleAssignFiltered}>
                  {unassignedFilteredIds.length === 1
                    ? 'Asignar 1 candidato'
                    : `Asignar ${unassignedFilteredIds.length.toLocaleString('es-ES')} candidatos`}
                </Button>
              )}
            </div>
          </div>

          {filteredEvaluations.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <Users className="mx-auto size-8 text-neutral-300" aria-hidden="true" />
              <p className="mt-3 text-sm font-medium text-neutral-900">Nadie supera todos los filtros</p>
              <p className="mx-auto mt-1 max-w-md text-sm text-neutral-500">
                {isPasVacancy
                  ? 'Prueba con otras palabras o con otra zona, o mira la lista completa.'
                  : 'El número de cada filtro muestra dónde se queda la bolsa. También puedes ver la lista completa.'}
              </p>
              <Button
                size="sm"
                className="mt-4"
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
              >
                Ver los {allCandidates.length.toLocaleString('es-ES')} candidatos
              </Button>
            </div>
          ) : (
            <ul className="divide-y divide-neutral-100">
              {filteredEvaluations.slice(0, rowLimit).map((ev, index) => {
                const isAssigned = assignedCandidateIds.includes(ev.candidate.id);
                const isApto = ev.passesCore6Criba && ev.passesExperiencia;

                return (
                  <li
                    key={ev.candidate.id}
                    className={`flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-start sm:justify-between sm:px-6 ${
                      isAssigned ? 'bg-brand-50/40' : ''
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <span className="text-xs tabular-nums text-neutral-400">{index + 1}.</span>
                        <h3 className="text-sm font-semibold text-neutral-900">{ev.candidate.name}</h3>
                        {isApto ? (
                          <span className="text-xs font-medium text-emerald-700">Apto, {ev.afinidad}% de afinidad</span>
                        ) : (
                          <span className="text-xs text-amber-800" title={ev.failedReasons.join('. ')}>
                            {ev.failedReasons[0] || `${ev.afinidad}% de afinidad`}
                          </span>
                        )}
                      </div>

                      {isPasVacancy ? (
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
                          <span className={checkClass(ev.passesZona)} title={ev.zoneLabel}>
                            {ev.passesZona ? '✓' : '✕'} Zona
                          </span>
                          <span className={ev.passesPasRole ? 'text-emerald-700' : 'text-rose-700'}>
                            {ev.passesPasRole
                              ? ev.hasPasProfileSignal
                                ? '✓ Perfil no docente'
                                : '✓ No docente'
                              : '✕ Perfil docente'}
                          </span>
                          <span
                            className={
                              ev.cvKeywordTokens.length > 0
                                ? ev.matchedCvInPdf || ev.matchedCvKeywords.length > 0
                                  ? 'text-emerald-700'
                                  : ev.hasCvPdfText
                                  ? 'text-rose-700'
                                  : 'text-amber-700'
                                : ev.hasCvPdfText
                                ? 'text-emerald-700'
                                : 'text-neutral-500'
                            }
                            title={
                              ev.matchedCvKeywords.length > 0
                                ? `Palabras encontradas: ${ev.matchedCvKeywords.join(', ')}`
                                : undefined
                            }
                          >
                            {ev.cvKeywordTokens.length > 0
                              ? ev.matchedCvInPdf
                                ? `✓ En el PDF: ${ev.matchedCvKeywords.join(', ')}`
                                : ev.matchedCvKeywords.length > 0
                                ? `✓ En la ficha: ${ev.matchedCvKeywords.join(', ')}`
                                : ev.hasCvPdfText
                                ? '✕ Sin las palabras en el PDF'
                                : '– PDF sin leer'
                              : ev.hasCvPdfText
                              ? '✓ CV en PDF leído'
                              : '– PDF sin leer'}
                          </span>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
                          <span className={checkClass(ev.passesZona)} title={ev.zoneLabel}>
                            {ev.passesZona ? '✓' : '✕'} Colegio
                          </span>
                          <span
                            className={checkClass(ev.passesZonaResidencia)}
                            title={ev.residenceZoneLabel || ev.candidateResidence || 'Sin especificar'}
                          >
                            {ev.passesZonaResidencia ? '✓' : '✕'} Zona de residencia
                          </span>
                          <span className={checkClass(ev.etapaMatch)} title={`Etapas del CV: ${ev.candidateEtapas.join(', ')}`}>
                            {ev.etapaMatch ? '✓' : '✕'} Etapa
                          </span>
                          <span className={checkClass(ev.specialtyMatch)} title={ev.candidateTitulacion}>
                            {ev.specialtyMatch ? '✓' : '✕'} Titulación
                          </span>
                          <span
                            className={ev.passesMaster ? (ev.hasMaster ? 'text-emerald-700' : 'text-neutral-500') : 'text-rose-700'}
                            title={ev.masterLabel}
                          >
                            {ev.passesMaster ? (ev.hasMaster ? '✓' : '–') : '✕'} Máster
                          </span>
                          <span
                            className={
                              ev.passesIdiomas ? (ev.languagesCount > 0 ? 'text-emerald-700' : 'text-neutral-500') : 'text-rose-700'
                            }
                            title={
                              [
                                ev.hasCatalan ? `Catalán o valenciano: ${ev.catalanLevel}` : null,
                                ev.catalanUnverified ? 'Catalán o valenciano sin comprobar: no consta en la ficha importada' : null,
                                ev.hasIngles ? `Inglés: ${ev.inglesLevel}` : null,
                                ev.hasFrances ? `Francés: ${ev.francesLevel}` : null,
                              ]
                                .filter(Boolean)
                                .join('; ') || 'Sin idiomas acreditados'
                            }
                          >
                            {ev.passesIdiomas ? (ev.languagesCount > 0 ? '✓' : '–') : '✕'} Idiomas
                          </span>
                        </div>
                      )}

                      {isPasVacancy && ev.cvKeywordSnippet && (
                        <p className="rounded-lg bg-neutral-50 px-3 py-1.5 text-xs leading-relaxed text-neutral-700">
                          <strong className="font-medium text-neutral-800">En el CV:</strong> {ev.cvKeywordSnippet}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-neutral-600">
                        {!isPasVacancy && <span className="text-neutral-800">{ev.candidateTitulacion}</span>}
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="size-3.5 shrink-0 text-neutral-400" aria-hidden="true" />
                          {ev.candidateResidence || 'Residencia sin indicar'}
                          {ev.residenceProximityTier > 0 && (
                            <span className="text-neutral-500">({ev.residenceProximityLabel})</span>
                          )}
                        </span>
                        <span>{experienceLabel(ev.candidateExperienceYears)}</span>
                        {!isPasVacancy && ev.hasCatalan && <span>Catalán o valenciano: {ev.catalanLevel}</span>}
                        {!isPasVacancy && ev.catalanUnverified && (
                          <span
                            className="text-amber-800"
                            title="La ficha se importó con los idiomas corridos y no trae el valenciano. Compruébalo en el CV."
                          >
                            Catalán o valenciano sin comprobar
                          </span>
                        )}
                        {!isPasVacancy && ev.hasIngles && <span>Inglés: {ev.inglesLevel}</span>}
                        {!isPasVacancy && ev.hasFrances && <span>Francés: {ev.francesLevel}</span>}
                      </div>

                      <CandidateColegiosInteresBadge
                        evaluation={ev}
                        targetSchool={effectiveTargetSchool}
                        vacancyCode={effectiveVacancyForEval.codigoColegio}
                        vacancyName={effectiveVacancyForEval.nombreColegio}
                        compact
                      />
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {onOpenCandidateProfile && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => onOpenCandidateProfile(ev.candidate.id, buildCurrentCribaContext())}
                        >
                          <ExternalLink aria-hidden="true" />
                          Ficha
                        </Button>
                      )}
                      {isAssigned ? (
                        <span className="inline-flex h-8 items-center gap-1.5 px-2 text-xs font-medium text-brand-700">
                          <Check className="size-3.5" aria-hidden="true" />
                          Asignado
                        </span>
                      ) : (
                        <Button
                          size="sm"
                          onClick={() => {
                            onAssignCandidate(vacancy.id, ev.candidate.id);
                            showToast(`${ev.candidate.name}, asignado a la vacante.`);
                          }}
                        >
                          <Plus aria-hidden="true" />
                          Asignar
                        </Button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {filteredEvaluations.length > rowLimit && (
            <div className="flex items-center justify-between gap-3 border-t border-neutral-100 px-4 py-3 text-sm sm:px-6">
              <span className="text-neutral-500 tabular-nums">
                Se muestran {rowLimit.toLocaleString('es-ES')} de {filteredEvaluations.length.toLocaleString('es-ES')}
              </span>
              <Button size="sm" onClick={() => setRowLimit((n) => n + CRIBA_ROW_BATCH)}>
                Mostrar {Math.min(CRIBA_ROW_BATCH, filteredEvaluations.length - rowLimit)} más
              </Button>
            </div>
          )}
        </div>

        {/* Pie */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-neutral-200 bg-neutral-50/60 px-4 py-3 sm:px-6">
          <p className="text-sm text-neutral-500 tabular-nums">
            {strictEligibleCount === 1 ? '1 candidato apto' : `${strictEligibleCount.toLocaleString('es-ES')} candidatos aptos`}
            {isPasVacancy ? ' por zona, perfil no docente y palabras en el CV.' : ' en los 6 filtros.'}
          </p>
          <Button onClick={onClose}>Cerrar</Button>
        </div>
      </div>

      {/* Impresión y PDF (DIN A4) de la criba */}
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
