import {
  AiProviderSettings,
  BlindSpotRecord,
  CarlStory,
  FontPreset,
  MockAttemptRecord,
  Question,
  QuestionSubmissionRecord,
  Sm2ReviewItem,
  StudyConfidenceTag,
  StudyNote,
  ThemeCollection,
  ThemeId,
  ThemeSchedulerConfig,
  TrackId,
  UserProgressState,
} from '../types/platform';

const PROGRESS_KEY = 'dataforge_progress_v1';
const THEME_KEY = 'dataforge_theme_v1';
const THEME_SCHEDULER_KEY = 'dataforge_theme_scheduler_v1';
const FONT_PRESET_KEY = 'dataforge_font_preset_v1';
const PROVIDER_KEY = 'dataforge_ai_provider_v1';

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export const DEFAULT_CARL_STORIES: CarlStory[] = [
  {
    id: 'carl-banking-flume',
    title: '10+ TB Banking Flume-to-Cloud Ingestion Migration',
    projectTag: 'Banking Migration (10+ TB)',
    context: 'Legacy on-prem Apache Flume agents were dropping bursts and violating 6 AM regulatory batch SLAs across 10+ TB daily banking transactions.',
    action: 'Proposed dual-write shadow validation, partitioned Pub/Sub -> Dataflow streaming ingestion with schema contracts, and automated reconciliation audits before decommissioning Flume.',
    result: 'Zero data loss cutover across 10+ TB/day, reduced end-to-end latency by 78%, and eliminated recurring P1 paging.',
    reflection: 'Should have negotiated replayable dead-letter bucket retention limits with InfoSec 3 weeks earlier instead of during UAT.',
    updatedAt: '2026-01-15T10:00:00.000Z',
  },
  {
    id: 'carl-retail-geospatial',
    title: '2M–10M Daily Retail Streaming & Geospatial Catchment Engine',
    projectTag: 'Retail Streaming & Geo (2M-10M)',
    context: 'Peak festival traffic pushed mobile telemetry to 10M events/day, causing severe hot-key skew in metro store catchments.',
    action: 'Implemented H3/S2 spatial cell salting paired with event-time watermarks and idempotent MERGE sinks to eliminate straggler tasks.',
    result: 'Maintained <4s p99 catchment SLA under 5x festival load while cutting streaming worker compute cost by 34%.',
    reflection: 'Would standardize synthetic skew load generators in CI earlier so hot-zone regressions fail pre-prod.',
    updatedAt: '2026-02-10T10:00:00.000Z',
  },
  {
    id: 'carl-healthcare-opt',
    title: '5+ TB Healthcare Pipeline Cost & Latency Rescue',
    projectTag: 'Healthcare Pipeline (5+ TB)',
    context: 'Clinical analytics queries scanning 5+ TB claims tables took 3.2 hours nightly due to non-sargable partition filters and wide unclustered joins.',
    action: 'Redesigned table layout with ingestion-date partitioning + 4-column clustering, enforced dbt incremental insert_overwrite, and added DPDP/HIPAA column masking.',
    result: 'Cut nightly runtime from 3.2h to 14 minutes and lowered monthly warehouse scan spend by 61%.',
    reflection: 'I focused initially on SQL rewrites; partnering with BI dashboard owners first would have eliminated 40% of unused legacy joins immediately.',
    updatedAt: '2026-03-05T10:00:00.000Z',
  },
  {
    id: 'carl-sql-pyodide-platform',
    title: 'In-Browser SQL AST & Pyodide Evaluation Sandbox',
    projectTag: 'In-Browser SQL/Pyodide Platform',
    context: 'Interview prep candidates needed instant deterministic validation of SQL windowing and Python algorithms without slow remote container spin-ups.',
    action: 'Architected client-side WASM execution via sql.js + AST assertions and Pyodide isolation with graceful fallback sandboxing.',
    result: 'Sub-25ms local feedback loop with zero server compute overhead per test execution.',
    reflection: 'Adding strict Google Doc plain-text mode earlier helps users avoid leaning too heavily on fast autocomplete.',
    updatedAt: '2026-03-20T10:00:00.000Z',
  },
];

export function getDefaultTargetInterviewDate(): string {
  return addDaysIso(30);
}

const BLIND_SPOT_RULES: Array<{ tag: string; keywords: string[] }> = [
  { tag: 'Null handling', keywords: ['null', 'coalesce', 'nullif', 'missing', 'zero', 'divide', 'division'] },
  { tag: 'Window frame bounds', keywords: ['window', 'rows between', 'range between', 'lag', 'lead', 'qualify', 'row_number', 'dense_rank', 'session', 'running'] },
  { tag: 'Skew salting', keywords: ['skew', 'salt', 'hot key', 'broadcast', 'shuffle', 'oom', 'spill', 'repartition', 'straggler'] },
  { tag: 'Late-arriving watermarks', keywords: ['watermark', 'late', 'out-of-order', 'dlq', 'dead-letter', 'allowed_lateness', 'pubsub', 'kafka', 'streaming'] },
  { tag: 'SCD2 & grain boundaries', keywords: ['scd', 'bi-temporal', 'grain', 'fan-out', 'surrogate', 'dimension', 'star schema'] },
  { tag: 'Idempotent MERGE & dedup', keywords: ['merge', 'upsert', 'dedup', 'idempoten', 'backfill', 'insert_overwrite', 'duplicate'] },
  { tag: 'Partition pruning & clustering', keywords: ['partition', 'cluster', 'sargable', 'prun', 'materialized view', 'bi engine', 'slot'] },
  { tag: 'Geospatial H3/S2 tiling', keywords: ['h3', 's2', 'geospatial', 'imagery', 'tile', 'raster', 'polygon', 'catchment'] },
  { tag: 'Dual-write & shadow cutover', keywords: ['flume', 'hadoop', 'migration', 'dual-write', 'shadow', 'rollback', 'cutover'] },
];

