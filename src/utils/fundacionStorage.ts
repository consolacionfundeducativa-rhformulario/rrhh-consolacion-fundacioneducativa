import { FundacionSettings, INITIAL_FUNDACION_SETTINGS, SchoolRecord, INITIAL_SCHOOLS } from '../data/settingsMock';

// In-memory view caches only. Supabase is the persistent source of truth.
let fundacionSettingsCache: FundacionSettings = INITIAL_FUNDACION_SETTINGS;
let schoolsCache: SchoolRecord[] = INITIAL_SCHOOLS;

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

  // 4. Coincidencia por nombre o ciudad (contra lista actual de Ajustes y luego INITIAL_SCHOOLS)
  const rawNameNorm = normSchoolText(nombreFallback);
  const baseNameNorm = normSchoolText((nombreFallback || '').split('(')[0]);
  if (baseNameNorm) {
    const byName = schools.find((s) => {
      const sName = normSchoolText(s.nombre);
      const sCity = normSchoolText(s.ciudad);
      return (
        sName === baseNameNorm ||
        sName === rawNameNorm ||
        (baseNameNorm.length > 4 && (sName.includes(baseNameNorm) || baseNameNorm.includes(sName))) ||
        (sCity.length > 3 && rawNameNorm.includes(sCity))
      );
    });
    if (byName) return byName;

    const defaultByName = INITIAL_SCHOOLS.find((s) => {
      const sName = normSchoolText(s.nombre);
      const sCity = normSchoolText(s.ciudad);
      return (
        sName === baseNameNorm ||
        (baseNameNorm.length > 4 && (sName.includes(baseNameNorm) || baseNameNorm.includes(sName))) ||
        (sCity.length > 3 && rawNameNorm.includes(sCity))
      );
    });
    if (defaultByName) {
      return schools.find((s) => s.id === defaultByName.id) || defaultByName;
    }
  }

  return undefined;
};
