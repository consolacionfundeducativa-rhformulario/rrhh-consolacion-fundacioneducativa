import React, { createContext, useContext, useState, useEffect } from 'react';
import { User } from '@firebase/auth';
import {
  loginWithGoogle,
  logoutFromFirebase,
  subscribeAuthUser,
  isUserAdmin,
  ADMIN_EMAILS,
  connectGoogleWorkspace,
  subscribeWorkspaceToken,
} from '../services/firebaseAuth';
import {
  findUserAccessByEmail,
  acceptUserInvitation,
  getUsersAccessSyncMeta,
  markUsersAccessSynced,
  getUsersAccessBundle,
  getUsersAccessSettings,
} from '../utils/fundacionStorage';
import { UserPermissionItem } from '../data/settingsMock';
import { isSupabaseConfigured } from '../services/supabase';
import { saveUsersAccessSettingsRemote } from '../services/supabaseData';

export interface AppUser {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string | null;
  role: 'admin' | 'viewer';
  isGoogleAuth: boolean;
}

export interface PendingInviteInfo {
  email: string;
  token: string;
  status: 'checking' | 'valid' | 'invalid';
  user?: UserPermissionItem;
}

interface AuthContextType {
  user: AppUser | null;
  loading: boolean;
  isAdmin: boolean;
  isAuthorized: boolean;
  userPermission: UserPermissionItem | null;
  pendingInvite: PendingInviteInfo | null;
  acceptPendingInvite: () => Promise<void>;
  dismissPendingInvite: () => void;
  workspaceToken: string | null;
  connectWorkspace: () => Promise<string | null>;
  loginGoogle: (allowAnyDomain?: boolean) => Promise<void>;
  selectPredefinedAdmin: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  authError: string | null;
  clearAuthError: () => void;
  authorizedAdmins: string[];
}

const LOCAL_STORAGE_ADMIN_KEY = 'consolacion_active_admin_session';

const AuthContext = createContext<AuthContextType | undefined>(undefined);

