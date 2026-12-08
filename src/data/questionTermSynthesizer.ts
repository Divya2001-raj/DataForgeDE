import { Question } from '../types/platform';
import { DATASETS } from './datasets';
import { DSA_PATTERN_GUIDES } from './dsaPatterns';
import { extractDatasetPreviewFromSql } from '../utils/datasetPreviewExtractor';
import { resolveFiveDimensions, StudyGuideTermDetail } from './studyGuideGlossary';

export interface QuestionContextSnapshot {
  cleanTitle: string;
  cleanPrompt: string;
  domainLabel: string;
  tableNames: string[];
  columnNames: string[];
  sampleRowStr: string;
  outputColStr: string;
  exampleInputStr: string;
  exampleOutputStr: string;
  exampleExplanation: string;
  solutionHint: string;
}

const NOISE_TAGS = new Set([
  'google', 'meta', 'amazon', 'stripe', 'netflix', 'airbnb', 'uber', 'aws', 'gcp',
  'internals', 'pb-scale', 'classic db', 'sql 50', 'neetcode sql', 'data engineering',
  'architecture', 'system design', 'python 3', 'python etl', 'sql', 'pyspark',
  'spark sql', 'warehouse tuning', 'analytics', 'leadership', 'modeling', 'dataops',
  'genai', 'ml features', 'geospatial', 'snowflake', 'databricks', 'bigquery',
  'microsoft', 'apple', 'shopify', 'doordash', 'instacart', 'spotify', 'confluent',
  'flink', 'linkedin', 'reddit', 'openai', 'anthropic', 'palantir', 'adobe',
  'salesforce', 'cloudera', 'teradata', 'azure', 'walmart', 'lyft', 'pinterest',
  'robinhood', 'coinbase', 'tiktok', 'oracle',
]);

export function extractQuestionContext(
  question: Question,
  cleanPrompt: string,
  hasAuthenticSol: boolean
): QuestionContextSnapshot {
  const cleanTitle = question.title
    .replace(/^\d+\.\s*/, '')
    .replace(/\(NeetCode[^)]*\)/gi, '')
    .trim();

  const domainLabel = (() => {
    if (question.trackId === 'behavioral') return 'Engineering Leadership & Communication';
    if (question.language === 'sql' || question.datasetId) return 'SQL & Analytics';
    if (question.language === 'pyspark') return 'PySpark & Distributed Processing';
    if (question.trackId === 'leetneet' || question.trackId === 'dsa') return 'Algorithms & Data Structures';
    if (question.workspaceType === 'modeling') return 'Data Modeling';
    if (question.workspaceType === 'architecture') return 'Data Architecture';
    if (question.trackId === 'genai') return 'Generative AI & RAG';
    if (question.trackId === 'mlfeatures') return 'ML Feature Engineering';
    if (question.trackId === 'geospatial') return 'Geospatial Pipelines';
    return 'Data Engineering';
  })();

  const tableNames: string[] = [];
  const columnNames: string[] = [];
  let sampleRowStr = '';

  const datasetObj = question.customDataset || (question.datasetId ? DATASETS[question.datasetId] : undefined);
  if (datasetObj) {
    const previews = extractDatasetPreviewFromSql(datasetObj);
    for (const tbl of previews.slice(0, 3)) {
      if (!tableNames.includes(tbl.tableName)) tableNames.push(tbl.tableName);
      for (const col of tbl.columns) {
        if (!columnNames.includes(col.name) && columnNames.length < 10) {
          columnNames.push(col.name);
        }
      }
      if (!sampleRowStr && tbl.sampleRows?.length > 0) {
        sampleRowStr = tbl.columns
          .slice(0, 4)
          .map((c, idx) => `${c.name}=${String(tbl.sampleRows[0][idx] ?? 'NULL')}`)
          .join(', ');
      }
    }
  }

  if (question.modelingSpec?.starterTables) {
    for (const st of question.modelingSpec.starterTables.slice(0, 3)) {
      if (!tableNames.includes(st.name)) tableNames.push(st.name);
      for (const col of st.columns.slice(0, 4)) {
        if (!columnNames.includes(col.name) && columnNames.length < 10) {
          columnNames.push(col.name);
        }
      }
    }
  }

  const ex0 = question.examples?.[0];
  if (ex0?.inputTable) {
    const tName = ex0.inputTable.tableName.replace(/\s*\([^)]*\)\s*/g, '').trim();
    if (tName && !tableNames.includes(tName)) tableNames.unshift(tName);
    for (const col of ex0.inputTable.columns) {
      if (!columnNames.includes(col) && columnNames.length < 10) {
        columnNames.push(col);
      }
    }
    if (!sampleRowStr && ex0.inputTable.rows?.length > 0) {
      sampleRowStr = ex0.inputTable.columns
        .slice(0, 4)
        .map((c, idx) => `${c}=${String(ex0.inputTable!.rows[0][idx] ?? 'NULL')}`)
        .join(', ');
    }
  }

  const outputColStr = ex0?.outputTable?.columns?.slice(0, 5).join(', ') || '';
  const exampleInputStr = ex0?.inputText ? ex0.inputText.replace(/\s+/g, ' ').trim().slice(0, 95) : '';
  const exampleOutputStr = ex0?.outputText ? ex0.outputText.replace(/\s+/g, ' ').trim().slice(0, 75) : '';
  const exampleExplanation = ex0?.explanation?.trim() || '';

  let solutionHint = '';
  if (hasAuthenticSol && question.solutionCode) {
    const lines = question.solutionCode
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('--') && !l.startsWith('#'));
    solutionHint = lines.slice(0, 3).join(' ').replace(/\s+/g, ' ').slice(0, 120);
  }

  return {
    cleanTitle,
    cleanPrompt,
    domainLabel,
    tableNames,
    columnNames,
    sampleRowStr,
    outputColStr,
    exampleInputStr,
    exampleOutputStr,
    exampleExplanation,
    solutionHint,
  };
}

