import { TrackId } from '../data/types';

export const SECTION_STREAKS_STORAGE_KEY = 'dataforge_section_streaks_v1';
export const STREAK_START_DATE = '2027-01-01';
export const STREAK_GOAL_DAYS = 90;
export const STREAK_END_DATE = '2027-03-31';
export const STREAK_TIMEZONE = 'Asia/Kolkata';

export type StreakSectionId =
  | 'sql'
  | 'python'
  | 'dsa'
  | 'pyspark'
  | 'modeling'
  | 'design'
  | 'other'
  | 'seniorDe'
  | 'ai'
  | 'morningReading';

export const CORE_STREAK_SECTIONS: StreakSectionId[] = [
  'sql',
  'python',
  'dsa',
  'pyspark',
  'modeling',
  'design',
  'other',
  'seniorDe',
  'ai',
];

export const ALL_STREAK_SECTIONS: StreakSectionId[] = [
  ...CORE_STREAK_SECTIONS,
  'morningReading',
];

export const STREAK_SECTION_LABELS: Record<StreakSectionId, string> = {
  sql: 'SQL',
  python: 'Python',
  dsa: 'DSA',
  pyspark: 'PySpark',
  modeling: 'Modeling',
  design: 'Design',
  other: 'DE Topics',
  seniorDe: 'Senior DE',
  ai: 'AI',
  morningReading: 'Reading',
};

export interface SectionStreakData {
  itemsByDate: Record<string, string[]>;
  completedDates: string[];
  currentStreak: number;
  bestStreak: number;
  lastCompletedDate: string | null;
}

export interface OverallStreakData {
  completedDates: string[];
  currentStreak: number;
  bestStreak: number;
  lastCompletedDate: string | null;
}

export interface SectionStreaksState {
  streakStartDate: string;
  goalDays: number;
  endDate: string;
  timezone: string;
  sections: Record<StreakSectionId, SectionStreakData>;
  overall: OverallStreakData;
  updatedAt: string;
}

export interface ComputedStreak {
  current: number;
  best: number;
  lastCompletedDate: string | null;
  completedToday: boolean;
  totalActiveDays: number;
  completedDates: string[];
}

export interface ComputedOverall90Streak {
  current: number;
  best: number;
  lastCompletedDate: string | null;
  completedToday: boolean;
  totalQualifiedDays: number;
  goalDays: number;
  qualifiedDates: string[];
}

const kolkataDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: STREAK_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function getKolkataDateKey(input: Date | string = new Date()): string {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) {
    return getKolkataDateKey(new Date());
  }
  const parts = kolkataDateFormatter.formatToParts(date);
  const year = parts.find((p) => p.type === 'year')?.value ?? '1970';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

/**
 * Parses a YYYY-MM-DD calendar date into integer day index from Unix epoch.
 * Guarantees exact calendar-day differences independent of DST or 24h ms drift.
 */
