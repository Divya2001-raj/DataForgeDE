import {
  MORNING_READING_TOPICS,
  MORNING_READING_TOPICS_BY_ID,
  MorningReadingPriority,
  MorningReadingTopic,
} from '../data/morningReadingTopics';
import { getKolkataDateKey, dayDiff, addCalendarDays, STREAK_START_DATE } from './sectionStreaks';

export const MORNING_READING_STORAGE_KEY = 'dataforge_morning_reading_v1';

export type ReadingSlot = 'morning' | 'evening';

export interface DailyReadingSlotState {
  topicId: string;
  isRead: boolean;
  overrideId?: string;
}

export interface MorningReadingTopicNote {
  answers: Record<string, string>;
  checked: Record<string, boolean>;
  updatedAt: string;
}

export interface MorningReadingState {
  readTopicIds: string[];
  readByDate: Record<string, string[]>;
  overridesByDate: Record<string, string>;
  pickOffsetsByDate: Record<string, number>;
  eveningOverridesByDate?: Record<string, string>;
  eveningOffsetsByDate?: Record<string, number>;
  morning?: DailyReadingSlotState;
  evening?: DailyReadingSlotState;
  readDates?: string[];
  readTopicIdsByDate?: Record<string, string[]>;
  currentStreak?: number;
  bestStreak?: number;
  priorityFilter: 'All' | MorningReadingPriority;
  categoryFilter: string;
  notes: Record<string, MorningReadingTopicNote>;
  updatedAt: string;
}

export function createDefaultMorningReadingState(): MorningReadingState {
  return {
    readTopicIds: [],
    readByDate: {},
    overridesByDate: {},
    pickOffsetsByDate: {},
    eveningOverridesByDate: {},
    eveningOffsetsByDate: {},
    readDates: [],
    readTopicIdsByDate: {},
    currentStreak: 0,
    bestStreak: 0,
    priorityFilter: 'All',
    categoryFilter: 'All',
    notes: {},
    updatedAt: new Date().toISOString(),
  };
}

function sanitizeMorningReadingState(raw: unknown): MorningReadingState {
  const base = createDefaultMorningReadingState();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Partial<MorningReadingState>;

  const priorityFilter: MorningReadingState['priorityFilter'] =
    obj.priorityFilter === 'High' ||
    obj.priorityFilter === 'Medium' ||
    obj.priorityFilter === 'Additional'
      ? obj.priorityFilter
      : 'All';

  const notes: Record<string, MorningReadingTopicNote> = {};
  if (obj.notes && typeof obj.notes === 'object') {
    for (const [topicId, noteVal] of Object.entries(obj.notes)) {
      if (!noteVal || typeof noteVal !== 'object') continue;
      const nv = noteVal as Partial<MorningReadingTopicNote>;
      notes[topicId] = {
        answers: nv.answers && typeof nv.answers === 'object' ? { ...nv.answers } : {},
        checked: nv.checked && typeof nv.checked === 'object' ? { ...nv.checked } : {},
        updatedAt: typeof nv.updatedAt === 'string' ? nv.updatedAt : new Date().toISOString(),
      };
    }
  }

  const readByDate: Record<string, string[]> =
    obj.readByDate && typeof obj.readByDate === 'object'
      ? { ...obj.readByDate }
      : obj.readTopicIdsByDate && typeof obj.readTopicIdsByDate === 'object'
      ? { ...obj.readTopicIdsByDate }
      : {};
  const readDates = Array.from(
    new Set([
      ...Object.keys(readByDate).filter((d) => (readByDate[d]?.length ?? 0) > 0),
      ...(Array.isArray(obj.readDates) ? obj.readDates.filter((d): d is string => typeof d === 'string') : []),
    ])
  ).sort();
  const streakStats = computeReadingStreakStats(readDates);

  const rawMorning = obj.morning && typeof obj.morning === 'object' ? obj.morning : undefined;
  const rawEvening = obj.evening && typeof obj.evening === 'object' ? obj.evening : undefined;

  return {
    readTopicIds: Array.isArray(obj.readTopicIds)
      ? Array.from(new Set(obj.readTopicIds.filter((x): x is string => typeof x === 'string')))
      : [],
    readByDate,
    readTopicIdsByDate: readByDate,
    readDates,
    currentStreak: streakStats.current,
    bestStreak: streakStats.best,
    overridesByDate:
      obj.overridesByDate && typeof obj.overridesByDate === 'object' ? { ...obj.overridesByDate } : {},
    pickOffsetsByDate:
      obj.pickOffsetsByDate && typeof obj.pickOffsetsByDate === 'object'
        ? { ...obj.pickOffsetsByDate }
        : {},
    eveningOverridesByDate:
      obj.eveningOverridesByDate && typeof obj.eveningOverridesByDate === 'object'
        ? { ...obj.eveningOverridesByDate }
        : {},
    eveningOffsetsByDate:
      obj.eveningOffsetsByDate && typeof obj.eveningOffsetsByDate === 'object'
        ? { ...obj.eveningOffsetsByDate }
        : {},
    morning:
      rawMorning && typeof rawMorning.topicId === 'string'
        ? {
            topicId: rawMorning.topicId,
            isRead: Boolean(rawMorning.isRead),
            ...(typeof rawMorning.overrideId === 'string' ? { overrideId: rawMorning.overrideId } : {}),
          }
        : undefined,
    evening:
      rawEvening && typeof rawEvening.topicId === 'string'
        ? {
            topicId: rawEvening.topicId,
            isRead: Boolean(rawEvening.isRead),
            ...(typeof rawEvening.overrideId === 'string' ? { overrideId: rawEvening.overrideId } : {}),
          }
        : undefined,
    priorityFilter,
    categoryFilter: typeof obj.categoryFilter === 'string' ? obj.categoryFilter : 'All',
    notes,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : new Date().toISOString(),
  };
}

