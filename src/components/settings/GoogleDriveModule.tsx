import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ExternalLink,
  FileArchive,
  FileCode2,
  FileText,
  Folder,
  FolderCheck,
  FolderOpen,
  FolderPlus,
  HardDrive,
  Loader2,
  Paperclip,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { Candidate, CandidateDetailed } from '../../types';
import { GoogleIntegrationSettings } from '../../data/settingsMock';
import { getEmptyCandidateDetails } from '../../data/candidateDetailsMock';
import { useAuth } from '../../context/AuthContext';
import { saveGoogleFormsSettingsRemote } from '../../services/supabaseData';
import {
  buildGoogleDriveFolderUrl,
  CandidateDriveSyncResult,
  DEFAULT_PARENT_DRIVE_FOLDER_ID,
  DriveItem,
  extractGoogleDriveFolderId,
  getDriveFolderMetadata,
  listDriveFolderContents,
  resolveCandidateSurnameFolderName,
  setConfiguredDriveRootFolderId,
  syncFullCandidateBundleToDrive,
  trashDriveItem,
} from '../../services/googleDrive';

interface GoogleDriveModuleProps {
  googleSettings: GoogleIntegrationSettings;
  setGoogleSettings: React.Dispatch<React.SetStateAction<GoogleIntegrationSettings>>;
  candidates: Candidate[];
  candidateDetailedMap: Record<string, CandidateDetailed>;
  onCandidateUpdated?: (candidate: Candidate, detailed: CandidateDetailed) => Promise<void>;
  showToast: (msg: string) => void;
}

const FOLDER_MIME = 'application/vnd.google-apps.folder';

