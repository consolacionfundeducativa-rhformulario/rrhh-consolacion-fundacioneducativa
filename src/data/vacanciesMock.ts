import { VacancyItem, VacancyStatus, VacancyEtapa } from '../types';

export interface SchoolOption {
  codigo: string;
  nombre: string;
  ciudad: string;
  zona?: string;
}

export const LISTA_COLEGIOS: SchoolOption[] = [
  { codigo: 'COL-ALC-01', nombre: 'Colegio "Puertolas Pardo"-L\'Alcora', ciudad: 'Alcora', zona: 'Levante' },
  { codigo: 'COL-BEN-07', nombre: 'Colegio Ntra. Sra. Consolación-Benicarlo', ciudad: 'Benicarló', zona: 'Levante' },
  { codigo: 'COL-BUR-04', nombre: 'Colegio Ntra. Sra. Consolación-Burriana', ciudad: 'Burriana', zona: 'Levante' },
  { codigo: 'COL-CAR-04', nombre: 'Colegio Ntra. Sra. Consolación-Caravaca de la Cruz', ciudad: 'Caravaca de la Cruz', zona: 'MURCIA' },
  { codigo: 'COL-CAS-02', nombre: 'Colegio Ntra. Sra. Consolación-Castellón', ciudad: 'Castellón de la Plana', zona: 'Levante' },
  { codigo: 'COL-CIU-06', nombre: 'Colegio Ntra. Sra. Consolación-Ciutadella', ciudad: 'Ciutadella de Menorca', zona: 'MENORCA' },
  { codigo: 'COL-ESP-07', nombre: 'Colegio Ntra. Sra. Consolación-Espinardo', ciudad: 'Espinardo', zona: 'MURCIA' },
  { codigo: 'COL-CEN-08', nombre: 'Sede Central Fundación Consolación-Madrid', ciudad: 'Madrid', zona: 'ZONA CENTRO' },
  { codigo: 'COL-MAD-01', nombre: 'Colegio Ntra. Sra. Consolación-Madrid', ciudad: 'Madrid - Chamartín', zona: 'ZONA CENTRO' },
  { codigo: 'COL-NUL-10', nombre: 'Colegio Ntra. Sra. Consolación-Nules', ciudad: 'Nules', zona: 'Levante' },
  { codigo: 'COL-OND-11', nombre: 'Colegio Ntra. Sra. Consolación-Onda', ciudad: 'Onda', zona: 'Levante' },
  { codigo: 'COL-QUI-12', nombre: 'Colegio Ntra. Sra. Consolación-Quintanar de la Orden', ciudad: 'Quintanar de la Orden', zona: 'ZONA CENTRO' },
  { codigo: 'COL-REU-08', nombre: 'Colegio Ntra. Sra. Consolación-Reus', ciudad: 'Reus', zona: 'TARRAGONA' },
  { codigo: 'COL-TOR-05', nombre: 'Colegio Ntra. Sra. Consolación-Tortosa', ciudad: 'Tortosa', zona: 'TARRAGONA' },
  { codigo: 'COL-VCA-06', nombre: 'Colegio Ntra. Sra. Consolación-Villacañas', ciudad: 'Villacañas', zona: 'ZONA CENTRO' },
  { codigo: 'COL-VIL-03', nombre: 'Colegio Ntra. Sra. Consolación-Vila-real', ciudad: 'Vila-real', zona: 'Levante' },
  { codigo: 'COL-VIN-17', nombre: 'Colegio Ntra. Sra. Consolación-Vinaròs', ciudad: 'Vinaròs', zona: 'Levante' },
  { codigo: 'COL-ZAR-18', nombre: 'Colegio Ntra. Sra. Consolación-Zaragoza', ciudad: 'Zaragoza', zona: 'ZARAGOZA' },
];

export const ASIGNATURAS_CATALOGO = [
  'Matemáticas y Matemáticas Aplicadas',
  'Física y Química',
  'Lengua Castellana y Literatura',
  'Biología y Geología',
  'Inglés (Lengua Extranjera - CLIL / Bilingüe)',
  'Francés (Segunda Lengua Extranjera)',
  'Valenciano / Catalán',
  'Geografía e Historia',
  'Filosofía y Valores Éticos',
  'Educación Física',
  'Educación Plástica, Visual y Dibujo Técnico',
  'Música',
  'Tecnología, Programación, IA y Robótica',
  'Religión Católica y Formación Cristiana',
  'Orientación Educativa y Psicopedagogía',
  'Pedagogía Terapéutica (PT) / Audición y Lenguaje (AL)',
  'Tutoría de Educación Infantil (0-6 años)',
  'Tutoría de Educación Primaria (Mención Inglés)',
  'Tutoría de Educación Primaria (Troncales)',
  'Ciencias Sociales y Ciencias Naturales (Primary)',
  'Otra / No Aplica'
];

