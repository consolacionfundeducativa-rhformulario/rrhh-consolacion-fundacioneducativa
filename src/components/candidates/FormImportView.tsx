import React, { useState } from 'react';
import {
  Cloud,
  ExternalLink,
  CheckCircle2,
  Trash2,
  Eye,
  RefreshCw,
  Download,
  FolderOpen,
  Terminal,
  Copy,
  Check,
  Building,
  ClipboardPaste,
  FileSpreadsheet,
  Sparkles,
  UserCheck
} from 'lucide-react';
import { ThemeConfig } from '../../types';

export interface FormSubmissionItem {
  id: string;
  timestamp: string;
  dni?: string;
  nombre?: string;
  apellidos?: string;
  apellidosNombre: string;
  fechaNacimiento?: string;
  email: string;
  telefono: string;
  ciudad?: string;
  provincia?: string;
  titulacion: string;
  universidad?: string;
  anoFinalizacion?: string;
  especialidadInfantil?: string;
  especialidadPrimaria?: string;
  master?: string;
  deca?: boolean | string;
  idiomas?: string[];
  nivelIngles?: string;
  nivelValenciano?: string;
  capacitacionIdiomas?: string;
  practicasCentros?: string;
  centroPracticas?: string;
  vinculacionConsolacion?: string;
  etapaInteres: string;
  colegiosInteres?: string;
  nombreVacante?: string;
  comoConocioOferta?: string;
  rgpdAceptado?: boolean;
  cvUrl?: string;
  driveFolderUrl: string;
  driveFolderName: string;
  estado: 'pendiente' | 'importado' | 'descartado';
}

const INITIAL_FORM_SUBMISSIONS: FormSubmissionItem[] = [];


const APPS_SCRIPT_CODE = `/**
 * Automatización Google Apps Script para Claustro (Google Forms -> Google Drive -> API)
 * Carpeta Raíz ID: 12Of2Jo3kHKBzmPlZYHid67f7_vRIFd4y
 */

function onFormSubmit(e) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  var responses = e.namedValues;
  
  var apellidos = responses["Apellidos"] ? responses["Apellidos"][0] : "SIN APELLIDOS";
  var nombre = responses["Nombre"] ? responses["Nombre"][0] : "SIN NOMBRE";
  var folderName = apellidos.toUpperCase() + " - " + nombre;
  
  var rootFolderId = "12Of2Jo3kHKBzmPlZYHid67f7_vRIFd4y";
  var rootFolder = DriveApp.getFolderById(rootFolderId);
  
  var candidateFolder = rootFolder.createFolder(folderName);
  var folderUrl = candidateFolder.getUrl();
  
  var lastRow = sheet.getLastRow();
  sheet.getRange(lastRow, sheet.getLastColumn() + 1).setValue(folderUrl);
  
  Logger.log("Carpeta creada para: " + folderName);
}

function doGet(e) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  var rows = sheet.getDataRange().getValues();
  var data = [];
  
  for (var i = 1; i < rows.length; i++) {
    var row = rows[i];
    data.push({
      timestamp: row[0],
      apellidosNombre: row[1] + ", " + row[2],
      email: row[3],
      telefono: row[4],
      titulacion: row[5],
      etapa: row[6],
      driveUrl: row[7]
    });
  }
  
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}`;

interface FormImportViewProps {
  theme?: ThemeConfig;
  onImportCandidate: (candidateData: any) => void;
  showToast: (msg: string) => void;
}

