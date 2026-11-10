import React, { useState } from 'react';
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
  Trash2
} from 'lucide-react';
import { ThemeConfig, CandidateStatus, VacancyEtapa, Candidate, VacancyItem } from '../../types';
import {
  TAXONOMY_ZONAS,
  TAXONOMY_ETAPAS,
  TAXONOMY_MATERIAS,
  TAXONOMY_IDIOMAS,
  TAXONOMY_ESTADOS,
  SAVED_FILTER_TEMPLATES,
  CANDIDATES_REPORT_DATA,
  VACANCIES_REPORT_DATA,
  FUNNEL_STATS,
  TIME_TO_HIRE_BY_ZONE,
  VACANCY_MOTIVES_PIE,
  CandidateReportRow,
  VacancyReportRow,
  FilterTemplate,
  mapCandidateToReportRow,
  mapVacancyToReportRow
} from '../../data/reportsMock';
import { PrintPreviewModal } from './PrintPreviewModal';
import { ScheduledReportModal } from './ScheduledReportModal';
import { CustomHorizontalPrintModal } from './CustomHorizontalPrintModal';
import { CustomHorizontalVacanciesPrintModal } from './CustomHorizontalVacanciesPrintModal';

interface ReportsViewProps {
  theme: ThemeConfig;
  onBackToPanel?: () => void;
  onOpenCandidateProfile?: (candidateId: string) => void;
  candidates?: Candidate[];
  vacancies?: VacancyItem[];
}

type MainMode = 'candidatos' | 'vacantes' | 'analitica';

