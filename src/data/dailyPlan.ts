import { DailyPlanDay, DailySlot, Difficulty, TrackId } from './types';
import {
  SQL_PROBLEMS,
  PYTHON_PROBLEMS,
  DSA_PROBLEMS,
  PYSPARK_PROBLEMS,
  MODELING_PROBLEMS,
  SYSTEM_DESIGN_PROBLEMS,
  DE_SCENARIOS,
  PROBLEMS_BY_ID,
} from './index';

const DAY_META: { day: number; phase: string; title: string; focus: string }[] = [
  { day: 1, phase: 'Days 1–3 · Fundamentals', title: 'Foundations & Grain', focus: 'NULL safety, joins, hash maps, basic PySpark filters, star schemas.' },
  { day: 2, phase: 'Days 1–3 · Fundamentals', title: 'Aggregations & Hygiene', focus: 'GROUP BY, deduplication, sliding windows, schema contracts, SCD2.' },
  { day: 3, phase: 'Days 1–3 · Fundamentals', title: 'Core Patterns & Pipelines', focus: 'Anti-joins, two pointers, partitioning, clickstream funnels.' },
  { day: 4, phase: 'Days 4–6 · Advanced', title: 'Window Mastery', focus: 'DENSE_RANK, LAG/LEAD, rolling averages, salted joins, financial ledgers.' },
  { day: 5, phase: 'Days 4–6 · Advanced', title: 'Trees, Heaps & Analytics', focus: 'MoM growth, heaps, streaming watermarks, SaaS MRR modeling.' },
  { day: 6, phase: 'Days 4–6 · Advanced', title: 'Complex SQL & Transformations', focus: 'Gaps & islands, recursion, intervals, pivot/unpivot, multi-currency.' },
  { day: 7, phase: 'Days 7–9 · Distributed / CDC / Orch', title: 'Distributed Scale & Skew', focus: 'Pareto shares, DAG topological sort, AQE tuning, CDC migration.' },
  { day: 8, phase: 'Days 7–9 · Distributed / CDC / Orch', title: 'Streaming & State Management', focus: 'Sessionization, rate limits, Kafka lag, out-of-order events.' },
  { day: 9, phase: 'Days 7–9 · Distributed / CDC / Orch', title: 'Orchestration & Lakehouse Ops', focus: 'Backfills, Delta merges, compaction, SLA freshness, FinOps.' },
  { day: 10, phase: 'Days 10–11 · Company Scenarios', title: 'Product & Retail Loop', focus: 'Amazon/Walmart/Google retail analytics, inventory, and clickstream.' },
  { day: 11, phase: 'Days 10–11 · Company Scenarios', title: 'Banking & Consulting Loop', focus: 'JPMorgan/Goldman/Deloitte reconciliation, AML, and migration parity.' },
  { day: 12, phase: 'Day 12 · Full Mock & Revision', title: 'Capstone Integration & Review', focus: 'Cross-track synthesis across SQL, Python, DSA, Spark, Modeling, and Design.' },
];

function pickByDiff(list: { id: string; difficulty: Difficulty }[], diff: Difficulty, count: number): string[] {
  const picked = list.filter((p) => p.difficulty === diff).slice(0, count).map((p) => p.id);
  if (picked.length < count) {
    throw new Error(`Daily plan shortage: need ${count} ${diff} items, found ${picked.length}.`);
  }
  return picked;
}

const sqlEasy = pickByDiff(SQL_PROBLEMS, 'Easy', 12);
const sqlMed = pickByDiff(SQL_PROBLEMS, 'Medium', 12);
const sqlHard = pickByDiff(SQL_PROBLEMS, 'Hard', 12);

const pyEasy = pickByDiff(PYTHON_PROBLEMS, 'Easy', 12);
const pyMed = pickByDiff(PYTHON_PROBLEMS, 'Medium', 12);

const dsaEasy = pickByDiff(DSA_PROBLEMS, 'Easy', 12);
const dsaMed = pickByDiff(DSA_PROBLEMS, 'Medium', 12);