export const SUBCATEGORIAS_PAS = [
  'Administración / Secretaría',
  'Recepción / Conserjería',
  'Mantenimiento / Servicios',
  'Limpieza / Servicios Generales',
  'Comedor / Servicios de alimentación',
  'Apoyo educativo / Servicios auxiliares',
  'Otros'
];

export const MOTIVOS_VACANTE = [
  'Baja larga duración',
  'Excedencia',
  'Jubilación / Prejubilación',
  'Reducción de jornada',
  'Relevo',
  'Nuevo puesto',
  'Otra'
];

export const MOTIVOS_COBERTURA = [
  'Interna',
  'Externa',
  'Temporal',
  'Otra'
];

export const CANALES_RECLUTAMIENTO = [
  'Canales institucionales',
  'Portal de empleo',
  'Antiguos alumnos',
  'Redes profesionales',
  'Otros'
];

export const RESPONSABLES_SELECCION = [
  { id: 'resp-1', nombre: 'Dña. María José Consolación', cargo: 'Directora de RRHH y Titularidad', email: 'mjosecondomina@colegiosconsolacion.com' },
  { id: 'resp-2', nombre: 'D. Carlos Herrero Sanchis', cargo: 'Coordinador General Pedagógico', email: 'cherrero@colegiosconsolacion.com' },
  { id: 'resp-3', nombre: 'Dña. Elena Soriano Valls', cargo: 'Responsable Dpto. Orientación', email: 'esoriano@colegiosconsolacion.com' },
  { id: 'resp-4', nombre: 'D. Ignacio Beltrán Pons', cargo: 'Coordinador de Selección y Pastoral', email: 'ibeltran@colegiosconsolacion.com' }
];

export const PRIORIDADES_CONFIG = {
  'Alta': {
    label: 'Alta Urgencia',
    badge: 'bg-rose-100 text-rose-800 border-rose-300 font-bold',
    dot: 'bg-rose-500'
  },
  'Media': {
    label: 'Media',
    badge: 'bg-amber-100 text-amber-800 border-amber-300 font-bold',
    dot: 'bg-amber-500'
  },
  'Normal': {
    label: 'Normal',
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-300 font-bold',
    dot: 'bg-emerald-500'
  }
};

export const VACANCY_STATUS_CONFIG: Record<
  VacancyStatus,
  { label: string; badge: string; dot: string; desc: string }
> = {
  'Abierta': {
    label: 'Abierta',
    badge: 'bg-emerald-100 text-emerald-950 border-emerald-300',
    dot: 'bg-emerald-500',
    desc: 'Publicada, recepción de CVs activa'
  },
  'En proceso': {
    label: 'En proceso',
    badge: 'bg-blue-100 text-blue-950 border-blue-300',
    dot: 'bg-blue-600',
    desc: 'Criba curricular y baremación en curso'
  },
  'Entrevista': {
    label: 'Entrevista',
    badge: 'bg-orange-100 text-orange-950 border-orange-300',
    dot: 'bg-orange-500',
    desc: 'Entrevistas y pruebas didácticas citadas'
  },
  'Descartada': {
    label: 'Descartada',
    badge: 'bg-neutral-200 text-neutral-800 border-neutral-300',
    dot: 'bg-neutral-500',
    desc: 'Cancelada o no continuada'
  },
  'Apto para otras vacantes': {
    label: 'Apto para otras vacantes',
    badge: 'bg-purple-100 text-purple-950 border-purple-300',
    dot: 'bg-purple-600',
    desc: 'Candidatos en bolsa de reserva'
  },
  'Finalista': {
    label: 'Finalista',
    badge: 'bg-amber-100 text-amber-950 border-amber-300',
    dot: 'bg-amber-500',
    desc: 'Última fase de deliberación colegiada'
  },
  'Decisión': {
    label: 'Decisión',
    badge: 'bg-[#f4ebe4] text-[#542d17] border-[#d8bead]',
    dot: 'bg-[#8a4a25]',
    desc: 'Deliberación con Dirección Titular'
  },
  'Incorporación': {
    label: 'Incorporación',
    badge: 'bg-teal-100 text-teal-950 border-teal-300',
    dot: 'bg-teal-600',
    desc: 'Firma de contrato y alta en claustro'
  },
  'Seguimiento': {
    label: 'Seguimiento',
    badge: 'bg-cyan-100 text-cyan-950 border-cyan-300',
    dot: 'bg-cyan-500',
    desc: 'Acompañamiento del tutor primer trimestre'
  },
  'Cerrada': {
    label: 'Cerrada',
    badge: 'bg-rose-100 text-rose-950 border-rose-300',
    dot: 'bg-rose-600',
    desc: 'Plaza formalmente cubierta y finalizada'
  }
};

export const INITIAL_VACANCIES: VacancyItem[] = [];

