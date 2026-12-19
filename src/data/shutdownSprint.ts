import {
  ShutdownSprintDaySpec,
  ShutdownSprintItemSpec,
  ShutdownSprintSlotType,
} from '../types/platform';

export const SHUTDOWN_SPRINT_START_ISO = '2026-12-19';
export const SHUTDOWN_SPRINT_END_ISO = '2027-01-01';
export const TOTAL_SHUTDOWN_SPRINT_DAYS = 14;
export const ITEMS_PER_SPRINT_DAY = 9;
export const TOTAL_SHUTDOWN_SPRINT_ITEMS =
  TOTAL_SHUTDOWN_SPRINT_DAYS * ITEMS_PER_SPRINT_DAY; // 126

const SLOT_LABELS: Record<ShutdownSprintSlotType, string> = {
  'de-concept': 'DE Concept',
  'sql-1': 'SQL #1 (Easy)',
  'sql-2': 'SQL #2 (Edge Cases)',
  python: 'Python',
  dsa: 'DSA',
  pyspark: 'PySpark',
  modeling: 'Data Modeling',
  sysdesign: 'System Design',
  wildcard: 'Wildcard',
};

export interface ShutdownSprintTopicArea {
  slotType: ShutdownSprintSlotType;
  label: string;
  shortLabel: string;
  description: string;
}

export const SHUTDOWN_SPRINT_TOPIC_AREAS: ShutdownSprintTopicArea[] = [
  {
    slotType: 'de-concept',
    label: 'DE Concept',
    shortLabel: 'DE Concept',
    description: 'Core distributed systems, storage layout, CDC, and execution mechanics.',
  },
  {
    slotType: 'sql-1',
    label: 'SQL #1 (Easy)',
    shortLabel: 'SQL #1',
    description: 'Approachable 1-concept warm-up on 1–2 clean tables.',
  },
  {
    slotType: 'sql-2',
    label: 'SQL #2 (Edge Cases)',
    shortLabel: 'SQL #2',
    description: 'Production edge cases: NULLs, ties, gaps-and-islands, late arrivals.',
  },
  {
    slotType: 'python',
    label: 'Python',
    shortLabel: 'Python',
    description: 'Generators, streaming transforms, DQ assertions, and ETL debugging.',
  },
  {
    slotType: 'dsa',
    label: 'DSA',
    shortLabel: 'DSA',
    description: 'Hash sets, heaps, sliding windows, intervals, and DAG topological sort.',
  },
  {
    slotType: 'pyspark',
    label: 'PySpark',
    shortLabel: 'PySpark',
    description: 'Windows, watermarks, salting, AQE, Delta merges, and shuffle tuning.',
  },
  {
    slotType: 'modeling',
    label: 'Data Modeling',
    shortLabel: 'Modeling',
    description: 'Dimensional grain, star schemas, SCD Type 2, and snapshot facts.',
  },
  {
    slotType: 'sysdesign',
    label: 'System Design',
    shortLabel: 'Sys Design',
    description: 'End-to-end streaming, batch, Lakehouse, and RAG architectures.',
  },
  {
    slotType: 'wildcard',
    label: 'Wildcard',
    shortLabel: 'Wildcard',
    description: 'dbt, Data Quality, H3, Snowflake, Databricks, Spark UI, CI/CD, AI/RAG & CARL.',
  },
];

export type SprintChainStageId =
  | 'de-concept'
  | 'sql'
  | 'python'
  | 'dsa'
  | 'pyspark'
  | 'modeling'
  | 'sysdesign'
  | 'wildcard';

export interface SprintChainStage {
  id: SprintChainStageId;
  label: string;
  slotTypes: ShutdownSprintSlotType[];
}

export const SHUTDOWN_SPRINT_CHAIN_STAGES: SprintChainStage[] = [
  { id: 'de-concept', label: 'DE Concept', slotTypes: ['de-concept'] },
  { id: 'sql', label: 'SQL', slotTypes: ['sql-1', 'sql-2'] },
  { id: 'python', label: 'Python', slotTypes: ['python'] },
  { id: 'dsa', label: 'DSA', slotTypes: ['dsa'] },
  { id: 'pyspark', label: 'PySpark', slotTypes: ['pyspark'] },
  { id: 'modeling', label: 'Data Modeling', slotTypes: ['modeling'] },
  { id: 'sysdesign', label: 'System Design', slotTypes: ['sysdesign'] },
  { id: 'wildcard', label: 'Wildcard', slotTypes: ['wildcard'] },
];

