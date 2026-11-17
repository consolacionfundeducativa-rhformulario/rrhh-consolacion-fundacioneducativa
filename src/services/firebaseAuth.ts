import { initializeApp } from '@firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged, User } from '@firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

// Firebase is used exclusively to authenticate staff with Google.
export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account', hd: 'colegiosconsolacion.com' });

export const ADMIN_EMAILS = [
  'rhformulario@colegiosconsolacion.com',
  'mjosecondomina@colegiosconsolacion.com',
  'recursoshumanos@colegiosconsolacion.com',
];
export const INSTITUTIONAL_DOMAIN = 'colegiosconsolacion.com';

export function isUserAdmin(email?: string | null): boolean {
  const normalized = email?.toLowerCase().trim();
  return Boolean(normalized && (ADMIN_EMAILS.includes(normalized) || normalized.endsWith(`@${INSTITUTIONAL_DOMAIN}`)));
}

export async function loginWithGoogle(): Promise<User> {
  const { user } = await signInWithPopup(auth, googleProvider);
  return user;
}
export async function logoutFromFirebase(): Promise<void> { await signOut(auth); }
export function subscribeAuthUser(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}
