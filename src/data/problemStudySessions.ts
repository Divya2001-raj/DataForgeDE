import { Question } from '../types/platform';
import { cleanTextForSpeech } from '../utils/speechVoice';
import { getConceptGuide } from './concepts';
import { DATASETS } from './datasets';
import { DSA_PATTERN_GUIDES } from './dsaPatterns';
import { getProblemStudyGuide } from './problemStudyGuides';
import {
  resolveFiveDimensions,
  SelfContainedStudyGuide,
} from './studyGuideGlossary';

export type StudySpeechSectionId =
  | 'terms'
  | 'overview'
  | 'phrasings'
  | 'trace'
  | 'traps'
  | 'recap';

export interface SpotTheBugComparison {
  trapTitle: string;
  buggySnippet: string;
  whyItFails: string;
  cleanFix: string;
  fixedSnippet: string;
  codeLanguage: string;
}

export interface StudySessionRecap {
  oneLiner: string;
  keyBullets: [string, string, string];
  coreInvariant: string;
}

export interface StudySessionSpeechSection {
  id: StudySpeechSectionId;
  label: string;
  speechText: string;
}

export interface StudyDefinitionMcq {
  id: string;
  term: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
  wrongExplanations: [string, string, string, string];
}

export interface QuestionStudySession {
  id: string;
  questionId: string;
  badgeLabel: string;
  title: string;
  subtitle: string;
  alsoKnownAs?: string[];
  guide: SelfContainedStudyGuide;
  definitionMcqs: StudyDefinitionMcq[];
  whatItAsks: {
    plainEnglishGoal: string;
    inputsAndSchema: string;
    expectedOutput: string;
  };
  alternativePhrasings: string[];
  spotTheBug: SpotTheBugComparison;
  recap60s: StudySessionRecap;
  followUpTwist: {
    question: string;
    staffAnswer: string;
    tradeOffs: string;
  };
  speechSections: StudySessionSpeechSection[];
  fullSpeechText: string;
}

function normalizeForSpokenStudy(raw: string): string {
  const preCleaned = raw
    .replace(/<=/g, ' less than or equal to ')
    .replace(/>=/g, ' greater than or equal to ')
    .replace(/<>/g, ' not equal to ')
    .replace(/!=/g, ' not equal to ')
    .replace(/->/g, ' leads to ')
    .replace(/\bO\(N log N\)/gi, 'O of N log N')
    .replace(/\bO\(N\^2\)/gi, 'O of N squared')
    .replace(/\bO\(N\)/gi, 'O of N')
    .replace(/\bO\(1\)/gi, 'constant O of 1')
    .replace(/\bSCD2\b/g, 'Slowly Changing Dimension Type 2')
    .replace(/\bDLQ\b/g, 'Dead Letter Queue')
    .replace(/\bBQ\b/g, 'BigQuery')
    .replace(/\bSTAR\+L\b/g, 'STAR plus Learnings')
    .replace(/&/g, ' and ');
  return cleanTextForSpeech(preCleaned);
}

function buildWhatItAsks(question: Question, guide: SelfContainedStudyGuide) {
  const dataset =
    question.customDataset || (question.datasetId ? DATASETS[question.datasetId] : undefined);

  if (question.trackId === 'behavioral') {
    return {
      plainEnglishGoal: `The interviewer wants a real engineering story showing how you handled "${question.title}" with clear personal ownership ("I", not just "we"), pragmatic trade-offs, and measurable impact.`,
      inputsAndSchema: `Context scope: ${question.concept} (${question.tags.join(', ')}). Anchor your response in a concrete project scale (e.g., TB volume, SLA targets, or cross-team dependencies).`,
      expectedOutput:
        'A crisp 2–3 minute STAR+L / CARL narrative covering Situation, your exact Action, quantified Business/SLA Result, and one honest blameless Reflection.',
    };
  }

  if (question.workspaceType === 'conceptual') {
    return {
      plainEnglishGoal: `Explain the internal mechanics and production trade-offs behind "${question.title}" clearly enough that an interviewer trusts you to debug or architect it under load.`,
      inputsAndSchema: `Core domain: ${question.concept}. Focus topics: ${question.tags.join(', ')}.`,
      expectedOutput:
        'Structured breakdown: (1) how the storage/compute mechanism works internally, (2) failure modes & edge cases, (3) concrete alternative comparison & cost/latency impact.',
    };
  }

  if (question.workspaceType === 'architecture') {
    return {
      plainEnglishGoal: `Design a reliable, production-grade pipeline for "${question.title}"—covering ingress, stateful/batch processing, storage layout, failure recovery, and cost control.`,
      inputsAndSchema: `${question.architectureSpec?.scenario || guide.bigPicture.whyItMatters} Constraints: ${(question.architectureSpec?.scaleConstraints || []).slice(0, 2).join('; ') || 'High-throughput bursts with strict SLA freshness.'}`,
      expectedOutput:
        'Connected end-to-end architecture diagram + explicit trade-off defense (idempotency, Dead-Letter Queue, partition/clustering layout, and SLA alerting).',
    };
  }

  if (question.workspaceType === 'modeling') {
    const starterNames = (question.modelingSpec?.starterTables || []).map((t) => t.name).join(', ');
    return {
      plainEnglishGoal: `Design a warehouse schema for "${question.title}" that guarantees zero double-counting, accurate historical point-in-time attribution, and fast BI slicing.`,
      inputsAndSchema: `${question.modelingSpec?.businessContext || guide.bigPicture.whyItMatters}${starterNames ? ` Starter tables: ${starterNames}.` : ''}`,
      expectedOutput:
        'Normalized Star/Bridge Schema with explicit atomic Fact grain, Surrogate Keys (SK), SCD Type 2 effective dates, and date-partition/cluster keys.',
    };
  }

  if (question.language === 'sql' || dataset) {
    const firstEx = question.examples?.[0];
    const outCols = firstEx?.outputTable?.columns.join(', ');
    return {
      plainEnglishGoal: `Write a clean SQL query for "${question.title}". ${question.prompt}`,
      inputsAndSchema: dataset
        ? `Runnable SQLite schema "${dataset.name}" containing table(s): ${dataset.tablePreviewNames.join(', ')}. Inspect exact column names in the Schema tab before joining.`
        : `Relational input tables supporting ${question.concept}.`,
      expectedOutput: outCols
        ? `Deterministic result rows returning columns (${outCols}) while safely handling NULLs, duplicates, ties, and zero-division.`
        : `Deterministic query output answering the metric cleanly with safe NULL handling, duplicate prevention, and predictable ORDER BY.`,
    };
  }

  if (question.language === 'pyspark') {
    return {
      plainEnglishGoal: `Implement or optimize distributed Spark logic for "${question.title}" so executors stay memory-safe, skew-free, and avoid unnecessary shuffles.`,
      inputsAndSchema: `Distributed Spark DataFrame/stream inputs around ${question.concept} (${question.tags.join(', ')}). Constraints: ${(question.constraints || []).slice(0, 2).join(' ') || 'Multi-TB skewed keys with bounded executor RAM.'}`,
      expectedOutput:
        'Deterministic PySpark transformation (or fixed script) avoiding OOM, disk spill, and driver bottlenecks while keeping data quality intact.',
    };
  }

  const pattern = question.dsaPattern ? DSA_PATTERN_GUIDES[question.dsaPattern] : undefined;
  const ex = question.examples?.[0];
  return {
    plainEnglishGoal: `Implement a clean Python solution for "${question.title}". ${question.prompt}`,
    inputsAndSchema: ex?.inputText
      ? `Typical input shape: ${ex.inputText}. Constraints: ${(question.constraints || []).slice(0, 2).join('; ') || 'Handle large inputs within linear/log-linear bounds.'}`
      : `Python function/pipeline input around ${question.concept}.`,
    expectedOutput: ex?.outputText
      ? `Expected return format: ${ex.outputText}${pattern ? ` (target ${pattern.complexityTemplate.time} time, ${pattern.complexityTemplate.space} space).` : '.'}`
      : `Deterministic, type-safe return value passing standard, empty, and edge-case tests.`,
  };
}

