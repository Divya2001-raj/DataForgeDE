import { Question } from '../types/platform';
import { ALL_QUESTIONS } from './questions';

const QUESTION_BY_ID = new Map<string, Question>(ALL_QUESTIONS.map((q) => [q.id, q]));

export interface CompanyWiseItemMapping {
  question: Question;
  roundId: string;
  sectionId: 'sql' | 'data-modelling' | 'coding' | 'dsa' | 'role-related' | 'system-design' | 'behavioral';
  roleRelatedSubjectId?: string;
}

// ---------------------------------------------------------------------------
// 1. REAL CANDIDATE-REPORTED GOOGLE DATA ENGINEER QUESTIONS (CUSTOM / BESPOKE)
//    Only items NOT already identically present in ALL_QUESTIONS live here.
// ---------------------------------------------------------------------------

const DE_CUSTOM_SQL: Question[] = [
  {
    id: 'cw-de-sql-001',
    number: 1,
    trackId: 'sql',
    title: '7-Day Rolling Window: Users With 3+ Distinct Event Types (With Retry Dedup)',
    alternateTitles: [
      'Rolling 7-Day Multi-Event User Engagement (Deduplicated)',
      'Sliding 7-Day 3+ Distinct Actions Query',
    ],
    alternatePromptWordings: [
      'Find every user_id who performed at least 3 distinct event_type values within any 7-day rolling window, deduplicating mobile retry duplicates sharing the same event_id.',
      'Detect power users triggering >= 3 unique interaction types across any consecutive 7-day span after ignoring duplicate event_id retries.',
    ],
    prompt:
      'Given `app_events(event_id, user_id, event_type, event_date)` where mobile SDK retries can emit duplicate `event_id` rows, find all distinct `user_id` values who performed at least 3 distinct `event_type` actions within any rolling 7-day window `[d - 6 days, d]`. Return `user_id`, `window_end_date`, and `distinct_types` ordered by `user_id`, `window_end_date`.',
    difficulty: 'Hard',
    company: 'Google',
    companyTier: 'FAANG / Hyperscaler',
    tags: ['Rolling Window', 'COUNT DISTINCT', 'Retry Deduplication', 'BigQuery SQL'],
    concept: 'Sliding Window & Deduplication',
    workspaceType: 'ide',
    language: 'sql',
    customDataset: {
      id: 'cw_de_app_events',
      name: 'AppTelemetry_7d',
      tablePreviewNames: ['app_events'],
      ddl: `CREATE TABLE app_events (
  event_id TEXT,
  user_id TEXT,
  event_type TEXT,
  event_date DATE
);`,
      seedSql: `INSERT INTO app_events VALUES
  ('e1', 'u101', 'search', '2026-03-01'),
  ('e1', 'u101', 'search', '2026-03-01'),
  ('e2', 'u101', 'click', '2026-03-03'),
  ('e3', 'u101', 'purchase', '2026-03-06'),
  ('e4', 'u102', 'search', '2026-03-01'),
  ('e5', 'u102', 'click', '2026-03-05'),
  ('e6', 'u102', 'wishlist', '2026-03-14'),
  ('e7', 'u103', 'login', '2026-03-02'),
  ('e8', 'u103', 'search', '2026-03-04'),
  ('e9', 'u103', 'share', '2026-03-08');`,
    },
    starterCode: `WITH dedup AS (
  SELECT DISTINCT event_id, user_id, event_type, event_date
  FROM app_events
)
-- Find users with >= 3 distinct event_type values in any 7-day rolling window
SELECT
  user_id,
  event_date AS window_end_date,
  0 AS distinct_types
FROM dedup
LIMIT 5;`,
    buggyCode: `SELECT
  user_id,
  event_date AS window_end_date,
  COUNT(*) AS distinct_types
FROM app_events
GROUP BY user_id, event_date
HAVING COUNT(*) >= 3;`,
    solutionCode: `WITH dedup AS (
  SELECT DISTINCT event_id, user_id, event_type, event_date
  FROM app_events
),
daily_distinct AS (
  SELECT DISTINCT user_id, event_date, event_type
  FROM dedup
),
rolling AS (
  SELECT
    a.user_id,
    a.event_date AS window_end_date,
    COUNT(DISTINCT b.event_type) AS distinct_types
  FROM (SELECT DISTINCT user_id, event_date FROM daily_distinct) a
  JOIN daily_distinct b
    ON a.user_id = b.user_id
   AND b.event_date BETWEEN date(a.event_date, '-6 days') AND a.event_date
  GROUP BY a.user_id, a.event_date
)
SELECT user_id, window_end_date, distinct_types
FROM rolling
WHERE distinct_types >= 3
ORDER BY user_id, window_end_date;`,
    constraints: [
      '7-day inclusive calendar window means [d - 6 days, d] (not 7 calendar days prior plus today = 8 days).',
      'Duplicate event_id retries must be deduplicated BEFORE counting distinct event types.',
      'SQL engines do not natively permit COUNT(DISTINCT col) OVER (RANGE BETWEEN ...).',
    ],
    examples: [
      {
        title: 'Example 1',
        inputTable: {
          tableName: 'app_events',
          columns: ['event_id', 'user_id', 'event_type', 'event_date'],
          rows: [
            ['e1', 'u101', 'search', '2026-03-01'],
            ['e1', 'u101', 'search', '2026-03-01'],
            ['e2', 'u101', 'click', '2026-03-03'],
            ['e3', 'u101', 'purchase', '2026-03-06'],
          ],
        },
        outputTable: {
          tableName: 'Result',
          columns: ['user_id', 'window_end_date', 'distinct_types'],
          rows: [['u101', '2026-03-06', 3]],
        },
        explanation:
          'User u101 had 3 unique event types (search, click, purchase) between Mar 01 and Mar 06 (within 6 days <= 7-day rolling span). u102 exceeded 7 days before the third type.',
      },
    ],
    testCases: [
      {
        name: 'Rolling Window >= 3 Distinct Types',
        description: 'Identifies u101 (2026-03-06) and u103 (2026-03-08) while excluding u102.',
        expectedColumns: ['user_id', 'window_end_date', 'distinct_types'],
        expectedRowCount: 2,
        checkSqlContains: ['distinct', 'join'],
      },
    ],
    followUps: [
      {
        question: 'Why does RANGE BETWEEN INTERVAL 6 DAY PRECEDING fail when paired with COUNT(DISTINCT event_type) in BigQuery/Standard SQL?',
        staffAnswer:
          'Standard analytical SQL and BigQuery disallow COUNT(DISTINCT ...) inside a sliding window frame. Collapsing to (user_id, event_date, event_type) first and using a bounded date-range self-join or bitmask OR over integer day frames solves it cleanly.',
        tradeOffs:
          'If there are 100M users, use ARRAY_AGG or bitmask encoding per day followed by BIT_OR over a 7-day integer RANGE frame in O(N) single pass without a self-join.',
      },
    ],
  },
  {
    id: 'cw-de-sql-002',
    number: 2,
    trackId: 'sql',
    title: 'Top 3 Products Per Region by Revenue (Handling Ties & Zero-Sale Regions)',
    alternateTitles: [
      'Regional Top-K Products With DENSE_RANK',
      'Department Top 3 Revenue SKUs',
    ],
    prompt:
      'Given `regions(region_id, region_name)` and `product_sales(sale_id, region_id, product_id, revenue_usd)`, return the top 3 distinct revenue ranks per region using `DENSE_RANK()`. Ensure regions with zero sales still appear cleanly with `NULL` `product_id` and `0` `total_revenue`. Order by `region_name`, `revenue_rank`, `product_id`.',
    difficulty: 'Medium',
    company: 'Google',
    companyTier: 'FAANG / Hyperscaler',
    tags: ['DENSE_RANK', 'LEFT JOIN', 'Ties', 'Top-N Per Group'],
    concept: 'Window Ranking & Ties',
    workspaceType: 'ide',
    language: 'sql',
    customDataset: {
      id: 'cw_de_top3_region',
      name: 'RegionalProductSales',
      tablePreviewNames: ['regions', 'product_sales'],
      ddl: `CREATE TABLE regions (
  region_id INTEGER PRIMARY KEY,
  region_name TEXT
);
CREATE TABLE product_sales (
  sale_id INTEGER PRIMARY KEY,
  region_id INTEGER,
  product_id TEXT,
  revenue_usd NUMERIC
);`,
      seedSql: `INSERT INTO regions VALUES
  (1, 'NA-West'),
  (2, 'EMEA'),
  (3, 'APAC-North');
INSERT INTO product_sales VALUES
  (101, 1, 'SKU-A', 500),
  (102, 1, 'SKU-A', 400),
  (103, 1, 'SKU-B', 900),
  (104, 1, 'SKU-C', 650),
  (105, 1, 'SKU-D', 300),
  (106, 2, 'SKU-X', 1200),
  (107, 2, 'SKU-Y', 800);`,
    },
    starterCode: `WITH agg AS (
  SELECT region_id, product_id, SUM(revenue_usd) AS total_revenue
  FROM product_sales
  GROUP BY region_id, product_id
)
SELECT r.region_name, a.product_id, COALESCE(a.total_revenue, 0) AS total_revenue
FROM regions r
LEFT JOIN agg a ON r.region_id = a.region_id;`,
    solutionCode: `WITH agg AS (
  SELECT
    region_id,
    product_id,
    SUM(revenue_usd) AS total_revenue
  FROM product_sales
  GROUP BY region_id, product_id
),
ranked AS (
  SELECT
    r.region_name,
    a.product_id,
    COALESCE(a.total_revenue, 0) AS total_revenue,
    CASE
      WHEN a.product_id IS NULL THEN 1
      ELSE DENSE_RANK() OVER (PARTITION BY r.region_id ORDER BY a.total_revenue DESC)
    END AS revenue_rank
  FROM regions r
  LEFT JOIN agg a ON r.region_id = a.region_id
)
SELECT region_name, product_id, total_revenue, revenue_rank
FROM ranked
WHERE revenue_rank <= 3
ORDER BY region_name, revenue_rank, product_id;`,
    constraints: [
      'Aggregate product revenue per region BEFORE applying DENSE_RANK().',
      'Preserve zero-sale regions (APAC-North) via LEFT JOIN from regions.',
    ],
    examples: [
      {
        title: 'Example Output',
        outputTable: {
          tableName: 'Top3PerRegion',
          columns: ['region_name', 'product_id', 'total_revenue', 'revenue_rank'],
          rows: [
            ['APAC-North', null, 0, 1],
            ['EMEA', 'SKU-X', 1200, 1],
            ['EMEA', 'SKU-Y', 800, 2],
            ['NA-West', 'SKU-A', 900, 1],
            ['NA-West', 'SKU-B', 900, 1],
            ['NA-West', 'SKU-C', 650, 2],
            ['NA-West', 'SKU-D', 300, 3],
          ],
        },
        explanation:
          'SKU-A (500+400=900) ties with SKU-B (900) at rank 1. DENSE_RANK ensures SKU-C gets rank 2 and SKU-D gets rank 3.',
      },
    ],
    testCases: [
      {
        name: 'Returns All Top 3 Ties Plus Zero-Sale Region',
        description: 'NA-West keeps both tied rank-1 SKUs plus ranks 2 and 3; APAC-North stays visible.',
        expectedColumns: ['region_name', 'product_id', 'total_revenue', 'revenue_rank'],
        expectedRowCount: 7,
        checkSqlContains: ['dense_rank', 'left join'],
      },
    ],
    followUps: [
      {
        question: 'When should you ask the interviewer whether Top 3 means ROW_NUMBER vs DENSE_RANK?',
        staffAnswer:
          'Whenever ties are possible: ROW_NUMBER enforces strict N rows (arbitrary tie-break unless secondary sort added), RANK allows gaps after ties, and DENSE_RANK keeps all products achieving the top 3 revenue tiers.',
        tradeOffs:
          'In BigQuery, QUALIFY DENSE_RANK() OVER (...) <= 3 eliminates the extra outer CTE.',
      },
    ],
  },
  {
    id: 'cw-de-sql-003',
    number: 3,
    trackId: 'sql',
    title: 'Customers Who Purchased in January But Not February (NULL-Safe Anti-Join)',
    alternateTitles: [
      'Month-Over-Month Churned Buyers',
      'Jan Buyers Excluding Feb Buyers (NOT EXISTS vs LEFT JOIN)',
    ],
    prompt:
      'Given `orders(order_id, customer_id, order_date, status)` including `NULL` or `CANCELLED` rows, find all distinct `customer_id` values with at least one `COMPLETED` order in January 2026 and ZERO `COMPLETED` orders in February 2026. Do not get tripped up by `NOT IN` when subqueries yield `NULL`. Order by `customer_id`.',
    difficulty: 'Easy',
    company: 'Google',
    companyTier: 'FAANG / Hyperscaler',
    tags: ['Anti-Join', 'NOT EXISTS', 'NULL Safety', 'Cohort Churn'],
    concept: 'NULL-Safe Anti-Join',
    workspaceType: 'ide',
    language: 'sql',
    customDataset: {
      id: 'cw_de_jan_not_feb',
      name: 'MonthlyBuyerRetention',
      tablePreviewNames: ['orders'],
      ddl: `CREATE TABLE orders (
  order_id INTEGER PRIMARY KEY,
  customer_id TEXT,
  order_date DATE,
  status TEXT
);`,
      seedSql: `INSERT INTO orders VALUES
  (1, 'C1', '2026-01-05', 'COMPLETED'),
  (2, 'C1', '2026-02-12', 'CANCELLED'),
  (3, 'C2', '2026-01-18', 'COMPLETED'),
  (4, 'C2', '2026-02-02', 'COMPLETED'),
  (5, 'C3', '2026-01-22', 'CANCELLED'),
  (6, 'C4', '2026-01-31', 'COMPLETED'),
  (7, NULL, '2026-02-14', 'COMPLETED');`,
    },
    starterCode: `-- Careful: NOT IN returns zero rows if any Feb row has customer_id IS NULL!
SELECT DISTINCT customer_id
FROM orders
WHERE order_date >= '2026-01-01' AND order_date < '2026-02-01'
ORDER BY customer_id;`,
    buggyCode: `SELECT DISTINCT customer_id
FROM orders
WHERE status = 'COMPLETED'
  AND strftime('%Y-%m', order_date) = '2026-01'
  AND customer_id NOT IN (
    SELECT customer_id FROM orders
    WHERE strftime('%Y-%m', order_date) = '2026-02' AND status = 'COMPLETED'
  );`,
    solutionCode: `SELECT
  customer_id
FROM orders
WHERE status = 'COMPLETED'
  AND order_date >= '2026-01-01'
  AND order_date < '2026-03-01'
  AND customer_id IS NOT NULL
GROUP BY customer_id
HAVING
  SUM(CASE WHEN order_date >= '2026-01-01' AND order_date < '2026-02-01' THEN 1 ELSE 0 END) > 0
  AND
  SUM(CASE WHEN order_date >= '2026-02-01' AND order_date < '2026-03-01' THEN 1 ELSE 0 END) = 0
ORDER BY customer_id;`,
    constraints: [
      'A single NULL customer_id in February breaks NOT IN silently in SQL.',
      'Only COMPLETED orders count toward January or February activity.',
      'Use sargable date range predicates instead of wrapping order_date in strftime()/EXTRACT().',
    ],
    examples: [
      {
        title: 'Example 1',
        outputTable: {
          tableName: 'JanOnlyBuyers',
          columns: ['customer_id'],
          rows: [['C1'], ['C4']],
        },
        explanation:
          'C1 had a CANCELLED Feb order (still counts as 0 COMPLETED Feb orders). C2 bought in Feb. C3 only had CANCELLED Jan order.',
      },
    ],
    testCases: [
      {
        name: 'Exact Jan Completed Not Feb Completed Buyers',
        description: 'Returns C1 and C4 despite NULL customer_id in Feb row 7.',
        expectedColumns: ['customer_id'],
        expectedRowCount: 2,
        checkSqlContains: ['having', '2026-01-01'],
      },
    ],
    followUps: [
      {
        question: 'Why is single-pass conditional aggregation faster than self-joining Jan vs Feb on a 5 TB BigQuery table?',
        staffAnswer:
          'Conditional SUM inside a single bounded scan (order_date BETWEEN 2026-01-01 AND 2026-02-28) avoids scanning orders twice and eliminates the distributed hash-join shuffle between Jan and Feb subsets.',
        tradeOffs:
          'Make sure customer_id IS NOT NULL is explicit so NULL keys never collapse into a single bogus NULL group.',
      },
    ],
  },
  {
    id: 'cw-de-sql-004',
    number: 4,
    trackId: 'sql',
    title: '7-Day Rolling Average Orders Over Sparse Calendar Dates (Zero-Fill Spine)',
    alternateTitles: [
      'Moving 7-Day Average With Missing Dates',
      'Sparse Time-Series Rolling Mean via Recursive CTE Calendar Spine',
    ],
    prompt:
      'Given sparse `daily_orders(order_date, order_count)` covering `2026-03-01` to `2026-03-08` (with days `2026-03-02`, `2026-03-04`, `2026-03-06` missing), build a complete daily calendar spine from min to max date, zero-fill missing days, and compute the true 7-day rolling average `ROUND(AVG(...) OVER (ORDER BY dt ROWS BETWEEN 6 PRECEDING AND CURRENT ROW), 2)` for each day.',
    difficulty: 'Medium',
    company: 'Google',
    companyTier: 'FAANG / Hyperscaler',
    tags: ['Recursive CTE', 'Calendar Spine', 'ROWS BETWEEN', 'Rolling Average'],
    concept: 'Calendar Spine & Rolling Windows',
    workspaceType: 'ide',
    language: 'sql',
    customDataset: {
      id: 'cw_de_sparse_rolling',
      name: 'SparseDailyOrders',
      tablePreviewNames: ['daily_orders'],
      ddl: `CREATE TABLE daily_orders (
  order_date DATE PRIMARY KEY,
  order_count INTEGER
);`,
      seedSql: `INSERT INTO daily_orders VALUES
  ('2026-03-01', 10),
  ('2026-03-03', 14),
  ('2026-03-05', 21),
  ('2026-03-07', 7),
  ('2026-03-08', 18);`,
    },
    starterCode: `-- Warning: ROWS BETWEEN 6 PRECEDING without a calendar spine averages 6 rows, NOT 6 days!
SELECT order_date, order_count
FROM daily_orders
ORDER BY order_date;`,
    solutionCode: `WITH RECURSIVE spine(dt) AS (
  SELECT MIN(order_date) FROM daily_orders
  UNION ALL
  SELECT date(dt, '+1 day')
  FROM spine
  WHERE dt < (SELECT MAX(order_date) FROM daily_orders)
),
filled AS (
  SELECT
    s.dt AS order_date,
    COALESCE(d.order_count, 0) AS order_count
  FROM spine s
  LEFT JOIN daily_orders d ON s.dt = d.order_date
)
SELECT
  order_date,
  order_count,
  ROUND(AVG(order_count) OVER (
    ORDER BY order_date
    ROWS BETWEEN 6 PRECEDING AND CURRENT ROW
  ), 2) AS rolling_7d_avg
FROM filled
ORDER BY order_date;`,
    constraints: [
      'Include every missing calendar date between 2026-03-01 and 2026-03-08 with order_count = 0.',
      'In BigQuery production SQL, swap the recursive CTE for GENERATE_DATE_ARRAY(min_dt, max_dt).',
    ],
    examples: [
      {
        title: 'Example Output (First 4 Days)',
        outputTable: {
          tableName: 'RollingSpine',
          columns: ['order_date', 'order_count', 'rolling_7d_avg'],
          rows: [
            ['2026-03-01', 10, 10.0],
            ['2026-03-02', 0, 5.0],
            ['2026-03-03', 14, 8.0],
            ['2026-03-04', 0, 6.0],
          ],
        },
        explanation:
          'Zero-filling 2026-03-02 and 2026-03-04 ensures the denominator reflects true calendar days rather than only active days.',
      },
    ],
    testCases: [
      {
        name: 'Full 8-Day Zero-Filled Rolling 7d Avg',
        description: 'Produces 8 contiguous rows from 2026-03-01 through 2026-03-08.',
        expectedColumns: ['order_date', 'order_count', 'rolling_7d_avg'],
        expectedRowCount: 8,
        checkSqlContains: ['rows between 6 preceding', 'coalesce'],
      },
    ],
    followUps: [
      {
        question: 'On 2026-03-01 (day 1), should rolling_7d_avg divide by 1 available day or always divide by 7?',
        staffAnswer:
          'Clarify with the interviewer! AVG() OVER (ROWS BETWEEN 6 PRECEDING AND CURRENT ROW) averages available trailing days (1..7), whereas SUM(...) / 7.0 enforces a strict fixed 7-day denominator during ramp-up.',
        tradeOffs:
          'Using RANGE BETWEEN INTERVAL 6 DAY PRECEDING avoids generating a full date spine when you only need sums, though missing output rows remain omitted unless joined to a calendar table.',
      },
    ],
  },
  {
    id: 'cw-de-sql-005',
    number: 5,
    trackId: 'sql',
    title: 'Pivot Monthly Category Revenue + Percentage Contribution to Store Total',
    alternateTitles: [
      'Cross-Tab PIVOT With Share of Total',
      'Conditional Aggregation Pivot & Window Percentage',
    ],
    prompt:
      'Given `store_sales(store_id, category, sale_month, revenue)` across categories `Hardware`, `Cloud`, and `Ads`, pivot the metrics by `store_id` returning columns: `store_id`, `hardware_rev`, `cloud_rev`, `ads_rev`, `store_total`, and `pct_of_all_stores` (rounded to 2 decimals using window `SUM(store_total) OVER ()`). Order by `store_total DESC`.',
    difficulty: 'Medium',
    company: 'Google',
    companyTier: 'FAANG / Hyperscaler',
    tags: ['PIVOT', 'Conditional Aggregation', 'Window Ratio', 'NULLIF'],
    concept: 'SQL PIVOT & Ratio-to-Report',
    workspaceType: 'ide',
    language: 'sql',
    customDataset: {
      id: 'cw_de_pivot_pct',
      name: 'StoreCategoryPivot',
      tablePreviewNames: ['store_sales'],
      ddl: `CREATE TABLE store_sales (
  store_id TEXT,
  category TEXT,
  sale_month TEXT,
  revenue NUMERIC
);`,
      seedSql: `INSERT INTO store_sales VALUES
  ('S1', 'Hardware', '2026-01', 400),
  ('S1', 'Cloud', '2026-01', 350),
  ('S1', 'Ads', '2026-02', 250),
  ('S2', 'Cloud', '2026-01', 600),
  ('S2', 'Ads', '2026-02', 400),
  ('S3', 'Hardware', '2026-02', 500);`,
    },
    starterCode: `SELECT
  store_id,
  SUM(CASE WHEN category = 'Hardware' THEN revenue ELSE 0 END) AS hardware_rev
FROM store_sales
GROUP BY store_id;`,
    solutionCode: `WITH store_pivot AS (
  SELECT
    store_id,
    SUM(CASE WHEN category = 'Hardware' THEN revenue ELSE 0 END) AS hardware_rev,
    SUM(CASE WHEN category = 'Cloud' THEN revenue ELSE 0 END) AS cloud_rev,
    SUM(CASE WHEN category = 'Ads' THEN revenue ELSE 0 END) AS ads_rev,
    SUM(revenue) AS store_total
  FROM store_sales
  GROUP BY store_id
)
SELECT
  store_id,
  hardware_rev,
  cloud_rev,
  ads_rev,
  store_total,
  ROUND(100.0 * store_total / NULLIF(SUM(store_total) OVER (), 0), 2) AS pct_of_all_stores
FROM store_pivot
ORDER BY store_total DESC, store_id;`,
    constraints: [
      'Guard division with NULLIF(..., 0) and 100.0 float multiplier to avoid integer truncation.',
      'In BigQuery/Snowflake, PIVOT(...) can be used directly when category columns are statically known.',
    ],
    examples: [
      {
        title: 'Example 1',
        outputTable: {
          tableName: 'StoreShareReport',
          columns: ['store_id', 'hardware_rev', 'cloud_rev', 'ads_rev', 'store_total', 'pct_of_all_stores'],
          rows: [
            ['S1', 400, 350, 250, 1000, 40.0],
            ['S2', 0, 600, 400, 1000, 40.0],
            ['S3', 500, 0, 0, 500, 20.0],
          ],
        },
        explanation: 'All three stores total 2500 (S1=40%, S2=40%, S3=20%).',
      },
    ],
    testCases: [
      {
        name: 'Accurate Pivot + Share-of-Total Window',
        description: 'Handles missing categories as 0 and sums pct_of_all_stores to 100%.',
        expectedColumns: ['store_id', 'hardware_rev', 'cloud_rev', 'ads_rev', 'store_total', 'pct_of_all_stores'],
        expectedRowCount: 3,
        checkSqlContains: ['over ()', 'nullif'],
      },
    ],
    followUps: [
      {
        question: 'When category keys are unbounded/dynamic, how do you generate pivoted columns in BigQuery?',
        staffAnswer:
          'Use BigQuery Scripting (`EXECUTE IMMEDIATE`) querying `STRING_AGG(DISTINCT ...)` to construct the PIVOT IN (...) list dynamically, or keep long-skinny tall tables for BI tools like Looker.',
        tradeOffs:
          'Wide pivoted tables break downstream consumers whenever new enum categories appear.',
      },
    ],
  },
];

