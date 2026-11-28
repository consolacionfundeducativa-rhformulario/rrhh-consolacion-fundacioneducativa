import { VacancyEtapa } from '../types';

export interface SchoolRecord {
  id: string;
  codigo: string;
  nombre: string;
  ciudad: string;
  provincia: string;
  comunidadAutonoma: string;
  zona: string;
  direccion: string;
  telefono: string;
  tutorRrhhNombre: string;
  tutorRrhhEmail: string;
  etapasImpartidas: VacancyEtapa[];
  driveFolderUrl: string;
  totalDocentes: number;
  activo: boolean;
}

export interface ColegiosZonaConfig {
  id: string;
  nombre: string;
  descripcion: string;
  incluye: string;
  badgeClass: string;
}

export const COLEGIOS_ZONAS: ColegiosZonaConfig[] = [
  {
    id: 'Levante',
    nombre: 'Levante',
    descripcion: 'Levante (incluye Provincia Castellón)',
    incluye: 'Provincia Castellón (l\'Alcora, Benicarló, Burriana, Castellón de la Plana, Nules, Onda, Vila-real, Vinaròs)',
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-300'
  },
  {
    id: 'MURCIA',
    nombre: 'MURCIA',
    descripcion: 'MURCIA (incluye Caravaca y Espinardo)',
    incluye: 'Caravaca de la Cruz y Espinardo',
    badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-300'
  },
  {
    id: 'ZONA CENTRO',
    nombre: 'ZONA CENTRO',
    descripcion: 'ZONA CENTRO (incluye Madrid, Quintanar de la Orden y Villacañas)',
    incluye: 'Madrid (Chamartín), Quintanar de la Orden y Villacañas',
    badgeClass: 'bg-blue-100 text-blue-900 border-blue-300'
  },
  {
    id: 'Sede',
    nombre: 'SEDE',
    descripcion: 'SEDE Fundación Educativa',
    incluye: 'SEDE Fundación Educativa Consolación',
    badgeClass: 'bg-indigo-100 text-indigo-900 border-indigo-300'
  },
  {
    id: 'ZARAGOZA',
    nombre: 'ZARAGOZA',
    descripcion: 'ZARAGOZA',
    incluye: 'Colegio Zaragoza',
    badgeClass: 'bg-violet-100 text-violet-900 border-violet-300'
  },
  {
    id: 'MENORCA',
    nombre: 'MENORCA',
    descripcion: 'MENORCA',
    incluye: 'Colegio Ciutadella de Menorca',
    badgeClass: 'bg-cyan-100 text-cyan-900 border-cyan-300'
  },
  {
    id: 'TARRAGONA',
    nombre: 'TARRAGONA',
    descripcion: 'TARRAGONA (incluye Reus y Tortosa)',
    incluye: 'Reus y Tortosa',
    badgeClass: 'bg-rose-100 text-rose-900 border-rose-300'
  }
];

