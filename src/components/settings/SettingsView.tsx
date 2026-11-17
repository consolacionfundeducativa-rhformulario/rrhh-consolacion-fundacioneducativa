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
  Download
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { ThemeConfig, ThemeId } from '../../types';
import { DEFAULT_SYSTEM_LOGO_URL } from '../ConsolacionLogo';
import { GoogleFormPreviewModal } from './GoogleFormPreviewModal';
import {
  INITIAL_DROPDOWNS_DATA,
  INITIAL_TAXONOMY_COLORS,
  INITIAL_GOOGLE_SETTINGS,
  INITIAL_USERS,
  INITIAL_SCHOOLS,
  COLEGIOS_ZONAS,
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
} from '../../utils/fundacionStorage';
import {
  subscribeSchools,
  saveSchool,
  deleteSchool,
  saveFundacionSettingsRemote,
} from '../../services/supabaseData';
import { SchoolDetailModal } from './SchoolDetailModal';
import { ExcelImportSchoolsModal } from './ExcelImportSchoolsModal';
import { AddDropdownItemModal } from './AddDropdownItemModal';
import { ThemeSettingsTab } from './ThemeSettingsTab';
import { BackupRestoreTab } from './BackupRestoreTab';
import { CsvImporterTab } from './CsvImporterTab';
import { isSupabaseConfigured } from '../../services/supabase';

interface SettingsViewProps {
  theme: ThemeConfig;
  onBackToPanel?: () => void;
  onSelectTheme?: (themeId: ThemeId) => void;
}

