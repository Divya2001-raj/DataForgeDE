export type QaPriority = 'Must-Know' | 'Deep Dive';

export type QaCategoryId =
  | 'sql-opt'
  | 'python-dsa'
  | 'spark-pyspark'
  | 'modeling-dwh'
  | 'dbt-transform'
  | 'lakehouse'
  | 'streaming-cdc'
  | 'airflow-orch'
  | 'dq-governance'
  | 'sysdesign-finops'
  | 'cloud-platforms'
  | 'k8s-platform'
  | 'bigdata-foundations';

export interface QaCategoryMeta {
  id: QaCategoryId;
  label: string;
  shortLabel: string;
}

export interface QaItem {
  id: string;
  category: QaCategoryId;
  priority: QaPriority;
  question: string;
  spokenAnswer: string;
  followUpProbe: string;
  followUpAnswer: string;
  codeSnippet?: string;
  codeLang?: string;
  tags: string[];
  isCustom?: boolean;
}

export interface QaProgressState {
  reviewedIds: string[];
  bookmarkedIds: string[];
  updatedAt: string;
}

export const QA_PROGRESS_STORAGE_KEY = 'dataforge_de_qa_progress_v1';
export const QA_BANK_STORAGE_KEY = 'dataforge_de_qa_bank_v1';

export const QA_CATEGORIES: QaCategoryMeta[] = [
  { id: 'sql-opt', label: 'SQL & Query Optimization', shortLabel: 'SQL & Opt' },
  { id: 'python-dsa', label: 'Python & Data Structures', shortLabel: 'Python & DSA' },
  { id: 'spark-pyspark', label: 'Apache Spark & PySpark', shortLabel: 'Spark & PySpark' },
  { id: 'modeling-dwh', label: 'Data Modeling & DWH', shortLabel: 'Data Modeling' },
  { id: 'dbt-transform', label: 'dbt & Transformation', shortLabel: 'dbt' },
  { id: 'lakehouse', label: 'Lakehouse (Iceberg / Delta / Hudi)', shortLabel: 'Lakehouse' },
  { id: 'streaming-cdc', label: 'Streaming & CDC (Kafka / Flink / Avro)', shortLabel: 'Streaming & CDC' },
  { id: 'airflow-orch', label: 'Airflow & Orchestration', shortLabel: 'Airflow & Orch' },
  { id: 'dq-governance', label: 'Data Quality, Observability & Governance', shortLabel: 'DQ & Governance' },
  { id: 'sysdesign-finops', label: 'Data System Design & Cost (FinOps)', shortLabel: 'Sys Design & FinOps' },
  { id: 'cloud-platforms', label: 'Cloud (GCP / BigQuery / AWS / Redshift / Azure)', shortLabel: 'Cloud Platforms' },
  { id: 'k8s-platform', label: 'Kubernetes & Platform Basics', shortLabel: 'Kubernetes' },
  { id: 'bigdata-foundations', label: 'Big Data Foundations (Hadoop / Hive / NoSQL — architecture only)', shortLabel: 'Big Data Arch' },
];

