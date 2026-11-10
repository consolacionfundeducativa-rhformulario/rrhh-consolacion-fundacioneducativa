import { Candidate, Vacancy, InterviewEvent, ThemeConfig } from '../types';

export const THEME_OPTIONS: ThemeConfig[] = [
  {
    id: 'academic-blue',
    name: '1. Azul Zafiro & Ámbar Solar',
    tagline: 'Excelencia, Dinamismo y Rigor Institucional',
    description: 'Azul zafiro luminoso, índigo vivo y destellos dorados en ámbar. Transmite confianza, energía positiva y solidez organizativa.',
    primaryColor: '#2563eb',
    primaryBg: 'bg-blue-600',
    accentBadge: 'bg-blue-100 text-blue-800 border-blue-200',
    sidebarBg: 'bg-[#132347]',
    sidebarActiveBg: 'bg-blue-500/25 text-white border-l-4 border-amber-400 font-bold shadow-sm',
    sidebarText: 'text-blue-50',
    sidebarMuted: 'text-blue-200/80',
    bannerGradient: 'from-blue-700/95 via-indigo-600/90 to-blue-800/90',
    bannerBg: 'bg-gradient-to-r from-blue-700 via-indigo-600 to-blue-800',
    bannerTextColor: 'text-white',
    bannerAccent: 'bg-amber-400 hover:bg-amber-300 text-slate-950',
    borderSubtle: 'border-blue-200',
    fontHeading: 'font-sans font-bold',
  },
  {
    id: 'sage-emerald',
    name: '2. Verde Pinar & Esmeralda Vital',
    tagline: 'Pedagogía Humanista, Vida y Crecimiento',
    description: 'Verde esmeralda fresco, salvia luminosa y acentos cítricos. Perfecto para una atmósfera cercana, vocacional y centrada en los valores.',
    primaryColor: '#059669',
    primaryBg: 'bg-emerald-600',
    accentBadge: 'bg-emerald-100 text-emerald-900 border-emerald-200',
    sidebarBg: 'bg-[#0e3526]',
    sidebarActiveBg: 'bg-emerald-500/25 text-white border-l-4 border-emerald-400 font-bold shadow-sm',
    sidebarText: 'text-emerald-50',
    sidebarMuted: 'text-emerald-200/80',
    bannerGradient: 'from-emerald-700/95 via-teal-700/90 to-emerald-900/90',
    bannerBg: 'bg-gradient-to-r from-emerald-700 via-teal-700 to-emerald-800',
    bannerTextColor: 'text-white',
    bannerAccent: 'bg-amber-300 hover:bg-amber-200 text-emerald-950',
    borderSubtle: 'border-emerald-200',
    fontHeading: 'font-sans font-bold',
  },
  {
    id: 'editorial-terracotta',
    name: '3. Terracota & Sol Mediterráneo',
    tagline: 'Calidez Humana, Tradición y Cercanía',
    description: 'Naranja teja brillante, arcilla cálida y acentos en miel dorada. Evoca los orígenes mediterráneos y el espíritu de familia Consolación.',
    primaryColor: '#ea580c',
    primaryBg: 'bg-orange-600',
    accentBadge: 'bg-orange-100 text-orange-900 border-orange-200',
    sidebarBg: 'bg-[#311c15]',
    sidebarActiveBg: 'bg-orange-500/25 text-white border-l-4 border-amber-400 font-bold shadow-sm',
    sidebarText: 'text-orange-50',
    sidebarMuted: 'text-orange-200/80',
    bannerGradient: 'from-orange-600/95 via-amber-600/90 to-rose-700/90',
    bannerBg: 'bg-gradient-to-r from-orange-600 via-amber-600 to-rose-700',
    bannerTextColor: 'text-white',
    bannerAccent: 'bg-amber-300 hover:bg-amber-200 text-orange-950',
    borderSubtle: 'border-orange-200',
    fontHeading: 'font-sans font-bold',
  },
  {
    id: 'violet-berry',
    name: '4. Arándano & Violeta Colegial',
    tagline: 'Creatividad, Distinción y Amabilidad',
    description: 'Púrpura vibrante, amatista suave y detalles melocotón. Aporta un diseño moderno, llamativo y muy agradable para trabajar muchas horas.',
    primaryColor: '#7c3aed',
    primaryBg: 'bg-violet-600',
    accentBadge: 'bg-purple-100 text-purple-900 border-purple-200',
    sidebarBg: 'bg-[#29173e]',
    sidebarActiveBg: 'bg-purple-500/25 text-white border-l-4 border-amber-400 font-bold shadow-sm',
    sidebarText: 'text-purple-50',
    sidebarMuted: 'text-purple-200/80',
    bannerGradient: 'from-purple-800/95 via-violet-700/90 to-indigo-800/90',
    bannerBg: 'bg-gradient-to-r from-purple-800 via-violet-700 to-indigo-800',
    bannerTextColor: 'text-white',
    bannerAccent: 'bg-amber-300 hover:bg-amber-200 text-purple-950',
    borderSubtle: 'border-purple-200',
    fontHeading: 'font-sans font-bold',
  }
];

