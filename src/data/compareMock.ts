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

export const CANDIDATES_POOL: CandidateCompareData[] = [
  {
    id: 'cand-01',
    name: 'Dra. Elena Ramos Morales',
    refId: 'Ref: 01/2026',
    avatarInitials: 'ER',
    email: 'elena.ramos@docencia.es',
    phone: '+34 612 345 890',
    status: 'Apto',
    score: 4.9,
    specialty: 'Matemáticas Avanzadas y Física Bachillerato',
    etapa: 'BACH',
    etapasOpta: ['SEC', 'BACH'],
    titulacionPrincipal: 'Doctorado en Ciencias Físicas (UCM) + Grado Matemáticas (UNED)',
    universidad: 'Universidad Complutense de Madrid',
    segundaTitulacion: 'Grado en Matemáticas',
    masterDocente: 'Máster Universitario en Formación del Profesorado (UAH)',
    requiereMaster: true,
    deca: true,
    idiomas: [
      { idioma: 'Inglés', nivel: 'C1 Advanced' },
      { idioma: 'Francés', nivel: 'B1' }
    ],
    capacitacionValenciano: false,
    experienceYears: 8,
    practicasCurriculares: true,
    centroPracticas: 'Colegio Ntra. Sra. de la Consolación (Madrid - Chamartín)',
    zonasInteres: ['Madrid - Chamartín', 'Sede Central'],
    colegioPreferente: 'Colegio Ntra. Sra. de la Consolación (Madrid)',
    competencies: {
      trabajoEquipo: 5,
      comunicacion: 5,
      organizacion: 4.5,
      orientacionAprendizaje: 5,
      responsabilidad: 5,
      gestionAula: 4.8,
      compromisoProyecto: 5
    },
    aspects: {
      formacionComplementaria: 5,
      competenciaDigital: 5,
      metodologias: 4.5,
      proyectosEducativos: 5
    }
  },
  {
    id: 'cand-02',
    name: 'Prof. Marcos Valenzuela Soria',
    refId: 'Ref: 02/2026',
    avatarInitials: 'MV',
    email: 'marcos.valenzuela@edu.es',
    phone: '+34 689 456 123',
    status: 'Entrevistado',
    score: 4.7,
    specialty: 'Lengua Castellana y Literatura ESO',
    etapa: 'SEC',
    etapasOpta: ['SEC', 'BACH'],
    titulacionPrincipal: 'Licenciatura en Filología Hispánica (UNAV)',
    universidad: 'Universidad de Navarra',
    segundaTitulacion: 'Diplomatura en Humanidades',
    masterDocente: 'Máster Universitario de Profesorado (UNIR)',
    requiereMaster: true,
    deca: true,
    idiomas: [
      { idioma: 'Inglés', nivel: 'B2 First' },
      { idioma: 'Valenciano', nivel: 'C1 Capacitació' }
    ],
    capacitacionValenciano: true,
    experienceYears: 6,
    practicasCurriculares: true,
    centroPracticas: 'Colegio Consolación (Burriana)',
    zonasInteres: ['Burriana', 'Castellón', 'Villarreal'],
    colegioPreferente: 'Colegio Consolación (Burriana)',
    competencies: {
      trabajoEquipo: 4.5,
      comunicacion: 5,
      organizacion: 4,
      orientacionAprendizaje: 4.5,
      responsabilidad: 4.8,
      gestionAula: 4.5,
      compromisoProyecto: 5
    },
    aspects: {
      formacionComplementaria: 4.5,
      competenciaDigital: 4,
      metodologias: 5,
      proyectosEducativos: 4.5
    }
  },
  {
    id: 'cand-03',
    name: 'Sofía Navarro Beltrán',
    refId: 'Ref: 03/2026',
    avatarInitials: 'SN',
    email: 'sofia.navarro@maestros.org',
    phone: '+34 645 789 012',
    status: 'Contratado',
    score: 4.9,
    specialty: 'Educación Primaria Bilingüe & Science',
    etapa: 'PRIM',
    etapasOpta: ['PRIM', 'INF'],
    titulacionPrincipal: 'Grado en Magisterio Primaria Mención Inglés (Comillas)',
    universidad: 'Universidad Pontificia Comillas',
    segundaTitulacion: 'Especialidad en Metodologías CLIL',
    masterDocente: 'No requerido (Grado Magisterio habilitante)',
    requiereMaster: false,
    deca: true,
    idiomas: [
      { idioma: 'Inglés', nivel: 'C2 Proficiency' },
      { idioma: 'Catalán', nivel: 'B2' }
    ],
    capacitacionValenciano: true,
    experienceYears: 5,
    practicasCurriculares: true,
    centroPracticas: 'Colegio Consolación (Castellón de la Plana)',
    zonasInteres: ['Castellón', 'Villarreal', 'Benicarló'],
    colegioPreferente: 'Colegio Consolación (Castellón)',
    competencies: {
      trabajoEquipo: 5,
      comunicacion: 4.5,
      organizacion: 5,
      orientacionAprendizaje: 5,
      responsabilidad: 5,
      gestionAula: 4.5,
      compromisoProyecto: 5
    },
    aspects: {
      formacionComplementaria: 4,
      competenciaDigital: 4.5,
      metodologias: 5,
      proyectosEducativos: 5
    }
  },
  {
    id: 'cand-04',
    name: 'David Ortiz Cárdenas',
    refId: 'Ref: 04/2026',
    avatarInitials: 'DO',
    email: 'david.ortiz@orientacion.es',
    phone: '+34 633 901 234',
    status: 'En Proceso',
    score: 4.8,
    specialty: 'Orientación Educativa y Psicopedagogía',
    etapa: 'SEC',
    etapasOpta: ['SEC', 'BACH', 'PRIM'],
    titulacionPrincipal: 'Licenciatura en Psicología + Máster Orientación (UAM)',
    universidad: 'Universidad Autónoma de Madrid',
    masterDocente: 'Máster de Profesorado en Orientación Educativa',
    requiereMaster: true,
    deca: false,
    idiomas: [
      { idioma: 'Inglés', nivel: 'B2 First' }
    ],
    capacitacionValenciano: false,
    experienceYears: 10,
    practicasCurriculares: false,
    zonasInteres: ['Villarreal', 'Madrid', 'Castellón'],
    colegioPreferente: 'Colegio Consolación (Villarreal)',
    competencies: {
      trabajoEquipo: 4.5,
      comunicacion: 5,
      organizacion: 5,
      orientacionAprendizaje: 5,
      responsabilidad: 4.5,
      gestionAula: 4,
      compromisoProyecto: 4.5
    },
    aspects: {
      formacionComplementaria: 5,
      competenciaDigital: 4,
      metodologias: 4.5,
      proyectosEducativos: 4
    }
  },
  {
    id: 'cand-05',
    name: 'Lucía Méndez Garrido',
    refId: 'Ref: 05/2026',
    avatarInitials: 'LM',
    email: 'lucia.mendez@infantil.edu',
    phone: '+34 671 223 344',
    status: 'En Proceso',
    score: 4.5,
    specialty: 'Educación Infantil & Psicomotricidad',
    etapa: 'INF',
    etapasOpta: ['INF', 'PRIM'],
    titulacionPrincipal: 'Grado en Maestro Infantil Mención Música (UCM)',
    universidad: 'Universidad Complutense de Madrid',
    masterDocente: 'No requerido (Grado Magisterio habilitante)',
    requiereMaster: false,
    deca: true,
    idiomas: [
      { idioma: 'Inglés', nivel: 'B2 First' }
    ],
    capacitacionValenciano: false,
    experienceYears: 4,
    practicasCurriculares: true,
    centroPracticas: 'Colegio Consolación (Villacañas)',
    zonasInteres: ['Villacañas', 'Madrid'],
    colegioPreferente: 'Colegio Consolación (Villacañas)',
    competencies: {
      trabajoEquipo: 4.8,
      comunicacion: 4.6,
      organizacion: 4.5,
      orientacionAprendizaje: 4.7,
      responsabilidad: 4.5,
      gestionAula: 4.7,
      compromisoProyecto: 4.8
    },
    aspects: {
      formacionComplementaria: 4.5,
      competenciaDigital: 4,
      metodologias: 4.8,
      proyectosEducativos: 4.6
    }
  },
  {
    id: 'cand-06',
    name: 'Dr. Guillermo Sanz Piquer',
    refId: 'Ref: 06/2026',
    avatarInitials: 'GS',
    email: 'guillermo.sanz@stem-educa.es',
    phone: '+34 652 889 900',
    status: 'Entrevistado',
    score: 4.8,
    specialty: 'Tecnología, Programación & Robótica',
    etapa: 'SEC',
    etapasOpta: ['SEC', 'BACH'],
    titulacionPrincipal: 'Ingeniería Telecomunicaciones + Doctorado (UPV)',
    universidad: 'Universidad Politécnica de Valencia',
    masterDocente: 'Máster de Profesorado especialidad Tecnología (UV)',
    requiereMaster: true,
    deca: false,
    idiomas: [
      { idioma: 'Inglés', nivel: 'C1 Advanced' },
      { idioma: 'Valenciano', nivel: 'C1 Capacitació' }
    ],
    capacitacionValenciano: true,
    experienceYears: 7,
    practicasCurriculares: false,
    zonasInteres: ['Castellón', 'Burriana', 'Villarreal'],
    colegioPreferente: 'Colegio Consolación (Castellón de la Plana)',
    competencies: {
      trabajoEquipo: 4.6,
      comunicacion: 4.7,
      organizacion: 4.9,
      orientacionAprendizaje: 4.8,
      responsabilidad: 4.9,
      gestionAula: 4.5,
      compromisoProyecto: 4.7
    },
    aspects: {
      formacionComplementaria: 5,
      competenciaDigital: 5,
      metodologias: 4.7,
      proyectosEducativos: 4.9
    }
  },
  {
    id: 'cand-07',
    name: 'Carmen Blanco Ruiz',
    refId: 'Ref: 07/2026',
    avatarInitials: 'CB',
    email: 'carmen.blanco@idiomas.es',
    phone: '+34 660 334 556',
    status: 'En Proceso',
    score: 4.3,
    specialty: 'Inglés & Segunda Lengua Extranjera (Francés)',
    etapa: 'SEC',
    etapasOpta: ['SEC', 'BACH', 'PRIM'],
    titulacionPrincipal: 'Grado en Estudios Ingleses (UAM)',
    universidad: 'Universidad Autónoma de Madrid',
    masterDocente: 'Máster en Formación del Profesorado (UAH)',
    requiereMaster: true,
    deca: true,
    idiomas: [
      { idioma: 'Inglés', nivel: 'C2 Proficiency' },
      { idioma: 'Francés', nivel: 'B2 DELF' }
    ],
    capacitacionValenciano: false,
    experienceYears: 3,
    practicasCurriculares: true,
    centroPracticas: 'Colegio Ntra. Sra. de la Consolación (Madrid)',
    zonasInteres: ['Madrid - Chamartín'],
    colegioPreferente: 'Colegio Ntra. Sra. de la Consolación (Madrid - Chamartín)',
    competencies: {
      trabajoEquipo: 4.2,
      comunicacion: 4.8,
      organizacion: 4.1,
      orientacionAprendizaje: 4.3,
      responsabilidad: 4.4,
      gestionAula: 4.0,
      compromisoProyecto: 4.5
    },
    aspects: {
      formacionComplementaria: 4.2,
      competenciaDigital: 4.0,
      metodologias: 4.3,
      proyectosEducativos: 4.4
    }
  },
  {
    id: 'cand-08',
    name: 'Alejandro Gómez Navarro',
    refId: 'Ref: 08/2026',
    avatarInitials: 'AG',
    email: 'alejandro.gomez@geohistoria.es',
    phone: '+34 611 778 899',
    status: 'En Proceso',
    score: 4.2,
    specialty: 'Geografía e Historia & Historia del Arte',
    etapa: 'BACH',
    etapasOpta: ['SEC', 'BACH'],
    titulacionPrincipal: 'Grado en Historia + Máster Profesorado (UV)',
    universidad: 'Universidad de Valencia',
    masterDocente: 'Máster de Profesorado en Geografía e Historia',
    requiereMaster: true,
    deca: true,
    idiomas: [
      { idioma: 'Inglés', nivel: 'B2 First' },
      { idioma: 'Valenciano', nivel: 'B2' }
    ],
    capacitacionValenciano: false,
    experienceYears: 5,
    practicasCurriculares: false,
    zonasInteres: ['Benicarló', 'Tortosa'],
    colegioPreferente: 'Colegio Consolación (Benicarló)',
    competencies: {
      trabajoEquipo: 4.3,
      comunicacion: 4.5,
      organizacion: 4.0,
      orientacionAprendizaje: 4.2,
      responsabilidad: 4.3,
      gestionAula: 4.2,
      compromisoProyecto: 4.3
    },
    aspects: {
      formacionComplementaria: 4.1,
      competenciaDigital: 4.1,
      metodologias: 4.2,
      proyectosEducativos: 4.3
    }
  },
  {
    id: 'cand-09',
    name: 'Ana Belén Torres Pastor',
    refId: 'Ref: 09/2026',
    avatarInitials: 'AT',
    email: 'anabelen.torres@musica.edu',
    phone: '+34 680 112 233',
    status: 'En Proceso',
    score: 4.6,
    specialty: 'Música y Artes Escénicas',
    etapa: 'SEC',
    etapasOpta: ['SEC', 'PRIM'],
    titulacionPrincipal: 'Grado Superior en Interpretación Musical (CSMV)',
    universidad: 'Conservatorio Superior Joaquín Rodrigo',
    masterDocente: 'Máster Universitario de Profesorado (UNIR)',
    requiereMaster: true,
    deca: true,
    idiomas: [
      { idioma: 'Inglés', nivel: 'B2 First' },
      { idioma: 'Valenciano', nivel: 'C1 Capacitació' }
    ],
    capacitacionValenciano: true,
    experienceYears: 6,
    practicasCurriculares: true,
    centroPracticas: 'Colegio Consolación (Burriana)',
    zonasInteres: ['Burriana', 'Castellón'],
    colegioPreferente: 'Colegio Consolación (Burriana)',
    competencies: {
      trabajoEquipo: 4.7,
      comunicacion: 4.7,
      organizacion: 4.4,
      orientacionAprendizaje: 4.6,
      responsabilidad: 4.6,
      gestionAula: 4.5,
      compromisoProyecto: 4.8
    },
    aspects: {
      formacionComplementaria: 4.6,
      competenciaDigital: 4.3,
      metodologias: 4.7,
      proyectosEducativos: 4.9
    }
  },
  {
    id: 'cand-10',
    name: 'Javier Jimeno Herrero',
    refId: 'Ref: 10/2026',
    avatarInitials: 'JJ',
    email: 'javier.jimeno@biologia.es',
    phone: '+34 699 445 566',
    status: 'Entrevistado',
    score: 4.6,
    specialty: 'Biología, Geología y Ciencias Ambientales',
    etapa: 'BACH',
    etapasOpta: ['SEC', 'BACH'],
    titulacionPrincipal: 'Grado en Biología (UCM) + Mención Ambiental',
    universidad: 'Universidad Complutense de Madrid',
    masterDocente: 'Máster en Formación del Profesorado (UCM)',
    requiereMaster: true,
    deca: false,
    idiomas: [
      { idioma: 'Inglés', nivel: 'C1 Advanced' }
    ],
    capacitacionValenciano: false,
    experienceYears: 4,
    practicasCurriculares: true,
    centroPracticas: 'Colegio Ntra. Sra. de la Consolación (Madrid)',
    zonasInteres: ['Madrid - Chamartín', 'Villacañas'],
    colegioPreferente: 'Colegio Ntra. Sra. de la Consolación (Madrid - Chamartín)',
    competencies: {
      trabajoEquipo: 4.6,
      comunicacion: 4.5,
      organizacion: 4.6,
      orientacionAprendizaje: 4.7,
      responsabilidad: 4.8,
      gestionAula: 4.5,
      compromisoProyecto: 4.6
    },
    aspects: {
      formacionComplementaria: 4.5,
      competenciaDigital: 4.6,
      metodologias: 4.7,
      proyectosEducativos: 4.8
    }
  }
];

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
    badgeBg: 'bg-blue-100',
    badgeText: 'text-blue-900',
    badgeBorder: 'border-blue-400',
    accentBar: 'bg-blue-600',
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
