import { CONCEPT_GUIDES } from '../data/concepts';
import { DSA_PATTERN_GUIDES } from '../data/dsaPatterns';
import { ALL_QUESTIONS } from '../data/questions';
import { EXTRA_STUDY_GUIDE_GLOSSARY } from '../data/studyGuideExtraGlossary';
import { STUDY_GUIDE_GLOSSARY } from '../data/studyGuideGlossary';
import { Question } from '../types/platform';
import type { QuestionMentorContext } from './aiAgentsService';

export interface OfflineTechnicalResult {
  reply: string;
  matchedTopicTitle: string;
  relatedQuestion?: Question;
}

interface PromptIntentFlags {
  wantsSimple: boolean;
  wantsDeepDive: boolean;
  wantsExample: boolean;
  wantsComparison: boolean;
  wantsDebug: boolean;
  wantsComplexity: boolean;
}

interface TopicBlueprint {
  id: string;
  title: string;
  keywords: Array<[string, number]>;
  questionTrackHints: string[];
  questionKeywordHints: string[];
  simpleSection: string;
  deepDiveSection: string;
  comparisonSection?: string;
  exampleSection: string;
  watchOuts: string[];
}

export function detectPromptIntent(prompt: string): PromptIntentFlags {
  const lower = prompt.toLowerCase();
  return {
    wantsSimple:
      /\b(simple|simply|plain english|beginner|eli5|intuition|from scratch|analog(y|ies)|easy)\b/i.test(
        lower
      ),
    wantsDeepDive:
      /\b(staff|senior|principal|deep dive|internals|architecture|under the hood|production|scale|trade-?off)\b/i.test(
        lower
      ),
    wantsExample:
      /\b(example|interview|sql|python|code|snippet|walkthrough|demo|sample|query)\b/i.test(lower),
    wantsComparison:
      /\b(vs\.?|versus|compare|comparison|difference|when to choose|trade-?off)\b/i.test(lower),
    wantsDebug:
      /\b(debug|fix|error|fail|failing|wrong|bug|syntax|why doesn't|why does my|not working)\b/i.test(
        lower
      ) || /```[\s\S]*```/.test(prompt),
    wantsComplexity: /\b(big-?o|complexity|time|space|memory|latency|cost|bytes scanned)\b/i.test(
      lower
    ),
  };
}

/**
 * Strict classifier: returns true ONLY when the user is actually asking about
 * their personal workspace progress, readiness score, study plan, calendar,
 * weak tracks, or job applications—never on technical prompts that happen
 * to contain words like "google", "pipeline", "plan", or "week".
 */
