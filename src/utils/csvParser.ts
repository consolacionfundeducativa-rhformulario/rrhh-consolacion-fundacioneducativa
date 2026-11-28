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
  if (!text) return [];
  const cleanText = text.replace(/^\uFEFF/, '');
  if (!cleanText.trim()) return [];

  // 1. Detect delimiter if not forced
  let delimiter = customDelimiter;
  if (!delimiter) {
    const firstLine = cleanText.slice(0, 1000).split(/\r\n|\n|\r/)[0] || '';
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
  const len = cleanText.length;

  for (let i = 0; i < len; i++) {
    const char = cleanText[i];
    const nextChar = i + 1 < len ? cleanText[i + 1] : '';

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
    .replace(/\bJO[´']SE\b/g, 'JOSÉ')
    .replace(/\bJo[´']se\b/g, 'José')
    .replace(/\bjo[´']se\b/g, 'josé')
    .replace(/a´/g, 'á')
    .replace(/e´/g, 'é')
    .replace(/i´/g, 'í')
    .replace(/o´/g, 'ó')
    .replace(/u´/g, 'ú')
    .replace(/A´/g, 'Á')
    .replace(/E´/g, 'É')
    .replace(/I´/g, 'Í')
    .replace(/O´/g, 'Ó')
    .replace(/U´/g, 'Ú')
    .replace(/´\s*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const LOWERCASE_NAME_PARTICLES = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'i', 'e', 'van', 'von', 'da', 'do', 'dos']);

export function formatPersonNameText(str: string): string {
  const cleaned = cleanAccentedText(str);
  if (!cleaned) return '';
  const hasLetters = /[a-zA-ZáéíóúÁÉÍÓÚñÑüÜàèòÀÈÒçÇ]/.test(cleaned);
  const hasUppercase = /[A-ZÁÉÍÓÚÑÜÀÈÒÇ]/.test(cleaned);
  if (!hasLetters || hasUppercase) {
    return cleaned;
  }
  return cleaned
    .split(/\s+/)
    .map((word, idx) => {
      const lower = word.toLowerCase();
      if (idx > 0 && LOWERCASE_NAME_PARTICLES.has(lower)) {
        return lower;
      }
      return lower.replace(/^([a-záéíóúñüàèòç])/, (m) => m.toUpperCase());
    })
    .join(' ');
}

export function normHeader(h: string): string {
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

const AMBIGUOUS_SHARED_KEYS = new Set(['castellon', 'castello', 'murcia', 'madrid']);

const SORTED_SCHOOL_MAPPING_KEYS = Object.keys(SCHOOL_SHORT_MAPPING).sort((a, b) => {
  const aAmbig = AMBIGUOUS_SHARED_KEYS.has(a) ? 1 : 0;
  const bAmbig = AMBIGUOUS_SHARED_KEYS.has(b) ? 1 : 0;
  if (aAmbig !== bAmbig) return aAmbig - bAmbig;
  return b.length - a.length;
});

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
    } else if (/provincia|zonalevante|zonacentro|zonamurcia|todalared|todosloscentros/.test(norm)) {
      if (!result.includes(t)) {
        result.push(t);
      }
    } else {
      const matchedKey = SORTED_SCHOOL_MAPPING_KEYS.find((key) => {
        if (key.length < 4) return false;
        // Avoid matching generic Madrid when Sede Central is meant
        if (key === 'madrid' && /sedecentral|fundacionconsolacion|fundacioneducativa/.test(norm)) {
          return false;
        }
        return norm.includes(key) || (norm.length >= 4 && key.includes(norm));
      });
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

export function mapEtapaAndNiveles(rawEtapa: string, vacanteEspecifica = ''): {
  department: string;
  stageCode: string;
  niveles: string[];
} {
  const clean = cleanAccentedText(rawEtapa);
  const norm = clean
    .toLowerCase()
    .replace(/l[·•.]l/g, 'll')
    .replace(/['’´`]/g, ' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const vacNorm = cleanAccentedText(vacanteEspecifica)
    .toLowerCase()
    .replace(/l[·•.]l/g, 'll')
    .replace(/['’´`]/g, ' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const niveles: string[] = [];

  if (norm.includes('0-3') || norm.includes('aula infantil') || norm.includes('bressol') || norm.includes('llar d infants')) niveles.push('Aula 0-3');
  if (norm.includes('infantil') || norm.includes('parvulario') || norm.includes('parvulari')) niveles.push('Infantil');
  if (norm.includes('primaria')) niveles.push('Primaria');
  if (norm.includes('secundaria') || /\beso\b/.test(norm)) niveles.push('Secundaria');
  if (norm.includes('bachillerato') || norm.includes('batxillerat')) niveles.push('Bachillerato');
  if (norm.includes('fp') || norm.includes('ciclo') || norm.includes('cicle') || norm.includes('formacion profesional') || norm.includes('formacio professional')) niveles.push('FP');

  const isPasEtapa =
    norm.includes('administracion') ||
    norm.includes('administracio') ||
    /\bpas\b/.test(norm) ||
    /porter|conserj|conserg|recepc|mantenim|limpiez|limpienz|neteja|netejador|cocin|cuin|comedor|menjador|servicios generales|serveis generals|guarderia|escoleta|vetllad|vetlad|vetllara/.test(norm) ||
    ((!norm || norm === 'otros' || norm === 'otra' || norm === 'altres') &&
      /porter|conserj|conserg|recepc|mantenim|limpiez|limpienz|neteja|netejador|cocin|cuin|comedor|menjador|administrativ|administratiu|secretari|auxiliar|enfermer|infermer|monitor[ae]?s?|monitors|vetllador[ae]?s?|vetlador[ae]?s?|vetllara|velador[ae]?s?|cuidador[ae]?s?|lleure|acollida|acogida|escuela matutina|matinera|servicios generales|serveis generals|prevencion de riesgos|prevencio de riscos|recursos humanos|recursos humans|relaciones laborales|relacions laborals/.test(
        vacNorm
      ));

  let department = 'Secundaria y Bachillerato';
  let stageCode = 'SEC';

  if (isPasEtapa) {
    department = 'Personal de Administración y Servicios (PAS)';
    stageCode = 'PAS';
    if (niveles.length === 0) {
      niveles.push('PAS');
    }
  } else if ((norm.includes('infantil') || norm.includes('parvulari')) && norm.includes('primaria')) {
    department = 'Educación Infantil y Primaria';
    stageCode = 'INF_PRIM';
  } else if (norm.includes('infantil') || norm.includes('parvulari') || norm.includes('bressol')) {
    department = 'Educación Infantil';
    stageCode = 'INF';
  } else if (norm.includes('primaria')) {
    department = 'Educación Primaria';
    stageCode = 'PRIM';
  } else if (norm.includes('secundaria') || norm.includes('bachillerato') || norm.includes('batxillerat')) {
    department = 'Secundaria y Bachillerato';
    stageCode = 'SEC';
  } else if (norm.includes('orientacion') || norm.includes('orientacio')) {
    department = 'Departamento de Orientación';
    stageCode = 'ORIENTACION';
    if (niveles.length === 0) niveles.push('Orientación');
  } else if (norm === 'otros' || norm === 'otra' || norm === 'altres') {
    department = 'Otros';
    stageCode = 'OTROS';
    if (niveles.length === 0) niveles.push('Otros');
  } else if (!norm) {
    department = 'Educación Primaria';
    stageCode = 'PRIM';
  }

  if (niveles.length === 0) {
    niveles.push('Secundaria');
  }

  return { department, stageCode, niveles };
}

function formatAppliedDateEs(rawTimestamp?: string, isoFallback?: string, monthFirst = false): string {
  const trimmed = (rawTimestamp || '').trim();
  const isLiteralHeader = /^(marca temporal|fecha de registro|fecha registro)$/i.test(trimmed);
  if (trimmed && !isLiteralHeader) {
    const datePart = trimmed.split(/[\sT]/)[0];
    const parts = datePart.split(/[\/-]/);
    if (parts.length === 3 && /^\d+$/.test(parts[0]) && /^\d+$/.test(parts[1]) && /^\d+$/.test(parts[2])) {
      if (parts[0].length === 4) {
        // YYYY-MM-DD -> DD/MM/YYYY
        return `${parts[2].padStart(2, '0')}/${parts[1].padStart(2, '0')}/${parts[0]}`;
      }
      const p0 = parseInt(parts[0], 10);
      const p1 = parseInt(parts[1], 10);
      const isUsMonthFirst = (p1 > 12 && p0 >= 1 && p0 <= 12) || (monthFirst && p0 >= 1 && p0 <= 12 && p1 >= 1 && p1 <= 31);
      if (isUsMonthFirst) {
        // MM/DD/YYYY -> DD/MM/YYYY
        return `${String(p1).padStart(2, '0')}/${String(p0).padStart(2, '0')}/${parts[2]}`;
      }
      // D/M/YYYY -> DD/MM/YYYY
      return `${parts[0].padStart(2, '0')}/${parts[1].padStart(2, '0')}/${parts[2]}`;
    }
    return datePart;
  }
  if (isoFallback) {
    const parsed = new Date(isoFallback);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toLocaleDateString('es-ES', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
    }
  }
  if (isLiteralHeader || !trimmed) {
    return '';
  }
  return new Date().toLocaleDateString('es-ES', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export interface MapFormFieldsOptions {
  rowNumber?: number;
  startRefNumber?: number;
  indexOffset?: number;
  sourceTag?: string;
  submittedAtIso?: string;
  responseId?: string;
  respondentEmail?: string;
  seenDnis?: Set<string>;
  monthFirstTimestamps?: boolean;
}

/**
 * Maps a flat header->value dictionary (from Google Forms API or CSV row)
 * into full Claustro Candidate + CandidateDetailed models.
 */
export function mapFormFieldsToCandidate(
  rawFields: Record<string, string>,
  options: MapFormFieldsOptions = {}
): ParsedCsvCandidate {
  const {
    rowNumber = 1,
    startRefNumber = 1,
    indexOffset = 0,
    sourceTag = 'Google Forms',
    submittedAtIso,
    responseId,
    respondentEmail,
    seenDnis,
    monthFirstTimestamps = false,
  } = options;

  const normMap: Record<string, string> = {};
  Object.entries(rawFields).forEach(([key, val]) => {
    const n = normHeader(key);
    if (n && normMap[n] === undefined) {
      normMap[n] = (val ?? '').trim();
    }
  });

  const getField = (...aliases: string[]): string => {
    for (const a of aliases) {
      const na = normHeader(a);
      if (normMap[na] !== undefined && normMap[na] !== '') {
        return normMap[na];
      }
    }
    return '';
  };

  const regNum = getField('nregistro', 'noregistro', 'numeroderegistro');
  const timestamp = getField('fechaderegistro', 'fecharegistro', 'marcatemporal', 'marcatemporala');
  const dni = getField('dninie', 'dni', 'nie', 'nif', 'documento');
  const apellidos = getField('apellidos', 'apellido', 'cognoms', 'col2');
  const nombre = getField('nombre', 'nom');
  const fechaNac = getField('fechadenacimiento', 'fechanacimiento', 'fechanac', 'datadenaixement');
  const telefono = getField('telefono', 'telefonodecontacto', 'movil', 'telefon', 'telefondecontacte');
  const email = getField('emaildecontacto', 'correoelectronico', 'correo', 'email', 'direcciondecorreoelectronico', 'correu', 'correuelectronic', 'adrecadecorreu') || (respondentEmail || '').trim();
  const ciudad = getField('localidad', 'ciudadderesidencia', 'ciudad', 'municipio', 'ciutat', 'localitat', 'municipi');
  const provincia = getField('provincia');

  const tit1 = getField('titulacion1', '1titulacionestudiosdegradolicenciatura', '1titulacion', 'titulacion', 'titulacio1', '1atitulacio', 'titulacio');
  const univ1 = getField('universidad1', 'universidad1titulacion', 'universitat1');
  const anio1 = getField('ano1', 'anodefinalizacion1titulacion', 'any1');

  const tit2 = getField('titulacion2', '2titulacionopcionalestudiosdegradolicenciatura', '2titulacion', 'titulacio2', '2atitulacio');
  const univ2 = getField('universidad2', 'universidad2titulacion', 'universitat2');
  const anio2 = getField('ano2', 'anodefinalizacion2titulacion', 'any2');

  const espInfantil = getField('colp', 'especialidadmaestroaeneducacioninfantil', 'especialitatmestreeneducacioinfantil');
  const espPrimaria = getField('colq', 'especialidadmaestroaeneducacionprimaria', 'especialitatmestreeneducacioprimaria');

  const master = getField('masterformacioncomplementaria', 'estudiosdemaster', 'master', 'estudisdemaster');
  const univMaster = getField('centrodelmasterformacion', 'universidaddelmaster', 'universitatdelmaster');
  const anioMaster = getField('anomasterformacion', 'anodefinalizaciondelmaster', 'anydelmaster');

  const decaStr = getField('colu', 'deca');
  const deca = /s[ií]/i.test(decaStr);

  const nivelIngles = getField('colv', 'niveldeidiomasacreditadosingles', 'ingles', 'angles');
  const nivelFrances = getField('colw', 'niveldeidiomasacreditadosfrances', 'frances');
  const nivelCatalan = getField('colx', 'niveldeidiomasacreditadoscatalan', 'catalan', 'catala');
  const nivelValenciano = getField('coly', 'niveldeidiomasacreditadosvalenciano', 'valenciano', 'valencia');

  const certIngles = getField(
    'acreditacioncentrodeidiomas',
    'certificaciondelinglesentidadinstitutoorganizacionqueacreditaeltitulo',
    'certificaciondelingles'
  ).replace(/^[:\-–\s]+/, '').trim();
  const capacitacion = getField(
    'otrosidiomas',
    'certificadodecapacitacionparalaensenanzadeidiomas',
    'capacitacion',
    'capacitacio'
  );

  const practicas = getField('colab', 'hasrealizadopracticascurricularesenalgunodenuestroscentros');
  const centroPracticas = getField('colac', 'encasoafirmativoenlapreguntaanteriorporfavorindicaelcentro');
  const vinculacion = getField('vinculacionconlainstitucion', 'vinculacionconlafamiliaconsolacion', 'vinculacio');

  const etapa = getField('etapaeducativadeinteres', 'etapa');
  const colegiosInteres = getField('localidadesdeinteres', 'colegiosdeinteres', 'colegiosinteres', 'collegisdinteres', 'centresdinteres');
  const vacanteEspecifica = getField('colag', 'nombredelavacantesiaplica', 'nombrevacante');
  const comoConocio = getField('colah', 'comohasconocidalaoferta');
  const observacionesExtra = getField('columna36', 'observaciones', 'comentarios', 'observacions', 'comentaris', 'col35');

  let cvUrl = getField('enlacecv', 'micv', 'cv', 'curriculum', 'elmeucv');
  if (!cvUrl) {
    const driveVal = Object.values(rawFields).find(
      (v) => typeof v === 'string' && (v.includes('drive.google.com') || v.startsWith('http'))
    );
    if (driveVal) cvUrl = driveVal.trim();
  }

  const cleanNombre = formatPersonNameText(nombre || 'Aspirante');
  const cleanApellidos = formatPersonNameText(apellidos || '');
  const fullName = cleanApellidos ? `${cleanNombre} ${cleanApellidos}` : cleanNombre;
  const cleanCiudad = formatPersonNameText(ciudad);
  const cleanProvincia = formatPersonNameText(provincia);
  const cleanEmail = email.trim().toLowerCase();

  const cleanDni = dni.toUpperCase().replace(/\s/g, '');
  let candId = cleanDni
    ? `cand-${cleanDni.toLowerCase().replace(/[^a-z0-9]/g, '')}`
    : responseId
      ? `cand-gf-${responseId.toLowerCase().replace(/[^a-z0-9_-]/g, '')}`
      : `cand-csv-${Date.now()}-${rowNumber}`;

  if (cleanDni && seenDnis?.has(cleanDni)) {
    candId = `${candId}-${rowNumber}`;
  }
  if (cleanDni && seenDnis) {
    seenDnis.add(cleanDni);
  }

  const parsedRegNum = regNum && /^\d+$/.test(regNum.trim()) ? regNum.trim() : '';
  const refNum = parsedRegNum || String(startRefNumber + indexOffset).padStart(2, '0');

  const tags: string[] = [sourceTag];
  if (deca) tags.push('DECA');
  if (nivelIngles) tags.push(`Inglés ${nivelIngles}`);
  if (nivelValenciano) tags.push(`Valenciano ${nivelValenciano}`);
  if (nivelCatalan) tags.push(`Catalán ${nivelCatalan}`);
  if (/s[ií]/i.test(practicas)) tags.push('Prácticas Consolación');

  const pushSpecialtyTag = (rawVal: string) => {
    const cleanedEsp = cleanAccentedText(rawVal);
    if (!cleanedEsp || /^(s[ií]|no|ninguna?|no aplica)$/i.test(cleanedEsp)) return;
    const tag = `Esp. ${cleanedEsp}`;
    if (!tags.some((t) => t.toLowerCase() === tag.toLowerCase())) {
      tags.push(tag);
    }
  };
  pushSpecialtyTag(espInfantil);
  pushSpecialtyTag(espPrimaria);

  const etapaInfo = mapEtapaAndNiveles(etapa, vacanteEspecifica);
  const anioParsed = parseInt(anio1, 10);

  const summary: Candidate = {
    id: candId,
    name: fullName,
    email: cleanEmail || `${cleanDni.toLowerCase() || 'aspirante'}@consolacion.edu`,
    phone: telefono || '600000000',
    department: etapaInfo.department,
    specialty:
      cleanAccentedText(tit1) ||
      cleanAccentedText(vacanteEspecifica) ||
      (etapaInfo.stageCode === 'PAS' ? 'Personal PAS' : 'Docencia Colegiada'),
    stage: 'revision',
    stageLabel: 'Revisión Curricular',
    source: 'Portal Claustro',
    experienceYears: !Number.isNaN(anioParsed) && anioParsed > 1950
      ? Math.max(1, new Date().getFullYear() - anioParsed)
      : 3,
    education: cleanAccentedText(tit1) || (etapaInfo.stageCode === 'PAS' ? 'Perfiles y PAS' : 'Grado Universitario'),
    bilingualLevel: nivelIngles || (nivelValenciano || nivelCatalan ? 'C1' : 'No especificado'),
    rating: 4.8,
    appliedDate: formatAppliedDateEs(timestamp, submittedAtIso, monthFirstTimestamps),
    tags,
    city: cleanCiudad,
    province: cleanProvincia,
  };

  const empty = getEmptyCandidateDetails(summary);

  const detailed: CandidateDetailed = {
    ...empty,
    id: candId,
    refId: `Ref: ${refNum}/2026`,
    driveFolderUrl: cvUrl || 'https://drive.google.com/drive/folders/1KCdGQnnyx4KQi4sJptFvyoCpdZsS9jVq',
    estadoGeneral: 'En Proceso',
    personal: {
      dni: cleanDni,
      apellidos: cleanApellidos,
      nombre: cleanNombre,
      fechaNacimiento: cleanAccentedText(fechaNac),
      telefono,
      email: summary.email,
      ciudad: cleanCiudad,
      provincia: cleanProvincia,
      cvArchivo: cvUrl ? `CV_${cleanNombre}_${cleanApellidos.replace(/\s+/g, '_')}.pdf` : '',
      cvTamano: 'Enlace Google Drive',
    },
    titulacion: {
      primeraTitulacion: {
        estudios: cleanAccentedText(tit1),
        universidad: cleanAccentedText(univ1),
        anioFinalizacion: anio1,
      },
      segundaTitulacion: tit2
        ? {
            estudios: cleanAccentedText(tit2),
            universidad: cleanAccentedText(univ2),
            anioFinalizacion: anio2,
          }
        : undefined,
      especialidades: {
        infantil: /infantil|parvulari|religi[oó]n?|audici[oó]n?|pedagog[ií]a|ingl[eé]s|angl[eè]s|m[uú]sica|f[ií]sica/i.test(espInfantil) || /infantil|parvulari/i.test(espPrimaria) || /^\s*s[ií]\b/i.test(espInfantil),
        primaria: /prim[aà]ria|audici[oó]n?|pedagog[ií]a|ingl[eé]s|angl[eè]s|m[uú]sica|f[ií]sica|religi[oó]n?|franc[eèé]s/i.test(espPrimaria) || /^\s*s[ií]\b/i.test(espPrimaria),
      },
      master: {
        estudios: cleanAccentedText(master),
        universidad: cleanAccentedText(univMaster),
        anioFinalizacion: anioMaster,
        deca,
      },
      idiomas: {
        ingles: nivelIngles,
        frances: nivelFrances,
        catalan: nivelCatalan,
        valenciano: nivelValenciano,
        certificacionIngles: cleanAccentedText(certIngles),
        certificadoCapacitacion: /s[ií]|valenci[aà]n?|catal[aà]n?|ingl[eé]s|angl[eè]s|capacitaci/i.test(capacitacion),
      },
    },
    postulaA: {
      practicasCurriculares: /s[ií]/i.test(practicas),
      centroPracticas: cleanAccentedText(centroPracticas),
      vinculacionConsolacion: cleanAccentedText(vinculacion),
      nivelesEducativos: etapaInfo.niveles,
      colegiosInteres: mapColegiosInteres(colegiosInteres),
      vacanteEspecifica: cleanAccentedText(vacanteEspecifica),
      comoConocioOferta: cleanAccentedText(comoConocio),
      cvNombreArchivo: cvUrl ? `CV_${cleanNombre}_${cleanApellidos.replace(/\s+/g, '_')}.pdf` : '',
      cvTamano: 'Enlace Google Drive',
      comentarios: cleanAccentedText(observacionesExtra),
    },
    administracion: {
      ...empty.administracion,
      nif: cleanDni,
      driveSyncStatus: cvUrl ? 'sincronizado' : 'pendiente',
      ultimaSincronizacionDrive: cvUrl ? `Sincronizado vía ${sourceTag}` : 'Pendiente',
    },
    valoracion: {
      ...empty.valoracion,
      entrevista: {
        fecha: new Date().toISOString().split('T')[0],
        entrevistadores: ['Comité de Selección Colegios Consolación'],
        resultado: 'En Proceso',
      },
    },
  };

  return {
    summary,
    detailed,
    raw: rawFields,
    rowNumber,
  };
}

export const GOOGLE_FORMS_POSITIONAL_HEADERS = [
  'Marca temporal',
  'DNI',
  'Apellidos',
  'Nombre',
  'Fecha de nacimiento',
  'Teléfono de contacto',
  'Email de contacto',
  'Ciudad de residencia',
  'Provincia',
  '1ª Titulación: Estudios de Grado/Licenciatura',
  'Universidad 1ª Titulación',
  'Año de finalización 1ª Titulación',
  '2ª Titulación (opcional): Estudios de Grado/Licenciatura',
  'Universidad 2ª Titulación',
  'Año de finalización 2ª Titulación',
  'Especialidad Maestro/a en Educación Infantil',
  'Especialidad Maestro/a en Educación Primaria',
  'Estudios de Máster',
  'Universidad del Máster',
  'Año de finalización del Máster',
  'DECA',
  'Nivel de Idiomas (acreditados) [Inglés]',
  'Nivel de Idiomas (acreditados) [Francés]',
  'Nivel de Idiomas (acreditados) [Catalán]',
  'Nivel de Idiomas (acreditados) [Valenciano]',
  'Certificación del Inglés (entidad/instituto/organización que acredita el título)',
  'Certificado de capacitación para la enseñanza de idiomas',
  '¿Has realizado prácticas curriculares en alguno de nuestros centros?',
  'En caso afirmativo en la pregunta anterior, por favor indica el centro',
  'Vinculación con la familia Consolación',
  'Etapa',
  'Colegio(s) de interés',
  'Nombre de la vacante (si aplica)',
  '¿Cómo has conocido la oferta?',
  'Acepto la Política de Privacidad y la Ley Orgánica de Protección de Datos',
  'Comentarios',
  'Mi CV',
];

const LEGACY_CARINA_KEY_TO_COL_INDEX: Record<string, number> = {
  [normHeader('Marca temporal')]: 0,
  [normHeader('19007236J')]: 1,
  [normHeader('FERRÉ TOMÁS')]: 2,
  [normHeader('CARINA')]: 3,
  [normHeader('06/04/1976')]: 4,
  [normHeader('635414181')]: 5,
  [normHeader('kferre@hotmail.es')]: 6,
  [normHeader('VINAROS')]: 7,
  [normHeader('Castellón')]: 8,
  [normHeader('Filología Hispánica /Lengua y Literatura Española')]: 9,
  [normHeader('UNED')]: 10,
  [normHeader('2020')]: 11,
  [normHeader('No')]: 27,
  [normHeader('Ninguna')]: 29,
  [normHeader('Educación Secundaria y Bachillerato')]: 30,
  [normHeader('Benicarló, Vinaroz, Tortosa')]: 31,
  [normHeader('No hay oferta, incluyo mi CV en la base de datos para futuras vacantes')]: 33,
  [normHeader('Sí, acepto')]: 34,
  [normHeader('https://drive.google.com/open?id=12HSIWyvXtk2tCUKBNc5W3ocrAbRmA20R')]: 36,
};

/**
 * Remaps raw_data objects stored before headerless/blank-header CSV fixes into
 * canonical Google Forms headers (preserving metadata keys like submittedAtIso).
 */
export function normalizeUnmappedRawData(
  rawObj: Record<string, any>
): { normalized: Record<string, string>; wasLegacyUnmapped: boolean } {
  const flatRaw: Record<string, string> = {};
  Object.entries(rawObj || {}).forEach(([k, v]) => {
    flatRaw[k] = Array.isArray(v) ? v.join(', ') : String(v ?? '');
  });

  const normKeys = new Set(Object.keys(flatRaw).map((k) => normHeader(k)));
  const isCarinaLegacy =
    normKeys.has('19007236j') ||
    normKeys.has('kferrehotmailes') ||
    (normKeys.has('carina') && normKeys.has('ferretomas'));

  const hasCanonicalIdentity =
    normKeys.has('nombre') &&
    (normKeys.has('apellidos') || normKeys.has('emaildecontacto') || normKeys.has('dni') || normKeys.has('dninie'));

  if (!isCarinaLegacy && hasCanonicalIdentity) {
    // Still upgrade blank positional headers Col_2 / Col_35 if present
    const upgraded: Record<string, string> = { ...flatRaw };
    Object.entries(flatRaw).forEach(([k, val]) => {
      const m = /^col_?(\d+)$/i.exec(k.trim());
      if (m) {
        const colIdx = parseInt(m[1], 10);
        if (colIdx === 2 && !upgraded['Apellidos']) upgraded['Apellidos'] = val;
        if (colIdx === 35 && !upgraded['Comentarios']) upgraded['Comentarios'] = val;
      }
    });
    return { normalized: upgraded, wasLegacyUnmapped: false };
  }

  const normalized: Record<string, string> = {};
  let remappedCount = 0;

  Object.entries(flatRaw).forEach(([k, val]) => {
    const trimmedKey = k.trim();
    const nk = normHeader(trimmedKey);

    if (isCarinaLegacy && LEGACY_CARINA_KEY_TO_COL_INDEX[nk] !== undefined) {
      const colIdx = LEGACY_CARINA_KEY_TO_COL_INDEX[nk];
      const canonicalHeader = GOOGLE_FORMS_POSITIONAL_HEADERS[colIdx];
      if (canonicalHeader && (normalized[canonicalHeader] === undefined || normalized[canonicalHeader] === '')) {
        normalized[canonicalHeader] = val;
        if (colIdx > 0) remappedCount += 1;
        return;
      }
    }

    const colMatch = /^col_?(\d+)$/i.exec(trimmedKey);
    if (colMatch) {
      const colIdx = parseInt(colMatch[1], 10);
      if (colIdx >= 0 && colIdx < GOOGLE_FORMS_POSITIONAL_HEADERS.length) {
        const canonicalHeader = GOOGLE_FORMS_POSITIONAL_HEADERS[colIdx];
        if (normalized[canonicalHeader] === undefined || normalized[canonicalHeader] === '') {
          normalized[canonicalHeader] = val;
          remappedCount += 1;
          return;
        }
      }
    }

    if (normalized[trimmedKey] === undefined) {
      normalized[trimmedKey] = val;
    }
  });

  return {
    normalized,
    wasLegacyUnmapped: isCarinaLegacy || (!hasCanonicalIdentity && remappedCount >= 3),
  };
}

export function hasMonthFirstDatesInRawRows(rawList: Record<string, string>[]): boolean {
  for (const raw of rawList) {
    const ts =
      raw['Marca temporal'] ||
      raw['Fecha de registro'] ||
      raw['Fecha registro'] ||
      '';
    const trimmed = ts.trim();
    if (!trimmed) continue;
    const datePart = trimmed.split(/[\sT]/)[0];
    const parts = datePart.split(/[\/-]/);
    if (parts.length === 3 && parts[0].length <= 2) {
      const p0 = parseInt(parts[0], 10);
      const p1 = parseInt(parts[1], 10);
      if (p1 > 12 && p0 >= 1 && p0 <= 12) {
        return true;
      }
    }
  }
  return false;
}

function isLikelyCandidateDataRow(row: string[]): boolean {
  if (!row || row.length < 5) return false;
  const hasEmail = row.slice(0, 12).some((c) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((c || '').trim()));
  const hasDni = row
    .slice(0, 5)
    .some((c) => /^([0-9]{7,8}[A-Za-z]?|[XYZxyz][0-9]{6,8}[A-Za-z]?)$/.test((c || '').trim()));
  const hasDriveUrl = row.some((c) => /drive\.google\.com/i.test(c || ''));
  return hasEmail || hasDni || hasDriveUrl;
}

function detectMonthFirstTimestamps(rows: string[][], startIdx: number, tsColIdx: number): boolean {
  if (tsColIdx < 0) return false;
  for (let i = startIdx; i < rows.length; i++) {
    const raw = (rows[i]?.[tsColIdx] || '').trim();
    if (!raw) continue;
    const datePart = raw.split(/[\sT]/)[0];
    const parts = datePart.split(/[\/-]/);
    if (parts.length === 3 && parts[0].length <= 2) {
      const p0 = parseInt(parts[0], 10);
      const p1 = parseInt(parts[1], 10);
      if (p1 > 12 && p0 >= 1 && p0 <= 12) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Maps parsed CSV rows into Candidate and CandidateDetailed models.
 */
export function convertCsvRowsToCandidates(
  rows: string[][],
  startRefNumber = 1
): { candidates: ParsedCsvCandidate[]; errors: string[] } {
  if (rows.length === 0) {
    return { candidates: [], errors: ['El archivo no contiene filas de datos suficientes.'] };
  }

  let headerRow = rows[0];
  let dataStartIndex = 1;

  if (isLikelyCandidateDataRow(rows[0])) {
    // Row 0 already contains candidate data (headerless CSV or overwritten first cell like 'Marca temporal;DNI;Apellidos;...')
    const hasRegCol =
      /^\d+$/.test((rows[0][0] || '').trim()) &&
      /^([0-9]{7,8}[A-Za-z]|[XYZxyz][0-9]{6,8}[A-Za-z]?)$/.test((rows[0][2] || '').trim());
    headerRow = hasRegCol
      ? ['Nº registro', ...GOOGLE_FORMS_POSITIONAL_HEADERS]
      : [...GOOGLE_FORMS_POSITIONAL_HEADERS];
    dataStartIndex = 0;
  } else {
    if (rows.length < 2) {
      return { candidates: [], errors: ['El archivo no contiene filas de datos suficientes.'] };
    }
    // Repair standard Google Forms exports where Col 2 (Apellidos) or Col 35 (Comentarios) have blank header cells
    const h0 = normHeader(headerRow[0] || '');
    const h1 = normHeader(headerRow[1] || '');
    if (h0 === 'marcatemporal' && (h1 === 'dni' || h1 === 'dninie')) {
      headerRow = headerRow.map((h, idx) => {
        if (!h || !h.trim()) {
          if (idx === 2) return 'Apellidos';
          if (idx === 35) return 'Comentarios';
        }
        return h;
      });
    }
  }

  const tsColIdx = headerRow.findIndex((h) => {
    const nh = normHeader(h || '');
    return nh === 'marcatemporal' || nh === 'fechaderegistro' || nh === 'fecharegistro';
  });
  const monthFirstTimestamps = detectMonthFirstTimestamps(rows, dataStartIndex, tsColIdx);

  const candidates: ParsedCsvCandidate[] = [];
  const errors: string[] = [];
  const seenDnis = new Set<string>();

  for (let r = dataStartIndex; r < rows.length; r++) {
    const row = rows[r];
    if (row.length === 0 || row.every((c) => !c.trim())) continue;

    const rawMap: Record<string, string> = {};
    headerRow.forEach((h, cIdx) => {
      const key = (h || '').trim() || `Col_${cIdx}`;
      rawMap[key] = row[cIdx] || '';
    });

    candidates.push(
      mapFormFieldsToCandidate(rawMap, {
        rowNumber: r + 1,
        startRefNumber,
        indexOffset: candidates.length,
        sourceTag: 'Importación CSV',
        seenDnis,
        monthFirstTimestamps,
      })
    );
  }

  return { candidates, errors };
}

