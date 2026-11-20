import React, { useMemo, useState, useEffect } from 'react';
import {
  X,
  Briefcase,
  Calendar,
  School,
  Building,
  GraduationCap,
  Layers,
  FileText,
  CheckCircle,
  HelpCircle,
  Save,
  Globe,
  Share2,
  Download,
  AlertCircle,
  Users,
  Search,
  Plus,
  Clock,
  Flame,
  Check,
  UserCheck,
  ChevronRight,
  Sparkles,
  UserPlus,
  Trash2,
  ExternalLink,
  Award,
  Filter,
  CheckSquare,
  Square,
  MapPin,
  ShieldCheck,
  AlertTriangle
} from 'lucide-react';
import { VacancyItem, VacancyStatus, VacancyEtapa, VacancyPriority, ThemeConfig, Candidate, CandidateDetailed } from '../../types';
import {
  ASIGNATURAS_CATALOGO,
  SUBCATEGORIAS_PAS,
  MOTIVOS_VACANTE,
  MOTIVOS_COBERTURA,
  CANALES_RECLUTAMIENTO,
  VACANCY_STATUS_CONFIG,
  PRIORIDADES_CONFIG
} from '../../data/vacanciesMock';
import { SchoolRecord } from '../../data/settingsMock';
import { getSchoolsSettings, resolveSchoolRecord } from '../../utils/fundacionStorage';
import {
  buildVacancyRegistrationNumber,
  formatVacancyCourseCode,
  getAcademicCourseLabelFromCode,
} from '../../utils/vacancyCode';
import {
  CribaFilterOptions,
  DEFAULT_CRIBA_OPTIONS,
  evaluateCandidateForVacancy,
  matchesCribaOptions,
} from '../../utils/vacancyMatching';
import { VacancyFichaPrintModal } from './VacancyFichaPrintModal';

type VacancyFormState = Omit<VacancyItem, 'etapa' | 'prioridad'> & {
  etapa: VacancyEtapa | '';
  prioridad: VacancyPriority | '';
};

const COURSE_OPTIONS = [
  { code: '2526', label: '2025/26' },
  { code: '2627', label: '2026/27' },
  { code: '2728', label: '2027/28' },
];

interface VacancyFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (vacancy: VacancyItem, publishImmediately?: boolean) => void;
  onViewLinkedCandidates?: (vacancy: VacancyItem) => void;
  vacancyToEdit?: VacancyItem | null;
  theme: ThemeConfig;
  nextRegistrationNumber: string;
  existingVacancies?: VacancyItem[];
  academicYear?: string;
  availableCandidates?: Candidate[];
  candidateDetailedMap?: Record<string, CandidateDetailed>;
  onOpenCandidateProfile?: (candidateId: string) => void;
}

