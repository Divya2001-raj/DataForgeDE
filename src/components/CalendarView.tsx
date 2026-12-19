import React, { useMemo, useState } from 'react';
import {
  CalendarActivityEntry,
  CustomCalendarEvent,
  JobApplicationRecord,
  MockAttemptRecord,
  Question,
  ShutdownSprintDaySpec,
  ShutdownSprintState,
  Sm2ReviewItem,
  TrackId,
  UserProgressState,
} from '../types/platform';
import { ALL_QUESTIONS } from '../data/questions';
import {
  SHUTDOWN_SPRINT_DAYS,
  getCalibratedDifficultyLabel,
  getShutdownSprintDayByDate,
} from '../data/shutdownSprint';
import { STUDY_PLAN_TASKS, StudyPlanTask, UNIFIED_STUDY_PHASES } from '../data/studyPlan';
import { TRACKS } from '../data/tracks';
import {
  addDaysToIso,
  computeStudyPlanTaskDate,
  getDefaultTargetInterviewDate,
  getTodayIso,
} from '../utils/storage';
import {
  AlertTriangle,
  Briefcase,
  Calendar as CalendarIcon,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Flame,
  ListChecks,
  Play,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  Trophy,
} from 'lucide-react';

interface CalendarViewProps {
  progress: UserProgressState;
  onToggleStudyTask: (taskId: string) => void;
  onLaunchStudyTask: (task: StudyPlanTask) => void;
  onRebalanceOverdue: () => number;
  onOpenQuestion: (q: Question) => void;
  onStartSm2Review: (item: Sm2ReviewItem) => void;
  onRescheduleSm2: (itemId: string, intervalDays: 1 | 3 | 7 | 14 | 30) => void;
  onOpenMockNumber: (mockNumber: number) => void;
  onOpenJobTracker: () => void;
  onUpsertCustomEvent: (ev: CustomCalendarEvent) => void;
  onToggleCustomEvent: (eventId: string) => void;
  onDeleteCustomEvent: (eventId: string) => void;
  shutdownSprint?: ShutdownSprintState;
  onToggleSprintItem?: (itemId: string) => void;
  onOpenSprintDay?: (dayNumber: number) => void;
}

type CalendarDisplayMode = 'month' | 'week' | 'agenda';
type EventKind =
  | 'shutdown-sprint'
  | 'study-task'
  | 'activity'
  | 'sm2'
  | 'mock'
  | 'job'
  | 'custom'
  | 'milestone';

interface UnifiedCalendarItem {
  id: string;
  date: string;
  kind: EventKind;
  title: string;
  subtitle: string;
  completed?: boolean;
  overdue?: boolean;
  badgeLabel: string;
  studyTask?: StudyPlanTask;
  sm2Item?: Sm2ReviewItem;
  question?: Question;
  mockAttempt?: MockAttemptRecord;
  mockNumber?: number;
  jobApp?: JobApplicationRecord;
  customEvent?: CustomCalendarEvent;
  activityEntry?: CalendarActivityEntry;
  sprintDaySpec?: ShutdownSprintDaySpec;
}

const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const SM2_INTERVAL_STEPS: Array<1 | 3 | 7 | 14 | 30> = [1, 3, 7, 14, 30];

