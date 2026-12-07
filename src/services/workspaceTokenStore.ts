// Strict in-memory store for Google Workspace / Google Forms OAuth access tokens.
// Tokens are never persisted to localStorage or sessionStorage.

let cachedWorkspaceToken: string | null = null;
let cachedWorkspaceTokenExpiresAt = 0;
const tokenListeners = new Set<(token: string | null) => void>();

function notifyListeners(token: string | null): void {
  tokenListeners.forEach((listener) => {
    try {
      listener(token);
    } catch {
      // Ignore individual subscriber errors
    }
  });
}

export function setWorkspaceAccessToken(token: string | null, expiresInSeconds?: number): void {
  cachedWorkspaceToken = token;
  if (token && typeof expiresInSeconds === 'number' && Number.isFinite(expiresInSeconds) && expiresInSeconds > 0) {
    // Refresh 60 seconds early to avoid race conditions at expiration boundary
    const safeSeconds = Math.max(30, expiresInSeconds - 60);
    cachedWorkspaceTokenExpiresAt = Date.now() + safeSeconds * 1000;
  } else if (!token) {
    cachedWorkspaceTokenExpiresAt = 0;
  } else {
    // Default ~55 minutes when expiry is omitted
    cachedWorkspaceTokenExpiresAt = Date.now() + 55 * 60 * 1000;
  }
  notifyListeners(cachedWorkspaceToken);
}

export function clearWorkspaceAccessToken(): void {
  setWorkspaceAccessToken(null);
}

export function getWorkspaceAccessToken(): string | null {
  if (
    cachedWorkspaceToken &&
    cachedWorkspaceTokenExpiresAt > 0 &&
    Date.now() >= cachedWorkspaceTokenExpiresAt
  ) {
    cachedWorkspaceToken = null;
    cachedWorkspaceTokenExpiresAt = 0;
    notifyListeners(null);
    return null;
  }
  return cachedWorkspaceToken;
}

export function subscribeWorkspaceToken(callback: (token: string | null) => void): () => void {
  tokenListeners.add(callback);
  callback(getWorkspaceAccessToken());
  return () => {
    tokenListeners.delete(callback);
  };
}
