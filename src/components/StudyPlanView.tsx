import React, { useMemo, useState } from 'react';
import {
  Anchor,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Circle,
  Compass,
  Flame,
  Layers,
  Play,
  SlidersHorizontal,
  Sparkles,
  Target,
  Unlock,
} from 'lucide-react';
import { PROJECT_ARCS, ProjectArc } from '../data/projectArcs';
import {
  STUDY_PLAN_CATEGORIES,
  STUDY_PLAN_TASKS,
  StudyPlanCategory,
  StudyPlanHorizon,
  StudyPlanTask,
  UNIFIED_STUDY_PHASES,
} from '../data/studyPlan';
import { Question, UserProgressState } from '../types/platform';

interface StudyPlanViewProps {
  progress: UserProgressState;
  onSelectHorizon: (horizon: StudyPlanHorizon) => void;
  onToggleTask: (taskId: string) => void;
  onUpdateDailyTarget: (dailyTarget: number) => void;
  onLaunchTask: (task: StudyPlanTask) => void;
  onOpenQuestion: (q: Question) => void;
  freeRoamMode?: boolean;
}

const HORIZON_META: Record<
  StudyPlanHorizon,
  { label: string; subtitle: string; badge: string }
> = {
  30: {
    label: '30-Day Pace · Unified 18-Domain Project Arcs',
    subtitle:
      'Same unified 5-Phase end-to-end roadmap compressing all 18 domain Project Arcs (SQL → Python/DSA → Data Modeling → PySpark/SysDesign) into a focused 30-day sprint.',
    badge: 'Fast Track',
  },
  60: {
    label: '60-Day Pace · Unified 18-Domain Project Arcs',
    subtitle:
      'Same unified 5-Phase end-to-end roadmap at balanced cadence across all 18 industry domains, 200 Role MCQs, and 16 Google DE stages.',
    badge: 'Recommended',
  },
  90: {
    label: '90-Day Pace · Unified 18-Domain Project Arcs',
    subtitle:
      'Same unified 5-Phase end-to-end roadmap expanded to deep mastery across 200 SQL, 200 Python, 53 LeetNeet, Multi-Cloud AI & Tier-1 loops.',
    badge: 'Full Depth',
  },
};