export function isWorkspaceMetaQuery(userMessage: string): boolean {
  const trimmed = userMessage.trim();
  const lower = trimmed.toLowerCase();
  if (!lower) return true;

  // Explicit greeting / empty status check
  if (/^(hi|hello|hey|status|summary|overview|briefing|help)\.?$/i.test(lower)) {
    return true;
  }

  // Strong technical signals outweigh general keywords unless explicitly paired with personal workspace words
  const strongTechnicalSignal =
    /\b(explain|what is|what are|how does|how do|why does|compare|difference between|deep dive|simply first|eli5|s2|h3|spatial|indexing|scd|window function|row_number|dense_rank|lag\(|lead\(|qualify|pyspark|spark|skew|salting|watermark|kafka|iceberg|delta lake|parquet|liquid clustering|z-order|bigquery|snowflake|rag|bm25|rrf|hnsw|pgvector|vector|embedding|dbt|airflow|bigtable|spanner|topological|sliding window|two pointers|monotonic|bloom filter|idempot|cdc|debezium)\b/i.test(
      lower
    ) || /```|\bselect\b[\s\S]*\bfrom\b|\bdef\s+\w+\s*\(/i.test(lower);

  const explicitPersonalWorkspaceSignal =
    /\b(my progress|my streak|my readiness|my study plan|my plan|today's focus|plan today|focus today|my weakest|weakest topic|weakest track|my blind spot|blind spots|overdue task|overdue sprint|master calendar|my calendar|schedule next week|my schedule|job tracker|my job|job pipeline|jd skill gap|jd gap|sm-2|due revision|what should i do next|what should i study|how am i doing|overall readiness)\b/i.test(
      lower
    );

  if (explicitPersonalWorkspaceSignal) {
    return true;
  }
  if (strongTechnicalSignal) {
    return false;
  }

  return /\b(readiness|streak|backlog|calendar|study plan|job tracker|mock score|revisit queue)\b/i.test(
    lower
  );
}

const TOPIC_BLUEPRINTS: TopicBlueprint[] = [
  {
    id: 's2-h3-spatial',
    title: 'Google S2 & Uber H3 Spatial Indexing',
    keywords: [
      ['s2', 12],
      ['h3', 12],
      ['spatial index', 14],
      ['spatial indexing', 14],
      ['geospatial', 10],
      ['hilbert', 10],
      ['hexagon', 8],
      ['kring', 9],
      ['k-ring', 9],
      ['griddisk', 9],
      ['st_geogpoint', 8],
      ['st_contains', 7],
      ['lat/lon', 6],
      ['latitude', 5],
      ['longitude', 5],
      ['polygon', 5],
    ],
    questionTrackHints: ['geospatial', 'sql', 'sysdesign'],
    questionKeywordHints: ['s2', 'h3', 'spatial', 'geospatial', 'st_contains', 'grid', 'pickup'],
    simpleSection: [
      '**Think of a paper map covered in numbered grid stickers.** Normally, asking *"Which drivers are within 1 km of this rider?"* forces a database to measure exact curved-Earth distances against millions of rows ($O(N \\times M)$ math).',
      '**Spatial indexing** converts any 2D `(latitude, longitude)` point into a **single 64-bit integer cell ID** (like a digital zip code). Nearby points land in the same integer cell or its immediate neighbor cells—turning slow geometry math into an **instant hash / integer equijoin (`ON a.cell_id = b.cell_id`)**.',
      '- **Google S2** wraps the globe in **nested squares** (projected from a 6-sided cube) numbered along a continuous zig-zag path (Hilbert curve) so neighboring squares have close numbers.\n- **Uber H3** tiles the globe in **hexagons** (like a honeycomb) so all 6 neighbors around any cell sit at the **exact same center-to-center distance**.',
    ].join('\n\n'),
    deepDiveSection: [
      '### Google S2 Internals (Sphere -> Cube -> Quadtree -> Hilbert Curve)',
      '- **Projection & Quadtree:** S2 projects points onto 6 faces of a unit cube (`Level 0`) and recursively splits each square into 4 children up to `Level 30` (~$0.7\\text{ cm}^2$). Every cell ID is a 64-bit integer encoding `face (3 bits) + Hilbert position (up to 60 bits) + sentinel bit`.',
      '- **Locality Preservation:** Because S2 orders cells along a **Hilbert space-filling curve**, spatially adjacent points cluster together in **1D sorted storage** (Bigtable row keys, Spanner splits, Parquet row groups, BigQuery `CLUSTER BY GEOGRAPHY`).',
      '- **Exact Hierarchy & Region Covering:** Child cells sit **100% inside** their parent cell. You can truncate bitmasks to zoom up/down resolutions in $O(1)$ without re-computing geometry, and `S2RegionCoverer` approximates any polygon using a small list of variable-size cell ID ranges.',
      '### Uber H3 Internals (Icosahedron -> Aperture-7 Hexagons)',
      '- **Uniform Adjacency:** Squares have 2 neighbor distances (edge vs $\\sqrt{2}$ diagonal corner). Triangles have 3. **Hexagons are the only regular polygon where every neighbor shares an edge and has an identical center-to-center distance**—making `gridDisk(cell, k)` / `kRing` radius expansion isotropic (no corner bias).',
      '- **Resolution & Contained Distortion:** H3 maps Earth onto a 20-face icosahedron (`Res 0` = 122 base cells, including 12 pentagons at vertices) and subdivides by **aperture 7** up to `Res 15` (~$0.9\\text{ m}^2$). Note that H3 child hexagons **do not nest cleanly** inside one parent hexagon (they bleed slightly across parent edges, rotated ~19.1° per level).',
      '### Staff-Level Production Trade-Offs & Skew Guardrails',
      '- **Hot-Cell Partition Skew:** At urban cores (e.g., JFK Airport or Bengaluru Silk Board), one `Res 8` H3 cell can hold **1000x more events** than rural cells, causing Spark/Dataflow OOM on `groupBy(h3_cell)`. Fix with **adaptive sub-splitting** (finer resolution for dense zones) or **compound key salting `(cell_id, user_id % K)`**.',
      '- **Choose S2 when:** You are on **BigQuery** (native `GEOGRAPHY` clustering uses S2 internally), Bigtable/Spanner (range-scan locality along Hilbert prefixes), or need exact hierarchical parent-child containment and polygon boundary coverings.',
      '- **Choose H3 when:** You run **mobility/logistics grids, surge pricing, hexagonal heatmaps, or spatial ML smoothing** where uniform neighbor radius (`kRing(cell, 1)`) matters more than exact bit-prefix parent containment.',
    ].join('\n\n'),
    comparisonSection: [
      '| Dimension | Google S2 | Uber H3 |',
      '|---|---|---|',
      '| **Cell Shape** | Spherical Squares (Quadtree) | Hexagons (+12 Pentagons per res) |',
      '| **1D Storage Locality** | Strong (Hilbert space-filling curve) | Moderate (Aperture-7 hierarchy) |',
      '| **Parent-Child Nesting** | Exact 4:1 containment (bit-masking) | Approximate ~7:1 (children straddle edges) |',
      '| **Neighbor Distance Uniformity** | Edge vs Diagonal ($1$ vs $\\sqrt{2}$) | **Uniform across all 6 edge-neighbors** |',
      '| **Best Fit** | BigQuery clustering, Bigtable keys, exact polygon fences | Ride-share dispatch, ETA grids, k-ring smoothing |',
    ].join('\n'),
    exampleSection: [
      '**Prompt:** *"Join 50M rider requests/hour against 2M active drivers within 1.5 km in BigQuery / Spark without an $O(N \\times M)$ cross-join."*',
      '**Two-Stage Filter-and-Refine Pattern:**',
      '1. **Coarse Equijoin (Candidate Pruning):** Index drivers at H3 Res 8 (~460 m edge). Expand each rider cell by `kRing(rider_h3, 2)` (19 candidate hexes covering ~1.5 km) and run an **equijoin** on `cell_id`—eliminating 99.99% of pairs.',
      '2. **Exact Geodesic Refinement:** Run `ST_DISTANCE(rider_pt, driver_pt) <= 1500` **only** on the tiny matched candidate set.',
      '```sql\n-- Stage 1 + 2 Filter-and-Refine Spatial Join (BigQuery / DuckDB H3 pattern)\nWITH driver_cells AS (\n  SELECT driver_id, driver_geog,\n         H3_LATLNG_TO_CELL(lat, lon, 8) AS h3_cell\n  FROM active_drivers\n),\nrider_rings AS (\n  SELECT request_id, rider_geog, neighbor_cell AS h3_cell\n  FROM rider_requests,\n  UNNEST(H3_GRID_DISK(H3_LATLNG_TO_CELL(lat, lon, 8), 2)) AS neighbor_cell\n)\nSELECT r.request_id, d.driver_id,\n       ST_DISTANCE(r.rider_geog, d.driver_geog) AS meters_apart\nFROM rider_rings r\nJOIN driver_cells d\n  ON r.h3_cell = d.h3_cell\nWHERE ST_DISTANCE(r.rider_geog, d.driver_geog) <= 1500;\n```',
      '**BigQuery Native Alternative:** Cluster both tables by `GEOGRAPHY` (BigQuery builds **S2 coverings automatically** under the hood) and join with `ST_DWITHIN(r.rider_geog, d.driver_geog, 1500)`—the optimizer converts it into an S2 range-indexed join.',
    ].join('\n\n'),
    watchOuts: [
      'Never pick a single fixed resolution blindly: too fine (`Res 12`) bloats `kRing` fan-out (`3k(k+1)+1` cells); too coarse (`Res 5`) triggers hot-partition skew in city centers.',
      'Never compute flat Euclidean `SQRT(dlat^2 + dlon^2)`—degree longitude shrinks by `cos(lat)`, causing huge distance errors away from the equator.',
    ],
  },
  {
    id: 'spark-skew',
    title: 'PySpark Shuffle, Partition Skew & Join Optimization',
    keywords: [
      ['skew', 11],
      ['pyspark', 10],
      ['spark', 9],
      ['shuffle', 10],
      ['salting', 11],
      ['broadcast', 9],
      ['aqe', 9],
      ['sort-merge', 8],
      ['sort merge', 8],
      ['repartition', 8],
      ['coalesce', 8],
      ['straggler', 8],
      ['executor oom', 9],
    ],
    questionTrackHints: ['pyspark', 'databricks', 'cloud'],
    questionKeywordHints: ['skew', 'shuffle', 'broadcast', 'salt', 'spark'],
    simpleSection: [
      '**Imagine 100 checkout cashiers, where 99 cashiers serve 10 customers each—and 1 cashier gets stuck with 1,000,000 customers wearing VIP badges.** Even with 100 workers, the store cannot close until that one overwhelmed cashier finishes.',
      'In Spark/Dataflow, a **shuffle** redistributes rows across worker machines by key (e.g., `customer_id`, `merchant_id`, or `NULL`). **Partition skew** happens when one hot key sends 80% of the data to a single executor, causing **straggler tasks (99/100 stuck)** and **Executor Out-Of-Memory (OOM) disk spills**.',
    ].join('\n\n'),
    deepDiveSection: [
      '### How Spark Executes Joins & Why Shuffle Hurts',
      '- **Sort-Merge Join (SMJ):** Default for two large tables. Both sides must be **hashed by join key across the network (shuffle)** and **sorted inside each partition**. If one key (like `guest_user_id = NULL` or a top merchant) dominates, that single reducer partition overflows RAM -> spills to local SSD -> crashes with `FetchFailedException` or `Container killed by YARN/K8s`.',
      '- **Broadcast Hash Join (BHJ):** Copies the smaller table (< `spark.sql.autoBroadcastJoinThreshold`, default 10 MB, often tuned to 50–100 MB) to every executor RAM, scanning the big table **with zero shuffle**. Fails with **Driver OOM** if stats lie and a multi-GB table is forced to broadcast.',
      '- **Adaptive Query Execution (AQE):** Enabled in Spark 3.x (`spark.sql.adaptive.enabled = true`, `skewJoin.enabled = true`). After the map stage writes shuffle files, AQE inspects **actual byte sizes**, coalesces tiny partitions, dynamically switches SMJ -> BHJ, and splits skewed partitions into sub-chunks replicated across multiple tasks.',
      '### When AQE Is Not Enough -> Two-Stage Salting',
      '- For extreme `groupBy` skew or joins where skew occurs inside complex aggregations/UDFs before AQE triggers, **filter NULL/bot keys early**, or append a **random salt `0..K-1`** to the big table and **explode `0..K-1`** on the small table (`broadcast` or replicated join), then run a 2nd-stage reduce without the salt.',
    ].join('\n\n'),
    exampleSection: [
      '```python\nfrom pyspark.sql import functions as F\n\n# 1. Always isolate NULL/bot hot keys before heavy shuffles\nclean_events = events.filter(F.col("merchant_id").isNotNull())\n\n# 2. Two-Stage Salted Aggregation (breaks 1 hot merchant across 16 tasks)\nK = 16\npartial = (\n    clean_events\n    .withColumn("salt", (F.rand() * K).cast("int"))\n    .groupBy("merchant_id", "salt")\n    .agg(F.sum("amount_cents").alias("partial_cents"))\n)\n\nfinal_totals = (\n    partial\n    .groupBy("merchant_id")\n    .agg(F.sum("partial_cents").alias("total_cents"))\n)\n```',
      '**Interview Follow-Up:** Use `coalesce(N)` when **shrinking** partitions after a filter (avoids full shuffle by merging local partitions); use `repartition(N, col)` when **increasing** parallelism or re-balancing skewed data across the cluster.',
    ].join('\n\n'),
    watchOuts: [
      'Never salt `NULL` keys unless you replace `NULL` first (`COALESCE`) or handle nulls separately—`NULL` fails equality joins and still hashes together if unsalted.',
      'Calling `.collect()` or `.toPandas()` pulls every partition onto the single Driver JVM—instant OOM on large datasets.',
    ],
  },
  {
    id: 'sql-windows',
    title: 'SQL Window Functions, Sessionization & Query Optimization',
    keywords: [
      ['window function', 11],
      ['row_number', 10],
      ['dense_rank', 10],
      ['rank(', 9],
      ['sessionization', 11],
      ['gap and island', 10],
      ['gaps and islands', 10],
      ['last_value', 10],
      ['first_value', 9],
      ['lag(', 9],
      ['lead(', 9],
      ['qualify', 9],
      ['rows between', 9],
      ['range between', 9],
      ['running total', 8],
      ['cte', 7],
      ['fan-out', 8],
    ],
    questionTrackHints: ['sql', 'leetcode-sql', 'neetcode-sql'],
    questionKeywordHints: ['window', 'session', 'rank', 'rolling', 'cte'],
    simpleSection: [
      '**`GROUP BY` squishes many rows down into one summary row per group; a Window Function (`OVER (...)`) lets every row peek at its neighbors while keeping all individual rows intact.**',
      'Think of checking each runner’s race time alongside the fastest time in their heat without erasing the individual runners. `PARTITION BY` picks the group ("each user" or "each city"), `ORDER BY` lines rows up chronologically, and `ROWS BETWEEN` defines the sliding magnifying glass.',
    ].join('\n\n'),
    deepDiveSection: [
      '### Core Window Mechanics & Interview Patterns',
      '- **`ROW_NUMBER` vs `RANK` vs `DENSE_RANK`:** For values `[100, 100, 90]`, `ROW_NUMBER` gives `1, 2, 3` (arbitrary tie-break unless `ORDER BY` ends with a unique column); `RANK` gives `1, 1, 3` (leaves gaps); `DENSE_RANK` gives `1, 1, 2` (**use `DENSE_RANK` for "Top 3 distinct salaries per department"**).',
      '- **The `LAST_VALUE` Frame Trap:** By default, whenever `ORDER BY` is present, SQL sets the frame to `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`. That means `LAST_VALUE(x) OVER (PARTITION BY k ORDER BY ts)` only sees up to `CURRENT ROW`—not the end of the partition! Always add `ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING`.',
      '- **`ROWS` vs `RANGE` on Moving Averages:** `ROWS BETWEEN 6 PRECEDING AND CURRENT ROW` counts **7 physical rows**; `RANGE BETWEEN INTERVAL 6 DAY PRECEDING AND CURRENT ROW` looks back **7 calendar days** (essential when dates have gaps or duplicate transactions on the same day).',
      '- **Two-Pass Sessionization & Islands-and-Gaps:** Compare `event_ts - LAG(event_ts)` to mark session boundary flags (`1` or `0`), then take a cumulative `SUM(flag) OVER (...)` to mint monotonic session IDs. For consecutive streak islands, subtract `ROW_NUMBER()` from a dense date sequence (`date - rn`).',
    ].join('\n\n'),
    exampleSection: [
      '```sql\n-- 30-Minute Clickstream Sessionization + Top-N Deduplication\nWITH flagged AS (\n  SELECT user_id, event_ts,\n    CASE\n      WHEN LAG(event_ts) OVER (PARTITION BY user_id ORDER BY event_ts) IS NULL\n        OR (UNIX_SECONDS(event_ts) - UNIX_SECONDS(\n             LAG(event_ts) OVER (PARTITION BY user_id ORDER BY event_ts)\n           )) > 1800\n      THEN 1 ELSE 0\n    END AS is_new_session\n  FROM events\n)\nSELECT user_id, event_ts,\n       SUM(is_new_session) OVER (\n         PARTITION BY user_id ORDER BY event_ts\n         ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW\n       ) AS session_seq\nFROM flagged;\n```',
    ].join('\n\n'),
    watchOuts: [
      'You cannot reference a window alias directly in `WHERE` (SQL executes `WHERE` before `SELECT`/windows). Wrap it in a CTE or use `QUALIFY` (BigQuery/Snowflake/DuckDB).',
      'Always aggregate 1:N child tables *before* joining to avoid duplicate row fan-out multiplying sums.',
    ],
  },
  {
    id: 'streaming-watermarks',
    title: 'Streaming Pipelines, Watermarks, Late Data & Kafka EOS',
    keywords: [
      ['watermark', 12],
      ['late data', 11],
      ['late-arriving', 11],
      ['kafka', 10],
      ['pub/sub', 10],
      ['pubsub', 10],
      ['dataflow', 10],
      ['apache beam', 10],
      ['flink', 10],
      ['exactly-once', 11],
      ['exactly once', 11],
      ['at-least-once', 9],
      ['cdc', 9],
      ['debezium', 9],
      ['backpressure', 10],
      ['allowed lateness', 10],
      ['event time', 9],
    ],
    questionTrackHints: ['sysdesign', 'cloud', 'dataops'],
    questionKeywordHints: ['watermark', 'kafka', 'streaming', 'late', 'exactly-once', 'pub/sub'],
    simpleSection: [
      '**Imagine running a 5-minute subway turnstile counter while some riders lose cell signal in a tunnel and their tap data arrives 12 minutes late.**',
      '- **Event Time** is *when the rider actually tapped* (truth). **Processing Time** is *when your server received the message* (skewed by network delays).\n- A **Watermark** is a smart clock telling your pipeline: *"I estimate all events up to `10:05` have probably arrived, so it is safe to publish the `10:00–10:05` window summary."* Anything older than the watermark is **late data**, handled via **Allowed Lateness** updates or routed to a **Side Output / Dead-Letter Queue (DLQ)**.',
    ].join('\n\n'),
    deepDiveSection: [
      '### Staff-Level Streaming Guarantees',
      '- **Heuristic vs Bounded-Out-of-Orderness Watermarks:** In Apache Beam/Dataflow/Flink, `W(t) = max_observed_event_ts - Δ`. Keep `Δ` balanced: too small drops valid mobile offline bursts; too large forces RocksDB/Windmill state to hold open windows in memory/SSD longer, increasing cost and state checkpoints.',
      '- **Late Data Strategy:** Pair **early speculative triggers** (emit dashboard counts every 30s), **on-time watermark firing**, **allowed lateness** (e.g., 2 hours to emit retractions/accumulations), and a **side output DLQ** into BigQuery/Iceberg for next-day batch reconciliation.',
      '- **Exactly-Once Semantics (EOS) Reality Check:** True end-to-end EOS across heterogeneous systems usually pairs **At-Least-Once delivery + Idempotent Sink** (`MERGE` by deterministic `event_id` or atomic `insert_overwrite` per micro-batch) rather than heavy 2-Phase Commit across external databases. Inside Kafka->Kafka/Flink loops, use `enable.idempotence=true` (PID + sequence numbers) + **Chandy-Lamport checkpoint barriers**.',
      '- **Kafka vs Google Pub/Sub:** Kafka gives **partition-ordered replayable logs** (pull model, consumer groups, local compacted state, RocksDB joins) while Pub/Sub gives **serverless global push/pull fan-out** with built-in Dataflow seeking/exactly-once deduplication by message ID without managing broker disks.',
    ].join('\n\n'),
    exampleSection: [
      '```python\n# Apache Beam Event-Time Fixed Window + Allowed Lateness + Side Output\n(\n    events\n    | "Assign Event Timestamp" >> beam.Map(lambda e: beam.window.TimestampedValue(e, e["event_ts"]))\n    | "5-Min Window w/ Late Guard" >> beam.WindowInto(\n        beam.window.FixedWindows(300),\n        trigger=AfterWatermark(early=AfterProcessingTime(30), late=AfterCount(1)),\n        allowed_lateness=3600,  # accept up to 1h late corrections\n        accumulation_mode=AccumulationMode.ACCUMULATING,\n    )\n    | "Aggregate" >> beam.CombinePerKey(sum)\n)\n```',
    ].join('\n\n'),
    watchOuts: [
      'Partitioning Kafka only by `country` creates extreme hot partitions—compound the partition key (`country#user_bucket`) or let stateless consumers rebalance.',
      'Forgetting **State TTL** in Flink/Beam causes unbounded RocksDB state growth over months until jobs crash on restart.',
    ],
  },
  {
    id: 'bigquery-snowflake-lakehouse',
    title: 'BigQuery, Snowflake & Lakehouse Storage (Parquet / Iceberg / Delta)',
    keywords: [
      ['bigquery', 11],
      ['snowflake', 11],
      ['iceberg', 11],
      ['delta lake', 11],
      ['parquet', 10],
      ['liquid clustering', 11],
      ['z-order', 10],
      ['micro-partition', 10],
      ['clustering', 8],
      ['partitioning', 8],
      ['small files', 9],
      ['compaction', 9],
      ['copy-on-write', 9],
      ['merge-on-read', 9],
      ['deletion vector', 9],
      ['slots', 7],
      ['capacit', 6],
    ],
    questionTrackHints: ['snowflake', 'databricks', 'cloud'],
    questionKeywordHints: ['bigquery', 'snowflake', 'delta', 'iceberg', 'partition', 'cluster'],
    simpleSection: [
      '**Imagine a 10,000-page encyclopedia.** Reading every page to find one date costs a fortune. **Columnar storage (Parquet/Capacitor)** separates each topic into its own slim binder (so `SELECT revenue` never even opens the `description` binder). **Partitioning** organizes binders by **Year/Date drawer**, while **Clustering / Z-Ordering** sorts cards alphabetically inside each drawer so the engine skips 99% of blocks before reading a byte.',
    ].join('\n\n'),
    deepDiveSection: [
      '### Engine & Open Table Format Internals',
      '- **BigQuery Capacitor & FinOps:** Partition by `DATE(ts)` (max 10,000 partitions; enforce `require_partition_filter = TRUE`) and `CLUSTER BY` up to 4 columns (put **lowest-cardinality / most-filtered** keys first). Use **On-Demand ($/TB scanned)** for spiky exploratory queries and **Capacity Editions Autoscaling Slots** for predictable ETL + Looker BI.',
      '- **Snowflake Micro-Partitions:** Immutable 50–500 MB compressed columnar units with automatic Cloud Services metadata (`min`, `max`, `NDV`, `null_count`). Wrapping a clustered column in `DATE_TRUNC(\'day\', ts) = ...` or `CAST()` **breaks pruning**—always write raw range predicates (`ts >= ... AND ts < ...`).',
      '- **Apache Iceberg vs Delta Lake (Lakehouse ACID):** Both add **optimistic concurrency snapshots** (`metadata.json` + manifest lists in Iceberg; `_delta_log/*.json` + Parquet checkpoints in Delta) over immutable Parquet files. For heavy `MERGE/DELETE/GDPR` workloads, **Merge-on-Read / Deletion Vectors** mark deleted row bitmaps instead of rewriting whole 1 GB Parquet files; run periodic **compaction (`OPTIMIZE`)** to cure small-file metadata overhead.',
      '- **Liquid Clustering (`CLUSTER BY`):** Replaces rigid Hive directory partitions + static Z-Order, using Hilbert curves incrementally during writes/compaction so query keys can evolve without full table rewrites.',
    ].join('\n\n'),
    exampleSection: [
      '```sql\n-- BigQuery Cost-Optimized Partitioning + Clustering DDL\nCREATE TABLE analytics.fact_events (\n  event_id STRING,\n  tenant_id STRING,\n  event_type STRING,\n  event_ts TIMESTAMP,\n  payload_bytes INT64\n)\nPARTITION BY DATE(event_ts)\nCLUSTER BY tenant_id, event_type\nOPTIONS (\n  require_partition_filter = TRUE,\n  partition_expiration_days = 365\n);\n```',
    ].join('\n\n'),
    watchOuts: [
      'Partitioning by `user_id` or `minute` creates tens of thousands of tiny files/partitions ("small-files problem"), making metadata planning slower than the actual scan.',
      'Running `SELECT *` on a 200-column Parquet/BigQuery table defeats columnar projection and bills you for every byte in every column.',
    ],
  },
  {
    id: 'data-modeling',
    title: 'Dimensional Modeling, SCD Type 2 & Bi-Temporal Design',
    keywords: [
      ['scd', 12],
      ['slowly changing', 12],
      ['star schema', 11],
      ['kimball', 11],
      ['dimensional model', 11],
      ['data vault', 10],
      ['one big table', 9],
      ['obt', 9],
      ['surrogate key', 10],
      ['grain', 8],
      ['bi-temporal', 11],
      ['bitemporal', 11],
      ['bridge table', 10],
      ['factless', 10],
      ['late-arriving dimension', 10],
    ],
    questionTrackHints: ['modeling'],
    questionKeywordHints: ['scd', 'star', 'fact', 'dimension', 'grain', 'temporal'],
    simpleSection: [
      '**Imagine a receipt book (`Fact`) linked to a customer address book (`Dimension`).** If a customer upgrades from `Silver` to `Gold` today and you simply overwrite their profile (**SCD Type 1**), last year’s receipts suddenly look like they were placed by a `Gold` customer—corrupting historical revenue reports!',
      "**SCD Type 2** solves this by **never overwriting history**: it closes the old row (`effective_to = '2026-03-14'`, `is_current = FALSE`) and inserts a brand-new row (`effective_from = '2026-03-15'`, `effective_to = '9999-12-31'`, new `surrogate_key`), so historical orders always join to the tier the customer held *at the exact moment they ordered*.",
    ].join('\n\n'),
    deepDiveSection: [
      '### Staff Modeling Decisions',
      '- **Grain First (Kimball Law #1):** Declare the exact physical unit of a fact row (*"one row per order line item"*) before choosing dimensions. Mixing header-grain (`shipping_fee`) and line-grain (`item_price`) in one fact causes double-counting.',
      '- **Surrogate Keys (`SK`) vs Natural Keys (`NK`):** Natural keys (`customer_id`) repeat across versions in SCD Type 2. Mint an immutable integer/hash **Surrogate Key (`customer_sk = HASH(nk, effective_from)`)** so star joins remain 1:1 equijoins instead of expensive `BETWEEN` range joins at BI query time.',
      '- **Point-in-Time vs Bi-Temporal Modeling:** Standard SCD2 tracks **business validity** (`valid_from`, `valid_to`). **Bi-temporal** adds **system audit time** (`recorded_from`, `recorded_to`)—essential in banking/healthcare when an address change from January isn’t discovered until March and regulators ask *"What did our dashboard believe on February 15?"*',
      '- **Star Schema vs One Big Table (OBT):** Cloud columnar engines compress repeated dimension strings well, making **OBT** fast for a single mart; use **Kimball Star Schema** when conformed dimensions (`dim_customer`, `dim_date`) must reconcile identically across 15 enterprise fact tables without update anomalies.',
    ].join('\n\n'),
    exampleSection: [
      '```sql\n-- Point-in-Time Historical Attribution Join (SCD Type 2)\nSELECT o.order_id, o.order_ts, c.tier AS tier_at_purchase, o.net_amount\nFROM fact_orders o\nJOIN dim_customer_scd2 c\n  ON o.customer_id = c.customer_id\n AND o.order_ts >= c.effective_from\n AND o.order_ts <  c.effective_to;\n```',
    ].join('\n\n'),
    watchOuts: [
      'Leaving `effective_to = NULL` forces `COALESCE(effective_to, \'9999-12-31\')` in every BI query—prefer a sentinel high timestamp (`9999-12-31`) with half-open intervals `[effective_from, effective_to)`.',
      'Non-atomic `MERGE` jobs that create overlapping `[from, to)` windows silently duplicate revenue rows.',
    ],
  },
  {
    id: 'rag-vector',
    title: 'GenAI Data Pipelines, Hybrid RAG & Vector Search',
    keywords: [
      ['rag', 12],
      ['vector', 10],
      ['embedding', 10],
      ['bm25', 11],
      ['rrf', 11],
      ['reciprocal rank fusion', 12],
      ['hnsw', 11],
      ['scann', 11],
      ['pgvector', 11],
      ['chunking', 10],
      ['rerank', 9],
      ['hallucination', 8],
      ['grounding', 8],
      ['genai', 10],
    ],
    questionTrackHints: ['genai', 'mlfeatures'],
    questionKeywordHints: ['rag', 'vector', 'embedding', 'chunk', 'hybrid'],
    simpleSection: [
      '**Pure semantic vector search understands vibes ("cloud billing spike"), but terrible at exact IDs ("Error code `ERR_4092`"). Pure keyword search (BM25) nails exact IDs, but misses synonyms.**',
      '**Hybrid RAG** runs **both searches in parallel**, combines the two rankings fairly using **Reciprocal Rank Fusion (RRF)**—which ignores incompatible score scales and simply rewards documents ranked high in *both* lists—and feeds the top grounded chunks to the LLM.',
    ].join('\n\n'),
    deepDiveSection: [
      '### Production RAG Engineering Architecture',
      '- **Structure-Aware Chunking:** Never chop PDFs/Markdown/SQL schemas mid-table with blind 500-token slices. Split on document headers/AST boundaries, keep tables intact, and use **Parent-Child Retrieval** (embed small 256-token child chunks for tight vector precision, return the 1,000-token parent section to the LLM for complete reasoning context).',
      '- **Index Trade-Offs (`HNSW` vs `ScaNN` / `IVF-PQ`):** **HNSW** (Hierarchical Navigable Small World graph) gives ~98% recall at <10ms latency but keeps the graph in RAM (~1.5x–2x vector size). **ScaNN / IVF-PQ** quantizes vectors for billion-scale cost efficiency with lower RAM.',
      '- **Security Pre-Filtering Trap:** Applying ACL permissions (`WHERE tenant_id = X`) **after** top-K ANN retrieval causes empty results or leaks existence. Use **iterative/filtered ANN indexes** (Vertex AI Vector Search namespaces / pgvector partial/HNSW iterative scans) so permissions filter *during* graph traversal.',
      '- **Incremental Hashing:** Hash normalized section text (`SHA-256`) so nightly pipeline updates re-embed **only changed paragraphs** instead of re-paying embedding APIs across millions of unchanged docs.',
    ].join('\n\n'),
    exampleSection: [
      '```sql\n-- Reciprocal Rank Fusion (RRF, k = 60) in SQL / BigQuery / Postgres\nWITH dense_top AS (\n  SELECT doc_id, ROW_NUMBER() OVER (ORDER BY cosine_dist ASC) AS r_dense\n  FROM chunks WHERE tenant_id = @tenant LIMIT 50\n),\nsparse_top AS (\n  SELECT doc_id, ROW_NUMBER() OVER (ORDER BY bm25_score DESC) AS r_bm25\n  FROM chunks WHERE tenant_id = @tenant LIMIT 50\n)\nSELECT COALESCE(d.doc_id, s.doc_id) AS doc_id,\n       COALESCE(1.0 / (60 + d.r_dense), 0) + COALESCE(1.0 / (60 + s.r_bm25), 0) AS rrf_score\nFROM dense_top d\nFULL OUTER JOIN sparse_top s ON d.doc_id = s.doc_id\nORDER BY rrf_score DESC\nLIMIT 5;\n```',
    ].join('\n\n'),
    watchOuts: [
      'Changing embedding models requires **re-indexing the entire corpus** (vectors from two models live in incompatible coordinate spaces)—always version your vector index by `model_id`.',
      'Always evaluate **Retrieval Recall@K** separately from **Answer Faithfulness** so you know whether a bad answer came from missing context or LLM synthesis.',
    ],
  },
  {
    id: 'python-dsa',
    title: 'Python & DSA Patterns for Data Engineering',
    keywords: [
      ['sliding window', 11],
      ['two pointer', 11],
      ['topological sort', 12],
      ['dag', 9],
      ['heap', 9],
      ['priority queue', 10],
      ['monotonic', 10],
      ['merge intervals', 10],
      ['intervals', 8],
      ['generator', 9],
      ['streaming dedup', 9],
      ['rate limit', 9],
      ['python', 6],
      ['dsa', 8],
    ],
    questionTrackHints: ['python', 'dsa', 'leetneet'],
    questionKeywordHints: ['window', 'dag', 'interval', 'heap', 'dedup', 'stream'],
    simpleSection: [
      '**Data Engineering Python interviews rarely ask obscure textbook trivia—they test whether you can process millions of streaming events without running out of memory (`O(N)` time, bounded space).**',
      'Almost every DE Python/DSA question boils down to 5 workhorse patterns: **Hash Map/Set** (O(1) deduplication/grouping), **Sliding Window / Deque** (rolling latency/rate limits), **Min-Heap** (Top-K or K-way log merge), **Intervals** (merging overlapping SLA outages), and **Topological Sort** (Airflow/dbt task dependency order).',
    ].join('\n\n'),
    deepDiveSection: [
      '### Staff Python & Streaming Complexity Rules',
      '- **Generators (`yield`) vs Materialized Lists:** Reading a 20 GB NDJSON log with `readlines()` crashes RAM (`O(N)`); streaming line-by-line with `yield` keeps memory `O(1)` or `O(window)`.',
      '- **Sliding Window + `collections.deque`:** For rolling rate limiters (`events in last T seconds`) or sliding max, push timestamps on the right and `popleft()` expired timestamps outside `[t - T, t]`—giving **amortized $O(1)$ per event** instead of re-scanning the window ($O(N^2)$).',
      '- **Topological Sort (Kahn’s BFS):** Track `in_degree` for every dbt model/task node. Enqueue nodes with `in_degree == 0`, pop, decrement downstream neighbors, and check `len(order) == total_nodes` to detect circular DAG cycles in $O(V + E)$.',
    ].join('\n\n'),
    exampleSection: [
      '```python\nfrom collections import defaultdict, deque\n\ndef detect_burst_users(events: list[tuple[str, int]], window_sec: int, limit: int) -> set[str]:\n    \"\"\"O(N) amortized streaming rate-limit breach detector.\"\"\"\n    history: dict[str, deque[int]] = defaultdict(deque)\n    flagged: set[str] = set()\n    for user_id, ts in sorted(events, key=lambda x: x[1]):\n        q = history[user_id]\n        q.append(ts)\n        while q and q[0] < ts - window_sec:\n            q.popleft()\n        if len(q) > limit:\n            flagged.add(user_id)\n    return flagged\n```',
    ].join('\n\n'),
    watchOuts: [
      'Never use mutable defaults (`def f(seen={}):`) in Python—that dict persists across every test call!',
      'Sorting a stream costs $O(N \\log N)$ time and $O(N)$ memory; clarify with the interviewer whether events arrive pre-ordered by timestamp.',
    ],
  },
  {
    id: 'dataops-dbt',
    title: 'dbt Incremental Models, Contracts & Idempotent Orchestration',
    keywords: [
      ['dbt', 12],
      ['insert_overwrite', 12],
      ['incremental', 10],
      ['airflow', 10],
      ['backfill', 10],
      ['idempoten', 10],
      ['model contract', 10],
      ['snapshot', 9],
      ['dag', 7],
    ],
    questionTrackHints: ['dataops'],
    questionKeywordHints: ['dbt', 'incremental', 'airflow', 'idempotent', 'backfill'],
    simpleSection: [
      '**If a pipeline reruns the same day’s job twice after a crash, idempotency guarantees you get the exact same table—never double-counted rows.**',
      'Instead of rebuilding a multi-terabyte warehouse table from scratch every night, **dbt incremental models** only process recent partitions (plus a small lookback window for late arrivals) and replace or merge just those partitions cleanly.',
    ].join('\n\n'),
    deepDiveSection: [
      '### Production dbt & Airflow Design',
      '- **`insert_overwrite` vs `merge`:** On BigQuery/Spark, `insert_overwrite` drops and replaces whole date partitions atomically in $O(\\text{days changed})$—zero duplicate risk and deterministic backfills. Use `merge` with `incremental_predicates` (capping target scan range) only when row-level updates scatter randomly across historical dates.',
      '- **Airflow Logical Date (`data_interval_start`) Trap:** Always parameterize queries by `{{ ds }}` / `data_interval_start..end`, **never** `CURRENT_DATE()` or `NOW()`. Using `NOW()` breaks historical backfills!',
      '- **Shift-Left Data Contracts:** Enforce `contract: {enforced: true}` + `not_null`/`unique` schema tests in CI and fail gracefully with circuit-breakers (quarantine bad partitions rather than publishing corrupted revenue to Looker).',
    ].join('\n\n'),
    exampleSection: [
      '```sql\n{{ config(\n  materialized="incremental",\n  incremental_strategy="insert_overwrite",\n  partition_by={"field": "event_date", "data_type": "date", "granularity": "day"}\n) }}\nSELECT event_id, user_id, DATE(event_ts) AS event_date, revenue\nFROM {{ ref("stg_checkout_events") }}\n{% if is_incremental() %}\n  -- 3-day lookback safely captures late mobile/payment retries idempotently\n  WHERE DATE(event_ts) >= DATE_SUB(CURRENT_DATE(), INTERVAL 3 DAY)\n{% endif %}\n```',
    ].join('\n\n'),
    watchOuts: [
      'Running dbt `merge` on BigQuery without `incremental_predicates` triggers a full-table scan of the entire multi-year target table on every hourly run.',
    ],
  },
  {
    id: 'gcp-storage-db',
    title: 'GCP Data Architecture: Bigtable vs Spanner vs BigQuery vs Pub/Sub',
    keywords: [
      ['bigtable', 12],
      ['spanner', 12],
      ['dataflow', 8],
      ['dataproc', 10],
      ['cloud sql', 10],
      ['memorystore', 9],
      ['gcs', 8],
      ['gcp', 7],
    ],
    questionTrackHints: ['cloud', 'sysdesign', 'geospatial'],
    questionKeywordHints: ['bigtable', 'spanner', 'bigquery', 'dataproc', 'cloud'],
    simpleSection: [
      '**Choosing the wrong database on Google Cloud is like using a freight train to deliver one pizza—or a bicycle to haul 100 tons of steel.**',
      '- **BigQuery:** Petabyte analytical warehouse (scan billions of rows in seconds for BI/ML, not 10,000 tiny single-row updates/sec).\n- **Cloud Bigtable:** Wide-column NoSQL built for **high-throughput, <10 ms key-range lookups** (IoT telemetry, ad click counters, Feast online features).\n- **Cloud Spanner:** Global **ACID relational SQL** when you need strong transactions across continents.\n- **Cloud SQL:** Regional OLTP Postgres/MySQL for standard app backends.',
    ].join('\n\n'),
    deepDiveSection: [
      '### Staff Architecture Selection & Anti-Patterns',
      '- **Bigtable Row-Key Design Rule:** Never lead a Bigtable row key with a **monotonic timestamp** or sequential ID—all writes hit a single tablet server ("hotspotting"). Always reverse domains, hash-prefix (`shard#entity#rev_ts`), or pair with S2 Hilbert prefixes for spatial locality.',
      '- **Dataflow vs Dataproc:** Choose **Dataflow (serverless Apache Beam)** for unified streaming/batch with autoscaling and zero cluster ops; choose **Dataproc** when migrating existing heavy PySpark/Hadoop codebases quickly or needing custom Spark/Delta Lake tuning.',
    ].join('\n\n'),
    exampleSection: [
      '**Canonical Google Cloud Streaming + Serving Stack:**\n`Mobile/IoT -> Pub/Sub -> Dataflow (Event-Time Windows + Enrichment) -> [Hot Path: Bigtable <10ms] + [Cold/BI Path: BigQuery Partitioned+Clustered]`',
    ].join('\n\n'),
    watchOuts: [
      'Never run single-row transactional OLTP mutations in BigQuery—streaming buffer locks and slot overhead make it slow and expensive.',
    ],
  },
];

