import React, { useState, useMemo, useEffect } from 'react';
import {
  FileSpreadsheet,
  FileText,
  Star,
  Printer,
  Mail,
  Download,
  Search,
  Filter,
  Bookmark,
  BookmarkCheck,
  CheckCircle,
  Users,
  Briefcase,
  PieChart as PieIcon,
  BarChart3,
  TrendingUp,
  Sparkles,
  ShieldCheck,
  CheckSquare,
  Square,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Eye,
  ArrowUpRight,
  X,
  Plus,
  Building,
  GraduationCap,
  Award,
  Layers,
  Clock,
  Send,
  HelpCircle,
  SlidersHorizontal,
  Flame,
  Edit2,
  Trash2,
  Check,
  MapPin,
  BookOpen,
  Languages,
  Activity
} from 'lucide-react';
import { ThemeConfig, Candidate, VacancyItem, CandidateDetailed, ArchiveRecordCandidate, ArchiveRecordVacancy } from '../../types';
import { ProcesosPorCursoReport } from './ProcesosPorCursoReport';
import {
  TAXONOMY_ZONAS,
  TAXONOMY_ETAPAS,
  getAllTaxonomyMaterias,
  getPerfilTaxonomyTags,
  TAXONOMY_IDIOMAS,
  TAXONOMY_ESTADOS,
  SAVED_FILTER_TEMPLATES,
  FUNNEL_STATS,
  VACANCY_MOTIVES_PIE,
  CandidateReportRow,
  VacancyReportRow,
  FilterTemplate,
  mapCandidateToReportRow,
  mapVacancyToReportRow,
  schoolBelongsToZona
} from '../../data/reportsMock';
import { SchoolRecord } from '../../data/settingsMock';
import { getSchoolsSettings } from '../../utils/fundacionStorage';
import { matchesTargetSchoolDirectly } from '../../utils/vacancyMatching';
import { getCandidateDetails } from '../../data/candidateDetailsMock';
import { autoHealCandidate } from '../../services/canonicalCandidates';
import {
  buildArchivedByCandidateIdMap,
  isCandidateVisibleInCourse,
} from '../../utils/candidateCourseFilter';
import { parseCandidateRegistrationMs } from '../../utils/candidateDateSort';
import { matchesMultilingualQuery } from '../../utils/multilingualMatch';
import { CandidatePrintModal } from '../candidates/CandidatePrintModal';
import { PrintPreviewModal } from './PrintPreviewModal';
import { ScheduledReportModal } from './ScheduledReportModal';
import { CustomHorizontalPrintModal } from './CustomHorizontalPrintModal';
import { CustomHorizontalVacanciesPrintModal } from './CustomHorizontalVacanciesPrintModal';

interface ReportsViewProps {
  theme: ThemeConfig;
  onBackToPanel?: () => void;
  onOpenCandidateProfile?: (candidateId: string) => void;
  candidates?: Candidate[];
  candidateDetailedMap?: Record<string, CandidateDetailed>;
  vacancies?: VacancyItem[];
  archivedCandidates?: ArchiveRecordCandidate[];
  archivedVacancies?: ArchiveRecordVacancy[];
  /** Toda la base de candidatos (para el informe de procesos por curso). */
  allDatabaseCandidates?: Candidate[];
  academicYear?: string;
  onEnsureAllCandidateDetails?: () => Promise<Record<string, CandidateDetailed>>;
  onEnsureCandidateDetail?: (candidateId: string) => Promise<CandidateDetailed | null | undefined>;
  isLoadingAllDetails?: boolean;
}

type MainMode = 'candidatos' | 'vacantes' | 'analitica' | 'procesos';
type FilterCategoryTab = 'all' | 'zona' | 'etapa' | 'materia' | 'perfil' | 'idioma' | 'estado';

const FILTER_DISPLAY_LABELS: Record<string, string> = {
  'zona-levante': 'Levante · Castellón',
  'zona-murcia': 'Murcia · Caravaca / Espinardo',
  'zona-centro': 'Zona Centro · Madrid / Toledo',
  'zona-sede': 'SEDE Fundación Educativa',
  'zona-zaragoza': 'Zaragoza',
  'zona-menorca': 'Menorca',
  'zona-tarragona': 'Tarragona · Reus / Tortosa',
  'zona-sin-sede': 'Sin sede seleccionada',
  CFGM: 'Grado Medio (Tortosa)',
  FP: 'Formación Prof. (Reus)',
  'asig-infantil-primaria': 'Infantil y Primaria',
  'asig-matematicas': 'Matemáticas',
  'asig-lengua': 'Lengua Castellana y Lit.',
  'asig-fisica-quimica': 'Física y Química',
  'asig-biologia-geologia': 'Biología y Geología',
  'asig-ingles': 'Inglés',
  'asig-frances': 'Francés',
  'asig-valenciano-catalan': 'Valenciano / Catalán',
  'asig-geografia-historia': 'Geografía e Historia',
  'asig-filosofia': 'Filosofía y Valores',
  'asig-religion': 'Religión Católica',
  'asig-ed-fisica': 'Educación Física',
  'asig-plastica': 'Plástica y Dibujo',
  'asig-musica': 'Música y Artes Escénicas',
  'asig-tecnologia': 'Tecnología y Robótica',
  'asig-economia': 'Economía y Empresa',
  'asig-orientacion': 'Orientación y PT / AL',
  'asig-clasicas': 'Latín y Clásicas',
  'asig-fp': 'Formación Prof. y Ciclos',
  'asig-pas': 'Admin. y Servicios (PAS)',
  CAP_VAL: 'Valenciano / Catalán',
};

const getFilterLabel = (id: string, fallback: string) => FILTER_DISPLAY_LABELS[id] || fallback;

