export interface StudyGuideTermDetail {
  term: string;
  category: string;
  plainMeaning: string;
  howToUse: string;
  whatItIs?: string;
  whyUsed?: string;
  whatIsUsed?: string;
  howUsed?: string;
  whereUsed?: string;
  tradeOff?: string;
}

export interface StudyGuideGlossaryEntry extends StudyGuideTermDetail {
  id: string;
  keywords: string[];
}

export interface StudyGuideMiniTable {
  columns: string[];
  rows: string[][];
}

export interface SelfContainedStudyGuide {
  id: string;
  kind: 'track' | 'problem';
  badgeLabel: string;
  title: string;
  subtitle: string;
  bigPicture: {
    summary: string;
    whyItMatters: string;
    coreMentalModel: string;
  };
  glossaryTerms: StudyGuideTermDetail[];
  stepByStep: {
    intro: string;
    steps: Array<{
      title: string;
      detail: string;
    }>;
    patternTitle: string;
    patternCode: string;
  };
  workedExample: {
    title: string;
    scenario: string;
    inputLabel: string;
    inputTable?: StudyGuideMiniTable;
    inputText?: string;
    traceSteps: string[];
    outputLabel: string;
    outputTable?: StudyGuideMiniTable;
    outputText?: string;
    takeaway: string;
  };
  edgeCases: Array<{
    caseTitle: string;
    whyItBreaks: string;
    exactRule: string;
  }>;
}

export function resolveFiveDimensions(item: StudyGuideTermDetail): Required<
  Pick<
    StudyGuideTermDetail,
    'whatItIs' | 'whyUsed' | 'whatIsUsed' | 'howUsed' | 'whereUsed' | 'tradeOff'
  >
> {
  return {
    whatItIs: item.whatItIs || item.plainMeaning,
    whyUsed:
      item.whyUsed ||
      `Solves correctness, scalability, or clarity challenges in ${item.category} workflows.`,
    whatIsUsed: item.whatIsUsed || item.term,
    howUsed: item.howUsed || item.howToUse,
    whereUsed:
      item.whereUsed ||
      `Production ${item.category} pipelines, analytical queries, and technical interview rounds.`,
    tradeOff:
      item.tradeOff ||
      'Verify input cardinality, nullability, and memory/compute constraints before applying blindly.',
  };
}

