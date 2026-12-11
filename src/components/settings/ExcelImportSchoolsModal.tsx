import React, { useState, useRef } from 'react';
import * as XLSX from 'xlsx';
import {
  FileSpreadsheet,
  Upload,
  ClipboardPaste,
  CheckCircle2,
  AlertCircle,
  X,
  Download,
  Sparkles,
  ArrowRight,
  RefreshCw,
  Building2,
  Trash2,
  FileCheck
} from 'lucide-react';
import { SchoolRecord, INITIAL_SCHOOLS } from '../../data/settingsMock';
import { normalizeSchoolZone } from '../../utils/fundacionStorage';
import { VacancyEtapa } from '../../types';

interface ExcelImportSchoolsModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentSchools: SchoolRecord[];
  onApplySchools: (updatedSchools: SchoolRecord[]) => void;
}

interface ParsedRow {
  codigo?: string;
  nombre?: string;
  ciudad?: string;
  provincia?: string;
  comunidadAutonoma?: string;
  zona?: string;
  direccion?: string;
  telefono?: string;
  tutorRrhhNombre?: string;
  tutorRrhhEmail?: string;
  etapas?: string;
  totalDocentes?: number;
  driveFolderUrl?: string;
  [key: string]: any;
}

// Datos de referencia oficiales de Fundación Educativa Consolación
const CONSOLACION_MASTER_DATA: SchoolRecord[] = INITIAL_SCHOOLS;

