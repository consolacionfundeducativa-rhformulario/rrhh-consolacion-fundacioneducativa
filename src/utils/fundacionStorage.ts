import {
  FundacionSettings,
  INITIAL_FUNDACION_SETTINGS,
  SchoolRecord,
  INITIAL_SCHOOLS,
  DropdownItem,
  INITIAL_DROPDOWNS_DATA,
  INITIAL_DROPDOWN_CATEGORY_LABELS,
  TaxonomyColorSetting,
  INITIAL_TAXONOMY_COLORS,
} from '../data/settingsMock';

const DROPDOWNS_STORAGE_KEY = 'consolacion_dropdowns_settings_v1';
const TAXONOMIES_STORAGE_KEY = 'consolacion_taxonomies_settings_v1';

// In-memory view caches synced with Supabase and backed by localStorage cache for reload resilience.
let fundacionSettingsCache: FundacionSettings = INITIAL_FUNDACION_SETTINGS;
let schoolsCache: SchoolRecord[] = INITIAL_SCHOOLS;

function normalizeDropdownData(raw?: Record<string, DropdownItem[]> | null): Record<string, DropdownItem[]> {
  const result: Record<string, DropdownItem[]> = {};
  for (const key of Object.keys(INITIAL_DROPDOWNS_DATA)) {
    const arr = raw && Array.isArray(raw[key]) ? raw[key] : INITIAL_DROPDOWNS_DATA[key];
    result[key] = arr.map((it) => ({ ...it, category: it.category || key }));
  }
  if (raw && typeof raw === 'object') {
    for (const key of Object.keys(raw)) {
      if (!result[key] && Array.isArray(raw[key])) {
        result[key] = raw[key].map((it) => ({ ...it, category: it.category || key }));
      }
    }
  }
  return result;
}

function loadInitialDropdownsCache(): {
  data: Record<string, DropdownItem[]>;
  labels: Record<string, string>;
} {
  if (typeof window !== 'undefined') {
    try {
      const saved = window.localStorage.getItem(DROPDOWNS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          data: normalizeDropdownData(parsed?.data),
          labels: { ...INITIAL_DROPDOWN_CATEGORY_LABELS, ...(parsed?.labels || {}) },
        };
      }
    } catch {
      // ignore corrupted local cache
    }
  }
  return {
    data: normalizeDropdownData(INITIAL_DROPDOWNS_DATA),
    labels: { ...INITIAL_DROPDOWN_CATEGORY_LABELS },
  };
}

function loadInitialTaxonomiesCache(): TaxonomyColorSetting[] {
  if (typeof window !== 'undefined') {
    try {
      const saved = window.localStorage.getItem(TAXONOMIES_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {
      // ignore corrupted local cache
    }
  }
  return INITIAL_TAXONOMY_COLORS.map((t) => ({ ...t }));
}

let dropdownsBundleCache = loadInitialDropdownsCache();
let taxonomiesCache: TaxonomyColorSetting[] = loadInitialTaxonomiesCache();

export const getDropdownsSettings = (): Record<string, DropdownItem[]> => {
  return dropdownsBundleCache.data;
};

export const getDropdownCategoryLabels = (): Record<string, string> => {
  return dropdownsBundleCache.labels;
};

export const saveDropdownsSettings = (
  data: Record<string, DropdownItem[]>,
  labels?: Record<string, string>
) => {
  const nextBundle = {
    data: normalizeDropdownData(data),
    labels: {
      ...INITIAL_DROPDOWN_CATEGORY_LABELS,
      ...(labels || dropdownsBundleCache.labels),
    },
  };
  dropdownsBundleCache = nextBundle;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(DROPDOWNS_STORAGE_KEY, JSON.stringify(nextBundle));
    } catch {
      // localStorage quota exceeded or unavailable
    }
    window.dispatchEvent(new Event('dropdowns_settings_changed'));
  }
};