export const STUDY_GUIDE_GLOSSARY: StudyGuideGlossaryEntry[] = [
  // ================= SQL CLAUSES & FUNCTIONS =================
  {
    id: 'partition-by',
    term: 'PARTITION BY (Window Clause)',
    category: 'SQL Window Function',
    plainMeaning:
      'Splits rows into independent groups (one per key, such as per user_id or campaign_id) before running a window calculation—without collapsing rows like GROUP BY does.',
    howToUse:
      'Put your entity key inside OVER (PARTITION BY entity_id ORDER BY ts). Leaving PARTITION BY empty processes the entire table as one global window.',
    whatItIs:
      'A window specification clause inside OVER (...) that groups rows by key while keeping every individual input row intact in the output.',
    whyUsed:
      'Lets you compute per-user ranks, running totals, and previous-event lags alongside row-level details without expensive self-joins.',
    whatIsUsed: 'SQL `OVER (PARTITION BY col_a, col_b ...)` inside SELECT or QUALIFY.',
    howUsed:
      'Identify the entity boundary ("per user", "per store") and place those key columns inside `PARTITION BY`.',
    whereUsed:
      'Analytical reporting, sessionization, deduplication, and cohort queries in BigQuery, Snowflake, Postgres, and Spark SQL.',
    tradeOff:
      'Omitting PARTITION BY forces all rows onto one partition (single-node bottleneck in distributed engines).',
    keywords: ['partition by', 'window', 'over (', 'over(', 'session', 'streak', 'running', 'rank'],
  },
  {
    id: 'order-by-window',
    term: 'ORDER BY inside OVER (...)',
    category: 'SQL Window Function',
    plainMeaning:
      'Sets the sequence in which rows are processed inside each partition for LAG(), LEAD(), ROW_NUMBER(), and cumulative aggregates.',
    howToUse:
      'Always add a deterministic tie-breaker (e.g., ORDER BY event_ts ASC, event_id ASC) whenever two events can share the same timestamp.',
    whatItIs:
      'The intra-partition sorting directive inside a window function’s OVER (...) clause.',
    whyUsed:
      'Defines chronological or metric ranking order so sequence-dependent functions produce deterministic, reproducible results.',
    whatIsUsed: 'SQL `ORDER BY sort_col ASC|DESC, tie_breaker_col ASC` inside `OVER (...)`.',
    howUsed:
      'Sort by timestamp or score first, then append a unique primary key (`event_id`, `id`) to eliminate non-deterministic ties.',
    whereUsed:
      'Latest-record deduplication, running sums, funnel ordering, and top-N leaderboards.',
    tradeOff:
      'Adding ORDER BY inside OVER(...) switches the default frame from the entire partition to `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`.',
    keywords: ['order by', 'over (', 'over(', 'lag(', 'lead(', 'row_number', 'running', 'rolling', 'rank('],
  },
  {
    id: 'rows-vs-range',
    term: 'ROWS BETWEEN vs RANGE BETWEEN',
    category: 'SQL Window Frame',
    plainMeaning:
      'Controls which neighbor rows enter a rolling aggregate. ROWS counts exact physical rows; RANGE groups logical value/time intervals and bundles duplicate sort keys together.',
    howToUse:
      'Use ROWS BETWEEN 6 PRECEDING AND CURRENT ROW for 7-row windows; append ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING for LAST_VALUE().',
    whatItIs:
      'Window frame bounds defining the sliding subset of rows relative to the current row inside a partition.',
    whyUsed:
      'Prevents silent rolling-sum bugs on duplicate dates and stops LAST_VALUE() from returning only the current row.',
    whatIsUsed:
      '`ROWS BETWEEN ... AND ...` (physical offset) or `RANGE BETWEEN ... AND ...` (logical interval).',
    howUsed:
      'Specify explicit start and end bounds (e.g., `6 PRECEDING AND CURRENT ROW` or `UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING`).',
    whereUsed:
      '7-day moving averages, rolling churn metrics, cumulative LTV, and first/last touch attribution.',
    tradeOff:
      'RANGE bundles tied ORDER BY values together even if you only wanted 1 previous physical row; ROWS assumes no missing calendar dates unless you left-join a date spine.',
    keywords: ['rows between', 'range between', 'rolling', 'moving', 'last_value', 'first_value', 'unbounded', 'preceding', 'following'],
  },
  {
    id: 'lag-lead',
    term: 'LAG() & LEAD()',
    category: 'SQL Window Function',
    plainMeaning:
      'LAG(col, 1) fetches the previous row’s value inside the partition without a self-join; LEAD(col, 1) fetches the next row’s value.',
    howToUse:
      'Use LAG(event_ts) for inactivity gaps or state transitions, and handle the NULL produced on the first/last row of each partition.',
    whatItIs:
      'Navigational SQL window functions that read column values from an earlier or later row in the same ordered partition.',
    whyUsed:
      'Eliminates costly O(N^2) or self-join lookups when comparing consecutive events, price changes, or time deltas.',
    whatIsUsed: '`LAG(expr, offset, default) OVER (...)` and `LEAD(expr, offset, default) OVER (...)`.',
    howUsed:
      'Partition by entity, order chronologically with a tie-breaker, and check `prev_val IS NULL` or supply a default third argument.',
    whereUsed:
      'Clickstream sessionization (30-minute gaps), consecutive streak detection, and day-over-day growth deltas.',
    tradeOff:
      'First row in each partition returns NULL for LAG (last row returns NULL for LEAD); forgetting this drops initial events when filtering deltas.',
    keywords: ['lag(', 'lead(', 'previous', 'consecutive', 'streak', 'session', 'gap', 'running difference'],
  },
  {
    id: 'row-number-rank-dense',
    term: 'ROW_NUMBER() vs RANK() vs DENSE_RANK()',
    category: 'SQL Ranking Function',
    plainMeaning:
      'Assigns integer ranks per partition: ROW_NUMBER() gives unique 1,2,3,4; RANK() ties 1,1 then skips to 3; DENSE_RANK() ties 1,1 then continues at 2.',
    howToUse:
      'Use ROW_NUMBER() = 1 for deterministic deduplication; use DENSE_RANK() <= 3 for "Top 3 distinct salaries/scores per group".',
    whatItIs:
      'Three SQL window ranking functions differing strictly in how they number tied rows.',
    whyUsed:
      'Lets you express exact deduplication (pick 1 winner) versus tie-preserving leaderboards without ambiguity.',
    whatIsUsed: '`ROW_NUMBER()`, `RANK()`, `DENSE_RANK()` combined with `OVER (PARTITION BY ... ORDER BY ...)`.',
    howUsed:
      'Choose `ROW_NUMBER()` when output must have 1 row per key; choose `DENSE_RANK()` when tied scores share a top-K cutoff.',
    whereUsed:
      'CDC latest-record deduplication, Top-N products per category, and compensation percentiles.',
    tradeOff:
      'Using ROW_NUMBER() without a deterministic tie-breaker produces arbitrary winners across distributed runs.',
    keywords: ['row_number', 'dense_rank', 'rank(', 'top-k', 'top 3', 'dedup', 'latest', 'tie'],
  },
  {
    id: 'qualify-clause',
    term: 'QUALIFY Clause',
    category: 'Analytical SQL (BigQuery / Snowflake / DuckDB)',
    plainMeaning:
      'Filters window function results directly inside the same SELECT block—just like HAVING filters GROUP BY aggregates.',
    howToUse:
      'Write `SELECT ... FROM events QUALIFY ROW_NUMBER() OVER (...) = 1`. Use a CTE + `WHERE rn = 1` in SQLite/Postgres.',
    whatItIs:
      'A post-window filtering clause evaluated after window functions execute in modern analytical warehouses.',
    whyUsed:
      'Removes boilerplate wrapper CTEs when filtering on ROW_NUMBER(), RANK(), or LAG() results.',
    whatIsUsed: '`QUALIFY <window_predicate>` in BigQuery, Snowflake, Databricks SQL, and DuckDB.',
    howUsed:
      'Place window filter directly in `QUALIFY` at the end of SELECT; rewrite as a CTE when targeting SQLite/PostgreSQL.',
    whereUsed:
      'Warehouse deduplication scripts, dbt incremental models, and Top-N analytical queries.',
    tradeOff:
      'Not supported in ANSI SQLite or PostgreSQL—always keep the CTE + WHERE pattern ready for portable SQL tests.',
    keywords: ['qualify'],
  },
  {
    id: 'coalesce-nullif',
    term: 'COALESCE() & NULLIF()',
    category: 'SQL NULL-Safety',
    plainMeaning:
      'COALESCE(a, b) returns the first non-NULL value; NULLIF(x, 0) turns 0 into NULL so dividing by x returns NULL instead of crashing.',
    howToUse:
      'Wrap denominators in `NULLIF(SUM(denom), 0)` and multiply numerators by `100.0` (float) to avoid integer truncation.',
    whatItIs:
      'Standard SQL NULL-handling scalar functions for fallback substitution and safe zero-division guarding.',
    whyUsed:
      'Prevents pipeline crashes on zero denominators and replaces missing outer-join counts with deterministic `0` values.',
    whatIsUsed: '`COALESCE(expr, 0)` and `NULLIF(denominator, 0)` paired with float literal `1.0` or `100.0`.',
    howUsed:
      'Write `ROUND(100.0 * COALESCE(SUM(clicks), 0) / NULLIF(SUM(imps), 0), 2)`.',
    whereUsed:
      'CTR/conversion metrics, SLI dashboards, outer-join aggregations, and financial ratios.',
    tradeOff:
      'Wrapping an indexed/clustered column inside `COALESCE(col, ...)` inside a WHERE clause can block partition pruning.',
    keywords: ['coalesce(', 'nullif(', 'nullif', 'zero division', 'integer division', 'ctr'],
  },
  {
    id: 'left-join-on-vs-where',
    term: 'LEFT JOIN Filter Placement (ON vs WHERE)',
    category: 'SQL Join Semantics',
    plainMeaning:
      'Filtering the optional right table in WHERE deletes unmatched NULL rows and silently turns a LEFT JOIN into an INNER JOIN.',
    howToUse:
      'Place right-table filters inside the `ON` clause (`ON a.id = b.id AND b.status = "COMPLETED"`) or pre-filter inside a CTE.',
    whatItIs:
      'SQL logical execution ordering rule between outer join matching (`ON`) and post-join row filtering (`WHERE`).',
    whyUsed:
      'Preserves zero-activity entities (e.g., zones with 0 completed trips or campaigns with 0 clicks) accurately.',
    whatIsUsed: '`LEFT JOIN tbl ON join_key AND right_filter` or pre-filtered CTE + `LEFT JOIN`.',
    howUsed:
      'Keep left-table filters in `WHERE`, and put right-table status/date predicates in `ON` or a dedicated right CTE.',
    whereUsed:
      'Retention cohorts, zero-revenue audits, funnel drop-off reports, and completeness checks.',
    tradeOff:
      'Putting left-table filters inside `ON` does NOT drop left rows—only right-table filters belong in `ON`.',
    keywords: ['left join', 'outer join', 'zero-impression', 'zero completed', 'preserve', 'unmatched'],
  },
  {
    id: 'not-exists-vs-not-in',
    term: 'NOT EXISTS vs NOT IN (Three-Valued NULL Logic)',
    category: 'SQL Anti-Join',
    plainMeaning:
      'If a subquery inside NOT IN returns even one NULL, SQL evaluates every comparison to UNKNOWN and silently returns 0 rows.',
    howToUse:
      'Always write `WHERE NOT EXISTS (SELECT 1 FROM sub WHERE sub.id = main.id)` or `LEFT JOIN ... WHERE sub.id IS NULL`.',
    whatItIs:
      'Anti-join patterns for finding rows in Table A that have no matching row in Table B.',
    whyUsed:
      'Eliminates catastrophic empty-result bugs caused by nullable foreign keys in real production data.',
    whatIsUsed: 'Correlated `NOT EXISTS (SELECT 1 ...)` or `LEFT JOIN ... IS NULL` anti-join.',
    howUsed:
      'Correlate outer and inner keys inside `NOT EXISTS` so NULLs in unrelated rows never poison the predicate.',
    whereUsed:
      'Missing-event detection, churned users, unbilled orders, and orphan-key audits.',
    tradeOff:
      '`NOT IN (subquery)` is only safe if the subquery explicitly includes `WHERE col IS NOT NULL`.',
    keywords: ['not exists', 'not in (', 'not in(', 'anti-join', 'three-valued'],
  },
  {
    id: 'cte-with-recursive',
    term: 'CTE (WITH Clause) & Recursive CTE',
    category: 'SQL Query Structure',
    plainMeaning:
      'A CTE names an intermediate query block for readability; a Recursive CTE iterates until a termination guard is met to walk trees or date spines.',
    howToUse:
      'Decompose pipelines into staged CTEs (`dedup -> agg -> join`). In recursive CTEs, always pair anchor `UNION ALL` recursive step with a max-depth guard.',
    whatItIs:
      'Named temporary query blocks (`WITH name AS (...)`) and self-referencing iterative queries (`WITH RECURSIVE`).',
    whyUsed:
      'Replaces deeply nested subqueries with readable stages and enables graph/hierarchy/date-spine generation inside pure SQL.',
    whatIsUsed: '`WITH cte_name AS (...)` and `WITH RECURSIVE tree AS (anchor UNION ALL step)`.',
    howUsed:
      'Keep each CTE focused on one grain/step; always bound recursive CTE depth or use `UNION` if cycles are possible.',
    whereUsed:
      'Org-chart rollups, BOM trees, calendar date spines, and multi-stage analytical pipelines.',
    tradeOff:
      'Overusing dozens of un-materialized CTEs without filtering early can cause repeated scans in engines that inline CTEs.',
    keywords: ['with ', 'cte', 'ctes', 'recursive', 'hierarchy', 'spine', 'split', 'multi-step'],
  },
  {
    id: 'unnest-array-agg',
    term: 'UNNEST() / explode() & ARRAY_AGG()',
    category: 'Nested & Repeated Data',
    plainMeaning:
      'UNNEST / explode flattens array elements into separate rows; ARRAY_AGG packs multiple rows back into an ordered array.',
    howToUse:
      'Use `LEFT JOIN UNNEST(arr)` (BigQuery) or `explode_outer()` (PySpark) to avoid silently dropping parent rows with empty arrays.',
    whatItIs:
      'Array flattening and array aggregation operators for nested/semi-structured schemas.',
    whyUsed:
      'Avoids expensive joins on normalized bridge tables while still supporting element-level SQL analysis.',
    whatIsUsed: '`LEFT JOIN UNNEST(...)`, `json_each(...)` (SQLite), `F.explode_outer(...)` (PySpark), `ARRAY_AGG(...)`.',
    howUsed:
      'Pre-aggregate or track parent primary keys when unnesting so parent revenue/totals are never double-counted.',
    whereUsed:
      'E-commerce order line items, clickstream event parameters, and BigQuery repeated STRUCT tables.',
    tradeOff:
      '`CROSS JOIN UNNEST(tags)` drops any order whose `tags` array is `[]` or `NULL`.',
    keywords: ['unnest', 'array', 'struct', 'explode', 'posexplode', 'nested', 'flatten'],
  },
  {
    id: 'merge-upsert',
    term: 'MERGE INTO (Idempotent Upsert)',
    category: 'Warehouse & Lakehouse DML',
    plainMeaning:
      'Atomically compares staged rows against a target table: updates matched keys and inserts unmatched keys in one idempotent operation.',
    howToUse:
      'Deduplicate staging rows on the primary key BEFORE MERGE, and add a partition filter on the target `ON` condition.',
    whatItIs:
      'Atomic SQL Data Manipulation command combining conditional UPDATE, INSERT, and DELETE in one pass.',
    whyUsed:
      'Guarantees safe pipeline retries (idempotency) without producing duplicate records when CDC batches replay.',
    whatIsUsed: '`MERGE INTO target t USING deduped_src s ON t.id = s.id AND t.dt >= ... WHEN MATCHED ... WHEN NOT MATCHED ...`.',
    howUsed:
      'Deduplicate staging (`ROW_NUMBER() = 1`) first so duplicate source keys never throw cardinality errors.',
    whereUsed:
      'CDC ingestion, SCD Type 1/2 warehouse loads, Delta Lake / Iceberg upserts, and BigQuery incremental tables.',
    tradeOff:
      'Running MERGE without a partition predicate on the target scans the entire multi-TB target table on every batch.',
    keywords: ['merge', 'upsert', 'idempotent', 'cdc', 'dedup', 'slowly changing'],
  },
  {
    id: 'ratio-of-sums',
    term: 'Ratio-of-Sums vs Average-of-Ratios',
    category: 'Metrics & Data Quality',
    plainMeaning:
      'Averaging pre-computed percentages gives equal weight to tiny and huge batches. Ratio-of-sums totals numerators and denominators first, then divides once.',
    howToUse:
      'Write `SUM(valid_tiles) * 100.0 / NULLIF(SUM(expected_tiles), 0)` instead of `AVG(pct)`.',
    whatItIs:
      'Weighted aggregation principle ensuring additive accuracy across varying group sizes.',
    whyUsed:
      'Prevents Simpson’s paradox and skewed SLIs when batch volumes vary from 10 rows to 10 million rows.',
    whatIsUsed: '`100.0 * SUM(numerator) / NULLIF(SUM(denominator), 0)`.',
    howUsed:
      'Never store pre-divided percentages as additive Fact measures; store raw numerator & denominator counts and divide at query time.',
    whereUsed:
      'CTR/conversion rollups, pipeline completeness SLIs, SLA reliability reporting, and Kimball Fact tables.',
    tradeOff:
      'Slightly more verbose SQL than `AVG(rate)`, but mathematically mandatory for accurate rollups.',
    keywords: ['completeness', 'anomaly', 'ctr', 'pct', 'weighted', 'ratio', 'sli', 'sla', 'tiles'],
  },

  // ================= PYSPARK & DISTRIBUTED COMPUTE (SEPARATE GRANULAR CARDS) =================
  {
    id: 'broadcast-join',
    term: 'Broadcast Join (Broadcast Hash Join)',
    category: 'PySpark & Distributed Compute',
    plainMeaning:
      'Copies a small dimension table (< ~10–100MB) into every executor’s RAM so the huge fact table joins locally with zero network shuffle.',
    howToUse:
      'Wrap the small DataFrame in `F.broadcast(dim_df)` before `.join(...)` and verify the table fits comfortably within executor memory.',
    whatItIs:
      'A distributed join strategy where Spark sends a complete read-only copy of the smaller DataFrame from the Driver to all Worker Executors.',
    whyUsed:
      'Eliminates the expensive all-to-all network shuffle and external sort of both tables required by a Sort-Merge Join—often speeding up joins by 10x–50x and bypassing skew on the small side.',
    whatIsUsed:
      '`pyspark.sql.functions.broadcast(small_df)` (or SQL hint `/*+ BROADCAST(dim) */`) and `spark.sql.autoBroadcastJoinThreshold`.',
    howUsed:
      'Join `large_fact.join(F.broadcast(small_dim), on="key", how="left")` when `small_dim` is compact (ideally filtered/projected first).',
    whereUsed:
      'Enriching multi-TB event/clickstream facts with lookup tables (country codes, zone metadata, small user/product dimensions) in Spark & Databricks.',
    tradeOff:
      'Never broadcast a large or unbounded growing table—if serialized size exceeds Driver/Executor RAM (`spark.driver.maxResultSize` / executor heap), the job crashes with `OutOfMemoryError`.',
    keywords: ['broadcast', 'broadcast(', 'f.broadcast', 'autobroadcastjointhreshold', 'map-side', 'hash join', 'small table'],
  },
  {
    id: 'key-skew',
    term: 'Key Skew (Data Skew & Straggler Tasks)',
    category: 'PySpark & Distributed Compute',
    plainMeaning:
      'Occurs when one hot join/group key (like NULL, `-1`, or a massive merchant) sends 40–90% of rows to a single executor task while 199 other tasks finish fast and sit idle.',
    howToUse:
      'Inspect Spark UI Stage details: if Max task time >> 10x Median task time and Shuffle Read/Spill spikes on 1 task, isolate NULLs or apply Salting / AQE skew join.',
    whatItIs:
      'Severe imbalance in hash-partitioned data volume across Spark tasks caused by skewed key distributions.',
    whyUsed:
      'Understanding and diagnosing Key Skew is how Data Engineers fix 2-hour straggler stages, disk spills, and executor OOM crashes.',
    whatIsUsed:
      'Spark UI Stage Task Metrics (Max vs Median Duration, Shuffle Read, Disk Spill), key frequency profiling (`groupBy(key).count()`), and `NULL` isolation.',
    howUsed:
      'Profile top keys first; filter/separate `NULL` or sentinel keys before joining, enable AQE skew handling, or salt hot keys.',
    whereUsed:
      'Large `groupBy`, `join`, and `Window.partitionBy` stages on real-world user/merchant/bot/geo-cell datasets in PySpark & BigQuery.',
    tradeOff:
      'Simply adding more executors or increasing `spark.sql.shuffle.partitions` does NOT fix single-key skew because hash partitioning still routes all identical keys to 1 partition.',
    keywords: ['skew', 'skewed', 'skewing', 'skewness', 'key skew', 'data skew', 'straggler', 'hot key', 'null key', 'imbalance'],
  },
  {
    id: 'salting',
    term: 'Salting (Key Salting & Two-Stage Aggregation)',
    category: 'PySpark & Distributed Compute',
    plainMeaning:
      'Appends a random bucket `0..K-1` to hot keys to shatter a single giant partition across K executors—then merges partial results or explodes the matching small table.',
    howToUse:
      'For aggregations: Stage 1 groups by `(key, salt)` for partial aggregates; Stage 2 strips `salt` and sums partials. For joins: salt the skewed side `0..K-1` and `explode(array(0..K-1))` the small side.',
    whatItIs:
      'A deterministic key-splitting technique that artificially multiplies key cardinality so Spark’s hash partitioner distributes hot keys evenly.',
    whyUsed:
      'Breaks single-partition straggler bottlenecks and OOM disk spills when Broadcast Join isn’t possible (both tables are huge) or during skewed `groupBy` / `Window` operations.',
    whatIsUsed:
      '`F.floor(F.rand() * K)` (random salt), `F.explode(F.array([F.lit(i) for i in range(K)]))`, and Two-Stage partial `agg()` -> final `agg()`.',
    howUsed:
      '1) Filter/handle NULL keys safely, 2) Append `salt = (rand() * K).cast("int")` to skewed rows, 3) Aggregate partial sums/counts per `(key, salt)`, 4) Re-aggregate by `key` alone.',
    whereUsed:
      'High-skew `COUNT` / `SUM` aggregations, giant fact-to-fact joins (e.g. bot/guest IDs, mega-merchants, city-center H3 cells) in PySpark and Dataflow.',
    tradeOff:
      'Exploding the non-skewed join table by factor `K` increases its size `K` times—only salt the identified hot keys (hybrid selective salting) when the right table is also large.',
    keywords: ['salt', 'salted', 'salting', 'salt bucket', 'salt bucketing', 'two-stage', 'partial', 'skew'],
  },
  {
    id: 'aqe-spill',
    term: 'Adaptive Query Execution (AQE) & Disk Spill',
    category: 'PySpark & Distributed Compute',
    plainMeaning:
      'When partition buffers exceed executor RAM, Spark spills data to local SSD/disk (10x–100x slower). AQE inspects runtime shuffle sizes to coalesce tiny partitions, switch to Broadcast Joins, and split skewed partitions automatically.',
    howToUse:
      'Keep `spark.sql.adaptive.enabled = true`, `skewJoin.enabled = true`, and `coalescePartitions.enabled = true` on Spark 3.x+.',
    whatItIs:
      'Runtime query re-optimization framework (AQE) paired with memory-to-disk overflow handling (Spill).',
    whyUsed:
      'Prevents static shuffle plans from exploding into OOMs or thousands of tiny output files when real data volumes fluctuate.',
    whatIsUsed:
      '`spark.sql.adaptive.enabled`, `spark.sql.adaptive.skewJoin.enabled`, `spark.sql.adaptive.coalescePartitions.enabled`.',
    howUsed:
      'Enable AQE configs at SparkSession creation and monitor `Memory Bytes Spilled` / `Disk Bytes Spilled` in Spark UI.',
    whereUsed:
      'Spark 3.x / Databricks Runtime / Dataproc production ETL jobs processing variable daily data volumes.',
    tradeOff:
      'AQE only optimizes across shuffle stage boundaries—if custom Python UDFs or single-task skew blow up inside a stage, explicit salting/vectorization is still needed.',
    keywords: ['aqe', 'adaptive query', 'adaptive.enabled', 'spill', 'oom', 'spark ui', 'disk bytes spilled'],
  },
  {
    id: 'shuffle-repartition-coalesce',
    term: 'Shuffle, repartition() vs coalesce() & Narrow vs Wide',
    category: 'PySpark & Distributed Compute',
    plainMeaning:
      'Narrow transforms (`filter`, `withColumn`) stay inside each partition; Wide transforms (`groupBy`, `join`, `repartition`) trigger all-to-all network Shuffles. `coalesce(N)` shrinks partitions without a full shuffle.',
    howToUse:
      'Use `coalesce(N)` ONLY to reduce partition count before writing files (beware upstream narrowing!); use `repartition(N, key)` to evenly redistribute or increase partitions.',
    whatItIs:
      'Spark physical data movement primitives controlling partition boundaries and network I/O.',
    whyUsed:
      'Minimizing wide shuffles cuts pipeline latency and cloud egress/compute cost; choosing `repartition` vs `coalesce` prevents small-file explosions or single-task bottlenecks.',
    whatIsUsed:
      '`df.repartition(n, "key")`, `df.coalesce(n)`, and `spark.sql.shuffle.partitions`.',
    howUsed:
      'Filter early before wide shuffles, avoid Python UDFs (use built-in `F.*` or Pandas Arrow UDFs), and size output partitions (~128MB–1GB Parquet files).',
    whereUsed:
      'Every Spark ETL pipeline tuning stage count, file sizing, and network shuffle overhead.',
    tradeOff:
      'Calling `df.coalesce(1)` right after a heavy `filter` pushes the upstream `filter` computation onto just 1 executor task unless preceded by a stage boundary!',
    keywords: ['shuffle', 'repartition', 'coalesce(', 'narrow', 'wide transformation', 'udf', 'pandas_udf', 'sort-merge'],
  },

  // ================= DATA MODELING & LAKEHOUSE =================
  {
    id: 'scd-type-2',
    term: 'SCD Type 2 (effective_from, effective_to, is_current)',
    category: 'Dimensional Modeling',
    plainMeaning:
      'Preserves full dimension history by closing the old version row (`effective_to`, `is_current = 0`) and inserting a new version row with a new Surrogate Key.',
    howToUse:
      'Join historical facts using `order_ts BETWEEN effective_from AND effective_to`—never `is_current = 1` on historical attribution.',
    whatItIs:
      'Slowly Changing Dimension Type 2 historical versioning schema pattern.',
    whyUsed:
      'Ensures historical revenue, tier, and org-rollup numbers never retroactively rewrite when a customer upgrades or moves.',
    whatIsUsed:
      '`effective_from`, `effective_to` (open-ended `9999-12-31`), `is_current` boolean/int flag, and versioned Surrogate Key (`_sk`).',
    howUsed:
      'Store half-open or non-overlapping validity windows and resolve the active `_sk` during fact loading.',
    whereUsed:
      'Kimball enterprise data warehouses, subscription/tier attribution, and regulated audit ledgers.',
    tradeOff:
      'Increases dimension table row count and requires careful late-arriving dimension backfill logic.',
    keywords: ['scd', 'scd2', 'scd type 2', 'slowly changing', 'effective_from', 'effective_to', 'is_current', 'point-in-time', 'bi-temporal', 'tier', 'history'],
  },
  {
    id: 'surrogate-vs-natural-key',
    term: 'Surrogate Key (SK) vs Natural Key (NK)',
    category: 'Dimensional Modeling',
    plainMeaning:
      'The Natural Key (`customer_id`) repeats across SCD2 versions; the Surrogate Key (`customer_sk`) uniquely identifies ONE historical snapshot row.',
    howToUse:
      'Store the resolved Surrogate Key as the foreign key in Fact tables so BI joins remain fast integer equijoins.',
    whatItIs:
      'Distinction between source-system business identifiers (NK) and warehouse-generated version-unique keys (SK).',
    whyUsed:
      'Decouples warehouse joins from mutable source keys, multi-source ID collisions, and slow BETWEEN date-range joins at BI runtime.',
    whatIsUsed:
      'Monotonic integer or deterministic hash Surrogate Keys (`customer_sk`) alongside source Natural Keys (`customer_id`).',
    howUsed:
      'Lookup `customer_sk` using `event_ts BETWEEN effective_from AND effective_to` once in ETL, then join BI queries on `fact.customer_sk = dim.customer_sk`.',
    whereUsed:
      'Star schemas, Kimball Facts/Dimensions, and multi-ERP consolidated warehouses.',
    tradeOff:
      'Requires an ETL key-lookup step and a dummy `-1 / Unknown` SK row for late-arriving facts.',
    keywords: ['surrogate', 'natural key', 'customer_sk', 'star schema', 'kimball', 'dimension'],
  },
  {
    id: 'grain-fan-out',
    term: 'Atomic Grain & Join Fan-Out',
    category: 'Dimensional Modeling',
    plainMeaning:
      'Grain defines what one row represents. Fan-out occurs when joining a 1-row parent fact to a N-row child table multiplies parent totals by N.',
    howToUse:
      'Lock every Fact table to ONE explicit atomic grain and pre-aggregate any 1:N side inside a CTE before joining.',
    whatItIs:
      'Fundamental dimensional modeling rule governing row uniqueness and metric additivity across joins.',
    whyUsed:
      'Eliminates silent 2x–10x revenue inflation bugs when combining order headers, line items, refunds, and tags.',
    whatIsUsed:
      'Explicit grain declarations, separated Fact tables (`fact_orders` vs `fact_order_items`), and pre-aggregated CTEs.',
    howUsed:
      'Write the grain sentence before DDL; never store order-level shipping fees unallocated inside a line-item fact row.',
    whereUsed:
      'E-commerce, ad-tech, payments ledgers, and multi-fact BI semantic layers.',
    tradeOff:
      'Splitting mixed grains into separate fact tables requires drilled-across CTE joins in BI.',
    keywords: ['grain', 'fan-out', 'double-count', 'fact', 'kimball', 'bridge', 'snapshot', 'ledger'],
  },
  {
    id: 'bridge-table',
    term: 'Bridge Table (Many-to-Many Resolution)',
    category: 'Dimensional Modeling',
    plainMeaning:
      'Resolves M:N relationships (e.g., an order with multiple promo tags) cleanly, often storing `weight_factor` summing to 1.0 to prevent double-counting.',
    howToUse:
      'Set `weight_factor = 1.0 / COUNT(*) OVER (PARTITION BY fact_id)` when weighted additive rollups are needed.',
    whatItIs:
      'Associative linking table placed between a Fact table (or Fact group key) and a multi-valued Dimension.',
    whyUsed:
      'Supports arbitrary numbers of tags/categories/diagnoses per fact without hardcoding N columns or duplicating fact revenue.',
    whatIsUsed: '`bridge_order_tags (tag_group_sk, tag_sk, weight_factor)`.',
    howUsed:
      'Multiply `fact.amount * bridge.weight_factor` for weighted sums, or omit weight when counting distinct `fact_id`s.',
    whereUsed:
      'Multi-attribution marketing, medical claims, product categories, and org-hierarchy flattening.',
    tradeOff:
      'Adds an extra join hop and requires careful documentation so analysts know when to apply `weight_factor`.',
    keywords: ['bridge', 'many-to-many', 'm:n', 'hierarchy', 'flattened'],
  },
  {
    id: 'parquet-columnar',
    term: 'Parquet Row Groups, Column Chunks & Predicate Pushdown',
    category: 'Storage Internals',
    plainMeaning:
      'Parquet stores data column-by-column inside 128–256MB Row Groups with min/max footer stats so engines skip irrelevant blocks and unread columns.',
    howToUse:
      'Sort/cluster on frequently filtered columns before writing, avoid `SELECT *`, and keep WHERE predicates sargable.',
    whatItIs:
      'Columnar binary file layout combining Row Groups, Column Chunks, Dictionary/RLE encoding, and footer statistics.',
    whyUsed:
      'Cuts disk/object-store I/O by 80–99% for analytical queries scanning a few columns across billions of rows.',
    whatIsUsed:
      'Apache Parquet / ORC / BigQuery Capacitor storage, min/max zone maps, Bloom filters, and Projection Pruning.',
    howUsed:
      'Project only needed columns (`SELECT user_id, amount`) and write raw range predicates (`ts >= "..."`).',
    whereUsed:
      'S3/GCS data lakes, Iceberg, Delta Lake, BigQuery, Snowflake, and Spark SQL.',
    tradeOff:
      'Poor fit for single-row OLTP point updates (rewrites entire files unless Deletion Vectors / compaction are used).',
    keywords: ['parquet', 'row group', 'columnar', 'predicate pushdown', 'projection', 'dictionary encoding', 'orc', 'capacitor'],
  },
  {
    id: 'delta-acid-log',
    term: 'Delta Lake _delta_log & Optimistic Concurrency',
    category: 'Lakehouse Storage',
    plainMeaning:
      'Tracks atomic `add`/`remove` Parquet file actions in `_delta_log/*.json` commits so object storage supports ACID transactions and Time Travel.',
    howToUse:
      'Run `OPTIMIZE` to compact small files into ~1GB targets and never run `VACUUM RETAIN 0 HOURS` while readers are active.',
    whatItIs:
      'Transaction-log metadata layer providing ACID isolation and versioned snapshots over immutable object storage.',
    whyUsed:
      'Prevents partial-write corruption, broken concurrent reads, and dirty writes in S3/GCS data lakes.',
    whatIsUsed: '`_delta_log/0000N.json`, periodic Parquet checkpoints, `OPTIMIZE`, and `VACUUM`.',
    howUsed:
      'Commit atomic metadata log entries using conditional put / optimistic conflict checks; compact small streaming files asynchronously.',
    whereUsed:
      'Databricks Lakehouse, Medallion (Bronze/Silver/Gold) tables, and Iceberg/Delta pipelines.',
    tradeOff:
      'Small-file streaming commits bloat `_delta_log` and file listing unless compacted with `OPTIMIZE` + Auto-Compaction.',
    keywords: ['delta', '_delta_log', 'optimistic', 'acid', 'time travel', 'vacuum', 'iceberg', 'checkpoint', 'medallion'],
  },
  {
    id: 'liquid-clustering',
    term: 'Liquid Clustering vs Hive Partitioning + Z-ORDER',
    category: 'Lakehouse Storage',
    plainMeaning:
      'Replaces rigid Hive directory folders with adaptive multi-column Hilbert-curve clustering (`CLUSTER BY`), eliminating tiny-file skew.',
    howToUse:
      'Use Liquid Clustering (`CLUSTER BY (tenant_id, event_date)`) for high-cardinality or evolving filter keys.',
    whatItIs:
      'Adaptive, metadata-managed multi-dimensional data layout that incrementally clusters newly written lakehouse files.',
    whyUsed:
      'Solves Hive partitioning’s "million tiny files" disaster on high-cardinality keys and adapts when query patterns evolve without rewriting history.',
    whatIsUsed: 'Delta Lake `CLUSTER BY (col1, col2)` or Apache Iceberg Hidden Partitioning + Z-Order.',
    howUsed:
      'Specify 1–4 top filter/join columns in `CLUSTER BY` and let incremental `OPTIMIZE` maintain data skipping.',
    whereUsed:
      'Databricks Unity Catalog, Snowflake clustering, BigQuery clustered tables, and Iceberg lakes.',
    tradeOff:
      'Dropping/re-ordering cluster columns still requires incremental `OPTIMIZE` runs to converge older files.',
    keywords: ['liquid clustering', 'z-order', 'hive partition', 'hidden partitioning', 'small file', 'compaction'],
  },
  {
    id: 'deletion-vectors',
    term: 'Deletion Vectors (Merge-on-Read vs Copy-on-Write)',
    category: 'Lakehouse Storage',
    plainMeaning:
      'Records a compressed bitmap sidecar marking deleted row positions so `DELETE`/`MERGE` skips rewriting entire 1GB Parquet files immediately.',
    howToUse:
      'Enable Deletion Vectors on GDPR/CDC-heavy tables and purge deleted rows physically during scheduled `OPTIMIZE` compaction.',
    whatItIs:
      'Merge-on-Read bitmap index tracking invalidated row offsets within immutable Parquet data files.',
    whyUsed:
      'Speeds up row-level `UPDATE`/`DELETE`/`MERGE` mutations by 5x–20x while cutting write amplification.',
    whatIsUsed: '`delta.enableDeletionVectors = true` / Iceberg Positional Delete files.',
    howUsed:
      'Writers emit lightweight delete bitmaps; readers apply anti-mask on scan; periodic `OPTIMIZE` rewrites clean files.',
    whereUsed:
      'GDPR right-to-be-forgotten pipelines, frequent CDC upserts, and Databricks Photon / Iceberg v2.',
    tradeOff:
      'Uncompacted heavy deletes slightly add read-side bitmap overhead until `OPTIMIZE` runs.',
    keywords: ['deletion vector', 'merge-on-read', 'copy-on-write', 'gdpr', 'delete', 'dlt'],
  },

  // ================= SNOWFLAKE & BIGQUERY / CLOUD =================
  {
    id: 'snowflake-micro-partitions',
    term: 'Snowflake Micro-Partitions & Clustering Keys',
    category: 'Cloud Warehouse',
    plainMeaning:
      'Stores data in 50–500MB compressed columnar Micro-Partitions with min/max Cloud Services metadata so raw range filters prune 99% of storage.',
    howToUse:
      'Keep predicates sargable (`ts >= ... AND ts < ...`)—never wrap clustered columns inside `DATE_TRUNC()` or `CAST()`.',
    whatItIs:
      'Snowflake’s immutable, self-describing columnar storage units managed automatically by Cloud Services.',
    whyUsed:
      'Enables sub-second pruning without manual indexes when filter predicates match min/max zone maps.',
    whatIsUsed: '`CLUSTER BY (...)`, `SYSTEM$CLUSTERING_INFORMATION`, and raw range `WHERE` bounds.',
    howUsed:
      'Order cluster columns from lowest to highest cardinality (e.g., `(event_date, tenant_id)`) and write sargable filters.',
    whereUsed:
      'Snowflake multi-TB analytics, Search Optimization Service, and Time Travel / Zero-Copy Clones.',
    tradeOff:
      'Over-clustering high-churn tables burns background Automatic Clustering credits.',
    keywords: ['micro-partition', 'micro-partitions', 'pruning', 'clustering key', 'date_trunc', 'search optimization', 'snowflake', 'time travel', 'zero-copy'],
  },
  {
    id: 'dynamic-tables-vs-streams',
    term: 'Snowflake Dynamic Tables vs Streams + Tasks',
    category: 'Cloud Warehouse',
    plainMeaning:
      'Dynamic Tables refresh declarative SQL DAGs automatically to meet `TARGET_LAG`; Streams + Tasks give imperative CDC control and procedural branching.',
    howToUse:
      'Use Dynamic Tables for declarative SQL transformations; use Streams + Tasks for custom stored procedures or external side effects.',
    whatItIs:
      'Declarative vs imperative incremental pipeline orchestration primitives inside Snowflake.',
    whyUsed:
      'Eliminates external Airflow boilerplate for pure SQL CDC pipelines while preserving imperative control when needed.',
    whatIsUsed: '`CREATE DYNAMIC TABLE ... TARGET_LAG = "5 minutes"` vs `CREATE STREAM` + `CREATE TASK WHEN SYSTEM$STREAM_HAS_DATA(...)`.',
    howUsed:
      'Chain Dynamic Tables with `TARGET_LAG = "DOWNSTREAM"` so intermediate layers only refresh when Gold tables need data.',
    whereUsed:
      'Snowflake continuous Medallion transformations and Snowpipe streaming ingestion.',
    tradeOff:
      'Dynamic Tables restrict non-deterministic SQL constructs; Streams can go stale if unconsumed past `DATA_RETENTION_TIME`.',
    keywords: ['dynamic table', 'dynamic tables', 'stream', 'streams', 'task', 'snowpipe', 'target_lag', 'snowpark'],
  },
  {
    id: 'cortex-ai',
    term: 'Snowflake Cortex AI & Cortex Search',
    category: 'Warehouse GenAI',
    plainMeaning:
      'Serverless SQL LLM and hybrid vector search functions running directly inside Snowflake without exporting governed data externally.',
    howToUse:
      'Pair `PARSE_DOCUMENT` + `CORTEX SEARCH` with Dynamic Tables for RBAC-governed enterprise RAG.',
    whatItIs:
      'In-warehouse managed GenAI inference and hybrid semantic+keyword retrieval engine.',
    whyUsed:
      'Keeps PII/enterprise data inside Snowflake’s security perimeter with zero external vector DB sync pipelines.',
    whatIsUsed: '`SNOWFLAKE.CORTEX.COMPLETE`, `SUMMARIZE`, `EMBED_TEXT_768`, `PARSE_DOCUMENT`, `CREATE CORTEX SEARCH SERVICE`.',
    howUsed:
      'Chunk text into a source table, attach a Cortex Search Service with attribute filters, and query via SQL/REST.',
    whereUsed:
      'Enterprise document Q&A, support-ticket classification, and governed analytics copilots.',
    tradeOff:
      'Token/compute billing scales with prompt size; evaluate batch throughput vs dedicated external model endpoints.',
    keywords: ['cortex', 'parse_document', 'embed_text', 'summarize', 'sentiment'],
  },
  {
    id: 'bigquery-partition-cluster-slots',
    term: 'BigQuery Partitioning, Clustering & Slot Editions',
    category: 'GCP Data Platform',
    plainMeaning:
      'Partitioning slices tables by date/integer for hard byte caps; Clustering sorts blocks inside each slice by up to 4 columns; Slots are rented virtual CPUs.',
    howToUse:
      'Set `require_partition_filter = TRUE`, avoid `SELECT *`, and place top equality/range keys first in `CLUSTER BY`.',
    whatItIs:
      'BigQuery’s physical storage pruning layout (Capacitor) paired with serverless compute allocation (On-Demand vs Capacity Slots).',
    whyUsed:
      'Prevents runaway $500 `SELECT *` On-Demand scans and maximizes Capacitor block skipping under autoscaling Slots.',
    whatIsUsed:
      '`PARTITION BY DATE(event_ts)`, `CLUSTER BY tenant_id, user_id`, `require_partition_filter = TRUE`, `INFORMATION_SCHEMA.JOBS`.',
    howUsed:
      'Audit `total_bytes_billed` and `slot_ms` in `INFORMATION_SCHEMA.JOBS_BY_PROJECT` to tune queries and slot reservations.',
    whereUsed:
      'Google Cloud petabyte analytics, FinOps optimization, BigQuery Omni, and Looker BI backends.',
    tradeOff:
      'Creating >4,000 fine-grained partitions fails limits; use daily partitioning + clustering instead of hourly partitioning.',
    keywords: ['bigquery', 'slot', 'reservation', 'cluster by', 'capacitor', 'bytes_billed', 'finops', 'omni', 'require_partition_filter'],
  },
  {
    id: 'bq-mv-bi-engine',
    term: 'BigQuery Materialized Views & BI Engine RAM Cache',
    category: 'Operational BI Acceleration',
    plainMeaning:
      'Materialized Views pre-aggregate incremental rollups with automatic optimizer rewrite; BI Engine caches hot columns in RAM for <250ms Looker queries.',
    howToUse:
      'Keep MV SQL incremental-eligible (no non-deterministic functions) and verify `bi_engine_mode = FULL` in job stats.',
    whatItIs:
      'Two complementary BigQuery caching & pre-aggregation layers for low-latency dashboards.',
    whyUsed:
      'Slashes Looker dashboard p99 latency from 8 seconds down to <250ms while saving repeated slot scans.',
    whatIsUsed: '`CREATE MATERIALIZED VIEW ... OPTIONS (enable_refresh = true)` and BI Engine Reservations.',
    howUsed:
      'Aggregate high-volume Bronze/Silver tables into an MV and size BI Engine memory to fit curated Gold dashboard columns.',
    whereUsed:
      'Executive Looker/LookML dashboards, MetricFlow semantic layers, and high-concurrency BI.',
    tradeOff:
      'Unsupported SQL functions (complex UDFs, regexes) fall back to `PARTIAL` or `DISABLED` BI Engine mode unless pre-computed in Gold.',
    keywords: ['materialized view', 'bi engine', 'looker', 'lookml', 'semantic layer', 'dashboard', 'metricflow'],
  },

  // ================= PYTHON & DSA CONSTRUCTS =================
  {
    id: 'python-generators',
    term: 'Generators & yield (O(1) Streaming Memory)',
    category: 'Python Data Pipelines',
    plainMeaning:
      'Produces one parsed record at a time lazily via `yield`, processing 50GB files in constant O(1) RAM instead of materializing huge lists.',
    howToUse:
      'Use `yield item` inside file/API readers and chain generator pipelines until writing micro-batches.',
    whatItIs:
      'Lazy iterator protocol in Python that suspends function state between `.next()` calls without buffering outputs in memory.',
    whyUsed:
      'Prevents `MemoryError` / container OOM kills when parsing multi-GB NDJSON/CSV logs or paginated APIs.',
    whatIsUsed: '`yield`, generator expressions `(x for x in src)`, `itertools.islice`.',
    howUsed:
      'Replace `results = []; results.append(row); return results` with `yield row` inside `with open(...)`.',
    whereUsed:
      'Log ingestion, streaming ETL scripts, API pagination clients, and memory-constrained cloud functions.',
    tradeOff:
      'Generators are single-pass exhaustible iterators (cannot compute `len(gen)` or index `gen[0]` without buffering).',
    keywords: ['generator', 'yield', 'iterator', 'o(1) memory', 'jsonl', 'oom', 'chunk', 'stream'],
  },
  {
    id: 'python-quarantine-dlq',
    term: 'Schema-Tolerant Parsing & Quarantine (DLQ)',
    category: 'Python & Streaming Reliability',
    plainMeaning:
      'Isolates malformed records with explicit error metadata into a Dead-Letter Queue instead of crashing the whole job or swallowing failures silently.',
    howToUse:
      'Catch targeted `ValueError`/`json.JSONDecodeError`/`KeyError`, increment bad-row counters, and route failed payloads to DLQ.',
    whatItIs:
      'Fault-isolation pattern separating valid parsed records from unparseable poison-pill payloads.',
    whyUsed:
      'One corrupt JSON event from a mobile client should never halt a 10M-row pipeline or corrupt downstream metrics.',
    whatIsUsed: '`try/except (JSONDecodeError, KeyError, ValueError)`, DLQ side-output topic/bucket, and error-rate alerting.',
    howUsed:
      'Emit `(valid_rows, dlq_records)` with original raw string, error reason, and timestamp for replay after fixing.',
    whereUsed:
      'Pub/Sub/Kafka consumers, Dataflow side-outputs, Spark `PERMISSIVE` mode `_corrupt_record`, and Python ETL.',
    tradeOff:
      'Silently quarantining >5% of rows without an alert hides upstream schema regressions—always alarm on DLQ spike rates.',
    keywords: ['quarantine', 'dlq', 'dead-letter', 'corrupt', 'permissive', 'schema drift', 'malformed', 'backoff', 'pagination'],
  },
  {
    id: 'arrays-hashing',
    term: 'Hash Map / Hash Set & Complement / Prefix Lookup',
    category: 'DSA & Linear Algorithms',
    plainMeaning:
      'Python `dict` and `set` check membership and store `(key -> index/count)` in O(1) average time, eliminating O(N^2) nested loops.',
    howToUse:
      'Check complement (`target - x in seen`) BEFORE inserting `x` to avoid self-pairing; seed prefix maps with `{0: 1}`.',
    whatItIs:
      'Hash-indexed key-value (`dict`) and unique-membership (`set`) data structures.',
    whyUsed:
      'Collapses quadratic O(N^2) pair/duplicate/subarray scans down to linear O(N) single-pass runtime.',
    whatIsUsed: '`dict`, `set`, `collections.Counter`, `collections.defaultdict`.',
    howUsed:
      'Trade O(N) auxiliary space for O(1) expected lookups; use immutable hash keys like `tuple(counts)` for anagram grouping.',
    whereUsed:
      'Two Sum, deduplication, anagram bucketing, longest consecutive sequence, and streaming state lookups.',
    tradeOff:
      'Costs O(N) RAM; when input is already sorted or O(1) memory is mandated, prefer Two Pointers instead.',
    keywords: ['hash', 'set', 'dict', 'defaultdict', 'prefix', 'dedup', 'bloom', 'frequency', 'two sum', 'arrays & hashing', 'anagram', 'consecutive'],
  },
  {
    id: 'two-pointers-intervals',
    term: 'Two Pointers & Interval Sweep',
    category: 'DSA & Timeline Coalescing',
    plainMeaning:
      'Converging or lagging pointers scan sorted arrays in O(N) and O(1) space; Interval sweeps sort `[start, end]` windows to merge or prune overlaps.',
    howToUse:
      'Sort first when needed; always check whether touching endpoints (`[1,3]` and `[3,5]`) count as overlapping (`<=` vs `<`).',
    whatItIs:
      'In-place multi-index traversal and sorted range-merging algorithmic techniques.',
    whyUsed:
      'Achieves linear post-sort scanning with O(1) extra memory and eliminates duplicate combinations cleanly.',
    whatIsUsed: 'Converging `(l, r)` indices, skip-duplicate `while` loops, and `intervals.sort(key=lambda x: x[0])`.',
    howUsed:
      'Move whichever pointer strictly narrows the search space safely (e.g., shorter wall in Container With Most Water; earlier-ending interval in Non-overlapping Intervals).',
    whereUsed:
      'Valid Palindrome, 3Sum, Container With Most Water, Merge/Insert Intervals, and time-window coalescing.',
    tradeOff:
      'Requires sorting O(N log N) first if input is unsorted, which mutates original indices unless tracked.',
    keywords: ['two pointers', 'interval', 'sweep-line', 'merge', 'coalesce', 'overlap', 'sorted', '3sum', 'palindrome', 'water'],
  },
  {
    id: 'sliding-window-deque',
    term: 'Sliding Window & collections.deque',
    category: 'DSA & Rate Limiting',
    plainMeaning:
      'Maintains a dynamic `[left..right]` subarray/substring window in O(N) total time; `deque` pops expired items from the left in O(1).',
    howToUse:
      'Expand `right` each iteration and shrink `left` in a `while` loop until the window invariant holds again.',
    whatItIs:
      'Two-index contiguous window technique paired with a double-ended queue for O(1) front/back pops.',
    whyUsed:
      'Replaces O(N^2) substring/subarray re-scanning with a single O(N) amortized pass.',
    whatIsUsed: '`left`/`right` indices, character frequency `dict`/`Counter`, and `collections.deque`.',
    howUsed:
      'Jump `left = max(left, last_seen[ch] + 1)` or `while invalid: shrink(left); left += 1`.',
    whereUsed:
      'Longest Substring Without Repeating Chars, Minimum Window Substring, Character Replacement, and API rate limiters.',
    tradeOff:
      'Only applies when adding/removing window elements has monotonic validity (or requires a monotonic deque when values can be negative).',
    keywords: ['sliding window', 'deque', 'rate limit', 'heartbeat', 'contiguous', 'monotonic', 'subarray', 'substring', 'stock'],
  },
  {
    id: 'stack-monotonic',
    term: 'Stack (LIFO) & Delimiter Matching',
    category: 'DSA & Parsing',
    plainMeaning:
      'Last-In-First-Out structure tracking unclosed brackets, nested state, or monotonic next-greater elements in O(N) time.',
    howToUse:
      'Guard against empty stack before `.pop()`, and verify `len(stack) == 0` at the end.',
    whatItIs:
      'LIFO stack abstract data type implemented via Python `list` (`append` / `pop`).',
    whyUsed:
      'Matches the most recently opened context in O(1) per character instead of O(N^2) repeated string replacements.',
    whatIsUsed: 'Python `stack = []` with `.append()`, `.pop()`, and closing-to-opening delimiter `dict`.',
    howUsed:
      'Push openers; on closer verify `stack and stack.pop() == match[ch]`; return `not stack`.',
    whereUsed:
      'Valid Parentheses, expression/SQL syntax parsers, RPN evaluation, and next-greater-element histograms.',
    tradeOff:
      'If only one bracket type `(` / `)` exists, a single integer `balance` variable saves O(N) memory.',
    keywords: ['stack', 'parentheses', 'bracket', 'delimiter', 'lifo', 'monotonic stack'],
  },
  {
    id: 'binary-search-rotated',
    term: 'Binary Search (Sorted & Rotated Arrays)',
    category: 'DSA & Logarithmic Search',
    plainMeaning:
      'Halves the search space each step in O(log N) by checking monotonic bounds—or checking which half of a rotated array is sorted.',
    howToUse:
      'Pair `l < r` strictly with `r = mid`; pair `l <= r` strictly with `r = mid - 1, l = mid + 1`. Use `nums[l] <= nums[mid]` for 2-element slices.',
    whatItIs:
      'Divide-and-conquer search exploiting sorted half invariants to discard 50% of candidates per iteration.',
    whyUsed:
      'Drops query latency from O(N) linear scans to O(log N) (e.g., 20 steps for 1 million items).',
    whatIsUsed: '`l, r` bounds, `mid = l + (r - l) // 2`, sorted-half range check, or Python `bisect_left`.',
    howUsed:
      'In rotated arrays, compare `nums[mid]` with `nums[r]` (find min) or check `nums[l] <= nums[mid]` to identify the sorted half.',
    whereUsed:
      'Rotated array search, capacity/speed answer-space search, patience sorting LIS, and B-tree/SSTable lookups.',
    tradeOff:
      'Duplicate elements (`nums[l] == nums[mid] == nums[r]`) can degrade worst-case binary search to O(N).',
    keywords: ['binary search', 'rotated', 'bisect', 'sorted array', 'o(log n)', 'pivot'],
  },
  {
    id: 'linked-list-pointers',
    term: 'Linked List, Dummy Sentinel & Fast/Slow Pointers',
    category: 'DSA & Pointer Manipulation',
    plainMeaning:
      'Dummy sentinel avoids head edge-case branches; Slow/Fast pointers (1x vs 2x speed) find midpoints or detect cycles in O(1) space.',
    howToUse:
      'Save `nxt = curr.next` before flipping `curr.next = prev`; anchor `slow = dummy` when deleting Nth from end.',
    whatItIs:
      'Singly-linked node pointer patterns using sentinel heads and dual-velocity iterators.',
    whyUsed:
      'Modifies or inspects linked chains in a single pass with O(1) extra memory (no hash set or array conversion).',
    whatIsUsed: '`dummy = ListNode(0)`, `(prev, curr, nxt)` 3-pointer swap, and `(slow, fast)` Floyd cycle pointers.',
    howUsed:
      'Always check `while fast and fast.next:` before advancing `fast = fast.next.next`.',
    whereUsed:
      'Reverse Linked List, Merge Sorted Lists, Reorder List, Remove Nth From End, and Linked List Cycle.',
    tradeOff:
      'Singly linked lists lack O(1) random indexing; never forget to sever cycles or update `head` via `dummy.next`.',
    keywords: ['linked list', 'listnode', 'dummy', 'fast', 'slow', 'floyd', 'cycle', 'reorder', 'reverse list'],
  },
  {
    id: 'trees-bst-bfs-dfs',
    term: 'Binary Tree DFS/BFS & BST Bounds Invariant',
    category: 'DSA & Hierarchical Structures',
    plainMeaning:
      'DFS explores subtrees recursively (depth/invert/same/validate); BFS (`deque`) processes level-by-level; BST enforces strict `(low, high)` ancestor bounds.',
    howToUse:
      'In BST validation, pass `(low, high)` downward rather than checking only immediate children; snapshot `len(q)` per BFS level.',
    whatItIs:
      'Recursive/iterative hierarchical tree traversals and Binary Search Tree ordering constraints.',
    whyUsed:
      'Exploits recursive substructure and O(H) sorted pruning in trees, indexes, and AST/lineage DAGs.',
    whatIsUsed: 'DFS recursion, `collections.deque` BFS level snapshots, and `(low, high)` range bounds.',
    howUsed:
      'Base case `if not node: return ...`; combine `left` and `right` cleanly or exploit `p.val < root.val < q.val` in BST LCA.',
    whereUsed:
      'Invert/Depth/Same/Subtree, Level Order Traversal, Validate BST, Kth Smallest (in-order), and BST LCA.',
    tradeOff:
      'Skewed trees have height `H = N` (not `log N`), risking Python recursion stack limits on huge trees without iterative stacks.',
    keywords: ['tree', 'bst', 'binary search tree', 'depth', 'level order', 'subtree', 'lca', 'ancestor', 'in-order'],
  },
  {
    id: 'trie-prefix-tree',
    term: 'Trie (Prefix Tree) & Wildcard DFS',
    category: 'DSA & String Indexing',
    plainMeaning:
      'Stores strings character-by-character along shared tree edges with an `is_end` flag, enabling O(word_length) prefix queries.',
    howToUse:
      'Mark `curr.is_end = True` on insert so `startsWith("app")` returns True while `search("app")` returns False if only `"apple"` was inserted.',
    whatItIs:
      'Multi-way prefix tree dictionary where nodes map characters to child `TrieNode`s.',
    whyUsed:
      'Shares common prefixes across millions of keys and handles wildcard `.` matching via recursive child branching.',
    whatIsUsed: '`TrieNode(children={}, is_end=False)` and DFS helper when matching `.` wildcards.',
    howUsed:
      'Walk `node = node.children.setdefault(ch, TrieNode())` on insert; branch over `node.children.values()` on `.`.',
    whereUsed:
      'Autocomplete engines, IP/URL routing tables, spellcheckers, and WordDictionary search.',
    tradeOff:
      'Consumes more per-character pointer memory than compact radix/compressed tries on long sparse strings.',
    keywords: ['trie', 'prefix tree', 'addword', 'startswith', 'wildcard', 'worddictionary'],
  },
  {
    id: 'heapq-topk',
    term: 'heapq (Min-Heap, Two Heaps & Top-K)',
    category: 'DSA & Streaming Order Statistics',
    plainMeaning:
      'Maintains min/max priority access in O(log N) insert and O(1) peek—a max-heap + min-heap pair tracks exact streaming medians in O(log N).',
    howToUse:
      'Negate values (`-num`) for a max-heap in Python `heapq`, and rebalance heap sizes whenever `abs(len(small) - len(large)) > 1`.',
    whatItIs:
      'Binary heap priority queue (`heapq`) and balanced dual-heap streaming median pattern.',
    whyUsed:
      'Avoids O(N log N) re-sorting on every incoming stream event.',
    whatIsUsed: '`import heapq`, `heapq.heappush`, `heapq.heappop`, and negated min-heaps for max-heap behavior.',
    howUsed:
      'For streaming median, push `-num` to `small`, repair `max(small) <= min(large)`, then equalize sizes within 1.',
    whereUsed:
      'MedianFinder, Top-K frequent streams, K-way external merge sort, and priority task schedulers.',
    tradeOff:
      'When pushing custom objects into `heapq`, include a unique tie-breaker index `(val, idx, obj)` to prevent comparison `TypeError`.',
    keywords: ['heap', 'priority queue', 'top-k', 'top k', 'median', 'k-way', 'merge k', 'medianfinder'],
  },
  {
    id: 'topo-sort-dag',
    term: 'Graphs (BFS/DFS Flood Fill) & Kahn’s Topological Sort',
    category: 'Graph & DAG Scheduling',
    plainMeaning:
      'Flood-fill BFS/DFS explores connected components or ocean borders; Kahn’s BFS (`indeg == 0`) detects directed cycles and resolves DAG execution order.',
    howToUse:
      'Mark grid cells visited upon enqueue in BFS so neighbors aren’t queued twice; verify `visited == num_nodes` in Kahn’s algorithm.',
    whatItIs:
      'Graph traversal (BFS/DFS/cloning map) and directed acyclic graph dependency ordering.',
    whyUsed:
      'Models spatial connectivity, network dependencies, and Airflow/dbt lineage cycle detection.',
    whatIsUsed: '`collections.deque`, `adj` list, `indeg` counts, and `clones = {}` reference map.',
    howUsed:
      'For Pacific-Atlantic flow, reverse flow uphill from borders; for Course Schedule, peel `indeg[u] == 0` nodes iteratively.',
    whereUsed:
      'Number of Islands, Clone Graph, Pacific Atlantic Water Flow, Course Schedule, and pipeline DAG validators.',
    tradeOff:
      'Recursive DFS on large 300x300 grids can hit Python recursion limits—prefer iterative `deque` BFS.',
    keywords: ['topological', 'dag', 'indegree', 'dependency', 'cycle', 'airflow', 'lineage', 'graph', 'bfs', 'dfs', 'island', 'clone', 'pacific'],
  },
  {
    id: 'dp-backtracking-bit',
    term: 'Dynamic Programming, Backtracking & Bitmasks',
    category: 'Optimization & Search',
    plainMeaning:
      'DP caches overlapping subproblems (`dp[i]` / `dp[i][j]`) in polynomial time; Backtracking uses choose->recurse->undo (`path[:]`); Bitmasks manipulate bits in O(1) space.',
    howToUse:
      'In DP, define `dp[i]` clearly and check length-1 base cases (`House Robber II`). In Backtracking, copy `path[:]`! In Bit ops, use `n &= (n - 1)` to clear lowest set 1-bit.',
    whatItIs:
      'State-transition optimization (1-D/2-D DP), pruned decision-tree search (Backtracking), and bitwise arithmetic.',
    whyUsed:
      'Turns exponential O(2^N) brute-force decisions into O(N) or O(N*M) polynomial time or O(set bits) loops.',
    whatIsUsed: 'Rolling DP variables, 2D DP tables, `path.append/pop`, `bisect_left` (LIS), and `n & (n - 1)`.',
    howUsed:
      'Guard `len(nums) == 1` before circular slicing, initialize `dp` with `amount + 1` in Coin Change, and restore grid chars after Word Search DFS.',
    whereUsed:
      'Climbing Stairs, House Robber I/II, Coin Change, LIS, Unique Paths, LCS, Combination Sum, Word Search, and Number of 1 Bits.',
    tradeOff:
      'Greedy fails Coin Change (`[1,3,4], 6`) where DP succeeds; Python arbitrary-precision ints require `& 0xFFFFFFFF` for negative 32-bit shifts.',
    keywords: ['dynamic programming', 'dp', 'backtracking', 'bit', 'xor', 'greedy', 'kadane', 'jump', 'subsequence', 'coin', 'robber', 'stairs', 'paths', 'combination', 'word search', '1 bits'],
  },

  // ================= STREAMING TIME AXES, SEMANTICS, DELTA MODE, PAGINATION, RELIABILITY =================
  {
    id: 'data-semantics',
    term: 'Data Semantics (At-Least-Once, At-Most-Once, Exactly-Once)',
    category: 'Streaming & Pipeline Guarantees',
    plainMeaning:
      'Defines the delivery contract between a producer, broker, and sink: At-Most-Once drops duplicates and risks loss; At-Least-Once retries so zero events are lost but duplicates can happen; Exactly-Once ensures each logical event updates downstream state once.',
    howToUse:
      'Combine At-Least-Once broker delivery with deterministic `event_id` deduplication or atomic sink checkpoints / `MERGE INTO` to achieve end-to-end effective Exactly-Once.',
    whatItIs:
      'Reliability contract specifying how many times a message or mutation takes effect when networks fail, workers crash, or tasks retry.',
    whyUsed:
      'Without explicit Data Semantics, retries corrupt financial ledgers, ad billing counters, and cumulative KPIs—or silent drops lose compliance audit trails.',
    whatIsUsed:
      'Transactional broker commits (Kafka `enable.idempotence=true`, Pub/Sub exactly-once delivery) paired with checkpointed stateful operators and idempotent sink writes.',
    howUsed:
      'State the required SLA first: pick At-Least-Once + idempotent `MERGE`/`ROW_NUMBER()` dedup for analytical tables, reserving two-phase commit EOS for strict stateful sinks.',
    whereUsed:
      'Kafka/Pub/Sub ingestion, Flink/Dataflow streaming sinks, billing pipelines, and CDC replication.',
    tradeOff:
      'Strict distributed Exactly-Once two-phase commits add tail latency and lock contention—At-Least-Once + idempotent upsert is often faster and simpler.',
    keywords: ['semantics', 'data semantics', 'exactly-once', 'at-least-once', 'at-most-once', 'eos', 'idempotent', 'kafka', 'pubsub', 'pub/sub', 'dataflow', 'flink', 'streaming'],
  },
  {
    id: 'event-time',
    term: 'Event Time',
    category: 'Streaming Time Axes',
    plainMeaning:
      'The timestamp embedded in the payload recording when the user or sensor action actually occurred on the client device—not when Kafka or your database received it.',
    howToUse:
      'Always window business metrics (`tumbling`, `session`, `hourly revenue`) on `event_ts` from the JSON/Protobuf body so mobile offline bursts land in the correct business hour.',
    whatItIs:
      'The origin timestamp created at the event source (mobile app tap, checkout click, IoT sensor reading).',
    whyUsed:
      'Preserves true historical causality and accurate hourly/daily business reporting even when mobile networks stall or backfills replay old logs.',
    whatIsUsed:
      'Payload `event_ts` column assigned via `TimestampType` / Spark `.withWatermark("event_ts", ...)` / Beam `WithTimestamps`.',
    howUsed:
      'Extract `event_ts` immediately at ingress, clamp blatantly corrupt future device clocks, and attach a Watermark to close windows safely.',
    whereUsed:
      'Mobile analytics, e-commerce order timestamps, clickstream sessionization, and IoT telemetry.',
    tradeOff:
      'Client device clocks can drift—store both `event_ts` (origin) and `ingest_ts` (server truth) and compare against a sanity bound.',
    keywords: ['event time', 'event_ts', 'late event', 'late arrival', 'watermark', 'window', 'session', 'streaming', 'dataflow', 'flink', 'kafka', 'pubsub'],
  },
  {
    id: 'ingestion-time',
    term: 'Ingestion Time',
    category: 'Streaming Time Axes',
    plainMeaning:
      'The timestamp stamped by the message broker (Kafka broker / Pub/Sub publish time) the moment an event enters your cloud platform perimeter.',
    howToUse:
      'Use `ingest_ts` (like BigQuery `PUBLISH_TIME` or `_PARTITIONTIME`) for storage partitioning, SLA freshness monitoring, and incremental CDC catch-up sweeps—NOT as your business metric timestamp.',
    whatItIs:
      'Platform-boundary arrival timestamp recorded automatically by the ingestion broker or landing table.',
    whyUsed:
      'Unlike client device clocks, broker timestamps are monotonic, trusted, and immune to offline mobile delays—making incremental partition pruning deterministic.',
    whatIsUsed:
      'Pub/Sub `publish_time`, Kafka broker `LogAppendTime`, BigQuery ingestion-time `_PARTITIONTIME`, or Bronze `ingested_at`.',
    howUsed:
      'Partition raw Bronze tables by `DATE(ingest_ts)` so late arriving events still get scanned by incremental ETL runs, while grouping Silver KPIs by `event_ts`.',
    whereUsed:
      'Bronze ingestion layers, SLA freshness lag (`ingest_ts - event_ts`), and audit reconciliation.',
    tradeOff:
      'If a user makes an offline purchase on Tuesday that syncs on Wednesday, `ingest_ts` says Wednesday while `event_ts` says Tuesday.',
    keywords: ['ingestion time', 'ingest_ts', 'ingested_at', 'publish_time', 'watermark', 'event time', 'processing time', 'streaming', 'kafka', 'pubsub', 'late'],
  },
  {
    id: 'processing-time',
    term: 'Processing Time',
    category: 'Streaming Time Axes',
    plainMeaning:
      'The wall-clock time on the compute worker/executor (Dataflow, Spark, Flink) at the exact moment it transforms a record.',
    howToUse:
      'Use Processing Time for system operational metrics (worker throughput, batch audit `processed_at`), NEVER for deterministic historical aggregations that must reproduce identically during backfills.',
    whatItIs:
      'Local system clock timestamp (`CURRENT_TIMESTAMP()`) observed on the stream/batch worker when executing an operator.',
    whyUsed:
      'Zero coordination overhead—processing-time windows emit immediately without waiting for watermarks or out-of-order events.',
    whatIsUsed:
      'Worker `CURRENT_TIMESTAMP()` / Spark `F.current_timestamp()` / Beam `ProcessingTime` triggers.',
    howUsed:
      'Log `processed_at` for lineage auditing and trigger fast system health alerts, while keeping revenue/session logic strictly on Event Time.',
    whereUsed:
      'Real-time operational health counters, lineage `updated_at` audit columns, and low-latency spike alarms.',
    tradeOff:
      'Replaying yesterday’s Kafka topic today shifts every Processing Time window to today—making backfills completely non-deterministic.',
    keywords: ['processing time', 'processed_at', 'watermark', 'event time', 'ingestion time', 'streaming', 'flink', 'dataflow', 'late'],
  },
  {
    id: 'watermarks-allowed-lateness',
    term: 'Watermarks & Allowed Lateness',
    category: 'Streaming Architecture',
    plainMeaning:
      'A Watermark `W(t) = max_event_ts - bound` estimates how far Event Time has progressed so windows know when to emit; Allowed Lateness keeps closed window state briefly open for stragglers before routing ultra-late events to a Side Output.',
    howToUse:
      'Set Watermark delay to your empirical p99 mobile/network delay (e.g., 10 min) and route records arriving past `watermark + allowed_lateness` to a DLQ/Side Output for nightly reconciliation.',
    whatItIs:
      'Bounded-completeness mechanism governing when event-time streaming windows fire, update, and evict RocksDB state.',
    whyUsed:
      'Bounds in-memory window state so streaming workers do not OOM holding open windows indefinitely while still tolerating realistic network jitter.',
    whatIsUsed:
      'Spark `.withWatermark("event_ts", "10 minutes")`, Beam/Dataflow `withAllowedLateness(...)`, and Flink `BoundedOutOfOrdernessWatermarks`.',
    howUsed:
      'Measure p95/p99 `(ingest_ts - event_ts)` delay in production telemetry first, tune watermark + allowed lateness accordingly, and pair with an idempotent sink `MERGE`.',
    whereUsed:
      'Stateful tumbling/sliding/session windows in Dataflow, Apache Flink, and Spark Structured Streaming.',
    tradeOff:
      'Too tight a watermark drops valid slightly-late mobile traffic; too large an `allowed_lateness` balloons worker state memory.',
    keywords: ['watermark', 'allowed lateness', 'late event', 'late arrival', 'side output', 'rocksdb', 'dataflow', 'flink', 'structured streaming'],
  },
  {
    id: 'delta-processing-mode',
    term: 'Delta Processing Mode (Incremental vs Full Refresh)',
    category: 'Pipeline Execution & Incremental ETL',
    plainMeaning:
      'Processes only newly arrived or changed records since the last checkpoint/watermark (`is_incremental()`, CDC log tail, partition lookback) rather than rescanning and overwriting the entire multi-TB table every run.',
    howToUse:
      'Track a high-watermark boundary with a safe 2–3 day lookback window, deduplicate new delta rows per primary key, and commit via partition swap (`insert_overwrite`) or `MERGE INTO`.',
    whatItIs:
      'Incremental change-only execution strategy contrasting with destructive full-table recomputation.',
    whyUsed:
      'Cuts daily warehouse slot/compute costs by 80–99% and reduces batch SLAs from hours to minutes on growing multi-TB datasets.',
    whatIsUsed:
      'dbt `materialized="incremental"`, `is_incremental()`, `insert_overwrite`, `MERGE INTO`, Spark Auto Loader checkpoints, and CDC `op` logs.',
    howUsed:
      'Read only `(dt >= max_dt - lookback)`, aggregate or dedup within atomic grain, apply `incremental_predicates` on target `MERGE`, and support `--full-refresh` for schema changes.',
    whereUsed:
      'Medallion Bronze->Silver->Gold jobs, dbt Cloud/Core models, Lakehouse Auto Loader, and warehouse FinOps optimization.',
    tradeOff:
      'Pure append-only delta mode misses historical edits older than the lookback window unless coupled with CDC `MERGE` or periodic partition backfills.',
    keywords: ['delta processing', 'incremental', 'full refresh', 'lookback', 'checkpoint', 'autoloader', 'cdc', 'high-watermark', 'is_incremental', 'delta'],
  },
  {
    id: 'pagination',
    term: 'Pagination (Offset vs Keyset / Cursor & API Pagination)',
    category: 'APIs, SQL Extraction & Ingestion',
    plainMeaning:
      'Splits large query or REST API results into bounded pages. `OFFSET` counts and discards skipped rows (getting slower and shifting on inserts); Keyset / Cursor pagination seeks directly past the last seen `(sort_ts, id)` token in O(log N) with zero missed or duplicate rows.',
    howToUse:
      'In SQL, filter `WHERE (created_at, id) > (:last_ts, :last_id) ORDER BY created_at, id LIMIT 100`. In Python API extractors, follow `next_cursor` until `None` (saving checkpoints between pages).',
    whatItIs:
      'Stateful chunked retrieval pattern for bounded-memory extraction from REST/GraphQL endpoints and indexed SQL tables.',
    whyUsed:
      'Prevents API/DB timeouts, avoids OOM crashes from huge payloads, and prevents skipped/duplicated rows when live writes happen between page fetches.',
    whatIsUsed:
      'SQL Tuple Keyset seek `(col1, id) > (...)`, opaque API `cursor` / `page_token` parameters, and deterministic `ORDER BY col, unique_id`.',
    howUsed:
      'Always include a unique tie-breaker column in `ORDER BY` + cursor predicate, persist the latest cursor after sink commit, and guard empty/final page termination.',
    whereUsed:
      'SaaS REST API ingestion (Stripe/HubSpot/GitHub extractors), SQL UI feeds, and resumable backfill workers.',
    tradeOff:
      'Keyset/cursor pagination prevents random jumping straight to arbitrary "Page 47" without walking prior cursors, unlike `OFFSET`.',
    keywords: ['pagination', 'paginate', 'cursor', 'offset', 'keyset', 'page_token', 'next_page', 'api', 'limit'],
  },
  {
    id: 'idempotency-dedup',
    term: 'Idempotency & Deterministic Deduplication',
    category: 'Pipeline Reliability',
    plainMeaning:
      'Running the same pipeline, API retry, or backfill batch 1 time or 10 times produces the exact same final table state—zero duplicate rows and zero drifted sums.',
    howToUse:
      'Deduplicate staged events by stable primary/event key using `ROW_NUMBER() OVER (PARTITION BY event_id ORDER BY ingested_at DESC, seq DESC) = 1` before `MERGE INTO` or atomic partition overwrite.',
    whatItIs:
      'Mathematical property (`f(f(x)) = f(x)`) applied to ingestion sinks, orchestrators, and partition writes.',
    whyUsed:
      'Airflow retries, Kafka rebalances, and mobile SDK bursts guarantee duplicate deliveries—non-idempotent pipelines double-count revenue on every retry.',
    whatIsUsed:
      'Deterministic surrogate keys, `ROW_NUMBER() = 1` staging dedup, `MERGE INTO`, `CREATE OR REPLACE TABLE`, and Airflow `ds` partition overwrites.',
    howUsed:
      'Never use bare `INSERT INTO target` in retryable tasks—partition-replace or deduplicate+`MERGE` deterministically.',
    whereUsed:
      'Every production ETL/ELT job, Airflow backfill task, CDC consumer, and billing table load.',
    tradeOff:
      'Requires maintaining unique keys and extra merge/dedup compute compared to blind append-only writes.',
    keywords: ['idempotent', 'idempotency', 'dedup', 'deduplicate', 'deduplicating', 'deduplicated', 'deduplication', 'duplicate', 'retry', 're-run', 'backfill', 'row_number', 'merge'],
  },
  {
    id: 'backpressure-dlq',
    term: 'Backpressure & Dead-Letter Queue (DLQ)',
    category: 'Streaming Resilience',
    plainMeaning:
      'Backpressure slows upstream consumers/producers gracefully when downstream sinks fall behind instead of crashing with OOM; a Dead-Letter Queue isolates unparseable poison-pill records with error metadata so healthy traffic keeps flowing.',
    howToUse:
      'Set bounded consumer prefetch limits (`max_messages` / `maxOffsetsPerTrigger`), isolate parse/schema failures into a DLQ bucket/topic with raw payload + stack error, and alert on DLQ rate spikes.',
    whatItIs:
      'Flow-control feedback mechanism (Backpressure) paired with fault-isolation quarantine routing (DLQ).',
    whyUsed:
      'Stops a single corrupt JSON payload from looping forever in consumer retries and prevents sudden traffic bursts from crashing worker heaps.',
    whatIsUsed:
      'Kafka consumer `max.poll.records`, Spark `maxOffsetsPerTrigger`, Pub/Sub dead-letter topics, Beam/Flink side-outputs, Spark `badRecordsPath`, and exponential backoff with jitter.',
    howUsed:
      'Decouple ingress rate from sink speed via a durable message bus, route schema-invalid rows to DLQ, fix/patch consumer, and replay DLQ safely through idempotent sinks.',
    whereUsed:
      'High-throughput telemetry ingestion, webhook consumers, Dataflow/Flink pipelines, and microservice buses.',
    tradeOff:
      'Unmonitored DLQs silently lose business data—always attach alerting thresholds (>0.1% bad rows) and a documented replay runbook.',
    keywords: ['backpressure', 'dlq', 'dead-letter', 'dead letter', 'poison pill', 'throttle', 'rate limit', 'backoff', 'consumer lag', 'maxoffsetspertrigger'],
  },
  {
    id: 'h3-s2-geospatial',
    term: 'Uber H3 Hexagons & Google S2 Hilbert Indexing',
    category: 'Geospatial at Scale',
    plainMeaning:
      'Encodes 2D lat/lng points and polygons into 64-bit integer Cell IDs so spatial proximity joins run as fast O(N) integer equijoins.',
    howToUse:
      'Pick cell resolution carefully; use H3 for equidistant `kRing` neighborhoods and S2 for BigQuery native `GEOGRAPHY` clustering.',
    whatItIs:
      'Discrete Global Grid Systems (DGGS) converting 2D spherical geometry into 1D integer cell keys.',
    whyUsed:
      'Replaces O(N * M) CPU-heavy point-in-polygon `ST_CONTAINS` geometry intersections with fast hash/cluster equijoins.',
    whatIsUsed: '`h3.geo_to_h3(lat, lng, res)`, `h3.k_ring`, Google S2 CellID, BigQuery `ST_S2CELLIDFROMPOINT`, and Cloud-Optimized GeoTIFF (COG).',
    howUsed:
      'Pre-index both GPS pings and city zones into resolution-8 H3/S2 integers, then equijoin (watching for hot downtown cell skew!).',
    whereUsed:
      'Ride-share surge pricing, delivery ETA catchments, satellite imagery tile monitoring, and BigQuery GIS.',
    tradeOff:
      'Too fine resolution explodes polygon cell counts; too coarse causes city-center hot-key skew in joins.',
    keywords: ['h3', 's2', 'geospatial', 'st_contains', 'hexagon', 'hilbert', 'geotiff', 'cog', 'raster', 'surge', 'traffic', 'catchment'],
  },
  {
    id: 'hybrid-rag-rrf',
    term: 'Hybrid Search (Dense + BM25) & Reciprocal Rank Fusion (RRF)',
    category: 'GenAI & RAG Engineering',
    plainMeaning:
      'Combines semantic vector search and exact keyword BM25 search via `1/(60 + rank_dense) + 1/(60 + rank_bm25)` without score-scale mismatch.',
    howToUse:
      'Chunk along headings/tables (never mid-row), enforce ACL security filters BEFORE top-K vector search, and deduplicate unchanged chunk hashes.',
    whatItIs:
      'Dual-retrieval ranking fusion architecture uniting conceptual vector recall with exact lexical precision.',
    whyUsed:
      'Pure vectors miss exact error codes/SKUs (`ERR_504`), while pure BM25 misses paraphrased questions; RRF gets both without brittle weight calibration.',
    whatIsUsed: 'Dense embeddings (HNSW/ScaNN), sparse/BM25 lexical index, and RRF SQL/Python rank scoring.',
    howUsed:
      'Apply tenant/ACL metadata pre-filtering before ANN retrieval, fuse ranks with `k=60`, and pass top passages to a cross-encoder reranker.',
    whereUsed:
      'Enterprise RAG pipelines, Vertex AI / BigQuery / Snowflake Cortex Search, and grounded LLM evaluation.',
    tradeOff:
      'Post-filtering ACLs after `LIMIT K` leaks zero results to restricted users—security filters MUST run inside/before top-K.',
    keywords: ['rag', 'rrf', 'reciprocal rank', 'bm25', 'cosine', 'vector', 'chunk', 'acl', 'rerank', 'grounded', 'faithfulness', 'hnsw'],
  },
  {
    id: 'ml-asof-skew-drift',
    term: 'Point-in-Time ASOF Join, Label Leakage & PSI Drift',
    category: 'ML Feature Engineering',
    plainMeaning:
      'ASOF joins match each training label strictly to features computed AT OR BEFORE `label_ts` (`feature_ts <= label_ts`), eliminating future label leakage.',
    howToUse:
      'Share one Feature Store definition across offline BigQuery training and online Redis/Bigtable serving, and alert when `PSI > 0.2`.',
    whatItIs:
      'Temporal feature-join discipline and statistical distribution monitoring for production ML systems.',
    whyUsed:
      'Prevents Training-Serving Skew where offline models memorize future information unavailable at live inference time.',
    whatIsUsed: 'ASOF / `feature_ts <= label_ts` joins, Feast / Vertex Feature Store, Redis/Bigtable (<10ms online), and Population Stability Index (PSI).',
    howUsed:
      'Compute historical point-in-time feature snapshots via window/ASOF joins and compare live serving histograms against training baselines.',
    whereUsed:
      'Fraud detection, dynamic pricing, ETA prediction, and real-time recommendation feature platforms.',
    tradeOff:
      'Full point-in-time historical backfills across millions of labels are shuffle-heavy—bound lookback windows (e.g. max 30 days stale feature).',
    keywords: ['asof', 'point-in-time', 'feature store', 'feast', 'leakage', 'skew', 'drift', 'psi', 'kl divergence', 'redis', 'bigtable'],
  },
  {
    id: 'dbt-incremental-wap',
    term: 'dbt insert_overwrite vs merge & Write-Audit-Publish (WAP)',
    category: 'DataOps & Orchestration',
    plainMeaning:
      '`insert_overwrite` atomically swaps recent partitions; `merge` upserts keys; Write-Audit-Publish validates hidden staging output before swapping to prod.',
    howToUse:
      'Add a 2–3 day lookback inside `is_incremental()`, set `incremental_predicates` on `merge`, and use Airflow Deferrable Operators for sensors.',
    whatItIs:
      'Incremental warehouse build strategies paired with staging-isolation quality gates.',
    whyUsed:
      'Cuts daily multi-TB rebuild costs by 95% and guarantees dashboards never see broken/duplicate rows during failed runs.',
    whatIsUsed: 'dbt `materialized="incremental"`, `incremental_strategy`, `WAP` staging branches, model contracts, and Airflow Deferrable Sensors.',
    howUsed:
      'Write batch to audit table/branch, run dbt uniqueness/not-null/row-count tests, and swap atomically only if 100% pass.',
    whereUsed:
      'dbt Cloud/Core CI/CD (Slim CI), Iceberg/Nessie WAP, and Airflow/Cloud Composer production DAGs.',
    tradeOff:
      '`insert_overwrite` fails to capture late updates older than the lookback window unless paired with periodic backfills or `merge`.',
    keywords: ['dbt', 'insert_overwrite', 'is_incremental', 'wap', 'write-audit-publish', 'contract', 'slim-ci', 'airflow', 'deferrable', 'expand', 'sensor'],
  },
  {
    id: 'consulting-cutover-starl',
    term: 'Shadow-Run Reconciliation & STAR+L / CARL Discovery',
    category: 'Cloud Consulting & Leadership',
    plainMeaning:
      'Shadow-Run runs new GCP pipelines alongside legacy jobs until automated parity hits >=99.99%; STAR+L / CARL structures personal ownership ("I") and metrics.',
    howToUse:
      'Quantify stakeholder latency/cost/compliance needs upfront, prove parity via automated checksum diffs, and keep a 1-click rollback toggle.',
    whatItIs:
      'Zero-downtime migration verification methodology and structured behavioral interview storytelling framework.',
    whyUsed:
      'De-risks high-stakes midnight production cutovers and demonstrates Staff/Senior leadership ownership in behavioral loops.',
    whatIsUsed: 'Dual-run parity diff tables, feature-flag cutover toggles, and STAR+L (Situation, Task, Action, Result + Learning) / CARL.',
    howUsed:
      'Use "I" (not vague "we"), cite exact TB/cost/latency percentages, and share one concrete blameless architectural lesson.',
    whereUsed:
      'Enterprise Hadoop/Flume -> GCP migrations, client stakeholder pushback, incident postmortems, and Googleyness rounds.',
    tradeOff:
      'Shadow-running doubles compute briefly during migration—time-box dual-run windows and auto-expire legacy infra after parity sign-off.',
    keywords: ['shadow', 'dual-write', 'flume', 'hadoop', 'migration', 'rollback', 'cutover', 'star+l', 'carl', 'ambiguity', 'stakeholder', 'blameless', 'postmortem', 'slo', 'sla'],
  },
  {
    id: 'zero-copy-cloning',
    term: 'Zero-Copy Cloning (Metadata-Only Snapshot)',
    category: 'Warehouse & Lakehouse Storage',
    plainMeaning:
      'Creates an instant dev/QA copy of a multi-TB table or Iceberg/Delta dataset by duplicating ONLY metadata pointers to existing immutable Parquet/micro-partition files—zero physical byte duplication until edits occur.',
    howToUse:
      'Run `CREATE TABLE dev_orders CLONE prod_orders` (Snowflake/BigQuery) or `CREATE TABLE dev_orders SHALLOW CLONE prod_orders` (Delta/Iceberg) before risky migrations.',
    whatItIs:
      'Copy-on-Write metadata branching primitive that shares underlying immutable storage blocks across source and clone tables.',
    whyUsed:
      'Gives engineers full-scale production test environments and safe release rollback points in seconds at near-zero extra storage cost.',
    whatIsUsed:
      'Snowflake `CREATE ... CLONE`, BigQuery `CREATE TABLE ... CLONE`, Databricks `SHALLOW CLONE`, and Iceberg/Nessie zero-copy branches.',
    howUsed:
      'Clone prod schemas into staging/dev, run destructive `MERGE`/DDL tests (writes allocate only new changed blocks), then drop cleanly.',
    whereUsed:
      'CI/CD staging environments, pre-migration testing, point-in-time incident forensics, and ML reproducibility.',
    tradeOff:
      'In Snowflake/Delta, a clone holds references to older storage blocks—dropping or mutating the parent still bills the clone for retained micro-partitions it uniquely references.',
    keywords: ['zero-copy', 'zero copy', 'shallow clone', 'clone', 'deep clone'],
  },
  {
    id: 'time-travel-snapshots',
    term: 'Time Travel & Snapshot Retention (AS OF / VACUUM)',
    category: 'Lakehouse & Warehouse Versioning',
    plainMeaning:
      'Queries or restores a table exactly as it existed at a past timestamp or commit version (`TIMESTAMP AS OF` / `VERSION AS OF`) by reading older immutable transaction-log snapshots before `VACUUM` / retention expiry.',
    howToUse:
      'Inspect accidental bad writes with `SELECT * FROM tbl VERSION AS OF 42`, restore cleanly, and keep `VACUUM` retention safely longer than max long-running readers/replays.',
    whatItIs:
      'Versioned snapshot query and table rollback capability backed by immutable storage blocks and metadata logs.',
    whyUsed:
      'Enables instant disaster recovery after bad backfills, reproducible ML training sets, and snapshot diff auditing.',
    whatIsUsed:
      'Snowflake `AT(TIMESTAMP => ...)`, BigQuery `FOR SYSTEM_TIME AS OF`, Delta/Iceberg `VERSION AS OF` + `VACUUM`, and Fail-Safe windows.',
    howUsed:
      'Configure retention (`DATA_RETENTION_TIME_IN_DAYS` / `delta.logRetentionDuration`), diff yesterday vs today snapshots, and schedule safe `VACUUM` sweeps.',
    whereUsed:
      'Warehouse recovery, ML dataset reproducibility, regulatory audit trails, and snapshot diffing.',
    tradeOff:
      'Extended Time Travel retention multiplies storage bills on high-churn tables because old mutated Parquet files cannot be garbage-collected early.',
    keywords: ['time travel', 'time-travel', 'version as of', 'timestamp as of', 'system_time as of', 'fail-safe', 'tombstone', 'retention'],
  },
  {
    id: 'cdc-change-data-capture',
    term: 'Change Data Capture (CDC / Log-Based Replication)',
    category: 'Ingestion & Synchronization',
    plainMeaning:
      'Streams row-level `INSERT`, `UPDATE`, and `DELETE` mutations directly from an OLTP database transaction log (Postgres WAL, MySQL binlog) into Kafka/lakehouse sinks without running heavy `SELECT *` table scans.',
    howToUse:
      'Capture ordered log sequence numbers (`lsn` / `binlog_pos`) + operation flags (`op = c/u/d`), deduplicate per primary key by `(lsn, ts_ms)`, and apply idempotent `MERGE INTO`.',
    whatItIs:
      'Low-impact, continuous database replication architecture reading write-ahead logs (WAL) rather than polling operational tables.',
    whyUsed:
      'Captures hard deletes and sub-second OLTP changes with near-zero CPU/I/O load on production transactional databases.',
    whatIsUsed:
      'Debezium, Postgres logical replication WAL, Datastream, Kafka Connect, and target `MERGE INTO` / Delta `APPLY CHANGES INTO`.',
    howUsed:
      'Pair initial consistent snapshot with ongoing WAL streaming, propagate schema evolution cleanly, and handle out-of-order replays using LSN ordering.',
    whereUsed:
      'Replicating OLTP Postgres/MySQL/Oracle orders & payments into BigQuery, Snowflake, or Databricks Bronze->Silver tables.',
    tradeOff:
      'Source DB must retain WAL segments during consumer downtime; long consumer outages risk disk exhaustion on the source primary DB.',
    keywords: ['cdc', 'change data capture', 'debezium', 'wal', 'binlog', 'datastream', 'replication'],
  },
  {
    id: 'table-partitioning',
    term: 'Table Partitioning & Partition Pruning',
    category: 'Storage Layout & Cost Control',
    plainMeaning:
      'Physically separates a large table into discrete slices (typically by `DATE(event_ts)` or range bucket) so queries filtering on the partition key skip 95–99% of storage blocks completely.',
    howToUse:
      'Partition multi-TB tables by the primary time-filter column (`DATE(event_ts)`), require partition filters in BI workloads, and avoid over-partitioning into thousands of tiny partitions.',
    whatItIs:
      'Coarse-grained physical table segmentation organizing files/segments by discrete partition values.',
    whyUsed:
      'Caps bytes scanned/billed, enables fast partition drops/overwrites (`insert_overwrite`), and simplifies GDPR TTL expiration.',
    whatIsUsed:
      'BigQuery `PARTITION BY DATE(...)`, Iceberg hidden partitioning, Delta `PARTITIONED BY` (low-cardinality), and `require_partition_filter`.',
    howUsed:
      'Choose a partition granularity (~1GB+ per partition; daily beats hourly at medium scale) and pair with clustering on high-cardinality join/filter columns.',
    whereUsed:
      'Every warehouse Fact table, BigQuery/Snowflake/Lakehouse cost engineering, and incremental ETL models.',
    tradeOff:
      'Partitioning on high-cardinality IDs (`user_id`) explodes metadata with millions of tiny files—use clustering or Liquid Clustering for high-cardinality keys.',
    keywords: ['partitioning', 'partitioned', 'partition', 'partition pruning', 'require_partition_filter', 'daily partition'],
  },
  {
    id: 'small-file-compaction',
    term: 'Small-File Problem & Compaction (OPTIMIZE / Bin-Packing)',
    category: 'Lakehouse Storage Tuning',
    plainMeaning:
      'High-frequency streaming writers create tens of thousands of tiny 50KB Parquet files whose cloud `LIST`/open metadata latency dwarfs actual query compute; Compaction bin-packs them into ~128MB–1GB Parquet files.',
    howToUse:
      'Enable Auto-Optimize / `OPTIMIZE` compaction asynchronously (separate from the low-latency stream writer) targeting ~256MB–1GB files.',
    whatItIs:
      'Background file-merging maintenance replacing many tiny object-storage files with fewer optimally sized columnar files.',
    whyUsed:
      'Cuts query planning overhead, S3/GCS API calls, and Parquet footer read amplification by 10x–50x.',
    whatIsUsed:
      'Delta `OPTIMIZE` + Auto-Compaction, Iceberg `rewrite_data_files`, `TARGET_FILE_SIZE`, and `VACUUM` cleanup.',
    howUsed:
      'Stream fast micro-batches into Bronze/Silver, run async compaction jobs per recent partition, and delay `VACUUM` past max reader durations.',
    whereUsed:
      'Kafka -> Iceberg/Delta streaming sinks, Databricks Lakehouse maintenance, and petabyte object-store tables.',
    tradeOff:
      'Compaction rewrites files and consumes background compute—trigger it when small-file counts cross threshold rather than on every tiny batch.',
    keywords: ['compaction', 'compact', 'small file', 'small-file', 'bin-packing', 'optimize', 'auto-optimize'],
  },
  {
    id: 'sharding-partition-routing',
    term: 'Database Sharding & Consistent Partition Routing',
    category: 'Distributed Storage & Scale',
    plainMeaning:
      'Horizontally splits massive operational datasets across independent database nodes ("shards") using a shard key (`tenant_id % N` or consistent hashing) so writes and storage scale beyond one machine.',
    howToUse:
      'Pick a high-cardinality shard key aligned with common lookup queries, avoid cross-shard transactions, and extract CDC streams from every shard cleanly.',
    whatItIs:
      'Shared-nothing horizontal database partitioning architecture distributing rows across multiple independent server nodes.',
    whyUsed:
      'Removes single-node write IOPS and storage ceilings for high-throughput OLTP workloads and multi-region SaaS services.',
    whatIsUsed:
      'Consistent hashing, directory/range shard routers, composite shard keys, and multi-shard Debezium CDC topologies.',
    howUsed:
      'Route reads/writes directly to one shard by shard key; consolidate cross-shard analytics asynchronously into BigQuery/Snowflake.',
    whereUsed:
      'Multi-TB Postgres/MySQL fleets, high-QPS microservice backends, and enterprise CDC ingestion architectures.',
    tradeOff:
      'Cross-shard joins, global unique constraints, and live shard rebalancing (resplitting) add significant operational complexity.',
    keywords: ['shard', 'sharded', 'sharding'],
  },
  {
    id: 'bloom-filter-index',
    term: 'Bloom Filter (Probabilistic Membership & Data Skipping)',
    category: 'Indexing & Deduplication',
    plainMeaning:
      'A tiny bit-array index hashed with `k` functions that answers "definitely NOT in set" (zero false negatives) or "maybe in set" (tunable false-positive rate) in O(1) memory.',
    howToUse:
      'Use Bloom filters to skip irrelevant Parquet/Delta files on high-cardinality point lookups (`transaction_id`) or fast negative pre-checks ahead of heavy DB dedup.',
    whatItIs:
      'Space-efficient probabilistic data structure supporting fast set membership testing without storing raw keys.',
    whyUsed:
      'Avoids scanning terabytes of Parquet Row Groups or querying disk indexes when 99% of lookups don’t match.',
    whatIsUsed:
      'Delta `CREATE BLOOMFILTER INDEX`, Parquet Bloom filters, Cassandra/RocksDB SSTable filters, and `k` independent hash functions.',
    howUsed:
      'Size bit array `m` and hash count `k` for target false-positive rate `p`, then skip files/SSTables where any bit is `0`.',
    whereUsed:
      'Needle-in-a-haystack `txn_id`/`trace_id` queries, LSM storage engines, and streaming dedup pre-filters.',
    tradeOff:
      'Cannot delete elements from a standard Bloom filter (requires Counting/Cuckoo filters), and a tiny false-positive rate still needs exact downstream verification.',
    keywords: ['bloom filter', 'bloomfilter', 'bit-array', 'false positive'],
  },
  {
    id: 'photon-vectorized-engine',
    term: 'Photon Vectorized Execution & Tungsten Off-Heap Engine',
    category: 'Databricks & Lakehouse Compute',
    plainMeaning:
      'C++ native vectorized engine (Photon) executing SQL/DataFrame expressions in CPU-cache-friendly columnar batches + SIMD instructions instead of row-by-row JVM garbage collection.',
    howToUse:
      'Stick strictly to built-in Spark SQL expressions (`F.*`, `MERGE`, `AGG`) so workloads stay inside Photon; avoid Python/Scala UDFs that force expensive JVM fallback.',
    whatItIs:
      'Native C++ vectorized query engine replacing row-oriented JVM execution inside Databricks Runtime.',
    whyUsed:
      'Delivers 3x–8x faster scans/joins/aggregations while eliminating JVM garbage-collection pauses.',
    whatIsUsed:
      'Databricks Photon, Spark UI `Photon` operator badges, vectorized Parquet readers, and off-heap memory sizing.',
    howUsed:
      'Inspect Spark SQL DAGs to catch non-Photon fallback nodes caused by unsupported UDFs or complex types and rewrite them natively.',
    whereUsed:
      'High-volume Databricks SQL warehouses, Delta `MERGE` pipelines, and compute-bound ETL jobs.',
    tradeOff:
      'Unsupported custom Python UDFs or exotic nested ops silently drop out of Photon back to JVM/Python serialization—verify DAG operators.',
    keywords: ['photon', 'vectorized', 'tungsten', 'off-heap', 'fallback'],
  },
  {
    id: 'unity-catalog-governance',
    term: 'Unity Catalog Governance & 3-Level Namespace',
    category: 'Lakehouse Security & Lineage',
    plainMeaning:
      'Centralized governance plane organizing data into `catalog.schema.table` with fine-grained RBAC/ABAC, Row-Level Security, Column Masking, Volume permissions, and automated column-level lineage across SQL, Spark, and MLflow.',
    howToUse:
      'Reference assets via 3-part names (`prod.gold.orders`), apply SQL UDF row-filter/masking policies centrally, and isolate environments per Catalog.',
    whatItIs:
      'Unified lakehouse metastore enforcing access controls, audit logs, and end-to-end lineage across workspaces.',
    whyUsed:
      'Eliminates inconsistent workspace-local Hive metastore permissions and proves compliance for PII/regulated tables.',
    whatIsUsed:
      '3-level namespace (`catalog.schema.table`), UC Volumes, Row Filters (`ROW FILTER`), Column Masks (`MASK`), and System Tables lineage.',
    howUsed:
      'Grant least-privilege `USE CATALOG` / `USE SCHEMA` / `SELECT` on groups and push dynamic masking down to catalog policies.',
    whereUsed:
      'Multi-workspace Databricks enterprise governance, regulated PII lakes, and MLflow model registry.',
    tradeOff:
      'Strict cluster access modes (Shared/Single-User) restrict legacy RDD/unvetted arbitrary JVM code to prevent credential bypass.',
    keywords: ['unity catalog', '3-level namespace', 'volumes', 'lineage'],
  },
  {
    id: 'snowpipe-streaming',
    term: 'Snowpipe & Snowpipe Streaming',
    category: 'Cloud Warehouse Ingestion',
    plainMeaning:
      'Snowpipe auto-loads micro-batch staged files triggered by S3 SQS / GCS Pub/Sub notifications; Snowpipe Streaming writes live event rows directly into Snowflake micro-partitions via serverless channels for sub-minute freshness.',
    howToUse:
      'Use Snowpipe (`AUTO_INGEST = TRUE`) for staged S3/GCS file drops; use Snowpipe Streaming + Kafka Connector when 5–15 second end-to-end latency is required.',
    whatItIs:
      'Serverless continuous ingestion services moving cloud files or streaming Kafka rows into Snowflake tables.',
    whyUsed:
      'Eliminates managing idle Virtual Warehouses just for continuous data loading.',
    whatIsUsed:
      'SQS/Pub/Sub event notifications, `COPY INTO` auto-ingest pipes, Snowpipe Streaming `InsertRows` SDK, and Iceberg/Dynamic table integration.',
    howUsed:
      'Pair Snowpipe with a deduplicated Stream/Dynamic Table downstream because Snowpipe file load tracks 14-day load history rather than row-level keys.',
    whereUsed:
      'Real-time Snowflake landing zones, Kafka-to-Snowflake telemetry ingestion, and automated cloud-bucket pipelines.',
    tradeOff:
      'Dropping thousands of tiny files every second into classic Snowpipe inflates per-file overhead—batch files to 10–100MB or switch to Snowpipe Streaming.',
    keywords: ['snowpipe', 'auto-ingest', 'sqs', 'copy into'],
  },
  {
    id: 'pii-governance-masking',
    term: 'PII Protection, Row-Level Security (RLS) & Dynamic Masking',
    category: 'Security, Privacy & Compliance',
    plainMeaning:
      'Protects sensitive user attributes via deterministic tokenization/hashing, column-level Dynamic Data Masking (`CURRENT_ROLE()`), and Row-Level Security (`ROW ACCESS POLICY`) pushed down to storage scans.',
    howToUse:
      'Tokenize PII cleanly at ingress, enforce RLS/Masking policies on shared Gold tables instead of maintaining duplicate redacted tables, and pair Deletion Vectors with GDPR purge SLAs.',
    whatItIs:
      'Policy-driven warehouse privacy architecture controlling both WHICH rows a role sees (RLS) and HOW sensitive columns render (Masking/Tokenization).',
    whyUsed:
      'Maintains one single source of truth without leaking emails, SSNs, or cross-tenant records across BI/GenAI consumers.',
    whatIsUsed:
      'BigQuery Policy Tags / Row-Level Access Policies, Snowflake Masking/Row Access Policies, Unity Catalog Masks, and salted HMAC tokenization.',
    howUsed:
      'Check caller role/group membership dynamically inside catalog policies before returning rows or passing RAG context to an LLM.',
    whereUsed:
      'Healthcare/Fintech warehouses, multi-tenant SaaS reporting, GDPR/CCPA compliance, and enterprise GenAI pipelines.',
    tradeOff:
      'Complex policy subqueries can block materialized view rewrites or result-cache sharing across different roles.',
    keywords: ['pii', 'gdpr', 'masking', 'tokenization', 'row-level security', 'rls', 'row access policy', 'column masking'],
  },
];

