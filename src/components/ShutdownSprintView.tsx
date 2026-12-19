import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Flame,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Timer,
} from 'lucide-react';
import { ALL_QUESTIONS } from '../data/questions';
import {
  SHUTDOWN_SPRINT_DAYS,
  SHUTDOWN_SPRINT_TOPIC_AREAS,
  TOTAL_SHUTDOWN_SPRINT_DAYS,
  TOTAL_SHUTDOWN_SPRINT_ITEMS,
  getCalibratedDifficultyLabel,
} from '../data/shutdownSprint';
import {
  Question,
  ShutdownSprintSlotType,
  ShutdownSprintState,
} from '../types/platform';
import { renderCleanText } from './CleanFormattedText';

interface ShutdownSprintViewProps {
  sprintState: ShutdownSprintState;
  solvedQuestionIds: string[];
  mistakeLogCount: number;
  onToggleItem: (itemId: string) => void;
  onChangeActiveDay: (dayNumber: number) => void;
  onSaveDayNote: (dayNumber: number, note: string) => void;
  onResetSprint: () => void;
  onOpenQuestion: (question: Question, mode?: 'solve' | 'learn') => void;
  onStartTimedMock: () => void;
  onOpenMistakeVault: () => void;
  onOpenCarlBank: () => void;
  onOpenStudyPlan: () => void;
}