const DE_CUSTOM_MODELING: Question[] = [
  {
    id: 'cw-de-mod-001',
    number: 1,
    trackId: 'modeling',
    title: 'Fast-Food Chain POS, Drive-Thru, Delivery & Menu Combo Dimensional Model',
    alternateTitles: [
      'Quick-Service Restaurant (QSR) Star Schema',
      'Fast-Food Combo Modifiers & Channel Fulfillment Modeling',
    ],
    prompt:
      'Design a Kimball dimensional model for a global fast-food chain handling walk-in POS, drive-thru lane timers, and third-party delivery orders, including menu combo bundles, item customization modifiers (e.g. extra cheese, no pickles), and dynamic store pricing.',
    difficulty: 'Hard',
    company: 'Google',
    companyTier: 'FAANG / Hyperscaler',
    tags: ['Star Schema', 'Header-Line Fact', 'Combo Degenerate', 'Bridge Table'],
    concept: 'Header-Line Fact Grain & Modifiers',
    workspaceType: 'modeling',
    modelingSpec: {
      problem: 'Fast-Food Multi-Channel Orders, Combos & Modifiers Warehouse',
      businessContext:
        'Finance tracks net receipt revenue & delivery fees at order grain, while Operations measures per-item kitchen prep SLA, combo attach rates, and modifier inventory burn without double-counting combo revenue.',
      requirements: [
        'Prevent order-level delivery fee / tax fan-out when analysts sum item-level kitchen quantities.',
        'Model menu combo parent items vs child components (burger + fries + drink) cleanly.',
        'Support store price changes over time and drive-thru lane wait time telemetry.',
      ],
      constraints: [
        'Atomic grain of fact_order_line must be 1 row per ordered menu item / combo component.',
        'Combo price allocation must reconcile cleanly to total order receipt net revenue.',
      ],
      approachGuide: [
        '1. Separate fact_order_header (1 row per ticket: tax, delivery_fee, drive_thru_wait_sec) from fact_order_line (1 row per item line).',
        '2. Model dim_menu_item with combo_parent_sk self-reference or allocation weight so combo revenue adds cleanly.',
        '3. Attach bridge_line_modifier for unbounded item customizations (extra sauce, hold pickles).',
        '4. Partition fact tables by order_date and cluster by store_sk, channel_sk.',
      ],
      starterTables: [
        {
          id: 'ff-fact-header',
          name: 'fact_order_header',
          tableType: 'FACT',
          grain: '1 row per customer receipt / ticket',
          x: 24,
          y: 28,
          columns: [
            { id: 'ffh-1', name: 'order_id', dataType: 'STRING', keyType: 'PK' },
            { id: 'ffh-2', name: 'store_sk', dataType: 'BIGINT', keyType: 'FK' },
            { id: 'ffh-3', name: 'channel_sk', dataType: 'INT', keyType: 'FK' },
            { id: 'ffh-4', name: 'order_date', dataType: 'DATE', keyType: '' },
            { id: 'ffh-5', name: 'delivery_fee_usd', dataType: 'DECIMAL(10,2)', keyType: '' },
            { id: 'ffh-6', name: 'drive_thru_wait_sec', dataType: 'INT', keyType: '' },
          ],
        },
        {
          id: 'ff-fact-line',
          name: 'fact_order_line',
          tableType: 'FACT',
          grain: '1 row per menu item / allocated combo line',
          x: 340,
          y: 28,
          columns: [
            { id: 'ffl-1', name: 'order_line_sk', dataType: 'BIGINT', keyType: 'PK' },
            { id: 'ffl-2', name: 'order_id', dataType: 'STRING', keyType: 'FK' },
            { id: 'ffl-3', name: 'menu_item_sk', dataType: 'BIGINT', keyType: 'FK' },
            { id: 'ffl-4', name: 'combo_group_id', dataType: 'STRING', keyType: '' },
            { id: 'ffl-5', name: 'quantity', dataType: 'INT', keyType: '' },
            { id: 'ffl-6', name: 'allocated_net_usd', dataType: 'DECIMAL(10,2)', keyType: '' },
          ],
        },
        {
          id: 'ff-dim-menu',
          name: 'dim_menu_item',
          tableType: 'DIM',
          grain: '1 row per SCD2 version of a menu item',
          x: 24,
          y: 260,
          columns: [
            { id: 'ffm-1', name: 'menu_item_sk', dataType: 'BIGINT', keyType: 'PK' },
            { id: 'ffm-2', name: 'item_nk', dataType: 'STRING', keyType: 'NK' },
            { id: 'ffm-3', name: 'item_name', dataType: 'STRING', keyType: '' },
            { id: 'ffm-4', name: 'category', dataType: 'STRING', keyType: '' },
            { id: 'ffm-5', name: 'is_combo_bundle', dataType: 'BOOLEAN', keyType: '' },
            { id: 'ffm-6', name: 'is_current', dataType: 'BOOLEAN', keyType: '' },
          ],
        },
      ],
    },
    followUps: [
      {
        question: 'If a $10 Value Meal contains a burger ($6 standalone), fries ($3), and drink ($3), how do you allocate combo discount revenue across lines?',
        staffAnswer:
          'Allocate net revenue proportionally by standalone menu price weight (6/12 = $5.00 burger, 3/12 = $2.50 fries, 3/12 = $2.50 drink) and keep a penny rounding plug on the primary item so SUM(allocated_net_usd) equals ticket item subtotal to the cent.',
        tradeOffs:
          'Requires storing a snapshot of standalone list prices in ETL rather than recalculating dynamically at query time.',
      },
    ],
  },
  {
    id: 'cw-de-mod-002',
    number: 2,
    trackId: 'modeling',
    title: '10 TB Daily Event Fact Table Layout: Partitioning, Clustering & Surrogate Keys',
    alternateTitles: [
      'Petabyte Warehouse Fact Table Storage Design',
      'BigQuery 10 TB/Day Telemetry Table Modeling',
    ],
    prompt:
      'You are modeling a 10 TB/day clickstream & ad-serving fact table in BigQuery queried by both real-time fraud detectors (filtering by `user_id` over last 24h) and campaign BI dashboards (filtering by `event_date` and `campaign_id`). Design the fact and dimension layout, partition key, clustering keys, and handling for late arrivals.',
    difficulty: 'Hard',
    company: 'Google',
    companyTier: 'FAANG / Hyperscaler',
    tags: ['10 TB Scale', 'Partitioning', 'Clustering', 'BigQuery Fact'],
    concept: 'BigQuery Fact Partitioning & Clustering',
    workspaceType: 'modeling',
    modelingSpec: {
      problem: '10 TB/Day High-Cardinality Fact & Dimension Physical Layout',
      businessContext:
        'At 10 TB/day (3.6 PB/year), naive unpartitioned joins or non-clustered filters burn thousands of dollars per query and hit BigQuery 4,000-partition limits if keyed incorrectly.',
      requirements: [
        'Support sub-second partition pruning on 95% of queries without hitting BigQuery partition limits.',
        'Prevent full daily 10 TB table scans when investigating a single `user_id` or `campaign_id`.',
        'Handle late-arriving mobile events up to 72 hours after occurrence.',
      ],
      constraints: [
        'BigQuery allows max 4 columns in CLUSTER BY ordered from highest-selectivity outer filter inward or most frequent EQ filter first.',
        'Surrogate keys on 10 TB/day facts must avoid expensive synchronous lookups where deterministic hashes or natural IDs + late-binding views suffice.',
      ],
      approachGuide: [
        '1. Partition fact_ad_events by DATE(event_ts) (keep require_partition_filter = TRUE).',
        '2. Cluster by (campaign_id, user_id, country_code) — prunes 10 TB down to MBs via block metadata.',
        '3. Embed hot point-in-time attributes directly on the fact or join pre-compacted SCD2 hash keys.',
        '4. Materialize hourly/daily rollup cubes (mv_campaign_hourly) for executive dashboards.',
      ],
      starterTables: [
        {
          id: 'tb10-fact',
          name: 'fact_ad_events',
          tableType: 'FACT',
          grain: '1 row per deduplicated ad impression or click event',
          x: 24,
          y: 30,
          columns: [
            { id: 'tb1', name: 'event_id', dataType: 'STRING', keyType: 'PK' },
            { id: 'tb2', name: 'event_date', dataType: 'DATE', keyType: '' },
            { id: 'tb3', name: 'campaign_id', dataType: 'BIGINT', keyType: 'FK' },
            { id: 'tb4', name: 'user_id', dataType: 'STRING', keyType: 'FK' },
            { id: 'tb5', name: 'event_ts', dataType: 'TIMESTAMP', keyType: '' },
            { id: 'tb6', name: 'cost_micros', dataType: 'BIGINT', keyType: '' },
          ],
        },
        {
          id: 'tb10-dim',
          name: 'dim_campaign_scd2',
          tableType: 'DIM',
          grain: '1 row per campaign version',
          x: 350,
          y: 30,
          columns: [
            { id: 'tbd1', name: 'campaign_sk', dataType: 'STRING', keyType: 'PK' },
            { id: 'tbd2', name: 'campaign_id', dataType: 'BIGINT', keyType: 'NK' },
            { id: 'tbd3', name: 'bidding_strategy', dataType: 'STRING', keyType: '' },
            { id: 'tbd4', name: 'effective_from', dataType: 'TIMESTAMP', keyType: '' },
            { id: 'tbd5', name: 'effective_to', dataType: 'TIMESTAMP', keyType: '' },
          ],
        },
      ],
    },
    followUps: [
      {
        question: 'Would you cluster first by user_id or campaign_id, and what happens if you partition by event_ts vs ingestion_time?',
        staffAnswer:
          'Put campaign_id first when 80% of BI queries filter campaign_id, or user_id first if fraud point-lookups dominate (since clustering sorts lexicographically). Partition by event_ts for intuitive business queries, using a 3-day rolling MERGE window for late arrivals.',
        tradeOffs:
          'Partitioning by event_ts can trigger background re-clustering work across historical partitions when late arrivals trickle in.',
      },
    ],
  },
  {
    id: 'cw-de-mod-003',
    number: 3,
    trackId: 'modeling',
    title: 'Subscription Billing, Plan Upgrades SCD Type 2 & Late-Arriving Member SK = -1',
    alternateTitles: [
      'SaaS MRR Ledger & SCD Type 2 Handling',
      'Late-Arriving Dimensions & Bi-Temporal Corrections',
    ],
    prompt:
      'Model a SaaS subscription revenue warehouse tracking monthly recurring revenue (MRR), mid-month plan upgrades/downgrades (SCD Type 2), refunds/credit adjustments, and payments arriving before CRM onboarding finishes (late-arriving dimensions).',
    difficulty: 'Medium',
    company: 'Google',
    companyTier: 'FAANG / Hyperscaler',
    tags: ['SCD Type 2', 'Late-Arriving Dimension', 'MRR Ledger', 'Kimball'],
    concept: 'SCD2 & Late-Arriving Dimensions',
    workspaceType: 'modeling',
    modelingSpec: {
      problem: 'Subscription MRR & Late-Arriving Customer Dimension Design',
      businessContext:
        'Billing invoices settle in Stripe before Salesforce syncs customer enterprise metadata, causing NULL joins if fact ETL drops or fails on missing customer keys.',
      requirements: [
        'Bind historical invoices to the exact plan tier active when the invoice period began.',
        'Never drop payments whose customer dimension row has not arrived yet.',
        'Support retroactive credit memos without mutating closed fiscal period rows.',
      ],
      constraints: [
        'Unknown / placeholder member row (customer_sk = -1 or inferred stub) must auto-heal once CRM sync completes.',
      ],
      approachGuide: [
        '1. Create dim_customer_scd2 with customer_sk, customer_nk, plan_tier, valid_from, valid_to, is_current.',
        '2. Insert inferred placeholder dim row (or route to customer_sk = -1) when invoice arrives early, then backfill customer_sk in a daily reconciliation pass.',
        '3. Model fact_billing_ledger as an append-only ledger (+invoice, -credit_memo) partitioned by posted_date.',
      ],
      starterTables: [
        {
          id: 'sub-fact',
          name: 'fact_billing_ledger',
          tableType: 'FACT',
          grain: '1 row per posted billing event (charge or credit adjustment)',
          x: 24,
          y: 30,
          columns: [
            { id: 'sf1', name: 'ledger_entry_id', dataType: 'STRING', keyType: 'PK' },
            { id: 'sf2', name: 'customer_sk', dataType: 'BIGINT', keyType: 'FK' },
            { id: 'sf3', name: 'posted_date', dataType: 'DATE', keyType: '' },
            { id: 'sf4', name: 'entry_type', dataType: 'STRING', keyType: '' },
            { id: 'sf5', name: 'net_mrr_delta_usd', dataType: 'DECIMAL(12,2)', keyType: '' },
          ],
        },
        {
          id: 'sub-dim',
          name: 'dim_customer_scd2',
          tableType: 'DIM',
          grain: '1 row per customer subscription state interval',
          x: 340,
          y: 30,
          columns: [
            { id: 'sd1', name: 'customer_sk', dataType: 'BIGINT', keyType: 'PK' },
            { id: 'sd2', name: 'customer_nk', dataType: 'STRING', keyType: 'NK' },
            { id: 'sd3', name: 'plan_tier', dataType: 'STRING', keyType: '' },
            { id: 'sd4', name: 'valid_from', dataType: 'DATE', keyType: '' },
            { id: 'sd5', name: 'valid_to', dataType: 'DATE', keyType: '' },
            { id: 'sd6', name: 'is_inferred_stub', dataType: 'BOOLEAN', keyType: '' },
          ],
        },
      ],
    },
    followUps: [
      {
        question: 'Why prefer an append-only ledger table over updating prior month MRR rows in place when a refund arrives?',
        staffAnswer:
          'Finance audits require immutable accounting trails: closed-period reports must reproduce identical totals tomorrow as they showed on month-end close.',
        tradeOffs:
          'Analysts must query SUM(net_mrr_delta_usd) rather than reading a single pre-overwritten balance column.',
      },
    ],
  },
];

