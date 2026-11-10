import React, { useState, useEffect } from 'react';
import {
  Star,
  Award,
  Calendar,
  FileSpreadsheet,
  Download,
  CheckCircle,
  Building,
  Sparkles,
  BarChart3,
  Users,
  Plus,
  X,
  ShieldCheck,
  Printer,
  Sliders,
  GraduationCap,
  Briefcase,
  FileText,
  RotateCcw,
  Check,
  AlertTriangle,
  Info,
  Edit3
} from 'lucide-react';
import {
  ValoracionInfo,
  ThemeConfig,
  CandidateDetailed,
  TipoPuestoCV,
  CriterioBaremacion,
  PrioridadCriterio
} from '../../types';
import { COLEGIOS_CONSOLACION } from '../../data/candidateDetailsMock';
import {
  getDefaultDocenteCriteria,
  getDefaultPasCriteria,
  calculateAutomaticValuation,
  buildValoracionAutomatica,
  PRIORITY_LABELS,
  PRIORITY_WEIGHTS
} from '../../utils/candidateScoring';
import { ValoracionPrintModal } from './ValoracionPrintModal';

interface TabValoracionProps {
  valoracion: ValoracionInfo;
  onChange: (updated: ValoracionInfo) => void;
  theme: ThemeConfig;
  candidate?: CandidateDetailed;
  onOpenPrintModal?: (section?: any) => void;
}

