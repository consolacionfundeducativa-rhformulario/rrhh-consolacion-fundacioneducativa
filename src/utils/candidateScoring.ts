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
    badge: 'bg-brand-100 text-brand-900 border-brand-300',
    desc: 'Criterio habitual de baremación (peso x1.0)'
  },
  baja: {
    label: 'Prioridad Baja',
    badge: 'bg-neutral-100 text-neutral-700 border-neutral-300',
    desc: 'Mérito secundario optativo (peso x0.6)'
  },
};

function normalizeLangRank(raw?: string): number {
  const s = (raw || '').trim().toUpperCase();
  if (!s || /^(NO|NINGUNO|NINGUNA|CAP|NO ESPECIFICADO|SIN ACREDITAR|-|—)$/.test(s)) return 0;
  if (s.includes('C2') || s.includes('NATIV') || s.includes('NATIU') || s.includes('BILING') || s.includes('SUPERIOR')) return 4;
  if (s.includes('C1') || s.includes('SUFICI') || s.includes('CAPACIT')) return 3;
  if (s.includes('B2') || s.includes('MITJ')) return 2;
  if (s.includes('B1') || s.includes('A2') || s.includes('A1') || s.includes('ELEMENTAL') || s.includes('SÍ') || s.includes('SI')) return 1;
  return 1;
}

/**
 * Generates default criteria for CV Docentes
 */