function buildAlternativePhrasings(question: Question): string[] {
  if (question.alternatePromptWordings && question.alternatePromptWordings.length >= 2) {
    return question.alternatePromptWordings;
  }
  const t = question.title;
  const lower = t.toLowerCase();

  if (question.trackId === 'behavioral') {
    return [
      `"Walk me through a high-stakes example where you had to handle: ${t}."`,
      `"Tell me about a time a client or partner pushed in the opposite direction on ${question.tags[0] || 'your design'}—what concrete evidence did you bring?"`,
      `"Looking back at that project, what single technical or communication guardrail did you institutionalize afterward?"`,
    ];
  }

  if (question.workspaceType === 'architecture') {
    return [
      `"Our current pipeline for ${question.tags[0] || question.concept} is dropping late events and blowing SLA costs—redesign it end to end."`,
      `"Suppose traffic bursts 5x during peak hours for ${t}. Walk through every component from ingress to serving and where backpressure or DLQs kick in."`,
      `"How would you migrate a legacy batch job solving '${t}' onto managed cloud infrastructure with zero downtime?"`,
    ];
  }

  if (question.workspaceType === 'modeling') {
    return [
      `"Design the Fact, Dimension, and Bridge tables so finance and product get identical numbers for '${t}'."`,
      `"What goes wrong if an analyst joins on is_current = 1 or forgets the atomic grain when reporting '${t}'?"`,
      `"How would you evolve this schema for 500M daily rows and late-arriving dimension changes up to 72 hours later?"`,
    ];
  }

  if (question.workspaceType === 'conceptual') {
    return [
      `"Under the hood, what storage or execution bottleneck makes '${t}' critical at petabyte scale?"`,
      `"When would you intentionally pick the alternative approach for '${t}', and what production failure mode forces that switch?"`,
      `"A teammate claims our cluster is slow—how do telemetry and query plan metrics reveal whether '${question.tags[0] || question.concept}' is the root cause?"`,
    ];
  }

  if (question.language === 'sql' || question.datasetId) {
    if (lower.includes('session')) {
      return [
        `"Group consecutive user events into numbered sessions whenever the gap between events exceeds the inactivity threshold."`,
        `"Assign a monotonic session_id per user partitioning by time gaps without using procedural loops or cursors."`,
        `"Calculate session start, session end, and event count per visit when mobile retries can emit duplicate timestamps."`,
      ];
    }
    if (lower.includes('streak') || lower.includes('consecutive') || lower.includes('island')) {
      return [
        `"Find all contiguous date ranges (start_date, end_date, streak_length) where a status stayed continuously active or failing."`,
        `"Collapse consecutive rows sharing the same condition into single summary intervals using Gaps-and-Islands windowing."`,
        `"Identify entities whose consecutive streak length meets or exceeds K without missing calendar gaps."`,
      ];
    }
    if (lower.includes('scd') || lower.includes('point-in-time') || lower.includes('tier')) {
      return [
        `"Attribute each historical transaction to the exact dimension attribute active at the timestamp of the event."`,
        `"Audit historical fact spend across dimension validity intervals without leaking current-state updates backward into past months."`,
        `"Detect overlapping validity ranges or misattributed metrics caused by naive is_current = 1 joins."`,
      ];
    }
    if (lower.includes('unnest') || lower.includes('array') || lower.includes('json')) {
      return [
        `"Flatten repeated nested line items/tags into normalized analytical rows while keeping parent records with empty arrays intact."`,
        `"Verify zero header-to-line revenue drift when unnesting nested STRUCT arrays in cloud warehouse SQL."`,
        `"Compute tag/SKU-level breakdowns from repeated arrays without double-counting parent order totals."`,
      ];
    }
    return [
      `"Given the production schema for ${question.tags[0] || question.concept}, write an accurate SQL report solving: ${t}."`,
      `"How would you rewrite '${t}' so it handles NULL keys, duplicate source retries, and zero denominators cleanly in one scan?"`,
      `"Suppose this table grows to 5B rows in BigQuery or Snowflake—what SQL and partition-pruning changes keep costs low?"`,
    ];
  }

  if (question.language === 'pyspark') {
    return [
      `"A Spark stage solving '${t}' keeps spilling 80GB to disk on 1 straggler task out of 200—fix the PySpark code."`,
      `"Rewrite this Spark DataFrame logic to eliminate Python UDF serialization overhead and wide shuffles."`,
      `"Production telemetry shows executor OOMs during '${t}'; show the skew-safe, AQE-friendly Spark fix."`,
    ];
  }

  if (question.dsaPattern) {
    const pg = DSA_PATTERN_GUIDES[question.dsaPattern];
    return [
      `"Optimize a naive brute-force scan for '${t}' down to ${pg.complexityTemplate.time} time using ${pg.shortLabel}."`,
      `"Real DE context: apply the core invariant of '${t}' in a memory-bounded pipeline handling duplicate/empty batches."`,
      `"Walk through how you guard boundary indices and worst-case inputs when coding '${t}' live on a whiteboard."`,
    ];
  }

  return [
    `"Build a memory-bounded, crash-safe Python function implementing '${t}' over streaming batches."`,
    `"Debug why a naive script for '${t}' drops malformed records or OOMs on a 10GB input file."`,
    `"Write deterministic, unit-testable Python code for '${t}' handling empty batches, duplicates, and type anomalies."`,
  ];
}