function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function formatIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatReadableDate(iso: string): string {
  const d = parseIsoDate(iso);
  return d.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function getMondayOfWeek(iso: string): Date {
  const d = parseIsoDate(iso);
  const day = d.getDay(); // 0=Sun..6=Sat
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

const KIND_STYLES: Record<
  EventKind,
  { dotColor: string; pillBg: string; label: string }
> = {
  'shutdown-sprint': {
    dotColor: 'var(--accent-primary)',
    pillBg: 'bg-[var(--accent-soft-bg)] text-accent border-[var(--accent-soft-border)]',
    label: 'Shutdown Sprint',
  },
  'study-task': {
    dotColor: '#3B82F6',
    pillBg: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
    label: 'Study Plan',
  },
  activity: {
    dotColor: '#10B981',
    pillBg: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    label: 'Solved & Drills',
  },
  sm2: {
    dotColor: '#F59E0B',
    pillBg: 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30',
    label: 'SM-2 Review',
  },
  mock: {
    dotColor: 'var(--accent-primary)',
    pillBg: 'bg-[var(--accent-soft-bg)] text-accent border-[var(--accent-soft-border)]',
    label: 'Mock Loop',
  },
  job: {
    dotColor: '#EC4899',
    pillBg: 'bg-pink-500/15 text-pink-700 dark:text-pink-300 border-pink-500/30',
    label: 'Application / Loop',
  },
  custom: {
    dotColor: '#14B8A6',
    pillBg: 'bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/30',
    label: 'Custom Event',
  },
  milestone: {
    dotColor: '#F43F5E',
    pillBg: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
    label: 'Target Date',
  },
};

export const CalendarView: React.FC<CalendarViewProps> = ({
  progress,
  onToggleStudyTask,
  onLaunchStudyTask,
  onRebalanceOverdue,
  onOpenQuestion,
  onStartSm2Review,
  onRescheduleSm2,
  onOpenMockNumber,
  onOpenJobTracker,
  onUpsertCustomEvent,
  onToggleCustomEvent,
  onDeleteCustomEvent,
  shutdownSprint,
  onToggleSprintItem,
  onOpenSprintDay,
}) => {
  const todayIso = useMemo(() => getTodayIso(), []);
  const sprintCompletedSet = useMemo(
    () => new Set(shutdownSprint?.completedItemIds || []),
    [shutdownSprint?.completedItemIds]
  );
  const solvedIdSet = useMemo(
    () => new Set(progress.solvedQuestionIds || []),
    [progress.solvedQuestionIds]
  );
  const [displayMode, setDisplayMode] = useState<CalendarDisplayMode>('month');
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [monthCursor, setMonthCursor] = useState<{ year: number; month: number }>(() => {
    const d = parseIsoDate(todayIso);
    return { year: d.getFullYear(), month: d.getMonth() };
  });
  const [agendaFilter, setAgendaFilter] = useState<'all' | EventKind>('all');
  const [rebalanceBanner, setRebalanceBanner] = useState<string | null>(null);

  // Quick Custom Event form inside Day Drawer
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newTime, setNewTime] = useState('19:00');
  const [newCategory, setNewCategory] = useState<CustomCalendarEvent['category']>('goal');
  const [newNotes, setNewNotes] = useState('');
  const [newTrackId, setNewTrackId] = useState<TrackId | ''>('');

  const questionById = useMemo(() => {
    const map = new Map<string, Question>();
    for (const q of ALL_QUESTIONS) {
      map.set(q.id, q);
    }
    return map;
  }, []);

  const activeHorizon =
    progress.studyPlanHorizon === 60 || progress.studyPlanHorizon === 90
      ? progress.studyPlanHorizon
      : 30;
  const horizonTasks = useMemo(
    () => STUDY_PLAN_TASKS.filter((t) => t.horizon === activeHorizon),
    [activeHorizon]
  );

  // Aggregate all calendar items from every store source
  const { itemsByDate, allItemsSorted, overdueStudyCount } = useMemo(() => {
    const grouped: Record<string, UnifiedCalendarItem[]> = {};
    const push = (item: UnifiedCalendarItem) => {
      if (!item.date) return;
      if (!grouped[item.date]) grouped[item.date] = [];
      grouped[item.date].push(item);
    };

    const completedTasks = new Set(progress.studyPlanCompletedTaskIds || []);
    let overdueCount = 0;

    // 0) Shutdown Sprint Days (Sat, Dec 19, 2026 – Fri, Jan 1, 2027) synced from dataforge_de_shutdown_sprint_v1
    if (shutdownSprint) {
      for (const sDay of SHUTDOWN_SPRINT_DAYS) {
        const cleared = sDay.items.filter(
          (item) => sprintCompletedSet.has(item.id) || solvedIdSet.has(item.questionId)
        ).length;
        const done = cleared === sDay.items.length;
        push({
          id: `sprint-cal-day-${sDay.dayNumber}`,
          date: sDay.dateIso,
          kind: 'shutdown-sprint',
          title: `Day ${String(sDay.dayNumber).padStart(2, '0')} · ${sDay.conceptTitle}`,
          subtitle: `${sDay.domainTag} · ${cleared} / 9 cleared`,
          completed: done,
          badgeLabel: done
            ? `Day ${String(sDay.dayNumber).padStart(2, '0')} ✓`
            : `Day ${String(sDay.dayNumber).padStart(2, '0')} · ${cleared}/9`,
          sprintDaySpec: sDay,
        });
      }
    }

    // 1) Study Plan Tasks
    for (const task of horizonTasks) {
      const date = computeStudyPlanTaskDate(
        task,
        horizonTasks,
        progress.sprintStartDate,
        progress.studyPlanCustomDates
      );
      const completed = completedTasks.has(task.id);
      const overdue = !completed && date < todayIso;
      if (overdue) overdueCount += 1;

      push({
        id: `sp-${task.id}`,
        date,
        kind: 'study-task',
        title: task.title,
        subtitle: `${task.dayWindow} · ${task.recommendedDrills} drills · ${task.phase}`,
        completed,
        overdue,
        badgeLabel: overdue ? 'Overdue Task' : completed ? 'Done' : `${activeHorizon}d Sprint`,
        studyTask: task,
      });
    }

    // 2) Questions Solved & Activity Log (plus historical submission fallback)
    const loggedQuestionDays = new Set<string>();
    const calLog = progress.calendarActivityLog || {};
    for (const [dateKey, entries] of Object.entries(calLog)) {
      for (const entry of entries) {
        if (entry.type === 'study-task') continue; // tracked by Study Plan list above
        const q = questionById.get(entry.refId);
        if (entry.type === 'question-solved' || entry.type === 'question-attempt') {
          loggedQuestionDays.add(`${dateKey}::${entry.refId}`);
        }
        push({
          id: entry.id,
          date: dateKey,
          kind: entry.type === 'mock' ? 'mock' : 'activity',
          title: entry.title,
          subtitle:
            entry.type === 'question-solved'
              ? `Solved · ${entry.trackId?.toUpperCase() || 'Practice'}`
              : entry.type === 'question-attempt'
              ? `Practiced · ${entry.trackId?.toUpperCase() || 'Practice'}`
              : entry.type === 'mcq'
              ? 'Role MCQ Drill'
              : 'Mock Completed',
          completed: entry.type === 'question-solved' || entry.type === 'mock',
          badgeLabel:
            entry.type === 'question-solved'
              ? 'Solved'
              : entry.type === 'mcq'
              ? 'MCQ'
              : entry.type === 'mock'
              ? 'Mock'
              : 'Attempt',
          question: q,
          activityEntry: entry,
        });
      }
    }

    // Backfill older submissionHistory dates not already in calendarActivityLog
    for (const [qId, subs] of Object.entries(progress.submissionHistory || {})) {
      const q = questionById.get(qId);
      for (const sub of subs) {
        const dKey = sub.timestamp.slice(0, 10);
        const dedupKey = `${dKey}::${qId}`;
        if (loggedQuestionDays.has(dedupKey)) continue;
        loggedQuestionDays.add(dedupKey);
        push({
          id: `hist-${sub.id}`,
          date: dKey,
          kind: 'activity',
          title: q ? q.title : qId,
          subtitle: `${sub.passed ? 'Accepted' : 'Practiced'} · ${sub.language.toUpperCase()}`,
          completed: sub.passed,
          badgeLabel: sub.passed ? 'Solved' : 'Practiced',
          question: q,
        });
      }
    }

    // 3) Spaced-Repetition Due Reviews (1d, 3d, 7d, 14d, 30d)
    for (const item of Object.values(progress.sm2Queue || {})) {
      const overdue = item.nextReviewDate < todayIso;
      push({
        id: `sm2-${item.itemId}`,
        date: item.nextReviewDate,
        kind: 'sm2',
        title: item.title,
        subtitle: `${item.intervalDays}d step · ${item.reason}`,
        overdue,
        badgeLabel: overdue ? `Overdue (${item.intervalDays}d)` : `Due (${item.intervalDays}d)`,
        sm2Item: item,
        question: item.itemType === 'question' ? questionById.get(item.itemId) : undefined,
      });
    }

    // 4) Completed Mock History + Recommended Next Mock
    const seenMockDates = new Set<string>();
    for (const attempt of progress.mockHistory || []) {
      const dKey = attempt.completedAt.slice(0, 10);
      seenMockDates.add(`${dKey}::${attempt.mockId}`);
      push({
        id: `mock-done-${attempt.mockId}-${attempt.completedAt}`,
        date: dKey,
        kind: 'mock',
        title: `Mock #${String(attempt.mockNumber).padStart(2, '0')} · ${attempt.title}`,
        subtitle: `${attempt.score}/100 · ${attempt.verdict} · ${attempt.roundType}`,
        completed: true,
        badgeLabel: attempt.verdict,
        mockAttempt: attempt,
        mockNumber: attempt.mockNumber,
      });
    }

    // Auto-place next uncompleted recommended mock on +2 days if user hasn't scheduled a custom mock
    const hasCustomUpcomingMock = (progress.customCalendarEvents || []).some(
      (ev) => ev.category === 'mock' && !ev.completed && ev.date >= todayIso
    );
    if (!hasCustomUpcomingMock) {
      const nextMockNum = Math.min(50, (progress.mockHistory?.length || 0) + 1);
      const suggestedDate = addDaysToIso(todayIso, 2);
      push({
        id: `mock-suggested-${nextMockNum}`,
        date: suggestedDate,
        kind: 'mock',
        title: `Recommended Timed Mock #${String(nextMockNum).padStart(2, '0')}`,
        subtitle: '6-Round Google Bar-Raiser Simulation · 45m timed',
        completed: false,
        badgeLabel: 'Suggested Mock',
        mockNumber: nextMockNum,
      });
    }

    // 5) Job Applications, Assessments & Interview Rounds + Target Date Milestone
    for (const job of progress.jobApplications || []) {
      if (!job.targetDate) continue;
      const overdue = job.stage !== 'Offer' && job.targetDate < todayIso;
      push({
        id: `job-${job.id}`,
        date: job.targetDate,
        kind: 'job',
        title: `${job.company} · ${job.roleTitle}`,
        subtitle: `${job.stage}${job.nextStepNote ? ` — ${job.nextStepNote}` : ''}`,
        overdue,
        badgeLabel: job.stage,
        jobApp: job,
      });
    }

    const targetDate = progress.targetInterviewDate || getDefaultTargetInterviewDate();
    push({
      id: 'milestone-target-interview',
      date: targetDate,
      kind: 'milestone',
      title: 'Target Interview Readiness Date',
      subtitle: 'Sprint completion & final Google loop target milestone',
      badgeLabel: 'Target Goal',
    });

    // 6) Custom Calendar Events
    for (const ev of progress.customCalendarEvents || []) {
      const overdue = !ev.completed && ev.date < todayIso;
      push({
        id: `custom-${ev.id}`,
        date: ev.date,
        kind: 'custom',
        title: ev.title,
        subtitle: `${ev.time ? `${ev.time} · ` : ''}${
          ev.category === 'interview'
            ? 'Interview Round'
            : ev.category === 'mock'
            ? 'Scheduled Mock'
            : ev.category === 'reminder'
            ? 'Reminder'
            : 'Personal Goal'
        }${ev.notes ? ` — ${ev.notes}` : ''}`,
        completed: ev.completed,
        overdue,
        badgeLabel: ev.completed
          ? 'Completed'
          : ev.category === 'interview'
          ? 'Interview'
          : ev.category === 'mock'
          ? 'Mock'
          : ev.category === 'reminder'
          ? 'Reminder'
          : 'Goal',
        customEvent: ev,
      });
    }

    const flat: UnifiedCalendarItem[] = [];
    for (const dayList of Object.values(grouped)) {
      flat.push(...dayList);
    }
    flat.sort((a, b) => a.date.localeCompare(b.date));

    return {
      itemsByDate: grouped,
      allItemsSorted: flat,
      overdueStudyCount: overdueCount,
    };
  }, [
    horizonTasks,
    activeHorizon,
    progress.studyPlanCompletedTaskIds,
    progress.sprintStartDate,
    progress.studyPlanCustomDates,
    progress.calendarActivityLog,
    progress.submissionHistory,
    progress.sm2Queue,
    progress.mockHistory,
    progress.customCalendarEvents,
    progress.jobApplications,
    progress.targetInterviewDate,
    questionById,
    todayIso,
    shutdownSprint,
    sprintCompletedSet,
    solvedIdSet,
  ]);

  // Build 42-day Month Grid (Monday-start 6x7)
  const monthCells = useMemo(() => {
    const firstOfMonth = new Date(monthCursor.year, monthCursor.month, 1);
    const startWeekday = firstOfMonth.getDay(); // 0=Sun..6=Sat
    const mondayOffset = startWeekday === 0 ? -6 : 1 - startWeekday;
    const gridStart = new Date(monthCursor.year, monthCursor.month, 1 + mondayOffset);
    const cells: Array<{ iso: string; dayNum: number; inMonth: boolean }> = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(gridStart);
      d.setDate(gridStart.getDate() + i);
      cells.push({
        iso: formatIsoDate(d),
        dayNum: d.getDate(),
        inMonth: d.getMonth() === monthCursor.month,
      });
    }
    return cells;
  }, [monthCursor]);

  // Build 7-day Week Timeline anchored to selectedDate's Monday
  const weekDays = useMemo(() => {
    const monday = getMondayOfWeek(selectedDate);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      return {
        iso: formatIsoDate(d),
        label: WEEKDAY_LABELS[i],
        dayNum: d.getDate(),
        monthShort: d.toLocaleDateString('en-US', { month: 'short' }),
      };
    });
  }, [selectedDate]);

  const selectedDayItems = itemsByDate[selectedDate] || [];
  const selectedDayActivityCount = progress.activityDates?.[selectedDate] || 0;

  const filteredAgendaItems = useMemo(() => {
    const startWindow = addDaysToIso(todayIso, -14);
    return allItemsSorted.filter((item) => {
      if (agendaFilter !== 'all' && item.kind !== agendaFilter) return false;
      return item.date >= startWindow || item.overdue;
    });
  }, [allItemsSorted, agendaFilter, todayIso]);

  const monthTitle = useMemo(() => {
    const d = new Date(monthCursor.year, monthCursor.month, 1);
    return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  }, [monthCursor]);

  const dueTodayOrOverdueSm2 = useMemo(
    () =>
      Object.values(progress.sm2Queue || {}).filter((item) => item.nextReviewDate <= todayIso)
        .length,
    [progress.sm2Queue, todayIso]
  );

  const handleShiftMonthOrWeek = (delta: number) => {
    if (displayMode === 'week') {
      const shifted = addDaysToIso(selectedDate, delta * 7);
      setSelectedDate(shifted);
      const d = parseIsoDate(shifted);
      setMonthCursor({ year: d.getFullYear(), month: d.getMonth() });
      return;
    }
    setMonthCursor((prev) => {
      const d = new Date(prev.year, prev.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  const handleJumpToday = () => {
    setSelectedDate(todayIso);
    const d = parseIsoDate(todayIso);
    setMonthCursor({ year: d.getFullYear(), month: d.getMonth() });
  };

  const handleRebalanceClick = () => {
    const count = onRebalanceOverdue();
    if (count > 0) {
      setRebalanceBanner(
        `Rebalanced ${count} overdue study task${count > 1 ? 's' : ''} evenly across upcoming days!`
      );
    } else {
      setRebalanceBanner('All sprint tasks are already on schedule — zero overdue items.');
    }
    window.setTimeout(() => setRebalanceBanner(null), 5000);
  };

  const handleCreateCustomEvent = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTitle.trim();
    if (!trimmed) return;
    onUpsertCustomEvent({
      id: `cal-ev-${Date.now()}`,
      date: selectedDate,
      time: newTime || undefined,
      title: trimmed,
      category: newCategory,
      notes: newNotes.trim() || undefined,
      completed: false,
      linkedTrackId: newTrackId || undefined,
      createdAt: new Date().toISOString(),
    });
    setNewTitle('');
    setNewNotes('');
    setShowAddForm(false);
  };

  const renderUnifiedItemRow = (item: UnifiedCalendarItem, compact = false) => {
    const style = KIND_STYLES[item.kind];
    return (
      <div
        key={item.id}
        className={`clay-inset ${
          compact ? 'p-2.5' : 'p-3'
        } space-y-2 transition-colors ${
          item.overdue ? 'border-rose-500/45' : ''
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`px-2 py-0.5 rounded-full border text-[10px] font-bold whitespace-nowrap shrink-0 ${style.pillBg}`}
              >
                {item.badgeLabel}
              </span>
              {item.overdue && (
                <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-rose-600 dark:text-rose-400">
                  <AlertTriangle className="w-3 h-3" />
                  Overdue
                </span>
              )}
            </div>
            <div
              className={`text-xs font-bold leading-snug ${
                item.completed ? 'line-through text-muted' : 'text-primary'
              }`}
            >
              {item.title}
            </div>
            <div className="text-[11px] text-muted leading-snug">{item.subtitle}</div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {item.studyTask && (
              <>
                <button
                  type="button"
                  onClick={() => onToggleStudyTask(item.studyTask!.id)}
                  title={item.completed ? 'Mark incomplete' : 'Mark complete'}
                  className={`clay-pill px-2 py-1 text-[10.5px] font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                    item.completed ? 'text-emerald-700 dark:text-emerald-400' : 'text-primary'
                  }`}
                >
                  {item.completed ? 'Done ✓' : 'Check'}
                </button>
                <button
                  type="button"
                  onClick={() => onLaunchStudyTask(item.studyTask!)}
                  title="Launch track drills"
                  className="clay-play-mint w-7 h-7 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <Play className="w-3 h-3 fill-current" />
                </button>
              </>
            )}

            {item.sm2Item && (
              <button
                type="button"
                onClick={() => onStartSm2Review(item.sm2Item!)}
                className="clay-btn-coral px-2.5 py-1 text-[10.5px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Review
              </button>
            )}

            {!item.sm2Item && item.question && (
              <button
                type="button"
                onClick={() => onOpenQuestion(item.question!)}
                className="clay-pill px-2.5 py-1 text-[10.5px] font-bold text-accent whitespace-nowrap shrink-0 cursor-pointer"
              >
                Open
              </button>
            )}

            {item.kind === 'mock' && item.mockNumber && !item.sm2Item && (
              <button
                type="button"
                onClick={() => onOpenMockNumber(item.mockNumber!)}
                className="clay-pill px-2.5 py-1 text-[10.5px] font-bold text-accent whitespace-nowrap shrink-0 cursor-pointer"
              >
                {item.completed ? 'Replay' : 'Start'}
              </button>
            )}

            {item.jobApp && (
              <button
                type="button"
                onClick={onOpenJobTracker}
                className="clay-pill px-2.5 py-1 text-[10.5px] font-bold text-primary whitespace-nowrap shrink-0 cursor-pointer"
              >
                Tracker
              </button>
            )}

            {item.customEvent && (
              <>
                <button
                  type="button"
                  onClick={() => onToggleCustomEvent(item.customEvent!.id)}
                  className="clay-pill px-2 py-1 text-[10.5px] font-bold text-primary whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {item.customEvent.completed ? 'Undo' : 'Done'}
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteCustomEvent(item.customEvent!.id)}
                  aria-label="Delete custom event"
                  className="clay-pill p-1 text-muted hover:text-rose-600 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* SM-2 Cadence Quick Reschedule Pills (1d / 3d / 7d / 14d / 30d) */}
        {item.sm2Item && (
          <div className="pt-1.5 border-t border-subtle flex flex-wrap items-center justify-between gap-1.5">
            <span className="text-[10px] font-semibold text-muted">
              Reschedule cadence:
            </span>
            <div className="flex flex-wrap items-center gap-1">
              {SM2_INTERVAL_STEPS.map((days) => {
                const active = item.sm2Item!.intervalDays === days;
                return (
                  <button
                    key={days}
                    type="button"
                    onClick={() => onRescheduleSm2(item.sm2Item!.itemId, days)}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold tabular-nums cursor-pointer ${
                      active
                        ? 'bg-accent text-accent-contrast'
                        : 'bg-card border border-subtle text-muted hover:text-primary'
                    }`}
                  >
                    {days}d
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Top KPI Summary + Smart Rebalance Strip */}
      <div className="clay-hero p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-accent/15 text-accent text-[11px] font-bold inline-flex items-center gap-1">
              <CalendarDays className="w-3.5 h-3.5" />
              Master Calendar &amp; Activity Tracker
            </span>
            <span className="px-2.5 py-0.5 rounded-full clay-pill text-[11px] font-bold text-primary inline-flex items-center gap-1 tabular-nums">
              <Flame className="w-3.5 h-3.5 text-amber-500" />
              {progress.streakDays}d Streak
            </span>
          </div>
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-primary tracking-tight">
            Unified Prep Schedule, Activity Log &amp; Spaced-Repetition Timeline
          </h2>
          <p className="text-xs text-muted max-w-2xl leading-relaxed">
            Auto-syncs your {activeHorizon}-day sprint blocks, solved questions, 1d/3d/7d/14d/30d SM-2 reviews, timed mock loops, and interview pipeline dates in one place.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="clay-inset px-3.5 py-2 text-center tabular-nums">
            <div className="font-mono text-base font-extrabold text-primary">
              {dueTodayOrOverdueSm2}
            </div>
            <div className="text-[10px] font-bold text-muted">SM-2 Due</div>
          </div>
          <div className="clay-inset px-3.5 py-2 text-center tabular-nums">
            <div
              className={`font-mono text-base font-extrabold ${
                overdueStudyCount > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {overdueStudyCount}
            </div>
            <div className="text-[10px] font-bold text-muted">Overdue Tasks</div>
          </div>
          <button
            type="button"
            onClick={handleRebalanceClick}
            className="clay-btn-coral px-4 py-2.5 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>
              Rebalance Overdue Tasks{overdueStudyCount > 0 ? ` (${overdueStudyCount})` : ''}
            </span>
          </button>
        </div>
      </div>

      {rebalanceBanner && (
        <div className="clay-card px-4 py-2.5 flex items-center justify-between gap-2 text-xs font-semibold text-primary border border-accent/40">
          <span className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-accent shrink-0" />
            {rebalanceBanner}
          </span>
          <button
            type="button"
            onClick={() => setRebalanceBanner(null)}
            className="text-muted hover:text-primary font-bold cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* View Switcher & Date Navigation Controls */}
      <div className="clay-card p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'month', label: 'Month Grid' },
              { id: 'week', label: 'Week Timeline' },
              { id: 'agenda', label: 'Agenda Feed' },
            ] as Array<{ id: CalendarDisplayMode; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setDisplayMode(tab.id)}
              className={`px-3.5 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                displayMode === tab.id ? 'clay-btn-teal' : 'clay-pill text-primary'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {displayMode !== 'agenda' && (
            <>
              <button
                type="button"
                onClick={() => handleShiftMonthOrWeek(-1)}
                aria-label="Previous period"
                className="clay-pill p-1.5 text-primary cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="font-display font-extrabold text-sm text-primary min-w-[138px] text-center tabular-nums">
                {displayMode === 'week'
                  ? `${weekDays[0].monthShort} ${weekDays[0].dayNum} – ${weekDays[6].monthShort} ${weekDays[6].dayNum}`
                  : monthTitle}
              </span>
              <button
                type="button"
                onClick={() => handleShiftMonthOrWeek(1)}
                aria-label="Next period"
                className="clay-pill p-1.5 text-primary cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={handleJumpToday}
            className="clay-pill px-3 py-1.5 text-xs font-bold text-accent whitespace-nowrap shrink-0 cursor-pointer"
          >
            Today
          </button>
        </div>
      </div>

      {/* Main Split Grid: Calendar Surface (Left 8 cols) + Interactive Day Drawer (Right 4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* LEFT SURFACE */}
        <div className="lg:col-span-8 space-y-3">
          {/* MONTH GRID VIEW */}
          {displayMode === 'month' && (
            <div className="clay-card p-4 space-y-3">
              {/* Color Legend */}
              <div className="flex flex-wrap items-center gap-3 text-[10.5px] font-semibold text-muted pb-1 border-b border-subtle">
                {(['study-task', 'activity', 'sm2', 'mock', 'job', 'custom'] as EventKind[]).map(
                  (k) => (
                    <span key={k} className="inline-flex items-center gap-1.5">
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: KIND_STYLES[k].dotColor }}
                      />
                      {KIND_STYLES[k].label}
                    </span>
                  )
                )}
              </div>

              <div className="grid grid-cols-7 gap-1.5 text-center text-[10.5px] font-bold uppercase tracking-wider text-muted">
                {WEEKDAY_LABELS.map((w) => (
                  <div key={w} className="py-1">
                    {w}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1.5">
                {monthCells.map((cell) => {
                  const dayItems = itemsByDate[cell.iso] || [];
                  const activityCount = progress.activityDates?.[cell.iso] || 0;
                  const isToday = cell.iso === todayIso;
                  const isSelected = cell.iso === selectedDate;
                  const hasOverdue = dayItems.some((it) => it.overdue);
                  const uniqueKinds = Array.from(new Set(dayItems.map((it) => it.kind)));

                  const sprintDay = shutdownSprint ? getShutdownSprintDayByDate(cell.iso) : null;
                  const sprintCleared = sprintDay
                    ? sprintDay.items.filter(
                        (item) =>
                          sprintCompletedSet.has(item.id) || solvedIdSet.has(item.questionId)
                      ).length
                    : 0;
                  const sprintAllDone = sprintDay ? sprintCleared === sprintDay.items.length : false;
                  const sprintIsActive =
                    Boolean(sprintDay && shutdownSprint?.activeDay === sprintDay.dayNumber);
                  const cellTooltip = sprintDay
                    ? `Day ${String(sprintDay.dayNumber).padStart(2, '0')}: ${sprintDay.conceptTitle} · ${sprintDay.domainTag} (${sprintCleared}/9)`
                    : undefined;

                  return (
                    <button
                      key={cell.iso}
                      type="button"
                      title={cellTooltip}
                      onClick={() => setSelectedDate(cell.iso)}
                      className={`min-h-[76px] sm:min-h-[86px] rounded-2xl p-1.5 sm:p-2 text-left flex flex-col justify-between transition-all cursor-pointer border ${
                        isSelected
                          ? 'bg-elevated border-accent ring-1 ring-accent shadow-xs'
                          : isToday
                          ? 'bg-card border-accent ring-1 ring-accent'
                          : cell.inMonth
                          ? 'clay-inset border-subtle hover:border-accent/50'
                          : 'opacity-45 bg-card/40 border-transparent hover:opacity-75'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 w-full">
                        <span
                          className={`text-xs font-mono font-bold tabular-nums ${
                            isToday
                              ? 'px-1.5 py-0.5 rounded-full bg-accent text-accent-contrast'
                              : isSelected
                              ? 'text-accent'
                              : 'text-primary'
                          }`}
                        >
                          {cell.dayNum}
                        </span>
                        <span className="flex items-center gap-0.5">
                          {sprintDay && (
                            <span
                              title={cellTooltip}
                              className={`inline-flex items-center justify-center rounded-full ${
                                sprintAllDone
                                  ? 'w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400'
                                  : sprintIsActive || isToday
                                  ? 'w-2.5 h-2.5'
                                  : 'w-2 h-2 bg-muted/45'
                              }`}
                              style={
                                !sprintAllDone && (sprintIsActive || isToday)
                                  ? { backgroundColor: 'var(--accent-primary)' }
                                  : undefined
                              }
                            >
                              {sprintAllDone && <CheckCircle2 className="w-3.5 h-3.5" />}
                            </span>
                          )}
                          {hasOverdue && (
                            <span
                              title="Has overdue items"
                              className="w-2 h-2 rounded-full bg-rose-500"
                            />
                          )}
                          {activityCount > 0 && (
                            <span
                              title={`${activityCount} practice action(s)`}
                              className="inline-flex items-center text-[9.5px] font-mono font-bold text-amber-600 dark:text-amber-400"
                            >
                              <Flame className="w-3 h-3 fill-amber-500/30" />
                            </span>
                          )}
                        </span>
                      </div>

                      <div className="space-y-1 mt-1">
                        {sprintDay ? (
                          <div
                            className={`hidden sm:flex items-center justify-between gap-1 px-1.5 py-0.5 rounded-md text-[9.5px] font-bold border ${
                              sprintAllDone
                                ? 'badge-easy'
                                : sprintIsActive || isToday
                                ? 'bg-[var(--accent-soft-bg)] border-[var(--accent-soft-border)] text-accent'
                                : 'bg-card/85 border-subtle text-primary'
                            }`}
                          >
                            <span className="truncate">
                              D{String(sprintDay.dayNumber).padStart(2, '0')}
                            </span>
                            <span className="font-mono tabular-nums shrink-0">
                              {sprintCleared}/9
                            </span>
                          </div>
                        ) : (
                          dayItems.slice(0, 1).map((ev) => (
                            <div
                              key={ev.id}
                              className="hidden sm:block truncate px-1.5 py-0.5 rounded-md text-[9.5px] font-semibold bg-card/80 text-primary border border-subtle"
                            >
                              {ev.title}
                            </div>
                          ))
                        )}
                        {/* Color-coded kind dots */}
                        <div className="flex flex-wrap items-center gap-1">
                          {uniqueKinds.slice(0, 5).map((kind) => (
                            <span
                              key={kind}
                              className="w-2 h-2 rounded-full"
                              style={{ backgroundColor: KIND_STYLES[kind].dotColor }}
                            />
                          ))}
                          {dayItems.length > 1 && (
                            <span className="text-[9.5px] font-mono font-bold text-muted tabular-nums">
                              +{dayItems.length - 1}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* WEEK TIMELINE VIEW */}
          {displayMode === 'week' && (() => {
            const sprintHorizon = (progress.studyPlanHorizon === 30 || progress.studyPlanHorizon === 90 ? progress.studyPlanHorizon : 60) as 30 | 60 | 90;
            const firstWeekTask = weekDays
              .flatMap((d) => itemsByDate[d.iso] || [])
              .find((it) => it.studyTask)?.studyTask;
            const activeWeekPhase =
              UNIFIED_STUDY_PHASES.find((p) => p.id === firstWeekTask?.phaseId) ||
              UNIFIED_STUDY_PHASES[0];

            return (
            <div className="clay-card p-4 space-y-3">
              {activeWeekPhase && (
                <div className="clay-inset p-3 border border-accent/25 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="font-extrabold uppercase tracking-wider text-accent">
                      Phase Foundation &amp; Anchor Topics · {activeWeekPhase.weekLabelByHorizon[sprintHorizon]}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-card border border-subtle text-[10px] font-bold text-primary">
                      {activeWeekPhase.foundationBanner.difficultyProgression}
                    </span>
                  </div>
                  <p className="text-[11px] text-primary/90 leading-relaxed">
                    {activeWeekPhase.foundationBanner.beginsWith}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {activeWeekPhase.foundationBanner.anchorTopics.map((topic) => (
                      <span
                        key={topic}
                        className="px-2 py-0.5 rounded-full bg-card border border-subtle text-[10px] font-semibold text-primary"
                      >
                        {topic}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-2.5">
                {weekDays.map((day) => {
                  const dayItems = itemsByDate[day.iso] || [];
                  const act = progress.activityDates?.[day.iso] || 0;
                  const isToday = day.iso === todayIso;
                  const isSelected = day.iso === selectedDate;

                  return (
                    <div
                      key={day.iso}
                      onClick={() => setSelectedDate(day.iso)}
                      className={`rounded-2xl p-3.5 border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-elevated border-accent ring-1 ring-accent'
                          : isToday
                          ? 'bg-card border-accent'
                          : 'clay-inset border-subtle hover:border-accent/50'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-subtle">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-mono font-bold tabular-nums ${
                              isToday
                                ? 'bg-accent text-accent-contrast'
                                : 'bg-card text-primary border border-subtle'
                            }`}
                          >
                            {day.label} · {day.monthShort} {day.dayNum}
                          </span>
                          {isToday && (
                            <span className="text-[11px] font-bold text-accent">Today</span>
                          )}
                          {act > 0 && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                              <Flame className="w-3.5 h-3.5" />
                              {act} activity
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] font-mono text-muted tabular-nums">
                          {dayItems.length} item{dayItems.length === 1 ? '' : 's'}
                        </span>
                      </div>

                      {dayItems.length === 0 ? (
                        <div className="pt-2 text-xs text-muted">
                          Open study day — click to log a custom goal, mock loop, or extra practice block.
                        </div>
                      ) : (
                        <div className="pt-2.5 space-y-2">
                          {dayItems.map((it) => renderUnifiedItemRow(it, true))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
            );
          })()}

          {/* CHRONOLOGICAL AGENDA FEED */}
          {displayMode === 'agenda' && (
            <div className="clay-card p-4 space-y-3">
              <div className="flex flex-wrap items-center gap-1.5 pb-2 border-b border-subtle">
                {(
                  [
                    { id: 'all', label: 'All Events' },
                    { id: 'study-task', label: 'Study Plan' },
                    { id: 'sm2', label: 'SM-2 Reviews' },
                    { id: 'activity', label: 'Solved & Drills' },
                    { id: 'mock', label: 'Mocks' },
                    { id: 'job', label: 'Applications' },
                    { id: 'custom', label: 'Custom' },
                  ] as Array<{ id: 'all' | EventKind; label: string }>
                ).map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setAgendaFilter(chip.id)}
                    className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                      agendaFilter === chip.id
                        ? 'bg-accent text-accent-contrast'
                        : 'clay-pill text-primary'
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              {filteredAgendaItems.length === 0 ? (
                <div className="clay-inset p-6 text-center text-xs text-muted">
                  No matching items in the active window. Switch filter chips or log a custom event on any date.
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[680px] overflow-y-auto pr-1">
                  {filteredAgendaItems.map((item) => (
                    <div key={item.id} className="space-y-1">
                      <div className="flex items-center justify-between px-1 text-[11px]">
                        <button
                          type="button"
                          onClick={() => setSelectedDate(item.date)}
                          className={`font-mono font-bold tabular-nums hover:underline cursor-pointer ${
                            item.date === todayIso
                              ? 'text-accent'
                              : item.overdue
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-muted'
                          }`}
                        >
                          {formatReadableDate(item.date)}
                          {item.date === todayIso ? ' (Today)' : ''}
                        </button>
                      </div>
                      {renderUnifiedItemRow(item, true)}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* RIGHT SURFACE: INTERACTIVE DAY DRAWER */}
        <div className="lg:col-span-4 clay-card p-4 space-y-3.5 lg:sticky lg:top-4">
          <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-subtle">
            <div>
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-accent">
                {selectedDate === todayIso ? 'Today’s Focus' : 'Selected Date'}
              </div>
              <h3 className="font-display text-base font-extrabold text-primary tabular-nums">
                {formatReadableDate(selectedDate)}
              </h3>
              <div className="text-[11px] text-muted mt-0.5 flex flex-wrap items-center gap-2 tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <ListChecks className="w-3.5 h-3.5 text-accent" />
                  {selectedDayItems.length} item{selectedDayItems.length === 1 ? '' : 's'}
                </span>
                {selectedDayActivityCount > 0 && (
                  <span className="inline-flex items-center gap-1 font-bold text-amber-600 dark:text-amber-400">
                    <Flame className="w-3.5 h-3.5" />
                    {selectedDayActivityCount} solved/practiced
                  </span>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="clay-btn-coral px-3 py-1.5 text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{showAddForm ? 'Close' : 'Log Goal'}</span>
            </button>
          </div>

          {/* Synced Shutdown Sprint Card inside Day Drawer for Dec 19, 2026 – Jan 1, 2027 */}
          {(() => {
            const sDay = shutdownSprint ? getShutdownSprintDayByDate(selectedDate) : null;
            if (!sDay) return null;
            const sCleared = sDay.items.filter(
              (item) => sprintCompletedSet.has(item.id) || solvedIdSet.has(item.questionId)
            ).length;
            return (
              <div
                className="rounded-2xl border p-3 space-y-2.5 text-xs"
                style={{
                  backgroundColor: 'var(--accent-soft-bg)',
                  borderColor: 'var(--accent-soft-border)',
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[10.5px] font-extrabold text-accent">
                        Day {String(sDay.dayNumber).padStart(2, '0')} · Shutdown Sprint
                      </span>
                      <span className="font-mono text-[10.5px] font-bold text-primary tabular-nums">
                        {sCleared}/9
                      </span>
                    </div>
                    <div className="font-bold text-primary leading-snug mt-0.5">
                      {sDay.conceptTitle}
                    </div>
                    <div className="text-[11px] text-muted">{sDay.domainTag}</div>
                  </div>
                  {onOpenSprintDay && (
                    <button
                      type="button"
                      onClick={() => onOpenSprintDay(sDay.dayNumber)}
                      className="btn-submit-primary px-2.5 py-1 rounded-full text-[10.5px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Open Day {String(sDay.dayNumber).padStart(2, '0')}
                    </button>
                  )}
                </div>

                <div className="space-y-1 max-h-[260px] overflow-y-auto pr-0.5">
                  {sDay.items.map((item) => {
                    const q = questionById.get(item.questionId);
                    const done =
                      sprintCompletedSet.has(item.id) || (q ? solvedIdSet.has(q.id) : false);
                    const diffLabel = getCalibratedDifficultyLabel(item.slotType, q?.difficulty);
                    return (
                      <div
                        key={item.id}
                        className="rounded-xl bg-card border border-subtle px-2.5 py-1.5 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          {onToggleSprintItem && (
                            <input
                              type="checkbox"
                              checked={done}
                              onChange={() => onToggleSprintItem(item.id)}
                              aria-label={`Mark Day ${sDay.dayNumber} ${item.slotLabel} complete`}
                              className="w-3.5 h-3.5 accent-[var(--accent-primary)] shrink-0 cursor-pointer"
                            />
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              if (onOpenSprintDay) onOpenSprintDay(sDay.dayNumber);
                              if (q) onOpenQuestion(q);
                            }}
                            title={q?.title || item.quickNote}
                            className="min-w-0 flex-1 text-left cursor-pointer group"
                          >
                            <div className="text-[10px] font-bold text-accent">
                              {item.slotLabel} · {diffLabel}
                            </div>
                            <div
                              className={`text-[11px] font-semibold truncate group-hover:text-accent ${
                                done ? 'line-through text-muted' : 'text-primary'
                              }`}
                            >
                              {q ? q.title : item.quickNote}
                            </div>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* + Log Custom Goal / Interview / Reminder Form */}
          {showAddForm && (
            <form onSubmit={handleCreateCustomEvent} className="clay-inset p-3 space-y-2.5 text-xs">
              <div className="font-bold text-primary flex items-center gap-1.5">
                <CalendarIcon className="w-3.5 h-3.5 text-accent" />
                <span>Log Custom Goal, Interview or Reminder</span>
              </div>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g., Google Phone Screen / 5 Window SQL drills"
                className="w-full px-3 py-2 rounded-xl bg-card border border-subtle text-primary focus:outline-none focus:border-accent"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={newCategory}
                  onChange={(e) =>
                    setNewCategory(e.target.value as CustomCalendarEvent['category'])
                  }
                  aria-label="Event category"
                  className="px-2.5 py-1.5 rounded-xl bg-card border border-subtle text-primary text-xs"
                >
                  <option value="goal">Study Goal</option>
                  <option value="interview">Interview Round</option>
                  <option value="mock">Mock Interview</option>
                  <option value="reminder">Reminder</option>
                </select>
                <input
                  type="time"
                  value={newTime}
                  onChange={(e) => setNewTime(e.target.value)}
                  aria-label="Event time"
                  className="px-2.5 py-1.5 rounded-xl bg-card border border-subtle text-primary text-xs font-mono"
                />
              </div>
              <select
                value={newTrackId}
                onChange={(e) => setNewTrackId(e.target.value as TrackId | '')}
                aria-label="Optional track"
                className="w-full px-2.5 py-1.5 rounded-xl bg-card border border-subtle text-primary text-xs"
              >
                <option value="">Optional: Link a Track</option>
                {TRACKS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.emoji} {t.shortName}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                placeholder="Optional notes, recruiter link, or focus topic..."
                className="w-full px-3 py-1.5 rounded-xl bg-card border border-subtle text-primary text-xs focus:outline-none focus:border-accent"
              />
              <button
                type="submit"
                className="clay-btn-teal w-full py-2 text-xs font-bold cursor-pointer"
              >
                Save to {selectedDate}
              </button>
            </form>
          )}

          {/* Selected Day Items List */}
          {selectedDayItems.length === 0 ? (
            <div className="clay-inset p-4 text-center space-y-2 text-xs">
              <div className="font-bold text-primary">Nothing scheduled on {selectedDate}</div>
              <p className="text-muted leading-relaxed">
                {selectedDayActivityCount > 0
                  ? `${selectedDayActivityCount} practice submission(s) recorded on this date.`
                  : 'Click "Log Goal" above to add an interview round, timed mock, or custom study target.'}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-0.5">
              {selectedDayItems.map((item) => renderUnifiedItemRow(item))}
            </div>
          )}

          {/* Quick Bottom Summary Pill */}
          <div className="pt-2 border-t border-subtle grid grid-cols-3 gap-2 text-center text-[10.5px] tabular-nums">
            <div className="clay-inset p-2">
              <div className="font-mono font-extrabold text-primary flex items-center justify-center gap-1">
                <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                {progress.solvedQuestionIds.length}
              </div>
              <div className="text-muted font-semibold mt-0.5">Solved</div>
            </div>
            <div className="clay-inset p-2">
              <div className="font-mono font-extrabold text-primary flex items-center justify-center gap-1">
                <Trophy className="w-3 h-3 text-accent" />
                {progress.mockHistory.length}
              </div>
              <div className="text-muted font-semibold mt-0.5">Mocks</div>
            </div>
            <div className="clay-inset p-2">
              <div className="font-mono font-extrabold text-primary flex items-center justify-center gap-1">
                <Briefcase className="w-3 h-3 text-pink-600 dark:text-pink-400" />
                {(progress.jobApplications || []).length}
              </div>
              <div className="text-muted font-semibold mt-0.5">Pipeline</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
