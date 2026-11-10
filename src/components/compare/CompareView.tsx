import React, { useState, useMemo } from 'react';
import {
  GitCompare,
  Plus,
  X,
  Printer,
  FileText,
  Share2,
  CheckCircle,
  Award,
  Star,
  Users,
  Briefcase,
  GraduationCap,
  Building,
  MapPin,
  Sparkles,
  BarChart2,
  HelpCircle,
  ChevronDown,
  ArrowUpRight,
  ShieldCheck,
  Check
} from 'lucide-react';
import { ThemeConfig, VacancyItem } from '../../types';
import {
  CANDIDATES_POOL,
  CANDIDATE_COLOR_PALETTES,
  RADAR_COMPETENCIES,
  BAR_ASPECTS,
  CandidateCompareData
} from '../../data/compareMock';
import { INITIAL_VACANCIES } from '../../data/vacanciesMock';
import { ComparePrintModal } from './ComparePrintModal';
import { ShareCommitteeModal } from './ShareCommitteeModal';

interface CompareViewProps {
  theme: ThemeConfig;
  onBackToPanel?: () => void;
  onOpenCandidateProfile?: (candidateId: string) => void;
}

export const CompareView: React.FC<CompareViewProps> = ({
  theme,
  onBackToPanel,
  onOpenCandidateProfile,
}) => {
  // Candidate Selection State (default 2 candidates: Elena Ramos and Marcos Valenzuela)
  const [selectedCandidateIds, setSelectedCandidateIds] = useState<string[]>([
    'cand-01',
    'cand-02'
  ]);

  // Reference Vacancy State (optional, default to VAC-2026-001)
  const [selectedVacancyId, setSelectedVacancyId] = useState<string>('vac-001');

  // Modals
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isAddCandidateDropdownOpen, setIsAddCandidateDropdownOpen] = useState(false);

  // Active Radar Highlight
  const [highlightedCandidateId, setHighlightedCandidateId] = useState<string | null>(null);
  const [activeTooltip, setActiveTooltip] = useState<{ compKey: string; label: string; scores: { name: string; score: number; color: string }[] } | null>(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3800);
  };

  // Resolve selected candidates objects
  const selectedCandidates = useMemo(() => {
    return selectedCandidateIds
      .map((id) => CANDIDATES_POOL.find((c) => c.id === id))
      .filter((c): c is CandidateCompareData => c !== undefined);
  }, [selectedCandidateIds]);

  // Resolve reference vacancy
  const referenceVacancy = useMemo(() => {
    if (selectedVacancyId === 'none') return null;
    return INITIAL_VACANCIES.find((v) => v.id === selectedVacancyId) || null;
  }, [selectedVacancyId]);

  // Dynamic Match Score algorithm based on reference vacancy
  const matchScores = useMemo(() => {
    const scores: Record<string, number> = {};

    selectedCandidates.forEach((cand) => {
      if (!referenceVacancy) {
        // Base match score normalized from overall score
        scores[cand.id] = Math.round((cand.score / 5) * 100);
        return;
      }

      let match = 50; // Base score

      // 1. Etapa match (+15%)
      if (cand.etapasOpta.includes(referenceVacancy.etapa)) {
        match += 15;
      }

      // 2. Materia / Specialty affinity (+15%)
      if (
        cand.specialty.toLowerCase().includes(referenceVacancy.nombreAsignatura.toLowerCase()) ||
        referenceVacancy.nombreAsignatura.toLowerCase().includes(cand.specialty.toLowerCase().split(' ')[0])
      ) {
        match += 15;
      }

      // 3. Máster habilitación requirement (+10%)
      if (referenceVacancy.requiereMasterHabilitacion) {
        if (cand.requiereMaster && cand.masterDocente) match += 10;
        else if (!cand.requiereMaster) match += 10;
      } else {
        match += 10;
      }

      // 4. Minimum experience met (+10%)
      if (cand.experienceYears >= referenceVacancy.experienciaMinima) {
        match += 10;
      }

      scores[cand.id] = Math.min(match, 99);
    });

    return scores;
  }, [selectedCandidates, referenceVacancy]);

  // Add / Remove candidate helpers
  const handleRemoveCandidate = (id: string) => {
    setSelectedCandidateIds((prev) => prev.filter((x) => x !== id));
    showToast('Candidato retirado de la comparativa.');
  };

  const handleClearAllCandidates = () => {
    setSelectedCandidateIds([]);
    showToast('Se han retirado todos los candidatos de la comparativa.');
  };

  const handleOpenPrintModal = () => {
    if (selectedCandidateIds.length < 2) {
      showToast('Selecciona al menos 2 candidatos para generar la comparativa oficial.');
      return;
    }
    setIsPrintModalOpen(true);
  };

  const handleOpenShareModal = () => {
    if (selectedCandidateIds.length < 2) {
      showToast('Selecciona al menos 2 candidatos para compartir con el comité.');
      return;
    }
    setIsShareModalOpen(true);
  };

  const handleAddCandidate = (id: string) => {
    if (selectedCandidateIds.includes(id)) return;
    if (selectedCandidateIds.length >= 4) {
      showToast('Se pueden comparar un máximo de 4 candidatos simultáneamente.');
      return;
    }
    setSelectedCandidateIds([...selectedCandidateIds, id]);
    setIsAddCandidateDropdownOpen(false);
    showToast('Nuevo candidato añadido a la matriz comparativa.');
  };

  // SVG Radar Coordinates Calculation (7 axes)
  const numAxes = RADAR_COMPETENCIES.length; // 7
  const radarRadius = 130;
  const centerX = 200;
  const centerY = 190;

  const getCoordinates = (value: number, index: number) => {
    const angle = (Math.PI * 2 / numAxes) * index - Math.PI / 2;
    const r = (value / 5) * radarRadius;
    const x = centerX + r * Math.cos(angle);
    const y = centerY + r * Math.sin(angle);
    return { x, y };
  };

  const availableCandidatesToAdd = CANDIDATES_POOL.filter(
    (c) => !selectedCandidateIds.includes(c.id)
  );

  return (
    <div className="space-y-6">
      {/* =========================================================================
          1. BARRA SUPERIOR DE CONTROL Y SELECCIÓN DE CANDIDATOS
         ========================================================================= */}
      <div className="bg-white p-5 sm:p-7 rounded-3xl border-2 border-neutral-200/90 shadow-sm space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          {/* Module Title & Subtitle */}
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-blue-700 via-indigo-600 to-purple-600 text-white flex items-center justify-center font-bold shadow-md shadow-blue-500/25 shrink-0">
              <GitCompare className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-black uppercase tracking-wider text-blue-800 bg-blue-100 px-3 py-0.5 rounded-full border border-blue-200">
                  MATRIZ DE EVALUACIÓN MULTI-CANDIDATO
                </span>
                <span className="text-xs text-neutral-500 font-bold">· 2 a 4 Aspirantes</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-neutral-950 mt-1">
                Comparar Candidatos
              </h2>
              <p className="text-xs sm:text-sm text-neutral-600 font-medium">
                Análisis competencial simultáneo, gráfico de telaraña y encaje de perfil con vacantes activas.
              </p>
            </div>
          </div>

          {/* Action Buttons: Imprimir, PDF Ejecutivo, Compartir */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleOpenPrintModal}
              className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-neutral-900 hover:bg-neutral-800 text-white text-xs sm:text-sm font-black transition-all shadow-xs cursor-pointer active:scale-98"
              title="Abrir vista previa A4 Horizontal con membrete"
            >
              <Printer className="w-4 h-4 text-amber-300" />
              <span>Imprimir Comparativa</span>
            </button>

            <button
              type="button"
              onClick={handleOpenPrintModal}
              className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-black transition-all shadow-md shadow-blue-600/30 cursor-pointer active:scale-98"
            >
              <FileText className="w-4 h-4" />
              <span>Descargar PDF Ejecutivo</span>
            </button>

            <button
              type="button"
              onClick={handleOpenShareModal}
              className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-blue-50 hover:bg-blue-100 text-blue-900 border-2 border-blue-200 text-xs sm:text-sm font-black transition-all shadow-xs cursor-pointer"
            >
              <Share2 className="w-4 h-4 text-blue-700" />
              <span>Compartir con Comité</span>
            </button>
          </div>
        </div>

        {/* Dynamic Candidate Selector Chips & Reference Vacancy Selector */}
        <div className="pt-4 border-t border-neutral-100 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          {/* Candidate Chips Selector */}
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="text-xs font-black uppercase text-neutral-500 tracking-wider">
              Aspirantes Seleccionados:
            </span>

            {selectedCandidates.map((cand, idx) => {
              const palette = CANDIDATE_COLOR_PALETTES[idx % CANDIDATE_COLOR_PALETTES.length];
              return (
                <div
                  key={cand.id}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-2xl border-2 transition-all shadow-2xs ${palette.badgeBg} ${palette.badgeBorder} ${palette.badgeText}`}
                >
                  <span className={`w-2.5 h-2.5 rounded-full ${palette.accentBar}`} />
                  <span className="text-xs font-black">{cand.name.split(' ')[0]} {cand.name.split(' ')[1]}</span>
                  <span className="text-[10px] font-mono opacity-80 font-bold">({cand.refId})</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveCandidate(cand.id)}
                    className="p-1 hover:bg-black/15 rounded-full cursor-pointer ml-1 transition-colors text-current"
                    title="Quitar este candidato de la comparativa"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}

            {/* Clear all candidates button */}
            {selectedCandidateIds.length > 0 && (
              <button
                type="button"
                onClick={handleClearAllCandidates}
                className="text-xs text-neutral-500 hover:text-rose-600 font-bold px-2.5 py-1.5 rounded-xl hover:bg-rose-50 border border-neutral-200 transition-colors cursor-pointer"
                title="Quitar todos los candidatos para empezar de cero"
              >
                Vaciar comparativa
              </button>
            )}

            {/* "+ Añadir Candidato" Button & Dropdown */}
            {selectedCandidateIds.length < 4 && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setIsAddCandidateDropdownOpen(!isAddCandidateDropdownOpen)}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-2xl border-2 border-dashed border-blue-400 bg-blue-50/50 hover:bg-blue-100/80 text-blue-800 text-xs font-black transition-all cursor-pointer shadow-2xs"
                >
                  <Plus className="w-4 h-4 stroke-[3]" />
                  <span>+ Añadir Candidato ({selectedCandidateIds.length}/4)</span>
                </button>

                {isAddCandidateDropdownOpen && (
                  <div className="absolute left-0 mt-2 w-80 bg-white rounded-2xl shadow-xl border-2 border-neutral-200 p-2 z-30 animate-in fade-in zoom-in-95">
                    <span className="text-[11px] font-black uppercase text-neutral-500 px-3 py-1.5 block">
                      Seleccionar Aspirante para Comparar:
                    </span>
                    <div className="space-y-1 max-h-60 overflow-y-auto">
                      {availableCandidatesToAdd.length === 0 ? (
                        <div className="p-3 text-xs text-neutral-500 text-center font-medium">
                          No quedan más candidatos en el banco disponible.
                        </div>
                      ) : (
                        availableCandidatesToAdd.map((c) => (
                          <div
                            key={c.id}
                            onClick={() => handleAddCandidate(c.id)}
                            className="p-2.5 rounded-xl hover:bg-blue-50 cursor-pointer transition-colors flex items-center justify-between"
                          >
                            <div>
                              <span className="font-bold text-xs text-neutral-900 block">{c.name}</span>
                              <span className="text-[10px] text-neutral-500 font-medium">{c.refId} · {c.specialty}</span>
                            </div>
                            <span className="text-xs font-mono font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                              {c.score} ★
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Reference Vacancy Selector (for dynamic % Match Score) */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-black uppercase text-neutral-500 tracking-wider whitespace-nowrap">
              Vacante de Referencia:
            </span>
            <div className="flex items-center bg-neutral-100 border-2 border-neutral-200 rounded-2xl px-3 py-1.5 shadow-2xs">
              <Briefcase className="w-4 h-4 text-blue-600 mr-2 shrink-0" />
              <select
                value={selectedVacancyId}
                onChange={(e) => setSelectedVacancyId(e.target.value)}
                className="bg-transparent text-xs sm:text-sm font-bold text-neutral-900 focus:outline-none cursor-pointer pr-1"
              >
                <option value="none">Sin vacante (Baremo global de expediente)</option>
                {INITIAL_VACANCIES.map((vac) => (
                  <option key={vac.id} value={vac.id}>
                    {vac.numRegistro} · {vac.puestoVacante} ({vac.etapa})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Helpful Banner when fewer than 2 candidates are selected */}
        {selectedCandidates.length === 0 && (
          <div className="p-5 rounded-2xl bg-amber-50 border-2 border-amber-200 text-amber-950 flex flex-col md:flex-row md:items-center justify-between gap-4 animate-in fade-in">
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-amber-200 text-amber-900 flex items-center justify-center shrink-0">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-black text-sm text-amber-950">
                  Has vaciado la lista de candidatos a comparar
                </h4>
                <p className="text-xs text-amber-800 font-medium">
                  Selecciona al menos 2 candidatos para activar la matriz lado a lado y el radar competencial.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold text-amber-900">Añadir rápidos:</span>
              {CANDIDATES_POOL.slice(0, 3).map((cp) => (
                <button
                  key={cp.id}
                  type="button"
                  onClick={() => handleAddCandidate(cp.id)}
                  className="px-3 py-1.5 text-xs font-bold rounded-xl bg-white border border-amber-300 text-amber-950 hover:bg-amber-100 transition-colors cursor-pointer shadow-2xs"
                >
                  + {cp.name.split(' ')[0]} ({cp.specialty.split(' ')[0]})
                </button>
              ))}
            </div>
          </div>
        )}

        {selectedCandidates.length === 1 && (
          <div className="p-4 rounded-2xl bg-blue-50 border-2 border-blue-200 text-blue-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-blue-200 text-blue-900 flex items-center justify-center shrink-0">
                <GitCompare className="w-4 h-4" />
              </div>
              <div>
                <span className="font-bold text-xs">
                  1 candidato seleccionado ({selectedCandidates[0].name}).
                </span>
                <span className="text-xs text-blue-800 ml-1">
                  Añade al menos otro aspirante para contrastar habilidades y méritos lado a lado.
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsAddCandidateDropdownOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black transition-all cursor-pointer shadow-xs shrink-0"
            >
              + Añadir 2º Candidato
            </button>
          </div>
        )}
      </div>

      {/* =========================================================================
          3. MÓDULO DE GRÁFICOS COMPARATIVOS DE HABILIDADES Y COMPETENCIAS
         ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* A. GRÁFICO DE TELARAÑA / RADAR (SPIDER CHART) EN 7 EJES */}
        <div className="lg:col-span-7 bg-white p-6 sm:p-7 rounded-3xl border-2 border-neutral-200/90 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-black uppercase tracking-wider text-blue-700 bg-blue-100 px-2.5 py-0.5 rounded-full border border-blue-200">
                  GRÁFICO DE RADAR COMPETENCIAL
                </span>
              </div>
              <h3 className="text-lg font-black text-neutral-950 mt-1">
                Evaluación Superpuesta en 7 Ejes Prioritarios
              </h3>
              <p className="text-xs text-neutral-500 font-medium">
                Puntuaciones obtenidas en tribunales, rúbricas de aula y entrevistas pedagógicas (Escala 1 a 5).
              </p>
            </div>

            {/* Interactive Legend with toggle highlight */}
            <div className="hidden sm:flex flex-col gap-1.5 items-end">
              {selectedCandidates.map((c, idx) => {
                const palette = CANDIDATE_COLOR_PALETTES[idx % CANDIDATE_COLOR_PALETTES.length];
                const isHighlighted = highlightedCandidateId === c.id;
                return (
                  <button
                    key={c.id}
                    onClick={() => setHighlightedCandidateId(isHighlighted ? null : c.id)}
                    className={`flex items-center gap-2 px-2.5 py-1 rounded-xl text-xs font-black transition-all cursor-pointer ${
                      isHighlighted
                        ? 'bg-neutral-900 text-white shadow-xs'
                        : `${palette.badgeBg} ${palette.badgeText}`
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${palette.accentBar}`} />
                    <span>{c.name.split(' ')[0]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* SVG Spider / Radar Chart Container */}
          <div className="relative flex flex-col items-center justify-center pt-2">
            <svg className="w-full max-w-[440px] h-[380px]" viewBox="0 0 400 380">
              {/* Concentric Polygons (Levels 1 to 5) */}
              {[1, 2, 3, 4, 5].map((lvl) => {
                const points = Array.from({ length: numAxes }).map((_, i) => {
                  const pt = getCoordinates(lvl, i);
                  return `${pt.x},${pt.y}`;
                }).join(' ');

                return (
                  <g key={lvl}>
                    <polygon
                      points={points}
                      fill={lvl % 2 === 0 ? '#f8fafc' : 'white'}
                      stroke="#e2e8f0"
                      strokeWidth="1.2"
                    />
                    {/* Level number marker on top axis */}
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

              {/* Radial Axis Lines from Center to Edges */}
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

              {/* Axis Labels (The 7 Competencies) */}
              {RADAR_COMPETENCIES.map((comp, i) => {
                const angle = (Math.PI * 2 / numAxes) * i - Math.PI / 2;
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
                    fontWeight="800"
                    fill="#1e293b"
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

              {/* Polygons for each candidate */}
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
                    opacity={isDimmed ? 0.25 : 1}
                  >
                    {/* Filled Polygon */}
                    <polygon
                      points={polygonPoints}
                      fill={palette.svgFill}
                      stroke={palette.svgStroke}
                      strokeWidth={isHighlighted ? 3.5 : 2.5}
                      className="cursor-pointer transition-all"
                      onClick={() => setHighlightedCandidateId(isHighlighted ? null : cand.id)}
                    />

                    {/* Vertex Data Points */}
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
                          className="cursor-pointer hover:scale-125 transition-transform"
                          onMouseEnter={() => {
                            const scores = selectedCandidates.map((c, cIdx) => ({
                              name: c.name,
                              score: (c.competencies as any)[comp.key],
                              color: CANDIDATE_COLOR_PALETTES[cIdx % CANDIDATE_COLOR_PALETTES.length].hex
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

            {/* Interactive Tooltip Card */}
            {activeTooltip && (
              <div className="mt-3 p-3.5 rounded-2xl bg-neutral-900 text-white text-xs space-y-2 max-w-sm w-full animate-in fade-in shadow-lg">
                <div className="flex items-center justify-between pb-1 border-b border-neutral-700">
                  <span className="font-black text-amber-300">{activeTooltip.label}</span>
                  <button
                    onClick={() => setActiveTooltip(null)}
                    className="text-neutral-400 hover:text-white p-0.5 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="space-y-1">
                  {activeTooltip.scores.map((s, i) => (
                    <div key={i} className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                        <span className="font-medium text-neutral-200">{s.name.split(' ')[0]}</span>
                      </div>
                      <span className="font-mono font-black text-white">{s.score} / 5.0</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* B. GRÁFICO DE BARRAS / ASPECTOS VALORABLES */}
        <div className="lg:col-span-5 bg-white p-6 sm:p-7 rounded-3xl border-2 border-neutral-200/90 shadow-xs space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-black uppercase tracking-wider text-emerald-700 bg-emerald-100 px-2.5 py-0.5 rounded-full border border-emerald-200">
                  ASPECTOS CUALITATIVOS
                </span>
              </div>
              <h3 className="text-lg font-black text-neutral-950 mt-1">
                Comparativa de Factores Clave (1 a 5)
              </h3>
              <p className="text-xs text-neutral-500 font-medium">
                Puntuación en competencias pedagógicas y transversales
              </p>
            </div>
            <BarChart2 className="w-5 h-5 text-emerald-600" />
          </div>

          {/* Grouped Bar Visuals */}
          <div className="space-y-5 pt-1">
            {BAR_ASPECTS.map((aspect) => {
              return (
                <div key={aspect.key} className="space-y-2">
                  <span className="text-xs font-bold text-neutral-900 block">
                    {aspect.label}
                  </span>

                  <div className="space-y-1.5">
                    {selectedCandidates.map((cand, idx) => {
                      const palette = CANDIDATE_COLOR_PALETTES[idx % CANDIDATE_COLOR_PALETTES.length];
                      const val = (cand.aspects as any)[aspect.key] || 3.5;
                      const pct = (val / 5) * 100;

                      return (
                        <div key={cand.id} className="flex items-center gap-3">
                          <span className="w-16 truncate text-[11px] font-bold text-neutral-600">
                            {cand.name.split(' ')[0]}
                          </span>
                          <div className="flex-1 h-4 bg-neutral-100 rounded-full overflow-hidden p-0.5 border border-neutral-200">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${palette.accentBar}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="w-8 text-right font-mono font-black text-xs text-neutral-900">
                            {val}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-950 font-medium flex items-center gap-2 mt-4">
            <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              Valores acreditados mediante títulos oficiales, certificaciones de idiomas y memorias didácticas.
            </span>
          </div>
        </div>
      </div>

      {/* =========================================================================
          2. MATRIZ COMPARATIVA LADO A LADO (SIDE-BY-SIDE TABLE)
         ========================================================================= */}
      <div className="bg-white rounded-3xl border-2 border-neutral-200/90 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-neutral-50/50">
          <div>
            <h3 className="text-xl font-black text-neutral-950">
              Matriz Comparativa Detallada Lado a Lado
            </h3>
            <p className="text-xs text-neutral-600 font-medium">
              Contraste exhaustivo de méritos, acreditaciones, disponibilidad y encaje de perfil
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-neutral-500">
              Comparando {selectedCandidates.length} aspirantes
            </span>
          </div>
        </div>

        {selectedCandidates.length === 0 ? (
          <div className="p-12 text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-neutral-100 text-neutral-400 flex items-center justify-center mx-auto">
              <Users className="w-8 h-8" />
            </div>
            <div>
              <h4 className="text-base font-black text-neutral-900">No hay candidatos en la matriz comparativa</h4>
              <p className="text-xs text-neutral-500 mt-1 max-w-md mx-auto">
                Selecciona al menos 2 aspirantes desde el selector superior o pulsa el botón siguiente para comenzar la comparativa.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsAddCandidateDropdownOpen(true)}
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black transition-all shadow-md cursor-pointer"
            >
              + Seleccionar Candidatos
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
            <thead>
              <tr className="border-b-2 border-neutral-200 bg-neutral-100">
                <th className="py-4 px-5 font-black uppercase text-xs text-neutral-700 w-56 bg-neutral-200/60">
                  Criterio / Bloque
                </th>
                {selectedCandidates.map((cand, idx) => {
                  const palette = CANDIDATE_COLOR_PALETTES[idx % CANDIDATE_COLOR_PALETTES.length];
                  return (
                    <th
                      key={cand.id}
                      className={`py-4 px-5 border-l-2 border-neutral-200 ${palette.badgeBg}`}
                      style={{ width: `${100 / (selectedCandidates.length + 1)}%` }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className={`w-3.5 h-3.5 rounded-full ${palette.accentBar}`} />
                          <span className={`text-xs font-black uppercase ${palette.badgeText}`}>
                            Candidato {String.fromCharCode(65 + idx)}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveCandidate(cand.id)}
                          className="p-1 hover:bg-black/10 rounded-lg text-neutral-500 hover:text-rose-600 cursor-pointer transition-colors"
                          title="Quitar de la matriz"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>

            <tbody className="divide-y divide-neutral-200 font-medium">
              {/* ========================================================
                  BLOQUE A: RESUMEN GENERAL Y FICHA TÉCNICA
                 ======================================================== */}
              <tr className="bg-neutral-100/90 text-neutral-900 font-black text-xs uppercase tracking-wider">
                <td colSpan={selectedCandidates.length + 1} className="py-2.5 px-5 bg-neutral-200/80">
                  A. Resumen General y Ficha Técnica
                </td>
              </tr>

              {/* Nombre y Avatar */}
              <tr>
                <td className="py-4 px-5 font-bold text-neutral-700 bg-neutral-50/60">Aspirante / Ref</td>
                {selectedCandidates.map((cand) => (
                  <td key={cand.id} className="py-4 px-5 border-l border-neutral-200">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-full bg-gradient-to-tr from-blue-700 to-indigo-600 text-white font-black text-xs flex items-center justify-center shrink-0 shadow-xs">
                        {cand.avatarInitials}
                      </div>
                      <div>
                        <span className="font-mono font-black text-[11px] px-2 py-0.5 rounded bg-neutral-100 border border-neutral-300 text-neutral-700">
                          {cand.refId}
                        </span>
                        <h4 className="font-black text-base text-neutral-950 mt-0.5">
                          {cand.name}
                        </h4>
                        <span className="text-xs text-neutral-500 font-medium">{cand.specialty}</span>
                      </div>
                    </div>
                  </td>
                ))}
              </tr>

              {/* Estado del proceso */}
              <tr>
                <td className="py-3 px-5 font-bold text-neutral-700 bg-neutral-50/60">Estado en Proceso</td>
                {selectedCandidates.map((cand) => (
                  <td key={cand.id} className="py-3 px-5 border-l border-neutral-200">
                    <span className="px-3 py-1 rounded-xl text-xs font-black bg-blue-100 text-blue-900 border border-blue-300">
                      {cand.status}
                    </span>
                  </td>
                ))}
              </tr>

              {/* Baremo General */}
              <tr>
                <td className="py-3.5 px-5 font-bold text-neutral-700 bg-neutral-50/60">Baremo General</td>
                {selectedCandidates.map((cand) => (
                  <td key={cand.id} className="py-3.5 px-5 border-l border-neutral-200">
                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 font-mono font-black text-sm text-neutral-900 bg-amber-50 border border-amber-300 px-2.5 py-1 rounded-xl">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                        <span>{cand.score} / 5.0</span>
                      </span>
                    </div>
                  </td>
                ))}
              </tr>

              {/* % Match Score con la Vacante */}
              <tr>
                <td className="py-3.5 px-5 font-bold text-neutral-700 bg-neutral-50/60">
                  Encaje con Vacante (% Match)
                </td>
                {selectedCandidates.map((cand, idx) => {
                  const palette = CANDIDATE_COLOR_PALETTES[idx % CANDIDATE_COLOR_PALETTES.length];
                  const mScore = matchScores[cand.id] || 90;
                  return (
                    <td key={cand.id} className="py-3.5 px-5 border-l border-neutral-200">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between font-mono font-black text-xs">
                          <span className="text-blue-950">{mScore}% de coincidencia</span>
                          <span className="text-[10px] text-neutral-500">
                            {referenceVacancy ? referenceVacancy.numRegistro : 'Baremo base'}
                          </span>
                        </div>
                        <div className="w-full h-3 bg-neutral-100 rounded-full overflow-hidden p-0.5 border border-neutral-200">
                          <div
                            className={`h-full rounded-full ${palette.accentBar}`}
                            style={{ width: `${mScore}%` }}
                          />
                        </div>
                      </div>
                    </td>
                  );
                })}
              </tr>

              {/* ========================================================
                  BLOQUE B: FORMACIÓN Y EXPERIENCIA
                 ======================================================== */}
              <tr className="bg-neutral-100/90 text-neutral-900 font-black text-xs uppercase tracking-wider">
                <td colSpan={selectedCandidates.length + 1} className="py-2.5 px-5 bg-neutral-200/80">
                  B. Formación Académica, Idiomas y Experiencia
                </td>
              </tr>

              {/* Titulación Principal */}
              <tr>
                <td className="py-3.5 px-5 font-bold text-neutral-700 bg-neutral-50/60">Titulación Principal</td>
                {selectedCandidates.map((cand) => (
                  <td key={cand.id} className="py-3.5 px-5 border-l border-neutral-200">
                    <span className="font-bold text-neutral-900 block">{cand.titulacionPrincipal}</span>
                    <span className="text-xs text-neutral-500 font-medium">{cand.universidad}</span>
                  </td>
                ))}
              </tr>

              {/* Habilitación Máster Docente */}
              <tr>
                <td className="py-3.5 px-5 font-bold text-neutral-700 bg-neutral-50/60">Máster de Profesorado / CAP</td>
                {selectedCandidates.map((cand) => (
                  <td key={cand.id} className="py-3.5 px-5 border-l border-neutral-200">
                    <span className="text-xs font-semibold text-neutral-800">
                      {cand.masterDocente}
                    </span>
                  </td>
                ))}
              </tr>

              {/* Idiomas Acreditados */}
              <tr>
                <td className="py-3.5 px-5 font-bold text-neutral-700 bg-neutral-50/60">Idiomas Acreditados</td>
                {selectedCandidates.map((cand) => (
                  <td key={cand.id} className="py-3.5 px-5 border-l border-neutral-200">
                    <div className="flex flex-wrap gap-1.5">
                      {cand.idiomas.map((i, k) => (
                        <span key={k} className="px-2 py-0.5 rounded-lg text-xs font-black bg-emerald-50 text-emerald-900 border border-emerald-300">
                          {i.idioma}: {i.nivel}
                        </span>
                      ))}
                      {cand.capacitacionValenciano && (
                        <span className="px-2 py-0.5 rounded-lg text-xs font-black bg-yellow-100 text-yellow-950 border border-yellow-300">
                          Capacitació Valenciano
                        </span>
                      )}
                    </div>
                  </td>
                ))}
              </tr>

              {/* Años de Experiencia */}
              <tr>
                <td className="py-3.5 px-5 font-bold text-neutral-700 bg-neutral-50/60">Experiencia en Docencia</td>
                {selectedCandidates.map((cand) => (
                  <td key={cand.id} className="py-3.5 px-5 border-l border-neutral-200 font-mono font-bold text-neutral-900">
                    {cand.experienceYears} años acreditados
                  </td>
                ))}
              </tr>

              {/* Prácticas en nuestros centros */}
              <tr>
                <td className="py-3.5 px-5 font-bold text-neutral-700 bg-neutral-50/60">Prácticas en Colegios Consolación</td>
                {selectedCandidates.map((cand) => (
                  <td key={cand.id} className="py-3.5 px-5 border-l border-neutral-200">
                    {cand.practicasCurriculares ? (
                      <span className="text-xs font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 flex items-center gap-1 w-fit">
                        <Check className="w-3.5 h-3.5" />
                        <span>Sí ({cand.centroPracticas?.split('(')[1]?.replace(')', '') || 'Centro Red'})</span>
                      </span>
                    ) : (
                      <span className="text-xs text-neutral-500 font-medium">No realizadas en la red</span>
                    )}
                  </td>
                ))}
              </tr>

              {/* DECA */}
              <tr>
                <td className="py-3.5 px-5 font-bold text-neutral-700 bg-neutral-50/60">DECA en Vigor</td>
                {selectedCandidates.map((cand) => (
                  <td key={cand.id} className="py-3.5 px-5 border-l border-neutral-200 font-bold">
                    {cand.deca ? (
                      <span className="text-xs font-black text-purple-900 bg-purple-50 px-2.5 py-0.5 rounded-md border border-purple-200">
                        ✓ Posesión de la DECA
                      </span>
                    ) : (
                      <span className="text-xs text-neutral-400 font-medium">— No acreditada</span>
                    )}
                  </td>
                ))}
              </tr>

              {/* ========================================================
                  BLOQUE C: CONDICIONES Y DISPONIBILIDAD
                 ======================================================== */}
              <tr className="bg-neutral-100/90 text-neutral-900 font-black text-xs uppercase tracking-wider">
                <td colSpan={selectedCandidates.length + 1} className="py-2.5 px-5 bg-neutral-200/80">
                  C. Disponibilidad Geográfica y Etapas
                </td>
              </tr>

              {/* Etapas a las que opta */}
              <tr>
                <td className="py-3.5 px-5 font-bold text-neutral-700 bg-neutral-50/60">Etapas a las que opta</td>
                {selectedCandidates.map((cand) => (
                  <td key={cand.id} className="py-3.5 px-5 border-l border-neutral-200">
                    <div className="flex gap-1">
                      {cand.etapasOpta.map((et) => (
                        <span key={et} className="text-xs font-black px-2 py-0.5 rounded bg-blue-100 text-blue-900 border border-blue-200">
                          {et}
                        </span>
                      ))}
                    </div>
                  </td>
                ))}
              </tr>

              {/* Zonas de Interés */}
              <tr>
                <td className="py-3.5 px-5 font-bold text-neutral-700 bg-neutral-50/60">Zonas / Sedes Preferentes</td>
                {selectedCandidates.map((cand) => (
                  <td key={cand.id} className="py-3.5 px-5 border-l border-neutral-200 text-xs font-semibold text-neutral-800">
                    {cand.zonasInteres.join(', ')}
                  </td>
                ))}
              </tr>

              {/* Ficha completa link */}
              <tr>
                <td className="py-3.5 px-5 font-bold text-neutral-700 bg-neutral-50/60">Expediente Completo</td>
                {selectedCandidates.map((cand) => (
                  <td key={cand.id} className="py-3.5 px-5 border-l border-neutral-200">
                    <button
                      type="button"
                      onClick={() => onOpenCandidateProfile && onOpenCandidateProfile(cand.id)}
                      className="text-xs font-black text-blue-700 hover:text-blue-900 flex items-center gap-1 hover:underline cursor-pointer"
                    >
                      <span>Abrir Perfil Detallado</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
      </div>

      {/* Vista Previa de Impresión Modal (A4 Landscape) */}
      <ComparePrintModal
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        candidates={selectedCandidates}
        referenceVacancy={referenceVacancy}
        matchScores={matchScores}
        theme={theme}
      />

      {/* Compartir con Comité de Selección Modal */}
      <ShareCommitteeModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        candidates={selectedCandidates}
        theme={theme}
        onShareSuccess={(msg) => showToast(msg)}
      />

      {/* Floating Feedback Toast */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-neutral-900 text-white text-sm font-bold px-5 py-3.5 rounded-2xl shadow-2xl border border-neutral-700 animate-in fade-in slide-in-from-bottom-2 duration-200 flex items-center gap-3">
          <Sparkles className="w-5 h-5 text-amber-400" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
};
