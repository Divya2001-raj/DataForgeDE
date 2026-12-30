import { Sprint30Day } from './types';
import { PROJECTS } from './projects';
import {
  AI_PROBLEMS,
  ALL_DE_SCENARIOS,
  DSA_PROBLEMS,
  MODELING_PROBLEMS,
  PROBLEMS_BY_ID,
  PYSPARK_PROBLEMS,
  PYTHON_PROBLEMS,
  SENIOR_DE_PROBLEMS,
  SPRINT_30_SENIOR_DE_IDS,
  SYSTEM_DESIGN_PROBLEMS,
  SQL_PROBLEMS,
} from './index';

const PHASE_FOR_DAY = (day: number): string => {
  if (day <= 7) return 'Days 1–7 · SQL & Snowflake Foundations';
  if (day <= 14) return 'Days 8–14 · PySpark & Python ETL';
  if (day <= 21) return 'Days 15–21 · DSA & DE Design Classes';
  if (day <= 26) return 'Days 22–26 · Data Modelling & CDC / Streaming';
  return 'Days 27–30 · System Design, End-to-End Pipelines & Mock Drills';
};

const DAY_TITLES: { title: string; focus: string }[] = [
  { title: 'Grain, NULL Safety & Core Joins', focus: 'Establish clean join keys, NULL guards, basic ETL scripts, and star-schema grain.' },
  { title: 'Filtering, Aggregation & Hygiene', focus: 'GROUP BY correctness, date windows, CSV ingestion, and SCD Type 2 dimensions.' },
  { title: 'Anti-Joins & Deduplication', focus: 'Missing records, duplicate elimination, sliding windows, and idempotent staging.' },
  { title: 'Ranking & Tie-Breaking Mastery', focus: 'DENSE_RANK vs ROW_NUMBER, MySQL/PG/Snowflake dialects, and partitioned reads.' },
  { title: 'Running Totals & Moving Metrics', focus: 'Window frames (ROWS vs RANGE), rolling averages, and snapshot ledgers.' },
  { title: 'Multi-Dialect Snowflake Patterns', focus: 'QUALIFY rewrites, semi-structured casts, and clean dbt reference hygiene.' },
  { title: 'Foundation Checkpoint & Review', focus: 'End-of-week SQL/Snowflake consolidation paired with Senior DE architectural review.' },
  { title: 'PySpark Partitioning & Narrow Ops', focus: 'CSV partitions, filter pushdown, lazy evaluation, and Python generator streams.' },
  { title: 'Broadcast Joins & Driver Safety', focus: 'Avoid OOM on dimension joins, memory profiling, and Arrow/Pandas hygiene.' },
  { title: 'Repartition vs Coalesce Tuning', focus: 'Eliminate small-files sprawl, balance shuffle sizes, and validate schemas.' },
  { title: 'Window Functions in Spark SQL', focus: 'Deterministic deduplication, ranking across partitions, and late events.' },
  { title: 'JSON, Nested Structs & Quarantine', focus: 'PERMISSIVE reads, _corrupt_record DLQ patterns, and explode_outer safety.' },
  { title: 'Delta / Iceberg Upserts & Parity', focus: 'Dynamic partition overwrites, atomic MERGE patterns, and count reconciliation.' },
  { title: 'Mid-Sprint ETL Synthesis', focus: 'Combine PySpark transforms, Python batch checks, and Senior DE tuning trade-offs.' },
  { title: 'Hash Maps, Frequency & Streams', focus: 'Two Sum/anagrams, bounded Top-K counters, and streaming deduplicators.' },
  { title: 'Two Pointers & Interval Merging', focus: 'Sliding windows, overlapping outage windows, and event-time compaction.' },
  { title: 'Stacks, Queues & Rate Limits', focus: 'Log validation, monotonic stacks, and token-bucket rate-limiting patterns.' },
  { title: 'Binary Search & Rotated Bounds', focus: 'Timestamp seek efficiency, partition boundary lookup, and capacity sizing.' },
  { title: 'Trees, Hierarchies & Traversals', focus: 'BOM/org closures, BST invariants, and recursive vs iterative planning.' },
  { title: 'Graphs, DAGs & Topological Sort', focus: 'Pipeline cycle detection, dependency waves, and Airflow/dbt DAG safety.' },
  { title: 'DE Design Classes Checkpoint', focus: 'LRU/TTL cache, MovingAverage, SkewHandler, and HashJoin simulator drills.' },
  { title: 'Dimensional & Bridge Modeling', focus: 'Many-to-many bridges, junk dimensions, and zero-fan-out financial marts.' },
  { title: 'Factless Facts & Snapshots', focus: 'Periodic inventory snapshots, accumulating lifecycles, and semi-additivity.' },
  { title: 'CDC, WAL & Schema Evolution', focus: 'Debezium capture, Schema Registry contracts, and backward compatibility.' },
  { title: 'Kafka Streaming & Watermarks', focus: 'Out-of-order handling, DLQ replays, and RocksDB state store bounds.' },
  { title: 'Data Vault & Multi-Tenant Models', focus: 'Hubs/Links/Satellites, GDPR crypto-shredding, and tenant isolation.' },
  { title: 'High-Scale System Design Drill I', focus: '13-point checklist, capacity math, streaming vs batch lakehouse paths.' },
  { title: 'Migration, Git & DevOps Parity', focus: 'Zero-downtime warehouse cutovers, Git history recovery, and container parity.' },
  { title: 'FinOps, Observability & SLAs', focus: 'Warehouse cost cuts, tail-based tracing, and automated contract gates.' },
  { title: 'Capstone Platform & Senior Loop', focus: 'End-to-end platform synthesis across all 9 tracks and final mock readiness.' },
];

