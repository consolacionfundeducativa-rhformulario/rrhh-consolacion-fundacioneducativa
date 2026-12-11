import { memoizeShortText } from './memo';

/**
 * Multilingual matching and normalization utility for Castellano, Valenciano, and Catalán.
 * Ensures CV parsing, candidate classification, keyword search, Criba matching, and Drive queries
 * treat equivalent academic, PAS, stage, subject, and geographic terms identically across all 3 languages.
 */

const EQUIVALENCE_GROUPS: string[][] = [
  // Educación / Etapas / Títulos / Roles docentes
  ['educacion', 'educacio', 'ensenyament', 'ensenanza', 'ensenyanca'],
  ['infantil', 'parvulario', 'parvulari', 'bressol', 'escoleta'],
  ['primaria', 'primario', 'primaris'],
  ['secundaria', 'secundario', 'eso'],
  ['bachillerato', 'batxillerat'],
  ['formacion profesional', 'formacio professional', 'fp', 'cfgm', 'cfgs'],
  ['formacion', 'formacio'],
  ['ciclo', 'cicle', 'ciclos', 'cicles'],
  ['grado', 'grau', 'grados', 'graus'],
  ['licenciatura', 'llicenciatura', 'licenciado', 'licenciada', 'llicenciat', 'llicenciada'],
  ['diplomatura', 'diplomado', 'diplomada', 'diplomat'],
  ['magisterio', 'magisteri'],
  ['maestro', 'maestra', 'mestre', 'mestra', 'maestros', 'maestras', 'mestres'],
  ['profesor', 'profesora', 'professor', 'professora', 'profesores', 'professors', 'professores'],
  ['profesorado', 'professorat'],
  ['docente', 'docent', 'docentes', 'docents', 'docencia'],
  ['tutoria', 'tutor', 'tutora', 'tutors', 'tutores'],
  ['master', 'postgrau', 'posgrado'],
  ['universidad', 'universitat', 'universidades', 'universitats'],
  ['colegio', 'colegios', 'collegi', 'collegis', 'col legi', 'centro', 'centros', 'centre', 'centres', 'escuela', 'escola'],
  ['especialidad', 'especialitat', 'especialidades', 'especialitats'],
  ['mencion', 'mencio', 'menciones', 'mencions'],
  ['titulacion', 'titulacio', 'titulo', 'titol', 'titulos', 'titols'],
  ['estudios', 'estudis', 'estudio', 'estudi'],
  ['practicas', 'practiques', 'practica'],
  ['experiencia', 'experiencies', 'experiencias'],
  ['habilitacion', 'habilitacio'],
  ['capacitacion', 'capacitacio'],
  ['curriculum', 'curricul', 'curriculums'],
  ['evaluacion', 'avaluacio'],
  ['innovacion', 'innovacio'],
  ['atencion', 'atencio'],
  ['diversidad', 'diversitat'],
  ['necesidades', 'necessitats'],
  ['bilingue', 'bilinguismo', 'bilinguisme'],
  ['suficiencia', 'c1'],
  ['mitja', 'medio'],

  // Asignaturas y especialidades
  ['matematicas', 'matematiques', 'matematica', 'mates'],
  ['lengua', 'llengua', 'lenguas', 'llengues', 'idioma', 'idiomas', 'idiomes'],
  ['castellano', 'castellana', 'castella', 'espanol', 'espanola', 'espanyol', 'espanyola', 'hispanica'],
  ['valenciano', 'valenciana', 'valencia'],
  ['catalan', 'catalana', 'catala'],
  ['ingles', 'inglesa', 'angles', 'anglesa', 'english'],
  ['frances', 'francesa', 'francais'],
  ['aleman', 'alemana', 'alemany', 'alemanya'],
  ['italiano', 'italiana', 'italia'],
  ['ciencias', 'ciencies', 'ciencia'],
  ['sociales', 'socials', 'social'],
  ['naturales', 'naturals', 'naturalesa', 'naturaleza'],
  ['fisica', 'fisic', 'fisiques', 'fisicas'],
  ['quimica', 'quimic', 'quimiques', 'quimicas'],
  ['biologia', 'biologic', 'biologics'],
  ['geologia', 'geologic'],
  ['historia', 'historic', 'historica'],
  ['geografia', 'geografic', 'geografica'],
  ['filosofia', 'filosofic'],
  ['etica', 'valores', 'valors', 'ciudadania', 'ciutadania'],
  ['religion', 'religio', 'teologia', 'religiosas', 'religioses'],
  ['educacion fisica', 'educacio fisica', 'actividad fisica', 'activitat fisica', 'deporte', 'deportes', 'esport', 'esports', 'cafyd', 'ccafd', 'cafd', 'inef'],
  ['musica', 'musical', 'conservatorio', 'conservatori'],
  ['dibujo', 'dibuix', 'plastica', 'artes', 'arts', 'visual', 'diseno', 'disseny', 'bellas artes', 'belles arts'],
  ['tecnologia', 'tecnologic', 'digitalizacion', 'digitalitzacio', 'robotica'],
  ['informatica', 'informatiques', 'informatic', 'sistemas', 'sistemes', 'computacion', 'computacio', 'programacion', 'programacio'],
  ['economia', 'economic', 'economicas', 'economiques', 'empresa', 'empresariales', 'empresarials', 'administracion y direccion', 'administracio i direccio'],
  ['latin', 'llati'],
  ['griego', 'grec'],
  ['clasica', 'clasicas', 'classica', 'classiques', 'cultura clasica', 'cultura classica'],
  ['orientacion', 'orientacio', 'orientador', 'orientadora'],
  ['psicologia', 'psicologo', 'psicologa', 'psicoleg', 'psicolega'],
  ['psicopedagogia', 'psicopedagogo', 'psicopedagoga', 'psicopedagog'],
  ['pedagogia', 'pedagog', 'pedagoga', 'pedagogia terapeutica'],
  ['audicion y lenguaje', 'audicio i llenguatge'],
  ['audicion', 'audicio'],
  ['lenguaje', 'llenguatge'],
  ['logopedia', 'logopeda'],
  ['educacion especial', 'educacio especial', 'atencion a la diversidad', 'atencio a la diversitat'],
  ['enfermeria', 'infermeria', 'enfermero', 'enfermera', 'infermer', 'infermera', 'sanidad', 'sanitat', 'sanitario', 'sanitaria', 'sanitari'],

  // Perfiles y PAS
  ['administracion', 'administracio', 'administrativo', 'administrativa', 'administratiu'],
  ['servicios', 'serveis', 'servicio', 'servei'],
  ['secretaria', 'secretario', 'secretari'],
  ['recepcion', 'recepcio', 'recepcionista'],
  ['porteria', 'portero', 'portera', 'porter'],
  ['conserjeria', 'consergeria', 'conserje', 'conserge', 'bedel', 'ordenanza', 'ordenanca'],
  ['mantenimiento', 'manteniment', 'instalaciones', 'installacions'],
  ['electricista', 'fontanero', 'fontaner', 'lampista', 'carpintero', 'fuster', 'jardinero', 'jardiner'],
  ['limpieza', 'limpiador', 'limpiadora', 'neteja', 'netejador', 'netejadora', 'desinfeccion', 'desinfeccio'],
  ['cocina', 'cocinero', 'cocinera', 'cuina', 'cuiner', 'cuinera', 'pinche', 'hosteleria', 'hostaleria', 'restauracion', 'restauracio'],
  ['comedor', 'menjador'],
  ['guarderia', 'matinal', 'matinera', 'matutina', 'escoleta'],
  ['monitor', 'monitora', 'monitores', 'monitoras', 'monitors', 'tiempo libre', 'lleure'],
  ['vetllador', 'vetlladora', 'vetlladors', 'vetlladores', 'vetlador', 'vetladora', 'vetllara', 'velador', 'veladora', 'veladores'],
  ['cuidador', 'cuidadora', 'cuidadors', 'cuidadores'],
  ['ocio', 'oci'],
  ['auxiliar', 'auxiliars', 'ayudante', 'ajudant', 'apoyo', 'suport'],
  ['acompanyant', 'acompanante', 'acompanyants', 'acompanantes'],
  ['trabajo social', 'treball social', 'trabajador social', 'treballador social', 'trabajadora social', 'treballadora social'],
  ['educacion social', 'educacio social', 'educador social', 'educadora social'],
  ['educador', 'educadora', 'educadors', 'educadores'],
  ['integracion social', 'integracio social', 'integrador social', 'integradora social'],
  ['integrador', 'integradora', 'integradors', 'integradores'],
  ['trabajador', 'trabajadora', 'treballador', 'treballadora', 'trabajadores', 'treballadors'],
  ['contabilidad', 'comptabilitat', 'contable', 'comptable', 'finanzas', 'finances'],
  ['recursos humanos', 'recursos humans', 'rrhh'],
  ['tecnico', 'tecnica', 'tecnic', 'tecnics', 'tecniques'],
  ['prevencion', 'prevencio', 'riesgos', 'riscos', 'laborales', 'laborals'],
  ['atencion al publico', 'atencio al public', 'familias', 'families'],

  // Geografía ES / VAL / CAT
  ['castellon', 'castello'],
  ['villarreal', 'vila real', 'vilareal'],
  ['vinaroz', 'vinaros'],
  ['ciudadela', 'ciutadella'],
  ['alicante', 'alacant'],
  ['lerida', 'lleida'],
  ['gerona', 'girona'],
  ['cataluna', 'catalunya'],
  ['espana', 'espanya'],
  ['baleares', 'balears'],
  ['comunidad valenciana', 'comunitat valenciana'],
];