export function extractBlindSpotTags(sources: Array<string | undefined>): string[] {
  const combined = sources.filter(Boolean).join(' ').toLowerCase();
  const matched: string[] = [];
  for (const rule of BLIND_SPOT_RULES) {
    if (rule.keywords.some((kw) => combined.includes(kw))) {
      matched.push(rule.tag);
    }
  }
  if (matched.length === 0) {
    matched.push('Edge-case bounds');
  }
  return matched.slice(0, 2);
}

function incrementBlindSpots(
  existing: Record<string, BlindSpotRecord> | undefined,
  tags: string[],
  sampleTitle?: string,
  trackId?: TrackId
): Record<string, BlindSpotRecord> {
  const next = { ...(existing || {}) };
  const nowIso = new Date().toISOString();
  for (const tag of tags) {
    const cur = next[tag];
    next[tag] = {
      tag,
      count: (cur?.count || 0) + 1,
      lastSeenAt: nowIso,
      sampleTitle: sampleTitle || cur?.sampleTitle,
      trackId: trackId || cur?.trackId,
    };
  }
  return next;
}

function getDefaultProgress(): UserProgressState {
  return {
    solvedQuestionIds: [],
    attemptedQuestionIds: [],
    firstTryPassIds: [],
    firstTryFailIds: [],
    totalSubmissions: 0,
    passedSubmissions: 0,
    activityDates: {},
    streakDays: 0,
    longestStreakDays: 0,
    dailyTarget: 5,
    targetInterviewDate: getDefaultTargetInterviewDate(),
    blindSpotCounts: {},
    mockHistory: [],
    savedNotes: [],
    codeDrafts: {},
    submissionHistory: {},
    discussionNotes: {},
    sm2Queue: {},
    carlStories: DEFAULT_CARL_STORIES,
    generatedDsaQuestions: [],
    readQuestBriefingIds: [],
    mcqAnswers: {},
    readMcqBriefingSetIds: [],
    readTrackGuideIds: [],
    readProblemGuideIds: [],
    questionConfidence: {},
  };
}

export function loadProgress(): UserProgressState {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return getDefaultProgress();
    const parsed = JSON.parse(raw) as Partial<UserProgressState>;
    return {
      ...getDefaultProgress(),
      ...parsed,
      targetInterviewDate: parsed.targetInterviewDate || getDefaultTargetInterviewDate(),
      blindSpotCounts: parsed.blindSpotCounts || {},
      carlStories:
        parsed.carlStories && parsed.carlStories.length > 0
          ? parsed.carlStories
          : DEFAULT_CARL_STORIES,
      generatedDsaQuestions: Array.isArray(parsed.generatedDsaQuestions)
        ? parsed.generatedDsaQuestions
        : [],
      readQuestBriefingIds: Array.isArray(parsed.readQuestBriefingIds)
        ? parsed.readQuestBriefingIds
        : [],
      mcqAnswers:
        parsed.mcqAnswers && typeof parsed.mcqAnswers === 'object' ? parsed.mcqAnswers : {},
      readMcqBriefingSetIds: Array.isArray(parsed.readMcqBriefingSetIds)
        ? parsed.readMcqBriefingSetIds
        : [],
      readTrackGuideIds: Array.isArray(parsed.readTrackGuideIds)
        ? parsed.readTrackGuideIds
        : [],
      readProblemGuideIds: Array.isArray(parsed.readProblemGuideIds)
        ? parsed.readProblemGuideIds
        : [],
      questionConfidence:
        parsed.questionConfidence && typeof parsed.questionConfidence === 'object'
          ? parsed.questionConfidence
          : {},
    };
  } catch {
    return getDefaultProgress();
  }
}

