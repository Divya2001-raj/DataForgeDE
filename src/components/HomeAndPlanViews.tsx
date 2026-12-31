import React, { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Clock, CloudCheck, FolderGit2, Moon, Play, RefreshCw, Sun } from 'lucide-react';
import {
  ALL_PROBLEMS,
  NEETCODE_12_TOPICS,
  PROBLEMS_BY_ID,
  PROBLEMS_BY_TRACK,
} from '../data/index';
import { PROJECTS_BY_ID } from '../data/projects';
import {
  SPRINT_30_DAYS,
  SPRINT_30_INTEGRITY,
  getEffectiveSeniorDeIdForDay,
  getSprintDay,
  getSprintDayQueue,
} from '../data/sprint30';
import {
  PlanContext,
  ProblemStatus,
  RouteId,
  SPRINT_SLOT_LABELS,
  SubmissionRecord,
  TrackId,
} from '../data/types';
import { MorningReadingPriority } from '../data/morningReadingTopics';
import { MorningReadingState } from '../lib/dailyReadingPicker';
import { SectionStreaksState, StreakSectionId } from '../lib/sectionStreaks';
import { CompanyLogoRow } from './CompanyLogo';
import { DashboardStreakStrip, MorningReadingCard } from './MorningReadingView';
import { DashboardReadinessBanner, StreakCalendar90 } from './StreakCalendar90';
import { BookmarkButton, DifficultyText, StatusIcon } from './shared';

