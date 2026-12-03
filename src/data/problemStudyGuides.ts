import { Question } from '../types/platform';
import { getConceptGuide } from './concepts';
import { DATASETS } from './datasets';
import { DSA_PATTERN_GUIDES } from './dsaPatterns';
import {
  matchGlossaryTermsForText,
  resolveFiveDimensions,
  SelfContainedStudyGuide,
  STUDY_GUIDE_GLOSSARY,
  StudyGuideMiniTable,
  StudyGuideTermDetail,
} from './studyGuideGlossary';
import { getTrackStudyGuide } from './trackStudyGuides';

function getDatasetTermCards(datasetId?: string): StudyGuideTermDetail[] {
  switch (datasetId) {
    case 'ecommerce_orders':
      return [
        {
          term: 'customers SCD2 Columns (effective_from, effective_to, is_current)',
          category: 'Dataset Schema & Grain',
          plainMeaning:
            'The `customers` table stores one row per historical version of a customer (for example, Aarav Mehta was Gold from 2025-01-01..2026-03-14 and Platinum from 2026-03-15..9999-12-31). Filtering `is_current = 1` erases past tiers!',
          howToUse:
            'Match historical `orders.order_ts` inside `[c.effective_from, c.effective_to]` and exclude `orders.status = "CANCELLED"` unless cancellation metrics are requested.',
          whatItIs:
            'Time-bounded Slow Changing Dimension Type 2 schema columns (`effective_from`, `effective_to`, `is_current`) tracking customer tier history.',
          whyUsed:
            'Prevents historical order revenue from being retroactively misattributed to a customer’s latest tier upgrade.',
          whatIsUsed:
            'Range join condition `o.order_ts >= c.effective_from AND o.order_ts <= c.effective_to` plus `orders.status` filter.',
          howUsed:
            'Join `orders` to `customers` on `customer_id` AND timestamp containment rather than `is_current = 1`.',
          whereUsed:
            'E-commerce cohort reporting, subscription tier attribution, and Kimball dimensional fact joins.',
          tradeOff:
            'Range joins are heavier at BI runtime than Surrogate Key equijoins—in production ETL, resolve `customer_sk` once when loading `orders`.',
        },
      ];
    case 'ad_events_stream':
      return [
        {
          term: 'ad_impressions Duplicate Retries (event_id) & CTR Metric',
          category: 'Dataset Schema & Metric',
          plainMeaning:
            'Mobile SDK retries can send the same `event_id` twice (`imp-4` and `imp-5` share timestamp/user/campaign). Click-Through Rate (`ctr_pct`) is `(unique clicks / unique impressions) * 100`.',
          howToUse:
            'Deduplicate `ad_impressions` by `event_id` BEFORE counting impressions or joining `ad_clicks`, and preserve 0-click campaigns with `LEFT JOIN` + `NULLIF(impressions, 0)`.',
          whatItIs:
            'Idempotent event deduplication and safe ratio computation over retry-prone ad-tech telemetry.',
          whyUsed:
            'Stops duplicate mobile SDK retries from inflating impression denominators or causing N:M click join fan-out.',
          whatIsUsed:
            '`ROW_NUMBER() OVER (PARTITION BY event_id ...)` (or `DISTINCT`), `LEFT JOIN`, `100.0 *`, and `NULLIF(denom, 0)`.',
          howUsed:
            'Deduplicate impressions and clicks in separate CTEs first, then aggregate or join cleanly.',
          whereUsed:
            'Ad-tech billing ledgers, clickstream attribution, and mobile SDK ingestion pipelines.',
          tradeOff:
            'Running `SELECT DISTINCT *` without partitioning on `event_id` misses duplicates if retry timestamps or metadata differ.',
        },
      ];
    case 'rideshare_trips':
      return [
        {
          term: 'h3_index Hexagons & CANCELLED $0 Fares',
          category: 'Dataset Schema & Metric',
          plainMeaning:
            '`zones` and `trips` connect via 64-bit H3 resolution-8 cell IDs (`8860145b03fffff`). Cancelled trips appear in `trips` with `fare_usd = 0.0`—including them drags down `AVG(fare_usd)`!',
          howToUse:
            'Filter `status = "COMPLETED"` inside a CTE or the `LEFT JOIN ... ON` condition so zones with zero completed trips still appear cleanly.',
          whatItIs:
            'Hexagonal spatial join key (`h3_index`) paired with trip status filtering semantics in outer joins.',
          whyUsed:
            'Turns slow GPS point-in-polygon geometry joins into fast equijoins while keeping zero-trip zones visible without $0 fare distortion.',
          whatIsUsed:
            '`zones LEFT JOIN trips ON z.h3_index = t.h3_index AND t.status = "COMPLETED"` with `COALESCE(..., 0)`.',
          howUsed:
            'Put `t.status = "COMPLETED"` inside `ON` (or a `trips` CTE)—never in the outer `WHERE` clause.',
          whereUsed:
            'Mobility surge pricing, dispatch heatmaps, and delivery catchment SLA reporting.',
          tradeOff:
            'High-traffic airport/downtown H3 cells can create severe join skew if not salted or broadcast.',
        },
      ];
    case 'cloud_billing_usage':
      return [
        {
          term: 'bytes_billed Conversion (1e9 vs 10^9) & Cost Attribution',
          category: 'Dataset Schema & FinOps',
          plainMeaning:
            '`gcp_billing_export.bytes_billed` stores raw bytes (e.g., 540,000,000,000 bytes). Dividing by integer `1000000000` can truncate decimals in SQLite; dividing by float `1e9` yields decimal GB (`540.0 GB`).',
          howToUse:
            'Pre-aggregate or join `gcp_billing_export` to `projects` on `project_id` and compute `ROUND(SUM(bytes_billed) / 1e9, 2)`.',
          whatItIs:
            'Cloud FinOps telemetry unit conversion and team/project cost attribution pattern.',
          whyUsed:
            'Prevents integer-division truncation bugs and surfaces expensive unpartitioned queries by team and project.',
          whatIsUsed:
            '`ROUND(SUM(bytes_billed) / 1e9, 2)` and `ROUND(SUM(bytes_billed) / 1e12 * price_per_tb, 2)`.',
          howUsed:
            'Aggregate bytes scanned before dividing and preserve zero-usage projects via `LEFT JOIN`.',
          whereUsed:
            'BigQuery FinOps chargeback dashboards, slot reservation sizing, and runaway query alerts.',
          tradeOff:
            'BigQuery minimum 10MB billing per referenced table/partition means tiny queries still carry a small floor cost.',
        },
      ];
    case 'rag_telemetry':
      return [
        {
          term: 'cosine_score vs bm25_score & RRF Fusion Formula',
          category: 'Dataset Schema & Metric',
          plainMeaning:
            '`cosine_score` (0..1 semantic similarity) and `bm25_score` (unbounded lexical relevance) live on completely different numeric scales. Reciprocal Rank Fusion scores `1.0/(60 + rank_cosine) + 1.0/(60 + rank_bm25)`.',
          howToUse:
            'Rank each column independently with `RANK() OVER (ORDER BY ... DESC)` and use `1.0 / (...)` float division so scores do not truncate to 0.',
          whatItIs:
            'Dual-signal retrieval ranking formula uniting semantic vector similarity and lexical BM25 scores.',
          whyUsed:
            'Avoids normalizing incompatible score distributions while rewarding documents ranked highly by both retrievers.',
          whatIsUsed:
            '`RANK() OVER (PARTITION BY query_id ORDER BY cosine_score DESC)` + `bm25_score DESC` and `1.0 / (60 + rank)`.',
          howUsed:
            'Partition ranks strictly per `query_id`, sum reciprocal terms with float `1.0`, and keep ACL filters ahead of final top-K.',
          whereUsed:
            'Hybrid enterprise RAG search evaluation and AI retrieval benchmarking.',
          tradeOff:
            'Integer `1 / (60 + rank)` evaluates to `0` in SQLite/Postgres—always write `1.0 / (...)`.',
        },
      ];
    case 'imagery_ops_telemetry':
      return [
        {
          term: 'Imagery SLIs: Freshness Lag, Completeness %, Anomaly Rate %',
          category: 'Dataset Schema & Operational SLIs',
          plainMeaning:
            'Tracks overhead satellite/aerial ingestion runs: `freshness_lag_min` (ingested_at - window), `completeness_pct` (`100.0 * SUM(valid_tiles) / NULLIF(SUM(expected_tiles), 0)`), and `anomaly_rate_pct` (`corrupt_tiles / expected_tiles`).',
          howToUse:
            'Compute weighted Ratio-of-Sums per `pipeline_id` rather than averaging per-run percentages, and audit `bi_query_audit.used_bi_engine` / `used_mv`.',
          whatItIs:
            'Operational geospatial pipeline Service Level Indicators and BI cache hit-rate audit schema.',
          whyUsed:
            'Prevents small test batches from skewing average completeness and pinpoints slow dashboards bypassing Materialized Views or BI Engine.',
          whatIsUsed:
            '`100.0 * SUM(valid_tiles) / NULLIF(SUM(expected_tiles), 0)`, `COALESCE(..., 0)`, and `AVG(used_bi_engine)`.',
          howUsed:
            'Aggregate raw tile counts first, divide once per pipeline, and join audit logs to catch uncached `SELECT *` queries.',
          whereUsed:
            'Satellite/aerial raster ingestion monitoring and Looker/BigQuery BI acceleration ops.',
          tradeOff:
            'Treating `AVG(per_run_pct)` as overall completeness silently breaks weighting across uneven swath runs.',
        },
      ];
    default:
      return [];
  }
}

