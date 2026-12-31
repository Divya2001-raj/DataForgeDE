import React, { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Clock, CloudCheck, Flame, FolderGit2, Moon, Play, RefreshCw, Sun } from 'lucide-react';
import {
  NEETCODE_12_TOPICS,
  PROBLEMS_BY_ID,
  PROBLEMS_BY_TRACK,
} from '../data/index';
import { PROJECTS_BY_ID } from '../data/projects';
import {
  SPRINT_30_DAYS,
  getEffectiveSeniorDeIdForDay,
  getSprintDay,
  getSprintDayQueue,
} from '../data/sprint30';
import {
  PlanContext,
  ProblemStatus,
  RouteId,
  SPRINT_SLOT_LABELS,
} from '../data/types';
import { MorningReadingState } from '../lib/dailyReadingPicker';
import {
  FINAL_TARGET_DATE,
  computeDaysLeft,
  getElapsedDayFromAnchor,
} from '../lib/deadlines';
import {
  SectionStreaksState,
  computeOverall90DayStreak,
  getKolkataDateKey,
} from '../lib/sectionStreaks';
import { CompanyLogoRow } from './CompanyLogo';
import { MorningReadingMinimalCard } from './MorningReadingView';
import { StreakCalendar90 } from './StreakCalendar90';
import { BookmarkButton, DifficultyText, StatusIcon } from './shared';

const DASHBOARD_SLOT_LABELS = [
  'SQL',
  'Python',
  'PySpark',
  'DSA',
  'Modeling',
  'Design',
  'Other',
  'Senior DE',
  'AI',
] as const;

