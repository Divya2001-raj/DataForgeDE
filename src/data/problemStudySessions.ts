import { Question } from '../types/platform';
import { cleanTextForSpeech } from '../utils/speechVoice';
import { getConceptGuide } from './concepts';
import { DATASETS } from './datasets';
import { DSA_PATTERN_GUIDES } from './dsaPatterns';
import {
  getProblemStudyGuide,
  isAuthenticSolution,
  stripPromptBoilerplate,
} from './problemStudyGuides';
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
  const cleanPrompt = stripPromptBoilerplate(question.prompt);
  const isBespoke = cleanPrompt === question.prompt.trim();

  if (question.trackId === 'behavioral') {
    return {
      plainEnglishGoal: `The interviewer wants a real engineering story showing how you handled "${question.title}" with clear personal ownership ("I", not just "we"), pragmatic trade-offs, and measurable impact.`,
      inputsAndSchema: `Context scope: ${cleanPrompt}. Anchor your response in one real project with concrete scale (TB volume, SLA target, team count, or business stakes).`,
      expectedOutput:
        'A crisp 2–3 minute STAR+L narrative covering Situation, your exact Action ("I"), quantified Result, and one honest blameless Learning.',
    };
  }

  if (question.workspaceType === 'conceptual') {
    return {
      plainEnglishGoal: `Explain how "${question.title}" works internally and which trade-offs matter most at scale.`,
      inputsAndSchema: `Core focus: ${cleanPrompt}`,
      expectedOutput:
        'Clear plain-English breakdown: (1) how the mechanism works under the hood, (2) failure modes & edge cases, (3) concrete alternative trade-offs.',
    };
  }

  if (question.workspaceType === 'architecture') {
    return {
      plainEnglishGoal: `Design a reliable, production-grade pipeline for "${question.title}"—covering ingress, processing, storage layout, failure recovery, and cost control.`,
      inputsAndSchema: `${question.architectureSpec?.scenario || cleanPrompt} Constraints: ${(question.architectureSpec?.scaleConstraints || []).slice(0, 2).join('; ') || 'Burst traffic with strict SLA freshness.'}`,
      expectedOutput:
        'Connected end-to-end architecture diagram + explicit trade-off defense (idempotency, Dead-Letter Queue, partition/clustering layout, and SLA alerting).',
    };
  }

  if (question.workspaceType === 'modeling') {
    const starterNames = (question.modelingSpec?.starterTables || []).map((t) => t.name).join(', ');
    return {
      plainEnglishGoal: `Design a warehouse schema for "${question.title}" that guarantees zero double-counting, accurate historical attribution, and fast BI slicing.`,
      inputsAndSchema: `${question.modelingSpec?.businessContext || cleanPrompt}${starterNames ? ` Starter tables: ${starterNames}.` : ''}`,
      expectedOutput:
        'Normalized Star/Bridge/Vault schema with explicit 1-row atomic grain, Surrogate Keys, history strategy, and partition/cluster keys.',
    };
  }

  if (question.language === 'sql' || dataset) {
    const firstEx = question.examples?.[0];
    const outCols = firstEx?.outputTable?.columns.join(', ');
    return {
      plainEnglishGoal: isBespoke
        ? cleanPrompt
        : `Write a clean SQL query solving "${question.title}" cleanly on edge cases (NULLs, duplicates, ties, zero matches).`,
      inputsAndSchema: dataset
        ? `Runnable SQLite schema "${dataset.name}" containing table(s): ${dataset.tablePreviewNames.join(', ')}. Check exact column names and sample rows in the Schema tab first.`
        : `Relational tables modeled around "${cleanPrompt}".`,
      expectedOutput: outCols && isBespoke
        ? `Deterministic result rows returning columns (${outCols}) while safely handling NULLs, duplicates, ties, and zero-division.`
        : `Deterministic query output answering "${question.title}" cleanly with safe NULL handling, duplicate prevention, and predictable ORDER BY.`,
    };
  }

  if (question.language === 'pyspark') {
    return {
      plainEnglishGoal: `Implement or tune distributed Spark logic for "${question.title}" so executors stay memory-safe, skew-free, and avoid unnecessary shuffles.`,
      inputsAndSchema: `Spark DataFrame/stream problem: ${cleanPrompt}.`,
      expectedOutput:
        'Deterministic, skew-safe PySpark transformation avoiding OOM, disk spill, Python UDF bottlenecks, and tiny-file explosions.',
    };
  }

  const pattern = question.dsaPattern ? DSA_PATTERN_GUIDES[question.dsaPattern] : undefined;
  const ex = question.examples?.[0];
  return {
    plainEnglishGoal: isBespoke
      ? cleanPrompt
      : `Implement a clean, memory-safe Python solution for "${question.title}".`,
    inputsAndSchema: ex?.inputText
      ? `Typical input shape: ${ex.inputText}.`
      : `Python input stream/data structure for: ${cleanPrompt}.`,
    expectedOutput: ex?.outputText
      ? `Expected return format: ${ex.outputText}${pattern ? ` (target ${pattern.complexityTemplate.time} time, ${pattern.complexityTemplate.space} space).` : '.'}`
      : `Deterministic, type-safe return value passing standard, empty, duplicate, and boundary tests.`,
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

function buildSpotTheBug(question: Question, guide: SelfContainedStudyGuide): SpotTheBugComparison {
  const cleanPrompt = stripPromptBoilerplate(question.prompt);
  const hasAuthenticSol = isAuthenticSolution(question);
  const termNames = guide.glossaryTerms.map((g) => g.term).join(' ');
  const blob = [
    question.title,
    cleanPrompt,
    hasAuthenticSol ? question.solutionCode || '' : '',
    termNames,
  ]
    .join(' ')
    .toLowerCase();

  if (question.buggyCode && question.solutionCode && hasAuthenticSol) {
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
    if (/\b(?:not exists|not in|anti-join)\b/.test(blob)) {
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

    if (/\b(?:left join|outer join|zero-revenue|zero-impression|zero completed|including 0)\b/.test(blob)) {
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

    if (/\blast_value\b/.test(blob)) {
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

    if (/\b(?:scd|effective_from|effective_to|point-in-time|is_current|bi-temporal)\b/.test(blob)) {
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

    if (/\b(?:sargable|partition pruning|micro-partition|clustering)\b/.test(blob)) {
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

    if (/\b(?:unnest|json_each|json array|array-of-structs|repeated field)\b/.test(blob)) {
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
      fixedSnippet: (hasAuthenticSol && question.solutionCode?.trim()) ||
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
  requireSql?: boolean;
  excludeTracks?: string[];
  mcq: Omit<StudyDefinitionMcq, 'id'>;
}> = [
  {
    matchKeywords: ['event time', 'event-time', 'event_ts', 'time axes'],
    excludeTracks: ['dsa', 'leetneet', 'behavioral'],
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
    matchKeywords: ['ingestion time', 'ingestion-time', 'ingest_ts', 'ingested_at', 'publish_time', '_partitiontime', 'time axes'],
    excludeTracks: ['dsa', 'leetneet', 'behavioral'],
    mcq: {
      term: 'Ingestion Time',
      question: 'Why do production pipelines stamp Ingestion Time at the broker separately from Event Time and Processing Time?',
      options: [
        'Broker Ingestion Time stays fixed during replays and safely partitions Bronze tables without skipping late offline events',
        'Ingestion Time automatically fixes broken client device clocks back to local timezone',
        'Processing Time can only measure batch CSV jobs and never runs in Kafka or Spark',
        'Ingestion Time replaces the need for Event Time windows in business revenue reports',
      ],
      correctIndex: 0,
      explanation: 'Ingestion Time (`publish_time` / `LogAppendTime`) is fixed at platform ingress so incremental Bronze loads never skip late-arriving data.',
      wrongExplanations: [
        'Correct: Broker Ingestion Time stays immutable across replays and avoids missing late mobile traffic.',
        'Ingestion Time records broker arrival time, not the original user event clock.',
        'Processing Time applies to both streaming workers and batch jobs.',
        'Business KPIs still aggregate by Event Time (`event_ts`).',
      ],
    },
  },
  {
    matchKeywords: ['processing time', 'processing-time', 'processed_at', 'wall-clock', 'wall clock', 'time axes'],
    excludeTracks: ['dsa', 'leetneet', 'behavioral'],
    mcq: {
      term: 'Processing Time',
      question: 'Why is Processing Time (`CURRENT_TIMESTAMP()` on the worker) unsafe for calculating historical business revenue windows?',
      options: [
        'Replaying yesterday’s topic today shifts every worker timestamp to today, making historical backfills non-deterministic',
        'Workers in different availability zones refuse to store timestamps in UTC',
        'Processing Time requires holding an in-memory watermark for every user forever',
        'Streaming SQL engines forbid projecting Processing Time for operational audit columns',
      ],
      correctIndex: 0,
      explanation: 'Processing Time depends on when workers happen to run; always use Event Time (`event_ts`) for business windows and Processing Time only for audit latency telemetry.',
      wrongExplanations: [
        'Correct: Replays shift Processing Time to today, breaking backfill determinism.',
        'Compute workers standardize audit stamps in UTC cleanly.',
        'Processing Time actually needs zero watermarks—that is why it cannot handle late events accurately.',
        '`processed_at` is widely used for operational worker throughput monitoring.',
      ],
    },
  },
  {
    matchKeywords: ['watermark', 'allowed lateness', 'side output', 'late event', 'late arrival'],
    excludeTracks: ['dsa', 'leetneet', 'behavioral'],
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
    matchKeywords: ['data semantics', 'delivery semantics', 'exactly-once', 'at-least-once', 'at-most-once'],
    excludeTracks: ['dsa', 'leetneet', 'behavioral'],
    mcq: {
      term: 'Data Delivery Semantics',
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
    matchKeywords: ['broadcast join', 'broadcast', 'f.broadcast', 'autobroadcastjointhreshold'],
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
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
    matchKeywords: ['key skew', 'data skew', 'straggler', 'hot key', 'salting', 'salt'],
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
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
    matchKeywords: ['multiple actions', 'lazy evaluation', '.persist()', '.cache()'],
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    mcq: {
      term: 'Spark Lazy Evaluation & Caching',
      question: 'What happens in Spark if you call `df.count()` and then `df.write.parquet(...)` on an uncached transformed DataFrame?',
      options: [
        'Spark recomputes the entire upstream DAG (reads + shuffles) twice unless intermediate state is persisted or aggregated in 1 pass',
        'Spark automatically keeps every DataFrame permanently cached in RAM after the first Action',
        'The `.write` call fails unless `.collect()` runs before it',
        'Catalyst converts the second Action into a Zero-Copy Clone automatically',
      ],
      correctIndex: 0,
      explanation: 'Transformations are lazy recipes; each uncached Action re-evaluates the full lineage from source storage.',
      wrongExplanations: [
        'Correct: Every separate Action triggers lineage execution unless explicitly persisted.',
        'Spark does NOT persist DataFrames across Actions unless `.cache()` or `.persist()` is called.',
        'Never call `.collect()` on large DataFrames—it crashes the Driver.',
        'Actions do not create Lakehouse clones automatically.',
      ],
    },
  },
  {
    matchKeywords: ['pagination', 'paginate', 'keyset', 'page_token', 'next_cursor'],
    excludeTracks: ['behavioral'],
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
    matchKeywords: ['delta processing', 'processing mode', 'is_incremental', 'insert_overwrite', 'full refresh'],
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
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
    matchKeywords: ['scd', 'scd type 2', 'effective_from', 'effective_to', 'surrogate key'],
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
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
    matchKeywords: ['left join', 'outer join'],
    requireSql: true,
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
    requireSql: true,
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
    matchKeywords: ['having', 'group by'],
    requireSql: true,
    mcq: {
      term: 'GROUP BY & HAVING',
      question: 'When writing SQL aggregations, what is the key difference between `WHERE` and `HAVING`?',
      options: [
        '`WHERE` filters individual rows BEFORE grouping; `HAVING` filters grouped buckets AFTER `GROUP BY` runs',
        '`HAVING` runs before `JOIN` while `WHERE` runs after `ORDER BY`',
        '`WHERE` can filter on `SUM()` totals without writing a subquery or CTE',
        '`HAVING` removes duplicate columns automatically like `DISTINCT`',
      ],
      correctIndex: 0,
      explanation: 'SQL filters raw rows with `WHERE`, builds buckets with `GROUP BY`, and filters aggregate results (`COUNT(*) > 1`) with `HAVING`.',
      wrongExplanations: [
        'Correct: `WHERE` acts pre-aggregation on rows; `HAVING` acts post-aggregation on groups.',
        'Execution order is `FROM/JOIN -> WHERE -> GROUP BY -> HAVING -> SELECT -> ORDER BY`.',
        '`WHERE` cannot inspect `SUM()` or `COUNT()` directly because groups have not been formed yet.',
        '`HAVING` filters group aggregates, not column projections.',
      ],
    },
  },
  {
    matchKeywords: ['coalesce', 'nullif', 'float division', 'round('],
    requireSql: true,
    mcq: {
      term: 'COALESCE(), NULLIF() & Float Math',
      question: 'Why do production SQL ratio queries combine `100.0 * numerator / NULLIF(denom, 0)` with `COALESCE(..., 0)`?',
      options: [
        '`100.0 *` prevents integer truncation (`1/2 = 0`), `NULLIF(..., 0)` avoids zero-division crashes, and `COALESCE` formats NULLs cleanly as `0`',
        '`NULLIF(denom, 0)` converts `0` into `1` silently so division returns the numerator',
        '`COALESCE` removes duplicate rows across `LEFT JOIN` matches automatically',
        'SQL engines always cast integer `/` integer to floating-point automatically in SQLite',
      ],
      correctIndex: 0,
      explanation: 'Combining float promotion (`100.0 *`), zero-division protection (`NULLIF`), and fallback (`COALESCE`) keeps metrics accurate and crash-proof.',
      wrongExplanations: [
        'Correct: Float promotion + `NULLIF` + `COALESCE` handles precision, zero divisors, and empty joins safely.',
        '`NULLIF(0, 0)` returns `NULL`, NOT `1`—returning `NULL` prevents false division by `1`.',
        '`COALESCE` substitutes `NULL` expressions, rather than deduplicating rows.',
        'SQLite, Postgres, and Redshift perform integer floor division (`1 / 2 = 0`) unless promoted with `1.0 *`.',
      ],
    },
  },
  {
    matchKeywords: ['lag(', 'lead(', 'sessionization', 'previous row'],
    requireSql: true,
    mcq: {
      term: 'LAG() & LEAD() Window Navigation',
      question: 'What happens on the very first row of each user’s partition when calling `LAG(event_ts) OVER (PARTITION BY user_id ORDER BY event_ts)`?',
      options: [
        'It returns `NULL` because there is no prior row inside that user’s partition—so session logic must check `prev_ts IS NULL`',
        'It wraps around and reads the previous user’s last timestamp from the partition above',
        'SQL throws an out-of-bounds runtime error on partitions with fewer than 2 rows',
        'It automatically returns `' + "'1970-01-01'" + '` unless a `HAVING` clause is present',
      ],
      correctIndex: 0,
      explanation: 'The first row of each partition has no prior row so `LAG()` returns `NULL` (or the 3rd default argument if supplied). Always handle `prev_ts IS NULL` as a new session start!',
      wrongExplanations: [
        'Correct: `PARTITION BY` isolates each group and returns `NULL` on row 1.',
        '`PARTITION BY` guarantees boundaries never cross between different users.',
        'Single-row partitions work cleanly and return `NULL` (or optional default).',
        '`LAG()` returns `NULL` unless you explicitly pass a 3rd fallback argument.',
      ],
    },
  },
  {
    matchKeywords: ['rows between', 'range between', 'last_value', 'rolling', 'moving average', 'window frame'],
    requireSql: true,
    mcq: {
      term: 'ROWS BETWEEN & LAST_VALUE()',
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
    matchKeywords: ['dense_rank', 'rank(', 'row_number', 'dense ties'],
    requireSql: true,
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
    matchKeywords: ['atomic grain', 'fan-out', 'bridge table', 'star schema', 'data vault'],
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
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
    matchKeywords: ['partition pruning', 'micro-partition', 'sargable', 'clustering', 'parquet', 'row group'],
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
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
    matchKeywords: ['_delta_log', 'delta lake', 'optimistic concurrency'],
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    mcq: {
      term: 'Delta Lake `_delta_log` & OCC',
      question: 'How does Delta Lake support concurrent writers on S3/GCS without centralized database locks?',
      options: [
        'Optimistic Concurrency Control checks `_delta_log` file conflicts at commit time, allowing disjoint partition writes cleanly',
        'Forces every writer to lock the entire S3 bucket exclusively across all regions',
        'Allows partial Parquet blocks to be overwritten without logging metadata commits',
        'Stores all table data inside JSON `_delta_log` files instead of Parquet',
      ],
      correctIndex: 0,
      explanation: 'Delta’s ordered `_delta_log` checks commit isolation via OCC so disjoint partitions (`replaceWhere`) succeed concurrently while real conflicts retry.',
      wrongExplanations: [
        'Correct: `_delta_log` conditional atomic puts validate file-level isolation optimistically.',
        'Object storage avoids heavy whole-table pessimistic locks via OCC.',
        'Immutability + atomic JSON commit entries ensure readers never see torn writes.',
        '`_delta_log` stores lightweight metadata file pointers; actual table rows stay compressed in Parquet.',
      ],
    },
  },
  {
    matchKeywords: ['zero-copy', 'shallow clone'],
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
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
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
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
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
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
    matchKeywords: ['idempoten', 'dedup', 'backfill'],
    excludeTracks: ['dsa', 'leetneet'],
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
    excludeTracks: ['dsa', 'leetneet'],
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
    matchKeywords: ['table partitioning', 'over-partition', 'hidden partitioning', 'partitioned by'],
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    mcq: {
      term: 'Table Partitioning',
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
    matchKeywords: ['compaction', 'small-file', 'small file', 'bin-packing', 'optimize'],
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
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
    matchKeywords: ['hybrid search', 'rrf', 'reciprocal rank', 'bm25', 'cross-encoder', 'rerank'],
    excludeTracks: ['behavioral'],
    mcq: {
      term: 'Hybrid Search & RRF',
      question: 'In Enterprise RAG with Hybrid Search + RRF, when MUST user document permissions (ACLs) be applied?',
      options: [
        'BEFORE selecting Top-K vector/BM25 candidates, so unauthorized docs never crowd out permitted results or leak snippets',
        'Only after the LLM finishes generating the final paragraph',
        'Inside the RRF constant denominator by raising `k` from `60` to `600`',
        'Never needed because vector embeddings do not retain document text',
      ],
      correctIndex: 0,
      explanation: 'Filtering ACL permissions post-Top-K drops permitted recall and risks prompt leaks; always pre-filter or enforce ACLs before Top-K scoring.',
      wrongExplanations: [
        'Correct: Enforce document ACLs inside retrieval before Top-K truncation.',
        'Filtering post-generation still wastes prompt context slots and leaks retrieved chunks to the model.',
        'The RRF constant `k = 60` smooths rank decay and has nothing to do with user security ACLs.',
        'Chunks stored alongside vectors return raw text directly into LLM prompts.',
      ],
    },
  },
  {
    matchKeywords: ['adk', 'mcp', 'a2a', 'model armor', 'agentic'],
    excludeTracks: ['behavioral'],
    mcq: {
      term: 'Agentic AI (`MCP`, `A2A`, `ADK`, `Model Armor`)',
      question: 'In a Google Cloud Agentic AI architecture, what distinct role does `MCP` play compared to `Model Armor`?',
      options: [
        '`MCP` standardizes how an agent calls tools (like sandboxed SQL); `Model Armor` screens prompts/responses for injection & PII',
        '`MCP` encrypts Parquet files at rest while `Model Armor` schedules Airflow DAGs',
        '`Model Armor` creates HNSW vector indexes while `MCP` replaces BigQuery SQL slots',
        'Both are identical aliases for inter-agent HTTP webhooks',
      ],
      correctIndex: 0,
      explanation: 'MCP connects agents safely to external tools/data; A2A delegates across agents; Model Armor protects against prompt injection and PII leaks.',
      wrongExplanations: [
        'Correct: MCP is the standardized tool protocol, whereas Model Armor acts as the safety/PII firewall.',
        'Cloud KMS handles storage encryption; Composer/Airflow handles DAGs.',
        'AlloyDB/Vertex Vector Search manages HNSW/ScaNN indexes.',
        'Delegation between independent agents is A2A, separate from MCP and Model Armor.',
      ],
    },
  },
  {
    matchKeywords: ['asof', 'point-in-time', 'label leakage', 'training-serving skew', 'feature store'],
    excludeTracks: ['behavioral'],
    mcq: {
      term: 'ASOF Join & Label Leakage',
      question: 'What inequality constraint guarantees zero future Label Leakage when joining historical features to ML training labels?',
      options: [
        'Require `feature_ts <= label_ts` (paired with a staleness lookback cap) inside an `ASOF JOIN` / Feature Store backfill',
        'Join on `is_current = 1` so every training label sees today’s sharpest customer score',
        'Compute training averages offline in Python Pandas using `future_window`',
        'Sort labels descending and take `MAX(feature_value)` across the entire table',
      ],
      correctIndex: 0,
      explanation: 'A valid ML training example may only use features computed AT OR BEFORE prediction/label time (`feature_ts <= label_ts`).',
      wrongExplanations: [
        'Correct: Point-in-time `feature_ts <= label_ts` blocks future leakage cleanly.',
        'Using `is_current = 1` leaks future outcomes straight into training features.',
        'Peeking at future labels invalidates offline accuracy metrics completely.',
        '`MAX(feature_value)` ignores temporal ordering and leaks future values.',
      ],
    },
  },
  {
    matchKeywords: ['h3', 's2', 'geospatial', 'st_dwithin', 'st_contains', 'dbscan', 'geotiff', 'pmtiles'],
    excludeTracks: ['behavioral'],
    mcq: {
      term: 'Spatial Grid Indexing (`H3` / `S2`)',
      question: 'Why do production geospatial pipelines index GPS coordinates into `H3` or `S2` cell IDs before joining zones?',
      options: [
        'Turns expensive `O(N*M)` polygon geometry math into fast `O(N)` integer equijoins & clustered scans',
        'Converts spherical latitude/longitude coordinates into unweighted 2D flat pixels',
        'Eliminates hot-shard skew in dense downtown zones without needing salting or resolution tuning',
        'Stores satellite video frames natively inside VARCHAR SQL columns',
      ],
      correctIndex: 0,
      explanation: 'Mapping `(lat, lng)` to compact 64-bit `H3`/`S2` cell integers unlocks instant bucket joins and fast spatial pre-filtering before `ST_DWITHIN`.',
      wrongExplanations: [
        'Correct: Integer cell equijoins cut compute massively over raw polygon intersections.',
        'H3/S2 project onto the spherical earth without naive planar distortion.',
        'Busy downtown/airport cells still cause skew unless resolution/salting is tuned.',
        'Raster/video tiles belong in Cloud Storage (COGs) / Object Tables.',
      ],
    },
  },
  {
    matchKeywords: ['generator', 'yield', 'lazy generator'],
    excludeTracks: ['behavioral'],
    mcq: {
      term: 'Python Generators (`yield`)',
      question: 'Why do multi-GB log & JSONL parsers in Python rely on `yield` generators rather than building a list of parsed rows?',
      options: [
        'Processes one record lazily at a time in constant `O(1)` memory instead of loading all 50GB into RAM at once',
        'Automatically distributes Python threads across 200 Spark executors without serialization',
        'Allows indexing arbitrary elements via `gen[-1]` and calling `len(gen)` multiple times',
        'Skips UTF-8 decoding errors without raising or catching exceptions',
      ],
      correctIndex: 0,
      explanation: 'Generators yield one item per loop iteration so even 100GB streams stay within a tiny constant memory budget.',
      wrongExplanations: [
        'Correct: `yield` keeps working memory constant (`O(1)`) regardless of file size.',
        '`yield` stays in a single Python process and does not auto-distribute across Spark.',
        'Generators are single-pass iterators—you cannot call `len()` or random index them.',
        'You still must guard/DLQ malformed lines inside the generator loop explicitly.',
      ],
    },
  },
  {
    matchKeywords: ['hash map', 'hash set', 'contains duplicate', 'two sum', 'anagram', 'consecutive sequence'],
    excludeTracks: ['behavioral'],
    mcq: {
      term: 'Hash Map / Hash Set (`O(1)` Lookup)',
      question: 'What algorithmic speedup does a Hash Map (`dict`) or Hash Set (`set`) deliver in Two Sum / Duplicate / Anagram problems?',
      options: [
        'Drops `O(N^2)` nested list searches to `O(N)` single-pass time using `O(1)` average lookup and `O(N)` space',
        'Eliminates extra `O(N)` memory completely by sorting arrays in `O(1)` space without touching values',
        'Allows mutable Python `list` objects to be used directly as dictionary keys',
        'Guarantees sorted iteration without ever hashing elements',
      ],
      correctIndex: 0,
      explanation: 'Trading `O(N)` memory for `O(1)` hash lookups converts slow nested loops into linear `O(N)` passes.',
      wrongExplanations: [
        'Correct: Average `O(1)` membership/complement lookup makes the scan `O(N)` total.',
        'Hash structures require `O(N)` memory; `O(1)` extra space generally requires Two Pointers on sorted inputs.',
        'Python dictionary keys must be immutable/hashable (e.g., `tuple`, `str`, `int`, never `list`).',
        'Hash buckets do not order keys sorted numerically—use a heap or sort when order is needed.',
      ],
    },
  },
  {
    matchKeywords: ['two pointers', 'sliding window', 'deque', 'valid parentheses', 'stack', 'binary search', 'min-heap', 'topological', 'dynamic programming', 'bfs', 'dfs', 'bst', 'trie', 'backtracking', 'bit manipulation'],
    excludeTracks: ['behavioral'],
    mcq: {
      term: 'Optimal DSA Pattern Selection',
      question: 'Why do interviews test invariants like Sliding Window, Monotonic Stack, Heap, Binary Search, or Topological Sort?',
      options: [
        'Each pattern reuses prior state or ordering so per-step work shrinks from `O(N^2)` brute force to `O(N)` or `O(N log N)`',
        'Rewriting loops as recursive DFS automatically makes every Python program run in `O(1)` space',
        'Every `heapq` priority queue in Python acts as a Max-Heap by default without negation',
        'Sliding Window shrinks `left` even on arrays with arbitrary negative numbers in Subarray Sum = K',
      ],
      correctIndex: 0,
      explanation: 'Choosing the matching structural invariant (two pointers, monotonic window, min-heap, in-degree Kahn’s DAG BFS) eliminates redundant nested rescans.',
      wrongExplanations: [
        'Correct: Reusing sorted order, hash counts, heaps, or DAG indegrees drops quadratic brute force cleanly.',
        'Recursion allocates `O(H)` call-stack frames rather than `O(1)` space.',
        'Python `heapq` is strictly a Min-Heap; negate values (`-x`) when simulating a Max-Heap.',
        'Negative numbers break monotonic window sums—prefix-sum + Hash Map handles negatives cleanly.',
      ],
    },
  },
  {
    matchKeywords: ['star+l', 'personal ownership', 'navigating severe ambiguity', 'stakeholder alignment', 'blameless postmortem'],
    mcq: {
      term: 'STAR+L & Googleyness Rubric',
      question: 'When answering a behavioral or leadership scenario under STAR+L, what is the single strongest signal interviewers score?',
      options: [
        'Clear personal ownership ("I" vs vague "we"), data-backed trade-offs weighed, quantified outcomes, and 1 systemic learning',
        'Claiming the project succeeded with zero disagreements, zero mistakes, and zero ambiguity',
        'Speaking only about hypothetical best practices without naming any real project or metric',
        'Assigning blame cleanly to the downstream client or junior engineer who missed the edge case',
      ],
      correctIndex: 0,
      explanation: 'High-signal behavioral answers own specific decisions ("I"), explain trade-offs objectively, cite before/after numbers, and institutionalize blameless guardrails.',
      wrongExplanations: [
        'Correct: Personal ownership + quantified impact + honest blameless reflection differentiate senior candidates.',
        'Real engineering involves ambiguity and trade-offs; claiming zero friction sounds rehearsed and low-signal.',
        'Hypothetical textbook rules without a concrete project provide no behavioral evidence.',
        'Blaming teammates is an immediate Googleyness red flag—focus on systemic fixes instead.',
      ],
    },
  },
];

function containsMcqKeyword(haystack: string, kw: string): boolean {
  const lowerKw = kw.toLowerCase();
  if (/^[a-z0-9_ .-]+$/.test(lowerKw)) {
    const escaped = lowerKw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?:^|[^a-z0-9_])${escaped}(?:$|[^a-z0-9_])`).test(haystack);
  }
  return haystack.includes(lowerKw);
}

const DOMAIN_DISTRACTOR_POOLS: Record<string, [string, string, string, string]> = {
  sql: [
    'Wraps indexed filter columns inside SQL functions (`WHERE DATE(ts) = ...`), forcing full-table scans',
    'Joins nullable subqueries with `NOT IN (...)` without `IS NULL` guards, silently returning zero rows on NULLs',
    'Uses integer division (`clicks / imps`) and omits `NULLIF(..., 0)` so metrics round to zero or crash',
    'Filters the optional right table inside outer `WHERE` after a `LEFT JOIN`, silently dropping zero-match rows',
  ],
  pyspark: [
    'Collects huge multi-TB distributed partitions to the Driver with `.collect()`, causing instant Driver OOM',
    'Uses row-by-row Python UDFs instead of native `F.*` expressions, breaking Catalyst/Photon vectorization',
    'Increases shuffle partitions to 2,000 without salting hot keys or isolating NULLs, leaving 1 straggler stuck',
    'Triggers multiple uncached Actions (`count()`, `write()`) back-to-back, recomputing the entire DAG repeatedly',
  ],
  dsa: [
    'Re-scans the array linearly inside nested loops (`O(N^2)`), timing out when inputs exceed 50,000 items',
    'Mutates a `list` inside an unordered `dict` key or pops from `list.pop(0)` in `O(N)` instead of using `deque`',
    'Skips empty (`[]`), single-element, and duplicate tie-breaker base cases until runtime crashes occur',
    'Recurses deeply without memoization (`O(2^N)`) or boundary loop checks (`<` vs `<=`)',
  ],
  behavioral: [
    'Relies solely on vague team pronouns ("we decided") with zero concrete metrics or personal actions explained',
    'Answers purely with hypothetical textbook advice without referencing any real production incident or project',
    'Blames external stakeholders or junior engineers rather than establishing blameless systemic guardrails',
    'Builds for months behind closed doors without aligning early on measurable success criteria or trade-offs',
  ],
  modeling: [
    'Joins order header facts directly to child line items without unifying grain, multiplying totals silently',
    'Overwrites historical dimension attributes in place or filters `is_current = 1` on past revenue reports',
    'Stores pre-divided percentages in Fact rows instead of raw additive numerators and denominators',
    'Connects dashboards directly to un-indexed Data Vault Satellites without Point-in-Time (PIT) marts',
  ],
  streaming: [
    'Groups historical business windows using worker wall-clock Processing Time rather than payload Event Time',
    'Appends retried messages blindly via raw `INSERT INTO` without key deduplication or idempotent sinks',
    'Throws unhandled poison-pill exceptions so every malformed JSON crashes consumers in an infinite retry loop',
    'Holds unbounded open window state in executor RAM forever without setting Watermarks or Allowed Lateness',
  ],
  genai: [
    'Applies user ACL permission checks AFTER Top-K retrieval truncation, dropping authorized results or leaking text',
    'Splits documents arbitrarily mid-sentence or mid-table without preserving Markdown headings or section overlap',
    'Lets agentic LLM loops execute arbitrary write-enabled SQL queries without `dryRun` caps or Model Armor',
    'Relies purely on dense vector similarity, missing exact error codes and part numbers caught by BM25 + RRF',
  ],
  ml: [
    'Includes future post-outcome attributes in training features, inflating offline AUC while failing live inference',
    'Computes feature aggregations with offline SQL that differs subtly from live Python inference calculations',
    'Leaves brand-new entities as raw `NULL`s without a hierarchical `User -> Segment -> Global` cold-start fallback',
    'Ignores zero-bin smoothing in `PSI` drift formulas, throwing division/log errors during traffic shifts',
  ],
  geospatial: [
    'Runs naive Euclidean distance directly on raw latitude/longitude degrees, distorting distances near poles',
    'Executes un-indexed `O(N * M)` polygon geometry joins across billions of GPS pings without H3/S2 pre-filtering',
    'Splits spatial tiles cleanly along boundaries without epsilon halo borders, slicing edge clusters in half',
    'Serves millions of separate tiny PNG raster files instead of single-archive PMTiles or Cloud-Optimized GeoTIFFs',
  ],
  general: [
    'Buffers multi-GB unbounded streams fully into Python memory instead of streaming incrementally with constant state',
    'Ignores duplicate retries, type mismatches, and malformed inputs until silent downstream corruption occurs',
    'Hardcodes secrets or raw interpolated user strings inside dynamic templates without parameterized binding',
    'Uses process-randomized `hash()` or naive `OFFSET` paging that drifts between runs and concurrent writes',
  ],
};

function pickDomainDistractorPool(question: Question): [string, string, string, string] {
  if (question.trackId === 'behavioral') return DOMAIN_DISTRACTOR_POOLS.behavioral;
  if (question.trackId === 'leetneet' || question.trackId === 'dsa') return DOMAIN_DISTRACTOR_POOLS.dsa;
  if (question.language === 'pyspark' || question.trackId === 'pyspark') return DOMAIN_DISTRACTOR_POOLS.pyspark;
  if (question.language === 'sql' || question.datasetId) return DOMAIN_DISTRACTOR_POOLS.sql;
  if (question.trackId === 'modeling' || question.workspaceType === 'modeling') return DOMAIN_DISTRACTOR_POOLS.modeling;
  if (question.trackId === 'genai') return DOMAIN_DISTRACTOR_POOLS.genai;
  if (question.trackId === 'mlfeatures') return DOMAIN_DISTRACTOR_POOLS.ml;
  if (question.trackId === 'geospatial') return DOMAIN_DISTRACTOR_POOLS.geospatial;
  if (/\b(?:streaming|kafka|pub\/?sub|watermark|allowed lateness|event time|dlq|cdc|dataflow)\b/i.test(`${question.concept} ${question.title}`)) {
    return DOMAIN_DISTRACTOR_POOLS.streaming;
  }
  return DOMAIN_DISTRACTOR_POOLS.general;
}

function buildDefinitionMcqs(
  question: Question,
  guide: SelfContainedStudyGuide
): StudyDefinitionMcq[] {
  const results: StudyDefinitionMcq[] = [];
  const usedTerms = new Set<string>();
  const cleanPrompt = stripPromptBoilerplate(question.prompt);
  const hasAuthenticSol = isAuthenticSolution(question);
  const isSqlQuestion = question.language === 'sql' || Boolean(question.datasetId);

  const matchBlob = [
    guide.glossaryTerms.map((g) => `${g.term} ${g.category}`).join(' '),
    question.title,
    cleanPrompt,
    hasAuthenticSol ? question.solutionCode || '' : '',
  ]
    .join(' \n ')
    .toLowerCase();

  for (let i = 0; i < DEFINITION_MCQ_BANK.length && results.length < 3; i++) {
    const entry = DEFINITION_MCQ_BANK[i];
    if (entry.excludeTracks?.includes(question.trackId)) continue;
    if (entry.requireSql && !isSqlQuestion) continue;

    if (entry.matchKeywords.some((kw) => containsMcqKeyword(matchBlob, kw))) {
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

  // Synthesize remaining MCQs directly from THIS question's own glossary cards with domain-coherent unique distractors
  const terms = guide.glossaryTerms;
  const domainDistractors = pickDomainDistractorPool(question);

  let cursor = 0;
  const isTermAlreadyTested = (candidate: string): boolean => {
    const low = candidate.toLowerCase();
    if (usedTerms.has(low)) return true;
    const candTokens = low.split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
    if (candTokens.length === 0) return false;
    for (const u of usedTerms) {
      const uTokens = new Set(u.split(/[^a-z0-9]+/).filter((w) => w.length >= 3));
      const overlap = candTokens.filter((w) => uTokens.has(w)).length;
      if (overlap >= Math.min(2, candTokens.length)) return true;
    }
    return false;
  };

  while (results.length < 3 && cursor < terms.length) {
    const t = terms[cursor];
    cursor += 1;
    const key = t.term.toLowerCase();
    if (isTermAlreadyTested(t.term)) continue;
    usedTerms.add(key);

    const dims = resolveFiveDimensions(t);
    const otherTerms = terms.filter(
      (x) => x.term !== t.term && resolveFiveDimensions(x).whatItIs !== dims.whatItIs
    );

    const candidates: Array<{ text: string; reason: string }> = [];
    const seenOpt = new Set<string>([dims.whatItIs.toLowerCase()]);

    for (const ot of otherTerms) {
      const text = resolveFiveDimensions(ot).whatItIs;
      const norm = text.toLowerCase();
      if (!seenOpt.has(norm)) {
        seenOpt.add(norm);
        candidates.push({
          text,
          reason: `Incorrect — that describes ${ot.term}, not ${t.term}.`,
        });
      }
    }
    for (let j = 0; j < domainDistractors.length; j++) {
      const text = domainDistractors[(j + cursor + question.number) % domainDistractors.length];
      const norm = text.toLowerCase();
      if (!seenOpt.has(norm)) {
        seenOpt.add(norm);
        candidates.push({
          text,
          reason: `Incorrect — ${dims.tradeOff}`,
        });
      }
    }

    const d1 = candidates[0] || { text: domainDistractors[0], reason: `Incorrect — ${dims.tradeOff}` };
    const d2 = candidates[1] || { text: domainDistractors[1], reason: `Incorrect — ${dims.tradeOff}` };
    const d3 = candidates[2] || { text: domainDistractors[2], reason: `Incorrect — ${dims.tradeOff}` };

    const rotate = (question.number + results.length) % 4;
    const baseOptions = [dims.whatItIs, d1.text, d2.text, d3.text];
    const baseWrong = [
      `Correct: ${dims.whyUsed}`,
      d1.reason,
      d2.reason,
      d3.reason,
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
      question: `Which plain-English explanation accurately describes "${t.term}"?`,
      options: rotatedOptions,
      correctIndex: rotate as 0 | 1 | 2 | 3,
      explanation: `${dims.whatItIs} (${dims.whyUsed})`,
      wrongExplanations: rotatedWrong,
    });
  }

  // Fallback guarantee: ensure >= 2 MCQs if overlapping tokens skipped secondary cards
  let fbCursor = 0;
  while (results.length < 2 && fbCursor < terms.length) {
    const t = terms[fbCursor];
    fbCursor += 1;
    const key = t.term.toLowerCase();
    if (usedTerms.has(key)) continue;
    usedTerms.add(key);

    const dims = resolveFiveDimensions(t);
    const otherTerms = terms.filter(
      (x) => x.term !== t.term && resolveFiveDimensions(x).whatItIs !== dims.whatItIs
    );
    const candidates: Array<{ text: string; reason: string }> = [];
    const seenOpt = new Set<string>([dims.whatItIs.toLowerCase()]);
    for (const ot of otherTerms) {
      const text = resolveFiveDimensions(ot).whatItIs;
      const norm = text.toLowerCase();
      if (!seenOpt.has(norm)) {
        seenOpt.add(norm);
        candidates.push({ text, reason: `Incorrect — that describes ${ot.term}, not ${t.term}.` });
      }
    }
    for (let j = 0; j < domainDistractors.length; j++) {
      const text = domainDistractors[(j + fbCursor + question.number) % domainDistractors.length];
      const norm = text.toLowerCase();
      if (!seenOpt.has(norm)) {
        seenOpt.add(norm);
        candidates.push({ text, reason: `Incorrect — ${dims.tradeOff}` });
      }
    }
    const d1 = candidates[0] || { text: domainDistractors[0], reason: `Incorrect — ${dims.tradeOff}` };
    const d2 = candidates[1] || { text: domainDistractors[1], reason: `Incorrect — ${dims.tradeOff}` };
    const d3 = candidates[2] || { text: domainDistractors[2], reason: `Incorrect — ${dims.tradeOff}` };
    const rotate = (question.number + results.length) % 4;
    const baseOptions = [dims.whatItIs, d1.text, d2.text, d3.text];
    const baseWrong = [`Correct: ${dims.whyUsed}`, d1.reason, d2.reason, d3.reason];
    results.push({
      id: `${question.id}-def-mcq-${results.length + 1}`,
      term: t.term,
      question: `Which plain-English explanation accurately describes "${t.term}"?`,
      options: [
        baseOptions[(0 - rotate + 4) % 4],
        baseOptions[(1 - rotate + 4) % 4],
        baseOptions[(2 - rotate + 4) % 4],
        baseOptions[(3 - rotate + 4) % 4],
      ],
      correctIndex: rotate as 0 | 1 | 2 | 3,
      explanation: `${dims.whatItIs} (${dims.whyUsed})`,
      wrongExplanations: [
        baseWrong[(0 - rotate + 4) % 4],
        baseWrong[(1 - rotate + 4) % 4],
        baseWrong[(2 - rotate + 4) % 4],
        baseWrong[(3 - rotate + 4) % 4],
      ],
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
  const spotTheBug = buildSpotTheBug(question, guide);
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