function buildSpotTheBug(question: Question): SpotTheBugComparison {
  const blob = `${question.title} ${question.prompt} ${question.solutionCode || ''} ${question.tags.join(' ')}`.toLowerCase();

  if (question.buggyCode && question.solutionCode) {
    return {
      trapTitle: 'Buggy Draft vs. Clean Production Fix',
      buggySnippet: question.buggyCode.trim(),
      whyItFails:
        'Naive drafts frequently materialize giant lists in RAM, drop edge items via off-by-one bounds, swallow parsing exceptions silently, or skip deduplication keys.',
      cleanFix:
        'Process records deterministically with explicit boundary checks, O(1)/bounded state, and sorted/validated output.',
      fixedSnippet: question.solutionCode.trim(),
      codeLanguage: question.language || 'python',
    };
  }

  if (question.language === 'sql' || question.datasetId) {
    if (blob.includes('not exists') || blob.includes('not in') || blob.includes('anti-join')) {
      return {
        trapTitle: 'Silent Zero-Row Bug with NOT IN + Nullable Subquery',
        buggySnippet: `-- TRAP: If ANY row in sub_table has a NULL id, NOT IN returns 0 rows!\nSELECT id FROM main_table\nWHERE id NOT IN (SELECT fk_id FROM sub_table);`,
        whyItFails:
          'SQL three-valued logic evaluates `x != NULL` as UNKNOWN. One NULL inside `NOT IN (...)` makes the entire WHERE predicate evaluate to UNKNOWN for every row.',
        cleanFix:
          'Always use `NOT EXISTS` (or `LEFT JOIN ... WHERE right.fk_id IS NULL`) for NULL-safe anti-joins.',
        fixedSnippet: `SELECT m.id\nFROM main_table m\nWHERE NOT EXISTS (\n  SELECT 1 FROM sub_table s WHERE s.fk_id = m.id\n);`,
        codeLanguage: 'sql',
      };
    }

    if (blob.includes('left join') || blob.includes('zero-revenue') || blob.includes('zero-impression') || blob.includes('cancelled')) {
      return {
        trapTitle: 'Filtering the Right Table in WHERE Quietly Breaks LEFT JOIN',
        buggySnippet: `-- TRAP: Filtering t.status in WHERE deletes unmatched NULL rows!\nSELECT z.zone_name, COUNT(t.trip_id)\nFROM zones z LEFT JOIN trips t ON z.h3_index = t.h3_index\nWHERE t.status = 'COMPLETED' GROUP BY 1;`,
        whyItFails:
          'SQL runs `WHERE` AFTER the `LEFT JOIN`. Unmatched left rows have `t.status IS NULL`, so `t.status = "COMPLETED"` discards them and turns your query into an INNER JOIN.',
        cleanFix:
          'Move optional right-table predicates into the `ON` clause (or pre-filter the right table inside a CTE) and wrap counts/sums with `COALESCE(..., 0)`.',
        fixedSnippet: `SELECT z.zone_name, COUNT(t.trip_id) AS completed_trips\nFROM zones z\nLEFT JOIN trips t\n  ON z.h3_index = t.h3_index AND t.status = 'COMPLETED'\nGROUP BY 1;`,
        codeLanguage: 'sql',
      };
    }

    if (blob.includes('last_value')) {
      return {
        trapTitle: 'LAST_VALUE() Default Frame Only Looks Up to CURRENT ROW',
        buggySnippet: `-- TRAP: Default frame is RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW!\nSELECT user_id,\n  LAST_VALUE(channel) OVER (PARTITION BY user_id ORDER BY event_ts) AS last_ch\nFROM events;`,
        whyItFails:
          'Without an explicit frame, `LAST_VALUE` stops at the current row, merely echoing each row’s own value instead of the partition’s final touch.',
        cleanFix:
          'Always specify `ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING` when calling `LAST_VALUE()`.',
        fixedSnippet: `SELECT user_id,\n  LAST_VALUE(channel) OVER (\n    PARTITION BY user_id ORDER BY event_ts\n    ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING\n  ) AS last_ch\nFROM events;`,
        codeLanguage: 'sql',
      };
    }

    if (blob.includes('scd') || blob.includes('effective_from') || blob.includes('point-in-time')) {
      return {
        trapTitle: 'Filtering is_current = 1 Overwrites Historical Attribution',
        buggySnippet: `-- TRAP: Attributes February Gold orders to March Platinum tier!\nSELECT c.tier, SUM(o.amount)\nFROM orders o JOIN customers c ON o.customer_id = c.customer_id\nWHERE c.is_current = 1 GROUP BY 1;`,
        whyItFails:
          'Joining only on `is_current = 1` erases past dimension history and changes historical revenue totals every time a customer upgrades.',
        cleanFix:
          'Join on `o.order_ts >= c.effective_from AND o.order_ts <= c.effective_to` (or resolve the historical `customer_sk` during ETL).',
        fixedSnippet: `SELECT c.tier, SUM(o.amount)\nFROM orders o\nJOIN customers c\n  ON o.customer_id = c.customer_id\n AND o.order_ts >= c.effective_from\n AND o.order_ts <= c.effective_to\nWHERE o.status = 'COMPLETED' GROUP BY 1;`,
        codeLanguage: 'sql',
      };
    }

    if (blob.includes('sargable') || blob.includes('pruning') || blob.includes('clustering') || blob.includes('micro-partition')) {
      return {
        trapTitle: 'Wrapping Partition/Cluster Column in DATE() Disables Pruning',
        buggySnippet: `-- TRAP: Forces a full-table scan across every micro-partition!\nSELECT * FROM fact_events\nWHERE DATE(event_ts) = '2026-11-01';`,
        whyItFails:
          'Applying a function (`DATE()`, `SUBSTR()`, `DATE_TRUNC()`) to the stored column hides raw min/max zone-map metadata from the query optimizer.',
        cleanFix:
          'Project only required columns and rewrite predicates as half-open raw range bounds (`>=` and `<`).',
        fixedSnippet: `SELECT event_id, tenant_id, latency_ms\nFROM fact_events\nWHERE event_ts >= '2026-11-01 00:00:00'\n  AND event_ts <  '2026-11-02 00:00:00';`,
        codeLanguage: 'sql',
      };
    }

    if (blob.includes('unnest') || blob.includes('json_each') || blob.includes('array')) {
      return {
        trapTitle: 'CROSS JOIN UNNEST() Silently Drops Parent Rows With Empty Arrays',
        buggySnippet: `-- TRAP: Orders with empty tags [] vanish completely!\nSELECT o.order_id, tag\nFROM orders_nested o CROSS JOIN UNNEST(o.tags) AS tag;`,
        whyItFails:
          'An inner/cross unnest produces 0 rows when an array is empty (`[]`) or `NULL`, skewing downstream order counts and null audits.',
        cleanFix:
          'Use `LEFT JOIN UNNEST(tags)` (BigQuery) or `LEFT JOIN json_each(...) ON 1=1` (SQLite) and pre-aggregate before joining other 1:N tables.',
        fixedSnippet: `SELECT o.order_id, COALESCE(t.value, 'untagged') AS tag_name\nFROM bq_orders_nested o\nLEFT JOIN json_each(o.tags_json) t ON 1 = 1;`,
        codeLanguage: 'sql',
      };
    }

    return {
      trapTitle: 'Integer Truncation, Zero Division & Unsorted Tie-Breakers',
      buggySnippet: `-- TRAP: Integer division returns 0, zero denom crashes, ties fluctuate!\nSELECT id, SUM(clicks) / COUNT(imps) AS ctr,\n  ROW_NUMBER() OVER (PARTITION BY id ORDER BY ts) AS rn\nFROM events GROUP BY id;`,
      whyItFails:
        'Without `100.0 *` and `NULLIF(..., 0)`, ratios fail or truncate to 0; without a unique tie-breaker in `ORDER BY`, `ROW_NUMBER()` is non-deterministic across distributed runs.',
      cleanFix:
        'Force float math (`100.0 * ...`), guard denominators with `NULLIF(denom, 0)`, and add a secondary tie-breaker key (`ORDER BY ts, event_id`).',
      fixedSnippet: question.solutionCode?.trim() ||
        `SELECT id,\n  ROUND(100.0 * SUM(clicks) / NULLIF(COUNT(imps), 0), 2) AS ctr_pct\nFROM events GROUP BY id;`,
      codeLanguage: 'sql',
    };
  }

  if (question.trackId === 'behavioral') {
    return {
      trapTitle: 'Vague "We Built It" Story vs. Clear Personal Ownership ("I")',
      buggySnippet: `WEAK ANSWER:\n"Our team noticed the Flume pipeline was slow, so we migrated it to BigQuery and everything got much faster."`,
      whyItFails:
        'Interviewers cannot hire the team—they must calibrate YOUR technical judgment, stakeholder trade-offs, and personal execution.',
      cleanFix:
        'Use "I" for your concrete actions, quantify scale & metrics (TB/day, latency %, FinOps $), and end with one honest retrospective learning.',
      fixedSnippet: `HIGH-SIGNAL STAR+L:\n"I audited the 10 TB Flume backlog, convinced the skeptical VP via a 14-day Dataflow shadow-run parity test, cut p99 lag 78%, and learned to lock DLQ retention with InfoSec upfront."`,
      codeLanguage: 'text',
    };
  }

  if (question.workspaceType === 'architecture') {
    return {
      trapTitle: 'Happy-Path Diagram Without Backpressure, DLQ, or Idempotency',
      buggySnippet: `FRAGILE FLOW:\nProducer -> Single Consumer -> Direct INSERT INTO Warehouse\n(One bad JSON row halts the consumer forever; retries create duplicate revenue!)`,
      whyItFails:
        'Production streams face poison-pill payloads, burst traffic, and at-least-once duplicate retries. Direct inserts without DLQs or dedup keys corrupt data SLAs.',
      cleanFix:
        'Decouple via Pub/Sub/Kafka + Schema Registry, side-output bad payloads to a replayable DLQ, watermark late state, and sink via idempotent MERGE.',
      fixedSnippet: `RESILIENT FLOW:\nKafka/PubSub (+Schema Registry) -> Stateful Compute (Watermark + DLQ) -> Idempotent MERGE into Partitioned/Clustered Serving Table`,
      codeLanguage: 'text',
    };
  }

  if (question.workspaceType === 'modeling') {
    return {
      trapTitle: 'Mixed-Grain Fact Table Causing 2x-10x Revenue Fan-Out',
      buggySnippet: `BUGGY MODEL:\nfact_orders (grain = order_id) JOIN fact_order_items (grain = item_id)\n-> Order shipping_fee gets multiplied by the number of items in the cart!`,
      whyItFails:
        'Joining parent-grain metrics to child-grain line items duplicates parent header amounts across every child row.',
      cleanFix:
        'Lock every Fact table to ONE explicit atomic grain, allocate header costs cleanly or separate facts, and resolve SCD2 Surrogate Keys at load time.',
      fixedSnippet: `CLEAN KIMBALL MODEL:\nfact_order_line_items (1 row per SKU per order) + resolved customer_sk -> Integer equijoin, zero fan-out!`,
      codeLanguage: 'text',
    };
  }

  if (question.language === 'pyspark') {
    return {
      trapTitle: 'Skewed Join / Python UDF / Driver .collect() Bottleneck',
      buggySnippet: `# TRAP: Naive join + Python UDF causes 1 straggler task to spill 80GB & OOM!\ndf_joined = huge_fact.join(dim_df, on="merchant_id", how="left")\nresult = df_joined.withColumn("tier", py_udf(F.col("amount"))).collect()`,
      whyItFails:
        'Unbroadcasted or unsalted skewed keys concentrate millions of rows onto 1 executor, while row-by-row Python UDF serialization and `.collect()` overwhelm Driver memory.',
      cleanFix:
        'Broadcast small tables (`F.broadcast`), enable AQE skew handling or 2-stage key salting on huge skewed joins, use built-in Spark SQL expressions, and write results to Parquet/Delta instead of `.collect()`.',
      fixedSnippet:
        question.solutionCode?.trim() ||
        `# CLEAN: Broadcast small dim (or salt skewed keys) + native Spark functions\ndf_joined = huge_fact.join(F.broadcast(dim_df), on="merchant_id", how="left")\nresult = df_joined.withColumn("tier", F.when(F.col("amount") > 1000, "VIP").otherwise("STD"))`,
      codeLanguage: 'python',
    };
  }

  return {
    trapTitle: 'Naive Full-Memory / Quadratic Scan Fails at Production Scale',
    buggySnippet: `# TRAP: O(N^2) lookup or unbounded in-memory materialization\nseen = []\nfor x in stream:\n    if x not in seen:\n        seen.append(x)`,
    whyItFails:
      'Linear scans inside loops degrade to O(N^2) timeouts above 50k items, while caching unbounded raw streams crashes executors with OOM.',
    cleanFix:
      'Use O(1) hash sets/deques, streaming generators (`yield`), or bounded min-heaps/salted partitions as required by constraints.',
    fixedSnippet: question.solutionCode?.trim() || `# Use set/deque/generator for O(N) single-pass reliability`,
    codeLanguage: question.language || 'python',
  };
}