export const INITIAL_SCHOOLS: SchoolRecord[] = [
  {
    id: 'col-01',
    codigo: '01',
    nombre: 'Colegio "Puertolas Pardo"-L\'Alcora',
    ciudad: 'Alcora',
    provincia: 'Castellón',
    comunidadAutonoma: 'Comunidad Valenciana',
    zona: 'Levante',
    direccion: 'Carrer de les Eres, 12, 12110 l\'Alcora (Castellón)',
    telefono: '964 36 01 54',
    tutorRrhhNombre: 'Dña. María José Martí',
    tutorRrhhEmail: 'rrhh.alcora@colegiosconsolacion.com',
    etapasImpartidas: ['INF', 'PRIM', 'SEC', 'PAS'],
    driveFolderUrl: 'https://drive.google.com/drive/folders/consolacion-alcora',
    totalDocentes: 38,
    activo: true
  },
  {
    id: 'col-02',
    codigo: '02',
    nombre: 'Colegio Ntra. Sra. Consolación-Benicarlo',
    ciudad: 'Benicarló',
    provincia: 'Castellón',
    comunidadAutonoma: 'Comunidad Valenciana',
    zona: 'Levante',
    direccion: 'Carrer de la Mare de Déu dels Dolors, 14, 12580 Benicarló (Castellón)',
    telefono: '964 47 12 30',
    tutorRrhhNombre: 'D. Vicente Forcadell',
    tutorRrhhEmail: 'rrhh.benicarlo@colegiosconsolacion.com',
    etapasImpartidas: ['AULA_03', 'INF', 'PRIM', 'SEC', 'PAS'],
    driveFolderUrl: 'https://drive.google.com/drive/folders/consolacion-benicarlo',
    totalDocentes: 45,
    activo: true
  },
  {
    id: 'col-03',
    codigo: '03',
    nombre: 'Colegio Ntra. Sra. Consolación-Burriana',
    ciudad: 'Burriana',
    provincia: 'Castellón',
    comunidadAutonoma: 'Comunidad Valenciana',
    zona: 'Levante',
    direccion: 'Carrer del Treball, 15, 12530 Burriana (Castellón)',
    telefono: '964 51 03 82',
    tutorRrhhNombre: 'Dña. Laura Ramos Valls',
    tutorRrhhEmail: 'rrhh.burriana@colegiosconsolacion.com',
    etapasImpartidas: ['INF', 'PRIM', 'SEC', 'BACH', 'PAS'],
    driveFolderUrl: 'https://drive.google.com/drive/folders/consolacion-burriana',
    totalDocentes: 52,
    activo: true
  },
  {
    id: 'col-04',
    codigo: '04',
    nombre: 'Colegio Ntra. Sra. Consolación-Caravaca de la Cruz',
    ciudad: 'Caravaca de la Cruz',
    provincia: 'Murcia',
    comunidadAutonoma: 'Región de Murcia',
    zona: 'MURCIA',
    direccion: 'Calle Gregorio Javier, 2, 30400 Caravaca de la Cruz (Murcia)',
    telefono: '968 70 82 14',
    tutorRrhhNombre: 'D. Juan Pedro Navarro',
    tutorRrhhEmail: 'rrhh.caravaca@colegiosconsolacion.com',
    etapasImpartidas: ['AULA_03', 'INF', 'PRIM', 'SEC', 'PAS'],
    driveFolderUrl: 'https://drive.google.com/drive/folders/consolacion-caravaca',
    totalDocentes: 42,
    activo: true
  },
  {
    id: 'col-05',
    codigo: '05',
    nombre: 'Colegio Ntra. Sra. Consolación-Castellón',
    ciudad: 'Castellón de la Plana',
    provincia: 'Castellón',
    comunidadAutonoma: 'Comunidad Valenciana',
    zona: 'Levante',
    direccion: 'Carrer d\'Enmig, 120, 12001 Castelló de la Plana',
    telefono: '964 22 41 50',
    tutorRrhhNombre: 'Dña. Cristina Vidal Miralles',
    tutorRrhhEmail: 'rrhh.castellon@colegiosconsolacion.com',
    etapasImpartidas: ['INF', 'PRIM', 'SEC', 'BACH', 'PAS'],
    driveFolderUrl: 'https://drive.google.com/drive/folders/consolacion-castellon',
    totalDocentes: 64,
    activo: true
  },
  {
    id: 'col-06',
    codigo: '06',
    nombre: 'Colegio Ntra. Sra. Consolación-Ciutadella',
    ciudad: 'Ciutadella de Menorca',
    provincia: 'Illes Balears',
    comunidadAutonoma: 'Illes Balears',
    zona: 'MENORCA',
    direccion: 'Carrer de Sant Jeroni, 8, 07760 Ciutadella de Menorca',
    telefono: '971 38 11 65',
    tutorRrhhNombre: 'Dña. Antonia Bosch Pons',
    tutorRrhhEmail: 'rrhh.menorca@colegiosconsolacion.com',
    etapasImpartidas: ['INF', 'PRIM', 'SEC', 'PAS'],
    driveFolderUrl: 'https://drive.google.com/drive/folders/consolacion-ciutadella',
    totalDocentes: 36,
    activo: true
  },
  {
    id: 'col-07',
    codigo: '07',
    nombre: 'Colegio Ntra. Sra. Consolación-Espinardo',
    ciudad: 'Espinardo',
    provincia: 'Murcia',
    comunidadAutonoma: 'Región de Murcia',
    zona: 'MURCIA',
    direccion: 'Calle Mayor, 142, 30100 Espinardo (Murcia)',
    telefono: '968 83 04 22',
    tutorRrhhNombre: 'D. Francisco Alarcón Gómez',
    tutorRrhhEmail: 'rrhh.espinardo@colegiosconsolacion.com',
    etapasImpartidas: ['INF', 'PRIM', 'SEC', 'PAS'],
    driveFolderUrl: 'https://drive.google.com/drive/folders/consolacion-espinardo',
    totalDocentes: 40,
    activo: true
  },
  {
    id: 'col-08',
    codigo: '08',
    nombre: 'Sede Central Fundación Consolación-Madrid',
    ciudad: 'Madrid',
    provincia: 'Madrid',
    comunidadAutonoma: 'Comunidad de Madrid',
    zona: 'Sede',
    direccion: 'Calle Madre María Rosa Molas, 4, 28036 Madrid',
    telefono: '91 350 48 00',
    tutorRrhhNombre: 'Dña. Elena Santos Ruiz (Directora RRHH)',
    tutorRrhhEmail: 'seleccion@fundacionconsolacion.com',
    etapasImpartidas: ['INF', 'PRIM', 'SEC', 'BACH', 'PAS'],
    driveFolderUrl: 'https://drive.google.com/drive/folders/sede-central-consolacion',
    totalDocentes: 15,
    activo: true
  },
  {
    id: 'col-09',
    codigo: '09',
    nombre: 'Colegio Ntra. Sra. Consolación-Madrid',
    ciudad: 'Madrid',
    provincia: 'Madrid',
    comunidadAutonoma: 'Comunidad de Madrid',
    zona: 'ZONA CENTRO',
    direccion: 'Calle Pintor Ribera, 8, 28016 Madrid (Chamartín)',
    telefono: '91 457 23 18',
    tutorRrhhNombre: 'D. Carlos Herrero Pascual',
    tutorRrhhEmail: 'rrhh.madrid@colegiosconsolacion.com',
    etapasImpartidas: ['AULA_03', 'INF', 'PRIM', 'SEC', 'BACH', 'PAS'],
    driveFolderUrl: 'https://drive.google.com/drive/folders/consolacion-chamartin',
    totalDocentes: 75,
    activo: true
  },
  {
    id: 'col-10',
    codigo: '10',
    nombre: 'Colegio Ntra. Sra. Consolación-Nules',
    ciudad: 'Nules',
    provincia: 'Castellón',
    comunidadAutonoma: 'Comunidad Valenciana',
    zona: 'Levante',
    direccion: 'Calle San Bartolomé, 36, 12520 Nules (Castellón)',
    telefono: '964 67 02 91',
    tutorRrhhNombre: 'Dña. Mónica Ripollés',
    tutorRrhhEmail: 'rrhh.nules@colegiosconsolacion.com',
    etapasImpartidas: ['INF', 'PRIM', 'SEC', 'PAS'],
    driveFolderUrl: 'https://drive.google.com/drive/folders/consolacion-nules',
    totalDocentes: 34,
    activo: true
  },
  {
    id: 'col-11',
    codigo: '11',
    nombre: 'Colegio Ntra. Sra. Consolación-Onda',
    ciudad: 'Onda',
    provincia: 'Castellón',
    comunidadAutonoma: 'Comunidad Valenciana',
    zona: 'Levante',
    direccion: 'Avinguda del País Valencià, 58, 12200 Onda (Castellón)',
    telefono: '964 60 03 12',
    tutorRrhhNombre: 'D. Ramón Gimeno Prades',
    tutorRrhhEmail: 'rrhh.onda@colegiosconsolacion.com',
    etapasImpartidas: ['INF', 'PRIM', 'SEC', 'PAS'],
    driveFolderUrl: 'https://drive.google.com/drive/folders/consolacion-onda',
    totalDocentes: 48,
    activo: true
  },
  {
    id: 'col-12',
    codigo: '12',
    nombre: 'Colegio Ntra. Sra. Consolación-Quintanar de la Orden',
    ciudad: 'Quintanar de la Orden',
    provincia: 'Toledo',
    comunidadAutonoma: 'Castilla-La Mancha',
    zona: 'ZONA CENTRO',
    direccion: 'Calle Concepción, 24, 45800 Quintanar de la Orden (Toledo)',
    telefono: '925 18 01 44',
    tutorRrhhNombre: 'Dña. Teresa Gómez Zarco',
    tutorRrhhEmail: 'rrhh.quintanar@colegiosconsolacion.com',
    etapasImpartidas: ['INF', 'PRIM', 'SEC', 'PAS'],
    driveFolderUrl: 'https://drive.google.com/drive/folders/consolacion-quintanar',
    totalDocentes: 39,
    activo: true
  },
  {
    id: 'col-13',
    codigo: '13',
    nombre: 'Colegio Ntra. Sra. Consolación-Reus',
    ciudad: 'Reus',
    provincia: 'Tarragona',
    comunidadAutonoma: 'Cataluña',
    zona: 'TARRAGONA',
    direccion: 'Carrer de la Mare Molas, 35, 43202 Reus (Tarragona)',
    telefono: '977 31 16 00',
    tutorRrhhNombre: 'D. Jordi Solé Barberà',
    tutorRrhhEmail: 'rrhh.reus@colegiosconsolacion.com',
    etapasImpartidas: ['INF', 'PRIM', 'SEC', 'FP', 'PAS'],
    driveFolderUrl: 'https://drive.google.com/drive/folders/consolacion-reus',
    totalDocentes: 58,
    activo: true
  },
  {
    id: 'col-14',
    codigo: '14',
    nombre: 'Colegio Ntra. Sra. Consolación-Tortosa',
    ciudad: 'Tortosa',
    provincia: 'Tarragona',
    comunidadAutonoma: 'Cataluña',
    zona: 'TARRAGONA',
    direccion: 'Carrer de la Mare Rosa Molas, 1, 43500 Tortosa (Tarragona)',
    telefono: '977 44 04 50',
    tutorRrhhNombre: 'Dña. Montserrat Curto',
    tutorRrhhEmail: 'rrhh.tortosa@colegiosconsolacion.com',
    etapasImpartidas: ['INF', 'PRIM', 'SEC', 'BACH', 'CFGM', 'PAS'],
    driveFolderUrl: 'https://drive.google.com/drive/folders/consolacion-tortosa',
    totalDocentes: 66,
    activo: true
  },
  {
    id: 'col-15',
    codigo: '15',
    nombre: 'Colegio Ntra. Sra. Consolación-Villacañas',
    ciudad: 'Villacañas',
    provincia: 'Toledo',
    comunidadAutonoma: 'Castilla-La Mancha',
    zona: 'ZONA CENTRO',
    direccion: 'Calle Tirez, 19, 45860 Villacañas (Toledo)',
    telefono: '925 16 02 88',
    tutorRrhhNombre: 'D. Ángel Moreno Sesmero',
    tutorRrhhEmail: 'rrhh.villacanas@colegiosconsolacion.com',
    etapasImpartidas: ['INF', 'PRIM', 'SEC', 'PAS'],
    driveFolderUrl: 'https://drive.google.com/drive/folders/consolacion-villacanas',
    totalDocentes: 37,
    activo: true
  },
  {
    id: 'col-16',
    codigo: '16',
    nombre: 'Colegio Ntra. Sra. Consolación-Vila-real',
    ciudad: 'Vila-real',
    provincia: 'Castellón',
    comunidadAutonoma: 'Comunidad Valenciana',
    zona: 'Levante',
    direccion: 'Avinguda de Pius XII, 40, 12540 Vila-real (Castellón)',
    telefono: '964 52 05 16',
    tutorRrhhNombre: 'Dña. Beatriz Llorens Vilar',
    tutorRrhhEmail: 'rrhh.vilareal@colegiosconsolacion.com',
    etapasImpartidas: ['AULA_03', 'INF', 'PRIM', 'SEC', 'BACH', 'PAS'],
    driveFolderUrl: 'https://drive.google.com/drive/folders/consolacion-vilareal',
    totalDocentes: 60,
    activo: true
  },
  {
    id: 'col-17',
    codigo: '17',
    nombre: 'Colegio Ntra. Sra. Consolación-Vinaròs',
    ciudad: 'Vinaròs',
    provincia: 'Castellón',
    comunidadAutonoma: 'Comunidad Valenciana',
    zona: 'Levante',
    direccion: 'Passeig de Ribera, 15, 12500 Vinaròs (Castellón)',
    telefono: '964 45 10 74',
    tutorRrhhNombre: 'Dña. Sara Albiol Querol',
    tutorRrhhEmail: 'rrhh.vinaros@colegiosconsolacion.com',
    etapasImpartidas: ['INF', 'PRIM', 'SEC', 'PAS'],
    driveFolderUrl: 'https://drive.google.com/drive/folders/consolacion-vinaros',
    totalDocentes: 44,
    activo: true
  },
  {
    id: 'col-18',
    codigo: '18',
    nombre: 'Colegio Ntra. Sra. Consolación-Zaragoza',
    ciudad: 'Zaragoza',
    provincia: 'Zaragoza',
    comunidadAutonoma: 'Aragón',
    zona: 'ZARAGOZA',
    direccion: 'Calle San Juan de la Peña, 137, 50015 Zaragoza',
    telefono: '976 52 40 11',
    tutorRrhhNombre: 'D. Javier Martínez Calvo',
    tutorRrhhEmail: 'rrhh.zaragoza@colegiosconsolacion.com',
    etapasImpartidas: ['INF', 'PRIM', 'SEC', 'BACH', 'PAS'],
    driveFolderUrl: 'https://drive.google.com/drive/folders/consolacion-zaragoza',
    totalDocentes: 56,
    activo: true
  }
];