const sparkEasy = pickByDiff(PYSPARK_PROBLEMS, 'Easy', 12);
const sparkMed = pickByDiff(PYSPARK_PROBLEMS, 'Medium', 12);

const modelIds = MODELING_PROBLEMS.slice(0, 12).map((p) => p.id);
const designIds = SYSTEM_DESIGN_PROBLEMS.slice(0, 12).map((p) => p.id);
const deIds = DE_SCENARIOS.slice(0, 12).map((p) => p.id);

function makeSlot(slotIndex: number, problemId: string, track: TrackId, difficulty: Difficulty): DailySlot {
  return { slotIndex, problemId, track, difficulty };
}

export const DAILY_PLAN_DAYS: DailyPlanDay[] = DAY_META.map((meta, idx) => {
  const slots: DailySlot[] = [
    makeSlot(0, sqlEasy[idx], 'SQL', 'Easy'),
    makeSlot(1, sqlMed[idx], 'SQL', 'Medium'),
    makeSlot(2, sqlHard[idx], 'SQL', 'Hard'),
    makeSlot(3, pyEasy[idx], 'Python', 'Easy'),
    makeSlot(4, pyMed[idx], 'Python', 'Medium'),
    makeSlot(5, dsaEasy[idx], 'DSA', 'Easy'),
    makeSlot(6, dsaMed[idx], 'DSA', 'Medium'),
    makeSlot(7, sparkEasy[idx], 'PySpark', 'Easy'),
    makeSlot(8, sparkMed[idx], 'PySpark', 'Medium'),
    makeSlot(9, modelIds[idx], 'Data Modelling', PROBLEMS_BY_ID[modelIds[idx]]?.difficulty ?? 'Medium'),
    makeSlot(10, designIds[idx], 'System Design', PROBLEMS_BY_ID[designIds[idx]]?.difficulty ?? 'Medium'),
    makeSlot(11, deIds[idx], 'Data Engineering', PROBLEMS_BY_ID[deIds[idx]]?.difficulty ?? 'Medium'),
  ];
  return {
    ...meta,
    slots,
  };
});

export interface DailyPlanIntegrityReport {
  valid: boolean;
  dayCount: number;
  slotsPerDay: number;
  uniqueIdCount: number;
  missingIds: string[];
  duplicateIds: string[];
}

export function assertDailyPlanIntegrity(): DailyPlanIntegrityReport {
  const allIds: string[] = [];
  const missingIds: string[] = [];
  const seen = new Set<string>();
  const duplicateIds: string[] = [];

  for (const d of DAILY_PLAN_DAYS) {
    if (d.slots.length !== 12) {
      throw new Error(`Daily plan Day ${d.day} has ${d.slots.length} slots; expected exactly 12.`);
    }
    for (const s of d.slots) {
      allIds.push(s.problemId);
      if (seen.has(s.problemId)) {
        duplicateIds.push(s.problemId);
      }
      seen.add(s.problemId);
      if (!PROBLEMS_BY_ID[s.problemId]) {
        missingIds.push(s.problemId);
      }
    }
  }

  const report: DailyPlanIntegrityReport = {
    valid:
      DAILY_PLAN_DAYS.length === 12 &&
      seen.size === 144 &&
      missingIds.length === 0 &&
      duplicateIds.length === 0,
    dayCount: DAILY_PLAN_DAYS.length,
    slotsPerDay: 12,
    uniqueIdCount: seen.size,
    missingIds,
    duplicateIds,
  };

  if (!report.valid) {
    throw new Error(`Daily plan integrity failed: ${JSON.stringify(report)}`);
  }

  return report;
}

export function getDayPlan(day: number): DailyPlanDay {
  return DAILY_PLAN_DAYS.find((d) => d.day === day) ?? DAILY_PLAN_DAYS[0];
}

// Run startup assertion immediately when module is imported
export const DAILY_PLAN_INTEGRITY = assertDailyPlanIntegrity();
