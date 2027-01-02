import { Candidate, CandidateDetailed } from '../types';
import { buildValoracionAutomatica } from '../utils/candidateScoring';
import { DriveKeywordCandidateHit, tokenizeSearchQuery } from '../utils/candidateKeywordSearch';
import { extractTextFromBuffer, normalizeExtractedText } from '../utils/documentTextExtractor';
import { getWorkspaceAccessToken, setWorkspaceAccessToken } from './workspaceTokenStore';
import { renewWorkspaceToken } from './auth';

export const DEFAULT_PARENT_DRIVE_FOLDER_ID = '1KCdGQnnyx4KQi4sJptFvyoCpdZsS9jVq';
export const PARENT_DRIVE_FOLDER_ID = DEFAULT_PARENT_DRIVE_FOLDER_ID;
export const BASE_DRIVE_FOLDER_URL = `https://drive.google.com/drive/folders/${DEFAULT_PARENT_DRIVE_FOLDER_ID}`;

let configuredDriveRootFolderId: string = DEFAULT_PARENT_DRIVE_FOLDER_ID;

export function extractGoogleDriveFolderId(urlOrId?: string): string {
  const clean = (urlOrId || '').trim();
  if (!clean) return '';

  // Matches https://drive.google.com/drive/folders/{ID} or /u/0/folders/{ID}
  const folderMatch = clean.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  if (folderMatch && folderMatch[1]) {
    return folderMatch[1];
  }

  // Matches ?id={ID} or &id={ID}
  const queryMatch = clean.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (queryMatch && queryMatch[1]) {
    return queryMatch[1];
  }

  // Direct Drive folder ID
  if (/^[a-zA-Z0-9_-]{10,}$/.test(clean)) {
    return clean;
  }

  return '';
}

export function buildGoogleDriveFolderUrl(folderId?: string): string {
  const cleanId = extractGoogleDriveFolderId(folderId) || DEFAULT_PARENT_DRIVE_FOLDER_ID;
  return `https://drive.google.com/drive/folders/${cleanId}`;
}

export function setConfiguredDriveRootFolderId(urlOrId?: string): string {
  const extracted = extractGoogleDriveFolderId(urlOrId);
  configuredDriveRootFolderId = extracted || DEFAULT_PARENT_DRIVE_FOLDER_ID;
  return configuredDriveRootFolderId;
}

export function getConfiguredDriveRootFolderId(): string {
  return configuredDriveRootFolderId || DEFAULT_PARENT_DRIVE_FOLDER_ID;
}

export const setCachedDriveToken = (token: string | null) => {
  setWorkspaceAccessToken(token);
};

export const getCachedDriveToken = (): string | null => {
  return getWorkspaceAccessToken();
};

/**
 * Initiates Google OAuth Popup to grant Workspace (Drive & Forms) access.
 */
export async function authenticateGoogleDrive(): Promise<string> {
  return renewWorkspaceToken();
}

export interface DriveItem {
  id: string;
  name: string;
  mimeType: string;
  webViewLink?: string;
  modifiedTime?: string;
  size?: string;
  parents?: string[];
}

export interface DriveFolderResult {
  folderId: string;
  folderUrl: string;
  folderName: string;
  createdOnGoogleDrive: boolean;
  reusedExisting?: boolean;
}

export interface CandidateDriveSyncResult {
  candidateId: string;
  candidateName: string;
  folderName: string;
  folderId: string;
  folderUrl: string;
  reusedExisting: boolean;
  uploadedFiles: Array<{
    name: string;
    fileId: string;
    url: string;
    updatedExisting: boolean;
  }>;
}

function escapeDriveQueryLiteral(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeFileSegment(value: string): string {
  return (value || 'CANDIDATO')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60) || 'CANDIDATO';
}

async function parseDriveApiError(res: Response, fallback: string): Promise<Error> {
  let detail = fallback;
  try {
    const json = await res.json();
    detail = json?.error?.message || detail;
  } catch {
    try {
      const txt = await res.text();
      if (txt) detail = txt;
    } catch {
      // ignore
    }
  }
  if (res.status === 401) {
    return new Error(`Sesión de Google Drive caducada (401). Vuelve a iniciar sesión con Google. (${detail})`);
  }
  if (res.status === 403) {
    return new Error(`Permisos insuficientes en Google Drive (403). Verifica acceso a la carpeta raíz. (${detail})`);
  }
  if (res.status === 404) {
    return new Error(`Carpeta o archivo no encontrado en Google Drive (404). Comprueba el ID/URL de la carpeta raíz. (${detail})`);
  }
  return new Error(`Google Drive API (${res.status}): ${detail}`);
}

/**
 * Derives a clean normalized folder name based on the candidate's surnames (apellidos).
 */
export function resolveCandidateSurnameFolderName(
  candidate?: Partial<Candidate> | null,
  detailed?: Partial<CandidateDetailed> | null
): string {
  const apellidosRaw = (detailed?.personal?.apellidos || '').replace(/\s+/g, ' ').trim();
  if (apellidosRaw) {
    return apellidosRaw.toUpperCase();
  }

  const nombreRaw = (detailed?.personal?.nombre || '').replace(/\s+/g, ' ').trim();
  const fullName = (candidate?.name || '').replace(/\s+/g, ' ').trim();

  if (fullName && nombreRaw) {
    const lowerFull = fullName.toLowerCase();
    const lowerNombre = nombreRaw.toLowerCase();
    if (lowerFull.startsWith(lowerNombre)) {
      const rest = fullName.slice(nombreRaw.length).trim();
      if (rest) return rest.toUpperCase();
    }
  }

  if (fullName) {
    const tokens = fullName.split(/\s+/).filter(Boolean);
    if (tokens.length >= 2) {
      return tokens.slice(1).join(' ').toUpperCase();
    }
    return fullName.toUpperCase();
  }

  return 'DOCUMENTACION ASPIRANTE';
}

/**
 * Retrieves metadata for a Google Drive folder to verify access & name.
 */
export async function getDriveFolderMetadata(
  folderIdOrUrl?: string,
  explicitToken?: string | null
): Promise<DriveItem> {
  const token = explicitToken || getWorkspaceAccessToken();
  if (!token) {
    throw new Error('Conecta tu cuenta de Google para acceder a Google Drive.');
  }

  const folderId = extractGoogleDriveFolderId(folderIdOrUrl) || getConfiguredDriveRootFolderId();
  const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(folderId)}?supportsAllDrives=true&fields=id,name,mimeType,webViewLink,modifiedTime,parents`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    throw await parseDriveApiError(res, 'No se pudo verificar la carpeta en Google Drive.');
  }

  return (await res.json()) as DriveItem;
}

/**
 * Lists folders and files inside a Google Drive folder (supports My Drive and Shared Drives).
 */
export async function listDriveFolderContents(
  folderIdOrUrl?: string,
  explicitToken?: string | null
): Promise<DriveItem[]> {
  const token = explicitToken || getWorkspaceAccessToken();
  if (!token) {
    throw new Error('Conecta tu cuenta de Google para listar el contenido de Google Drive.');
  }

  const folderId = extractGoogleDriveFolderId(folderIdOrUrl) || getConfiguredDriveRootFolderId();
  const q = `'${escapeDriveQueryLiteral(folderId)}' in parents and trashed = false`;
  const params = new URLSearchParams({
    q,
    pageSize: '200',
    orderBy: 'folder,name',
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
    fields: 'files(id,name,mimeType,webViewLink,modifiedTime,size,parents)',
  });

  const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    throw await parseDriveApiError(res, 'Error al listar los archivos de la carpeta en Google Drive.');
  }

  const data = await res.json();
  return Array.isArray(data.files) ? (data.files as DriveItem[]) : [];
}

/**
 * Finds an existing subfolder by exact name inside parentFolderId.
 */
export async function findDriveSubfolderByName(
  folderName: string,
  parentFolderId?: string,
  explicitToken?: string | null
): Promise<DriveItem | null> {
  const token = explicitToken || getWorkspaceAccessToken();
  if (!token) return null;

  const targetParentId = extractGoogleDriveFolderId(parentFolderId) || getConfiguredDriveRootFolderId();
  const q = `'${escapeDriveQueryLiteral(targetParentId)}' in parents and name = '${escapeDriveQueryLiteral(folderName)}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
  const params = new URLSearchParams({
    q,
    pageSize: '10',
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
    fields: 'files(id,name,mimeType,webViewLink,modifiedTime)',
  });

  const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    return null;
  }
  const data = await res.json();
  return Array.isArray(data.files) && data.files.length > 0 ? (data.files[0] as DriveItem) : null;
}

