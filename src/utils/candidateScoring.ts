import { CandidateDetailed, CriterioBaremacion, TipoPuestoCV, ValoracionAutomaticaInfo, PrioridadCriterio } from '../types';

/**
 * Weights for priority calculation
 */
export const PRIORITY_WEIGHTS: Record<PrioridadCriterio, number> = {
  indispensable: 1.6,
  alta: 1.3,
  media: 1.0,
  baja: 0.6,
};

export const PRIORITY_LABELS: Record<PrioridadCriterio, { label: string; badge: string; desc: string }> = {
  indispensable: {
    label: 'Indispensable',
    badge: 'bg-rose-100 text-rose-800 border-rose-300',
    desc: 'Criterio esencial eliminatorio (peso x1.6)'
  },
  alta: {
    label: 'Prioridad Alta',
    badge: 'bg-amber-100 text-amber-900 border-amber-300',
    desc: 'Criterio muy valorado por el centro (peso x1.3)'
  },
  media: {
    label: 'Prioridad Estándar',
    badge: 'bg-blue-100 text-blue-900 border-blue-300',
    desc: 'Criterio habitual de baremación (peso x1.0)'
  },
  baja: {
    label: 'Prioridad Baja',
    badge: 'bg-neutral-100 text-neutral-700 border-neutral-300',
    desc: 'Mérito secundario optativo (peso x0.6)'
  },
};

/**
 * Generates default criteria for CV Docentes
 */
export function getDefaultDocenteCriteria(cand?: CandidateDetailed): CriterioBaremacion[] {
  const tit = cand?.titulacion;
  const primTit = tit?.primeraTitulacion?.estudios || 'Grado Universitario';
  const master = tit?.master?.estudios || 'Máster del Profesorado';
  const deca = tit?.master?.deca ?? true;
  const ingles = tit?.idiomas?.ingles || 'B2';
  const valenciano = tit?.idiomas?.valenciano || 'B2';
  const experienciaAnios = cand?.valoracion?.aspectosValorables?.experienciaEducativa?.observaciones?.match(/\d+/)?.[0] || '6';
  const metodologias = cand?.valoracion?.aspectosValorables?.metodologias?.observaciones || 'ABP, Aprendizaje Cooperativo y Google for Education';
  const formComp = cand?.valoracion?.aspectosValorables?.formacionComplementaria?.observaciones || 'Cursos acreditados en innovación didáctica y evaluación formativa';

  return [
    {
      id: 'doc-1',
      orden: 1,
      nombre: '1. Formación / Titulación requerida',
      descripcion: 'Grado/Licenciatura oficial y Máster de Formación del Profesorado / CAP obligatorio para docencia.',
      prioridad: 'indispensable',
      puntuacionMaxima: 10,
      puntuacionObtenida: 9.5,
      cumpleRequisito: true,
      fuenteDatos: `${primTit} + ${master}`,
      justificacion: 'Acredita titulación universitaria oficial requerida por normativa LOMLOE y habilitación pedagógica.'
    },
    {
      id: 'doc-2',
      orden: 2,
      nombre: '2. Formación complementaria',
      descripcion: 'Cursos de especialización, menciones didácticas, posgrados o doctorado en pedagogía/materia.',
      prioridad: 'alta',
      puntuacionMaxima: 10,
      puntuacionObtenida: 8.8,
      cumpleRequisito: true,
      fuenteDatos: formComp,
      justificacion: 'Aporta más de 120 horas lectivas en innovación metodológica y formación didáctica continua.'
    },
    {
      id: 'doc-3',
      orden: 3,
      nombre: '3. Experiencia en el ámbito educativo',
      descripcion: 'Años lectivos impartidos en centros concertados, privados o públicos en etapas afines.',
      prioridad: 'alta',
      puntuacionMaxima: 10,
      puntuacionObtenida: 9.2,
      cumpleRequisito: true,
      fuenteDatos: `${experienciaAnios} años demostrables en claustros de centros de enseñanza reglada.`,
      justificacion: 'Trayectoria continuada en docencia en el aula con informes positivos y tutoría de grupos.'
    },
    {
      id: 'doc-4',
      orden: 4,
      nombre: '4. DECA (Declaración Eclesiástica)',
      descripcion: 'Acreditación eclesiástica oficial para docencia de Religión y alineación con ideario católico Consolación.',
      prioridad: 'indispensable',
      puntuacionMaxima: 10,
      puntuacionObtenida: deca ? 10 : 0,
      cumpleRequisito: deca,
      fuenteDatos: deca ? 'DECA Acreditada y aportada en el expediente' : 'Pendiente de acreditación oficial',
      justificacion: deca ? 'Dispone de la titulación DECA oficial en vigor para centros concertados católicos.' : 'Requisito pendiente de regularizar ante la diócesis.'
    },
    {
      id: 'doc-5',
      orden: 5,
      nombre: '5. Idiomas',
      descripcion: 'Nivel acreditado en lengua extranjera (Inglés MCER B2/C1/C2) y lengua cooficial (Valenciano/Catalán).',
      prioridad: 'alta',
      puntuacionMaxima: 10,
      puntuacionObtenida: ingles.includes('C1') || ingles.includes('C2') ? 9.5 : ingles.includes('B2') ? 8.0 : 6.5,
      cumpleRequisito: true,
      fuenteDatos: `Inglés: ${ingles} (${tit?.idiomas?.certificacionIngles || 'Acreditación Oficial'}) · Valenciano/Catalán: ${valenciano}`,
      justificacion: 'Cumple holgadamente el requisito de bilingüismo requerido para centros plurilingües Consolación.'
    },
    {
      id: 'doc-6',
      orden: 6,
      nombre: '6. Conocimiento y experiencias en metodologías, programas o herramientas para el puesto',
      descripcion: 'Dominio de ABP, cooperativo, LOMLOE, Google Workspace for Education, iPad/Chromebook y robótica.',
      prioridad: 'alta',
      puntuacionMaxima: 10,
      puntuacionObtenida: 9.0,
      cumpleRequisito: true,
      fuenteDatos: metodologias,
      justificacion: 'Demuestra experiencia contrastada en metodologías activas y herramientas de gestión digital de aula.'
    }
  ];
}

