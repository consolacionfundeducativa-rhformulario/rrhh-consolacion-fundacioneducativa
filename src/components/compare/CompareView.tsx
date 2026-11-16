import React, { useState, useMemo, useEffect } from 'react';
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
  Trash2
} from 'lucide-react';
import {
  ThemeConfig,
  Candidate,
  CandidateDetailed,
  VacancyItem,
  VacancyEtapa,
  CandidateStatus
} from '../../types';
import {
  CANDIDATES_POOL,
  CANDIDATE_COLOR_PALETTES,
  RADAR_COMPETENCIES,
  BAR_ASPECTS,
  CandidateCompareData
} from '../../data/compareMock';
import { INITIAL_VACANCIES } from '../../data/vacanciesMock';
import { getCandidateDetails } from '../../data/candidateDetailsMock';
import { autoHealCandidate, healBrokenSpanishText } from '../../services/canonicalCandidates';
import { ComparePrintModal } from './ComparePrintModal';
import { ShareCommitteeModal } from './ShareCommitteeModal';

interface CompareViewProps {
  theme: ThemeConfig;
  candidates?: Candidate[];
  candidateDetailedMap?: Record<string, CandidateDetailed>;
  vacancies?: VacancyItem[];
  onBackToPanel?: () => void;
  onOpenCandidateProfile?: (candidateId: string) => void;
}

type CompareModuleTab = 'all' | 'resumen' | 'competencias' | 'formacion' | 'disponibilidad';

const MODULE_TABS: {
  id: CompareModuleTab;
  label: string;
  desc: string;
  color: 'slate' | 'blue' | 'emerald' | 'purple' | 'amber';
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
  }
];

const TAB_STYLE_MAP: Record<
  'slate' | 'blue' | 'emerald' | 'purple' | 'amber',
  { active: string; idle: string; dot: string }
> = {
  slate: {
    active: 'bg-slate-900 text-white border-slate-900 shadow-2xs',
    idle: 'bg-white hover:bg-slate-50 text-slate-700 border-neutral-200',
    dot: 'bg-slate-500'
  },
  blue: {
    active: 'bg-blue-600 text-white border-blue-600 shadow-2xs',
    idle: 'bg-blue-50/60 hover:bg-blue-50 text-blue-900 border-blue-200',
    dot: 'bg-blue-600'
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
  }
};

