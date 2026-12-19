import { ProblemDataset, TestCaseLabel } from './types';

export interface SdeSqlCaseDef {
  label: TestCaseLabel;
  description: string;
  tableName: string;
  rows: (string | number | boolean | null)[][];
  extraTables?: { name: string; schema: string; rows: (string | number | boolean | null)[][] }[];
  orderSensitive: boolean;
}

export interface SdeSqlProblemDef {
  id: string;
  datasets: ProblemDataset[];
  primarySchema: string;
  secondarySchemas?: { name: string; schema: string }[];
  expectedQuery: string;
  starterCode: string;
  orderSensitive: boolean;
  cases: [SdeSqlCaseDef, SdeSqlCaseDef, SdeSqlCaseDef];
}

function sqlLiteral(v: string | number | boolean | null): string {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'boolean') return v ? '1' : '0';
  if (typeof v === 'number') return String(v);
  return `'${String(v).replace(/'/g, "''")}'`;
}

export function buildSqlSetup(def: SdeSqlProblemDef, c: SdeSqlCaseDef): string {
  const parts: string[] = [];
  parts.push(`DROP TABLE IF EXISTS ${c.tableName};`);
  parts.push(def.primarySchema);
  if (c.rows.length > 0) {
    const vals = c.rows.map((r) => `(${r.map(sqlLiteral).join(', ')})`).join(',\n');
    parts.push(`INSERT INTO ${c.tableName} VALUES\n${vals};`);
  }
  if (def.secondarySchemas && c.extraTables) {
    for (const st of c.extraTables) {
      parts.push(`DROP TABLE IF EXISTS ${st.name};`);
      parts.push(st.schema);
      if (st.rows.length > 0) {
        const vals = st.rows.map((r) => `(${r.map(sqlLiteral).join(', ')})`).join(',\n');
        parts.push(`INSERT INTO ${st.name} VALUES\n${vals};`);
      }
    }
  }
  return parts.join('\n');
}

