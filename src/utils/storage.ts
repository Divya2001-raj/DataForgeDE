import {
  AiProviderSettings,
  BlindSpotRecord,
  CalendarActivityEntry,
  CanvasBackdropId,
  CarlStory,
  CloudStageConfigItem,
  ColorFamilyId,
  ColorMode,
  CustomCalendarEvent,
  FontPreset,
  JobApplicationRecord,
  KnowledgeBookmark,
  MistakeLogEntry,
  MockAttemptRecord,
  Question,
  QuestionStatus,
  QuestionSubmissionRecord,
  ShutdownSprintSpeakAloudCheck,
  ShutdownSprintState,
  Sm2ReviewItem,
  StudyConfidenceTag,
  StudyNote,
  ThemeCollection,
  ThemeId,
  ThemeSchedulerConfig,
  TrackId,
  UserProgressState,
} from '../types/platform';
import {
  CANVAS_BACKDROP_OPTIONS,
  CanvasBackdropOptionMeta,
  COLOR_FAMILIES,
  ColorFamilyMeta,
  DEFAULT_CANVAS_BACKDROP,
  DEFAULT_COLOR_FAMILY,
  DEFAULT_COLOR_MODE,
  DEFAULT_DARK_THEME_ID,
  DEFAULT_FONT_PRESET,
  DEFAULT_THEME_ID,
  FEATURED_CLAY_THEME_IDS,
  FONT_PRESETS,
  FontPresetMeta,
  getPaletteSlugForFamily,
  getThemeIdForFamilyAndMode,
  resolveCanvasBackdropId,
  resolveColorFamilyId,
  resolveColorMode,
  resolveEffectiveBackdropPattern,
  resolveFontPreset,
  resolveThemeId,
  splitThemeId,
  THEME_OPTIONS,
  ThemeOptionMeta,
} from '../data/themesAndFonts';
import { STUDY_PLAN_TASKS, StudyPlanTask } from '../data/studyPlan';
import {
  ALL_SHUTDOWN_SPRINT_ITEMS,
  SHUTDOWN_SPRINT_DAYS,
  TOTAL_SHUTDOWN_SPRINT_DAYS,
} from '../data/shutdownSprint';

export {
  CANVAS_BACKDROP_OPTIONS,
  COLOR_FAMILIES,
  DEFAULT_CANVAS_BACKDROP,
  DEFAULT_COLOR_FAMILY,
  DEFAULT_COLOR_MODE,
  DEFAULT_DARK_THEME_ID,
  DEFAULT_FONT_PRESET,
  DEFAULT_THEME_ID,
  FEATURED_CLAY_THEME_IDS,
  FONT_PRESETS,
  getPaletteSlugForFamily,
  getThemeIdForFamilyAndMode,
  resolveCanvasBackdropId,
  resolveColorFamilyId,
  resolveColorMode,
  resolveEffectiveBackdropPattern,
  resolveThemeId,
  splitThemeId,
  THEME_OPTIONS,
};
export type {
  CanvasBackdropOptionMeta,
  ColorFamilyMeta,
  FontPresetMeta,
  ThemeOptionMeta,
};

export const UNIFIED_HUB_KEY = 'dataforge_de_hub_v1';
export const THEME_V3_KEY = 'dataforge_de_theme_v3';
export const THEME_V2_KEY = 'dataforge_de_theme_v2';
export const CANVAS_BACKDROP_KEY = 'dataforge_de_canvas_bg_v1';
export const SPRINT_PACE_MODE_KEY = 'dataforge_de_sprint_mode_v1';
export const SHUTDOWN_SPRINT_STORAGE_KEY = 'dataforge_de_shutdown_sprint_v1';
const PROGRESS_KEY = 'dataforge_progress_v1';
const THEME_KEY = 'dataforge_theme_v1';
const THEME_SCHEDULER_KEY = 'dataforge_theme_scheduler_v1';
const FONT_PRESET_KEY = 'dataforge_font_preset_v1';
const PROVIDER_KEY = 'dataforge_ai_provider_v1';

export function loadSprintPaceMode(): 30 | 60 | 90 | null {
  try {
    const raw = localStorage.getItem(SPRINT_PACE_MODE_KEY);
    if (raw === '60') return 60;
    if (raw === '90') return 90;
    if (raw === '30') return 30;
    return null;
  } catch {
    return null;
  }
}

export function saveSprintPaceMode(horizon: 30 | 60 | 90): void {
  try {
    localStorage.setItem(SPRINT_PACE_MODE_KEY, String(horizon));
  } catch {
    // ignore storage quota errors
  }
}

interface UnifiedHubPayload {
  version: number;
  updatedAt: string;
  theme?: ThemeId;
  selectedColorFamily?: ColorFamilyId;
  colorMode?: ColorMode;
  canvasBackdrop?: CanvasBackdropId;
  fontPreset?: FontPreset;
  themeScheduler?: ThemeSchedulerConfig;
  progress?: Partial<UserProgressState>;
}

