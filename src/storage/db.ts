import { openDB, IDBPDatabase } from 'idb';
import { PracticeState } from '../data/types';
import {
  DEFAULT_EDITOR_THEME,
  DEFAULT_THEME_ID,
  EditorThemeMode,
  getThemePreset,
  loadStoredThemePreference,
  saveStoredThemePreference,
  ThemeId,
} from '../data/themes';

export const PRACTICE_DB_NAME = 'practice_db_v1';
export const PRACTICE_STORE_NAME = 'practice_kv';
export const PRACTICE_STATE_KEY = 'practice_state_v1';
export const PRACTICE_FALLBACK_KEY = 'practice_state_fallback_v1';
export const LAST_BACKUP_STORAGE_KEY = 'dataforge_last_backup_at_v1';

/** Non-secret dataforge_* localStorage keys included in full JSON backups.
 *  GitHub PAT tokens (dataforge_github_config_v1) are intentionally excluded. */
export const BACKUP_DATAFORGE_KEYS = [
  'dataforge_section_streaks_v1',
  'dataforge_morning_reading_v1',
  'dataforge_project_hld_v1',
  'dataforge_auth_v1',
] as const;

export function getLastBackupAt(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const val = window.localStorage.getItem(LAST_BACKUP_STORAGE_KEY);
    return val && !Number.isNaN(new Date(val).getTime()) ? val : null;
  } catch {
    return null;
  }
}

export function setLastBackupAt(iso: string = new Date().toISOString()): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LAST_BACKUP_STORAGE_KEY, iso);
  } catch {
    // Ignore storage quota errors
  }
}

export function isBackupOverdue(
  lastBackupIso: string | null,
  thresholdDays = 7,
  nowMs: number = Date.now()
): { overdue: boolean; daysSince: number | null } {
  if (!lastBackupIso) {
    return { overdue: true, daysSince: null };
  }
  const ms = new Date(lastBackupIso).getTime();
  if (Number.isNaN(ms)) {
    return { overdue: true, daysSince: null };
  }
  const daysSince = Math.max(0, Math.floor((nowMs - ms) / 86400000));
  return { overdue: daysSince >= thresholdDays, daysSince };
}

export function createDefaultState(): PracticeState {
  const savedTheme = loadStoredThemePreference();
  const preset = getThemePreset(savedTheme.themeId);
  return {
    activeDay: 1,
    statuses: {},
    drafts: {},
    rubricChecks: {},
    schemaCanvases: {},
    diagramCanvases: {},
    projectTaskChecks: {},
    bookmarks: [],
    knowledgeReviewed: [],
    revisionQueue: [],
    solutionUnlocked: [],
    submissions: [],
    complexityAttempts: {},
    discussions: {},
    mockScores: [],
    activityTimestamps: [],
    seniorDeSwapOffset: 0,
    seniorDeDaySwaps: {},
    seniorDeCompletedDates: [],
    sidebarCollapsed: false,
    settings: {
      theme: preset.mode,
      themeId: preset.id,
      editorTheme: savedTheme.editorTheme,
      fontSize: 13,
      tabSize: 2,
      wordWrap: false,
    },
    updatedAt: new Date().toISOString(),
  };
}