function buildRecap60s(
  question: Question,
  whatItAsks: QuestionStudySession['whatItAsks'],
  guide: SelfContainedStudyGuide,
  spotTheBug: SpotTheBugComparison
): StudySessionRecap {
  const firstStep = guide.stepByStep.steps[0]?.detail || guide.bigPicture.coreMentalModel;
  const secondStep = guide.stepByStep.steps[1]?.detail || guide.workedExample.takeaway;
  const topTrap = guide.edgeCases[0]?.exactRule || spotTheBug.cleanFix;

  return {
    oneLiner: whatItAsks.plainEnglishGoal,
    keyBullets: [
      `Core Pattern: ${firstStep}`,
      `Execution Plan: ${secondStep}`,
      `Guardrail: ${topTrap}`,
    ],
    coreInvariant: guide.bigPicture.coreMentalModel,
  };
}

const DEFINITION_MCQ_BANK: Array<{
  matchKeywords: string[];
  mcq: Omit<StudyDefinitionMcq, 'id'>;
}> = [
  {
    matchKeywords: ['event time', 'event_ts', 'late event', 'watermark', 'allowed lateness'],
    mcq: {
      term: 'Event Time',
      question: 'Which timestamp represents Event Time in a streaming pipeline?',
      options: [
        'When the action originally occurred on the user device or sensor',
        'When Kafka or Pub/Sub appended the message onto the broker',
        'The wall-clock time on the Flink or Spark executor processing the row',
        'When the final warehouse table finished its nightly VACUUM job',
      ],
      correctIndex: 0,
      explanation: 'Event Time is embedded in the payload at the source (`event_ts`) so offline mobile delays still land in their true business hour.',
      wrongExplanations: [
        'Correct: Event Time is the source occurrence timestamp inside the payload.',
        'That describes Ingestion Time (`publish_time` / `LogAppendTime`), not Event Time.',
        'That describes Processing Time on the compute worker.',
        'Table maintenance completion is an operational audit timestamp, not Event Time.',
      ],
    },
  },
  {
    matchKeywords: ['ingestion time', 'ingest_ts', 'publish_time', 'watermark', 'event time'],
    mcq: {
      term: 'Ingestion Time vs. Processing Time',
      question: 'Why do production pipelines stamp Ingestion Time at the broker separately from Processing Time?',
      options: [
        'Broker Ingestion Time stays fixed during downstream replays/backfills, whereas worker Processing Time shifts to the replay clock',
        'Ingestion Time automatically fixes client mobile clock drift into historical timezones',
        'Processing Time can only measure batch CSV jobs and never runs in Kafka or Spark',
        'Ingestion Time replaces the need for Event Time watermarks in session windows',
      ],
      correctIndex: 0,
      explanation: 'Ingestion Time (`publish_time` / `LogAppendTime`) is fixed at platform ingress, while Processing Time reflects current worker wall-clock during execution.',
      wrongExplanations: [
        'Correct: Broker Ingestion Time stays immutable across replays, unlike worker Processing Time.',
        'Ingestion Time reflects broker arrival, not the original client clock.',
        'Processing Time applies to both streaming workers and batch jobs.',
        'Event-time session windows still rely on payload `event_ts` + watermarks.',
      ],
    },
  },
  {
    matchKeywords: ['watermark', 'allowed lateness', 'dataflow', 'flink', 'structured streaming'],
    mcq: {
      term: 'Watermarks & Allowed Lateness',
      question: 'What happens to an out-of-order record arriving AFTER the watermark + allowed lateness window has expired?',
      options: [
        'It is routed to a Side Output / DLQ or batch reconciliation instead of holding window RAM forever',
        'It rewrites the message broker offset backwards and replays all partitions',
        'It automatically converts the pipeline into At-Most-Once delivery',
        'It forces Spark or Dataflow to switch from Event Time to Processing Time',
      ],
      correctIndex: 0,
      explanation: 'Watermarks + allowed lateness bound worker state memory; ultra-late stragglers past expiration go to a Side Output or reconciliation batch.',
      wrongExplanations: [
        'Correct: Side-outputting ultra-late records keeps worker state bounded without silent corruption.',
        'Brokers do not rewind consumer offsets automatically for expired windows.',
        'Watermark eviction bounds state retention, not broker delivery semantics.',
        'Compute engines do not silently swap time semantics at runtime.',
      ],
    },
  },
  {
    matchKeywords: ['data semantics', 'semantics', 'exactly-once', 'at-least-once', 'at-most-once', 'kafka', 'pubsub'],
    mcq: {
      term: 'Data Semantics',
      question: 'How do most analytical lakehouses achieve effective Exactly-Once results over At-Least-Once message delivery?',
      options: [
        'Pairing At-Least-Once consumer retries with deterministic `event_id` deduplication and idempotent `MERGE INTO` sinks',
        'Setting consumer acks to zero so failed packets are dropped rather than retried',
        'Increasing executor count until network retries never occur',
        'Grouping events by Processing Time instead of Event Time',
      ],
      correctIndex: 0,
      explanation: 'At-Least-Once guarantees zero lost messages, and deterministic deduplication + idempotent `MERGE` guarantees duplicates never inflate downstream state.',
      wrongExplanations: [
        'Correct: At-Least-Once + idempotent dedup/MERGE delivers effective Exactly-Once cleanly.',
        'Dropping failed packets is At-Most-Once and loses revenue/audit events.',
        'Network failures and task restarts still happen regardless of cluster size.',
        'Time axes do not eliminate duplicate retry records.',
      ],
    },
  },
  {
    matchKeywords: ['broadcast', 'map-side', 'small table'],
    mcq: {
      term: 'Broadcast Join',
      question: 'When is a PySpark Broadcast Join (`F.broadcast(dim)`) appropriate, and what is its main risk?',
      options: [
        'When the dimension fits easily in executor/driver RAM (<10-100MB); broadcasting a large table triggers OutOfMemoryError',
        'When both fact tables exceed 5TB and you want to force a Sort-Merge shuffle',
        'Only when joining on NULL keys to trigger automatic salting',
        'To replace Parquet projection pruning before reading object storage',
      ],
      correctIndex: 0,
      explanation: 'Broadcast Join replicates the small DataFrame to every executor to avoid shuffling the huge fact table, but OOMs Driver/Executors if misused on large tables.',
      wrongExplanations: [
        'Correct: Broadcast eliminates huge shuffles for small tables, with OOM risk if the table is too large.',
        'Sort-Merge Join is used when both sides are large; Broadcast avoids shuffling the huge table.',
        'Broadcast does not magically salt NULL keys on huge-to-huge joins.',
        'Broadcast optimizes join execution, not storage column pruning.',
      ],
    },
  },
  {
    matchKeywords: ['skew', 'straggler', 'hot key', 'salt', 'salting'],
    mcq: {
      term: 'Key Skew & Salting',
      question: 'Why does adding 200 more shuffle partitions FAIL to fix single-key Data Skew on its own?',
      options: [
        'Hash partitioning sends every row with the same hot key (like NULL or a top merchant) to the exact same 1 partition',
        'Spark refuses to use more than 16 shuffle partitions when joining Parquet files',
        'Increasing shuffle partitions converts every join into a Broadcast Join',
        'Salting works only in Python UDFs and not native Spark SQL expressions',
      ],
      correctIndex: 0,
      explanation: 'All identical key hashes map to one partition; isolating NULLs, enabling AQE skew join, or salting `(key, rand % K)` spreads the hot key across K tasks.',
      wrongExplanations: [
        'Correct: Identical keys hash to the same partition regardless of total partition count.',
        'Spark defaults to 200 shuffle partitions and scales far higher cleanly.',
        'Partition count alone does not force a Broadcast Join.',
        'Salting uses fast native Spark SQL functions (`F.rand()`, `F.explode()`).',
      ],
    },
  },
  {
    matchKeywords: ['pagination', 'cursor', 'keyset', 'offset', 'api'],
    mcq: {
      term: 'Pagination (Offset vs Keyset / Cursor)',
      question: 'Why is Keyset / Cursor pagination preferred over `OFFSET` for large warehouse exports and REST APIs?',
      options: [
        'Keyset seeks in O(log N) after `(last_ts, last_id)` without skipping scanned rows or drifting when new writes arrive',
        'OFFSET always returns rows in reverse chronological order automatically',
        'Cursor pagination requires loading the entire table into browser memory first',
        'Keyset pagination removes the need for a deterministic tie-breaker in ORDER BY',
      ],
      correctIndex: 0,
      explanation: '`OFFSET N` forces the DB to scan and discard N rows and shifts page boundaries on concurrent inserts; Keyset seeks cleanly past the last tuple.',
      wrongExplanations: [
        'Correct: Keyset/cursor seeking stays O(log N) and immune to page drift.',
        'Row order depends strictly on explicit `ORDER BY`, not `OFFSET`.',
        'Keyset streams one bounded page at a time with constant memory.',
        'Keyset strictly requires a unique tie-breaker column like `(created_at, id)` so ties are never skipped.',
      ],
    },
  },
  {
    matchKeywords: ['incremental', 'delta processing', 'insert_overwrite', 'is_incremental', 'cdc'],
    mcq: {
      term: 'Delta Processing Mode',
      question: 'What is the defining advantage of Delta / Incremental Processing Mode over daily Full-Table Refresh?',
      options: [
        'Processes only new/changed partitions since the last checkpoint (`+` safe lookback), slashing slot/compute cost on multi-TB tables',
        'Skips deduplication checks because delta batches never receive retries',
        'Disables partition pruning so every downstream BI query reads live Bronze logs',
        'Automatically eliminates the need for `--full-refresh` during schema backfills',
      ],
      correctIndex: 0,
      explanation: 'Delta mode processes only recent/changed deltas (`is_incremental()` / CDC `MERGE`), saving 80–99% compute while still requiring dedup and occasional backfill.',
      wrongExplanations: [
        'Correct: Delta processing operates on recent/changed slices instead of rebuilding petabytes daily.',
        'Incremental jobs still receive duplicate retries and must deduplicate before merging.',
        'Incremental Silver/Gold models rely heavily on partition pruning and clustering.',
        'Breaking schema/logic changes still need occasional `--full-refresh` or partition rewrites.',
      ],
    },
  },
  {
    matchKeywords: ['scd', 'effective_from', 'effective_to', 'is_current', 'surrogate'],
    mcq: {
      term: 'SCD Type 2',
      question: 'How must historical Fact events join to an SCD Type 2 Dimension table for accurate historical reporting?',
      options: [
        'Match on `entity_id` AND `event_ts BETWEEN effective_from AND effective_to` (or resolved historical `surrogate_key`)',
        'Filter `WHERE is_current = 1` on every historical revenue report',
        'Overwrite old customer tier rows in place whenever the tier upgrades',
        'Group solely by `customer_id` using `MAX(tier)` inside SELECT',
      ],
      correctIndex: 0,
      explanation: 'Point-in-time interval containment (`effective_from .. effective_to`) or ETL-resolved Surrogate Keys attribute past orders to the tier active when the order happened.',
      wrongExplanations: [
        'Correct: Range containment / resolved `_sk` preserves accurate historical attribution.',
        'Filtering `is_current = 1` retroactively moves past revenue into the user’s newest tier.',
        'Overwriting in place is SCD Type 1 and destroys historical auditability.',
        '`MAX(tier)` picks alphabetically highest tier instead of historical truth.',
      ],
    },
  },
  {
    matchKeywords: ['left join', 'outer join', 'cancelled', 'zero-impression', 'preserve'],
    mcq: {
      term: 'LEFT JOIN Filter Placement',
      question: 'What happens if you filter a right-table column (`WHERE right_tbl.status = "COMPLETED"`) after a `LEFT JOIN`?',
      options: [
        'Unmatched NULL rows from the right table fail the WHERE check and vanish, turning LEFT JOIN into INNER JOIN',
        'SQL automatically moves the predicate into the ON clause to keep zero-count left rows',
        'Rows with NULL right keys get duplicated twice in the output',
        'The query throws a syntax error unless QUALIFY is used',
      ],
      correctIndex: 0,
      explanation: 'Because `WHERE` executes after `LEFT JOIN`, checking columns on the optional right table drops all unmatched rows (`NULL = "COMPLETED"` is UNKNOWN).',
      wrongExplanations: [
        'Correct: Always place right-table filters in the `ON` clause or a pre-filtered CTE.',
        'SQL optimizers never rewrite outer-join semantics for a `WHERE` filter on the nullable side.',
        'Filtering in `WHERE` removes rows rather than duplicating them.',
        'The syntax is completely valid—that is why it creates a silent logic bug!',
      ],
    },
  },
  {
    matchKeywords: ['not exists', 'not in', 'anti-join'],
    mcq: {
      term: 'NOT EXISTS vs. NOT IN',
      question: 'Why does `WHERE id NOT IN (SELECT fk_id FROM sub)` silently return 0 rows when `sub` contains one NULL?',
      options: [
        'Under SQL three-valued logic, `id != NULL` evaluates to UNKNOWN, making the whole `AND`-chained NOT IN predicate non-TRUE',
        'NOT IN only supports integer primary keys and rejects NULL strings',
        'SQL automatically rewrites NOT IN into a CROSS JOIN when NULLs exist',
        'Subqueries inside NOT IN cannot read indexed columns',
      ],
      correctIndex: 0,
      explanation: '`NOT IN (1, 2, NULL)` expands to `id != 1 AND id != 2 AND id != NULL`, which is never TRUE; `NOT EXISTS` handles NULLs safely.',
      wrongExplanations: [
        'Correct: SQL three-valued NULL comparison poisons every row inside `NOT IN`.',
        'Data types are not the issue—SQL NULL comparison semantics cause it.',
        'It does not rewrite to CROSS JOIN; three-valued logic evaluates UNKNOWN.',
        'Subquery index usage does not change the logical result.',
      ],
    },
  },
  {
    matchKeywords: ['rows between', 'range between', 'last_value', 'rolling', 'moving', 'window'],
    mcq: {
      term: 'ROWS BETWEEN vs. RANGE BETWEEN',
      question: 'Why does `LAST_VALUE(col) OVER (PARTITION BY id ORDER BY ts)` return the current row’s value unless you add a frame?',
      options: [
        'Default window frame with ORDER BY is `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`, hiding future rows',
        'LAST_VALUE always sorts partitions in descending order implicitly',
        'ORDER BY inside OVER() restricts LAST_VALUE to the first 1 physical row',
        'SQL engines disable LAST_VALUE whenever PARTITION BY has more than 1 group',
      ],
      correctIndex: 0,
      explanation: 'Adding `ORDER BY` inside `OVER(...)` stops the default frame at `CURRENT ROW`; append `ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING`.',
      wrongExplanations: [
        'Correct: Explicit `UNBOUNDED FOLLOWING` is required for LAST_VALUE to see the partition end.',
        'Default sort direction is ASC and does not cause this behavior.',
        'It includes everything up to CURRENT ROW (including duplicates via RANGE), not strictly row 1.',
        'Partition count has nothing to do with window frame bounds.',
      ],
    },
  },
  {
    matchKeywords: ['row_number', 'dense_rank', 'rank(', 'dedup', 'top-n', 'qualify'],
    mcq: {
      term: 'ROW_NUMBER() vs. RANK() vs. DENSE_RANK()',
      question: 'For scores `[100, 100, 90]`, what ranks does `DENSE_RANK()` produce vs `RANK()`?',
      options: [
        'DENSE_RANK gives `1, 1, 2` (no gaps); RANK gives `1, 1, 3` (skips 2)',
        'DENSE_RANK gives `1, 2, 3`; RANK gives `1, 1, 2`',
        'DENSE_RANK gives `1, 1, 3`; RANK gives `1, 2, 3`',
        'Both produce `1, 2, 3` unless QUALIFY is specified',
      ],
      correctIndex: 0,
      explanation: '`DENSE_RANK()` preserves consecutive integers after ties (`1, 1, 2` — ideal for Top-3 distinct salaries); `RANK()` skips tied slots (`1, 1, 3`).',
      wrongExplanations: [
        'Correct: DENSE_RANK never leaves rank-number gaps after ties.',
        '`1, 2, 3` describes `ROW_NUMBER()`, not `DENSE_RANK()`.',
        'That swaps `RANK()` and `ROW_NUMBER()`.',
        '`QUALIFY` filters window outputs without altering rank calculations.',
      ],
    },
  },
  {
    matchKeywords: ['grain', 'fan-out', 'fact', 'bridge', 'kimball'],
    mcq: {
      term: 'Atomic Grain & Join Fan-Out',
      question: 'What causes silent 2x-10x revenue inflation when joining a parent orders table to child line items?',
      options: [
        'Mixed table grain multiplying order-level amounts across each line-item child row (Join Fan-Out)',
        'Using BIGINT Surrogate Keys instead of UUID Natural Keys',
        'Partitioning the Fact table by `DATE(order_ts)`',
        'Wrapping `SUM(amount)` inside `ROUND(..., 2)`',
      ],
      correctIndex: 0,
      explanation: 'Locking every Fact table to one atomic grain (or pre-aggregating 1:N children in a CTE before joining) prevents Join Fan-Out.',
      wrongExplanations: [
        'Correct: Fan-out repeats parent measures across every child match.',
        'Integer Surrogate Keys speed joins and do not alter row cardinality.',
        'Date partitioning improves pruning without altering join multiplicity.',
        'Rounding display decimals has zero effect on join cardinality.',
      ],
    },
  },
  {
    matchKeywords: ['parquet', 'columnar', 'micro-partition', 'clustering', 'sargable', 'pruning', 'bigquery'],
    mcq: {
      term: 'Columnar Pruning & Sargable Predicates',
      question: 'Why does `WHERE DATE(event_ts) = "2026-11-01"` disable partition/micro-partition pruning?',
      options: [
        'Wrapping the stored column in a function prevents the optimizer from matching raw min/max zone-map statistics',
        'Parquet Row Groups never store min/max stats for DATE/TIMESTAMP columns',
        'Equality `=` predicates cannot prune in Snowflake or BigQuery',
        'Sargable pruning only works when `SELECT *` is included',
      ],
      correctIndex: 0,
      explanation: 'Write raw range bounds (`event_ts >= "2026-11-01 00:00:00" AND event_ts < "2026-11-02 00:00:00"`) so engines skip irrelevant blocks cleanly.',
      wrongExplanations: [
        'Correct: Keep filter columns unwrapped in raw range comparisons (`>=` and `<`).',
        'Parquet, Capacitor, and Micro-Partitions store min/max stats specifically for timestamps and primitives.',
        'Raw equality on clustered/partitioned columns prunes effectively.',
        '`SELECT *` defeats column projection pruning!',
      ],
    },
  },
  {
    matchKeywords: ['zero-copy', 'shallow clone', 'clone'],
    mcq: {
      term: 'Zero-Copy Cloning',
      question: 'How does Zero-Copy Cloning create a dev copy of a 5TB table in seconds without duplicating storage immediately?',
      options: [
        'Duplicates only metadata pointers to existing immutable Parquet/micro-partitions, copying blocks only when mutated',
        'Compresses all 5TB rows into driver RAM before streaming to a new GCS bucket',
        'Disables ACID isolation so dev queries read unverified uncommitted buffers directly',
        'Converts all SCD Type 2 tables into ephemeral CSV temporary tables',
      ],
      correctIndex: 0,
      explanation: 'Zero-Copy / Shallow Clones reference the source’s immutable files via metadata pointers and only allocate new physical blocks on copy-on-write edits.',
      wrongExplanations: [
        'Correct: Metadata-only pointers make clones instant and zero-extra-storage until data diverges.',
        'Zero-Copy Cloning avoids copying physical storage bytes entirely at creation time.',
        'Clones preserve full ACID snapshot isolation independent of production writes.',
        'Table format remains native columnar storage with full schema and constraints.',
      ],
    },
  },
  {
    matchKeywords: ['time travel', 'time-travel', 'version as of', 'vacuum'],
    mcq: {
      term: 'Time Travel & VACUUM Retention',
      question: 'Why is running `VACUUM ... RETAIN 0 HOURS` on a live production Delta/Iceberg table dangerous?',
      options: [
        'Deletes unreferenced old Parquet snapshots immediately, breaking Time Travel queries and active concurrent readers',
        'Turns all columnar Parquet files into uncompressed JSON lines',
        'Drops the partition key from the Unity Catalog metastore permanently',
        'Forces Spark to disable Adaptive Query Execution on every cluster',
      ],
      correctIndex: 0,
      explanation: 'Active readers and Time Travel depend on retained immutable Parquet files; keep `VACUUM` retention safely above longest job & rollback windows.',
      wrongExplanations: [
        'Correct: Purging historical snapshot files early breaks concurrent readers and rollback recovery.',
        '`VACUUM` deletes obsolete old files rather than converting file formats.',
        '`VACUUM` does not alter schema DDL or catalog partition columns.',
        'Storage retention settings do not toggle AQE configs.',
      ],
    },
  },
  {
    matchKeywords: ['cdc', 'change data capture', 'debezium', 'binlog', 'wal'],
    mcq: {
      term: 'Change Data Capture (CDC)',
      question: 'Why does log-based CDC (reading WAL/binlog via Debezium) outperform periodic `SELECT *` polling on OLTP databases?',
      options: [
        'Captures every INSERT/UPDATE/DELETE in order with near-zero query load on primary OLTP tables',
        'Eliminates the need to deduplicate retried messages before `MERGE INTO`',
        'Automatically removes primary keys so duplicate updates simply append infinitely',
        'Bypasses target warehouse partitioning and clustering requirements',
      ],
      correctIndex: 0,
      explanation: 'Log-based CDC tails the DB write-ahead log asynchronously, capturing hard deletes without hammering production OLTP indexes.',
      wrongExplanations: [
        'Correct: WAL/binlog streaming avoids heavy OLTP polling queries and never misses deletes.',
        'At-least-once broker/CDC restarts still require primary-key + LSN deduplication before `MERGE`.',
        'CDC relies strictly on stable primary keys and ordered LSNs to reconcile updates/deletes.',
        'Analytical sinks still rely on target partitioning and clustering for fast queries.',
      ],
    },
  },
  {
    matchKeywords: ['idempoten', 'dedup', 'backfill', 're-run'],
    mcq: {
      term: 'Idempotency & Deterministic Deduplication',
      question: 'What guarantees an ETL task remains idempotent across Airflow retries or duplicate webhook replays?',
      options: [
        'Deduplicating staged records deterministically on unique key + tie-breaker before `MERGE INTO` or atomic partition overwrite',
        'Replacing `MERGE INTO` with raw `INSERT INTO` so retries finish faster',
        'Removing primary key ordering inside `ROW_NUMBER()` so ties round-robin randomly',
        'Increasing worker timeout without changing sink write semantics',
      ],
      correctIndex: 0,
      explanation: 'Deterministic deduplication + `MERGE INTO` (or atomic partition replacement) ensures 1 run and 10 runs yield the exact same table state.',
      wrongExplanations: [
        'Correct: Re-running yields zero duplicate records or drifted sums.',
        'Raw `INSERT INTO` duplicates rows every single time a retry executes.',
        'Omitting deterministic tie-breakers causes flickering rows across retries.',
        'Timeouts do not prevent duplicate mutations from partial-failure retries.',
      ],
    },
  },
  {
    matchKeywords: ['backpressure', 'dead-letter', 'dlq', 'poison pill', 'maxoffsetspertrigger'],
    mcq: {
      term: 'Backpressure & Dead-Letter Queue (DLQ)',
      question: 'How should a streaming consumer handle a single corrupt JSON payload ("poison pill") under heavy load?',
      options: [
        'Isolate failed records with error metadata into a replayable DLQ and bound ingress prefetch (`maxOffsetsPerTrigger`) for backpressure',
        'Acknowledge and drop malformed rows silently with zero logs or metrics',
        'Throw an unhandled exception so the consumer restarts and retries the same corrupt message forever',
        'Load the entire topic into Driver memory to clean rows in Python manually',
      ],
      correctIndex: 0,
      explanation: 'Routing corrupt payloads to a monitored DLQ preserves healthy pipeline throughput, while backpressure stops traffic spikes from OOMing consumers.',
      wrongExplanations: [
        'Correct: DLQ quarantine + bounded ingress keeps SLAs healthy without losing forensic payloads.',
        'Silent drops hide upstream schema regressions and lose auditability.',
        'Infinite crash-loops stall an entire Kafka/PubSub partition indefinitely.',
        'Pulling topics to Driver memory triggers immediate OutOfMemory crashes.',
      ],
    },
  },
  {
    matchKeywords: ['partitioning', 'partitioned', 'partition pruning', 'table-partitioning'],
    mcq: {
      term: 'Table Partitioning & Pruning',
      question: 'Why does partitioning a multi-TB table directly by `user_id` (100M distinct keys) hurt lakehouse performance?',
      options: [
        'Creates millions of tiny metadata directories/files whose open/LIST overhead destroys query planning speed',
        'Forces BigQuery and Snowflake to ignore `WHERE user_id = ...` filters completely',
        'Prevents Parquet files from storing column-level min/max statistics',
        'Automatically disables Schema Evolution on string columns',
      ],
      correctIndex: 0,
      explanation: 'Partition on low/medium-cardinality time slices (`DATE(event_ts)`) and cluster/Liquid-Cluster on high-cardinality filter keys like `user_id`.',
      wrongExplanations: [
        'Correct: Over-partitioning explodes tiny files; use clustering/Z-Order for high-cardinality keys.',
        'The bottleneck is tiny-file & metadata explosion, not filter syntax ignorance.',
        'Parquet files still store footer stats, though tiny files hold very few rows each.',
        'Schema evolution is unrelated to partition cardinality.',
      ],
    },
  },
  {
    matchKeywords: ['compaction', 'compact', 'small file', 'small-file', 'bin-packing', 'optimize'],
    mcq: {
      term: 'Small-File Compaction (OPTIMIZE)',
      question: 'Why do high-frequency streaming writes to Iceberg/Delta require periodic asynchronous `OPTIMIZE` compaction?',
      options: [
        'Bin-packs thousands of tiny KB files into ~256MB–1GB Parquet files so planning & S3/GCS open-file latency plummet',
        'Deletes every partition older than 24 hours automatically without checking Time Travel',
        'Rewrites SQL queries into MapReduce jobs to eliminate columnar compression',
        'Bypasses transaction log commits for faster dirty reads',
      ],
      correctIndex: 0,
      explanation: 'Separating fast small micro-batch commits from async background bin-packing achieves both low ingest latency and fast analytical reads.',
      wrongExplanations: [
        'Correct: Compaction merges tiny files into optimal Parquet sizes while preserving ACID commits.',
        'Purging expired snapshots is `VACUUM`, not `OPTIMIZE` compaction.',
        'Compaction preserves columnar Parquet layout and improves compression & pruning.',
        'Compaction commits atomically via `_delta_log` / Iceberg metadata snapshots.',
      ],
    },
  },
  {
    matchKeywords: ['hash', 'two sum', 'sliding window', 'two pointers', 'binary search', 'heap', 'topological', 'tree', 'dp', 'trie'],
    mcq: {
      term: 'Algorithmic Complexity & Invariant',
      question: 'Why do streaming pipelines & coding rounds replace O(N^2) nested checks with Hash Maps / Sliding Windows / Heaps?',
      options: [
        'Maintains O(1) lookup or O(log K) order statistics so throughput scales cleanly as N hits millions',
        'Converts recursive Python DFS calls into SQL window functions automatically',
        'Eliminates the need to handle empty `[]` or single-element boundary inputs',
        'Forces all Python lists to copy into nested arrays on every loop iteration',
      ],
      correctIndex: 0,
      explanation: 'Hash sets (`dict`/`set`), sliding windows (`deque`), and heaps (`heapq`) cut per-element work from O(N) down to O(1) or O(log K).',
      wrongExplanations: [
        'Correct: Linear/log-linear invariants prevent quadratic blowups on large datasets.',
        'Data structures optimize Python/compute loops rather than rewriting them to SQL.',
        'You must always verify empty, 1-element, and duplicate edge cases explicitly.',
        'The goal is eliminating nested O(N^2) copies and scans.',
      ],
    },
  },
];