export const SDE_SQL_DEFS: SdeSqlProblemDef[] = [
  // ================= SDE-001: Sessionize Clickstream Events (user_events) =================
  {
    id: 'SDE-001',
    datasets: [
      {
        name: 'user_events',
        description: 'Raw clickstream events (may include exact duplicates and out-of-order timestamps)',
        columns: [
          { name: 'user_id', type: 'INTEGER', role: 'Key', nullable: false, constraint: 'NOT NULL' },
          { name: 'event_ts', type: 'TEXT', role: 'Timestamp', nullable: false, constraint: 'ISO-8601 UTC' },
          { name: 'event_type', type: 'TEXT', role: 'Input', nullable: false, constraint: 'NOT NULL' },
        ],
        sampleRows: [
          [1, '2026-04-01 10:00:00', 'page_view'],
          [1, '2026-04-01 10:12:00', 'click'],
          [1, '2026-04-01 10:55:00', 'page_view'],
          [1, '2026-04-01 11:05:00', 'purchase'],
          [2, '2026-04-01 09:00:00', 'page_view'],
          [2, '2026-04-01 10:30:00', 'click'],
        ],
      },
    ],
    primarySchema: 'CREATE TABLE user_events (user_id INTEGER NOT NULL, event_ts TEXT NOT NULL, event_type TEXT NOT NULL);',
    orderSensitive: true,
    starterCode: [
      '-- Table: user_events(user_id, event_ts, event_type)',
      '-- Output columns: user_id, event_ts, event_type, session_id',
      "-- session_id format: CAST(user_id AS TEXT) || '-S' || CAST(session_num AS TEXT)",
      '-- Rule: deduplicate identical (user_id, event_ts, event_type) rows; start a new session when gap > 1800 seconds (strictly > 30 min).',
      '-- Order by: user_id ASC, event_ts ASC, event_type ASC',
      'SELECT',
      '  user_id,',
      '  event_ts,',
      '  event_type,',
      '  -- compute session_id',
      'FROM user_events',
      ';',
    ].join('\n'),
    expectedQuery: `WITH deduped AS (
  SELECT DISTINCT user_id, event_ts, event_type
  FROM user_events
),
lagged AS (
  SELECT
    user_id,
    event_ts,
    event_type,
    LAG(event_ts) OVER (
      PARTITION BY user_id
      ORDER BY event_ts ASC, event_type ASC
    ) AS prev_ts
  FROM deduped
),
flagged AS (
  SELECT
    user_id,
    event_ts,
    event_type,
    CASE
      WHEN prev_ts IS NULL THEN 1
      WHEN (CAST(strftime('%s', event_ts) AS INTEGER) - CAST(strftime('%s', prev_ts) AS INTEGER)) > 1800 THEN 1
      ELSE 0
    END AS is_new_session
  FROM lagged
),
numbered AS (
  SELECT
    user_id,
    event_ts,
    event_type,
    SUM(is_new_session) OVER (
      PARTITION BY user_id
      ORDER BY event_ts ASC, event_type ASC
      ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
    ) AS session_num
  FROM flagged
)
SELECT
  user_id,
  event_ts,
  event_type,
  CAST(user_id AS TEXT) || '-S' || CAST(session_num AS TEXT) AS session_id
FROM numbered
ORDER BY user_id ASC, event_ts ASC, event_type ASC;`,
    cases: [
      {
        label: 'Happy Path',
        description: 'Multi-user clickstream with intra-session clicks (<= 12 min) and > 30 min inactivity gaps splitting into distinct sessions.',
        tableName: 'user_events',
        orderSensitive: true,
        rows: [
          [1, '2026-04-01 10:00:00', 'page_view'],
          [1, '2026-04-01 10:12:00', 'click'],
          [1, '2026-04-01 10:55:00', 'page_view'],
          [1, '2026-04-01 11:05:00', 'purchase'],
          [2, '2026-04-01 09:00:00', 'page_view'],
          [2, '2026-04-01 10:30:00', 'click'],
        ],
      },
      {
        label: 'Scale/Tie',
        description: 'Out-of-order deliveries, exact duplicate (user_id, event_ts, event_type) replays, and equal-timestamp different event_types.',
        tableName: 'user_events',
        orderSensitive: true,
        rows: [
          [10, '2026-04-01 14:40:00', 'checkout'],
          [10, '2026-04-01 14:00:00', 'view'],
          [10, '2026-04-01 14:00:00', 'view'],
          [10, '2026-04-01 14:00:00', 'click'],
          [10, '2026-04-01 14:40:00', 'checkout'],
          [20, '2026-04-01 08:50:00', 'search'],
          [20, '2026-04-01 08:10:00', 'login'],
          [20, '2026-04-01 08:10:00', 'login'],
        ],
      },
      {
        label: 'Edge Cases',
        description: 'Exact 30-min boundary: 1800s gap stays in the same session, 1801s gap starts a new session, plus a single-event user.',
        tableName: 'user_events',
        orderSensitive: true,
        rows: [
          [7, '2026-04-01 12:00:00', 'start'],
          [7, '2026-04-01 12:30:00', 'exact_30m'],
          [7, '2026-04-01 13:00:01', 'after_30m_1s'],
          [99, '2026-04-01 23:59:59', 'lone_event'],
        ],
      },
    ],
  },

  // ================= SDE-002: Longest Consecutive Active Day Streak =================
  {
    id: 'SDE-002',
    datasets: [
      {
        name: 'logins',
        description: 'User login timestamps in UTC (multiple logins per day possible)',
        columns: [
          { name: 'user_id', type: 'INTEGER', role: 'Key', nullable: false },
          { name: 'login_ts', type: 'TEXT', role: 'Timestamp', nullable: false },
        ],
        sampleRows: [
          [1, '2026-04-01 08:00:00'],
          [1, '2026-04-01 19:00:00'],
          [1, '2026-04-02 09:00:00'],
          [1, '2026-04-03 10:00:00'],
          [1, '2026-04-06 11:00:00'],
          [2, '2026-04-01 12:00:00'],
        ],
      },
    ],
    primarySchema: 'CREATE TABLE logins (user_id INTEGER NOT NULL, login_ts TEXT NOT NULL);',
    orderSensitive: true,
    starterCode: [
      '-- Table: logins(user_id, login_ts)',
      '-- Output columns: user_id, streak_len, start_date, end_date',
      '-- Ties break by latest end_date DESC. Order by user_id ASC.',
      'SELECT',
      '  user_id',
      'FROM logins',
      ';',
    ].join('\n'),
    expectedQuery: `WITH daily AS (
  SELECT DISTINCT user_id, date(login_ts) AS login_date
  FROM logins
),
islands AS (
  SELECT
    user_id,
    login_date,
    CAST(julianday(login_date) AS INTEGER) - ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY login_date) AS grp
  FROM daily
),
streaks AS (
  SELECT
    user_id,
    COUNT(*) AS streak_len,
    MIN(login_date) AS start_date,
    MAX(login_date) AS end_date
  FROM islands
  GROUP BY user_id, grp
),
ranked AS (
  SELECT
    user_id,
    streak_len,
    start_date,
    end_date,
    ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY streak_len DESC, end_date DESC) AS rn
  FROM streaks
)
SELECT user_id, streak_len, start_date, end_date
FROM ranked
WHERE rn = 1
ORDER BY user_id ASC;`,
    cases: [
      {
        label: 'Happy Path',
        description: 'Multiple logins on same date collapsed into daily active days.',
        tableName: 'logins',
        orderSensitive: true,
        rows: [
          [1, '2026-04-01 08:00:00'],
          [1, '2026-04-01 19:00:00'],
          [1, '2026-04-02 09:00:00'],
          [1, '2026-04-03 10:00:00'],
          [1, '2026-04-06 11:00:00'],
          [2, '2026-04-01 12:00:00'],
          [2, '2026-04-02 12:00:00'],
        ],
      },
      {
        label: 'Scale/Tie',
        description: 'Two tied 2-day streaks — must pick the latest end_date.',
        tableName: 'logins',
        orderSensitive: true,
        rows: [
          [5, '2026-04-01 01:00:00'],
          [5, '2026-04-02 02:00:00'],
          [5, '2026-04-10 03:00:00'],
          [5, '2026-04-11 04:00:00'],
          [6, '2026-04-05 23:59:00'],
          [6, '2026-04-06 00:01:00'],
        ],
      },
      {
        label: 'Edge Cases',
        description: 'Single-day repeated logins and month boundary.',
        tableName: 'logins',
        orderSensitive: true,
        rows: [
          [9, '2026-03-31 23:00:00'],
          [9, '2026-04-01 01:00:00'],
          [10, '2026-04-15 09:00:00'],
          [10, '2026-04-15 09:30:00'],
        ],
      },
    ],
  },

  // ================= SDE-003: Point-in-Time FX Conversion (AS-OF Join) =================
  {
    id: 'SDE-003',
    datasets: [
      {
        name: 'trades',
        description: 'Executed trades in local currency',
        columns: [
          { name: 'trade_id', type: 'INTEGER', role: 'PK', nullable: false },
          { name: 'ccy', type: 'TEXT', role: 'Key', nullable: false },
          { name: 'notional', type: 'REAL', role: 'Metric', nullable: false },
          { name: 'trade_ts', type: 'TEXT', role: 'Timestamp', nullable: false },
        ],
        sampleRows: [
          [1, 'EUR', 100.0, '2026-04-01 10:15:00'],
          [2, 'EUR', 200.0, '2026-04-01 12:00:00'],
          [3, 'GBP', 50.0, '2026-04-01 09:00:00'],
        ],
      },
      {
        name: 'fx_rates',
        description: 'FX quotes effective at or before trade_ts',
        columns: [
          { name: 'ccy', type: 'TEXT', role: 'Key', nullable: false },
          { name: 'rate_to_usd', type: 'REAL', role: 'Metric', nullable: false },
          { name: 'effective_ts', type: 'TEXT', role: 'Timestamp', nullable: false },
        ],
        sampleRows: [
          ['EUR', 1.1, '2026-04-01 09:00:00'],
          ['EUR', 1.2, '2026-04-01 11:00:00'],
          ['GBP', 1.25, '2026-04-01 08:00:00'],
        ],
      },
    ],
    primarySchema: 'CREATE TABLE trades (trade_id INTEGER, ccy TEXT, notional REAL, trade_ts TEXT);',
    secondarySchemas: [
      { name: 'fx_rates', schema: 'CREATE TABLE fx_rates (ccy TEXT, rate_to_usd REAL, effective_ts TEXT);' },
    ],
    orderSensitive: true,
    starterCode: [
      '-- Tables: trades(trade_id, ccy, notional, trade_ts), fx_rates(ccy, rate_to_usd, effective_ts)',
      '-- Output columns: trade_id, ccy, notional_usd (rounded 2 decimals; NULL if no prior FX rate)',
      '-- Order by: trade_id ASC',
      'SELECT',
      '  t.trade_id,',
      '  t.ccy,',
      '  -- notional_usd',
      'FROM trades t',
      ';',
    ].join('\n'),
    expectedQuery: `WITH ranked AS (
  SELECT
    t.trade_id,
    t.ccy,
    ROUND(t.notional * f.rate_to_usd, 2) AS notional_usd,
    ROW_NUMBER() OVER (PARTITION BY t.trade_id ORDER BY f.effective_ts DESC) AS rn
  FROM trades t
  LEFT JOIN fx_rates f
    ON f.ccy = t.ccy
   AND f.effective_ts <= t.trade_ts
)
SELECT trade_id, ccy, notional_usd
FROM ranked
WHERE rn = 1
ORDER BY trade_id ASC;`,
    cases: [
      {
        label: 'Happy Path',
        description: 'Each trade matches latest prior FX rate without lookahead bias.',
        tableName: 'trades',
        orderSensitive: true,
        rows: [
          [1, 'EUR', 100.0, '2026-04-01 10:15:00'],
          [2, 'EUR', 200.0, '2026-04-01 12:00:00'],
          [3, 'GBP', 50.0, '2026-04-01 09:00:00'],
        ],
        extraTables: [
          {
            name: 'fx_rates',
            schema: 'CREATE TABLE fx_rates (ccy TEXT, rate_to_usd REAL, effective_ts TEXT);',
            rows: [
              ['EUR', 1.1, '2026-04-01 09:00:00'],
              ['EUR', 1.2, '2026-04-01 11:00:00'],
              ['GBP', 1.25, '2026-04-01 08:00:00'],
            ],
          },
        ],
      },
      {
        label: 'Scale/Tie',
        description: 'Exact timestamp match between effective_ts and trade_ts.',
        tableName: 'trades',
        orderSensitive: true,
        rows: [
          [1, 'EUR', 100.0, '2026-04-01 11:00:00'],
          [2, 'EUR', 100.0, '2026-04-01 10:59:59'],
        ],
        extraTables: [
          {
            name: 'fx_rates',
            schema: 'CREATE TABLE fx_rates (ccy TEXT, rate_to_usd REAL, effective_ts TEXT);',
            rows: [
              ['EUR', 1.05, '2026-04-01 09:00:00'],
              ['EUR', 1.15, '2026-04-01 11:00:00'],
              ['EUR', 1.99, '2026-04-01 15:00:00'],
            ],
          },
        ],
      },
      {
        label: 'Edge Cases',
        description: 'Trade before any available FX quote returns NULL (no lookahead leakage).',
        tableName: 'trades',
        orderSensitive: true,
        rows: [
          [1, 'JPY', 1000.0, '2026-04-01 07:00:00'],
          [2, 'JPY', 1000.0, '2026-04-01 09:00:00'],
        ],
        extraTables: [
          {
            name: 'fx_rates',
            schema: 'CREATE TABLE fx_rates (ccy TEXT, rate_to_usd REAL, effective_ts TEXT);',
            rows: [['JPY', 0.0067, '2026-04-01 08:00:00']],
          },
        ],
      },
    ],
  },

  // ================= SDE-004: Rolling 7-Day Median (Store Orders) =================
  {
    id: 'SDE-004',
    datasets: [
      {
        name: 'store_orders',
        description: 'Order amounts per store and calendar date',
        columns: [
          { name: 'store_id', type: 'INTEGER', role: 'Key', nullable: false },
          { name: 'order_date', type: 'TEXT', role: 'Timestamp', nullable: false },
          { name: 'amount', type: 'REAL', role: 'Metric', nullable: true },
        ],
        sampleRows: [
          [1, '2026-04-01', 10.0],
          [1, '2026-04-02', 20.0],
          [1, '2026-04-03', 100.0],
          [1, '2026-04-08', 40.0],
        ],
      },
    ],
    primarySchema: 'CREATE TABLE store_orders (store_id INTEGER, order_date TEXT, amount REAL);',
    orderSensitive: true,
    starterCode: [
      '-- Table: store_orders(store_id, order_date, amount)',
      '-- Output columns: store_id, order_date, rolling_7d_median (exact median over non-NULL orders in [order_date-6d, order_date])',
      '-- Order by: store_id ASC, order_date ASC',
      'SELECT',
      '  store_id,',
      '  order_date',
      'FROM store_orders',
      ';',
    ].join('\n'),
    expectedQuery: `WITH dates AS (
  SELECT DISTINCT store_id, order_date FROM store_orders
),
win AS (
  SELECT
    d.store_id,
    d.order_date,
    o.amount,
    ROW_NUMBER() OVER (PARTITION BY d.store_id, d.order_date ORDER BY o.amount) AS rn,
    COUNT(*) OVER (PARTITION BY d.store_id, d.order_date) AS cnt
  FROM dates d
  JOIN store_orders o
    ON o.store_id = d.store_id
   AND o.order_date BETWEEN date(d.order_date, '-6 days') AND d.order_date
   AND o.amount IS NOT NULL
)
SELECT
  store_id,
  order_date,
  ROUND(AVG(amount), 2) AS rolling_7d_median
FROM win
WHERE rn IN ((cnt + 1) / 2, (cnt + 2) / 2)
GROUP BY store_id, order_date
ORDER BY store_id ASC, order_date ASC;`,
    cases: [
      {
        label: 'Happy Path',
        description: 'Odd/even rolling 7-calendar-day windows across one store.',
        tableName: 'store_orders',
        orderSensitive: true,
        rows: [
          [1, '2026-04-01', 10.0],
          [1, '2026-04-02', 20.0],
          [1, '2026-04-03', 100.0],
          [1, '2026-04-08', 40.0],
        ],
      },
      {
        label: 'Scale/Tie',
        description: 'Multiple stores with tied amounts and out-of-window drops.',
        tableName: 'store_orders',
        orderSensitive: true,
        rows: [
          [1, '2026-04-01', 10.0],
          [1, '2026-04-05', 30.0],
          [1, '2026-04-05', 50.0],
          [2, '2026-04-02', 100.0],
          [2, '2026-04-10', 20.0],
        ],
      },
      {
        label: 'Edge Cases',
        description: 'NULL amounts ignored from median calculation.',
        tableName: 'store_orders',
        orderSensitive: true,
        rows: [
          [3, '2026-04-01', 15.0],
          [3, '2026-04-02', null],
          [3, '2026-04-03', 25.0],
        ],
      },
    ],
  },

  // ================= SDE-005: Monthly Subscription MRR Waterfall =================
  {
    id: 'SDE-005',
    datasets: [
      {
        name: 'monthly_subscriptions',
        description: 'Account monthly recurring revenue snapshots',
        columns: [
          { name: 'account_id', type: 'INTEGER', role: 'Key', nullable: false },
          { name: 'month', type: 'TEXT', role: 'Timestamp', nullable: false },
          { name: 'mrr', type: 'REAL', role: 'Metric', nullable: false },
        ],
        sampleRows: [
          [1, '2026-01-01', 100.0],
          [1, '2026-02-01', 150.0],
          [2, '2026-01-01', 200.0],
          [2, '2026-02-01', 120.0],
        ],
      },
    ],
    primarySchema: 'CREATE TABLE monthly_subscriptions (account_id INTEGER, month TEXT, mrr REAL);',
    orderSensitive: true,
    starterCode: [
      '-- Table: monthly_subscriptions(account_id, month, mrr)',
      '-- Output columns: account_id, month, mrr_type (New | Expansion | Contraction | Retained | Reactivation)',
      '-- Order by: account_id ASC, month ASC',
      'SELECT account_id, month FROM monthly_subscriptions;',
    ].join('\n'),
    expectedQuery: `WITH hist AS (
  SELECT
    account_id,
    month,
    mrr,
    LAG(mrr) OVER (PARTITION BY account_id ORDER BY month) AS prev_mrr,
    LAG(month) OVER (PARTITION BY account_id ORDER BY month) AS prev_month,
    ROW_NUMBER() OVER (PARTITION BY account_id ORDER BY month) AS rn
  FROM monthly_subscriptions
)
SELECT
  account_id,
  month,
  CASE
    WHEN rn = 1 THEN 'New'
    WHEN date(prev_month, '+1 month') <> month THEN 'Reactivation'
    WHEN mrr > prev_mrr THEN 'Expansion'
    WHEN mrr < prev_mrr THEN 'Contraction'
    ELSE 'Retained'
  END AS mrr_type
FROM hist
ORDER BY account_id ASC, month ASC;`,
    cases: [
      {
        label: 'Happy Path',
        description: 'New, Expansion, and Contraction transitions.',
        tableName: 'monthly_subscriptions',
        orderSensitive: true,
        rows: [
          [1, '2026-01-01', 100.0],
          [1, '2026-02-01', 150.0],
          [2, '2026-01-01', 200.0],
          [2, '2026-02-01', 120.0],
        ],
      },
      {
        label: 'Scale/Tie',
        description: 'Flat retained month plus multi-month gap reactivation.',
        tableName: 'monthly_subscriptions',
        orderSensitive: true,
        rows: [
          [1, '2026-01-01', 100.0],
          [1, '2026-02-01', 100.0],
          [1, '2026-05-01', 120.0],
        ],
      },
      {
        label: 'Edge Cases',
        description: 'Single-month brand new account.',
        tableName: 'monthly_subscriptions',
        orderSensitive: true,
        rows: [[9, '2026-04-01', 50.0]],
      },
    ],
  },

  // ================= SDE-006: Merge Overlapping Maintenance Windows =================
  {
    id: 'SDE-006',
    datasets: [
      {
        name: 'outages',
        description: 'Server downtime intervals (may overlap, nest, or touch)',
        columns: [
          { name: 'server_id', type: 'TEXT', role: 'Key', nullable: false },
          { name: 'start_ts', type: 'TEXT', role: 'Timestamp', nullable: false },
          { name: 'end_ts', type: 'TEXT', role: 'Timestamp', nullable: false },
        ],
        sampleRows: [
          ['srv-a', '2026-04-01 10:00:00', '2026-04-01 10:30:00'],
          ['srv-a', '2026-04-01 10:15:00', '2026-04-01 10:45:00'],
          ['srv-a', '2026-04-01 12:00:00', '2026-04-01 12:20:00'],
        ],
      },
    ],
    primarySchema: 'CREATE TABLE outages (server_id TEXT, start_ts TEXT, end_ts TEXT);',
    orderSensitive: true,
    starterCode: [
      '-- Table: outages(server_id, start_ts, end_ts)',
      '-- Output columns: server_id, merged_start, merged_end',
      '-- Merge overlapping and touching windows (start_ts <= prev_max_end).',
      'SELECT server_id FROM outages;',
    ].join('\n'),
    expectedQuery: `WITH ordered AS (
  SELECT
    server_id,
    start_ts,
    end_ts,
    MAX(end_ts) OVER (
      PARTITION BY server_id
      ORDER BY start_ts, end_ts
      ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING
    ) AS prev_max_end
  FROM outages
),
grouped AS (
  SELECT
    server_id,
    start_ts,
    end_ts,
    SUM(CASE WHEN prev_max_end IS NULL OR start_ts > prev_max_end THEN 1 ELSE 0 END)
      OVER (PARTITION BY server_id ORDER BY start_ts, end_ts ROWS UNBOUNDED PRECEDING) AS grp
  FROM ordered
)
SELECT server_id, MIN(start_ts) AS merged_start, MAX(end_ts) AS merged_end
FROM grouped
GROUP BY server_id, grp
ORDER BY server_id ASC, merged_start ASC;`,
    cases: [
      {
        label: 'Happy Path',
        description: 'Overlapping window followed by separate outage.',
        tableName: 'outages',
        orderSensitive: true,
        rows: [
          ['srv-a', '2026-04-01 10:00:00', '2026-04-01 10:30:00'],
          ['srv-a', '2026-04-01 10:15:00', '2026-04-01 10:45:00'],
          ['srv-a', '2026-04-01 12:00:00', '2026-04-01 12:20:00'],
        ],
      },
      {
        label: 'Scale/Tie',
        description: 'Deeply nested interval inside outer window (tests running MAX vs LAG).',
        tableName: 'outages',
        orderSensitive: true,
        rows: [
          ['srv-b', '2026-04-01 08:00:00', '2026-04-01 12:00:00'],
          ['srv-b', '2026-04-01 09:00:00', '2026-04-01 09:30:00'],
          ['srv-b', '2026-04-01 10:00:00', '2026-04-01 13:00:00'],
        ],
      },
      {
        label: 'Edge Cases',
        description: 'Exact touching windows merge cleanly into one interval.',
        tableName: 'outages',
        orderSensitive: true,
        rows: [
          ['srv-c', '2026-04-01 10:00:00', '2026-04-01 10:15:00'],
          ['srv-c', '2026-04-01 10:15:00', '2026-04-01 10:30:00'],
        ],
      },
    ],
  },

  // ================= SDE-007: Top-3 Highest Paid Employees Including Ties =================
  {
    id: 'SDE-007',
    datasets: [
      {
        name: 'sde_employees',
        description: 'Employees with department, active flag, and nullable salary',
        columns: [
          { name: 'emp_id', type: 'INTEGER', role: 'PK', nullable: false },
          { name: 'dept_id', type: 'INTEGER', role: 'Key', nullable: false },
          { name: 'salary', type: 'INTEGER', role: 'Metric', nullable: true },
          { name: 'active', type: 'INTEGER', role: 'Input', nullable: false },
        ],
        sampleRows: [
          [1, 10, 180000, 1],
          [2, 10, 180000, 1],
          [3, 10, 160000, 1],
          [4, 10, 150000, 1],
          [5, 10, 140000, 1],
        ],
      },
    ],
    primarySchema: 'CREATE TABLE sde_employees (emp_id INTEGER, dept_id INTEGER, salary INTEGER, active INTEGER);',
    orderSensitive: true,
    starterCode: [
      '-- Table: sde_employees(emp_id, dept_id, salary, active)',
      '-- Output columns: dept_id, emp_id, salary (top 3 distinct active non-NULL salaries per dept)',
      '-- Order by: dept_id ASC, salary DESC, emp_id ASC',
      'SELECT',
      '  -- dept_id, emp_id, salary',
      'FROM sde_employees',
      ';',
    ].join('\n'),
    expectedQuery: `WITH ranked AS (
  SELECT
    dept_id,
    emp_id,
    salary,
    DENSE_RANK() OVER (PARTITION BY dept_id ORDER BY salary DESC) AS dr
  FROM sde_employees
  WHERE active = 1 AND salary IS NOT NULL
)
SELECT dept_id, emp_id, salary
FROM ranked
WHERE dr <= 3
ORDER BY dept_id ASC, salary DESC, emp_id ASC;`,
    cases: [
      {
        label: 'Happy Path',
        description: 'Tied top salary included via DENSE_RANK.',
        tableName: 'sde_employees',
        orderSensitive: true,
        rows: [
          [1, 10, 180000, 1],
          [2, 10, 180000, 1],
          [3, 10, 160000, 1],
          [4, 10, 150000, 1],
          [5, 10, 140000, 1],
        ],
      },
      {
        label: 'Scale/Tie',
        description: 'Department with fewer than 3 employees returns all active.',
        tableName: 'sde_employees',
        orderSensitive: true,
        rows: [
          [1, 20, 200000, 1],
          [2, 20, 150000, 1],
          [3, 30, 190000, 1],
        ],
      },
      {
        label: 'Edge Cases',
        description: 'Inactive staff and NULL salaries excluded.',
        tableName: 'sde_employees',
        orderSensitive: true,
        rows: [
          [1, 10, 300000, 0],
          [2, 10, null, 1],
          [3, 10, 120000, 1],
        ],
      },
    ],
  },

  // ================= SDE-008: Duplicate Payments Within 5-Minute Rolling Window =================
  {
    id: 'SDE-008',
    datasets: [
      {
        name: 'payments',
        description: 'Payment attempts with integer cents',
        columns: [
          { name: 'payment_id', type: 'INTEGER', role: 'PK', nullable: false },
          { name: 'merchant_id', type: 'INTEGER', role: 'Key', nullable: false },
          { name: 'customer_id', type: 'INTEGER', role: 'Key', nullable: false },
          { name: 'amount_cents', type: 'INTEGER', role: 'Metric', nullable: false },
          { name: 'status', type: 'TEXT', role: 'Input', nullable: false },
          { name: 'created_at', type: 'TEXT', role: 'Timestamp', nullable: false },
        ],
        sampleRows: [
          [1, 100, 5, 2500, 'succeeded', '2026-04-01 10:00:00'],
          [2, 100, 5, 2500, 'succeeded', '2026-04-01 10:03:00'],
          [3, 100, 5, 2500, 'succeeded', '2026-04-01 10:30:00'],
        ],
      },
    ],
    primarySchema: 'CREATE TABLE payments (payment_id INTEGER, merchant_id INTEGER, customer_id INTEGER, amount_cents INTEGER, status TEXT, created_at TEXT);',
    orderSensitive: true,
    starterCode: [
      '-- Table: payments(payment_id, merchant_id, customer_id, amount_cents, status, created_at)',
      "-- Output columns: payment_id (only status='succeeded' payments with same merchant/customer/amount within <= 300s of another)",
      '-- Order by: payment_id ASC',
      'SELECT payment_id FROM payments;',
    ].join('\n'),
    expectedQuery: `WITH ok AS (
  SELECT
    payment_id,
    merchant_id,
    customer_id,
    amount_cents,
    CAST(strftime('%s', created_at) AS INTEGER) AS ts
  FROM payments
  WHERE status = 'succeeded'
),
neighbors AS (
  SELECT
    payment_id,
    ts,
    LAG(ts) OVER (PARTITION BY merchant_id, customer_id, amount_cents ORDER BY ts, payment_id) AS prev_ts,
    LEAD(ts) OVER (PARTITION BY merchant_id, customer_id, amount_cents ORDER BY ts, payment_id) AS next_ts
  FROM ok
)
SELECT payment_id
FROM neighbors
WHERE (prev_ts IS NOT NULL AND ts - prev_ts <= 300)
   OR (next_ts IS NOT NULL AND next_ts - ts <= 300)
ORDER BY payment_id ASC;`,
    cases: [
      {
        label: 'Happy Path',
        description: 'Pair within 3 minutes both flagged; payment 30 minutes later excluded.',
        tableName: 'payments',
        orderSensitive: true,
        rows: [
          [1, 100, 5, 2500, 'succeeded', '2026-04-01 10:00:00'],
          [2, 100, 5, 2500, 'succeeded', '2026-04-01 10:03:00'],
          [3, 100, 5, 2500, 'succeeded', '2026-04-01 10:30:00'],
        ],
      },
      {
        label: 'Scale/Tie',
        description: 'Exact 300-second boundary included; 301-second excluded.',
        tableName: 'payments',
        orderSensitive: true,
        rows: [
          [10, 1, 1, 999, 'succeeded', '2026-04-01 12:00:00'],
          [11, 1, 1, 999, 'succeeded', '2026-04-01 12:05:00'],
          [12, 1, 1, 999, 'succeeded', '2026-04-01 12:10:01'],
        ],
      },
      {
        label: 'Edge Cases',
        description: 'Failed retries excluded before duplicate detection.',
        tableName: 'payments',
        orderSensitive: true,
        rows: [
          [1, 2, 2, 500, 'failed', '2026-04-01 10:00:00'],
          [2, 2, 2, 500, 'succeeded', '2026-04-01 10:01:00'],
        ],
      },
    ],
  },

  // ================= SDE-009: Pareto 80/20 SKU Classification =================
  {
    id: 'SDE-009',
    datasets: [
      {
        name: 'sku_sales',
        description: 'SKU quarterly revenue',
        columns: [
          { name: 'sku_id', type: 'TEXT', role: 'PK', nullable: false },
          { name: 'revenue', type: 'REAL', role: 'Metric', nullable: false },
        ],
        sampleRows: [
          ['A', 800],
          ['B', 150],
          ['C', 50],
        ],
      },
    ],
    primarySchema: 'CREATE TABLE sku_sales (sku_id TEXT, revenue REAL);',
    orderSensitive: true,
    starterCode: [
      '-- Table: sku_sales(sku_id, revenue)',
      '-- Output columns: sku_id, cum_share, tier (A if prev_share < 0.80, B if prev_share < 0.95, else C)',
      '-- Order by: revenue DESC, sku_id ASC',
      'SELECT sku_id FROM sku_sales;',
    ].join('\n'),
    expectedQuery: `WITH calc AS (
  SELECT
    sku_id,
    revenue,
    SUM(revenue) OVER (ORDER BY revenue DESC, sku_id ASC ROWS UNBOUNDED PRECEDING) * 1.0
      / NULLIF(SUM(revenue) OVER (), 0) AS cum_share,
    COALESCE(
      SUM(revenue) OVER (ORDER BY revenue DESC, sku_id ASC ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING),
      0
    ) * 1.0 / NULLIF(SUM(revenue) OVER (), 0) AS prev_share
  FROM sku_sales
)
SELECT
  sku_id,
  ROUND(cum_share, 4) AS cum_share,
  CASE
    WHEN prev_share < 0.80 THEN 'A'
    WHEN prev_share < 0.95 THEN 'B'
    ELSE 'C'
  END AS tier
FROM calc
ORDER BY revenue DESC, sku_id ASC;`,
    cases: [
      {
        label: 'Happy Path',
        description: 'Clean 80 / 15 / 5 revenue split.',
        tableName: 'sku_sales',
        orderSensitive: true,
        rows: [
          ['A', 800],
          ['B', 150],
          ['C', 50],
        ],
      },
      {
        label: 'Scale/Tie',
        description: 'Tied SKUs ordered deterministically by sku_id using ROWS frame.',
        tableName: 'sku_sales',
        orderSensitive: true,
        rows: [
          ['S1', 500],
          ['S2', 500],
        ],
      },
      {
        label: 'Edge Cases',
        description: 'Zero total revenue guarded with NULLIF.',
        tableName: 'sku_sales',
        orderSensitive: true,
        rows: [['Z', 0]],
      },
    ],
  },

  // ================= SDE-010: Reconcile Orphan FKs & Drift =================
  {
    id: 'SDE-010',
    datasets: [
      {
        name: 'bronze_orders',
        description: 'Raw bronze layer orders',
        columns: [
          { name: 'order_id', type: 'INTEGER', role: 'PK', nullable: false },
          { name: 'amount', type: 'REAL', role: 'Metric', nullable: false },
        ],
        sampleRows: [
          [1, 100.0],
          [2, 50.0],
          [3, 75.0],
        ],
      },
      {
        name: 'gold_orders',
        description: 'Curated gold layer orders',
        columns: [
          { name: 'order_id', type: 'INTEGER', role: 'PK', nullable: false },
          { name: 'amount', type: 'REAL', role: 'Metric', nullable: false },
        ],
        sampleRows: [
          [1, 100.0],
          [2, 55.0],
          [4, 20.0],
        ],
      },
    ],
    primarySchema: 'CREATE TABLE bronze_orders (order_id INTEGER, amount REAL);',
    secondarySchemas: [{ name: 'gold_orders', schema: 'CREATE TABLE gold_orders (order_id INTEGER, amount REAL);' }],
    orderSensitive: true,
    starterCode: [
      '-- Tables: bronze_orders(order_id, amount), gold_orders(order_id, amount)',
      '-- Output columns: order_id, issue (Missing in Gold | Extra in Gold | Amount Drift)',
      '-- Order by: order_id ASC',
      'SELECT order_id FROM bronze_orders;',
    ].join('\n'),
    expectedQuery: `WITH all_ids AS (
  SELECT order_id FROM bronze_orders
  UNION
  SELECT order_id FROM gold_orders
)
SELECT
  k.order_id,
  CASE
    WHEN b.order_id IS NULL THEN 'Extra in Gold'
    WHEN g.order_id IS NULL THEN 'Missing in Gold'
    ELSE 'Amount Drift'
  END AS issue
FROM all_ids k
LEFT JOIN bronze_orders b ON b.order_id = k.order_id
LEFT JOIN gold_orders g ON g.order_id = k.order_id
WHERE b.order_id IS NULL
   OR g.order_id IS NULL
   OR ABS(b.amount - g.amount) > 0.01
ORDER BY k.order_id ASC;`,
    cases: [
      {
        label: 'Happy Path',
        description: 'Detects Missing, Extra, and Amount Drift > $0.01.',
        tableName: 'bronze_orders',
        orderSensitive: true,
        rows: [
          [1, 100.0],
          [2, 50.0],
          [3, 75.0],
        ],
        extraTables: [
          {
            name: 'gold_orders',
            schema: 'CREATE TABLE gold_orders (order_id INTEGER, amount REAL);',
            rows: [
              [1, 100.0],
              [2, 55.0],
              [4, 20.0],
            ],
          },
        ],
      },
      {
        label: 'Scale/Tie',
        description: 'Sub-cent float noise (<= 0.01) is ignored.',
        tableName: 'bronze_orders',
        orderSensitive: true,
        rows: [[1, 10.004]],
        extraTables: [
          {
            name: 'gold_orders',
            schema: 'CREATE TABLE gold_orders (order_id INTEGER, amount REAL);',
            rows: [[1, 10.009]],
          },
        ],
      },
      {
        label: 'Edge Cases',
        description: 'Exact full parity returns 0 rows.',
        tableName: 'bronze_orders',
        orderSensitive: true,
        rows: [[1, 42.0]],
        extraTables: [
          {
            name: 'gold_orders',
            schema: 'CREATE TABLE gold_orders (order_id INTEGER, amount REAL);',
            rows: [[1, 42.0]],
          },
        ],
      },
    ],
  },

  // ================= SDE-011: SCD2 History Rebuild =================
  {
    id: 'SDE-011',
    datasets: [
      {
        name: 'cust_snapshots',
        description: 'Daily customer plan snapshots',
        columns: [
          { name: 'customer_id', type: 'INTEGER', role: 'Key', nullable: false },
          { name: 'plan', type: 'TEXT', role: 'Input', nullable: true },
          { name: 'snapshot_date', type: 'TEXT', role: 'Timestamp', nullable: false },
        ],
        sampleRows: [
          [1, 'free', '2026-04-01'],
          [1, 'free', '2026-04-02'],
          [1, 'pro', '2026-04-03'],
          [1, 'free', '2026-04-04'],
        ],
      },
    ],
    primarySchema: 'CREATE TABLE cust_snapshots (customer_id INTEGER, plan TEXT, snapshot_date TEXT);',
    orderSensitive: true,
    starterCode: [
      '-- Table: cust_snapshots(customer_id, plan, snapshot_date)',
      '-- Output columns: customer_id, plan, valid_from, valid_to, is_current (1 or 0)',
      '-- Order by: customer_id ASC, valid_from ASC',
      'SELECT customer_id, plan FROM cust_snapshots;',
    ].join('\n'),
    expectedQuery: `WITH lagged AS (
  SELECT
    customer_id,
    plan,
    snapshot_date,
    LAG(COALESCE(plan, '__NULL__')) OVER (PARTITION BY customer_id ORDER BY snapshot_date) AS prev_plan
  FROM cust_snapshots
),
grouped AS (
  SELECT
    customer_id,
    plan,
    snapshot_date,
    SUM(CASE WHEN prev_plan IS NULL OR prev_plan <> COALESCE(plan, '__NULL__') THEN 1 ELSE 0 END)
      OVER (PARTITION BY customer_id ORDER BY snapshot_date ROWS UNBOUNDED PRECEDING) AS grp
  FROM lagged
),
collapsed AS (
  SELECT customer_id, plan, MIN(snapshot_date) AS valid_from
  FROM grouped
  GROUP BY customer_id, plan, grp
)
SELECT
  customer_id,
  plan,
  valid_from,
  LEAD(valid_from) OVER (PARTITION BY customer_id ORDER BY valid_from) AS valid_to,
  CASE WHEN LEAD(valid_from) OVER (PARTITION BY customer_id ORDER BY valid_from) IS NULL THEN 1 ELSE 0 END AS is_current
FROM collapsed
ORDER BY customer_id ASC, valid_from ASC;`,
    cases: [
      {
        label: 'Happy Path',
        description: 'Handles A -> A -> B -> A state flip cleanly.',
        tableName: 'cust_snapshots',
        orderSensitive: true,
        rows: [
          [1, 'free', '2026-04-01'],
          [1, 'free', '2026-04-02'],
          [1, 'pro', '2026-04-03'],
          [1, 'free', '2026-04-04'],
        ],
      },
      {
        label: 'Scale/Tie',
        description: 'Multi-customer unchanged history collapses to 1 current row each.',
        tableName: 'cust_snapshots',
        orderSensitive: true,
        rows: [
          [1, 'pro', '2026-04-01'],
          [1, 'pro', '2026-04-02'],
          [2, 'ent', '2026-04-01'],
        ],
      },
      {
        label: 'Edge Cases',
        description: 'NULL plan values treated cleanly without breaking equality.',
        tableName: 'cust_snapshots',
        orderSensitive: true,
        rows: [
          [7, null, '2026-04-01'],
          [7, null, '2026-04-02'],
          [7, 'pro', '2026-04-03'],
        ],
      },
    ],
  },

  // ================= SDE-012: First/Last-Touch Attribution =================
  {
    id: 'SDE-012',
    datasets: [
      {
        name: 'conversions',
        description: 'Purchase conversions',
        columns: [
          { name: 'conv_id', type: 'INTEGER', role: 'PK', nullable: false },
          { name: 'user_id', type: 'INTEGER', role: 'Key', nullable: false },
          { name: 'conv_ts', type: 'TEXT', role: 'Timestamp', nullable: false },
        ],
        sampleRows: [
          [1, 10, '2026-04-20 12:00:00'],
          [2, 20, '2026-04-20 12:00:00'],
        ],
      },
      {
        name: 'touchpoints',
        description: 'Marketing channel touches',
        columns: [
          { name: 'user_id', type: 'INTEGER', role: 'Key', nullable: false },
          { name: 'channel', type: 'TEXT', role: 'Input', nullable: false },
          { name: 'touch_ts', type: 'TEXT', role: 'Timestamp', nullable: false },
        ],
        sampleRows: [
          [10, 'seo', '2026-04-10 10:00:00'],
          [10, 'email', '2026-04-19 10:00:00'],
        ],
      },
    ],
    primarySchema: 'CREATE TABLE conversions (conv_id INTEGER, user_id INTEGER, conv_ts TEXT);',
    secondarySchemas: [{ name: 'touchpoints', schema: 'CREATE TABLE touchpoints (user_id INTEGER, channel TEXT, touch_ts TEXT);' }],
    orderSensitive: true,
    starterCode: [
      '-- Tables: conversions(conv_id, user_id, conv_ts), touchpoints(user_id, channel, touch_ts)',
      "-- Output columns: conv_id, first_touch, last_touch (within 14 days prior; 'Unattributed' if none)",
      '-- Order by: conv_id ASC',
      'SELECT conv_id FROM conversions;',
    ].join('\n'),
    expectedQuery: `WITH joined AS (
  SELECT
    c.conv_id,
    t.channel,
    t.touch_ts,
    FIRST_VALUE(t.channel) OVER (PARTITION BY c.conv_id ORDER BY t.touch_ts ASC) AS ft,
    LAST_VALUE(t.channel) OVER (
      PARTITION BY c.conv_id
      ORDER BY t.touch_ts ASC
      ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING
    ) AS lt
  FROM conversions c
  LEFT JOIN touchpoints t
    ON t.user_id = c.user_id
   AND t.touch_ts <= c.conv_ts
   AND CAST(strftime('%s', c.conv_ts) AS INTEGER) - CAST(strftime('%s', t.touch_ts) AS INTEGER) <= 14 * 86400
)
SELECT
  conv_id,
  COALESCE(MAX(ft), 'Unattributed') AS first_touch,
  COALESCE(MAX(lt), 'Unattributed') AS last_touch
FROM joined
GROUP BY conv_id
ORDER BY conv_id ASC;`,
    cases: [
      {
        label: 'Happy Path',
        description: 'Attributed and organic unattributed conversions.',
        tableName: 'conversions',
        orderSensitive: true,
        rows: [
          [1, 10, '2026-04-20 12:00:00'],
          [2, 20, '2026-04-20 12:00:00'],
        ],
        extraTables: [
          {
            name: 'touchpoints',
            schema: 'CREATE TABLE touchpoints (user_id INTEGER, channel TEXT, touch_ts TEXT);',
            rows: [
              [10, 'seo', '2026-04-10 10:00:00'],
              [10, 'email', '2026-04-19 10:00:00'],
            ],
          },
        ],
      },
      {
        label: 'Scale/Tie',
        description: 'Excludes post-conversion and >14-day old touchpoints.',
        tableName: 'conversions',
        orderSensitive: true,
        rows: [[1, 30, '2026-04-20 12:00:00']],
        extraTables: [
          {
            name: 'touchpoints',
            schema: 'CREATE TABLE touchpoints (user_id INTEGER, channel TEXT, touch_ts TEXT);',
            rows: [
              [30, 'too_old', '2026-04-01 00:00:00'],
              [30, 'valid_ad', '2026-04-15 00:00:00'],
              [30, 'post_conv', '2026-04-21 00:00:00'],
            ],
          },
        ],
      },
      {
        label: 'Edge Cases',
        description: 'Exact 14-day boundary included.',
        tableName: 'conversions',
        orderSensitive: true,
        rows: [[1, 40, '2026-04-20 12:00:00']],
        extraTables: [
          {
            name: 'touchpoints',
            schema: 'CREATE TABLE touchpoints (user_id INTEGER, channel TEXT, touch_ts TEXT);',
            rows: [[40, 'boundary_ad', '2026-04-06 12:00:00']],
          },
        ],
      },
    ],
  },

  // ================= SDE-013: Eliminate Fan-Out Double Counting =================
  {
    id: 'SDE-013',
    datasets: [
      {
        name: 'fo_orders',
        description: 'Order header table (1 row per order)',
        columns: [
          { name: 'order_id', type: 'INTEGER', role: 'PK', nullable: false },
          { name: 'shipping_fee', type: 'REAL', role: 'Metric', nullable: false },
        ],
        sampleRows: [
          [1, 10.0],
          [2, 5.0],
        ],
      },
      {
        name: 'fo_items',
        description: 'Order line items (N rows per order)',
        columns: [
          { name: 'order_id', type: 'INTEGER', role: 'FK', nullable: false },
          { name: 'item_amount', type: 'REAL', role: 'Metric', nullable: false },
        ],
        sampleRows: [
          [1, 20.0],
          [1, 30.0],
          [2, 15.0],
        ],
      },
    ],
    primarySchema: 'CREATE TABLE fo_orders (order_id INTEGER, shipping_fee REAL);',
    secondarySchemas: [{ name: 'fo_items', schema: 'CREATE TABLE fo_items (order_id INTEGER, item_amount REAL);' }],
    orderSensitive: true,
    starterCode: [
      '-- Tables: fo_orders(order_id, shipping_fee), fo_items(order_id, item_amount)',
      '-- Output columns: order_id, shipping_fee, items_total (zero fan-out double-counting)',
      '-- Order by: order_id ASC',
      'SELECT order_id FROM fo_orders;',
    ].join('\n'),
    expectedQuery: `WITH item_agg AS (
  SELECT order_id, ROUND(SUM(item_amount), 2) AS items_total
  FROM fo_items
  GROUP BY order_id
)
SELECT o.order_id, o.shipping_fee, COALESCE(i.items_total, 0.0) AS items_total
FROM fo_orders o
LEFT JOIN item_agg i ON i.order_id = o.order_id
ORDER BY o.order_id ASC;`,
    cases: [
      {
        label: 'Happy Path',
        description: 'Multi-item order keeps shipping_fee exact once.',
        tableName: 'fo_orders',
        orderSensitive: true,
        rows: [
          [1, 10.0],
          [2, 5.0],
        ],
        extraTables: [
          {
            name: 'fo_items',
            schema: 'CREATE TABLE fo_items (order_id INTEGER, item_amount REAL);',
            rows: [
              [1, 20.0],
              [1, 30.0],
              [2, 15.0],
            ],
          },
        ],
      },
      {
        label: 'Scale/Tie',
        description: 'Order with 4 line items does not quadruple shipping.',
        tableName: 'fo_orders',
        orderSensitive: true,
        rows: [[10, 12.5]],
        extraTables: [
          {
            name: 'fo_items',
            schema: 'CREATE TABLE fo_items (order_id INTEGER, item_amount REAL);',
            rows: [
              [10, 1.0],
              [10, 2.0],
              [10, 3.0],
              [10, 4.0],
            ],
          },
        ],
      },
      {
        label: 'Edge Cases',
        description: 'Order with zero line items returns items_total = 0.0.',
        tableName: 'fo_orders',
        orderSensitive: true,
        rows: [[99, 7.0]],
        extraTables: [
          {
            name: 'fo_items',
            schema: 'CREATE TABLE fo_items (order_id INTEGER, item_amount REAL);',
            rows: [],
          },
        ],
      },
    ],
  },

  // ================= SDE-014: Recursive BOM Cost Rollup =================
  {
    id: 'SDE-014',
    datasets: [
      {
        name: 'bom',
        description: 'Bill of materials parent-child edges',
        columns: [
          { name: 'parent_id', type: 'TEXT', role: 'Key', nullable: false },
          { name: 'child_id', type: 'TEXT', role: 'FK', nullable: false },
          { name: 'qty', type: 'INTEGER', role: 'Metric', nullable: false },
        ],
        sampleRows: [
          ['bike', 'wheel', 2],
          ['wheel', 'spoke', 10],
          ['bike', 'frame', 1],
        ],
      },
      {
        name: 'part_costs',
        description: 'Leaf component unit costs',
        columns: [
          { name: 'part_id', type: 'TEXT', role: 'PK', nullable: false },
          { name: 'unit_cost', type: 'REAL', role: 'Metric', nullable: false },
        ],
        sampleRows: [
          ['spoke', 2.0],
          ['frame', 100.0],
        ],
      },
    ],
    primarySchema: 'CREATE TABLE bom (parent_id TEXT, child_id TEXT, qty INTEGER);',
    secondarySchemas: [{ name: 'part_costs', schema: 'CREATE TABLE part_costs (part_id TEXT, unit_cost REAL);' }],
    orderSensitive: true,
    starterCode: [
      '-- Tables: bom(parent_id, child_id, qty), part_costs(part_id, unit_cost)',
      '-- Output columns: root_product, total_cost (multi-level recursive rollup with cycle guard)',
      '-- Order by: root_product ASC',
      'SELECT parent_id FROM bom;',
    ].join('\n'),
    expectedQuery: `WITH RECURSIVE tree AS (
  SELECT
    b.parent_id AS root_product,
    b.child_id AS node_id,
    b.qty AS total_qty,
    ',' || b.parent_id || ',' || b.child_id || ',' AS path,
    1 AS depth
  FROM bom b
  WHERE b.parent_id NOT IN (SELECT child_id FROM bom)
  UNION ALL
  SELECT
    t.root_product,
    b.child_id,
    t.total_qty * b.qty,
    t.path || b.child_id || ',',
    t.depth + 1
  FROM tree t
  JOIN bom b ON b.parent_id = t.node_id
  WHERE instr(t.path, ',' || b.child_id || ',') = 0
    AND t.depth < 10
)
SELECT t.root_product, ROUND(SUM(t.total_qty * c.unit_cost), 2) AS total_cost
FROM tree t
JOIN part_costs c ON c.part_id = t.node_id
GROUP BY t.root_product
ORDER BY t.root_product ASC;`,
    cases: [
      {
        label: 'Happy Path',
        description: 'Bike = 2 * 10 * $2 spokes + 1 * $100 frame = $140.',
        tableName: 'bom',
        orderSensitive: true,
        rows: [
          ['bike', 'wheel', 2],
          ['wheel', 'spoke', 10],
          ['bike', 'frame', 1],
        ],
        extraTables: [
          {
            name: 'part_costs',
            schema: 'CREATE TABLE part_costs (part_id TEXT, unit_cost REAL);',
            rows: [
              ['spoke', 2.0],
              ['frame', 100.0],
            ],
          },
        ],
      },
      {
        label: 'Scale/Tie',
        description: 'Two independent products rolled up simultaneously.',
        tableName: 'bom',
        orderSensitive: true,
        rows: [
          ['p1', 'sub', 3],
          ['sub', 'bolt', 4],
          ['p2', 'bolt', 5],
        ],
        extraTables: [
          {
            name: 'part_costs',
            schema: 'CREATE TABLE part_costs (part_id TEXT, unit_cost REAL);',
            rows: [['bolt', 1.5]],
          },
        ],
      },
      {
        label: 'Edge Cases',
        description: 'Cyclic sub-assembly edge stops cleanly without infinite recursion.',
        tableName: 'bom',
        orderSensitive: true,
        rows: [
          ['root', 'a', 1],
          ['a', 'b', 2],
          ['b', 'a', 1],
        ],
        extraTables: [
          {
            name: 'part_costs',
            schema: 'CREATE TABLE part_costs (part_id TEXT, unit_cost REAL);',
            rows: [['b', 10.0]],
          },
        ],
      },
    ],
  },

  // ================= SDE-015: Sargable Query Rewrite =================
  {
    id: 'SDE-015',
    datasets: [
      {
        name: 'wh_orders',
        description: 'Warehouse orders partitioned by order_ts',
        columns: [
          { name: 'order_id', type: 'INTEGER', role: 'PK', nullable: false },
          { name: 'customer_id', type: 'INTEGER', role: 'FK', nullable: false },
          { name: 'order_ts', type: 'TEXT', role: 'Timestamp', nullable: false },
          { name: 'net_amount', type: 'REAL', role: 'Metric', nullable: false },
        ],
        sampleRows: [
          [1, 10, '2026-01-15 10:00:00', 100.0],
          [2, 10, '2026-06-20 12:00:00', 250.0],
          [3, 20, '2025-12-31 23:59:59', 999.0],
        ],
      },
    ],
    primarySchema: 'CREATE TABLE wh_orders (order_id INTEGER, customer_id INTEGER, order_ts TEXT, net_amount REAL);',
    orderSensitive: true,
    starterCode: [
      '-- Table: wh_orders(order_id, customer_id, order_ts, net_amount)',
      '-- Rewrite using sargable half-open range filter for calendar year 2026 (no strftime/YEAR wrapper on column).',
      '-- Output columns: customer_id, total_2026_spend',
      '-- Order by: total_2026_spend DESC, customer_id ASC',
      'SELECT customer_id FROM wh_orders;',
    ].join('\n'),
    expectedQuery: `SELECT
  customer_id,
  ROUND(SUM(net_amount), 2) AS total_2026_spend
FROM wh_orders
WHERE order_ts >= '2026-01-01 00:00:00'
  AND order_ts < '2027-01-01 00:00:00'
GROUP BY customer_id
ORDER BY total_2026_spend DESC, customer_id ASC;`,
    cases: [
      {
        label: 'Happy Path',
        description: 'Filters strictly calendar year 2026 using sargable range bounds.',
        tableName: 'wh_orders',
        orderSensitive: true,
        rows: [
          [1, 10, '2026-01-15 10:00:00', 100.0],
          [2, 10, '2026-06-20 12:00:00', 250.0],
          [3, 20, '2025-12-31 23:59:59', 999.0],
        ],
      },
      {
        label: 'Scale/Tie',
        description: 'Multi-customer ranking with exact boundary on 2026-01-01 and 2027-01-01.',
        tableName: 'wh_orders',
        orderSensitive: true,
        rows: [
          [1, 1, '2026-01-01 00:00:00', 50.0],
          [2, 2, '2026-12-31 23:59:59', 50.0],
          [3, 2, '2027-01-01 00:00:00', 999.0],
        ],
      },
      {
        label: 'Edge Cases',
        description: 'Zero rows inside 2026 returns empty result set.',
        tableName: 'wh_orders',
        orderSensitive: true,
        rows: [[1, 1, '2025-05-01 00:00:00', 100.0]],
      },
    ],
  },
];