const CATEGORY_BADGE_COLORS: Record<StudyPlanCategory, string> = {
  sql: 'border-sky-500/35 bg-sky-500/12 text-sky-700 dark:text-sky-300',
  'python-dsa': 'border-indigo-500/35 bg-indigo-500/12 text-indigo-700 dark:text-indigo-300',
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
  onOpenQuestion,
  freeRoamMode = true,
}) => {
  const activeHorizon: StudyPlanHorizon =
    progress.studyPlanHorizon === 60 || progress.studyPlanHorizon === 90
      ? progress.studyPlanHorizon
      : 30;
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | StudyPlanCategory>('ALL');

  const solvedSet = useMemo(
    () => new Set(progress.solvedQuestionIds || []),
    [progress.solvedQuestionIds]
  );

  const completedSet = useMemo(
    () => new Set(progress.studyPlanCompletedTaskIds || []),
    [progress.studyPlanCompletedTaskIds]
  );

  const horizonTasks = useMemo(
    () => STUDY_PLAN_TASKS.filter((t) => t.horizon === activeHorizon),
    [activeHorizon]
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

  const totalArcSteps = PROJECT_ARCS.length * 4;
  const completedArcSteps = PROJECT_ARCS.reduce(
    (acc, arc) => acc + arc.steps.filter((s) => solvedSet.has(s.question.id)).length,
    0
  );

  const phaseSections = useMemo(() => {
    return UNIFIED_STUDY_PHASES.map((phase) => {
      const phaseTasks = horizonTasks.filter((t) => {
        if (t.phaseId !== phase.id) return false;
        return categoryFilter === 'ALL' ? true : t.category === categoryFilter;
      });
      const phaseArcs: ProjectArc[] = PROJECT_ARCS.filter((a) => a.phaseId === phase.id);
      return {
        phase,
        tasks: phaseTasks,
        arcs: phaseArcs,
      };
    }).filter((entry) => categoryFilter === 'ALL' || entry.tasks.length > 0);
  }, [horizonTasks, categoryFilter]);

  return (
    <div className="space-y-6">
      {/* Unified Header Banner + Pace Selector */}
      <div className="clay-card p-6 flex flex-col xl:flex-row xl:items-center justify-between gap-5">
        <div className="space-y-2 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-secondary border border-subtle text-[11px] font-bold text-accent">
              <CalendarClock className="w-3.5 h-3.5" />
              <span>Unified Multi-Phase Project Arcs · {completedArcSteps}/{totalArcSteps} Arc Steps Solved</span>
            </div>
            {freeRoamMode && (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/35 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                <Unlock className="w-3 h-3" />
                <span>Free Roam · Any Phase Open</span>
              </div>
            )}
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
                  active ? 'clay-btn-coral' : 'clay-pill hover:text-primary'
                }`}
              >
                <span>{horizon}-Day Pace</span>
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
                Unified Roadmap Checkpoints ({completedInHorizon}/{horizonTasks.length} checkpoints)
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
                backgroundColor: 'var(--accent-primary)',
              }}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
            <span>
              Curated drills at {activeHorizon}-day pace:{' '}
              <strong className="text-primary">{totalRecommendedDrills}</strong> across all 18 domain arcs
            </span>
            <span>
              At {dailyTarget}/day:{' '}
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
            Switching between 30 / 60 / 90 updates calendar sprint pace while keeping all 5 Phases &amp; 18 Project Arcs unified.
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
          All 5 Phases ({horizonTasks.length} Checkpoints · 18 Arcs)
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

      {/* Unified Multi-Phase Sections with Phase Foundation Banner & Connected Project Arcs */}
      <div className="space-y-6">
        {phaseSections.map(({ phase, tasks, arcs }) => {
          const phaseDone = tasks.filter((t) => completedSet.has(t.id)).length;
          const arcSolvedCount = arcs.reduce(
            (sum, arc) => sum + arc.steps.filter((s) => solvedSet.has(s.question.id)).length,
            0
          );

          return (
            <section key={phase.id} className="clay-card p-5 sm:p-6 space-y-5">
              {/* Phase Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-subtle">
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono font-bold text-accent">
                    <span>{phase.weekLabelByHorizon[activeHorizon]}</span>
                    <span aria-hidden="true">·</span>
                    <span>{phase.paceWindowByHorizon[activeHorizon]}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Compass className="w-4 h-4 text-accent shrink-0" />
                    <h3 className="font-display text-base sm:text-lg font-extrabold text-primary">
                      {phase.title}
                    </h3>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-1 rounded-full bg-secondary border border-subtle text-[11px] font-mono font-bold text-primary tabular-nums">
                    {arcSolvedCount}/{arcs.length * 4} arc steps solved
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-secondary border border-subtle text-[11px] font-mono font-bold text-accent tabular-nums">
                    {phaseDone}/{tasks.length} checkpoints
                  </span>
                </div>
              </div>

              {/* Explicit Phase Foundation & Anchor Topics Banner */}
              <div className="clay-inset p-4 space-y-2.5 border border-accent/25">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-accent">
                    <Anchor className="w-3.5 h-3.5" />
                    <span>
                      Phase Foundation &amp; Anchor Topics · {phase.weekLabelByHorizon[activeHorizon]}
                    </span>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-card border border-subtle text-[10.5px] font-bold text-primary">
                    Difficulty Progression: {phase.foundationBanner.difficultyProgression}
                  </span>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl bg-card border border-subtle p-3 space-y-1">
                    <div className="text-[10.5px] font-extrabold uppercase text-accent">
                      Begins With Foundational Topics
                    </div>
                    <p className="text-primary leading-relaxed font-medium">
                      {phase.foundationBanner.beginsWith}
                    </p>
                  </div>
                  <div className="rounded-xl bg-card border border-subtle p-3 space-y-1">
                    <div className="text-[10.5px] font-extrabold uppercase text-accent">
                      Why These Anchor Topics Unlock Next Stages
                    </div>
                    <p className="text-muted leading-relaxed">
                      {phase.foundationBanner.whyItUnlocksNext}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {phase.foundationBanner.anchorTopics.map((topic) => (
                    <span
                      key={topic}
                      className="px-2.5 py-0.5 rounded-full bg-secondary border border-subtle text-[10.5px] font-bold text-primary"
                    >
                      {topic}
                    </span>
                  ))}
                </div>
              </div>

              {/* Embedded Connected 4-Step Project Arcs for this Phase */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-muted">
                  <Layers className="w-3.5 h-3.5 text-accent" />
                  <span>
                    Connected Domain Project Arcs ({arcs.length} domains · click any step to launch)
                  </span>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
                  {arcs.map((arc) => {
                    const solvedInArc = arc.steps.filter((s) => solvedSet.has(s.question.id)).length;
                    return (
                      <div
                        key={arc.id}
                        className="clay-inset p-4 space-y-3 border border-subtle hover:border-accent/40 transition-colors"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="space-y-0.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-mono font-bold text-accent">
                              <span>ARC #{String(arc.arcNumber).padStart(2, '0')}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-sans text-primary">{arc.domain.label}</span>
                            </div>
                            <h4 className="font-display text-sm font-extrabold text-primary">
                              {arc.title}
                            </h4>
                          </div>
                          <span className="px-2 py-0.5 rounded-full bg-card border border-subtle text-[10.5px] font-mono font-bold text-muted shrink-0 tabular-nums">
                            {solvedInArc}/4
                          </span>
                        </div>

                        <p className="text-[11.5px] text-muted leading-relaxed">
                          {arc.storyline}
                        </p>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {arc.steps.map((step) => {
                            const isSolved = solvedSet.has(step.question.id);
                            return (
                              <button
                                key={`${arc.id}-step-${step.stepNumber}`}
                                type="button"
                                onClick={() => onOpenQuestion(step.question)}
                                className={`text-left p-2.5 rounded-xl border transition-all cursor-pointer flex flex-col justify-between gap-1.5 ${
                                  isSolved
                                    ? 'bg-emerald-500/8 border-emerald-500/40 hover:border-emerald-500'
                                    : 'bg-card border-subtle hover:border-accent'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-1.5">
                                  <span className="text-[10px] font-mono font-extrabold text-accent uppercase">
                                    Step {step.stepNumber} · {step.shortTag}
                                  </span>
                                  {isSolved ? (
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                  ) : (
                                    <ArrowRight className="w-3 h-3 text-muted shrink-0" />
                                  )}
                                </div>
                                <div className="text-[11.5px] font-bold text-primary line-clamp-2 leading-snug">
                                  {step.question.title}
                                </div>
                                <div className="text-[10px] text-muted line-clamp-1">
                                  {step.question.difficulty} · {step.question.concept}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Phase Pace Checkpoints */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-1">
                {tasks.map((task) => {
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
            </section>
          );
        })}

        {phaseSections.length === 0 && (
          <div className="clay-card p-8 text-center space-y-2">
            <Sparkles className="w-6 h-6 text-accent mx-auto" />
            <p className="text-sm font-bold text-primary">
              No checkpoints under this category filter.
            </p>
            <button
              type="button"
              onClick={() => setCategoryFilter('ALL')}
              className="clay-pill px-4 py-1.5 text-xs font-bold text-primary cursor-pointer"
            >
              Show All 5 Phases
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
