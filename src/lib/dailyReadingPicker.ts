import {
  MORNING_READING_TOPICS,
  MORNING_READING_TOPICS_BY_ID,
  MorningReadingPriority,
  MorningReadingTopic,
} from '../data/morningReadingTopics';
import { getKolkataDateKey } from './sectionStreaks';

export const MORNING_READING_STORAGE_KEY = 'dataforge_morning_reading_v1';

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

  return {
    readTopicIds: Array.isArray(obj.readTopicIds)
      ? Array.from(new Set(obj.readTopicIds.filter((x): x is string => typeof x === 'string')))
      : [],
    readByDate: obj.readByDate && typeof obj.readByDate === 'object' ? { ...obj.readByDate } : {},
    overridesByDate:
      obj.overridesByDate && typeof obj.overridesByDate === 'object' ? { ...obj.overridesByDate } : {},
    pickOffsetsByDate:
      obj.pickOffsetsByDate && typeof obj.pickOffsetsByDate === 'object'
        ? { ...obj.pickOffsetsByDate }
        : {},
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

export function getDeterministicDailyTopic(
  dateKey: string = getKolkataDateKey(),
  topics: MorningReadingTopic[] = MORNING_READING_TOPICS,
  offset = 0
): MorningReadingTopic {
  const pool = topics.length > 0 ? topics : MORNING_READING_TOPICS;
  const baseIdx = hashSeed(`dataforge-mr::${dateKey}`) % pool.length;
  const finalIdx = (baseIdx + (Math.abs(Math.floor(offset)) % pool.length)) % pool.length;
  return pool[finalIdx];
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
    topic: getDeterministicDailyTopic(dateKey, pool, offset),
    isOverride: offset > 0,
  };
}

export function pickAnotherMorningTopic(
  state: MorningReadingState,
  dateKey: string = getKolkataDateKey()
): { state: MorningReadingState; topic: MorningReadingTopic } {
  const pool = filterMorningReadingTopics(state.priorityFilter, state.categoryFilter);
  const effectivePool = pool.length > 0 ? pool : MORNING_READING_TOPICS;
  const currentTopic = resolveTodaysReadingTopic(state, dateKey).topic;
  let nextOffset = (state.pickOffsetsByDate[dateKey] ?? 0) + 1;

  // Prefer an unread topic when cycling, if one exists in the current filter pool
  let candidate = getDeterministicDailyTopic(dateKey, effectivePool, nextOffset);
  if (effectivePool.length > 1 && candidate.id === currentTopic.id) {
    nextOffset += 1;
    candidate = getDeterministicDailyTopic(dateKey, effectivePool, nextOffset);
  }

  const nextState: MorningReadingState = {
    ...state,
    overridesByDate: { ...state.overridesByDate, [dateKey]: candidate.id },
    pickOffsetsByDate: { ...state.pickOffsetsByDate, [dateKey]: nextOffset },
    updatedAt: new Date().toISOString(),
  };
  return { state: nextState, topic: candidate };
}

export function resetMorningReadingToDefault(
  state: MorningReadingState,
  dateKey: string = getKolkataDateKey()
): MorningReadingState {
  const nextOverrides = { ...state.overridesByDate };
  delete nextOverrides[dateKey];
  const nextOffsets = { ...state.pickOffsetsByDate };
  delete nextOffsets[dateKey];
  return {
    ...state,
    overridesByDate: nextOverrides,
    pickOffsetsByDate: nextOffsets,
    updatedAt: new Date().toISOString(),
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

  return {
    isNowRead: !alreadyRead,
    state: {
      ...state,
      readTopicIds: nextReadTopicIds,
      readByDate: nextReadByDate,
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