export function getCalibratedDifficultyLabel(
  slotType: ShutdownSprintSlotType,
  rawDifficulty?: string
): string {
  if (slotType === 'de-concept') return 'Foundation';
  if (slotType === 'sql-1') return 'Easy';
  return rawDifficulty || 'Medium';
}

interface DaySeed {
  dayNumber: number;
  dateIso: string;
  dateLabel: string;
  shortDate: string;
  conceptTitle: string;
  domainTag: string;
  phaseNote: string;
  slots: Array<{
    slotType: ShutdownSprintSlotType;
    questionId: string;
    quickNote: string;
    actionType?: 'question' | 'mock-45' | 'mistake-vault' | 'carl-stories';
  }>;
}

const DAY_SEEDS: DaySeed[] = [
  {
    dayNumber: 1,
    dateIso: '2026-12-19',
    dateLabel: 'Sat, Dec 19',
    shortDate: 'Dec 19',
    conceptTitle: 'Idempotency & Deduplication',
    domainTag: 'E-Commerce Orders',
    phaseNote: 'Build lock + Day 1 warm-up',
    slots: [
      { slotType: 'de-concept', questionId: 'concepts-043', quickNote: 'Idempotency keys & dedup TTL windows' },
      { slotType: 'sql-1', questionId: 'sql-204', quickNote: 'Single-table GROUP BY spend warm-up' },
      { slotType: 'sql-2', questionId: 'neetcode-sql-009', quickNote: 'Tie-breaker CDC snapshot dedup' },
      { slotType: 'python', questionId: 'python-003', quickNote: 'Bounded-watermark idempotent event dedup' },
      { slotType: 'dsa', questionId: 'leetneet-001', quickNote: 'HashSet O(N) duplicate scan' },
      { slotType: 'pyspark', questionId: 'pyspark-002', quickNote: 'Window.partitionBy vs dropDuplicates' },
      { slotType: 'modeling', questionId: 'modeling-106', quickNote: 'Core store orders & customers star grain' },
      { slotType: 'sysdesign', questionId: 'sysdesign-007', quickNote: 'Oversell-safe reservation & exactly-once sink' },
      { slotType: 'wildcard', questionId: 'dataops-005', quickNote: 'dbt Incremental MERGE + Slim CI / Unit Testing (pytest/chispa)' },
    ],
  },
  {
    dayNumber: 2,
    dateIso: '2026-12-20',
    dateLabel: 'Sun, Dec 20',
    shortDate: 'Dec 20',
    conceptTitle: 'NULL Handling & Join Integrity',
    domainTag: 'Banking & FinTech',
    phaseNote: 'Pre-shutdown warm-up & UI freeze',
    slots: [
      { slotType: 'de-concept', questionId: 'concepts-035', quickNote: 'Columnar NULL bitmasks & dictionary fallback' },
      { slotType: 'sql-1', questionId: 'sql-202', quickNote: 'Single-table bank ledger sum warm-up' },
      { slotType: 'sql-2', questionId: 'sql-061', quickNote: 'Three-valued NULL trap in NOT IN vs NOT EXISTS' },
      { slotType: 'python', questionId: 'python-202', quickNote: 'Explicit None filtering before downstream joins' },
      { slotType: 'dsa', questionId: 'leetneet-003', quickNote: 'Hash map lookup without duplicate pairs' },
      { slotType: 'pyspark', questionId: 'pyspark-103', quickNote: 'Null-safe key filtering before Spark joins' },
      { slotType: 'modeling', questionId: 'modeling-006', quickNote: 'Double-entry ledger & balance snapshot grain' },
      { slotType: 'sysdesign', questionId: 'sysdesign-012', quickNote: 'Double-entry settlement reconciliation pipeline' },
      { slotType: 'wildcard', questionId: 'concepts-099', quickNote: 'Data Quality & Contracts (completeness, uniqueness, integrity)' },
    ],
  },
  {
    dayNumber: 3,
    dateIso: '2026-12-21',
    dateLabel: 'Mon, Dec 21',
    shortDate: 'Dec 21',
    conceptTitle: 'Event Time vs. Processing Time',
    domainTag: 'Mobility & H3',
    phaseNote: 'Core Shutdown Sprint',
    slots: [
      { slotType: 'de-concept', questionId: 'concepts-019', quickNote: 'Watermarks, late data & ingestion lag' },
      { slotType: 'sql-1', questionId: 'sql-201', quickNote: 'City-level completed fare warm-up' },
      { slotType: 'sql-2', questionId: 'sql-024', quickNote: 'ASOF nearest-prior surge multiplier join' },
      { slotType: 'python', questionId: 'python-136', quickNote: 'Normalize epoch/ISO timestamps to UTC' },
      { slotType: 'dsa', questionId: 'dsa-056', quickNote: 'Max-heap K-nearest spatial coordinates' },
      { slotType: 'pyspark', questionId: 'pyspark-005', quickNote: 'Structured Streaming watermark + dropDuplicates' },
      { slotType: 'modeling', questionId: 'modeling-107', quickNote: 'City trips & driver star schema warm-up' },
      { slotType: 'sysdesign', questionId: 'sysdesign-002', quickNote: 'Real-time rider-driver matching telemetry' },
      { slotType: 'wildcard', questionId: 'geospatial-001', quickNote: 'Geospatial Indexing: S2 vs H3 hexagon grids vs polygon joins' },
    ],
  },
  {
    dayNumber: 4,
    dateIso: '2026-12-22',
    dateLabel: 'Tue, Dec 22',
    shortDate: 'Dec 22',
    conceptTitle: 'Rolling Windows & Trend Aggregations',
    domainTag: 'Retail & Supermarket',
    phaseNote: 'Core Shutdown Sprint',
    slots: [
      { slotType: 'de-concept', questionId: 'concepts-053', quickNote: 'Tumbling, hopping & session window state sizing' },
      { slotType: 'sql-1', questionId: 'leetcode-sql-001', quickNote: 'Clean multi-flag predicate filter warm-up' },
      { slotType: 'sql-2', questionId: 'sql-005', quickNote: '7-day rolling average with sparse days & ties' },
      { slotType: 'python', questionId: 'python-063', quickNote: 'Rolling 7-day average over sparse daily dicts' },
      { slotType: 'dsa', questionId: 'dsa-017', quickNote: 'Sliding window duplicate guard of size K' },
      { slotType: 'pyspark', questionId: 'pyspark-101', quickNote: 'Filter status and group-sum PySpark warm-up' },
      { slotType: 'modeling', questionId: 'modeling-002', quickNote: 'Accumulating snapshot order milestones' },
      { slotType: 'sysdesign', questionId: 'sysdesign-011', quickNote: 'Streaming AB experimentation metric pipeline' },
      { slotType: 'wildcard', questionId: 'snowflake-002', quickNote: 'Snowflake Internals: Dynamic Tables, Materialized Views, Streams & Tasks' },
    ],
  },
  {
    dayNumber: 5,
    dateIso: '2026-12-23',
    dateLabel: 'Wed, Dec 23',
    shortDate: 'Dec 23',
    conceptTitle: 'Sessionization & State',
    domainTag: 'Media Streaming',
    phaseNote: 'Core Shutdown Sprint',
    slots: [
      { slotType: 'de-concept', questionId: 'concepts-009', quickNote: 'Chandy-Lamport barriers & distributed checkpoints' },
      { slotType: 'sql-1', questionId: 'leetcode-sql-004', quickNote: 'Distinct self-view author filter warm-up' },
      { slotType: 'sql-2', questionId: 'sql-002', quickNote: '30-minute inactivity sessionization via LAG + SUM' },
      { slotType: 'python', questionId: 'python-011', quickNote: 'Group sorted click events into 30m sessions' },
      { slotType: 'dsa', questionId: 'dsa-003', quickNote: 'Merge overlapping playback/maintenance intervals' },
      { slotType: 'pyspark', questionId: 'pyspark-013', quickNote: 'Stateful session windowing in Spark Streaming' },
      { slotType: 'modeling', questionId: 'modeling-010', quickNote: 'Playback sessions & catalog conformed model' },
      { slotType: 'sysdesign', questionId: 'sysdesign-001', quickNote: 'Real-time video view counter at YouTube scale' },
      { slotType: 'wildcard', questionId: 'sql-007', quickNote: 'Mistake Vault Sweep: re-solve top 3 traps from Days 1–4', actionType: 'mistake-vault' },
    ],
  },
  {
    dayNumber: 6,
    dateIso: '2026-12-24',
    dateLabel: 'Thu, Dec 24',
    shortDate: 'Dec 24',
    conceptTitle: 'Slowly Changing Dimensions — SCD Type 2',
    domainTag: 'Subscriptions',
    phaseNote: 'Core Shutdown Sprint',
    slots: [
      { slotType: 'de-concept', questionId: 'concepts-023', quickNote: 'Log-based WAL/binlog CDC vs polling' },
      { slotType: 'sql-1', questionId: 'leetcode-sql-006', quickNote: 'Simple LEFT JOIN preserving NULL matches' },
      { slotType: 'sql-2', questionId: 'sql-001', quickNote: 'Point-in-time SCD2 validity interval join' },
      { slotType: 'python', questionId: 'python-086', quickNote: 'Deterministic SCD2 HashDiff column hashing' },
      { slotType: 'dsa', questionId: 'dsa-014', quickNote: 'Merge two sorted SCD2 timeline arrays in-place' },
      { slotType: 'pyspark', questionId: 'pyspark-009', quickNote: 'Incremental Delta SCD2 merge pipeline' },
      { slotType: 'modeling', questionId: 'modeling-004', quickNote: 'Bi-temporal SaaS MRR, upgrades & churn model' },
      { slotType: 'sysdesign', questionId: 'sysdesign-004', quickNote: 'Exactly-once Debezium CDC to Iceberg/BigQuery' },
      { slotType: 'wildcard', questionId: 'pyspark-080', quickNote: 'Databricks Deep Dive: Unity Catalog, Liquid Clustering, Photon, Time Travel' },
    ],
  },
  {
    dayNumber: 7,
    dateIso: '2026-12-25',
    dateLabel: 'Fri, Dec 25',
    shortDate: 'Dec 25',
    conceptTitle: 'Data Skew & Salting',
    domainTag: 'AdTech (Light Pass)',
    phaseNote: 'Holiday light pass',
    slots: [
      { slotType: 'de-concept', questionId: 'concepts-059', quickNote: 'Two-phase local combine + global reduce' },
      { slotType: 'sql-1', questionId: 'sql-203', quickNote: 'Campaign impressions & clicks sum warm-up' },
      { slotType: 'sql-2', questionId: 'sql-141', quickNote: 'Two-stage salted SQL aggregation rollup' },
      { slotType: 'python', questionId: 'python-065', quickNote: 'Flag hot partition keys >5% before shuffle' },
      { slotType: 'dsa', questionId: 'leetneet-005', quickNote: 'Bucket/heap Top-K heavy hitter frequencies' },
      { slotType: 'pyspark', questionId: 'pyspark-001', quickNote: 'Dynamic salting & broadcast skew mitigation' },
      { slotType: 'modeling', questionId: 'modeling-005', quickNote: 'Impressions, clicks & attribution bridge model' },
      { slotType: 'sysdesign', questionId: 'sysdesign-003', quickNote: '1M QPS click attribution & bot filtering' },
      { slotType: 'wildcard', questionId: 'pyspark-020', quickNote: 'Spark UI Diagnostics: DAG/Stage reading, shuffle spill, OOM fixes' },
    ],
  },
  {
    dayNumber: 8,
    dateIso: '2026-12-26',
    dateLabel: 'Sat, Dec 26',
    shortDate: 'Dec 26',
    conceptTitle: 'Partitioning, Pruning & Compaction',
    domainTag: 'Observability / IoT',
    phaseNote: 'Core Shutdown Sprint',
    slots: [
      { slotType: 'de-concept', questionId: 'concepts-026', quickNote: 'Small files bin-packing & target file sizes' },
      { slotType: 'sql-1', questionId: 'sql-016', quickNote: 'Rewrite non-sargable DATE() filter for pruning' },
      { slotType: 'sql-2', questionId: 'sql-042', quickNote: 'LOCF fill-forward across sparse timestamps' },
      { slotType: 'python', questionId: 'python-009', quickNote: 'Bin-pack small Parquet files into 128MB batches' },
      { slotType: 'dsa', questionId: 'dsa-007', quickNote: 'O(N) contiguous partition ID sequence length' },
      { slotType: 'pyspark', questionId: 'pyspark-007', quickNote: 'Coalesce, repartition & maxRecordsPerFile' },
      { slotType: 'modeling', questionId: 'modeling-026', quickNote: 'IoT 15-min rollup star schema to daily mart' },
      { slotType: 'sysdesign', questionId: 'sysdesign-010', quickNote: 'IoT car telemetry handling offline reconnect bursts' },
      { slotType: 'wildcard', questionId: 'snowflake-010', quickNote: 'Snowflake Security, Governance & FinOps (RBAC, PII masking, policies)' },
    ],
  },
  {
    dayNumber: 9,
    dateIso: '2026-12-27',
    dateLabel: 'Sun, Dec 27',
    shortDate: 'Dec 27',
    conceptTitle: 'Backfills, Dependencies & Orchestration',
    domainTag: 'Supply Chain',
    phaseNote: 'Core Shutdown Sprint',
    slots: [
      { slotType: 'de-concept', questionId: 'concepts-054', quickNote: 'DLQ replay & poison-pill quarantine strategy' },
      { slotType: 'sql-1', questionId: 'sql-205', quickNote: 'Count completed rides per driver warm-up' },
      { slotType: 'sql-2', questionId: 'sql-058', quickNote: 'Detect missing sequential order batch gaps' },
      { slotType: 'python', questionId: 'python-068', quickNote: 'Quota-bounded priority-queue backfill scheduler' },
      { slotType: 'dsa', questionId: 'dsa-070', quickNote: 'Topological DAG sort for dbt model dependencies' },
      { slotType: 'pyspark', questionId: 'pyspark-016', quickNote: 'Dynamic Partition Pruning (DPP) over Parquet' },
      { slotType: 'modeling', questionId: 'modeling-009', quickNote: 'Semi-additive supply chain inventory snapshot' },
      { slotType: 'sysdesign', questionId: 'sysdesign-019', quickNote: 'Self-healing 90-day GCS/Kafka replay architecture' },
      { slotType: 'wildcard', questionId: 'cloud-025', quickNote: 'CI/CD & Production Engineering: Airflow DAGs, GitHub Actions, Terraform IaC' },
    ],
  },
  {
    dayNumber: 10,
    dateIso: '2026-12-28',
    dateLabel: 'Mon, Dec 28',
    shortDate: 'Dec 28',
    conceptTitle: 'Unstructured Data & AI/RAG Pipelines',
    domainTag: 'Product Reviews',
    phaseNote: 'Core Shutdown Sprint',
    slots: [
      { slotType: 'de-concept', questionId: 'concepts-039', quickNote: 'Int8 scalar, binary & PQ vector quantization' },
      { slotType: 'sql-1', questionId: 'sql-030', quickNote: 'Grounded pass rate across chunk token buckets' },
      { slotType: 'sql-2', questionId: 'sql-008', quickNote: 'Reciprocal Rank Fusion (RRF) hybrid scoring' },
      { slotType: 'python', questionId: 'python-017', quickNote: 'Heading-aware Markdown chunking with overlap' },
      { slotType: 'dsa', questionId: 'leetneet-004', quickNote: 'Canonical signature grouping (Group Anagrams)' },
      { slotType: 'pyspark', questionId: 'pyspark-006', quickNote: 'Vectorized Pandas Arrow UDF (applyInPandas)' },
      { slotType: 'modeling', questionId: 'modeling-027', quickNote: 'LLM token usage, RAG citations & eval star schema' },
      { slotType: 'sysdesign', questionId: 'genai-001', quickNote: 'Multi-tenant hybrid RAG platform on GCP' },
      { slotType: 'wildcard', questionId: 'genai-002', quickNote: 'AI/LLM Agent Workflows: chunking, embeddings, hybrid retrieval & stories' },
    ],
  },
  {
    dayNumber: 11,
    dateIso: '2026-12-29',
    dateLabel: 'Tue, Dec 29',
    shortDate: 'Dec 29',
    conceptTitle: 'Connected Project Arcs & Spark Internals (Part 1)',
    domainTag: 'End-to-End SQL → Python → Modeling → Spark',
    phaseNote: 'Arc Deep-Dive · Mobility & Shuffle Join Internals',
    slots: [
      { slotType: 'de-concept', questionId: 'concepts-015', quickNote: 'Sort-Merge vs Grace Hash vs Broadcast Join cost' },
      { slotType: 'sql-1', questionId: 'sql-103', quickNote: 'Sargable timestamp window filter warm-up' },
      { slotType: 'sql-2', questionId: 'sql-053', quickNote: 'Star join ordering to prevent row explosion' },
      { slotType: 'python', questionId: 'python-001', quickNote: 'Memory-safe lazy JSONL generator pipeline' },
      { slotType: 'dsa', questionId: 'dsa-002', quickNote: 'Min-heap merge K sorted streaming partitions' },
      { slotType: 'pyspark', questionId: 'pyspark-010', quickNote: 'Shuffle partitions & AQE coalesce for 5TB fact' },
      { slotType: 'modeling', questionId: 'modeling-003', quickNote: 'Rideshare dispatch fact & dimension star schema' },
      { slotType: 'sysdesign', questionId: 'cloud-001', quickNote: 'Petabyte GCP Lakehouse (Pub/Sub + Dataflow + BQ)' },
      { slotType: 'wildcard', questionId: 'pyspark-008', quickNote: 'Diagnose broadcast timeout & driver OOM plan' },
    ],
  },
  {
    dayNumber: 12,
    dateIso: '2026-12-30',
    dateLabel: 'Wed, Dec 30',
    shortDate: 'Dec 30',
    conceptTitle: 'Connected Project Arcs & Spark Internals (Part 2)',
    domainTag: 'End-to-End SQL → Python → Modeling → Spark',
    phaseNote: 'Arc Deep-Dive · Commerce & Spill/AQE Internals',
    slots: [
      { slotType: 'de-concept', questionId: 'concepts-022', quickNote: 'Push-based vs pull-based Spark shuffle (Celeborn)' },
      { slotType: 'sql-1', questionId: 'sql-104', quickNote: 'Single-pass conditional order counts warm-up' },
      { slotType: 'sql-2', questionId: 'sql-011', quickNote: 'Exact SQL median without PERCENTILE_CONT' },
      { slotType: 'python', questionId: 'python-005', quickNote: 'Flatten nested JSON payloads into typed columns' },
      { slotType: 'dsa', questionId: 'dsa-055', quickNote: 'Dual-heap streaming median invariant' },
      { slotType: 'pyspark', questionId: 'pyspark-079', quickNote: 'Analyze memory vs disk spill in SortMergeJoin' },
      { slotType: 'modeling', questionId: 'modeling-001', quickNote: 'Multi-currency orders & refunds star schema' },
      { slotType: 'sysdesign', questionId: 'cloud-007', quickNote: 'Storage Write API streaming clickstream lake' },
      { slotType: 'wildcard', questionId: 'pyspark-099', quickNote: 'Salted join vs AQE skew join >50% hot keys' },
    ],
  },
  {
    dayNumber: 13,
    dateIso: '2026-12-31',
    dateLabel: 'Thu, Dec 31',
    shortDate: 'Dec 31',
    conceptTitle: '2 × 45-Min Timed Mocks & STAR Stories',
    domainTag: 'Full-Dress Simulation',
    phaseNote: 'No hints · Mistake Vault review',
    slots: [
      { slotType: 'de-concept', questionId: 'concepts-004', quickNote: 'Snapshot vs Serializable isolation & write skew' },
      { slotType: 'sql-1', questionId: 'sql-105', quickNote: 'Deterministic ROW_NUMBER dedup warm-up' },
      { slotType: 'sql-2', questionId: 'sql-012', quickNote: 'Day-0/7/30 cohort retention matrix single pass' },
      { slotType: 'python', questionId: 'python-006', quickNote: 'Debug silent data loss & leak in ETL script' },
      { slotType: 'dsa', questionId: 'dsa-001', quickNote: 'Thread-safe sliding window ingestion rate limiter' },
      { slotType: 'pyspark', questionId: 'pyspark-004', quickNote: 'Eliminate explode + collect_list OOM pressure' },
      { slotType: 'modeling', questionId: 'modeling-014', quickNote: 'Late-arriving dimensions & inferred members' },
      { slotType: 'sysdesign', questionId: 'sysdesign-005', quickNote: 'Kappa vs Lambda risk scoring architecture', actionType: 'mock-45' },
      { slotType: 'wildcard', questionId: 'behavioral-002', quickNote: 'Production SEV incident STAR/CARL walkthrough', actionType: 'carl-stories' },
    ],
  },
  {
    dayNumber: 14,
    dateIso: '2027-01-01',
    dateLabel: 'Fri, Jan 1',
    shortDate: 'Jan 1',
    conceptTitle: 'Mistake Vault Sweep & Jan Maintenance Plan',
    domainTag: 'Retention & Readiness Lock',
    phaseNote: 'Weakest-concept review & cadence lock',
    slots: [
      { slotType: 'de-concept', questionId: 'concepts-050', quickNote: 'Predicate pushdown failures & implicit casts' },
      { slotType: 'sql-1', questionId: 'sql-102', quickNote: 'NULL-safe NOT EXISTS anti-join warm-up' },
      { slotType: 'sql-2', questionId: 'sql-010', quickNote: 'Detect overlapping SCD2 validity intervals' },
      { slotType: 'python', questionId: 'python-020', quickNote: 'Financial ledger reconciliation within tolerance' },
      { slotType: 'dsa', questionId: 'leetneet-012', quickNote: 'Single-pass min-price sliding profit scan' },
      { slotType: 'pyspark', questionId: 'pyspark-102', quickNote: 'Clean Spark projection & column rename warm-up' },
      { slotType: 'modeling', questionId: 'modeling-008', quickNote: 'Periodic snapshot vs reservation transaction fact' },
      { slotType: 'sysdesign', questionId: 'cloud-008', quickNote: 'BigQuery Editions FinOps & slot reservation design', actionType: 'mistake-vault' },
      { slotType: 'wildcard', questionId: 'behavioral-001', quickNote: 'Navigating stakeholder ambiguity CARL reflection', actionType: 'carl-stories' },
    ],
  },
];