const SLOT_THEME_CLASSES = [
  {
    headerBg: 'bg-blue-50/80 border-b border-blue-100',
    cardBorder: 'border-blue-200',
    badge: 'bg-blue-600 text-white',
    bar: 'bg-blue-600',
    text: 'text-blue-900'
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
  onOpenCandidateProfile
}) => {
  // Build unified pool: live candidates when loaded, fallback to sample pool
  const candidatesPool = useMemo<CandidateCompareData[]>(() => {
    if (liveCandidates && liveCandidates.length > 0) {
      return liveCandidates.map((cand) =>
        buildCompareDataFromCandidate(cand, candidateDetailedMap?.[cand.id])
      );
    }
    return CANDIDATES_POOL;
  }, [liveCandidates, candidateDetailedMap]);

  const vacanciesPool = useMemo<VacancyItem[]>(() => {
    if (liveVacancies && liveVacancies.length > 0) return liveVacancies;
    return INITIAL_VACANCIES;
  }, [liveVacancies]);

  // Selected candidates (up to 4)
  const [selectedCandidateIds, setSelectedCandidateIds] = useState<string[]>(() =>
    candidatesPool.slice(0, 2).map((c) => c.id)
  );

  // Sync default selection if live candidates load asynchronously
  useEffect(() => {
    setSelectedCandidateIds((prev) => {
      const valid = prev.filter((id) => candidatesPool.some((c) => c.id === id));
      if (valid.length >= 2) return valid;
      if (valid.length === 1 && candidatesPool.length >= 2) {
        const next = candidatesPool.find((c) => c.id !== valid[0]);
        return next ? [valid[0], next.id] : valid;
      }
      if (prev.length === 0) return prev;
      return candidatesPool.slice(0, 2).map((c) => c.id);
    });
  }, [candidatesPool]);

  const [selectedVacancyId, setSelectedVacancyId] = useState<string>(
    vacanciesPool[0]?.id || 'none'
  );
  const [activeModule, setActiveModule] = useState<CompareModuleTab>('all');

  // Picker modal & modals state
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);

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
      .map((id) => candidatesPool.find((c) => c.id === id))
      .filter((c): c is CandidateCompareData => c !== undefined);
  }, [selectedCandidateIds, candidatesPool]);

  const referenceVacancy = useMemo(() => {
    if (selectedVacancyId === 'none') return null;
    return vacanciesPool.find((v) => v.id === selectedVacancyId) || null;
  }, [selectedVacancyId, vacanciesPool]);

  const matchScores = useMemo(() => {
    const scores: Record<string, number> = {};
    selectedCandidates.forEach((cand) => {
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
  }, [selectedCandidates, referenceVacancy]);

  // Identify highest match candidate when 2+ selected
  const topCandidateId = useMemo(() => {
    if (selectedCandidates.length < 2) return null;
    return [...selectedCandidates].sort(
      (a, b) => (matchScores[b.id] || 0) - (matchScores[a.id] || 0) || b.score - a.score
    )[0]?.id;
  }, [selectedCandidates, matchScores]);

  const filteredPoolToAdd = useMemo(() => {
    const q = pickerSearch
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    return candidatesPool
      .filter((c) => !selectedCandidateIds.includes(c.id))
      .filter((c) => {
        if (!q) return true;
        const text = `${c.name} ${c.specialty} ${c.colegioPreferente} ${c.refId}`
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '');
        return text.includes(q);
      })
      .slice(0, 30);
  }, [candidatesPool, selectedCandidateIds, pickerSearch]);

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
      showToast('Selecciona al menos 2 candidatos para imprimir o exportar PDF.');
      return;
    }
    setIsPrintModalOpen(true);
  };

  const handleOpenShare = () => {
    if (selectedCandidates.length < 2) {
      showToast('Selecciona al menos 2 candidatos para compartir con el comité.');
      return;
    }
    setIsShareModalOpen(true);
  };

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
          <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center shrink-0">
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
            </div>
            <p className="text-sm text-neutral-600 mt-0.5">
              Contrasta encaje con la vacante, competencias pedagógicas, titulación y colegios de interés en un vistazo.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap shrink-0">
          <button
            type="button"
            onClick={handleOpenShare}
            className="px-4 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200 text-xs sm:text-sm font-semibold transition-colors cursor-pointer inline-flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <Share2 className="w-4 h-4 text-indigo-600" />
            <span>Compartir con comité</span>
          </button>

          <button
            type="button"
            onClick={handleOpenPrint}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer inline-flex items-center gap-2 shadow-2xs whitespace-nowrap shrink-0"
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
              className="flex-1 max-w-xl px-3.5 py-2 rounded-xl border border-neutral-200 bg-neutral-50/70 focus:bg-white text-xs sm:text-sm font-medium text-neutral-900 focus:outline-none focus:border-blue-600 cursor-pointer"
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
                  className="min-h-[124px] rounded-2xl border border-dashed border-neutral-300 bg-neutral-50/60 hover:bg-blue-50/50 hover:border-blue-400 transition-colors p-4 flex flex-col items-center justify-center gap-2 text-center cursor-pointer group"
                >
                  <div className="w-9 h-9 rounded-xl bg-white border border-neutral-200 group-hover:border-blue-300 text-neutral-500 group-hover:text-blue-600 flex items-center justify-center transition-colors">
                    <Plus className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-neutral-800 group-hover:text-blue-900">
                      Añadir Candidato {letter}
                    </p>
                    <p className="text-[11px] text-neutral-500 mt-0.5">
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
                className={`rounded-2xl border ${slotStyle.cardBorder} bg-white overflow-hidden flex flex-col justify-between transition-all`}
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
      {selectedCandidates.length > 0 && (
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
                    className={`px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold transition-all cursor-pointer inline-flex items-center gap-2 whitespace-nowrap shrink-0 ${
                      isActive ? styles.active : styles.idle
                    }`}
                  >
                    {!isActive && <span className={`w-2 h-2 rounded-full ${styles.dot}`} />}
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <span className="text-xs text-neutral-500 hidden xl:inline">
              {MODULE_TABS.find((t) => t.id === activeModule)?.desc}
            </span>
          </div>
        </div>
      )}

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
            {candidatesPool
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
          <div className="px-5 py-4 bg-blue-50/70 border-b border-blue-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                <Award className="w-4.5 h-4.5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-blue-950">
                  1. Encaje con la Vacante y Valoración Global
                </h3>
                <p className="text-xs text-blue-800">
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
                    isTop ? 'border-blue-400 bg-blue-50/30' : 'border-neutral-200 bg-white'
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
                        className={`h-full rounded-full transition-all duration-500 ${slotStyle.bar}`}
                        style={{ width: `${mScore}%` }}
                      />
                    </div>
                  </div>

                  {/* Resumen numérico rápido */}
                  <div className="pt-2.5 border-t border-neutral-100 grid grid-cols-3 gap-2 text-center">
                    <div>
                      <span className="text-[11px] text-neutral-500 block">Baremo</span>
                      <span className="text-xs font-bold text-neutral-900 tabular-nums">
                        {cand.score} / 5
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] text-neutral-500 block">Experiencia</span>
                      <span className="text-xs font-bold text-neutral-900 tabular-nums">
                        {cand.experienceYears} años
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] text-neutral-500 block">DECA</span>
                      <span className={`text-xs font-bold ${cand.deca ? 'text-emerald-700' : 'text-neutral-400'}`}>
                        {cand.deca ? 'Sí' : 'No'}
                      </span>
                    </div>
                  </div>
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
                      className="transition-all duration-300"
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
                                className={`h-full rounded-full transition-all duration-500 ${slotStyle.bar}`}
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
                          <span className={`w-5 h-5 rounded-md text-[11px] font-bold flex items-center justify-center shrink-0 ${slotStyle.badge}`}>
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
                          <span className={`w-5 h-5 rounded-md text-[11px] font-bold flex items-center justify-center shrink-0 ${slotStyle.badge}`}>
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
                    Ficha del aspirante
                  </td>
                  {selectedCandidates.map((cand) => (
                    <td key={cand.id} className="py-3.5 px-5 border-l border-neutral-100">
                      <button
                        type="button"
                        onClick={() => onOpenCandidateProfile && onOpenCandidateProfile(cand.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-xs font-semibold text-blue-800 transition-colors cursor-pointer whitespace-nowrap"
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
          MODAL BUSCADOR PARA AÑADIR CANDIDATO
         ===================================================================== */}
      {isPickerOpen && (
        <div className="fixed inset-0 z-50 bg-neutral-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-neutral-200 space-y-4 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-neutral-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center shrink-0">
                  <Layers className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-neutral-950">
                    Añadir aspirante a la comparativa
                  </h3>
                  <p className="text-xs text-neutral-500">
                    Disponibles {candidatesPool.length - selectedCandidates.length} aspirantes ({selectedCandidates.length}/4 en matriz)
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
                placeholder="Buscar por nombre, especialidad o colegio..."
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-neutral-200 bg-neutral-50 focus:bg-white text-sm text-neutral-900 focus:outline-none focus:border-blue-600"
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
                    className="w-full text-left px-4 py-3 hover:bg-blue-50/70 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-neutral-900 truncate">
                        {cand.name}
                      </p>
                      <p className="text-xs text-neutral-500 truncate mt-0.5">
                        {cand.specialty} · {cand.colegioPreferente}
                      </p>
                    </div>
                    <span className="text-xs font-mono font-semibold text-blue-700 shrink-0 tabular-nums">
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
        onClose={() => setIsPrintModalOpen(false)}
        candidates={selectedCandidates}
        referenceVacancy={referenceVacancy}
        matchScores={matchScores}
        theme={theme}
      />

      {/* Compartir con Comité de Selección */}
      <ShareCommitteeModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        candidates={selectedCandidates}
        theme={theme}
        onShareSuccess={(msg) => showToast(msg)}
      />
    </div>
  );
};
