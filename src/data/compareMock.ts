import { CandidateStatus, VacancyEtapa } from '../types';

export interface CandidateCompareData {
  id: string;
  name: string;
  refId: string;
  avatarInitials: string;
  email: string;
  phone: string;
  status: CandidateStatus;
  score: number; // 1 to 5
  specialty: string;
  etapa: VacancyEtapa;
  etapasOpta: VacancyEtapa[];
  titulacionPrincipal: string;
  universidad: string;
  segundaTitulacion?: string;
  masterDocente: string;
  requiereMaster: boolean;
  deca: boolean;
  idiomas: { idioma: string; nivel: string }[];
  capacitacionValenciano: boolean;
  experienceYears: number;
  practicasCurriculares: boolean;
  centroPracticas?: string;
  zonasInteres: string[];
  colegioPreferente: string;
  appliedDate?: string;
  // 7 core competencies (1 to 5)
  competencies: {
    trabajoEquipo: number;
    comunicacion: number;
    organizacion: number;
    orientacionAprendizaje: number;
    responsabilidad: number;
    gestionAula: number;
    compromisoProyecto: number;
  };
  // 4 qualitative aspects (1 to 5)
  aspects: {
    formacionComplementaria: number;
    competenciaDigital: number;
    metodologias: number;
    proyectosEducativos: number;
  };
}

export interface CandidateColorProfile {
  name: string;
  hex: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  accentBar: string;
  svgStroke: string;
  svgFill: string;
}

export const CANDIDATE_COLOR_PALETTES: CandidateColorProfile[] = [
  {
    name: 'Candidato A (Azul Oxford)',
    hex: '#2563eb',
    badgeBg: 'bg-brand-100',
    badgeText: 'text-brand-900',
    badgeBorder: 'border-brand-400',
    accentBar: 'bg-brand-600',
    svgStroke: '#2563eb',
    svgFill: 'rgba(37, 99, 235, 0.22)'
  },
  {
    name: 'Candidato B (Verde Esmeralda)',
    hex: '#059669',
    badgeBg: 'bg-emerald-100',
    badgeText: 'text-emerald-900',
    badgeBorder: 'border-emerald-400',
    accentBar: 'bg-emerald-600',
    svgStroke: '#059669',
    svgFill: 'rgba(5, 150, 105, 0.22)'
  },
  {
    name: 'Candidato C (Morado Amatista)',
    hex: '#7c3aed',
    badgeBg: 'bg-purple-100',
    badgeText: 'text-purple-900',
    badgeBorder: 'border-purple-400',
    accentBar: 'bg-purple-600',
    svgStroke: '#7c3aed',
    svgFill: 'rgba(124, 58, 237, 0.22)'
  },
  {
    name: 'Candidato D (Ámbar Cálido)',
    hex: '#d97706',
    badgeBg: 'bg-amber-100',
    badgeText: 'text-amber-900',
    badgeBorder: 'border-amber-400',
    accentBar: 'bg-amber-600',
    svgStroke: '#d97706',
    svgFill: 'rgba(217, 119, 6, 0.22)'
  }
];

export const RADAR_COMPETENCIES = [
  { key: 'trabajoEquipo', label: '1. Trabajo en Equipo y Colaboración', shortLabel: 'Trabajo en Equipo' },
  { key: 'comunicacion', label: '2. Comunicación y Relación', shortLabel: 'Comunicación' },
  { key: 'organizacion', label: '3. Organización y Planificación', shortLabel: 'Planificación' },
  { key: 'orientacionAprendizaje', label: '4. Orientación y Aprendizaje', shortLabel: 'Aprendizaje' },
  { key: 'responsabilidad', label: '5. Responsabilidad y Adaptación', shortLabel: 'Responsabilidad' },
  { key: 'gestionAula', label: '6. Gestión del Aula y Convivencia', shortLabel: 'Gestión Aula' },
  { key: 'compromisoProyecto', label: '7. Compromiso con Ideario y Carácter Propio', shortLabel: 'Ideario Educativo' },
];

export const BAR_ASPECTS = [
  { key: 'formacionComplementaria', label: 'Formación Complementaria y Posgrados' },
  { key: 'competenciaDigital', label: 'Competencia Digital Aplicada (TIC / Aulas Maker)' },
  { key: 'metodologias', label: 'Metodologías Activas (ABP / Cooperativo / LOMLOE)' },
  { key: 'proyectosEducativos', label: 'Innovación y Proyectos de Pastoral' },
];