/**
 * Finds an existing file by name inside folderId to avoid creating duplicates on re-sync.
 */
async function findDriveFileByName(
  folderId: string,
  fileName: string,
  token: string
): Promise<DriveItem | null> {
  const q = `'${escapeDriveQueryLiteral(folderId)}' in parents and name = '${escapeDriveQueryLiteral(fileName)}' and mimeType != 'application/vnd.google-apps.folder' and trashed = false`;
  const params = new URLSearchParams({
    q,
    pageSize: '5',
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
    fields: 'files(id,name,mimeType,webViewLink)',
  });

  const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return null;
  const data = await res.json();
  return Array.isArray(data.files) && data.files.length > 0 ? (data.files[0] as DriveItem) : null;
}

/**
 * Finds or creates a subfolder in Google Drive inside the target parent folder
 * named after the candidate's surname (apellidos).
 */
export async function findOrCreateCandidateDriveFolder(
  apellidos: string,
  parentFolderId?: string,
  explicitToken?: string | null
): Promise<DriveFolderResult> {
  const folderName = (apellidos || 'DOCUMENTACIÓN ASPIRANTE').replace(/\s+/g, ' ').trim().toUpperCase();
  const targetParentId = extractGoogleDriveFolderId(parentFolderId) || getConfiguredDriveRootFolderId();
  const token = explicitToken || getWorkspaceAccessToken();

  if (!token) {
    throw new Error('Se requiere iniciar sesión con Google para crear carpetas reales en Google Drive.');
  }

  // 1. Check if folder already exists inside targetParentId
  const existing = await findDriveSubfolderByName(folderName, targetParentId, token);
  if (existing) {
    return {
      folderId: existing.id,
      folderUrl: existing.webViewLink || buildGoogleDriveFolderUrl(existing.id),
      folderName: existing.name || folderName,
      createdOnGoogleDrive: true,
      reusedExisting: true,
    };
  }

  // 2. Create new folder
  const response = await fetch(
    'https://www.googleapis.com/drive/v3/files?supportsAllDrives=true&fields=id,name,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: folderName,
        mimeType: 'application/vnd.google-apps.folder',
        parents: [targetParentId],
      }),
    }
  );

  if (!response.ok) {
    throw await parseDriveApiError(response, `No se pudo crear la carpeta "${folderName}" en Google Drive.`);
  }

  const data = await response.json();
  const folderId = data.id;
  return {
    folderId,
    folderUrl: data.webViewLink || buildGoogleDriveFolderUrl(folderId),
    folderName: data.name || folderName,
    createdOnGoogleDrive: true,
    reusedExisting: false,
  };
}

/**
 * Backward-compatible helper used by candidate registration / TabAdministracion.
 * Uses configured root folder and falls back gracefully if offline/unauthenticated when called passively.
 */
export async function createCandidateDriveFolder(
  apellidos: string,
  explicitToken?: string | null,
  parentFolderId?: string
): Promise<DriveFolderResult> {
  const folderName = (apellidos || 'DOCUMENTACIÓN ASPIRANTE').replace(/\s+/g, ' ').trim().toUpperCase();
  const targetParentId = extractGoogleDriveFolderId(parentFolderId) || getConfiguredDriveRootFolderId();
  const token = explicitToken || getWorkspaceAccessToken();

  if (token) {
    try {
      return await findOrCreateCandidateDriveFolder(folderName, targetParentId, token);
    } catch (err) {
      console.warn('[Google Drive] No se pudo crear carpeta en vivo:', err);
    }
  }

  const fallbackUrl = `https://drive.google.com/drive/folders/${targetParentId}?q=${encodeURIComponent(folderName)}`;
  return {
    folderId: `folder-${Date.now()}`,
    folderUrl: fallbackUrl,
    folderName,
    createdOnGoogleDrive: false,
    reusedExisting: false,
  };
}

/**
 * Uploads or updates a document inside a specific Google Drive folder.
 */
export async function uploadFileToDriveFolder(
  folderId: string,
  fileName: string,
  content: string | Blob,
  mimeType = 'application/pdf',
  explicitToken?: string | null,
  upsertByName = true,
  driveTargetMimeType?: string
): Promise<{ fileId: string; webViewLink: string; updatedExisting: boolean }> {
  const token = explicitToken || getWorkspaceAccessToken();
  if (!token) {
    throw new Error('Se requiere un token de acceso de Google Drive activo.');
  }

  const fileBlob = typeof content === 'string' ? new Blob([content], { type: mimeType }) : content;
  const existing = upsertByName ? await findDriveFileByName(folderId, fileName, token) : null;

  const metadataMime = driveTargetMimeType || mimeType.split(';')[0].trim() || 'application/octet-stream';
  const form = new FormData();
  const metadata = existing
    ? { name: fileName, mimeType: metadataMime }
    : { name: fileName, parents: [folderId], mimeType: metadataMime };

  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', fileBlob);

  const endpoint = existing
    ? `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(existing.id)}?uploadType=multipart&supportsAllDrives=true&fields=id,name,webViewLink`
    : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id,name,webViewLink';

  const response = await fetch(endpoint, {
    method: existing ? 'PATCH' : 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: form,
  });

  if (!response.ok) {
    throw await parseDriveApiError(response, `Error al subir "${fileName}" a Google Drive.`);
  }

  const data = await response.json();
  return {
    fileId: data.id,
    webViewLink: data.webViewLink || `https://drive.google.com/file/d/${data.id}/view`,
    updatedExisting: Boolean(existing),
  };
}

/**
 * Moves a file or folder in Google Drive to Trash (recoverable).
 */
