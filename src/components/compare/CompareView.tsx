import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  GitCompare,
  Plus,
  X,
  Printer,
  Share2,
  Star,
  Users,
  Briefcase,
  GraduationCap,
  MapPin,
  BarChart2,
  ArrowUpRight,
  Check,
  Search,
  Award,
  Layers,
  CheckCircle2,
  Trash2,
  FileText,
  MessageSquarePlus,
  Save,
  Edit3,
  Clock,
  FolderOpen
} from 'lucide-react';
import {
  ThemeConfig,
  Candidate,
  CandidateDetailed,
  VacancyItem,
  VacancyEtapa,
  CandidateStatus,
  ComparativeReport,
  ComparativeReportNote
} from '../../types';
import {
  CANDIDATE_COLOR_PALETTES,
  RADAR_COMPETENCIES,
  BAR_ASPECTS,
  CandidateCompareData
} from '../../data/compareMock';
import { getCandidateDetails } from '../../data/candidateDetailsMock';
import { autoHealCandidate, healBrokenSpanishText } from '../../services/canonicalCandidates';
import {
  subscribeComparativeReports,
  saveComparativeReport,
  deleteComparativeReport
} from '../../services/supabaseData';
import { ComparePrintModal } from './ComparePrintModal';
import { ShareCommitteeModal } from './ShareCommitteeModal';
import { resolvePerfilMatchesFromTexts } from '../../data/reportsMock';
import { matchesMultilingualQuery } from '../../utils/multilingualMatch';
import { getCandidateRegistrationMs, sortCandidatesByRegistrationDateDesc } from '../../utils/candidateDateSort';
import { evaluateCandidateForVacancy, type CandidateVacancyEvaluation } from '../../utils/vacancyMatching';
import { getSchoolsSettings } from '../../utils/fundacionStorage';

/** «12 km» o la etiqueta de cercanía que dé la criba («Misma localidad», «Misma provincia»…). */
function describeResidence(ev?: CandidateVacancyEvaluation): string {
  if (!ev) return '';
  const where = ev.candidateResidence || 'Residencia sin indicar';
  if (ev.residenceDistanceKm !== null && Number.isFinite(ev.residenceDistanceKm)) {
    return `${where} · ${Math.round(ev.residenceDistanceKm)} km del colegio`;
  }
  return ev.residenceProximityLabel ? `${where} · ${ev.residenceProximityLabel}` : where;
}

function distanceSortKey(ev: CandidateVacancyEvaluation): number {
  if (ev.residenceDistanceKm !== null && Number.isFinite(ev.residenceDistanceKm)) return ev.residenceDistanceKm;
  return ev.residenceProximityTier > 0 ? 5000 - ev.residenceProximityTier * 800 : 99999;
}

/**
 * Orden «Recomendado» de la preselección (criterio de RRHH): mayor afinidad con la vacante,
 * llegada más reciente a la base de datos y residencia más cercana al colegio.
 * Puntuación sobre 100: afinidad 60 %, cercanía 20 % (100 a 0 km, 0 a partir de 100 km)
 * y antigüedad 20 % (100 si llegó hoy, 0 con dos años o más).
 */
function recommendedScore(ev: CandidateVacancyEvaluation, registrationMs: number, nowMs: number): number {
  const afinidad = Math.max(0, Math.min(100, ev.afinidad || 0));
  const km = distanceSortKey(ev);
  const cercania = km >= 99999 ? 0 : Math.max(0, 100 - km);
  const days = registrationMs > 0 ? (nowMs - registrationMs) / 86_400_000 : Infinity;
  const reciente = Number.isFinite(days) ? Math.max(0, 100 - (Math.max(0, days) / 730) * 100) : 0;
  return afinidad * 0.6 + cercania * 0.2 + reciente * 0.2;
}

interface CompareViewProps {
  theme: ThemeConfig;
  candidates?: Candidate[];
  candidateDetailedMap?: Record<string, CandidateDetailed>;
  vacancies?: VacancyItem[];
  currentUserName?: string;
  currentUserEmail?: string;
  onBackToPanel?: () => void;
  onOpenCandidateProfile?: (candidateId: string) => void;
  onEnsureCandidateDetailsBatch?: (ids: string[]) => Promise<Record<string, CandidateDetailed>>;
  onEnsureAllCandidateDetails?: () => Promise<Record<string, CandidateDetailed>>;
  isLoadingAllDetails?: boolean;
}

type CompareModuleTab = 'all' | 'resumen' | 'competencias' | 'formacion' | 'disponibilidad' | 'informes';

const MODULE_TABS: {
  id: CompareModuleTab;
  label: string;
  desc: string;
  color: 'slate' | 'blue' | 'emerald' | 'purple' | 'amber' | 'indigo';
}[] = [
  {
    id: 'all',
    label: 'Vista completa',
    desc: 'Todos los módulos integrados',
    color: 'slate'
  },
  {
    id: 'resumen',
    label: '1. Encaje y baremo',
    desc: 'Coincidencia con vacante y nota',
    color: 'blue'
  },
  {
    id: 'competencias',
    label: '2. Competencias y radar',
    desc: 'Gráfico de 7 ejes y factores clave',
    color: 'emerald'
  },
  {
    id: 'formacion',
    label: '3. Formación y méritos',
    desc: 'Titulación, máster, DECA e idiomas',
    color: 'purple'
  },
  {
    id: 'disponibilidad',
    label: '4. Etapas y sedes',
    desc: 'Niveles educativos y colegios',
    color: 'amber'
  },
  {
    id: 'informes',
    label: '5. Informes y notas',
    desc: 'Crear informes comparativos, añadir notas y compartir en equipo',
    color: 'indigo'
  }
];

const TAB_STYLE_MAP: Record<
  'slate' | 'blue' | 'emerald' | 'purple' | 'amber' | 'indigo',
  { active: string; idle: string; dot: string }
> = {
  slate: {
    active: 'bg-neutral-900 text-white border-neutral-900 shadow-2xs',
    idle: 'bg-white hover:bg-neutral-50 text-neutral-700 border-neutral-200',
    dot: 'bg-neutral-500'
  },
  blue: {
    active: 'bg-brand-600 text-white border-brand-600 shadow-2xs',
    idle: 'bg-brand-50/60 hover:bg-brand-50 text-brand-900 border-brand-200',
    dot: 'bg-brand-600'
  },
  emerald: {
    active: 'bg-emerald-600 text-white border-emerald-600 shadow-2xs',
    idle: 'bg-emerald-50/60 hover:bg-emerald-50 text-emerald-900 border-emerald-200',
    dot: 'bg-emerald-600'
  },
  purple: {
    active: 'bg-purple-600 text-white border-purple-600 shadow-2xs',
    idle: 'bg-purple-50/60 hover:bg-purple-50 text-purple-900 border-purple-200',
    dot: 'bg-purple-600'
  },
  amber: {
    active: 'bg-amber-600 text-white border-amber-600 shadow-2xs',
    idle: 'bg-amber-50/60 hover:bg-amber-50 text-amber-900 border-amber-200',
    dot: 'bg-amber-600'
  },
  indigo: {
    active: 'bg-indigo-600 text-white border-indigo-600 shadow-2xs',
    idle: 'bg-indigo-50/60 hover:bg-indigo-50 text-indigo-900 border-indigo-200',
    dot: 'bg-indigo-600'
  }
};

const SLOT_THEME_CLASSES = [
  {
    headerBg: 'bg-brand-50/80 border-b border-brand-100',
    cardBorder: 'border-brand-200',
    badge: 'bg-brand-600 text-white',
    bar: 'bg-brand-600',
    text: 'text-brand-900'
  },
  {
    headerBg: 'bg-emerald-50/80 border-b border-emerald-100',
    cardBorder: 'border-emerald-200',
    badge: 'bg-emerald-600 text-white',
    bar: 'bg-emerald-600',
    text: 'text-emerald-900'
  },
  {
    headerBg: 'bg-purple-50/80 border-b border-purple-100',
    cardBorder: 'border-purple-200',
    badge: 'bg-purple-600 text-white',
    bar: 'bg-purple-600',
    text: 'text-purple-900'
  },
  {
    headerBg: 'bg-amber-50/80 border-b border-amber-100',
    cardBorder: 'border-amber-200',
    badge: 'bg-amber-600 text-white',
    bar: 'bg-amber-600',
    text: 'text-amber-900'
  }
];

function mapStagesToVacancyEtapas(niveles?: string[], fallbackDept?: string): VacancyEtapa[] {
  const joined = `${(niveles || []).join(' ')} ${fallbackDept || ''}`.toLowerCase();
  const result: VacancyEtapa[] = [];
  if (joined.includes('infantil')) result.push('INF');
  if (joined.includes('primaria')) result.push('PRIM');
  if (joined.includes('secundaria') || joined.includes('eso') || joined.includes('orient')) result.push('SEC');
  if (joined.includes('bachillerato')) result.push('BACH');
  if (joined.includes('fp') || joined.includes('ciclo')) result.push('FP');
  if (result.length === 0) result.push('SEC');
  return result;
}

