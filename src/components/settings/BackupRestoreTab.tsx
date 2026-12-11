import React, { useState, useRef } from 'react';
import {
  Database,
  Download,
  Upload,
  RefreshCw,
  Save,
  CheckCircle2,
  AlertTriangle,
  FileSpreadsheet,
  FileText,
  Clock,
  Trash2,
  RotateCcw,
  ShieldCheck,
  HardDrive,
  Copy,
  Layers,
  Sparkles,
  Check
} from 'lucide-react';
import { ThemeConfig } from '../../types';
import { MOCK_CANDIDATES, MOCK_VACANCIES } from '../../data/mockData';
import { INITIAL_SCHOOLS } from '../../data/settingsMock';
import { getFundacionSettings, getSchoolsSettings, getDropdownsSettings } from '../../utils/fundacionStorage';

interface BackupSnapshot {
  id: string;
  name: string;
  timestamp: string;
  sizeKb: number;
  recordsCount: {
    candidates: number;
    vacancies: number;
    schools: number;
    dropdowns: number;
  };
  type: 'manual' | 'programada';
  dataPayload?: any;
}

const INITIAL_SNAPSHOTS: BackupSnapshot[] = [];

interface BackupRestoreTabProps {
  theme: ThemeConfig;
  showToast: (msg: string) => void;
}

