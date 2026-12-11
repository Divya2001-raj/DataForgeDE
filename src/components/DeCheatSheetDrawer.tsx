import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BookOpen, Code2, Copy, Check, Database, Layers, Sparkles, Terminal, X } from 'lucide-react';

interface DeCheatSheetDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onAskAgent: (prompt: string) => void;
}

interface CheatSheetCategory {
  id: 'sql' | 'python' | 'pyspark' | 'modeling' | 'bigquery';
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  items: Array<{
    title: string;
    syntax: string;
    whenToUse: string;
    trap: string;
  }>;
}

const CHEAT_SHEET_CATEGORIES: CheatSheetCategory[] = [
  {
    id: 'sql',
    label: 'SQL Windows',
    icon: Database,
    items: [
      {
        title: 'ROW_NUMBER / DENSE_RANK Top-N Per Group',
        syntax: `SELECT user_id, event_ts, amount
FROM (
  SELECT *,
    DENSE_RANK() OVER (
      PARTITION BY dept_id
      ORDER BY salary DESC
    ) AS rnk
  FROM employees
) t
WHERE rnk <= 3;`,
        whenToUse: 'Top-K per category, deduplicating latest snapshot per key, or ranking ties.',
        trap: 'Filter window aliases in an outer CTE/subquery (or QUALIFY in BigQuery/Snowflake) — never inside WHERE.',
      },
      {
        title: 'LAG / LEAD Sessionization & Streaks',
        syntax: `WITH gaps AS (
  SELECT user_id, event_ts,
    CASE WHEN (strftime('%s', event_ts) - strftime('%s',
      LAG(event_ts) OVER (PARTITION BY user_id ORDER BY event_ts)
    )) > 1800 THEN 1 ELSE 0 END AS is_new_session
  FROM events
)
SELECT *, SUM(is_new_session) OVER (
  PARTITION BY user_id ORDER BY event_ts
) AS session_seq FROM gaps;`,
        whenToUse: 'Clickstream sessions (30-min idle gap), Islands & Gaps, churn/retention steps.',
        trap: 'Handle NULL on the very first row returned by LAG() using COALESCE or CASE.',
      },
      {
        title: 'Running Total & Moving Window Frame',
        syntax: `SUM(revenue) OVER (
  PARTITION BY region
  ORDER BY order_date
  ROWS BETWEEN 6 PRECEDING AND CURRENT ROW
) AS rolling_7d_rev`,
        whenToUse: '7-day moving averages and cumulative YTD totals.',
        trap: 'Prefer ROWS BETWEEN over default RANGE BETWEEN when duplicate dates exist.',
      },
    ],
  },
  {
    id: 'python',
    label: 'Python & DSA',
    icon: Terminal,
    items: [
      {
        title: 'Streaming Deduplication & Sliding Window',
        syntax: `from collections import defaultdict, deque

seen = set()
window = deque()
for event in stream:
    if event["id"] in seen:
        continue
    seen.add(event["id"])
    window.append(event)
    while window and event["ts"] - window[0]["ts"] > 60:
        window.popleft()`,
        whenToUse: 'O(1) duplicate suppression, rate limiters, and bounded time-window aggregates.',
        trap: 'Never scan a list with `x in list` inside loops; use a set or deque.',
      },
      {
        title: 'Safe JSON Flattening & Null Coalescing',
        syntax: `def safe_float(val, default=0.0):
    try:
        return float(val) if val is not None else default
    except (TypeError, ValueError):
        return default`,
        whenToUse: 'Parsing nested API payloads, schema-on-read events, and dirty numeric strings.',
        trap: 'Do not test truthiness (`if val:`) when `0` or `0.0` is a valid numeric value.',
      },
    ],
  },
  {
    id: 'pyspark',
    label: 'PySpark & Skew',
    icon: Code2,
    items: [
      {
        title: 'Broadcast Join & Skew Salting Pattern',
        syntax: `from pyspark.sql import functions as F

# 1. Small dimension (< 10-100 MB) -> Broadcast
joined = fact.join(F.broadcast(dim), "store_id", "left")

# 2. Extreme skew -> Salting + Explode
salted_fact = fact.withColumn("salt", (F.rand() * 10).cast("int"))
salted_dim = dim.withColumn("salt", F.explode(F.sequence(F.lit(0), F.lit(9))))
res = salted_fact.join(salted_dim, ["hot_key", "salt"])`,
        whenToUse: 'Resolving 99% single-task stragglers and shuffle OOM errors.',
        trap: 'Never use count().collect() in hot paths; avoid Python UDFs where Spark built-ins work.',
      },
    ],
  },
  {
    id: 'modeling',
    label: 'Kimball & SCD2',
    icon: Layers,
    items: [
      {
        title: 'SCD Type 2 Temporal Range Join',
        syntax: `SELECT f.order_id, f.amount, d.tier AS tier_at_order_time
FROM fact_orders f
JOIN dim_customer_scd2 d
  ON f.customer_nk = d.customer_nk
 AND f.order_ts >= d.effective_from
 AND f.order_ts < COALESCE(d.effective_to, TIMESTAMP '9999-12-31');`,
        whenToUse: 'As-of historical joins matching facts to the exact dimension version active at event time.',
        trap: 'Always declare grain first; use half-open `[from, to)` intervals so midnight boundaries never double-match.',
      },
    ],
  },
  {
    id: 'bigquery',
    label: 'BigQuery & dbt',
    icon: Sparkles,
    items: [
      {
        title: 'Sargable Partition Pruning & dbt insert_overwrite',
        syntax: `-- BigQuery: keep partition column unwrapped for pruning
WHERE event_ts >= TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 7 DAY)

-- dbt BigQuery config:
{{ config(
  materialized='incremental',
  incremental_strategy='insert_overwrite',
  partition_by={'field': 'event_date', 'data_type': 'date'},
  cluster_by=['tenant_id', 'country_code']
) }}`,
        whenToUse: 'Cutting warehouse byte scans and guaranteeing idempotent partition backfills.',
        trap: 'Wrapping partitioned columns like `DATE(event_ts) = ...` can disable partition pruning.',
      },
    ],
  },
];