function sanitizeState(raw: unknown): PracticeState {
  const base = createDefaultState();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Partial<PracticeState>;
  return {
    activeDay:
      typeof obj.activeDay === 'number' && obj.activeDay >= 1 && obj.activeDay <= 30
        ? Math.floor(obj.activeDay)
        : 1,
    statuses: obj.statuses && typeof obj.statuses === 'object' ? { ...obj.statuses } : {},
    drafts: obj.drafts && typeof obj.drafts === 'object' ? { ...obj.drafts } : {},
    rubricChecks:
      obj.rubricChecks && typeof obj.rubricChecks === 'object' ? { ...obj.rubricChecks } : {},
    schemaCanvases:
      obj.schemaCanvases && typeof obj.schemaCanvases === 'object' ? { ...obj.schemaCanvases } : {},
    diagramCanvases:
      obj.diagramCanvases && typeof obj.diagramCanvases === 'object' ? { ...obj.diagramCanvases } : {},
    projectTaskChecks:
      obj.projectTaskChecks && typeof obj.projectTaskChecks === 'object'
        ? { ...obj.projectTaskChecks }
        : {},
    bookmarks: Array.isArray(obj.bookmarks)
      ? Array.from(new Set(obj.bookmarks.filter((x): x is string => typeof x === 'string')))
      : [],
    knowledgeReviewed: Array.isArray(obj.knowledgeReviewed)
      ? Array.from(new Set(obj.knowledgeReviewed.filter((x): x is string => typeof x === 'string')))
      : [],
    revisionQueue: Array.isArray(obj.revisionQueue)
      ? Array.from(new Set(obj.revisionQueue.filter((x): x is string => typeof x === 'string')))
      : [],
    solutionUnlocked: Array.isArray(obj.solutionUnlocked)
      ? Array.from(new Set(obj.solutionUnlocked.filter((x): x is string => typeof x === 'string')))
      : [],
    submissions: Array.isArray(obj.submissions) ? obj.submissions.slice(0, 500) : [],
    complexityAttempts:
      obj.complexityAttempts && typeof obj.complexityAttempts === 'object'
        ? { ...obj.complexityAttempts }
        : {},
    discussions:
      obj.discussions && typeof obj.discussions === 'object' ? { ...obj.discussions } : {},
    mockScores: Array.isArray(obj.mockScores) ? obj.mockScores.slice(0, 200) : [],
    activityTimestamps: Array.isArray(obj.activityTimestamps)
      ? obj.activityTimestamps.filter((x): x is string => typeof x === 'string').slice(-1000)
      : [],
    seniorDeSwapOffset:
      typeof obj.seniorDeSwapOffset === 'number' && Number.isFinite(obj.seniorDeSwapOffset)
        ? Math.max(0, Math.floor(obj.seniorDeSwapOffset))
        : 0,
    seniorDeDaySwaps:
      obj.seniorDeDaySwaps && typeof obj.seniorDeDaySwaps === 'object'
        ? { ...obj.seniorDeDaySwaps }
        : {},
    seniorDeCompletedDates: Array.isArray(obj.seniorDeCompletedDates)
      ? Array.from(
          new Set(obj.seniorDeCompletedDates.filter((x): x is string => typeof x === 'string'))
        ).slice(-400)
      : [],
    sidebarCollapsed: Boolean(obj.sidebarCollapsed),
    settings: (() => {
      const storedTheme = loadStoredThemePreference();
      const rawThemeId =
        typeof obj.settings?.themeId === 'string'
          ? obj.settings.themeId
          : obj.settings?.theme === 'light'
          ? 'soft-blush-editorial'
          : storedTheme.themeId || DEFAULT_THEME_ID;
      const preset = getThemePreset(rawThemeId);
      const editorTheme: EditorThemeMode =
        obj.settings?.editorTheme === 'match'
          ? 'match'
          : obj.settings?.editorTheme === 'vs-dark'
          ? 'vs-dark'
          : storedTheme.editorTheme || DEFAULT_EDITOR_THEME;
      return {
        theme: preset.mode,
        themeId: preset.id,
        editorTheme,
        fontSize:
          typeof obj.settings?.fontSize === 'number'
            ? Math.min(20, Math.max(11, obj.settings.fontSize))
            : 13,
        tabSize: obj.settings?.tabSize === 4 ? 4 : 2,
        wordWrap: Boolean(obj.settings?.wordWrap),
      };
    })(),
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : new Date().toISOString(),
  };
}

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDb(): Promise<IDBPDatabase> | null {
  if (typeof window === 'undefined' || !('indexedDB' in window)) return null;
  if (!dbPromise) {
    dbPromise = openDB(PRACTICE_DB_NAME, 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(PRACTICE_STORE_NAME)) {
          db.createObjectStore(PRACTICE_STORE_NAME);
        }
      },
    }).catch(() => {
      dbPromise = null;
      throw new Error('IndexedDB unavailable');
    });
  }
  return dbPromise;
}

export async function loadPracticeState(): Promise<PracticeState> {
  // Primary: IndexedDB
  try {
    const dbRef = getDb();
    if (dbRef) {
      const db = await dbRef;
      const saved = await db.get(PRACTICE_STORE_NAME, PRACTICE_STATE_KEY);
      if (saved) {
        return sanitizeState(saved);
      }
    }
  } catch {
    // Fallback cleanly to localStorage below
  }

  // Fallback: localStorage under practice_* key only
  try {
    const raw = window.localStorage.getItem(PRACTICE_FALLBACK_KEY);
    if (raw) {
      return sanitizeState(JSON.parse(raw));
    }
  } catch {
    // Ignore parse/storage errors
  }

  return createDefaultState();
}

