import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Play,
  RefreshCw,
  Search,
  Sparkles,
} from 'lucide-react';
import {
  SENIOR_DE_PROBLEMS,
  SENIOR_DE_ROUNDS,
  TARGET_COMPANIES,
  getDailySeniorDeProblem,
  getLocalDateKey,
} from '../data/index';
import { Difficulty, ProblemStatus, SeniorDeRound, SourceTag } from '../data/types';
import { BookmarkButton, DifficultyText, StatusIcon } from './shared';

export function SeniorDeView({
  statuses,
  bookmarks,
  swapOffset,
  completedDates,
  streakBadge,
  onSwapRound,
  onOpenProblem,
  onToggleBookmark,
}: {
  statuses: Record<string, ProblemStatus>;
  bookmarks: string[];
  swapOffset: number;
  completedDates: string[];
  streakBadge?: React.ReactNode;
  onSwapRound: () => void;
  onOpenProblem: (id: string) => void;
  onToggleBookmark: (id: string) => void;
}) {
  const [roundFilter, setRoundFilter] = useState<'All' | SeniorDeRound>('All');
  const [diffFilter, setDiffFilter] = useState<'All' | Difficulty>('All');
  const [companyFilter, setCompanyFilter] = useState<string>('All');
  const [sourceFilter, setSourceFilter] = useState<'All' | SourceTag>('All');
  const [pairedOnly, setPairedOnly] = useState(false);
  const [search, setSearch] = useState('');

  const todayKey = getLocalDateKey();
  const dailyProblem = useMemo(
    () => getDailySeniorDeProblem(todayKey, swapOffset),
    [todayKey, swapOffset]
  );

  const isDailyDone =
    completedDates.includes(todayKey) || statuses[dailyProblem.id] === 'solved';

  const totalSolved = useMemo(
    () => SENIOR_DE_PROBLEMS.filter((p) => statuses[p.id] === 'solved').length,
    [statuses]
  );

  const streakCount = useMemo(() => {
    const doneSet = new Set(completedDates);
    let streak = 0;
    const cursor = new Date();
    // If today isn't completed yet, allow active streak starting yesterday
    if (!doneSet.has(getLocalDateKey(cursor))) {
      cursor.setDate(cursor.getDate() - 1);
    }
    while (doneSet.has(getLocalDateKey(cursor))) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
    return streak;
  }, [completedDates]);

  const roundStats = useMemo(
    () =>
      SENIOR_DE_ROUNDS.map((round) => {
        const list = SENIOR_DE_PROBLEMS.filter((p) => p.seniorDeRound === round);
        const solved = list.filter((p) => statuses[p.id] === 'solved').length;
        return { round, total: list.length, solved };
      }),
    [statuses]
  );

  const bookmarkSet = useMemo(() => new Set(bookmarks), [bookmarks]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return SENIOR_DE_PROBLEMS.filter((p) => {
      if (roundFilter !== 'All' && p.seniorDeRound !== roundFilter) return false;
      if (diffFilter !== 'All' && p.difficulty !== diffFilter) return false;
      if (companyFilter !== 'All' && !p.companies.includes(companyFilter)) return false;
      if (sourceFilter !== 'All' && p.sourceTag !== sourceFilter) return false;
      if (pairedOnly && !p.sprintDay) return false;
      if (
        q &&
        !`${p.id} ${p.title} ${p.topic} ${p.seniorDeRound ?? ''} ${p.companies.join(' ')} ${p.prompt}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [roundFilter, diffFilter, companyFilter, sourceFilter, pairedOnly, search]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-lg font-semibold text-[var(--text-primary)]">
            Senior DE (3+ YOE)
          </h1>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Daily Tier 1 candidate-reported rotation plus 90 curated senior questions (SDE-001 to SDE-090) across 6 interview rounds.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums">
          {streakBadge}
          <span className={isDailyDone ? 'text-[var(--status-pass)] font-semibold' : 'text-[var(--accent)] font-semibold'}>
            Daily: {isDailyDone ? '1/1' : '0/1'}
          </span>
          <span className="text-[var(--text-muted)]">·</span>
          <span className="text-[var(--text-secondary)]">
            Bank: {totalSolved}/90
          </span>
          <span className="text-[var(--text-muted)]">·</span>
          <span className="text-[var(--text-secondary)]">
            Streak: {streakCount}d
          </span>
        </div>
      </div>

      {/* Daily Deterministic Rotation Card */}
      <div className="rounded-md border border-[var(--accent)]/60 bg-[var(--bg-panel)] p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1 rounded border border-[var(--accent)]/50 bg-[var(--accent)]/10 px-2 py-0.5 font-medium text-[var(--accent)]">
                <Sparkles className="h-3 w-3" /> Today&apos;s Pick · {todayKey}
              </span>
              <span className="font-mono text-[var(--text-secondary)]">{dailyProblem.id}</span>
              <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[var(--text-primary)]">
                {dailyProblem.seniorDeRound}
              </span>
              <DifficultyText difficulty={dailyProblem.difficulty} />
              <span className="text-[var(--text-muted)]">{dailyProblem.sourceTag}</span>
              {isDailyDone && (
                <span className="inline-flex items-center gap-1 text-[var(--status-pass)] font-medium">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Logged Today (1/1)
                </span>
              )}
            </div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              {dailyProblem.title}
            </h2>
            <p className="max-w-3xl text-xs leading-5 text-[var(--text-secondary)]">
              {dailyProblem.prompt}
            </p>
            <div className="text-[11px] text-[var(--text-muted)]">
              Asked at: {dailyProblem.companies.join(' · ')}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onSwapRound}
              className="inline-flex items-center gap-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] hover:bg-[var(--bg-panel-hover)] whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Swap Round
            </button>
            <button
              type="button"
              onClick={() => onOpenProblem(dailyProblem.id)}
              className="inline-flex items-center gap-1.5 rounded bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] whitespace-nowrap cursor-pointer"
            >
              <Play className="h-3.5 w-3.5" />
              {isDailyDone ? 'Review Question' : "Solve Today's Question"}
            </button>
          </div>
        </div>
      </div>

      {/* 6 Round Breakdown Cards */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        {roundStats.map((rs) => {
          const active = roundFilter === rs.round;
          const pct = rs.total ? Math.round((rs.solved / rs.total) * 100) : 0;
          return (
            <button
              key={rs.round}
              type="button"
              onClick={() => setRoundFilter(active ? 'All' : rs.round)}
              className={`rounded-md border p-3 text-left transition-colors cursor-pointer ${
                active
                  ? 'border-[var(--accent)] bg-[var(--accent)]/10'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] hover:bg-[var(--bg-panel-hover)]'
              }`}
            >
              <div className="truncate text-xs font-medium text-[var(--text-primary)]">
                {rs.round}
              </div>
              <div className="mt-1 flex items-center justify-between font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
                <span>
                  {rs.solved}/{rs.total}
                </span>
                <span>{pct}%</span>
              </div>
              <div className="mt-1.5 h-1 w-full overflow-hidden rounded bg-[var(--bg-canvas)]">
                <div className="h-full bg-[var(--diff-easy)]" style={{ width: `${pct}%` }} />
              </div>
            </button>
          );
        })}
      </div>

      {/* Round Filter Tabs + Controls */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap gap-1.5">
          {(['All', ...SENIOR_DE_ROUNDS] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRoundFilter(r)}
              className={`rounded border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                roundFilter === r
                  ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {r} {r === 'All' ? `(${SENIOR_DE_PROBLEMS.length})` : `(15)`}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search SDE ID, title, round, topic, or company..."
              className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-input)] py-1.5 pl-8 pr-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
          <select
            value={diffFilter}
            onChange={(e) => setDiffFilter(e.target.value as 'All' | Difficulty)}
            className="rounded border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
          >
            <option value="All">Difficulty: All</option>
            <option value="Easy">Easy</option>
            <option value="Medium">Medium</option>
            <option value="Hard">Hard</option>
          </select>
          <select
            value={companyFilter}
            onChange={(e) => setCompanyFilter(e.target.value)}
            className="rounded border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
          >
            <option value="All">Company: All</option>
            {TARGET_COMPANIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value as 'All' | SourceTag)}
            className="rounded border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
          >
            <option value="All">Source: All</option>
            <option value="Candidate-Reported">Candidate-Reported</option>
            <option value="Common Pattern">Common Pattern</option>
            <option value="AI-Generated Practice">AI-Generated Practice</option>
          </select>
          <button
            type="button"
            onClick={() => setPairedOnly((v) => !v)}
            className={`rounded border px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
              pairedOnly
                ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-input)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Paired in 30d Sprint (30)
          </button>
        </div>
      </div>

      {/* 90-Question Dense Table */}
      <div className="overflow-x-auto rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)]">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] text-[var(--text-secondary)]">
              <th className="w-10 px-3 py-2.5 font-medium">St</th>
              <th className="px-3 py-2.5 font-medium">ID</th>
              <th className="px-3 py-2.5 font-medium">Title</th>
              <th className="px-3 py-2.5 font-medium">Round</th>
              <th className="px-3 py-2.5 font-medium">Companies</th>
              <th className="px-3 py-2.5 font-medium">Source</th>
              <th className="px-3 py-2.5 font-medium">Difficulty</th>
              <th className="w-12 px-3 py-2.5 text-right font-medium">Save</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-[var(--text-secondary)]">
                  No Senior DE questions match your filters.
                </td>
              </tr>
            ) : (
              filtered.map((p) => {
                const isToday = p.id === dailyProblem.id;
                return (
                  <tr
                    key={p.id}
                    onClick={() => onOpenProblem(p.id)}
                    className={`border-b border-[var(--border-subtle)]/70 last:border-b-0 hover:bg-[var(--bg-panel-hover)] transition-colors cursor-pointer ${
                      isToday ? 'bg-[var(--accent)]/5' : ''
                    }`}
                  >
                    <td className="px-3 py-2.5">
                      <StatusIcon status={statuses[p.id] ?? 'unattempted'} />
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[var(--text-secondary)] whitespace-nowrap">
                      {p.id}
                    </td>
                    <td className="px-3 py-2.5 font-medium text-[var(--text-primary)] max-w-[340px]">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="truncate">{p.title}</span>
                        {p.sprintDay && (
                          <span className="shrink-0 rounded border border-[var(--diff-easy)]/40 bg-[var(--diff-easy)]/10 px-1.5 py-0 font-mono text-[10px] text-[var(--diff-easy)]">
                            Sprint D{p.sprintDay}
                          </span>
                        )}
                        {isToday && (
                          <span className="shrink-0 rounded border border-[var(--accent)]/40 bg-[var(--accent)]/10 px-1.5 py-0 text-[10px] text-[var(--accent)]">
                            Today
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-[var(--text-secondary)] whitespace-nowrap">
                      {p.seniorDeRound}
                    </td>
                    <td className="px-3 py-2.5 text-[var(--text-muted)] whitespace-nowrap max-w-[160px] truncate">
                      {p.companies.join(', ')}
                    </td>
                    <td className="px-3 py-2.5 text-[var(--text-secondary)] whitespace-nowrap">
                      {p.sourceTag}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <DifficultyText difficulty={p.difficulty} />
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
              })
            )}
          </tbody>
        </table>
      </div>
      <div className="text-xs text-[var(--text-muted)] tabular-nums">
        Showing {filtered.length} of {SENIOR_DE_PROBLEMS.length} Senior DE questions
      </div>
    </div>
  );
}