async function syncAcceptedInviteToRemoteIfNeeded(): Promise<void> {
  if (!isSupabaseConfigured() || !getUsersAccessSyncMeta().pendingSync) return;
  const bundle = getUsersAccessBundle();
  try {
    await saveUsersAccessSettingsRemote(bundle.items, bundle.updatedAt);
    markUsersAccessSynced(bundle.updatedAt);
  } catch {
    // Will retry via App.tsx sync listener when network/session stabilizes
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [workspaceToken, setWorkspaceToken] = useState<string | null>(null);
  const [accessRevision, setAccessRevision] = useState<number>(0);
  const [rawInviteParams, setRawInviteParams] = useState<{ email: string; token: string } | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const url = new URL(window.location.href);
      const token = (url.searchParams.get('invite') || '').trim();
      const email = (url.searchParams.get('email') || '').toLowerCase().trim();
      if (token && email) {
        url.searchParams.delete('invite');
        url.searchParams.delete('email');
        window.history.replaceState({}, document.title, url.pathname + url.search + url.hash);
        return { email, token };
      }
    } catch {
      // Ignore malformed URL
    }
    return null;
  });

  useEffect(() => {
    const onUsersChanged = () => {
      setAccessRevision((prev) => prev + 1);
    };
    window.addEventListener('users_access_changed', onUsersChanged);

    const unsubToken = subscribeWorkspaceToken((token) => {
      setWorkspaceToken(token);
    });

    const unsubscribe = subscribeAuthUser((firebaseUser: User | null) => {
      if (firebaseUser && firebaseUser.email) {
        const invitedMatch = findUserAccessByEmail(firebaseUser.email);
        if (invitedMatch && invitedMatch.activo !== false) {
          const accepted = acceptUserInvitation(firebaseUser.email);
          if (accepted.matched) {
            void syncAcceptedInviteToRemoteIfNeeded();
          }
        }
        const isAdmin = isUserAdmin(firebaseUser.email);
        const appUser: AppUser = {
          uid: firebaseUser.uid,
          email: firebaseUser.email,
          displayName: firebaseUser.displayName || invitedMatch?.nombre || firebaseUser.email.split('@')[0],
          photoURL: firebaseUser.photoURL,
          role: isAdmin ? 'admin' : 'viewer',
          isGoogleAuth: true,
        };
        setUser(appUser);
        setLoading(false);
        try {
          localStorage.setItem(LOCAL_STORAGE_ADMIN_KEY, JSON.stringify(appUser));
        } catch (_) {}
      } else {
        try {
          const saved = typeof window !== 'undefined' ? localStorage.getItem(LOCAL_STORAGE_ADMIN_KEY) : null;
          if (saved) {
            const parsed = JSON.parse(saved) as AppUser;
            if (parsed && parsed.email && isUserAdmin(parsed.email)) {
              setUser(parsed);
            } else {
              setUser(null);
            }
          } else {
            setUser(null);
          }
        } catch (_) {
          setUser(null);
        }
        setLoading(false);
      }
    });

    return () => {
      window.removeEventListener('users_access_changed', onUsersChanged);
      unsubToken();
      unsubscribe();
    };
  }, []);

  const pendingInvite: PendingInviteInfo | null = React.useMemo(() => {
    if (!rawInviteParams) return null;
    const matched = findUserAccessByEmail(rawInviteParams.email);
    if (!matched) {
      return {
        email: rawInviteParams.email,
        token: rawInviteParams.token,
        status: accessRevision > 0 ? 'invalid' : 'checking',
      };
    }
    if (matched.activo !== false && matched.inviteToken && matched.inviteToken === rawInviteParams.token) {
      return {
        email: rawInviteParams.email,
        token: rawInviteParams.token,
        status: 'valid',
        user: matched,
      };
    }
    return { email: rawInviteParams.email, token: rawInviteParams.token, status: 'invalid' };
  }, [rawInviteParams, user, accessRevision]);

  const acceptPendingInvite = async () => {
    if (!rawInviteParams) return;
    setAuthError(null);
    const res = acceptUserInvitation(rawInviteParams.email, rawInviteParams.token);
    if (!res.matched || !res.user) {
      setAuthError('El enlace de invitación no es válido o el usuario ha sido desactivado.');
      return;
    }
    await syncAcceptedInviteToRemoteIfNeeded();
    const appUser: AppUser = {
      uid: `invite-${res.user.id}`,
      email: res.user.email,
      displayName: res.user.nombre,
      photoURL: null,
      role: 'admin',
      isGoogleAuth: false,
    };
    setUser(appUser);
    setRawInviteParams(null);
    try {
      localStorage.setItem(LOCAL_STORAGE_ADMIN_KEY, JSON.stringify(appUser));
    } catch (_) {}
  };

  const dismissPendingInvite = () => {
    setRawInviteParams(null);
  };

  const connectWorkspace = async (): Promise<string | null> => {
    setAuthError(null);
    const { user: fbUser, accessToken } = await connectGoogleWorkspace();
    if (fbUser?.email) {
      const invitedMatch = findUserAccessByEmail(fbUser.email);
      if (invitedMatch && invitedMatch.activo !== false) {
        const res = acceptUserInvitation(fbUser.email);
        if (res.matched) {
          await syncAcceptedInviteToRemoteIfNeeded();
        }
      }
      if (isUserAdmin(fbUser.email)) {
        const appUser: AppUser = {
          uid: fbUser.uid,
          email: fbUser.email,
          displayName: fbUser.displayName || invitedMatch?.nombre || fbUser.email.split('@')[0],
          photoURL: fbUser.photoURL,
          role: 'admin',
          isGoogleAuth: true,
        };
        setUser(appUser);
        try {
          localStorage.setItem(LOCAL_STORAGE_ADMIN_KEY, JSON.stringify(appUser));
        } catch (_) {}
      }
    }
    return accessToken;
  };

  const loginGoogle = async (allowAnyDomain = false) => {
    setAuthError(null);
    setLoading(true);
    try {
      const hasExternalUsers = getUsersAccessSettings().some(
        (u) => u.activo !== false && !u.email.toLowerCase().endsWith('@colegiosconsolacion.com')
      );
      const shouldAllowExternal =
        allowAnyDomain || hasExternalUsers || Boolean(pendingInvite && pendingInvite.status === 'valid');
      const fbUser = await loginWithGoogle(shouldAllowExternal);
      if (!fbUser.email) {
        throw new Error('La cuenta de Google no contiene un correo electrónico válido.');
      }
      const invitedMatch = findUserAccessByEmail(fbUser.email);
      if (invitedMatch && invitedMatch.activo !== false) {
        const res = acceptUserInvitation(fbUser.email);
        if (res.matched) {
          await syncAcceptedInviteToRemoteIfNeeded();
        }
      }
      const adminStatus = isUserAdmin(fbUser.email);
      const appUser: AppUser = {
        uid: fbUser.uid,
        email: fbUser.email,
        displayName: fbUser.displayName || invitedMatch?.nombre || fbUser.email.split('@')[0],
        photoURL: fbUser.photoURL,
        role: adminStatus ? 'admin' : 'viewer',
        isGoogleAuth: true,
      };

      setUser(appUser);
      setRawInviteParams(null);
      try {
        localStorage.setItem(LOCAL_STORAGE_ADMIN_KEY, JSON.stringify(appUser));
      } catch (_) {}
    } catch (err: any) {
      console.error('[Auth] Error al iniciar sesión con Google:', err);
      if (err.code === 'auth/popup-blocked') {
        setAuthError('El navegador ha bloqueado la ventana emergente de Google. Por favor, permite ventanas emergentes o utiliza el selector de administradores.');
      } else if (err.code === 'auth/popup-closed-by-user') {
        setAuthError('Has cerrado la ventana de inicio de sesión de Google antes de finalizar.');
      } else if (err.code === 'auth/cancelled-popup-request') {
        setAuthError('Operación cancelada.');
      } else {
        setAuthError(err.message || 'Error al autenticarse con Google.');
      }
    } finally {
      setLoading(false);
    }
  };

  const selectPredefinedAdmin = async (email: string) => {
    setAuthError(null);
    setLoading(true);
    try {
      const normalizedEmail = email.toLowerCase().trim();
      let name = 'Administrador de Selección';
      if (normalizedEmail.includes('mjose')) {
        name = 'María José Condomina';
      } else if (normalizedEmail.includes('recursos')) {
        name = 'Equipo de Recursos Humanos';
      } else if (normalizedEmail.includes('rhformulario')) {
        name = 'Sede Central · RRHH Formulario';
      }

      const appUser: AppUser = {
        uid: `admin-${normalizedEmail.replace(/[@.]/g, '_')}`,
        email: normalizedEmail,
        displayName: name,
        photoURL: null,
        role: 'admin',
        isGoogleAuth: false,
      };

      setUser(appUser);
      try {
        localStorage.setItem(LOCAL_STORAGE_ADMIN_KEY, JSON.stringify(appUser));
      } catch (_) {}
    } catch (err: any) {
      console.error('[Auth] Error seleccionando administrador:', err);
      setAuthError('Error activando la cuenta de administrador.');
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    setLoading(true);
    try {
      await logoutFromFirebase();
    } catch (e) {
      console.error('[Auth] Error al cerrar sesión en Firebase:', e);
    } finally {
      setUser(null);
      try {
        if (typeof window !== 'undefined') {
          localStorage.removeItem(LOCAL_STORAGE_ADMIN_KEY);
        }
      } catch (_) {}
      setLoading(false);
    }
  };

  const userPermission = user ? findUserAccessByEmail(user.email) || null : null;
  const isAdmin = user ? isUserAdmin(user.email) : false;
  const isAuthorized = user ? isAdmin : false;

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAdmin,
        isAuthorized,
        userPermission,
        pendingInvite,
        acceptPendingInvite,
        dismissPendingInvite,
        workspaceToken,
        connectWorkspace,
        loginGoogle,
        selectPredefinedAdmin,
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
