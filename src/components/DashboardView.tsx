import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ALL_QUESTIONS, QUESTIONS_BY_TRACK } from '../data/questions';
import {
  CompanyRoleId,
  getGoogleRoleSpec,
  getRoleQuestions,
  GOOGLE_REAL_QUESTIONS,
} from '../data/companyWise';
import { getCompanyRoleMcqs } from '../data/companyWiseMcqs';
import { GOOGLE_DE_16_STAGES } from '../data/careerTracks';
import { STUDY_PLAN_TASKS } from '../data/studyPlan';
import { TRACKS } from '../data/tracks';
import { getDefaultTargetInterviewDate, getResolvedQuestionStatus } from '../utils/storage';
import {
  Question,
  Sm2ReviewItem,
  StudyConfidenceTag,
  TrackId,
  UserProgressState,
} from '../types/platform';
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  Check,
  ChevronDown,
  Code2,
  Database,
  Flame,
  Layers,
  Play,
  RotateCcw,
  Sparkles,
  Sprout,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';

interface DashboardViewProps {
  progress: UserProgressState;
  activeTrackId: TrackId;
  activeBankPage: number;
  onSelectTrack: (
    trackId: TrackId,
    options?: { preservePage?: boolean; confidence?: StudyConfidenceTag }
  ) => void;
  onOpenStudyPlan: () => void;
  onOpenCompanyWiseRole: (
    roleId: CompanyRoleId,
    sectionId?: 'all' | 'role-related' | '100-mcqs'
  ) => void;
  onOpenRoleMcqs: (roleId: CompanyRoleId) => void;
  onOpenCareerTracks: (subTab?: 'tier1' | 'google-de' | 'google-ce') => void;
  onOpenQuestion: (question: Question, sourceTab?: 'bank' | 'leetneet' | 'companywise') => void;
  onOpenAssessments: () => void;
  onLaunchWeakSpotMock: (weakTrackIds: TrackId[]) => void;
  onStartSm2Review: (item: Sm2ReviewItem) => void;
  onOpenTrackerNotes: () => void;
}

const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const BAR_GRADIENT_PAIRS: Array<[string, string]> = [
  ['#F48C74', '#E06D53'],
  ['#53B29E', '#2D7D6F'],
  ['#F6BC66', '#D98C2B'],
  ['#8EA8E8', '#5A78C9'],
  ['#EB89AD', '#C95484'],
  ['#73C29B', '#3E936D'],
  ['#A794E8', '#7862C9'],
];
const DONUT_COLORS = ['#E06D53', '#2D7D6F', '#D98C2B', '#6A82D1', '#C85C8E'];

const ClayStarBadge3D: React.FC = () => (
  <div
    className="w-14 h-14 clay-squircle flex items-center justify-center shrink-0"
    style={{
      background: 'linear-gradient(145deg, #FDE29C, #F4B956)',
    }}
    aria-hidden="true"
  >
    <svg viewBox="0 0 64 64" className="w-9 h-9 drop-shadow-sm">
      <defs>
        <linearGradient id="clayStarFace" x1="0.15" y1="0.1" x2="0.85" y2="0.95">
          <stop offset="0%" stopColor="#FFF7D6" />
          <stop offset="45%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>
      <path
        d="M32 7.5 L39.2 22.1 L55.3 24.4 L43.6 35.8 L46.4 51.8 L32 44.2 L17.6 51.8 L20.4 35.8 L8.7 24.4 L24.8 22.1 Z"
        fill="url(#clayStarFace)"
        stroke="#B45309"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <ellipse cx="26" cy="22" rx="4.5" ry="2.2" transform="rotate(-24 26 22)" fill="rgba(255,255,255,0.68)" />
    </svg>
  </div>
);