function toMiniTable(tbl?: { columns: string[]; rows: Array<string | number | null>[] }): StudyGuideMiniTable | undefined {
  if (!tbl) return undefined;
  return {
    columns: tbl.columns,
    rows: tbl.rows.map((r) => r.map((v) => (v === null ? 'NULL' : String(v)))),
  };
}

function buildWorkedExample(
  question: Question,
  trackGuide: SelfContainedStudyGuide
): SelfContainedStudyGuide['workedExample'] {
  const firstEx = question.examples?.[0];

  if (firstEx) {
    const traceSteps: string[] = [];
    if (firstEx.inputTable && firstEx.outputTable) {
      traceSteps.push(
        `Inspect the ${firstEx.inputTable.rows.length} sample input row(s) in \`${firstEx.inputTable.tableName}\` (${firstEx.inputTable.columns.join(', ')}).`
      );
      traceSteps.push(firstEx.explanation);
      traceSteps.push(
        `Result emits ${firstEx.outputTable.rows.length} row(s) in \`${firstEx.outputTable.tableName}\` matching the exact output columns: ${firstEx.outputTable.columns.join(', ')}.`
      );
    } else {
      traceSteps.push(`Start with sample input: ${firstEx.inputText || 'given sample input'}.`);
      traceSteps.push(firstEx.explanation);
      traceSteps.push(`Final deterministic output becomes: ${firstEx.outputText || 'expected result'}.`);
    }

    return {
      title: `${firstEx.title} — Step-by-Step Trace`,
      scenario: `Walking through how "${question.title}" transforms a tiny sample from input to final output:`,
      inputLabel: firstEx.inputTable ? `Sample Input (${firstEx.inputTable.tableName})` : 'Sample Input',
      inputTable: toMiniTable(firstEx.inputTable),
      inputText: firstEx.inputText,
      traceSteps,
      outputLabel: firstEx.outputTable ? `Expected Output (${firstEx.outputTable.tableName})` : 'Expected Output',
      outputTable: toMiniTable(firstEx.outputTable),
      outputText: firstEx.outputText,
      takeaway: firstEx.explanation,
    };
  }

  if (question.modelingSpec) {
    const tables = question.modelingSpec.starterTables || [];
    const dim = tables.find((t) => t.tableType === 'DIM');
    const fact = tables.find((t) => t.tableType === 'FACT');
    return {
      title: `Concrete Grain & Star-Join Trace — ${question.title}`,
      scenario: `Trace how one source event resolves through ${dim?.name || 'dim_entity_scd2'} into ${fact?.name || 'fact_core_events'} without double-counting:`,
      inputLabel: 'Sample Source Entity & Event',
      inputTable: {
        columns: ['entity_id', 'version_window', 'tier', 'event_ts', 'metric_amount'],
        rows: [
          ['E-101', '2025-01-01 .. 2026-03-14', 'Standard', '2026-02-10 09:00', '450.00'],
          ['E-101', '2026-03-15 .. 9999-12-31', 'Enterprise', '2026-04-02 14:20', '780.00'],
        ],
      },
      traceSteps: [
        '1. Declare exact Fact grain first: 1 row per atomic event in the fact table (never mix summary and detail grains).',
        '2. Resolve each event timestamp against `[effective_from, effective_to]` to obtain the exact version Surrogate Key (`entity_sk`), avoiding `is_current = 1` overwrite bugs.',
        '3. Store additive measures in the Fact row (`metric_amount`) and keep ratios/averages computed dynamically at query time.',
      ],
      outputLabel: 'Resulting Dimensional Join Accuracy',
      outputTable: {
        columns: ['entity_id', 'resolved_tier', 'sum_metric_amount'],
        rows: [
          ['E-101', 'Standard (Feb event)', '450.00'],
          ['E-101', 'Enterprise (Apr event)', '780.00'],
        ],
      },
      takeaway: 'Resolving Surrogate Keys cleanly during ETL turns slow BI date-range joins into fast, fan-out-free integer equijoins.',
    };
  }

  if (question.architectureSpec) {
    const comps = question.architectureSpec.recommendedComponents || [
      'Pub/Sub / Kafka',
      'Dataflow / Flink',
      'BigQuery / Iceberg',
      'DLQ & Monitoring',
    ];
    return {
      title: `End-to-End Event Flow Trace — ${question.title}`,
      scenario: 'Trace a single healthy record AND a malformed late record through this architecture:',
      inputLabel: 'Incoming Events (Healthy + Poison Pill + Late Retry)',
      inputText: `Event A: valid payload at t=10:00:00 (2 KB)\nEvent B: corrupt JSON missing schema field (poison pill)\nEvent C: duplicate retry of Event A arriving 8 min later`,
      traceSteps: [
        `Ingress (${comps[0]}): Buffers burst spikes cleanly; Schema Registry passes Event A/C and routes Event B immediately to Dead-Letter Queue without halting consumers.`,
        `Processing (${comps[1] || 'Stream Compute'}): Event-time watermark admits Event C within allowed lateness; deterministic dedup on \`event_id\` drops the duplicate retry.`,
        `Serving (${comps[2] || 'Warehouse/Lakehouse'}): Partitioned by event DATE and clustered on filter keys so analytical dashboards read only relevant blocks.`,
      ],
      outputLabel: 'Guaranteed Pipeline Outcome',
      outputText: `Event A -> Committed once (zero duplicates)\nEvent B -> Quarantined in DLQ with error reason + alert\nEvent C -> Idempotently ignored`,
      takeaway: 'Decoupled transport + DLQ isolation + idempotent sink MERGE ensures neither poison pills nor retries corrupt downstream SLAs.',
    };
  }

  if (question.dsaPattern && DSA_PATTERN_GUIDES[question.dsaPattern]) {
    const pg = DSA_PATTERN_GUIDES[question.dsaPattern];
    return {
      title: `Pattern Trace — ${pg.name}`,
      scenario: `Apply the ${pg.name} pattern (${pg.complexityTemplate.time} time, ${pg.complexityTemplate.space} space) on "${question.title}":`,
      inputLabel: 'Mental Trace Input',
      inputText: `Sample data scaled to N = 5 items -> verify boundary indices, empty input [], and duplicate keys.`,
      traceSteps: [
        `Recognition: ${pg.recognitionSignals[0] || pg.mentalModel}`,
        `Core Rule: ${pg.mentalModel}`,
        `Data Engineering Tie-In: ${pg.dataEngTieIn}`,
      ],
      outputLabel: 'Complexity & Pipeline Target',
      outputText: `Time: ${pg.complexityTemplate.time} | Space: ${pg.complexityTemplate.space}\n${pg.complexityTemplate.note}`,
      takeaway: pg.pitfalls[0] || trackGuide.workedExample.takeaway,
    };
  }

  return trackGuide.workedExample;
}