const CONNECTOR_STOP_WORDS = new Set(['y', 'i', 'e', 'de', 'del', 'la', 'las', 'el', 'los', 'els', 'les', 'en', 'a', 'l', 'd', 's', 'n']);

const TERM_VARIANT_MAP = new Map<string, Set<string>>();
const PHRASE_EQUIVALENTS: string[][] = [];

/**
 * Normalizes text across Castellano, Valenciano, and Catalán:
 * - Lowercase & NFD accent stripping (á/à -> a, é/è -> e, ó/ò -> o, ç -> c, ñ -> n)
 * - Catalan ela geminada (`l·l`, `l•l`, `l.l`) -> `ll`
 * - Apostrophes (`l'`, `d'`, `s'`, `n'`, etc.) -> space so elided nouns match cleanly
 * - Collapses extra whitespace
 */
const normalizeShortText = memoizeShortText((text) =>
  text
    .toLowerCase()
    .replace(/l[·•.]l/g, 'll')
    .replace(/['’´`]/g, ' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
);

export function normalizeMultilingualText(value: unknown): string {
  return normalizeShortText(String(value ?? ''));
}

// Build fast lookup map from equivalence groups once at module init
(() => {
  for (const group of EQUIVALENCE_GROUPS) {
    const normalizedGroup = Array.from(
      new Set(group.map((term) => normalizeMultilingualText(term)).filter(Boolean))
    );
    if (normalizedGroup.length === 0) continue;

    if (normalizedGroup.some((t) => t.includes(' '))) {
      PHRASE_EQUIVALENTS.push(normalizedGroup);
    }

    for (const term of normalizedGroup) {
      let bucket = TERM_VARIANT_MAP.get(term);
      if (!bucket) {
        bucket = new Set<string>();
        TERM_VARIANT_MAP.set(term, bucket);
      }
      for (const peer of normalizedGroup) {
        bucket.add(peer);
      }
    }
  }
})();

/**
 * Generates safe algorithmic Castellano <-> Valenciano/Catalán morphological variants
 * for arbitrary words not explicitly listed in the equivalence dictionary.
 */
function generateMorphologicalVariants(normToken: string): string[] {
  const out = new Set<string>([normToken]);
  if (normToken.length < 4) return Array.from(out);

  const add = (candidate: string) => {
    const clean = candidate.trim();
    if (clean.length >= 3) out.add(clean);
  };

  // -cción <-> -cció
  if (normToken.endsWith('ccion')) add(`${normToken.slice(0, -1)}`);
  if (normToken.endsWith('ccio')) add(`${normToken}n`);

  // -ción <-> -ció / -tzació
  if (normToken.endsWith('zacion')) {
    add(`${normToken.slice(0, -1)}`);
    add(`${normToken.slice(0, -5)}tzacio`);
  }
  if (normToken.endsWith('tzacio')) {
    add(`${normToken.slice(0, -6)}zacion`);
  }
  if (normToken.endsWith('cion')) {
    add(`${normToken.slice(0, -1)}`);
  } else if (normToken.endsWith('cio')) {
    add(`${normToken}n`);
  }

  // -sión <-> -sió, -gión <-> -gió, -stión <-> -stió
  if (normToken.endsWith('sion') || normToken.endsWith('gion') || normToken.endsWith('stion')) {
    add(normToken.slice(0, -1));
  } else if (normToken.endsWith('sio') || normToken.endsWith('gio') || normToken.endsWith('stio')) {
    add(`${normToken}n`);
  }

  // -dad <-> -tat / -dades <-> -tats
  if (normToken.endsWith('dades') && normToken.length > 6) {
    add(`${normToken.slice(0, -5)}tats`);
    add(`${normToken.slice(0, -5)}tat`);
    add(`${normToken.slice(0, -2)}`);
  }
  if (normToken.endsWith('tats') && normToken.length > 6) {
    add(`${normToken.slice(0, -4)}dades`);
    add(`${normToken.slice(0, -4)}dad`);
    add(`${normToken.slice(0, -1)}`);
  }
  if (normToken.endsWith('dad') && normToken.length > 5) {
    add(`${normToken.slice(0, -3)}tat`);
  }
  if (normToken.endsWith('tat') && normToken.length > 5) {
    add(`${normToken.slice(0, -3)}dad`);
  }

  // -cas <-> -ques (matematicas <-> matematiques, practicas <-> practiques)
  if (normToken.endsWith('cas') && normToken.length > 5) {
    add(`${normToken.slice(0, -3)}ques`);
  }
  if (normToken.endsWith('ques') && normToken.length > 6) {
    add(`${normToken.slice(0, -4)}cas`);
  }

  // -gas <-> -gues (lenguas <-> llengues)
  if (normToken.endsWith('gas') && normToken.length > 5) {
    add(`${normToken.slice(0, -3)}gues`);
  }
  if (normToken.endsWith('gues') && normToken.length > 6) {
    add(`${normToken.slice(0, -4)}gas`);
  }

  // -cias <-> -cies (ciencias <-> ciencies, experiencias <-> experiencies)
  if (normToken.endsWith('cias') && normToken.length > 6) {
    add(`${normToken.slice(0, -4)}cies`);
  }
  if (normToken.endsWith('cies') && normToken.length > 6) {
    add(`${normToken.slice(0, -4)}cias`);
  }

  // Spanish 'ñ' (normalized to 'n') <-> Catalan/Valencian 'ny' (espanol <-> espanyol, cataluna <-> catalunya)
  if (normToken.includes('ny')) {
    add(normToken.replace(/ny/g, 'n'));
  }

  return Array.from(out);
}

/**
 * Returns all normalized ES / VAL / CAT equivalent strings for a single query token or short phrase.
 */
export function getMultilingualTokenVariants(token: string): string[] {
  const norm = normalizeMultilingualText(token);
  if (!norm) return [];

  const variants = new Set<string>([norm]);

  // Direct dictionary hits
  const direct = TERM_VARIANT_MAP.get(norm);
  if (direct) {
    direct.forEach((v) => variants.add(v));
  }

  // Morphological fallbacks + any dictionary hits on those generated forms
  const morphs = generateMorphologicalVariants(norm);
  for (const m of morphs) {
    variants.add(m);
    const hit = TERM_VARIANT_MAP.get(m);
    if (hit) {
      hit.forEach((v) => variants.add(v));
    }
  }

  return Array.from(variants);
}

/**
 * Tokenizes a search query in ES/VAL/CAT cleanly, stripping pure connector stop-words
 * ("y", "i", "de", "del", "d'", "l'") whenever at least one content token exists.
 */
export function tokenizeMultilingualQuery(query: string): string[] {
  const norm = normalizeMultilingualText(query);
  if (!norm) return [];
  const rawTokens = norm.split(/\s+/).filter(Boolean);
  const contentTokens = rawTokens.filter((t) => !CONNECTOR_STOP_WORDS.has(t));
  return Array.from(new Set(contentTokens.length > 0 ? contentTokens : rawTokens));
}

function tokenMatchesInNormalizedHaystack(normalizedHaystack: string, normToken: string): boolean {
  const variants = getMultilingualTokenVariants(normToken);
  for (const v of variants) {
    if (!v) continue;
    if (v.length <= 4) {
      const boundaryRegex = new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(v)}(?:$|[^a-z0-9])`);
      if (boundaryRegex.test(normalizedHaystack)) {
        return true;
      }
    } else if (normalizedHaystack.includes(v)) {
      return true;
    }
  }
  // Handle single 'n' <-> 'ny' when normalized Spanish 'n' came from 'ñ' (e.g. 'diseno' vs 'disseny', 'cataluna' vs 'catalunya')
  if (!normToken.includes('ny') && normToken.length >= 5) {
    const nIndices: number[] = [];
    for (let i = 1; i < normToken.length; i++) {
      if (normToken[i] === 'n') nIndices.push(i);
    }
    for (const idx of nIndices) {
      const nyCandidate = `${normToken.slice(0, idx)}ny${normToken.slice(idx + 1)}`;
      if (normalizedHaystack.includes(nyCandidate)) return true;
    }
  }
  return false;
}

/**
 * Checks whether a single token matches a normalized (or raw) text using ES/VAL/CAT equivalence.
 */
export function multilingualTokenMatchesText(haystack: string, token: string, alreadyNormalized = false): boolean {
  const hayNorm = alreadyNormalized ? haystack : normalizeMultilingualText(haystack);
  const tokNorm = normalizeMultilingualText(token);
  if (!tokNorm) return true;
  if (!hayNorm) return false;
  return tokenMatchesInNormalizedHaystack(hayNorm, tokNorm);
}

/**
 * Evaluates if ALL terms of `query` match `haystack` across Castellano, Valenciano, and Catalán.
 * Also supports multi-word phrase equivalences (e.g. "tiempo libre" <-> "lleure").
 */
export function matchesMultilingualQuery(haystack: unknown, query: string, alreadyNormalized = false): boolean {
  const normQuery = normalizeMultilingualText(query);
  if (!normQuery) return true;

  const hayNorm = alreadyNormalized ? String(haystack ?? '') : normalizeMultilingualText(haystack);
  if (!hayNorm) return false;

  if (hayNorm.includes(normQuery)) return true;

  // Check phrase-level equivalence groups first (e.g. "tiempo libre" vs "lleure")
  for (const phraseGroup of PHRASE_EQUIVALENTS) {
    const matchedPhrase = phraseGroup.some(
      (p) => normQuery === p || (normQuery.includes(p) && normQuery.split(/\s+/).length <= p.split(/\s+/).length + 1)
    );
    if (matchedPhrase && phraseGroup.some((p) => hayNorm.includes(p))) {
      // If the entire query was effectively that phrase, return true immediately
      if (phraseGroup.includes(normQuery)) {
        return true;
      }
    }
  }

  // Replace known phrase equivalents inside the query and verify remaining tokens
  const tokens = tokenizeMultilingualQuery(query);
  if (tokens.length === 0) return true;

  return tokens.every((tok) => tokenMatchesInNormalizedHaystack(hayNorm, tok));
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Builds a regex pattern matching a single token and its ES/VAL/CAT orthographic variants
 * (handling accents, ç, ñ/ny, and Catalan l·l).
 */
export function buildMultilingualTokenPattern(token: string): string {
  const variants = getMultilingualTokenVariants(token);
  const patterns: string[] = [];

  const charToPattern = (ch: string): string => {
    switch (ch) {
      case 'a':
        return '[aáàäâ]';
      case 'e':
        return '[eéèëê]';
      case 'i':
        return '[iíìïî]';
      case 'o':
        return '[oóòöô]';
      case 'u':
        return '[uúùüû]';
      case 'n':
        return '(?:[nñ]|ny)';
      case 'c':
        return '[cç]';
      case ' ':
        return "(?:\\s+|['’´`])";
      default:
        return escapeRegExp(ch);
    }
  };

  for (const variant of variants) {
    if (!variant || variant.length < 2) continue;
    let pat = '';
    for (let i = 0; i < variant.length; i++) {
      if (variant[i] === 'l' && variant[i + 1] === 'l') {
        pat += 'l[·•.]?l';
        i++;
      } else {
        pat += charToPattern(variant[i]);
      }
    }
    patterns.push(pat);
  }

  if (patterns.length === 0) {
    return escapeRegExp(token);
  }
  // Sort longest variants first to prevent partial prefix matching during highlight split
  patterns.sort((a, b) => b.length - a.length);
  return patterns.join('|');
}

