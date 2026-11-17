import React, { useState, useEffect } from 'react';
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
  Square
} from 'lucide-react';
import { VacancyItem, VacancyStatus, VacancyEtapa, VacancyPriority, ThemeConfig, Candidate } from '../../types';
import {
  ASIGNATURAS_CATALOGO,
  SUBCATEGORIAS_PAS,
  MOTIVOS_VACANTE,
  MOTIVOS_COBERTURA,
  CANALES_RECLUTAMIENTO,
  VACANCY_STATUS_CONFIG,
  RESPONSABLES_SELECCION,
  PRIORIDADES_CONFIG
} from '../../data/vacanciesMock';
import { SchoolRecord } from '../../data/settingsMock';
import { getSchoolsSettings, resolveSchoolRecord } from '../../utils/fundacionStorage';
import { MOCK_CANDIDATES } from '../../data/mockData';

interface VacancyFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (vacancy: VacancyItem, publishImmediately?: boolean) => void;
  onViewLinkedCandidates?: (vacancy: VacancyItem) => void;
  vacancyToEdit?: VacancyItem | null;
  theme: ThemeConfig;
  nextRegistrationNumber: string;
  availableCandidates?: Candidate[];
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
  availableCandidates,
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

  const activeSchools = schools.filter((s) => s.activo !== false);
  const defaultSchool = activeSchools[0] || schools[0];

  // Form State
  const [formData, setFormData] = useState<VacancyItem>({
    id: '',
    numRegistro: nextRegistrationNumber,
    fechaRegistro: new Date().toISOString().split('T')[0],
    codigoColegio: defaultSchool?.codigo || '01',
    nombreColegio: defaultSchool ? `${defaultSchool.nombre} (${defaultSchool.ciudad})` : 'Colegio Consolación',
    puestoVacante: '',
    etapa: 'SEC',
    subcategoriaPas: 'Administración / Secretaría',
    nombreAsignatura: 'Matemáticas y Matemáticas Aplicadas',
    requiereMasterHabilitacion: true,
    experienciaMinima: 2,
    motivoVacante: 'Baja larga duración',
    motivoCobertura: 'Externa',
    canalReclutamiento: 'Canales institucionales',
    estadoProceso: 'Abierta',
    prioridad: 'Media',
    responsableSeleccion: 'Dña. María José Consolación',
    totalCandidatos: 0,
    plazas: 1,
    publicada: true,
    fechaLimite: '',
    observaciones: '',
  });

  const [colegioSearch, setColegioSearch] = useState('');
  const [isCustomAsignatura, setIsCustomAsignatura] = useState(false);
  const [customAsignaturaText, setCustomAsignaturaText] = useState('');
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  // Candidate Assignment State
  const candidatePool: Candidate[] = availableCandidates && availableCandidates.length > 0 ? availableCandidates : MOCK_CANDIDATES;
  const [candidateSearchQuery, setCandidateSearchQuery] = useState('');
  const [candidateTabFilter, setCandidateTabFilter] = useState<'all' | 'assigned' | 'recommended'>('all');
  const [isCandidateCatalogExpanded, setIsCandidateCatalogExpanded] = useState(true);

  useEffect(() => {
    const currentSchools = [...getSchoolsSettings()].sort((a, b) =>
      (a.codigo || '').localeCompare(b.codigo || '', undefined, { numeric: true })
    );
    const currentActive = currentSchools.filter((s) => s.activo !== false);
    const fallbackSchool = currentActive[0] || currentSchools[0];

    if (vacancyToEdit) {
      const matched = resolveSchoolRecord(
        vacancyToEdit.codigoColegio,
        vacancyToEdit.nombreColegio,
        currentSchools
      );
      setFormData({
        ...vacancyToEdit,
        codigoColegio: matched ? matched.codigo : vacancyToEdit.codigoColegio,
        nombreColegio: matched
          ? `${matched.nombre} (${matched.ciudad})`
          : vacancyToEdit.nombreColegio,
        candidateIds: vacancyToEdit.candidateIds || [],
        totalCandidatos: vacancyToEdit.candidateIds ? vacancyToEdit.candidateIds.length : (vacancyToEdit.totalCandidatos || 0)
      });
      const isKnown = ASIGNATURAS_CATALOGO.includes(vacancyToEdit.nombreAsignatura);
      if (!isKnown && vacancyToEdit.nombreAsignatura) {
        setIsCustomAsignatura(true);
        setCustomAsignaturaText(vacancyToEdit.nombreAsignatura);
      } else {
        setIsCustomAsignatura(false);
        setCustomAsignaturaText('');
      }
    } else {
      setFormData({
        id: `vac-${Date.now()}`,
        numRegistro: nextRegistrationNumber,
        fechaRegistro: new Date().toISOString().split('T')[0],
        codigoColegio: fallbackSchool?.codigo || '01',
        nombreColegio: fallbackSchool
          ? `${fallbackSchool.nombre} (${fallbackSchool.ciudad})`
          : 'Colegio Consolación',
        puestoVacante: '',
        etapa: 'SEC',
        subcategoriaPas: 'Administración / Secretaría',
        nombreAsignatura: 'Matemáticas y Matemáticas Aplicadas',
        requiereMasterHabilitacion: true,
        experienciaMinima: 1,
        motivoVacante: 'Baja larga duración',
        motivoCobertura: 'Externa',
        canalReclutamiento: 'Canales institucionales',
        estadoProceso: 'Abierta',
        prioridad: 'Media',
        responsableSeleccion: 'Dña. María José Consolación',
        totalCandidatos: 0,
        plazas: 1,
        publicada: true,
        fechaLimite: '',
        observaciones: '',
        candidateIds: [],
      });
      setIsCustomAsignatura(false);
      setCustomAsignaturaText('');
    }
  }, [vacancyToEdit, nextRegistrationNumber, isOpen]);

  if (!isOpen) return null;

  const handleColegioChange = (cod: string) => {
    const col = schools.find((c) => c.codigo === cod);
    setFormData({
      ...formData,
      codigoColegio: cod,
      nombreColegio: col ? `${col.nombre} (${col.ciudad})` : cod,
    });
  };

  const handleEtapaChange = (newEtapa: VacancyEtapa) => {
    setFormData({
      ...formData,
      etapa: newEtapa,
      requiereMasterHabilitacion: newEtapa === 'SEC' || newEtapa === 'BACH',
    });
  };

  const handleAsignaturaChange = (asig: string) => {
    if (asig === '__custom__') {
      setIsCustomAsignatura(true);
      setFormData({ ...formData, nombreAsignatura: customAsignaturaText || 'Otra Asignatura' });
    } else {
      setIsCustomAsignatura(false);
      setFormData({ ...formData, nombreAsignatura: asig });
    }
  };

  const handleCustomAsignaturaInput = (val: string) => {
    setCustomAsignaturaText(val);
    setFormData({ ...formData, nombreAsignatura: val });
  };

  // Helper to test if a candidate is affine to this vacancy
  const isCandidateRelevant = (cand: Candidate, item: VacancyItem) => {
    const haystack = `${cand.name} ${cand.specialty} ${cand.department} ${cand.education} ${(cand.tags || []).join(' ')}`.toLowerCase();
    const subjectWords = (item.nombreAsignatura || '')
      .toLowerCase()
      .split(/[\s,()/-]+/)
      .filter((w) => w.length > 3 && !['otra', 'aplica', 'lengua', 'para'].includes(w));
    const titleWords = (item.puestoVacante || '')
      .toLowerCase()
      .split(/[\s,()/-]+/)
      .filter((w) => w.length > 3 && !['profesor', 'profesora', 'maestro', 'maestra', 'docente', 'puesto'].includes(w));

    if (subjectWords.some((w) => haystack.includes(w))) return true;
    if (titleWords.some((w) => haystack.includes(w))) return true;
    if (item.etapa === 'INF' && (haystack.includes('infantil') || haystack.includes('0-6'))) return true;
    if (item.etapa === 'PRIM' && (haystack.includes('primaria') || haystack.includes('magisterio'))) return true;
    if ((item.etapa === 'SEC' || item.etapa === 'BACH') && (haystack.includes('secundaria') || haystack.includes('bachillerato') || haystack.includes('eso'))) return true;
    if (item.etapa === 'PAS' && (haystack.includes('secretaría') || haystack.includes('administración') || haystack.includes('servicios') || haystack.includes('pas'))) return true;
    return false;
  };

  const assignedCandidateIds = formData.candidateIds || [];
  const assignedCandidates = candidatePool.filter((c) => assignedCandidateIds.includes(c.id));
  const recommendedCandidates = candidatePool.filter((c) => isCandidateRelevant(c, formData));

  const filteredCandidates = candidatePool.filter((cand) => {
    if (candidateSearchQuery.trim()) {
      const q = candidateSearchQuery.toLowerCase();
      const matchName = cand.name.toLowerCase().includes(q);
      const matchSpec = cand.specialty.toLowerCase().includes(q);
      const matchEdu = cand.education.toLowerCase().includes(q);
      const matchDept = cand.department.toLowerCase().includes(q);
      const matchTags = (cand.tags || []).some((t) => t.toLowerCase().includes(q));
      if (!matchName && !matchSpec && !matchEdu && !matchDept && !matchTags) return false;
    }
    if (candidateTabFilter === 'assigned') {
      return assignedCandidateIds.includes(cand.id);
    }
    if (candidateTabFilter === 'recommended') {
      return isCandidateRelevant(cand, formData);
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
    filteredCandidates.forEach((c) => currentSet.add(c.id));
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
    const currentSet = new Set(formData.candidateIds || []);
    recommendedCandidates.forEach((c) => currentSet.add(c.id));
    const next = Array.from(currentSet);
    setFormData({
      ...formData,
      candidateIds: next,
      totalCandidatos: next.length,
    });
  };

  const handleSubmit = (e: React.FormEvent, publishImmediately = false) => {
    e.preventDefault();
    if (!formData.puestoVacante.trim()) {
      setValidationError('Por favor, indique la denominación del Puesto Vacante a cubrir.');
      return;
    }
    setValidationError(null);
    onSave(
      {
        ...formData,
        candidateIds: formData.candidateIds || [],
        totalCandidatos: formData.candidateIds ? formData.candidateIds.length : formData.totalCandidatos,
        publicada: publishImmediately ? true : formData.publicada,
      },
      publishImmediately
    );
    onClose();
  };

  const handleExportFicha = () => {
    const candidateNames = assignedCandidates.map((c) => c.name).join(', ');
    const count = assignedCandidates.length;
    setExportNotice(
      `Ficha técnica ${formData.numRegistro} generada. Asignados ${count} candidato(s): ${candidateNames || 'Sin asignar'}. Lista para descargar en PDF.`
    );
    setTimeout(() => setExportNotice(null), 5000);
  };

  const currentStatusConfig = VACANCY_STATUS_CONFIG[formData.estadoProceso] || VACANCY_STATUS_CONFIG['Abierta'];
  const currentPriorityConfig = PRIORIDADES_CONFIG[formData.prioridad] || PRIORIDADES_CONFIG['Normal'];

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

  // Quick 5 states required by brief + full 10
  const coreStates: { id: VacancyStatus; label: string; color: string }[] = [
    { id: 'Abierta', label: 'Abierta', color: 'bg-emerald-500 text-white' },
    { id: 'En proceso', label: 'En Selección', color: 'bg-blue-600 text-white' },
    { id: 'Entrevista', label: 'Entrevista', color: 'bg-orange-500 text-white' },
    { id: 'Finalista', label: 'Pausada / Finalista', color: 'bg-amber-500 text-white' },
    { id: 'Cerrada', label: 'Cubierta', color: 'bg-purple-600 text-white' },
    { id: 'Descartada', label: 'Cancelada', color: 'bg-neutral-500 text-white' },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-neutral-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-4xl w-full my-6 shadow-2xl border-2 border-neutral-200 animate-in fade-in zoom-in-95 duration-200 max-h-[92vh] flex flex-col overflow-hidden">
        {/* Modal Header: Luminous Theme Header (No dull black) */}
        <div className="px-6 py-5 bg-gradient-to-r from-blue-700 via-indigo-600 to-sky-600 text-white flex items-center justify-between shrink-0 shadow-sm">
          <div className="flex items-center gap-3.5">
            <div className="w-13 h-13 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center border border-white/30 text-white shadow-xs">
              <Briefcase className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-black uppercase tracking-wider text-amber-300 bg-black/25 px-2.5 py-0.5 rounded-full border border-white/20">
                  {vacancyToEdit ? 'EDICIÓN DE CONVOCATORIA' : 'NUEVA VACANTE DE CLAUSTRO'}
                </span>
                <span className="text-xs font-mono font-bold text-white/90 bg-white/15 px-2 py-0.5 rounded-lg border border-white/25">
                  {formData.numRegistro}
                </span>
                <span className="text-xs font-bold text-emerald-200 bg-emerald-900/40 px-2 py-0.5 rounded-lg border border-emerald-400/30">
                  Prioridad: {formData.prioridad}
                </span>
              </div>
              <h3 className="text-xl sm:text-2xl font-black text-white mt-1">
                {vacancyToEdit ? `Modificar: ${vacancyToEdit.puestoVacante}` : 'Registro de Convocatoria Docente / PAS'}
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleExportFicha}
              className="hidden sm:flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition-colors border border-white/25 cursor-pointer"
              title="Descargar Ficha en PDF"
            >
              <Download className="w-4 h-4" />
              <span>Exportar Ficha</span>
            </button>
            <button
              onClick={onClose}
              className="p-2.5 text-white/80 hover:text-white rounded-xl hover:bg-white/15 transition-colors cursor-pointer"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        {exportNotice && (
          <div className="bg-emerald-100 text-emerald-950 px-6 py-2.5 text-xs font-bold flex items-center justify-between border-b border-emerald-300">
            <span>{exportNotice}</span>
            <CheckCircle className="w-4 h-4 text-emerald-700" />
          </div>
        )}

        {validationError && (
          <div className="bg-rose-100 text-rose-950 px-6 py-2.5 text-xs font-bold flex items-center justify-between border-b border-rose-300">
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
                  Nº de registro oficial, fecha de alta, colegio de destino y denominación del puesto.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
              {/* Nº de Registro (Campo deshabilitado / lectura) */}
              <div className="md:col-span-3">
                <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2">
                  Nº de Registro
                </label>
                <input
                  type="text"
                  disabled
                  value={formData.numRegistro}
                  className="w-full px-4 py-3 text-sm font-mono font-black rounded-2xl border-2 border-neutral-300 bg-neutral-200/80 text-neutral-600 cursor-not-allowed"
                />
                <p className="text-[11px] text-neutral-500 font-medium mt-1">
                  Generado automáticamente por el sistema.
                </p>
              </div>

              {/* Fecha de Registro (Datepicker) */}
              <div className="md:col-span-3">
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
                  Fecha oficial de alta (por defecto actual).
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
                    value={formData.codigoColegio}
                    onChange={(e) => handleColegioChange(e.target.value)}
                    className="w-full px-4 py-3 text-sm font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 bg-white text-neutral-950 shadow-2xs"
                  >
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
                  Código oficial en Ajustes: <span className="font-mono font-bold text-blue-700">{formData.codigoColegio}</span> · Centro de adscripción del puesto.
                </p>
              </div>

              {/* Puesto Vacante (Campo de texto libre) */}
              <div className="md:col-span-12">
                <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2">
                  Puesto Vacante (Texto libre) *
                </label>
                <input
                  type="text"
                  required
                  value={formData.puestoVacante}
                  onChange={(e) => setFormData({ ...formData, puestoVacante: e.target.value })}
                  placeholder="Ej. Profesor/a de Matemáticas, Tutor Educación Primaria, Especialista en Francés..."
                  className="w-full px-4 py-3.5 text-base font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 bg-white text-neutral-950 shadow-2xs placeholder:text-neutral-400"
                />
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
                  value={formData.etapa}
                  onChange={(e) => handleEtapaChange(e.target.value as VacancyEtapa)}
                  className="w-full px-4 py-3 text-base font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-emerald-600 bg-white text-neutral-950 shadow-2xs"
                >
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
                    value={formData.subcategoriaPas || 'Administración / Secretaría'}
                    onChange={(e) => setFormData({ ...formData, subcategoriaPas: e.target.value })}
                    className="w-full px-4 py-3 text-base font-bold rounded-2xl border-2 border-teal-300 focus:outline-none focus:border-teal-600 bg-white text-teal-950 shadow-2xs"
                  >
                    {SUBCATEGORIAS_PAS.map((pas) => (
                      <option key={pas} value={pas}>
                        {pas}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                /* Nombre de Asignatura: Select con opción de añadir texto (* Gestionado desde Ajustes) */
                <div className="md:col-span-6">
                  <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2 flex items-center justify-between">
                    <span>Nombre de Asignatura *</span>
                    <span className="text-[10px] text-neutral-500 font-medium">
                      * Gestionado desde Ajustes
                    </span>
                  </label>
                  {!isCustomAsignatura ? (
                    <div className="space-y-1.5">
                      <select
                        value={formData.nombreAsignatura}
                        onChange={(e) => handleAsignaturaChange(e.target.value)}
                        className="w-full px-4 py-3 text-sm font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-emerald-600 bg-white text-neutral-950 shadow-2xs"
                      >
                        {ASIGNATURAS_CATALOGO.map((asig) => (
                          <option key={asig} value={asig}>
                            {asig}
                          </option>
                        ))}
                        <option value="__custom__">➕ Añadir texto / Asignatura personalizada...</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => setIsCustomAsignatura(true)}
                        className="text-xs font-bold text-emerald-700 hover:text-emerald-900 underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Escribir nombre personalizado de asignatura</span>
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
                            setFormData({ ...formData, nombreAsignatura: ASIGNATURAS_CATALOGO[0] });
                          }}
                          className="px-3 py-3 rounded-2xl border-2 border-neutral-300 text-neutral-700 hover:bg-neutral-100 text-xs font-bold shrink-0 cursor-pointer"
                        >
                          Catálogo
                        </button>
                      </div>
                      <p className="text-[11px] text-neutral-500 font-medium">
                        Asignatura libre agregada a esta convocatoria.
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
                  Motivo de la Vacante *
                </label>
                <select
                  value={formData.motivoVacante}
                  onChange={(e) => setFormData({ ...formData, motivoVacante: e.target.value })}
                  className="w-full px-4 py-3 text-sm font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-amber-500 bg-white text-neutral-950 shadow-2xs"
                >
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
                  Motivo de Cobertura *
                </label>
                <select
                  value={formData.motivoCobertura}
                  onChange={(e) => setFormData({ ...formData, motivoCobertura: e.target.value })}
                  className="w-full px-4 py-3 text-sm font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-amber-500 bg-white text-neutral-950 shadow-2xs"
                >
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
                  Canal de Reclutamiento *
                </label>
                <select
                  value={formData.canalReclutamiento}
                  onChange={(e) => setFormData({ ...formData, canalReclutamiento: e.target.value })}
                  className="w-full px-4 py-3 text-sm font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-amber-500 bg-white text-neutral-950 shadow-2xs"
                >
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

              {/* Asignar Responsable de Selección (Selector de reclutador/a del equipo) */}
              <div className="md:col-span-6">
                <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5 text-purple-600" />
                  <span>Asignar Responsable de Selección *</span>
                </label>
                <select
                  value={formData.responsableSeleccion}
                  onChange={(e) => setFormData({ ...formData, responsableSeleccion: e.target.value })}
                  className="w-full px-4 py-3 text-sm font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-purple-600 bg-white text-neutral-950 shadow-2xs"
                >
                  {RESPONSABLES_SELECCION.map((resp) => (
                    <option key={resp.id} value={resp.nombre}>
                      {resp.nombre} — ({resp.cargo})
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-neutral-500 font-medium mt-1">
                  Persona a cargo de tribunales y entrevistas pedagógicas.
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
                    {recommendedCandidates.length > 0 && (
                      <button
                        type="button"
                        onClick={handleAssignRecommended}
                        className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                        title="Asignar candidatos cuya especialidad encaja con esta vacante"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                        <span>Asignar recomendados ({recommendedCandidates.length})</span>
                      </button>
                    )}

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
                          onViewLinkedCandidates(formData);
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
                        Utiliza el selector inferior para marcar los candidatos de la plataforma que postulan a este puesto.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {assignedCandidates.map((cand) => (
                        <div
                          key={cand.id}
                          className="p-3 rounded-2xl bg-purple-50/60 border border-purple-200 flex items-center justify-between gap-2.5 group hover:border-purple-400 transition-all shadow-2xs"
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
                              <div className="flex items-center gap-1.5 text-[10px] text-neutral-500 mt-0.5">
                                <span className="font-mono font-bold text-blue-700 bg-white px-1.5 py-0.2 rounded border border-blue-200">
                                  {cand.rating} ★
                                </span>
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
                      ))}
                    </div>
                  )}
                </div>

                {/* Bloque 2: Selector Desplegable de Candidatos Disponibles */}
                {isCandidateCatalogExpanded && (
                  <div className="pt-3 border-t border-neutral-100 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      {/* Buscador de candidatos */}
                      <div className="relative flex-1">
                        <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={candidateSearchQuery}
                          onChange={(e) => setCandidateSearchQuery(e.target.value)}
                          placeholder="Buscar por nombre, titulación, especialidad o etiqueta..."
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
                          onClick={() => setCandidateTabFilter('all')}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                            candidateTabFilter === 'all'
                              ? 'bg-neutral-900 text-white shadow-2xs'
                              : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
                          }`}
                        >
                          Todos ({candidatePool.length})
                        </button>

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
                          <span>Afines ({recommendedCandidates.length})</span>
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
                      </div>
                    </div>

                    {/* Acciones de selección múltiple rápida */}
                    <div className="flex items-center justify-between text-xs text-neutral-500">
                      <span>Mostrando {filteredCandidates.length} candidatos</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleAssignAllFiltered}
                          className="font-bold text-purple-700 hover:underline cursor-pointer"
                        >
                          Marcar todos los mostrados
                        </button>
                      </div>
                    </div>

                    {/* Lista con scroll de candidatos seleccionables */}
                    <div className="max-h-64 overflow-y-auto divide-y divide-neutral-100 rounded-2xl border border-neutral-200 bg-white">
                      {filteredCandidates.length === 0 ? (
                        <div className="p-6 text-center text-neutral-400">
                          <Users className="w-8 h-8 mx-auto mb-1.5 opacity-50" />
                          <p className="text-xs font-bold text-neutral-600">No se encontraron candidatos con ese criterio</p>
                        </div>
                      ) : (
                        filteredCandidates.map((cand) => {
                          const isAssigned = assignedCandidateIds.includes(cand.id);
                          const isRelevant = isCandidateRelevant(cand, formData);

                          return (
                            <div
                              key={cand.id}
                              onClick={() => handleToggleCandidate(cand.id)}
                              className={`p-3 flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                                isAssigned
                                  ? 'bg-purple-50/70 hover:bg-purple-100/60'
                                  : 'hover:bg-neutral-50'
                              }`}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                {/* Checkbox interactivo */}
                                <div
                                  className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all shrink-0 ${
                                    isAssigned
                                      ? 'border-purple-600 bg-purple-600 text-white'
                                      : 'border-neutral-300 bg-white group-hover:border-purple-400'
                                  }`}
                                >
                                  {isAssigned && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                                </div>

                                {/* Avatar */}
                                <div className="w-8 h-8 rounded-full bg-neutral-200 text-neutral-800 font-black text-xs flex items-center justify-center shrink-0">
                                  {cand.name.split(' ').map((n) => n[0]).slice(0, 2).join('')}
                                </div>

                                {/* Información del candidato */}
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <h5 className="font-bold text-xs text-neutral-950">
                                      {cand.name}
                                    </h5>
                                    {isRelevant && (
                                      <span className="text-[10px] font-black text-amber-800 bg-amber-100 px-2 py-0.2 rounded-md border border-amber-300 flex items-center gap-1">
                                        <Sparkles className="w-2.5 h-2.5" />
                                        <span>Especialidad afín</span>
                                      </span>
                                    )}
                                    <span className="text-[10px] font-mono font-bold text-blue-700 bg-blue-50 px-1.5 py-0.2 rounded">
                                      {cand.rating} ★
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-neutral-600 truncate mt-0.5">
                                    {cand.specialty} · <span className="text-neutral-500">{cand.education}</span>
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                <span className="hidden sm:inline-block text-[11px] text-neutral-500 font-medium">
                                  {cand.experienceYears} años exp.
                                </span>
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
            <span>Descargar Ficha Técnica (.PDF)</span>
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
    </div>
  );
};
