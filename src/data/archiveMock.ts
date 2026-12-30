import {
  ArchiveRecordVacancy,
  ArchiveRecordCandidate,
  GenericArchiveItem,
  MotivoArchivoVacante,
  MotivoArchivoCandidato
} from '../types';
import { getCandidateRegistrationMs, parseCandidateRegistrationMs } from '../utils/candidateDateSort';

export const CURSOS_ESCOLARES = [
  '2028/29',
  '2027/28',
  '2026/27',
  '2025/26',
  '2024/25',
  '2023/24'
];

export const ANIOS_NATURALES = [2028, 2027, 2026, 2025, 2024, 2023];

export const MOTIVOS_VACANTES_CONFIG: Record<
  MotivoArchivoVacante,
  { label: string; categoria: 'vencida' | 'anulada' | 'cubierta' | 'otro'; badgeClass: string; desc: string }
> = {
  vencida_plazo: {
    label: 'Vencida por Plazo',
    categoria: 'vencida',
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
    desc: 'Expiró la fecha límite de recepción de currículums sin adjudicación formal.'
  },
  cubierta_cerrada: {
    label: 'Cubierta y Concluida',
    categoria: 'cubierta',
    badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-300',
    desc: 'Proceso de selección finalizado con docente contratado e incorporado.'
  },
  anulada_direccion: {
    label: 'Anulada por Dirección',
    categoria: 'anulada',
    badgeClass: 'bg-rose-100 text-rose-900 border-rose-300',
    desc: 'Cancelada por reestructuración de cupos, ajuste de líneas o decisión de titularidad.'
  },
  desierta: {
    label: 'Declarada Desierta',
    categoria: 'otro',
    badgeClass: 'bg-neutral-100 text-neutral-800 border-neutral-300',
    desc: 'Ningún candidato cumplió los requisitos oficiales indispensables (habilitación/idioma).'
  },
  duplicada: {
    label: 'Registro Duplicado',
    categoria: 'anulada',
    badgeClass: 'bg-neutral-100 text-neutral-700 border-neutral-300',
    desc: 'Convocatoria archivada por duplicidad o subsanación de código.'
  },
  cambio_necesidad: {
    label: 'Cambio de Necesidad',
    categoria: 'anulada',
    badgeClass: 'bg-purple-100 text-purple-900 border-purple-300',
    desc: 'Modificación sobrevenida del perfil pedagógico o materias a impartir.'
  }
};

export const MOTIVOS_CANDIDATOS_CONFIG: Record<
  MotivoArchivoCandidato,
  { label: string; categoria: 'reserva' | 'descartada' | 'rgpd' | 'cubierta' | 'otro'; badgeClass: string; desc: string }
> = {
  bolsa_reserva: {
    label: 'Bolsa de Reserva (Próximo Curso)',
    categoria: 'reserva',
    badgeClass: 'bg-teal-100 text-teal-900 border-teal-300',
    desc: 'Candidato/a válido/a que desea continuar disponible en base de datos para cursos sucesivos.'
  },
  descartado_criba: {
    label: 'Descartado en Criba',
    categoria: 'descartada',
    badgeClass: 'bg-neutral-100 text-neutral-800 border-neutral-300',
    desc: 'No alcanzó los baremos mínimos o carecía de titulación oficial habilitante.'
  },
  no_supero_entrevista: {
    label: 'Proceso No Superado',
    categoria: 'descartada',
    badgeClass: 'bg-brand-100 text-brand-900 border-brand-300',
    desc: 'Participó en entrevista pedagógica pero no fue seleccionado para oferta.'
  },
  baja_voluntaria: {
    label: 'Baja Voluntaria',
    categoria: 'otro',
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
    desc: 'El candidato retiró voluntariamente su postulación por cambio de residencia u otro empleo.'
  },
  no_supera_prueba: {
    label: 'No supera el periodo de prueba',
    categoria: 'descartada',
    badgeClass: 'bg-orange-100 text-orange-900 border-orange-300',
    desc: 'Fue contratado/a, pero no superó el periodo de prueba.'
  },
  contratado_historico: {
    label: 'Contratado Histórico',
    categoria: 'cubierta',
    badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-300',
    desc: 'Docente incorporado en cursos pasados; su expediente de selección pasa a histórico.'
  },
  expiracion_rgpd: {
    label: 'Expiración RGPD (2 años)',
    categoria: 'rgpd',
    badgeClass: 'bg-rose-100 text-rose-900 border-rose-300',
    desc: 'Plazo legal de custodia cumplido (Art. 5.1.e RGPD) con anonimización preventiva.'
  },
  incompatibilidad_horaria: {
    label: 'Incompatibilidad Horaria/Sede',
    categoria: 'otro',
    badgeClass: 'bg-purple-100 text-purple-900 border-purple-300',
    desc: 'No disponibilidad para la jornada escolar requerida o distancia a la sede.'
  }
};

