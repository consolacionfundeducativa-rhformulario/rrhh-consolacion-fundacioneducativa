import React, { useState, useEffect } from 'react';
import {
  Star,
  Award,
  Calendar,
  Sparkles,
  Users,
  Plus,
  X,
  Printer,
  Sliders,
  GraduationCap,
  Briefcase,
  FileText,
  RotateCcw,
  Check,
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
import {
  getDefaultDocenteCriteria,
  getDefaultPasCriteria,
  calculateAutomaticValuation,
  buildValoracionAutomatica,
  PRIORITY_LABELS
} from '../../utils/candidateScoring';
import { ValoracionPrintModal } from './ValoracionPrintModal';
import { getConfiguredExaminadores } from '../../utils/fundacionStorage';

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
  candidate,
}) => {
  const [activeTabMode, setActiveTabMode] = useState<'entrevista' | 'baremo-auto'>('entrevista');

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

  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [printModalMode, setPrintModalMode] = useState<'entrevista' | 'baremo-auto'>('entrevista');

  const [configuredExaminers, setConfiguredExaminers] = useState<string[]>(() =>
    getConfiguredExaminadores()
  );

  useEffect(() => {
    const syncExaminers = () => setConfiguredExaminers(getConfiguredExaminadores());
    syncExaminers();
    window.addEventListener('dropdowns_settings_changed', syncExaminers);
    window.addEventListener('taxonomies_settings_changed', syncExaminers);
    return () => {
      window.removeEventListener('dropdowns_settings_changed', syncExaminers);
      window.removeEventListener('taxonomies_settings_changed', syncExaminers);
    };
  }, []);

  const [isAddEvalOpen, setIsAddEvalOpen] = useState(false);
  const [newEvalNombre, setNewEvalNombre] = useState('');
  const [newEvalRol, setNewEvalRol] = useState('Director Pedagógico / Tribunal');
  const [newEvalDictamen, setNewEvalDictamen] = useState<
    'Apto' | 'No apto' | 'Finalista' | 'Contratado'
  >('Apto');
  const [newEvalNotas, setNewEvalNotas] = useState('');
  const [newEvalComps] = useState({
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

  const competenciesList: {
    key: keyof ValoracionInfo['competencias'];
    label: string;
    desc: string;
  }[] = [
    {
      key: 'trabajoEquipo',
      label: 'Trabajo en equipo y colaboración',
      desc: 'Coordinación docente, departamentos y claustro',
    },
    {
      key: 'comunicacion',
      label: 'Comunicación y relación',
      desc: 'Trato con familias, alumnado y compañeros',
    },
    {
      key: 'organizacion',
      label: 'Organización y planificación',
      desc: 'Programaciones didácticas, tiempos y evaluación',
    },
    {
      key: 'orientacionAprendizaje',
      label: 'Atención a la diversidad',
      desc: 'Adaptaciones, refuerzo y aprendizaje activo',
    },
    {
      key: 'responsabilidad',
      label: 'Responsabilidad y autonomía',
      desc: 'Iniciativa y resolución de imprevistos',
    },
    {
      key: 'gestionAula',
      label: 'Gestión del aula y convivencia',
      desc: 'Clima del aula y mediación positiva',
    },
    {
      key: 'compromisoProyecto',
      label: 'Compromiso con el proyecto educativo',
      desc: 'Afinidad con el ideario de Colegios Consolación',
    },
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

  const handleSelectInterviewer = (selectedName: string) => {
    const clean = selectedName.trim();
    if (!clean) return;
    if (valoracion.entrevista.entrevistadores.includes(clean)) return;
    onChange({
      ...valoracion,
      entrevista: {
        ...valoracion.entrevista,
        entrevistadores: [...valoracion.entrevista.entrevistadores, clean],
      },
    });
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
        c.id === criterionId
          ? { ...c, puntuacionObtenida: clamped, cumpleRequisito: clamped >= 5 }
          : c
      );
      setCriteriosDocente(updated);
      saveAutoValuation(tipoPuesto, updated, criteriosPas);
    } else {
      const updated = criteriosPas.map((c) =>
        c.id === criterionId
          ? { ...c, puntuacionObtenida: clamped, cumpleRequisito: clamped >= 5 }
          : c
      );
      setCriteriosPas(updated);
      saveAutoValuation(tipoPuesto, criteriosDocente, updated);
    }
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
    <div className="bg-white rounded-2xl border border-neutral-200/90 shadow-2xs p-6 sm:p-8 space-y-8">
      {/* Cabecera y selector de modo */}
      <div className="pb-5 border-b border-neutral-100 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-semibold text-purple-700">
              Paso 5 de 5 · Valoración y baremación
            </span>
            <h3 className="text-xl font-bold text-neutral-950 mt-0.5">
              Evaluación y dictamen del aspirante
            </h3>
            <p className="text-xs sm:text-sm text-neutral-500 mt-0.5">
              Registra entrevistas, competencias e informes o consulta el baremo automático del currículum.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs sm:text-sm font-semibold text-amber-950 inline-flex items-center gap-2 whitespace-nowrap">
              <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
              <span>Baremo:</span>
              <span className="font-mono text-base font-bold text-neutral-950 tabular-nums">
                {activeTabMode === 'entrevista'
                  ? `${valoracion.reportes.baremoCalculado} / 10`
                  : `${autoCalculations.puntuacionGlobal} / 10`}
              </span>
            </div>

            <button
              type="button"
              onClick={() => openPrintModalForMode(activeTabMode)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Printer className="w-4 h-4" />
              <span>Imprimir valoración</span>
            </button>
          </div>
        </div>

        {/* Selector de los 2 modos */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-1.5 bg-neutral-100 rounded-xl border border-neutral-200/80">
          <button
            type="button"
            onClick={() => setActiveTabMode('entrevista')}
            className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all cursor-pointer text-left ${
              activeTabMode === 'entrevista'
                ? 'bg-white text-neutral-950 shadow-xs border border-purple-200'
                : 'text-neutral-600 hover:text-neutral-900 hover:bg-white/60'
            }`}
          >
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                activeTabMode === 'entrevista'
                  ? 'bg-purple-600 text-white'
                  : 'bg-neutral-200 text-neutral-600'
              }`}
            >
              <Edit3 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="text-sm font-bold text-neutral-950 block">
                1. Entrevistas e informes escritos
              </span>
              <span className="text-xs text-neutral-500 block truncate">
                Dictamen, evaluadores, competencias e informes
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTabMode('baremo-auto')}
            className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all cursor-pointer text-left ${
              activeTabMode === 'baremo-auto'
                ? 'bg-white text-neutral-950 shadow-xs border border-brand-200'
                : 'text-neutral-600 hover:text-neutral-900 hover:bg-white/60'
            }`}
          >
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                activeTabMode === 'baremo-auto'
                  ? 'bg-brand-600 text-white'
                  : 'bg-neutral-200 text-neutral-600'
              }`}
            >
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="text-sm font-bold text-neutral-950 block">
                2. Baremación automática del CV
              </span>
              <span className="text-xs text-neutral-500 block truncate">
                Cálculo objetivo por perfil Docente o PAS
              </span>
            </div>
          </button>
        </div>
      </div>

      {/* MODO 1: ENTREVISTAS E INFORMES */}
      {activeTabMode === 'entrevista' ? (
        <div className="space-y-8">
          {/* 1. Convocatoria y dictamen */}
          <div className="space-y-4 pb-6 border-b border-neutral-100">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-brand-50 border border-brand-200 flex items-center justify-center text-brand-700 shrink-0">
                <Calendar className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-base font-bold text-neutral-950">
                  1. Convocatoria y dictamen de la entrevista
                </h4>
                <p className="text-xs text-neutral-500">
                  Fecha de entrevista, resultado y miembros participantes.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Fecha de entrevista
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
                  className="w-full px-3.5 py-2 text-sm font-mono font-semibold rounded-xl border border-neutral-300 focus:outline-none focus:border-brand-600 bg-white text-neutral-950"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Resultado / dictamen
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
                  className="w-full px-3.5 py-2 text-sm font-semibold rounded-xl border border-neutral-300 focus:outline-none focus:border-brand-600 bg-white text-neutral-950 cursor-pointer"
                >
                  <option value="En Proceso">En Proceso</option>
                  <option value="Entrevistado">Entrevistado</option>
                  <option value="Apto">Apto</option>
                  <option value="Finalista">Finalista</option>
                  <option value="Contratado">Contratado</option>
                  <option value="No apto">No apto</option>
                  <option value="Descartado">Descartado</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Miembros del tribunal
                </label>
                <div className="flex flex-wrap gap-1.5 p-2 rounded-xl border border-neutral-300 bg-white min-h-[40px] items-center">
                  {valoracion.entrevista.entrevistadores.map((entrevistador, i) => (
                    <span
                      key={i}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-medium bg-brand-50 text-brand-900 border border-brand-200"
                    >
                      <span className="truncate max-w-[160px]">{entrevistador}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveInterviewer(i)}
                        className="text-brand-600 hover:text-brand-900 font-bold cursor-pointer"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                  <select
                    aria-label="Seleccionar miembro del tribunal"
                    value=""
                    onChange={(e) => {
                      handleSelectInterviewer(e.target.value);
                      e.target.value = '';
                    }}
                    className="text-xs font-semibold bg-transparent focus:outline-none flex-1 min-w-[160px] px-1 text-neutral-700 cursor-pointer"
                  >
                    <option value="">+ Elegir miembro del tribunal...</option>
                    {configuredExaminers
                      .filter((name) => !valoracion.entrevista.entrevistadores.includes(name))
                      .map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* 2. Valoraciones de evaluadores */}
          <div className="space-y-4 pb-6 border-b border-neutral-100">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-700 shrink-0">
                  <Users className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-base font-bold text-neutral-950">
                    2. Evaluaciones individuales del tribunal
                  </h4>
                  <p className="text-xs text-neutral-500">
                    Opiniones independientes de dirección, orientación o coordinación.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsAddEvalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Añadir valoración</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {(valoracion.evaluadoresProfesionales || []).map((ev) => (
                <div
                  key={ev.id}
                  className="p-4 rounded-xl bg-neutral-50/70 border border-neutral-200 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h5 className="font-bold text-sm text-neutral-950">{ev.nombre}</h5>
                        <span className="text-xs text-indigo-700 font-medium block">
                          {ev.rol}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveEvaluator(ev.id)}
                        className="text-neutral-400 hover:text-rose-600 text-xs font-bold p-1 rounded cursor-pointer"
                        title="Eliminar valoración"
                      >
                        ✕
                      </button>
                    </div>
                    <p className="mt-2.5 text-xs text-neutral-600">&ldquo;{ev.notas}&rdquo;</p>
                  </div>

                  <div className="pt-2.5 border-t border-neutral-200/70 flex items-center justify-between text-xs">
                    <span className="font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                      {ev.dictamen}
                    </span>
                    <strong className="font-mono font-bold text-indigo-900 tabular-nums">
                      {ev.puntuacionMedia} / 10
                    </strong>
                  </div>
                </div>
              ))}

              {(!valoracion.evaluadoresProfesionales ||
                valoracion.evaluadoresProfesionales.length === 0) && (
                <div className="col-span-3 text-center py-6 text-neutral-500 text-xs bg-neutral-50 rounded-xl border border-neutral-200">
                  No hay evaluaciones registradas todavía. Pulsa &ldquo;Añadir valoración&rdquo; para incorporar la primera.
                </div>
              )}
            </div>
          </div>

          {/* 3. Competencias clave */}
          <div className="space-y-4 pb-6 border-b border-neutral-100">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700 shrink-0">
                  <Award className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-base font-bold text-neutral-950">
                    3. Competencias clave (1 a 5 estrellas)
                  </h4>
                  <p className="text-xs text-neutral-500">
                    La puntuación media actualiza el baremo automáticamente.
                  </p>
                </div>
              </div>

              <span className="text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-200 px-3 py-1 rounded-lg tabular-nums">
                Baremo medio: <strong>{valoracion.reportes.baremoCalculado} / 10</strong>
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {competenciesList.map((comp) => {
                const currentScore = valoracion.competencias[comp.key] || 0;
                return (
                  <div
                    key={comp.key}
                    className="p-4 rounded-xl bg-neutral-50/70 border border-neutral-200 flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-neutral-950 truncate">
                        {comp.label}
                      </p>
                      <p className="text-xs text-neutral-500 truncate mt-0.5">
                        {comp.desc}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => handleRateCompetency(comp.key, star)}
                            className="p-0.5 hover:scale-110 transition-transform cursor-pointer"
                            title={`${star} estrellas`}
                          >
                            <Star
                              className={`w-5 h-5 ${
                                star <= currentScore
                                  ? 'fill-amber-400 text-amber-500'
                                  : 'text-neutral-300'
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                      <span className="text-xs font-mono font-bold text-neutral-800 w-8 text-right tabular-nums">
                        {currentScore}/5
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 4. Informes escritos */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-purple-50 border border-purple-200 flex items-center justify-center text-purple-700 shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-base font-bold text-neutral-950">
                    4. Informes escritos del expediente
                  </h4>
                  <p className="text-xs text-neutral-500">
                    Observaciones de RRHH, Tutoría de etapa y Dirección General.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => openPrintModalForMode('entrevista')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Printer className="w-4 h-4" />
                <span>Imprimir informes</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                  Informe RRHH y Selección
                </label>
                <textarea
                  rows={4}
                  value={valoracion.reportes.informeRrhh}
                  onChange={(e) =>
                    onChange({
                      ...valoracion,
                      reportes: { ...valoracion.reportes, informeRrhh: e.target.value },
                    })
                  }
                  placeholder="Valoración de Recursos Humanos..."
                  className="w-full text-xs sm:text-sm font-medium p-3 rounded-xl border border-neutral-300 focus:outline-none focus:border-purple-600 bg-white text-neutral-950"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                  Informe Tutor / Jefatura de Etapa
                </label>
                <textarea
                  rows={4}
                  value={valoracion.reportes.informeTutor}
                  onChange={(e) =>
                    onChange({
                      ...valoracion,
                      reportes: { ...valoracion.reportes, informeTutor: e.target.value },
                    })
                  }
                  placeholder="Valoración pedagógica y de departamento..."
                  className="w-full text-xs sm:text-sm font-medium p-3 rounded-xl border border-neutral-300 focus:outline-none focus:border-purple-600 bg-white text-neutral-950"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                  Informe Dirección General
                </label>
                <textarea
                  rows={4}
                  value={valoracion.reportes.informeDireccion}
                  onChange={(e) =>
                    onChange({
                      ...valoracion,
                      reportes: { ...valoracion.reportes, informeDireccion: e.target.value },
                    })
                  }
                  placeholder="Visto bueno y resolución de dirección..."
                  className="w-full text-xs sm:text-sm font-medium p-3 rounded-xl border border-neutral-300 focus:outline-none focus:border-purple-600 bg-white text-neutral-950"
                />
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* MODO 2: BAREMACIÓN AUTOMÁTICA DEL CV */
        <div className="space-y-8">
          {/* Selector Docente / PAS */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-neutral-100">
            <div className="flex items-center gap-2 bg-neutral-100 p-1 rounded-xl border border-neutral-200">
              <button
                type="button"
                onClick={() => handleSwitchTipoPuesto('docente')}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  tipoPuesto === 'docente'
                    ? 'bg-brand-600 text-white shadow-2xs'
                    : 'text-neutral-700 hover:text-neutral-950'
                }`}
              >
                <GraduationCap className="w-4 h-4" />
                <span>Perfil Docente</span>
              </button>

              <button
                type="button"
                onClick={() => handleSwitchTipoPuesto('pas')}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  tipoPuesto === 'pas'
                    ? 'bg-emerald-600 text-white shadow-2xs'
                    : 'text-neutral-700 hover:text-neutral-950'
                }`}
              >
                <Briefcase className="w-4 h-4" />
                <span>Perfil PAS (Administración)</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (candidate) {
                    if (tipoPuesto === 'docente') {
                      const defs = getDefaultDocenteCriteria(candidate);
                      setCriteriosDocente(defs);
                      saveAutoValuation('docente', defs, criteriosPas);
                    } else {
                      const defs = getDefaultPasCriteria(candidate);
                      setCriteriosPas(defs);
                      saveAutoValuation('pas', criteriosDocente, defs);
                    }
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-neutral-200 hover:bg-neutral-100 text-xs font-semibold text-neutral-700 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restablecer valores</span>
              </button>

              <button
                type="button"
                onClick={() => openPrintModalForMode('baremo-auto')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Imprimir baremación</span>
              </button>
            </div>
          </div>

          {/* Resumen de idoneidad (claro y legible) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 p-5 rounded-2xl bg-brand-50/50 border border-brand-200">
            <div className="lg:col-span-4 flex flex-col items-center justify-center p-5 bg-white rounded-xl border border-brand-100 text-center">
              <span className="text-xs font-semibold text-neutral-500">
                Puntuación global estimada
              </span>
              <div className="text-4xl font-bold font-mono text-neutral-950 mt-1 tabular-nums">
                {autoCalculations.puntuacionGlobal}
                <span className="text-lg text-neutral-400 font-semibold"> / 10</span>
              </div>
              <div className="mt-2.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold tabular-nums">
                <Check className="w-3.5 h-3.5" />
                <span>
                  {autoCalculations.nivelIdoneidad} ({autoCalculations.porcentajeAfinidad}%)
                </span>
              </div>
            </div>

            <div className="lg:col-span-8 space-y-3">
              <div>
                <h4 className="text-sm font-bold text-neutral-950">
                  Resumen de afinidad al puesto
                </h4>
                <p className="text-xs sm:text-sm text-neutral-700 leading-relaxed mt-1">
                  {autoCalculations.resumenEstadistico}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-brand-200/60 text-xs">
                <div className="p-3 rounded-xl bg-white border border-brand-100">
                  <strong className="text-emerald-800 block font-semibold mb-1">
                    Puntos fuertes
                  </strong>
                  <ul className="space-y-1 text-neutral-700">
                    {autoCalculations.puntosFuertes.map((pf, i) => (
                      <li key={i}>· {pf}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-3 rounded-xl bg-white border border-brand-100">
                  <strong className="text-amber-800 block font-semibold mb-1">
                    Aspectos a verificar
                  </strong>
                  <ul className="space-y-1 text-neutral-700">
                    {autoCalculations.aspectosMejora.map((am, i) => (
                      <li key={i}>· {am}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>

          {/* Lista de criterios */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-brand-600" />
              <h4 className="text-sm font-bold text-neutral-950">
                {tipoPuesto === 'docente'
                  ? 'Criterios evaluados para perfil Docente'
                  : 'Criterios evaluados para perfil PAS'}
              </h4>
            </div>

            <div className="space-y-3">
              {currentCriteria.map((criterio) => {
                const prioInfo = PRIORITY_LABELS[criterio.prioridad];
                const pct = Math.round(
                  (criterio.puntuacionObtenida / criterio.puntuacionMaxima) * 100
                );

                return (
                  <div
                    key={criterio.id}
                    className="p-4 rounded-xl bg-neutral-50/70 border border-neutral-200 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-neutral-200/70">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h5 className="text-sm font-bold text-neutral-950">
                            {criterio.nombre}
                          </h5>
                          <span
                            className={`text-xs font-semibold px-2 py-0.5 rounded-md border ${prioInfo.badge}`}
                          >
                            {prioInfo.label}
                          </span>
                        </div>
                        <p className="text-xs text-neutral-500 mt-0.5">
                          {criterio.descripcion}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs font-medium text-neutral-600">
                          Prioridad:
                        </span>
                        <select
                          value={criterio.prioridad}
                          onChange={(e) =>
                            handleUpdateCriteriaPriority(
                              criterio.id,
                              e.target.value as PrioridadCriterio
                            )
                          }
                          className="text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-neutral-300 bg-white text-neutral-900 focus:outline-none focus:border-brand-600 cursor-pointer"
                        >
                          <option value="indispensable">Indispensable (x1.6)</option>
                          <option value="alta">Alta (x1.3)</option>
                          <option value="media">Estándar (x1.0)</option>
                          <option value="baja">Baja (x0.6)</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                      <div className="md:col-span-8 text-xs space-y-0.5">
                        <p className="font-semibold text-neutral-900">
                          {criterio.fuenteDatos}
                        </p>
                        <p className="text-neutral-500">{criterio.justificacion}</p>
                      </div>

                      <div className="md:col-span-4 space-y-1">
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span className="text-neutral-600">Puntuación</span>
                          <span className="font-mono text-brand-800 tabular-nums">
                            {criterio.puntuacionObtenida} / {criterio.puntuacionMaxima} ({pct}%)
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
                          className="w-full accent-brand-600 cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* MODAL PARA AGREGAR NUEVA VALORACIÓN */}
      {isAddEvalOpen && (
        <div className="fixed inset-0 z-50 bg-neutral-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-neutral-200 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center">
                  <Users className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-neutral-950">
                    Añadir valoración del tribunal
                  </h3>
                  <p className="text-xs text-neutral-500">
                    Registra el dictamen y observaciones de un evaluador.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAddEvalOpen(false)}
                className="p-1.5 text-neutral-400 hover:text-neutral-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveNewEvaluator} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Nombre del evaluador
                </label>
                <select
                  required
                  value={newEvalNombre}
                  onChange={(e) => setNewEvalNombre(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm font-medium rounded-xl border border-neutral-300 focus:outline-none focus:border-indigo-600 bg-white text-neutral-900 cursor-pointer"
                >
                  <option value="">— Selecciona un miembro del tribunal —</option>
                  {configuredExaminers.map((examinerName) => (
                    <option key={examinerName} value={examinerName}>
                      {examinerName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Cargo / rol
                  </label>
                  <select
                    value={newEvalRol}
                    onChange={(e) => setNewEvalRol(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-semibold rounded-xl border border-neutral-300 focus:outline-none focus:border-indigo-600 bg-white"
                  >
                    <option value="Director Pedagógico / Tribunal">
                      Director Pedagógico / Tribunal
                    </option>
                    <option value="Coordinador de Secundaria y Bachillerato">
                      Coordinador de Secundaria y Bachillerato
                    </option>
                    <option value="Orientador Educativo">Orientador Educativo</option>
                    <option value="Jefe de Departamento Didáctico">
                      Jefe de Departamento Didáctico
                    </option>
                    <option value="Director Titular / Gerente">
                      Director Titular / Gerente
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Dictamen
                  </label>
                  <select
                    value={newEvalDictamen}
                    onChange={(e) => setNewEvalDictamen(e.target.value as any)}
                    className="w-full px-3 py-2 text-xs font-semibold rounded-xl border border-neutral-300 focus:outline-none focus:border-indigo-600 bg-white text-emerald-800"
                  >
                    <option value="Contratado">Contratado</option>
                    <option value="Finalista">Finalista</option>
                    <option value="Apto">Apto</option>
                    <option value="No apto">No apto</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Observaciones
                </label>
                <textarea
                  rows={3}
                  value={newEvalNotas}
                  onChange={(e) => setNewEvalNotas(e.target.value)}
                  placeholder="Comentarios del profesional evaluador..."
                  className="w-full text-sm font-medium p-3 rounded-xl border border-neutral-300 focus:outline-none focus:border-indigo-600"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-100">
                <button
                  type="button"
                  onClick={() => setIsAddEvalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-neutral-200 text-neutral-700 text-xs font-semibold hover:bg-neutral-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
                >
                  Guardar valoración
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
