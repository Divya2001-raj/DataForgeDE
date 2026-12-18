import React, { useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ALL_QUESTIONS, QUESTIONS_BY_TRACK } from '../data/questions';
import {
  CompanyRoleId,
  GOOGLE_REAL_QUESTIONS,
} from '../data/companyWise';
import { getCompanyRoleMcqs } from '../data/companyWiseMcqs';
import { GOOGLE_DE_16_STAGES } from '../data/careerTracks';
import { STUDY_PLAN_TASKS } from '../data/studyPlan';
import { TRACKS } from '../data/tracks';
import { getResolvedQuestionStatus } from '../utils/storage';
import { useAvatarAsset } from '../hooks/useAvatarAsset';
import { ShutdownSprintCard } from './ShutdownSprintCard';
import {
  Question,
  ShutdownSprintState,
  Sm2ReviewItem,
  StudyConfidenceTag,
  TrackId,
  UserProgressState,
} from '../types/platform';
import {
  Bookmark,
  CalendarClock,
  CalendarDays,
  Camera,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Compass,
  Database,
  Flame,
  Gauge,
  MoreVertical,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Target,
  Terminal,
  TrendingUp,
  Upload,
} from 'lucide-react';

interface DashboardViewProps {
  progress: UserProgressState;
  activeTrackId: TrackId;
  activeBankPage: number;
  onSelectTrack: (
    trackId: TrackId,
    options?: { preservePage?: boolean; confidence?: StudyConfidenceTag }
  ) => void;
  onSelectStudyHorizon: (horizon: 30 | 60 | 90) => void;
  onOpenStudyPlan: () => void;
  onOpenCalendar: () => void;
  onOpenCompanyWiseRole: (
    roleId: CompanyRoleId,
    sectionId?: 'all' | 'role-related' | '100-mcqs'
  ) => void;
  onOpenRoleMcqs: (roleId: CompanyRoleId) => void;
  onOpenCareerTracks: (subTab?: 'tier1' | 'google-de' | 'google-ce') => void;
  onOpenQuestion: (
    question: Question,
    sourceTab?: 'bank' | 'leetneet' | 'companywise',
    mode?: 'solve' | 'learn'
  ) => void;
  onOpenAssessments: () => void;
  onLaunchWeakSpotMock: (weakTrackIds: TrackId[]) => void;
  onStartSm2Review: (item: Sm2ReviewItem) => void;
  onOpenTrackerNotes: () => void;
  onOpenQuests?: () => void;
  shutdownSprint: ShutdownSprintState;
  onToggleSprintItem: (itemId: string) => void;
  onChangeSprintDay: (dayNumber: number) => void;
  onOpenShutdownSprint: () => void;
  onStartTimedMock?: () => void;
  onOpenCarlBank?: () => void;
}

interface TrackRoundOption {
  id: string;
  label: string;
  shortTrackId?: TrackId;
  actionType: 'track' | 'career' | 'mcqs';
  careerTab?: 'tier1' | 'google-de' | 'google-ce';
}

const TRACK_ROUND_OPTIONS: TrackRoundOption[] = [
  {
    id: 'round-1',
    label: 'Round 1 · SQL & Optimization (200+)',
    shortTrackId: 'sql',
    actionType: 'track',
  },
  {
    id: 'round-2',
    label: 'Round 2 · Python & DSA / LeetNeet',
    shortTrackId: 'python',
    actionType: 'track',
  },
  {
    id: 'round-3',
    label: 'Round 3 · PySpark & Internals',
    shortTrackId: 'pyspark',
    actionType: 'track',
  },
  {
    id: 'round-4',
    label: 'Round 4 · Data Modeling & Warehousing',
    shortTrackId: 'modeling',
    actionType: 'track',
  },
  {
    id: 'round-5',
    label: 'Round 5 · Google DE 16-Stage & Cloud AI',
    actionType: 'career',
    careerTab: 'google-de',
  },
  {
    id: 'round-6',
    label: 'Round 6 · System Design & Scale',
    shortTrackId: 'sysdesign',
    actionType: 'track',
  },
  {
    id: 'round-7',
    label: 'Round 7 · 100 Role MCQs & Pillars',
    actionType: 'mcqs',
  },
  {
    id: 'round-8',
    label: 'Round 8 · Behavioral & CARL Stories',
    shortTrackId: 'behavioral',
    actionType: 'track',
  },
];