export const SEED_QA_ITEMS: QaItem[] = [
  // 1. SQL & Query Optimization
  {
    id: 'qa-sql-001',
    category: 'sql-opt',
    priority: 'Must-Know',
    question: 'Why does NOT IN silently return zero rows when a subquery contains a single NULL?',
    spokenAnswer:
      'In SQL three-valued logic, comparisons against NULL return UNKNOWN rather than TRUE or FALSE. When I write x NOT IN (1, 2, NULL), the engine expands it to x != 1 AND x != 2 AND x != NULL. Because the final term evaluates to UNKNOWN, the entire AND predicate becomes UNKNOWN and WHERE drops every single row silently. In production, I always use NOT EXISTS or a LEFT JOIN checking right.key IS NULL so orphaned NULL records can never wipe out clean rows.',
    followUpProbe: 'Is NOT EXISTS faster or slower than LEFT JOIN ... IS NULL in modern warehouses?',
    followUpAnswer:
      'Modern optimizers (Snowflake, BigQuery, Postgres, Spark Catalyst) usually compile both into the exact same left anti-join operator, so performance is identical. I prefer NOT EXISTS because it expresses intent directly and cannot accidentally fan out if the subquery has duplicate keys.',
    codeSnippet: `SELECT a.account_id
FROM accounts a
WHERE NOT EXISTS (
  SELECT 1 FROM flagged_accounts f
  WHERE f.account_id = a.account_id
);`,
    codeLang: 'sql',
    tags: ['NULL', 'Anti-Join', '3VL'],
  },
  {
    id: 'qa-sql-002',
    category: 'sql-opt',
    priority: 'Must-Know',
    question: 'What is the difference between ROWS BETWEEN and RANGE BETWEEN in SQL window frames?',
    spokenAnswer:
      'ROWS counts exact physical rows before or after the current row, whereas RANGE bounds rows logically by the value of the ORDER BY column. That distinction causes real production bugs on sparse dates: if a store was closed for two days, ROWS BETWEEN 6 PRECEDING AND CURRENT ROW actually reaches back 8 calendar days instead of 7. For true calendar rolling windows, I either join a contiguous date spine first or use RANGE INTERVAL 6 DAY PRECEDING so ties and missing dates are handled accurately.',
    followUpProbe: 'What is the default frame when you specify ORDER BY inside OVER()?',
    followUpAnswer:
      'ANSI SQL defaults to RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW. That groups tied timestamps together in running totals, which is why I explicitly write ROWS when I need strict row-by-row accumulation with a unique tie-breaker.',
    codeSnippet: `AVG(revenue) OVER (
  PARTITION BY store_id
  ORDER BY sale_date
  ROWS BETWEEN 6 PRECEDING AND CURRENT ROW
)`,
    codeLang: 'sql',
    tags: ['Window Functions', 'Rolling Average'],
  },
  {
    id: 'qa-sql-003',
    category: 'sql-opt',
    priority: 'Deep Dive',
    question: 'Name three SQL patterns that silently break partition pruning and predicate pushdown.',
    spokenAnswer:
      'The three biggest killers I look for in query reviews are: wrapping the partition column in a function like WHERE DATE(event_ts) = 2026-12-19, implicit type mismatches like comparing a STRING ID column to an integer literal, and filtering via an opaque UDF instead of built-in SQL expressions. Any of those forces row-by-row evaluation and disables min/max metadata pruning. Rewriting DATE(event_ts) = X as a half-open range event_ts >= X AND event_ts < X+1 typically cuts bytes scanned by over 95%.',
    followUpProbe: 'How do you prove pushdown actually happened before promoting a query?',
    followUpAnswer:
      'I inspect PushedFilters inside EXPLAIN FORMATTED for Spark, check dry-run bytes processed in BigQuery, or review partition pruning stats inside the Snowflake Query Profile.',
    codeSnippet: `-- Good (sargable, prunes partitions)
WHERE event_ts >= TIMESTAMP '2026-12-19 00:00:00+00'
  AND event_ts <  TIMESTAMP '2026-12-20 00:00:00+00'`,
    codeLang: 'sql',
    tags: ['Pruning', 'Pushdown', 'Cost'],
  },

  // 2. Python & Data Structures
  {
    id: 'qa-py-001',
    category: 'python-dsa',
    priority: 'Must-Know',
    question: 'Why should ETL scripts use generators instead of returning lists for large files?',
    spokenAnswer:
      'Returning a list loads the entire dataset into RAM before the caller processes row one—so a 40GB JSONL export instantly kills a 4GB container with MemoryError. A Python generator using yield streams one record at a time in O(1) memory, chaining filters and transforms cleanly without intermediate copies. I only materialize a list when I genuinely need random indexing, sorting, or multiple passes over a bounded batch.',
    followUpProbe: 'What is the main gotcha when passing a generator around?',
    followUpAnswer:
      'Generators are single-use iterators. If a downstream step logs len(rows) or iterates twice, the second pass silently reads zero records. Always document iterator consumption or explicitly materialize small batches.',
    codeSnippet: `def iter_valid_orders(path):
    with open(path, "r", encoding="utf-8") as fh:
        for line in fh:
            row = json.loads(line)
            if row.get("order_id"):
                yield row`,
    codeLang: 'python',
    tags: ['Generators', 'Memory'],
  },
  {
    id: 'qa-py-002',
    category: 'python-dsa',
    priority: 'Deep Dive',
    question: 'How do you guarantee atomic file writes in Python ETL jobs so crashes never leave half-written data?',
    spokenAnswer:
      'Writing straight to the target path leaves a truncated, corrupt file if the worker dies or hits disk full mid-stream. Instead, I write to a temporary file inside the exact same directory or mount point, flush and fsync if critical, and then call os.replace(tmp_path, final_path). On POSIX filesystems, rename within the same filesystem is atomic—readers see either the complete old file or the complete new file, never half a line.',
    followUpProbe: 'Does that same trick work on S3 or GCS?',
    followUpAnswer:
      'Object stores do not have true atomic directory rename, so I write to a unique staged prefix, verify checksums/row counts, and update a table manifest or Iceberg/Delta transaction pointer atomically instead.',
    tags: ['Idempotency', 'Atomicity', 'ETL'],
  },
  {
    id: 'qa-py-003',
    category: 'python-dsa',
    priority: 'Must-Know',
    question: 'When do you reach for a HashSet, a Min-Heap, or Kahn’s Topological Sort in data pipelines?',
    spokenAnswer:
      'I use a HashSet or dict for O(1) deduplication and point-in-time lookups—paired with a watermark TTL so memory stays bounded. I use a Min-Heap whenever I need Top-K heavy hitters, K-nearest spatial candidates, or merging K sorted spill files in O(N log K) without sorting everything. And I use Kahn’s Topological Sort (in-degree queue) for validating DAG dependencies and flagging circular references before running dbt or Airflow pipelines.',
    followUpProbe: 'How does Kahn’s algorithm detect a cycle?',
    followUpAnswer:
      'If the number of emitted nodes is strictly smaller than the total number of nodes in the graph when the queue empties, at least one cycle prevented those nodes from reaching in-degree zero.',
    tags: ['DSA', 'Complexity'],
  },

  // 3. Apache Spark & PySpark
  {
    id: 'qa-spark-001',
    category: 'spark-pyspark',
    priority: 'Must-Know',
    question: 'What triggers a shuffle in Apache Spark, and how do you fix data skew in production?',
    spokenAnswer:
      'Any wide transformation—like groupBy, join, distinct, repartition, or window partitionBy across keys—forces a shuffle stage boundary where data moves across the network by key hash. If one key like NULL or a mega-advertiser holds 50% of rows, one executor stalls or OOMs while 199 sit idle. My mitigation order is: first filter invalid NULL or bot keys upstream; second, broadcast the smaller table if under ~100MB; third, enable Adaptive Query Execution (AQE) skewJoin; and for extreme aggregation skew, run two-phase salting with a partial combine before the global reduce.',
    followUpProbe: 'Does AQE skewJoin automatically fix a skewed GROUP BY?',
    followUpAnswer:
      'No—AQE skewJoin specifically splits oversized partitions inside SortMergeJoin and ShuffledHashJoin. Skewed GROUP BYs rely on map-side partial aggregation or explicit two-phase salting.',
    codeSnippet: `spark.conf.set("spark.sql.adaptive.enabled", "true")
spark.conf.set("spark.sql.adaptive.skewJoin.enabled", "true")
spark.conf.set("spark.sql.adaptive.coalescePartitions.enabled", "true")`,
    codeLang: 'python',
    tags: ['Shuffle', 'Skew', 'AQE', 'Salting'],
  },
  {
    id: 'qa-spark-002',
    category: 'spark-pyspark',
    priority: 'Must-Know',
    question: 'Compare DataFrames/Catalyst vs RDDs, and explain cache() vs persist().',
    spokenAnswer:
      'DataFrames give Spark schema awareness so the Catalyst optimizer can reorder joins, push filters to Parquet, prune unused columns, and execute vectorized Tungsten binary code off-heap—easily 5x to 20x faster than raw RDDs, which serialize opaque Python objects row by row. As for caching: cache() is just a shorthand for persist(MEMORY_AND_DISK) on DataFrames. I use persist() when I explicitly want a custom storage level like MEMORY_ONLY_SER or DISK_ONLY, and I always unpersist() promptly because cached blocks share the unified memory pool with shuffle execution.',
    followUpProbe: 'Why can adding .cache() actually slow down a Spark job?',
    followUpAnswer:
      'If you cache a huge intermediate DataFrame that is only read once, you waste CPU serializing it and steal execution RAM from joins and sorts—triggering heavy disk spill during shuffles.',
    tags: ['Catalyst', 'Tungsten', 'Memory'],
  },
  {
    id: 'qa-spark-003',
    category: 'spark-pyspark',
    priority: 'Deep Dive',
    question: 'What is the difference between coalesce and repartition in PySpark?',
    spokenAnswer:
      'coalesce reduces partition count without a full shuffle by merging existing partitions on the same executor—super fast after a heavy filter, but it can leave uneven file sizes or accidentally push lower parallelism upstream before a wide transformation. repartition triggers a full shuffle to evenly redistribute data across the cluster, whether increasing or decreasing partitions. I use coalesce when writing small filtered results and repartition when balancing output Parquet sizes near 128MB.',
    followUpProbe: 'What about repartitionByRange?',
    followUpAnswer:
      'repartitionByRange samples keys and ranges them evenly across partitions, which drastically improves subsequent sorted reads and columnar min/max zone-map pruning.',
    tags: ['Partitions', 'Output Sizing'],
  },

  // 4. Data Modeling & DWH
  {
    id: 'qa-mod-001',
    category: 'modeling-dwh',
    priority: 'Must-Know',
    question: 'Why must you declare grain before designing any fact table, and how does SCD Type 2 work?',
    spokenAnswer:
      'Grain defines exactly what one single row represents—for instance, one row per order_line_id. Without a locked grain, engineers accidentally mix order headers with line items and double-count shipping fees or discounts. For dimensions that change over time like subscription plan tier, SCD Type 2 preserves full history by expiring the old active row (setting valid_to and is_current = false) and inserting a new version row with valid_from equal to the change time—using half-open [valid_from, valid_to) intervals so joins never double-match boundary timestamps.',
    followUpProbe: 'How do you handle a transaction that arrives before its dimension record?',
    followUpAnswer:
      'Create an inferred placeholder member inside the dimension (is_inferred = true) and assign its surrogate key so fact integrity holds without dropping revenue; update real attributes later via SCD1 merge when the dimension catches up.',
    codeSnippet: `-- Half-open SCD2 join prevents boundary double-counting
SELECT f.invoice_id, d.plan_tier
FROM fct_invoices f
JOIN dim_subscription d
  ON f.sub_id = d.sub_id
  AND f.billed_at >= d.valid_from
  AND f.billed_at <  d.valid_to;`,
    codeLang: 'sql',
    tags: ['Grain', 'SCD2', 'Kimball'],
  },
  {
    id: 'qa-mod-002',
    category: 'modeling-dwh',
    priority: 'Must-Know',
    question: 'Compare Star Schema vs Snowflake Schema, and explain how to prevent double counting in joins.',
    spokenAnswer:
      'A Star Schema keeps dimensions denormalized in one flat hop around the central fact table—fewer joins, simpler BI SQL, and faster columnar warehouse scans. A Snowflake Schema normalizes dimensions into sub-tables (like product -> subcategory -> category), saving slight storage but forcing extra joins that hurt read ergonomics. To prevent double counting, I verify primary-key uniqueness on every joined dimension, pre-aggregate sibling 1:N child tables before joining, and test row-count parity pre- and post-join in CI.',
    followUpProbe: 'What is a semi-additive fact?',
    followUpAnswer:
      'A metric like inventory balance or bank account balance that can be summed across stores or accounts at one moment in time, but never summed across dates—over time you must use LAST_VALUE or AVG.',
    tags: ['Star Schema', 'Fan-Out', 'BI'],
  },

  // 5. dbt & Transformation
  {
    id: 'qa-dbt-001',
    category: 'dbt-transform',
    priority: 'Must-Know',
    question: 'How do dbt and Airflow complement each other—when do you use each?',
    spokenAnswer:
      'Airflow is an orchestrator: it schedules workflows, handles retries, extracts data from external APIs/DBs, coordinates Spark or Python tasks, and manages SLAs and alerts. dbt is strictly the T (Transform) layer inside the warehouse: modular version-controlled SQL/Python models, dependency lineage via ref(), data tests, documentation, and incremental materializations. In production, Airflow triggers dbt run and dbt test after upstream ingestion finishes.',
    followUpProbe: 'Can dbt replace Airflow completely?',
    followUpAnswer:
      'No—dbt only runs SQL/Snowpark inside warehouses and cannot ingest external REST APIs, run Kafka consumers, trigger Lambda functions, or handle cross-system sensor dependencies.',
    tags: ['dbt', 'Airflow', 'Architecture'],
  },
  {
    id: 'qa-dbt-002',
    category: 'dbt-transform',
    priority: 'Must-Know',
    question: 'How do dbt incremental models work, and how should you design unique_key safely?',
    spokenAnswer:
      'An incremental model builds only new or updated rows after the initial run rather than rebuilding a multi-TB table from scratch every hour. Setting incremental_strategy = merge with a deterministic unique_key lets dbt upsert changed records safely. I always include a lookback buffer—like 3 days before MAX(updated_at)—and pre-deduplicate with QUALIFY ROW_NUMBER() inside the source CTE so late-arriving rows are caught without triggering duplicate-key MERGE errors.',
    followUpProbe: 'Why is a composite unique_key sometimes slow?',
    followUpAnswer:
      'Multi-column OR predicates in MERGE ON clauses prevent partition pruning. Hashing the natural columns into one deterministic surrogate key (and adding a partition-date predicate via incremental_predicates) dramatically shrinks files rewritten.',
    codeSnippet: `{{ config(
  materialized='incremental',
  unique_key='order_id',
  incremental_strategy='merge',
  on_schema_change='sync_all_columns'
) }}
SELECT * FROM {{ ref('stg_orders') }}
{% if is_incremental() %}
WHERE updated_at >= (SELECT MAX(updated_at) - INTERVAL 3 DAY FROM {{ this }})
{% endif %}`,
    codeLang: 'sql',
    tags: ['Incremental', 'MERGE', 'Lookback'],
  },
  {
    id: 'qa-dbt-003',
    category: 'dbt-transform',
    priority: 'Deep Dive',
    question: 'What is dbt Slim CI (state:modified+), and why does every mature data team use it?',
    spokenAnswer:
      'Rebuilding 1,000 dbt models on every pull request burns warehouse credits and takes 45 minutes. Slim CI compares your PR’s manifest.json against the production manifest saved from the last deploy. Running dbt build --select state:modified+ --defer builds and tests ONLY the models you changed plus their direct downstream dependents, while reading unmodified upstream models straight from production using zero-copy references—cutting CI time and cost by over 90%.',
    followUpProbe: 'What is the main pitfall when configuring --defer?',
    followUpAnswer:
      'If production artifacts aren’t kept fresh after every merge (or if schema permissions block CI from reading prod), --defer falls back to missing tables or stale column types.',
    codeSnippet: `dbt build --select state:modified+ --defer --state ./prod-manifest`,
    codeLang: 'bash',
    tags: ['Slim CI', 'CI/CD', 'FinOps'],
  },

  // 6. Lakehouse (Iceberg / Delta / Hudi)
  {
    id: 'qa-lake-001',
    category: 'lakehouse',
    priority: 'Must-Know',
    question: 'Why choose Apache Iceberg over plain Parquet on S3/GCS?',
    spokenAnswer:
      'Plain Parquet is just immutable files in folders—there are no ACID transactions, no safe concurrent writes, no row-level updates/deletes, and changing partition layout requires rewriting the whole table. Iceberg adds a lightweight metadata tree (catalog -> metadata JSON -> manifest list -> manifest files) on top of Parquet. That unlocks ACID snapshot isolation, Time Travel, hidden partitioning without error-prone query filters, schema evolution without breaking readers, and fast manifest-level pruning without expensive S3 LIST calls.',
    followUpProbe: 'What is Iceberg hidden partitioning?',
    followUpAnswer:
      'Instead of forcing analysts to remember WHERE dt = 2026-12-19, Iceberg stores the partition transform (like day(event_ts)) inside metadata. Analysts filter naturally on event_ts and Iceberg prunes partitions automatically.',
    tags: ['Iceberg', 'Parquet', 'ACID'],
  },
  {
    id: 'qa-lake-002',
    category: 'lakehouse',
    priority: 'Deep Dive',
    question: 'In Apache Iceberg, explain equality deletes vs positional deletes and why compaction matters.',
    spokenAnswer:
      'In Merge-on-Read tables, updates and deletes write tiny delete files instead of rewriting 256MB Parquet files immediately. Positional deletes record the exact (file_path, row_position) to skip—fast to apply on read, but costlier to locate at write time. Equality deletes record only the matching column value (like user_id = 42)—super fast for high-speed streaming CDC writes, but readers must merge delete filters against every subsequent file. Without periodic compaction (rewrite_data_files), accumulating delete files tanks read latency.',
    followUpProbe: 'When do you prefer Copy-on-Write (CoW) over Merge-on-Read (MoR)?',
    followUpAnswer:
      'CoW rewrites affected data files immediately on write—best for read-heavy BI tables with infrequent batch merges. MoR defers merges to compaction—best for near-real-time streaming CDC upserts with tight write latency.',
    tags: ['Iceberg', 'MoR', 'CoW', 'Compaction'],
  },
  {
    id: 'qa-lake-003',
    category: 'lakehouse',
    priority: 'Must-Know',
    question: 'How do you compare Apache Iceberg, Delta Lake, and Apache Hudi?',
    spokenAnswer:
      'All three bring ACID transactions, Time Travel, and schema evolution to object storage, and modern interoperability (UniForm/XTable) narrows the gap. I summarize the sweet spots as: Iceberg leads for multi-engine open interoperability (Trino, Snowflake, BigQuery, Spark, Flink) with rich hidden partitioning and partition evolution. Delta Lake shines deepest inside Databricks with Photon, Liquid Clustering, and Unity Catalog. Hudi originally pioneered fast record-level incremental CDC indexing for streaming upserts on AWS/EMR. Today, Iceberg is usually the safest neutral enterprise default outside pure Databricks shops.',
    followUpProbe: 'What is Delta Liquid Clustering?',
    followUpAnswer:
      'It replaces rigid Hive partitioning and expensive full Z-ORDER rewrites with incremental, dynamic clustering keys (CLUSTER BY) that avoid small-file bloat on high-cardinality columns and can be changed without full table rewrites.',
    tags: ['Iceberg', 'Delta', 'Hudi'],
  },

  // 7. Streaming & CDC
  {
    id: 'qa-cdc-001',
    category: 'streaming-cdc',
    priority: 'Must-Know',
    question: 'How do you build idempotent CDC ingestion that handles out-of-order updates and hard deletes (tombstones)?',
    spokenAnswer:
      'I capture database WAL or binlog changes via Debezium in LSN order and land them append-only in Bronze so raw audit history is preserved. Crucially, I never drop delete records before deduplicating—instead I keep an op_type (I/U/D) and sequence number (cdc_lsn) so a later delete beats an earlier update deterministically. Then a freshness-guarded ACID MERGE updates matching rows only when incoming LSN is strictly newer, handling deletes either via soft-delete flag (audit) or physical DELETE / crypto-shredding (GDPR).',
    followUpProbe: 'Why is Kafka compaction helpful for CDC topics?',
    followUpAnswer:
      'Log compaction keyed by primary key retains the latest value (and tombstone NULL marker for deletes) so new consumers can bootstrap current state without replaying years of redundant updates.',
    tags: ['CDC', 'Debezium', 'Tombstones'],
  },
  {
    id: 'qa-cdc-002',
    category: 'streaming-cdc',
    priority: 'Must-Know',
    question: 'What is the Transactional Outbox Pattern, and what bug does it eliminate?',
    spokenAnswer:
      'When an API service writes an order to Postgres and separately calls Kafka.send(), one of the two can fail—creating a dual-write divergence where a customer gets charged but the analytics event never fires. The Transactional Outbox fixes this by inserting the business row AND an outbox event row inside the exact same local ACID database transaction. An async relay (or Debezium tailing the WAL) then publishes outbox rows to Kafka at-least-once, guaranteeing consistency without distributed two-phase commits.',
    followUpProbe: 'Doesn’t the relay create duplicate Kafka messages if it crashes after publishing?',
    followUpAnswer:
      'Yes—that is why downstream consumers remain idempotent using the unique event_id stored inside the outbox row.',
    tags: ['Outbox', 'Dual Write', 'Kafka'],
  },
  {
    id: 'qa-cdc-003',
    category: 'streaming-cdc',
    priority: 'Must-Know',
    question: 'How do Kafka + Flink/Spark achieve end-to-end reliability with late events and watermarks?',
    spokenAnswer:
      'Reliability combines Kafka replication (acks=all, min.insync.replicas=2) with idempotent producers, manual offset commits tied to checkpoints (Chandy-Lamport barriers in Flink or Delta commit logs in Spark), and explicit event-time watermarks. I size the watermark from p99 ingestion_time minus event_time lag so 99% of late events fold in accurately while keeping RocksDB state bounded, and I route the ultra-late tail to a side output reconciled by nightly batch MERGE.',
    followUpProbe: 'What happens if one idle Kafka partition sends zero events?',
    followUpAnswer:
      'Because global watermark tracks the minimum across partitions, one silent partition stalls window closure everywhere—fix by configuring idle-source timeouts.',
    tags: ['Kafka', 'Watermarks', 'Reliability'],
  },

  // 8. Airflow & Orchestration
  {
    id: 'qa-af-001',
    category: 'airflow-orch',
    priority: 'Must-Know',
    question: 'What are the core rules for writing idempotent, backfill-safe Airflow DAGs?',
    spokenAnswer:
      'First, never use wall-clock datetime.now() or CURRENT_DATE()—always parameterize queries off Airflow’s logical interval (data_interval_start / ds) so retrying at midnight or backfilling 90 days hits the exact intended partition. Second, make writes atomic (replaceWhere / partition overwrite / MERGE). Third, keep heavy compute outside the scheduler—push work to Spark, BigQuery, dbt, or KubernetesPodOperator. Fourth, set retries with exponential backoff, max_active_runs, and SLA miss alerts.',
    followUpProbe: 'How do you backfill 90 days without starving live production runs?',
    followUpAnswer:
      'Run the backfill newest-first inside a dedicated low-priority resource pool with capped concurrency so executive dashboards fix rapidly and OLTP/warehouse pools remain protected.',
    tags: ['Airflow', 'Backfills', 'Idempotency'],
  },
  {
    id: 'qa-af-002',
    category: 'airflow-orch',
    priority: 'Deep Dive',
    question: 'How do you pick between Airflow and Dagster?',
    spokenAnswer:
      'Airflow dominates broad ecosystem integrations and task-based orchestration where teams think in imperative schedules. Dagster models pipelines as software-defined data assets with built-in type checks, clean local unit testing, and strong lineage awareness—often making developer ergonomics and backfill testing much smoother for modern analytics/dbt stacks.',
    followUpProbe: 'Why should DAG files avoid top-level DB queries or API calls?',
    followUpAnswer:
      'The Airflow scheduler parses DAG files every few seconds; top-level I/O hammers databases, slows down the entire scheduler, and causes import timeouts.',
    tags: ['Airflow', 'Dagster', 'Orchestration'],
  },

  // 9. Data Quality, Observability & Governance
  {
    id: 'qa-dq-001',
    category: 'dq-governance',
    priority: 'Must-Know',
    question: 'Distinguish data validation, reconciliation, and data contracts.',
    spokenAnswer:
      'Data validation checks rules on a single dataset—schema types, not_null, uniqueness, accepted values, and fresh ranges (via dbt tests, Soda, or Great Expectations). Reconciliation compares two stages or systems against each other—like proving Stripe settled totals match our Gold revenue mart within $0.01 (source_count = valid + dupes + dlq). Data contracts are enforceable producer-consumer agreements (versioned JSON Schema/Protobuf + SLAs) checked in CI so upstream app teams cannot silently break downstream pipelines by renaming a column.',
    followUpProbe: 'Should every failed DQ check halt the pipeline?',
    followUpAnswer:
      'Tier alerts by severity: hard blockers on primary keys, schema drift, and financial totals halt publishing (Write-Audit-Publish); minor soft-metric drifts fire Slack warnings without blocking executive reads.',
    tags: ['Data Quality', 'Contracts', 'Reconciliation'],
  },
  {
    id: 'qa-dq-002',
    category: 'dq-governance',
    priority: 'Must-Know',
    question: 'How do quarantine/DLQ tables and PII masking with RBAC/ABAC work together in enterprise governance?',
    spokenAnswer:
      'When malformed or contract-violating records arrive, I route them to a quarantine/DLQ table tagged with error_reason, raw_payload, and batch_id—paired with a circuit breaker that pages on-call if the error rate spikes above 1–5%. For PII governance, I centralize tagging inside Unity Catalog or Snowflake Horizon, apply Dynamic Data Masking policies so unauthorized roles automatically see masked emails/SSNs, and enforce Row Access Policies (ABAC) for tenant/region isolation without cloning duplicate masked copies of every table.',
    followUpProbe: 'What is the difference between RBAC and ABAC?',
    followUpAnswer:
      'RBAC grants access based on job roles (e.g., finance_analyst). ABAC evaluates dynamic attributes on both the user and the data row (e.g., user.region == row.region AND tag.pii_level != restricted), scaling far cleaner across hundreds of teams.',
    tags: ['DLQ', 'PII', 'RBAC', 'ABAC'],
  },

  // 10. Data System Design & Cost (FinOps)
  {
    id: 'qa-sd-001',
    category: 'sysdesign-finops',
    priority: 'Must-Know',
    question: 'Explain the small-files problem and your top compute/storage FinOps controls.',
    spokenAnswer:
      'Streaming jobs writing every 30 seconds create thousands of tiny kilobyte-sized Parquet files. Because object stores pay high per-request latency, queries spend 95% of runtime on LIST/GET metadata calls instead of scanning data. I fix it by running async compaction (OPTIMIZE / Iceberg rewrite_data_files) targeting 128MB–512MB files, keeping retention tiered (hot raw 14d, rolled mart 1yr, archive cold storage), enforcing require_partition_filter and short AUTO_SUSPEND (60s), separating BI from heavy ETL compute pools, and auditing full-scan queries regularly.',
    followUpProbe: 'Why doesn’t compaction lower S3 storage bills immediately?',
    followUpAnswer:
      'Delta/Iceberg retain the old uncompacted files until VACUUM / expire_snapshots runs after the Time Travel safety window (typically 7 days).',
    tags: ['Small Files', 'FinOps', 'Compaction'],
  },
  {
    id: 'qa-sd-002',
    category: 'sysdesign-finops',
    priority: 'Must-Know',
    question: 'How do you choose between batch, micro-batch, and true streaming architectures?',
    spokenAnswer:
      'I always start from the real business decision latency—not hype. If a dashboard or model refreshes daily or hourly, batch SQL/dbt/Spark is dramatically cheaper, simpler to backfill, and easier to debug. If the business needs 1–5 minute freshness (operational ops, live dashboards), Spark micro-batch hits the sweet spot. True sub-second streaming (Flink / Dataflow + Kafka) carries real stateful ops and checkpointing cost, so I reserve it strictly for fraud blocking, real-time surge pricing, or live personalization where seconds directly equal revenue.',
    followUpProbe: 'What is the trade-off between Lambda and Kappa architectures?',
    followUpAnswer:
      'Lambda maintains two separate codebases (streaming + batch) that drift apart on edge cases. Kappa unifies processing on one replayable log, cutting maintenance sharply. Most modern teams run a light Hybrid: streaming hot path + nightly Iceberg reconciliation.',
    tags: ['Batch vs Streaming', 'Kappa', 'Trade-Offs'],
  },

  // 11. Cloud Platforms
  {
    id: 'qa-cloud-001',
    category: 'cloud-platforms',
    priority: 'Must-Know',
    question: 'How do BigQuery, Snowflake, and Redshift differ architecturally, and when do you pick each?',
    spokenAnswer:
      'BigQuery is fully serverless with decoupled Dremel compute and Capacitor storage—zero cluster management, awesome for elastic SQL, ML integration, and GCP stacks (Editions slots for predictable heavy load). Snowflake decouples multi-cluster virtual warehouses over micro-partitioned cloud storage across AWS/GCP/Azure—best-in-class concurrency isolation, zero-copy cloning, and Dynamic Tables. Redshift excels inside deeply integrated AWS VPC ecosystems with predictable steady workloads (Serverless or RA3 managed storage separating compute from S3-backed storage).',
    followUpProbe: 'When does BigQuery Editions beat On-Demand?',
    followUpAnswer:
      'On-Demand wins for bursty low-to-medium scan volumes. Once steady scan spend exceeds break-even TB or you need strict workload isolation between BI and heavy ETL, Editions autoscaling slots cut cost and eliminate noisy neighbors.',
    tags: ['BigQuery', 'Snowflake', 'Redshift'],
  },
  {
    id: 'qa-cloud-002',
    category: 'cloud-platforms',
    priority: 'Deep Dive',
    question: 'On AWS/GCP/Azure, what are the key storage-tier and IAM security best practices for data lakes?',
    spokenAnswer:
      'Enforce least-privilege IAM roles per pipeline (never long-lived static keys), encrypt data at rest with KMS/CMEK and in transit via TLS, block public bucket access globally, isolate network egress via VPC endpoints / PrivateLink, and attach lifecycle policies transitioning cold raw Bronze archives from Standard to Infrequent Access / Glacier / Coldline automatically after 30–90 days.',
    followUpProbe: 'Why is per-pipeline IAM role better than a shared team service account?',
    followUpAnswer:
      'It limits blast radius if one job is compromised and gives clean per-job CloudTrail/audit attribution for security incidents and FinOps chargeback.',
    tags: ['IAM', 'Lifecycle', 'Security'],
  },

  // 12. Kubernetes & Platform Basics
  {
    id: 'qa-k8s-001',
    category: 'k8s-platform',
    priority: 'Deep Dive',
    question: 'Why do modern data teams run Airflow, Spark, or dbt jobs on Kubernetes, and what is the biggest pitfall?',
    spokenAnswer:
      'Kubernetes gives isolated container dependencies per job (eliminating Python library clashes across teams), auto-scaling node pools, consistent CI/CD GitOps deployments, and spot-instance cost savings. The biggest pitfall is under-sizing memory requests/limits (triggering silent OOMKilled exit code 137) or losing local SSD shuffle data on preempted spot nodes—so I reserve spot pools for stateless workers/mappers and pair Spark on K8s with remote shuffle (like Celeborn) or on-demand driver pods.',
    followUpProbe: 'What is the difference between a Kubernetes Deployment and a CronJob/Job?',
    followUpAnswer:
      'Deployments keep long-running stateless services (like APIs or Airflow webserver) alive continuously. Jobs and CronJobs run finite batch tasks to completion and terminate cleanly to release cluster compute.',
    tags: ['Kubernetes', 'OOMKilled', 'Spot'],
  },

  // 13. Big Data Foundations (architecture only)
  {
    id: 'qa-bd-001',
    category: 'bigdata-foundations',
    priority: 'Deep Dive',
    question: 'Conceptually, why did modern cloud lakehouses move away from HDFS + MapReduce?',
    spokenAnswer:
      'HDFS tightly coupled compute and storage on the same physical servers—so scaling storage meant buying expensive idle CPUs, and clusters stayed running 24/7 just to hold data. MapReduce wrote every intermediate step out to disk, making iterative queries painfully slow. Decoupling cheap elastic object storage (S3/GCS/ADLS) from ephemeral compute (Spark, Trino, Snowflake, BigQuery) with open table formats (Iceberg/Delta) and in-memory execution unlocked 10x lower cost and elasticity.',
    followUpProbe: 'What ideas from Hive and NoSQL still live on today?',
    followUpAnswer:
      'Hive’s metastore abstraction and Parquet/ORC partitioning inspired Iceberg/Unity Catalog. And NoSQL principles (partition keys, wide-column access patterns, eventual consistency) still power operational stores like Bigtable, DynamoDB, and Cassandra serving low-latency lookups alongside OLAP lakes.',
    tags: ['Decoupled Storage', 'OLAP vs NoSQL', 'Architecture'],
  },
];

export function loadQaProgress(): QaProgressState {
  const fallback: QaProgressState = {
    reviewedIds: [],
    bookmarkedIds: [],
    updatedAt: new Date().toISOString(),
  };
  try {
    const raw = localStorage.getItem(QA_PROGRESS_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<QaProgressState>;
    return {
      reviewedIds: Array.isArray(parsed.reviewedIds) ? parsed.reviewedIds : [],
      bookmarkedIds: Array.isArray(parsed.bookmarkedIds) ? parsed.bookmarkedIds : [],
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : fallback.updatedAt,
    };
  } catch {
    return fallback;
  }
}

export function saveQaProgress(state: QaProgressState): void {
  try {
    localStorage.setItem(QA_PROGRESS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

export function loadCustomQaItems(): QaItem[] {
  try {
    const raw = localStorage.getItem(QA_BANK_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as QaItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomQaItems(items: QaItem[]): void {
  try {
    localStorage.setItem(QA_BANK_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore quota errors
  }
}
