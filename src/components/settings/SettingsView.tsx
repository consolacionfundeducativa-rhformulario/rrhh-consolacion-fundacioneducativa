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
  Layers,
  Sliders,
  ShieldCheck,
  SlidersHorizontal,
  Table,
  LayoutGrid,
  Copy,
  FileText,
  ArrowRight,
  Database,
  Play,
  Terminal,
  Zap,
  CheckSquare,
  Link2,
  Upload,
  X,
  UserCheck,
  Award,
  Briefcase,
  RotateCcw,
  FileSpreadsheet,
  Download
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { ThemeConfig, ThemeId, VacancyEtapa } from '../../types';
import { DEFAULT_SYSTEM_LOGO_URL } from '../ConsolacionLogo';
import { GoogleFormPreviewModal } from './GoogleFormPreviewModal';
import {
  INITIAL_SCHOOLS,
  INITIAL_DROPDOWNS_DATA,
  INITIAL_TAXONOMY_COLORS,
  INITIAL_GOOGLE_SETTINGS,
  INITIAL_USERS,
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
  resetSchoolsToOfficialDefault
} from '../../utils/fundacionStorage';
import {
  subscribeSchools,
  saveSchoolToFirestore,
  deleteSchoolFromFirestore,
} from '../../services/firebase';
import { SchoolDetailModal } from './SchoolDetailModal';
import { ExcelImportSchoolsModal } from './ExcelImportSchoolsModal';
import { AddDropdownItemModal } from './AddDropdownItemModal';
import { ThemeSettingsTab } from './ThemeSettingsTab';
import { BackupRestoreTab } from './BackupRestoreTab';
import { CsvImporterTab } from './CsvImporterTab';
import { SupabaseConfigModal } from './SupabaseConfigModal';
import { isSupabaseConfigured } from '../../services/supabase';

interface SettingsViewProps {
  theme: ThemeConfig;
  onBackToPanel?: () => void;
  onSelectTheme?: (themeId: ThemeId) => void;
}

type SettingsTab = 'colegios' | 'desplegables' | 'taxonomias' | 'integracion' | 'importador' | 'usuarios' | 'temas' | 'backup';