export const TabValoracion: React.FC<TabValoracionProps> = ({
  valoracion,
  onChange,
  theme,
  candidate,
  onOpenPrintModal,
}) => {
  // Main view toggle: 'entrevista' (Valoraciones / Informes / Entrevistas) vs 'baremo-auto' (Valoración Automática)
  const [activeTabMode, setActiveTabMode] = useState<'entrevista' | 'baremo-auto'>('entrevista');

  // State for Option 2: Automatic Valuation
  const [tipoPuesto, setTipoPuesto] = useState<TipoPuestoCV>(() => {
    return valoracion.valoracionAutomatica?.tipoPuesto || 'docente';
  });

  const [criteriosDocente, setCriteriosDocente] = useState<CriterioBaremacion[]>(() => {
    return (
      valoracion.valoracionAutomatica?.criteriosDocente ||
      getDefaultDocenteCriteria(candidate)
    );
  });

  const [criteriosPas, setCriteriosPas] = useState<CriterioBaremacion[]>(() => {
    return (
      valoracion.valoracionAutomatica?.criteriosPas ||
      getDefaultPasCriteria(candidate)
    );
  });

  // Print modal state
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [printModalMode, setPrintModalMode] = useState<'entrevista' | 'baremo-auto'>('entrevista');

  // New Interviewer input
  const [newInterviewer, setNewInterviewer] = useState('');
  const [downloadSuccess, setDownloadSuccess] = useState<string | null>(null);

  // Professional evaluator modal
  const [isAddEvalOpen, setIsAddEvalOpen] = useState(false);
  const [newEvalNombre, setNewEvalNombre] = useState('');
  const [newEvalRol, setNewEvalRol] = useState('Director Pedagógico / Tribunal');
  const [newEvalDictamen, setNewEvalDictamen] = useState<'Apto' | 'No apto' | 'Finalista' | 'Contratado'>('Apto');
  const [newEvalNotas, setNewEvalNotas] = useState('');
  const [newEvalComps, setNewEvalComps] = useState({
    trabajoEquipo: 5,
    comunicacion: 5,
    organizacion: 5,
    orientacionAprendizaje: 5,
    responsabilidad: 5,
    gestionAula: 5,
    compromisoProyecto: 5,
  });

  useEffect(() => {
    if (candidate && !valoracion.valoracionAutomatica) {
      const auto = buildValoracionAutomatica(candidate, tipoPuesto);
      setCriteriosDocente(auto.criteriosDocente);
      setCriteriosPas(auto.criteriosPas);
    }
  }, [candidate?.id]);

  const currentCriteria = tipoPuesto === 'docente' ? criteriosDocente : criteriosPas;
  const autoCalculations = calculateAutomaticValuation(tipoPuesto, currentCriteria);

  // Competency list for Option 1
  const competenciesList: { key: keyof ValoracionInfo['competencias']; label: string; desc: string }[] = [
    { key: 'trabajoEquipo', label: 'Trabajo en equipo y colaboración', desc: 'Coordinación docente, departamentos y claustro' },
    { key: 'comunicacion', label: 'Comunicación y capacidad de relación', desc: 'Empatía con familias, alumnado y compañeros' },
    { key: 'organizacion', label: 'Organización y planificación', desc: 'Programaciones didácticas, tiempos y evaluación LOMLOE' },
    { key: 'orientacionAprendizaje', label: 'Orientación y aprendizaje', desc: 'Atención a la diversidad, altas capacidades y refuerzo' },
    { key: 'responsabilidad', label: 'Responsabilidad, autonomía y adaptación', desc: 'Proactividad, compromiso y resolución de contingencias' },
    { key: 'gestionAula', label: 'Gestión positiva del aula y la convivencia', desc: 'Clima emocional, disciplina positiva y mediación' },
    { key: 'compromisoProyecto', label: 'Compromiso con el proyecto educativo', desc: 'Identificación con el carácter propio y carisma Consolación' },
  ];

  const handleRateCompetency = (key: keyof ValoracionInfo['competencias'], rating: number) => {
    const updatedCompetencias = {
      ...valoracion.competencias,
      [key]: rating,
    };
    const values = Object.values(updatedCompetencias);
    const avg = values.reduce((a, b) => a + b, 0) / values.length;
    const baremoFinal = parseFloat((avg * 2).toFixed(1));

    onChange({
      ...valoracion,
      competencias: updatedCompetencias,
      reportes: {
        ...valoracion.reportes,
        baremoCalculado: baremoFinal,
      },
    });
  };

  const handleAddInterviewer = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && newInterviewer.trim()) {
      e.preventDefault();
      onChange({
        ...valoracion,
        entrevista: {
          ...valoracion.entrevista,
          entrevistadores: [...valoracion.entrevista.entrevistadores, newInterviewer.trim()],
        },
      });
      setNewInterviewer('');
    }
  };

  const handleRemoveInterviewer = (index: number) => {
    const updated = valoracion.entrevista.entrevistadores.filter((_, i) => i !== index);
    onChange({
      ...valoracion,
      entrevista: {
        ...valoracion.entrevista,
        entrevistadores: updated,
      },
    });
  };

  const handleSaveNewEvaluator = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEvalNombre.trim()) return;

    const values = Object.values(newEvalComps);
    const avg = values.reduce((a, b) => a + b, 0) / values.length;
    const mediaFinal = parseFloat((avg * 2).toFixed(1));

    const newEvalItem = {
      id: `eval-${Date.now()}`,
      nombre: newEvalNombre.trim(),
      rol: newEvalRol,
      fecha: new Date().toISOString().split('T')[0],
      puntuacionMedia: mediaFinal,
      dictamen: newEvalDictamen,
      notas: newEvalNotas.trim() || 'Evaluación registrada en el expediente.',
      competencias: { ...newEvalComps },
    };

    const currentEvals = valoracion.evaluadoresProfesionales || [];
    onChange({
      ...valoracion,
      evaluadoresProfesionales: [...currentEvals, newEvalItem],
    });

    setNewEvalNombre('');
    setNewEvalNotas('');
    setIsAddEvalOpen(false);
  };

  const handleRemoveEvaluator = (evalId: string) => {
    const currentEvals = valoracion.evaluadoresProfesionales || [];
    onChange({
      ...valoracion,
      evaluadoresProfesionales: currentEvals.filter((ev) => ev.id !== evalId),
    });
  };

  const handleUpdateCriteriaPriority = (criterionId: string, newPriority: PrioridadCriterio) => {
    if (tipoPuesto === 'docente') {
      const updated = criteriosDocente.map((c) =>
        c.id === criterionId ? { ...c, prioridad: newPriority } : c
      );
      setCriteriosDocente(updated);
      saveAutoValuation(tipoPuesto, updated, criteriosPas);
    } else {
      const updated = criteriosPas.map((c) =>
        c.id === criterionId ? { ...c, prioridad: newPriority } : c
      );
      setCriteriosPas(updated);
      saveAutoValuation(tipoPuesto, criteriosDocente, updated);
    }
  };

  const handleUpdateCriteriaScore = (criterionId: string, newScore: number) => {
    const clamped = Math.max(0, Math.min(10, newScore));
    if (tipoPuesto === 'docente') {
      const updated = criteriosDocente.map((c) =>
        c.id === criterionId ? { ...c, puntuacionObtenida: clamped, cumpleRequisito: clamped >= 5 } : c
      );
      setCriteriosDocente(updated);
      saveAutoValuation(tipoPuesto, updated, criteriosPas);
    } else {
      const updated = criteriosPas.map((c) =>
        c.id === criterionId ? { ...c, puntuacionObtenida: clamped, cumpleRequisito: clamped >= 5 } : c
      );
      setCriteriosPas(updated);
      saveAutoValuation(tipoPuesto, criteriosDocente, updated);
    }
  };

  const saveAutoValuation = (
    puesto: TipoPuestoCV,
    docList: CriterioBaremacion[],
    pasList: CriterioBaremacion[]
  ) => {
    const active = puesto === 'docente' ? docList : pasList;
    const calc = calculateAutomaticValuation(puesto, active);

    onChange({
      ...valoracion,
      valoracionAutomatica: {
        tipoPuesto: puesto,
        fechaCalculo: new Date().toLocaleDateString('es-ES'),
        puntuacionGlobal: calc.puntuacionGlobal,
        porcentajeAfinidad: calc.porcentajeAfinidad,
        nivelIdoneidad: calc.nivelIdoneidad,
        resumenEstadistico: calc.resumenEstadistico,
        puntosFuertes: calc.puntosFuertes,
        aspectosMejora: calc.aspectosMejora,
        criteriosDocente: docList,
        criteriosPas: pasList,
      },
    });
  };

  const handleSwitchTipoPuesto = (nuevoPuesto: TipoPuestoCV) => {
    setTipoPuesto(nuevoPuesto);
    saveAutoValuation(nuevoPuesto, criteriosDocente, criteriosPas);
  };

  const openPrintModalForMode = (m: 'entrevista' | 'baremo-auto') => {
    setPrintModalMode(m);
    setIsPrintModalOpen(true);
  };

  return (
    <div className="space-y-8">
      
      {/* HEADER PRINCIPAL Y SELECTOR DE LAS 2 OPCIONES DE VALORACIÓN */}
      <div className="pb-6 border-b border-neutral-200 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-black uppercase tracking-wider text-purple-700 bg-purple-50 px-2.5 py-0.5 rounded-md border border-purple-200">
                PESTAÑA 5 DE 5 · MÓDULO DE VALORACIÓN Y BAREMACIÓN
              </span>
            </div>
            <h3 className="text-xl sm:text-2xl font-black text-neutral-950 mt-1">
              Evaluación y Dictamen del Candidato
            </h3>
            <p className="text-xs sm:text-sm text-neutral-600 font-medium mt-0.5">
              Organizado en dos vías independientes: Valoraciones cualitativas del tribunal e Informes Escritos vs. Baremación Automática de CV.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="px-4 py-2 rounded-2xl bg-amber-50 border-2 border-amber-300 text-xs sm:text-sm font-black text-amber-950 flex items-center gap-2 shadow-xs">
              <Sparkles className="w-4 h-4 text-amber-600" />
              <span>Baremo Actual:</span>
              <span className="font-mono text-base font-black text-neutral-950 tabular-nums">
                {activeTabMode === 'entrevista'
                  ? `${valoracion.reportes.baremoCalculado} / 10`
                  : `${autoCalculations.puntuacionGlobal} / 10`}
              </span>
            </div>
          </div>
        </div>

        {/* SELECTOR CLARO DE LAS 2 OPCIONES */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-1.5 bg-neutral-100 rounded-2xl border border-neutral-200">
          
          <button
            type="button"
            onClick={() => setActiveTabMode('entrevista')}
            className={`flex items-start gap-3.5 p-4 rounded-xl transition-all cursor-pointer text-left ${
              activeTabMode === 'entrevista'
                ? 'bg-white text-neutral-950 shadow-md ring-2 ring-purple-600/30 border border-neutral-200'
                : 'text-neutral-600 hover:text-neutral-900 hover:bg-white/60'
            }`}
          >
            <div className={`p-2.5 rounded-xl shrink-0 ${
              activeTabMode === 'entrevista' ? 'bg-purple-600 text-white shadow-xs' : 'bg-neutral-200 text-neutral-600'
            }`}>
              <Edit3 className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between">
                <span className="text-sm font-black text-neutral-950">
                  1. Valoración, Entrevistas e Informes Escritos
                </span>
                {activeTabMode === 'entrevista' && (
                  <span className="w-2 h-2 rounded-full bg-purple-600 animate-pulse" />
                )}
              </div>
              <p className="text-xs text-neutral-500 font-medium mt-0.5">
                Dictamen del tribunal, nuevas valoraciones de profesionales, estrellas y redacción de informes (RRHH, Tutor, Dirección).
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTabMode('baremo-auto')}
            className={`flex items-start gap-3.5 p-4 rounded-xl transition-all cursor-pointer text-left ${
              activeTabMode === 'baremo-auto'
                ? 'bg-white text-neutral-950 shadow-md ring-2 ring-blue-600/30 border border-neutral-200'
                : 'text-neutral-600 hover:text-neutral-900 hover:bg-white/60'
            }`}
          >
            <div className={`p-2.5 rounded-xl shrink-0 ${
              activeTabMode === 'baremo-auto' ? 'bg-blue-600 text-white shadow-xs' : 'bg-neutral-200 text-neutral-600'
            }`}>
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between">
                <span className="text-sm font-black text-neutral-950">
                  2. Valoración Automática según CV y Datos
                </span>
                {activeTabMode === 'baremo-auto' && (
                  <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
                )}
              </div>
              <p className="text-xs text-neutral-500 font-medium mt-0.5">
                Baremación estadística y objetiva con requisitos configurables para perfil Docente o PAS (Personal de Administración).
              </p>
            </div>
          </button>
        </div>
      </div>

      {downloadSuccess && (
        <div className="p-4 rounded-2xl bg-emerald-50 border-2 border-emerald-300 text-xs sm:text-sm text-emerald-950 flex items-center justify-between font-bold">
          <span>{downloadSuccess}</span>
          <CheckCircle className="w-5 h-5 text-emerald-600" />
        </div>
      )}

      {/* ===================================================================== */}
      {/* OPCIÓN 1: VALORACIONES, NUEVAS EVALUACIONES Y REDACCIÓN DE INFORMES   */}
      {/* ===================================================================== */}
      {activeTabMode === 'entrevista' ? (
        <div className="space-y-8 animate-in fade-in duration-200">
          
          {/* Barra superior con botón directo para imprimir los informes escritos */}
          <div className="p-5 rounded-3xl bg-purple-50/80 border-2 border-purple-200 flex flex-wrap items-center justify-between gap-4 shadow-xs">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-2xl bg-purple-600 text-white shadow-sm">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm sm:text-base font-black text-purple-950">
                  Informes Cualitativos y Dictamen del Tribunal
                </h4>
                <p className="text-xs text-purple-800 font-medium">
                  Escriba y edite los informes oficiales de RRHH, Tutor y Dirección General más abajo.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => openPrintModalForMode('entrevista')}
              className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-purple-700 hover:bg-purple-800 text-white text-xs sm:text-sm font-black shadow-md transition-all active:scale-98 cursor-pointer"
            >
              <Printer className="w-4 h-4 text-amber-300" />
              <span>Imprimir Informe de Entrevista e Informes Escritos</span>
            </button>
          </div>

          {/* 1. Datos de la Entrevista y Resultado */}
          <div className="p-6 sm:p-7 rounded-3xl bg-blue-50/40 border-2 border-blue-200">
            <div className="flex items-center gap-3 pb-4 mb-5 border-b border-blue-200">
              <div className="p-2.5 rounded-2xl bg-blue-600 text-white shadow-sm">
                <Calendar className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-base font-black text-blue-950">
                  1. Convocatoria y Dictamen de la Entrevista
                </h4>
                <p className="text-xs font-semibold text-blue-800">
                  Fecha de la entrevista, comisión evaluadora y estado del candidato.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div>
                <label className="block text-xs sm:text-sm font-black text-neutral-800 uppercase tracking-wider mb-2">
                  Fecha de la entrevista *
                </label>
                <input
                  type="date"
                  value={valoracion.entrevista.fecha}
                  onChange={(e) =>
                    onChange({
                      ...valoracion,
                      entrevista: { ...valoracion.entrevista, fecha: e.target.value },
                    })
                  }
                  className="w-full px-4 py-3 text-sm sm:text-base font-mono font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 bg-white text-neutral-950"
                />
              </div>

              <div>
                <label className="block text-xs sm:text-sm font-black text-neutral-800 uppercase tracking-wider mb-2">
                  Dictamen / Resultado de Entrevista *
                </label>
                <select
                  value={valoracion.entrevista.resultado}
                  onChange={(e) =>
                    onChange({
                      ...valoracion,
                      entrevista: {
                        ...valoracion.entrevista,
                        resultado: e.target.value as any,
                      },
                    })
                  }
                  className="w-full px-4 py-3 text-sm sm:text-base font-black rounded-2xl border-2 border-blue-300 focus:outline-none focus:border-blue-600 bg-white text-neutral-950 shadow-xs cursor-pointer"
                >
                  <option value="En Proceso">En Proceso</option>
                  <option value="Entrevistado">Entrevistado</option>
                  <option value="Apto">Apto (Cumple perfil docente)</option>
                  <option value="Finalista">Finalista (Pasa a claustro directivo)</option>
                  <option value="Contratado">Contratado / Incorporación formal</option>
                  <option value="No apto">No apto</option>
                  <option value="Descartado">Descartado</option>
                </select>
              </div>

              <div>
                <label className="block text-xs sm:text-sm font-black text-neutral-800 uppercase tracking-wider mb-2">
                  Miembros del Tribunal (Pulsa Enter)
                </label>
                <div className="flex flex-wrap gap-2 p-2.5 rounded-2xl border-2 border-neutral-200 bg-white min-h-[50px] items-center">
                  {valoracion.entrevista.entrevistadores.map((entrevistador, i) => (
                    <span
                      key={i}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold bg-blue-100 text-blue-900 border border-blue-200"
                    >
                      <span className="truncate max-w-[140px]">{entrevistador}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveInterviewer(i)}
                        className="text-blue-500 hover:text-blue-900 font-black text-sm"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                  <input
                    type="text"
                    value={newInterviewer}
                    onChange={(e) => setNewInterviewer(e.target.value)}
                    onKeyDown={handleAddInterviewer}
                    placeholder="Añadir miembro..."
                    className="text-xs sm:text-sm font-medium bg-transparent focus:outline-none flex-1 min-w-[110px] px-2"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* 2. NUEVAS VALORACIONES O EVALUACIONES INDEPENDIENTES SOBRE EL CANDIDATO */}
          <div className="p-6 sm:p-7 rounded-3xl bg-indigo-50/40 border-2 border-indigo-200 space-y-6">
            <div className="flex flex-wrap items-center justify-between pb-4 border-b border-indigo-200 gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-indigo-600 text-white shadow-sm">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-base font-black text-indigo-950">
                    2. Nuevas Valoraciones u Opiniones de Profesionales del Tribunal
                  </h4>
                  <p className="text-xs font-semibold text-indigo-800">
                    Añada nuevas evaluaciones independientes sobre el candidato (Director, Orientador, Coordinador).
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsAddEvalOpen(true)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black shadow-md transition-all active:scale-98 cursor-pointer"
              >
                <Plus className="w-4 h-4 text-amber-300" />
                <span>+ Añadir Nueva Valoración</span>
              </button>
            </div>

            {/* List of evaluator cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {(valoracion.evaluadoresProfesionales || []).map((ev) => (
                <div key={ev.id} className="bg-white p-5 rounded-2xl border-2 border-indigo-100 shadow-2xs flex flex-col justify-between space-y-4">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h5 className="font-black text-sm text-neutral-950">{ev.nombre}</h5>
                        <span className="text-[11px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200 inline-block mt-1">
                          {ev.rol}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveEvaluator(ev.id)}
                        className="text-neutral-400 hover:text-rose-600 text-xs font-bold p-1 rounded hover:bg-neutral-100 cursor-pointer"
                        title="Eliminar esta evaluación"
                      >
                        ✕
                      </button>
                    </div>

                    <div className="mt-3 text-xs text-neutral-600 italic">
                      "{ev.notas}"
                    </div>
                  </div>

                  <div className="pt-3 border-t border-neutral-100 flex items-center justify-between text-xs">
                    <div>
                      <span className="text-neutral-500 font-semibold block text-[10px]">Dictamen:</span>
                      <span className="font-black text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded">
                        {ev.dictamen}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-neutral-500 font-semibold block text-[10px]">Puntuación:</span>
                      <strong className="font-mono text-sm font-black text-indigo-900">{ev.puntuacionMedia} / 10</strong>
                    </div>
                  </div>
                </div>
              ))}

              {(!valoracion.evaluadoresProfesionales || valoracion.evaluadoresProfesionales.length === 0) && (
                <div className="col-span-3 text-center py-8 text-neutral-500 text-xs italic bg-white rounded-2xl border border-neutral-200">
                  No hay nuevas valoraciones de profesionales registradas todavía. Pulse "+ Añadir Nueva Valoración" para incorporar la primera.
                </div>
              )}
            </div>
          </div>

          {/* 3. COMPETENCIAS CLAVE (ESTRELLAS 1-5) */}
          <div className="p-6 sm:p-7 rounded-3xl bg-amber-50/40 border-2 border-amber-200">
            <div className="flex flex-wrap items-center justify-between pb-4 mb-5 border-b border-amber-200 gap-3">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-amber-500 text-white shadow-sm">
                  <Award className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-base font-black text-amber-950">
                    3. Rúbrica de 7 Competencias Clave (Estrellas de 1 a 5)
                  </h4>
                  <p className="text-xs font-semibold text-amber-800">
                    Calificación de competencias reflejada en tiempo real en el baremo.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-4 text-xs font-bold text-neutral-700">
                <span className="bg-amber-100 text-amber-900 px-3 py-1 rounded-xl border border-amber-300">
                  Baremo Calculado: <strong className="font-mono text-sm">{valoracion.reportes.baremoCalculado} / 10</strong>
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {competenciesList.map((comp) => {
                const currentScore = valoracion.competencias[comp.key] || 0;
                return (
                  <div
                    key={comp.key}
                    className="p-4 rounded-2xl bg-white border-2 border-amber-100 flex flex-col justify-between gap-3 shadow-2xs"
                  >
                    <div>
                      <p className="text-sm font-black text-neutral-950">
                        {comp.label}
                      </p>
                      <p className="text-xs text-neutral-500 font-medium mt-0.5">
                        {comp.desc}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-neutral-100">
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => handleRateCompetency(comp.key, star)}
                            className="p-1 hover:scale-125 transition-transform cursor-pointer focus:outline-none"
                            title={`${star} estrellas`}
                          >
                            <Star
                              className={`w-6 h-6 ${
                                star <= currentScore
                                  ? 'fill-amber-400 text-amber-500 drop-shadow-xs'
                                  : 'text-neutral-200'
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                      <span className="text-sm font-mono font-black text-neutral-900 tabular-nums">
                        {currentScore} / 5
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 4. REDACCIÓN Y EDICIÓN DE INFORMES ESCRITOS */}
          <div className="p-6 sm:p-7 rounded-3xl bg-purple-50/40 border-2 border-purple-200 space-y-6">
            <div className="flex flex-wrap items-center justify-between pb-4 border-b border-purple-200 gap-3">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-purple-600 text-white shadow-sm">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-base font-black text-purple-950">
                    4. Redacción de Informes Cualitativos Oficiales
                  </h4>
                  <p className="text-xs font-semibold text-purple-800">
                    Escriba o edite libremente los informes institucionales que se incluirán en el documento de impresión.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => openPrintModalForMode('entrevista')}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-black shadow-xs transition-colors cursor-pointer"
              >
                <Printer className="w-4 h-4 text-amber-300" />
                <span>Imprimir Informes Escritos</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Informe RRHH */}
              <div className="space-y-2">
                <label className="block text-xs sm:text-sm font-black text-neutral-900 uppercase tracking-wider">
                  Informe RRHH y Selección *
                </label>
                <textarea
                  rows={5}
                  value={valoracion.reportes.informeRrhh}
                  onChange={(e) =>
                    onChange({
                      ...valoracion,
                      reportes: { ...valoracion.reportes, informeRrhh: e.target.value },
                    })
                  }
                  placeholder="Escriba aquí el dictamen del departamento de recursos humanos..."
                  className="w-full text-xs sm:text-sm font-medium p-3.5 rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-purple-600 bg-white text-neutral-950 shadow-2xs"
                />
                <span className="text-[10px] text-neutral-500 block">Se incluye en el acta oficial de RRHH.</span>
              </div>

              {/* Informe Tutor */}
              <div className="space-y-2">
                <label className="block text-xs sm:text-sm font-black text-neutral-900 uppercase tracking-wider">
                  Informe Tutor / Jefatura de Etapa *
                </label>
                <textarea
                  rows={5}
                  value={valoracion.reportes.informeTutor}
                  onChange={(e) =>
                    onChange({
                      ...valoracion,
                      reportes: { ...valoracion.reportes, informeTutor: e.target.value },
                    })
                  }
                  placeholder="Escriba aquí la valoración pedagógica y de departamento..."
                  className="w-full text-xs sm:text-sm font-medium p-3.5 rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-purple-600 bg-white text-neutral-950 shadow-2xs"
                />
                <span className="text-[10px] text-neutral-500 block">Evaluación de integración en el claustro.</span>
              </div>

              {/* Informe Dirección General */}
              <div className="space-y-2">
                <label className="block text-xs sm:text-sm font-black text-neutral-900 uppercase tracking-wider">
                  Informe Dirección General / Titularidad *
                </label>
                <textarea
                  rows={5}
                  value={valoracion.reportes.informeDireccion}
                  onChange={(e) =>
                    onChange({
                      ...valoracion,
                      reportes: { ...valoracion.reportes, informeDireccion: e.target.value },
                    })
                  }
                  placeholder="Escriba aquí el visto bueno y resolución de la dirección del centro..."
                  className="w-full text-xs sm:text-sm font-medium p-3.5 rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-purple-600 bg-white text-neutral-950 shadow-2xs"
                />
                <span className="text-[10px] text-neutral-500 block">Resolución final de contratación.</span>
              </div>
            </div>
          </div>

        </div>
      ) : (
        /* ===================================================================== */
        /* OPCIÓN 2: VALORACIÓN AUTOMÁTICA SEGÚN DATOS Y CV (ESTADÍSTICA)        */
        /* ===================================================================== */
        <div className="space-y-8 animate-in fade-in duration-200">
          
          {/* Subheader: Selector Docente vs PAS y Botón Imprimir */}
          <div className="p-5 rounded-3xl bg-neutral-900 text-white flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-md">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase text-amber-300 bg-white/10 px-2.5 py-0.5 rounded tracking-wider">
                  BAREMACIÓN ESTADÍSTICA Y PARAMÉTRICA SEGÚN CV
                </span>
              </div>
              <h4 className="text-base sm:text-lg font-black text-white mt-1">
                Valoración Automática por Requisitos y Prioridades
              </h4>
              <p className="text-xs text-neutral-300 font-medium">
                Cálculo automático de idoneidad contrastando la información subida del candidato con los requerimientos del centro.
              </p>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex bg-neutral-800 p-1 rounded-2xl border border-neutral-700 text-xs font-black">
                <button
                  type="button"
                  onClick={() => handleSwitchTipoPuesto('docente')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all cursor-pointer ${
                    tipoPuesto === 'docente'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  <GraduationCap className="w-4 h-4" />
                  <span>CV Docentes</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSwitchTipoPuesto('pas')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all cursor-pointer ${
                    tipoPuesto === 'pas'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  <Briefcase className="w-4 h-4" />
                  <span>CV PAS (Administración)</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => openPrintModalForMode('baremo-auto')}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-neutral-950 text-xs font-black transition-all shadow-xs cursor-pointer active:scale-98"
              >
                <Printer className="w-4 h-4 text-neutral-950" />
                <span>Imprimir Informe Baremación Auto</span>
              </button>
            </div>
          </div>

          {/* Tarjeta de Resumen Estadístico */}
          <div className="p-6 sm:p-7 rounded-3xl bg-gradient-to-br from-blue-900 via-indigo-900 to-slate-900 text-white shadow-lg border-2 border-blue-500/30">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              
              <div className="lg:col-span-4 flex flex-col items-center justify-center p-6 bg-white/10 backdrop-blur-md rounded-2xl border border-white/20 text-center">
                <span className="text-[11px] font-black uppercase tracking-wider text-blue-200">
                  Puntuación Baremada Global
                </span>
                <div className="text-5xl font-black font-mono tracking-tight text-white mt-1 tabular-nums">
                  {autoCalculations.puntuacionGlobal}
                  <span className="text-2xl text-blue-300 font-bold"> / 10</span>
                </div>
                <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 text-xs font-black">
                  <Check className="w-3.5 h-3.5" />
                  <span>{autoCalculations.nivelIdoneidad} ({autoCalculations.porcentajeAfinidad}%)</span>
                </div>
              </div>

              <div className="lg:col-span-8 space-y-4">
                <div>
                  <h4 className="text-base font-black text-white flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-amber-300" />
                    <span>Resumen Estadístico y Afinidad al Puesto</span>
                  </h4>
                  <p className="text-xs sm:text-sm text-blue-100 font-medium leading-relaxed mt-1">
                    {autoCalculations.resumenEstadistico}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/10 text-xs">
                  <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                    <strong className="text-emerald-300 block font-bold text-[11px] uppercase tracking-wider mb-1">
                      ✓ Puntos Fuertes detectados:
                    </strong>
                    <ul className="space-y-1 text-blue-100 text-[11px]">
                      {autoCalculations.puntosFuertes.map((pf, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <span className="text-emerald-400 font-bold">•</span>
                          <span>{pf}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                    <strong className="text-amber-300 block font-bold text-[11px] uppercase tracking-wider mb-1">
                      📋 Aspectos a Verificar:
                    </strong>
                    <ul className="space-y-1 text-blue-100 text-[11px]">
                      {autoCalculations.aspectosMejora.map((am, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <span className="text-amber-400 font-bold">•</span>
                          <span>{am}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

            </div>
          </div>

          {/* Tabla de Criterios Automáticos y Prioridades */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="text-base font-black text-neutral-950 flex items-center gap-2">
                  <Sliders className="w-5 h-5 text-blue-600" />
                  <span>
                    {tipoPuesto === 'docente'
                      ? 'Requisitos y Prioridades para CV Docentes'
                      : 'Requisitos y Prioridades para CV PAS'}
                  </span>
                </h4>
                <p className="text-xs text-neutral-500 font-medium">
                  Modifique la prioridad (indispensable, alta, estándar) o ajuste la puntuación extraída del CV en tiempo real.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (candidate) {
                    if (tipoPuesto === 'docente') setCriteriosDocente(getDefaultDocenteCriteria(candidate));
                    else setCriteriosPas(getDefaultPasCriteria(candidate));
                  }
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-neutral-300 hover:bg-neutral-100 text-xs font-bold text-neutral-700 transition-colors cursor-pointer shadow-2xs"
              >
                <RotateCcw className="w-3.5 h-3.5 text-neutral-500" />
                <span>Restablecer Valores Originales</span>
              </button>
            </div>

            <div className="space-y-4">
              {currentCriteria.map((criterio) => {
                const prioInfo = PRIORITY_LABELS[criterio.prioridad];
                const pct = Math.round((criterio.puntuacionObtenida / criterio.puntuacionMaxima) * 100);

                return (
                  <div
                    key={criterio.id}
                    className="p-5 sm:p-6 rounded-3xl bg-neutral-50/60 border-2 border-neutral-200 hover:border-blue-400 transition-all space-y-4 shadow-2xs"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-neutral-200">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h5 className="text-sm sm:text-base font-black text-neutral-950">
                            {criterio.nombre}
                          </h5>
                          <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md border ${prioInfo.badge}`}>
                            {prioInfo.label}
                          </span>
                        </div>
                        <p className="text-xs text-neutral-500 font-medium mt-0.5">
                          {criterio.descripcion}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
                        <label className="text-[11px] font-bold text-neutral-600">Prioridad:</label>
                        <select
                          value={criterio.prioridad}
                          onChange={(e) =>
                            handleUpdateCriteriaPriority(
                              criterio.id,
                              e.target.value as PrioridadCriterio
                            )
                          }
                          className="text-xs font-black px-3 py-1.5 rounded-xl border-2 border-neutral-300 bg-white text-neutral-900 focus:outline-none focus:border-blue-600 cursor-pointer shadow-2xs"
                        >
                          <option value="indispensable">Indispensable (x1.6)</option>
                          <option value="alta">Prioridad Alta (x1.3)</option>
                          <option value="media">Prioridad Estándar (x1.0)</option>
                          <option value="baja">Prioridad Baja (x0.6)</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
                      <div className="md:col-span-8 p-3.5 rounded-2xl bg-white border border-neutral-200 space-y-1">
                        <div className="flex items-center gap-1.5 text-xs text-blue-900 font-black">
                          <Info className="w-3.5 h-3.5 text-blue-600" />
                          <span>Información del expediente y CV:</span>
                        </div>
                        <p className="text-xs font-bold text-neutral-900">{criterio.fuenteDatos}</p>
                        <p className="text-[11px] text-neutral-500 italic">"{criterio.justificacion}"</p>
                      </div>

                      <div className="md:col-span-4 p-3.5 rounded-2xl bg-white border border-neutral-200 flex flex-col justify-between">
                        <div className="flex items-center justify-between text-xs font-bold mb-1">
                          <span className="text-neutral-600">Puntuación:</span>
                          <span className="font-mono text-sm font-black text-blue-900">
                            {criterio.puntuacionObtenida} / {criterio.puntuacionMaxima} pts
                          </span>
                        </div>

                        <input
                          type="range"
                          min="0"
                          max="10"
                          step="0.5"
                          value={criterio.puntuacionObtenida}
                          onChange={(e) =>
                            handleUpdateCriteriaScore(criterio.id, parseFloat(e.target.value))
                          }
                          className="w-full accent-blue-600 cursor-pointer"
                        />

                        <div className="flex items-center justify-between text-[10px] text-neutral-400 mt-1 font-mono">
                          <span>0 pts</span>
                          <span className="font-bold text-blue-600">{pct}%</span>
                          <span>10 pts</span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

        </div>
      )}

      {/* MODAL PARA AGREGAR NUEVA VALORACIÓN / EVALUADOR */}
      {isAddEvalOpen && (
        <div className="fixed inset-0 z-50 bg-neutral-950/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-8 shadow-2xl border-2 border-neutral-300 space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-neutral-200">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-indigo-600 text-white">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-neutral-950">Añadir Nueva Valoración sobre el Candidato</h3>
                  <p className="text-xs text-neutral-500 font-medium">Registre la opinión y dictamen de un miembro del tribunal</p>
                </div>
              </div>
              <button onClick={() => setIsAddEvalOpen(false)} className="p-2 text-neutral-400 hover:text-neutral-900 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveNewEvaluator} className="space-y-4">
              <div>
                <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-1.5">Nombre del Evaluador / Tribunal *</label>
                <input
                  type="text"
                  required
                  value={newEvalNombre}
                  onChange={(e) => setNewEvalNombre(e.target.value)}
                  placeholder="Ej. Dr. Javier Mínguez"
                  className="w-full px-4 py-2.5 text-xs font-bold rounded-xl border-2 border-neutral-200 focus:border-indigo-600"
                />
              </div>

              <div>
                <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-1.5">Cargo / Rol en el Tribunal *</label>
                <select
                  value={newEvalRol}
                  onChange={(e) => setNewEvalRol(e.target.value)}
                  className="w-full px-4 py-2.5 text-xs font-bold rounded-xl border-2 border-neutral-200 focus:border-indigo-600 bg-white"
                >
                  <option value="Director Pedagógico / Tribunal">Director Pedagógico / Tribunal</option>
                  <option value="Coordinador de Secundaria y Bachillerato">Coordinador de Secundaria y Bachillerato</option>
                  <option value="Orientador Educativo">Orientador Educativo</option>
                  <option value="Jefe de Departamento Didáctico">Jefe de Departamento Didáctico</option>
                  <option value="Director Titular / Gerente">Director Titular / Gerente</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-1.5">Dictamen / Recomendación *</label>
                <select
                  value={newEvalDictamen}
                  onChange={(e) => setNewEvalDictamen(e.target.value as any)}
                  className="w-full px-4 py-2.5 text-xs font-bold rounded-xl border-2 border-neutral-200 focus:border-indigo-600 bg-white text-emerald-800"
                >
                  <option value="Contratado">Contratado / Propuesta Firme</option>
                  <option value="Finalista">Finalista</option>
                  <option value="Apto">Apto</option>
                  <option value="No apto">No apto</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-1.5">Observaciones cualitativas / Notas *</label>
                <textarea
                  rows={3}
                  value={newEvalNotas}
                  onChange={(e) => setNewEvalNotas(e.target.value)}
                  placeholder="Comentarios del profesional evaluador sobre la idoneidad del candidato..."
                  className="w-full text-xs font-medium p-3 rounded-xl border-2 border-neutral-200 focus:border-indigo-600"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-neutral-100">
                <button
                  type="button"
                  onClick={() => setIsAddEvalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-neutral-300 text-neutral-700 text-xs font-bold hover:bg-neutral-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black shadow-md cursor-pointer active:scale-98"
                >
                  Guardar Valoración
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PRINT MODAL */}
      {candidate && (
        <ValoracionPrintModal
          isOpen={isPrintModalOpen}
          onClose={() => setIsPrintModalOpen(false)}
          candidate={candidate}
          mode={printModalMode}
          tipoPuesto={tipoPuesto}
          criterios={currentCriteria}
          puntuacionGlobal={autoCalculations.puntuacionGlobal}
          porcentajeAfinidad={autoCalculations.porcentajeAfinidad}
          nivelIdoneidad={autoCalculations.nivelIdoneidad}
          resumenEstadistico={autoCalculations.resumenEstadistico}
          onSwitchMode={(m) => setPrintModalMode(m)}
        />
      )}

    </div>
  );
};