function buildCompareDataFromCandidate(
  cand: Candidate,
  rawDetailed?: CandidateDetailed
): CandidateCompareData {
  const baseDetailed = rawDetailed || getCandidateDetails(cand);
  const { healedSummary, healedDetailed } = autoHealCandidate(cand, baseDetailed);

  const etapasOpta = mapStagesToVacancyEtapas(
    healedDetailed.postulaA?.nivelesEducativos,
    healedSummary.department
  );

  const cleanSchools = (healedDetailed.postulaA?.colegiosInteres || [])
    .map((s) => healBrokenSpanishText(s).trim())
    .filter((s) => s.length > 0 && !/^(otros?|sin sede|ningun[oa]?)/i.test(s));

  const idiomasList: { idioma: string; nivel: string }[] = [];
  const rawIdiomas = healedDetailed.titulacion?.idiomas;
  if (rawIdiomas?.ingles && !/^(no|ninguno|sin)$/i.test(rawIdiomas.ingles.trim())) {
    idiomasList.push({ idioma: 'Inglés', nivel: rawIdiomas.ingles.trim() });
  }
  if (rawIdiomas?.valenciano && !/^(no|ninguno|sin)$/i.test(rawIdiomas.valenciano.trim())) {
    idiomasList.push({ idioma: 'Valenciano', nivel: rawIdiomas.valenciano.trim() });
  }
  if (rawIdiomas?.catalan && !/^(no|ninguno|sin)$/i.test(rawIdiomas.catalan.trim())) {
    idiomasList.push({ idioma: 'Catalán', nivel: rawIdiomas.catalan.trim() });
  }
  if (rawIdiomas?.frances && !/^(no|ninguno|sin)$/i.test(rawIdiomas.frances.trim())) {
    idiomasList.push({ idioma: 'Francés', nivel: rawIdiomas.frances.trim() });
  }
  if (idiomasList.length === 0 && healedSummary.bilingualLevel) {
    idiomasList.push({ idioma: 'Inglés', nivel: healedSummary.bilingualLevel });
  }

  const baseScore = Number(
    healedDetailed.valoracion?.reportes?.baremoCalculado || healedSummary.rating || 4.3
  );
  const clamp = (v: number) => Math.max(2.5, Math.min(5, Math.round(v * 10) / 10));

  // Derive deterministic competency values aligned with candidate profile when not explicitly scored
  const hashSeed = healedSummary.id
    .split('')
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const offset = (n: number) => ((hashSeed + n * 7) % 5) * 0.1 - 0.2;

  const comp = healedDetailed.valoracion?.competencias;
  const masterStr = healBrokenSpanishText(healedDetailed.titulacion?.master?.estudios || '');
  const hasMaster = Boolean(masterStr && !/sin m[aá]ster|no requerid/i.test(masterStr));
  const deca = Boolean(healedDetailed.titulacion?.master?.deca);
  const practicas = Boolean(healedDetailed.postulaA?.practicasCurriculares);

  const initials = healedSummary.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'CD';

  return {
    id: healedSummary.id,
    name: healedSummary.name,
    refId: healedDetailed.refId || `Ref: ${healedSummary.id.slice(-4)}`,
    avatarInitials: initials,
    email: healedDetailed.personal?.email || healedSummary.email || '',
    phone: healedDetailed.personal?.telefono || healedSummary.phone || '',
    status: (healedDetailed.estadoGeneral || 'En Proceso') as CandidateStatus,
    score: clamp(baseScore),
    specialty: healedSummary.specialty,
    etapa: etapasOpta[0],
    etapasOpta,
    titulacionPrincipal:
      healBrokenSpanishText(healedDetailed.titulacion?.primeraTitulacion?.estudios || '') ||
      healedSummary.education ||
      healedSummary.specialty,
    universidad:
      healBrokenSpanishText(healedDetailed.titulacion?.primeraTitulacion?.universidad || '') ||
      'Universidad acreditada',
    segundaTitulacion: healBrokenSpanishText(
      healedDetailed.titulacion?.segundaTitulacion?.estudios || ''
    ),
    masterDocente: masterStr || (etapasOpta.includes('PRIM') || etapasOpta.includes('INF') ? 'Grado Magisterio habilitante' : 'Sin especificar'),
    requiereMaster: hasMaster,
    deca,
    idiomas: idiomasList,
    capacitacionValenciano: Boolean(rawIdiomas?.certificadoCapacitacion),
    experienceYears: Number(healedSummary.experienceYears) || 2,
    practicasCurriculares: practicas,
    centroPracticas: healBrokenSpanishText(healedDetailed.postulaA?.centroPracticas || ''),
    zonasInteres: cleanSchools.length > 0 ? cleanSchools : [healedSummary.city || 'Red Consolación'],
    colegioPreferente: cleanSchools[0] || healedSummary.city || 'Colegio Consolación',
    appliedDate: healedSummary.appliedDate || '',
    competencies: {
      trabajoEquipo: clamp(comp?.trabajoEquipo || baseScore + offset(1)),
      comunicacion: clamp(comp?.comunicacion || baseScore + offset(2)),
      organizacion: clamp(comp?.organizacion || baseScore + offset(3)),
      orientacionAprendizaje: clamp(comp?.orientacionAprendizaje || baseScore + offset(4)),
      responsabilidad: clamp(comp?.responsabilidad || baseScore + offset(5)),
      gestionAula: clamp(baseScore + (practicas ? 0.2 : -0.1) + offset(6)),
      compromisoProyecto: clamp(baseScore + (deca ? 0.25 : 0) + offset(7))
    },
    aspects: {
      formacionComplementaria: clamp(baseScore + (hasMaster ? 0.2 : -0.2)),
      competenciaDigital: clamp(baseScore + offset(8)),
      metodologias: clamp(baseScore + (practicas ? 0.2 : 0)),
      proyectosEducativos: clamp(baseScore + (deca ? 0.2 : -0.1))
    }
  };
}