export function loadMorningReadingState(): MorningReadingState {
  if (typeof window === 'undefined') return createDefaultMorningReadingState();
  try {
    const raw = window.localStorage.getItem(MORNING_READING_STORAGE_KEY);
    if (!raw) return createDefaultMorningReadingState();
    return sanitizeMorningReadingState(JSON.parse(raw));
  } catch {
    return createDefaultMorningReadingState();
  }
}

export function saveMorningReadingState(state: MorningReadingState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MORNING_READING_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors
  }
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function filterMorningReadingTopics(
  priorityFilter: 'All' | MorningReadingPriority,
  categoryFilter: string
): MorningReadingTopic[] {
  return MORNING_READING_TOPICS.filter((t) => {
    if (priorityFilter !== 'All' && t.priority !== priorityFilter) return false;
    if (categoryFilter !== 'All' && t.categoryId !== categoryFilter) return false;
    return true;
  });
}

function computeReadingStreakStats(
  rawDates: string[],
  todayKey: string = getKolkataDateKey()
): { current: number; best: number } {
  const dates = Array.from(
    new Set(rawDates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= STREAK_START_DATE))
  ).sort();
  if (dates.length === 0) return { current: 0, best: 0 };

  let best = 1;
  let run = 1;
  for (let i = 1; i < dates.length; i++) {
    if (dayDiff(dates[i], dates[i - 1]) === 1) {
      run += 1;
      if (run > best) best = run;
    } else {
      run = 1;
    }
  }

  const eligibleSet = new Set(dates.filter((d) => d <= todayKey));
  let current = 0;
  let cursor = eligibleSet.has(todayKey) ? todayKey : addCalendarDays(todayKey, -1);
  while (cursor >= STREAK_START_DATE && eligibleSet.has(cursor)) {
    current += 1;
    cursor = addCalendarDays(cursor, -1);
  }
  return { current, best };
}