function pickDistinct(pool: { id: string }[], count: number, label: string, used: Set<string>): string[] {
  const out: string[] = [];
  for (const item of pool) {
    if (out.length >= count) break;
    if (used.has(item.id)) continue;
    used.add(item.id);
    out.push(item.id);
  }
  if (out.length < count) {
    throw new Error(`Sprint 30 shortage for ${label}: need ${count}, got ${out.length}.`);
  }
  return out;
}

// Rotate Other DE Topics evenly across Snowflake, dbt, Airflow, Databricks, AWS, Azure, GCP, Kafka, CDC, Git, and DevOps
function pickBalancedOtherDe(count: number, used: Set<string>): string[] {
  const buckets = new Map<string, typeof ALL_DE_SCENARIOS>();
  for (const item of ALL_DE_SCENARIOS) {
    const key =
      item.prepareSection === 'Snowflake'
        ? 'Snowflake'
        : item.prepareSection === 'Git'
        ? 'Git'
        : item.prepareSection === 'DevOps'
        ? 'DevOps'
        : item.topic || 'DE';
    const arr = buckets.get(key) ?? [];
    arr.push(item);
    buckets.set(key, arr);
  }

  const orderedKeys = Array.from(buckets.keys());
  const out: string[] = [];
  let cursor = 0;
  while (out.length < count && orderedKeys.length > 0) {
    const key = orderedKeys[cursor % orderedKeys.length];
    const bucket = buckets.get(key) ?? [];
    const next = bucket.shift();
    if (next && !used.has(next.id)) {
      used.add(next.id);
      out.push(next.id);
    }
    if (bucket.length === 0) {
      buckets.delete(key);
      orderedKeys.splice(cursor % orderedKeys.length, 1);
    } else {
      cursor += 1;
    }
  }

  if (out.length < count) {
    throw new Error(`Sprint 30 shortage for Other DE Topic: need ${count}, got ${out.length}.`);
  }
  return out;
}

const usedCore = new Set<string>();
const sqlIds = pickDistinct(SQL_PROBLEMS, 30, 'SQL', usedCore);
const pythonIds = pickDistinct(PYTHON_PROBLEMS, 30, 'Python', usedCore);
const pysparkIds = pickDistinct(PYSPARK_PROBLEMS, 30, 'PySpark', usedCore);
const dsaIds = pickDistinct(DSA_PROBLEMS, 30, 'DSA', usedCore);
const modelingIds = pickDistinct(MODELING_PROBLEMS, 30, 'Data Modelling', usedCore);
const designIds = pickDistinct(SYSTEM_DESIGN_PROBLEMS, 30, 'System Design', usedCore);
const otherTopicIds = pickBalancedOtherDe(30, usedCore);
const aiIds = pickDistinct(AI_PROBLEMS, 30, 'AI / GenAI', usedCore);

export const SPRINT_30_DAYS: Sprint30Day[] = DAY_TITLES.map((meta, idx) => {
  const day = idx + 1;
  const proj = PROJECTS[idx % PROJECTS.length];
  const taskIdx = (Math.floor(idx / PROJECTS.length) % proj.tasks.length) + 1;
  return {
    day,
    phase: PHASE_FOR_DAY(day),
    title: meta.title,
    focus: meta.focus,
    sqlId: sqlIds[idx],
    pythonId: pythonIds[idx],
    pysparkId: pysparkIds[idx],
    dsaId: dsaIds[idx],
    modelingId: modelingIds[idx],
    designId: designIds[idx],
    otherTopicId: otherTopicIds[idx],
    seniorDeProblemId: SPRINT_30_SENIOR_DE_IDS[idx],
    aiId: aiIds[idx],
    projectMilestone: { projectId: proj.id, taskIndex: taskIdx },
  };
});