export const ReportsView: React.FC<ReportsViewProps> = ({
  theme,
  onBackToPanel,
  onOpenCandidateProfile,
  candidates = [],
  vacancies = [],
}) => {
  // Main Mode: [Listados de Candidatos] | [Listados de Vacantes] | [Informes Gráficos y Analítica]
  const [activeMode, setActiveMode] = useState<MainMode>('candidatos');

  // Search Query
  const [searchQuery, setSearchQuery] = useState('');

  // Taxonomies Filter State
  const [selectedZonas, setSelectedZonas] = useState<string[]>([]);
  const [selectedEtapas, setSelectedEtapas] = useState<string[]>([]);
  const [selectedMaterias, setSelectedMaterias] = useState<string[]>([]);
  const [selectedEstados, setSelectedEstados] = useState<string[]>([]);
  const [selectedIdiomas, setSelectedIdiomas] = useState<string[]>([]);

  // Selection for Batch Actions
  const [selectedCandidateIds, setSelectedCandidateIds] = useState<string[]>([]);
  const [selectedVacancyIds, setSelectedVacancyIds] = useState<string[]>([]);

  // Modals State
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [printModalMode, setPrintModalMode] = useState<'candidatos' | 'vacantes' | 'dossier_individual' | 'dossier_comparativo'>('candidatos');
  const [singleCandidateForDossier, setSingleCandidateForDossier] = useState<CandidateReportRow | null>(null);
  const [isHorizontalPrintOpen, setIsHorizontalPrintOpen] = useState(false);
  const [isHorizontalVacanciesPrintOpen, setIsHorizontalVacanciesPrintOpen] = useState(false);

  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [isSaveTemplateModalOpen, setIsSaveTemplateModalOpen] = useState(false);
  const [newTemplateName, setNewTemplateName] = useState('');

  // Saved templates list
  const [savedTemplates, setSavedTemplates] = useState<FilterTemplate[]>(SAVED_FILTER_TEMPLATES);
  const [activeTemplateId, setActiveTemplateId] = useState<string | null>(null);
  const [isFiltersExpanded, setIsFiltersExpanded] = useState(false);

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Editable lists state synchronized with live Firestore data
  const [candidatesData, setCandidatesData] = useState<CandidateReportRow[]>(() => {
    return candidates && candidates.length > 0 ? candidates.map(mapCandidateToReportRow) : [];
  });
  const [vacanciesData, setVacanciesData] = useState<VacancyReportRow[]>(() => {
    return vacancies && vacancies.length > 0 ? vacancies.map(mapVacancyToReportRow) : [];
  });

  React.useEffect(() => {
    setCandidatesData(candidates && candidates.length > 0 ? candidates.map(mapCandidateToReportRow) : []);
  }, [candidates]);

  React.useEffect(() => {
    setVacanciesData(vacancies && vacancies.length > 0 ? vacancies.map(mapVacancyToReportRow) : []);
  }, [vacancies]);

  const handleDeleteCandidate = (id: string) => {
    setCandidatesData((prev) => prev.filter((c) => c.id !== id));
    showToast('Aspirante eliminado correctamente del listado.');
  };

  const handleEditCandidate = (cand: CandidateReportRow) => {
    showToast(`Abriendo edición para el aspirante: ${cand.nombre}`);
    if (onOpenCandidateProfile) {
      onOpenCandidateProfile(cand.id);
    }
  };

  const handleDeleteVacancy = (id: string) => {
    setVacanciesData((prev) => prev.filter((v) => v.id !== id));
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
    type: 'zona' | 'etapa' | 'materia' | 'estado' | 'idioma',
    id: string
  ) => {
    setActiveTemplateId(null);
    if (type === 'zona') {
      setSelectedZonas((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    } else if (type === 'etapa') {
      setSelectedEtapas((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    } else if (type === 'materia') {
      setSelectedMaterias((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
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
    setSelectedMaterias(tmpl.filters.materias);
    setSelectedEstados(tmpl.filters.estados);
    setSelectedIdiomas(tmpl.filters.idiomas);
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
        materias: selectedMaterias,
        estados: selectedEstados,
        idiomas: selectedIdiomas,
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
    setSelectedEtapas([]);
    setSelectedMaterias([]);
    setSelectedEstados([]);
    setSelectedIdiomas([]);
    setSearchQuery('');
    setActiveTemplateId(null);
    showToast('Filtros restablecidos.');
  };

  // Filter Candidates
  const filteredCandidates = candidatesData.filter((cand) => {
    const matchesSearch =
      searchQuery === '' ||
      cand.nombre.toLowerCase().includes(searchQuery.toLowerCase()) ||
      cand.dni.toLowerCase().includes(searchQuery.toLowerCase()) ||
      cand.refId.toLowerCase().includes(searchQuery.toLowerCase()) ||
      cand.asignatura.toLowerCase().includes(searchQuery.toLowerCase()) ||
      cand.colegioPreferente.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesZona = selectedZonas.length === 0 || selectedZonas.includes(cand.zonaId);
    const matchesEtapa = selectedEtapas.length === 0 || selectedEtapas.includes(cand.etapa);
    const matchesMateria = selectedMaterias.length === 0 || selectedMaterias.includes(cand.materiaKey);
    const matchesEstado = selectedEstados.length === 0 || selectedEstados.includes(cand.estado);
    const matchesIdioma = selectedIdiomas.length === 0 || cand.idiomas.some((i) => selectedIdiomas.includes(i));

    return matchesSearch && matchesZona && matchesEtapa && matchesMateria && matchesEstado && matchesIdioma;
  });

  // Filter Vacancies
  const filteredVacancies = vacanciesData.filter((vac) => {
    const matchesSearch =
      searchQuery === '' ||
      vac.puesto.toLowerCase().includes(searchQuery.toLowerCase()) ||
      vac.codigo.toLowerCase().includes(searchQuery.toLowerCase()) ||
      vac.colegio.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (vac.candidatoFinalista && vac.candidatoFinalista.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesZona = selectedZonas.length === 0 || selectedZonas.includes(vac.zonaId);
    const matchesEtapa = selectedEtapas.length === 0 || selectedEtapas.includes(vac.etapa);

    return matchesSearch && matchesZona && matchesEtapa;
  });

  // Batch Selection Handlers
  const handleToggleSelectAllCandidates = () => {
    if (selectedCandidateIds.length === filteredCandidates.length) {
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

  // Export to Excel / CSV simulation
  const handleExportCsv = () => {
    const count = activeMode === 'candidatos' ? filteredCandidates.length : filteredVacancies.length;
    showToast(`Generado y exportado archivo .CSV con ${count} registros para Microsoft Excel / Calc.`);
  };

  // Print Open Handlers
  const handleOpenPrintListado = () => {
    setSingleCandidateForDossier(null);
    setPrintModalMode(activeMode === 'candidatos' ? 'candidatos' : 'vacantes');
    setIsPrintModalOpen(true);
  };

  const handleOpenCandidateDossier = () => {
    if (selectedCandidateIds.length === 1) {
      const single = CANDIDATES_REPORT_DATA.find((c) => c.id === selectedCandidateIds[0]) || null;
      setSingleCandidateForDossier(single);
      setPrintModalMode('dossier_individual');
    } else {
      setSingleCandidateForDossier(null);
      setPrintModalMode('dossier_comparativo');
    }
    setIsPrintModalOpen(true);
  };

  const handleOpenIndividualDossier = (cand: CandidateReportRow) => {
    setSingleCandidateForDossier(cand);
    setPrintModalMode('dossier_individual');
    setIsPrintModalOpen(true);
  };

  const candidatesForPrint = singleCandidateForDossier
    ? [singleCandidateForDossier]
    : selectedCandidateIds.length > 0
    ? CANDIDATES_REPORT_DATA.filter((c) => selectedCandidateIds.includes(c.id))
    : filteredCandidates;

  const totalActiveFilterCount =
    selectedZonas.length +
    selectedEtapas.length +
    selectedMaterias.length +
    selectedEstados.length +
    selectedIdiomas.length;

  return (
    <div className="space-y-6">
      {/* =========================================================================
          1. BARRA SUPERIOR DE CONTROL Y NAVEGACIÓN DEL MÓDULO
         ========================================================================= */}
      <div className="bg-white p-4 sm:p-6 rounded-3xl border border-neutral-200 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Main Mode Tabs Switcher */}
          <div className="flex items-center gap-1.5 bg-neutral-100 p-1.5 rounded-2xl border border-neutral-200/80 shadow-2xs">
            {(
              [
                { id: 'candidatos', label: 'Listados de Candidatos', icon: Users },
                { id: 'vacantes', label: 'Listados de Vacantes', icon: Briefcase },
                { id: 'analitica', label: 'Informes y Analítica', icon: BarChart3 }
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const isSelected = activeMode === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveMode(tab.id)}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-neutral-700 hover:text-neutral-950 hover:bg-neutral-200/60'
                  }`}
                >
                  <Icon className="w-4 h-4" />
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
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-bold transition-all shadow-xs cursor-pointer active:scale-98"
              title="Generar vista previa en papel A4 membretado"
            >
              <Printer className="w-3.5 h-3.5 text-amber-300" />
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
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold transition-all shadow-xs cursor-pointer active:scale-98"
                title={
                  activeMode === 'candidatos'
                    ? 'Seleccionar columnas e imprimir candidatos en horizontal (A4 Landscape)'
                    : 'Seleccionar columnas e imprimir listado de vacantes en horizontal (A4 Landscape)'
                }
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-amber-300" />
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
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition-all shadow-xs cursor-pointer active:scale-98"
              title="Exportar datos a formato tabular compatible con Excel"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-200" />
              <span>Exportar Excel</span>
            </button>

            {/* Enviar Reporte por Email */}
            <button
              onClick={() => setIsScheduleModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-200 text-xs font-bold transition-all shadow-xs cursor-pointer"
              title="Configurar envío periódico por correo a Dirección"
            >
              <Mail className="w-3.5 h-3.5 text-blue-700" />
              <span>Programar</span>
            </button>
          </div>
        </div>

        {/* Global Search & Saved Filter Templates Bar */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center pt-3 border-t border-neutral-100">
          {/* Intelligent Global Search Input */}
          <div className="md:col-span-6 relative">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-3" />
            <input
              type="text"
              placeholder="Buscar por nombre, DNI, ref (#01/2026), etapa, asignatura o colegio..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-3 py-2 text-xs sm:text-sm font-medium rounded-xl border border-neutral-300 focus:outline-none focus:border-blue-600 text-neutral-900 bg-neutral-50/70 shadow-2xs placeholder:text-neutral-400"
            />
          </div>

          {/* Plantillas de Filtro Guardadas Selector */}
          <div className="md:col-span-3">
            <select
              value={activeTemplateId || ''}
              onChange={(e) => {
                const found = savedTemplates.find((t) => t.id === e.target.value);
                if (found) handleApplyTemplate(found);
              }}
              className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-neutral-300 focus:outline-none focus:border-blue-600 bg-white text-neutral-900 shadow-2xs cursor-pointer"
            >
              <option value="">📂 Plantilla Guardada...</option>
              {savedTemplates.map((t) => (
                <option key={t.id} value={t.id}>
                  ⭐ {t.name}
                </option>
              ))}
            </select>
          </div>

          {/* Guardar Filtros como Plantilla Button */}
          <div className="md:col-span-3">
            <button
              onClick={() => setIsSaveTemplateModalOpen(true)}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-blue-900 text-xs font-bold transition-all cursor-pointer shadow-2xs"
            >
              <Bookmark className="w-3.5 h-3.5 text-blue-700" />
              <span>Guardar Plantilla</span>
            </button>
          </div>
        </div>
      </div>

      {/* =========================================================================
          2. PANEL DE FILTROS Y TAXONOMÍAS DINÁMICAS (Compacto y Desplegable)
         ========================================================================= */}
      <div className="bg-white p-4 sm:p-5 rounded-3xl border border-neutral-200 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-blue-600" />
            <h3 className="font-extrabold text-xs uppercase tracking-wider text-neutral-900">
              Filtros y Taxonomías
            </h3>
            {totalActiveFilterCount > 0 ? (
              <span className="text-[10px] font-mono font-black px-2 py-0.5 rounded-full bg-blue-600 text-white">
                {totalActiveFilterCount} activos
              </span>
            ) : (
              <span className="text-[10px] text-neutral-400 font-medium hidden sm:inline">
                (Sedes, Etapas, Materias, Idiomas y Estados)
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            {totalActiveFilterCount > 0 && (
              <button
                onClick={handleResetFilters}
                className="text-xs font-bold text-blue-600 hover:underline cursor-pointer"
              >
                Limpiar filtros
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsFiltersExpanded(!isFiltersExpanded)}
              className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-neutral-100 hover:bg-neutral-200 text-neutral-700 transition-colors cursor-pointer"
            >
              <span>{isFiltersExpanded ? 'Ocultar panel' : 'Desplegar filtros'}</span>
              {isFiltersExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Dynamic Filters Content (Expandable or always visible if active filters) */}
        {(isFiltersExpanded || totalActiveFilterCount > 0) && (
          <div className="pt-3 border-t border-neutral-100 space-y-3.5 animate-in fade-in duration-150">
            {/* 1. Zonas / Sedes */}
            <div>
              <span className="text-[10px] font-bold uppercase text-neutral-400 tracking-wider block mb-1.5">
                Zonas y Sedes:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {TAXONOMY_ZONAS.map((tag) => {
                  const active = selectedZonas.includes(tag.id);
                  return (
                    <button
                      key={tag.id}
                      onClick={() => toggleTaxonomy('zona', tag.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${
                        active
                          ? `${tag.colorBg} ${tag.colorBorder} ${tag.colorText} shadow-2xs`
                          : 'border-neutral-200 bg-neutral-50/70 text-neutral-700 hover:bg-white'
                      }`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${active ? 'bg-blue-600' : 'bg-neutral-400'}`} />
                      <span>{tag.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Etapas Educativas */}
            <div>
              <span className="text-[10px] font-bold uppercase text-neutral-400 tracking-wider block mb-1.5">
                Etapas Educativas:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {TAXONOMY_ETAPAS.map((tag) => {
                  const active = selectedEtapas.includes(tag.id);
                  return (
                    <button
                      key={tag.id}
                      onClick={() => toggleTaxonomy('etapa', tag.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${
                        active
                          ? `${tag.colorBg} ${tag.colorBorder} ${tag.colorText} shadow-2xs`
                          : 'border-neutral-200 bg-neutral-50/70 text-neutral-700 hover:bg-white'
                      }`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${active ? 'bg-current' : 'bg-neutral-400'}`} />
                      <span>{tag.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Materias, Idiomas & Estados en fila responsive amplia para que no se apelotonen */}
            <div className="space-y-3 pt-2 border-t border-neutral-100">
              {/* Materias */}
              <div>
                <span className="text-[10px] font-bold uppercase text-neutral-400 tracking-wider block mb-1.5">
                  Departamentos y Materias:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {TAXONOMY_MATERIAS.map((tag) => {
                    const active = selectedMaterias.includes(tag.id);
                    return (
                      <button
                        key={tag.id}
                        onClick={() => toggleTaxonomy('materia', tag.id)}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition-all cursor-pointer ${
                          active
                            ? `${tag.colorBg} ${tag.colorBorder} ${tag.colorText} shadow-2xs`
                            : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
                        }`}
                      >
                        {tag.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Idiomas y Estados en 2 columnas */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* Idiomas */}
                <div>
                  <span className="text-[10px] font-bold uppercase text-neutral-400 tracking-wider block mb-1.5">
                    Idiomas Acreditados:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {TAXONOMY_IDIOMAS.map((tag) => {
                      const active = selectedIdiomas.includes(tag.id);
                      return (
                        <button
                          key={tag.id}
                          onClick={() => toggleTaxonomy('idioma', tag.id)}
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition-all cursor-pointer ${
                            active
                              ? `${tag.colorBg} ${tag.colorBorder} ${tag.colorText} shadow-2xs`
                              : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
                          }`}
                        >
                          {tag.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Estados */}
                <div>
                  <span className="text-[10px] font-bold uppercase text-neutral-400 tracking-wider block mb-1.5">
                    Estado en el Proceso:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {TAXONOMY_ESTADOS.map((tag) => {
                      const active = selectedEstados.includes(tag.id);
                      return (
                        <button
                          key={tag.id}
                          onClick={() => toggleTaxonomy('estado', tag.id)}
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition-all cursor-pointer ${
                            active
                              ? `${tag.colorBg} ${tag.colorBorder} ${tag.colorText} shadow-2xs`
                              : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
                          }`}
                        >
                          {tag.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* =========================================================================
          3. VISTA DE LISTADOS DE CANDIDATOS E INFORMES DE PERSONAL
         ========================================================================= */}
      {activeMode === 'candidatos' && (
        <div className="space-y-4">
          {/* Floating Batch Actions Bar when candidates are selected */}
          {selectedCandidateIds.length > 0 && (
            <div className="p-4 rounded-2xl bg-blue-900 text-white flex flex-wrap items-center justify-between gap-4 shadow-lg animate-in fade-in slide-in-from-top-2">
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-xl bg-blue-800 flex items-center justify-center font-mono font-black text-sm">
                  {selectedCandidateIds.length}
                </span>
                <div>
                  <span className="font-black text-sm block">
                    {selectedCandidateIds.length === 1 ? '1 candidato seleccionado' : `${selectedCandidateIds.length} candidatos seleccionados`}
                  </span>
                  <span className="text-xs text-blue-200 font-medium">
                    Listos para procesar acciones en lote y generar dossier conjunto
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={handleOpenCandidateDossier}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-neutral-950 text-xs font-black transition-all shadow-xs cursor-pointer active:scale-98"
                  title="Generar dosier oficial del candidato"
                >
                  <FileText className="w-4 h-4" />
                  <span>Generar dosier del candidato</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsHorizontalPrintOpen(true)}
                  className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-black transition-all shadow-xs cursor-pointer active:scale-98"
                  title="Imprimir selección en formato horizontal eligiendo columnas"
                >
                  <SlidersHorizontal className="w-4 h-4 text-amber-300" />
                  <span>Listado Horizontal por Campos</span>
                </button>

                <button
                  onClick={handleExportCsv}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-600 text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Exportar Selección</span>
                </button>

                <button
                  onClick={() => setSelectedCandidateIds([])}
                  className="text-xs font-bold text-blue-300 hover:text-white underline cursor-pointer"
                >
                  Desmarcar todos
                </button>
              </div>
            </div>
          )}

          {/* Candidates Table */}
          <div className="bg-white rounded-3xl border border-neutral-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[1000px]">
                <thead>
                  <tr className="text-[10px] font-black uppercase tracking-wider text-neutral-500 bg-neutral-100/90 border-b border-neutral-200 select-none">
                    <th className="py-2.5 pl-4 pr-2 w-8">
                      <button
                        type="button"
                        onClick={handleToggleSelectAllCandidates}
                        className="cursor-pointer"
                      >
                        {selectedCandidateIds.length === filteredCandidates.length && filteredCandidates.length > 0 ? (
                          <CheckSquare className="w-3.5 h-3.5 text-blue-600" />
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
                    filteredCandidates.map((cand) => {
                      const isSelected = selectedCandidateIds.includes(cand.id);
                      const etapaTag = TAXONOMY_ETAPAS.find((t) => t.id === cand.etapa);
                      const estadoTag = TAXONOMY_ESTADOS.find((t) => t.id === cand.estado) || TAXONOMY_ESTADOS[0];

                      return (
                        <tr
                          key={cand.id}
                          className={`hover:bg-blue-50/40 transition-colors cursor-pointer ${
                            isSelected ? 'bg-blue-50/60' : ''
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
                                <CheckSquare className="w-3.5 h-3.5 text-blue-600" />
                              ) : (
                                <Square className="w-3.5 h-3.5 text-neutral-400" />
                              )}
                            </button>
                          </td>

                          {/* Ref & Nombre */}
                          <td className="py-2 px-3">
                            <div className="flex items-center gap-2">
                              <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-blue-700 to-indigo-600 text-white font-black text-[10px] flex items-center justify-center shrink-0">
                                {cand.nombre.split(' ').map((n) => n[0]).slice(0, 2).join('')}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-mono font-bold text-[9px] px-1 py-0.2 rounded bg-neutral-100 border border-neutral-200 text-neutral-700">
                                    {cand.refId}
                                  </span>
                                  <h4 className="font-bold text-xs text-neutral-900 leading-tight truncate max-w-[170px]">
                                    {cand.nombre}
                                  </h4>
                                </div>
                                <span className="text-[10px] text-neutral-400 font-mono block mt-0.5">
                                  DNI: {cand.dni} · Exp: {cand.experienciaAnios} a.
                                </span>
                              </div>
                            </div>
                          </td>

                          {/* Taxonomías: Etapa & Asignatura */}
                          <td className="py-2 px-3">
                            <div className="flex flex-col gap-0.5">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border leading-none ${etapaTag?.colorBg} ${etapaTag?.colorText} ${etapaTag?.colorBorder}`}>
                                  {cand.etapa}
                                </span>
                                <span className="text-[11px] font-semibold text-neutral-900 leading-tight">
                                  {cand.asignatura}
                                </span>
                              </div>
                              <span className="text-[10px] text-neutral-400 font-normal truncate max-w-[180px]">
                                {cand.titulacionPrincipal}
                              </span>
                            </div>
                          </td>

                          {/* Sede / Zona */}
                          <td className="py-2 px-3">
                            <div className="text-[11px] text-neutral-800 font-semibold leading-tight">
                              <span className="block truncate max-w-[160px]">{cand.colegioPreferente.split('(')[0].trim()}</span>
                              <span className="text-[10px] text-neutral-400 font-normal block">{cand.colegioPreferente.split('(')[1]?.replace(')', '')}</span>
                            </div>
                          </td>

                          {/* Baremo / Estrellas */}
                          <td className="py-2 px-2.5 text-center whitespace-nowrap">
                            <span className="inline-flex items-center gap-1 font-mono font-bold text-xs text-neutral-900 bg-amber-50 border border-amber-300 px-1.5 py-0.5 rounded-md">
                              <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                              <span>{cand.puntuacion}</span>
                            </span>
                          </td>

                          {/* Idiomas */}
                          <td className="py-2 px-2.5">
                            <div className="flex flex-wrap gap-1">
                              {cand.idiomas.map((i) => (
                                <span key={i} className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-900 border border-emerald-200">
                                  {i}
                                </span>
                              ))}
                              {cand.deca && (
                                <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-purple-50 text-purple-900 border border-purple-200">
                                  DECA
                                </span>
                              )}
                            </div>
                          </td>

                          {/* Estado */}
                          <td className="py-2 px-2.5 whitespace-nowrap">
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold border ${estadoTag.colorBg} ${estadoTag.colorText} ${estadoTag.colorBorder}`}>
                              <span>{cand.estado}</span>
                            </span>
                          </td>

                          {/* Acciones */}
                          <td className="py-2 pl-2.5 pr-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => handleOpenIndividualDossier(cand)}
                                className="px-2 py-0.5 rounded-lg border border-neutral-300 hover:bg-neutral-100 text-neutral-700 text-[10px] font-bold transition-colors flex items-center gap-1 cursor-pointer shadow-2xs"
                                title="Configurar e imprimir Dossier A4 individual"
                              >
                                <Printer className="w-3 h-3 text-blue-600" />
                                <span>Dossier</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => onOpenCandidateProfile && onOpenCandidateProfile(cand.id)}
                                className="p-1 text-neutral-500 hover:text-blue-600 rounded hover:bg-neutral-100 transition-colors cursor-pointer"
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
          </div>
        </div>
      )}

      {/* =========================================================================
          4. VISTA DE LISTADOS Y RECORRIDO DE VACANTES (REPORTES EJECUTIVOS)
         ========================================================================= */}
      {activeMode === 'vacantes' && (
        <div className="space-y-4">
          <div className="bg-white rounded-3xl border border-neutral-200 shadow-xs overflow-hidden">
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
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-900 border border-purple-200 text-xs font-bold transition-all cursor-pointer shadow-2xs"
                  title="Imprimir vacantes en formato horizontal eligiendo columnas"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-purple-700" />
                  <span>Vacantes (Horizontal)</span>
                </button>
                <span className="text-xs font-mono font-bold text-blue-900 bg-blue-50 px-2.5 py-1 rounded-xl border border-blue-200">
                  {filteredVacancies.length} Convocatorias
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[1000px]">
                <thead>
                  <tr className="text-[10px] font-black uppercase tracking-wider text-neutral-500 bg-neutral-100/90 border-b border-neutral-200 select-none">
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
                              <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border inline-block leading-none ${etapaTag?.colorBg} ${etapaTag?.colorText} ${etapaTag?.colorBorder}`}>
                                {vac.etapa}
                              </span>
                              {vac.colegio.includes('(') && (
                                <span className="text-[10px] text-neutral-400 font-normal truncate max-w-[130px]">
                                  {vac.colegio.split('(')[1]?.replace(')', '')}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-2 px-3 font-semibold text-xs text-neutral-950 leading-tight">
                          {vac.puesto}
                        </td>
                        <td className="py-2 px-2.5 text-[11px] text-neutral-600 font-normal whitespace-nowrap">
                          {vac.motivoCobertura}
                        </td>
                        <td className="py-2 px-2 text-center font-mono font-bold whitespace-nowrap">
                          <span className={`px-1.5 py-0.5 rounded text-[10px] inline-block ${
                            vac.diasAbierta > 20 ? 'bg-amber-100 text-amber-900 font-bold border border-amber-200' : 'bg-neutral-100 text-neutral-700'
                          }`}>
                            {vac.diasAbierta} d
                          </span>
                        </td>
                        <td className="py-2 px-2 text-center font-mono font-bold text-xs text-blue-900 whitespace-nowrap">
                          <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-800 font-bold text-[11px]">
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
                            <span className="text-[10px] text-neutral-400 italic">En criba</span>
                          )}
                        </td>
                        <td className="py-2 px-2.5 whitespace-nowrap">
                          <span className="text-[10px] font-bold text-neutral-800 px-2 py-0.5 rounded-md bg-neutral-100 border border-neutral-200">
                            {vac.estado}
                          </span>
                        </td>
                        <td className="py-2 pl-2 pr-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={handleOpenPrintListado}
                              className="px-2 py-0.5 rounded-lg border border-neutral-300 hover:bg-neutral-100 text-[10px] font-bold transition-colors cursor-pointer flex items-center gap-1 shadow-2xs"
                              title="Imprimir informe de vacante"
                            >
                              <Printer className="w-3 h-3 text-blue-600" />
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
      {activeMode === 'analitica' && (
        <div className="space-y-6">
          {/* Top KPI row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            <div className="bg-white p-6 rounded-3xl border-2 border-neutral-200/90 shadow-xs flex items-center justify-between">
              <div>
                <span className="text-xs font-black uppercase text-neutral-500 tracking-wider">
                  Tiempo Medio de Resolución (Time-to-Hire)
                </span>
                <span className="text-3xl sm:text-4xl font-black text-neutral-950 block mt-1 font-sans">
                  18.5 días
                </span>
                <span className="text-xs font-bold text-emerald-700">
                  ↓ 3 días menos que el curso anterior
                </span>
              </div>
              <div className="w-13 h-13 rounded-2xl bg-blue-100 text-blue-700 flex items-center justify-center">
                <Clock className="w-6 h-6" />
              </div>
            </div>

            <div className="bg-white p-6 rounded-3xl border-2 border-neutral-200/90 shadow-xs flex items-center justify-between">
              <div>
                <span className="text-xs font-black uppercase text-neutral-500 tracking-wider">
                  Tasa de Conversión General
                </span>
                <span className="text-3xl sm:text-4xl font-black text-neutral-950 block mt-1 font-sans">
                  5.6 %
                </span>
                <span className="text-xs font-bold text-blue-700">
                  De 10 candidaturas a 1 contratación
                </span>
              </div>
              <div className="w-13 h-13 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                <TrendingUp className="w-6 h-6" />
              </div>
            </div>

            <div className="bg-white p-6 rounded-3xl border-2 border-neutral-200/90 shadow-xs flex items-center justify-between">
              <div>
                <span className="text-xs font-black uppercase text-neutral-500 tracking-wider">
                  Aceptación de Oferta Docente
                </span>
                <span className="text-3xl sm:text-4xl font-black text-neutral-950 block mt-1 font-sans">
                  94.2 %
                </span>
                <span className="text-xs font-bold text-purple-700">
                  Alta afinidad con ideario educativo
                </span>
              </div>
              <div className="w-13 h-13 rounded-2xl bg-purple-100 text-purple-700 flex items-center justify-center">
                <Award className="w-6 h-6" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Gráfico de Embudo (Funnel de Selección) */}
            <div className="lg:col-span-6 bg-white p-6 sm:p-7 rounded-3xl border-2 border-neutral-200/90 shadow-xs space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
                <div>
                  <h4 className="text-lg font-black text-neutral-950">
                    Embudo de Selección Curricular (Recorrido)
                  </h4>
                  <p className="text-xs text-neutral-500 font-medium">
                    Ratio de conversión en cada fase del proceso de reclutamiento docente
                  </p>
                </div>
                <span className="text-xs font-mono font-black text-blue-700 bg-blue-100 px-2.5 py-1 rounded-lg">
                  10 Total
                </span>
              </div>

              {/* Visual Funnel Bars */}
              <div className="space-y-4 pt-2">
                {[
                  { stage: '1. Candidaturas Recibidas', count: FUNNEL_STATS.candidaturasRecibidas, pct: 100, color: 'bg-blue-600', text: '10 CVs' },
                  { stage: '2. Preseleccionados (Criba Requisitos)', count: FUNNEL_STATS.preseleccionados, pct: 80, color: 'bg-indigo-600', text: '8 Docentes (80%)' },
                  { stage: '3. Entrevistados y Pruebas Didácticas', count: FUNNEL_STATS.entrevistados, pct: 60, color: 'bg-amber-500', text: '6 Citados (60%)' },
                  { stage: '4. Finalistas (Deliberación Dirección)', count: FUNNEL_STATS.finalistas, pct: 30, color: 'bg-purple-600', text: '3 Finalistas (30%)' },
                  { stage: '5. Contratados e Incorporados', count: FUNNEL_STATS.contratados, pct: 10, color: 'bg-emerald-600', text: '1 Incorporación (10%)' },
                ].map((step, idx) => (
                  <div key={idx} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-black">
                      <span className="text-neutral-800">{step.stage}</span>
                      <span className="font-mono text-neutral-950">{step.text}</span>
                    </div>
                    <div className="w-full h-7 bg-neutral-100 rounded-xl overflow-hidden p-0.5 border border-neutral-200">
                      <div
                        className={`h-full rounded-lg transition-all duration-500 flex items-center justify-end pr-2 text-[10px] font-black text-white ${step.color}`}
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
            <div className="lg:col-span-6 bg-white p-6 sm:p-7 rounded-3xl border-2 border-neutral-200/90 shadow-xs space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
                <div>
                  <h4 className="text-lg font-black text-neutral-950">
                    Distribución de Motivos de Convocatoria
                  </h4>
                  <p className="text-xs text-neutral-500 font-medium">
                    Causas laborales de apertura de plazas en la red escolar
                  </p>
                </div>
                <PieIcon className="w-5 h-5 text-blue-600" />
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
                    <span className="text-[10px] font-bold text-neutral-500 uppercase">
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

            {/* Gráfico Comparativo por Centros/Zonas (Time-to-Hire) */}
            <div className="lg:col-span-12 bg-white p-6 sm:p-7 rounded-3xl border-2 border-neutral-200/90 shadow-xs space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
                <div>
                  <h4 className="text-lg font-black text-neutral-950">
                    Comparativa de Cobertura y Eficiencia por Zona Colegial
                  </h4>
                  <p className="text-xs text-neutral-500 font-medium">
                    Tiempo medio de incorporación y satisfacción del equipo directivo
                  </p>
                </div>
                <Building className="w-5 h-5 text-blue-600" />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                {TIME_TO_HIRE_BY_ZONE.map((z, idx) => (
                  <div key={idx} className="p-4 rounded-2xl border-2 border-neutral-200 bg-neutral-50/60 space-y-2">
                    <h5 className="font-black text-sm text-neutral-950">
                      {z.zona}
                    </h5>
                    <div className="flex items-baseline gap-2">
                      <span className="text-2xl font-black text-blue-900 font-sans">
                        {z.promedioDias}
                      </span>
                      <span className="text-xs text-neutral-500 font-bold">días media</span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-neutral-600 pt-1 border-t border-neutral-200">
                      <span>{z.vacantesCubiertas} vacantes cubiertas</span>
                      <span className="font-bold text-emerald-700">{z.satisfaccion} satisfacción</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Guardar Plantilla de Búsqueda */}
      {isSaveTemplateModalOpen && (
        <div className="fixed inset-0 z-50 bg-neutral-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border-2 border-neutral-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-200">
              <div className="flex items-center gap-2">
                <BookmarkCheck className="w-5 h-5 text-blue-600" />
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
                  className="w-full px-3.5 py-3 text-sm font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 bg-white text-neutral-950"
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
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black transition-all cursor-pointer shadow-xs"
                >
                  Guardar Plantilla
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Visor de Vista Previa de Impresión (Print Preview A4) */}
      <PrintPreviewModal
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        reportType={printModalMode}
        selectedCandidates={candidatesForPrint}
        selectedVacancies={filteredVacancies}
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
