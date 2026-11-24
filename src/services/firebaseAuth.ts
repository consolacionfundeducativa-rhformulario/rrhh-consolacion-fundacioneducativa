import { initializeApp } from '@firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged, User } from '@firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { findUserAccessByEmail } from '../utils/fundacionStorage';

// Firebase is used exclusively for Google Auth & Google Workspace OAuth access tokens (NO Firestore).
export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/forms.body',
  'https://www.googleapis.com/auth/forms.body.readonly',
  'https://www.googleapis.com/auth/forms.responses.readonly',
] as const;

function createGoogleProvider(restrictDomain: boolean): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  WORKSPACE_SCOPES.forEach((scope) => provider.addScope(scope));
  provider.setCustomParameters(
    restrictDomain
      ? { prompt: 'select_account', hd: 'colegiosconsolacion.com' }
      : { prompt: 'select_account' }
  );
  return provider;
}

export const googleProvider = createGoogleProvider(true);
export const workspaceProvider = createGoogleProvider(false);

// Strict in-memory cache for Google Workspace OAuth access token (never localStorage/sessionStorage).
let cachedWorkspaceToken: string | null = null;
const tokenListeners = new Set<(token: string | null) => void>();

export function setWorkspaceAccessToken(token: string | null): void {
  cachedWorkspaceToken = token;
  tokenListeners.forEach((listener) => listener(token));
}

export function getWorkspaceAccessToken(): string | null {
  return cachedWorkspaceToken;
}

export function subscribeWorkspaceToken(callback: (token: string | null) => void): () => void {
  tokenListeners.add(callback);
  callback(cachedWorkspaceToken);
  return () => {
    tokenListeners.delete(callback);
  };
}

// Automatically clear in-memory OAuth token when user signs out.
onAuthStateChanged(auth, (firebaseUser) => {
  if (!firebaseUser) {
    setWorkspaceAccessToken(null);
  }
});

export const ADMIN_EMAILS = [
  'rhformulario@colegiosconsolacion.com',
  'mjosecondomina@colegiosconsolacion.com',
  'recursoshumanos@colegiosconsolacion.com',
];
export const INSTITUTIONAL_DOMAIN = 'colegiosconsolacion.com';

export function isUserAdmin(email?: string | null): boolean {
  const normalized = email?.toLowerCase().trim();
  if (!normalized) return false;
  if (ADMIN_EMAILS.includes(normalized)) return true;

  const invitedRecord = findUserAccessByEmail(normalized);
  if (invitedRecord) {
    return invitedRecord.activo !== false;
  }

  return normalized.endsWith(`@${INSTITUTIONAL_DOMAIN}`);
}

export async function loginWithGoogle(allowAnyDomain = false): Promise<User> {
  const provider = allowAnyDomain ? workspaceProvider : googleProvider;
  const result = await signInWithPopup(auth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (credential?.accessToken) {
    setWorkspaceAccessToken(credential.accessToken);
  }
  return result.user;
}

export async function connectGoogleWorkspace(): Promise<{ user: User; accessToken: string }> {
  const result = await signInWithPopup(auth, workspaceProvider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  const accessToken = credential?.accessToken;
  if (!accessToken) {
    throw new Error('No se obtuvo el token de Google Workspace. Asegúrate de conceder los permisos solicitados.');
  }
  setWorkspaceAccessToken(accessToken);
  return { user: result.user, accessToken };
}

export async function logoutFromFirebase(): Promise<void> {
  setWorkspaceAccessToken(null);
  await signOut(auth);
}

export function subscribeAuthUser(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}