const DE_CUSTOM_CODING: Question[] = [
  {
    id: 'cw-de-code-001',
    number: 1,
    trackId: 'python',
    title: 'First Non-Repeating Character / Event Key in Bounded O(N) Pass',
    alternateTitles: [
      'First Unique Character in a Stream / String',
      'LC #387 Equivalent: First Non-Repeating Event Key',
    ],
    prompt:
      'Given a string `s` (or ordered event key stream), implement `first_unique_char(s: str) -> int` returning the 0-based index of the first character that appears exactly once, or `-1` if none exists. Solve in O(N) time and O(1) bounded alphabet space.',
    difficulty: 'Easy',
    company: 'Google',
    companyTier: 'FAANG / Hyperscaler',
    tags: ['Hash Map', 'Frequency Count', 'Streaming Python', 'O(N)'],
    concept: 'Bounded Frequency Counting',
    workspaceType: 'ide',
    language: 'python',
    leetcodeNumber: 387,
    starterCode: `def first_unique_char(s: str) -> int:
    # Return the index of the first non-repeating character, or -1
    pass
`,
    buggyCode: `def first_unique_char(s: str) -> int:
    for i, ch in enumerate(s):
        if s.count(ch) == 1:  # O(N^2) inner scan
            return i
    return -1
`,
    solutionCode: `from collections import Counter

def first_unique_char(s: str) -> int:
    counts = Counter(s)
    for idx, ch in enumerate(s):
        if counts[ch] == 1:
            return idx
    return -1
`,
    constraints: [
      'Time complexity must be O(N) — avoid O(N^2) nested .count() calls inside a loop.',
      'Handle empty string "" cleanly by returning -1.',
    ],
    examples: [
      {
        title: 'Example 1',
        inputText: 's = "dataforge"',
        outputText: '0  ("d" appears once at index 0)',
        explanation: 'Counts: d=1, a=2, t=1, ... first unique is "d" at index 0.',
      },
      {
        title: 'Example 2',
        inputText: 's = "aabbcc"',
        outputText: '-1',
        explanation: 'Every character repeats at least twice.',
      },
    ],
    testCases: [
      {
        name: 'Standard Unique First',
        description: 'Finds index 0 when first char is unique.',
        inputExpr: 'first_unique_char("google")',
        expectedJson: '4',
      },
      {
        name: 'All Repeating',
        description: 'Returns -1 when no character is unique.',
        inputExpr: 'first_unique_char("aabb")',
        expectedJson: '-1',
      },
      {
        name: 'Empty Edge Case',
        description: 'Returns -1 for empty input.',
        inputExpr: 'first_unique_char("")',
        expectedJson: '-1',
      },
    ],
    followUps: [
      {
        question: 'If the stream has 10 billion characters and cannot be scanned twice, how do you return the current first unique key in O(1) at any point?',
        staffAnswer:
          'Maintain a hash map of key -> DLL node/status paired with a Doubly Linked List (or Python OrderedDict) holding candidates seen exactly once. On first sight, append; on second sight, remove in O(1). Head of the list is always the first non-repeating key.',
        tradeOffs:
          'Uses O(U) memory for U unique keys rather than pure integer counters, and guarantees single-pass streaming semantics.',
      },
    ],
  },
];

