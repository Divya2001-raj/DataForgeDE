import {
  STREAK_END_DATE,
  STREAK_START_DATE,
  addCalendarDays,
  dayDiff,
  getKolkataDateKey,
} from './sectionStreaks';

export const TIER1_DEADLINE_DATE = '2027-01-30';
export const MID_SPRINT_DATE = '2027-02-11';
export const MOCK_LOCK_DATE = '2027-03-04';
export const FINAL_TARGET_DATE = '2027-03-28';
export const STREAK_90_END_DATE = STREAK_END_DATE; // '2027-03-31'

export type MilestoneId =
  | 'tier1-sprint'
  | 'mid-sprint'
  | 'mock-lock'
  | 'final-target'
  | 'streak-90';

export type MilestoneStatus = 'completed' | 'due-today' | 'upcoming' | 'overdue';

export interface DeadlineMilestone {
  id: MilestoneId;
  shortDate: string;
  targetDate: string;
  label: string;
  subtitle: string;
  goalDayNumber: number;
  daysLeft: number; // target - today (0 on deadline day, negative if passed)
  daysInclusive: number; // daysLeft + 1
  elapsedDay: number; // clamped 1..goalDayNumber when inside window, else 0 or goalDayNumber
  status: MilestoneStatus;
}

const MILESTONE_DEFS: {
  id: MilestoneId;
  shortDate: string;
  targetDate: string;
  label: string;
  subtitle: string;
  goalDayNumber: number;
}[] = [
  {
    id: 'tier1-sprint',
    shortDate: 'Jan 30',
    targetDate: TIER1_DEADLINE_DATE,
    label: 'Tier-1 Interview Ready (30-Day Sprint)',
    subtitle: 'Day 30 · 270 sprint items complete',
    goalDayNumber: 30,
  },
  {
    id: 'mid-sprint',
    shortDate: 'Feb 11',
    targetDate: MID_SPRINT_DATE,
    label: 'Mid-Sprint Checkpoint (Week 6)',
    subtitle: 'Day 42 · Consolidation & weak-topic drill',
    goalDayNumber: 42,
  },
  {
    id: 'mock-lock',
    shortDate: 'Mar 4',
    targetDate: MOCK_LOCK_DATE,
    label: 'Mock & Revision Lock (Week 9)',
    subtitle: 'Day 63 · Timed mocks & revision queue clear',
    goalDayNumber: 63,
  },
  {
    id: 'final-target',
    shortDate: 'Mar 28',
    targetDate: FINAL_TARGET_DATE,
    label: 'Final Target Deadline',
    subtitle: 'Day 87 of 90 · Full interview readiness',
    goalDayNumber: 87,
  },
  {
    id: 'streak-90',
    shortDate: 'Mar 31',
    targetDate: STREAK_90_END_DATE,
    label: '90-Day Streak Completion',
    subtitle: 'Day 90 of 90 · Core + Morning Reading streak',
    goalDayNumber: 90,
  },
];

export function computeDaysLeft(targetDate: string, todayKey: string = getKolkataDateKey()): {
  daysLeft: number;
  daysInclusive: number;
} {
  const daysLeft = dayDiff(targetDate, todayKey);
  return {
    daysLeft,
    daysInclusive: daysLeft + 1,
  };
}

export function getElapsedDayFromAnchor(
  todayKey: string = getKolkataDateKey(),
  maxDay = 90
): number {
  if (todayKey < STREAK_START_DATE) return 0;
  const raw = dayDiff(todayKey, STREAK_START_DATE) + 1;
  return Math.min(maxDay, Math.max(1, raw));
}

export function getDeadlineMilestones(
  todayKey: string = getKolkataDateKey(),
  completionOverrides?: {
    tier1Complete?: boolean;
    streak90Complete?: boolean;
    qualifiedDaysCount?: number;
  }
): DeadlineMilestone[] {
  return MILESTONE_DEFS.map((def) => {
    const { daysLeft, daysInclusive } = computeDaysLeft(def.targetDate, todayKey);
    const elapsedDay = getElapsedDayFromAnchor(todayKey, def.goalDayNumber);

    let isDone = false;
    if (def.id === 'tier1-sprint' && completionOverrides?.tier1Complete) {
      isDone = true;
    } else if (def.id === 'streak-90' && completionOverrides?.streak90Complete) {
      isDone = true;
    } else if (
      def.id !== 'tier1-sprint' &&
      def.id !== 'streak-90' &&
      typeof completionOverrides?.qualifiedDaysCount === 'number' &&
      completionOverrides.qualifiedDaysCount >= def.goalDayNumber
    ) {
      isDone = true;
    }

    const status: MilestoneStatus = isDone
      ? 'completed'
      : daysLeft === 0
      ? 'due-today'
      : daysLeft < 0
      ? 'overdue'
      : 'upcoming';

    return {
      ...def,
      daysLeft,
      daysInclusive,
      elapsedDay,
      status,
    };
  });
}

export function formatTargetCountdownLabel(todayKey: string = getKolkataDateKey()): string {
  const { daysLeft } = computeDaysLeft(FINAL_TARGET_DATE, todayKey);
  const elapsed = getElapsedDayFromAnchor(todayKey, 87);
  if (daysLeft === 0) {
    return `Target: Mar 28, 2027 · Due today (Day 87/87)`;
  }
  if (daysLeft < 0) {
    return `Target: Mar 28, 2027 · ${Math.abs(daysLeft)}d past`;
  }
  return `Target: Mar 28, 2027 · ${daysLeft}d left (Day ${elapsed}/87)`;
}

export interface PaceSummary {
  status: 'ahead' | 'on-pace' | 'behind';
  label: string;
  actual: number;
  expected: number;
  goal: number;
  delta: number;
}

export function computeSprintPace(
  completedSprintItems: number,
  todayKey: string = getKolkataDateKey(),
  totalSprintItems = 270
): PaceSummary {
  const elapsedDays = getElapsedDayFromAnchor(todayKey, 30);
  const expected = Math.round((elapsedDays / 30) * totalSprintItems);
  const delta = completedSprintItems - expected;
  const status: PaceSummary['status'] =
    delta >= 3 ? 'ahead' : delta >= -3 ? 'on-pace' : 'behind';
  const label =
    delta > 0
      ? `+${delta} ahead of Jan 30 pace`
      : delta === 0
      ? `On pace for Jan 30`
      : `${delta} behind Jan 30 pace`;
  return { status, label, actual: completedSprintItems, expected, goal: totalSprintItems, delta };
}

export function computeTarget90Pace(
  completedQualifiedDays: number,
  todayKey: string = getKolkataDateKey(),
  targetDays = 87
): PaceSummary {
  const elapsedDays = getElapsedDayFromAnchor(todayKey, targetDays);
  const delta = completedQualifiedDays - elapsedDays;
  const status: PaceSummary['status'] =
    delta > 0 ? 'ahead' : delta === 0 ? 'on-pace' : 'behind';
  const label =
    delta > 0
      ? `+${delta}d ahead of Mar 28 pace`
      : delta === 0
      ? `On pace for Mar 28`
      : `${Math.abs(delta)}d behind Mar 28 pace`;
  return { status, label, actual: completedQualifiedDays, expected: elapsedDays, goal: targetDays, delta };
}

export function getAll90CalendarDates(): string[] {
  const dates: string[] = [];
  for (let i = 0; i < 90; i++) {
    dates.push(addCalendarDays(STREAK_START_DATE, i));
  }
  return dates;
}
