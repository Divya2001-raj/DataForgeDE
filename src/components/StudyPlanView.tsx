import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Circle,
  Compass,
  Flame,
  Play,
  SlidersHorizontal,
  Sparkles,
  Target,
} from 'lucide-react';
import {
  STUDY_PLAN_CATEGORIES,
  STUDY_PLAN_TASKS,
  StudyPlanCategory,
  StudyPlanHorizon,
  StudyPlanTask,
} from '../data/studyPlan';
import { UserProgressState } from '../types/platform';

interface StudyPlanViewProps {
  progress: UserProgressState;
  onSelectHorizon: (horizon: StudyPlanHorizon) => void;
  onToggleTask: (taskId: string) => void;
  onUpdateDailyTarget: (dailyTarget: number) => void;
  onLaunchTask: (task: StudyPlanTask) => void;
}

const HORIZON_META: Record<
  StudyPlanHorizon,
  { label: string; subtitle: string; badge: string }
> = {
  30: {
    label: '30-Day Sprint',
    subtitle: 'High-intensity final loop prep across SQL, Python, LeetNeet, Modeling, System Design & Google mocks',
    badge: 'Fast Track',
  },
  60: {
    label: '60-Day Build',
    subtitle: 'Balanced 8-week schedule pairing SQL/Python depth with Lakehouse, DataOps, 200 Role MCQs & 16 Google DE stages',
    badge: 'Recommended',
  },
  90: {
    label: '90-Day Mastery',
    subtitle: 'Comprehensive 12-week path across all 200 SQL, 200 Python, 53 LeetNeet, Multi-Cloud AI & Tier-1 Company loops',
    badge: 'Full Depth',
  },
};

const CATEGORY_BADGE_COLORS: Record<StudyPlanCategory, string> = {
  sql: 'border-sky-500/35 bg-sky-500/12 text-sky-700 dark:text-sky-300',
  'python-dsa': 'border-violet-500/35 bg-violet-500/12 text-violet-700 dark:text-violet-300',
  modeling: 'border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
  sysdesign: 'border-amber-500/35 bg-amber-500/12 text-amber-700 dark:text-amber-300',
  'cloud-ai': 'border-pink-500/35 bg-pink-500/12 text-pink-700 dark:text-pink-300',
  mcqs: 'border-cyan-500/35 bg-cyan-500/12 text-cyan-700 dark:text-cyan-300',
  mocks: 'border-rose-500/35 bg-rose-500/12 text-rose-700 dark:text-rose-300',
};

