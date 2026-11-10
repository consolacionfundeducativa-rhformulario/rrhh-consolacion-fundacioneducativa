import React, { useState, useMemo } from 'react';
import {
  Archive,
  FolderArchive,
  Search,
  Filter,
  Calendar,
  Building,
  Users,
  Briefcase,
  AlertCircle,
  Clock,
  RotateCcw,
  Eye,
  Printer,
  Download,
  Plus,
  Info,
  CheckCircle2,
  X,
  FileText,
  ShieldCheck,
  Sparkles,
  ChevronRight,
  ArrowUpRight,
  Layers,
  HelpCircle,
  SlidersHorizontal,
  Trash2
} from 'lucide-react';
import {
  ThemeConfig,
  Candidate,
  VacancyItem,
  VacancyEtapa,
  GenericArchiveItem,
  ArchiveRecordVacancy,
  ArchiveRecordCandidate,
  MotivoArchivoVacante,
  MotivoArchivoCandidato
} from '../../types';
import {
  CURSOS_ESCOLARES,
  ANIOS_NATURALES,
  MOTIVOS_VACANTES_CONFIG,
  MOTIVOS_CANDIDATOS_CONFIG,
  INITIAL_ARCHIVED_VACANCIES,
  INITIAL_ARCHIVED_CANDIDATES,
  toGenericArchiveItems,
  ARCHIVE_BEST_PRACTICES
} from '../../data/archiveMock';
import { LISTA_COLEGIOS } from '../../data/vacanciesMock';

interface ArchiveViewProps {
  theme: ThemeConfig;
  onBackToPanel: () => void;
  activeCandidates: Candidate[];
  activeVacancies: VacancyItem[];
  onArchiveCandidate?: (cand: Candidate, curso: string, motivo: MotivoArchivoCandidato, observaciones: string) => void;
  onArchiveVacancy?: (vac: VacancyItem, curso: string, motivo: MotivoArchivoVacante, observaciones: string) => void;
  onReactivateCandidate?: (candidateId: string) => void;
  onReactivateVacancy?: (vacancyId: string) => void;
}