export function saveProgress(state: UserProgressState): void {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function computeStreak(activityDates: Record<string, number>): number {
  const today = new Date();
  let streak = 0;
  for (let i = 0; i < 365; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    if ((activityDates[key] || 0) > 0) {
      streak++;
    } else if (i === 0) {
      continue;
    } else {
      break;
    }
  }
  return streak;
}

export function recordQuestionSubmission(
  prev: UserProgressState,
  questionId: string,
  passed: boolean,
  meta?: {
    title?: string;
    trackId?: TrackId;
    concept?: string;
    tags?: string[];
    dsaPattern?: string;
    failedHints?: string[];
    runtimeMs?: number;
    language?: string;
    codeSnapshot?: string;
  }
): UserProgressState {
  const today = getTodayIso();
  const solvedSet = new Set(prev.solvedQuestionIds);
  const attemptedSet = new Set(prev.attemptedQuestionIds);
  const firstTryPassSet = new Set(prev.firstTryPassIds || []);
  const firstTryFailSet = new Set(prev.firstTryFailIds || []);

  const isFirstAttempt = !attemptedSet.has(questionId);
  attemptedSet.add(questionId);
  if (isFirstAttempt) {
    if (passed) firstTryPassSet.add(questionId);
    else firstTryFailSet.add(questionId);
  }
  if (passed) {
    solvedSet.add(questionId);
  }

  const activityDates = {
    ...prev.activityDates,
    [today]: (prev.activityDates[today] || 0) + 1,
  };
  const streak = computeStreak(activityDates);
  const longest = Math.max(prev.longestStreakDays || 0, streak);

  // Auto-track recurring blind spots on failed test assertions
  let nextBlindSpots = prev.blindSpotCounts || {};
  if (!passed) {
    const detected = extractBlindSpotTags([
      ...(meta?.failedHints || []),
      meta?.concept,
      meta?.dsaPattern,
      ...(meta?.tags || []),
      meta?.title,
    ]);
    nextBlindSpots = incrementBlindSpots(
      nextBlindSpots,
      detected,
      meta?.title,
      meta?.trackId
    );
  }

  // SM-2 Spaced Repetition Update
  const nextSm2 = { ...(prev.sm2Queue || {}) };
  if (!passed) {
    const existing = nextSm2[questionId];
    const nextInterval: 1 | 3 | 7 = existing ? (existing.intervalDays === 1 ? 1 : 1) : 1;
    nextSm2[questionId] = {
      itemId: questionId,
      itemType: 'question',
      title: meta?.title || questionId,
      trackId: meta?.trackId,
      intervalDays: nextInterval,
      nextReviewDate: addDaysIso(nextInterval),
      reason: isFirstAttempt ? 'Failed first try' : 'Needs reinforcement',
      lastResult: 'Failed assertion',
    };
  } else if (nextSm2[questionId]) {
    const cur = nextSm2[questionId].intervalDays;
    if (cur === 1) {
      nextSm2[questionId] = {
        ...nextSm2[questionId],
        intervalDays: 3,
        nextReviewDate: addDaysIso(3),
        lastResult: 'Passed review (3-day step)',
      };
    } else if (cur === 3) {
      nextSm2[questionId] = {
        ...nextSm2[questionId],
        intervalDays: 7,
        nextReviewDate: addDaysIso(7),
        lastResult: 'Passed review (7-day step)',
      };
    } else {
      delete nextSm2[questionId];
    }
  }

  const prevSubs = prev.submissionHistory?.[questionId] || [];
  const newSub: QuestionSubmissionRecord = {
    id: `sub-${Date.now()}`,
    questionId,
    passed,
    runtimeMs: meta?.runtimeMs ?? 12,
    language: meta?.language ?? 'sql',
    codeSnapshot: meta?.codeSnapshot ?? '',
    timestamp: new Date().toISOString(),
  };

  const next: UserProgressState = {
    ...prev,
    solvedQuestionIds: Array.from(solvedSet),
    attemptedQuestionIds: Array.from(attemptedSet),
    firstTryPassIds: Array.from(firstTryPassSet),
    firstTryFailIds: Array.from(firstTryFailSet),
    totalSubmissions: prev.totalSubmissions + 1,
    passedSubmissions: prev.passedSubmissions + (passed ? 1 : 0),
    activityDates,
    streakDays: streak,
    longestStreakDays: longest,
    blindSpotCounts: nextBlindSpots,
    sm2Queue: nextSm2,
    submissionHistory: {
      ...(prev.submissionHistory || {}),
      [questionId]: [newSub, ...prevSubs].slice(0, 12),
    },
  };
  saveProgress(next);
  return next;
}

export function recordMockAttempt(
  prev: UserProgressState,
  attempt: MockAttemptRecord
): UserProgressState {
  const today = getTodayIso();
  const activityDates = {
    ...prev.activityDates,
    [today]: (prev.activityDates[today] || 0) + 1,
  };
  const streak = computeStreak(activityDates);
  const longest = Math.max(prev.longestStreakDays || 0, streak);

  const nextSm2: Record<string, Sm2ReviewItem> = { ...(prev.sm2Queue || {}) };
  if (attempt.verdict === 'Lean Hire' || attempt.verdict === 'No Hire') {
    nextSm2[attempt.mockId] = {
      itemId: attempt.mockId,
      itemType: 'mock',
      title: `Mock #${String(attempt.mockNumber).padStart(2, '0')} · ${attempt.title}`,
      intervalDays: 1,
      nextReviewDate: addDaysIso(1),
      reason: `Rated ${attempt.verdict}`,
      lastResult: `${attempt.score}/100 (${attempt.verdict})`,
    };
  } else if (nextSm2[attempt.mockId]) {
    const cur = nextSm2[attempt.mockId].intervalDays;
    if (cur === 1) {
      nextSm2[attempt.mockId] = {
        ...nextSm2[attempt.mockId],
        intervalDays: 3,
        nextReviewDate: addDaysIso(3),
        lastResult: `${attempt.score}/100 (${attempt.verdict})`,
      };
    } else if (cur === 3) {
      nextSm2[attempt.mockId] = {
        ...nextSm2[attempt.mockId],
        intervalDays: 7,
        nextReviewDate: addDaysIso(7),
        lastResult: `${attempt.score}/100 (${attempt.verdict})`,
      };
    } else {
      delete nextSm2[attempt.mockId];
    }
  }

  // Auto-track recurring blind spots on Lean Hire / No Hire verdicts
  let nextBlindSpots = prev.blindSpotCounts || {};
  if (attempt.verdict === 'Lean Hire' || attempt.verdict === 'No Hire') {
    const detected = extractBlindSpotTags([
      ...(attempt.growthAreas || []),
      attempt.summary,
      attempt.title,
      attempt.roundType,
    ]);
    nextBlindSpots = incrementBlindSpots(
      nextBlindSpots,
      detected,
      `Mock #${String(attempt.mockNumber).padStart(2, '0')} · ${attempt.title}`
    );
  }

  const next: UserProgressState = {
    ...prev,
    mockHistory: [attempt, ...prev.mockHistory],
    activityDates,
    streakDays: streak,
    longestStreakDays: longest,
    blindSpotCounts: nextBlindSpots,
    sm2Queue: nextSm2,
  };
  saveProgress(next);
  return next;
}

export function updateTargetInterviewDate(
  prev: UserProgressState,
  targetInterviewDate: string
): UserProgressState {
  const next: UserProgressState = {
    ...prev,
    targetInterviewDate,
  };
  saveProgress(next);
  return next;
}

export function clearBlindSpots(prev: UserProgressState): UserProgressState {
  const next: UserProgressState = {
    ...prev,
    blindSpotCounts: {},
  };
  saveProgress(next);
  return next;
}

export function addDiscussionComment(
  prev: UserProgressState,
  questionId: string,
  text: string
): UserProgressState {
  const existing = prev.discussionNotes?.[questionId] || [];
  const next: UserProgressState = {
    ...prev,
    discussionNotes: {
      ...(prev.discussionNotes || {}),
      [questionId]: [
        {
          id: `disc-${Date.now()}`,
          author: 'You (Candidate)',
          text,
          createdAt: new Date().toISOString(),
        },
        ...existing,
      ],
    },
  };
  saveProgress(next);
  return next;
}

export function addStudyNote(prev: UserProgressState, note: StudyNote): UserProgressState {
  const next: UserProgressState = {
    ...prev,
    savedNotes: [note, ...prev.savedNotes],
  };
  saveProgress(next);
  return next;
}

export function deleteStudyNote(prev: UserProgressState, noteId: string): UserProgressState {
  const next: UserProgressState = {
    ...prev,
    savedNotes: prev.savedNotes.filter((n) => n.id !== noteId),
  };
  saveProgress(next);
  return next;
}

export function saveCarlStory(prev: UserProgressState, story: CarlStory): UserProgressState {
  const current = prev.carlStories || DEFAULT_CARL_STORIES;
  const exists = current.some((s) => s.id === story.id);
  const updated = exists
    ? current.map((s) => (s.id === story.id ? story : s))
    : [story, ...current];
  const next: UserProgressState = {
    ...prev,
    carlStories: updated,
  };
  saveProgress(next);
  return next;
}

export function deleteCarlStory(prev: UserProgressState, storyId: string): UserProgressState {
  const current = prev.carlStories || DEFAULT_CARL_STORIES;
  const next: UserProgressState = {
    ...prev,
    carlStories: current.filter((s) => s.id !== storyId),
  };
  saveProgress(next);
  return next;
}

export function addGeneratedDsaQuestion(
  prev: UserProgressState,
  question: Question
): UserProgressState {
  const existing = prev.generatedDsaQuestions || [];
  const next: UserProgressState = {
    ...prev,
    generatedDsaQuestions: [question, ...existing],
  };
  saveProgress(next);
  return next;
}

export function markQuestBriefingRead(
  prev: UserProgressState,
  levelId: string,
  read = true
): UserProgressState {
  const current = new Set(prev.readQuestBriefingIds || []);
  if (read) {
    current.add(levelId);
  } else {
    current.delete(levelId);
  }
  const next: UserProgressState = {
    ...prev,
    readQuestBriefingIds: Array.from(current),
  };
  saveProgress(next);
  return next;
}

export function markTrackGuideRead(
  prev: UserProgressState,
  trackId: string,
  read = true
): UserProgressState {
  const current = new Set(prev.readTrackGuideIds || []);
  if (read) {
    current.add(trackId);
  } else {
    current.delete(trackId);
  }
  const next: UserProgressState = {
    ...prev,
    readTrackGuideIds: Array.from(current),
  };
  saveProgress(next);
  return next;
}

export function markProblemGuideRead(
  prev: UserProgressState,
  questionId: string,
  read = true
): UserProgressState {
  const current = new Set(prev.readProblemGuideIds || []);
  if (read) {
    current.add(questionId);
  } else {
    current.delete(questionId);
  }
  const next: UserProgressState = {
    ...prev,
    readProblemGuideIds: Array.from(current),
  };
  saveProgress(next);
  return next;
}

export function setQuestionConfidence(
  prev: UserProgressState,
  questionId: string,
  tag: StudyConfidenceTag | null
): UserProgressState {
  const current = { ...(prev.questionConfidence || {}) };
  if (tag === null || current[questionId] === tag) {
    delete current[questionId];
  } else {
    current[questionId] = tag;
  }
  const next: UserProgressState = {
    ...prev,
    questionConfidence: current,
  };
  saveProgress(next);
  return next;
}

export function recordMcqAnswer(
  prev: UserProgressState,
  questionId: string,
  selectedIndex: number,
  correct: boolean
): UserProgressState {
  const today = getTodayIso();
  const isFirstAnswer = !(prev.mcqAnswers && questionId in prev.mcqAnswers);
  const activityDates = isFirstAnswer
    ? {
        ...prev.activityDates,
        [today]: (prev.activityDates[today] || 0) + 1,
      }
    : prev.activityDates;
  const streak = computeStreak(activityDates);
  const longest = Math.max(prev.longestStreakDays || 0, streak);

  const next: UserProgressState = {
    ...prev,
    mcqAnswers: {
      ...(prev.mcqAnswers || {}),
      [questionId]: { selectedIndex, correct },
    },
    activityDates,
    streakDays: streak,
    longestStreakDays: longest,
  };
  saveProgress(next);
  return next;
}

export function resetMcqSetProgress(
  prev: UserProgressState,
  questionIds: string[]
): UserProgressState {
  const nextAnswers = { ...(prev.mcqAnswers || {}) };
  for (const id of questionIds) {
    delete nextAnswers[id];
  }
  const next: UserProgressState = {
    ...prev,
    mcqAnswers: nextAnswers,
  };
  saveProgress(next);
  return next;
}

export function markMcqBriefingRead(
  prev: UserProgressState,
  setId: string,
  read = true
): UserProgressState {
  const current = new Set(prev.readMcqBriefingSetIds || []);
  if (read) {
    current.add(setId);
  } else {
    current.delete(setId);
  }
  const next: UserProgressState = {
    ...prev,
    readMcqBriefingSetIds: Array.from(current),
  };
  saveProgress(next);
  return next;
}

export interface ThemeOptionMeta {
  id: ThemeId;
  name: string;
  collection: ThemeCollection;
  collectionLabel: string;
  tag: string;
  isDark: boolean;
  frame: string;
  surface: string;
  card: string;
  secondary: string;
  border: string;
  text: string;
  accent: string;
  secondaryAccent: string;
  canvas: string;
  palette: [string, string, string, string, string];
}

export const DEFAULT_THEME_ID: ThemeId = 'coquette-aesthetic';

export const THEME_OPTIONS: ThemeOptionMeta[] = [
  // 🌸 Soft Mode
  {
    id: 'coquette-aesthetic',
    name: 'Coquette Aesthetic 🎀',
    collection: 'soft',
    collectionLabel: '🌸 Soft Mode',
    tag: 'Default · Pastel Blush & Satin Rose',
    isDark: false,
    frame: '#F8C8DC',
    surface: '#FFF9FB',
    card: '#FFFFFF',
    secondary: '#FFF0F5',
    border: '#F2D7E3',
    text: '#2D1822',
    accent: '#D8799D',
    secondaryAccent: '#F4AFC5',
    canvas: '#FFF9FB',
    palette: ['#F8C8DC', '#F4AFC5', '#D8799D', '#FFFFFF', '#FFF0F5'],
  },
  {
    id: 'lavender-dream',
    name: 'Lavender Dream 💜',
    collection: 'soft',
    collectionLabel: '🌸 Soft Mode',
    tag: 'Periwinkle Mist & Soft Violet',
    isDark: false,
    frame: '#B9A7E8',
    surface: '#FCFBFF',
    card: '#FFFFFF',
    secondary: '#F6F3FC',
    border: '#E5DDF5',
    text: '#211A38',
    accent: '#8170B5',
    secondaryAccent: '#D8C9F0',
    canvas: '#FCFBFF',
    palette: ['#B9A7E8', '#D8C9F0', '#8170B5', '#FFFFFF', '#F6F3FC'],
  },
  {
    id: 'clean-girl',
    name: 'Clean Girl 🤍',
    collection: 'soft',
    collectionLabel: '🌸 Soft Mode',
    tag: 'Warm Linen & Minimalist Taupe',
    isDark: false,
    frame: '#F8F5EF',
    surface: '#FFFFFF',
    card: '#FFFFFF',
    secondary: '#FCFBF8',
    border: '#EAE3D7',
    text: '#1F1B17',
    accent: '#A99A8A',
    secondaryAccent: '#E8DED0',
    canvas: '#FFFFFF',
    palette: ['#F8F5EF', '#E8DED0', '#A99A8A', '#FFFFFF', '#FCFBF8'],
  },

  // 🖤 Dark Mode
  {
    id: 'dark-cherry',
    name: 'Dark Cherry 🍒',
    collection: 'dark',
    collectionLabel: '🖤 Dark Mode',
    tag: 'Velvet Burgundy & Rose Quartz',
    isDark: true,
    frame: '#4A001F',
    surface: '#14050D',
    card: '#190811',
    secondary: '#260D1A',
    border: '#3D1729',
    text: '#FFF1E8',
    accent: '#8F1238',
    secondaryAccent: '#E9A5B5',
    canvas: '#14050D',
    palette: ['#4A001F', '#8F1238', '#190811', '#E9A5B5', '#FFF1E8'],
  },
  {
    id: 'midnight-luxury',
    name: 'Midnight Luxury 🖤',
    collection: 'dark',
    collectionLabel: '🖤 Dark Mode',
    tag: 'Obsidian Noir & Champagne Gold',
    isDark: true,
    frame: '#090909',
    surface: '#0E0E0E',
    card: '#121212',
    secondary: '#191919',
    border: '#282520',
    text: '#F5F5F5',
    accent: '#C5A46D',
    secondaryAccent: '#E5CFA0',
    canvas: '#0E0E0E',
    palette: ['#090909', '#191919', '#C5A46D', '#121212', '#F5F5F5'],
  },
  {
    id: 'cyber-neon',
    name: 'Cyber Neon 💿',
    collection: 'dark',
    collectionLabel: '🖤 Dark Mode',
    tag: 'Electric Violet & Hyper Cyan',
    isDark: true,
    frame: '#080810',
    surface: '#0D0D18',
    card: '#11111E',
    secondary: '#18182B',
    border: '#252542',
    text: '#F0F4FF',
    accent: '#8B5CF6',
    secondaryAccent: '#00D9FF',
    canvas: '#0D0D18',
    palette: ['#080810', '#8B5CF6', '#00D9FF', '#11111E', '#F0F4FF'],
  },
  {
    id: 'chocolate-cream',
    name: 'Chocolate & Cream 🍫',
    collection: 'dark',
    collectionLabel: '🖤 Dark Mode',
    tag: 'Espresso Frame & Warm Cream Cards',
    isDark: false,
    frame: '#35221B',
    surface: '#FBF4EA',
    card: '#F5EBDD',
    secondary: '#EDE0CE',
    border: '#DFCEBA',
    text: '#2A1A14',
    accent: '#96715D',
    secondaryAccent: '#593A2E',
    canvas: '#FBF4EA',
    palette: ['#35221B', '#593A2E', '#96715D', '#F5EBDD', '#2A1A14'],
  },

  // ⚡ Energy Mode
  {
    id: 'retro-sporty',
    name: 'Retro Sporty ⚡',
    collection: 'energy',
    collectionLabel: '⚡ Energy Mode',
    tag: 'Varsity Tangerine & Cobalt Ink',
    isDark: false,
    frame: '#F47B35',
    surface: '#FFFDF9',
    card: '#FFFFFF',
    secondary: '#FFF0D5',
    border: '#F2DEC0',
    text: '#1C2541',
    accent: '#2455D6',
    secondaryAccent: '#F47B35',
    canvas: '#FFFDF9',
    palette: ['#F47B35', '#2455D6', '#FFF0D5', '#FFFFFF', '#1C2541'],
  },
  {
    id: 'sporty-minimalist',
    name: 'Sporty Minimalist 🏃‍♀️',
    collection: 'energy',
    collectionLabel: '⚡ Energy Mode',
    tag: 'Carbon Track & Volt Lime',
    isDark: false,
    frame: '#111111',
    surface: '#FAFAFA',
    card: '#FFFFFF',
    secondary: '#F4F4F5',
    border: '#E4E4E7',
    text: '#111111',
    accent: '#C5F542',
    secondaryAccent: '#111111',
    canvas: '#FAFAFA',
    palette: ['#111111', '#FFFFFF', '#C5F542', '#F4F4F5', '#111111'],
  },
  {
    id: 'sunset-energy',
    name: 'Sunset Energy 🌅',
    collection: 'energy',
    collectionLabel: '⚡ Energy Mode',
    tag: 'Peach Horizon & Tangerine Coral',
    isDark: false,
    frame: '#FFC6A5',
    surface: '#FFFCFA',
    card: '#FFFFFF',
    secondary: '#FFF6F0',
    border: '#F7DEC9',
    text: '#2B1710',
    accent: '#F26B38',
    secondaryAccent: '#FF8066',
    canvas: '#FFFCFA',
    palette: ['#FFC6A5', '#FF8066', '#F26B38', '#FFFFFF', '#FFF6F0'],
  },
  {
    id: 'ocean-blue',
    name: 'Ocean Blue 🌊',
    collection: 'energy',
    collectionLabel: '⚡ Energy Mode',
    tag: 'Deep Atlantic Frame & Crisp Seafoam',
    isDark: false,
    frame: '#142B4A',
    surface: '#F9FCFE',
    card: '#FFFFFF',
    secondary: '#F4FAFC',
    border: '#D8EAF2',
    text: '#0F223D',
    accent: '#2878A5',
    secondaryAccent: '#56A8D4',
    canvas: '#F9FCFE',
    palette: ['#142B4A', '#2878A5', '#F4FAFC', '#FFFFFF', '#0F223D'],
  },
  {
    id: 'matcha-girl',
    name: 'Matcha Girl 🍵',
    collection: 'energy',
    collectionLabel: '⚡ Energy Mode',
    tag: 'Botanical Sage & Ceremonial Matcha',
    isDark: false,
    frame: '#A3B18A',
    surface: '#FCFBF7',
    card: '#FFFFFF',
    secondary: '#F6F5EA',
    border: '#DDE3D5',
    text: '#1B2920',
    accent: '#344E41',
    secondaryAccent: '#CAD2C5',
    canvas: '#FCFBF7',
    palette: ['#A3B18A', '#CAD2C5', '#344E41', '#F6F5EA', '#FFFFFF'],
  },
];

export const DEFAULT_THEME_SCHEDULER: ThemeSchedulerConfig = {
  enabled: false,
  morningTheme: 'coquette-aesthetic',
  afternoonTheme: 'matcha-girl',
  eveningTheme: 'dark-cherry',
};

export function getTimeBucketForHour(hour: number): 'morning' | 'afternoon' | 'evening' {
  if (hour >= 6 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 18) return 'afternoon';
  return 'evening';
}

export function getScheduledThemeForHour(
  hour: number,
  config: ThemeSchedulerConfig
): ThemeId {
  const bucket = getTimeBucketForHour(hour);
  if (bucket === 'morning') return config.morningTheme;
  if (bucket === 'afternoon') return config.afternoonTheme;
  return config.eveningTheme;
}

export function loadThemeScheduler(): ThemeSchedulerConfig {
  try {
    const raw = localStorage.getItem(THEME_SCHEDULER_KEY);
    if (!raw) return DEFAULT_THEME_SCHEDULER;
    const parsed = JSON.parse(raw) as Partial<ThemeSchedulerConfig>;
    const valid = (id: unknown, fallback: ThemeId): ThemeId =>
      THEME_OPTIONS.some((t) => t.id === id) ? (id as ThemeId) : fallback;
    return {
      enabled: Boolean(parsed.enabled),
      morningTheme: valid(parsed.morningTheme, DEFAULT_THEME_SCHEDULER.morningTheme),
      afternoonTheme: valid(parsed.afternoonTheme, DEFAULT_THEME_SCHEDULER.afternoonTheme),
      eveningTheme: valid(parsed.eveningTheme, DEFAULT_THEME_SCHEDULER.eveningTheme),
    };
  } catch {
    return DEFAULT_THEME_SCHEDULER;
  }
}

export function saveThemeScheduler(config: ThemeSchedulerConfig): void {
  try {
    localStorage.setItem(THEME_SCHEDULER_KEY, JSON.stringify(config));
  } catch {
    // ignore
  }
}

export function loadTheme(): ThemeId {
  try {
    const val = localStorage.getItem(THEME_KEY);
    if (THEME_OPTIONS.some((t) => t.id === val)) return val as ThemeId;
    return DEFAULT_THEME_ID;
  } catch {
    return DEFAULT_THEME_ID;
  }
}

export function saveTheme(theme: ThemeId): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore
  }
}