export function getDefaultDocenteCriteria(cand?: CandidateDetailed): CriterioBaremacion[] {
  const tit = cand?.titulacion;
  const primTit = (tit?.primeraTitulacion?.estudios || '').trim();
  const master = (tit?.master?.estudios || '').trim();
  const hasRealMaster = Boolean(master && !/^(no|ninguno|sin master|n\/a|-|—)$/i.test(master));
  const deca = Boolean(tit?.master?.deca);
  const ingles = (tit?.idiomas?.ingles || '').trim();
  const catalan = (tit?.idiomas?.catalan || '').trim();
  const valenciano = (tit?.idiomas?.valenciano || '').trim();
  const inglesRank = normalizeLangRank(ingles);
  const cooficialRank = Math.max(
    normalizeLangRank(catalan),
    normalizeLangRank(valenciano),
    tit?.idiomas?.certificadoCapacitacion ? 3 : 0
  );

  const expObs = cand?.valoracion?.aspectosValorables?.experienciaEducativa?.observaciones || '';
  const expMatch = expObs.match(/\d+/);
  const experienciaAnios = expMatch ? parseInt(expMatch[0], 10) : 0;

  const metodologias = (cand?.valoracion?.aspectosValorables?.metodologias?.observaciones || '').trim();
  const formComp = (cand?.valoracion?.aspectosValorables?.formacionComplementaria?.observaciones || '').trim();

  const titScore = primTit && hasRealMaster ? 9.5 : primTit ? 7.5 : 4.0;
  const formScore = formComp ? 8.5 : tit?.segundaTitulacion?.estudios ? 8.0 : 5.5;
  const expScore = experienciaAnios >= 5 ? 9.5 : experienciaAnios >= 3 ? 8.5 : experienciaAnios >= 1 ? 7.0 : 4.5;
  const langScore = Math.min(
    10,
    parseFloat(
      (
        4.0 +
        (inglesRank >= 4 ? 4.0 : inglesRank === 3 ? 3.5 : inglesRank === 2 ? 2.5 : inglesRank === 1 ? 1.5 : 0) +
        (cooficialRank >= 3 ? 2.0 : cooficialRank >= 1 ? 1.2 : 0)
      ).toFixed(1)
    )
  );
  const metScore = metodologias ? 8.8 : 6.0;

  const langParts: string[] = [];
  if (ingles) langParts.push(`Inglés: ${ingles}${tit?.idiomas?.certificacionIngles ? ` (${tit.idiomas.certificacionIngles})` : ''}`);
  if (catalan) langParts.push(`Catalán: ${catalan}`);
  if (valenciano) langParts.push(`Valenciano: ${valenciano}`);
  if (tit?.idiomas?.certificadoCapacitacion) langParts.push('Capacitación acreditada');

  return [
    {
      id: 'doc-1',
      orden: 1,
      nombre: '1. Formación / Titulación requerida',
      descripcion: 'Grado/Licenciatura oficial y Máster de Formación del Profesorado / CAP obligatorio para docencia.',
      prioridad: 'indispensable',
      puntuacionMaxima: 10,
      puntuacionObtenida: titScore,
      cumpleRequisito: Boolean(primTit),
      fuenteDatos: primTit ? (hasRealMaster ? `${primTit} + ${master}` : primTit) : 'Titulación no especificada en el expediente',
      justificacion: primTit
        ? hasRealMaster
          ? 'Acredita titulación universitaria y Máster/habilitación pedagógica registrada.'
          : 'Acredita titulación universitaria; sin Máster de Profesorado/CAP registrado.'
        : 'Sin titulación universitaria especificada.'
    },
    {
      id: 'doc-2',
      orden: 2,
      nombre: '2. Formación complementaria',
      descripcion: 'Cursos de especialización, menciones didácticas, posgrados o doctorado en pedagogía/materia.',
      prioridad: 'alta',
      puntuacionMaxima: 10,
      puntuacionObtenida: formScore,
      cumpleRequisito: Boolean(formComp || tit?.segundaTitulacion?.estudios),
      fuenteDatos: formComp || tit?.segundaTitulacion?.estudios || 'Sin formación complementaria detallada',
      justificacion: formComp
        ? 'Consta formación complementaria registrada en el expediente.'
        : 'Pendiente de acreditar formación complementaria específica.'
    },
    {
      id: 'doc-3',
      orden: 3,
      nombre: '3. Experiencia en el ámbito educativo',
      descripcion: 'Años lectivos impartidos en centros concertados, privados o públicos en etapas afines.',
      prioridad: 'alta',
      puntuacionMaxima: 10,
      puntuacionObtenida: expScore,
      cumpleRequisito: experienciaAnios > 0,
      fuenteDatos: experienciaAnios > 0 ? `${experienciaAnios} años registrados en el expediente.` : 'Sin experiencia previa especificada',
      justificacion: experienciaAnios > 0
        ? `Acredita ${experienciaAnios} años de experiencia educativa/profesional.`
        : 'No constan años de experiencia previa registrados.'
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
      fuenteDatos: deca ? 'DECA Acreditada en el expediente' : 'No acredita DECA',
      justificacion: deca
        ? 'Dispone de la titulación DECA oficial registrada.'
        : 'El aspirante no ha indicado poseer la DECA.'
    },
    {
      id: 'doc-5',
      orden: 5,
      nombre: '5. Idiomas',
      descripcion: 'Nivel acreditado en lengua extranjera (Inglés MCER B2/C1/C2) y lengua cooficial (Catalán/Valenciano).',
      prioridad: 'alta',
      puntuacionMaxima: 10,
      puntuacionObtenida: langScore,
      cumpleRequisito: inglesRank > 0 || cooficialRank > 0,
      fuenteDatos: langParts.length > 0 ? langParts.join(' · ') : 'Sin idiomas acreditados registrados',
      justificacion: langParts.length > 0
        ? `Idiomas registrados: ${langParts.join(', ')}.`
        : 'No constan acreditaciones oficiales de idiomas en el expediente.'
    },
    {
      id: 'doc-6',
      orden: 6,
      nombre: '6. Conocimiento y experiencias en metodologías, programas o herramientas para el puesto',
      descripcion: 'Dominio de ABP, cooperativo, LOMLOE, Google Workspace for Education, iPad/Chromebook y robótica.',
      prioridad: 'alta',
      puntuacionMaxima: 10,
      puntuacionObtenida: metScore,
      cumpleRequisito: true,
      fuenteDatos: metodologias || 'Valoración pendiente de entrevista técnica',
      justificacion: metodologias
        ? 'Constan competencias metodológicas y digitales en la valoración.'
        : 'Competencias metodológicas a contrastar en entrevista.'
    }
  ];
}