const NAMES_POOL = [
  'Elena Ramos Morales', 'Marcos Valenzuela Soria', 'Sofía Navarro Beltrán', 'David Ortiz Cárdenas',
  'Lucía Méndez Garrido', 'Guillermo Sanz Piquer', 'Carmen Blanco Ruiz', 'Alejandro Gómez Navarro',
  'Ana Belén Torres Pastor', 'Javier Jimeno Herrero', 'Beatriz Pastor Gil', 'Carlos Valls Monzó',
  'María Dolores Giner', 'Vicente Martí Albiol', 'Pilar Sanchis Blasco', 'Fernando Almerich',
  'Teresa Carceller', 'Joaquín Sorolla Benítez', 'Inmaculada Conesa', 'Santiago Ruiz Picasso',
  'Cristina Vidal Sastre', 'Alberto Blasco Pla', 'Nuria Benlloch Font', 'Enrique Doménech',
  'Rosa María Morant', 'Salvador Gascó Marco', 'Amparo Estelles', 'Francisco Javier Piquer',
  'Dolores Cerdà', 'José Vicente Navarro', 'Montserrat Costa', 'Rafael Albiach',
  'Carmen Rosa Pastor', 'Miguel Ángel Soriano', 'Purificación Martí', 'Tomás Beltrán'
];

const SPECIALTIES_POOL = [
  { specialty: 'Matemáticas Avanzadas y Física', dept: 'Secundaria y Bachillerato', edu: 'Grado en Matemáticas + Máster Profesorado', tags: ['IB', 'Robótica'] },
  { specialty: 'Lengua Castellana y Literatura', dept: 'Secundaria y Bachillerato', edu: 'Lic. Filología Hispánica + Máster', tags: ['Debate', 'Teatro Escolar'] },
  { specialty: 'Educación Primaria Bilingüe', dept: 'Educación Primaria', edu: 'Grado en Magisterio Primaria Mención Inglés', tags: ['CLIL', 'ABP'] },
  { specialty: 'Orientación Educativa y Psicopedagogía', dept: 'Departamento de Orientación', edu: 'Lic. Psicología + Máster Orientación', tags: ['Diversidad', 'Mediación'] },
  { specialty: 'Educación Infantil & Psicomotricidad', dept: 'Educación Infantil', edu: 'Grado en Magisterio Infantil', tags: ['Montessori', 'Estimulación'] },
  { specialty: 'Tecnología, Programación & Robótica', dept: 'Área STEM & Nuevas Tecnologías', edu: 'Ingeniería Telecomunicaciones + Máster', tags: ['Arduino', 'Python'] },
  { specialty: 'Inglés & Segunda Lengua Extranjera', dept: 'Idiomas', edu: 'Grado en Estudios Ingleses + Máster', tags: ['Bilingüismo', 'Cambridge'] },
  { specialty: 'Geografía e Historia', dept: 'Secundaria y Bachillerato', edu: 'Grado en Historia + Máster', tags: ['Patrimonio', 'TIC'] }
];

const STAGES_POOL: Array<{ stage: Candidate['stage']; label: string }> = [
  { stage: 'revision', label: 'Revisión Curricular' },
  { stage: 'competencias', label: 'Cuestionario de Competencias' },
  { stage: 'entrevista', label: 'Entrevista Dirección' },
  { stage: 'simulacion', label: 'Simulación de Clase' },
  { stage: 'oferta', label: 'Oferta Final' },
  { stage: 'contratado', label: 'Incorporado / Contratado' },
  { stage: 'descartado', label: 'Descartado' }
];

const SOURCES_POOL: Candidate['source'][] = [
  'Portal Claustro', 'LinkedIn Educa', 'Recomendación Claustro', 'Máster Profesorado', 'Colegio Oficial'
];

export const MOCK_CANDIDATES: Candidate[] = [];

export const MOCK_VACANCIES: Vacancy[] = [];

export const MOCK_INTERVIEWS: InterviewEvent[] = [];

export const STAGE_DISTRIBUTION: Array<{ stage: string; count: number; percentage: number; color: string }> = [];

export const SOURCE_DISTRIBUTION: Array<{ source: string; count: number; percentage: number; color: string }> = [];

export const DEPARTMENT_STATS: Array<{ name: string; active: number; totalVacancies: number; applicants: number; progress: number }> = [];