export interface DropdownItem {
  id: string;
  name: string;
  category: string;
  order: number;
  active: boolean;
  notes?: string;
  etapasIds?: string[];
}

export const INITIAL_DROPDOWNS_DATA: Record<string, DropdownItem[]> = {
  asignaturas: [
    { id: 'asig-1', name: 'Matemáticas y Matemáticas Aplicadas', category: 'asignaturas', order: 1, active: true },
    { id: 'asig-2', name: 'Lengua Castellana y Literatura', category: 'asignaturas', order: 2, active: true },
    { id: 'asig-3', name: 'Física y Química', category: 'asignaturas', order: 3, active: true },
    { id: 'asig-4', name: 'Biología y Geología', category: 'asignaturas', order: 4, active: true },
    { id: 'asig-5', name: 'Lengua Extranjera: Inglés', category: 'asignaturas', order: 5, active: true },
    { id: 'asig-6', name: 'Lengua Extranjera: Francés', category: 'asignaturas', order: 6, active: true },
    { id: 'asig-7', name: 'Geografía e Historia', category: 'asignaturas', order: 7, active: true },
    { id: 'asig-8', name: 'Filosofía y Valores Éticos', category: 'asignaturas', order: 8, active: true },
    { id: 'asig-9', name: 'Religión Católica y Moral', category: 'asignaturas', order: 9, active: true },
    { id: 'asig-10', name: 'Educación Física y Psicomotricidad', category: 'asignaturas', order: 10, active: true },
    { id: 'asig-11', name: 'Educación Plástica, Visual y Audiovisual', category: 'asignaturas', order: 11, active: true },
    { id: 'asig-12', name: 'Música', category: 'asignaturas', order: 12, active: true },
    { id: 'asig-13', name: 'Tecnología, Programación y Robótica', category: 'asignaturas', order: 13, active: true },
    { id: 'asig-14', name: 'Orientación Educativa y Psicopedagogía', category: 'asignaturas', order: 14, active: true },
    { id: 'asig-15', name: 'Latín y Cultura Clásica', category: 'asignaturas', order: 15, active: false }
  ],
  etapas: [
    { id: 'et-8', name: 'Aula Infantil (0-3)', category: 'etapas', order: 1, active: true },
    { id: 'et-1', name: 'Educación Infantil (INF)', category: 'etapas', order: 2, active: true },
    { id: 'et-2', name: 'Educación Primaria (PRIM)', category: 'etapas', order: 3, active: true },
    { id: 'et-3', name: 'Educación Secundaria Obligatoria (SEC)', category: 'etapas', order: 4, active: true },
    { id: 'et-4', name: 'Bachillerato (BACH)', category: 'etapas', order: 5, active: true },
    { id: 'et-6', name: 'Ciclos Form. Grado Medio (CFGM - Tortosa)', category: 'etapas', order: 6, active: true },
    { id: 'et-7', name: 'Formación Profesional (FP - Reus)', category: 'etapas', order: 7, active: true },
    { id: 'et-5', name: 'Personal de Administración y Servicios (PAS)', category: 'etapas', order: 8, active: true }
  ],
  examinadores: [
    { id: 'ex-1', name: 'Dra. María José Consolación (Tribunal Central - Titular)', category: 'examinadores', order: 1, active: true },
    { id: 'ex-2', name: 'Hna. Margarita Pons (Tribunal Baleares)', category: 'examinadores', order: 2, active: true },
    { id: 'ex-3', name: 'D. Pau Forcadell (Tribunal Cataluña / Tortosa)', category: 'examinadores', order: 3, active: true },
    { id: 'ex-4', name: 'Dña. Montserrat Rovira (Tribunal Reus)', category: 'examinadores', order: 4, active: true },
    { id: 'ex-5', name: 'D. Carlos Herrero Sanchis (Tribunal Levante / Castellón)', category: 'examinadores', order: 5, active: true },
    { id: 'ex-6', name: 'Dña. Beatriz Gómez (Tribunal Murcia / Espinardo)', category: 'examinadores', order: 6, active: true },
    { id: 'ex-7', name: 'D. Andrés Raboso (Tribunal La Mancha)', category: 'examinadores', order: 7, active: true },
    { id: 'ex-8', name: 'Comisión Pedagógica Titular Externa', category: 'examinadores', order: 8, active: true }
  ],
  pasSubcategorias: [
    { id: 'pas-1', name: 'Administración y Contabilidad', category: 'pasSubcategorias', order: 1, active: true },
    { id: 'pas-2', name: 'Secretaría Académica', category: 'pasSubcategorias', order: 2, active: true },
    { id: 'pas-3', name: 'Recepción, Información y Portería', category: 'pasSubcategorias', order: 3, active: true },
    { id: 'pas-4', name: 'Mantenimiento, Obras e Instalaciones', category: 'pasSubcategorias', order: 4, active: true },
    { id: 'pas-5', name: 'Limpieza y Desinfección', category: 'pasSubcategorias', order: 5, active: true },
    { id: 'pas-6', name: 'Cocina, Comedor y Hostelería', category: 'pasSubcategorias', order: 6, active: true },
    { id: 'pas-7', name: 'Monitores de Apoyo y Guardería Matinal', category: 'pasSubcategorias', order: 7, active: true },
    { id: 'pas-8', name: 'Vetllador', category: 'pasSubcategorias', order: 8, active: true },
    { id: 'pas-9', name: 'Educador Social', category: 'pasSubcategorias', order: 9, active: true }
  ],
  motivosVacante: [
    { id: 'mot-1', name: 'Jubilación ordinaria / Anticipada', category: 'motivosVacante', order: 1, active: true },
    { id: 'mot-2', name: 'Incapacidad Temporal (IT) / Baja larga duración', category: 'motivosVacante', order: 2, active: true },
    { id: 'mot-3', name: 'Excedencia por cuidado de hijos / familiares', category: 'motivosVacante', order: 3, active: true },
    { id: 'mot-4', name: 'Reducción de jornada por guarda legal', category: 'motivosVacante', order: 4, active: true },
    { id: 'mot-5', name: 'Contrato de relevo / Jubilación parcial', category: 'motivosVacante', order: 5, active: true },
    { id: 'mot-6', name: 'Creación de nueva unidad concertada / Nuevo puesto', category: 'motivosVacante', order: 6, active: true },
    { id: 'mot-7', name: 'Baja voluntaria / Renuncia', category: 'motivosVacante', order: 7, active: true }
  ],
  motivosCobertura: [
    { id: 'cob-1', name: 'Convocatoria externa ordinaria', category: 'motivosCobertura', order: 1, active: true },
    { id: 'cob-2', name: 'Promoción interna / Movilidad de claustro', category: 'motivosCobertura', order: 2, active: true },
    { id: 'cob-3', name: 'Sustitución temporal / Interinidad urgente', category: 'motivosCobertura', order: 3, active: true },
    { id: 'cob-4', name: 'Comisión de servicios pastoral', category: 'motivosCobertura', order: 4, active: true }
  ],
  canalesReclutamiento: [
    { id: 'can-1', name: 'Portal Oficial Claustro · Red Consolación', category: 'canalesReclutamiento', order: 1, active: true },
    { id: 'can-2', name: 'Recomendación de Dirección / Claustro', category: 'canalesReclutamiento', order: 2, active: true },
    { id: 'can-3', name: 'Portales de Empleo Educativo (Colejobs, Magisnet)', category: 'canalesReclutamiento', order: 3, active: true },
    { id: 'can-4', name: 'Convenio Máster Universitario de Profesorado', category: 'canalesReclutamiento', order: 4, active: true },
    { id: 'can-5', name: 'Asociación de Antiguos Alumnos (Alumni)', category: 'canalesReclutamiento', order: 5, active: true },
    { id: 'can-6', name: 'Redes Profesionales (LinkedIn Educa)', category: 'canalesReclutamiento', order: 6, active: true }
  ],
  titulacionesIdiomas: [
    { id: 'idi-1', name: 'Inglés: B2 First (Cambridge / Aptis / Trinity)', category: 'titulacionesIdiomas', order: 1, active: true },
    { id: 'idi-2', name: 'Inglés: C1 Advanced (Habilitación Bilingüe)', category: 'titulacionesIdiomas', order: 2, active: true },
    { id: 'idi-3', name: 'Inglés: C2 Proficiency (Nivel Nativo/Bilingüe)', category: 'titulacionesIdiomas', order: 3, active: true },
    { id: 'idi-4', name: 'Francés: B1 / B2 DELF', category: 'titulacionesIdiomas', order: 4, active: true },
    { id: 'idi-5', name: 'Valenciano/Catalán: Certificat de Capacitació C1', category: 'titulacionesIdiomas', order: 5, active: true },
    { id: 'idi-6', name: 'Español como Lengua Extranjera (DELE / SIELE)', category: 'titulacionesIdiomas', order: 6, active: true }
  ]
};