export async function trashDriveItem(
  itemId: string,
  explicitToken?: string | null
): Promise<void> {
  const token = explicitToken || getWorkspaceAccessToken();
  if (!token) {
    throw new Error('Conecta tu cuenta de Google para gestionar archivos en Google Drive.');
  }

  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(itemId)}?supportsAllDrives=true`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ trashed: true }),
    }
  );

  if (!res.ok) {
    throw await parseDriveApiError(res, 'No se pudo mover el elemento a la papelera en Google Drive.');
  }
}

/**
 * Builds a complete, clean HTML dossier report for a candidate (safe-escaped).
 */
export function buildCandidateReportHtml(
  candidate: Candidate,
  detailed: CandidateDetailed
): string {
  const tipoPuesto = candidate.department?.toLowerCase().includes('pas') ? 'pas' : 'docente';
  const autoVal = detailed.valoracion?.valoracionAutomatica || buildValoracionAutomatica(detailed, tipoPuesto);
  const fullName = `${detailed.personal?.nombre || ''} ${detailed.personal?.apellidos || ''}`.trim() || candidate.name;
  const generatedAt = new Date().toLocaleString('es-ES');

  const colegiosList = (detailed.postulaA?.colegiosInteres || [])
    .map((c) => `<li>${escapeHtml(c)}</li>`)
    .join('') || '<li>Sin especificar</li>';

  const puntosFuertesList = (autoVal.puntosFuertes || [])
    .map((p) => `<li>${escapeHtml(p)}</li>`)
    .join('');

  const criteriosRows = (tipoPuesto === 'pas' ? autoVal.criteriosPas : autoVal.criteriosDocente)
    .map(
      (c) => `
      <tr>
        <td>${escapeHtml(c.nombre)}</td>
        <td>${c.cumpleRequisito ? 'Sí' : 'Pendiente / No'}</td>
        <td style="text-align:right;font-family:monospace;">${c.puntuacionObtenida} / ${c.puntuacionMaxima}</td>
        <td>${escapeHtml(c.justificacion)}</td>
      </tr>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>Informe Candidato · ${escapeHtml(fullName)}</title>
  <style>
    @page { size: A4 portrait; margin: 14mm; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; margin: 0 auto; padding: 14mm; max-width: 210mm; box-sizing: border-box; line-height: 1.5; background: #fff; }
    @media print { body { padding: 0; max-width: none; } .card { break-inside: avoid; page-break-inside: avoid; } }
    .header { border-bottom: 3px solid #0284c7; padding-bottom: 14px; margin-bottom: 22px; display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; }
    .brand { font-size: 12px; color: #0369a1; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; }
    h1 { font-size: 22px; margin: 4px 0 0; }
    .meta { font-size: 12px; color: #475569; text-align: right; }
    .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; margin-bottom: 18px; }
    .card { border: 1px solid #cbd5e1; border-radius: 10px; padding: 14px 16px; background: #f8fafc; }
    .card h2 { font-size: 13px; text-transform: uppercase; letter-spacing: 0.04em; color: #0369a1; margin: 0 0 10px; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; }
    .kv { font-size: 13px; margin: 4px 0; }
    .kv strong { color: #334155; }
    table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 12px; }
    th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; }
    th { background: #e0f2fe; color: #0c4a6e; font-weight: 700; }
    ul { margin: 6px 0 0 18px; padding: 0; font-size: 13px; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">Fundación Educativa Colegios Consolación · Expediente de Selección</div>
      <h1>${escapeHtml(fullName)}</h1>
      <div style="font-size:13px;color:#334155;margin-top:4px;">
        Ref: <strong>${escapeHtml(detailed.refId || candidate.id)}</strong> · Estado: <strong>${escapeHtml(detailed.estadoGeneral || candidate.stageLabel)}</strong>
      </div>
    </div>
    <div class="meta">
      <div>Generado: ${escapeHtml(generatedAt)}</div>
      <div>Fecha alta: ${escapeHtml(candidate.appliedDate || '—')}</div>
    </div>
  </div>

  <div class="grid">
    <div class="card">
      <h2>Datos Personales</h2>
      <div class="kv"><strong>Apellidos:</strong> ${escapeHtml(resolveCandidateSurnameFolderName(candidate, detailed))}</div>
      <div class="kv"><strong>Nombre:</strong> ${escapeHtml(detailed.personal?.nombre || '—')}</div>
      <div class="kv"><strong>DNI / NIE:</strong> ${escapeHtml(detailed.personal?.dni || '—')}</div>
      <div class="kv"><strong>Email:</strong> ${escapeHtml(detailed.personal?.email || candidate.email || '—')}</div>
      <div class="kv"><strong>Teléfono:</strong> ${escapeHtml(detailed.personal?.telefono || candidate.phone || '—')}</div>
      <div class="kv"><strong>Localidad / Provincia:</strong> ${escapeHtml([detailed.personal?.ciudad || candidate.city, detailed.personal?.provincia || candidate.province].filter(Boolean).join(', ') || '—')}</div>
    </div>

    <div class="card">
      <h2>Titulación, Máster e Idiomas</h2>
      <div class="kv"><strong>1ª Titulación:</strong> ${escapeHtml(detailed.titulacion?.primeraTitulacion?.estudios || candidate.education || '—')}</div>
      <div class="kv"><strong>2ª Titulación:</strong> ${escapeHtml(detailed.titulacion?.segundaTitulacion?.estudios || '—')}</div>
      <div class="kv"><strong>Máster Profesorado:</strong> ${escapeHtml(detailed.titulacion?.master?.estudios || '—')}</div>
      <div class="kv"><strong>DECA:</strong> ${detailed.titulacion?.master?.deca ? 'Sí' : 'No'}</div>
      <div class="kv"><strong>Idiomas:</strong> Inglés (${escapeHtml(detailed.titulacion?.idiomas?.ingles || candidate.bilingualLevel || '—')}) · Valenciano (${escapeHtml(detailed.titulacion?.idiomas?.valenciano || '—')}) · Catalán (${escapeHtml(detailed.titulacion?.idiomas?.catalan || '—')})</div>
      <div class="kv"><strong>Experiencia declarada:</strong> ${escapeHtml(candidate.experienceYears ?? 0)} año(s)</div>
    </div>
  </div>

  <div class="grid">
    <div class="card">
      <h2>Postulación y Colegios de Interés</h2>
      <div class="kv"><strong>Etapas:</strong> ${escapeHtml((detailed.postulaA?.nivelesEducativos || []).join(', ') || candidate.department || '—')}</div>
      <div class="kv"><strong>Especialidad:</strong> ${escapeHtml(candidate.specialty || '—')}</div>
      <div class="kv"><strong>Colegios elegidos:</strong></div>
      <ul>${colegiosList}</ul>
      <div class="kv" style="margin-top:8px;"><strong>Archivo / Referencia CV:</strong> ${escapeHtml(detailed.personal?.cvArchivo || detailed.postulaA?.cvNombreArchivo || 'Sin adjunto registrado')}</div>
    </div>

    <div class="card">
      <h2>Valoración y Baremo Automático</h2>
      <div class="kv"><strong>Puntuación Global:</strong> ${escapeHtml(autoVal.puntuacionGlobal)} / 10 (${escapeHtml(autoVal.porcentajeAfinidad)}% afinidad · ${escapeHtml(autoVal.nivelIdoneidad)})</div>
      <div class="kv"><strong>Resultado Entrevista:</strong> ${escapeHtml(detailed.valoracion?.entrevista?.resultado || 'En Proceso')}</div>
      <div class="kv"><strong>Puntos Fuertes:</strong></div>
      <ul>${puntosFuertesList || '<li>Pendiente de valoración presencial</li>'}</ul>
    </div>
  </div>

  <div class="card" style="margin-bottom:18px;">
    <h2>Informes de Valoración y Entrevista</h2>
    <div class="kv"><strong>Informe RRHH:</strong> ${escapeHtml(detailed.valoracion?.reportes?.informeRrhh || 'Sin anotaciones registradas.')}</div>
    <div class="kv"><strong>Informe Tutor / Dirección:</strong> ${escapeHtml(detailed.valoracion?.reportes?.informeDireccion || detailed.valoracion?.reportes?.informeTutor || 'Sin anotaciones registradas.')}</div>
    <div class="kv"><strong>Comentarios del candidato:</strong> ${escapeHtml(detailed.postulaA?.comentarios || '—')}</div>
  </div>

  ${
    criteriosRows
      ? `<div class="card">
          <h2>Desglose de Baremación Automática</h2>
          <table>
            <thead>
              <tr>
                <th>Criterio</th>
                <th>Cumple</th>
                <th style="text-align:right;">Puntos</th>
                <th>Justificación</th>
              </tr>
            </thead>
            <tbody>${criteriosRows}</tbody>
          </table>
        </div>`
      : ''
  }
</body>
</html>`;
}

/**
 * Builds a plain-text CV metadata & summary sheet (or accompanies uploaded local CV files).
 */
export function buildCandidateCvSummaryText(
  candidate: Candidate,
  detailed: CandidateDetailed
): string {
  const apellidos = resolveCandidateSurnameFolderName(candidate, detailed);
  const fullName = `${detailed.personal?.nombre || ''} ${detailed.personal?.apellidos || ''}`.trim() || candidate.name;
  const cvName = detailed.personal?.cvArchivo || detailed.postulaA?.cvNombreArchivo || 'No adjuntado en ficha';
  const cvDate = detailed.personal?.cvFechaSubida || candidate.appliedDate || '—';

  return [
    '====================================================================',
    'FICHA CURRICULAR Y DOCUMENTAL DEL CANDIDATO',
    'Fundación Educativa Colegios Consolación',
    '====================================================================',
    `Carpeta (Apellidos): ${apellidos}`,
    `Nombre completo:     ${fullName}`,
    `DNI / NIE:           ${detailed.personal?.dni || '—'}`,
    `Email:               ${detailed.personal?.email || candidate.email || '—'}`,
    `Teléfono:            ${detailed.personal?.telefono || candidate.phone || '—'}`,
    `Ubicación:           ${[detailed.personal?.ciudad || candidate.city, detailed.personal?.provincia || candidate.province].filter(Boolean).join(', ') || '—'}`,
    '',
    '--- CURRÍCULUM VITAE (CV) ---',
    `Archivo CV en ficha: ${cvName}`,
    `Tamaño registrado:   ${detailed.personal?.cvTamano || detailed.postulaA?.cvTamano || '—'}`,
    `Fecha registro CV:   ${cvDate}`,
    `Carpeta Drive prev.: ${detailed.driveFolderUrl || 'Ninguna vinculada previamente'}`,
    '',
    '--- TITULACIÓN Y MÉRITOS ---',
    `1ª Titulación:       ${detailed.titulacion?.primeraTitulacion?.estudios || candidate.education || '—'}`,
    `Universidad / Año:   ${detailed.titulacion?.primeraTitulacion?.universidad || '—'} (${detailed.titulacion?.primeraTitulacion?.anioFinalizacion || '—'})`,
    `2ª Titulación:       ${detailed.titulacion?.segundaTitulacion?.estudios || '—'}`,
    `Máster Profesorado:  ${detailed.titulacion?.master?.estudios || '—'}`,
    `DECA:                ${detailed.titulacion?.master?.deca ? 'Sí' : 'No'}`,
    `Inglés:              ${detailed.titulacion?.idiomas?.ingles || candidate.bilingualLevel || '—'}`,
    `Valenciano / Catal.: ${detailed.titulacion?.idiomas?.valenciano || '—'} / ${detailed.titulacion?.idiomas?.catalan || '—'}`,
    `Experiencia (años):  ${candidate.experienceYears ?? 0}`,
    '',
    '--- COLEGIOS DE INTERÉS ---',
    ...(detailed.postulaA?.colegiosInteres?.length ? detailed.postulaA.colegiosInteres.map((c) => `  • ${c}`) : ['  • Sin especificar']),
    '',
    '--- DATOS ADMINISTRATIVOS ---',
    `NIF / NAF / IBAN:    ${detailed.administracion?.nif || '—'} | ${detailed.administracion?.numSeguridadSocial || '—'} | ${detailed.administracion?.iban || '—'}`,
    `Observaciones:       ${detailed.postulaA?.comentarios || '—'}`,
    '',
    `Sincronizado el:     ${new Date().toLocaleString('es-ES')}`,
  ].join('\n');
}

function toPdfSafeText(value: unknown): string {
  return String(value ?? '')
    .replace(/[•●▪]/g, '-')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[—–]/g, '-')
    .replace(/…/g, '...')
    .replace(/€/g, 'EUR')
    .replace(/[^\x20-\xFF\n\r\t]/g, ' ');
}

/**
 * Generates a structured Word-compatible .doc document (MIME application/msword)
 * using semantic HTML + MS Office XML namespaces so it opens cleanly in Word and Google Docs.
 */
export function buildCandidateReportDocHtml(
  candidate: Candidate,
  detailed: CandidateDetailed
): string {
  const tipoPuesto = candidate.department?.toLowerCase().includes('pas') ? 'pas' : 'docente';
  const autoVal = detailed.valoracion?.valoracionAutomatica || buildValoracionAutomatica(detailed, tipoPuesto);
  const fullName = `${detailed.personal?.nombre || ''} ${detailed.personal?.apellidos || ''}`.trim() || candidate.name;
  const apellidos = resolveCandidateSurnameFolderName(candidate, detailed);
  const generatedAt = new Date().toLocaleString('es-ES');

  const colegiosItems = (detailed.postulaA?.colegiosInteres || [])
    .map((c) => `<li style="margin:2px 0;">${escapeHtml(c)}</li>`)
    .join('') || '<li>Sin especificar</li>';

  const puntosFuertesItems = (autoVal.puntosFuertes || [])
    .map((p) => `<li style="margin:2px 0;">${escapeHtml(p)}</li>`)
    .join('') || '<li>Pendiente de valoración presencial</li>';

  const criterios = tipoPuesto === 'pas' ? autoVal.criteriosPas : autoVal.criteriosDocente;
  const criteriosRows = criterios
    .map(
      (c) => `
      <tr>
        <td style="border:1px solid #cbd5e1;padding:6px 8px;">${escapeHtml(c.nombre)}</td>
        <td style="border:1px solid #cbd5e1;padding:6px 8px;">${c.cumpleRequisito ? 'Sí' : 'Pendiente / No'}</td>
        <td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:right;">${c.puntuacionObtenida} / ${c.puntuacionMaxima}</td>
        <td style="border:1px solid #cbd5e1;padding:6px 8px;">${escapeHtml(c.justificacion)}</td>
      </tr>`
    )
    .join('');

  return `<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40"
      lang="es">
<head>
  <meta charset="utf-8" />
  <title>Informe Candidato - ${escapeHtml(fullName)}</title>
  <!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom><w:DoNotOptimizeForBrowser/></w:WordDocument></xml><![endif]-->
  <style>
    @page Section1 {
      size: 210mm 297mm;
      margin: 15mm 15mm 15mm 15mm;
      mso-header-margin: 10mm;
      mso-footer-margin: 10mm;
      mso-paper-source: 0;
    }
    div.Section1 { page: Section1; width: 100%; max-width: 180mm; margin: 0 auto; }
    body { font-family: Calibri, Arial, sans-serif; color: #0f172a; font-size: 10.5pt; line-height: 1.4; }
    h1 { font-size: 18pt; color: #0f172a; margin: 4px 0; }
    h2 { font-size: 11.5pt; color: #0369a1; text-transform: uppercase; border-bottom: 1.5pt solid #0284c7; padding-bottom: 3px; margin: 16px 0 8px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 10px; font-size: 10pt; }
    th { background-color: #e0f2fe; color: #0c4a6e; border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
    td { vertical-align: top; }
  </style>
</head>
<body>
<div class="Section1">
  <table style="border-bottom:2pt solid #0284c7;margin-bottom:14px;">
    <tr>
      <td style="padding:6px 0;">
        <div style="font-size:9pt;font-weight:bold;color:#0369a1;text-transform:uppercase;">Fundación Educativa Colegios Consolación · Expediente de Selección</div>
        <h1>${escapeHtml(fullName)}</h1>
        <div style="font-size:10pt;color:#334155;">Ref: <strong>${escapeHtml(detailed.refId || candidate.id)}</strong> &middot; Estado: <strong>${escapeHtml(detailed.estadoGeneral || candidate.stageLabel)}</strong></div>
      </td>
      <td style="padding:6px 0;text-align:right;font-size:9pt;color:#475569;">
        <div>Generado: ${escapeHtml(generatedAt)}</div>
        <div>Fecha alta: ${escapeHtml(candidate.appliedDate || '—')}</div>
      </td>
    </tr>
  </table>

  <h2>1. Datos Personales</h2>
  <table>
    <tr>
      <td style="border:1px solid #cbd5e1;padding:6px 8px;width:50%;"><strong>Apellidos:</strong> ${escapeHtml(apellidos)}</td>
      <td style="border:1px solid #cbd5e1;padding:6px 8px;width:50%;"><strong>Nombre:</strong> ${escapeHtml(detailed.personal?.nombre || '—')}</td>
    </tr>
    <tr>
      <td style="border:1px solid #cbd5e1;padding:6px 8px;"><strong>DNI / NIE:</strong> ${escapeHtml(detailed.personal?.dni || '—')}</td>
      <td style="border:1px solid #cbd5e1;padding:6px 8px;"><strong>Teléfono:</strong> ${escapeHtml(detailed.personal?.telefono || candidate.phone || '—')}</td>
    </tr>
    <tr>
      <td style="border:1px solid #cbd5e1;padding:6px 8px;"><strong>Email:</strong> ${escapeHtml(detailed.personal?.email || candidate.email || '—')}</td>
      <td style="border:1px solid #cbd5e1;padding:6px 8px;"><strong>Localidad / Provincia:</strong> ${escapeHtml([detailed.personal?.ciudad || candidate.city, detailed.personal?.provincia || candidate.province].filter(Boolean).join(', ') || '—')}</td>
    </tr>
  </table>

  <h2>2. Titulación, Máster e Idiomas</h2>
  <table>
    <tr>
      <td style="border:1px solid #cbd5e1;padding:6px 8px;"><strong>1ª Titulación:</strong> ${escapeHtml(detailed.titulacion?.primeraTitulacion?.estudios || candidate.education || '—')} (${escapeHtml(detailed.titulacion?.primeraTitulacion?.universidad || '—')})</td>
      <td style="border:1px solid #cbd5e1;padding:6px 8px;"><strong>2ª Titulación:</strong> ${escapeHtml(detailed.titulacion?.segundaTitulacion?.estudios || '—')}</td>
    </tr>
    <tr>
      <td style="border:1px solid #cbd5e1;padding:6px 8px;"><strong>Máster Profesorado:</strong> ${escapeHtml(detailed.titulacion?.master?.estudios || '—')}</td>
      <td style="border:1px solid #cbd5e1;padding:6px 8px;"><strong>DECA:</strong> ${detailed.titulacion?.master?.deca ? 'Sí' : 'No'} &middot; <strong>Experiencia:</strong> ${escapeHtml(candidate.experienceYears ?? 0)} año(s)</td>
    </tr>
    <tr>
      <td colspan="2" style="border:1px solid #cbd5e1;padding:6px 8px;"><strong>Idiomas:</strong> Inglés (${escapeHtml(detailed.titulacion?.idiomas?.ingles || candidate.bilingualLevel || '—')}) &middot; Valenciano (${escapeHtml(detailed.titulacion?.idiomas?.valenciano || '—')}) &middot; Catalán (${escapeHtml(detailed.titulacion?.idiomas?.catalan || '—')})</td>
    </tr>
  </table>

  <h2>3. Postulación, Colegios de Interés y CV</h2>
  <table>
    <tr>
      <td style="border:1px solid #cbd5e1;padding:6px 8px;">
        <div><strong>Etapas:</strong> ${escapeHtml((detailed.postulaA?.nivelesEducativos || []).join(', ') || candidate.department || '—')}</div>
        <div><strong>Especialidad:</strong> ${escapeHtml(candidate.specialty || '—')}</div>
        <div><strong>Archivo / Referencia CV:</strong> ${escapeHtml(detailed.personal?.cvArchivo || detailed.postulaA?.cvNombreArchivo || 'Sin adjunto registrado')}</div>
      </td>
      <td style="border:1px solid #cbd5e1;padding:6px 8px;">
        <strong>Colegios elegidos:</strong>
        <ul style="margin:4px 0 0 18px;padding:0;">${colegiosItems}</ul>
      </td>
    </tr>
  </table>

  <h2>4. Valoración y Observaciones</h2>
  <table>
    <tr>
      <td style="border:1px solid #cbd5e1;padding:6px 8px;"><strong>Puntuación Global:</strong> ${escapeHtml(autoVal.puntuacionGlobal)} / 10 (${escapeHtml(autoVal.porcentajeAfinidad)}% afinidad &middot; ${escapeHtml(autoVal.nivelIdoneidad)})</td>
      <td style="border:1px solid #cbd5e1;padding:6px 8px;"><strong>Resultado Entrevista:</strong> ${escapeHtml(detailed.valoracion?.entrevista?.resultado || 'En Proceso')}</td>
    </tr>
    <tr>
      <td colspan="2" style="border:1px solid #cbd5e1;padding:6px 8px;">
        <strong>Puntos Fuertes:</strong>
        <ul style="margin:4px 0 6px 18px;padding:0;">${puntosFuertesItems}</ul>
        <div><strong>Informe RRHH:</strong> ${escapeHtml(detailed.valoracion?.reportes?.informeRrhh || 'Sin anotaciones registradas.')}</div>
        <div><strong>Informe Tutor / Dirección:</strong> ${escapeHtml(detailed.valoracion?.reportes?.informeDireccion || detailed.valoracion?.reportes?.informeTutor || 'Sin anotaciones registradas.')}</div>
        <div><strong>Comentarios del candidato:</strong> ${escapeHtml(detailed.postulaA?.comentarios || '—')}</div>
      </td>
    </tr>
  </table>

  ${
    criteriosRows
      ? `<h2>5. Desglose de Baremación Automática</h2>
         <table>
           <thead>
             <tr>
               <th>Criterio</th>
               <th>Cumple</th>
               <th style="text-align:right;">Puntos</th>
               <th>Justificación</th>
             </tr>
           </thead>
           <tbody>${criteriosRows}</tbody>
         </table>`
      : ''
  }
</div>
</body>
</html>`;
}

export function buildCandidateReportDocBlob(
  candidate: Candidate,
  detailed: CandidateDetailed
): Blob {
  const docHtml = buildCandidateReportDocHtml(candidate, detailed);
  return new Blob(['\uFEFF', docHtml], { type: 'application/msword;charset=utf-8' });
}

/**
 * Generates a real, multi-page A4 institutional PDF binary (Blob) for a candidate using jsPDF.
 */
export async function buildCandidateReportPdfBlob(
  candidate: Candidate,
  detailed: CandidateDetailed
): Promise<Blob> {
  const jsPdfMod = await import('jspdf');
  const JsPDF = (jsPdfMod as any).jsPDF || (jsPdfMod as any).default;
  if (!JsPDF) {
    throw new Error('No se pudo inicializar el generador de PDF (jsPDF).');
  }

  const tipoPuesto = candidate.department?.toLowerCase().includes('pas') ? 'pas' : 'docente';
  const autoVal = detailed.valoracion?.valoracionAutomatica || buildValoracionAutomatica(detailed, tipoPuesto);
  const fullName = toPdfSafeText(
    `${detailed.personal?.nombre || ''} ${detailed.personal?.apellidos || ''}`.trim() || candidate.name
  );
  const apellidos = toPdfSafeText(resolveCandidateSurnameFolderName(candidate, detailed));
  const generatedAt = toPdfSafeText(new Date().toLocaleString('es-ES'));

  const doc = new JsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;
  const maxWidth = pageWidth - marginX * 2;
  let y = 14;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - 14) {
      doc.addPage();
      y = 16;
    }
  };

  // Top institutional banner
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 24, 'F');
  doc.setFillColor(2, 132, 199);
  doc.rect(0, 24, pageWidth, 1.5, 'F');

  doc.setTextColor(186, 230, 253);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.text('FUNDACION EDUCATIVA COLEGIOS CONSOLACION · EXPEDIENTE DE SELECCION', marginX, 8.5);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.text(fullName.slice(0, 65), marginX, 16);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.text(
    toPdfSafeText(`Ref: ${detailed.refId || candidate.id}  |  Estado: ${detailed.estadoGeneral || candidate.stageLabel}  |  Fecha: ${generatedAt}`),
    marginX,
    21.5
  );

  y = 32;

  const drawSectionTitle = (title: string) => {
    ensureSpace(12);
    doc.setFillColor(224, 242, 254);
    doc.rect(marginX, y - 4.5, maxWidth, 6.8, 'F');
    doc.setTextColor(12, 74, 110);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(toPdfSafeText(title), marginX + 2.5, y);
    y += 5.5;
  };

  const drawKeyValue = (label: string, val: unknown) => {
    const cleanLabel = toPdfSafeText(label);
    const cleanVal = toPdfSafeText(val || '-');
    const lines = doc.splitTextToSize(`${cleanLabel}: ${cleanVal}`, maxWidth - 4);
    ensureSpace(lines.length * 4.5 + 1.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.2);
    doc.setTextColor(30, 41, 59);
    for (const line of lines) {
      doc.text(line, marginX + 2, y);
      y += 4.5;
    }
    y += 0.8;
  };

  drawSectionTitle('1. DATOS PERSONALES Y CONTACTO');
  drawKeyValue('Apellidos (Carpeta)', apellidos);
  drawKeyValue('Nombre completo', fullName);
  drawKeyValue('DNI / NIE', detailed.personal?.dni || '-');
  drawKeyValue('Email', detailed.personal?.email || candidate.email || '-');
  drawKeyValue('Telefono', detailed.personal?.telefono || candidate.phone || '-');
  drawKeyValue(
    'Localidad / Provincia',
    [detailed.personal?.ciudad || candidate.city, detailed.personal?.provincia || candidate.province]
      .filter(Boolean)
      .join(', ') || '-'
  );
  drawKeyValue('Fecha de registro', candidate.appliedDate || '-');
  y += 2;

  drawSectionTitle('2. TITULACION, MASTER E IDIOMAS');
  drawKeyValue(
    '1a Titulacion',
    `${detailed.titulacion?.primeraTitulacion?.estudios || candidate.education || '-'} (${detailed.titulacion?.primeraTitulacion?.universidad || '-'})`
  );
  drawKeyValue('2a Titulacion', detailed.titulacion?.segundaTitulacion?.estudios || '-');
  drawKeyValue('Master Profesorado', detailed.titulacion?.master?.estudios || '-');
  drawKeyValue('DECA', detailed.titulacion?.master?.deca ? 'Si' : 'No');
  drawKeyValue(
    'Idiomas',
    `Ingles: ${detailed.titulacion?.idiomas?.ingles || candidate.bilingualLevel || '-'} | Valenciano: ${detailed.titulacion?.idiomas?.valenciano || '-'} | Catalan: ${detailed.titulacion?.idiomas?.catalan || '-'}`
  );
  drawKeyValue('Experiencia declarada', `${candidate.experienceYears ?? 0} ano(s)`);
  y += 2;

  drawSectionTitle('3. POSTULACION, COLEGIOS DE INTERES Y CV');
  drawKeyValue('Etapas educativas', (detailed.postulaA?.nivelesEducativos || []).join(', ') || candidate.department || '-');
  drawKeyValue('Especialidad', candidate.specialty || '-');
  drawKeyValue('Archivo / Ref. CV', detailed.personal?.cvArchivo || detailed.postulaA?.cvNombreArchivo || 'Sin adjunto');
  const colegios = detailed.postulaA?.colegiosInteres || [];
  drawKeyValue('Colegios elegidos', colegios.length > 0 ? colegios.join(' | ') : 'Sin especificar');
  y += 2;

  drawSectionTitle('4. VALORACION Y OBSERVACIONES');
  drawKeyValue(
    'Baremo automatico',
    `${autoVal.puntuacionGlobal} / 10 (${autoVal.porcentajeAfinidad}% afinidad - ${autoVal.nivelIdoneidad})`
  );
  drawKeyValue('Resultado entrevista', detailed.valoracion?.entrevista?.resultado || 'En Proceso');
  drawKeyValue('Puntos fuertes', (autoVal.puntosFuertes || []).join(' | ') || 'Pendiente de valoracion');
  drawKeyValue('Informe RRHH', detailed.valoracion?.reportes?.informeRrhh || 'Sin anotaciones.');
  drawKeyValue(
    'Informe Tutor / Direccion',
    detailed.valoracion?.reportes?.informeDireccion || detailed.valoracion?.reportes?.informeTutor || 'Sin anotaciones.'
  );
  drawKeyValue('Comentarios candidato', detailed.postulaA?.comentarios || '-');
  y += 2;

  const criterios = tipoPuesto === 'pas' ? autoVal.criteriosPas : autoVal.criteriosDocente;
  if (criterios.length > 0) {
    drawSectionTitle('5. DESGLOSE DE BAREMACION AUTOMATICA');
    for (const c of criterios) {
      const rowText = `${toPdfSafeText(c.nombre)} [${c.cumpleRequisito ? 'Cumple' : 'Pendiente'} - ${c.puntuacionObtenida}/${c.puntuacionMaxima}]: ${toPdfSafeText(c.justificacion)}`;
      const wrapped = doc.splitTextToSize(`- ${rowText}`, maxWidth - 4);
      ensureSpace(wrapped.length * 4.2 + 1.5);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.6);
      doc.setTextColor(30, 41, 59);
      for (const wLine of wrapped) {
        doc.text(wLine, marginX + 2, y);
        y += 4.2;
      }
      y += 0.8;
    }
  }

  return doc.output('blob') as Blob;
}

export interface SyncCandidateBundleOptions {
  candidate: Candidate;
  detailed: CandidateDetailed;
  parentFolderId?: string;
  includeInformePdf?: boolean;
  includeInformeDoc?: boolean;
  includeInformeGoogleDoc?: boolean;
  includeCvSummary?: boolean;
  includeDatosJson?: boolean;
  extraFiles?: File[];
  explicitToken?: string | null;
}

/**
 * Synchronizes a chosen candidate into Google Drive:
 * - Creates or reuses a subfolder named by the candidate's surnames (apellidos) inside the root folder.
 * - Uploads Reports in PDF (.pdf) & Word (.doc) [plus optional native Google Doc], CV summary / attached CV files, and full structured JSON data.
 */
export async function syncFullCandidateBundleToDrive(
  options: SyncCandidateBundleOptions
): Promise<CandidateDriveSyncResult> {
  const {
    candidate,
    detailed,
    parentFolderId,
    includeInformePdf = true,
    includeInformeDoc = true,
    includeInformeGoogleDoc = false,
    includeCvSummary = true,
    includeDatosJson = true,
    extraFiles = [],
    explicitToken,
  } = options;

  const token = explicitToken || getWorkspaceAccessToken();
  if (!token) {
    throw new Error('Debes conectar tu cuenta de Google antes de crear carpetas y subir archivos.');
  }

  const apellidosFolderName = resolveCandidateSurnameFolderName(candidate, detailed);
  const safeApellidos = sanitizeFileSegment(apellidosFolderName);
  const safeNombre = sanitizeFileSegment(detailed.personal?.nombre || candidate.name.split(' ')[0] || 'Candidato');

  const folderRes = await findOrCreateCandidateDriveFolder(
    apellidosFolderName,
    parentFolderId,
    token
  );

  const uploadedFiles: CandidateDriveSyncResult['uploadedFiles'] = [];

  if (includeInformePdf) {
    const pdfBlob = await buildCandidateReportPdfBlob(candidate, detailed);
    const fileName = `Informe_${safeApellidos}_${safeNombre}.pdf`;
    const res = await uploadFileToDriveFolder(
      folderRes.folderId,
      fileName,
      pdfBlob,
      'application/pdf',
      token,
      true
    );
    uploadedFiles.push({
      name: fileName,
      fileId: res.fileId,
      url: res.webViewLink,
      updatedExisting: res.updatedExisting,
    });
  }

  if (includeInformeDoc) {
    const docBlob = buildCandidateReportDocBlob(candidate, detailed);
    const fileName = `Informe_${safeApellidos}_${safeNombre}.doc`;
    const res = await uploadFileToDriveFolder(
      folderRes.folderId,
      fileName,
      docBlob,
      'application/msword;charset=utf-8',
      token,
      true,
      'application/msword'
    );
    uploadedFiles.push({
      name: fileName,
      fileId: res.fileId,
      url: res.webViewLink,
      updatedExisting: res.updatedExisting,
    });
  }

  if (includeInformeGoogleDoc) {
    const htmlContent = buildCandidateReportHtml(candidate, detailed);
    const fileName = `Informe_${safeApellidos}_${safeNombre}`;
    const res = await uploadFileToDriveFolder(
      folderRes.folderId,
      fileName,
      htmlContent,
      'text/html;charset=utf-8',
      token,
      true,
      'application/vnd.google-apps.document'
    );
    uploadedFiles.push({
      name: `${fileName} (Google Docs)`,
      fileId: res.fileId,
      url: res.webViewLink,
      updatedExisting: res.updatedExisting,
    });
  }

  if (includeCvSummary) {
    const cvTxt = buildCandidateCvSummaryText(candidate, detailed);
    const fileName = `CV_y_Resumen_${safeApellidos}_${safeNombre}.txt`;
    const res = await uploadFileToDriveFolder(
      folderRes.folderId,
      fileName,
      cvTxt,
      'text/plain;charset=utf-8',
      token,
      true
    );
    uploadedFiles.push({
      name: fileName,
      fileId: res.fileId,
      url: res.webViewLink,
      updatedExisting: res.updatedExisting,
    });
  }

  if (includeDatosJson) {
    const jsonPayload = JSON.stringify(
      {
        syncedAt: new Date().toISOString(),
        carpetaApellidos: apellidosFolderName,
        resumenCandidato: candidate,
        expedienteCompleto: detailed,
      },
      null,
      2
    );
    const fileName = `Datos_Expediente_${safeApellidos}_${safeNombre}.json`;
    const res = await uploadFileToDriveFolder(
      folderRes.folderId,
      fileName,
      jsonPayload,
      'application/json;charset=utf-8',
      token,
      true
    );
    uploadedFiles.push({
      name: fileName,
      fileId: res.fileId,
      url: res.webViewLink,
      updatedExisting: res.updatedExisting,
    });
  }

  for (const file of extraFiles) {
    const res = await uploadFileToDriveFolder(
      folderRes.folderId,
      file.name,
      file,
      file.type || 'application/octet-stream',
      token,
      true
    );
    uploadedFiles.push({
      name: file.name,
      fileId: res.fileId,
      url: res.webViewLink,
      updatedExisting: res.updatedExisting,
    });
  }

  return {
    candidateId: candidate.id,
    candidateName: candidate.name,
    folderName: folderRes.folderName,
    folderId: folderRes.folderId,
    folderUrl: folderRes.folderUrl,
    reusedExisting: Boolean(folderRes.reusedExisting),
    uploadedFiles,
  };
}

/**
 * Downloads or exports a Google Drive file and extracts readable text for full-text search & snippets.
 */
export async function readDriveFileText(
  fileId: string,
  mimeType: string,
  fileName: string,
  explicitToken?: string | null
): Promise<string> {
  const token = explicitToken || getWorkspaceAccessToken();
  if (!token || !fileId) return '';

  try {
    const isGoogleDoc = mimeType === 'application/vnd.google-apps.document';
    const isGoogleSheet = mimeType === 'application/vnd.google-apps.spreadsheet';
    const isGoogleSlides = mimeType === 'application/vnd.google-apps.presentation';

    if (isGoogleDoc || isGoogleSheet || isGoogleSlides) {
      const exportMime = isGoogleSheet ? 'text/csv' : 'text/plain';
      const res = await fetch(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/export?mimeType=${encodeURIComponent(exportMime)}&supportsAllDrives=true`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (!res.ok) return '';
      return normalizeExtractedText(await res.text());
    }

    if (mimeType?.startsWith('image/') || mimeType === 'application/vnd.google-apps.folder') {
      return '';
    }

    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!res.ok) return '';
    const buf = await res.arrayBuffer();
    if (buf.byteLength > 15 * 1024 * 1024) return '';
    return await extractTextFromBuffer(buf, fileName, mimeType);
  } catch (err) {
    console.warn('[Google Drive] No se pudo leer texto de archivo Drive:', err);
    return '';
  }
}

/**
 * Searches Google Drive files (including PDFs, Word docs, Google Docs) for full-text keyword matches
 * and maps each matching file back to its parent surname folder.
 */
export async function searchDriveFilesForKeywords(
  query: string,
  parentFolderId?: string,
  explicitToken?: string | null
): Promise<DriveKeywordCandidateHit[]> {
  const token = explicitToken || getWorkspaceAccessToken();
  if (!token) {
    throw new Error('Conecta tu cuenta de Google Workspace para buscar dentro de los PDFs y documentos en Drive.');
  }

  const tokens = tokenizeSearchQuery(query).slice(0, 5);
  if (tokens.length === 0) return [];

  const rootId = extractGoogleDriveFolderId(parentFolderId) || getConfiguredDriveRootFolderId();

  // Build Drive v3 fullText query across all searched words + ES/VAL/CAT variants
  const { getDriveQueryVariants } = await import('../utils/multilingualMatch');
  const tokenClauses = tokens.map((tok) => {
    const variants = getDriveQueryVariants(tok, 4);
    const orTerms = variants.flatMap((v) => {
      const escaped = escapeDriveQueryLiteral(v);
      return [`fullText contains '${escaped}'`, `name contains '${escaped}'`];
    });
    return `(${orTerms.join(' or ')})`;
  });

  const q = `mimeType != 'application/vnd.google-apps.folder' and trashed = false and ${tokenClauses.join(' and ')}`;
  const params = new URLSearchParams({
    q,
    pageSize: '60',
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
    fields: 'files(id,name,mimeType,webViewLink,parents,size)',
  });

  const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    throw await parseDriveApiError(res, 'No se pudo completar la búsqueda de texto en Google Drive.');
  }

  const data = await res.json();
  const files: DriveItem[] = Array.isArray(data.files) ? data.files : [];
  if (files.length === 0) return [];

  // Resolve parent folders (so we know candidate surname folder name & check root subtree if possible)
  const uniqueParentIds = Array.from(
    new Set(files.map((f) => f.parents?.[0]).filter((id): id is string => Boolean(id)))
  ).slice(0, 40);

  const folderMap = new Map<string, { name: string; url: string; parents: string[] }>();
  await Promise.all(
    uniqueParentIds.map(async (folderId) => {
      try {
        const meta = await getDriveFolderMetadata(folderId, token);
        folderMap.set(folderId, {
          name: meta.name || '',
          url: meta.webViewLink || buildGoogleDriveFolderUrl(folderId),
          parents: meta.parents || [],
        });
      } catch {
        // ignore unreachable parent folders
      }
    })
  );

  // Prioritize files living inside configured root folder or its surname subfolders
  const prioritized = files.filter((f) => {
    const pid = f.parents?.[0];
    if (!pid) return true;
    if (pid === rootId) return true;
    const pMeta = folderMap.get(pid);
    if (!pMeta) return true;
    if (pMeta.parents.length === 0 || pMeta.parents.includes(rootId)) return true;
    return true;
  });

  const hits: DriveKeywordCandidateHit[] = [];
  const topToExtract = prioritized.slice(0, 12);

  await Promise.all(
    prioritized.map(async (file) => {
      const parentId = file.parents?.[0] || '';
      const parentInfo = parentId ? folderMap.get(parentId) : undefined;
      const shouldExtractSnippet =
        topToExtract.some((x) => x.id === file.id) &&
        (!file.size || Number(file.size) <= 6 * 1024 * 1024);

      const extractedText = shouldExtractSnippet
        ? await readDriveFileText(file.id, file.mimeType, file.name, token)
        : '';

      hits.push({
        folderName: parentInfo?.name || '',
        folderUrl: parentInfo?.url || (parentId ? buildGoogleDriveFolderUrl(parentId) : ''),
        fileId: file.id,
        fileName: file.name,
        mimeType: file.mimeType,
        webViewLink: file.webViewLink || `https://drive.google.com/file/d/${file.id}/view`,
        extractedText: extractedText || undefined,
      });
    })
  );

  return hits;
}

export function extractGoogleDriveFileId(urlOrId?: string): string {
  const clean = (urlOrId || '').trim();
  if (!clean || clean.includes('/folders/')) return '';

  const fileDMatch = clean.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (fileDMatch && fileDMatch[1]) {
    return fileDMatch[1];
  }

  const openIdMatch = clean.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (openIdMatch && openIdMatch[1]) {
    return openIdMatch[1];
  }

  if (/^[a-zA-Z0-9_-]{10,}$/.test(clean)) {
    return clean;
  }

  return '';
}

export interface DrivePdfBatchScanResult {
  extractedByCandidateId: Record<string, { fileName: string; fileId: string; webViewLink: string; textoExtraido: string }>;
  scannedCount: number;
  updatedCount: number;
  skippedCount: number;
  /** CV que siguen sin leer después de esta tanda (se leen en la siguiente pulsación). */
  remainingCount: number;
}

/** Añade a la ficha el texto de un CV leído de Drive (sin pisar un texto que ya tuviera). */
export function applyExtractedCvText(
  det: CandidateDetailed,
  info: { fileName: string; fileId: string; webViewLink: string; textoExtraido: string }
): CandidateDetailed {
  const prevDocs = det.driveIndexedDocs || [];
  return {
    ...det,
    personal: {
      ...det.personal,
      cvArchivo: det.personal?.cvArchivo || info.fileName,
      cvTextoExtraido: det.personal?.cvTextoExtraido || info.textoExtraido,
    },
    driveIndexedDocs: [
      ...prevDocs.filter((d) => d.fileId !== info.fileId),
      {
        fileId: info.fileId,
        name: info.fileName,
        mimeType: 'application/pdf',
        webViewLink: info.webViewLink,
        textoExtraido: info.textoExtraido,
        indexedAt: new Date().toISOString(),
      },
    ],
  };
}

/** Fecha de registro «dd/mm/aaaa» (o ISO) en milisegundos, para leer antes los CV más recientes. */
function appliedDateMs(value?: string): number {
  const s = (value || '').trim();
  const dmy = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (dmy) return Date.UTC(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
  const ms = Date.parse(s);
  return Number.isNaN(ms) ? 0 : ms;
}

/** CV que se leen en cada pulsación, para no saturar Google Drive. */
const DRIVE_CV_BATCH_SIZE = 60;

/**
 * Lee y extrae el texto completo de los CV en PDF / Word almacenados en Google Drive
 * para aquellos candidatos que aún no tienen texto extraído localmente.
 */
export async function indexCandidateDriveCvPdfs(
  candidates: Candidate[],
  detailedMap: Record<string, CandidateDetailed>,
  explicitToken?: string | null,
  onProgress?: (current: number, total: number, candidateName: string) => void
): Promise<DrivePdfBatchScanResult> {
  const token = explicitToken || getWorkspaceAccessToken();
  if (!token) {
    throw new Error('Conecta tu cuenta de Google para leer los currículums en PDF desde Google Drive.');
  }

  const pending: Array<{ cand: Candidate; det: CandidateDetailed; fileId: string; folderId: string }> = [];
  for (const cand of candidates) {
    const det = detailedMap[cand.id] || cand.detailedData;
    if (!det) continue;
    const alreadyHasText =
      (det.personal?.cvTextoExtraido || '').trim().length > 40 ||
      (det.postulaA?.cvTextoExtraido || '').trim().length > 40 ||
      (det.driveIndexedDocs || []).some((d) => (d.textoExtraido || '').trim().length > 40);
    if (alreadyHasText) continue;

    const url = det.driveFolderUrl || '';
    if (!url || url.includes(DEFAULT_PARENT_DRIVE_FOLDER_ID)) continue;

    const fileId = extractGoogleDriveFileId(url);
    const folderId = !fileId ? extractGoogleDriveFolderId(url) : '';
    if (fileId || folderId) {
      pending.push({ cand, det, fileId, folderId });
    }
  }

  const extractedByCandidateId: DrivePdfBatchScanResult['extractedByCandidateId'] = {};
  let updatedCount = 0;
  let skippedCount = 0;
  // Primero los más recientes: son los que la criba necesita antes.
  pending.sort((a, b) => appliedDateMs(b.cand.appliedDate) - appliedDateMs(a.cand.appliedDate));
  const maxToScan = pending.slice(0, DRIVE_CV_BATCH_SIZE);

  for (let i = 0; i < maxToScan.length; i++) {
    const item = maxToScan[i];
    onProgress?.(i + 1, maxToScan.length, item.cand.name);
    try {
      let targetFileId = item.fileId;
      let targetMime = 'application/pdf';
      let targetName = item.det.personal?.cvArchivo || `CV_${item.cand.name}.pdf`;
      let targetLink = item.det.driveFolderUrl || '';

      if (!targetFileId && item.folderId) {
        const listUrl = `https://www.googleapis.com/drive/v3/files?q='${encodeURIComponent(
          item.folderId
        )}' in parents and trashed = false and mimeType != 'application/vnd.google-apps.folder'&pageSize=10&supportsAllDrives=true&includeItemsFromAllDrives=true&fields=files(id,name,mimeType,webViewLink,size)`;
        const listRes = await fetch(listUrl, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (listRes.ok) {
          const listJson = await listRes.json();
          const files: DriveItem[] = Array.isArray(listJson.files) ? listJson.files : [];
          const bestFile =
            files.find((f) => /cv|curriculum|curricul/i.test(f.name || '')) ||
            files.find((f) => /pdf/i.test(f.mimeType || '') || /\.pdf$/i.test(f.name || '')) ||
            files[0];
          if (bestFile) {
            targetFileId = bestFile.id;
            targetMime = bestFile.mimeType || targetMime;
            targetName = bestFile.name || targetName;
            targetLink = bestFile.webViewLink || targetLink;
          }
        }
      } else if (targetFileId) {
        const metaRes = await fetch(
          `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
            targetFileId
          )}?supportsAllDrives=true&fields=id,name,mimeType,webViewLink`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (metaRes.ok) {
          const meta = await metaRes.json();
          targetMime = meta.mimeType || targetMime;
          targetName = meta.name || targetName;
          targetLink = meta.webViewLink || targetLink;
        }
      }

      if (!targetFileId) {
        skippedCount++;
        continue;
      }

      const text = await readDriveFileText(targetFileId, targetMime, targetName, token);
      if (text && text.trim().length > 10) {
        extractedByCandidateId[item.cand.id] = {
          fileId: targetFileId,
          fileName: targetName,
          webViewLink: targetLink || `https://drive.google.com/file/d/${targetFileId}/view`,
          textoExtraido: text,
        };
        updatedCount++;
      } else {
        skippedCount++;
      }
    } catch {
      skippedCount++;
    }
  }

  return {
    extractedByCandidateId,
    scannedCount: maxToScan.length,
    updatedCount,
    skippedCount,
    remainingCount: Math.max(0, pending.length - maxToScan.length),
  };
}


