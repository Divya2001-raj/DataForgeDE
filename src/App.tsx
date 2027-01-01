import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Bookmark,
  BookOpen,
  Briefcase,
  Building2,
  Calendar,
  Code2,
  Cpu,
  Database,
  Flame,
  FolderGit2,
  GitBranch,
  Home,
  Layers,
  List,
  Menu,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Settings,
  Sparkles,
  Timer,
  X,
} from 'lucide-react';
import {
  ALL_PROBLEMS,
  PROBLEMS_BY_ID,
  PROBLEMS_BY_TRACK,
  TARGET_COMPANIES,
  getDailySeniorDeProblem,
  getLocalDateKey,
} from './data/index';
import {
  SPRINT_30_DAYS,
  getEffectiveSeniorDeIdForDay,
  getNextSwappableSeniorDeId,
  getSprintDay,
  getSprintDayQueue,
} from './data/sprint30';
import {
  MockScoreRecord,
  PlanContext,
  PracticeState,
  ProblemStatus,
  RouteId,
  SqlDialect,
  SubmissionRecord,
  UserSettings,
} from './data/types';
import { loadProblemDialect, saveProblemDialect } from './engines/sqlDialectTranspiler';
import {
  createDefaultState,
  exportPracticeBackupJson,
  loadPracticeState,
  parsePracticeBackupJson,
  resetPracticeStorage,
  scheduleDebouncedPersist,
  setLastBackupAt,
} from './storage/db';
import {
  applyThemeAttributes,
  getThemePreset,
  saveStoredThemePreference,
} from './data/themes';
import { ThemePickerPopover } from './components/ThemePicker';
import { ProblemTable } from './components/ProblemTable';
import { ProblemWorkspace } from './components/ProblemWorkspace';
import {
  DsaRoadmapView,
  HomeView,
  StudyPlansView,
  TodayPracticeView,
} from './components/HomeAndPlanViews';
import { DataEngineeringView, MockInterviewsView } from './components/DeAndMockViews';
import {
  ProgressView,
  RevisionView,
  SettingsView,
} from './components/ProgressAndSettingsViews';
import { SeniorDeView } from './components/SeniorDeView';
import { ProjectsCatalogView } from './components/ProjectsViews';
import { AccountAvatarMenu, GitHubStatusPill } from './components/AccountAndGitHubUI';
import { AuthSession, loadAuthSession } from './lib/authSession';
import {
  GitHubConfig,
  GitQueueItem,
  disconnectGitHubConfig,
  enqueueGitCommit,
  flushGitQueue,
  loadGitHubConfig,
  loadGitQueue,
  saveGitHubConfig,
} from './lib/githubSync';
import {
  OfflineErrorBoundary,
  OfflineIndicator,
  SwUpdateBanner,
} from './components/OfflineErrorBoundary';
import { MorningReadingPageView, SectionStreakPill } from './components/MorningReadingView';
import { MorningReadingPriority } from './data/morningReadingTopics';
import {
  MorningReadingState,
  loadMorningReadingState,
  pickAnotherReadingSlot,
  ReadingSlot,
  resetMorningReadingToDefault,
  saveMorningReadingState,
  toggleMorningTopicRead,
  updateMorningTopicNote,
} from './lib/dailyReadingPicker';
import {
  STREAK_SECTION_LABELS,
  SectionStreaksState,
  StreakSectionId,
  computeSectionStreak,
  getKolkataDateKey,
  loadSectionStreaksState,
  recordSectionCompletion,
  removeSectionCompletion,
  saveSectionStreaksState,
  trackToStreakSection,
} from './lib/sectionStreaks';

const NAV_ITEMS: { id: Exclude<RouteId, 'workspace'>; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'problems', label: 'Problems', icon: List },
  { id: 'today', label: "Today's Practice", icon: Flame },
  { id: 'study-plans', label: 'Study Plans', icon: Calendar },
  { id: 'senior-de', label: 'Senior DE (3+ YOE)', icon: Briefcase },
  { id: 'sql', label: 'SQL', icon: Database },
  { id: 'python', label: 'Python', icon: Code2 },
  { id: 'dsa', label: 'DSA', icon: GitBranch },
  { id: 'pyspark', label: 'PySpark', icon: Cpu },
  { id: 'modeling', label: 'Data Modelling', icon: Layers },
  { id: 'system-design', label: 'Architecture Design', icon: Network },
  { id: 'projects', label: 'Projects', icon: FolderGit2 },
  { id: 'ai-genai', label: 'AI / GenAI', icon: Sparkles },
  { id: 'morning-reading', label: 'Morning Reading', icon: BookOpen },
  { id: 'data-engineering', label: 'Data Engineering', icon: BookOpen },
  { id: 'company-questions', label: 'Company Questions', icon: Building2 },
  { id: 'mock-interviews', label: 'Mock Interviews', icon: Timer },
  { id: 'bookmarks', label: 'Bookmarks', icon: Bookmark },
  { id: 'revision', label: 'Revision', icon: RotateCcw },
  { id: 'progress', label: 'Progress', icon: Activity },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const PLAN_CONTEXT_STORAGE_KEY = 'practice_plan_context_v1';

function readInitialWorkspaceFromUrlOrStorage(): {
  problemId: string;
  route: RouteId;
  planContext: PlanContext | null;
} {
  if (typeof window === 'undefined') {
    return { problemId: 'SQL-001', route: 'home', planContext: null };
  }
  try {
    const params = new URLSearchParams(window.location.search);
    const urlProblem = params.get('problem');
    const urlDay = params.get('planDay');
    const urlQueue = params.get('planQueue');
    if (urlDay && urlQueue) {
      const dayNum = Number(urlDay);
      const queue = urlQueue.split(',').filter((id) => Boolean(PROBLEMS_BY_ID[id]));
      if (Number.isInteger(dayNum) && dayNum >= 1 && dayNum <= SPRINT_30_DAYS.length && queue.length > 0) {
        const problemId = urlProblem && PROBLEMS_BY_ID[urlProblem] ? urlProblem : queue[0];
        return {
          problemId,
          route: 'workspace',
          planContext: { day: dayNum, queue },
        };
      }
    }
    if (urlProblem && PROBLEMS_BY_ID[urlProblem]) {
      return { problemId: urlProblem, route: 'workspace', planContext: null };
    }
    const raw = window.localStorage.getItem(PLAN_CONTEXT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { problemId?: string; planContext?: PlanContext | null };
      if (
        parsed.planContext &&
        Number.isInteger(parsed.planContext.day) &&
        Array.isArray(parsed.planContext.queue) &&
        parsed.planContext.queue.length > 0 &&
        parsed.problemId &&
        PROBLEMS_BY_ID[parsed.problemId]
      ) {
        return {
          problemId: parsed.problemId,
          route: 'workspace',
          planContext: parsed.planContext,
        };
      }
    }
  } catch {
    // Ignore URL/storage parsing errors
  }
  return { problemId: 'SQL-001', route: 'home', planContext: null };
}