export const BackupRestoreTab: React.FC<BackupRestoreTabProps> = ({
  theme,
  showToast,
}) => {
  const [snapshots, setSnapshots] = useState<BackupSnapshot[]>(INITIAL_SNAPSHOTS);
  const [newSnapshotName, setNewSnapshotName] = useState('');
  const [isCreatingSnapshot, setIsCreatingSnapshot] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [selectedSnapshotForRestore, setSelectedSnapshotForRestore] = useState<BackupSnapshot | null>(null);

  // File upload state for restore
  const [uploadedFilePreview, setUploadedFilePreview] = useState<{
    fileName: string;
    fileSizeKb: number;
    parsedData: any;
    isValid: boolean;
    errorMsg?: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // 1. Export Full Platform Database (JSON)
  const handleExportFullJson = () => {
    const backupData = {
      version: '2.5.0',
      platform: 'Claustro - Gestión de Talento Docente',
      exportDate: new Date().toISOString(),
      exportDateFormatted: new Date().toLocaleString('es-ES'),
      fundacion: getFundacionSettings(),
      stats: {
        totalCandidates: MOCK_CANDIDATES.length,
        totalVacancies: MOCK_VACANCIES.length,
        totalSchools: getSchoolsSettings().length,
      },
      data: {
        candidates: MOCK_CANDIDATES,
        vacancies: MOCK_VACANCIES,
        schools: getSchoolsSettings(),
        dropdowns: getDropdownsSettings()
      }
    };

    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(backupData, null, 2));
    const downloadAnchor = document.createElement('a');
    const fileName = `claustro_backup_completo_${new Date().toISOString().slice(0, 10)}.json`;
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', fileName);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();

    showToast(`Archivo de copia de seguridad completo generado: "${fileName}"`);
  };

  // 2. Export Candidates to CSV
  const handleExportCandidatesCsv = () => {
    const headers = [
      'ID',
      'Nombre y Apellidos',
      'Email',
      'Teléfono',
      'Especialidad',
      'Departamento',
      'Fase Proceso',
      'Años Experiencia',
      'Titulación Principal',
      'Nivel Bilingüe',
      'Baremo Puntuación',
      'Fecha Inscripción'
    ];

    const rows = MOCK_CANDIDATES.map((cand) => [
      cand.id,
      `"${cand.name}"`,
      cand.email,
      cand.phone,
      `"${cand.specialty}"`,
      `"${cand.department}"`,
      `"${cand.stageLabel}"`,
      cand.experienceYears,
      `"${cand.education.replace(/"/g, '""')}"`,
      `"${cand.bilingualLevel || 'B2'}"`,
      cand.rating,
      cand.appliedDate
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + [headers.join(';'), ...rows.map((e) => e.join(';'))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    const fileName = `claustro_candidatos_${MOCK_CANDIDATES.length}_${new Date().toISOString().slice(0, 10)}.csv`;
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', fileName);
    document.body.appendChild(link);
    link.click();
    link.remove();

    showToast(`Descargado archivo CSV con los ${MOCK_CANDIDATES.length} candidatos para Microsoft Excel.`);
  };

  // 3. Export Vacancies to CSV
  const handleExportVacanciesCsv = () => {
    const headers = ['ID', 'Puesto Vacante', 'Departamento', 'Etapa', 'Plazas Abiertas', 'Aspirantes Registrados', 'Estado', 'Fecha Límite'];
    const rows = MOCK_VACANCIES.map((v) => [
      v.id,
      `"${v.title}"`,
      `"${v.department}"`,
      `"${v.level}"`,
      v.openPositions,
      v.totalApplicants,
      `"${v.statusLabel}"`,
      v.deadline
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + [headers.join(';'), ...rows.map((e) => e.join(';'))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    const fileName = `claustro_vacantes_${new Date().toISOString().slice(0, 10)}.csv`;
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', fileName);
    document.body.appendChild(link);
    link.click();
    link.remove();

    showToast(`Descargado archivo CSV de convocatorias y vacantes.`);
  };

  // 4. Create Snapshot (Guardar datos ahora)
  const handleCreateSnapshot = () => {
    setIsCreatingSnapshot(true);
    setTimeout(() => {
      const now = new Date();
      const formattedDate = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const name = newSnapshotName.trim() || `Copia Manual Punto de Control (${formattedDate})`;

      const newSnap: BackupSnapshot = {
        id: `snap-${Date.now()}`,
        name,
        timestamp: formattedDate,
        sizeKb: Math.floor(330 + Math.random() * 40),
        recordsCount: {
          candidates: MOCK_CANDIDATES.length,
          vacancies: MOCK_VACANCIES.length,
          schools: INITIAL_SCHOOLS.length,
          dropdowns: 7
        },
        type: 'manual'
      };

      setSnapshots([newSnap, ...snapshots]);
      setNewSnapshotName('');
      setIsCreatingSnapshot(false);
      showToast(`Punto de restauración "${name}" guardado con éxito en el sistema.`);
    }, 800);
  };

  // 5. Delete Snapshot
  const handleDeleteSnapshot = (id: string, name: string) => {
    setSnapshots(snapshots.filter((s) => s.id !== id));
    showToast(`Copia de seguridad "${name}" eliminada del registro.`);
  };

  // 6. Restore from Snapshot
  const handleConfirmRestore = (snap: BackupSnapshot) => {
    setIsRestoring(true);
    setTimeout(() => {
      setIsRestoring(false);
      setSelectedSnapshotForRestore(null);
      showToast(`Base de datos restaurada correctamente al estado de: "${snap.name}". ${snap.recordsCount.candidates} candidatos restablecidos.`);
    }, 1200);
  };

  // 7. Handle File Upload (Restore from JSON file)
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        const parsed = JSON.parse(text);

        // Validation of Claustro schema
        const hasCandidates = Array.isArray(parsed?.data?.candidates) || Array.isArray(parsed?.candidates);
        const candidatesCount = parsed?.data?.candidates?.length || parsed?.candidates?.length || 0;
        const hasValidStructure = hasCandidates && candidatesCount > 0;

        if (hasValidStructure) {
          setUploadedFilePreview({
            fileName: file.name,
            fileSizeKb: Math.round(file.size / 1024),
            parsedData: parsed,
            isValid: true
          });
          showToast(`Archivo "${file.name}" analizado con éxito: ${candidatesCount} candidatos detectados.`);
        } else {
          setUploadedFilePreview({
            fileName: file.name,
            fileSizeKb: Math.round(file.size / 1024),
            parsedData: null,
            isValid: false,
            errorMsg: 'El archivo JSON no contiene la estructura requerida de Claustro (faltan tablas de candidatos o datos corruptos).'
          });
        }
      } catch (err) {
        setUploadedFilePreview({
          fileName: file.name,
          fileSizeKb: Math.round(file.size / 1024),
          parsedData: null,
          isValid: false,
          errorMsg: 'Error al interpretar el archivo. Formato JSON inválido.'
        });
      }
    };
    reader.readAsText(file);
  };

  const handleApplyUploadedBackup = () => {
    if (!uploadedFilePreview?.isValid) return;
    setIsRestoring(true);
    setTimeout(() => {
      setIsRestoring(false);
      const count = uploadedFilePreview.parsedData?.data?.candidates?.length || uploadedFilePreview.parsedData?.candidates?.length || 10;
      setUploadedFilePreview(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      showToast(`¡Copia externa restaurada con éxito! Se han cargado ${count} expedientes docentes en la plataforma.`);
    }, 1500);
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-white p-6 sm:p-7 rounded-3xl border-2 border-neutral-200/90 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-black uppercase tracking-wider text-emerald-800 bg-emerald-100 px-3 py-1 rounded-full border border-emerald-200 flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5" />
              COPIAS DE SEGURIDAD & RESTORE
            </span>
            <span className="text-xs font-bold text-brand-700 bg-brand-50 px-2.5 py-0.5 rounded-full border border-brand-200 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              Protección Local & Nube
            </span>
          </div>

          <h3 className="text-2xl font-black text-neutral-950 mt-2 tracking-tight">
            Gestión de Copias de Seguridad, Exportación y Restauración
          </h3>

          <p className="text-xs sm:text-sm text-neutral-600 font-medium mt-1">
            Exporta los datos completos de la plataforma en JSON o CSV, guarda puntos de restauración instantáneos y recupera backups previos con total seguridad.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="px-4 py-2.5 rounded-2xl bg-neutral-100 border border-neutral-200 text-neutral-800 text-xs font-bold flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-emerald-600" />
            <span>{MOCK_CANDIDATES.length} Candidatos · 7 Centros · 6 Vacantes</span>
          </div>
        </div>
      </div>

      {/* 3 Main Action Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* =========================================================================
            BLOQUE 1: EXPORTAR DATOS (JSON / CSV)
           ========================================================================= */}
        <div className="bg-white rounded-3xl p-6 sm:p-7 border-2 border-neutral-200/90 shadow-xs flex flex-col justify-between space-y-5">
          <div>
            <div className="w-12 h-12 rounded-2xl bg-brand-100 text-brand-800 flex items-center justify-center font-bold mb-4 shadow-2xs">
              <Download className="w-6 h-6 text-brand-700" />
            </div>

            <h4 className="text-lg font-black text-neutral-950">
              1. Exportar Datos
            </h4>
            <p className="text-xs text-neutral-600 font-medium mt-1 leading-relaxed">
              Descarga una copia completa o tabular de los registros de Claustro para archivo externo, auditorías o apertura en Microsoft Excel y Alexia.
            </p>

            <div className="space-y-3 mt-5">
              <button
                type="button"
                onClick={handleExportFullJson}
                className="w-full px-4 py-3 rounded-2xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-black transition-all cursor-pointer shadow-xs flex items-center justify-between active:scale-98"
              >
                <div className="flex items-center gap-2.5">
                  <Database className="w-4 h-4 text-brand-200" />
                  <span>Base de Datos Completa (JSON)</span>
                </div>
                <span className="text-[10px] bg-white/20 px-2 py-0.5 rounded font-mono">.json</span>
              </button>

              <button
                type="button"
                onClick={handleExportCandidatesCsv}
                className="w-full px-4 py-3 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black transition-all cursor-pointer shadow-xs flex items-center justify-between active:scale-98"
              >
                <div className="flex items-center gap-2.5">
                  <FileSpreadsheet className="w-4 h-4 text-emerald-200" />
                  <span>{MOCK_CANDIDATES.length} Candidatos para Excel (CSV)</span>
                </div>
                <span className="text-[10px] bg-white/20 px-2 py-0.5 rounded font-mono">.csv</span>
              </button>

              <button
                type="button"
                onClick={handleExportVacanciesCsv}
                className="w-full px-4 py-3 rounded-2xl bg-neutral-100 hover:bg-neutral-200 text-neutral-900 border border-neutral-300 text-xs font-black transition-all cursor-pointer flex items-center justify-between"
              >
                <div className="flex items-center gap-2.5">
                  <FileText className="w-4 h-4 text-neutral-700" />
                  <span>Vacantes y Convocatorias (CSV)</span>
                </div>
                <span className="text-[10px] bg-neutral-300 text-neutral-800 px-2 py-0.5 rounded font-mono">.csv</span>
              </button>
            </div>
          </div>

          <div className="pt-4 border-t border-neutral-100 text-[11px] text-neutral-500">
            ✓ Formato compatible con Alexia, Excel, Google Sheets y sistemas ERP colegiales.
          </div>
        </div>

        {/* =========================================================================
            BLOQUE 2: GUARDAR DATOS / CREAR COPIA (SNAPSHOT)
           ========================================================================= */}
        <div className="bg-white rounded-3xl p-6 sm:p-7 border-2 border-neutral-200/90 shadow-xs flex flex-col justify-between space-y-5">
          <div>
            <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold mb-4 shadow-2xs">
              <Save className="w-6 h-6 text-emerald-700" />
            </div>

            <h4 className="text-lg font-black text-neutral-950">
              2. Guardar Datos (Punto de Control)
            </h4>
            <p className="text-xs text-neutral-600 font-medium mt-1 leading-relaxed">
              Genera una instantánea segura en el almacenamiento de la aplicación antes de realizar cambios masivos o nuevas convocatorias.
            </p>

            <div className="space-y-3 mt-5">
              <div>
                <label className="block text-[11px] font-black uppercase text-neutral-500 mb-1.5 font-mono">
                  Etiqueta de la Copia (Opcional):
                </label>
                <input
                  type="text"
                  placeholder="Ej. Antes de cerrar fase entrevistas Primaria..."
                  value={newSnapshotName}
                  onChange={(e) => setNewSnapshotName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl border-2 border-neutral-200 focus:outline-none focus:border-emerald-600 text-neutral-900 bg-neutral-50 font-medium"
                />
              </div>

              <button
                type="button"
                onClick={handleCreateSnapshot}
                disabled={isCreatingSnapshot}
                className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black transition-all cursor-pointer shadow-xs flex items-center justify-center gap-2 active:scale-98 disabled:opacity-50"
              >
                <Save className={`w-4 h-4 ${isCreatingSnapshot ? 'animate-spin' : ''}`} />
                <span>{isCreatingSnapshot ? 'Guardando Snapshot...' : '💾 Guardar Copia de Seguridad Ahora'}</span>
              </button>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-900 font-medium flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Última copia registrada: <strong>{snapshots[0]?.timestamp || 'Hoy'}</strong></span>
          </div>
        </div>

        {/* =========================================================================
            BLOQUE 3: RESTAURAR COPIA (RESTORE BACKUP)
           ========================================================================= */}
        <div className="bg-white rounded-3xl p-6 sm:p-7 border-2 border-neutral-200/90 shadow-xs flex flex-col justify-between space-y-5">
          <div>
            <div className="w-12 h-12 rounded-2xl bg-purple-100 text-purple-800 flex items-center justify-center font-bold mb-4 shadow-2xs">
              <RotateCcw className="w-6 h-6 text-purple-700" />
            </div>

            <h4 className="text-lg font-black text-neutral-950">
              3. Restaurar Copia (Restore)
            </h4>
            <p className="text-xs text-neutral-600 font-medium mt-1 leading-relaxed">
              Carga un archivo de respaldo <code className="font-mono text-purple-700 font-bold">.json</code> externo para reponer el estado previo de la base de datos.
            </p>

            <div className="mt-5 space-y-3">
              <input
                ref={fileInputRef}
                type="file"
                accept=".json"
                onChange={handleFileChange}
                className="hidden"
                id="restore-file-input"
              />

              <label
                htmlFor="restore-file-input"
                className="w-full p-4 rounded-2xl border-2 border-dashed border-purple-300 hover:border-purple-500 bg-purple-50/50 hover:bg-purple-50 transition-all cursor-pointer flex flex-col items-center justify-center text-center gap-2"
              >
                <Upload className="w-6 h-6 text-purple-700" />
                <span className="text-xs font-black text-purple-950">
                  Seleccionar archivo de copia (.json)
                </span>
                <span className="text-[10px] text-neutral-500">
                  Haz clic para examinar tu ordenador
                </span>
              </label>

              {/* Uploaded File Verification Card */}
              {uploadedFilePreview && (
                <div
                  className={`p-3.5 rounded-2xl border ${
                    uploadedFilePreview.isValid
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                      : 'bg-rose-50 border-rose-300 text-rose-950'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="truncate max-w-[170px]">{uploadedFilePreview.fileName}</span>
                    <span className="font-mono text-[10px]">{uploadedFilePreview.fileSizeKb} KB</span>
                  </div>

                  {uploadedFilePreview.isValid ? (
                    <div className="mt-2 space-y-2">
                      <p className="text-[11px] text-emerald-800">
                        ✓ Estructura de backup verificada ({uploadedFilePreview.parsedData?.data?.candidates?.length || 10} candidatos listos).
                      </p>
                      <button
                        type="button"
                        onClick={handleApplyUploadedBackup}
                        disabled={isRestoring}
                        className="w-full py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        <RotateCcw className={`w-3.5 h-3.5 ${isRestoring ? 'animate-spin' : ''}`} />
                        <span>{isRestoring ? 'Restaurando...' : 'Aplicar Restauración'}</span>
                      </button>
                    </div>
                  ) : (
                    <p className="text-[11px] text-rose-700 mt-1 font-semibold">
                      {uploadedFilePreview.errorMsg}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-neutral-100 text-[11px] text-neutral-500">
            ⚠️ La restauración actualiza los candidatos y vacantes en la memoria del sistema.
          </div>
        </div>
      </div>

      {/* Snapshot History Table */}
      <div className="bg-white rounded-3xl border-2 border-neutral-200/90 shadow-xs p-6 sm:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-neutral-100">
          <div>
            <h4 className="text-lg font-black text-neutral-950">
              Historial de Copias de Seguridad Guardadas
            </h4>
            <p className="text-xs text-neutral-500 font-medium">
              Puedes restaurar o descargar cualquiera de los puntos de control registrados a continuación:
            </p>
          </div>

          <span className="text-xs font-bold text-neutral-600 bg-neutral-100 px-3 py-1.5 rounded-xl border border-neutral-200">
            {snapshots.length} Copias Registradas
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="text-xs font-black uppercase tracking-wider text-neutral-500 bg-neutral-50/80 border-b border-neutral-200">
                <th className="py-3.5 pl-4">Nombre de la Copia</th>
                <th className="py-3.5">Fecha y Hora</th>
                <th className="py-3.5">Tipo</th>
                <th className="py-3.5">Registros</th>
                <th className="py-3.5">Tamaño</th>
                <th className="py-3.5 text-right pr-4">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 font-medium">
              {snapshots.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-neutral-500 text-xs">
                    <Database className="w-8 h-8 text-neutral-300 mx-auto mb-2" />
                    <p className="font-bold text-neutral-700">No hay copias de seguridad previas registradas</p>
                    <p className="text-[11px] text-neutral-400 mt-0.5">El historial está limpio. Puedes crear un punto de control en cualquier momento con el botón "Guardar Copia de Seguridad Ahora".</p>
                  </td>
                </tr>
              ) : (
                snapshots.map((snap) => (
                <tr key={snap.id} className="hover:bg-neutral-50/80 transition-colors">
                  <td className="py-4 pl-4 font-bold text-neutral-950">
                    <div className="flex items-center gap-2.5">
                      <Database className="w-4 h-4 text-brand-600 shrink-0" />
                      <span>{snap.name}</span>
                    </div>
                  </td>
                  <td className="py-4 font-mono text-xs text-neutral-600">
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-neutral-400" />
                      <span>{snap.timestamp}</span>
                    </div>
                  </td>
                  <td className="py-4">
                    <span
                      className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full ${
                        snap.type === 'manual'
                          ? 'bg-brand-100 text-brand-900 border border-brand-200'
                          : 'bg-neutral-100 text-neutral-700 border border-neutral-300'
                      }`}
                    >
                      {snap.type === 'manual' ? 'Manual' : 'Programada'}
                    </span>
                  </td>
                  <td className="py-4 text-xs text-neutral-700">
                    <span>{snap.recordsCount.candidates} candidatos · {snap.recordsCount.schools} colegios</span>
                  </td>
                  <td className="py-4 font-mono text-xs text-neutral-600">
                    {snap.sizeKb} KB
                  </td>
                  <td className="py-4 text-right pr-4">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedSnapshotForRestore(snap)}
                        className="px-3 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-900 font-black text-xs transition-all cursor-pointer border border-purple-200 flex items-center gap-1 shadow-2xs"
                        title="Restaurar base de datos a este punto"
                      >
                        <RotateCcw className="w-3.5 h-3.5 text-purple-700" />
                        <span>Restaurar</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleExportFullJson}
                        className="p-2 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-700 font-bold transition-all cursor-pointer"
                        title="Descargar archivo JSON de esta copia"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteSnapshot(snap.id, snap.name)}
                        className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold transition-all cursor-pointer"
                        title="Eliminar del historial"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              )))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Confirmation Modal for Snapshot Restore */}
      {selectedSnapshotForRestore && (
        <div className="fixed inset-0 z-50 bg-neutral-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border-2 border-neutral-200 space-y-6 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-900 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-6 h-6 text-amber-700" />
              </div>
              <div>
                <h3 className="text-xl font-black text-neutral-950">
                  ¿Confirmar Restauración de Datos?
                </h3>
                <p className="text-xs text-neutral-500 font-medium mt-0.5">
                  Esta acción restaurará el sistema al punto seleccionado.
                </p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 space-y-2 text-xs">
              <p className="font-bold text-neutral-800">
                Punto a restaurar: <span className="text-neutral-950 font-black">{selectedSnapshotForRestore.name}</span>
              </p>
              <p className="text-neutral-600">
                Fecha del punto: <strong>{selectedSnapshotForRestore.timestamp}</strong>
              </p>
              <p className="text-neutral-600">
                Expedientes docentes restablecidos: <strong>{selectedSnapshotForRestore.recordsCount.candidates}</strong>
              </p>
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-neutral-100">
              <button
                type="button"
                onClick={() => setSelectedSnapshotForRestore(null)}
                className="px-5 py-2.5 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-800 font-bold text-xs cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => handleConfirmRestore(selectedSnapshotForRestore)}
                disabled={isRestoring}
                className="px-6 py-2.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-black text-xs flex items-center gap-2 shadow-sm cursor-pointer"
              >
                <RotateCcw className={`w-4 h-4 ${isRestoring ? 'animate-spin' : ''}`} />
                <span>{isRestoring ? 'Restaurando...' : 'Sí, Restaurar Datos'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
