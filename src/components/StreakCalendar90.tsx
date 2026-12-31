import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Circle,
  Flag,
  Flame,
  Target,
  X,
} from 'lucide-react';
import {
  FINAL_TARGET_DATE,
  TIER1_DEADLINE_DATE,
  computeDaysLeft,
  computeSprintPace,
  computeTarget90Pace,
  formatTargetCountdownLabel,
  getAll90CalendarDates,
  getDeadlineMilestones,
  getElapsedDayFromAnchor,
} from '../lib/deadlines';
import {
  ALL_STREAK_SECTIONS,
  STREAK_GOAL_DAYS,
  STREAK_SECTION_LABELS,
  STREAK_START_DATE,
  SectionStreaksState,
  StreakSectionId,
  computeOverall90DayStreak,
  computeSectionStreak,
  dayDiff,
  getDateSectionSummary,
  getKolkataDateKey,
} from '../lib/sectionStreaks';

type CalendarFilterId = 'all' | StreakSectionId;

const CALENDAR_FILTER_OPTIONS: { id: CalendarFilterId; label: string }[] = [
  { id: 'all', label: 'All Sections' },
  { id: 'sql', label: 'SQL' },
  { id: 'python', label: 'Python' },
  { id: 'dsa', label: 'DSA' },
  { id: 'pyspark', label: 'PySpark' },
  { id: 'modeling', label: 'Modeling' },
  { id: 'design', label: 'Design' },
  { id: 'seniorDe', label: 'Senior DE' },
  { id: 'ai', label: 'AI' },
  { id: 'morningReading', label: 'Reading' },
];

function getWeekdayMonZero(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  const utcDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=Sun..6=Sat
  return (utcDay + 6) % 7; // 0=Mon..6=Sun
}

function getMonthLabel(monthKey: string): string {
  switch (monthKey) {
    case '2027-01':
      return 'Jan 2027';
    case '2027-02':
      return 'Feb 2027';
    case '2027-03':
      return 'Mar 2027';
    default:
      return monthKey;
  }
}

function formatShortWeekday(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', {
    weekday: 'short',
    timeZone: 'UTC',
  });
}

function intensityCellStyle(count: number, isFuture: boolean, isMissed: boolean): string {
  if (count >= 6) {
    return 'bg-emerald-500 border-emerald-400 text-[#052e16]';
  }
  if (count >= 3) {
    return 'bg-emerald-500/60 border-emerald-400/70 text-[var(--text-primary)]';
  }
  if (count >= 1) {
    return 'bg-amber-400/35 border-amber-400/60 text-[var(--text-primary)]';
  }
  if (isFuture) {
    return 'bg-transparent border-dashed border-[var(--border-subtle)]/80 text-[var(--text-muted)]';
  }
  if (isMissed) {
    return 'bg-[var(--bg-canvas)] border-[var(--border-subtle)]/70 text-[var(--text-muted)]';
  }
  return 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-[var(--text-muted)]';
}

