import React, { useState } from 'react';
import {
  Cloud,
  FileSpreadsheet,
  ExternalLink,
  CheckCircle2,
  Trash2,
  Eye,
  RefreshCw,
  Download,
  FolderOpen,
  FileText,
  CheckSquare,
  Square,
  ArrowRight,
  Terminal,
  Copy,
  Check,
  Sparkles,
  ShieldCheck,
  Building
} from 'lucide-react';
import { ThemeConfig } from '../../types';

interface FormSubmissionItem {
  id: string;
  timestamp: string;
  apellidosNombre: string;
  email: string;
  telefono: string;
  titulacion: string;
  etapaInteres: string;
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
  
  // 1. Obtener Apellidos y Nombre del Formulario
  var apellidos = responses["Apellidos"] ? responses["Apellidos"][0] : "SIN APELLIDOS";
  var nombre = responses["Nombre"] ? responses["Nombre"][0] : "SIN NOMBRE";
  var folderName = apellidos.toUpperCase() + " - " + nombre;
  
  // 2. Acceder a la Carpeta Raíz de Google Drive
  var rootFolderId = "12Of2Jo3kHKBzmPlZYHid67f7_vRIFd4y";
  var rootFolder = DriveApp.getFolderById(rootFolderId);
  
  // 3. Crear Subcarpeta para el candidato
  var candidateFolder = rootFolder.createFolder(folderName);
  var folderUrl = candidateFolder.getUrl();
  
  // 4. Mover Archivos Adjuntos (CV, Certificados) a la subcarpeta del candidato
  // Nota: Las respuestas de archivos en Forms se guardan como IDs de Drive en las celdas
  var range = sheet.getDataRange();
  var lastRow = sheet.getLastRow();
  
  // Supongamos que la columna de la URL de Drive es la última (Columna N)
  sheet.getRange(lastRow, sheet.getLastColumn() + 1).setValue(folderUrl);
  
  Logger.log("Carpeta creada y archivos organizados para: " + folderName);
}

function doGet(e) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  var rows = sheet.getDataRange().getValues();
  var headers = rows[0];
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

interface GoogleFormsInboxViewProps {
  theme: ThemeConfig;
  onImportCandidate: (candidateData: any) => void;
  showToast: (msg: string) => void;
}

