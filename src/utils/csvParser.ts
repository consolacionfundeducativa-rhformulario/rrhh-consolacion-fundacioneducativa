/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Candidate, CandidateDetailed } from '../types';
import { getEmptyCandidateDetails } from '../data/candidateDetailsMock';

export interface ParsedCsvCandidate {
  summary: Candidate;
  detailed: CandidateDetailed;
  raw: Record<string, string>;
  rowNumber: number;
}

/**
 * Fast RFC-4180 compliant CSV / TSV / Semicolon tokenizer.
 * Capable of parsing 5,000+ lines in milliseconds without blocking.
 */
export function parseDelimitedText(text: string, customDelimiter?: string): string[][] {
  if (!text || !text.trim()) return [];

  // 1. Detect delimiter if not forced
  let delimiter = customDelimiter;
  if (!delimiter) {
    const firstLine = text.slice(0, 1000).split(/\r\n|\n|\r/)[0] || '';
    const commas = (firstLine.match(/,/g) || []).length;
    const tabs = (firstLine.match(/\t/g) || []).length;
    const semis = (firstLine.match(/;/g) || []).length;

    if (tabs > commas && tabs > semis) {
      delimiter = '\t';
    } else if (semis > commas) {
      delimiter = ';';
    } else {
      delimiter = ',';
    }
  }

  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentVal = '';
  let insideQuotes = false;
  const len = text.length;

  for (let i = 0; i < len; i++) {
    const char = text[i];
    const nextChar = i + 1 < len ? text[i + 1] : '';

    if (char === '"') {
      if (insideQuotes && nextChar === '"') {
        // Escaped quote: "" -> "
        currentVal += '"';
        i++; // skip next quote
      } else {
        // Toggle quote mode
        insideQuotes = !insideQuotes;
      }
    } else if (char === delimiter && !insideQuotes) {
      currentRow.push(currentVal.trim());
      currentVal = '';
    } else if ((char === '\r' || char === '\n') && !insideQuotes) {
      if (char === '\r' && nextChar === '\n') {
        i++; // skip CRLF
      }
      currentRow.push(currentVal.trim());
      currentVal = '';
      if (currentRow.length > 0 && currentRow.some((col) => col.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
    } else {
      currentVal += char;
    }
  }

  // Push last remaining token
  if (currentVal.length > 0 || currentRow.length > 0) {
    currentRow.push(currentVal.trim());
    if (currentRow.some((col) => col.length > 0)) {
      rows.push(currentRow);
    }
  }

  return rows;
}

/**
 * Decodes raw ArrayBuffer automatically trying UTF-8 first,
 * and seamlessly falling back to Windows-1252 / ISO-8859-1 for legacy Spanish Excel exports.
 */
export function decodeCsvBuffer(buffer: ArrayBuffer): string {
  try {
    const utf8Decoder = new TextDecoder('utf-8', { fatal: true });
    return utf8Decoder.decode(buffer);
  } catch {
    try {
      const winDecoder = new TextDecoder('windows-1252');
      return winDecoder.decode(buffer);
    } catch {
      const isoDecoder = new TextDecoder('iso-8859-1');
      return isoDecoder.decode(buffer);
    }
  }
}

/**
 * Normalizes an accented string and cleans Mojibake/encoding artifacts.
 */
export function cleanAccentedText(str: string): string {
  if (!str) return '';
  return str
    .replace(/Ã¡/g, 'á')
    .replace(/Ã©/g, 'é')
    .replace(/Ã[­­í]/g, 'í')
    .replace(/Ã³/g, 'ó')
    .replace(/Ãº/g, 'ú')
    .replace(/Ã±/g, 'ñ')
    .replace(/Ã /g, 'à')
    .replace(/Ã¨/g, 'è')
    .replace(/Ã²/g, 'ò')
    .replace(/Ã¼/g, 'ü')
    .replace(/Ã¯/g, 'ï')
    .replace(/Ã[Á]/g, 'Á')
    .replace(/Ã‰/g, 'É')
    .replace(/Ã[Í]/g, 'Í')
    .replace(/Ã“/g, 'Ó')
    .replace(/Ãš/g, 'Ú')
    .replace(/Ã‘/g, 'Ñ')
    .replace(/Âº/g, 'º')
    .replace(/Âª/g, 'ª')
    .replace(/Â¿/g, '¿')
    .replace(/Â¡/g, '¡')
    .replace(/Â/g, '')
    .trim();
}

function normHeader(h: string): string {
  return cleanAccentedText(h || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

export const SCHOOL_SHORT_MAPPING: Record<string, string> = {
  // L'Alcora
  'alcora': 'Colegio "Puértolas Pardo" (L\'Alcora - Castellón)',
  'lalcora': 'Colegio "Puértolas Pardo" (L\'Alcora - Castellón)',
  'puertolaspardo': 'Colegio "Puértolas Pardo" (L\'Alcora - Castellón)',
  // Benicarló
  'benicarlo': 'Colegio Consolación (Benicarló - Castellón)',
  // Burriana
  'burriana': 'Colegio Consolación (Burriana - Castellón)',
  // Castellón de la Plana
  'castellon': 'Colegio Consolación (Castellón de la Plana)',
  'castellondelaplana': 'Colegio Consolación (Castellón de la Plana)',
  'castello': 'Colegio Consolación (Castellón de la Plana)',
  'castellodelaplana': 'Colegio Consolación (Castellón de la Plana)',
  // Nules
  'nules': 'Colegio Consolación (Nules - Castellón)',
  // Onda
  'onda': 'Colegio Consolación (Onda - Castellón)',
  // Vila-real / Villarreal
  'vilareal': 'Colegio Consolación (Vila-real - Castellón)',
  'villarreal': 'Colegio Consolación (Vila-real - Castellón)',
  'villareal': 'Colegio Consolación (Vila-real - Castellón)',
  // Vinaròs / Vinaroz
  'vinaros': 'Colegio Consolación (Vinaròs - Castellón)',
  'vinaroz': 'Colegio Consolación (Vinaròs - Castellón)',
  // Caravaca de la Cruz
  'caravaca': 'Colegio Consolación (Caravaca de la Cruz - Murcia)',
  'caravacadelacruz': 'Colegio Consolación (Caravaca de la Cruz - Murcia)',
  // Espinardo / Murcia
  'espinardo': 'Colegio Consolación (Murcia - Espinardo)',
  'murcia': 'Colegio Consolación (Murcia - Espinardo)',
  // Madrid
  'madrid': 'Colegio Ntra. Sra. de la Consolación (Madrid - Chamartín)',
  'chamartin': 'Colegio Ntra. Sra. de la Consolación (Madrid - Chamartín)',
  'sedecentral': 'Sede Central Fundación Consolación (Madrid)',
  // Quintanar de la Orden
  'quintanar': 'Colegio Consolación (Quintanar de la Orden - Toledo)',
  'quintanardelaorden': 'Colegio Consolación (Quintanar de la Orden - Toledo)',
  // Villacañas
  'villacanas': 'Colegio Consolación (Villacañas - Toledo)',
  // Zaragoza
  'zaragoza': 'Colegio Consolación (Zaragoza)',
  // Ciutadella de Menorca
  'ciutadella': 'Colegio Consolación (Ciutadella - Menorca)',
  'ciudadela': 'Colegio Consolación (Ciutadella - Menorca)',
  'menorca': 'Colegio Consolación (Ciutadella - Menorca)',
  // Reus
  'reus': 'Colegio Consolación (Reus - Tarragona)',
  // Tortosa
  'tortosa': 'Colegio Consolación (Tortosa - Tarragona)',
};

export function mapColegiosInteres(rawStr: string): string[] {
  if (!rawStr || !rawStr.trim()) return [];
  const cleanStr = cleanAccentedText(rawStr);
  const tokens = cleanStr.split(/[,;\n]/).map((t) => t.trim()).filter(Boolean);
  const result: string[] = [];

  for (const t of tokens) {
    const norm = t
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]/g, '');

    if (SCHOOL_SHORT_MAPPING[norm]) {
      const mapped = SCHOOL_SHORT_MAPPING[norm];
      if (!result.includes(mapped)) {
        result.push(mapped);
      }
    } else {
      const matchedKey = Object.keys(SCHOOL_SHORT_MAPPING).find((key) => key.length >= 4 && (norm.includes(key) || key.includes(norm)));
      if (matchedKey) {
        const mapped = SCHOOL_SHORT_MAPPING[matchedKey];
        if (!result.includes(mapped)) {
          result.push(mapped);
        }
      } else if (!result.includes(t)) {
        result.push(t);
      }
    }
  }

  return result;
}

export function mapEtapaAndNiveles(rawEtapa: string): {
  department: string;
  stageCode: string;
  niveles: string[];
} {
  const clean = cleanAccentedText(rawEtapa);
  const norm = clean
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const niveles: string[] = [];

  if (norm.includes('infantil')) niveles.push('Infantil');
  if (norm.includes('primaria')) niveles.push('Primaria');
  if (norm.includes('secundaria') || norm.includes('eso')) niveles.push('Secundaria');
  if (norm.includes('bachillerato')) niveles.push('Bachillerato');
  if (norm.includes('fp') || norm.includes('ciclo') || norm.includes('formacion profesional')) niveles.push('FP');

  let department = 'Secundaria y Bachillerato';
  let stageCode = 'SEC';

  if (norm.includes('infantil') && norm.includes('primaria')) {
    department = 'Educación Infantil y Primaria';
    stageCode = 'INF_PRIM';
  } else if (norm.includes('infantil')) {
    department = 'Educación Infantil';
    stageCode = 'INF';
  } else if (norm.includes('primaria')) {
    department = 'Educación Primaria';
    stageCode = 'PRIM';
  } else if (norm.includes('secundaria') || norm.includes('bachillerato')) {
    department = 'Secundaria y Bachillerato';
    stageCode = 'SEC';
  } else if (norm.includes('orientacion')) {
    department = 'Departamento de Orientación';
    stageCode = 'ORIENTACION';
    if (niveles.length === 0) niveles.push('Secundaria', 'Primaria');
  } else if (norm.includes('administracion') || norm.includes('pas')) {
    department = 'Personal de Administración y Servicios (PAS)';
    stageCode = 'PAS';
  }

  if (niveles.length === 0) {
    niveles.push('Secundaria');
  }

  return { department, stageCode, niveles };
}

/**
 * Maps parsed CSV rows into Candidate and CandidateDetailed models.
 */
export function convertCsvRowsToCandidates(
  rows: string[][],
  startRefNumber = 1
): { candidates: ParsedCsvCandidate[]; errors: string[] } {
  if (rows.length < 2) {
    return { candidates: [], errors: ['El archivo no contiene filas de datos suficientes.'] };
  }

  const headerRow = rows[0];
  const colMap: Record<string, number> = {};

  headerRow.forEach((col, idx) => {
    const n = normHeader(col);
    colMap[n] = idx;
  });

  const getCol = (row: string[], ...aliases: string[]): string => {
    for (const a of aliases) {
      const na = normHeader(a);
      if (colMap[na] !== undefined && row[colMap[na]] !== undefined) {
        return row[colMap[na]].trim();
      }
    }
    return '';
  };

  const candidates: ParsedCsvCandidate[] = [];
  const errors: string[] = [];
  const seenDnis = new Set<string>();

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    if (row.length === 0 || row.every((c) => !c.trim())) continue;

    // Detect fields either by header name or positional fallback
    // Headers: Marca temporal(0), DNI(1), Apellidos(2), Nombre(3), FechaNac(4), Tel(5), Email(6), Ciudad(7), Prov(8), ...
    const timestamp = getCol(row, 'marcatemporal', 'fechaderegistro', 'fecharegistro') || row[0] || '';
    const dni = getCol(row, 'dninie', 'dni', 'nie', 'nif', 'documento') || row[1] || '';
    const apellidos = getCol(row, 'apellidos') || (row.length > 2 && !getCol(row, 'apellidos') ? row[2] : '');
    const nombre = getCol(row, 'nombre') || (row.length > 3 ? row[3] : '');
    const fechaNac = getCol(row, 'fechadenacimiento', 'fechanacimiento', 'fechanac') || (row.length > 4 ? row[4] : '');
    const telefono = getCol(row, 'telefono', 'telefonodecontacto', 'movil') || (row.length > 5 ? row[5] : '');
    const email = getCol(row, 'email', 'emaildecontacto', 'correo', 'correoelectronico') || (row.length > 6 ? row[6] : '');
    const ciudad = getCol(row, 'localidad', 'ciudadderesidencia', 'ciudad', 'municipio') || (row.length > 7 ? row[7] : '');
    const provincia = getCol(row, 'provincia') || (row.length > 8 ? row[8] : '');

    const tit1 = getCol(row, 'titulacion1', '1titulacionestudiosdegradolicenciatura', '1titulacion', 'titulacion') || (row.length > 9 ? row[9] : '');
    const univ1 = getCol(row, 'universidad1', 'universidad1titulacion') || (row.length > 10 ? row[10] : '');
    const anio1 = getCol(row, 'ano1', 'anodefinalizacion1titulacion') || (row.length > 11 ? row[11] : '');

    const tit2 = getCol(row, 'titulacion2', '2titulacionopcionalestudiosdegradolicenciatura', '2titulacion') || (row.length > 12 ? row[12] : '');
    const univ2 = getCol(row, 'universidad2', 'universidad2titulacion') || (row.length > 13 ? row[13] : '');
    const anio2 = getCol(row, 'ano2', 'anodefinalizacion2titulacion') || (row.length > 14 ? row[14] : '');

    const espInfantil = getCol(row, 'especialidadmaestroaeneducacioninfantil') || (row.length > 15 ? row[15] : '');
    const espPrimaria = getCol(row, 'especialidadmaestroaeneducacionprimaria') || (row.length > 16 ? row[16] : '');

    const master = getCol(row, 'masterformacioncomplementaria', 'estudiosdemaster', 'master') || (row.length > 17 ? row[17] : '');
    const univMaster = getCol(row, 'centrodelmasterformacion', 'universidaddelmaster') || (row.length > 18 ? row[18] : '');
    const anioMaster = getCol(row, 'anomasterformacion', 'anodefinalizaciondelmaster') || (row.length > 19 ? row[19] : '');

    const decaStr = getCol(row, 'deca') || (row.length > 20 ? row[20] : '');
    const deca = /s[ií]/i.test(decaStr);

    const nivelIngles = getCol(row, 'niveldeidiomasacreditadosingles', 'ingles') || (row.length > 21 ? row[21] : '');
    const nivelFrances = getCol(row, 'niveldeidiomasacreditadosfrances', 'frances') || (row.length > 22 ? row[22] : '');
    const nivelCatalan = getCol(row, 'niveldeidiomasacreditadoscatalan', 'catalan') || (row.length > 23 ? row[23] : '');
    const nivelValenciano = getCol(row, 'niveldeidiomasacreditadosvalenciano', 'valenciano') || (row.length > 24 ? row[24] : '');

    const certIngles = getCol(row, 'acreditacioncentrodeidiomas', 'certificaciondelinglesentidadinstitutoorganizacionqueacreditaeltitulo', 'certificaciondelingles') || (row.length > 25 ? row[25] : '');
    const capacitacion = getCol(row, 'certificadodecapacitacionparalaensenanzadeidiomas', 'capacitacion') || (row.length > 26 ? row[26] : '');

    const practicas = getCol(row, 'hasrealizadopracticascurricularesenalgunodenuestroscentros') || (row.length > 27 ? row[27] : '');
    const centroPracticas = getCol(row, 'encasoafirmativoenlapreguntaanteriorporfavorindicaelcentro') || (row.length > 28 ? row[28] : '');
    const vinculacion = getCol(row, 'vinculacionconlainstitucion', 'vinculacionconlafamiliaconsolacion') || (row.length > 29 ? row[29] : '');

    const etapa = getCol(row, 'etapaeducativadeinteres', 'etapa') || (row.length > 30 ? row[30] : 'Educación Primaria');
    const colegiosInteres = getCol(row, 'localidadesdeinteres', 'colegiosdeinteres', 'colegiosinteres') || (row.length > 31 ? row[31] : '');
    const vacanteEspecifica = getCol(row, 'nombredelavacantesiaplica', 'nombrevacante') || (row.length > 32 ? row[32] : '');
    const comoConocio = getCol(row, 'comohasconocidalaoferta') || (row.length > 33 ? row[33] : '');

    // CV Drive URL: search in dedicated header or scan row for google drive link
    let cvUrl = getCol(row, 'enlacecv', 'micv', 'cv', 'curriculum') || '';
    if (!cvUrl) {
      const driveMatch = row.find((c) => c.includes('drive.google.com') || c.includes('http'));
      if (driveMatch) cvUrl = driveMatch;
    }

    // Name formatting
    const cleanNombre = cleanAccentedText(nombre.trim() || 'Aspirante');
    const cleanApellidos = cleanAccentedText(apellidos.trim() || '');
    const fullName = cleanApellidos ? `${cleanNombre} ${cleanApellidos}` : cleanNombre;

    // Unique Candidate ID based on clean DNI or timestamp + row
    const cleanDni = dni.toUpperCase().replace(/\s/g, '');
    let candId = cleanDni ? `cand-${cleanDni.toLowerCase()}` : `cand-csv-${Date.now()}-${r}`;

    // Handle duplicate DNIs inside the file
    if (cleanDni && seenDnis.has(cleanDni)) {
      candId = `cand-${cleanDni.toLowerCase()}-${r}`;
    }
    if (cleanDni) {
      seenDnis.add(cleanDni);
    }

    const refNum = String(startRefNumber + candidates.length).padStart(2, '0');

    // Tags
    const tags: string[] = ['Importación CSV'];
    if (deca) tags.push('DECA');
    if (nivelIngles) tags.push(`Inglés ${nivelIngles}`);
    if (nivelValenciano) tags.push(`Valenciano ${nivelValenciano}`);
    if (/s[ií]/i.test(practicas)) tags.push('Prácticas Consolación');

    const etapaInfo = mapEtapaAndNiveles(etapa);

    const summary: Candidate = {
      id: candId,
      name: fullName,
      email: email || `${cleanDni.toLowerCase() || 'aspirante'}@consolacion.edu`,
      phone: telefono || '600000000',
      department: etapaInfo.department,
      specialty: cleanAccentedText(tit1) || 'Docencia Colegiada',
      stage: 'revision',
      stageLabel: 'Revisión Curricular',
      source: 'Portal Claustro',
      experienceYears: anio1 ? Math.max(1, new Date().getFullYear() - parseInt(anio1, 10)) : 3,
      education: cleanAccentedText(tit1) || 'Grado Universitario',
      bilingualLevel: nivelIngles || 'B2',
      rating: 4.8,
      appliedDate: timestamp ? timestamp.split(' ')[0] : new Date().toLocaleDateString('es-ES'),
      tags,
      city: cleanAccentedText(ciudad),
      province: cleanAccentedText(provincia)
    };

    const empty = getEmptyCandidateDetails(summary);

    const detailed: CandidateDetailed = {
      ...empty,
      id: candId,
      refId: `Ref: ${refNum}/2026`,
      driveFolderUrl: cvUrl || 'https://drive.google.com/drive/folders/12Of2Jo3kHKBzmPlZYHid67f7_vRIFd4y',
      estadoGeneral: 'En Proceso',
      personal: {
        dni: cleanDni,
        apellidos: cleanApellidos,
        nombre: cleanNombre,
        fechaNacimiento: cleanAccentedText(fechaNac),
        telefono,
        email,
        ciudad: cleanAccentedText(ciudad),
        provincia: cleanAccentedText(provincia),
        cvArchivo: cvUrl ? `CV_${cleanNombre}_${cleanApellidos.replace(/\s+/g, '_')}.pdf` : '',
        cvTamano: 'Enlace Google Drive'
      },
      titulacion: {
        primeraTitulacion: {
          estudios: cleanAccentedText(tit1),
          universidad: cleanAccentedText(univ1),
          anioFinalizacion: anio1
        },
        segundaTitulacion: tit2
          ? {
              estudios: cleanAccentedText(tit2),
              universidad: cleanAccentedText(univ2),
              anioFinalizacion: anio2
            }
          : undefined,
        especialidades: {
          infantil: /s[ií]/i.test(espInfantil) || espInfantil.length > 0,
          primaria: /s[ií]/i.test(espPrimaria) || espPrimaria.length > 0
        },
        master: {
          estudios: cleanAccentedText(master),
          universidad: cleanAccentedText(univMaster),
          anioFinalizacion: anioMaster,
          deca
        },
        idiomas: {
          ingles: nivelIngles,
          frances: nivelFrances,
          catalan: nivelCatalan,
          valenciano: nivelValenciano,
          certificacionIngles: cleanAccentedText(certIngles),
          certificadoCapacitacion: /s[ií]|valenciano|ingles/i.test(capacitacion)
        }
      },
      postulaA: {
        practicasCurriculares: /s[ií]/i.test(practicas),
        centroPracticas: cleanAccentedText(centroPracticas),
        vinculacionConsolacion: cleanAccentedText(vinculacion),
        nivelesEducativos: etapaInfo.niveles,
        colegiosInteres: mapColegiosInteres(colegiosInteres),
        vacanteEspecifica: cleanAccentedText(vacanteEspecifica || tit1),
        comoConocioOferta: cleanAccentedText(comoConocio),
        cvNombreArchivo: cvUrl ? `CV_${cleanNombre}_${cleanApellidos.replace(/\s+/g, '_')}.pdf` : '',
        cvTamano: 'Enlace Google Drive'
      },
      administracion: {
        ...empty.administracion,
        nif: cleanDni,
        driveSyncStatus: cvUrl ? 'sincronizado' : 'pendiente',
        ultimaSincronizacionDrive: cvUrl ? 'Sincronizado vía Google Forms' : 'Pendiente'
      },
      valoracion: {
        ...empty.valoracion,
        entrevista: {
          fecha: new Date().toISOString().split('T')[0],
          entrevistadores: ['Comité de Selección Colegios Consolación'],
          resultado: 'En Proceso'
        }
      }
    };

    // Store raw original values for record preservation
    const rawMap: Record<string, string> = {};
    headerRow.forEach((h, cIdx) => {
      const key = (h || '').trim();
      if (key) {
        rawMap[key] = row[cIdx] || '';
      }
    });

    candidates.push({
      summary,
      detailed,
      raw: rawMap,
      rowNumber: r + 1
    });
  }

  return { candidates, errors };
}