export async function persistPracticeState(state: PracticeState): Promise<void> {
  const stamped: PracticeState = { ...state, updatedAt: new Date().toISOString() };

  // Always write localStorage fallback for fast synchronous safety
  try {
    window.localStorage.setItem(PRACTICE_FALLBACK_KEY, JSON.stringify(stamped));
  } catch {
    // Ignore quota issues on fallback
  }

  try {
    const dbRef = getDb();
    if (dbRef) {
      const db = await dbRef;
      await db.put(PRACTICE_STORE_NAME, stamped, PRACTICE_STATE_KEY);
    }
  } catch {
    // Already persisted to localStorage fallback
  }
}

export async function resetPracticeStorage(): Promise<PracticeState> {
  const fresh = createDefaultState();
  try {
    const dbRef = getDb();
    if (dbRef) {
      const db = await dbRef;
      await db.delete(PRACTICE_STORE_NAME, PRACTICE_STATE_KEY);
    }
  } catch {
    // Ignore
  }
  try {
    window.localStorage.removeItem(PRACTICE_FALLBACK_KEY);
  } catch {
    // Ignore
  }
  await persistPracticeState(fresh);
  return fresh;
}

export function exportPracticeBackupJson(state: PracticeState): string {
  const preset = getThemePreset(state.settings.themeId);
  const dataforgeKeys: Record<string, unknown> = {};
  if (typeof window !== 'undefined') {
    for (const key of BACKUP_DATAFORGE_KEYS) {
      try {
        const raw = window.localStorage.getItem(key);
        if (raw !== null) {
          try {
            dataforgeKeys[key] = JSON.parse(raw);
          } catch {
            dataforgeKeys[key] = raw;
          }
        }
      } catch {
        // Ignore individual key read errors
      }
    }
  }
  return JSON.stringify(
    {
      app: 'Practice',
      brand: 'DataForge',
      version: 3,
      exportedAt: new Date().toISOString(),
      themePreference: {
        key: 'practice_theme_v1',
        themeId: preset.id,
        mode: preset.mode,
        editorTheme: state.settings.editorTheme ?? DEFAULT_EDITOR_THEME,
      },
      dataforgeKeys,
      state,
    },
    null,
    2
  );
}

export function parsePracticeBackupJson(jsonText: string): PracticeState {
  const parsed = JSON.parse(jsonText) as {
    app?: string;
    state?: unknown;
    dataforgeKeys?: Record<string, unknown>;
    themePreference?: { themeId?: ThemeId; editorTheme?: EditorThemeMode };
  };
  if (parsed && typeof parsed === 'object' && parsed.app === 'Practice' && parsed.state) {
    const clean = sanitizeState(parsed.state);
    if (parsed.themePreference?.themeId) {
      const preset = getThemePreset(parsed.themePreference.themeId);
      clean.settings.themeId = preset.id;
      clean.settings.theme = preset.mode;
    }
    if (parsed.themePreference?.editorTheme === 'match' || parsed.themePreference?.editorTheme === 'vs-dark') {
      clean.settings.editorTheme = parsed.themePreference.editorTheme;
    }
    saveStoredThemePreference({
      themeId: clean.settings.themeId,
      editorTheme: clean.settings.editorTheme,
    });
    if (typeof window !== 'undefined' && parsed.dataforgeKeys && typeof parsed.dataforgeKeys === 'object') {
      for (const key of BACKUP_DATAFORGE_KEYS) {
        if (!(key in parsed.dataforgeKeys)) continue;
        const val = parsed.dataforgeKeys[key];
        try {
          window.localStorage.setItem(
            key,
            typeof val === 'string' ? val : JSON.stringify(val)
          );
        } catch {
          // Ignore storage quota errors during restore
        }
      }
    }
    return clean;
  }
  if (parsed && typeof parsed === 'object' && !('app' in parsed)) {
    return sanitizeState(parsed);
  }
  throw new Error('Invalid DataForge backup file. Expected JSON exported from DataForge.');
}

let debounceTimer: number | null = null;
export function scheduleDebouncedPersist(state: PracticeState, delayMs = 400): void {
  if (debounceTimer !== null) {
    window.clearTimeout(debounceTimer);
  }
  debounceTimer = window.setTimeout(() => {
    debounceTimer = null;
    void persistPracticeState(state);
  }, delayMs);
}
