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
  CalendarClock,
  Check,
  ChevronDown,
  Code2,
  Database,
  Flame,
  Layers,
  Play,
  RotateCcw,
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
// 7 Pastel Bar Colors matching image_35cea2.jpg: coral, gold, sage, terracotta, sky-blue, mint, lilac
const PASTEL_BAR_COLORS = [
  '#F29C85',
  '#F5C96B',
  '#95BD9D',
  '#E3896B',
  '#89B9D9',
  '#88C9B3',
  '#B3A2DE',
];
const DONUT_COLORS = ['#F29C85', '#5E8A7E', '#F5C96B', '#89B9D9', '#B3A2DE'];

const ClayStar3DSvg: React.FC = () => (
  <div className="w-10 h-10 flex items-center justify-center shrink-0" aria-hidden="true">
    <svg viewBox="0 0 64 64" className="w-9 h-9 drop-shadow-xs">
      <defs>
        <linearGradient id="clayStarWarm" x1="0.15" y1="0.1" x2="0.85" y2="0.95">
          <stop offset="0%" stopColor="#FFF5C4" />
          <stop offset="50%" stopColor="#F8C548" />
          <stop offset="100%" stopColor="#E09422" />
        </linearGradient>
      </defs>
      <path
        d="M32 7.5 L39.2 22.1 L55.3 24.4 L43.6 35.8 L46.4 51.8 L32 44.2 L17.6 51.8 L20.4 35.8 L8.7 24.4 L24.8 22.1 Z"
        fill="url(#clayStarWarm)"
        stroke="#C47C16"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <ellipse
        cx="26"
        cy="22"
        rx="4"
        ry="2"
        transform="rotate(-24 26 22)"
        fill="rgba(255,255,255,0.72)"
      />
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
  const [bannerRoleId, setBannerRoleId] = useState<CompanyRoleId>('data-engineer');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [plantImgFailed, setPlantImgFailed] = useState(false);
  const [sceneImgFailed, setSceneImgFailed] = useState(false);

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
    const baselineHours = [2.6, 4.2, 3.1, 5.1, 4.4, 3.5, 2.1];

    return WEEKDAY_LABELS.map((day, idx) => {
      const d = new Date(today);
      const dayOfWeek = (today.getDay() + 6) % 7;
      d.setDate(today.getDate() - (dayOfWeek - idx) - offsetWeeks);
      const iso = d.toISOString().slice(0, 10);
      const recorded = progress.activityDates?.[iso] || 0;

      if (chartRange === '30-day') {
        const drills = Math.max(
          recorded,
          Math.round((totalActivitySum / 7) * 0.8) || [4, 6, 5, 7, 5, 8, 6][idx]
        );
        const hours = Math.min(6, Math.max(0.8, Number((drills * 0.68).toFixed(1))));
        return { day, hours, drills };
      }

      const drills =
        recorded > 0 ? recorded : totalActivitySum === 0 ? [4, 6, 5, 7, 6, 5, 3][idx] : 0;
      const hours =
        recorded > 0
          ? Math.min(6, Math.max(0.6, Number((recorded * 0.65).toFixed(1))))
          : totalActivitySum === 0
          ? baselineHours[idx]
          : 0.25;
      return { day, hours, drills };
    });
  }, [chartRange, progress.activityDates]);

  const coverageDonutData = useMemo(() => {
    const groups: Array<{ name: string; tracks: TrackId[]; fallbackWeight: number }> = [
      { name: 'SQL & Tuning', tracks: ['sql', 'leetcode-sql', 'neetcode-sql'], fallbackWeight: 28 },
      { name: 'Python & DSA', tracks: ['python', 'dsa', 'leetneet'], fallbackWeight: 24 },
      { name: 'Spark & DataOps', tracks: ['pyspark', 'dataops', 'databricks'], fallbackWeight: 18 },
      {
        name: 'Modeling & Cloud',
        tracks: ['modeling', 'sysdesign', 'geospatial', 'cloud'],
        fallbackWeight: 17,
      },
      {
        name: 'GenAI & Concepts',
        tracks: ['genai', 'mlfeatures', 'concepts', 'behavioral'],
        fallbackWeight: 13,
      },
    ];
    const raw = groups.map((g, i) => {
      const pool = g.tracks.flatMap((tid) => QUESTIONS_BY_TRACK[tid] || []);
      const solved = pool.filter((q) => solvedSet.has(q.id)).length;
      return {
        name: g.name,
        total: pool.length,
        solved,
        fallbackWeight: g.fallbackWeight,
        color: DONUT_COLORS[i],
      };
    });
    const totalSolvedAll = raw.reduce((sum, r) => sum + r.solved, 0);
    return raw.map((r) => {
      const sharePct =
        totalSolvedAll > 0
          ? Math.max(1, Math.round((r.solved / totalSolvedAll) * 100))
          : r.fallbackWeight;
      return {
        ...r,
        value: totalSolvedAll > 0 ? Math.max(1, r.solved) : r.fallbackWeight,
        sharePct,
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
        title: firstDue.title,
        subtitle: `SM-2 Review · ${firstDue.reason}`,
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
        title: flaggedQ.title,
        subtitle: `Needs Revision · ${flaggedQ.concept}`,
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
        title: savedQ.title,
        subtitle: `Resume · ${savedQ.concept}`,
        squircleBg: 'var(--bg-kpi-1)',
        squircleText: 'var(--status-success)',
        icon: <Database className="w-4 h-4" />,
        action: () => onOpenQuestion(savedQ, progress.lastActiveContext?.tab || 'bank'),
      });
    }

    if (sqlNext && items.length < 3) {
      items.push({
        id: `sql-${sqlNext.id}`,
        title: sqlNext.title,
        subtitle: `SQL · ${sqlNext.concept}`,
        squircleBg: 'var(--bg-kpi-4)',
        squircleText: 'var(--accent-secondary)',
        icon: <Database className="w-4 h-4" />,
        action: () => onOpenQuestion(sqlNext, 'bank'),
      });
    }

    if (pyNext && items.length < 3) {
      items.push({
        id: `py-${pyNext.id}`,
        title: pyNext.title,
        subtitle: `Python ETL · ${pyNext.concept}`,
        squircleBg: 'var(--bg-kpi-1)',
        squircleText: 'var(--status-success)',
        icon: <Code2 className="w-4 h-4" />,
        action: () => onOpenQuestion(pyNext, 'bank'),
      });
    }

    if (sdNext && items.length < 3) {
      items.push({
        id: `sd-${sdNext.id}`,
        title: sdNext.title,
        subtitle: `System Design · ${sdNext.concept}`,
        squircleBg: 'var(--bg-kpi-3)',
        squircleText: 'var(--accent-ink)',
        icon: <Layers className="w-4 h-4" />,
        action: () => onOpenQuestion(sdNext, 'bank'),
      });
    }

    return items.slice(0, 3);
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

  const selectedBannerRole = useMemo(
    () => googleRoles.find((r) => r.roleId === bannerRoleId) || googleRoles[0],
    [googleRoles, bannerRoleId]
  );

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
    <div className="space-y-4">
      {/* 1. Soft Peach Hero Banner (#F7D5BE, ~24px radius, 3D Avatar Left + Right Stack + Bottom-Right Potted Plant) */}
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        className="clay-hero px-5 py-5 sm:px-6 relative overflow-hidden"
      >
        <div className="flex flex-col md:flex-row items-center gap-5">
          {/* Left-Center 3D Character Avatar */}
          <div className="w-[126px] h-[126px] rounded-[24px] overflow-hidden bg-elevated/85 p-1.5 clay-squircle shrink-0">
            {!heroImgFailed ? (
              <img
                src="/src/assets/images/avatar_divya_3d_1796571379183.jpg"
                alt="3D character avatar ready for Google interview prep"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="w-full h-full object-cover rounded-[18px]"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center gap-1 bg-secondary rounded-[18px]">
                <Database className="w-7 h-7 text-accent" />
                <span className="text-[11px] font-bold text-primary">DataForge DE</span>
              </div>
            )}
          </div>

          {/* Right-Aligned / Right-Side Stack */}
          <div className="flex-1 text-center md:text-left space-y-2 md:pr-20">
            <h2 className="font-display text-xl sm:text-[23px] font-extrabold text-primary tracking-tight [text-wrap:balance]">
              Ready for Google, Divya! ☀️
            </h2>

            <p className="text-xs text-muted leading-relaxed max-w-lg mx-auto md:mx-0">
              Master SQL window tuning, Python &amp; LeetNeet patterns, Kimball data modeling, and timed Google DE &amp; Cloud Engineer loops.
            </p>

            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 pt-1">
              <button
                type="button"
                onClick={handleContinueStudying}
                className="clay-btn-coral px-4 py-2 text-xs font-bold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Continue Studying</span>
              </button>

              <button
                type="button"
                onClick={onOpenStudyPlan}
                className="clay-pill px-3.5 py-2 text-xs font-bold text-primary inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <CalendarClock className="w-3.5 h-3.5 text-accent" />
                <span>{activeHorizon}-Day Plan</span>
              </button>

              <button
                type="button"
                onClick={() => onLaunchWeakSpotMock(weakTrackIds)}
                className="clay-pill px-3.5 py-2 text-xs font-bold text-primary inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5 text-accent" />
                <span>Weak-Spot Mock</span>
              </button>
            </div>
          </div>
        </div>

        {/* Bottom-Right Small 3D Potted Plant */}
        <div className="hidden md:block absolute right-4 bottom-3 w-[74px] h-[74px] rounded-[18px] overflow-hidden clay-squircle bg-elevated/90">
          {!plantImgFailed ? (
            <img
              src="/src/assets/images/hero_desk_plant_3d_1796571379167.jpg"
              alt="3D desk succulent plant"
              referrerPolicy="no-referrer"
              onError={() => setPlantImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-secondary">
              <Sprout className="w-6 h-6 text-accent" />
            </div>
          )}
        </div>
      </motion.section>

      {/* 2. 4 Centered KPI Cards (Equal 4-Column Row: Pale Sage, Blush Peach, Warm Butter, Soft Ice-Blue) */}
      <div className="ref-stats-grid">
        <button
          type="button"
          onClick={onOpenStudyPlan}
          className="clay-kpi-1 py-4 px-3 flex flex-col items-center justify-center text-center transition-transform hover:-translate-y-0.5 cursor-pointer"
        >
          <div className="w-10 h-10 clay-squircle bg-elevated flex items-center justify-center text-accent mb-2">
            <Target className="w-4 h-4" />
          </div>
          <span className="text-[11.5px] font-semibold text-muted">Overall Progress</span>
          <span className="font-display text-[22px] font-extrabold text-primary tabular-nums leading-tight mt-0.5">
            {overallProgressPct}%
          </span>
          <span className="text-[10.5px] font-medium text-muted tabular-nums mt-0.5">
            {completedPlanCount}/{horizonTasks.length} plan tasks
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTrack('sql')}
          className="clay-kpi-2 py-4 px-3 flex flex-col items-center justify-center text-center transition-transform hover:-translate-y-0.5 cursor-pointer"
        >
          <div className="w-10 h-10 clay-squircle bg-elevated flex items-center justify-center text-accent mb-2">
            <Check className="w-4 h-4 stroke-[2.6]" />
          </div>
          <span className="text-[11.5px] font-semibold text-muted">Problems Solved</span>
          <span className="font-display text-[22px] font-extrabold text-primary tabular-nums leading-tight mt-0.5">
            {solvedCount}
          </span>
          <span className="text-[10.5px] font-medium text-muted tabular-nums mt-0.5">
            of {totalBankCount.toLocaleString()} drills
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenStudyPlan}
          className="clay-kpi-3 py-4 px-3 flex flex-col items-center justify-center text-center transition-transform hover:-translate-y-0.5 cursor-pointer"
        >
          <div className="w-10 h-10 clay-squircle bg-elevated flex items-center justify-center text-accent mb-2">
            <Flame className="w-4 h-4 animate-flame-glow" />
          </div>
          <span className="text-[11.5px] font-semibold text-muted">Study Streak</span>
          <span className="font-display text-[22px] font-extrabold text-primary tabular-nums leading-tight mt-0.5">
            {progress.streakDays} Days
          </span>
          <span className="text-[10.5px] font-medium text-muted tabular-nums mt-0.5">
            Best {progress.longestStreakDays}d · {daysLeft}d left
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenAssessments}
          className="clay-kpi-4 py-4 px-3 flex flex-col items-center justify-center text-center transition-transform hover:-translate-y-0.5 cursor-pointer"
        >
          <div className="w-10 h-10 clay-squircle bg-elevated flex items-center justify-center text-accent mb-2">
            <Trophy className="w-4 h-4" />
          </div>
          <span className="text-[11.5px] font-semibold text-muted">Mock Interviews</span>
          <span className="font-display text-[22px] font-extrabold text-primary tabular-nums leading-tight mt-0.5">
            {mockCount}
          </span>
          <span className="text-[10.5px] font-medium text-muted tabular-nums mt-0.5">
            Next due {nextRecommendedMockDate}
          </span>
        </button>
      </div>

      {/* 3. 2-Column Chart Row (1.12fr : 0.88fr): Weekly Study Hours + Subject Coverage Donut */}
      <div className="ref-charts-row">
        {/* Left Card (#FFFDF9): Thin Rounded Pastel Bars with 6h/4h/2h Guides */}
        <div className="clay-chart p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h3 className="font-display text-[15px] font-extrabold text-primary">
              Weekly Study Hours
            </h3>
            <div className="relative">
              <select
                aria-label="Select weekly chart timeframe"
                value={chartRange}
                onChange={(e) =>
                  setChartRange(e.target.value as 'this-week' | 'last-week' | '30-day')
                }
                className="clay-pill appearance-none pl-3 pr-7 py-1 text-[11px] font-semibold text-primary cursor-pointer focus:outline-none"
              >
                <option value="this-week">This Week</option>
                <option value="last-week">Last Week</option>
                <option value="30-day">30-Day Pace</option>
              </select>
              <ChevronDown className="w-3 h-3 text-muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          <div className="h-[178px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyBarData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                <CartesianGrid
                  strokeDasharray="3 4"
                  vertical={false}
                  stroke="var(--border-subtle)"
                />
                <XAxis
                  dataKey="day"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: 'var(--text-secondary)', fontSize: 11, fontWeight: 600 }}
                />
                <YAxis
                  domain={[0, 6]}
                  ticks={[2, 4, 6]}
                  tickFormatter={(v) => `${v}h`}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: 'var(--text-secondary)', fontSize: 10.5 }}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(133, 118, 103, 0.06)' }}
                  formatter={(value, _name, item) => {
                    const drills = (item as { payload?: { drills?: number } })?.payload?.drills ?? 0;
                    return [`${value}h (${drills} drills)`, 'Study'];
                  }}
                  contentStyle={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderRadius: '14px',
                    border: '1px solid var(--border-subtle)',
                    fontSize: '11px',
                    color: 'var(--text-primary)',
                  }}
                />
                <Bar dataKey="hours" radius={[8, 8, 8, 8]} barSize={16}>
                  {weeklyBarData.map((_, index) => (
                    <Cell
                      key={`bar-${index}`}
                      fill={PASTEL_BAR_COLORS[index % PASTEL_BAR_COLORS.length]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Right Card (#FFFDF9): Clean Pastel Donut Left + 5-Row % Legend Right */}
        <div className="clay-chart p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h3 className="font-display text-[15px] font-extrabold text-primary truncate">
              Subject Coverage
            </h3>
            <button
              type="button"
              onClick={() => onSelectTrack('sql')}
              className="text-[11px] font-semibold text-muted hover:text-primary cursor-pointer whitespace-nowrap shrink-0"
            >
              {solvedCount}/{totalBankCount}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[136px_1fr] items-center gap-3 flex-1">
            <div className="h-[136px] w-[136px] mx-auto relative">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={coverageDonutData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={39}
                    outerRadius={58}
                    paddingAngle={3}
                    cornerRadius={6}
                    stroke="var(--bg-chart)"
                    strokeWidth={2}
                  >
                    {coverageDonutData.map((entry, idx) => (
                      <Cell key={`slice-${idx}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(_val, _name, item) => {
                      const payload = (item as {
                        payload?: { solved?: number; total?: number; sharePct?: number };
                      })?.payload;
                      return payload
                        ? [`${payload.sharePct ?? 0}% (${payload.solved ?? 0}/${payload.total ?? 0})`, 'Share']
                        : ['', 'Share'];
                    }}
                    contentStyle={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderRadius: '14px',
                      border: '1px solid var(--border-subtle)',
                      color: 'var(--text-primary)',
                      fontSize: '11px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="font-display text-sm font-extrabold text-primary tabular-nums">
                  {overallProgressPct}%
                </span>
                <span className="text-[9.5px] font-medium text-muted">Ready</span>
              </div>
            </div>

            <div className="space-y-2">
              {coverageDonutData.map((slice) => (
                <div key={slice.name} className="flex items-center justify-between gap-2 text-[11.5px]">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: slice.color }}
                    />
                    <span className="truncate font-medium text-primary">{slice.name}</span>
                  </div>
                  <span className="font-mono text-[11px] font-bold text-primary tabular-nums shrink-0">
                    {slice.sharePct}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 4. 2-Column Lower Row: 3 Stacked Rows with Mint Play Circles + Cozy Google Scene Card */}
      <div className="ref-lower-row">
        <div className="clay-card p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-[15px] font-extrabold text-primary">
              Continue Practicing
            </h3>
            <button
              type="button"
              onClick={onOpenAssessments}
              className="clay-pill px-3 py-1 text-[11px] font-semibold text-muted hover:text-primary cursor-pointer whitespace-nowrap"
            >
              See All
            </button>
          </div>

          <div className="space-y-2.5">
            {continueItems.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 py-1.5 px-2 rounded-2xl hover:bg-secondary/70 transition-colors"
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
                    <div className="text-[12.5px] font-bold text-primary truncate">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-muted truncate mt-0.5">
                      {item.subtitle}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={item.action}
                  aria-label={`Play ${item.title}`}
                  className="clay-play-mint cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="clay-card p-5 space-y-3 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-[15px] font-extrabold text-primary">
              Google Target Roles
            </h3>
            <button
              type="button"
              onClick={() => onOpenCareerTracks('tier1')}
              className="clay-pill px-3 py-1 text-[11px] font-semibold text-muted hover:text-primary cursor-pointer whitespace-nowrap"
            >
              See All
            </button>
          </div>

          {/* Wide Soft-Tinted Scene Banner (#D7E6D8 / #DCE7EE) with Cozy Illustration + White Caption + Bottom-Right Play */}
          <div
            className="relative rounded-[20px] overflow-hidden min-h-[176px] p-4 flex flex-col justify-between border border-[var(--rim-highlight)]"
            style={{
              backgroundColor: '#D7E6D8',
            }}
          >
            {!sceneImgFailed && (
              <img
                src="/src/assets/images/hero_study_desk_3d_1796571379261.jpg"
                alt="Cozy 3D Google data engineering study scene"
                referrerPolicy="no-referrer"
                onError={() => setSceneImgFailed(true)}
                className="absolute inset-0 w-full h-full object-cover opacity-85"
              />
            )}
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(180deg, rgba(215, 230, 216, 0.25) 0%, rgba(40, 52, 46, 0.72) 100%)',
              }}
            />

            {/* Top Role Switcher Pills */}
            <div className="relative z-10 flex flex-wrap items-center gap-1.5">
              {googleRoles.map((r) => {
                const active = r.roleId === selectedBannerRole.roleId;
                return (
                  <button
                    key={r.roleId}
                    type="button"
                    onClick={() => setBannerRoleId(r.roleId)}
                    className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#FFFDF9] text-[#3E3125] shadow-xs'
                        : 'bg-black/30 text-white/95 hover:bg-black/45'
                    }`}
                  >
                    {r.roleId === 'data-engineer' ? 'Data Engineer' : 'Cloud & AI'}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => onOpenRoleMcqs(selectedBannerRole.roleId)}
                className="px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-black/30 text-white hover:bg-black/45 cursor-pointer whitespace-nowrap"
              >
                100 MCQs
              </button>
            </div>

            {/* Bottom-Left White Title + Count Caption + Bottom-Right Play Circle */}
            <div className="relative z-10 flex items-end justify-between gap-3 pt-8">
              <div className="min-w-0 text-white">
                <div className="font-display text-sm sm:text-[15px] font-extrabold truncate drop-shadow-xs">
                  Google · {selectedBannerRole.spec.title}
                </div>
                <div className="text-[11px] text-white/90 tabular-nums mt-0.5">
                  {selectedBannerRole.solvedQ}/{selectedBannerRole.totalQ} Questions ·{' '}
                  {selectedBannerRole.mcqDone}/{selectedBannerRole.mcqTotal} Role MCQs
                </div>
              </div>

              <button
                type="button"
                onClick={() => onOpenCompanyWiseRole(selectedBannerRole.roleId, 'all')}
                aria-label={`Open ${selectedBannerRole.spec.title} interview bank`}
                className="w-9 h-9 rounded-full bg-[#FFFDF9] text-[#3E3125] flex items-center justify-center shrink-0 shadow-sm hover:scale-105 transition-transform cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 5. Bottom Soft Sage-Mint Strip (#CFE0D5): 3D Yellow Star + 2-Line Copy + Muted Slate-Teal Pill Button (#5E8A7E) */}
      <div className="clay-strip px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3.5 min-w-0">
          <ClayStar3DSvg />
          <div className="space-y-0.5 min-w-0">
            <div className="font-display text-[13.5px] font-extrabold text-primary">
              16-Stage Google DE Map &amp; 50 Timed Mock Loops
            </div>
            <p className="text-[11px] text-muted">
              Every problem launches in live Solve mode with real schemas, sandboxed runners &amp; beginner-friendly Learn guides.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onSelectTrack('sql')}
          className="clay-btn-teal px-4 py-2 text-[11.5px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
        >
          <span>Explore Question Bank</span>
        </button>
      </div>
    </div>
  );
};
