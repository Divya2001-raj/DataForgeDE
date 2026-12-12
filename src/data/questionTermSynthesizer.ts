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
      const cols = ctx.columnNames.slice(0, 3).join('`, `');
      const outPart = ctx.outputColStr ? ` to produce \`${ctx.outputColStr}\`` : '';
      problemContextNote = ` Here: apply it on \`${ctx.tableNames.slice(0, 2).join('`, `')}\` (${cols ? `\`${cols}\`` : 'key columns'})${outPart}.`;
    }
  } else if (ctx.exampleInputStr && ctx.exampleOutputStr && !howLow.includes(ctx.exampleInputStr.slice(0, 15).toLowerCase())) {
    problemContextNote = ` Here: trace \`${ctx.exampleInputStr}\` turning into \`${ctx.exampleOutputStr}\`.`;
  } else if (question.architectureSpec?.recommendedComponents?.length && !howLow.includes(question.architectureSpec.recommendedComponents[0].toLowerCase())) {
    const comps = question.architectureSpec.recommendedComponents.slice(0, 3).join(' -> ');
    if (comps) {
      problemContextNote = ` Here: wire across (${comps}).`;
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
  const tableText = ctx.tableNames.length > 0 ? `\`${ctx.tableNames.slice(0, 2).join('`, `')}\`` : 'the input table';
  const colText = ctx.columnNames.length > 0 ? `\`${ctx.columnNames.slice(0, 3).join('`, `')}\`` : 'the key columns';
  const sampleNote = ctx.sampleRowStr ? ` (e.g. \`${ctx.sampleRowStr}\`)` : '';

  // 0. S2 & H3 Spatial Indexing / Hexagon / Hilbert Curve / ST_CONTAINS
  if (/\b(s2|h3|spatial|geospatial|hexagon|hilbert|st_contains|st_dwithin|k-ring|kring|grid)\b/.test(low)) {
    return {
      term: termTitle,
      category: `Spatial Indexing (${ctx.domainLabel})`,
      fromScratch:
        `Imagine dividing a paper map into numbered grid stickers: S2 uses nested spherical squares along a Hilbert zig-zag line and H3 uses equal-distance honeycombs so nearby GPS coordinates share matching 64-bit integer IDs.`,
      plainMeaning: `Converts 2D coordinates in ${tableText} into integer cell IDs so proximity lookups run as fast hash joins instead of scanning every pair.`,
      howToUse: `Bucket points to S2/H3 cell IDs, expand target zones with neighbor k-rings (Filter), then refine exact geodesic distance with ST_DISTANCE (Refine).`,
      whatItIs: `Discrete global grid spatial index for "${termTitle}" over ${tableText}.`,
      whyUsed: `Eliminates O(N x M) spherical distance cross-joins and clusters nearby geo points in storage.`,
      whatIsUsed: `H3_LATLNG_TO_CELL(lat, lon, res) + UNNEST(H3_GRID_DISK(cell, k)) / ST_DWITHIN(geog_a, geog_b, meters)`,
      howUsed: `Index ${tableText} coordinates on ${colText}${sampleNote}, equijoin on matching cell IDs, and verify exact distance once.`,
      whereUsed: `Ride-sharing dispatch, surge zones, geofencing, and BigQuery CLUSTER BY GEOGRAPHY.`,
      tradeOff: `Busy city centers cause hot-cell partition skew unless salted or subdivided at finer resolution.`,
    };
  }

  // 1. Utilization / Rate / Ratio / Percentage Spike / MoM / YoY Delta
  if (/\b(utilization|ratio|percentage|rate|spike|delta|mom|yoy|growth|variance)\b/.test(low)) {
    return {
      term: termTitle,
      category: `Metric Rule (${ctx.domainLabel})`,
      fromScratch:
        `Like comparing busy tables out of total tables at a cafe, "${termTitle}" turns raw counts into a fair percentage or change rate across groups of different sizes.`,
      plainMeaning: `Normalizes counts or spend in ${tableText} into a percentage, ratio, or period-over-period change.`,
      howToUse: `Compute numerator and denominator totals per group first, multiply by \`100.0\`, and guard division with \`NULLIF(..., 0)\`.`,
      whatItIs: `Normalized ratio metric for "${termTitle}" over ${tableText}.`,
      whyUsed: `Prevents small and large groups from being compared unfairly and stops divide-by-zero errors.`,
      whatIsUsed: `ROUND(100.0 * SUM(CASE WHEN cond THEN 1 ELSE 0 END) / NULLIF(COUNT(*), 0), 2)`,
      howUsed: `Group ${tableText} by your entity key, compute totals on ${colText}${sampleNote}, and divide once at the end.`,
      whereUsed: `KPI scorecards, SLA reliability dashboards, and FinOps alerts.`,
      tradeOff: `Never average pre-computed row percentages (\`AVG(pct)\`) or divide without \`NULLIF(..., 0)\`.`,
    };
  }

  // 2. Streaks / Consecutive Days / Gaps & Islands
  if (/\b(streak|consecutive|gaps|islands|session|timeout|inactivity)\b/.test(low)) {
    return {
      term: termTitle,
      category: `Sequence Pattern (${ctx.domainLabel})`,
      fromScratch:
        `Picture circling workout days on a calendar: "${termTitle}" checks consecutive steps by comparing each row to the previous one or subtracting sequential row numbers so unbroken runs share one group ID.`,
      plainMeaning: `Detects unbroken consecutive runs or time-gap breaks across ordered rows in ${tableText}.`,
      howToUse: `Deduplicate same-day/same-time rows first, sort by \`(entity_id, ts)\`, then use \`LAG()\` or \`date - ROW_NUMBER()\`.`,
      whatItIs: `Ordered sequence grouping for "${termTitle}".`,
      whyUsed: `Finds streaks in one clean window scan instead of slow nested self-joins.`,
      whatIsUsed: `ROW_NUMBER() OVER (PARTITION BY entity_id ORDER BY event_date) / LAG(ts) OVER (...)`,
      howUsed: `Partition ${tableText} by entity, sort by ${colText}${sampleNote}, and start a new streak whenever the sequence breaks.`,
      whereUsed: `Daily active streaks, sessionization, and outage windows.`,
      tradeOff: `Duplicate timestamps or duplicate dates break \`date - ROW_NUMBER()\` unless deduplicated first.`,
    };
  }

  // 3. Point-in-Time / Validity Window / Historical Attribution / Tier Spend
  if (/\b(point-in-time|validity|tier|historical|effective|snapshot|first-touch|last-touch|attribution)\b/.test(low)) {
    return {
      term: termTitle,
      category: `Historical Accuracy (${ctx.domainLabel})`,
      fromScratch:
        `Like checking someone’s old passport address at the date they flew last year instead of today’s address, "${termTitle}" matches each event strictly to what was valid at that moment.`,
      plainMeaning: `Joins each event in ${tableText} only to historical state active at or before the event timestamp.`,
      howToUse: `Match \`event_ts BETWEEN effective_from AND effective_to\` instead of \`is_current = 1\`.`,
      whatItIs: `Time-bounded historical lookup for "${termTitle}".`,
      whyUsed: `Stops newer upgrades or future clicks from stealing credit for past transactions.`,
      whatIsUsed: `JOIN dim ON fact.id = dim.id AND fact.event_ts >= dim.effective_from AND fact.event_ts <= dim.effective_to`,
      howUsed: `Link ${tableText} using ${colText}${sampleNote} within valid time bounds${ctx.outputColStr ? ` to return \`${ctx.outputColStr}\`` : ''}.`,
      whereUsed: `Subscription tier analytics, ML backfills, and marketing attribution.`,
      tradeOff: `Never filter \`is_current = 1\` when computing past historical metrics.`,
    };
  }

  // 4. Ingestion / Parsing / Serialization / Streaming Buffer / Multi-GB
  if (/\b(ingestion|parser|parsing|serialize|jsonl|ndjson|stream|streaming|buffer|loader|chunk|pipeline|backfill)\b/.test(low)) {
    return {
      term: termTitle,
      category: `Pipeline Processing (${ctx.domainLabel})`,
      fromScratch:
        `Like unloading boxes onto a conveyor belt one parcel at a time instead of dumping 10,000 boxes onto one desk, "${termTitle}" processes records in bounded chunks so memory stays flat.`,
      plainMeaning: `Moves incoming records incrementally for "${termTitle}" without exhausting RAM or dropping bad rows.`,
      howToUse: `Stream lazily with generators or bounded micro-batches and route corrupt records to a quarantine log.`,
      whatItIs: `Bounded-memory ingestion pattern for "${termTitle}".`,
      whyUsed: `Large files and streams exceed single-node RAM and always include occasional malformed rows.`,
      whatIsUsed: `yield record / batch checkpointing / dead-letter quarantine`,
      howUsed: `Process input row-by-row${ctx.exampleInputStr ? ` (turning \`${ctx.exampleInputStr}\` into \`${ctx.exampleOutputStr}\`)` : ''} with flat memory.`,
      whereUsed: `Multi-GB log parsers, event consumers, and incremental cloud loaders.`,
      tradeOff: `Tiny batch sizes cut RAM usage but trigger too many tiny disk commits—size batches cleanly.`,
    };
  }

  // 5. Behavioral / Leadership / Consulting Scenarios
  if (question.trackId === 'behavioral') {
    return {
      term: termTitle,
      category: 'Leadership & Consulting Scenario',
      fromScratch:
        `Like a pilot walking a crew through a calm flight decision: align on facts first, explain what you personally owned around "${termTitle}", and back it up with concrete outcomes.`,
      plainMeaning: `Demonstrates your real-world judgment, communication, and ownership around "${termTitle}".`,
      howToUse: `Share one concrete STAR+L example using "I" for your decisions plus a measurable impact.`,
      whatItIs: `Behavioral engineering judgment around ${termTitle}.`,
      whyUsed: `Panels look for calm trade-off reasoning and personal ownership rather than vague team slogans.`,
      whatIsUsed: `STAR+L (Situation, Task, Action, Result + Lesson Learned)`,
      howUsed: `Spend ~15% on context, ~60% on the actions and trade-offs you drove for ${termTitle}, and ~25% on results.`,
      whereUsed: `Leadership, stakeholder alignment, and Staff DE interviews.`,
      tradeOff: `Saying "we always communicate well" without a real project story and metrics loses credibility.`,
    };
  }

  // 6. DSA / LeetNeet Specific Problem Concept Card
  if (question.trackId === 'leetneet' || question.trackId === 'dsa') {
    const pg = question.dsaPattern ? DSA_PATTERN_GUIDES[question.dsaPattern] : undefined;
    const patName = pg?.shortLabel || 'Optimal Invariant';
    const analogy =
      pg?.mentalModel ||
      `organize items once with the right helper structure so you never loop back twice.`;
    return {
      term: termTitle,
      category: `Problem Mechanics (${patName})`,
      fromScratch: `Picture solving "${ctx.cleanTitle}" by hand on index cards: ${analogy.charAt(0).toLowerCase()}${analogy.slice(1)}`,
      plainMeaning: ctx.cleanPrompt || `Core rule for "${ctx.cleanTitle}" running in ${pg?.complexityTemplate.time || 'optimal'} time.`,
      howToUse: `Track only the minimal state needed per step and test empty, 1-item, and duplicate cases first.`,
      whatItIs: `Algorithmic rule for "${termTitle}" using ${patName}.`,
      whyUsed: `Avoids slow nested loops that time out on large inputs.`,
      whatIsUsed: `${patName} · ${pg?.complexityTemplate.time || 'O(N)'} time · ${pg?.complexityTemplate.space || 'O(N)'} space`,
      howUsed: `Trace sample inputs${ctx.exampleInputStr ? ` (\`${ctx.exampleInputStr}\` -> \`${ctx.exampleOutputStr}\`)` : ''} step-by-step verifying each update.`,
      whereUsed: `Coding interviews and high-throughput streaming/ETL jobs.`,
      tradeOff: pg?.pitfalls[0] || `Double-check off-by-one bounds, empty inputs, and duplicate values.`,
    };
  }

  // 7. SQL / Data Modeling Specific Problem Concept Card (Prompt + Schema Grounded!)
  if (question.language === 'sql' || question.datasetId || question.workspaceType === 'modeling') {
    return {
      term: termTitle,
      category: `Query Rule (${ctx.domainLabel})`,
      fromScratch:
        `Imagine sorting receipts on a desk for "${ctx.cleanTitle}": pick the right table (${tableText}), filter valid rows, group cleanly on ${colText}, and watch for blank values.`,
      plainMeaning: ctx.exampleExplanation || ctx.cleanPrompt || `Applies "${termTitle}" cleanly across ${tableText}.`,
      howToUse: `Lock down what one output row represents before writing joins or aggregations on ${colText}.`,
      whatItIs: `Problem rule for "${termTitle}" over ${tableText}.`,
      whyUsed: `Defining grain and edge rules first prevents duplicate join fan-outs and wrong zero counts.`,
      whatIsUsed: `CTE + SELECT ${ctx.outputColStr || 'target_cols'} FROM ${ctx.tableNames[0] || 'table'}`,
      howUsed: `Read sample values in ${tableText}${sampleNote}, apply ${ctx.exampleExplanation || 'filters and grouping'}, and sort predictably.`,
      whereUsed: `Production analytics reporting and "${ctx.cleanTitle}".`,
      tradeOff: `Forgetting \`NULL\` checks, tie-breakers, or \`LEFT JOIN\` zero rows silently skews totals.`,
    };
  }

  // 8. System Design / Cloud / PySpark / General DE Problem Concept Card (Prompt + Component Grounded!)
  const archComps = question.architectureSpec?.recommendedComponents?.slice(0, 3).join(' -> ');
  return {
    term: termTitle,
    category: `System Mechanism (${ctx.domainLabel})`,
    fromScratch:
      `Imagine designing "${termTitle}" like a city bridge: plan how traffic enters cleanly, absorbs rush-hour bursts without stalling, and recovers safely if one lane closes.`,
    plainMeaning: ctx.cleanPrompt || `Core mechanism handling "${termTitle}" inside "${ctx.cleanTitle}".`,
    howToUse: archComps
      ? `Trace data across (${archComps}), calling out bottlenecks, retries, and cost controls.`
      : `Trace inputs, failure modes, memory bounds, and idempotency for "${termTitle}".`,
    whatItIs: `Architecture mechanism for "${termTitle}" at scale.`,
    whyUsed: `Prevents data loss, runaway cloud cost, and stalls during traffic spikes.`,
    whatIsUsed: archComps || `${ctx.domainLabel} pipeline guardrails`,
    howUsed: `Map data flow${archComps ? ` (${archComps})` : ''} for "${ctx.cleanTitle}" and handle skew, retries, and SLAs.`,
    whereUsed: `${ctx.domainLabel} production pipelines and design interviews.`,
    tradeOff: `Adding extra components raises on-call complexity—keep the simplest setup meeting the SLA.`,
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

  const tryAddPhrase = (rawChunk: string, maxTotal: number) => {
    if (alreadyTerms.length + results.length >= maxTotal) return;
    const cleaned = cleanTitleChunk(rawChunk);
    if (!cleaned) return;
    const words = cleaned.toLowerCase().split(/[^a-z0-9_]+/).filter((w) => w.length >= 3);
    if (words.length === 0) return;

    const uncoveredCount = words.filter((w) => !coveredWords.has(w)).length;
    if (uncoveredCount === 0 && alreadyTerms.length + results.length >= 2) return;

    const termTitle = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
    if (usedLower.has(termTitle.toLowerCase())) return;

    usedLower.add(termTitle.toLowerCase());
    words.forEach((w) => coveredWords.add(w));
    results.push(synthesizeConceptCard(termTitle, question, ctx));
  };

  // 1. Prioritize concepts shown in the question header (question.concept) so header topics are never skipped
  if (question.concept) {
    const conceptParts = question.concept.split(/\s*(?:&|,|\/|\+|vs\.?)\s*/i);
    for (const part of conceptParts) {
      tryAddPhrase(part, 6);
    }
  }

  // 2. Cover uncovered phrases from the question title
  const rawChunks = ctx.cleanTitle
    .replace(/^(Tell me about a time you|Describe how you|How do you|Architect|Design|Build|Implement|Optimize|Tune|Mitigate|Debug|Resolve|Resolving|Handling|Handle|Configuring|Building|Detect|Compute|Calculate|Find|Select|Show|Return|Track|Write|Evaluate|Eliminate|Reconstruct|Audit|Group|Filter|Rank)\s+/i, '')
    .split(/\s*(?:[:&+,|()\/]|->)\s*|\s+(?:vs\.?|versus|using|with|when|for|across|over|from|without|between|whose|whenever|against|respecting|avoiding|within|under|matching|during|into|via|as|and|or|to|in|on|of)\s+/i);

  for (const chunk of rawChunks) {
    tryAddPhrase(chunk, 6);
  }

  // 3. DSA Complexity Budget Card when problem is short & needs >= 2–3 focused cards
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
          `Like searching a huge phone book with an index instead of checking every pair of pages, aiming for \`${pg.complexityTemplate.time}\` keeps execution instant on large inputs.`,
        plainMeaning: `Solves "${ctx.cleanTitle}" within ${pg.complexityTemplate.time} runtime and ${pg.complexityTemplate.space} memory.`,
        howToUse: `${pg.complexityTemplate.note} Apply ${pg.shortLabel}: ${pg.mentalModel}`,
        whatItIs: `Optimal complexity target for "${ctx.cleanTitle}".`,
        whyUsed: `Brute-force loops time out once inputs grow past tens of thousands of items.`,
        whatIsUsed: `${pg.shortLabel} · ${pg.complexityTemplate.time} time · ${pg.complexityTemplate.space} space`,
        howUsed: `${pg.mentalModel}${ctx.exampleInputStr ? ` Trace \`${ctx.exampleInputStr}\` -> \`${ctx.exampleOutputStr}\`.` : ''}`,
        whereUsed: `Coding interviews and large-scale Python/DE pipelines.`,
        tradeOff: pg.pitfalls[0] || `Verify empty inputs, 1-element lists, and duplicate values.`,
      });
    }
  }

  // 4. Meaningful non-noise tag card for uncovered header/prompt tags
  if (alreadyTerms.length + results.length < 4) {
    const meaningfulTags = question.tags.filter((t) => !NOISE_TAGS.has(t.trim().toLowerCase()));
    for (const tag of meaningfulTags) {
      if (alreadyTerms.length + results.length >= 4) break;
      tryAddPhrase(tag, 4);
    }
  }

  return results;
}