export function HomeView({
  activeDay,
  statuses,
  bookmarks,
  revisionQueue,
  submissions,
  activityTimestamps,
  seniorDeDaySwaps,
  readingState,
  sectionStreaks,
  onPickAnotherReading,
  onResetReadingPick,
  onToggleReadingRead,
  onChangeReadingPriority,
  onChangeReadingCategory,
  onUpdateReadingNote,
  onNavigate,
  onOpenProblem,
  onSelectDay,
}: {
  activeDay: number;
  statuses: Record<string, ProblemStatus>;
  bookmarks: string[];
  revisionQueue: string[];
  submissions: SubmissionRecord[];
  activityTimestamps: string[];
  seniorDeDaySwaps?: Record<number, string>;
  readingState?: MorningReadingState;
  sectionStreaks?: SectionStreaksState;
  onPickAnotherReading?: () => void;
  onResetReadingPick?: () => void;
  onToggleReadingRead?: (topicId: string) => void;
  onChangeReadingPriority?: (priority: 'All' | MorningReadingPriority) => void;
  onChangeReadingCategory?: (categoryId: string) => void;
  onUpdateReadingNote?: (topicId: string, patch: { questionId?: string; answer?: string; checked?: boolean }) => void;
  onNavigate: (route: RouteId) => void;
  onOpenProblem: (id: string, planContext?: PlanContext | null) => void;
  onSelectDay: (day: number) => void;
}) {
  const dayPlan = getSprintDay(activeDay);
  const dayQueue = useMemo(
    () => getSprintDayQueue(dayPlan, seniorDeDaySwaps),
    [dayPlan, seniorDeDaySwaps]
  );
  const daySolved = dayQueue.filter((id) => statuses[id] === 'solved').length;
  const totalSolved = useMemo(
    () => ALL_PROBLEMS.filter((p) => statuses[p.id] === 'solved').length,
    [statuses]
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

  const nextId = dayQueue.find((id) => statuses[id] !== 'solved') ?? dayQueue[0];

  const tracks: TrackId[] = [
    'SQL',
    'Python',
    'DSA',
    'PySpark',
    'Data Modelling',
    'System Design',
    'Data Engineering',
    'Senior DE',
    'AI / GenAI',
  ];

  const trackRouteMap: Record<TrackId, RouteId> = {
    SQL: 'sql',
    Python: 'python',
    DSA: 'dsa',
    PySpark: 'pyspark',
    'Data Modelling': 'modeling',
    'System Design': 'system-design',
    'Data Engineering': 'data-engineering',
    'Senior DE': 'senior-de',
    'AI / GenAI': 'ai-genai',
  };

  // Compact 84-day (12-week) GitHub-style heatmap
  const heatmapDays = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const ts of activityTimestamps) {
      const day = ts.slice(0, 10);
      counts[day] = (counts[day] ?? 0) + 1;
    }
    const today = new Date();
    const list: { date: string; count: number }[] = [];
    for (let i = 83; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      list.push({ date: iso, count: counts[iso] ?? 0 });
    }
    return list;
  }, [activityTimestamps]);

  const recentlyAttempted = useMemo(() => {
    const seen = new Set<string>();
    const out: { id: string; status: SubmissionRecord['status']; createdAt: string }[] = [];
    for (const s of submissions) {
      if (seen.has(s.problemId)) continue;
      if (!PROBLEMS_BY_ID[s.problemId]) continue;
      seen.add(s.problemId);
      out.push({ id: s.problemId, status: s.status, createdAt: s.createdAt });
      if (out.length >= 5) break;
    }
    return out;
  }, [submissions]);

  const bookmarkedPreview = useMemo(
    () => bookmarks.map((id) => PROBLEMS_BY_ID[id]).filter(Boolean).slice(0, 5),
    [bookmarks]
  );

  const revisionPreview = useMemo(
    () => revisionQueue.map((id) => PROBLEMS_BY_ID[id]).filter(Boolean).slice(0, 5),
    [revisionQueue]
  );

  const weakestTopics = useMemo(() => {
    const stats = new Map<string, { topic: string; track: TrackId; total: number; solved: number; attempted: number }>();
    for (const p of ALL_PROBLEMS) {
      const key = `${p.track}::${p.topic}`;
      const cur = stats.get(key) ?? { topic: p.topic, track: p.track, total: 0, solved: 0, attempted: 0 };
      cur.total += 1;
      const st = statuses[p.id];
      if (st === 'solved') cur.solved += 1;
      if (st === 'attempted') cur.attempted += 1;
      stats.set(key, cur);
    }
    return Array.from(stats.values())
      .filter((t) => t.total >= 3)
      .sort((a, b) => {
        if (b.attempted !== a.attempted) return b.attempted - a.attempted;
        const pa = a.solved / a.total;
        const pb = b.solved / b.total;
        if (pa !== pb) return pa - pb;
        return b.total - a.total;
      })
      .slice(0, 5);
  }, [statuses]);

  return (
    <div className="space-y-6">
      {/* Primary Focus Header */}
      <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5">
            <div className="text-xs text-[var(--text-secondary)]">
              Day {dayPlan.day} of 30 · {dayPlan.phase}
            </div>
            <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
              {dayPlan.title}
            </h1>
            <p className="max-w-2xl text-xs leading-5 text-[var(--text-secondary)]">
              {dayPlan.focus}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                onOpenProblem(nextId, {
                  day: dayPlan.day,
                  queue: dayQueue,
                })
              }
              className="inline-flex items-center gap-1.5 rounded bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] whitespace-nowrap cursor-pointer"
            >
              <Play className="h-3.5 w-3.5" />
              Continue {nextId}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('today')}
              className="inline-flex items-center gap-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-panel-hover)] whitespace-nowrap cursor-pointer"
            >
              Today&apos;s Practice ({daySolved} / 9)
            </button>
          </div>
        </div>

        <div className="mt-4 h-1.5 w-full overflow-hidden rounded bg-[var(--bg-canvas)]">
          <div
            className="h-full bg-[var(--accent)] transition-all"
            style={{ width: `${Math.round((daySolved / 9) * 100)}%` }}
          />
        </div>
      </div>

      {/* Key Metrics Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4">
          <div className="text-xs text-[var(--text-secondary)]">Today&apos;s Progress</div>
          <div className="mt-1 text-2xl font-semibold text-[var(--text-primary)] tabular-nums">
            {daySolved} / 9
          </div>
          <div className="mt-1 text-[11px] text-[var(--text-muted)]">Day {activeDay} of 30 active</div>
        </div>
        <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4">
          <div className="text-xs text-[var(--text-secondary)]">Total Solved</div>
          <div className="mt-1 text-2xl font-semibold text-[var(--status-pass)] tabular-nums">
            {totalSolved} / {ALL_PROBLEMS.length}
          </div>
          <div className="mt-1 text-[11px] text-[var(--text-muted)]">
            {SPRINT_30_INTEGRITY.totalItems} sprint slots ({SPRINT_30_INTEGRITY.uniqueCoreCount}+{SPRINT_30_INTEGRITY.uniqueSeniorDeCount})
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('revision')}
          className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 text-left hover:bg-[var(--bg-panel-hover)] cursor-pointer"
        >
          <div className="text-xs text-[var(--text-secondary)]">Revision Queue</div>
          <div className="mt-1 text-2xl font-semibold text-[var(--diff-medium)] tabular-nums">
            {revisionQueue.length}
          </div>
          <div className="mt-1 text-[11px] text-[var(--text-muted)]">Auto-queued failures</div>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('bookmarks')}
          className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 text-left hover:bg-[var(--bg-panel-hover)] cursor-pointer"
        >
          <div className="text-xs text-[var(--text-secondary)]">Bookmarks</div>
          <div className="mt-1 text-2xl font-semibold text-[var(--text-primary)] tabular-nums">
            {bookmarks.length}
          </div>
          <div className="mt-1 text-[11px] text-[var(--text-muted)]">Saved for review</div>
        </button>
      </div>

      {/* 90-Day Streak & Tier-1 Readiness Banner + Deadlines Strip */}
      {sectionStreaks && (
        <DashboardReadinessBanner
          sectionStreaks={sectionStreaks}
          completedSprintItems={completedSprintItems}
          totalSprintItems={SPRINT_30_INTEGRITY.totalItems}
        />
      )}

      {/* Per-Section Streaks Strip */}
      {sectionStreaks && (
        <DashboardStreakStrip
          sectionStreaks={sectionStreaks}
          onSelectSection={(sec: StreakSectionId) => {
            const routeBySection: Record<StreakSectionId, RouteId> = {
              sql: 'sql',
              python: 'python',
              dsa: 'dsa',
              pyspark: 'pyspark',
              modeling: 'modeling',
              design: 'system-design',
              other: 'data-engineering',
              seniorDe: 'senior-de',
              ai: 'ai-genai',
              morningReading: 'morning-reading',
            };
            onNavigate(routeBySection[sec]);
          }}
        />
      )}

      {/* 90-Day Streak Calendar Widget (2027-01-01 to 2027-03-31) */}
      {sectionStreaks && (
        <StreakCalendar90
          sectionStreaks={sectionStreaks}
          onJumpToSprintDay={(day) => {
            onSelectDay(day);
            onNavigate('today');
          }}
        />
      )}

      {/* Daily Morning Reading Card */}
      {readingState &&
        sectionStreaks &&
        onPickAnotherReading &&
        onResetReadingPick &&
        onToggleReadingRead &&
        onChangeReadingPriority &&
        onChangeReadingCategory &&
        onUpdateReadingNote && (
          <MorningReadingCard
            readingState={readingState}
            sectionStreaks={sectionStreaks}
            onPickAnother={onPickAnotherReading}
            onResetPick={onResetReadingPick}
            onToggleRead={onToggleReadingRead}
            onChangePriority={onChangeReadingPriority}
            onChangeCategory={onChangeReadingCategory}
            onUpdateNote={onUpdateReadingNote}
            onBrowseAll={() => onNavigate('morning-reading')}
          />
        )}

      {/* Compact GitHub-style Activity Heatmap */}
      <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-[var(--text-primary)]">12-Week Practice Activity</span>
          <button
            type="button"
            onClick={() => onNavigate('progress')}
            className="text-[var(--accent)] hover:underline cursor-pointer"
          >
            {heatmapDays.filter((d) => d.count > 0).length} active day(s) →
          </button>
        </div>
        <div className="flex flex-wrap gap-1">
          {heatmapDays.map((d) => {
            const bg =
              d.count === 0
                ? 'var(--bg-canvas)'
                : d.count === 1
                ? 'rgba(0, 184, 163, 0.35)'
                : d.count <= 3
                ? 'rgba(0, 184, 163, 0.65)'
                : '#2CBB5D';
            return (
              <div
                key={d.date}
                title={`${d.date}: ${d.count} event(s)`}
                className="h-3.5 w-3.5 rounded-sm border border-[var(--border-subtle)]/50"
                style={{ backgroundColor: bg }}
              />
            );
          })}
        </div>
      </div>

      {/* 4 Focus Widgets */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <h2 className="font-semibold text-[var(--text-primary)]">Recently Attempted</h2>
            <button
              type="button"
              onClick={() => onNavigate('progress')}
              className="text-[var(--text-muted)] hover:text-[var(--accent)] cursor-pointer"
            >
              History
            </button>
          </div>
          {recentlyAttempted.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">No attempts logged yet. Run your first solution to populate history.</p>
          ) : (
            <div className="space-y-1.5">
              {recentlyAttempted.map((item) => {
                const p = PROBLEMS_BY_ID[item.id];
                if (!p) return null;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onOpenProblem(p.id)}
                    className="flex w-full items-center justify-between gap-2 rounded border border-[var(--border-subtle)]/70 bg-[var(--bg-canvas)] px-2.5 py-1.5 text-left text-xs hover:border-[var(--accent)] cursor-pointer"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <StatusIcon status={statuses[p.id] ?? 'attempted'} />
                      <span className="font-mono text-[var(--text-muted)] shrink-0">{p.id}</span>
                      <span className="truncate text-[var(--text-primary)]">{p.title}</span>
                    </span>
                    <DifficultyText difficulty={p.difficulty} />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <h2 className="font-semibold text-[var(--text-primary)]">Needs Revision</h2>
            <button
              type="button"
              onClick={() => onNavigate('revision')}
              className="text-[var(--text-muted)] hover:text-[var(--accent)] cursor-pointer"
            >
              View all ({revisionQueue.length})
            </button>
          </div>
          {revisionPreview.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">Queue clear. Failed submissions land here automatically for retry.</p>
          ) : (
            <div className="space-y-1.5">
              {revisionPreview.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onOpenProblem(p.id)}
                  className="flex w-full items-center justify-between gap-2 rounded border border-[var(--border-subtle)]/70 bg-[var(--bg-canvas)] px-2.5 py-1.5 text-left text-xs hover:border-[var(--diff-medium)] cursor-pointer"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span className="font-mono text-[var(--diff-medium)] shrink-0">{p.id}</span>
                    <span className="truncate text-[var(--text-primary)]">{p.title}</span>
                  </span>
                  <span className="text-[11px] text-[var(--text-muted)] shrink-0">{p.track}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <h2 className="font-semibold text-[var(--text-primary)]">Bookmarks</h2>
            <button
              type="button"
              onClick={() => onNavigate('bookmarks')}
              className="text-[var(--text-muted)] hover:text-[var(--accent)] cursor-pointer"
            >
              View all ({bookmarks.length})
            </button>
          </div>
          {bookmarkedPreview.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">Bookmark tricky problems to keep them pinned for quick review.</p>
          ) : (
            <div className="space-y-1.5">
              {bookmarkedPreview.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onOpenProblem(p.id)}
                  className="flex w-full items-center justify-between gap-2 rounded border border-[var(--border-subtle)]/70 bg-[var(--bg-canvas)] px-2.5 py-1.5 text-left text-xs hover:border-[var(--accent)] cursor-pointer"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span className="font-mono text-[var(--text-muted)] shrink-0">{p.id}</span>
                    <span className="truncate text-[var(--text-primary)]">{p.title}</span>
                  </span>
                  <DifficultyText difficulty={p.difficulty} />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <h2 className="font-semibold text-[var(--text-primary)]">Weakest Topics</h2>
            <button
              type="button"
              onClick={() => onNavigate('problems')}
              className="text-[var(--text-muted)] hover:text-[var(--accent)] cursor-pointer"
            >
              Practice
            </button>
          </div>
          <div className="space-y-1.5">
            {weakestTopics.map((t) => {
              const pct = Math.round((t.solved / t.total) * 100);
              return (
                <button
                  key={`${t.track}-${t.topic}`}
                  type="button"
                  onClick={() => onNavigate(trackRouteMap[t.track])}
                  className="flex w-full items-center justify-between gap-2 rounded border border-[var(--border-subtle)]/70 bg-[var(--bg-canvas)] px-2.5 py-1.5 text-left text-xs hover:border-[var(--accent)] cursor-pointer"
                >
                  <span className="truncate text-[var(--text-primary)]">
                    {t.topic}{' '}
                    <span className="text-[var(--text-muted)]">· {t.track}</span>
                  </span>
                  <span className="font-mono text-[11px] text-[var(--text-secondary)] shrink-0 tabular-nums">
                    {t.solved}/{t.total} ({pct}%)
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Track Mastery Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Interview Tracks</h2>
          <button
            type="button"
            onClick={() => onNavigate('problems')}
            className="inline-flex items-center gap-1 text-xs text-[var(--accent)] hover:underline cursor-pointer"
          >
            Browse all problems <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {tracks.map((track) => {
            const items = PROBLEMS_BY_TRACK[track];
            const solved = items.filter((p) => statuses[p.id] === 'solved').length;
            const pct = items.length ? Math.round((solved / items.length) * 100) : 0;
            return (
              <button
                key={track}
                type="button"
                onClick={() => onNavigate(trackRouteMap[track])}
                className="flex flex-col gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 text-left hover:border-[var(--border-strong)] hover:bg-[var(--bg-panel-hover)] transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[var(--text-primary)]">{track}</span>
                  <span className="font-mono text-[var(--text-secondary)] tabular-nums">
                    {solved}/{items.length}
                  </span>
                </div>
                <div className="h-1 w-full overflow-hidden rounded bg-[var(--bg-canvas)]">
                  <div className="h-full bg-[var(--diff-easy)]" style={{ width: `${pct}%` }} />
                </div>
                <div className="text-[11px] text-[var(--text-muted)] tabular-nums">{pct}% mastered</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Quick 30-Day Sprint Switcher */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">30-Day Sprint Switcher (All Unlocked)</h2>
          <button
            type="button"
            onClick={() => onNavigate('study-plans')}
            className="text-xs text-[var(--accent)] hover:underline cursor-pointer"
          >
            Full 30-Day Plan →
          </button>
        </div>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-10">
          {SPRINT_30_DAYS.map((d) => {
            const q = getSprintDayQueue(d, seniorDeDaySwaps);
            const done = q.filter((id) => statuses[id] === 'solved').length;
            const isActive = d.day === activeDay;
            return (
              <button
                key={d.day}
                type="button"
                onClick={() => {
                  onSelectDay(d.day);
                  onNavigate('today');
                }}
                className={`rounded-md border px-2 py-2 text-left transition-colors cursor-pointer ${
                  isActive
                    ? 'border-[var(--accent)] bg-[var(--accent)]/10'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] hover:bg-[var(--bg-panel-hover)]'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-medium">
                  <span className="text-[var(--text-primary)] tabular-nums">D{d.day}</span>
                  <span
                    className={`font-mono text-[10px] tabular-nums ${
                      done === 9 ? 'text-[var(--status-pass)]' : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {done}/9
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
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