function readUnifiedHub(): UnifiedHubPayload | null {
  try {
    const raw = localStorage.getItem(UNIFIED_HUB_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UnifiedHubPayload;
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function writeUnifiedHub(patch: Partial<UnifiedHubPayload>): void {
  try {
    const existing = readUnifiedHub() || { version: 2, updatedAt: new Date().toISOString() };
    const merged: UnifiedHubPayload = {
      ...existing,
      ...patch,
      version: 2,
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(UNIFIED_HUB_KEY, JSON.stringify(merged));
  } catch {
    // ignore storage quota errors
  }
}

export function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysToIso(baseIso: string, days: number): string {
  const base = new Date(`${baseIso}T00:00:00`);
  if (Number.isNaN(base.getTime())) {
    const fallback = new Date();
    fallback.setDate(fallback.getDate() + days);
    return fallback.toISOString().slice(0, 10);
  }
  base.setDate(base.getDate() + days);
  return base.toISOString().slice(0, 10);
}

function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function appendCalendarLog(
  existingLog: Record<string, CalendarActivityEntry[]> | undefined,
  dateIso: string,
  entry: CalendarActivityEntry
): Record<string, CalendarActivityEntry[]> {
  const dayList = existingLog?.[dateIso] || [];
  // Keep latest 60 items per day and deduplicate identical refId+type updates cleanly
  const filtered = dayList.filter(
    (item) => !(item.type === entry.type && item.refId === entry.refId)
  );
  return {
    ...(existingLog || {}),
    [dateIso]: [entry, ...filtered].slice(0, 60),
  };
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
    questionStatuses: {},
    completedCareerStages: [],
    jobApplications: [
      {
        id: 'job-google-de',
        company: 'Google',
        roleTitle: 'Data Engineer (L4/L5)',
        stage: 'Technical Loop',
        location: 'Bengaluru / Hybrid',
        jdText:
          'Design scalable batch and streaming data pipelines using BigQuery, Cloud Dataflow, Pub/Sub, Apache Spark / PySpark, dbt, and Apache Airflow. Strong SQL window functions, dimensional star-schema modeling, SCD Type 2, Python ETL, and system design.',
        targetDate: getDefaultTargetInterviewDate(),
        nextStepNote: 'Complete 16-stage Data Engineer roadmap + 100 DE Role MCQs',
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'job-google-ce-ai',
        company: 'Google',
        roleTitle: 'Cloud Engineer, Data and AI',
        stage: 'Applied',
        location: 'Bengaluru / Hybrid',
        jdText:
          'Advise enterprise customers on GCP Data & AI architecture: BigQuery, Dataproc, Dataflow, Vertex AI, RAG vector search, Gemini multimodal pipelines, Terraform IaC, and governance.',
        targetDate: addDaysIso(42),
        nextStepNote: 'Practice Customer Solutioning + Vertex AI RAG System Design',
        updatedAt: new Date().toISOString(),
      },
    ],
    knowledgeBookmarks: [],
    mistakeLogs: [],
    sprintPaused: false,
    sprintStartDate: getTodayIso(),
    studyPlanHorizon: 30,
    studyPlanCompletedTaskIds: [],
    studyPlanCustomDates: {},
    calendarActivityLog: {},
    customCalendarEvents: [],
  };
}

export function loadProgress(): UserProgressState {
  try {
    const unified = readUnifiedHub();
    const raw = unified?.progress ? null : localStorage.getItem(PROGRESS_KEY);
    const parsed = unified?.progress
      ? unified.progress
      : raw
      ? (JSON.parse(raw) as Partial<UserProgressState>)
      : null;
    if (!parsed) {
      const def = getDefaultProgress();
      writeUnifiedHub({ progress: def });
      return def;
    }
    const merged: UserProgressState = {
      ...getDefaultProgress(),
      ...parsed,
      targetInterviewDate: parsed.targetInterviewDate || getDefaultTargetInterviewDate(),
      sprintStartDate: parsed.sprintStartDate || getTodayIso(),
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
      studyPlanHorizon:
        loadSprintPaceMode() ??
        (parsed.studyPlanHorizon === 60 || parsed.studyPlanHorizon === 90
          ? parsed.studyPlanHorizon
          : 30),
      studyPlanCompletedTaskIds: Array.isArray(parsed.studyPlanCompletedTaskIds)
        ? parsed.studyPlanCompletedTaskIds
        : [],
      studyPlanCustomDates:
        parsed.studyPlanCustomDates && typeof parsed.studyPlanCustomDates === 'object'
          ? parsed.studyPlanCustomDates
          : {},
      calendarActivityLog:
        parsed.calendarActivityLog && typeof parsed.calendarActivityLog === 'object'
          ? parsed.calendarActivityLog
          : {},
      customCalendarEvents: Array.isArray(parsed.customCalendarEvents)
        ? parsed.customCalendarEvents
        : [],
    };
    if (!unified?.progress) {
      writeUnifiedHub({ progress: merged });
    }
    return merged;
  } catch {
    return getDefaultProgress();
  }
}

export function saveProgress(state: UserProgressState): void {
  try {
    writeUnifiedHub({ progress: state });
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

  // SM-2 Spaced Repetition Update (1d -> 3d -> 7d -> 14d -> 30d)
  const nextSm2 = { ...(prev.sm2Queue || {}) };
  if (!passed) {
    nextSm2[questionId] = {
      itemId: questionId,
      itemType: 'question',
      title: meta?.title || questionId,
      trackId: meta?.trackId,
      intervalDays: 1,
      nextReviewDate: addDaysIso(1),
      reason: isFirstAttempt ? 'Failed first try' : 'Needs reinforcement',
      lastResult: 'Failed assertion',
    };
  } else if (nextSm2[questionId]) {
    const cur = nextSm2[questionId].intervalDays;
    const nextStep: 3 | 7 | 14 | 30 | null =
      cur === 1 ? 3 : cur === 3 ? 7 : cur === 7 ? 14 : cur === 14 ? 30 : null;
    if (nextStep) {
      nextSm2[questionId] = {
        ...nextSm2[questionId],
        intervalDays: nextStep,
        nextReviewDate: addDaysIso(nextStep),
        lastResult: `Passed review (${nextStep}-day step)`,
      };
    } else {
      delete nextSm2[questionId];
    }
  }

  const nowIso = new Date().toISOString();
  const prevSubs = prev.submissionHistory?.[questionId] || [];
  const newSub: QuestionSubmissionRecord = {
    id: `sub-${Date.now()}`,
    questionId,
    passed,
    runtimeMs: meta?.runtimeMs ?? 12,
    language: meta?.language ?? 'sql',
    codeSnapshot: meta?.codeSnapshot ?? '',
    timestamp: nowIso,
  };

  const nextCalendarLog = appendCalendarLog(prev.calendarActivityLog, today, {
    id: `cal-q-${Date.now()}-${questionId}`,
    type: passed ? 'question-solved' : 'question-attempt',
    refId: questionId,
    title: meta?.title || questionId,
    trackId: meta?.trackId,
    timestamp: nowIso,
  });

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
    calendarActivityLog: nextCalendarLog,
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
    const nextStep: 3 | 7 | 14 | 30 | null =
      cur === 1 ? 3 : cur === 3 ? 7 : cur === 7 ? 14 : cur === 14 ? 30 : null;
    if (nextStep) {
      nextSm2[attempt.mockId] = {
        ...nextSm2[attempt.mockId],
        intervalDays: nextStep,
        nextReviewDate: addDaysIso(nextStep),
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

  const nextCalendarLog = appendCalendarLog(prev.calendarActivityLog, today, {
    id: `cal-mock-${Date.now()}-${attempt.mockId}`,
    type: 'mock',
    refId: attempt.mockId,
    title: `Mock #${String(attempt.mockNumber).padStart(2, '0')} (${attempt.score}/100)`,
    timestamp: attempt.completedAt || new Date().toISOString(),
  });

  const next: UserProgressState = {
    ...prev,
    mockHistory: [attempt, ...prev.mockHistory],
    activityDates,
    streakDays: streak,
    longestStreakDays: longest,
    blindSpotCounts: nextBlindSpots,
    sm2Queue: nextSm2,
    calendarActivityLog: nextCalendarLog,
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
  const nextStatuses = { ...(prev.questionStatuses || {}) };
  if (tag === 'Needs Revisit') {
    nextStatuses[questionId] = 'Needs Revision';
  }
  const next: UserProgressState = {
    ...prev,
    questionConfidence: current,
    questionStatuses: nextStatuses,
  };
  saveProgress(next);
  return next;
}

export function getResolvedQuestionStatus(
  progress: UserProgressState,
  questionId: string
): QuestionStatus {
  const explicit = progress.questionStatuses?.[questionId];
  if (explicit) return explicit;
  if (progress.questionConfidence?.[questionId] === 'Needs Revisit') return 'Needs Revision';
  if (progress.solvedQuestionIds.includes(questionId)) {
    return progress.questionConfidence?.[questionId] === 'Confident' ? 'Mastered' : 'Solved';
  }
  if (progress.attemptedQuestionIds.includes(questionId)) return 'In Progress';
  return 'Not Started';
}

export function setQuestionStatus(
  prev: UserProgressState,
  questionId: string,
  status: QuestionStatus,
  meta?: { title?: string; trackId?: TrackId }
): UserProgressState {
  const nextStatuses: Record<string, QuestionStatus> = {
    ...(prev.questionStatuses || {}),
    [questionId]: status,
  };
  const solvedSet = new Set(prev.solvedQuestionIds);
  const attemptedSet = new Set(prev.attemptedQuestionIds);
  const nextConfidence = { ...(prev.questionConfidence || {}) };
  const nextSm2 = { ...(prev.sm2Queue || {}) };

  if (status === 'Not Started') {
    solvedSet.delete(questionId);
    delete nextConfidence[questionId];
    delete nextSm2[questionId];
  } else if (status === 'In Progress') {
    attemptedSet.add(questionId);
    solvedSet.delete(questionId);
  } else if (status === 'Solved') {
    attemptedSet.add(questionId);
    solvedSet.add(questionId);
    if (nextConfidence[questionId] === 'Needs Revisit') {
      delete nextConfidence[questionId];
    }
  } else if (status === 'Needs Revision') {
    attemptedSet.add(questionId);
    nextConfidence[questionId] = 'Needs Revisit';
    if (!nextSm2[questionId]) {
      nextSm2[questionId] = {
        itemId: questionId,
        itemType: 'question',
        title: meta?.title || questionId,
        trackId: meta?.trackId,
        intervalDays: 1,
        nextReviewDate: addDaysIso(1),
        reason: 'Marked Needs Revision',
        lastResult: 'Scheduled for spaced revision',
      };
    }
  } else if (status === 'Mastered') {
    attemptedSet.add(questionId);
    solvedSet.add(questionId);
    nextConfidence[questionId] = 'Confident';
    delete nextSm2[questionId];
  }

  const next: UserProgressState = {
    ...prev,
    questionStatuses: nextStatuses,
    solvedQuestionIds: Array.from(solvedSet),
    attemptedQuestionIds: Array.from(attemptedSet),
    questionConfidence: nextConfidence,
    sm2Queue: nextSm2,
  };
  saveProgress(next);
  return next;
}

export function toggleCareerStage(prev: UserProgressState, stageId: string): UserProgressState {
  const set = new Set(prev.completedCareerStages || []);
  if (set.has(stageId)) set.delete(stageId);
  else set.add(stageId);
  const next: UserProgressState = {
    ...prev,
    completedCareerStages: Array.from(set),
  };
  saveProgress(next);
  return next;
}

export function saveCloudStagesConfig(
  prev: UserProgressState,
  config: CloudStageConfigItem[]
): UserProgressState {
  const next: UserProgressState = {
    ...prev,
    cloudStagesConfig: config,
  };
  saveProgress(next);
  return next;
}

export function upsertJobApplication(
  prev: UserProgressState,
  job: JobApplicationRecord
): UserProgressState {
  const current = prev.jobApplications || [];
  const exists = current.some((j) => j.id === job.id);
  const updated = exists ? current.map((j) => (j.id === job.id ? job : j)) : [job, ...current];
  const next: UserProgressState = {
    ...prev,
    jobApplications: updated,
  };
  saveProgress(next);
  return next;
}

export function deleteJobApplication(prev: UserProgressState, jobId: string): UserProgressState {
  const next: UserProgressState = {
    ...prev,
    jobApplications: (prev.jobApplications || []).filter((j) => j.id !== jobId),
  };
  saveProgress(next);
  return next;
}

export function toggleKnowledgeBookmark(
  prev: UserProgressState,
  bookmark: KnowledgeBookmark
): UserProgressState {
  const current = prev.knowledgeBookmarks || [];
  const exists = current.some((b) => b.refId === bookmark.refId && b.itemType === bookmark.itemType);
  const updated = exists
    ? current.filter((b) => !(b.refId === bookmark.refId && b.itemType === bookmark.itemType))
    : [bookmark, ...current];
  const next: UserProgressState = {
    ...prev,
    knowledgeBookmarks: updated,
  };
  saveProgress(next);
  return next;
}

export function addMistakeLog(prev: UserProgressState, entry: MistakeLogEntry): UserProgressState {
  const next: UserProgressState = {
    ...prev,
    mistakeLogs: [entry, ...(prev.mistakeLogs || [])],
  };
  saveProgress(next);
  return next;
}

export function deleteMistakeLog(prev: UserProgressState, entryId: string): UserProgressState {
  const next: UserProgressState = {
    ...prev,
    mistakeLogs: (prev.mistakeLogs || []).filter((m) => m.id !== entryId),
  };
  saveProgress(next);
  return next;
}

export function toggleSprintPaused(prev: UserProgressState): UserProgressState {
  const next: UserProgressState = {
    ...prev,
    sprintPaused: !prev.sprintPaused,
  };
  saveProgress(next);
  return next;
}

export function saveLastActiveContext(
  prev: UserProgressState,
  ctx: NonNullable<UserProgressState['lastActiveContext']>
): UserProgressState {
  const next: UserProgressState = {
    ...prev,
    lastActiveContext: ctx,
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

  const nextCalendarLog = appendCalendarLog(prev.calendarActivityLog, today, {
    id: `cal-mcq-${Date.now()}-${questionId}`,
    type: 'mcq',
    refId: questionId,
    title: `Role MCQ (${correct ? 'Correct' : 'Reviewed'})`,
    timestamp: new Date().toISOString(),
  });

  const next: UserProgressState = {
    ...prev,
    mcqAnswers: {
      ...(prev.mcqAnswers || {}),
      [questionId]: { selectedIndex, correct },
    },
    activityDates,
    streakDays: streak,
    longestStreakDays: longest,
    calendarActivityLog: nextCalendarLog,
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

export function setStudyPlanHorizon(
  prev: UserProgressState,
  horizon: 30 | 60 | 90
): UserProgressState {
  saveSprintPaceMode(horizon);
  const next: UserProgressState = {
    ...prev,
    studyPlanHorizon: horizon,
  };
  saveProgress(next);
  return next;
}

export function toggleStudyPlanTask(
  prev: UserProgressState,
  taskId: string
): UserProgressState {
  const set = new Set(prev.studyPlanCompletedTaskIds || []);
  const willComplete = !set.has(taskId);
  if (willComplete) set.add(taskId);
  else set.delete(taskId);

  const taskMeta = STUDY_PLAN_TASKS.find((t) => t.id === taskId);
  const today = getTodayIso();
  const nextCalendarLog = willComplete
    ? appendCalendarLog(prev.calendarActivityLog, today, {
        id: `cal-task-${Date.now()}-${taskId}`,
        type: 'study-task',
        refId: taskId,
        title: taskMeta ? taskMeta.title : taskId,
        trackId: taskMeta?.targetTrackId,
        timestamp: new Date().toISOString(),
      })
    : prev.calendarActivityLog;

  const next: UserProgressState = {
    ...prev,
    studyPlanCompletedTaskIds: Array.from(set),
    calendarActivityLog: nextCalendarLog,
  };
  saveProgress(next);
  return next;
}

export function computeStudyPlanTaskDate(
  task: StudyPlanTask,
  horizonTasks: StudyPlanTask[],
  sprintStartDate?: string,
  customDates?: Record<string, string>
): string {
  const override = customDates?.[task.id];
  if (override) return override;
  const startIso = sprintStartDate || getTodayIso();
  const match = task.dayWindow.match(/(\d+)/);
  if (match) {
    const startDay = Math.max(1, Number(match[1]));
    return addDaysToIso(startIso, startDay - 1);
  }
  const idx = Math.max(0, horizonTasks.findIndex((t) => t.id === task.id));
  const step = Math.max(1, Math.floor(task.horizon / Math.max(1, horizonTasks.length)));
  return addDaysToIso(startIso, idx * step);
}

export function rebalanceOverdueStudyTasks(prev: UserProgressState): {
  nextState: UserProgressState;
  rebalancedCount: number;
} {
  const today = getTodayIso();
  const activeHorizon =
    prev.studyPlanHorizon === 60 || prev.studyPlanHorizon === 90 ? prev.studyPlanHorizon : 30;
  const horizonTasks = STUDY_PLAN_TASKS.filter((t) => t.horizon === activeHorizon);
  const completedSet = new Set(prev.studyPlanCompletedTaskIds || []);
  const customDates = { ...(prev.studyPlanCustomDates || {}) };

  const overdueIncomplete = horizonTasks.filter((task) => {
    if (completedSet.has(task.id)) return false;
    const assigned = computeStudyPlanTaskDate(
      task,
      horizonTasks,
      prev.sprintStartDate,
      customDates
    );
    return assigned < today;
  });

  if (overdueIncomplete.length === 0) {
    return { nextState: prev, rebalancedCount: 0 };
  }

  const targetIso =
    prev.targetInterviewDate && prev.targetInterviewDate > today
      ? prev.targetInterviewDate
      : addDaysToIso(today, Math.max(7, Math.min(21, activeHorizon / 2)));

  const todayMs = new Date(`${today}T00:00:00`).getTime();
  const targetMs = new Date(`${targetIso}T00:00:00`).getTime();
  const availableSpanDays = Math.max(
    1,
    Math.min(activeHorizon, Math.round((targetMs - todayMs) / 86400000))
  );

  overdueIncomplete.forEach((task, idx) => {
    const offset = Math.min(
      availableSpanDays,
      Math.floor((idx * Math.max(1, availableSpanDays)) / overdueIncomplete.length)
    );
    customDates[task.id] = addDaysToIso(today, offset);
  });

  const nextState: UserProgressState = {
    ...prev,
    studyPlanCustomDates: customDates,
  };
  saveProgress(nextState);
  return { nextState, rebalancedCount: overdueIncomplete.length };
}

export function upsertCustomCalendarEvent(
  prev: UserProgressState,
  event: CustomCalendarEvent
): UserProgressState {
  const current = prev.customCalendarEvents || [];
  const exists = current.some((e) => e.id === event.id);
  const updated = exists
    ? current.map((e) => (e.id === event.id ? event : e))
    : [event, ...current];
  const next: UserProgressState = {
    ...prev,
    customCalendarEvents: updated,
  };
  saveProgress(next);
  return next;
}

export function toggleCustomCalendarEvent(
  prev: UserProgressState,
  eventId: string
): UserProgressState {
  const updated = (prev.customCalendarEvents || []).map((e) =>
    e.id === eventId ? { ...e, completed: !e.completed } : e
  );
  const next: UserProgressState = {
    ...prev,
    customCalendarEvents: updated,
  };
  saveProgress(next);
  return next;
}

export function deleteCustomCalendarEvent(
  prev: UserProgressState,
  eventId: string
): UserProgressState {
  const next: UserProgressState = {
    ...prev,
    customCalendarEvents: (prev.customCalendarEvents || []).filter((e) => e.id !== eventId),
  };
  saveProgress(next);
  return next;
}

export function rescheduleSm2Item(
  prev: UserProgressState,
  itemId: string,
  intervalDays: 1 | 3 | 7 | 14 | 30
): UserProgressState {
  const cur = prev.sm2Queue?.[itemId];
  if (!cur) return prev;
  const next: UserProgressState = {
    ...prev,
    sm2Queue: {
      ...prev.sm2Queue,
      [itemId]: {
        ...cur,
        intervalDays,
        nextReviewDate: addDaysIso(intervalDays),
        lastResult: `Rescheduled (${intervalDays}d cadence)`,
      },
    },
  };
  saveProgress(next);
  return next;
}

export function updateDailyTarget(
  prev: UserProgressState,
  dailyTarget: number
): UserProgressState {
  const clamped = Math.max(1, Math.min(25, Math.round(dailyTarget)));
  const next: UserProgressState = {
    ...prev,
    dailyTarget: clamped,
  };
  saveProgress(next);
  return next;
}

export function exportProgressJson(state: UserProgressState): string {
  return JSON.stringify(
    {
      version: 1,
      exportedAt: new Date().toISOString(),
      theme: loadTheme(),
      fontPreset: loadFontPreset(),
      canvasBackdrop: loadCanvasBackdrop(),
      progress: state,
      shutdownSprint: loadShutdownSprintState(),
    },
    null,
    2
  );
}

export function importProgressJson(rawJson: string): {
  ok: boolean;
  progress?: UserProgressState;
  shutdownSprint?: ShutdownSprintState;
  theme?: ThemeId;
  fontPreset?: FontPreset;
  canvasBackdrop?: CanvasBackdropId;
  error?: string;
} {
  try {
    const parsed = JSON.parse(rawJson) as {
      progress?: Partial<UserProgressState>;
      shutdownSprint?: Partial<ShutdownSprintState>;
      theme?: ThemeId;
      fontPreset?: FontPreset;
      canvasBackdrop?: CanvasBackdropId;
    };
    const candidate = parsed.progress || (parsed as Partial<UserProgressState>);
    if (!candidate || !Array.isArray(candidate.solvedQuestionIds)) {
      return { ok: false, error: 'Invalid DataForge DE progress JSON format.' };
    }
    const merged: UserProgressState = {
      ...getDefaultProgress(),
      ...candidate,
    };
    saveProgress(merged);
    let importedSprint: ShutdownSprintState | undefined;
    if (parsed.shutdownSprint && typeof parsed.shutdownSprint === 'object') {
      const def = getDefaultShutdownSprintState();
      importedSprint = {
        ...def,
        ...parsed.shutdownSprint,
        completedItemIds: Array.isArray(parsed.shutdownSprint.completedItemIds)
          ? parsed.shutdownSprint.completedItemIds
          : def.completedItemIds,
        speakAloudByKey:
          parsed.shutdownSprint.speakAloudByKey &&
          typeof parsed.shutdownSprint.speakAloudByKey === 'object'
            ? parsed.shutdownSprint.speakAloudByKey
            : def.speakAloudByKey,
        notesByDay:
          parsed.shutdownSprint.notesByDay &&
          typeof parsed.shutdownSprint.notesByDay === 'object'
            ? parsed.shutdownSprint.notesByDay
            : def.notesByDay,
        conceptHighlightsByDay:
          parsed.shutdownSprint.conceptHighlightsByDay &&
          typeof parsed.shutdownSprint.conceptHighlightsByDay === 'object'
            ? parsed.shutdownSprint.conceptHighlightsByDay
            : {},
        conceptReadProgressByDay:
          parsed.shutdownSprint.conceptReadProgressByDay &&
          typeof parsed.shutdownSprint.conceptReadProgressByDay === 'object'
            ? parsed.shutdownSprint.conceptReadProgressByDay
            : {},
        activityDates:
          parsed.shutdownSprint.activityDates &&
          typeof parsed.shutdownSprint.activityDates === 'object'
            ? parsed.shutdownSprint.activityDates
            : def.activityDates,
      };
      saveShutdownSprintState(importedSprint);
    }
    let importedTheme: ThemeId | undefined;
    if (parsed.theme) {
      importedTheme = resolveThemeId(parsed.theme);
      saveTheme(importedTheme);
    }
    let importedFont: FontPreset | undefined;
    if (parsed.fontPreset) {
      importedFont = resolveFontPreset(parsed.fontPreset);
      saveFontPreset(importedFont);
    }
    let importedBackdrop: CanvasBackdropId | undefined;
    if (parsed.canvasBackdrop) {
      importedBackdrop = resolveCanvasBackdropId(parsed.canvasBackdrop);
      saveCanvasBackdrop(importedBackdrop);
    }
    return {
      ok: true,
      progress: merged,
      shutdownSprint: importedSprint,
      theme: importedTheme,
      fontPreset: importedFont,
      canvasBackdrop: importedBackdrop,
    };
  } catch {
    return { ok: false, error: 'Could not parse JSON file. Check syntax and retry.' };
  }
}

export function resetAllProgress(): UserProgressState {
  const fresh = getDefaultProgress();
  saveProgress(fresh);
  resetShutdownSprintState();
  return fresh;
}

export function getDefaultActiveSprintDay(todayIso = getTodayIso()): number {
  const exact = SHUTDOWN_SPRINT_DAYS.find((d) => d.dateIso === todayIso);
  if (exact) return exact.dayNumber;
  if (todayIso > SHUTDOWN_SPRINT_DAYS[SHUTDOWN_SPRINT_DAYS.length - 1].dateIso) {
    return TOTAL_SHUTDOWN_SPRINT_DAYS;
  }
  return 1;
}

export function getDefaultShutdownSprintState(): ShutdownSprintState {
  return {
    activeDay: getDefaultActiveSprintDay(),
    completedItemIds: [],
    speakAloudByKey: {},
    notesByDay: {},
    activityDates: {},
    streakDays: 0,
    updatedAt: new Date().toISOString(),
  };
}

export function saveShutdownSprintState(state: ShutdownSprintState): void {
  try {
    localStorage.setItem(SHUTDOWN_SPRINT_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function loadShutdownSprintState(): ShutdownSprintState {
  const fallback = getDefaultShutdownSprintState();
  try {
    const raw = localStorage.getItem(SHUTDOWN_SPRINT_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<ShutdownSprintState>;
    const rawDay = Number(parsed.activeDay);
    const activeDay =
      Number.isFinite(rawDay) && rawDay >= 1 && rawDay <= TOTAL_SHUTDOWN_SPRINT_DAYS
        ? Math.round(rawDay)
        : fallback.activeDay;
    return {
      activeDay,
      completedItemIds: Array.isArray(parsed.completedItemIds) ? parsed.completedItemIds : [],
      speakAloudByKey:
        parsed.speakAloudByKey && typeof parsed.speakAloudByKey === 'object'
          ? parsed.speakAloudByKey
          : {},
      notesByDay:
        parsed.notesByDay && typeof parsed.notesByDay === 'object' ? parsed.notesByDay : {},
      conceptHighlightsByDay:
        parsed.conceptHighlightsByDay && typeof parsed.conceptHighlightsByDay === 'object'
          ? parsed.conceptHighlightsByDay
          : {},
      conceptReadProgressByDay:
        parsed.conceptReadProgressByDay && typeof parsed.conceptReadProgressByDay === 'object'
          ? parsed.conceptReadProgressByDay
          : {},
      activityDates:
        parsed.activityDates && typeof parsed.activityDates === 'object'
          ? parsed.activityDates
          : {},
      streakDays: typeof parsed.streakDays === 'number' ? parsed.streakDays : 0,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : fallback.updatedAt,
    };
  } catch {
    return fallback;
  }
}

export function setShutdownSprintActiveDay(
  prev: ShutdownSprintState,
  dayNumber: number
): ShutdownSprintState {
  const clamped = Math.max(1, Math.min(TOTAL_SHUTDOWN_SPRINT_DAYS, Math.round(dayNumber)));
  const next: ShutdownSprintState = {
    ...prev,
    activeDay: clamped,
    updatedAt: new Date().toISOString(),
  };
  saveShutdownSprintState(next);
  return next;
}

export function toggleShutdownSprintItem(
  prev: ShutdownSprintState,
  itemId: string,
  forceValue?: boolean
): ShutdownSprintState {
  const currentSet = new Set(prev.completedItemIds);
  const exists = currentSet.has(itemId);
  const shouldComplete = typeof forceValue === 'boolean' ? forceValue : !exists;
  if (shouldComplete) {
    currentSet.add(itemId);
  } else {
    currentSet.delete(itemId);
  }
  const today = getTodayIso();
  const nextDates = { ...prev.activityDates };
  if (shouldComplete && !exists) {
    nextDates[today] = (nextDates[today] || 0) + 1;
  }
  const streakDays = computeStreak(nextDates);
  const next: ShutdownSprintState = {
    ...prev,
    completedItemIds: Array.from(currentSet),
    activityDates: nextDates,
    streakDays,
    updatedAt: new Date().toISOString(),
  };
  saveShutdownSprintState(next);
  return next;
}

export function markShutdownSprintQuestionCompleted(
  prev: ShutdownSprintState,
  questionId: string
): ShutdownSprintState {
  const matching = ALL_SHUTDOWN_SPRINT_ITEMS.filter((item) => item.questionId === questionId);
  if (matching.length === 0) return prev;
  const currentSet = new Set(prev.completedItemIds);
  let added = 0;
  for (const m of matching) {
    if (!currentSet.has(m.id)) {
      currentSet.add(m.id);
      added += 1;
    }
  }
  if (added === 0) return prev;
  const today = getTodayIso();
  const nextDates = {
    ...prev.activityDates,
    [today]: (prev.activityDates[today] || 0) + added,
  };
  const next: ShutdownSprintState = {
    ...prev,
    completedItemIds: Array.from(currentSet),
    activityDates: nextDates,
    streakDays: computeStreak(nextDates),
    updatedAt: new Date().toISOString(),
  };
  saveShutdownSprintState(next);
  return next;
}

export function toggleShutdownSprintSpeakAloud(
  prev: ShutdownSprintState,
  key: string,
  field: keyof ShutdownSprintSpeakAloudCheck
): ShutdownSprintState {
  const existing = prev.speakAloudByKey[key] || {
    clarify: false,
    approach: false,
    scale10Tb: false,
  };
  const nextEntry: ShutdownSprintSpeakAloudCheck = {
    ...existing,
    [field]: !existing[field],
  };
  const next: ShutdownSprintState = {
    ...prev,
    speakAloudByKey: {
      ...prev.speakAloudByKey,
      [key]: nextEntry,
    },
    updatedAt: new Date().toISOString(),
  };
  saveShutdownSprintState(next);
  return next;
}

export function saveShutdownSprintDayNote(
  prev: ShutdownSprintState,
  dayNumber: number,
  note: string
): ShutdownSprintState {
  const next: ShutdownSprintState = {
    ...prev,
    notesByDay: {
      ...prev.notesByDay,
      [dayNumber]: note,
    },
    updatedAt: new Date().toISOString(),
  };
  saveShutdownSprintState(next);
  return next;
}

export function saveShutdownSprintDayHighlight(
  prev: ShutdownSprintState,
  dayNumber: number,
  highlight: string
): ShutdownSprintState {
  const trimmed = highlight.trim();
  if (!trimmed) return prev;
  const existing = prev.conceptHighlightsByDay?.[dayNumber] || [];
  if (existing.includes(trimmed)) return prev;
  const next: ShutdownSprintState = {
    ...prev,
    conceptHighlightsByDay: {
      ...(prev.conceptHighlightsByDay || {}),
      [dayNumber]: [trimmed, ...existing],
    },
    updatedAt: new Date().toISOString(),
  };
  saveShutdownSprintState(next);
  return next;
}

export function deleteShutdownSprintDayHighlight(
  prev: ShutdownSprintState,
  dayNumber: number,
  index: number
): ShutdownSprintState {
  const existing = prev.conceptHighlightsByDay?.[dayNumber] || [];
  const nextList = existing.filter((_, idx) => idx !== index);
  const next: ShutdownSprintState = {
    ...prev,
    conceptHighlightsByDay: {
      ...(prev.conceptHighlightsByDay || {}),
      [dayNumber]: nextList,
    },
    updatedAt: new Date().toISOString(),
  };
  saveShutdownSprintState(next);
  return next;
}

export function saveShutdownSprintReadProgress(
  prev: ShutdownSprintState,
  dayNumber: number,
  pct: number
): ShutdownSprintState {
  const clamped = Math.max(0, Math.min(100, Math.round(pct)));
  const current = prev.conceptReadProgressByDay?.[dayNumber] || 0;
  if (clamped <= current) return prev;
  const next: ShutdownSprintState = {
    ...prev,
    conceptReadProgressByDay: {
      ...(prev.conceptReadProgressByDay || {}),
      [dayNumber]: clamped,
    },
    updatedAt: new Date().toISOString(),
  };
  saveShutdownSprintState(next);
  return next;
}

export function resetShutdownSprintState(): ShutdownSprintState {
  const fresh = getDefaultShutdownSprintState();
  saveShutdownSprintState(fresh);
  return fresh;
}

export const DEFAULT_THEME_SCHEDULER: ThemeSchedulerConfig = {
  enabled: false,
  morningTheme: 'lavender-light',
  afternoonTheme: 'lavender-light',
  eveningTheme: 'lavender-dark',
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
    const unified = readUnifiedHub();
    if (unified?.themeScheduler) {
      const parsed = unified.themeScheduler;
      return {
        enabled: Boolean(parsed.enabled),
        morningTheme: parsed.morningTheme ? resolveThemeId(parsed.morningTheme) : DEFAULT_THEME_SCHEDULER.morningTheme,
        afternoonTheme: parsed.afternoonTheme ? resolveThemeId(parsed.afternoonTheme) : DEFAULT_THEME_SCHEDULER.afternoonTheme,
        eveningTheme: parsed.eveningTheme ? resolveThemeId(parsed.eveningTheme) : DEFAULT_THEME_SCHEDULER.eveningTheme,
      };
    }
    const raw = localStorage.getItem(THEME_SCHEDULER_KEY);
    if (!raw) return DEFAULT_THEME_SCHEDULER;
    const parsed = JSON.parse(raw) as Partial<ThemeSchedulerConfig>;
    return {
      enabled: Boolean(parsed.enabled),
      morningTheme: parsed.morningTheme ? resolveThemeId(parsed.morningTheme) : DEFAULT_THEME_SCHEDULER.morningTheme,
      afternoonTheme: parsed.afternoonTheme ? resolveThemeId(parsed.afternoonTheme) : DEFAULT_THEME_SCHEDULER.afternoonTheme,
      eveningTheme: parsed.eveningTheme ? resolveThemeId(parsed.eveningTheme) : DEFAULT_THEME_SCHEDULER.eveningTheme,
    };
  } catch {
    return DEFAULT_THEME_SCHEDULER;
  }
}

export function saveThemeScheduler(config: ThemeSchedulerConfig): void {
  try {
    writeUnifiedHub({ themeScheduler: config });
    localStorage.setItem(THEME_SCHEDULER_KEY, JSON.stringify(config));
  } catch {
    // ignore
  }
}

export interface PersistedThemeV2 {
  selectedColorFamily: ColorFamilyId;
  colorMode: ColorMode;
}

export interface PersistedThemeV3 extends PersistedThemeV2 {
  palette: string;
  mode: ColorMode;
  backdrop: CanvasBackdropId;
}

export function loadThemeV3(): PersistedThemeV3 {
  const fallbackBackdrop = loadCanvasBackdrop();
  try {
    const rawV3 = localStorage.getItem(THEME_V3_KEY);
    if (rawV3) {
      const parsed = JSON.parse(rawV3) as Partial<PersistedThemeV3>;
      if (parsed && (parsed.selectedColorFamily || parsed.palette || parsed.colorMode || parsed.mode)) {
        const selectedColorFamily = resolveColorFamilyId(
          parsed.selectedColorFamily ?? parsed.palette
        );
        const colorMode = resolveColorMode(parsed.colorMode ?? parsed.mode);
        const backdrop = parsed.backdrop ? resolveCanvasBackdropId(parsed.backdrop) : fallbackBackdrop;
        return {
          selectedColorFamily,
          colorMode,
          palette: getPaletteSlugForFamily(selectedColorFamily),
          mode: colorMode,
          backdrop,
        };
      }
    }
    const rawV2 = localStorage.getItem(THEME_V2_KEY);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as Partial<PersistedThemeV2>;
      if (parsed && (parsed.selectedColorFamily || parsed.colorMode)) {
        const selectedColorFamily = resolveColorFamilyId(parsed.selectedColorFamily);
        const colorMode = resolveColorMode(parsed.colorMode);
        return {
          selectedColorFamily,
          colorMode,
          palette: getPaletteSlugForFamily(selectedColorFamily),
          mode: colorMode,
          backdrop: fallbackBackdrop,
        };
      }
    }
    const unified = readUnifiedHub();
    if (unified?.selectedColorFamily && unified?.colorMode) {
      const selectedColorFamily = resolveColorFamilyId(unified.selectedColorFamily);
      const colorMode = resolveColorMode(unified.colorMode);
      return {
        selectedColorFamily,
        colorMode,
        palette: getPaletteSlugForFamily(selectedColorFamily),
        mode: colorMode,
        backdrop: unified.canvasBackdrop ? resolveCanvasBackdropId(unified.canvasBackdrop) : fallbackBackdrop,
      };
    }
    if (unified?.theme) {
      const parts = splitThemeId(resolveThemeId(unified.theme));
      return {
        selectedColorFamily: parts.familyId,
        colorMode: parts.mode,
        palette: getPaletteSlugForFamily(parts.familyId),
        mode: parts.mode,
        backdrop: unified.canvasBackdrop ? resolveCanvasBackdropId(unified.canvasBackdrop) : fallbackBackdrop,
      };
    }
    const legacy = localStorage.getItem(THEME_KEY);
    if (legacy) {
      const parts = splitThemeId(resolveThemeId(legacy));
      return {
        selectedColorFamily: parts.familyId,
        colorMode: parts.mode,
        palette: getPaletteSlugForFamily(parts.familyId),
        mode: parts.mode,
        backdrop: fallbackBackdrop,
      };
    }
    return {
      selectedColorFamily: DEFAULT_COLOR_FAMILY,
      colorMode: DEFAULT_COLOR_MODE,
      palette: getPaletteSlugForFamily(DEFAULT_COLOR_FAMILY),
      mode: DEFAULT_COLOR_MODE,
      backdrop: fallbackBackdrop,
    };
  } catch {
    return {
      selectedColorFamily: DEFAULT_COLOR_FAMILY,
      colorMode: DEFAULT_COLOR_MODE,
      palette: getPaletteSlugForFamily(DEFAULT_COLOR_FAMILY),
      mode: DEFAULT_COLOR_MODE,
      backdrop: fallbackBackdrop,
    };
  }
}

export function saveThemeV3(
  selectedColorFamily: ColorFamilyId,
  colorMode: ColorMode,
  backdrop?: CanvasBackdropId
): void {
  try {
    const resolvedTheme = getThemeIdForFamilyAndMode(selectedColorFamily, colorMode);
    const palette = getPaletteSlugForFamily(selectedColorFamily);
    const resolvedBackdrop = backdrop ? resolveCanvasBackdropId(backdrop) : loadCanvasBackdrop();
    localStorage.setItem(
      THEME_V3_KEY,
      JSON.stringify({
        palette,
        mode: colorMode,
        backdrop: resolvedBackdrop,
        selectedColorFamily,
        colorMode,
      })
    );
    localStorage.setItem(
      THEME_V2_KEY,
      JSON.stringify({ selectedColorFamily, colorMode })
    );
    localStorage.setItem(THEME_KEY, resolvedTheme);
    writeUnifiedHub({
      theme: resolvedTheme,
      selectedColorFamily,
      colorMode,
      canvasBackdrop: resolvedBackdrop,
    });
  } catch {
    // ignore
  }
}

export const loadThemeV2 = loadThemeV3;
export const saveThemeV2 = saveThemeV3;

export function loadTheme(): ThemeId {
  const v3 = loadThemeV3();
  return getThemeIdForFamilyAndMode(v3.selectedColorFamily, v3.colorMode);
}

export function saveTheme(theme: ThemeId): void {
  const parts = splitThemeId(resolveThemeId(theme));
  saveThemeV3(parts.familyId, parts.mode);
}

export function loadFontPreset(): FontPreset {
  try {
    const unified = readUnifiedHub();
    if (unified?.fontPreset) return resolveFontPreset(unified.fontPreset);
    const val = localStorage.getItem(FONT_PRESET_KEY);
    if (!val) return DEFAULT_FONT_PRESET;
    return resolveFontPreset(val);
  } catch {
    return DEFAULT_FONT_PRESET;
  }
}

export function saveFontPreset(preset: FontPreset): void {
  try {
    writeUnifiedHub({ fontPreset: preset });
    localStorage.setItem(FONT_PRESET_KEY, preset);
  } catch {
    // ignore
  }
}

export function loadCanvasBackdrop(): CanvasBackdropId {
  try {
    const raw = localStorage.getItem(CANVAS_BACKDROP_KEY);
    if (raw) return resolveCanvasBackdropId(raw);
    const unified = readUnifiedHub();
    if (unified?.canvasBackdrop) {
      return resolveCanvasBackdropId(unified.canvasBackdrop);
    }
    return DEFAULT_CANVAS_BACKDROP;
  } catch {
    return DEFAULT_CANVAS_BACKDROP;
  }
}

export function saveCanvasBackdrop(backdrop: CanvasBackdropId): void {
  try {
    const resolved = resolveCanvasBackdropId(backdrop);
    localStorage.setItem(CANVAS_BACKDROP_KEY, resolved);
    writeUnifiedHub({ canvasBackdrop: resolved });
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

export const DEFAULT_AVATAR_URL = '/assets/aistudio/Cozy_Blue-Eyed_Husky_Puppy_5ac7ba54.png';
export const AVATAR_STORAGE_KEY = 'dataforge_de_avatar_v1';
export const AVATAR_MASCOT_BADGE_KEY = 'dataforge_de_mascot_enabled_v1';
export const AVATAR_CHANGED_EVENT = 'dataforge-avatar-updated';

export function loadAvatarUrl(): string {
  try {
    const raw = localStorage.getItem(AVATAR_STORAGE_KEY);
    if (raw && (raw.startsWith('data:image/') || raw.startsWith('/'))) {
      return raw;
    }
    return DEFAULT_AVATAR_URL;
  } catch {
    return DEFAULT_AVATAR_URL;
  }
}

export function saveAvatarUrl(url: string): string {
  const trimmed = (url || '').trim();
  const next =
    trimmed.startsWith('data:image/') || trimmed.startsWith('/')
      ? trimmed
      : DEFAULT_AVATAR_URL;
  try {
    if (next === DEFAULT_AVATAR_URL) {
      localStorage.removeItem(AVATAR_STORAGE_KEY);
    } else {
      localStorage.setItem(AVATAR_STORAGE_KEY, next);
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(AVATAR_CHANGED_EVENT, { detail: { avatarUrl: next } }));
    }
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export function resetAvatarUrl(): string {
  try {
    localStorage.removeItem(AVATAR_STORAGE_KEY);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(AVATAR_CHANGED_EVENT, { detail: { avatarUrl: DEFAULT_AVATAR_URL } })
      );
    }
  } catch {
    // ignore
  }
  return DEFAULT_AVATAR_URL;
}

export function loadMascotEnabled(): boolean {
  try {
    const raw = localStorage.getItem(AVATAR_MASCOT_BADGE_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

export function saveMascotEnabled(enabled: boolean): boolean {
  try {
    localStorage.setItem(AVATAR_MASCOT_BADGE_KEY, String(enabled));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(AVATAR_CHANGED_EVENT, { detail: { mascotEnabled: enabled } })
      );
    }
  } catch {
    // ignore
  }
  return enabled;
}

export function processAvatarImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const rawDataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawDataUrl.startsWith('data:image/')) {
        reject(new Error('Please choose a valid image file (PNG, JPG, WebP, or GIF).'));
        return;
      }
      const img = new Image();
      img.onload = () => {
        const maxDim = 256;
        const scale = Math.min(1, maxDim / Math.max(img.width || maxDim, img.height || maxDim));
        const targetW = Math.max(1, Math.round((img.width || maxDim) * scale));
        const targetH = Math.max(1, Math.round((img.height || maxDim) * scale));
        try {
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, targetW, targetH);
            const optimized = canvas.toDataURL('image/webp', 0.88);
            resolve(optimized.startsWith('data:image/') ? optimized : rawDataUrl);
            return;
          }
        } catch {
          // fallback to raw data URL
        }
        resolve(rawDataUrl);
      };
      img.onerror = () => resolve(rawDataUrl);
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

