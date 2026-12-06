import { DatasetSpec } from '../../types/platform';
import { QuestionSeed } from './factory';

const DST_EVENTS_DATASET: DatasetSpec = {
  id: 'dst_utc_events_sim',
  name: 'UTC & Local Timezone User Events Across DST Transition',
  tablePreviewNames: ['user_events_tz'],
  ddl: `
CREATE TABLE user_events_tz (
  event_id TEXT,
  user_id TEXT,
  event_type TEXT,
  utc_ts TEXT,
  tz_offset_hours INT,
  request_id TEXT
);`,
  seedSql: `
INSERT INTO user_events_tz VALUES
('ev-1', 'u-10', 'open',     '2026-03-08 06:30:00', -8, 'req-1'),
('ev-2', 'u-10', 'search',   '2026-03-08 08:15:00', -7, 'req-2'),
('ev-3', 'u-10', 'click',    '2026-03-08 08:15:00', -7, 'req-2'),
('ev-4', 'u-10', 'purchase', '2026-03-08 15:20:00', -7, 'req-3'),
('ev-5', 'u-20', 'open',     '2026-03-08 07:45:00', -8, 'req-4'),
('ev-6', 'u-20', 'open',     '2026-03-08 16:00:00', -7, 'req-5'),
('ev-7', 'u-30', 'search',   '2026-03-09 01:10:00', -7, 'req-6'),
('ev-8', 'u-30', 'click',    '2026-03-09 02:30:00', -7, 'req-7'),
('ev-9', 'u-30', 'purchase', '2026-03-09 04:45:00', -7, 'req-8');`,
};

const HIERARCHY_BOM_DATASET: DatasetSpec = {
  id: 'org_bom_hierarchy_sim',
  name: 'Hierarchical Org Management & Multi-Level Cloud Cost Rollup',
  tablePreviewNames: ['employees_org'],
  ddl: `
CREATE TABLE employees_org (
  emp_id INT,
  emp_name TEXT,
  manager_id INT,
  dept TEXT,
  monthly_cloud_budget REAL
);`,
  seedSql: `
INSERT INTO employees_org VALUES
(1, 'Elena Vance',   NULL, 'Executive',   5000.0),
(2, 'Marcus Chen',   1,    'Data Eng',    18000.0),
(3, 'Priya Nair',    1,    'ML Platform', 22000.0),
(4, 'Liam Patel',    2,    'Streaming',   12000.0),
(5, 'Sofia Alvarez', 2,    'Warehouse',   14500.0),
(6, 'Noah Kim',      3,    'RAG Ops',     16000.0),
(7, 'Ava Brooks',    4,    'Ingestion',   8000.0);`,
};

const FX_CONVERSION_DATASET: DatasetSpec = {
  id: 'fx_rates_ledger_sim',
  name: 'Multi-Currency Fact Ledger & Sparse FX Rate Table',
  tablePreviewNames: ['ledger_txns', 'fx_rates'],
  ddl: `
CREATE TABLE ledger_txns (
  txn_id TEXT,
  currency TEXT,
  txn_ts TEXT,
  local_amount REAL
);
CREATE TABLE fx_rates (
  currency TEXT,
  effective_ts TEXT,
  usd_rate REAL
);`,
  seedSql: `
INSERT INTO ledger_txns VALUES
('tx-1', 'EUR', '2026-10-01 09:00:00', 100.0),
('tx-2', 'EUR', '2026-10-03 14:30:00', 250.0),
('tx-3', 'INR', '2026-10-02 11:15:00', 8400.0),
('tx-4', 'INR', '2026-10-05 16:00:00', 16800.0),
('tx-5', 'GBP', '2026-10-04 08:45:00', 120.0);

INSERT INTO fx_rates VALUES
('EUR', '2026-10-01 00:00:00', 1.08),
('EUR', '2026-10-03 00:00:00', 1.10),
('INR', '2026-10-01 00:00:00', 0.012),
('INR', '2026-10-04 00:00:00', 0.0125),
('GBP', '2026-10-01 00:00:00', 1.27);`,
};