export function getEffectiveSeniorDeIdForDay(
  dayPlan: Sprint30Day,
  swaps?: Record<number, string>
): string {
  const override = swaps?.[dayPlan.day];
  if (override && PROBLEMS_BY_ID[override]?.track === 'Senior DE') {
    return override;
  }
  return dayPlan.seniorDeProblemId;
}

export function getSprintDayQueue(
  dayPlan: Sprint30Day,
  swaps?: Record<number, string>
): string[] {
  return [
    dayPlan.sqlId,
    dayPlan.pythonId,
    dayPlan.pysparkId,
    dayPlan.dsaId,
    dayPlan.modelingId,
    dayPlan.designId,
    dayPlan.otherTopicId,
    getEffectiveSeniorDeIdForDay(dayPlan, swaps),
    dayPlan.aiId,
  ];
}

export function getNextSwappableSeniorDeId(currentId: string, day: number): string {
  // Prefer same round or rotate cleanly through the remaining 60 non-paired items + full 90 bank
  const idx = SENIOR_DE_PROBLEMS.findIndex((p) => p.id === currentId);
  const start = idx >= 0 ? idx + 1 : day;
  for (let step = 0; step < SENIOR_DE_PROBLEMS.length; step++) {
    const candidate = SENIOR_DE_PROBLEMS[(start + step) % SENIOR_DE_PROBLEMS.length];
    if (candidate && candidate.id !== currentId) {
      return candidate.id;
    }
  }
  return currentId;
}

export function getSprintDay(day: number): Sprint30Day {
  return SPRINT_30_DAYS.find((d) => d.day === day) ?? SPRINT_30_DAYS[0];
}

export const ALL_SPRINT_CORE_IDS: Set<string> = new Set(
  SPRINT_30_DAYS.flatMap((d) => [
    d.sqlId,
    d.pythonId,
    d.pysparkId,
    d.dsaId,
    d.modelingId,
    d.designId,
    d.otherTopicId,
    d.aiId,
  ])
);

export const ALL_SPRINT_PAIRED_SENIOR_IDS: Set<string> = new Set(
  SPRINT_30_DAYS.map((d) => d.seniorDeProblemId)
);

export const SPRINT_DAY_BY_PROBLEM_ID: Record<string, number> = (() => {
  const map: Record<string, number> = {};
  for (const d of SPRINT_30_DAYS) {
    for (const id of getSprintDayQueue(d)) {
      map[id] = d.day;
    }
  }
  return map;
})();

export interface Sprint30IntegrityReport {
  valid: boolean;
  dayCount: number;
  slotsPerDay: number;
  uniqueCoreCount: number;
  uniqueSeniorDeCount: number;
  totalItems: number;
  missingIds: string[];
  duplicateIds: string[];
}

export function assertSprint30Integrity(): Sprint30IntegrityReport {
  const seenCore = new Set<string>();
  const seenSenior = new Set<string>();
  const duplicateIds: string[] = [];
  const missingIds: string[] = [];

  for (const d of SPRINT_30_DAYS) {
    const core = [
      d.sqlId,
      d.pythonId,
      d.pysparkId,
      d.dsaId,
      d.modelingId,
      d.designId,
      d.otherTopicId,
      d.aiId,
    ];
    for (const id of core) {
      if (!id || !PROBLEMS_BY_ID[id]) missingIds.push(id || `<empty-day-${d.day}>`);
      if (seenCore.has(id)) duplicateIds.push(id);
      seenCore.add(id);
    }
    if (!d.seniorDeProblemId || !PROBLEMS_BY_ID[d.seniorDeProblemId]) {
      missingIds.push(d.seniorDeProblemId || `<empty-sde-day-${d.day}>`);
    }
    if (seenSenior.has(d.seniorDeProblemId)) {
      duplicateIds.push(d.seniorDeProblemId);
    }
    seenSenior.add(d.seniorDeProblemId);
  }

  const report: Sprint30IntegrityReport = {
    valid:
      SPRINT_30_DAYS.length === 30 &&
      seenCore.size === 240 &&
      seenSenior.size === 30 &&
      missingIds.length === 0 &&
      duplicateIds.length === 0,
    dayCount: SPRINT_30_DAYS.length,
    slotsPerDay: 9,
    uniqueCoreCount: seenCore.size,
    uniqueSeniorDeCount: seenSenior.size,
    totalItems: seenCore.size + seenSenior.size,
    missingIds,
    duplicateIds,
  };

  if (!report.valid) {
    throw new Error(`Sprint 30 integrity failed: ${JSON.stringify(report)}`);
  }

  return report;
}

// Run startup assertion immediately on module load
export const SPRINT_30_INTEGRITY = assertSprint30Integrity();
