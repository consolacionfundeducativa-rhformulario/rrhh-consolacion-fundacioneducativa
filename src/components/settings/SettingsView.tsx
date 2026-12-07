import React, { useState } from 'react';
import {
  Settings,
  Building,
  ListFilter,
  Palette,
  Cloud,
  Users,
  Search,
  Plus,
  Edit2,
  Trash2,
  ExternalLink,
  CheckCircle,
  FolderOpen,
  Sparkles,
  Save,
  RefreshCw,
  Phone,
  Mail,
  MapPin,
  Check,
  GraduationCap,
  Sliders,
  ShieldCheck,
  Table,
  LayoutGrid,
  Copy,
  FileText,
  Database,
  Terminal,
  Zap,
  Upload,
  X,
  UserCheck,
  RotateCcw,
  FileSpreadsheet,
  Download,
  UserPlus,
  Send,
  GitMerge,
  ShieldAlert
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { ArchiveRecordCandidate, Candidate, CandidateDetailed, ThemeConfig, ThemeId, VacancyItem } from '../../types';
import { setConfiguredDriveRootFolderId } from '../../services/googleDrive';
import { DEFAULT_SYSTEM_LOGO_URL } from '../ConsolacionLogo';
import { GoogleFormPreviewModal } from './GoogleFormPreviewModal';
import {
  INITIAL_DROPDOWNS_DATA,
  INITIAL_TAXONOMY_COLORS,
  INITIAL_GOOGLE_SETTINGS,
  INITIAL_SCHOOLS,
  COLEGIOS_ZONAS,
  USER_ROLE_DEFINITIONS,
  FundacionSettings,
  SchoolRecord,
  DropdownItem,
  TaxonomyColorSetting,
  GoogleIntegrationSettings,
  UserPermissionItem
} from '../../data/settingsMock';
import {
  getFundacionSettings,
  saveFundacionSettings,
  getSchoolsSettings,
  saveSchoolsSettings,
  getDropdownsSettings,
  getDropdownCategoryLabels,
  getDropdownsSyncMeta,
  saveDropdownsSettings,
  markDropdownsSynced,
  getTaxonomiesSettings,
  saveTaxonomiesSettings,
  markTaxonomiesSynced,
  getUsersAccessSettings,
  saveUsersAccessSettings,
  markUsersAccessSynced,
  generateSecureInviteToken,
  syncResponsablesIntoExaminadores,
} from '../../utils/fundacionStorage';
import {
  saveSchool,
  deleteSchool,
  saveFundacionSettingsRemote,
  subscribeGoogleFormsSettings,
  saveDropdownsSettingsRemote,
  saveTaxonomiesSettingsRemote,
  saveUsersAccessSettingsRemote,
} from '../../services/supabaseData';
import { ADMIN_EMAILS } from '../../services/firebaseAuth';
import { useAuth } from '../../context/AuthContext';
import { SchoolDetailModal } from './SchoolDetailModal';
import { ExcelImportSchoolsModal } from './ExcelImportSchoolsModal';
import { AddDropdownItemModal } from './AddDropdownItemModal';
import { UserInviteModal, UserModalMode } from './UserInviteModal';
import { ThemeSettingsTab } from './ThemeSettingsTab';
import { BackupRestoreTab } from './BackupRestoreTab';
import { CsvImporterTab } from './CsvImporterTab';
import { GoogleFormsIntegrationTab } from './GoogleFormsIntegrationTab';
import { isSupabaseConfigured } from '../../services/supabase';
import { DuplicateCandidatesPanel, MergeClusterPayload } from '../candidates/DuplicateCandidatesPanel';
import { detectDuplicateClusters } from '../../utils/candidateDuplicates';
import { RgpdAuditTab } from './RgpdAuditTab';

export type SettingsTab =
  | 'colegios'
  | 'desplegables'
  | 'taxonomias'
  | 'integracion'
  | 'importador'
  | 'duplicados'
  | 'usuarios'
  | 'rgpd'
  | 'temas'
  | 'backup';

interface SettingsViewProps {
  theme: ThemeConfig;
  initialTab?: SettingsTab;
  candidates?: Candidate[];
  candidateDetailedMap?: Record<string, CandidateDetailed>;
  vacancies?: VacancyItem[];
  archivedCandidates?: ArchiveRecordCandidate[];
  onCandidateUpdated?: (candidate: Candidate, detailed: CandidateDetailed) => Promise<void>;
  onMergeDuplicateCluster?: (payload: MergeClusterPayload) => Promise<void>;
  onMergeDuplicateBatch?: (payloads: MergeClusterPayload[]) => Promise<void>;
  onRefreshCandidatesScan?: () => Promise<void>;
  onOpenCandidateProfile?: (candidateId: string) => void;
  onBackToPanel?: () => void;
  onSelectTheme?: (themeId: ThemeId) => void;
}

type ModuleColor = 'blue' | 'emerald' | 'purple' | 'sky' | 'indigo' | 'amber' | 'teal' | 'rose';

interface ModuleDef {
  id: SettingsTab;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
  badge: string;
  color: ModuleColor;
}

const MODULE_COLOR_STYLES: Record<
  ModuleColor,
  {
    activeCard: string;
    activeIcon: string;
    inactiveIcon: string;
    activeBadge: string;
    hoverBorder: string;
  }
> = {
  blue: {
    activeCard: 'bg-blue-50/90 border-blue-500 text-blue-950 ring-1 ring-blue-500/20',
    activeIcon: 'bg-blue-600 text-white',
    inactiveIcon: 'bg-blue-50 text-blue-700 border border-blue-100',
    activeBadge: 'bg-blue-600 text-white',
    hoverBorder: 'hover:border-blue-300'
  },
  emerald: {
    activeCard: 'bg-emerald-50/90 border-emerald-500 text-emerald-950 ring-1 ring-emerald-500/20',
    activeIcon: 'bg-emerald-600 text-white',
    inactiveIcon: 'bg-emerald-50 text-emerald-700 border border-emerald-100',
    activeBadge: 'bg-emerald-600 text-white',
    hoverBorder: 'hover:border-emerald-300'
  },
  purple: {
    activeCard: 'bg-purple-50/90 border-purple-500 text-purple-950 ring-1 ring-purple-500/20',
    activeIcon: 'bg-purple-600 text-white',
    inactiveIcon: 'bg-purple-50 text-purple-700 border border-purple-100',
    activeBadge: 'bg-purple-600 text-white',
    hoverBorder: 'hover:border-purple-300'
  },
  sky: {
    activeCard: 'bg-sky-50/90 border-sky-500 text-sky-950 ring-1 ring-sky-500/20',
    activeIcon: 'bg-sky-600 text-white',
    inactiveIcon: 'bg-sky-50 text-sky-700 border border-sky-100',
    activeBadge: 'bg-sky-600 text-white',
    hoverBorder: 'hover:border-sky-300'
  },
  indigo: {
    activeCard: 'bg-indigo-50/90 border-indigo-500 text-indigo-950 ring-1 ring-indigo-500/20',
    activeIcon: 'bg-indigo-600 text-white',
    inactiveIcon: 'bg-indigo-50 text-indigo-700 border border-indigo-100',
    activeBadge: 'bg-indigo-600 text-white',
    hoverBorder: 'hover:border-indigo-300'
  },
  amber: {
    activeCard: 'bg-amber-50/90 border-amber-500 text-amber-950 ring-1 ring-amber-500/20',
    activeIcon: 'bg-amber-600 text-white',
    inactiveIcon: 'bg-amber-50 text-amber-700 border border-amber-100',
    activeBadge: 'bg-amber-600 text-white',
    hoverBorder: 'hover:border-amber-300'
  },
  teal: {
    activeCard: 'bg-teal-50/90 border-teal-500 text-teal-950 ring-1 ring-teal-500/20',
    activeIcon: 'bg-teal-600 text-white',
    inactiveIcon: 'bg-teal-50 text-teal-700 border border-teal-100',
    activeBadge: 'bg-teal-600 text-white',
    hoverBorder: 'hover:border-teal-300'
  },
  rose: {
    activeCard: 'bg-rose-50/90 border-rose-500 text-rose-950 ring-1 ring-rose-500/20',
    activeIcon: 'bg-rose-600 text-white',
    inactiveIcon: 'bg-rose-50 text-rose-700 border border-rose-100',
    activeBadge: 'bg-rose-600 text-white',
    hoverBorder: 'hover:border-rose-300'
  }
};

export const SettingsView: React.FC<SettingsViewProps> = ({
  theme,
  initialTab,
  candidates = [],
  candidateDetailedMap = {},
  vacancies = [],
  archivedCandidates = [],
  onCandidateUpdated,
  onMergeDuplicateCluster,
  onMergeDuplicateBatch,
  onRefreshCandidatesScan,
  onOpenCandidateProfile,
  onSelectTheme
}) => {
  const { user: currentAuthUser } = useAuth();
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab || 'colegios');

  React.useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  // Tab 1: Colegios State (Synced with Supabase)
  const [schools, setSchools] = useState<SchoolRecord[]>(getSchoolsSettings());

  // App.tsx owns the single Supabase schools subscription and mirrors updates
  // into the shared in-memory settings cache. Avoid opening a second channel
  // with the same Realtime topic from this view.

  const [schoolSearch, setSchoolSearch] = useState('');
  const [selectedZoneFilter, setSelectedZoneFilter] = useState<string>('ALL');
  const [schoolViewMode, setSchoolViewMode] = useState<'grid' | 'table'>('grid');
  const [selectedSchoolForEdit, setSelectedSchoolForEdit] = useState<SchoolRecord | null>(null);
  const [isSchoolModalOpen, setIsSchoolModalOpen] = useState(false);
  const [isExcelModalOpen, setIsExcelModalOpen] = useState(false);

  // Tab 2: Tablas y Desplegables State (Persisted in Supabase + cache)
  const [dropdownsData, setDropdownsData] = useState<Record<string, DropdownItem[]>>(() =>
    getDropdownsSettings()
  );
  const [selectedDropdownCategory, setSelectedDropdownCategory] = useState<string>('asignaturas');
  const [dropdownSearch, setDropdownSearch] = useState('');
  const [selectedDropdownItemForEdit, setSelectedDropdownItemForEdit] = useState<DropdownItem | null>(null);
  const [isDropdownItemModalOpen, setIsDropdownItemModalOpen] = useState(false);

  // Tab 3: Taxonomías y Colores State (Persisted in Supabase + cache)
  const [taxonomyColors, setTaxonomyColors] = useState<TaxonomyColorSetting[]>(() =>
    getTaxonomiesSettings()
  );

  // Tab 4: Integración Google State (Synced with Supabase)
  const [googleSettings, setGoogleSettings] = useState<GoogleIntegrationSettings>(INITIAL_GOOGLE_SETTINGS);
  const [isGoogleFormPreviewOpen, setIsGoogleFormPreviewOpen] = useState(false);

  React.useEffect(() => {
    const unsubGoogle = subscribeGoogleFormsSettings((remoteCfg) => {
      setGoogleSettings(remoteCfg);
      setConfiguredDriveRootFolderId(remoteCfg.driveFolderRootId || remoteCfg.driveFolderRootUrl);
    });
    const syncDropdowns = () => {
      setDropdownsData(getDropdownsSettings());
      setDropdownCategoryLabels(getDropdownCategoryLabels());
      setDropdownPendingSync(getDropdownsSyncMeta().pendingSync);
    };
    const syncTaxonomies = () => {
      setTaxonomyColors(getTaxonomiesSettings());
    };
    const syncUsers = () => {
      setUsers(getUsersAccessSettings());
    };
    syncDropdowns();
    syncTaxonomies();
    syncUsers();
    window.addEventListener('dropdowns_settings_changed', syncDropdowns);
    window.addEventListener('taxonomies_settings_changed', syncTaxonomies);
    window.addEventListener('users_access_changed', syncUsers);
    return () => {
      unsubGoogle();
      window.removeEventListener('dropdowns_settings_changed', syncDropdowns);
      window.removeEventListener('taxonomies_settings_changed', syncTaxonomies);
      window.removeEventListener('users_access_changed', syncUsers);
    };
  }, []);

  // Tab 5: Usuarios y Permisos State (Persisted in Supabase + local cache)
  const [users, setUsers] = useState<UserPermissionItem[]>(() => getUsersAccessSettings());
  const [isUserInviteModalOpen, setIsUserInviteModalOpen] = useState(false);
  const [userModalMode, setUserModalMode] = useState<UserModalMode>('invite');
  const [selectedUserForEdit, setSelectedUserForEdit] = useState<UserPermissionItem | null>(null);
  const [lastCreatedInvite, setLastCreatedInvite] = useState<UserPermissionItem | null>(null);
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);

  // Fundacion Settings state
  const [fundacionSettings, setFundacionSettings] = useState<FundacionSettings>(getFundacionSettings());

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3800);
  };

  const persistFundacionSettings = async (settings: FundacionSettings) => {
    try {
      await saveFundacionSettingsRemote(settings);
      saveFundacionSettings(settings);
      return true;
    } catch (error) {
      console.error('[Supabase] Error guardando ajustes de Fundación:', error);
      showToast('No se pudieron guardar los ajustes en Supabase.');
      return false;
    }
  };

  const persistUsers = async (nextUsers: UserPermissionItem[], successToast?: string) => {
    const supabaseActive = isSupabaseConfigured();
    const saved = saveUsersAccessSettings(nextUsers, {
      pendingSync: supabaseActive,
      hasLocalEdits: true,
    });
    setUsers(saved.items);
    if (supabaseActive) {
      try {
        await saveUsersAccessSettingsRemote(saved.items, saved.updatedAt);
        markUsersAccessSynced(saved.updatedAt);
      } catch (err) {
        console.error('[Supabase] Error guardando usuarios y permisos:', err);
        showToast('Usuario guardado localmente, pero falló la sincronización con Supabase.');
        return;
      }
    }
    if (successToast) showToast(successToast);
  };

  const copyTextSafely = async (text: string, successToast: string): Promise<boolean> => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        showToast(successToast);
        return true;
      }
    } catch {
      // Fallback below for sandboxed iframes
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      ta.style.top = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      if (ok) {
        showToast(successToast);
        return true;
      }
    } catch {
      // ignore fallback errors
    }
    showToast('Selecciona y copia el enlace desde la ficha del usuario.');
    return false;
  };

  const buildInviteUrl = (usr: UserPermissionItem): string => {
    const token = usr.inviteToken || generateSecureInviteToken();
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return `${origin}/?invite=${encodeURIComponent(token)}&email=${encodeURIComponent(usr.email)}`;
  };

  const buildInviteMessageText = (usr: UserPermissionItem): string => {
    const inviteUrl = buildInviteUrl(usr);
    return [
      `Hola ${usr.nombre},`,
      '',
      `Has sido invitado/a al Sistema de Selección Docente de la Fundación Educativa Colegios Consolación.`,
      `- Rol asignado: ${usr.rol}`,
      `- Centros autorizados: ${usr.centrosAsignados}`,
      '',
      `Accede con tu enlace personal de activación:`,
      inviteUrl,
      '',
      `También puedes iniciar sesión directamente con tu cuenta de Google (${usr.email}).`,
    ].join('\n');
  };

  const buildInviteMailtoHref = (usr: UserPermissionItem): string => {
    const subject = `Invitación al Portal de Selección · Colegios Consolación (${usr.rol})`;
    const body = buildInviteMessageText(usr);
    return `mailto:${encodeURIComponent(usr.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  const buildGmailComposeHref = (usr: UserPermissionItem): string => {
    const subject = `Invitación al Portal de Selección · Colegios Consolación (${usr.rol})`;
    const body = buildInviteMessageText(usr);
    return `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(usr.email)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  const handleCopyInviteLink = async (usr: UserPermissionItem) => {
    let targetUser = usr;
    if (!targetUser.inviteToken) {
      targetUser = { ...usr, inviteToken: generateSecureInviteToken() };
      const updated = getUsersAccessSettings().map((u) => (u.id === usr.id ? targetUser : u));
      await persistUsers(updated);
    }
    const inviteUrl = buildInviteUrl(targetUser);
    await copyTextSafely(inviteUrl, `Enlace personal copiado para ${targetUser.email}`);
  };

  const handleSaveUser = async (userItem: UserPermissionItem, isNew: boolean, mode: UserModalMode) => {
    const current = getUsersAccessSettings();
    const next = isNew
      ? [userItem, ...current]
      : current.map((u) => (u.id === userItem.id ? userItem : u));

    if (!isNew || mode === 'add') {
      setIsUserInviteModalOpen(false);
      setSelectedUserForEdit(null);
    }
    if (isNew && mode === 'invite') {
      setLastCreatedInvite(userItem);
    } else if (lastCreatedInvite?.id === userItem.id) {
      setLastCreatedInvite(userItem);
    }

    await persistUsers(
      next,
      !isNew
        ? `Permisos actualizados para ${userItem.nombre}.`
        : mode === 'add'
        ? `Usuario ${userItem.nombre} añadido y activado (${userItem.rol}).`
        : `Invitación creada para ${userItem.nombre} (${userItem.rol}).`
    );
  };

  const handleToggleUserActive = async (usr: UserPermissionItem) => {
    const normalized = usr.email.toLowerCase().trim();
    const currentEmail = currentAuthUser?.email?.toLowerCase().trim();
    if (ADMIN_EMAILS.includes(normalized) || (currentEmail && currentEmail === normalized)) {
      showToast('No puedes desactivar tu propia cuenta ni una cuenta maestra del sistema.');
      return;
    }
    const next = getUsersAccessSettings().map((u) =>
      u.id === usr.id ? { ...u, activo: u.activo === false ? true : false } : u
    );
    await persistUsers(
      next,
      usr.activo === false ? `Acceso reactivado para ${usr.nombre}.` : `Acceso desactivado para ${usr.nombre}.`
    );
  };

  const handleDeleteUser = async (userId: string) => {
    const target = getUsersAccessSettings().find((u) => u.id === userId);
    if (!target) return;
    const normalized = target.email.toLowerCase().trim();
    const currentEmail = currentAuthUser?.email?.toLowerCase().trim();
    if (ADMIN_EMAILS.includes(normalized) || (currentEmail && currentEmail === normalized)) {
      showToast('No es posible eliminar una cuenta maestra o la sesión actual.');
      return;
    }
    const next = getUsersAccessSettings().filter((u) => u.id !== userId);
    setConfirmDeleteUserId(null);
    setIsUserInviteModalOpen(false);
    setSelectedUserForEdit(null);
    if (lastCreatedInvite?.id === userId) {
      setLastCreatedInvite(null);
    }
    await persistUsers(next, `Usuario ${target.nombre} eliminado de la lista de accesos.`);
  };

  const handleSaveFundacion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await persistFundacionSettings(fundacionSettings)) showToast('Membrete, datos de la Fundación y logo oficial guardados con éxito.');
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = async (uploadEvent) => {
        const result = uploadEvent.target?.result as string;
        if (result) {
          const updated = { ...fundacionSettings, logoUrl: result };
          if (await persistFundacionSettings(updated)) {
            setFundacionSettings(updated);
            showToast('Logo oficial de la fundación educativa subido y actualizado correctamente.');
          }
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // =========================================================================
  // Handlers for Tab 1: Colegios
  // =========================================================================
  const handleSaveSchool = async (school: SchoolRecord) => {
    const exists = schools.some((s) => s.id === school.id);
    let updated: SchoolRecord[];
    try {
      await saveSchool(school);
      updated = exists ? schools.map((s) => (s.id === school.id ? school : s)) : [...schools, school];
      setSchools(updated);
      saveSchoolsSettings(updated);
      showToast(exists ? `Ficha del colegio "${school.nombre}" actualizada con éxito.` : `Nuevo centro "${school.nombre}" añadido al directorio.`);
    } catch (e) {
      console.error(e);
      showToast('No se pudo guardar el colegio en Supabase.');
    }
  };

  const handleDeleteSchool = async (schoolId: string) => {
    const updated = schools.filter((s) => s.id !== schoolId);
    try {
      await deleteSchool(schoolId);
      setSchools(updated);
      saveSchoolsSettings(updated);
    } catch (e) {
      console.error(e);
      showToast('No se pudo eliminar el colegio de Supabase.');
      return;
    }
    showToast('Centro educativo eliminado del directorio maestro.');
  };

  const handleClearAllSchoolsContent = async () => {
    if (
      window.confirm(
        '¿Deseas vaciar el contenido de las fichas de todos los colegios? Se borrarán direcciones, teléfonos, tutores de RRHH, etapas y enlaces de todas las fichas, dejándolas en blanco para introducir la nueva información.'
      )
    ) {
      const cleared = schools.map((s) => ({
        ...s,
        direccion: '',
        telefono: '',
        tutorRrhhNombre: '',
        tutorRrhhEmail: '',
        etapasImpartidas: [],
        driveFolderUrl: '',
        totalDocentes: 0
      }));
      try {
        await Promise.all(cleared.map((school) => saveSchool(school)));
        setSchools(cleared);
        saveSchoolsSettings(cleared);
      } catch (error) {
        console.error(error);
        showToast('No se pudieron guardar los cambios en Supabase.');
        return;
      }
      showToast('Se ha vaciado el contenido de las fichas de todos los colegios.');
    }
  };

  const handleApplySchoolsFromExcel = async (updatedSchools: SchoolRecord[]) => {
    try {
      await Promise.all(updatedSchools.map((school) => saveSchool(school)));
      setSchools(updatedSchools);
      saveSchoolsSettings(updatedSchools);
    } catch (error) {
      console.error(error);
      showToast('No se pudo sincronizar el Excel con Supabase.');
      return;
    }
    showToast(`Se han sincronizado ${updatedSchools.length} fichas de colegios desde Excel con éxito.`);
  };

  const handleExportSchoolsToExcel = () => {
    try {
      const exportData = schools.map((s) => ({
        'Código': s.codigo,
        'Nombre Colegio': s.nombre,
        'Ciudad': s.ciudad,
        'Provincia': s.provincia,
        'Comunidad Autónoma': s.comunidadAutonoma,
        'Zona': s.zona,
        'Dirección': s.direccion || '',
        'Teléfono': s.telefono || '',
        'Tutor RRHH': s.tutorRrhhNombre || '',
        'Email Tutor RRHH': s.tutorRrhhEmail || '',
        'Etapas': (s.etapasImpartidas || []).join(', '),
        'Total Docentes': s.totalDocentes || 0,
        'Carpeta Drive': s.driveFolderUrl || ''
      }));

      const worksheet = XLSX.utils.json_to_sheet(exportData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Colegios');
      XLSX.writeFile(workbook, `Colegios_Consolacion_${new Date().toISOString().slice(0, 10)}.xlsx`);
      showToast('Archivo Excel descargado con éxito.');
    } catch (err: any) {
      showToast('Error al exportar a Excel: ' + (err.message || 'error desconocido'));
    }
  };

  React.useEffect(() => {
    const handleSchoolsChanged = () => {
      setSchools(getSchoolsSettings());
    };
    window.addEventListener('schools_settings_changed', handleSchoolsChanged);
    return () => {
      window.removeEventListener('schools_settings_changed', handleSchoolsChanged);
    };
  }, []);

  const handleRestoreOfficialSchools = async () => {
    const restored = INITIAL_SCHOOLS;
    try {
      await Promise.all(restored.map((school) => saveSchool(school)));
      setSchools(restored);
      saveSchoolsSettings(restored);
    } catch (error) {
      console.error(error);
      showToast('No se pudo restaurar el directorio desde Supabase.');
      return;
    }
    showToast('Directorio restaurado con los datos oficiales completos (17 colegios y 1 Sede).');
  };

  const filteredSchools = (Array.isArray(schools) ? schools : []).filter((s) => {
    if (!s) return false;
    const query = (schoolSearch || '').trim().toLowerCase();
    const sNombre = (s.nombre || '').toLowerCase();
    const sCiudad = (s.ciudad || '').toLowerCase();
    const sCodigo = (s.codigo || '').toLowerCase();

    const matchesSearch =
      query === '' ||
      sNombre.includes(query) ||
      sCiudad.includes(query) ||
      sCodigo.includes(query);

    const matchesZone = selectedZoneFilter === 'ALL' || s.zona === selectedZoneFilter;
    return matchesSearch && matchesZone;
  });

  // =========================================================================
  // Handlers for Tab 2: Tablas y Desplegables
  // =========================================================================
  const [dropdownCategoryLabels, setDropdownCategoryLabels] = useState<Record<string, string>>(() =>
    getDropdownCategoryLabels()
  );
  const [dropdownPendingSync, setDropdownPendingSync] = useState<boolean>(() =>
    getDropdownsSyncMeta().pendingSync
  );
  const [editingCategoryKey, setEditingCategoryKey] = useState<string | null>(null);
  const [editingCategoryLabel, setEditingCategoryLabel] = useState<string>('');

  const persistDropdowns = async (
    nextData: Record<string, DropdownItem[]>,
    nextLabels: Record<string, string> = getDropdownCategoryLabels(),
    successToast?: string
  ) => {
    const supabaseActive = isSupabaseConfigured();
    const savedBundle = saveDropdownsSettings(nextData, nextLabels, {
      pendingSync: supabaseActive,
      hasLocalEdits: true,
    });
    setDropdownsData(savedBundle.data);
    setDropdownCategoryLabels(savedBundle.labels);
    setDropdownPendingSync(supabaseActive);

    if (supabaseActive) {
      try {
        await saveDropdownsSettingsRemote(savedBundle);
        markDropdownsSynced(savedBundle.updatedAt);
        setDropdownPendingSync(false);
      } catch (err) {
        console.error('[Supabase] Error guardando Tablas Maestras:', err);
        showToast('Guardado en este dispositivo, pero falló la sincronización con Supabase. Puedes reintentar.');
        return;
      }
    }
    if (successToast) showToast(successToast);
  };

  const handleRetrySyncDropdowns = async () => {
    const currentData = getDropdownsSettings();
    const currentLabels = getDropdownCategoryLabels();
    await persistDropdowns(
      currentData,
      currentLabels,
      'Tablas Maestras sincronizadas con Supabase correctamente.'
    );
  };

  const handleStartEditCategoryLabel = (key: string) => {
    setEditingCategoryKey(key);
    setEditingCategoryLabel(getDropdownCategoryLabels()[key] || '');
  };

  const handleSaveCategoryLabel = async (key: string) => {
    if (!editingCategoryLabel.trim()) return;
    const trimmed = editingCategoryLabel.trim();
    const currentData = getDropdownsSettings();
    const nextLabels = {
      ...getDropdownCategoryLabels(),
      [key]: trimmed,
    };
    setEditingCategoryKey(null);
    await persistDropdowns(
      currentData,
      nextLabels,
      `Nombre de la lista actualizado y guardado: "${trimmed}"`
    );
  };

  const handleCancelEditCategoryLabel = () => {
    setEditingCategoryKey(null);
    setEditingCategoryLabel('');
  };

  const currentDropdownItems = (dropdownsData[selectedDropdownCategory] || []).slice().sort((a, b) => {
    if (selectedDropdownCategory === 'etapas') {
      const isA_Aula03 = a.name.toLowerCase().includes('aula infantil') || a.id === 'et-8';
      const isB_Aula03 = b.name.toLowerCase().includes('aula infantil') || b.id === 'et-8';
      if (isA_Aula03) return -1;
      if (isB_Aula03) return 1;
    }
    return (a.order || 0) - (b.order || 0);
  });

  const filteredDropdownItems = currentDropdownItems.filter((item) => {
    return dropdownSearch === '' || item.name.toLowerCase().includes(dropdownSearch.toLowerCase());
  });

  const handleToggleItemActive = async (itemId: string) => {
    const currentData = getDropdownsSettings();
    const currentLabels = getDropdownCategoryLabels();
    const updated = (currentData[selectedDropdownCategory] || []).map((it) =>
      it.id === itemId ? { ...it, active: !it.active } : it
    );
    const nextData = {
      ...currentData,
      [selectedDropdownCategory]: updated,
    };
    await persistDropdowns(nextData, currentLabels, 'Estado de la opción guardado.');
  };

  const handleSaveDropdownItem = async (item: DropdownItem) => {
    const categoryKey = item.category || selectedDropdownCategory;
    const currentData = getDropdownsSettings();
    const currentLabels = getDropdownCategoryLabels();
    const rawList = currentData[categoryKey] || [];
    const exists = rawList.some((it) => it.id === item.id);
    const updated = exists
      ? rawList.map((it) => (it.id === item.id ? item : it))
      : [...rawList, item];

    if (!exists && dropdownSearch.trim() !== '' && !item.name.toLowerCase().includes(dropdownSearch.toLowerCase())) {
      setDropdownSearch('');
    }

    const nextData = {
      ...currentData,
      [categoryKey]: updated,
    };

    await persistDropdowns(
      nextData,
      currentLabels,
      exists
        ? `Opción "${item.name}" actualizada y guardada.`
        : `Nuevo valor "${item.name}" guardado en la lista.`
    );
  };

  const handleDeleteDropdownItem = async (itemId: string) => {
    const currentData = getDropdownsSettings();
    const currentLabels = getDropdownCategoryLabels();
    const rawList = currentData[selectedDropdownCategory] || [];
    const updated = rawList.filter((it) => it.id !== itemId);
    const nextData = {
      ...currentData,
      [selectedDropdownCategory]: updated,
    };
    await persistDropdowns(nextData, currentLabels, 'Opción eliminada y lista guardada.');
  };

  const handleSyncExaminadoresFromSources = async () => {
    const supabaseActive = isSupabaseConfigured();
    const { added, bundle } = syncResponsablesIntoExaminadores({
      schools,
      users,
      includeUsers: false,
      pendingSync: supabaseActive,
    });
    if (added === 0) {
      showToast('Todos los responsables (1 por colegio) ya están incluidos en la tabla.');
      return;
    }
    setDropdownsData(bundle.data);
    setDropdownCategoryLabels(bundle.labels);
    setDropdownPendingSync(supabaseActive);
    if (supabaseActive) {
      try {
        await saveDropdownsSettingsRemote(bundle);
        markDropdownsSynced(bundle.updatedAt);
        setDropdownPendingSync(false);
      } catch (err) {
        console.error('[Supabase] Error guardando Examinadores sincronizados:', err);
        showToast(`Se incorporaron ${added} responsables localmente, pero falló la sincronización con Supabase.`);
        return;
      }
    }
    showToast(`Se han añadido ${added} responsables (1 por colegio) desde Colegios y Centros.`);
  };

  // =========================================================================
  // Handlers for Tab 3: Taxonomías y Colores
  // =========================================================================
  const availableColorPalettes = [
    { name: 'Rosa Pastel', hex: '#ec4899', bg: 'bg-pink-100', text: 'text-pink-900', border: 'border-pink-300' },
    { name: 'Rosa Fresa', hex: '#f43f5e', bg: 'bg-rose-100', text: 'text-rose-900', border: 'border-rose-300' },
    { name: 'Esmeralda', hex: '#10b981', bg: 'bg-emerald-100', text: 'text-emerald-900', border: 'border-emerald-300' },
    { name: 'Azul Océano', hex: '#0284c7', bg: 'bg-sky-100', text: 'text-sky-950', border: 'border-sky-300' },
    { name: 'Azul Real', hex: '#2563eb', bg: 'bg-blue-100', text: 'text-blue-900', border: 'border-blue-300' },
    { name: 'Índigo', hex: '#6366f1', bg: 'bg-indigo-100', text: 'text-indigo-900', border: 'border-indigo-300' },
    { name: 'Púrpura Real', hex: '#9333ea', bg: 'bg-purple-100', text: 'text-purple-900', border: 'border-purple-300' },
    { name: 'Teal / Verde Azulado', hex: '#0d9488', bg: 'bg-teal-100', text: 'text-teal-900', border: 'border-teal-300' },
    { name: 'Ámbar Cálido', hex: '#f59e0b', bg: 'bg-amber-100', text: 'text-amber-900', border: 'border-amber-300' },
    { name: 'Naranja Quemado', hex: '#ea580c', bg: 'bg-orange-100', text: 'text-orange-950', border: 'border-orange-300' },
    { name: 'Gris Neutro', hex: '#64748b', bg: 'bg-neutral-200', text: 'text-neutral-800', border: 'border-neutral-300' }
  ];

  const [editingTaxId, setEditingTaxId] = useState<string | null>(null);
  const [editingTaxName, setEditingTaxName] = useState<string>('');
  const [newTaxType, setNewTaxType] = useState<'etapa' | 'estado' | 'examinador'>('examinador');
  const [newTaxName, setNewTaxName] = useState<string>('');
  const [newTaxColor, setNewTaxColor] = useState<string>('#0284c7');
  const [isAddTaxModalOpen, setIsAddTaxModalOpen] = useState(false);

  const persistTaxonomies = async (nextTaxonomies: TaxonomyColorSetting[], successToast?: string) => {
    const supabaseActive = isSupabaseConfigured();
    const saved = saveTaxonomiesSettings(nextTaxonomies, {
      pendingSync: supabaseActive,
      hasLocalEdits: true,
    });
    setTaxonomyColors(saved.items);
    if (supabaseActive) {
      try {
        await saveTaxonomiesSettingsRemote(saved.items, saved.updatedAt);
        markTaxonomiesSynced(saved.updatedAt);
      } catch (err) {
        console.error('[Supabase] Error guardando taxonomías:', err);
        showToast('Taxonomía guardada en este dispositivo, pero falló la sincronización con Supabase.');
        return;
      }
    }
    if (successToast) showToast(successToast);
  };

  const handleStartEditTaxonomyName = (tax: TaxonomyColorSetting) => {
    setEditingTaxId(tax.id);
    setEditingTaxName(tax.name);
  };

  const handleSaveTaxonomyName = async (taxId: string) => {
    if (!editingTaxName.trim()) return;
    const trimmed = editingTaxName.trim();
    const next = getTaxonomiesSettings().map((t) => (t.id === taxId ? { ...t, name: trimmed } : t));
    setEditingTaxId(null);
    setEditingTaxName('');
    await persistTaxonomies(next, `Nombre de la taxonomía guardado: "${trimmed}"`);
  };

  const handleCancelEditTaxonomyName = () => {
    setEditingTaxId(null);
    setEditingTaxName('');
  };

  const handleAddCustomTaxonomy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaxName.trim()) return;
    const selectedPalette = availableColorPalettes.find((p) => p.hex === newTaxColor) || availableColorPalettes[3];
    const newTax: TaxonomyColorSetting = {
      id: `tax-custom-${Date.now()}`,
      name: newTaxName.trim(),
      type: newTaxType,
      hex: selectedPalette.hex,
      bgClass: selectedPalette.bg,
      textClass: selectedPalette.text,
      borderClass: selectedPalette.border
    };
    const next = [...getTaxonomiesSettings(), newTax];
    setNewTaxName('');
    setIsAddTaxModalOpen(false);
    await persistTaxonomies(next, `Nueva taxonomía "${newTax.name}" guardada con éxito.`);
  };

  const handleDeleteTaxonomy = async (taxId: string) => {
    const next = getTaxonomiesSettings().filter((t) => t.id !== taxId);
    await persistTaxonomies(next, 'Taxonomía eliminada y guardada.');
  };

  const handleUpdateTaxonomyColor = async (taxId: string, palette: typeof availableColorPalettes[0]) => {
    const next = getTaxonomiesSettings().map((t) =>
      t.id === taxId
        ? {
            ...t,
            hex: palette.hex,
            bgClass: palette.bg,
            textClass: palette.text,
            borderClass: palette.border
          }
        : t
    );
    await persistTaxonomies(next, 'Color guardado para la taxonomía.');
  };

  // Sync state badge helper for Integración Google tab
  const handleRunSimulation = () => {
    setActiveTab('integracion');
    showToast('Usa "Conectar Google Forms y Drive" o "Sincronizar Todo Ahora" para importar respuestas reales a Supabase.');
  };

  const duplicateGroupsCount = React.useMemo(
    () =>
      detectDuplicateClusters(candidates, candidateDetailedMap, vacancies, archivedCandidates).clusters.length,
    [candidates, candidateDetailedMap, vacancies, archivedCandidates]
  );

  const moduleGroups: { title: string; subtitle: string; items: ModuleDef[] }[] = [
    {
      title: 'Catálogos y Estructura',
      subtitle: 'Centros, listas desplegables y etiquetas',
      items: [
        {
          id: 'colegios',
          label: 'Colegios y Sede',
          desc: '17 colegios y la Sede',
          icon: Building,
          badge: `${schools.filter((s) => s.zona !== 'Sede').length} + ${schools.filter((s) => s.zona === 'Sede').length}`,
          color: 'blue'
        },
        {
          id: 'desplegables',
          label: 'Tablas Maestras',
          desc: '8 listas del sistema',
          icon: ListFilter,
          badge: '8 listas',
          color: 'emerald'
        },
        {
          id: 'taxonomias',
          label: 'Taxonomías y Colores',
          desc: 'Etapas y tribunal',
          icon: Sliders,
          badge: 'Editable',
          color: 'purple'
        }
      ]
    },
    {
      title: 'Datos y Nube',
      subtitle: 'Google Forms, importación y respaldo',
      items: [
        {
          id: 'integracion',
          label: 'Google Forms / Drive',
          desc: 'Captación automática',
          icon: Cloud,
          badge: googleSettings.syncEstado,
          color: 'sky'
        },
        {
          id: 'importador',
          label: 'Importador CSV',
          desc: 'Carga hasta 5.000 filas',
          icon: FileSpreadsheet,
          badge: 'Masivo',
          color: 'indigo'
        },
        {
          id: 'duplicados',
          label: 'Detectar Duplicados',
          desc: 'Fusionar fichas repetidas',
          icon: GitMerge,
          badge: duplicateGroupsCount > 0 ? `${duplicateGroupsCount} grupos` : 'Limpio',
          color: 'amber'
        },
        {
          id: 'backup',
          label: 'Copias de Seguridad',
          desc: 'Exportar y restaurar',
          icon: Database,
          badge: 'JSON / ZIP',
          color: 'amber'
        }
      ]
    },
    {
      title: 'Acceso y Apariencia',
      subtitle: 'Identidad, usuarios y entorno visual',
      items: [
        {
          id: 'usuarios',
          label: 'Fundación y Roles',
          desc: 'Membrete, logo y acceso',
          icon: Users,
          badge: `${ADMIN_EMAILS.length + users.length}`,
          color: 'teal'
        },
        {
          id: 'rgpd',
          label: 'Auditoría RGPD',
          desc: 'Plazos de 1 año (Currículums)',
          icon: ShieldAlert,
          badge: 'Legal',
          color: 'amber'
        },
        {
          id: 'temas',
          label: 'Color y Ambiente',
          desc: 'Paleta visual del panel',
          icon: Palette,
          badge: 'Temas',
          color: 'rose'
        }
      ]
    }
  ];

  const totalDocentes = schools.reduce((acc, s) => acc + (s.totalDocentes || 0), 0);
  const colegiosCount = schools.filter((s) => s.zona !== 'Sede').length;
  const sedeCount = schools.filter((s) => s.zona === 'Sede').length;

  return (
    <div className="space-y-6 pb-12">
      {/* CABECERA PRINCIPAL Y NAVEGACIÓN POR MÓDULOS */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-neutral-200 shadow-2xs space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-neutral-900 text-white flex items-center justify-center shrink-0">
              <Settings className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-neutral-950 tracking-tight">
                Ajustes y Configuración
              </h2>
              <p className="text-sm text-neutral-600 mt-0.5">
                Organiza los colegios, la Sede, listas maestras, colores, integraciones y copias de seguridad desde un único lugar.
              </p>
            </div>
          </div>

          {/* Resumen rápido y acceso a PostgreSQL */}
          <div className="flex items-center gap-2.5 flex-wrap shrink-0">
            <div className="px-3.5 py-2 rounded-xl bg-blue-50 border border-blue-200 text-center">
              <span className="font-bold text-base text-blue-950 block tabular-nums leading-tight">
                {sedeCount > 0 ? `${colegiosCount} + ${sedeCount}` : colegiosCount}
              </span>
              <span className="text-xs font-medium text-blue-700">
                {sedeCount > 0 ? 'Colegios y Sede' : 'Colegios'}
              </span>
            </div>
            <div className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-center">
              <span className="font-bold text-base text-emerald-950 block tabular-nums leading-tight">{totalDocentes}</span>
              <span className="text-xs font-medium text-emerald-700">Docentes</span>
            </div>

            <div
              className={`px-3.5 py-2 rounded-xl border text-left flex items-center gap-2.5 whitespace-nowrap shrink-0 ${
                isSupabaseConfigured()
                  ? 'bg-emerald-50 border-emerald-300 hover:bg-emerald-100 text-emerald-950'
                  : 'bg-amber-50 border-amber-300 hover:bg-amber-100 text-amber-950'
              }`}
              title="La conexión se configura en las variables de entorno del despliegue"
            >
              <Database className={`w-4 h-4 shrink-0 ${isSupabaseConfigured() ? 'text-emerald-700' : 'text-amber-700'}`} />
              <div>
                <span className="text-xs font-semibold block leading-tight">
                  {isSupabaseConfigured() ? 'Supabase configurado' : 'Configurar en Vercel'}
                </span>
                <span className={`text-xs ${isSupabaseConfigured() ? 'text-emerald-700' : 'text-amber-700'}`}>
                  Base de datos SQL
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Navegación Modular Organizada en 3 Bloques Temáticos con Colores */}
        <div className="pt-4 border-t border-neutral-100 grid grid-cols-1 lg:grid-cols-3 gap-4">
          {moduleGroups.map((group) => (
            <div
              key={group.title}
              className="rounded-xl bg-neutral-50/70 border border-neutral-200/80 p-3 space-y-2.5"
            >
              <div className="px-1">
                <h3 className="text-xs font-semibold text-neutral-800">{group.title}</h3>
                <p className="text-xs text-neutral-500">{group.subtitle}</p>
              </div>
              <div className="space-y-2">
                {group.items.map((tab) => {
                  const Icon = tab.icon;
                  const isSelected = activeTab === tab.id;
                  const palette = MODULE_COLOR_STYLES[tab.color];
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`w-full flex items-center justify-between gap-3 p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        isSelected
                          ? palette.activeCard
                          : `bg-white border-neutral-200 text-neutral-800 ${palette.hoverBorder}`
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                            isSelected ? palette.activeIcon : palette.inactiveIcon
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <span className="block text-xs sm:text-sm font-semibold truncate">
                            {tab.label}
                          </span>
                          <span className="block text-xs text-neutral-500 truncate">
                            {tab.desc}
                          </span>
                        </div>
                      </div>
                      <span
                        className={`text-xs font-semibold px-2 py-0.5 rounded-md whitespace-nowrap shrink-0 tabular-nums ${
                          isSelected
                            ? palette.activeBadge
                            : 'bg-neutral-100 text-neutral-600 border border-neutral-200'
                        }`}
                      >
                        {tab.badge}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* =========================================================================
          MÓDULO 1: COLEGIOS Y CENTROS (DIRECTORIO MAESTRO)
         ========================================================================= */}
      {activeTab === 'colegios' && (
        <div className="space-y-4">
          {/* Cabecera del Módulo + Filtro por Zona */}
          <div className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-neutral-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center shrink-0">
                  <Building className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-neutral-950">
                    Directorio de Colegios y Claustro Docente
                  </h3>
                  <p className="text-xs sm:text-sm text-neutral-500">
                    Organización por zonas oficiales y censo de profesorado de la Fundación.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
                <span className="px-3 py-1.5 rounded-lg bg-blue-50 border border-blue-200 text-xs font-semibold text-blue-900 tabular-nums">
                  {colegiosCount} colegios
                </span>
                {sedeCount > 0 && (
                  <span className="px-3 py-1.5 rounded-lg bg-indigo-50 border border-indigo-200 text-xs font-semibold text-indigo-900 tabular-nums">
                    {sedeCount} Sede
                  </span>
                )}
                <span className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900 tabular-nums">
                  {totalDocentes} docentes
                </span>
              </div>
            </div>

            {/* Zonas Consolación */}
            <div>
              <span className="text-xs font-medium text-neutral-600 block mb-2">
                Filtrar por zona territorial
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedZoneFilter('ALL')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    selectedZoneFilter === 'ALL'
                      ? 'bg-blue-600 text-white'
                      : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200 border border-neutral-200'
                  }`}
                >
                  Todas ({schools.length})
                </button>
                {COLEGIOS_ZONAS.map((z) => {
                  const count = schools.filter((s) => s.zona === z.id).length;
                  const isSelected = selectedZoneFilter === z.id;
                  return (
                    <button
                      key={z.id}
                      type="button"
                      onClick={() => setSelectedZoneFilter(z.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                        isSelected
                          ? 'bg-blue-600 text-white'
                          : `${z.badgeClass} hover:opacity-90 border`
                      }`}
                      title={z.incluye}
                    >
                      <span>{z.nombre}</span>
                      <span className={`text-xs font-mono px-1.5 rounded tabular-nums ${isSelected ? 'bg-white/20 text-white' : 'bg-white/80'}`}>
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Barra de Búsqueda, Vista y Acciones */}
          <div className="bg-white p-4 rounded-2xl border border-neutral-200 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 flex-1 flex-wrap sm:flex-nowrap">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Buscar por código, nombre o municipio..."
                  value={schoolSearch}
                  onChange={(e) => setSchoolSearch(e.target.value)}
                  className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm rounded-xl border border-neutral-200 bg-neutral-50/70 focus:outline-none focus:border-blue-600 text-neutral-900"
                />
                {schoolSearch && (
                  <button
                    type="button"
                    onClick={() => setSchoolSearch('')}
                    className="absolute right-2.5 top-2.5 text-neutral-400 hover:text-neutral-700 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <select
                value={selectedZoneFilter}
                onChange={(e) => setSelectedZoneFilter(e.target.value)}
                className="px-3 py-2 text-xs sm:text-sm font-medium rounded-xl border border-neutral-200 bg-white text-neutral-900 cursor-pointer focus:outline-none focus:border-blue-600"
              >
                <option value="ALL">Todas las Zonas ({schools.length})</option>
                {COLEGIOS_ZONAS.map((z) => {
                  const count = schools.filter((s) => s.zona === z.id).length;
                  return (
                    <option key={z.id} value={z.id}>
                      {z.descripcion} ({count})
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center bg-neutral-100 p-1 rounded-xl border border-neutral-200">
                <button
                  type="button"
                  onClick={() => setSchoolViewMode('grid')}
                  className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                    schoolViewMode === 'grid' ? 'bg-white shadow-2xs text-blue-700' : 'text-neutral-500'
                  }`}
                  title="Vista en tarjetas"
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setSchoolViewMode('table')}
                  className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                    schoolViewMode === 'table' ? 'bg-white shadow-2xs text-blue-700' : 'text-neutral-500'
                  }`}
                  title="Vista en tabla"
                >
                  <Table className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setIsExcelModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Importar Excel</span>
              </button>

              <button
                type="button"
                onClick={handleExportSchoolsToExcel}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-neutral-50 text-neutral-700 border border-neutral-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Download className="w-4 h-4 text-neutral-600" />
                <span>Exportar</span>
              </button>

              <button
                type="button"
                onClick={handleRestoreOfficialSchools}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-4 h-4 text-blue-600" />
                <span>Restaurar Oficiales</span>
              </button>

              <button
                type="button"
                onClick={handleClearAllSchoolsContent}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-4 h-4 text-amber-700" />
                <span>Vaciar Fichas</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedSchoolForEdit(null);
                  setIsSchoolModalOpen(true);
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Nuevo Colegio</span>
              </button>
            </div>
          </div>

          {/* Lista o Tarjetas de Colegios */}
          {filteredSchools.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-neutral-300 p-12 text-center space-y-3">
              <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto border border-amber-200">
                <Building className="w-6 h-6" />
              </div>
              <h4 className="text-base font-bold text-neutral-900">
                No se encontraron colegios en el directorio
              </h4>
              <p className="text-xs sm:text-sm text-neutral-500 max-w-md mx-auto">
                {schoolSearch || selectedZoneFilter !== 'ALL'
                  ? 'No hay centros educativos que coincidan con la búsqueda o zona aplicada.'
                  : 'Actualmente no hay fichas visibles en el directorio.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                {(schoolSearch || selectedZoneFilter !== 'ALL') && (
                  <button
                    type="button"
                    onClick={() => {
                      setSchoolSearch('');
                      setSelectedZoneFilter('ALL');
                    }}
                    className="px-4 py-2 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-800 font-semibold text-xs transition-colors cursor-pointer"
                  >
                    Limpiar filtros
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleRestoreOfficialSchools}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Restaurar datos oficiales (17 colegios + Sede)</span>
                </button>
              </div>
            </div>
          ) : schoolViewMode === 'grid' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredSchools.map((school) => (
                <div
                  key={school.id}
                  className="bg-white rounded-2xl border border-neutral-200 p-5 shadow-2xs hover:border-blue-400 transition-all flex flex-col justify-between group"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-xs px-2.5 py-1 rounded-lg bg-blue-50 text-blue-900 border border-blue-200 tabular-nums">
                          {school.codigo}
                        </span>
                        <span className="text-xs font-semibold px-2 py-0.5 rounded-lg bg-neutral-100 text-neutral-700 border border-neutral-200">
                          {school.zona}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedSchoolForEdit(school);
                          setIsSchoolModalOpen(true);
                        }}
                        className="p-1.5 text-neutral-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                        title="Editar ficha del colegio"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div>
                      <h4 className="font-bold text-base text-neutral-950 group-hover:text-blue-600 transition-colors">
                        {school.nombre}
                      </h4>
                      <p className="text-xs text-neutral-500 mt-0.5 flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                        <span>{school.ciudad} ({school.provincia})</span>
                      </p>
                    </div>

                    <div className="text-xs text-neutral-600 space-y-1 pt-2 border-t border-neutral-100 min-h-[54px]">
                      {school.telefono ? (
                        <p className="flex items-center gap-1.5 truncate">
                          <Phone className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                          <span className="tabular-nums">{school.telefono}</span>
                        </p>
                      ) : (
                        <p className="flex items-center gap-1.5 text-neutral-400 italic">
                          <Phone className="w-3.5 h-3.5 text-neutral-300 shrink-0" />
                          <span>Sin teléfono</span>
                        </p>
                      )}
                      {school.tutorRrhhEmail ? (
                        <p className="flex items-center gap-1.5 truncate">
                          <Mail className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                          <span className="truncate">{school.tutorRrhhEmail}</span>
                        </p>
                      ) : (
                        <p className="flex items-center gap-1.5 text-neutral-400 italic">
                          <Mail className="w-3.5 h-3.5 text-neutral-300 shrink-0" />
                          <span>Sin email</span>
                        </p>
                      )}
                      {school.tutorRrhhNombre ? (
                        <p className="text-xs text-neutral-500 truncate">
                          Tutor RRHH: <strong className="text-neutral-800">{school.tutorRrhhNombre}</strong>
                        </p>
                      ) : (
                        <p className="text-xs text-neutral-400 italic">Sin tutor RRHH asignado</p>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-1 pt-1 min-h-[22px]">
                      {school.etapasImpartidas && school.etapasImpartidas.length > 0 ? (
                        school.etapasImpartidas.map((et) => (
                          <span
                            key={et}
                            className="text-xs font-medium px-2 py-0.5 rounded-md bg-blue-50 text-blue-900 border border-blue-200"
                          >
                            {et}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-neutral-400 italic">Etapas por definir</span>
                      )}
                    </div>
                  </div>

                  <div className="pt-3 mt-3 border-t border-neutral-100 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5 font-medium text-neutral-800 bg-blue-50/70 px-2.5 py-1 rounded-lg border border-blue-200 tabular-nums">
                      <Users className="w-3.5 h-3.5 text-blue-700" />
                      <span>Docentes: <strong className="text-blue-950 font-mono">{school.totalDocentes || 0}</strong></span>
                    </div>

                    {school.driveFolderUrl && (
                      <a
                        href={school.driveFolderUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-1 text-xs font-medium text-amber-800 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200 hover:bg-amber-100 transition-colors"
                        title="Abrir carpeta en Google Drive"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                        <span>Drive</span>
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-neutral-200 shadow-2xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="text-xs font-semibold text-neutral-600 bg-neutral-50 border-b border-neutral-200">
                      <th className="py-3.5 pl-5 w-16">Cód</th>
                      <th className="py-3.5">Nombre del Centro</th>
                      <th className="py-3.5">Municipio / Provincia</th>
                      <th className="py-3.5">Zona</th>
                      <th className="py-3.5 text-center">Docentes</th>
                      <th className="py-3.5">Tutor RRHH</th>
                      <th className="py-3.5">Etapas</th>
                      <th className="py-3.5">Drive</th>
                      <th className="py-3.5 text-right pr-5">Editar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {filteredSchools.map((s) => {
                      const zonaConfig = COLEGIOS_ZONAS.find((z) => z.id === s.zona);
                      return (
                        <tr key={s.id} className="hover:bg-neutral-50/80 transition-colors">
                          <td className="py-3.5 pl-5 font-mono font-semibold text-blue-900 tabular-nums">
                            {s.codigo}
                          </td>
                          <td className="py-3.5 font-semibold text-neutral-950">
                            {s.nombre}
                          </td>
                          <td className="py-3.5 text-neutral-700">
                            {s.ciudad} ({s.provincia})
                          </td>
                          <td className="py-3.5">
                            <span
                              className={`text-xs font-semibold px-2 py-0.5 rounded-lg border ${
                                zonaConfig?.badgeClass || 'bg-neutral-100 text-neutral-700 border-neutral-200'
                              }`}
                              title={zonaConfig?.incluye}
                            >
                              {s.zona}
                            </span>
                          </td>
                          <td className="py-3.5 text-center tabular-nums">
                            <span className="font-mono font-semibold text-xs px-2.5 py-0.5 rounded-lg bg-blue-50 text-blue-900 border border-blue-200">
                              {s.totalDocentes || 0}
                            </span>
                          </td>
                          <td className="py-3.5">
                            {s.tutorRrhhNombre ? (
                              <>
                                <span className="block font-medium text-xs text-neutral-900">{s.tutorRrhhNombre}</span>
                                <span className="text-xs text-neutral-500 font-mono">{s.tutorRrhhEmail}</span>
                              </>
                            ) : (
                              <span className="text-neutral-400 italic text-xs">Sin asignar</span>
                            )}
                          </td>
                          <td className="py-3.5">
                            <div className="flex gap-1 flex-wrap">
                              {s.etapasImpartidas && s.etapasImpartidas.length > 0 ? (
                                s.etapasImpartidas.map((e) => (
                                  <span key={e} className="text-xs font-medium px-1.5 py-0.5 rounded bg-blue-50 text-blue-900 border border-blue-200">
                                    {e}
                                  </span>
                                ))
                              ) : (
                                <span className="text-neutral-400 italic text-xs">—</span>
                              )}
                            </div>
                          </td>
                          <td className="py-3.5">
                            {s.driveFolderUrl ? (
                              <a
                                href={s.driveFolderUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="text-amber-600 hover:text-amber-800 p-1 inline-block"
                                title="Abrir Google Drive"
                              >
                                <FolderOpen className="w-4 h-4" />
                              </a>
                            ) : (
                              <span className="text-neutral-300">—</span>
                            )}
                          </td>
                          <td className="py-3.5 text-right pr-5">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedSchoolForEdit(s);
                                setIsSchoolModalOpen(true);
                              }}
                              className="p-1.5 text-neutral-600 hover:text-blue-600 rounded-lg hover:bg-blue-50 cursor-pointer"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =========================================================================
          MÓDULO 2: TABLAS MAESTRAS Y DESPLEGABLES
         ========================================================================= */}
      {activeTab === 'desplegables' && (
        <div className="space-y-4">
          <div className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-neutral-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                  <ListFilter className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-neutral-950">
                    Tablas Maestras del Sistema ({Object.keys(dropdownCategoryLabels).length} listas)
                  </h3>
                  <p className="text-xs sm:text-sm text-neutral-500">
                    Elige una lista para añadir valores, cambiar nombres o activar y ocultar opciones en los formularios.
                  </p>
                </div>
              </div>
              {dropdownPendingSync && isSupabaseConfigured() && (
                <button
                  type="button"
                  onClick={handleRetrySyncDropdowns}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-semibold cursor-pointer shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Pendiente sincronizar · Reintentar</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {Object.entries(dropdownCategoryLabels).map(([key, label]) => {
                const isSelected = selectedDropdownCategory === key;
                const count = (dropdownsData[key] || []).length;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setSelectedDropdownCategory(key);
                      setEditingCategoryKey(null);
                    }}
                    className={`flex items-center justify-between p-3 rounded-xl text-left transition-colors cursor-pointer border ${
                      isSelected
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                        : 'bg-neutral-50/70 hover:bg-white text-neutral-800 border-neutral-200 hover:border-emerald-300'
                    }`}
                  >
                    <span className="text-xs font-semibold truncate mr-2">{label}</span>
                    <span
                      className={`text-xs font-semibold px-2 py-0.5 rounded-md shrink-0 tabular-nums ${
                        isSelected
                          ? 'bg-white/20 text-white'
                          : 'bg-white text-neutral-700 border border-neutral-200'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Barra de Lista Activa */}
            <div className="pt-3.5 border-t border-neutral-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {editingCategoryKey === selectedDropdownCategory ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={editingCategoryLabel}
                      onChange={(e) => setEditingCategoryLabel(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSaveCategoryLabel(selectedDropdownCategory);
                        if (e.key === 'Escape') handleCancelEditCategoryLabel();
                      }}
                      autoFocus
                      className="px-3 py-1.5 text-sm font-semibold rounded-xl border border-emerald-500 bg-white text-neutral-900 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveCategoryLabel(selectedDropdownCategory)}
                      className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                      title="Guardar nombre"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleCancelEditCategoryLabel}
                      className="p-1.5 rounded-lg bg-neutral-200 hover:bg-neutral-300 text-neutral-700 cursor-pointer"
                      title="Cancelar"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <h4 className="text-base font-bold text-neutral-950">
                      {dropdownCategoryLabels[selectedDropdownCategory]}
                    </h4>
                    <button
                      type="button"
                      onClick={() => handleStartEditCategoryLabel(selectedDropdownCategory)}
                      className="p-1.5 text-neutral-400 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                      title="Editar nombre de esta lista"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2.5 flex-wrap">
                {selectedDropdownCategory === 'examinadores' && (
                  <button
                    type="button"
                    onClick={() => void handleSyncExaminadoresFromSources()}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    title="Añadir 1 responsable por colegio desde la ficha de Colegios y Centros sin duplicados"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Importar 1 por colegio</span>
                  </button>
                )}

                <div className="relative">
                  <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="Filtrar valores..."
                    value={dropdownSearch}
                    onChange={(e) => setDropdownSearch(e.target.value)}
                    className="pl-9 pr-3 py-2 text-xs sm:text-sm rounded-xl border border-neutral-200 bg-neutral-50/70 focus:outline-none focus:border-emerald-600 w-48 sm:w-60"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedDropdownItemForEdit(null);
                    setIsDropdownItemModalOpen(true);
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>Añadir Valor</span>
                </button>
              </div>
            </div>

            {selectedDropdownCategory === 'examinadores' && (
              <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80 text-xs text-emerald-950 flex flex-wrap items-center justify-between gap-2">
                <span>
                  Esta lista es exactamente la que aparece en <strong>Responsable de Selección</strong> al crear o editar vacantes. Puedes <strong>cambiar</strong>, <strong>ocultar</strong> o <strong>eliminar</strong> cualquier nombre aquí.
                </span>
                <span className="font-semibold text-emerald-800 tabular-nums">
                  {currentDropdownItems.filter((i) => i.active).length} activos / {currentDropdownItems.length} totales
                </span>
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-neutral-200 shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="text-xs font-semibold text-neutral-600 bg-neutral-50 border-b border-neutral-200">
                    <th className="py-3.5 pl-5 w-16">Orden</th>
                    <th className="py-3.5">Opción / Valor</th>
                    <th className="py-3.5">Categoría Técnica</th>
                    <th className="py-3.5">
                      {selectedDropdownCategory === 'examinadores' ? 'Cargo / Centro / Notas' : 'Etapas Asignadas'}
                    </th>
                    <th className="py-3.5 text-center">Estado</th>
                    <th className="py-3.5 text-right pr-5">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {filteredDropdownItems.map((item) => (
                    <tr key={item.id} className="hover:bg-neutral-50/80 transition-colors">
                      <td className="py-3 pl-5 font-mono font-semibold text-neutral-500 tabular-nums">
                        #{item.order}
                      </td>
                      <td className="py-3 font-semibold text-neutral-950">
                        {item.name}
                      </td>
                      <td className="py-3 font-mono text-xs text-neutral-500">
                        {item.category}
                      </td>
                      <td className="py-3 text-xs text-neutral-600 max-w-[260px]">
                        {(item.category === 'asignaturas' || item.category === 'pasSubcategorias') &&
                        item.etapasIds &&
                        item.etapasIds.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {item.etapasIds.map((stageId) => {
                              const stage = (dropdownsData['etapas'] || []).find((it) => it.id === stageId);
                              return stage ? (
                                <span key={stage.id} className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-800 border border-blue-200 text-xs font-medium">
                                  {stage.name.split('(')[0].trim()}
                                </span>
                              ) : null;
                            })}
                          </div>
                        ) : item.category === 'asignaturas' || item.category === 'pasSubcategorias' ? (
                          <span className="text-neutral-400 italic">Sin etapa</span>
                        ) : item.notes ? (
                          <span className="text-neutral-700 font-medium">{item.notes}</span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleToggleItemActive(item.id)}
                          className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                            item.active
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : 'bg-neutral-100 text-neutral-600 border border-neutral-200'
                          }`}
                        >
                          <span className={`w-2 h-2 rounded-full ${item.active ? 'bg-emerald-600' : 'bg-neutral-400'}`} />
                          <span>{item.active ? 'Activo' : 'Oculto'}</span>
                        </button>
                      </td>
                      <td className="py-3 text-right pr-5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedDropdownItemForEdit(item);
                              setIsDropdownItemModalOpen(true);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-neutral-700 hover:text-blue-700 bg-neutral-100 hover:bg-blue-50 border border-neutral-200 hover:border-blue-200 rounded-lg cursor-pointer transition-colors"
                            title="Cambiar / editar valor"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                            <span>Cambiar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteDropdownItem(item.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:text-rose-900 bg-rose-50/70 hover:bg-rose-100 border border-rose-200 rounded-lg cursor-pointer transition-colors"
                            title="Eliminar valor"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Eliminar</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MÓDULO 3: TAXONOMÍAS Y PALETA DE COLORES
         ========================================================================= */}
      {activeTab === 'taxonomias' && (
        <div className="space-y-4">
          <div className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-purple-50 border border-purple-200 text-purple-700 flex items-center justify-center shrink-0">
                <Sliders className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-bold text-neutral-950">
                  Taxonomías, Colores y Tribunal Evaluador
                </h3>
                <p className="text-xs sm:text-sm text-neutral-500">
                  Personaliza nombres y colores de etapas educativas, miembros del tribunal y fases del proceso.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setNewTaxType('examinador');
                setNewTaxName('');
                setNewTaxColor('#0284c7');
                setIsAddTaxModalOpen(true);
              }}
              className="flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Nueva Taxonomía / Examinador</span>
            </button>
          </div>

          {/* 1. Etapas Educativas */}
          <div className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-2xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-pink-50 border border-pink-200 text-pink-700 flex items-center justify-center">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm sm:text-base font-bold text-neutral-950">
                    1. Etapas Educativas
                  </h4>
                  <p className="text-xs text-neutral-500">
                    Haz clic en el lápiz para renombrar o elige una muestra de color.
                  </p>
                </div>
              </div>
              <span className="text-xs font-semibold text-neutral-500 tabular-nums">
                {taxonomyColors.filter((t) => t.type === 'etapa').length} etapas
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {taxonomyColors
                .filter((t) => t.type === 'etapa')
                .slice()
                .sort((a, b) => {
                  const isA = a.name.toLowerCase().includes('aula infantil') || a.id === 'tax-aula03';
                  const isB = b.name.toLowerCase().includes('aula infantil') || b.id === 'tax-aula03';
                  if (isA) return -1;
                  if (isB) return 1;
                  return 0;
                })
                .map((tax) => {
                  const isEditing = editingTaxId === tax.id;
                  return (
                    <div
                      key={tax.id}
                      className="p-4 rounded-xl border border-neutral-200 bg-neutral-50/60 hover:border-blue-300 transition-colors space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        {isEditing ? (
                          <div className="flex items-center gap-1.5 flex-1">
                            <input
                              type="text"
                              value={editingTaxName}
                              onChange={(e) => setEditingTaxName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSaveTaxonomyName(tax.id);
                                if (e.key === 'Escape') handleCancelEditTaxonomyName();
                              }}
                              autoFocus
                              className="w-full px-2.5 py-1 text-xs font-semibold rounded-lg border border-blue-500 bg-white text-neutral-900 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveTaxonomyName(tax.id)}
                              className="p-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={handleCancelEditTaxonomyName}
                              className="p-1 rounded-lg bg-neutral-200 hover:bg-neutral-300 text-neutral-700 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 flex-1 min-w-0">
                            <span className="font-semibold text-xs sm:text-sm text-neutral-900 truncate" title={tax.name}>
                              {tax.name}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleStartEditTaxonomyName(tax)}
                              className="p-1 text-neutral-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer shrink-0"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}

                        <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-lg border shrink-0 ${tax.bgClass} ${tax.textClass} ${tax.borderClass}`}>
                          Muestra
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap">
                        {availableColorPalettes.map((pal, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => handleUpdateTaxonomyColor(tax.id, pal)}
                            className={`w-5 h-5 rounded-full border-2 transition-transform hover:scale-125 cursor-pointer ${
                              tax.hex === pal.hex
                                ? 'border-neutral-900 ring-2 ring-blue-500 scale-110'
                                : 'border-white'
                            }`}
                            style={{ backgroundColor: pal.hex }}
                            title={pal.name}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>

          {/* 2. Examinadores y Tribunal Evaluador */}
          <div className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-2xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-sky-50 border border-sky-200 text-sky-700 flex items-center justify-center">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm sm:text-base font-bold text-neutral-950">
                    2. Examinadores y Tribunal Evaluador
                  </h4>
                  <p className="text-xs text-neutral-500">
                    Etiquetas para asignar evaluadores en entrevistas y pruebas.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <span className="text-xs font-semibold text-neutral-500 tabular-nums">
                  {taxonomyColors.filter((t) => t.type === 'examinador').length} miembros
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setNewTaxType('examinador');
                    setNewTaxName('');
                    setNewTaxColor('#0284c7');
                    setIsAddTaxModalOpen(true);
                  }}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Añadir</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {taxonomyColors
                .filter((t) => t.type === 'examinador')
                .map((tax) => {
                  const isEditing = editingTaxId === tax.id;
                  return (
                    <div
                      key={tax.id}
                      className="p-4 rounded-xl border border-neutral-200 bg-neutral-50/60 hover:border-sky-300 transition-colors space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        {isEditing ? (
                          <div className="flex items-center gap-1.5 flex-1">
                            <input
                              type="text"
                              value={editingTaxName}
                              onChange={(e) => setEditingTaxName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSaveTaxonomyName(tax.id);
                                if (e.key === 'Escape') handleCancelEditTaxonomyName();
                              }}
                              autoFocus
                              className="w-full px-2.5 py-1 text-xs font-semibold rounded-lg border border-sky-500 bg-white text-neutral-900 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveTaxonomyName(tax.id)}
                              className="p-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={handleCancelEditTaxonomyName}
                              className="p-1 rounded-lg bg-neutral-200 hover:bg-neutral-300 text-neutral-700 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 flex-1 min-w-0">
                            <span className="font-semibold text-xs sm:text-sm text-neutral-900 truncate" title={tax.name}>
                              {tax.name}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleStartEditTaxonomyName(tax)}
                              className="p-1 text-neutral-400 hover:text-sky-600 hover:bg-sky-50 rounded-lg transition-colors cursor-pointer shrink-0"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}

                        <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-lg border shrink-0 ${tax.bgClass} ${tax.textClass} ${tax.borderClass}`}>
                          {tax.name.length > 15 ? tax.name.slice(0, 14) + '...' : tax.name}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {availableColorPalettes.map((pal, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => handleUpdateTaxonomyColor(tax.id, pal)}
                              className={`w-5 h-5 rounded-full border-2 transition-transform hover:scale-125 cursor-pointer ${
                                tax.hex === pal.hex
                                  ? 'border-neutral-900 ring-2 ring-sky-500 scale-110'
                                  : 'border-white'
                              }`}
                              style={{ backgroundColor: pal.hex }}
                              title={pal.name}
                            />
                          ))}
                        </div>

                        {taxonomyColors.filter((t) => t.type === 'examinador').length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleDeleteTaxonomy(tax.id)}
                            className="p-1 text-neutral-400 hover:text-rose-600 rounded-lg transition-colors cursor-pointer shrink-0"
                            title="Eliminar examinador"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>

          {/* 3. Estados del Proceso */}
          <div className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-2xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-purple-50 border border-purple-200 text-purple-700 flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm sm:text-base font-bold text-neutral-950">
                    3. Estados del Proceso de Selección
                  </h4>
                  <p className="text-xs text-neutral-500">
                    Fases activas del candidato (En Proceso, Entrevista, Apto, Contratado, Descartado).
                  </p>
                </div>
              </div>
              <span className="text-xs font-semibold text-neutral-500 tabular-nums">
                {taxonomyColors.filter((t) => t.type === 'estado').length} fases
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {taxonomyColors
                .filter((t) => t.type === 'estado')
                .map((tax) => {
                  const isEditing = editingTaxId === tax.id;
                  return (
                    <div
                      key={tax.id}
                      className="p-4 rounded-xl border border-neutral-200 bg-neutral-50/60 hover:border-purple-300 transition-colors space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        {isEditing ? (
                          <div className="flex items-center gap-1.5 flex-1">
                            <input
                              type="text"
                              value={editingTaxName}
                              onChange={(e) => setEditingTaxName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSaveTaxonomyName(tax.id);
                                if (e.key === 'Escape') handleCancelEditTaxonomyName();
                              }}
                              autoFocus
                              className="w-full px-2.5 py-1 text-xs font-semibold rounded-lg border border-purple-500 bg-white text-neutral-900 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveTaxonomyName(tax.id)}
                              className="p-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={handleCancelEditTaxonomyName}
                              className="p-1 rounded-lg bg-neutral-200 hover:bg-neutral-300 text-neutral-700 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 flex-1 min-w-0">
                            <span className="font-semibold text-xs sm:text-sm text-neutral-900 truncate" title={tax.name}>
                              {tax.name}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleStartEditTaxonomyName(tax)}
                              className="p-1 text-neutral-400 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition-colors cursor-pointer shrink-0"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}

                        <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-lg border shrink-0 ${tax.bgClass} ${tax.textClass} ${tax.borderClass}`}>
                          {tax.name.split('/')[0].trim()}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap">
                        {availableColorPalettes.map((pal, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => handleUpdateTaxonomyColor(tax.id, pal)}
                            className={`w-5 h-5 rounded-full border-2 transition-transform hover:scale-125 cursor-pointer ${
                              tax.hex === pal.hex
                                ? 'border-neutral-900 ring-2 ring-purple-500 scale-110'
                                : 'border-white'
                            }`}
                            style={{ backgroundColor: pal.hex }}
                            title={pal.name}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MÓDULO 4: INTEGRACIÓN GOOGLE FORMS & SUPABASE EN TIEMPO REAL
         ========================================================================= */}
      {activeTab === 'integracion' && (
        <GoogleFormsIntegrationTab
          googleSettings={googleSettings}
          setGoogleSettings={setGoogleSettings}
          candidates={candidates}
          candidateDetailedMap={candidateDetailedMap}
          onCandidateUpdated={onCandidateUpdated}
          showToast={showToast}
          onOpenPreview={() => setIsGoogleFormPreviewOpen(true)}
        />
      )}

      {/* =========================================================================
          MÓDULO 5: IMPORTADOR MASIVO CSV
         ========================================================================= */}
      {activeTab === 'importador' && (
        <CsvImporterTab
          theme={theme}
          showToast={showToast}
          existingCandidates={candidates}
          detailedMap={candidateDetailedMap}
          archivedCandidates={archivedCandidates}
        />
      )}

      {/* =========================================================================
          MÓDULO 5B: DETECTAR Y FUSIONAR CANDIDATOS DUPLICADOS
         ========================================================================= */}
      {activeTab === 'duplicados' && (
        <DuplicateCandidatesPanel
          theme={theme}
          candidates={candidates}
          detailedMap={candidateDetailedMap}
          vacancies={vacancies}
          archivedCandidates={archivedCandidates}
          onMergeCluster={
            onMergeDuplicateCluster ||
            (async () => {
              showToast('Fusión no disponible sin conexión de estado principal.');
            })
          }
          onMergeBatch={onMergeDuplicateBatch}
          onRefreshScan={onRefreshCandidatesScan}
          onOpenCandidateProfile={onOpenCandidateProfile}
          showToast={showToast}
        />
      )}

      {/* =========================================================================
          MÓDULO 6: FUNDACIÓN, LOGO Y USUARIOS (RBAC)
         ========================================================================= */}
      {activeTab === 'usuarios' && (
        <div className="space-y-4">
          {/* Datos y Logo Oficial */}
          <div className="bg-white p-5 sm:p-6 rounded-2xl border border-neutral-200 shadow-2xs space-y-5">
            <div className="flex items-center gap-3 pb-3.5 border-b border-neutral-100">
              <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200 text-teal-700 flex items-center justify-center shrink-0">
                <Building className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-bold text-neutral-950">
                  Membrete y Logotipo de la Fundación Educativa
                </h3>
                <p className="text-xs sm:text-sm text-neutral-500">
                  Aparece en la cabecera de todos los informes y dossiers PDF generados por la plataforma.
                </p>
              </div>
            </div>

            <form onSubmit={handleSaveFundacion} className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Nombre de la Fundación *</label>
                  <input
                    type="text"
                    required
                    value={fundacionSettings.nombreFundacion}
                    onChange={(e) => setFundacionSettings({ ...fundacionSettings, nombreFundacion: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-neutral-200 focus:outline-none focus:border-teal-600 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Subtítulo / Lema *</label>
                  <input
                    type="text"
                    required
                    value={fundacionSettings.subtituloFundacion}
                    onChange={(e) => setFundacionSettings({ ...fundacionSettings, subtituloFundacion: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-neutral-200 focus:outline-none focus:border-teal-600 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1.5">CIF *</label>
                  <input
                    type="text"
                    required
                    value={fundacionSettings.cif}
                    onChange={(e) => setFundacionSettings({ ...fundacionSettings, cif: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm font-mono rounded-xl border border-neutral-200 focus:outline-none focus:border-teal-600 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Dirección Sede Central *</label>
                  <input
                    type="text"
                    required
                    value={fundacionSettings.direccionSede}
                    onChange={(e) => setFundacionSettings({ ...fundacionSettings, direccionSede: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-neutral-200 focus:outline-none focus:border-teal-600 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Teléfono *</label>
                  <input
                    type="text"
                    required
                    value={fundacionSettings.telefono}
                    onChange={(e) => setFundacionSettings({ ...fundacionSettings, telefono: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm font-mono rounded-xl border border-neutral-200 focus:outline-none focus:border-teal-600 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Correo Electrónico *</label>
                  <input
                    type="email"
                    required
                    value={fundacionSettings.email}
                    onChange={(e) => setFundacionSettings({ ...fundacionSettings, email: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-neutral-200 focus:outline-none focus:border-teal-600 bg-white"
                  />
                </div>
              </div>

              <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-16 h-16 rounded-xl bg-white border border-neutral-200 flex items-center justify-center p-2 shrink-0 overflow-hidden">
                    <img
                      src={fundacionSettings.logoUrl || DEFAULT_SYSTEM_LOGO_URL}
                      alt="Logo Fundación"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div>
                    <h5 className="font-bold text-sm text-neutral-950">Logotipo Oficial</h5>
                    <p className="text-xs text-neutral-600 mt-0.5">
                      Visible en el menú principal y en los documentos impresos.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  <button
                    type="button"
                    onClick={async () => {
                      const updated = { ...fundacionSettings, logoUrl: DEFAULT_SYSTEM_LOGO_URL };
                      if (await persistFundacionSettings(updated)) {
                        setFundacionSettings(updated);
                        showToast('Logotipo oficial del sistema restaurado correctamente.');
                      }
                    }}
                    className="px-3 py-2 rounded-xl bg-white border border-neutral-200 hover:bg-neutral-100 text-neutral-700 text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Logo Original</span>
                  </button>
                  <label className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
                    <Upload className="w-4 h-4" />
                    <span>Subir Nuevo Logo</span>
                    <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
                  </label>
                </div>
              </div>

              <div className="flex justify-end pt-2 border-t border-neutral-100">
                <button
                  type="submit"
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-semibold cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>Guardar Datos de la Fundación</span>
                </button>
              </div>
            </form>
          </div>

          {/* Usuarios y Roles RBAC */}
          <div className="bg-white rounded-2xl border border-neutral-200 shadow-2xs overflow-hidden">
            <div className="p-5 border-b border-neutral-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-neutral-950">
                  Usuarios y Permisos de Acceso
                </h3>
                <p className="text-xs sm:text-sm text-neutral-500">
                  Control de roles (RBAC), invitaciones personales y asignación de centros educativos.
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedUserForEdit(null);
                    setUserModalMode('add');
                    setIsUserInviteModalOpen(true);
                  }}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-xs"
                >
                  <Plus className="w-4 h-4" />
                  <span>Añadir Usuario</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedUserForEdit(null);
                    setUserModalMode('invite');
                    setIsUserInviteModalOpen(true);
                  }}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-xs"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Invitar Usuario</span>
                </button>
              </div>
            </div>

            {/* Banner de última invitación creada */}
            {lastCreatedInvite && (
              <div className="mx-5 mt-4 p-4 rounded-xl bg-teal-50 border border-teal-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <CheckCircle className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs sm:text-sm font-bold text-teal-950">
                      Invitación lista para {lastCreatedInvite.nombre} ({lastCreatedInvite.email})
                    </p>
                    <p className="text-xs text-teal-800 mt-0.5">
                      Rol: <strong>{lastCreatedInvite.rol}</strong> · Centros: <strong>{lastCreatedInvite.centrosAsignados}</strong>.
                      Copia el enlace o abre Gmail Web para enviárselo.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleCopyInviteLink(lastCreatedInvite)}
                    className="px-3 py-1.5 rounded-lg bg-white border border-teal-300 hover:bg-teal-100/60 text-teal-900 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copiar enlace</span>
                  </button>
                  <a
                    href={buildGmailComposeHref(lastCreatedInvite)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Gmail Web</span>
                  </a>
                  <a
                    href={buildInviteMailtoHref(lastCreatedInvite)}
                    className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>Correo</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => setLastCreatedInvite(null)}
                    className="p-1.5 text-teal-700 hover:text-teal-950 hover:bg-teal-100 rounded-lg cursor-pointer"
                    aria-label="Cerrar aviso"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Administradores raíz permanentes */}
            <div className="px-5 py-3.5 bg-neutral-50/80 border-b border-neutral-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-neutral-700 flex-wrap">
                <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0" />
                <span className="font-semibold text-neutral-900">Administradores maestros permanentes:</span>
                {ADMIN_EMAILS.map((adm) => (
                  <span
                    key={adm}
                    className="px-2 py-0.5 rounded-md bg-white border border-neutral-200 font-mono text-[11px] text-neutral-800"
                  >
                    {adm}
                  </span>
                ))}
              </div>
              <span className="text-[11px] text-neutral-500 whitespace-nowrap">
                {users.length} {users.length === 1 ? 'usuario registrado' : 'usuarios registrados'}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="text-xs font-semibold text-neutral-600 bg-neutral-50 border-b border-neutral-200">
                    <th className="py-3.5 pl-5">Usuario / Correo</th>
                    <th className="py-3.5">Rol</th>
                    <th className="py-3.5">Centros Asignados</th>
                    <th className="py-3.5">Último Acceso</th>
                    <th className="py-3.5 text-center">Estado / Invitación</th>
                    <th className="py-3.5 text-right pr-5">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {users.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-neutral-500">
                        <Users className="w-10 h-10 text-neutral-300 mx-auto mb-2.5" />
                        <p className="font-semibold text-sm text-neutral-900">Sin usuarios adicionales dados de alta</p>
                        <p className="text-xs text-neutral-500 mt-1 max-w-md mx-auto">
                          Pulsa <strong className="text-neutral-800">Añadir Usuario</strong> para dar acceso directo o <strong className="text-neutral-800">Invitar Usuario</strong> para generar un enlace personal.
                        </p>
                      </td>
                    </tr>
                  ) : (
                    users.map((usr) => {
                      const roleDef = USER_ROLE_DEFINITIONS.find((d) => d.rol === usr.rol);
                      const isAccepted = usr.invitationStatus === 'aceptada';
                      const isConfirmingDel = confirmDeleteUserId === usr.id;
                      return (
                        <tr key={usr.id} className="hover:bg-neutral-50/80 transition-colors">
                          <td className="py-3.5 pl-5">
                            <div className="flex items-center gap-3">
                              <div className={`w-8 h-8 rounded-full font-semibold text-xs flex items-center justify-center shrink-0 ${
                                usr.activo ? 'bg-teal-600 text-white' : 'bg-neutral-300 text-neutral-700'
                              }`}>
                                {usr.nombre.split(' ').map((n) => n[0]).filter(Boolean).slice(0, 2).join('').toUpperCase()}
                              </div>
                              <div className="min-w-0">
                                <span className="font-semibold text-sm text-neutral-950 block truncate">{usr.nombre}</span>
                                <span className="text-xs text-neutral-500 font-mono block truncate">{usr.email}</span>
                                {usr.notas && (
                                  <span className="text-[11px] text-neutral-400 block truncate mt-0.5">{usr.notas}</span>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5">
                            <span className={`px-2.5 py-0.5 rounded-lg text-xs font-semibold border whitespace-nowrap ${
                              roleDef?.badgeClass || 'bg-teal-50 text-teal-900 border-teal-200'
                            }`}>
                              {usr.rol}
                            </span>
                          </td>
                          <td className="py-3.5 text-xs font-medium text-neutral-800 max-w-xs">
                            {usr.centrosAsignados}
                          </td>
                          <td className="py-3.5 font-mono text-xs text-neutral-500 tabular-nums whitespace-nowrap">
                            {usr.ultimoAcceso}
                          </td>
                          <td className="py-3.5 text-center">
                            <button
                              type="button"
                              onClick={() => void handleToggleUserActive(usr)}
                              title={usr.activo ? 'Pulsa para desactivar acceso' : 'Pulsa para reactivar acceso'}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                                !usr.activo
                                  ? 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100'
                                  : isAccepted
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                                  : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                              }`}
                            >
                              <span className={`w-2 h-2 rounded-full ${
                                !usr.activo ? 'bg-rose-500' : isAccepted ? 'bg-emerald-500' : 'bg-amber-500'
                              }`} />
                              <span>
                                {!usr.activo ? 'Desactivado' : isAccepted ? 'Activo' : 'Invitación pendiente'}
                              </span>
                            </button>
                          </td>
                          <td className="py-3.5 text-right pr-5">
                            {isConfirmingDel ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteUser(usr.id)}
                                  className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer"
                                >
                                  Eliminar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteUserId(null)}
                                  className="px-2 py-1 rounded-lg border border-neutral-200 text-neutral-600 hover:bg-neutral-100 text-[11px] font-medium cursor-pointer"
                                >
                                  No
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => void handleCopyInviteLink(usr)}
                                  title="Copiar enlace de invitación"
                                  className="p-1.5 text-neutral-500 hover:text-teal-700 hover:bg-teal-50 rounded-lg cursor-pointer"
                                >
                                  <Copy className="w-4 h-4" />
                                </button>
                                <a
                                  href={buildGmailComposeHref(usr)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="Enviar invitación por Gmail Web"
                                  className="p-1.5 text-neutral-500 hover:text-blue-700 hover:bg-blue-50 rounded-lg"
                                >
                                  <Send className="w-4 h-4" />
                                </a>
                                <a
                                  href={buildInviteMailtoHref(usr)}
                                  title="Abrir en aplicación de correo"
                                  className="p-1.5 text-neutral-500 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg"
                                >
                                  <Mail className="w-4 h-4" />
                                </a>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedUserForEdit(usr);
                                    setUserModalMode('invite');
                                    setIsUserInviteModalOpen(true);
                                  }}
                                  title="Editar rol y permisos"
                                  className="p-1.5 text-neutral-500 hover:text-teal-700 hover:bg-teal-50 rounded-lg cursor-pointer"
                                >
                                  <Edit2 className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteUserId(usr.id)}
                                  title="Eliminar usuario"
                                  className="p-1.5 text-neutral-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MÓDULO RGPD AUDIT
         ========================================================================= */}
      {activeTab === 'rgpd' && (
        <RgpdAuditTab
          candidates={candidates}
          candidateDetailedMap={candidateDetailedMap}
          archivedCandidates={archivedCandidates}
          onCandidatesArchived={(newRecs, idsRem) => {
            if (onRefreshCandidatesScan) void onRefreshCandidatesScan();
          }}
          showToast={showToast}
          theme={theme}
        />
      )}

      {/* =========================================================================
          MÓDULO 7: COLOR Y AMBIENTE
         ========================================================================= */}
      {activeTab === 'temas' && (
        <ThemeSettingsTab
          currentTheme={theme}
          onSelectTheme={onSelectTheme || (() => {})}
          showToast={showToast}
        />
      )}

      {/* =========================================================================
          MÓDULO 8: COPIAS DE SEGURIDAD (BACKUP)
         ========================================================================= */}
      {activeTab === 'backup' && (
        <BackupRestoreTab
          theme={theme}
          showToast={showToast}
        />
      )}

      {/* Modales */}
      <SchoolDetailModal
        isOpen={isSchoolModalOpen}
        onClose={() => setIsSchoolModalOpen(false)}
        onSave={handleSaveSchool}
        onDelete={handleDeleteSchool}
        schoolToEdit={selectedSchoolForEdit}
        theme={theme}
      />

      <ExcelImportSchoolsModal
        isOpen={isExcelModalOpen}
        onClose={() => setIsExcelModalOpen(false)}
        currentSchools={schools}
        onApplySchools={handleApplySchoolsFromExcel}
      />

      <AddDropdownItemModal
        isOpen={isDropdownItemModalOpen}
        onClose={() => setIsDropdownItemModalOpen(false)}
        onSave={handleSaveDropdownItem}
        itemToEdit={selectedDropdownItemForEdit}
        activeCategoryKey={selectedDropdownCategory}
        categoryLabel={dropdownCategoryLabels[selectedDropdownCategory] || 'Desplegable'}
        theme={theme}
        availableStages={(dropdownsData['etapas'] || []).map((item) => ({ id: item.id, name: item.name }))}
        defaultOrder={
          currentDropdownItems.length > 0
            ? Math.max(...currentDropdownItems.map((i) => Number(i.order) || 0)) + 1
            : 1
        }
      />

      <GoogleFormPreviewModal
        isOpen={isGoogleFormPreviewOpen}
        onClose={() => setIsGoogleFormPreviewOpen(false)}
        settings={googleSettings}
        theme={theme}
        onSimulateIngestion={handleRunSimulation}
      />

      <UserInviteModal
        isOpen={isUserInviteModalOpen}
        mode={userModalMode}
        onClose={() => {
          setIsUserInviteModalOpen(false);
          setSelectedUserForEdit(null);
        }}
        onSave={handleSaveUser}
        onDelete={handleDeleteUser}
        userToEdit={selectedUserForEdit}
        schools={schools}
        existingUsers={users}
        currentAdminEmail={currentAuthUser?.email}
        onCopyText={copyTextSafely}
        buildInviteUrl={buildInviteUrl}
        buildInviteMessageText={buildInviteMessageText}
        buildGmailComposeHref={buildGmailComposeHref}
        buildMailtoHref={buildInviteMailtoHref}
      />

      {/* Modal Crear Nueva Taxonomía / Examinador */}
      {isAddTaxModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-950/50 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-neutral-200 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-purple-50 border border-purple-200 text-purple-700 flex items-center justify-center">
                  <Sliders className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-neutral-950">
                    Añadir Nueva Taxonomía o Examinador
                  </h3>
                  <p className="text-xs text-neutral-500">
                    Crea una etiqueta oficial con nombre y color identificativo.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAddTaxModalOpen(false)}
                className="p-2 text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 rounded-xl transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddCustomTaxonomy} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                  Tipo de clasificación
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'etapa', label: 'Etapa Educativa' },
                      { id: 'examinador', label: 'Examinador' },
                      { id: 'estado', label: 'Estado' }
                    ] as const
                  ).map((tp) => (
                    <button
                      key={tp.id}
                      type="button"
                      onClick={() => setNewTaxType(tp.id)}
                      className={`p-2.5 rounded-xl border text-xs font-semibold text-center transition-colors cursor-pointer ${
                        newTaxType === tp.id
                          ? 'bg-purple-600 border-purple-600 text-white'
                          : 'bg-neutral-50 border-neutral-200 text-neutral-700 hover:bg-white'
                      }`}
                    >
                      {tp.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                  Nombre de la taxonomía o examinador *
                </label>
                <input
                  type="text"
                  required
                  placeholder={
                    newTaxType === 'examinador'
                      ? 'Ej. Dra. Carmen Soler (Tribunal Infantil)'
                      : newTaxType === 'etapa'
                      ? 'Ej. Educación Especial / Aula Enclave'
                      : 'Ej. Preseleccionado para Segunda Fase'
                  }
                  value={newTaxName}
                  onChange={(e) => setNewTaxName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-neutral-200 focus:outline-none focus:border-purple-600 bg-neutral-50 text-neutral-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                  Color identificativo
                </label>
                <div className="flex items-center gap-2 flex-wrap p-3 rounded-xl bg-neutral-50 border border-neutral-200">
                  {availableColorPalettes.map((pal, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setNewTaxColor(pal.hex)}
                      className={`w-6 h-6 rounded-full border-2 transition-transform hover:scale-110 cursor-pointer ${
                        newTaxColor === pal.hex
                          ? 'border-neutral-900 ring-2 ring-purple-500 scale-110'
                          : 'border-white'
                      }`}
                      style={{ backgroundColor: pal.hex }}
                      title={pal.name}
                    />
                  ))}
                </div>
              </div>

              {newTaxName.trim() && (
                <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 flex items-center justify-between">
                  <span className="text-xs font-medium text-neutral-600">Vista previa:</span>
                  {(() => {
                    const sel = availableColorPalettes.find((p) => p.hex === newTaxColor) || availableColorPalettes[0];
                    return (
                      <span className={`text-xs font-semibold px-3 py-1 rounded-lg border ${sel.bg} ${sel.text} ${sel.border}`}>
                        {newTaxName.trim()}
                      </span>
                    );
                  })()}
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-neutral-100">
                <button
                  type="button"
                  onClick={() => setIsAddTaxModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-neutral-200 text-neutral-700 hover:bg-neutral-100 text-xs sm:text-sm font-medium transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!newTaxName.trim()}
                  className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 disabled:bg-neutral-300 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                >
                  Guardar Taxonomía
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Toast Feedback */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-[90] bg-neutral-900 text-white text-xs sm:text-sm font-semibold px-5 py-3.5 rounded-2xl shadow-xl border border-neutral-700 animate-in fade-in slide-in-from-bottom-2 duration-200 flex items-center gap-3">
          <Sparkles className="w-5 h-5 text-amber-400" />
          <span>{toastMessage}</span>
        </div>
      )}

    </div>
  );
};