export const INITIAL_ARCHIVED_VACANCIES: ArchiveRecordVacancy[] = [];


export const INITIAL_ARCHIVED_CANDIDATES: ArchiveRecordCandidate[] = [];


export function toGenericArchiveItems(
  vacancies: ArchiveRecordVacancy[],
  candidates: ArchiveRecordCandidate[]
): GenericArchiveItem[] {
  const vacItems: GenericArchiveItem[] = vacancies.map((v) => ({
    id: v.id,
    type: 'vacante',
    refCode: v.codigoConvocatoria,
    title: v.puestoVacante,
    subTitle: `${v.asignatura} (${v.etapa})`,
    colegio: v.colegio,
    etapa: v.etapa,
    cursoEscolar: v.cursoEscolar,
    anioNatural: v.anioNatural,
    fechaArchivo: v.fechaArchivo,
    motivoKey: v.motivoArchivo,
    motivoLabel: v.motivoLabel,
    motivoCategoria: MOTIVOS_VACANTES_CONFIG[v.motivoArchivo]?.categoria || 'otro',
    observaciones: v.observaciones,
    metricLabel: 'Aspirantes en Convocatoria',
    metricValue: v.postulantesHistoricos,
    rawRecord: v
  }));

  const candItems: GenericArchiveItem[] = candidates.map((c) => ({
    id: c.id,
    type: 'candidato',
    refCode: `EXP-${c.candidateId}`,
    title: c.candidateName,
    subTitle: `${c.specialty} · ${c.department}`,
    colegio: c.colegioPreferente || 'Colegio Consolación',
    etapa: c.etapa,
    cursoEscolar: c.cursoEscolar,
    anioNatural: c.anioNatural,
    fechaArchivo: c.fechaArchivo,
    motivoKey: c.motivoArchivo,
    motivoLabel: c.motivoLabel,
    motivoCategoria: MOTIVOS_CANDIDATOS_CONFIG[c.motivoArchivo]?.categoria || 'otro',
    observaciones: c.observaciones,
    metricLabel: 'Baremo Curricular',
    metricValue: c.puntuacion ? `${c.puntuacion} / 5` : 'S/B',
    rawRecord: c
  }));

  return [...vacItems, ...candItems].sort((a, b) => {
    // Sort descending by school year, natural year, and registration/archive date
    if (a.cursoEscolar !== b.cursoEscolar) {
      return b.cursoEscolar.localeCompare(a.cursoEscolar);
    }
    if (b.anioNatural !== a.anioNatural) {
      return b.anioNatural - a.anioNatural;
    }
    const getSortMs = (item: GenericArchiveItem): number => {
      if (item.type === 'candidato') {
        const rec = item.rawRecord as ArchiveRecordCandidate;
        if (rec.originalCandidate) {
          const regMs = getCandidateRegistrationMs(rec.originalCandidate, rec.originalDetailed);
          if (regMs !== -1) return regMs;
        }
      }
      return parseCandidateRegistrationMs(item.fechaArchivo);
    };
    const aMs = getSortMs(a);
    const bMs = getSortMs(b);
    if (aMs === -1 && bMs === -1) return 0;
    if (aMs === -1) return 1;
    if (bMs === -1) return -1;
    return bMs - aMs;
  });
}

export const ARCHIVE_BEST_PRACTICES = [
  {
    title: '1. Ciclo Anual de Cierre por Curso Escolar',
    desc: 'Al terminar cada curso (30 de junio / 31 de julio), las vacantes no cubiertas se deben archivar como "Vencida por Plazo" o "Anulada", evitando duplicidades al abrir la convocatoria del nuevo curso académico.'
  },
  {
    title: '2. Cumplimiento RGPD (Plazo de 2 Años)',
    desc: 'Los currículums recibidos solo deben conservarse activos un máximo de 24 meses desde la fecha de postulación, salvo consentimiento renovado expreso. El sistema alerta y permite archivar o anonimizar por antigüedad.'
  },
  {
    title: '3. Reactivación a 1 Clic (Desarchivar)',
    desc: 'Si una vacante anulada vuelve a convocarse o un docente histórico reanuda su disponibilidad, puede devolverse al panel activo inmediatamente preservando todo el historial previo.'
  },
  {
    title: '4. Trazabilidad y Memoria de Contratación',
    desc: 'El archivo permite justificar ante inspección educativa y patronato el motivo de las convocatorias desiertas y el proceso de criba seguido en cada curso.'
  }
];