export const DashboardView: React.FC<DashboardViewProps> = ({
  progress,
  activeTrackId,
  onSelectTrack,
  onOpenStudyPlan,
  onOpenCompanyWiseRole,
  onOpenRoleMcqs,
  onOpenCareerTracks,
  onOpenQuestion,
  onOpenAssessments,
  onLaunchWeakSpotMock,
  onStartSm2Review,
}) => {
  const [chartRange, setChartRange] = useState<'this-week' | 'last-week' | '30-day'>('this-week');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [plantImgFailed, setPlantImgFailed] = useState(false);

  const solvedSet = useMemo(() => new Set(progress.solvedQuestionIds), [progress.solvedQuestionIds]);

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
  const activeHorizon =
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

  const mockCount = progress.mockHistory.length;
  const nextRecommendedMockDate = useMemo(() => {
    const next = new Date();
    next.setDate(next.getDate() + (mockCount === 0 ? 1 : 3));
    return next.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }, [mockCount]);

  const todayIso = new Date().toISOString().slice(0, 10);
  const targetDateStr = progress.targetInterviewDate || getDefaultTargetInterviewDate();
  const daysLeft = useMemo(() => {
    const todayMs = new Date(`${todayIso}T00:00:00`).getTime();
    const targetMs = new Date(`${targetDateStr}T00:00:00`).getTime();
    const diff = Math.ceil((targetMs - todayMs) / 86400000);
    return Number.isFinite(diff) ? Math.max(0, diff) : 30;
  }, [todayIso, targetDateStr]);

  const weeklyBarData = useMemo(() => {
    const today = new Date();
    const offsetWeeks = chartRange === 'last-week' ? 7 : 0;
    const totalActivitySum = Object.values(progress.activityDates || {}).reduce((a, b) => a + b, 0);

    return WEEKDAY_LABELS.map((day, idx) => {
      const d = new Date(today);
      const dayOfWeek = (today.getDay() + 6) % 7;
      d.setDate(today.getDate() - (dayOfWeek - idx) - offsetWeeks);
      const iso = d.toISOString().slice(0, 10);
      const recorded = progress.activityDates?.[iso] || 0;

      if (chartRange === '30-day') {
        const avgVal = Math.max(
          recorded,
          Math.round((totalActivitySum / 7) * 0.8) || [4, 6, 5, 7, 5, 8, 6][idx]
        );
        return { day, solved: avgVal, mins: avgVal * 15 };
      }

      const value =
        recorded > 0 ? recorded : totalActivitySum === 0 ? [3, 5, 4, 6, 5, 4, 2][idx] : 0;
      return {
        day,
        solved: value,
        mins: value * 14,
      };
    });
  }, [chartRange, progress.activityDates]);

  const coverageDonutData = useMemo(() => {
    const groups: Array<{ name: string; tracks: TrackId[] }> = [
      { name: 'SQL & Tuning', tracks: ['sql', 'leetcode-sql', 'neetcode-sql'] },
      { name: 'Python & DSA', tracks: ['python', 'dsa', 'leetneet'] },
      { name: 'Spark & DataOps', tracks: ['pyspark', 'dataops', 'databricks'] },
      { name: 'Modeling & Cloud', tracks: ['modeling', 'sysdesign', 'geospatial', 'cloud'] },
      { name: 'GenAI & Concepts', tracks: ['genai', 'mlfeatures', 'concepts', 'behavioral'] },
    ];
    return groups.map((g, i) => {
      const pool = g.tracks.flatMap((tid) => QUESTIONS_BY_TRACK[tid] || []);
      const solved = pool.filter((q) => solvedSet.has(q.id)).length;
      return {
        name: g.name,
        total: pool.length,
        solved,
        value: Math.max(solved, 0) || Math.max(8, Math.round(pool.length * 0.08)),
        color: DONUT_COLORS[i],
      };
    });
  }, [solvedSet]);

  const sm2Items = useMemo(() => {
    return Object.values(progress.sm2Queue || {}).sort((a, b) =>
      a.nextReviewDate.localeCompare(b.nextReviewDate)
    );
  }, [progress.sm2Queue]);

  const continueItems = useMemo(() => {
    const items: Array<{
      id: string;
      badge: string;
      title: string;
      subtitle: string;
      squircleBg: string;
      squircleText: string;
      icon: React.ReactNode;
      action: () => void;
    }> = [];

    if (sm2Items.length > 0) {
      const firstDue = sm2Items[0];
      items.push({
        id: `sm2-${firstDue.itemId}`,
        badge: 'SM-2 Due',
        title: firstDue.title,
        subtitle: `${firstDue.reason} · Review by ${firstDue.nextReviewDate}`,
        squircleBg: 'var(--bg-kpi-2)',
        squircleText: 'var(--status-danger)',
        icon: <RotateCcw className="w-4 h-4" />,
        action: () => onStartSm2Review(firstDue),
      });
    }

    const flaggedQ = ALL_QUESTIONS.find(
      (q) => getResolvedQuestionStatus(progress, q.id) === 'Needs Revision'
    );
    if (flaggedQ) {
      items.push({
        id: `rev-${flaggedQ.id}`,
        badge: 'Needs Revision',
        title: flaggedQ.title,
        subtitle: `${flaggedQ.concept} · ${flaggedQ.difficulty}`,
        squircleBg: 'var(--bg-kpi-3)',
        squircleText: 'var(--status-warn)',
        icon: <Target className="w-4 h-4" />,
        action: () =>
          onOpenQuestion(flaggedQ, flaggedQ.trackId === 'leetneet' ? 'leetneet' : 'bank'),
      });
    }

    const savedId = progress.lastActiveContext?.questionId;
    const savedQ = savedId ? questionLookup.get(savedId) : undefined;
    const sqlNext = (QUESTIONS_BY_TRACK.sql || []).find((q) => !solvedSet.has(q.id));
    const pyNext = (QUESTIONS_BY_TRACK.python || []).find((q) => !solvedSet.has(q.id));
    const sdNext = (QUESTIONS_BY_TRACK.sysdesign || []).find((q) => !solvedSet.has(q.id));

    if (savedQ && !items.some((i) => i.title === savedQ.title)) {
      items.push({
        id: `saved-${savedQ.id}`,
        badge: 'Resume',
        title: savedQ.title,
        subtitle: `${savedQ.company} · ${savedQ.concept}`,
        squircleBg: 'var(--bg-kpi-1)',
        squircleText: 'var(--status-success)',
        icon: <Database className="w-4 h-4" />,
        action: () =>
          onOpenQuestion(savedQ, progress.lastActiveContext?.tab || 'bank'),
      });
    }

    if (sqlNext && items.length < 4) {
      items.push({
        id: `sql-${sqlNext.id}`,
        badge: 'SQL Drill',
        title: sqlNext.title,
        subtitle: `${sqlNext.concept} · ${sqlNext.difficulty}`,
        squircleBg: 'var(--bg-kpi-4)',
        squircleText: 'var(--accent-secondary)',
        icon: <Database className="w-4 h-4" />,
        action: () => onOpenQuestion(sqlNext, 'bank'),
      });
    }

    if (pyNext && items.length < 4) {
      items.push({
        id: `py-${pyNext.id}`,
        badge: 'Python ETL',
        title: pyNext.title,
        subtitle: `${pyNext.concept} · ${pyNext.difficulty}`,
        squircleBg: 'var(--bg-kpi-1)',
        squircleText: 'var(--status-success)',
        icon: <Code2 className="w-4 h-4" />,
        action: () => onOpenQuestion(pyNext, 'bank'),
      });
    }

    if (sdNext && items.length < 4) {
      items.push({
        id: `sd-${sdNext.id}`,
        badge: 'System Design',
        title: sdNext.title,
        subtitle: `${sdNext.concept} · Architecture`,
        squircleBg: 'var(--bg-kpi-3)',
        squircleText: 'var(--accent-primary)',
        icon: <Layers className="w-4 h-4" />,
        action: () => onOpenQuestion(sdNext, 'bank'),
      });
    }

    return items.slice(0, 4);
  }, [sm2Items, progress, questionLookup, solvedSet, onStartSm2Review, onOpenQuestion]);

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

  const googleRoles = useMemo(() => {
    return (['data-engineer', 'cloud-engineer-data-ai'] as CompanyRoleId[]).map((roleId) => {
      const spec = getGoogleRoleSpec(roleId);
      const qs = getRoleQuestions(roleId);
      const solved = qs.filter((q) => solvedSet.has(q.id)).length;
      const mcqs = getCompanyRoleMcqs(roleId);
      const mcqDone = mcqs.filter((m) => Boolean(progress.mcqAnswers?.[m.id])).length;
      return {
        roleId,
        spec,
        totalQ: qs.length,
        solvedQ: solved,
        mcqDone,
        mcqTotal: mcqs.length,
      };
    });
  }, [solvedSet, progress.mcqAnswers]);

  const handleContinueStudying = () => {
    const savedId = progress.lastActiveContext?.questionId;
    const savedQ = savedId ? questionLookup.get(savedId) : undefined;
    if (savedQ) {
      onOpenQuestion(savedQ, progress.lastActiveContext?.tab || 'bank');
      return;
    }
    const targetPool = QUESTIONS_BY_TRACK[activeTrackId] || QUESTIONS_BY_TRACK.sql || [];
    const firstUnsolved = targetPool.find((q) => !solvedSet.has(q.id)) || targetPool[0];
    if (firstUnsolved) {
      onOpenQuestion(firstUnsolved, activeTrackId === 'leetneet' ? 'leetneet' : 'bank');
    } else {
      onSelectTrack('sql');
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Reference-Locked Hero Banner: Left 3D Illustration + Headline/CTA + Right Desk Plant */}
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        className="clay-hero p-5 sm:p-6 relative overflow-hidden"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-5">
          {/* Left 3D Study Illustration */}
          <div className="lg:col-span-3 flex justify-center lg:justify-start">
            <div className="w-full max-w-[230px] aspect-[4/3] rounded-[20px] overflow-hidden clay-squircle bg-elevated relative">
              {!heroImgFailed ? (
                <img
                  src="/src/assets/images/hero_study_desk_3d_1796571379261.jpg"
                  alt="3D claymorphic data engineering study desk with charts and database blocks"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center gap-2 p-4 text-center bg-secondary">
                  <Database className="w-8 h-8 text-accent" />
                  <span className="text-xs font-bold text-primary">DataForge DE Desk</span>
                </div>
              )}
            </div>
          </div>

          {/* Center Headline + Subcopy + Chunky Pill CTAs */}
          <div className="lg:col-span-7 space-y-3 text-center lg:text-left">
            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2 text-xs font-semibold text-muted tabular-nums">
              <span>{daysLeft} Days to Target</span>
              <span aria-hidden="true">·</span>
              <span>{activeHorizon}-Day Plan</span>
              <span aria-hidden="true">·</span>
              <span>Goal {progress.dailyTarget || 5} drills/day</span>
            </div>

            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-primary tracking-tight [text-wrap:balance]">
              Welcome back, Divya — your interview workspace is ready.
            </h2>

            <p className="text-xs sm:text-sm text-muted leading-relaxed max-w-2xl mx-auto lg:mx-0">
              Practice SQL query tuning, Python &amp; LeetNeet patterns, Kimball star schemas, Vertex AI RAG design, and timed Google DE &amp; Cloud Engineer loops.
            </p>

            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleContinueStudying}
                className="clay-btn-coral px-5 py-2.5 text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Continue Studying</span>
              </button>

              <button
                type="button"
                onClick={onOpenStudyPlan}
                className="clay-pill px-4 py-2.5 text-xs font-bold text-primary inline-flex items-center gap-1.5 cursor-pointer"
              >
                <CalendarClock className="w-3.5 h-3.5 text-accent" />
                <span>Study Plan</span>
              </button>

              <button
                type="button"
                onClick={() => onLaunchWeakSpotMock(weakTrackIds)}
                className="clay-pill px-4 py-2.5 text-xs font-bold text-primary inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5 text-accent" />
                <span>Weak-Spot Mock</span>
              </button>
            </div>
          </div>

          {/* Right 3D Desk Plant */}
          <div className="hidden lg:flex lg:col-span-2 justify-end">
            <div className="w-28 xl:w-32 aspect-square rounded-[22px] overflow-hidden clay-squircle bg-elevated shrink-0">
              {!plantImgFailed ? (
                <img
                  src="/src/assets/images/hero_desk_plant_3d_1796571379167.jpg"
                  alt="3D claymorphic succulent desk plant"
                  referrerPolicy="no-referrer"
                  onError={() => setPlantImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-secondary">
                  <Sprout className="w-8 h-8 text-accent" />
                </div>
              )}
            </div>
          </div>
        </div>
      </motion.section>

      {/* 2. 4-Card Top KPI Strip (Sage / Peach / Butter / Powder-Blue Clay Tiles) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* KPI 1: Overall Progress */}
        <button
          type="button"
          onClick={onOpenStudyPlan}
          className="clay-kpi-1 p-5 text-left transition-transform hover:-translate-y-0.5 cursor-pointer group"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold tracking-wide text-muted">
              Overall Progress
            </span>
            <div className="w-10 h-10 clay-squircle bg-elevated flex items-center justify-center text-accent shrink-0">
              <Target className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2 tabular-nums">
            <span className="font-display text-3xl font-extrabold text-primary">
              {overallProgressPct}%
            </span>
            <span className="text-xs font-semibold text-muted">
              +{solvedCount} solved
            </span>
          </div>
          <div className="mt-3 h-2.5 w-full rounded-full clay-inset overflow-hidden p-0.5">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${Math.max(8, overallProgressPct)}%`,
                background: 'linear-gradient(90deg, var(--accent-secondary), var(--accent-primary))',
              }}
            />
          </div>
          <p className="mt-2.5 text-[11px] font-medium text-muted group-hover:text-primary transition-colors">
            {activeHorizon}-day plan · {completedPlanCount}/{horizonTasks.length} checkpoints
          </p>
        </button>

        {/* KPI 2: Problems Solved */}
        <button
          type="button"
          onClick={() => onSelectTrack('sql')}
          className="clay-kpi-2 p-5 text-left transition-transform hover:-translate-y-0.5 cursor-pointer group"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold tracking-wide text-muted">
              Problems Solved
            </span>
            <div className="w-10 h-10 clay-squircle bg-elevated flex items-center justify-center text-accent shrink-0">
              <Check className="w-4 h-4 stroke-[3]" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2 tabular-nums">
            <span className="font-display text-3xl font-extrabold text-primary">
              {solvedCount}
            </span>
            <span className="text-xs font-semibold text-muted">
              / {totalBankCount.toLocaleString()} · {googleMcqAnswered} MCQs
            </span>
          </div>
          <div className="mt-3 h-2.5 w-full rounded-full clay-inset overflow-hidden p-0.5">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${Math.max(6, Math.round((solvedCount / Math.max(1, totalBankCount)) * 100))}%`,
                background: 'var(--accent-primary)',
              }}
            />
          </div>
          <p className="mt-2.5 text-[11px] font-medium text-muted group-hover:text-primary transition-colors">
            SQL, Python, LeetNeet, Spark &amp; Cloud
          </p>
        </button>

        {/* KPI 3: Study Streak */}
        <button
          type="button"
          onClick={onOpenStudyPlan}
          className="clay-kpi-3 p-5 text-left transition-transform hover:-translate-y-0.5 cursor-pointer group"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold tracking-wide text-muted">
              Study Streak
            </span>
            <div className="w-10 h-10 clay-squircle bg-elevated flex items-center justify-center text-accent shrink-0">
              <Flame className="w-4 h-4 animate-flame-glow" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2 tabular-nums">
            <span className="font-display text-3xl font-extrabold text-primary">
              {progress.streakDays}d
            </span>
            <span className="text-xs font-semibold text-muted">
              Best {progress.longestStreakDays}d
            </span>
          </div>
          <div className="mt-3 h-2.5 w-full rounded-full clay-inset overflow-hidden p-0.5">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${Math.min(100, Math.max(12, progress.streakDays * 10))}%`,
                background: 'linear-gradient(90deg, #F59E0B, var(--accent-primary))',
              }}
            />
          </div>
          <p className="mt-2.5 text-[11px] font-medium text-muted group-hover:text-primary transition-colors">
            Target {progress.dailyTarget || 5} drills/day · {daysLeft}d left
          </p>
        </button>

        {/* KPI 4: Mock Interviews */}
        <button
          type="button"
          onClick={onOpenAssessments}
          className="clay-kpi-4 p-5 text-left transition-transform hover:-translate-y-0.5 cursor-pointer group"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold tracking-wide text-muted">
              Mock Interviews
            </span>
            <div className="w-10 h-10 clay-squircle bg-elevated flex items-center justify-center text-accent shrink-0">
              <Trophy className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2 tabular-nums">
            <span className="font-display text-3xl font-extrabold text-primary">
              {mockCount}
            </span>
            <span className="text-xs font-semibold text-muted">/ 50 loops</span>
          </div>
          <div className="mt-3 h-2.5 w-full rounded-full clay-inset overflow-hidden p-0.5">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${Math.max(8, Math.round((mockCount / 50) * 100))}%`,
                background: 'var(--accent-secondary)',
              }}
            />
          </div>
          <p className="mt-2.5 text-[11px] font-medium text-muted group-hover:text-primary transition-colors">
            Next scheduled: <strong className="text-primary">{nextRecommendedMockDate}</strong>
          </p>
        </button>
      </div>

      {/* 3. 2-Column Chart Row (Rounded 3D Bar Chart + Donut Chart with Legend) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 clay-card p-6 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="font-display text-lg font-bold text-primary">
                Weekly Practice Overview
              </h3>
              <p className="text-xs text-muted">
                Daily questions &amp; MCQ drills across SQL, Python &amp; System Design
              </p>
            </div>
            <div className="relative">
              <select
                aria-label="Select weekly chart timeframe"
                value={chartRange}
                onChange={(e) =>
                  setChartRange(e.target.value as 'this-week' | 'last-week' | '30-day')
                }
                className="clay-pill appearance-none pl-3.5 pr-8 py-1.5 text-xs font-bold text-primary cursor-pointer focus:outline-none"
              >
                <option value="this-week">This Week</option>
                <option value="last-week">Last Week</option>
                <option value="30-day">30-Day Pace</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          <div className="h-60 w-full clay-inset p-3.5">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyBarData} margin={{ top: 10, right: 8, left: -20, bottom: 0 }}>
                <defs>
                  {BAR_GRADIENT_PAIRS.map(([lightStop, darkStop], i) => (
                    <linearGradient
                      key={`clay-bar-grad-${i}`}
                      id={`clayBarGrad${i}`}
                      x1="0"
                      y1="0"
                      x2="0.2"
                      y2="1"
                    >
                      <stop offset="0%" stopColor={lightStop} />
                      <stop offset="100%" stopColor={darkStop} />
                    </linearGradient>
                  ))}
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle)" />
                <XAxis
                  dataKey="day"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: 'var(--text-secondary)', fontSize: 12, fontWeight: 600 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
                  allowDecimals={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(128, 128, 128, 0.08)' }}
                  contentStyle={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderRadius: '16px',
                    border: '1px solid var(--border-subtle)',
                    fontSize: '12px',
                    color: 'var(--text-primary)',
                  }}
                />
                <Bar dataKey="solved" name="Drills" radius={[12, 12, 6, 6]} maxBarSize={36}>
                  {weeklyBarData.map((_, index) => (
                    <Cell
                      key={`bar-${index}`}
                      fill={`url(#clayBarGrad${index % BAR_GRADIENT_PAIRS.length})`}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-5 clay-card p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="font-display text-lg font-bold text-primary">
                Subject Coverage Breakdown
              </h3>
              <p className="text-xs text-muted tabular-nums">
                {solvedCount.toLocaleString()} of {totalBankCount.toLocaleString()} core questions · 15+ Modules
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectTrack('sql')}
              className="clay-pill px-3 py-1 text-[11px] font-bold text-accent cursor-pointer whitespace-nowrap"
            >
              See All
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 items-center gap-3 clay-inset p-3.5">
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={coverageDonutData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={48}
                    outerRadius={78}
                    paddingAngle={4}
                    cornerRadius={6}
                    stroke="var(--bg-card)"
                    strokeWidth={3}
                  >
                    {coverageDonutData.map((entry, idx) => (
                      <Cell key={`slice-${idx}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val, _name, item) => {
                      const payload = (item as { payload?: { solved?: number; total?: number } })?.payload;
                      return payload?.total !== undefined
                        ? [`${payload.solved ?? 0}/${payload.total} solved`, 'Coverage']
                        : [String(val ?? ''), 'Coverage'];
                    }}
                    contentStyle={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderRadius: '16px',
                      border: '1px solid var(--border-subtle)',
                      color: 'var(--text-primary)',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-2.5 pr-1">
              {coverageDonutData.map((slice) => (
                <div key={slice.name} className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: slice.color }}
                    />
                    <span className="truncate font-semibold text-primary">{slice.name}</span>
                  </div>
                  <span className="font-mono text-[11px] font-bold text-muted tabular-nums shrink-0">
                    {slice.solved}/{slice.total}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 4. 2-Column List / Feature Row with "See All" Pills and Circular ▶ Action Buttons */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-6 clay-card p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-bold text-primary">
                Continue Practicing &amp; Revisions
              </h3>
              <p className="text-xs text-muted tabular-nums">
                {sm2Items.length} SM-2 due · Jump straight into Solve mode
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenAssessments}
              className="clay-pill px-3.5 py-1.5 text-xs font-bold text-accent cursor-pointer whitespace-nowrap"
            >
              See All
            </button>
          </div>

          <div className="space-y-2.5">
            {continueItems.map((item) => (
              <div
                key={item.id}
                className="clay-inset px-3.5 py-3 flex items-center justify-between gap-3 transition-colors hover:border-accent/50"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-10 h-10 clay-squircle flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: item.squircleBg,
                      color: item.squircleText,
                    }}
                  >
                    {item.icon}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-bold text-primary truncate">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-muted truncate mt-0.5 flex items-center gap-1.5">
                      <span className="font-semibold text-accent">{item.badge}</span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{item.subtitle}</span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={item.action}
                  aria-label={`Play ${item.title}`}
                  className="clay-btn-coral w-9 h-9 rounded-full flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="xl:col-span-6 clay-card p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-bold text-primary">
                Google Target Roles
              </h3>
              <p className="text-xs text-muted">
                Role-specific rounds, 100 Role MCQs &amp; RRK pillars
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenCareerTracks('tier1')}
              className="clay-pill px-3.5 py-1.5 text-xs font-bold text-accent cursor-pointer whitespace-nowrap"
            >
              See All
            </button>
          </div>

          <div className="space-y-3">
            {googleRoles.map((role, idx) => (
              <div
                key={role.roleId}
                className="clay-inset p-4 flex items-center justify-between gap-3"
              >
                <div className="space-y-2.5 min-w-0 flex-1">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-10 h-10 clay-squircle flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: idx === 0 ? 'var(--bg-kpi-1)' : 'var(--bg-kpi-4)',
                        color: 'var(--accent-ink)',
                      }}
                    >
                      {idx === 0 ? (
                        <Database className="w-4 h-4" />
                      ) : (
                        <Sparkles className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-extrabold text-primary truncate">
                        Google · {role.spec.title}
                      </div>
                      <p className="text-[11px] text-muted truncate tabular-nums">
                        {role.spec.targetLevels} · {role.spec.rounds.length} rounds · {role.solvedQ}/{role.totalQ} solved · {role.mcqDone}/{role.mcqTotal} MCQs
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenRoleMcqs(role.roleId)}
                      className="clay-pill px-3 py-1 text-[11px] font-bold text-primary inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <BookOpen className="w-3 h-3 text-accent" />
                      <span>100 MCQs</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenCompanyWiseRole(role.roleId, 'role-related')}
                      className="clay-pill px-3 py-1 text-[11px] font-bold text-primary inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Layers className="w-3 h-3 text-accent" />
                      <span>Role Related</span>
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenCompanyWiseRole(role.roleId, 'all')}
                  aria-label={`Open ${role.spec.title} question bank`}
                  className="clay-btn-teal w-10 h-10 rounded-full flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 5. Bottom Banner Strip with 3D Star Badge and Pill CTA */}
      <div className="clay-hero px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <ClayStarBadge3D />
          <div className="space-y-0.5 min-w-0">
            <div className="font-display text-sm sm:text-base font-extrabold text-primary">
              16-Stage Google DE Map, dbt, Apache Airflow &amp; 50 Timed Mocks
            </div>
            <p className="text-xs text-muted">
              Every problem launches in live Solve mode with real table schemas, sandboxed runners &amp; plain-English Learn cards.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto shrink-0">
          <button
            type="button"
            onClick={() => onOpenCareerTracks('google-de')}
            className="clay-pill px-4 py-2 text-xs font-bold text-primary cursor-pointer whitespace-nowrap"
          >
            16-Stage Map ({stagesCompleted}/16)
          </button>
          <button
            type="button"
            onClick={() => onSelectTrack('sql')}
            className="clay-btn-coral px-5 py-2.5 text-xs font-bold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <span>Open Question Bank</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