export const ShutdownSprintView: React.FC<ShutdownSprintViewProps> = ({
  sprintState,
  solvedQuestionIds,
  mistakeLogCount,
  onToggleItem,
  onChangeActiveDay,
  onSaveDayNote,
  onResetSprint,
  onOpenQuestion,
  onStartTimedMock,
  onOpenMistakeVault,
  onOpenCarlBank,
  onOpenStudyPlan,
}) => {
  const [filterMode, setFilterMode] = useState<'all' | 'remaining' | 'completed'>('all');
  const [expandedTopics, setExpandedTopics] = useState<Record<ShutdownSprintSlotType, boolean>>({
    'de-concept': true,
    'sql-1': false,
    'sql-2': false,
    python: false,
    dsa: false,
    pyspark: false,
    modeling: false,
    sysdesign: false,
    wildcard: false,
  });
  const [expandedDays, setExpandedDays] = useState<Record<number, boolean>>(() => ({
    [sprintState.activeDay]: true,
  }));
  const [confirmReset, setConfirmReset] = useState(false);

  const toggleTopicAccordion = (slotType: ShutdownSprintSlotType) => {
    setExpandedTopics((prev) => ({
      ...prev,
      [slotType]: !prev[slotType],
    }));
  };

  const setAllTopicAccordions = (open: boolean) => {
    const next = {} as Record<ShutdownSprintSlotType, boolean>;
    for (const area of SHUTDOWN_SPRINT_TOPIC_AREAS) next[area.slotType] = open;
    setExpandedTopics(next);
  };

  const questionById = useMemo(() => {
    const map = new Map<string, Question>();
    for (const q of ALL_QUESTIONS) map.set(q.id, q);
    return map;
  }, []);

  const completedSet = useMemo(
    () => new Set(sprintState.completedItemIds),
    [sprintState.completedItemIds]
  );
  const solvedSet = useMemo(() => new Set(solvedQuestionIds), [solvedQuestionIds]);

  const totalCleared = useMemo(() => {
    let count = 0;
    for (const day of SHUTDOWN_SPRINT_DAYS) {
      for (const item of day.items) {
        if (completedSet.has(item.id) || solvedSet.has(item.questionId)) {
          count += 1;
        }
      }
    }
    return count;
  }, [completedSet, solvedSet]);

  const overallPct = Math.round((totalCleared / TOTAL_SHUTDOWN_SPRINT_ITEMS) * 100);

  const daysCompletedCount = useMemo(() => {
    return SHUTDOWN_SPRINT_DAYS.filter((day) =>
      day.items.every(
        (item) => completedSet.has(item.id) || solvedSet.has(item.questionId)
      )
    ).length;
  }, [completedSet, solvedSet]);

  const visibleDays = useMemo(() => {
    return SHUTDOWN_SPRINT_DAYS.filter((day) => {
      const doneCount = day.items.filter(
        (item) => completedSet.has(item.id) || solvedSet.has(item.questionId)
      ).length;
      if (filterMode === 'remaining') return doneCount < day.items.length;
      if (filterMode === 'completed') return doneCount === day.items.length;
      return true;
    });
  }, [filterMode, completedSet, solvedSet]);

  const toggleDayAccordion = (dayNumber: number) => {
    setExpandedDays((prev) => ({
      ...prev,
      [dayNumber]: !prev[dayNumber],
    }));
  };

  const setAllAccordions = (open: boolean) => {
    const next: Record<number, boolean> = {};
    for (const d of SHUTDOWN_SPRINT_DAYS) next[d.dayNumber] = open;
    setExpandedDays(next);
  };

  const handleResumeNext = (dayNum?: number) => {
    const scope = dayNum
      ? SHUTDOWN_SPRINT_DAYS.filter((d) => d.dayNumber === dayNum)
      : [
          ...SHUTDOWN_SPRINT_DAYS.filter((d) => d.dayNumber >= sprintState.activeDay),
          ...SHUTDOWN_SPRINT_DAYS.filter((d) => d.dayNumber < sprintState.activeDay),
        ];
    for (const day of scope) {
      const next = day.items.find(
        (item) => !completedSet.has(item.id) && !solvedSet.has(item.questionId)
      );
      if (next) {
        const q = questionById.get(next.questionId);
        if (q) {
          onChangeActiveDay(day.dayNumber);
          onOpenQuestion(q, 'solve');
          return;
        }
      }
    }
    const fallbackDay = SHUTDOWN_SPRINT_DAYS[Math.max(0, (dayNum || sprintState.activeDay) - 1)];
    const fallbackQ = questionById.get(fallbackDay.items[0].questionId);
    if (fallbackQ) onOpenQuestion(fallbackQ, 'solve');
  };

  return (
    <div className="space-y-5">
      {/* Summary Header Card */}
      <section className="clay-card p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-xl font-extrabold text-primary tracking-tight">
                Shutdown Sprint · Dec 19 – Jan 1
              </h1>
              <span className="px-2.5 py-0.5 rounded-full bg-elevated border border-subtle text-[11px] font-bold text-muted whitespace-nowrap">
                14-Day Integrated Crash Course
              </span>
            </div>
            <p className="text-xs text-muted leading-relaxed max-w-3xl">
              Every day links one DE engineering theme across 9 sequential layers — from an approachable Easy SQL warm-up through edge-case SQL, Python, DSA, PySpark, Data Modeling, and System Design.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleResumeNext()}
              className="clay-btn-coral px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Resume Today's Loop</span>
            </button>
            <button
              type="button"
              onClick={onStartTimedMock}
              className="clay-btn-teal px-3.5 py-2 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Timer className="w-3.5 h-3.5" />
              <span>45-Min Timed Mock</span>
            </button>
            <button
              type="button"
              onClick={onOpenMistakeVault}
              className="clay-pill px-3 py-2 text-xs font-bold text-primary hover:text-accent inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShieldAlert className="w-3.5 h-3.5 text-accent" />
              <span>Mistake Vault ({mistakeLogCount})</span>
            </button>
          </div>
        </div>

        {/* Metrics Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="clay-inset p-3 space-y-0.5">
            <div className="text-[10.5px] font-bold uppercase tracking-wider text-muted">
              Items Cleared
            </div>
            <div className="font-mono text-lg font-extrabold text-primary tabular-nums">
              {totalCleared} / {TOTAL_SHUTDOWN_SPRINT_ITEMS}
            </div>
          </div>
          <div className="clay-inset p-3 space-y-0.5">
            <div className="text-[10.5px] font-bold uppercase tracking-wider text-muted">
              Active Day
            </div>
            <div className="font-mono text-lg font-extrabold text-accent tabular-nums">
              Day {sprintState.activeDay} / {TOTAL_SHUTDOWN_SPRINT_DAYS}
            </div>
          </div>
          <div className="clay-inset p-3 space-y-0.5">
            <div className="text-[10.5px] font-bold uppercase tracking-wider text-muted">
              Full Days Cleared
            </div>
            <div className="font-mono text-lg font-extrabold text-primary tabular-nums">
              {daysCompletedCount} / {TOTAL_SHUTDOWN_SPRINT_DAYS}
            </div>
          </div>
          <div className="clay-inset p-3 space-y-0.5">
            <div className="text-[10.5px] font-bold uppercase tracking-wider text-muted">
              Sprint Streak
            </div>
            <div className="font-mono text-lg font-extrabold text-primary inline-flex items-center gap-1.5 tabular-nums">
              <Flame className="w-4 h-4 text-accent" />
              <span>{sprintState.streakDays} days</span>
            </div>
          </div>
        </div>

        {/* Overall Progress Bar + Controls */}
        <div className="space-y-2">
          <div className="w-full h-2.5 rounded-full bg-elevated border border-subtle overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${Math.max(totalCleared > 0 ? 2 : 0, overallPct)}%`,
                backgroundColor: 'var(--accent-primary)',
              }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'All 14 Days' },
                  { id: 'remaining', label: 'In Progress' },
                  { id: 'completed', label: 'Cleared' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterMode(tab.id)}
                  className={`px-3 py-1 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                    filterMode === tab.id
                      ? 'clay-btn-coral'
                      : 'clay-pill text-primary hover:text-accent'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setAllAccordions(true)}
                className="clay-pill px-2.5 py-1 text-[11px] font-bold text-primary hover:text-accent whitespace-nowrap shrink-0 cursor-pointer"
              >
                Expand All
              </button>
              <button
                type="button"
                onClick={() => setAllAccordions(false)}
                className="clay-pill px-2.5 py-1 text-[11px] font-bold text-primary hover:text-accent whitespace-nowrap shrink-0 cursor-pointer"
              >
                Collapse All
              </button>
              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="clay-pill px-2.5 py-1 text-[11px] font-bold text-muted hover:text-primary inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset Sprint</span>
                </button>
              ) : (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      onResetSprint();
                      setConfirmReset(false);
                    }}
                    className="badge-hard px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Confirm Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="clay-pill px-2 py-1 text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* FIRST SECTION: Clickable Sprint Topics Directory (All 9 Areas in Loop Order) */}
      <section aria-label="Sprint Topics Covered" className="clay-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-subtle">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-lg font-extrabold text-primary tracking-tight">
                Sprint Topics Covered
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-elevated border border-subtle text-[10.5px] font-bold text-accent whitespace-nowrap">
                9 Areas × 14 Days
              </span>
            </div>
            <p className="text-xs text-muted leading-relaxed">
              Browse every topic area in exact loop sequence. Click any Day row to open it directly in the Solve workspace synced to that Day and stage.
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setAllTopicAccordions(true)}
              className="clay-pill px-2.5 py-1 text-[11px] font-bold text-primary hover:text-accent whitespace-nowrap cursor-pointer"
            >
              Expand Topics
            </button>
            <button
              type="button"
              onClick={() => setAllTopicAccordions(false)}
              className="clay-pill px-2.5 py-1 text-[11px] font-bold text-primary hover:text-accent whitespace-nowrap cursor-pointer"
            >
              Collapse Topics
            </button>
          </div>
        </div>

        {/* Exact Loop Sequence Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-[11px] whitespace-nowrap">
          {SHUTDOWN_SPRINT_TOPIC_AREAS.map((area, idx) => (
            <React.Fragment key={`seq-${area.slotType}`}>
              {idx > 0 && (
                <span className="text-muted font-bold shrink-0" aria-hidden="true">
                  →
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  setExpandedTopics((prev) => ({ ...prev, [area.slotType]: true }));
                  document
                    .getElementById(`sprint-topic-${area.slotType}`)
                    ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                }}
                className={`px-2.5 py-1 rounded-full font-bold shrink-0 cursor-pointer transition-colors ${
                  expandedTopics[area.slotType]
                    ? 'btn-submit-primary'
                    : 'clay-pill text-primary hover:text-accent'
                }`}
              >
                {area.label}
              </button>
            </React.Fragment>
          ))}
        </div>

        {/* 9 Collapsible Topic Accordions */}
        <div className="space-y-2.5">
          {SHUTDOWN_SPRINT_TOPIC_AREAS.map((area, areaIdx) => {
            const isOpen = Boolean(expandedTopics[area.slotType]);
            const areaRows = SHUTDOWN_SPRINT_DAYS.map((day) => {
              const item = day.items.find((it) => it.slotType === area.slotType)!;
              const q = questionById.get(item.questionId);
              const isChecked =
                completedSet.has(item.id) || (q ? solvedSet.has(q.id) : false);
              return { day, item, q, isChecked };
            });
            const clearedInArea = areaRows.filter((r) => r.isChecked).length;
            const areaPct = Math.round((clearedInArea / TOTAL_SHUTDOWN_SPRINT_DAYS) * 100);

            return (
              <div
                key={area.slotType}
                id={`sprint-topic-${area.slotType}`}
                className="rounded-2xl border border-subtle bg-card overflow-hidden"
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => toggleTopicAccordion(area.slotType)}
                  className="w-full px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-left hover:bg-elevated/45 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span className="w-6 h-6 rounded-lg bg-elevated border border-subtle flex items-center justify-center text-muted shrink-0">
                      {isOpen ? (
                        <ChevronDown className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[10.5px] font-extrabold text-accent tabular-nums">
                          {areaIdx + 1}.
                        </span>
                        <h3 className="font-display text-sm font-extrabold text-primary">
                          {area.label}
                        </h3>
                        <span className="text-[11px] text-muted hidden md:inline">
                          · {area.description}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <div className="hidden sm:block w-20 h-1.5 rounded-full bg-elevated border border-subtle overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${areaPct}%`,
                          backgroundColor: 'var(--accent-primary)',
                        }}
                      />
                    </div>
                    <span className="font-mono text-[11px] font-bold text-primary tabular-nums whitespace-nowrap">
                      {clearedInArea} / {TOTAL_SHUTDOWN_SPRINT_DAYS}
                    </span>
                  </div>
                </button>

                {isOpen && (
                  <div className="border-t border-subtle divide-y divide-subtle/70">
                    {areaRows.map(({ day, item, q, isChecked }) => {
                      const diffLabel = getCalibratedDifficultyLabel(
                        item.slotType,
                        q?.difficulty
                      );
                      const isActiveDayRow = day.dayNumber === sprintState.activeDay;

                      return (
                        <div
                          key={item.id}
                          className={`px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition-colors ${
                            isActiveDayRow ? 'bg-[var(--accent-soft-bg)]/55' : 'hover:bg-elevated/40'
                          }`}
                        >
                          <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                            <button
                              type="button"
                              role="checkbox"
                              aria-checked={isChecked}
                              aria-label={`Toggle Day ${day.dayNumber} ${area.label}`}
                              onClick={() => onToggleItem(item.id)}
                              style={
                                isChecked
                                  ? {
                                      backgroundColor: 'var(--accent-primary)',
                                      color: 'var(--accent-text-on-primary)',
                                      borderColor: 'transparent',
                                    }
                                  : undefined
                              }
                              className={`mt-0.5 sm:mt-0 w-4 h-4 rounded flex items-center justify-center shrink-0 border transition-colors cursor-pointer ${
                                isChecked
                                  ? ''
                                  : 'bg-elevated border-subtle hover:border-accent'
                              }`}
                            >
                              {isChecked && <Check className="w-3 h-3 stroke-[2.75]" />}
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                onChangeActiveDay(day.dayNumber);
                                if (q) onOpenQuestion(q, 'solve');
                              }}
                              className="min-w-0 flex-1 text-left space-y-0.5 cursor-pointer group"
                            >
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-mono text-[10.5px] font-extrabold text-accent px-2 py-0.5 rounded-full bg-elevated border border-subtle whitespace-nowrap tabular-nums">
                                  Day {String(day.dayNumber).padStart(2, '0')}
                                </span>
                                <span className="text-[10.5px] font-semibold text-muted whitespace-nowrap">
                                  {renderCleanText(day.domainTag)}
                                </span>
                                <span
                                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded whitespace-nowrap ${
                                    diffLabel === 'Easy' || diffLabel === 'Foundation'
                                      ? 'badge-easy'
                                      : diffLabel === 'Medium'
                                      ? 'badge-medium'
                                      : 'badge-hard'
                                  }`}
                                >
                                  {diffLabel}
                                </span>
                              </div>
                              <div
                                className={`text-xs font-bold leading-snug group-hover:text-accent transition-colors ${
                                  isChecked ? 'line-through text-muted' : 'text-primary'
                                }`}
                              >
                                {q ? renderCleanText(q.title) : renderCleanText(item.quickNote)}
                              </div>
                            </button>
                          </div>

                          {q && (
                            <button
                              type="button"
                              onClick={() => {
                                onChangeActiveDay(day.dayNumber);
                                onOpenQuestion(q, 'solve');
                              }}
                              className="clay-pill px-2.5 py-1 text-[11px] font-bold text-primary hover:text-accent inline-flex items-center gap-1 whitespace-nowrap shrink-0 self-start sm:self-center ml-7 sm:ml-0 cursor-pointer"
                            >
                              <span>Solve</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 14 Collapsible Day Accordions */}
      <div className="space-y-3">
        <div className="px-1 flex items-center justify-between">
          <h2 className="font-display text-base font-extrabold text-primary">
            Day-by-Day 14-Day Schedule (Dec 19 – Jan 1)
          </h2>
          <span className="text-[11px] font-mono font-semibold text-muted">
            {visibleDays.length} days shown
          </span>
        </div>
        {visibleDays.length === 0 ? (
          <div className="clay-card p-6 text-center space-y-2">
            <p className="text-sm font-bold text-primary">
              No sprint days match this filter.
            </p>
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className="clay-pill px-3.5 py-1.5 text-xs font-bold text-accent cursor-pointer"
            >
              Show All 14 Days
            </button>
          </div>
        ) : (
          visibleDays.map((day) => {
            const isOpen = Boolean(expandedDays[day.dayNumber]);
            const isActiveDay = sprintState.activeDay === day.dayNumber;
            const dayCleared = day.items.filter(
              (item) => completedSet.has(item.id) || solvedSet.has(item.questionId)
            ).length;
            const dayPct = Math.round((dayCleared / day.items.length) * 100);
            const allDone = dayCleared === day.items.length;

            return (
              <section
                key={day.dayNumber}
                aria-label={`Day ${day.dayNumber}: ${day.conceptTitle}`}
                className={`clay-card overflow-hidden transition-colors ${
                  isActiveDay ? 'border-accent/45' : ''
                }`}
              >
                {/* Accordion Header */}
                <div className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 bg-card">
                  <button
                    type="button"
                    onClick={() => toggleDayAccordion(day.dayNumber)}
                    aria-expanded={isOpen}
                    className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <span className="w-7 h-7 rounded-xl bg-elevated border border-subtle flex items-center justify-center text-muted shrink-0">
                      {isOpen ? (
                        <ChevronDown className="w-4 h-4" />
                      ) : (
                        <ChevronRight className="w-4 h-4" />
                      )}
                    </span>

                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[11px] font-extrabold text-accent tabular-nums whitespace-nowrap">
                          Day {String(day.dayNumber).padStart(2, '0')} · {day.dateLabel}
                        </span>
                        {isActiveDay && (
                          <span className="px-2 py-0.5 rounded-full bg-elevated border border-accent/40 text-[10px] font-bold text-accent whitespace-nowrap">
                            Active Day
                          </span>
                        )}
                        {allDone && (
                          <span className="badge-easy px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap">
                            Cleared
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <h2 className="font-display text-sm sm:text-base font-extrabold text-primary">
                          {renderCleanText(day.conceptTitle)}
                        </h2>
                        <span className="text-xs font-semibold text-accent">
                          {renderCleanText(day.domainTag)}
                        </span>
                        <span className="text-[11px] text-muted">
                          · {renderCleanText(day.phaseNote)}
                        </span>
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <div className="hidden sm:flex items-center gap-2">
                      <div className="w-24 h-1.5 rounded-full bg-elevated border border-subtle overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${dayPct}%`,
                            backgroundColor: 'var(--accent-primary)',
                          }}
                        />
                      </div>
                      <span className="font-mono text-xs font-bold text-primary tabular-nums whitespace-nowrap">
                        {dayCleared}/9
                      </span>
                    </div>

                    {!isActiveDay && (
                      <button
                        type="button"
                        onClick={() => {
                          onChangeActiveDay(day.dayNumber);
                          setExpandedDays((prev) => ({ ...prev, [day.dayNumber]: true }));
                        }}
                        className="clay-pill px-2.5 py-1 text-[11px] font-bold text-primary hover:text-accent whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Set Active
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleResumeNext(day.dayNumber)}
                      className="clay-btn-coral px-3 py-1.5 text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>Start Day {day.dayNumber}</span>
                    </button>
                  </div>
                </div>

                {/* Accordion Body */}
                {isOpen && (
                  <div className="px-4 pb-4 pt-2 border-t border-subtle space-y-3 bg-surface-muted/30">
                    <div className="divide-y divide-subtle/70 rounded-xl border border-subtle bg-card overflow-hidden">
                      {day.items.map((item) => {
                        const q = questionById.get(item.questionId);
                        const isChecked =
                          completedSet.has(item.id) || (q ? solvedSet.has(q.id) : false);

                        return (
                          <div
                            key={item.id}
                            className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-elevated/45 transition-colors"
                          >
                            <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                              <button
                                type="button"
                                role="checkbox"
                                aria-checked={isChecked}
                                aria-label={`Toggle ${item.slotLabel}`}
                                onClick={() => onToggleItem(item.id)}
                                className={`mt-0.5 sm:mt-0 w-4 h-4 rounded flex items-center justify-center shrink-0 border transition-colors cursor-pointer ${
                                  isChecked
                                    ? 'bg-accent border-accent text-accent-contrast'
                                    : 'bg-elevated border-subtle hover:border-accent'
                                }`}
                              >
                                {isChecked && <Check className="w-3 h-3 stroke-[2.5]" />}
                              </button>

                              <div className="min-w-0 flex-1 space-y-0.5">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-[11px] font-bold text-accent whitespace-nowrap">
                                    {item.slotIndex}. {item.slotLabel}
                                  </span>
                                  {(() => {
                                    const diffLabel = getCalibratedDifficultyLabel(
                                      item.slotType,
                                      q?.difficulty
                                    );
                                    return (
                                      <span
                                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded whitespace-nowrap ${
                                          diffLabel === 'Easy' || diffLabel === 'Foundation'
                                            ? 'badge-easy'
                                            : diffLabel === 'Medium'
                                            ? 'badge-medium'
                                            : 'badge-hard'
                                        }`}
                                      >
                                        {diffLabel}
                                      </span>
                                    );
                                  })()}
                                  <span className="text-[10.5px] text-muted">
                                    {renderCleanText(item.quickNote)}
                                  </span>
                                </div>

                                <div
                                  className={`text-xs font-bold leading-snug ${
                                    isChecked ? 'line-through text-muted' : 'text-primary'
                                  }`}
                                >
                                  {q ? renderCleanText(q.title) : item.questionId}
                                </div>
                              </div>
                            </div>

                            {q && (
                              <div className="flex items-center gap-1.5 shrink-0 pl-7 sm:pl-0">
                                <button
                                  type="button"
                                  onClick={() => onOpenQuestion(q, 'learn')}
                                  className="clay-pill px-2.5 py-1 text-[11px] font-bold text-primary hover:text-accent inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                  <BookOpen className="w-3 h-3" />
                                  <span>Learn</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onOpenQuestion(q, 'solve')}
                                  className="clay-btn-coral px-3 py-1 text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                  <span>Solve</span>
                                  <ArrowRight className="w-3 h-3" />
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Day 13 & 14 Special Helpers */}
                    {day.dayNumber === 13 && (
                      <div className="clay-inset p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-primary inline-flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-accent" />
                          Day 13 Simulation Suite (No Hints + Mistake Vault Review)
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={onStartTimedMock}
                            className="clay-btn-teal px-3 py-1.5 text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            Start 45-Min Timed Mock
                          </button>
                          <button
                            type="button"
                            onClick={onOpenCarlBank}
                            className="clay-pill px-3 py-1.5 text-[11px] font-bold text-primary hover:text-accent whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            Open STAR / CARL Story Bank
                          </button>
                          <button
                            type="button"
                            onClick={onOpenMistakeVault}
                            className="clay-pill px-3 py-1.5 text-[11px] font-bold text-primary hover:text-accent whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            Review Mistake Vault
                          </button>
                        </div>
                      </div>
                    )}

                    {day.dayNumber === 14 && (
                      <div className="clay-inset p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-primary inline-flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-accent" />
                          Day 14 Mistake Vault Sweep &amp; January Cadence Lock
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={onOpenMistakeVault}
                            className="clay-btn-teal px-3 py-1.5 text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            Sweep Mistake Vault ({mistakeLogCount})
                          </button>
                          <button
                            type="button"
                            onClick={onOpenStudyPlan}
                            className="clay-pill px-3 py-1.5 text-[11px] font-bold text-primary hover:text-accent whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            Set Jan Study Plan (30/60/90d)
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Per-day reflection / notes */}
                    <div className="space-y-1">
                      <label
                        htmlFor={`sprint-note-day-${day.dayNumber}`}
                        className="block text-[11px] font-bold text-muted"
                      >
                        Day {day.dayNumber} Notes &amp; Edge-Case Takeaways
                      </label>
                      <textarea
                        id={`sprint-note-day-${day.dayNumber}`}
                        rows={2}
                        value={sprintState.notesByDay[day.dayNumber] || ''}
                        onChange={(e) => onSaveDayNote(day.dayNumber, e.target.value)}
                        placeholder={`Jot down SQL/Spark traps, latency trade-offs, or mistakes caught on ${day.dateLabel}...`}
                        className="w-full rounded-xl bg-card border border-subtle px-3 py-2 text-xs text-primary placeholder:text-muted focus:outline-none focus:border-accent"
                      />
                    </div>
                  </div>
                )}
              </section>
            );
          })
        )}
      </div>
    </div>
  );
};
