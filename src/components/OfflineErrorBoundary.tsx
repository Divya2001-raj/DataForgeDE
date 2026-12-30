import React, { useState } from 'react';
import { AlertTriangle, Check, Copy, Download, Home, RefreshCw, WifiOff } from 'lucide-react';
import {
  collectOfflineDiagnostics,
  recordFailedUrl,
  useOnlineStatus,
  usePWAInstall,
  useSwUpdatePrompt,
} from '../utils/offlineDiagnostics';

interface BoundaryProps {
  children: React.ReactNode;
  scope?: string;
  onGoHome?: () => void;
  resetKey?: string;
}

interface BoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class OfflineErrorBoundary extends React.Component<BoundaryProps, BoundaryState> {
  constructor(props: BoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): BoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected rendering or module load error.',
    };
  }

  componentDidCatch(error: Error): void {
    const msg = error?.message || 'unknown-error';
    if (
      msg.includes('fetch') ||
      msg.includes('chunk') ||
      msg.includes('module') ||
      msg.includes('ERR_INTERNET_DISCONNECTED')
    ) {
      recordFailedUrl(`${this.props.scope ?? 'route'}: ${msg.slice(0, 220)}`);
    }
  }

  componentDidUpdate(prevProps: BoundaryProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, errorMessage: '' });
    }
  }

  private handleCopyDiagnostics = async () => {
    try {
      const diag = await collectOfflineDiagnostics();
      const text = JSON.stringify({ ...diag, boundaryError: this.state.errorMessage }, null, 2);
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      }
    } catch {
      // ignore clipboard errors inside restricted iframes
    }
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const offline = typeof navigator !== 'undefined' && !navigator.onLine;
    return (
      <div className="flex min-h-[280px] flex-col items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-6 text-center">
        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full border border-[var(--diff-medium)]/40 bg-[var(--diff-medium)]/10 text-[var(--diff-medium)]">
          {offline ? <WifiOff className="h-5 w-5" /> : <AlertTriangle className="h-5 w-5" />}
        </div>
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">
          {offline
            ? 'Offline fallback active — view could not load'
            : 'Unable to render this view right now'}
        </h2>
        <p className="mt-1.5 max-w-md text-xs leading-5 text-[var(--text-secondary)]">
          {offline
            ? 'Cached Practice views and local runners (SQL, PySpark Simulator, Git/DevOps, and Data Modelling) remain available offline.'
            : this.state.errorMessage}
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, errorMessage: '' })}
            className="inline-flex items-center gap-1.5 rounded bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
          {this.props.onGoHome && (
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, errorMessage: '' });
                this.props.onGoHome?.();
              }}
              className="inline-flex items-center gap-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
            >
              <Home className="h-3.5 w-3.5" />
              Back to Home
            </button>
          )}
          <button
            type="button"
            onClick={() => void this.handleCopyDiagnostics()}
            className="inline-flex items-center gap-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <Copy className="h-3.5 w-3.5" />
            Copy Offline Diagnostics
          </button>
        </div>
      </div>
    );
  }
}

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-md border border-[var(--diff-medium)]/50 bg-[var(--bg-panel)] px-3 py-1.5 text-xs font-medium text-[var(--diff-medium)] shadow-lg">
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span>Offline Mode — Using cached app shell &amp; local runners</span>
    </div>
  );
};

export const SwUpdateBanner: React.FC = () => {
  const { updateAvailable, reloadNow, dismiss } = useSwUpdatePrompt();
  if (!updateAvailable) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2.5 rounded-md border border-[var(--accent)]/60 bg-[var(--bg-panel)] px-3.5 py-2 text-xs text-[var(--text-primary)] shadow-lg">
      <span>New Practice build ready.</span>
      <button
        type="button"
        onClick={reloadNow}
        className="rounded bg-[var(--accent)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] cursor-pointer"
      >
        Reload
      </button>
      <button
        type="button"
        onClick={dismiss}
        className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
      >
        Later
      </button>
    </div>
  );
};

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [justInstalled, setJustInstalled] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          void install().then((ok) => {
            if (ok) setJustInstalled(true);
          });
        }}
        className="inline-flex items-center gap-1.5 rounded bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] cursor-pointer"
      >
        {justInstalled ? <Check className="h-3.5 w-3.5" /> : <Download className="h-3.5 w-3.5" />}
        {justInstalled ? 'Installed' : 'Install Practice App'}
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" />
          Install on iOS
        </button>
        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
            <div className="w-full max-w-sm rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 shadow-xl space-y-3">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Install Practice on iPhone / iPad
              </h3>
              <p className="text-xs leading-5 text-[var(--text-secondary)]">
                1. Tap the <span className="font-semibold text-[var(--text-primary)]">Share</span> button in Safari.
                <br />
                2. Scroll down and tap{' '}
                <span className="font-semibold text-[var(--text-primary)]">Add to Home Screen</span>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