export const ExcelImportSchoolsModal: React.FC<ExcelImportSchoolsModalProps> = ({
  isOpen,
  onClose,
  currentSchools,
  onApplySchools
}) => {
  const [activeTab, setActiveTab] = useState<'upload' | 'paste' | 'preset'>('upload');
  const [pastedText, setPastedText] = useState('');
  const [parsedRows, setParsedRows] = useState<ParsedRow[]>([]);
  const [importMode, setImportMode] = useState<'update' | 'replace'>('update');
  const [fileName, setFileName] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successCount, setSuccessCount] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  // Normalizador de claves de encabezado para mapeo flexible
  const normalizeHeaderKey = (header: string): string => {
    const clean = header
      .toLowerCase()
      .trim()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    if (/^(cod|codigo|id|num|numero|n[ºo])/i.test(clean)) return 'codigo';
    if (/^(nombre|colegio|centro|denominacion|nombre del centro)/i.test(clean)) return 'nombre';
    if (/^(ciudad|municipio|localidad|poblacion)/i.test(clean)) return 'ciudad';
    if (/^(provincia)/i.test(clean)) return 'provincia';
    if (/^(comunidad|ccaa|autonomia|comunidad autonoma)/i.test(clean)) return 'comunidadAutonoma';
    if (/^(zona|region|area)/i.test(clean)) return 'zona';
    if (/^(direccion|domicilio|calle|ubicacion|dir)/i.test(clean)) return 'direccion';
    if (/^(tel|telefono|telf|tfno|contacto)/i.test(clean)) return 'telefono';
    if (/(tutor|responsable|rrhh.*nom|nom.*rrhh|coordinador)/i.test(clean)) return 'tutorRrhhNombre';
    if (/(email|correo|mail)/i.test(clean)) return 'tutorRrhhEmail';
    if (/(etapa|ensenanza|nivel|oferta)/i.test(clean)) return 'etapas';
    if (/(docente|profesor|plantilla|total)/i.test(clean)) return 'totalDocentes';
    if (/(drive|enlace|carpeta|url)/i.test(clean)) return 'driveFolderUrl';

    return clean;
  };

  // Parsea un array de objetos crudos de SheetJS a ParsedRow
  const processRawData = (rawList: Record<string, any>[]) => {
    if (!rawList || rawList.length === 0) {
      setErrorMsg('El archivo o texto no contiene filas de datos válidas.');
      return;
    }

    const processed: ParsedRow[] = rawList.map((row) => {
      const item: ParsedRow = {};
      Object.entries(row).forEach(([key, val]) => {
        const mappedKey = normalizeHeaderKey(key);
        if (val !== undefined && val !== null) {
          item[mappedKey] = String(val).trim();
        }
      });
      return item;
    });

    setParsedRows(processed);
    setErrorMsg(null);
  };

  // Manejador de subida de archivo .xlsx, .xls, .csv
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setErrorMsg(null);

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const data = new Uint8Array(evt.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const json = XLSX.utils.sheet_to_json<Record<string, any>>(worksheet, { defval: '' });
        
        if (json.length === 0) {
          setErrorMsg('La hoja de cálculo está vacía o no tiene cabeceras legibles.');
          return;
        }

        processRawData(json);
      } catch (err: any) {
        setErrorMsg('Error al leer el archivo Excel: ' + (err.message || 'formato no reconocido.'));
      }
    };
    reader.readAsArrayBuffer(file);
  };

  // Parsear texto pegado desde Excel (separado por tabuladores TSV o comas CSV)
  const handleParsePastedText = () => {
    if (!pastedText.trim()) {
      setErrorMsg('Por favor, pega el contenido copiado de tu hoja de Excel.');
      return;
    }

    try {
      const lines = pastedText.trim().split(/\r?\n/).filter(l => l.trim().length > 0);
      if (lines.length < 1) {
        setErrorMsg('No se detectaron filas válidas en el texto.');
        return;
      }

      // Detectar delimitador (tabulador \t o punto y coma ; o coma ,)
      const firstLine = lines[0];
      const delimiter = firstLine.includes('\t') ? '\t' : firstLine.includes(';') ? ';' : ',';

      const headers = firstLine.split(delimiter).map(h => h.trim().replace(/^["']|["']$/g, ''));
      const rows: Record<string, any>[] = [];

      for (let i = 1; i < lines.length; i++) {
        const parts = lines[i].split(delimiter).map(p => p.trim().replace(/^["']|["']$/g, ''));
        const rowObj: Record<string, any> = {};
        headers.forEach((h, idx) => {
          rowObj[h] = parts[idx] || '';
        });
        rows.push(rowObj);
      }

      if (rows.length === 0) {
        setErrorMsg('Debes incluir al menos la fila de cabecera y una fila con datos de colegios.');
        return;
      }

      processRawData(rows);
    } catch (err: any) {
      setErrorMsg('Error al interpretar las celdas pegadas: ' + err.message);
    }
  };

  // Convertir string de etapas a array de VacancyEtapa
  const parseEtapas = (etapasStr?: string): VacancyEtapa[] => {
    if (!etapasStr || !etapasStr.trim()) return ['INF', 'PRIM', 'SEC', 'PAS'];

    const validEtapas: VacancyEtapa[] = [];
    const upper = etapasStr.toUpperCase();

    if (upper.includes('0-3') || upper.includes('03') || upper.includes('AULA')) validEtapas.push('AULA_03');
    if (upper.includes('INF')) validEtapas.push('INF');
    if (upper.includes('PRIM')) validEtapas.push('PRIM');
    if (upper.includes('SEC') || upper.includes('ESO')) validEtapas.push('SEC');
    if (upper.includes('BACH')) validEtapas.push('BACH');
    if (upper.includes('CFGM') || upper.includes('MEDIO')) validEtapas.push('CFGM');
    if (upper.includes('FP') || upper.includes('SUPERIOR')) validEtapas.push('FP');
    if (upper.includes('PAS')) validEtapas.push('PAS');

    return validEtapas.length > 0 ? validEtapas : ['INF', 'PRIM', 'SEC', 'PAS'];
  };

  // Cargar datos predefinidos de Fundación Consolación
  const handleLoadMasterPreset = () => {
    const asParsed: ParsedRow[] = CONSOLACION_MASTER_DATA.map(c => ({
      codigo: c.codigo,
      nombre: c.nombre,
      ciudad: c.ciudad,
      provincia: c.provincia,
      comunidadAutonoma: c.comunidadAutonoma,
      zona: c.zona,
      direccion: c.direccion,
      telefono: c.telefono,
      tutorRrhhNombre: c.tutorRrhhNombre,
      tutorRrhhEmail: c.tutorRrhhEmail,
      etapas: (c.etapasImpartidas || []).join(', '),
      totalDocentes: c.totalDocentes,
      driveFolderUrl: c.driveFolderUrl
    }));
    setParsedRows(asParsed);
    setFileName('Datos_Oficiales_Fundacion_Consolacion_18_Colegios.xlsx');
    setErrorMsg(null);
  };

  // Generar y descargar la plantilla Excel vacía / de ejemplo
  const handleDownloadTemplate = () => {
    const templateData = currentSchools.map((s) => ({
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
      'Etapas (INF, PRIM, SEC, BACH, PAS...)': (s.etapasImpartidas || []).join(', ') || 'INF, PRIM, SEC, PAS',
      'Total Docentes': s.totalDocentes || 40,
      'Carpeta Drive': s.driveFolderUrl || ''
    }));

    const worksheet = XLSX.utils.json_to_sheet(templateData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Colegios');
    XLSX.writeFile(workbook, 'Plantilla_Colegios_Consolacion.xlsx');
  };

  // Aplicar los datos a las fichas
  const handleApply = () => {
    if (parsedRows.length === 0) {
      setErrorMsg('No hay datos para aplicar.');
      return;
    }

    let updatedList: SchoolRecord[] = [];

    if (importMode === 'update') {
      // Cruzar y actualizar por Código (ej. "01", "1") o por Nombre aproximado
      updatedList = currentSchools.map((school) => {
        const match = parsedRows.find((row) => {
          if (row.codigo) {
            const padA = school.codigo.replace(/\D/g, '').padStart(2, '0');
            const padB = String(row.codigo).replace(/\D/g, '').padStart(2, '0');
            if (padA && padB && padA === padB) return true;
            if (school.codigo.toLowerCase().trim() === String(row.codigo).toLowerCase().trim()) return true;
          }
          if (row.nombre) {
            const nA = school.nombre.toLowerCase().replace(/[^a-z0-9]/g, '');
            const nB = String(row.nombre).toLowerCase().replace(/[^a-z0-9]/g, '');
            if (nA.includes(nB) || nB.includes(nA)) return true;
          }
          return false;
        });

        if (!match) return school;

        return {
          ...school,
          nombre: match.nombre ? String(match.nombre).trim() : school.nombre,
          ciudad: match.ciudad ? String(match.ciudad).trim() : school.ciudad,
          provincia: match.provincia ? String(match.provincia).trim() : school.provincia,
          comunidadAutonoma: match.comunidadAutonoma ? String(match.comunidadAutonoma).trim() : school.comunidadAutonoma,
          zona: normalizeSchoolZone(match.zona || school.zona, school.codigo, match.ciudad || school.ciudad),
          direccion: match.direccion ? String(match.direccion).trim() : school.direccion,
          telefono: match.telefono ? String(match.telefono).trim() : school.telefono,
          tutorRrhhNombre: match.tutorRrhhNombre ? String(match.tutorRrhhNombre).trim() : school.tutorRrhhNombre,
          tutorRrhhEmail: match.tutorRrhhEmail ? String(match.tutorRrhhEmail).trim() : school.tutorRrhhEmail,
          etapasImpartidas: match.etapas ? parseEtapas(match.etapas) : school.etapasImpartidas,
          driveFolderUrl: match.driveFolderUrl ? String(match.driveFolderUrl).trim() : school.driveFolderUrl,
          totalDocentes: match.totalDocentes ? Number(match.totalDocentes) || school.totalDocentes : school.totalDocentes
        };
      });

      // Añadir cualquier fila de Excel que sea un colegio nuevo
      parsedRows.forEach((row, idx) => {
        const alreadyExists = updatedList.some((s) => {
          const padA = s.codigo.replace(/\D/g, '').padStart(2, '0');
          const padB = String(row.codigo || '').replace(/\D/g, '').padStart(2, '0');
          return (padA && padB && padA === padB) || s.nombre.toLowerCase() === String(row.nombre || '').toLowerCase();
        });

        if (!alreadyExists && (row.nombre || row.codigo)) {
          const newCode = row.codigo ? String(row.codigo).trim() : String(updatedList.length + 1).padStart(2, '0');
          const city = row.ciudad ? String(row.ciudad).trim() : 'España';
          updatedList.push({
            id: `col-custom-${Date.now()}-${idx}`,
            codigo: newCode,
            nombre: row.nombre ? String(row.nombre).trim() : `Colegio ${newCode}`,
            ciudad: city,
            provincia: row.provincia ? String(row.provincia).trim() : 'Castellón',
            comunidadAutonoma: row.comunidadAutonoma ? String(row.comunidadAutonoma).trim() : 'Comunidad Valenciana',
            zona: normalizeSchoolZone(row.zona, newCode, city),
            direccion: row.direccion ? String(row.direccion).trim() : '',
            telefono: row.telefono ? String(row.telefono).trim() : '',
            tutorRrhhNombre: row.tutorRrhhNombre ? String(row.tutorRrhhNombre).trim() : '',
            tutorRrhhEmail: row.tutorRrhhEmail ? String(row.tutorRrhhEmail).trim() : '',
            etapasImpartidas: parseEtapas(row.etapas),
            driveFolderUrl: row.driveFolderUrl ? String(row.driveFolderUrl).trim() : '',
            totalDocentes: Number(row.totalDocentes) || 35,
            activo: true
          });
        }
      });
    } else {
      // Reemplazo completo
      updatedList = parsedRows.map((row, idx) => {
        const cod = row.codigo ? String(row.codigo).trim() : String(idx + 1).padStart(2, '0');
        const city = row.ciudad ? String(row.ciudad).trim() : '';
        return {
          id: `col-imported-${idx + 1}`,
          codigo: cod,
          nombre: row.nombre ? String(row.nombre).trim() : `Colegio Consolación ${cod}`,
          ciudad: city,
          provincia: row.provincia ? String(row.provincia).trim() : '',
          comunidadAutonoma: row.comunidadAutonoma ? String(row.comunidadAutonoma).trim() : '',
          zona: normalizeSchoolZone(row.zona, cod, city),
          direccion: row.direccion ? String(row.direccion).trim() : '',
          telefono: row.telefono ? String(row.telefono).trim() : '',
          tutorRrhhNombre: row.tutorRrhhNombre ? String(row.tutorRrhhNombre).trim() : '',
          tutorRrhhEmail: row.tutorRrhhEmail ? String(row.tutorRrhhEmail).trim() : '',
          etapasImpartidas: parseEtapas(row.etapas),
          driveFolderUrl: row.driveFolderUrl ? String(row.driveFolderUrl).trim() : '',
          totalDocentes: Number(row.totalDocentes) || 35,
          activo: true
        };
      });
    }

    onApplySchools(updatedList);
    setSuccessCount(updatedList.length);
    setTimeout(() => {
      onClose();
    }, 1200);
  };

  return (
    <div className="fixed inset-0 z-50 bg-neutral-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-4xl w-full my-6 shadow-2xl border-2 border-neutral-200 animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[92vh] overflow-hidden">
        {/* Cabecera */}
        <div className="px-6 py-5 bg-gradient-to-r from-emerald-800 via-teal-900 to-slate-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center border border-white/20">
              <FileSpreadsheet className="w-6 h-6 text-emerald-300" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-black tracking-tight flex items-center gap-2">
                Importar Datos de Colegios desde Excel
                <span className="text-[10px] bg-emerald-500/30 text-emerald-200 border border-emerald-400/30 px-2 py-0.5 rounded-full font-bold uppercase tracking-wider">
                  XLSX / CSV / Portapapeles
                </span>
              </h2>
              <p className="text-xs text-emerald-100/80 mt-0.5">
                Rellena automáticamente las fichas de los colegios (direcciones, teléfonos, tutores RRHH y etapas)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            title="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Barra de pestañas */}
        <div className="px-6 pt-4 pb-2 bg-neutral-50 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('upload')}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold flex items-center gap-2 transition-all cursor-pointer ${
                activeTab === 'upload'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'bg-white text-neutral-600 hover:bg-neutral-100 border border-neutral-200'
              }`}
            >
              <Upload className="w-4 h-4" />
              <span>Subir Archivo Excel (.xlsx / .csv)</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('paste')}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold flex items-center gap-2 transition-all cursor-pointer ${
                activeTab === 'paste'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'bg-white text-neutral-600 hover:bg-neutral-100 border border-neutral-200'
              }`}
            >
              <ClipboardPaste className="w-4 h-4" />
              <span>Pegar Celdas de Excel</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('preset');
                handleLoadMasterPreset();
              }}
              className={`px-3 py-2 rounded-xl text-xs sm:text-sm font-extrabold flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'preset'
                  ? 'bg-brand-700 text-white shadow-xs'
                  : 'bg-white text-brand-800 hover:bg-brand-50 border border-brand-200'
              }`}
              title="Cargar los 17 colegios oficiales y la Sede de Fundación Consolación con datos completos"
            >
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>Datos Completos Consolación (17 Colegios + Sede)</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-neutral-300 text-neutral-700 hover:bg-neutral-100 text-xs font-bold transition-all shadow-2xs cursor-pointer ml-auto"
            title="Descargar una plantilla con las columnas exactas preparadas"
          >
            <Download className="w-3.5 h-3.5 text-neutral-600" />
            <span>Descargar Plantilla (.xlsx)</span>
          </button>
        </div>

        {/* Contenido principal según pestaña */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {errorMsg && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 flex items-start gap-3 text-rose-800 text-xs">
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Aviso en la importación:</p>
                <p>{errorMsg}</p>
              </div>
            </div>
          )}

          {successCount !== null && (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-300 flex items-center gap-3 text-emerald-800 text-sm font-bold animate-in fade-in">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
              <span>¡Fichas actualizadas con éxito! Se han sincronizado {successCount} colegios.</span>
            </div>
          )}

          {/* TAB 1: Subir Archivo Excel */}
          {activeTab === 'upload' && (
            <div className="space-y-4">
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-emerald-300 hover:border-emerald-500 bg-emerald-50/40 hover:bg-emerald-50/70 transition-all rounded-3xl p-8 text-center cursor-pointer group"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx, .xls, .csv"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <div className="w-14 h-14 rounded-2xl bg-white shadow-xs border border-emerald-200 flex items-center justify-center mx-auto mb-3 group-hover:scale-105 transition-transform">
                  <FileSpreadsheet className="w-8 h-8 text-emerald-600" />
                </div>
                <h3 className="text-base font-black text-neutral-900 mb-1">
                  Arrastra tu archivo Excel aquí o haz clic para seleccionarlo
                </h3>
                <p className="text-xs text-neutral-500 max-w-md mx-auto">
                  Formatos soportados: <strong>.xlsx</strong>, <strong>.xls</strong> o <strong>.csv</strong>. Reconoce automáticamente columnas como Código, Nombre, Dirección, Teléfono, Tutor RRHH, Email y Etapas.
                </p>
                {fileName && (
                  <div className="mt-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold border border-emerald-300">
                    <FileCheck className="w-4 h-4 text-emerald-700" />
                    <span>Archivo cargado: {fileName}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: Pegar Celdas de Excel */}
          {activeTab === 'paste' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-neutral-700">
                  Pega aquí las filas y columnas copiadas directamente de Excel (Ctrl + V):
                </label>
                <span className="text-[11px] text-neutral-400 font-medium">
                  Detecta automáticamente separadores de celdas
                </span>
              </div>
              <textarea
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                placeholder={`Código\tNombre Colegio\tDirección\tTeléfono\tTutor RRHH\tEmail Tutor\tEtapas\n01\tColegio "Puertolas Pardo"-L'Alcora\tCarrer de les Eres, 12\t964 36 01 54\tMaría José Martí\trrhh.alcora@colegiosconsolacion.com\tINF, PRIM, SEC\n02\tColegio Ntra. Sra. Consolación-Benicarlo\tCarrer Dolors, 14\t964 47 12 30\tVicente Forcadell\trrhh.benicarlo@colegiosconsolacion.com\tAULA_03, INF, PRIM, SEC`}
                rows={7}
                className="w-full px-4 py-3 text-xs font-mono rounded-2xl border-2 border-neutral-300 focus:border-emerald-600 bg-neutral-50/50 text-neutral-900 focus:bg-white focus:outline-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPastedText('')}
                  className="px-3 py-2 text-xs font-bold text-neutral-500 hover:text-neutral-800"
                >
                  Limpiar texto
                </button>
                <button
                  type="button"
                  onClick={handleParsePastedText}
                  className="px-5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-xs cursor-pointer active:scale-98"
                >
                  <ArrowRight className="w-4 h-4" />
                  <span>Interpretar y Ver Vista Previa</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: Datos Maestros */}
          {activeTab === 'preset' && (
            <div className="p-4 rounded-2xl bg-brand-50/60 border border-brand-200 flex items-start gap-3">
              <Sparkles className="w-5 h-5 text-brand-600 shrink-0 mt-0.5" />
              <div className="text-xs text-brand-900 space-y-1">
                <p className="font-extrabold">Datos oficiales precargados de la Fundación Educativa Consolación</p>
                <p>
                  Hemos cargado la información oficial de los 18 centros educativos con sus direcciones exactas, teléfonos oficiales de centralita, nombres de tutores de RRHH, correos institucionales y oferta de etapas educativas. Puedes revisarlos en la tabla inferior y pulsar <strong>"Cargar e incorporar a las fichas"</strong>.
                </p>
              </div>
            </div>
          )}

          {/* VISTA PREVIA DE FILAS RECONOCIDAS */}
          {parsedRows.length > 0 && (
            <div className="space-y-3 pt-2 border-t border-neutral-200">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-black text-sm text-neutral-900">
                    Vista previa de datos ({parsedRows.length} filas detectadas)
                  </span>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                    Listo para aplicar
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <label className="text-xs font-bold text-neutral-600 flex items-center gap-1.5">
                    Modo:
                    <select
                      value={importMode}
                      onChange={(e) => setImportMode(e.target.value as any)}
                      className="px-2.5 py-1 text-xs font-bold rounded-lg border border-neutral-300 bg-white text-neutral-800"
                    >
                      <option value="update">Actualizar / Rellenar fichas existentes</option>
                      <option value="replace">Reemplazar lista completa de fichas</option>
                    </select>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setParsedRows([]);
                      setFileName(null);
                    }}
                    className="p-1 text-neutral-400 hover:text-neutral-700"
                    title="Descartar vista previa"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Tabla scrollable con vista previa */}
              <div className="border border-neutral-200 rounded-2xl overflow-hidden max-h-72 overflow-y-auto bg-white shadow-2xs">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-neutral-100 text-neutral-700 font-extrabold sticky top-0 z-10 border-b border-neutral-200">
                    <tr>
                      <th className="py-2 px-3 w-14">Cód.</th>
                      <th className="py-2 px-3">Colegio</th>
                      <th className="py-2 px-3">Dirección</th>
                      <th className="py-2 px-3">Teléfono</th>
                      <th className="py-2 px-3">Tutor / Resp. RRHH</th>
                      <th className="py-2 px-3">Email RRHH</th>
                      <th className="py-2 px-3">Etapas</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {parsedRows.map((row, idx) => (
                      <tr key={idx} className="hover:bg-neutral-50/70 transition-colors">
                        <td className="py-2 px-3 font-mono font-bold text-neutral-800">
                          {row.codigo || String(idx + 1).padStart(2, '0')}
                        </td>
                        <td className="py-2 px-3 font-bold text-neutral-900">
                          {row.nombre || '—'}
                          {row.ciudad && (
                            <span className="block text-[10px] text-neutral-500 font-normal">
                              {row.ciudad} {row.provincia ? `(${row.provincia})` : ''}
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-3 text-neutral-600 max-w-[180px] truncate" title={row.direccion}>
                          {row.direccion || <span className="text-neutral-400 italic">Sin dirección</span>}
                        </td>
                        <td className="py-2 px-3 text-neutral-700 font-mono">
                          {row.telefono || <span className="text-neutral-400 italic">—</span>}
                        </td>
                        <td className="py-2 px-3 text-neutral-800 font-semibold">
                          {row.tutorRrhhNombre || <span className="text-neutral-400 italic">Sin asignar</span>}
                        </td>
                        <td className="py-2 px-3 text-neutral-600 font-mono text-[11px] truncate max-w-[160px]" title={row.tutorRrhhEmail}>
                          {row.tutorRrhhEmail || <span className="text-neutral-400 italic">—</span>}
                        </td>
                        <td className="py-2 px-3 text-[11px] text-brand-700 font-medium">
                          {row.etapas || 'INF, PRIM, SEC'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-neutral-100 border-t border-neutral-200 flex items-center justify-between shrink-0">
          <div className="text-xs text-neutral-500 flex items-center gap-1.5">
            <Building2 className="w-4 h-4 text-neutral-400" />
            <span>Fichas actuales en el sistema: <strong>{currentSchools.length} centros</strong></span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-neutral-600 hover:text-neutral-900 font-bold text-xs sm:text-sm hover:bg-neutral-200 transition-colors cursor-pointer"
            >
              Cancelar
            </button>

            <button
              type="button"
              disabled={parsedRows.length === 0}
              onClick={handleApply}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-black transition-all shadow-md active:scale-98 cursor-pointer ${
                parsedRows.length > 0
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/20'
                  : 'bg-neutral-300 text-neutral-500 cursor-not-allowed'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Cargar e incorporar a las fichas ({parsedRows.length})</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