const DE_CUSTOM_RRK: Question[] = [
  {
    id: 'cw-de-rrk-bq-buf',
    number: 1,
    trackId: 'cloud',
    title: 'BigQuery Streaming Buffer vs Storage Write API Exactly-Once & Partition Availability',
    alternateTitles: [
      'BigQuery Storage Write API vs Legacy insertAll',
      'Streaming Buffer Latency, Cost & Deduplication',
    ],
    prompt:
      'Explain how BigQuery’s Streaming Buffer works under the hood, why legacy `tabledata.insertAll` risks duplicates and delayed DML (`UPDATE`/`DELETE`) eligibility, and how the **BigQuery Storage Write API** solves cost, throughput, and exactly-once semantics.',
    difficulty: 'Hard',
    company: 'Google',
    companyTier: 'FAANG / Hyperscaler',
    tags: ['BigQuery', 'Streaming Buffer', 'Storage Write API', 'Exactly-Once'],
    concept: 'BigQuery Storage Write API & Streaming Buffer',
    workspaceType: 'conceptual',
    conceptualSpec: {
      scenario:
        'A Dataflow pipeline pushes 250k events/sec into BigQuery. Legacy `insertAll` occasionally introduces duplicates during worker retries and blocks nightly `DELETE` GDPR jobs for ~30–90 minutes.',
      keyTopics: [
        'Streaming Buffer persistence in unindexed in-memory/columnar staging blocks before background compaction',
        'Legacy insertAll best-effort 1-minute insertId cache vs Storage Write API Committed Stream offsets',
        'Protobuf binary wire format (gRPC) vs REST JSON overhead',
        'Immediate DML / CDC compatibility and Default Stream cost savings ($0 vs per-GB insertAll fee)',
      ],
      rubricChecklist: [
        'Explain that Storage Write API Committed Streams provide deterministic offset checks for exactly-once.',
        'Contrast legacy insertAll (~50% more cost + 1-min dedup window) with gRPC Storage Write API free tier (2 TB/mo) & Committed streams.',
        'Explain streaming buffer compaction lag before rows move into managed Capacitor partitions.',
      ],
      followUpProbes: [
        'When would you pick Storage Write API Default Stream (at-least-once) vs Committed Stream (exactly-once)?',
        'How does Dataflow Autosharding configure BigQuery Storage Write API streams?',
      ],
      sampleOutline:
        '1. Mechanism: insertAll stages uncompressed JSON payloads into BigQuery streaming buffer prior to compaction, blocking legacy UPDATE/DELETE on un-compacted blocks and only checking insertId best-effort.\n2. Storage Write API Fix: Uses bidirectional gRPC + Protocol Buffers with stream offsets (`COMMITTED` mode) for true exactly-once without per-GB legacy fees (2 TB/month free, then lower GB rate).\n3. Dataflow Integration: Use `StorageWriteApiAtLeastOnce` when downstream MERGE handles dedup (cheapest, fewest connection states) or `STORAGE_WRITE_API` exactly-once for append-only billing tables.',
    },
    followUps: [
      {
        question: 'Does writing via Storage Write API still place data in a buffer before columnar Capacitor files exist?',
        staffAnswer:
          'Yes — writes flush to a write-ahead log / streaming storage layer optimized for immediate queryability and background compaction into Capacitor blocks, while supporting modern BigQuery CDC MERGE operations cleanly.',
        tradeOffs:
          'Committed streams require explicit offset management and higher connection coordination than the Default stream.',
      },
    ],
  },
  {
    id: 'cw-de-rrk-storage-matrix',
    number: 2,
    trackId: 'cloud',
    title: 'GCP Storage Selection Matrix: GCS vs Filestore vs Cloud SQL vs Bigtable vs Spanner',
    alternateTitles: [
      'Choosing GCP Storage Services Under Workload Constraints',
      'Object Store vs POSIX NFS vs Wide-Column vs Global SQL',
    ],
    prompt:
      'Compare **Cloud Storage (GCS)**, **Cloud Filestore**, **Cloud SQL**, **Cloud Bigtable**, and **Cloud Spanner** across access pattern, latency, consistency, schema model, and petabyte cost—and explain how to pick cleanly in a Google Data Engineer interview.',
    difficulty: 'Medium',
    company: 'Google',
    companyTier: 'FAANG / Hyperscaler',
    tags: ['GCS', 'Filestore', 'Cloud SQL', 'Bigtable', 'Spanner'],
    concept: 'GCP Storage Selection Architecture',
    workspaceType: 'conceptual',
    conceptualSpec: {
      scenario:
        'An interview panel gives you 4 mixed workloads: raw ML/Spark Parquet files, shared legacy Linux NFS mount for SAS/C++ tools, transactional SaaS orders (<2 TB), and 5M ops/sec IoT sensor time-series lookups.',
      keyTopics: [
        'GCS: Immutable PB-scale object store (Parquet/Iceberg, TFRecords, Data Lake Bronze/Silver)',
        'Filestore: Managed POSIX NFS shared filesystem for lift-and-shift apps needing file locks & hierarchical paths',
        'Cloud SQL: Regional relational OLTP (PostgreSQL/MySQL) up to ~64 TB with ACID SQL joins',
        'Cloud Bigtable: HBase-compatible wide-column NoSQL (<10ms p99, millions QPS time-series / ML online store)',
        'Cloud Spanner: Horizontally scalable global strong-consistency relational SQL (TrueTime)',
      ],
      rubricChecklist: [
        'Never recommend Filestore for analytics/Spark data lakes (GCS is 5x–10x cheaper and massively parallel).',
        'Warn about Bigtable monotonic timestamp row-key hotspotting.',
        'Distinguish Cloud SQL single-region/scale-up limits from Spanner horizontal sharding.',
      ],
      followUpProbes: [
        'Why is Bigtable unsuitable for ad-hoc multi-column SQL GROUP BY analytics?',
        'How does GCS Hierarchical Namespace improve Spark commit performance?',
      ],
      sampleOutline:
        '• GCS: Cheapest PB blob/lake storage for Batch/Spark/BQ External tables.\n• Filestore: POSIX NFS mount ONLY when lift-and-shift software requires filesystem locks/random byte seeks.\n• Cloud SQL: Classic regional OLTP (<64TB) with complex relational joins.\n• Bigtable: High-throughput (<10ms) key-value/time-series & Vertex Feature online serving (single row-key lookup).\n• Spanner: Global strong-consistency OLTP across continents when Cloud SQL hits vertical limits.',
    },
    followUps: [
      {
        question: 'What happens if someone puts 50M rows into Cloud Bigtable keyed by `YYYY-MM-DD#sensor_id`?',
        staffAnswer:
          'All today’s writes hit a single tablet node keyed by the leading date prefix, throttling throughput and causing hotspotting. Reverse or salt the key (`sensor_id#reverse_ts` or hash prefix).',
        tradeOffs:
          'Salting spreads writes evenly across tablets but requires scatter-gather reads for global date scans.',
      },
    ],
  },
  {
    id: 'cw-de-rrk-paradigms',
    number: 3,
    trackId: 'concepts',
    title: 'Data Lake vs Data Warehouse vs Lakehouse & Star vs Snowflake Schema Trade-Offs',
    alternateTitles: [
      'OLAP Warehousing Paradigms & Medallion vs Kimball',
      'BigLake Iceberg Lakehouse vs Native BigQuery Storage',
    ],
    prompt:
      'Contrast **OLTP vs OLAP**, **Data Lake vs Data Warehouse vs Lakehouse**, and **Star Schema vs Snowflake Schema**—explaining when Google Cloud customers combine native BigQuery tables with open **Apache Iceberg / BigLake** storage.',
    difficulty: 'Easy',
    company: 'Google',
    companyTier: 'FAANG / Hyperscaler',
    tags: ['OLAP', 'Lakehouse', 'Star Schema', 'Snowflake Schema', 'Iceberg'],
    concept: 'Warehousing & Lakehouse Paradigms',
    workspaceType: 'conceptual',
    conceptualSpec: {
      scenario:
        'Foundational Google Data Engineer screening question testing whether you understand columnar analytics, open table formats, and normalized vs denormalized BI modeling.',
      keyTopics: [
        'OLTP (row-oriented B-Tree, high concurrency point writes) vs OLAP (columnar Capacitor/Parquet, vectorized aggregations)',
        'Data Lake (cheap GCS + schema-on-read) vs Warehouse (governed ACID + fast SQL) vs Lakehouse (ACID metadata logs over open Parquet/Iceberg on GCS)',
        'Star Schema (single denormalized dim join hop, fast BI) vs Snowflake Schema (multi-hop normalized sub-dimensions saving storage)',
      ],
      rubricChecklist: [
        'Explain clearly why columnar storage compresses far better (dictionary + RLE) and skips unused columns.',
        'State why BI analytics strongly favors Star Schema over deeply snowflaked chains (fewer shuffle joins, simpler SQL).',
        'Explain how BigLake + Iceberg brings BigQuery governance, masking & caching over open GCS Parquet files.',
      ],
      followUpProbes: [
        'When does One Big Table (OBT) outperform even Star Schema in BigQuery?',
      ],
      sampleOutline:
        '1. OLTP vs OLAP: Point ACID transactions vs vectorized columnar scans.\n2. Lakehouse (Iceberg/Delta/BigLake): Combines GCS object economics + Spark/Flink/Trino openness with ACID snapshots, schema evolution, and time travel.\n3. Star vs Snowflake: Denormalize dimension attributes in Star schemas to minimize distributed join shuffles; snowflake ONLY when huge sub-dimensions vary independently at extreme cardinality.',
    },
    followUps: [
      {
        question: 'Can BigQuery enforce column-level PII masking policies on external GCS Parquet files?',
        staffAnswer:
          'Yes — via BigLake tables backed by Cloud Resource Connections, BigQuery acts as the governance gateway enforcing IAM policy tags and row-level security even when Spark/Trino read through the BigLake Storage API.',
        tradeOffs:
          'Direct GCS bucket IAM grants must be revoked so users cannot bypass BigLake policies by reading raw files directly.',
      },
    ],
  },
];

const DE_CUSTOM_SYSDESIGN: Question[] = [
  {
    id: 'cw-de-sys-001',
    number: 1,
    trackId: 'sysdesign',
    title: 'Batch-to-Streaming Migration With Backfill Replay & Dead-Letter Queue (DLQ)',
    alternateTitles: [
      'Zero-Downtime Batch to Streaming Modernization on GCP',
      'Unified Kappa Backfill + Live Pub/Sub Dataflow Pipeline',
    ],
    prompt:
      'Design a migration from a fragile 6-hour nightly batch ETL job to a sub-minute **Pub/Sub → Cloud Dataflow → BigQuery** streaming architecture, ensuring zero downtime cutover, replayable historical backfills, and Dead-Letter Queue (DLQ) quarantine for malformed records.',
    difficulty: 'Hard',
    company: 'Google',
    companyTier: 'FAANG / Hyperscaler',
    tags: ['Pub/Sub', 'Dataflow', 'DLQ', 'Backfill Replay', 'Kappa'],
    concept: 'Streaming Migration & DLQ Recovery',
    workspaceType: 'architecture',
    architectureSpec: {
      scenario:
        'An enterprise runs a daily 6 AM batch job writing 3 TB/day of e-commerce telemetry into BigQuery. Product teams need <60s freshness without corrupting existing historical metrics during cutover.',
      task:
        'Architect dual-write shadow parity, Pub/Sub + Dataflow side-output DLQ routing, GCS cold replay for backfills, and BigQuery Storage Write API idempotent sinks.',
      scaleConstraints: [
        'Peak 150,000 events/sec burst during flash sales (5x baseline).',
        'Zero dropped malformed JSON events; every poison pill must be inspectable and replayable.',
        'Strict parity within 0.01% vs legacy batch during 14-day shadow run before cutover.',
      ],
      approachGuide: [
        '1. Run dual ingestion (legacy batch + new Pub/Sub streaming into shadow table) and compare daily aggregates automatically.',
        '2. In Dataflow (Apache Beam), branch TupleTag side-outputs for schema/parse errors directly to a DLQ Pub/Sub topic / GCS quarantine bucket.',
        '3. Partition Pub/Sub seek/snapshots or store raw Bronze JSONL/Avro in GCS so identical Beam pipelines can run in batch mode for 90-day backfills.',
        '4. Deduplicate inside Dataflow window or downstream MERGE using deterministic event_id before flipping BI views.',
      ],
      hints: [
        'Show how Pub/Sub retention + GCS Bronze archive guarantees lossless replay if BigQuery or schemas break.',
        'Use Beam TupleTag Dead-Letter side-output rather than throwing uncaught exceptions that stall workers forever.',
      ],
      recommendedComponents: [
        'Cloud Pub/Sub (Topic + Snapshot)',
        'Cloud Dataflow (Beam Streaming + Side-Output DLQ)',
        'GCS Bronze Raw & Quarantine Bucket',
        'BigQuery (Storage Write API + Partitioned Silver/Gold)',
        'Cloud Monitoring & Data Validation Tool (DVT)',
      ],
    },
    followUps: [
      {
        question: 'If a schema deployment accidentally routes 2 million valid events into your DLQ bucket over 20 minutes, how do you replay them safely without duplicating events already in BigQuery?',
        staffAnswer:
          'Fix the parser schema, trigger a parameterized Dataflow batch replay reading strictly that quarantine prefix into the same staging/Silver pipeline, and rely on deterministic event_id deduplication / MERGE upsert into BigQuery.',
        tradeOffs:
          'Requires every source event to carry a stable idempotency key (`event_id`) generated at origin.',
      },
    ],
  },
  {
    id: 'cw-de-sys-002',
    number: 2,
    trackId: 'sysdesign',
    title: '5 PB/Month Satellite / Overhead Imagery Pipeline With S2/H3 Spatial Partitioning',
    alternateTitles: [
      'Petabyte Geospatial Raster Tile Ingestion & Serving',
      'Earth Observation Satellite Metadata + COG Lakehouse',
    ],
    prompt:
      'Architect a Google Cloud pipeline processing **5 PB/month** of satellite/aerial imagery frames (GeoTIFF / Cloud-Optimized GeoTIFFs) supporting low-latency regional map tile serving, S2/H3 spatial polygon search in BigQuery GIS, and ML change-detection inference.',
    difficulty: 'Hard',
    company: 'Google',
    companyTier: 'FAANG / Hyperscaler',
    tags: ['5 PB/Month', 'Geospatial', 'S2/H3', 'COG', 'BigQuery GIS'],
    concept: 'Petabyte Geospatial Pipeline Design',
    workspaceType: 'architecture',
    architectureSpec: {
      scenario:
        'A fleet of earth-observation satellites downlinks 5 PB/month of raw swath imagery. Analysts query bounding-box cloud-cover metadata in SQL, while ML models run change detection on overlapping footprints.',
      task:
        'Separate heavy raster binary pixels in Cloud Optimized GeoTIFF (COG) on GCS from lightweight spatial/S2/H3 footprints in BigQuery GIS + Dataproc/Dataflow workers.',
      scaleConstraints: [
        '5 PB/month ingress (~190 TB/day); never copy raw raster bytes into BigQuery!',
        'Sub-second bounding-box catalog queries across 500M+ tile footprints.',
        'Corrupt tiles must auto-quarantine and trigger freshness SLO alerts.',
      ],
      approachGuide: [
        '1. Land raw pixels in GCS Multi-Region (dual-tier Coldline/Archive lifecycle after 90d), converting frames to tiled Cloud-Optimized GeoTIFFs (COG) with internal HTTP range overviews.',
        '2. Emit Pub/Sub GCS ObjectFinalize events to Dataflow/Cloud Run workers extracting STAC JSON metadata, cloud % mask, and S2/H3 cell IDs.',
        '3. Store tiny STAC metadata + BigQuery GEOGRAPHY polygons partitioned by capture_date and clustered by s2_cell_level_8.',
        '4. Trigger Vertex AI Batch / Dataproc GPU inference only on S2 tiles passing cloud_cover < 15% and AOI intersection.',
      ],
      hints: [
        'Always decouple petabyte raster blobs (GCS COG) from searchable vector/tile metadata (BigQuery GIS).',
        'Pre-compute parent S2/H3 cell integers so SQL joins hit integer equijoins before exact ST_INTERSECTS.',
      ],
      recommendedComponents: [
        'Cloud Storage (COG Pixels + Lifecycle)',
        'Pub/Sub GCS Notifications',
        'Cloud Dataflow (Tiling + STAC Extraction)',
        'BigQuery GIS (S2/H3 Clustered Catalog)',
        'Vertex AI Batch Prediction / GPU Workers',
      ],
    },
    followUps: [
      {
        question: 'Why convert raw GeoTIFFs into Cloud-Optimized GeoTIFFs (COG) during ingestion?',
        staffAnswer:
          'Standard GeoTIFFs force ML workers or map renderers to download an entire 2 GB image just to read one 512x512 pixel crop. COGs organize internal tiles and pyramids so GCS HTTP Range requests fetch only the exact kilobytes needed.',
        tradeOffs:
          'Adds ~15% initial tiling CPU cost at ingestion while slashing downstream egress & GPU IO by 10x–50x.',
      },
    ],
  },
];