export function HomeView({
  activeDay,
  statuses,
  seniorDeDaySwaps,
  readingState,
  sectionStreaks,
  onPickAnotherReading,
  onToggleReadingRead,
  onNavigate,
  onOpenProblem,
  onSelectDay,
}: {
  activeDay: number;
  statuses: Record<string, ProblemStatus>;
  seniorDeDaySwaps?: Record<number, string>;
  readingState?: MorningReadingState;
  sectionStreaks?: SectionStreaksState;
  onPickAnotherReading?: () => void;
  onToggleReadingRead?: (topicId: string) => void;
  onNavigate: (route: RouteId) => void;
  onOpenProblem: (id: string, planContext?: PlanContext | null) => void;
  onSelectDay: (day: number) => void;
}) {
  const todayKey = getKolkataDateKey();
  const dayPlan = getSprintDay(activeDay);
  const dayQueue = useMemo(
    () => getSprintDayQueue(dayPlan, seniorDeDaySwaps),
    [dayPlan, seniorDeDaySwaps]
  );

  const completedSprintItems = useMemo(() => {
    let count = 0;
    for (const d of SPRINT_30_DAYS) {
      const q = getSprintDayQueue(d, seniorDeDaySwaps);
      for (const id of q) {
        if (statuses[id] === 'solved') count += 1;
      }
    }
    return count;
  }, [statuses, seniorDeDaySwaps]);

  const overall = useMemo(
    () => (sectionStreaks ? computeOverall90DayStreak(sectionStreaks, todayKey) : null),
    [sectionStreaks, todayKey]
  );
  const elapsedTier1Day = getElapsedDayFromAnchor(todayKey, 30);
  const { daysLeft } = computeDaysLeft(FINAL_TARGET_DATE, todayKey);
  const nextId = dayQueue.find((id) => statuses[id] !== 'solved') ?? dayQueue[0];

  const morningIndices = [0, 1, 2, 3];
  const eveningIndices = [4, 5, 6, 7, 8];

  const renderQueueRow = (idx: number) => {
    const id = dayQueue[idx];
    const problem = PROBLEMS_BY_ID[id];
    const label = DASHBOARD_SLOT_LABELS[idx] ?? SPRINT_SLOT_LABELS[idx]?.label;
    if (!problem || !label) return null;
    const st = statuses[id] ?? 'unattempted';
    return (
      <button
        key={`${idx}-${id}`}
        type="button"
        onClick={() => onOpenProblem(id, { day: dayPlan.day, queue: dayQueue })}
        className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-[var(--bg-panel-hover)] cursor-pointer"
      >
        <StatusIcon status={st} />
        <span className="w-[4.5rem] shrink-0 text-[11px] font-medium text-[var(--text-secondary)]">
          {label}
        </span>
        <span className="min-w-0 flex-1 truncate text-xs font-medium text-[var(--text-primary)]">
          {problem.title}
        </span>
        <DifficultyText difficulty={problem.difficulty} />
      </button>
    );
  };

  return (
    <div className="space-y-4">
      {/* 1. Top Status Strip (single compact row) */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-mono tabular-nums">
          <div className="inline-flex items-center gap-1.5 text-[var(--text-primary)]">
            <Flame
              className={`h-3.5 w-3.5 shrink-0 ${
                overall?.completedToday
                  ? 'text-[var(--status-pass)]'
                  : (overall?.current ?? 0) > 0
                  ? 'text-[var(--accent)]'
                  : 'text-[var(--text-muted)]'
              }`}
            />
            <span className="font-semibold">Day {overall?.totalQualifiedDays ?? 0} / 90</span>
            <span className="text-[var(--text-muted)]">· Best: {overall?.best ?? 0}d</span>
          </div>

          <span className="hidden h-3.5 w-px bg-[var(--border-subtle)] sm:inline-block" />

          <div className="text-[var(--text-primary)]">
            <span className="font-sans text-[var(--text-secondary)]">Tier-1 Sprint:</span>{' '}
            <span className="font-semibold">Day {elapsedTier1Day} / 30</span>{' '}
            <span className="text-[var(--text-muted)]">({completedSprintItems} / 270)</span>
          </div>

          <span className="hidden h-3.5 w-px bg-[var(--border-subtle)] sm:inline-block" />

          <div className="text-[var(--text-primary)]">
            <span className="font-sans text-[var(--text-secondary)]">Deadline:</span>{' '}
            <span>Mar 28, 2027</span>{' '}
            <span className="text-[var(--accent)]">
              · {daysLeft >= 0 ? `${daysLeft}d left` : `${Math.abs(daysLeft)}d past`}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onOpenProblem(nextId, { day: dayPlan.day, queue: dayQueue })}
          className="inline-flex shrink-0 items-center gap-1.5 rounded bg-[var(--accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-hover)] cursor-pointer"
        >
          Start Today&apos;s Practice
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </section>

      {/* 2. 90-Day Streak Calendar */}
      {sectionStreaks && (
        <StreakCalendar90
          sectionStreaks={sectionStreaks}
          todayKey={todayKey}
          onJumpToSprintDay={(day) => {
            onSelectDay(day);
            onNavigate('today');
          }}
        />
      )}

      {/* 3. Minimal Morning Reading Card */}
      {readingState && sectionStreaks && onToggleReadingRead && onPickAnotherReading && (
        <MorningReadingMinimalCard
          readingState={readingState}
          sectionStreaks={sectionStreaks}
          onToggleRead={onToggleReadingRead}
          onPickAnother={onPickAnotherReading}
          onOpenTopicPage={() => onNavigate('morning-reading')}
        />
      )}

      {/* 4. Today's 9-Item Sprint Queue */}
      <section className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <div className="overflow-hidden rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)]">
          <div className="flex items-center gap-1.5 border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-3.5 py-2 text-[11px] font-semibold text-[var(--text-primary)]">
            <Sun className="h-3.5 w-3.5 text-[var(--accent)]" />
            Morning · Day {dayPlan.day}
          </div>
          <div className="divide-y divide-[var(--border-subtle)]/70">
            {morningIndices.map(renderQueueRow)}
          </div>
        </div>

        <div className="overflow-hidden rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)]">
          <div className="flex items-center gap-1.5 border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-3.5 py-2 text-[11px] font-semibold text-[var(--text-primary)]">
            <Moon className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
            Evening · Day {dayPlan.day}
          </div>
          <div className="divide-y divide-[var(--border-subtle)]/70">
            {eveningIndices.map(renderQueueRow)}
          </div>
        </div>
      </section>
    </div>
  );
}

