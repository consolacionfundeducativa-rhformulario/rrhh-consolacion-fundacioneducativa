import {
  FundacionSettings,
  INITIAL_FUNDACION_SETTINGS,
  SchoolRecord,
  INITIAL_SCHOOLS,
  DropdownItem,
  DropdownSettingsBundle,
  INITIAL_DROPDOWNS_DATA,
  INITIAL_DROPDOWN_CATEGORY_LABELS,
  TaxonomyColorSetting,
  INITIAL_TAXONOMY_COLORS,
  UserPermissionItem,
  UsersAccessSettingsBundle,
  INITIAL_USERS,
} from '../data/settingsMock';

const DROPDOWNS_STORAGE_KEY = 'consolacion_dropdowns_settings_v1';
const TAXONOMIES_STORAGE_KEY = 'consolacion_taxonomies_settings_v1';
const USERS_ACCESS_STORAGE_KEY = 'consolacion_users_access_v1';
const EXAMINADORES_PER_SCHOOL_SEED_KEY = 'consolacion_examinadores_per_school_v2';
const EXAMINADORES_LIVE_SCHOOLS_SEED_KEY = 'consolacion_examinadores_live_schools_v2';

interface DropdownsCacheRecord {
  data: Record<string, DropdownItem[]>;
  labels: Record<string, string>;
  updatedAt: string;
  pendingSync: boolean;
  hasLocalEdits: boolean;
}

interface TaxonomiesCacheRecord {
  items: TaxonomyColorSetting[];
  updatedAt: string;
  pendingSync: boolean;
  hasLocalEdits: boolean;
}

interface UsersAccessCacheRecord {
  items: UserPermissionItem[];
  updatedAt: string;
  pendingSync: boolean;
  hasLocalEdits: boolean;
}

// In-memory view caches synced with Supabase and backed by localStorage/sessionStorage cache for reload resilience.
let fundacionSettingsCache: FundacionSettings = INITIAL_FUNDACION_SETTINGS;
let schoolsCache: SchoolRecord[] = INITIAL_SCHOOLS;

function readBrowserStorage<T>(key: string): T | null {
  if (typeof window === 'undefined') return null;
  const storages: Storage[] = [];
  try {
    if (window.localStorage) storages.push(window.localStorage);
  } catch {
    // localStorage disabled
  }
  try {
    if (window.sessionStorage) storages.push(window.sessionStorage);
  } catch {
    // sessionStorage disabled
  }
  for (const storage of storages) {
    try {
      const saved = storage.getItem(key);
      if (saved) {
        return JSON.parse(saved) as T;
      }
    } catch {
      // ignore corrupted or restricted storage
    }
  }
  return null;
}

function writeBrowserStorage(key: string, payload: unknown): void {
  if (typeof window === 'undefined') return;
  const json = JSON.stringify(payload);
  try {
    window.localStorage?.setItem(key, json);
  } catch {
    // localStorage quota exceeded or unavailable in restricted iframe
  }
  try {
    window.sessionStorage?.setItem(key, json);
  } catch {
    // sessionStorage unavailable
  }
}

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