function containsGlossaryKeyword(haystack: string, kw: string): boolean {
  const lowerKw = kw.toLowerCase();
  if (/^[a-z0-9_ -]+$/.test(lowerKw)) {
    const escaped = lowerKw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`(?:^|[^a-z0-9_])${escaped}(?:$|[^a-z0-9_])`);
    return re.test(haystack);
  }
  return haystack.includes(lowerKw);
}

export function matchGlossaryTermsForText(
  textBlob: string,
  maxTerms = 8,
  context?: { title?: string; language?: string; trackId?: string }
): StudyGuideTermDetail[] {
  const lower = textBlob.toLowerCase();
  const titleLower = (context?.title || '').toLowerCase();
  const scored: Array<{ entry: StudyGuideGlossaryEntry; score: number }> = [];

  for (const entry of STUDY_GUIDE_GLOSSARY) {
    let score = 0;
    for (const kw of entry.keywords) {
      if (containsGlossaryKeyword(lower, kw)) {
        score += kw.length > 5 ? 3 : 2;
        if (titleLower && containsGlossaryKeyword(titleLower, kw)) {
          score += 5;
        }
      }
    }
    if (score > 0) {
      if (
        (context?.language === 'pyspark' || context?.trackId === 'spark') &&
        entry.category.includes('PySpark')
      ) {
        score += 5;
      } else if (
        context?.language === 'sql' &&
        entry.category.startsWith('SQL')
      ) {
        score += 2;
      }
      scored.push({ entry, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);

  return scored.slice(0, maxTerms).map(({ entry }) => ({
    term: entry.term,
    category: entry.category,
    plainMeaning: entry.plainMeaning,
    howToUse: entry.howToUse,
    whatItIs: entry.whatItIs,
    whyUsed: entry.whyUsed,
    whatIsUsed: entry.whatIsUsed,
    howUsed: entry.howUsed,
    whereUsed: entry.whereUsed,
    tradeOff: entry.tradeOff,
  }));
}