export interface FontPresetMeta {
  id: FontPreset;
  order: number;
  label: string;
  desc: string;
  headingFont: string;
  bodyFont: string;
  monoFont: string;
  sampleHeadline: string;
  sampleCode: string;
}

export const FONT_PRESETS: FontPresetMeta[] = [
  {
    id: 'modern',
    order: 1,
    label: 'Modern Tech',
    desc: 'Space Grotesk + Inter + JetBrains Mono',
    headingFont: "'Space Grotesk', sans-serif",
    bodyFont: "'Inter', sans-serif",
    monoFont: "'JetBrains Mono', monospace",
    sampleHeadline: 'Pipeline Watermark SLA',
    sampleCode: 'OVER (PARTITION BY user_id)',
  },
  {
    id: 'editorial',
    order: 2,
    label: 'Editorial Minimal',
    desc: 'Outfit + Plus Jakarta Sans + Fira Code',
    headingFont: "'Outfit', sans-serif",
    bodyFont: "'Plus Jakarta Sans', sans-serif",
    monoFont: "'Fira Code', monospace",
    sampleHeadline: 'Lakehouse Star Schema',
    sampleCode: 'SELECT row_num != 1 => MERGE',
  },
  {
    id: 'classic',
    order: 3,
    label: 'Classic Clean',
    desc: 'Inter + Inter + JetBrains Mono',
    headingFont: "'Inter', sans-serif",
    bodyFont: "'Inter', sans-serif",
    monoFont: "'JetBrains Mono', monospace",
    sampleHeadline: 'Staff Data Architecture',
    sampleCode: 'QUALIFY ROW_NUMBER() = 1',
  },
  {
    id: 'geometric-pro',
    order: 4,
    label: 'Geometric Pro',
    desc: 'Manrope + DM Sans + Source Code Pro',
    headingFont: "'Manrope', sans-serif",
    bodyFont: "'DM Sans', sans-serif",
    monoFont: "'Source Code Pro', monospace",
    sampleHeadline: 'Incremental Backfill DAG',
    sampleCode: 'WHERE dt >= CURRENT_DATE - 7',
  },
  {
    id: 'swiss-grid',
    order: 5,
    label: 'Swiss Grid',
    desc: 'Work Sans + IBM Plex Sans + IBM Plex Mono',
    headingFont: "'Work Sans', sans-serif",
    bodyFont: "'IBM Plex Sans', sans-serif",
    monoFont: "'IBM Plex Mono', monospace",
    sampleHeadline: 'Deterministic Shuffle Plan',
    sampleCode: 'df.repartition(64, "tenant")',
  },
  {
    id: 'neo-grotesque',
    order: 6,
    label: 'Neo-Grotesque',
    desc: 'Sora + Rubik + Space Mono',
    headingFont: "'Sora', sans-serif",
    bodyFont: "'Rubik', sans-serif",
    monoFont: "'Space Mono', monospace",
    sampleHeadline: 'Idempotent Kafka Sink',
    sampleCode: 'COMMIT OFFSET = 948120',
  },
  {
    id: 'sharp-tech',
    order: 7,
    label: 'Sharp Tech',
    desc: 'Syne + Inter + JetBrains Mono',
    headingFont: "'Syne', sans-serif",
    bodyFont: "'Inter', sans-serif",
    monoFont: "'JetBrains Mono', monospace",
    sampleHeadline: 'Vector RAG Indexing',
    sampleCode: 'ANN_SEARCH(embed, k=12)',
  },
  {
    id: 'humanist-crisp',
    order: 8,
    label: 'Humanist Crisp',
    desc: 'Nunito Sans + Lato + Roboto Mono',
    headingFont: "'Nunito Sans', sans-serif",
    bodyFont: "'Lato', sans-serif",
    monoFont: "'Roboto Mono', monospace",
    sampleHeadline: 'SCD Type-2 Dimension',
    sampleCode: 'valid_to = TIMESTAMP "9999"',
  },
  {
    id: 'executive-serif',
    order: 9,
    label: 'Executive Serif-Sans',
    desc: 'Playfair Display + Plus Jakarta Sans + Fira Code',
    headingFont: "'Playfair Display', serif",
    bodyFont: "'Plus Jakarta Sans', sans-serif",
    monoFont: "'Fira Code', monospace",
    sampleHeadline: 'Hiring Committee Rubric',
    sampleCode: 'SLA_P99 <= 250ms && ZERO_LOSS',
  },
  {
    id: 'compact-terminal',
    order: 10,
    label: 'Compact Terminal',
    desc: 'Chakra Petch + IBM Plex Sans + Share Tech Mono',
    headingFont: "'Chakra Petch', sans-serif",
    bodyFont: "'IBM Plex Sans', sans-serif",
    monoFont: "'Share Tech Mono', monospace",
    sampleHeadline: 'Telemetry Ingestion Bus',
    sampleCode: 'WATERMARK_DELAY = 15s;',
  },
  {
    id: 'nordic-clean',
    order: 11,
    label: 'Nordic Clean',
    desc: 'Lexend + Albert Sans + JetBrains Mono',
    headingFont: "'Lexend', sans-serif",
    bodyFont: "'Albert Sans', sans-serif",
    monoFont: "'JetBrains Mono', monospace",
    sampleHeadline: 'H3 Spatial Catchment',
    sampleCode: 'h3.latlng_to_cell(lat, lon, 8)',
  },
  {
    id: 'high-contrast',
    order: 12,
    label: 'High-Contrast Modern',
    desc: 'Montserrat + Open Sans + Inconsolata',
    headingFont: "'Montserrat', sans-serif",
    bodyFont: "'Open Sans', sans-serif",
    monoFont: "'Inconsolata', monospace",
    sampleHeadline: 'Petabyte Scan Pruning',
    sampleCode: 'CLUSTER BY region, event_ts',
  },
  {
    id: 'mono-hacker',
    order: 13,
    label: 'Pure Monospace Hacker',
    desc: 'JetBrains Mono (All Tiers)',
    headingFont: "'JetBrains Mono', monospace",
    bodyFont: "'JetBrains Mono', monospace",
    monoFont: "'JetBrains Mono', monospace",
    sampleHeadline: 'EXPLAIN ANALYZE STAGE 01',
    sampleCode: 'SCAN orders USING idx_dt',
  },
];