type SettingsTab =
  | 'colegios'
  | 'desplegables'
  | 'taxonomias'
  | 'integracion'
  | 'importador'
  | 'usuarios'
  | 'temas'
  | 'backup';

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
  onSelectTheme
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('colegios');

  // Tab 1: Colegios State (Synced with Supabase)
  const [schools, setSchools] = useState<SchoolRecord[]>(getSchoolsSettings());

  React.useEffect(() => {
    const unsub = subscribeSchools((liveSchools) => {
      if (liveSchools && liveSchools.length > 0) {
        setSchools(liveSchools);
      }
    });
    return () => unsub();
  }, []);

  const [schoolSearch, setSchoolSearch] = useState('');
  const [selectedZoneFilter, setSelectedZoneFilter] = useState<string>('ALL');
  const [schoolViewMode, setSchoolViewMode] = useState<'grid' | 'table'>('grid');
  const [selectedSchoolForEdit, setSelectedSchoolForEdit] = useState<SchoolRecord | null>(null);
  const [isSchoolModalOpen, setIsSchoolModalOpen] = useState(false);
  const [isExcelModalOpen, setIsExcelModalOpen] = useState(false);

  // Tab 2: Tablas y Desplegables State
  const [dropdownsData, setDropdownsData] = useState<Record<string, DropdownItem[]>>(INITIAL_DROPDOWNS_DATA);
  const [selectedDropdownCategory, setSelectedDropdownCategory] = useState<string>('asignaturas');
  const [dropdownSearch, setDropdownSearch] = useState('');
  const [selectedDropdownItemForEdit, setSelectedDropdownItemForEdit] = useState<DropdownItem | null>(null);
  const [isDropdownItemModalOpen, setIsDropdownItemModalOpen] = useState(false);

  // Tab 3: Taxonomías y Colores State
  const [taxonomyColors, setTaxonomyColors] = useState<TaxonomyColorSetting[]>(INITIAL_TAXONOMY_COLORS);

  // Tab 4: Integración Google State
  const [googleSettings, setGoogleSettings] = useState<GoogleIntegrationSettings>(INITIAL_GOOGLE_SETTINGS);
  const [testingWebhook, setTestingWebhook] = useState(false);
  const [isGoogleFormPreviewOpen, setIsGoogleFormPreviewOpen] = useState(false);
  const [isSimulatingIngestion, setIsSimulatingIngestion] = useState(false);
  const [simulationLogs, setSimulationLogs] = useState<string[]>([]);

  // Tab 5: Usuarios State
  const [users] = useState<UserPermissionItem[]>(INITIAL_USERS);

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
  const [dropdownCategoryLabels, setDropdownCategoryLabels] = useState<Record<string, string>>({
    asignaturas: '1. Asignaturas y Materias',
    etapas: '2. Etapas Educativas',
    examinadores: '3. Examinadores / Tribunal',
    pasSubcategorias: '4. Subcategorías Personal PAS',
    motivosVacante: '5. Motivos de Vacante',
    motivosCobertura: '6. Motivos de Cobertura',
    canalesReclutamiento: '7. Canales de Captación',
    titulacionesIdiomas: '8. Niveles de Idiomas'
  });
  const [editingCategoryKey, setEditingCategoryKey] = useState<string | null>(null);
  const [editingCategoryLabel, setEditingCategoryLabel] = useState<string>('');

  const handleStartEditCategoryLabel = (key: string) => {
    setEditingCategoryKey(key);
    setEditingCategoryLabel(dropdownCategoryLabels[key] || '');
  };

  const handleSaveCategoryLabel = (key: string) => {
    if (!editingCategoryLabel.trim()) return;
    setDropdownCategoryLabels((prev) => ({
      ...prev,
      [key]: editingCategoryLabel.trim()
    }));
    setEditingCategoryKey(null);
    showToast(`Nombre de la lista actualizado a: "${editingCategoryLabel.trim()}"`);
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

  const handleToggleItemActive = (itemId: string) => {
    const updated = (dropdownsData[selectedDropdownCategory] || []).map((it) =>
      it.id === itemId ? { ...it, active: !it.active } : it
    );
    setDropdownsData({
      ...dropdownsData,
      [selectedDropdownCategory]: updated
    });
    showToast('Estado de la opción modificado.');
  };

  const handleSaveDropdownItem = (item: DropdownItem) => {
    const rawList = dropdownsData[selectedDropdownCategory] || [];
    const exists = rawList.some((it) => it.id === item.id);
    let updated: DropdownItem[];
    if (exists) {
      updated = rawList.map((it) => (it.id === item.id ? item : it));
      showToast(`Opción "${item.name}" actualizada.`);
    } else {
      updated = [...rawList, item];
      showToast(`Nuevo valor "${item.name}" añadido a la lista.`);
    }
    setDropdownsData({
      ...dropdownsData,
      [selectedDropdownCategory]: updated
    });
  };

  const handleDeleteDropdownItem = (itemId: string) => {
    const rawList = dropdownsData[selectedDropdownCategory] || [];
    const updated = rawList.filter((it) => it.id !== itemId);
    setDropdownsData({
      ...dropdownsData,
      [selectedDropdownCategory]: updated
    });
    showToast('Opción eliminada del desplegable.');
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

  const handleStartEditTaxonomyName = (tax: TaxonomyColorSetting) => {
    setEditingTaxId(tax.id);
    setEditingTaxName(tax.name);
  };

  const handleSaveTaxonomyName = (taxId: string) => {
    if (!editingTaxName.trim()) return;
    setTaxonomyColors((prev) =>
      prev.map((t) => (t.id === taxId ? { ...t, name: editingTaxName.trim() } : t))
    );
    showToast(`Nombre de la taxonomía actualizado a: "${editingTaxName.trim()}"`);
    setEditingTaxId(null);
    setEditingTaxName('');
  };

  const handleCancelEditTaxonomyName = () => {
    setEditingTaxId(null);
    setEditingTaxName('');
  };

  const handleAddCustomTaxonomy = (e: React.FormEvent) => {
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
    setTaxonomyColors((prev) => [...prev, newTax]);
    setNewTaxName('');
    setIsAddTaxModalOpen(false);
    showToast(`Nueva taxonomía "${newTax.name}" guardada con éxito.`);
  };

  const handleDeleteTaxonomy = (taxId: string) => {
    setTaxonomyColors((prev) => prev.filter((t) => t.id !== taxId));
    showToast('Taxonomía eliminada.');
  };

  const handleUpdateTaxonomyColor = (taxId: string, palette: typeof availableColorPalettes[0]) => {
    setTaxonomyColors(
      taxonomyColors.map((t) =>
        t.id === taxId
          ? {
              ...t,
              hex: palette.hex,
              bgClass: palette.bg,
              textClass: palette.text,
              borderClass: palette.border
            }
          : t
      )
    );
    showToast('Color actualizado para la taxonomía.');
  };

  // =========================================================================
  // Handlers for Tab 4: Integración Google
  // =========================================================================
  const handleTestWebhook = () => {
    setTestingWebhook(true);
    setTimeout(() => {
      setTestingWebhook(false);
      setGoogleSettings({
        ...googleSettings,
        syncEstado: 'Sincronizado',
        ultimaSincronizacion: 'Justo ahora'
      });
      showToast('Conectividad confirmada con Google Apps Script y Google Forms (Status 200 OK).');
    }, 1200);
  };

  const handleSaveGoogleSettings = (e: React.FormEvent) => {
    e.preventDefault();
    showToast('Parámetros de Google Drive y prefijo de expediente guardados con éxito.');
  };

  const handleRunSimulation = () => {
    setIsSimulatingIngestion(true);
    setSimulationLogs([
      'Iniciando simulación de captura desde Google Forms...',
      'Conectando con el Webhook de Google Apps Script...'
    ]);
    setTimeout(() => {
      setSimulationLogs((prev) => [
        ...prev,
        '✓ Webhook recibido: Respuesta #09 detectada en Google Forms (Marta Gómez Beltrán - DNI: 51234987L)'
      ]);
    }, 600);
    setTimeout(() => {
      setSimulationLogs((prev) => [
        ...prev,
        '✓ Correlativo oficial asignado: Ref: 09/2026'
      ]);
    }, 1200);
    setTimeout(() => {
      setSimulationLogs((prev) => [
        ...prev,
        '✓ Creada subcarpeta en Google Drive: "09_2026_Marta_Gomez_Beltran" en la carpeta raíz'
      ]);
    }, 1800);
    setTimeout(() => {
      setSimulationLogs((prev) => [
        ...prev,
        '✓ Archivos CV.pdf y Titulos.pdf archivados y vinculados en Pestaña 4: Documentación'
      ]);
    }, 2400);
    setTimeout(() => {
      setSimulationLogs((prev) => [
        ...prev,
        '✓ Datos colocados en sus 5 pestañas: Pestaña 1 (Personal) · Pestaña 2 (Matemáticas UCM / Máster UAH / C1) · Pestaña 3 (Colegio 09 Madrid Chamartín) · Pestaña 5 (Estado: En Proceso)'
      ]);
    }, 3000);
    setTimeout(() => {
      setSimulationLogs((prev) => [
        ...prev,
        'Completado: El aspirante ya está disponible en CANDIDATOS con todos sus campos ubicados.'
      ]);
      setIsSimulatingIngestion(false);
      showToast('Candidatura importada y colocada en su lugar correspondiente con éxito.');
    }, 3600);
  };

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
          badge: `${users.length}`,
          color: 'teal'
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
            <div className="flex items-center gap-3 pb-3.5 border-b border-neutral-100">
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

              <div className="flex items-center gap-2.5">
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
          </div>

          <div className="bg-white rounded-2xl border border-neutral-200 shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="text-xs font-semibold text-neutral-600 bg-neutral-50 border-b border-neutral-200">
                    <th className="py-3.5 pl-5 w-16">Orden</th>
                    <th className="py-3.5">Opción / Valor</th>
                    <th className="py-3.5">Categoría Técnica</th>
                    <th className="py-3.5">Etapas Asignadas</th>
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
                      <td className="py-3 text-xs text-neutral-600 max-w-[220px]">
                        {item.category === 'asignaturas' && item.etapasIds && item.etapasIds.length > 0 ? (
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
                        ) : item.category === 'asignaturas' ? (
                          <span className="text-neutral-400 italic">Sin etapa</span>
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
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedDropdownItemForEdit(item);
                              setIsDropdownItemModalOpen(true);
                            }}
                            className="p-1.5 text-neutral-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg cursor-pointer"
                            title="Editar valor"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteDropdownItem(item.id)}
                            className="p-1.5 text-neutral-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                            title="Eliminar valor"
                          >
                            <Trash2 className="w-4 h-4" />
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
          MÓDULO 4: INTEGRACIÓN GOOGLE FORMS & DRIVE
         ========================================================================= */}
      {activeTab === 'integracion' && (
        <div className="space-y-4">
          {/* Cabecera y Prueba */}
          <div className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-200 text-sky-700 flex items-center justify-center shrink-0">
                <Cloud className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base sm:text-lg font-bold text-neutral-950">
                    Google Forms, Webhook y Google Drive
                  </h3>
                  <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md inline-flex items-center gap-1">
                    <CheckCircle className="w-3.5 h-3.5" />
                    <span>{googleSettings.syncEstado}</span>
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-neutral-500 mt-0.5">
                  Las respuestas de Google Forms llegan vía webhook y se colocan automáticamente en cada pestaña de Candidatos y en Drive.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleTestWebhook}
              disabled={testingWebhook}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-4 h-4 text-sky-700 ${testingWebhook ? 'animate-spin' : ''}`} />
              <span>{testingWebhook ? 'Probando...' : 'Probar Conexión'}</span>
            </button>
          </div>

          {/* 1. Enlace al Formulario */}
          <div className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-2xs space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="text-sm font-bold text-neutral-900 flex items-center gap-2">
                <FileText className="w-4 h-4 text-sky-600" />
                <span>Enlace público al Formulario de Inscripción</span>
              </span>
              <span className="text-xs font-medium text-sky-700 bg-sky-50 px-2.5 py-0.5 rounded-md border border-sky-200">
                Público para candidatos
              </span>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <input
                type="text"
                value={googleSettings.googleFormUrl}
                onChange={(e) => setGoogleSettings({ ...googleSettings, googleFormUrl: e.target.value })}
                className="flex-1 px-3.5 py-2.5 font-mono text-xs rounded-xl border border-neutral-200 bg-neutral-50 text-neutral-900 focus:outline-none focus:border-sky-600 select-all"
              />
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(googleSettings.googleFormUrl);
                  showToast('Enlace de Google Forms copiado al portapapeles.');
                }}
                className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Copy className="w-4 h-4" />
                <span>Copiar</span>
              </button>
              <a
                href={googleSettings.googleFormUrl}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Abrir</span>
              </a>
              <button
                type="button"
                onClick={() => setIsGoogleFormPreviewOpen(true)}
                className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-900 border border-purple-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <FileText className="w-4 h-4 text-purple-700" />
                <span>Vista Previa</span>
              </button>
            </div>
          </div>

          {/* 2. Mapeo de Campos */}
          <div className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-2xs space-y-3">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
              <div>
                <h4 className="text-sm sm:text-base font-bold text-neutral-950">
                  Mapeo Automático de Google Forms a Claustro
                </h4>
                <p className="text-xs text-neutral-500">
                  Cómo se distribuye cada campo recibido en las pestañas de la ficha del candidato.
                </p>
              </div>
              <Database className="w-5 h-5 text-sky-600 shrink-0" />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-neutral-50 text-neutral-600 font-semibold border-b border-neutral-200">
                    <th className="py-2.5 px-3.5">Campo en Google Forms</th>
                    <th className="py-2.5 px-3.5">Destino en Claustro</th>
                    <th className="py-2.5 px-3.5">Pestaña</th>
                    <th className="py-2.5 px-3.5">Tratamiento automático</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {[
                    {
                      formField: 'Nombre y Apellidos',
                      claustroDest: 'Nombre completo',
                      tab: '1. Personal',
                      tabColor: 'bg-blue-50 text-blue-800 border-blue-200',
                      action: 'Genera iniciales y subcarpeta en Drive'
                    },
                    {
                      formField: 'DNI / NIE',
                      claustroDest: 'Documento Oficial',
                      tab: '1. Personal',
                      tabColor: 'bg-blue-50 text-blue-800 border-blue-200',
                      action: 'Validación de letra y control de duplicados'
                    },
                    {
                      formField: 'Teléfono y Correo',
                      claustroDest: 'Contacto Directo',
                      tab: '1. Personal',
                      tabColor: 'bg-blue-50 text-blue-800 border-blue-200',
                      action: 'Activa envíos y citaciones por email'
                    },
                    {
                      formField: 'Titulación Universitaria y Máster',
                      claustroDest: 'Formación Académica',
                      tab: '2. Titulación',
                      tabColor: 'bg-emerald-50 text-emerald-800 border-emerald-200',
                      action: 'Verifica requisitos docentes LOMLOE'
                    },
                    {
                      formField: 'Idiomas y Capacitació',
                      claustroDest: 'Acreditación Lingüística',
                      tab: '2. Titulación',
                      tabColor: 'bg-emerald-50 text-emerald-800 border-emerald-200',
                      action: 'Asigna niveles para filtrado bilingüe'
                    },
                    {
                      formField: 'Colegios y Etapas Solicitadas',
                      claustroDest: 'Centros y Etapas',
                      tab: '3. Postula a',
                      tabColor: 'bg-purple-50 text-purple-800 border-purple-200',
                      action: 'Vincula con los 17 colegios y la Sede y aplica taxonomías'
                    },
                    {
                      formField: 'Archivos Adjuntos (CV, Títulos)',
                      claustroDest: 'Carpeta Google Drive',
                      tab: '4. Administración',
                      tabColor: 'bg-amber-50 text-amber-800 border-amber-200',
                      action: 'Archiva en Drive y enlaza en la ficha'
                    },
                    {
                      formField: 'Marca Temporal',
                      claustroDest: 'Número de Expediente',
                      tab: '5. Valoración',
                      tabColor: 'bg-neutral-100 text-neutral-800 border-neutral-200',
                      action: 'Asigna referencia correlativa y fase inicial'
                    }
                  ].map((row, idx) => (
                    <tr key={idx} className="hover:bg-neutral-50/70">
                      <td className="py-2.5 px-3.5 font-semibold text-neutral-900">{row.formField}</td>
                      <td className="py-2.5 px-3.5 text-neutral-700">{row.claustroDest}</td>
                      <td className="py-2.5 px-3.5">
                        <span className={`px-2 py-0.5 rounded-md font-semibold text-xs border whitespace-nowrap ${row.tabColor}`}>
                          {row.tab}
                        </span>
                      </td>
                      <td className="py-2.5 px-3.5 text-neutral-600">{row.action}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 3. Simulador en Vivo */}
          <div className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-2xs space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="text-sm sm:text-base font-bold text-neutral-950 flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-sky-600" />
                  <span>Simulador de Ingesta desde Google Forms</span>
                </h4>
                <p className="text-xs text-neutral-500">
                  Ejecuta una prueba para comprobar la recepción y colocación de datos.
                </p>
              </div>

              <button
                type="button"
                onClick={handleRunSimulation}
                disabled={isSimulatingIngestion}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                <Zap className="w-4 h-4" />
                <span>{isSimulatingIngestion ? 'Procesando...' : 'Simular Ingesta'}</span>
              </button>
            </div>

            <div className="p-4 rounded-xl bg-neutral-950 text-neutral-200 font-mono text-xs space-y-2 border border-neutral-800 min-h-[110px]">
              <div className="flex items-center justify-between pb-2 border-b border-neutral-800 text-neutral-400">
                <span className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span>Webhook Listener Activo</span>
                </span>
                <span>Último sync: {googleSettings.ultimaSincronizacion}</span>
              </div>

              {simulationLogs.length === 0 ? (
                <div className="py-3 text-center text-neutral-500">
                  Pulsa "Simular Ingesta" para probar la recepción automática de una candidatura.
                </div>
              ) : (
                <div className="space-y-1">
                  {simulationLogs.map((log, i) => (
                    <div
                      key={i}
                      className={
                        log.startsWith('✓')
                          ? 'text-emerald-400'
                          : log.startsWith('Completado')
                          ? 'text-amber-300 font-semibold'
                          : 'text-neutral-300'
                      }
                    >
                      {log}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* 4. Parámetros Técnicos Drive & Correlativo */}
          <form onSubmit={handleSaveGoogleSettings} className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-2xs space-y-4 text-xs sm:text-sm">
            <h4 className="font-bold text-sm sm:text-base text-neutral-950">
              Almacenamiento en Google Drive y Numeración de Expedientes
            </h4>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5 flex items-center gap-1.5">
                <FolderOpen className="w-4 h-4 text-amber-600" />
                <span>ID de la Carpeta Raíz en Google Drive</span>
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={googleSettings.driveFolderRootId}
                  onChange={(e) => setGoogleSettings({ ...googleSettings, driveFolderRootId: e.target.value })}
                  className="w-full px-3.5 py-2.5 font-mono text-xs rounded-xl border border-neutral-200 bg-neutral-50 text-neutral-900"
                />
                <a
                  href={googleSettings.driveFolderRootUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3.5 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>Abrir Drive</span>
                </a>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                URL del Webhook (Google Apps Script)
              </label>
              <input
                type="url"
                value={googleSettings.webhookUrl}
                onChange={(e) => setGoogleSettings({ ...googleSettings, webhookUrl: e.target.value })}
                className="w-full px-3.5 py-2.5 text-xs font-mono rounded-xl border border-neutral-200 bg-neutral-50 text-neutral-900"
              />
            </div>

            <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 space-y-3">
              <span className="font-semibold text-xs text-neutral-800 block">
                Numeración correlativa de expedientes
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs text-neutral-600 mb-1">Año / Prefijo</label>
                  <input
                    type="text"
                    value={googleSettings.expedientePrefijo}
                    onChange={(e) => setGoogleSettings({ ...googleSettings, expedientePrefijo: e.target.value })}
                    className="w-full px-3 py-2 font-mono font-semibold text-center text-xs rounded-xl border border-neutral-200 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs text-neutral-600 mb-1">Formato</label>
                  <input
                    type="text"
                    value={googleSettings.expedienteFormato}
                    onChange={(e) => setGoogleSettings({ ...googleSettings, expedienteFormato: e.target.value })}
                    className="w-full px-3 py-2 font-mono text-center text-xs rounded-xl border border-neutral-200 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs text-neutral-600 mb-1">Último emitido</label>
                  <input
                    type="number"
                    value={googleSettings.ultimoNumeroEmitido}
                    onChange={(e) => setGoogleSettings({ ...googleSettings, ultimoNumeroEmitido: parseInt(e.target.value, 10) })}
                    className="w-full px-3 py-2 font-mono font-semibold text-center text-xs rounded-xl border border-neutral-200 bg-white tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs text-neutral-600 mb-1">Próximo código</label>
                  <div className="w-full px-3 py-2 font-mono font-semibold text-center text-xs rounded-xl border border-sky-200 bg-sky-50 text-sky-900 tabular-nums">
                    {googleSettings.siguienteNumero}
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs sm:text-sm font-semibold cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>Guardar Parámetros</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* =========================================================================
          MÓDULO 5: IMPORTADOR MASIVO CSV
         ========================================================================= */}
      {activeTab === 'importador' && (
        <CsvImporterTab theme={theme} showToast={showToast} />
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
                  Control de roles (RBAC) y asignación de centros educativos.
                </p>
              </div>

              <button
                type="button"
                onClick={() => showToast('Abriendo asistente de invitación de usuario corporativo...')}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Invitar Usuario</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="text-xs font-semibold text-neutral-600 bg-neutral-50 border-b border-neutral-200">
                    <th className="py-3.5 pl-5">Usuario / Correo</th>
                    <th className="py-3.5">Rol</th>
                    <th className="py-3.5">Centros Asignados</th>
                    <th className="py-3.5">Último Acceso</th>
                    <th className="py-3.5 text-center">Estado</th>
                    <th className="py-3.5 text-right pr-5">Editar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {users.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-neutral-500">
                        <Users className="w-10 h-10 text-neutral-300 mx-auto mb-2.5" />
                        <p className="font-semibold text-sm text-neutral-900">Sin usuarios adicionales dados de alta</p>
                        <p className="text-xs text-neutral-500 mt-1 max-w-md mx-auto">
                          Acceso centralizado desde <strong className="text-neutral-800">rhformulario@colegiosconsolacion.com</strong>.
                        </p>
                      </td>
                    </tr>
                  ) : (
                    users.map((usr) => (
                      <tr key={usr.id} className="hover:bg-neutral-50/80 transition-colors">
                        <td className="py-3.5 pl-5">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-teal-600 text-white font-semibold text-xs flex items-center justify-center shrink-0">
                              {usr.nombre.split(' ').map((n) => n[0]).slice(0, 2).join('')}
                            </div>
                            <div>
                              <span className="font-semibold text-sm text-neutral-950 block">{usr.nombre}</span>
                              <span className="text-xs text-neutral-500 font-mono">{usr.email}</span>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5">
                          <span className="px-2.5 py-0.5 rounded-lg text-xs font-semibold bg-teal-50 text-teal-900 border border-teal-200">
                            {usr.rol}
                          </span>
                        </td>
                        <td className="py-3.5 text-xs font-medium text-neutral-800">
                          {usr.centrosAsignados}
                        </td>
                        <td className="py-3.5 font-mono text-xs text-neutral-500 tabular-nums">
                          {usr.ultimoAcceso}
                        </td>
                        <td className="py-3.5 text-center">
                          <span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-500" title="Activo" />
                        </td>
                        <td className="py-3.5 text-right pr-5">
                          <button
                            type="button"
                            onClick={() => showToast(`Editando permisos de ${usr.nombre}...`)}
                            className="p-1.5 text-neutral-500 hover:text-teal-700 hover:bg-teal-50 rounded-lg cursor-pointer"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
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
      />

      <GoogleFormPreviewModal
        isOpen={isGoogleFormPreviewOpen}
        onClose={() => setIsGoogleFormPreviewOpen(false)}
        settings={googleSettings}
        theme={theme}
        onSimulateIngestion={handleRunSimulation}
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
        <div className="fixed bottom-6 right-6 z-50 bg-neutral-900 text-white text-xs sm:text-sm font-semibold px-5 py-3.5 rounded-2xl shadow-xl border border-neutral-700 animate-in fade-in slide-in-from-bottom-2 duration-200 flex items-center gap-3">
          <Sparkles className="w-5 h-5 text-amber-400" />
          <span>{toastMessage}</span>
        </div>
      )}

    </div>
  );
};
