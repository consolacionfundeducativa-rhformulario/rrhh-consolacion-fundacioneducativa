import { CandidateDetailed, Candidate } from '../types';
import canonicalRegistry from './canonicalRegistry.json';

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
  if (!candidate) {
    return getEmptyCandidateDetails();
  }
  if (DETAILED_CANDIDATES[candidate.id]) {
    return DETAILED_CANDIDATES[candidate.id];
  }

  // Canonical candidate lookup by DNI or Ref
  const registry = canonicalRegistry as any;
  const dni = ((candidate as any).dni || candidate.id || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');

  const idMatch = (candidate.id || '').match(/[0-9]{7,8}[A-Za-z]/);
  const cleanDni = dni || (idMatch ? idMatch[0].toUpperCase() : '');

  if (cleanDni && registry?.byDni && registry.byDni[cleanDni]) {
    return {
      ...registry.byDni[cleanDni].detailed,
      id: candidate.id,
    };
  }

  // Fallback to ref number if available
  const refMatch = (candidate.id || '').match(/\d+/);
  if (refMatch && registry?.byRef && registry.byRef[refMatch[0]]) {
    return {
      ...registry.byRef[refMatch[0]].detailed,
      id: candidate.id,
    };
  }
  const nameParts = (candidate.name || 'Candidato Docente').replace(/^(Dra\.|Dr\.|Prof\.)\s*/, '').split(' ');
  const nombre = nameParts[0] || 'Candidato';
  const apellidos = nameParts.slice(1).join(' ') || 'Docente';

  return {
    refId: `Ref: 0${(candidate.id || '1').replace('cand-', '')}/2026`,
    id: candidate.id || 'cand-0',
    driveFolderUrl: `https://drive.google.com/drive/folders/claustro-${candidate.id || '0'}`,
    estadoGeneral: candidate.stage === 'oferta' || candidate.stage === 'contratado'
      ? 'Apto'
      : candidate.stage === 'descartado'
      ? 'Descartado'
      : candidate.stage === 'entrevista' || candidate.stage === 'simulacion'
      ? 'Entrevistado'
      : 'En Proceso',
    personal: {
      dni: '47829103P',
      apellidos,
      nombre,
      fechaNacimiento: '1991-03-22',
      telefono: candidate.phone,
      email: candidate.email,
      ciudad: 'Madrid',
      provincia: 'Madrid'
    },
    titulacion: {
      primeraTitulacion: {
        estudios: candidate.education.split('+')[0] || 'Grado Universitario Oficial',
        universidad: 'Universidad Complutense de Madrid',
        anioFinalizacion: '2015'
      },
      especialidades: {
        infantil: candidate.department.toLowerCase().includes('infantil'),
        primaria: candidate.department.toLowerCase().includes('primaria')
      },
      master: {
        estudios: 'Máster Universitario en Formación del Profesorado',
        universidad: 'Universidad Camilo José Cela',
        anioFinalizacion: '2016',
        deca: true
      },
      idiomas: {
        ingles: candidate.bilingualLevel?.includes('C') ? 'C1' : 'B2',
        frances: 'A2',
        catalan: 'B1',
        valenciano: 'B1',
        certificacionIngles: candidate.bilingualLevel || 'Cambridge English B2 First',
        certificadoCapacitacion: true
      }
    },
    postulaA: {
      practicasCurriculares: false,
      vinculacionConsolacion: 'Conocimiento del ideario por trayectoria pedagógica',
      nivelesEducativos: [candidate.department],
      colegiosInteres: ['Colegio Ntra. Sra. de la Consolación (Madrid - Chamartín)'],
      vacanteEspecifica: candidate.specialty,
      comoConocioOferta: candidate.source,
      cvNombreArchivo: `CV_${nombre}_${apellidos.replace(/\s+/g, '_')}.pdf`,
      cvTamano: '1.2 MB'
    },
    administracion: {
      formRetencionesIrpf: { estado: 'Subido', archivo: 'Modelo_145.pdf', fechaEmision: '2026-09-01' },
      dniEscaneado: { estado: 'Válido', archivo: 'DNI_Escaneado.pdf', fechaEmision: '2024-01-10' },
      iban: 'ES91 2100 0000 0000 0000 0000',
      certificadoBancario: { estado: 'Subido', archivo: 'Cert_Bancario.pdf', fechaEmision: '2026-09-01' },
      certificadoDelitosSexuales: { estado: 'Válido', archivo: 'Delitos_Sexuales_Negativo.pdf', fechaEmision: '2026-08-20' },
      numSeguridadSocial: '28 99887766 55',
      seguridadSocialAdjunto: { estado: 'Subido', archivo: 'Vida_Laboral.pdf', fechaEmision: '2026-09-01' },
      nif: '47829103P',
      nifAdjunto: { estado: 'Subido', archivo: 'NIF.pdf', fechaEmision: '2024-01-10' },
      driveSyncStatus: 'sincronizado',
      ultimaSincronizacionDrive: 'Hoy, 10:15 AM'
    },
    valoracion: {
      entrevista: {
        fecha: '2026-09-25',
        entrevistadores: ['Dra. Mª José Condomina', 'Comité de Selección'],
        resultado: 'Apto'
      },
      competencias: {
        trabajoEquipo: 4,
        comunicacion: 5,
        organizacion: 4,
        orientacionAprendizaje: 4,
        responsabilidad: 5,
        gestionAula: 4,
        compromisoProyecto: 5
      },
      aspectosValorables: {
        formacionComplementaria: { checked: true, calificacion: 4, observaciones: 'Cursos de innovación pedagógica.' },
        experienciaEducativa: { checked: true, calificacion: candidate.experienceYears > 5 ? 5 : 4, observaciones: `${candidate.experienceYears} años en docencia.` },
        competenciaDigital: { checked: true, calificacion: 4, observaciones: 'Competencia digital docente nivel B2.' },
        metodologias: { checked: true, calificacion: 4, observaciones: 'Metodologías activas y trabajo colaborativo.' },
        idiomasValoracion: { checked: true, calificacion: 4, observaciones: 'Acreditación oficial conforme al marco europeo.' },
        proyectosEducativos: { checked: true, calificacion: 4, observaciones: 'Participación en proyectos de centro.' }
      },
      reportes: {
        informeRrhh: 'Perfil acorde a las necesidades del departamento.',
        informeTutor: 'Buena impresión inicial en la fase de valoración.',
        informeDireccion: 'Pendiente de validación definitiva.',
        baremoCalculado: 8.5
      }
    }
  };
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
        ingles: candidate?.bilingualLevel || 'B1',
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