function persistWorkspaceContext(problemId: string | null, planContext: PlanContext | null) {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (problemId) {
      url.searchParams.set('problem', problemId);
    } else {
      url.searchParams.delete('problem');
    }
    if (problemId && planContext && planContext.queue.length > 0) {
      url.searchParams.set('planDay', String(planContext.day));
      url.searchParams.set('planQueue', planContext.queue.join(','));
      window.localStorage.setItem(
        PLAN_CONTEXT_STORAGE_KEY,
        JSON.stringify({ problemId, planContext })
      );
    } else {
      url.searchParams.delete('planDay');
      url.searchParams.delete('planQueue');
      window.localStorage.removeItem(PLAN_CONTEXT_STORAGE_KEY);
    }
    window.history.replaceState({}, '', url.pathname + url.search + url.hash);
  } catch {
    // Ignore history/storage errors
  }
}

export default function App() {
  const initialWorkspace = useMemo(() => readInitialWorkspaceFromUrlOrStorage(), []);
  const [state, setState] = useState<PracticeState>(createDefaultState);
  const [hydrated, setHydrated] = useState(false);
  const [route, setRoute] = useState<RouteId>(initialWorkspace.route);
  const [prevRoute, setPrevRoute] = useState<Exclude<RouteId, 'workspace'>>(
    initialWorkspace.planContext ? 'today' : 'problems'
  );
  const [activeProblemId, setActiveProblemId] = useState<string>(initialWorkspace.problemId);
  const [planContext, setPlanContext] = useState<PlanContext | null>(initialWorkspace.planContext);
  const [retryMode, setRetryMode] = useState(false);

  // Optional Google account & GitHub auto-sync state
  const [authSession, setAuthSession] = useState<AuthSession>(loadAuthSession);
  const [githubConfig, setGitHubConfig] = useState<GitHubConfig>(loadGitHubConfig);
  const [githubQueue, setGitHubQueue] = useState<GitQueueItem[]>([]);
  const [githubSyncing, setGitHubSyncing] = useState(false);
  const [githubLastError, setGitHubLastError] = useState<string | null>(null);
  const [githubIsTokenError, setGitHubIsTokenError] = useState(false);
  const [githubPrForbidden, setGitHubPrForbidden] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine
  );
  const [readingState, setReadingState] = useState<MorningReadingState>(() =>
    loadMorningReadingState()
  );
  const [sectionStreaks, setSectionStreaks] = useState<SectionStreaksState>(() =>
    loadSectionStreaksState()
  );

  function updateReading(updater: (prev: MorningReadingState) => MorningReadingState) {
    setReadingState((prev) => {
      const next = updater(prev);
      saveMorningReadingState(next);
      return next;
    });
  }

  function updateStreaks(updater: (prev: SectionStreaksState) => SectionStreaksState) {
    setSectionStreaks((prev) => {
      const next = updater(prev);
      saveSectionStreaksState(next);
      return next;
    });
  }

  function handlePickAnotherReading(slot: ReadingSlot = 'morning') {
    const todayKey = getKolkataDateKey();
    updateReading((prev) => pickAnotherReadingSlot(prev, slot, todayKey).state);
  }

  function handleResetReadingPick() {
    const todayKey = getKolkataDateKey();
    updateReading((prev) => resetMorningReadingToDefault(prev, todayKey));
  }

  function handleToggleReadingRead(topicId: string) {
    const todayKey = getKolkataDateKey();
    setReadingState((prev) => {
      const { state: next, isNowRead } = toggleMorningTopicRead(prev, topicId, todayKey);
      saveMorningReadingState(next);
      updateStreaks((sPrev) =>
        isNowRead
          ? recordSectionCompletion(sPrev, 'morningReading', topicId, todayKey)
          : removeSectionCompletion(sPrev, 'morningReading', topicId, todayKey)
      );
      return next;
    });
  }

  function handleChangeReadingPriority(priority: 'All' | MorningReadingPriority) {
    updateReading((prev) => ({
      ...prev,
      priorityFilter: priority,
      updatedAt: new Date().toISOString(),
    }));
  }

  function handleChangeReadingCategory(categoryId: string) {
    updateReading((prev) => ({
      ...prev,
      categoryFilter: categoryId,
      updatedAt: new Date().toISOString(),
    }));
  }

  function handleUpdateReadingNote(
    topicId: string,
    patch: { questionId?: string; answer?: string; checked?: boolean }
  ) {
    updateReading((prev) => updateMorningTopicNote(prev, topicId, patch));
  }

  function renderStreakPill(sectionId: StreakSectionId) {
    const streak = computeSectionStreak(sectionStreaks, sectionId, getKolkataDateKey());
    return <SectionStreakPill label={STREAK_SECTION_LABELS[sectionId]} streak={streak} />;
  }

  function computeCurrentStreakDays(timestamps: string[]): number {
    const days = new Set(timestamps.map((ts) => ts.slice(0, 10)));
    if (days.size === 0) return 0;
    let streak = 0;
    const cursor = new Date();
    for (let i = 0; i < 365; i++) {
      const key = cursor.toISOString().slice(0, 10);
      if (days.has(key)) {
        streak += 1;
        cursor.setDate(cursor.getDate() - 1);
      } else if (i === 0) {
        cursor.setDate(cursor.getDate() - 1);
      } else {
        break;
      }
    }
    return Math.max(streak, 1);
  }

  async function runGitHubFlush(overrideConfig?: GitHubConfig) {
    const cfg = overrideConfig ?? githubConfig;
    if (!cfg.token.trim()) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    setGitHubSyncing(true);
    setGitHubLastError(null);
    setGitHubPrForbidden(false);
    try {
      const res = await flushGitQueue(cfg);
      setGitHubQueue(res.remainingQueue);
      setGitHubConfig(loadGitHubConfig());
      if (res.lastError) {
        setGitHubLastError(res.lastError);
        setGitHubIsTokenError(Boolean(res.isTokenError));
        setGitHubPrForbidden(Boolean(res.isPrForbidden));
      } else {
        setGitHubIsTokenError(false);
        setGitHubPrForbidden(false);
      }
    } finally {
      setGitHubSyncing(false);
    }
  }

  useEffect(() => {
    void loadGitQueue().then((items) => setGitHubQueue(items));
    const onOnline = () => {
      setIsOnline(true);
      const latestCfg = loadGitHubConfig();
      if (latestCfg.token.trim()) {
        void runGitHubFlush(latestCfg);
      }
    };
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedCompany, setSelectedCompany] = useState<string>('All');
  const [activeSqlDialect, setActiveSqlDialect] = useState<SqlDialect>('postgresql');

  useEffect(() => {
    void loadPracticeState().then((loaded) => {
      setState(loaded);
      setHydrated(true);
    });
  }, []);

  useEffect(() => {
    const preset = applyThemeAttributes(state.settings.themeId, state.settings.editorTheme);
    saveStoredThemePreference({
      themeId: preset.id,
      editorTheme: state.settings.editorTheme,
    });
  }, [state.settings.themeId, state.settings.editorTheme]);

  useEffect(() => {
    if (!hydrated) return;
    scheduleDebouncedPersist(state, 400);
  }, [state, hydrated]);

  function navigate(target: RouteId) {
    setRetryMode(false);
    setRoute(target);
    setMobileMenuOpen(false);
    if (target !== 'workspace') {
      setPlanContext(null);
      persistWorkspaceContext(null, null);
    }
  }

  function openProblem(
    problemId: string,
    asRetry = false,
    nextPlanContext?: PlanContext | null
  ) {
    if (!PROBLEMS_BY_ID[problemId]) return;
    if (route !== 'workspace') setPrevRoute(route);
    const resolvedPlanContext =
      nextPlanContext !== undefined
        ? nextPlanContext
        : route === 'workspace'
        ? planContext
        : null;
    setPlanContext(resolvedPlanContext);
    setActiveProblemId(problemId);
    const p = PROBLEMS_BY_ID[problemId];
    setActiveSqlDialect(loadProblemDialect(problemId, p?.defaultDialect ?? 'postgresql'));
    setRetryMode(asRetry);
    setRoute('workspace');
    setMobileMenuOpen(false);
    persistWorkspaceContext(problemId, resolvedPlanContext);
  }

  function updateState(updater: (prev: PracticeState) => PracticeState) {
    setState((prev) => updater(prev));
  }

  function handleToggleBookmark(id: string) {
    updateState((prev) => ({
      ...prev,
      bookmarks: prev.bookmarks.includes(id)
        ? prev.bookmarks.filter((b) => b !== id)
        : [...prev.bookmarks, id],
    }));
  }

  function getDraftKey(problemId: string, dialect?: SqlDialect): string {
    const p = PROBLEMS_BY_ID[problemId];
    if (!p?.dialects || !dialect) return problemId;
    const def = p.defaultDialect ?? 'postgresql';
    return dialect === def ? problemId : `${problemId}::${dialect}`;
  }

  function handleCodeChange(problemId: string, newCode: string, dialect?: SqlDialect) {
    const key = getDraftKey(problemId, dialect);
    updateState((prev) => ({
      ...prev,
      drafts: { ...prev.drafts, [key]: newCode },
    }));
  }

  function handleToggleRubricCheck(problemId: string, itemId: string) {
    updateState((prev) => {
      const existing = prev.rubricChecks[problemId] ?? {};
      return {
        ...prev,
        rubricChecks: {
          ...prev.rubricChecks,
          [problemId]: { ...existing, [itemId]: !existing[itemId] },
        },
      };
    });
  }

  function handleSetStatus(problemId: string, nextStatus: ProblemStatus) {
    const now = new Date().toISOString();
    const todayKey = getLocalDateKey();
    const kolkataKey = getKolkataDateKey();
    const prob = PROBLEMS_BY_ID[problemId];
    if (prob) {
      const sec = trackToStreakSection(prob.track);
      if (nextStatus === 'solved') {
        updateStreaks((sPrev) => recordSectionCompletion(sPrev, sec, problemId, kolkataKey));
      } else {
        updateStreaks((sPrev) => removeSectionCompletion(sPrev, sec, problemId, kolkataKey));
      }
    }
    updateState((prev) => {
      const nextCompletedDates =
        nextStatus === 'solved' && problemId.startsWith('SDE-')
          ? Array.from(new Set([...(prev.seniorDeCompletedDates ?? []), todayKey])).slice(-400)
          : prev.seniorDeCompletedDates ?? [];
      return {
        ...prev,
        statuses: { ...prev.statuses, [problemId]: nextStatus },
        seniorDeCompletedDates: nextCompletedDates,
        activityTimestamps:
          nextStatus !== 'unattempted'
            ? [...prev.activityTimestamps, now].slice(-1000)
            : prev.activityTimestamps,
        updatedAt: now,
      };
    });
  }

  function handleSwapSeniorDeRound() {
    updateState((prev) => {
      const nextOffset = (prev.seniorDeSwapOffset ?? 0) + 1;
      try {
        window.localStorage.setItem(
          'practice_senior_de_v1',
          JSON.stringify({
            dateKey: getLocalDateKey(),
            swapOffset: nextOffset,
            completedDates: prev.seniorDeCompletedDates ?? [],
          })
        );
      } catch {
        // Ignore storage errors
      }
      return { ...prev, seniorDeSwapOffset: nextOffset };
    });
  }

  function handleSwapDaySeniorDe(day: number, currentSeniorId: string) {
    const nextSeniorId = getNextSwappableSeniorDeId(currentSeniorId, day);
    updateState((prev) => ({
      ...prev,
      seniorDeDaySwaps: { ...(prev.seniorDeDaySwaps ?? {}), [day]: nextSeniorId },
    }));
  }

  function handleRecordSubmission(sub: Omit<SubmissionRecord, 'id' | 'createdAt'>, solved: boolean) {
    const now = new Date().toISOString();
    const todayKey = getLocalDateKey();
    const record: SubmissionRecord = {
      ...sub,
      id: `sub-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      createdAt: now,
    };

    updateState((prev) => {
      const currentStatus = prev.statuses[sub.problemId] ?? 'unattempted';
      const nextStatus = solved ? 'solved' : currentStatus === 'solved' ? 'solved' : 'attempted';
      const nextRevision = solved
        ? prev.revisionQueue.filter((id) => id !== sub.problemId)
        : prev.revisionQueue.includes(sub.problemId)
        ? prev.revisionQueue
        : [sub.problemId, ...prev.revisionQueue];
      const nextCompletedDates =
        solved && sub.track === 'Senior DE'
          ? Array.from(new Set([...(prev.seniorDeCompletedDates ?? []), todayKey])).slice(-400)
          : prev.seniorDeCompletedDates ?? [];

      if (solved && sub.track === 'Senior DE') {
        try {
          window.localStorage.setItem(
            'practice_senior_de_v1',
            JSON.stringify({
              dateKey: todayKey,
              swapOffset: prev.seniorDeSwapOffset ?? 0,
              completedDates: nextCompletedDates,
            })
          );
        } catch {
          // Ignore storage errors
        }
      }

      return {
        ...prev,
        statuses: { ...prev.statuses, [sub.problemId]: nextStatus },
        revisionQueue: nextRevision,
        seniorDeCompletedDates: nextCompletedDates,
        submissions: [record, ...prev.submissions].slice(0, 500),
        activityTimestamps: [...prev.activityTimestamps, now].slice(-1000),
        updatedAt: now,
      };
    });
    if (solved && retryMode) {
      setRetryMode(false);
    }

    // Auto-queue accepted/solved submission for GitHub Sync (`dataforge_git_queue_v1`)
    if (solved) {
      updateStreaks((sPrev) =>
        recordSectionCompletion(sPrev, trackToStreakSection(sub.track), sub.problemId, getKolkataDateKey())
      );
      const prob = PROBLEMS_BY_ID[sub.problemId];
      const nextSolvedMap = { ...state.statuses, [sub.problemId]: 'solved' as const };
      const solvedCount = ALL_PROBLEMS.filter((p) => nextSolvedMap[p.id] === 'solved').length;
      const streakDays = computeCurrentStreakDays([...state.activityTimestamps, now]);
      const statusLabel: GitQueueItem['status'] =
        sub.status === 'Validated' || sub.status === 'Self-Evaluated'
          ? sub.status
          : 'Accepted';
      void enqueueGitCommit({
        problemId: sub.problemId,
        problemTitle: prob?.title ?? sub.problemId,
        track: sub.track,
        day: planContext?.day ?? state.activeDay,
        dialect: sub.dialect,
        code: sub.code,
        status: statusLabel,
        solvedCount,
        totalProblems: ALL_PROBLEMS.length,
        streakDays,
      }).then((updatedQueue) => {
        setGitHubQueue(updatedQueue);
        const cfg = loadGitHubConfig();
        if (cfg.token.trim() && (typeof navigator === 'undefined' || navigator.onLine)) {
          void runGitHubFlush(cfg);
        }
      });
    }
  }

  function handleAddComment(problemId: string, text: string) {
    const now = new Date().toISOString();
    updateState((prev) => {
      const existing = prev.discussions[problemId] ?? [];
      return {
        ...prev,
        discussions: {
          ...prev.discussions,
          [problemId]: [
            { id: `c-${Date.now()}`, author: 'You', text, createdAt: now },
            ...existing,
          ],
        },
      };
    });
  }

  function handleSaveMockScore(rec: Omit<MockScoreRecord, 'id' | 'completedAt'>) {
    const now = new Date().toISOString();
    updateState((prev) => ({
      ...prev,
      mockScores: [
        { ...rec, id: `mock-${Date.now()}`, completedAt: now },
        ...prev.mockScores,
      ],
      activityTimestamps: [...prev.activityTimestamps, now].slice(-1000),
    }));
  }

  function handleUpdateSettings(patch: Partial<UserSettings>) {
    updateState((prev) => {
      const nextThemeId = patch.themeId ?? prev.settings.themeId;
      const preset = getThemePreset(nextThemeId);
      const nextEditorTheme = patch.editorTheme ?? prev.settings.editorTheme;
      return {
        ...prev,
        settings: {
          ...prev.settings,
          ...patch,
          themeId: preset.id,
          theme: preset.mode,
          editorTheme: nextEditorTheme,
        },
      };
    });
  }

  function handleExportJson() {
    const blob = new Blob([exportPracticeBackupJson(state)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dataforge-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setLastBackupAt(new Date().toISOString());
  }

  function handleImportJson(raw: string) {
    const parsed = parsePracticeBackupJson(raw);
    setState(parsed);
    setSectionStreaks(loadSectionStreaksState());
    setReadingState(loadMorningReadingState());
  }

  async function handleResetAll() {
    const fresh = await resetPracticeStorage();
    setState(fresh);
  }

  const activeDayPlan = getSprintDay(state.activeDay);
  const activeDayQueue = getSprintDayQueue(activeDayPlan, state.seniorDeDaySwaps);
  const activeDaySolved = activeDayQueue.filter((id) => state.statuses[id] === 'solved').length;

  const todayKey = getLocalDateKey();
  const seniorDeSwapOffset = state.seniorDeSwapOffset ?? 0;
  const seniorDeCompletedDates = state.seniorDeCompletedDates ?? [];
  const todaySeniorDe = getDailySeniorDeProblem(todayKey, seniorDeSwapOffset);
  const pairedTodaySeniorId = getEffectiveSeniorDeIdForDay(activeDayPlan, state.seniorDeDaySwaps);
  const seniorDeDailyDone =
    seniorDeCompletedDates.includes(todayKey) ||
    state.statuses[todaySeniorDe.id] === 'solved' ||
    state.statuses[pairedTodaySeniorId] === 'solved';
  const sidebarCollapsed = Boolean(state.sidebarCollapsed);

  const activeProblem = PROBLEMS_BY_ID[activeProblemId] ?? ALL_PROBLEMS[0];
  const activePlanIndex = planContext ? planContext.queue.indexOf(activeProblem.id) : -1;
  const isInActivePlan = Boolean(planContext && activePlanIndex >= 0);
  const siblingList = PROBLEMS_BY_TRACK[activeProblem.track];
  const siblingIdx = siblingList.findIndex((p) => p.id === activeProblem.id);

  const bookmarkedProblems = useMemo(
    () => ALL_PROBLEMS.filter((p) => state.bookmarks.includes(p.id)),
    [state.bookmarks]
  );

  const companyFilteredProblems = useMemo(
    () =>
      selectedCompany === 'All'
        ? ALL_PROBLEMS
        : ALL_PROBLEMS.filter((p) => p.companies.includes(selectedCompany)),
    [selectedCompany]
  );

  const renderSidebarContent = (collapsed: boolean) => (
    <div className="flex h-full flex-col bg-[var(--bg-sidebar)] text-[var(--text-secondary)]">
      <div className={`flex h-12 items-center border-b border-[var(--border-subtle)] ${collapsed ? 'justify-center px-2' : 'justify-between px-4'}`}>
        {!collapsed && (
          <button
            type="button"
            onClick={() => navigate('home')}
            className="text-base font-semibold tracking-tight text-[var(--text-primary)] whitespace-nowrap cursor-pointer"
          >
            Practice
          </button>
        )}
        <button
          type="button"
          onClick={() => updateState((prev) => ({ ...prev, sidebarCollapsed: !prev.sidebarCollapsed }))}
          className="hidden lg:inline-flex rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-panel-hover)] hover:text-[var(--text-primary)] cursor-pointer"
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="rounded p-1 lg:hidden hover:bg-[var(--bg-panel-hover)] cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <nav className="flex-1 overflow-y-auto px-2 py-2 space-y-0.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = route === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.id)}
              title={collapsed ? item.label : undefined}
              className={`flex w-full items-center ${collapsed ? 'justify-center px-1.5' : 'justify-between px-2.5'} gap-2 rounded py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-[var(--bg-panel)] text-[var(--accent)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-panel-hover)] hover:text-[var(--text-primary)]'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon className="h-3.5 w-3.5 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </span>
              {!collapsed && item.id === 'today' && (
                <span className="font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
                  {activeDaySolved}/9
                </span>
              )}
              {!collapsed && item.id === 'senior-de' && (
                <span
                  className={`font-mono text-[10px] tabular-nums ${
                    seniorDeDailyDone ? 'text-[var(--status-pass)] font-semibold' : 'text-[var(--text-muted)]'
                  }`}
                >
                  {seniorDeDailyDone ? '1/1' : '0/1'}
                </span>
              )}
              {!collapsed && item.id === 'revision' && state.revisionQueue.length > 0 && (
                <span className="font-mono text-[10px] text-[var(--diff-medium)] tabular-nums">
                  {state.revisionQueue.length}
                </span>
              )}
            </button>
          );
        })}
      </nav>
      {!collapsed && (
        <div className="border-t border-[var(--border-subtle)] px-4 py-2.5 text-[11px] text-[var(--text-muted)]">
          {SPRINT_30_DAYS.length} Days · {ALL_PROBLEMS.length} Problems
        </div>
      )}
    </div>
  );

  // Full-bleed Workspace Mode
  if (route === 'workspace') {
    return (
      <div className="h-dvh w-full overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
        <OfflineErrorBoundary
          scope={`workspace:${activeProblem.id}`}
          resetKey={activeProblem.id}
          onGoHome={() => navigate('home')}
        >
          <ProblemWorkspace
          key={activeProblem.id}
          problem={activeProblem}
          activeDialect={activeSqlDialect}
          onDialectChange={(d) => {
            saveProblemDialect(activeProblem.id, d);
            setActiveSqlDialect(d);
          }}
          code={
            state.drafts[getDraftKey(activeProblem.id, activeSqlDialect)] ??
            activeProblem.dialects?.[activeSqlDialect]?.starterCode ??
            activeProblem.starterCode
          }
          status={state.statuses[activeProblem.id] ?? 'unattempted'}
          bookmarked={state.bookmarks.includes(activeProblem.id)}
          solutionUnlocked={state.solutionUnlocked.includes(activeProblem.id)}
          hideSolutionForRetry={retryMode}
          rubricChecks={state.rubricChecks[activeProblem.id] ?? {}}
          submissions={state.submissions.filter((s) => s.problemId === activeProblem.id)}
          comments={state.discussions[activeProblem.id] ?? []}
          settings={state.settings}
          planContext={isInActivePlan ? planContext : null}
          onBack={() => navigate(prevRoute)}
          onPrev={
            isInActivePlan && planContext
              ? activePlanIndex > 0
                ? () => openProblem(planContext.queue[activePlanIndex - 1], false, planContext)
                : undefined
              : siblingIdx > 0
              ? () => openProblem(siblingList[siblingIdx - 1].id, false, null)
              : undefined
          }
          onNext={
            isInActivePlan && planContext
              ? activePlanIndex < planContext.queue.length - 1
                ? () => openProblem(planContext.queue[activePlanIndex + 1], false, planContext)
                : undefined
              : siblingIdx >= 0 && siblingIdx < siblingList.length - 1
              ? () => openProblem(siblingList[siblingIdx + 1].id, false, null)
              : undefined
          }
          onNextDay={
            isInActivePlan && planContext && planContext.day < SPRINT_30_DAYS.length
              ? () => {
                  const nextDayNum = planContext.day + 1;
                  const nextPlan = getSprintDay(nextDayNum);
                  const nextQueue = getSprintDayQueue(nextPlan, state.seniorDeDaySwaps);
                  updateState((prev) => ({ ...prev, activeDay: nextDayNum }));
                  openProblem(nextQueue[0], false, { day: nextDayNum, queue: nextQueue });
                }
              : undefined
          }
          onBackToToday={
            isInActivePlan && planContext
              ? () => {
                  updateState((prev) => ({ ...prev, activeDay: planContext.day }));
                  navigate('today');
                }
              : undefined
          }
          onCodeChange={(val) => handleCodeChange(activeProblem.id, val, activeSqlDialect)}
          onSaveDraft={(val) => handleCodeChange(activeProblem.id, val, activeSqlDialect)}
          onResetDraft={() =>
            updateState((prev) => {
              const nextDrafts = { ...prev.drafts };
              delete nextDrafts[getDraftKey(activeProblem.id, activeSqlDialect)];
              return { ...prev, drafts: nextDrafts };
            })
          }
          onToggleBookmark={() => handleToggleBookmark(activeProblem.id)}
          onUnlockSolution={() =>
            updateState((prev) => ({
              ...prev,
              solutionUnlocked: prev.solutionUnlocked.includes(activeProblem.id)
                ? prev.solutionUnlocked
                : [...prev.solutionUnlocked, activeProblem.id],
            }))
          }
          onToggleRubricCheck={(itemId) => handleToggleRubricCheck(activeProblem.id, itemId)}
          onRecordSubmission={handleRecordSubmission}
          savedComplexity={state.complexityAttempts?.[activeProblem.id]}
          onSaveComplexity={(attempt) =>
            updateState((prev) => ({
              ...prev,
              complexityAttempts: {
                ...(prev.complexityAttempts ?? {}),
                [activeProblem.id]: attempt,
              },
            }))
          }
          onAddComment={(text) => handleAddComment(activeProblem.id, text)}
          />
        </OfflineErrorBoundary>
        <OfflineIndicator />
        <SwUpdateBanner />
      </div>
    );
  }

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 border-r border-[var(--border-subtle)] transition-all duration-150 ${
          sidebarCollapsed ? 'w-[56px]' : 'w-[228px]'
        }`}
      >
        {renderSidebarContent(sidebarCollapsed)}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-[240px] max-w-[80vw] border-r border-[var(--border-subtle)]">
            {renderSidebarContent(false)}
          </div>
          <div
            className="flex-1 bg-black/60"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      {/* Main Column */}
      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
        <header className="flex h-12 shrink-0 items-center justify-between gap-4 border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-panel-hover)] lg:hidden cursor-pointer"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="truncate text-sm font-medium text-[var(--text-primary)]">
              {NAV_ITEMS.find((i) => i.id === route)?.label ?? 'Practice'}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {(route !== 'home' || Boolean(githubConfig.token.trim())) && (
              <GitHubStatusPill
                hasToken={Boolean(githubConfig.token.trim())}
                pendingCount={githubQueue.length}
                online={isOnline}
                isTokenError={githubIsTokenError}
                isSyncing={githubSyncing}
                onClick={() => {
                  navigate('settings');
                  setTimeout(() => {
                    document.getElementById('settings-github-sync')?.scrollIntoView({ behavior: 'smooth' });
                  }, 60);
                }}
              />
            )}
            <AccountAvatarMenu
              session={authSession}
              onSaveSession={setAuthSession}
              onOpenAccountSettings={() => {
                navigate('settings');
                setTimeout(() => {
                  document.getElementById('settings-account')?.scrollIntoView({ behavior: 'smooth' });
                }, 60);
              }}
            />
            <ThemePickerPopover
              themeId={state.settings.themeId}
              editorTheme={state.settings.editorTheme}
              onSelectTheme={(id) => {
                const preset = getThemePreset(id);
                handleUpdateSettings({ themeId: preset.id, theme: preset.mode });
              }}
              onSelectEditorTheme={(mode) => handleUpdateSettings({ editorTheme: mode })}
            />
            <button
              type="button"
              onClick={() => {
                const nextId =
                  activeDayQueue.find((id) => state.statuses[id] !== 'solved') ??
                  activeDayQueue[0];
                openProblem(nextId, false, { day: activeDayPlan.day, queue: activeDayQueue });
              }}
              className="rounded bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Day {state.activeDay} · {activeDaySolved}/9
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="mx-auto max-w-[1280px]">
            <OfflineErrorBoundary
              scope={`route:${route}`}
              resetKey={route}
              onGoHome={() => navigate('home')}
            >
            {route === 'home' && (
              <HomeView
                activeDay={state.activeDay}
                statuses={state.statuses}
                seniorDeDaySwaps={state.seniorDeDaySwaps}
                readingState={readingState}
                sectionStreaks={sectionStreaks}
                onPickAnotherReading={handlePickAnotherReading}
                onToggleReadingRead={handleToggleReadingRead}
                onNavigate={navigate}
                onOpenProblem={(id, ctx) => openProblem(id, false, ctx ?? null)}
                onSelectDay={(day) => updateState((prev) => ({ ...prev, activeDay: day }))}
              />
            )}

            {route === 'problems' && (
              <div className="space-y-4">
                <div>
                  <h1 className="text-lg font-semibold text-[var(--text-primary)]">Problems</h1>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    All {ALL_PROBLEMS.length} coding, modeling, system design, production DE, and Senior DE problems.
                  </p>
                </div>
                <ProblemTable
                  problems={ALL_PROBLEMS}
                  statuses={state.statuses}
                  bookmarks={state.bookmarks}
                  revisionQueue={state.revisionQueue}
                  onOpenProblem={(id) => openProblem(id, false, null)}
                  onToggleBookmark={handleToggleBookmark}
                  showSourceTag
                />
              </div>
            )}

            {route === 'today' && (
              <TodayPracticeView
                activeDay={state.activeDay}
                statuses={state.statuses}
                bookmarks={state.bookmarks}
                updatedAt={state.updatedAt}
                seniorDeDaySwaps={state.seniorDeDaySwaps}
                onSelectDay={(day) => updateState((prev) => ({ ...prev, activeDay: day }))}
                onSetStatus={handleSetStatus}
                onSwapDaySeniorDe={handleSwapDaySeniorDe}
                onOpenProblem={(id, ctx) => openProblem(id, false, ctx ?? null)}
                onToggleBookmark={handleToggleBookmark}
                onOpenProjects={() => navigate('projects')}
              />
            )}

            {route === 'study-plans' && (
              <StudyPlansView
                statuses={state.statuses}
                seniorDeDaySwaps={state.seniorDeDaySwaps}
                onSelectDay={(day) => updateState((prev) => ({ ...prev, activeDay: day }))}
                onNavigate={navigate}
                onOpenProblem={(id, ctx) => openProblem(id, false, ctx ?? null)}
              />
            )}

            {route === 'senior-de' && (
              <SeniorDeView
                statuses={state.statuses}
                bookmarks={state.bookmarks}
                swapOffset={seniorDeSwapOffset}
                completedDates={seniorDeCompletedDates}
                streakBadge={renderStreakPill('seniorDe')}
                onSwapRound={handleSwapSeniorDeRound}
                onOpenProblem={(id) => openProblem(id)}
                onToggleBookmark={handleToggleBookmark}
              />
            )}

            {route === 'sql' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h1 className="text-lg font-semibold text-[var(--text-primary)]">SQL</h1>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">
                      {PROBLEMS_BY_TRACK.SQL.length} executable problems verified against preloaded DuckDB-WASM / sql.js tables with strict row/column/float diffing.
                    </p>
                  </div>
                  {renderStreakPill('sql')}
                </div>
                <ProblemTable
                  problems={PROBLEMS_BY_TRACK.SQL}
                  statuses={state.statuses}
                  bookmarks={state.bookmarks}
                  revisionQueue={state.revisionQueue}
                  fixedTrack="SQL"
                  onOpenProblem={(id) => openProblem(id)}
                  onToggleBookmark={handleToggleBookmark}
                />
              </div>
            )}

            {route === 'python' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h1 className="text-lg font-semibold text-[var(--text-primary)]">Python</h1>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">
                      {PROBLEMS_BY_TRACK.Python.length} Data Engineering Python challenges run locally via on-demand Pyodide.
                    </p>
                  </div>
                  {renderStreakPill('python')}
                </div>
                <ProblemTable
                  problems={PROBLEMS_BY_TRACK.Python}
                  statuses={state.statuses}
                  bookmarks={state.bookmarks}
                  revisionQueue={state.revisionQueue}
                  fixedTrack="Python"
                  onOpenProblem={(id) => openProblem(id)}
                  onToggleBookmark={handleToggleBookmark}
                />
              </div>
            )}

            {route === 'dsa' && (
              <DsaRoadmapView
                statuses={state.statuses}
                streakBadge={renderStreakPill('dsa')}
                onOpenProblem={(id) => openProblem(id)}
              />
            )}

            {route === 'pyspark' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h1 className="text-lg font-semibold text-[var(--text-primary)]">PySpark</h1>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">
                      {PROBLEMS_BY_TRACK.PySpark.length} PySpark transformation problems validated with the local PySpark Logical Simulator.
                    </p>
                  </div>
                  {renderStreakPill('pyspark')}
                </div>
                <ProblemTable
                  problems={PROBLEMS_BY_TRACK.PySpark}
                  statuses={state.statuses}
                  bookmarks={state.bookmarks}
                  revisionQueue={state.revisionQueue}
                  fixedTrack="PySpark"
                  onOpenProblem={(id) => openProblem(id)}
                  onToggleBookmark={handleToggleBookmark}
                />
              </div>
            )}

            {route === 'modeling' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h1 className="text-lg font-semibold text-[var(--text-primary)]">Data Modelling</h1>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">
                      {PROBLEMS_BY_TRACK['Data Modelling'].length} dimensional, SCD2, Data Vault, and ledger scenarios with rubric self-eval, DDL editor, and ER diagrams.
                    </p>
                  </div>
                  {renderStreakPill('modeling')}
                </div>
                <ProblemTable
                  problems={PROBLEMS_BY_TRACK['Data Modelling']}
                  statuses={state.statuses}
                  bookmarks={state.bookmarks}
                  revisionQueue={state.revisionQueue}
                  fixedTrack="Data Modelling"
                  onOpenProblem={(id) => openProblem(id)}
                  onToggleBookmark={handleToggleBookmark}
                />
              </div>
            )}

            {route === 'system-design' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h1 className="text-lg font-semibold text-[var(--text-primary)]">System Design</h1>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">
                      {PROBLEMS_BY_TRACK['System Design'].length} high-scale Data Engineering architecture designs scored with the 13-point checklist and reference diagrams.
                    </p>
                  </div>
                  {renderStreakPill('design')}
                </div>
                <ProblemTable
                  problems={PROBLEMS_BY_TRACK['System Design']}
                  statuses={state.statuses}
                  bookmarks={state.bookmarks}
                  revisionQueue={state.revisionQueue}
                  fixedTrack="System Design"
                  onOpenProblem={(id) => openProblem(id)}
                  onToggleBookmark={handleToggleBookmark}
                />
              </div>
            )}

            {route === 'projects' && (
              <ProjectsCatalogView
                projectTaskChecks={state.projectTaskChecks ?? {}}
                onToggleTask={(projectId, taskIndex) =>
                  updateState((prev) => {
                    const existing = prev.projectTaskChecks ?? {};
                    const projMap = { ...(existing[projectId] ?? {}) };
                    projMap[taskIndex] = !projMap[taskIndex];
                    return {
                      ...prev,
                      projectTaskChecks: { ...existing, [projectId]: projMap },
                      activityTimestamps: projMap[taskIndex]
                        ? [...prev.activityTimestamps, new Date().toISOString()].slice(-1000)
                        : prev.activityTimestamps,
                    };
                  })
                }
              />
            )}

            {route === 'ai-genai' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h1 className="text-lg font-semibold text-[var(--text-primary)]">AI / GenAI</h1>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">
                      {PROBLEMS_BY_TRACK['AI / GenAI'].length} progressive AI &amp; Agentic Engineering questions (AI-001 to AI-030) calibrated to Apple AiDP, Forward Deployed Engineer – AI, and Salesforce Agentforce roles.
                    </p>
                  </div>
                  {renderStreakPill('ai')}
                </div>
                <ProblemTable
                  problems={PROBLEMS_BY_TRACK['AI / GenAI']}
                  statuses={state.statuses}
                  bookmarks={state.bookmarks}
                  revisionQueue={state.revisionQueue}
                  fixedTrack="AI / GenAI"
                  onOpenProblem={(id) => openProblem(id)}
                  onToggleBookmark={handleToggleBookmark}
                />
              </div>
            )}

            {route === 'morning-reading' && (
              <MorningReadingPageView
                readingState={readingState}
                sectionStreaks={sectionStreaks}
                onPickAnother={handlePickAnotherReading}
                onResetPick={handleResetReadingPick}
                onToggleRead={handleToggleReadingRead}
                onChangePriority={handleChangeReadingPriority}
                onChangeCategory={handleChangeReadingCategory}
                onUpdateNote={handleUpdateReadingNote}
              />
            )}

            {route === 'data-engineering' && (
              <DataEngineeringView
                statuses={state.statuses}
                bookmarks={state.bookmarks}
                knowledgeReviewed={state.knowledgeReviewed}
                streakBadge={renderStreakPill('other')}
                onOpenProblem={(id) => openProblem(id)}
                onToggleBookmark={handleToggleBookmark}
                onToggleKnowledgeReviewed={(id) =>
                  updateState((prev) => ({
                    ...prev,
                    knowledgeReviewed: prev.knowledgeReviewed.includes(id)
                      ? prev.knowledgeReviewed.filter((x) => x !== id)
                      : [...prev.knowledgeReviewed, id],
                  }))
                }
              />
            )}

            {route === 'company-questions' && (
              <div className="space-y-4">
                <div>
                  <h1 className="text-lg font-semibold text-[var(--text-primary)]">Company Questions</h1>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    Filter by target employer with strict source provenance tags (Candidate-Reported, Common Pattern, AI-Generated Practice).
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(['All', ...TARGET_COMPANIES] as const).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setSelectedCompany(c)}
                      className={`rounded border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                        selectedCompany === c
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
                <ProblemTable
                  problems={companyFilteredProblems}
                  statuses={state.statuses}
                  bookmarks={state.bookmarks}
                  revisionQueue={state.revisionQueue}
                  fixedCompany={selectedCompany === 'All' ? undefined : selectedCompany}
                  showSourceTag
                  onOpenProblem={(id) => openProblem(id)}
                  onToggleBookmark={handleToggleBookmark}
                />
              </div>
            )}

            {route === 'mock-interviews' && (
              <MockInterviewsView
                mockScores={state.mockScores}
                onSaveMockScore={handleSaveMockScore}
                onOpenProblem={(id) => openProblem(id)}
              />
            )}

            {route === 'bookmarks' && (
              <div className="space-y-4">
                <div>
                  <h1 className="text-lg font-semibold text-[var(--text-primary)]">Bookmarks</h1>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    {bookmarkedProblems.length} saved problem(s) persisted locally in IndexedDB.
                  </p>
                </div>
                <ProblemTable
                  problems={bookmarkedProblems}
                  statuses={state.statuses}
                  bookmarks={state.bookmarks}
                  revisionQueue={state.revisionQueue}
                  onOpenProblem={(id) => openProblem(id)}
                  onToggleBookmark={handleToggleBookmark}
                />
              </div>
            )}

            {route === 'revision' && (
              <RevisionView
                revisionQueue={state.revisionQueue}
                statuses={state.statuses}
                submissions={state.submissions}
                onRetryProblem={(id) => openProblem(id, true)}
                onRemoveFromQueue={(id) =>
                  updateState((prev) => ({
                    ...prev,
                    revisionQueue: prev.revisionQueue.filter((x) => x !== id),
                  }))
                }
              />
            )}

            {route === 'progress' && (
              <ProgressView
                statuses={state.statuses}
                submissions={state.submissions}
                activityTimestamps={state.activityTimestamps}
                sectionStreaks={sectionStreaks}
                completedSprintItems={SPRINT_30_DAYS.reduce(
                  (acc, d) =>
                    acc +
                    getSprintDayQueue(d, state.seniorDeDaySwaps).filter(
                      (id) => state.statuses[id] === 'solved'
                    ).length,
                  0
                )}
                onOpenProblem={(id) => openProblem(id)}
              />
            )}

            {route === 'settings' && (
              <SettingsView
                state={state}
                authSession={authSession}
                githubConfig={githubConfig}
                githubQueue={githubQueue}
                githubSyncing={githubSyncing}
                githubLastError={githubLastError}
                githubPrForbidden={githubPrForbidden}
                onSaveAuthSession={setAuthSession}
                onSaveGitHubConfig={(next) => {
                  const saved = saveGitHubConfig(next);
                  setGitHubConfig(saved);
                  if (!saved.token.trim()) setGitHubIsTokenError(false);
                }}
                onDisconnectGitHub={() => {
                  const reset = disconnectGitHubConfig();
                  setGitHubConfig(reset);
                  setGitHubIsTokenError(false);
                  setGitHubPrForbidden(false);
                  setGitHubLastError(null);
                }}
                onSyncGitHubQueue={() => void runGitHubFlush()}
                onRetryGitHubDirectPush={() => {
                  const directCfg = saveGitHubConfig({ ...githubConfig, commitMode: 'direct' });
                  setGitHubConfig(directCfg);
                  void runGitHubFlush(directCfg);
                }}
                onUpdateSettings={handleUpdateSettings}
                onExportJson={handleExportJson}
                onImportJson={handleImportJson}
                onResetAll={() => void handleResetAll()}
              />
            )}
            </OfflineErrorBoundary>
          </div>
        </main>
      </div>
      <OfflineIndicator />
      <SwUpdateBanner />
    </div>
  );
}