export function getDeterministicDailyTopic(
  dateKey: string = getKolkataDateKey(),
  topics: MorningReadingTopic[] = MORNING_READING_TOPICS,
  offset = 0,
  slot: ReadingSlot = 'morning',
  excludeTopicId?: string,
  excludeCategory?: string
): MorningReadingTopic {
  const pool = topics.length > 0 ? topics : MORNING_READING_TOPICS;
  let candidatePool = pool;

  if (excludeCategory) {
    const diffCategory = pool.filter(
      (t) => t.id !== excludeTopicId && t.category !== excludeCategory
    );
    if (diffCategory.length > 0) {
      candidatePool = diffCategory;
    } else if (excludeTopicId) {
      const diffId = pool.filter((t) => t.id !== excludeTopicId);
      if (diffId.length > 0) candidatePool = diffId;
    }
  } else if (excludeTopicId) {
    const diffId = pool.filter((t) => t.id !== excludeTopicId);
    if (diffId.length > 0) candidatePool = diffId;
  }

  const seed = `${dateKey}-${slot}`;
  const baseIdx = hashSeed(seed) % candidatePool.length;
  const finalIdx =
    (baseIdx + (Math.abs(Math.floor(offset)) % candidatePool.length)) % candidatePool.length;
  return candidatePool[finalIdx];
}

export function resolveTodaysReadingTopic(
  state: MorningReadingState,
  dateKey: string = getKolkataDateKey()
): { topic: MorningReadingTopic; isOverride: boolean } {
  const overrideId = state.overridesByDate[dateKey];
  if (overrideId && MORNING_READING_TOPICS_BY_ID[overrideId]) {
    return { topic: MORNING_READING_TOPICS_BY_ID[overrideId], isOverride: true };
  }
  const pool = filterMorningReadingTopics(state.priorityFilter, state.categoryFilter);
  const offset = state.pickOffsetsByDate[dateKey] ?? 0;
  return {
    topic: getDeterministicDailyTopic(dateKey, pool, offset, 'morning'),
    isOverride: offset > 0,
  };
}

export function resolveDailyReadingSlots(
  state: MorningReadingState,
  dateKey: string = getKolkataDateKey()
): {
  morning: { topic: MorningReadingTopic; isOverride: boolean; isRead: boolean };
  evening: { topic: MorningReadingTopic; isOverride: boolean; isRead: boolean };
} {
  const pool = filterMorningReadingTopics(state.priorityFilter, state.categoryFilter);
  const effectivePool = pool.length > 0 ? pool : MORNING_READING_TOPICS;

  const morning = resolveTodaysReadingTopic(state, dateKey);

  const hasOtherCategoryInPool = effectivePool.some(
    (t) => t.id !== morning.topic.id && t.category !== morning.topic.category
  );

  const evOverrides = state.eveningOverridesByDate ?? {};
  const evOffsets = state.eveningOffsetsByDate ?? {};
  const evOverrideId = evOverrides[dateKey];
  const evOffset = evOffsets[dateKey] ?? 0;

  let eveningTopic: MorningReadingTopic;
  let eveningIsOverride = false;

  const overrideTopic = evOverrideId ? MORNING_READING_TOPICS_BY_ID[evOverrideId] : undefined;
  const overrideValidId =
    overrideTopic && (MORNING_READING_TOPICS.length <= 1 || overrideTopic.id !== morning.topic.id);
  const overrideValidCategory =
    overrideTopic &&
    (!hasOtherCategoryInPool || overrideTopic.category !== morning.topic.category);

  if (overrideTopic && overrideValidId && overrideValidCategory) {
    eveningTopic = overrideTopic;
    eveningIsOverride = true;
  } else {
    eveningTopic = getDeterministicDailyTopic(
      dateKey,
      effectivePool,
      evOffset,
      'evening',
      morning.topic.id,
      morning.topic.category
    );
    eveningIsOverride = evOffset > 0;
    // Last-resort collision guard across the full bank if filtered pool only has 1 topic
    if (eveningTopic.id === morning.topic.id && MORNING_READING_TOPICS.length > 1) {
      eveningTopic = getDeterministicDailyTopic(
        dateKey,
        MORNING_READING_TOPICS,
        evOffset,
        'evening',
        morning.topic.id,
        morning.topic.category
      );
    }
  }

  const readSet = new Set(state.readTopicIds);
  return {
    morning: {
      topic: morning.topic,
      isOverride: morning.isOverride,
      isRead: readSet.has(morning.topic.id),
    },
    evening: {
      topic: eveningTopic,
      isOverride: eveningIsOverride,
      isRead: readSet.has(eveningTopic.id),
    },
  };
}