const DE_CUSTOM_BEHAVIORAL: Question[] = [
  {
    id: 'cw-de-beh-001',
    number: 1,
    trackId: 'behavioral',
    title: 'Leading a Blameless Postmortem After a Production Data Outage & Preventing Recurrence',
    alternateTitles: [
      'Googleyness: Incident Ownership & Blameless Postmortem',
      'Root Cause Analysis & Systemic Reliability Guardrails',
    ],
    prompt:
      'Tell me about a time a production pipeline you built or owned failed silently or broke downstream business reports. How did you triage the outage, communicate transparently with stakeholders, lead a blameless postmortem, and build guardrails so that exact failure class could never recur?',
    difficulty: 'Medium',
    company: 'Google',
    companyTier: 'FAANG / Hyperscaler',
    tags: ['Googleyness', 'Postmortem', 'Ownership', 'Data Quality'],
    concept: 'Blameless Postmortem & Engineering Ownership',
    workspaceType: 'conceptual',
    conceptualSpec: {
      scenario:
        'Google interviewers evaluate how you respond under operational pressure: speed of mitigation, honest transparency without finger-pointing, and durable systemic engineering fixes rather than manual checklists.',
      keyTopics: [
        'Immediate impact containment (halting downstream publishes / rolling back bad partition)',
        'Proactive stakeholder communication with concrete ETA and affected date scope',
        'Blameless 5-Whys focusing on missing automated contracts/guardrails rather than human blame',
        'Closing P0 action items (circuit-breaker dbt/SQL assertions, quarantine DLQ, SLA burn-rate alerts)',
      ],
      rubricChecklist: [
        'State clearly what "I" owned vs what the team did.',
        'Include concrete numbers: rows/TB affected, detection lag, MTTR recovery time, and post-fix incident reduction.',
        'Highlight one systemic process/code change you institutionalized afterward.',
      ],
      followUpProbes: [
        'If your teammate pushed the buggy schema change, how did you make sure they stayed psychologically safe during review?',
        'How did you ensure the corrective action items did not rot in a backlog?',
      ],
      sampleOutline:
        '• Situation: Silent upstream schema rename/retry burst inflated daily metrics by X% / delayed 6 AM executive SLA.\n• Action (First Person): Froze Gold table publish immediately, alerted finance VP within 15 min with exact affected partitions, wrote idempotent backfill script, and ran blameless postmortem.\n• Result & Systemic Guardrail: Restored verified numbers in <90 min; added CI schema-contract tests + automated freshness/row-count circuit breakers reducing P1 data incidents to 0 over the next 2 quarters.',
    },
    followUps: [
      {
        question: 'What distinguishes a great Googley postmortem from an average engineering apology?',
        staffAnswer:
          'Zero blame ("Why did our tooling allow an unvalidated change to reach Gold?"), clear timeline of detection vs mitigation, and prioritized P0/P1 preventive engineering controls with owners and due dates.',
        tradeOffs:
          'Avoid "be more careful next time" action items — Googleyness demands automated gates.',
      },
    ],
  },
];

// ---------------------------------------------------------------------------
// 2. REAL CANDIDATE-REPORTED GOOGLE CLOUD ENGINEER (DATA & AI) QUESTIONS
// ---------------------------------------------------------------------------

const CE_CUSTOM_SQL: Question[] = [
  {
    id: 'cw-ce-sql-001',
    number: 1,
    trackId: 'sql',
    title: 'BigQuery Legacy vs Standard SQL Migration & `AI.GENERATE` / `ML.PREDICT` In-Warehouse Scoring',
    alternateTitles: [
      'Migrating BigQuery Legacy SQL Correlated Subqueries + In-Database AI Scoring',
      'BigQuery ML.PREDICT & AI.GENERATE Cost-Safe SQL Patterns',
    ],
    prompt:
      'A retail enterprise customer is migrating legacy BigQuery dialect queries (`[project:dataset.table]`, comma-union semantics) to **GoogleSQL (Standard SQL)** while embedding **BigQuery AI (`AI.GENERATE` / `ML.PREDICT`)** to classify unresolved support tickets. Write a Standard SQL aggregation summarizing un-scored vs scored priority tickets per region while filtering partitions safely so LLM inference only runs on filtered deltas.',
    difficulty: 'Medium',
    company: 'Google',
    companyTier: 'FAANG / Hyperscaler',
    tags: ['BigQuery Standard SQL', 'Legacy SQL Migration', 'AI.GENERATE', 'ML.PREDICT'],
    concept: 'BigQuery SQL Migration & AI.GENERATE',
    workspaceType: 'ide',
    language: 'sql',
    customDataset: {
      id: 'cw_ce_bq_ai_tickets',
      name: 'CustomerSupportTickets',
      tablePreviewNames: ['support_tickets'],
      ddl: `CREATE TABLE support_tickets (
  ticket_id INTEGER PRIMARY KEY,
  region TEXT,
  created_date DATE,
  status TEXT,
  ai_sentiment TEXT
);`,
      seedSql: `INSERT INTO support_tickets VALUES
  (1, 'NA', '2026-03-10', 'OPEN', 'URGENT'),
  (2, 'NA', '2026-03-10', 'OPEN', NULL),
  (3, 'NA', '2026-03-11', 'CLOSED', 'NEUTRAL'),
  (4, 'EMEA', '2026-03-10', 'OPEN', NULL),
  (5, 'EMEA', '2026-03-11', 'OPEN', 'NEGATIVE');`,
    },
    starterCode: `-- Pre-filter OPEN & ai_sentiment IS NULL BEFORE invoking AI.GENERATE() in BigQuery
SELECT
  region,
  COUNT(*) AS total_tickets,
  SUM(CASE WHEN ai_sentiment IS NULL AND status = 'OPEN' THEN 1 ELSE 0 END) AS pending_ai_scoring
FROM support_tickets
GROUP BY region;`,
    solutionCode: `SELECT
  region,
  COUNT(*) AS total_tickets,
  SUM(CASE WHEN status = 'OPEN' AND ai_sentiment IS NULL THEN 1 ELSE 0 END) AS pending_ai_scoring,
  SUM(CASE WHEN ai_sentiment IN ('URGENT', 'NEGATIVE') THEN 1 ELSE 0 END) AS escalated_count
FROM support_tickets
WHERE created_date >= '2026-03-01'
GROUP BY region
ORDER BY pending_ai_scoring DESC, region;`,
    constraints: [
      'Always filter `ai_sentiment IS NULL` and `status = "OPEN"` BEFORE calling `AI.GENERATE` / `ML.PREDICT` so you never re-pay inference tokens on already-scored historical partitions.',
      'Standard SQL replaces Legacy bracket tables `[proj:ds.tbl]` with backticks `` `proj.ds.tbl` `` and requires explicit `UNNEST()` for repeated arrays.',
    ],
    examples: [
      {
        title: 'Example 1',
        outputTable: {
          tableName: 'RegionTicketTriage',
          columns: ['region', 'total_tickets', 'pending_ai_scoring', 'escalated_count'],
          rows: [
            ['EMEA', 2, 1, 1],
            ['NA', 3, 1, 1],
          ],
        },
        explanation:
          'Only 1 NA and 1 EMEA OPEN ticket need incremental AI.GENERATE classification.',
      },
    ],
    testCases: [
      {
        name: 'Filters Partition & Counts Pending AI Scoring',
        description: 'Returns EMEA and NA ordered cleanly.',
        expectedColumns: ['region', 'total_tickets', 'pending_ai_scoring', 'escalated_count'],
        expectedRowCount: 2,
        checkSqlContains: ['group by region', 'ai_sentiment'],
      },
    ],
    followUps: [
      {
        question: 'In BigQuery, what are the 3 biggest breaking traps when converting Legacy SQL to Standard SQL?',
        staffAnswer:
          '1) Comma `,` in Legacy SQL means UNION ALL, whereas in Standard SQL it means CROSS JOIN! 2) Repeated fields automatically flatten in Legacy SQL, whereas Standard SQL requires explicit `CROSS JOIN UNNEST()`. 3) Groupings/aliases follow strict ANSI scoping.',
        tradeOffs:
          'Always use Google Cloud’s Interactive SQL Translator and Data Validation Tool (DVT) to catch silent semantic differences.',
      },
    ],
  },
];

