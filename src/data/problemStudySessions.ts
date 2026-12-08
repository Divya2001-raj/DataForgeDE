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
    .replace(/\bCTE\b/g, 'Common Table Expression')
    .replace(/\bRRF\b/g, 'Reciprocal Rank Fusion')
    .replace(/\bACLs?\b/g, 'Access Control Lists')
    .replace(/\bOLTP\b/g, 'live app transaction database')
    .replace(/\bOLAP\b/g, 'analytics warehouse')
    .replace(/\bOOM\b/gi, 'Out of Memory')
    .replace(/\bDAG\b/g, 'pipeline task graph')
    .replace(/\bGCS\b/g, 'Google Cloud Storage')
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
      term: 'Event Time (When It Actually Happened)',
      question: 'In a live data stream, which clock time counts as Event Time?',
      options: [
        'When the action originally happened on the user’s phone or sensor (for example, tapping "Buy" on a plane)',
        'When Kafka or Pub/Sub received the message onto its server queue',
        'The clock on the cloud worker computer while processing the row',
        'When the nightly cleanup (VACUUM) job finished removing old files',
      ],
      correctIndex: 0,
      explanation: 'Event Time is stamped right inside the data when the user acts (`event_ts`), so even a phone that goes offline still credits the sale to the right hour.',
      wrongExplanations: [
        'Correct: Event Time is when the real-world event actually happened.',
        'That is Ingestion Time (when the delivery queue received the message).',
        'That is Processing Time (when the analytics worker read the message).',
        'Cleanup completion is just a maintenance log time, not when the user acted.',
      ],
    },
  },
  {
    matchKeywords: ['ingestion time', 'ingestion-time', 'ingest_ts', 'ingested_at', 'publish_time', '_partitiontime', 'time axes'],
    excludeTracks: ['dsa', 'leetneet', 'behavioral'],
    mcq: {
      term: 'Ingestion Time (Arrival Stamp at the Door)',
      question: 'Why do pipelines stamp Ingestion Time (arrival time at the queue) separately from Event Time?',
      options: [
        'Arrival time never changes when replaying old logs, so daily incremental loads never accidentally skip late offline data',
        'Arrival time automatically converts broken phone clocks into the server’s local timezone',
        'Processing Time only works for spreadsheets and cannot run on streaming pipelines',
        'Arrival time replaces Event Time completely inside monthly revenue dashboards',
      ],
      correctIndex: 0,
      explanation: 'Ingestion Time (`publish_time`) is fixed the moment the message reaches the queue, making incremental loading safe—while Event Time drives business reports.',
      wrongExplanations: [
        'Correct: Fixed arrival stamps keep incremental ingestion safe without skipping delayed phone events.',
        'Ingestion Time simply logs server receipt time; it does not rewrite client timestamps.',
        'Processing Time exists in both streaming workers and batch jobs.',
        'Business reports still group sales by Event Time (`event_ts`) so late sales land on the true sale date.',
      ],
    },
  },
  {
    matchKeywords: ['processing time', 'processing-time', 'processed_at', 'wall-clock', 'wall clock', 'time axes'],
    excludeTracks: ['dsa', 'leetneet', 'behavioral'],
    mcq: {
      term: 'Processing Time (Worker Wall-Clock)',
      question: 'Why is Processing Time (the worker computer’s clock when reading a row) unsafe for historical revenue charts?',
      options: [
        'Re-running yesterday’s data today stamps every row with today’s clock, shifting yesterday’s sales into today',
        'Worker computers in different regions refuse to store timestamps in UTC',
        'Processing Time forces workers to hold every user in memory forever',
        'SQL engines forbid saving Processing Time even for pipeline latency monitoring',
      ],
      correctIndex: 0,
      explanation: 'Processing Time changes whenever a job re-runs; use Event Time (`event_ts`) for business truth and Processing Time only to monitor worker speed.',
      wrongExplanations: [
        'Correct: Replays shift Processing Time to today, breaking repeatable backfills.',
        'Workers standardize timestamps in UTC without issue.',
        'Processing Time actually keeps zero memory waiting for late rows—which is why late rows land in the wrong bucket.',
        'Storing `processed_at` is great for tracking pipeline lag, just not business revenue dates.',
      ],
    },
  },
  {
    matchKeywords: ['watermark', 'allowed lateness', 'side output', 'late event', 'late arrival'],
    excludeTracks: ['dsa', 'leetneet', 'behavioral'],
    mcq: {
      term: 'Watermarks & Allowed Lateness (Cutoff Timer)',
      question: 'What happens to a very late message that arrives AFTER the cutoff timer (Watermark + Allowed Lateness) expires?',
      options: [
        'It is sent to a Side Output / quarantine lane (DLQ) or cleanup job instead of holding worker RAM open forever',
        'It rewinds the message queue backwards and replays every partition',
        'It silently switches the pipeline into dropping random messages',
        'It forces Spark or Dataflow to replace Event Time with Processing Time',
      ],
      correctIndex: 0,
      explanation: 'A Watermark acts like a waiter clearing a table after last call—bounding worker memory while routing ultra-late stragglers to a Side Output so nothing is lost.',
      wrongExplanations: [
        'Correct: Quarantine / side-output keeps memory bounded while saving ultra-late records for catch-up.',
        'Queues do not automatically rewind offsets when a window closes.',
        'Closing windows protects worker memory without switching delivery guarantees.',
        'Engines never silently swap time modes mid-run.',
      ],
    },
  },
  {
    matchKeywords: ['data semantics', 'delivery semantics', 'exactly-once', 'at-least-once', 'at-most-once'],
    excludeTracks: ['dsa', 'leetneet', 'behavioral'],
    mcq: {
      term: 'Delivery Guarantees (At-Least-Once vs. Exactly-Once)',
      question: 'How do warehouses achieve clean "count every sale once" (effective Exactly-Once) results even when networks retry messages?',
      options: [
        'Pair At-Least-Once retries (never drop a message) with duplicate removal on `event_id` and safe `MERGE INTO` upserts',
        'Turn off delivery confirmations so failed messages are dropped instead of retried',
        'Add more servers until network hiccups stop happening completely',
        'Group rows by Processing Time instead of Event Time',
      ],
      correctIndex: 0,
      explanation: 'Think of delivering packages with a tracking number: retry if a doorbell goes unanswered (At-Least-Once), then skip duplicate tracking IDs on arrival (dedup + MERGE).',
      wrongExplanations: [
        'Correct: Retrying + deduplicating on unique IDs guarantees zero missing AND zero doubled rows.',
        'Dropping failed messages ("At-Most-Once") loses real sales and audit logs.',
        'Network blips and machine restarts still happen at any cluster size.',
        'Clock choice alone does not remove duplicate retried messages.',
      ],
    },
  },
  {
    matchKeywords: ['broadcast join', 'broadcast', 'f.broadcast', 'autobroadcastjointhreshold'],
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    mcq: {
      term: 'Broadcast Join (Copy the Small Table)',
      question: 'When should PySpark broadcast a table (`F.broadcast(dim)`), and what breaks if you overuse it?',
      options: [
        'When the lookup table is small enough for worker RAM (<10–100 MB); broadcasting a huge table crashes workers Out-of-Memory (OOM)',
        'When both tables are 5 TB giants and you want to force heavy cross-network shuffling',
        'Only when joining NULL keys so Spark automatically distributes them',
        'To replace reading only needed columns from Parquet files',
      ],
      correctIndex: 0,
      explanation: 'Broadcasting works like handing every chef a pocket copy of a 1-page spice chart instead of shipping giant crates of ingredients across the kitchen—but fails if the "chart" is an encyclopedia.',
      wrongExplanations: [
        'Correct: Broadcast skips shuffling giant fact tables, as long as the lookup table fits comfortably in RAM.',
        'Two huge tables require a distributed Sort-Merge Join, never a full copy to every worker.',
        'Broadcast does not fix skewed NULL keys on large-to-large joins.',
        'Broadcast speeds up joins in RAM, separate from file column reading.',
      ],
    },
  },
  {
    matchKeywords: ['key skew', 'data skew', 'straggler', 'hot key', 'salting', 'salt'],
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    mcq: {
      term: 'Data Skew & Salting (Spreading Heavy Keys)',
      question: 'Why does simply adding 200 more partitions FAIL to fix one overloaded slow worker caused by a hot key (like `NULL` or Amazon)?',
      options: [
        'Because hash grouping sends every identical key (`NULL` or one mega-merchant) to the exact same 1 bucket no matter how many buckets exist',
        'Because Spark caps joins at 16 partitions when reading Parquet files',
        'Because adding partitions turns every join into a Broadcast Join',
        'Because Salting only works inside slow Python loops, not Spark SQL',
      ],
      correctIndex: 0,
      explanation: 'Think of sorting mail by ZIP code: adding 200 new mailbags still dumps every envelope for "00000" into one overflowing bag—unless you split it into `00000-0`, `00000-1`, etc. (Salting).',
      wrongExplanations: [
        'Correct: Identical keys always land on the same partition; isolate NULLs or add a random salt suffix.',
        'Spark defaults to 200 partitions and scales into thousands cleanly.',
        'Partition count alone does not trigger Broadcast Joins.',
        'Salting uses fast native Spark expressions like `F.rand()` and `F.explode()`.',
      ],
    },
  },
  {
    matchKeywords: ['multiple actions', 'lazy evaluation', '.persist()', '.cache()'],
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    mcq: {
      term: 'Spark Lazy Evaluation & Caching',
      question: 'What happens in Spark if you run `df.count()` and then `df.write.parquet(...)` without `.cache()` or `.persist()`?',
      options: [
        'Spark runs the entire upstream recipe (disk reads and shuffles) twice from scratch unless you save the intermediate result',
        'Spark permanently keeps every DataFrame cached in RAM after the first action',
        '`.write` crashes unless you call `.collect()` first',
        'Spark automatically creates a Zero-Copy table clone on disk',
      ],
      correctIndex: 0,
      explanation: 'Transformations (`filter`, `join`) are just a written recipe—nothing runs until an Action (`count`, `write`), and each Action re-cooks from raw ingredients unless cached.',
      wrongExplanations: [
        'Correct: Each uncached Action re-executes the full recipe from source files.',
        'Spark throws away intermediate data unless `.cache()` or `.persist()` is called.',
        'Never call `.collect()` on big data—it pulls all rows onto the coordinator machine and crashes it.',
        'Actions do not create storage clones automatically.',
      ],
    },
  },
  {
    matchKeywords: ['pagination', 'paginate', 'keyset', 'page_token', 'next_cursor'],
    excludeTracks: ['behavioral'],
    mcq: {
      term: 'Pagination (OFFSET vs. Bookmark / Cursor)',
      question: 'Why does Bookmark (Keyset/Cursor) paging beat `OFFSET 1000000` for large exports and APIs?',
      options: [
        'Bookmark paging jumps straight after the last seen `(timestamp, id)` without counting past 1,000,000 skipped rows or drifting on new inserts',
        '`OFFSET` automatically reverses row sorting into newest-first order',
        'Bookmark paging loads the entire table into browser RAM first',
        'Bookmark paging removes the need for a unique tie-breaker in `ORDER BY`',
      ],
      correctIndex: 0,
      explanation: '`OFFSET` forces the database to count and throw away 1M rows every page (and shifts if new rows arrive); Bookmark paging opens straight to the last bookmarked `(ts, id)`.',
      wrongExplanations: [
        'Correct: Keyset/bookmark seeking stays fast at page 10,000 and never duplicates or skips rows during live writes.',
        'Sorting comes from `ORDER BY`, not `OFFSET`.',
        'Bookmark paging reads only one small page at a time.',
        'Bookmark paging strictly needs a unique tie-breaker like `(created_at, id)` so ties are never skipped.',
      ],
    },
  },
  {
    matchKeywords: ['delta processing', 'processing mode', 'is_incremental', 'insert_overwrite', 'full refresh'],
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    mcq: {
      term: 'Incremental (Delta) Processing Mode',
      question: 'Why do large pipelines use Incremental (Delta) Mode instead of rebuilding the whole table every day?',
      options: [
        'It scans only recent or changed rows since the last run (plus a small safety lookback), cutting warehouse bills dramatically',
        'It skips duplicate checks because incremental batches never retry',
        'It turns off partition pruning so dashboards scan raw logs',
        'It makes `--full-refresh` unnecessary even when business formulas change',
      ],
      correctIndex: 0,
      explanation: 'Instead of re-washing every dish in the restaurant every night (Full Refresh), Incremental Mode washes only today’s dirty plates—saving 80–99% compute.',
      wrongExplanations: [
        'Correct: Processing only new/changed data slices avoids re-scanning terabytes daily.',
        'Incremental jobs can still receive retries and still must deduplicate rows.',
        'Clean incremental tables rely heavily on partition pruning and clustering.',
        'Formula or backfill changes still need an intentional `--full-refresh` or partition rewrite.',
      ],
    },
  },
  {
    matchKeywords: ['scd', 'scd type 2', 'effective_from', 'effective_to', 'surrogate key'],
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    mcq: {
      term: 'SCD Type 2 (Keeping Historical Versions)',
      question: 'When joining past orders to an SCD Type 2 customer table (with `effective_from` and `effective_to` dates), how do you keep historical reports accurate?',
      options: [
        'Match `customer_id` AND check that `order_ts` falls inside `[effective_from, effective_to]` (or join via the saved historical key)',
        'Filter `WHERE is_current = 1` on every historical revenue report',
        'Overwrite the customer’s old row whenever their loyalty tier upgrades',
        'Group only by `customer_id` using `MAX(tier)`',
      ],
      correctIndex: 0,
      explanation: 'Checking `[effective_from, effective_to]` makes sure a February sale when the customer was Silver stays recorded as Silver—even if they upgraded to Gold in March.',
      wrongExplanations: [
        'Correct: Date-window matching or saved historical keys keep past months honest.',
        'Filtering `is_current = 1` wrongly rewrites past Silver orders into Gold.',
        'Overwriting old values in place is Type 1, which erases history.',
        '`MAX(tier)` picks alphabetically highest text instead of the true tier on order day.',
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
      term: 'Skipping Files Fast (Columnar Pruning)',
      question: 'Why does writing `WHERE DATE(event_ts) = "2026-11-01"` stop a warehouse from skipping old file chunks?',
      options: [
        'Wrapping the column inside `DATE(...)` hides the raw min/max values saved in each chunk’s header, forcing a full scan',
        'Parquet file chunks never store min/max stats for dates or timestamps',
        'Equals `=` filters cannot skip files in Snowflake or BigQuery',
        'File skipping only works when you write `SELECT *`',
      ],
      correctIndex: 0,
      explanation: 'Write raw range bounds (`event_ts >= "2026-11-01 00:00:00" AND event_ts < "2026-11-02 00:00:00"`) so the database checks saved min/max headers and skips old chunks instantly.',
      wrongExplanations: [
        'Correct: Keep filter columns unwrapped in raw `>=` and `<` range checks.',
        'Parquet and warehouse blocks specifically track min/max stats on timestamps and numbers.',
        'Raw equality on partitioned/clustered columns skips files very effectively.',
        '`SELECT *` actually reads extra unnecessary columns!',
      ],
    },
  },
  {
    matchKeywords: ['_delta_log', 'delta lake', 'optimistic concurrency'],
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    mcq: {
      term: 'Delta Lake `_delta_log` & Optimistic Concurrency',
      question: 'How does Delta Lake let two jobs write to cloud storage at the same time without a central lock server?',
      options: [
        'Optimistic Concurrency Control checks `_delta_log` right at save time—succeeding when jobs touch separate partitions and retrying real clashes',
        'It locks the entire cloud storage bucket across the whole region for one writer',
        'It overwrites half-finished Parquet files without writing any log entry',
        'It saves all table rows inside tiny JSON `_delta_log` text files instead of Parquet',
      ],
      correctIndex: 0,
      explanation: 'Like checking a shared notebook index before adding a new page, writers check `_delta_log` atomically at commit time so non-overlapping updates never collide.',
      wrongExplanations: [
        'Correct: Checking the `_delta_log` at commit time safely lets independent partitions finish concurrently.',
        'Cloud object storage avoids heavy whole-bucket locks.',
        'Never overwriting existing files in place ensures readers never see half-written tables.',
        '`_delta_log` only lists which Parquet files belong in the current version; row data stays compressed in Parquet.',
      ],
    },
  },
  {
    matchKeywords: ['zero-copy', 'shallow clone'],
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    mcq: {
      term: 'Zero-Copy Cloning (Instant Snapshot Pointer)',
      question: 'How does Zero-Copy Cloning make a dev copy of a 5 TB table in seconds without doubling storage costs?',
      options: [
        'It creates a new metadata pointer list pointing to existing read-only data files, copying blocks only when a row is edited',
        'It zips all 5 TB into coordinator RAM and uploads them to a new bucket',
        'It turns off safety checks so dev queries read half-written production data',
        'It converts tables into temporary CSV text files',
      ],
      correctIndex: 0,
      explanation: 'Zero-Copy Cloning works like creating a desktop shortcut instead of photocopying a 5,000-page encyclopedia—zero extra disk is billed until dev edits a page.',
      wrongExplanations: [
        'Correct: Metadata shortcuts make clones instant and zero-extra-storage until data diverges.',
        'Zero-Copy Cloning specifically avoids copying physical bytes at creation time.',
        'Clones stay safely isolated from live production writes.',
        'Tables stay in fast columnar format with full schemas.',
      ],
    },
  },
  {
    matchKeywords: ['time travel', 'time-travel', 'version as of', 'vacuum'],
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    mcq: {
      term: 'Time Travel & File Cleanup (VACUUM)',
      question: 'Why is running `VACUUM ... RETAIN 0 HOURS` (delete old files immediately) dangerous on a live table?',
      options: [
        'It deletes older Parquet files still needed by Time Travel rollbacks and currently running queries',
        'It converts fast columnar Parquet files into uncompressed JSON',
        'It permanently drops the partition column from the table catalog',
        'It disables Spark Adaptive Query Execution on every cluster',
      ],
      correctIndex: 0,
      explanation: 'Because readers and Time Travel rely on older immutable files, keep `VACUUM` retention safely longer than your longest query or rollback window (commonly 7+ days).',
      wrongExplanations: [
        'Correct: Deleting snapshot files immediately breaks in-flight queries and rollback safety.',
        '`VACUUM` only deletes obsolete old files; it never changes file formats.',
        '`VACUUM` leaves schemas and partition definitions untouched.',
        'Storage retention has nothing to do with Spark query engine toggles.',
      ],
    },
  },
  {
    matchKeywords: ['cdc', 'change data capture', 'debezium', 'binlog', 'wal'],
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    mcq: {
      term: 'Change Data Capture (CDC — Reading the Change Log)',
      question: 'Why does log-based CDC (reading the database write-ahead log / WAL) beat running repeated `SELECT *` queries against a live app database?',
      options: [
        'It streams every INSERT, UPDATE, and DELETE in order directly from the change log without slowing down live customer traffic',
        'It means you never have to remove duplicate retries before running `MERGE INTO`',
        'It drops primary keys so repeated updates simply append forever',
        'It removes any need for partitioning in the analytics warehouse',
      ],
      correctIndex: 0,
      explanation: 'Instead of asking the busy store clerk every minute to recount the whole shelf (`SELECT *`), log-based CDC quietly reads the receipt tape (`WAL/binlog`)—catching deletes too!',
      wrongExplanations: [
        'Correct: Reading the database change log avoids heavy queries on live app tables and never misses hard deletes.',
        'Streaming retries can still replay records, so deduplicating on primary key + log sequence number is still needed.',
        'CDC relies strictly on primary keys and log order to apply updates and deletes accurately.',
        'Warehouse analytics tables still rely on partitioning and clustering for fast scans.',
      ],
    },
  },
  {
    matchKeywords: ['idempoten', 'dedup', 'backfill'],
    excludeTracks: ['dsa', 'leetneet'],
    mcq: {
      term: 'Idempotency (Safe Re-Runs)',
      question: 'What makes a data pipeline idempotent (safe to re-run twice after a failure without doubling numbers)?',
      options: [
        'Removing duplicates predictably using unique key + tie-breaker before `MERGE INTO` or replacing one partition cleanly',
        'Swapping `MERGE INTO` for plain `INSERT INTO` so retries finish faster',
        'Removing deterministic ordering inside `ROW_NUMBER()` so ties pick randomly',
        'Raising worker timeout limits without changing how rows are saved',
      ],
      correctIndex: 0,
      explanation: 'Think of pressing an elevator call button: pressing it 10 times produces the exact same outcome as pressing it once—enabled by dedup + `MERGE` or partition overwrite.',
      wrongExplanations: [
        'Correct: Re-running produces the exact same table with zero duplicate rows.',
        'Plain `INSERT INTO` adds a duplicate copy on every single retry.',
        'Random tie-breaking makes rows flicker inconsistently across re-runs.',
        'Longer timeouts do not prevent duplicate writes from partial retries.',
      ],
    },
  },
  {
    matchKeywords: ['backpressure', 'dead-letter', 'dlq', 'poison pill', 'maxoffsetspertrigger'],
    excludeTracks: ['dsa', 'leetneet'],
    mcq: {
      term: 'Backpressure & Dead-Letter Queue (DLQ)',
      question: 'How should a streaming pipeline handle one broken JSON message ("poison pill") during a heavy traffic spike?',
      options: [
        'Send the bad record with its error reason to a Dead-Letter Queue (DLQ) for inspection, and cap batch intake (`maxOffsetsPerTrigger`) so spikes don’t crash memory',
        'Silently drop broken records with zero logs or counters',
        'Crash the whole pipeline and endlessly retry the exact same broken message',
        'Pull the entire message queue into coordinator RAM to fix it in Python',
      ],
      correctIndex: 0,
      explanation: 'A DLQ works like an airport lost-and-found desk—setting broken luggage aside so the baggage belt keeps moving, while backpressure caps speed so workers don’t overload.',
      wrongExplanations: [
        'Correct: Quarantining bad rows + pacing intake keeps healthy traffic flowing without losing bad payloads.',
        'Silent drops hide upstream bugs and break auditability.',
        'Endless crash-loops freeze the entire partition until someone steps in.',
        'Loading giant queues into single-machine memory causes immediate Out-of-Memory crashes.',
      ],
    },
  },
  {
    matchKeywords: ['table partitioning', 'over-partition', 'hidden partitioning', 'partitioned by'],
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    mcq: {
      term: 'Table Partitioning (Filing Cabinets)',
      question: 'Why does partitioning a multi-terabyte table directly by `user_id` (100 million users) hurt query speed?',
      options: [
        'It creates millions of tiny folders/files whose open-and-list overhead slows query planning to a crawl',
        'It makes BigQuery and Snowflake ignore `WHERE user_id = ...` filters completely',
        'It stops Parquet files from saving column min/max stats',
        'It turns off Schema Evolution on text columns',
      ],
      correctIndex: 0,
      explanation: 'Partition by broad buckets like date (`DATE(event_ts)`), and use clustering/sorting inside those buckets for high-variety keys like `user_id`.',
      wrongExplanations: [
        'Correct: Millions of tiny folders create huge file-listing overhead; cluster on `user_id` instead.',
        'The slowdown comes from opening millions of tiny files, not ignoring filters.',
        'Parquet files still store footer stats, just across far too many tiny files.',
        'Schema evolution is separate from folder layout.',
      ],
    },
  },
  {
    matchKeywords: ['compaction', 'small-file', 'small file', 'bin-packing', 'optimize'],
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    mcq: {
      term: 'Small-File Compaction (OPTIMIZE)',
      question: 'Why do streaming lakehouse tables run periodic background `OPTIMIZE` compaction?',
      options: [
        'It merges thousands of tiny KB files into healthy 256 MB–1 GB Parquet files so queries open far fewer files',
        'It deletes any data older than 24 hours without checking retention',
        'It turns fast columnar Parquet files back into slow text files',
        'It skips transaction log tracking for unverified reads',
      ],
      correctIndex: 0,
      explanation: 'Reading 10,000 tiny 5 KB envelopes is painfully slow compared to reading 5 clean folders—compaction packs tiny streaming drops into fast full-sized files.',
      wrongExplanations: [
        'Correct: Compaction merges tiny files into optimal Parquet sizes safely under ACID rules.',
        'Removing old snapshots is `VACUUM`, not `OPTIMIZE` compaction.',
        'Compaction keeps columnar Parquet layout and makes compression even tighter.',
        'Compaction commits atomically through the transaction log.',
      ],
    },
  },
  {
    matchKeywords: ['hybrid search', 'rrf', 'reciprocal rank', 'bm25', 'cross-encoder', 'rerank'],
    excludeTracks: ['behavioral'],
    mcq: {
      term: 'Hybrid Search & Access Permissions (ACLs)',
      question: 'In AI search (combining keyword + meaning search via RRF), when MUST user document permissions (ACLs) be checked?',
      options: [
        'BEFORE picking the Top-K candidate chunks, so restricted files never crowd out allowed ones or leak into the AI prompt',
        'Only after the AI model has finished writing the full answer',
        'By raising the RRF smoothing constant `k` from `60` to `600`',
        'Never needed because vector embeddings hide exact words',
      ],
      correctIndex: 0,
      explanation: 'Checking permissions after Top-K both risks leaking private snippets to the AI prompt and wastes candidate slots—always enforce ACLs before Top-K selection.',
      wrongExplanations: [
        'Correct: Enforce user permissions before picking Top-K chunks.',
        'Checking after generation still feeds restricted text into the prompt context.',
        'The constant `k = 60` in RRF only balances rank weighting, not user permissions.',
        'Retrieved chunks always pass their original readable text straight to the AI model.',
      ],
    },
  },
  {
    matchKeywords: ['adk', 'mcp', 'a2a', 'model armor', 'agentic'],
    excludeTracks: ['behavioral'],
    mcq: {
      term: 'AI Agent Tools (`MCP`) vs. Safety Guardrails (`Model Armor`)',
      question: 'In an AI agent system, how does `MCP` (Model Context Protocol) differ from `Model Armor`?',
      options: [
        '`MCP` gives the agent a standard, safe plug to call tools (like read-only SQL), while `Model Armor` screens prompts/replies for attacks and private PII',
        '`MCP` encrypts Parquet storage while `Model Armor` schedules Airflow tasks',
        '`Model Armor` builds vector search indexes while `MCP` replaces SQL warehouses',
        'Both names are aliases for the exact same HTTP webhook tool',
      ],
      correctIndex: 0,
      explanation: 'Think of `MCP` as a standardized USB-C plug connecting an AI to tools, and `Model Armor` as the security checkpoint scanning every message for leaks or prompt hacks.',
      wrongExplanations: [
        'Correct: `MCP` connects tools cleanly, whereas `Model Armor` enforces prompt injection & PII safety.',
        'Cloud KMS handles storage encryption; Composer/Airflow handles scheduling.',
        'Vector indexes (HNSW/ScaNN) live in AlloyDB or Vertex Vector Search.',
        'Passing tasks between independent agents is `A2A`, separate from `MCP` and `Model Armor`.',
      ],
    },
  },
  {
    matchKeywords: ['asof', 'point-in-time', 'label leakage', 'training-serving skew', 'feature store'],
    excludeTracks: ['behavioral'],
    mcq: {
      term: 'Point-in-Time (`ASOF`) Join & Preventing Future Leaks',
      question: 'What timestamp rule stops "cheating with the future" (Label Leakage) when joining ML training features to past outcomes?',
      options: [
        'Require `feature_ts <= label_ts` (with a freshness cap) via an `ASOF JOIN` or Feature Store historical lookup',
        'Join on `is_current = 1` so every past training row uses today’s newest score',
        'Compute training averages offline using values from the following week',
        'Sort rows descending and grab `MAX(feature_value)` across the whole table',
      ],
      correctIndex: 0,
      explanation: 'An ML model in production only knows what happened BEFORE prediction time—so training rows must strictly respect `feature_ts <= label_ts`.',
      wrongExplanations: [
        'Correct: Strict `feature_ts <= label_ts` prevents future knowledge from sneaking into training.',
        '`is_current = 1` leaks tomorrow’s updates into yesterday’s training rows.',
        'Looking ahead into next week creates unrealistic offline accuracy that collapses live.',
        '`MAX(feature_value)` ignores time boundaries completely.',
      ],
    },
  },
  {
    matchKeywords: ['h3', 's2', 'geospatial', 'st_dwithin', 'st_contains', 'dbscan', 'geotiff', 'pmtiles'],
    excludeTracks: ['behavioral'],
    mcq: {
      term: 'Spatial Grid Indexing (`H3` / `S2`)',
      question: 'Why do mapping pipelines tag GPS coordinates with `H3` or `S2` grid cell IDs before matching zones?',
      options: [
        'Turns slow shape-intersection math against every polygon into a super-fast integer cell ID match',
        'Flattens Earth’s curved sphere into unweighted flat squares without distortion',
        'Fixes crowded downtown traffic hotspots automatically without any key tuning',
        'Stores satellite image tiles directly inside text VARCHAR columns',
      ],
      correctIndex: 0,
      explanation: 'Mapping `(lat, lng)` to a numbered honeycomb (`H3`) or square (`S2`) grid lets the database match neighborhoods by simple integer ID first, slashing compute cost.',
      wrongExplanations: [
        'Correct: Integer grid IDs act as a super-fast pre-filter before exact distance checks.',
        'H3/S2 index directly on Earth’s curved surface without naive flat-map distortion.',
        'Busy airports and downtown cells still create data skew unless tuned or salted.',
        'Satellite raster imagery belongs in Cloud Storage (Cloud-Optimized GeoTIFFs), not SQL text.',
      ],
    },
  },
  {
    matchKeywords: ['generator', 'yield', 'lazy generator'],
    excludeTracks: ['behavioral'],
    mcq: {
      term: 'Python Generators (`yield` — Streaming One Row at a Time)',
      question: 'Why do multi-gigabyte file parsers in Python use `yield` generators instead of building a giant list first?',
      options: [
        'They process one row at a time using tiny constant memory instead of loading all 50 GB into RAM at once',
        'They automatically run Python across 200 Spark computers without setup',
        'They let you jump to `gen[-1]` or check `len(gen)` whenever you want',
        'They skip bad UTF-8 characters silently without catching errors',
      ],
      correctIndex: 0,
      explanation: 'Think of sipping soup one spoonful (`yield`) at a time instead of lifting a 50-gallon pot—memory stays flat no matter how large the file grows.',
      wrongExplanations: [
        'Correct: `yield` keeps RAM tiny and flat even on 100 GB files.',
        '`yield` runs inside one Python process and does not auto-distribute across Spark.',
        'Generators run once forward-only—you cannot index `[-1]` or call `len()`.',
        'You still must explicitly guard or log broken lines inside the loop.',
      ],
    },
  },
  {
    matchKeywords: ['hash map', 'hash set', 'contains duplicate', 'two sum', 'anagram', 'consecutive sequence'],
    excludeTracks: ['behavioral'],
    mcq: {
      term: 'Hash Map / Hash Set (Instant Lookup)',
      question: 'How does keeping a Hash Map (`dict`) or Hash Set (`set`) speed up Two Sum or Duplicate checks?',
      options: [
        'Replaces slow nested loops (`O(N^2)`) with a single pass (`O(N)`) using instant `O(1)` membership lookups',
        'Uses zero extra memory by sorting in place without storing anything',
        'Lets you use changeable Python lists directly as dictionary keys',
        'Keeps items permanently sorted numerically without sorting',
      ],
      correctIndex: 0,
      explanation: 'Instead of walking back down the whole grocery line for every single person, check a stamped guest list (`set`/`dict`) in one instant glance!',
      wrongExplanations: [
        'Correct: Trading extra memory for instant lookups cuts runtime to a single linear pass.',
        'Hash tables store seen items in `O(N)` memory; sorting + Two Pointers saves memory when allowed.',
        'Python dictionary keys must be unchangeable (`int`, `str`, `tuple`), never `list`.',
        'Hash buckets do not sort keys—use sorting or a heap when order matters.',
      ],
    },
  },
  {
    matchKeywords: ['two pointers', 'sliding window', 'deque', 'valid parentheses', 'stack', 'binary search', 'min-heap', 'topological', 'dynamic programming', 'bfs', 'dfs', 'bst', 'trie', 'backtracking', 'bit manipulation'],
    excludeTracks: ['behavioral'],
    mcq: {
      term: 'Picking the Right Algorithm Pattern',
      question: 'Why do coding interviews test patterns like Sliding Window, Stack, Heap, Binary Search, or Topological Sort?',
      options: [
        'Each pattern reuses work already done or structure order so slow nested loops (`O(N^2)`) shrink to single-pass (`O(N)`) or `O(N log N)` speed',
        'Writing recursive DFS automatically uses zero (`O(1)`) extra memory',
        'Python’s `heapq` automatically acts as a Max-Heap returning the largest item first',
        'Sliding Window works cleanly even when subarrays contain negative numbers in Subarray Sum = K',
      ],
      correctIndex: 0,
      explanation: 'Just as a phone book lets you jump straight to the middle (Binary Search) instead of reading page 1 to 1,000, picking the matching pattern avoids repetitive re-checking.',
      wrongExplanations: [
        'Correct: Reusing window state, sorted halves, heaps, or dependency counts eliminates duplicate work.',
        'Recursion uses call-stack memory proportional to depth (`O(H)`).',
        'Python `heapq` is always a Min-Heap (smallest first); negate numbers (`-x`) to simulate a Max-Heap.',
        'Negative numbers break monotonic window totals—use prefix sums + a dictionary (`dict`) instead.',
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
    'Wraps filter columns inside functions (`WHERE DATE(ts) = ...`), stopping the database from skipping old chunks',
    'Uses `NOT IN (...)` on nullable columns without checking `NULL`, causing zero rows to return',
    'Divides whole integers directly (`clicks / imps`) without `NULLIF(..., 0)`, rounding ratios down to `0` or crashing',
    'Filters the optional right table inside `WHERE` after a `LEFT JOIN`, silently deleting unmatched rows',
  ],
  pyspark: [
    'Pulls giant multi-terabyte tables onto the single coordinator machine via `.collect()`, crashing memory',
    'Uses row-by-row Python functions (UDFs) instead of built-in Spark SQL expressions, slowing execution way down',
    'Increases partition count without splitting hot skewed keys, leaving 1 worker overloaded while others sit idle',
    'Runs `.count()` and `.write()` back-to-back without `.cache()`, forcing Spark to read and compute everything twice',
  ],
  dsa: [
    'Uses slow nested loops (`O(N^2)`) that re-scan the whole list on every item and time out on large inputs',
    'Removes items from the front of a normal list (`list.pop(0)`) instead of using a fast two-ended queue (`deque`)',
    'Skips empty (`[]`), 1-item, and duplicate edge cases until tests fail',
    'Calls recursion repeatedly without saving past answers (`memoization`), repeating the same work exponentially',
  ],
  behavioral: [
    'Uses only vague team words ("we decided") without explaining what you personally did or measured',
    'Gives generic textbook advice instead of sharing a real production incident or project story',
    'Blames teammates or clients instead of describing system fixes and lessons learned',
    'Builds for months quietly without checking goals or trade-offs with stakeholders early',
  ],
  modeling: [
    'Joins order header tables straight to multi-item child rows without matching grain, accidentally multiplying revenue',
    'Overwrites past customer attributes in place or filters `is_current = 1` on historical revenue reports',
    'Saves pre-divided percentages in Fact rows instead of raw additive numerators and denominators',
    'Queries raw historical version tables directly without pre-built Point-in-Time summary tables',
  ],
  streaming: [
    'Groups business windows by the worker’s current clock instead of when the event actually happened',
    'Uses plain `INSERT INTO` on message retries without removing duplicate IDs, creating double-counted rows',
    'Crashes the whole pipeline forever on a single malformed JSON message instead of sending it to a Dead-Letter Queue',
    'Holds old open windows in worker memory forever without setting a Watermark cutoff timer',
  ],
  genai: [
    'Checks user document permissions AFTER selecting Top-K chunks, risking private text leaks into the AI prompt',
    'Slices documents blindly mid-sentence or mid-table without keeping section headings or small overlaps',
    'Lets AI agents run unrestricted database write queries without read-only sandboxes or prompt safety checks',
    'Relies solely on vector meaning similarity, missing exact product codes or error numbers that keyword search finds',
  ],
  ml: [
    'Includes future after-the-fact data in training rows, making offline tests look great while live predictions fail',
    'Computes feature numbers differently in offline training SQL than in live Python serving code',
    'Leaves brand-new users with raw `NULL` features instead of falling back to segment or global averages',
    'Skips zero-bucket smoothing in distribution drift formulas, causing math/log errors during traffic shifts',
  ],
  geospatial: [
    'Measures flat straight-line distances on raw latitude/longitude degrees, distorting distances near the poles',
    'Tests millions of GPS dots against every city polygon directly instead of pre-filtering with `H3`/`S2` grid cells',
    'Splits maps along hard tile borders without small overlap buffers, cutting edge clusters in half',
    'Serves millions of separate tiny map image files instead of bundling them into Cloud-Optimized GeoTIFFs or PMTiles',
  ],
  general: [
    'Loads giant multi-gigabyte streams into a single list in memory instead of reading line by line with `yield`',
    'Ignores duplicate retries and malformed records until downstream tables quietly drift out of sync',
    'Pastes raw user input or secrets straight into command strings instead of safe parameterized bindings',
    'Uses unstable random hashing or `OFFSET` paging that drifts whenever live rows change',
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
      question: `In plain English, what does "${t.term}" mean?`,
      options: rotatedOptions,
      correctIndex: rotate as 0 | 1 | 2 | 3,
      explanation: `${dims.fromScratch} In short: ${dims.whatItIs}`,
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
      question: `In plain English, what does "${t.term}" mean?`,
      options: [
        baseOptions[(0 - rotate + 4) % 4],
        baseOptions[(1 - rotate + 4) % 4],
        baseOptions[(2 - rotate + 4) % 4],
        baseOptions[(3 - rotate + 4) % 4],
      ],
      correctIndex: rotate as 0 | 1 | 2 | 3,
      explanation: `${dims.fromScratch} In short: ${dims.whatItIs}`,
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
    `Study Session for ${question.title}. Section 1, terms and concepts explained from scratch. ` +
      guide.glossaryTerms
        .slice(0, 12)
        .map((t) => {
          const d = resolveFiveDimensions(t);
          return `${t.term}. From scratch: ${d.fromScratch} What it is: ${d.whatItIs} Why it is used: ${d.whyUsed} What is used: ${d.whatIsUsed} How to use it: ${d.howUsed} Where it is used: ${d.whereUsed} Watch out: ${d.tradeOff}`;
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