export function loadFontPreset(): FontPreset {
  try {
    const val = localStorage.getItem(FONT_PRESET_KEY);
    if (FONT_PRESETS.some((p) => p.id === val)) {
      return val as FontPreset;
    }
    return 'executive-serif';
  } catch {
    return 'executive-serif';
  }
}

export function saveFontPreset(preset: FontPreset): void {
  try {
    localStorage.setItem(FONT_PRESET_KEY, preset);
  } catch {
    // ignore
  }
}

export const OPENAI_API_KEY_STORAGE = 'openai_api_key';

export function loadOpenAiApiKey(): string {
  try {
    return (localStorage.getItem(OPENAI_API_KEY_STORAGE) || '').trim();
  } catch {
    return '';
  }
}

export function saveOpenAiApiKey(key: string): void {
  try {
    const clean = key.trim();
    if (clean) {
      localStorage.setItem(OPENAI_API_KEY_STORAGE, clean);
    } else {
      localStorage.removeItem(OPENAI_API_KEY_STORAGE);
    }
  } catch {
    // ignore
  }
}

export function isValidOpenAiKey(key: string): boolean {
  const clean = key.trim();
  return clean.startsWith('sk-') && clean.length >= 12;
}

export function sanitizeProviderSettings(settings: Partial<AiProviderSettings> | null | undefined): AiProviderSettings {
  const storedOpenAiKey = loadOpenAiApiKey();
  const rawCustomKey = typeof settings?.customApiKey === 'string' ? settings.customApiKey.trim() : '';
  const customModel = typeof settings?.customModel === 'string' ? settings.customModel.trim() : '';
  const requested = settings?.provider;

  if (requested === 'openai') {
    const effectiveOpenAiKey = rawCustomKey || storedOpenAiKey;
    if (isValidOpenAiKey(effectiveOpenAiKey)) {
      return {
        provider: 'openai',
        customApiKey: effectiveOpenAiKey,
        customModel: customModel || 'gpt-4o',
      };
    }
    return {
      provider: 'gemini',
      customApiKey: '',
      customModel: 'gemini-2.5-flash',
    };
  }

  const isLegacyExternal = requested === 'anthropic' || requested === 'openrouter';
  if (isLegacyExternal && rawCustomKey.length >= 8) {
    return { provider: requested, customApiKey: rawCustomKey, customModel };
  }

  return {
    provider: 'gemini',
    customApiKey: rawCustomKey,
    customModel: customModel === 'gemini-2.5-pro' ? 'gemini-2.5-pro' : 'gemini-2.5-flash',
  };
}