export function pickAnotherReadingSlot(
  state: MorningReadingState,
  slot: ReadingSlot = 'morning',
  dateKey: string = getKolkataDateKey()
): { state: MorningReadingState; topic: MorningReadingTopic } {
  const pool = filterMorningReadingTopics(state.priorityFilter, state.categoryFilter);
  const effectivePool = pool.length > 0 ? pool : MORNING_READING_TOPICS;
  const resolved = resolveDailyReadingSlots(state, dateKey);
  const currentTopic = slot === 'morning' ? resolved.morning.topic : resolved.evening.topic;
  const otherTopic = slot === 'morning' ? resolved.evening.topic : resolved.morning.topic;

  // Prefer topics from a different category than the other slot (and never the same topicId)
  const diffCategoryPool = effectivePool.filter(
    (t) => t.id !== otherTopic.id && t.category !== otherTopic.category
  );
  const basePool =
    diffCategoryPool.length > 0
      ? diffCategoryPool
      : effectivePool.filter((t) => t.id !== otherTopic.id).length > 0
      ? effectivePool.filter((t) => t.id !== otherTopic.id)
      : effectivePool;

  const offsetsMap =
    slot === 'morning' ? state.pickOffsetsByDate : state.eveningOffsetsByDate ?? {};
  let nextOffset = (offsetsMap[dateKey] ?? 0) + 1;

  let candidate = getDeterministicDailyTopic(dateKey, basePool, nextOffset, slot);
  let tries = 0;
  while (basePool.length > 1 && tries < basePool.length && candidate.id === currentTopic.id) {
    nextOffset += 1;
    tries += 1;
    candidate = getDeterministicDailyTopic(dateKey, basePool, nextOffset, slot);
  }

  const isNowRead = state.readTopicIds.includes(candidate.id);
  const nextMorning: DailyReadingSlotState =
    slot === 'morning'
      ? { topicId: candidate.id, isRead: isNowRead, overrideId: candidate.id }
      : {
          topicId: resolved.morning.topic.id,
          isRead: resolved.morning.isRead,
          ...(state.overridesByDate[dateKey] ? { overrideId: state.overridesByDate[dateKey] } : {}),
        };
  const nextEvening: DailyReadingSlotState =
    slot === 'evening'
      ? { topicId: candidate.id, isRead: isNowRead, overrideId: candidate.id }
      : {
          topicId: resolved.evening.topic.id,
          isRead: resolved.evening.isRead,
          ...(state.eveningOverridesByDate?.[dateKey]
            ? { overrideId: state.eveningOverridesByDate[dateKey] }
            : {}),
        };

  const nextState: MorningReadingState =
    slot === 'morning'
      ? {
          ...state,
          overridesByDate: { ...state.overridesByDate, [dateKey]: candidate.id },
          pickOffsetsByDate: { ...state.pickOffsetsByDate, [dateKey]: nextOffset },
          morning: nextMorning,
          evening: nextEvening,
          updatedAt: new Date().toISOString(),
        }
      : {
          ...state,
          eveningOverridesByDate: { ...(state.eveningOverridesByDate ?? {}), [dateKey]: candidate.id },
          eveningOffsetsByDate: { ...(state.eveningOffsetsByDate ?? {}), [dateKey]: nextOffset },
          morning: nextMorning,
          evening: nextEvening,
          updatedAt: new Date().toISOString(),
        };

  return { state: nextState, topic: candidate };
}

export function pickAnotherMorningTopic(
  state: MorningReadingState,
  dateKey: string = getKolkataDateKey()
): { state: MorningReadingState; topic: MorningReadingTopic } {
  return pickAnotherReadingSlot(state, 'morning', dateKey);
}