function buildDefinitionMcqs(
  question: Question,
  guide: SelfContainedStudyGuide
): StudyDefinitionMcq[] {
  const results: StudyDefinitionMcq[] = [];
  const usedTerms = new Set<string>();
  const combinedBlob = [
    question.title,
    question.concept,
    question.tags.join(' '),
    question.prompt,
    guide.glossaryTerms.map((g) => `${g.term} ${g.category}`).join(' '),
  ]
    .join(' ')
    .toLowerCase();

  for (let i = 0; i < DEFINITION_MCQ_BANK.length && results.length < 3; i++) {
    const entry = DEFINITION_MCQ_BANK[i];
    if (entry.matchKeywords.some((kw) => combinedBlob.includes(kw))) {
      const key = entry.mcq.term.toLowerCase();
      if (!usedTerms.has(key)) {
        usedTerms.add(key);
        results.push({
          ...entry.mcq,
          id: `${question.id}-def-mcq-${results.length + 1}`,
        });
      }
    }
  }

  // Deterministically synthesize definition MCQs from the problem's own glossary terms until 3 items exist
  const terms = guide.glossaryTerms;
  const fallbackDistractors = [
    'Rewrites historical dimension records in place without keeping timestamps or previous state versions',
    'Forces a full-table scan across all partitions with Python UDF serialization on every row',
    'Converts the pipeline into At-Most-Once delivery by dropping unacknowledged retry batches',
    'Skips NULL and tie-breaker checks so query planners pick arbitrary rows across workers',
  ];

  let cursor = 0;
  while (results.length < 3 && cursor < terms.length) {
    const t = terms[cursor];
    cursor += 1;
    const key = t.term.toLowerCase();
    if (usedTerms.has(key)) continue;
    usedTerms.add(key);

    const dims = resolveFiveDimensions(t);
    const otherTerms = terms.filter((x) => x.term !== t.term);
    const d1 =
      otherTerms[0]
        ? resolveFiveDimensions(otherTerms[0]).whatItIs
        : fallbackDistractors[0];
    const d2 =
      otherTerms[1]
        ? resolveFiveDimensions(otherTerms[1]).whatItIs
        : fallbackDistractors[1];
    const d3 = fallbackDistractors[(cursor + question.number) % fallbackDistractors.length];

    const rotate = (question.number + results.length) % 4;
    const baseOptions = [dims.whatItIs, d1, d2, d3];
    const baseWrong = [
      `Correct: ${dims.whyUsed}`,
      `Incorrect — that describes ${otherTerms[0]?.term || 'a different mechanism'}, not ${t.term}.`,
      `Incorrect — that describes ${otherTerms[1]?.term || 'an anti-pattern'}, not ${t.term}.`,
      `Incorrect — ${dims.tradeOff}`,
    ];
    const rotatedOptions: [string, string, string, string] = [
      baseOptions[(0 - rotate + 4) % 4],
      baseOptions[(1 - rotate + 4) % 4],
      baseOptions[(2 - rotate + 4) % 4],
      baseOptions[(3 - rotate + 4) % 4],
    ];
    const rotatedWrong: [string, string, string, string] = [
      baseWrong[(0 - rotate + 4) % 4],
      baseWrong[(1 - rotate + 4) % 4],
      baseWrong[(2 - rotate + 4) % 4],
      baseWrong[(3 - rotate + 4) % 4],
    ];

    results.push({
      id: `${question.id}-def-mcq-${results.length + 1}`,
      term: t.term,
      question: `Which plain-English definition accurately describes "${t.term}"?`,
      options: rotatedOptions,
      correctIndex: rotate as 0 | 1 | 2 | 3,
      explanation: `${dims.whatItIs} (${dims.whyUsed})`,
      wrongExplanations: rotatedWrong,
    });
  }

  return results.slice(0, 4);
}