export const INITIAL_DROPDOWN_CATEGORY_LABELS: Record<string, string> = {
  asignaturas: '1. Asignaturas y Materias',
  etapas: '2. Etapas Educativas',
  examinadores: '3. Examinadores / Tribunal',
  pasSubcategorias: '4. Perfiles y PAS',
  motivosVacante: '5. Motivos de Vacante',
  motivosCobertura: '6. Motivos de Cobertura',
  canalesReclutamiento: '7. Canales de Captación',
  titulacionesIdiomas: '8. Niveles de Idiomas',
};

export interface DropdownSettingsBundle {
  data: Record<string, DropdownItem[]>;
  labels: Record<string, string>;
  updatedAt?: string;
}

export interface TaxonomyColorSetting {
  id: string;
  name: string;
  type: 'etapa' | 'estado' | 'zona' | 'examinador';
  hex: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
}

export const INITIAL_TAXONOMY_COLORS: TaxonomyColorSetting[] = [
  // Etapas (Aula Infantil 0-3 la primera)
  { id: 'tax-aula03', name: 'Aula Infantil (0-3)', type: 'etapa', hex: '#ec4899', bgClass: 'bg-pink-100', textClass: 'text-pink-900', borderClass: 'border-pink-300' },
  { id: 'tax-inf', name: 'Educación Infantil (INF)', type: 'etapa', hex: '#f43f5e', bgClass: 'bg-rose-100', textClass: 'text-rose-900', borderClass: 'border-rose-300' },
  { id: 'tax-prim', name: 'Educación Primaria (PRIM)', type: 'etapa', hex: '#10b981', bgClass: 'bg-emerald-100', textClass: 'text-emerald-900', borderClass: 'border-emerald-300' },
  { id: 'tax-sec', name: 'Educación Secundaria (SEC)', type: 'etapa', hex: '#2563eb', bgClass: 'bg-sky-100', textClass: 'text-sky-900', borderClass: 'border-sky-300' },
  { id: 'tax-bach', name: 'Bachillerato (BACH)', type: 'etapa', hex: '#7c3aed', bgClass: 'bg-indigo-100', textClass: 'text-indigo-900', borderClass: 'border-indigo-300' },
  { id: 'tax-cfgm', name: 'Ciclos Form. Grado Medio (CFGM - Tortosa)', type: 'etapa', hex: '#f97316', bgClass: 'bg-orange-100', textClass: 'text-orange-900', borderClass: 'border-orange-300' },
  { id: 'tax-fp', name: 'Formación Profesional (FP - Reus)', type: 'etapa', hex: '#8b5cf6', bgClass: 'bg-violet-100', textClass: 'text-violet-900', borderClass: 'border-violet-300' },
  { id: 'tax-pas', name: 'Personal de Servicios (PAS)', type: 'etapa', hex: '#0d9488', bgClass: 'bg-teal-100', textClass: 'text-teal-900', borderClass: 'border-teal-300' },

  // Estados
  { id: 'tax-est-proceso', name: 'En Proceso / Abierto', type: 'estado', hex: '#3b82f6', bgClass: 'bg-blue-100', textClass: 'text-blue-900', borderClass: 'border-blue-300' },
  { id: 'tax-est-entrevista', name: 'Entrevistado / Pruebas', type: 'estado', hex: '#f59e0b', bgClass: 'bg-amber-100', textClass: 'text-amber-900', borderClass: 'border-amber-300' },
  { id: 'tax-est-apto', name: 'Apto (Bolsa de Claustro)', type: 'estado', hex: '#8b5cf6', bgClass: 'bg-purple-100', textClass: 'text-purple-900', borderClass: 'border-purple-300' },
  { id: 'tax-est-contratado', name: 'Contratado / Incorporado', type: 'estado', hex: '#16a34a', bgClass: 'bg-emerald-100', textClass: 'text-emerald-900', borderClass: 'border-emerald-300' },
  { id: 'tax-est-descartado', name: 'Descartado / Archivo', type: 'estado', hex: '#64748b', bgClass: 'bg-neutral-200', textClass: 'text-neutral-800', borderClass: 'border-neutral-300' },

  // Examinadores y Tribunal Evaluador
  { id: 'tax-ex-1', name: 'Dra. María José Consolación (Tribunal Central)', type: 'examinador', hex: '#0284c7', bgClass: 'bg-sky-100', textClass: 'text-sky-950', borderClass: 'border-sky-300' },
  { id: 'tax-ex-2', name: 'Hna. Margarita Pons (Tribunal Baleares)', type: 'examinador', hex: '#9333ea', bgClass: 'bg-purple-100', textClass: 'text-purple-950', borderClass: 'border-purple-300' },
  { id: 'tax-ex-3', name: 'D. Pau Forcadell (Tribunal Cataluña / Tortosa)', type: 'examinador', hex: '#ea580c', bgClass: 'bg-amber-100', textClass: 'text-amber-950', borderClass: 'border-amber-300' },
  { id: 'tax-ex-4', name: 'Dña. Montserrat Rovira (Tribunal Reus)', type: 'examinador', hex: '#059669', bgClass: 'bg-emerald-100', textClass: 'text-emerald-950', borderClass: 'border-emerald-300' },
  { id: 'tax-ex-5', name: 'D. Carlos Herrero (Tribunal Levante)', type: 'examinador', hex: '#2563eb', bgClass: 'bg-blue-100', textClass: 'text-blue-950', borderClass: 'border-blue-300' },
  { id: 'tax-ex-6', name: 'Dña. Beatriz Gómez (Tribunal Murcia)', type: 'examinador', hex: '#d97706', bgClass: 'bg-yellow-100', textClass: 'text-yellow-950', borderClass: 'border-yellow-300' },
  { id: 'tax-ex-7', name: 'Tribunal Colegiado Externo', type: 'examinador', hex: '#4f46e5', bgClass: 'bg-indigo-100', textClass: 'text-indigo-950', borderClass: 'border-indigo-300' }
];