export function resetMorningReadingToDefault(
  state: MorningReadingState,
  dateKey: string = getKolkataDateKey()
): MorningReadingState {
  const nextOverrides = { ...state.overridesByDate };
  delete nextOverrides[dateKey];
  const nextOffsets = { ...state.pickOffsetsByDate };
  delete nextOffsets[dateKey];
  const nextEveningOverrides = { ...(state.eveningOverridesByDate ?? {}) };
  delete nextEveningOverrides[dateKey];
  const nextEveningOffsets = { ...(state.eveningOffsetsByDate ?? {}) };
  delete nextEveningOffsets[dateKey];

  const baseState: MorningReadingState = {
    ...state,
    overridesByDate: nextOverrides,
    pickOffsetsByDate: nextOffsets,
    eveningOverridesByDate: nextEveningOverrides,
    eveningOffsetsByDate: nextEveningOffsets,
    updatedAt: new Date().toISOString(),
  };
  const resolved = resolveDailyReadingSlots(baseState, dateKey);
  return {
    ...baseState,
    morning: { topicId: resolved.morning.topic.id, isRead: resolved.morning.isRead },
    evening: { topicId: resolved.evening.topic.id, isRead: resolved.evening.isRead },
  };
}

export function toggleMorningTopicRead(
  state: MorningReadingState,
  topicId: string,
  dateKey: string = getKolkataDateKey()
): { state: MorningReadingState; isNowRead: boolean } {
  const alreadyRead = state.readTopicIds.includes(topicId);
  const nextReadTopicIds = alreadyRead
    ? state.readTopicIds.filter((id) => id !== topicId)
    : [...state.readTopicIds, topicId];

  const todayList = state.readByDate[dateKey] ?? [];
  const nextTodayList = alreadyRead
    ? todayList.filter((id) => id !== topicId)
    : Array.from(new Set([...todayList, topicId]));

  const nextReadByDate = { ...state.readByDate };
  if (nextTodayList.length > 0) {
    nextReadByDate[dateKey] = nextTodayList;
  } else {
    delete nextReadByDate[dateKey];
  }

  const nextReadDates = Object.keys(nextReadByDate)
    .filter((d) => (nextReadByDate[d]?.length ?? 0) > 0)
    .sort();
  const streakStats = computeReadingStreakStats(nextReadDates, dateKey);

  const resolved = resolveDailyReadingSlots(state, dateKey);
  const readSet = new Set(nextReadTopicIds);

  return {
    isNowRead: !alreadyRead,
    state: {
      ...state,
      readTopicIds: nextReadTopicIds,
      readByDate: nextReadByDate,
      readTopicIdsByDate: nextReadByDate,
      readDates: nextReadDates,
      currentStreak: streakStats.current,
      bestStreak: streakStats.best,
      morning: {
        topicId: resolved.morning.topic.id,
        isRead: readSet.has(resolved.morning.topic.id),
        ...(state.overridesByDate[dateKey] ? { overrideId: state.overridesByDate[dateKey] } : {}),
      },
      evening: {
        topicId: resolved.evening.topic.id,
        isRead: readSet.has(resolved.evening.topic.id),
        ...(state.eveningOverridesByDate?.[dateKey]
          ? { overrideId: state.eveningOverridesByDate[dateKey] }
          : {}),
      },
      updatedAt: new Date().toISOString(),
    },
  };
}

export function updateMorningTopicNote(
  state: MorningReadingState,
  topicId: string,
  patch: { questionId?: string; answer?: string; checked?: boolean }
): MorningReadingState {
  const existing = state.notes[topicId] ?? {
    answers: {},
    checked: {},
    updatedAt: new Date().toISOString(),
  };
  const nextAnswers = { ...existing.answers };
  const nextChecked = { ...existing.checked };
  if (patch.questionId !== undefined) {
    if (patch.answer !== undefined) nextAnswers[patch.questionId] = patch.answer;
    if (patch.checked !== undefined) nextChecked[patch.questionId] = patch.checked;
  }
  return {
    ...state,
    notes: {
      ...state.notes,
      [topicId]: {
        answers: nextAnswers,
        checked: nextChecked,
        updatedAt: new Date().toISOString(),
      },
    },
    updatedAt: new Date().toISOString(),
  };
}