export const getActiveDropdownOptions = (
  categoryKey: string,
  legacyFallback: string[] = []
): string[] => {
  const items = dropdownsBundleCache.data[categoryKey] || [];
  const normOpt = (s: string) =>
    (s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();

  const sortedActive = items
    .filter((it) => it && it.active)
    .slice()
    .sort((a, b) => (a.order || 0) - (b.order || 0))
    .map((it) => (it.name || '').trim())
    .filter(Boolean);

  const activeSet = new Set(sortedActive.map(normOpt));
  const inactiveSet = new Set(
    items.filter((it) => it && !it.active).map((it) => normOpt(it.name || ''))
  );

  const combined = [...sortedActive];
  for (const fallback of legacyFallback) {
    const key = normOpt(fallback);
    if (key && !activeSet.has(key) && !inactiveSet.has(key)) {
      combined.push(fallback);
      activeSet.add(key);
    }
  }
  return combined;
};

export const getTaxonomiesSettings = (): TaxonomyColorSetting[] => {
  return taxonomiesCache;
};

export const saveTaxonomiesSettings = (items: TaxonomyColorSetting[]) => {
  taxonomiesCache = Array.isArray(items) && items.length > 0 ? items.map((t) => ({ ...t })) : [];
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(TAXONOMIES_STORAGE_KEY, JSON.stringify(taxonomiesCache));
    } catch {
      // ignore storage failure
    }
    window.dispatchEvent(new Event('taxonomies_settings_changed'));
  }
};

export const getFundacionSettings = (): FundacionSettings => {
  return fundacionSettingsCache;
};

export const saveFundacionSettings = (settings: FundacionSettings) => {
  fundacionSettingsCache = { ...INITIAL_FUNDACION_SETTINGS, ...settings };
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('fundacion_settings_changed'));
};

/**
 * Normaliza las zonas a las categorías oficiales de Fundación Educativa Consolación (17 colegios + Sede):
 * 1. Levante (incluye Provincia Castellón)
 * 2. MURCIA (incluye Caravaca y Espinardo)
 * 3. ZONA CENTRO (incluye Madrid Chamartín, Quintanar de la Orden y Villacañas)
 * 4. Sede (SEDE Fundación Educativa)
 * 5. ZARAGOZA
 * 6. MENORCA
 * 7. TARRAGONA (incluye Reus y Tortosa)
 */
export const normalizeSchoolZone = (rawZona?: string, schoolCodigo?: string, schoolCiudad?: string): string => {
  const c = (schoolCodigo || '').replace(/\D/g, '').padStart(2, '0');
  const ciudad = (schoolCiudad || '').toLowerCase();
  const z = (rawZona || '').trim();

  // 1. Mapeo por código oficial de centro (17 colegios + 1 Sede)
  if (c === '08') return 'Sede';
  if (['01', '02', '03', '05', '10', '11', '16', '17'].includes(c)) return 'Levante';
  if (['04', '07'].includes(c)) return 'MURCIA';
  if (['09', '12', '15'].includes(c)) return 'ZONA CENTRO';
  if (c === '18') return 'ZARAGOZA';
  if (c === '06') return 'MENORCA';
  if (['13', '14'].includes(c)) return 'TARRAGONA';

  // 2. Respetar zona explícita Sede antes del fallback por municipio
  if (/^sede/i.test(z)) return 'Sede';

  // 3. Mapeo por municipio / ciudad
  if (ciudad.includes('caravaca') || ciudad.includes('espinardo')) return 'MURCIA';
  if (ciudad.includes('madrid') || ciudad.includes('quintanar') || ciudad.includes('villacañas') || ciudad.includes('villacanas') || ciudad.includes('toledo')) return 'ZONA CENTRO';
  if (ciudad.includes('zaragoza')) return 'ZARAGOZA';
  if (ciudad.includes('menorca') || ciudad.includes('ciutadella')) return 'MENORCA';
  if (ciudad.includes('reus') || ciudad.includes('tortosa')) return 'TARRAGONA';
  if (ciudad.includes('castell') || ciudad.includes('alcora') || ciudad.includes('benicarl') || ciudad.includes('burriana') || ciudad.includes('nules') || ciudad.includes('onda') || ciudad.includes('vila-real') || ciudad.includes('vinar')) return 'Levante';

  // 4. Mapeo por valor previo de zona
  if (/^murcia/i.test(z)) return 'MURCIA';
  if (/^(centro|madrid|la mancha|toledo|zona centro)/i.test(z)) return 'ZONA CENTRO';
  if (/^(zaragoza|arag[oó]n)/i.test(z)) return 'ZARAGOZA';
  if (/^(menorca|baleares|ciutadella)/i.test(z)) return 'MENORCA';
  if (/^(tarragona|catalu[ñn]a|reus|tortosa)/i.test(z)) return 'TARRAGONA';
  if (/^levante/i.test(z)) return 'Levante';

  return z || 'Levante';
};