export function dateKeyToDayNumber(dateKey: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return NaN;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

export function dayDiff(laterKey: string, earlierKey: string): number {
  return dateKeyToDayNumber(laterKey) - dateKeyToDayNumber(earlierKey);
}

export function addCalendarDays(dateKey: string, delta: number): string {
  const dayNum = dateKeyToDayNumber(dateKey);
  if (Number.isNaN(dayNum)) return dateKey;
  const dt = new Date((dayNum + delta) * 86400000);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function trackToStreakSection(track: TrackId): StreakSectionId {
  switch (track) {
    case 'SQL':
      return 'sql';
    case 'Python':
      return 'python';
    case 'DSA':
      return 'dsa';
    case 'PySpark':
      return 'pyspark';
    case 'Data Modelling':
      return 'modeling';
    case 'System Design':
      return 'design';
    case 'Data Engineering':
      return 'other';
    case 'Senior DE':
      return 'seniorDe';
    case 'AI / GenAI':
      return 'ai';
  }
}

function computeRunStatsFromDates(
  rawDates: string[],
  todayKey: string = getKolkataDateKey()
): {
  completedDates: string[];
  current: number;
  best: number;
  lastCompletedDate: string | null;
  completedToday: boolean;
} {
  const completedDates = Array.from(
    new Set(rawDates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= STREAK_START_DATE))
  ).sort();

  if (completedDates.length === 0) {
    return {
      completedDates: [],
      current: 0,
      best: 0,
      lastCompletedDate: null,
      completedToday: false,
    };
  }

  const eligible = completedDates.filter((d) => d <= todayKey);
  const lastCompletedDate = completedDates[completedDates.length - 1];

  // Best consecutive calendar-day run across all recorded dates >= anchor
  let best = 1;
  let run = 1;
  for (let i = 1; i < completedDates.length; i++) {
    if (dayDiff(completedDates[i], completedDates[i - 1]) === 1) {
      run += 1;
      if (run > best) best = run;
    } else {
      run = 1;
    }
  }

  const activeSet = new Set(eligible);
  const completedToday = activeSet.has(todayKey);

  // Current streak: start at today if done today, else allow active streak ending yesterday
  let current = 0;
  let cursor = completedToday ? todayKey : addCalendarDays(todayKey, -1);
  while (cursor >= STREAK_START_DATE && activeSet.has(cursor)) {
    current += 1;
    cursor = addCalendarDays(cursor, -1);
  }

  return { completedDates, current, best, lastCompletedDate, completedToday };
}

function deriveSectionData(
  itemsByDate: Record<string, string[]>,
  todayKey: string = getKolkataDateKey()
): SectionStreakData {
  const cleanMap: Record<string, string[]> = {};
  for (const [dateKey, ids] of Object.entries(itemsByDate)) {
    if (dateKey < STREAK_START_DATE || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) continue;
    if (!Array.isArray(ids)) continue;
    const unique = Array.from(new Set(ids.filter((x) => typeof x === 'string' && x.length > 0)));
    if (unique.length > 0) cleanMap[dateKey] = unique;
  }
  const stats = computeRunStatsFromDates(Object.keys(cleanMap), todayKey);
  return {
    itemsByDate: cleanMap,
    completedDates: stats.completedDates,
    currentStreak: stats.current,
    bestStreak: stats.best,
    lastCompletedDate: stats.lastCompletedDate,
  };
}

function deriveOverallData(
  sections: Record<StreakSectionId, SectionStreakData>,
  todayKey: string = getKolkataDateKey()
): OverallStreakData {
  const readingDates = new Set(sections.morningReading?.completedDates ?? []);
  const coreDates = new Set<string>();
  for (const id of CORE_STREAK_SECTIONS) {
    for (const d of sections[id]?.completedDates ?? []) {
      if (d >= STREAK_START_DATE && d <= STREAK_END_DATE) {
        coreDates.add(d);
      }
    }
  }
  // Qualifies when at least ONE core section AND Morning Reading are completed on the same calendar day
  const qualifiedDates = Array.from(coreDates)
    .filter((d) => readingDates.has(d))
    .sort();
  const stats = computeRunStatsFromDates(qualifiedDates, todayKey);
  return {
    completedDates: stats.completedDates,
    currentStreak: stats.current,
    bestStreak: stats.best,
    lastCompletedDate: stats.lastCompletedDate,
  };
}

function emptySectionData(): SectionStreakData {
  return {
    itemsByDate: {},
    completedDates: [],
    currentStreak: 0,
    bestStreak: 0,
    lastCompletedDate: null,
  };
}

export function createEmptySectionStreaksState(): SectionStreaksState {
  const sections = {} as Record<StreakSectionId, SectionStreakData>;
  for (const id of ALL_STREAK_SECTIONS) {
    sections[id] = emptySectionData();
  }
  return {
    streakStartDate: STREAK_START_DATE,
    goalDays: STREAK_GOAL_DAYS,
    endDate: STREAK_END_DATE,
    timezone: STREAK_TIMEZONE,
    sections,
    overall: {
      completedDates: [],
      currentStreak: 0,
      bestStreak: 0,
      lastCompletedDate: null,
    },
    updatedAt: new Date().toISOString(),
  };
}

function sanitizeSectionStreaks(raw: unknown): SectionStreaksState {
  const base = createEmptySectionStreaksState();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Partial<SectionStreaksState>;
  const rawSections = obj.sections && typeof obj.sections === 'object' ? obj.sections : {};
  const todayKey = getKolkataDateKey();

  for (const id of ALL_STREAK_SECTIONS) {
    const sec = (rawSections as Record<string, unknown>)[id];
    const itemsByDate: Record<string, string[]> = {};
    if (sec && typeof sec === 'object') {
      if ('itemsByDate' in sec && (sec as SectionStreakData).itemsByDate) {
        Object.assign(itemsByDate, (sec as SectionStreakData).itemsByDate);
      } else if ('completedDates' in sec && Array.isArray((sec as SectionStreakData).completedDates)) {
        for (const d of (sec as SectionStreakData).completedDates) {
          if (typeof d === 'string' && d >= STREAK_START_DATE) {
            itemsByDate[d] = [`__legacy_${id}_${d}`];
          }
        }
      }
    }
    base.sections[id] = deriveSectionData(itemsByDate, todayKey);
  }

  base.streakStartDate = STREAK_START_DATE;
  base.goalDays = STREAK_GOAL_DAYS;
  base.endDate = STREAK_END_DATE;
  base.timezone = STREAK_TIMEZONE;
  base.overall = deriveOverallData(base.sections, todayKey);
  base.updatedAt = typeof obj.updatedAt === 'string' ? obj.updatedAt : base.updatedAt;
  return base;
}

export function loadSectionStreaksState(): SectionStreaksState {
  if (typeof window === 'undefined') return createEmptySectionStreaksState();
  try {
    const raw = window.localStorage.getItem(SECTION_STREAKS_STORAGE_KEY);
    if (!raw) return createEmptySectionStreaksState();
    return sanitizeSectionStreaks(JSON.parse(raw));
  } catch {
    return createEmptySectionStreaksState();
  }
}

export function saveSectionStreaksState(state: SectionStreaksState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SECTION_STREAKS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function recordSectionCompletion(
  state: SectionStreaksState,
  sectionId: StreakSectionId,
  itemId: string,
  dateKeyOrTimestamp: string | Date = new Date()
): SectionStreaksState {
  const dateKey =
    typeof dateKeyOrTimestamp === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateKeyOrTimestamp)
      ? dateKeyOrTimestamp
      : getKolkataDateKey(dateKeyOrTimestamp);

  // Ignore any pre-anchor timestamps/dates before 2027-01-01
  if (dateKey < STREAK_START_DATE) {
    return state;
  }

  const section = state.sections[sectionId] ?? emptySectionData();
  const existing = section.itemsByDate[dateKey] ?? [];
  if (existing.includes(itemId)) {
    return state;
  }

  const nextItemsByDate = {
    ...section.itemsByDate,
    [dateKey]: [...existing, itemId],
  };

  const todayRef = getKolkataDateKey();
  const effectiveToday = dateKey > todayRef ? dateKey : todayRef;

  const nextSections: Record<StreakSectionId, SectionStreakData> = {
    ...state.sections,
    [sectionId]: deriveSectionData(nextItemsByDate, effectiveToday),
  };

  return {
    ...state,
    streakStartDate: STREAK_START_DATE,
    goalDays: STREAK_GOAL_DAYS,
    endDate: STREAK_END_DATE,
    timezone: STREAK_TIMEZONE,
    sections: nextSections,
    overall: deriveOverallData(nextSections, effectiveToday),
    updatedAt: new Date().toISOString(),
  };
}

export function removeSectionCompletion(
  state: SectionStreaksState,
  sectionId: StreakSectionId,
  itemId: string,
  dateKeyOrTimestamp: string | Date = new Date()
): SectionStreaksState {
  const dateKey =
    typeof dateKeyOrTimestamp === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateKeyOrTimestamp)
      ? dateKeyOrTimestamp
      : getKolkataDateKey(dateKeyOrTimestamp);

  if (dateKey < STREAK_START_DATE) {
    return state;
  }

  const section = state.sections[sectionId];
  if (!section) return state;
  const existing = section.itemsByDate[dateKey];
  if (!existing || !existing.includes(itemId)) return state;

  const filtered = existing.filter((id) => id !== itemId);
  const nextItemsByDate = { ...section.itemsByDate };
  if (filtered.length > 0) {
    nextItemsByDate[dateKey] = filtered;
  } else {
    delete nextItemsByDate[dateKey];
  }

  const todayRef = getKolkataDateKey();
  const effectiveToday = dateKey > todayRef ? dateKey : todayRef;

  const nextSections: Record<StreakSectionId, SectionStreakData> = {
    ...state.sections,
    [sectionId]: deriveSectionData(nextItemsByDate, effectiveToday),
  };

  return {
    ...state,
    streakStartDate: STREAK_START_DATE,
    goalDays: STREAK_GOAL_DAYS,
    endDate: STREAK_END_DATE,
    timezone: STREAK_TIMEZONE,
    sections: nextSections,
    overall: deriveOverallData(nextSections, effectiveToday),
    updatedAt: new Date().toISOString(),
  };
}

