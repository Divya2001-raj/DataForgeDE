import { useEffect, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

export interface OfflineDiagnostics {
  online: boolean;
  swState: string;
  controllerScriptURL: string;
  registrationScope: string;
  cacheKeys: string[];
  cachedAssetCount: number;
  lastFailedUrl: string;
  timestamp: string;
}

const LAST_FAILED_KEY = 'practice_last_failed_url_v1';
let lastFailedUrlMemory = '';
let swRegistered = false;
let lastSwRegistration: ServiceWorkerRegistration | undefined;

export function recordFailedUrl(url: string): void {
  const clean = (url || '').trim();
  if (!clean) return;
  lastFailedUrlMemory = clean;
  try {
    localStorage.setItem(LAST_FAILED_KEY, clean);
  } catch {
    // ignore storage quota errors
  }
}

export function getLastFailedUrl(): string {
  if (lastFailedUrlMemory) return lastFailedUrlMemory;
  try {
    return localStorage.getItem(LAST_FAILED_KEY) || '';
  } catch {
    return '';
  }
}

export function initOfflineDiagnosticsListeners(): void {
  if (typeof window === 'undefined') return;
  const w = window as unknown as { __practiceDiagInit?: boolean };
  if (w.__practiceDiagInit) return;
  w.__practiceDiagInit = true;

  // Track failed script/style/img/wasm resource loads without crashing the UI
  window.addEventListener(
    'error',
    (event: Event) => {
      const target = event.target as (HTMLElement & { src?: string; href?: string }) | null;
      if (target && target !== (window as unknown as HTMLElement)) {
        const failed = target.src || target.href;
        if (failed) recordFailedUrl(failed);
      }
    },
    true
  );

  // Track unhandled fetch/network rejections (e.g. lazy chunk or CDN failures offline)
  window.addEventListener('unhandledrejection', (event: PromiseRejectionEvent) => {
    const msg = event.reason instanceof Error ? event.reason.message : String(event.reason ?? '');
    if (
      msg.includes('Failed to fetch') ||
      msg.includes('ERR_INTERNET_DISCONNECTED') ||
      msg.includes('Loading chunk') ||
      msg.includes('dynamically imported module')
    ) {
      recordFailedUrl(msg.slice(0, 260));
    }
  });
}

export function registerOfflineServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator) || swRegistered) return;
  swRegistered = true;

  try {
    const updateSW = registerSW({
      immediate: true,
      onRegisteredSW(_swUrl, registration) {
        lastSwRegistration = registration;
        // Periodically check for updated SW when online so stale workers never linger
        if (registration && navigator.onLine) {
          void registration.update().catch(() => {
            // offline update check ignored
          });
        }
      },
      onNeedRefresh() {
        // With registerType: 'autoUpdate' + skipWaiting + clientsClaim, activate immediately
        void updateSW(true).catch(() => {
          // ignore if offline
        });
      },
      onRegisterError(err) {
        recordFailedUrl(`sw-register-error: ${err instanceof Error ? err.message : String(err)}`);
      },
    });
  } catch (err) {
    recordFailedUrl(`sw-init-error: ${err instanceof Error ? err.message : String(err)}`);
  }
}

export async function refreshOfflineServiceWorker(): Promise<OfflineDiagnostics> {
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const reg = lastSwRegistration ?? (await navigator.serviceWorker.getRegistration());
      if (reg) {
        lastSwRegistration = reg;
        if (navigator.onLine) {
          await reg.update();
        }
      }
    } catch (err) {
      recordFailedUrl(`sw-update-error: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  return collectOfflineDiagnostics();
}

export async function collectOfflineDiagnostics(): Promise<OfflineDiagnostics> {
  const online = typeof navigator !== 'undefined' ? navigator.onLine : true;
  let swState = 'unsupported';
  let controllerScriptURL = 'none';
  let registrationScope = 'none';

  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      controllerScriptURL = navigator.serviceWorker.controller?.scriptURL ?? 'none';
      const reg = lastSwRegistration ?? (await navigator.serviceWorker.getRegistration());
      if (reg) {
        lastSwRegistration = reg;
        registrationScope = reg.scope;
        if (reg.active) swState = `active (${reg.active.state})`;
        else if (reg.waiting) swState = `waiting (${reg.waiting.state})`;
        else if (reg.installing) swState = `installing (${reg.installing.state})`;
        else swState = 'registered (idle)';
      } else {
        swState = 'unregistered';
      }
    } catch (err) {
      swState = `error: ${err instanceof Error ? err.message : String(err)}`;
    }
  }

  let cacheKeys: string[] = [];
  let cachedAssetCount = 0;
  if (typeof caches !== 'undefined') {
    try {
      cacheKeys = await caches.keys();
      for (const key of cacheKeys) {
        const cache = await caches.open(key);
        const requests = await cache.keys();
        cachedAssetCount += requests.length;
      }
    } catch {
      cacheKeys = ['error-reading-caches'];
    }
  }

  return {
    online,
    swState,
    controllerScriptURL,
    registrationScope,
    cacheKeys,
    cachedAssetCount,
    lastFailedUrl: getLastFailedUrl() || 'none',
    timestamp: new Date().toISOString(),
  };
}

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    install,
  };
}

export function useSwUpdatePrompt() {
  const [updateAvailable, setUpdateAvailable] = useState(false);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    let hadController = Boolean(navigator.serviceWorker.controller);
    const onControllerChange = () => {
      if (hadController) {
        setUpdateAvailable(true);
      } else {
        hadController = true;
      }
    };
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
    return () => {
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
    };
  }, []);

  const reloadNow = () => {
    window.location.reload();
  };

  return { updateAvailable, reloadNow, dismiss: () => setUpdateAvailable(false) };
}

export async function prewarmOfflineCache(): Promise<{ ok: boolean; cached: number; message: string }> {
  const urls = [
    './',
    './index.html',
    './icon.svg',
    './sql-wasm.wasm',
    './wasm/sql-wasm.wasm',
    './sql-wasm.js',
    './manifest.webmanifest',
  ];
  if (typeof caches === 'undefined') {
    return { ok: false, cached: 0, message: 'Cache Storage API unavailable in this browser context.' };
  }
  try {
    const cache = await caches.open('practice-prewarm-v1');
    let cached = 0;
    for (const url of urls) {
      try {
        const res = await fetch(url, { cache: 'reload' });
        if (res.ok) {
          await cache.put(url, res);
          cached += 1;
        }
      } catch {
        recordFailedUrl(url);
      }
    }
    return {
      ok: cached > 0,
      cached,
      message: `Prewarmed ${cached}/${urls.length} core offline shell & WASM assets.`,
    };
  } catch (err) {
    return {
      ok: false,
      cached: 0,
      message: err instanceof Error ? err.message : 'Failed to prewarm offline cache.',
    };
  }
}