const CE_CUSTOM_MODELING: Question[] = [
  {
    id: 'cw-ce-mod-001',
    number: 1,
    trackId: 'modeling',
    title: 'Vertex AI Feature Store Entity-Time Dimensional Model & Offline/Online Parity',
    alternateTitles: [
      'ML Feature Store Point-in-Time Entity Schema',
      'BigQuery Offline + Bigtable Online Feature Parity Model',
    ],
    prompt:
      'Design a data model backing **Vertex AI Feature Store** for real-time churn and fraud scoring—supporting point-in-time historical training joins (`AS OF` timestamps with zero label leakage) synced deterministically to a low-latency Bigtable online serving layer.',
    difficulty: 'Hard',
    company: 'Google',
    companyTier: 'FAANG / Hyperscaler',
    tags: ['Vertex AI Feature Store', 'Point-in-Time', 'Offline/Online Parity', 'BigQuery'],
    concept: 'Feature Store Entity-Time Schema',
    workspaceType: 'modeling',
    modelingSpec: {
      problem: 'Point-in-Time ML Feature Views & Training/Serving Parity Schema',
      businessContext:
        'Data scientists see 0.94 AUC in BigQuery training but production drops to 0.71 AUC because offline SQL joins accidentally leak future 30-day spend into the label timestamp.',
      requirements: [
        'Guarantee strict `feature_timestamp <= label_event_timestamp` during training dataset generation.',
        'Serve latest feature snapshot per `entity_id` under <15ms p99 online via Vertex Feature Online Store (Bigtable/Optimized).',
        'Version feature definitions and sync watermarks across online/offline stores.',
      ],
      constraints: [
        'BigQuery source FeatureGroup views must expose explicit `entity_id` and `feature_timestamp` columns.',
      ],
      approachGuide: [
        '1. Create normalized BigQuery FeatureGroups (`fg_user_tx_7d`, `fg_device_risk`) partitioned by DATE(feature_timestamp) and clustered by entity_id.',
        '2. Join training labels (`fact_fraud_labels`) against FeatureGroups using point-in-time `AS OF` window lookup (`ROW_NUMBER() OVER (PARTITION BY label_id ORDER BY feature_ts DESC)`).',
        '3. Sync latest rows into Vertex Feature Online Store (`FeatureView`) with checksum parity alerts.',
      ],
      starterTables: [
        {
          id: 'vfs-labels',
          name: 'fact_training_labels',
          tableType: 'FACT',
          grain: '1 row per supervised training event (tx_id + label_ts)',
          x: 24,
          y: 30,
          columns: [
            { id: 'vfl-1', name: 'label_event_id', dataType: 'STRING', keyType: 'PK' },
            { id: 'vfl-2', name: 'user_entity_id', dataType: 'STRING', keyType: 'FK' },
            { id: 'vfl-3', name: 'label_ts', dataType: 'TIMESTAMP', keyType: '' },
            { id: 'vfl-4', name: 'is_fraud_label', dataType: 'INT', keyType: '' },
          ],
        },
        {
          id: 'vfs-fg',
          name: 'fg_user_velocity_features',
          tableType: 'DIM',
          grain: '1 row per (user_entity_id, feature_timestamp) snapshot',
          x: 340,
          y: 30,
          columns: [
            { id: 'vfg-1', name: 'user_entity_id', dataType: 'STRING', keyType: 'PK' },
            { id: 'vfg-2', name: 'feature_ts', dataType: 'TIMESTAMP', keyType: 'PK' },
            { id: 'vfg-3', name: 'tx_count_1h', dataType: 'INT', keyType: '' },
            { id: 'vfg-4', name: 'avg_spend_7d', dataType: 'DECIMAL(12,2)', keyType: '' },
            { id: 'vfg-5', name: 'feature_version', dataType: 'STRING', keyType: '' },
          ],
        },
      ],
    },
    followUps: [
      {
        question: 'How does Vertex AI Feature Store prevent online-offline drift when both BigQuery batch and Dataflow streaming write features?',
        staffAnswer:
          'Define features declaratively once (in SQL/Beam or FeatureGroup) rather than duplicating Python serving logic vs SQL training logic, and schedule automated parity verification sampling online Bigtable values back against BigQuery snapshots.',
        tradeOffs:
          'Optimized online stores increase storage cost for sub-10ms reads compared to batch-only BigQuery tables.',
      },
    ],
  },
  {
    id: 'cw-ce-mod-002',
    number: 2,
    trackId: 'modeling',
    title: 'Multi-Cloud BigLake Apache Iceberg Medallion Lakehouse Schema',
    alternateTitles: [
      'Open Table Format Iceberg + BigLake Medallion Warehouse',
      'Cross-Cloud Databricks/Spark & BigQuery Shared Schema',
    ],
    prompt:
      'A financial services customer runs Spark/Databricks on AWS/Azure while adopting Google BigQuery for analytics and Vertex AI. Model a unified **Bronze → Silver → Gold BigLake Apache Iceberg** lakehouse schema allowing both Spark and BigQuery to read governed tables without double-storing petabytes.',
    difficulty: 'Medium',
    company: 'Google',
    companyTier: 'FAANG / Hyperscaler',
    tags: ['BigLake', 'Apache Iceberg', 'Medallion', 'Multi-Cloud'],
    concept: 'BigLake & Iceberg Medallion Design',
    workspaceType: 'modeling',
    modelingSpec: {
      problem: 'Zero-Copy Multi-Engine BigLake Iceberg Schema',
      businessContext:
        'Copying 400 TB between S3/Delta and BigQuery daily wastes egress and causes stale reports. The customer needs single-copy ACID Parquet governance across Spark and BigQuery.',
      requirements: [
        'Immutable Bronze raw events + schema evolution without rewriting historical files.',
        'Deduplicated, PII-masked Silver entity tables queryable by both BigQuery SQL and Spark.',
        'Star-schema Gold marts cached in BigQuery Materialized Views / BI Engine.',
      ],
      constraints: [
        'All GCS Iceberg writes must register unified Iceberg metadata catalogs (BigLake Metastore) so snapshot isolation holds across engines.',
      ],
      approachGuide: [
        '1. Bronze: Append-only GCS Iceberg/Parquet partitioned by ingestion_date with payload JSON & source_offset.',
        '2. Silver: BigLake Managed Iceberg tables enforcing column policy tags (Cloud DLP / Dataplex) and deterministic MERGE dedup.',
        '3. Gold: Conformed BigQuery Star/OBT marts + BigLake BI Engine caching.',
      ],
      starterTables: [
        {
          id: 'bl-bronze',
          name: 'bronze_raw_events_iceberg',
          tableType: 'STAGING',
          grain: '1 row per raw ingested envelope',
          x: 24,
          y: 30,
          columns: [
            { id: 'blb-1', name: 'event_id', dataType: 'STRING', keyType: 'PK' },
            { id: 'blb-2', name: 'ingestion_date', dataType: 'DATE', keyType: '' },
            { id: 'blb-3', name: 'raw_payload_json', dataType: 'JSON', keyType: '' },
            { id: 'blb-4', name: 'source_topic', dataType: 'STRING', keyType: '' },
          ],
        },
        {
          id: 'bl-silver',
          name: 'silver_customer_activity_biglake',
          tableType: 'FACT',
          grain: '1 row per deduplicated valid customer action',
          x: 350,
          y: 30,
          columns: [
            { id: 'bls-1', name: 'event_id', dataType: 'STRING', keyType: 'PK' },
            { id: 'bls-2', name: 'customer_id', dataType: 'STRING', keyType: 'FK' },
            { id: 'bls-3', name: 'event_ts', dataType: 'TIMESTAMP', keyType: '' },
            { id: 'bls-4', name: 'masked_email_hash', dataType: 'STRING', keyType: '' },
          ],
        },
      ],
    },
    followUps: [
      {
        question: 'Why does Apache Iceberg Hidden Partitioning prevent common analyst scan explosions compared to legacy Hive partitioning?',
        staffAnswer:
          'Legacy Hive requires analysts to manually filter on a separate `dt_str` string folder column alongside `event_ts` or face a full bucket scan. Iceberg hidden transforms (`days(event_ts)`) prune automatically whenever any query filters `event_ts`.',
        tradeOffs:
          'Iceberg metadata compaction (`expire_snapshots`, `rewrite_manifests`) must still run routinely to avoid tiny-file metadata bloat.',
      },
    ],
  },
];

const CE_CUSTOM_RRK: Question[] = [
  {
    id: 'cw-ce-rrk-adk-agents',
    number: 1,
    trackId: 'genai',
    title: 'Google ADK, Agent Engine, Memory Bank, A2A vs MCP & Model Armor Architecture',
    alternateTitles: [
      'Enterprise Google Cloud AI Agent Stack (ADK, Agent Engine, A2A, MCP, Model Armor)',
      'Agentic Orchestration & Guardrails on Vertex AI',
    ],
    prompt:
      'A Fortune 500 client asks how to build production multi-agent workflows on Google Cloud without glue-code fragility. Explain how **Google ADK (Agent Development Kit)**, **Vertex AI Agent Engine**, **Memory Bank**, **MCP (Model Context Protocol)** vs **A2A (Agent-to-Agent)**, and **Model Armor** fit together.',
    difficulty: 'Hard',
    company: 'Google',
    companyTier: 'FAANG / Hyperscaler',
    tags: ['ADK', 'Agent Engine', 'Memory Bank', 'A2A', 'MCP', 'Model Armor'],
    concept: 'Google ADK, Agent Engine, A2A & Model Armor',
    workspaceType: 'conceptual',
    conceptualSpec: {
      scenario:
        'Enterprise customers confuse tool protocols (MCP) with cross-agent coordination (A2A) and need managed runtime, long-term user memory, and prompt-injection security.',
      keyTopics: [
        'ADK: Open-source code-first Python/Java framework to build, test, and compose sequential/parallel/loop LLM agents',
        'Vertex AI Agent Engine: Managed serverless runtime hosting ADK/LangGraph agents with session state, scaling & tracing',
        'Memory Bank: Extracts and recalls personalized long-term cross-session user preferences/facts automatically',
        'MCP (Agent -> Tools/Data, vertical) vs A2A (Agent <-> Agent peer collaboration via Agent Cards, horizontal)',
        'Model Armor: Inline screening firewall blocking prompt injections, jailbreaks, PII leaks, and unsafe URLs',
      ],
      rubricChecklist: [
        'Clearly differentiate MCP (connecting one agent to external tools/DBs) from A2A (independent agents negotiating tasks).',
        'Explain Model Armor sitting at request & response boundaries for enterprise compliance.',
        'Describe how Memory Bank upgrades ephemeral Session state into durable personalized context.',
      ],
      followUpProbes: [
        'When should a customer stay with single-agent tool calling (MCP) vs adopting multi-agent A2A?',
      ],
      sampleOutline:
        '• Build with ADK -> Host on Vertex AI Agent Engine -> Persist cross-session context in Memory Bank.\n• MCP handles standardized Tool/Resource discovery (BigQuery, Jira, Slack); A2A enables autonomous cross-vendor agents to delegate tasks via Agent Cards.\n• Wrap inputs & outputs with Model Armor to sanitize prompt injections and redact PII before logging or responding.',
    },
    followUps: [
      {
        question: 'Why not just make every workflow a 6-agent A2A swarm right away?',
        staffAnswer:
          'Multi-agent handoffs add tail latency, token cost, and non-deterministic failure modes. Start with a single deterministic ADK workflow + typed MCP tools, adding A2A only across distinct organizational security or lifecycle boundaries.',
        tradeOffs:
          'A2A excels when separate teams/vendors own independent black-box agents that shouldn’t expose internal prompts/tools.',
      },
    ],
  },
  {
    id: 'cw-ce-rrk-model-garden',
    number: 2,
    trackId: 'genai',
    title: 'Vertex AI Model Garden: Gemini vs Open-Weights, Grounding vs Fine-Tuning & AlloyDB AI `pgvector`',
    alternateTitles: [
      'Model Garden Selection, Grounding vs LoRA Fine-Tuning & AlloyDB AI',
      'Enterprise GenAI Pattern Selection on Google Cloud',
    ],
    prompt:
      'When advising an enterprise customer on **Vertex AI Model Garden**, when should they pick **Gemini**, open-weights (**Gemma / Llama / Mistral**), **RAG Grounding** vs **Supervised Fine-Tuning (SFT/LoRA)**, and **AlloyDB AI (`pgvector`/ScaNN)** vs **Vertex AI Vector Search**?',
    difficulty: 'Medium',
    company: 'Google',
    companyTier: 'FAANG / Hyperscaler',
    tags: ['Model Garden', 'AlloyDB AI', 'pgvector', 'RAG Grounding', 'Fine-Tuning'],
    concept: 'Model Garden, Grounding & AlloyDB AI',
    workspaceType: 'conceptual',
    conceptualSpec: {
      scenario:
        'Customers frequently ask to fine-tune an open LLM on 50,000 private PDFs when RAG grounding solves freshness and citation accuracy far faster and cheaper.',
      keyTopics: [
        'Grounding / RAG (knowledge updates, strict ACL security, verbatim citations) vs Fine-Tuning (style, domain tone, JSON output formatting, specialized classification)',
        'Model Garden: Managed Gemini APIs vs self-hosted vLLM open-weights (Gemma/Llama) for data residency or cost predictability',
        'AlloyDB AI (PostgreSQL ACID transactions + ScaNN/pgvector SQL filters in one DB) vs Vector Search (billion-scale ultra-low-latency ANN index)',
      ],
      rubricChecklist: [
        'State clearly: Fine-tuning teaches *how* to speak/format; RAG teaches *what* facts are true right now.',
        'Recommend AlloyDB AI when relational joins, transactional writes, and <50M vectors coexist.',
        'Recommend Vertex AI Vector Search when corpus exceeds tens/hundreds of millions of embeddings at high QPS.',
      ],
      followUpProbes: [
        'How does AlloyDB ScaNN index improve over standard HNSW `pgvector` under memory pressure?',
      ],
      sampleOutline:
        '1. Try Prompting + Vertex Grounding (RAG) FIRST for dynamic knowledge & citations; layer LoRA Fine-Tuning ONLY for specialized style/latency distillation.\n2. Choose Managed Gemini for multimodal 1M–2M context & zero GPU ops; pick Model Garden open-weights when strict self-hosted GPU VPC isolation is mandated.\n3. Use AlloyDB AI (`pgvector`/ScaNN) for hybrid relational + vector transactional apps, or Vector Search for billion-scale read-heavy retrieval.',
    },
    followUps: [
      {
        question: 'Can you bypass chunking completely by stuffing every PDF into Gemini’s 2M token context window?',
        staffAnswer:
          'Long-context works great for 1–50 documents in an ad-hoc analyst session, but RAG indexing + ACL filtering remains essential across millions of enterprise files to stay fast, cheap, and security-scoped.',
        tradeOffs:
          'Context caching cuts repeat prompt costs by up to 75% when querying the same fixed knowledge pack.',
      },
    ],
  },
  {
    id: 'cw-ce-rrk-shap-explain',
    number: 3,
    trackId: 'mlfeatures',
    title: 'Real-Time Model Explainability (SHAP / Vertex Explainable AI) & Drift Monitoring',
    alternateTitles: [
      'SHAP Feature Attributions in Production Fraud/Credit APIs',
      'Feature Drift, Training-Serving Skew & Explainable AI',
    ],
    prompt:
      'A regulated bank deploying credit-risk models on **Vertex AI Endpoints** must return human-readable **SHAP reason codes** in real time (<80ms) alongside every prediction, while continuously monitoring **feature drift (PSI/KL)** and **training-serving skew**.',
    difficulty: 'Medium',
    company: 'Google',
    companyTier: 'FAANG / Hyperscaler',
    tags: ['SHAP', 'Explainable AI', 'Vertex AI', 'Feature Drift', 'Skew'],
    concept: 'SHAP Explainability & Model Monitoring',
    workspaceType: 'conceptual',
    conceptualSpec: {
      scenario:
        'Adverse-action regulations require exact per-prediction feature attributions, while naive KernelSHAP adds 400ms+ latency per API request.',
      keyTopics: [
        'Exact TreeSHAP (fast polynomial time for XGBoost/LightGBM) vs Sampled Shapley / Integrated Gradients (Deep Neural Nets)',
        'Vertex AI Model Monitoring: Skew detection (logged serving payload vs BigQuery training baseline) vs Drift detection (this week vs last week)',
        'Separating synchronous score path from async attribution logging when Shapley budget exceeds SLA',
      ],
      rubricChecklist: [
        'Explain difference between Training-Serving Skew (bug/pipeline mismatch) and Concept/Feature Drift (real-world population shift).',
        'Highlight TreeSHAP vs Sampling SHAP latency trade-offs.',
        'Describe automated Vertex AI Model Monitoring alerts triggering retraining pipelines.',
      ],
      followUpProbes: [
        'What happens if two highly correlated features split SHAP attribution credit unevenly?',
      ],
      sampleOutline:
        '1. Low-Latency Explainability: Use TreeSHAP for boosted trees (<10ms) or Vertex Explainable AI sampled Shapley with tuned path count.\n2. Skew vs Drift: Log live serving payloads to BigQuery; Vertex Model Monitoring alerts on L-infinity / Jensen-Shannon divergence thresholds.\n3. Actionable Audits: Map feature codes to business reason strings and quarantine corrupted upstream feature pipelines automatically.',
    },
    followUps: [
      {
        question: 'If model accuracy drops silently even though input feature distributions look unchanged, what happened?',
        staffAnswer:
          'Concept drift (the relationship P(y|X) changed — e.g., fraudsters adapted behavior or interest rates shifted while input ages/incomes stayed constant). You must join delayed ground-truth labels back to predictions.',
        tradeOffs:
          'Ground-truth labels for fraud or credit default can lag 30–90 days, making early proxy metrics critical.',
      },
    ],
  },
  {
    id: 'cw-ce-rrk-two-tower',
    number: 4,
    trackId: 'mlfeatures',
    title: 'Two-Tower Candidate Retrieval vs Cross-Encoder Reranking & Offline/Online Evaluation',
    alternateTitles: [
      'Large-Scale Recommendations: Two-Tower + Ranking Pipeline',
      'Precision, Recall, MRR@K & NDCG@10 Trade-Offs',
    ],
    prompt:
      'Explain how Google-scale recommendation and semantic search systems combine a **Two-Tower Neural Retriever** (Vector Search ANN) with a **Cross-Encoder / Deep Ranker**, and how to evaluate stages cleanly with **Recall@K, MRR@K, and NDCG@10**.',
    difficulty: 'Medium',
    company: 'Google',
    companyTier: 'FAANG / Hyperscaler',
    tags: ['Two-Tower', 'Reranking', 'NDCG@10', 'MRR@K', 'Vector Search'],
    concept: 'Two-Tower Retrieval & Ranking Evaluation',
    workspaceType: 'conceptual',
    conceptualSpec: {
      scenario:
        'You have 50 million catalog items and a 40ms total serving SLA. Scoring a heavy cross-attention model over all 50M items is impossible.',
      keyTopics: [
        'Stage 1 (Candidate Retrieval): Decoupled User Tower & Item Tower embeddings -> fast dot-product ScaNN/Vector Search fetching Top 500 in ~5ms (optimized for Recall@500)',
        'Stage 2 (Reranking): Heavy Cross-Encoder / Deep & Cross Network seeing full user-item cross-features over Top 500 (optimized for NDCG@10 / CTR / Conversion)',
        'Metrics: Recall@K (retrieval coverage), MRR@K (position of first right answer), NDCG@10 (graded relevance discount by rank)',
      ],
      rubricChecklist: [
        'Explain why Item embeddings can be precomputed offline in Two-Tower architectures.',
        'Explain why Cross-Encoders cannot precompute item vectors independently.',
        'Tie offline metrics (Recall@500, NDCG@10) to online A/B guardrails (latency, diversity).',
      ],
      followUpProbes: [
        'How do you mitigate cold-start items that have zero click history in Stage 1?',
      ],
      sampleOutline:
        '• Stage 1 (Two-Tower + Vertex Vector Search): Independent user/item towers -> precompute 50M item vectors offline -> sub-10ms ANN retrieval maximizing Recall@K.\n• Stage 2 (Ranker): Cross-features + business rules (in-stock, margin, diversity) maximizing NDCG@10.\n• Cold-Start: Include multimodal text/image metadata features inside the Item Tower so new items still embed meaningfully on day 0.',
    },
    followUps: [
      {
        question: 'Why does offline NDCG@10 improvement sometimes fail to lift online revenue in an A/B test?',
        staffAnswer:
          'Position bias in historical click logs, filter bubbles that reduce exploration diversity, or tail-latency regressions causing users to bounce before ranked results render.',
        tradeOffs:
          'Pair offline NDCG with counterfactual inverse propensity scoring (IPS) and strict p99 latency budgets.',
      },
    ],
  },
];