export function contextualizeTermForQuestion(
  item: StudyGuideTermDetail,
  question: Question,
  ctx: QuestionContextSnapshot
): StudyGuideTermDetail {
  const dims = resolveFiveDimensions(item);
  // Don't re-append if it's already a schema card or already mentions the question's specific tables/columns
  if (item.category.includes('Schema') || dims.howUsed.includes('In this problem:')) {
    return { ...item, ...dims };
  }

  let problemContextNote = '';
  const howLow = dims.howUsed.toLowerCase();

  if (ctx.tableNames.length > 0 && (question.language === 'sql' || question.datasetId || question.workspaceType === 'modeling')) {
    const unmentionedTable = ctx.tableNames.find((t) => !howLow.includes(t.toLowerCase()));
    if (unmentionedTable) {
      const cols = ctx.columnNames.slice(0, 4).join('`, `');
      const rowPart = ctx.sampleRowStr ? ` (e.g. row \`${ctx.sampleRowStr}\`)` : '';
      const outPart = ctx.outputColStr ? ` to produce \`${ctx.outputColStr}\`` : '';
      problemContextNote = ` In this problem: apply it over \`${ctx.tableNames.slice(0, 2).join('`, `')}\` using \`${cols}\`${rowPart}${outPart}.`;
    }
  } else if (ctx.exampleInputStr && ctx.exampleOutputStr && !howLow.includes(ctx.exampleInputStr.slice(0, 15).toLowerCase())) {
    problemContextNote = ` In this problem: trace input \`${ctx.exampleInputStr}\` turning into \`${ctx.exampleOutputStr}\`.`;
  } else if (question.architectureSpec?.recommendedComponents?.length && !howLow.includes(question.architectureSpec.recommendedComponents[0].toLowerCase())) {
    const comps = question.architectureSpec.recommendedComponents.slice(0, 3).join(' -> ');
    if (comps) {
      problemContextNote = ` In this problem: wire this cleanly across the pipeline path (${comps}).`;
    }
  }

  if (!problemContextNote) {
    return { ...item, ...dims };
  }

  return {
    ...item,
    ...dims,
    howUsed: `${dims.howUsed}${problemContextNote}`,
  };
}

