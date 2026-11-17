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
  workspaceToken: string | null;
  connectWorkspace: () => Promise<string | null>;
  loginGoogle: () => Promise<void>;
  selectPredefinedAdmin: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  authError: string | null;
  clearAuthError: () => void;
  authorizedAdmins: string[];
}

const LOCAL_STORAGE_ADMIN_KEY = 'consolacion_active_admin_session';

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [workspaceToken, setWorkspaceToken] = useState<string | null>(null);

  useEffect(() => {
    const unsubToken = subscribeWorkspaceToken((token) => {
      setWorkspaceToken(token);
    });
    // 1. Check for active Firebase Auth session
    const unsubscribe = subscribeAuthUser((firebaseUser: User | null) => {
      if (firebaseUser && firebaseUser.email) {
        const isAdmin = isUserAdmin(firebaseUser.email);
        const appUser: AppUser = {
          uid: firebaseUser.uid,
          email: firebaseUser.email,
          displayName: firebaseUser.displayName || firebaseUser.email.split('@')[0],
          photoURL: firebaseUser.photoURL,
          role: isAdmin ? 'admin' : 'viewer',
          isGoogleAuth: true
        };
        setUser(appUser);
        setLoading(false);
        try {
          localStorage.setItem(LOCAL_STORAGE_ADMIN_KEY, JSON.stringify(appUser));
        } catch (_) {}
      } else {
        // If not authenticated via Firebase, check if an admin was previously selected in localStorage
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
      unsubToken();
      unsubscribe();
    };
  }, []);

  const connectWorkspace = async (): Promise<string | null> => {
    setAuthError(null);
    const { user: fbUser, accessToken } = await connectGoogleWorkspace();
    if (fbUser?.email && isUserAdmin(fbUser.email)) {
      const appUser: AppUser = {
        uid: fbUser.uid,
        email: fbUser.email,
        displayName: fbUser.displayName || fbUser.email.split('@')[0],
        photoURL: fbUser.photoURL,
        role: 'admin',
        isGoogleAuth: true,
      };
      setUser(appUser);
      try {
        localStorage.setItem(LOCAL_STORAGE_ADMIN_KEY, JSON.stringify(appUser));
      } catch (_) {}
    }
    return accessToken;
  };

  const loginGoogle = async () => {
    setAuthError(null);
    setLoading(true);
    try {
      const fbUser = await loginWithGoogle();
      if (!fbUser.email) {
        throw new Error('La cuenta de Google no contiene un correo electrónico válido.');
      }
      const adminStatus = isUserAdmin(fbUser.email);
      const appUser: AppUser = {
        uid: fbUser.uid,
        email: fbUser.email,
        displayName: fbUser.displayName || fbUser.email.split('@')[0],
        photoURL: fbUser.photoURL,
        role: adminStatus ? 'admin' : 'viewer',
        isGoogleAuth: true
      };

      setUser(appUser);
      try {
        localStorage.setItem(LOCAL_STORAGE_ADMIN_KEY, JSON.stringify(appUser));
      } catch (_) {}
    } catch (err: any) {
      console.error('[Auth] Error al iniciar sesión con Google:', err);
      // Friendly translations for common Firebase Auth errors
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
        isGoogleAuth: false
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

  const isAdmin = user ? isUserAdmin(user.email) : false;
  const isAuthorized = user ? isAdmin : false;

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAdmin,
        isAuthorized,
        workspaceToken,
        connectWorkspace,
        loginGoogle,
        selectPredefinedAdmin,
        logout,
        authError,
        clearAuthError: () => setAuthError(null),
        authorizedAdmins: ADMIN_EMAILS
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