export function DashboardReadinessBanner({
  sectionStreaks,
  completedSprintItems,
  totalSprintItems = 270,
  todayKey = getKolkataDateKey(),
}: {
  sectionStreaks: SectionStreaksState;
  completedSprintItems: number;
  totalSprintItems?: number;
  todayKey?: string;
}) {
  const overall = useMemo(
    () => computeOverall90DayStreak(sectionStreaks, todayKey),
    [sectionStreaks, todayKey]
  );
  const elapsedTier1Day = getElapsedDayFromAnchor(todayKey, 30);
  const elapsed90Day = getElapsedDayFromAnchor(todayKey, STREAK_GOAL_DAYS);

  const sprintPace = useMemo(
    () => computeSprintPace(completedSprintItems, todayKey, totalSprintItems),
    [completedSprintItems, todayKey, totalSprintItems]
  );
  const overallPace = useMemo(
    () => computeTarget90Pace(overall.totalQualifiedDays, todayKey, 87),
    [overall.totalQualifiedDays, todayKey]
  );

  const milestones = useMemo(
    () =>
      getDeadlineMilestones(todayKey, {
        tier1Complete: completedSprintItems >= totalSprintItems,
        streak90Complete: overall.totalQualifiedDays >= STREAK_GOAL_DAYS,
        qualifiedDaysCount: overall.totalQualifiedDays,
      }),
    [todayKey, completedSprintItems, totalSprintItems, overall.totalQualifiedDays]
  );

  const countdownLabel = formatTargetCountdownLabel(todayKey);
  const pct90 = Math.min(100, Math.round((overall.totalQualifiedDays / STREAK_GOAL_DAYS) * 100));
  const pctTier1 = Math.min(100, Math.round((completedSprintItems / totalSprintItems) * 100));

  const paceBadgeClass = (status: 'ahead' | 'on-pace' | 'behind') =>
    status === 'ahead'
      ? 'border-[var(--status-pass)]/40 bg-[var(--status-pass)]/10 text-[var(--status-pass)]'
      : status === 'on-pace'
      ? 'border-[var(--accent)]/40 bg-[var(--accent)]/10 text-[var(--accent)]'
      : 'border-[var(--diff-medium)]/40 bg-[var(--diff-medium)]/10 text-[var(--diff-medium)]';

  const statusBadge = (status: 'completed' | 'due-today' | 'upcoming' | 'overdue') => {
    switch (status) {
      case 'completed':
        return (
          <span className="inline-flex items-center gap-1 rounded border border-[var(--status-pass)]/40 bg-[var(--status-pass)]/10 px-1.5 py-0.5 text-[10px] font-medium text-[var(--status-pass)]">
            <CheckCircle2 className="h-2.5 w-2.5" /> Done
          </span>
        );
      case 'due-today':
        return (
          <span className="inline-flex items-center gap-1 rounded border border-[var(--accent)]/50 bg-[var(--accent)]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent)]">
            Due Today
          </span>
        );
      case 'overdue':
        return (
          <span className="inline-flex items-center gap-1 rounded border border-[var(--status-fail)]/40 bg-[var(--status-fail)]/10 px-1.5 py-0.5 text-[10px] font-medium text-[var(--status-fail)]">
            Past Due
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-1.5 py-0.5 text-[10px] text-[var(--text-secondary)]">
            Upcoming
          </span>
        );
    }
  };

  return (
    <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 sm:p-5 space-y-4">
      {/* Top Countdown Pill Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Target className="h-4 w-4 text-[var(--accent)] shrink-0" />
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            90-Day Streak &amp; Tier-1 Readiness
          </h2>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded border border-[var(--accent)]/50 bg-[var(--accent)]/12 px-2.5 py-1 font-mono text-[11px] font-semibold text-[var(--accent)] tabular-nums">
          <Flag className="h-3 w-3 shrink-0" />
          {countdownLabel}
        </span>
      </div>

      {/* Dual Progress Bars */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
              <Flame
                className={`h-3.5 w-3.5 ${
                  overall.completedToday
                    ? 'text-[var(--status-pass)]'
                    : overall.current > 0
                    ? 'text-[var(--accent)]'
                    : 'text-[var(--text-muted)]'
                }`}
              />
              90-Day Overall Streak
            </span>
            <span className="font-mono text-[11px] text-[var(--text-primary)] tabular-nums">
              Day {overall.totalQualifiedDays} / {STREAK_GOAL_DAYS} (Best: {overall.best}d)
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded bg-[var(--bg-panel)]">
            <div
              className="h-full bg-[var(--status-pass)] transition-all"
              style={{ width: `${pct90}%` }}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
            <span className="text-[var(--text-muted)]">
              Requires ≥1 core section + Morning Reading · Cal Day {elapsed90Day}/90
            </span>
            <span className={`rounded border px-1.5 py-0 font-mono ${paceBadgeClass(overallPace.status)}`}>
              {overallPace.label}
            </span>
          </div>
        </div>

        <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[var(--text-primary)]">
              30-Day Tier-1 Readiness
            </span>
            <span className="font-mono text-[11px] text-[var(--text-primary)] tabular-nums">
              Day {elapsedTier1Day} / 30 ({completedSprintItems} / {totalSprintItems} items)
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded bg-[var(--bg-panel)]">
            <div
              className="h-full bg-[var(--accent)] transition-all"
              style={{ width: `${pctTier1}%` }}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
            <span className="text-[var(--text-muted)]">
              Expected by Day {elapsedTier1Day}: {sprintPace.expected}/{totalSprintItems} items
            </span>
            <span className={`rounded border px-1.5 py-0 font-mono ${paceBadgeClass(sprintPace.status)}`}>
              {sprintPace.label}
            </span>
          </div>
        </div>
      </div>

      {/* Milestone Deadlines Strip */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-semibold text-[var(--text-secondary)]">
          Milestone Deadlines (Asia/Kolkata)
        </div>
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 xl:grid-cols-5">
          {milestones.map((m) => (
            <div
              key={m.id}
              className={`rounded border p-2.5 text-[11px] space-y-1 ${
                m.id === 'final-target'
                  ? 'border-[var(--accent)]/50 bg-[var(--accent)]/5'
                  : m.id === 'tier1-sprint'
                  ? 'border-amber-500/35 bg-[var(--bg-canvas)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="font-mono font-semibold text-[var(--text-primary)]">
                  {m.shortDate}
                </span>
                {statusBadge(m.status)}
              </div>
              <div className="font-medium leading-tight text-[var(--text-primary)]">
                {m.label}
              </div>
              <div className="font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
                {m.daysLeft === 0
                  ? `Today · Day ${m.goalDayNumber}`
                  : m.daysLeft > 0
                  ? `${m.daysLeft}d left · ${m.daysInclusive}d incl.`
                  : `${Math.abs(m.daysLeft)}d past · ${m.targetDate}`}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function StreakCalendar90({
  sectionStreaks,
  todayKey = getKolkataDateKey(),
  onJumpToSprintDay,
}: {
  sectionStreaks: SectionStreaksState;
  todayKey?: string;
  onJumpToSprintDay?: (day: number) => void;
}) {
  const [activeFilter, setActiveFilter] = useState<CalendarFilterId>('all');
  const [selectedDate, setSelectedDate] = useState<string>(todayKey);

  const allDates = useMemo(() => getAll90CalendarDates(), []);
  const overall = useMemo(
    () => computeOverall90DayStreak(sectionStreaks, todayKey),
    [sectionStreaks, todayKey]
  );
  const elapsedTier1Day = getElapsedDayFromAnchor(todayKey, 30);

  const activeSectionStreak = useMemo(() => {
    if (activeFilter === 'all') return null;
    return computeSectionStreak(sectionStreaks, activeFilter, todayKey);
  }, [sectionStreaks, activeFilter, todayKey]);

  const monthGroups = useMemo(() => {
    const groups: { monthKey: string; label: string; dates: string[]; offset: number }[] = [];
    for (const monthKey of ['2027-01', '2027-02', '2027-03']) {
      const dates = allDates.filter((d) => d.startsWith(monthKey));
      groups.push({
        monthKey,
        label: getMonthLabel(monthKey),
        dates,
        offset: dates.length > 0 ? getWeekdayMonZero(dates[0]) : 0,
      });
    }
    return groups;
  }, [allDates]);

  const getCellCount = (dateKey: string): number => {
    if (activeFilter === 'all') {
      const summary = getDateSectionSummary(sectionStreaks, dateKey);
      return summary.totalItemCount;
    }
    return sectionStreaks.sections[activeFilter]?.itemsByDate[dateKey]?.length ?? 0;
  };

  const inspectedDate = allDates.includes(selectedDate) ? selectedDate : allDates[0];
  const inspectedSummary = useMemo(
    () => getDateSectionSummary(sectionStreaks, inspectedDate),
    [sectionStreaks, inspectedDate]
  );
  const inspectedSprintDay = dayDiff(inspectedDate, STREAK_START_DATE) + 1;
  const inspectedIsTier1 = inspectedSprintDay >= 1 && inspectedSprintDay <= 30;
  const inspectedDaysToMar28 = computeDaysLeft(FINAL_TARGET_DATE, inspectedDate).daysLeft;

  return (
    <section className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 sm:p-5 space-y-4">
      {/* Header Summary */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
            <Calendar className="h-4 w-4 text-[var(--accent)]" />
            90-Day Streak: {activeSectionStreak ? activeSectionStreak.current : overall.current}d (Best:{' '}
            {activeSectionStreak ? activeSectionStreak.best : overall.best}d)
          </span>
          <span className="text-[var(--text-muted)]">·</span>
          <span className="font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
            Tier-1 Sprint: Day {elapsedTier1Day} / 30
          </span>
          <span className="text-[var(--text-muted)]">·</span>
          <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
            Today: {todayKey}
          </span>
        </div>

        {/* Intensity Legend */}
        <div className="flex items-center gap-1.5 text-[10px] text-[var(--text-muted)]">
          <span>Less</span>
          <span className="h-3 w-3 rounded-[3px] border border-[var(--border-subtle)]/70 bg-[var(--bg-canvas)]" />
          <span className="h-3 w-3 rounded-[3px] border border-amber-400/60 bg-amber-400/35" />
          <span className="h-3 w-3 rounded-[3px] border border-emerald-400/70 bg-emerald-500/60" />
          <span className="h-3 w-3 rounded-[3px] border border-emerald-400 bg-emerald-500" />
          <span>More</span>
        </div>
      </div>

      {/* Section Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        {CALENDAR_FILTER_OPTIONS.map((opt) => {
          const active = activeFilter === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setActiveFilter(opt.id)}
              className={`rounded border px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                active
                  ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* 3-Month 90-Cell Matrix (31 + 28 + 31 = 90 cells) */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {monthGroups.map((group) => (
          <div
            key={group.monthKey}
            className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/40 p-3 space-y-2"
          >
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-[var(--text-primary)]">{group.label}</span>
              <span className="font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
                {group.dates.length} days
              </span>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center font-mono text-[9px] text-[var(--text-muted)]">
              {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((wd, i) => (
                <span key={i}>{wd}</span>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: group.offset }).map((_, i) => (
                <div key={`pad-${i}`} className="h-7" />
              ))}
              {group.dates.map((dateKey) => {
                const dayNum = Number(dateKey.slice(8, 10));
                const sprintDay = dayDiff(dateKey, STREAK_START_DATE) + 1;
                const isTier1Window = sprintDay >= 1 && sprintDay <= 30;
                const isTier1Cutoff = dateKey === TIER1_DEADLINE_DATE;
                const isTargetDeadline = dateKey === FINAL_TARGET_DATE;
                const isToday = dateKey === todayKey;
                const isFuture = dateKey > todayKey;
                const isMissed = dateKey < todayKey;
                const count = getCellCount(dateKey);
                const summary = getDateSectionSummary(sectionStreaks, dateKey);
                const isSelected = dateKey === inspectedDate;

                const tooltipText = [
                  `${dateKey} (${formatShortWeekday(dateKey)})`,
                  isTier1Window ? `Sprint Day ${sprintDay}/30` : 'Post-Sprint Consolidation',
                  isTier1Cutoff ? 'Tier-1 Sprint Cutoff' : '',
                  isTargetDeadline ? 'Target Deadline (Mar 28)' : '',
                  `${summary.coreCount}/9 core · Reading: ${summary.readingCompleted ? 'Done' : 'Pending'}`,
                  count > 0 ? `${count} item(s) logged` : isFuture ? 'Upcoming' : 'No completions',
                ]
                  .filter(Boolean)
                  .join(' · ');

                return (
                  <button
                    key={dateKey}
                    type="button"
                    title={tooltipText}
                    onClick={() => setSelectedDate(dateKey)}
                    className={`relative flex h-7 w-full items-center justify-center rounded-[4px] border font-mono text-[10px] tabular-nums transition-all cursor-pointer ${intensityCellStyle(
                      count,
                      isFuture,
                      isMissed
                    )} ${
                      isTier1Window && !isToday && !isSelected && !isTier1Cutoff
                        ? 'ring-1 ring-inset ring-amber-400/25'
                        : ''
                    } ${
                      isTier1Cutoff
                        ? 'ring-2 ring-amber-400'
                        : isTargetDeadline
                        ? 'ring-2 ring-rose-500'
                        : isToday
                        ? 'ring-2 ring-[var(--text-primary)]'
                        : isSelected
                        ? 'ring-2 ring-[var(--accent)]'
                        : 'hover:ring-1 hover:ring-[var(--accent)]'
                    }`}
                  >
                    {dayNum}
                    {isTier1Cutoff && (
                      <span
                        className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-amber-400"
                        aria-hidden="true"
                      />
                    )}
                    {isTargetDeadline && (
                      <span
                        className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-rose-500"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Marker Key */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-[var(--text-muted)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[2px] ring-1 ring-amber-400/50 bg-[var(--bg-canvas)]" />
          Tier-1 Sprint Window (Jan 1–30)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
          Jan 30 Tier-1 Cutoff
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
          Mar 28 Target Deadline
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[2px] ring-2 ring-[var(--text-primary)] bg-[var(--bg-canvas)]" />
          Today
        </span>
      </div>

      {/* Click-to-Inspect Day Popover / Panel */}
      <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-mono font-semibold text-[var(--text-primary)]">
                {inspectedDate} ({formatShortWeekday(inspectedDate)})
              </span>
              <span className="text-[var(--text-muted)]">·</span>
              <span className="text-[var(--accent)] font-medium">
                {inspectedIsTier1
                  ? `Sprint Day ${inspectedSprintDay} of 30`
                  : 'Post-Sprint Consolidation'}
              </span>
              {inspectedDate === TIER1_DEADLINE_DATE && (
                <span className="rounded border border-amber-400/50 bg-amber-400/10 px-1.5 py-0 text-[10px] font-medium text-amber-300">
                  Tier-1 Cutoff
                </span>
              )}
              {inspectedDate === FINAL_TARGET_DATE && (
                <span className="rounded border border-rose-500/50 bg-rose-500/10 px-1.5 py-0 text-[10px] font-medium text-rose-400">
                  Target Deadline
                </span>
              )}
            </div>
            <div className="text-[11px] text-[var(--text-secondary)]">
              {inspectedDaysToMar28 === 0
                ? 'Target Deadline Day (Mar 28, 2027)'
                : inspectedDaysToMar28 > 0
                ? `${inspectedDaysToMar28} days until Mar 28`
                : `${Math.abs(inspectedDaysToMar28)} days past Mar 28`}{' '}
              · Core completed:{' '}
              <span className="font-mono text-[var(--text-primary)] tabular-nums">
                {inspectedSummary.coreCount} / 9
              </span>{' '}
              · Morning Reading:{' '}
              <span
                className={
                  inspectedSummary.readingCompleted
                    ? 'font-semibold text-[var(--status-pass)]'
                    : 'text-[var(--text-muted)]'
                }
              >
                {inspectedSummary.readingCompleted ? 'Done' : 'Pending'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {inspectedIsTier1 && onJumpToSprintDay && (
              <button
                type="button"
                onClick={() => onJumpToSprintDay(inspectedSprintDay)}
                className="inline-flex items-center gap-1 rounded bg-[var(--accent)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] cursor-pointer"
              >
                Jump to Day {inspectedSprintDay}
                <ArrowRight className="h-3 w-3" />
              </button>
            )}
            {inspectedDate !== todayKey && (
              <button
                type="button"
                onClick={() => setSelectedDate(todayKey)}
                className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                title="Reset to today"
                aria-label="Reset inspected date to today"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>

        {/* Per-Section Checkmarks */}
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
          {ALL_STREAK_SECTIONS.map((sec) => {
            const cnt = inspectedSummary.perSectionCounts[sec] ?? 0;
            const done = cnt > 0;
            return (
              <div
                key={sec}
                className={`flex items-center justify-between gap-1 rounded border px-2 py-1 text-[11px] ${
                  done
                    ? 'border-[var(--status-pass)]/40 bg-[var(--status-pass)]/10 text-[var(--text-primary)]'
                    : 'border-[var(--border-subtle)]/70 bg-[var(--bg-panel)] text-[var(--text-muted)]'
                }`}
              >
                <span className="inline-flex items-center gap-1 truncate">
                  {done ? (
                    <CheckCircle2 className="h-3 w-3 text-[var(--status-pass)] shrink-0" />
                  ) : (
                    <Circle className="h-3 w-3 opacity-50 shrink-0" />
                  )}
                  <span className="truncate">{STREAK_SECTION_LABELS[sec]}</span>
                </span>
                <span className="font-mono text-[10px] tabular-nums">{cnt}</span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