function normalizeDropdownLabels(raw?: Record<string, string> | null): Record<string, string> {
  const merged: Record<string, string> = {
    ...INITIAL_DROPDOWN_CATEGORY_LABELS,
    ...(raw || {}),
  };
  const pasLabelNorm = (merged.pasSubcategorias || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
  if (!pasLabelNorm || pasLabelNorm.includes('subcategorias personal pas')) {
    merged.pasSubcategorias = INITIAL_DROPDOWN_CATEGORY_LABELS.pasSubcategorias;
  }
  return merged;
}

const normExaminadorKey = (s: string): string =>
  (s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const needsPerSchoolSeed = (list: DropdownItem[] | null | undefined, schoolsList: SchoolRecord[]): boolean => {
  const existing = Array.isArray(list) ? list : [];
  if (existing.length === 0) return true;
  const existingKeys = new Set(existing.map((it) => normExaminadorKey(it?.name || '')).filter(Boolean));
  let matchedSchools = 0;
  for (const s of schoolsList) {
    const tName = (s.tutorRrhhNombre || '').trim();
    if (tName && existingKeys.has(normExaminadorKey(tName))) {
      matchedSchools += 1;
    }
  }
  return matchedSchools < Math.min(3, schoolsList.length);
};

const mergePerSchoolExaminadoresItems = (
  baseList: DropdownItem[],
  sources?: {
    schools?: SchoolRecord[];
    users?: UserPermissionItem[];
    includeUsers?: boolean;
    extraNames?: Array<{ nombre: string; nota?: string }>;
  }
): { items: DropdownItem[]; added: number } => {
  const existing = Array.isArray(baseList) ? baseList.map((it) => ({ ...it, category: 'examinadores' })) : [];
  const seen = new Set(existing.map((it) => normExaminadorKey(it.name || '')).filter(Boolean));
  let maxOrder = existing.reduce((max, it) => Math.max(max, Number(it.order) || 0), 0);
  let added = 0;

  const pushIfMissing = (rawName?: string, rawNotes?: string, fixedId?: string) => {
    const name = (rawName || '').trim();
    if (!name) return;
    const key = normExaminadorKey(name);
    if (!key || seen.has(key)) return;
    seen.add(key);
    maxOrder += 1;
    added += 1;
    existing.push({
      id: fixedId && !existing.some((it) => it.id === fixedId) ? fixedId : `ex-col-${Date.now()}-${added}`,
      name,
      category: 'examinadores',
      order: maxOrder,
      active: true,
      notes: (rawNotes || '').trim() || undefined,
    });
  };

  const sortedSchools = (sources?.schools || [])
    .slice()
    .sort((a, b) => (a.codigo || '').localeCompare(b.codigo || '', undefined, { numeric: true }));

  for (const s of sortedSchools) {
    const fallbackDef = INITIAL_SCHOOLS.find((def) => def.codigo === s.codigo || def.id === s.id);
    const resolvedName =
      (s.tutorRrhhNombre || '').trim() ||
      (fallbackDef?.tutorRrhhNombre || '').trim() ||
      `Resp. RRHH · ${s.nombre}`;
    const schoolNote = `${s.codigo ? `${s.codigo} · ` : ''}${s.nombre}${s.ciudad ? ` (${s.ciudad})` : ''}`;
    pushIfMissing(resolvedName, schoolNote, s.codigo ? `ex-col-${s.codigo}` : undefined);
  }

  if (sources?.includeUsers) {
    for (const u of sources?.users || []) {
      if (u.activo === false) continue;
      const detail = u.centrosAsignados ? `${u.rol} · ${u.centrosAsignados}` : u.rol;
      pushIfMissing(u.nombre, detail);
    }
  }

  for (const extra of sources?.extraNames || []) {
    pushIfMissing(extra.nombre, extra.nota);
  }

  return { items: existing, added };
};

function loadInitialDropdownsCache(): DropdownsCacheRecord {
  const parsed = readBrowserStorage<Partial<DropdownsCacheRecord>>(DROPDOWNS_STORAGE_KEY);
  const alreadySeeded = readBrowserStorage<string>(EXAMINADORES_PER_SCHOOL_SEED_KEY) === '1';
  if (parsed && parsed.data) {
    const normalizedData = normalizeDropdownData(parsed.data);
    let pendingSync = Boolean(parsed.pendingSync);
    let updatedAt = typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '';
    let hasLocalEdits = Boolean(parsed.hasLocalEdits ?? true);

    if (!alreadySeeded) {
      if (needsPerSchoolSeed(normalizedData.examinadores, schoolsCache)) {
        const merged = mergePerSchoolExaminadoresItems(normalizedData.examinadores, {
          schools: schoolsCache,
        });
        if (merged.added > 0) {
          normalizedData.examinadores = merged.items;
          pendingSync = true;
          hasLocalEdits = true;
          updatedAt = new Date().toISOString();
        }
      }
      writeBrowserStorage(EXAMINADORES_PER_SCHOOL_SEED_KEY, '1');
    }

    return {
      data: normalizedData,
      labels: normalizeDropdownLabels(parsed.labels),
      updatedAt,
      pendingSync,
      hasLocalEdits,
    };
  }
  return {
    data: normalizeDropdownData(INITIAL_DROPDOWNS_DATA),
    labels: normalizeDropdownLabels(),
    updatedAt: '',
    pendingSync: false,
    hasLocalEdits: false,
  };
}

function loadInitialTaxonomiesCache(): TaxonomiesCacheRecord {
  const parsed = readBrowserStorage<TaxonomiesCacheRecord | TaxonomyColorSetting[]>(TAXONOMIES_STORAGE_KEY);
  if (Array.isArray(parsed) && parsed.length > 0) {
    return {
      items: parsed,
      updatedAt: '',
      pendingSync: false,
      hasLocalEdits: true,
    };
  }
  if (parsed && !Array.isArray(parsed) && Array.isArray(parsed.items) && parsed.items.length > 0) {
    return {
      items: parsed.items,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
      pendingSync: Boolean(parsed.pendingSync),
      hasLocalEdits: Boolean(parsed.hasLocalEdits ?? true),
    };
  }
  return {
    items: INITIAL_TAXONOMY_COLORS.map((t) => ({ ...t })),
    updatedAt: '',
    pendingSync: false,
    hasLocalEdits: false,
  };
}

function normalizeUserPermissionItem(raw: Partial<UserPermissionItem>): UserPermissionItem {
  const validRoles: UserPermissionItem['rol'][] = [
    'Superadministrador',
    'Gestor Selección',
    'Director Pedagógico',
    'Evaluador Tribunal',
  ];
  const rol = raw.rol && validRoles.includes(raw.rol) ? raw.rol : 'Evaluador Tribunal';
  const email = (raw.email || '').toLowerCase().trim();
  const schoolCodes = Array.isArray(raw.schoolCodes)
    ? raw.schoolCodes.map((c) => String(c).trim()).filter(Boolean)
    : undefined;
  return {
    id: raw.id || `usr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    nombre: (raw.nombre || email.split('@')[0] || 'Usuario').trim(),
    email,
    rol,
    centrosAsignados: (raw.centrosAsignados || 'Todos los centros').trim(),
    schoolCodes,
    ultimoAcceso: (raw.ultimoAcceso || 'Pendiente de primer acceso').trim(),
    activo: raw.activo !== false,
    invitationStatus: raw.invitationStatus === 'aceptada' ? 'aceptada' : 'pendiente',
    invitedAt: raw.invitedAt,
    invitedBy: raw.invitedBy,
    inviteToken: raw.inviteToken,
    notas: raw.notas,
  };
}

function loadInitialUsersAccessCache(): UsersAccessCacheRecord {
  const parsed = readBrowserStorage<UsersAccessCacheRecord | UserPermissionItem[]>(USERS_ACCESS_STORAGE_KEY);
  if (Array.isArray(parsed)) {
    return {
      items: parsed.filter((u) => Boolean(u?.email)).map(normalizeUserPermissionItem),
      updatedAt: '',
      pendingSync: false,
      hasLocalEdits: parsed.length > 0,
    };
  }
  if (parsed && !Array.isArray(parsed) && Array.isArray(parsed.items)) {
    return {
      items: parsed.items.filter((u) => Boolean(u?.email)).map(normalizeUserPermissionItem),
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
      pendingSync: Boolean(parsed.pendingSync),
      hasLocalEdits: Boolean(parsed.hasLocalEdits ?? parsed.items.length > 0),
    };
  }
  return {
    items: INITIAL_USERS.map(normalizeUserPermissionItem),
    updatedAt: '',
    pendingSync: false,
    hasLocalEdits: false,
  };
}

let dropdownsBundleCache: DropdownsCacheRecord = loadInitialDropdownsCache();
let taxonomiesCache: TaxonomiesCacheRecord = loadInitialTaxonomiesCache();
let usersAccessCache: UsersAccessCacheRecord = loadInitialUsersAccessCache();

export const getDropdownsSettings = (): Record<string, DropdownItem[]> => {
  return dropdownsBundleCache.data;
};

export const getDropdownCategoryLabels = (): Record<string, string> => {
  return normalizeDropdownLabels(dropdownsBundleCache.labels);
};

export const getDropdownsBundle = (): DropdownSettingsBundle => {
  return {
    data: dropdownsBundleCache.data,
    labels: normalizeDropdownLabels(dropdownsBundleCache.labels),
    updatedAt: dropdownsBundleCache.updatedAt || undefined,
  };
};

export const getDropdownsSyncMeta = (): { updatedAt: string; pendingSync: boolean } => ({
  updatedAt: dropdownsBundleCache.updatedAt,
  pendingSync: dropdownsBundleCache.pendingSync,
});

export const saveDropdownsSettings = (
  data: Record<string, DropdownItem[]>,
  labels?: Record<string, string>,
  options?: { updatedAt?: string; pendingSync?: boolean; hasLocalEdits?: boolean }
): DropdownSettingsBundle => {
  const updatedAt = options?.updatedAt || new Date().toISOString();
  const nextBundle: DropdownsCacheRecord = {
    data: normalizeDropdownData(data),
    labels: normalizeDropdownLabels(labels || dropdownsBundleCache.labels),
    updatedAt,
    pendingSync: options?.pendingSync ?? false,
    hasLocalEdits: options?.hasLocalEdits ?? true,
  };
  dropdownsBundleCache = nextBundle;
  writeBrowserStorage(DROPDOWNS_STORAGE_KEY, nextBundle);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('dropdowns_settings_changed'));
  }
  return {
    data: nextBundle.data,
    labels: nextBundle.labels,
    updatedAt: nextBundle.updatedAt,
  };
};

export const markDropdownsSynced = (expectedUpdatedAt?: string): void => {
  if (expectedUpdatedAt && dropdownsBundleCache.updatedAt && dropdownsBundleCache.updatedAt !== expectedUpdatedAt) {
    return;
  }
  if (!dropdownsBundleCache.pendingSync) return;
  dropdownsBundleCache = {
    ...dropdownsBundleCache,
    pendingSync: false,
  };
  writeBrowserStorage(DROPDOWNS_STORAGE_KEY, dropdownsBundleCache);
};

export const mergeRemoteDropdownsSettings = (
  remote: DropdownSettingsBundle
): 'applied' | 'kept_local' => {
  const localTime = dropdownsBundleCache.updatedAt ? Date.parse(dropdownsBundleCache.updatedAt) : 0;
  const remoteTime = remote.updatedAt ? Date.parse(remote.updatedAt) : 0;

  if (dropdownsBundleCache.pendingSync && dropdownsBundleCache.hasLocalEdits) {
    if (!remoteTime || remoteTime <= localTime) {
      return 'kept_local';
    }
  }

  if (dropdownsBundleCache.hasLocalEdits && localTime > 0 && (!remoteTime || localTime > remoteTime)) {
    return 'kept_local';
  }

  const normalizedRemoteData = normalizeDropdownData(remote.data);
  const alreadySeeded = readBrowserStorage<string>(EXAMINADORES_PER_SCHOOL_SEED_KEY) === '1';
  if (!alreadySeeded) {
    writeBrowserStorage(EXAMINADORES_PER_SCHOOL_SEED_KEY, '1');
    if (needsPerSchoolSeed(normalizedRemoteData.examinadores, schoolsCache)) {
      const merged = mergePerSchoolExaminadoresItems(normalizedRemoteData.examinadores, {
        schools: schoolsCache,
      });
      if (merged.added > 0) {
        saveDropdownsSettings(
          { ...normalizedRemoteData, examinadores: merged.items },
          remote.labels,
          {
            updatedAt: new Date().toISOString(),
            pendingSync: true,
            hasLocalEdits: true,
          }
        );
        return 'kept_local';
      }
    }
  }

  saveDropdownsSettings(normalizedRemoteData, remote.labels, {
    updatedAt: remote.updatedAt || new Date().toISOString(),
    pendingSync: false,
    hasLocalEdits: false,
  });
  return 'applied';
};

export const getActiveExaminadoresItems = (): DropdownItem[] => {
  const items = dropdownsBundleCache.data.examinadores || [];
  return items
    .filter((it) => it && it.active && (it.name || '').trim() !== '')
    .slice()
    .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
};

export const ensurePerSchoolExaminadoresFromLiveSchools = (
  liveSchools: SchoolRecord[]
): { added: number; bundle: DropdownSettingsBundle } => {
  const alreadySynced = readBrowserStorage<string>(EXAMINADORES_LIVE_SCHOOLS_SEED_KEY) === '1';
  if (alreadySynced || !Array.isArray(liveSchools) || liveSchools.length === 0) {
    return { added: 0, bundle: getDropdownsBundle() };
  }
  writeBrowserStorage(EXAMINADORES_LIVE_SCHOOLS_SEED_KEY, '1');
  const currentData = getDropdownsSettings();
  const currentLabels = getDropdownCategoryLabels();
  if (!needsPerSchoolSeed(currentData.examinadores, liveSchools)) {
    return { added: 0, bundle: getDropdownsBundle() };
  }
  const merged = mergePerSchoolExaminadoresItems(currentData.examinadores || [], {
    schools: liveSchools,
  });
  if (merged.added === 0) {
    return { added: 0, bundle: getDropdownsBundle() };
  }
  const bundle = saveDropdownsSettings(
    { ...currentData, examinadores: merged.items },
    currentLabels,
    { pendingSync: true, hasLocalEdits: true }
  );
  return { added: merged.added, bundle };
};

export const syncResponsablesIntoExaminadores = (options?: {
  schools?: SchoolRecord[];
  users?: UserPermissionItem[];
  includeUsers?: boolean;
  extraNames?: Array<{ nombre: string; nota?: string }>;
  pendingSync?: boolean;
}): { added: number; bundle: DropdownSettingsBundle } => {
  const currentData = getDropdownsSettings();
  const currentLabels = getDropdownCategoryLabels();
  const merged = mergePerSchoolExaminadoresItems(currentData.examinadores || [], {
    schools: options?.schools ?? schoolsCache,
    users: options?.users ?? usersAccessCache?.items,
    includeUsers: options?.includeUsers ?? false,
    extraNames: options?.extraNames,
  });
  writeBrowserStorage(EXAMINADORES_PER_SCHOOL_SEED_KEY, '1');
  writeBrowserStorage(EXAMINADORES_LIVE_SCHOOLS_SEED_KEY, '1');
  if (merged.added === 0) {
    return { added: 0, bundle: getDropdownsBundle() };
  }
  const bundle = saveDropdownsSettings(
    { ...currentData, examinadores: merged.items },
    currentLabels,
    { pendingSync: options?.pendingSync ?? false, hasLocalEdits: true }
  );
  return { added: merged.added, bundle };
};

export const registerCustomAsignaturaIfMissing = (
  rawName: string,
  options?: { pendingSync?: boolean }
): { added: boolean; bundle: DropdownSettingsBundle } => {
  const cleanName = (rawName || '').trim();
  if (!cleanName) {
    return { added: false, bundle: getDropdownsBundle() };
  }
  const normOpt = (s: string) =>
    (s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
  const targetKey = normOpt(cleanName);
  const currentData = getDropdownsSettings();
  const currentLabels = getDropdownCategoryLabels();
  const list = [...(currentData.asignaturas || [])];
  const existingIdx = list.findIndex((it) => normOpt(it.name || '') === targetKey);

  if (existingIdx !== -1) {
    if (list[existingIdx].active) {
      return { added: false, bundle: getDropdownsBundle() };
    }
    list[existingIdx] = { ...list[existingIdx], active: true };
  } else {
    const nextOrder = list.length > 0 ? Math.max(...list.map((i) => Number(i.order) || 0)) + 1 : 1;
    list.push({
      id: `opt-asig-${Date.now()}`,
      name: cleanName,
      category: 'asignaturas',
      order: nextOrder,
      active: true,
    });
  }

  const bundle = saveDropdownsSettings(
    { ...currentData, asignaturas: list },
    currentLabels,
    { pendingSync: options?.pendingSync ?? false, hasLocalEdits: true }
  );
  return { added: true, bundle };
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
  return taxonomiesCache.items;
};

export const getConfiguredExaminadores = (): string[] => {
  const initialTaxEx = INITIAL_TAXONOMY_COLORS.filter((t) => t.type === 'examinador');
  const currentTaxEx = taxonomiesCache.items.filter((t) => t.type === 'examinador');

  const isTaxCustomized =
    currentTaxEx.length !== initialTaxEx.length ||
    currentTaxEx.some(
      (item, idx) =>
        item.id !== initialTaxEx[idx]?.id ||
        (item.name || '').trim() !== (initialTaxEx[idx]?.name || '').trim()
    );

  const initialDropEx = INITIAL_DROPDOWNS_DATA.examinadores || [];
  const currentDropRaw = dropdownsBundleCache.data.examinadores || [];
  const currentDropActive = currentDropRaw
    .filter((i) => i && i.active)
    .slice()
    .sort((a, b) => (a.order || 0) - (b.order || 0));

  const isDropCustomized =
    currentDropActive.length !== initialDropEx.length ||
    currentDropActive.some(
      (item, idx) =>
        item.id !== initialDropEx[idx]?.id ||
        (item.name || '').trim() !== (initialDropEx[idx]?.name || '').trim()
    );

  const taxNames = Array.from(
    new Set(currentTaxEx.map((t) => (t.name || '').trim()).filter(Boolean))
  );
  const dropNames = Array.from(
    new Set(currentDropActive.map((i) => (i.name || '').trim()).filter(Boolean))
  );

  if (isTaxCustomized) {
    return taxNames.length > 0 ? taxNames : dropNames;
  }
  if (isDropCustomized) {
    return dropNames.length > 0 ? dropNames : taxNames;
  }
  return taxNames.length > 0 ? taxNames : dropNames;
};

export const getTaxonomiesBundle = (): { items: TaxonomyColorSetting[]; updatedAt?: string } => ({
  items: taxonomiesCache.items,
  updatedAt: taxonomiesCache.updatedAt || undefined,
});

export const getTaxonomiesSyncMeta = (): { updatedAt: string; pendingSync: boolean } => ({
  updatedAt: taxonomiesCache.updatedAt,
  pendingSync: taxonomiesCache.pendingSync,
});

export const saveTaxonomiesSettings = (
  items: TaxonomyColorSetting[],
  options?: { updatedAt?: string; pendingSync?: boolean; hasLocalEdits?: boolean }
): { items: TaxonomyColorSetting[]; updatedAt: string } => {
  const updatedAt = options?.updatedAt || new Date().toISOString();
  const cleanItems = Array.isArray(items) && items.length > 0 ? items.map((t) => ({ ...t })) : [];
  taxonomiesCache = {
    items: cleanItems,
    updatedAt,
    pendingSync: options?.pendingSync ?? false,
    hasLocalEdits: options?.hasLocalEdits ?? true,
  };
  writeBrowserStorage(TAXONOMIES_STORAGE_KEY, taxonomiesCache);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('taxonomies_settings_changed'));
  }
  return { items: cleanItems, updatedAt };
};

export const markTaxonomiesSynced = (expectedUpdatedAt?: string): void => {
  if (expectedUpdatedAt && taxonomiesCache.updatedAt && taxonomiesCache.updatedAt !== expectedUpdatedAt) {
    return;
  }
  if (!taxonomiesCache.pendingSync) return;
  taxonomiesCache = {
    ...taxonomiesCache,
    pendingSync: false,
  };
  writeBrowserStorage(TAXONOMIES_STORAGE_KEY, taxonomiesCache);
};

export const mergeRemoteTaxonomiesSettings = (
  items: TaxonomyColorSetting[],
  remoteUpdatedAt?: string
): 'applied' | 'kept_local' => {
  const localTime = taxonomiesCache.updatedAt ? Date.parse(taxonomiesCache.updatedAt) : 0;
  const remoteTime = remoteUpdatedAt ? Date.parse(remoteUpdatedAt) : 0;

  if (taxonomiesCache.pendingSync && taxonomiesCache.hasLocalEdits) {
    if (!remoteTime || remoteTime <= localTime) {
      return 'kept_local';
    }
  }

  if (taxonomiesCache.hasLocalEdits && localTime > 0 && (!remoteTime || localTime > remoteTime)) {
    return 'kept_local';
  }

  saveTaxonomiesSettings(items, {
    updatedAt: remoteUpdatedAt || new Date().toISOString(),
    pendingSync: false,
    hasLocalEdits: false,
  });
  return 'applied';
};

export const generateSecureInviteToken = (): string => {
  if (typeof crypto !== 'undefined') {
    if (typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    if (typeof crypto.getRandomValues === 'function') {
      const bytes = new Uint8Array(16);
      crypto.getRandomValues(bytes);
      return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    }
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
};

function formatDateTimeEs(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export const getUsersAccessSettings = (): UserPermissionItem[] => {
  return usersAccessCache.items;
};

export const getUsersAccessBundle = (): UsersAccessSettingsBundle => ({
  items: usersAccessCache.items,
  updatedAt: usersAccessCache.updatedAt || undefined,
});

export const getUsersAccessSyncMeta = (): { updatedAt: string; pendingSync: boolean } => ({
  updatedAt: usersAccessCache.updatedAt,
  pendingSync: usersAccessCache.pendingSync,
});

export const saveUsersAccessSettings = (
  items: UserPermissionItem[],
  options?: { updatedAt?: string; pendingSync?: boolean; hasLocalEdits?: boolean }
): UsersAccessSettingsBundle & { updatedAt: string } => {
  const updatedAt = options?.updatedAt || new Date().toISOString();
  const cleanItems = Array.isArray(items)
    ? items.filter((u) => Boolean(u?.email)).map(normalizeUserPermissionItem)
    : [];
  usersAccessCache = {
    items: cleanItems,
    updatedAt,
    pendingSync: options?.pendingSync ?? false,
    hasLocalEdits: options?.hasLocalEdits ?? true,
  };
  writeBrowserStorage(USERS_ACCESS_STORAGE_KEY, usersAccessCache);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('users_access_changed'));
  }
  return { items: cleanItems, updatedAt };
};

export const markUsersAccessSynced = (expectedUpdatedAt?: string): void => {
  if (expectedUpdatedAt && usersAccessCache.updatedAt && usersAccessCache.updatedAt !== expectedUpdatedAt) {
    return;
  }
  if (!usersAccessCache.pendingSync) return;
  usersAccessCache = {
    ...usersAccessCache,
    pendingSync: false,
  };
  writeBrowserStorage(USERS_ACCESS_STORAGE_KEY, usersAccessCache);
};

export const mergeRemoteUsersAccessSettings = (
  items: UserPermissionItem[],
  remoteUpdatedAt?: string
): 'applied' | 'kept_local' => {
  const localTime = usersAccessCache.updatedAt ? Date.parse(usersAccessCache.updatedAt) : 0;
  const remoteTime = remoteUpdatedAt ? Date.parse(remoteUpdatedAt) : 0;

  if (usersAccessCache.pendingSync && usersAccessCache.hasLocalEdits) {
    if (!remoteTime || remoteTime <= localTime) {
      return 'kept_local';
    }
  }

  if (usersAccessCache.hasLocalEdits && localTime > 0 && (!remoteTime || localTime > remoteTime)) {
    return 'kept_local';
  }

  saveUsersAccessSettings(items, {
    updatedAt: remoteUpdatedAt || new Date().toISOString(),
    pendingSync: false,
    hasLocalEdits: false,
  });
  return 'applied';
};

export const findUserAccessByEmail = (email?: string | null): UserPermissionItem | undefined => {
  const normalized = (email || '').toLowerCase().trim();
  if (!normalized) return undefined;
  return usersAccessCache.items.find((u) => u.email.toLowerCase().trim() === normalized);
};

export const acceptUserInvitation = (
  email: string,
  inviteToken?: string
): { matched: boolean; user?: UserPermissionItem; bundle: UsersAccessSettingsBundle } => {
  const normalizedEmail = (email || '').toLowerCase().trim();
  if (!normalizedEmail) {
    return { matched: false, bundle: getUsersAccessBundle() };
  }
  const idx = usersAccessCache.items.findIndex(
    (u) => u.email.toLowerCase().trim() === normalizedEmail
  );
  if (idx === -1) {
    return { matched: false, bundle: getUsersAccessBundle() };
  }
  const target = usersAccessCache.items[idx];
  if (target.activo === false) {
    return { matched: false, bundle: getUsersAccessBundle() };
  }
  if (inviteToken !== undefined) {
    const cleanToken = inviteToken.trim();
    if (!cleanToken || !target.inviteToken || target.inviteToken !== cleanToken) {
      return { matched: false, bundle: getUsersAccessBundle() };
    }
  }

  const nowFormatted = formatDateTimeEs();
  const updatedUser: UserPermissionItem = {
    ...target,
    invitationStatus: 'aceptada',
    ultimoAcceso: nowFormatted,
  };
  const nextItems = usersAccessCache.items.map((item, i) => (i === idx ? updatedUser : item));
  const saved = saveUsersAccessSettings(nextItems, {
    pendingSync: true,
    hasLocalEdits: true,
  });
  return { matched: true, user: updatedUser, bundle: saved };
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