export function loadProviderSettings(): AiProviderSettings {
  try {
    const raw = localStorage.getItem(PROVIDER_KEY);
    if (!raw) {
      return { provider: 'gemini', customApiKey: '', customModel: 'gemini-2.5-flash' };
    }
    const parsed = JSON.parse(raw) as Partial<AiProviderSettings>;
    if (parsed.provider === 'openai' && !parsed.customApiKey) {
      parsed.customApiKey = loadOpenAiApiKey();
    }
    return sanitizeProviderSettings(parsed);
  } catch {
    return { provider: 'gemini', customApiKey: '', customModel: 'gemini-2.5-flash' };
  }
}

export function saveProviderSettings(settings: AiProviderSettings): AiProviderSettings {
  if (settings.provider === 'openai') {
    saveOpenAiApiKey(settings.customApiKey);
  }
  const safe = sanitizeProviderSettings(settings);
  try {
    localStorage.setItem(PROVIDER_KEY, JSON.stringify(safe));
  } catch {
    // ignore
  }
  return safe;
}

export function sanitizeAiErrorMessage(raw: unknown, fallback = 'AI service is temporarily unavailable. Please retry.'): string {
  const msg = raw instanceof Error ? raw.message : typeof raw === 'string' ? raw : '';
  if (!msg.trim()) return fallback;

  const lower = msg.toLowerCase();
  if (lower.includes('openai')) {
    return msg.trim();
  }
  if (lower.includes('503') || lower.includes('unavailable') || lower.includes('overloaded') || lower.includes('high demand')) {
    return 'Google Gemini is temporarily experiencing high demand (503). Click Retry to run again.';
  }
  if (lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('rate limit') || lower.includes('quota')) {
    return 'Google Gemini rate limit reached (429). Wait a moment and click Retry.';
  }
  if (lower.includes('failed to fetch') || lower.includes('networkerror') || lower.includes('network error')) {
    return 'Unable to reach the AI server. Check your connection and click Retry.';
  }

  const jsonStart = msg.indexOf('{');
  if (jsonStart !== -1) {
    try {
      const parsed = JSON.parse(msg.slice(jsonStart)) as {
        error?: { message?: string };
        message?: string;
      };
      const inner = parsed.error?.message || parsed.message;
      if (inner && inner.trim()) return inner.trim();
    } catch {
      // strip raw JSON snippet if partial
    }
    const stripped = msg.slice(0, jsonStart).trim();
    return stripped || fallback;
  }

  return msg.trim();
}