/**
 * Builds a global case-insensitive RegExp for highlighting matched ES/VAL/CAT equivalents in UI snippets.
 */
export function buildMultilingualHighlightRegex(query: string): RegExp | null {
  const tokens = tokenizeMultilingualQuery(query);
  if (tokens.length === 0) return null;

  const normQuery = normalizeMultilingualText(query);
  const allTerms = new Set<string>(tokens);

  for (const phraseGroup of PHRASE_EQUIVALENTS) {
    if (phraseGroup.includes(normQuery)) {
      phraseGroup.forEach((p) => allTerms.add(p));
    }
  }

  const sorted = Array.from(allTerms).sort((a, b) => b.length - a.length);
  const pattern = sorted.map(buildMultilingualTokenPattern).join('|');
  try {
    return new RegExp(`(${pattern})`, 'gi');
  } catch {
    return null;
  }
}

/**
 * Returns compact Google Drive query variant terms (stripped of diacritics/l·l punctuation)
 * suitable for `fullText contains '...' or name contains '...'` clauses.
 */
export function getDriveQueryVariants(token: string, maxVariants = 5): string[] {
  const norm = normalizeMultilingualText(token);
  const morphSet = new Set(generateMorphologicalVariants(norm));
  const variants = getMultilingualTokenVariants(token);
  const unique = new Set<string>();

  const prioritized = variants.sort((a, b) => {
    if (a === norm) return -1;
    if (b === norm) return 1;
    const aSpace = a.includes(' ') ? 1 : 0;
    const bSpace = b.includes(' ') ? 1 : 0;
    if (aSpace !== bSpace) return aSpace - bSpace;
    const aMorph = morphSet.has(a) ? 0 : 1;
    const bMorph = morphSet.has(b) ? 0 : 1;
    if (aMorph !== bMorph) return aMorph - bMorph;
    return 0;
  });

  for (const v of prioritized) {
    if (!v || v.length < 2) continue;
    unique.add(v);
    if (unique.size >= maxVariants) break;
  }
  return Array.from(unique);
}