function buildStepByStep(
  question: Question,
  trackGuide: SelfContainedStudyGuide
): SelfContainedStudyGuide['stepByStep'] {
  const conceptGuide = getConceptGuide(question.concept);
  const patternGuide = question.dsaPattern ? DSA_PATTERN_GUIDES[question.dsaPattern] : undefined;

  if (question.architectureSpec) {
    return {
      intro: `Follow these concrete steps to architect "${question.title}" cleanly:`,
      steps: question.architectureSpec.approachGuide.map((raw, i) => {
        const cleaned = raw.replace(/^\d+\.\s*/, '').trim();
        return {
          title: `Step ${i + 1}`,
          detail: cleaned,
        };
      }),
      patternTitle: `${question.concept} Architecture Pattern`,
      patternCode: conceptGuide.asciiDiagram || conceptGuide.codeExample,
    };
  }

  if (question.modelingSpec) {
    return {
      intro: `Follow Kimball’s step-by-step schema workflow for "${question.title}":`,
      steps: question.modelingSpec.approachGuide.map((raw, i) => {
        const cleaned = raw.replace(/^\d+\.\s*/, '').trim();
        return {
          title: `Step ${i + 1}`,
          detail: cleaned,
        };
      }),
      patternTitle: `${question.concept} Dimensional DDL Pattern`,
      patternCode: conceptGuide.codeExample,
    };
  }

  if (question.conceptualSpec) {
    const isBehavioral = question.trackId === 'behavioral';
    return {
      intro: isBehavioral
        ? 'Deliver a crisp, high-signal STAR+L / CARL response in 5 structured steps:'
        : `Structure your technical explanation of "${question.title}" so an interviewer sees deep systems mastery:`,
      steps: question.conceptualSpec.rubricChecklist.map((signal, i) => ({
        title: `Signal ${i + 1}`,
        detail: signal,
      })),
      patternTitle: isBehavioral ? 'Recommended STAR+L Delivery Outline' : `${question.concept} Core Blueprint`,
      patternCode: question.conceptualSpec.sampleOutline,
    };
  }

  if (patternGuide) {
    return {
      intro: `Use the ${patternGuide.name} mental checklist to solve "${question.title}" cleanly:`,
      steps: [
        {
          title: '1. Confirm Pattern Fit & Complexity Target',
          detail: `${patternGuide.recognitionSignals[0] || patternGuide.mentalModel} Target ${patternGuide.complexityTemplate.time} time and ${patternGuide.complexityTemplate.space} space.`,
        },
        {
          title: '2. Initialize State & Handle Empty / Base Cases',
          detail: 'Check empty/single-element inputs immediately so you never dereference out of bounds or return None unexpectedly.',
        },
        {
          title: '3. Maintain the Core Loop Invariant',
          detail: patternGuide.mentalModel,
        },
        {
          title: '4. Guard Ties, Duplicates & Boundary Conditions',
          detail: patternGuide.pitfalls[0] || 'Trace loop termination (`<` vs `<=`) carefully on a 3-element sample.',
        },
      ],
      patternTitle: `Reusable ${patternGuide.name} Code Template`,
      patternCode: patternGuide.codeTemplate,
    };
  }

  const optimalApproach =
    question.approaches?.find((a) => a.tier === 'Optimized') ||
    question.approaches?.[question.approaches.length - 1];

  if (optimalApproach && optimalApproach.walkthrough.length > 0) {
    const isCuratedSql =
      question.trackId === 'leetcode-sql' || question.trackId === 'neetcode-sql';
    return {
      intro: `Follow these ordered steps for "${question.title}" (${optimalApproach.complexity}):`,
      steps: [
        {
          title: '1. Core Intuition',
          detail: optimalApproach.intuition,
        },
        ...optimalApproach.walkthrough.map((w, idx) => ({
          title: `Step ${idx + 2}`,
          detail: w,
        })),
        {
          title: `Scale & Warehouse Profile`,
          detail: optimalApproach.costProfile,
        },
      ],
      patternTitle: isCuratedSql
        ? `Optimal Reference SQL Pattern (${question.concept})`
        : `${question.concept} Core Pattern`,
      patternCode: isCuratedSql ? optimalApproach.code : conceptGuide.codeExample,
    };
  }

  return trackGuide.stepByStep;
}

