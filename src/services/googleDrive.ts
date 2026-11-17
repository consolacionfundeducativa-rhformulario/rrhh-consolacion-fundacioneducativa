import { GoogleAuthProvider, signInWithPopup } from '@firebase/auth';
import { auth } from './firebaseAuth';

export const PARENT_DRIVE_FOLDER_ID = '1KCdGQnnyx4KQi4sJptFvyoCpdZsS9jVq';
export const BASE_DRIVE_FOLDER_URL = `https://drive.google.com/drive/folders/${PARENT_DRIVE_FOLDER_ID}`;

let cachedDriveToken: string | null = null;

export const setCachedDriveToken = (token: string | null) => {
  cachedDriveToken = token;
};

export const getCachedDriveToken = (): string | null => {
  return cachedDriveToken;
};

/**
 * Initiates Google OAuth Popup to grant Drive folder & file creation access.
 */
export async function authenticateGoogleDrive(): Promise<string> {
  const provider = new GoogleAuthProvider();
  provider.addScope('https://www.googleapis.com/auth/drive.file');
  provider.setCustomParameters({
    prompt: 'select_account',
  });

  const result = await signInWithPopup(auth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  const token = credential?.accessToken;

  if (!token) {
    throw new Error('No se pudo obtener el token de acceso de Google Drive.');
  }

  cachedDriveToken = token;
  return token;
}

export interface DriveFolderResult {
  folderId: string;
  folderUrl: string;
  folderName: string;
  createdOnGoogleDrive: boolean;
}

/**
 * Creates a subfolder in Google Drive inside the target parent folder (1KCdGQnnyx4KQi4sJptFvyoCpdZsS9jVq)
 * named after the candidate's surname (apellidos).
 */
export async function createCandidateDriveFolder(
  apellidos: string,
  explicitToken?: string | null
): Promise<DriveFolderResult> {
  const folderName = (apellidos || 'DOCUMENTACIÓN ASPIRANTE').toUpperCase().trim();
  const token = explicitToken || cachedDriveToken;

  if (token) {
    try {
      const response = await fetch('https://www.googleapis.com/drive/v3/files', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: folderName,
          mimeType: 'application/vnd.google-apps.folder',
          parents: [PARENT_DRIVE_FOLDER_ID],
        }),
      });

      if (response.ok) {
        const data = await response.json();
        const folderId = data.id;
        const folderUrl = `https://drive.google.com/drive/folders/${folderId}`;
        console.log(`[Google Drive] Carpeta creada con éxito en Google Drive: "${folderName}" (ID: ${folderId})`);
        return {
          folderId,
          folderUrl,
          folderName,
          createdOnGoogleDrive: true,
        };
      } else {
        const errorText = await response.text();
        console.warn('[Google Drive] Error al llamar a la API de Drive:', errorText);
      }
    } catch (err) {
      console.error('[Google Drive] Error de red o token expirado:', err);
    }
  }

  // Fallback URL referencing the parent folder for candidate documentation
  const fallbackUrl = `https://drive.google.com/drive/folders/${PARENT_DRIVE_FOLDER_ID}?q=${encodeURIComponent(folderName)}`;
  return {
    folderId: `folder-${Date.now()}`,
    folderUrl: fallbackUrl,
    folderName,
    createdOnGoogleDrive: false,
  };
}

/**
 * Uploads a document into a specific Google Drive folder.
 */
export async function uploadFileToDriveFolder(
  folderId: string,
  fileName: string,
  content: string | Blob,
  mimeType = 'application/pdf',
  explicitToken?: string | null
): Promise<{ fileId: string; webViewLink: string }> {
  const token = explicitToken || cachedDriveToken;
  if (!token) {
    throw new Error('Se requiere un token de acceso de Google Drive activo.');
  }

  const metadata = {
    name: fileName,
    parents: [folderId],
  };

  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));

  const fileBlob = typeof content === 'string' ? new Blob([content], { type: mimeType }) : content;
  form.append('file', fileBlob);

  const response = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: form,
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Error al subir archivo a Drive: ${errorText}`);
  }

  const data = await response.json();
  return {
    fileId: data.id,
    webViewLink: data.webViewLink || `https://drive.google.com/file/d/${data.id}/view`,
  };
}

/**
 * Ensures Google authentication, creates folder with candidate surname in parent folder (1KCdGQnnyx4KQi4sJptFvyoCpdZsS9jVq),
 * and uploads all candidate documentation files into it.
 */
export async function syncCandidateFolderAndFilesToDrive(
  apellidos: string,
  documents: { name: string; content?: string | Blob; mimeType?: string }[],
  explicitToken?: string | null
): Promise<{ folderId: string; folderUrl: string; uploadedFiles: { name: string; url: string }[] }> {
  let token = explicitToken || cachedDriveToken;
  if (!token) {
    token = await authenticateGoogleDrive();
  }

  // 1. Create candidate folder inside parent folder 1KCdGQnnyx4KQi4sJptFvyoCpdZsS9jVq
  const folderRes = await createCandidateDriveFolder(apellidos, token);

  // 2. Upload documents into the created folder
  const uploadedFiles: { name: string; url: string }[] = [];
  for (const docItem of documents) {
    try {
      const uploadRes = await uploadFileToDriveFolder(
        folderRes.folderId,
        docItem.name,
        docItem.content || `Documento oficial de selección: ${docItem.name} (${apellidos})`,
        docItem.mimeType || 'application/pdf',
        token
      );
      uploadedFiles.push({ name: docItem.name, url: uploadRes.webViewLink });
    } catch (e) {
      console.warn(`[Google Drive] No se pudo subir el archivo ${docItem.name}:`, e);
    }
  }

  return {
    folderId: folderRes.folderId,
    folderUrl: folderRes.folderUrl,
    uploadedFiles,
  };
}