const CE_CUSTOM_SYSDESIGN: Question[] = [
  {
    id: 'cw-ce-sys-001',
    number: 1,
    trackId: 'sysdesign',
    title: 'Strangler-Fig Teradata / Hadoop Warehouse Modernization With DVT Shadow-Run Parity',
    alternateTitles: [
      'Zero-Downtime Enterprise EDW-to-BigQuery Cutover',
      'Google Cloud DVT Reconciliation & Parallel Shadow Validation',
    ],
    prompt:
      'Design a consulting customer architecture migrating a mission-critical **Teradata / On-Premises Hadoop** financial warehouse (400 TB, 1,200 ETL scripts) to **Google BigQuery + Cloud Dataflow/Composer** using a Strangler-Fig migration pattern, automated **Data Validation Tool (DVT)** reconciliation, and <15-minute rollback gates.',
    difficulty: 'Hard',
    company: 'Google',
    companyTier: 'FAANG / Hyperscaler',
    tags: ['Strangler-Fig', 'DVT Parity', 'Teradata Migration', 'BigQuery', 'FinOps'],
    concept: 'Zero-Downtime EDW Modernization',
    workspaceType: 'architecture',
    architectureSpec: {
      scenario:
        'A global bank cannot take a weekend-long outage ("big-bang cutover"). CFO dashboards must show 100.00% numerical parity across historical and daily runs before Teradata licenses are decommissioned.',
      task:
        'Design assessment discovery, BigQuery Batch SQL Translator, dual-ingest Strangler-Fig routing, Google DVT automated schema/row/aggregate validation, and FinOps slot governance.',
      scaleConstraints: [
        '400 TB historical history + 4 TB daily incremental CDC.',
        'Zero disruption to regulatory 6 AM EST reporting SLA.',
        'Must provide 15-minute DNS/view switch rollback during initial 30-day hypercare.',
      ],
      approachGuide: [
        '1. Discovery & Wave Planning: Run BigQuery Migration Assessment over query logs to prioritize decoupled downstream marts first (Strangler-Fig).',
        '2. History & CDC: Bulk extract cold partitions via Storage Transfer Service -> GCS -> BigQuery; mirror live CDC into both Teradata & GCP during shadow phase.',
        '3. Automated Parity: Run Google Cloud Data Validation Tool (DVT) nightly comparing row counts, column sums, NULL counts, and MIN/MAX hashes.',
        '4. Cutover & FinOps: Point Looker/Tableau connections to BigQuery views behind Reservations + Autoscale Slots; monitor 14 days cleanly before retiring Teradata.',
      ],
      hints: [
        'Call out Legacy Stored Procedures (BTEQ / SPL) converted via BigQuery SQL Translator + Cloud Composer DAGs.',
        'Include an explicit 15-min rollback switch (re-point semantic/BI alias back to legacy if DVT drifts).',
      ],
      recommendedComponents: [
        'BigQuery Migration Assessment & SQL Translator',
        'Storage Transfer Service + GCS Landing',
        'Cloud Composer (DAG Orchestration)',
        'Google Data Validation Tool (DVT)',
        'BigQuery (Reservations + Autoscale Slots)',
      ],
    },
    followUps: [
      {
        question: 'What is the #1 reason Teradata-to-BigQuery migrations fail DVT numeric checks on day 1?',
        staffAnswer:
          'Floating-point rounding & DECIMAL scale differences (Teradata defaults integer division vs BigQuery NUMERIC/FLOAT64), plus case-sensitivity differences (`=`) and NULL collation ordering.',
        tradeOffs:
          'Enforce explicit `NUMERIC`/`BIGNUMERIC` casts on financial money columns and verify `IEEE_DIVIDE` or `SAFE_DIVIDE` early in Wave 1.',
      },
    ],
  },
];

// ---------------------------------------------------------------------------
// 3. EXACT MATCHING REAL ITEMS FROM ALL_QUESTIONS (ZERO FABRICATED PADDING)
// ---------------------------------------------------------------------------

function refQuestion(id: string): Question {
  const found = QUESTION_BY_ID.get(id);
  if (!found) {
    throw new Error(`[companyWiseRealQuestions] Missing referenced Question id: ${id}`);
  }
  return found;
}