export function TodayPracticeView({
  activeDay,
  statuses,
  bookmarks,
  updatedAt,
  seniorDeDaySwaps,
  onSelectDay,
  onSetStatus,
  onSwapDaySeniorDe,
  onOpenProblem,
  onToggleBookmark,
  onOpenProjects,
}: {
  activeDay: number;
  statuses: Record<string, ProblemStatus>;
  bookmarks: string[];
  updatedAt: string;
  seniorDeDaySwaps?: Record<number, string>;
  onSelectDay: (day: number) => void;
  onSetStatus: (id: string, status: ProblemStatus) => void;
  onSwapDaySeniorDe: (day: number, currentSeniorId: string) => void;
  onOpenProblem: (id: string, planContext?: PlanContext | null) => void;
  onToggleBookmark: (id: string) => void;
  onOpenProjects?: () => void;
}) {
  const [pacingMode, setPacingMode] = useState<'quick' | 'deep'>('deep');
  const dayPlan = getSprintDay(activeDay);
  const pairedSeniorId = getEffectiveSeniorDeIdForDay(dayPlan, seniorDeDaySwaps);
  const dayQueue = useMemo(
    () => getSprintDayQueue(dayPlan, seniorDeDaySwaps),
    [dayPlan, seniorDeDaySwaps]
  );
  const doneCount = dayQueue.filter((id) => statuses[id] === 'solved').length;
  const bookmarkSet = useMemo(() => new Set(bookmarks), [bookmarks]);
  const isSwapped = Boolean(
    seniorDeDaySwaps?.[dayPlan.day] &&
      seniorDeDaySwaps[dayPlan.day] !== dayPlan.seniorDeProblemId
  );

  const milestoneProject = dayPlan.projectMilestone
    ? PROJECTS_BY_ID[dayPlan.projectMilestone.projectId]
    : undefined;
  const milestoneTask = milestoneProject?.tasks.find(
    (t) => t.index === dayPlan.projectMilestone?.taskIndex
  );

  const estMinutesForSlot = (idx: number, diff: 'Easy' | 'Medium' | 'Hard') => {
    if (pacingMode === 'quick') {
      const quickBase = [10, 8, 8, 10, 8, 8, 6, 10, 8];
      return quickBase[idx] ?? 8;
    }
    const base = [18, 15, 18, 20, 20, 22, 15, 22, 20];
    const bump = diff === 'Hard' ? 6 : diff === 'Medium' ? 2 : 0;
    return (base[idx] ?? 18) + bump;
  };

  const blocks = [
    {
      id: 'morning',
      title: 'Morning Block — Coding',
      subtitle: 'SQL, Python, PySpark & DSA execution practice',
      icon: Sun,
      indices: [0, 1, 2, 3],
    },
    {
      id: 'evening',
      title: 'Evening Block — Design, Senior DE & AI',
      subtitle: 'Data Modelling, Architecture Design, DE Topic / Project, Senior DE (3+ YOE) & AI / GenAI',
      icon: Moon,
      indices: [4, 5, 6, 7, 8],
    },
  ];

  const totalEstMinutes = dayQueue.reduce((sum, id, idx) => {
    const p = PROBLEMS_BY_ID[id];
    return sum + estMinutesForSlot(idx, p?.difficulty ?? 'Medium');
  }, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-xs text-[var(--text-secondary)]">{dayPlan.phase}</div>
          <h1 className="text-lg font-semibold text-[var(--text-primary)]">
            Day {dayPlan.day} of 30: {dayPlan.title}
          </h1>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">{dayPlan.focus}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {/* Quick Mode / Deep Mode Toggle */}
          <div className="inline-flex rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setPacingMode('quick')}
              className={`rounded px-2 py-1 font-medium cursor-pointer ${
                pacingMode === 'quick'
                  ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Quick Mode
            </button>
            <button
              type="button"
              onClick={() => setPacingMode('deep')}
              className={`rounded px-2 py-1 font-medium cursor-pointer ${
                pacingMode === 'deep'
                  ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Deep Mode
            </button>
          </div>
          <span className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 py-1 text-[11px] tabular-nums text-[var(--text-secondary)]">
            <Clock className="h-3.5 w-3.5 text-[var(--accent)]" />
            ~{totalEstMinutes}m
          </span>
          <span className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1 text-[11px] text-[var(--text-secondary)]">
            <CloudCheck className="h-3.5 w-3.5 text-[var(--status-pass)]" />
            Autosaved · {new Date(updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
          <div className="text-sm font-semibold text-[var(--accent)] tabular-nums">
            Today&apos;s Progress: {doneCount} / 9
          </div>
        </div>
      </div>

      {/* Compact Day Selector (1..30) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {SPRINT_30_DAYS.map((d) => {
          const q = getSprintDayQueue(d, seniorDeDaySwaps);
          const solved = q.filter((id) => statuses[id] === 'solved').length;
          return (
            <button
              key={d.day}
              type="button"
              onClick={() => onSelectDay(d.day)}
              className={`shrink-0 rounded border px-2.5 py-1 text-xs font-medium tabular-nums transition-colors cursor-pointer ${
                d.day === activeDay
                  ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              D{d.day} · {solved}/9
            </button>
          );
        })}
      </div>

      {/* Queue Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-4 py-2.5 text-xs">
        <div className="text-[var(--text-secondary)]">
          <span className="font-semibold text-[var(--text-primary)]">
            {pacingMode === 'quick' ? 'Quick Mode (~1 hr):' : 'Deep Mode (~2.5 hr):'}
          </span>{' '}
          {pacingMode === 'quick'
            ? 'Core logic, edge cases & outline-level architecture pass.'
            : 'Full SQL/code runs, rubric scoring, DDL/diagram walkthrough & Senior DE follow-ups.'}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSwapDaySeniorDe(dayPlan.day, pairedSeniorId)}
            className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
          >
            <RefreshCw className="h-3 w-3" />
            Swap Paired Senior DE
          </button>
          <button
            type="button"
            onClick={() => {
              const nextId = dayQueue.find((id) => statuses[id] !== 'solved') ?? dayQueue[0];
              onOpenProblem(nextId, { day: dayPlan.day, queue: dayQueue });
            }}
            className="inline-flex items-center gap-1 rounded bg-[var(--accent)] px-3 py-1 text-[11px] font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] cursor-pointer"
          >
            <Play className="h-3 w-3" />
            Launch Queue
          </button>
        </div>
      </div>

      {/* Morning & Evening Blocks */}
      {blocks.map((block) => {
        const Icon = block.icon;
        const blockDone = block.indices.filter((i) => statuses[dayQueue[i]] === 'solved').length;
        const blockMins = block.indices.reduce((sum, i) => {
          const p = PROBLEMS_BY_ID[dayQueue[i]];
          return sum + estMinutesForSlot(i, p?.difficulty ?? 'Medium');
        }, 0);
        return (
          <div
            key={block.id}
            className="overflow-x-auto rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-4 py-2.5 text-xs">
              <div className="flex items-center gap-2">
                <Icon className="h-4 w-4 text-[var(--accent)]" />
                <div>
                  <span className="font-semibold text-[var(--text-primary)]">{block.title}</span>
                  <span className="ml-2 hidden text-[11px] text-[var(--text-muted)] sm:inline">
                    {block.subtitle}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2 tabular-nums text-[11px]">
                <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1.5 py-0.5 text-[var(--text-secondary)]">
                  ~{blockMins}m
                </span>
                <span className="font-semibold text-[var(--text-primary)]">
                  {blockDone} / {block.indices.length}
                </span>
              </div>
            </div>
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/50 text-[var(--text-secondary)]">
                  <th className="w-10 px-3 py-2 font-medium">St</th>
                  <th className="w-36 px-3 py-2 font-medium">Slot</th>
                  <th className="w-24 px-3 py-2 font-medium">ID</th>
                  <th className="px-3 py-2 font-medium">Problem & Companies</th>
                  <th className="w-16 px-3 py-2 font-medium">Est.</th>
                  <th className="w-20 px-3 py-2 font-medium">Diff</th>
                  <th className="w-32 px-3 py-2 font-medium">Status</th>
                  <th className="w-12 px-3 py-2 text-right font-medium">Save</th>
                </tr>
              </thead>
              <tbody>
                {block.indices.map((idx) => {
                  const slotMeta = SPRINT_SLOT_LABELS[idx];
                  const id = dayQueue[idx];
                  const p = PROBLEMS_BY_ID[id];
                  if (!p) return null;
                  const st = statuses[p.id] ?? 'unattempted';
                  const isSeniorSlot = slotMeta.key === 'seniorDeProblemId';
                  const mins = estMinutesForSlot(idx, p.difficulty);
                  return (
                    <tr
                      key={`${slotMeta.key}-${id}`}
                      onClick={() =>
                        onOpenProblem(p.id, {
                          day: dayPlan.day,
                          queue: dayQueue,
                        })
                      }
                      className={`border-b border-[var(--border-subtle)]/70 last:border-b-0 hover:bg-[var(--bg-panel-hover)] cursor-pointer ${
                        isSeniorSlot ? 'bg-[var(--accent)]/5' : ''
                      }`}
                    >
                      <td className="px-3 py-2.5">
                        <StatusIcon status={st} />
                      </td>
                      <td className="px-3 py-2.5 font-medium text-[var(--text-secondary)] whitespace-nowrap">
                        <span className={isSeniorSlot ? 'text-[var(--accent)]' : ''}>
                          {slotMeta.label}
                        </span>
                        {isSeniorSlot && isSwapped && (
                          <span className="ml-1.5 rounded border border-[var(--accent)]/40 bg-[var(--accent)]/10 px-1 py-0 text-[9px] text-[var(--accent)]">
                            Swapped
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[var(--text-secondary)] whitespace-nowrap">
                        {p.id}
                      </td>
                      <td className="px-3 py-2.5 font-medium text-[var(--text-primary)]">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span>{p.title}</span>
                          {p.origin === 'prepare.sh' && (
                            <span className="rounded border border-[var(--accent)]/35 bg-[var(--accent)]/10 px-1.5 py-0 font-mono text-[10px] text-[var(--accent)]">
                              prepare.sh
                            </span>
                          )}
                          {p.seniorDeRound && (
                            <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1.5 py-0 text-[10px] text-[var(--text-secondary)]">
                              {p.seniorDeRound}
                            </span>
                          )}
                          <CompanyLogoRow companies={p.companies} max={2} size={14} />
                        </div>
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px] tabular-nums text-[var(--text-muted)] whitespace-nowrap">
                        {mins}m
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <DifficultyText difficulty={p.difficulty} />
                      </td>
                      <td
                        className="px-3 py-2.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <select
                          value={st}
                          onChange={(e) => onSetStatus(p.id, e.target.value as ProblemStatus)}
                          aria-label={`Status for ${p.id}`}
                          className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1 text-[11px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none cursor-pointer"
                        >
                          <option value="unattempted">Unattempted</option>
                          <option value="attempted">Attempted</option>
                          <option value="solved">Solved</option>
                        </select>
                      </td>
                      <td
                        className="px-3 py-2.5 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <BookmarkButton
                          active={bookmarkSet.has(p.id)}
                          onToggle={(e) => {
                            e.stopPropagation();
                            onToggleBookmark(p.id);
                          }}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        );
      })}

      {/* Paired Hands-On Project Milestone */}
      {milestoneProject && milestoneTask && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-4 py-3 text-xs">
          <div className="flex items-start gap-2.5">
            <FolderGit2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" />
            <div>
              <div className="font-semibold text-[var(--text-primary)]">
                Optional Paired Project Milestone · {milestoneProject.id}
              </div>
              <div className="text-[11px] text-[var(--text-secondary)]">
                {milestoneProject.title} — Task {milestoneTask.index}: {milestoneTask.title}
              </div>
            </div>
          </div>
          {onOpenProjects && (
            <button
              type="button"
              onClick={onOpenProjects}
              className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
            >
              Open Projects →
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function StudyPlansView({
  statuses,
  seniorDeDaySwaps,
  onSelectDay,
  onNavigate,
  onOpenProblem,
}: {
  statuses: Record<string, ProblemStatus>;
  seniorDeDaySwaps?: Record<number, string>;
  onSelectDay: (day: number) => void;
  onNavigate: (route: RouteId) => void;
  onOpenProblem: (id: string, planContext?: PlanContext | null) => void;
}) {
  const phases = useMemo(() => {
    const map = new Map<string, typeof SPRINT_30_DAYS>();
    for (const d of SPRINT_30_DAYS) {
      const list = map.get(d.phase) ?? [];
      list.push(d);
      map.set(d.phase, list);
    }
    return Array.from(map.entries());
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-semibold text-[var(--text-primary)]">30-Day Sprint Plan</h1>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          270 total items across 30 unlocked days (9 items/day: SQL, Python, PySpark, DSA, Data Modelling, System Design, Other DE Topic, paired Senior DE 3+ YOE, and AI / GenAI). Zero duplicates across days.
        </p>
      </div>

      <div className="space-y-4">
        {phases.map(([phase, days]) => (
          <div key={phase} className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-3">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">{phase}</h2>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {days.map((d) => {
                const queue = getSprintDayQueue(d, seniorDeDaySwaps);
                const done = queue.filter((id) => statuses[id] === 'solved').length;
                const pct = Math.round((done / 9) * 100);
                return (
                  <div
                    key={d.day}
                    className="flex flex-col justify-between rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5"
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono font-semibold text-[var(--accent)]">Day {d.day}</span>
                        <span className="inline-flex items-center gap-1 text-[var(--text-secondary)] tabular-nums">
                          {done === 9 && <CheckCircle2 className="h-3.5 w-3.5 text-[var(--status-pass)]" />}
                          {done} / 9
                        </span>
                      </div>
                      <h3 className="mt-1.5 text-sm font-medium text-[var(--text-primary)]">{d.title}</h3>
                      <p className="mt-1 text-xs text-[var(--text-secondary)] leading-5">{d.focus}</p>
                      <div className="mt-2 h-1 w-full overflow-hidden rounded bg-[var(--bg-panel)]">
                        <div className="h-full bg-[var(--diff-easy)]" style={{ width: `${pct}%` }} />
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1 font-mono text-[10px] text-[var(--text-muted)]">
                        <span>{d.sqlId}</span>
                        <span>·</span>
                        <span>{d.pysparkId}</span>
                        <span>·</span>
                        <span>{getEffectiveSeniorDeIdForDay(d, seniorDeDaySwaps)}</span>
                        <span>·</span>
                        <span>{d.aiId}</span>
                      </div>
                    </div>
                    <div className="mt-3 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const firstUnsolved =
                            queue.find((id) => statuses[id] !== 'solved') ?? queue[0];
                          onSelectDay(d.day);
                          onOpenProblem(firstUnsolved, {
                            day: d.day,
                            queue,
                          });
                        }}
                        className="flex-1 inline-flex items-center justify-center gap-1 rounded bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] cursor-pointer"
                      >
                        <Play className="h-3 w-3" />
                        Start Day {d.day}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectDay(d.day);
                          onNavigate('today');
                        }}
                        className="inline-flex items-center justify-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
                      >
                        List <ArrowRight className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function DsaRoadmapView({
  statuses,
  streakBadge,
  onOpenProblem,
}: {
  statuses: Record<string, ProblemStatus>;
  streakBadge?: React.ReactNode;
  onOpenProblem: (id: string) => void;
}) {
  const [selectedTopic, setSelectedTopic] = useState<string>('Arrays & Hashing');
  const dsaList = PROBLEMS_BY_TRACK.DSA;

  const topicStats = useMemo(() => {
    const known = new Set<string>(NEETCODE_12_TOPICS);
    const extras = Array.from(
      new Set(dsaList.map((p) => p.topic).filter((t) => !known.has(t)))
    );
    const allTopics = [...NEETCODE_12_TOPICS, ...extras];
    return allTopics.map((topic) => {
      const items = dsaList.filter((p) => p.topic === topic);
      const solved = items.filter((p) => statuses[p.id] === 'solved').length;
      return { topic, total: items.length, solved, items };
    });
  }, [dsaList, statuses]);

  const active = topicStats.find((t) => t.topic === selectedTopic) ?? topicStats[0];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold text-[var(--text-primary)]">DSA · NeetCode 12-Topic Roadmap</h1>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            {dsaList.length} Python 3 problems organized across the core algorithmic patterns evaluated in DE coding screens.
          </p>
        </div>
        {streakBadge}
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
        {topicStats.map((t) => {
          const pct = t.total ? Math.round((t.solved / t.total) * 100) : 0;
          const isSel = t.topic === active.topic;
          return (
            <button
              key={t.topic}
              type="button"
              onClick={() => setSelectedTopic(t.topic)}
              className={`rounded-md border p-3 text-left transition-colors cursor-pointer ${
                isSel
                  ? 'border-[var(--accent)] bg-[var(--accent)]/10'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] hover:bg-[var(--bg-panel-hover)]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs font-medium text-[var(--text-primary)]">
                <span className="truncate">{t.topic}</span>
                <span className="font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
                  {t.solved}/{t.total}
                </span>
              </div>
              <div className="mt-2 h-1 w-full overflow-hidden rounded bg-[var(--bg-canvas)]">
                <div className="h-full bg-[var(--diff-easy)]" style={{ width: `${pct}%` }} />
              </div>
            </button>
          );
        })}
      </div>

      <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] overflow-x-auto">
        <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-4 py-2.5 text-xs font-semibold text-[var(--text-primary)]">
          {active.topic} ({active.items.length} problems)
        </div>
        <table className="w-full border-collapse text-left text-xs">
          <tbody>
            {active.items.map((p) => (
              <tr
                key={p.id}
                onClick={() => onOpenProblem(p.id)}
                className="border-b border-[var(--border-subtle)]/70 last:border-b-0 hover:bg-[var(--bg-panel-hover)] cursor-pointer"
              >
                <td className="w-10 px-3 py-2.5">
                  <StatusIcon status={statuses[p.id] ?? 'unattempted'} />
                </td>
                <td className="px-3 py-2.5 font-mono text-[var(--text-secondary)] whitespace-nowrap">{p.id}</td>
                <td className="px-3 py-2.5 font-medium text-[var(--text-primary)]">{p.title}</td>
                <td className="px-3 py-2.5 font-mono text-[var(--text-secondary)] whitespace-nowrap">{p.timeComplexity}</td>
                <td className="px-3 py-2.5 text-right whitespace-nowrap">
                  <DifficultyText difficulty={p.difficulty} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