export interface GoogleIntegrationSettings {
  driveFolderRootId: string;
  driveFolderRootUrl: string;
  googleFormId: string;
  googleFormUrl: string;
  googleFormResponderUrl: string;
  linkedSheetId: string;
  linkedSheetUrl: string;
  autoSyncEnabled: boolean;
  syncIntervalSeconds: number;
  webhookUrl: string;
  expedientePrefijo: string;
  expedienteFormato: string;
  ultimoNumeroEmitido: number;
  siguienteNumero: string;
  syncEstado: 'Sincronizado' | 'Pendiente' | 'Error';
  ultimaSincronizacion: string;
}

export const INITIAL_GOOGLE_SETTINGS: GoogleIntegrationSettings = {
  driveFolderRootId: '1KCdGQnnyx4KQi4sJptFvyoCpdZsS9jVq',
  driveFolderRootUrl: 'https://drive.google.com/drive/folders/1KCdGQnnyx4KQi4sJptFvyoCpdZsS9jVq',
  googleFormId: '1Y1aQBCk-nWzGs58-7xUS172Rx2v1EjkvzNmswxHJQ2k',
  googleFormUrl: 'https://docs.google.com/forms/d/1Y1aQBCk-nWzGs58-7xUS172Rx2v1EjkvzNmswxHJQ2k/edit',
  googleFormResponderUrl: '',
  linkedSheetId: '',
  linkedSheetUrl: '',
  autoSyncEnabled: false,
  syncIntervalSeconds: 0,
  webhookUrl: '',
  expedientePrefijo: '2026',
  expedienteFormato: '00/YYYY',
  ultimoNumeroEmitido: 0,
  siguienteNumero: '01/2026',
  syncEstado: 'Pendiente',
  ultimaSincronizacion: 'Pendiente de conexión Workspace'
};