export const CompareView: React.FC<CompareViewProps> = ({
  theme,
  candidates: liveCandidates,
  candidateDetailedMap,
  vacancies: liveVacancies,
  currentUserName = 'Equipo Selección',
  currentUserEmail = '',
  onOpenCandidateProfile,
  onEnsureCandidateDetailsBatch,
  onEnsureAllCandidateDetails,
  isLoadingAllDetails = false,
}) => {
  const sortedLiveCandidates = useMemo<Candidate[]>(() => {
    if (liveCandidates && liveCandidates.length > 0) {
      return sortCandidatesByRegistrationDateDesc(liveCandidates);
    }
    return [];
  }, [liveCandidates]);

  const liveCandidateById = useMemo(() => {
    const map = new Map<string, Candidate>();
    for (const cand of sortedLiveCandidates) {
      map.set(cand.id, cand);
    }
    return map;
  }, [sortedLiveCandidates]);

  const vacanciesPool = useMemo<VacancyItem[]>(() => {
    if (liveVacancies && liveVacancies.length > 0) return liveVacancies;
    return [];
  }, [liveVacancies]);

  // Selected candidates (up to 4)
  const [selectedCandidateIds, setSelectedCandidateIds] = useState<string[]>(() =>
    sortedLiveCandidates.slice(0, 2).map((c) => c.id)
  );

  // Sync default selection if live candidates load asynchronously
  useEffect(() => {
    setSelectedCandidateIds((prev) => {
      const valid = prev.filter((id) => liveCandidateById.has(id));
      if (valid.length >= 2) return valid;
      if (valid.length === 1 && sortedLiveCandidates.length >= 2) {
        const next = sortedLiveCandidates.find((c) => c.id !== valid[0]);
        return next ? [valid[0], next.id] : valid;
      }
      if (prev.length === 0) return prev;
      return sortedLiveCandidates.slice(0, 2).map((c) => c.id);
    });
  }, [sortedLiveCandidates, liveCandidateById]);

  const [selectedVacancyId, setSelectedVacancyId] = useState<string>(
    vacanciesPool[0]?.id || 'none'
  );
  const [activeModule, setActiveModule] = useState<CompareModuleTab>('all');

  // Picker modal & modals state
  const [isPickerOpen, setIsPickerOpen] = useState(false);

  useEffect(() => {
    if (!onEnsureCandidateDetailsBatch || selectedCandidateIds.length === 0) return;
    const missing = selectedCandidateIds.filter((id) => !candidateDetailedMap?.[id]);
    if (missing.length > 0) {
      void onEnsureCandidateDetailsBatch(missing);
    }
  }, [selectedCandidateIds, candidateDetailedMap, onEnsureCandidateDetailsBatch]);

  useEffect(() => {
    if (isPickerOpen && onEnsureAllCandidateDetails) {
      void onEnsureAllCandidateDetails();
    }
  }, [isPickerOpen, onEnsureAllCandidateDetails]);
  const [pickerSearch, setPickerSearch] = useState('');
  const deferredPickerSearch = React.useDeferredValue(pickerSearch);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const informesSectionRef = useRef<HTMLElement>(null);
  const reportTitleInputRef = useRef<HTMLInputElement>(null);

  // Radar interactivity
  const [highlightedCandidateId, setHighlightedCandidateId] = useState<string | null>(null);
  const [activeTooltip, setActiveTooltip] = useState<{
    compKey: string;
    label: string;
    scores: { name: string; score: number; color: string }[];
  } | null>(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const selectedCandidates = useMemo(() => {
    return selectedCandidateIds
      .map((id) => {
        const cand = liveCandidateById.get(id);
        return cand ? buildCompareDataFromCandidate(cand, candidateDetailedMap?.[cand.id]) : undefined;
      })
      .filter((c): c is CandidateCompareData => c !== undefined);
  }, [selectedCandidateIds, liveCandidateById, candidateDetailedMap]);

  const referenceVacancy = useMemo(() => {
    if (selectedVacancyId === 'none') return null;
    return vacanciesPool.find((v) => v.id === selectedVacancyId) || null;
  }, [selectedVacancyId, vacanciesPool]);

  /** Evaluación frente a la vacante de referencia: afinidad, DECA, experiencia y distancia al colegio. */
  const schoolsForEval = useMemo(() => getSchoolsSettings(), []);
  const evaluateForReference = React.useCallback(
    (candId: string): CandidateVacancyEvaluation | undefined => {
      if (!referenceVacancy) return undefined;
      const cand = liveCandidateById.get(candId);
      if (!cand) return undefined;
      try {
        return evaluateCandidateForVacancy(cand, candidateDetailedMap?.[candId], referenceVacancy, schoolsForEval);
      } catch {
        return undefined;
      }
    },
    [referenceVacancy, liveCandidateById, candidateDetailedMap, schoolsForEval]
  );

  /** Preselección: las personas asignadas a la vacante de referencia, ordenadas. */
  const [preselectionOrder, setPreselectionOrder] = useState<'recomendado' | 'afinidad' | 'cercania' | 'reciente'>('recomendado');
  const assignedEvaluations = useMemo(() => {
    if (!referenceVacancy) return [] as CandidateVacancyEvaluation[];
    const list = (referenceVacancy.candidateIds || [])
      .map((id) => evaluateForReference(id))
      .filter((ev): ev is CandidateVacancyEvaluation => Boolean(ev));
    const nowMs = Date.now();
    const regMs = new Map<string, number>();
    for (const ev of list) {
      regMs.set(ev.candidate.id, getCandidateRegistrationMs(ev.candidate, candidateDetailedMap?.[ev.candidate.id]) || 0);
    }
    const reg = (ev: CandidateVacancyEvaluation) => regMs.get(ev.candidate.id) || 0;
    list.sort((a, b) => {
      if (preselectionOrder === 'cercania') return distanceSortKey(a) - distanceSortKey(b) || b.afinidad - a.afinidad;
      if (preselectionOrder === 'reciente') return reg(b) - reg(a) || b.afinidad - a.afinidad;
      if (preselectionOrder === 'afinidad') return b.afinidad - a.afinidad || reg(b) - reg(a) || distanceSortKey(a) - distanceSortKey(b);
      return (
        recommendedScore(b, reg(b), nowMs) - recommendedScore(a, reg(a), nowMs) ||
        b.afinidad - a.afinidad
      );
    });
    return list;
  }, [referenceVacancy, evaluateForReference, preselectionOrder, candidateDetailedMap]);

  const selectedEvaluations = useMemo(() => {
    const map: Record<string, CandidateVacancyEvaluation> = {};
    for (const id of selectedCandidateIds) {
      const ev = evaluateForReference(id);
      if (ev) map[id] = ev;
    }
    return map;
  }, [selectedCandidateIds, evaluateForReference]);

  // Al elegir una vacante con personas asignadas, se comparan las 4 primeras de la preselección.
  const lastAutoSelectedVacancyRef = useRef<string | null>(null);
  useEffect(() => {
    if (!referenceVacancy || lastAutoSelectedVacancyRef.current === referenceVacancy.id) return;
    if (assignedEvaluations.length === 0) return;
    lastAutoSelectedVacancyRef.current = referenceVacancy.id;
    setSelectedCandidateIds(assignedEvaluations.slice(0, 4).map((ev) => ev.candidate.id));
  }, [referenceVacancy, assignedEvaluations]);

  useEffect(() => {
    if (!onEnsureCandidateDetailsBatch || !referenceVacancy) return;
    const missing = (referenceVacancy.candidateIds || []).filter((id) => !candidateDetailedMap?.[id]);
    if (missing.length > 0) void onEnsureCandidateDetailsBatch(missing);
  }, [referenceVacancy, candidateDetailedMap, onEnsureCandidateDetailsBatch]);

  const matchScores = useMemo(() => {
    const scores: Record<string, number> = {};
    selectedCandidates.forEach((cand) => {
      const refEv = selectedEvaluations[cand.id];
      if (refEv) {
        scores[cand.id] = Math.max(0, Math.min(99, Math.round(refEv.afinidad)));
        return;
      }
      if (!referenceVacancy) {
        scores[cand.id] = Math.round((cand.score / 5) * 100);
        return;
      }
      let match = 50;
      if (cand.etapasOpta.includes(referenceVacancy.etapa)) match += 15;
      const specNorm = cand.specialty.toLowerCase();
      const asigNorm = (referenceVacancy.nombreAsignatura || '').toLowerCase();
      if (asigNorm && (specNorm.includes(asigNorm) || asigNorm.includes(specNorm.split(' ')[0]))) {
        match += 15;
      }
      if (referenceVacancy.requiereMasterHabilitacion) {
        if (cand.requiereMaster && cand.masterDocente) match += 10;
        else if (!cand.requiereMaster) match += 10;
      } else {
        match += 10;
      }
      if (cand.experienceYears >= referenceVacancy.experienciaMinima) match += 10;
      scores[cand.id] = Math.min(match, 99);
    });
    return scores;
  }, [selectedCandidates, referenceVacancy, selectedEvaluations]);

  // Identify highest match candidate when 2+ selected
  const topCandidateId = useMemo(() => {
    if (selectedCandidates.length < 2) return null;
    return [...selectedCandidates].sort(
      (a, b) => (matchScores[b.id] || 0) - (matchScores[a.id] || 0) || b.score - a.score
    )[0]?.id;
  }, [selectedCandidates, matchScores]);

  const filteredPoolToAdd = useMemo(() => {
    if (!isPickerOpen) return [];
    const qRaw = deferredPickerSearch.trim();
    const selectedSet = new Set(selectedCandidateIds);
    const matched: CandidateCompareData[] = [];

    for (const c of sortedLiveCandidates) {
      if (selectedSet.has(c.id)) continue;
      if (!qRaw) {
        matched.push(buildCompareDataFromCandidate(c, candidateDetailedMap?.[c.id]));
        if (matched.length >= 30) break;
        continue;
      }
      const det = candidateDetailedMap?.[c.id] || c.detailedData;
      const baseText = [
        c.name,
        c.specialty,
        c.education,
        c.department,
        c.city,
        c.province,
        det?.refId,
        det?.titulacion?.primeraTitulacion?.estudios,
        det?.titulacion?.segundaTitulacion?.estudios,
        det?.postulaA?.colegiosInteres?.join(' '),
        det?.postulaA?.nivelesEducativos?.join(' '),
        det?.postulaA?.vacanteEspecifica,
      ]
        .filter(Boolean)
        .join(' ');
      if (matchesMultilingualQuery(baseText, qRaw)) {
        matched.push(buildCompareDataFromCandidate(c, det));
        if (matched.length >= 30) break;
        continue;
      }
      const matchedPerfiles = resolvePerfilMatchesFromTexts(
        [
          c.specialty,
          det?.titulacion?.primeraTitulacion?.estudios || '',
          det?.titulacion?.segundaTitulacion?.estudios || '',
        ],
        mapStagesToVacancyEtapas(det?.postulaA?.nivelesEducativos, c.department)
      );
      if (matchedPerfiles.labels.length > 0 && matchesMultilingualQuery(matchedPerfiles.labels.join(' '), qRaw)) {
        matched.push(buildCompareDataFromCandidate(c, det));
        if (matched.length >= 30) break;
      }
    }

    return matched;
  }, [isPickerOpen, sortedLiveCandidates, candidateDetailedMap, selectedCandidateIds, deferredPickerSearch]);

  const handleAddCandidate = (id: string) => {
    if (selectedCandidateIds.includes(id)) return;
    if (selectedCandidateIds.length >= 4) {
      showToast('Máximo 4 candidatos simultáneos en la comparativa.');
      return;
    }
    setSelectedCandidateIds((prev) => [...prev, id]);
    setIsPickerOpen(false);
    setPickerSearch('');
    showToast('Candidato añadido a la comparativa.');
  };

  const handleRemoveCandidate = (id: string) => {
    setSelectedCandidateIds((prev) => prev.filter((x) => x !== id));
    if (highlightedCandidateId === id) setHighlightedCandidateId(null);
  };

  const handleClearAll = () => {
    setSelectedCandidateIds([]);
    setHighlightedCandidateId(null);
  };

  const handleOpenPrint = () => {
    if (selectedCandidates.length < 2) {
      showToast('Selecciona al menos 2 candidatos para generar el informe comparativo.');
      return;
    }
    const existingEditing = editingReportId
      ? reports.find((r) => r.id === editingReportId) || null
      : null;

    const recCand =
      selectedCandidates.find((c) => c.id === reportRecommendedId) ||
      selectedCandidates.find((c) => c.id === topCandidateId) ||
      undefined;

    setPrintReportContext({
      id: existingEditing?.id || `informe-${Date.now()}`,
      title:
        reportTitle.trim() ||
        existingEditing?.title ||
        (referenceVacancy
          ? `Informe Comparativo · ${referenceVacancy.puestoVacante} (${referenceVacancy.nombreColegio})`
          : `Informe Comparativo (${selectedCandidates.map((c) => c.name.split(' ')[0]).join(' vs ')})`),
      vacancyId: referenceVacancy?.id || existingEditing?.vacancyId,
      vacancyTitle: referenceVacancy
        ? `${referenceVacancy.numRegistro} · ${referenceVacancy.puestoVacante} (${referenceVacancy.nombreColegio})`
        : existingEditing?.vacancyTitle,
      candidateIds: selectedCandidates.map((c) => c.id),
      candidateNames: selectedCandidates.map((c) => c.name),
      conclusion: reportConclusion.trim() || existingEditing?.conclusion || '',
      recommendedCandidateId: recCand?.id || existingEditing?.recommendedCandidateId,
      recommendedCandidateName: recCand?.name || existingEditing?.recommendedCandidateName,
      status: reportStatus || existingEditing?.status || 'Borrador',
      sharedWith: draftSharedWith.length > 0 ? draftSharedWith : existingEditing?.sharedWith || [],
      notes: draftNotes.length > 0 ? draftNotes : existingEditing?.notes || [],
      createdBy: existingEditing?.createdBy || currentUserName,
      createdAt: existingEditing?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
    setPrintCandidatesOverride(null);
    setIsPrintModalOpen(true);
  };

  const handleOpenShare = () => {
    if (selectedCandidates.length < 2) {
      showToast('Selecciona al menos 2 candidatos para compartir con el equipo.');
      return;
    }
    const existingEditing = editingReportId
      ? reports.find((r) => r.id === editingReportId) || null
      : null;
    setShareTargetReport(existingEditing);
    setIsShareModalOpen(true);
  };

  // =====================================================================
  // INFORMES COMPARATIVOS, NOTAS Y COMPARTIR EN EQUIPO
  // =====================================================================
  const [reports, setReports] = useState<ComparativeReport[]>([]);
  const [editingReportId, setEditingReportId] = useState<string | null>(null);
  const [reportTitle, setReportTitle] = useState('');
  const [reportConclusion, setReportConclusion] = useState('');
  const [reportRecommendedId, setReportRecommendedId] = useState('');
  const [reportStatus, setReportStatus] = useState<ComparativeReport['status']>('Borrador');
  const [draftNotes, setDraftNotes] = useState<ComparativeReportNote[]>([]);
  const [draftSharedWith, setDraftSharedWith] = useState<string[]>([]);
  const [newNoteText, setNewNoteText] = useState('');
  const [newNoteCandidateId, setNewNoteCandidateId] = useState('');
  const [isSavingReport, setIsSavingReport] = useState(false);

  const [reportsFilter, setReportsFilter] = useState<'todos' | 'compartidos' | 'borradores'>('todos');
  const [reportsSearch, setReportsSearch] = useState('');
  const [inlineNoteByReportId, setInlineNoteByReportId] = useState<Record<string, string>>({});
  const [inlineCandidateByReportId, setInlineCandidateByReportId] = useState<Record<string, string>>({});
  const [confirmDeleteReportId, setConfirmDeleteReportId] = useState<string | null>(null);
  const [shareTargetReport, setShareTargetReport] = useState<ComparativeReport | null>(null);
  const [printReportContext, setPrintReportContext] = useState<ComparativeReport | null>(null);
  const [printCandidatesOverride, setPrintCandidatesOverride] = useState<CandidateCompareData[] | null>(null);

  useEffect(() => {
    const unsub = subscribeComparativeReports((remoteReports) => {
      const sorted = [...remoteReports].sort((a, b) =>
        (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt)
      );
      setReports(sorted);
    });
    return () => unsub();
  }, []);

  const persistReportLocallyAndRemote = async (report: ComparativeReport): Promise<boolean> => {
    try {
      await saveComparativeReport(report);
      setReports((prev) => {
        const next = [report, ...prev.filter((r) => r.id !== report.id)].sort((a, b) =>
          (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt)
        );
        return next;
      });
      return true;
    } catch (err) {
      console.error('[CompareView] No se pudo guardar el informe en Supabase:', err);
      return false;
    }
  };

  const resetReportEditor = () => {
    setEditingReportId(null);
    setReportTitle('');
    setReportConclusion('');
    setReportRecommendedId('');
    setReportStatus('Borrador');
    setDraftNotes([]);
    setDraftSharedWith([]);
    setNewNoteText('');
    setNewNoteCandidateId('');
  };

  const handleStartNewReport = () => {
    resetReportEditor();
    const defaultTitle = referenceVacancy
      ? `Comparativa ${referenceVacancy.puestoVacante} (${referenceVacancy.nombreColegio})`
      : selectedCandidates.length >= 2
      ? `Comparativa ${selectedCandidates.map((c) => c.name.split(' ')[0]).join(' vs ')}`
      : 'Nuevo informe comparativo';
    setReportTitle(defaultTitle);
    if (topCandidateId) setReportRecommendedId(topCandidateId);
    setActiveModule('informes');
    showToast('Editor de informe listo. Completa conclusiones o notas y pulsa Guardar o Vista PDF.');
    setTimeout(() => {
      informesSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      reportTitleInputRef.current?.focus();
    }, 60);
  };

  const handleAddDraftNote = () => {
    const text = newNoteText.trim();
    if (!text) return;
    const cand = selectedCandidates.find((c) => c.id === newNoteCandidateId);
    const note: ComparativeReportNote = {
      id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      authorName: currentUserName,
      authorEmail: currentUserEmail || undefined,
      candidateId: cand?.id || undefined,
      candidateName: cand?.name || undefined,
      text,
      createdAt: new Date().toISOString()
    };
    setDraftNotes((prev) => [...prev, note]);
    setNewNoteText('');
    setNewNoteCandidateId('');
    showToast('Nota añadida al informe.');
  };

  const handleRemoveDraftNote = (noteId: string) => {
    setDraftNotes((prev) => prev.filter((n) => n.id !== noteId));
  };

  const buildReportFromEditor = (overrideStatus?: ComparativeReport['status']): ComparativeReport => {
    const existing = editingReportId ? reports.find((r) => r.id === editingReportId) : undefined;
    const now = new Date().toISOString();
    const candList =
      selectedCandidates.length > 0
        ? selectedCandidates
        : (existing?.candidateIds || [])
            .map((id) => {
              const cand = liveCandidateById.get(id);
              return cand ? buildCompareDataFromCandidate(cand, candidateDetailedMap?.[cand.id]) : undefined;
            })
            .filter((c): c is CandidateCompareData => Boolean(c));

    const recCand = candList.find((c) => c.id === reportRecommendedId);
    const fallbackTitle = referenceVacancy
      ? `Comparativa ${referenceVacancy.puestoVacante} · ${referenceVacancy.nombreColegio}`
      : candList.length > 0
      ? `Comparativa ${candList.map((c) => c.name.split(' ')[0]).join(' vs ')}`
      : 'Informe comparativo de selección';

    return {
      id: existing?.id || `rep-${Date.now()}`,
      title: reportTitle.trim() || fallbackTitle,
      vacancyId: referenceVacancy?.id || existing?.vacancyId,
      vacancyTitle: referenceVacancy
        ? `${referenceVacancy.numRegistro} · ${referenceVacancy.puestoVacante} (${referenceVacancy.nombreColegio})`
        : existing?.vacancyTitle,
      candidateIds: candList.length > 0 ? candList.map((c) => c.id) : existing?.candidateIds || [],
      candidateNames:
        candList.length > 0 ? candList.map((c) => c.name) : existing?.candidateNames || [],
      conclusion: reportConclusion.trim(),
      recommendedCandidateId: recCand?.id || existing?.recommendedCandidateId,
      recommendedCandidateName: recCand?.name || existing?.recommendedCandidateName,
      status: overrideStatus || reportStatus,
      sharedWith: draftSharedWith.length > 0 ? draftSharedWith : existing?.sharedWith || [],
      notes: draftNotes,
      createdBy: existing?.createdBy || currentUserName,
      createdAt: existing?.createdAt || now,
      updatedAt: now
    };
  };

  const handleSaveReport = async (andShare = false) => {
    if (selectedCandidates.length < 2 && !editingReportId) {
      showToast('Selecciona al menos 2 candidatos en la matriz para crear un informe comparativo.');
      return;
    }
    setIsSavingReport(true);
    try {
      const reportObj = buildReportFromEditor();
      setEditingReportId(reportObj.id);
      const remoteOk = await persistReportLocallyAndRemote(reportObj);
      if (andShare) {
        setShareTargetReport(reportObj);
        setIsShareModalOpen(true);
      } else {
        showToast(
          remoteOk
            ? 'Informe comparativo y notas guardados correctamente.'
            : 'No se pudo guardar el informe en Supabase.'
        );
      }
    } finally {
      setIsSavingReport(false);
    }
  };

  const handleEditSavedReport = (report: ComparativeReport) => {
    setEditingReportId(report.id);
    setReportTitle(report.title);
    setReportConclusion(report.conclusion || '');
    setReportRecommendedId(report.recommendedCandidateId || '');
    setReportStatus(report.status);
    setDraftNotes(report.notes || []);
    setDraftSharedWith(report.sharedWith || []);
    if (report.candidateIds && report.candidateIds.length > 0) {
      const validIds = report.candidateIds.filter((id) => liveCandidateById.has(id));
      if (validIds.length > 0) setSelectedCandidateIds(validIds.slice(0, 4));
    }
    if (report.vacancyId && vacanciesPool.some((v) => v.id === report.vacancyId)) {
      setSelectedVacancyId(report.vacancyId);
    }
    setActiveModule('informes');
    showToast(`Editando informe "${report.title}".`);
  };

  const handleLoadReportCandidates = (report: ComparativeReport) => {
    const validIds = report.candidateIds.filter((id) => liveCandidateById.has(id));
    if (validIds.length === 0) {
      showToast('Los candidatos de este informe ya no figuran como activos.');
      return;
    }
    setSelectedCandidateIds(validIds.slice(0, 4));
    if (report.vacancyId && vacanciesPool.some((v) => v.id === report.vacancyId)) {
      setSelectedVacancyId(report.vacancyId);
    }
    showToast(`Cargados ${validIds.length} candidatos de "${report.title}" en la comparativa.`);
  };

  const handleAddInlineNoteToReport = async (report: ComparativeReport) => {
    const text = (inlineNoteByReportId[report.id] || '').trim();
    if (!text) return;
    const candId = inlineCandidateByReportId[report.id] || '';
    const candIndex = report.candidateIds.indexOf(candId);
    const candName = candIndex >= 0 ? report.candidateNames[candIndex] : undefined;

    const newNote: ComparativeReportNote = {
      id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      authorName: currentUserName,
      authorEmail: currentUserEmail || undefined,
      candidateId: candId || undefined,
      candidateName: candName,
      text,
      createdAt: new Date().toISOString()
    };

    const updated: ComparativeReport = {
      ...report,
      notes: [...(report.notes || []), newNote],
      updatedAt: new Date().toISOString()
    };

    const saved = await persistReportLocallyAndRemote(updated);
    if (editingReportId === report.id) {
      setDraftNotes(updated.notes);
    }
    setInlineNoteByReportId((prev) => ({ ...prev, [report.id]: '' }));
    setInlineCandidateByReportId((prev) => ({ ...prev, [report.id]: '' }));
    showToast(saved ? 'Nota añadida al informe compartido.' : 'No se pudo guardar la nota en Supabase.');
  };

  const handleDeleteSavedReport = async (reportId: string) => {
    try {
      await deleteComparativeReport(reportId);
      setReports((prev) => {
        return prev.filter((r) => r.id !== reportId);
      });
      if (editingReportId === reportId) resetReportEditor();
      setConfirmDeleteReportId(null);
      showToast('Informe comparativo eliminado.');
    } catch (err) {
      console.error('[CompareView] Error eliminando informe en Supabase:', err);
      showToast('No se pudo eliminar el informe en Supabase.');
    }
  };

  const handlePrintSavedReport = (report: ComparativeReport) => {
    const matched = report.candidateIds
      .map((id) => {
        const cand = liveCandidateById.get(id);
        return cand ? buildCompareDataFromCandidate(cand, candidateDetailedMap?.[cand.id]) : undefined;
      })
      .filter((c): c is CandidateCompareData => Boolean(c));

    if (matched.length < 2) {
      showToast('Se necesitan al menos 2 candidatos activos para generar el PDF.');
      return;
    }
    setPrintCandidatesOverride(matched);
    setPrintReportContext(report);
    setIsPrintModalOpen(true);
  };

  const handleShareConfirm = async ({
    recipients,
    noteText
  }: {
    recipients: string[];
    noteText: string;
  }) => {
    const baseReport = shareTargetReport
      ? shareTargetReport
      : buildReportFromEditor('Compartido con equipo');

    const extraNotes: ComparativeReportNote[] = noteText
      ? [
          {
            id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            authorName: currentUserName,
            authorEmail: currentUserEmail || undefined,
            text: `[Compartido con ${recipients.join(', ')}] ${noteText}`,
            createdAt: new Date().toISOString()
          }
        ]
      : [];

    const mergedRecipients = Array.from(new Set([...(baseReport.sharedWith || []), ...recipients]));
    const updatedReport: ComparativeReport = {
      ...baseReport,
      status: 'Compartido con equipo',
      sharedWith: mergedRecipients,
      notes: [...(baseReport.notes || []), ...extraNotes],
      updatedAt: new Date().toISOString()
    };

    await persistReportLocallyAndRemote(updatedReport);
    if (!shareTargetReport || editingReportId === updatedReport.id) {
      setEditingReportId(updatedReport.id);
      setReportStatus('Compartido con equipo');
      setDraftSharedWith(mergedRecipients);
      setDraftNotes(updatedReport.notes);
    }
  };

  const filteredReports = useMemo(() => {
    const q = reportsSearch.trim().toLowerCase();
    return reports.filter((r) => {
      if (reportsFilter === 'compartidos' && r.status !== 'Compartido con equipo' && r.sharedWith.length === 0) {
        return false;
      }
      if (reportsFilter === 'borradores' && r.status !== 'Borrador') {
        return false;
      }
      if (!q) return true;
      const haystack = `${r.title} ${r.vacancyTitle || ''} ${r.candidateNames.join(' ')} ${r.createdBy} ${r.conclusion}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [reports, reportsFilter, reportsSearch]);

  // Radar SVG geometry
  const numAxes = RADAR_COMPETENCIES.length;
  const radarRadius = 128;
  const centerX = 200;
  const centerY = 190;
  const getCoordinates = (value: number, index: number) => {
    const angle = ((Math.PI * 2) / numAxes) * index - Math.PI / 2;
    const r = (value / 5) * radarRadius;
    return {
      x: centerX + r * Math.cos(angle),
      y: centerY + r * Math.sin(angle)
    };
  };

  const showResumen = activeModule === 'all' || activeModule === 'resumen';
  const showCompetencias = activeModule === 'all' || activeModule === 'competencias';
  const showFormacion = activeModule === 'all' || activeModule === 'formacion';
  const showDisponibilidad = activeModule === 'all' || activeModule === 'disponibilidad';
  const showInformes = activeModule === 'all' || activeModule === 'informes';

  return (
    <div className="space-y-5 pb-12">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 px-5 py-3.5 rounded-2xl bg-neutral-900 text-white text-xs sm:text-sm font-semibold shadow-xl flex items-center gap-2.5 border border-neutral-700 animate-in fade-in slide-in-from-bottom-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* =====================================================================
          MÓDULO 1: CABECERA LIMPIA Y ACCIONES PRINCIPALES
         ===================================================================== */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 border border-neutral-200 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-brand-50 border border-brand-200 text-brand-700 flex items-center justify-center shrink-0">
            <GitCompare className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-xl sm:text-2xl font-bold text-neutral-950 tracking-tight">
                Comparar Candidatos
              </h2>
              <span className="text-xs font-medium text-neutral-500 tabular-nums">
                · Hasta 4 aspirantes en paralelo
              </span>
              {isLoadingAllDetails && (
                <span className="text-xs font-semibold text-brand-700 bg-brand-50 border border-brand-200 px-2 py-0.5 rounded-lg">
                  Cargando expedientes detallados...
                </span>
              )}
            </div>
            <p className="text-sm text-neutral-600 mt-0.5">
              Contrasta encaje con la vacante, competencias pedagógicas, titulación y colegios de interés en un vistazo.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap shrink-0">
          <button
            type="button"
            onClick={handleStartNewReport}
            className="px-4 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 text-xs sm:text-sm font-semibold transition-colors cursor-pointer inline-flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <FileText className="w-4 h-4 text-emerald-600" />
            <span>Crear informe</span>
          </button>

          <button
            type="button"
            onClick={handleOpenShare}
            className="px-4 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200 text-xs sm:text-sm font-semibold transition-colors cursor-pointer inline-flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <Share2 className="w-4 h-4 text-indigo-600" />
            <span>Compartir en equipo</span>
          </button>

          <button
            type="button"
            onClick={handleOpenPrint}
            className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer inline-flex items-center gap-2 shadow-2xs whitespace-nowrap shrink-0"
          >
            <Printer className="w-4 h-4" />
            <span>Imprimir o PDF</span>
          </button>
        </div>
      </div>

      {/* =====================================================================
          MÓDULO 2: PANEL DE SELECCIÓN (VACANTE + 4 RANURAS DE CANDIDATOS)
         ===================================================================== */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 border border-neutral-200 shadow-2xs space-y-5">
        {/* Fila superior: Vacante de referencia + acciones de selección */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-neutral-100">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1">
            <label className="text-xs font-semibold text-neutral-600 whitespace-nowrap flex items-center gap-1.5">
              <Briefcase className="w-4 h-4 text-amber-600 shrink-0" />
              <span>Vacante de referencia:</span>
            </label>
            <select
              aria-label="Seleccionar vacante de referencia"
              value={selectedVacancyId}
              onChange={(e) => setSelectedVacancyId(e.target.value)}
              className="flex-1 max-w-xl px-3.5 py-2 rounded-xl border border-neutral-200 bg-neutral-50/70 focus:bg-white text-xs sm:text-sm font-medium text-neutral-900 focus:outline-none focus:border-brand-600 cursor-pointer"
            >
              <option value="none">Sin vacante concreta (comparativa por baremo general)</option>
              {vacanciesPool.map((vac) => (
                <option key={vac.id} value={vac.id}>
                  {vac.numRegistro} · {vac.puestoVacante} ({vac.etapa})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs font-medium text-neutral-500 tabular-nums">
              {selectedCandidates.length} de 4 seleccionados
            </span>
            {selectedCandidates.length > 0 && (
              <button
                type="button"
                onClick={handleClearAll}
                className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Limpiar</span>
              </button>
            )}
          </div>
        </div>

        {referenceVacancy && (
          <div className="rounded-xl border border-neutral-200 bg-neutral-50/60 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-neutral-900">
                  Preselección: {assignedEvaluations.length.toLocaleString('es-ES')}{' '}
                  {assignedEvaluations.length === 1 ? 'persona asignada' : 'personas asignadas'} a{' '}
                  {referenceVacancy.numRegistro}
                </p>
                <p className="text-xs text-neutral-600">
                  {assignedEvaluations.length === 0
                    ? 'Asigna candidatos desde la criba de la vacante y aparecerán aquí.'
                    : preselectionOrder === 'recomendado'
                    ? 'Recomendado: mayor afinidad (60 %), residencia más cercana al colegio (20 %) y llegada más reciente a la base (20 %). Al elegir la vacante se marcan las 4 primeras.'
                    : 'Marca hasta 4 para compararlas abajo. Al elegir la vacante se marcan las 4 primeras.'}
                </p>
              </div>
              {assignedEvaluations.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex rounded-lg border border-neutral-200 bg-white p-0.5 text-xs font-medium">
                    {(['recomendado', 'afinidad', 'reciente', 'cercania'] as const).map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        aria-pressed={preselectionOrder === opt}
                        onClick={() => setPreselectionOrder(opt)}
                        className={`rounded-md px-2.5 py-1 cursor-pointer ${
                          preselectionOrder === opt ? 'bg-neutral-900 text-white' : 'text-neutral-600 hover:bg-neutral-100'
                        }`}
                      >
                        {opt === 'recomendado'
                          ? 'Recomendado'
                          : opt === 'afinidad'
                          ? 'Por afinidad'
                          : opt === 'reciente'
                          ? 'Más recientes'
                          : 'Por cercanía al colegio'}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedCandidateIds(assignedEvaluations.slice(0, 4).map((ev) => ev.candidate.id))}
                    className="rounded-lg border border-neutral-200 bg-white px-2.5 py-1 text-xs font-semibold text-neutral-800 hover:bg-neutral-100 cursor-pointer"
                  >
                    Comparar las 4 primeras
                  </button>
                </div>
              )}
            </div>
            {assignedEvaluations.length > 0 && (
              <div className="max-h-72 overflow-y-auto rounded-lg border border-neutral-200 bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-neutral-50 text-neutral-500">
                    <tr>
                      <th className="px-3 py-2 font-medium" scope="col"><span className="sr-only">Comparar</span></th>
                      <th className="px-3 py-2 font-medium" scope="col">#</th>
                      <th className="px-3 py-2 font-medium" scope="col">Nombre</th>
                      <th className="px-3 py-2 font-medium text-right" scope="col">Afinidad</th>
                      <th className="px-3 py-2 font-medium" scope="col">DECA</th>
                      <th className="px-3 py-2 font-medium text-right" scope="col">Experiencia</th>
                      <th className="px-3 py-2 font-medium" scope="col">Residencia y cercanía</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {assignedEvaluations.map((ev, idx) => {
                      const id = ev.candidate.id;
                      const checked = selectedCandidateIds.includes(id);
                      const disabled = !checked && selectedCandidateIds.length >= 4;
                      return (
                        <tr key={id} className={checked ? 'bg-brand-50/40' : undefined}>
                          <td className="px-3 py-1.5">
                            <input
                              type="checkbox"
                              aria-label={`Comparar a ${ev.candidate.name}`}
                              checked={checked}
                              disabled={disabled}
                              title={disabled ? 'Ya hay 4 en la comparativa' : undefined}
                              onChange={() =>
                                checked ? handleRemoveCandidate(id) : setSelectedCandidateIds((prev) => [...prev, id])
                              }
                            />
                          </td>
                          <td className="px-3 py-1.5 tabular-nums text-neutral-500">{idx + 1}</td>
                          <td className="px-3 py-1.5 font-medium text-neutral-900">{ev.candidate.name}</td>
                          <td className="px-3 py-1.5 text-right tabular-nums">{Math.round(ev.afinidad)}%</td>
                          <td className="px-3 py-1.5">{ev.hasDeca ? 'Sí' : 'No consta'}</td>
                          <td className="px-3 py-1.5 text-right tabular-nums">
                            {ev.candidateExperienceYears} {ev.candidateExperienceYears === 1 ? 'año' : 'años'}
                          </td>
                          <td className="px-3 py-1.5 text-neutral-600">{describeResidence(ev)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* 4 Ranuras Visuales de Candidatos con su color identificador */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {[0, 1, 2, 3].map((slotIndex) => {
            const cand = selectedCandidates[slotIndex];
            const slotStyle = SLOT_THEME_CLASSES[slotIndex];
            const letter = String.fromCharCode(65 + slotIndex);

            if (!cand) {
              return (
                <button
                  key={`empty-${slotIndex}`}
                  type="button"
                  onClick={() => {
                    setPickerSearch('');
                    setIsPickerOpen(true);
                  }}
                  className="min-h-[124px] rounded-2xl border border-dashed border-neutral-300 bg-neutral-50/60 hover:bg-brand-50/50 hover:border-brand-400 transition-colors p-4 flex flex-col items-center justify-center gap-2 text-center cursor-pointer group"
                >
                  <div className="w-9 h-9 rounded-xl bg-white border border-neutral-200 group-hover:border-brand-300 text-neutral-500 group-hover:text-brand-600 flex items-center justify-center transition-colors">
                    <Plus className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-neutral-800 group-hover:text-brand-900">
                      Añadir Candidato {letter}
                    </p>
                    <p className="text-2xs text-neutral-500 mt-0.5">
                      {slotIndex < 2 ? 'Necesario para comparar' : 'Opcional (hasta 4)'}
                    </p>
                  </div>
                </button>
              );
            }

            const matchPct = matchScores[cand.id] || 0;
            const isTop = cand.id === topCandidateId;

            return (
              <div
                key={cand.id}
                className={`rounded-2xl border ${slotStyle.cardBorder} bg-white overflow-hidden flex flex-col justify-between transition`}
              >
                <div className={`px-3.5 py-2.5 flex items-center justify-between gap-2 ${slotStyle.headerBg}`}>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`w-6 h-6 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 ${slotStyle.badge}`}>
                      {letter}
                    </span>
                    <span className={`text-xs font-semibold truncate ${slotStyle.text}`}>
                      {isTop ? 'Mayor encaje' : `Aspirante ${letter}`}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveCandidate(cand.id)}
                    className="p-1 rounded-lg text-neutral-500 hover:text-rose-700 hover:bg-white/80 transition-colors cursor-pointer shrink-0"
                    title="Quitar de la comparativa"
                    aria-label={`Quitar a ${cand.name}`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="p-3.5 space-y-2.5 flex-1 flex flex-col justify-between">
                  <div>
                    <h4 className="font-bold text-sm text-neutral-950 truncate" title={cand.name}>
                      {cand.name}
                    </h4>
                    <p className="text-xs text-neutral-500 truncate mt-0.5" title={cand.specialty}>
                      {cand.specialty}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-neutral-100 flex items-center justify-between text-xs tabular-nums">
                    <span className="font-semibold text-neutral-800 flex items-center gap-1">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                      {cand.score} / 5.0
                    </span>
                    <span className="font-mono font-bold text-neutral-900">
                      {matchPct}% encaje
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* =====================================================================
          MÓDULO 3: NAVEGACIÓN POR BLOQUES TEMÁTICOS (COLORES CLAROS)
         ===================================================================== */}
      <div className="bg-white rounded-2xl p-3 sm:p-4 border border-neutral-200 shadow-2xs">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
            {MODULE_TABS.map((tab) => {
              const isActive = activeModule === tab.id;
              const styles = TAB_STYLE_MAP[tab.color];
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveModule(tab.id)}
                  className={`px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold transition cursor-pointer inline-flex items-center gap-2 whitespace-nowrap shrink-0 ${
                    isActive ? styles.active : styles.idle
                  }`}
                >
                  {!isActive && <span className={`w-2 h-2 rounded-full ${styles.dot}`} />}
                  <span>{tab.label}</span>
                  {tab.id === 'informes' && reports.length > 0 && (
                    <span
                      className={`text-2xs font-bold px-1.5 py-0.2 rounded-lg tabular-nums ${
                        isActive ? 'bg-white/20 text-white' : 'bg-indigo-100 text-indigo-800'
                      }`}
                    >
                      {reports.length}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <span className="text-xs text-neutral-500 hidden xl:inline">
            {MODULE_TABS.find((t) => t.id === activeModule)?.desc}
          </span>
        </div>
      </div>

      {/* =====================================================================
          ESTADO VACÍO O DE UN SOLO CANDIDATO
         ===================================================================== */}
      {selectedCandidates.length < 2 && (
        <div className="bg-amber-50/70 rounded-2xl p-6 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-amber-100 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-amber-950">
                {selectedCandidates.length === 0
                  ? 'Selecciona entre 2 y 4 candidatos para iniciar la comparativa'
                  : `Has seleccionado a ${selectedCandidates[0].name}. Añade al menos otro aspirante.`}
              </h3>
              <p className="text-xs text-amber-800 mt-0.5">
                Puedes añadir rápidamente candidatos desde los botones de abajo o buscar en todo el directorio.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            {sortedLiveCandidates
              .filter((c) => !selectedCandidateIds.includes(c.id))
              .slice(0, 2)
              .map((cp) => (
                <button
                  key={cp.id}
                  type="button"
                  onClick={() => handleAddCandidate(cp.id)}
                  className="px-3 py-2 rounded-xl bg-white hover:bg-amber-100 border border-amber-300 text-amber-950 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  + {cp.name.split(' ').slice(0, 2).join(' ')}
                </button>
              ))}
            <button
              type="button"
              onClick={() => {
                setPickerSearch('');
                setIsPickerOpen(true);
              }}
              className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Buscar en directorio
            </button>
          </div>
        </div>
      )}

      {/* =====================================================================
          BLOQUE 1 (AZUL): ENCAJE CON VACANTE Y BAREMO GENERAL
         ===================================================================== */}
      {selectedCandidates.length > 0 && showResumen && (
        <section className="bg-white rounded-2xl border border-neutral-200 shadow-2xs overflow-hidden">
          <div className="px-5 py-4 bg-brand-50/70 border-b border-brand-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-brand-600 text-white flex items-center justify-center shrink-0">
                <Award className="w-4.5 h-4.5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-brand-950">
                  1. Encaje con la Vacante y Valoración Global
                </h3>
                <p className="text-xs text-brand-800">
                  {referenceVacancy
                    ? `Referencia: ${referenceVacancy.numRegistro} · ${referenceVacancy.puestoVacante}`
                    : 'Comparativa general sin vacante específica'}
                </p>
              </div>
            </div>
          </div>

          <div
            className={`p-5 grid gap-4 ${
              selectedCandidates.length === 1
                ? 'grid-cols-1 max-w-md'
                : selectedCandidates.length === 2
                ? 'grid-cols-1 md:grid-cols-2'
                : selectedCandidates.length === 3
                ? 'grid-cols-1 md:grid-cols-3'
                : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-4'
            }`}
          >
            {selectedCandidates.map((cand, idx) => {
              const slotStyle = SLOT_THEME_CLASSES[idx];
              const mScore = matchScores[cand.id] || 0;
              const isTop = cand.id === topCandidateId;
              const letter = String.fromCharCode(65 + idx);

              return (
                <div
                  key={cand.id}
                  className={`rounded-xl border p-4 space-y-3.5 ${
                    isTop ? 'border-brand-400 bg-brand-50/30' : 'border-neutral-200 bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className={`w-9 h-9 rounded-xl font-bold text-xs flex items-center justify-center shrink-0 ${slotStyle.badge}`}>
                        {cand.avatarInitials}
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-neutral-950 truncate">{cand.name}</p>
                        <p className="text-xs text-neutral-500 truncate">
                          Candidato {letter} · {cand.status}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Barra de % Encaje */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-neutral-600">Encaje estimado</span>
                      <span className="font-mono font-bold text-neutral-950 tabular-nums">
                        {mScore}%
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-neutral-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-[width] duration-500 ${slotStyle.bar}`}
                        style={{ width: `${mScore}%` }}
                      />
                    </div>
                  </div>

                  {/* Resumen numérico rápido */}
                  <div className="pt-2.5 border-t border-neutral-100 grid grid-cols-3 gap-2 text-center">
                    <div>
                      <span className="text-2xs text-neutral-500 block">Baremo</span>
                      <span className="text-xs font-bold text-neutral-900 tabular-nums">
                        {cand.score} / 5
                      </span>
                    </div>
                    <div>
                      <span className="text-2xs text-neutral-500 block">Experiencia</span>
                      <span className="text-xs font-bold text-neutral-900 tabular-nums">
                        {cand.experienceYears} años
                      </span>
                    </div>
                    <div>
                      <span className="text-2xs text-neutral-500 block">DECA</span>
                      {(() => {
                        const hasDeca = selectedEvaluations[cand.id]?.hasDeca ?? cand.deca;
                        return (
                          <span className={`text-xs font-bold ${hasDeca ? 'text-emerald-700' : 'text-neutral-400'}`}>
                            {hasDeca ? 'Sí' : 'No'}
                          </span>
                        );
                      })()}
                    </div>
                  </div>
                  {selectedEvaluations[cand.id] && (
                    <p className="pt-2 text-2xs text-neutral-600">
                      <span className="text-neutral-500">Residencia: </span>
                      {describeResidence(selectedEvaluations[cand.id])}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* =====================================================================
          BLOQUE 2 (ESMERALDA): COMPETENCIAS (RADAR 7 EJES + ASPECTOS CLAVE)
         ===================================================================== */}
      {selectedCandidates.length > 0 && showCompetencias && (
        <section className="bg-white rounded-2xl border border-neutral-200 shadow-2xs overflow-hidden">
          <div className="px-5 py-4 bg-emerald-50/70 border-b border-emerald-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <BarChart2 className="w-4.5 h-4.5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-emerald-950">
                  2. Radar Competencial y Factores Cualitativos
                </h3>
                <p className="text-xs text-emerald-800">
                  Pulsa sobre un aspirante o sobre un eje del radar para inspeccionar las puntuaciones exactas (escala 1 a 5).
                </p>
              </div>
            </div>

            {/* Selector para resaltar un candidato en el radar */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {selectedCandidates.map((c, idx) => {
                const palette = CANDIDATE_COLOR_PALETTES[idx % CANDIDATE_COLOR_PALETTES.length];
                const isHighlighted = highlightedCandidateId === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setHighlightedCandidateId(isHighlighted ? null : c.id)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
                      isHighlighted
                        ? 'bg-neutral-900 text-white border-neutral-900'
                        : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-50'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: palette.hex }}
                    />
                    <span>{c.name.split(' ')[0]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Gráfico Radar 7 ejes */}
            <div className="lg:col-span-6 flex flex-col items-center">
              <h4 className="text-sm font-semibold text-neutral-900 self-start mb-2">
                Competencias docentes (7 ejes)
              </h4>

              <svg className="w-full max-w-[410px] h-[350px]" viewBox="0 0 400 380">
                {[1, 2, 3, 4, 5].map((lvl) => {
                  const points = Array.from({ length: numAxes })
                    .map((_, i) => {
                      const pt = getCoordinates(lvl, i);
                      return `${pt.x},${pt.y}`;
                    })
                    .join(' ');
                  return (
                    <g key={lvl}>
                      <polygon
                        points={points}
                        fill={lvl % 2 === 0 ? '#f8fafc' : '#ffffff'}
                        stroke="#e2e8f0"
                        strokeWidth="1.2"
                      />
                      <text
                        x={centerX + 4}
                        y={centerY - (lvl / 5) * radarRadius + 12}
                        fontSize="9"
                        fill="#94a3b8"
                        fontFamily="monospace"
                        fontWeight="bold"
                      >
                        {lvl}
                      </text>
                    </g>
                  );
                })}

                {Array.from({ length: numAxes }).map((_, i) => {
                  const pt = getCoordinates(5, i);
                  return (
                    <line
                      key={i}
                      x1={centerX}
                      y1={centerY}
                      x2={pt.x}
                      y2={pt.y}
                      stroke="#cbd5e1"
                      strokeWidth="1.2"
                      strokeDasharray="3 3"
                    />
                  );
                })}

                {RADAR_COMPETENCIES.map((comp, i) => {
                  const angle = ((Math.PI * 2) / numAxes) * i - Math.PI / 2;
                  const labelRadius = radarRadius + 24;
                  const lx = centerX + labelRadius * Math.cos(angle);
                  const ly = centerY + labelRadius * Math.sin(angle);
                  let textAnchor: 'start' | 'middle' | 'end' = 'middle';
                  if (Math.cos(angle) > 0.3) textAnchor = 'start';
                  if (Math.cos(angle) < -0.3) textAnchor = 'end';

                  return (
                    <text
                      key={comp.key}
                      x={lx}
                      y={ly + 4}
                      textAnchor={textAnchor}
                      fontSize="10"
                      fontWeight="700"
                      fill="#334155"
                      className="cursor-pointer select-none"
                      onClick={() => {
                        const scores = selectedCandidates.map((cand, idx) => ({
                          name: cand.name,
                          score: (cand.competencies as any)[comp.key],
                          color: CANDIDATE_COLOR_PALETTES[idx % CANDIDATE_COLOR_PALETTES.length].hex
                        }));
                        setActiveTooltip({ compKey: comp.key, label: comp.label, scores });
                      }}
                    >
                      {comp.shortLabel}
                    </text>
                  );
                })}

                {selectedCandidates.map((cand, idx) => {
                  const palette = CANDIDATE_COLOR_PALETTES[idx % CANDIDATE_COLOR_PALETTES.length];
                  const isHighlighted = highlightedCandidateId === cand.id;
                  const isDimmed = highlightedCandidateId !== null && !isHighlighted;
                  const polygonPoints = RADAR_COMPETENCIES.map((comp, i) => {
                    const val = (cand.competencies as any)[comp.key] || 3;
                    const pt = getCoordinates(val, i);
                    return `${pt.x},${pt.y}`;
                  }).join(' ');

                  return (
                    <g
                      key={cand.id}
                      className="transition duration-300"
                      opacity={isDimmed ? 0.22 : 1}
                    >
                      <polygon
                        points={polygonPoints}
                        fill={palette.svgFill}
                        stroke={palette.svgStroke}
                        strokeWidth={isHighlighted ? 3.5 : 2.2}
                        className="cursor-pointer"
                        onClick={() => setHighlightedCandidateId(isHighlighted ? null : cand.id)}
                      />
                      {RADAR_COMPETENCIES.map((comp, i) => {
                        const val = (cand.competencies as any)[comp.key] || 3;
                        const pt = getCoordinates(val, i);
                        return (
                          <circle
                            key={i}
                            cx={pt.x}
                            cy={pt.y}
                            r={isHighlighted ? 5 : 4}
                            fill={palette.svgStroke}
                            stroke="#ffffff"
                            strokeWidth="1.5"
                            className="cursor-pointer"
                            onMouseEnter={() => {
                              const scores = selectedCandidates.map((c, cIdx) => ({
                                name: c.name,
                                score: (c.competencies as any)[comp.key],
                                color:
                                  CANDIDATE_COLOR_PALETTES[cIdx % CANDIDATE_COLOR_PALETTES.length].hex
                              }));
                              setActiveTooltip({ compKey: comp.key, label: comp.label, scores });
                            }}
                          />
                        );
                      })}
                    </g>
                  );
                })}
              </svg>

              {activeTooltip && (
                <div className="mt-2 p-3.5 rounded-xl bg-neutral-900 text-white text-xs space-y-2 max-w-sm w-full">
                  <div className="flex items-center justify-between pb-1.5 border-b border-neutral-700">
                    <span className="font-semibold text-emerald-300">{activeTooltip.label}</span>
                    <button
                      type="button"
                      onClick={() => setActiveTooltip(null)}
                      className="text-neutral-400 hover:text-white p-0.5 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="space-y-1">
                    {activeTooltip.scores.map((s, i) => (
                      <div key={i} className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                          <span className="text-neutral-200">{s.name.split(' ').slice(0, 2).join(' ')}</span>
                        </div>
                        <span className="font-mono font-bold text-white tabular-nums">
                          {s.score} / 5.0
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Aspectos Cualitativos (Barras) */}
            <div className="lg:col-span-6 space-y-5 lg:border-l lg:border-neutral-100 lg:pl-8">
              <div>
                <h4 className="text-sm font-semibold text-neutral-900">
                  Aspectos pedagógicos clave (escala 1 a 5)
                </h4>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Comparativa visual por criterios transversales de aula e innovación.
                </p>
              </div>

              <div className="space-y-5">
                {BAR_ASPECTS.map((aspect) => (
                  <div key={aspect.key} className="space-y-2">
                    <span className="text-xs font-semibold text-neutral-800 block">
                      {aspect.label}
                    </span>
                    <div className="space-y-1.5">
                      {selectedCandidates.map((cand, idx) => {
                        const slotStyle = SLOT_THEME_CLASSES[idx];
                        const val = (cand.aspects as any)[aspect.key] || 3.5;
                        const pct = (val / 5) * 100;
                        return (
                          <div key={cand.id} className="flex items-center gap-3">
                            <span className="w-24 truncate text-xs font-medium text-neutral-600">
                              {cand.name.split(' ')[0]}
                            </span>
                            <div className="flex-1 h-3 bg-neutral-100 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-[width] duration-500 ${slotStyle.bar}`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <span className="w-9 text-right font-mono font-bold text-xs text-neutral-900 tabular-nums">
                              {val}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* =====================================================================
          BLOQUE 3 (MORADO): FORMACIÓN ACADÉMICA, IDIOMAS Y EXPERIENCIA
         ===================================================================== */}
      {selectedCandidates.length > 0 && showFormacion && (
        <section className="bg-white rounded-2xl border border-neutral-200 shadow-2xs overflow-hidden">
          <div className="px-5 py-4 bg-purple-50/70 border-b border-purple-100 flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-purple-600 text-white flex items-center justify-center shrink-0">
              <GraduationCap className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-purple-950">
                3. Formación Académica, Idiomas y Experiencia
              </h3>
              <p className="text-xs text-purple-800">
                Acreditación universitaria, habilitación docente, idiomas oficiales, DECA y trayectoria previa.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b border-neutral-200 bg-neutral-50/80">
                  <th className="py-3 px-5 font-semibold text-neutral-600 w-52">
                    Criterio académico
                  </th>
                  {selectedCandidates.map((cand, idx) => {
                    const slotStyle = SLOT_THEME_CLASSES[idx];
                    const letter = String.fromCharCode(65 + idx);
                    return (
                      <th key={cand.id} className="py-3 px-5 border-l border-neutral-100">
                        <div className="flex items-center gap-2">
                          <span className={`w-5 h-5 rounded-lg text-2xs font-bold flex items-center justify-center shrink-0 ${slotStyle.badge}`}>
                            {letter}
                          </span>
                          <span className="font-semibold text-neutral-900 truncate">
                            {cand.name}
                          </span>
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                <tr>
                  <td className="py-3.5 px-5 font-medium text-neutral-600 bg-neutral-50/40">
                    Titulación principal
                  </td>
                  {selectedCandidates.map((cand) => (
                    <td key={cand.id} className="py-3.5 px-5 border-l border-neutral-100 align-top">
                      <span className="font-semibold text-neutral-900 block">
                        {cand.titulacionPrincipal}
                      </span>
                      <span className="text-xs text-neutral-500 mt-0.5 block">
                        {cand.universidad}
                      </span>
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="py-3.5 px-5 font-medium text-neutral-600 bg-neutral-50/40">
                    Máster Profesorado / CAP
                  </td>
                  {selectedCandidates.map((cand) => (
                    <td key={cand.id} className="py-3.5 px-5 border-l border-neutral-100 text-neutral-800">
                      {cand.masterDocente}
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="py-3.5 px-5 font-medium text-neutral-600 bg-neutral-50/40">
                    DECA en vigor
                  </td>
                  {selectedCandidates.map((cand) => (
                    <td key={cand.id} className="py-3.5 px-5 border-l border-neutral-100">
                      {cand.deca ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Acreditada</span>
                        </span>
                      ) : (
                        <span className="text-xs text-neutral-400">No acreditada</span>
                      )}
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="py-3.5 px-5 font-medium text-neutral-600 bg-neutral-50/40">
                    Idiomas acreditados
                  </td>
                  {selectedCandidates.map((cand) => (
                    <td key={cand.id} className="py-3.5 px-5 border-l border-neutral-100 text-neutral-800">
                      <div className="space-y-1">
                        {cand.idiomas.map((i, k) => (
                          <div key={k} className="text-xs">
                            <span className="font-semibold text-neutral-900">{i.idioma}:</span>{' '}
                            <span className="text-neutral-600">{i.nivel}</span>
                          </div>
                        ))}
                        {cand.capacitacionValenciano && (
                          <span className="text-xs font-medium text-purple-800 block">
                            · Capacitació en Valenciano
                          </span>
                        )}
                      </div>
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="py-3.5 px-5 font-medium text-neutral-600 bg-neutral-50/40">
                    Experiencia docente
                  </td>
                  {selectedCandidates.map((cand) => (
                    <td key={cand.id} className="py-3.5 px-5 border-l border-neutral-100 font-mono font-semibold text-neutral-900 tabular-nums">
                      {cand.experienceYears} años
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* =====================================================================
          BLOQUE 4 (ÁMBAR): ETAPAS, SEDES DE INTERÉS Y ACCESO AL EXPEDIENTE
         ===================================================================== */}
      {selectedCandidates.length > 0 && showDisponibilidad && (
        <section className="bg-white rounded-2xl border border-neutral-200 shadow-2xs overflow-hidden">
          <div className="px-5 py-4 bg-amber-50/70 border-b border-amber-100 flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-600 text-white flex items-center justify-center shrink-0">
              <MapPin className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-amber-950">
                4. Etapas, Sedes de Interés y Acceso Directo
              </h3>
              <p className="text-xs text-amber-800">
                Niveles a los que postula, vinculación con Colegios Consolación y apertura de ficha completa.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b border-neutral-200 bg-neutral-50/80">
                  <th className="py-3 px-5 font-semibold text-neutral-600 w-52">
                    Disponibilidad y destino
                  </th>
                  {selectedCandidates.map((cand, idx) => {
                    const slotStyle = SLOT_THEME_CLASSES[idx];
                    const letter = String.fromCharCode(65 + idx);
                    return (
                      <th key={cand.id} className="py-3 px-5 border-l border-neutral-100">
                        <div className="flex items-center gap-2">
                          <span className={`w-5 h-5 rounded-lg text-2xs font-bold flex items-center justify-center shrink-0 ${slotStyle.badge}`}>
                            {letter}
                          </span>
                          <span className="font-semibold text-neutral-900 truncate">
                            {cand.name}
                          </span>
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                <tr>
                  <td className="py-3.5 px-5 font-medium text-neutral-600 bg-neutral-50/40">
                    Etapas a las que opta
                  </td>
                  {selectedCandidates.map((cand) => (
                    <td key={cand.id} className="py-3.5 px-5 border-l border-neutral-100 font-semibold text-neutral-900">
                      {cand.etapasOpta.join(' · ')}
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="py-3.5 px-5 font-medium text-neutral-600 bg-neutral-50/40">
                    Colegios / zonas de interés
                  </td>
                  {selectedCandidates.map((cand) => (
                    <td key={cand.id} className="py-3.5 px-5 border-l border-neutral-100 text-xs text-neutral-800">
                      {cand.zonasInteres.join(' · ')}
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="py-3.5 px-5 font-medium text-neutral-600 bg-neutral-50/40">
                    Prácticas en nuestra red
                  </td>
                  {selectedCandidates.map((cand) => (
                    <td key={cand.id} className="py-3.5 px-5 border-l border-neutral-100 text-xs">
                      {cand.practicasCurriculares ? (
                        <span className="font-semibold text-emerald-800 inline-flex items-center gap-1.5">
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span>{cand.centroPracticas || 'Centro Red Consolación'}</span>
                        </span>
                      ) : (
                        <span className="text-neutral-400">No realizadas en la red</span>
                      )}
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="py-3.5 px-5 font-medium text-neutral-600 bg-neutral-50/40">
                    Fecha de registro (formulario)
                  </td>
                  {selectedCandidates.map((cand) => (
                    <td key={cand.id} className="py-3.5 px-5 border-l border-neutral-100 text-xs font-mono font-semibold text-neutral-800 tabular-nums">
                      {cand.appliedDate || 'Sin fecha registrada'}
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="py-3.5 px-5 font-medium text-neutral-600 bg-neutral-50/40">
                    Ficha del aspirante
                  </td>
                  {selectedCandidates.map((cand) => (
                    <td key={cand.id} className="py-3.5 px-5 border-l border-neutral-100">
                      <button
                        type="button"
                        onClick={() => onOpenCandidateProfile && onOpenCandidateProfile(cand.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-50 hover:bg-brand-100 border border-brand-200 text-xs font-semibold text-brand-800 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <span>Ver expediente</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* =====================================================================
          BLOQUE 5 (ÍNDIGO): INFORMES COMPARATIVOS, NOTAS Y COMPARTIR EN EQUIPO
         ===================================================================== */}
      {showInformes && (
        <section
          ref={informesSectionRef}
          className="bg-white rounded-2xl border border-neutral-200 shadow-2xs overflow-hidden scroll-mt-4"
        >
          <div className="px-5 py-4 bg-indigo-50/80 border-b border-indigo-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                <FileText className="w-4.5 h-4.5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-indigo-950">
                  5. Informes Comparativos, Notas y Colaboración en Equipo
                </h3>
                <p className="text-xs text-indigo-800">
                  Redacta informes de comparativa, añade observaciones del tribunal y compártelos con el equipo.
                </p>
              </div>
            </div>

            {editingReportId && (
              <button
                type="button"
                onClick={resetReportEditor}
                className="px-3 py-1.5 rounded-xl bg-white hover:bg-indigo-100 text-indigo-900 border border-indigo-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                + Empezar nuevo informe
              </button>
            )}
          </div>

          <div className="p-5 sm:p-6 space-y-6">
            {/* SUBMÓDULO A: CREADOR / EDITOR DE INFORME */}
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/30 p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-indigo-100">
                <div className="flex items-center gap-2">
                  <Edit3 className="w-4 h-4 text-indigo-600" />
                  <h4 className="text-sm font-bold text-indigo-950">
                    {editingReportId ? 'Editando informe guardado' : 'Crear nuevo informe comparativo'}
                  </h4>
                </div>
                <span className="text-xs font-medium text-indigo-800">
                  {selectedCandidates.length >= 2
                    ? `Incluye ${selectedCandidates.length} aspirantes: ${selectedCandidates
                        .map((c) => c.name.split(' ')[0])
                        .join(', ')}`
                    : 'Selecciona al menos 2 candidatos arriba para generar el informe'}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
                <div className="md:col-span-5">
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Título del informe *
                  </label>
                  <input
                    ref={reportTitleInputRef}
                    type="text"
                    value={reportTitle}
                    onChange={(e) => setReportTitle(e.target.value)}
                    placeholder="Ej: Comparativa Primaria Inglés — Benicarló 2026"
                    className="w-full px-3.5 py-2 rounded-xl border border-neutral-200 bg-white text-xs sm:text-sm text-neutral-900 focus:outline-none focus:border-indigo-600"
                  />
                </div>

                <div className="md:col-span-4">
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Candidato propuesto / recomendado
                  </label>
                  <select
                    value={reportRecommendedId}
                    onChange={(e) => setReportRecommendedId(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-neutral-200 bg-white text-xs sm:text-sm text-neutral-900 focus:outline-none focus:border-indigo-600 cursor-pointer"
                  >
                    <option value="">Sin decisión final todavía</option>
                    {selectedCandidates.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({matchScores[c.id] || 0}% encaje · {c.score} ★)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-3">
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Estado del informe
                  </label>
                  <select
                    value={reportStatus}
                    onChange={(e) => setReportStatus(e.target.value as ComparativeReport['status'])}
                    className="w-full px-3.5 py-2 rounded-xl border border-neutral-200 bg-white text-xs sm:text-sm text-neutral-900 focus:outline-none focus:border-indigo-600 cursor-pointer"
                  >
                    <option value="Borrador">Borrador</option>
                    <option value="En revisión de equipo">En revisión de equipo</option>
                    <option value="Compartido con equipo">Compartido con equipo</option>
                    <option value="Cerrado">Cerrado</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Conclusión y síntesis comparativa
                </label>
                <textarea
                  rows={3}
                  value={reportConclusion}
                  onChange={(e) => setReportConclusion(e.target.value)}
                  placeholder="Resume puntos fuertes de cada candidato, adecuación al carácter propio, disponibilidad y propuesta para el equipo..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 bg-white text-xs sm:text-sm text-neutral-900 focus:outline-none focus:border-indigo-600"
                />
              </div>

              {/* Notas del informe en edición */}
              <div className="bg-white rounded-xl border border-neutral-200 p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-neutral-800 flex items-center gap-1.5">
                    <MessageSquarePlus className="w-4 h-4 text-indigo-600" />
                    <span>Notas del informe ({draftNotes.length})</span>
                  </span>
                  <span className="text-2xs text-neutral-500">
                    Autor actual: <strong>{currentUserName}</strong>
                  </span>
                </div>

                {draftNotes.length > 0 && (
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {draftNotes.map((note) => (
                      <div
                        key={note.id}
                        className="p-2.5 rounded-xl bg-neutral-50 border border-neutral-200 flex items-start justify-between gap-3 text-xs"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-neutral-900">{note.authorName}</span>
                            {note.candidateName && (
                              <span className="px-2 py-0.5 rounded-lg bg-indigo-100 text-indigo-800 font-semibold text-2xs">
                                {note.candidateName}
                              </span>
                            )}
                            <span className="text-2xs text-neutral-400">
                              {new Date(note.createdAt).toLocaleString('es-ES', {
                                dateStyle: 'short',
                                timeStyle: 'short'
                              })}
                            </span>
                          </div>
                          <p className="text-neutral-700">{note.text}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveDraftNote(note.id)}
                          className="p-1 text-neutral-400 hover:text-rose-600 rounded cursor-pointer shrink-0"
                          title="Quitar nota"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    value={newNoteCandidateId}
                    onChange={(e) => setNewNoteCandidateId(e.target.value)}
                    className="sm:w-52 px-3 py-2 rounded-xl border border-neutral-200 bg-neutral-50 text-xs text-neutral-800 focus:outline-none focus:border-indigo-600 cursor-pointer"
                  >
                    <option value="">Nota general del equipo</option>
                    {selectedCandidates.map((c) => (
                      <option key={c.id} value={c.id}>
                        Sobre: {c.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={newNoteText}
                    onChange={(e) => setNewNoteText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddDraftNote();
                      }
                    }}
                    placeholder="Escribe una nota u observación para el equipo..."
                    className="flex-1 px-3.5 py-2 rounded-xl border border-neutral-200 bg-neutral-50 focus:bg-white text-xs text-neutral-900 focus:outline-none focus:border-indigo-600"
                  />
                  <button
                    type="button"
                    onClick={handleAddDraftNote}
                    className="px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Añadir nota</span>
                  </button>
                </div>
              </div>

              {/* Botones de acción del editor */}
              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
                {editingReportId && (
                  <button
                    type="button"
                    onClick={resetReportEditor}
                    className="px-4 py-2 rounded-xl bg-white hover:bg-neutral-100 border border-neutral-300 text-xs font-semibold text-neutral-700 cursor-pointer whitespace-nowrap"
                  >
                    Cancelar edición
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleOpenPrint}
                  className="px-4 py-2 rounded-xl bg-white hover:bg-neutral-100 border border-neutral-300 text-xs font-semibold text-neutral-800 cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5 text-brand-600" />
                  <span>Vista PDF con notas</span>
                </button>
                <button
                  type="button"
                  disabled={isSavingReport}
                  onClick={() => handleSaveReport(false)}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shadow-2xs"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{editingReportId ? 'Actualizar informe' : 'Guardar informe'}</span>
                </button>
                <button
                  type="button"
                  disabled={isSavingReport}
                  onClick={() => handleSaveReport(true)}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shadow-2xs"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Guardar y compartir en equipo</span>
                </button>
              </div>
            </div>

            {/* SUBMÓDULO B: REPOSITORIO DE INFORMES GUARDADOS Y COMPARTIDOS */}
            <div className="space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <h4 className="text-sm font-bold text-neutral-900">
                    Informes compartidos y archivados en equipo ({reports.length})
                  </h4>
                  <p className="text-xs text-neutral-500">
                    Consulta informes anteriores, añade nuevas notas colaborativas o vuelve a cargar sus candidatos en la matriz.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex rounded-xl border border-neutral-200 bg-neutral-50 p-1 text-xs">
                    {(
                      [
                        { id: 'todos', label: 'Todos' },
                        { id: 'compartidos', label: 'Compartidos en equipo' },
                        { id: 'borradores', label: 'Borradores' }
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setReportsFilter(f.id)}
                        className={`px-3 py-1 rounded-lg font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          reportsFilter === f.id
                            ? 'bg-indigo-600 text-white'
                            : 'text-neutral-600 hover:text-neutral-900'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={reportsSearch}
                      onChange={(e) => setReportsSearch(e.target.value)}
                      placeholder="Buscar informe..."
                      className="pl-8 pr-3 py-1.5 rounded-xl border border-neutral-200 bg-neutral-50 focus:bg-white text-xs text-neutral-900 focus:outline-none focus:border-indigo-600"
                    />
                  </div>
                </div>
              </div>

              {filteredReports.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-neutral-300 bg-neutral-50/70 p-8 text-center space-y-2">
                  <FileText className="w-8 h-8 text-indigo-400 mx-auto" />
                  <p className="text-sm font-semibold text-neutral-800">
                    {reports.length === 0
                      ? 'Aún no hay informes comparativos guardados'
                      : 'Ningún informe coincide con el filtro actual'}
                  </p>
                  <p className="text-xs text-neutral-500 max-w-md mx-auto">
                    Usa el formulario superior para redactar conclusiones sobre los candidatos seleccionados, añadir notas y compartirlas con tu equipo.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {filteredReports.map((rep) => {
                    const statusBadge =
                      rep.status === 'Compartido con equipo'
                        ? 'bg-indigo-100 text-indigo-800 border-indigo-200'
                        : rep.status === 'En revisión de equipo'
                        ? 'bg-amber-100 text-amber-800 border-amber-200'
                        : rep.status === 'Cerrado'
                        ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                        : 'bg-neutral-100 text-neutral-700 border-neutral-200';

                    return (
                      <article
                        key={rep.id}
                        className="rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5 space-y-3.5 flex flex-col justify-between shadow-2xs"
                      >
                        <div className="space-y-3">
                          {/* Card header */}
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap mb-1">
                                <span
                                  className={`px-2 py-0.5 rounded-lg text-2xs font-bold border ${statusBadge}`}
                                >
                                  {rep.status}
                                </span>
                                <span className="text-2xs text-neutral-400 inline-flex items-center gap-1">
                                  <Clock className="w-3 h-3" />
                                  {new Date(rep.updatedAt || rep.createdAt).toLocaleDateString('es-ES')}
                                </span>
                                <span className="text-2xs text-neutral-500">
                                  · Por <strong>{rep.createdBy}</strong>
                                </span>
                              </div>
                              <h5 className="text-sm sm:text-base font-bold text-neutral-950">
                                {rep.title}
                              </h5>
                              {rep.vacancyTitle && (
                                <p className="text-xs text-amber-800 font-medium mt-0.5">
                                  Vacante: {rep.vacancyTitle}
                                </p>
                              )}
                            </div>
                          </div>

                          {/* Candidatos & Recomendado */}
                          <div className="flex flex-wrap items-center gap-1.5">
                            {rep.candidateNames.map((cName, idx) => {
                              const isRec = rep.recommendedCandidateName === cName;
                              return (
                                <span
                                  key={`${rep.id}-cand-${idx}`}
                                  className={`px-2.5 py-1 rounded-lg text-2xs font-semibold border ${
                                    isRec
                                      ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                                      : 'bg-neutral-50 border-neutral-200 text-neutral-700'
                                  }`}
                                >
                                  {isRec ? `★ Recomendado: ${cName}` : cName}
                                </span>
                              );
                            })}
                          </div>

                          {/* Conclusión */}
                          {rep.conclusion && (
                            <p className="text-xs text-neutral-700 bg-neutral-50 rounded-xl p-3 border border-neutral-100 leading-relaxed">
                              {rep.conclusion}
                            </p>
                          )}

                          {/* Compartido con */}
                          {rep.sharedWith && rep.sharedWith.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5 text-2xs text-indigo-900">
                              <span className="font-bold">Compartido con:</span>
                              {rep.sharedWith.map((person) => (
                                <span
                                  key={person}
                                  className="px-2 py-0.5 rounded-lg bg-indigo-50 border border-indigo-200 font-medium"
                                >
                                  {person}
                                </span>
                              ))}
                            </div>
                          )}

                          {/* Notas guardadas + añadir nota inline */}
                          <div className="pt-2 border-t border-neutral-100 space-y-2">
                            <span className="text-xs font-bold text-neutral-800 block">
                              Notas del equipo ({rep.notes?.length || 0})
                            </span>

                            {rep.notes && rep.notes.length > 0 && (
                              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                                {rep.notes.map((n) => (
                                  <div
                                    key={n.id}
                                    className="p-2 rounded-xl bg-neutral-50 border border-neutral-200 text-2xs space-y-0.5"
                                  >
                                    <div className="flex items-center justify-between gap-2 text-neutral-500">
                                      <span className="font-bold text-neutral-800">{n.authorName}</span>
                                      <span>
                                        {new Date(n.createdAt).toLocaleDateString('es-ES')}
                                      </span>
                                    </div>
                                    {n.candidateName && (
                                      <span className="inline-block px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 font-semibold text-2xs">
                                        {n.candidateName}
                                      </span>
                                    )}
                                    <p className="text-neutral-700">{n.text}</p>
                                  </div>
                                ))}
                              </div>
                            )}

                            <div className="flex flex-col sm:flex-row gap-1.5 pt-1">
                              <select
                                value={inlineCandidateByReportId[rep.id] || ''}
                                onChange={(e) =>
                                  setInlineCandidateByReportId((prev) => ({
                                    ...prev,
                                    [rep.id]: e.target.value
                                  }))
                                }
                                className="sm:w-36 px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-neutral-50 text-2xs text-neutral-800 focus:outline-none focus:border-indigo-600"
                              >
                                <option value="">Nota general</option>
                                {rep.candidateIds.map((cid, idx) => (
                                  <option key={cid} value={cid}>
                                    {rep.candidateNames[idx] || cid}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="text"
                                value={inlineNoteByReportId[rep.id] || ''}
                                onChange={(e) =>
                                  setInlineNoteByReportId((prev) => ({
                                    ...prev,
                                    [rep.id]: e.target.value
                                  }))
                                }
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleAddInlineNoteToReport(rep);
                                  }
                                }}
                                placeholder="Añadir nota rápida..."
                                className="flex-1 px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-neutral-50 focus:bg-white text-2xs text-neutral-900 focus:outline-none focus:border-indigo-600"
                              />
                              <button
                                type="button"
                                onClick={() => handleAddInlineNoteToReport(rep)}
                                className="px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200 text-2xs font-bold cursor-pointer whitespace-nowrap"
                              >
                                + Nota
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Acciones de tarjeta */}
                        <div className="pt-3 border-t border-neutral-100 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleLoadReportCandidates(rep)}
                              className="px-2.5 py-1.5 rounded-lg bg-brand-50 hover:bg-brand-100 text-brand-800 border border-brand-200 text-2xs font-semibold cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <FolderOpen className="w-3.5 h-3.5" />
                              <span>Cargar</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleEditSavedReport(rep)}
                              className="px-2.5 py-1.5 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-neutral-800 border border-neutral-200 text-2xs font-semibold cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Editar</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setShareTargetReport(rep);
                                setIsShareModalOpen(true);
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-2xs font-semibold cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <Share2 className="w-3.5 h-3.5" />
                              <span>Compartir</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handlePrintSavedReport(rep)}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-2xs font-semibold cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              <span>PDF</span>
                            </button>
                          </div>

                          {confirmDeleteReportId === rep.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleDeleteSavedReport(rep.id)}
                                className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-2xs font-bold cursor-pointer"
                              >
                                Confirmar
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteReportId(null)}
                                className="px-2 py-1 rounded-lg bg-neutral-100 text-neutral-700 text-2xs font-semibold cursor-pointer"
                              >
                                No
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteReportId(rep.id)}
                              className="p-1.5 rounded-lg text-neutral-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                              title="Eliminar informe"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* =====================================================================
          MODAL BUSCADOR PARA AÑADIR CANDIDATO
         ===================================================================== */}
      {isPickerOpen && (
        <div className="fixed inset-0 z-50 bg-neutral-950/70 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-neutral-200 space-y-4 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-neutral-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-brand-50 border border-brand-200 text-brand-700 flex items-center justify-center shrink-0">
                  <Layers className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-neutral-950">
                    Añadir aspirante a la comparativa
                  </h3>
                  <p className="text-xs text-neutral-500">
                    Disponibles {Math.max(0, sortedLiveCandidates.length - selectedCandidates.length)} aspirantes ({selectedCandidates.length}/4 en matriz)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsPickerOpen(false)}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 cursor-pointer"
                aria-label="Cerrar buscador"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                autoFocus
                value={pickerSearch}
                onChange={(e) => setPickerSearch(e.target.value)}
                placeholder="Buscar por nombre, perfil, especialidad o colegio..."
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-neutral-200 bg-neutral-50 focus:bg-white text-sm text-neutral-900 focus:outline-none focus:border-brand-600"
              />
            </div>

            <div className="max-h-72 overflow-y-auto divide-y divide-neutral-100 border border-neutral-200 rounded-xl">
              {filteredPoolToAdd.length === 0 ? (
                <div className="p-6 text-center text-xs text-neutral-500">
                  No se encontraron aspirantes disponibles con esa búsqueda.
                </div>
              ) : (
                filteredPoolToAdd.map((cand) => (
                  <button
                    key={cand.id}
                    type="button"
                    onClick={() => handleAddCandidate(cand.id)}
                    className="w-full text-left px-4 py-3 hover:bg-brand-50/70 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-neutral-900 truncate">
                        {cand.name}
                      </p>
                      <p className="text-xs text-neutral-500 truncate mt-0.5">
                        {cand.specialty} · {cand.colegioPreferente}
                      </p>
                    </div>
                    <span className="text-xs font-mono font-semibold text-brand-700 shrink-0 tabular-nums">
                      {cand.score} ★
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Vista Previa de Impresión / PDF */}
      <ComparePrintModal
        isOpen={isPrintModalOpen}
        onClose={() => {
          setIsPrintModalOpen(false);
          setPrintCandidatesOverride(null);
        }}
        candidates={printCandidatesOverride || selectedCandidates}
        referenceVacancy={referenceVacancy}
        matchScores={matchScores}
        activeReport={printReportContext}
        theme={theme}
      />

      {/* Compartir con Equipo de Selección */}
      <ShareCommitteeModal
        isOpen={isShareModalOpen}
        onClose={() => {
          setIsShareModalOpen(false);
          setShareTargetReport(null);
        }}
        candidates={selectedCandidates}
        report={shareTargetReport}
        vacancyTitle={
          referenceVacancy
            ? `${referenceVacancy.puestoVacante} (${referenceVacancy.nombreColegio})`
            : undefined
        }
        theme={theme}
        onShareConfirm={handleShareConfirm}
        onShareSuccess={(msg) => showToast(msg)}
      />
    </div>
  );
};
