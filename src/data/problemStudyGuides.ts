import { Question } from '../types/platform';
import { getConceptGuide } from './concepts';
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
import { extractDatasetPreviewFromSql } from '../utils/datasetPreviewExtractor';

const BOILERPLATE_PROMPT_RE =
  /\.\s+(Implement a clean|Walk through the underlying|Design a scalable|Design the Fact|Structure your response)[\s\S]*$/i;

export function stripPromptBoilerplate(prompt: string): string {
  return prompt.replace(BOILERPLATE_PROMPT_RE, '').trim();
}

const SHARED_STUB_SIGNATURES = [
  'def solve(events):\n    seen = set()',
  'SELECT\n  p.team,\n  b.service,',
  'SELECT\n  c.customer_id,\n  c.full_name,\n  c.tier',
  'def transform(rows):\n    latest = {}',
  'class Solution:\n    def solve(self, nums):',
  'WITH dedup_imp AS (\n  SELECT DISTINCT event_id, user_id, campaign_id, event_ts, cost_micros',
  'SELECT\n  r.query_id,',
  'SELECT\n  z.city,\n  z.zone_name,',
];

export function isAuthenticSolution(question: Question): boolean {
  const sol = (question.solutionCode || '').trim();
  if (!sol) return false;
  if (
    question.customDataset ||
    question.trackId === 'leetcode-sql' ||
    question.trackId === 'neetcode-sql' ||
    question.trackId === 'leetneet' ||
    /^sql-1\d\d$/.test(question.id)
  ) {
    return true;
  }
  return !SHARED_STUB_SIGNATURES.some((sig) => sol.startsWith(sig));
}

const NOISE_TAGS = new Set([
  'google',
  'meta',
  'amazon',
  'stripe',
  'netflix',
  'airbnb',
  'uber',
  'aws',
  'gcp',
  'internals',
  'pb-scale',
  'classic db',
  'sql 50',
  'neetcode sql',
  'data engineering',
  'architecture',
  'system design',
  'python 3',
  'python etl',
  'sql',
  'pyspark',
  'spark sql',
  'warehouse tuning',
  'analytics',
  'leadership',
  'modeling',
  'dataops',
  'genai',
  'ml features',
  'geospatial',
  'snowflake',
  'databricks',
  'bigquery',
  'microsoft',
  'apple',
  'shopify',
  'doordash',
  'instacart',
  'spotify',
  'confluent',
  'flink',
  'linkedin',
  'reddit',
  'openai',
  'anthropic',
  'palantir',
  'adobe',
  'salesforce',
  'cloudera',
  'teradata',
  'azure',
  'walmart',
  'lyft',
  'pinterest',
  'robinhood',
  'coinbase',
  'tiktok',
  'oracle',
]);

function getMeaningfulTags(question: Question): string[] {
  return question.tags.filter((t) => !NOISE_TAGS.has(t.trim().toLowerCase()));
}

function buildQuestionSchemaCards(
  question: Question,
  cleanPrompt: string,
  hasAuthenticSol: boolean
): StudyGuideTermDetail[] {
  const cards: StudyGuideTermDetail[] = [];

  if (question.customDataset) {
    const tables = extractDatasetPreviewFromSql(question.customDataset);
    for (const tbl of tables.slice(0, 2)) {
      const colNames = tbl.columns.map((c) => `\`${c.name}\` (${c.type})`);
      cards.push({
        term: `Table Schema: ${tbl.tableName}`,
        category: 'Problem Schema & Columns',
        plainMeaning: `The \`${tbl.tableName}\` table holds ${tbl.columns.length} columns: ${colNames.join(', ')}.`,
        howToUse: `Check each column name and sample value in Table Schemas before writing your query so your column names and filters match exactly.`,
        whatItIs: `Input table \`${tbl.tableName}\` used directly in "${question.title}", storing columns ${tbl.columns.map((c) => c.name).join(', ')}.`,
        whyUsed:
          'Knowing what each row in this table represents prevents wrong joins, missing NULL checks, or reading the wrong flag column.',
        whatIsUsed: `Columns: ${colNames.join(', ')}.`,
        howUsed:
          tbl.columns.length >= 2
            ? `Inspect the key column (\`${tbl.columns[0].name}\`) and the filter/metric columns (\`${tbl.columns.slice(1).map((c) => c.name).join('`, `')}\`) with the sample rows.`
            : `Inspect \`${tbl.columns[0]?.name || 'id'}\` and verify filter values against sample rows.`,
        whereUsed: `Inside the SQL query you write for "${question.title}".`,
        tradeOff:
          'Never assume a column has no `NULL` values or duplicates unless the prompt guarantees uniqueness or `NOT NULL`.',
      });
    }
    return cards;
  }

  const relevanceBlob = [
    question.title,
    cleanPrompt,
    hasAuthenticSol ? question.solutionCode || '' : '',
  ]
    .join(' ')
    .toLowerCase();

  const promptRelevanceBlob = `${question.title} ${cleanPrompt}`.toLowerCase();

  // Only emit dataset-specific column/metric cards when the question ACTUALLY uses those columns/metrics
  if (
    question.datasetId === 'ecommerce_orders' &&
    /\b(?:effective_from|effective_to|is_current|scd|tier history|tier progression|point-in-time)\b/.test(
      promptRelevanceBlob
    )
  ) {
    cards.push({
      term: 'customers SCD2 Columns (`effective_from`, `effective_to`, `is_current`)',
      category: 'Problem Schema & Columns',
      plainMeaning:
        'Each customer can have multiple rows in `customers` showing when they held each tier (`effective_from` to `effective_to`), plus `is_current` marking only their newest row.',
      howToUse:
        'Match historical `orders.order_ts` inside `[c.effective_from, c.effective_to]`—never filter `is_current = 1` when totaling past spend!',
      whatItIs:
        'History-tracking validity window columns (`effective_from`, `effective_to`, `is_current`) on the `customers` dimension table.',
      whyUsed:
        'Stops a customer’s latest tier upgrade from falsely claiming credit for older orders placed under an earlier tier.',
      whatIsUsed: '`o.order_ts >= c.effective_from AND o.order_ts <= c.effective_to`.',
      howUsed:
        'Join `orders` to `customers` on `customer_id` AND date range containment rather than `is_current = 1`.',
      whereUsed: 'Point-in-time tier spend and historical cohort queries on `customers` & `orders`.',
      tradeOff:
        'Range joins scan more broadly at query time than Surrogate Key equijoins—resolve `_sk` during ETL in production.',
    });
  } else if (
    question.datasetId === 'ad_events_stream' &&
    /\b(?:ad_impressions|ad_clicks|ctr|cost_micros|event_id|campaign)\b/.test(relevanceBlob)
  ) {
    cards.push({
      term: 'Ad Telemetry Schema (`ad_impressions`, `ad_clicks`, `cost_micros`)',
      category: 'Problem Schema & Metric',
      plainMeaning:
        '`ad_impressions` can contain duplicate retries sharing the same `event_id`; `cost_micros` stores ad spend in millionths of a dollar (`cost_micros / 1e6 = $`).',
      howToUse:
        'Deduplicate `ad_impressions` on `event_id` BEFORE counting impressions or joining `ad_clicks`, and use `LEFT JOIN` so 0-click campaigns stay visible.',
      whatItIs:
        'Ad event schema tracking impressions, clicks, and micro-dollar costs (`1 USD = 1,000,000 micros`).',
      whyUsed:
        'Prevents mobile SDK retry duplicates from inflating impression counts and prevents integer truncation on spend/CTR math.',
      whatIsUsed: '`ROW_NUMBER() OVER (PARTITION BY event_id ...)` (or `DISTINCT`), `cost_micros / 1e6`, `100.0 * clicks / NULLIF(impressions, 0)`.',
      howUsed:
        'Deduplicate `ad_impressions` and `ad_clicks` in separate CTEs before joining `campaigns`.',
      whereUsed: 'Ad-tech campaign spend, budget pacing, and CTR reporting queries.',
      tradeOff:
        'Joining raw un-deduplicated impressions directly to clicks creates M:N row multiplication.',
    });
  } else if (
    question.datasetId === 'rideshare_trips' &&
    /\b(?:h3_index|fare_usd|zones|trips|rideshare|cancelled)\b/.test(relevanceBlob)
  ) {
    cards.push({
      term: 'Rideshare Schema (`zones`, `trips`, `h3_index`, `fare_usd`)',
      category: 'Problem Schema & Metric',
      plainMeaning:
        '`zones` and `trips` connect through hexagon cell ID `h3_index`. Cancelled trips still live in `trips` with `fare_usd = 0.0`, which pulls `AVG(fare_usd)` down unless filtered.',
      howToUse:
        'Put `t.status = "COMPLETED"` inside the `LEFT JOIN ... ON` condition (or a CTE) so quiet zones with 0 rides still show cleanly.',
      whatItIs:
        'Mobility trip and spatial zone schema linked by `h3_index` with trip status states (`COMPLETED`, `CANCELLED`).',
      whyUsed:
        'Keeps $0 cancelled trips out of fare averages without accidentally hiding zero-trip zones.',
      whatIsUsed: '`zones LEFT JOIN trips ON z.h3_index = t.h3_index AND t.status = "COMPLETED"`.',
      howUsed:
        'Filter completed status inside `ON` or a pre-filtered CTE rather than the outer `WHERE` clause.',
      whereUsed: 'City zone fare averages, surge heatmaps, and driver utilization metrics.',
      tradeOff:
        'Airport/downtown `h3_index` cells receive way more rows than suburbs—watch for join skew at cluster scale.',
    });
  } else if (
    question.datasetId === 'cloud_billing_usage' &&
    /\b(?:bytes_billed|gcp_billing_export|cost_usd|billing|sandbox project|dev budget|top-spend)\b/.test(
      relevanceBlob
    )
  ) {
    cards.push({
      term: 'Billing Export Columns (`bytes_billed`, `cost_usd`, `project_id`)',
      category: 'Problem Schema & FinOps',
      plainMeaning:
        '`bytes_billed` stores raw bytes scanned (e.g., 540,000,000,000 bytes). Dividing by integer `1000000000` can cut off decimals, while float `1e9` gives exact GB.',
      howToUse:
        'Group usage by `project_id` or `team`, sum bytes first, and divide by `1e9` (`ROUND(SUM(bytes_billed) / 1e9, 2)`).',
      whatItIs:
        'Cloud billing telemetry columns tracking per-job bytes scanned and dollar charges.',
      whyUsed:
        'Avoids integer truncation and exposes expensive unpartitioned scans by team and service.',
      whatIsUsed: '`ROUND(SUM(bytes_billed) / 1e9, 2)` and `LEFT JOIN projects USING (project_id)`.',
      howUsed:
        'Sum raw bytes BEFORE dividing so small queries don’t lose precision individually.',
      whereUsed: 'BigQuery chargeback reports and FinOps cost audits.',
      tradeOff:
        'Keep zero-usage projects visible with `LEFT JOIN` + `COALESCE(..., 0.0)`.',
    });
  } else if (
    question.datasetId === 'imagery_ops_telemetry' &&
    /\b(valid_tiles|expected_tiles|corrupt_tiles|freshness_lag|used_bi_engine|tile_ingestion_runs)\b/.test(
      relevanceBlob
    )
  ) {
    cards.push({
      term: 'Imagery Ops SLIs (`freshness_lag_min`, `valid_tiles`, `used_bi_engine`)',
      category: 'Problem Schema & SLIs',
      plainMeaning:
        'Measures raster pipeline health: how many minutes late tiles landed (`freshness_lag_min`), % of expected tiles valid (`valid_tiles / expected_tiles`), and whether Looker queries hit BI Engine RAM cache (`used_bi_engine`).',
      howToUse:
        'Total all `valid_tiles` and `expected_tiles` across runs first (`SUM(valid_tiles) * 100.0 / NULLIF(SUM(expected_tiles), 0)`) instead of averaging per-run percentages.',
      whatItIs:
        'Pipeline service-level metrics for geospatial tile completeness, freshness lag, anomaly rate, and BI cache hits.',
      whyUsed:
        'Prevents tiny 5-tile test runs from carrying the same weight as 100,000-tile production runs.',
      whatIsUsed: '`100.0 * SUM(valid_tiles) / NULLIF(SUM(expected_tiles), 0)` and `AVG(used_bi_engine)`.',
      howUsed:
        'Compare aggregated SLIs against `pipeline_sla_targets` using `CASE WHEN` breach flags.',
      whereUsed: 'Geospatial imagery SLA monitoring and Looker/BigQuery BI Engine audits.',
      tradeOff:
        'Averaging pre-computed row percentages introduces unweighted Simpson’s paradox errors.',
    });
  }

  return cards;
}