export const GoogleDriveModule: React.FC<GoogleDriveModuleProps> = ({
  googleSettings,
  setGoogleSettings,
  candidates,
  candidateDetailedMap,
  onCandidateUpdated,
  showToast,
}) => {
  const { workspaceToken, connectWorkspace } = useAuth();

  // Root folder configuration state
  const [rootInput, setRootInput] = useState<string>(
    googleSettings.driveFolderRootUrl ||
      buildGoogleDriveFolderUrl(googleSettings.driveFolderRootId || DEFAULT_PARENT_DRIVE_FOLDER_ID)
  );
  const [isSavingRoot, setIsSavingRoot] = useState(false);
  const [isConnectingDrive, setIsConnectingDrive] = useState(false);
  const [rootMetadata, setRootMetadata] = useState<DriveItem | null>(null);
  const [driveError, setDriveError] = useState<string | null>(null);

  // Live Drive folder explorer state
  const [explorerFolderId, setExplorerFolderId] = useState<string>('');
  const [explorerFolderName, setExplorerFolderName] = useState<string>('');
  const [driveItems, setDriveItems] = useState<DriveItem[]>([]);
  const [isLoadingDrive, setIsLoadingDrive] = useState(false);

  // Candidate selection & sync options state
  const [searchQuery, setSearchQuery] = useState('');
  const [candidateFilter, setCandidateFilter] = useState<'all' | 'aptos' | 'entrevista' | 'sin_drive'>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [includeInformePdf, setIncludeInformePdf] = useState(true);
  const [includeInformeDoc, setIncludeInformeDoc] = useState(true);
  const [includeInformeGoogleDoc, setIncludeInformeGoogleDoc] = useState(false);
  const [includeCvSummary, setIncludeCvSummary] = useState(true);
  const [includeDatosJson, setIncludeDatosJson] = useState(true);
  const [extraFiles, setExtraFiles] = useState<File[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Confirmation modals (MANDATORY before mutating Google Drive)
  const [showSyncConfirmModal, setShowSyncConfirmModal] = useState(false);
  const [pendingTrashItem, setPendingTrashItem] = useState<DriveItem | null>(null);

  // Execution progress & results
  const [isSyncingCandidates, setIsSyncingCandidates] = useState(false);
  const [syncProgress, setSyncProgress] = useState<{ current: number; total: number; label: string } | null>(null);
  const [lastSyncResults, setLastSyncResults] = useState<CandidateDriveSyncResult[]>([]);
  const [isTrashingItem, setIsTrashingItem] = useState(false);

  const activeRootFolderId = useMemo(
    () =>
      extractGoogleDriveFolderId(googleSettings.driveFolderRootId || googleSettings.driveFolderRootUrl) ||
      DEFAULT_PARENT_DRIVE_FOLDER_ID,
    [googleSettings.driveFolderRootId, googleSettings.driveFolderRootUrl]
  );

  useEffect(() => {
    setRootInput(
      googleSettings.driveFolderRootUrl || buildGoogleDriveFolderUrl(activeRootFolderId)
    );
    setConfiguredDriveRootFolderId(activeRootFolderId);
  }, [googleSettings.driveFolderRootUrl, activeRootFolderId]);

  const loadDriveDirectory = useCallback(
    async (targetFolderId?: string, customName?: string, explicitToken?: string | null) => {
      const tokenToUse = explicitToken || workspaceToken;
      if (!tokenToUse) return;

      const folderId = targetFolderId || activeRootFolderId;
      setIsLoadingDrive(true);
      setDriveError(null);
      try {
        const [meta, items] = await Promise.all([
          getDriveFolderMetadata(folderId, tokenToUse),
          listDriveFolderContents(folderId, tokenToUse),
        ]);
        if (folderId === activeRootFolderId) {
          setRootMetadata(meta);
          setExplorerFolderId('');
          setExplorerFolderName('');
        } else {
          setExplorerFolderId(folderId);
          setExplorerFolderName(customName || meta.name);
        }
        setDriveItems(items);
      } catch (err: any) {
        setDriveError(err?.message || 'No se pudo consultar la carpeta en Google Drive.');
      } finally {
        setIsLoadingDrive(false);
      }
    },
    [workspaceToken, activeRootFolderId]
  );

  useEffect(() => {
    if (workspaceToken && activeRootFolderId) {
      void loadDriveDirectory(activeRootFolderId, undefined, workspaceToken);
    } else {
      setDriveItems([]);
      setRootMetadata(null);
      setExplorerFolderId('');
      setExplorerFolderName('');
    }
  }, [workspaceToken, activeRootFolderId, loadDriveDirectory]);

  const handleConnectDrive = async () => {
    setIsConnectingDrive(true);
    setDriveError(null);
    try {
      const token = await connectWorkspace();
      if (token) {
        showToast('Cuenta de Google Drive conectada correctamente.');
        await loadDriveDirectory(activeRootFolderId, undefined, token);
      }
    } catch (err: any) {
      const msg = err?.message || 'No se pudo iniciar sesión en Google Drive.';
      setDriveError(msg);
      showToast(msg);
    } finally {
      setIsConnectingDrive(false);
    }
  };

  const handleSaveRootFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    const extractedId = extractGoogleDriveFolderId(rootInput);
    if (!extractedId) {
      showToast('Introduce una URL o ID válido de carpeta de Google Drive.');
      return;
    }

    setIsSavingRoot(true);
    setDriveError(null);
    try {
      const normalizedUrl = buildGoogleDriveFolderUrl(extractedId);
      const updated: GoogleIntegrationSettings = {
        ...googleSettings,
        driveFolderRootId: extractedId,
        driveFolderRootUrl: normalizedUrl,
      };
      await saveGoogleFormsSettingsRemote(updated);
      setGoogleSettings(updated);
      setConfiguredDriveRootFolderId(extractedId);
      setRootInput(normalizedUrl);
      showToast('Carpeta raíz de Google Drive guardada en Supabase.');
      if (workspaceToken) {
        await loadDriveDirectory(extractedId, undefined, workspaceToken);
      }
    } catch (err: any) {
      showToast(err?.message || 'No se pudo guardar la configuración de la carpeta de Drive.');
    } finally {
      setIsSavingRoot(false);
    }
  };

  const enrichedCandidates = useMemo(() => {
    return candidates.map((cand) => {
      const detailed = candidateDetailedMap[cand.id] || cand.detailedData || getEmptyCandidateDetails(cand);
      const surnameFolder = resolveCandidateSurnameFolderName(cand, detailed);
      const cvName = detailed.personal?.cvArchivo || detailed.postulaA?.cvNombreArchivo || '';
      return {
        candidate: cand,
        detailed,
        surnameFolder,
        cvName,
        estado: detailed.estadoGeneral || cand.stageLabel || 'En Proceso',
        hasDriveFolder: Boolean(detailed.driveFolderUrl && !detailed.driveFolderUrl.includes('?q=')),
      };
    });
  }, [candidates, candidateDetailedMap]);

  const filteredCandidates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedCandidates.filter((item) => {
      if (candidateFilter === 'aptos') {
        const st = item.estado.toLowerCase();
        if (!st.includes('apto') && !st.includes('finalista') && !st.includes('contratado')) {
          return false;
        }
      } else if (candidateFilter === 'entrevista') {
        const st = item.estado.toLowerCase();
        if (!st.includes('entrevist') && item.candidate.stage !== 'entrevista') {
          return false;
        }
      } else if (candidateFilter === 'sin_drive') {
        if (item.hasDriveFolder) return false;
      }

      if (!q) return true;
      const colegios = (item.detailed.postulaA?.colegiosInteres || []).join(' ').toLowerCase();
      return (
        item.candidate.name.toLowerCase().includes(q) ||
        item.surnameFolder.toLowerCase().includes(q) ||
        (item.candidate.email || '').toLowerCase().includes(q) ||
        (item.candidate.specialty || '').toLowerCase().includes(q) ||
        colegios.includes(q)
      );
    });
  }, [enrichedCandidates, candidateFilter, searchQuery]);

  const selectedCandidates = useMemo(
    () => enrichedCandidates.filter((item) => selectedIds.includes(item.candidate.id)),
    [enrichedCandidates, selectedIds]
  );

  const toggleCandidate = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAllVisible = () => {
    const visibleIds = filteredCandidates.map((item) => item.candidate.id);
    setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
  };

  const handleClearSelection = () => {
    setSelectedIds([]);
  };

  const handleAddExtraFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    if (files.length === 0) return;
    setExtraFiles((prev) => [...prev, ...files]);
    e.target.value = '';
  };

  const handleRequestSync = () => {
    if (selectedCandidates.length === 0) {
      showToast('Selecciona al menos un candidato para crear su carpeta en Google Drive.');
      return;
    }
    if (
      !includeInformePdf &&
      !includeInformeDoc &&
      !includeInformeGoogleDoc &&
      !includeCvSummary &&
      !includeDatosJson &&
      extraFiles.length === 0
    ) {
      showToast('Marca al menos un tipo de documento (PDF, DOC, CV o Datos) o adjunta un archivo.');
      return;
    }
    setShowSyncConfirmModal(true);
  };

  const executeCandidateSync = async () => {
    setShowSyncConfirmModal(false);
    setDriveError(null);
    setIsSyncingCandidates(true);
    setLastSyncResults([]);

    try {
      let token = workspaceToken;
      if (!token) {
        token = await connectWorkspace();
      }
      if (!token) {
        throw new Error('Se requiere iniciar sesión con Google para guardar carpetas y archivos en Drive.');
      }

      const results: CandidateDriveSyncResult[] = [];
      const total = selectedCandidates.length;

      for (let i = 0; i < total; i++) {
        const item = selectedCandidates[i];
        setSyncProgress({
          current: i + 1,
          total,
          label: `${item.surnameFolder} (${item.candidate.name})`,
        });

        const res = await syncFullCandidateBundleToDrive({
          candidate: item.candidate,
          detailed: item.detailed,
          parentFolderId: activeRootFolderId,
          includeInformePdf,
          includeInformeDoc,
          includeInformeGoogleDoc,
          includeCvSummary,
          includeDatosJson,
          extraFiles,
          explicitToken: token,
        });
        results.push(res);

        if (onCandidateUpdated) {
          const nowStr = new Date().toLocaleString('es-ES', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          });
          const updatedDetailed: CandidateDetailed = {
            ...item.detailed,
            driveFolderUrl: res.folderUrl,
            administracion: {
              ...item.detailed.administracion,
              driveSyncStatus: 'sincronizado',
              ultimaSincronizacionDrive: nowStr,
            },
          };
          const updatedCandidate: Candidate = {
            ...item.candidate,
            detailedData: updatedDetailed,
          };
          await onCandidateUpdated(updatedCandidate, updatedDetailed);
        }
      }

      setLastSyncResults(results);
      showToast(
        `${results.length} carpeta(s) de candidatos creadas/actualizadas en Google Drive.`
      );
      await loadDriveDirectory(explorerFolderId || activeRootFolderId, explorerFolderName, token);
    } catch (err: any) {
      const msg = err?.message || 'Error al sincronizar carpetas con Google Drive.';
      setDriveError(msg);
      showToast(msg);
    } finally {
      setIsSyncingCandidates(false);
      setSyncProgress(null);
    }
  };

  const confirmTrashItem = async () => {
    if (!pendingTrashItem) return;
    setIsTrashingItem(true);
    try {
      await trashDriveItem(pendingTrashItem.id, workspaceToken);
      showToast(`"${pendingTrashItem.name}" movido a la papelera de Google Drive.`);
      setPendingTrashItem(null);
      await loadDriveDirectory(explorerFolderId || activeRootFolderId, explorerFolderName);
    } catch (err: any) {
      showToast(err?.message || 'No se pudo mover el elemento a la papelera.');
    } finally {
      setIsTrashingItem(false);
    }
  };

  const folderItems = useMemo(
    () => driveItems.filter((item) => item.mimeType === FOLDER_MIME),
    [driveItems]
  );
  const fileItems = useMemo(
    () => driveItems.filter((item) => item.mimeType !== FOLDER_MIME),
    [driveItems]
  );

  return (
    <div className="space-y-4">
      {/* 1. CABECERA Y CARPETA RAÍZ DE GOOGLE DRIVE */}
      <div className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-2xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
              <HardDrive className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base sm:text-lg font-bold text-neutral-950">
                  Módulo de Google Drive · Expedientes por Candidato
                </h3>
                {workspaceToken ? (
                  <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-md inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Drive Conectado</span>
                  </span>
                ) : (
                  <span className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-md">
                    Requiere conexión con Google
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-neutral-500 mt-0.5">
                Define la carpeta raíz de Google Drive donde se creará automáticamente una subcarpeta con los <strong>apellidos</strong> de cada candidato elegido para guardar su informe, CV y datos completos.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap shrink-0">
            {!workspaceToken ? (
              <button
                type="button"
                onClick={handleConnectDrive}
                disabled={isConnectingDrive}
                className="gsi-material-button"
              >
                <div className="gsi-material-button-content-wrapper">
                  <div className="gsi-material-button-icon">
                    <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" style={{ display: 'block' }}>
                      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                    </svg>
                  </div>
                  <span className="gsi-material-button-contents">
                    {isConnectingDrive ? 'Conectando...' : 'Sign in with Google'}
                  </span>
                </div>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => loadDriveDirectory(explorerFolderId || activeRootFolderId, explorerFolderName)}
                disabled={isLoadingDrive}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoadingDrive ? 'animate-spin' : ''}`} />
                <span>Actualizar Carpeta Drive</span>
              </button>
            )}
          </div>
        </div>

        <form onSubmit={handleSaveRootFolder} className="pt-2 border-t border-neutral-100 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <label className="text-xs font-bold text-neutral-800 flex items-center gap-2">
              <FolderOpen className="w-4 h-4 text-amber-600" />
              <span>Carpeta Raíz en Google Drive (URL o ID)</span>
            </label>
            <div className="flex items-center gap-2 flex-wrap">
              {rootMetadata && (
                <span className="text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-md border border-emerald-200 inline-flex items-center gap-1">
                  <FolderCheck className="w-3.5 h-3.5" />
                  <span>Verificada: {rootMetadata.name}</span>
                </span>
              )}
              <span className="text-[11px] font-mono text-amber-900 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                ID: {activeRootFolderId.slice(0, 16)}…
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={rootInput}
              onChange={(e) => setRootInput(e.target.value)}
              placeholder="https://drive.google.com/drive/folders/1KCdGQnnyx4KQi4sJptFvyoCpdZsS9jVq"
              className="flex-1 px-3.5 py-2.5 font-mono text-xs rounded-xl border border-neutral-200 bg-neutral-50 text-neutral-900 focus:outline-none focus:border-amber-600 select-all"
            />
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="submit"
                disabled={isSavingRoot}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{isSavingRoot ? 'Guardando...' : 'Guardar Carpeta'}</span>
              </button>
              <a
                href={buildGoogleDriveFolderUrl(activeRootFolderId)}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-800 text-xs font-semibold"
              >
                <ExternalLink className="w-3.5 h-3.5 text-amber-700" />
                <span>Abrir en Drive</span>
              </a>
            </div>
          </div>
        </form>

        {driveError && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{driveError}</span>
          </div>
        )}
      </div>

      {/* 2. CREAR CARPETAS POR CANDIDATO (APELLIDOS) Y GUARDAR INFORMES, CV Y DATOS */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Panel Izquierdo: Selector de Candidatos Elegidos */}
        <div className="xl:col-span-7 bg-white rounded-2xl border border-neutral-200 shadow-2xs overflow-hidden flex flex-col">
          <div className="p-5 border-b border-neutral-100 space-y-3">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <h4 className="text-sm sm:text-base font-bold text-neutral-950 flex items-center gap-2">
                  <FolderPlus className="w-4 h-4 text-sky-600" />
                  <span>1. Elige Candidatos para su Carpeta en Drive</span>
                </h4>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Cada subcarpeta se nombrará automáticamente por los <strong>APELLIDOS</strong> del candidato.
                </p>
              </div>

              <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-sky-50 text-sky-900 border border-sky-200 tabular-nums">
                {selectedIds.length} seleccionado(s)
              </span>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar por apellidos, nombre, colegio o especialidad..."
                  className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-neutral-200 bg-neutral-50 focus:outline-none focus:border-sky-600"
                />
              </div>

              <div className="inline-flex rounded-xl border border-neutral-200 bg-neutral-50 p-0.5 text-[11px] flex-wrap">
                {[
                  { id: 'all', label: 'Todos' },
                  { id: 'aptos', label: 'Aptos / Finalistas' },
                  { id: 'entrevista', label: 'Entrevista' },
                  { id: 'sin_drive', label: 'Sin Drive' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setCandidateFilter(f.id as typeof candidateFilter)}
                    className={`px-2.5 py-1 rounded-lg font-semibold transition-colors cursor-pointer ${
                      candidateFilter === f.id
                        ? 'bg-white text-neutral-950 shadow-2xs'
                        : 'text-neutral-600 hover:text-neutral-900'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between text-xs pt-1">
              <span className="text-neutral-500 tabular-nums">
                Mostrando {filteredCandidates.length} de {candidates.length} candidatos
              </span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleSelectAllVisible}
                  className="font-semibold text-sky-700 hover:text-sky-900 cursor-pointer"
                >
                  Seleccionar visibles
                </button>
                {selectedIds.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearSelection}
                    className="font-semibold text-neutral-500 hover:text-neutral-800 cursor-pointer"
                  >
                    Limpiar ({selectedIds.length})
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="divide-y divide-neutral-100 max-h-96 overflow-y-auto">
            {filteredCandidates.length === 0 ? (
              <div className="py-12 px-6 text-center text-xs text-neutral-500">
                No hay candidatos que coincidan con los filtros actuales.
              </div>
            ) : (
              filteredCandidates.map(({ candidate, detailed, surnameFolder, cvName, estado, hasDriveFolder }) => {
                const isSelected = selectedIds.includes(candidate.id);
                return (
                  <label
                    key={candidate.id}
                    className={`flex items-center justify-between gap-3 px-4 py-3 cursor-pointer transition-colors ${
                      isSelected ? 'bg-sky-50/70' : 'hover:bg-neutral-50'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleCandidate(candidate.id)}
                        className="w-4 h-4 rounded border-neutral-300 text-sky-600 focus:ring-sky-500 shrink-0 cursor-pointer"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs sm:text-sm font-bold text-neutral-950 truncate">
                            {candidate.name}
                          </span>
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-neutral-100 text-neutral-700 border border-neutral-200">
                            {estado}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap text-[11px] text-neutral-500 mt-0.5">
                          <span className="inline-flex items-center gap-1 font-mono text-amber-900 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                            <Folder className="w-3 h-3 text-amber-600" />
                            <span>{surnameFolder}</span>
                          </span>
                          {cvName && (
                            <span className="text-emerald-700 font-medium truncate max-w-[180px]" title={cvName}>
                              CV: {cvName}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {hasDriveFolder ? (
                        <a
                          href={detailed.driveFolderUrl}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-semibold"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Abrir Drive</span>
                        </a>
                      ) : (
                        <span className="text-[11px] text-neutral-400 font-medium">Sin carpeta</span>
                      )}
                    </div>
                  </label>
                );
              })
            )}
          </div>
        </div>

        {/* Panel Derecho: Documentación a Guardar y Sincronización */}
        <div className="xl:col-span-5 bg-white rounded-2xl border border-neutral-200 shadow-2xs p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div>
              <h4 className="text-sm sm:text-base font-bold text-neutral-950 flex items-center gap-2">
                <FileArchive className="w-4 h-4 text-amber-600" />
                <span>2. Documentación a Guardar por Carpeta</span>
              </h4>
              <p className="text-xs text-neutral-500 mt-0.5">
                Selecciona qué ficheros se generarán y subirán dentro de la carpeta con los apellidos de cada candidato elegido.
              </p>
            </div>

            <div className="space-y-2.5">
              <div className="p-3 rounded-xl border border-sky-200 bg-sky-50/40 space-y-2">
                <span className="text-xs font-bold text-neutral-950 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-sky-600" />
                  <span>Informes completos del candidato (baremo, méritos y entrevista)</span>
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <label className="flex items-center gap-2 p-2 rounded-lg border border-neutral-200 bg-white cursor-pointer text-xs">
                    <input
                      type="checkbox"
                      checked={includeInformePdf}
                      onChange={(e) => setIncludeInformePdf(e.target.checked)}
                      className="w-4 h-4 rounded border-neutral-300 text-rose-600"
                    />
                    <span className="font-bold text-neutral-900">Informe PDF (.pdf)</span>
                  </label>

                  <label className="flex items-center gap-2 p-2 rounded-lg border border-neutral-200 bg-white cursor-pointer text-xs">
                    <input
                      type="checkbox"
                      checked={includeInformeDoc}
                      onChange={(e) => setIncludeInformeDoc(e.target.checked)}
                      className="w-4 h-4 rounded border-neutral-300 text-brand-600"
                    />
                    <span className="font-bold text-neutral-900">Informe Word (.doc)</span>
                  </label>
                </div>

                <label className="flex items-center gap-2 pt-0.5 cursor-pointer text-[11px] text-neutral-700">
                  <input
                    type="checkbox"
                    checked={includeInformeGoogleDoc}
                    onChange={(e) => setIncludeInformeGoogleDoc(e.target.checked)}
                    className="w-3.5 h-3.5 rounded border-neutral-300 text-sky-600"
                  />
                  <span>Incluir también copia nativa editable en Google Docs (Drive)</span>
                </label>
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-neutral-200 bg-neutral-50/60 hover:bg-neutral-50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeCvSummary}
                  onChange={(e) => setIncludeCvSummary(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-neutral-300 text-sky-600"
                />
                <div className="text-xs">
                  <span className="font-bold text-neutral-900 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Ficha de CV y resumen documental (.txt)</span>
                  </span>
                  <span className="text-neutral-500 block mt-0.5">
                    Guarda la referencia del CV, méritos académicos, idiomas, NIF/NAF y datos de contacto.
                  </span>
                </div>
              </label>

              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-neutral-200 bg-neutral-50/60 hover:bg-neutral-50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeDatosJson}
                  onChange={(e) => setIncludeDatosJson(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-neutral-300 text-sky-600"
                />
                <div className="text-xs">
                  <span className="font-bold text-neutral-900 flex items-center gap-1.5">
                    <FileCode2 className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Expediente íntegro de datos (.json)</span>
                  </span>
                  <span className="text-neutral-500 block mt-0.5">
                    Copia estructurada de todos los campos del candidato para respaldo administrativo.
                  </span>
                </div>
              </label>
            </div>

            {/* Adjuntar CV PDF / Archivos Locales opcionales */}
            <div className="p-3.5 rounded-xl border border-dashed border-neutral-300 bg-neutral-50/70 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-neutral-800 flex items-center gap-1.5">
                  <Paperclip className="w-3.5 h-3.5 text-neutral-600" />
                  <span>Adjuntar CV o archivos locales (opcional)</span>
                </span>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-neutral-100 border border-neutral-200 text-xs font-semibold text-neutral-800 cursor-pointer"
                >
                  <Upload className="w-3 h-3 text-sky-600" />
                  <span>Elegir archivo</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.txt"
                  onChange={handleAddExtraFiles}
                  className="hidden"
                />
              </div>

              {extraFiles.length > 0 ? (
                <ul className="space-y-1">
                  {extraFiles.map((file, idx) => (
                    <li
                      key={`${file.name}-${idx}`}
                      className="flex items-center justify-between gap-2 text-[11px] bg-white px-2.5 py-1.5 rounded-lg border border-neutral-200"
                    >
                      <span className="truncate font-mono text-neutral-800">{file.name}</span>
                      <button
                        type="button"
                        onClick={() => setExtraFiles((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-neutral-400 hover:text-rose-600 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[11px] text-neutral-500">
                  Si seleccionas un candidato concreto, puedes adjuntar su CV en PDF o certificados para subirlos directamente a su carpeta.
                </p>
              )}
            </div>
          </div>

          <div className="pt-2 border-t border-neutral-100 space-y-2.5">
            {syncProgress && (
              <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-900 flex items-center gap-2.5">
                <Loader2 className="w-4 h-4 animate-spin text-sky-600 shrink-0" />
                <div className="min-w-0">
                  <span className="font-bold block">
                    Sincronizando {syncProgress.current} de {syncProgress.total}…
                  </span>
                  <span className="text-[11px] text-sky-700 truncate block">{syncProgress.label}</span>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleRequestSync}
              disabled={isSyncingCandidates || selectedIds.length === 0}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:bg-neutral-300 text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer"
            >
              <FolderPlus className="w-4 h-4" />
              <span>
                {isSyncingCandidates
                  ? 'Creando carpetas y subiendo...'
                  : `Crear carpetas y guardar en Drive (${selectedIds.length})`}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Resultado de la última sincronización */}
      {lastSyncResults.length > 0 && (
        <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h5 className="text-xs sm:text-sm font-bold text-emerald-950 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Carpetas sincronizadas en Google Drive ({lastSyncResults.length})</span>
            </h5>
            <button
              type="button"
              onClick={() => setLastSyncResults([])}
              className="text-xs font-semibold text-emerald-800 hover:text-emerald-950 cursor-pointer"
            >
              Ocultar
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {lastSyncResults.map((res) => (
              <div
                key={res.candidateId}
                className="bg-white rounded-xl border border-emerald-200 p-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-neutral-950 truncate">
                    📁 {res.folderName}
                    <span className="ml-2 text-[11px] font-normal text-neutral-500">
                      ({res.reusedExisting ? 'carpeta existente reutilizada' : 'carpeta creada'})
                    </span>
                  </div>
                  <div className="text-[11px] text-neutral-600 mt-0.5 truncate">
                    {res.uploadedFiles.length} archivo(s) guardado(s): {res.uploadedFiles.map((f) => f.name).join(', ')}
                  </div>
                </div>
                <a
                  href={res.folderUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>Abrir</span>
                </a>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. EXPLORADOR EN VIVO DE CARPETAS Y ARCHIVOS EN DRIVE */}
      <div className="bg-white rounded-2xl border border-neutral-200 shadow-2xs overflow-hidden">
        <div className="p-5 border-b border-neutral-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            {explorerFolderId && (
              <button
                type="button"
                onClick={() => loadDriveDirectory(activeRootFolderId)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-xs font-semibold cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Carpeta Raíz</span>
              </button>
            )}
            <h4 className="text-sm sm:text-base font-bold text-neutral-950 flex items-center gap-2">
              <FolderOpen className="w-4 h-4 text-amber-600" />
              <span>
                {explorerFolderId
                  ? `Contenido de: ${explorerFolderName}`
                  : `Contenido en Google Drive (${rootMetadata?.name || 'Carpeta Raíz'})`}
              </span>
            </h4>
            {workspaceToken && (
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-md bg-neutral-100 text-neutral-700 border border-neutral-200 tabular-nums">
                {folderItems.length} carpetas · {fileItems.length} archivos
              </span>
            )}
          </div>

          {explorerFolderId && (
            <a
              href={buildGoogleDriveFolderUrl(explorerFolderId)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 hover:text-sky-900"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Abrir esta subcarpeta en Drive</span>
            </a>
          )}
        </div>

        {!workspaceToken ? (
          <div className="py-10 px-6 text-center space-y-2">
            <HardDrive className="w-8 h-8 text-neutral-300 mx-auto" />
            <p className="text-sm font-semibold text-neutral-700">
              Conecta Google Drive para ver las carpetas reales de candidatos
            </p>
            <p className="text-xs text-neutral-500 max-w-md mx-auto">
              Pulsa <strong>Sign in with Google</strong> arriba para listar las subcarpetas existentes por apellidos, consultar sus informes y subir nueva documentación.
            </p>
          </div>
        ) : isLoadingDrive ? (
          <div className="py-10 px-6 text-center text-xs text-neutral-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-amber-600" />
            <span>Cargando contenido desde Google Drive…</span>
          </div>
        ) : driveItems.length === 0 ? (
          <div className="py-10 px-6 text-center space-y-1.5">
            <Folder className="w-8 h-8 text-neutral-300 mx-auto" />
            <p className="text-sm font-semibold text-neutral-700">Esta carpeta de Drive está vacía</p>
            <p className="text-xs text-neutral-500">
              Selecciona candidatos arriba y pulsa «Crear carpetas y guardar en Drive» para crear su expediente por apellidos.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-neutral-100 max-h-80 overflow-y-auto">
            {driveItems.map((item) => {
              const isFolder = item.mimeType === FOLDER_MIME;
              return (
                <div
                  key={item.id}
                  className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-neutral-50/70"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {isFolder ? (
                      <Folder className="w-4 h-4 text-amber-500 shrink-0" />
                    ) : (
                      <FileText className="w-4 h-4 text-sky-600 shrink-0" />
                    )}
                    <div className="min-w-0">
                      {isFolder ? (
                        <button
                          type="button"
                          onClick={() => loadDriveDirectory(item.id, item.name)}
                          className="text-xs sm:text-sm font-bold text-neutral-950 hover:text-sky-700 truncate block text-left cursor-pointer"
                        >
                          {item.name}
                        </button>
                      ) : (
                        <span className="text-xs sm:text-sm font-medium text-neutral-900 truncate block">
                          {item.name}
                        </span>
                      )}
                      <span className="text-[11px] text-neutral-400 font-mono">
                        {isFolder ? 'Carpeta de candidato' : item.mimeType}
                        {item.modifiedTime
                          ? ` · Modificado: ${new Date(item.modifiedTime).toLocaleDateString('es-ES')}`
                          : ''}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isFolder && (
                      <button
                        type="button"
                        onClick={() => loadDriveDirectory(item.id, item.name)}
                        className="px-2.5 py-1 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-100 text-xs font-semibold text-neutral-700 cursor-pointer"
                      >
                        Abrir
                      </button>
                    )}
                    {item.webViewLink && (
                      <a
                        href={item.webViewLink}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 text-xs font-semibold"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>Ver</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => setPendingTrashItem(item)}
                      className="p-1.5 rounded-lg text-neutral-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      title="Mover a la papelera de Drive"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* MODAL DE CONFIRMACIÓN EXPLÍCITA ANTES DE CREAR/SUBIR EN GOOGLE DRIVE */}
      {showSyncConfirmModal && (
        <div className="fixed inset-0 z-50 bg-neutral-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-neutral-200 space-y-4">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-neutral-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-sky-50 border border-sky-200 text-sky-700 flex items-center justify-center shrink-0">
                  <FolderPlus className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm sm:text-base font-bold text-neutral-950">
                    Confirmar creación y subida a Google Drive
                  </h4>
                  <p className="text-xs text-neutral-500">
                    Carpeta destino: <strong>{rootMetadata?.name || activeRootFolderId}</strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowSyncConfirmModal(false)}
                className="text-neutral-400 hover:text-neutral-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-neutral-700">
              <p>
                Se crearán (o actualizarán si ya existen) <strong>{selectedCandidates.length} subcarpeta(s)</strong> nombradas por los apellidos de cada candidato seleccionado:
              </p>

              <div className="max-h-40 overflow-y-auto rounded-xl border border-neutral-200 bg-neutral-50 divide-y divide-neutral-200/70">
                {selectedCandidates.map((item) => (
                  <div key={item.candidate.id} className="px-3 py-2 flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-amber-900">📁 {item.surnameFolder}</span>
                    <span className="text-neutral-500 truncate">{item.candidate.name}</span>
                  </div>
                ))}
              </div>

              <div className="p-3 rounded-xl bg-sky-50/70 border border-sky-200 space-y-1">
                <span className="font-bold text-sky-950 block">Archivos que se guardarán en cada carpeta:</span>
                <ul className="space-y-0.5 text-sky-900">
                  {includeInformePdf && <li className="flex items-center gap-1.5"><Check className="w-3.5 h-3.5" /> Informe completo de valoración y perfil en PDF (.pdf)</li>}
                  {includeInformeDoc && <li className="flex items-center gap-1.5"><Check className="w-3.5 h-3.5" /> Informe completo de valoración y perfil en Word (.doc)</li>}
                  {includeInformeGoogleDoc && <li className="flex items-center gap-1.5"><Check className="w-3.5 h-3.5" /> Copia editable nativa en Google Docs (Drive)</li>}
                  {includeCvSummary && <li className="flex items-center gap-1.5"><Check className="w-3.5 h-3.5" /> Ficha de CV y resumen curricular (.txt)</li>}
                  {includeDatosJson && <li className="flex items-center gap-1.5"><Check className="w-3.5 h-3.5" /> Datos completos del expediente (.json)</li>}
                  {extraFiles.map((f, i) => (
                    <li key={i} className="flex items-center gap-1.5">
                      <Check className="w-3.5 h-3.5" /> Archivo adjunto: {f.name}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-neutral-100">
              <button
                type="button"
                onClick={() => setShowSyncConfirmModal(false)}
                className="px-4 py-2 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-semibold text-neutral-700 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={executeCandidateSync}
                className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold cursor-pointer"
              >
                Confirmar y Subir a Drive
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE CONFIRMACIÓN EXPLÍCITA PARA MOVER A PAPELERA */}
      {pendingTrashItem && (
        <div className="fixed inset-0 z-50 bg-neutral-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-neutral-200 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm sm:text-base font-bold text-neutral-950">
                  ¿Mover a la papelera de Google Drive?
                </h4>
                <p className="text-xs text-neutral-600 mt-1">
                  Vas a enviar <strong>«{pendingTrashItem.name}»</strong> a la papelera de Google Drive. Podrás restaurarlo desde Google Drive si lo necesitas.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-neutral-100">
              <button
                type="button"
                disabled={isTrashingItem}
                onClick={() => setPendingTrashItem(null)}
                className="px-4 py-2 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-semibold text-neutral-700 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isTrashingItem}
                onClick={confirmTrashItem}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {isTrashingItem ? 'Moviendo...' : 'Mover a papelera'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