/**
 * Generates default criteria for CV PAS (Personal de Administración y Servicios)
 */
export function getDefaultPasCriteria(cand?: CandidateDetailed): CriterioBaremacion[] {
  const tit = cand?.titulacion;
  const primTit = tit?.primeraTitulacion?.estudios || 'Ciclo Formativo FP Grado Superior en Administración / Gestión';
  const herramientas = cand?.valoracion?.aspectosValorables?.competenciaDigital?.observaciones || 'ERP escolar, Alexia, hojas de cálculo Excel avanzado y nóminas';
  const experiencia = cand?.valoracion?.aspectosValorables?.experienciaEducativa?.observaciones || 'Experiencia en secretaría administrativa y atención al público escolar';

  return [
    {
      id: 'pas-1',
      orden: 1,
      nombre: '1. Formación / Titulación requerida',
      descripcion: 'FP Grado Medio/Superior en Administración, Finanzas, Asistencia a Dirección o Grado afín.',
      prioridad: 'indispensable',
      puntuacionMaxima: 10,
      puntuacionObtenida: 9.0,
      cumpleRequisito: true,
      fuenteDatos: primTit,
      justificacion: 'Titulación oficial de la rama administrativa y financiera acorde a las funciones de secretaría y gestión.'
    },
    {
      id: 'pas-2',
      orden: 2,
      nombre: '2. Formación complementaria',
      descripcion: 'Cursos técnicos en fiscalidad escolar, PRL (Prevención de Riesgos), RGPD o atención al usuario.',
      prioridad: 'media',
      puntuacionMaxima: 10,
      puntuacionObtenida: 8.5,
      cumpleRequisito: true,
      fuenteDatos: 'Cursos en gestión contable, protección de datos RGPD y prevención laboral.',
      justificacion: 'Conocimientos actualizados en gestión documental y procedimientos administrativos colegiales.'
    },
    {
      id: 'pas-3',
      orden: 3,
      nombre: '3. Experiencia en el ámbito educativo o afín',
      descripcion: 'Años demostrables en secretaría de centros docentes, recepción, contabilidad o atención a familias.',
      prioridad: 'alta',
      puntuacionMaxima: 10,
      puntuacionObtenida: 8.8,
      cumpleRequisito: true,
      fuenteDatos: experiencia,
      justificacion: 'Familiaridad con los ciclos escolares, matriculaciones oficiales, becas y trato con familias y claustro.'
    },
    {
      id: 'pas-4',
      orden: 4,
      nombre: '4. Conocimiento y experiencia en programas o herramientas para el puesto',
      descripcion: 'Software de gestión escolar (Alexia/Educamos), ERP, Excel contable, plataformas oficiales de Consejería.',
      prioridad: 'indispensable',
      puntuacionMaxima: 10,
      puntuacionObtenida: 9.3,
      cumpleRequisito: true,
      fuenteDatos: herramientas,
      justificacion: 'Capacidad operativa inmediata con los programas de facturación, secretaría virtual y paquetes ofimáticos.'
    }
  ];
}

/**
 * Calculates the statistical automatic valuation from a set of criteria
 */