export const SHUTDOWN_SPRINT_DAYS: ShutdownSprintDaySpec[] = DAY_SEEDS.map((day) => ({
  dayNumber: day.dayNumber,
  dateIso: day.dateIso,
  dateLabel: day.dateLabel,
  shortDate: day.shortDate,
  conceptTitle: day.conceptTitle,
  domainTag: day.domainTag,
  phaseNote: day.phaseNote,
  items: day.slots.map((slot, idx) => ({
    id: `sprint-d${String(day.dayNumber).padStart(2, '0')}-${idx + 1}`,
    dayNumber: day.dayNumber,
    slotIndex: idx + 1,
    slotType: slot.slotType,
    slotLabel: SLOT_LABELS[slot.slotType],
    questionId: slot.questionId,
    quickNote: slot.quickNote,
    actionType: slot.actionType,
  })),
}));

export const ALL_SHUTDOWN_SPRINT_ITEMS: ShutdownSprintItemSpec[] = SHUTDOWN_SPRINT_DAYS.flatMap(
  (d) => d.items
);

export function getShutdownSprintDay(dayNumber: number): ShutdownSprintDaySpec {
  return (
    SHUTDOWN_SPRINT_DAYS.find((d) => d.dayNumber === dayNumber) || SHUTDOWN_SPRINT_DAYS[0]
  );
}

export function getShutdownSprintDayByDate(dateIso: string): ShutdownSprintDaySpec | null {
  return SHUTDOWN_SPRINT_DAYS.find((d) => d.dateIso === dateIso) || null;
}

export function findSprintItemsByQuestionId(questionId: string): ShutdownSprintItemSpec[] {
  return ALL_SHUTDOWN_SPRINT_ITEMS.filter((item) => item.questionId === questionId);
}

export function resolveStageIdForSlot(slotType: ShutdownSprintSlotType): SprintChainStageId {
  if (slotType === 'sql-1' || slotType === 'sql-2') return 'sql';
  return slotType;
}