/**
 * Ensures a school object has all required fields with fallback defaults
 */
export const sanitizeSchoolRecord = (raw: any, fallback?: SchoolRecord): SchoolRecord => {
  const base = fallback || INITIAL_SCHOOLS.find((s) => s.codigo === raw?.codigo || s.id === raw?.id) || INITIAL_SCHOOLS[0];
  const codigo = typeof raw?.codigo === 'string' && raw.codigo ? raw.codigo : base.codigo;
  const ciudad = typeof raw?.ciudad === 'string' && raw.ciudad.trim() ? raw.ciudad : base.ciudad;
  const rawZona = typeof raw?.zona === 'string' && raw.zona.trim() ? raw.zona : base.zona;
  const zona = normalizeSchoolZone(rawZona, codigo, ciudad);

  const rawDocentes = raw?.totalDocentes !== undefined ? Number(raw.totalDocentes) : base.totalDocentes;
  const totalDocentes = !isNaN(rawDocentes) && rawDocentes >= 0 ? rawDocentes : (base.totalDocentes || 35);

  return {
    id: typeof raw?.id === 'string' && raw.id ? raw.id : base.id,
    codigo,
    nombre: typeof raw?.nombre === 'string' && raw.nombre.trim() ? raw.nombre : base.nombre,
    ciudad,
    provincia: typeof raw?.provincia === 'string' && raw.provincia.trim() ? raw.provincia : base.provincia,
    comunidadAutonoma: typeof raw?.comunidadAutonoma === 'string' && raw.comunidadAutonoma.trim() ? raw.comunidadAutonoma : base.comunidadAutonoma,
    zona,
    direccion: typeof raw?.direccion === 'string' ? raw.direccion : (base.direccion || ''),
    telefono: typeof raw?.telefono === 'string' ? raw.telefono : (base.telefono || ''),
    tutorRrhhNombre: typeof raw?.tutorRrhhNombre === 'string' ? raw.tutorRrhhNombre : (base.tutorRrhhNombre || ''),
    tutorRrhhEmail: typeof raw?.tutorRrhhEmail === 'string' ? raw.tutorRrhhEmail : (base.tutorRrhhEmail || ''),
    etapasImpartidas: Array.isArray(raw?.etapasImpartidas) && raw.etapasImpartidas.length > 0 ? raw.etapasImpartidas : base.etapasImpartidas,
    driveFolderUrl: typeof raw?.driveFolderUrl === 'string' ? raw.driveFolderUrl : (base.driveFolderUrl || ''),
    totalDocentes,
    activo: typeof raw?.activo === 'boolean' ? raw.activo : true,
  };
};

export const getSchoolsSettings = (): SchoolRecord[] => schoolsCache;

export const saveSchoolsSettings = (schools: SchoolRecord[]) => {
  schoolsCache = schools.map((s) => sanitizeSchoolRecord(s));
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('schools_settings_changed'));
};

export const resetSchoolsToOfficialDefault = (): SchoolRecord[] => {
  saveSchoolsSettings(INITIAL_SCHOOLS);
  return INITIAL_SCHOOLS;
};