function buildSynonymCoverageSet(terms: StudyGuideTermDetail[]): Set<string> {
  const covered = new Set<string>();
  const addWords = (text: string) => {
    for (const w of text.toLowerCase().split(/[^a-z0-9_]+/)) {
      if (w.length >= 2) covered.add(w);
    }
  };
  for (const t of terms) {
    addWords(t.term);
    const low = t.term.toLowerCase();
    if (low.includes('h3') || low.includes('s2') || low.includes('gis')) {
      ['h3', 's2', 'gis', 'spatial', 'geospatial', 'hexagon', 'hexagons'].forEach((w) => covered.add(w));
    }
    if (low.includes('scd')) {
      ['scd', 'scd2', 'slowly', 'changing', 'dimension', 'validity', 'effective_from', 'effective_to'].forEach((w) =>
        covered.add(w)
      );
    }
    if (low.includes('rrf') || low.includes('reciprocal rank')) {
      ['rrf', 'reciprocal', 'rank', 'fusion', 'hybrid'].forEach((w) => covered.add(w));
    }
    if (low.includes('dbt')) {
      ['dbt', 'incremental', 'insert_overwrite', 'manifest'].forEach((w) => covered.add(w));
    }
    if (low.includes('rag')) {
      ['rag', 'retrieval', 'grounded', 'grounding'].forEach((w) => covered.add(w));
    }
    if (low.includes('utilization') || low.includes('ratio')) {
      ['utilization', 'ratio', 'percentage', 'rate'].forEach((w) => covered.add(w));
    }
    if (low.includes('star+l')) {
      ['star', 'star+l', 'behavioral', 'ownership'].forEach((w) => covered.add(w));
    }
    if (low.includes('spark') || low.includes('pyspark')) {
      ['pyspark', 'spark'].forEach((w) => covered.add(w));
    }
  }
  return covered;
}

const VAGUE_OR_FRAG_WORDS = new Set([
  'data', 'pipeline', 'pipelines', 'platform', 'data platform', 'system', 'scalable',
  'production', 'enterprise', 'global', 'real-time', 'realtime', 'large', 'table',
  'tables', 'query', 'queries', 'solution', 'approach', 'products', 'customers',
  'users', 'orders', 'employees', 'elements', 'array', 'string', 'strings',
  'numbers', 'handling', 'applying', 'a data team', 'your data team', 'client',
  'stakeholder', 'time', 'snowflake', 'bigquery', 'databricks', 'microsoft', 'azure',
  'google', 'aws', 'gcp', 'safely', 'during migration', 'val', 'space', 'number',
  'day', 'city', 'drivers', 'product', 'container', 'economy', 'pattern', 'cost',
  'metrics', 'sum', 'hybrid', 'standard', 'search', 'median', 'gaps', 'filter',
  'prod', 'sql', 'python', 'pyspark', 'streaming', 'delta', '000', '2016',
]);

function cleanTitleChunk(raw: string): string {
  let s = raw
    .replace(/^[-–—:;,.\s]+|[-–—:;,.\s]+$/g, '')
    .replace(/^(?:and|or|a|an|the|your|our|each|all|two|one|with|for|using|during|via|applying|handling|implementing|resolving|building)\s+/i, '')
    .replace(/\s+(?:safely|cleanly|properly|effectively)$/i, '')
    .trim();
  if (!s || /^\d+$/.test(s)) return '';
  if (s.length < 3 || s.split(/\s+/).length > 6) return '';
  if (VAGUE_OR_FRAG_WORDS.has(s.toLowerCase())) return '';
  return s;
}

