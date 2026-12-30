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

export function getInitials(name: string): string {
  const parts = (name || 'G').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'G';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
