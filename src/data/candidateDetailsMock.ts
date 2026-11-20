import { CandidateDetailed, Candidate } from '../types';

export const PROVINCIAS_ESPANA = [
  'Madrid', 'Barcelona', 'Valencia', 'Castellón', 'Alicante', 'Sevilla',
  'Zaragoza', 'Málaga', 'Murcia', 'Palma de Mallorca', 'Las Palmas',
  'Santa Cruz de Tenerife', 'Toledo', 'Tarragona', 'Valladolid', 'Granada',
  'Navarra', 'Guipúzcoa', 'Vizcaya', 'Álava', 'A Coruña', 'Asturias'
];

export const COLEGIOS_CONSOLACION = [
  // ZONA LEVANTE (Provincia Castellón)
  'Colegio "Puértolas Pardo" (L\'Alcora - Castellón)',
  'Colegio Consolación (Benicarló - Castellón)',
  'Colegio Consolación (Burriana - Castellón)',
  'Colegio Consolación (Castellón de la Plana)',
  'Colegio Consolación (Nules - Castellón)',
  'Colegio Consolación (Onda - Castellón)',
  'Colegio Consolación (Vila-real - Castellón)',
  'Colegio Consolación (Vinaròs - Castellón)',
  // ZONA MURCIA (incluye Caravaca y Espinardo)
  'Colegio Consolación (Caravaca de la Cruz - Murcia)',
  'Colegio Consolación (Murcia - Espinardo)',
  // ZONA CENTRO (incluye Madrid, Quintanar de la Orden y Villacañas)
  'Colegio Ntra. Sra. de la Consolación (Madrid - Chamartín)',
  'Sede Central Fundación Consolación (Madrid)',
  'Colegio Consolación (Quintanar de la Orden - Toledo)',
  'Colegio Consolación (Villacañas - Toledo)',
  // ZARAGOZA
  'Colegio Consolación (Zaragoza)',
  // MENORCA
  'Colegio Consolación (Ciutadella - Menorca)',
  // TARRAGONA (incluye Reus y Tortosa)
  'Colegio Consolación (Reus - Tarragona)',
  'Colegio Consolación (Tortosa - Tarragona)'
];

export const DETAILED_CANDIDATES: Record<string, CandidateDetailed> = {};


export function getCandidateDetails(candidate?: Candidate | null): CandidateDetailed {
  if (candidate && DETAILED_CANDIDATES[candidate.id]) return DETAILED_CANDIDATES[candidate.id];
  return getEmptyCandidateDetails(candidate);
}
export function getEmptyCandidateDetails(candidate?: Candidate | null): CandidateDetailed {
  const cId = candidate?.id || 'cand-0';
  const fullName = candidate?.name || 'Nuevo Aspirante';
  const nameParts = fullName.split(' ');
  return {
    refId: 'Ref: 01/2026',
    id: cId,
    driveFolderUrl: '',
    estadoGeneral: 'En Proceso',
    personal: {
      dni: '',
      apellidos: nameParts.slice(1).join(' ') || '',
      nombre: nameParts[0] || '',
      fechaNacimiento: '',
      telefono: candidate?.phone || '',
      email: candidate?.email || '',
      ciudad: '',
      provincia: ''
    },
    titulacion: {
      primeraTitulacion: {
        estudios: candidate?.education || '',
        universidad: '',
        anioFinalizacion: ''
      },
      especialidades: {
        infantil: false,
        primaria: false
      },
      master: {
        estudios: '',
        universidad: '',
        anioFinalizacion: '',
        deca: false
      },
      idiomas: {
        ingles:
          candidate?.bilingualLevel &&
          !/no especificado|sin especificar|ninguno|no/i.test(candidate.bilingualLevel.trim())
            ? candidate.bilingualLevel.trim()
            : '',
        frances: '',
        catalan: '',
        valenciano: '',
        certificacionIngles: '',
        certificadoCapacitacion: false
      }
    },
    postulaA: {
      practicasCurriculares: false,
      vinculacionConsolacion: '',
      nivelesEducativos: [candidate?.department || 'Secundaria'],
      colegiosInteres: [],
      vacanteEspecifica: candidate?.specialty || 'Docencia',
      comoConocioOferta: 'Alta Manual',
      cvNombreArchivo: '',
      cvTamano: ''
    },
    administracion: {
      formRetencionesIrpf: { estado: 'Pendiente' },
      dniEscaneado: { estado: 'Pendiente' },
      iban: '',
      certificadoBancario: { estado: 'Pendiente' },
      certificadoDelitosSexuales: { estado: 'Pendiente', fechaEmision: '' },
      numSeguridadSocial: '',
      seguridadSocialAdjunto: { estado: 'Pendiente' },
      nif: '',
      nifAdjunto: { estado: 'Pendiente' },
      driveSyncStatus: 'pendiente',
      ultimaSincronizacionDrive: 'Nunca'
    },
    valoracion: {
      entrevista: {
        fecha: new Date().toISOString().split('T')[0],
        entrevistadores: [],
        resultado: 'En Proceso'
      },
      competencias: {
        trabajoEquipo: 0,
        comunicacion: 0,
        organizacion: 0,
        orientacionAprendizaje: 0,
        responsabilidad: 0,
        gestionAula: 0,
        compromisoProyecto: 0
      },
      aspectosValorables: {
        formacionComplementaria: { checked: false, calificacion: 0, observaciones: '' },
        experienciaEducativa: { checked: false, calificacion: 0, observaciones: '' },
        competenciaDigital: { checked: false, calificacion: 0, observaciones: '' },
        metodologias: { checked: false, calificacion: 0, observaciones: '' },
        idiomasValoracion: { checked: false, calificacion: 0, observaciones: '' },
        proyectosEducativos: { checked: false, calificacion: 0, observaciones: '' }
      },
      reportes: {
        informeRrhh: '',
        informeTutor: '',
        informeDireccion: '',
        baremoCalculado: 0
      }
    }
  };
}