export function getProblemStudySession(question: Question): QuestionStudySession {
  const guide = getProblemStudyGuide(question);
  const conceptGuide = getConceptGuide(question.concept);
  const definitionMcqs = buildDefinitionMcqs(question, guide);
  const whatItAsks = buildWhatItAsks(question, guide);
  const alternativePhrasings = buildAlternativePhrasings(question);
  const spotTheBug = buildSpotTheBug(question);
  const recap60s = buildRecap60s(question, whatItAsks, guide, spotTheBug);

  const followUp = question.followUps?.[0] || {
    question: `How does your design for "${question.title}" scale under 10x burst volume, skewed keys, or 48-hour late arrivals?`,
    staffAnswer: conceptGuide.mentalModel,
    tradeOffs: 'Balances modest incremental compute/storage overhead against predictable SLAs and zero silent corruption.',
  };

  const alsoKnownAs = question.alternateTitles || [];
  const aliasesSpeech =
    alsoKnownAs.length > 0 ? `Also known as: ${alsoKnownAs.join(', ')}. ` : '';

  const termsSpeech = normalizeForSpokenStudy(
    `Study Session for ${question.title}. Section 1, terms and concepts explained first. ` +
      guide.glossaryTerms
        .slice(0, 12)
        .map((t) => {
          const d = resolveFiveDimensions(t);
          return `${t.term}. What it is: ${d.whatItIs} Why it is used: ${d.whyUsed} What is used: ${d.whatIsUsed} How to use it: ${d.howUsed} Where it is used: ${d.whereUsed}`;
        })
        .join(' ')
  );

  const overviewSpeech = normalizeForSpokenStudy(
    `What this exact question is asking: ${whatItAsks.plainEnglishGoal} ` +
      `Inputs and expected output: ${whatItAsks.inputsAndSchema} ${whatItAsks.expectedOutput}`
  );

  const phrasingsSpeech = normalizeForSpokenStudy(
    `Alternate titles and interview phrasings. ` +
      aliasesSpeech +
      `Interviewers may also reword this question as: ${alternativePhrasings
        .map((p, idx) => `Variation ${idx + 1}: ${p}`)
        .join(' ')}`
  );

  const traceSpeech = normalizeForSpokenStudy(
    `Step-by-step solution plan and worked trace. ` +
      guide.stepByStep.steps.map((s, idx) => `Step ${idx + 1}, ${s.title}: ${s.detail}`).join(' ') +
      ` Walkthrough example: ${guide.workedExample.traceSteps.join(' ')} Takeaway: ${guide.workedExample.takeaway}`
  );

  const trapsSpeech = normalizeForSpokenStudy(
    `Spot the bug and critical edge cases. Common trap: ${spotTheBug.trapTitle}. Why it fails: ${spotTheBug.whyItFails} Clean fix: ${spotTheBug.cleanFix} ` +
      guide.edgeCases
        .slice(0, 3)
        .map((e) => `Watch out for ${e.caseTitle}: ${e.whyItBreaks} Rule: ${e.exactRule}`)
        .join(' ')
  );

  const recapSpeech = normalizeForSpokenStudy(
    `60-second recap and interviewer follow-up twist. ${recap60s.keyBullets.join(' ')} ` +
      `Likely follow-up question: ${followUp.question} Strong staff-level answer: ${followUp.staffAnswer}`
  );

  const speechSections: StudySessionSpeechSection[] = [
    { id: 'terms', label: 'Terms & Concepts (What, Why, How, Where)', speechText: termsSpeech },
    { id: 'overview', label: 'What This Question Is Asking', speechText: overviewSpeech },
    { id: 'phrasings', label: 'Alternate Titles & Phrasings', speechText: phrasingsSpeech },
    { id: 'trace', label: 'Solution Plan & Worked Trace', speechText: traceSpeech },
    { id: 'traps', label: 'Edge Cases & Spot the Bug', speechText: trapsSpeech },
    { id: 'recap', label: '60s Recap & Follow-Up Twist', speechText: recapSpeech },
  ];

  return {
    id: `session-${question.id}`,
    questionId: question.id,
    badgeLabel: guide.badgeLabel,
    title: question.title,
    subtitle: `${question.company} · ${question.difficulty} · ${question.concept}`,
    alsoKnownAs,
    guide,
    definitionMcqs,
    whatItAsks,
    alternativePhrasings,
    spotTheBug,
    recap60s,
    followUpTwist: followUp,
    speechSections,
    fullSpeechText: speechSections.map((s) => s.speechText).join(' '),
  };
}