export function computeSectionStreak(
  state: SectionStreaksState,
  sectionId: StreakSectionId,
  todayKey: string = getKolkataDateKey()
): ComputedStreak {
  const section = state.sections[sectionId];
  if (!section) {
    return {
      current: 0,
      best: 0,
      lastCompletedDate: null,
      completedToday: false,
      totalActiveDays: 0,
      completedDates: [],
    };
  }

  const stats = computeRunStatsFromDates(Object.keys(section.itemsByDate), todayKey);
  return {
    current: stats.current,
    best: stats.best,
    lastCompletedDate: stats.lastCompletedDate,
    completedToday: stats.completedToday,
    totalActiveDays: stats.completedDates.filter((d) => d <= todayKey).length,
    completedDates: stats.completedDates,
  };
}

export function computeOverall90DayStreak(
  state: SectionStreaksState,
  todayKey: string = getKolkataDateKey()
): ComputedOverall90Streak {
  const overall = deriveOverallData(state.sections, todayKey);
  const stats = computeRunStatsFromDates(overall.completedDates, todayKey);
  return {
    current: stats.current,
    best: stats.best,
    lastCompletedDate: stats.lastCompletedDate,
    completedToday: stats.completedToday,
    totalQualifiedDays: stats.completedDates.filter((d) => d <= todayKey).length,
    goalDays: STREAK_GOAL_DAYS,
    qualifiedDates: stats.completedDates,
  };
}

export function getDateSectionSummary(
  state: SectionStreaksState,
  dateKey: string
): {
  coreCompletedSections: StreakSectionId[];
  readingCompleted: boolean;
  coreCount: number;
  totalItemCount: number;
  perSectionCounts: Record<StreakSectionId, number>;
} {
  const perSectionCounts = {} as Record<StreakSectionId, number>;
  const coreCompletedSections: StreakSectionId[] = [];
  let totalItemCount = 0;

  for (const id of ALL_STREAK_SECTIONS) {
    const count = state.sections[id]?.itemsByDate[dateKey]?.length ?? 0;
    perSectionCounts[id] = count;
    totalItemCount += count;
    if (id !== 'morningReading' && count > 0) {
      coreCompletedSections.push(id);
    }
  }

  return {
    coreCompletedSections,
    readingCompleted: (perSectionCounts.morningReading ?? 0) > 0,
    coreCount: coreCompletedSections.length,
    totalItemCount,
    perSectionCounts,
  };
}