export const ReportsView: React.FC<ReportsViewProps> = ({
  theme,
  onBackToPanel,
  onOpenCandidateProfile,
  candidates = [],
  candidateDetailedMap = {},
  vacancies = [],
  archivedCandidates = [],
  archivedVacancies = [],
  allDatabaseCandidates,
  academicYear = '2026/27',
  onEnsureAllCandidateDetails,
  onEnsureCandidateDetail,
  isLoadingAllDetails = false,
}) => {
  // Main Mode: [Listados de Candidatos] | [Listados de Vacantes] | [Informes Gráficos y Analítica]
  const [activeMode, setActiveMode] = useState<MainMode>('candidatos');

  // Search Query
  const [searchQuery, setSearchQuery] = useState('');

  // Taxonomies & School Filter State
  const [selectedZonas, setSelectedZonas] = useState<string[]>([]);
  const [selectedColegioId, setSelectedColegioId] = useState<string>('');
  const [selectedEtapas, setSelectedEtapas] = useState<string[]>([]);
  const [selectedMaterias, setSelectedMaterias] = useState<string[]>([]);
  const [selectedPerfiles, setSelectedPerfiles] = useState<string[]>([]);
  const [selectedEstados, setSelectedEstados] = useState<string[]>([]);
  const [selectedIdiomas, setSelectedIdiomas] = useState<string[]>([]);
  const [onlyDeca, setOnlyDeca] = useState<boolean>(false);

  const [schools, setSchools] = useState<SchoolRecord[]>(() =>
    [...getSchoolsSettings()].sort((a, b) =>
      (a.codigo || '').localeCompare(b.codigo || '', undefined, { numeric: true })
    )
  );
  const [dropdownsVersion, setDropdownsVersion] = useState(0);

  useEffect(() => {
    if (onEnsureAllCandidateDetails) {
      void onEnsureAllCandidateDetails();
    }
  }, [onEnsureAllCandidateDetails]);

  useEffect(() => {
    const syncSchools = () => {
      setSchools(
        [...getSchoolsSettings()].sort((a, b) =>
          (a.codigo || '').localeCompare(b.codigo || '', undefined, { numeric: true })
        )
      );
    };
    const syncDropdowns = () => setDropdownsVersion((v) => v + 1);
    window.addEventListener('schools_settings_changed', syncSchools);
    window.addEventListener('dropdowns_settings_changed', syncDropdowns);
    return () => {
      window.removeEventListener('schools_settings_changed', syncSchools);
      window.removeEventListener('dropdowns_settings_changed', syncDropdowns);
    };
  }, []);

  const taxonomyMaterias = useMemo(
    () => getAllTaxonomyMaterias(),
    [dropdownsVersion]
  );

  const taxonomyPerfiles = useMemo(
    () => getPerfilTaxonomyTags(),
    [dropdownsVersion]
  );

  const selectedSchool = useMemo(
    () => schools.find((s) => s.id === selectedColegioId) || null,
    [schools, selectedColegioId]
  );

  // Pagination for 4,000+ records
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(25);

  // Selection for Batch Actions
  const [selectedCandidateIds, setSelectedCandidateIds] = useState<string[]>([]);
  const [selectedVacancyIds, setSelectedVacancyIds] = useState<string[]>([]);

  // Modals State
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [printModalMode, setPrintModalMode] = useState<'candidatos' | 'vacantes' | 'dossier_individual' | 'dossier_comparativo'>('candidatos');
  const [singleCandidateForDossier, setSingleCandidateForDossier] = useState<CandidateReportRow | null>(null);
  const [dossierCandidateDetailed, setDossierCandidateDetailed] = useState<CandidateDetailed | null>(null);
  const [isHorizontalPrintOpen, setIsHorizontalPrintOpen] = useState(false);
  const [isHorizontalVacanciesPrintOpen, setIsHorizontalVacanciesPrintOpen] = useState(false);

  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [isSaveTemplateModalOpen, setIsSaveTemplateModalOpen] = useState(false);
  const [newTemplateName, setNewTemplateName] = useState('');

  // Saved templates list
  const [savedTemplates, setSavedTemplates] = useState<FilterTemplate[]>(SAVED_FILTER_TEMPLATES);
  const [activeTemplateId, setActiveTemplateId] = useState<string | null>(null);
  const [isFiltersExpanded, setIsFiltersExpanded] = useState(true);
  const [activeFilterTab, setActiveFilterTab] = useState<FilterCategoryTab>('all');

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [deletedCandidateIds, setDeletedCandidateIds] = useState<Set<string>>(new Set());
  const [deletedVacancyIds, setDeletedVacancyIds] = useState<Set<string>>(new Set());

  const deferredSearchQuery = React.useDeferredValue(searchQuery);

  const archivedByCandidateIdMap = useMemo(
    () => buildArchivedByCandidateIdMap(archivedCandidates),
    [archivedCandidates]
  );

  // Compute full candidate & vacancy rows with memoization (excluding archived & next-course Bolsa candidates)
  const candidatesData = useMemo<CandidateReportRow[]>(() => {
    if (!candidates || candidates.length === 0) return [];
    const rows = candidates
      .filter(
        (c) =>
          !deletedCandidateIds.has(c.id) &&
          isCandidateVisibleInCourse(
            c,
            candidateDetailedMap?.[c.id],
            academicYear,
            archivedCandidates,
            archivedByCandidateIdMap
          )
      )
      .map((c) => mapCandidateToReportRow(c, candidateDetailedMap?.[c.id]));

    rows.sort((a, b) => {
      const aMs = parseCandidateRegistrationMs(a.registeredAt || a.fechaInscripcion);
      const bMs = parseCandidateRegistrationMs(b.registeredAt || b.fechaInscripcion);
      if (aMs === -1 && bMs === -1) return 0;
      if (aMs === -1) return 1;
      if (bMs === -1) return -1;
      return bMs - aMs;
    });

    return rows;
  }, [candidates, candidateDetailedMap, deletedCandidateIds, dropdownsVersion, academicYear, archivedCandidates, archivedByCandidateIdMap]);

  const vacanciesData = useMemo<VacancyReportRow[]>(() => {
    if (!vacancies || vacancies.length === 0) return [];
    return vacancies
      .filter((v) => !deletedVacancyIds.has(v.id))
      .map(mapVacancyToReportRow);
  }, [vacancies, deletedVacancyIds, dropdownsVersion]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedZonas, selectedColegioId, selectedEtapas, selectedMaterias, selectedPerfiles, selectedEstados, selectedIdiomas, onlyDeca, activeMode]);

  const handleDeleteCandidate = (id: string) => {
    setDeletedCandidateIds((prev) => new Set(prev).add(id));
    setSelectedCandidateIds((prev) => prev.filter((x) => x !== id));
    showToast('Aspirante eliminado correctamente del listado.');
  };

  const handleEditCandidate = (cand: CandidateReportRow) => {
    showToast(`Abriendo edición para el aspirante: ${cand.nombre}`);
    if (onOpenCandidateProfile) {
      onOpenCandidateProfile(cand.id);
    }
  };

  const handleDeleteVacancy = (id: string) => {
    setDeletedVacancyIds((prev) => new Set(prev).add(id));
    showToast('Convocatoria de vacante eliminada correctamente del listado.');
  };

  const handleEditVacancy = (vac: VacancyReportRow) => {
    showToast(`Abriendo edición para la convocatoria: ${vac.codigo} - ${vac.puesto}`);
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3800);
  };

  // Toggle taxonomy tag
  const toggleTaxonomy = (
    type: 'zona' | 'etapa' | 'materia' | 'perfil' | 'estado' | 'idioma',
    id: string
  ) => {
    setActiveTemplateId(null);
    if (type === 'zona') {
      setSelectedZonas((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    } else if (type === 'etapa') {
      setSelectedEtapas((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    } else if (type === 'materia') {
      setSelectedMaterias((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    } else if (type === 'perfil') {
      setSelectedPerfiles((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    } else if (type === 'estado') {
      setSelectedEstados((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    } else if (type === 'idioma') {
      setSelectedIdiomas((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    }
  };

  const handleApplyTemplate = (tmpl: FilterTemplate) => {
    setActiveTemplateId(tmpl.id);
    setSelectedEtapas(tmpl.filters.etapas);
    setSelectedZonas(tmpl.filters.zonas);
    setSelectedColegioId(tmpl.filters.colegioId || '');
    setSelectedMaterias(tmpl.filters.materias);
    setSelectedPerfiles(tmpl.filters.perfiles || []);
    setSelectedEstados(tmpl.filters.estados);
    setSelectedIdiomas(tmpl.filters.idiomas);
    setOnlyDeca(Boolean(tmpl.filters.onlyDeca));
    showToast(`Plantilla aplicada: "${tmpl.name}"`);
  };

  const handleSaveCurrentAsTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTemplateName.trim()) return;

    const newTmpl: FilterTemplate = {
      id: `tmpl-${Date.now()}`,
      name: newTemplateName.trim(),
      description: 'Plantilla personalizada guardada por el usuario',
      filters: {
        etapas: selectedEtapas,
        zonas: selectedZonas,
        colegioId: selectedColegioId || undefined,
        materias: selectedMaterias,
        perfiles: selectedPerfiles,
        estados: selectedEstados,
        idiomas: selectedIdiomas,
        onlyDeca,
      }
    };

    setSavedTemplates([newTmpl, ...savedTemplates]);
    setActiveTemplateId(newTmpl.id);
    setIsSaveTemplateModalOpen(false);
    setNewTemplateName('');
    showToast(`Nueva plantilla "${newTmpl.name}" guardada con éxito.`);
  };

  const handleResetFilters = () => {
    setSelectedZonas([]);
    setSelectedColegioId('');
    setSelectedEtapas([]);
    setSelectedMaterias([]);
    setSelectedPerfiles([]);
    setSelectedEstados([]);
    setSelectedIdiomas([]);
    setOnlyDeca(false);
    setSearchQuery('');
    setActiveTemplateId(null);
    showToast('Filtros restablecidos.');
  };

  // Filter Candidates (and prioritize displaying campuses matching the active zone filter)
  const filteredCandidates = useMemo(() => {
    const qRaw = deferredSearchQuery.trim();
    const zoneOnlyIds = selectedZonas.filter((z) => z !== 'zona-sin-sede');

    return candidatesData
      .filter((cand) => {
        const candidateSearchBlob = [
          cand.nombre,
          cand.dni,
          cand.refId,
          cand.asignatura,
          cand.titulacionPrincipal,
          cand.perfilesDisplay.join(' '),
          cand.colegioPreferente,
          cand.colegiosTodos.join(' '),
          cand.etapaLabel,
          cand.email,
        ]
          .filter(Boolean)
          .join(' ');
        const matchesSearch = !qRaw || matchesMultilingualQuery(candidateSearchBlob, qRaw);

        const matchesZona =
          selectedZonas.length === 0 || cand.zonaIds.some((z) => selectedZonas.includes(z));
        const matchesColegio =
          !selectedSchool ||
          cand.colegiosTodos.some((colText) => matchesTargetSchoolDirectly(colText, selectedSchool));
        const matchesEtapa =
          selectedEtapas.length === 0 || cand.etapas.some((e) => selectedEtapas.includes(e));
        const matchesMateria =
          selectedMaterias.length === 0 || cand.materiaKeys.some((m) => selectedMaterias.includes(m));
        const matchesPerfil =
          selectedPerfiles.length === 0 || cand.perfilKeys.some((p) => selectedPerfiles.includes(p));
        const matchesEstado =
          selectedEstados.length === 0 || selectedEstados.includes(cand.estado);
        const matchesIdioma =
          selectedIdiomas.length === 0 || cand.idiomaKeys.some((i) => selectedIdiomas.includes(i));
        const matchesDeca = !onlyDeca || cand.deca;

        return (
          matchesSearch &&
          matchesZona &&
          matchesColegio &&
          matchesEtapa &&
          matchesMateria &&
          matchesPerfil &&
          matchesEstado &&
          matchesIdioma &&
          matchesDeca
        );
      })
      .map((cand) => {
        if (selectedSchool && cand.colegiosTodos.length > 0) {
          const matchingSchools = cand.colegiosTodos.filter((s) =>
            matchesTargetSchoolDirectly(s, selectedSchool)
          );
          if (matchingSchools.length > 0) {
            const otherCount = cand.colegiosTodos.length - matchingSchools.length;
            const displayPref =
              otherCount > 0 ? `${matchingSchools[0]} (+${otherCount} más)` : matchingSchools[0];
            return {
              ...cand,
              colegioPreferente: displayPref,
              colegiosTodos: [
                ...matchingSchools,
                ...cand.colegiosTodos.filter((s) => !matchingSchools.includes(s)),
              ],
            };
          }
        }
        if (zoneOnlyIds.length > 0 && cand.colegiosTodos.length > 0) {
          const matchingSchools = cand.colegiosTodos.filter((s) =>
            zoneOnlyIds.some((z) => schoolBelongsToZona(s, z))
          );
          if (matchingSchools.length > 0) {
            const otherCount = cand.colegiosTodos.length - matchingSchools.length;
            const displayPref =
              matchingSchools.length > 1
                ? `${matchingSchools[0]} (+${matchingSchools.length - 1} en zona${otherCount > 0 ? `, +${otherCount} otras` : ''})`
                : otherCount > 0
                ? `${matchingSchools[0]} (+${otherCount} otras)`
                : matchingSchools[0];
            return {
              ...cand,
              colegioPreferente: displayPref,
              colegiosTodos: [
                ...matchingSchools,
                ...cand.colegiosTodos.filter((s) => !matchingSchools.includes(s)),
              ],
            };
          }
        }
        return cand;
      });
  }, [candidatesData, deferredSearchQuery, selectedZonas, selectedSchool, selectedEtapas, selectedMaterias, selectedPerfiles, selectedEstados, selectedIdiomas, onlyDeca]);

  // Pagination for candidates list
  const totalPages = Math.max(1, Math.ceil(filteredCandidates.length / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const pageStart = (safePage - 1) * pageSize;
  const pageEnd = Math.min(pageStart + pageSize, filteredCandidates.length);
  const paginatedCandidates = useMemo(
    () => filteredCandidates.slice(pageStart, pageEnd),
    [filteredCandidates, pageStart, pageEnd]
  );

  // Filter Vacancies
  const filteredVacancies = useMemo(() => {
    const qRaw = deferredSearchQuery.trim();
    return vacanciesData.filter((vac) => {
      const vacancySearchBlob = [
        vac.puesto,
        vac.codigo,
        vac.colegio,
        vac.asignatura,
        vac.subcategoriaPas || '',
        vac.perfilesDisplay.join(' '),
        vac.etapa,
        vac.motivoCobertura,
        vac.candidatoFinalista || '',
      ]
        .filter(Boolean)
        .join(' ');
      const matchesSearch = !qRaw || matchesMultilingualQuery(vacancySearchBlob, qRaw);

      const matchesZona =
        selectedZonas.length === 0 || vac.zonaIds.some((z) => selectedZonas.includes(z));
      const matchesColegio =
        !selectedSchool ||
        (Boolean(vac.schoolId) && vac.schoolId === selectedSchool.id) ||
        matchesTargetSchoolDirectly(vac.colegio, selectedSchool, vac.codigoColegio, vac.colegio);
      const matchesEtapa =
        selectedEtapas.length === 0 || selectedEtapas.includes(vac.etapa);
      const matchesMateria =
        selectedMaterias.length === 0 || vac.materiaKeys.some((m) => selectedMaterias.includes(m));
      const matchesPerfil =
        selectedPerfiles.length === 0 || vac.perfilKeys.some((p) => selectedPerfiles.includes(p));
      const matchesEstado =
        selectedEstados.length === 0 || selectedEstados.includes(vac.estadoCategoria);

      return matchesSearch && matchesZona && matchesColegio && matchesEtapa && matchesMateria && matchesPerfil && matchesEstado;
    });
  }, [vacanciesData, deferredSearchQuery, selectedZonas, selectedSchool, selectedEtapas, selectedMaterias, selectedPerfiles, selectedEstados]);

  // Batch Selection Handlers
  const handleToggleSelectAllCandidates = () => {
    if (selectedCandidateIds.length === filteredCandidates.length && filteredCandidates.length > 0) {
      setSelectedCandidateIds([]);
    } else {
      setSelectedCandidateIds(filteredCandidates.map((c) => c.id));
    }
  };

  const handleToggleSelectCandidate = (id: string) => {
    if (selectedCandidateIds.includes(id)) {
      setSelectedCandidateIds(selectedCandidateIds.filter((x) => x !== id));
    } else {
      setSelectedCandidateIds([...selectedCandidateIds, id]);
    }
  };

  // Export to real Excel-compatible UTF-8 BOM CSV
  const handleExportCsv = async () => {
    const escapeCsv = (val: string | number | boolean | undefined) => {
      const str = String(val ?? '').replace(/"/g, '""');
      return `"${str}"`;
    };

    if (activeMode === 'vacantes') {
      const headers = ['Código', 'Colegio', 'Etapa', 'Puesto Vacante', 'Motivo Cobertura', 'Plazas', 'Postulantes', 'Estado', 'Fecha'];
      const rows = filteredVacancies.map((v) =>
        [v.codigo, v.colegio, v.etapa, v.puesto, v.motivoCobertura, v.plazas, v.candidatosTotal, v.estado, v.fechaPublicacion]
          .map(escapeCsv)
          .join(';')
      );
      const csvContent = '\uFEFF' + [headers.map(escapeCsv).join(';'), ...rows].join('\r\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `listado_vacantes_${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(`Exportado Excel (.CSV) con ${filteredVacancies.length} vacantes filtradas.`);
    } else {
      let latestDetailedMap = candidateDetailedMap;
      if (onEnsureAllCandidateDetails && isLoadingAllDetails) {
        showToast('Preparando expedientes completos para la exportación...');
      }
      if (onEnsureAllCandidateDetails) {
        latestDetailedMap = await onEnsureAllCandidateDetails();
      }
      const hydratedRowMap = new Map(
        candidates
          .filter(
            (c) =>
              !deletedCandidateIds.has(c.id) &&
              isCandidateVisibleInCourse(
                c,
                latestDetailedMap?.[c.id] || candidateDetailedMap?.[c.id],
                academicYear,
                archivedCandidates,
                archivedByCandidateIdMap
              )
          )
          .map((c) => [c.id, mapCandidateToReportRow(c, latestDetailedMap?.[c.id] || candidateDetailedMap?.[c.id])])
      );

      const sourceList = (
        selectedCandidateIds.length > 0
          ? filteredCandidates.filter((c) => selectedCandidateIds.includes(c.id))
          : filteredCandidates
      ).map((row) => hydratedRowMap.get(row.id) || row);

      const headers = ['Ref', 'Nombre', 'DNI', 'Email', 'Teléfono', 'Etapas', 'Especialidad / Titulación', 'Sedes de Interés', 'Idiomas', 'DECA', 'Estado'];
      const rows = sourceList.map((c) =>
        [
          c.refId,
          c.nombre,
          c.dni,
          c.email,
          c.telefono,
          c.etapas.join(', '),
          c.titulacionPrincipal,
          c.colegiosTodos.join(' | ') || c.colegioPreferente,
          c.idiomas.join(', '),
          c.deca ? 'Sí' : 'No',
          c.estado,
        ]
          .map(escapeCsv)
          .join(';')
      );
      const csvContent = '\uFEFF' + [headers.map(escapeCsv).join(';'), ...rows].join('\r\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `listado_candidatos_${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(`Exportado Excel (.CSV) con ${sourceList.length.toLocaleString()} aspirantes filtrados.`);
    }
  };

  const resolveDetailedForCandidateId = async (candidateId: string): Promise<CandidateDetailed | null> => {
    const rawCand = candidates.find((c) => c.id === candidateId);
    if (!rawCand) return null;
    let baseDetailed: CandidateDetailed | undefined =
      candidateDetailedMap?.[rawCand.id] || rawCand.detailedData;
    if (!baseDetailed && onEnsureCandidateDetail) {
      baseDetailed = (await onEnsureCandidateDetail(rawCand.id)) || undefined;
    }
    const { healedDetailed } = autoHealCandidate(rawCand, baseDetailed || getCandidateDetails(rawCand));
    return healedDetailed;
  };

  // Print Open Handlers
  const handleOpenPrintListado = () => {
    setSingleCandidateForDossier(null);
    setPrintModalMode(activeMode === 'vacantes' ? 'vacantes' : 'candidatos');
    setIsPrintModalOpen(true);
  };

  const handleOpenCandidateDossier = async () => {
    if (selectedCandidateIds.length === 1) {
      const detailed = await resolveDetailedForCandidateId(selectedCandidateIds[0]);
      if (detailed) {
        setDossierCandidateDetailed(detailed);
        return;
      }
      const single = candidatesData.find((c) => c.id === selectedCandidateIds[0]) || null;
      setSingleCandidateForDossier(single);
      setPrintModalMode('dossier_individual');
    } else {
      setSingleCandidateForDossier(null);
      setPrintModalMode('dossier_comparativo');
    }
    setIsPrintModalOpen(true);
  };

  const handleOpenIndividualDossier = async (cand: CandidateReportRow) => {
    const detailed = await resolveDetailedForCandidateId(cand.id);
    if (detailed) {
      setDossierCandidateDetailed(detailed);
      return;
    }
    setSingleCandidateForDossier(cand);
    setPrintModalMode('dossier_individual');
    setIsPrintModalOpen(true);
  };

  const candidatesForPrint = singleCandidateForDossier
    ? [singleCandidateForDossier]
    : selectedCandidateIds.length > 0
    ? (() => {
        const inFiltered = filteredCandidates.filter((c) => selectedCandidateIds.includes(c.id));
        return inFiltered.length > 0
          ? inFiltered
          : candidatesData.filter((c) => selectedCandidateIds.includes(c.id));
      })()
    : filteredCandidates;

  const totalActiveFilterCount =
    selectedZonas.length +
    (selectedColegioId ? 1 : 0) +
    selectedEtapas.length +
    selectedMaterias.length +
    selectedPerfiles.length +
    selectedEstados.length +
    (activeMode !== 'vacantes' ? selectedIdiomas.length + (onlyDeca ? 1 : 0) : 0);

  // Live tabular counts per taxonomy option and school for current mode dataset
  const taxonomyCounts = useMemo(() => {
    const zonas: Record<string, number> = {};
    const etapas: Record<string, number> = {};
    const materias: Record<string, number> = {};
    const perfiles: Record<string, number> = {};
    const idiomas: Record<string, number> = {};
    const estados: Record<string, number> = {};
    const schoolCounts: Record<string, number> = {};
    let decaCount = 0;

    if (activeMode === 'vacantes') {
      for (const v of vacanciesData) {
        for (const z of v.zonaIds) zonas[z] = (zonas[z] || 0) + 1;
        etapas[v.etapa] = (etapas[v.etapa] || 0) + 1;
        for (const m of v.materiaKeys) materias[m] = (materias[m] || 0) + 1;
        for (const p of v.perfilKeys) perfiles[p] = (perfiles[p] || 0) + 1;
        estados[v.estadoCategoria] = (estados[v.estadoCategoria] || 0) + 1;
        for (const s of schools) {
          if (
            (v.schoolId && v.schoolId === s.id) ||
            matchesTargetSchoolDirectly(v.colegio, s, v.codigoColegio, v.colegio)
          ) {
            schoolCounts[s.id] = (schoolCounts[s.id] || 0) + 1;
          }
        }
      }
    } else {
      const schoolMatchCache = new Map<string, string[]>();
      for (const c of candidatesData) {
        for (const z of c.zonaIds) zonas[z] = (zonas[z] || 0) + 1;
        for (const e of c.etapas) etapas[e] = (etapas[e] || 0) + 1;
        for (const m of c.materiaKeys) materias[m] = (materias[m] || 0) + 1;
        for (const p of c.perfilKeys) perfiles[p] = (perfiles[p] || 0) + 1;
        for (const i of c.idiomaKeys) idiomas[i] = (idiomas[i] || 0) + 1;
        estados[c.estado] = (estados[c.estado] || 0) + 1;
        if (c.deca) decaCount += 1;
        if (c.colegiosTodos.length > 0) {
          const matchedSchoolIds = new Set<string>();
          for (const colText of c.colegiosTodos) {
            let cached = schoolMatchCache.get(colText);
            if (!cached) {
              cached = [];
              for (const s of schools) {
                if (matchesTargetSchoolDirectly(colText, s)) {
                  cached.push(s.id);
                }
              }
              schoolMatchCache.set(colText, cached);
            }
            for (const sId of cached) matchedSchoolIds.add(sId);
          }
          matchedSchoolIds.forEach((sId) => {
            schoolCounts[sId] = (schoolCounts[sId] || 0) + 1;
          });
        }
      }
    }

    return { zonas, etapas, materias, perfiles, idiomas, estados, schoolCounts, decaCount };
  }, [activeMode, candidatesData, vacanciesData, schools]);

  useEffect(() => {
    if (activeMode === 'vacantes' && activeFilterTab === 'idioma') {
      setActiveFilterTab('all');
    }
  }, [activeMode, activeFilterTab]);

  return (
    <div className="space-y-6">
      {/* =========================================================================
          1. BARRA SUPERIOR DE CONTROL Y NAVEGACIÓN DEL MÓDULO
         ========================================================================= */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-neutral-200 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Main Mode Tabs Switcher */}
          <div className="flex flex-wrap items-center gap-1.5 bg-neutral-100 p-1.5 rounded-xl border border-neutral-200/80">
            {(
              [
                { id: 'candidatos', label: 'Listados de Candidatos', icon: Users },
                { id: 'vacantes', label: 'Listados de Vacantes', icon: Briefcase },
                { id: 'analitica', label: 'Informes y Analítica', icon: BarChart3 },
                { id: 'procesos', label: 'Procesos por curso', icon: Briefcase }
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const isSelected = activeMode === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveMode(tab.id)}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-brand-600 text-white shadow-xs'
                      : 'text-neutral-700 hover:text-neutral-950 hover:bg-neutral-200/60'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Export Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Imprimir / Generar PDF */}
            <button
              onClick={handleOpenPrintListado}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition shadow-xs cursor-pointer active:scale-98 whitespace-nowrap shrink-0"
              title="Generar vista previa e imprimir o descargar en PDF"
            >
              <Printer className="w-3.5 h-3.5 shrink-0" />
              <span>Imprimir / PDF</span>
            </button>

            {/* Imprimir por Campos en Horizontal (Candidatos o Vacantes) */}
            {(activeMode === 'candidatos' || activeMode === 'vacantes') && (
              <button
                type="button"
                onClick={() => {
                  if (activeMode === 'candidatos') setIsHorizontalPrintOpen(true);
                  else setIsHorizontalVacanciesPrintOpen(true);
                }}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold transition shadow-xs cursor-pointer active:scale-98 whitespace-nowrap shrink-0"
                title={
                  activeMode === 'candidatos'
                    ? 'Seleccionar columnas e imprimir candidatos en horizontal (A4 Landscape)'
                    : 'Seleccionar columnas e imprimir listado de vacantes en horizontal (A4 Landscape)'
                }
              >
                <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {activeMode === 'candidatos'
                    ? 'Listado por Campos'
                    : 'Vacantes (Horizontal)'}
                </span>
              </button>
            )}

            {/* Exportar a Excel / CSV */}
            <button
              onClick={handleExportCsv}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition shadow-xs cursor-pointer active:scale-98 whitespace-nowrap shrink-0"
              title="Exportar datos a formato tabular compatible con Excel"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
              <span>Exportar Excel</span>
            </button>

            {/* Enviar Reporte por Email */}
            <button
              onClick={() => setIsScheduleModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-brand-50 hover:bg-brand-100 text-brand-800 border border-brand-200 text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0"
              title="Configurar envío periódico por correo a Dirección"
            >
              <Mail className="w-3.5 h-3.5 text-brand-700 shrink-0" />
              <span>Programar</span>
            </button>
          </div>
        </div>
      </div>

      {/* =========================================================================
          2. BUSCADOR, PLANTILLAS Y FILTROS DE ALTA VISIBILIDAD
         ========================================================================= */}
{activeMode !== 'procesos' && (
      <div className="bg-white rounded-2xl border border-neutral-200 shadow-xs overflow-hidden">
        {/* Cabecera superior de alto contraste */}
        <div className="px-5 py-4 bg-neutral-50/80 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-brand-600 text-white flex items-center justify-center shadow-xs shrink-0">
              <SlidersHorizontal className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h3 className="text-base font-bold text-neutral-900 tracking-tight">
                  Buscador y filtros
                </h3>
                <span aria-hidden="true" className="text-neutral-300 font-bold">·</span>
                <span className="text-sm font-semibold text-neutral-800 tabular-nums">
                  {activeMode === 'vacantes'
                    ? `${filteredVacancies.length.toLocaleString('es-ES')} de ${vacanciesData.length.toLocaleString('es-ES')} vacantes`
                    : `${filteredCandidates.length.toLocaleString('es-ES')} de ${candidatesData.length.toLocaleString('es-ES')} aspirantes (Curso ${academicYear})`}
                </span>
                {totalActiveFilterCount > 0 && (
                  <>
                    <span aria-hidden="true" className="text-neutral-300 font-bold">·</span>
                    <span className="text-xs font-bold text-brand-700 tabular-nums">
                      {totalActiveFilterCount} {totalActiveFilterCount === 1 ? 'filtro activo' : 'filtros activos'}
                    </span>
                  </>
                )}
                {isLoadingAllDetails && (
                  <>
                    <span aria-hidden="true" className="text-neutral-300 font-bold">·</span>
                    <span className="text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-lg">
                      Cargando expedientes detallados...
                    </span>
                  </>
                )}
              </div>
              <p className="text-xs sm:text-[13px] text-neutral-600 mt-0.5">
                {activeMode === 'vacantes'
                  ? 'Localiza vacantes por texto, colegio, zona colegial, etapa educativa, asignatura, perfil y PAS o estado.'
                  : 'Filtra aspirantes por colegio, zona, etapa educativa, asignatura, perfil y PAS, idiomas acreditados, DECA o estado.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {(totalActiveFilterCount > 0 || searchQuery.trim() !== '') && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-300 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
              >
                <X className="w-3.5 h-3.5 shrink-0" />
                <span>Limpiar todo</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsFiltersExpanded(!isFiltersExpanded)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-white hover:bg-neutral-100 text-neutral-800 border border-neutral-300 shadow-2xs transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
            >
              <Filter className="w-3.5 h-3.5 text-neutral-600 shrink-0" />
              <span>{isFiltersExpanded ? 'Ocultar panel de filtros' : 'Mostrar panel de filtros'}</span>
              {isFiltersExpanded ? <ChevronUp className="w-4 h-4 text-neutral-600 shrink-0" /> : <ChevronDown className="w-4 h-4 text-neutral-600 shrink-0" />}
            </button>
          </div>
        </div>

        {/* Fila principal de búsqueda, colegio desplegable, plantillas rápidas y guardado */}
        <div className="p-5 space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
            <div className="lg:col-span-4 relative flex items-center">
              <Search className="w-4 h-4 text-neutral-500 absolute left-3.5 pointer-events-none" />
              <input
                type="text"
                aria-label="Buscar aspirantes o vacantes"
                placeholder={
                  activeMode === 'vacantes'
                    ? 'Buscar por código, puesto, perfil, colegio, motivo...'
                    : 'Buscar por nombre, perfil, DNI, ref (#01/2026), etapa...'
                }
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full h-11 pl-10 pr-10 text-sm font-medium rounded-xl border border-neutral-300 hover:border-neutral-400 focus:outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/15 text-neutral-900 bg-white placeholder:text-neutral-500 transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 p-1 rounded-lg text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 cursor-pointer transition-colors"
                  title="Limpiar búsqueda"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Desplegable compacto de Colegio (sin ampliar el espacio vertical) */}
            <div className="lg:col-span-3 relative flex items-center">
              <Building
                className={`w-4 h-4 absolute left-3.5 pointer-events-none ${
                  selectedColegioId ? 'text-brand-700' : 'text-neutral-500'
                }`}
              />
              <select
                aria-label="Filtrar por colegio"
                value={selectedColegioId}
                onChange={(e) => {
                  setActiveTemplateId(null);
                  setSelectedColegioId(e.target.value);
                }}
                className={`w-full h-11 pl-9 pr-3 text-sm font-semibold rounded-xl border focus:outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/15 cursor-pointer transition-colors truncate ${
                  selectedColegioId
                    ? 'border-brand-500 bg-brand-50/50 text-brand-950'
                    : 'border-neutral-300 hover:border-neutral-400 bg-white text-neutral-800'
                }`}
              >
                <option value="">Todos los colegios ({schools.length})</option>
                {schools.map((s) => {
                  const count = taxonomyCounts.schoolCounts[s.id] || 0;
                  const shortName = s.nombre.replace(/^Colegio\s*/i, '').trim();
                  return (
                    <option key={s.id} value={s.id}>
                      [{s.codigo}] {shortName} ({s.ciudad}) · {count.toLocaleString('es-ES')}
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="lg:col-span-3">
              <select
                aria-label="Seleccionar plantilla rápida"
                value={activeTemplateId || ''}
                onChange={(e) => {
                  const found = savedTemplates.find((t) => t.id === e.target.value);
                  if (found) handleApplyTemplate(found);
                  else if (!e.target.value) setActiveTemplateId(null);
                }}
                className="w-full h-11 px-3.5 text-sm font-semibold rounded-xl border border-neutral-300 hover:border-neutral-400 focus:outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/15 bg-white text-neutral-800 cursor-pointer transition-colors"
              >
                <option value="">Plantillas rápidas de filtro...</option>
                {savedTemplates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <button
                type="button"
                onClick={() => setIsSaveTemplateModalOpen(true)}
                className="w-full h-11 flex items-center justify-center gap-2 px-4 rounded-xl border border-brand-700 bg-brand-600 hover:bg-brand-700 text-white text-xs sm:text-[13px] font-bold transition-colors shadow-2xs cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-1"
              >
                <Bookmark className="w-4 h-4 shrink-0" />
                <span>Guardar filtro</span>
              </button>
            </div>
          </div>

          {/* Resumen interactivo de filtros activos (siempre visible cuando hay criterios aplicados) */}
          {(totalActiveFilterCount > 0 || searchQuery.trim() !== '') && (
            <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-neutral-200/80">
              <span className="text-xs font-bold text-neutral-700 mr-1 whitespace-nowrap">
                Criterios activos:
              </span>
              {searchQuery.trim() !== '' && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-900 text-white text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
                >
                  <span>Texto: &ldquo;{searchQuery.trim()}&rdquo;</span>
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              {selectedSchool && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTemplateId(null);
                    setSelectedColegioId('');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-950 border border-sky-300 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
                >
                  <span>
                    Colegio: [{selectedSchool.codigo}] {selectedSchool.nombre} ({selectedSchool.ciudad})
                  </span>
                  <X className="w-3.5 h-3.5 text-sky-700" />
                </button>
              )}
              {selectedZonas.map((id) => {
                const item = TAXONOMY_ZONAS.find((z) => z.id === id);
                if (!item) return null;
                return (
                  <button
                    type="button"
                    key={`chip-z-${id}`}
                    onClick={() => toggleTaxonomy('zona', id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-50 hover:bg-brand-100 text-brand-900 border border-brand-300 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <span>Zona: {getFilterLabel(item.id, item.name)}</span>
                    <X className="w-3.5 h-3.5 text-brand-700" />
                  </button>
                );
              })}
              {selectedEtapas.map((id) => {
                const item = TAXONOMY_ETAPAS.find((e) => e.id === id);
                if (!item) return null;
                return (
                  <button
                    type="button"
                    key={`chip-e-${id}`}
                    onClick={() => toggleTaxonomy('etapa', id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-300 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <span>Etapa: {getFilterLabel(item.id, item.name)}</span>
                    <X className="w-3.5 h-3.5 text-indigo-700" />
                  </button>
                );
              })}
              {selectedMaterias.map((id) => {
                const item = taxonomyMaterias.find((m) => m.id === id);
                if (!item) return null;
                return (
                  <button
                    type="button"
                    key={`chip-m-${id}`}
                    onClick={() => toggleTaxonomy('materia', id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <span>Asignatura: {getFilterLabel(item.id, item.name)}</span>
                    <X className="w-3.5 h-3.5 text-amber-800" />
                  </button>
                );
              })}
              {selectedPerfiles.map((id) => {
                const item = taxonomyPerfiles.find((p) => p.id === id);
                if (!item) return null;
                return (
                  <button
                    type="button"
                    key={`chip-p-${id}`}
                    onClick={() => toggleTaxonomy('perfil', id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-50 hover:bg-cyan-100 text-cyan-950 border border-cyan-300 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <span>Perfil: {item.name}</span>
                    <X className="w-3.5 h-3.5 text-cyan-800" />
                  </button>
                );
              })}
              {activeMode !== 'vacantes' &&
                selectedIdiomas.map((id) => {
                  const item = TAXONOMY_IDIOMAS.find((i) => i.id === id);
                  if (!item) return null;
                  return (
                    <button
                      type="button"
                      key={`chip-i-${id}`}
                      onClick={() => toggleTaxonomy('idioma', id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-900 border border-teal-300 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
                    >
                      <span>Idioma: {getFilterLabel(item.id, item.name)}</span>
                      <X className="w-3.5 h-3.5 text-teal-700" />
                    </button>
                  );
                })}
              {activeMode !== 'vacantes' && onlyDeca && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTemplateId(null);
                    setOnlyDeca(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-900 border border-purple-300 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
                >
                  <span>Solo con DECA</span>
                  <X className="w-3.5 h-3.5 text-purple-700" />
                </button>
              )}
              {selectedEstados.map((id) => {
                const item = TAXONOMY_ESTADOS.find((s) => s.id === id);
                if (!item) return null;
                return (
                  <button
                    type="button"
                    key={`chip-s-${id}`}
                    onClick={() => toggleTaxonomy('estado', id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <span>Estado: {item.name}</span>
                    <X className="w-3.5 h-3.5 text-emerald-700" />
                  </button>
                );
              })}
            </div>
          )}

          {/* Panel expandido de categorías de filtro */}
          {isFiltersExpanded && (
            <div className="pt-4 border-t border-neutral-200 space-y-5">
              {/* Selector de enfoque rápido por categoría */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-neutral-100 border border-neutral-200">
                  {(
                    [
                      { id: 'all', label: 'Todas las categorías', count: totalActiveFilterCount },
                      { id: 'zona', label: 'Zonas y sedes', count: selectedZonas.length },
                      { id: 'etapa', label: 'Etapas', count: selectedEtapas.length },
                      { id: 'materia', label: 'Asignaturas y materias', count: selectedMaterias.length },
                      { id: 'perfil', label: 'Perfiles y PAS', count: selectedPerfiles.length },
                      ...(activeMode !== 'vacantes'
                        ? [{ id: 'idioma' as const, label: 'Idiomas y DECA', count: selectedIdiomas.length + (onlyDeca ? 1 : 0) }]
                        : []),
                      { id: 'estado', label: 'Estado', count: selectedEstados.length },
                    ] as Array<{ id: FilterCategoryTab; label: string; count: number }>
                  ).map((cat) => {
                    const isTabActive = activeFilterTab === cat.id;
                    return (
                      <button
                        type="button"
                        key={cat.id}
                        onClick={() => setActiveFilterTab(cat.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                          isTabActive
                            ? 'bg-white text-neutral-900 shadow-xs'
                            : 'text-neutral-600 hover:text-neutral-900 hover:bg-white/60'
                        }`}
                      >
                        <span>{cat.label}</span>
                        {cat.count > 0 && (
                          <span
                            className={`text-2xs font-bold tabular-nums ${
                              isTabActive ? 'text-brand-700' : 'text-brand-600'
                            }`}
                          >
                            ({cat.count})
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <span className="text-xs text-neutral-500 font-medium hidden sm:inline">
                  Haz clic en cualquier opción para combinar filtros al instante
                </span>
              </div>

              <div className="divide-y divide-neutral-200/80">
                {/* 1. Zonas y sedes */}
                {(activeFilterTab === 'all' || activeFilterTab === 'zona') && (
                  <div className="py-4 first:pt-1 last:pb-1 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-brand-600 shrink-0" />
                        <span className="text-[13px] font-bold text-neutral-900">
                          Zonas y sedes
                        </span>
                        {selectedZonas.length > 0 && (
                          <span className="text-xs font-semibold text-brand-700 tabular-nums">
                            · {selectedZonas.length} {selectedZonas.length === 1 ? 'seleccionada' : 'seleccionadas'}
                          </span>
                        )}
                      </div>
                      {selectedZonas.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTemplateId(null);
                            setSelectedZonas([]);
                          }}
                          className="text-xs text-brand-700 hover:text-brand-900 hover:underline font-semibold cursor-pointer whitespace-nowrap"
                        >
                          Limpiar zonas
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                      {TAXONOMY_ZONAS.map((tag) => {
                        const active = selectedZonas.includes(tag.id);
                        const count = taxonomyCounts.zonas[tag.id] || 0;
                        const label = getFilterLabel(tag.id, tag.name);
                        return (
                          <button
                            type="button"
                            key={tag.id}
                            title={tag.name}
                            onClick={() => toggleTaxonomy('zona', tag.id)}
                            className={`min-h-[40px] px-3 py-2 rounded-xl border text-[13px] transition cursor-pointer flex items-center justify-between gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 ${
                              active
                                ? 'bg-brand-600 border-brand-700 text-white font-semibold shadow-xs'
                                : `bg-white border-neutral-300 text-neutral-800 hover:border-brand-500 hover:bg-brand-50/40 font-medium ${
                                    count === 0 ? 'opacity-60' : ''
                                  }`
                            }`}
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              {active && <Check className="w-4 h-4 shrink-0 text-white" />}
                              <span className="truncate">{label}</span>
                            </span>
                            <span
                              className={`text-xs font-semibold tabular-nums shrink-0 ${
                                active ? 'text-brand-100' : 'text-neutral-500'
                              }`}
                            >
                              {count.toLocaleString('es-ES')}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 2. Etapas educativas */}
                {(activeFilterTab === 'all' || activeFilterTab === 'etapa') && (
                  <div className="py-4 first:pt-1 last:pb-1 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <GraduationCap className="w-4 h-4 text-indigo-600 shrink-0" />
                        <span className="text-[13px] font-bold text-neutral-900">
                          Etapas educativas
                        </span>
                        {selectedEtapas.length > 0 && (
                          <span className="text-xs font-semibold text-indigo-700 tabular-nums">
                            · {selectedEtapas.length} {selectedEtapas.length === 1 ? 'seleccionada' : 'seleccionadas'}
                          </span>
                        )}
                      </div>
                      {selectedEtapas.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTemplateId(null);
                            setSelectedEtapas([]);
                          }}
                          className="text-xs text-indigo-700 hover:text-indigo-900 hover:underline font-semibold cursor-pointer whitespace-nowrap"
                        >
                          Limpiar etapas
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                      {TAXONOMY_ETAPAS.map((tag) => {
                        const active = selectedEtapas.includes(tag.id);
                        const count = taxonomyCounts.etapas[tag.id] || 0;
                        const label = getFilterLabel(tag.id, tag.name);
                        return (
                          <button
                            type="button"
                            key={tag.id}
                            title={tag.name}
                            onClick={() => toggleTaxonomy('etapa', tag.id)}
                            className={`min-h-[40px] px-3 py-2 rounded-xl border text-[13px] transition cursor-pointer flex items-center justify-between gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 ${
                              active
                                ? 'bg-indigo-600 border-indigo-700 text-white font-semibold shadow-xs'
                                : `bg-white border-neutral-300 text-neutral-800 hover:border-indigo-500 hover:bg-indigo-50/40 font-medium ${
                                    count === 0 ? 'opacity-60' : ''
                                  }`
                            }`}
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              {active && <Check className="w-4 h-4 shrink-0 text-white" />}
                              <span className="truncate">{label}</span>
                            </span>
                            <span
                              className={`text-xs font-semibold tabular-nums shrink-0 ${
                                active ? 'text-indigo-100' : 'text-neutral-500'
                              }`}
                            >
                              {count.toLocaleString('es-ES')}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 3. Asignaturas y materias */}
                {(activeFilterTab === 'all' || activeFilterTab === 'materia') && (
                  <div className="py-4 first:pt-1 last:pb-1 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <BookOpen className="w-4 h-4 text-amber-600 shrink-0" />
                        <span className="text-[13px] font-bold text-neutral-900">
                          Asignaturas y materias
                        </span>
                        {selectedMaterias.length > 0 && (
                          <span className="text-xs font-semibold text-amber-800 tabular-nums">
                            · {selectedMaterias.length} {selectedMaterias.length === 1 ? 'seleccionada' : 'seleccionadas'}
                          </span>
                        )}
                      </div>
                      {selectedMaterias.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTemplateId(null);
                            setSelectedMaterias([]);
                          }}
                          className="text-xs text-amber-800 hover:text-amber-950 hover:underline font-semibold cursor-pointer whitespace-nowrap"
                        >
                          Limpiar asignaturas
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                      {taxonomyMaterias.map((tag) => {
                        const active = selectedMaterias.includes(tag.id);
                        const count = taxonomyCounts.materias[tag.id] || 0;
                        const label = getFilterLabel(tag.id, tag.name);
                        return (
                          <button
                            type="button"
                            key={tag.id}
                            title={tag.name}
                            onClick={() => toggleTaxonomy('materia', tag.id)}
                            className={`min-h-[40px] px-3 py-2 rounded-xl border text-[13px] transition cursor-pointer flex items-center justify-between gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 ${
                              active
                                ? 'bg-amber-600 border-amber-700 text-white font-semibold shadow-xs'
                                : `bg-white border-neutral-300 text-neutral-800 hover:border-amber-500 hover:bg-amber-50/40 font-medium ${
                                    count === 0 ? 'opacity-60' : ''
                                  }`
                            }`}
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              {active && <Check className="w-4 h-4 shrink-0 text-white" />}
                              <span className="truncate">{label}</span>
                            </span>
                            <span
                              className={`text-xs font-semibold tabular-nums shrink-0 ${
                                active ? 'text-amber-100' : 'text-neutral-500'
                              }`}
                            >
                              {count.toLocaleString('es-ES')}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 4. Perfiles y PAS */}
                {(activeFilterTab === 'all' || activeFilterTab === 'perfil') && (
                  <div className="py-4 first:pt-1 last:pb-1 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Layers className="w-4 h-4 text-cyan-600 shrink-0" />
                        <span className="text-[13px] font-bold text-neutral-900">
                          Perfiles y PAS
                        </span>
                        {selectedPerfiles.length > 0 && (
                          <span className="text-xs font-semibold text-cyan-800 tabular-nums">
                            · {selectedPerfiles.length} {selectedPerfiles.length === 1 ? 'seleccionado' : 'seleccionados'}
                          </span>
                        )}
                      </div>
                      {selectedPerfiles.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTemplateId(null);
                            setSelectedPerfiles([]);
                          }}
                          className="text-xs text-cyan-800 hover:text-cyan-950 hover:underline font-semibold cursor-pointer whitespace-nowrap"
                        >
                          Limpiar perfiles
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                      {taxonomyPerfiles.map((tag) => {
                        const active = selectedPerfiles.includes(tag.id);
                        const count = taxonomyCounts.perfiles[tag.id] || 0;
                        return (
                          <button
                            type="button"
                            key={tag.id}
                            title={tag.name}
                            onClick={() => toggleTaxonomy('perfil', tag.id)}
                            className={`min-h-[40px] px-3 py-2 rounded-xl border text-[13px] transition cursor-pointer flex items-center justify-between gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-600 ${
                              active
                                ? 'bg-cyan-700 border-cyan-800 text-white font-semibold shadow-xs'
                                : `bg-white border-neutral-300 text-neutral-800 hover:border-cyan-500 hover:bg-cyan-50/40 font-medium ${
                                    count === 0 ? 'opacity-60' : ''
                                  }`
                            }`}
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              {active && <Check className="w-4 h-4 shrink-0 text-white" />}
                              <span className="truncate">{tag.name}</span>
                            </span>
                            <span
                              className={`text-xs font-semibold tabular-nums shrink-0 ${
                                active ? 'text-cyan-100' : 'text-neutral-500'
                              }`}
                            >
                              {count.toLocaleString('es-ES')}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 5. Idiomas acreditados y DECA (solo aspirantes / analítica) */}
                {activeMode !== 'vacantes' && (activeFilterTab === 'all' || activeFilterTab === 'idioma') && (
                  <div className="py-4 first:pt-1 last:pb-1 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Languages className="w-4 h-4 text-teal-600 shrink-0" />
                        <span className="text-[13px] font-bold text-neutral-900">
                          Idiomas acreditados y DECA
                        </span>
                        {(selectedIdiomas.length > 0 || onlyDeca) && (
                          <span className="text-xs font-semibold text-teal-700 tabular-nums">
                            · {selectedIdiomas.length + (onlyDeca ? 1 : 0)}{' '}
                            {selectedIdiomas.length + (onlyDeca ? 1 : 0) === 1 ? 'seleccionado' : 'seleccionados'}
                          </span>
                        )}
                      </div>
                      {(selectedIdiomas.length > 0 || onlyDeca) && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTemplateId(null);
                            setSelectedIdiomas([]);
                            setOnlyDeca(false);
                          }}
                          className="text-xs text-teal-700 hover:text-teal-900 hover:underline font-semibold cursor-pointer whitespace-nowrap"
                        >
                          Limpiar idiomas / DECA
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {TAXONOMY_IDIOMAS.map((tag) => {
                        const active = selectedIdiomas.includes(tag.id);
                        const count = taxonomyCounts.idiomas[tag.id] || 0;
                        const label = getFilterLabel(tag.id, tag.name);
                        return (
                          <button
                            type="button"
                            key={tag.id}
                            title={tag.name}
                            onClick={() => toggleTaxonomy('idioma', tag.id)}
                            className={`min-h-[40px] px-3 py-2 rounded-xl border text-[13px] transition cursor-pointer flex items-center justify-between gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                              active
                                ? 'bg-teal-600 border-teal-700 text-white font-semibold shadow-xs'
                                : `bg-white border-neutral-300 text-neutral-800 hover:border-teal-500 hover:bg-teal-50/40 font-medium ${
                                    count === 0 ? 'opacity-60' : ''
                                  }`
                            }`}
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              {active && <Check className="w-4 h-4 shrink-0 text-white" />}
                              <span className="truncate">{label}</span>
                            </span>
                            <span
                              className={`text-xs font-semibold tabular-nums shrink-0 ${
                                active ? 'text-teal-100' : 'text-neutral-500'
                              }`}
                            >
                              {count.toLocaleString('es-ES')}
                            </span>
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTemplateId(null);
                          setOnlyDeca(!onlyDeca);
                        }}
                        className={`min-h-[40px] px-3 py-2 rounded-xl border text-[13px] transition cursor-pointer flex items-center justify-between gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-600 ${
                          onlyDeca
                            ? 'bg-purple-700 border-purple-800 text-white font-semibold shadow-xs'
                            : `bg-purple-50/70 border-purple-300 text-purple-950 hover:bg-purple-100/80 hover:border-purple-500 font-semibold ${
                                taxonomyCounts.decaCount === 0 ? 'opacity-60' : ''
                              }`
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          {onlyDeca && <Check className="w-4 h-4 shrink-0 text-white" />}
                          <span className="truncate">Solo con DECA</span>
                        </span>
                        <span
                          className={`text-xs font-semibold tabular-nums shrink-0 ${
                            onlyDeca ? 'text-purple-100' : 'text-purple-800'
                          }`}
                        >
                          {taxonomyCounts.decaCount.toLocaleString('es-ES')}
                        </span>
                      </button>
                    </div>
                  </div>
                )}

                {/* 5. Estado en el proceso */}
                {(activeFilterTab === 'all' || activeFilterTab === 'estado') && (
                  <div className="py-4 first:pt-1 last:pb-1 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Activity className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span className="text-[13px] font-bold text-neutral-900">
                          Estado en el proceso
                        </span>
                        {selectedEstados.length > 0 && (
                          <span className="text-xs font-semibold text-emerald-700 tabular-nums">
                            · {selectedEstados.length} {selectedEstados.length === 1 ? 'seleccionado' : 'seleccionados'}
                          </span>
                        )}
                      </div>
                      {selectedEstados.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTemplateId(null);
                            setSelectedEstados([]);
                          }}
                          className="text-xs text-emerald-700 hover:text-emerald-900 hover:underline font-semibold cursor-pointer whitespace-nowrap"
                        >
                          Limpiar estado
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                      {TAXONOMY_ESTADOS.map((tag) => {
                        const active = selectedEstados.includes(tag.id);
                        const count = taxonomyCounts.estados[tag.id] || 0;
                        return (
                          <button
                            type="button"
                            key={tag.id}
                            onClick={() => toggleTaxonomy('estado', tag.id)}
                            className={`min-h-[40px] px-3 py-2 rounded-xl border text-[13px] transition cursor-pointer flex items-center justify-between gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                              active
                                ? 'bg-emerald-600 border-emerald-700 text-white font-semibold shadow-xs'
                                : `bg-white border-neutral-300 text-neutral-800 hover:border-emerald-500 hover:bg-emerald-50/40 font-medium ${
                                    count === 0 ? 'opacity-60' : ''
                                  }`
                            }`}
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              {active && <Check className="w-4 h-4 shrink-0 text-white" />}
                              <span className="truncate">{tag.name}</span>
                            </span>
                            <span
                              className={`text-xs font-semibold tabular-nums shrink-0 ${
                                active ? 'text-emerald-100' : 'text-neutral-500'
                              }`}
                            >
                              {count.toLocaleString('es-ES')}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
      )}

      {activeMode === 'procesos' && (
        <ProcesosPorCursoReport
          vacancies={vacancies || []}
          archivedVacancies={archivedVacancies || []}
          candidates={allDatabaseCandidates || candidates || []}
          archivedCandidates={archivedCandidates || []}
          candidateDetailedMap={candidateDetailedMap}
          academicYear={academicYear}
          onOpenCandidateProfile={onOpenCandidateProfile}
          onEnsureCandidateDetail={onEnsureCandidateDetail}
        />
      )}

            {/* =========================================================================
          3. VISTA DE LISTADOS DE CANDIDATOS E INFORMES DE PERSONAL
         ========================================================================= */}
      {activeMode === 'candidatos' && (
        <div className="space-y-4">
          {/* Floating Batch Actions Bar when candidates are selected */}
          {selectedCandidateIds.length > 0 && (
            <div className="p-4 rounded-2xl bg-brand-900 text-white flex flex-wrap items-center justify-between gap-4 shadow-lg animate-in fade-in slide-in-from-top-2">
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-xl bg-brand-800 flex items-center justify-center font-mono font-black text-sm">
                  {selectedCandidateIds.length}
                </span>
                <div>
                  <span className="font-black text-sm block">
                    {selectedCandidateIds.length === 1 ? '1 candidato seleccionado' : `${selectedCandidateIds.length} candidatos seleccionados`}
                  </span>
                  <span className="text-xs text-brand-200 font-medium">
                    Listos para procesar acciones en lote y generar dossier conjunto
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={handleOpenCandidateDossier}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-neutral-950 text-xs font-black transition shadow-xs cursor-pointer active:scale-98"
                  title="Generar dosier oficial del candidato"
                >
                  <FileText className="w-4 h-4" />
                  <span>Generar dosier del candidato</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsHorizontalPrintOpen(true)}
                  className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-black transition shadow-xs cursor-pointer active:scale-98"
                  title="Imprimir selección en formato horizontal eligiendo columnas"
                >
                  <SlidersHorizontal className="w-4 h-4 text-amber-300" />
                  <span>Listado Horizontal por Campos</span>
                </button>

                <button
                  onClick={handleExportCsv}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-700 hover:bg-brand-600 text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Exportar Selección</span>
                </button>

                <button
                  onClick={() => setSelectedCandidateIds([])}
                  className="text-xs font-bold text-brand-300 hover:text-white underline cursor-pointer"
                >
                  Desmarcar todos
                </button>
              </div>
            </div>
          )}

          {/* Candidates Table */}
          <div className="bg-white rounded-2xl border border-neutral-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[1000px]">
                <thead>
                  <tr className="text-2xs font-black uppercase tracking-wider text-neutral-500 bg-neutral-100/90 border-b border-neutral-200 select-none">
                    <th className="py-2.5 pl-4 pr-2 w-8">
                      <button
                        type="button"
                        onClick={handleToggleSelectAllCandidates}
                        className="cursor-pointer"
                      >
                        {selectedCandidateIds.length === filteredCandidates.length && filteredCandidates.length > 0 ? (
                          <CheckSquare className="w-3.5 h-3.5 text-brand-600" />
                        ) : (
                          <Square className="w-3.5 h-3.5 text-neutral-400" />
                        )}
                      </button>
                    </th>
                    <th className="py-2.5 px-3 whitespace-nowrap min-w-[190px]">Ref / Aspirante</th>
                    <th className="py-2.5 px-3 whitespace-nowrap min-w-[180px]">Etapa & Materia</th>
                    <th className="py-2.5 px-3 whitespace-nowrap min-w-[160px]">Sede Preferente</th>
                    <th className="py-2.5 px-2.5 text-center whitespace-nowrap min-w-[75px]">Baremo</th>
                    <th className="py-2.5 px-2.5 whitespace-nowrap min-w-[110px]">Idiomas</th>
                    <th className="py-2.5 px-2.5 whitespace-nowrap min-w-[95px]">Estado</th>
                    <th className="py-2.5 pl-2.5 pr-4 text-right whitespace-nowrap min-w-[125px]">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 font-medium">
                  {filteredCandidates.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-neutral-500">
                        <Users className="w-10 h-10 text-neutral-300 mx-auto mb-2.5" />
                        <p className="font-bold text-base text-neutral-900">No hay aspirantes con estos filtros</p>
                        <p className="text-xs mt-1">Prueba seleccionando otras taxonomías o limpiando el buscador.</p>
                      </td>
                    </tr>
                  ) : (
                    paginatedCandidates.map((cand) => {
                      const isSelected = selectedCandidateIds.includes(cand.id);
                      const estadoTag = TAXONOMY_ESTADOS.find((t) => t.id === cand.estado) || TAXONOMY_ESTADOS[0];

                      return (
                        <tr
                          key={cand.id}
                          className={`hover:bg-brand-50/40 transition-colors cursor-pointer ${
                            isSelected ? 'bg-brand-50/60' : ''
                          }`}
                          onClick={() => handleToggleSelectCandidate(cand.id)}
                        >
                          {/* Checkbox */}
                          <td className="py-2 pl-4 pr-2" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              onClick={() => handleToggleSelectCandidate(cand.id)}
                              className="cursor-pointer"
                            >
                              {isSelected ? (
                                <CheckSquare className="w-3.5 h-3.5 text-brand-600" />
                              ) : (
                                <Square className="w-3.5 h-3.5 text-neutral-400" />
                              )}
                            </button>
                          </td>

                          {/* Ref & Nombre */}
                          <td className="py-2 px-3">
                            <div className="flex items-center gap-2">
                              <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-brand-700 to-indigo-600 text-white font-black text-2xs flex items-center justify-center shrink-0">
                                {cand.nombre.split(' ').map((n) => n[0]).slice(0, 2).join('')}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-mono font-bold text-2xs px-1 py-0.2 rounded bg-neutral-100 border border-neutral-200 text-neutral-700">
                                    {cand.refId}
                                  </span>
                                  <h4 className="font-bold text-xs text-neutral-900 leading-tight truncate max-w-[170px]">
                                    {cand.nombre}
                                  </h4>
                                </div>
                                <span className="text-2xs text-neutral-400 font-mono block mt-0.5">
                                  DNI: {cand.dni} · Exp: {cand.experienciaAnios} a.
                                </span>
                              </div>
                            </div>
                          </td>

                          {/* Taxonomías: Etapas & Asignatura */}
                          <td className="py-2 px-3">
                            <div className="flex flex-col gap-0.5">
                              <div className="flex items-center gap-1 flex-wrap">
                                {cand.etapas.map((et) => {
                                  const eTag = TAXONOMY_ETAPAS.find((t) => t.id === et);
                                  return (
                                    <span
                                      key={et}
                                      className={`text-2xs font-bold px-1.5 py-0.5 rounded border leading-none ${
                                        eTag ? `${eTag.colorBg} ${eTag.colorText} ${eTag.colorBorder}` : 'bg-neutral-100 text-neutral-700 border-neutral-200'
                                      }`}
                                    >
                                      {et}
                                    </span>
                                  );
                                })}
                                <span className="text-2xs font-semibold text-neutral-900 leading-tight truncate max-w-[160px]" title={cand.asignatura}>
                                  {cand.asignatura}
                                </span>
                              </div>
                              <span className="text-2xs text-neutral-400 font-normal truncate max-w-[200px]" title={cand.titulacionPrincipal}>
                                {cand.titulacionPrincipal}
                              </span>
                            </div>
                          </td>

                          {/* Sede / Zona */}
                          {(() => {
                            const zoneOnlyIds = selectedZonas.filter((z) => z !== 'zona-sin-sede');
                            const activeSchools =
                              zoneOnlyIds.length > 0
                                ? cand.colegiosTodos.filter((s) =>
                                    zoneOnlyIds.some((z) => schoolBelongsToZona(s, z))
                                  )
                                : cand.colegiosTodos;
                            const primary = activeSchools[0] || cand.colegioPreferente;
                            const parenIdx = primary.indexOf('(');
                            const mainTitle =
                              parenIdx !== -1 ? primary.slice(0, parenIdx).trim() : primary;
                            const mainSub =
                              parenIdx !== -1
                                ? primary.slice(parenIdx + 1).replace(/\)$/, '').trim()
                                : '';
                            const otherZoneCount = Math.max(
                              0,
                              cand.colegiosTodos.length - activeSchools.length
                            );
                            const subText =
                              zoneOnlyIds.length > 0 && activeSchools.length > 0
                                ? activeSchools.length > 1
                                  ? `${mainSub ? `${mainSub} · ` : ''}${activeSchools.length} en zona${otherZoneCount > 0 ? ` (+${otherZoneCount} otras)` : ''}`
                                  : otherZoneCount > 0
                                  ? `${mainSub} (+${otherZoneCount} otras)`
                                  : mainSub
                                : cand.colegiosTodos.length > 1
                                ? `${cand.colegiosTodos.length} centros seleccionados`
                                : mainSub;
                            return (
                              <td
                                className="py-2 px-3"
                                title={
                                  zoneOnlyIds.length > 0 && activeSchools.length > 0
                                    ? `En zona seleccionada: ${activeSchools.join(', ')}${otherZoneCount > 0 ? ` | Otras sedes (${otherZoneCount})` : ''}`
                                    : cand.colegiosTodos.join(', ') || cand.colegioPreferente
                                }
                              >
                                <div className="text-2xs text-neutral-800 font-semibold leading-tight">
                                  <span className="block truncate max-w-[180px]">{mainTitle}</span>
                                  <span className="text-2xs text-neutral-400 font-normal block truncate max-w-[180px]">
                                    {subText}
                                  </span>
                                </div>
                              </td>
                            );
                          })()}

                          {/* Baremo / Estrellas */}
                          <td className="py-2 px-2.5 text-center whitespace-nowrap">
                            <span className="inline-flex items-center gap-1 font-mono font-bold text-xs text-neutral-900 bg-amber-50 border border-amber-300 px-1.5 py-0.5 rounded-lg">
                              <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                              <span>{cand.puntuacion}</span>
                            </span>
                          </td>

                          {/* Idiomas & DECA */}
                          <td className="py-2 px-2.5">
                            <div className="flex flex-wrap gap-1 max-w-[170px]">
                              {cand.idiomas.map((i) => (
                                <span
                                  key={i}
                                  className={`text-2xs font-bold px-1.5 py-0.5 rounded border ${
                                    i === 'Sin acreditar'
                                      ? 'bg-neutral-50 text-neutral-400 border-neutral-200'
                                      : 'bg-emerald-50 text-emerald-900 border-emerald-200'
                                  }`}
                                >
                                  {i}
                                </span>
                              ))}
                              {cand.deca && (
                                <span className="text-2xs font-black px-1.5 py-0.5 rounded bg-purple-100 text-purple-900 border border-purple-300">
                                  DECA
                                </span>
                              )}
                            </div>
                          </td>

                          {/* Estado */}
                          <td className="py-2 px-2.5 whitespace-nowrap">
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-lg text-2xs font-bold border ${estadoTag.colorBg} ${estadoTag.colorText} ${estadoTag.colorBorder}`}>
                              <span>{cand.estado}</span>
                            </span>
                          </td>

                          {/* Acciones */}
                          <td className="py-2 pl-2.5 pr-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => handleOpenIndividualDossier(cand)}
                                className="px-2 py-0.5 rounded-lg border border-neutral-300 hover:bg-neutral-100 text-neutral-700 text-2xs font-bold transition-colors flex items-center gap-1 cursor-pointer shadow-2xs"
                                title="Configurar e imprimir Dossier A4 individual"
                              >
                                <Printer className="w-3 h-3 text-brand-600" />
                                <span>Dossier</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => onOpenCandidateProfile && onOpenCandidateProfile(cand.id)}
                                className="p-1 text-neutral-500 hover:text-brand-600 rounded hover:bg-neutral-100 transition-colors cursor-pointer"
                                title="Abrir ficha completa"
                              >
                                <ArrowUpRight className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={() => handleEditCandidate(cand)}
                                className="p-1 text-neutral-500 hover:text-emerald-600 rounded hover:bg-emerald-50 transition-colors cursor-pointer"
                                title="Editar datos del aspirante"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={() => handleDeleteCandidate(cand.id)}
                                className="p-1 text-neutral-400 hover:text-rose-600 rounded hover:bg-rose-50 transition-colors cursor-pointer"
                                title="Eliminar aspirante"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            {filteredCandidates.length > 0 && (
              <div className="px-5 py-3.5 border-t border-neutral-200 bg-neutral-50/70 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-3 text-neutral-600 font-medium">
                  <span>
                    Mostrando <strong className="text-neutral-950">{pageStart + 1}</strong>–
                    <strong className="text-neutral-950">{pageEnd}</strong> de{' '}
                    <strong className="text-brand-700">{filteredCandidates.length.toLocaleString()}</strong> aspirantes filtrados
                  </span>
                  <select
                    value={pageSize}
                    onChange={(e) => {
                      setPageSize(Number(e.target.value));
                      setCurrentPage(1);
                    }}
                    className="px-2 py-1 rounded-lg border border-neutral-300 bg-white text-neutral-800 font-bold text-xs cursor-pointer"
                  >
                    <option value={25}>25 por página</option>
                    <option value={50}>50 por página</option>
                    <option value={100}>100 por página</option>
                  </select>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setCurrentPage(1)}
                    className="px-2.5 py-1 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-100 disabled:opacity-40 font-bold cursor-pointer"
                  >
                    «
                  </button>
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="px-2.5 py-1 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-100 disabled:opacity-40 font-bold cursor-pointer"
                  >
                    Anterior
                  </button>
                  <span className="px-3 py-1 font-mono font-bold text-neutral-800">
                    Pág. {safePage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="px-2.5 py-1 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-100 disabled:opacity-40 font-bold cursor-pointer"
                  >
                    Siguiente
                  </button>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setCurrentPage(totalPages)}
                    className="px-2.5 py-1 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-100 disabled:opacity-40 font-bold cursor-pointer"
                  >
                    »
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          4. VISTA DE LISTADOS Y RECORRIDO DE VACANTES (REPORTES EJECUTIVOS)
         ========================================================================= */}
      {activeMode === 'vacantes' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-neutral-200 shadow-xs overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="font-extrabold text-base text-neutral-900">
                  Seguimiento y Auditoría de Vacantes
                </h4>
                <p className="text-xs text-neutral-500 font-medium">
                  Estado, días abierta, candidatos convocados y adjudicación final.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsHorizontalVacanciesPrintOpen(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-900 border border-purple-200 text-xs font-bold transition cursor-pointer shadow-2xs"
                  title="Imprimir vacantes en formato horizontal eligiendo columnas"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-purple-700" />
                  <span>Vacantes (Horizontal)</span>
                </button>
                <span className="text-xs font-mono font-bold text-brand-900 bg-brand-50 px-2.5 py-1 rounded-xl border border-brand-200">
                  {filteredVacancies.length} Convocatorias
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[1000px]">
                <thead>
                  <tr className="text-2xs font-black uppercase tracking-wider text-neutral-500 bg-neutral-100/90 border-b border-neutral-200 select-none">
                    <th className="py-2.5 pl-4 pr-2 whitespace-nowrap min-w-[100px]">Código</th>
                    <th className="py-2.5 px-3 whitespace-nowrap min-w-[180px]">Colegio & Etapa</th>
                    <th className="py-2.5 px-3 whitespace-nowrap min-w-[190px]">Puesto Vacante</th>
                    <th className="py-2.5 px-2.5 whitespace-nowrap min-w-[140px]">Motivo Cobertura</th>
                    <th className="py-2.5 px-2 text-center whitespace-nowrap min-w-[85px]">Días Abierta</th>
                    <th className="py-2.5 px-2 text-center whitespace-nowrap min-w-[80px]">Postulantes</th>
                    <th className="py-2.5 px-3 whitespace-nowrap min-w-[160px]">Finalista</th>
                    <th className="py-2.5 px-2.5 whitespace-nowrap min-w-[95px]">Estado</th>
                    <th className="py-2.5 pl-2 pr-4 text-right whitespace-nowrap min-w-[110px]">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 font-medium">
                  {filteredVacancies.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-neutral-500">
                        <Briefcase className="w-10 h-10 text-neutral-300 mx-auto mb-2.5" />
                        <p className="font-bold text-base text-neutral-900">No hay convocatorias de vacantes registradas</p>
                        <p className="text-xs mt-1">La base de datos de vacantes está limpia. Puedes crear nuevas convocatorias desde el menú Vacantes.</p>
                      </td>
                    </tr>
                  ) : (
                    filteredVacancies.map((vac) => {
                    const etapaTag = TAXONOMY_ETAPAS.find((t) => t.id === vac.etapa);
                    return (
                      <tr key={vac.id} className="hover:bg-neutral-50/80 transition-colors">
                        <td className="py-2 pl-4 pr-2 font-mono font-bold text-xs text-neutral-800 whitespace-nowrap">
                          {vac.codigo}
                        </td>
                        <td className="py-2 px-3">
                          <div className="flex flex-col gap-0.5">
                            <span className="font-bold text-xs text-neutral-900 leading-tight">
                              {vac.colegio.split('(')[0].trim()}
                            </span>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className={`text-2xs font-bold px-1.5 py-0.5 rounded border inline-block leading-none ${etapaTag?.colorBg} ${etapaTag?.colorText} ${etapaTag?.colorBorder}`}>
                                {vac.etapa}
                              </span>
                              {vac.colegio.includes('(') && (
                                <span className="text-2xs text-neutral-400 font-normal truncate max-w-[130px]">
                                  {vac.colegio.split('(')[1]?.replace(')', '')}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-2 px-3 font-semibold text-xs text-neutral-950 leading-tight">
                          {vac.puesto}
                        </td>
                        <td className="py-2 px-2.5 text-2xs text-neutral-600 font-normal whitespace-nowrap">
                          {vac.motivoCobertura}
                        </td>
                        <td className="py-2 px-2 text-center font-mono font-bold whitespace-nowrap">
                          <span className={`px-1.5 py-0.5 rounded text-2xs inline-block ${
                            vac.diasAbierta > 20 ? 'bg-amber-100 text-amber-900 font-bold border border-amber-200' : 'bg-neutral-100 text-neutral-700'
                          }`}>
                            {vac.diasAbierta} d
                          </span>
                        </td>
                        <td className="py-2 px-2 text-center font-mono font-bold text-xs text-brand-900 whitespace-nowrap">
                          <span className="px-1.5 py-0.5 rounded bg-brand-50 text-brand-800 font-bold text-2xs">
                            {vac.candidatosTotal}
                          </span>
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          {vac.candidatoFinalista ? (
                            <span className="text-xs font-bold text-neutral-900 flex items-center gap-1.5">
                              <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              <span className="truncate max-w-[140px]">{vac.candidatoFinalista}</span>
                            </span>
                          ) : (
                            <span className="text-2xs text-neutral-400 italic">En criba</span>
                          )}
                        </td>
                        <td className="py-2 px-2.5 whitespace-nowrap">
                          <span className="text-2xs font-bold text-neutral-800 px-2 py-0.5 rounded-lg bg-neutral-100 border border-neutral-200">
                            {vac.estado}
                          </span>
                        </td>
                        <td className="py-2 pl-2 pr-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={handleOpenPrintListado}
                              className="px-2 py-0.5 rounded-lg border border-neutral-300 hover:bg-neutral-100 text-2xs font-bold transition-colors cursor-pointer flex items-center gap-1 shadow-2xs"
                              title="Imprimir informe de vacante"
                            >
                              <Printer className="w-3 h-3 text-brand-600" />
                              <span>Imprimir</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleEditVacancy(vac)}
                              className="p-1 text-neutral-500 hover:text-emerald-600 rounded hover:bg-emerald-50 transition-colors cursor-pointer"
                              title="Editar convocatoria de vacante"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDeleteVacancy(vac.id)}
                              className="p-1 text-neutral-400 hover:text-rose-600 rounded hover:bg-rose-50 transition-colors cursor-pointer"
                              title="Eliminar convocatoria"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  }))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          5. VISTA DE INFORMES GRÁFICOS Y ANALÍTICA (Funnel, Centros, Motivos)
         ========================================================================= */}
      {activeMode === 'analitica' && (() => {
        const totalFilt = filteredCandidates.length;
        const pctBase = Math.max(1, totalFilt);
        const countProceso = filteredCandidates.filter((c) => c.estado === 'En Proceso').length;
        const countEntrev = filteredCandidates.filter((c) => c.estado === 'Entrevistado').length;
        const countApto = filteredCandidates.filter((c) => c.estado === 'Apto').length;
        const countContrat = filteredCandidates.filter((c) => c.estado === 'Contratado').length;
        const countDeca = filteredCandidates.filter((c) => c.deca).length;
        const countBiling = filteredCandidates.filter((c) =>
          c.idiomaKeys.some((k) => k === 'B2' || k === 'C1' || k === 'C2')
        ).length;

        const dynamicFunnel = totalFilt > 0 ? [
          { stage: '1. Candidaturas Filtradas', count: totalFilt, pct: 100, color: 'bg-brand-600', text: `${totalFilt.toLocaleString()} CVs` },
          { stage: '2. Con Inglés B2/C1/C2 Acreditado', count: countBiling, pct: Math.round((countBiling / pctBase) * 100), color: 'bg-indigo-600', text: `${countBiling.toLocaleString()} Docentes (${Math.round((countBiling / pctBase) * 100)}%)` },
          { stage: '3. Con Acreditación DECA', count: countDeca, pct: Math.round((countDeca / pctBase) * 100), color: 'bg-amber-500', text: `${countDeca.toLocaleString()} Con DECA (${Math.round((countDeca / pctBase) * 100)}%)` },
          { stage: '4. Entrevistados y En Valoración', count: countEntrev + countApto, pct: Math.round(((countEntrev + countApto) / pctBase) * 100), color: 'bg-purple-600', text: `${(countEntrev + countApto).toLocaleString()} Evaluados (${Math.round(((countEntrev + countApto) / pctBase) * 100)}%)` },
          { stage: '5. Incorporados / Contratados', count: countContrat, pct: Math.round((countContrat / pctBase) * 100), color: 'bg-emerald-600', text: `${countContrat.toLocaleString()} Incorporados` },
        ] : [
          { stage: '1. Candidaturas Recibidas', count: FUNNEL_STATS.candidaturasRecibidas, pct: 100, color: 'bg-brand-600', text: '0 CVs' },
        ];

        return (
        <div className="space-y-6">
          {/* Top KPI row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            <div className="bg-white p-6 rounded-2xl border-2 border-neutral-200/90 shadow-xs flex items-center justify-between">
              <div>
                <span className="text-xs font-black uppercase text-neutral-500 tracking-wider">
                  Aspirantes en Selección Filtrada
                </span>
                <span className="text-3xl sm:text-4xl font-black text-neutral-950 block mt-1 font-sans">
                  {totalFilt.toLocaleString()}
                </span>
                <span className="text-xs font-bold text-emerald-700">
                  {countProceso.toLocaleString()} en proceso · {filteredVacancies.length} vacantes
                </span>
              </div>
              <div className="w-13 h-13 rounded-2xl bg-brand-100 text-brand-700 flex items-center justify-center">
                <Clock className="w-6 h-6" />
              </div>
            </div>

            <div className="bg-white p-6 rounded-2xl border-2 border-neutral-200/90 shadow-xs flex items-center justify-between">
              <div>
                <span className="text-xs font-black uppercase text-neutral-500 tracking-wider">
                  Cobertura Bilingüe (B2 / C1 / C2)
                </span>
                <span className="text-3xl sm:text-4xl font-black text-neutral-950 block mt-1 font-sans">
                  {totalFilt > 0 ? `${Math.round((countBiling / pctBase) * 100)}%` : '0%'}
                </span>
                <span className="text-xs font-bold text-brand-700">
                  {countBiling.toLocaleString()} aspirantes acreditados
                </span>
              </div>
              <div className="w-13 h-13 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                <TrendingUp className="w-6 h-6" />
              </div>
            </div>

            <div className="bg-white p-6 rounded-2xl border-2 border-neutral-200/90 shadow-xs flex items-center justify-between">
              <div>
                <span className="text-xs font-black uppercase text-neutral-500 tracking-wider">
                  Acreditación DECA en Filtrado
                </span>
                <span className="text-3xl sm:text-4xl font-black text-neutral-950 block mt-1 font-sans">
                  {totalFilt > 0 ? `${Math.round((countDeca / pctBase) * 100)}%` : '0%'}
                </span>
                <span className="text-xs font-bold text-purple-700">
                  {countDeca.toLocaleString()} docentes con DECA vigente
                </span>
              </div>
              <div className="w-13 h-13 rounded-2xl bg-purple-100 text-purple-700 flex items-center justify-center">
                <Award className="w-6 h-6" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Gráfico de Embudo (Funnel de Selección) */}
            <div className="lg:col-span-6 bg-white p-6 sm:p-7 rounded-2xl border-2 border-neutral-200/90 shadow-xs space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
                <div>
                  <h4 className="text-lg font-black text-neutral-950">
                    Distribución Curricular y Habilitaciones (En Vivo)
                  </h4>
                  <p className="text-xs text-neutral-500 font-medium">
                    Calculado dinámicamente según los filtros y taxonomías activos
                  </p>
                </div>
                <span className="text-xs font-mono font-black text-brand-700 bg-brand-100 px-2.5 py-1 rounded-lg">
                  {totalFilt.toLocaleString()} Total
                </span>
              </div>

              {/* Visual Funnel Bars */}
              <div className="space-y-4 pt-2">
                {dynamicFunnel.map((step, idx) => (
                  <div key={idx} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-black">
                      <span className="text-neutral-800">{step.stage}</span>
                      <span className="font-mono text-neutral-950">{step.text}</span>
                    </div>
                    <div className="w-full h-7 bg-neutral-100 rounded-xl overflow-hidden p-0.5 border border-neutral-200">
                      <div
                        className={`h-full rounded-lg transition-[width] duration-500 flex items-center justify-end pr-2 text-2xs font-black text-white ${step.color}`}
                        style={{ width: `${Math.max(step.pct, 8)}%` }}
                      >
                        {step.pct.toFixed(0)}%
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Gráfico de Motivos de Bajas/Vacantes (Tarta / Donut) */}
            <div className="lg:col-span-6 bg-white p-6 sm:p-7 rounded-2xl border-2 border-neutral-200/90 shadow-xs space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
                <div>
                  <h4 className="text-lg font-black text-neutral-950">
                    Distribución de Motivos de Convocatoria
                  </h4>
                  <p className="text-xs text-neutral-500 font-medium">
                    Causas laborales de apertura de plazas en la red escolar
                  </p>
                </div>
                <PieIcon className="w-5 h-5 text-brand-600" />
              </div>

              {/* Donut representation & Legend */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 items-center pt-2">
                <div className="relative flex items-center justify-center">
                  {/* SVG Donut */}
                  <svg className="w-48 h-48 -rotate-90" viewBox="0 0 100 100">
                    {/* Ring 1: Jubilacion (32%) */}
                    <circle
                      cx="50"
                      cy="50"
                      r="38"
                      fill="transparent"
                      stroke="#3b82f6"
                      strokeWidth="18"
                      strokeDasharray="76.4 238.7"
                      strokeDashoffset="0"
                    />
                    {/* Ring 2: Bajas (28%) */}
                    <circle
                      cx="50"
                      cy="50"
                      r="38"
                      fill="transparent"
                      stroke="#f97316"
                      strokeWidth="18"
                      strokeDasharray="66.8 238.7"
                      strokeDashoffset="-76.4"
                    />
                    {/* Ring 3: Nuevos Puestos (22%) */}
                    <circle
                      cx="50"
                      cy="50"
                      r="38"
                      fill="transparent"
                      stroke="#10b981"
                      strokeWidth="18"
                      strokeDasharray="52.5 238.7"
                      strokeDashoffset="-143.2"
                    />
                    {/* Ring 4: Excedencias (12%) */}
                    <circle
                      cx="50"
                      cy="50"
                      r="38"
                      fill="transparent"
                      stroke="#8b5cf6"
                      strokeWidth="18"
                      strokeDasharray="28.6 238.7"
                      strokeDashoffset="-195.7"
                    />
                    {/* Ring 5: Relevo (6%) */}
                    <circle
                      cx="50"
                      cy="50"
                      r="38"
                      fill="transparent"
                      stroke="#06b6d4"
                      strokeWidth="18"
                      strokeDasharray="14.3 238.7"
                      strokeDashoffset="-224.3"
                    />
                  </svg>

                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-2xl font-black text-neutral-950 font-sans">
                      15 Plazas
                    </span>
                    <span className="text-2xs font-bold text-neutral-500 uppercase">
                      Total Curso
                    </span>
                  </div>
                </div>

                {/* Legend */}
                <div className="space-y-2.5">
                  {VACANCY_MOTIVES_PIE.map((m, i) => (
                    <div key={i} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className="w-3 h-3 rounded-full" style={{ backgroundColor: m.color }} />
                        <span className="font-bold text-neutral-800">{m.motivo}</span>
                      </div>
                      <span className="font-mono font-black text-neutral-950">
                        {m.porcentaje}% ({m.count})
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Gráfico Comparativo por Centros/Zonas (Dinámico) */}
            <div className="lg:col-span-12 bg-white p-6 sm:p-7 rounded-2xl border-2 border-neutral-200/90 shadow-xs space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
                <div>
                  <h4 className="text-lg font-black text-neutral-950">
                    Distribución de Aspirantes y Vacantes por Zona Colegial
                  </h4>
                  <p className="text-xs text-neutral-500 font-medium">
                    Recuento en tiempo real de candidatos disponibles según la zona geográfica seleccionada
                  </p>
                </div>
                <Building className="w-5 h-5 text-brand-600" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                {TAXONOMY_ZONAS.map((z) => {
                  const zoneCands = filteredCandidates.filter((c) => c.zonaIds.includes(z.id)).length;
                  const zoneVacs = filteredVacancies.filter((v) => v.zonaIds.includes(z.id)).length;
                  const zoneDeca = filteredCandidates.filter((c) => c.zonaIds.includes(z.id) && c.deca).length;
                  return (
                    <button
                      type="button"
                      key={z.id}
                      onClick={() => {
                        toggleTaxonomy('zona', z.id);
                        setActiveMode('candidatos');
                      }}
                      className="text-left p-4 rounded-2xl border-2 border-neutral-200 hover:border-brand-400 bg-neutral-50/60 hover:bg-brand-50/30 transition space-y-2 cursor-pointer"
                    >
                      <h5 className="font-black text-xs text-neutral-950 truncate" title={z.name}>
                        {z.name.split('(')[0].trim()}
                      </h5>
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-2xl font-black text-brand-900 font-sans">
                          {zoneCands.toLocaleString()}
                        </span>
                        <span className="text-2xs text-neutral-500 font-bold">aspirantes</span>
                      </div>
                      <div className="flex items-center justify-between text-2xs text-neutral-600 pt-1 border-t border-neutral-200">
                        <span>{zoneVacs} vacantes</span>
                        <span className="font-bold text-purple-700">{zoneDeca} DECA</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
        );
      })()}

      {/* Modal de Guardar Plantilla de Búsqueda */}
      {isSaveTemplateModalOpen && (
        <div className="fixed inset-0 z-50 bg-neutral-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border-2 border-neutral-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-200">
              <div className="flex items-center gap-2">
                <BookmarkCheck className="w-5 h-5 text-brand-600" />
                <h4 className="font-black text-base text-neutral-950">
                  Guardar Filtros como Plantilla
                </h4>
              </div>
              <button
                onClick={() => setIsSaveTemplateModalOpen(false)}
                className="p-1 text-neutral-400 hover:text-neutral-900 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCurrentAsTemplate} className="space-y-4">
              <div>
                <label className="block text-xs font-black text-neutral-700 uppercase tracking-wider mb-1.5">
                  Nombre de la Plantilla *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Primaria Bilingüe - Zona Levante"
                  value={newTemplateName}
                  onChange={(e) => setNewTemplateName(e.target.value)}
                  className="w-full px-3.5 py-3 text-sm font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-brand-600 bg-white text-neutral-950"
                />
              </div>

              <div className="p-3 bg-neutral-100 rounded-2xl text-xs text-neutral-600 font-medium">
                Se guardarán los filtros activos ({totalActiveFilterCount} taxonomías seleccionadas) para reutilizarlos con un solo clic.
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsSaveTemplateModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-neutral-300 text-xs font-bold text-neutral-700 hover:bg-neutral-100 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-black transition cursor-pointer shadow-xs"
                >
                  Guardar Plantilla
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Dossier Completo A4 de Candidato Individual */}
      {dossierCandidateDetailed && (
        <CandidatePrintModal
          isOpen={true}
          onClose={() => setDossierCandidateDetailed(null)}
          candidate={dossierCandidateDetailed}
          initialSection="all"
        />
      )}

      {/* Visor de Vista Previa de Impresión (Print Preview A4) */}
      <PrintPreviewModal
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        reportType={printModalMode}
        selectedCandidates={candidatesForPrint}
        selectedVacancies={filteredVacancies}
        detailedMap={candidateDetailedMap}
        theme={theme}
      />

      {/* Programador de Informes Automáticos Modal */}
      <ScheduledReportModal
        isOpen={isScheduleModalOpen}
        onClose={() => setIsScheduleModalOpen(false)}
        theme={theme}
        onScheduleSuccess={(msg) => showToast(msg)}
      />

      {/* Modal de Impresión por Campos Específicos en Horizontal (Landscape A4) */}
      <CustomHorizontalPrintModal
        isOpen={isHorizontalPrintOpen}
        onClose={() => setIsHorizontalPrintOpen(false)}
        candidates={candidatesForPrint}
        theme={theme}
      />

      {/* Modal de Impresión de Vacantes por Campos en Horizontal (Landscape A4) */}
      <CustomHorizontalVacanciesPrintModal
        isOpen={isHorizontalVacanciesPrintOpen}
        onClose={() => setIsHorizontalVacanciesPrintOpen(false)}
        vacancies={filteredVacancies}
        theme={theme}
      />

      {/* Toast de Feedback */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-neutral-900 text-white text-sm font-bold px-5 py-3.5 rounded-2xl shadow-2xl border border-neutral-700 animate-in fade-in slide-in-from-bottom-2 duration-200 flex items-center gap-3">
          <Sparkles className="w-5 h-5 text-amber-400" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
};