export const VacancyFormModal: React.FC<VacancyFormModalProps> = ({
  isOpen,
  onClose,
  onSave,
  onViewLinkedCandidates,
  vacancyToEdit,
  theme,
  nextRegistrationNumber,
  existingVacancies = [],
  academicYear,
  availableCandidates,
  candidateDetailedMap,
  onOpenCandidateProfile,
}) => {
  const [schools, setSchools] = useState<SchoolRecord[]>(() =>
    [...getSchoolsSettings()].sort((a, b) => (a.codigo || '').localeCompare(b.codigo || '', undefined, { numeric: true }))
  );

  useEffect(() => {
    const syncSchools = () => {
      const next = [...getSchoolsSettings()].sort((a, b) =>
        (a.codigo || '').localeCompare(b.codigo || '', undefined, { numeric: true })
      );
      setSchools(next);
    };
    syncSchools();
    window.addEventListener('schools_settings_changed', syncSchools);
    return () => window.removeEventListener('schools_settings_changed', syncSchools);
  }, [isOpen]);

  const initialDate = new Date().toISOString().split('T')[0];
  const defaultCourseCode = formatVacancyCourseCode(academicYear || initialDate);

  // Form State (sin valores inventados al crear una vacante nueva)
  const [cursoCodigo, setCursoCodigo] = useState<string>(defaultCourseCode);
  const [formData, setFormData] = useState<VacancyFormState>({
    id: '',
    numRegistro: nextRegistrationNumber,
    fechaRegistro: initialDate,
    codigoColegio: '',
    nombreColegio: '',
    puestoVacante: '',
    etapa: '',
    subcategoriaPas: '',
    nombreAsignatura: '',
    requiereMasterHabilitacion: false,
    requiereDeca: false,
    requiereCatalan: false,
    requiereIngles: false,
    experienciaMinima: 0,
    motivoVacante: '',
    motivoCobertura: '',
    canalReclutamiento: '',
    estadoProceso: 'Abierta',
    prioridad: '',
    responsableSeleccion: '',
    totalCandidatos: 0,
    plazas: 1,
    publicada: true,
    fechaLimite: '',
    observaciones: '',
    candidateIds: [],
  });

  const [colegioSearch, setColegioSearch] = useState('');
  const [isCustomAsignatura, setIsCustomAsignatura] = useState(false);
  const [customAsignaturaText, setCustomAsignaturaText] = useState('');
  const [isCustomResponsable, setIsCustomResponsable] = useState(false);
  const [customResponsableText, setCustomResponsableText] = useState('');
  const [isFichaPrintOpen, setIsFichaPrintOpen] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  // Candidate Assignment State
  const candidatePool: Candidate[] = availableCandidates || [];
  const [candidateSearchQuery, setCandidateSearchQuery] = useState('');
  const [candidateTabFilter, setCandidateTabFilter] = useState<'all' | 'assigned' | 'recommended'>('recommended');
  const [cribaOptions, setCribaOptions] = useState<CribaFilterOptions>(DEFAULT_CRIBA_OPTIONS);
  const [isCandidateCatalogExpanded, setIsCandidateCatalogExpanded] = useState(true);

  const buildKnownResponsables = (schoolList: SchoolRecord[], selectedCode: string) => {
    const seen = new Set<string>();
    const options: Array<{ nombre: string; cargo: string }> = [];

    const selectedSchool = schoolList.find((s) => s.codigo === selectedCode);
    if (selectedSchool?.tutorRrhhNombre?.trim()) {
      const n = selectedSchool.tutorRrhhNombre.trim();
      seen.add(n);
      options.push({ nombre: n, cargo: `Resp. RRHH · ${selectedSchool.nombre}` });
    }

    for (const s of schoolList) {
      if (s.activo === false) continue;
      const n = (s.tutorRrhhNombre || '').trim();
      if (!n || seen.has(n)) continue;
      seen.add(n);
      options.push({ nombre: n, cargo: `${s.nombre} (${s.ciudad})` });
    }
    return options;
  };

  useEffect(() => {
    const currentSchools = [...getSchoolsSettings()].sort((a, b) =>
      (a.codigo || '').localeCompare(b.codigo || '', undefined, { numeric: true })
    );
    const todayIso = new Date().toISOString().split('T')[0];

    if (vacancyToEdit) {
      const matched = resolveSchoolRecord(
        vacancyToEdit.codigoColegio,
        vacancyToEdit.nombreColegio,
        currentSchools
      );
      const effectiveCode = matched ? matched.codigo : vacancyToEdit.codigoColegio;
      const parsedCourseMatch = (vacancyToEdit.numRegistro || '').match(/^col[^-]+-(\d{4})-/i);
      const resolvedCourse = parsedCourseMatch
        ? parsedCourseMatch[1]
        : formatVacancyCourseCode(academicYear || vacancyToEdit.fechaRegistro || todayIso);

      setCursoCodigo(resolvedCourse);
      setFormData({
        ...vacancyToEdit,
        codigoColegio: effectiveCode,
        nombreColegio: matched
          ? `${matched.nombre} (${matched.ciudad})`
          : vacancyToEdit.nombreColegio,
        requiereDeca: Boolean(vacancyToEdit.requiereDeca),
        requiereCatalan: Boolean(vacancyToEdit.requiereCatalan),
        requiereIngles: Boolean(vacancyToEdit.requiereIngles),
        candidateIds: vacancyToEdit.candidateIds || [],
        totalCandidatos: vacancyToEdit.candidateIds ? vacancyToEdit.candidateIds.length : (vacancyToEdit.totalCandidatos || 0),
      });

      const isKnownAsig = ASIGNATURAS_CATALOGO.includes(vacancyToEdit.nombreAsignatura);
      if (!isKnownAsig && vacancyToEdit.nombreAsignatura && vacancyToEdit.etapa !== 'PAS') {
        setIsCustomAsignatura(true);
        setCustomAsignaturaText(vacancyToEdit.nombreAsignatura);
      } else {
        setIsCustomAsignatura(false);
        setCustomAsignaturaText('');
      }

      const knownResps = buildKnownResponsables(currentSchools, effectiveCode);
      const resp = (vacancyToEdit.responsableSeleccion || '').trim();
      if (resp && !knownResps.some((r) => r.nombre === resp)) {
        setIsCustomResponsable(true);
        setCustomResponsableText(resp);
      } else {
        setIsCustomResponsable(false);
        setCustomResponsableText('');
      }
      setValidationError(null);
    } else {
      const freshCourseCode = formatVacancyCourseCode(academicYear || todayIso);
      const initialReg = buildVacancyRegistrationNumber({
        codigoColegio: '',
        cursoOrDate: freshCourseCode,
        etapa: '',
        existingVacancies,
      });
      setCursoCodigo(freshCourseCode);
      setFormData({
        id: `vac-${Date.now()}`,
        numRegistro: initialReg,
        fechaRegistro: todayIso,
        codigoColegio: '',
        nombreColegio: '',
        puestoVacante: '',
        etapa: '',
        subcategoriaPas: '',
        nombreAsignatura: '',
        requiereMasterHabilitacion: false,
        requiereDeca: false,
        requiereCatalan: false,
        requiereIngles: false,
        experienciaMinima: 0,
        motivoVacante: '',
        motivoCobertura: '',
        canalReclutamiento: '',
        estadoProceso: 'Abierta',
        prioridad: '',
        responsableSeleccion: '',
        totalCandidatos: 0,
        plazas: 1,
        publicada: true,
        fechaLimite: '',
        observaciones: '',
        candidateIds: [],
      });
      setIsCustomAsignatura(false);
      setCustomAsignaturaText('');
      setIsCustomResponsable(false);
      setCustomResponsableText('');
      setValidationError(null);
    }
  }, [vacancyToEdit, isOpen]);

  // Evaluación completa de criba (Zona/Interés CV, Titulación/Etapa, Experiencia y Requisitos)
  // Debe ejecutarse antes de cualquier `return null` para mantener constante el orden de hooks en React.
  const candidateEvaluations = useMemo(() => {
    if (!isOpen) return [];
    const list = candidatePool.map((cand) =>
      evaluateCandidateForVacancy(cand, candidateDetailedMap?.[cand.id], formData, schools)
    );
    list.sort((a, b) => {
      if (a.passesAllCriba !== b.passesAllCriba) return a.passesAllCriba ? -1 : 1;
      if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
      return b.candidateExperienceYears - a.candidateExperienceYears;
    });
    return list;
  }, [isOpen, candidatePool, candidateDetailedMap, formData, schools]);

  const evaluationById = useMemo(() => {
    const map = new Map<string, (typeof candidateEvaluations)[number]>();
    candidateEvaluations.forEach((ev) => map.set(ev.candidate.id, ev));
    return map;
  }, [candidateEvaluations]);

  if (!isOpen) return null;

  const updateRegistrationCodeIfCreating = (nextState: VacancyFormState, nextCurso = cursoCodigo) => {
    if (vacancyToEdit) return nextState;
    return {
      ...nextState,
      numRegistro: buildVacancyRegistrationNumber({
        codigoColegio: nextState.codigoColegio,
        cursoOrDate: nextCurso,
        etapa: nextState.etapa,
        existingVacancies,
      }),
    };
  };

  const handleRegenerateRegistrationNumber = () => {
    const nextCode = buildVacancyRegistrationNumber({
      codigoColegio: formData.codigoColegio,
      cursoOrDate: cursoCodigo,
      etapa: formData.etapa,
      existingVacancies,
      excludeVacancyId: vacancyToEdit?.id,
    });
    setFormData((prev) => ({ ...prev, numRegistro: nextCode }));
  };

  const handleCursoChange = (newCurso: string) => {
    setCursoCodigo(newCurso);
    setFormData((prev) => updateRegistrationCodeIfCreating(prev, newCurso));
  };

  const handleColegioChange = (cod: string) => {
    const col = schools.find((c) => c.codigo === cod);
    setFormData((prev) => {
      const next: VacancyFormState = {
        ...prev,
        codigoColegio: cod,
        nombreColegio: col ? `${col.nombre} (${col.ciudad})` : '',
      };
      return updateRegistrationCodeIfCreating(next);
    });
  };

  const handleEtapaChange = (newEtapa: VacancyEtapa | '') => {
    setFormData((prev) => {
      const next: VacancyFormState = {
        ...prev,
        etapa: newEtapa,
        requiereMasterHabilitacion: newEtapa === 'SEC' || newEtapa === 'BACH',
        subcategoriaPas: newEtapa === 'PAS' ? prev.subcategoriaPas : '',
        nombreAsignatura: newEtapa === 'PAS' ? (prev.subcategoriaPas || '') : (prev.etapa === 'PAS' ? '' : prev.nombreAsignatura),
      };
      return updateRegistrationCodeIfCreating(next);
    });
    if (newEtapa === 'PAS') {
      setIsCustomAsignatura(false);
      setCustomAsignaturaText('');
    }
  };

  const handleAsignaturaChange = (asig: string) => {
    if (asig === '__custom__') {
      setIsCustomAsignatura(true);
      setFormData({ ...formData, nombreAsignatura: customAsignaturaText });
    } else {
      setIsCustomAsignatura(false);
      setFormData({ ...formData, nombreAsignatura: asig });
    }
  };

  const handleCustomAsignaturaInput = (val: string) => {
    setCustomAsignaturaText(val);
    setFormData({ ...formData, nombreAsignatura: val });
  };

  const assignedCandidateIds = formData.candidateIds || [];
  const assignedCandidates = candidatePool.filter((c) => assignedCandidateIds.includes(c.id));

  // Selector automático: SOLO los candidatos que pasan los 3 pilares estrictos (Zona/Interés, Titulación/Etapa, Exp.+Requisitos)
  const strictCribaEvaluations = candidateEvaluations.filter((ev) => ev.passesAllCriba);
  // Pestaña "Afines (Criba)": respeta los checks activos de cribaOptions
  const activeCribaEvaluations = candidateEvaluations.filter((ev) =>
    matchesCribaOptions(ev, cribaOptions)
  );

  const filteredEvaluations = candidateEvaluations.filter((ev) => {
    const cand = ev.candidate;
    if (candidateSearchQuery.trim()) {
      const q = candidateSearchQuery.toLowerCase();
      const matchName = cand.name.toLowerCase().includes(q);
      const matchSpec = cand.specialty.toLowerCase().includes(q);
      const matchEdu = ev.candidateTitulacion.toLowerCase().includes(q);
      const matchDept = cand.department.toLowerCase().includes(q);
      const matchCity = ev.candidateResidence.toLowerCase().includes(q);
      const matchInterests = ev.candidateInterestSchools.some((s) => s.toLowerCase().includes(q));
      const matchTags = (cand.tags || []).some((t) => t.toLowerCase().includes(q));
      if (!matchName && !matchSpec && !matchEdu && !matchDept && !matchCity && !matchInterests && !matchTags) {
        return false;
      }
    }
    if (candidateTabFilter === 'assigned') {
      return assignedCandidateIds.includes(cand.id);
    }
    if (candidateTabFilter === 'recommended') {
      return matchesCribaOptions(ev, cribaOptions);
    }
    return true;
  });

  const handleToggleCandidate = (candidateId: string) => {
    const current = formData.candidateIds || [];
    const next = current.includes(candidateId)
      ? current.filter((id) => id !== candidateId)
      : [...current, candidateId];
    setFormData({
      ...formData,
      candidateIds: next,
      totalCandidatos: next.length,
    });
  };

  const handleRemoveCandidate = (candidateId: string) => {
    const current = formData.candidateIds || [];
    const next = current.filter((id) => id !== candidateId);
    setFormData({
      ...formData,
      candidateIds: next,
      totalCandidatos: next.length,
    });
  };

  const handleAssignAllFiltered = () => {
    const currentSet = new Set(formData.candidateIds || []);
    filteredEvaluations.forEach((ev) => currentSet.add(ev.candidate.id));
    const next = Array.from(currentSet);
    setFormData({
      ...formData,
      candidateIds: next,
      totalCandidatos: next.length,
    });
  };

  const handleRemoveAllAssigned = () => {
    setFormData({
      ...formData,
      candidateIds: [],
      totalCandidatos: 0,
    });
  };

  const handleAssignRecommended = () => {
    if (strictCribaEvaluations.length === 0) return;
    const currentSet = new Set(formData.candidateIds || []);
    strictCribaEvaluations.forEach((ev) => currentSet.add(ev.candidate.id));
    const next = Array.from(currentSet);
    setFormData({
      ...formData,
      candidateIds: next,
      totalCandidatos: next.length,
    });
  };

  const handleSubmit = (e: React.FormEvent, publishImmediately = false) => {
    e.preventDefault();
    if (!formData.codigoColegio.trim()) {
      setValidationError('Por favor, seleccione el Colegio / Código del centro.');
      return;
    }
    if (!formData.puestoVacante.trim()) {
      setValidationError('Por favor, indique la denominación del Puesto Vacante a cubrir.');
      return;
    }
    if (!formData.etapa) {
      setValidationError('Por favor, seleccione la Etapa Educativa / Área de la vacante.');
      return;
    }
    const effectiveSubject =
      formData.etapa === 'PAS'
        ? (formData.subcategoriaPas || '').trim()
        : (formData.nombreAsignatura || '').trim();
    if (!effectiveSubject) {
      setValidationError(
        formData.etapa === 'PAS'
          ? 'Por favor, seleccione la Subcategoría PAS de la vacante.'
          : 'Por favor, indique la Asignatura o Especialidad requerida.'
      );
      return;
    }
    if (!formData.prioridad) {
      setValidationError('Por favor, seleccione la Prioridad de la vacante (Alta, Media o Normal).');
      return;
    }

    setValidationError(null);
    const finalItem: VacancyItem = {
      ...formData,
      etapa: formData.etapa as VacancyEtapa,
      prioridad: formData.prioridad as VacancyPriority,
      nombreAsignatura: effectiveSubject,
      candidateIds: formData.candidateIds || [],
      totalCandidatos: formData.candidateIds ? formData.candidateIds.length : formData.totalCandidatos,
      publicada: publishImmediately ? true : formData.publicada,
    };
    onSave(finalItem, publishImmediately);
    onClose();
  };

  const handleExportFicha = () => {
    setIsFichaPrintOpen(true);
  };

  const currentStatusConfig = VACANCY_STATUS_CONFIG[formData.estadoProceso] || VACANCY_STATUS_CONFIG['Abierta'];
  const currentPriorityConfig = formData.prioridad ? PRIORIDADES_CONFIG[formData.prioridad] : null;
  const knownResponsables = buildKnownResponsables(schools, formData.codigoColegio);
  const especialidadResumen =
    formData.etapa === 'PAS'
      ? formData.subcategoriaPas || formData.nombreAsignatura || 'Sin especificar'
      : formData.nombreAsignatura || 'Sin especificar';

  // Filtered colleges for search (live from Ajustes -> Ficha del centro)
  const selectableSchools = schools.filter(
    (s) => s.activo !== false || s.codigo === formData.codigoColegio
  );
  const filteredColegios = selectableSchools.filter(
    (c) =>
      c.nombre.toLowerCase().includes(colegioSearch.toLowerCase()) ||
      c.ciudad.toLowerCase().includes(colegioSearch.toLowerCase()) ||
      c.codigo.toLowerCase().includes(colegioSearch.toLowerCase())
  );
  const hasCurrentCodeInOptions = filteredColegios.some((c) => c.codigo === formData.codigoColegio);

  // Quick states
  const coreStates: { id: VacancyStatus; label: string; color: string }[] = [
    { id: 'Abierta', label: 'Abierta', color: 'bg-emerald-500 text-white' },
    { id: 'En proceso', label: 'En Selección', color: 'bg-blue-600 text-white' },
    { id: 'Entrevista', label: 'Entrevista', color: 'bg-orange-500 text-white' },
    { id: 'Finalista', label: 'Pausada / Finalista', color: 'bg-amber-500 text-white' },
    { id: 'Cerrada', label: 'Cubierta', color: 'bg-purple-600 text-white' },
    { id: 'Descartada', label: 'Cancelada', color: 'bg-neutral-500 text-white' },
  ];

  const itemForPrint: VacancyItem = {
    ...formData,
    etapa: (formData.etapa || 'INF') as VacancyEtapa,
    prioridad: (formData.prioridad || 'Normal') as VacancyPriority,
    nombreAsignatura: especialidadResumen === 'Sin especificar' ? '' : especialidadResumen,
  };

  return (
    <div className="fixed inset-0 z-50 bg-neutral-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-4xl w-full my-6 shadow-2xl border-2 border-neutral-200 animate-in fade-in zoom-in-95 duration-200 max-h-[92vh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-6 py-5 bg-gradient-to-r from-blue-700 via-indigo-600 to-sky-600 text-white flex items-center justify-between shrink-0 shadow-sm">
          <div className="flex items-center gap-3.5">
            <div className="w-13 h-13 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center border border-white/30 text-white shadow-xs">
              <Briefcase className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-black uppercase tracking-wider text-amber-300 bg-black/25 px-2.5 py-0.5 rounded-full border border-white/20">
                  {vacancyToEdit ? 'FICHA DE CONVOCATORIA' : 'NUEVA VACANTE DE CLAUSTRO'}
                </span>
                <span className="text-xs font-mono font-bold text-white bg-white/15 px-2.5 py-0.5 rounded-lg border border-white/25">
                  {formData.numRegistro}
                </span>
                <span className="text-xs font-bold text-white/90 bg-white/15 px-2 py-0.5 rounded-lg border border-white/25">
                  Curso {getAcademicCourseLabelFromCode(cursoCodigo)}
                </span>
              </div>
              <h3 className="text-xl sm:text-2xl font-black text-white mt-1">
                {vacancyToEdit ? `Ficha: ${vacancyToEdit.puestoVacante}` : 'Registro de Convocatoria Docente / PAS'}
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportFicha}
              className="hidden sm:flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition-colors border border-white/25 cursor-pointer"
              title="Abrir Ficha Técnica imprimible y PDF"
            >
              <Download className="w-4 h-4" />
              <span>Exportar Ficha</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2.5 text-white/80 hover:text-white rounded-xl hover:bg-white/15 transition-colors cursor-pointer"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* Barra de resumen en vivo sincronizada con las columnas del listado */}
        <div className="px-6 py-3 bg-slate-50 border-b border-neutral-200 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs shrink-0">
          <div>
            <span className="text-[10px] font-bold uppercase text-neutral-500 block">Colegio</span>
            <span className="font-bold text-neutral-900 truncate block">
              {formData.codigoColegio ? `${formData.codigoColegio} · ${formData.nombreColegio.split('(')[0].trim()}` : 'Sin seleccionar'}
            </span>
          </div>
          <div>
            <span className="text-[10px] font-bold uppercase text-neutral-500 block">Etapa</span>
            <span className="font-bold text-neutral-900 truncate block">
              {formData.etapa || 'Sin seleccionar'}
            </span>
          </div>
          <div>
            <span className="text-[10px] font-bold uppercase text-neutral-500 block">Especialidad</span>
            <span className="font-bold text-neutral-900 truncate block" title={especialidadResumen}>
              {especialidadResumen}
            </span>
          </div>
          <div>
            <span className="text-[10px] font-bold uppercase text-neutral-500 block">Prioridad</span>
            <span className="font-bold text-neutral-900 truncate block">
              {currentPriorityConfig ? currentPriorityConfig.label : 'Sin seleccionar'}
            </span>
          </div>
          <div>
            <span className="text-[10px] font-bold uppercase text-neutral-500 block">Estado del Proceso</span>
            <span className="font-bold text-neutral-900 truncate block">
              {currentStatusConfig.label}
            </span>
          </div>
          <div>
            <span className="text-[10px] font-bold uppercase text-neutral-500 block">Responsable</span>
            <span className="font-bold text-neutral-900 truncate block" title={formData.responsableSeleccion || 'Sin asignar'}>
              {formData.responsableSeleccion || 'Sin asignar'}
            </span>
          </div>
          <div className="col-span-2 sm:col-span-3 lg:col-span-6 pt-1.5 border-t border-neutral-200/70 flex flex-wrap items-center gap-2 text-[11px]">
            <span className="font-bold uppercase text-neutral-500 mr-1">Requisitos:</span>
            <span className={`px-2 py-0.5 rounded font-semibold border ${formData.requiereMasterHabilitacion ? 'bg-emerald-50 text-emerald-900 border-emerald-200' : 'bg-white text-neutral-500 border-neutral-200'}`}>
              Máster: {formData.requiereMasterHabilitacion ? 'Sí' : 'No'}
            </span>
            <span className={`px-2 py-0.5 rounded font-semibold border ${formData.requiereDeca ? 'bg-amber-50 text-amber-900 border-amber-200' : 'bg-white text-neutral-500 border-neutral-200'}`}>
              DECA: {formData.requiereDeca ? 'Sí' : 'No'}
            </span>
            <span className={`px-2 py-0.5 rounded font-semibold border ${formData.requiereCatalan ? 'bg-sky-50 text-sky-900 border-sky-200' : 'bg-white text-neutral-500 border-neutral-200'}`}>
              Catalán: {formData.requiereCatalan ? 'Sí' : 'No'}
            </span>
            <span className={`px-2 py-0.5 rounded font-semibold border ${formData.requiereIngles ? 'bg-indigo-50 text-indigo-900 border-indigo-200' : 'bg-white text-neutral-500 border-neutral-200'}`}>
              Inglés: {formData.requiereIngles ? 'Sí' : 'No'}
            </span>
          </div>
        </div>

        {validationError && (
          <div className="bg-rose-100 text-rose-950 px-6 py-2.5 text-xs font-bold flex items-center justify-between border-b border-rose-300 shrink-0">
            <span>{validationError}</span>
            <AlertCircle className="w-4 h-4 text-rose-700" />
          </div>
        )}

        {/* Scrollable Form Body organized by the 4 logical blocks */}
        <form
          id="vacancy-form"
          onSubmit={(e) => handleSubmit(e, false)}
          className="p-6 sm:p-8 overflow-y-auto space-y-8 flex-1 text-sm bg-neutral-50/40"
        >
          {/* ========================================================
              BLOQUE 1: IDENTIFICACIÓN Y UBICACIÓN
             ======================================================== */}
          <div className="p-6 rounded-3xl bg-blue-50/50 border-2 border-blue-200/90 shadow-2xs space-y-5">
            <div className="flex items-center gap-3 pb-3 border-b border-blue-200">
              <div className="w-8 h-8 rounded-xl bg-blue-600 text-white font-black text-sm flex items-center justify-center shadow-xs">
                1
              </div>
              <div>
                <h4 className="text-lg font-black text-blue-950">
                  BLOQUE 1: Identificación y Ubicación
                </h4>
                <p className="text-xs font-semibold text-blue-800">
                  Código automático (colegio + curso + etapa + correlativo, ej. col13-2627-INF-01), fecha, centro y puesto.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
              {/* Nº de Registro */}
              <div className="md:col-span-4">
                <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2 flex items-center justify-between gap-2">
                  <span>Nº de Registro</span>
                  {vacancyToEdit && (
                    <button
                      type="button"
                      onClick={handleRegenerateRegistrationNumber}
                      className="text-[10px] font-bold text-blue-700 hover:underline cursor-pointer"
                    >
                      Recalcular código
                    </button>
                  )}
                </label>
                <input
                  type="text"
                  disabled
                  value={formData.numRegistro}
                  className="w-full px-4 py-3 text-sm font-mono font-black rounded-2xl border-2 border-neutral-300 bg-neutral-200/80 text-neutral-800 cursor-not-allowed"
                />
                <p className="text-[11px] text-neutral-500 font-medium mt-1">
                  Formato: <span className="font-mono">col&#123;colegio&#125;-&#123;curso&#125;-&#123;etapa&#125;-&#123;nº&#125;</span>
                </p>
              </div>

              {/* Curso Escolar */}
              <div className="md:col-span-4">
                <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2">
                  Curso Escolar *
                </label>
                <select
                  value={cursoCodigo}
                  onChange={(e) => handleCursoChange(e.target.value)}
                  className="w-full px-4 py-3 text-sm font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 bg-white text-neutral-950 shadow-2xs"
                >
                  {!COURSE_OPTIONS.some((c) => c.code === cursoCodigo) && (
                    <option value={cursoCodigo}>
                      {getAcademicCourseLabelFromCode(cursoCodigo)} ({cursoCodigo})
                    </option>
                  )}
                  {COURSE_OPTIONS.map((c) => (
                    <option key={c.code} value={c.code}>
                      Curso {c.label} ({c.code})
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-neutral-500 font-medium mt-1">
                  Año lectivo integrado en el código.
                </p>
              </div>

              {/* Fecha de Registro (Datepicker) */}
              <div className="md:col-span-4">
                <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2">
                  Fecha de Registro *
                </label>
                <div className="relative">
                  <input
                    type="date"
                    required
                    value={formData.fechaRegistro}
                    onChange={(e) => setFormData({ ...formData, fechaRegistro: e.target.value })}
                    className="w-full px-4 py-3 text-sm font-mono font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 bg-white text-neutral-950 shadow-2xs"
                  />
                </div>
                <p className="text-[11px] text-neutral-500 font-medium mt-1">
                  Fecha oficial de alta en registro.
                </p>
              </div>

              {/* Código del Colegio (Desplegable sincronizado desde Ajustes -> Ficha del centro) */}
              <div className="md:col-span-6">
                <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2 flex items-center justify-between">
                  <span>Código del Colegio *</span>
                  <span
                    className="text-[10px] text-blue-800 font-bold bg-blue-100 px-2 py-0.5 rounded-full border border-blue-200"
                    title="Sincronizado en tiempo real con Ajustes > Ficha del centro"
                  >
                    * Nutre desde Ajustes
                  </span>
                </label>
                <div className="space-y-1.5">
                  <select
                    required
                    value={formData.codigoColegio}
                    onChange={(e) => handleColegioChange(e.target.value)}
                    className="w-full px-4 py-3 text-sm font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 bg-white text-neutral-950 shadow-2xs"
                  >
                    <option value="">— Selecciona un colegio —</option>
                    {!hasCurrentCodeInOptions && formData.codigoColegio && (
                      <option value={formData.codigoColegio}>
                        {formData.codigoColegio} · {formData.nombreColegio}
                      </option>
                    )}
                    {filteredColegios.map((col) => (
                      <option key={col.id || col.codigo} value={col.codigo}>
                        {col.codigo} · {col.nombre} ({col.ciudad})
                      </option>
                    ))}
                  </select>
                </div>
                <p className="text-[11px] text-neutral-500 font-medium mt-1">
                  {formData.codigoColegio ? (
                    <>
                      Código oficial en Ajustes: <span className="font-mono font-bold text-blue-700">{formData.codigoColegio}</span>
                    </>
                  ) : (
                    'Pendiente de seleccionar centro de destino.'
                  )}
                </p>
              </div>

              {/* Puesto Vacante (Campo de texto libre) */}
              <div className="md:col-span-6">
                <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2">
                  Puesto Vacante (Texto libre) *
                </label>
                <input
                  type="text"
                  required
                  value={formData.puestoVacante}
                  onChange={(e) => setFormData({ ...formData, puestoVacante: e.target.value })}
                  placeholder="Ej. Maestro/a de Educación Infantil, Profesor/a de Matemáticas..."
                  className="w-full px-4 py-3 text-sm font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 bg-white text-neutral-950 shadow-2xs placeholder:text-neutral-400"
                />
                <p className="text-[11px] text-neutral-500 font-medium mt-1">
                  Denominación oficial de la plaza ofertada.
                </p>
              </div>
            </div>
          </div>

          {/* ========================================================
              BLOQUE 2: PERFIL Y CLASIFICACIÓN DEL PUESTO
             ======================================================== */}
          <div className="p-6 rounded-3xl bg-emerald-50/50 border-2 border-emerald-200/90 shadow-2xs space-y-5">
            <div className="flex items-center gap-3 pb-3 border-b border-emerald-200">
              <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white font-black text-sm flex items-center justify-center shadow-xs">
                2
              </div>
              <div>
                <h4 className="text-lg font-black text-emerald-950">
                  BLOQUE 2: Perfil y Clasificación del Puesto
                </h4>
                <p className="text-xs font-semibold text-emerald-800">
                  Etapa educativa, subcategoría condicional PAS, asignatura, máster y experiencia.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
              {/* Etapa Educativa / Área (INF, PRIM, SEC, BACH, PAS) */}
              <div className="md:col-span-6">
                <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2">
                  Etapa Educativa / Área *
                </label>
                <select
                  required
                  value={formData.etapa}
                  onChange={(e) => handleEtapaChange(e.target.value as VacancyEtapa | '')}
                  className="w-full px-4 py-3 text-base font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-emerald-600 bg-white text-neutral-950 shadow-2xs"
                >
                  <option value="">— Selecciona etapa educativa —</option>
                  <option value="AULA_03">Aula Infantil (0-3)</option>
                  <option value="INF">Educación Infantil (INF)</option>
                  <option value="PRIM">Educación Primaria (PRIM)</option>
                  <option value="SEC">Educación Secundaria (SEC)</option>
                  <option value="BACH">Bachillerato (BACH)</option>
                  <option value="CFGM">Ciclos Formativos Grado Medio (Tortosa)</option>
                  <option value="FP">Formación Profesional (Reus)</option>
                  <option value="PAS">Personal de Administración y Servicios (PAS)</option>
                </select>
                <p className="text-[11px] text-neutral-500 font-medium mt-1">
                  Nivel o departamento donde se encuadra la plaza.
                </p>
              </div>

              {/* Subcategoría PAS: ÚNICAMENTE visible y habilitada si etapa === 'PAS' */}
              {formData.etapa === 'PAS' ? (
                <div className="md:col-span-6 animate-in fade-in slide-in-from-top-1">
                  <label className="block text-xs font-black text-teal-950 uppercase tracking-wider mb-2 flex items-center justify-between">
                    <span>Subcategoría PAS * (Condicional)</span>
                    <span className="text-[10px] text-teal-800 font-bold bg-teal-100 px-2 py-0.5 rounded-full border border-teal-200">
                      Habilitado por etapa PAS
                    </span>
                  </label>
                  <select
                    value={formData.subcategoriaPas || ''}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        subcategoriaPas: e.target.value,
                        nombreAsignatura: e.target.value,
                      })
                    }
                    className="w-full px-4 py-3 text-base font-bold rounded-2xl border-2 border-teal-300 focus:outline-none focus:border-teal-600 bg-white text-teal-950 shadow-2xs"
                  >
                    <option value="">— Selecciona subcategoría PAS —</option>
                    {SUBCATEGORIAS_PAS.map((pas) => (
                      <option key={pas} value={pas}>
                        {pas}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                /* Nombre de Asignatura / Especialidad */
                <div className="md:col-span-6">
                  <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2 flex items-center justify-between">
                    <span>Especialidad / Asignatura *</span>
                    <span className="text-[10px] text-neutral-500 font-medium">
                      Catálogo o texto libre
                    </span>
                  </label>
                  {!isCustomAsignatura ? (
                    <div className="space-y-1.5">
                      <select
                        value={formData.nombreAsignatura}
                        onChange={(e) => handleAsignaturaChange(e.target.value)}
                        className="w-full px-4 py-3 text-sm font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-emerald-600 bg-white text-neutral-950 shadow-2xs"
                      >
                        <option value="">— Selecciona especialidad / asignatura —</option>
                        {ASIGNATURAS_CATALOGO.map((asig) => (
                          <option key={asig} value={asig}>
                            {asig}
                          </option>
                        ))}
                        <option value="__custom__">+ Añadir texto / Especialidad personalizada...</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => setIsCustomAsignatura(true)}
                        className="text-xs font-bold text-emerald-700 hover:text-emerald-900 underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Escribir nombre personalizado</span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={customAsignaturaText}
                          onChange={(e) => handleCustomAsignaturaInput(e.target.value)}
                          placeholder="Escriba la asignatura o especialidad..."
                          className="w-full px-4 py-3 text-sm font-bold rounded-2xl border-2 border-emerald-400 focus:outline-none focus:border-emerald-600 bg-white text-neutral-950 shadow-2xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setIsCustomAsignatura(false);
                            setFormData({ ...formData, nombreAsignatura: '' });
                          }}
                          className="px-3 py-3 rounded-2xl border-2 border-neutral-300 text-neutral-700 hover:bg-neutral-100 text-xs font-bold shrink-0 cursor-pointer"
                        >
                          Catálogo
                        </button>
                      </div>
                      <p className="text-[11px] text-neutral-500 font-medium">
                        Especialidad personalizada agregada a esta convocatoria.
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Requiere Máster / Habilitación Docente (Interruptor Switch / Radio: Sí / No) */}
              <div className="md:col-span-6">
                <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2.5">
                  Requiere Máster / Habilitación Docente *
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label
                    className={`flex items-center gap-3 p-3.5 rounded-2xl border-2 cursor-pointer transition-all ${
                      formData.requiereMasterHabilitacion
                        ? 'border-emerald-500 bg-emerald-50/80 shadow-2xs'
                        : 'border-neutral-200 bg-white hover:bg-neutral-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="master"
                      checked={formData.requiereMasterHabilitacion === true}
                      onChange={() => setFormData({ ...formData, requiereMasterHabilitacion: true })}
                      className="w-4 h-4 text-emerald-600 focus:ring-emerald-500"
                    />
                    <div>
                      <span className="text-sm font-black text-neutral-950 block">Sí (Requerido)</span>
                      <span className="text-[11px] text-neutral-500">Máster de Profesorado o CAP</span>
                    </div>
                  </label>

                  <label
                    className={`flex items-center gap-3 p-3.5 rounded-2xl border-2 cursor-pointer transition-all ${
                      !formData.requiereMasterHabilitacion
                        ? 'border-emerald-500 bg-emerald-50/80 shadow-2xs'
                        : 'border-neutral-200 bg-white hover:bg-neutral-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="master"
                      checked={formData.requiereMasterHabilitacion === false}
                      onChange={() => setFormData({ ...formData, requiereMasterHabilitacion: false })}
                      className="w-4 h-4 text-emerald-600 focus:ring-emerald-500"
                    />
                    <div>
                      <span className="text-sm font-black text-neutral-950 block">No (No requerido)</span>
                      <span className="text-[11px] text-neutral-500">Magisterio o personal PAS</span>
                    </div>
                  </label>
                </div>
              </div>

              {/* Experiencia Mínima Exigida (Campo numérico en años: 0, 1, 2, 3, +5 años) */}
              <div className="md:col-span-3">
                <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2">
                  Experiencia Mínima Exigida *
                </label>
                <select
                  value={formData.experienciaMinima}
                  onChange={(e) => setFormData({ ...formData, experienciaMinima: parseInt(e.target.value, 10) })}
                  className="w-full px-4 py-3 text-sm font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-emerald-600 bg-white text-neutral-950 shadow-2xs"
                >
                  <option value="0">0 años (Sin experiencia)</option>
                  <option value="1">1 año</option>
                  <option value="2">2 años</option>
                  <option value="3">3 años</option>
                  <option value="5">+5 años</option>
                </select>
                <p className="text-[11px] text-neutral-500 font-medium mt-1">
                  Años en puestos afines.
                </p>
              </div>

              {/* Plazas convocadas */}
              <div className="md:col-span-3">
                <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2">
                  Número de Plazas *
                </label>
                <input
                  type="number"
                  min="1"
                  max="15"
                  value={formData.plazas}
                  onChange={(e) => setFormData({ ...formData, plazas: parseInt(e.target.value, 10) || 1 })}
                  className="w-full px-4 py-3 text-sm font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-emerald-600 bg-white text-neutral-950 shadow-2xs"
                />
                <p className="text-[11px] text-neutral-500 font-medium mt-1">
                  Vacantes a cubrir.
                </p>
              </div>

              {/* Requisitos de Titulación e Idiomas: DECA / Catalán / Inglés */}
              <div className="md:col-span-12 pt-3 border-t border-emerald-200/80">
                <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-3">
                  Requisitos Adicionales de Habilitación e Idiomas (¿Son requeridos?)
                </label>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* DECA */}
                  <div className="p-3.5 rounded-2xl border-2 border-emerald-200/70 bg-white space-y-2.5">
                    <div>
                      <span className="text-xs font-black text-neutral-900 uppercase tracking-wide block">
                        DECA
                      </span>
                      <span className="text-[11px] text-neutral-500">
                        Declaración Eclesiástica de Competencia Académica
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <label
                        className={`flex items-center justify-center gap-2 p-2.5 rounded-xl border-2 cursor-pointer text-xs font-black transition-all ${
                          formData.requiereDeca
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-950'
                            : 'border-neutral-200 bg-neutral-50 text-neutral-600 hover:bg-neutral-100'
                        }`}
                      >
                        <input
                          type="radio"
                          name="deca_req"
                          checked={Boolean(formData.requiereDeca) === true}
                          onChange={() => setFormData({ ...formData, requiereDeca: true })}
                          className="w-3.5 h-3.5 text-emerald-600"
                        />
                        <span>Sí requerido</span>
                      </label>
                      <label
                        className={`flex items-center justify-center gap-2 p-2.5 rounded-xl border-2 cursor-pointer text-xs font-black transition-all ${
                          !formData.requiereDeca
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-950'
                            : 'border-neutral-200 bg-neutral-50 text-neutral-600 hover:bg-neutral-100'
                        }`}
                      >
                        <input
                          type="radio"
                          name="deca_req"
                          checked={Boolean(formData.requiereDeca) === false}
                          onChange={() => setFormData({ ...formData, requiereDeca: false })}
                          className="w-3.5 h-3.5 text-emerald-600"
                        />
                        <span>No requerido</span>
                      </label>
                    </div>
                  </div>

                  {/* CATALÁN */}
                  <div className="p-3.5 rounded-2xl border-2 border-emerald-200/70 bg-white space-y-2.5">
                    <div>
                      <span className="text-xs font-black text-neutral-900 uppercase tracking-wide block">
                        Catalán
                      </span>
                      <span className="text-[11px] text-neutral-500">
                        Acreditación / Capacitación lingüística
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <label
                        className={`flex items-center justify-center gap-2 p-2.5 rounded-xl border-2 cursor-pointer text-xs font-black transition-all ${
                          formData.requiereCatalan
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-950'
                            : 'border-neutral-200 bg-neutral-50 text-neutral-600 hover:bg-neutral-100'
                        }`}
                      >
                        <input
                          type="radio"
                          name="catalan_req"
                          checked={Boolean(formData.requiereCatalan) === true}
                          onChange={() => setFormData({ ...formData, requiereCatalan: true })}
                          className="w-3.5 h-3.5 text-emerald-600"
                        />
                        <span>Sí requerido</span>
                      </label>
                      <label
                        className={`flex items-center justify-center gap-2 p-2.5 rounded-xl border-2 cursor-pointer text-xs font-black transition-all ${
                          !formData.requiereCatalan
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-950'
                            : 'border-neutral-200 bg-neutral-50 text-neutral-600 hover:bg-neutral-100'
                        }`}
                      >
                        <input
                          type="radio"
                          name="catalan_req"
                          checked={Boolean(formData.requiereCatalan) === false}
                          onChange={() => setFormData({ ...formData, requiereCatalan: false })}
                          className="w-3.5 h-3.5 text-emerald-600"
                        />
                        <span>No requerido</span>
                      </label>
                    </div>
                  </div>

                  {/* INGLÉS */}
                  <div className="p-3.5 rounded-2xl border-2 border-emerald-200/70 bg-white space-y-2.5">
                    <div>
                      <span className="text-xs font-black text-neutral-900 uppercase tracking-wide block">
                        Inglés
                      </span>
                      <span className="text-[11px] text-neutral-500">
                        Titulación o nivel acreditado B2 / C1 / C2
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <label
                        className={`flex items-center justify-center gap-2 p-2.5 rounded-xl border-2 cursor-pointer text-xs font-black transition-all ${
                          formData.requiereIngles
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-950'
                            : 'border-neutral-200 bg-neutral-50 text-neutral-600 hover:bg-neutral-100'
                        }`}
                      >
                        <input
                          type="radio"
                          name="ingles_req"
                          checked={Boolean(formData.requiereIngles) === true}
                          onChange={() => setFormData({ ...formData, requiereIngles: true })}
                          className="w-3.5 h-3.5 text-emerald-600"
                        />
                        <span>Sí requerido</span>
                      </label>
                      <label
                        className={`flex items-center justify-center gap-2 p-2.5 rounded-xl border-2 cursor-pointer text-xs font-black transition-all ${
                          !formData.requiereIngles
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-950'
                            : 'border-neutral-200 bg-neutral-50 text-neutral-600 hover:bg-neutral-100'
                        }`}
                      >
                        <input
                          type="radio"
                          name="ingles_req"
                          checked={Boolean(formData.requiereIngles) === false}
                          onChange={() => setFormData({ ...formData, requiereIngles: false })}
                          className="w-3.5 h-3.5 text-emerald-600"
                        />
                        <span>No requerido</span>
                      </label>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ========================================================
              BLOQUE 3: MOTIVOS Y CANALIZACIÓN DE RECLUTAMIENTO
             ======================================================== */}
          <div className="p-6 rounded-3xl bg-amber-50/50 border-2 border-amber-200/90 shadow-2xs space-y-5">
            <div className="flex items-center gap-3 pb-3 border-b border-amber-200">
              <div className="w-8 h-8 rounded-xl bg-amber-500 text-white font-black text-sm flex items-center justify-center shadow-xs">
                3
              </div>
              <div>
                <h4 className="text-lg font-black text-amber-950">
                  BLOQUE 3: Motivos y Canalización de Reclutamiento
                </h4>
                <p className="text-xs font-semibold text-amber-800">
                  Motivo de la vacante, causa de cobertura y vía de captación curricular.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {/* Motivo de la Vacante (Desplegable) */}
              <div>
                <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2">
                  Motivo de la Vacante
                </label>
                <select
                  value={formData.motivoVacante}
                  onChange={(e) => setFormData({ ...formData, motivoVacante: e.target.value })}
                  className="w-full px-4 py-3 text-sm font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-amber-500 bg-white text-neutral-950 shadow-2xs"
                >
                  <option value="">— Sin especificar —</option>
                  {MOTIVOS_VACANTE.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-neutral-500 font-medium mt-1">
                  Causa laboral que origina la vacante.
                </p>
              </div>

              {/* Motivo de Cobertura (Desplegable) */}
              <div>
                <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2">
                  Motivo de Cobertura
                </label>
                <select
                  value={formData.motivoCobertura}
                  onChange={(e) => setFormData({ ...formData, motivoCobertura: e.target.value })}
                  className="w-full px-4 py-3 text-sm font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-amber-500 bg-white text-neutral-950 shadow-2xs"
                >
                  <option value="">— Sin especificar —</option>
                  {MOTIVOS_COBERTURA.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-neutral-500 font-medium mt-1">
                  Interna, externa o sustitución temporal.
                </p>
              </div>

              {/* Canal de Reclutamiento (Desplegable) */}
              <div>
                <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2">
                  Canal de Reclutamiento
                </label>
                <select
                  value={formData.canalReclutamiento}
                  onChange={(e) => setFormData({ ...formData, canalReclutamiento: e.target.value })}
                  className="w-full px-4 py-3 text-sm font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-amber-500 bg-white text-neutral-950 shadow-2xs"
                >
                  <option value="">— Sin especificar —</option>
                  {CANALES_RECLUTAMIENTO.map((canal) => (
                    <option key={canal} value={canal}>
                      {canal}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-neutral-500 font-medium mt-1">
                  Canal prioritario de captación.
                </p>
              </div>
            </div>
          </div>

          {/* ========================================================
              BLOQUE 4: ESTADO Y SEGUIMIENTO DEL PROCESO
             ======================================================== */}
          <div className="p-6 rounded-3xl bg-purple-50/50 border-2 border-purple-200/90 shadow-2xs space-y-5">
            <div className="flex items-center gap-3 pb-3 border-b border-purple-200">
              <div className="w-8 h-8 rounded-xl bg-purple-600 text-white font-black text-sm flex items-center justify-center shadow-xs">
                4
              </div>
              <div>
                <h4 className="text-lg font-black text-purple-950">
                  BLOQUE 4: Estado y Seguimiento del Proceso
                </h4>
                <p className="text-xs font-semibold text-purple-800">
                  Estado, fecha límite, prioridad, asignación de reclutador y candidatos postulados.
                </p>
              </div>
            </div>

            {/* Badges Interactivos para Estado del Proceso (Abierta, En Selección, Pausada, Cubierta, Cancelada) */}
            <div>
              <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2">
                Estado del Proceso (Badges Interactivos o Desplegable) *
              </label>
              <div className="flex flex-wrap gap-2.5 mb-3">
                {coreStates.map((st) => {
                  const isSelected = formData.estadoProceso === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setFormData({ ...formData, estadoProceso: st.id })}
                      className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-black border-2 transition-all flex items-center gap-2 cursor-pointer ${
                        isSelected
                          ? 'border-purple-600 bg-purple-600 text-white shadow-sm scale-102'
                          : 'border-neutral-200 bg-white text-neutral-700 hover:border-purple-300 hover:bg-purple-50'
                      }`}
                    >
                      <span className={`w-2.5 h-2.5 rounded-full ${isSelected ? 'bg-white' : 'bg-neutral-400'}`} />
                      <span>{st.label}</span>
                      {isSelected && <Check className="w-3.5 h-3.5 ml-0.5" />}
                    </button>
                  );
                })}
              </div>

              {/* Selector completo de estados oficiales */}
              <div className="flex items-center gap-3">
                <select
                  value={formData.estadoProceso}
                  onChange={(e) => setFormData({ ...formData, estadoProceso: e.target.value as VacancyStatus })}
                  className="w-full px-4 py-3 text-sm font-bold rounded-2xl border-2 border-purple-200 focus:outline-none focus:border-purple-600 bg-white text-neutral-950 shadow-2xs"
                >
                  {(Object.keys(VACANCY_STATUS_CONFIG) as VacancyStatus[]).map((st) => (
                    <option key={st} value={st}>
                      {st} — {VACANCY_STATUS_CONFIG[st].desc}
                    </option>
                  ))}
                </select>
                <div className="shrink-0">
                  <span className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-black border ${currentStatusConfig.badge}`}>
                    <span className={`w-2.5 h-2.5 rounded-full ${currentStatusConfig.dot}`} />
                    <span>{currentStatusConfig.label}</span>
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
              {/* Prioridad / Urgencia: Alta, Media, Normal */}
              <div className="md:col-span-6">
                <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5 text-rose-600" />
                  <span>Prioridad / Urgencia *</span>
                </label>
                <div className="grid grid-cols-3 gap-2.5">
                  {(['Alta', 'Media', 'Normal'] as VacancyPriority[]).map((p) => {
                    const isSelected = formData.prioridad === p;
                    const colorScheme =
                      p === 'Alta'
                        ? 'border-rose-400 bg-rose-50 text-rose-900'
                        : p === 'Media'
                        ? 'border-amber-400 bg-amber-50 text-amber-900'
                        : 'border-emerald-400 bg-emerald-50 text-emerald-900';

                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setFormData({ ...formData, prioridad: p })}
                        className={`p-3 rounded-2xl border-2 text-center text-xs font-black transition-all cursor-pointer ${
                          isSelected
                            ? `${colorScheme} shadow-xs scale-102 ring-2 ring-offset-1 ${
                                p === 'Alta' ? 'ring-rose-500' : p === 'Media' ? 'ring-amber-500' : 'ring-emerald-500'
                              }`
                            : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
                        }`}
                      >
                        <span className="block text-sm">{p}</span>
                        <span className="text-[10px] font-semibold opacity-75">
                          {p === 'Alta' ? 'Urgente' : p === 'Media' ? 'Planificada' : 'Ordinaria'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Fecha Límite de Recepción (Datepicker) */}
              <div className="md:col-span-6">
                <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2">
                  Fecha Límite de Recepción de Solicitudes
                </label>
                <input
                  type="date"
                  value={formData.fechaLimite || ''}
                  onChange={(e) => setFormData({ ...formData, fechaLimite: e.target.value })}
                  className="w-full px-4 py-3 text-sm font-mono font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-purple-600 bg-white text-neutral-950 shadow-2xs"
                />
                <p className="text-[11px] text-neutral-500 font-medium mt-1">
                  Fecha de cierre para recepción de candidaturas.
                </p>
              </div>

              {/* Asignar Responsable de Selección (nutrido desde Ajustes -> Ficha del centro o texto libre) */}
              <div className="md:col-span-6">
                <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2 flex items-center justify-between gap-1.5">
                  <span className="flex items-center gap-1.5">
                    <UserCheck className="w-3.5 h-3.5 text-purple-600" />
                    <span>Responsable de Selección</span>
                  </span>
                  <span className="text-[10px] font-medium text-neutral-500">
                    Desde Ficha del centro
                  </span>
                </label>
                {!isCustomResponsable ? (
                  <select
                    value={formData.responsableSeleccion}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '__custom__') {
                        setIsCustomResponsable(true);
                        setFormData({ ...formData, responsableSeleccion: customResponsableText });
                      } else {
                        setFormData({ ...formData, responsableSeleccion: val });
                      }
                    }}
                    className="w-full px-4 py-3 text-sm font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-purple-600 bg-white text-neutral-950 shadow-2xs"
                  >
                    <option value="">— Sin responsable asignado —</option>
                    {knownResponsables.map((resp) => (
                      <option key={resp.nombre} value={resp.nombre}>
                        {resp.nombre} — ({resp.cargo})
                      </option>
                    ))}
                    <option value="__custom__">+ Escribir otro responsable...</option>
                  </select>
                ) : (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={customResponsableText}
                      onChange={(e) => {
                        setCustomResponsableText(e.target.value);
                        setFormData({ ...formData, responsableSeleccion: e.target.value });
                      }}
                      placeholder="Nombre del responsable de selección..."
                      className="w-full px-4 py-3 text-sm font-bold rounded-2xl border-2 border-purple-400 focus:outline-none focus:border-purple-600 bg-white text-neutral-950 shadow-2xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setIsCustomResponsable(false);
                        setFormData({ ...formData, responsableSeleccion: '' });
                      }}
                      className="px-3 py-3 rounded-2xl border-2 border-neutral-300 text-neutral-700 hover:bg-neutral-100 text-xs font-bold shrink-0 cursor-pointer"
                    >
                      Lista
                    </button>
                  </div>
                )}
                <p className="text-[11px] text-neutral-500 font-medium mt-1">
                  Opcional. Persona encargada de entrevistas y seguimiento en el centro.
                </p>
              </div>

              {/* CAMPO DE ASIGNACIÓN DE CANDIDATOS (MÚLTIPLES) DE LOS QUE YA HAY EN LA APP */}
              <div className="md:col-span-12 p-5 sm:p-6 rounded-3xl bg-white border-2 border-purple-200/90 shadow-sm space-y-4">
                {/* Header del campo */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-neutral-100">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-purple-600 to-indigo-600 text-white flex items-center justify-center shadow-xs">
                      <Users className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <label className="text-sm font-black text-neutral-950 block">
                          Asignar Candidatos a la Vacante (Múltiples)
                        </label>
                        <span className="text-xs font-black text-purple-700 bg-purple-50 px-2.5 py-0.5 rounded-full border border-purple-200">
                          {assignedCandidates.length === 0
                            ? 'Sin asignar'
                            : `${assignedCandidates.length} ${assignedCandidates.length === 1 ? 'candidato asignado' : 'candidatos asignados'}`}
                        </span>
                      </div>
                      <p className="text-xs text-neutral-500 font-medium mt-0.5">
                        Selecciona uno o varios aspirantes de la bolsa activa de la app para vincularlos a esta convocatoria.
                      </p>
                    </div>
                  </div>

                  {/* Acciones rápidas en la cabecera */}
                  <div className="flex items-center gap-2 flex-wrap shrink-0">
                    <button
                      type="button"
                      disabled={strictCribaEvaluations.length === 0}
                      onClick={handleAssignRecommended}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all flex items-center gap-1.5 ${
                        strictCribaEvaluations.length > 0
                          ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300 cursor-pointer'
                          : 'bg-neutral-100 text-neutral-400 border-neutral-200 cursor-not-allowed'
                      }`}
                      title="Selector automático: asigna SOLO candidatos que pasan Zona/Interés CV + Titulación/Etapa + Experiencia + Requisitos (DECA/Catalán/Inglés/Máster)"
                    >
                      <Sparkles className={`w-3.5 h-3.5 ${strictCribaEvaluations.length > 0 ? 'text-amber-600' : 'text-neutral-400'}`} />
                      <span>
                        {strictCribaEvaluations.length > 0
                          ? `Asignar selector automático (${strictCribaEvaluations.length})`
                          : '0 cumplen toda la criba'}
                      </span>
                    </button>

                    {assignedCandidates.length > 0 && (
                      <button
                        type="button"
                        onClick={handleRemoveAllAssigned}
                        className="px-2.5 py-1.5 rounded-xl text-neutral-500 hover:text-rose-600 hover:bg-rose-50 border border-neutral-200 text-xs font-bold transition-all flex items-center gap-1 cursor-pointer"
                        title="Desasignar todos los candidatos de esta plaza"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Desasignar todos</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setIsCandidateCatalogExpanded(!isCandidateCatalogExpanded)}
                      className="px-3 py-1.5 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-xs font-bold transition-all cursor-pointer"
                    >
                      {isCandidateCatalogExpanded ? 'Ocultar catálogo' : 'Abrir catálogo'}
                    </button>
                  </div>
                </div>

                {/* Bloque 1: Perfiles Actualmente Asignados (Tarjetas / Pills) */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-black text-neutral-700 uppercase tracking-wider">
                      Perfiles actualmente asignados a esta plaza ({assignedCandidates.length})
                    </span>
                    {assignedCandidates.length > 0 && onViewLinkedCandidates && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onViewLinkedCandidates(itemForPrint);
                        }}
                        className="text-xs font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1 cursor-pointer"
                      >
                        <span>Ver detalle completo</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {assignedCandidates.length === 0 ? (
                    <div className="p-4 rounded-2xl bg-neutral-50 border border-dashed border-neutral-300 text-center">
                      <p className="text-xs text-neutral-600 font-medium">
                        No hay candidatos asignados a esta vacante todavía.
                      </p>
                      <p className="text-[11px] text-neutral-400 mt-0.5">
                        Utiliza la criba automática inferior (Zona/Interés CV, Titulación, Experiencia y Requisitos) para asignar perfiles aptos.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {assignedCandidates.map((cand) => {
                        const ev = evaluationById.get(cand.id);
                        return (
                          <div
                            key={cand.id}
                            className={`p-3 rounded-2xl border flex items-center justify-between gap-2.5 group transition-all shadow-2xs ${
                              ev && !ev.passesAllCriba
                                ? 'bg-amber-50/70 border-amber-300 hover:border-amber-400'
                                : 'bg-purple-50/60 border-purple-200 hover:border-purple-400'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-purple-600 to-indigo-600 text-white font-black text-xs flex items-center justify-center shrink-0 shadow-2xs">
                                {cand.name.split(' ').map((n) => n[0]).slice(0, 2).join('')}
                              </div>
                              <div className="min-w-0">
                                <p className="font-black text-xs text-neutral-950 truncate">
                                  {cand.name}
                                </p>
                                <p className="text-[11px] text-neutral-600 truncate">
                                  {cand.specialty}
                                </p>
                                <div className="flex items-center gap-1.5 text-[10px] text-neutral-500 mt-0.5 flex-wrap">
                                  {ev && (
                                    <span
                                      className={`font-bold px-1.5 py-0.2 rounded border ${
                                        ev.passesAllCriba
                                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                          : 'bg-rose-50 text-rose-800 border-rose-200'
                                      }`}
                                      title={ev.failedReasons.join(' | ') || 'Pasa toda la criba'}
                                    >
                                      {ev.passesAllCriba ? `Criba OK (${ev.afinidad}%)` : `Aviso criba (${ev.failedReasons.length})`}
                                    </span>
                                  )}
                                  <span className="font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded">
                                    {cand.stageLabel}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              {onOpenCandidateProfile && (
                                <button
                                  type="button"
                                  onClick={() => onOpenCandidateProfile(cand.id)}
                                  className="p-1 text-neutral-400 hover:text-blue-600 rounded-lg hover:bg-white transition-colors cursor-pointer"
                                  title="Ver perfil"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleRemoveCandidate(cand.id)}
                                className="p-1 text-neutral-400 hover:text-rose-600 rounded-lg hover:bg-rose-100 transition-colors cursor-pointer"
                                title="Desasignar de la plaza"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Bloque 2: Selector Desplegable de Candidatos Disponibles con Criba Multi-Criterio */}
                {isCandidateCatalogExpanded && (
                  <div className="pt-3 border-t border-neutral-100 space-y-3">
                    {/* Filtros de Criba Automática */}
                    <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-black text-slate-800 flex items-center gap-1.5">
                          <Filter className="w-3.5 h-3.5 text-purple-600" />
                          <span>Filtros de criba automática (pestaña «Afines / Criba»):</span>
                        </span>
                        <span className="text-[11px] font-bold text-slate-600">
                          {strictCribaEvaluations.length} candidatos cumplen los 3 pilares completos
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setCribaOptions((prev) => ({ ...prev, enforceZona: !prev.enforceZona }))
                          }
                          className={`px-2.5 py-1 rounded-xl border text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-all ${
                            cribaOptions.enforceZona
                              ? 'bg-blue-600 text-white border-blue-700'
                              : 'bg-white text-neutral-600 border-neutral-300'
                          }`}
                        >
                          <MapPin className="w-3 h-3" />
                          <span>1. Zona / Interés CV</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setCribaOptions((prev) => ({ ...prev, enforceTitulacion: !prev.enforceTitulacion }))
                          }
                          className={`px-2.5 py-1 rounded-xl border text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-all ${
                            cribaOptions.enforceTitulacion
                              ? 'bg-emerald-600 text-white border-emerald-700'
                              : 'bg-white text-neutral-600 border-neutral-300'
                          }`}
                        >
                          <GraduationCap className="w-3 h-3" />
                          <span>2. Titulación y Etapa</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setCribaOptions((prev) => ({ ...prev, enforceExperiencia: !prev.enforceExperiencia }))
                          }
                          className={`px-2.5 py-1 rounded-xl border text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-all ${
                            cribaOptions.enforceExperiencia
                              ? 'bg-amber-600 text-white border-amber-700'
                              : 'bg-white text-neutral-600 border-neutral-300'
                          }`}
                        >
                          <Briefcase className="w-3 h-3" />
                          <span>3a. Experiencia ({formData.experienciaMinima || 0}+ a.)</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setCribaOptions((prev) => ({ ...prev, enforceRequisitos: !prev.enforceRequisitos }))
                          }
                          className={`px-2.5 py-1 rounded-xl border text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-all ${
                            cribaOptions.enforceRequisitos
                              ? 'bg-purple-600 text-white border-purple-700'
                              : 'bg-white text-neutral-600 border-neutral-300'
                          }`}
                        >
                          <ShieldCheck className="w-3 h-3" />
                          <span>
                            3b. Requisitos (
                            {[
                              formData.requiereMasterHabilitacion ? 'Máster' : null,
                              formData.requiereDeca ? 'DECA' : null,
                              formData.requiereCatalan ? 'Catalán' : null,
                              formData.requiereIngles ? 'Inglés' : null,
                            ]
                              .filter(Boolean)
                              .join(', ') || 'Sin extras'}
                            )
                          </span>
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      {/* Buscador de candidatos */}
                      <div className="relative flex-1">
                        <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={candidateSearchQuery}
                          onChange={(e) => setCandidateSearchQuery(e.target.value)}
                          placeholder="Buscar por nombre, titulación, especialidad, ciudad o colegio de interés..."
                          className="w-full pl-10 pr-8 py-2 text-xs font-medium rounded-xl border border-neutral-200 focus:outline-none focus:border-purple-600 bg-neutral-50/60 focus:bg-white text-neutral-900 shadow-2xs"
                        />
                        {candidateSearchQuery && (
                          <button
                            type="button"
                            onClick={() => setCandidateSearchQuery('')}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {/* Pestañas de filtrado rápido */}
                      <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                        <button
                          type="button"
                          onClick={() => setCandidateTabFilter('recommended')}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
                            candidateTabFilter === 'recommended'
                              ? 'bg-amber-500 text-white shadow-2xs'
                              : 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
                          }`}
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>Afines / Criba ({activeCribaEvaluations.length})</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setCandidateTabFilter('assigned')}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                            candidateTabFilter === 'assigned'
                              ? 'bg-purple-600 text-white shadow-2xs'
                              : 'bg-purple-50 text-purple-800 border border-purple-200 hover:bg-purple-100'
                          }`}
                        >
                          Asignados ({assignedCandidates.length})
                        </button>

                        <button
                          type="button"
                          onClick={() => setCandidateTabFilter('all')}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                            candidateTabFilter === 'all'
                              ? 'bg-neutral-900 text-white shadow-2xs'
                              : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
                          }`}
                        >
                          Todos ({candidatePool.length})
                        </button>
                      </div>
                    </div>

                    {/* Acciones de selección múltiple rápida */}
                    <div className="flex items-center justify-between text-xs text-neutral-500">
                      <span>Mostrando {filteredEvaluations.length} candidatos</span>
                      {filteredEvaluations.length > 0 && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={handleAssignAllFiltered}
                            className="font-bold text-purple-700 hover:underline cursor-pointer"
                          >
                            Marcar todos los mostrados ({filteredEvaluations.length})
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Lista con scroll de candidatos seleccionables */}
                    <div className="max-h-72 overflow-y-auto divide-y divide-neutral-100 rounded-2xl border border-neutral-200 bg-white">
                      {filteredEvaluations.length === 0 ? (
                        <div className="p-6 text-center text-neutral-400 space-y-2">
                          <Users className="w-8 h-8 mx-auto opacity-50" />
                          <p className="text-xs font-bold text-neutral-700">
                            {candidateTabFilter === 'recommended'
                              ? 'Ningún candidato cumple los filtros de criba seleccionados'
                              : 'No se encontraron candidatos con ese criterio'}
                          </p>
                          {candidateTabFilter === 'recommended' && (
                            <p className="text-[11px] text-neutral-500">
                              Revisa el colegio/zona, etapa/especialidad, años mínimos o requisitos (DECA/Catalán/Inglés), o cambia a «Todos» para ver el motivo de descarte.
                            </p>
                          )}
                        </div>
                      ) : (
                        filteredEvaluations.map((ev) => {
                          const cand = ev.candidate;
                          const isAssigned = assignedCandidateIds.includes(cand.id);

                          return (
                            <div
                              key={cand.id}
                              onClick={() => handleToggleCandidate(cand.id)}
                              className={`p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 cursor-pointer transition-colors ${
                                isAssigned
                                  ? 'bg-purple-50/70 hover:bg-purple-100/60'
                                  : ev.passesAllCriba
                                  ? 'hover:bg-emerald-50/40'
                                  : 'hover:bg-neutral-50'
                              }`}
                            >
                              <div className="flex items-start gap-3 min-w-0 flex-1">
                                {/* Checkbox interactivo */}
                                <div
                                  className={`w-5 h-5 mt-0.5 rounded-md border-2 flex items-center justify-center transition-all shrink-0 ${
                                    isAssigned
                                      ? 'border-purple-600 bg-purple-600 text-white'
                                      : 'border-neutral-300 bg-white'
                                  }`}
                                >
                                  {isAssigned && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                                </div>

                                {/* Avatar */}
                                <div className="w-8 h-8 rounded-full bg-neutral-200 text-neutral-800 font-black text-xs flex items-center justify-center shrink-0">
                                  {cand.name.split(' ').map((n) => n[0]).slice(0, 2).join('')}
                                </div>

                                {/* Información del candidato + desglose criba */}
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <h5 className="font-bold text-xs text-neutral-950">
                                      {cand.name}
                                    </h5>
                                    {ev.passesAllCriba ? (
                                      <span className="text-[10px] font-black text-emerald-800 bg-emerald-100 px-2 py-0.2 rounded-md border border-emerald-300 flex items-center gap-1">
                                        <Sparkles className="w-2.5 h-2.5" />
                                        <span>Apto Criba ({ev.afinidad}%)</span>
                                      </span>
                                    ) : (
                                      <span
                                        className="text-[10px] font-bold text-rose-800 bg-rose-50 px-2 py-0.2 rounded-md border border-rose-200 flex items-center gap-1"
                                        title={ev.failedReasons.join(' | ')}
                                      >
                                        <AlertTriangle className="w-2.5 h-2.5" />
                                        <span>No pasa criba</span>
                                      </span>
                                    )}
                                    <span className="text-[10px] font-mono font-bold text-blue-700 bg-blue-50 px-1.5 py-0.2 rounded">
                                      {cand.rating} ★
                                    </span>
                                  </div>

                                  <p className="text-[11px] text-neutral-700 truncate mt-0.5">
                                    {ev.candidateTitulacion} ·{' '}
                                    <span className="text-neutral-500">
                                      {ev.candidateInterestSchools.length > 0
                                        ? `Centros CV: ${ev.candidateInterestSchools.slice(0, 2).join(', ')}${
                                            ev.candidateInterestSchools.length > 2
                                              ? ` (+${ev.candidateInterestSchools.length - 2})`
                                              : ''
                                          }`
                                        : ev.candidateResidence || 'Sin centro/ciudad en CV'}
                                    </span>
                                  </p>

                                  {/* Mini pills de los 3 pilares */}
                                  <div className="flex items-center gap-1.5 flex-wrap mt-1 text-[10px]">
                                    <span
                                      className={`px-1.5 py-0.5 rounded font-semibold border ${
                                        ev.passesZona
                                          ? 'bg-blue-50 text-blue-800 border-blue-200'
                                          : 'bg-rose-50 text-rose-800 border-rose-200'
                                      }`}
                                    >
                                      Zona: {ev.passesZona ? '✓' : '✕'} {ev.zoneLabel}
                                    </span>
                                    <span
                                      className={`px-1.5 py-0.5 rounded font-semibold border ${
                                        ev.passesTitulacion
                                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                          : 'bg-rose-50 text-rose-800 border-rose-200'
                                      }`}
                                    >
                                      Titul.: {ev.passesTitulacion ? '✓' : '✕'}
                                    </span>
                                    <span
                                      className={`px-1.5 py-0.5 rounded font-semibold border ${
                                        ev.passesExperiencia
                                          ? 'bg-neutral-100 text-neutral-700 border-neutral-200'
                                          : 'bg-rose-50 text-rose-800 border-rose-200'
                                      }`}
                                    >
                                      Exp: {ev.candidateExperienceYears}a
                                    </span>
                                    {(formData.requiereMasterHabilitacion || ev.hasMaster) && (
                                      <span
                                        className={`px-1.5 py-0.5 rounded font-semibold border ${
                                          formData.requiereMasterHabilitacion
                                            ? ev.passesMaster
                                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                              : 'bg-rose-50 text-rose-800 border-rose-200'
                                            : 'bg-neutral-100 text-neutral-600 border-neutral-200'
                                        }`}
                                      >
                                        Máster: {ev.hasMaster ? 'Sí' : 'No'}
                                      </span>
                                    )}
                                    {(formData.requiereDeca || ev.hasDeca) && (
                                      <span
                                        className={`px-1.5 py-0.5 rounded font-semibold border ${
                                          formData.requiereDeca
                                            ? ev.passesDeca
                                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                              : 'bg-rose-50 text-rose-800 border-rose-200'
                                            : 'bg-neutral-100 text-neutral-600 border-neutral-200'
                                        }`}
                                      >
                                        DECA: {ev.hasDeca ? 'Sí' : 'No'}
                                      </span>
                                    )}
                                    {(formData.requiereCatalan || ev.hasCatalan) && (
                                      <span
                                        className={`px-1.5 py-0.5 rounded font-semibold border ${
                                          formData.requiereCatalan
                                            ? ev.passesCatalan
                                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                              : 'bg-rose-50 text-rose-800 border-rose-200'
                                            : 'bg-neutral-100 text-neutral-600 border-neutral-200'
                                        }`}
                                      >
                                        Cat: {ev.hasCatalan ? ev.catalanLevel : 'No'}
                                      </span>
                                    )}
                                    {(formData.requiereIngles || ev.hasIngles) && (
                                      <span
                                        className={`px-1.5 py-0.5 rounded font-semibold border ${
                                          formData.requiereIngles
                                            ? ev.passesIngles
                                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                              : 'bg-rose-50 text-rose-800 border-rose-200'
                                            : 'bg-neutral-100 text-neutral-600 border-neutral-200'
                                        }`}
                                      >
                                        Ing: {ev.hasIngles ? ev.inglesLevel : 'No'}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                                <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                                  {cand.stageLabel}
                                </span>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Observaciones / Notas internas (Área de texto enriquecido / textarea) */}
              <div className="md:col-span-12">
                <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2">
                  Observaciones / Notas Internas de la Plaza (Textarea)
                </label>
                <textarea
                  rows={3}
                  value={formData.observaciones || ''}
                  onChange={(e) => setFormData({ ...formData, observaciones: e.target.value })}
                  placeholder="Detalles sobre horario lectivo, bilingüismo, coordinación docente, criterios específicos de baremación o notas del tribunal..."
                  className="w-full px-4 py-3 text-sm font-medium rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-purple-600 bg-white text-neutral-950 shadow-2xs placeholder:text-neutral-400"
                />
              </div>
            </div>
          </div>
        </form>

        {/* Modal Actions Footer */}
        <div className="px-6 py-5 bg-neutral-100 border-t-2 border-neutral-200 flex flex-wrap items-center justify-between gap-4 shrink-0">
          <button
            type="button"
            onClick={handleExportFicha}
            className="flex items-center gap-2 text-xs sm:text-sm font-bold text-neutral-700 hover:text-neutral-950 px-3 py-2 rounded-xl hover:bg-neutral-200 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4 text-blue-600" />
            <span>Ver / Descargar Ficha Técnica (.PDF)</span>
          </button>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl border-2 border-neutral-300 text-neutral-700 hover:text-neutral-950 hover:bg-white text-xs sm:text-sm font-bold transition-colors cursor-pointer"
            >
              Cancelar
            </button>

            <button
              type="button"
              onClick={(e) => handleSubmit(e as any, false)}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-xs sm:text-sm font-black transition-all shadow-md active:scale-98 cursor-pointer"
            >
              <Save className="w-4 h-4 text-amber-300" />
              <span>Guardar Vacante</span>
            </button>

            <button
              type="button"
              onClick={(e) => handleSubmit(e as any, true)}
              className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-black transition-all shadow-md shadow-blue-600/30 active:scale-98 cursor-pointer"
            >
              <Globe className="w-4 h-4" />
              <span>Publicar Oferta</span>
            </button>
          </div>
        </div>
      </div>

      {/* Modal de Ficha Imprimible y Exportación a PDF */}
      <VacancyFichaPrintModal
        isOpen={isFichaPrintOpen}
        onClose={() => setIsFichaPrintOpen(false)}
        vacancy={itemForPrint}
        assignedCandidates={assignedCandidates}
        theme={theme}
      />
    </div>
  );
};
