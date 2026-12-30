import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CloudOff,
  Eye,
  EyeOff,
  GitBranch,
  Github,
  LogOut,
  RefreshCw,
  Settings,
  Unplug,
  User,
  X,
} from 'lucide-react';
import {
  AuthSession,
  clearAuthSession,
  decodeGoogleJwtPayload,
  getInitials,
  isValidGoogleClientId,
  loadGoogleIdentityScript,
  loadStoredGoogleClientId,
  resolveGoogleClientId,
  saveAuthSession,
  saveStoredGoogleClientId,
} from '../lib/authSession';
import {
  GitHubCommitMode,
  GitHubConfig,
  GitQueueItem,
  getSyncPillMeta,
  testGitHubConnection,
} from '../lib/githubSync';

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (opts: {
            client_id: string;
            callback: (resp: { credential?: string }) => void;
          }) => void;
          prompt: () => void;
          renderButton?: (
            parent: HTMLElement,
            options: {
              theme?: 'outline' | 'filled_blue' | 'filled_black';
              size?: 'large' | 'medium' | 'small';
              width?: number;
              text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
            }
          ) => void;
        };
      };
    };
  }
}

function GoogleGlyph({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

function AvatarCircle({ session, size = 24 }: { session: AuthSession; size?: number }) {
  if (session.avatarUrl) {
    return (
      <img
        src={session.avatarUrl}
        alt={session.displayName}
        width={size}
        height={size}
        referrerPolicy="no-referrer"
        className="rounded-full object-cover border border-[var(--border-subtle)] shrink-0"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      className="inline-flex items-center justify-center rounded-full bg-[var(--accent)]/20 border border-[var(--accent)]/40 text-[10px] font-semibold text-[var(--accent)] shrink-0"
      style={{ width: size, height: size }}
    >
      {session.provider === 'google' ? getInitials(session.displayName) : <User className="h-3.5 w-3.5" />}
    </span>
  );
}

export function GitHubStatusPill({
  hasToken,
  pendingCount,
  online,
  isTokenError,
  isSyncing,
  onClick,
}: {
  hasToken: boolean;
  pendingCount: number;
  online: boolean;
  isTokenError: boolean;
  isSyncing: boolean;
  onClick: () => void;
}) {
  const pill = getSyncPillMeta({
    hasToken,
    pendingCount,
    online,
    isTokenError,
    isSyncing,
  });

  const colorClasses =
    pill.kind === 'token-error'
      ? 'border-[var(--status-fail)]/60 bg-[var(--status-fail)]/15 text-[var(--status-fail)]'
      : pill.kind === 'offline'
      ? 'border-[var(--diff-medium)]/60 bg-[var(--diff-medium)]/15 text-[var(--diff-medium)]'
      : pill.kind === 'pending'
      ? 'border-[var(--accent)]/60 bg-[var(--accent)]/15 text-[var(--accent)]'
      : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]';

  return (
    <button
      type="button"
      onClick={onClick}
      title={
        !hasToken
          ? 'Configure GitHub Sync in Settings'
          : pill.label
      }
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${colorClasses}`}
    >
      {pill.kind === 'offline' ? (
        <CloudOff className="h-3 w-3" />
      ) : pill.kind === 'token-error' ? (
        <AlertCircle className="h-3 w-3" />
      ) : isSyncing ? (
        <RefreshCw className="h-3 w-3 animate-spin" />
      ) : (
        <Github className={`h-3 w-3 ${pill.kind === 'synced' && hasToken ? 'text-[var(--status-pass)]' : ''}`} />
      )}
      <span className="hidden sm:inline">{pill.label}</span>
    </button>
  );
}

export function GoogleSignInDialog({
  session,
  onClose,
  onSaveSession,
}: {
  session: AuthSession;
  onClose: () => void;
  onSaveSession: (next: AuthSession) => void;
}) {
  const [displayName, setDisplayName] = useState(
    session.provider === 'google' ? session.displayName : ''
  );
  const [email, setEmail] = useState(session.email || '');
  const [avatarUrl, setAvatarUrl] = useState(session.avatarUrl || '');
  const [note, setNote] = useState<string | null>(null);
  const [gisReady, setGisReady] = useState(false);
  const [gisLoading, setGisLoading] = useState(false);
  const gisBtnRef = useRef<HTMLDivElement | null>(null);

  const resolved = resolveGoogleClientId();
  const hasValidClientId = Boolean(resolved.clientId);

  function handleCredential(resp: { credential?: string }) {
    if (!resp.credential) {
      setNote('No Google credential returned. You can continue as Guest.');
      return;
    }
    const payload = decodeGoogleJwtPayload(resp.credential);
    if (!payload) {
      setNote('Unable to decode Google JWT credential.');
      return;
    }
    const saved = saveAuthSession({
      displayName: payload.name || payload.email?.split('@')[0] || 'Google User',
      email: payload.email || '',
      avatarUrl: payload.picture || '',
      provider: 'google',
      updatedAt: new Date().toISOString(),
    });
    onSaveSession(saved);
    onClose();
  }

  useEffect(() => {
    let active = true;
    if (!hasValidClientId) return;
    setGisLoading(true);
    void loadGoogleIdentityScript().then((loaded) => {
      if (!active) return;
      setGisLoading(false);
      setGisReady(loaded);
      if (loaded && window.google?.accounts?.id) {
        try {
          window.google.accounts.id.initialize({
            client_id: resolved.clientId,
            callback: handleCredential,
          });
          if (gisBtnRef.current && window.google.accounts.id.renderButton) {
            gisBtnRef.current.innerHTML = '';
            window.google.accounts.id.renderButton(gisBtnRef.current, {
              theme: 'outline',
              size: 'large',
              text: 'signin_with',
              width: 360,
            });
          }
          setNote(null);
        } catch (err) {
          setNote(err instanceof Error ? err.message : 'Unable to initialize Google Sign-In.');
        }
      } else if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setNote('Offline — Google Sign-In script cannot load right now. Use the local profile or Continue as Guest.');
      }
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolved.clientId, hasValidClientId]);

  async function triggerGoogleOAuth() {
    if (!hasValidClientId) {
      setNote(
        'No Google Client ID configured yet. Paste your Client ID in Settings → Account (saved under dataforge_google_client_id_v1) or set VITE_GOOGLE_CLIENT_ID in .env.local.'
      );
      return;
    }
    setGisLoading(true);
    const loaded = await loadGoogleIdentityScript();
    setGisLoading(false);
    setGisReady(loaded);
    if (!loaded || !window.google?.accounts?.id) {
      setNote('Google Identity Services could not load (check internet connection or ad-blocker).');
      return;
    }
    try {
      window.google.accounts.id.initialize({
        client_id: resolved.clientId,
        callback: handleCredential,
      });
      window.google.accounts.id.prompt();
      setNote(null);
    } catch (err) {
      setNote(err instanceof Error ? err.message : 'Google Sign-In prompt unavailable.');
    }
  }

  function handleSaveLocalProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() && !displayName.trim()) {
      setNote('Enter a display name or email, or choose Continue as Guest / Offline.');
      return;
    }
    const saved = saveAuthSession({
      displayName: displayName.trim() || email.trim().split('@')[0],
      email: email.trim(),
      avatarUrl: avatarUrl.trim(),
      provider: 'google',
      updatedAt: new Date().toISOString(),
    });
    onSaveSession(saved);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-md rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Optional Google Account</h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Stored locally in <span className="font-mono">dataforge_auth_v1</span>. No problem, editor, or sprint feature is blocked.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-panel-hover)] hover:text-[var(--text-primary)] cursor-pointer"
            aria-label="Close sign in dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {hasValidClientId && (
          <div ref={gisBtnRef} className="flex justify-center min-h-[40px]" />
        )}

        {(!hasValidClientId || !gisReady) && (
          <button
            type="button"
            disabled={gisLoading}
            onClick={() => void triggerGoogleOAuth()}
            className="flex w-full items-center justify-center gap-2 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-60 cursor-pointer"
          >
            <GoogleGlyph size={15} />
            {gisLoading ? 'Loading Google Sign-In...' : 'Sign in with Google'}
          </button>
        )}

        {note && (
          <div className="rounded border border-[var(--diff-medium)]/40 bg-[var(--diff-medium)]/10 px-3 py-2 text-[11px] text-[var(--diff-medium)]">
            {note}
          </div>
        )}

        <form onSubmit={handleSaveLocalProfile} className="space-y-2.5 border-t border-[var(--border-subtle)] pt-3">
          <div className="text-[11px] font-medium text-[var(--text-secondary)]">
            Local profile metadata (works offline)
          </div>
          <input
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Display name"
            className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@gmail.com"
            className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
          <input
            type="url"
            value={avatarUrl}
            onChange={(e) => setAvatarUrl(e.target.value)}
            placeholder="Optional avatar URL"
            className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                onSaveSession(clearAuthSession());
                onClose();
              }}
              className="rounded border border-[var(--border-subtle)] px-3 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              Continue as Guest / Offline
            </button>
            <button
              type="submit"
              className="rounded bg-[var(--accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] cursor-pointer"
            >
              Save Session
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function AccountAvatarMenu({
  session,
  onSaveSession,
  onOpenAccountSettings,
}: {
  session: AuthSession;
  onSaveSession: (next: AuthSession) => void;
  onOpenAccountSettings: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [showDialog, setShowDialog] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    window.addEventListener('mousedown', onDocClick);
    return () => window.removeEventListener('mousedown', onDocClick);
  }, [open]);

  if (session.provider !== 'google') {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowDialog(true)}
          className="inline-flex items-center gap-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <GoogleGlyph size={13} />
          <span className="hidden md:inline">Sign in with Google</span>
          <span className="md:hidden">Sign in</span>
        </button>
        {showDialog && (
          <GoogleSignInDialog
            session={session}
            onClose={() => setShowDialog(false)}
            onSaveSession={onSaveSession}
          />
        )}
      </>
    );
  }

  return (
    <div className="relative shrink-0" ref={wrapRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-panel)] py-0.5 pl-0.5 pr-2 text-xs text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
        aria-label="Account menu"
      >
        <AvatarCircle session={session} size={22} />
        <span className="hidden max-w-[96px] truncate md:inline">{session.displayName}</span>
      </button>

      {open && (
        <div className="absolute right-0 mt-1.5 z-40 w-56 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-2 shadow-xl text-xs">
          <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] px-2 py-2">
            <AvatarCircle session={session} size={28} />
            <div className="min-w-0">
              <div className="truncate font-semibold text-[var(--text-primary)]">
                {session.displayName}
              </div>
              {session.email && (
                <div className="truncate text-[11px] text-[var(--text-muted)]">{session.email}</div>
              )}
            </div>
          </div>
          <div className="pt-1 space-y-0.5">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenAccountSettings();
              }}
              className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-[var(--text-secondary)] hover:bg-[var(--bg-panel-hover)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <Settings className="h-3.5 w-3.5" /> Account Settings
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onSaveSession(clearAuthSession());
              }}
              className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-[var(--text-secondary)] hover:bg-[var(--bg-panel-hover)] hover:text-[var(--status-fail)] cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign out (Guest / Offline)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function AccountSettingsCard({
  session,
  onSaveSession,
}: {
  session: AuthSession;
  onSaveSession: (next: AuthSession) => void;
}) {
  const [showDialog, setShowDialog] = useState(false);
  const [clientIdInput, setClientIdInput] = useState(loadStoredGoogleClientId);
  const [clientIdStatus, setClientIdStatus] = useState<string | null>(null);
  const resolved = resolveGoogleClientId();

  function handleSaveClientId() {
    const saved = saveStoredGoogleClientId(clientIdInput);
    setClientIdInput(saved);
    if (!saved) {
      setClientIdStatus('Cleared local Google Client ID override.');
    } else if (!isValidGoogleClientId(saved)) {
      setClientIdStatus('That looks like a placeholder. Paste your real OAuth Web Client ID.');
    } else {
      setClientIdStatus('Saved Google Client ID to dataforge_google_client_id_v1.');
    }
  }

  return (
    <div id="settings-account" className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Account (Optional Google Login)</h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Defaults to Guest / Offline so no problem, editor, or sprint feature is blocked. Session saved in{' '}
            <span className="font-mono">dataforge_auth_v1</span>.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {session.provider === 'google' ? (
            <>
              <button
                type="button"
                onClick={() => setShowDialog(true)}
                className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
              >
                Edit Profile
              </button>
              <button
                type="button"
                onClick={() => onSaveSession(clearAuthSession())}
                className="inline-flex items-center gap-1.5 rounded border border-[var(--border-subtle)] px-3 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--status-fail)] cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" /> Continue as Guest
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setShowDialog(true)}
              className="inline-flex items-center gap-2 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
            >
              <GoogleGlyph size={14} /> Sign in with Google
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5 text-xs">
        <AvatarCircle session={session} size={32} />
        <div className="min-w-0 flex-1">
          <div className="font-semibold text-[var(--text-primary)] truncate">
            {session.displayName}
            <span className="ml-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-1.5 py-0.5 font-mono text-[10px] font-normal text-[var(--text-secondary)]">
              {session.provider}
            </span>
          </div>
          <div className="text-[11px] text-[var(--text-muted)] truncate">
            {session.email || 'Guest / Offline mode — all local features unlocked'}
          </div>
        </div>
      </div>

      {/* Google OAuth Client ID Config */}
      <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-medium text-[var(--text-secondary)]">
            Google Client ID override (<span className="font-mono">dataforge_google_client_id_v1</span>)
          </span>
          <span
            className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${
              resolved.source !== 'none'
                ? 'border-[var(--status-pass)]/40 bg-[var(--status-pass)]/10 text-[var(--status-pass)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-muted)]'
            }`}
          >
            {resolved.source === 'env'
              ? 'Active: VITE_GOOGLE_CLIENT_ID'
              : resolved.source === 'localStorage'
              ? 'Active: Local Override'
              : 'Not configured'}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            value={clientIdInput}
            onChange={(e) => setClientIdInput(e.target.value)}
            placeholder="1234567890-xxxx.apps.googleusercontent.com"
            className="min-w-[220px] flex-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-1.5 font-mono text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
          <button
            type="button"
            onClick={handleSaveClientId}
            className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
          >
            Save Client ID
          </button>
          {clientIdInput && (
            <button
              type="button"
              onClick={() => {
                saveStoredGoogleClientId('');
                setClientIdInput('');
                setClientIdStatus('Cleared local Google Client ID override.');
              }}
              className="rounded border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--status-fail)] cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
        {clientIdStatus && (
          <div className="text-[11px] text-[var(--text-secondary)]">{clientIdStatus}</div>
        )}
      </div>

      {showDialog && (
        <GoogleSignInDialog
          session={session}
          onClose={() => setShowDialog(false)}
          onSaveSession={onSaveSession}
        />
      )}
    </div>
  );
}

export function GitHubSyncSettingsCard({
  config,
  pendingQueue,
  isSyncing,
  lastError,
  isPrForbidden,
  onSaveConfig,
  onDisconnect,
  onSyncPending,
  onRetryDirectPush,
}: {
  config: GitHubConfig;
  pendingQueue: GitQueueItem[];
  isSyncing: boolean;
  lastError: string | null;
  isPrForbidden: boolean;
  onSaveConfig: (next: GitHubConfig) => void;
  onDisconnect: () => void;
  onSyncPending: () => void;
  onRetryDirectPush: () => void;
}) {
  const [repo, setRepo] = useState(config.repo);
  const [branch, setBranch] = useState(config.branch);
  const [commitMode, setCommitMode] = useState<GitHubCommitMode>(config.commitMode);
  const [token, setToken] = useState(config.token);
  const [showToken, setShowToken] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    setRepo(config.repo);
    setBranch(config.branch);
    setCommitMode(config.commitMode);
    setToken(config.token);
  }, [config]);

  function buildDraftConfig(): GitHubConfig {
    return {
      ...config,
      repo: repo.trim() || 'Divya2001-raj/data-engineering-practice',
      branch: branch.trim() || 'main',
      commitMode,
      token: token.trim(),
    };
  }

  async function handleTestConnection() {
    const draft = buildDraftConfig();
    onSaveConfig(draft);
    setTesting(true);
    setTestResult(null);
    const res = await testGitHubConnection(draft);
    setTestResult({ ok: res.ok, message: res.message });
    setTesting(false);
  }

  return (
    <div id="settings-github-sync" className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
            <Github className="h-4 w-4" />
            GitHub Sync (Auto-Commit, Push &amp; Auto-Merge)
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            Commits accepted solutions and updates root <span className="font-mono">README.md</span> via GitHub REST API (
            <span className="font-mono">X-GitHub-Api-Version: 2026-03-10</span>). Config saved locally in{' '}
            <span className="font-mono">dataforge_github_config_v1</span> and excluded from public JSON exports.
          </p>
        </div>
        <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
          Queue: {pendingQueue.length}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
        <label className="space-y-1">
          <span className="text-[var(--text-secondary)]">Repository (owner/repo)</span>
          <input
            type="text"
            value={repo}
            onChange={(e) => setRepo(e.target.value)}
            onBlur={() => onSaveConfig(buildDraftConfig())}
            placeholder="Divya2001-raj/data-engineering-practice"
            className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-1.5 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
          />
        </label>

        <label className="space-y-1">
          <span className="text-[var(--text-secondary)]">Base Branch</span>
          <input
            type="text"
            value={branch}
            onChange={(e) => setBranch(e.target.value)}
            onBlur={() => onSaveConfig(buildDraftConfig())}
            placeholder="main"
            className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-1.5 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
          />
        </label>

        <div className="space-y-1 sm:col-span-2">
          <span className="text-[var(--text-secondary)]">Commit Mode</span>
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'branch-pr', label: 'Branch + Auto-Merge PR', desc: 'practice/day-XX → PR → auto-merge' },
                { id: 'direct', label: 'Direct push to branch', desc: 'Commits straight to base branch' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setCommitMode(opt.id);
                  onSaveConfig({ ...buildDraftConfig(), commitMode: opt.id });
                }}
                className={`flex items-center gap-2 rounded border px-3 py-1.5 text-left text-xs cursor-pointer ${
                  commitMode === opt.id
                    ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--text-primary)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <GitBranch className="h-3.5 w-3.5 shrink-0" />
                <div>
                  <div className="font-medium">{opt.label}</div>
                  <div className="text-[10px] opacity-80">{opt.desc}</div>
                </div>
              </button>
            ))}
          </div>
        </div>

        <label className="space-y-1 sm:col-span-2">
          <span className="text-[var(--text-secondary)]">
            Fine-grained PAT (<span className="font-mono">Contents: Read &amp; write</span> +{' '}
            <span className="font-mono">Pull requests: Read &amp; write</span>)
          </span>
          <div className="relative">
            <input
              type={showToken ? 'text' : 'password'}
              value={token}
              onChange={(e) => setToken(e.target.value)}
              onBlur={() => onSaveConfig(buildDraftConfig())}
              placeholder="github_pat_..."
              autoComplete="off"
              className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-input)] py-1.5 pl-3 pr-9 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowToken((v) => !v)}
              aria-label={showToken ? 'Hide token' : 'Show token'}
              className="absolute right-2 top-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={testing}
          onClick={() => void handleTestConnection()}
          className="inline-flex items-center gap-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${testing ? 'animate-spin' : ''}`} />
          Test Connection
        </button>
        <button
          type="button"
          disabled={isSyncing || pendingQueue.length === 0}
          onClick={() => {
            onSaveConfig(buildDraftConfig());
            onSyncPending();
          }}
          className="inline-flex items-center gap-1.5 rounded bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-50 cursor-pointer"
        >
          <Github className="h-3.5 w-3.5" />
          {isSyncing ? 'Syncing...' : `Sync Pending Queue (${pendingQueue.length})`}
        </button>
        <button
          type="button"
          onClick={() => {
            onDisconnect();
            setTestResult({ ok: true, message: 'Disconnected and cleared stored GitHub token.' });
          }}
          className="inline-flex items-center gap-1.5 rounded border border-[var(--border-subtle)] px-3 py-1.5 text-xs text-[var(--text-secondary)] hover:border-[var(--status-fail)]/60 hover:text-[var(--status-fail)] cursor-pointer"
        >
          <Unplug className="h-3.5 w-3.5" />
          Disconnect
        </button>
      </div>

      {testResult && (
        <div
          className={`flex items-start gap-2 rounded border px-3 py-2 text-xs ${
            testResult.ok
              ? 'border-[var(--status-pass)]/40 bg-[var(--status-pass)]/10 text-[var(--status-pass)]'
              : 'border-[var(--status-fail)]/40 bg-[var(--status-fail)]/10 text-[var(--status-fail)]'
          }`}
        >
          {testResult.ok ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{testResult.message}</span>
        </div>
      )}

      {lastError && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[var(--status-fail)]/50 bg-[var(--status-fail)]/10 px-3 py-2 text-xs text-[var(--status-fail)]">
          <div className="flex items-start gap-2 min-w-0">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="break-words">{lastError}</span>
          </div>
          {isPrForbidden && (
            <button
              type="button"
              onClick={() => {
                setCommitMode('direct');
                onRetryDirectPush();
              }}
              className="shrink-0 rounded bg-[var(--accent)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] cursor-pointer"
            >
              Retry using Direct push to branch
            </button>
          )}
        </div>
      )}

      {config.lastSyncedAt && (
        <div className="text-[11px] text-[var(--text-muted)]">
          Last synced: {new Date(config.lastSyncedAt).toLocaleString()}
        </div>
      )}
    </div>
  );
}
