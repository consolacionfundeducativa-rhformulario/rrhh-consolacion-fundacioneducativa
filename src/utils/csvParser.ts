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
 * Normalizes a header string for reliable matching.
 */
function normHeader(h: string): string {
  return (h || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

export const SCHOOL_SHORT_MAPPING: Record<string, string> = {
  'castellondelaplana': 'Colegio Consolación (Castellón de la Plana)',
  'castellon': 'Colegio Consolación (Castellón de la Plana)',
  'villarreal': 'Colegio Consolación (Villarreal)',
  'vilareal': 'Colegio Consolación (Villarreal)',
  'burriana': 'Colegio Consolación (Burriana)',
  'benicarlo': 'Colegio Consolación (Benicarló)',
  'vinaros': 'Colegio Consolación (Vinaròs)',
  'vinaroz': 'Colegio Consolación (Vinaròs)',
  'espinardo': 'Colegio Consolación (Murcia - Espinardo)',
  'murcia': 'Colegio Consolación (Murcia - Espinardo)',
  'caravaca': 'Colegio Consolación (Caravaca de la Cruz)',
  'caravacadelacruz': 'Colegio Consolación (Caravaca de la Cruz)',
  'madrid': 'Colegio Ntra. Sra. de la Consolación (Madrid - Chamartín)',
  'chamartin': 'Colegio Ntra. Sra. de la Consolación (Madrid - Chamartín)',
  'quintanardelaorden': 'Colegio Consolación (Quintanar de la Orden - Toledo)',
  'quintanar': 'Colegio Consolación (Quintanar de la Orden - Toledo)',
  'villacanas': 'Colegio Consolación (Villacañas - Toledo)',
  'zaragoza': 'Colegio Consolación (Zaragoza)',
  'ciudadela': 'Colegio Consolación (Ciudadella - Menorca)',
  'ciutadella': 'Colegio Consolación (Ciudadella - Menorca)',
  'menorca': 'Colegio Consolación (Ciudadella - Menorca)',
  'tortosa': 'Colegio Consolación (Tortosa - Tarragona)',
  'reus': 'Colegio Consolación (Reus - Tarragona)',
};

export function mapColegiosInteres(rawStr: string): string[] {
  if (!rawStr || !rawStr.trim()) return [];
  const tokens = rawStr.split(/[,;\n]/).map((t) => t.trim()).filter(Boolean);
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
      if (!result.includes(t)) {
        result.push(t);
      }
    }
  }

  return result;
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
    const timestamp = getCol(row, 'marcatemporal') || row[0] || '';
    const dni = getCol(row, 'dni') || row[1] || '';
    const apellidos = getCol(row, 'apellidos') || (row.length > 2 && !getCol(row, 'apellidos') ? row[2] : '');
    const nombre = getCol(row, 'nombre') || (row.length > 3 ? row[3] : '');
    const fechaNac = getCol(row, 'fechadenacimiento', 'fechanacimiento') || (row.length > 4 ? row[4] : '');
    const telefono = getCol(row, 'telefonodecontacto', 'telefono') || (row.length > 5 ? row[5] : '');
    const email = getCol(row, 'emaildecontacto', 'email') || (row.length > 6 ? row[6] : '');
    const ciudad = getCol(row, 'ciudadderesidencia', 'ciudad') || (row.length > 7 ? row[7] : '');
    const provincia = getCol(row, 'provincia') || (row.length > 8 ? row[8] : '');

    const tit1 = getCol(row, '1titulacionestudiosdegradolicenciatura', '1titulacion', 'titulacion') || (row.length > 9 ? row[9] : '');
    const univ1 = getCol(row, 'universidad1titulacion') || (row.length > 10 ? row[10] : '');
    const anio1 = getCol(row, 'anodefinalizacion1titulacion') || (row.length > 11 ? row[11] : '');

    const tit2 = getCol(row, '2titulacionopcionalestudiosdegradolicenciatura', '2titulacion') || (row.length > 12 ? row[12] : '');
    const univ2 = getCol(row, 'universidad2titulacion') || (row.length > 13 ? row[13] : '');
    const anio2 = getCol(row, 'anodefinalizacion2titulacion') || (row.length > 14 ? row[14] : '');

    const espInfantil = getCol(row, 'especialidadmaestroaeneducacioninfantil') || (row.length > 15 ? row[15] : '');
    const espPrimaria = getCol(row, 'especialidadmaestroaeneducacionprimaria') || (row.length > 16 ? row[16] : '');

    const master = getCol(row, 'estudiosdemaster', 'master') || (row.length > 17 ? row[17] : '');
    const univMaster = getCol(row, 'universidaddelmaster') || (row.length > 18 ? row[18] : '');
    const anioMaster = getCol(row, 'anodefinalizaciondelmaster') || (row.length > 19 ? row[19] : '');

    const decaStr = getCol(row, 'deca') || (row.length > 20 ? row[20] : '');
    const deca = /s[ií]/i.test(decaStr);

    const nivelIngles = getCol(row, 'niveldeidiomasacreditadosingles', 'ingles') || (row.length > 21 ? row[21] : '');
    const nivelFrances = getCol(row, 'niveldeidiomasacreditadosfrances', 'frances') || (row.length > 22 ? row[22] : '');
    const nivelCatalan = getCol(row, 'niveldeidiomasacreditadoscatalan', 'catalan') || (row.length > 23 ? row[23] : '');
    const nivelValenciano = getCol(row, 'niveldeidiomasacreditadosvalenciano', 'valenciano') || (row.length > 24 ? row[24] : '');

    const certIngles = getCol(row, 'certificaciondelinglesentidadinstitutoorganizacionqueacreditaeltitulo', 'certificaciondelingles') || (row.length > 25 ? row[25] : '');
    const capacitacion = getCol(row, 'certificadodecapacitacionparalaensenanzadeidiomas', 'capacitacion') || (row.length > 26 ? row[26] : '');

    const practicas = getCol(row, 'hasrealizadopracticascurricularesenalgunodenuestroscentros') || (row.length > 27 ? row[27] : '');
    const centroPracticas = getCol(row, 'encasoafirmativoenlapreguntaanteriorporfavorindicaelcentro') || (row.length > 28 ? row[28] : '');
    const vinculacion = getCol(row, 'vinculacionconlafamiliaconsolacion') || (row.length > 29 ? row[29] : '');

    const etapa = getCol(row, 'etapa') || (row.length > 30 ? row[30] : 'Educación Primaria');
    const colegiosInteres = getCol(row, 'colegiosdeinteres', 'colegiosinteres') || (row.length > 31 ? row[31] : '');
    const vacanteEspecifica = getCol(row, 'nombredelavacantesiaplica', 'nombrevacante') || (row.length > 32 ? row[32] : '');
    const comoConocio = getCol(row, 'comohasconocidalaoferta') || (row.length > 33 ? row[33] : '');

    // CV Drive URL: search in dedicated header or scan row for google drive link
    let cvUrl = getCol(row, 'micv', 'cv', 'curriculum') || '';
    if (!cvUrl) {
      const driveMatch = row.find((c) => c.includes('drive.google.com') || c.includes('http'));
      if (driveMatch) cvUrl = driveMatch;
    }

    // Name formatting
    const cleanNombre = nombre.trim() || 'Aspirante';
    const cleanApellidos = apellidos.trim() || '';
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

    const summary: Candidate = {
      id: candId,
      name: fullName,
      email: email || `${cleanDni.toLowerCase() || 'aspirante'}@consolacion.edu`,
      phone: telefono || '600000000',
      department: etapa || 'Educación Primaria',
      specialty: tit1 || 'Docencia Colegiada',
      stage: 'revision',
      stageLabel: 'Revisión Curricular',
      source: 'Portal Claustro',
      experienceYears: anio1 ? Math.max(1, new Date().getFullYear() - parseInt(anio1, 10)) : 3,
      education: tit1 || 'Grado Universitario',
      bilingualLevel: nivelIngles || 'B2',
      rating: 4.8,
      appliedDate: timestamp ? timestamp.split(' ')[0] : new Date().toLocaleDateString('es-ES'),
      tags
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
        fechaNacimiento: fechaNac,
        telefono,
        email,
        ciudad,
        provincia,
        cvArchivo: cvUrl ? `CV_${cleanNombre}_${cleanApellidos.replace(/\s+/g, '_')}.pdf` : '',
        cvTamano: 'Enlace Google Drive'
      },
      titulacion: {
        primeraTitulacion: {
          estudios: tit1,
          universidad: univ1,
          anioFinalizacion: anio1
        },
        segundaTitulacion: tit2
          ? {
              estudios: tit2,
              universidad: univ2,
              anioFinalizacion: anio2
            }
          : undefined,
        especialidades: {
          infantil: /s[ií]/i.test(espInfantil) || espInfantil.length > 0,
          primaria: /s[ií]/i.test(espPrimaria) || espPrimaria.length > 0
        },
        master: {
          estudios: master,
          universidad: univMaster,
          anioFinalizacion: anioMaster,
          deca
        },
        idiomas: {
          ingles: nivelIngles,
          frances: nivelFrances,
          catalan: nivelCatalan,
          valenciano: nivelValenciano,
          certificacionIngles: certIngles,
          certificadoCapacitacion: /s[ií]|valenciano|ingles/i.test(capacitacion)
        }
      },
      postulaA: {
        practicasCurriculares: /s[ií]/i.test(practicas),
        centroPracticas,
        vinculacionConsolacion: vinculacion,
        nivelesEducativos: [etapa],
        colegiosInteres: mapColegiosInteres(colegiosInteres),
        vacanteEspecifica: vacanteEspecifica || tit1,
        comoConocioOferta: comoConocio,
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
