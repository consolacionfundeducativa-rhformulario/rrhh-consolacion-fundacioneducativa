import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  ADMIN_EMAILS,
  captureProviderToken,
  checkAccessOnServer,
  normalizeEmail,
  renewWorkspaceToken,
  signInWithGoogle,
  signOutEverywhere,
} from '../services/auth';
import { subscribeWorkspaceToken } from '../services/workspaceTokenStore';
import { getSupabaseClient } from '../services/supabase';
import { CANDIDATES_STORE, idbClear } from '../services/localCache';
import { findUserAccessByEmail } from '../utils/fundacionStorage';
import { UserPermissionItem } from '../data/settingsMock';

export interface AppUser {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string | null;
  role: 'admin' | 'viewer';
  isGoogleAuth: boolean;
}

interface AuthContextType {
  user: AppUser | null;
  loading: boolean;
  isAdmin: boolean;
  isAuthorized: boolean;
  userPermission: UserPermissionItem | null;
  /** Correo de un enlace de invitación abierto (solo para avisar con qué cuenta entrar). */
  inviteEmail: string | null;
  workspaceToken: string | null;
  connectWorkspace: () => Promise<string | null>;
  loginGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  authError: string | null;
  clearAuthError: () => void;
  authorizedAdmins: string[];
}

/** Sesión guardada por el acceso anterior (sin verificar). Se borra al arrancar. */
const LEGACY_SESSION_KEY = 'consolacion_active_admin_session';

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function readUrlOnce(): { inviteEmail: string | null; oauthError: string | null } {
  if (typeof window === 'undefined') return { inviteEmail: null, oauthError: null };
  try {
    window.localStorage.removeItem(LEGACY_SESSION_KEY);
  } catch {
    // almacenamiento no disponible
  }
  try {
    const url = new URL(window.location.href);
    const inviteEmail = normalizeEmail(url.searchParams.get('email')) || null;
    const hashParams = new URLSearchParams(url.hash.replace(/^#/, ''));
    const oauthError =
      url.searchParams.get('error_description') ||
      hashParams.get('error_description') ||
      url.searchParams.get('error') ||
      null;
    const toRemove = ['invite', 'email', 'error', 'error_code', 'error_description'];
    if (toRemove.some((k) => url.searchParams.has(k)) || hashParams.has('error')) {
      toRemove.forEach((k) => url.searchParams.delete(k));
      window.history.replaceState({}, document.title, url.pathname + url.search);
    }
    return { inviteEmail, oauthError };
  } catch {
    return { inviteEmail: null, oauthError: null };
  }
}

/** Quita de la dirección el ?code=… que deja la vuelta desde Google. */
function removeOAuthCodeFromUrl(): boolean {
  try {
    const url = new URL(window.location.href);
    if (!url.searchParams.has('code')) return false;
    url.searchParams.delete('code');
    window.history.replaceState({}, document.title, url.pathname + url.search + url.hash);
    return true;
  } catch {
    return false;
  }
}

function toAppUser(session: Session, authorized: boolean): AppUser {
  const u = session.user;
  const email = normalizeEmail(u.email);
  const meta = (u.user_metadata || {}) as Record<string, any>;
  return {
    uid: u.id,
    email,
    displayName: meta.full_name || meta.name || findUserAccessByEmail(email)?.nombre || email.split('@')[0],
    photoURL: meta.avatar_url || meta.picture || null,
    role: authorized ? 'admin' : 'viewer',
    isGoogleAuth: true,
  };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [initialUrl] = useState(readUrlOnce);
  const [user, setUser] = useState<AppUser | null>(null);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(
    initialUrl.oauthError ? `Google no completó el acceso: ${initialUrl.oauthError}` : null
  );
  const [workspaceToken, setWorkspaceToken] = useState<string | null>(null);
  const checkedUserIdRef = useRef<string | null>(null);

  useEffect(() => {
    const unsubToken = subscribeWorkspaceToken(setWorkspaceToken);
    const client = getSupabaseClient();
    if (!client) {
      setAuthError('Supabase no está configurado. Define VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.');
      setLoading(false);
      return unsubToken;
    }

    let active = true;

    const applySession = async (session: Session | null) => {
      const cameBackFromGoogle = removeOAuthCodeFromUrl();
      if (!session?.user) {
        checkedUserIdRef.current = null;
        if (!active) return;
        if (cameBackFromGoogle) {
          setAuthError(
            'El acceso con Google no se completó en este navegador. Vuelve a pulsar «Entrar con Google» desde esta misma dirección.'
          );
        }
        setUser(null);
        setIsAuthorized(false);
        setLoading(false);
        return;
      }
      if (checkedUserIdRef.current === session.user.id) return;
      checkedUserIdRef.current = session.user.id;
      setLoading(true);
      const email = normalizeEmail(session.user.email);
      let authorized = false;
      try {
        authorized = email ? await checkAccessOnServer(email) : false;
      } catch (err: any) {
        console.error('[Acceso] No se pudo comprobar el acceso:', err);
        checkedUserIdRef.current = null;
        if (active) setAuthError('No se pudo comprobar tu acceso. Revisa la conexión y vuelve a intentarlo.');
      }
      if (!active) return;
      setUser(toAppUser(session, authorized));
      setIsAuthorized(authorized);
      setLoading(false);
    };

    const { data } = client.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' || event === 'INITIAL_SESSION') captureProviderToken(session);
      if (event === 'SIGNED_OUT') {
        checkedUserIdRef.current = null;
      }
      // Fuera del aviso de Supabase: no se puede llamar a la base de datos desde dentro.
      window.setTimeout(() => void applySession(session), 0);
    });

    return () => {
      active = false;
      unsubToken();
      data.subscription.unsubscribe();
    };
  }, []);

  const loginGoogle = async () => {
    setAuthError(null);
    setLoading(true);
    try {
      await signInWithGoogle();
      // La página se va a Google; al volver, la sesión se abre sola.
    } catch (err: any) {
      console.error('[Acceso] Error al iniciar sesión con Google:', err);
      setAuthError(err?.message || 'No se pudo abrir el acceso con Google.');
      setLoading(false);
    }
  };

  const connectWorkspace = async (): Promise<string | null> => {
    setAuthError(null);
    return renewWorkspaceToken(user?.email);
  };

  const logout = async () => {
    setLoading(true);
    try {
      await signOutEverywhere();
    } catch (e) {
      console.error('[Acceso] Error al cerrar sesión:', e);
    } finally {
      // La copia local de las fichas no se queda en el navegador.
      await idbClear(CANDIDATES_STORE).catch(() => false);
      checkedUserIdRef.current = null;
      setUser(null);
      setIsAuthorized(false);
      setLoading(false);
    }
  };

  const userPermission = user ? findUserAccessByEmail(user.email) || null : null;

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAdmin: isAuthorized,
        isAuthorized,
        userPermission,
        inviteEmail: initialUrl.inviteEmail,
        workspaceToken,
        connectWorkspace,
        loginGoogle,
        logout,
        authError,
        clearAuthError: () => setAuthError(null),
        authorizedAdmins: ADMIN_EMAILS,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe utilizarse dentro de un AuthProvider');
  }
  return context;
};
