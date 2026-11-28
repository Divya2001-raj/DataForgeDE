import { McqSet } from '../../types/platform';
import { buildMcqSet } from './helpers';

export const SQL_SETS_3_4: McqSet[] = [
  buildMcqSet({
    id: 'mcq-sql-03',
    setNumber: 3,
    trackId: 'sql',
    trackSetIndex: 3,
    title: 'BigQuery Partition Pruning, Clustering & UNNEST Fan-Out',
    focusSummary: 'Sargable partition filters, clustering column order, ARRAY<STRUCT> UNNEST pitfalls, and BigQuery slot/shuffle contention.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Explains how BigQuery lays out Capacitor columnar blocks on Colossus and why query syntax controls TB scanned and slot bottlenecks.',
        explanation:
          'At Google Cloud Consulting scale, writing "correct" SQL that scans 10 TB instead of 10 GB is a failing answer. BigQuery separates storage (Colossus) from compute (Dremel slots). Partitioning splits a table into coarse physical slices (usually by DAY), and Clustering sorts data inside each partition by up to 4 columns so BigQuery skips irrelevant metadata blocks.',
        keyTerms: [
          {
            term: 'Partition Pruning',
            definition: 'Skipping entire physical partitions during planning/execution because the WHERE clause restricts the partition column using a constant or sargable range.',
          },
          {
            term: 'Clustering (CLUSTER BY)',
            definition: 'Co-locating and sorting rows inside each partition by up to 4 columns in priority order so block min/max headers prune irrelevant data.',
          },
          {
            term: 'UNNEST Fan-Out',
            definition: 'Flattening an ARRAY column via CROSS JOIN UNNEST(arr), which multiplies each parent row by the array length—and silently drops parent rows whose array is empty unless LEFT JOIN UNNEST is used.',
          },
          {
            term: 'Slot Contention & Shuffle',
            definition: 'Slots are BigQuery virtual CPUs. Heavy GROUP BY / JOIN / ORDER BY stages move data across network shuffle tiers; skewed keys stall individual slots.',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Traces how wrapping a partitioned timestamp column inside a function defeats pruning and how a tiny rewrite saves 99% of scan cost.',
        title: 'Fixing Non-Sargable Partition Pruning on 10 TB Clickstream',
        input: 'Table clickstream partitioned by DATE(event_ts) (10 TB across 1,000 days). Query: WHERE FORMAT_DATE("%Y-%m", event_ts) = "2026-03".',
        transformation:
          'FORMAT_DATE wraps event_ts in a runtime expression, forcing BigQuery to read all 1,000 partitions (10 TB). Rewriting to WHERE event_ts >= "2026-03-01" AND event_ts < "2026-04-01" allows static partition elimination of 970 days.',
        output: 'Bytes billed drops from 10.0 TB ($50/run) to 300 GB ($1.50/run) with identical rows.',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Lists concrete BigQuery DDL and SQL rules that keep bytes scanned and slot-ms minimal.',
        steps: [
          {
            stepTitle: 'Step 1: Keep Partition Columns Unwrapped in WHERE',
            detail: 'Compare the raw partition column directly against literal/parameter bounds (`ts >= @start AND ts < @end`). Avoid `DATE(ts) = ...` when the column itself is TIMESTAMP-partitioned, or check table DDL carefully.',
          },
          {
            stepTitle: 'Step 2: Order CLUSTER BY High-Selectivity Filter Columns First',
            detail: 'Put the column most frequently filtered with `=` first (e.g., `CLUSTER BY tenant_id, country, event_type`), followed by range/grouping columns. Filtering only on the 3rd cluster column yields weak pruning.',
          },
          {
            stepTitle: 'Step 3: Aggregate Inside UNNEST Scalar Subqueries Instead of CROSS JOIN When Counting',
            detail: 'To summarize nested `items` per order without duplicating `order_total`, run `(SELECT SUM(i.qty) FROM UNNEST(o.items) i)` inside SELECT instead of `CROSS JOIN UNNEST(o.items)`.',
          },
          {
            stepTitle: 'Step 4: Use LEFT JOIN UNNEST When Empty Arrays Must Survive',
            detail: 'Comma-syntax `FROM orders, UNNEST(items)` is an implicit CROSS JOIN that drops orders with 0 items!',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Gives you a systematic diagnostic playbook when an interviewer shows a slow or expensive BigQuery plan.',
        clarifyingChecks: [
          'What is the partition column type (DAY DATE vs TIMESTAMP vs ingestion-time `_PARTITIONTIME`)?',
          'Can `items` arrays be empty `[]` or NULL?',
          'Are we paying On-Demand ($/TB scanned) or Editions/Flat-Rate slots (slot-hours bottlenecked)?',
        ],
        baselineToOptimal:
          'Baseline uses `SELECT *`, unwrapped non-sargable functions on partition keys, and `CROSS JOIN UNNEST`. Optimal selects explicit columns, uses half-open range predicates on partition/cluster keys, and computes array rollups via correlated scalar UNNEST.',
        commonTraps: [
          'Using `LIMIT 10` on `SELECT *` in On-Demand BigQuery still bills for scanning the entire table unless partitioned/clustered.',
          'Putting a partition filter inside an `OR` or on the right side of a `LEFT JOIN` without filtering the partition table directly.',
          'Partitioning by `user_id` or fine-grained hourly buckets on sparse data, hitting BigQuery’s 10,000-partition-per-table ceiling.',
        ],
      },
    },
    items: [
      {
        difficulty: 'Medium',
        conceptTag: 'Non-Sargable Partition Filter',
        scenarioPrompt:
          'Your table `events` (12 TB, 4 years) is partitioned by `DAY(event_ts)`. A dashboard query scans **all 12 TB** despite filtering for March 2026. What caused full-table scan and what fixes it?',
        codeLanguage: 'sql',
        codeSnippet: `SELECT user_id, COUNT(*)
FROM analytics.events
WHERE FORMAT_TIMESTAMP('%Y-%m', event_ts) = '2026-03'
GROUP BY 1;`,
        options: [
          'BigQuery requires `SELECT *` for partition pruning to activate.',
          'Wrapping `event_ts` inside `FORMAT_TIMESTAMP` makes the predicate non-sargable; rewriting to `event_ts >= TIMESTAMP "2026-03-01" AND event_ts < TIMESTAMP "2026-04-01"` enables static partition pruning.',
          'Adding `REQUIRE PARTITION FILTER` automatically converts FORMAT_TIMESTAMP to a range scan.',
          'Changing `COUNT(*)` to `COUNT(1)` triggers partition pruning.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'BigQuery cannot invert arbitrary string formatting functions during planning to know which date partitions match. An explicit half-open timestamp range enables static partition elimination before scanning.',
          whyOptionsFail: [
            'Selecting fewer columns reduces bytes scanned on columnar storage; SELECT * makes scans *more* expensive.',
            'Verified: direct range predicates on the partition column unlock static partition pruning.',
            'require_partition_filter rejects non-pruning queries with an error rather than rewriting them.',
            'COUNT(1) and COUNT(*) are identical in BigQuery and do not affect pruning.',
          ],
          interviewerFollowUp:
            'If a query dynamically computes `WHERE event_ts >= (SELECT MAX(cutoff) FROM config)`, does BigQuery perform *static* or *dynamic* pruning?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'LIMIT Does Not Reduce Scan Cost',
        scenarioPrompt:
          'An analyst runs `SELECT * FROM prod.raw_clicks LIMIT 10` on an 8 TB unpartitioned table in On-Demand pricing mode, thinking `LIMIT 10` is cheap. What happens to the query bill?',
        options: [
          'BigQuery reads only the first 10 rows (~4 KB) and charges $0.00.',
          'Without partitioning/clustering, `SELECT * ... LIMIT 10` can still scan huge portions (or all 8 TB) of columnar storage before applying LIMIT; use `TABLESAMPLE SYSTEM (0.01 PERCENT)` or BigQuery Table Preview (`bq head`) for free inspection.',
          'LIMIT 10 charges 10% of the table size.',
          'BigQuery automatically clusters by row insertion order so LIMIT 10 reads 10 KB.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'BigQuery On-Demand bills per byte read from referenced columns. Because `SELECT *` reads every column and distributed workers scan shards in parallel before `LIMIT`, scanning an 8 TB table with `SELECT * LIMIT 10` can incur full-table scan charges. The Storage API / Console Preview (`bq head`) is free.',
          whyOptionsFail: [
            'Only unbilled preview APIs or small single-block reads avoid large scans—distributed SQL workers still scan wide column chunks.',
            'Verified: SELECT * + LIMIT still reads columnar files; preview/TABLESAMPLE avoids unnecessary scan bills.',
            'BigQuery does not bill percentages based on the LIMIT integer.',
            'Unless CLUSTER BY is configured, data has no guaranteed sort order.',
          ],
          interviewerFollowUp:
            'Why does `SELECT event_id FROM prod.raw_clicks` cost dramatically less than `SELECT * FROM prod.raw_clicks` in BigQuery?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Implicit Comma UNNEST Drops Empty Arrays',
        scenarioPrompt:
          'You flatten `orders.line_items` (`ARRAY<STRUCT>`) to count orders and items: `SELECT COUNT(DISTINCT o.order_id), COUNT(li.sku) FROM orders o, UNNEST(o.line_items) AS li`. Why does `COUNT(DISTINCT o.order_id)` drop by 12% compared to `SELECT COUNT(*) FROM orders`?',
        options: [
          'Comma syntax `FROM orders o, UNNEST(o.line_items)` is an implicit `CROSS JOIN`, which completely drops any order whose `line_items` array is empty `[]` or `NULL`. Use `LEFT JOIN UNNEST(o.line_items) AS li`.',
          'UNNEST deduplicates identical SKUs across different orders automatically.',
          'COUNT(DISTINCT) ignores orders with more than 5 items.',
          'BigQuery only scans the first 88% of an ARRAY column.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'In SQL, `FROM a, UNNEST(a.arr)` is shorthand for `FROM a CROSS JOIN UNNEST(a.arr)`. Crossing a row with an empty set (0 elements) yields 0 rows! `LEFT JOIN UNNEST(o.line_items)` preserves parent rows with NULL `li`.',
          whyOptionsFail: [
            'Verified: comma-UNNEST is a CROSS JOIN and drops empty/NULL arrays; LEFT JOIN UNNEST preserves them.',
            'UNNEST emits every element in the array without deduplicating.',
            'COUNT(DISTINCT) has no array-length cap.',
            'UNNEST reads 100% of array elements.',
          ],
          interviewerFollowUp:
            'If `orders` is guaranteed unique per `order_id`, how can you compute `item_count` per order *without* any `JOIN UNNEST` at the outer level?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Scalar UNNEST Subquery vs Fan-Out',
        scenarioPrompt:
          'Each `order` row contains `order_tax` and `items ARRAY<STRUCT<price NUMERIC, qty INT64>>`. You need `SUM(order_tax)` and `SUM(item_subtotal)` per `country` in one scan without inflating `order_tax`. Which SQL is cleanest and fastest?',
        options: [
          'Use `CROSS JOIN UNNEST(items)` and divide `order_tax` by `ARRAY_LENGTH(items)`.',
          'Compute `(SELECT SUM(i.price * i.qty) FROM UNNEST(o.items) AS i)` inside `SUM(...)` in SELECT without flattening the outer `orders` rows.',
          'Join `orders` to a separate flattened copy of `orders` on `order_id`.',
          'Use `SELECT DISTINCT order_tax` inside SUM.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'A correlated scalar subquery `UNNEST(o.items)` executes locally per row inside BigQuery’s vectorized engine with zero shuffle and zero parent-row fan-out, preserving `order_tax` grain exactly (wrapping empty arrays with `COALESCE(..., 0)`).',
          whyOptionsFail: [
            'Dividing by ARRAY_LENGTH fails with division-by-zero when `items` is empty `[]` and drops empty-array rows in CROSS JOIN.',
            'Verified: inline scalar UNNEST keeps parent grain intact with zero shuffle.',
            'Self-joining a 10 TB table doubles scan cost and adds a huge shuffle.',
            'SUM(DISTINCT order_tax) corrupts totals when multiple orders share the same tax amount.',
          ],
          interviewerFollowUp:
            'What happens if `o.items` is empty `[]` inside `(SELECT SUM(i.price) FROM UNNEST(o.items) i)`—does it return `0` or `NULL`?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Clustering Key Ordering',
        scenarioPrompt:
          'Queries against `telemetry` (50 TB, partitioned by `event_date`) predominantly filter by `WHERE tenant_id = ? AND device_id = ?` (90% of queries) and occasionally by `status = "ERR"` (10%). Someone created `CLUSTER BY status, device_id, tenant_id`. Why is clustering barely pruning blocks?',
        options: [
          'Clustering sorts hierarchically left-to-right: low-cardinality `status` first scatters a given `tenant_id` across every status bucket. Reorder to `CLUSTER BY tenant_id, device_id, status` so the primary equality key co-locates all tenant blocks.',
          'BigQuery only allows 1 column in CLUSTER BY.',
          'tenant_id must be an INT64 for clustering to work.',
          'Clustering only activates on unpartitioned tables.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'BigQuery clustering creates a composite sort order (first column -> second -> third). Putting a coarse column (`status`) or a column omitted from 90% of `WHERE` filters first prevents skipping blocks for `tenant_id`.',
          whyOptionsFail: [
            'Verified: CLUSTER BY order must place highest-frequency / high-selectivity equality keys first.',
            'BigQuery supports up to 4 clustering columns.',
            'STRING, DATE, INT64, GEOGRAPHY, and more are supported as cluster columns.',
            'Partitioned + clustered together is the standard BigQuery best practice.',
          ],
          interviewerFollowUp:
            'Why does BigQuery perform *automatic background re-clustering* at zero slot cost to you, whereas Snowflake charges credits for Auto-Clustering?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Partition Count Limit (10,000)',
        scenarioPrompt:
          'You design a `sensor_readings` table spanning 5 years of IoT data (`2021–2026`). A colleague suggests `PARTITION BY TIMESTAMP_TRUNC(event_ts, HOUR)` to optimize hourly jobs. What breaks?',
        options: [
          '5 years × 365 days × 24 hours = 43,800 hourly partitions, exceeding BigQuery’s **10,000-partition-per-table limit**! Partition by `DAY` and put `event_ts` (or `device_id, event_ts`) in `CLUSTER BY`.',
          'BigQuery does not support HOUR granularity on TIMESTAMP columns.',
          'Hourly partitions automatically double storage costs per GB.',
          'Hourly partitions disable streaming inserts.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'BigQuery enforces a hard cap of 10,000 partitions per table (43,800 hours > 10,000). Day partitioning uses ~1,825 partitions over 5 years, and clustering by `event_ts` prunes sub-day time ranges inside each daily partition.',
          whyOptionsFail: [
            'Verified: 5 years of hourly partitions exceeds the 10,000-partition ceiling; use DAY + CLUSTER BY.',
            'HOUR partitioning *is* supported in BigQuery (just bounded by 10,000 total partitions ≈ 416 days).',
            'Storage price per GB is identical regardless of partition granularity.',
            'Streaming Storage Write API works on hourly-partitioned tables within the 10,000 limit.',
          ],
          interviewerFollowUp:
            'When would integer-range partitioning (`RANGE_BUCKET`) make sense instead of time partitioning?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'UNNEST WITH OFFSET Preserving Array Order',
        scenarioPrompt:
          'A session `route_steps` `ARRAY<STRING>` stores the ordered pages a user visited (`["/home", "/search", "/checkout"]`). After flattening with `UNNEST`, how do you preserve each page’s exact step position (`0, 1, 2`)?',
        options: [
          'Rely on `SELECT` output order without an explicit index—SQL preserves array order.',
          'Use `FROM sessions LEFT JOIN UNNEST(route_steps) AS page WITH OFFSET AS step_idx` and keep `step_idx` explicitly.',
          'Sort alphabetically by `page` after UNNEST.',
          'Use `ROW_NUMBER() OVER (PARTITION BY session_id)` without ORDER BY.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Relational tables and distributed shuffles do not guarantee row ordering after `UNNEST`. `WITH OFFSET AS step_idx` binds each element’s exact 0-based array index as a column you can filter or order by later.',
          whyOptionsFail: [
            'Distributed shuffles/joins freely reorder flattened rows unless an explicit offset is captured.',
            'Verified: WITH OFFSET captures deterministic 0-based sequence index.',
            'Alphabetical sorting destroys chronological visit order.',
            'ROW_NUMBER() without ORDER BY assigns arbitrary numbers across distributed workers.',
          ],
          interviewerFollowUp:
            'How do you rebuild two parallel arrays (`items` and `quantities`) by aligning `offset` indices?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'BigQuery Shuffle Skew & Broadcast Limit',
        scenarioPrompt:
          'A BigQuery join between `fact_clicks` (2 TB) and `dim_campaigns` (120 MB) hits a "Resources exceeded during shuffle" error because 85% of clicks have `campaign_id = -1` (unattributed traffic). What fixes the skew?',
        options: [
          'Because `campaign_id = -1` exists in `dim_campaigns` and is huge in `fact_clicks`, all `-1` rows hash-shuffle to one slot. Filter/split `campaign_id = -1` (or `IS NULL`) into a separate branch (`UNION ALL`), or ensure `dim_campaigns` (< 150 MB) triggers a broadcast join without shuffling `fact_clicks`.',
          'Add `ORDER BY campaign_id` to `fact_clicks` before the join.',
          'Convert `campaign_id` from INT64 to FLOAT64.',
          'Change `LEFT JOIN` to `RIGHT JOIN`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Sentinel keys like `-1` or `NULL` route massive fractions of the fact table to a single hash bucket. Handling `-1` separately via `IF(campaign_id = -1, ...)` or splitting `WHERE campaign_id != -1` + `UNION ALL` eliminates single-slot skew, and small dimensions (<~150 MB) allow broadcast joins.',
          whyOptionsFail: [
            'Verified: isolating sentinel hot keys (`-1`/`NULL`) eliminates single-slot shuffle bottlenecks.',
            'Global ORDER BY funnels all 2 TB through final merge stages, worsening slot pressure.',
            'FLOAT64 still hashes `-1.0` to a single bucket.',
            'Swapping join side does not remove `-1` key skew in BigQuery hash joins.',
          ],
          interviewerFollowUp:
            'In BigQuery, why is ordering `large_table LEFT JOIN small_table` (large on left) historically a helpful hint for broadcast join planning?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Materialized Views vs Scheduled Queries',
        scenarioPrompt:
          'Executive dashboards hit a 20 TB raw `ad_impressions` table every 5 minutes, aggregating spend by `(date, campaign_id, country)`. You want zero-code smart tuning where analysts keep querying the base table OR the rollup with sub-second freshness. What fits best in BigQuery?',
        options: [
          'Standard SQL `VIEW` over `ad_impressions`.',
          'BigQuery **Materialized View** (optionally paired with BI Engine) on `ad_impressions`—BigQuery automatically incrementally refreshes new partitions and transparently rewrites base-table queries to hit the MV.',
          'Scheduled query overwriting the 20 TB summary table every 5 minutes.',
          'Exporting to Cloud Storage CSV every hour.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'BigQuery Materialized Views maintain incremental aggregates automatically, stay strongly consistent with recent base-table appends, and support smart query rewriting even when dashboards still query the base table.',
          whyOptionsFail: [
            'A standard VIEW stores only SQL and re-scans 20 TB on every dashboard load.',
            'Verified: BigQuery MVs provide incremental maintenance + automatic query rewrite.',
            'Full overwrites every 5 minutes burn huge slots and introduce staleness.',
            'CSV exports break sub-second freshness and lose columnar BigQuery performance.',
          ],
          interviewerFollowUp:
            'Which SQL constructs (e.g., `LEFT JOIN` or `AVG` vs `SUM/COUNT`) are restricted or disallowed inside BigQuery incremental Materialized Views?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Ingestion-Time _PARTITIONTIME vs Event Column',
        scenarioPrompt:
          'Your table uses BigQuery ingestion-time partitioning (`_PARTITIONTIME`). Backfilled historical records from 2024 were loaded today (`2026-04-01`). An analyst runs `WHERE _PARTITIONDATE = "2024-06-15"` and gets 0 rows. Why?',
        options: [
          'Ingestion-time `_PARTITIONTIME` tracks *when BigQuery received the row* (`2026-04-01`), NOT the business `event_ts` inside the payload! For late-arriving/backfilled event analytics, partition by the business `DATE(event_ts)` column instead.',
          '_PARTITIONDATE only stores the last 7 days.',
          'BigQuery requires `_PARTITIONTIME` to be cast to STRING first.',
          'Historical rows are automatically moved to Coldline Archive after 30 days.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Ingestion-time partitioning assigns `_PARTITIONDATE` to the load timestamp. Backfilling 2024 events today puts them in today’s partition unless explicitly loaded into decorated partitions (`table$20240615`) or partitioned by a real `event_date` column.',
          whyOptionsFail: [
            'Verified: _PARTITIONTIME reflects arrival time, not business event time.',
            '_PARTITIONDATE retains full table history.',
            '_PARTITIONDATE is already a DATE type.',
            'Coldline/90-day long-term storage pricing is billing-only and never hides rows.',
          ],
          interviewerFollowUp:
            'When is ingestion-time `_PARTITIONTIME` still preferred in raw Bronze landing tables?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'SELECT * EXCEPT & Columnar Cost',
        scenarioPrompt:
          'A wide table has 180 columns (including a 10 KB `raw_json_payload` column) and totals 40 TB. A query needs 5 columns and writes `SELECT * EXCEPT (raw_json_payload)`. Why is it still far more expensive than listing the 5 needed columns?',
        options: [
          'Columnar Capacitor storage charges per column read: `SELECT * EXCEPT (1 col)` still reads all remaining **179 columns** (~30+ TB) instead of just the 5 needed columns!',
          'EXCEPT removes rows, not columns.',
          'BigQuery blocks SELECT * EXCEPT on partitioned tables.',
          'raw_json_payload is still billed when listed in EXCEPT.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'In columnar stores (BigQuery Capacitor, Parquet, Snowflake), every column referenced in SELECT is physically read from storage. Excluding 1 column out of 180 still reads 179 columns.',
          whyOptionsFail: [
            'Verified: 179 columns read vs 5 columns read drives ~35x higher scan cost.',
            'EXCEPT inside SELECT * excludes columns (unlike set operator EXCEPT DISTINCT).',
            'SELECT * EXCEPT is valid on partitioned tables.',
            'Excluded columns are pruned, not billed—the remaining 179 are the problem.',
          ],
          interviewerFollowUp:
            'Do columns listed inside `WHERE` (but not `SELECT`) still count toward BigQuery bytes billed?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Search Index on Unstructured JSON/Logs',
        scenarioPrompt:
          'Support engineers run needle-in-a-haystack substring searches (`WHERE SEARCH(log_body, "err_99412")` or `JSON` trace IDs) over 80 TB of application logs in BigQuery. Clustering by `trace_id` isn’t feasible because `trace_id` sits inside nested free-text logs. What BigQuery feature accelerates point lookups?',
        options: [
          'Create a BigQuery **Search Index** (`CREATE SEARCH INDEX idx ON logs(ALL COLUMNS)` or `log_body`) and query with the `SEARCH()` function.',
          'Create a B-Tree primary key with `ENFORCED`.',
          'Convert `log_body` to `BYTES` and cluster by it.',
          'Partition by `log_body`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'BigQuery Search Indexes build inverted token indexes over STRING and JSON columns, enabling `SEARCH()` queries to skip nearly all data blocks that lack the token.',
          whyOptionsFail: [
            'Verified: BigQuery Search Indexes + SEARCH() create inverted indexes for text/JSON needle lookups.',
            'BigQuery PKs are NOT ENFORCED metadata hints for query optimization, not physical B-Trees.',
            'Clustering only tracks prefix/range bounds on the full string, useless for mid-string tokens inside a log line.',
            'Cannot partition by high-cardinality text.',
          ],
          interviewerFollowUp:
            'Why does `WHERE log_body LIKE "%err_99412%"` fail to leverage a BigQuery Search Index unless rewritten with `SEARCH()`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Cross-Region Join & Dataset Co-location',
        scenarioPrompt:
          'A team tries to join `US`-region `orders` with `asia-south1` (Mumbai) `store_dim` inside a single BigQuery SQL query. What happens?',
        options: [
          'BigQuery rejects cross-location joins directly; you must replicate/copy the small dimension dataset via BigQuery Data Transfer / Cross-Region Dataset Replication (or Omni) into the same region first.',
          'BigQuery silently streams data across continents with a 10% surcharge.',
          'Cross-region joins work only if you use `EXTERNAL_QUERY`.',
          'Only `EU` and `US` can be joined together.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'BigQuery enforces strict data residency/locality: every table referenced in a single query must reside in the exact same region or multi-region. Cross-region dataset replication/scheduled copies bring small dimensions local.',
          whyOptionsFail: [
            'Verified: BigQuery queries cannot span regions; replicate small dimensions into the compute region.',
            'Cross-region queries throw a location mismatch error.',
            'EXTERNAL_QUERY bridges Cloud SQL/Spanner in the same region, not cross-region BQ tables.',
            'US and EU also cannot be joined directly in one query.',
          ],
          interviewerFollowUp:
            'For compliance (India DPDP), why is replicating *masked/aggregated* `store_dim` from Mumbai to US acceptable while copying raw PII to US is forbidden?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Order By Inside Subquery Waste',
        scenarioPrompt:
          'An engineer writes `WITH sorted AS (SELECT * FROM huge_tbl ORDER BY ts) SELECT user_id, COUNT(*) FROM sorted GROUP BY user_id`. How does `ORDER BY ts` inside the CTE affect BigQuery performance?',
        options: [
          'It speeds up `GROUP BY user_id` by pre-sorting timestamps.',
          'BigQuery either eliminates the un-used inner `ORDER BY` (or if forced with `LIMIT`, funnels 100% of rows through a single-slot global sort bottleneck), wasting slots without improving `GROUP BY user_id`.',
          'It clusters the output table permanently by `ts`.',
          'It reduces bytes scanned from Colossus by 50%.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Global `ORDER BY` without `LIMIT` inside a CTE is either discarded by the optimizer or, if paired with `LIMIT`/materialization, becomes a massive single-stage global sort bottleneck that does nothing to help a hash aggregation on `user_id`.',
          whyOptionsFail: [
            'Sorting by `ts` does not pre-sort `user_id` for GROUP BY.',
            'Verified: inner ORDER BY without top-K adds pointless sort cost or is ignored.',
            'CTEs do not mutate physical storage clustering.',
            'Sorting happens in compute after storage scan.',
          ],
          interviewerFollowUp:
            'When *does* an inner `ORDER BY ... LIMIT N` make total sense in BigQuery?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'BigQuery JSON vs Native STRUCT/ARRAY',
        scenarioPrompt:
          'You store 5B daily telemetry events with 12 consistently present fields (`user_id`, `lat`, `lon`, `app_ver`, ...). Should you store them as a raw `STRING` JSON blob, `JSON` type, or native `STRUCT` / typed columns?',
        options: [
          'Native typed columns or `STRUCT`—Capacitor stores every leaf field in its own compressed columnar file, enabling column pruning (`SELECT lat`), dictionary/RLE compression, and 5–10x lower scan costs than parsing `STRING` JSON at query time.',
          'Raw `STRING` JSON because strings compress better than INT64/FLOAT64.',
          'Always `JSON` type because BigQuery never charges scan fees on JSON fields.',
          'Store each field as a separate row in an EAV (Entity-Attribute-Value) table.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Native columns / STRUCTs are shredded into independent Capacitor sub-columns. Querying 2 fields out of 12 reads only those 2 columns rather than scanning and parsing the entire JSON string on every query.',
          whyOptionsFail: [
            'Verified: native typed columns / STRUCTs shred into columnar storage for pruning and high compression.',
            'Raw JSON repeats key names 5B times and forces full-string scans + runtime parsing.',
            'JSON columns still bill full bytes read from the JSON column.',
            'EAV explodes row count 12x and forces painful self-joins.',
          ],
          interviewerFollowUp:
            'When is BigQuery’s native `JSON` type (with partial column extraction) genuinely the better choice over rigid `STRUCT`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Dynamic Partition Pruning with Subquery',
        scenarioPrompt:
          'A query filters a 30 TB partitioned table using `WHERE event_date = (SELECT MAX(latest_dt) FROM metadata_ctrl)`. Why might you check the Execution Details ("Bytes read" vs "Estimate") before running in production?',
        options: [
          'BigQuery’s dry-run validator cannot evaluate the scalar subquery at compile time, so the upfront cost *estimate* shows all 30 TB even though runtime **dynamic partition pruning** actually skips 99.9% of partitions once `MAX(latest_dt)` resolves.',
          'Dynamic subqueries always force a full 30 TB read at runtime.',
          'metadata_ctrl cannot be queried inside the same SQL statement as a partitioned table.',
          'MAX(latest_dt) forces BigQuery to convert `event_date` to STRING.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Dry-run/estimation runs before reading `metadata_ctrl`, so the estimated bytes appear huge. At execution time, BigQuery resolves the small control query first and injects dynamic partition pruning—unless the table has `require_partition_filter = true`, which blocks compile-time non-literal filters!',
          whyOptionsFail: [
            'Verified: runtime dynamic pruning saves bytes, though dry-run shows unpruned estimate and `require_partition_filter` can reject it.',
            'BigQuery *does* support dynamic partition pruning on simple scalar/broadcast subqueries.',
            'Control tables can be queried normally.',
            'Types remain DATE.',
          ],
          interviewerFollowUp:
            'If `require_partition_filter = true` rejects your subquery filter, how do you orchestrate the literal date injection cleanly in Airflow/Dataform/BigQuery Scripting?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'APPROX_COUNT_DISTINCT vs Exact',
        scenarioPrompt:
          'A marketing dashboard displays daily unique visitors across 800M raw events. Replacing `COUNT(DISTINCT user_id)` with `APPROX_COUNT_DISTINCT(user_id)` cuts slot-ms by 85%. What trade-off must you confirm with stakeholders?',
        options: [
          '`APPROX_COUNT_DISTINCT` uses HyperLogLog++ with ~0.5%–1% relative error (non-deterministic exact tie counts), making it ideal for web telemetry dashboards but unsuitable for financial invoice counts.',
          'APPROX_COUNT_DISTINCT drops 50% of distinct users randomly.',
          'APPROX_COUNT_DISTINCT only works on INT64 IDs.',
          'APPROX_COUNT_DISTINCT ignores WHERE filters.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Exact COUNT(DISTINCT) requires shuffling every distinct ID across slots to deduplicate; HyperLogLog++ maintains fixed ~KB registers per group with ~0.65% standard error.',
          whyOptionsFail: [
            'Verified: HLL++ trades <1% statistical variance for dramatic memory/shuffle savings.',
            'Error is <1% typical, nowhere near 50%.',
            'Works on STRING, BYTES, INT64, etc.',
            'Respects all WHERE filters normally.',
          ],
          interviewerFollowUp:
            'Why can you aggregate `HLL_COUNT.INIT` sketches from daily tables into weekly/monthly uniques, whereas you *cannot* sum pre-computed `COUNT(DISTINCT)` numbers across days?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Cross Join Range Join Optimization',
        scenarioPrompt:
          'You match 50M IP click events (`ip_int`) against 2M non-overlapping CIDR IP ranges (`ip_start <= ip_int AND ip_int <= ip_end`). A naive inequality join runs for hours via Cartesian cross-product. How do you make it fast in BigQuery?',
        options: [
          'Bucket IPs into coarse prefix keys (e.g., `/16` prefix `DIV(ip_int, 65536)` or `GENERATE_ARRAY` across small range buckets) so the join adds an equi-join key `ON e.prefix = r.prefix AND e.ip_int BETWEEN r.ip_start AND r.ip_end`.',
          'Use `CROSS JOIN` with `ORDER BY ip_int` on both sides.',
          'Replace `<=` with `<>` and `NOT EXISTS`.',
          'Add `LIMIT 1000000` inside the subquery.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Pure range joins (`BETWEEN`) lack an equality key, forcing 50M × 2M = 100 trillion comparisons. Adding an integer bucket/prefix equi-join key turns it into a partitioned hash join, checking `BETWEEN` only within tiny matching buckets.',
          whyOptionsFail: [
            'Verified: bucket/prefix equi-join key avoids quadratic inequality join explosion.',
            'CROSS JOIN + ORDER BY still checks 100 trillion pairs.',
            'Inequality `<>` still has no hash equi-join key.',
            'LIMIT truncates valid data silently.',
          ],
          interviewerFollowUp:
            'What happens if a single large `/8` CIDR block spans 256 `/16` buckets—how do you ensure it still matches every child event?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'SAFE_CAST Prevent Pipeline Poisoning',
        scenarioPrompt:
          'One malformed CSV row has `"N/A"` in the `amount` column, crashing the entire nightly BigQuery `CAST(amount AS NUMERIC)` transform. What built-in function prevents 1 bad row from failing the 10M-row batch?',
        options: [
          'SAFE_CAST(amount AS NUMERIC) combined with routing `WHERE raw_amount IS NOT NULL AND SAFE_CAST(raw_amount AS NUMERIC) IS NULL` to a quarantine/DLQ table.',
          'TRY_PARSE_INT(amount) with AUTO_COMMIT.',
          'CAST(amount AS ANY).',
          'COALESCE(CAST(amount AS NUMERIC), 0).',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'SAFE_CAST returns NULL instead of throwing on invalid formats. Pairing it with a dead-letter/quarantine filter ensures bad rows are audited without silently turning `"N/A"` into `0` revenue.',
          whyOptionsFail: [
            'Verified: SAFE_CAST + DLQ audit prevents single-row batch crashes without hiding errors.',
            'Not BigQuery syntax.',
            'ANY is not a valid target SQL type.',
            'CAST runs before COALESCE and still crashes on `"N/A"`.',
          ],
          interviewerFollowUp:
            'Why is blindly writing `COALESCE(SAFE_CAST(amount AS NUMERIC), 0)` dangerous for financial reporting?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Slots: On-Demand vs Editions Autoscaling',
        scenarioPrompt:
          'A team has steady 24/7 ad-hoc queries plus huge 2 AM batch runs consuming 15 TB/day. Under BigQuery **Editions (Autoscaling)**, why might a poorly tuned cross-join suddenly inflate their monthly bill even though bytes scanned didn’t grow?',
        options: [
          'Editions bill by **slot-hours (compute CPU)** rather than TB scanned! An unoptimized CPU/shuffle-heavy cross-join or regex explosion spins up max autoscaled slots and burns compute budget even on small tables.',
          'Editions automatically charge 5x more per TB stored.',
          'Autoscaling disables partition pruning.',
          'Editions bill per SQL line count.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'On-Demand bills purely on bytes read ($6.25/TB), whereas Editions bill on slot-hours consumed. Compute-heavy stages (nested regexes, huge shuffles, cross-joins, UDFs) over small tables can max out autoscaling slots and spike Editions cost.',
          whyOptionsFail: [
            'Verified: Editions shift cost optimization from bytes-read-only to compute slot-ms + shuffle efficiency.',
            'Storage pricing is separate from slot Editions.',
            'Partition pruning works identically in both models.',
            'Billing is slot-second based (100-slot increments, 1-min minimum), not line count.',
          ],
          interviewerFollowUp:
            'How do you combine a low baseline slot commitment with `max_slots` autoscaling caps to balance 2 AM SLAs against runaway BI queries?',
        },
      },
    ],
  }),
  buildMcqSet({
    id: 'mcq-sql-04',
    setNumber: 4,
    trackId: 'sql',
    trackSetIndex: 4,
    title: 'Idempotent MERGE, ARRAY_AGG & Query Plan Optimization',
    focusSummary: 'MERGE cardinality crashes, ARRAY_AGG vs ROW_NUMBER memory, BigQuery CTE re-evaluation, and partition-aware incremental loads.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Explains how production SQL pipelines mutate target tables safely via MERGE, deduplication, and execution-plan tuning.',
        explanation:
          'Writing a SELECT query is only half the SQL interview. Production Data Engineers spend most of their time writing idempotent incremental pipelines (MERGE / insert_overwrite) that survive retries, deduplicate CDC streams, and avoid scanning entire history tables during updates.',
        keyTerms: [
          {
            term: 'Idempotent MERGE',
            definition: 'An upsert statement that produces the exact same target table state whether executed once or re-run five times after an Airflow failure.',
          },
          {
            term: 'MERGE Cardinality Error',
            definition: 'The fatal error ("UPDATE/MERGE must match at most one source row for each target row") thrown when multiple source rows share the same join key.',
          },
          {
            term: 'CTE Inlining vs Materialization',
            definition: 'By default, BigQuery inlines non-recursive CTEs—meaning if a CTE is referenced 3 times downstream, it may compute 3 separate scans unless cached or scripted into a TEMP TABLE.',
          },
          {
            term: 'Deterministic Tie-Breaker',
            definition: 'A secondary ordering column (like ingestion_seq or event_id) ensuring deduplication always picks the exact same winning row on retries.',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Shows why merging un-deduplicated CDC batches crashes and how pre-dedup + partition pruning fixes both correctness and cost.',
        title: 'Partition-Pruned Idempotent CDC MERGE in BigQuery',
        input: 'Target orders (10 TB, partitioned by order_date). Source staging_cdc (50 MB) contains 2 updates for order_id=101 (t1=10:00, t2=10:05).',
        transformation:
          'Step 1: Deduplicate staging_cdc per order_id using QUALIFY ROW_NUMBER() = 1 (ORDER BY updated_at DESC) and extract MIN/MAX affected order_date. Step 2: Constrain MERGE ON T.order_date BETWEEN min_dt AND max_dt AND T.order_id = S.order_id.',
        output: 'Target scans only affected date partitions (e.g. 80 GB instead of 10 TB) and updates order_id=101 cleanly with t2 state.',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Provides the 4 essential rules for bulletproofing SQL upserts and query plans.',
        steps: [
          {
            stepTitle: 'Step 1: Always Deduplicate the MERGE Source Subquery',
            detail: 'Never point MERGE directly at raw CDC/staging logs. Deduplicate in a subquery via QUALIFY ROW_NUMBER() = 1 or ARRAY_AGG(... LIMIT 1) first.',
          },
          {
            stepTitle: 'Step 2: Add Target Partition Bounds to MERGE ... ON',
            detail: 'Without an explicit partition predicate on the target (`AND T.event_date IN UNNEST(affected_dates)`), BigQuery MERGE scans ALL 10 TB of the target table!',
          },
          {
            stepTitle: 'Step 3: Materialize Multi-Use Expensive CTEs into TEMP TABLEs',
            detail: 'If an expensive 5-way join CTE is referenced by 3 downstream branches in a script, `CREATE TEMP TABLE tmp AS ...` prevents BigQuery from running it 3 times.',
          },
          {
            stepTitle: 'Step 4: Prefer ARRAY_AGG(... ORDER BY ts DESC LIMIT 1) for Latest-Row Dedup',
            detail: 'On huge tables, `GROUP BY key` + `ARRAY_AGG(t ORDER BY ts DESC LIMIT 1)[OFFSET(0)]` keeps only 1 struct in memory per key instead of sorting every row in a window buffer.',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Equips you with rapid performance & correctness checks when asked to optimize slow SQL or upserts.',
        clarifyingChecks: [
          'Can the staging batch contain multiple updates or deletes for the same primary key?',
          'Which target date partitions are touched by this incremental batch?',
          'Should deletes be hard-deleted (`DELETE`) or soft-deleted (`is_deleted = TRUE`) for audit/downstream CDC?',
        ],
        baselineToOptimal:
          'Baseline runs un-pruned MERGE directly on raw staging (crashes on duplicates + scans 100% of target) or deletes/re-inserts the entire table. Optimal extracts affected partition keys into a BigQuery script variable, deduplicates staging, and runs partition-pruned MERGE (or atomic partition `insert_overwrite`).',
        commonTraps: [
          'Assuming `WITH cte AS (...)` caches results automatically in BigQuery when referenced multiple times.',
          'Using `UPDATE/DELETE` inside `MERGE` without checking `S.updated_at > T.updated_at` (allowing stale replays to overwrite newer state!).',
          'Forgetting `FOR SYSTEM_TIME AS OF` or `CREATE OR REPLACE` atomicity when backfilling.',
        ],
      },
    },
    items: [
      {
        difficulty: 'Medium',
        conceptTag: 'MERGE Multi-Match Crash',
        scenarioPrompt:
          'Your hourly BigQuery `MERGE` job into `dim_users` crashed at 3 AM with: `"UPDATE/MERGE must match at most one source row for each target row"`. What happened?',
        codeLanguage: 'sql',
        codeSnippet: `MERGE prod.dim_users T
USING staging.user_cdc S
ON T.user_id = S.user_id
WHEN MATCHED THEN UPDATE SET T.tier = S.tier, T.updated_at = S.updated_at
WHEN NOT MATCHED THEN INSERT ROW;`,
        options: [
          'Two different users in `prod.dim_users` shared the same tier.',
          'The `staging.user_cdc` batch contained 2+ events for the same `user_id` (e.g., an upgrade followed by a profile edit in the same hour), making the target update ambiguous. Deduplicate `S` to 1 latest row per `user_id` first.',
          'BigQuery MERGE forbids `INSERT ROW` when `UPDATE` is present.',
          'S.updated_at had a NULL timestamp.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'SQL MERGE is undefined if 2+ source rows match 1 target row because the engine cannot guess which row wins. Wrapping `USING (...)` with `QUALIFY ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY updated_at DESC, event_seq DESC) = 1` guarantees <= 1 source row per key.',
          whyOptionsFail: [
            'Target-to-target tier duplicates do not violate MERGE; multiple *source* rows matching one *target* row do.',
            'Verified: duplicate source keys inside staging_cdc trigger the multi-match MERGE crash.',
            'UPDATE and INSERT ROW together are standard MERGE syntax.',
            'NULL timestamps alone do not trigger multi-match errors.',
          ],
          interviewerFollowUp:
            'If `staging.user_cdc` contained an `INSERT` and an out-of-order older `UPDATE` across batches, what extra guard belongs on `WHEN MATCHED`?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'MERGE Target Partition Pruning',
        scenarioPrompt:
          'Your target `fact_orders` table is 25 TB (partitioned by `order_date`). Your hourly `MERGE` updates only 2,000 orders from the last 2 days, yet each hourly run bills **25 TB**! Why, and how do you fix it?',
        options: [
          'Without a static/literal partition filter on `T.order_date` in the `ON` clause, BigQuery MERGE scans all 25 TB of `T` to hash-match `T.order_id = S.order_id`. Capture `affected_dates` from `S` in a script variable (`DECLARE dates ARRAY<DATE>`) and add `AND T.order_date IN UNNEST(dates)` inside `ON`.',
          'Switch from `MERGE` to `UPDATE ... FROM` without a date filter.',
          'Add `CLUSTER BY order_id` and drop partitioning.',
          'Change `ON` to `WHERE T.order_date >= CURRENT_DATE() - 2` after `WHEN MATCHED`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Joining `T` on `order_id` alone gives BigQuery no hint which date partitions of `T` contain matching orders, forcing a 25 TB full-table scan. Injecting a pre-computed `ARRAY<DATE>` variable into `ON T.order_date IN UNNEST(dates)` prunes `T` down to just those 2 partitions.',
          whyOptionsFail: [
            'Verified: explicit target partition pruning in the ON clause cuts MERGE scan from 25 TB to a few GB.',
            'UPDATE ... FROM without a partition filter scans the full 25 TB too.',
            'Dropping partitioning forces even worse scan characteristics unless pure point lookups dominate.',
            'MERGE has no trailing `WHERE` clause after `WHEN MATCHED`.',
          ],
          interviewerFollowUp:
            'Notice we put `T.order_date IN UNNEST(dates)` inside `ON`, NOT inside `WHEN MATCHED AND ...`—what goes dangerously wrong if you put `AND T.order_date >= ...` in `WHEN NOT MATCHED` or misplace it in `ON`?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Out-of-Order CDC Guard',
        scenarioPrompt:
          'A replay job accidentally re-ingested yesterday’s Pub/Sub backlog into today’s `MERGE`. Older records overwrote newer customer tiers! What single condition on `WHEN MATCHED` prevents stale source events from regressing target state?',
        options: [
          'WHEN MATCHED AND S.updated_at > T.updated_at THEN UPDATE ...',
          'WHEN MATCHED AND S.tier != T.tier THEN UPDATE ...',
          'WHEN NOT MATCHED BY SOURCE THEN DELETE',
          'ON T.user_id = S.user_id AND T.updated_at = S.updated_at',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Checking `S.updated_at > T.updated_at` (or monotonically increasing `lsn`/`version`) ensures an older replayed event never overwrites a newer version already committed in target.',
          whyOptionsFail: [
            'Verified: monotonic timestamp/LSN guard guarantees idempotent ordering under out-of-order replay.',
            'Checking `tier != tier` would still let an old tier overwrite a new tier.',
            'Deleting unmatched rows wipes valid historical records.',
            'Adding updated_at equality to `ON` treats new updates as unmatched and inserts duplicate primary keys!',
          ],
          interviewerFollowUp:
            'Why is adding `T.updated_at = S.updated_at` into the `MERGE ON` clause a catastrophic bug?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'ARRAY_AGG Dedup Memory Advantage',
        scenarioPrompt:
          'You must deduplicate a 4 TB `events` table by `event_id` keeping the latest `ingested_at`. Why does `GROUP BY event_id` + `ARRAY_AGG(t ORDER BY ingested_at DESC LIMIT 1)[OFFSET(0)]` often succeed when `QUALIFY ROW_NUMBER() = 1` hits "Resources exceeded"?',
        options: [
          'Because `ARRAY_AGG(... LIMIT 1)` acts like a bounded priority queue per key—discarding losing rows incrementally during partial aggregation—whereas `ROW_NUMBER()` buffers and sorts all rows per key before filtering.',
          'Because `ARRAY_AGG` skips reading string columns.',
          'Because `ROW_NUMBER()` always runs single-threaded on 1 slot.',
          'Because `LIMIT 1` in ARRAY_AGG runs in browser memory.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'BigQuery’s `ARRAY_AGG(... ORDER BY ... LIMIT 1)` pushes partial top-1 pruning down before shuffle, keeping only 1 winning struct per `event_id` across workers. Window `ROW_NUMBER()` must carry all duplicate rows through sorting before `QUALIFY = 1` drops them.',
          whyOptionsFail: [
            'Verified: top-1 `ARRAY_AGG(... LIMIT 1)` enables partial combiner pruning and sharply cuts shuffle memory.',
            'Both read the full selected columns.',
            'ROW_NUMBER() runs distributed by PARTITION BY key, just without partial combiner truncation.',
            'Everything executes in BigQuery Dremel slots.',
          ],
          interviewerFollowUp:
            'What happens if `t` in `ARRAY_AGG(t ...)` is used on a table with a `NULL` `ingested_at`—does `DESC` put `NULL` first or last in BigQuery?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'BigQuery CTE Re-Evaluation',
        scenarioPrompt:
          'Your BigQuery script defines `WITH base AS (SELECT ... FROM 5TB_tbl JOIN ...)` and references `base` in **four** `UNION ALL` branches below. Query cost is ~4x higher than expected. Why?',
        options: [
          'BigQuery generally **inlines** CTEs rather than materializing them; referencing `base` 4 times can execute the expensive scan and join up to 4 separate times. Materialize `base` into a `CREATE TEMP TABLE` first.',
          'UNION ALL multiplies bytes scanned by 4 automatically.',
          'CTEs disable columnar pruning.',
          'You need to name the CTE `MATERIALIZED base` in BigQuery.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Unlike some engines that eagerly materialize CTEs, BigQuery inlines non-recursive CTEs so each reference can trigger re-computation. Writing `CREATE TEMP TABLE base AS ...` materializes the intermediate result once for free within the session/script.',
          whyOptionsFail: [
            'Verified: BigQuery CTE inlining causes multi-use CTEs to re-evaluate unless materialized in a TEMP TABLE.',
            'UNION ALL does not multiply cost unless feeding separate scans.',
            'CTEs preserve column pruning (in fact, inlining helps push down column pruning when branches differ).',
            'BigQuery uses `CREATE TEMP TABLE` in multi-statement scripts rather than Postgres’s `AS MATERIALIZED`.',
          ],
          interviewerFollowUp:
            'When is CTE *inlining* actually *faster* than forcing materialization into a TEMP TABLE?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Atomic Partition Overwrite vs Delete+Insert',
        scenarioPrompt:
          'Your daily pipeline reprocesses yesterday’s `2026-03-30` partition. Why is `DELETE WHERE dt = "2026-03-30"; INSERT ...` risky compared to `LOAD/QUERY` with `WRITE_TRUNCATE` on decorator `table$20260330` (or dbt `insert_overwrite`)?',
        options: [
          'Separate `DELETE` then `INSERT` exposes a window where downstream dashboards see **0 rows** for `2026-03-30` (or corrupted partial state if `INSERT` fails). Partition-decorated `WRITE_TRUNCATE` / `insert_overwrite` swaps the partition atomically.',
          'DELETE fails on partitioned tables in BigQuery.',
          'WRITE_TRUNCATE appends rows instead of replacing them.',
          'DELETE + INSERT charges 10x more per GB stored.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Without an explicit multi-statement transaction (`BEGIN TRANSACTION ... COMMIT`), DELETE followed by INSERT creates a live empty-partition gap and leaves partial data if step 2 crashes. Atomic `WRITE_TRUNCATE` onto `table$YYYYMMDD` swaps in the new partition cleanly.',
          whyOptionsFail: [
            'Verified: atomic partition replacement eliminates empty-window reads and half-failed backfills.',
            'DELETE works on partitioned tables.',
            'WRITE_TRUNCATE replaces the targeted partition.',
            'Storage pricing per GB is identical.',
          ],
          interviewerFollowUp:
            'If you must update 3 days simultaneously atomically in SQL without partition decorators, how do BigQuery multi-statement transactions work?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'BigQuery Time Travel Recovery',
        scenarioPrompt:
          'An engineer accidentally ran `DELETE FROM prod.customers WHERE TRUE;` (or a bad `MERGE`) 2 hours ago and dropped all rows. How do you restore `prod.customers` instantly without waiting on GCS backups?',
        options: [
          'Query `SELECT * FROM prod.customers FOR SYSTEM_TIME AS OF TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 3 HOUR)` into a recovery table or `CREATE OR REPLACE TABLE` (using BigQuery’s 7-day Time Travel window).',
          'Run `ROLLBACK TRANSACTION` in a new tab.',
          'Time Travel only exists in Snowflake, not BigQuery.',
          'Query `_PARTITIONTIME` from 3 hours ago.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'BigQuery retains immutable Colossus snapshots for 7 days (configurable 2–7 days) via `FOR SYSTEM_TIME AS OF`, letting you read and clone exact table state prior to the accidental DML.',
          whyOptionsFail: [
            'Verified: BigQuery Time Travel restores pre-DML snapshots instantly within the retention window.',
            'ROLLBACK only undoes uncommitted statements inside the same active transaction session.',
            'BigQuery supports `FOR SYSTEM_TIME AS OF` natively.',
            '_PARTITIONTIME does not resurrect deleted rows.',
          ],
          interviewerFollowUp:
            'What happens if the engineer ran `DROP TABLE` instead of `DELETE`, or `CREATE OR REPLACE TABLE` overwritten—does `FOR SYSTEM_TIME AS OF` still recover it?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Recursive CTE Cycle Guard',
        scenarioPrompt:
          'You write a `WITH RECURSIVE` query in BigQuery to traverse an org-chart (`emp_id -> manager_id`). A bad HR import introduced a 2-person cycle (`A -> B -> A`). What happens at runtime and how do you protect against infinite loops?',
        options: [
          'BigQuery aborts after hitting the recursion depth cap (500 iterations by default). Track visited node IDs in a path array (`WHERE NOT emp_id IN UNNEST(visited_ids)`) and cap `depth < 20` inside the recursive term.',
          'BigQuery automatically deduplicates cyclic rows without failing.',
          'BigQuery does not support `WITH RECURSIVE` at all.',
          'Changing `UNION ALL` to `UNION` inside `WITH RECURSIVE` is required.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'BigQuery supports `WITH RECURSIVE` with `UNION ALL` (not `UNION DISTINCT`) and enforces a max iteration depth (default 500) to prevent infinite jobs. Carrying a `visited_ids` array and checking `NOT next_id IN UNNEST(visited_ids)` terminates cycles cleanly.',
          whyOptionsFail: [
            'Verified: explicit cycle detection via path array + depth cap avoids hitting the 500-iteration abort.',
            'Infinite cycles fail when reaching the iteration limit.',
            'BigQuery added `WITH RECURSIVE` support.',
            'BigQuery actually requires `UNION ALL` between the anchor and recursive members.',
          ],
          interviewerFollowUp:
            'How would you use `WITH RECURSIVE` to build an automated data-lineage impact graph across dbt/BigQuery dependencies?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'ANY_VALUE Determinism vs Speed',
        scenarioPrompt:
          'You group 5B rows by `user_id` and also need `signup_country` (which is functionally identical for every row of a `user_id`). Why is `ANY_VALUE(signup_country)` faster than `MIN(signup_country)` or adding `signup_country` to `GROUP BY`?',
        options: [
          '`ANY_VALUE` picks the very first non-null value encountered per `user_id` without comparing/sorting strings or enlarging the `GROUP BY` hash key.',
          'ANY_VALUE skips scanning the `signup_country` column.',
          'MIN() converts strings to uppercase before comparing.',
          'Adding a column to GROUP BY triggers a full table sort.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Adding extra columns to GROUP BY bloats the hash table key size in memory/shuffle, and MIN/MAX requires string comparisons across every row. `ANY_VALUE` returns an arbitrary encountered value with minimal CPU/memory overhead.',
          whyOptionsFail: [
            'Verified: ANY_VALUE avoids hash-key bloat and string comparison work when values are functionally dependent.',
            'The column is still read from storage.',
            'MIN() compares raw byte/UTF-8 order without uppercasing.',
            'GROUP BY typically uses hash aggregation, not a full sort, though keys still bloat memory.',
          ],
          interviewerFollowUp:
            'When `signup_country` *can* differ across rows (e.g., user traveled), why is `ANY_VALUE` dangerous for reproducible tests?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Table Clone vs Snapshot vs Copy',
        scenarioPrompt:
          'You need a writable QA copy of a 50 TB production table to test a risky `MERGE` backfill without paying for 50 TB of duplicate storage. Which BigQuery object fits best?',
        options: [
          'BigQuery **Table Clone** (`CREATE TABLE qa.orders CLONE prod.orders`)—zero initial extra storage; you pay only for delta blocks mutated in QA.',
          'BigQuery **Table Snapshot** (`CREATE SNAPSHOT TABLE`), because snapshots are writable.',
          'CREATE TABLE qa.orders AS SELECT * FROM prod.orders.',
          'Export to GCS Parquet and create an External Table.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'A BigQuery Table Clone is a lightweight, writable copy sharing base storage blocks with the source table (zero-copy until modified). Snapshots are read-only, while CTAS duplicates all 50 TB.',
          whyOptionsFail: [
            'Verified: Table Clones are writable and share immutable base blocks via copy-on-write.',
            'BigQuery Table Snapshots are strictly read-only.',
            'CTAS copies and bills all 50 TB of new storage plus compute scan.',
            'GCS export duplicates storage and degrades query speed.',
          ],
          interviewerFollowUp:
            'If QA modifies 1 GB inside a 50 TB Table Clone, how does BigQuery bill storage?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Deterministic Pagination (Keyset vs OFFSET)',
        scenarioPrompt:
          'An API backend queries BigQuery with `ORDER BY created_at DESC, id DESC LIMIT 50 OFFSET 500000` for deep pagination. Latency climbs past 15 seconds and skips/duplicates rows during live inserts. What replaces `OFFSET`?',
        options: [
          '**Keyset (Cursor) Pagination**: pass the last seen `(last_ts, last_id)` from page N and filter `WHERE (created_at < @last_ts) OR (created_at = @last_ts AND id < @last_id) ORDER BY created_at DESC, id DESC LIMIT 50`.',
          'Replace `OFFSET` with `QUALIFY ROW_NUMBER() BETWEEN 500001 AND 500050`.',
          'Cache all 500,000 rows inside localStorage.',
          'Use `TABLESAMPLE` on each page request.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'OFFSET forces the engine to sort and discard 500,000 rows on every request and shifts row positions whenever new rows insert. Keyset/seek cursors keep constant page boundaries and allow partition/cluster pruning on `created_at`.',
          whyOptionsFail: [
            'Verified: seek/keyset cursors preserve stable pages and prune older partitions.',
            'ROW_NUMBER() still scans and numbers all 500,050 rows.',
            '500k+ rows will blow browser memory/localStorage.',
            'TABLESAMPLE is random, not deterministic pagination.',
          ],
          interviewerFollowUp:
            'Why do we need the composite `(created_at = @last_ts AND id < @last_id)` tiebreaker instead of just `created_at < @last_ts`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Pivot Without Hardcoding Drift',
        scenarioPrompt:
          'A dashboard uses `PIVOT(SUM(rev) FOR quarter IN ("Q1", "Q2", "Q3", "Q4"))` cleanly, but a stakeholder asks to pivot by `product_category` which adds 5 new categories every month. What is the architectural pitfall?',
        options: [
          'SQL `PIVOT` requires a fixed compile-time list of output columns—dynamic schema changes break downstream BI views and dbt contracts unless generated via BigQuery Scripting (`EXECUTE IMMEDIATE`) or kept normalized/tall for BI tools to pivot.',
          'BigQuery PIVOT only allows 2 columns.',
          'PIVOT cannot compute SUM().',
          'Dynamic PIVOT auto-updates downstream Looker schemas magically.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'SQL relations have static compile-time schemas. Pivoting unbounded/growing categorical values creates brittle schema drift; keeping tall normalized tables for BI tools (or using `EXECUTE IMMEDIATE` only for scheduled reports) avoids contract breakage.',
          whyOptionsFail: [
            'Verified: SQL PIVOT freezes columns at compile time; growing dimensions belong tall or dynamically scripted.',
            'PIVOT supports many values up to column limits.',
            'SUM() is the most common PIVOT aggregate.',
            'Schema changes break downstream views/models expecting fixed column lists.',
          ],
          interviewerFollowUp:
            'If you actually must store flexible per-category metrics in one row without schema churn, what nested BigQuery type works well?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'BigQuery Dry Run Cost Guardrail',
        scenarioPrompt:
          'Before executing ad-hoc AI-generated SQL in a production portal, you need to verify syntax AND reject any query scanning > 500 GB without running it or billing a cent. How?',
        options: [
          'Call BigQuery Jobs API with `dryRun: true` (`bq query --dry_run`), inspect `totalBytesProcessed`, and abort if > 500 GB.',
          'Run the query with `LIMIT 1` first.',
          'Check the SQL string length in Python.',
          'Wrap the query in `BEGIN TRANSACTION; ... ROLLBACK;`—it costs $0.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'BigQuery `dryRun: true` parses, validates permissions/schemas, and estimates exact upper-bound `totalBytesProcessed` at zero billing cost.',
          whyOptionsFail: [
            'Verified: `dryRun: true` validates SQL and bounds scan cost for free.',
            'LIMIT 1 still executes and bills for the underlying scan!',
            'SQL length has zero correlation with bytes scanned.',
            'Queries inside a rolled-back transaction still bill scan compute.',
          ],
          interviewerFollowUp:
            'Besides `dryRun` checks, what BigQuery query parameter gives hard runtime cost protection if a dynamic filter misses pruning?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'APPROX_TOP_COUNT vs Exact Mode',
        scenarioPrompt:
          'You need the top 20 error codes across 20B daily log lines partitioned across 10M distinct error strings. Exact `GROUP BY error_code ORDER BY COUNT(*) DESC LIMIT 20` causes heavy shuffle spill. Which function computes top-K cleanly?',
        options: [
          'APPROX_TOP_COUNT(error_code, 20)',
          'COUNTIF(error_code) LIMIT 20',
          'MAX_BY(error_code, 20)',
          'RANK() OVER (ORDER BY error_code) <= 20',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'APPROX_TOP_COUNT maintains bounded heavy-hitter sketches (Space-Saving algorithm) locally on each worker and merges tiny sketches globally, avoiding shuffling 10M tail keys.',
          whyOptionsFail: [
            'Verified: APPROX_TOP_COUNT solves heavy-hitter top-K with bounded memory.',
            'COUNTIF returns a single integer, not top-K groups.',
            'MAX_BY returns the value at max of another column, not top-20 frequent values.',
            'RANK() OVER (ORDER BY error_code) ranks alphabetically, not by frequency.',
          ],
          interviewerFollowUp:
            'Why is `APPROX_TOP_COUNT` inaccurate if all 10M keys appear almost uniformly (flat distribution) instead of skewed?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'QUALIFY + ORDER BY Execution Plan',
        scenarioPrompt:
          'Reviewing the BigQuery Execution Graph, you see Stage 02 ("Sort") emitted 80M rows just so Stage 03 could filter `QUALIFY rn = 1`. How does `ARRAY_AGG(STRUCT(...) ORDER BY ts DESC LIMIT 1)` avoid sorting all 80M rows across stages?',
        options: [
          'BigQuery’s optimizer still has to test `rn = 1`, whereas `ARRAY_AGG(... LIMIT 1)` can run partial top-1 reduction inside each map worker before shuffling over the network.',
          'ARRAY_AGG disables sorting altogether.',
          'QUALIFY forces BigQuery to write intermediate stages to GCS.',
          'Only SELECT * triggers Stage 02 sorts.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'When deduplicating keys with many duplicates per key, `ARRAY_AGG(... LIMIT 1)` acts as a map-side combiner, emitting at most 1 row per key per shard into the network shuffle.',
          whyOptionsFail: [
            'Verified: map-side LIMIT 1 combining shrinks network shuffle dramatically when duplicate ratio is high.',
            'ARRAY_AGG still compares `ts` to find the max.',
            'BigQuery uses in-memory/Colossus shuffle, not GCS.',
            'Window ORDER BY drives the sort stage.',
          ],
          interviewerFollowUp:
            'If 99.9% of keys only have 1 row (no duplicates), does `ARRAY_AGG` still beat `ROW_NUMBER()` by as much?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'NUMERIC vs FLOAT64 Precision',
        scenarioPrompt:
          'A fintech balance reconciliation fails by `$0.01` every few thousand rows because `SUM(amount)` differs between Java and BigQuery. Both used `FLOAT64`. Why, and what fixes it?',
        options: [
          'IEEE 754 binary `FLOAT64` cannot represent base-10 fractions like `0.1` or `0.01` exactly (and parallel summation order changes floating rounding). Use fixed-point decimal `NUMERIC` (or `BIGNUMERIC` / integer minor-units like cents `INT64`).',
          'FLOAT64 rounds to the nearest integer during SUM().',
          'BigQuery uses 32-bit floats by default.',
          'Add `ROUND(..., 2)` around each row before summing FLOAT64.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Base-2 floating-point addition is non-associative across parallel workers and suffers representation error on base-10 decimals (`0.1 + 0.2 != 0.3`). Fixed-point `NUMERIC` (38 digits, 9 decimal places) or integer cents (`INT64`) guarantees exact deterministic penny arithmetic.',
          whyOptionsFail: [
            'Verified: fixed-point NUMERIC or integer cents eliminates binary float drift and parallel order variance.',
            'FLOAT64 keeps ~15–17 decimal digits, not integers.',
            'BigQuery FLOAT64 is 64-bit.',
            'Summing rounded FLOAT64 values still accumulates binary representation drift.',
          ],
          interviewerFollowUp:
            'When do you need `BIGNUMERIC` instead of standard `NUMERIC` (for example, in crypto/token or FX pipelines)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Parameterized Queries vs SQL Injection',
        scenarioPrompt:
          'Your Python Cloud Function builds BigQuery SQL via `f"SELECT * FROM users WHERE email = \'{user_input}\'"`. Beyond SQL injection, what **BigQuery performance feature** does string interpolation break?',
        options: [
          'Parameterized queries (`@email`) both eliminate SQL injection AND improve query-plan predictability while keeping distinct values clean in audit logs (and avoiding syntax errors on apostrophes like `O\'Brien`).',
          'String interpolation disables BigQuery Storage Read API.',
          'Parameterized queries bypass IAM permissions.',
          'f-strings automatically double BigQuery slot pricing.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Using `bigquery.ScalarQueryParameter` prevents injection, handles escaping safely (`O\'Brien`), and enforces strict type contracts at the API boundary.',
          whyOptionsFail: [
            'Verified: query parameters prevent SQLi, quoting bugs, and type coercion ambiguity.',
            'Storage Read API is unrelated to query string parameterization.',
            'IAM checks still apply identically.',
            'Slot pricing does not depend on f-strings.',
          ],
          interviewerFollowUp:
            'Can you pass a *table name* or *column name* as a BigQuery `@param` query parameter—why or why not?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Skewed Join Salting in SQL',
        scenarioPrompt:
          'Two huge tables (10 TB `impressions` and 2 TB `clicks`) cannot use broadcast join, and 30% of rows share `publisher_id = "pub_mega"`. How can you eliminate the single-slot join skew purely in SQL?',
        options: [
          'Salt the hot key: append `MOD(ABS(FARM_FINGERPRINT(CAST(rand_id AS STRING))), 16)` (or `FLOOR(RAND()*16)`) to `impressions` (range `0..15`), and replicate only the matching `"pub_mega"` rows of `clicks` 16x via `CROSS JOIN UNNEST(GENERATE_ARRAY(0, 15)) AS salt`, joining on `(publisher_id, salt)`.',
          'Salt *both* tables with random `RAND()*16` without replicating either side.',
          'Add `DISTINCT` on `publisher_id` before joining.',
          'Force `CROSS JOIN` with `LIMIT 1000`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Splitting the hot key on the larger/left side across 16 random buckets (`0..15`) while replicating that hot key’s rows on the smaller/right side (`0..15`) spreads one giant bucket across 16 parallel workers while preserving exact join matches.',
          whyOptionsFail: [
            'Verified: asymmetric salting (hash/rand on left + replicate 0..N-1 on right) distributes skewed joins across parallel slots.',
            'Random salting on both sides without replication loses 15/16ths (93.75%) of valid matches!',
            'DISTINCT destroys cardinality on both fact tables.',
            'Drops valid data.',
          ],
          interviewerFollowUp:
            'Why is *selective* salting (only salting keys exceeding e.g. 1M rows) far better than exploding the entire 2 TB right table 16x?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'DATETIME vs TIMESTAMP Timezones',
        scenarioPrompt:
          'A global company stores `order_ts` as `TIMESTAMP` (UTC instant) and joins it to a store’s local `promo_date` (`DATE`). Why does `DATE(order_ts) = promo_date` misattribute late-night Indian orders (`23:30 IST = 18:00 UTC`)?',
        options: [
          '`DATE(order_ts)` defaults to **UTC** unless you pass the store’s IANA timezone: `DATE(order_ts, "Asia/Kolkata")` (or `s.iana_timezone`).',
          'TIMESTAMP does not store hours or minutes.',
          'BigQuery converts all TIMESTAMP values to the browser’s local timezone automatically.',
          'IST is ahead of UTC so UTC dates are always 1 day ahead.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`2026-03-10 01:00 IST` is `2026-03-09 19:30 UTC`. Calling `DATE(order_ts)` without the timezone argument bins `01:00 IST` into `2026-03-09` instead of `2026-03-10`. Passing `s.iana_timezone` respects daylight saving and regional offsets.',
          whyOptionsFail: [
            'Verified: always supply the explicit IANA timezone string to DATE(ts, tz) for local business-day attribution.',
            'TIMESTAMP stores microsecond precision.',
            'BigQuery engine runs strictly in UTC unless timezone is explicitly passed.',
            '01:00 IST is the *next* calendar day relative to 19:30 UTC.',
          ],
          interviewerFollowUp:
            'Why should you store IANA timezone names (`"America/Los_Angeles"`, `"Asia/Kolkata"`) rather than fixed integer offsets (`-8`, `+5.5`)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Data Masking & Row-Level Access Policies',
        scenarioPrompt:
          'Analysts in Mumbai must query `global_orders` without seeing raw `customer_email` (`a***@domain.com` instead) AND without seeing EU customer rows. How do you enforce both in BigQuery with zero duplicate tables?',
        options: [
          'Combine **Dynamic Data Masking** (Column-level Policy Tags via Data Catalog) on `customer_email` + **Row-Level Access Policies** (`CREATE ROW ACCESS POLICY`) filtering `region != "EU"`.',
          'Tell analysts to put `WHERE region != "EU"` in their Looker queries.',
          'Encrypt the entire BigQuery project with a single KMS key.',
          'Maintain two full physical copies of the 50 TB table.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'BigQuery column-level policy tags enforce Dynamic Data Masking (SHA256/redact/partial) automatically at read time, while Row Access Policies enforce row-level predicates natively in the storage engine without duplicating petabytes.',
          whyOptionsFail: [
            'Verified: native Column Masking + Row Access Policies enforce least-privilege access on one single source of truth.',
            'Trusting analysts to self-filter in SQL is not a security boundary.',
            'Project CMEK protects physical disks at rest, not column/row authorization.',
            'Duplicating 50 TB doubles cost and risks sync drift.',
          ],
          interviewerFollowUp:
            'If an analyst runs `GROUP BY customer_email` on a masked column (`SHA256` hash vs `DEFAULT_MASKING_VALUE`), what breaks?',
        },
      },
    ],
  }),
];