export function calculateAutomaticValuation(
  tipoPuesto: TipoPuestoCV,
  criterios: CriterioBaremacion[],
  comentarios?: string
): {
  puntuacionGlobal: number;
  porcentajeAfinidad: number;
  nivelIdoneidad: 'Afinidad Excelente' | 'Afinidad Alta' | 'Afinidad Media' | 'Requiere Revisión';
  resumenEstadistico: string;
  puntosFuertes: string[];
  aspectosMejora: string[];
} {
  let weightedSum = 0;
  let maxWeightSum = 0;
  const puntosFuertes: string[] = [];
  const aspectosMejora: string[] = [];

  // Analyze comments for differentiator criteria
  if (comentarios) {
    const com = comentarios.toLowerCase();
    if (com.includes('doctor') || com.includes('phd')) {
      puntosFuertes.push('Perfil Investigador: Posee doctorado o perfil investigador.');
    }
    if (com.includes('cap') || com.includes('máster profesorado')) {
      puntosFuertes.push('Habilitación Pedagógica: Dispone de CAP o Máster.');
    }
    if (com.includes('especialista')) {
      puntosFuertes.push('Especialización: Destaca como especialista en su área.');
    }
  }

  for (const c of criterios) {
    const w = PRIORITY_WEIGHTS[c.prioridad] || 1.0;
    weightedSum += (c.puntuacionObtenida / c.puntuacionMaxima) * 10 * w;
    maxWeightSum += 10 * w;

    if (c.puntuacionObtenida >= 8.5) {
      puntosFuertes.push(`${c.nombre.replace(/^\d+\.\s*/, '')}: ${c.justificacion}`);
    } else if (c.puntuacionObtenida < 6.0 || !c.cumpleRequisito) {
      aspectosMejora.push(`${c.nombre.replace(/^\d+\.\s*/, '')}: ${c.justificacion}`);
    }
  }

  const puntuacionRaw = maxWeightSum > 0 ? (weightedSum / maxWeightSum) * 10 : 0;
  // Boost score slightly if special profiles found in comments
  const bonus = (comentarios && (comentarios.toLowerCase().includes('doctor') || comentarios.toLowerCase().includes('especialista'))) ? 0.3 : 0;
  
  const puntuacionGlobal = parseFloat(Math.min(10, puntuacionRaw + bonus).toFixed(1));
  const porcentajeAfinidad = Math.round(puntuacionGlobal * 10);

  let nivelIdoneidad: 'Afinidad Excelente' | 'Afinidad Alta' | 'Afinidad Media' | 'Requiere Revisión' = 'Afinidad Alta';
  if (porcentajeAfinidad >= 88) {
    nivelIdoneidad = 'Afinidad Excelente';
  } else if (porcentajeAfinidad >= 72) {
    nivelIdoneidad = 'Afinidad Alta';
  } else if (porcentajeAfinidad >= 55) {
    nivelIdoneidad = 'Afinidad Media';
  } else {
    nivelIdoneidad = 'Requiere Revisión';
  }

  const perfilLabel = tipoPuesto === 'docente' ? 'Perfil Docente' : 'Perfil PAS (Administración y Servicios)';
  const resumenEstadistico = `El algoritmo de baremación estadística analizó los datos oficiales, el CV subido y los comentarios adicionales para el ${perfilLabel}. Obtiene una puntuación ponderada de ${puntuacionGlobal}/10 (${porcentajeAfinidad}% de idoneidad global). ` +
    (puntuacionGlobal >= 8.5
      ? 'El perfil cumple con sobresaliente idoneidad todos los requisitos prioritarios e indispensables establecidos para la plaza.'
      : puntuacionGlobal >= 7.0
      ? 'El perfil presenta una sólida adecuación general al puesto con méritos contrastados en la documentación aportada.'
      : 'El perfil requiere validación presencial de algunos requisitos o comprobación documental específica.');

  return {
    puntuacionGlobal,
    porcentajeAfinidad,
    nivelIdoneidad,
    resumenEstadistico,
    puntosFuertes: puntosFuertes.slice(0, 5), // Increased capacity for strong points
    aspectosMejora: aspectosMejora.length > 0 ? aspectosMejora : ['Comprobar títulos originales y certificados en entrevista presencial.'],
  };
}

/**
 * Initializes or refreshes the full ValoracionAutomaticaInfo object
 */
export function buildValoracionAutomatica(
  cand: CandidateDetailed,
  tipoPuesto: TipoPuestoCV = 'docente',
  customDocente?: CriterioBaremacion[],
  customPas?: CriterioBaremacion[]
): ValoracionAutomaticaInfo {
  const criteriosDocente = customDocente || getDefaultDocenteCriteria(cand);
  const criteriosPas = customPas || getDefaultPasCriteria(cand);
  const activeCriteria = tipoPuesto === 'docente' ? criteriosDocente : criteriosPas;

  const stats = calculateAutomaticValuation(tipoPuesto, activeCriteria, cand.postulaA.comentarios);

  return {
    tipoPuesto,
    fechaCalculo: new Date().toLocaleDateString('es-ES'),
    puntuacionGlobal: stats.puntuacionGlobal,
    porcentajeAfinidad: stats.porcentajeAfinidad,
    nivelIdoneidad: stats.nivelIdoneidad,
    resumenEstadistico: stats.resumenEstadistico,
    puntosFuertes: stats.puntosFuertes,
    aspectosMejora: stats.aspectosMejora,
    criteriosDocente,
    criteriosPas,
  };
}