export type UserRoleType =
  | 'Superadministrador'
  | 'Gestor Selección'
  | 'Director Pedagógico'
  | 'Evaluador Tribunal';

export interface UserRoleDefinition {
  rol: UserRoleType;
  shortDesc: string;
  scopeSummary: string;
  badgeClass: string;
}

export const USER_ROLE_DEFINITIONS: UserRoleDefinition[] = [
  {
    rol: 'Superadministrador',
    shortDesc: 'Control total del sistema, ajustes, usuarios y todos los centros.',
    scopeSummary: 'Acceso completo a Fundación, Ajustes y Selección',
    badgeClass: 'bg-teal-50 text-teal-900 border-teal-200',
  },
  {
    rol: 'Gestor Selección',
    shortDesc: 'Gestión integral de candidatos, vacantes, cribas e informes.',
    scopeSummary: 'Candidatos, Vacantes, Informes y Búsqueda avanzada',
    badgeClass: 'bg-blue-50 text-blue-900 border-blue-200',
  },
  {
    rol: 'Director Pedagógico',
    shortDesc: 'Seguimiento de vacantes, entrevistas y candidatos de sus centros.',
    scopeSummary: 'Gestión y evaluación en centros asignados',
    badgeClass: 'bg-indigo-50 text-indigo-900 border-indigo-200',
  },
  {
    rol: 'Evaluador Tribunal',
    shortDesc: 'Valoración de expedientes, entrevistas y notas de tribunal.',
    scopeSummary: 'Consulta y evaluación de candidatos asignados',
    badgeClass: 'bg-amber-50 text-amber-900 border-amber-200',
  },
];

