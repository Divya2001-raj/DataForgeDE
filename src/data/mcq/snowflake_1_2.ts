import { McqSet } from '../../types/platform';
import { buildMcqSet } from './helpers';

export const SNOWFLAKE_SETS_1_2: McqSet[] = [
  buildMcqSet({
    id: 'mcq-snowflake-01',
    setNumber: 27,
    trackId: 'snowflake',
    trackSetIndex: 1,
    title: 'Micro-Partition Pruning, Clustering Keys, Search Optimization & Warehouse Sizing',
    focusSummary: 'Immutable 16 MB micro-partitions, Cloud Services zone-map pruning, Cluster Depth vs Overlap, Search Optimization Service (SOS), Multi-Cluster Warehouses, and Query Acceleration Service.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Breaks down Snowflake’s physical storage and compute engine so you diagnose full table scans and warehouse queuing like a Snowflake Principal.',
        explanation:
          'Unlike traditional databases with B-Tree indexes or Spark manual file splits, Snowflake automatically slices every table into immutable **50–500 MB uncompressed (~16 MB compressed) Micro-Partitions** and stores `min/max/NDV/null_count` metadata inside the **Cloud Services Metadata Layer**. Query speed depends primarily on **Micro-Partition Pruning** (skipping partitions before compute nodes even spin up!), **Automatic Clustering** when ingestion order scatters, and choosing between **Scale-Up (XS->4XL)** vs **Scale-Out (Multi-Cluster)**.',
        keyTerms: [
          {
            term: 'Micro-Partition & Metadata Pruning',
            definition: 'Immutable ~16 MB compressed columnar storage blocks inside S3/GCS/Blob; Snowflake’s Cloud Services layer inspects min/max stats to skip non-matching micro-partitions completely.',
          },
          {
            term: 'Clustering Depth (`SYSTEM$CLUSTERING_INFORMATION`)',
            definition: 'Measures average overlap of micro-partition `[min, max]` ranges for a clustering key; Depth `1.0` = perfectly non-overlapping partitions; high depth (e.g., `45.2`) = `WHERE` scans almost every partition.',
          },
          {
            term: 'Search Optimization Service (SOS)',
            definition: 'A managed access-path/Bloom-like auxiliary structure for selective **point-lookup** queries (`WHERE uuid = ...`, `ARRAY_CONTAINS`, substring/GEO) without reordering base table micro-partitions.',
          },
          {
            term: 'Scale-Up vs Scale-Out (Multi-Cluster)',
            definition: '**Scale-Up** (Medium -> Large) doubles RAM/SSD cache & threads for **complex single-query joins/spills**; **Scale-Out** (Min=1, Max=5 clusters) adds parallel warehouses for **high user concurrency / queuing**.',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Shows why wrapping a clustered column or ingesting out-of-order breaks Snowflake pruning and how Search Optimization vs Clustering solves each case.',
        title: 'Diagnosing a Slow `WHERE` Query in Snowflake Query Profile',
        input: '10 TB `orders` table (650,000 micro-partitions) clustered by `(order_date)`. Query A filters `WHERE DATE_TRUNC(\'month\', order_date) = \'2025-11-01\'`; Query B looks up `WHERE transaction_uuid = \'8a7f...\'`.',
        transformation:
          'In Query Profile: Query A shows `Partitions scanned: 650,000 / 650,000` because `DATE_TRUNC` prevents min/max pruning (`WHERE order_date >= \'2025-11-01\' AND order_date < \'2025-12-01\'` prunes 95%!). Query B scans 650k partitions because `transaction_uuid` is random; enabling **Search Optimization (`ON EQUALITY(transaction_uuid)`)** prunes down to 1–3 micro-partitions in sub-seconds!',
        output: 'Query A fixed by sargable range predicate; Query B fixed by Search Optimization Service (NOT clustering by high-cardinality UUID!).',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Provides concrete tuning playbooks for Snowflake performance and cost optimization.',
        steps: [
          {
            stepTitle: 'Step 1: Check `Partitions scanned` vs `Partitions total` & `Bytes spilled to remote storage` First',
            detail: 'Remote disk spilling (to S3/GCS) kills performance 10–50x—scale UP the warehouse (`M -> L -> XL`) or reduce join fan-out! Low pruning ratio means check predicate sargability or clustering depth.',
          },
          {
            stepTitle: 'Step 2: Pick Low-to-Medium Cardinality Clustering Keys (Order Matters!)',
            detail: 'Put lower-cardinality range columns FIRST (`CLUSTER BY (event_date, tenant_id)`), never raw nanosecond timestamps (`TIMESTAMP_NTZ` -> use `TO_DATE(event_ts)`) or random UUIDs as the leading clustering key.',
          },
          {
            stepTitle: 'Step 3: Use Scale-Out (`MAX_CLUSTER_COUNT`) for BI Concurrency Queuing, Not Heavy ETL',
            detail: 'Multi-cluster auto-scaling spins up sibling XS/S warehouses when queries sit in `Queued (overload)` state—it NEVER splits a single huge 500 GB join across two clusters!',
          },
          {
            stepTitle: 'Step 4: Keep `AUTO_SUSPEND = 60` Seconds (Not 0, Not 300) for Balanced Cache vs Credits',
            detail: 'Too low (`5s`) wipes local SSD cache prematurely; too high (`15 min`) burns idle credits. Remember Result Cache (24h, free) lives in Cloud Services and persists even while suspended!',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Aligns your answers with Snowflake’s 3-layer architecture (Cloud Services, Virtual Warehouses, Storage).',
        clarifyingChecks: [
          'Is the bottleneck **Queueing** (concurrency -> Scale-Out / Multi-cluster) or **Local/Remote Spilling** (memory -> Scale-Up warehouse)?',
          'Is the query filtering a range/date (`CLUSTER BY`) or hunting a needle-in-haystack UUID/variant (`Search Optimization Service`)?',
          'Are we paying Cloud Services credits (`> 10%` of daily compute) from thousands of tiny `SELECT 1` or `SHOW` metadata calls?',
        ],
        baselineToOptimal:
          'Baseline runs an oversized XL warehouse on unclustered tables with `AUTO_SUSPEND = 600` and non-sargable predicates. Optimal relies on Cloud Services Result Cache, sargable predicates over `(date, tenant)` clustering keys, SOS for point lookups, and right-sized multi-cluster warehouses.',
        commonTraps: [
          'Assuming **Scale-Out (Multi-Cluster)** makes ONE slow ETL query run faster—multi-cluster ONLY helps concurrent queued queries!',
          'Putting `CLUSTER BY (user_uuid)` or `CLUSTER BY (event_ts_nanos)` on a table with constant streaming inserts -> endless Automatic Clustering credit burn for zero pruning!',
          'Turning on **Query Acceleration Service (QAS)** expecting it to fix small point lookups—QAS only bursts serverless workers for **unpruned large outlier scans** (`SCAN` > warehouse budget).',
        ],
      },
    },
    items: [
      {
        difficulty: 'Medium',
        conceptTag: 'Query Profile Remote Storage Spill vs Multi-Cluster Scaling',
        scenarioPrompt:
          'A single nightly dbt build query joins two 400 GB tables on an `M`-sized Multi-Cluster Warehouse (`MIN=1, MAX=5`), takes 45 minutes, and Query Profile shows **`Bytes spilled to remote storage: 280 GB`** with zero queuing. Your teammate increases `MAX_CLUSTER_COUNT` from `5` to `10`. Why does the query stay 45 minutes long?',
        options: [
          'Multi-Cluster Warehouses only work for `SELECT`, not `CREATE TABLE AS`.',
          '**Scale-Out (`MAX_CLUSTER_COUNT`)** only routes *concurrent queued queries* to parallel clusters—a **single** query still executes strictly on ONE cluster! Fixing remote spill requires **Scaling UP** (`M -> L or XL`) for larger local SSD/RAM per query.',
          '280 GB remote spill is normal and never slows Snowflake down.',
          'Snowflake caps joins at 2 clusters maximum.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Remote storage spill means intermediate hash-join/sort tables overflowed both node RAM AND local NVMe SSD, spilling to S3/GCS object storage over network! One query never spans multiple clusters; scaling **UP** doubles node memory/SSD (`L` or `XL`), eliminating remote spill.',
          whyOptionsFail: [
            'Multi-cluster warehouses run both reads and writes.',
            'Verified: Scale-Up fixes single-query memory/SSD spill; Scale-Out fixes multi-user concurrency queuing.',
            'Remote object-store spill slows queries by 10x–50x.',
            'Single queries run on 1 cluster, regardless of `MAX_CLUSTER_COUNT`.',
          ],
          interviewerFollowUp:
            'Besides scaling UP to `XL`, what two **SQL changes** inside that dbt model could cut those 280 GB of spilled bytes in half on the `M` warehouse?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Clustering Keys vs Search Optimization Service (SOS)',
        scenarioPrompt:
          'A customer-support tool queries a 50 TB `events` table (already `CLUSTER BY (event_date)`) by **`WHERE customer_email = \'alex@corp.com\'`**, scanning 30 days of micro-partitions every lookup! Should you change the clustering key to `(customer_email, event_date)` or keep `(event_date)` and enable **Search Optimization Service (SOS)**?',
        options: [
          'Keep `CLUSTER BY (event_date)` (great for all analytical range scans!) and enable **`ALTER TABLE events ADD SEARCH OPTIMIZATION ON EQUALITY(customer_email)`**—giving needle-in-haystack point pruning without reshuffling 50 TB away from date order.',
          'Change `CLUSTER BY` to `(customer_email)` only.',
          'Add 10 B-Tree indexes using `CREATE INDEX`.',
          'Set `WAREHOUSE_SIZE = 4X-LARGE` for every support lookup.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Tables can only have ONE physical clustering sort order. Moving from `event_date` to `customer_email` ruins date-range analytics! **Search Optimization Service (SOS)** builds compact serverless search access paths specifically for selective equality/`IN`/`VARIANT`/`GEO` lookups alongside date clustering.',
          whyOptionsFail: [
            'Verified: Cluster by primary range key (`event_date`); layer SOS for orthogonal high-cardinality equality/IN lookups.',
            'Destroys date-range partition pruning for every BI dashboard.',
            'Standard Snowflake tables don’t use user-managed B-Tree `CREATE INDEX` syntax (except Hybrid Tables).',
            'Throwing a `4XL` warehouse burns massive credits per lookup instead of pruning.',
          ],
          interviewerFollowUp:
            'When does SOS NOT trigger—e.g., if the lookup matches **30% of the table** instead of `< 0.1%`, or uses `LIKE \'%alex%\'` without `SUBSTRING` SOS configured?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Clustering Key Expression Trap (`TIMESTAMP_NTZ` vs `TO_DATE`)',
        scenarioPrompt:
          'An engineer sets `CLUSTER BY (created_at_ts)` where `created_at_ts` is `TIMESTAMP_NTZ(9)` (nanosecond precision) on a table receiving 100k inserts/sec. Automatic Clustering costs jump $4,000/month while Query Profile still shows poor pruning on `WHERE tenant_id = 42 AND created_at_ts >= ...`! Why?',
        options: [
          'Snowflake cannot store `TIMESTAMP_NTZ(9)` in micro-partitions.',
          'Clustering directly on **nanosecond-cardinality timestamps** creates virtually unique values in every row—causing relentless Automatic Clustering background rewrites (`$4k/mo`) while preventing secondary key `(tenant_id)` from grouping cleanly. Use **`CLUSTER BY (TO_DATE(created_at_ts), tenant_id)`**!',
          'Automatic Clustering only runs on `VARIANT` columns.',
          'Multi-column clustering keys are ignored by Snowflake.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'When the leading clustering expression has extreme cardinality (every microsecond is distinct), a second key `(tenant_id)` almost never participates in tie-breaking, and tiny out-of-order inserts trigger constant clustering churn. Coarse bucketing via `TO_DATE(created_at_ts)` or `DATE_TRUNC(\'HOUR\', ...)` lets both keys co-locate tightly!',
          whyOptionsFail: [
            'Snowflake natively supports `TIMESTAMP_NTZ(9)`.',
            'Verified: bucket high-precision timestamps via `TO_DATE(...)` when leading a composite clustering key.',
            'Automatic Clustering works on scalar types too.',
            'Composite keys up to 3–4 columns work great when ordered low-to-high cardinality.',
          ],
          interviewerFollowUp:
            'Wait—if you cluster by `(TO_DATE(created_at_ts), tenant_id)`, what predicate rewrite do you need in SQL if users still filter `WHERE created_at_ts >= \'2026-01-01 00:00:00\'`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Result Cache vs Warehouse Local SSD Cache vs Metadata Cache',
        scenarioPrompt:
          'A dashboard runs the exact same query (`SELECT region, SUM(rev) FROM sales_gold GROUP BY 1`) at 09:00 AM, and then again at 09:30 AM **while the Virtual Warehouse is SUSPENDED** (`AUTO_SUSPEND = 60`). Why does the 09:30 AM query finish in 80ms with **0 compute credits billed**?',
        options: [
          'Snowflake secretly kept the warehouse running without billing.',
          'Because underlying `sales_gold` micro-partitions did not change, **Result Cache (24-hour TTL in the Cloud Services layer)** returns the exact stored result directly without waking up the Virtual Warehouse!',
          'The local SSD NVMe cache survived warehouse suspension.',
          'Browser `localStorage` cached the SQL query.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Snowflake has 3 distinct caches: (1) **Result Cache** (24h, Cloud Services, zero warehouse needed!), (2) **Metadata Cache** (`COUNT(*)`, `MIN/MAX` served purely by Cloud Services), and (3) **Local Warehouse SSD Cache** (wiped whenever the warehouse suspends!). Because Result Cache sits in Cloud Services, an exact repeat query doesn’t even resume the suspended warehouse.',
          whyOptionsFail: [
            'Suspended warehouses truly stop billing compute credits.',
            'Verified: Result Cache serves unchanged exact queries for 24h directly from Cloud Services.',
            'Local warehouse SSD cache IS wiped on suspension (that’s why too-short `AUTO_SUSPEND` hurts cold cache hit rates for *different* queries!).',
            'Not browser caching.',
          ],
          interviewerFollowUp:
            'Name TWO subtle query details that **invalidate Result Cache reuse** even when the underlying table hasn’t changed a single byte!',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Metadata-Only `SELECT COUNT(*)` & `MIN/MAX` Execution',
        scenarioPrompt:
          'An engineer runs `SELECT MIN(order_id), MAX(order_id), COUNT(*) FROM orders_10b_rows` on an `XS` warehouse. It finishes in 120ms and the Query Profile shows **zero table scan nodes (`METADATA-BASED RESULT`)**! Why?',
        options: [
          'Cloud Services maintains exact `min`, `max`, `null_count`, and `row_count` stats for every micro-partition—so `COUNT(*)` / `MIN` / `MAX` without `WHERE` or `DISTINCT` resolves 100% from metadata without reading S3/GCS!',
          'Snowflake estimates `COUNT(*)` using HyperLogLog.',
          'The `XS` warehouse sampled 1% of rows.',
          '10 billion rows fit inside L1 CPU cache.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Micro-partition headers in Cloud Services track exact per-partition `row_count`, `min`, `max`, and `null_count`. Unfiltered `COUNT(*)`, `COUNT(col)`, `MIN(col)`, and `MAX(col)` resolve instantaneously in Cloud Services (exact, not approximate!).',
          whyOptionsFail: [
            'Verified: Snowflake answers unfiltered `COUNT/MIN/MAX` directly from exact Cloud Services partition headers.',
            'Snowflake’s `COUNT(*)` is exact (`APPROX_COUNT_DISTINCT` uses HLL).',
            'No sampling occurs unless `SAMPLE` / `TABLESAMPLE` is specified.',
            '10B rows don’t fit in CPU cache.',
          ],
          interviewerFollowUp:
            'Why does adding `WHERE status = \'OPEN\'` or switching to `SELECT COUNT(DISTINCT order_id)` force Snowflake to resume the Virtual Warehouse and scan micro-partitions?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Micro-Partition Fragmentation From Row-by-Row DML (`INSERT VALUES`)',
        scenarioPrompt:
          'A legacy Python service commits 50,000 single-row `INSERT INTO audit_log VALUES (...)` statements per hour via JDBC. Within a week, `audit_log` has 8 million tiny micro-partitions averaging 1.2 KB each, and simple queries take 4 minutes! Why?',
        options: [
          'Snowflake micro-partitions are **immutable**—every single committed `INSERT` writes a brand-new tiny micro-partition file + Cloud Services metadata entry, destroying columnar compression and blowing metadata scan overhead!',
          'JDBC compresses strings backwards.',
          'Snowflake limits tables to 1 million rows total.',
          'Python `VALUES` automatically disables Cloud Services.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Each committed single-row DML creates a separate immutable micro-partition object on cloud storage! Micro-batches (`COPY INTO` 100–250 MB files or **Snowpipe Streaming** buffering rows cleanly into full micro-partitions) prevent tiny-file fragmentation.',
          whyOptionsFail: [
            'Verified: never use OLTP-style single-row `INSERT VALUES` against Snowflake standard tables (unless using Snowflake Hybrid Tables or Snowpipe Streaming!).',
            'Unrelated.',
            'Snowflake standard tables scale to trillions of rows cleanly when micro-partitions are properly sized.',
            'False.',
          ],
          interviewerFollowUp:
            'How does **Snowflake Hybrid Tables (Unistore)** differ from Standard Tables when an app genuinely needs high-concurrency single-row `INSERT`/`UPDATE` OLTP latency?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Cloud Services >10% Billing Threshold Trap',
        scenarioPrompt:
          'Your Snowflake monthly bill shows an unexpected `$1,800` **Cloud Services** charge even though Snowflake says *"Cloud Services is free up to 10% of daily Virtual Warehouse compute"*. Inspecting `QUERY_HISTORY`, an Airflow/dbt sensor runs `SHOW TABLES` and `SELECT COUNT(*) ...` (metadata-only!) every 10 seconds while warehouses stay suspended. Why did you get billed?',
        options: [
          'Because Cloud Services usage is ONLY free up to **10% of that day’s Virtual Warehouse compute credits**—running heavy Cloud Services metadata/cache polling on days with minimal active warehouse runtime exceeds the 10% free allowance and gets billed directly!',
          'Snowflake charges $1 per `SHOW TABLES` command always.',
          'Result Cache queries bill `XL` warehouse credits.',
          'Cloud Services only becomes free on `Enterprise` edition.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Snowflake waives Cloud Services credits ONLY up to `10% * daily_warehouse_compute`. On quiet weekends (or with chatty JDBC/BI tools polling `INFORMATION_SCHEMA` / `SHOW` every second), Cloud Services exceeds 10% and bills the excess!',
          whyOptionsFail: [
            'Verified: Cloud Services billing happens whenever daily CS credits > 10% of daily VW compute credits.',
            'Metadata commands don’t have a flat $1 fee.',
            'Result cache queries use Cloud Services, NOT Virtual Warehouses.',
            '10% rule applies across editions.',
          ],
          interviewerFollowUp:
            'Which `SNOWFLAKE.ACCOUNT_USAGE` view helps you pinpoint the exact user or BI tool generating excessive Cloud Services credits?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Warehouse Auto-Suspend Cache Destruction vs Credit Savings',
        scenarioPrompt:
          'To cut costs on a busy ad-hoc BI warehouse (`L` size), an intern sets `AUTO_SUSPEND = 1` second. Costs barely drop (per-query billed minimum is 60s on resume anyway!) AND analyst query latency **triples**! Why?',
        options: [
          'Every time a warehouse resumes from suspension, Snowflake bills a **60-second minimum**, AND suspending wipes the **local NVMe SSD cache**—forcing every subsequent BI query to re-fetch cold micro-partitions from S3/GCS!',
          'Snowflake deletes base tables if `AUTO_SUSPEND < 10`.',
          '`AUTO_SUSPEND = 1` switches the warehouse to `XS` automatically.',
          'Queries fail whenever a warehouse resumes.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Per-second billing ONLY applies after the first **60-second minimum** per resume! Setting `AUTO_SUSPEND = 1` or `5` gains zero credit savings during bursts, keeps paying 60-sec resume minimums, and nukes the warm SSD data cache constantly (`60–120s` for ETL, `300s` for interactive BI is optimal).',
          whyOptionsFail: [
            'Verified: 60s minimum resume charge + SSD cache loss makes `AUTO_SUSPEND < 60` counterproductive for interactive BI.',
            'Storage is decoupled and never deleted on suspend.',
            'Warehouse size stays fixed.',
            'Queries queue briefly (~1–2s) during resume, they don’t fail.',
          ],
          interviewerFollowUp:
            'Why might you still set `AUTO_SUSPEND = 60` on a dedicated **overnight batch ETL warehouse** where SSD cache reuse matters less than cutting idle minutes?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Query Acceleration Service (QAS) vs Scaling Up',
        scenarioPrompt:
          '95% of analyst queries on an `M` warehouse finish in 2 seconds, while 5% scan a huge unpruned slice of a 20 TB table and take 12 minutes. You don’t want to pay for an `XL` warehouse 24/7 just for those 5% outliers. Which Snowflake feature bursts serverless compute specifically for large scan outliers?',
        options: [
          '**Query Acceleration Service (`ENABLE_QUERY_ACCELERATION = TRUE`)**—automatically offloads large parallelizable table scans and filter aggregations to temporary serverless compute pools without resizing the base `M` warehouse.',
          'Changing `MAX_CONCURRENCY_LEVEL = 100`.',
          'Multi-Cluster Economy scaling.',
          'Snowpipe Auto-Ingest.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'QAS inspects queries eligible for scan acceleration (identified via `SYSTEM$ESTIMATE_QUERY_ACCELERATION`) and dynamically leases serverless workers ONLY during the heavy scan phase of outlier queries—avoiding constant `XL` sizing.',
          whyOptionsFail: [
            'Verified: QAS solves spiky outlier scans on modest warehouses.',
            '`MAX_CONCURRENCY_LEVEL` throttles concurrency *down* or up within existing warehouse RAM; increasing to 100 causes severe memory contention!',
            'Multi-cluster helps *concurrent query count*, not making ONE giant scan faster.',
            'Snowpipe is for ingestion.',
          ],
          interviewerFollowUp:
            'Wait—if an outlier query spends 90% of its time in a **skewed many-to-many `JOIN` spill** rather than initial `TableScan`, does QAS help or must you scale UP / fix the join?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'VARIANT Column Sub-Columnarization Limits',
        scenarioPrompt:
          'You store nested JSON telemetry inside a `VARIANT` column `payload`. Simple paths like `payload:user_id::STRING` fly at native columnar speed—then someone adds deeply nested rare keys (>1,000 distinct paths per file) and performance drops 8x! Why?',
        options: [
          'Snowflake automatically **sub-columnarizes** frequently occurring typed paths inside `VARIANT` (up to ~200–300 paths per micro-partition)—once schemas exceed ~hundreds of sparse/mixed-type paths, Snowflake stops extracting them and falls back to parsing the raw `VARIANT` blob!',
          '`VARIANT` columns are stored uncompressed as CSV.',
          'Casting with `::STRING` forces a full cluster restart.',
          'Snowflake `VARIANT` supports maximum 1 KB per row.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Snowflake’s columnarization of semi-structured `VARIANT` data extracts typed sub-columns for common non-null paths, giving parquet-like pruning. When JSON keys are dynamic UUIDs (e.g., `metrics.<uuid>` = 5,000 keys/file!), sub-columnarization disables and queries must parse whole JSON blobs.',
          whyOptionsFail: [
            'Verified: never put dynamic IDs as JSON *keys* inside `VARIANT`; promote hot fields to relational columns or turn dynamic maps into key-value arrays.',
            'Standard `VARIANT` uses compressed binary columnarization.',
            'Explicit casting actually helps pruning and avoids runtime variant conversion!',
            '`VARIANT` supports up to 16 MB compressed per value.',
          ],
          interviewerFollowUp:
            'Besides key explosion, why does mixing **string `"123"` and integer `123`** under the same JSON key across rows break Snowflake `VARIANT` sub-column pruning?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Staging Files Sizing (`COPY INTO` 100–250 MB Optimal Rule)',
        scenarioPrompt:
          'You export 200 GB of data from Postgres to S3 before running Snowflake `COPY INTO`. One engineer creates 1 giant 200 GB `.csv.gz` file; another writes 2,000 x 100 MB compressed `.parquet` files. Which loads dramatically faster on a `LARGE` (8-node) warehouse and why?',
        options: [
          'The **2,000 x 100 MB files** load dramatically faster because `COPY INTO` parallelizes across file boundaries (`100–250 MB` compressed per file feeds all 8 nodes x 8 threads = 64 workers concurrently!), whereas a single `.csv.gz` file cannot be split mid-gzip stream!',
          'The 1 giant 200 GB `.csv.gz` file loads faster due to fewer S3 `LIST` calls.',
          'Both load at identical speed because Snowflake auto-splits `.gz` files.',
          '`COPY INTO` only loads 1 file per minute.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Gzip is not splittable, and `COPY INTO` distributes work at the **file** level across warehouse threads. Splitting into `100–250 MB` compressed chunks saturates all parallel warehouse cores cleanly.',
          whyOptionsFail: [
            'Verified: `100–250 MB` compressed files maximize `COPY INTO` multi-node throughput.',
            '1 non-splittable `.csv.gz` pins 1 thread while 63 threads sit idle!',
            'Gzip cannot be parallel-split without decompressing from byte 0.',
            'False.',
          ],
          interviewerFollowUp:
            'How does `COPY INTO` track already-loaded filenames for **64 days** so re-running `COPY INTO @stage` stays idempotent without duplicating data?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Snowflake Micro-Partition Overlap Diagnostic (`SYSTEM$CLUSTERING_INFORMATION`)',
        scenarioPrompt:
          'You run `SELECT SYSTEM$CLUSTERING_INFORMATION(\'orders\', \'(order_date)\')` and get `average_overlaps: 412.5`, `average_depth: 413.5`, and `partition_depth_histogram` skewed heavily to `512+`. What does this tell you?',
        options: [
          'Every `order_date` is tightly isolated into 1 micro-partition.',
          'The table is **heavily unclustered** on `order_date` (each date overlaps ~412 micro-partitions!), so `WHERE order_date = \'2026-03-01\'` scans hundreds of partitions needlessly—making `CLUSTER BY (order_date)` worthwhile if queried heavily.',
          '413 compute nodes are attached to the warehouse.',
          'The table has 413 corrupt rows.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Ideal depth is `1.0` (overlaps `0.0`). An average depth of `413` means any single-day equality filter overlaps 400+ micro-partitions instead of 1–2.',
          whyOptionsFail: [
            'Ideal isolation shows `average_depth ~ 1.0`.',
            'Verified: high `average_depth` indicates overlapping micro-partition min/max ranges.',
            'Clustering info measures storage layout, not compute node count.',
            'Not corruption.',
          ],
          interviewerFollowUp:
            'Before immediately adding `CLUSTER BY` to a huge table, why should you check `ACCESS_HISTORY` / query frequency to verify Automatic Clustering credits won’t cost MORE than the query compute saved?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'JOIN Explosion / Broadcast vs Repartition in Snowflake Execution Profile',
        scenarioPrompt:
          'In Snowflake Query Profile, an `Inner Join` node consumes **92% of total query time**, showing `Input rows: 50M + 50M -> Output rows: 4.8 Billion`, plus `Bytes spilled to remote storage`. What caused the blowup?',
        options: [
          'Snowflake forgot to turn on Result Cache.',
          'A **Many-to-Many (or duplicate-key / NULL-skewed) Join Explosion** expanded 50M rows 100x to 4.8B rows! Deduplicating the dimension/bridge key beforehand (or checking `NULL` join keys? Wait: `INNER JOIN` drops `NULL`s, so duplicate non-null join keys!) eliminates the Cartesian blowup.',
          'Snowflake only joins `INTEGER` keys cleanly.',
          'The warehouse had `AUTO_RESUME = FALSE`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Checking `Input rows -> Output rows` in Query Profile immediately exposes M:N join fan-out! Notice also: in an `INNER JOIN`, `NULL` keys do NOT match (`NULL = NULL` is UNKNOWN), so a 100x expansion proves **duplicate non-null join keys** (e.g., forgetting `QUALIFY ROW_NUMBER() = 1` or missing a composite join column).',
          whyOptionsFail: [
            'Result Cache can’t help an uncached expensive join.',
            'Verified: `Input 50M -> Output 4.8B` signals duplicate-key Cartesian explosion.',
            'String joins work fine.',
            'Query ran, so warehouse was active.',
          ],
          interviewerFollowUp:
            'If `Output rows` stayed `50M` (no explosion) yet ONE worker node in the Join spent 10x longer and spilled locally while 7 nodes finished in 3 seconds, what caused THAT?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Virtual Warehouse Scaling Policy: STANDARD vs ECONOMY',
        scenarioPrompt:
          'For an interactive analyst BI Multi-Cluster Warehouse (`MIN=1, MAX=4`), your team switches `SCALING_POLICY = ECONOMY` to save money. Now queries sit **queued for 4–5 minutes** before a second cluster spins up! Why?',
        options: [
          '`ECONOMY` only starts an additional cluster when Snowflake estimates there is enough queued work to keep the new cluster busy for at least **6 minutes** (prioritizing credit savings over latency); `STANDARD` starts clusters immediately upon queuing.',
          '`ECONOMY` limits warehouses to `XS` size.',
          '`ECONOMY` disables Result Cache.',
          '`STANDARD` runs queries twice to double-check accuracy.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'In `STANDARD` mode, a new cluster starts immediately whenever queries queue or capacity saturates. In `ECONOMY` mode, Snowflake deliberately lets queries queue until estimated backlog >= 6 minutes of work—terrible for interactive SLAs, great for non-urgent scheduled batch.',
          whyOptionsFail: [
            'Verified: use `STANDARD` for interactive BI SLAs and `ECONOMY` for latency-tolerant queues.',
            'Scaling policy doesn’t change warehouse size (`XS`..`6XL`).',
            'Result Cache remains enabled.',
            'False.',
          ],
          interviewerFollowUp:
            'How does **Resource Monitor** (`SUSPEND_IMMEDIATE` at 100% vs `NOTIFY` at 80%) protect against runaway ad-hoc queries without killing midnight SLA pipelines unexpectedly?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Querying `WHERE col LIKE \'%abc%\'` With Search Optimization',
        scenarioPrompt:
          'Analysts run `WHERE error_message LIKE \'%OutOfMemory%\'` (leading wildcard) over 5 TB of application logs. Plain `EQUALITY` Search Optimization didn’t speed it up! Which SOS configuration accelerates arbitrary substring & regex searches?',
        options: [
          '`CLUSTER BY (error_message)`',
          '`ALTER TABLE app_logs ADD SEARCH OPTIMIZATION ON SUBSTRING(error_message)` (which builds n-gram/trigram search access structures enabling fast `%OutOfMemory%` and `RLIKE` pruning!).',
          'Converting `error_message` to `BINARY`.',
          'Setting `DATA_RETENTION_TIME_IN_DAYS = 90`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Default `ON EQUALITY` Search Optimization handles `=`, `IN`, and prefixes; leading-wildcard `%OutOfMemory%` and `ILIKE` / `RLIKE` require explicit `ON SUBSTRING(col)` Search Optimization (using trigram-style inverted access paths).',
          whyOptionsFail: [
            'Clustering cannot prune a leading `%` wildcard because min/max range stats require a known prefix!',
            'Verified: `ADD SEARCH OPTIMIZATION ON SUBSTRING(col)` accelerates `%substr%` and regex predicates.',
            'Binary doesn’t accelerate substring pruning.',
            'Time Travel retention is unrelated.',
          ],
          interviewerFollowUp:
            'Why does `ON SUBSTRING` incur noticeably higher serverless SOS storage & maintenance cost than `ON EQUALITY`?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'QUALIFY Clause Elimination of Subquery Boilerplate',
        scenarioPrompt:
          'You want only the latest CDC event per `order_id` in Snowflake SQL. Why is `QUALIFY ROW_NUMBER() OVER (...) = 1` cleaner and often preferred over wrapping a `CTE` + outer `WHERE rn = 1`?',
        codeSnippet: `SELECT order_id, status, updated_at\nFROM orders_cdc\nQUALIFY ROW_NUMBER() OVER (PARTITION BY order_id ORDER BY updated_at DESC) = 1;`,
        codeLanguage: 'sql',
        options: [
          '`QUALIFY` filters window function results directly in the logical pipeline (`FROM -> WHERE -> GROUP BY -> HAVING -> WINDOW -> QUALIFY -> SELECT`), eliminating subquery/CTE nesting while preserving identical execution plan.',
          '`QUALIFY` bypasses Virtual Warehouses and runs in Cloud Services.',
          '`QUALIFY` skips sorting completely.',
          '`QUALIFY` enforces uniqueness at `CREATE TABLE` time.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Snowflake (along with BigQuery and DuckDB) supports ANSI-extended `QUALIFY` specifically to filter window outputs cleanly in a single query block without projecting dummy `rn` columns.',
          whyOptionsFail: [
            'Verified: `QUALIFY` evaluates immediately after window functions without extra subquery layers.',
            'Window ranking still runs on the Virtual Warehouse.',
            'Ordering inside the window still sorts/partitions per `order_id`.',
            'It is a query-time filter, not a DDL constraint.',
          ],
          interviewerFollowUp:
            'Wait: if `updated_at` has ties for the exact same `order_id`, what secondary tie-breaker column should you add inside `ORDER BY`?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Order-of-Operations Pruning Inside Views & CTEs',
        scenarioPrompt:
          'You expose a view `v_orders_enriched` containing `ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY ts DESC)` and downstream analysts query `SELECT * FROM v_orders_enriched WHERE order_date = \'2026-03-01\'`. Why can adding `WHERE order_date = ...` OUTSIDE that view still trigger a **full table scan**?',
        options: [
          'Views never use micro-partition pruning.',
          'Because `ROW_NUMBER() OVER (PARTITION BY customer_id ...)` does NOT partition by `order_date`—filtering `order_date` *after* computing a customer’s lifetime row number is NOT semantically equivalent to filtering before, so the optimizer **cannot push `order_date` below the window**!',
          'Snowflake views materialize a copy on disk on every read.',
          'Only `MATERIALIZED VIEW`s allow predicate pushdown.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'A predicate can ONLY push down past a window function if it filters on columns inside the `PARTITION BY` clause! Since `order_date` isn’t in `PARTITION BY customer_id`, pushing it down would wrongly change each customer’s lifetime `ROW_NUMBER`—so Snowflake must scan the full history!',
          whyOptionsFail: [
            'Standard views push down predicates cleanly whenever semantically safe.',
            'Verified: predicates outside non-partition-aligned window functions block partition pruning pushdown!',
            'Standard views are logical definitions, not physical copies.',
            'Regular views push predicates down routinely when safe.',
          ],
          interviewerFollowUp:
            'Contrast that with a `WHERE customer_id = 42` filter outside the same view: why DOES Snowflake push `customer_id = 42` cleanly inside the window?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Partition Pruning Across `JOIN` Keys (Dynamic Runtime Pruning)',
        scenarioPrompt:
          'You join a 20 TB `fact_clicks` (clustered by `click_date`) with a small 5-row `dim_campaign_dates` (`WHERE campaign = \'BLACK_FRIDAY\'`, matching 3 dates). Query Profile shows `fact_clicks` only scanned **3 days** out of 5 years—even without a literal `WHERE click_date IN (...)`! Which Snowflake optimization accomplished this?',
        options: [
          'Static compile-time SQL rewriting.',
          '**Dynamic Partition Pruning (Runtime Join Pruning)**: Snowflake executes the small build side (`dim_campaign_dates`) first, extracts the min/max/set of join keys (`3 dates`), and pushes that bloom/range filter dynamically into the `fact_clicks` probe scan!',
          'Search Optimization Service.',
          'Result Cache.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'When joining a selective dimension table on the clustering key (`click_date`), Snowflake’s runtime join pruning collects build-side values and prunes `fact_clicks` micro-partitions dynamically—as long as you don’t wrap the join key in a function like `TO_DATE(f.click_ts) = d.date_key` unless aligned!',
          whyOptionsFail: [
            'The literal dates aren’t known at SQL compile time because `campaign = \'BLACK_FRIDAY\'` must execute first.',
            'Verified: Dynamic Join Pruning eliminates 99% of fact table I/O in star-schema joins.',
            'SOS isn’t required for dynamic date-join pruning.',
            'Result Cache only works on identical cached queries.',
          ],
          interviewerFollowUp:
            'What tiny change to the `ON` condition (e.g., `ON COALESCE(f.click_date, \'1900-01-01\') = d.date_key`) silently disables Dynamic Partition Pruning?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Materialized Views vs Standard Views vs Dynamic Tables Cost',
        scenarioPrompt:
          'A team creates 12 Snowflake **Materialized Views (MVs)** over a single rapidly updated `orders` table to speed up dashboards, and suddenly storage + serverless MV maintenance credits explode! Why, and when are MVs discouraged?',
        options: [
          'Snowflake MVs only support single-table aggregations (no `JOIN`s!), and **every upstream DML batch triggers serverless MV background refresh credits**—making MVs expensive on write-heavy base tables compared to scheduled incremental dbt models or Dynamic Tables with controlled `TARGET_LAG`.',
          'MVs block reads while refreshing.',
          'Standard Snowflake MVs support arbitrary 10-way joins.',
          'MVs double Virtual Warehouse size automatically.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Snowflake MVs have strict single-table SQL limitations (no joins, no `LIMIT`, no UDFs) and run eager serverless maintenance whenever the base table mutates frequently. Batching updates via Dynamic Tables (`TARGET_LAG = \'1 hour\'`) or dbt incremental tables controls cost cleanly.',
          whyOptionsFail: [
            'Verified: Snowflake MVs forbid joins and incur continuous serverless refresh overhead on high-churn tables.',
            'Reads stay lock-free via snapshot isolation.',
            'Snowflake MVs strictly forbid joins (Dynamic Tables handle joins!).',
            'MVs use serverless maintenance compute, not your VW size.',
          ],
          interviewerFollowUp:
            'If a query hits the **base table directly** (`SELECT SUM(amt) FROM orders GROUP BY region`), can Snowflake’s optimizer silently rewrite it to use an existing Materialized View?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Storage Compression & Wide-Table Scan Penalty',
        scenarioPrompt:
          'A gold table has 350 columns (`10 TB`), and an operational job runs `SELECT * FROM gold_orders WHERE order_date = CURRENT_DATE()` when downstream only needs 4 columns. Why does `SELECT *` inflate both S3 I/O AND Warehouse spill dramatically compared to `SELECT order_id, user_id, amt, status`?',
        options: [
          'Snowflake bills $1 per column projected.',
          'Because Snowflake micro-partitions store **each column separately**—selecting 4 columns skips downloading/decompressing the other **346 columns** (often cutting bytes scanned and hash-buffer RAM by 95%!).',
          '`SELECT *` disables micro-partition date pruning.',
          'Snowflake turns off Zstd compression on `SELECT *`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Columnar projection pruning inside each micro-partition skips unused column chunks over the network AND avoids inflating local SSD/RAM during joins and sorts—never use `SELECT *` in production pipelines on wide tables!',
          whyOptionsFail: [
            'Snowflake bills warehouse compute time + storage, not per-column fees.',
            'Verified: columnar projection prunes 346 unused column chunks from I/O and join spill.',
            'Row-group date pruning still applies, just every surviving partition drags 350 columns instead of 4.',
            'Compression stays intact on storage.',
          ],
          interviewerFollowUp:
            'In SnowSQL / Snowflake SQL, what handy syntax (`SELECT * EXCLUDE (raw_json_blob)`) prevents accidentally dragging giant 5 MB `VARIANT` payloads into joins?',
        },
      },
    ],
  }),

  buildMcqSet({
    id: 'mcq-snowflake-02',
    setNumber: 28,
    trackId: 'snowflake',
    trackSetIndex: 2,
    title: 'Snowpipe vs Snowpipe Streaming, Streams & Tasks vs Dynamic Tables',
    focusSummary: 'Serverless event-driven Snowpipe vs low-latency gRPC Snowpipe Streaming, Stream offset staleness traps, Serverless Tasks vs User-Managed Warehouses, and declarative Dynamic Tables.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Maps Snowflake’s continuous ingestion and incremental transformation primitives onto real-time and near-real-time pipeline designs.',
        explanation:
          'Snowflake offers two distinct ingestion paths—file-based **Snowpipe** (listening to SQS/PubSub/Event Grid notifications for 1–2 min latency) and row-based **Snowpipe Streaming** (writing Kafka/Java rows directly via API in 1–5 seconds without staging files!)—paired with two incremental transformation models: imperative **Streams + Tasks** vs declarative **Dynamic Tables**.',
        keyTerms: [
          {
            term: 'Snowpipe (Auto-Ingest)',
            definition: 'Serverless micro-batch `COPY INTO` triggered by S3 SQS / GCS Pub/Sub notifications; ideal for continuous cloud object drops (~1–2 min latency, per-second serverless + tiny per-file overhead).',
          },
          {
            term: 'Snowpipe Streaming (High-Speed API)',
            definition: 'Low-latency (~1–5s) row ingestion SDK (used by Kafka Connector v2+) writing rows directly into Snowflake micro-partitions without intermediate S3/GCS files or `COPY INTO` per-file fees.',
          },
          {
            term: 'Snowflake Stream (`CHANGE_TRACKING`)',
            definition: 'A lightweight bookmark/offset object tracking net `INSERT`/`UPDATE`/`DELETE` deltas on a table—consumes **zero** extra data copy, advancing only when consumed by a DML transaction (`MERGE`/`INSERT`).',
          },
          {
            term: 'Dynamic Tables (`TARGET_LAG`)',
            definition: 'Declarative materialized pipelines where you write just a `SELECT` query + `TARGET_LAG = \'5 minutes\'`, and Snowflake automatically orchestrates incremental refreshes (or full fallback) without writing Streams, Tasks, or `MERGE` boilerplate!',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Contrasts imperative Streams+Tasks vs declarative Dynamic Tables and reveals why unconsumed Streams go stale.',
        title: 'Fixing a Broken `STREAM` After 14 Days + Simplifying Chained ETL',
        input: 'Team builds `bronze_stream -> Task1 -> silver_stream -> Task2 -> gold_table`. Task2 pauses for 20 days during a refactor (`DATA_RETENTION_TIME_IN_DAYS = 14`).',
        transformation:
          'When Task2 resumes on day 20, `silver_stream` throws `Stream stale error` because `MAX_DATA_EXTENSION_TIME_IN_DAYS` expired past Time Travel! Replacing the brittle multi-task `MERGE` boilerplate with chained **Dynamic Tables (`TARGET_LAG = \'5 minutes\'` -> `DOWNSTREAM`)** lets Snowflake manage incremental tracking declaratively.',
        output: 'Zero manual `MERGE` SQL, automatic lag propagation (`DOWNSTREAM`), and clean full-refresh recovery if needed.',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Gives crisp architectural selection rules for Snowflake ingestion & CDC orchestration.',
        steps: [
          {
            stepTitle: 'Step 1: Choose Snowpipe Streaming for Kafka / Sub-10s Latency',
            detail: 'Classic file-based Snowpipe charges a small **per-file management fee** (`0.06 credits / 1,000 files`)—sending 10,000 tiny 1 KB files/minute via Snowpipe wastes money; Snowpipe Streaming eliminates file overhead AND cuts latency to ~1–5s!',
          },
          {
            stepTitle: 'Step 2: Gate Scheduled Tasks With `WHEN SYSTEM$STREAM_HAS_DATA(\'my_stream\')`',
            detail: 'Without `SYSTEM$STREAM_HAS_DATA(...)`, a 1-minute Task wakes up your Virtual Warehouse 1,440 times/day even when zero new rows arrived—billing 1,440 minutes of unnecessary compute!',
          },
          {
            stepTitle: 'Step 3: Never Let Two Independent Pipelines Consume the Same Stream',
            detail: 'A Stream advances its offset for EVERYONE the moment ANY DML statement commits reading from it! Create **two separate Streams** on the same source table if two consumers read independently.',
          },
          {
            stepTitle: 'Step 4: Prefer Dynamic Tables Over Streams+Tasks for Pure SQL Chains (Unless Custom Procedural Logic Needed)',
            detail: 'Dynamic Tables handle multi-table joins and DAG lag propagation (`TARGET_LAG = \'DOWNSTREAM\'`) automatically; keep Streams+Tasks only when you need `MERGE` custom side-effects, stored procedures, or `SYSTEM$SEND_EMAIL` alerts.',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Surfaces hidden billing traps, offset staleness bugs, and Dynamic Table incremental-mode limitations.',
        clarifyingChecks: [
          'Is the upstream source Kafka/event streams (**Snowpipe Streaming**) or already writing 100 MB Parquet drops to S3/GCS (**Snowpipe**)?',
          'Are multiple Tasks reading from the same source table (requires separate `STREAM` objects per consumer!)?',
          'Does the Dynamic Table SQL query contain non-incremental operators (`LIMIT`, non-deterministic `CURRENT_TIMESTAMP()`, certain subqueries) forcing full refreshes?',
        ],
        baselineToOptimal:
          'Baseline polls `COPY INTO` every minute on an `S` warehouse (`1,440` wakeups/day) or drips 1 KB files into classic Snowpipe. Optimal uses Snowpipe Streaming (or 100 MB file drops into Snowpipe) + `SYSTEM$STREAM_HAS_DATA` gated Serverless Tasks or Dynamic Tables.',
        commonTraps: [
          'Running `SELECT * FROM my_stream` expecting it to advance the offset—ONLY **DML transactions** (`INSERT`, `MERGE`, `CREATE TABLE AS`) advance a Stream’s offset!',
          'Sharing one Stream between Task A and Task B -> whichever runs first advances the offset and causes the other to miss rows silently!',
          'Using `NON-DETERMINISTIC` functions or `ORDER BY ... LIMIT` inside a Dynamic Table -> silently drops into **FULL refresh mode** instead of incremental!',
        ],
      },
    },
    items: [
      {
        difficulty: 'Medium',
        conceptTag: 'Snowpipe Per-File Overhead vs Snowpipe Streaming',
        scenarioPrompt:
          'A team configures their Kafka Snowflake Connector (classic file mode) to flush every 5 seconds, creating **20,000 tiny 15 KB files per hour** into S3 for Snowpipe Auto-Ingest. Snowpipe billing skyrockets way beyond actual TB loaded! Why, and what fixes both cost and latency?',
        options: [
          'Snowpipe charges a **per-file management overhead** (`~0.06 credits per 1,000 files`) plus per-core seconds on tiny files! Switch to **Snowpipe Streaming** (writes Kafka rows directly to Snowflake tables via gRPC with zero S3 files, ~1–5s latency, and up to 10x lower cost) OR buffer S3 files to 100 MB.',
          'Snowpipe bills double for Parquet compared to CSV.',
          'S3 charges Snowpipe per column.',
          'Switch from SQS to Airflow polling every second.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Classic Snowpipe’s file-notification architecture carries fixed overhead per file (`1,000 files -> 0.06 credits`) and poor micro-partition compaction on 15 KB files. **Snowpipe Streaming** removes staging files entirely and writes buffered rows cleanly at lower cost and 10x lower latency.',
          whyOptionsFail: [
            'Verified: Snowpipe Streaming eliminates classic Snowpipe’s small-file overhead penalty for streaming sources.',
            'Parquet actually compresses better and loads efficiently.',
            'Per-file credit overhead is inside Snowflake Snowpipe billing.',
            'Polling every second is even worse.',
          ],
          interviewerFollowUp:
            'When an engineer DOES use classic file-based Snowpipe from S3/GCS, what `buffer.flush.time` / file size range keeps Snowpipe’s per-file overhead under 2% of total load cost?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Preventing Empty Warehouse Wakeups With SYSTEM$STREAM_HAS_DATA',
        scenarioPrompt:
          'A Task runs `SCHEDULE = \'1 MINUTE\'` on a `MEDIUM` warehouse (`$4/hr`) to merge `orders_stream` into `orders_silver`, even though orders only trickle in between 9 AM and 5 PM. Overnight, the warehouse keeps resuming every minute and billing **60 seconds minimum** each time—wasting hundreds of dollars! How do you fix this in 1 line?',
        options: [
          'Set `AUTO_SUSPEND = 1`.',
          'Add **`WHEN SYSTEM$STREAM_HAS_DATA(\'orders_stream\')`** to the Task DDL—Cloud Services checks the stream metadata for FREE and **skips resuming the Virtual Warehouse completely** whenever zero pending changes exist!',
          'Change the Task schedule to `1 HOUR` only.',
          'Drop and recreate the stream every night.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Snowflake evaluates `WHEN SYSTEM$STREAM_HAS_DATA(...)` purely in the Cloud Services layer before starting the warehouse! On empty overnight minutes, the warehouse never wakes up, burning zero VW credits.',
          whyOptionsFail: [
            'Warehouse still bills 60s minimum on every single resume triggered by the Task.',
            'Verified: `WHEN SYSTEM$STREAM_HAS_DATA(...)` is mandatory for cost-efficient scheduled Stream Tasks.',
            'Hourly breaks SLA during business hours.',
            'Recreating drops unconsumed CDC offsets!',
          ],
          interviewerFollowUp:
            'Wait: if `orders_stream` had an `INSERT` followed immediately by a `DELETE` of the exact same row before the Task ran (`net change = empty`), why can `SYSTEM$STREAM_HAS_DATA` still briefly return `TRUE` once?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'One Stream Per Consumer (Offset Advancement Rule)',
        scenarioPrompt:
          'Two downstream Tasks (`task_build_finance` and `task_build_marketing`) both read from the **same** `CREATE STREAM orders_stream ON TABLE orders`. Whenever `task_build_finance` runs 30 seconds earlier, `task_build_marketing` processes **ZERO rows**! Why?',
        options: [
          'A Snowflake Stream maintains a **single offset pointer**: the moment ANY DML transaction (`task_build_finance`) reads and commits against `orders_stream`, the stream offset advances past those rows—leaving nothing for `task_build_marketing`! You MUST create **two separate Streams** on `orders`.',
          'Marketing roles lack `SELECT` permission on Streams.',
          'Streams automatically delete rows from the base table `orders` when read.',
          'Only `APPEND_ONLY` streams support two consumers.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Streams are lightweight metadata bookmarks—like a single Kafka consumer group offset. Two independent pipelines consuming the same table MUST each own their own dedicated `STREAM` object (zero extra data duplication, just two tiny offset pointers!).',
          whyOptionsFail: [
            'Verified: 1 Stream = 1 independent consumer offset; create separate Streams for fan-out pipelines.',
            'If it lacked permission, it would throw an authorization error, not process 0 rows cleanly.',
            'Streams NEVER delete rows from the underlying base table.',
            '`APPEND_ONLY` streams still have a single offset pointer.',
          ],
          interviewerFollowUp:
            'In contrast, what happens if you run plain **`SELECT * FROM orders_stream`** inside your interactive Snowsight worksheet to inspect pending changes—does THAT advance the offset?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Stream Staleness After `MAX_DATA_EXTENSION_TIME_IN_DAYS`',
        scenarioPrompt:
          'A stream `legacy_stream` sits unconsumed for 21 days while a downstream pipeline is offline (`DATA_RETENTION_TIME_IN_DAYS = 7`, `MAX_DATA_EXTENSION_TIME_IN_DAYS = 14`). When the pipeline restarts, `MERGE ... FROM legacy_stream` fails with **`Stream has become stale`**. What happened and how do you recover?',
        options: [
          'Streams depend on Time Travel historical versions to compute diffs between `offset` and `NOW`. Once the stream stays unread past `MAX_DATA_EXTENSION_TIME_IN_DAYS`, Snowflake can no longer hold the old historical snapshot and invalidates the stream; you must **`CREATE OR REPLACE STREAM`** and run a reconciliation/full-sync catch-up.',
          'Snowflake automatically resets stale streams silently to `NOW - 1 day`.',
          'Wait 1 hour for Cloud Services to rebuild the offset.',
          'Increase `WAREHOUSE_SIZE` to `XL`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Snowflake automatically extends a table’s effective retention up to `MAX_DATA_EXTENSION_TIME_IN_DAYS` (default 14 days) so an active stream stays readable—after that ceiling expires, historical delta computation is impossible and the stream goes permanently stale (`SHOW STREAMS` -> `STALE = TRUE`).',
          whyOptionsFail: [
            'Verified: monitor `STALE_AFTER` proactively, consume streams within retention, and re-seed via `CREATE OR REPLACE STREAM` + reconciliation if stale.',
            'Snowflake fails loudly rather than silently skipping lost history.',
            'Staleness is permanent once historical retention drops.',
            'Warehouse size cannot recover expired Time Travel deltas.',
          ],
          interviewerFollowUp:
            'How does `INSERT`ing a dummy `0 = 1` check or simply keeping a periodic `NO-OP` consumer prevent staleness without losing unmerged rows (e.g., landing into a staging CDC log)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Dynamic Tables (`TARGET_LAG = DOWNSTREAM`) Declarative Pipelines',
        scenarioPrompt:
          'You have a 3-hop pipeline `dt_bronze -> dt_silver -> dt_gold` built with Snowflake Dynamic Tables. `dt_gold` needs `TARGET_LAG = \'15 minutes\'`, and you don’t want `dt_silver` refreshing every 1 minute needlessly if `dt_gold` only runs every 15 minutes. How should `dt_silver` configure `TARGET_LAG`?',
        options: [
          'Set `dt_silver` to `TARGET_LAG = \'15 minutes\'` independently (which drifts out of sync with `dt_gold`!).',
          'Set `dt_silver` to **`TARGET_LAG = \'DOWNSTREAM\'`**—telling Snowflake to refresh `dt_silver` ONLY as needed to satisfy `dt_gold`’s 15-minute SLA in synchronized DAG order!',
          'Set `dt_silver` to `TARGET_LAG = \'1 second\'`.',
          'Use `CRON 0 * * * *` on `dt_silver`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            '`TARGET_LAG = \'DOWNSTREAM\'` propagates downstream lag requirements backwards automatically! Snowflake aligns `dt_silver` refreshes right ahead of `dt_gold`’s schedule so there’s zero wasted intermediate churn or phase-shift lag.',
          whyOptionsFail: [
            'Independent 15m lags can trigger `dt_gold` right before `dt_silver`, yielding up to ~30m worst-case staleness.',
            'Verified: `TARGET_LAG = \'DOWNSTREAM\'` cleanly chains Dynamic Table refreshes.',
            '1-second lag burns huge credits unnecessarily.',
            'Dynamic Tables don’t use cron schedules; they use declarative `TARGET_LAG`.',
          ],
          interviewerFollowUp:
            'Why do Dynamic Tables require **`CHANGE_TRACKING = TRUE`** on every upstream base table they read from?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Dynamic Table Incremental Refresh vs Silent Full Refresh Fallback',
        scenarioPrompt:
          'You create a Dynamic Table (`TARGET_LAG = \'5 minutes\'`) over a 10 TB `events` table, expecting fast incremental updates—yet checking `DYNAMIC_TABLE_REFRESH_HISTORY()`, every 5 minutes it runs **`REFRESH_MODE = FULL`**, scanning all 10 TB and burning $500/day! Which SQL pattern forces Dynamic Tables out of `INCREMENTAL` mode?',
        codeSnippet: `CREATE DYNAMIC TABLE dt_recent_errors\n  TARGET_LAG = '5 minutes' WAREHOUSE = etl_wh\nAS\nSELECT user_id, error_code, event_ts\nFROM raw_events\nWHERE event_ts >= DATEADD('day', -7, CURRENT_TIMESTAMP())\nQUALIFY ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY event_ts DESC) = 1;`,
        codeLanguage: 'sql',
        options: [
          'Wait—using **`CURRENT_TIMESTAMP()`** (a non-deterministic time function!) inside `WHERE` forces **FULL** refresh because moving time invalidates past rows outside the CDC delta—plus check `REFRESH_MODE = INCREMENTAL` explicitly in DDL so unsupported syntax errors loudly at creation time!',
          'Dynamic Tables never support `QUALIFY ROW_NUMBER()`.',
          '`DATEADD` is unsupported in Snowflake.',
          'Dynamic Tables cannot run on `raw_events` larger than 1 TB.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Two giant lessons: (1) Non-deterministic functions like `CURRENT_TIMESTAMP()` or `RANDOM()` change the meaning of *existing* unchanged rows every second, breaking incremental delta maintenance (`FULL` fallback!), and (2) Always specify **`REFRESH_MODE = INCREMENTAL`** explicitly in `CREATE DYNAMIC TABLE` instead of `AUTO` so Snowflake rejects non-incremental SQL upfront instead of burning silent full-scan credits!',
          whyOptionsFail: [
            'Verified: `CURRENT_TIMESTAMP()` breaks incrementality, and explicit `REFRESH_MODE = INCREMENTAL` catches full-scan traps at DDL deploy time!',
            'Snowflake actually DOES support `QUALIFY ROW_NUMBER() = 1` deduplication incrementally in Dynamic Tables!',
            '`DATEADD` is standard.',
            'Dynamic Tables handle multi-terabyte tables easily in incremental mode.',
          ],
          interviewerFollowUp:
            'How can you keep a rolling 7-day window incremental (or filter old rows downstream in a View) without putting `CURRENT_TIMESTAMP()` inside the Dynamic Table?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Serverless Tasks (`USER_TASK_MANAGED_INITIAL_WAREHOUSE_SIZE`) vs Fixed Warehouse',
        scenarioPrompt:
          'You run 40 lightweight orchestration Tasks every 5 minutes, each taking 4 seconds of actual CPU on an `XS` warehouse. Why does switching those Tasks to **Serverless Tasks** (omitting `WAREHOUSE = ...`) often save 50%+ cost?',
        options: [
          'Serverless Tasks waive the **60-second Virtual Warehouse resume minimum**—billing only actual second-by-second compute used while automatically right-sizing workers based on recent execution history!',
          'Serverless Tasks are completely free in Snowflake.',
          'Serverless Tasks skip `MERGE` statements.',
          'Serverless Tasks run inside the user’s browser.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'A user-managed warehouse bills a minimum 60 seconds every resume, even if a Task finishes in 3 seconds! Snowflake **Serverless Tasks** eliminate the 60-second idle overhang on short bursty Tasks and auto-tune compute scale.',
          whyOptionsFail: [
            'Verified: Serverless Tasks beat user-managed warehouses for short, spiky, intermittent Tasks because there’s no 60s resume penalty.',
            'Serverless Tasks bill per compute-second consumed (with 1.5x/serverless multiplier, still far cheaper than 60s idle minimums for 4s tasks!).',
            'They execute full SQL/MERGE statements.',
            'Cloud-managed compute.',
          ],
          interviewerFollowUp:
            'When does a **User-Managed Warehouse** still beat Serverless Tasks (e.g., 50 heavy 10-minute dbt models needing warm local SSD cache across sequential steps)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'APPEND_ONLY Stream vs Standard Stream Performance',
        scenarioPrompt:
          'Your bronze `events_raw` table ONLY ever receives inserts (`Snowpipe` / `COPY INTO` append-only—zero `UPDATE` or `DELETE` ever runs). Why does creating `CREATE STREAM s ON TABLE events_raw APPEND_ONLY = TRUE` execute noticeably faster than a standard delta stream?',
        options: [
          '`APPEND_ONLY = TRUE` skips scanning/matching `UPDATE`/`DELETE` row-pair reconciliations (`METADATA$ISUPDATE` join logic) and reads only newly appended micro-partitions—crucial when merging into silver with minimal overhead!',
          '`APPEND_ONLY = TRUE` deletes duplicate primary keys automatically.',
          'Standard streams cannot track `INSERT`s.',
          '`APPEND_ONLY` streams never go stale.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Standard streams compute net changes (`INSERT + DELETE` -> cancelled out; `DELETE + INSERT` -> `UPDATE`), adding overhead. `APPEND_ONLY = TRUE` simply returns inserted rows directly (`INSERT_ONLY` on external tables / bronze), ignoring deletes cleanly.',
          whyOptionsFail: [
            'Verified: use `APPEND_ONLY = TRUE` on immutable append-only raw landing tables.',
            'Streams never deduplicate keys automatically.',
            'Standard streams track inserts, updates, and deletes.',
            'All streams still require consumption before retention expires.',
          ],
          interviewerFollowUp:
            'What happens silently if someone DOES run an `UPDATE` or `DELETE` on `events_raw` while an `APPEND_ONLY = TRUE` stream is watching it?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Snowflake MERGE Error: `Duplicate row detected during DML action`',
        scenarioPrompt:
          'Your incremental Task runs `MERGE INTO orders_silver tgt USING orders_stream src ON tgt.order_id = src.order_id WHEN MATCHED THEN UPDATE ...` and crashes with **`Duplicate row detected during DML action` (`NONDETERMINISTIC_UPDATE`)**! What caused this and how do you fix it?',
        options: [
          'Snowpipe loaded duplicate files.',
          '`orders_stream` contained **multiple change rows for the same `order_id`** within one micro-batch (e.g., user created and updated order twice before the Task ran)! Deduplicate `src` in a subquery with **`QUALIFY ROW_NUMBER() OVER (PARTITION BY order_id ORDER BY updated_at DESC) = 1`**!',
          'Setting `ERROR_ON_NONDETERMINISTIC_MERGE = TRUE` disables duplicates automatically.',
          'You forgot `WHEN NOT MATCHED`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'In SQL `MERGE`, if 2+ source rows match 1 target row and ask to `UPDATE`/`DELETE` it simultaneously, the result is ambiguous! `ERROR_ON_NONDETERMINISTIC_MERGE` defaults to `TRUE` so Snowflake fails loudly rather than silently picking an arbitrary update. Pre-deduplicating `orders_stream` with `QUALIFY ROW_NUMBER() = 1` keeps the deterministic latest state.',
          whyOptionsFail: [
            'Even without duplicate files, two legitimate status transitions (`CREATED -> PAID`) arriving in the same 5-minute stream window trigger 2 rows for one `order_id`!',
            'Verified: always `QUALIFY ROW_NUMBER() = 1` on `STREAM` sources before `MERGE`.',
            'Setting it to `FALSE` silently picks a random row—corrupting data!',
            '`WHEN NOT MATCHED` handles inserts, not multi-match updates.',
          ],
          interviewerFollowUp:
            'Wait: if `orders_stream` sees `INSERT (id=1)` followed by `DELETE (id=1)` in the same interval on a **Standard** stream, why does the stream emit `0` rows—whereas if `id=1` existed BEFORE the interval and gets `UPDATED` then `UPDATED`, what does `METADATA$ACTION` + `METADATA$ISUPDATE` show?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Task DAG Fan-In (`AFTER task_a, task_b`) & `FINALIZE` Cleanup Task',
        scenarioPrompt:
          'A Snowflake Task DAG has `root_ingest` fanning out to `task_a` and `task_b` in parallel, which then converge into `task_gold (AFTER task_a, task_b)`. If `task_a` fails on Tuesday, `task_gold` doesn’t run—leaving a temporary staging table locked or uncleaned! Which Task feature always runs cleanup even after upstream failure?',
        options: [
          'A **`FINALIZE = root_ingest`** task (guaranteed to execute after the DAG finishes regardless of whether child tasks succeeded or failed) + checking `SYSTEM$TASK_RUNTIME_INFO`!',
          'Add `WHEN FALSE` on `task_gold`.',
          'Set `SUSPEND_TASK_AFTER_NUM_FAILURES = 0`.',
          'Run a second independent cron task 5 minutes later guessing finish time.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Snowflake Task Graphs support a dedicated **Finalizer Task (`FINALIZE = <root_task>`)** that triggers reliably at DAG completion—whether green or failed—making resource cleanup, audit logging, and failure alerting rock-solid without race-condition cron guesses.',
          whyOptionsFail: [
            'Verified: `FINALIZE` tasks act like `finally {}` blocks for Snowflake Task Graphs.',
            '`WHEN FALSE` never executes.',
            'Auto-suspend after failures pauses future runs; it doesn’t run cleanup.',
            'Arbitrary 5-minute sleeps break whenever upstream jobs run slow.',
          ],
          interviewerFollowUp:
            'How do you pass a batch ID or Watermark string from `root_ingest` down into `task_a`, `task_b`, and `task_gold` cleanly using `SYSTEM$SET_RETURN_VALUE` / `SYSTEM$GET_PREDECESSOR_RETURN_VALUE`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Handling `METADATA$ACTION` + `METADATA$ISUPDATE` in CDC MERGE',
        scenarioPrompt:
          'When merging a **Standard Stream** into a target table, an `UPDATE` on the source table produces TWO rows in the stream (`DELETE` old + `INSERT` new), BOTH marked **`METADATA$ISUPDATE = TRUE`**. If your `MERGE` only checks `WHEN MATCHED AND METADATA$ACTION = \'DELETE\' THEN DELETE`, what bug corrupts your target table on every `UPDATE`?',
        options: [
          'Your `WHEN MATCHED AND METADATA$ACTION = \'DELETE\'` fires on the `DELETE` half of the `UPDATE` (`ISUPDATE=TRUE`) or conflicts in `MERGE`—you MUST filter out/distinguish true deletes (`METADATA$ACTION = \'DELETE\' AND METADATA$ISUPDATE = FALSE`) vs updates (`METADATA$ACTION = \'INSERT\' AND METADATA$ISUPDATE = TRUE`)!',
          'Snowflake deletes the entire target table.',
          '`METADATA$ISUPDATE` is always `NULL`.',
          'Standard streams only emit `INSERT` rows.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'In Snowflake Streams, a base-table `UPDATE` shows up as a pair: `(DELETE, ISUPDATE=TRUE)` + `(INSERT, ISUPDATE=TRUE)`. If you blindly match both rows for the same PK inside one `MERGE`, you hit `Duplicate row detected` or accidentally delete instead of updating! Filtering `WHERE NOT (METADATA$ACTION = \'DELETE\' AND METADATA$ISUPDATE = TRUE)` leaves clean `INSERT`, `UPDATE` (`INSERT` + `ISUPDATE=TRUE`), and true `DELETE` (`DELETE` + `ISUPDATE=FALSE`).',
          whyOptionsFail: [
            'Verified: filtering out the `DELETE` half when `ISUPDATE = TRUE` (or handling all 3 combinations explicitly) is essential for Stream `MERGE`.',
            'Only affects matched keys, not entire table.',
            '`METADATA$ISUPDATE` is a boolean populated on every stream row.',
            'Standard streams emit inserts and deletes.',
          ],
          interviewerFollowUp:
            'What if you are maintaining an **SCD Type 2** history table from a Snowflake Stream—why do you actually WANT to keep BOTH `DELETE` (`ISUPDATE=TRUE`, closing old version `is_current=FALSE`) and `INSERT` (`ISUPDATE=TRUE`, opening new row)?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Resuming Child Tasks Before Root Task Trap',
        scenarioPrompt:
          'You deploy a 4-node Task DAG (`root -> child1 -> child2`) in SQL. You run `ALTER TASK root RESUME;` first and then try `ALTER TASK child1 RESUME;`. Why does Snowflake throw an error?',
        options: [
          'Child tasks cannot be resumed while their root task is running/resumed; you must resume tasks **bottom-up (`child2`, `child1`, then `root` LAST)** or call `SYSTEM$TASK_DEPENDENTS_ENABLE(\'root\')`!',
          'Snowflake requires `DROP TASK` before resuming.',
          'Root tasks must stay suspended forever.',
          'Only `ACCOUNTADMIN` can resume child tasks.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'To prevent a live root task from kicking off half-resumed broken branches mid-deployment, Snowflake blocks altering/resuming child tasks while the root is active! Using `SELECT SYSTEM$TASK_DEPENDENTS_ENABLE(\'root\')` (after suspending `root` during deploy) safely resumes the whole tree bottom-up.',
          whyOptionsFail: [
            'Verified: deploy/resume Task DAGs bottom-up (or via `SYSTEM$TASK_DEPENDENTS_ENABLE`).',
            'Never drop tasks just to resume.',
            'Root task must be resumed to trigger the schedule.',
            'Any role with `OPERATE` privilege on the tasks can resume them.',
          ],
          interviewerFollowUp:
            'Conversely, when deploying an update to `child2`, which task MUST you suspend first?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Kafka Snowpipe Streaming Offset Tracking (`OFFSET_TOKEN`)',
        scenarioPrompt:
          'During a sudden pod crash of your custom Java/Kafka ingestion app using the **Snowpipe Streaming SDK**, 500 rows were sent over gRPC just before the crash. How do you guarantee exact **at-least-once / zero-loss resume** without guessing timestamps?',
        options: [
          'Wait 60 seconds and query `MAX(created_at)` from the Snowflake table.',
          'Pass Kafka’s partition offset as the **`offsetToken`** into `insertRows(rows, offsetToken)` and on startup call **`channel.getLatestCommittedOffsetToken()`**—resuming Kafka cleanly from `committed_offset + 1`!',
          'Snowpipe Streaming disables crash recovery.',
          'Write offsets to a local `/tmp` file inside the ephemeral Kubernetes pod.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Snowpipe Streaming Channels persist an atomic **`offsetToken`** string right alongside committed micro-partition buffers inside Snowflake! On restart, `getLatestCommittedOffsetToken()` tells your consumer the exact last durably committed Kafka offset.',
          whyOptionsFail: [
            'Event timestamps are often non-unique or out-of-order compared to Kafka partition offsets.',
            'Verified: Snowpipe Streaming `offsetToken` ties Snowflake buffer commits directly to Kafka partition offsets.',
            'Durable offset tokens are a core design feature of Snowpipe Streaming.',
            'Ephemeral pod `/tmp` vanishes on Kubernetes crash/eviction!',
          ],
          interviewerFollowUp:
            'Wait: if Kafka rebalances partition 3 from Pod A to Pod B, what race happens if Pod A writes one late flush BEFORE closing while Pod B already opened the same channel—and how do **channel sequencer IDs** stop split-brain duplicates?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Snowpipe `LOAD_HISTORY` vs `COPY_HISTORY` Latency & Duplicates',
        scenarioPrompt:
          'An automated data-quality alert drops file `sales_2026_03_01.parquet` into S3, Snowpipe loads it, and 10 minutes later someone overwrites the **exact same S3 path** with corrected rows (`sales_2026_03_01.parquet`) expecting Snowpipe to reload it! Why does Snowpipe completely ignore the updated file?',
        options: [
          'Snowpipe file-load metadata tracks file paths/ETags for deduplication (`64 days` metadata window)—reusing the same filename or failing to trigger new notifications often skips reload unless a **new unique filename** (or manual `ALTER PIPE ... REFRESH` / explicit `COPY INTO ... FORCE=TRUE`) is used!',
          'Snowpipe only loads files once per year.',
          'S3 refuses to overwrite `.parquet` files.',
          'Snowpipe deletes S3 objects after loading.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Re-uploading over existing object keys is an anti-pattern in lakehouses and Snowpipe: Snowpipe’s deduplication metadata checks filename + ETag/content checksum and skips previously ingested keys unless distinct versioned filenames (`_v2` / UUID suffix) are written (plus `COPY` / `MERGE` handles idempotency!).',
          whyOptionsFail: [
            'Verified: always write immutable unique object keys (e.g., UUID/timestamp suffixes) for S3/GCS Snowpipe drops.',
            'Retention window is 64 days for `COPY INTO` / 14 days for Snowpipe internal load history.',
            'S3 overwrites easily—that’s why immutable naming matters.',
            'Snowpipe never deletes source cloud storage files.',
          ],
          interviewerFollowUp:
            'If a client MUST overwrite S3 files in place (`daily_snapshot.csv`), why should you use scheduled `COPY INTO ... FORCE=TRUE` into a staging table rather than Snowpipe Auto-Ingest?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Snowpipe vs `COPY INTO` For Scheduled Batch Workloads',
        scenarioPrompt:
          'A finance team receives **one single 50 GB batch dump** once every night at 02:00 AM via SFTP -> S3, and runs zero daytime loads. Should they use **Snowpipe** or a scheduled **`COPY INTO`** Task/dbt job?',
        options: [
          'Snowpipe is mandatory for all S3 loads.',
          'Scheduled **`COPY INTO`** on a sized warehouse (`LARGE` for 2 minutes, then auto-suspend!) is simpler, gives deterministic warehouse sizing & transaction control, and avoids serverless Snowpipe multipliers on predictable once-a-day bulk loads.',
          'Snowpipe Streaming gRPC.',
          'External Browser upload.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Snowpipe shines when unpredictable micro-batches trickle in continuously (every 1–5 minutes) and you don’t want a warehouse polling constantly. For one predictable bulk dump at 2 AM, `COPY INTO` inside your orchestration DAG (`Airflow/dbt`) gives explicit SLA control, retries, and lower bulk compute cost.',
          whyOptionsFail: [
            '`COPY INTO` and Snowpipe complement each other.',
            'Verified: use `COPY INTO` for predictable bulk batches; Snowpipe for continuous event-driven file arrivals.',
            'Overkill for a daily SFTP batch.',
            'Unscalable.',
          ],
          interviewerFollowUp:
            'How do `ON_ERROR = \'CONTINUE\'` vs `ABORT_STATEMENT` behave differently if 3 malformed rows sit inside that 50 GB nightly file?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Dynamic Table Snapshot Isolation Across Multi-Table Joins',
        scenarioPrompt:
          'Two base tables `orders` and `order_items` are loaded concurrently by separate ingestion jobs. When a **Dynamic Table** joins `orders JOIN order_items` with `TARGET_LAG = \'1 minute\'`, could an `order_item` show up briefly before its parent `order` header if they commit 500ms apart?',
        options: [
          'No—Snowflake Dynamic Tables enforce foreign keys physically.',
          'Yes! Each Dynamic Table refresh takes a consistent **point-in-time snapshot** across all source tables *at refresh start time*, NOT waiting on cross-table business transactions—so if `order_items` committed 500ms before `orders`, orphan items appear briefly until the next refresh (`LEFT JOIN` / late-arriving handling still matters!).',
          'Dynamic Tables hold global locks across S3.',
          'Dynamic Tables automatically delay 10 minutes on joins.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Database snapshot isolation guarantees consistency *per committed transaction*, NOT across two independent upstream writers! Modeling downstream joins with `LEFT JOIN` or checking referential completeness handles async arrival skew cleanly.',
          whyOptionsFail: [
            'Snowflake standard tables don’t enforce foreign keys (metadata-only).',
            'Verified: asynchronous multi-source ingestion always requires defensive `LEFT JOIN` or watermark alignment even inside Dynamic Tables.',
            'Lock-free MVCC.',
            'False.',
          ],
          interviewerFollowUp:
            'How does Snowpipe’s **Schema Evolution (`ENABLE_SCHEMA_EVOLUTION = TRUE`)** safely handle a sudden new column arriving in upstream Parquet without failing the nightly Task?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Task `ALLOW_OVERLAPPING_EXECUTION` Concurrent Run Guard',
        scenarioPrompt:
          'A Task scheduled every `5 MINUTE` normally takes 2 minutes. One day an upstream spike makes the 09:00 run take **12 minutes**. What happens to the 09:05 and 09:10 triggers by default in Snowflake?',
        options: [
          'They launch 2 more copies concurrently, causing duplicate `MERGE` race conditions!',
          'By default (`ALLOW_OVERLAPPING_EXECUTION = FALSE`), Snowflake **skips/prevents overlapping runs** of the same Task tree while the 09:00 execution is still active, avoiding self-contention!',
          'Snowflake kills the 09:00 Task immediately at 09:05.',
          'The warehouse shrinks to `XS`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            '`ALLOW_OVERLAPPING_EXECUTION` defaults to `FALSE` on root tasks, guaranteeing sequential non-overlapping DAG runs without needing external distributed locks.',
          whyOptionsFail: [
            'Only happens if someone explicitly sets `ALLOW_OVERLAPPING_EXECUTION = TRUE`.',
            'Verified: `ALLOW_OVERLAPPING_EXECUTION = FALSE` protects incremental Tasks from overlapping self-races.',
            'In-flight tasks continue running to completion (up to `USER_TASK_TIMEOUT_MS`).',
            'False.',
          ],
          interviewerFollowUp:
            'What if you actually WANT backfills to stay bounded—what happens if a stuck Task blocks all future runs for 12 hours unless `USER_TASK_TIMEOUT_MS` is configured?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Automatic Schema Evolution (`INFER_SCHEMA` + `ENABLE_SCHEMA_EVOLUTION`)',
        scenarioPrompt:
          'Upstream Parquet files delivered to S3 frequently add new optional analytics attributes (`device_os`, `app_build`). How can Snowflake `COPY INTO` / Snowpipe add new columns to the target bronze table automatically without manual `ALTER TABLE` scripts?',
        options: [
          'Set **`ENABLE_SCHEMA_EVOLUTION = TRUE`** on the target table (and `MATCH_BY_COLUMN_NAME = CASE_INSENSITIVE` on `COPY INTO` / Snowpipe), with `EVOLVE SCHEMA` privilege granted to the loader role.',
          'Only CSV files support schema evolution.',
          'Cast the entire row to `VARCHAR(16777216)`.',
          'Disable `FILE_FORMAT`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Pairing `ENABLE_SCHEMA_EVOLUTION = TRUE` on the table with `MATCH_BY_COLUMN_NAME` in `COPY INTO` / Snowpipe lets Snowflake inspect self-describing Parquet/Avro/JSON headers and auto-issue `ALTER TABLE ADD COLUMN` safely before loading!',
          whyOptionsFail: [
            'Verified: `ENABLE_SCHEMA_EVOLUTION = TRUE` + `MATCH_BY_COLUMN_NAME` automates additive schema evolution cleanly.',
            'Parquet/Avro/JSON work far better than headerless CSV.',
            'Turning structured Parquet into a single string loses typed columnar pruning.',
            '`FILE_FORMAT` is required to parse Parquet/JSON.',
          ],
          interviewerFollowUp:
            'Why does Snowflake `ENABLE_SCHEMA_EVOLUTION` add new columns (and drop `NOT NULL` constraints if missing) safely, yet refuse to **auto-delete** or **widen incompatible types** like `INT -> BOOLEAN`?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Serverless Alerts (`CREATE ALERT`) Monitoring Pipeline SLAs',
        scenarioPrompt:
          'Instead of keeping a dedicated Virtual Warehouse running just to check every 5 minutes if `bronze_orders` stopped receiving data for >30 minutes, what native Snowflake object evaluates a lightweight condition and fires webhook/email notifications?',
        options: [
          'Snowflake **`CREATE ALERT`** (runs a tiny serverless/warehouse-optional check on a cron/interval `IF (EXISTS (...)) THEN CALL SYSTEM$SEND_EMAIL(...)`).',
          'Snowflake `RESULT_CACHE` triggers.',
          'Setting `MAX_CLUSTER_COUNT = 0`.',
          'A `VIEW` with an `ON SELECT` trigger.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Snowflake **Alerts** support serverless execution (avoiding fixed 60s VW minimums!) and evaluate freshness/anomaly queries cleanly via `IF (EXISTS (...)) THEN ...`. Even better, checking `MAX(ingested_at)` via metadata/clustering keeps the alert sub-second.',
          whyOptionsFail: [
            'Verified: `CREATE ALERT` provides native serverless SLA freshness & error alerting inside Snowflake.',
            'No such trigger exists.',
            'Invalid setting.',
            'SQL Views cannot execute imperative side-effects like sending webhooks.',
          ],
          interviewerFollowUp:
            'To make a freshness `ALERT` (`MAX(loaded_at) < NOW() - 30 min`) run as a **zero-table-scan metadata query**, how must `loaded_at` be populated?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Choosing Between Dynamic Tables vs dbt Incremental Models',
        scenarioPrompt:
          'Your org already runs **dbt Core + Git CI/CD** across BigQuery and Snowflake with strict unit tests, PR slim-CI previews, and cross-warehouse portability. When should a Principal Data Engineer advise keeping **dbt incremental models** over migrating everything to Snowflake **Dynamic Tables**?',
        options: [
          'When multi-cloud portability, complex procedural tests (`dbt test`), Git-driven PR slim-CI environments, and custom `MERGE` hooks matter more than zero-orchestrator 1-minute streaming freshness inside Snowflake-only stacks.',
          'Dynamic Tables cannot run SQL `GROUP BY`.',
          'dbt incremental models always run faster than Dynamic Tables.',
          'Dynamic Tables don’t work with Snowflake Role-Based Access Control.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'This is a real Staff/Consulting trade-off: Dynamic Tables shine for **hands-off 1–15 min continuous freshness inside Snowflake** with zero Airflow/dbt orchestrator overhead. dbt wins when you need **portable SQL, comprehensive data tests/contracts, cross-platform governance, and full CI/CD** (and dbt even supports Dynamic Table materializations!).',
          whyOptionsFail: [
            'Verified: weigh low-lag declarative automation (Dynamic Tables) vs cross-platform CI/CD, testing, and custom orchestration (dbt).',
            'Dynamic Tables support `GROUP BY` incrementally.',
            'Execution engines are identical; incremental logic differs.',
            'Dynamic Tables integrate fully with Snowflake RBAC.',
          ],
          interviewerFollowUp:
            'Did you know dbt’s Snowflake adapter actually lets you materialize a model AS a `materialized=\'dynamic_table\'`—when would you combine both?',
        },
      },
    ],
  }),
];