// Specific phrase -> plain-English 1-card-per-term specs for domain terms not covered by general SQL/Python/DSA glossary entries
const SPECIALIZED_TERM_SPECS: Array<{
  pattern: RegExp;
  card: StudyGuideTermDetail;
}> = [
  {
    pattern: /\b(?:slowly changing dimension|scd|bi-temporal)\b/i,
    card: {
      term: 'Slowly Changing Dimension (SCD)',
      category: 'Data Modeling Concept',
      plainMeaning:
        'A rule for deciding what a dimension table (like `customers` or `products`) should do when an attribute changes—overwrite it (Type 1), save full dated history rows (Type 2), or add a "previous value" column (Type 3).',
      howToUse:
        'Pick Type 1 when history never matters (fixing typos), Type 2 (`effective_from`/`effective_to`) when historical attribution matters (pricing/tiers), and handle late updates carefully.',
      whatItIs:
        'Data warehousing design pattern managing how dimension attribute updates are stored over time.',
      whyUsed:
        'Ensures analysts know whether yesterday’s numbers should reflect today’s updated category or yesterday’s historical state.',
      whatIsUsed: 'Type 1 (`UPDATE`), Type 2 (`effective_from`, `effective_to`, `is_current`), Type 3 (`prev_col`).',
      howUsed:
        'Declare the change policy per column and preserve historical Surrogate Keys on Fact tables.',
      whereUsed: 'Customer, product, employee, and pricing dimension tables.',
      tradeOff: 'Type 2 gives complete audit history at the cost of larger tables and trickier late-arriving fills.',
    },
  },
  {
    pattern: /\bcuped\b/i,
    card: {
      term: 'CUPED Variance Reduction',
      category: 'Experimentation Analytics',
      plainMeaning:
        'A statistical trick that shrinks random noise in A/B tests by adjusting each user’s experiment metric using their own behavior *before* the test started—letting teams spot real effects with smaller sample sizes.',
      howToUse:
        'Compute each user’s pre-experiment covariate (`X_pre`), estimate `theta = Cov(Y, X_pre) / Var(X_pre)`, and analyze `Y_cuped = Y - theta * (X_pre - mean(X_pre))`.',
      whatItIs:
        'Controlled-experiment Pre-Experiment Data adjustment reducing metric variance without biasing treatment estimates.',
      whyUsed:
        'Cuts required experiment runtime or traffic by 30–50% while keeping A/B test decisions statistically valid.',
      whatIsUsed: 'Pre-experiment user baseline (`X_pre`), covariance/variance `theta`, and `Y_cuped` metric.',
      howUsed:
        'Ensure `X_pre` is strictly collected BEFORE experiment assignment so treatment exposure cannot leak into the baseline.',
      whereUsed: 'Real-time A/B experimentation platforms (Netflix, Airbnb, Google, Uber).',
      tradeOff:
        'Works best for repeat users with pre-experiment history—new cold-start users lack `X_pre`.',
    },
  },
  {
    pattern: /\b(?:hl7|fhir)\b/i,
    card: {
      term: 'HL7 FHIR Healthcare Standard',
      category: 'Healthcare Data Engineering',
      plainMeaning:
        'A modern JSON/REST standard (`Patient`, `Observation`, `Encounter`) that stores hospital records as structured, nested clinical resources instead of messy legacy pipe-delimited messages.',
      howToUse:
        'Validate incoming FHIR bundles against schema profiles, de-identify PII/PHI into a separate vault before analytics, and export into BigQuery FHIR tables.',
      whatItIs:
        'Fast Healthcare Interoperability Resources standard formatting clinical events as nested JSON resources.',
      whyUsed:
        'Lets hospital systems, wearables, and research lakes exchange patient records cleanly under HIPAA/GDPR rules.',
      whatIsUsed: 'GCP Healthcare API FHIR Stores, Cloud DLP de-identification, and BigQuery FHIR export.',
      howUsed:
        'Isolate raw PHI identifiers immediately at ingestion and flatten nested FHIR `coding` arrays carefully.',
      whereUsed: 'Hospital data lakes, genomic/clinical analytics, and HIPAA-compliant pipelines.',
      tradeOff:
        'Deeply nested FHIR JSON arrays require careful BigQuery `UNNEST` handling to avoid row-count fan-out.',
    },
  },
  {
    pattern: /\b(?:vector clock|crdt|lww-element-set)\b/i,
    card: {
      term: 'Vector Clocks & CRDTs (Conflict-Free Replicated Data)',
      category: 'Distributed Consensus',
      plainMeaning:
        'When two regions edit the same record offline simultaneously, a **Vector Clock** detects concurrent edits (causality), while a **CRDT** guarantees every node merges replicas into the exact same final state without central locks.',
      howToUse:
        'Use Vector Clocks when you must detect conflicts explicitly; use LWW-Element-Set CRDTs (or Add/Remove state CRDTs) for automatic lock-free convergence across multi-region edges.',
      whatItIs:
        'Decentralized causality tracking (`Vector Clock`) and mathematically convergent replicated state types (`CRDT`).',
      whyUsed:
        'Lets multi-region databases accept writes locally even during network partitions without split-brain corruption.',
      whatIsUsed: 'Per-node logical counters `[nodeA: 2, nodeB: 1]`, LWW-Element-Set timestamps, and tombstones.',
      howUsed:
        'Watch out for physical clock skew in LWW (Last-Write-Wins)—if clock skew happens, newer real writes can lose to stale timestamps.',
      whereUsed: 'Multi-region shopping carts, collaborative state, and geo-distributed metadata stores.',
      tradeOff:
        'Vector clock headers grow with replica count; LWW can silently drop concurrent updates sharing close timestamps.',
    },
  },
  {
    pattern: /\b(?:read replica lag|read-your-own-writes)\b/i,
    card: {
      term: 'Read Replica Lag & Read-Your-Own-Writes Consistency',
      category: 'Database Consistency',
      plainMeaning:
        'When users save a setting to the primary database and refresh the page reading from an async replica that hasn’t caught up yet, their update looks missing! Read-Your-Own-Writes fixes that illusion.',
      howToUse:
        'Route a user’s reads back to the primary DB (or stick to replicas caught up past the user’s write LSN/timestamp) for a short window right after they mutate data.',
      whatItIs:
        'Replication delay mitigation guaranteeing a user immediately observes their own committed writes.',
      whyUsed:
        'Eliminates confusing "I just saved this and it disappeared" bugs in analytics portals and apps.',
      whatIsUsed: 'Write-session stickiness, WAL LSN causal read tokens, and `replication_lag_ms` monitoring.',
      howUsed:
        'Pass the commit LSN/timestamp in a session cookie/token so replicas wait or fall back to primary only when behind.',
      whereUsed: 'Analytics config portals, dash filters, and OLTP + read-replica web backends.',
      tradeOff:
        'Routing ALL reads to the primary defeats replica scaling—restrict primary/sticky routing strictly to recent writers.',
    },
  },
  {
    pattern: /\breverse etl\b/i,
    card: {
      term: 'Reverse ETL (Operational Activation)',
      category: 'Operational Analytics',
      plainMeaning:
        'Moves cleaned warehouse insights (like churn scores or VIP segments from BigQuery) *back out* into live tools like Salesforce, HubSpot, or Pub/Sub—the opposite direction of normal ETL.',
      howToUse:
        'Sync only changed diffs (`delta` rows), handle SaaS API rate limits with backoff, and deduplicate by stable primary key.',
      whatItIs:
        'Syncing curated Gold warehouse models back into operational SaaS apps, CRMs, or event streams.',
      whyUsed:
        'Turns passive BI tables into live product personalization, sales alerts, and automated marketing.',
      whatIsUsed: 'BigQuery Continuous Queries -> Pub/Sub, diff snapshots, and rate-limited upsert APIs.',
      howUsed:
        'Compute exact row diffs in the warehouse first so you don’t waste API quotas pushing unchanged rows.',
      whereUsed: 'CRM lead scoring, VIP fraud blocks, and BigQuery Continuous Queries activation.',
      tradeOff:
        'Downstream CRMs have strict API rate limits—never push unbounded full-table refreshes straight to REST endpoints.',
    },
  },
  {
    pattern: /\bcontinuous quer/i,
    card: {
      term: 'BigQuery Continuous Queries',
      category: 'GCP Streaming SQL',
      plainMeaning:
        'Runs an always-on BigQuery SQL query continuously on incoming rows so insights, anomaly flags, or `AI.GENERATE` enrichments flow out immediately to Pub/Sub or Bigtable without waiting for hourly batch schedules.',
      howToUse:
        'Keep continuous SQL stateless or bounded, sink alerts directly into Pub/Sub / Bigtable, and monitor slot reservation consumption continuously.',
      whatItIs:
        'Long-running streaming SQL execution mode in BigQuery pushing row-by-row results to downstream sinks in near real time.',
      whyUsed:
        'Lets SQL teams build operational event-driven triggers without standing up separate Flink or Spark Streaming clusters.',
      whatIsUsed: '`EXPORT DATA OPTIONS(...) AS SELECT ...` continuous SQL -> Pub/Sub / Bigtable / Vertex AI.',
      howUsed:
        'Allocate dedicated Enterprise/Enterprise Plus slots so background continuous queries never starve interactive Looker queries.',
      whereUsed: 'Real-time operational activation, reverse ETL, and streaming anomaly alerts on GCP.',
      tradeOff:
        'Uses continuous slot capacity 24/7 and supports fewer stateful window patterns than Apache Beam / Flink.',
    },
  },
  {
    pattern: /\b(?:unistore|hybrid tables?)\b/i,
    card: {
      term: 'Snowflake Hybrid Tables (Unistore)',
      category: 'Snowflake Architecture',
      plainMeaning:
        'Row-oriented Snowflake tables backed by primary-key indexes so single-row app lookups run in milliseconds alongside analytical joins inside the same Snowflake database.',
      howToUse:
        'Use Hybrid Tables for operational app state/queues requiring fast `INSERT`/`UPDATE` + PK reads; keep multi-TB history in standard columnar Micro-Partition tables.',
      whatItIs:
        'Transactional row-store storage engine integrated inside Snowflake for HTAP (Hybrid Transactional/Analytical Processing).',
      whyUsed:
        'Avoids running a separate Postgres/RDS database + CDC pipeline just for small operational lookup/state tables.',
      whatIsUsed: '`CREATE HYBRID TABLE ... PRIMARY KEY (id)` with enforced unique/foreign-key constraints.',
      howUsed:
        'Keep Hybrid Tables compact (< hundreds of GBs) for transactional state and join them cleanly with large analytical tables.',
      whereUsed: 'Lightweight operational apps, feature metadata, and transactional workflow state inside Snowflake.',
      tradeOff:
        'Row-store Hybrid Tables do not compress or scan massive multi-TB analytical histories as cheaply as columnar micro-partitions.',
    },
  },
  {
    pattern: /\bnative app\b/i,
    card: {
      term: 'Snowflake Native App Framework',
      category: 'Snowflake Governance & Sharing',
      plainMeaning:
        'Lets providers package SQL, Snowpark code, and Streamlit UIs into an installable app that runs directly inside the customer’s Snowflake account—so sensitive customer data never leaves their account.',
      howToUse:
        'Declare explicit least-privilege account privileges in the manifest and package application logic inside versioned Application Packages.',
      whatItIs:
        'Zero-data-movement application distribution packaging data logic cleanly to execute inside consumer accounts.',
      whyUsed:
        'Solves enterprise security objections where customers refuse to export PII to third-party SaaS servers.',
      whatIsUsed: 'Application Package, `manifest.yml`, Snowpark/Streamlit UI, and consumer-approved privilege grants.',
      howUsed:
        'Request only minimum reference permissions (`SELECT` on specific consumer tables) and isolate internal app tables securely.',
      whereUsed: 'Snowflake Marketplace apps, clean-room analytics, and B2B data products.',
      tradeOff:
        'Debugging inside consumer accounts requires telemetry permissions because providers cannot inspect raw consumer data directly.',
    },
  },
  {
    pattern: /\blakehouse federation\b/i,
    card: {
      term: 'Lakehouse Federation (Cross-Engine Querying)',
      category: 'Databricks / Multi-Cloud',
      plainMeaning:
        'Lets you query external databases (Postgres, MySQL, BigQuery, Snowflake) straight from Unity Catalog without copying every table upfront—pushing filters down to the remote DB.',
      howToUse:
        'Use Federation for light exploration or small dimension lookups; if joining billions of rows repeatedly, ingest a Delta/Iceberg copy instead of hammering the remote OLTP DB.',
      whatItIs:
        'Query virtualization layer routing SQL across external databases through governed Unity Catalog connections.',
      whyUsed:
        'Eliminates fragile one-off ETL scripts during discovery and unifies cross-cloud permissions in one place.',
      whatIsUsed: '`CREATE CONNECTION`, `CREATE FOREIGN CATALOG`, predicate pushdown, and Unity Catalog RBAC.',
      howUsed:
        'Check query plans to make sure filters push down cleanly to Postgres/BigQuery rather than pulling whole tables over the network.',
      whereUsed: 'Cross-cloud M&A consolidation, Postgres-to-Lakehouse joins, and federated BI.',
      tradeOff:
        'Heavy federated analytical queries can overload live operational Postgres/MySQL primaries and pay cross-cloud egress fees.',
    },
  },
  {
    pattern: /\b(?:privatelink|egress control)\b/i,
    card: {
      term: 'PrivateLink & Serverless Egress Control',
      category: 'Cloud Network Security',
      plainMeaning:
        'Keeps all traffic between cloud storage, warehouses, and compute inside private backbone networks (zero public internet exposure) and blocks unauthorized outbound data exfiltration.',
      howToUse:
        'Configure VPC Private Endpoints / Private Service Connect for storage/DB links and lock serverless egress allowlists strictly to approved destinations.',
      whatItIs:
        'Network-layer isolation (PrivateLink / PSC) paired with outbound firewall allowlisting (Egress Control).',
      whyUsed:
        'Required by banks, healthcare, and regulated enterprises so compromised packages or notebooks cannot exfiltrate sensitive PII to public IPs.',
      whatIsUsed: 'AWS PrivateLink / GCP Private Service Connect, VPC Service Controls, and Network Egress Policies.',
      howUsed:
        'Route PyPI/npm installs through internal artifact registries so serverless workers don’t need open internet egress.',
      whereUsed: 'HIPAA/PCI/SOC2 Databricks, Snowflake, and BigQuery platforms.',
      tradeOff:
        'Breaking external endpoints without mirroring dependencies internally blocks library installs—mirror PyPI/Maven upfront.',
    },
  },
  {
    pattern: /\bohlc\b/i,
    card: {
      term: 'OHLC Time-Series Bars (Open, High, Low, Close)',
      category: 'Financial Time-Series Modeling',
      plainMeaning:
        'Summarizes thousands of rapid stock/crypto ticks per minute into compact **O**pen (first price), **H**igh (max), **L**ow (min), and **C**lose (last price) bars for fast charting and backtesting.',
      howToUse:
        'Pre-aggregate ticks into 1-second or 1-minute OHLC bars (`FIRST_VALUE`, `MAX`, `MIN`, `LAST_VALUE`) so higher timeframes (5m, 1h, 1d) roll up additively without rescanning ticks.',
      whatItIs:
        'Standard financial market candlestick summary capturing price range and chronological open/close per time bucket.',
      whyUsed:
        'Shrinks billions of tick rows by 100x–1,000x while keeping candle charts and backtests exact.',
      whatIsUsed: 'Time buckets + `MIN/MAX/FIRST_VALUE/LAST_VALUE` (plus `SUM(volume)` and VWAP numerators).',
      howUsed:
        'Order ticks deterministically by `(exchange_ts, seq_id)` so `Open` and `Close` never flip on tied millisecond ticks.',
      whereUsed: 'Quantitative trading data lakes, market tick warehouses, and real-time dashboards.',
      tradeOff:
        'To roll up Volume-Weighted Average Price (VWAP) across bars accurately, store `SUM(price * qty)` and `SUM(qty)` separately—never average bar prices.',
    },
  },
  {
    pattern: /\bdbscan\b/i,
    card: {
      term: 'DBSCAN Spatial Clustering',
      category: 'Geospatial Algorithms',
      plainMeaning:
        'Groups tightly packed GPS points into arbitrary-shaped clusters (like busy pickup hotspots or delivery zones) and automatically labels isolated stray pings as noise—without needing to guess cluster count `K` upfront.',
      howToUse:
        'Divide maps into overlapping spatial grid tiles (`epsilon`-padded halo borders), run DBSCAN per partition, and merge boundary clusters cleanly via Union-Find.',
      whatItIs:
        'Density-based spatial clustering (`eps` radius + `minPts`) discovering dense regions of any shape while ignoring outliers.',
      whyUsed:
        'Unlike K-Means circles, DBSCAN traces real curved roads, coastlines, and dense city blocks naturally.',
      whatIsUsed: '`eps` distance radius, `minPts` density threshold, spatial grid + `eps` halo padding, Union-Find merge.',
      howUsed:
        'Never split grid tiles cleanly along lines without an `eps`-wide border halo—otherwise clusters get sliced in half along tile edges.',
      whereUsed: 'Delivery hotspot discovery, rideshare pickup zones, and sensor cluster analytics.',
      tradeOff:
        'Single-machine DBSCAN is `O(N^2)` without spatial R-tree/KD-tree indexing and struggles when cluster densities vary hugely.',
    },
  },
  {
    pattern: /\b(?:knowledge graph|triple)\b/i,
    card: {
      term: 'Knowledge Graph & Triples (`Subject - Predicate -> Object`)',
      category: 'GenAI & Graph Data',
      plainMeaning:
        'Stores real-world facts as connected `(Entity A) —[Relationship]→ (Entity B)` triples (e.g., `BigQuery —[RUNS_ON]→ GCP`), letting AI follow multi-hop connections that plain text search misses.',
      howToUse:
        'Canonicalize entity names (Entity Resolution) before inserting triples, track source provenance/confidence, and run incremental deduplicated merges.',
      whatItIs:
        'Structured entity-relationship graph extracted incrementally from unstructured documents for GraphRAG.',
      whyUsed:
        'Answers multi-hop questions across many documents ("Which suppliers depend on factory X?") cleanly.',
      whatIsUsed: '`(subject, predicate, object)` triples, entity resolution keys, Graph DB / relational edge tables.',
      howUsed:
        'Normalize aliases (`"Google LLC"` = `"Google"`) with deterministic IDs before linking edges so duplicate nodes don’t fragment the graph.',
      whereUsed: 'GraphRAG architectures, fraud rings, enterprise catalog lineage, and research assistants.',
      tradeOff:
        'LLM-extracted triples can invent duplicate or noisy relationships unless normalized against a controlled ontology.',
    },
  },
  {
    pattern: /\b(?:multimodal|video frame|audio\/video|receipt)\b/i,
    card: {
      term: 'Multimodal Extraction & Indexing',
      category: 'GenAI Pipelines',
      plainMeaning:
        'Processes images, PDFs, audio, and video frames alongside plain text—extracting timestamps, transcripts, or line-item JSON schemas into searchable embeddings and structured tables.',
      howToUse:
        'Store raw media in GCS referenced via Object Tables, cache unchanged file hashes so you never re-transcribe untouched files, and validate extracted JSON with Pydantic/Zod schemas.',
      whatItIs:
        'Unified pipeline converting non-text media (audio, video, scanned receipts) into structured fields and vector indexes.',
      whyUsed:
        'Unlocks the ~80% of company knowledge trapped inside call recordings, scanned invoices, and training videos.',
      whatIsUsed: 'GCS Object Tables, BigQuery `ML.GENERATE_EMBEDDING` / `AI.GENERATE`, structured JSON extraction, timestamped chunks.',
      howUsed:
        'Attach source timestamps/bounding boxes onto every extracted chunk so users can click straight back to the exact video second or receipt row.',
      whereUsed: 'Meeting transcription RAG, invoice/receipt lakehouses, and media catalog search.',
      tradeOff:
        'Calling vision/audio LLMs per frame/file is costly—use keyframe change detection and content-hash deduplication.',
    },
  },
  {
    pattern: /\b(?:rerank(?:ing|er)?|cross-encoder)\b/i,
    card: {
      term: 'Cross-Encoder Reranking',
      category: 'GenAI Retrieval Quality',
      plainMeaning:
        'A two-stage search trick: fast vector/BM25 search grabs the top 50 rough candidates in 10ms, then a smarter Cross-Encoder reads the query + candidate side-by-side to put the exact top 5 best answers first.',
      howToUse:
        'Retrieve top `K = 40–100` quickly via Hybrid RRF, then rerank only those candidates down to `5–10` before sending context to the LLM.',
      whatItIs:
        'High-precision second-stage relevance scoring over a small shortlist retrieved by fast first-stage search.',
      whyUsed:
        'Boosts answer relevance dramatically without paying expensive deep-attention compute over millions of documents.',
      whatIsUsed: 'Fast bi-encoder + BM25 shortlist -> Cross-Encoder / Vertex Ranking API.',
      howUsed:
        'Track retrieval latency budget (~50–150ms for reranking) and enforce ACL permission checks BEFORE reranking.',
      whereUsed: 'Enterprise RAG chatbots, support assistants, and high-precision Q&A search.',
      tradeOff:
        'Too large a shortlist (`K = 500`) blows up reranker latency; too small (`K = 5`) leaves nothing good to rerank.',
    },
  },
  {
    pattern: /\bcold-start\b/i,
    card: {
      term: 'Cold-Start Fallback Hierarchy',
      category: 'ML Feature Engineering',
      plainMeaning:
        'When a brand-new user or product has zero past history, your pipeline gracefully falls back step-by-step (`User -> City/Segment -> Global Average`) instead of feeding broken `NULL`s or `0`s into the model.',
      howToUse:
        'Write `COALESCE(user_ctr, segment_ctr, global_prior)` paired with an explicit `has_user_history` flag so the model knows how confident the feature is.',
      whatItIs:
        'Hierarchical default-value imputation cascading from fine-grained entity stats to broader segment/global priors.',
      whyUsed:
        'Stops `NULL` crashes and wrong predictions on brand-new users, merchants, or products.',
      whatIsUsed: '`COALESCE(entity_val, segment_val, global_val)` + binary `is_cold_start` indicator feature.',
      howUsed:
        'Store segment and global priors in your online Feature Store (Redis/Bigtable) refreshed on a schedule.',
      whereUsed: 'Recommendations, dynamic pricing, fraud scoring on new accounts, and ad CTR prediction.',
      tradeOff:
        'Hiding fallback imputation without an `is_cold_start` flag blurs trusted 1,000-click users with brand-new guesses.',
    },
  },
  {
    pattern: /\b(?:multi-currency|currency)\b/i,
    card: {
      term: 'Multi-Currency FX Normalization',
      category: 'Financial Modeling & ML',
      plainMeaning:
        'Stores transactions in BOTH the original local currency (`local_amount`, `currency_code`) AND converted base USD using the exact exchange rate from the transaction timestamp (`fx_rate_ts`).',
      howToUse:
        'Never overwrite raw local currency or apply today’s exchange rate to last year’s orders—join daily/hourly `dim_fx_rates` at transaction time.',
      whatItIs:
        'Dual-amount financial modeling preserving source precision alongside point-in-time USD/EUR reporting normalization.',
      whyUsed:
        'Satisfies accounting audits (local exact cents) while allowing global leadership dashboards and ML features to add numbers cleanly in one currency.',
      whatIsUsed: '`local_amount`, `currency_code`, `fx_rate_used`, `usd_amount` (INTEGER minor units / DECIMAL).',
      howUsed:
        'Use `DECIMAL(18, 4)` or integer minor units (cents)—never binary `FLOAT`/`DOUBLE` for money!',
      whereUsed: 'Global e-commerce orders, Stripe/payments ledgers, and multi-market ML spend features.',
      tradeOff:
        'Floating-point `DOUBLE` introduces penny rounding drift (`0.1 + 0.2 = 0.30000000004`) in reconciliation.',
    },
  },
  {
    pattern: /\b(?:reverse polish|rpn)\b/i,
    card: {
      term: 'Reverse Polish Notation (Postfix Expression)',
      category: 'Parsing & Stacks',
      plainMeaning:
        'Writes operators *after* their numbers (`"3 4 +"` instead of `"3 + 4"`), so expressions never need parentheses and evaluate cleanly left-to-right with one stack.',
      howToUse:
        'Push numbers onto `stack`; whenever an operator (`+`, `-`, `*`, `/`) appears, pop `right = stack.pop()`, then `left = stack.pop()`, and push `left op right`.',
      whatItIs:
        'Parenthesis-free postfix math/AST notation evaluated linearly with a LIFO stack.',
      whyUsed:
        'Eliminates operator precedence rules and nested parentheses in compilers and filter engines.',
      whatIsUsed: 'Python `stack = []`, careful `left - right` / `int(left / right)` (truncating toward zero) order.',
      howUsed:
        'Watch operand pop order (`b` pops BEFORE `a` for `a - b` and `a / b`!) and use `int(a / b)` rather than `//` for negative division.',
      whereUsed: 'Expression evaluators, query filter ASTs, and stack coding interviews.',
      tradeOff:
        'Using Python `//` on `-3 // 2` floors to `-2` instead of truncating toward zero (`-1`)—use `int(a / b)`.',
    },
  },
  {
    pattern: /\b(?:cache invalidation|bi cache)\b/i,
    card: {
      term: 'BI Cache Invalidation',
      category: 'DataOps & BI',
      plainMeaning:
        'Tells dashboards (Looker, Tableau, BI Engine) to clear stale cached charts the instant upstream dbt/Airflow tables finish refreshing—instead of serving yesterday’s numbers until TTL expires.',
      howToUse:
        'Trigger webhook / API cache clears only AFTER post-build dbt data-quality tests pass (`on-run-end` or Airflow post-test task).',
      whatItIs:
        'Event-driven clearing of stale BI query caches synchronized with upstream pipeline completion.',
      whyUsed:
        'Prevents executives from seeing conflicting numbers across tiles cached before vs. after the morning load.',
      whatIsUsed: 'Looker datagroup triggers, dbt `on-run-end` hooks, and Airflow downstream API tasks.',
      howUsed:
        'Gate cache invalidation behind green data tests so a broken run doesn’t wipe a working cache.',
      whereUsed: 'Looker + dbt + BigQuery/Snowflake analytics stacks.',
      tradeOff:
        'Clearing caches during peak morning traffic causes a brief thundering-herd spike of fresh warehouse queries.',
    },
  },
  {
    pattern: /\bchecksum\b/i,
    card: {
      term: 'Partition Checksum Validation',
      category: 'Migration & Data Quality',
      plainMeaning:
        'Computes compact fingerprints (row count + column totals + row hash aggregates) on both old and new tables per partition to prove zero rows or decimals drifted during a migration.',
      howToUse:
        'Normalize types/timestamps to canonical UTC strings before hashing rows, and compare counts + numeric sums alongside row hashes.',
      whatItIs:
        'Deterministic parity verification comparing `(COUNT, SUM, XOR/BIT_XOR(HASH))` across source and target partitions.',
      whyUsed:
        'Catches silent truncation, encoding bugs, or missing rows across terabytes without shipping raw rows over the network.',
      whatIsUsed: '`COUNT(*)`, `SUM(metric)`, `BIT_XOR(FARM_FINGERPRINT(...))` / `SUM(CRC32(...))` per partition.',
      howUsed:
        'Compare per partition rather than table-wide so mismatched dates can be re-copied individually.',
      whereUsed: 'Hadoop -> BigQuery migrations, database cutovers, and Spark validation jobs.',
      tradeOff:
        'Row-by-row string hashes fail false-positives if NULL formatting (`""` vs `NULL`) or float decimals differ between engines.',
    },
  },
];

