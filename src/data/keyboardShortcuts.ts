export type ShortcutsOsMode = 'ctrl' | 'mac';

export type ShortcutCategoryId = 'editor' | 'navigation' | 'global';

export interface ShortcutItem {
  id: string;
  category: ShortcutCategoryId;
  action: string;
  detail: string;
  /** Each inner array is one key chord (e.g., ['Ctrl', 'Enter']); multiple outer arrays show alternatives separated by '/' */
  chordsCtrl: string[][];
  chordsMac: string[][];
  scopeTag?: string;
}

export interface ShortcutCategoryMeta {
  id: ShortcutCategoryId;
  title: string;
  subtitle: string;
}

export const SHORTCUTS_OS_STORAGE_KEY = 'dataforge_shortcuts_os_v1';

export function loadShortcutsOsMode(): ShortcutsOsMode {
  try {
    const saved = localStorage.getItem(SHORTCUTS_OS_STORAGE_KEY);
    if (saved === 'ctrl' || saved === 'mac') {
      return saved;
    }
  } catch {
    // ignore storage read errors
  }
  if (typeof navigator !== 'undefined') {
    const platformHint = (
      (navigator as unknown as { userAgentData?: { platform?: string } }).userAgentData?.platform ||
      navigator.platform ||
      navigator.userAgent ||
      ''
    ).toLowerCase();
    if (platformHint.includes('mac') || platformHint.includes('iphone') || platformHint.includes('ipad')) {
      return 'mac';
    }
  }
  return 'ctrl';
}

export function saveShortcutsOsMode(os: ShortcutsOsMode): void {
  try {
    localStorage.setItem(SHORTCUTS_OS_STORAGE_KEY, os);
  } catch {
    // ignore storage quota errors
  }
}

export const SHORTCUT_CATEGORIES: ShortcutCategoryMeta[] = [
  {
    id: 'editor',
    title: 'Code Editor & Execution',
    subtitle: 'Run queries, submit suites, save drafts, comment, and indent',
  },
  {
    id: 'navigation',
    title: 'Testcases & Question Navigation',
    subtitle: 'Switch fixtures, workspace modes, hints, and project chains',
  },
  {
    id: 'global',
    title: 'Global Workspace & AI',
    subtitle: 'Search across modules, toggle drawers, sidebar, and overlays',
  },
];

export const KEYBOARD_SHORTCUTS: ShortcutItem[] = [
  // Category 1: Code Editor & Execution
  {
    id: 'ed-run',
    category: 'editor',
    action: 'Run query or code against active testcase',
    detail: 'Executes in-browser SQLite or Python against the selected fixture.',
    chordsCtrl: [['Ctrl', 'Enter']],
    chordsMac: [['⌘', 'Enter']],
  },
  {
    id: 'ed-submit',
    category: 'editor',
    action: 'Submit against all 3 testcases',
    detail: 'Grades Happy Path, Scale/Tie, and Edge Cases cell-by-cell.',
    chordsCtrl: [['Ctrl', 'Shift', 'Enter']],
    chordsMac: [['⌘', 'Shift', 'Enter']],
  },
  {
    id: 'ed-save',
    category: 'editor',
    action: 'Save current draft to localStorage',
    detail: 'Flushes your code buffer locally and shows a Saved confirmation.',
    chordsCtrl: [['Ctrl', 'S']],
    chordsMac: [['⌘', 'S']],
  },
  {
    id: 'ed-comment',
    category: 'editor',
    action: 'Toggle line comment',
    detail: 'Uses -- for SQL queries and # for Python or PySpark scripts.',
    chordsCtrl: [['Ctrl', '/']],
    chordsMac: [['⌘', '/']],
  },
  {
    id: 'ed-format',
    category: 'editor',
    action: 'Auto-format SQL / Python indentation',
    detail: 'Cleans clause spacing and normalizes multi-line block indentation.',
    chordsCtrl: [['Shift', 'Alt', 'F']],
    chordsMac: [['⇧', '⌥', 'F']],
  },
  {
    id: 'ed-indent',
    category: 'editor',
    action: 'Indent / outdent selected lines by 2 spaces',
    detail: 'Works on a single caret line or across multi-line selections.',
    chordsCtrl: [['Tab'], ['Shift', 'Tab']],
    chordsMac: [['Tab'], ['⇧', 'Tab']],
  },

  // Category 2: Testcases & Question Navigation
  {
    id: 'nav-testcase',
    category: 'navigation',
    action: 'Switch to Testcase 1, 2, or 3',
    detail: 'Toggles between Happy Path, Scale/Tie, and Edge Case fixtures.',
    chordsCtrl: [['Alt', '1'], ['Alt', '2'], ['Alt', '3']],
    chordsMac: [['⌥', '1'], ['⌥', '2'], ['⌥', '3']],
  },
  {
    id: 'nav-mode',
    category: 'navigation',
    action: 'Cycle between Solve, Learn, and Solution tabs',
    detail: 'Switches study tabs smoothly (paused during locked timed mocks).',
    chordsCtrl: [['Alt', 'L']],
    chordsMac: [['⌥', 'L']],
  },
  {
    id: 'nav-hint',
    category: 'navigation',
    action: 'Reveal next tier in 3-tier Hint Ladder',
    detail: 'Opens Hints and unlocks Grain, Key Function, and Skeleton tiers.',
    chordsCtrl: [['Alt', 'H']],
    chordsMac: [['⌥', 'H']],
  },
  {
    id: 'nav-arc',
    category: 'navigation',
    action: 'Jump to Previous / Next question in Project Arc',
    detail: 'Moves along the active domain chain or module list.',
    chordsCtrl: [['Alt', '←'], ['Alt', '→']],
    chordsMac: [['⌥', '←'], ['⌥', '→']],
  },

  // Category 3: Global Workspace & AI
  {
    id: 'gl-search',
    category: 'global',
    action: 'Focus global search bar',
    detail: 'Search any question, track, concept, or SQL/Python pattern.',
    chordsCtrl: [['Ctrl', 'K']],
    chordsMac: [['⌘', 'K']],
  },
  {
    id: 'gl-copilot',
    category: 'global',
    action: 'Toggle AI Copilot drawer',
    detail: 'Opens or closes the slide-over Workspace AI Copilot.',
    chordsCtrl: [['Ctrl', 'J']],
    chordsMac: [['⌘', 'J']],
  },
  {
    id: 'gl-mentor',
    category: 'global',
    action: 'Open Per-Question AI Mentor',
    detail: 'Toggles contextual mentoring inside the active practice question.',
    chordsCtrl: [['Ctrl', 'M']],
    chordsMac: [['⌘', 'M']],
  },
  {
    id: 'gl-sidebar',
    category: 'global',
    action: 'Collapse / expand left sidebar',
    detail: 'Toggles between full navigation and the compact icon rail.',
    chordsCtrl: [['Ctrl', 'B']],
    chordsMac: [['⌘', 'B']],
  },
  {
    id: 'gl-shortcuts',
    category: 'global',
    action: 'Open Keyboard Shortcuts page',
    detail: 'Press ? (Shift+/) anywhere outside text inputs.',
    chordsCtrl: [['?']],
    chordsMac: [['?']],
  },
  {
    id: 'gl-esc',
    category: 'global',
    action: 'Close active popover, modal, or AI drawer',
    detail: 'Or returns to your previous view from the Shortcuts page.',
    chordsCtrl: [['Esc']],
    chordsMac: [['Esc']],
  },
];