function synthesizeConceptCard(
  termTitle: string,
  question: Question,
  ctx: QuestionContextSnapshot
): StudyGuideTermDetail {
  const low = termTitle.toLowerCase();
  const promptLow = ctx.cleanPrompt.toLowerCase();
  const combinedLow = `${low} ${promptLow}`;
  const tableText = ctx.tableNames.length > 0 ? `\`${ctx.tableNames.slice(0, 2).join('`, `')}\`` : 'the input table';
  const colText = ctx.columnNames.length > 0 ? `\`${ctx.columnNames.slice(0, 4).join('`, `')}\`` : 'the key and metric columns';
  const sampleNote = ctx.sampleRowStr ? ` (for instance, \`${ctx.sampleRowStr}\`)` : '';

  // 1. Utilization / Rate / Ratio / Percentage Spike / MoM / YoY Delta
  if (/\b(utilization|ratio|percentage|rate|spike|delta|mom|yoy|growth|variance)\b/.test(low)) {
    return {
      term: termTitle,
      category: `Metric Rule (${ctx.domainLabel})`,
      fromScratch:
        `Imagine a pizza delivery shop comparing Tuesday vs Monday or busy drivers vs total drivers: you can’t compare raw numbers fairly when totals differ, so "${termTitle}" divides one clear part by its baseline (and subtracts or divides carefully with \`100.0 *\` and \`NULLIF(..., 0)\`).`,
      plainMeaning: `How "${termTitle}" turns raw counts or spend in ${tableText} into a normalized percentage, ratio, or period-over-period change.`,
      howToUse: `Compute exact totals per group first, promote numerators with \`100.0 *\` to avoid integer division, and protect the denominator using \`NULLIF(..., 0)\`.`,
      whatItIs: `A normalized comparison metric measuring "${termTitle}" across ${tableText} using ${colText}.`,
      whyUsed: `Prevents big vs. small groups (or quiet days vs. busy days) from misleading readers and prevents crashes when a baseline denominator equals zero.`,
      whatIsUsed: `\`SUM(CASE WHEN ...)\`, \`LAG()\` (for period-over-period deltas), \`100.0 * numerator / NULLIF(denominator, 0)\`, and \`ROUND(..., 2)\`.`,
      howUsed: `Group ${tableText} by your target key, calculate raw numerator and denominator over ${colText}${sampleNote}, divide once at the end, and handle \`NULL\` baselines with \`COALESCE\`.`,
      whereUsed: `KPI scorecards, SLA reliability dashboards, cloud FinOps spike alerts, and mobility utilization analytics.`,
      tradeOff: `Never average pre-computed row percentages (\`AVG(pct)\`) or divide without \`NULLIF(..., 0)\`—both silently distort metrics or crash on 0 totals.`,
    };
  }

  // 2. Streaks / Consecutive Days / Gaps & Islands
  if (/\b(streak|consecutive|gaps|islands|session|timeout|inactivity)\b/.test(low)) {
    return {
      term: termTitle,
      category: `Sequence Pattern (${ctx.domainLabel})`,
      fromScratch:
        `Picture marking days you went jogging on a wall calendar (` +
        `Mon, Tue, Wed — skip Thu — Fri, Sat` +
        `): "${termTitle}" checks each event against the previous row (\`LAG\`) or subtracts sequential row numbers so unbroken streaks stay grouped cleanly.`,
      plainMeaning: `Detects unbroken consecutive runs or time-gap boundaries across ordered events for each entity in ${tableText}.`,
      howToUse: `Deduplicate duplicate dates/timestamps per entity first, sort deterministically by \`(entity_id, ts)\`, and apply \`LAG()\` or \`date - ROW_NUMBER()\`.`,
      whatItIs: `Time-ordered sequence grouping for "${termTitle}" tracking adjacent steps or inactivity breaks.`,
      whyUsed: `Self-joining every row to every other row slows down quadratically (\`O(N^2)\`)—window ordering finds streaks in a single clean scan.`,
      whatIsUsed: `\`ROW_NUMBER() OVER (PARTITION BY ... ORDER BY ...)\`, \`LAG()\`, and date difference arithmetic.`,
      howUsed: `Partition ${tableText} by entity key, order strictly over ${colText}${sampleNote}, and start a new streak/session whenever the gap exceeds your threshold.`,
      whereUsed: `Daily active user streaks, 30-minute clickstream sessions, and service outage duration tracking.`,
      tradeOff: `Two events on the exact same date break \`date - ROW_NUMBER()\` unless you deduplicate to one row per entity-day first.`,
    };
  }

  // 3. Point-in-Time / Validity Window / Historical Attribution / Tier Spend
  if (/\b(point-in-time|validity|tier|historical|effective|snapshot|first-touch|last-touch|attribution)\b/.test(low)) {
    return {
      term: termTitle,
      category: `Historical Accuracy (${ctx.domainLabel})`,
      fromScratch:
        `Think of checking someone’s passport address AT THE DATE they took a flight last year—not their new apartment address today. "${termTitle}" matches each fact timestamp against the dimension or touchpoint that was actually active at that exact moment.`,
      plainMeaning: `Ensures "${termTitle}" joins each event in ${tableText} strictly to historical state valid at or before the event’s timestamp.`,
      howToUse: `Filter \`attr_ts <= event_ts\` or containment \`event_ts BETWEEN effective_from AND effective_to\`—never filter \`is_current = 1\` on past analytics.`,
      whatItIs: `Time-bounded join logic guaranteeing past metrics reflect historical state rather than today’s overwritten values.`,
      whyUsed: `Prevents today’s tier upgrades or future ad clicks from retroactively stealing credit for older transactions.`,
      whatIsUsed: `Range containment joins (\`>=\` and \`<=\`), \`ASOF JOIN\`, or \`ROW_NUMBER()\` ordered chronologically.`,
      howUsed: `Connect ${tableText} on the entity key AND timestamp bounds using ${colText}${sampleNote}${ctx.outputColStr ? `, returning \`${ctx.outputColStr}\`` : ''}.`,
      whereUsed: `Subscription tier revenue, ML feature backfills, and marketing channel attribution.`,
      tradeOff: `Inequality range joins scan wider than simple key equijoins unless clustered or resolved to versioned surrogate keys during ETL.`,
    };
  }

  // 4. Ingestion / Parsing / Serialization / Streaming Buffer / Multi-GB
  if (/\b(ingestion|parser|parsing|serialize|jsonl|ndjson|stream|streaming|buffer|loader|chunk|pipeline|backfill)\b/.test(low)) {
    return {
      term: termTitle,
      category: `Pipeline Processing (${ctx.domainLabel})`,
      fromScratch:
        `Imagine unpacking delivery boxes at a loading dock one parcel at a time onto a conveyor belt instead of dumping 10,000 boxes onto your small office desk until the floor collapses. "${termTitle}" moves records incrementally in bounded batches or streams with safe error handling.`,
      plainMeaning: `Processes incoming records incrementally for "${termTitle}" without blowing up RAM or losing malformed/late items.`,
      howToUse: `Stream rows lazily (generators / micro-batches / partitioned files), validate schema types early, and isolate corrupt lines into a quarantine/DLQ log.`,
      whatItIs: `Bounded-memory, fault-tolerant data ingestion workflow for "${termTitle}".`,
      whyUsed: `Production files and event streams exceed single-machine RAM and always contain occasional malformed records or network retries.`,
      whatIsUsed: `Lazy iterators (\`yield\`), checkpointed offsets, bounded batches, and quarantine/DLQ error paths.`,
      howUsed: `Process records step-by-step from input to output${ctx.exampleInputStr ? ` (e.g., turning \`${ctx.exampleInputStr}\` into \`${ctx.exampleOutputStr}\`)` : ''}, keeping memory flat regardless of total file size.`,
      whereUsed: `Multi-GB NDJSON/CSV parsers, Kafka/PubSub consumers, and incremental cloud ingestion.`,
      tradeOff: `Tiny batch sizes reduce memory pressure at the cost of extra disk/network commit calls—batch writes cleanly in healthy chunks.`,
    };
  }

  // 5. Behavioral / Leadership / Consulting Scenarios
  if (question.trackId === 'behavioral') {
    return {
      term: termTitle,
      category: 'Leadership & Consulting Scenario',
      fromScratch:
        `Think of how a seasoned pilot or doctor walks someone through a tough moment calmly: first listen and align on facts, explain what **you personally** decided around "${termTitle}", and back it up with real before/after results.`,
      plainMeaning: `How you navigated "${termTitle}" in a real project—balancing technical constraints, clear stakeholder communication, and personal accountability.`,
      howToUse: `Pick one authentic STAR+L story centered on "${termTitle}", use "I" (not vague "we") for your specific decisions, and share one measurable result + lesson learned.`,
      whatItIs: `Real-world engineering judgment and collaboration competency focused on ${termTitle}.`,
      whyUsed: `Google and senior Data Engineering panels test whether you lead calmly through conflict, uncertainty, and trade-offs rather than just coding alone.`,
      whatIsUsed: `STAR+L storytelling, trade-off comparisons (cost vs. latency vs. risk), and blameless follow-up guardrails.`,
      howUsed: `Spend ~15% setting context for ${termTitle}, ~60% explaining your concrete actions and why you rejected alternatives, and ~25% on impact metrics.`,
      whereUsed: `Google Googleyness rounds, Cloud Engineer discovery panels, and Staff DE interviews.`,
      tradeOff: `Giving generic textbook rules ("I always communicate well") without naming a specific real story scores low—always anchor in one true example.`,
    };
  }

  // 6. DSA / LeetNeet Specific Problem Concept Card
  if (question.trackId === 'leetneet' || question.trackId === 'dsa') {
    const pg = question.dsaPattern ? DSA_PATTERN_GUIDES[question.dsaPattern] : undefined;
    const patName = pg?.shortLabel || 'Optimal Invariant';
    const analogy =
      pg?.mentalModel ||
      `Think of organizing items once with the right helper structure so you never loop back over everything twice.`;
    return {
      term: termTitle,
      category: `Problem Mechanics (${patName})`,
      fromScratch: `Picture solving "${ctx.cleanTitle}" by hand on index cards first: ${analogy.charAt(0).toLowerCase()}${analogy.slice(1)}`,
      plainMeaning: ctx.cleanPrompt || `Core rule inside "${ctx.cleanTitle}": compute the answer cleanly in ${pg?.complexityTemplate.time || 'linear/log'} time without redundant loops.`,
      howToUse: `Identify what state you need to track per element (${pg?.mentalModel || 'hash lookup, window, heap, or pointer'}), and trace empty/1-item/duplicate cases first.`,
      whatItIs: `The algorithmic rule of "${termTitle}" implemented cleanly using the ${patName} pattern.`,
      whyUsed: `Brute-force nested loops check too many redundant pairs and time out on large inputs (` +
        `${pg?.complexityTemplate.time || 'optimal runtime'} keeps execution fast).`,
      whatIsUsed: `${patName} (${pg?.complexityTemplate.time || 'O(N)'} time, ${pg?.complexityTemplate.space || 'O(N)'} space).`,
      howUsed: `Walk through sample inputs${ctx.exampleInputStr ? ` like \`${ctx.exampleInputStr}\` -> \`${ctx.exampleOutputStr}\`` : ''} one step at a time verifying every update condition.`,
      whereUsed: `Coding interviews and high-speed streaming/ETL deduplication, ordering, and graph scheduling.`,
      tradeOff: pg?.pitfalls[0] || `Double-check off-by-one bounds, empty inputs, and duplicate values before submitting.`,
    };
  }

  // 7. SQL / Data Modeling Specific Problem Concept Card (Prompt + Schema Grounded!)
  if (question.language === 'sql' || question.datasetId || question.workspaceType === 'modeling') {
    return {
      term: termTitle,
      category: `Query Rule (${ctx.domainLabel})`,
      fromScratch:
        `Imagine sorting paper receipts on a desk for "${ctx.cleanTitle}": first line up the right folder (${tableText}), keep only valid receipts, group matching rows carefully on ${colText}, and check edge cases like blank fields or zero totals.`,
      plainMeaning: ctx.exampleExplanation || ctx.cleanPrompt || `Applies the business rule for "${termTitle}" across ${tableText}.`,
      howToUse: `Verify the grain (what one output row represents), inspect ${colText}${sampleNote}, and test edge cases like \`NULL\` values or zero-match outer joins.`,
      whatItIs: `Problem-specific calculation/structural rule for "${termTitle}" over ${tableText}.`,
      whyUsed: `Writing out the exact grain and edge rules for "${termTitle}" upfront stops fan-out joins, dropped zero-count groups, and wrong tie ordering.`,
      whatIsUsed: `Structured CTEs, exact join keys over ${tableText}${ctx.outputColStr ? `, projecting \`${ctx.outputColStr}\`` : ''}.`,
      howUsed: `Read sample values in ${tableText}${sampleNote}, confirm ${ctx.exampleExplanation || 'filter placement and grouping grain'}, and sort deterministically.`,
      whereUsed: `Production analytics reporting and SQL/Modeling problem solving for "${ctx.cleanTitle}".`,
      tradeOff: `Skipping \`NULL\`, tie-breaker, or zero-match checks produces clean-looking tables with silently wrong numbers.`,
    };
  }

  // 8. System Design / Cloud / PySpark / General DE Problem Concept Card (Prompt + Component Grounded!)
  const archComps = question.architectureSpec?.recommendedComponents?.slice(0, 3).join(' -> ');
  return {
    term: termTitle,
    category: `System Mechanism (${ctx.domainLabel})`,
    fromScratch:
      `Imagine designing "${termTitle}" for a busy city bridge: you cannot just guess traffic flows—you plan how data enters cleanly, handles sudden rush-hour bursts without stalling, and recovers automatically if one lane closes.`,
    plainMeaning: ctx.cleanPrompt || `The core engineering mechanism handling "${termTitle}" inside "${ctx.cleanTitle}".`,
    howToUse: archComps
      ? `Trace data step-by-step across (${archComps}), calling out bottleneck limits, retry safety, and cost trade-offs around "${termTitle}".`
      : `Trace inputs, failure modes, memory/shuffle bounds, and idempotency guarantees around "${termTitle}".`,
    whatItIs: `Targeted architectural/processing component addressing "${termTitle}" at scale.`,
    whyUsed: `Deliberately engineering "${termTitle}" prevents silent data loss, runaway cloud bills, and slow bottlenecks under 10x traffic bursts.`,
    whatIsUsed: archComps || `${ctx.domainLabel} safeguards tailored for "${termTitle}".`,
    howUsed: `Start from clear volume & latency requirements in "${ctx.cleanTitle}", map the data flow${archComps ? ` (${archComps})` : ''}, and address skew, late data, and cost controls.`,
    whereUsed: `Production ${ctx.domainLabel.toLowerCase()} pipelines and senior engineering design interviews.`,
    tradeOff: `Pick the simplest design that meets your actual SLA—adding unnecessary moving parts raises on-call burden and cost.`,
  };
}

