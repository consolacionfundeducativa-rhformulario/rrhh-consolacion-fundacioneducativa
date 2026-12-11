import React, { useState, useMemo } from 'react';
import {
  Archive,
  FolderArchive,
  Search,
  Calendar,
  Users,
  Briefcase,
  RotateCcw,
  Eye,
  Download,
  Plus,
  CheckCircle2,
  X,
  FileText,
  Sparkles,
  RotateCw,
  CalendarPlus,
  History,
  Trash2,
  AlertTriangle
} from 'lucide-react';
import {
  ThemeConfig,
  Candidate,
  VacancyItem,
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
import { SchoolRecord } from '../../data/settingsMock';
import { getSchoolsSettings } from '../../utils/fundacionStorage';
import { resolvePerfilMatchesFromTexts } from '../../data/reportsMock';
import { normalizeSearchText } from '../../utils/candidateKeywordSearch';
import { sortCandidatesByRegistrationDateDesc } from '../../utils/candidateDateSort';

interface ArchiveViewProps {
  theme: ThemeConfig;
  academicYear?: string;
  onBackToPanel: () => void;
  activeCandidates: Candidate[];
  activeVacancies: VacancyItem[];
  archivedCandidates?: ArchiveRecordCandidate[];
  archivedVacancies?: ArchiveRecordVacancy[];
  onArchiveCandidate?: (
    cand: Candidate,
    curso: string,
    motivo: MotivoArchivoCandidato,
    observaciones: string,
    anioNatural?: number
  ) => Promise<void> | void;
  onArchiveVacancy?: (
    vac: VacancyItem,
    curso: string,
    motivo: MotivoArchivoVacante,
    observaciones: string,
    anioNatural?: number
  ) => Promise<void> | void;
  onReactivateCandidate?: (record: ArchiveRecordCandidate) => Promise<void> | void;
  onReactivateVacancy?: (record: ArchiveRecordVacancy) => Promise<void> | void;
  onRenewCandidates?: (
    records: ArchiveRecordCandidate[],
    targetCourse: string,
    note?: string
  ) => Promise<void> | void;
  onDeleteArchivedCandidates?: (records: ArchiveRecordCandidate[]) => Promise<void> | void;
}

const getDefaultNextCourse = (currentAcademicYear?: string): string => {
  const match = (currentAcademicYear || '').match(/(\d{4})/);
  if (match) {
    const nextStart = Number(match[1]) + 1;
    const nextShort = String(nextStart + 1).slice(-2);
    const candidateCourse = `${nextStart}/${nextShort}`;
    if (CURSOS_ESCOLARES.includes(candidateCourse)) {
      return candidateCourse;
    }
  }
  return CURSOS_ESCOLARES.includes('2027/28') ? '2027/28' : CURSOS_ESCOLARES[0];
};

export const ArchiveView: React.FC<ArchiveViewProps> = ({
  academicYear,
  activeCandidates,
  activeVacancies,
  archivedCandidates: propArchivedCandidates,
  archivedVacancies: propArchivedVacancies,
  onArchiveCandidate,
  onArchiveVacancy,
  onReactivateCandidate,
  onReactivateVacancy,
  onRenewCandidates,
  onDeleteArchivedCandidates
}) => {
  const [schools, setSchools] = useState<SchoolRecord[]>(() =>
    [...getSchoolsSettings()].sort((a, b) => (a.codigo || '').localeCompare(b.codigo || '', undefined, { numeric: true }))
  );

  React.useEffect(() => {
    const syncSchools = () => {
      setSchools(
        [...getSchoolsSettings()].sort((a, b) =>
          (a.codigo || '').localeCompare(b.codigo || '', undefined, { numeric: true })
        )
      );
    };
    window.addEventListener('schools_settings_changed', syncSchools);
    return () => window.removeEventListener('schools_settings_changed', syncSchools);
  }, []);

  // Store of archived items (synced with central App state when provided)
  const [localArchivedVacancies, setLocalArchivedVacancies] = useState<ArchiveRecordVacancy[]>(INITIAL_ARCHIVED_VACANCIES);
  const [localArchivedCandidates, setLocalArchivedCandidates] = useState<ArchiveRecordCandidate[]>(INITIAL_ARCHIVED_CANDIDATES);
  const archivedVacancies = propArchivedVacancies ?? localArchivedVacancies;
  const archivedCandidates = propArchivedCandidates ?? localArchivedCandidates;

  // Filters
  const [activeTabType, setActiveTabType] = useState<'all' | 'vacante' | 'candidato'>('all');
  const [selectedCurso, setSelectedCurso] = useState<string>('all');
  const [selectedAnio, setSelectedAnio] = useState<string>('all');
  const [selectedMotivoCategoria, setSelectedMotivoCategoria] = useState<string>('all');
  const [selectedColegio, setSelectedColegio] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals
  const [isNewArchiveModalOpen, setIsNewArchiveModalOpen] = useState(false);
  const [isProposalsModalOpen, setIsProposalsModalOpen] = useState(false);
  const [selectedItemForDetail, setSelectedItemForDetail] = useState<GenericArchiveItem | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Multi-select & course renewal state
  const defaultNextCourse = useMemo(() => getDefaultNextCourse(academicYear), [academicYear]);
  const [selectedArchiveCandidateIds, setSelectedArchiveCandidateIds] = useState<string[]>([]);
  const [bulkRenewTargetCourse, setBulkRenewTargetCourse] = useState<string>(defaultNextCourse);
  const [renewModalRecords, setRenewModalRecords] = useState<ArchiveRecordCandidate[] | null>(null);
  const [renewTargetCourse, setRenewTargetCourse] = useState<string>(defaultNextCourse);
  const [renewNote, setRenewNote] = useState<string>('');
  const [isRenewing, setIsRenewing] = useState<boolean>(false);

  // Permanent deletion state (selected candidates or Borrado total)
  const [deleteModalRecords, setDeleteModalRecords] = useState<ArchiveRecordCandidate[] | null>(null);
  const [isTotalDeleteModal, setIsTotalDeleteModal] = useState<boolean>(false);
  const [totalDeleteScope, setTotalDeleteScope] = useState<'all' | 'visible'>('all');
  const [totalDeleteConfirmed, setTotalDeleteConfirmed] = useState<boolean>(false);
  const [isDeletingCandidates, setIsDeletingCandidates] = useState<boolean>(false);

  // Form state for New Archive Modal
  const [archiveTargetType, setArchiveTargetType] = useState<'vacante' | 'candidato'>('vacante');
  const [selectedTargetId, setSelectedTargetId] = useState<string>('');
  const [targetCurso, setTargetCurso] = useState<string>('2026/27');
  const [targetAnio, setTargetAnio] = useState<number>(2026);
  const [targetMotivoVacante, setTargetMotivoVacante] = useState<MotivoArchivoVacante>('vencida_plazo');
  const [targetMotivoCandidato, setTargetMotivoCandidato] = useState<MotivoArchivoCandidato>('bolsa_reserva');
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
      if (activeTabType !== 'all' && item.type !== activeTabType) return false;
      if (selectedCurso !== 'all' && item.cursoEscolar !== selectedCurso) return false;
      if (selectedAnio !== 'all' && String(item.anioNatural) !== selectedAnio) return false;

      if (selectedMotivoCategoria !== 'all') {
        if (selectedMotivoCategoria === 'reserva' && item.motivoCategoria !== 'reserva') return false;
        if (selectedMotivoCategoria === 'vencida' && item.motivoCategoria !== 'vencida') return false;
        if (selectedMotivoCategoria === 'anulada' && item.motivoCategoria !== 'anulada') return false;
        if (selectedMotivoCategoria === 'cubierta' && item.motivoCategoria !== 'cubierta') return false;
        if (selectedMotivoCategoria === 'descartada' && item.motivoCategoria !== 'descartada') return false;
        if (selectedMotivoCategoria === 'rgpd' && item.motivoCategoria !== 'rgpd') return false;
      }

      if (selectedColegio !== 'all' && !item.colegio.includes(selectedColegio)) return false;

      if (searchQuery.trim()) {
        const query = normalizeSearchText(searchQuery);
        const candRecord = item.type === 'candidato' ? (item.rawRecord as ArchiveRecordCandidate) : undefined;
        const vacRecord = item.type === 'vacante' ? (item.rawRecord as ArchiveRecordVacancy) : undefined;
        const origCand = candRecord?.originalCandidate;
        const origVac = vacRecord?.originalVacancy;
        const matchedPerfiles = resolvePerfilMatchesFromTexts(
          [
            item.title,
            item.subTitle,
            item.observaciones || '',
            item.etapa || '',
            candRecord?.specialty || '',
            candRecord?.department || '',
            origCand?.education || '',
            ...(origCand?.tags || []),
            vacRecord?.puestoVacante || '',
            vacRecord?.asignatura || '',
            origVac?.subcategoriaPas || '',
          ],
          vacRecord?.etapa ? [vacRecord.etapa] : []
        );
        const searchable = normalizeSearchText(
          [
            item.title,
            item.refCode,
            item.subTitle,
            item.colegio,
            item.motivoLabel,
            item.observaciones || '',
            candRecord?.specialty || '',
            candRecord?.department || '',
            origCand?.education || '',
            vacRecord?.asignatura || '',
            origVac?.subcategoriaPas || '',
            item.etapa || '',
            ...matchedPerfiles.labels,
          ].join(' ')
        );
        if (!searchable.includes(query)) {
          return false;
        }
      }

      return true;
    });
  }, [allGenericItems, activeTabType, selectedCurso, selectedAnio, selectedMotivoCategoria, selectedColegio, searchQuery]);

  const hasActiveFilters =
    activeTabType !== 'all' ||
    selectedCurso !== 'all' ||
    selectedAnio !== 'all' ||
    selectedMotivoCategoria !== 'all' ||
    selectedColegio !== 'all' ||
    searchQuery.trim() !== '';

  const resetAllFilters = () => {
    setActiveTabType('all');
    setSelectedCurso('all');
    setSelectedAnio('all');
    setSelectedMotivoCategoria('all');
    setSelectedColegio('all');
    setSearchQuery('');
  };

  // Counts for KPIs
  const totalCount = allGenericItems.length;
  const vacCount = archivedVacancies.length;
  const candCount = archivedCandidates.length;
  const reservaCount = archivedCandidates.filter(
    (c) => c.motivoArchivo === 'bolsa_reserva' || c.deseaContinuarProximoCurso
  ).length;
  const cursosCount = Array.from(new Set(allGenericItems.map((i) => i.cursoEscolar))).length;

  const visibleCandidateRecords = useMemo(
    () =>
      filteredItems
        .filter((item) => item.type === 'candidato')
        .map((item) => item.rawRecord as ArchiveRecordCandidate),
    [filteredItems]
  );

  const visibleCandidateIds = useMemo(
    () => visibleCandidateRecords.map((rec) => rec.id),
    [visibleCandidateRecords]
  );

  const selectedVisibleCandidateCount = useMemo(
    () => visibleCandidateIds.filter((id) => selectedArchiveCandidateIds.includes(id)).length,
    [visibleCandidateIds, selectedArchiveCandidateIds]
  );

  const handleToggleSelectCandidate = (id: string) => {
    setSelectedArchiveCandidateIds((prev) =>
      prev.includes(id) ? prev.filter((itemId) => itemId !== id) : [...prev, id]
    );
  };

  const handleToggleSelectAllVisibleCandidates = () => {
    if (visibleCandidateIds.length === 0) return;
    if (selectedVisibleCandidateCount === visibleCandidateIds.length) {
      setSelectedArchiveCandidateIds((prev) => prev.filter((id) => !visibleCandidateIds.includes(id)));
    } else {
      setSelectedArchiveCandidateIds((prev) => Array.from(new Set([...prev, ...visibleCandidateIds])));
    }
  };

  const openSelectedDeleteModal = (records: ArchiveRecordCandidate[]) => {
    if (records.length === 0) return;
    setIsTotalDeleteModal(false);
    setTotalDeleteConfirmed(false);
    setDeleteModalRecords(records);
  };

  const openTotalDeleteModal = () => {
    if (archivedCandidates.length === 0) {
      showToast('No hay candidatos en Archivo e Histórico para borrar.');
      return;
    }
    const hasFilteredSubset =
      visibleCandidateRecords.length > 0 && visibleCandidateRecords.length < archivedCandidates.length;
    setTotalDeleteScope(hasFilteredSubset ? 'visible' : 'all');
    setTotalDeleteConfirmed(false);
    setDeleteModalRecords(null);
    setIsTotalDeleteModal(true);
  };

  const totalModalTargetRecords = useMemo(() => {
    if (!isTotalDeleteModal) return deleteModalRecords || [];
    return totalDeleteScope === 'visible' ? visibleCandidateRecords : archivedCandidates;
  }, [isTotalDeleteModal, totalDeleteScope, visibleCandidateRecords, archivedCandidates, deleteModalRecords]);

  const handleExecuteDeleteCandidates = async () => {
    if (totalModalTargetRecords.length === 0) return;
    if (isTotalDeleteModal && !totalDeleteConfirmed) return;

    setIsDeletingCandidates(true);
    try {
      const targetIds = new Set(totalModalTargetRecords.map((r) => r.id));
      if (onDeleteArchivedCandidates) {
        await onDeleteArchivedCandidates(totalModalTargetRecords);
      } else {
        if (!propArchivedCandidates) {
          setLocalArchivedCandidates((prev) => prev.filter((c) => !targetIds.has(c.id)));
        }
        showToast(
          totalModalTargetRecords.length === 1
            ? `${totalModalTargetRecords[0].candidateName} eliminado definitivamente.`
            : `${totalModalTargetRecords.length} candidatos eliminados definitivamente del archivo.`
        );
      }
      setSelectedArchiveCandidateIds((prev) => prev.filter((id) => !targetIds.has(id)));
      if (selectedItemForDetail && targetIds.has(selectedItemForDetail.id)) {
        setSelectedItemForDetail(null);
      }
      setDeleteModalRecords(null);
      setIsTotalDeleteModal(false);
      setTotalDeleteConfirmed(false);
    } finally {
      setIsDeletingCandidates(false);
    }
  };

  const handleOpenRenewModal = (records: ArchiveRecordCandidate[], preselectedCourse?: string) => {
    if (records.length === 0) return;
    setRenewModalRecords(records);
    setRenewTargetCourse(preselectedCourse || defaultNextCourse);
    setRenewNote('');
  };

  const handleExecuteRenew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renewModalRecords || renewModalRecords.length === 0) return;

    setIsRenewing(true);
    try {
      const targetIds = new Set(renewModalRecords.map((r) => r.id));
      if (onRenewCandidates) {
        await onRenewCandidates(renewModalRecords, renewTargetCourse, renewNote.trim() || undefined);
      } else {
        if (!propArchivedCandidates) {
          setLocalArchivedCandidates((prev) => prev.filter((c) => !targetIds.has(c.id)));
        }
        if (onReactivateCandidate) {
          for (const rec of renewModalRecords) {
            await onReactivateCandidate(rec);
          }
        }
      }

      setSelectedArchiveCandidateIds((prev) => prev.filter((id) => !targetIds.has(id)));
      if (selectedItemForDetail && targetIds.has(selectedItemForDetail.id)) {
        setSelectedItemForDetail(null);
      }
      showToast(
        renewModalRecords.length === 1
          ? `Expediente de ${renewModalRecords[0].candidateName} renovado para el Curso ${renewTargetCourse} manteniendo evaluaciones y documentos previos.`
          : `${renewModalRecords.length} expedientes renovados para el Curso ${renewTargetCourse} manteniendo evaluaciones y documentos previos.`
      );
      setRenewModalRecords(null);
      setRenewNote('');
    } finally {
      setIsRenewing(false);
    }
  };

  // Reactivate / Restore
  const handleReactivateItem = async (item: GenericArchiveItem) => {
    if (item.type === 'vacante') {
      const vac = archivedVacancies.find((v) => v.id === item.id);
      if (vac) {
        if (!propArchivedVacancies) {
          setLocalArchivedVacancies(archivedVacancies.filter((v) => v.id !== item.id));
        }
        if (onReactivateVacancy) await onReactivateVacancy(vac);
        showToast(`Convocatoria ${vac.codigoConvocatoria} reactivada y transferida al panel activo de Vacantes.`);
      }
    } else {
      const cand = archivedCandidates.find((c) => c.id === item.id);
      if (cand) {
        if (!propArchivedCandidates) {
          setLocalArchivedCandidates(archivedCandidates.filter((c) => c.id !== item.id));
        }
        setSelectedArchiveCandidateIds((prev) => prev.filter((id) => id !== item.id));
        if (onReactivateCandidate) await onReactivateCandidate(cand);
        showToast(`Expediente de ${cand.candidateName} reactivado e incorporado a la bolsa activa de Candidatos.`);
      }
    }
  };

  // Submit manual archive
  const handleExecuteArchive = async (e: React.FormEvent) => {
    e.preventDefault();
    if (archiveTargetType === 'vacante') {
      const targetVac = activeVacancies.find((v) => v.id === selectedTargetId) || activeVacancies[0];
      if (!targetVac) {
        showToast('No hay ninguna vacante activa seleccionada para archivar.');
        return;
      }
      if (onArchiveVacancy) {
        await onArchiveVacancy(targetVac, targetCurso, targetMotivoVacante, targetObservaciones, targetAnio);
      } else {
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
          observaciones: targetObservaciones || 'Archivado manualmente desde el módulo de Archivo.',
          originalVacancy: targetVac
        };
        setLocalArchivedVacancies([newArchivedVac, ...archivedVacancies]);
      }
      showToast(`Convocatoria ${targetVac.numRegistro} archivada con éxito para el Curso ${targetCurso}.`);
    } else {
      const targetCand = activeCandidates.find((c) => c.id === selectedTargetId) || activeCandidates[0];
      if (!targetCand) {
        showToast('No hay ningún candidato activo seleccionado para archivar.');
        return;
      }
      if (onArchiveCandidate) {
        await onArchiveCandidate(targetCand, targetCurso, targetMotivoCandidato, targetObservaciones, targetAnio);
      } else {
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
          observaciones: targetObservaciones || 'Archivado manualmente desde el módulo de Archivo.',
          originalCandidate: targetCand
        };
        setLocalArchivedCandidates([newArchivedCand, ...archivedCandidates]);
      }
      showToast(`Candidato/a ${targetCand.name} archivado con éxito para el Curso ${targetCurso}.`);
    }

    setIsNewArchiveModalOpen(false);
    setSelectedTargetId('');
    setTargetObservaciones('');
  };

  // Export CSV via Blob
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

    const escapeCell = (val: string | number) => `"${String(val ?? '').replace(/"/g, '""')}"`;

    const rows = filteredItems.map((item) => [
      escapeCell(item.type === 'vacante' ? 'Vacante' : 'Candidato'),
      escapeCell(item.refCode),
      escapeCell(item.title),
      escapeCell(item.subTitle),
      escapeCell(item.colegio),
      escapeCell(item.cursoEscolar),
      item.anioNatural,
      escapeCell(item.motivoLabel),
      escapeCell(item.motivoCategoria),
      escapeCell(item.fechaArchivo),
      escapeCell(item.observaciones || '')
    ]);

    const csvString = '\uFEFF' + [headers.join(';'), ...rows.map((e) => e.join(';'))].join('\n');
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `archivo_historico_claustro_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);

    showToast(`Descargado informe histórico con ${filteredItems.length} registros para Excel.`);
  };

  const getMotivoBadgeStyle = (categoria: string) => {
    switch (categoria) {
      case 'reserva':
        return 'bg-teal-50 text-teal-800 border-teal-200';
      case 'vencida':
        return 'bg-amber-50 text-amber-800 border-amber-200';
      case 'anulada':
        return 'bg-rose-50 text-rose-800 border-rose-200';
      case 'cubierta':
        return 'bg-emerald-50 text-emerald-800 border-emerald-200';
      case 'rgpd':
        return 'bg-purple-50 text-purple-800 border-purple-200';
      default:
        return 'bg-neutral-100 text-neutral-700 border-neutral-200';
    }
  };

  return (
    <div className="space-y-5 pb-12">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 px-5 py-3.5 rounded-2xl bg-neutral-900 text-white text-xs sm:text-sm font-semibold shadow-xl flex items-center gap-3 animate-in fade-in slide-in-from-bottom-3 border border-neutral-700">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* MÓDULO 1: Cabecera Limpia y Acciones Principales */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 border border-neutral-200 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
            <FolderArchive className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-xl sm:text-2xl font-bold text-neutral-950 tracking-tight">
                Archivo e Histórico
              </h2>
              <span className="px-2.5 py-0.5 rounded-lg text-xs font-medium bg-neutral-100 text-neutral-600 border border-neutral-200">
                RGPD y Cursos 2023–2029
              </span>
            </div>
            <p className="text-sm text-neutral-600 mt-1 max-w-2xl">
              Consulta, filtra por curso escolar o sede y reactiva en un clic vacantes cerradas y candidaturas anteriores.
            </p>
          </div>
        </div>

        {/* Botones de Acción con Colores Diferenciados */}
        <div className="flex items-center gap-2.5 flex-wrap shrink-0">
          <button
            type="button"
            onClick={() => setIsProposalsModalOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs sm:text-sm font-semibold transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap shrink-0"
            title="Ver criterios recomendados para el archivo escolar"
          >
            <Sparkles className="w-4 h-4 text-amber-600" />
            <span>Guía de Archivo</span>
          </button>

          <button
            type="button"
            onClick={handleExportArchiveCsv}
            className="px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 text-xs sm:text-sm font-semibold transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap shrink-0"
            title="Exportar registros visibles a hoja CSV para Excel"
          >
            <Download className="w-4 h-4 text-emerald-700" />
            <span>Exportar Excel</span>
          </button>

          <button
            type="button"
            onClick={openTotalDeleteModal}
            disabled={archivedCandidates.length === 0}
            className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 disabled:opacity-45 disabled:cursor-not-allowed text-rose-800 border border-rose-200 text-xs sm:text-sm font-semibold transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap shrink-0"
            title="Borrado total definitivo de candidatos archivados"
          >
            <Trash2 className="w-4 h-4 text-rose-600" />
            <span>Borrado total</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setArchiveTargetType('vacante');
              setSelectedTargetId(activeVacancies[0]?.id || '');
              setIsNewArchiveModalOpen(true);
            }}
            className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer flex items-center gap-2 shadow-2xs whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Archivar Registro</span>
          </button>
        </div>
      </div>

      {/* MÓDULO 2: Módulos de Resumen (Interactivos por Tipo) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => setActiveTabType('all')}
          className={`text-left bg-white rounded-2xl p-4 sm:p-5 border transition-all cursor-pointer flex items-center justify-between ${
            activeTabType === 'all'
              ? 'border-neutral-900 ring-1 ring-neutral-900/15 shadow-xs'
              : 'border-neutral-200 hover:border-neutral-300'
          }`}
        >
          <div>
            <span className="text-xs font-medium text-neutral-500 block">Total en Histórico</span>
            <div className="text-2xl sm:text-3xl font-bold text-neutral-950 mt-1 tabular-nums">
              {totalCount}
            </div>
            <span className="text-xs text-neutral-500 mt-0.5 block">
              {cursosCount} cursos registrados
            </span>
          </div>
          <div className="w-11 h-11 rounded-xl bg-neutral-100 text-neutral-700 flex items-center justify-center shrink-0">
            <Archive className="w-5 h-5" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTabType('vacante')}
          className={`text-left bg-white rounded-2xl p-4 sm:p-5 border transition-all cursor-pointer flex items-center justify-between ${
            activeTabType === 'vacante'
              ? 'border-amber-500 ring-1 ring-amber-500/20 shadow-xs'
              : 'border-neutral-200 hover:border-amber-300'
          }`}
        >
          <div>
            <span className="text-xs font-medium text-amber-800 block">Vacantes Archivadas</span>
            <div className="text-2xl sm:text-3xl font-bold text-neutral-950 mt-1 tabular-nums">
              {vacCount}
            </div>
            <span className="text-xs text-amber-700 mt-0.5 block">
              Cubiertas, vencidas o anuladas
            </span>
          </div>
          <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
            <Briefcase className="w-5 h-5" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTabType('candidato')}
          className={`text-left bg-white rounded-2xl p-4 sm:p-5 border transition-all cursor-pointer flex items-center justify-between ${
            activeTabType === 'candidato'
              ? 'border-brand-600 ring-1 ring-brand-600/20 shadow-xs'
              : 'border-neutral-200 hover:border-brand-300'
          }`}
        >
          <div>
            <span className="text-xs font-medium text-brand-800 block">Candidatos en Archivo</span>
            <div className="text-2xl sm:text-3xl font-bold text-neutral-950 mt-1 tabular-nums">
              {candCount}
            </div>
            <span className="text-xs text-brand-700 mt-0.5 block">
              {reservaCount > 0 ? `${reservaCount} en Bolsa de Reserva · RGPD` : 'Bolsa de reserva, criba y RGPD'}
            </span>
          </div>
          <div className="w-11 h-11 rounded-xl bg-brand-50 border border-brand-200 text-brand-700 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
        </button>

        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-neutral-200 flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-emerald-800 block">Periodo Custodiado</span>
            <div className="text-2xl font-bold text-neutral-950 mt-1 tabular-nums">
              2023 – 2029
            </div>
            <span className="text-xs text-emerald-700 mt-0.5 block">
              Renovación de curso y reactivación
            </span>
          </div>
          <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
            <Calendar className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* MÓDULO 3: Segmentación por Tipo y Filtros Organizados */}
      <div className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-neutral-100">
          <div className="flex flex-wrap items-center gap-1.5 bg-neutral-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveTabType('all')}
              className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTabType === 'all' && selectedMotivoCategoria !== 'reserva'
                  ? 'bg-neutral-900 text-white shadow-2xs'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              Todos ({totalCount})
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTabType('vacante');
                if (selectedMotivoCategoria === 'reserva') setSelectedMotivoCategoria('all');
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                activeTabType === 'vacante'
                  ? 'bg-amber-600 text-white shadow-2xs'
                  : 'text-neutral-600 hover:text-amber-800'
              }`}
            >
              <Briefcase className="w-3.5 h-3.5" />
              <span>Vacantes ({vacCount})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTabType('candidato');
                if (selectedMotivoCategoria === 'reserva') setSelectedMotivoCategoria('all');
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                activeTabType === 'candidato' && selectedMotivoCategoria !== 'reserva'
                  ? 'bg-brand-600 text-white shadow-2xs'
                  : 'text-neutral-600 hover:text-brand-800'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Candidatos ({candCount})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (selectedMotivoCategoria === 'reserva') {
                  setSelectedMotivoCategoria('all');
                } else {
                  setActiveTabType('candidato');
                  setSelectedMotivoCategoria('reserva');
                }
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                selectedMotivoCategoria === 'reserva'
                  ? 'bg-teal-600 text-white shadow-2xs'
                  : 'text-teal-800 hover:bg-teal-50'
              }`}
              title="Filtrar candidatos archivados que desean continuar en años sucesivos"
            >
              <CalendarPlus className="w-3.5 h-3.5" />
              <span>Bolsa de Reserva ({reservaCount})</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-xs font-medium text-neutral-500 tabular-nums">
              Mostrando <strong className="text-neutral-900">{filteredItems.length}</strong> de {totalCount} registros
            </span>
            {visibleCandidateIds.length > 0 && (
              <button
                type="button"
                onClick={handleToggleSelectAllVisibleCandidates}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  selectedVisibleCandidateCount === visibleCandidateIds.length
                    ? 'bg-teal-600 text-white border-teal-600'
                    : 'bg-neutral-50 hover:bg-neutral-100 text-neutral-800 border-neutral-200'
                }`}
                title="Seleccionar o deseleccionar todos los candidatos visibles para renovar o borrar definitivamente"
              >
                <Users className="w-3.5 h-3.5" />
                <span>
                  {selectedVisibleCandidateCount === visibleCandidateIds.length
                    ? `Deseleccionar candidatos (${selectedVisibleCandidateCount})`
                    : `Seleccionar candidatos (${visibleCandidateIds.length})`}
                </span>
              </button>
            )}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>Limpiar filtros</span>
              </button>
            )}
          </div>
        </div>

        {/* Filtros con etiquetas claras */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-4">
            <label className="block text-xs font-medium text-neutral-600 mb-1">
              Búsqueda rápida
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Puesto, perfil, candidato, código o motivo..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm rounded-xl border border-neutral-200 focus:outline-none focus:border-brand-600 text-neutral-900 bg-neutral-50/70"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-2.5 text-neutral-400 hover:text-neutral-700 cursor-pointer"
                  title="Borrar búsqueda"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          <div className="lg:col-span-2">
            <label className="block text-xs font-medium text-neutral-600 mb-1">
              Curso escolar
            </label>
            <select
              value={selectedCurso}
              onChange={(e) => setSelectedCurso(e.target.value)}
              className="w-full px-3 py-2 text-xs sm:text-sm font-medium rounded-xl border border-neutral-200 focus:outline-none focus:border-brand-600 bg-white text-neutral-900 cursor-pointer"
            >
              <option value="all">Todos los cursos</option>
              {CURSOS_ESCOLARES.map((c) => (
                <option key={c} value={c}>
                  Curso {c}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label className="block text-xs font-medium text-neutral-600 mb-1">
              Año natural
            </label>
            <select
              value={selectedAnio}
              onChange={(e) => setSelectedAnio(e.target.value)}
              className="w-full px-3 py-2 text-xs sm:text-sm font-medium rounded-xl border border-neutral-200 focus:outline-none focus:border-brand-600 bg-white text-neutral-900 cursor-pointer"
            >
              <option value="all">Todos los años</option>
              {ANIOS_NATURALES.map((a) => (
                <option key={a} value={String(a)}>
                  Año {a}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label className="block text-xs font-medium text-neutral-600 mb-1">
              Motivo de archivo
            </label>
            <select
              value={selectedMotivoCategoria}
              onChange={(e) => setSelectedMotivoCategoria(e.target.value)}
              className="w-full px-3 py-2 text-xs sm:text-sm font-medium rounded-xl border border-neutral-200 focus:outline-none focus:border-brand-600 bg-white text-neutral-900 cursor-pointer"
            >
              <option value="all">Todos los motivos</option>
              <option value="reserva">Bolsa de Reserva (Próximo curso)</option>
              <option value="vencida">Vencidas por plazo</option>
              <option value="anulada">Anuladas por dirección</option>
              <option value="cubierta">Cubiertas y cerradas</option>
              <option value="descartada">Descartados en proceso</option>
              <option value="rgpd">Expiración RGPD</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <label className="block text-xs font-medium text-neutral-600 mb-1">
              Colegio / Sede
            </label>
            <select
              value={selectedColegio}
              onChange={(e) => setSelectedColegio(e.target.value)}
              className="w-full px-3 py-2 text-xs sm:text-sm font-medium rounded-xl border border-neutral-200 focus:outline-none focus:border-brand-600 bg-white text-neutral-900 cursor-pointer truncate"
            >
              <option value="all">Todas las sedes</option>
              {schools.map((col) => (
                <option key={col.id || col.codigo} value={col.ciudad}>
                  {col.codigo} · {col.ciudad}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Barra de acción masiva para renovación o borrado definitivo */}
      {selectedArchiveCandidateIds.length > 0 && (
        <div className="bg-teal-50 border border-teal-200 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm text-teal-950 font-semibold">
            <Users className="w-4 h-4 text-teal-700 shrink-0" />
            <span>
              {selectedArchiveCandidateIds.length} candidato{selectedArchiveCandidateIds.length > 1 ? 's' : ''} seleccionado{selectedArchiveCandidateIds.length > 1 ? 's' : ''}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={bulkRenewTargetCourse}
              onChange={(e) => setBulkRenewTargetCourse(e.target.value)}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-teal-300 bg-white text-teal-950 focus:outline-none focus:border-teal-600 cursor-pointer"
            >
              {CURSOS_ESCOLARES.map((c) => (
                <option key={c} value={c}>
                  Curso {c}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                const selectedRecs = archivedCandidates.filter((c) => selectedArchiveCandidateIds.includes(c.id));
                handleOpenRenewModal(selectedRecs, bulkRenewTargetCourse);
              }}
              className="px-3.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
            >
              <CalendarPlus className="w-3.5 h-3.5" />
              <span>Renovar selección</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const selectedRecs = archivedCandidates.filter((c) => selectedArchiveCandidateIds.includes(c.id));
                openSelectedDeleteModal(selectedRecs);
              }}
              className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shadow-2xs"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Borrar definitivamente ({selectedArchiveCandidateIds.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedArchiveCandidateIds([])}
              className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-neutral-100 text-neutral-700 border border-neutral-200 text-xs font-medium cursor-pointer"
            >
              Quitar selección
            </button>
          </div>
        </div>
      )}

      {/* MÓDULO 4: Listado de Registros Archivados */}
      <div className="bg-white rounded-2xl border border-neutral-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm min-w-[1080px]">
            <thead>
              <tr className="text-xs font-semibold text-neutral-600 bg-neutral-50 border-b border-neutral-200 select-none">
                <th className="py-3.5 pl-4 pr-2 w-10 text-center">
                  {visibleCandidateIds.length > 0 && (
                    <input
                      type="checkbox"
                      checked={
                        visibleCandidateIds.length > 0 &&
                        selectedVisibleCandidateCount === visibleCandidateIds.length
                      }
                      onChange={handleToggleSelectAllVisibleCandidates}
                      title="Seleccionar todos los candidatos visibles para renovación de curso"
                      className="w-4 h-4 rounded border-neutral-300 text-teal-600 focus:ring-teal-500 cursor-pointer"
                    />
                  )}
                </th>
                <th className="py-3.5 px-3 whitespace-nowrap">Tipo</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Código</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Puesto o Candidato</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Sede</th>
                <th className="py-3.5 px-3 text-center whitespace-nowrap">Curso / Año</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Motivo</th>
                <th className="py-3.5 px-3 text-center whitespace-nowrap">Archivado</th>
                <th className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-14 text-center text-neutral-500">
                    <FolderArchive className="w-10 h-10 text-neutral-300 mx-auto mb-2.5" />
                    <p className="font-semibold text-sm text-neutral-900">
                      No hay registros que coincidan con los filtros
                    </p>
                    <p className="text-xs text-neutral-500 mt-1">
                      Prueba cambiando el curso escolar, el motivo o restablece todos los filtros.
                    </p>
                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={resetAllFilters}
                        className="mt-3 px-3.5 py-1.5 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-xs font-semibold transition-colors cursor-pointer"
                      >
                        Ver todos los registros
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => {
                  const isVacante = item.type === 'vacante';
                  const candRecord = !isVacante ? (item.rawRecord as ArchiveRecordCandidate) : null;
                  const isSelected = !isVacante && selectedArchiveCandidateIds.includes(item.id);
                  return (
                    <tr
                      key={item.id}
                      className={`transition-colors cursor-pointer group ${
                        isSelected ? 'bg-teal-50/50' : 'hover:bg-neutral-50/90'
                      }`}
                      onClick={() => setSelectedItemForDetail(item)}
                    >
                      <td
                        className="py-3.5 pl-4 pr-2 text-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {!isVacante && (
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => handleToggleSelectCandidate(item.id)}
                            title="Seleccionar para renovar curso"
                            className="w-4 h-4 rounded border-neutral-300 text-teal-600 focus:ring-teal-500 cursor-pointer"
                          />
                        )}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                            isVacante
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : 'bg-brand-50 text-brand-800 border-brand-200'
                          }`}
                        >
                          {isVacante ? (
                            <>
                              <Briefcase className="w-3.5 h-3.5 text-amber-600" />
                              <span>Vacante</span>
                            </>
                          ) : (
                            <>
                              <Users className="w-3.5 h-3.5 text-brand-600" />
                              <span>Candidato</span>
                            </>
                          )}
                        </span>
                      </td>

                      <td className="py-3.5 px-3 font-mono font-semibold text-xs text-neutral-800 whitespace-nowrap tabular-nums">
                        {item.refCode}
                      </td>

                      <td className="py-3.5 px-3">
                        <p className="font-semibold text-xs sm:text-sm text-neutral-950 group-hover:text-brand-600 transition-colors leading-snug">
                          {item.title}
                        </p>
                        <p className="text-xs text-neutral-500 leading-snug">
                          {item.subTitle}
                        </p>
                      </td>

                      <td className="py-3.5 px-3">
                        <div className="text-xs text-neutral-800 leading-snug">
                          <span className="block font-medium">{item.colegio.split('(')[0].trim()}</span>
                          {item.colegio.includes('(') && (
                            <span className="text-xs text-neutral-400">
                              {item.colegio.split('(')[1]?.replace(')', '')}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-3 text-center whitespace-nowrap tabular-nums">
                        <span className="font-mono font-semibold text-xs text-neutral-900 block">
                          {item.cursoEscolar}
                        </span>
                        <span className="text-xs text-neutral-500">
                          {item.anioNatural}
                        </span>
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span className={`inline-block px-2.5 py-0.5 rounded-lg text-xs font-medium border ${getMotivoBadgeStyle(item.motivoCategoria)}`}>
                          {item.motivoLabel}
                        </span>
                      </td>

                      <td className="py-3.5 px-3 text-center font-mono text-xs text-neutral-600 whitespace-nowrap tabular-nums">
                        {item.fechaArchivo}
                      </td>

                      <td
                        className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedItemForDetail(item)}
                            className="px-2.5 py-1.5 text-neutral-700 hover:text-brand-700 rounded-lg hover:bg-brand-50 border border-neutral-200 hover:border-brand-200 transition-colors cursor-pointer inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap shrink-0"
                            title="Ver ficha completa"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Ver</span>
                          </button>

                          {!isVacante && candRecord && (
                            <button
                              type="button"
                              onClick={() => handleOpenRenewModal([candRecord])}
                              className="px-2.5 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                              title="Renovar expediente para un nuevo curso escolar conservando historial"
                            >
                              <CalendarPlus className="w-3.5 h-3.5 text-teal-700" />
                              <span>Renovar curso</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleReactivateItem(item)}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                            title="Devolver al panel activo"
                          >
                            <RotateCcw className="w-3.5 h-3.5 text-emerald-700" />
                            <span>Reactivar</span>
                          </button>

                          {!isVacante && candRecord && (
                            <button
                              type="button"
                              onClick={() => openSelectedDeleteModal([candRecord])}
                              className="p-1.5 rounded-lg text-neutral-400 hover:text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-colors cursor-pointer shrink-0"
                              title="Borrar candidato definitivamente del Archivo e Histórico"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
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

      {/* MODAL: Archivar Nuevo Registro */}
      {isNewArchiveModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/50 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-neutral-200 space-y-5 animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3.5 border-b border-neutral-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center">
                  <Archive className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base sm:text-lg text-neutral-950">
                    Archivar Registro en Histórico
                  </h3>
                  <p className="text-xs text-neutral-500">
                    Traslada una vacante o candidatura activa al archivo por curso escolar
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsNewArchiveModalOpen(false)}
                className="p-2 text-neutral-400 hover:text-neutral-700 rounded-xl hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleExecuteArchive} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-neutral-700 block mb-1.5">
                  ¿Qué deseas archivar?
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setArchiveTargetType('vacante');
                      setSelectedTargetId(activeVacancies[0]?.id || '');
                    }}
                    className={`p-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                      archiveTargetType === 'vacante'
                        ? 'border-amber-500 bg-amber-50 text-amber-900'
                        : 'border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50'
                    }`}
                  >
                    <Briefcase className="w-4 h-4 text-amber-600" />
                    <span>Vacante / Convocatoria</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setArchiveTargetType('candidato');
                      setSelectedTargetId(activeCandidates[0]?.id || '');
                    }}
                    className={`p-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                      archiveTargetType === 'candidato'
                        ? 'border-brand-600 bg-brand-50 text-brand-900'
                        : 'border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50'
                    }`}
                  >
                    <Users className="w-4 h-4 text-brand-600" />
                    <span>Candidato / Aspirante</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-neutral-700 block mb-1">
                  {archiveTargetType === 'vacante' ? 'Vacante a archivar' : 'Candidato a archivar'}
                </label>
                {archiveTargetType === 'vacante' ? (
                  <select
                    value={selectedTargetId}
                    onChange={(e) => setSelectedTargetId(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-neutral-200 focus:outline-none focus:border-amber-600 bg-white text-neutral-900"
                  >
                    {activeVacancies.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.numRegistro} — {v.puestoVacante} ({v.nombreColegio.split('(')[0]})
                      </option>
                    ))}
                  </select>
                ) : (
                  <select
                    value={selectedTargetId}
                    onChange={(e) => setSelectedTargetId(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-neutral-200 focus:outline-none focus:border-brand-600 bg-white text-neutral-900"
                  >
                    {sortCandidatesByRegistrationDateDesc(activeCandidates).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} — {c.specialty} ({c.stageLabel})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-neutral-700 block mb-1">
                    Curso escolar
                  </label>
                  <select
                    value={targetCurso}
                    onChange={(e) => setTargetCurso(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-neutral-200 focus:outline-none focus:border-brand-600 bg-white text-neutral-900"
                  >
                    {CURSOS_ESCOLARES.map((c) => (
                      <option key={c} value={c}>
                        Curso {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-neutral-700 block mb-1">
                    Año natural
                  </label>
                  <select
                    value={targetAnio}
                    onChange={(e) => setTargetAnio(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-neutral-200 focus:outline-none focus:border-brand-600 bg-white text-neutral-900"
                  >
                    {ANIOS_NATURALES.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-neutral-700 block mb-1">
                  Motivo de archivo
                </label>
                {archiveTargetType === 'vacante' ? (
                  <select
                    value={targetMotivoVacante}
                    onChange={(e) => setTargetMotivoVacante(e.target.value as MotivoArchivoVacante)}
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-neutral-200 focus:outline-none focus:border-amber-600 bg-white text-neutral-900"
                  >
                    <option value="vencida_plazo">Vencida por plazo (Fin de recepción)</option>
                    <option value="anulada_direccion">Anulada por dirección</option>
                    <option value="desierta">Declarada desierta</option>
                    <option value="cubierta_cerrada">Cubierta y concluida</option>
                    <option value="duplicada">Registro duplicado o subsanado</option>
                    <option value="cambio_necesidad">Cambio sobrevenido de necesidad</option>
                  </select>
                ) : (
                  <select
                    value={targetMotivoCandidato}
                    onChange={(e) => setTargetMotivoCandidato(e.target.value as MotivoArchivoCandidato)}
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-neutral-200 focus:outline-none focus:border-brand-600 bg-white text-neutral-900"
                  >
                    <option value="bolsa_reserva">Bolsa de Reserva (Continuar próximo curso)</option>
                    <option value="descartado_criba">Descartado en criba curricular</option>
                    <option value="no_supero_entrevista">Proceso finalizado sin oferta</option>
                    <option value="baja_voluntaria">Baja voluntaria del aspirante</option>
                    <option value="contratado_historico">Contratado en curso pasado</option>
                    <option value="expiracion_rgpd">Expiración RGPD (2 años)</option>
                    <option value="incompatibilidad_horaria">Incompatibilidad horaria o territorial</option>
                  </select>
                )}
              </div>

              <div>
                <label className="text-xs font-semibold text-neutral-700 block mb-1">
                  Observaciones (opcional)
                </label>
                <textarea
                  rows={2}
                  value={targetObservaciones}
                  onChange={(e) => setTargetObservaciones(e.target.value)}
                  placeholder="Ej. Convocatoria cerrada al finalizar el plazo..."
                  className="w-full px-3.5 py-2 text-xs sm:text-sm rounded-xl border border-neutral-200 focus:outline-none focus:border-brand-600 text-neutral-900"
                />
              </div>

              <div className="pt-3 flex items-center justify-end gap-2.5 border-t border-neutral-100">
                <button
                  type="button"
                  onClick={() => setIsNewArchiveModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-neutral-200 text-neutral-700 text-xs sm:text-sm font-medium hover:bg-neutral-100 transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                >
                  Confirmar y Archivar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Detalle de Expediente Histórico */}
      {selectedItemForDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/50 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-neutral-200 space-y-5 animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3.5 border-b border-neutral-100">
              <div className="flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-xl border flex items-center justify-center ${
                    selectedItemForDetail.type === 'vacante'
                      ? 'bg-amber-50 border-amber-200 text-amber-700'
                      : 'bg-brand-50 border-brand-200 text-brand-700'
                  }`}
                >
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <span className="font-mono font-semibold text-xs text-neutral-600 bg-neutral-100 px-2 py-0.5 rounded border border-neutral-200 tabular-nums">
                    {selectedItemForDetail.refCode}
                  </span>
                  <h3 className="font-bold text-base sm:text-lg text-neutral-950 mt-0.5">
                    {selectedItemForDetail.title}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedItemForDetail(null)}
                className="p-2 text-neutral-400 hover:text-neutral-700 rounded-xl hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs sm:text-sm">
              <div className="grid grid-cols-2 gap-3 bg-neutral-50 p-4 rounded-xl border border-neutral-200">
                <div>
                  <span className="text-xs text-neutral-500 block">Curso escolar</span>
                  <span className="font-semibold text-neutral-900 font-mono tabular-nums">{selectedItemForDetail.cursoEscolar}</span>
                </div>
                <div>
                  <span className="text-xs text-neutral-500 block">Año natural</span>
                  <span className="font-semibold text-neutral-900 font-mono tabular-nums">{selectedItemForDetail.anioNatural}</span>
                </div>
                <div>
                  <span className="text-xs text-neutral-500 block">Fecha de archivo</span>
                  <span className="font-semibold text-neutral-900 tabular-nums">{selectedItemForDetail.fechaArchivo}</span>
                </div>
                <div>
                  <span className="text-xs text-neutral-500 block">Tipo de registro</span>
                  <span className="font-semibold text-neutral-900 capitalize">{selectedItemForDetail.type}</span>
                </div>
              </div>

              <div>
                <span className="text-xs text-neutral-500 block mb-1">Motivo de archivo</span>
                <span className={`inline-block px-3 py-1 rounded-lg text-xs font-semibold border ${getMotivoBadgeStyle(selectedItemForDetail.motivoCategoria)}`}>
                  {selectedItemForDetail.motivoLabel}
                </span>
              </div>

              <div>
                <span className="text-xs text-neutral-500 block mb-0.5">Colegio o sede</span>
                <p className="font-semibold text-neutral-900">{selectedItemForDetail.colegio}</p>
              </div>

              {selectedItemForDetail.observaciones && (
                <div>
                  <span className="text-xs text-neutral-500 block mb-1">Observaciones</span>
                  <p className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 text-neutral-700 leading-relaxed text-xs sm:text-sm">
                    {selectedItemForDetail.observaciones}
                  </p>
                </div>
              )}

              {selectedItemForDetail.type === 'candidato' &&
                ((selectedItemForDetail.rawRecord as ArchiveRecordCandidate).historialCursos?.length ?? 0) > 0 && (
                  <div>
                    <span className="text-xs font-semibold text-neutral-700 flex items-center gap-1.5 mb-1.5">
                      <History className="w-3.5 h-3.5 text-teal-600" />
                      <span>Trazabilidad por cursos escolares</span>
                    </span>
                    <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                      {(selectedItemForDetail.rawRecord as ArchiveRecordCandidate).historialCursos?.map((entry) => (
                        <div
                          key={entry.id}
                          className="p-2.5 rounded-xl bg-neutral-50 border border-neutral-200 text-xs flex items-start justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-neutral-900">
                              Curso {entry.cursoEscolar} · {entry.motivoLabel}
                            </p>
                            {entry.observaciones && (
                              <p className="text-neutral-600 mt-0.5 leading-snug">{entry.observaciones}</p>
                            )}
                          </div>
                          <span className="font-mono text-[11px] text-neutral-500 shrink-0 tabular-nums">
                            {entry.fecha}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
            </div>

            <div className="pt-3 flex flex-wrap items-center justify-between gap-2 border-t border-neutral-100">
              <div className="flex flex-wrap items-center gap-2">
                {selectedItemForDetail.type === 'candidato' && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        handleOpenRenewModal([selectedItemForDetail.rawRecord as ArchiveRecordCandidate])
                      }
                      className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer flex items-center gap-1.5"
                    >
                      <CalendarPlus className="w-4 h-4" />
                      <span>Renovar para próximo curso</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        openSelectedDeleteModal([selectedItemForDetail.rawRecord as ArchiveRecordCandidate])
                      }
                      className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs sm:text-sm font-semibold transition-colors cursor-pointer flex items-center gap-1.5"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Borrar definitivamente</span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => {
                    handleReactivateItem(selectedItemForDetail);
                    setSelectedItemForDetail(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Reactivar Expediente</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setSelectedItemForDetail(null)}
                className="px-4 py-2 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-xs sm:text-sm font-medium transition-colors cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Renovar Candidato(s) para Nuevo Curso Escolar */}
      {renewModalRecords && renewModalRecords.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/55 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-neutral-200 space-y-5 animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3.5 border-b border-neutral-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200 text-teal-700 flex items-center justify-center">
                  <CalendarPlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base sm:text-lg text-neutral-950">
                    Renovar para Nuevo Curso Escolar
                  </h3>
                  <p className="text-xs text-neutral-500">
                    Conserva el expediente íntegro y reactiva al candidato para el curso elegido
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRenewModalRecords(null)}
                className="p-2 text-neutral-400 hover:text-neutral-700 rounded-xl hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleExecuteRenew} className="space-y-4">
              <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 max-h-36 overflow-y-auto space-y-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 block">
                  {renewModalRecords.length === 1
                    ? 'Candidato a renovar:'
                    : `${renewModalRecords.length} candidatos seleccionados:`}
                </span>
                {renewModalRecords.slice(0, 30).map((rec) => (
                  <div
                    key={rec.id}
                    className="flex items-center justify-between gap-2 text-xs py-1 border-b border-neutral-200/60 last:border-none"
                  >
                    <span className="font-semibold text-neutral-900 truncate">{rec.candidateName}</span>
                    <span className="text-neutral-500 font-mono shrink-0">Curso {rec.cursoEscolar}</span>
                  </div>
                ))}
                {renewModalRecords.length > 30 && (
                  <p className="text-[11px] font-semibold text-teal-800 pt-1">
                    ...y {renewModalRecords.length - 30} candidatos más.
                  </p>
                )}
              </div>

              <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 text-xs text-teal-900 leading-relaxed">
                Se mantendrán intactas todas las evaluaciones del tribunal, entrevistas previas, observaciones, valoraciones y documentos adjuntos.
              </div>

              <div>
                <label className="text-xs font-semibold text-neutral-700 block mb-1">
                  Curso escolar destino
                </label>
                <select
                  value={renewTargetCourse}
                  onChange={(e) => setRenewTargetCourse(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs sm:text-sm font-semibold rounded-xl border border-neutral-200 focus:outline-none focus:border-teal-600 bg-white text-neutral-900 cursor-pointer"
                >
                  {CURSOS_ESCOLARES.map((c) => (
                    <option key={c} value={c}>
                      Curso {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-neutral-700 block mb-1">
                  Nota de renovación (opcional)
                </label>
                <textarea
                  rows={2}
                  value={renewNote}
                  onChange={(e) => setRenewNote(e.target.value)}
                  placeholder="Ej. El aspirante confirma disponibilidad y desea continuar en bolsa..."
                  className="w-full px-3.5 py-2 text-xs sm:text-sm rounded-xl border border-neutral-200 focus:outline-none focus:border-teal-600 text-neutral-900 resize-none"
                />
              </div>

              <div className="pt-3 flex items-center justify-end gap-2.5 border-t border-neutral-100">
                <button
                  type="button"
                  onClick={() => setRenewModalRecords(null)}
                  className="px-4 py-2 rounded-xl border border-neutral-200 text-neutral-700 text-xs sm:text-sm font-medium hover:bg-neutral-100 transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isRenewing}
                  className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <CalendarPlus className="w-4 h-4" />
                  <span>{isRenewing ? 'Renovando...' : 'Confirmar Renovación'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Propuestas y Criterios de Archivo */}
      {isProposalsModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/50 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-neutral-200 space-y-5 animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3.5 border-b border-neutral-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base sm:text-lg text-neutral-950">
                    Criterios y Guía de Archivo Histórico
                  </h3>
                  <p className="text-xs text-neutral-500">
                    Buenas prácticas para la custodia documental de RRHH y RGPD
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsProposalsModalOpen(false)}
                className="p-2 text-neutral-400 hover:text-neutral-700 rounded-xl hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              {ARCHIVE_BEST_PRACTICES.map((bp, i) => (
                <div key={i} className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 space-y-1">
                  <h4 className="font-semibold text-xs sm:text-sm text-neutral-900 flex items-center gap-2">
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
                className="px-4 py-2 rounded-xl bg-neutral-900 text-white text-xs sm:text-sm font-semibold hover:bg-neutral-800 transition-colors cursor-pointer"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}
      {/* MODAL: Confirmación de Borrado Definitivo (Selección o Borrado Total) */}
      {(isTotalDeleteModal || (deleteModalRecords && deleteModalRecords.length > 0)) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-950/65 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-neutral-200 space-y-5 animate-in zoom-in-95">
            <div className="flex items-start justify-between gap-3 pb-3.5 border-b border-neutral-100">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-rose-100 border border-rose-200 text-rose-700 flex items-center justify-center shrink-0">
                  {isTotalDeleteModal ? (
                    <AlertTriangle className="w-5 h-5 text-rose-600" />
                  ) : (
                    <Trash2 className="w-5 h-5 text-rose-600" />
                  )}
                </div>
                <div>
                  <h3 className="font-bold text-base sm:text-lg text-neutral-950">
                    {isTotalDeleteModal
                      ? 'Borrado total de candidatos en Archivo e Histórico'
                      : `¿Borrar definitivamente ${totalModalTargetRecords.length} candidato${totalModalTargetRecords.length > 1 ? 's' : ''}?`}
                  </h3>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    Eliminación permanente e irreversible del histórico y su reserva asociada
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isDeletingCandidates}
                onClick={() => {
                  setDeleteModalRecords(null);
                  setIsTotalDeleteModal(false);
                  setTotalDeleteConfirmed(false);
                }}
                className="p-2 text-neutral-400 hover:text-neutral-700 rounded-xl hover:bg-neutral-100 cursor-pointer disabled:opacity-50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isTotalDeleteModal &&
              visibleCandidateRecords.length > 0 &&
              visibleCandidateRecords.length < archivedCandidates.length && (
                <div className="space-y-2">
                  <span className="text-xs font-semibold text-neutral-700 block">
                    Alcance del borrado total:
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setTotalDeleteScope('visible')}
                      className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                        totalDeleteScope === 'visible'
                          ? 'border-rose-500 bg-rose-50 text-rose-950'
                          : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
                      }`}
                    >
                      <span className="font-bold text-xs block">
                        Solo filtrados visibles ({visibleCandidateRecords.length})
                      </span>
                      <span className="text-[11px] text-neutral-500 mt-0.5 block">
                        Borra únicamente los candidatos mostrados con los filtros actuales
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTotalDeleteScope('all')}
                      className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                        totalDeleteScope === 'all'
                          ? 'border-rose-500 bg-rose-50 text-rose-950'
                          : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
                      }`}
                    >
                      <span className="font-bold text-xs block">
                        Todo el archivo ({archivedCandidates.length})
                      </span>
                      <span className="text-[11px] text-neutral-500 mt-0.5 block">
                        Vacía todos los candidatos de Archivo e Histórico
                      </span>
                    </button>
                  </div>
                </div>
              )}

            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 leading-relaxed">
              Esta acción eliminará definitivamente <strong>{totalModalTargetRecords.length}</strong>{' '}
              {totalModalTargetRecords.length === 1 ? 'expediente de candidato' : 'expedientes de candidatos'} de Archivo e Histórico (incluyendo registros de Bolsa de Reserva asociados). Las vacantes archivadas no se verán afectadas.
            </div>

            {totalModalTargetRecords.length > 0 && (
              <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 max-h-44 overflow-y-auto space-y-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 block">
                  Candidatos que se borrarán definitivamente:
                </span>
                {totalModalTargetRecords.slice(0, 25).map((rec) => (
                  <div
                    key={rec.id}
                    className="flex items-center justify-between gap-2 text-xs py-1 border-b border-neutral-200/60 last:border-none"
                  >
                    <span className="font-semibold text-neutral-900 truncate">{rec.candidateName}</span>
                    <span className="text-neutral-500 font-mono shrink-0">
                      Curso {rec.cursoEscolar} · {rec.motivoLabel}
                    </span>
                  </div>
                ))}
                {totalModalTargetRecords.length > 25 && (
                  <p className="text-[11px] font-semibold text-rose-700 pt-1">
                    ...y {totalModalTargetRecords.length - 25} candidatos más.
                  </p>
                )}
              </div>
            )}

            {isTotalDeleteModal && (
              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-neutral-50 border border-neutral-200 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={totalDeleteConfirmed}
                  onChange={(e) => setTotalDeleteConfirmed(e.target.checked)}
                  className="w-4 h-4 mt-0.5 rounded border-neutral-300 text-rose-600 focus:ring-rose-500 cursor-pointer"
                />
                <span className="text-xs font-medium text-neutral-800 leading-snug">
                  Confirmo que deseo realizar el borrado definitivo de estos{' '}
                  <strong>{totalModalTargetRecords.length}</strong> candidatos y entiendo que no se pueden recuperar.
                </span>
              </label>
            )}

            <div className="pt-3 flex items-center justify-end gap-2.5 border-t border-neutral-100">
              <button
                type="button"
                disabled={isDeletingCandidates}
                onClick={() => {
                  setDeleteModalRecords(null);
                  setIsTotalDeleteModal(false);
                  setTotalDeleteConfirmed(false);
                }}
                className="px-4 py-2 rounded-xl border border-neutral-200 text-neutral-700 text-xs sm:text-sm font-medium hover:bg-neutral-100 transition-colors cursor-pointer disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={
                  isDeletingCandidates ||
                  totalModalTargetRecords.length === 0 ||
                  (isTotalDeleteModal && !totalDeleteConfirmed)
                }
                onClick={handleExecuteDeleteCandidates}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer flex items-center gap-1.5 shadow-2xs"
              >
                <Trash2 className="w-4 h-4" />
                <span>
                  {isDeletingCandidates
                    ? 'Borrando...'
                    : `Sí, Borrar Definitivamente (${totalModalTargetRecords.length})`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