/**
 * Generates default criteria for CV PAS (Personal de Administración y Servicios)
 */
export function getDefaultPasCriteria(cand?: CandidateDetailed): CriterioBaremacion[] {
  const tit = cand?.titulacion;
  const primTit = (tit?.primeraTitulacion?.estudios || '').trim();
  const herramientas = (cand?.valoracion?.aspectosValorables?.competenciaDigital?.observaciones || '').trim();
  const experiencia = (cand?.valoracion?.aspectosValorables?.experienciaEducativa?.observaciones || '').trim();

  return [
    {
      id: 'pas-1',
      orden: 1,
      nombre: '1. Formación / Titulación requerida',
      descripcion: 'FP Grado Medio/Superior en Administración, Finanzas, Asistencia a Dirección o Grado afín.',
      prioridad: 'indispensable',
      puntuacionMaxima: 10,
      puntuacionObtenida: primTit ? 9.0 : 5.0,
      cumpleRequisito: Boolean(primTit),
      fuenteDatos: primTit || 'Titulación no especificada en el expediente',
      justificacion: primTit
        ? `Titulación registrada: ${primTit}.`
        : 'Pendiente de especificar titulación oficial.'
    },
    {
      id: 'pas-2',
      orden: 2,
      nombre: '2. Formación complementaria',
      descripcion: 'Cursos técnicos en fiscalidad escolar, PRL (Prevención de Riesgos), RGPD o atención al usuario.',
      prioridad: 'media',
      puntuacionMaxima: 10,
      puntuacionObtenida: cand?.valoracion?.aspectosValorables?.formacionComplementaria?.checked ? 8.5 : 6.0,
      cumpleRequisito: true,
      fuenteDatos: cand?.valoracion?.aspectosValorables?.formacionComplementaria?.observaciones || 'Pendiente de verificación documental',
      justificacion: 'Valoración de conocimientos en gestión documental y procedimientos administrativos.'
    },
    {
      id: 'pas-3',
      orden: 3,
      nombre: '3. Experiencia en el ámbito educativo o afín',
      descripcion: 'Años demostrables en secretaría de centros docentes, recepción, contabilidad o atención a familias.',
      prioridad: 'alta',
      puntuacionMaxima: 10,
      puntuacionObtenida: experiencia ? 8.8 : 5.5,
      cumpleRequisito: Boolean(experiencia),
      fuenteDatos: experiencia || 'Sin experiencia PAS detallada en observaciones',
      justificacion: experiencia
        ? 'Consta experiencia previa en funciones administrativas o de servicios.'
        : 'Experiencia pendiente de contrastar en entrevista.'
    },
    {
      id: 'pas-4',
      orden: 4,
      nombre: '4. Conocimiento y experiencia en programas o herramientas para el puesto',
      descripcion: 'Software de gestión escolar (Alexia/Educamos), ERP, Excel contable, plataformas oficiales de Consejería.',
      prioridad: 'indispensable',
      puntuacionMaxima: 10,
      puntuacionObtenida: herramientas ? 9.0 : 6.0,
      cumpleRequisito: Boolean(herramientas),
      fuenteDatos: herramientas || 'Pendiente de valorar dominio de herramientas de gestión',
      justificacion: herramientas
        ? 'Acredita manejo de herramientas informáticas y de gestión.'
        : 'Por validar en prueba práctica o entrevista.'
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

  // Analyze comments for differentiator criteria (ES / VAL / CAT)
  if (comentarios) {
    const com = comentarios.toLowerCase();
    if (com.includes('doctor') || com.includes('phd')) {
      puntosFuertes.push('Perfil Investigador: Posee doctorado o perfil investigador.');
    }
    if (com.includes('cap') || com.includes('máster profesorado') || com.includes('master professorat') || com.includes('màster professorat')) {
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