export function analyzeCodeOrQuerySnippet(
  codeRaw: string,
  executionErrorOrResult?: string,
  trackId?: string
): string[] {
  const code = (codeRaw || '').trim();
  const err = (executionErrorOrResult || '').trim();
  const findings: string[] = [];

  if (err) {
    findings.push(`**Observed Run/Error Output:** \`${err.slice(0, 260)}\``);
  }
  if (!code) {
    return findings;
  }

  const lc = code.toLowerCase();
  const looksSql =
    trackId === 'sql' ||
    trackId === 'leetcode-sql' ||
    trackId === 'neetcode-sql' ||
    /\bselect\b[\s\S]*\bfrom\b/i.test(code);

  if (looksSql) {
    if (/\bqualify\b/i.test(lc)) {
      findings.push(
        '**Dialect / Engine Check (`QUALIFY`):** Standard ANSI SQL and SQLite WASM do not support `QUALIFY` directly—wrap the window query inside a `WITH cte AS (...)` and filter `WHERE rn = 1` in the outer `SELECT`.'
      );
    }
    if (/(!=|<>|=)\s*null\b/i.test(lc)) {
      findings.push(
        '**SQL `NULL` Trap:** Comparing with `= NULL` or `!= NULL` evaluates to `UNKNOWN` (dropped by `WHERE`). Replace with `IS NULL` or `IS NOT NULL`.'
      );
    }
    if (
      /\blast_value\s*\(/i.test(lc) &&
      !/unbounded\s+following/i.test(lc)
    ) {
      findings.push(
        '**`LAST_VALUE` Frame Trap:** Because an `ORDER BY` window defaults to `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`, `LAST_VALUE` stops at the current row! Add `ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING`.'
      );
    }
    if (
      (/\bsum\s*\(|\bcount\s*\(|\bavg\s*\(/i.test(lc)) &&
      !/\bgroup\s+by\b/i.test(lc) &&
      !/\bover\s*\(/i.test(lc)
    ) {
      findings.push(
        '**Missing `GROUP BY` or `OVER (...)`:** You used an aggregate function (`SUM`/`COUNT`/`AVG`). Either group all non-aggregated columns in `GROUP BY` or add an `OVER (...)` window clause.'
      );
    }
    if (/\/\s*[a-z_][a-z0-9_.]*/i.test(lc) && !/\bnullif\s*\(/i.test(lc)) {
      findings.push(
        '**Division Safety & Integer Truncation:** Wrap denominators in `NULLIF(denom, 0)` to prevent zero-division errors, and multiply numerators by `100.0` (or `CAST(... AS REAL)`) so SQLite/Postgres does not truncate integer division to `0`.'
      );
    }
    if (/\bselect\s+\*/i.test(lc)) {
      findings.push(
        '**Columnar Scan Warning:** `SELECT *` breaks columnar projection in BigQuery/Parquet/Snowflake—explicitly project only required columns.'
      );
    }
  } else {
    if (/\bdef\s+\w+\([^)]*=\s*(\[\]|\{\})/m.test(code)) {
      findings.push(
        '**Python Mutable Default Argument:** Using `=[]` or `={}` in `def ...` shares the same object across invocations—default to `None` and initialize inside the function.'
      );
    }
    if (/\bpass\b|NotImplementedError/.test(code)) {
      findings.push(
        '**Stub Detected:** Replace the starter `pass` placeholder with your core loop or hash-map/window transformation and return the expected structure.'
      );
    }
    if (/\.collect\(\)|\.toPandas\(\)/.test(code)) {
      findings.push(
        '**Driver OOM Risk:** `.collect()` / `.toPandas()` pulls all partitions to the Driver JVM—filter/aggregate first or write directly to partitioned object storage.'
      );
    }
  }

  if (findings.length === 0 && code.length > 0) {
    findings.push(
      'Check boundary cases carefully: (1) empty or single-row inputs, (2) duplicate keys or timestamp tie-breakers in sorting/ranking, and (3) nullable columns handled via `COALESCE` / `.get(..., 0)`.'
    );
  }

  return findings;
}

function findBestTopicBlueprint(prompt: string): TopicBlueprint | null {
  const lower = prompt.toLowerCase();
  let best: TopicBlueprint | null = null;
  let bestScore = 0;

  for (const topic of TOPIC_BLUEPRINTS) {
    let score = 0;
    for (const [kw, weight] of topic.keywords) {
      if (lower.includes(kw)) {
        score += weight;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      best = topic;
    }
  }

  return bestScore >= 6 ? best : null;
}

function findRelatedQuestion(
  prompt: string,
  trackHints: string[] = [],
  keywordHints: string[] = []
): Question | undefined {
  const tokens = prompt
    .toLowerCase()
    .replace(/[^a-z0-9_+#]+/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3);
  const allKeywords = Array.from(new Set([...keywordHints, ...tokens]));

  let bestQ: Question | undefined;
  let bestScore = 0;

  for (const q of ALL_QUESTIONS) {
    let score = 0;
    if (trackHints.includes(q.trackId)) score += 3;
    const hay = `${q.title} ${q.concept} ${q.tags.join(' ')} ${q.prompt.slice(0, 180)}`.toLowerCase();
    for (const kw of allKeywords) {
      if (hay.includes(kw)) {
        score += kw.length >= 5 ? 4 : 2;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestQ = q;
    }
  }

  return bestScore >= 6 ? bestQ : undefined;
}

function buildTopicBlueprintReply(
  topic: TopicBlueprint,
  intent: PromptIntentFlags,
  activeQuestionCtx?: QuestionMentorContext
): string {
  const sections: string[] = [`### ${topic.title}`];

  // Put Plain-English explanation first by default or whenever asked "simply first"
  sections.push(`#### 1. Simple Plain-English Intuition\n${topic.simpleSection}`);

  if (intent.wantsComparison && topic.comparisonSection) {
    sections.push(`#### Side-by-Side Comparison\n${topic.comparisonSection}`);
  }

  if (intent.wantsDeepDive || !intent.wantsSimple || intent.wantsComparison || intent.wantsComplexity) {
    sections.push(`#### 2. Staff-Level Deep Dive\n${topic.deepDiveSection}`);
    if (!intent.wantsComparison && topic.comparisonSection) {
      sections.push(`#### Architecture Comparison\n${topic.comparisonSection}`);
    }
  }

  sections.push(`#### 3. Concrete Interview Example\n${topic.exampleSection}`);

  if (topic.watchOuts.length > 0) {
    sections.push(
      `#### Watch-Outs & Edge Cases\n${topic.watchOuts.map((w) => `- ${w}`).join('\n')}`
    );
  }

  if (activeQuestionCtx) {
    sections.push(
      `#### Connection to Active Problem (${activeQuestionCtx.title})\n- **Focus:** ${activeQuestionCtx.concept}\n${
        activeQuestionCtx.optimalComplexity
          ? `- **Target Complexity / Cost:** ${activeQuestionCtx.optimalComplexity}\n`
          : ''
      }${
        activeQuestionCtx.followUpQuestion
          ? `- **Likely Interview Follow-Up:** ${activeQuestionCtx.followUpQuestion}`
          : ''
      }`.trim()
    );
  }

  return sections.join('\n\n');
}

function synthesizeFromCorpora(
  prompt: string,
  intent: PromptIntentFlags,
  activeQuestionCtx?: QuestionMentorContext
): OfflineTechnicalResult | null {
  const tokens = prompt
    .toLowerCase()
    .replace(/[^a-z0-9_+#]+/g, ' ')
    .split(/\s+/)
    .filter(
      (t) =>
        t.length >= 3 &&
        ![
          'the',
          'and',
          'for',
          'with',
          'then',
          'give',
          'explain',
          'first',
          'simply',
          'level',
          'staff',
          'deep',
          'dive',
          'quick',
          'interview',
          'example',
          'how',
          'what',
          'why',
          'does',
          'can',
          'you',
          'please',
        ].includes(t)
    );

  // 1. Score CONCEPT_GUIDES
  let bestGuide: (typeof CONCEPT_GUIDES)[string] | null = null;
  let bestGuideScore = 0;
  for (const guide of Object.values(CONCEPT_GUIDES)) {
    const hay = `${guide.name} ${guide.category} ${guide.summary} ${guide.mentalModel} ${guide.internals.join(' ')}`.toLowerCase();
    let score = 0;
    for (const tok of tokens) {
      if (guide.name.toLowerCase().includes(tok)) score += 6;
      else if (hay.includes(tok)) score += 2;
    }
    if (score > bestGuideScore) {
      bestGuideScore = score;
      bestGuide = guide;
    }
  }

  // 2. Score DSA_PATTERN_GUIDES
  let bestDsa: (typeof DSA_PATTERN_GUIDES)[keyof typeof DSA_PATTERN_GUIDES] | null = null;
  let bestDsaScore = 0;
  for (const pat of Object.values(DSA_PATTERN_GUIDES)) {
    const hay = `${pat.name} ${pat.category} ${pat.mentalModel} ${pat.dataEngTieIn} ${pat.recognitionSignals.join(' ')}`.toLowerCase();
    let score = 0;
    for (const tok of tokens) {
      if (pat.name.toLowerCase().includes(tok)) score += 6;
      else if (hay.includes(tok)) score += 2;
    }
    if (score > bestDsaScore) {
      bestDsaScore = score;
      bestDsa = pat;
    }
  }

  // 3. Score Glossary entries
  const allGlossary = [...STUDY_GUIDE_GLOSSARY, ...EXTRA_STUDY_GUIDE_GLOSSARY];
  let bestGlossary: (typeof allGlossary)[number] | null = null;
  let bestGlossaryScore = 0;
  for (const entry of allGlossary) {
    const hay = `${entry.term} ${entry.keywords.join(' ')} ${entry.plainMeaning} ${entry.fromScratch || ''}`.toLowerCase();
    let score = 0;
    for (const tok of tokens) {
      if (entry.term.toLowerCase().includes(tok) || entry.keywords.some((k) => k.includes(tok))) {
        score += 6;
      } else if (hay.includes(tok)) {
        score += 2;
      }
    }
    if (score > bestGlossaryScore) {
      bestGlossaryScore = score;
      bestGlossary = entry;
    }
  }

  const relatedQ = findRelatedQuestion(prompt, [], tokens);

  if (bestGuide && bestGuideScore >= 6 && bestGuideScore >= bestDsaScore) {
    const sections = [
      `### ${bestGuide.name}`,
      `#### 1. Plain-English Intuition\n${bestGuide.mentalModel}\n\n${bestGuide.summary}`,
      `#### 2. Staff-Level Internals & Trade-Offs\n${bestGuide.internals
        .map((i) => `- ${i}`)
        .join('\n')}\n\n${bestGuide.tradeOffs
        .map((t) => `- **${t.optionA} vs ${t.optionB}:** ${t.whenToChoose}`)
        .join('\n')}`,
      `#### 3. Code / Architecture Example\n\`\`\`sql\n${bestGuide.codeExample}\n\`\`\`\n\n\`Flow: ${bestGuide.asciiDiagram}\``,
      `#### Common Pitfalls\n${bestGuide.pitfalls.map((p) => `- ${p}`).join('\n')}`,
    ];
    return {
      reply: sections.join('\n\n'),
      matchedTopicTitle: bestGuide.name,
      relatedQuestion: relatedQ,
    };
  }

  if (bestDsa && bestDsaScore >= 6) {
    const sections = [
      `### ${bestDsa.name} (${bestDsa.category})`,
      `#### 1. Mental Model (Simple First)\n${bestDsa.mentalModel}`,
      `#### 2. Recognition & Complexity\n- **Signals:** ${bestDsa.recognitionSignals.join(' · ')}\n- **Complexity:** Time \`${bestDsa.complexityTemplate.time}\`, Space \`${bestDsa.complexityTemplate.space}\` — ${bestDsa.complexityTemplate.note}\n- **Data Engineering Tie-In:** ${bestDsa.dataEngTieIn}`,
      `#### 3. Clean Python Pattern\n\`\`\`python\n${bestDsa.codeTemplate}\n\`\`\``,
      `#### Watch-Outs\n${bestDsa.pitfalls.map((p) => `- ${p}`).join('\n')}`,
    ];
    return {
      reply: sections.join('\n\n'),
      matchedTopicTitle: bestDsa.name,
      relatedQuestion: relatedQ,
    };
  }

  if (bestGlossary && bestGlossaryScore >= 6) {
    const sections = [
      `### ${bestGlossary.term}`,
      `#### 1. Plain-English Meaning\n${bestGlossary.fromScratch ? `${bestGlossary.fromScratch}\n\n` : ''}${bestGlossary.plainMeaning}`,
      `#### 2. How It Works & Trade-Offs\n- **How to Apply:** ${bestGlossary.howToUse}${
        bestGlossary.whyUsed ? `\n- **Why Engineers Use It:** ${bestGlossary.whyUsed}` : ''
      }${bestGlossary.tradeOff ? `\n- **Staff Trade-Off:** ${bestGlossary.tradeOff}` : ''}`,
    ];
    if (relatedQ) {
      sections.push(
        `#### 3. Related Interview Example (**${relatedQ.title}**)\n${relatedQ.prompt.slice(0, 220)}${
          relatedQ.prompt.length > 220 ? '…' : ''
        }${relatedQ.solutionCode ? `\n\`\`\`\n${relatedQ.solutionCode.slice(0, 420)}\n\`\`\`` : ''}`
      );
    }
    return {
      reply: sections.join('\n\n'),
      matchedTopicTitle: bestGlossary.term,
      relatedQuestion: relatedQ,
    };
  }

  if (relatedQ) {
    const topApproach = relatedQ.approaches?.[0];
    const followUp = relatedQ.followUps?.[0];
    const sections = [
      `### Interview Breakdown: **${relatedQ.title}** (${relatedQ.concept})`,
      `**Problem Scenario:** ${relatedQ.prompt}`,
    ];
    if (topApproach) {
      sections.push(
        `**Core Approach (${topApproach.tier}):** ${topApproach.intuition}\n${topApproach.walkthrough
          .slice(0, 3)
          .map((w) => `- ${w}`)
          .join('\n')}\n- **Complexity / Scale:** ${topApproach.complexity}`
      );
    }
    if (relatedQ.solutionCode && intent.wantsExample) {
      sections.push(`\`\`\`\n${relatedQ.solutionCode.slice(0, 520)}\n\`\`\``);
    }
    if (followUp) {
      sections.push(`**Staff Follow-Up Probe:** ${followUp.question}\n- **Key Answer:** ${followUp.staffAnswer}`);
    }
    if (activeQuestionCtx && activeQuestionCtx.questionId !== relatedQ.id) {
      sections.push(`*Active Question Context: ${activeQuestionCtx.title}*`);
    }
    return {
      reply: sections.join('\n\n'),
      matchedTopicTitle: relatedQ.title,
      relatedQuestion: relatedQ,
    };
  }

  return null;
}

export function generateOfflineTechnicalResponse(
  userMessage: string,
  activeQuestionCtx?: QuestionMentorContext
): OfflineTechnicalResult | null {
  const clean = userMessage.trim();
  if (!clean) return null;

  const intent = detectPromptIntent(clean);

  // 1. Check if the user pasted code/SQL or explicitly asked to debug code
  const codeBlockMatch = clean.match(/```(?:[a-zA-Z0-9_-]+\n)?([\s\S]*?)```/);
  const inlineCodeLooksRunnable =
    /\bselect\b[\s\S]*\bfrom\b|\bdef\s+\w+\s*\(/i.test(clean);
  if (intent.wantsDebug && (codeBlockMatch || inlineCodeLooksRunnable || activeQuestionCtx?.userCodeOrQuery)) {
    const snippetToAnalyze =
      codeBlockMatch?.[1] ||
      (inlineCodeLooksRunnable ? clean : activeQuestionCtx?.userCodeOrQuery || '');
    const diagnostics = analyzeCodeOrQuerySnippet(
      snippetToAnalyze,
      activeQuestionCtx?.executionErrorOrResult,
      activeQuestionCtx?.trackId
    );
    if (diagnostics.length > 0) {
      const header = activeQuestionCtx
        ? `### Code & Query Diagnosis — **${activeQuestionCtx.title}**`
        : '### Code & SQL Debugging Check';
      const bodyParts = [header, diagnostics.map((d) => `- ${d}`).join('\n')];
      if (activeQuestionCtx?.sampleRowsSummary) {
        bodyParts.push(`**Verify Against Sample Input:**\n${activeQuestionCtx.sampleRowsSummary}`);
      }
      return {
        reply: bodyParts.join('\n\n'),
        matchedTopicTitle: activeQuestionCtx?.title || 'Code & Query Debug',
      };
    }
  }

  // 2. Match dedicated Staff-level DE topic blueprints (S2/H3, Spark Skew, SQL Windows, Watermarks, etc.)
  const blueprint = findBestTopicBlueprint(clean);
  if (blueprint) {
    const relatedQuestion = findRelatedQuestion(
      clean,
      blueprint.questionTrackHints,
      blueprint.questionKeywordHints
    );
    return {
      reply: buildTopicBlueprintReply(blueprint, intent, activeQuestionCtx),
      matchedTopicTitle: blueprint.title,
      relatedQuestion,
    };
  }

  // 3. Dynamic lookup across Concept Guides, 18 DSA Patterns, Study Glossary, and 600+ Questions
  const corporaResult = synthesizeFromCorpora(clean, intent, activeQuestionCtx);
  if (corporaResult) {
    return corporaResult;
  }

  // 4. Active-question fallback if invoked inside Per-Question AI Mentor
  if (activeQuestionCtx) {
    const parts: string[] = [`### Mentor Answer — **${activeQuestionCtx.title}**`];
    if (intent.wantsComplexity && activeQuestionCtx.optimalComplexity) {
      parts.push(`**Complexity & Scale Profile:** ${activeQuestionCtx.optimalComplexity}`);
    }
    if (activeQuestionCtx.learnTerms && activeQuestionCtx.learnTerms.length > 0) {
      const t = activeQuestionCtx.learnTerms[0];
      parts.push(
        `**Core Concept (${t.term}):** ${t.analogy ? `${t.analogy} ` : ''}${t.what}`
      );
    }
    if (activeQuestionCtx.stepByStepSummary && activeQuestionCtx.stepByStepSummary.length > 0) {
      parts.push(
        `**Recommended Strategy Steps:**\n${activeQuestionCtx.stepByStepSummary
          .slice(0, 4)
          .map((s, idx) => `${idx + 1}. ${s}`)
          .join('\n')}`
      );
    }
    if (activeQuestionCtx.followUpQuestion) {
      parts.push(`**Interview Follow-Up:** ${activeQuestionCtx.followUpQuestion}`);
    }
    return {
      reply: parts.join('\n\n'),
      matchedTopicTitle: activeQuestionCtx.title,
    };
  }

  // 5. General technical guidance fallback when topic isn't in static blueprints (still answers prompt directly—never workspace briefing!)
  return {
    reply: [
      `### Direct Technical Breakdown`,
      `To answer **"${clean.slice(0, 140)}${clean.length > 140 ? '…' : ''}"** cleanly in a Tier-1 Data Engineering interview, structure your explanation in three crisp layers:`,
      `- **1. Plain-English Purpose:** State what problem it solves (latency, cost/bytes scanned, fault tolerance, or data correctness) and give a quick real-world analogy before diving into APIs.`,
      `- **2. Distributed Mechanics & Trade-Offs:** Explain how data is partitioned, shuffled, or indexed across nodes, and state one explicit alternative you rejected (plus *why* at 100x scale).`,
      `- **3. Edge Cases & Verification:** Call out how you handle \`NULL\`s, duplicate/late records, hot-key skew, and idempotent retries.`,
      `*Tip: Mention a specific technology (e.g., S2 & H3, BigQuery, Spark skew, SCD Type 2, Kafka watermarks, Hybrid RAG, or paste SQL/Python code) for concrete code and deep internals.*`,
    ].join('\n\n'),
    matchedTopicTitle: clean.slice(0, 48),
  };
}