export function buildCompanyWiseRoleItems(
  roleId: 'data-engineer' | 'cloud-engineer-data-ai'
): CompanyWiseItemMapping[] {
  if (roleId === 'data-engineer') {
    const customMap = new Map<string, Question>();
    for (const q of [
      ...DE_CUSTOM_SQL,
      ...DE_CUSTOM_MODELING,
      ...DE_CUSTOM_CODING,
      ...DE_CUSTOM_RRK,
      ...DE_CUSTOM_SYSDESIGN,
      ...DE_CUSTOM_BEHAVIORAL,
    ]) {
      customMap.set(q.id, q);
    }
    const resolve = (id: string) => customMap.get(id) || refQuestion(id);

    const specs: Array<{
      id: string;
      roundId: string;
      sectionId: CompanyWiseItemMapping['sectionId'];
      roleRelatedSubjectId?: string;
    }> = [
      // ROUND 2: SQL (12 real Google DE candidate-reported questions)
      { id: 'cw-de-sql-001', roundId: 'de-r2', sectionId: 'sql' },
      { id: 'cw-de-sql-002', roundId: 'de-r2', sectionId: 'sql' },
      { id: 'cw-de-sql-003', roundId: 'de-r2', sectionId: 'sql' },
      { id: 'cw-de-sql-004', roundId: 'de-r2', sectionId: 'sql' },
      { id: 'cw-de-sql-005', roundId: 'de-r2', sectionId: 'sql' },
      { id: 'leetcode-sql-047', roundId: 'de-r2', sectionId: 'sql' }, // 176. Second Highest Salary
      { id: 'neetcode-sql-016', roundId: 'de-r2', sectionId: 'sql' }, // Consecutive Login Streak Islands
      { id: 'neetcode-sql-023', roundId: 'de-r2', sectionId: 'sql' }, // 7-Day Cohort Retention Matrix
      { id: 'neetcode-sql-027', roundId: 'de-r2', sectionId: 'sql' }, // YoY Quarterly Revenue Comparison
      { id: 'sql-001', roundId: 'de-r2', sectionId: 'sql' }, // Customer Tier Point-in-Time SCD2
      { id: 'sql-002', roundId: 'de-r2', sectionId: 'sql' }, // User Ad Sessionization 30-min timeout
      { id: 'sql-016', roundId: 'de-r2', sectionId: 'sql' }, // Non-Sargable DATE() filter for BigQuery partition pruning

      // ROUND 2: Data Modelling (8 real Google DE candidate-reported questions)
      { id: 'cw-de-mod-001', roundId: 'de-r2', sectionId: 'data-modelling' }, // Fast-food POS/Combo model
      { id: 'cw-de-mod-002', roundId: 'de-r2', sectionId: 'data-modelling' }, // 10 TB daily fact table
      { id: 'cw-de-mod-003', roundId: 'de-r2', sectionId: 'data-modelling' }, // Subscription MRR SCD2 & SK=-1
      { id: 'modeling-001', roundId: 'de-r2', sectionId: 'data-modelling' }, // Retail/E-commerce multi-currency Star Schema
      { id: 'modeling-003', roundId: 'de-r2', sectionId: 'data-modelling' }, // Rideshare Trip & Dispatch Star Schema
      { id: 'modeling-019', roundId: 'de-r2', sectionId: 'data-modelling' }, // Nested JSON/STRUCT Telemetry in BigQuery
      { id: 'modeling-032', roundId: 'de-r2', sectionId: 'data-modelling' }, // Retail POS Header-Line Fact Grain
      { id: 'modeling-102', roundId: 'de-r2', sectionId: 'data-modelling' }, // Looker Semantic Layer & Materialized View Star Schema

      // ROUND 3: Coding (5 real Google DE Python & PySpark questions)
      { id: 'cw-de-code-001', roundId: 'de-r3', sectionId: 'coding' }, // First non-repeating char/key in O(N)
      { id: 'python-001', roundId: 'de-r3', sectionId: 'coding' }, // Memory-safe lazy generator JSONL
      { id: 'python-003', roundId: 'de-r3', sectionId: 'coding' }, // Idempotent event dedup within bounded watermark
      { id: 'python-071', roundId: 'de-r3', sectionId: 'coding' }, // Daylight Saving Time ZoneInfo
      { id: 'pyspark-005', roundId: 'de-r3', sectionId: 'coding' }, // Spark Structured Streaming Watermark & DropDuplicates

      // ROUND 3: DSA (Real matched Google/LeetNeet overlapping DSA topics: arrays, hashing, heaps, brackets/stacks, shortest paths, trees/graphs, trapping rainwater, binary search on answer, LRU cache)
      { id: 'leetneet-005', roundId: 'de-r3', sectionId: 'dsa' }, // 347. Top K Frequent Elements
      { id: 'leetneet-008', roundId: 'de-r3', sectionId: 'dsa' }, // 128. Longest Consecutive Sequence
      { id: 'leetneet-016', roundId: 'de-r3', sectionId: 'dsa' }, // 20. Valid Parentheses
      { id: 'dsa-002', roundId: 'de-r3', sectionId: 'dsa' }, // Merge K Sorted Partition Files (Heap)
      { id: 'dsa-013', roundId: 'de-r3', sectionId: 'dsa' }, // Trapping Rain Water
      { id: 'dsa-032', roundId: 'de-r3', sectionId: 'dsa' }, // Koko Eating Bananas (Binary Search on Answer)
      { id: 'dsa-037', roundId: 'de-r3', sectionId: 'dsa' }, // LRU Cache
      { id: 'dsa-073', roundId: 'de-r3', sectionId: 'dsa' }, // Shortest Path in Weighted Cloud Region Network (Dijkstra)
      { id: 'dsa-075', roundId: 'de-r3', sectionId: 'dsa' }, // Network Delay Time
      { id: 'leetneet-040', roundId: 'de-r3', sectionId: 'dsa' }, // 207. Course Schedule (Graph / DAG)
      { id: 'leetneet-028', roundId: 'de-r3', sectionId: 'dsa' }, // 235. Lowest Common Ancestor of a BST
      { id: 'leetneet-030', roundId: 'de-r3', sectionId: 'dsa' }, // 98. Validate Binary Search Tree

      // ROUND 1 & 4: Role Related (RRK across all 4 DE sub-tabs)
      // Sub-tab 1: BigQuery & GCP Storage
      { id: 'cw-de-rrk-bq-buf', roundId: 'de-r4', sectionId: 'role-related', roleRelatedSubjectId: 'de-bigquery-storage' },
      { id: 'cw-de-rrk-storage-matrix', roundId: 'de-r1', sectionId: 'role-related', roleRelatedSubjectId: 'de-bigquery-storage' },
      { id: 'cloud-096', roundId: 'de-r4', sectionId: 'role-related', roleRelatedSubjectId: 'de-bigquery-storage' }, // BQ Storage Read API
      { id: 'cloud-079', roundId: 'de-r4', sectionId: 'role-related', roleRelatedSubjectId: 'de-bigquery-storage' }, // BQ Slots
      { id: 'concepts-001', roundId: 'de-r1', sectionId: 'role-related', roleRelatedSubjectId: 'de-bigquery-storage' }, // Parquet columnar compression
      { id: 'concepts-037', roundId: 'de-r1', sectionId: 'role-related', roleRelatedSubjectId: 'de-bigquery-storage' }, // Partition-by-ingestion vs event-time
      { id: 'concepts-034', roundId: 'de-r4', sectionId: 'role-related', roleRelatedSubjectId: 'de-bigquery-storage' }, // Deterministic UDFs & Result Caching

      // Sub-tab 2: Dataflow, Spark & Streaming
      { id: 'concepts-019', roundId: 'de-r1', sectionId: 'role-related', roleRelatedSubjectId: 'de-dataflow-spark-streaming' }, // Event vs Ingestion vs Processing time
      { id: 'concepts-053', roundId: 'de-r4', sectionId: 'role-related', roleRelatedSubjectId: 'de-dataflow-spark-streaming' }, // Tumbling/Sliding/Session Windows
      { id: 'concepts-015', roundId: 'de-r4', sectionId: 'role-related', roleRelatedSubjectId: 'de-dataflow-spark-streaming' }, // Sort-Merge vs Broadcast Hash Join
      { id: 'concepts-025', roundId: 'de-r4', sectionId: 'role-related', roleRelatedSubjectId: 'de-dataflow-spark-streaming' }, // Memory Spill & External Sort

      // Sub-tab 3: DataOps, Orchestration & Governance
      { id: 'cloud-061', roundId: 'de-r4', sectionId: 'role-related', roleRelatedSubjectId: 'de-dataops-governance' }, // Cloud Composer SLA monitoring
      { id: 'dataops-002', roundId: 'de-r4', sectionId: 'role-related', roleRelatedSubjectId: 'de-dataops-governance' }, // Airflow Dynamic Task Mapping
      { id: 'dataops-008', roundId: 'de-r4', sectionId: 'role-related', roleRelatedSubjectId: 'de-dataops-governance' }, // dbt Snapshots SCD2
      { id: 'cloud-086', roundId: 'de-r4', sectionId: 'role-related', roleRelatedSubjectId: 'de-dataops-governance' }, // BigQuery Policy Tags & Data Catalog

      // Sub-tab 4: Data Paradigms & Warehousing
      { id: 'cw-de-rrk-paradigms', roundId: 'de-r1', sectionId: 'role-related', roleRelatedSubjectId: 'de-paradigms-warehousing' },
      { id: 'sysdesign-005', roundId: 'de-r4', sectionId: 'role-related', roleRelatedSubjectId: 'de-paradigms-warehousing' }, // Lambda vs Kappa
      { id: 'concepts-083', roundId: 'de-r1', sectionId: 'role-related', roleRelatedSubjectId: 'de-paradigms-warehousing' }, // Medallion Bronze/Silver/Gold
      { id: 'concepts-055', roundId: 'de-r4', sectionId: 'role-related', roleRelatedSubjectId: 'de-paradigms-warehousing' }, // Zero-ETL replication

      // ROUND 4: System Design (6 real Google DE candidate-reported questions)
      { id: 'cloud-007', roundId: 'de-r4', sectionId: 'system-design' }, // Real-time Clickstream Pub/Sub -> Dataflow -> BQ Storage Write API
      { id: 'cw-de-sys-001', roundId: 'de-r4', sectionId: 'system-design' }, // Batch-to-Streaming Migration + Backfill + DLQ
      { id: 'cw-de-sys-002', roundId: 'de-r4', sectionId: 'system-design' }, // 5 PB/month Satellite Imagery S2/H3 + COG
      { id: 'cloud-013', roundId: 'de-r4', sectionId: 'system-design' }, // Bigtable Low-Latency Serving + BigQuery Warehouse
      { id: 'sysdesign-025', roundId: 'de-r4', sectionId: 'system-design' }, // Multi-Region Streaming Watermark Alignment & DR
      { id: 'genai-001', roundId: 'de-r4', sectionId: 'system-design' }, // Multi-Tenant Hybrid RAG on Vertex AI & BigQuery

      // ROUND 5: Googleyness (3 real Google DE candidate-reported questions)
      { id: 'behavioral-089', roundId: 'de-r5', sectionId: 'behavioral' }, // Pushing back on real-time when batch suffices
      { id: 'cw-de-beh-001', roundId: 'de-r5', sectionId: 'behavioral' }, // Blameless Postmortem & Systemic Guardrails
      { id: 'behavioral-007', roundId: 'de-r5', sectionId: 'behavioral' }, // Resolving modeling/architecture pivot cleanly
    ];

    return specs.map((s) => ({
      question: resolve(s.id),
      roundId: s.roundId,
      sectionId: s.sectionId,
      roleRelatedSubjectId: s.roleRelatedSubjectId,
    }));
  }

  // ROLE B: Cloud Engineer, Data and AI
  const customMap = new Map<string, Question>();
  for (const q of [
    ...CE_CUSTOM_SQL,
    ...CE_CUSTOM_MODELING,
    ...CE_CUSTOM_RRK,
    ...CE_CUSTOM_SYSDESIGN,
  ]) {
    customMap.set(q.id, q);
  }
  const resolve = (id: string) => customMap.get(id) || refQuestion(id);

  const ceSpecs: Array<{
    id: string;
    roundId: string;
    sectionId: CompanyWiseItemMapping['sectionId'];
    roleRelatedSubjectId?: string;
  }> = [
    // ROUND 2: Coding (3 real Google CE Coding questions)
    { id: 'python-017', roundId: 'ce-r2', sectionId: 'coding' }, // Chunk Markdown Runbooks for RAG
    { id: 'python-008', roundId: 'ce-r2', sectionId: 'coding' }, // Asyncio Concurrent Cloud Storage Downloader
    { id: 'pyspark-019', roundId: 'ce-r2', sectionId: 'coding' }, // foreachBatch Idempotent Upsert into BQ/Delta

    // ROUND 2: DSA (Matched real Google DSA items)
    { id: 'leetneet-005', roundId: 'ce-r2', sectionId: 'dsa' }, // 347. Top K Frequent Elements
    { id: 'leetneet-016', roundId: 'ce-r2', sectionId: 'dsa' }, // 20. Valid Parentheses
    { id: 'dsa-037', roundId: 'ce-r2', sectionId: 'dsa' }, // LRU Cache
    { id: 'dsa-050', roundId: 'ce-r2', sectionId: 'dsa' }, // Trie for Data Catalog Autocomplete
    { id: 'dsa-073', roundId: 'ce-r2', sectionId: 'dsa' }, // Shortest Path Dijkstra Across Cloud Regions
    { id: 'leetneet-040', roundId: 'ce-r2', sectionId: 'dsa' }, // 207. Course Schedule (DAG)

    // ROUND 3: SQL (3 real Google CE SQL questions)
    { id: 'cw-ce-sql-001', roundId: 'ce-r3', sectionId: 'sql' }, // Legacy vs Standard SQL + AI.GENERATE / ML.PREDICT
    { id: 'sql-029', roundId: 'ce-r3', sectionId: 'sql' }, // Rank Projects by Bytes-Billed Efficiency
    { id: 'sql-016', roundId: 'ce-r3', sectionId: 'sql' }, // Sargable DATE() Filter for BigQuery Partition Pruning

    // ROUND 3: Data Modelling (3 real Google CE Modeling questions)
    { id: 'cw-ce-mod-001', roundId: 'ce-r3', sectionId: 'data-modelling' }, // Vertex Feature Store Point-in-Time Parity Schema
    { id: 'cw-ce-mod-002', roundId: 'ce-r3', sectionId: 'data-modelling' }, // BigLake Iceberg Medallion Schema
    { id: 'modeling-102', roundId: 'ce-r3', sectionId: 'data-modelling' }, // Looker Semantic Layer & Materialized View Star Schema

    // ROUND 3: Role Related (RRK across all 4 CE sub-tabs)
    // Sub-tab 1: Vertex AI & ML Lifecycle
    { id: 'mlfeatures-091', roundId: 'ce-r3', sectionId: 'role-related', roleRelatedSubjectId: 'ce-vertex-ml-lifecycle' }, // Batch-to-Online Feature Sync Parity
    { id: 'mlfeatures-037', roundId: 'ce-r3', sectionId: 'role-related', roleRelatedSubjectId: 'ce-vertex-ml-lifecycle' }, // Shadow Scoring Feature Comparison
    { id: 'mlfeatures-055', roundId: 'ce-r3', sectionId: 'role-related', roleRelatedSubjectId: 'ce-vertex-ml-lifecycle' }, // Batch Prediction 100M Users x Top Candidates
    { id: 'mlfeatures-097', roundId: 'ce-r3', sectionId: 'role-related', roleRelatedSubjectId: 'ce-vertex-ml-lifecycle' }, // Partitioned BigQuery -> GCS TFRecord/WebDataset

    // Sub-tab 2: GenAI, RAG & Agents
    { id: 'cw-ce-rrk-adk-agents', roundId: 'ce-r3', sectionId: 'role-related', roleRelatedSubjectId: 'ce-genai-rag-agents' }, // ADK, Agent Engine, Memory Bank, A2A vs MCP, Model Armor
    { id: 'cw-ce-rrk-model-garden', roundId: 'ce-r3', sectionId: 'role-related', roleRelatedSubjectId: 'ce-genai-rag-agents' }, // Model Garden, Grounding vs Fine-Tuning & AlloyDB AI pgvector
    { id: 'genai-034', roundId: 'ce-r3', sectionId: 'role-related', roleRelatedSubjectId: 'ce-genai-rag-agents' }, // pgvector + HNSW Tuning
    { id: 'genai-079', roundId: 'ce-r3', sectionId: 'role-related', roleRelatedSubjectId: 'ce-genai-rag-agents' }, // Chunk Size Eval NDCG@10
    { id: 'genai-085', roundId: 'ce-r3', sectionId: 'role-related', roleRelatedSubjectId: 'ce-genai-rag-agents' }, // Groundedness Span Citation Highlighting

    // Sub-tab 3: Cloud Data & Distributed Engines
    { id: 'cloud-079', roundId: 'ce-r3', sectionId: 'role-related', roleRelatedSubjectId: 'ce-cloud-data-engines' }, // Dedicated vs Autoscale BigQuery Slots
    { id: 'cloud-096', roundId: 'ce-r3', sectionId: 'role-related', roleRelatedSubjectId: 'ce-cloud-data-engines' }, // BigQuery Storage Read API Parallel Arrow Export
    { id: 'cloud-030', roundId: 'ce-r3', sectionId: 'role-related', roleRelatedSubjectId: 'ce-cloud-data-engines' }, // Zero-ETL AlloyDB -> Columnar
    { id: 'cloud-104', roundId: 'ce-r3', sectionId: 'role-related', roleRelatedSubjectId: 'ce-cloud-data-engines' }, // Legacy Spark/Oozie -> Dataflow & Serverless Dataproc
    { id: 'cloud-009', roundId: 'ce-r3', sectionId: 'role-related', roleRelatedSubjectId: 'ce-cloud-data-engines' }, // Cloud Composer vs Cloud Workflows

    // Sub-tab 4: ML & Stats Foundations
    { id: 'cw-ce-rrk-shap-explain', roundId: 'ce-r3', sectionId: 'role-related', roleRelatedSubjectId: 'ce-ml-stats-foundations' }, // SHAP / Explainable AI & Drift
    { id: 'cw-ce-rrk-two-tower', roundId: 'ce-r3', sectionId: 'role-related', roleRelatedSubjectId: 'ce-ml-stats-foundations' }, // Two-Tower Retrieval & Evaluation
    { id: 'mlfeatures-085', roundId: 'ce-r3', sectionId: 'role-related', roleRelatedSubjectId: 'ce-ml-stats-foundations' }, // Missingness Pattern Features for Tree/NN Models

    // ROUND 4: Cloud & ML System Design (4 real Google CE candidate-reported questions)
    { id: 'cloud-101', roundId: 'ce-r4', sectionId: 'system-design' }, // Legacy Flume+HDFS -> Pub/Sub, Dataflow & BQ
    { id: 'cw-ce-sys-001', roundId: 'ce-r4', sectionId: 'system-design' }, // Strangler-Fig Teradata/Hadoop -> BigQuery + DVT
    { id: 'genai-001', roundId: 'ce-r4', sectionId: 'system-design' }, // Enterprise Multi-Tenant Hybrid RAG + Vertex AI
    { id: 'cloud-023', roundId: 'ce-r4', sectionId: 'system-design' }, // Real-Time Fraud Scoring Vertex AI + Bigtable

    // ROUND 1 & 5: Googleyness, Discovery & Customer Consulting (4 real Google CE questions)
    { id: 'behavioral-101', roundId: 'ce-r1', sectionId: 'behavioral' }, // Retail VP Real-Time Discovery Workshop
    { id: 'behavioral-037', roundId: 'ce-r1', sectionId: 'behavioral' }, // Consulting Timelines & Risk Buffers
    { id: 'behavioral-105', roundId: 'ce-r5', sectionId: 'behavioral' }, // Mid-Migration Client Pivot Before UAT
    { id: 'behavioral-033', roundId: 'ce-r5', sectionId: 'behavioral' }, // GenAI/RAG Value vs Hype & Client Advisory
  ];

  return ceSpecs.map((s) => ({
    question: resolve(s.id),
    roundId: s.roundId,
    sectionId: s.sectionId,
    roleRelatedSubjectId: s.roleRelatedSubjectId,
  }));
}
