import type { Session } from '@supabase/supabase-js';
import { getSupabaseClient } from './supabase';
import { findUserAccessByEmail } from '../utils/fundacionStorage';
import { setWorkspaceAccessToken } from './workspaceTokenStore';
import { connectGoogleFormsOAuth } from './googleFormsOAuth';

/**
 * Acceso a la aplicación: solo con una cuenta de Google, a través de Supabase Auth.
 *
 * Quién entra lo decide la base de datos (función `public.tiene_acceso()`, ver
 * `supabase/migrations/20261215_acceso_con_supabase_auth.sql`): los superadministradores de esta
 * lista y las personas dadas de alta y activas en Ajustes → Usuarios. Lo que se comprueba aquí,
 * en el navegador, solo decide qué pantalla se enseña; los datos los protege la base de datos.
 */

/** Superadministradores. Deben coincidir con la lista de `public.tiene_acceso()`. */
export const ADMIN_EMAILS = [
  'mjosecondomina@colegiosconsolacion.com',
  'mjosecondomina@consolacion.org',
  'rhformulario@colegiosconsolacion.com',
  'recursoshumanos@colegiosconsolacion.org',
];

/** Permisos de Google que se piden al entrar: Drive (CV y copias) y Formularios. */
export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/forms.body',
  'https://www.googleapis.com/auth/forms.body.readonly',
  'https://www.googleapis.com/auth/forms.responses.readonly',
] as const;

export function normalizeEmail(email?: string | null): string {
  return (email || '').toLowerCase().trim();
}

/** Comprobación local (solo para la interfaz): superadministrador o alta activa en la lista. */
export function isUserAdminLocally(email?: string | null): boolean {
  const normalized = normalizeEmail(email);
  if (!normalized) return false;
  if (ADMIN_EMAILS.includes(normalized)) return true;
  const invited = findUserAccessByEmail(normalized);
  return Boolean(invited && invited.activo !== false);
}

/**
 * Pregunta a la base de datos si la sesión actual tiene acceso. Si la función aún no existe
 * (no se ha ejecutado la migración), se usa la comprobación local.
 */
export async function checkAccessOnServer(email: string): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  const { data, error } = await client.rpc('tiene_acceso');
  if (!error) return data === true;
  const missingFunction = error.code === 'PGRST202' || /tiene_acceso/i.test(error.message || '');
  if (missingFunction) {
    console.warn('[Acceso] Falta la función tiene_acceso() en Supabase: se usa la lista local.');
    return isUserAdminLocally(email);
  }
  throw error;
}

/** Abre el acceso con Google (la página va a Google y vuelve aquí con la sesión). */
export async function signInWithGoogle(): Promise<void> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase no está configurado. Define VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.');
  }
  const { error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${window.location.origin}${window.location.pathname}`,
      scopes: WORKSPACE_SCOPES.join(' '),
      queryParams: { prompt: 'select_account' },
    },
  });
  if (error) throw error;
}

/** Guarda el permiso de Google (Drive/Formularios) que llega con una sesión recién abierta. */
export function captureProviderToken(session: Session | null): void {
  if (session?.provider_token) {
    setWorkspaceAccessToken(session.provider_token, 3500);
  }
}

/**
 * Renueva el permiso de Google para Drive y Formularios sin salir de la aplicación (ventana de
 * Google). El de la sesión dura una hora.
 */
export async function renewWorkspaceToken(loginHint?: string): Promise<string> {
  let hint = loginHint;
  if (!hint) {
    const { data } = (await getSupabaseClient()?.auth.getSession()) || { data: { session: null } };
    hint = data.session?.user?.email || undefined;
  }
  return connectGoogleFormsOAuth({ loginHint: hint, scopes: [...WORKSPACE_SCOPES] });
}

export async function signOutEverywhere(): Promise<void> {
  setWorkspaceAccessToken(null);
  const client = getSupabaseClient();
  if (client) await client.auth.signOut();
}