export function buildTailoredUncoveredTerms(
  question: Question,
  cleanPrompt: string,
  alreadyTerms: StudyGuideTermDetail[],
  ctx: QuestionContextSnapshot
): StudyGuideTermDetail[] {
  const results: StudyGuideTermDetail[] = [];
  const usedLower = new Set(alreadyTerms.map((t) => t.term.toLowerCase()));
  const coveredWords = buildSynonymCoverageSet(alreadyTerms);

  const rawChunks = ctx.cleanTitle
    .replace(/^(Tell me about a time you|Describe how you|How do you|Architect|Design|Build|Implement|Optimize|Tune|Mitigate|Debug|Resolve|Resolving|Handling|Handle|Configuring|Building|Detect|Compute|Calculate|Find|Select|Show|Return|Track|Write|Evaluate|Eliminate|Reconstruct|Audit|Group|Filter|Rank)\s+/i, '')
    .split(/\s*(?:[:&+,|()\/]|->)\s*|\s+(?:vs\.?|versus|using|with|when|for|across|over|from|without|between|whose|whenever|against|respecting|avoiding|within|under|matching|during|into|via|as|and|or|to|in|on|of)\s+/i);

  for (const chunk of rawChunks) {
    if (alreadyTerms.length + results.length >= 6) break;
    const cleaned = cleanTitleChunk(chunk);
    if (!cleaned) continue;

    const words = cleaned.toLowerCase().split(/[^a-z0-9_]+/).filter((w) => w.length >= 3);
    if (words.length === 0) continue;

    const uncoveredCount = words.filter((w) => !coveredWords.has(w)).length;
    if (uncoveredCount === 0 && alreadyTerms.length + results.length >= 2) continue;

    const termTitle = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
    if (usedLower.has(termTitle.toLowerCase())) continue;

    usedLower.add(termTitle.toLowerCase());
    words.forEach((w) => coveredWords.add(w));
    results.push(synthesizeConceptCard(termTitle, question, ctx));
  }

  // DSA Complexity Budget Card when problem is short & needs >= 2–3 focused cards
  if (
    alreadyTerms.length + results.length < 3 &&
    question.dsaPattern &&
    DSA_PATTERN_GUIDES[question.dsaPattern]
  ) {
    const pg = DSA_PATTERN_GUIDES[question.dsaPattern];
    const compTerm = `Time & Space Target (${pg.complexityTemplate.time} / ${pg.complexityTemplate.space})`;
    if (!usedLower.has(compTerm.toLowerCase())) {
      usedLower.add(compTerm.toLowerCase());
      results.push({
        term: compTerm,
        category: 'Algorithm Efficiency',
        fromScratch:
          `Imagine searching a 100,000-page phone book: checking pairs back-and-forth takes 10 billion steps (\`O(N^2)\` timeout!), while aiming for \`${pg.complexityTemplate.time}\` finishes in a fraction of a second.`,
        plainMeaning: `Solving "${ctx.cleanTitle}" cleanly within ${pg.complexityTemplate.time} runtime and ${pg.complexityTemplate.space} extra memory.`,
        howToUse: `${pg.complexityTemplate.note} Apply ${pg.shortLabel}: ${pg.mentalModel}`,
        whatItIs: `Optimal performance target (${pg.complexityTemplate.time} runtime, ${pg.complexityTemplate.space} memory) for "${ctx.cleanTitle}".`,
        whyUsed: `Brute-force nested loops exceed interview time limits when inputs scale past 50,000 items.`,
        whatIsUsed: `${pg.shortLabel} (${pg.complexityTemplate.time} time, ${pg.complexityTemplate.space} space).`,
        howUsed: `${pg.mentalModel}${ctx.exampleInputStr ? ` Test directly on \`${ctx.exampleInputStr}\` -> \`${ctx.exampleOutputStr}\`.` : ''}`,
        whereUsed: `Technical coding interviews and memory-bounded Python/DE streams (${pg.dataEngTieIn}).`,
        tradeOff: pg.pitfalls[0] || `Verify empty inputs, 1-element lists, and negative/duplicate values.`,
      });
    }
  }

  // Meaningful non-noise tag card ONLY for tags truly uncovered, using rich synthesis (no "Mastering X" boilerplate!)
  if (alreadyTerms.length + results.length < 3) {
    const meaningfulTags = question.tags.filter((t) => !NOISE_TAGS.has(t.trim().toLowerCase()));
    for (const tag of meaningfulTags) {
      if (alreadyTerms.length + results.length >= 3) break;
      const cleaned = cleanTitleChunk(tag);
      if (!cleaned) continue;
      const words = cleaned.toLowerCase().split(/[^a-z0-9_]+/).filter((w) => w.length >= 2);
      if (words.every((w) => coveredWords.has(w))) continue;
      if (usedLower.has(cleaned.toLowerCase())) continue;

      usedLower.add(cleaned.toLowerCase());
      words.forEach((w) => coveredWords.add(w));
      results.push(synthesizeConceptCard(tag, question, ctx));
    }
  }

  return results;
}