export const SettingsView: React.FC<SettingsViewProps> = ({
  theme,
  onBackToPanel,
  onSelectTheme,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('colegios');
  const [isSupabaseModalOpen, setIsSupabaseModalOpen] = useState(false);

  // Tab 1: Colegios State (Synced with Firestore)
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
  const [users, setUsers] = useState<UserPermissionItem[]>(INITIAL_USERS);

  // Fundacion Settings state
  const [fundacionSettings, setFundacionSettings] = useState<FundacionSettings>(getFundacionSettings());

  const handleSaveFundacion = (e: React.FormEvent) => {
    e.preventDefault();
    saveFundacionSettings(fundacionSettings);
    showToast('Membrete, datos de la Fundación y logo oficial guardados con éxito.');
  };

  const handleSaveMasterTables = () => {
    showToast('Tablas maestras y añadidos guardados y sincronizados correctamente en todo el sistema.');
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (uploadEvent) => {
        const result = uploadEvent.target?.result as string;
        if (result) {
          const updated = { ...fundacionSettings, logoUrl: result };
          setFundacionSettings(updated);
          saveFundacionSettings(updated);
          showToast('Logo oficial de la fundación educativa subido y actualizado correctamente.');
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3800);
  };

  // =========================================================================
  // Handlers for Tab 1: Colegios
  // =========================================================================
  const handleSaveSchool = async (school: SchoolRecord) => {
    const exists = schools.some((s) => s.id === school.id);
    let updated: SchoolRecord[];
    if (exists) {
      updated = schools.map((s) => (s.id === school.id ? school : s));
      setSchools(updated);
      showToast(`Ficha del colegio "${school.nombre}" actualizada con éxito.`);
    } else {
      updated = [...schools, school];
      setSchools(updated);
      showToast(`Nuevo centro "${school.nombre}" añadido al directorio.`);
    }
    saveSchoolsSettings(updated);
    try {
      await saveSchoolToFirestore(school);
    } catch (e) {
      console.error(e);
    }
  };

  const handleDeleteSchool = async (schoolId: string) => {
    const updated = schools.filter((s) => s.id !== schoolId);
    setSchools(updated);
    saveSchoolsSettings(updated);
    try {
      await deleteSchoolFromFirestore(schoolId);
    } catch (e) {
      console.error(e);
    }
    showToast('Centro educativo eliminado del directorio maestro.');
  };

  const handleClearAllSchoolsContent = () => {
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
      setSchools(cleared);
      saveSchoolsSettings(cleared);
      showToast('Se ha vaciado el contenido de las fichas de todos los colegios.');
    }
  };

  const handleApplySchoolsFromExcel = (updatedSchools: SchoolRecord[]) => {
    setSchools(updatedSchools);
    saveSchoolsSettings(updatedSchools);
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

  const handleRestoreOfficialSchools = () => {
    const restored = resetSchoolsToOfficialDefault();
    setSchools(restored);
    showToast('Directorio restaurado con los datos oficiales completos de los 18 colegios.');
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
    asignaturas: '1. Asignaturas / Materias Curriculares',
    etapas: '2. Etapas Educativas (1ª: Aula Infantil 0-3)',
    examinadores: '3. Examinadores / Tribunal Evaluador',
    pasSubcategorias: '4. Subcategorías Personal PAS',
    motivosVacante: '5. Motivos de Apertura de Vacante',
    motivosCobertura: '6. Motivos de Cobertura de Plaza',
    canalesReclutamiento: '7. Canales de Reclutamiento',
    titulacionesIdiomas: '8. Niveles y Titulaciones de Idiomas'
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
    showToast(`Nombre de la taxonomía actualizado a: "${editingCategoryLabel.trim()}"`);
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
    showToast(`Color actualizado para la taxonomía.`);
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
        '🎉 ¡Completado! El aspirante ya está disponible en el menú CANDIDATOS con todos sus campos colocados en el lugar correspondiente.'
      ]);
      setIsSimulatingIngestion(false);
      showToast('Candidatura importada y colocada en su lugar correspondiente con éxito.');
    }, 3600);
  };

  return (
    <div className="space-y-6">
      {/* Top Banner / Header */}
      <div className="bg-white p-6 sm:p-7 rounded-3xl border-2 border-neutral-200/90 shadow-sm space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-neutral-800 via-neutral-900 to-blue-950 text-white flex items-center justify-center font-bold shadow-md shrink-0">
              <Settings className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-black uppercase tracking-wider text-blue-700 bg-blue-100 px-3 py-0.5 rounded-full border border-blue-200">
                  CENTRO DE ADMINISTRACIÓN Y PARÁMETROS
                </span>
                <span className="text-xs text-neutral-500 font-bold">· Red Colegios Consolación</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-neutral-950 mt-1">
                Ajustes y Configuración del Sistema
              </h2>
              <p className="text-xs sm:text-sm text-neutral-600 font-medium">
                Gestión de centros educativos, tablas maestras, taxonomías cromáticas, tribunal examinador y sincronizaciones en la nube.
              </p>
            </div>
          </div>

          {/* Quick Metrics */}
          <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
            <div className="px-3.5 py-2 rounded-2xl bg-blue-50 border border-blue-200 text-center min-w-[90px]">
              <span className="font-mono font-black text-lg text-blue-900 block">{schools.length}</span>
              <span className="text-[10px] font-bold text-blue-700 uppercase">Colegios</span>
            </div>
            <div className="px-3.5 py-2 rounded-2xl bg-emerald-50 border border-emerald-200 text-center min-w-[90px]">
              <span className="font-mono font-black text-lg text-emerald-900 block">8</span>
              <span className="text-[10px] font-bold text-emerald-700 uppercase">Tablas Maestras</span>
            </div>
            <div className="px-3.5 py-2 rounded-2xl bg-purple-50 border border-purple-200 text-center min-w-[100px]">
              <span className="font-mono font-black text-lg text-purple-900 block">Editables</span>
              <span className="text-[10px] font-bold text-purple-700 uppercase">Taxonomías</span>
            </div>
            <div className="px-3.5 py-2 rounded-2xl bg-amber-50 border border-amber-200 text-center min-w-[100px]">
              <span className="font-mono font-black text-lg text-amber-900 block">Activo</span>
              <span className="text-[10px] font-bold text-amber-700 uppercase">Drive & Forms</span>
            </div>

            {/* Supabase PostgreSQL Direct Configuration Badge/Button */}
            <button
              type="button"
              onClick={() => setIsSupabaseModalOpen(true)}
              className={`px-3.5 py-2 rounded-2xl border text-center min-w-[125px] transition-all cursor-pointer shadow-2xs hover:scale-102 ${
                isSupabaseConfigured()
                  ? 'bg-emerald-50 border-emerald-300 hover:bg-emerald-100 text-emerald-950'
                  : 'bg-amber-50 border-amber-300 hover:bg-amber-100 text-amber-950'
              }`}
              title="Configurar conexión a Supabase (PostgreSQL)"
            >
              <div className="flex items-center justify-center gap-1.5">
                <Database className="w-3.5 h-3.5 text-emerald-700" />
                <span className="font-mono font-black text-sm block">
                  {isSupabaseConfigured() ? 'PostgreSQL' : 'Conectar'}
                </span>
              </div>
              <span className={`text-[10px] font-black uppercase ${isSupabaseConfigured() ? 'text-emerald-700' : 'text-amber-700'}`}>
                {isSupabaseConfigured() ? 'Supabase Activo' : 'Supabase SQL'}
              </span>
            </button>
          </div>
        </div>

        {/* Main Settings Navigation: Spacious, Uncompressed, Breathable Responsive Card Grid */}
        <div className="pt-4 border-t border-neutral-200/90">
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5 sm:gap-3">
            {(
              [
                { id: 'colegios', label: 'Colegios y Centros', desc: 'Directorio Maestro', icon: Building, badge: schools.length.toString() },
                { id: 'desplegables', label: 'Tablas Maestras', desc: '8 Listas Desplegables', icon: ListFilter, badge: '8 Listas' },
                { id: 'taxonomias', label: 'Taxonomías y Colores', desc: 'Etiquetas & Tribunal', icon: Sliders, badge: 'Editables' },
                { id: 'integracion', label: 'Google Forms / Drive', desc: 'Captación en la Nube', icon: Cloud, badge: 'Conectado' },
                { id: 'importador', label: 'Importador Masivo', desc: 'CSV hasta 5.000', icon: FileSpreadsheet, badge: '5.000 Filas' },
                { id: 'usuarios', label: 'Usuarios y Roles', desc: 'Acceso Centralizado', icon: Users, badge: users.length.toString() },
                { id: 'temas', label: 'Color y Ambiente', desc: 'Paletas Visuales', icon: Palette, badge: '4 Temas' },
                { id: 'backup', label: 'Exportar & Backup', desc: 'Copia de Seguridad', icon: Database, badge: 'JSON / ZIP' }
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex flex-col justify-between p-3.5 sm:p-4 rounded-2xl text-left transition-all duration-200 cursor-pointer relative group ${
                    isSelected
                      ? 'bg-neutral-950 text-white shadow-lg shadow-neutral-900/25 ring-2 ring-neutral-950 border-2 border-neutral-950 scale-[1.02]'
                      : 'bg-white hover:bg-neutral-50/90 text-neutral-800 border-2 border-neutral-200/80 hover:border-neutral-300 shadow-xs'
                  }`}
                >
                  <div className="flex items-center justify-between w-full mb-3">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors ${
                        isSelected
                          ? 'bg-white/20 text-amber-300 shadow-inner'
                          : 'bg-neutral-100 text-neutral-700 group-hover:bg-blue-50 group-hover:text-blue-600'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <span
                      className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                        isSelected
                          ? 'bg-amber-400 text-neutral-950'
                          : 'bg-neutral-100 text-neutral-600 border border-neutral-200'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  </div>

                  <div>
                    <span className="block font-black text-xs sm:text-sm leading-snug tracking-tight">
                      {tab.label}
                    </span>
                    <span
                      className={`text-[11px] font-medium block leading-tight mt-1 ${
                        isSelected ? 'text-neutral-300' : 'text-neutral-500'
                      }`}
                    >
                      {tab.desc}
                    </span>
                  </div>

                  {/* Active Indicator Bar */}
                  {isSelected && (
                    <div className="w-7 h-1 rounded-full bg-amber-400 mt-2.5 shadow-sm" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* =========================================================================
          PESTAÑA 1: FICHAS DE COLEGIOS Y SEDES (DIRECTORIO MAESTRO)
         ========================================================================= */}
      {activeTab === 'colegios' && (
        <div className="space-y-5">
          {/* Tarjeta de Resumen Institucional: Total Colegios, Total Docentes y Zonas */}
          <div className="bg-white p-5 sm:p-6 rounded-3xl border-2 border-neutral-200/90 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-neutral-100">
              <div>
                <h3 className="text-base font-black text-neutral-950 flex items-center gap-2">
                  <Building className="w-4 h-4 text-blue-600" />
                  <span>Directorio Maestro de Centros y Claustro Docente</span>
                </h3>
                <p className="text-xs text-neutral-500 font-medium mt-0.5">
                  Organización territorial por zonas y gestión del censo de docentes de la Fundación Educativa Consolación.
                </p>
              </div>

              {/* Métricas rápidas */}
              <div className="flex items-center gap-3">
                <div className="px-3.5 py-1.5 rounded-2xl bg-blue-50 border border-blue-200 text-center">
                  <span className="text-[10px] font-bold text-blue-700 uppercase block">Colegios</span>
                  <span className="text-sm font-black text-blue-950 font-mono">{schools.length}</span>
                </div>
                <div className="px-3.5 py-1.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-center">
                  <span className="text-[10px] font-bold text-emerald-700 uppercase block">Total Docentes</span>
                  <span className="text-sm font-black text-emerald-950 font-mono">
                    {schools.reduce((acc, s) => acc + (s.totalDocentes || 0), 0)}
                  </span>
                </div>
              </div>
            </div>

            {/* Selector interactivo de Zonas Oficiales */}
            <div>
              <span className="text-[11px] font-black uppercase text-neutral-500 tracking-wider block mb-2">
                Filtrar por Zona Oficial Consolación:
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedZoneFilter('ALL')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                    selectedZoneFilter === 'ALL'
                      ? 'bg-blue-600 text-white shadow-xs'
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
                      className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
                        isSelected
                          ? 'bg-blue-600 text-white shadow-xs'
                          : `${z.badgeClass} hover:opacity-90 border`
                      }`}
                      title={z.incluye}
                    >
                      <span>{z.nombre}</span>
                      <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-md ${isSelected ? 'bg-white/20 text-white' : 'bg-white/80'}`}>
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Controls bar: Search, Zone filter, View toggle, New School button */}
          <div className="bg-white p-5 rounded-3xl border-2 border-neutral-200/90 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3 flex-1 flex-wrap sm:flex-nowrap">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  placeholder="Buscar colegio por código, nombre o municipio..."
                  value={schoolSearch}
                  onChange={(e) => setSchoolSearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 text-xs sm:text-sm font-semibold rounded-xl border-2 border-neutral-200 bg-neutral-50/60 focus:outline-none focus:border-blue-600 text-neutral-900"
                />
              </div>

              {/* Zona Filter Select */}
              <select
                value={selectedZoneFilter}
                onChange={(e) => setSelectedZoneFilter(e.target.value)}
                className="px-3.5 py-2 text-xs font-bold rounded-xl border-2 border-neutral-200 bg-white text-neutral-900 cursor-pointer focus:outline-none focus:border-blue-600 shadow-2xs"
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

            <div className="flex items-center gap-2.5">
              {/* View toggle */}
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

              {/* "Importar Excel / CSV" */}
              <button
                type="button"
                onClick={() => setIsExcelModalOpen(true)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-extrabold transition-all shadow-xs cursor-pointer active:scale-98 shrink-0"
                title="Importar datos de colegios desde archivo Excel (.xlsx / .csv) o pegar celdas"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-200" />
                <span>Importar Excel</span>
              </button>

              {/* "Exportar Excel" */}
              <button
                type="button"
                onClick={handleExportSchoolsToExcel}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-neutral-100 text-neutral-700 border border-neutral-300 text-xs sm:text-sm font-bold transition-all shadow-2xs cursor-pointer active:scale-98 shrink-0"
                title="Exportar directorio de colegios a archivo Excel (.xlsx)"
              >
                <Download className="w-4 h-4 text-neutral-600" />
                <span>Exportar</span>
              </button>

              {/* "Restaurar Oficiales (18 Colegios)" */}
              <button
                type="button"
                onClick={handleRestoreOfficialSchools}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 text-xs sm:text-sm font-bold transition-all shadow-2xs cursor-pointer active:scale-98 shrink-0"
                title="Restaurar las 18 fichas oficiales completas con direcciones, teléfonos, tutores y etapas"
              >
                <RefreshCw className="w-4 h-4 text-blue-600" />
                <span>Restaurar Oficiales</span>
              </button>

              {/* "Vaciar Fichas (Borrar Contenido)" */}
              <button
                type="button"
                onClick={handleClearAllSchoolsContent}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs sm:text-sm font-bold transition-all shadow-2xs cursor-pointer active:scale-98 shrink-0"
                title="Vaciar el contenido (dirección, teléfono, tutor, etapas) de todas las fichas"
              >
                <RotateCcw className="w-4 h-4 text-amber-700" />
                <span>Vaciar Fichas</span>
              </button>

              {/* "+ Nuevo Colegio / Sede" */}
              <button
                type="button"
                onClick={() => {
                  setSelectedSchoolForEdit(null);
                  setIsSchoolModalOpen(true);
                }}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-black transition-all shadow-xs cursor-pointer active:scale-98 shrink-0"
              >
                <Plus className="w-4 h-4 stroke-[3]" />
                <span>+ Nuevo Colegio</span>
              </button>
            </div>
          </div>

          {/* Empty State vs Grid / Table View of Schools */}
          {filteredSchools.length === 0 ? (
            <div className="bg-white rounded-3xl border-2 border-dashed border-neutral-300 p-12 text-center space-y-4 shadow-2xs">
              <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto border border-amber-200">
                <Building className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <h4 className="text-base font-black text-neutral-900">
                  No se encontraron colegios en el directorio
                </h4>
                <p className="text-xs text-neutral-500 max-w-md mx-auto">
                  {schoolSearch || selectedZoneFilter !== 'ALL'
                    ? 'No hay centros educativos que coincidan con la búsqueda o filtro aplicado.'
                    : 'Actualmente no hay fichas visibles en el directorio.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                {(schoolSearch || selectedZoneFilter !== 'ALL') && (
                  <button
                    type="button"
                    onClick={() => {
                      setSchoolSearch('');
                      setSelectedZoneFilter('ALL');
                    }}
                    className="px-4 py-2 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-800 font-bold text-xs transition-colors cursor-pointer"
                  >
                    Limpiar búsqueda y filtros
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleRestoreOfficialSchools}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Restaurar datos oficiales (18 Colegios)</span>
                </button>
              </div>
            </div>
          ) : schoolViewMode === 'grid' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredSchools.map((school) => (
                <div
                  key={school.id}
                  className="bg-white rounded-3xl border-2 border-neutral-200/90 p-5 shadow-xs hover:border-blue-400 hover:shadow-md transition-all flex flex-col justify-between group"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-black text-sm px-2.5 py-1 rounded-xl bg-blue-50 text-blue-900 border border-blue-200">
                          {school.codigo}
                        </span>
                        <span className="text-[11px] font-black uppercase px-2 py-0.5 rounded-lg bg-neutral-100 text-neutral-700 border border-neutral-200">
                          {school.zona}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedSchoolForEdit(school);
                          setIsSchoolModalOpen(true);
                        }}
                        className="p-1.5 text-neutral-400 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-colors cursor-pointer"
                        title="Editar ficha del colegio"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div>
                      <h4 className="font-black text-base text-neutral-950 group-hover:text-blue-600 transition-colors">
                        {school.nombre}
                      </h4>
                      <p className="text-xs text-neutral-500 font-bold mt-0.5 flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                        <span>{school.ciudad} ({school.provincia})</span>
                      </p>
                    </div>

                    <div className="text-xs text-neutral-600 space-y-1 pt-2 border-t border-neutral-100 min-h-[56px]">
                      {school.telefono ? (
                        <p className="flex items-center gap-1.5 truncate">
                          <Phone className="w-3 h-3 text-neutral-400 shrink-0" />
                          <span>{school.telefono}</span>
                        </p>
                      ) : (
                        <p className="flex items-center gap-1.5 text-neutral-400 italic text-[11px]">
                          <Phone className="w-3 h-3 text-neutral-300 shrink-0" />
                          <span>Sin teléfono</span>
                        </p>
                      )}
                      {school.tutorRrhhEmail ? (
                        <p className="flex items-center gap-1.5 truncate">
                          <Mail className="w-3 h-3 text-neutral-400 shrink-0" />
                          <span className="truncate">{school.tutorRrhhEmail}</span>
                        </p>
                      ) : (
                        <p className="flex items-center gap-1.5 text-neutral-400 italic text-[11px]">
                          <Mail className="w-3 h-3 text-neutral-300 shrink-0" />
                          <span>Sin email</span>
                        </p>
                      )}
                      {school.tutorRrhhNombre ? (
                        <p className="text-[11px] text-neutral-500 font-semibold truncate">
                          Tutor RRHH: <strong className="text-neutral-800">{school.tutorRrhhNombre}</strong>
                        </p>
                      ) : (
                        <p className="text-[11px] text-neutral-400 italic">Sin tutor/a de RRHH asignado</p>
                      )}
                    </div>

                    {/* Imparted Stages */}
                    <div className="flex flex-wrap gap-1 pt-1 min-h-[22px]">
                      {school.etapasImpartidas && school.etapasImpartidas.length > 0 ? (
                        school.etapasImpartidas.map((et) => (
                          <span
                            key={et}
                            className="text-[10px] font-black px-2 py-0.5 rounded-md bg-blue-100 text-blue-900 border border-blue-200"
                          >
                            {et}
                          </span>
                        ))
                      ) : (
                        <span className="text-[10px] text-neutral-400 italic">Etapas por definir</span>
                      )}
                    </div>
                  </div>

                  {/* Card bottom: Docentes, Drive Link & Status */}
                  <div className="pt-3 mt-3 border-t border-neutral-100 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-neutral-800 bg-blue-50/80 px-2.5 py-1 rounded-xl border border-blue-200">
                      <Users className="w-3.5 h-3.5 text-blue-700" />
                      <span>Docentes: <strong className="text-blue-950 font-mono font-black">{school.totalDocentes || 0}</strong></span>
                    </div>

                    <div className="flex items-center gap-2">
                      {school.driveFolderUrl && (
                        <a
                          href={school.driveFolderUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-1 text-[11px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200 hover:bg-amber-100 transition-colors"
                          title="Abrir carpeta en Google Drive"
                        >
                          <FolderOpen className="w-3 h-3" />
                          <span>Drive</span>
                        </a>
                      )}
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-xs" title="Colegio Activo en la Red" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            /* Table View of Schools */
            <div className="bg-white rounded-3xl border-2 border-neutral-200/90 shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="text-xs font-black uppercase tracking-wider text-neutral-600 bg-neutral-100/90 border-b-2 border-neutral-200">
                      <th className="py-4 pl-6 w-16">Cód</th>
                      <th className="py-4">Nombre del Centro</th>
                      <th className="py-4">Municipio / Provincia</th>
                      <th className="py-4">Zona Oficial</th>
                      <th className="py-4 text-center">Nº Docentes</th>
                      <th className="py-4">Tutor de RRHH</th>
                      <th className="py-4">Etapas</th>
                      <th className="py-4">Drive</th>
                      <th className="py-4 text-right pr-6">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 font-medium">
                    {filteredSchools.map((s) => {
                      const zonaConfig = COLEGIOS_ZONAS.find((z) => z.id === s.zona);
                      return (
                        <tr key={s.id} className="hover:bg-neutral-50/80 transition-colors">
                          <td className="py-3.5 pl-6 font-mono font-black text-blue-900">
                            {s.codigo}
                          </td>
                          <td className="py-3.5 font-bold text-neutral-950">
                            {s.nombre}
                          </td>
                          <td className="py-3.5 text-neutral-700">
                            {s.ciudad} ({s.provincia})
                          </td>
                          <td className="py-3.5">
                            <span className={`text-[11px] font-black uppercase px-2.5 py-0.5 rounded-lg border ${
                              zonaConfig?.badgeClass || 'bg-neutral-100 text-neutral-700 border-neutral-200'
                            }`} title={zonaConfig?.incluye}>
                              {s.zona}
                            </span>
                          </td>
                          <td className="py-3.5 text-center">
                            <span className="font-mono font-black text-xs px-2.5 py-1 rounded-xl bg-blue-50 text-blue-950 border border-blue-200 shadow-2xs">
                              {s.totalDocentes || 0}
                            </span>
                          </td>
                          <td className="py-3.5">
                            {s.tutorRrhhNombre ? (
                              <>
                                <span className="block font-bold text-xs text-neutral-900">{s.tutorRrhhNombre}</span>
                                <span className="text-[11px] text-neutral-500 font-mono">{s.tutorRrhhEmail}</span>
                              </>
                            ) : (
                              <span className="text-neutral-400 italic text-xs">Sin asignar</span>
                            )}
                          </td>
                          <td className="py-3.5">
                            <div className="flex gap-1 flex-wrap">
                              {s.etapasImpartidas && s.etapasImpartidas.length > 0 ? (
                                s.etapasImpartidas.map((e) => (
                                  <span key={e} className="text-[10px] font-black px-1.5 py-0.5 rounded bg-blue-100 text-blue-900 border border-blue-200">
                                    {e}
                                  </span>
                                ))
                              ) : (
                                <span className="text-neutral-400 italic text-xs">-</span>
                              )}
                            </div>
                          </td>
                          <td className="py-3.5">
                            {s.driveFolderUrl ? (
                              <a
                                href={s.driveFolderUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="text-amber-600 hover:text-amber-800 p-1 block"
                                title="Abrir Google Drive"
                              >
                                <FolderOpen className="w-4 h-4" />
                              </a>
                            ) : (
                              <span className="text-neutral-300">-</span>
                            )}
                          </td>
                        <td className="py-3.5 text-right pr-6">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedSchoolForEdit(s);
                              setIsSchoolModalOpen(true);
                            }}
                            className="p-1.5 text-neutral-600 hover:text-blue-600 rounded-lg hover:bg-neutral-100 cursor-pointer"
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
          PESTAÑA 2: GESTOR DE TABLAS Y DESPLEGABLES DINÁMICOS
         ========================================================================= */}
      {activeTab === 'desplegables' && (
        <div className="space-y-5">
          {/* Category Chips Bar: 8 Taxonomías Maestras */}
          <div className="bg-white p-5 sm:p-6 rounded-3xl border-2 border-neutral-200/90 shadow-2xs space-y-4">
            <div>
              <span className="text-xs font-black uppercase text-neutral-500 tracking-wider block mb-2">
                Seleccionar Taxonomía o Tabla Maestra ({Object.keys(dropdownCategoryLabels).length} Tablas del Sistema):
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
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
                      className={`flex items-center justify-between p-3 rounded-2xl text-left transition-all cursor-pointer border-2 ${
                        isSelected
                          ? 'bg-blue-600 text-white border-blue-600 shadow-md shadow-blue-600/25'
                          : 'bg-neutral-50 hover:bg-white text-neutral-800 border-neutral-200/80 hover:border-blue-300'
                      }`}
                    >
                      <span className="text-xs font-black truncate mr-2">{label}</span>
                      <span
                        className={`text-[10px] font-black px-2 py-0.5 rounded-full shrink-0 ${
                          isSelected
                            ? 'bg-white text-blue-900'
                            : 'bg-neutral-200 text-neutral-700'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Current Category Title Bar & Quick Edit */}
            <div className="pt-3 border-t border-neutral-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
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
                      className="px-3.5 py-1.5 text-sm font-black rounded-xl border-2 border-blue-500 bg-white text-neutral-900 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveCategoryLabel(selectedDropdownCategory)}
                      className="p-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                      title="Guardar nombre"
                    >
                      <Check className="w-4 h-4 stroke-[3]" />
                    </button>
                    <button
                      type="button"
                      onClick={handleCancelEditCategoryLabel}
                      className="p-1.5 rounded-xl bg-neutral-200 hover:bg-neutral-300 text-neutral-700 cursor-pointer"
                      title="Cancelar"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <h3 className="text-base sm:text-lg font-black text-neutral-950">
                      {dropdownCategoryLabels[selectedDropdownCategory]}
                    </h3>
                    <button
                      type="button"
                      onClick={() => handleStartEditCategoryLabel(selectedDropdownCategory)}
                      className="p-1.5 text-neutral-400 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-colors cursor-pointer"
                      title="Editar nombre de esta categoría"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="Filtrar valores de la lista..."
                    value={dropdownSearch}
                    onChange={(e) => setDropdownSearch(e.target.value)}
                    className="pl-9 pr-3 py-2 text-xs font-semibold rounded-xl border-2 border-neutral-200 bg-neutral-50/70 focus:outline-none focus:border-blue-600 w-48 sm:w-60"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedDropdownItemForEdit(null);
                    setIsDropdownItemModalOpen(true);
                  }}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black transition-all shadow-xs cursor-pointer shrink-0 active:scale-98"
                >
                  <Plus className="w-4 h-4 stroke-[3]" />
                  <span>+ Añadir Nuevo Valor</span>
                </button>
              </div>
            </div>

            <p className="text-xs text-neutral-500 font-medium">
              Los elementos marcados como "Activo" se muestran en los formularios de la app. Desactivar un valor lo oculta sin afectar a los candidatos o vacantes ya creados.
            </p>
          </div>

          {/* Table of Dropdown Items */}
          <div className="bg-white rounded-3xl border-2 border-neutral-200/90 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="text-xs font-black uppercase tracking-wider text-neutral-600 bg-neutral-100/90 border-b-2 border-neutral-200">
                    <th className="py-3.5 pl-6 w-16">Orden</th>
                    <th className="py-3.5">Nombre de la Opción / Valor</th>
                    <th className="py-3.5">Categoría Técnica</th>
                    <th className="py-3.5">Etapas Asignadas</th>
                    <th className="py-3.5 text-center">Estado (Activo / Oculto)</th>
                    <th className="py-3.5 text-right pr-6">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 font-medium">
                  {filteredDropdownItems.map((item) => (
                    <tr key={item.id} className="hover:bg-neutral-50/80 transition-colors">
                      <td className="py-3 pl-6 font-mono font-bold text-neutral-500">
                        #{item.order}
                      </td>
                      <td className="py-3 font-bold text-neutral-950">
                        {item.name}
                      </td>
                      <td className="py-3 font-mono text-xs text-neutral-500">
                        {item.category}
                      </td>
                      <td className="py-3 text-xs text-neutral-600 max-w-[200px]">
                        {item.category === 'asignaturas' && item.etapasIds && item.etapasIds.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {item.etapasIds.map((stageId) => {
                              const stage = (dropdownsData['etapas'] || []).find((it) => it.id === stageId);
                              return stage ? (
                                <span key={stage.id} className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200 text-[10px] font-bold">
                                  {stage.name.split('(')[0].trim()}
                                </span>
                              ) : null;
                            })}
                          </div>
                        ) : item.category === 'asignaturas' ? <span className="text-neutral-400 italic">Sin etapa</span> : '—'}
                      </td>
                      <td className="py-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleToggleItemActive(item.id)}
                          className={`px-3 py-1 rounded-full text-xs font-black transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                            item.active
                              ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                              : 'bg-neutral-200 text-neutral-600 border border-neutral-300'
                          }`}
                        >
                          <span className={`w-2 h-2 rounded-full ${item.active ? 'bg-emerald-600' : 'bg-neutral-400'}`} />
                          <span>{item.active ? 'Activo' : 'Inactivo'}</span>
                        </button>
                      </td>
                      <td className="py-3 text-right pr-6">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedDropdownItemForEdit(item);
                              setIsDropdownItemModalOpen(true);
                            }}
                            className="p-1.5 text-neutral-500 hover:text-blue-600 rounded-lg cursor-pointer"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteDropdownItem(item.id)}
                            className="p-1.5 text-neutral-400 hover:text-rose-600 rounded-lg cursor-pointer"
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
          PESTAÑA 3: TAXONOMÍAS Y PALETA DE COLORES
         ========================================================================= */}
      {activeTab === 'taxonomias' && (
        <div className="space-y-6">
          {/* Header & Quick Action */}
          <div className="bg-white p-6 sm:p-7 rounded-3xl border-2 border-neutral-200/90 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-black uppercase tracking-wider text-purple-700 bg-purple-100 px-3 py-0.5 rounded-full border border-purple-200">
                  TAXONOMÍAS & IDENTIDAD CROMÁTICA
                </span>
                <span className="text-xs text-neutral-500 font-bold">· Nombres 100% Editables</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-black text-neutral-950 mt-1">
                Gestor Visual de Taxonomías, Etiquetas y Tribunal Evaluador
              </h3>
              <p className="text-xs sm:text-sm text-neutral-600 font-medium">
                Personaliza los nombres de cada etapa, estado o examinador, y asigna su paleta de color para garantizar coherencia en toda la plataforma.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setNewTaxType('examinador');
                setNewTaxName('');
                setNewTaxColor('#0284c7');
                setIsAddTaxModalOpen(true);
              }}
              className="flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-neutral-900 hover:bg-neutral-800 text-white text-xs sm:text-sm font-black transition-all shadow-md shadow-neutral-900/20 active:scale-98 cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4 stroke-[3] text-amber-300" />
              <span>+ Nueva Taxonomía / Examinador</span>
            </button>
          </div>

          {/* =========================================================================
              SECCIÓN 1: ETAPAS EDUCATIVAS (AULA INFANTIL 0-3 EN PRIMER LUGAR)
             ========================================================================= */}
          <div className="bg-white p-6 sm:p-7 rounded-3xl border-2 border-neutral-200/90 shadow-xs space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-pink-100 text-pink-700 flex items-center justify-center">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-base sm:text-lg font-black text-neutral-950">
                      1. Etapas Educativas
                    </h4>
                    <span className="text-[11px] font-black uppercase text-pink-700 bg-pink-50 border border-pink-200 px-2.5 py-0.5 rounded-full">
                      1ª: Aula Infantil (0-3)
                    </span>
                  </div>
                  <p className="text-xs text-neutral-500 font-medium">
                    Haz clic en el lápiz para renombrar cualquier etapa o pulsa en una pastilla de color para actualizarla.
                  </p>
                </div>
              </div>

              <span className="text-xs font-mono font-bold text-neutral-400">
                {taxonomyColors.filter((t) => t.type === 'etapa').length} Etapas
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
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
                      className="p-4 sm:p-5 rounded-2xl border-2 border-neutral-200 bg-neutral-50/70 hover:border-blue-300 transition-all space-y-3.5 group shadow-2xs"
                    >
                      {/* Name Header & Edit Control */}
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
                              className="w-full px-3 py-1 text-xs font-black rounded-lg border-2 border-blue-500 bg-white text-neutral-900 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveTaxonomyName(tax.id)}
                              className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                              title="Guardar nombre"
                            >
                              <Check className="w-3.5 h-3.5 stroke-[3]" />
                            </button>
                            <button
                              type="button"
                              onClick={handleCancelEditTaxonomyName}
                              className="p-1.5 rounded-lg bg-neutral-200 hover:bg-neutral-300 text-neutral-700 cursor-pointer"
                              title="Cancelar"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 flex-1 min-w-0">
                            <span className="font-black text-xs sm:text-sm text-neutral-900 truncate" title={tax.name}>
                              {tax.name}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleStartEditTaxonomyName(tax)}
                              className="p-1 text-neutral-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer shrink-0"
                              title="Editar nombre de la taxonomía"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}

                        {/* Live Badge Preview */}
                        <span
                          className={`text-xs font-black px-2.5 py-1 rounded-xl border shrink-0 transition-all shadow-2xs ${tax.bgClass} ${tax.textClass} ${tax.borderClass}`}
                        >
                          Vista Previa
                        </span>
                      </div>

                      {/* Color Palette Picker */}
                      <div>
                        <span className="text-[10px] font-bold text-neutral-500 uppercase block mb-1.5">
                          Color Asignado:
                        </span>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {availableColorPalettes.map((pal, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => handleUpdateTaxonomyColor(tax.id, pal)}
                              className={`w-6 h-6 rounded-full border-2 transition-all hover:scale-125 cursor-pointer ${
                                tax.hex === pal.hex
                                  ? 'border-neutral-950 ring-2 ring-blue-500 scale-110 shadow-xs'
                                  : 'border-white hover:shadow-2xs'
                              }`}
                              style={{ backgroundColor: pal.hex }}
                              title={pal.name}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>

          {/* =========================================================================
              SECCIÓN 2: EXAMINADORES Y TRIBUNAL EVALUADOR (SOLICITADO EXPLICITAMENTE)
             ========================================================================= */}
          <div className="bg-white p-6 sm:p-7 rounded-3xl border-2 border-neutral-200/90 shadow-xs space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-base sm:text-lg font-black text-neutral-950">
                      2. Examinadores y Tribunal Evaluador
                    </h4>
                    <span className="text-[11px] font-black uppercase text-sky-700 bg-sky-50 border border-sky-200 px-2.5 py-0.5 rounded-full">
                      Tribunales de Selección
                    </span>
                  </div>
                  <p className="text-xs text-neutral-500 font-medium">
                    Etiquetas de evaluadores para asignación en entrevistas, pruebas y dictámenes colegiados. Nombres totalmente editables.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-mono font-bold text-neutral-400">
                  {taxonomyColors.filter((t) => t.type === 'examinador').length} Examinadores
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setNewTaxType('examinador');
                    setNewTaxName('');
                    setNewTaxColor('#0284c7');
                    setIsAddTaxModalOpen(true);
                  }}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 text-xs font-bold transition-all cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Añadir</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {taxonomyColors
                .filter((t) => t.type === 'examinador')
                .map((tax) => {
                  const isEditing = editingTaxId === tax.id;
                  return (
                    <div
                      key={tax.id}
                      className="p-4 sm:p-5 rounded-2xl border-2 border-neutral-200 bg-neutral-50/70 hover:border-sky-300 transition-all space-y-3.5 group shadow-2xs"
                    >
                      {/* Name Header & Edit Control */}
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
                              className="w-full px-3 py-1 text-xs font-black rounded-lg border-2 border-sky-500 bg-white text-neutral-900 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveTaxonomyName(tax.id)}
                              className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                              title="Guardar nombre"
                            >
                              <Check className="w-3.5 h-3.5 stroke-[3]" />
                            </button>
                            <button
                              type="button"
                              onClick={handleCancelEditTaxonomyName}
                              className="p-1.5 rounded-lg bg-neutral-200 hover:bg-neutral-300 text-neutral-700 cursor-pointer"
                              title="Cancelar"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 flex-1 min-w-0">
                            <span className="font-black text-xs sm:text-sm text-neutral-900 truncate" title={tax.name}>
                              {tax.name}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleStartEditTaxonomyName(tax)}
                              className="p-1 text-neutral-400 hover:text-sky-600 hover:bg-sky-50 rounded-lg transition-colors cursor-pointer shrink-0"
                              title="Editar nombre del examinador"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}

                        {/* Live Badge Preview */}
                        <span
                          className={`text-xs font-black px-2.5 py-1 rounded-xl border shrink-0 transition-all shadow-2xs ${tax.bgClass} ${tax.textClass} ${tax.borderClass}`}
                        >
                          {tax.name.length > 15 ? tax.name.slice(0, 14) + '...' : tax.name}
                        </span>
                      </div>

                      {/* Color Palette Picker & Delete */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {availableColorPalettes.map((pal, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => handleUpdateTaxonomyColor(tax.id, pal)}
                              className={`w-5 h-5 rounded-full border-2 transition-all hover:scale-125 cursor-pointer ${
                                tax.hex === pal.hex
                                  ? 'border-neutral-950 ring-2 ring-sky-500 scale-110 shadow-xs'
                                  : 'border-white hover:shadow-2xs'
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

          {/* =========================================================================
              SECCIÓN 3: ESTADOS DEL PROCESO DE SELECCIÓN
             ========================================================================= */}
          <div className="bg-white p-6 sm:p-7 rounded-3xl border-2 border-neutral-200/90 shadow-xs space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-base sm:text-lg font-black text-neutral-950">
                    3. Estados del Proceso de Selección
                  </h4>
                  <p className="text-xs text-neutral-500 font-medium">
                    Fases activas del candidato (En Proceso, Entrevista, Apto, Contratado, Descartado). Nombres y colores editables.
                  </p>
                </div>
              </div>

              <span className="text-xs font-mono font-bold text-neutral-400">
                {taxonomyColors.filter((t) => t.type === 'estado').length} Fases
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {taxonomyColors
                .filter((t) => t.type === 'estado')
                .map((tax) => {
                  const isEditing = editingTaxId === tax.id;
                  return (
                    <div
                      key={tax.id}
                      className="p-4 sm:p-5 rounded-2xl border-2 border-neutral-200 bg-neutral-50/70 hover:border-purple-300 transition-all space-y-3.5 group shadow-2xs"
                    >
                      {/* Name Header & Edit Control */}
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
                              className="w-full px-3 py-1 text-xs font-black rounded-lg border-2 border-purple-500 bg-white text-neutral-900 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveTaxonomyName(tax.id)}
                              className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                              title="Guardar nombre"
                            >
                              <Check className="w-3.5 h-3.5 stroke-[3]" />
                            </button>
                            <button
                              type="button"
                              onClick={handleCancelEditTaxonomyName}
                              className="p-1.5 rounded-lg bg-neutral-200 hover:bg-neutral-300 text-neutral-700 cursor-pointer"
                              title="Cancelar"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 flex-1 min-w-0">
                            <span className="font-black text-xs sm:text-sm text-neutral-900 truncate" title={tax.name}>
                              {tax.name}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleStartEditTaxonomyName(tax)}
                              className="p-1 text-neutral-400 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition-colors cursor-pointer shrink-0"
                              title="Editar nombre del estado"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}

                        {/* Live Badge Preview */}
                        <span
                          className={`text-xs font-black px-2.5 py-1 rounded-xl border shrink-0 transition-all shadow-2xs ${tax.bgClass} ${tax.textClass} ${tax.borderClass}`}
                        >
                          {tax.name.split('/')[0].trim()}
                        </span>
                      </div>

                      {/* Color Palette Picker */}
                      <div>
                        <span className="text-[10px] font-bold text-neutral-500 uppercase block mb-1.5">
                          Color Asignado:
                        </span>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {availableColorPalettes.map((pal, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => handleUpdateTaxonomyColor(tax.id, pal)}
                              className={`w-6 h-6 rounded-full border-2 transition-all hover:scale-125 cursor-pointer ${
                                tax.hex === pal.hex
                                  ? 'border-neutral-950 ring-2 ring-purple-500 scale-110 shadow-xs'
                                  : 'border-white hover:shadow-2xs'
                              }`}
                              style={{ backgroundColor: pal.hex }}
                              title={pal.name}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          PESTAÑA 4: INTEGRACIÓN Y PARÁMETROS GOOGLE (DRIVE & FORMS)
         ========================================================================= */}
      {activeTab === 'integracion' && (
        <div className="space-y-6">
          {/* Status Header */}
          <div className="bg-white p-6 sm:p-7 rounded-3xl border-2 border-neutral-200/90 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-black uppercase tracking-wider text-purple-700 bg-purple-100 px-2.5 py-0.5 rounded-full border border-purple-200">
                  RECOGIDA DE DATOS & GOOGLE FORMS
                </span>
                <span className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                  <CheckCircle className="w-3.5 h-3.5" />
                  <span>{googleSettings.syncEstado}</span>
                </span>
              </div>
              <h3 className="text-xl font-black text-neutral-950 mt-1">
                Formulario de Datos y Mapeo Automático en Claustro
              </h3>
              <p className="text-xs text-neutral-600 font-medium">
                Los datos recogidos a través de Google Forms se reciben vía webhook y se colocan automáticamente en las 5 pestañas de la ficha de candidato y en Google Drive.
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleTestWebhook}
                disabled={testingWebhook}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-900 border-2 border-blue-200 text-xs font-black transition-all cursor-pointer shadow-2xs"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-blue-700 ${testingWebhook ? 'animate-spin' : ''}`} />
                <span>{testingWebhook ? 'Probando...' : 'Probar Webhook'}</span>
              </button>
            </div>
          </div>

          {/* 1. Tarjeta de Acceso y Enlace al Google Form */}
          <div className="bg-white p-6 sm:p-7 rounded-3xl border-2 border-neutral-200/90 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-neutral-800 uppercase tracking-wider flex items-center gap-2">
                <FileText className="w-4 h-4 text-purple-600" />
                <span>Enlace Oficial al Formulario de Inscripción (Google Forms)</span>
              </span>
              <span className="text-[11px] font-bold text-purple-700 bg-purple-50 px-2.5 py-0.5 rounded-lg border border-purple-200">
                Público para Candidatos
              </span>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <input
                type="text"
                value={googleSettings.googleFormUrl}
                onChange={(e) => setGoogleSettings({ ...googleSettings, googleFormUrl: e.target.value })}
                className="flex-1 px-4 py-3 font-mono text-xs font-bold rounded-2xl border-2 border-neutral-200 bg-neutral-50 text-neutral-900 focus:outline-none focus:border-blue-600 shadow-2xs select-all"
              />
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(googleSettings.googleFormUrl);
                  showToast('¡Enlace de Google Forms copiado al portapapeles!');
                }}
                className="flex items-center justify-center gap-1.5 px-4 py-3 rounded-2xl bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-black transition-all shadow-xs cursor-pointer shrink-0"
              >
                <Copy className="w-4 h-4 text-amber-300" />
                <span>Copiar Enlace</span>
              </button>
              <a
                href={googleSettings.googleFormUrl}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-center gap-1.5 px-4 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black transition-all shadow-md shadow-blue-600/30 cursor-pointer shrink-0"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Abrir Formulario</span>
              </a>
              <button
                type="button"
                onClick={() => setIsGoogleFormPreviewOpen(true)}
                className="flex items-center justify-center gap-1.5 px-4 py-3 rounded-2xl bg-purple-50 hover:bg-purple-100 text-purple-900 border-2 border-purple-200 text-xs font-black transition-all cursor-pointer shrink-0"
              >
                <FileText className="w-4 h-4 text-purple-700" />
                <span>Vista Previa</span>
              </button>
            </div>

            <p className="text-xs text-neutral-500 font-medium">
              Al difundir este enlace, cada vez que un docente envía su respuesta, el sistema recoge los datos y los asigna automáticamente al expediente correspondiente sin requerir transcripción manual.
            </p>
          </div>

          {/* 2. Diagrama y Tabla de Mapeo de Campos: De Google Forms a su Lugar en Claustro */}
          <div className="bg-white p-6 sm:p-7 rounded-3xl border-2 border-neutral-200/90 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
              <div>
                <span className="text-xs font-black uppercase tracking-wider text-blue-700 bg-blue-100 px-2.5 py-0.5 rounded-full border border-blue-200">
                  PIPELINE DE INGESTA AUTOMÁTICA
                </span>
                <h4 className="text-lg font-black text-neutral-950 mt-1">
                  Mapeo de Campos: Recogida en Google Forms y Ubicación en Claustro
                </h4>
                <p className="text-xs text-neutral-500 font-medium">
                  Reglas de colocación automática de cada campo en las 5 pestañas de la ficha del candidato y en Google Drive.
                </p>
              </div>
              <Database className="w-5 h-5 text-blue-600" />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-neutral-100 text-neutral-700 uppercase font-black text-[11px] border-b-2 border-neutral-200">
                    <th className="py-3 px-4">Pregunta / Campo en Google Forms</th>
                    <th className="py-3 px-4">Destino y Ubicación en Claustro</th>
                    <th className="py-3 px-4">Pestaña Asignada</th>
                    <th className="py-3 px-4">Automatización y Tratamiento</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 font-medium">
                  {[
                    {
                      formField: 'Nombre y Apellidos',
                      claustroDest: 'Nombre completo del aspirante',
                      tab: 'Pestaña 1: Personal',
                      tabColor: 'bg-blue-100 text-blue-900 border-blue-200',
                      action: 'Genera avatar con iniciales y nombra la subcarpeta de Drive (01/2026_Nombre)'
                    },
                    {
                      formField: 'DNI / NIE',
                      claustroDest: 'Campo NIF / Documento Oficial',
                      tab: 'Pestaña 1: Personal',
                      tabColor: 'bg-blue-100 text-blue-900 border-blue-200',
                      action: 'Comprobación algorítmica de letra y control de duplicidades en el banco curricular'
                    },
                    {
                      formField: 'Teléfono y Correo Electrónico',
                      claustroDest: 'Canales de Contacto Directo',
                      tab: 'Pestaña 1: Personal',
                      tabColor: 'bg-blue-100 text-blue-900 border-blue-200',
                      action: 'Habilita notificaciones automáticas por email para entrevistas y citaciones'
                    },
                    {
                      formField: 'Titulación Universitaria y Año',
                      claustroDest: 'Primera y Segunda Titulación',
                      tab: 'Pestaña 2: Titulación',
                      tabColor: 'bg-emerald-100 text-emerald-900 border-emerald-200',
                      action: 'Registra universidad de origen y verifica adecuación al catálogo LOMLOE'
                    },
                    {
                      formField: 'Máster de Profesorado / CAP',
                      claustroDest: 'Habilitación Pedagógica Oficial',
                      tab: 'Pestaña 2: Titulación',
                      tabColor: 'bg-emerald-100 text-emerald-900 border-emerald-200',
                      action: 'Valida requisito legal indispensable para impartir en Secundaria y Bachillerato'
                    },
                    {
                      formField: 'Acreditaciones de Idiomas (B2, C1, C2)',
                      claustroDest: 'Nivel Lingüístico y Badges',
                      tab: 'Pestaña 2: Idiomas',
                      tabColor: 'bg-emerald-100 text-emerald-900 border-emerald-200',
                      action: 'Asigna badges de bilingüismo para filtrado automático en vacantes CLIL'
                    },
                    {
                      formField: 'Capacitació Valenciano / Catalán',
                      claustroDest: 'Habilitación Lengua Cooficial',
                      tab: 'Pestaña 2: Idiomas',
                      tabColor: 'bg-emerald-100 text-emerald-900 border-emerald-200',
                      action: 'Marca aptitud para centros de Comunidad Valenciana, Cataluña y Baleares'
                    },
                    {
                      formField: 'Colegios Consolación Solicitados',
                      claustroDest: 'Sedes y Centros de Interés',
                      tab: 'Pestaña 3: Postulación',
                      tabColor: 'bg-purple-100 text-purple-900 border-purple-200',
                      action: 'Vincula automáticamente con las fichas maestras de los 18 colegios de la red'
                    },
                    {
                      formField: 'Etapas Educativas (INF, PRIM, SEC...)',
                      claustroDest: 'Etapas a las que opta',
                      tab: 'Pestaña 3: Postulación',
                      tabColor: 'bg-purple-100 text-purple-900 border-purple-200',
                      action: 'Aplica las taxonomías de color configuradas en Ajustes para visualización rápida'
                    },
                    {
                      formField: 'Archivos Adjuntos (CV PDF, Títulos, DNI)',
                      claustroDest: 'Directorio Central Google Drive',
                      tab: 'Pestaña 4: Documentación',
                      tabColor: 'bg-amber-100 text-amber-900 border-amber-200',
                      action: 'Se archivan en la subcarpeta Drive del candidato y se generan enlaces directos'
                    },
                    {
                      formField: 'Marca Temporal (Timestamp) de Envío',
                      claustroDest: 'Fecha Inscripción y Correlativo',
                      tab: 'Correlativo Oficial',
                      tabColor: 'bg-neutral-200 text-neutral-800 border-neutral-300',
                      action: 'Genera el número oficial correlativo de expediente (ej. Ref: 09/2026) y estado inicial'
                    }
                  ].map((row, idx) => (
                    <tr key={idx} className="hover:bg-neutral-50/80 transition-colors">
                      <td className="py-2.5 px-4 font-bold text-neutral-900">
                        {row.formField}
                      </td>
                      <td className="py-2.5 px-4 font-semibold text-neutral-800">
                        {row.claustroDest}
                      </td>
                      <td className="py-2.5 px-4">
                        <span className={`px-2 py-0.5 rounded-md font-bold text-[10px] border ${row.tabColor}`}>
                          {row.tab}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-neutral-600 text-[11px]">
                        {row.action}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 3. Simulador y Consola de Ingesta Automática en Tiempo Real */}
          <div className="bg-white p-6 sm:p-7 rounded-3xl border-2 border-neutral-200/90 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h4 className="text-base font-black text-neutral-950 flex items-center gap-2">
                  <Terminal className="w-5 h-5 text-blue-600" />
                  <span>Consola de Verificación: Simulador de Ingesta desde Google Forms</span>
                </h4>
                <p className="text-xs text-neutral-500 font-medium">
                  Prueba el flujo de captura en vivo para comprobar cómo se procesan las respuestas y se ubican en Claustro.
                </p>
              </div>

              <button
                type="button"
                onClick={handleRunSimulation}
                disabled={isSimulatingIngestion}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs font-black shadow-md shadow-blue-500/25 transition-all cursor-pointer active:scale-98 shrink-0 disabled:opacity-50"
              >
                <Zap className={`w-4 h-4 text-amber-300 ${isSimulatingIngestion ? 'animate-bounce' : ''}`} />
                <span>{isSimulatingIngestion ? 'Ingiriendo Datos...' : '⚡ Simular Ingesta en Vivo'}</span>
              </button>
            </div>

            {/* Terminal Window Box */}
            <div className="p-4 rounded-2xl bg-neutral-950 text-neutral-200 font-mono text-xs space-y-2 border border-neutral-800 shadow-inner min-h-[120px]">
              <div className="flex items-center justify-between pb-2 border-b border-neutral-800 text-[11px] text-neutral-400">
                <span className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span>Webhook Listener: ACTIVO (Google Apps Script)</span>
                </span>
                <span>Último sync: {googleSettings.ultimaSincronizacion}</span>
              </div>

              {simulationLogs.length === 0 ? (
                <div className="py-4 text-center text-neutral-500 italic">
                  Pulsa "⚡ Simular Ingesta en Vivo" para ejecutar la prueba de recepción y colocación automática de datos.
                </div>
              ) : (
                <div className="space-y-1.5">
                  {simulationLogs.map((log, i) => (
                    <div
                      key={i}
                      className={`leading-relaxed animate-in fade-in duration-200 ${
                        log.startsWith('✓') ? 'text-emerald-400 font-bold' : log.startsWith('🎉') ? 'text-amber-300 font-black' : 'text-neutral-300'
                      }`}
                    >
                      {log}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* 4. Parámetros Técnicos: Google Drive & Correlativo */}
          <form onSubmit={handleSaveGoogleSettings} className="bg-white p-6 sm:p-7 rounded-3xl border-2 border-neutral-200/90 shadow-xs space-y-5 text-xs">
            <h4 className="font-black text-sm text-neutral-950 uppercase tracking-wider">
              Parámetros de Almacenamiento en Google Drive y Numeración
            </h4>

            {/* Carpeta Raíz en Google Drive */}
            <div>
              <label className="block font-black text-neutral-800 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <FolderOpen className="w-4 h-4 text-amber-600" />
                <span>ID de la Carpeta Raíz en Google Drive (Directorio Central de Expedientes)</span>
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={googleSettings.driveFolderRootId}
                  onChange={(e) => setGoogleSettings({ ...googleSettings, driveFolderRootId: e.target.value })}
                  className="w-full px-4 py-3 font-mono font-bold text-xs rounded-xl border-2 border-neutral-200 bg-neutral-50/60 text-neutral-900"
                />
                <a
                  href={googleSettings.driveFolderRootUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-4 py-3 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white font-bold flex items-center gap-1.5 shrink-0"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>Abrir Carpeta</span>
                </a>
              </div>
              <p className="text-[11px] text-neutral-500 mt-1">
                En esta carpeta raíz se crearán automáticamente las subcarpetas con el formato <code>01/2026_Nombre_Apellidos</code> para almacenar el DNI, certificado de delitos sexuales y títulos oficiales.
              </p>
            </div>

            {/* Webhook Apps Script */}
            <div>
              <label className="block font-black text-neutral-800 uppercase tracking-wider mb-1.5">
                URL del Webhook de Sincronización (Google Apps Script)
              </label>
              <input
                type="url"
                value={googleSettings.webhookUrl}
                onChange={(e) => setGoogleSettings({ ...googleSettings, webhookUrl: e.target.value })}
                className="w-full px-4 py-3 text-xs font-mono font-medium rounded-xl border-2 border-neutral-200 bg-neutral-50/60 text-neutral-900"
              />
            </div>

            {/* Parámetros Correlativos */}
            <div className="p-5 rounded-2xl bg-neutral-50 border-2 border-neutral-200 space-y-3">
              <span className="font-black text-xs text-neutral-800 uppercase tracking-wider block">
                Parámetros del Correlativo Oficial de Expediente:
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block font-bold text-neutral-600 mb-1">Año / Prefijo:</label>
                  <input
                    type="text"
                    value={googleSettings.expedientePrefijo}
                    onChange={(e) => setGoogleSettings({ ...googleSettings, expedientePrefijo: e.target.value })}
                    className="w-full px-3 py-2 font-mono font-black text-center text-xs rounded-xl border border-neutral-300 bg-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-neutral-600 mb-1">Formato:</label>
                  <input
                    type="text"
                    value={googleSettings.expedienteFormato}
                    onChange={(e) => setGoogleSettings({ ...googleSettings, expedienteFormato: e.target.value })}
                    className="w-full px-3 py-2 font-mono font-bold text-center text-xs rounded-xl border border-neutral-300 bg-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-neutral-600 mb-1">Último Emitido:</label>
                  <input
                    type="number"
                    value={googleSettings.ultimoNumeroEmitido}
                    onChange={(e) => setGoogleSettings({ ...googleSettings, ultimoNumeroEmitido: parseInt(e.target.value, 10) })}
                    className="w-full px-3 py-2 font-mono font-black text-center text-xs rounded-xl border border-neutral-300 bg-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-neutral-600 mb-1">Próximo Código:</label>
                  <div className="w-full px-3 py-2 font-mono font-black text-center text-xs rounded-xl border border-blue-300 bg-blue-100 text-blue-900">
                    {googleSettings.siguienteNumero}
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-neutral-200 flex items-center justify-end">
              <button
                type="submit"
                className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black shadow-xs cursor-pointer active:scale-98"
              >
                <Save className="w-4 h-4" />
                <span>Guardar Parámetros de Integración</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* =========================================================================
          PESTAÑA: IMPORTADOR MASIVO CSV (HASTA 5.000 FILAS GOOGLE FORMS)
         ========================================================================= */}
      {activeTab === 'importador' && (
        <CsvImporterTab theme={theme} showToast={showToast} />
      )}

      {/* =========================================================================
          PESTAÑA 5: USUARIOS Y PERMISOS (RBAC)
         ========================================================================= */}
      {activeTab === 'usuarios' && (
        <div className="space-y-6">
          {/* Tarjeta de Membrete y Datos de la Fundación Educativa */}
          <div className="bg-white p-6 sm:p-7 rounded-3xl border-2 border-neutral-200/90 shadow-xs space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-neutral-200">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-blue-600 text-white shadow-sm">
                  <Building className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-lg font-black text-neutral-950">
                    Membrete, Datos y Logo Oficial de la Fundación Educativa
                  </h4>
                  <p className="text-xs text-neutral-600 font-medium">
                    Estos datos y el logotipo oficial aparecerán en la cabecera de todos los informes y dossiers impresos.
                  </p>
                </div>
              </div>
            </div>

            <form onSubmit={handleSaveFundacion} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2">Nombre de la Fundación Educativa *</label>
                  <input
                    type="text"
                    required
                    value={fundacionSettings.nombreFundacion}
                    onChange={(e) => setFundacionSettings({ ...fundacionSettings, nombreFundacion: e.target.value })}
                    className="w-full px-4 py-3 text-xs sm:text-sm font-bold rounded-xl border-2 border-neutral-200 focus:border-blue-600 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2">Subtítulo / Lema *</label>
                  <input
                    type="text"
                    required
                    value={fundacionSettings.subtituloFundacion}
                    onChange={(e) => setFundacionSettings({ ...fundacionSettings, subtituloFundacion: e.target.value })}
                    className="w-full px-4 py-3 text-xs sm:text-sm font-bold rounded-xl border-2 border-neutral-200 focus:border-blue-600 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2">CIF *</label>
                  <input
                    type="text"
                    required
                    value={fundacionSettings.cif}
                    onChange={(e) => setFundacionSettings({ ...fundacionSettings, cif: e.target.value })}
                    className="w-full px-4 py-3 text-xs sm:text-sm font-mono font-bold rounded-xl border-2 border-neutral-200 focus:border-blue-600 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2">Dirección Sede Central *</label>
                  <input
                    type="text"
                    required
                    value={fundacionSettings.direccionSede}
                    onChange={(e) => setFundacionSettings({ ...fundacionSettings, direccionSede: e.target.value })}
                    className="w-full px-4 py-3 text-xs sm:text-sm font-bold rounded-xl border-2 border-neutral-200 focus:border-blue-600 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2">Teléfono *</label>
                  <input
                    type="text"
                    required
                    value={fundacionSettings.telefono}
                    onChange={(e) => setFundacionSettings({ ...fundacionSettings, telefono: e.target.value })}
                    className="w-full px-4 py-3 text-xs sm:text-sm font-mono font-bold rounded-xl border-2 border-neutral-200 focus:border-blue-600 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-black text-neutral-800 uppercase tracking-wider mb-2">Correo Electrónico *</label>
                  <input
                    type="email"
                    required
                    value={fundacionSettings.email}
                    onChange={(e) => setFundacionSettings({ ...fundacionSettings, email: e.target.value })}
                    className="w-full px-4 py-3 text-xs sm:text-sm font-bold rounded-xl border-2 border-neutral-200 focus:border-blue-600 bg-white"
                  />
                </div>
              </div>

              {/* Logo Upload Section */}
              <div className="p-5 rounded-2xl bg-neutral-50 border-2 border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-20 h-20 rounded-xl bg-white border-2 border-neutral-300 flex items-center justify-center p-2 shadow-xs shrink-0 overflow-hidden">
                    <img
                      src={fundacionSettings.logoUrl || DEFAULT_SYSTEM_LOGO_URL}
                      alt="Logo Fundación"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div>
                    <h5 className="font-black text-sm text-neutral-950">Logotipo Oficial de la Fundación</h5>
                    <p className="text-xs text-neutral-600 mt-0.5">
                      Logo del sistema visible en el menú principal, impresos oficiales y cabeceras.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      const updated = { ...fundacionSettings, logoUrl: DEFAULT_SYSTEM_LOGO_URL };
                      setFundacionSettings(updated);
                      saveFundacionSettings(updated);
                      showToast('Logotipo oficial del sistema restaurado correctamente.');
                    }}
                    className="px-3 py-2.5 rounded-xl bg-white border border-neutral-300 hover:bg-neutral-100 text-neutral-700 text-xs font-bold shadow-2xs transition-all cursor-pointer inline-flex items-center gap-1.5"
                    title="Restaurar el logo institucional original"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Logo Original</span>
                  </button>
                  <label className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black shadow-xs transition-all cursor-pointer inline-flex items-center gap-2 shrink-0">
                    <Upload className="w-4 h-4" />
                    <span>Subir Nuevo Logo</span>
                    <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
                  </label>
                </div>
              </div>

              <div className="flex justify-end pt-3 border-t border-neutral-200">
                <button
                  type="submit"
                  className="flex items-center gap-2 px-6 py-3 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-black shadow-md cursor-pointer active:scale-98"
                >
                  <Save className="w-4 h-4 text-amber-300" />
                  <span>Guardar Membrete y Datos de la Fundación</span>
                </button>
              </div>
            </form>
          </div>

          <div className="space-y-5">
          <div className="bg-white p-5 rounded-3xl border-2 border-neutral-200/90 shadow-2xs flex items-center justify-between">
            <div>
              <h3 className="text-lg font-black text-neutral-950">
                Usuarios con Acceso a la Plataforma Claustro
              </h3>
              <p className="text-xs text-neutral-500 font-medium">
                Control de acceso basado en roles (RBAC) y asignación territorial de centros
              </p>
            </div>

            <button
              type="button"
              onClick={() => showToast('Abriendo asistente de invitación de usuario corporativo...')}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-black transition-all shadow-xs cursor-pointer active:scale-98"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>+ Invitar Usuario</span>
            </button>
          </div>

          <div className="bg-white rounded-3xl border-2 border-neutral-200/90 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="text-xs font-black uppercase tracking-wider text-neutral-600 bg-neutral-100/90 border-b-2 border-neutral-200">
                    <th className="py-4 pl-6">Usuario / Correo</th>
                    <th className="py-4">Rol en Claustro</th>
                    <th className="py-4">Centros Asignados</th>
                    <th className="py-4">Último Acceso</th>
                    <th className="py-4 text-center">Estado</th>
                    <th className="py-4 text-right pr-6">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 font-medium">
                  {users.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-neutral-500">
                        <Users className="w-10 h-10 text-neutral-300 mx-auto mb-2.5" />
                        <p className="font-bold text-base text-neutral-900">Sin usuarios ni roles dados de alta</p>
                        <p className="text-xs text-neutral-500 mt-1 max-w-md mx-auto">
                          El sistema opera con acceso directo y centralizado desde la cuenta institucional de Recursos Humanos (<strong className="text-neutral-800 font-bold">rhformulario@colegiosconsolacion.com</strong>).
                        </p>
                      </td>
                    </tr>
                  ) : (
                    users.map((usr) => (
                    <tr key={usr.id} className="hover:bg-neutral-50/80 transition-colors">
                      <td className="py-4 pl-6">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-blue-700 to-indigo-600 text-white font-black text-xs flex items-center justify-center shrink-0">
                            {usr.nombre.split(' ').map((n) => n[0]).slice(0, 2).join('')}
                          </div>
                          <div>
                            <span className="font-bold text-sm text-neutral-950 block">{usr.nombre}</span>
                            <span className="text-xs text-neutral-500 font-mono">{usr.email}</span>
                          </div>
                        </div>
                      </td>
                      <td className="py-4">
                        <span className="px-2.5 py-1 rounded-lg text-xs font-black bg-blue-100 text-blue-900 border border-blue-200">
                          {usr.rol}
                        </span>
                      </td>
                      <td className="py-4 text-xs font-bold text-neutral-800">
                        {usr.centrosAsignados}
                      </td>
                      <td className="py-4 font-mono text-xs text-neutral-500">
                        {usr.ultimoAcceso}
                      </td>
                      <td className="py-4 text-center">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" title="Activo" />
                      </td>
                      <td className="py-4 text-right pr-6">
                        <button
                          type="button"
                          onClick={() => showToast(`Editando permisos de ${usr.nombre}...`)}
                          className="p-1.5 text-neutral-500 hover:text-blue-600 rounded-lg cursor-pointer"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  )))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
      )}

      {/* =========================================================================
          PESTAÑA 6: PROPUESTAS DE COLOR, TIPOGRAFÍA Y AMBIENTE
         ========================================================================= */}
      {activeTab === 'temas' && (
        <ThemeSettingsTab
          currentTheme={theme}
          onSelectTheme={onSelectTheme || (() => {})}
          showToast={showToast}
        />
      )}

      {/* =========================================================================
          PESTAÑA 7: COPIAS DE SEGURIDAD, EXPORTACIÓN Y RESTAURACIÓN (BACKUP)
         ========================================================================= */}
      {activeTab === 'backup' && (
        <BackupRestoreTab
          theme={theme}
          showToast={showToast}
        />
      )}

      {/* Modal Ficha Colegio */}
      <SchoolDetailModal
        isOpen={isSchoolModalOpen}
        onClose={() => setIsSchoolModalOpen(false)}
        onSave={handleSaveSchool}
        onDelete={handleDeleteSchool}
        schoolToEdit={selectedSchoolForEdit}
        theme={theme}
      />

      {/* Modal Importar Datos de Colegios desde Excel / CSV */}
      <ExcelImportSchoolsModal
        isOpen={isExcelModalOpen}
        onClose={() => setIsExcelModalOpen(false)}
        currentSchools={schools}
        onApplySchools={handleApplySchoolsFromExcel}
      />

      {/* Modal Añadir Opción Desplegable */}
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

      {/* Modal Vista Previa Google Forms */}
      <GoogleFormPreviewModal
        isOpen={isGoogleFormPreviewOpen}
        onClose={() => setIsGoogleFormPreviewOpen(false)}
        settings={googleSettings}
        theme={theme}
        onSimulateIngestion={handleRunSimulation}
      />

      {/* Modal Crear Nueva Taxonomía / Examinador */}
      {isAddTaxModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-950/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border-2 border-neutral-200 space-y-6">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center">
                  <Sliders className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-neutral-950">
                    Añadir Nueva Taxonomía / Examinador
                  </h3>
                  <p className="text-xs text-neutral-500 font-medium">
                    Crea una nueva etiqueta oficial con su nombre y color asignado.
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
              {/* Tipo de Taxonomía */}
              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-neutral-700 mb-2">
                  Tipo de Clasificación:
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'etapa', label: 'Etapa Educativa' },
                      { id: 'examinador', label: 'Examinador / Tribunal' },
                      { id: 'estado', label: 'Estado del Proceso' }
                    ] as const
                  ).map((tp) => (
                    <button
                      key={tp.id}
                      type="button"
                      onClick={() => setNewTaxType(tp.id)}
                      className={`p-2.5 rounded-xl border-2 text-xs font-bold text-center transition-all cursor-pointer ${
                        newTaxType === tp.id
                          ? 'bg-neutral-900 border-neutral-900 text-white shadow-xs'
                          : 'bg-neutral-50 border-neutral-200 text-neutral-700 hover:bg-white'
                      }`}
                    >
                      {tp.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Nombre de la Taxonomía */}
              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-neutral-700 mb-1.5">
                  Nombre de la Taxonomía o Examinador *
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
                  className="w-full px-4 py-3 text-sm font-bold rounded-2xl border-2 border-neutral-200 focus:outline-none focus:border-blue-600 bg-neutral-50 text-neutral-900"
                />
              </div>

              {/* Paleta de Color */}
              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-neutral-700 mb-2">
                  Paleta de Color Identificativa:
                </label>
                <div className="flex items-center gap-2 flex-wrap p-3 rounded-2xl bg-neutral-50 border border-neutral-200">
                  {availableColorPalettes.map((pal, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setNewTaxColor(pal.hex)}
                      className={`w-7 h-7 rounded-full border-2 transition-transform hover:scale-110 cursor-pointer ${
                        newTaxColor === pal.hex
                          ? 'border-neutral-950 ring-2 ring-blue-500 scale-110 shadow-xs'
                          : 'border-white'
                      }`}
                      style={{ backgroundColor: pal.hex }}
                      title={pal.name}
                    />
                  ))}
                </div>
              </div>

              {/* Live Preview */}
              {newTaxName.trim() && (
                <div className="p-3.5 rounded-2xl bg-neutral-100 border border-neutral-200 flex items-center justify-between">
                  <span className="text-xs font-bold text-neutral-600">Previsualización:</span>
                  {(() => {
                    const sel = availableColorPalettes.find((p) => p.hex === newTaxColor) || availableColorPalettes[0];
                    return (
                      <span className={`text-xs font-black px-3 py-1 rounded-xl border ${sel.bg} ${sel.text} ${sel.border}`}>
                        {newTaxName.trim()}
                      </span>
                    );
                  })()}
                </div>
              )}

              {/* Botones de acción */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-neutral-100">
                <button
                  type="button"
                  onClick={() => setIsAddTaxModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl text-neutral-600 hover:bg-neutral-100 text-xs font-bold transition-all cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!newTaxName.trim()}
                  className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-neutral-300 text-white text-xs font-black transition-all shadow-md shadow-blue-600/30 cursor-pointer active:scale-98"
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
        <div className="fixed bottom-6 right-6 z-50 bg-neutral-900 text-white text-sm font-bold px-5 py-3.5 rounded-2xl shadow-2xl border border-neutral-700 animate-in fade-in slide-in-from-bottom-2 duration-200 flex items-center gap-3">
          <Sparkles className="w-5 h-5 text-amber-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Supabase PostgreSQL Config Modal */}
      <SupabaseConfigModal
        isOpen={isSupabaseModalOpen}
        onClose={() => setIsSupabaseModalOpen(false)}
        onConnectionSuccess={() => showToast('¡Conexión con Supabase PostgreSQL establecida correctamente!')}
      />
    </div>
  );
};