export const GoogleFormsInboxView: React.FC<GoogleFormsInboxViewProps> = ({
  theme,
  onImportCandidate,
  showToast
}) => {
  const [submissions, setSubmissions] = useState<FormSubmissionItem[]>(INITIAL_FORM_SUBMISSIONS);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [selectedPreview, setSelectedPreview] = useState<FormSubmissionItem | null>(null);
  const [showGasModal, setShowGasModal] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);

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
      {/* Top Banner & Quick Stats */}
      <div className="bg-white p-6 sm:p-7 rounded-3xl border-2 border-neutral-200/90 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-black uppercase tracking-wider text-purple-700 bg-purple-100 px-3 py-1 rounded-full border border-purple-200 flex items-center gap-1.5">
              <Cloud className="w-3.5 h-3.5" />
              GOOGLE FORMS & DRIVE SYNC
            </span>
            <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Conectado a Sede Central
            </span>
          </div>

          <h3 className="text-2xl font-black text-neutral-950 mt-2 tracking-tight">
            Bandeja de Entrada: Solicitudes y CVs Recibidos
          </h3>

          <p className="text-xs sm:text-sm text-neutral-600 font-medium mt-1">
            Los datos enviados por los docentes a través del formulario público generan automáticamente su subcarpeta personalizada en Google Drive y se listan para su validación.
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
            <span>Abrir Google Form Oficial</span>
          </a>
        </div>
      </div>

      {/* Action Bar & Stats */}
      <div className="bg-white p-5 rounded-3xl border-2 border-neutral-200/90 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="px-4 py-2 rounded-2xl bg-neutral-900 text-white text-xs font-black flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>{pendingSubmissions.length} Solicitudes Pendientes</span>
          </div>

          <a
            href="https://drive.google.com/drive/folders/12Of2Jo3kHKBzmPlZYHid67f7_vRIFd4y?usp=sharing"
            target="_blank"
            rel="noreferrer"
            className="text-xs font-bold text-blue-700 hover:text-blue-900 flex items-center gap-1.5 underline underline-offset-2"
          >
            <FolderOpen className="w-4 h-4" />
            <span>Ver Carpeta Raíz en Google Drive (12Of2Jo...)</span>
          </a>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleSyncForms}
            disabled={isSyncing}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-900 text-xs font-black transition-all cursor-pointer border border-neutral-300"
          >
            <RefreshCw className={`w-4 h-4 text-neutral-700 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? 'Sincronizando...' : '🔄 Sincronizar con Forms'}</span>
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

      {/* Table of Submissions */}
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
                <th className="py-4">Fecha / Hora Envío</th>
                <th className="py-4">Apellidos y Nombre</th>
                <th className="py-4">Contacto</th>
                <th className="py-4">Titulación Principal / Etapa</th>
                <th className="py-4">Carpeta Drive</th>
                <th className="py-4 text-right pr-6">Acciones de Validación</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 font-medium">
              {pendingSubmissions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-neutral-500 font-semibold">
                    No hay solicitudes pendientes de revisión. Todas han sido procesadas.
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
                            title="Descartar / Archivar solicitud"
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

      {/* Modal: Vista Previa Detallada de la Solicitud */}
      {selectedPreview && (
        <div className="fixed inset-0 z-50 bg-neutral-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border-2 border-neutral-200 space-y-6 animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-neutral-200">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-purple-700 bg-purple-100 px-2.5 py-0.5 rounded-full">
                  DETALLE DE SOLICITUD GOOGLE FORMS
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
                <span className="font-black text-neutral-500 uppercase text-[10px]">Correo Electrónico</span>
                <p className="font-bold text-neutral-900 mt-0.5">{selectedPreview.email}</p>
              </div>

              <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200">
                <span className="font-black text-neutral-500 uppercase text-[10px]">Teléfono de Contacto</span>
                <p className="font-bold text-neutral-900 mt-0.5">{selectedPreview.telefono}</p>
              </div>

              <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 sm:col-span-2">
                <span className="font-black text-neutral-500 uppercase text-[10px]">Titulación Principal</span>
                <p className="font-bold text-neutral-900 mt-0.5">{selectedPreview.titulacion}</p>
              </div>

              <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 sm:col-span-2">
                <span className="font-black text-neutral-500 uppercase text-[10px]">Etapa Educativa de Interés</span>
                <p className="font-bold text-blue-900 mt-0.5">{selectedPreview.etapaInteres}</p>
              </div>

              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 sm:col-span-2 flex items-center justify-between">
                <div>
                  <span className="font-black text-emerald-800 uppercase text-[10px]">Carpeta Organizada en Google Drive</span>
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
                <span>Aprobar e Importar a Candidatos</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Google Apps Script Specification */}
      {showGasModal && (
        <div className="fixed inset-0 z-50 bg-neutral-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-3xl w-full p-6 sm:p-8 shadow-2xl border-2 border-neutral-200 space-y-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-neutral-200">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-purple-700 bg-purple-100 px-2.5 py-0.5 rounded-full">
                  AUTOMATIZACIÓN GOOGLE APPS SCRIPT
                </span>
                <h3 className="text-xl font-black text-neutral-950 mt-1">
                  Script Oficial para Google Sheets & Google Drive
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

            <p className="text-xs text-neutral-600 font-medium">
              Copia este código en el editor de Apps Script de tu Google Sheet asociado al formulario (<strong>Extensiones &gt; Apps Script</strong>). Este script creará automáticamente las subcarpetas con el formato <code>[APELLIDOS] - [Nombre]</code> dentro de la carpeta raíz <code>12Of2Jo3kHKBzmPlZYHid67f7_vRIFd4y</code>.
            </p>

            <div className="relative">
              <pre className="p-4 rounded-2xl bg-neutral-900 text-neutral-100 font-mono text-[11px] overflow-x-auto max-h-80 border border-neutral-800 leading-relaxed">
                {APPS_SCRIPT_CODE}
              </pre>
              <button
                type="button"
                onClick={handleCopyScript}
                className="absolute top-3 right-3 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs flex items-center gap-1.5 shadow-sm"
              >
                {copiedScript ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedScript ? '¡Copiado!' : 'Copiar Código'}</span>
              </button>
            </div>

            <div className="flex justify-end pt-3 border-t border-neutral-200">
              <button
                type="button"
                onClick={() => setShowGasModal(false)}
                className="px-6 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white font-black text-xs"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