function extractUncoveredTitleTerms(
  question: Question,
  cleanPrompt: string,
  alreadyTerms: StudyGuideTermDetail[]
): StudyGuideTermDetail[] {
  const results: StudyGuideTermDetail[] = [];
  const usedLower = new Set(alreadyTerms.map((t) => t.term.toLowerCase()));
  const coveredWords = new Set<string>();
  for (const t of alreadyTerms) {
    for (const w of t.term.toLowerCase().split(/[^a-z0-9_]+/)) {
      if (w.length >= 3) coveredWords.add(w);
    }
  }

  const titleAndClean = `${question.title}\n${cleanPrompt}`;

  // 1) Check specialized domain term patterns against title + cleanPrompt
  for (const spec of SPECIALIZED_TERM_SPECS) {
    if (alreadyTerms.length + results.length >= 9) break;
    if (spec.pattern.test(titleAndClean)) {
      const key = spec.card.term.toLowerCase();
      if (!usedLower.has(key)) {
        usedLower.add(key);
        results.push(spec.card);
        for (const w of key.split(/[^a-z0-9_]+/)) {
          if (w.length >= 3) coveredWords.add(w);
        }
      }
    }
  }

  // 2) Extract uncovered domain phrases/acronyms/terms directly from the question's own title
  // Strip problem numbers like "1757. " or leading verbs
  const cleanTitle = question.title
    .replace(/^\d+\.\s*/, '')
    .replace(/\(NeetCode[^)]*\)/gi, '')
    .trim();

  const VERB_PREFIX =
    /^(Tell me about a time you|Describe how you|How do you|Architect|Design|Build|Implement|Optimize|Tune|Mitigate|Debug|Resolve|Resolving|Handling|Handle|Configuring|Building|Detect|Compute|Calculate|Find|Select|Show|Return|Track|Write|Evaluate|Eliminate|Reconstruct|Audit|Group|Filter|Rank|Optimize)\s+/i;
  const trimmedTitle = cleanTitle.replace(VERB_PREFIX, '').trim();

  // Split into meaningful clauses by separators, parentheses, arrows, and whitespace-padded conjunctions (preserving hyphenated phrases like Array-of-Structs)
  const rawChunks = trimmedTitle
    .split(/\s*(?:[:&+,|()\/]|->)\s*|\s+(?:vs\.?|versus|using|with|when|for|across|over|from|without|between|whose|whenever|against|respecting|avoiding|within|under|matching|during|into|via|as|and|to|in|on|of)\s+/i)
    .map((c) => c.replace(/^[-–—]+|[-–—]+$/g, '').trim())
    .filter((c) => c.length >= 3);

  const GENERIC_CHUNKS = new Set([
    'data',
    'pipeline',
    'pipelines',
    'platform',
    'data platform',
    'system',
    'scalable',
    'production',
    'enterprise',
    'global',
    'real-time',
    'realtime',
    'large',
    'table',
    'tables',
    'query',
    'queries',
    'solution',
    'approach',
    'products',
    'customers',
    'users',
    'orders',
    'employees',
    'elements',
    'array',
    'string',
    'strings',
    'numbers',
    'handling',
    'applying',
    'a data team',
    'your data team',
    'client',
    'stakeholder',
    'time',
    'snowflake',
    'bigquery',
    'databricks',
    'microsoft',
    'azure',
    'google',
    'aws',
    'gcp',
  ]);

  const domainLabel = (() => {
    if (question.trackId === 'behavioral') return 'Engineering & Consulting Practice';
    if (question.language === 'sql' || question.datasetId) return 'SQL & Analytics';
    if (question.language === 'pyspark') return 'PySpark & Distributed Processing';
    if (question.trackId === 'leetneet' || question.trackId === 'dsa') return 'Algorithms & Data Structures';
    if (question.workspaceType === 'modeling') return 'Data Modeling';
    if (question.workspaceType === 'architecture') return 'Data Architecture';
    return 'Data Engineering';
  })();

  for (const chunk of rawChunks) {
    if (alreadyTerms.length + results.length >= 7) break;
    const cleaned = chunk.replace(/^(a|an|the|your|our|each|all|two|one)\s+/i, '').trim();
    const low = cleaned.toLowerCase();
    if (!cleaned || cleaned.length < 3 || GENERIC_CHUNKS.has(low)) continue;

    // Skip if most words in this chunk are already covered by an existing glossary/schema card
    const words = low.split(/[^a-z0-9_]+/).filter((w) => w.length >= 3);
    if (words.length === 0) continue;
    const uncoveredCount = words.filter((w) => !coveredWords.has(w)).length;
    if (uncoveredCount === 0 && alreadyTerms.length + results.length >= 3) continue;

    // Avoid overly long full-sentence chunks (> 6 words)
    if (cleaned.split(/\s+/).length > 6) continue;

    const termTitle = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
    if (usedLower.has(termTitle.toLowerCase())) continue;
    usedLower.add(termTitle.toLowerCase());
    for (const w of words) coveredWords.add(w);

    const concreteTags = getMeaningfulTags(question).slice(0, 3);
    const contextHint = concreteTags.length > 0 ? concreteTags.join(', ') : domainLabel;

    if (question.trackId === 'behavioral') {
      results.push({
        term: termTitle,
        category: 'Behavioral / Leadership Competency',
        plainMeaning: `How you approach "${cleaned}" in real engineering or client situations—balancing technical trade-offs, communication, and measurable outcomes.`,
        howToUse: `Anchor your explanation of "${cleaned}" in one real project story using "I" (your own decisions), concrete metrics, and one honest lesson learned.`,
        whatItIs: `A real-world leadership and collaboration scenario centered on ${cleaned}.`,
        whyUsed:
          'Interviewers ask this to see how you stay calm, align people with data, and deliver reliable outcomes when things get messy.',
        whatIsUsed: `First-person ("I") concrete examples, measurable results, and structured STAR+L storytelling (${contextHint}).`,
        howUsed:
          `Briefly frame the context, focus 60% of your answer on the exact steps you took to handle ${cleaned}, and finish with hard impact metrics.`,
        whereUsed: 'Google Googleyness, Cloud Consulting discovery, and Senior/Staff DE leadership loops.',
        tradeOff:
          'Giving vague "we always try to communicate" textbook advice without a specific real project example scores poorly.',
      });
    } else if (question.language === 'sql' || question.datasetId) {
      results.push({
        term: termTitle,
        category: 'Problem Concept (SQL)',
        plainMeaning: `The core business rule or metric behind "${cleaned}" in this query—requiring careful grouping, filtering, and edge-case checks on the input rows.`,
        howToUse: `Verify exact grain, NULL behavior, duplicate rows, and sort ties when computing ${cleaned} in SQL.`,
        whatItIs: `The specific analytical rule ("${cleaned}") that your query computes over this problem's tables.`,
        whyUsed:
          `Turning "${cleaned}" into clear CTEs or window expressions avoids subtle wrong totals on ties, NULLs, or missing zero-activity rows.`,
        whatIsUsed: `Clean SQL filtering, grouping, or window logic tailored to ${cleaned} (${contextHint}).`,
        howUsed:
          `Break the query into clean steps: filter valid rows first, compute the exact grouping or window metric for ${cleaned}, and sort deterministically.`,
        whereUsed: `Analytical reporting, product metrics, and warehouse queries involving ${cleaned}.`,
        tradeOff:
          'Skipping boundary checks (empty matches, 0 denominators, duplicate retries) silently skews numbers.',
      });
    } else {
      results.push({
        term: termTitle,
        category: `Problem Concept (${domainLabel})`,
        plainMeaning: `A key building block in "${question.title}"—understanding what ${cleaned} does and what breaks if it is handled naively at scale.`,
        howToUse: `Design your handling of ${cleaned} explicitly for empty inputs, duplicates, out-of-order timing, and bounded memory (${contextHint}).`,
        whatItIs: `Core technical mechanism or constraint ("${cleaned}") targeted directly by this problem.`,
        whyUsed:
          `Addressing ${cleaned} deliberately prevents silent data bugs, slow bottlenecks, or OOM crashes under production traffic.`,
        whatIsUsed: concreteTags.length > 0 ? concreteTags.join(', ') : `${domainLabel} best practices for ${cleaned}.`,
        howUsed:
          `Identify inputs and failure modes around ${cleaned}, pick an O(N)/bounded-memory/partition-safe pattern, and trace edge cases carefully.`,
        whereUsed: `${domainLabel} interviews and production pipelines tackling ${cleaned}.`,
        tradeOff:
          'Over-engineering unnecessary complexity adds maintenance cost, while skipping edge-case guards causes silent failures at scale.',
      });
    }
  }

  // Ensure every question has at least 3 focused, non-boilerplate cards (e.g. short DSA or SQL titles)
  if (alreadyTerms.length + results.length < 3 && question.dsaPattern && DSA_PATTERN_GUIDES[question.dsaPattern]) {
    const pg = DSA_PATTERN_GUIDES[question.dsaPattern];
    const compTerm = `Complexity Target (${pg.complexityTemplate.time} Time, ${pg.complexityTemplate.space} Space)`;
    if (!usedLower.has(compTerm.toLowerCase())) {
      usedLower.add(compTerm.toLowerCase());
      results.push({
        term: compTerm,
        category: 'Algorithm Efficiency',
        plainMeaning: `Solving "${cleanTitle}" cleanly inside ${pg.complexityTemplate.time} runtime and ${pg.complexityTemplate.space} memory instead of slow nested brute-force loops.`,
        howToUse: `${pg.complexityTemplate.note} Apply ${pg.shortLabel}: ${pg.mentalModel}`,
        whatItIs: `Target time (${pg.complexityTemplate.time}) and extra memory (${pg.complexityTemplate.space}) budget for optimal execution.`,
        whyUsed: 'Inputs up to 100,000+ elements time out under O(N^2) brute force—optimal structures keep latency predictable.',
        whatIsUsed: `${pg.shortLabel} pattern (${pg.complexityTemplate.time} / ${pg.complexityTemplate.space}).`,
        howUsed: pg.mentalModel,
        whereUsed: `Coding interviews and high-throughput Python/DE pipelines (${pg.dataEngTieIn}).`,
        tradeOff: pg.pitfalls[0] || 'Double-check empty, 1-element, and duplicate edge cases.',
      });
    }
  }

  if (alreadyTerms.length + results.length < 3) {
    for (const tag of getMeaningfulTags(question)) {
      if (alreadyTerms.length + results.length >= 3) break;
      const tagLow = tag.toLowerCase();
      if (usedLower.has(tagLow) || coveredWords.has(tagLow)) continue;
      usedLower.add(tagLow);
      coveredWords.add(tagLow);
      results.push({
        term: tag,
        category: `Key Focus (${domainLabel})`,
        plainMeaning: `"${tag}" is a core building block needed to understand and solve "${cleanTitle}" cleanly.`,
        howToUse: `Apply ${tag} carefully while checking boundary cases (empty inputs, NULLs, duplicates, and scale limits).`,
        whatItIs: `Domain concept (${tag}) directly tested inside "${cleanTitle}".`,
        whyUsed: `Mastering ${tag} lets you recognize the pattern quickly and avoid common implementation traps.`,
        whatIsUsed: `${tag} inside ${domainLabel} solutions.`,
        howUsed: `Trace how ${tag} shapes your data structures, filters, or steps for "${cleanTitle}".`,
        whereUsed: `${domainLabel} interviews and real-world systems.`,
        tradeOff: 'Verify edge cases explicitly before assuming a happy-path shortcut applies.',
      });
    }
  }

  if (alreadyTerms.length + results.length < 3) {
    const edgeCardTerm = `Edge Cases & Invariants for "${cleanTitle.slice(0, 42)}"`;
    if (!usedLower.has(edgeCardTerm.toLowerCase())) {
      usedLower.add(edgeCardTerm.toLowerCase());
      results.push({
        term: edgeCardTerm,
        category: `Boundary Safety (${domainLabel})`,
        plainMeaning: `The exact boundary checks needed so "${cleanTitle}" works reliably on tricky inputs—not just the happy path.`,
        howToUse: cleanPrompt.includes('NULL')
          ? 'Test NULL fields, empty sets, zero values, and tied ordering explicitly.'
          : 'Walk through empty inputs, 1-item inputs, duplicates, ties, and extreme values.',
        whatItIs: `Input invariants and edge-case rules protecting "${cleanTitle}" from silent wrong answers.`,
        whyUsed: 'Most interview failures happen on 1 missed boundary case (NULL, empty input, tie-breaker, or integer overflow), not the main logic.',
        whatIsUsed: 'Explicit base-case guards, deterministic sorting/tie-breakers, and boundary checks.',
        howUsed: 'Dry-run a 2-element sample and a degenerate empty/NULL case step by step before finalizing.',
        whereUsed: `Every coding, SQL, and architecture check on "${cleanTitle}".`,
        tradeOff: 'Skipping explicit edge guards saves 2 lines of code but fails hidden production/test cases.',
      });
    }
  }

  if (alreadyTerms.length + results.length < 3) {
    const goalTerm = `Core Objective: ${cleanTitle.slice(0, 46)}`;
    if (!usedLower.has(goalTerm.toLowerCase())) {
      usedLower.add(goalTerm.toLowerCase());
      results.push({
        term: goalTerm,
        category: `Problem Goal (${domainLabel})`,
        plainMeaning: cleanPrompt || `What "${cleanTitle}" asks you to build, verify, or compute cleanly at scale.`,
        howToUse: 'Identify exact inputs, transformations/guarantees needed, and output format or contract before writing code or SQL.',
        whatItIs: `The primary outcome and contract defined by "${cleanTitle}".`,
        whyUsed: 'Stating the exact input-to-output rule upfront prevents solving the wrong grain, missing constraints, or over-engineering.',
        whatIsUsed: getMeaningfulTags(question).slice(0, 3).join(', ') || domainLabel,
        howUsed: 'Break down the prompt sentence by sentence into inputs, core transformation logic, and required ordering/guarantees.',
        whereUsed: `${domainLabel} interviews and real production data workflows.`,
        tradeOff: 'Rushing straight into syntax without confirming grain, bounds, and failure modes causes avoidable rework.',
      });
    }
  }

  return results;
}