export const StudyPlanView: React.FC<StudyPlanViewProps> = ({
  progress,
  onSelectHorizon,
  onToggleTask,
  onUpdateDailyTarget,
  onLaunchTask,
}) => {
  const activeHorizon: StudyPlanHorizon =
    progress.studyPlanHorizon === 60 || progress.studyPlanHorizon === 90
      ? progress.studyPlanHorizon
      : 30;
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | StudyPlanCategory>('ALL');

  const completedSet = useMemo(
    () => new Set(progress.studyPlanCompletedTaskIds || []),
    [progress.studyPlanCompletedTaskIds]
  );

  const horizonTasks = useMemo(
    () => STUDY_PLAN_TASKS.filter((t) => t.horizon === activeHorizon),
    [activeHorizon]
  );

  const visibleTasks = useMemo(
    () =>
      categoryFilter === 'ALL'
        ? horizonTasks
        : horizonTasks.filter((t) => t.category === categoryFilter),
    [horizonTasks, categoryFilter]
  );

  const completedInHorizon = horizonTasks.filter((t) => completedSet.has(t.id)).length;
  const pct =
    horizonTasks.length > 0
      ? Math.round((completedInHorizon / horizonTasks.length) * 100)
      : 0;

  const totalRecommendedDrills = horizonTasks.reduce(
    (sum, t) => sum + t.recommendedDrills,
    0
  );
  const dailyTarget = Math.max(1, progress.dailyTarget || 5);
  const estimatedDaysAtPace = Math.max(
    1,
    Math.ceil(totalRecommendedDrills / dailyTarget)
  );

  const groupedByPhase = useMemo(() => {
    const groups: Array<{ phase: string; tasks: StudyPlanTask[] }> = [];
    for (const task of visibleTasks) {
      const existing = groups.find((g) => g.phase === task.phase);
      if (existing) existing.tasks.push(task);
      else groups.push({ phase: task.phase, tasks: [task] });
    }
    return groups;
  }, [visibleTasks]);

  return (
    <div className="space-y-6">
      {/* Header Banner + Horizon Selector */}
      <div className="clay-card p-6 flex flex-col xl:flex-row xl:items-center justify-between gap-5">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-secondary border border-subtle text-[11px] font-bold text-accent">
            <CalendarClock className="w-3.5 h-3.5" />
            <span>Dedicated Study Roadmap · Persisted in localStorage</span>
          </div>
          <h2 className="font-display text-2xl font-extrabold text-primary">
            {HORIZON_META[activeHorizon].label}
          </h2>
          <p className="text-xs sm:text-sm text-muted">
            {HORIZON_META[activeHorizon].subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {([30, 60, 90] as const).map((horizon) => {
            const active = activeHorizon === horizon;
            return (
              <button
                key={horizon}
                type="button"
                onClick={() => onSelectHorizon(horizon)}
                className={`px-4 py-2.5 rounded-full text-xs font-bold flex items-center gap-2 cursor-pointer transition-all ${
                  active
                    ? 'clay-btn-coral'
                    : 'clay-pill hover:text-primary'
                }`}
              >
                <span>{horizon}-Day Plan</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                    active ? 'bg-black/15 text-accent-contrast' : 'bg-card text-muted'
                  }`}
                >
                  {HORIZON_META[horizon].badge}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Progress Summary + Daily Target Adjuster */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 clay-card p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Target className="w-4 h-4 text-accent" />
              <span className="font-display text-base font-bold text-primary">
                Milestone Completion ({completedInHorizon}/{horizonTasks.length} checkpoints)
              </span>
            </div>
            <span className="text-sm font-mono font-extrabold text-accent tabular-nums">
              {pct}%
            </span>
          </div>
          <div className="h-3 rounded-full bg-secondary border border-subtle overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${Math.max(pct, 3)}%`,
                background:
                  'linear-gradient(90deg, var(--accent-primary), var(--accent-secondary))',
              }}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
            <span>
              Total curated drills across this plan:{' '}
              <strong className="text-primary">{totalRecommendedDrills}</strong>
            </span>
            <span>
              Estimated completion at {dailyTarget}/day:{' '}
              <strong className="text-primary">~{estimatedDaysAtPace} active days</strong>
            </span>
          </div>
        </div>

        <div className="lg:col-span-5 clay-card p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-accent" />
              <span className="font-display text-sm font-bold text-primary">
                Custom Daily Target
              </span>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-secondary border border-subtle text-xs font-bold text-primary tabular-nums">
              <Flame className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              {dailyTarget} drills/day
            </span>
          </div>

          <div className="flex items-center gap-3">
            <input
              type="range"
              min={1}
              max={20}
              value={dailyTarget}
              aria-label="Daily drill target"
              onChange={(e) => onUpdateDailyTarget(Number(e.target.value))}
              className="flex-1 accent-[var(--accent-primary)] cursor-pointer"
            />
            <div className="flex items-center gap-1">
              {[3, 5, 8, 12].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onUpdateDailyTarget(preset)}
                  className={`px-2 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                    dailyTarget === preset
                      ? 'bg-accent text-accent-contrast border-accent'
                      : 'bg-secondary border-subtle text-muted hover:text-primary'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <p className="text-[11px] text-muted">
            Adjusting your daily goal updates dashboard target pacing and estimated sprint timeline.
          </p>
        </div>
      </div>

      {/* Category Filter Strip */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setCategoryFilter('ALL')}
          className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
            categoryFilter === 'ALL' ? 'clay-btn-teal' : 'clay-pill'
          }`}
        >
          All Focus Areas ({horizonTasks.length})
        </button>
        {STUDY_PLAN_CATEGORIES.map((cat) => {
          const count = horizonTasks.filter((t) => t.category === cat.id).length;
          if (count === 0) return null;
          const active = categoryFilter === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                active ? 'clay-btn-coral' : 'clay-pill'
              }`}
            >
              {cat.label} ({count})
            </button>
          );
        })}
      </div>

      {/* Phase Milestone Groups */}
      <div className="space-y-5">
        {groupedByPhase.map((group) => {
          const phaseDone = group.tasks.filter((t) => completedSet.has(t.id)).length;
          return (
            <div key={group.phase} className="clay-card p-5 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-subtle">
                <div className="flex items-center gap-2">
                  <Compass className="w-4 h-4 text-accent" />
                  <h3 className="font-display text-base font-extrabold text-primary">
                    {group.phase}
                  </h3>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-secondary border border-subtle text-[11px] font-mono font-bold text-primary tabular-nums">
                  {phaseDone}/{group.tasks.length} done
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {group.tasks.map((task) => {
                  const done = completedSet.has(task.id);
                  const catLabel =
                    STUDY_PLAN_CATEGORIES.find((c) => c.id === task.category)?.label ||
                    task.category;
                  return (
                    <div
                      key={task.id}
                      className={`clay-inset p-4 flex flex-col justify-between gap-3 transition-colors ${
                        done ? 'border-emerald-500/40 bg-emerald-500/5' : ''
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <button
                          type="button"
                          onClick={() => onToggleTask(task.id)}
                          aria-label={`Toggle ${task.title}`}
                          className="mt-0.5 shrink-0 cursor-pointer text-emerald-700 dark:text-emerald-400"
                        >
                          {done ? (
                            <CheckCircle2 className="w-5 h-5" />
                          ) : (
                            <Circle className="w-5 h-5 text-muted hover:text-primary" />
                          )}
                        </button>

                        <div className="space-y-1.5 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded-md bg-card border border-subtle text-[10px] font-mono font-bold text-primary">
                              {task.dayWindow}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${
                                CATEGORY_BADGE_COLORS[task.category]
                              }`}
                            >
                              {catLabel}
                            </span>
                            <span className="text-[10px] font-mono text-muted ml-auto">
                              ~{task.recommendedDrills} drills
                            </span>
                          </div>

                          <h4
                            className={`font-display text-sm font-bold ${
                              done ? 'line-through text-muted' : 'text-primary'
                            }`}
                          >
                            {task.title}
                          </h4>
                          <p className="text-xs text-muted leading-relaxed">
                            {task.summary}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-subtle/60">
                        <button
                          type="button"
                          onClick={() => onToggleTask(task.id)}
                          className="text-[11px] font-semibold text-muted hover:text-primary cursor-pointer"
                        >
                          {done ? 'Mark Incomplete' : 'Mark Complete'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onLaunchTask(task)}
                          className="clay-btn-coral px-3.5 py-1.5 text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Play className="w-3 h-3 fill-current" />
                          <span>Jump to Practice</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}

        {groupedByPhase.length === 0 && (
          <div className="clay-card p-8 text-center space-y-2">
            <Sparkles className="w-6 h-6 text-accent mx-auto" />
            <p className="text-sm font-bold text-primary">
              No milestones under this category for the {activeHorizon}-day plan.
            </p>
            <button
              type="button"
              onClick={() => setCategoryFilter('ALL')}
              className="clay-pill px-4 py-1.5 text-xs font-bold text-primary cursor-pointer"
            >
              Show All Focus Areas
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