export const ArchiveView: React.FC<ArchiveViewProps> = ({
  theme,
  onBackToPanel,
  activeCandidates,
  activeVacancies,
  onArchiveCandidate,
  onArchiveVacancy,
  onReactivateCandidate,
  onReactivateVacancy
}) => {
  // Store of archived items
  const [archivedVacancies, setArchivedVacancies] = useState<ArchiveRecordVacancy[]>(INITIAL_ARCHIVED_VACANCIES);
  const [archivedCandidates, setArchivedCandidates] = useState<ArchiveRecordCandidate[]>(INITIAL_ARCHIVED_CANDIDATES);

  // Filters
  const [activeTabType, setActiveTabType] = useState<'all' | 'vacante' | 'candidato'>('all');
  const [selectedCurso, setSelectedCurso] = useState<string>('all');
  const [selectedAnio, setSelectedAnio] = useState<string>('all');
  const [selectedMotivoCategoria, setSelectedMotivoCategoria] = useState<string>('all');
  const [selectedColegio, setSelectedColegio] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals
  const [isNewArchiveModalOpen, setIsNewArchiveModalOpen] = useState(false);
  const [isBulkWizardOpen, setIsBulkWizardOpen] = useState(false);
  const [isProposalsModalOpen, setIsProposalsModalOpen] = useState(false);
  const [selectedItemForDetail, setSelectedItemForDetail] = useState<GenericArchiveItem | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Form state for New Archive Modal
  const [archiveTargetType, setArchiveTargetType] = useState<'vacante' | 'candidato'>('vacante');
  const [selectedTargetId, setSelectedTargetId] = useState<string>('');
  const [targetCurso, setTargetCurso] = useState<string>('2026/27');
  const [targetAnio, setTargetAnio] = useState<number>(2026);
  const [targetMotivoVacante, setTargetMotivoVacante] = useState<MotivoArchivoVacante>('vencida_plazo');
  const [targetMotivoCandidato, setTargetMotivoCandidato] = useState<MotivoArchivoCandidato>('descartado_criba');
  const [targetObservaciones, setTargetObservaciones] = useState<string>('');

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3800);
  };

  // Convert to generic items list
  const allGenericItems = useMemo(() => {
    return toGenericArchiveItems(archivedVacancies, archivedCandidates);
  }, [archivedVacancies, archivedCandidates]);

  // Filtered items
  const filteredItems = useMemo(() => {
    return allGenericItems.filter((item) => {
      // Type
      if (activeTabType !== 'all' && item.type !== activeTabType) return false;

      // Curso escolar
      if (selectedCurso !== 'all' && item.cursoEscolar !== selectedCurso) return false;

      // Año natural
      if (selectedAnio !== 'all' && String(item.anioNatural) !== selectedAnio) return false;

      // Motivo categoria
      if (selectedMotivoCategoria !== 'all') {
        if (selectedMotivoCategoria === 'vencida' && item.motivoCategoria !== 'vencida') return false;
        if (selectedMotivoCategoria === 'anulada' && item.motivoCategoria !== 'anulada') return false;
        if (selectedMotivoCategoria === 'cubierta' && item.motivoCategoria !== 'cubierta') return false;
        if (selectedMotivoCategoria === 'descartada' && item.motivoCategoria !== 'descartada') return false;
        if (selectedMotivoCategoria === 'rgpd' && item.motivoCategoria !== 'rgpd') return false;
      }

      // Colegio
      if (selectedColegio !== 'all' && !item.colegio.includes(selectedColegio)) return false;

      // Search query
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesTitle = item.title.toLowerCase().includes(query);
        const matchesRef = item.refCode.toLowerCase().includes(query);
        const matchesSub = item.subTitle.toLowerCase().includes(query);
        const matchesColegio = item.colegio.toLowerCase().includes(query);
        const matchesMotivo = item.motivoLabel.toLowerCase().includes(query);
        const matchesObs = item.observaciones?.toLowerCase().includes(query) || false;
        if (!matchesTitle && !matchesRef && !matchesSub && !matchesColegio && !matchesMotivo && !matchesObs) {
          return false;
        }
      }

      return true;
    });
  }, [allGenericItems, activeTabType, selectedCurso, selectedAnio, selectedMotivoCategoria, selectedColegio, searchQuery]);

  // Counts for KPIs
  const totalCount = allGenericItems.length;
  const vacCount = archivedVacancies.length;
  const candCount = archivedCandidates.length;
  const cursosCount = Array.from(new Set(allGenericItems.map((i) => i.cursoEscolar))).length;

  // Reactivate / Restore
  const handleReactivateItem = (item: GenericArchiveItem) => {
    if (item.type === 'vacante') {
      const vac = archivedVacancies.find((v) => v.id === item.id);
      if (vac) {
        setArchivedVacancies(archivedVacancies.filter((v) => v.id !== item.id));
        if (onReactivateVacancy) onReactivateVacancy(vac.vacancyId);
        showToast(`Convocatoria ${vac.codigoConvocatoria} reactivada y transferida al panel activo de Vacantes.`);
      }
    } else {
      const cand = archivedCandidates.find((c) => c.id === item.id);
      if (cand) {
        setArchivedCandidates(archivedCandidates.filter((c) => c.id !== item.id));
        if (onReactivateCandidate) onReactivateCandidate(cand.candidateId);
        showToast(`Expediente de ${cand.candidateName} reactivado e incorporado a la bolsa activa de Candidatos.`);
      }
    }
  };

  // Submit manual archive
  const handleExecuteArchive = (e: React.FormEvent) => {
    e.preventDefault();
    if (archiveTargetType === 'vacante') {
      const targetVac = activeVacancies.find((v) => v.id === selectedTargetId) || activeVacancies[0];
      if (!targetVac) {
        showToast('No hay ninguna vacante activa seleccionada para archivar.');
        return;
      }
      const motivoConfig = MOTIVOS_VACANTES_CONFIG[targetMotivoVacante];
      const newArchivedVac: ArchiveRecordVacancy = {
        id: `arch-vac-${Date.now()}`,
        vacancyId: targetVac.id,
        codigoConvocatoria: targetVac.numRegistro,
        puestoVacante: targetVac.puestoVacante,
        colegio: targetVac.nombreColegio,
        etapa: targetVac.etapa,
        asignatura: targetVac.nombreAsignatura,
        cursoEscolar: targetCurso,
        anioNatural: targetAnio,
        fechaArchivo: new Date().toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' }),
        motivoArchivo: targetMotivoVacante,
        motivoLabel: motivoConfig.label,
        postulantesHistoricos: targetVac.totalCandidatos || 0,
        observaciones: targetObservaciones || 'Archivado manualmente desde el módulo de Archivo.'
      };

      setArchivedVacancies([newArchivedVac, ...archivedVacancies]);
      if (onArchiveVacancy) {
        onArchiveVacancy(targetVac, targetCurso, targetMotivoVacante, targetObservaciones);
      }
      showToast(`Convocatoria ${targetVac.numRegistro} archivada con éxito para el Curso ${targetCurso}.`);
    } else {
      const targetCand = activeCandidates.find((c) => c.id === selectedTargetId) || activeCandidates[0];
      if (!targetCand) {
        showToast('No hay ningún candidato activo seleccionado para archivar.');
        return;
      }
      const motivoConfig = MOTIVOS_CANDIDATOS_CONFIG[targetMotivoCandidato];
      const newArchivedCand: ArchiveRecordCandidate = {
        id: `arch-cand-${Date.now()}`,
        candidateId: targetCand.id,
        candidateName: targetCand.name,
        email: targetCand.email,
        phone: targetCand.phone,
        specialty: targetCand.specialty,
        department: targetCand.department,
        colegioPreferente: 'Colegio Consolación',
        puntuacion: targetCand.rating,
        cursoEscolar: targetCurso,
        anioNatural: targetAnio,
        fechaArchivo: new Date().toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' }),
        motivoArchivo: targetMotivoCandidato,
        motivoLabel: motivoConfig.label,
        observaciones: targetObservaciones || 'Archivado manualmente desde el módulo de Archivo.'
      };

      setArchivedCandidates([newArchivedCand, ...archivedCandidates]);
      if (onArchiveCandidate) {
        onArchiveCandidate(targetCand, targetCurso, targetMotivoCandidato, targetObservaciones);
      }
      showToast(`Candidato/a ${targetCand.name} archivado con éxito para el Curso ${targetCurso}.`);
    }

    setIsNewArchiveModalOpen(false);
    setSelectedTargetId('');
    setTargetObservaciones('');
  };

  // Export CSV
  const handleExportArchiveCsv = () => {
    const headers = [
      'Tipo Registro',
      'Código / Ref',
      'Puesto / Candidato',
      'Detalle Especialidad',
      'Colegio / Sede',
      'Curso Escolar',
      'Año Natural',
      'Motivo de Archivo',
      'Categoría',
      'Fecha de Archivo',
      'Observaciones'
    ];

    const rows = filteredItems.map((item) => [
      item.type === 'vacante' ? 'Vacante' : 'Candidato',
      `"${item.refCode}"`,
      `"${item.title}"`,
      `"${item.subTitle}"`,
      `"${item.colegio}"`,
      `"${item.cursoEscolar}"`,
      item.anioNatural,
      `"${item.motivoLabel}"`,
      `"${item.motivoCategoria}"`,
      `"${item.fechaArchivo}"`,
      `"${item.observaciones || ''}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + [headers.join(';'), ...rows.map((e) => e.join(';'))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `archivo_historico_claustro_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();

    showToast(`Descargado informe histórico con ${filteredItems.length} registros para Microsoft Excel.`);
  };

  // Print view
  const handlePrintArchive = () => {
    window.print();
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 px-5 py-3.5 rounded-2xl bg-neutral-950 text-white text-xs sm:text-sm font-bold shadow-2xl flex items-center gap-3 animate-in fade-in slide-in-from-bottom-3 border border-neutral-700">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* 1. Header Banner */}
      <div className="bg-white rounded-3xl p-6 sm:p-7 border-2 border-neutral-200/90 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-amber-100 text-amber-900 font-black text-xs inline-flex items-center gap-1.5">
              <FolderArchive className="w-4 h-4 text-amber-800" />
              <span>ARCHIVO HISTÓRICO & CURSOS ACADÉMICOS</span>
            </span>
            <span className="px-2.5 py-1 rounded-xl text-[11px] font-mono font-bold bg-neutral-100 text-neutral-700 border border-neutral-200">
              RGPD / Auditoría
            </span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-neutral-950 tracking-tight font-sans">
            Archivo de Vacantes y Candidatos
          </h2>
          <p className="text-xs sm:text-sm text-neutral-600 font-medium max-w-3xl leading-relaxed">
            Conserva, segmenta y audita el histórico de convocatorias vencidas o anuladas y postulaciones anteriores clasificadas por curso escolar (2023 a 2027), permitiendo su reactivación a un clic.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2.5 flex-wrap shrink-0">
          <button
            type="button"
            onClick={() => setIsProposalsModalOpen(true)}
            className="px-3.5 py-2.5 rounded-2xl bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 text-xs font-bold transition-all cursor-pointer flex items-center gap-2 shadow-2xs"
            title="Ver directrices recomendadas para el archivo de RRHH escolar"
          >
            <Sparkles className="w-4 h-4 text-amber-600" />
            <span>Propuestas de Archivo</span>
          </button>

          <button
            type="button"
            onClick={handleExportArchiveCsv}
            className="px-3.5 py-2.5 rounded-2xl bg-neutral-100 hover:bg-neutral-200 text-neutral-800 border border-neutral-300 text-xs font-bold transition-all cursor-pointer flex items-center gap-2 shadow-2xs"
            title="Exportar archivo histórico en formato CSV"
          >
            <Download className="w-4 h-4 text-neutral-600" />
            <span>Exportar CSV</span>
          </button>

          <button
            type="button"
            onClick={() => setIsNewArchiveModalOpen(true)}
            className="px-4 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black transition-all cursor-pointer flex items-center gap-2 shadow-sm active:scale-98"
          >
            <Plus className="w-4 h-4" />
            <span>Archivar Registro</span>
          </button>
        </div>
      </div>

      {/* 2. KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* KPI 1: Total Archivados */}
        <div className="bg-white rounded-3xl p-5 sm:p-6 border-2 border-neutral-200/90 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-black uppercase text-neutral-500 tracking-wider block">
              TOTAL EXPEDIENTES HISTÓRICOS
            </span>
            <div className="text-3xl font-black text-neutral-950 mt-1 font-sans">
              {totalCount}
            </div>
            <span className="text-xs font-bold text-neutral-500 mt-0.5 block">
              {cursosCount} cursos escolares cubiertos
            </span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
            <Archive className="w-6 h-6" />
          </div>
        </div>

        {/* KPI 2: Vacantes Archivadas */}
        <div className="bg-white rounded-3xl p-5 sm:p-6 border-2 border-amber-100 hover:border-amber-300 shadow-xs flex items-center justify-between transition-all">
          <div>
            <span className="text-[11px] font-black uppercase text-amber-900 tracking-wider block">
              VACANTES HISTÓRICAS
            </span>
            <div className="text-3xl font-black text-neutral-950 mt-1 font-sans">
              {vacCount}
            </div>
            <span className="text-xs font-bold text-amber-700 mt-0.5 block">
              Vencidas, anuladas o cubiertas
            </span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
            <Briefcase className="w-6 h-6" />
          </div>
        </div>

        {/* KPI 3: Candidatos en Histórico */}
        <div className="bg-white rounded-3xl p-5 sm:p-6 border-2 border-blue-100 hover:border-blue-300 shadow-xs flex items-center justify-between transition-all">
          <div>
            <span className="text-[11px] font-black uppercase text-blue-900 tracking-wider block">
              CANDIDATOS EN ARCHIVO
            </span>
            <div className="text-3xl font-black text-neutral-950 mt-1 font-sans">
              {candCount}
            </div>
            <span className="text-xs font-bold text-blue-700 mt-0.5 block">
              Bajas, criba y retención RGPD
            </span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
            <Users className="w-6 h-6" />
          </div>
        </div>

        {/* KPI 4: Cursos Escolares */}
        <div className="bg-white rounded-3xl p-5 sm:p-6 border-2 border-emerald-100 hover:border-emerald-300 shadow-xs flex items-center justify-between transition-all">
          <div>
            <span className="text-[11px] font-black uppercase text-emerald-900 tracking-wider block">
              CURSO EN AUDITORÍA
            </span>
            <div className="text-2xl font-black text-neutral-950 mt-1 font-sans">
              2023 a 2027
            </div>
            <span className="text-xs font-bold text-emerald-700 mt-0.5 block">
              Custodia oficial garantizada
            </span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <Calendar className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* 3. Filters & Segmentation Control Bar */}
      <div className="bg-white p-6 rounded-3xl border-2 border-neutral-200/90 shadow-xs space-y-4">
        {/* Segmented type switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-neutral-100">
          <div className="flex items-center bg-neutral-100 p-1.5 rounded-2xl text-xs font-bold">
            <button
              type="button"
              onClick={() => setActiveTabType('all')}
              className={`px-4 py-2 rounded-xl transition-all cursor-pointer ${
                activeTabType === 'all'
                  ? 'bg-blue-600 text-white shadow-xs font-black'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              Todos los Registros ({totalCount})
            </button>
            <button
              type="button"
              onClick={() => setActiveTabType('vacante')}
              className={`px-4 py-2 rounded-xl transition-all cursor-pointer ${
                activeTabType === 'vacante'
                  ? 'bg-blue-600 text-white shadow-xs font-black'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              Vacantes Archivadas ({vacCount})
            </button>
            <button
              type="button"
              onClick={() => setActiveTabType('candidato')}
              className={`px-4 py-2 rounded-xl transition-all cursor-pointer ${
                activeTabType === 'candidato'
                  ? 'bg-blue-600 text-white shadow-xs font-black'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              Candidatos en Histórico ({candCount})
            </button>
          </div>

          <span className="text-xs font-bold text-neutral-500">
            Mostrando {filteredItems.length} de {totalCount} registros históricos
          </span>
        </div>

        {/* Filters Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-12 gap-3.5">
          {/* Search bar */}
          <div className="md:col-span-4 relative">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-3.5" />
            <input
              type="text"
              placeholder="Buscar por puesto, aspirante, ref o motivo..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-3.5 py-2.5 text-xs font-semibold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 text-neutral-900 bg-neutral-50/60"
            />
          </div>

          {/* Filter by Curso Escolar */}
          <div className="md:col-span-2">
            <select
              value={selectedCurso}
              onChange={(e) => setSelectedCurso(e.target.value)}
              className="w-full px-3 py-2.5 text-xs font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 bg-white text-neutral-900 cursor-pointer"
            >
              <option value="all">Todos los Cursos</option>
              {CURSOS_ESCOLARES.map((c) => (
                <option key={c} value={c}>
                  Curso {c}
                </option>
              ))}
            </select>
          </div>

          {/* Filter by Año Natural */}
          <div className="md:col-span-2">
            <select
              value={selectedAnio}
              onChange={(e) => setSelectedAnio(e.target.value)}
              className="w-full px-3 py-2.5 text-xs font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 bg-white text-neutral-900 cursor-pointer"
            >
              <option value="all">Todos los Años</option>
              {ANIOS_NATURALES.map((a) => (
                <option key={a} value={String(a)}>
                  Año {a}
                </option>
              ))}
            </select>
          </div>

          {/* Filter by Motivo */}
          <div className="md:col-span-2">
            <select
              value={selectedMotivoCategoria}
              onChange={(e) => setSelectedMotivoCategoria(e.target.value)}
              className="w-full px-3 py-2.5 text-xs font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 bg-white text-neutral-900 cursor-pointer"
            >
              <option value="all">Todos los Motivos</option>
              <option value="vencida">Vencidas por Plazo</option>
              <option value="anulada">Anuladas por Dirección</option>
              <option value="cubierta">Cubiertas y Cerradas</option>
              <option value="descartada">Descartados en Proceso</option>
              <option value="rgpd">Expiración RGPD (2 años)</option>
            </select>
          </div>

          {/* Filter by Sede */}
          <div className="md:col-span-2">
            <select
              value={selectedColegio}
              onChange={(e) => setSelectedColegio(e.target.value)}
              className="w-full px-3 py-2.5 text-xs font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 bg-white text-neutral-900 cursor-pointer truncate"
            >
              <option value="all">Todas las Sedes</option>
              {LISTA_COLEGIOS.map((col) => (
                <option key={col.codigo} value={col.ciudad}>
                  {col.ciudad}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* 4. Table of Archived Records */}
      <div className="bg-white rounded-3xl border-2 border-neutral-200/90 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[1100px]">
            <thead>
              <tr className="text-[11px] font-black uppercase tracking-wider text-neutral-600 bg-neutral-100/90 border-b-2 border-neutral-200 select-none">
                <th className="py-3.5 pl-5 pr-3 whitespace-nowrap min-w-[100px]">Tipo</th>
                <th className="py-3.5 px-3.5 whitespace-nowrap min-w-[130px]">Código / Ref</th>
                <th className="py-3.5 px-3.5 whitespace-nowrap min-w-[240px]">Puesto / Aspirante</th>
                <th className="py-3.5 px-3.5 whitespace-nowrap min-w-[200px]">Sede & Especialidad</th>
                <th className="py-3.5 px-3 text-center whitespace-nowrap min-w-[110px]">Curso & Año</th>
                <th className="py-3.5 px-3.5 whitespace-nowrap min-w-[180px]">Motivo de Archivo</th>
                <th className="py-3.5 px-3 whitespace-nowrap text-center min-w-[110px]">Fecha Archivo</th>
                <th className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap min-w-[160px]">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 font-medium">
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-16 text-center text-neutral-500">
                    <FolderArchive className="w-12 h-12 text-neutral-300 mx-auto mb-3" />
                    <p className="font-bold text-base text-neutral-900">
                      No se encontraron registros con los filtros seleccionados
                    </p>
                    <p className="text-xs text-neutral-500 mt-1">
                      Prueba seleccionando otro curso escolar, año o limpiando el cuadro de búsqueda.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => {
                  const isVacante = item.type === 'vacante';
                  const motivoBadge =
                    item.motivoCategoria === 'vencida'
                      ? 'bg-amber-100 text-amber-900 border-amber-300'
                      : item.motivoCategoria === 'anulada'
                      ? 'bg-rose-100 text-rose-900 border-rose-300'
                      : item.motivoCategoria === 'cubierta'
                      ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                      : item.motivoCategoria === 'rgpd'
                      ? 'bg-purple-100 text-purple-900 border-purple-300'
                      : 'bg-neutral-100 text-neutral-800 border-neutral-300';

                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-neutral-50/80 transition-colors cursor-pointer group"
                      onClick={() => setSelectedItemForDetail(item)}
                    >
                      {/* Tipo */}
                      <td className="py-3.5 pl-5 pr-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[10px] font-black border ${
                            isVacante
                              ? 'bg-amber-50 text-amber-900 border-amber-200'
                              : 'bg-blue-50 text-blue-900 border-blue-200'
                          }`}
                        >
                          {isVacante ? (
                            <>
                              <Briefcase className="w-3 h-3 text-amber-700" />
                              <span>Vacante</span>
                            </>
                          ) : (
                            <>
                              <Users className="w-3 h-3 text-blue-700" />
                              <span>Candidato</span>
                            </>
                          )}
                        </span>
                      </td>

                      {/* Código */}
                      <td className="py-3.5 px-3.5 font-mono font-black text-xs text-neutral-800 whitespace-nowrap">
                        {item.refCode}
                      </td>

                      {/* Puesto / Nombre */}
                      <td className="py-3.5 px-3.5">
                        <div className="space-y-0.5">
                          <p className="font-bold text-xs text-neutral-950 group-hover:text-blue-600 transition-colors leading-snug">
                            {item.title}
                          </p>
                          <p className="text-[11px] text-neutral-500 font-medium">
                            {item.subTitle}
                          </p>
                        </div>
                      </td>

                      {/* Sede */}
                      <td className="py-3.5 px-3.5">
                        <div className="text-xs text-neutral-800 font-semibold leading-snug">
                          <span className="block font-bold">{item.colegio.split('(')[0].trim()}</span>
                          {item.colegio.includes('(') && (
                            <span className="text-[11px] text-neutral-400 font-normal">
                              {item.colegio.split('(')[1]?.replace(')', '')}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Curso Escolar & Año */}
                      <td className="py-3.5 px-3 text-center whitespace-nowrap">
                        <span className="font-mono font-black text-xs text-neutral-900 block">
                          {item.cursoEscolar}
                        </span>
                        <span className="text-[10px] text-neutral-500 font-medium">
                          Año {item.anioNatural}
                        </span>
                      </td>

                      {/* Motivo de Archivo */}
                      <td className="py-3.5 px-3.5 whitespace-nowrap">
                        <span className={`inline-block px-2.5 py-0.5 rounded-lg text-[11px] font-black border ${motivoBadge}`}>
                          {item.motivoLabel}
                        </span>
                      </td>

                      {/* Fecha de Archivo */}
                      <td className="py-3.5 px-3 text-center font-mono text-xs text-neutral-600 whitespace-nowrap">
                        {item.fechaArchivo}
                      </td>

                      {/* Acciones */}
                      <td
                        className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Detalle */}
                          <button
                            type="button"
                            onClick={() => setSelectedItemForDetail(item)}
                            className="p-1.5 text-neutral-600 hover:text-blue-600 rounded-lg hover:bg-neutral-100 transition-colors cursor-pointer"
                            title="Ver detalle del registro archivado"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>

                          {/* Reactivar */}
                          <button
                            type="button"
                            onClick={() => handleReactivateItem(item)}
                            className="px-2.5 py-1 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-bold transition-all cursor-pointer flex items-center gap-1 shadow-2xs"
                            title="Reactivar y desarchivar: devuelve el elemento al panel activo"
                          >
                            <RotateCcw className="w-3.5 h-3.5 text-emerald-700" />
                            <span>Reactivar</span>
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

      {/* 5. MODAL: Archivar Nuevo Registro */}
      {isNewArchiveModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-7 shadow-2xl border border-neutral-200 space-y-5 animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-4 border-b border-neutral-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-900 flex items-center justify-center">
                  <Archive className="w-5 h-5 text-amber-700" />
                </div>
                <div>
                  <h3 className="font-black text-lg text-neutral-950">
                    Archivar Registro en Histórico
                  </h3>
                  <p className="text-xs text-neutral-500 font-medium">
                    Traslada una convocatoria o candidatura activa al archivo por curso escolar
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsNewArchiveModalOpen(false)}
                className="p-2 text-neutral-400 hover:text-neutral-700 rounded-xl hover:bg-neutral-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleExecuteArchive} className="space-y-4">
              {/* Selector de Tipo */}
              <div>
                <label className="text-xs font-black uppercase text-neutral-500 tracking-wider block mb-1.5">
                  Tipo de elemento a archivar:
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setArchiveTargetType('vacante');
                      setSelectedTargetId(activeVacancies[0]?.id || '');
                    }}
                    className={`p-3 rounded-2xl border-2 text-xs font-black flex items-center justify-center gap-2 transition-all cursor-pointer ${
                      archiveTargetType === 'vacante'
                        ? 'border-amber-500 bg-amber-50 text-amber-950 shadow-xs'
                        : 'border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50'
                    }`}
                  >
                    <Briefcase className="w-4 h-4 text-amber-600" />
                    <span>Convocatoria / Vacante</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setArchiveTargetType('candidato');
                      setSelectedTargetId(activeCandidates[0]?.id || '');
                    }}
                    className={`p-3 rounded-2xl border-2 text-xs font-black flex items-center justify-center gap-2 transition-all cursor-pointer ${
                      archiveTargetType === 'candidato'
                        ? 'border-blue-500 bg-blue-50 text-blue-950 shadow-xs'
                        : 'border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50'
                    }`}
                  >
                    <Users className="w-4 h-4 text-blue-600" />
                    <span>Aspirante / Candidato</span>
                  </button>
                </div>
              </div>

              {/* Selector del elemento activo específico */}
              <div>
                <label className="text-xs font-bold text-neutral-700 block mb-1">
                  {archiveTargetType === 'vacante' ? 'Selecciona la vacante a archivar:' : 'Selecciona el candidato a archivar:'}
                </label>
                {archiveTargetType === 'vacante' ? (
                  <select
                    value={selectedTargetId}
                    onChange={(e) => setSelectedTargetId(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs font-semibold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-amber-600 bg-white text-neutral-900"
                  >
                    {activeVacancies.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.numRegistro} - {v.puestoVacante} ({v.nombreColegio.split('(')[0]})
                      </option>
                    ))}
                  </select>
                ) : (
                  <select
                    value={selectedTargetId}
                    onChange={(e) => setSelectedTargetId(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs font-semibold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 bg-white text-neutral-900"
                  >
                    {activeCandidates.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} - {c.specialty} ({c.stageLabel})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Curso Escolar y Año */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-neutral-700 block mb-1">
                    Curso Escolar Destino:
                  </label>
                  <select
                    value={targetCurso}
                    onChange={(e) => setTargetCurso(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 bg-white text-neutral-900"
                  >
                    {CURSOS_ESCOLARES.map((c) => (
                      <option key={c} value={c}>
                        Curso {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-neutral-700 block mb-1">
                    Año Natural:
                  </label>
                  <select
                    value={targetAnio}
                    onChange={(e) => setTargetAnio(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 text-xs font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 bg-white text-neutral-900"
                  >
                    {ANIOS_NATURALES.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Motivo de Archivo */}
              <div>
                <label className="text-xs font-bold text-neutral-700 block mb-1">
                  Motivo Oficial de Archivo:
                </label>
                {archiveTargetType === 'vacante' ? (
                  <select
                    value={targetMotivoVacante}
                    onChange={(e) => setTargetMotivoVacante(e.target.value as MotivoArchivoVacante)}
                    className="w-full px-3.5 py-2.5 text-xs font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-amber-600 bg-white text-neutral-900"
                  >
                    <option value="vencida_plazo">Vencida por Plazo (Fin de plazo de recepción)</option>
                    <option value="anulada_direccion">Anulada por Dirección (Ajuste de cupos o líneas)</option>
                    <option value="desierta">Declarada Desierta (Requisitos no cubiertos)</option>
                    <option value="cubierta_cerrada">Cubierta y Concluida (Docente ya incorporado)</option>
                    <option value="duplicada">Registro Duplicado o Subsanado</option>
                    <option value="cambio_necesidad">Cambio sobrevenido de necesidad docente</option>
                  </select>
                ) : (
                  <select
                    value={targetMotivoCandidato}
                    onChange={(e) => setTargetMotivoCandidato(e.target.value as MotivoArchivoCandidato)}
                    className="w-full px-3.5 py-2.5 text-xs font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 bg-white text-neutral-900"
                  >
                    <option value="descartado_criba">Descartado en Criba Curricular (Requisitos mínimos)</option>
                    <option value="no_supero_entrevista">Proceso Finalizado sin Oferta (No superó fase final)</option>
                    <option value="baja_voluntaria">Baja Voluntaria (Renuncia del aspirante)</option>
                    <option value="contratado_historico">Contratado en Curso Pasado (Paso a histórico)</option>
                    <option value="expiracion_rgpd">Expiración RGPD (2 años cumplidos sin renovación)</option>
                    <option value="incompatibilidad_horaria">Incompatibilidad Horaria o de Desplazamiento</option>
                  </select>
                )}
              </div>

              {/* Observaciones */}
              <div>
                <label className="text-xs font-bold text-neutral-700 block mb-1">
                  Observaciones / Justificación (opcional):
                </label>
                <textarea
                  rows={2}
                  value={targetObservaciones}
                  onChange={(e) => setTargetObservaciones(e.target.value)}
                  placeholder="Ej. Convocatoria cerrada tras finalizar el plazo y reajustar las horas del departamento..."
                  className="w-full px-3.5 py-2 text-xs rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 text-neutral-900"
                />
              </div>

              {/* Botones de acción */}
              <div className="pt-2 flex items-center justify-end gap-3 border-t border-neutral-100">
                <button
                  type="button"
                  onClick={() => setIsNewArchiveModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-neutral-300 text-neutral-700 text-xs font-bold hover:bg-neutral-100 transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black transition-all cursor-pointer shadow-xs"
                >
                  Confirmar y Archivar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. MODAL: Detalle de Expediente Histórico */}
      {selectedItemForDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-7 shadow-2xl border border-neutral-200 space-y-5 animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-4 border-b border-neutral-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-900 flex items-center justify-center">
                  <FileText className="w-5 h-5 text-amber-700" />
                </div>
                <div>
                  <span className="font-mono font-black text-[11px] text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                    {selectedItemForDetail.refCode}
                  </span>
                  <h3 className="font-black text-lg text-neutral-950 mt-0.5">
                    {selectedItemForDetail.title}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedItemForDetail(null)}
                className="p-2 text-neutral-400 hover:text-neutral-700 rounded-xl hover:bg-neutral-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 bg-neutral-50 p-4 rounded-2xl border border-neutral-200">
                <div>
                  <span className="text-[11px] text-neutral-500 font-bold block">Curso Escolar:</span>
                  <span className="font-black text-neutral-900 font-mono text-sm">{selectedItemForDetail.cursoEscolar}</span>
                </div>
                <div>
                  <span className="text-[11px] text-neutral-500 font-bold block">Año Natural:</span>
                  <span className="font-black text-neutral-900 font-mono text-sm">{selectedItemForDetail.anioNatural}</span>
                </div>
                <div>
                  <span className="text-[11px] text-neutral-500 font-bold block">Fecha de Archivo:</span>
                  <span className="font-bold text-neutral-900">{selectedItemForDetail.fechaArchivo}</span>
                </div>
                <div>
                  <span className="text-[11px] text-neutral-500 font-bold block">Tipo de Registro:</span>
                  <span className="font-bold text-neutral-900 capitalize">{selectedItemForDetail.type}</span>
                </div>
              </div>

              <div>
                <span className="text-[11px] text-neutral-500 font-bold block mb-1">Motivo Oficial de Archivo:</span>
                <span className="inline-block px-3 py-1 rounded-xl text-xs font-black bg-amber-100 text-amber-950 border border-amber-300">
                  {selectedItemForDetail.motivoLabel}
                </span>
              </div>

              <div>
                <span className="text-[11px] text-neutral-500 font-bold block mb-1">Colegio / Sede de Referencia:</span>
                <p className="font-bold text-neutral-900">{selectedItemForDetail.colegio}</p>
              </div>

              {selectedItemForDetail.observaciones && (
                <div>
                  <span className="text-[11px] text-neutral-500 font-bold block mb-1">Observaciones y Justificación:</span>
                  <p className="p-3 rounded-xl bg-neutral-100 border border-neutral-200 text-neutral-700 font-medium leading-relaxed">
                    {selectedItemForDetail.observaciones}
                  </p>
                </div>
              )}
            </div>

            <div className="pt-3 flex items-center justify-between border-t border-neutral-100">
              <button
                type="button"
                onClick={() => {
                  handleReactivateItem(selectedItemForDetail);
                  setSelectedItemForDetail(null);
                }}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 shadow-xs"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reactivar Expediente</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedItemForDetail(null)}
                className="px-4 py-2 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-xs font-bold transition-colors cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. MODAL: Propuestas de Gestión del Archivo Escolar */}
      {isProposalsModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-7 shadow-2xl border border-neutral-200 space-y-5 animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-4 border-b border-neutral-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-900 flex items-center justify-center">
                  <Sparkles className="w-5 h-5 text-amber-700" />
                </div>
                <div>
                  <h3 className="font-black text-lg text-neutral-950">
                    Propuestas para el Tratamiento del Archivo
                  </h3>
                  <p className="text-xs text-neutral-500 font-medium">
                    Mejores prácticas para la gestión documental de recursos humanos en instituciones educativas
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsProposalsModalOpen(false)}
                className="p-2 text-neutral-400 hover:text-neutral-700 rounded-xl hover:bg-neutral-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3.5">
              {ARCHIVE_BEST_PRACTICES.map((bp, i) => (
                <div key={i} className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 space-y-1">
                  <h4 className="font-black text-xs sm:text-sm text-neutral-900 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{bp.title}</span>
                  </h4>
                  <p className="text-xs text-neutral-600 pl-6 leading-relaxed">
                    {bp.desc}
                  </p>
                </div>
              ))}
            </div>

            <div className="pt-2 flex items-center justify-end border-t border-neutral-100">
              <button
                type="button"
                onClick={() => setIsProposalsModalOpen(false)}
                className="px-5 py-2.5 rounded-xl bg-neutral-950 text-white text-xs font-bold hover:bg-neutral-800 transition-colors cursor-pointer"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