function toMiniTable(tbl?: {
  columns: string[];
  rows: Array<string | number | null>[];
}): StudyGuideMiniTable | undefined {
  if (!tbl) return undefined;
  return {
    columns: tbl.columns,
    rows: tbl.rows.map((r) => r.map((v) => (v === null ? 'NULL' : String(v)))),
  };
}

function buildWorkedExample(
  question: Question,
  cleanPrompt: string,
  trackGuide: SelfContainedStudyGuide
): SelfContainedStudyGuide['workedExample'] {
  const firstEx = question.examples?.[0];
  const isTemplateQuestion = stripPromptBoilerplate(question.prompt) !== question.prompt.trim();

  // Verify example table matches non-template or genuine problem
  if (firstEx && (!isTemplateQuestion || question.customDataset || /^sql-1\d\d$/.test(question.id))) {
    const traceSteps: string[] = [];
    if (firstEx.inputTable && firstEx.outputTable) {
      traceSteps.push(
        `Look at the ${firstEx.inputTable.rows.length} sample row(s) in \`${firstEx.inputTable.tableName}\` (${firstEx.inputTable.columns.join(', ')}).`
      );
      traceSteps.push(firstEx.explanation);
      traceSteps.push(
        `Output produces ${firstEx.outputTable.rows.length} row(s) with columns: ${firstEx.outputTable.columns.join(', ')}.`
      );
    } else {
      traceSteps.push(`Start with sample input: ${firstEx.inputText || 'given example input'}.`);
      traceSteps.push(firstEx.explanation);
      traceSteps.push(`Expected output becomes: ${firstEx.outputText || 'expected result'}.`);
    }

    return {
      title: `${firstEx.title} — Step-by-Step Trace`,
      scenario: `Walking through "${question.title}" step by step on a small concrete example:`,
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

  if (question.trackId === 'behavioral') {
    return {
      title: `STAR+L Walkthrough — ${question.title}`,
      scenario: 'Trace how to deliver a crisp 2–3 minute high-signal response without rambling:',
      inputLabel: 'Question Focus & Signals',
      inputText: `Prompt: ${cleanPrompt}\nCore Signals: Personal ownership ("I"), trade-offs weighed, exact scale/impact metrics.`,
      traceSteps: [
        '1. Situation & Task (~20 sec): Name the project scale (e.g., data size, SLA, team) and the exact obstacle you owned.',
        '2. Action (~90 sec): Explain step-by-step what YOU personally designed, benchmarked, or aligned—using "I", not vague "we".',
        '3. Result & Learning (~30 sec): Cite concrete before/after metrics (latency %, dollars saved, reliability) and 1 lasting engineering habit.',
      ],
      outputLabel: 'What Makes Interviewers Score "Strong Hire"',
      outputText: 'Clear personal ownership ("I"), honest trade-off reasoning, quantified results, and zero blaming others.',
      takeaway: 'Keep setup under 30 seconds so most of your time highlights your concrete decisions and measured results.',
    };
  }

  if (question.modelingSpec) {
    const isDataVault = /data vault|hub|satellite/i.test(question.title);
    if (isDataVault) {
      return {
        title: `Hub / Link / Satellite Trace — ${question.title}`,
        scenario: 'Trace how one incoming business record splits cleanly across Data Vault 2.0 tables:',
        inputLabel: 'Source Event',
        inputText: 'account_id="ACC-42", customer_id="CUST-9", status="ACTIVE", tier="PRO", load_ts="2026-06-01"',
        traceSteps: [
          '1. Hub (`hub_account`, `hub_customer`): Store unique business keys + deterministic hash key (`SHA256(id)`) + `load_dts` once.',
          '2. Link (`lnk_customer_account`): Record the many-to-many relationship using both hash keys.',
          '3. Satellite (`sat_account_details`): Append descriptive attributes (`status`, `tier`) with `load_dts` & hash-diff whenever values change.',
        ],
        outputLabel: 'Resulting Vault & BI Layer',
        outputText: 'Hubs + Links load in parallel lock-free; Point-in-Time (PIT) tables expose fast Star Schema views downstream.',
        takeaway: 'Never query raw Links and Satellites directly in BI—serve Point-in-Time (PIT) or Kimball mart views on top.',
      };
    }

    const tables = question.modelingSpec.starterTables || [];
    const dim = tables.find((t) => t.tableType === 'DIM');
    const fact = tables.find((t) => t.tableType === 'FACT');
    return {
      title: `Concrete Grain & Table Trace — ${question.title}`,
      scenario: `Walk through how events flow into ${fact?.name || 'the fact table'} and ${dim?.name || 'dimension tables'} cleanly:`,
      inputLabel: 'Sample Source Record',
      inputTable: {
        columns: ['entity_id', 'effective_window', 'tier', 'event_ts', 'amount'],
        rows: [
          ['E-101', '2025-01-01 .. 2026-03-14', 'Standard', '2026-02-10 09:00', '450.00'],
          ['E-101', '2026-03-15 .. 9999-12-31', 'Enterprise', '2026-04-02 14:20', '780.00'],
        ],
      },
      traceSteps: [
        '1. Lock one exact grain first: every row in the Fact table must represent the same level of detail (no mixing order headers with line items).',
        '2. Resolve the right dimension snapshot (`entity_sk`) at `event_ts` cleanly so historical reports stay accurate.',
        '3. Keep additive base numbers in Fact rows; calculate ratios or percentages (`SUM(a)/SUM(b)`) at query time.',
      ],
      outputLabel: 'Resulting Report Accuracy',
      outputTable: {
        columns: ['entity_id', 'resolved_tier', 'sum_amount'],
        rows: [
          ['E-101', 'Standard (Feb event)', '450.00'],
          ['E-101', 'Enterprise (Apr event)', '780.00'],
        ],
      },
      takeaway: 'Locking grain upfront prevents silent 2x–10x revenue fan-out across joins.',
    };
  }

  if (question.architectureSpec) {
    const comps = question.architectureSpec.recommendedComponents || [
      'Event Bus (Pub/Sub / Kafka)',
      'Stream/Batch Compute',
      'Partitioned Serving Store',
      'DLQ & Monitoring',
    ];
    return {
      title: `End-to-End Flow Trace — ${question.title}`,
      scenario: `Follow a normal event, a bad payload, and a duplicate retry through "${question.title}":`,
      inputLabel: 'Incoming Traffic Cases',
      inputText: `Case 1: Valid record at t=10:00:00\nCase 2: Broken/malformed record (poison pill)\nCase 3: Duplicate retry of Case 1 arriving later`,
      traceSteps: [
        `1. Ingress (${comps[0]}): Buffers burst spikes safely; bad Case 2 fails schema validation and goes straight to a Dead-Letter Queue without stopping healthy events.`,
        `2. Processing (${comps[1] || 'Compute'}): Groups by event timestamp (` + '`event_ts`' + ` + watermark) and deduplicates retry Case 3 on unique ID.`,
        `3. Serving (${comps[2] || 'Warehouse/Lakehouse'}): Writes idempotently via MERGE or partition overwrite into partitioned/clustered storage.`,
      ],
      outputLabel: 'Pipeline Result',
      outputText: `Case 1 -> Committed once\nCase 2 -> Quarantined in DLQ with alert\nCase 3 -> Safely skipped (zero duplicates)`,
      takeaway: 'Buffered ingress + DLQ isolation + idempotent writes prevent retries and bad payloads from corrupting metrics.',
    };
  }

  if (question.dsaPattern && DSA_PATTERN_GUIDES[question.dsaPattern]) {
    const pg = DSA_PATTERN_GUIDES[question.dsaPattern];
    return {
      title: `Pattern Trace — ${pg.name}`,
      scenario: `Apply ${pg.name} (${pg.complexityTemplate.time} time, ${pg.complexityTemplate.space} space) on "${question.title}":`,
      inputLabel: 'Checklist Input',
      inputText: `Test on a tiny 4–5 item sample first, then check empty [], 1 item, and duplicate edge cases.`,
      traceSteps: [
        `1. Spot the signal: ${pg.recognitionSignals[0] || pg.mentalModel}`,
        `2. Core step: ${pg.mentalModel}`,
        `3. Watch out: ${pg.pitfalls[0] || 'Check boundary indices (< vs <=) and empty input handling.'}`,
      ],
      outputLabel: 'Complexity Target',
      outputText: `Time: ${pg.complexityTemplate.time} | Space: ${pg.complexityTemplate.space}\n${pg.complexityTemplate.note}`,
      takeaway: pg.pitfalls[0] || pg.mentalModel,
    };
  }

  if (firstEx) {
    return {
      title: `${firstEx.title} — Step-by-Step Trace`,
      scenario: `Walking through "${question.title}" on a small sample:`,
      inputLabel: firstEx.inputTable ? `Sample Input (${firstEx.inputTable.tableName})` : 'Sample Input',
      inputTable: toMiniTable(firstEx.inputTable),
      inputText: firstEx.inputText,
      traceSteps: [
        firstEx.inputText ? `Start with: ${firstEx.inputText}` : 'Read the input sample rows and check key columns & edge cases.',
        firstEx.explanation,
        `Check output matches expected types, sorting, and NULL rules.`,
      ],
      outputLabel: firstEx.outputTable ? `Expected Output (${firstEx.outputTable.tableName})` : 'Expected Output',
      outputTable: toMiniTable(firstEx.outputTable),
      outputText: firstEx.outputText,
      takeaway: firstEx.explanation,
    };
  }

  return trackGuide.workedExample;
}

function buildStepByStep(
  question: Question,
  cleanPrompt: string,
  hasAuthenticSol: boolean,
  trackGuide: SelfContainedStudyGuide
): SelfContainedStudyGuide['stepByStep'] {
  const patternGuide = question.dsaPattern ? DSA_PATTERN_GUIDES[question.dsaPattern] : undefined;

  if (question.architectureSpec) {
    return {
      intro: `Follow these clear steps to design "${question.title}":`,
      steps: question.architectureSpec.approachGuide.map((raw, i) => ({
        title: `Step ${i + 1}`,
        detail: raw.replace(/^\d+\.\s*/, '').trim(),
      })),
      patternTitle: `${question.title.slice(0, 56)} Architecture Plan`,
      patternCode: `1. Clarify Scale & SLA -> 2. Buffer & Validate Schema (DLQ) -> 3. Transform / Deduplicate -> 4. Partitioned Serving + Monitoring`,
    };
  }

  if (question.modelingSpec) {
    return {
      intro: `Follow this step-by-step schema workflow for "${question.title}":`,
      steps: question.modelingSpec.approachGuide.map((raw, i) => ({
        title: `Step ${i + 1}`,
        detail: raw.replace(/^\d+\.\s*/, '').trim(),
      })),
      patternTitle: 'Core Schema Checklist',
      patternCode: `1. Define exact 1-row grain\n2. Choose Fact vs. Dimension vs. Bridge tables\n3. Decide history strategy (SCD1 vs SCD2)\n4. Pick Partition & Cluster keys for BI queries`,
    };
  }

  if (question.conceptualSpec) {
    const isBehavioral = question.trackId === 'behavioral';
    return {
      intro: isBehavioral
        ? 'Deliver a crisp, structured STAR+L story in 5 clear parts:'
        : `Break down "${question.title}" cleanly so any interviewer sees deep understanding:`,
      steps: question.conceptualSpec.rubricChecklist.map((signal, i) => ({
        title: isBehavioral ? `Part ${i + 1}` : `Key Point ${i + 1}`,
        detail: signal,
      })),
      patternTitle: isBehavioral ? 'STAR+L Delivery Outline' : 'Structured Explanation Outline',
      patternCode: question.conceptualSpec.sampleOutline,
    };
  }

  if (patternGuide) {
    return {
      intro: `Use the ${patternGuide.name} checklist to solve "${question.title}":`,
      steps: [
        {
          title: '1. Spot the Pattern & Target Speed',
          detail: `${patternGuide.recognitionSignals[0] || patternGuide.mentalModel} Aim for ${patternGuide.complexityTemplate.time} time and ${patternGuide.complexityTemplate.space} space.`,
        },
        {
          title: '2. Handle Empty & Edge Inputs First',
          detail: 'Check empty lists/trees or length-1 inputs right away before entering the main loop.',
        },
        {
          title: '3. Maintain the Core Invariant',
          detail: patternGuide.mentalModel,
        },
        {
          title: '4. Dry-Run Tricky Cases',
          detail: patternGuide.pitfalls[0] || 'Walk through a 2-element sample checking duplicates and loop bounds.',
        },
      ],
      patternTitle: `Reusable ${patternGuide.name} Template`,
      patternCode: patternGuide.codeTemplate,
    };
  }

  const optimalApproach =
    question.approaches?.find((a) => a.tier === 'Optimized') ||
    question.approaches?.[question.approaches.length - 1];

  if (optimalApproach && optimalApproach.walkthrough.length > 0 && hasAuthenticSol) {
    return {
      intro: `Ordered steps for solving "${question.title}" (${optimalApproach.complexity}):`,
      steps: [
        {
          title: '1. Core Idea',
          detail: optimalApproach.intuition,
        },
        ...optimalApproach.walkthrough.map((w, idx) => ({
          title: `Step ${idx + 2}`,
          detail: w,
        })),
        {
          title: 'Scale & Cost Check',
          detail: optimalApproach.costProfile,
        },
      ],
      patternTitle: `Reference Approach`,
      patternCode: optimalApproach.code,
    };
  }

  if (question.language === 'sql' || question.datasetId) {
    return {
      intro: `Clean 4-step SQL plan for "${question.title}":`,
      steps: [
        {
          title: '1. Understand the Target Grain',
          detail: `Identify what ONE row in your output represents from: ${cleanPrompt}`,
        },
        {
          title: '2. Filter & Deduplicate Early',
          detail: 'Remove cancelled/invalid rows or duplicate IDs inside a CTE before joining or grouping.',
        },
        {
          title: '3. Aggregate, Rank, or Join Carefully',
          detail: 'Choose GROUP BY vs PARTITION BY cleanly, preserve 0-match rows with LEFT JOIN + COALESCE, and guard zero denominators with NULLIF.',
        },
        {
          title: '4. Sort Deterministically',
          detail: 'Apply final column names/rounding and add a deterministic tie-breaker in ORDER BY.',
        },
      ],
      patternTitle: 'Clean SQL Template',
      patternCode: hasAuthenticSol && question.solutionCode
        ? question.solutionCode
        : `-- Step 1: Clean / dedup in CTE\nWITH staged AS (\n  SELECT ... FROM source_table WHERE ...\n)\n-- Step 2: Aggregate / window cleanly\nSELECT ...\nFROM staged\nORDER BY ...;`,
    };
  }

  if (question.language === 'pyspark') {
    return {
      intro: `Clean 4-step PySpark plan for "${question.title}":`,
      steps: [
        {
          title: '1. Filter & Prune Columns Early',
          detail: 'Select only needed columns and apply WHERE filters first so fewer bytes cross any network shuffle.',
        },
        {
          title: '2. Check Skew & Join Sizes',
          detail: 'Use `F.broadcast(small_df)` when one side fits in RAM; isolate NULLs or enable AQE / key salting when hot keys cause stragglers.',
        },
        {
          title: '3. Stick to Built-In Expressions',
          detail: 'Prefer `pyspark.sql.functions` (`F.*`) over Python UDFs so Catalyst and Photon run fast natively.',
        },
        {
          title: '4. Size Output Partitions & Commit Safely',
          detail: 'Write idempotently (`overwrite` partition or `MERGE INTO`) with healthy ~128MB–1GB Parquet file sizes.',
        },
      ],
      patternTitle: 'Skew-Safe PySpark Pattern',
      patternCode: trackGuide.stepByStep.patternCode,
    };
  }

  return {
    intro: `Practical step-by-step workflow for "${question.title}":`,
    steps: [
      {
        title: '1. Clarify Inputs & Bounds',
        detail: `Focus on what "${cleanPrompt}" expects for normal, empty, duplicate, and boundary cases.`,
      },
      {
        title: '2. Pick Bounded-Memory Structures',
        detail: 'Stream large inputs with generators (`yield`), use `dict`/`set`/`deque`/`heapq` for fast O(1)/O(log K) lookups.',
      },
      {
        title: '3. Guard Failure & Retry Modes',
        detail: 'Quarantine bad records cleanly rather than crashing mid-batch, and keep operations idempotent on retries.',
      },
    ],
    patternTitle: 'Reference Structure',
    patternCode: hasAuthenticSol && question.solutionCode ? question.solutionCode : trackGuide.stepByStep.patternCode,
  };
}

function buildProblemEdgeCases(
  question: Question,
  cleanPrompt: string,
  hasAuthenticSol: boolean,
  glossaryTerms: StudyGuideTermDetail[]
): SelfContainedStudyGuide['edgeCases'] {
  const patternGuide = question.dsaPattern ? DSA_PATTERN_GUIDES[question.dsaPattern] : undefined;
  const termBlob = glossaryTerms.map((t) => t.term).join(' ');
  const isBespoke = stripPromptBoilerplate(question.prompt) === question.prompt.trim();
  const blob = [
    question.title,
    cleanPrompt,
    hasAuthenticSol ? question.solutionCode || '' : '',
    termBlob,
    ...(isBespoke ? question.constraints || [] : []),
  ]
    .join(' ')
    .toLowerCase();

  const cases: Array<{ caseTitle: string; whyItBreaks: string; exactRule: string }> = [];
  const seen = new Set<string>();
  const pushUnique = (item: { caseTitle: string; whyItBreaks: string; exactRule: string }) => {
    const key = item.caseTitle.toLowerCase().slice(0, 36);
    if (!seen.has(key)) {
      seen.add(key);
      cases.push(item);
    }
  };

  if (/\b(skew|salt|broadcast|spill)\b/.test(blob)) {
    pushUnique({
      caseTitle: 'NULL hot keys or broadcasting an oversized table',
      whyItBreaks: 'NULL join keys funnel millions of rows to 1 straggler task; broadcasting a growing table triggers Executor OOM.',
      exactRule: 'Filter/isolate NULL keys before joining, verify broadcast table size, or salt skewed keys across buckets.',
    });
  }

  if (/\b(nullif|ctr|ratio|percentage|float division|round\()\b/.test(blob)) {
    pushUnique({
      caseTitle: 'Dividing by zero or integer truncation (`2 / 3 = 0`)',
      whyItBreaks: 'A zero denominator crashes queries, while dividing two integers drops decimals.',
      exactRule: 'Multiply numerators by `1.0` or `100.0` first and wrap denominators with `NULLIF(denom, 0)`.',
    });
  }

  if (/\b(left join|outer join|zero-activity|0-match|including 0)\b/.test(blob)) {
    pushUnique({
      caseTitle: 'Filtering the optional right table in `WHERE` after a `LEFT JOIN`',
      whyItBreaks: 'Any condition like `WHERE right.status = ...` drops unmatched NULL rows and silently converts your query into an INNER JOIN.',
      exactRule: 'Put right-table filters inside the `ON` clause or inside a pre-filtered CTE, and use `COUNT(right.id)`.',
    });
  }

  if (/\b(not in|not exists|anti-join|three-valued)\b/.test(blob)) {
    pushUnique({
      caseTitle: 'One `NULL` inside `NOT IN (...)` hides every row',
      whyItBreaks: 'Because `id != NULL` evaluates to UNKNOWN, `NOT IN` returns zero rows whenever the subquery has even a single NULL.',
      exactRule: 'Use `NOT EXISTS (SELECT 1 ...)` or check `IS NULL` explicitly.',
    });
  }

  if (/\b(scd type 2|effective_from|effective_to)\b/.test(blob)) {
    pushUnique({
      caseTitle: 'Filtering `is_current = 1` on historical analytics',
      whyItBreaks: 'Using `is_current = 1` erases history and moves past spend into a customer’s newest tier.',
      exactRule: 'Join with `event_ts >= effective_from AND event_ts <= effective_to` (or resolved historical `_sk`).',
    });
  }

  if (/\b(partition pruning|date_trunc|micro-partition|sargable)\b/.test(blob)) {
    pushUnique({
      caseTitle: 'Wrapping a partitioned/clustered column inside a function in `WHERE`',
      whyItBreaks: 'Writing `WHERE DATE(ts) = ...` prevents the query planner from reading min/max storage stats, triggering a full scan.',
      exactRule: 'Use unwrapped range bounds (`ts >= "2026-11-01" AND ts < "2026-11-02"`).',
    });
  }

  if (isBespoke && question.constraints && question.constraints.length > 0 && question.trackId !== 'behavioral') {
    for (const c of question.constraints.slice(0, 2)) {
      pushUnique({
        caseTitle: `Constraint Check: ${c}`,
        whyItBreaks: 'Missing stated bounds, empty arrays, NULL values, or tied ranks causes wrong outputs or timeouts.',
        exactRule: `Trace a small input to verify your solution respects: ${c}`,
      });
    }
  }

  if (patternGuide) {
    for (const pitfall of patternGuide.pitfalls.slice(0, 2)) {
      pushUnique({
        caseTitle: `${patternGuide.shortLabel} Watch-Out`,
        whyItBreaks: pitfall,
        exactRule: 'Test your code mentally on empty `[]`, 1-element, and duplicate-value cases before finishing.',
      });
    }
  }

  // Fill up to 3–4 edge cases straight from the question's own selected glossary terms' tradeOffs
  for (const gt of glossaryTerms) {
    if (cases.length >= 4) break;
    const d = resolveFiveDimensions(gt);
    pushUnique({
      caseTitle: `${gt.term} Watch-Out`,
      whyItBreaks: d.tradeOff,
      exactRule: d.howUsed,
    });
  }

  return cases.slice(0, 4);
}

export function getProblemStudyGuide(question: Question): SelfContainedStudyGuide {
  const trackGuide = getTrackStudyGuide(question.trackId);
  const patternGuide = question.dsaPattern ? DSA_PATTERN_GUIDES[question.dsaPattern] : undefined;

  const cleanPrompt = stripPromptBoilerplate(question.prompt);
  const hasAuthenticSol = isAuthenticSolution(question);
  const meaningfulTags = getMeaningfulTags(question);
  const isBespokePrompt = cleanPrompt === question.prompt.trim();

  // Match text ONLY from authentic content belonging to THIS exact problem (never template constraints or tag boilerplate!)
  const primaryMatchText = [
    question.title,
    cleanPrompt,
    isBespokePrompt ? meaningfulTags.join(' ') : '',
    question.customDataset
      ? question.customDataset.tablePreviewNames.join(' ') +
        ' ' +
        question.customDataset.ddl
      : '',
  ].join(' \n ');

  const secondarySqlPythonText = hasAuthenticSol
    ? [primaryMatchText, question.solutionCode || ''].join(' \n ')
    : primaryMatchText;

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

  // 1. Add problem-specific schema/column cards ONLY when applicable to THIS problem
  for (const sc of buildQuestionSchemaCards(question, cleanPrompt, hasAuthenticSol)) {
    addTerm(sc);
  }

  // 2. For DSA / LeetNeet problems, extract specific matched DSA glossary cards
  const primaryMatched = matchGlossaryTermsForText(primaryMatchText, 6, {
    title: question.title,
    language: question.language,
    trackId: question.trackId,
  });

  // 3. Direct syntax & exact-term checks (1 card per individual term—no bulk unrelated dumps!)
  const titlePromptLower = `${question.title}\n${cleanPrompt}${isBespokePrompt ? `\n${meaningfulTags.join(' ')}` : ''}`.toLowerCase();
  const codeAndPromptLower = secondarySqlPythonText.toLowerCase();

  // Streaming Time Axes — ONLY add whichever specific time axis the question mentions (never bundle Ingestion Time blindly!)
  if (/\b(event time|event-time|event_ts|time axes|late event|late events|late arrival|late arrivals|watermark)\b/.test(titlePromptLower)) {
    addGlossaryById('event-time');
  }
  if (/\b(ingestion time|ingestion-time|ingest_ts|ingested_at|publish_time|_partitiontime|time axes)\b/.test(titlePromptLower)) {
    addGlossaryById('ingestion-time');
  }
  if (/\b(processing time|processing-time|processed_at|wall-clock|wall clock|time axes)\b/.test(titlePromptLower)) {
    addGlossaryById('processing-time');
  }
  if (/\bwatermark\w*\b/.test(titlePromptLower)) {
    addGlossaryById('watermarks');
  }
  if (/\b(allowed lateness|side output\w*|late event\w*|late arrival\w*)\b/.test(titlePromptLower)) {
    addGlossaryById('allowed-lateness');
  }
  if (/\b(data semantics|delivery semantics|exactly[- ]once|at[- ]least[- ]once|at[- ]most[- ]once)\b/.test(titlePromptLower)) {
    addGlossaryById('data-semantics');
  }

  // PySpark / Distributed terms — individual cards only
  if (/\b(key skew|data skew|skewed|skewjoin|straggler\w*|hot shard\w*|hot key\w*)\b/.test(titlePromptLower)) {
    addGlossaryById('key-skew');
  }
  if (/\bsalt(?:ed|ing)?\b/.test(titlePromptLower)) {
    addGlossaryById('salting');
  }
  if (/\bbroadcast\b/.test(titlePromptLower)) {
    addGlossaryById('broadcast-join');
  }
  if (/\b(aqe|adaptive query)\b/.test(titlePromptLower)) {
    addGlossaryById('spark-aqe');
  }
  if (/\b(spill\w*|oom)\b/.test(titlePromptLower) && question.trackId !== 'behavioral') {
    addGlossaryById('spark-spill');
  }
  if (/\bshuffle\w*\b/.test(titlePromptLower)) {
    addGlossaryById('spark-shuffle');
  }
  if (/\b(repartition\w*|coalesce\()\b/.test(titlePromptLower)) {
    addGlossaryById('spark-repartition-coalesce');
  }

  // Storage & Warehouse terms — strictly separate 1-term cards
  if (/\b(table partitioning|partitioned by|partition by date|hive partitioning|hidden partitioning|require_partition_filter|over-partition\w*)\b/.test(titlePromptLower)) {
    addGlossaryById('table-partitioning');
  }
  if (/\b(partition pruning|pruning|sargable|date_trunc)\b/.test(titlePromptLower)) {
    addGlossaryById('partition-pruning');
  }
  if (/\b(clustering|cluster by|z-?order|liquid clustering)\b/.test(titlePromptLower)) {
    addGlossaryById('table-clustering');
  }
  if (/\b(snowflake|micro-partition\w*|unistore)\b/.test(titlePromptLower) && question.trackId !== 'databricks') {
    addGlossaryById('snowflake-micro-partitions');
  }
  if (/\b(?:slot|slots|slot reservation|slot reservations|slot_ms)\b/.test(titlePromptLower) && !/\btime slot\b/.test(titlePromptLower)) {
    addGlossaryById('bigquery-slots');
  }
  if (/\b(paginat\w*|keyset|page_token|next_cursor)\b/.test(titlePromptLower)) {
    addGlossaryById('pagination');
  }
  if (/\b(delta processing|processing mode|incremental|full refresh|autoloader|auto loader)\b/.test(titlePromptLower)) {
    addGlossaryById('delta-processing-mode');
  }

  // Authentic SQL syntax extraction (inspect actual SQL query syntax in bespoke SQL questions)
  if ((question.language === 'sql' || question.datasetId) && hasAuthenticSol && question.solutionCode) {
    const sqlUpper = question.solutionCode.toUpperCase();
    if (/\bLEFT\s+JOIN\b/.test(sqlUpper) || /\bleft join\b/.test(titlePromptLower)) addGlossaryById('left-join-on-vs-where');
    if (/\bCROSS\s+JOIN\b/.test(sqlUpper)) addGlossaryById('sql-cross-join');
    if (/\bWITH\s+RECURSIVE\b/.test(sqlUpper)) addGlossaryById('cte-with-recursive');
    else if (/\bWITH\s+[A-Z0-9_]+\s+AS\s*\(/.test(sqlUpper)) addGlossaryById('sql-cte');
    if (/\bNOT\s+EXISTS\b/.test(sqlUpper) || /\bNOT\s+IN\b/.test(titlePromptLower)) addGlossaryById('not-exists-vs-not-in');
    if (/\bROW_NUMBER\s*\(/.test(sqlUpper)) addGlossaryById('sql-row-number');
    if (/\bDENSE_RANK\s*\(/.test(sqlUpper)) addGlossaryById('sql-dense-rank');
    if (/\bRANK\s*\(/.test(sqlUpper)) addGlossaryById('sql-rank');
    if (/\bLAG\s*\(/.test(sqlUpper)) addGlossaryById('sql-lag');
    if (/\bLEAD\s*\(/.test(sqlUpper)) addGlossaryById('sql-lead');
    if (/\b(LAST_VALUE|FIRST_VALUE)\s*\(/.test(sqlUpper)) addGlossaryById('sql-last-first-value');
    if (/\bROWS\s+BETWEEN\b/.test(sqlUpper)) addGlossaryById('rows-between');
    if (/\bRANGE\s+BETWEEN\b/.test(sqlUpper)) addGlossaryById('range-between');
    if (/\bPARTITION\s+BY\b/.test(sqlUpper)) addGlossaryById('partition-by');
    if (/\bOVER\s*\([^)]*ORDER\s+BY\b/.test(sqlUpper)) addGlossaryById('order-by-window');
    if (/\bQUALIFY\b/.test(sqlUpper)) addGlossaryById('qualify-clause');
    if (/\bCASE\s+WHEN\b/.test(sqlUpper)) addGlossaryById('sql-case-when');
    if (/\bCOALESCE\s*\(/.test(sqlUpper)) addGlossaryById('sql-coalesce');
    if (/\bNULLIF\s*\(/.test(sqlUpper)) addGlossaryById('sql-nullif');
    if (/\bIS\s+NULL\b/.test(sqlUpper) && !/\bLEFT\s+JOIN\b/.test(sqlUpper)) addGlossaryById('sql-three-valued-null');
    if (/\bCOUNT\s*\(\s*DISTINCT\b/.test(sqlUpper)) addGlossaryById('sql-count-distinct');
    else if (/\bSELECT\s+DISTINCT\b/.test(sqlUpper)) addGlossaryById('sql-distinct');
    if (/\bGROUP_CONCAT\s*\(|\bSTRING_AGG\s*\(/.test(sqlUpper)) addGlossaryById('sql-string-agg');
    if (/\bUNION\s+ALL\b/.test(sqlUpper)) addGlossaryById('sql-union-all');
    if (/\b(UNNEST|JSON_EACH)\s*\(/.test(sqlUpper)) addGlossaryById('unnest-array-agg');
    if (/\bMERGE\s+INTO\b/.test(sqlUpper)) addGlossaryById('merge-upsert');
    if (/\bHAVING\b/.test(sqlUpper)) addGlossaryById('sql-having');
    if (/\bGROUP\s+BY\b/.test(sqlUpper)) addGlossaryById('sql-group-by');
    if (/\bLIMIT\b|\bOFFSET\b/.test(sqlUpper)) addGlossaryById('sql-limit-offset');
    if (/\bROUND\s*\(|100\.0|1\.0\s*\*/.test(sqlUpper)) addGlossaryById('sql-float-division');
    if (/\b(LOWER|UPPER|TRIM|LENGTH|SUBSTR)\s*\(/.test(sqlUpper)) addGlossaryById('sql-string-funcs');
    if (/\bWHERE\b/.test(sqlUpper) && glossaryTerms.length < 4) addGlossaryById('sql-where-filtering');
    if (/\bORDER\s+BY\b/.test(sqlUpper) && glossaryTerms.length < 5) addGlossaryById('sql-order-by');
    if (/\bSELECT\b/.test(sqlUpper) && glossaryTerms.length < 3) addGlossaryById('sql-select-projection');
  }

  // Authentic Python / DSA construct extraction
  if (hasAuthenticSol && question.solutionCode && (question.language === 'python' || question.language === 'pyspark')) {
    if (/\byield\b/.test(codeAndPromptLower)) addGlossaryById('python-generators');
    if (/\bdeque\b/.test(codeAndPromptLower)) addGlossaryById('dsa-deque');
    if (/\bheapq\b/.test(codeAndPromptLower)) addGlossaryById('dsa-heap');
  }

  // 4. Add remaining high-relevance matched glossary cards from this question's title + cleanPrompt
  for (const pm of primaryMatched) {
    if (glossaryTerms.length >= 7) break;
    addTerm(pm);
  }

  // 5. Dynamically extract ANY uncovered specific technical terms/phrases straight from this question's title & cleanPrompt
  const uncovered = extractUncoveredTitleTerms(question, cleanPrompt, glossaryTerms);
  for (const ut of uncovered) {
    if (glossaryTerms.length >= 9) break;
    addTerm(ut);
  }

  // Last-resort safeguard only if somehow < 2 cards exist (never dumps unrelated track boilerplate)
  if (glossaryTerms.length === 0) {
    addTerm({
      term: question.title.replace(/^\d+\.\s*/, ''),
      category: 'Core Problem Focus',
      plainMeaning: cleanPrompt || question.title,
      howToUse: 'Break the problem into clear inputs, transformation rules, edge cases, and expected output.',
      whatItIs: cleanPrompt || question.title,
      whyUsed: 'Ensures accurate, predictable behavior across normal inputs and boundary edge cases.',
      whatIsUsed: meaningfulTags.join(', ') || question.language || 'Core logic',
      howUsed: 'Trace a small concrete example step by step before writing your final solution.',
      whereUsed: 'Technical interviews and production data engineering workflows.',
      tradeOff: 'Always double-check empty inputs, NULL values, ties, and memory limits.',
    });
  }

  const trimmedGlossary = glossaryTerms.slice(0, 9);

  const summary = patternGuide
    ? `Applies ${patternGuide.name}: ${patternGuide.mentalModel}`
    : `${cleanPrompt}${cleanPrompt.endsWith('.') ? '' : '.'}`;

  const domainHook = question.customDataset
    ? `Uses live table(s) ${question.customDataset.tablePreviewNames.join(', ')} to verify exact SQL output.`
    : question.architectureSpec
    ? `Focuses on reliable production pipeline design (${meaningfulTags.slice(0, 3).join(', ') || 'Architecture'}).`
    : question.modelingSpec
    ? `Focuses on clean warehouse schema grain and query performance.`
    : `Focuses on ${meaningfulTags.slice(0, 3).join(', ') || question.title}.`;

  return {
    id: `problem-${question.id}`,
    kind: 'problem',
    badgeLabel: `${question.leetcodeNumber ? `LC #${question.leetcodeNumber} · ` : ''}Problem #${String(question.number).padStart(3, '0')} Study Guide`,
    title: `Study Guide — ${question.title}`,
    subtitle: `${question.company} · ${question.difficulty} · Every term in this exact question explained in simple plain English.`,
    bigPicture: {
      summary,
      whyItMatters: domainHook,
      coreMentalModel: patternGuide
        ? `${patternGuide.mentalModel} Target: ${patternGuide.complexityTemplate.time} time, ${patternGuide.complexityTemplate.space} space.`
        : trackGuide.bigPicture.coreMentalModel,
    },
    glossaryTerms: trimmedGlossary,
    stepByStep: buildStepByStep(question, cleanPrompt, hasAuthenticSol, trackGuide),
    workedExample: buildWorkedExample(question, cleanPrompt, trackGuide),
    edgeCases: buildProblemEdgeCases(question, cleanPrompt, hasAuthenticSol, trimmedGlossary),
  };
}

export function buildQuestionStudyCards(question: Question): StudyGuideTermDetail[] {
  return getProblemStudyGuide(question).glossaryTerms;
}