export const DashboardView: React.FC<DashboardViewProps> = ({
  progress,
  onSelectTrack,
  onSelectStudyHorizon,
  onOpenStudyPlan,
  onOpenCalendar,
  onOpenRoleMcqs,
  onOpenCareerTracks,
  onOpenQuestion,
  onOpenAssessments,
  onLaunchWeakSpotMock,
  onStartSm2Review,
  onOpenTrackerNotes,
  onOpenQuests,
  shutdownSprint,
  onToggleSprintItem,
  onChangeSprintDay,
  onOpenShutdownSprint,
  onStartTimedMock,
  onOpenCarlBank,
}) => {
  const [selectedRoundId, setSelectedRoundId] = useState<string>('round-1');
  const [expandAllRounds, setExpandAllRounds] = useState(false);
  const [showRoundMenu, setShowRoundMenu] = useState(false);
  const [showAvatarMenu, setShowAvatarMenu] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const {
    avatarUrl,
    isCustomAvatar,
    imgFailed: avatarImgFailed,
    setImgFailed: setAvatarImgFailed,
    uploadAvatarFile,
    resetToDefaultAvatar,
  } = useAvatarAsset();

  const solvedSet = useMemo(
    () => new Set(progress.solvedQuestionIds),
    [progress.solvedQuestionIds]
  );

  const questionLookup = useMemo(() => {
    const map = new Map<string, Question>();
    for (const q of ALL_QUESTIONS) map.set(q.id, q);
    for (const q of GOOGLE_REAL_QUESTIONS) {
      if (!map.has(q.id)) map.set(q.id, q);
    }
    return map;
  }, []);

  const totalBankCount = ALL_QUESTIONS.length;
  const solvedCount = progress.solvedQuestionIds.length;

  const googleDeMcqs = useMemo(() => getCompanyRoleMcqs('data-engineer'), []);
  const googleCeMcqs = useMemo(() => getCompanyRoleMcqs('cloud-engineer-data-ai'), []);
  const googleMcqAnswered = useMemo(() => {
    const map = progress.mcqAnswers || {};
    return [...googleDeMcqs, ...googleCeMcqs].filter((m) => Boolean(map[m.id])).length;
  }, [progress.mcqAnswers, googleDeMcqs, googleCeMcqs]);

  const stagesCompleted = (progress.completedCareerStages || []).length;
  const activeHorizon: 30 | 60 | 90 =
    progress.studyPlanHorizon === 60 || progress.studyPlanHorizon === 90
      ? progress.studyPlanHorizon
      : 30;
  const horizonTasks = useMemo(
    () => STUDY_PLAN_TASKS.filter((t) => t.horizon === activeHorizon),
    [activeHorizon]
  );
  const completedPlanCount = useMemo(() => {
    const set = new Set(progress.studyPlanCompletedTaskIds || []);
    return horizonTasks.filter((t) => set.has(t.id)).length;
  }, [horizonTasks, progress.studyPlanCompletedTaskIds]);

  const sprintPct = useMemo(
    () =>
      horizonTasks.length > 0
        ? Math.round((completedPlanCount / horizonTasks.length) * 100)
        : 0,
    [completedPlanCount, horizonTasks.length]
  );

  const mcqPct = useMemo(() => {
    const total = Math.max(1, googleDeMcqs.length + googleCeMcqs.length);
    return Math.round((googleMcqAnswered / total) * 100);
  }, [googleMcqAnswered, googleDeMcqs.length, googleCeMcqs.length]);

  const sm2Items = useMemo(() => {
    return Object.values(progress.sm2Queue || {}).sort((a, b) =>
      a.nextReviewDate.localeCompare(b.nextReviewDate)
    );
  }, [progress.sm2Queue]);

  const todayIso = new Date().toISOString().slice(0, 10);
  const dueSm2Items = useMemo(
    () => sm2Items.filter((item) => item.nextReviewDate <= todayIso),
    [sm2Items, todayIso]
  );

  const calendarPct = useMemo(() => {
    const activeDays = Object.values(progress.activityDates || {}).filter((v) => v > 0).length;
    const customDone = (progress.customCalendarEvents || []).filter((e) => e.completed).length;
    const raw = Math.min(100, activeDays * 6 + customDone * 8 + (dueSm2Items.length === 0 ? 12 : 0));
    return Math.max(activeDays > 0 ? 12 : 0, raw);
  }, [progress.activityDates, progress.customCalendarEvents, dueSm2Items.length]);

  const overallNumerator =
    solvedCount + googleMcqAnswered + stagesCompleted * 2 + completedPlanCount * 3;
  const overallDenominator = Math.max(
    1,
    totalBankCount + 200 + GOOGLE_DE_16_STAGES.length * 2 + horizonTasks.length * 3
  );
  const overallProgressPct = Math.min(
    100,
    Math.round((overallNumerator / overallDenominator) * 100)
  );

  // XP & logged hours derived from real saved user activity
  const totalSubmissions = progress.totalSubmissions || 0;
  const xpScore = useMemo(() => {
    return (
      solvedCount * 40 +
      googleMcqAnswered * 15 +
      progress.mockHistory.length * 120 +
      completedPlanCount * 35 +
      stagesCompleted * 50
    );
  }, [solvedCount, googleMcqAnswered, progress.mockHistory.length, completedPlanCount, stagesCompleted]);

  const loggedHours = useMemo(() => {
    const totalActions =
      Object.values(progress.activityDates || {}).reduce((acc, n) => acc + n, 0) +
      totalSubmissions;
    const computed = Math.max(solvedCount * 0.35 + progress.mockHistory.length * 0.75, totalActions * 0.25);
    return computed.toFixed(1);
  }, [progress.activityDates, totalSubmissions, solvedCount, progress.mockHistory.length]);

  // SQL & PySpark combined ring gauge stats
  const sqlPyStats = useMemo(() => {
    const sqlPool = [
      ...(QUESTIONS_BY_TRACK.sql || []),
      ...(QUESTIONS_BY_TRACK['leetcode-sql'] || []),
      ...(QUESTIONS_BY_TRACK['neetcode-sql'] || []),
    ];
    const pySparkPool = [
      ...(QUESTIONS_BY_TRACK.pyspark || []),
      ...(QUESTIONS_BY_TRACK.python || []),
      ...(QUESTIONS_BY_TRACK.databricks || []),
    ];
    const combined = [...sqlPool, ...pySparkPool];
    const cleared = combined.filter((q) => solvedSet.has(q.id)).length;
    const total = Math.max(1, combined.length);
    const pct = Math.min(100, Math.round((cleared / total) * 100));
    return { cleared, total, pct };
  }, [solvedSet]);

  const weakTrackIds = useMemo(() => {
    const scored = TRACKS.filter((t) => t.sectionGroup !== 'curated')
      .map((t) => {
        const qs = QUESTIONS_BY_TRACK[t.id] || [];
        const solved = qs.filter((q) => solvedSet.has(q.id)).length;
        return { id: t.id, pct: qs.length > 0 ? solved / qs.length : 0 };
      })
      .sort((a, b) => a.pct - b.pct);
    return scored.slice(0, 3).map((s) => s.id);
  }, [solvedSet]);

  // Daily Tier-1 Quest featured question based on selected round
  const selectedRoundMeta = useMemo(
    () => TRACK_ROUND_OPTIONS.find((r) => r.id === selectedRoundId) || TRACK_ROUND_OPTIONS[0],
    [selectedRoundId]
  );

  const featuredQuestQuestion = useMemo(() => {
    const savedId = progress.lastActiveContext?.questionId;
    const savedQ = savedId ? questionLookup.get(savedId) : undefined;
    const targetTrack: TrackId = selectedRoundMeta.shortTrackId || 'sql';
    const pool = QUESTIONS_BY_TRACK[targetTrack] || QUESTIONS_BY_TRACK.sql || [];
    const nextInTrack = pool.find((q) => !solvedSet.has(q.id)) || pool[0];
    if (selectedRoundId === 'round-1' && savedQ && savedQ.trackId === 'sql' && !solvedSet.has(savedQ.id)) {
      return savedQ;
    }
    return nextInTrack || savedQ || ALL_QUESTIONS[0];
  }, [progress.lastActiveContext, questionLookup, selectedRoundMeta, selectedRoundId, solvedSet]);

  const sandboxQuestion = useMemo(() => {
    const pool = [
      ...(QUESTIONS_BY_TRACK.sql || []),
      ...(QUESTIONS_BY_TRACK.python || []),
    ];
    return pool.find((q) => !solvedSet.has(q.id)) || pool[0] || ALL_QUESTIONS[0];
  }, [solvedSet]);

  // Mistake vault & due revision card data
  const duePreview = useMemo(() => {
    if (dueSm2Items.length > 0) {
      const first = dueSm2Items[0];
      const q = questionLookup.get(first.itemId);
      return {
        kind: 'sm2' as const,
        sm2Item: first,
        question: q,
        badgeText: `${dueSm2Items.length} Due Today`,
        subMeta: `${(first.trackId || 'DE').toUpperCase()} · ${first.intervalDays}d Stage`,
        title: first.title,
        snippet: first.lastResult || first.reason,
      };
    }

    const revisitQ = ALL_QUESTIONS.find(
      (q) => getResolvedQuestionStatus(progress, q.id) === 'Needs Revision'
    );
    if (revisitQ) {
      return {
        kind: 'revisit' as const,
        question: revisitQ,
        badgeText: '1 Needs Revision',
        subMeta: `${revisitQ.trackId.toUpperCase()} · ${revisitQ.difficulty}`,
        title: revisitQ.title,
        snippet: `Concept focus: ${revisitQ.concept}`,
      };
    }

    const latestMistake = (progress.mistakeLogs || [])[0];
    if (latestMistake) {
      return {
        kind: 'mistake' as const,
        question: sandboxQuestion,
        badgeText: `${progress.mistakeLogs?.length || 1} Logged`,
        subMeta: `${latestMistake.technology} · ${latestMistake.company}`,
        title: latestMistake.title,
        snippet: latestMistake.fixTakeaway || latestMistake.rootCause,
      };
    }

    const nextDsa = (QUESTIONS_BY_TRACK.leetneet || [])[0] || sandboxQuestion;
    return {
      kind: 'clean' as const,
      question: nextDsa,
      badgeText: '0 Due Today',
      subMeta: `${nextDsa.trackId.toUpperCase()} · Up Next`,
      title: nextDsa.title,
      snippet: `Zero overdue traps. Drill ${nextDsa.concept} to keep your streak alive.`,
    };
  }, [dueSm2Items, questionLookup, progress, sandboxQuestion]);

  // 7-day sparkline points for Card 3 ("02 · System & Concepts")
  const sparklineData = useMemo(() => {
    const today = new Date();
    const vals: number[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      const count = progress.activityDates?.[iso] || 0;
      vals.push(count);
    }
    const hasActivity = vals.some((v) => v > 0);
    const series = hasActivity ? vals.map((v) => Math.max(1, v)) : [2, 3, 2, 4, 3, 5, 6];
    const maxVal = Math.max(4, ...series);
    const width = 180;
    const height = 54;
    const pts = series.map((v, idx) => {
      const x = 6 + (idx * (width - 12)) / (series.length - 1);
      const y = height - 8 - ((v / maxVal) * (height - 16));
      return { x, y };
    });
    const linePath = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    const areaPath = `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${height} L ${pts[0].x.toFixed(1)} ${height} Z`;
    return { linePath, areaPath, lastPt: pts[pts.length - 1] };
  }, [progress.activityDates]);

  const handleRoundClick = (opt: TrackRoundOption) => {
    if (selectedRoundId === opt.id) {
      if (opt.actionType === 'career') {
        onOpenCareerTracks(opt.careerTab || 'google-de');
      } else if (opt.actionType === 'mcqs') {
        onOpenRoleMcqs('data-engineer');
      } else if (opt.shortTrackId) {
        onSelectTrack(opt.shortTrackId);
      }
      return;
    }
    setSelectedRoundId(opt.id);
  };

  const handleLaunchRound = (opt: TrackRoundOption) => {
    setSelectedRoundId(opt.id);
    if (opt.actionType === 'career') {
      onOpenCareerTracks(opt.careerTab || 'google-de');
    } else if (opt.actionType === 'mcqs') {
      onOpenRoleMcqs('data-engineer');
    } else if (opt.shortTrackId) {
      onSelectTrack(opt.shortTrackId);
    }
  };

  const visibleRounds = expandAllRounds
    ? TRACK_ROUND_OPTIONS
    : TRACK_ROUND_OPTIONS.slice(0, 4);

  // SVG Circular Ring Gauge geometry
  const ringRadius = 35;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - sqlPyStats.pct / 100);

  const bookmarksCount = (progress.knowledgeBookmarks || []).length;
  const roundCodeBadge = `DAY R${selectedRoundId.replace('round-', '')}`;

  return (
    <div className="space-y-4">
      <ShutdownSprintCard
        sprintState={shutdownSprint}
        solvedQuestionIds={progress.solvedQuestionIds}
        onToggleItem={onToggleSprintItem}
        onChangeActiveDay={onChangeSprintDay}
        onOpenQuestion={(q, mode) => onOpenQuestion(q, undefined, mode)}
        onOpenFullSprint={onOpenShutdownSprint}
        onStartTimedMock={onStartTimedMock}
        onOpenMistakeVault={onOpenAssessments}
        onOpenCarlBank={onOpenCarlBank}
      />

      {/* ============================================================
          TOP ROW: 3 Balanced Bento Cards
          1. Profile + Counters + 30/60/90 Sprint Selector
          2. Choose Your Track Interactive Round Picker
          3. Readiness Score + 3 Compact Progress Rows
         ============================================================ */}
      <div className="bento-top-row">
        {/* Card 1: Profile, Counters & Level/Sprint Selector */}
        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="clay-card p-5 flex flex-col justify-between gap-4"
        >
          {/* Top Profile Row */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-3.5">
              <div className="relative shrink-0 group">
                <div
                  className="w-[56px] h-[56px] rounded-full p-0.5 overflow-hidden border border-subtle bg-secondary"
                >
                  {!avatarImgFailed ? (
                    <img
                      src={avatarUrl}
                      alt="Divya profile avatar"
                      onError={() => setAvatarImgFailed(true)}
                      className="w-full h-full object-cover rounded-full"
                    />
                  ) : (
                    <div className="w-full h-full rounded-full flex items-center justify-center bg-accent text-accent-contrast font-display font-extrabold text-base">
                      D
                    </div>
                  )}
                </div>
                <span
                  aria-hidden="true"
                  title="Online · Local Synced"
                  className="absolute bottom-0.5 right-0.5 w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-[var(--bg-card)]"
                />
                <button
                  type="button"
                  onClick={() => {
                    setAvatarError(null);
                    setShowAvatarMenu((v) => !v);
                  }}
                  title="Customize Avatar / Brand Mascot"
                  aria-label="Customize Profile Avatar"
                  className="absolute -top-1 -right-1 w-5 h-5 rounded-full clay-pill flex items-center justify-center text-muted hover:text-accent cursor-pointer opacity-90 hover:opacity-100"
                >
                  <Camera className="w-2.5 h-2.5" />
                </button>
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-[10.5px] font-bold text-accent truncate">
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                  <span>Active Sprint</span>
                  <span aria-hidden="true">·</span>
                  <span>Local Synced</span>
                </div>
                <h2 className="font-display text-lg font-extrabold text-primary leading-tight truncate mt-0.5">
                  Divya
                </h2>
                <p className="text-[11px] text-muted truncate">
                  Data Engineer 360 Workspace
                </p>
              </div>
            </div>

            {showAvatarMenu && (
              <div className="clay-inset px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      setAvatarError(null);
                      await uploadAvatarFile(file);
                      setShowAvatarMenu(false);
                    } catch (err) {
                      setAvatarError(
                        err instanceof Error ? err.message : 'Unable to save avatar image.'
                      );
                    } finally {
                      if (avatarInputRef.current) avatarInputRef.current.value = '';
                    }
                  }}
                />
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    className="clay-btn-teal px-2.5 py-1 font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Upload className="w-3 h-3" />
                    <span>Upload Photo</span>
                  </button>
                  {isCustomAvatar && (
                    <button
                      type="button"
                      onClick={() => {
                        resetToDefaultAvatar();
                        setAvatarError(null);
                        setShowAvatarMenu(false);
                      }}
                      className="clay-pill px-2.5 py-1 font-bold text-muted hover:text-primary inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset Husky</span>
                    </button>
                  )}
                </div>
                {avatarError && (
                  <span className="text-rose-600 dark:text-rose-400 font-semibold">
                    {avatarError}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Two Side-by-Side Counter Sub-Tiles */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onSelectTrack('sql')}
              className="clay-inset px-3.5 py-3 text-left hover:border-accent/60 transition-colors cursor-pointer"
            >
              <div className="text-[11px] font-semibold text-muted">Solved</div>
              <div className="font-display text-2xl font-extrabold text-primary tabular-nums leading-tight mt-0.5">
                {solvedCount}
              </div>
              <div className="text-[10px] text-muted tabular-nums mt-0.5">
                of {totalBankCount} questions
              </div>
            </button>

            <button
              type="button"
              onClick={onOpenStudyPlan}
              className="clay-inset px-3.5 py-3 text-left hover:border-accent/60 transition-colors cursor-pointer"
            >
              <div className="text-[11px] font-semibold text-muted">XP Earned</div>
              <div className="font-display text-2xl font-extrabold text-primary tabular-nums leading-tight mt-0.5">
                {xpScore.toLocaleString()}
              </div>
              <div className="text-[10px] text-accent font-bold tabular-nums mt-0.5">
                {progress.streakDays}d active streak
              </div>
            </button>
          </div>

          {/* 3-Pill Sprint Selector + Summary */}
          <div className="space-y-2">
            <div
              role="group"
              aria-label="Study sprint horizon"
              className="grid grid-cols-3 gap-1.5 p-1 rounded-full clay-inset"
            >
              {([30, 60, 90] as const).map((h) => {
                const isSelected = activeHorizon === h;
                return (
                  <button
                    key={h}
                    type="button"
                    onClick={() => onSelectStudyHorizon(h)}
                    className={`py-1.5 px-2 rounded-full text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                      isSelected
                        ? 'clay-btn-coral'
                        : 'text-muted hover:text-primary'
                    }`}
                  >
                    {h}-Day
                  </button>
                );
              })}
            </div>
            <div className="text-center text-[11px] font-semibold text-muted tabular-nums">
              {progress.streakDays}d streak · {loggedHours} hrs logged
            </div>
          </div>
        </motion.section>

        {/* Card 2: Interactive Track / Round Picker ("Choose your round") */}
        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, delay: 0.03, ease: [0.16, 1, 0.3, 1] }}
          className="clay-card p-5 relative flex flex-col justify-between gap-3 pb-7"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 clay-squircle bg-secondary flex items-center justify-center text-accent shrink-0">
                <Compass className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-sm sm:text-[15px] font-extrabold text-primary truncate">
                  Choose your round
                </h2>
                <p className="text-[11px] text-muted truncate">
                  Jump straight into any of 8 rounds
                </p>
              </div>
            </div>

            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setShowRoundMenu((v) => !v)}
                aria-label="Track options menu"
                className="clay-pill p-1.5 text-muted hover:text-primary cursor-pointer"
              >
                <MoreVertical className="w-3.5 h-3.5" />
              </button>
              {showRoundMenu && (
                <div className="absolute right-0 mt-1.5 w-48 clay-card p-2 z-30 space-y-1 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setShowRoundMenu(false);
                      onSelectTrack('sql');
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-xl hover:bg-secondary font-semibold text-primary cursor-pointer"
                  >
                    Open Full Practice Bank
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowRoundMenu(false);
                      onLaunchWeakSpotMock(weakTrackIds);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-xl hover:bg-secondary font-semibold text-accent cursor-pointer"
                  >
                    Launch Weak-Spot Mock
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-2">
            {visibleRounds.map((opt) => {
              const isSelected = selectedRoundId === opt.id;
              return (
                <div
                  key={opt.id}
                  className={`w-full rounded-full px-3.5 py-2 flex items-center justify-between gap-2 transition-all border ${
                    isSelected
                      ? 'clay-btn-coral border-transparent'
                      : 'clay-pill text-primary hover:border-accent/50'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleRoundClick(opt)}
                    className="flex-1 min-w-0 text-left flex items-center gap-2 cursor-pointer"
                  >
                    <span className="text-[11.5px] font-bold truncate">
                      {opt.label}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLaunchRound(opt)}
                    title={`Launch ${opt.label}`}
                    aria-label={`Open ${opt.label}`}
                    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-transform hover:scale-105 cursor-pointer ${
                      isSelected
                        ? 'bg-white/25 text-current'
                        : 'bg-secondary text-accent'
                    }`}
                  >
                    {isSelected ? (
                      <Check className="w-3.5 h-3.5 stroke-[2.6]" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Circular Expand Button Anchored at Bottom Center */}
          <button
            type="button"
            onClick={() => setExpandAllRounds((v) => !v)}
            aria-label={expandAllRounds ? 'Show fewer tracks' : 'Expand all tracks'}
            className="clay-pill w-7 h-7 flex items-center justify-center absolute -bottom-3.5 left-1/2 -translate-x-1/2 text-primary hover:text-accent cursor-pointer z-10"
          >
            {expandAllRounds ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        </motion.section>

        {/* Card 3: Right Stacked Column (Readiness Score Top + 3 Progress Rows Bottom) */}
        <div className="flex flex-col gap-4 justify-between">
          {/* Top Card: Readiness Score */}
          <motion.section
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.26, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
            className="clay-card p-5 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 clay-squircle bg-secondary flex items-center justify-center text-accent shrink-0">
                  <Gauge className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-sm font-extrabold text-primary truncate">
                    Readiness Score
                  </h2>
                  <p className="text-[10.5px] text-muted truncate">
                    Tier-1 Prep Diagnostic
                  </p>
                </div>
              </div>
              <span className="text-[10.5px] font-bold text-accent whitespace-nowrap shrink-0">
                Live Estimate
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <div className="flex items-baseline gap-1.5">
                <span className="font-display text-3xl sm:text-[34px] font-extrabold text-primary tabular-nums leading-none">
                  {overallProgressPct}%
                </span>
                <span className="text-[11px] font-medium text-muted">
                  ready
                </span>
              </div>

              <button
                type="button"
                onClick={onOpenAssessments}
                className="clay-btn-coral px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-3 h-3 fill-current" />
                <span>Start Mock</span>
              </button>
            </div>
          </motion.section>

          {/* Bottom Card: 3 Stacked Progress Rows */}
          <motion.section
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, delay: 0.07, ease: [0.16, 1, 0.3, 1] }}
            className="clay-card p-4 space-y-2 flex-1 flex flex-col justify-center"
          >
            {[
              {
                id: 'row-sprint',
                title: 'Weekly Prep Sprint',
                subtitle: `${completedPlanCount}/${horizonTasks.length} tasks done`,
                pct: sprintPct,
                icon: CalendarClock,
                bg: 'var(--bg-kpi-1)',
                onClick: onOpenStudyPlan,
              },
              {
                id: 'row-mcqs',
                title: 'Concept Pillars & MCQs',
                subtitle: `${googleMcqAnswered}/200 answered`,
                pct: mcqPct,
                icon: Sparkles,
                bg: 'var(--bg-kpi-2)',
                onClick: () => onOpenRoleMcqs('data-engineer'),
              },
              {
                id: 'row-calendar',
                title: 'Quest Map Progress',
                subtitle: `${dueSm2Items.length} revisions due today`,
                pct: calendarPct,
                icon: CalendarDays,
                bg: 'var(--bg-kpi-3)',
                onClick: () => (onOpenQuests ? onOpenQuests() : onOpenCalendar()),
              },
            ].map((row) => {
              const Icon = row.icon;
              return (
                <button
                  key={row.id}
                  type="button"
                  onClick={row.onClick}
                  className="w-full rounded-2xl px-2.5 py-2 flex items-center justify-between gap-2.5 hover:bg-secondary/70 transition-colors cursor-pointer text-left"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-muted/60 text-xs leading-none shrink-0" aria-hidden="true">
                      ⋮⋮
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-primary truncate">
                        {row.title}
                      </div>
                      <div className="text-[10.5px] text-muted truncate">
                        {row.subtitle}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-[11px] font-bold text-primary tabular-nums px-2 py-0.5 rounded-full bg-secondary border border-subtle">
                      {row.pct}%
                    </span>
                    <span
                      className="w-8 h-8 clay-squircle flex items-center justify-center text-accent"
                      style={{ backgroundColor: row.bg }}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </button>
              );
            })}
          </motion.section>
        </div>
      </div>

      {/* ============================================================
          BOTTOM ROW: Wide Left Card (~1.5fr) + 3 Compact Vertical Cards
         ============================================================ */}
      <div className="bento-bottom-row">
        {/* Card 1 (1.5fr): Daily Tier-1 Quest & Quick Lab Strips */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, delay: 0.09, ease: [0.16, 1, 0.3, 1] }}
          className="clay-card p-5 flex flex-col justify-between gap-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Flame className="w-4 h-4 text-accent shrink-0" />
              <h2 className="font-display text-sm sm:text-[15px] font-extrabold text-primary truncate">
                Daily Tier-1 Quest
              </h2>
            </div>
            <button
              type="button"
              onClick={onOpenTrackerNotes}
              className="text-[11px] font-semibold text-muted hover:text-primary flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Bookmark className="w-3 h-3 text-accent" />
              <span className="tabular-nums">{bookmarksCount} bookmarked</span>
            </button>
          </div>

          {/* Featured Quest Card Row */}
          <div className="clay-hero p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 rounded-2xl bg-card border border-[var(--rim-highlight)] flex flex-col items-center justify-center shrink-0 shadow-xs">
                <span className="font-display text-[11px] font-extrabold text-accent leading-tight">
                  {roundCodeBadge.split(' ')[0]}
                </span>
                <span className="font-mono text-xs font-extrabold text-primary leading-tight">
                  {roundCodeBadge.split(' ')[1]}
                </span>
              </div>
              <div className="min-w-0">
                <div className="font-display text-xs sm:text-sm font-extrabold text-primary truncate">
                  {featuredQuestQuestion.title}
                </div>
                <div className="text-[11px] text-muted truncate mt-0.5">
                  {featuredQuestQuestion.company || 'Google'} ·{' '}
                  {featuredQuestQuestion.difficulty} · +40 XP
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                onOpenQuestion(
                  featuredQuestQuestion,
                  featuredQuestQuestion.trackId === 'leetneet' ? 'leetneet' : 'bank'
                )
              }
              aria-label={`Launch ${featuredQuestQuestion.title}`}
              className="clay-play cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Two Stacked Quick Lab Action Strips */}
          <div className="space-y-2">
            <div className="clay-inset px-3.5 py-2.5 flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-card flex items-center justify-center text-accent shrink-0">
                  <Terminal className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-primary truncate">
                    Practical Pipeline Lab
                  </div>
                  <div className="text-[10.5px] text-muted truncate">
                    200+ SQL, Python &amp; PySpark · Run Tests
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onOpenQuestion(sandboxQuestion, 'bank')}
                className="clay-pill px-3 py-1.5 text-[11px] font-bold text-primary hover:text-accent whitespace-nowrap shrink-0 cursor-pointer"
              >
                Run 6+ Tests
              </button>
            </div>

            <div className="clay-inset px-3.5 py-2.5 flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-card flex items-center justify-center text-accent shrink-0">
                  <Target className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-primary truncate">
                    Tier-1 &amp; Tier-2 Job Radar
                  </div>
                  <div className="text-[10.5px] text-muted truncate">
                    Skill-Gap Analyzer &amp; Master Calendar
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenTrackerNotes}
                className="clay-pill px-3 py-1.5 text-[11px] font-bold text-primary hover:text-accent whitespace-nowrap shrink-0 cursor-pointer"
              >
                Scan Live Jobs
              </button>
            </div>
          </div>
        </motion.section>

        {/* Card 2: 01 · SQL & PySpark Ring Gauge Card */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.11, ease: [0.16, 1, 0.3, 1] }}
          className="clay-card p-5 flex flex-col justify-between gap-3"
        >
          <div className="flex items-center justify-between text-[11px] font-bold text-muted">
            <span className="font-mono text-accent">01</span>
            <span>Ring Gauge</span>
          </div>

          <div className="flex flex-col items-center justify-center text-center py-1">
            <div className="relative w-[92px] h-[92px] flex items-center justify-center">
              <svg viewBox="0 0 88 88" className="w-full h-full -rotate-90">
                <circle
                  cx="44"
                  cy="44"
                  r={ringRadius}
                  fill="none"
                  stroke="var(--bg-secondary)"
                  strokeWidth="6"
                />
                <circle
                  cx="44"
                  cy="44"
                  r={ringRadius}
                  fill="none"
                  stroke="var(--accent-primary)"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                />
              </svg>
              <span className="absolute font-display text-lg font-extrabold text-primary tabular-nums">
                {sqlPyStats.pct}%
              </span>
            </div>

            <h3 className="font-display text-sm font-extrabold text-primary mt-2">
              SQL &amp; PySpark
            </h3>
            <p className="text-[11px] text-muted tabular-nums mt-0.5">
              {sqlPyStats.cleared} / {sqlPyStats.total} cleared
            </p>
          </div>

          <button
            type="button"
            onClick={() => onSelectTrack('sql')}
            className="clay-pill w-full py-2 px-3 text-xs font-bold text-primary hover:text-accent flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Database className="w-3.5 h-3.5 text-accent" />
            <span>Practice</span>
          </button>
        </motion.section>

        {/* Card 3: 02 · System & Concepts Trend Sparkline Card */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.32, delay: 0.13, ease: [0.16, 1, 0.3, 1] }}
          className="clay-card p-5 flex flex-col justify-between gap-3"
        >
          <div className="flex items-center justify-between text-[11px] font-bold text-muted">
            <span className="font-mono text-accent">02</span>
            <span className="tabular-nums">
              {stagesCompleted}/{GOOGLE_DE_16_STAGES.length}
            </span>
          </div>

          <div className="flex flex-col items-center justify-center text-center py-1">
            <div className="w-full h-[76px] clay-inset px-2 py-2 flex items-center justify-center overflow-hidden">
              <svg viewBox="0 0 180 54" className="w-full h-full overflow-visible">
                <path
                  d={sparklineData.areaPath}
                  fill="var(--accent-primary)"
                  fillOpacity="0.08"
                />
                <path
                  d={sparklineData.linePath}
                  fill="none"
                  stroke="var(--accent-primary)"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle
                  cx={sparklineData.lastPt.x}
                  cy={sparklineData.lastPt.y}
                  r="3.5"
                  fill="var(--accent-primary)"
                  stroke="var(--bg-card)"
                  strokeWidth="1.5"
                />
              </svg>
            </div>

            <h3 className="font-display text-sm font-extrabold text-primary mt-2.5">
              System &amp; Concepts
            </h3>
            <p className="text-[11px] text-muted mt-0.5">
              16 Stages &amp; Cloud AI Pillars
            </p>
          </div>

          <button
            type="button"
            onClick={() => onOpenCareerTracks('google-de')}
            className="clay-pill w-full py-2 px-3 text-xs font-bold text-primary hover:text-accent flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <TrendingUp className="w-3.5 h-3.5 text-accent" />
            <span>Review</span>
          </button>
        </motion.section>

        {/* Card 4: Mistake Vault & Due Revisions Card */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.34, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
          className="clay-card p-5 flex flex-col justify-between gap-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <ShieldAlert className="w-4 h-4 text-accent shrink-0" />
              <h3 className="font-display text-sm font-extrabold text-primary truncate">
                Mistake Vault
              </h3>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-accent/15 border border-accent/30 text-[10px] font-bold text-accent whitespace-nowrap shrink-0 tabular-nums">
              {duePreview.badgeText}
            </span>
          </div>

          <div className="clay-inset p-3 space-y-1.5 flex-1 flex flex-col justify-center">
            <div className="text-[10.5px] font-bold text-accent truncate">
              {duePreview.subMeta}
            </div>
            <div className="font-display text-xs font-extrabold text-primary line-clamp-2 leading-snug">
              {duePreview.title}
            </div>
            <p className="text-[11px] text-muted line-clamp-2 leading-relaxed">
              {duePreview.snippet}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              if (duePreview.kind === 'sm2' && duePreview.sm2Item) {
                onStartSm2Review(duePreview.sm2Item);
              } else if (duePreview.question) {
                onOpenQuestion(
                  duePreview.question,
                  duePreview.question.trackId === 'leetneet' ? 'leetneet' : 'bank'
                );
              } else {
                onOpenAssessments();
              }
            }}
            className="clay-btn-coral w-full py-2 px-3 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Re-Solve Now</span>
          </button>
        </motion.section>
      </div>
    </div>
  );
};