export interface UserPermissionItem {
  id: string;
  nombre: string;
  email: string;
  rol: UserRoleType;
  centrosAsignados: string; // 'Todos los centros' or readable summary
  schoolCodes?: string[];   // ['ALL'] or selected school codes/ids
  ultimoAcceso: string;
  activo: boolean;
  invitationStatus?: 'pendiente' | 'aceptada';
  invitedAt?: string;
  invitedBy?: string;
  inviteToken?: string;
  notas?: string;
}

export interface UsersAccessSettingsBundle {
  items: UserPermissionItem[];
  updatedAt?: string;
}

export const INITIAL_USERS: UserPermissionItem[] = [];

export interface FundacionSettings {
  nombreFundacion: string;
  subtituloFundacion: string;
  cif: string;
  direccionSede: string;
  telefono: string;
  email: string;
  web: string;
  logoUrl: string;
}

import { DEFAULT_SYSTEM_LOGO_URL } from '../components/ConsolacionLogo';

export const INITIAL_FUNDACION_SETTINGS: FundacionSettings = {
  nombreFundacion: 'Fundación Educativa Colegios Consolación',
  subtituloFundacion: 'Red de Centros Educativos · Carisma y Educación Integral',
  cif: 'G-12345678',
  direccionSede: 'C/ Pintor Ribera, 15, 28016 Madrid',
  telefono: '+34 913 591 020',
  email: 'contacto@colegiosconsolacion.com',
  web: 'www.colegiosconsolacion.com',
  logoUrl: DEFAULT_SYSTEM_LOGO_URL
};