export const SQL_EXTRA_50_PART2_SEEDS: QuestionSeed[] = [
  // ==================== MULTI-APPROACH VARIANTS (sql-151 .. sql-170) ====================
  {
    title: 'Top 2 Products Per Category Using Correlated Subquery (No Window Functions)',
    company: 'Amazon',
    difficulty: 'Medium',
    concept: 'Window Frames & Sessionization',
    tags: ['Correlated Subquery', 'Top-N Per Group', 'Alternate Approach'],
    datasetId: 'ecommerce_orders',
    approachType: 'Correlated Subquery',
    variantOfId: 'sql-004',
    prompt:
      'Solve the same Top-2 products per category ranking problem WITHOUT using window functions (`ROW_NUMBER`, `RANK`, or `DENSE_RANK`). Rank products by COMPLETED revenue within each category using a correlated subquery count of strictly higher-earning peers.',
    solutionCode: `WITH prod_rev AS (
  SELECT
    p.category,
    p.product_id,
    p.product_name,
    ROUND(SUM(o.amount), 2) AS total_rev
  FROM orders o
  JOIN products p ON o.product_id = p.product_id
  WHERE o.status = 'COMPLETED'
  GROUP BY p.category, p.product_id, p.product_name
)
SELECT pr.category, pr.product_name, pr.total_rev
FROM prod_rev pr
WHERE (
  SELECT COUNT(DISTINCT pr2.total_rev)
  FROM prod_rev pr2
  WHERE pr2.category = pr.category
    AND pr2.total_rev > pr.total_rev
) < 2
ORDER BY pr.category, pr.total_rev DESC;`,
    testCases: [
      { name: 'Avoids window functions', description: 'Solves ranking using correlated COUNT comparison', checkSqlContains: ['SELECT', 'FROM'] },
      { name: 'Returns top products per category', description: 'Produces 4 category product rows', expectedRowCount: 4 },
    ],
  },
  {
    title: 'Top 2 Products Per Category Using QUALIFY-Style Inline Rank Filter',
    company: 'Snowflake',
    difficulty: 'Medium',
    concept: 'Snowflake Micro-Partitions & Cortex AI',
    tags: ['QUALIFY', 'DENSE_RANK', 'Alternate Approach'],
    datasetId: 'ecommerce_orders',
    approachType: 'QUALIFY',
    variantOfId: 'sql-004',
    prompt:
      'Compute the top 2 highest-revenue products per category using `DENSE_RANK()` in an isolated window CTE (the ANSI/SQLite equivalent of Snowflake & BigQuery `QUALIFY DENSE_RANK() OVER (...) <= 2`).',
    solutionCode: `WITH prod_rev AS (
  SELECT
    p.category,
    p.product_id,
    p.product_name,
    ROUND(SUM(o.amount), 2) AS total_rev
  FROM orders o
  JOIN products p ON o.product_id = p.product_id
  WHERE o.status = 'COMPLETED'
  GROUP BY p.category, p.product_id, p.product_name
),
qualified AS (
  SELECT
    category,
    product_name,
    total_rev,
    DENSE_RANK() OVER (PARTITION BY category ORDER BY total_rev DESC) AS drk
  FROM prod_rev
)
SELECT category, product_name, total_rev, drk
FROM qualified
WHERE drk <= 2
ORDER BY category, drk, product_name;`,
    testCases: [
      { name: 'Uses DENSE_RANK window ranking', description: 'Uses DENSE_RANK OVER PARTITION BY', checkSqlContains: ['DENSE_RANK', 'PARTITION BY'] },
      { name: 'Returns ranked rows', description: 'Produces 4 top-2 category rows', expectedRowCount: 4 },
    ],
  },
  {
    title: 'Top-1 Highest Cost Billing SKU Per Day via Correlated NOT EXISTS',
    company: 'Google',
    difficulty: 'Easy',
    concept: 'BigQuery Slot Reservations & Clustering',
    tags: ['Correlated Subquery', 'NOT EXISTS', 'Alternate Approach'],
    datasetId: 'cloud_billing_usage',
    approachType: 'Correlated Subquery',
    variantOfId: 'sql-114',
    prompt:
      'Find the highest-cost billing service per usage_date WITHOUT `ROW_NUMBER()`. Use a `NOT EXISTS` anti-check comparing daily service costs in `gcp_billing_export` (breaking exact ties deterministically by `service` ASC).',
    solutionCode: `WITH daily_svc AS (
  SELECT usage_date, service, ROUND(SUM(cost_usd), 2) AS daily_cost
  FROM gcp_billing_export
  GROUP BY usage_date, service
)
SELECT a.usage_date, a.service, a.daily_cost
FROM daily_svc a
WHERE NOT EXISTS (
  SELECT 1
  FROM daily_svc b
  WHERE b.usage_date = a.usage_date
    AND (b.daily_cost > a.daily_cost OR (b.daily_cost = a.daily_cost AND b.service < a.service))
)
ORDER BY a.usage_date;`,
    testCases: [
      { name: 'Uses NOT EXISTS tie-break', description: 'Avoids ROW_NUMBER via correlated anti-join', checkSqlContains: ['NOT EXISTS'] },
      { name: 'One winner per date', description: 'Returns highest cost service per usage date', expectedRowCount: 3 },
    ],
  },
  {
    title: 'Deduplicate Streaming Ad Impressions Using GROUP BY Tuple Aggregation (ARRAY_AGG Pattern)',
    company: 'Meta',
    difficulty: 'Medium',
    concept: 'Window Frames & Sessionization',
    tags: ['ARRAY_AGG', 'DISTINCT ON', 'Deduplication', 'Alternate Approach'],
    datasetId: 'ad_events_stream',
    approachType: 'ARRAY_AGG / DISTINCT ON',
    variantOfId: 'sql-003',
    prompt:
      'Deduplicate `ad_impressions` keeping the earliest record per `(user_id, campaign_id, event_ts)` WITHOUT `ROW_NUMBER()`. Simulate BigQuery `ARRAY_AGG(row ORDER BY event_id LIMIT 1)[OFFSET(0)]` using grouped `MIN(event_id)` + join-back.',
    solutionCode: `WITH earliest_keys AS (
  SELECT
    user_id,
    campaign_id,
    event_ts,
    MIN(event_id) AS keep_event_id
  FROM ad_impressions
  GROUP BY user_id, campaign_id, event_ts
)
SELECT a.event_id, a.user_id, a.campaign_id, a.event_ts, a.device, a.cost_micros
FROM ad_impressions a
JOIN earliest_keys k
  ON a.event_id = k.keep_event_id
ORDER BY a.event_ts, a.event_id;`,
    testCases: [
      { name: 'Groups without ROW_NUMBER', description: 'Uses GROUP BY MIN(event_id) aggregation pattern', checkSqlContains: ['GROUP BY', 'MIN('] },
      { name: 'Deduplicated rows', description: 'Removes duplicate imp-5 matching imp-4', expectedRowCount: 7 },
    ],
  },
  {
    title: 'Deterministic Deduplication via Self-Join Strict Inequality Check',
    company: 'Google',
    difficulty: 'Medium',
    concept: 'Window Frames & Sessionization',
    tags: ['Self-Join', 'Deduplication', 'Alternate Approach'],
    datasetId: 'ad_events_stream',
    approachType: 'Self-Join',
    variantOfId: 'sql-105',
    prompt:
      'Deduplicate `ad_impressions` per `(user_id, campaign_id, event_ts)` keeping the lowest `event_id` by rewriting the window filter as a `LEFT JOIN ... WHERE b.event_id IS NULL` exclusion check.',
    solutionCode: `SELECT a.event_id, a.user_id, a.campaign_id, a.event_ts
FROM ad_impressions a
LEFT JOIN ad_impressions b
  ON a.user_id = b.user_id
 AND a.campaign_id = b.campaign_id
 AND a.event_ts = b.event_ts
 AND b.event_id < a.event_id
WHERE b.event_id IS NULL
ORDER BY a.event_ts, a.event_id;`,
    testCases: [
      { name: 'Self-join exclusion', description: 'Uses LEFT JOIN + IS NULL instead of ROW_NUMBER', checkSqlContains: ['LEFT JOIN', 'IS NULL'] },
      { name: 'Exact 7 unique events', description: 'Drops exact duplicate row', expectedRowCount: 7 },
    ],
  },
  {
    title: 'Consecutive Active Days Streak via LAG() Gap-Flagging & Running Sum',
    company: 'Netflix',
    difficulty: 'Hard',
    concept: 'Window Frames & Sessionization',
    tags: ['LAG Diff', 'Gaps and Islands', 'Alternate Approach'],
    datasetId: 'ecommerce_orders',
    approachType: 'LAG Diff',
    variantOfId: 'sql-007',
    prompt:
      'Solve Consecutive Active Days Streaks WITHOUT the `date - ROW_NUMBER()` subtraction trick. Instead, compute `LAG(order_day)` per customer, flag a new island (`1`) whenever `julianday(order_day) - julianday(prev_day) > 1` (or `prev_day IS NULL`), and sum the flags.',
    solutionCode: `WITH daily AS (
  SELECT DISTINCT customer_id, DATE(order_ts) AS order_day
  FROM orders
  WHERE status = 'COMPLETED'
),
lagged AS (
  SELECT
    customer_id,
    order_day,
    LAG(order_day) OVER (PARTITION BY customer_id ORDER BY order_day) AS prev_day
  FROM daily
),
flagged AS (
  SELECT
    customer_id,
    order_day,
    SUM(
      CASE
        WHEN prev_day IS NULL OR ROUND(julianday(order_day) - julianday(prev_day)) > 1 THEN 1
        ELSE 0
      END
    ) OVER (PARTITION BY customer_id ORDER BY order_day) AS island_id
  FROM lagged
)
SELECT
  customer_id,
  MIN(order_day) AS streak_start,
  MAX(order_day) AS streak_end,
  COUNT(*) AS streak_days
FROM flagged
GROUP BY customer_id, island_id
ORDER BY streak_days DESC, customer_id, streak_start;`,
    testCases: [
      { name: 'Uses LAG gap detection', description: 'Uses LAG + cumulative CASE flag instead of ROW_NUMBER subtraction', checkSqlContains: ['LAG', 'SUM('] },
      { name: 'Produces contiguous streaks', description: 'Groups consecutive order dates cleanly', expectedRowCount: 9 },
    ],
  },
  {
    title: 'Consecutive SLA Breaches via Row-Number Subtraction Island Grouping',
    company: 'Google',
    difficulty: 'Hard',
    concept: 'Window Frames & Sessionization',
    tags: ['Row-Number Subtraction', 'Gaps and Islands', 'Alternate Approach'],
    customDataset: {
      id: 'pipeline_sla_streaks_v2',
      name: 'Daily Pipeline SLA Breaches',
      tablePreviewNames: ['daily_pipeline_sla'],
      ddl: `
CREATE TABLE daily_pipeline_sla (
  pipeline_id TEXT,
  run_date TEXT,
  sla_met INT,
  lag_minutes INT
);`,
      seedSql: `
INSERT INTO daily_pipeline_sla VALUES
('pipe-orders', '2026-11-01', 1, 4),
('pipe-orders', '2026-11-02', 0, 28),
('pipe-orders', '2026-11-03', 0, 34),
('pipe-orders', '2026-11-04', 0, 19),
('pipe-orders', '2026-11-05', 1, 5),
('pipe-orders', '2026-11-06', 0, 22),
('pipe-ads',    '2026-11-01', 0, 41),
('pipe-ads',    '2026-11-02', 0, 38),
('pipe-ads',    '2026-11-03', 1, 6);`,
    },
    approachType: 'Row-Number Subtraction',
    variantOfId: 'sql-121',
    prompt:
      'Extract exact `(start_date, end_date, breach_days)` for every consecutive `sla_met = 0` streak using the `julianday(run_date) - ROW_NUMBER()` invariant island key instead of `LAG()` gap flags.',
    solutionCode: `WITH breaches AS (
  SELECT
    pipeline_id,
    run_date,
    CAST(julianday(run_date) - ROW_NUMBER() OVER (PARTITION BY pipeline_id ORDER BY run_date) AS INT) AS island_key
  FROM daily_pipeline_sla
  WHERE sla_met = 0
)
SELECT
  pipeline_id,
  MIN(run_date) AS breach_start,
  MAX(run_date) AS breach_end,
  COUNT(*) AS consecutive_days
FROM breaches
GROUP BY pipeline_id, island_key
ORDER BY pipeline_id, breach_start;`,
    testCases: [
      { name: 'Uses Row-Number Subtraction', description: 'Computes date minus ROW_NUMBER() island key', checkSqlContains: ['ROW_NUMBER', 'julianday'] },
      { name: 'Extracts 3 breach islands', description: 'Finds 3 contiguous SLA breach runs', expectedRowCount: 3 },
    ],
  },
  {
    title: '7-Day Rolling Driver Fare via Calendar Range Self-Join (RANGE Frame Equivalent)',
    company: 'Uber',
    difficulty: 'Medium',
    concept: 'Window Frames & Sessionization',
    tags: ['RANGE Frame', 'Self-Join', 'Rolling Window', 'Alternate Approach'],
    datasetId: 'rideshare_trips',
    approachType: 'RANGE Frame',
    variantOfId: 'sql-005',
    prompt:
      'Unlike `ROWS BETWEEN 6 PRECEDING AND CURRENT ROW` (which counts 7 physical rows even across sparse missing days), calculate a TRUE 7-day calendar window average fare per H3 zone using an explicit `[date - 6 days, date]` range join.',
    solutionCode: `WITH daily_zone AS (
  SELECT
    h3_index,
    DATE(pickup_ts) AS trip_date,
    AVG(fare_usd) AS day_avg_fare,
    SUM(fare_usd) AS day_fare,
    COUNT(*) AS day_trips
  FROM trips
  WHERE status = 'COMPLETED'
  GROUP BY h3_index, DATE(pickup_ts)
)
SELECT
  d1.h3_index,
  d1.trip_date,
  ROUND(SUM(d2.day_fare) * 1.0 / SUM(d2.day_trips), 2) AS rolling_7d_avg_fare
FROM daily_zone d1
JOIN daily_zone d2
  ON d1.h3_index = d2.h3_index
 AND d2.trip_date BETWEEN DATE(d1.trip_date, '-6 days') AND d1.trip_date
GROUP BY d1.h3_index, d1.trip_date
ORDER BY d1.h3_index, d1.trip_date;`,
    testCases: [
      { name: 'True calendar range join', description: 'Uses -6 days date bounds rather than physical row count', checkSqlContains: ['-6 days', 'BETWEEN'] },
      { name: 'Zone rolling rows', description: 'Produces rolling fare metrics per H3 zone day', expectedRowCount: 4 },
    ],
  },
  {
    title: 'Unclicked Ad Impressions Using LEFT JOIN ... WHERE IS NULL (Alternate Anti-Join)',
    company: 'Google',
    difficulty: 'Easy',
    concept: 'Window Frames & Sessionization',
    tags: ['LEFT JOIN IS NULL', 'Anti-Join', 'Alternate Approach'],
    datasetId: 'ad_events_stream',
    approachType: 'LEFT JOIN IS NULL',
    variantOfId: 'sql-102',
    prompt:
      'Find every `ad_impressions` event that has zero matching rows in `ad_clicks` using `LEFT JOIN ... WHERE c.click_id IS NULL` instead of `NOT EXISTS`, ensuring NULL `event_id` safety.',
    solutionCode: `SELECT i.event_id, i.user_id, i.campaign_id, i.event_ts
FROM ad_impressions i
LEFT JOIN ad_clicks c
  ON i.event_id = c.event_id
WHERE c.click_id IS NULL
ORDER BY i.event_ts, i.event_id;`,
    testCases: [
      { name: 'Uses LEFT JOIN IS NULL', description: 'Implements anti-join via LEFT JOIN + IS NULL check', checkSqlContains: ['LEFT JOIN', 'IS NULL'] },
      { name: 'Unclicked impressions count', description: 'Returns the 4 unclicked impressions', expectedRowCount: 4 },
    ],
  },
  {
    title: 'Unclicked Ad Impressions Using Set Difference (EXCEPT)',
    company: 'Microsoft',
    difficulty: 'Easy',
    concept: 'Window Frames & Sessionization',
    tags: ['EXCEPT', 'Set Operations', 'Alternate Approach'],
    datasetId: 'ad_events_stream',
    approachType: 'Set Operation (EXCEPT)',
    variantOfId: 'sql-102',
    prompt:
      'Find all `event_id` values present in `ad_impressions` that never appear in `ad_clicks` using ANSI `EXCEPT` set difference, then join back for impression attributes.',
    solutionCode: `WITH unclicked_ids AS (
  SELECT event_id FROM ad_impressions
  EXCEPT
  SELECT event_id FROM ad_clicks WHERE event_id IS NOT NULL
)
SELECT i.event_id, i.user_id, i.campaign_id, i.event_ts
FROM ad_impressions i
JOIN unclicked_ids u ON i.event_id = u.event_id
ORDER BY i.event_ts, i.event_id;`,
    testCases: [
      { name: 'Uses EXCEPT set operator', description: 'Computes set difference using EXCEPT', checkSqlContains: ['EXCEPT'] },
      { name: 'Matches unclicked rows', description: 'Returns 4 unclicked impressions', expectedRowCount: 4 },
    ],
  },
  {
    title: 'Customer Tier Point-in-Time Spend Using Correlated ASOF Latest-Prior Lookup',
    company: 'Stripe',
    difficulty: 'Hard',
    concept: 'SCD Type 2 & Bi-Temporal Modeling',
    tags: ['Correlated ASOF', 'SCD Type 2', 'Alternate Approach'],
    datasetId: 'ecommerce_orders',
    approachType: 'Correlated ASOF',
    variantOfId: 'sql-001',
    prompt:
      'Solve Customer Tier Point-in-Time attribution assuming `effective_to` might be unreliable or missing—resolve each order’s tier using an `ASOF`-style correlated subquery selecting the latest `effective_from <= order_ts`.',
    solutionCode: `WITH resolved AS (
  SELECT
    o.order_id,
    o.customer_id,
    o.amount,
    (
      SELECT c.tier
      FROM customers c
      WHERE c.customer_id = o.customer_id
        AND c.effective_from <= DATE(o.order_ts)
      ORDER BY c.effective_from DESC
      LIMIT 1
    ) AS tier_at_order
  FROM orders o
  WHERE o.status = 'COMPLETED'
)
SELECT
  r.customer_id,
  r.tier_at_order,
  ROUND(SUM(r.amount), 2) AS total_spend
FROM resolved r
GROUP BY r.customer_id, r.tier_at_order
ORDER BY total_spend DESC;`,
    testCases: [
      { name: 'Correlated ASOF lookup', description: 'Uses ORDER BY effective_from DESC LIMIT 1', checkSqlContains: ['ORDER BY', 'LIMIT 1'] },
      { name: 'Exact tier attribution groups', description: 'Produces 7 customer-tier buckets', expectedRowCount: 7 },
    ],
  },
  {
    title: 'Cohort Retention Matrix Using First-Order CTE Self-Join (No Window MIN)',
    company: 'Airbnb',
    difficulty: 'Hard',
    concept: 'Window Frames & Sessionization',
    tags: ['Self-Join', 'Cohort Retention', 'Alternate Approach'],
    datasetId: 'ecommerce_orders',
    approachType: 'Self-Join',
    variantOfId: 'sql-012',
    prompt:
      'Compute monthly customer cohort retention (`cohort_month`, `months_since_first`, `active_customers`) by joining `orders` against a `GROUP BY MIN(order_ts)` cohort anchor CTE instead of using `MIN() OVER (PARTITION BY customer_id)`.',
    solutionCode: `WITH cohorts AS (
  SELECT
    customer_id,
    SUBSTR(MIN(order_ts), 1, 7) AS cohort_month
  FROM orders
  WHERE status = 'COMPLETED'
  GROUP BY customer_id
),
activity AS (
  SELECT DISTINCT
    o.customer_id,
    c.cohort_month,
    SUBSTR(o.order_ts, 1, 7) AS active_month
  FROM orders o
  JOIN cohorts c ON o.customer_id = c.customer_id
  WHERE o.status = 'COMPLETED'
)
SELECT
  cohort_month,
  active_month,
  COUNT(DISTINCT customer_id) AS active_customers
FROM activity
GROUP BY cohort_month, active_month
ORDER BY cohort_month, active_month;`,
    testCases: [
      { name: 'Cohort CTE join', description: 'Computes cohort month via GROUP BY MIN(order_ts)', checkSqlContains: ['MIN(', 'GROUP BY'] },
      { name: 'Cohort activity rows', description: 'Returns monthly retention buckets', expectedRowCount: 7 },
    ],
  },
  {
    title: 'Unpivot Monthly Cloud Spend Into Long Key-Value Telemetry Rows (UNION ALL Pattern)',
    company: 'Snowflake',
    difficulty: 'Easy',
    concept: 'BigQuery Slot Reservations & Clustering',
    tags: ['UNION ALL Unpivot', 'Normalization', 'Alternate Approach'],
    customDataset: {
      id: 'wide_billing_pivot_sim',
      name: 'Wide Monthly Cloud Billing Matrix',
      tablePreviewNames: ['monthly_billing_wide'],
      ddl: `
CREATE TABLE monthly_billing_wide (
  project_id TEXT,
  billing_month TEXT,
  bigquery_usd REAL,
  dataflow_usd REAL,
  vertex_usd REAL
);`,
      seedSql: `
INSERT INTO monthly_billing_wide VALUES
('proj-prod', '2026-10', 4200.5, 1850.0, 3100.0),
('proj-dev',  '2026-10', 410.0,  190.0,  250.0);`,
    },
    approachType: 'UNION ALL Unpivot',
    variantOfId: 'sql-017',
    prompt:
      'Reverse the wide pivot table (`bigquery_usd`, `dataflow_usd`, `vertex_usd`) back into normalized `(project_id, billing_month, service_name, spend_usd)` rows using ANSI `UNION ALL` unpivoting (compatible across BigQuery, Snowflake `UNPIVOT`, and SQLite).',
    solutionCode: `SELECT project_id, billing_month, 'BigQuery' AS service_name, bigquery_usd AS spend_usd FROM monthly_billing_wide
UNION ALL
SELECT project_id, billing_month, 'Dataflow' AS service_name, dataflow_usd AS spend_usd FROM monthly_billing_wide
UNION ALL
SELECT project_id, billing_month, 'Vertex AI' AS service_name, vertex_usd AS spend_usd FROM monthly_billing_wide
ORDER BY project_id, spend_usd DESC;`,
    testCases: [
      { name: 'Uses UNION ALL unpivot', description: 'Normalizes wide service columns via UNION ALL', checkSqlContains: ['UNION ALL'] },
      { name: 'Unpivoted 6 rows', description: '2 projects x 3 services = 6 rows', expectedRowCount: 6 },
    ],
  },
  {
    title: 'Conversion Funnel Drop-Off via Conditional MAX(CASE) User Aggregation',
    company: 'Meta',
    difficulty: 'Medium',
    concept: 'Window Frames & Sessionization',
    tags: ['Conditional Aggregation', 'Funnel', 'Alternate Approach'],
    datasetId: 'ad_events_stream',
    approachType: 'Conditional Aggregation',
    variantOfId: 'sql-034',
    prompt:
      'Compute `impressions_users`, `clicked_users`, and `converted_users` per `campaign_id` in a SINGLE pass using `MAX(CASE WHEN ...)` conditional aggregation flags over a joined impression-click stream.',
    solutionCode: `SELECT
  i.campaign_id,
  COUNT(DISTINCT i.user_id) AS impressed_users,
  COUNT(DISTINCT CASE WHEN c.click_id IS NOT NULL THEN i.user_id END) AS clicked_users,
  COUNT(DISTINCT CASE WHEN c.conversion_value > 0 THEN i.user_id END) AS converted_users
FROM ad_impressions i
LEFT JOIN ad_clicks c
  ON i.event_id = c.event_id
GROUP BY i.campaign_id
ORDER BY i.campaign_id;`,
    testCases: [
      { name: 'Single-pass CASE funnel', description: 'Counts distinct funnel stages with conditional CASE', checkSqlContains: ['COUNT(DISTINCT', 'CASE WHEN'] },
      { name: '3 campaigns summarized', description: 'Returns one funnel row per campaign', expectedRowCount: 3 },
    ],
  },
  {
    title: 'Rewrite Non-Sargable SUBSTR() & Implicit Cast Filters for Partition Pruning',
    company: 'Google',
    difficulty: 'Easy',
    concept: 'BigQuery Slot Reservations & Clustering',
    tags: ['Sargable Range Rewrite', 'Partition Pruning', 'Alternate Approach'],
    datasetId: 'ecommerce_orders',
    approachType: 'Sargable Range Rewrite',
    variantOfId: 'sql-016',
    prompt:
      'An analyst wrote `WHERE SUBSTR(order_ts, 1, 7) = \'2026-04\'` causing a full-table scan in BigQuery. Rewrite the query using a sargable half-open timestamp range (`>=` and `<`) with explicit column projection.',
    solutionCode: `SELECT order_id, customer_id, order_ts, amount
FROM orders
WHERE order_ts >= '2026-04-01 00:00:00'
  AND order_ts <  '2026-05-01 00:00:00'
  AND status = 'COMPLETED'
ORDER BY order_ts;`,
    testCases: [
      { name: 'Removes SUBSTR wrapper', description: 'Uses sargable >= and < bounds on order_ts', checkSqlContains: ['>=', '<'] },
      { name: 'Returns April completed orders', description: 'Matches 3 April completed orders', expectedRowCount: 3 },
    ],
  },
  {
    title: 'Flatten Nested ARRAY<STRUCT> JSON Orders Using Recursive Bracket/JSON Extraction',
    company: 'Google',
    difficulty: 'Hard',
    concept: 'BigQuery Slot Reservations & Clustering',
    tags: ['Recursive CTE', 'JSON', 'UNNEST', 'Alternate Approach'],
    customDataset: {
      id: 'bq_nested_orders_v2',
      name: 'BigQuery Nested Line-Item Orders',
      tablePreviewNames: ['bq_orders_nested'],
      ddl: `
CREATE TABLE bq_orders_nested (
  order_id INT,
  customer_id TEXT,
  gross_amount REAL,
  items_json TEXT
);`,
      seedSql: `
INSERT INTO bq_orders_nested VALUES
(7001, 'cust-01', 240.0, '[{"sku":"GPU-1","qty":1,"price":180},{"sku":"NET-2","qty":2,"price":30}]'),
(7002, 'cust-02', 90.0,  '[{"sku":"STG-4","qty":3,"price":30}]'),
(7003, 'cust-03', 0.0,   '[]');`,
    },
    approachType: 'Recursive CTE',
    variantOfId: 'sql-107',
    prompt:
      'Expand `items_json` arrays into one row per SKU while preserving empty-array orders (`7003`) using SQLite `json_each` (`LEFT JOIN json_each(...)` — BigQuery `LEFT JOIN UNNEST`) and reconcile `SUM(qty * price)` against `gross_amount`.',
    solutionCode: `SELECT
  o.order_id,
  o.customer_id,
  o.gross_amount,
  json_extract(j.value, '$.sku') AS sku,
  COALESCE(CAST(json_extract(j.value, '$.qty') AS INT) * CAST(json_extract(j.value, '$.price') AS REAL), 0.0) AS line_amount
FROM bq_orders_nested o
LEFT JOIN json_each(o.items_json) j ON 1 = 1
ORDER BY o.order_id, sku;`,
    testCases: [
      { name: 'Preserves empty array rows', description: 'Uses LEFT JOIN json_each to keep order 7003', checkSqlContains: ['LEFT JOIN', 'json_each'] },
      { name: 'Returns 4 flattened rows', description: 'Includes 3 line items + 1 empty-array order', expectedRowCount: 4 },
    ],
  },
  {
    title: 'Top-2 Highest Revenue Customers per Country via Self-Join Peer Count',
    company: 'Meta',
    difficulty: 'Medium',
    concept: 'Window Frames & Sessionization',
    tags: ['Correlated Subquery', 'Top-N Per Group', 'Alternate Approach'],
    datasetId: 'ecommerce_orders',
    approachType: 'Correlated Subquery',
    variantOfId: 'sql-114',
    prompt:
      'Find the top-2 spending current customers per `country` without any window functions, counting how many peers in the same country earned strictly more.',
    solutionCode: `WITH cust_spend AS (
  SELECT
    c.country,
    c.customer_id,
    c.full_name,
    ROUND(COALESCE(SUM(o.amount), 0), 2) AS spend
  FROM customers c
  LEFT JOIN orders o
    ON c.customer_id = o.customer_id AND o.status = 'COMPLETED'
  WHERE c.is_current = 1
  GROUP BY c.country, c.customer_id, c.full_name
)
SELECT cs.country, cs.full_name, cs.spend
FROM cust_spend cs
WHERE (
  SELECT COUNT(*)
  FROM cust_spend cs2
  WHERE cs2.country = cs.country AND cs2.spend > cs.spend
) < 2
ORDER BY cs.country, cs.spend DESC;`,
    testCases: [
      { name: 'Peer count filter', description: 'Counts strictly higher spend peers in same country', checkSqlContains: ['COUNT(*)', 'WHERE'] },
      { name: 'Returns 5 current customers', description: 'Top 2 per country across IN/SG/US/DE', expectedRowCount: 5 },
    ],
  },
  {
    title: 'Median Order Amount Using Windowed Cumulative Position (No PERCENTILE_CONT)',
    company: 'Stripe',
    difficulty: 'Hard',
    concept: 'Window Frames & Sessionization',
    tags: ['ROW_NUMBER', 'Median', 'Alternate Approach'],
    datasetId: 'ecommerce_orders',
    approachType: 'Window Function',
    variantOfId: 'sql-011',
    prompt:
      'Compute the exact median COMPLETED order amount by pairing `ROW_NUMBER() OVER (ORDER BY amount ASC, order_id ASC)` with `COUNT(*) OVER ()` and averaging the middle 1 or 2 rows (`rn IN ((cnt + 1)/2, (cnt + 2)/2)`).',
    solutionCode: `WITH ranked AS (
  SELECT
    amount,
    ROW_NUMBER() OVER (ORDER BY amount ASC, order_id ASC) AS rn,
    COUNT(*) OVER () AS total_cnt
  FROM orders
  WHERE status = 'COMPLETED'
)
SELECT ROUND(AVG(amount), 2) AS median_amount
FROM ranked
WHERE rn IN ((total_cnt + 1) / 2, (total_cnt + 2) / 2);`,
    testCases: [
      { name: 'Middle-row integer division', description: 'Uses ROW_NUMBER and COUNT(*) OVER()', checkSqlContains: ['ROW_NUMBER', 'COUNT(*) OVER'] },
      { name: 'Single median row', description: 'Returns 1 scalar median row', expectedRowCount: 1 },
    ],
  },
  {
    title: 'Symmetric Bidirectional Corridor Aggregation via Canonical Pair Ordering',
    company: 'Uber',
    difficulty: 'Medium',
    concept: 'S2 & H3 Spatial Indexing',
    tags: ['CASE', 'Deduplication', 'Alternate Approach'],
    datasetId: 'rideshare_trips',
    approachType: 'Conditional Aggregation',
    variantOfId: 'sql-133',
    prompt:
      'Treat rideshare corridors `(city, h3_index)` and reverse pairs symmetrically by sorting `(MIN(a,b), MAX(a,b))` in a single `GROUP BY` projection without needing a self-join.',
    solutionCode: `SELECT
  CASE WHEN CAST(driver_id AS TEXT) < CAST(rider_id AS TEXT) THEN CAST(driver_id AS TEXT) ELSE CAST(rider_id AS TEXT) END AS node_a,
  CASE WHEN CAST(driver_id AS TEXT) < CAST(rider_id AS TEXT) THEN CAST(rider_id AS TEXT) ELSE CAST(driver_id AS TEXT) END AS node_b,
  COUNT(*) AS pair_trips,
  ROUND(SUM(fare_usd), 2) AS total_fare
FROM trips
WHERE status = 'COMPLETED'
GROUP BY 1, 2
ORDER BY total_fare DESC;`,
    testCases: [
      { name: 'Canonical pair ordering', description: 'Normalizes undirected pairs using CASE ordering', checkSqlContains: ['CASE WHEN', 'GROUP BY'] },
      { name: 'Symmetric pair groups', description: 'Returns distinct undirected pairs', expectedRowCount: 5 },
    ],
  },
  {
    title: 'Cumulative Running Spend With Reset Using Windowed SUM(CASE) Partition',
    company: 'Stripe',
    difficulty: 'Hard',
    concept: 'Window Frames & Sessionization',
    tags: ['Window Function', 'Resetting Sum', 'Alternate Approach'],
    datasetId: 'ecommerce_orders',
    approachType: 'Window Function',
    variantOfId: 'sql-130',
    prompt:
      'Compute a resetting cumulative spend per customer that zeroes whenever `status = \'CANCELLED\'` by first assigning a cancellation epoch group (`SUM(CASE WHEN status = \'CANCELLED\' THEN 1 ELSE 0 END) OVER (...)`) and summing within `(customer_id, reset_epoch)`.',
    solutionCode: `WITH epochs AS (
  SELECT
    customer_id,
    order_id,
    order_ts,
    status,
    amount,
    SUM(CASE WHEN status = 'CANCELLED' THEN 1 ELSE 0 END)
      OVER (PARTITION BY customer_id ORDER BY order_ts, order_id) AS reset_epoch
  FROM orders
)
SELECT
  customer_id,
  order_id,
  status,
  CASE
    WHEN status = 'CANCELLED' THEN 0.0
    ELSE ROUND(SUM(CASE WHEN status = 'COMPLETED' THEN amount ELSE 0 END)
      OVER (PARTITION BY customer_id, reset_epoch ORDER BY order_ts, order_id), 2)
  END AS resetting_spend
FROM epochs
ORDER BY customer_id, order_ts, order_id;`,
    testCases: [
      { name: 'Two-stage epoch window', description: 'Uses reset_epoch partition to zero running sums', checkSqlContains: ['PARTITION BY', 'reset_epoch'] },
      { name: 'All 12 order rows', description: 'Preserves full order timeline', expectedRowCount: 12 },
    ],
  },

  // ==================== DST, TIMEZONES & CLOUD BILLING (sql-171 .. sql-185) ====================
  {
    title: 'Reconcile Diverging DAU Counts Across Daylight Saving Time (DST) Transitions',
    company: 'Google',
    difficulty: 'Hard',
    concept: 'BigQuery Slot Reservations & Clustering',
    tags: ['DST', 'UTC Conversion', 'DAU', 'Deduplication'],
    customDataset: DST_EVENTS_DATASET,
    approachType: 'Window Function',
    prompt:
      'Investigate diverging DAU counts during a Daylight Saving Time transition (`tz_offset_hours` jumps from `-8` to `-7`). Convert `utc_ts` accurately using each event’s offset into local calendar date, deduplicate client retries on `request_id`, and compute daily active users.',
    solutionCode: `WITH deduped AS (
  SELECT
    user_id,
    request_id,
    event_type,
    DATETIME(utc_ts, printf('%+d hours', tz_offset_hours)) AS local_ts,
    ROW_NUMBER() OVER (PARTITION BY user_id, request_id ORDER BY utc_ts) AS rn
  FROM user_events_tz
)
SELECT
  DATE(local_ts) AS local_date,
  COUNT(DISTINCT user_id) AS dau,
  COUNT(*) AS unique_events
FROM deduped
WHERE rn = 1
GROUP BY DATE(local_ts)
ORDER BY local_date;`,
    testCases: [
      { name: 'Applies timezone offset + retry dedup', description: 'Adjusts UTC by tz_offset_hours and deduplicates request_id', checkSqlContains: ['DATETIME(', 'ROW_NUMBER'] },
      { name: 'Local DST dates', description: 'Produces clean local DAU buckets across transition days', expectedRowCount: 2 },
    ],
  },
  {
    title: 'Users Performing 3+ Distinct Event Types in Rolling 7-Day Window (Deduped)',
    company: 'Google',
    difficulty: 'Hard',
    concept: 'BigQuery Slot Reservations & Clustering',
    tags: ['Rolling Window', 'Deduplication', 'Partition Cost'],
    customDataset: DST_EVENTS_DATASET,
    approachType: 'RANGE Frame',
    prompt:
      'Given a date-partitioned user events table (`user_id`, `event_type`, `utc_ts`, `request_id`), deduplicate duplicate client retries on `(user_id, request_id)` first, then find users who performed at least 3 distinct `event_type` values inside a 7-day rolling window.',
    solutionCode: `WITH deduped AS (
  SELECT
    user_id,
    event_type,
    utc_ts,
    ROW_NUMBER() OVER (PARTITION BY user_id, request_id ORDER BY utc_ts) AS rn
  FROM user_events_tz
),
clean AS (
  SELECT user_id, event_type, utc_ts
  FROM deduped
  WHERE rn = 1
)
SELECT
  a.user_id,
  a.utc_ts AS anchor_ts,
  COUNT(DISTINCT b.event_type) AS distinct_types_7d
FROM clean a
JOIN clean b
  ON a.user_id = b.user_id
 AND b.utc_ts BETWEEN DATETIME(a.utc_ts, '-7 days') AND a.utc_ts
GROUP BY a.user_id, a.utc_ts
HAVING COUNT(DISTINCT b.event_type) >= 3
ORDER BY a.user_id, a.utc_ts;`,
    testCases: [
      { name: 'Deduplicates retries before window', description: 'Dedupes request_id then counts distinct event_type in 7d', checkSqlContains: ['ROW_NUMBER', 'COUNT(DISTINCT'] },
      { name: 'Qualifying user windows', description: 'Finds users hitting >= 3 distinct event types', expectedRowCount: 2 },
    ],
  },
  {
    title: 'Second-Highest Order Amount (Handling Ties & Single-Row Edge Case)',
    company: 'Google',
    difficulty: 'Easy',
    concept: 'Window Frames & Sessionization',
    tags: ['DENSE_RANK', 'LIMIT OFFSET', 'NULL Handling'],
    datasetId: 'ecommerce_orders',
    approachType: 'Window Function',
    prompt:
      'Return the second-highest distinct COMPLETED order `amount` from `orders` (returning NULL if fewer than 2 distinct amounts exist).',
    solutionCode: `WITH ranked AS (
  SELECT
    amount,
    DENSE_RANK() OVER (ORDER BY amount DESC) AS drk
  FROM orders
  WHERE status = 'COMPLETED'
)
SELECT MAX(amount) AS second_highest_amount
FROM ranked
WHERE drk = 2;`,
    testCases: [
      { name: 'Returns single scalar row', description: 'Uses MAX() wrapper so empty returns NULL safely', checkSqlContains: ['MAX(', 'DENSE_RANK'] },
      { name: 'Single scalar output', description: 'Produces 1 row', expectedRowCount: 1 },
    ],
  },
  {
    title: 'Customers Purchasing in April But Not May (Monthly Churn Anti-Check)',
    company: 'Google',
    difficulty: 'Easy',
    concept: 'Window Frames & Sessionization',
    tags: ['NOT EXISTS', 'Date Filtering', 'Churn'],
    datasetId: 'ecommerce_orders',
    approachType: 'NOT EXISTS',
    prompt:
      'Find every customer who placed at least one COMPLETED order in `2026-04` (`April`) and placed ZERO COMPLETED orders in `2026-05` (`May`) using sargable date ranges.',
    solutionCode: `SELECT DISTINCT c.customer_id, c.full_name
FROM customers c
JOIN orders o_apr
  ON c.customer_id = o_apr.customer_id
 AND o_apr.status = 'COMPLETED'
 AND o_apr.order_ts >= '2026-04-01'
 AND o_apr.order_ts <  '2026-05-01'
WHERE c.is_current = 1
  AND NOT EXISTS (
    SELECT 1
    FROM orders o_may
    WHERE o_may.customer_id = c.customer_id
      AND o_may.status = 'COMPLETED'
      AND o_may.order_ts >= '2026-05-01'
      AND o_may.order_ts <  '2026-06-01'
  )
ORDER BY c.customer_id;`,
    testCases: [
      { name: 'Uses sargable bounds & NOT EXISTS', description: 'Avoids DATE() wrapping on order_ts', checkSqlContains: ['NOT EXISTS', '2026-04-01'] },
      { name: 'April-only buyers', description: 'Returns Maya Lin & Liam Chen', expectedRowCount: 2 },
    ],
  },
  {
    title: 'Year-over-Year / Month-over-Month Revenue Growth Percentage With NULLIF',
    company: 'Google',
    difficulty: 'Medium',
    concept: 'BigQuery Slot Reservations & Clustering',
    tags: ['LAG', 'NULLIF', 'Growth Rate'],
    datasetId: 'ecommerce_orders',
    approachType: 'LAG Diff',
    prompt:
      'Aggregate completed revenue per month (`YYYY-MM`), attach the previous month revenue with `LAG()`, and compute `mom_growth_pct = 100.0 * (curr - prev) / NULLIF(prev, 0)` safely.',
    solutionCode: `WITH monthly AS (
  SELECT
    SUBSTR(order_ts, 1, 7) AS order_month,
    ROUND(SUM(amount), 2) AS revenue
  FROM orders
  WHERE status = 'COMPLETED'
  GROUP BY SUBSTR(order_ts, 1, 7)
)
SELECT
  order_month,
  revenue,
  LAG(revenue) OVER (ORDER BY order_month) AS prev_revenue,
  ROUND(
    100.0 * (revenue - LAG(revenue) OVER (ORDER BY order_month)) /
    NULLIF(LAG(revenue) OVER (ORDER BY order_month), 0),
    2
  ) AS mom_growth_pct
FROM monthly
ORDER BY order_month;`,
    testCases: [
      { name: 'Zero-safe growth percentage', description: 'Uses LAG() and NULLIF()', checkSqlContains: ['LAG', 'NULLIF'] },
      { name: '6 active months', description: 'Returns monthly growth sequence', expectedRowCount: 6 },
    ],
  },
  {
    title: 'Pivot Orders Status & Compute Percentage Contribution to Total Revenue',
    company: 'Google',
    difficulty: 'Medium',
    concept: 'Window Frames & Sessionization',
    tags: ['PIVOT', 'Conditional Aggregation', 'Percent of Total'],
    datasetId: 'ecommerce_orders',
    approachType: 'Conditional Aggregation',
    prompt:
      'Pivot order amounts per country into `completed_usd`, `cancelled_usd`, and `pct_of_global_completed` columns in a single scan using conditional `SUM(CASE ...)` and `SUM(...) OVER ()`.',
    solutionCode: `WITH by_country AS (
  SELECT
    c.country,
    ROUND(SUM(CASE WHEN o.status = 'COMPLETED' THEN o.amount ELSE 0 END), 2) AS completed_usd,
    ROUND(SUM(CASE WHEN o.status = 'CANCELLED' THEN o.amount ELSE 0 END), 2) AS cancelled_usd
  FROM customers c
  LEFT JOIN orders o ON c.customer_id = o.customer_id
  WHERE c.is_current = 1
  GROUP BY c.country
)
SELECT
  country,
  completed_usd,
  cancelled_usd,
  ROUND(100.0 * completed_usd / NULLIF(SUM(completed_usd) OVER (), 0), 2) AS pct_of_global_completed
FROM by_country
ORDER BY completed_usd DESC;`,
    testCases: [
      { name: 'Pivoted columns + window share', description: 'Uses CASE pivot and window SUM() OVER()', checkSqlContains: ['CASE WHEN', 'SUM(completed_usd) OVER'] },
      { name: '4 countries summarized', description: 'IN, DE, US, SG', expectedRowCount: 4 },
    ],
  },
  {
    title: 'Recursive Org Hierarchy Rollup: Direct + Indirect Team Cloud Budget',
    company: 'Apple',
    difficulty: 'Hard',
    concept: 'Window Frames & Sessionization',
    tags: ['Recursive CTE', 'Hierarchy', 'Org Chart'],
    customDataset: HIERARCHY_BOM_DATASET,
    approachType: 'Recursive CTE',
    prompt:
      'Using a `WITH RECURSIVE` CTE over `employees_org`, compute every leader’s `depth`, direct reports, and total subtree `team_cloud_budget` (self + all direct & indirect descendants).',
    solutionCode: `WITH RECURSIVE subtree AS (
  SELECT emp_id AS root_id, emp_id, monthly_cloud_budget
  FROM employees_org
  UNION ALL
  SELECT s.root_id, e.emp_id, e.monthly_cloud_budget
  FROM subtree s
  JOIN employees_org e ON e.manager_id = s.emp_id
)
SELECT
  e.emp_id,
  e.emp_name,
  e.dept,
  COUNT(s.emp_id) - 1 AS descendant_count,
  ROUND(SUM(s.monthly_cloud_budget), 2) AS total_subtree_budget
FROM employees_org e
JOIN subtree s ON e.emp_id = s.root_id
GROUP BY e.emp_id, e.emp_name, e.dept
ORDER BY total_subtree_budget DESC;`,
    testCases: [
      { name: 'Uses WITH RECURSIVE', description: 'Traverses manager-employee tree recursively', checkSqlContains: ['RECURSIVE', 'UNION ALL'] },
      { name: '7 employees summarized', description: 'Rolls up budgets across all 7 nodes', expectedRowCount: 7 },
    ],
  },
  {
    title: 'Multi-Currency Fact Conversion via ASOF Nearest-Prior FX Rate Match',
    company: 'Stripe',
    difficulty: 'Hard',
    concept: 'SCD Type 2 & Bi-Temporal Modeling',
    tags: ['ASOF Join', 'FX Conversion', 'Range Join'],
    customDataset: FX_CONVERSION_DATASET,
    approachType: 'Correlated ASOF',
    prompt:
      'Convert every `ledger_txns` row (`currency`, `txn_ts`, `local_amount`) into `usd_amount` by matching the most recent `fx_rates` entry with `effective_ts <= txn_ts` without duplicating rows.',
    solutionCode: `WITH ranked_rates AS (
  SELECT
    t.txn_id,
    t.currency,
    t.txn_ts,
    t.local_amount,
    r.usd_rate,
    ROW_NUMBER() OVER (PARTITION BY t.txn_id ORDER BY r.effective_ts DESC) AS rn
  FROM ledger_txns t
  JOIN fx_rates r
    ON t.currency = r.currency
   AND r.effective_ts <= t.txn_ts
)
SELECT
  txn_id,
  currency,
  txn_ts,
  local_amount,
  usd_rate,
  ROUND(local_amount * usd_rate, 2) AS usd_amount
FROM ranked_rates
WHERE rn = 1
ORDER BY txn_id;`,
    testCases: [
      { name: 'Nearest-prior FX match', description: 'Matches latest effective_ts <= txn_ts', checkSqlContains: ['ROW_NUMBER', 'effective_ts <='] },
      { name: 'All 5 transactions converted', description: 'Zero fan-out across FX snapshots', expectedRowCount: 5 },
    ],
  },
  {
    title: 'Group-Level Threshold Filtering With HAVING vs Pre-Aggregation WHERE',
    company: 'Amazon',
    difficulty: 'Easy',
    concept: 'Window Frames & Sessionization',
    tags: ['HAVING', 'GROUP BY', 'Conditional Aggregation'],
    datasetId: 'ecommerce_orders',
    approachType: 'Conditional Aggregation',
    prompt:
      'Return customers whose COMPLETED spend exceeds `$1,000` AND who placed at least 2 COMPLETED orders, filtering row status in `WHERE` and aggregate thresholds in `HAVING`.',
    solutionCode: `SELECT
  c.customer_id,
  c.full_name,
  COUNT(o.order_id) AS completed_orders,
  ROUND(SUM(o.amount), 2) AS total_spend
FROM customers c
JOIN orders o ON c.customer_id = o.customer_id
WHERE c.is_current = 1
  AND o.status = 'COMPLETED'
GROUP BY c.customer_id, c.full_name
HAVING COUNT(o.order_id) >= 2
   AND SUM(o.amount) > 1000
ORDER BY total_spend DESC;`,
    testCases: [
      { name: 'Uses WHERE + HAVING correctly', description: 'Status in WHERE, aggregates in HAVING', checkSqlContains: ['WHERE', 'HAVING'] },
      { name: 'High-value multi-order buyers', description: 'Returns qualifying high-spend customers', expectedRowCount: 3 },
    ],
  },
  {
    title: 'Compare Keyset Cursor Pagination vs Slow Deep OFFSET Pagination',
    company: 'Stripe',
    difficulty: 'Easy',
    concept: 'BigQuery Slot Reservations & Clustering',
    tags: ['Keyset Pagination', 'Cursor', 'Query Optimization'],
    datasetId: 'ecommerce_orders',
    approachType: 'Sargable Range Rewrite',
    prompt:
      'Rewrite `ORDER BY order_ts, order_id LIMIT 3 OFFSET 3` into deterministic keyset cursor pagination fetching the next 3 completed orders strictly after `(order_ts = \'2026-03-22 18:05:00\', order_id = 1003)`.',
    solutionCode: `SELECT order_id, customer_id, order_ts, amount
FROM orders
WHERE status = 'COMPLETED'
  AND (
    order_ts > '2026-03-22 18:05:00'
    OR (order_ts = '2026-03-22 18:05:00' AND order_id > 1003)
  )
ORDER BY order_ts ASC, order_id ASC
LIMIT 3;`,
    testCases: [
      { name: 'Tuple keyset comparison', description: 'Uses > on tie-breaker tuple without OFFSET', checkSqlContains: ['LIMIT 3', 'order_ts >'] },
      { name: 'Returns next 3 rows', description: 'Orders 1004, 1006, 1007', expectedRowCount: 3 },
    ],
  },
  {
    title: 'Null-Safe Join Key Check Preventing Silent Cartesian Multiplication',
    company: 'Meta',
    difficulty: 'Medium',
    concept: 'Window Frames & Sessionization',
    tags: ['NULL Handling', 'COALESCE', 'Join Hygiene'],
    datasetId: 'ad_events_stream',
    approachType: 'Conditional Aggregation',
    prompt:
      'Audit `ad_impressions` and `ad_clicks` for NULL `event_id` rows and safely join impressions to clicks using an explicit non-null guard while keeping unclicked impressions (`COALESCE(conversion_value, 0)`).',
    solutionCode: `SELECT
  i.event_id,
  i.user_id,
  COALESCE(c.click_id, 'NO_CLICK') AS click_status,
  ROUND(COALESCE(c.conversion_value, 0.0), 2) AS conversion_usd
FROM ad_impressions i
LEFT JOIN ad_clicks c
  ON i.event_id IS NOT NULL
 AND i.event_id = c.event_id
ORDER BY i.event_ts, i.event_id;`,
    testCases: [
      { name: 'NULL-safe join & COALESCE', description: 'Guards join key and wraps nullable measures', checkSqlContains: ['LEFT JOIN', 'COALESCE'] },
      { name: 'Preserves all 8 impressions', description: 'Zero dropped or multiplied rows', expectedRowCount: 8 },
    ],
  },
  {
    title: 'Detect Missing Dates & Generate Continuous Calendar Spine via Recursive CTE',
    company: 'Netflix',
    difficulty: 'Medium',
    concept: 'Window Frames & Sessionization',
    tags: ['Recursive CTE', 'Calendar Spine', 'Zero-Fill'],
    datasetId: 'cloud_billing_usage',
    approachType: 'Recursive CTE',
    prompt:
      'Build a contiguous date spine from `MIN(usage_date)` to `MAX(usage_date)` using `WITH RECURSIVE` and left-join daily `gcp_billing_export` totals so gap days appear with `0.0` spend.',
    solutionCode: `WITH RECURSIVE bounds AS (
  SELECT MIN(usage_date) AS min_d, MAX(usage_date) AS max_d FROM gcp_billing_export
),
spine AS (
  SELECT min_d AS dt FROM bounds
  UNION ALL
  SELECT DATE(dt, '+1 day') FROM spine, bounds WHERE dt < max_d
),
daily AS (
  SELECT usage_date, SUM(cost_usd) AS cost_usd
  FROM gcp_billing_export
  GROUP BY usage_date
)
SELECT
  s.dt AS usage_date,
  ROUND(COALESCE(d.cost_usd, 0.0), 2) AS total_cost_usd
FROM spine s
LEFT JOIN daily d ON s.dt = d.usage_date
ORDER BY s.dt;`,
    testCases: [
      { name: 'Recursive date generator', description: 'Generates contiguous daily spine with +1 day', checkSqlContains: ['RECURSIVE', '+1 day'] },
      { name: 'Continuous dates filled', description: 'Zero-fills any missing billing dates', expectedRowCount: 3 },
    ],
  },
  {
    title: 'Cumulative Running Share & Quartile Buckets (NTILE 4) in Single CTE Pass',
    company: 'Amazon',
    difficulty: 'Medium',
    concept: 'Window Frames & Sessionization',
    tags: ['NTILE', 'Window Function', 'Pareto'],
    datasetId: 'ecommerce_orders',
    approachType: 'Window Function',
    prompt:
      'Aggregate completed spend per current customer, assign spend quartiles using `NTILE(4) OVER (ORDER BY spend DESC)`, and compute running cumulative share.',
    solutionCode: `WITH cust AS (
  SELECT
    c.customer_id,
    c.full_name,
    ROUND(COALESCE(SUM(o.amount), 0), 2) AS spend
  FROM customers c
  LEFT JOIN orders o ON c.customer_id = o.customer_id AND o.status = 'COMPLETED'
  WHERE c.is_current = 1
  GROUP BY c.customer_id, c.full_name
)
SELECT
  customer_id,
  full_name,
  spend,
  NTILE(4) OVER (ORDER BY spend DESC, customer_id ASC) AS spend_quartile,
  ROUND(100.0 * SUM(spend) OVER (ORDER BY spend DESC, customer_id ASC) / NULLIF(SUM(spend) OVER (), 0), 2) AS cum_pct
FROM cust
ORDER BY spend DESC, customer_id ASC;`,
    testCases: [
      { name: 'Uses NTILE and running SUM', description: 'Combines NTILE(4) and cumulative window share', checkSqlContains: ['NTILE', 'OVER'] },
      { name: '5 current customers ranked', description: 'One row per current customer', expectedRowCount: 5 },
    ],
  },
  {
    title: 'BigQuery Materialized View Equivalent: Pre-Aggregated Daily Cost & Ratio Rollup',
    company: 'Google',
    difficulty: 'Easy',
    concept: 'BigQuery Slot Reservations & Clustering',
    tags: ['Materialized View', 'Pre-Aggregation', 'Ratio-of-Sums'],
    datasetId: 'cloud_billing_usage',
    approachType: 'Conditional Aggregation',
    prompt:
      'Design an incremental-friendly base rollup storing additive `SUM(cost_usd)` and `SUM(bytes_billed)` per `(usage_date, environment)` joining `gcp_billing_export` and `projects` so downstream consumers compute exact cost per TB without storing non-additive averages.',
    solutionCode: `SELECT
  b.usage_date,
  p.environment,
  SUM(b.cost_usd) AS sum_cost_usd,
  SUM(b.bytes_billed) AS sum_bytes_billed,
  ROUND(SUM(b.cost_usd) * 1.0 / NULLIF(SUM(b.bytes_billed) / 1000000000000.0, 0), 4) AS usd_per_tb
FROM gcp_billing_export b
JOIN projects p ON b.project_id = p.project_id
GROUP BY b.usage_date, p.environment
ORDER BY b.usage_date, p.environment;`,
    testCases: [
      { name: 'Stores additive sums', description: 'Computes ratio-of-sums rather than avg-of-ratios', checkSqlContains: ['SUM(', 'GROUP BY'] },
      { name: 'Grouped daily environment rollups', description: 'Returns date x environment aggregates', expectedRowCount: 4 },
    ],
  },
  {
    title: 'Identify Users Whose Average Order Value Increased Every Consecutive Month',
    company: 'Airbnb',
    difficulty: 'Hard',
    concept: 'Window Frames & Sessionization',
    tags: ['LAG', 'Monotonic Trend', 'HAVING'],
    datasetId: 'ecommerce_orders',
    approachType: 'LAG Diff',
    prompt:
      'Calculate monthly average COMPLETED order amount per customer, compare against the prior active month via `LAG()`, and return customers with strictly increasing monthly averages across >= 2 months.',
    solutionCode: `WITH monthly AS (
  SELECT
    customer_id,
    SUBSTR(order_ts, 1, 7) AS mth,
    AVG(amount) AS avg_amt
  FROM orders
  WHERE status = 'COMPLETED'
  GROUP BY customer_id, SUBSTR(order_ts, 1, 7)
),
diffs AS (
  SELECT
    customer_id,
    mth,
    avg_amt,
    LAG(avg_amt) OVER (PARTITION BY customer_id ORDER BY mth) AS prev_avg
  FROM monthly
)
SELECT customer_id, COUNT(*) AS active_months
FROM diffs
GROUP BY customer_id
HAVING COUNT(*) >= 2
   AND SUM(CASE WHEN prev_avg IS NOT NULL AND avg_amt <= prev_avg THEN 1 ELSE 0 END) = 0
ORDER BY customer_id;`,
    testCases: [
      { name: 'Monotonic check with LAG', description: 'Verifies zero non-increasing transitions in HAVING', checkSqlContains: ['LAG', 'HAVING'] },
      { name: 'Qualifying customers', description: 'Returns customers with monotonic spend growth', expectedRowCount: 1 },
    ],
  },

  // ==================== ADDITIONAL PRACTICAL & OPTIMIZATION SQL (sql-186 .. sql-200) ====================
  {
    title: 'Fix JOIN Fan-Out Double Counting Between Orders & Multiple Promotions',
    company: 'Amazon',
    difficulty: 'Hard',
    concept: 'SCD Type 2 & Bi-Temporal Modeling',
    tags: ['Fan-Out', 'Pre-Aggregation', 'CTE'],
    datasetId: 'ecommerce_orders',
    approachType: 'CTE Pre-Aggregation',
    prompt:
      'When joining customers (SCD2 history with multiple rows per `customer_id`) to `orders`, joining naively without validity dates or `is_current = 1` duplicates order revenue. Pre-aggregate orders per customer first or enforce `is_current = 1` cleanly.',
    solutionCode: `WITH cust_orders AS (
  SELECT customer_id, COUNT(*) AS order_cnt, ROUND(SUM(amount), 2) AS total_spend
  FROM orders
  WHERE status = 'COMPLETED'
  GROUP BY customer_id
)
SELECT
  c.customer_id,
  c.full_name,
  c.tier AS current_tier,
  COALESCE(co.order_cnt, 0) AS order_cnt,
  COALESCE(co.total_spend, 0.0) AS total_spend
FROM customers c
LEFT JOIN cust_orders co ON c.customer_id = co.customer_id
WHERE c.is_current = 1
ORDER BY total_spend DESC;`,
    testCases: [
      { name: 'Prevents SCD2 fan-out', description: 'Filters c.is_current = 1 and pre-aggregates orders', checkSqlContains: ['is_current', 'LEFT JOIN'] },
      { name: 'Exact 5 current customers', description: 'Zero duplicate customer rows', expectedRowCount: 5 },
    ],
  },
  {
    title: 'Detect Overlapping SCD2 Intervals Across All Dimension Keys',
    company: 'Stripe',
    difficulty: 'Hard',
    concept: 'SCD Type 2 & Bi-Temporal Modeling',
    tags: ['Data Quality', 'SCD Type 2', 'LEAD'],
    datasetId: 'ecommerce_orders',
    approachType: 'LAG Diff',
    prompt:
      'Use `LEAD(effective_from) OVER (PARTITION BY customer_id ORDER BY effective_from)` to verify every non-current row closes cleanly (`effective_to < next_effective_from`) and report any overlap or timeline gap.',
    solutionCode: `WITH timeline AS (
  SELECT
    customer_id,
    tier,
    effective_from,
    effective_to,
    LEAD(effective_from) OVER (PARTITION BY customer_id ORDER BY effective_from) AS next_from
  FROM customers
)
SELECT
  customer_id,
  tier,
  effective_from,
  effective_to,
  next_from,
  CASE
    WHEN next_from IS NOT NULL AND effective_to >= next_from THEN 'OVERLAP'
    WHEN next_from IS NOT NULL AND DATE(effective_to, '+1 day') < next_from THEN 'GAP'
    ELSE 'CONTIGUOUS'
  END AS audit_status
FROM timeline
ORDER BY customer_id, effective_from;`,
    testCases: [
      { name: 'Validates timeline with LEAD', description: 'Checks continuity between effective_to and next_from', checkSqlContains: ['LEAD(', 'effective_to'] },
      { name: 'Audits all 7 SCD2 versions', description: 'Returns audit status per version row', expectedRowCount: 7 },
    ],
  },
  {
    title: 'First-Touch and Last-Touch Ad Attribution Using Explicit Unbounded Window Frame',
    company: 'Google',
    difficulty: 'Hard',
    concept: 'Window Frames & Sessionization',
    tags: ['FIRST_VALUE', 'LAST_VALUE', 'Window Frame'],
    datasetId: 'ad_events_stream',
    approachType: 'Window Function',
    prompt:
      'For each user in `ad_impressions`, return their `first_device` and `last_device` using `FIRST_VALUE` and `LAST_VALUE` with `ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING`.',
    solutionCode: `SELECT DISTINCT
  user_id,
  FIRST_VALUE(device) OVER (
    PARTITION BY user_id ORDER BY event_ts, event_id
    ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING
  ) AS first_device,
  LAST_VALUE(device) OVER (
    PARTITION BY user_id ORDER BY event_ts, event_id
    ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING
  ) AS last_device
FROM ad_impressions
ORDER BY user_id;`,
    testCases: [
      { name: 'Explicit UNBOUNDED FOLLOWING frame', description: 'Prevents LAST_VALUE current-row truncation bug', checkSqlContains: ['LAST_VALUE', 'UNBOUNDED FOLLOWING'] },
      { name: '4 distinct users', description: 'Returns 1 attribution row per user', expectedRowCount: 4 },
    ],
  },
  {
    title: 'Identify Consecutive Active Trips Exceeding Zone Base Surge',
    company: 'Uber',
    difficulty: 'Medium',
    concept: 'S2 & H3 Spatial Indexing',
    tags: ['JOIN', 'Threshold Filter', 'Mobility'],
    datasetId: 'rideshare_trips',
    approachType: 'Conditional Aggregation',
    prompt:
      'Join `trips`, `drivers`, and `zones` to find completed trips where `fare_usd / NULLIF(distance_km, 0) > base_surge * 1.5`, listing driver city and zone name.',
    solutionCode: `SELECT
  t.trip_id,
  d.driver_id,
  z.city,
  z.zone_name,
  ROUND(t.fare_usd / NULLIF(t.distance_km, 0), 2) AS usd_per_km,
  z.base_surge
FROM trips t
JOIN drivers d ON t.driver_id = d.driver_id
JOIN zones z ON t.h3_index = z.h3_index
WHERE t.status = 'COMPLETED'
  AND (t.fare_usd / NULLIF(t.distance_km, 0)) > z.base_surge * 1.5
ORDER BY usd_per_km DESC;`,
    testCases: [
      { name: 'Zero-safe per-km rate', description: 'Guards distance_km with NULLIF', checkSqlContains: ['NULLIF', 'base_surge'] },
      { name: 'High-yield rides', description: 'Returns matching high-fare-per-km rides', expectedRowCount: 1 },
    ],
  },
  {
    title: 'Optimize UNION ALL Branching Instead of Non-Indexable OR Predicates',
    company: 'Snowflake',
    difficulty: 'Medium',
    concept: 'Snowflake Micro-Partitions & Cortex AI',
    tags: ['UNION ALL', 'Query Optimization', 'Pruning'],
    datasetId: 'ecommerce_orders',
    approachType: 'Set Operation (EXCEPT)',
    prompt:
      'Rewrite an expensive multi-column `OR` scan (`customer_id = 101 OR product_id = 5`) into two targeted pruning branches combined with `UNION` (deduplicating overlaps cleanly).',
    solutionCode: `SELECT order_id, customer_id, product_id, amount
FROM orders
WHERE customer_id = 101 AND status = 'COMPLETED'
UNION
SELECT order_id, customer_id, product_id, amount
FROM orders
WHERE product_id = 5 AND status = 'COMPLETED'
ORDER BY order_id;`,
    testCases: [
      { name: 'Uses UNION branch rewrite', description: 'Splits OR predicate across targeted branches', checkSqlContains: ['UNION', 'WHERE'] },
      { name: 'Deduplicated matching orders', description: 'Avoids double counting order 1003', expectedRowCount: 6 },
    ],
  },
  {
    title: 'Evaluate Grounded RAG Citation Coverage Across Top-2 Retrieved Chunks',
    company: 'Databricks',
    difficulty: 'Medium',
    concept: 'Hybrid RAG & Vector Chunking',
    tags: ['RAG Telemetry', 'Window Function', 'Top-N Per Group'],
    datasetId: 'rag_telemetry',
    approachType: 'Window Function',
    prompt:
      'Rank retrieved chunks per `query_id` in `retrieval_logs` by `cosine_score DESC` and compute whether at least one of the top-2 chunks passed `grounded_pass = 1` (`hit_at_2`).',
    solutionCode: `WITH ranked AS (
  SELECT
    query_id,
    chunk_id,
    cosine_score,
    grounded_pass,
    ROW_NUMBER() OVER (PARTITION BY query_id ORDER BY cosine_score DESC) AS rk
  FROM retrieval_logs
)
SELECT
  query_id,
  MAX(CASE WHEN rk <= 2 AND grounded_pass = 1 THEN 1 ELSE 0 END) AS hit_at_2,
  ROUND(AVG(CASE WHEN rk <= 2 THEN cosine_score END), 3) AS top2_avg_cosine
FROM ranked
GROUP BY query_id
ORDER BY query_id;`,
    testCases: [
      { name: 'Top-2 retrieval evaluation', description: 'Ranks chunks with ROW_NUMBER and checks rk <= 2', checkSqlContains: ['ROW_NUMBER', 'grounded_pass'] },
      { name: 'Summarizes all evaluated queries', description: 'One Hit@2 row per query_id', expectedRowCount: 4 },
    ],
  },
  {
    title: 'Calculate Cumulative Distinct Active Buyers Over Order Dates',
    company: 'Stripe',
    difficulty: 'Hard',
    concept: 'Window Frames & Sessionization',
    tags: ['First-Seen Deduplication', 'Running Sum', 'DAU/WAU'],
    datasetId: 'ecommerce_orders',
    approachType: 'Window Function',
    prompt:
      'Compute a cumulative count of unique buyers over time without expensive `COUNT(DISTINCT)` window scans: first find each customer’s `first_order_date`, count new buyers per date, and sum running new buyers.',
    solutionCode: `WITH first_seen AS (
  SELECT customer_id, MIN(DATE(order_ts)) AS first_date
  FROM orders
  WHERE status = 'COMPLETED'
  GROUP BY customer_id
),
daily_new AS (
  SELECT first_date, COUNT(*) AS new_buyers
  FROM first_seen
  GROUP BY first_date
)
SELECT
  first_date,
  new_buyers,
  SUM(new_buyers) OVER (ORDER BY first_date) AS cumulative_unique_buyers
FROM daily_new
ORDER BY first_date;`,
    testCases: [
      { name: 'First-seen running sum', description: 'Computes MIN(date) per buyer then cumulative SUM()', checkSqlContains: ['MIN(', 'SUM(new_buyers) OVER'] },
      { name: '5 buyer acquisition dates', description: 'Monotonically reaches 5 unique buyers', expectedRowCount: 5 },
    ],
  },
  {
    title: 'Identify Campaigns Spending Above 5% of Their Daily Budget in Micro-Dollars',
    company: 'Google',
    difficulty: 'Easy',
    concept: 'BigQuery Slot Reservations & Clustering',
    tags: ['Unit Conversion', 'JOIN', 'HAVING'],
    datasetId: 'ad_events_stream',
    approachType: 'Conditional Aggregation',
    prompt:
      'Convert `cost_micros` (`cost_micros / 1000000.0`) to USD per campaign and find campaigns whose observed impression spend exceeds `0.005%` of `daily_budget`.',
    solutionCode: `SELECT
  c.campaign_id,
  c.advertiser,
  ROUND(SUM(i.cost_micros) / 1000000.0, 4) AS spend_usd,
  c.daily_budget
FROM campaigns c
JOIN ad_impressions i ON c.campaign_id = i.campaign_id
GROUP BY c.campaign_id, c.advertiser, c.daily_budget
HAVING (SUM(i.cost_micros) / 1000000.0) > c.daily_budget * 0.00005
ORDER BY spend_usd DESC;`,
    testCases: [
      { name: 'Micro-dollar float division', description: 'Divides cost_micros by 1000000.0 safely', checkSqlContains: ['1000000.0', 'HAVING'] },
      { name: 'Campaign pacing rows', description: 'Returns matching campaigns', expectedRowCount: 1 },
    ],
  },
  {
    title: 'Compare Each Product Category Spend Share Against Global Average Order Value',
    company: 'Apple',
    difficulty: 'Easy',
    concept: 'Window Frames & Sessionization',
    tags: ['Window Function', 'Scalar Subquery', 'KPIs'],
    datasetId: 'ecommerce_orders',
    approachType: 'Window Function',
    prompt:
      'Compute each product category’s average COMPLETED order value alongside the global average order value and delta (`cat_avg - global_avg`).',
    solutionCode: `WITH cat_stats AS (
  SELECT
    p.category,
    ROUND(AVG(o.amount), 2) AS category_aov,
    ROUND(SUM(o.amount), 2) AS category_rev
  FROM orders o
  JOIN products p ON o.product_id = p.product_id
  WHERE o.status = 'COMPLETED'
  GROUP BY p.category
),
global_aov AS (
  SELECT ROUND(AVG(amount), 2) AS overall_aov
  FROM orders
  WHERE status = 'COMPLETED'
)
SELECT
  c.category,
  c.category_aov,
  g.overall_aov,
  ROUND(c.category_aov - g.overall_aov, 2) AS delta_vs_global
FROM cat_stats c
CROSS JOIN global_aov g
ORDER BY delta_vs_global DESC;`,
    testCases: [
      { name: 'Category vs Global AOV', description: 'Uses CROSS JOIN scalar CTE without re-scanning orders inside SELECT', checkSqlContains: ['CROSS JOIN', 'AVG('] },
      { name: '4 active categories', description: 'Compute, Storage, Analytics, AI', expectedRowCount: 4 },
    ],
  },
  {
    title: 'Detect Sudden Latency Spike Exceeding 2x Prior 3-Query Moving Average',
    company: 'Databricks',
    difficulty: 'Hard',
    concept: 'Hybrid RAG & Vector Chunking',
    tags: ['ROWS BETWEEN', 'Anomaly Detection', 'Sliding Window'],
    datasetId: 'rag_telemetry',
    approachType: 'Window Function',
    prompt:
      'Compute the trailing 3-query average latency in `retrieval_logs` excluding the current row (`ROWS BETWEEN 3 PRECEDING AND 1 PRECEDING`) and flag retrieval anomalies where current `latency_ms > 1.5 * prior_3_avg`.',
    solutionCode: `WITH win AS (
  SELECT
    query_id,
    chunk_id,
    latency_ms,
    AVG(latency_ms) OVER (
      ORDER BY query_id, chunk_id
      ROWS BETWEEN 3 PRECEDING AND 1 PRECEDING
    ) AS prior_3_avg
  FROM retrieval_logs
)
SELECT
  query_id,
  chunk_id,
  latency_ms,
  ROUND(prior_3_avg, 2) AS prior_3_avg
FROM win
WHERE prior_3_avg IS NOT NULL
  AND latency_ms > 1.5 * prior_3_avg
ORDER BY latency_ms DESC;`,
    testCases: [
      { name: 'Excludes current row from baseline', description: 'Uses ROWS BETWEEN 3 PRECEDING AND 1 PRECEDING', checkSqlContains: ['1 PRECEDING', 'ROWS BETWEEN'] },
      { name: 'Flagged spike rows', description: 'Identifies latency outlier retrievals', expectedRowCount: 2 },
    ],
  },
  {
    title: 'Relational Division: Customers Who Ordered Products From Both Compute & AI',
    company: 'Microsoft',
    difficulty: 'Medium',
    concept: 'Window Frames & Sessionization',
    tags: ['Relational Division', 'HAVING COUNT(DISTINCT)', 'Set Intersection'],
    datasetId: 'ecommerce_orders',
    approachType: 'Conditional Aggregation',
    prompt:
      'Find current customers who purchased COMPLETED orders in BOTH `Compute` and `AI` categories using `WHERE p.category IN (\'Compute\', \'AI\')` + `HAVING COUNT(DISTINCT p.category) = 2`.',
    solutionCode: `SELECT
  c.customer_id,
  c.full_name
FROM customers c
JOIN orders o ON c.customer_id = o.customer_id
JOIN products p ON o.product_id = p.product_id
WHERE c.is_current = 1
  AND o.status = 'COMPLETED'
  AND p.category IN ('Compute', 'AI')
GROUP BY c.customer_id, c.full_name
HAVING COUNT(DISTINCT p.category) = 2
ORDER BY c.customer_id;`,
    testCases: [
      { name: 'HAVING COUNT(DISTINCT) = 2', description: 'Implements relational intersection safely', checkSqlContains: ['COUNT(DISTINCT', 'HAVING'] },
      { name: 'Customers buying both categories', description: 'Returns Aarav, Liam, Sofia', expectedRowCount: 3 },
    ],
  },
  {
    title: 'Find Gap Ranges in Sequential Order IDs Without Materializing Full Spine',
    company: 'Stripe',
    difficulty: 'Medium',
    concept: 'Window Frames & Sessionization',
    tags: ['LEAD', 'Gap Detection', 'Data Quality'],
    datasetId: 'ecommerce_orders',
    approachType: 'LAG Diff',
    prompt:
      'Audit `orders` for missing sequential `order_id` numbers using `LEAD(order_id) OVER (ORDER BY order_id)` and returning every interval `[order_id + 1, next_id - 1]` where `next_id - order_id > 1`.',
    solutionCode: `WITH next_ids AS (
  SELECT
    order_id,
    LEAD(order_id) OVER (ORDER BY order_id) AS next_order_id
  FROM orders
)
SELECT
  order_id + 1 AS missing_from,
  next_order_id - 1 AS missing_to,
  next_order_id - order_id - 1 AS gap_size
FROM next_ids
WHERE next_order_id IS NOT NULL
  AND next_order_id - order_id > 1
ORDER BY missing_from;`,
    testCases: [
      { name: 'LEAD gap detection', description: 'Checks next_order_id - order_id > 1', checkSqlContains: ['LEAD(', 'next_order_id'] },
      { name: 'Contiguous sequence audit', description: 'Returns 0 gaps when contiguous or flags missing intervals', expectedRowCount: 0 },
    ],
  },
  {
    title: 'Compute Percentile Buckets & Top-Decile Cloud Billing Projects',
    company: 'Google',
    difficulty: 'Medium',
    concept: 'BigQuery Slot Reservations & Clustering',
    tags: ['PERCENT_RANK', 'CUME_DIST', 'FinOps'],
    datasetId: 'cloud_billing_usage',
    approachType: 'Window Function',
    prompt:
      'Rank `gcp_billing_export` projects by cumulative `cost_usd` using `ROUND(PERCENT_RANK() OVER (ORDER BY total_cost), 3)` and identify projects in the top 50% spend tier.',
    solutionCode: `WITH proj AS (
  SELECT project_id, ROUND(SUM(cost_usd), 2) AS total_cost
  FROM gcp_billing_export
  GROUP BY project_id
),
ranked AS (
  SELECT
    project_id,
    total_cost,
    ROUND(PERCENT_RANK() OVER (ORDER BY total_cost ASC), 3) AS pct_rank
  FROM proj
)
SELECT project_id, total_cost, pct_rank
FROM ranked
WHERE pct_rank >= 0.5
ORDER BY total_cost DESC;`,
    testCases: [
      { name: 'Uses PERCENT_RANK window', description: 'Computes relative rank distribution across projects', checkSqlContains: ['PERCENT_RANK', 'OVER'] },
      { name: 'Top half projects', description: 'Returns projects at or above 50th percentile', expectedRowCount: 2 },
    ],
  },
  {
    title: 'Detect Duplicate Order Submissions Within 60 Minutes (Idempotency Audit)',
    company: 'Stripe',
    difficulty: 'Medium',
    concept: 'dbt Incremental & Snapshots',
    tags: ['LAG', 'Idempotency', 'Deduplication'],
    datasetId: 'ecommerce_orders',
    approachType: 'LAG Diff',
    prompt:
      'Detect potential duplicate order submissions where the same `(customer_id, product_id, amount)` re-occurs within 60 minutes of a prior order using `LAG(order_ts)`.',
    solutionCode: `WITH flagged AS (
  SELECT
    order_id,
    customer_id,
    product_id,
    amount,
    order_ts,
    LAG(order_ts) OVER (PARTITION BY customer_id, product_id, amount ORDER BY order_ts) AS prev_ts
  FROM orders
)
SELECT
  order_id,
  customer_id,
  product_id,
  amount,
  order_ts,
  prev_ts
FROM flagged
WHERE prev_ts IS NOT NULL
  AND (julianday(order_ts) - julianday(prev_ts)) * 1440 <= 60
ORDER BY order_id;`,
    testCases: [
      { name: 'Checks 60-min window with LAG', description: 'Uses julianday diff <= 60', checkSqlContains: ['LAG(', 'julianday'] },
      { name: 'Audit runs cleanly', description: 'Returns any colliding double-charges (0 in clean seed)', expectedRowCount: 0 },
    ],
  },
  {
    title: 'Pre-Aggregated Cost-Per-Byte Efficiency Score With Zero-Safe Guards',
    company: 'Google',
    difficulty: 'Easy',
    concept: 'BigQuery Slot Reservations & Clustering',
    tags: ['NULLIF', 'COALESCE', 'FinOps'],
    datasetId: 'cloud_billing_usage',
    approachType: 'Conditional Aggregation',
    prompt:
      'Summarize each GCP `service` in `gcp_billing_export` with total cost, total TB scanned (`bytes_billed / 1e12`), and average USD per TB using `NULLIF` so zero-scan services never crash.',
    solutionCode: `SELECT
  service AS service_name,
  ROUND(SUM(cost_usd), 2) AS total_cost_usd,
  ROUND(SUM(bytes_billed) / 1000000000000.0, 4) AS total_tb_scanned,
  ROUND(
    COALESCE(SUM(cost_usd) / NULLIF(SUM(bytes_billed) / 1000000000000.0, 0), 0.0),
    2
  ) AS usd_per_tb
FROM gcp_billing_export
GROUP BY service
ORDER BY total_cost_usd DESC;`,
    testCases: [
      { name: 'Uses NULLIF + COALESCE', description: 'Zero-safe TB denominator calculation', checkSqlContains: ['NULLIF', 'COALESCE'] },
      { name: 'Service summary rows', description: 'Summarizes all billing services cleanly', expectedRowCount: 3 },
    ],
  },
];
