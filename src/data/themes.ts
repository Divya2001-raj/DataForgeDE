export type ThemeId =
  | 'leetcode-charcoal'
  | 'soft-blush-editorial'
  | 'lavender-cloud'
  | 'noir-crimson-ink'
  | 'matcha-matchbox'
  | 'midnight-slate-mist'
  | 'warm-espresso-paper';

export type ThemeMode = 'dark' | 'light';
export type EditorThemeMode = 'vs-dark' | 'match';

export interface ThemePreset {
  id: ThemeId;
  name: string;
  shortName: string;
  mode: ThemeMode;
  description: string;
  swatches: {
    canvas: string;
    sidebar: string;
    panel: string;
    accent: string;
  };
}

export const THEME_STORAGE_KEY = 'practice_theme_v1';
export const DEFAULT_THEME_ID: ThemeId = 'leetcode-charcoal';
export const DEFAULT_EDITOR_THEME: EditorThemeMode = 'vs-dark';

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'leetcode-charcoal',
    name: 'LeetCode Charcoal',
    shortName: 'Charcoal',
    mode: 'dark',
    description: 'Classic high-contrast dark coding workbench.',
    swatches: { canvas: '#1A1A1A', sidebar: '#202020', panel: '#262626', accent: '#FFA116' },
  },
  {
    id: 'soft-blush-editorial',
    name: 'Soft Blush Editorial',
    shortName: 'Soft Blush',
    mode: 'light',
    description: 'Airy rose-tinted paper canvas with crisp white cards.',
    swatches: { canvas: '#FAF5F7', sidebar: '#F5EDF0', panel: '#FFFFFF', accent: '#C85A7C' },
  },
  {
    id: 'lavender-cloud',
    name: 'Lavender Cloud',
    shortName: 'Lavender',
    mode: 'light',
    description: 'Calm violet-tinted studio canvas with bright panels.',
    swatches: { canvas: '#F6F3FB', sidebar: '#EFEAF8', panel: '#FFFFFF', accent: '#9B6BE6' },
  },
  {
    id: 'noir-crimson-ink',
    name: 'Noir Crimson Ink',
    shortName: 'Noir Crimson',
    mode: 'dark',
    description: 'Deep obsidian surfaces with sharp crimson focus.',
    swatches: { canvas: '#111113', sidebar: '#16161A', panel: '#1E1E22', accent: '#E11D48' },
  },
  {
    id: 'matcha-matchbox',
    name: 'Matcha Matchbox',
    shortName: 'Matcha',
    mode: 'light',
    description: 'Botanical sage-washed canvas designed for long sessions.',
    swatches: { canvas: '#F4F7F4', sidebar: '#EBF0EB', panel: '#FFFFFF', accent: '#3F7D58' },
  },
  {
    id: 'midnight-slate-mist',
    name: 'Midnight Slate & Mist',
    shortName: 'Midnight Slate',
    mode: 'dark',
    description: 'Cool slate-blue night mode with crisp sky highlights.',
    swatches: { canvas: '#0F141A', sidebar: '#151C24', panel: '#1C2530', accent: '#60A5FA' },
  },
  {
    id: 'warm-espresso-paper',
    name: 'Warm Espresso Paper',
    shortName: 'Espresso Paper',
    mode: 'light',
    description: 'Editorial parchment surfaces with roasted bronze accents.',
    swatches: { canvas: '#F7F3EE', sidebar: '#EFE9E0', panel: '#FFFDF9', accent: '#A4633A' },
  },
];

export function getThemePreset(id?: string | null): ThemePreset {
  return THEME_PRESETS.find((t) => t.id === id) ?? THEME_PRESETS[0];
}

export interface StoredThemePreference {
  themeId: ThemeId;
  editorTheme: EditorThemeMode;
}

export function loadStoredThemePreference(): StoredThemePreference {
  if (typeof window === 'undefined') {
    return { themeId: DEFAULT_THEME_ID, editorTheme: DEFAULT_EDITOR_THEME };
  }
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (!raw) return { themeId: DEFAULT_THEME_ID, editorTheme: DEFAULT_EDITOR_THEME };
    const parsed = JSON.parse(raw) as Partial<StoredThemePreference>;
    const preset = getThemePreset(parsed.themeId);
    const editorTheme: EditorThemeMode = parsed.editorTheme === 'match' ? 'match' : 'vs-dark';
    return { themeId: preset.id, editorTheme };
  } catch {
    return { themeId: DEFAULT_THEME_ID, editorTheme: DEFAULT_EDITOR_THEME };
  }
}

export function saveStoredThemePreference(pref: StoredThemePreference): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(pref));
  } catch {
    // Ignore storage quota errors
  }
}

export function applyThemeAttributes(themeId: ThemeId, editorTheme: EditorThemeMode): ThemePreset {
  const preset = getThemePreset(themeId);
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', preset.id);
    document.documentElement.setAttribute('data-mode', preset.mode);
    document.documentElement.setAttribute('data-editor-theme', editorTheme);
  }
  return preset;
}