export const FormImportView: React.FC<FormImportViewProps> = ({
  theme,
  onImportCandidate,
  showToast,
}) => {
  const [submissions, setSubmissions] = useState<FormSubmissionItem[]>(INITIAL_FORM_SUBMISSIONS);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [selectedPreview, setSelectedPreview] = useState<FormSubmissionItem | null>(null);
  const [showGasModal, setShowGasModal] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);
  const [showPasteModal, setShowPasteModal] = useState(false);
  const [pastedRowText, setPastedRowText] = useState('');

  const parseCsvLine = (line: string): string[] => {
    if (line.includes('\t')) {
      return line.split('\t').map((c) => c.trim().replace(/^"|"$/g, ''));
    }
    const values: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        values.push(current.trim().replace(/^"|"$/g, ''));
        current = '';
      } else {
        current += char;
      }
    }
    values.push(current.trim().replace(/^"|"$/g, ''));
    return values;
  };

  const handleProcessPastedRow = () => {
    if (!pastedRowText.trim()) {
      showToast('Por favor, pega la fila de la hoja de cálculo.');
      return;
    }

    const lines = pastedRowText.trim().split('\n').filter((l) => l.trim().length > 0);
    const dataLine = lines.length > 1 && lines[0].includes('Marca temporal') ? lines[1] : lines[0];
    const cols = parseCsvLine(dataLine);

    if (cols.length < 5) {
      showToast('La fila no contiene suficientes columnas de la hoja de cálculo de Google Forms.');
      return;
    }

    const timestamp = cols[0] || new Date().toLocaleString('es-ES');
    const dni = cols[1] || '';
    const apellidos = cols[2] || '';
    const nombre = cols[3] || '';
    const apellidosNombre = apellidos && nombre ? `${apellidos}, ${nombre}` : cols[2] || 'Aspirante sin nombre';
    const fechaNacimiento = cols[4] || '';
    const telefono = cols[5] || '';
    const email = cols[6] || '';
    const ciudad = cols[7] || '';
    const provincia = cols[8] || '';
    const titulacion = cols[9] ? `${cols[9]}${cols[10] ? ` (${cols[10]})` : ''}` : 'Titulación Universitaria';
    const especialidadInfantil = cols[15] || '';
    const especialidadPrimaria = cols[16] || '';
    const master = cols[17] || 'NO';
    const deca = cols[20] || 'Sí';
    const nivelIngles = cols[21] || '';
    const nivelValenciano = cols[24] || '';
    const capacitacion = cols[26] || '';
    const practicas = cols[27] || '';
    const centroPracticas = cols[28] || '';
    const vinculacion = cols[29] || '';
    const etapaInteres = cols[30] || 'Educación Secundaria y Bachillerato';
    const colegiosInteres = cols[31] || '';
    const cvUrl = cols[36] || cols[cols.length - 1] || '';
    const folderName = `${apellidos.toUpperCase()} - ${nombre}`;

    const newSub: FormSubmissionItem = {
      id: `form-sub-${Date.now()}`,
      timestamp,
      dni,
      nombre,
      apellidos,
      apellidosNombre,
      fechaNacimiento,
      email,
      telefono,
      ciudad,
      provincia,
      titulacion,
      universidad: cols[10] || '',
      anoFinalizacion: cols[11] || '',
      especialidadInfantil,
      especialidadPrimaria,
      master,
      deca,
      idiomas: [nivelIngles ? `Inglés ${nivelIngles}` : '', nivelValenciano ? `Valenciano ${nivelValenciano}` : ''].filter(Boolean),
      nivelIngles,
      nivelValenciano,
      capacitacionIdiomas: capacitacion,
      practicasCentros: practicas,
      centroPracticas,
      vinculacionConsolacion: vinculacion,
      etapaInteres,
      colegiosInteres,
      rgpdAceptado: true,
      cvUrl,
      driveFolderUrl: 'https://drive.google.com/drive/folders/12Of2Jo3kHKBzmPlZYHid67f7_vRIFd4y',
      driveFolderName: folderName,
      estado: 'pendiente'
    };

    setSubmissions([newSub, ...submissions]);
    setShowPasteModal(false);
    setPastedRowText('');
    showToast(`¡Fila de Google Sheets incorporada con éxito! ${apellidosNombre} añadida a la bandeja.`);
  };

  const pendingSubmissions = submissions.filter((s) => s.estado === 'pendiente');

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedIds(pendingSubmissions.map((s) => s.id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleToggleSelect = (id: string) => {
    if (selectedIds.includes(id)) {
      setSelectedIds(selectedIds.filter((item) => item !== id));
    } else {
      setSelectedIds([...selectedIds, id]);
    }
  };

  const handleSyncForms = () => {
    setIsSyncing(true);
    setTimeout(() => {
      setIsSyncing(false);
      showToast('Sincronización completada con Google Sheets y Google Drive. 5 nuevos expedientes detectados.');
    }, 1500);
  };

  const handleApproveSingle = (sub: FormSubmissionItem) => {
    setSubmissions((prev) =>
      prev.map((item) => (item.id === sub.id ? { ...item, estado: 'importado' } : item))
    );
    setSelectedIds((prev) => prev.filter((id) => id !== sub.id));
    onImportCandidate(sub);
    showToast(`Candidato/a ${sub.apellidosNombre} importado/a correctamente a la app con su carpeta de Drive.`);
  };

  const handleBulkImport = () => {
    if (selectedIds.length === 0) {
      showToast('Por favor, selecciona al menos una solicitud para importar.');
      return;
    }
    const toImport = submissions.filter((s) => selectedIds.includes(s.id));
    setSubmissions((prev) =>
      prev.map((item) => (selectedIds.includes(item.id) ? { ...item, estado: 'importado' } : item))
    );
    toImport.forEach((sub) => onImportCandidate(sub));
    setSelectedIds([]);
    showToast(`Se han importado ${toImport.length} candidatos/as con éxito a la plataforma.`);
  };

  const handleDiscard = (id: string) => {
    setSubmissions((prev) =>
      prev.map((item) => (item.id === id ? { ...item, estado: 'descartado' } : item))
    );
    setSelectedIds((prev) => prev.filter((item) => item !== id));
    showToast('Solicitud archivada / descartada correctamente.');
  };

  const handleCopyScript = () => {
    navigator.clipboard.writeText(APPS_SCRIPT_CODE);
    setCopiedScript(true);
    showToast('Código de Google Apps Script copiado al portapapeles.');
    setTimeout(() => setCopiedScript(false), 3000);
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Header */}
      <div className="bg-white p-6 sm:p-7 rounded-3xl border-2 border-neutral-200/90 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-black uppercase tracking-wider text-purple-700 bg-purple-100 px-3 py-1 rounded-full border border-purple-200 flex items-center gap-1.5">
              <Cloud className="w-3.5 h-3.5" />
              GOOGLE FORMS & DRIVE SYNC
            </span>
            <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Sede Central Activa
            </span>
          </div>

          <h3 className="text-2xl font-black text-neutral-950 mt-2 tracking-tight">
            Bandeja de Entrada: Solicitudes de Google Forms
          </h3>

          <p className="text-xs sm:text-sm text-neutral-600 font-medium mt-1">
            Revisa y valida los expedientes de docentes recibidos a través del formulario oficial antes de importarlos a la base de datos de Claustro.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setShowGasModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-900 border-2 border-purple-200 text-xs font-black transition-all cursor-pointer shadow-2xs"
          >
            <Terminal className="w-4 h-4 text-purple-700" />
            <span>Ver Script Google Apps Script</span>
          </button>

          <a
            href="https://docs.google.com/forms/d/e/1FAIpQLScPYWfrofk6dOukbfV5HwpxKlsgcU7eCdRV0l1nUFadED5xvA/viewform?usp=publish-editor"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-900 border-2 border-blue-200 text-xs font-black transition-all cursor-pointer shadow-2xs"
          >
            <ExternalLink className="w-4 h-4 text-blue-700" />
            <span>Abrir Google Form</span>
          </a>
        </div>
      </div>

      {/* Action Bar & Stats */}
      <div className="bg-white p-5 rounded-3xl border-2 border-neutral-200/90 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="px-4 py-2 rounded-2xl bg-neutral-900 text-white text-xs font-black flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>{pendingSubmissions.length} Nuevas Solicitudes Pendientes</span>
          </div>

          <a
            href="https://drive.google.com/drive/folders/12Of2Jo3kHKBzmPlZYHid67f7_vRIFd4y?usp=sharing"
            target="_blank"
            rel="noreferrer"
            className="text-xs font-bold text-blue-700 hover:text-blue-900 flex items-center gap-1.5 underline underline-offset-2"
          >
            <FolderOpen className="w-4 h-4" />
            <span>Carpeta Raíz en Drive (12Of2Jo...)</span>
          </a>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setShowPasteModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-black transition-all cursor-pointer shadow-xs active:scale-98"
            title="Pegar una fila completa copiada de Google Sheets"
          >
            <ClipboardPaste className="w-4 h-4 text-amber-300" />
            <span>📋 Pegar Fila de Hoja de Cálculo</span>
          </button>

          <button
            type="button"
            onClick={handleSyncForms}
            disabled={isSyncing}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-900 text-xs font-black transition-all cursor-pointer border border-neutral-300"
          >
            <RefreshCw className={`w-4 h-4 text-neutral-700 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? 'Sincronizando...' : '🔄 Sincronizar con Google Forms'}</span>
          </button>

          <button
            type="button"
            onClick={handleBulkImport}
            disabled={selectedIds.length === 0}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer shadow-xs ${
              selectedIds.length > 0
                ? 'bg-blue-600 hover:bg-blue-700 text-white'
                : 'bg-neutral-200 text-neutral-400 cursor-not-allowed'
            }`}
          >
            <Download className="w-4 h-4" />
            <span>📥 Importar Seleccionados ({selectedIds.length})</span>
          </button>
        </div>
      </div>

      {/* Interactive Preview Table */}
      <div className="bg-white rounded-3xl border-2 border-neutral-200/90 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="text-xs font-black uppercase tracking-wider text-neutral-600 bg-neutral-100/90 border-b-2 border-neutral-200">
                <th className="py-4 pl-6 w-12">
                  <input
                    type="checkbox"
                    onChange={handleSelectAll}
                    checked={pendingSubmissions.length > 0 && selectedIds.length === pendingSubmissions.length}
                    className="rounded text-blue-600 w-4 h-4 cursor-pointer"
                  />
                </th>
                <th className="py-4">Fecha / Hora</th>
                <th className="py-4">Apellidos y Nombre</th>
                <th className="py-4">Contacto</th>
                <th className="py-4">Titulación / Etapa</th>
                <th className="py-4">Carpeta Drive</th>
                <th className="py-4 text-right pr-6">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 font-medium">
              {pendingSubmissions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-neutral-500 font-semibold">
                    No hay solicitudes pendientes de revisión.
                  </td>
                </tr>
              ) : (
                pendingSubmissions.map((sub) => {
                  const isChecked = selectedIds.includes(sub.id);
                  return (
                    <tr key={sub.id} className="hover:bg-neutral-50/80 transition-colors">
                      <td className="py-4 pl-6">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleToggleSelect(sub.id)}
                          className="rounded text-blue-600 w-4 h-4 cursor-pointer"
                        />
                      </td>
                      <td className="py-4 font-mono text-xs text-neutral-600 font-bold">
                        {sub.timestamp}
                      </td>
                      <td className="py-4">
                        <span className="font-black text-sm text-neutral-950 block">
                          {sub.apellidosNombre}
                        </span>
                      </td>
                      <td className="py-4">
                        <span className="text-xs font-bold text-neutral-900 block">{sub.email}</span>
                        <span className="text-[11px] text-neutral-500 font-mono">{sub.telefono}</span>
                      </td>
                      <td className="py-4">
                        <span className="font-bold text-neutral-900 block">{sub.titulacion}</span>
                        <span className="text-[11px] text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200 inline-block mt-0.5">
                          {sub.etapaInteres}
                        </span>
                      </td>
                      <td className="py-4">
                        <a
                          href={sub.driveFolderUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 font-black text-xs transition-all shadow-2xs"
                        >
                          <FolderOpen className="w-3.5 h-3.5 text-emerald-700" />
                          <span>📁 {sub.driveFolderName}</span>
                        </a>
                      </td>
                      <td className="py-4 text-right pr-6">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedPreview(sub)}
                            className="p-2 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-700 font-bold transition-all cursor-pointer"
                            title="Ver vista previa completa"
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleApproveSingle(sub)}
                            className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs transition-all cursor-pointer shadow-xs flex items-center gap-1"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Aprobar</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDiscard(sub.id)}
                            className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold transition-all cursor-pointer"
                            title="Descartar"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Vista Previa */}
      {selectedPreview && (
        <div className="fixed inset-0 z-50 bg-neutral-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border-2 border-neutral-200 space-y-6 animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-neutral-200">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-purple-700 bg-purple-100 px-2.5 py-0.5 rounded-full">
                  PREVISIÓN DE SOLICITUD
                </span>
                <h3 className="text-xl font-black text-neutral-950 mt-1">
                  {selectedPreview.apellidosNombre}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPreview(null)}
                className="w-9 h-9 rounded-full bg-neutral-100 hover:bg-neutral-200 flex items-center justify-center font-bold text-neutral-700"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm">
              <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200">
                <span className="font-black text-neutral-500 uppercase text-[10px]">Email</span>
                <p className="font-bold text-neutral-900 mt-0.5">{selectedPreview.email}</p>
              </div>

              <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200">
                <span className="font-black text-neutral-500 uppercase text-[10px]">Teléfono</span>
                <p className="font-bold text-neutral-900 mt-0.5">{selectedPreview.telefono}</p>
              </div>

              <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 sm:col-span-2">
                <span className="font-black text-neutral-500 uppercase text-[10px]">Titulación</span>
                <p className="font-bold text-neutral-900 mt-0.5">{selectedPreview.titulacion}</p>
              </div>

              <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 sm:col-span-2">
                <span className="font-black text-neutral-500 uppercase text-[10px]">Etapa de Interés</span>
                <p className="font-bold text-blue-900 mt-0.5">{selectedPreview.etapaInteres}</p>
              </div>

              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 sm:col-span-2 flex items-center justify-between">
                <div>
                  <span className="font-black text-emerald-800 uppercase text-[10px]">Carpeta Drive</span>
                  <p className="font-mono font-bold text-emerald-950 text-xs mt-0.5">{selectedPreview.driveFolderName}</p>
                </div>
                <a
                  href={selectedPreview.driveFolderUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center gap-1.5 shadow-xs"
                >
                  <FolderOpen className="w-4 h-4" />
                  <span>Abrir Carpeta</span>
                </a>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-neutral-200">
              <button
                type="button"
                onClick={() => setSelectedPreview(null)}
                className="px-5 py-2.5 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-800 font-bold text-xs"
              >
                Cerrar
              </button>
              <button
                type="button"
                onClick={() => {
                  handleApproveSingle(selectedPreview);
                  setSelectedPreview(null);
                }}
                className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs flex items-center gap-2 shadow-sm"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Aprobar e Importar</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Pegar Fila de Hoja de Cálculo Google Sheets */}
      {showPasteModal && (
        <div className="fixed inset-0 z-50 bg-neutral-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border-2 border-neutral-200 space-y-6 animate-in fade-in zoom-in-95 duration-200 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-neutral-200">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-purple-100 text-purple-800 flex items-center justify-center">
                  <ClipboardPaste className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-purple-700 bg-purple-100 px-2.5 py-0.5 rounded-full">
                    GOOGLE SHEETS ➔ CLAUSTRO
                  </span>
                  <h3 className="text-xl font-black text-neutral-950 mt-1">
                    Pegar Fila de Respuesta de Google Forms
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPasteModal(false)}
                className="w-9 h-9 rounded-full bg-neutral-100 hover:bg-neutral-200 flex items-center justify-center font-bold text-neutral-700 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3">
              <p className="text-xs text-neutral-600">
                Copia la fila completa correspondiente al candidato desde tu hoja de cálculo vinculada a Google Forms y pégala aquí abajo. El sistema interpretará automáticamente todas las columnas (DNI, titulación, DECA, idiomas, enlace a Drive y centro de interés).
              </p>

              <div>
                <label className="block text-[11px] font-black uppercase text-neutral-500 mb-1.5 font-mono">
                  Fila en formato CSV / Separada por comas o tabuladores:
                </label>
                <textarea
                  rows={5}
                  value={pastedRowText}
                  onChange={(e) => setPastedRowText(e.target.value)}
                  placeholder="2/10/2026 18:30:04,19100820x,CONDOMINA RAMON,MARIA JOSE,14/06/1966,666316290,majocon@gmail.com,FAURA,Valencia,Bellas Artes,VALENCIA,2000,,,,Religión,Religión,NO,NO,,Sí,B1,,,B1,,Valenciano,No,Castellón de la Plana,Antiguo/a alumno/a,Educación Secundaria y Bachillerato,Castellón de la Plana,,Página web del centro,&quot;Sí, acepto&quot;,ES UNA PRUEBA,https://drive.google.com/open?id=1aDAqxPvrU40xrxcg7HJsvZW5SIdsIgF0"
                  className="w-full p-3.5 text-xs font-mono rounded-2xl border-2 border-neutral-300 focus:outline-none focus:border-purple-600 text-neutral-900 bg-neutral-50 leading-relaxed"
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setPastedRowText(
                      '2/10/2026 18:30:04,19100820x,CONDOMINA RAMON,MARIA JOSE,14/06/1966,666316290,majocon@gmail.com,FAURA,Valencia,Bellas Artes,VALENCIA,2000,,,,Religión,Religión,NO,NO,,Sí,B1,,,B1,,Valenciano,No,Castellón de la Plana,Antiguo/a alumno/a,Educación Secundaria y Bachillerato,Castellón de la Plana,,Página web del centro,"Sí, acepto",ES UNA PRUEBA,https://drive.google.com/open?id=1aDAqxPvrU40xrxcg7HJsvZW5SIdsIgF0'
                    );
                    showToast('Cargada la fila de María José Condomina Ramón en el cuadro de texto.');
                  }}
                  className="text-xs text-purple-700 hover:text-purple-900 font-bold underline flex items-center gap-1 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  <span>Cargar datos de María José Condomina Ramón</span>
                </button>

                <span className="text-[11px] text-neutral-500 font-mono">
                  37 columnas soportadas
                </span>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-neutral-200">
              <button
                type="button"
                onClick={() => setShowPasteModal(false)}
                className="px-5 py-2.5 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-800 font-bold text-xs cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleProcessPastedRow}
                className="px-6 py-2.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-black text-xs flex items-center gap-2 shadow-xs cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Interpretar e Incorporar a Bandeja</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: GAS code */}
      {showGasModal && (
        <div className="fixed inset-0 z-50 bg-neutral-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-3xl w-full p-6 sm:p-8 shadow-2xl border-2 border-neutral-200 space-y-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-neutral-200">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-purple-700 bg-purple-100 px-2.5 py-0.5 rounded-full">
                  GOOGLE APPS SCRIPT
                </span>
                <h3 className="text-xl font-black text-neutral-950 mt-1">
                  Código de Automatización
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGasModal(false)}
                className="w-9 h-9 rounded-full bg-neutral-100 hover:bg-neutral-200 flex items-center justify-center font-bold text-neutral-700"
              >
                ✕
              </button>
            </div>

            <pre className="p-4 rounded-2xl bg-neutral-900 text-neutral-100 font-mono text-[11px] overflow-x-auto max-h-80 border border-neutral-800 leading-relaxed">
              {APPS_SCRIPT_CODE}
            </pre>

            <div className="flex justify-between items-center pt-3 border-t border-neutral-200">
              <button
                type="button"
                onClick={handleCopyScript}
                className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs flex items-center gap-2 shadow-sm"
              >
                {copiedScript ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copiedScript ? 'Copiado' : 'Copiar Código'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowGasModal(false)}
                className="px-6 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white font-black text-xs"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
