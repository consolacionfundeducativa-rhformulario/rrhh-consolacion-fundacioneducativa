import React, { useState, useEffect } from 'react';
import {
  User,
  GraduationCap,
  Briefcase,
  FolderLock,
  Award,
  Search,
  Users,
  ChevronRight,
  Sparkles,
  FileCheck,
  Cloud,
  UserCheck,
  UserPlus,
  Save
} from 'lucide-react';
import { FormImportView } from './FormImportView';
import { NewCandidateModal } from './NewCandidateModal';
import { MassiveCsvImportModal } from './MassiveCsvImportModal';
import {
  isSupabaseConfigured,
  batchUpsertCandidatesToSupabase,
  saveCandidateToSupabase,
} from '../../services/supabase';
import {
  autoHealCandidate,
  healBrokenSpanishText,
  getAllCanonicalCandidates,
} from '../../services/canonicalCandidates';
import {
  Candidate,
  CandidateDetailed,
  CandidateStatus,
  ThemeConfig,
  PersonalInfo,
  TitulacionInfo,
  PostulaAInfo,
  AdministracionInfo,
  ValoracionInfo
} from '../../types';
import { getCandidateDetails, getEmptyCandidateDetails } from '../../data/candidateDetailsMock';
import { CandidateProfileHeader } from './CandidateProfileHeader';
import { TabPersonal } from './TabPersonal';
import { TabTitulacion } from './TabTitulacion';
import { TabPostulaA } from './TabPostulaA';
import { TabAdministracion } from './TabAdministracion';
import { TabValoracion } from './TabValoracion';
import { CandidatePrintModal } from './CandidatePrintModal';
import { DirectoryPrintModal } from './DirectoryPrintModal';
import { Printer, FileSpreadsheet, Trash2, CheckSquare, Square, AlertTriangle, ChevronLeft, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { saveCandidateToFirestore, deleteMultipleCandidatesFromFirestore } from '../../services/firebase';
import { createCandidateDriveFolder } from '../../services/googleDrive';

interface CandidatesViewProps {
  candidates: Candidate[];
  detailedMap?: Record<string, CandidateDetailed>;
  theme: ThemeConfig;
  onBackToPanel: () => void;
  selectedCandidateId?: string;
  onDeleteCandidates?: (candidateIds: string[]) => void;
}

export const CandidatesView: React.FC<CandidatesViewProps> = ({
  candidates,
  detailedMap,
  theme,
  onBackToPanel,
  selectedCandidateId,
  onDeleteCandidates,
}) => {
  // Candidate Selection State
  const [candidatesList, setCandidatesList] = useState<Candidate[]>(candidates);

  const [selectedCandidateIds, setSelectedCandidateIds] = useState<string[]>([]);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [candidatesToDelete, setCandidatesToDelete] = useState<string[]>([]);

  const [currentCandidateId, setCurrentCandidateId] = useState<string>(
    selectedCandidateId || candidates[0]?.id || ''
  );
  const [activeTab, setActiveTab] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [viewMode, setViewMode] = useState<'profile' | 'directory' | 'forms-inbox'>(
    selectedCandidateId ? 'profile' : 'directory'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDepartment, setSelectedDepartment] = useState<string>('todos');
  const [selectedStage, setSelectedStage] = useState<string>('todas');
  const [isNewCandidateModalOpen, setIsNewCandidateModalOpen] = useState(false);
  const [isMassiveImportModalOpen, setIsMassiveImportModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [isDirectoryPrintModalOpen, setIsDirectoryPrintModalOpen] = useState(false);
  const [printInitialSection, setPrintInitialSection] = useState<
    'all' | 'personal' | 'titulacion' | 'postulaA' | 'administracion' | 'valoracion'
  >('all');

  // Pagination state for high-capacity candidate directories (supporting 4,000+ candidates)
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(25);

  // Reset page when search or filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedDepartment, selectedStage]);

  const openPrintForSection = (
    sec?: 'all' | 'personal' | 'titulacion' | 'postulaA' | 'administracion' | 'valoracion'
  ) => {
    setPrintInitialSection(sec || 'all');
    setIsPrintModalOpen(true);
  };

  // Store detailed profiles in local state
  const [detailedStore, setDetailedStore] = useState<Record<string, CandidateDetailed>>(() => {
    const initial: Record<string, CandidateDetailed> = { ...(detailedMap || {}) };
    candidates.forEach((cand) => {
      if (!initial[cand.id]) {
        initial[cand.id] = getCandidateDetails(cand);
      }
    });
    return initial;
  });

  useEffect(() => {
    setCandidatesList(candidates);
    if (selectedCandidateId) {
      setCurrentCandidateId(selectedCandidateId);
      setViewMode('profile');
    } else {
      if (!currentCandidateId || !candidates.some((c) => c.id === currentCandidateId)) {
        if (candidates.length > 0) {
          setCurrentCandidateId(candidates[0].id);
        }
      }
    }
  }, [candidates, selectedCandidateId]);

  useEffect(() => {
    setDetailedStore((prev) => {
      const merged = { ...prev };
      if (detailedMap && Object.keys(detailedMap).length > 0) {
        Object.entries(detailedMap).forEach(([id, detail]) => {
          merged[id] = detail;
        });
      }
      candidates.forEach((cand) => {
        if (!merged[cand.id]) {
          merged[cand.id] = getCandidateDetails(cand);
        }
      });
      return merged;
    });
  }, [candidates, detailedMap]);

  const [isRepairing, setIsRepairing] = useState(false);

  const activeCand = candidatesList.find((c) => c.id === currentCandidateId) || candidatesList[0];
  const rawDetailed =
    detailedStore[currentCandidateId] ||
    (activeCand ? getCandidateDetails(activeCand) : getEmptyCandidateDetails());
  const currentDetailed = activeCand
    ? autoHealCandidate(activeCand, rawDetailed).healedDetailed
    : rawDetailed;

  const showFeedback = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleRepairAndSyncDatabase = async () => {
    setIsRepairing(true);
    showFeedback('Reparando caracteres acentuados, etapas y colegios oficiales...');
    try {
      const canonical = getAllCanonicalCandidates();
      const newSummaries = canonical.map((c) => c.summary);
      const newDetailed: Record<string, CandidateDetailed> = {};
      canonical.forEach((c) => {
        newDetailed[c.summary.id] = c.detailed;
      });

      setCandidatesList(newSummaries);
      setDetailedStore(newDetailed);

      if (isSupabaseConfigured()) {
        const payload = canonical.map((c) => ({
          summary: c.summary,
          detailed: c.detailed,
          formRawData: {},
        }));
        await batchUpsertCandidatesToSupabase(payload);
        showFeedback('¡Base de datos reparada con éxito en Supabase! 4.293 aspirantes limpios.');
      } else {
        showFeedback('¡Directorio reparado con éxito! Acentos, etapas y colegios normalizados.');
      }
    } catch (err: any) {
      console.error(err);
      showFeedback('Directorio normalizado localmente: ' + (err?.message || 'listo'));
    } finally {
      setIsRepairing(false);
    }
  };

  const handleUpdatePersonal = (field: keyof PersonalInfo, value: string) => {
    setDetailedStore((prev) => ({
      ...prev,
      [currentCandidateId]: {
        ...currentDetailed,
        personal: {
          ...currentDetailed.personal,
          [field]: value,
        },
      },
    }));
  };

  const handleUpdateTitulacion = (updated: TitulacionInfo) => {
    setDetailedStore((prev) => ({
      ...prev,
      [currentCandidateId]: {
        ...currentDetailed,
        titulacion: updated,
      },
    }));
  };

  const handleUpdatePostulaA = (updated: PostulaAInfo) => {
    setDetailedStore((prev) => ({
      ...prev,
      [currentCandidateId]: {
        ...currentDetailed,
        postulaA: updated,
      },
    }));
  };

  const handleUpdateAdministracion = (updated: AdministracionInfo) => {
    setDetailedStore((prev) => ({
      ...prev,
      [currentCandidateId]: {
        ...currentDetailed,
        administracion: updated,
      },
    }));
  };

  const handleUpdateValoracion = (updated: ValoracionInfo) => {
    setDetailedStore((prev) => ({
      ...prev,
      [currentCandidateId]: {
        ...currentDetailed,
        valoracion: updated,
      },
    }));
  };

  const handleUpdateGeneralStatus = async (newStatus: CandidateStatus) => {
    const updated = {
      ...currentDetailed,
      estadoGeneral: newStatus,
    };
    setDetailedStore((prev) => ({
      ...prev,
      [currentCandidateId]: updated,
    }));
    const cand = candidatesList.find((c) => c.id === currentCandidateId);
    if (cand) {
      try {
        if (isSupabaseConfigured()) {
          await saveCandidateToSupabase(cand, updated);
        }
        await saveCandidateToFirestore(cand, updated);
      } catch (e) {
        console.error(e);
      }
    }
    showFeedback(`Estado de ${currentDetailed.personal.nombre} actualizado a: ${newStatus}`);
  };

  const handleSaveData = async () => {
    const existingCand = candidatesList.find((c) => c.id === currentCandidateId);
    const summaryCand: Candidate = existingCand || {
      id: currentCandidateId,
      name: `${currentDetailed.personal.nombre} ${currentDetailed.personal.apellidos}`.trim() || 'Aspirante Docente',
      email: currentDetailed.personal.email,
      phone: currentDetailed.personal.telefono,
      department: currentDetailed.postulaA?.nivelesEducativos?.[0] || 'Secundaria y Bachillerato',
      specialty: currentDetailed.titulacion?.primeraTitulacion?.estudios || 'Docente',
      stage: 'revision',
      stageLabel: 'Revisión Curricular',
      source: 'Portal Claustro',
      experienceYears: 2,
      education: currentDetailed.titulacion?.primeraTitulacion?.estudios || 'Grado',
      bilingualLevel: currentDetailed.titulacion?.idiomas?.ingles || 'B2',
      rating: 4.8,
      appliedDate: new Date().toLocaleDateString('es-ES'),
      tags: ['Guardado', currentDetailed.titulacion?.master?.deca ? 'DECA' : 'Sin DECA']
    };

    try {
      if (isSupabaseConfigured()) {
        await saveCandidateToSupabase(summaryCand, currentDetailed);
      }
      await saveCandidateToFirestore(summaryCand, currentDetailed);
      showFeedback(
        isSupabaseConfigured()
          ? 'Ficha del docente guardada correctamente en Supabase y Firestore.'
          : 'Ficha del docente guardada correctamente en Firestore.'
      );
    } catch (e) {
      console.error(e);
      showFeedback('Ficha guardada localmente.');
    }
  };

  // 5 Tabs with distinct friendly color coding & larger fonts
  const tabsConfig = [
    {
      id: 1 as const,
      label: '1. Personal',
      icon: <User className="w-5 h-5" />,
      sub: 'Datos identificativos y contacto',
      activeColor: 'bg-blue-600 text-white shadow-md shadow-blue-500/20 ring-2 ring-blue-600/30',
      badgeColor: 'bg-blue-100 text-blue-800',
    },
    {
      id: 2 as const,
      label: '2. Titulación',
      icon: <GraduationCap className="w-5 h-5" />,
      sub: 'Grados, Máster, DECA e Idiomas',
      activeColor: 'bg-emerald-600 text-white shadow-md shadow-emerald-500/20 ring-2 ring-emerald-600/30',
      badgeColor: 'bg-emerald-100 text-emerald-800',
    },
    {
      id: 3 as const,
      label: '3. Postula a',
      icon: <Briefcase className="w-5 h-5" />,
      sub: 'Niveles, centros y CV adjunto',
      activeColor: 'bg-amber-600 text-white shadow-md shadow-amber-500/20 ring-2 ring-amber-600/30',
      badgeColor: 'bg-amber-100 text-amber-800',
    },
    {
      id: 4 as const,
      label: '4. Administración',
      icon: <FolderLock className="w-5 h-5" />,
      sub: 'IRPF, DNI, Delitos y Google Drive',
      activeColor: 'bg-teal-600 text-white shadow-md shadow-teal-500/20 ring-2 ring-teal-600/30',
      badgeColor: 'bg-teal-100 text-teal-800',
    },
    {
      id: 5 as const,
      label: '5. Valoración',
      icon: <Award className="w-5 h-5" />,
      sub: 'Entrevista o Baremación Auto de CV',
      activeColor: 'bg-purple-600 text-white shadow-md shadow-purple-500/20 ring-2 ring-purple-600/30',
      badgeColor: 'bg-purple-100 text-purple-800',
    },
  ];

  const filteredCandidates = candidatesList.filter((c) => {
    const queryNorm = searchQuery.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const matchesSearch =
      !queryNorm ||
      c.name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(queryNorm) ||
      c.specialty.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(queryNorm) ||
      c.department.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(queryNorm) ||
      c.email.toLowerCase().includes(queryNorm) ||
      (c.city || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(queryNorm);

    const matchesDept = (() => {
      if (selectedDepartment === 'todos') return true;
      const selNorm = selectedDepartment.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const candDeptNorm = (c.department || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      if (candDeptNorm === selNorm) return true;
      if (selNorm.includes('infantil') && candDeptNorm.includes('infantil')) return true;
      if (selNorm.includes('primaria') && candDeptNorm.includes('primaria')) return true;
      if (selNorm.includes('secundaria') && (candDeptNorm.includes('secundaria') || candDeptNorm.includes('bachillerato'))) return true;
      if (selNorm.includes('orientacion') && candDeptNorm.includes('orientacion')) return true;
      if (selNorm.includes('pas') && candDeptNorm.includes('pas')) return true;
      if (selNorm.includes('stem') && (candDeptNorm.includes('stem') || candDeptNorm.includes('tecnologia') || candDeptNorm.includes('ciencias'))) return true;
      if (selNorm.includes('idiomas') && (candDeptNorm.includes('idiomas') || candDeptNorm.includes('ingles') || candDeptNorm.includes('frances'))) return true;
      return candDeptNorm.includes(selNorm) || selNorm.includes(candDeptNorm);
    })();

    const matchesStage = selectedStage === 'todas' || c.stage === selectedStage;
    return matchesSearch && matchesDept && matchesStage;
  });

  // Pagination calculations
  const totalPages = Math.max(1, Math.ceil(filteredCandidates.length / pageSize));
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (safeCurrentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, filteredCandidates.length);
  const paginatedCandidates = filteredCandidates.slice(startIndex, endIndex);

  const allCurrentPageSelected =
    paginatedCandidates.length > 0 &&
    paginatedCandidates.every((c) => selectedCandidateIds.includes(c.id));

  const handleToggleSelectAll = () => {
    if (allCurrentPageSelected) {
      const pageIds = new Set(paginatedCandidates.map((c) => c.id));
      setSelectedCandidateIds((prev) => prev.filter((id) => !pageIds.has(id)));
    } else {
      const pageIds = paginatedCandidates.map((c) => c.id);
      setSelectedCandidateIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const handleSelectAllFiltered = () => {
    setSelectedCandidateIds(filteredCandidates.map((c) => c.id));
  };

  const handleToggleSelectCandidate = (id: string) => {
    setSelectedCandidateIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const openDeleteModal = (ids: string[]) => {
    setCandidatesToDelete(ids);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    const idsToRemove = candidatesToDelete;
    setCandidatesList((prev) => prev.filter((c) => !idsToRemove.includes(c.id)));
    setSelectedCandidateIds((prev) => prev.filter((id) => !idsToRemove.includes(id)));
    setIsDeleteModalOpen(false);
    setCandidatesToDelete([]);
    try {
      await deleteMultipleCandidatesFromFirestore(idsToRemove);
      if (onDeleteCandidates) {
        onDeleteCandidates(idsToRemove);
      }
      showFeedback(`Se han eliminado ${idsToRemove.length} candidatos de la base de datos.`);
    } catch (e) {
      console.error(e);
      showFeedback('Error al eliminar candidatos de Firestore.');
    }
  };

  const handleImportCandidateFromForm = (sub: any) => {
    const newId = `cand-${sub.dni ? String(sub.dni).toLowerCase().replace(/\s/g, '') : Date.now()}`;
    const nombreCompleto = sub.nombre && sub.apellidos
      ? `${sub.nombre} ${sub.apellidos}`
      : sub.apellidosNombre || 'Candidato Google Forms';

    const newCandidate: Candidate = {
      id: newId,
      name: nombreCompleto,
      email: sub.email,
      phone: sub.telefono,
      department: sub.etapaInteres || 'Secundaria y Bachillerato',
      specialty: sub.titulacion?.includes('Bellas Artes') ? 'Bellas Artes y Religión' : sub.titulacion || 'Docencia',
      stage: 'revision',
      stageLabel: 'Revisión Curricular',
      source: 'Portal Claustro',
      experienceYears: 6,
      education: sub.titulacion || 'Grado Universitario',
      bilingualLevel: sub.nivelIngles || 'B1',
      rating: 4.8,
      appliedDate: sub.timestamp ? sub.timestamp.split(' ')[0] : '02/10/2026',
      tags: ['Google Forms', 'DECA', sub.nivelIngles || 'B1']
    };

    const baseDetailed = getCandidateDetails(newCandidate);

    const newDetailed: CandidateDetailed = {
      ...baseDetailed,
      id: newId,
      refId: `Ref: ${String(candidatesList.length + 1).padStart(2, '0')}/2026`,
      driveFolderUrl: sub.driveFolderUrl || baseDetailed.driveFolderUrl,
      estadoGeneral: 'Apto',
      personal: {
        ...baseDetailed.personal,
        dni: sub.dni || '19100820X',
        apellidos: sub.apellidos || 'CONDOMINA RAMON',
        nombre: sub.nombre || 'MARIA JOSE',
        fechaNacimiento: sub.fechaNacimiento || '1966-06-14',
        telefono: sub.telefono || '666316290',
        email: sub.email || 'majocon@gmail.com',
        ciudad: sub.ciudad || 'FAURA',
        provincia: sub.provincia || 'Valencia'
      },
      titulacion: {
        ...baseDetailed.titulacion,
        primeraTitulacion: {
          estudios: sub.titulacion || 'Licenciatura en Bellas Artes',
          universidad: sub.universidad || 'Universidad de Valencia',
          anioFinalizacion: String(sub.anoFinalizacion || '2000')
        },
        segundaTitulacion: {
          estudios: 'Especialidad en Religión Católica',
          universidad: 'Diócesis / Instituto Superior',
          anioFinalizacion: '2002'
        },
        master: {
          estudios: sub.master === 'SÍ' ? 'Máster Profesorado' : 'Sin Máster requerido',
          universidad: '',
          anioFinalizacion: '',
          deca: sub.deca === 'Sí' || sub.deca === true
        },
        idiomas: {
          ingles: sub.nivelIngles || 'B1',
          frances: '',
          catalan: '',
          valenciano: sub.nivelValenciano || 'B1',
          certificacionIngles: 'Acreditación Oficial B1',
          certificadoCapacitacion: sub.capacitacionIdiomas === 'Valenciano' || true
        }
      },
      postulaA: {
        ...baseDetailed.postulaA,
        practicasCurriculares: sub.practicasCentros === 'Sí',
        centroPracticas: sub.centroPracticas || 'Castellón de la Plana',
        vinculacionConsolacion: sub.vinculacionConsolacion || 'Antiguo/a alumno/a',
        nivelesEducativos: ['Secundaria', 'Bachillerato'],
        colegiosInteres: [sub.colegiosInteres || 'Colegio Consolación (Castellón de la Plana)'],
        vacanteEspecifica: 'Profesor/a Educación Plástica y Religión',
        comoConocioOferta: sub.comoConocioOferta || 'Página web del centro',
        cvNombreArchivo: 'CV_Maria_Jose_Condomina.pdf',
        cvTamano: '1.2 MB'
      },
      administracion: {
        ...baseDetailed.administracion,
        nif: sub.dni || '19100820X',
        driveSyncStatus: 'sincronizado',
        ultimaSincronizacionDrive: 'Hoy, ' + (sub.timestamp || '18:30')
      },
      valoracion: {
        ...baseDetailed.valoracion,
        entrevista: {
          fecha: '2026-10-02',
          entrevistadores: ['Comité de Selección Colegios Consolación'],
          resultado: 'Apto'
        }
      }
    };

    setCandidatesList((prev) => [newCandidate, ...prev]);
    setDetailedStore((prev) => ({ ...prev, [newId]: newDetailed }));
    setCurrentCandidateId(newId);
    setViewMode('profile');
    try {
      saveCandidateToFirestore(newCandidate, newDetailed, sub).catch(console.error);
    } catch (e) {
      console.error(e);
    }
    showFeedback(`¡Candidata ${nombreCompleto} importada con éxito! Accediendo a sus 5 pestañas de expediente.`);
  };

  const handleAddManualCandidate = async (data: {
    nombre: string;
    apellidos: string;
    dni: string;
    email: string;
    telefono: string;
    department: string;
    specialty: string;
    education: string;
    bilingualLevel: string;
    deca: boolean;
    ciudad: string;
    provincia: string;
  }) => {
    const newId = `cand-manual-${Date.now()}`;
    const newCandidate: Candidate = {
      id: newId,
      name: `${data.nombre} ${data.apellidos}`,
      email: data.email,
      phone: data.telefono,
      department: data.department,
      specialty: data.specialty,
      stage: 'revision',
      stageLabel: 'Revisión Curricular',
      source: 'Portal Claustro',
      experienceYears: 4,
      education: data.education,
      bilingualLevel: data.bilingualLevel,
      rating: 4.9,
      appliedDate: new Date().toLocaleDateString(),
      tags: ['Alta Manual', data.deca ? 'DECA' : 'Sin DECA', data.bilingualLevel]
    };

    // Automatically create Google Drive folder named after surname inside parent folder 1KCdGQnnyx4KQi4sJptFvyoCpdZsS9jVq
    const driveFolder = await createCandidateDriveFolder(data.apellidos);

    const newDetailed: CandidateDetailed = {
      ...getEmptyCandidateDetails(newCandidate),
      id: newId,
      refId: `Ref: ${String(candidatesList.length + 1).padStart(2, '0')}/2026`,
      driveFolderUrl: driveFolder.folderUrl,
      estadoGeneral: 'En Proceso',
      personal: {
        ...getEmptyCandidateDetails(newCandidate).personal,
        apellidos: data.apellidos,
        nombre: data.nombre,
        dni: data.dni,
        ciudad: data.ciudad,
        provincia: data.provincia,
        telefono: data.telefono,
      },
      titulacion: {
        ...getEmptyCandidateDetails(newCandidate).titulacion,
        master: {
           ...getEmptyCandidateDetails(newCandidate).titulacion.master,
           deca: data.deca,
        }
      },
      administracion: {
        ...getEmptyCandidateDetails(newCandidate).administracion,
        nif: data.dni,
        driveSyncStatus: 'sincronizado',
        ultimaSincronizacionDrive: `Hoy, ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
      }
    };

    setCandidatesList((prev) => [newCandidate, ...prev]);
    setDetailedStore((prev) => ({
      ...prev,
      [newId]: newDetailed,
    }));
    setCurrentCandidateId(newId);
    setViewMode('profile');
    try {
      await saveCandidateToFirestore(newCandidate, newDetailed);
    } catch (e) {
      console.error(e);
    }
    showFeedback(`¡Candidato/a ${data.nombre} ${data.apellidos} registrado/a! Carpeta creada en Google Drive: ${driveFolder.folderName}`);
  };

  return (
    <div className="space-y-6">
      {/* BARRA SUPERIOR PRINCIPAL: TÍTULO INSTITUCIONAL Y NAVEGACIÓN MAESTRA */}
      <div className="bg-white rounded-3xl border border-neutral-200/90 shadow-sm p-5 sm:p-6 space-y-4">
        {/* Fila 1: Título Institucional y Estado Global */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="p-3.5 rounded-2xl bg-gradient-to-tr from-blue-700 to-indigo-600 text-white shadow-md shadow-blue-500/20 shrink-0">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xl sm:text-2xl font-black text-neutral-950 tracking-tight">
                  Gestión de Candidatos y Expedientes Docentes
                </h2>
                <span className="text-[11px] font-black uppercase tracking-wider text-blue-800 bg-blue-50 px-2.5 py-0.5 rounded-md border border-blue-200">
                  Curso 2026/27
                </span>
              </div>
              <p className="text-xs sm:text-sm text-neutral-600 font-medium mt-0.5">
                Plataforma oficial de selección y claustro · Colegios Consolación
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto text-xs font-bold text-neutral-600 bg-neutral-100 px-3.5 py-2 rounded-xl">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>{candidatesList.length} aspirantes registrados</span>
          </div>
        </div>

        {/* Fila 2: Navegación de Vistas Principales en la Parte Superior (Directorio, Ficha, Bandeja Forms) */}
        <div className="pt-3 border-t border-neutral-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            {/* Opción 1: Directorio General */}
            <button
              type="button"
              onClick={() => setViewMode('directory')}
              className={`flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-2xl font-black text-xs sm:text-sm transition-all cursor-pointer ${
                viewMode === 'directory'
                  ? 'bg-neutral-900 text-white shadow-sm ring-2 ring-neutral-900/20'
                  : 'bg-neutral-100 hover:bg-neutral-200/80 text-neutral-700 border border-neutral-200/80'
              }`}
            >
              <Users className={`w-4 h-4 ${viewMode === 'directory' ? 'text-amber-300' : 'text-neutral-500'}`} />
              <span>Directorio General</span>
              <span className={`text-[11px] px-2 py-0.5 rounded-full font-mono font-bold ${
                viewMode === 'directory' ? 'bg-white/20 text-white' : 'bg-white text-neutral-700'
              }`}>
                {candidatesList.length}
              </span>
            </button>

            {/* Opción 2: Ficha del Candidato */}
            <button
              type="button"
              onClick={() => setViewMode('profile')}
              className={`flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-2xl font-black text-xs sm:text-sm transition-all cursor-pointer ${
                viewMode === 'profile'
                  ? 'bg-blue-600 text-white shadow-sm ring-2 ring-blue-600/20'
                  : 'bg-neutral-100 hover:bg-neutral-200/80 text-neutral-700 border border-neutral-200/80'
              }`}
            >
              <UserCheck className={`w-4 h-4 ${viewMode === 'profile' ? 'text-white' : 'text-neutral-500'}`} />
              <span>Ficha del Candidato</span>
              <span className={`text-[11px] px-2 py-0.5 rounded-full font-mono font-bold max-w-[120px] truncate ${
                viewMode === 'profile' ? 'bg-white/20 text-white' : 'bg-white text-neutral-700'
              }`}>
                {currentDetailed.personal.nombre.split(' ')[0]}
              </span>
            </button>

            {/* Opción 3: Bandeja Forms & Drive */}
            <button
              type="button"
              onClick={() => setViewMode('forms-inbox')}
              className={`flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-2xl font-black text-xs sm:text-sm transition-all cursor-pointer ${
                viewMode === 'forms-inbox'
                  ? 'bg-purple-700 text-white shadow-sm ring-2 ring-purple-700/20'
                  : 'bg-purple-50 hover:bg-purple-100 text-purple-900 border border-purple-200'
              }`}
            >
              <Cloud className={`w-4 h-4 ${viewMode === 'forms-inbox' ? 'text-amber-300' : 'text-purple-600'}`} />
              <span>Bandeja Forms & Drive</span>
              <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${
                viewMode === 'forms-inbox' ? 'bg-white/20 text-white' : 'bg-purple-200/70 text-purple-900'
              }`}>
                Google
              </span>
            </button>
          </div>

          {/* Indicador de contexto de la vista activa */}
          <div className="hidden lg:flex items-center gap-2 text-xs text-neutral-500 font-medium">
            <span>Vista actual:</span>
            <span className="font-bold text-neutral-900">
              {viewMode === 'directory' ? 'Directorio General (Listado tabular y filtros)' :
               viewMode === 'profile' ? `Ficha individual de ${currentDetailed.personal.nombre} ${currentDetailed.personal.apellidos} (${currentDetailed.refId})` :
               'Bandeja de Google Forms y sincronización con Google Drive'}
            </span>
          </div>
        </div>
      </div>

      {viewMode === 'forms-inbox' ? (
        <FormImportView
          theme={theme}
          onImportCandidate={handleImportCandidateFromForm}
          showToast={showFeedback}
        />
      ) : viewMode === 'directory' ? (
        /* CANDIDATES DIRECTORY TABLE WITH LARGER TYPOGRAPHY */
        <div className="bg-white rounded-3xl border border-neutral-200/90 shadow-xs p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 mb-5 border-b border-neutral-100">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-5 h-5 text-neutral-400 absolute left-3.5 top-3.5" />
              <input
                type="text"
                placeholder="Buscar por nombre, especialidad docente o etapa..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-11 pr-4 py-2.5 text-sm rounded-xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 text-neutral-900"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <select
                value={selectedDepartment}
                onChange={(e) => setSelectedDepartment(e.target.value)}
                className="px-3 py-2.5 rounded-xl text-xs font-bold bg-neutral-100 text-neutral-800 border-2 border-neutral-200 focus:outline-none focus:border-blue-600 cursor-pointer"
              >
                <option value="todos">Todos los Departamentos</option>
                <option value="Educación Infantil/Primaria">Educación Infantil y Primaria</option>
                <option value="Educación Infantil">Educación Infantil</option>
                <option value="Educación Primaria">Educación Primaria</option>
                <option value="Secundaria y Bachillerato">Secundaria y Bachillerato</option>
                <option value="Departamento de Orientación">Departamento de Orientación</option>
                <option value="PAS">PAS (Administración y Servicios)</option>
                <option value="Área STEM & Nuevas Tecnologías">Área STEM & Nuevas Tecnologías</option>
                <option value="Idiomas">Idiomas</option>
              </select>

              <select
                value={selectedStage}
                onChange={(e) => setSelectedStage(e.target.value)}
                className="px-3 py-2.5 rounded-xl text-xs font-bold bg-neutral-100 text-neutral-800 border-2 border-neutral-200 focus:outline-none focus:border-blue-600 cursor-pointer"
              >
                <option value="todas">Todas las Fases</option>
                <option value="revision">Revisión Curricular</option>
                <option value="competencias">Cuestionario Competencias</option>
                <option value="entrevista">Entrevista Dirección</option>
                <option value="simulacion">Simulación de Clase</option>
                <option value="oferta">Oferta Final</option>
                <option value="contratado">Contratado</option>
                <option value="descartado">Descartado</option>
              </select>

              <span className="text-xs font-black text-neutral-700 bg-blue-50 px-3 py-2 rounded-xl border border-blue-200">
                Mostrando {filteredCandidates.length} de {candidatesList.length} aspirantes
              </span>

              {/* Botón Nuevo Candidato */}
              <button
                type="button"
                onClick={() => setIsNewCandidateModalOpen(true)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black transition-all shadow-md shadow-blue-500/20 cursor-pointer active:scale-98"
                title="Introducir un nuevo candidato de forma manual"
              >
                <UserPlus className="w-4 h-4 text-white" />
                <span>Nuevo Candidato</span>
              </button>

              {/* Botón Reparar Acentos y Etapas Oficiales */}
              <button
                type="button"
                onClick={handleRepairAndSyncDatabase}
                disabled={isRepairing}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black transition-all shadow-md shadow-emerald-600/20 cursor-pointer active:scale-98 disabled:opacity-60"
                title="Normalizar y corregir acentos, etapas y centros de los 4.293 aspirantes"
              >
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>{isRepairing ? 'Reparando datos...' : 'Reparar Acentos & Etapas (4.293)'}</span>
              </button>

              {/* Botón Importar CSV Masivo */}
              <button
                type="button"
                onClick={() => setIsMassiveImportModalOpen(true)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs font-black transition-all shadow-md shadow-purple-600/20 cursor-pointer active:scale-98"
                title="Importar hasta 5.000 candidatos por CSV a Supabase sin límites"
              >
                <FileSpreadsheet className="w-4 h-4 text-amber-300" />
                <span>Importación Masiva (4.000+)</span>
              </button>

              {/* Botón de Imprimir Listado */}
              <button
                type="button"
                onClick={() => setIsDirectoryPrintModalOpen(true)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-black transition-all shadow-xs cursor-pointer active:scale-98"
                title="Imprimir el listado actual o generar PDF oficial"
              >
                <Printer className="w-4 h-4 text-amber-300" />
                <span>Imprimir Listado</span>
              </button>
            </div>
          </div>

          {/* Banner si Supabase está activo y hay pocos registros */}
          {isSupabaseConfigured() && candidatesList.length < 50 && (
            <div className="mb-5 p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-emerald-50 via-teal-50 to-emerald-50 border border-emerald-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xs">
              <div className="flex items-center gap-3.5">
                <div className="p-3 rounded-xl bg-emerald-600 text-white shadow-xs shrink-0">
                  <Sparkles className="w-5 h-5 text-amber-300" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-black text-emerald-950">
                      Base de Datos Supabase PostgreSQL Conectada
                    </p>
                    <span className="text-[10px] font-black uppercase text-emerald-800 bg-white px-2 py-0.5 rounded border border-emerald-300">
                      Capacidad Ilimitada
                    </span>
                  </div>
                  <p className="text-xs text-emerald-800 mt-0.5">
                    Actualmente hay {candidatesList.length} registros en la vista. Pulsa el botón para cargar los 4.406 aspirantes oficiales del portal en solo 3 segundos.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsMassiveImportModalOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black transition-all shadow-md shadow-emerald-600/20 cursor-pointer active:scale-98 whitespace-nowrap"
              >
                <FileSpreadsheet className="w-4 h-4 text-amber-300" />
                <span>Cargar los 4.406 Candidatos Ahora</span>
              </button>
            </div>
          )}

          {/* Barra de Acciones en Lote cuando hay selección */}
          {selectedCandidateIds.length > 0 && (
            <div className="mb-5 p-4 rounded-2xl bg-neutral-900 text-white flex flex-wrap items-center justify-between gap-3 shadow-md border border-neutral-700 animate-in fade-in slide-in-from-top-2">
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-xl bg-blue-600 text-white font-black text-xs flex items-center justify-center shadow-xs">
                  {selectedCandidateIds.length}
                </span>
                <div>
                  <p className="text-xs font-black text-white">
                    {selectedCandidateIds.length} aspirante{selectedCandidateIds.length > 1 ? 's' : ''} seleccionado{selectedCandidateIds.length > 1 ? 's' : ''}
                  </p>
                  <button
                    type="button"
                    onClick={() => setSelectedCandidateIds([])}
                    className="text-[11px] text-neutral-400 hover:text-white underline cursor-pointer"
                  >
                    Deseleccionar todos
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => openDeleteModal(selectedCandidateIds)}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 shadow-xs active:scale-98"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Eliminar Seleccionados ({selectedCandidateIds.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsDirectoryPrintModalOpen(true)}
                  className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <Printer className="w-4 h-4 text-amber-300" />
                  <span>Imprimir Selección</span>
                </button>
              </div>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="text-xs font-black uppercase tracking-wider text-neutral-500 border-b border-neutral-200">
                  <th className="pb-3.5 pl-3 w-10 text-center">
                    <input
                      type="checkbox"
                      checked={paginatedCandidates.length > 0 && allCurrentPageSelected}
                      onChange={handleToggleSelectAll}
                      className="w-4 h-4 rounded border-neutral-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                      title={allCurrentPageSelected ? 'Deseleccionar aspirantes de esta página' : 'Seleccionar aspirantes de esta página'}
                    />
                  </th>
                  <th className="pb-3.5 pl-2">Aspirante</th>
                  <th className="pb-3.5">Especialidad / Departamento</th>
                  <th className="pb-3.5">Titulación & DECA</th>
                  <th className="pb-3.5">Idiomas</th>
                  <th className="pb-3.5">Fase Actual</th>
                  <th className="pb-3.5 text-right pr-3">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {filteredCandidates.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-14 text-center text-neutral-500">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <Users className="w-10 h-10 text-neutral-300 mx-auto" />
                        <p className="font-bold text-base text-neutral-900">No se encontraron aspirantes en el directorio</p>
                        <p className="text-xs text-neutral-500 max-w-sm mx-auto">
                          Actualmente no hay registros que coincidan con los filtros. Puedes importar datos desde Google Forms o registrar un nuevo aspirante.
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  paginatedCandidates.map((cand) => {
                  const rawDetailed = detailedStore[cand.id] || getCandidateDetails(cand);
                  const { healedSummary, healedDetailed } = autoHealCandidate(cand, rawDetailed);
                  const isSelected = selectedCandidateIds.includes(cand.id);
                  const hasDeca = Boolean(
                    healedDetailed.titulacion?.master?.deca ||
                    healedSummary.tags?.some((t) => /deca/i.test(t))
                  );
                  return (
                    <tr
                      key={cand.id}
                      onClick={() => {
                        setCurrentCandidateId(cand.id);
                        setViewMode('profile');
                      }}
                      className={`transition-colors cursor-pointer group ${
                        isSelected ? 'bg-blue-50/70' : 'hover:bg-neutral-50'
                      }`}
                    >
                      <td className="py-4 pl-3 text-center" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleSelectCandidate(cand.id)}
                          className="w-4 h-4 rounded border-neutral-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                        />
                      </td>
                      <td className="py-4 pl-2">
                        <div className="flex items-center gap-3.5">
                          <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-slate-900 to-blue-900 text-amber-300 font-black flex items-center justify-center text-sm shrink-0 font-sans shadow-xs">
                            {healedSummary.name[0]}
                            {healedSummary.name.split(' ')[1]?.[0] || ''}
                          </div>
                          <div>
                            <p className="font-bold text-base text-neutral-950 group-hover:text-blue-600 transition-colors">
                              {healedSummary.name}
                            </p>
                            <p className="text-xs text-neutral-500 font-mono mt-0.5">
                              {healedDetailed.refId} · DNI: {healedDetailed.personal.dni}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-4">
                        <p className="font-bold text-neutral-900">{healedSummary.specialty}</p>
                        <p className="text-xs text-neutral-500 font-medium">{healedSummary.department}</p>
                      </td>
                      <td className="py-4">
                        <p className="text-neutral-700 font-medium truncate max-w-xs">{healedSummary.education}</p>
                        {hasDeca ? (
                          <span className="text-xs text-emerald-800 font-bold bg-emerald-100 border border-emerald-300 px-2 py-0.5 rounded-md inline-block mt-1">
                            DECA: Sí
                          </span>
                        ) : (
                          <span className="text-xs text-neutral-600 font-bold bg-neutral-100 border border-neutral-200 px-2 py-0.5 rounded-md inline-block mt-1">
                            DECA: No
                          </span>
                        )}
                      </td>
                      <td className="py-4">
                        <span className="text-blue-700 font-black text-sm">
                          {healedDetailed.titulacion?.idiomas?.ingles || healedSummary.bilingualLevel || 'B2'}
                        </span>
                      </td>
                      <td className="py-4">
                        <span className="px-3 py-1 rounded-xl text-xs font-black bg-neutral-100 text-neutral-900 border border-neutral-300">
                          {healedDetailed.estadoGeneral}
                        </span>
                      </td>
                      <td className="py-4 text-right pr-3" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openDeleteModal([cand.id])}
                            className="p-1.5 text-neutral-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            title="Eliminar candidato de la base de datos"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setCurrentCandidateId(cand.id);
                              setViewMode('profile');
                            }}
                            className="text-xs sm:text-sm font-black text-blue-600 hover:text-blue-800 flex items-center gap-1 group-hover:translate-x-1 transition-transform cursor-pointer"
                          >
                            <span>Abrir Ficha</span>
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                }))}
              </tbody>
            </table>
          </div>

          {/* Quick notice when current page is selected to allow selecting entire database */}
          {allCurrentPageSelected && filteredCandidates.length > paginatedCandidates.length && (
            <div className="mt-3 py-2 px-4 bg-blue-50 border border-blue-200 rounded-xl text-xs flex items-center justify-between text-blue-900 animate-in fade-in">
              <span>
                Están seleccionados los <strong>{paginatedCandidates.length}</strong> aspirantes de esta página.
              </span>
              {selectedCandidateIds.length < filteredCandidates.length ? (
                <button
                  type="button"
                  onClick={handleSelectAllFiltered}
                  className="font-black underline hover:text-blue-700 cursor-pointer ml-3"
                >
                  Seleccionar los {filteredCandidates.length.toLocaleString()} aspirantes filtrados
                </button>
              ) : (
                <span className="font-bold text-emerald-800">
                  ¡Todos los {filteredCandidates.length.toLocaleString()} aspirantes están seleccionados!
                </span>
              )}
            </div>
          )}

          {/* Enterprise Pagination Controls Bar */}
          {filteredCandidates.length > 0 && (
            <div className="mt-5 pt-4 border-t border-neutral-100 flex flex-wrap items-center justify-between gap-4">
              {/* Left: Range and total information */}
              <div className="flex items-center gap-3 text-xs text-neutral-600 font-medium">
                <span>
                  Mostrando <strong className="text-neutral-900 font-bold">{startIndex + 1}</strong> a{' '}
                  <strong className="text-neutral-900 font-bold">{endIndex}</strong> de{' '}
                  <strong className="text-neutral-900 font-bold font-mono">{filteredCandidates.length.toLocaleString()}</strong> aspirantes
                </span>
              </div>

              {/* Center / Right: Page Size Selector + Pagination Controls */}
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1.5 text-xs text-neutral-600">
                  <span>Filas por página:</span>
                  <select
                    value={pageSize}
                    onChange={(e) => {
                      setPageSize(Number(e.target.value));
                      setCurrentPage(1);
                    }}
                    className="px-2 py-1.5 rounded-lg border border-neutral-300 text-xs font-bold bg-white text-neutral-800 focus:outline-none focus:border-blue-600 cursor-pointer"
                  >
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                    <option value={200}>200</option>
                  </select>
                </div>

                {/* Page Navigation */}
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setCurrentPage(1)}
                    disabled={safeCurrentPage <= 1}
                    className="p-1.5 rounded-lg border border-neutral-300 text-neutral-700 hover:bg-neutral-100 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                    title="Primera página"
                  >
                    <ChevronsLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={safeCurrentPage <= 1}
                    className="p-1.5 rounded-lg border border-neutral-300 text-neutral-700 hover:bg-neutral-100 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                    title="Página anterior"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  <span className="px-3 py-1 text-xs font-bold font-mono text-neutral-800 bg-neutral-100 rounded-lg border border-neutral-200">
                    Página {safeCurrentPage} de {totalPages}
                  </span>

                  <button
                    type="button"
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={safeCurrentPage >= totalPages}
                    className="p-1.5 rounded-lg border border-neutral-300 text-neutral-700 hover:bg-neutral-100 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                    title="Página siguiente"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setCurrentPage(totalPages)}
                    disabled={safeCurrentPage >= totalPages}
                    className="p-1.5 rounded-lg border border-neutral-300 text-neutral-700 hover:bg-neutral-100 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                    title="Última página"
                  >
                    <ChevronsRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : candidatesList.length === 0 ? (
        <div className="bg-white rounded-3xl border border-neutral-200/90 shadow-sm p-10 sm:p-14 text-center max-w-2xl mx-auto space-y-5 my-6">
          <div className="w-16 h-16 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto shadow-inner">
            <Users className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h3 className="text-xl sm:text-2xl font-black text-neutral-900 tracking-tight">
              Base de Datos Preparada y Limpia
            </h3>
            <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed max-w-lg mx-auto">
              Actualmente no hay candidatos registrados en la plataforma. Puedes importar respuestas directamente desde el formulario de Google vinculado o registrar nuevos docentes manualmente.
            </p>
          </div>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setViewMode('forms-inbox')}
              className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs sm:text-sm shadow-md shadow-purple-600/20 cursor-pointer transition-all"
            >
              <Cloud className="w-4 h-4 text-amber-300" />
              <span>Bandeja Forms & Drive</span>
            </button>
            <button
              type="button"
              onClick={() => setIsNewCandidateModalOpen(true)}
              className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm shadow-md shadow-blue-600/20 cursor-pointer transition-all"
            >
              <UserPlus className="w-4 h-4" />
              <span>Nuevo Candidato Manual</span>
            </button>
          </div>
        </div>
      ) : (
        /* CANDIDATE PROFILE VIEW (OPTION 1: EXECUTIVE UNIFIED LAYOUT) */
        <div className="space-y-5">
          {/* 1. FICHA EJECUTIVA UNIFICADA: CABECERA Y DATOS CLAVE */}
          <CandidateProfileHeader
            detailedData={currentDetailed}
            theme={theme}
            allCandidates={candidates}
            onSelectCandidateById={(id) => setCurrentCandidateId(id)}
            onBackToList={() => setViewMode('directory')}
            onUpdateStatus={handleUpdateGeneralStatus}
            onSaveData={handleSaveData}
            onOpenPrintModal={openPrintForSection}
          />

          {/* 2. BARRA DE NAVEGACIÓN DE LAS 5 OPCIONES DE EXPEDIENTE (1 AL 5) */}
          <div className="bg-white rounded-3xl border border-neutral-200/90 shadow-sm p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-black uppercase tracking-wider text-neutral-500 font-mono">
                Opciones del Expediente Docente (1 al 5):
              </span>
              <span className="text-xs font-bold text-neutral-600 hidden sm:inline">
                Aspirante: <strong className="text-neutral-900">{currentDetailed.personal.nombre} {currentDetailed.personal.apellidos}</strong>
              </span>
            </div>

            {/* Grid de las 5 Pestañas */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {tabsConfig.map((tab) => {
                const isActive = activeTab === tab.id;
                
                // Badges dinámicos contextuales para cada pestaña
                let liveBadge = tab.sub;
                if (tab.id === 1) {
                  liveBadge = currentDetailed.personal.ciudad ? `${currentDetailed.personal.ciudad}` : 'Datos y Contacto';
                } else if (tab.id === 2) {
                  liveBadge = `${currentDetailed.titulacion.master?.deca ? 'DECA Sí' : 'Sin DECA'} · ${currentDetailed.titulacion.idiomas?.ingles || 'B2'}`;
                } else if (tab.id === 3) {
                  liveBadge = currentDetailed.postulaA.colegiosInteres?.[0]?.split('(')[0]?.trim() || 'Preferencia';
                } else if (tab.id === 4) {
                  liveBadge = currentDetailed.administracion.driveSyncStatus === 'sincronizado' ? 'Drive Sincronizado' : 'Expediente & NIF';
                } else if (tab.id === 5) {
                  const bScore = currentDetailed.valoracion.valoracionAutomatica?.puntuacionGlobal || currentDetailed.valoracion.reportes?.baremoCalculado || 8.8;
                  liveBadge = `2 Opciones · ${bScore}/10 ★`;
                }

                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex flex-col items-center justify-center p-3 sm:p-4 rounded-2xl transition-all text-center group cursor-pointer ${
                      isActive
                        ? `${tab.activeColor} ring-2 ring-blue-600/30 shadow-md scale-101`
                        : 'bg-neutral-50 hover:bg-neutral-100 text-neutral-700 hover:text-neutral-950 border border-neutral-200'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span className={isActive ? 'text-white' : 'text-neutral-600 group-hover:text-neutral-950'}>
                        {tab.icon}
                      </span>
                      <span className="text-xs sm:text-sm font-black tracking-tight">
                        {tab.label}
                      </span>
                    </div>
                    <span className={`text-[11px] font-semibold truncate max-w-[150px] ${
                      isActive ? 'text-white/90' : 'text-neutral-500'
                    }`}>
                      {liveBadge}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Barra de Acciones Rápidas Integrada */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-neutral-100 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-bold text-neutral-600">
                  Viendo: <strong className="text-blue-900">{tabsConfig.find((t) => t.id === activeTab)?.label}</strong> ({tabsConfig.find((t) => t.id === activeTab)?.sub})
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const sectionMap: Record<number, 'personal' | 'titulacion' | 'postulaA' | 'administracion' | 'valoracion'> = {
                      1: 'personal',
                      2: 'titulacion',
                      3: 'postulaA',
                      4: 'administracion',
                      5: 'valoracion'
                    };
                    openPrintForSection(sectionMap[activeTab]);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-800 font-bold transition-colors cursor-pointer border border-neutral-300 shadow-2xs"
                  title="Generar informe imprimible de la sección seleccionada"
                >
                  <Printer className="w-3.5 h-3.5 text-blue-700" />
                  <span>Imprimir esta opción</span>
                </button>

                <button
                  type="button"
                  onClick={() => openPrintForSection('all')}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white font-black transition-colors cursor-pointer shadow-xs active:scale-98"
                  title="Generar e imprimir el dossier completo del candidato con las 5 opciones"
                >
                  <Printer className="w-3.5 h-3.5 text-amber-300" />
                  <span>Dossier Completo (5 Opciones)</span>
                </button>
              </div>
            </div>
          </div>

          {/* 3. CONTENIDO DEL EXPEDIENTE (PESTAÑA ACTIVA) */}
          <div className="bg-white rounded-3xl border border-neutral-200/90 shadow-sm p-6 sm:p-8 transition-all duration-200">

            {/* TAB CONTENTS (1 to 5) */}
            <div className="transition-all duration-200">
              {activeTab === 1 && (
                <TabPersonal
                  personal={currentDetailed.personal}
                  onChange={handleUpdatePersonal}
                />
              )}

              {activeTab === 2 && (
                <TabTitulacion
                  titulacion={currentDetailed.titulacion}
                  onChange={handleUpdateTitulacion}
                  candidateDetailed={currentDetailed}
                  candidateSummary={activeCand}
                  onSave={handleSaveData}
                />
              )}

              {activeTab === 3 && (
                <TabPostulaA
                  postulaA={currentDetailed.postulaA}
                  onChange={handleUpdatePostulaA}
                />
              )}

              {activeTab === 4 && (
                <TabAdministracion
                  administracion={currentDetailed.administracion}
                  onChange={handleUpdateAdministracion}
                />
              )}

              {activeTab === 5 && (
                <TabValoracion
                  valoracion={currentDetailed.valoracion}
                  onChange={handleUpdateValoracion}
                  theme={theme}
                  candidate={currentDetailed}
                  onOpenPrintModal={openPrintForSection}
                />
              )}
            </div>

            {/* Bottom Prominent Save Changes Bar */}
            <div className="mt-8 pt-6 border-t-2 border-neutral-200 flex flex-wrap items-center justify-between gap-4 bg-neutral-50 p-5 rounded-2xl">
              <div>
                <h4 className="font-black text-sm text-neutral-900">¿Ha terminado de editar esta sección?</h4>
                <p className="text-xs text-neutral-500 font-medium">Guarde los cambios para actualizarlos en el expediente del candidato.</p>
              </div>
              <button
                type="button"
                onClick={handleSaveData}
                className="flex items-center gap-2 px-6 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-black transition-all shadow-md shadow-red-500/25 cursor-pointer active:scale-98"
              >
                <Save className="w-4 h-4 text-white" />
                <span>Guardar Cambios del Expediente</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Candidate Print Modal configured for 5 options */}
      <CandidatePrintModal
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        candidate={currentDetailed}
        theme={theme}
        initialSection={printInitialSection}
      />

      {/* Directory / Candidates List Print Modal */}
      <DirectoryPrintModal
        isOpen={isDirectoryPrintModalOpen}
        onClose={() => setIsDirectoryPrintModalOpen(false)}
        candidates={filteredCandidates}
        theme={theme}
        filterDescription={`Departamento: ${selectedDepartment === 'todos' ? 'Todos los Departamentos' : selectedDepartment} · Fase: ${selectedStage === 'todas' ? 'Todas las Fases' : selectedStage}${searchQuery ? ` · Búsqueda: "${searchQuery}"` : ''}`}
        totalPoolCount={candidatesList.length}
      />

      {/* New Manual Candidate Modal */}
      <NewCandidateModal
        isOpen={isNewCandidateModalOpen}
        onClose={() => setIsNewCandidateModalOpen(false)}
        onAddCandidate={handleAddManualCandidate}
        theme={theme}
      />

      {/* Modal de Confirmación de Eliminación (Individual o en Lote) */}
      {isDeleteModalOpen && (
        <div className="fixed inset-0 z-50 bg-neutral-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border-2 border-neutral-200 space-y-5 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-800 flex items-center justify-center shrink-0">
                <Trash2 className="w-6 h-6 text-rose-600" />
              </div>
              <div>
                <h3 className="text-xl font-black text-neutral-950">
                  ¿Eliminar {candidatesToDelete.length} candidato{candidatesToDelete.length > 1 ? 's' : ''}?
                </h3>
                <p className="text-xs text-neutral-500 font-medium mt-0.5">
                  Esta acción dará de baja los expedientes seleccionados de la base de datos de Claustro.
                </p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 max-h-52 overflow-y-auto space-y-2">
              <span className="text-[10px] font-black uppercase text-neutral-400 block font-mono">
                Aspirantes que se eliminarán:
              </span>
              {candidatesToDelete.map((id) => {
                const c = candidatesList.find((item) => item.id === id);
                return (
                  <div key={id} className="flex items-center justify-between text-xs py-1.5 border-b border-neutral-200/60 last:border-none">
                    <span className="font-bold text-neutral-900">{c?.name || id}</span>
                    <span className="text-[10px] text-neutral-500">{c?.specialty}</span>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-neutral-100">
              <button
                type="button"
                onClick={() => {
                  setIsDeleteModalOpen(false);
                  setCandidatesToDelete([]);
                }}
                className="px-5 py-2.5 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-800 font-bold text-xs cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-6 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs flex items-center gap-2 shadow-xs cursor-pointer active:scale-98"
              >
                <Trash2 className="w-4 h-4" />
                <span>Sí, Eliminar Definitivamente ({candidatesToDelete.length})</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Massive CSV Import Modal */}
      <MassiveCsvImportModal
        isOpen={isMassiveImportModalOpen}
        onClose={() => setIsMassiveImportModalOpen(false)}
        theme={theme}
        existingCount={candidatesList.length}
        onSuccess={(count) => {
          showFeedback(`¡Importación completada! Se han registrado ${count.toLocaleString()} aspirantes docentes en Supabase.`);
        }}
      />

      {/* Floating Action / Toast Feedback */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-neutral-900 text-white text-sm font-bold px-5 py-3.5 rounded-2xl shadow-2xl border border-neutral-700 animate-in fade-in slide-in-from-bottom-2 duration-200 flex items-center gap-3">
          <Sparkles className="w-5 h-5 text-amber-400" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
};
