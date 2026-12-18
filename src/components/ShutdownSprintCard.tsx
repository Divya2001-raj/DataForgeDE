import React, { useMemo } from 'react';
import {
  ArrowRight,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  Layers,
  Play,
} from 'lucide-react';
import { ALL_QUESTIONS } from '../data/questions';
import {
  SHUTDOWN_SPRINT_DAYS,
  SHUTDOWN_SPRINT_END_ISO,
  SHUTDOWN_SPRINT_START_ISO,
  TOTAL_SHUTDOWN_SPRINT_DAYS,
  TOTAL_SHUTDOWN_SPRINT_ITEMS,
  getShutdownSprintDay,
} from '../data/shutdownSprint';
import {
  Question,
  ShutdownSprintItemSpec,
  ShutdownSprintState,
} from '../types/platform';
import { getTodayIso } from '../utils/storage';
import { renderCleanText } from './CleanFormattedText';

interface ShutdownSprintCardProps {
  sprintState: ShutdownSprintState;
  solvedQuestionIds: string[];
  onToggleItem: (itemId: string) => void;
  onChangeActiveDay: (dayNumber: number) => void;
  onOpenQuestion: (question: Question, mode?: 'solve' | 'learn') => void;
  onOpenFullSprint: () => void;
  onStartTimedMock?: () => void;
  onOpenMistakeVault?: () => void;
  onOpenCarlBank?: () => void;
}

function getDaysRemainingLabel(todayIso: string): string {
  const todayMs = new Date(`${todayIso}T00:00:00`).getTime();
  const startMs = new Date(`${SHUTDOWN_SPRINT_START_ISO}T00:00:00`).getTime();
  const endMs = new Date(`${SHUTDOWN_SPRINT_END_ISO}T00:00:00`).getTime();
  const dayMs = 1000 * 60 * 60 * 24;

  if (todayMs < startMs) {
    const daysToStart = Math.round((startMs - todayMs) / dayMs);
    return daysToStart === 1
      ? 'Starts Tomorrow (Sat, Dec 19) · 14 Days Left'
      : `Starts in ${daysToStart}d · 14-Day Window`;
  }
  if (todayMs <= endMs) {
    const remaining = Math.max(1, Math.round((endMs - todayMs) / dayMs) + 1);
    return `${remaining} ${remaining === 1 ? 'Day' : 'Days'} Remaining`;
  }
  return 'Sprint Window Complete · Review Mode';
}