export const DeCheatSheetDrawer: React.FC<DeCheatSheetDrawerProps> = ({
  isOpen,
  onClose,
  onAskAgent,
}) => {
  const [activeCat, setActiveCat] = useState<CheatSheetCategory['id']>('sql');
  const [copiedIdx, setCopiedIdx] = useState<string | null>(null);

  const currentCategory =
    CHEAT_SHEET_CATEGORIES.find((c) => c.id === activeCat) || CHEAT_SHEET_CATEGORIES[0];

  const handleCopy = (id: string, text: string) => {
    try {
      navigator.clipboard?.writeText(text);
      setCopiedIdx(id);
      window.setTimeout(() => setCopiedIdx(null), 1500);
    } catch {
      // ignore clipboard permissions error
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[2px]"
          onClick={onClose}
        >
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl h-full bg-canvas border-l border-subtle flex flex-col shadow-2xl"
          >
            <div className="px-5 py-4 border-b border-subtle flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-accent/15 text-accent flex items-center justify-center shrink-0">
                  <BookOpen className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <h2 className="font-display text-base font-extrabold text-primary truncate">
                    Data Engineering Syntax Cheat Sheet
                  </h2>
                  <p className="text-[11px] text-muted truncate">
                    Quick reference for SQL Windows, Python/DSA, PySpark, Kimball SCD2 &amp; BigQuery
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close DE Cheat Sheet"
                className="clay-pill p-2 text-muted hover:text-primary cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-5 py-3 border-b border-subtle flex flex-wrap items-center gap-1.5">
              {CHEAT_SHEET_CATEGORIES.map((cat) => {
                const Icon = cat.icon;
                const active = cat.id === currentCategory.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCat(cat.id)}
                    className={`px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                      active ? 'clay-btn-coral' : 'clay-pill text-primary'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{cat.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
              {currentCategory.items.map((item, idx) => {
                const copyKey = `${currentCategory.id}-${idx}`;
                const copied = copiedIdx === copyKey;
                return (
                  <div key={copyKey} className="clay-card p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-sm font-extrabold text-primary">
                        {item.title}
                      </h3>
                      <button
                        type="button"
                        onClick={() => handleCopy(copyKey, item.syntax)}
                        className="clay-pill px-2.5 py-1 text-[11px] font-bold text-primary inline-flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        {copied ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3 text-accent" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>

                    <pre className="p-3 rounded-xl bg-editor border border-subtle font-mono text-[11px] text-primary overflow-x-auto leading-relaxed">
                      <code>{item.syntax}</code>
                    </pre>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      <div className="clay-inset p-2.5">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-accent">
                          When To Use
                        </div>
                        <p className="text-[11.5px] text-primary mt-0.5 leading-relaxed">
                          {item.whenToUse}
                        </p>
                      </div>
                      <div className="clay-inset p-2.5">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                          Watch Out
                        </div>
                        <p className="text-[11.5px] text-primary mt-0.5 leading-relaxed">
                          {item.trap}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="px-5 py-3 border-t border-subtle flex items-center justify-between gap-3">
              <span className="text-[11px] text-muted">
                Need a custom walkthrough on {currentCategory.label}?
              </span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onAskAgent(
                    `Give me a quick 3-bullet interview drill and common pitfalls for ${currentCategory.label}.`
                  );
                }}
                className="clay-btn-coral px-3.5 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Ask AI Copilot</span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