function buildProblemEdgeCases(
  question: Question,
  trackGuide: SelfContainedStudyGuide
): SelfContainedStudyGuide['edgeCases'] {
  const conceptGuide = getConceptGuide(question.concept);
  const patternGuide = question.dsaPattern ? DSA_PATTERN_GUIDES[question.dsaPattern] : undefined;
  const blob = [
    question.title,
    question.prompt,
    question.solutionCode || '',
    question.tags.join(' '),
    ...(question.constraints || []),
  ]
    .join(' ')
    .toLowerCase();

  const cases: Array<{ caseTitle: string; whyItBreaks: string; exactRule: string }> = [];
  const seenTitles = new Set<string>();
  const pushUnique = (item: { caseTitle: string; whyItBreaks: string; exactRule: string }) => {
    const key = item.caseTitle.toLowerCase().slice(0, 36);
    if (!seenTitles.has(key)) {
      seenTitles.add(key);
      cases.push(item);
    }
  };

  if (blob.includes('skew') || blob.includes('salt') || blob.includes('broadcast') || blob.includes('spill')) {
    pushUnique({
      caseTitle: 'NULL / sentinel keys or unbounded broadcast blowing executor RAM',
      whyItBreaks: 'Salting or joining without isolating NULL keys funnels all nulls to 1 straggler partition; broadcasting a growing table causes Driver/Executor OOM.',
      exactRule: 'Filter/isolate NULL keys before joining, verify broadcast table size < threshold, or use 2-stage salted aggregation.',
    });
  }

  if (blob.includes('nullif') || blob.includes('ctr') || blob.includes('pct') || blob.includes('ratio') || blob.includes('division')) {
    pushUnique({
      caseTitle: 'Zero denominator & integer division truncation',
      whyItBreaks: 'Dividing by 0 crashes queries, while `2 / 3` truncates to `0` instead of `0.67` in SQLite/Postgres.',
      exactRule: 'Always multiply numerators by `100.0` (or `1.0`) and wrap denominators with `NULLIF(denom, 0)`.',
    });
  }

  if (blob.includes('left join') || blob.includes('zero-impression') || blob.includes('cancelled')) {
    pushUnique({
      caseTitle: 'Filtering optional right-table rows in WHERE after a LEFT JOIN',
      whyItBreaks: 'Checking `WHERE right.status = "COMPLETED"` drops rows where `right` is NULL, silently breaking LEFT JOIN.',
      exactRule: 'Place right-table filters inside the `ON` clause or inside a pre-filtered CTE before joining.',
    });
  }

  if (blob.includes('not in') || blob.includes('not exists') || blob.includes('anti-join')) {
    pushUnique({
      caseTitle: 'NULL values inside `NOT IN (...)` subqueries',
      whyItBreaks: 'A single NULL inside `NOT IN` evaluates the predicate to UNKNOWN for every row, returning 0 results.',
      exactRule: 'Always use `NOT EXISTS` or `LEFT JOIN ... WHERE right.id IS NULL`.',
    });
  }

  if (blob.includes('scd') || blob.includes('effective_from') || blob.includes('point-in-time')) {
    pushUnique({
      caseTitle: 'Using `is_current = 1` or overlapping SCD2 windows',
      whyItBreaks: '`is_current = 1` erases historical tiers on past orders, while overlapping intervals multiply fact rows.',
      exactRule: 'Join with `order_ts >= effective_from AND order_ts <= effective_to` and store open rows as `9999-12-31`.',
    });
  }

  if (question.constraints) {
    for (const c of question.constraints.slice(0, 2)) {
      pushUnique({
        caseTitle: `Constraint Guardrail: ${c}`,
        whyItBreaks: 'Ignoring stated bounds or duplicate/null inputs leads to wrong answers or timeouts under scale.',
        exactRule: `Verify your logic explicitly satisfies: ${c}`,
      });
    }
  }

  if (patternGuide) {
    for (const pitfall of patternGuide.pitfalls) {
      pushUnique({
        caseTitle: `${patternGuide.shortLabel} Trap`,
        whyItBreaks: pitfall,
        exactRule: 'Dry-run a 2-element and empty `[]` input trace before submitting.',
      });
    }
  }

  for (const pitfall of conceptGuide.pitfalls.slice(0, 2)) {
    pushUnique({
      caseTitle: `${question.concept} Pitfall`,
      whyItBreaks: pitfall,
      exactRule: 'Double-check your join keys, partition filters, and boundary null handling.',
    });
  }

  for (const fallback of trackGuide.edgeCases) {
    if (cases.length >= 5) break;
    pushUnique(fallback);
  }

  return cases.slice(0, 5);
}

