import { setWorkspaceAccessToken } from './workspaceTokenStore';

// Direct client-side Google Identity Services (GIS) OAuth for Google Forms -> Supabase.
// Runs directly against Google, without touching the app session (Supabase Auth).

const GIS_SCRIPT_URL = 'https://accounts.google.com/gsi/client';

export const GOOGLE_FORMS_OAUTH_SCOPES = [
  'https://www.googleapis.com/auth/forms.body.readonly',
  'https://www.googleapis.com/auth/forms.responses.readonly',
  'https://www.googleapis.com/auth/drive.readonly',
] as const;

export const GOOGLE_OAUTH_POPUP_CLOSED = 'GOOGLE_OAUTH_POPUP_CLOSED';

interface GisTokenResponse {
  access_token?: string;
  expires_in?: number | string;
  error?: string;
  error_description?: string;
}

interface GisErrorResponse {
  type?: string;
  message?: string;
}

interface GisTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string; hint?: string }) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            hint?: string;
            prompt?: string;
            callback: (response: GisTokenResponse) => void;
            error_callback?: (error: GisErrorResponse) => void;
          }) => GisTokenClient;
        };
      };
    };
  }
}

let gisLoadPromise: Promise<void> | null = null;

function loadGoogleIdentityScript(): Promise<void> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(new Error('La conexión con Google Forms solo está disponible en el navegador.'));
  }

  if (window.google?.accounts?.oauth2?.initTokenClient) {
    return Promise.resolve();
  }

  if (gisLoadPromise) {
    return gisLoadPromise;
  }

  gisLoadPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${GIS_SCRIPT_URL}"]`);
    if (existing) {
      if (window.google?.accounts?.oauth2?.initTokenClient) {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => {
          gisLoadPromise = null;
          reject(new Error('No se pudo cargar el servicio de acceso de Google (gsi/client).'));
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.src = GIS_SCRIPT_URL;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if (window.google?.accounts?.oauth2?.initTokenClient) {
        resolve();
      } else {
        gisLoadPromise = null;
        reject(new Error('El servicio OAuth de Google no quedó disponible tras la carga.'));
      }
    };
    script.onerror = () => {
      gisLoadPromise = null;
      reject(
        new Error(
          'No se pudo cargar Google Identity Services. Revisa tu conexión o bloqueadores de scripts.'
        )
      );
    };
    document.head.appendChild(script);
  });

  return gisLoadPromise;
}

/** Client ID de OAuth usado hasta ahora; se mantiene mientras no se defina VITE_GOOGLE_CLIENT_ID. */
const PREVIOUS_GOOGLE_CLIENT_ID = '883157274528-8b607mjb29gupr554rntl2ptnolu0hfs.apps.googleusercontent.com';

export function getGoogleFormsOAuthClientId(): string {
  const envClientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim();
  return envClientId || PREVIOUS_GOOGLE_CLIENT_ID;
}

export async function connectGoogleFormsOAuth(options?: {
  loginHint?: string;
  forceConsent?: boolean;
  scopes?: readonly string[];
}): Promise<string> {
  const clientId = getGoogleFormsOAuthClientId();
  if (!clientId) {
    throw new Error(
      'Falta configurar VITE_GOOGLE_CLIENT_ID para conectar directamente con Google Forms.'
    );
  }

  await loadGoogleIdentityScript();
  const initTokenClient = window.google?.accounts?.oauth2?.initTokenClient;
  if (!initTokenClient) {
    throw new Error('Google Identity Services no está inicializado.');
  }

  return new Promise<string>((resolve, reject) => {
    let settled = false;
    const finishResolve = (token: string) => {
      if (settled) return;
      settled = true;
      resolve(token);
    };
    const finishReject = (err: Error) => {
      if (settled) return;
      settled = true;
      reject(err);
    };

    try {
      const tokenClient = initTokenClient({
        client_id: clientId,
        scope: (options?.scopes?.length ? options.scopes : GOOGLE_FORMS_OAUTH_SCOPES).join(' '),
        hint: options?.loginHint,
        callback: (response) => {
          if (response.error) {
            if (response.error === 'access_denied') {
              finishReject(
                new Error(
                  'Permiso denegado en Google. Debes autorizar la lectura de Google Forms para comprobar respuestas.'
                )
              );
              return;
            }
            finishReject(
              new Error(
                response.error_description ||
                  `No se pudo completar la autorización con Google (${response.error}).`
              )
            );
            return;
          }

          if (!response.access_token) {
            finishReject(
              new Error('Google no devolvió un token de acceso válido para leer el formulario.')
            );
            return;
          }

          const expiresIn = Number(response.expires_in) || 3500;
          setWorkspaceAccessToken(response.access_token, expiresIn);
          finishResolve(response.access_token);
        },
        error_callback: (err) => {
          if (err?.type === 'popup_closed') {
            const closedErr = new Error(
              'Se cerró la ventana de acceso a Google Forms antes de completar la autorización.'
            ) as Error & { code?: string };
            closedErr.code = GOOGLE_OAUTH_POPUP_CLOSED;
            finishReject(closedErr);
            return;
          }
          if (err?.type === 'popup_failed_to_open') {
            finishReject(
              new Error(
                'El navegador bloqueó la ventana de Google. Permite ventanas emergentes para este sitio e inténtalo de nuevo.'
              )
            );
            return;
          }
          finishReject(
            new Error(err?.message || 'Error al abrir la autorización de Google Forms.')
          );
        },
      });

      tokenClient.requestAccessToken({
        prompt: options?.forceConsent ? 'consent' : 'select_account',
        ...(options?.loginHint ? { hint: options.loginHint } : {}),
      });
    } catch (err: any) {
      finishReject(
        new Error(err?.message || 'No se pudo iniciar la conexión con Google Forms.')
      );
    }
  });
}