export const ShutdownSprintCard: React.FC<ShutdownSprintCardProps> = ({
  sprintState,
  solvedQuestionIds,
  onToggleItem,
  onChangeActiveDay,
  onOpenQuestion,
  onOpenFullSprint,
  onStartTimedMock,
  onOpenMistakeVault,
  onOpenCarlBank,
}) => {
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

  const activeDaySpec = useMemo(
    () => getShutdownSprintDay(sprintState.activeDay),
    [sprintState.activeDay]
  );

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

  const activeDayCleared = useMemo(
    () =>
      activeDaySpec.items.filter(
        (item) => completedSet.has(item.id) || solvedSet.has(item.questionId)
      ).length,
    [activeDaySpec, completedSet, solvedSet]
  );

  const nextUncompletedItem: ShutdownSprintItemSpec = useMemo(() => {
    const inActiveDay = activeDaySpec.items.find(
      (item) => !completedSet.has(item.id) && !solvedSet.has(item.questionId)
    );
    if (inActiveDay) return inActiveDay;
    for (const day of SHUTDOWN_SPRINT_DAYS) {
      const pending = day.items.find(
        (item) => !completedSet.has(item.id) && !solvedSet.has(item.questionId)
      );
      if (pending) return pending;
    }
    return activeDaySpec.items[0];
  }, [activeDaySpec, completedSet, solvedSet]);

  const handleResumeLoop = () => {
    const targetQ = questionById.get(nextUncompletedItem.questionId);
    if (targetQ) {
      if (nextUncompletedItem.dayNumber !== sprintState.activeDay) {
        onChangeActiveDay(nextUncompletedItem.dayNumber);
      }
      onOpenQuestion(targetQ, 'solve');
    } else {
      onOpenFullSprint();
    }
  };

  const todayIso = getTodayIso();
  const countdownText = getDaysRemainingLabel(todayIso);

  return (
    <section
      aria-label="Shutdown Sprint Crash Course"
      className="clay-card p-5 space-y-4"
    >
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-lg font-extrabold text-primary tracking-tight">
              Shutdown Sprint · Dec 19 – Jan 1
            </h2>
            <span className="px-2.5 py-0.5 rounded-full bg-elevated border border-subtle text-[10.5px] font-bold text-muted whitespace-nowrap">
              14-Day Integrated Crash Course
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-muted">
            <span className="inline-flex items-center gap-1.5 font-semibold text-primary tabular-nums">
              <Calendar className="w-3.5 h-3.5 text-accent shrink-0" />
              Day {activeDaySpec.dayNumber} of {TOTAL_SHUTDOWN_SPRINT_DAYS} ·{' '}
              {activeDaySpec.dateLabel}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-medium tabular-nums">{countdownText}</span>
            {sprintState.streakDays > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-bold text-accent tabular-nums">
                  <Flame className="w-3.5 h-3.5 shrink-0" />
                  {sprintState.streakDays}d sprint streak
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-1 rounded-xl bg-elevated border border-subtle p-1">
            <button
              type="button"
              disabled={sprintState.activeDay <= 1}
              onClick={() => onChangeActiveDay(sprintState.activeDay - 1)}
              aria-label="Previous Sprint Day"
              title="Previous Sprint Day"
              className="p-1 rounded-lg text-muted hover:text-primary disabled:opacity-35 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="px-1.5 text-[11px] font-mono font-bold text-primary tabular-nums whitespace-nowrap">
              Day {String(activeDaySpec.dayNumber).padStart(2, '0')}
            </span>
            <button
              type="button"
              disabled={sprintState.activeDay >= TOTAL_SHUTDOWN_SPRINT_DAYS}
              onClick={() => onChangeActiveDay(sprintState.activeDay + 1)}
              aria-label="Next Sprint Day"
              title="Next Sprint Day"
              className="p-1 rounded-lg text-muted hover:text-primary disabled:opacity-35 cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleResumeLoop}
            className="clay-btn-coral px-3.5 py-2 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Resume Today's Loop</span>
          </button>

          <button
            type="button"
            onClick={onOpenFullSprint}
            className="clay-pill px-3.5 py-2 text-xs font-bold text-primary hover:text-accent inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5 text-accent" />
            <span>View Full Sprint</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Matte Progress Bar */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="font-bold text-primary">
              {renderCleanText(activeDaySpec.conceptTitle)}
            </span>
            <span className="text-muted" aria-hidden="true">
              ·
            </span>
            <span className="font-semibold text-accent">
              {renderCleanText(activeDaySpec.domainTag)}
            </span>
            <span className="hidden sm:inline text-muted" aria-hidden="true">
              ·
            </span>
            <span className="hidden sm:inline text-muted">
              {renderCleanText(activeDaySpec.phaseNote)}
            </span>
          </div>
          <div className="font-mono font-bold text-primary tabular-nums whitespace-nowrap">
            {totalCleared} / {TOTAL_SHUTDOWN_SPRINT_ITEMS} items cleared ({overallPct}%)
          </div>
        </div>

        <div className="w-full h-2 rounded-full bg-elevated border border-subtle overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${Math.max(totalCleared > 0 ? 2 : 0, overallPct)}%`,
              backgroundColor: 'var(--accent-primary)',
            }}
          />
        </div>
      </div>

      {/* Active Day 9-Item Checklist Strip (Interdependent Loop) */}
      <div className="clay-inset p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-muted">
            {activeDaySpec.dateLabel} · 9-Item Interdependent Loop
          </span>
          <span className="text-[11px] font-mono font-bold text-primary tabular-nums">
            {activeDayCleared} / 9 cleared today
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
          {activeDaySpec.items.map((item) => {
            const q = questionById.get(item.questionId);
            const isChecked =
              completedSet.has(item.id) || (q ? solvedSet.has(q.id) : false);
            const isNextUp = nextUncompletedItem.id === item.id && !isChecked;

            return (
              <div
                key={item.id}
                className={`rounded-xl border px-3 py-2 flex items-start gap-2.5 transition-colors ${
                  isChecked
                    ? 'bg-card/60 border-subtle opacity-85'
                    : isNextUp
                    ? 'bg-card border-accent/45'
                    : 'bg-card border-subtle hover:border-accent/35'
                }`}
              >
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={isChecked}
                  aria-label={`Mark ${item.slotLabel} complete`}
                  onClick={() => onToggleItem(item.id)}
                  className={`mt-0.5 w-4 h-4 rounded flex items-center justify-center shrink-0 border transition-colors cursor-pointer ${
                    isChecked
                      ? 'bg-accent border-accent text-accent-contrast'
                      : 'bg-elevated border-subtle hover:border-accent'
                  }`}
                >
                  {isChecked && <Check className="w-3 h-3 stroke-[2.5]" />}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (q) onOpenQuestion(q, 'solve');
                  }}
                  className="min-w-0 flex-1 text-left space-y-0.5 cursor-pointer group"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-[10.5px] font-bold text-accent truncate">
                      {item.slotIndex}. {item.slotLabel}
                    </span>
                    {q && (
                      <span
                        className={`text-[9.5px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                          q.difficulty === 'Easy'
                            ? 'badge-easy'
                            : q.difficulty === 'Medium'
                            ? 'badge-medium'
                            : 'badge-hard'
                        }`}
                      >
                        {q.difficulty}
                      </span>
                    )}
                  </div>
                  <div
                    className={`text-[11.5px] font-semibold leading-snug line-clamp-1 group-hover:text-accent transition-colors ${
                      isChecked ? 'line-through text-muted' : 'text-primary'
                    }`}
                  >
                    {q ? renderCleanText(q.title) : renderCleanText(item.quickNote)}
                  </div>
                </button>
              </div>
            );
          })}
        </div>

        {(activeDaySpec.dayNumber === 13 || activeDaySpec.dayNumber === 14) && (
          <div className="pt-1 border-t border-subtle/60 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="text-muted font-medium">
              {activeDaySpec.dayNumber === 13
                ? 'Simulation & Behavioral Tools:'
                : 'Vault Sweep & Calibration Tools:'}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {activeDaySpec.dayNumber === 13 && onStartTimedMock && (
                <button
                  type="button"
                  onClick={onStartTimedMock}
                  className="clay-btn-teal px-2.5 py-1 text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Launch 45-Min Timed Mock
                </button>
              )}
              {onOpenCarlBank && (
                <button
                  type="button"
                  onClick={onOpenCarlBank}
                  className="clay-pill px-2.5 py-1 text-[11px] font-bold text-primary hover:text-accent whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Open STAR / CARL Stories
                </button>
              )}
              {onOpenMistakeVault && (
                <button
                  type="button"
                  onClick={onOpenMistakeVault}
                  className="clay-pill px-2.5 py-1 text-[11px] font-bold text-primary hover:text-accent whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Open Mistake Vault
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
