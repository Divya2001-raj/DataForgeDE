export const AUTH_STORAGE_KEY = 'dataforge_auth_v1';

export interface AuthSession {
  displayName: string;
  email: string;
  avatarUrl: string;
  provider: 'google' | 'guest';
  updatedAt: string;
}

export function createGuestSession(): AuthSession {
  return {
    displayName: 'Guest',
    email: '',
    avatarUrl: '',
    provider: 'guest',
    updatedAt: new Date().toISOString(),
  };
}

export function loadAuthSession(): AuthSession {
  if (typeof window === 'undefined') return createGuestSession();
  try {
    const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return createGuestSession();
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    const provider = parsed.provider === 'google' ? 'google' : 'guest';
    return {
      displayName:
        typeof parsed.displayName === 'string' && parsed.displayName.trim()
          ? parsed.displayName.trim()
          : provider === 'google'
          ? 'Google User'
          : 'Guest',
      email: typeof parsed.email === 'string' ? parsed.email.trim() : '',
      avatarUrl: typeof parsed.avatarUrl === 'string' ? parsed.avatarUrl.trim() : '',
      provider,
      updatedAt:
        typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return createGuestSession();
  }
}

export function saveAuthSession(session: AuthSession): AuthSession {
  const clean: AuthSession = {
    displayName: session.displayName.trim() || (session.provider === 'google' ? 'Google User' : 'Guest'),
    email: session.email.trim(),
    avatarUrl: session.avatarUrl.trim(),
    provider: session.provider === 'google' ? 'google' : 'guest',
    updatedAt: new Date().toISOString(),
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(clean));
    } catch {
      // Ignore storage quota errors
    }
  }
  return clean;
}

export function clearAuthSession(): AuthSession {
  const guest = createGuestSession();
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(guest));
    } catch {
      // Ignore
    }
  }
  return guest;
}

export function decodeGoogleJwtPayload(
  credential: string
): { name?: string; email?: string; picture?: string } | null {
  try {
    const parts = credential.split('.');
    if (parts.length < 2) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const json = decodeURIComponent(
      atob(padded)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    const data = JSON.parse(json) as { name?: string; email?: string; picture?: string };
    return {
      name: data.name,
      email: data.email,
      picture: data.picture,
    };
  } catch {
    return null;
  }
}

export const GOOGLE_CLIENT_ID_STORAGE_KEY = 'dataforge_google_client_id_v1';
const GIS_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';

export function isValidGoogleClientId(raw?: string | null): boolean {
  const val = (raw ?? '').trim();
  if (!val) return false;
  if (val === 'YOUR_CLIENT_ID_HERE' || /^YOUR_.*_HERE$/i.test(val)) return false;
  return val.length >= 10;
}

export function loadStoredGoogleClientId(): string {
  if (typeof window === 'undefined') return '';
  try {
    return (window.localStorage.getItem(GOOGLE_CLIENT_ID_STORAGE_KEY) ?? '').trim();
  } catch {
    return '';
  }
}

export function saveStoredGoogleClientId(clientId: string): string {
  const clean = clientId.trim();
  if (typeof window !== 'undefined') {
    try {
      if (clean) {
        window.localStorage.setItem(GOOGLE_CLIENT_ID_STORAGE_KEY, clean);
      } else {
        window.localStorage.removeItem(GOOGLE_CLIENT_ID_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }
  return clean;
}

export function resolveGoogleClientId(): {
  clientId: string;
  source: 'env' | 'localStorage' | 'none';
} {
  const envId = (
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env
      ?.VITE_GOOGLE_CLIENT_ID ?? ''
  ).trim();
  if (isValidGoogleClientId(envId)) {
    return { clientId: envId, source: 'env' };
  }
  const storedId = loadStoredGoogleClientId();
  if (isValidGoogleClientId(storedId)) {
    return { clientId: storedId, source: 'localStorage' };
  }
  return { clientId: '', source: 'none' };
}

let gisLoadPromise: Promise<boolean> | null = null;

export function loadGoogleIdentityScript(): Promise<boolean> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve(false);
  }
  if (window.google?.accounts?.id) {
    return Promise.resolve(true);
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return Promise.resolve(false);
  }
  if (!gisLoadPromise) {
    gisLoadPromise = new Promise<boolean>((resolve) => {
      const existing = document.querySelector<HTMLScriptElement>(
        `script[src="${GIS_SCRIPT_SRC}"]`
      );
      if (existing) {
        if (window.google?.accounts?.id) {
          resolve(true);
          return;
        }
        existing.addEventListener('load', () => resolve(Boolean(window.google?.accounts?.id)), {
          once: true,
        });
        existing.addEventListener('error', () => {
          gisLoadPromise = null;
          resolve(false);
        }, { once: true });
        return;
      }
      const script = document.createElement('script');
      script.src = GIS_SCRIPT_SRC;
      script.async = true;
      script.defer = true;
      script.onload = () => resolve(Boolean(window.google?.accounts?.id));
      script.onerror = () => {
        gisLoadPromise = null;
        resolve(false);
      };
      document.head.appendChild(script);
    });
  }
  return gisLoadPromise;
}

export function getInitials(name: string): string {
  const parts = (name || 'G').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'G';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