export const schoolZoneToZonaId = (rawZona?: string): string | null => {
  const z = (rawZona || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
  if (!z) return null;
  if (z === 'sede' || z.includes('sede')) return 'zona-sede';
  if (z.includes('levante') || z.includes('castellon')) return 'zona-levante';
  if (z.includes('murcia')) return 'zona-murcia';
  if (z.includes('centro')) return 'zona-centro';
  if (z.includes('zaragoza') || z.includes('aragon')) return 'zona-zaragoza';
  if (z.includes('menorca') || z.includes('ciutadella') || z.includes('balear')) return 'zona-menorca';
  if (z.includes('tarragona') || z.includes('reus') || z.includes('tortosa') || z.includes('catalun')) return 'zona-tarragona';
  return null;
};

/**
 * Mapa de códigos heredados (COL-*, 01-CAS, 01-CON) a los códigos oficiales configurados en Ajustes ("01".."18").
 */
export const LEGACY_SCHOOL_CODE_MAP: Record<string, string> = {
  'COL-ALC-01': '01',
  'COL-BEN-07': '02',
  'COL-BUR-04': '03',
  'COL-CAR-04': '04',
  'COL-CAS-02': '05',
  'COL-CIU-06': '06',
  'COL-ESP-07': '07',
  'COL-CEN-08': '08',
  'COL-MAD-01': '09',
  'COL-NUL-10': '10',
  'COL-OND-11': '11',
  'COL-QUI-12': '12',
  'COL-REU-08': '13',
  'COL-TOR-05': '14',
  'COL-VCA-06': '15',
  'COL-VIL-03': '16',
  'COL-VIN-17': '17',
  'COL-ZAR-18': '18',
  '01-CON': '01',
  '01-CAS': '05',
};

const normSchoolText = (val?: string): string =>
  (val || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

const SCHOOL_CITY_PATTERNS_BY_CODIGO: Record<string, RegExp> = {
  '01': /\b(l['’]?\s*alcora|alcora|puertolas)\b/,
  '02': /\bbenicarlo\b/,
  '03': /\bburriana\b/,
  '04': /\bcaravaca\b/,
  '05': /\bcastell[oó]n de la plana\b|\bcastell[oó] de la plana\b/,
  '06': /\b(ciutadella|ciudadela|menorca)\b/,
  '07': /\bespinardo\b/,
  '08': /\b(sede central|sede consolacion|fundacion consolacion|fundacion educativa)\b/,
  '09': /\b(chamartin|ntra\.?\s*sra|nuestra senora)\b/,
  '10': /\bnules\b/,
  '11': /\bonda\b/,
  '12': /\bquintanar\b/,
  '13': /\breus\b/,
  '14': /\btortosa\b/,
  '15': /\bvillacanas\b/,
  '16': /\b(vila-?real|villarreal)\b/,
  '17': /\bvinaro[sz]\b/,
  '18': /\bzaragoza\b/,
};

const scoreSchoolTextMatch = (school: SchoolRecord, rawNameNorm: string, baseNameNorm: string): number => {
  const sName = normSchoolText(school.nombre);
  const sCity = normSchoolText(school.ciudad);
  const sCode = (school.codigo || '').trim().padStart(2, '0');

  if (sName === rawNameNorm || (baseNameNorm && sName === baseNameNorm)) {
    return 100;
  }

  const hasSedeText = /\b(sede central|sede consolacion|fundacion consolacion|fundacion educativa)\b/.test(rawNameNorm);
  const hasChamartinText = /\b(chamartin|ntra\.?\s*sra|nuestra senora)\b/.test(rawNameNorm);

  if (sCode === '08' && hasChamartinText && !hasSedeText) return 0;
  if (sCode === '09' && hasSedeText && !hasChamartinText) return 0;

  if (sCode === '08' && hasSedeText) return 95;
  if (sCode === '09' && hasChamartinText) return 95;

  const specificPattern = SCHOOL_CITY_PATTERNS_BY_CODIGO[sCode];
  if (specificPattern && specificPattern.test(rawNameNorm)) {
    return 90;
  }

  // Standalone Madrid (when not Sede Central) maps to Chamartín (09)
  if (sCode === '09' && /\bmadrid\b/.test(rawNameNorm) && !hasSedeText) {
    return 80;
  }
  // Standalone Castellón / Castelló (without other municipality tokens) maps to Castellón de la Plana (05)
  const mentionsOtherCastellonTown = /\b(alcora|benicarlo|burriana|nules|onda|vila-?real|vilareal|villarreal|vinaro[sz]|provincia)\b/.test(rawNameNorm);
  if (sCode === '05' && /\bcastell[oó]n?\b/.test(rawNameNorm) && !mentionsOtherCastellonTown) {
    return 80;
  }
  // Standalone Murcia (without Caravaca) maps to Espinardo (07)
  if (sCode === '07' && /\bmurcia\b/.test(rawNameNorm) && !/\b(caravaca|provincia|region)\b/.test(rawNameNorm)) {
    return 80;
  }

  if (sCity.length > 3 && sCity !== 'madrid' && rawNameNorm.includes(sCity)) {
    return 70;
  }

  if (baseNameNorm.length > 6 && (sName.includes(baseNameNorm) || baseNameNorm.includes(sName))) {
    return 60;
  }

  return 0;
};

/**
 * Resuelve la ficha de centro vigente en Ajustes (getSchoolsSettings) a partir de un código
 * (actual o heredado tipo COL-*) y/o nombre del colegio.
 */
export const resolveSchoolRecord = (
  codigoOrId?: string,
  nombreFallback?: string,
  schoolsList?: SchoolRecord[]
): SchoolRecord | undefined => {
  const schools = schoolsList && schoolsList.length > 0 ? schoolsList : getSchoolsSettings();
  if (!schools || schools.length === 0) return undefined;

  const rawCode = (codigoOrId || '').trim();
  const upperCode = rawCode.toUpperCase();

  if (upperCode) {
    // 1. Coincidencia exacta por código o ID actual en Ajustes
    const exactMatch = schools.find(
      (s) =>
        (s.codigo || '').trim().toUpperCase() === upperCode ||
        (s.id || '').trim().toUpperCase() === upperCode
    );
    if (exactMatch) return exactMatch;

    // 2. Coincidencia vía código heredado -> busca en Ajustes por id oficial (col-XX) o por código
    const mappedCode = LEGACY_SCHOOL_CODE_MAP[upperCode];
    if (mappedCode) {
      const defaultRef = INITIAL_SCHOOLS.find((s) => s.codigo === mappedCode);
      const fromSettings = schools.find(
        (s) =>
          (defaultRef && s.id === defaultRef.id) ||
          (s.codigo || '').trim().toUpperCase() === mappedCode.toUpperCase()
      );
      if (fromSettings) return fromSettings;
    }

    // 3. Coincidencia numérica flexible (ej. "8" -> "08")
    if (/^\d{1,2}$/.test(rawCode)) {
      const padded = rawCode.padStart(2, '0');
      const paddedMatch = schools.find((s) => (s.codigo || '').trim() === padded);
      if (paddedMatch) return paddedMatch;
    }
  }

  // 4. Coincidencia por nombre o ciudad priorizando especificidad sobre orden de lista
  const rawNameNorm = normSchoolText(nombreFallback);
  const baseNameNorm = normSchoolText((nombreFallback || '').split('(')[0]);
  if (rawNameNorm) {
    let bestMatch: SchoolRecord | undefined;
    let bestScore = 0;

    for (const s of schools) {
      const score = scoreSchoolTextMatch(s, rawNameNorm, baseNameNorm);
      if (score > bestScore) {
        bestScore = score;
        bestMatch = s;
      }
    }
    if (bestMatch) return bestMatch;

    let bestDefault: SchoolRecord | undefined;
    let bestDefaultScore = 0;
    for (const s of INITIAL_SCHOOLS) {
      const score = scoreSchoolTextMatch(s, rawNameNorm, baseNameNorm);
      if (score > bestDefaultScore) {
        bestDefaultScore = score;
        bestDefault = s;
      }
    }
    if (bestDefault) {
      return schools.find((s) => s.id === bestDefault!.id) || bestDefault;
    }
  }

  return undefined;
};