export function getProblemStudyGuide(question: Question): SelfContainedStudyGuide {
  const trackGuide = getTrackStudyGuide(question.trackId);
  const conceptGuide = getConceptGuide(question.concept);
  const patternGuide = question.dsaPattern ? DSA_PATTERN_GUIDES[question.dsaPattern] : undefined;

  const combinedTextBlob = [
    question.title,
    question.prompt,
    question.concept,
    question.dsaPattern || '',
    question.tags.join(' '),
    question.solutionCode || '',
    question.starterCode || '',
    ...(question.constraints || []),
    ...(question.approaches?.flatMap((a) => [a.name, a.intuition, a.code, ...a.walkthrough]) || []),
    question.architectureSpec?.scenario || '',
    question.architectureSpec?.task || '',
    question.modelingSpec?.businessContext || '',
    question.conceptualSpec?.scenario || '',
  ].join(' \n ');

  const titlePromptBlob = `${question.title}\n${question.prompt}`;
  const titlePromptLower = titlePromptBlob.toLowerCase();

  const titleMatchedGlossary = matchGlossaryTermsForText(titlePromptBlob, 18, {
    title: question.title,
    language: question.language,
    trackId: question.trackId,
  });
  const fullMatchedGlossary = matchGlossaryTermsForText(combinedTextBlob, 14, {
    title: question.title,
    language: question.language,
    trackId: question.trackId,
  });
  const datasetCards = getDatasetTermCards(question.datasetId);

  const glossaryTerms: StudyGuideTermDetail[] = [];
  const usedTermNames = new Set<string>();
  const addTerm = (item: StudyGuideTermDetail) => {
    const norm = item.term.toLowerCase();
    if (!usedTermNames.has(norm)) {
      usedTermNames.add(norm);
      const dims = resolveFiveDimensions(item);
      glossaryTerms.push({
        ...item,
        ...dims,
      });
    }
  };
  const addGlossaryById = (id: string) => {
    const found = STUDY_GUIDE_GLOSSARY.find((g) => g.id === id);
    if (found) addTerm(found);
  };

  for (const dc of datasetCards) addTerm(dc);

  if (question.customDataset) {
    addTerm({
      term: `Schema Tables: ${question.customDataset.tablePreviewNames.join(', ')}`,
      category: 'Problem Dataset & Grain',
      plainMeaning: `Runnable in-browser SQLite dataset "${question.customDataset.name}" with live table preview and deterministic seed rows.`,
      howToUse: `Inspect the column names in the Schema tab before writing joins or WHERE predicates so zero column mismatches occur.`,
      whatItIs: `Problem-specific relational schema (${question.customDataset.tablePreviewNames.join(', ')}) seeded for "${question.title}".`,
      whyUsed: 'Lets you verify exact join keys, NULL edge cases, and output column ordering against live SQLite rows.',
      whatIsUsed: `Tables: ${question.customDataset.tablePreviewNames.join(', ')} inside SQLite test runner.`,
      howUsed: 'Review the Schema tab columns first, verify primary/foreign keys, then compose CTEs incrementally.',
      whereUsed: 'Inside the live SQL workspace for this exact problem.',
      tradeOff: 'SQLite uses dynamic typing and lacks `QUALIFY`—use CTE + `WHERE` when writing portable window filters.',
    });
  }

  addTerm({
    term: conceptGuide.name,
    category: `Core Concept (${conceptGuide.category})`,
    plainMeaning: conceptGuide.summary,
    howToUse: conceptGuide.mentalModel,
    whatItIs: conceptGuide.summary,
    whyUsed: conceptGuide.internals[0] || conceptGuide.mentalModel,
    whatIsUsed: conceptGuide.internals[1] || `${conceptGuide.name} (${question.tags.slice(0, 3).join(', ')})`,
    howUsed: conceptGuide.mentalModel,
    whereUsed: `Production ${conceptGuide.category} pipelines and real interview assessments involving ${question.tags.slice(0, 3).join(', ') || conceptGuide.name}.`,
    tradeOff: conceptGuide.tradeOffs[0]
      ? `${conceptGuide.tradeOffs[0].optionA} vs ${conceptGuide.tradeOffs[0].optionB}: ${conceptGuide.tradeOffs[0].whenToChoose}`
      : conceptGuide.pitfalls[0],
  });

  if (patternGuide) {
    addTerm({
      term: `${patternGuide.name} Pattern (${patternGuide.complexityTemplate.time})`,
      category: 'Algorithm Pattern',
      plainMeaning: patternGuide.mentalModel,
      howToUse: `${patternGuide.recognitionSignals[0] || ''} Real DE pipeline use: ${patternGuide.dataEngTieIn}`,
      whatItIs: `${patternGuide.name}: ${patternGuide.mentalModel}`,
      whyUsed: `Targets ${patternGuide.complexityTemplate.time} time and ${patternGuide.complexityTemplate.space} space (${patternGuide.complexityTemplate.note}).`,
      whatIsUsed: `Signals: ${patternGuide.recognitionSignals.slice(0, 2).join('; ')}`,
      howUsed: patternGuide.mentalModel,
      whereUsed: `LeetNeet / DSA interviews & real DE systems: ${patternGuide.dataEngTieIn}`,
      tradeOff: patternGuide.pitfalls[0] || 'Check empty, single-element, and duplicate inputs before coding.',
    });
  }

  // Tier 1: Direct Title + Prompt term guarantees (never evicted)
  const injectDirectFoundationalTerms = (textLower: string) => {
    if (
      /\b(watermark\w*|event[- ]time|ingestion[- ]time|processing[- ]time|allowed lateness|late event\w*|late arrival\w*|data semantics|exactly[- ]once|at[- ]least[- ]once|at[- ]most[- ]once)\b/.test(
        textLower
      )
    ) {
      addGlossaryById('data-semantics');
      addGlossaryById('event-time');
      addGlossaryById('ingestion-time');
      addGlossaryById('processing-time');
      addGlossaryById('watermarks-allowed-lateness');
    }
    if (/\bskew\w*\b/.test(textLower)) addGlossaryById('key-skew');
    if (/\bsalt(?:ed|ing)?\b/.test(textLower)) addGlossaryById('salting');
    if (/\bbroadcast\b/.test(textLower)) addGlossaryById('broadcast-join');
    if (
      /\bstraggler\w*\b/.test(textLower) ||
      (question.language === 'pyspark' && /\b(skew\w*|salt(?:ed|ing)?)\b/.test(textLower))
    ) {
      addGlossaryById('broadcast-join');
      addGlossaryById('key-skew');
      addGlossaryById('salting');
    }
    if (/\b(dedup\w*|idempoten\w*)\b/.test(textLower)) {
      addGlossaryById('idempotency-dedup');
    }
    if (/\b(delta processing|delta mode|processing mode|incremental|autoloader|insert_overwrite|is_incremental|delta lake|delta table|merge into)\b/.test(textLower)) {
      addGlossaryById('delta-processing-mode');
    }
    if (/\bpaginat\w*|\b(cursor|keyset|page_token)\b/.test(textLower)) {
      addGlossaryById('pagination');
    }
    if (/\b(scd\s*(?:type\s*)?2|slowly changing|effective_from|effective_to)\b/.test(textLower)) {
      addGlossaryById('scd-type-2');
    }
    if (/\b(backpressure|dead[- ]letter|dlq|maxoffsetspertrigger)\b/.test(textLower)) {
      addGlossaryById('backpressure-dlq');
    }
    if (/\bzero[- ]copy\b|\bshallow clone\b/.test(textLower)) {
      addGlossaryById('zero-copy-cloning');
    }
    if (/\btime[- ]travel\b|\bversion as of\b|\btimestamp as of\b/.test(textLower)) {
      addGlossaryById('time-travel-snapshots');
    }
    if (/\b(change data capture|cdc|debezium)\b/.test(textLower)) {
      addGlossaryById('cdc-change-data-capture');
    }
    if (/\bpartition(?:ing|ed|s)?\b/.test(textLower)) {
      addGlossaryById('table-partitioning');
    }
    if (/\b(recursive cte|with recursive|ctes?)\b/.test(textLower)) {
      addGlossaryById('cte-with-recursive');
    }
    if (/\bcompact(?:ion|ing)?\b/.test(textLower)) {
      addGlossaryById('small-file-compaction');
    }
    if (/\bshard(?:ing|ed|s)?\b/.test(textLower)) {
      addGlossaryById('sharding-partition-routing');
    }
    if (/\bbloom\s*filter\w*\b/.test(textLower)) {
      addGlossaryById('bloom-filter-index');
    }
    if (/\bphoton\b/.test(textLower)) {
      addGlossaryById('photon-vectorized-engine');
    }
    if (/\bunity catalog\b/.test(textLower)) {
      addGlossaryById('unity-catalog-governance');
    }
    if (/\bsnowpipe\b/.test(textLower)) {
      addGlossaryById('snowpipe-streaming');
    }
    if (/\b(pii|gdpr|masking|row-level security|row access policy|tokenization)\b/.test(textLower)) {
      addGlossaryById('pii-governance-masking');
    }
  };

  injectDirectFoundationalTerms(titlePromptLower);
  for (const tmg of titleMatchedGlossary) {
    addTerm(tmg);
  }

  // Tier 2: Companion terms from tags/code/approaches (bounded so card lists stay focused)
  const lowerBlob = combinedTextBlob.toLowerCase();
  if (
    /\b(watermark\w*|event time|ingestion time|processing time|allowed lateness|late event\w*|late arrival\w*|kafka|pubsub|pub\/sub|dataflow|flink|structured streaming|exactly-once|at-least-once)\b/.test(
      lowerBlob
    ) &&
    glossaryTerms.length < 13
  ) {
    addGlossaryById('data-semantics');
    addGlossaryById('event-time');
    addGlossaryById('ingestion-time');
    addGlossaryById('processing-time');
    addGlossaryById('watermarks-allowed-lateness');
  }
  if (
    question.language === 'pyspark' &&
    /\b(skew\w*|salt(?:ed|ing)?|broadcast|straggler\w*)\b/.test(lowerBlob) &&
    glossaryTerms.length < 13
  ) {
    addGlossaryById('broadcast-join');
    addGlossaryById('key-skew');
    addGlossaryById('salting');
  }

  for (const mg of fullMatchedGlossary) {
    if (glossaryTerms.length >= 14) break;
    addTerm(mg);
  }

  for (const tg of trackGuide.glossaryTerms) {
    if (glossaryTerms.length >= 9) break;
    addTerm(tg);
  }

  const datasetObj =
    question.customDataset || (question.datasetId ? DATASETS[question.datasetId] : undefined);
  const domainHook = datasetObj
    ? `Uses the "${datasetObj.name}" tables (${datasetObj.tablePreviewNames.join(', ')}) to simulate real production warehouse queries.`
    : question.architectureSpec
    ? question.architectureSpec.scenario
    : question.modelingSpec
    ? question.modelingSpec.businessContext
    : `${trackGuide.bigPicture.whyItMatters}`;

  return {
    id: `problem-${question.id}`,
    kind: 'problem',
    badgeLabel: `${question.leetcodeNumber ? `LC #${question.leetcodeNumber} · ` : ''}Problem #${String(question.number).padStart(3, '0')} Study Guide · ${question.concept}`,
    title: `Study Guide for This Problem — ${question.title}`,
    subtitle: `${question.company} · ${question.difficulty} · Every term, clause, step, worked trace, and edge case explained right here.`,
    bigPicture: {
      summary: `${conceptGuide.summary} ${
        patternGuide ? `Algorithmically, this problem applies the "${patternGuide.name}" pattern: ${patternGuide.mentalModel}` : ''
      }`.trim(),
      whyItMatters: `${domainHook} Topics covered: ${question.tags.join(', ')}.`,
      coreMentalModel: patternGuide
        ? `${conceptGuide.mentalModel} Target complexity: ${patternGuide.complexityTemplate.time} time, ${patternGuide.complexityTemplate.space} space.`
        : conceptGuide.mentalModel,
    },
    glossaryTerms,
    stepByStep: buildStepByStep(question, trackGuide),
    workedExample: buildWorkedExample(question, trackGuide),
    edgeCases: buildProblemEdgeCases(question, trackGuide),
  };
}
