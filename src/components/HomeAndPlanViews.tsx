import React, { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, CloudCheck, Play } from 'lucide-react';
import {
  ALL_PROBLEMS,
  NEETCODE_12_TOPICS,
  PROBLEMS_BY_ID,
  PROBLEMS_BY_TRACK,
} from '../data/index';
import { DAILY_PLAN_DAYS, DAILY_PLAN_INTEGRITY, getDayPlan } from '../data/dailyPlan';
import { PlanContext, ProblemStatus, RouteId, SubmissionRecord, TrackId } from '../data/types';
import { BookmarkButton, DifficultyText, StatusIcon } from './shared';

export function HomeView({
  activeDay,
  statuses,
  bookmarks,
  revisionQueue,
  submissions,
  activityTimestamps,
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
  onNavigate: (route: RouteId) => void;
  onOpenProblem: (id: string, planContext?: PlanContext | null) => void;
  onSelectDay: (day: number) => void;
}) {
  const dayPlan = getDayPlan(activeDay);
  const daySolved = dayPlan.slots.filter((s) => statuses[s.problemId] === 'solved').length;
  const totalSolved = useMemo(
    () => ALL_PROBLEMS.filter((p) => statuses[p.id] === 'solved').length,
    [statuses]
  );

  const nextSlot =
    dayPlan.slots.find((s) => statuses[s.problemId] !== 'solved') ?? dayPlan.slots[0];

  const tracks: TrackId[] = [
    'SQL',
    'Python',
    'DSA',
    'PySpark',
    'Data Modelling',
    'System Design',
    'Data Engineering',
    'Senior DE',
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

  // Recently attempted (deduplicated from submissions)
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

  // Weakest topics: lowest solved % among topics with >= 3 problems (prioritizing attempted/failed)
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
              Day {dayPlan.day} of 12 · {dayPlan.phase}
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
                onOpenProblem(nextSlot.problemId, {
                  day: dayPlan.day,
                  queue: dayPlan.slots.map((s) => s.problemId),
                })
              }
              className="inline-flex items-center gap-1.5 rounded bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] whitespace-nowrap cursor-pointer"
            >
              <Play className="h-3.5 w-3.5" />
              Continue {nextSlot.problemId}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('today')}
              className="inline-flex items-center gap-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-panel-hover)] whitespace-nowrap cursor-pointer"
            >
              Today&apos;s Practice ({daySolved} / 12)
            </button>
          </div>
        </div>

        <div className="mt-4 h-1.5 w-full overflow-hidden rounded bg-[var(--bg-canvas)]">
          <div
            className="h-full bg-[var(--accent)] transition-all"
            style={{ width: `${Math.round((daySolved / 12) * 100)}%` }}
          />
        </div>
      </div>

      {/* Key Metrics Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4">
          <div className="text-xs text-[var(--text-secondary)]">Today&apos;s Progress</div>
          <div className="mt-1 text-2xl font-semibold text-[var(--text-primary)] tabular-nums">
            {daySolved} / 12
          </div>
          <div className="mt-1 text-[11px] text-[var(--text-muted)]">Day {activeDay} active</div>
        </div>
        <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4">
          <div className="text-xs text-[var(--text-secondary)]">Total Solved</div>
          <div className="mt-1 text-2xl font-semibold text-[var(--status-pass)] tabular-nums">
            {totalSolved} / {ALL_PROBLEMS.length}
          </div>
          <div className="mt-1 text-[11px] text-[var(--text-muted)]">
            {DAILY_PLAN_INTEGRITY.uniqueIdCount} daily plan IDs verified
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

      {/* 4 Focus Widgets: Recently Attempted, Bookmarks, Needs Revision, Weakest Topics */}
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

      {/* Track Mastery Grid (8 tracks) */}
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

      {/* Quick 12-Day Selector */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">12-Day Practice Switcher (All Unlocked)</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
          {DAILY_PLAN_DAYS.map((d) => {
            const done = d.slots.filter((s) => statuses[s.problemId] === 'solved').length;
            const isActive = d.day === activeDay;
            return (
              <button
                key={d.day}
                type="button"
                onClick={() => {
                  onSelectDay(d.day);
                  onNavigate('today');
                }}
                className={`rounded-md border p-2.5 text-left transition-colors cursor-pointer ${
                  isActive
                    ? 'border-[var(--accent)] bg-[var(--accent)]/10'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] hover:bg-[var(--bg-panel-hover)]'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-medium">
                  <span className="text-[var(--text-primary)] tabular-nums">Day {d.day}</span>
                  <span className="font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
                    {done}/12
                  </span>
                </div>
                <div className="mt-1 truncate text-[11px] text-[var(--text-muted)]">{d.title}</div>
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
  onSelectDay,
  onSetStatus,
  onOpenProblem,
  onToggleBookmark,
}: {
  activeDay: number;
  statuses: Record<string, ProblemStatus>;
  bookmarks: string[];
  updatedAt: string;
  onSelectDay: (day: number) => void;
  onSetStatus: (id: string, status: ProblemStatus) => void;
  onOpenProblem: (id: string, planContext?: PlanContext | null) => void;
  onToggleBookmark: (id: string) => void;
}) {
  const dayPlan = getDayPlan(activeDay);
  const dayPlanQueue = useMemo(() => dayPlan.slots.map((s) => s.problemId), [dayPlan]);
  const doneCount = dayPlan.slots.filter((s) => statuses[s.problemId] === 'solved').length;
  const bookmarkSet = useMemo(() => new Set(bookmarks), [bookmarks]);

  // NeetCode-style grouping by Track preserving day slot order
  const groupedSlots = useMemo(() => {
    const map = new Map<TrackId, typeof dayPlan.slots>();
    for (const slot of dayPlan.slots) {
      const list = map.get(slot.track) ?? [];
      list.push(slot);
      map.set(slot.track, list);
    }
    return Array.from(map.entries());
  }, [dayPlan]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-xs text-[var(--text-secondary)]">{dayPlan.phase}</div>
          <h1 className="text-lg font-semibold text-[var(--text-primary)]">
            Day {dayPlan.day}: {dayPlan.title}
          </h1>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">{dayPlan.focus}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1 text-[11px] text-[var(--text-secondary)]">
            <CloudCheck className="h-3.5 w-3.5 text-[var(--status-pass)]" />
            Autosaved · {new Date(updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
          <div className="text-sm font-semibold text-[var(--accent)] tabular-nums">
            Today&apos;s Progress: {doneCount} / 12
          </div>
        </div>
      </div>

      {/* Day Pills (All Unlocked) */}
      <div className="flex flex-wrap gap-1.5">
        {DAILY_PLAN_DAYS.map((d) => {
          const solved = d.slots.filter((s) => statuses[s.problemId] === 'solved').length;
          return (
            <button
              key={d.day}
              type="button"
              onClick={() => onSelectDay(d.day)}
              className={`rounded border px-3 py-1.5 text-xs font-medium tabular-nums transition-colors cursor-pointer ${
                d.day === activeDay
                  ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Day {d.day} · {solved}/12
            </button>
          );
        })}
      </div>

      {/* NeetCode-Style Grouped 12 Unique Assignments */}
      <div className="space-y-3">
        {groupedSlots.map(([track, slots]) => {
          const trackSolved = slots.filter((s) => statuses[s.problemId] === 'solved').length;
          return (
            <div
              key={track}
              className="overflow-x-auto rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)]"
            >
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-3.5 py-2 text-xs">
                <span className="font-semibold text-[var(--text-primary)]">{track}</span>
                <span className="font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
                  {trackSolved} / {slots.length}
                </span>
              </div>
              <table className="w-full border-collapse text-left text-xs">
                <tbody>
                  {slots.map((slot) => {
                    const p = PROBLEMS_BY_ID[slot.problemId];
                    if (!p) return null;
                    const st = statuses[p.id] ?? 'unattempted';
                    return (
                      <tr
                        key={slot.problemId}
                        onClick={() =>
                          onOpenProblem(p.id, {
                            day: dayPlan.day,
                            queue: dayPlanQueue,
                          })
                        }
                        className="border-b border-[var(--border-subtle)]/70 last:border-b-0 hover:bg-[var(--bg-panel-hover)] cursor-pointer"
                      >
                        <td className="w-10 px-3 py-2.5">
                          <StatusIcon status={st} />
                        </td>
                        <td className="w-24 px-3 py-2.5 font-mono text-[var(--text-secondary)] whitespace-nowrap">
                          {p.id}
                        </td>
                        <td className="px-3 py-2.5 font-medium text-[var(--text-primary)]">
                          {p.title}
                        </td>
                        <td className="w-20 px-3 py-2.5 whitespace-nowrap">
                          <DifficultyText difficulty={p.difficulty} />
                        </td>
                        <td
                          className="w-36 px-3 py-2.5"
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
                          className="w-12 px-3 py-2.5 text-right"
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
      </div>
    </div>
  );
}

export function StudyPlansView({
  statuses,
  onSelectDay,
  onNavigate,
  onOpenProblem,
}: {
  statuses: Record<string, ProblemStatus>;
  onSelectDay: (day: number) => void;
  onNavigate: (route: RouteId) => void;
  onOpenProblem: (id: string, planContext?: PlanContext | null) => void;
}) {
  const phases = useMemo(() => {
    const map = new Map<string, typeof DAILY_PLAN_DAYS>();
    for (const d of DAILY_PLAN_DAYS) {
      const list = map.get(d.phase) ?? [];
      list.push(d);
      map.set(d.phase, list);
    }
    return Array.from(map.entries());
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-semibold text-[var(--text-primary)]">12-Day Study Plans</h1>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          144 unique assignments across 12 days (zero duplicates across days). Every day is unlocked for free ordering.
        </p>
      </div>

      <div className="space-y-4">
        {phases.map(([phase, days]) => (
          <div key={phase} className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-3">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">{phase}</h2>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {days.map((d) => {
                const done = d.slots.filter((s) => statuses[s.problemId] === 'solved').length;
                return (
                  <div
                    key={d.day}
                    className="flex flex-col justify-between rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5"
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono font-semibold text-[var(--accent)]">Day {d.day}</span>
                        <span className="inline-flex items-center gap-1 text-[var(--text-secondary)] tabular-nums">
                          {done === 12 && <CheckCircle2 className="h-3.5 w-3.5 text-[var(--status-pass)]" />}
                          {done} / 12
                        </span>
                      </div>
                      <h3 className="mt-1.5 text-sm font-medium text-[var(--text-primary)]">{d.title}</h3>
                      <p className="mt-1 text-xs text-[var(--text-secondary)] leading-5">{d.focus}</p>
                    </div>
                    <div className="mt-3 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const firstUnsolved =
                            d.slots.find((s) => statuses[s.problemId] !== 'solved')?.problemId ??
                            d.slots[0].problemId;
                          onSelectDay(d.day);
                          onOpenProblem(firstUnsolved, {
                            day: d.day,
                            queue: d.slots.map((s) => s.problemId),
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
  onOpenProblem,
}: {
  statuses: Record<string, ProblemStatus>;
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
      <div>
        <h1 className="text-lg font-semibold text-[var(--text-primary)]">DSA · NeetCode 12-Topic Roadmap</h1>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          {dsaList.length} Python 3 problems organized across the core algorithmic patterns evaluated in DE coding screens.
        </p>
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
