import { DeConceptGuide } from './deConceptGuidesTypes';

export const DE_CONCEPT_GUIDES_DAYS_8_TO_10: DeConceptGuide[] = [
  {
    dayNumber: 8,
    questionId: 'concepts-026',
    title: 'Partitioning, Pruning & Compaction',
    subtitle: 'Solving the small-files problem, sargable predicates, clustering vs partitioning, and Snowflake FinOps & governance.',
    domainTag: 'Observability / IoT',
    estimatedReadMinutes: 40,
    definition: {
      plainEnglish:
        'Partitioning organizes data physically into coarse chunks (usually by date) so queries skip irrelevant data completely (pruning). Compaction merges thousands of tiny streaming files back into optimal 128MB–512MB Parquet/ORC blocks so object-storage listing and metadata overhead do not choke your query engine.',
      analogy:
        'Imagine finding one receipt inside a filing cabinet. Partitioning puts each year in its own drawer so you skip 9 drawers instantly. Compaction binds 10,000 loose Post-it notes inside one drawer into 5 neatly indexed binders so you flip through 5 covers instead of 10,000 scraps.',
      whyItMatters: [
        'Streaming IoT ingestion every 30 seconds generates ~3,000 tiny files per day per partition—destroying query latency via S3/GCS LIST & GET API overhead.',
        'Non-sargable SQL filters like WHERE DATE(event_ts) = 2026-12-26 wrap the partition column in a function, forcing a full-table scan and spiking Snowflake/BigQuery bills.',
        'Right-sizing files (128MB–512MB) dramatically boosts columnar min/max zone-map pruning and SIMD scan speed.',
      ],
      contrasts: [
        { term: 'Partitioning', meaning: 'Coarse physical split (typically daily/hourly date).', guarantee: 'Eliminates entire directories before opening files.', example: 'dt=2026-12-26 (keep partition count < 10,000).' },
        { term: 'Clustering / Z-Order', meaning: 'Co-locates similar key values inside data files.', guarantee: 'Min/max zone maps skip 90%+ of micro-partitions.', example: 'CLUSTER BY (device_region, sensor_type).' },
        { term: 'Compaction (Bin-Packing)', meaning: 'Rewrites many tiny files into target 128–512MB files.', guarantee: 'Restores metadata efficiency after streaming writes.', example: 'OPTIMIZE tbl; / Iceberg rewrite_data_files.' },
      ],
    },
    underTheHood: {
      summary:
        'Every Parquet/Iceberg/Snowflake micro-partition records min/max values, NULL counts, and distinct counts in its footer or manifest. When a query applies a clean range predicate on an un-wrapped column, the planner compares min/max bounds against the filter and skips non-overlapping files completely—never touching object storage bytes.',
      lifecycle: [
        { step: '01', title: 'Sargable Filter Rewrite', detail: 'Rewrite DATE(ts) = X into ts >= X 00:00:00 AND ts < X+1 00:00:00 so zone-map pruning engages.' },
        { step: '02', title: 'Metadata Manifest Pruning', detail: 'Engine reads lightweight Delta/Iceberg/Snowflake manifest stats and discards 95%+ of files before dispatch.' },
        { step: '03', title: 'Async Bin-Pack Compaction', detail: 'Scheduled background OPTIMIZE job coalesces small streaming files into 128MB–512MB target blocks without blocking readers.' },
        { step: '04', title: 'Vacuum & Retention Cleanup', detail: 'After safety TTL (7 days for Time Travel), remove unreferenced stale files to reclaim storage spend.' },
      ],
      semantics: [
        { name: 'Optimal File Size', detail: '128MB to 512MB compressed Parquet (roughly 1GB uncompressed) balances parallel split count against metadata overhead.' },
        { name: 'Over-Partitioning Anti-Pattern', detail: 'Partitioning by high-cardinality device_id creates millions of tiny 2KB files, making queries 50x slower than an unpartitioned table.' },
        { name: 'Snowflake Micro-Partitions', detail: 'Automatic 50–500MB uncompressed immutable blocks; natural ingestion order provides free pruning until updates/skew scatter values.' },
      ],
      tieBreakerRule:
        'Never wrap a partition or cluster column in a function or implicit cast inside WHERE, and run scheduled compaction on every streaming sink.',
    },
    beforeAfter: {
      scenario: 'Query one day of IoT telemetry on a 10TB table partitioned by event_ts.',
      rawInput: {
        caption: '10TB telemetry table across 365 days (~28GB/day)',
        columns: ['metric', 'value'],
        rows: [['Total rows', '80 Billion'], ['Files before compaction', '420,000 tiny 200KB files'], ['Files after compaction', '220 x 128MB files']],
      },
      naiveLabel: 'Non-Sargable Function Wrap (disables pruning!)',
      naiveCode: `SELECT device_id, AVG(temp_c)
FROM iot_telemetry
WHERE DATE(event_ts) = '2026-12-26'
GROUP BY 1;`,
      naiveOutput: {
        caption: 'Disaster: Planner scans entire 10TB table across 420,000 HTTP calls',
        columns: ['bytes_scanned', 'runtime', 'est_bq_cost'],
        rows: [['10,240 GB', '4m 12s', '$64.00']],
      },
      whyBroken:
        'Wrapping event_ts inside DATE() forces row-by-row evaluation, disabling min/max metadata pruning completely.',
      correctLabel: 'Sargable Half-Open Range + Compacted Files',
      correctCode: `SELECT device_id, AVG(temp_c)
FROM iot_telemetry
WHERE event_ts >= TIMESTAMP '2026-12-26 00:00:00+00'
  AND event_ts <  TIMESTAMP '2026-12-27 00:00:00+00'
GROUP BY 1;`,
      correctOutput: {
        caption: 'Pruned Scan: Only 28GB read across 220 clean files',
        columns: ['bytes_scanned', 'runtime', 'est_bq_cost'],
        rows: [['28 GB', '2.4s', '$0.17']],
      },
      whyCorrect:
        'Clean range bounds match footer/manifest metadata directly—cutting scan volume and cost by >99%.',
    },
    playbook: [
      { layer: 'sql', pattern: 'Sargable range predicates + LOCF fill-forward for sparse IoT', language: 'sql', codeExample: `SELECT device_id, ts,
  LAST_VALUE(temp_c IGNORE NULLS) OVER (
    PARTITION BY device_id ORDER BY ts
    ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
  ) AS temp_filled
FROM iot_telemetry
WHERE ts >= '2026-12-26 00:00:00' AND ts < '2026-12-27 00:00:00';`, keyTrap: 'Implicit type casts (string_date = DATE) silently break pruning on almost every warehouse.', whenToPick: 'Cost-critical filtering & IoT sensor gap filling.' },
      { layer: 'python', pattern: 'Bin-pack small Parquet files into ~128MB batches', language: 'python', codeExample: `def bin_pack(files, target_bytes=128 * 1024 * 1024):
    batches, cur, cur_sz = [], [], 0
    for path, sz in sorted(files, key=lambda x: x[1], reverse=True):
        if cur and cur_sz + sz > target_bytes:
            batches.append(cur); cur, cur_sz = [], 0
        cur.append(path); cur_sz += sz
    if cur:
        batches.append(cur)
    return batches`, keyTrap: 'Merging files blindly without grouping by partition mixes multiple dates inside one file and destroys pruning.', whenToPick: 'Custom object-store compaction jobs in Python/PyArrow.' },
      { layer: 'dsa', pattern: 'O(N) contiguous sequence detection via HashSet', language: 'python', codeExample: `def longest_contiguous_ids(nums):
    s = set(nums)
    best = 0
    for x in s:
        if x - 1 not in s:  # Start only at sequence heads
            cur = x
            while cur + 1 in s:
                cur += 1
            best = max(best, cur - x + 1)
    return best`, keyTrap: 'Checking every element instead of only sequence heads (x - 1 not in s) degrades O(N) to O(N²).', whenToPick: 'Detecting missing partition gaps or longest uninterrupted sensor uptime.' },
      { layer: 'pyspark', pattern: 'repartition vs coalesce + maxRecordsPerFile', language: 'python', codeExample: `# Downsize without full shuffle (safe after heavy filter)
df.coalesce(16).write.option("maxRecordsPerFile", 500_000).mode("overwrite").parquet(out)
# Balance unevenly sized partitions before wide write (pays 1 shuffle)
df.repartition(32, "dt").write.partitionBy("dt").parquet(out)`, keyTrap: 'Calling coalesce(16) directly upstream of heavy transforms pushes the reduced parallelism backward and bottlenecks CPU.', whenToPick: 'Controlling output file sizes cleanly at the end of Spark jobs.' },
      { layer: 'modeling', pattern: '15-min IoT rollup fact to daily mart hierarchy', language: 'sql', codeExample: `-- Raw pings (1Hz) -> 15-min rollup (min/max/avg/count) -> Daily device mart
-- Keep retention tiered: raw 14d, 15m 1yr, daily 7yr.`, keyTrap: 'Keeping 1Hz raw telemetry forever inside hot BI warehouses triples storage and query bills.', whenToPick: 'High-frequency observability, smart meters, and fleet telemetry.' },
      { layer: 'sysdesign', pattern: 'Offline reconnect burst handling + async compaction service', language: 'text', codeExample: `Edge Devices -> MQTT/Gateway -> Kafka -> Streaming Micro-batch (small files)
  -> Delta/Iceberg Bronze -> Scheduled Compactor (128-512MB target)
  -> Vacuum (>7d Time Travel snapshots)`, keyTrap: 'Running OPTIMIZE synchronously inside the streaming write path spikes p99 latency.', whenToPick: 'IoT fleets, mobile telemetry, and log aggregation platforms.' },
      { layer: 'cloud', pattern: 'Snowflake Security, Governance & FinOps (Day 08 Wildcard)', language: 'sql', codeExample: `-- Column-level PII masking policy (Dynamic Data Masking)
CREATE OR REPLACE MASKING POLICY mask_email AS (val STRING) RETURNS STRING ->
  CASE WHEN IS_ROLE_IN_SESSION('DATA_ADMIN') THEN val ELSE '***@masked' END;
-- FinOps: Set AUTO_SUSPEND = 60, Resource Monitors, and avoid clustering low-scan tables.`, keyTrap: 'Enabling automatic reclustering on small tables or wide write-heavy tables burns silent serverless credits.', whenToPick: 'Day 08 Snowflake governance, RBAC, row-access policies & FinOps.' },
      { layer: 'ai', pattern: 'Vector index compaction & HNSW segment tuning', language: 'text', codeExample: `# Frequent single-doc upserts fragment HNSW/IVF segments, slowing p95 recall.
# Batch upserts and periodically compact tombstoned vectors.`, keyTrap: 'Soft-deleting millions of outdated chunks without index compaction gradually degrades RAG latency and recall.', whenToPick: 'Production vector databases under heavy incremental updates.' },
    ],
    traps: [
      { title: 'Small-Files Death Spiral', severity: 'Critical', symptom: 'Query takes 3 minutes reading only 200MB of data.', rootCause: 'Thousands of tiny 50KB files cause massive object-store LIST/GET overhead.', fix: 'Run background compaction (OPTIMIZE / rewrite_data_files) targeting 128–512MB files.' },
      { title: 'Function-Wrapped Partition Filter', severity: 'Critical', symptom: 'Daily report suddenly bills full table scan costs.', rootCause: 'WHERE DATE(ts) = ... or CAST(id AS STRING) disables pruning.', fix: 'Write clean sargable range predicates directly against the raw typed column.' },
      { title: 'Runaway Snowflake Reclustering Bill', severity: 'High', symptom: 'Serverless credit usage jumps silently every week.', rootCause: 'High-churn clustering key defined on a small or randomly updated table.', fix: 'Only cluster tables >1TB with consistent filter predicates; monitor RECLUSTERING_HISTORY.' },
    ],
    interviewQas: [
      { question: 'Why is the small-files problem so devastating on S3/GCS data lakes?', signal: 'Core lakehouse engineering.', modelAnswer: 'Object stores have high per-request latency (tens of milliseconds to open each file). Reading 10,000 files of 100KB each spends nearly all its time on HTTP LIST/GET calls and Parquet footer parsing rather than actual data scanning. Compacting those into eight 128MB files cuts metadata overhead by over 1,000x.' },
      { question: 'When should you use coalesce vs repartition in PySpark?', signal: 'Top Spark interview question.', modelAnswer: 'coalesce reduces partition count without a full shuffle by merging existing partitions locally—fast, but can leave uneven sizes or propagate lower parallelism upstream if placed carelessly. repartition performs a full shuffle to both increase or decrease partitions evenly across the cluster, making it worth the cost when balancing skewed output files.' },
      { question: 'How does DATE(event_ts) = X break pruning, and how do you rewrite it?', signal: 'Classic SQL optimization check.', modelAnswer: 'Wrapping the column in a function prevents the planner from matching the filter directly against file min/max metadata bounds. Rewrite it as a half-open range: event_ts >= X 00:00:00 AND event_ts < X+1 00:00:00.' },
      { question: 'Compare partitioning vs clustering/Liquid Clustering.', signal: 'Modern table format depth.', modelAnswer: 'Partitioning splits files physically into separate directories and works well for low-cardinality time filters (under ~10K partitions). Clustering sorts data inside files so min/max stats prune high-cardinality filters like customer_id or region without creating tiny files.' },
      { question: 'How do you enforce column-level PII security in Snowflake without duplicating tables?', signal: 'Enterprise governance maturity.', modelAnswer: 'Use Dynamic Data Masking policies combined with role-based access control (RBAC) and object tags. Analysts query the exact same table, while the masking policy returns masked text or hashes unless the session holds an authorized privileged role. For tenant isolation, pair it with Row Access Policies.' },
      { question: 'How do you cut a runaway Snowflake warehouse bill quickly?', signal: 'Practical FinOps.', modelAnswer: 'First identify top credit burners via QUERY_HISTORY and WAREHOUSE_METERING_HISTORY. Set AUTO_SUSPEND to 60s for BI/ad-hoc warehouses, split interactive dashboards from heavy ETL, add Resource Monitors with alerts, fix non-sargable queries causing full scans, and audit automatic clustering credits on churn-heavy tables.' },
    ],
    followUps: [
      {
        topic: 'Compaction vs Time Travel Costs',
        probes: [
          { probe: 'Does running OPTIMIZE immediately free up S3 storage spend?', trapToAvoid: 'Saying "yes, old files vanish right away."', answer: 'No—Delta/Iceberg keep the old uncompacted files until VACUUM / expire_snapshots runs after the retention window (typically 7 days) so Time Travel and concurrent readers stay safe.' },
        ],
      },
    ],
    cheatSheet: {
      explainOutLoud: [
        'Target 128MB–512MB Parquet files; streaming creates tiny files that require background compaction.',
        'Always write sargable range predicates so min/max zone maps prune 95%+ of bytes.',
        'Use coalesce to shrink cleanly without shuffle; repartition to rebalance evenly.',
        'Snowflake FinOps = short AUTO_SUSPEND, split workloads, sargable SQL, Resource Monitors, RBAC + masking policies.',
      ],
      doDont: [
        { doItem: 'Use ts >= start AND ts < end.', dontItem: 'Wrap partition keys inside DATE() or CAST().' },
        { doItem: 'Compact streaming sinks asynchronously.', dontItem: 'Let thousands of KB-sized files accumulate.' },
        { doItem: 'Use masking + row access policies for PII.', dontItem: 'Clone unmasked vs masked copies of every table.' },
        { doItem: 'Partition low-cardinality dates; cluster high-cardinality keys.', dontItem: 'Partition by device_id or user_id.' },
      ],
    },
  },
  {
    dayNumber: 9,
    questionId: 'concepts-054',
    title: 'Backfills, Dependencies & Orchestration',
    subtitle: 'Idempotent DAGs, DLQ poison-pill quarantine, topological sort, dynamic partition pruning, and IaC/CI-CD.',
    domainTag: 'Supply Chain',
    estimatedReadMinutes: 40,
    definition: {
      plainEnglish:
        'Orchestration coordinates which pipeline runs when, what depends on what, and how to recover cleanly when something breaks. A backfill re-runs historical partitions safely without stepping on live production runs or cascading unrecoverable errors downstream.',
      analogy:
        'Think of an airport air-traffic control tower managing scheduled flights (daily DAGs), weather delays (retries + DLQ quarantine), and rebooking yesterday’s cancelled planes (backfills) without crashing into today’s departures.',
      whyItMatters: [
        'A single corrupted message (poison pill) without a Dead Letter Queue (DLQ) stalls your entire supply chain stream forever.',
        'Airflow/Dagster tasks must accept an explicit logical execution date (ds) instead of calling datetime.now()—otherwise backfills rewrite today’s partition 90 times!',
        'Hardcoding credentials or deploying DAGs manually via copy-paste guarantees production outages; GitOps CI/CD + Terraform IaC make infra reproducible.',
      ],
      contrasts: [
        { term: 'Logical Date (ds)', meaning: 'The business date partition a run is responsible for.', guarantee: 'Makes historical backfills identical to daily runs.', example: 'dag_run --logical-date 2026-10-15 processes Oct 15.' },
        { term: 'Wall-Clock NOW()', meaning: 'Current server time when the worker started.', guarantee: 'Breaks backfills and retries crossing midnight.', example: 'Retrying failed Dec 26 job at 00:05 writes into Dec 27!' },
        { term: 'DLQ Quarantine', meaning: 'Isolating unparseable poison-pill records to a separate topic/table.', guarantee: 'Healthy 99.99% of traffic keeps flowing.', example: 'Bad JSON payload diverted to dlq_shipments + alert.' },
      ],
    },
    underTheHood: {
      summary:
        'Orchestrators model tasks as a Directed Acyclic Graph (DAG). Topological sorting (Kahn’s algorithm) validates there are zero circular dependencies and determines parallel execution waves. During backfills, bounded concurrency pools prevent historical jobs from starving OLTP source databases or spiking warehouse credits.',
      lifecycle: [
        { step: '01', title: 'DAG Validation & Topo Sort', detail: 'CI runs DAG import checks, cycle detection (DAG != cyclic graph), and unit tests before merging to main.' },
        { step: '02', title: 'Parameterize by Partition (ds)', detail: 'Pass explicit window [data_interval_start, data_interval_end) into every SQL/Spark job.' },
        { step: '03', title: 'DLQ Poison-Pill Isolation', detail: 'Wrap parsing/validation per record; route malformed payloads with error reason + raw bytes to DLQ instead of aborting the whole batch.' },
        { step: '04', title: 'Quota-Bounded Replay', detail: 'Replay quarantined/historical partitions through a priority queue with max_active_runs capped so live SLAs stay protected.' },
      ],
      semantics: [
        { name: 'Exponential Backoff + Jitter', detail: 'Wait 2^n + random seconds between retries so 50 failing tasks don’t hammer a recovering database simultaneously (thundering herd).' },
        { name: 'Dynamic Partition Pruning (DPP)', detail: 'Spark pushes filter keys from a joined dimension table straight into the fact scan, skipping irrelevant Parquet partitions at runtime.' },
        { name: 'Circuit Breaker Threshold', detail: 'If >5% of incoming rows hit DLQ (systemic upstream schema change), pause the pipeline immediately instead of quietly passing empty data.' },
      ],
      tieBreakerRule:
        'Always parameterize tasks by logical date interval, add a DLQ circuit breaker so single bad rows do not stall streams while massive schema breaks do stop the job, and cap backfill concurrency.',
    },
    beforeAfter: {
      scenario: 'A retry of the Dec 26 supply chain job starts at 00:04 AM on Dec 27, and one malformed shipment JSON hits the parser.',
      rawInput: {
        caption: 'Shipments batch for logical date 2026-12-26',
        columns: ['shipment_id', 'payload_status', 'target_date'],
        rows: [['SHP-1', 'Valid JSON', '2026-12-26'], ['SHP-2', 'Corrupted UTF-8', '2026-12-26'], ['SHP-3', 'Valid JSON', '2026-12-26']],
      },
      naiveLabel: 'Fragile DAG using CURRENT_DATE() + fail-whole-batch parsing',
      naiveCode: `DELETE FROM fct_shipments WHERE dt = CURRENT_DATE();
INSERT INTO fct_shipments SELECT parse_strict(raw) FROM staging;`,
      naiveOutput: {
        caption: 'Outage: Crashes on SHP-2; retrying at midnight wipes Dec 27 instead of Dec 26!',
        columns: ['status', 'side_effect'],
        rows: [['FAILED', 'Dec 26 stuck, Dec 27 accidentally wiped!']],
      },
      whyBroken:
        'CURRENT_DATE() changes after midnight, and lacking a DLQ turns one corrupted row into a full outage.',
      correctLabel: 'Partition-Parameterized DAG + DLQ Quarantine',
      correctCode: `-- Executed with explicit orchestration param: {{ ds }} = '2026-12-26'
-- 1. Parser routes SHP-2 to dlq_shipments (alerts if error_rate > 5%)
-- 2. Atomic replaceWhere dt = '{{ ds }}' loads SHP-1 & SHP-3 cleanly`,
      correctOutput: {
        caption: 'Resilient Recovery: Dec 26 clean, SHP-2 quarantined for inspection',
        columns: ['dt', 'loaded_rows', 'dlq_rows'],
        rows: [['2026-12-26', '2', '1 (quarantined)']],
      },
      whyCorrect:
        'Explicit logical dates make retries and 90-day backfills deterministic; DLQ keeps healthy shipments moving.',
    },
    playbook: [
      { layer: 'sql', pattern: 'Detect missing sequential batch gaps via LAG', language: 'sql', codeExample: `SELECT prev_batch_id + 1 AS gap_start, batch_id - 1 AS gap_end
FROM (
  SELECT batch_id, LAG(batch_id) OVER (ORDER BY batch_id) AS prev_batch_id
  FROM ingested_batches
) t
WHERE batch_id - prev_batch_id > 1;`, keyTrap: 'Missing batches fail silently in dashboard rollups unless gap detection runs automatically.', whenToPick: 'Completeness audits on daily/hourly supply chain feeds.' },
      { layer: 'python', pattern: 'Quota-bounded priority-queue backfill scheduler', language: 'python', codeExample: `import heapq

def schedule_backfills(jobs, max_concurrent=4):
    # jobs: (priority, partition_date) lower priority runs first (recent dates!)
    heapq.heapify(jobs)
    order = []
    while jobs:
        batch = [heapq.heappop(jobs) for _ in range(min(max_concurrent, len(jobs)))]
        order.append(batch)
    return order`, keyTrap: 'Running a 90-day backfill oldest-first leaves executive dashboards wrong for hours until the final wave completes.', whenToPick: 'Recovering outages newest-first while respecting DB/warehouse quotas.' },
      { layer: 'dsa', pattern: 'Kahn’s Topological Sort for DAG dependency order & cycle check', language: 'python', codeExample: `from collections import deque, defaultdict

def topo_sort(nodes, edges):
    indeg = {n: 0 for n in nodes}
    adj = defaultdict(list)
    for u, v in edges:  # u must finish before v
        adj[u].append(v); indeg[v] += 1
    q = deque([n for n in nodes if indeg[n] == 0])
    order = []
    while q:
        u = q.popleft(); order.append(u)
        for v in adj[u]:
            indeg[v] -= 1
            if indeg[v] == 0: q.append(v)
    if len(order) != len(nodes):
        raise ValueError("Cycle detected in DAG!")
    return order`, keyTrap: 'Skipping the len(order) != len(nodes) check silently ignores circular dependencies.', whenToPick: 'Airflow/dbt dependency planning and build-order interview problems.' },
      { layer: 'pyspark', pattern: 'Dynamic Partition Pruning (DPP) over Parquet', language: 'python', codeExample: `spark.conf.set("spark.sql.optimizer.dynamicPartitionPruning.enabled", "true")
# Join filtered date dim against huge partitioned fact table:
# Spark broadcasts matching date keys to skip unrelated Parquet partitions automatically.`, keyTrap: 'DPP only engages when the join key matches the fact partition column and the dimension side stays small enough to broadcast.', whenToPick: 'Star-schema joins over multi-TB partitioned data lakes.' },
      { layer: 'modeling', pattern: 'Semi-additive periodic inventory snapshot', language: 'sql', codeExample: `-- inventory_qty can be SUMmed across stores/SKUs,
-- NEVER SUMmed across dates! (Use AVG or LAST_VALUE across time.)`, keyTrap: 'Summing daily inventory balances across 30 days reports 30x more stock than exists in the warehouse.', whenToPick: 'Supply chain stock, bank account balances, and headcount marts.' },
      { layer: 'sysdesign', pattern: 'Self-healing 90-day replay from immutable raw lake/Kafka', language: 'text', codeExample: `Kafka / Raw GCS Archive (90d+ retention)
  -> Orchestrator Backfill Controller (newest-first, pooled)
  -> Schema Validator + DLQ (5% circuit breaker)
  -> Atomic replaceWhere per partition -> Reconciliation Check`, keyTrap: 'Replaying directly onto live production tables without pausing conflicting hourly runs causes race conditions.', whenToPick: 'Disaster recovery and retroactive metric bug fixes.' },
      { layer: 'cloud', pattern: 'CI/CD & Production Engineering (Day 09 Wildcard)', language: 'yaml', codeExample: `# GitHub Actions CI pipeline for Data Engineering
# 1. sqlfluff / ruff lint
# 2. pytest / chispa unit tests (small fixture DataFrames)
# 3. Airflow DAG parse + cycle test
# 4. dbt Slim CI (state:modified+) on PR schema
# 5. Terraform plan/apply for buckets, IAM & warehouses`, keyTrap: 'No staging/PR environment forces engineers to debug syntax errors directly on production tables.', whenToPick: 'Day 09 CI/CD, GitOps, Airflow/Dagster & Terraform IaC mastery.' },
      { layer: 'ai', pattern: 'Idempotent multi-step agent DAGs with retry & eval gates', language: 'python', codeExample: `# Treat agent workflows like DAGs: checkpoint each tool output,
# retry transient 429s with exponential backoff + jitter, quarantine ungrounded outputs.`, keyTrap: 'Re-running an entire 8-step LLM workflow from step 1 on a rate-limit error wastes tokens and money.', whenToPick: 'Production AI/LLM orchestration pipelines.' },
    ],
    traps: [
      { title: 'NOW() Inside DAG SQL', severity: 'Critical', symptom: 'Midnight retry overwrites the wrong day’s partition.', rootCause: 'Using wall-clock CURRENT_DATE() instead of logical {{ ds }}.', fix: 'Pass explicit window start/end parameters into every query.' },
      { title: 'DLQ Without Circuit Breaker', severity: 'High', symptom: 'Upstream schema rename drops 100% of data into DLQ while DAG stays green.', rootCause: 'Catching every exception unconditionally with no error-rate threshold.', fix: 'Fail loudly and page on-call whenever DLQ rate exceeds 1%–5%.' },
      { title: 'Thundering Herd Retries', severity: 'Medium', symptom: 'Transient DB blip spirals into a 20-minute outage.', rootCause: 'All failed tasks retry simultaneously every 60 seconds.', fix: 'Add exponential backoff with random jitter and cap concurrency pools.' },
    ],
    interviewQas: [
      { question: 'How do you design an Airflow DAG so a 90-day backfill is completely safe?', signal: 'Senior DE operational maturity.', modelAnswer: 'First, parameterize every task with the logical execution interval (ds / data_interval_start) rather than wall-clock now(). Second, make writes idempotent via atomic partition overwrite or replaceWhere. Third, cap max_active_runs and use priority weights (newest-first) inside a resource pool so the backfill never starves live pipelines or source databases.' },
      { question: 'What is a poison pill in streaming, and how do you handle it without losing data visibility?', signal: 'Production streaming reliability.', modelAnswer: 'A poison pill is a single malformed message (bad JSON, unexpected encoding, schema violation) that repeatedly crashes a consumer on deserialization and blocks the whole partition. Wrap per-record parsing to route bad messages—with raw payload, offset, and stack trace—into a Dead Letter Queue (DLQ) so healthy events keep flowing, paired with a circuit-breaker alert if error rates spike.' },
      { question: 'How do you detect circular dependencies in a pipeline orchestrator?', signal: 'Bridges DSA and DE.', modelAnswer: 'Model tasks as nodes and dependencies as directed edges, then run Kahn’s topological sort (repeatedly popping zero-indegree nodes) or DFS coloring. If fewer nodes are emitted than exist in the graph, there is a cycle.' },
      { question: 'What makes a metric semi-additive, and how do you avoid double-counting it?', signal: 'Classic Kimball modeling check.', modelAnswer: 'Inventory quantities and account balances are semi-additive: you can sum them across stores or customers at one point in time, but you cannot sum them across dates. Document them explicitly in the semantic layer and use LAST_VALUE or AVG over the time dimension.' },
      { question: 'What checks belong in a CI/CD pipeline for data engineering?', signal: 'Modern production engineering.', modelAnswer: 'Linting (ruff/sqlfluff), unit tests with pytest/chispa on fixture DataFrames, Airflow DAG import and cycle checks, dbt Slim CI (state:modified+) comparing modified models against a zero-copy clone schema, and Terraform plan checks for IAM/storage/warehouse infra.' },
      { question: 'Explain Dynamic Partition Pruning (DPP) in Spark.', signal: 'Performance optimization depth.', modelAnswer: 'When joining a huge partitioned fact table to a filtered small dimension table, static pruning can’t know which fact partitions match until runtime. DPP broadcasts the filtered dimension partition keys into the fact scan node, letting Spark skip unrelated Parquet partitions automatically.' },
    ],
    followUps: [
      {
        topic: 'DLQ Replay Governance',
        probes: [
          { probe: 'Once you fix the parser bug, how do you replay the DLQ safely?', trapToAvoid: 'Saying "dump it right back into the main topic."', answer: 'Validate the patched parser on a sample of DLQ records in staging first, replay through an idempotent merge path with a replay_id tag (avoiding duplicate inflation if any partial write happened), and verify source_dlq_count reconciles to recovered + permanently_invalid.' },
        ],
      },
    ],
    cheatSheet: {
      explainOutLoud: [
        'Parameterize DAGs by logical interval {{ ds }}, never NOW(), and backfill newest-first with bounded pools.',
        'Isolate poison pills in a DLQ with a 1–5% circuit breaker so systemic breaks still page on-call.',
        'Validate DAGs with Kahn’s topological sort; enforce lint + unit tests + Slim CI + Terraform in GitHub Actions.',
        'Remember semi-additive facts (inventory, balances) never SUM across dates.',
      ],
      doDont: [
        { doItem: 'Use logical execution date {{ ds }}.', dontItem: 'Call CURRENT_DATE() inside backfillable tasks.' },
        { doItem: 'Pair DLQ with an error-rate circuit breaker.', dontItem: 'Swallow all parsing exceptions silently.' },
        { doItem: 'Add backoff + jitter on retries.', dontItem: 'Retry 50 tasks at the exact same second.' },
        { doItem: 'Backfill newest-first with capped concurrency.', dontItem: 'Launch 90 heavy runs simultaneously.' },
      ],
    },
  },
  {
    dayNumber: 10,
    questionId: 'concepts-039',
    title: 'Unstructured Data & AI/RAG Pipelines',
    subtitle: 'Heading-aware chunking, content-hash dedup, vector quantization, Reciprocal Rank Fusion, and grounded evals.',
    domainTag: 'Product Reviews',
    estimatedReadMinutes: 45,
    definition: {
      plainEnglish:
        'Unstructured AI/RAG data pipelines transform messy text, PDFs, HTML, and reviews into clean, versioned, searchable chunks paired with dense embeddings and structured metadata—so an LLM answers questions strictly from verified, up-to-date evidence rather than hallucinating.',
      analogy:
        'Think of preparing a giant messy legal archive for a fast paralegal. Instead of tossing whole 400-page binders on their desk, you slice documents along logical headings (chunking), attach index tabs with date and tenant (metadata), build both a keyword index and concept index (hybrid search), and print exact page citations.',
      whyItMatters: [
        '80% of poor RAG quality comes from bad data engineering—broken chunk splits, duplicate vectors, stale docs, and missing tenant ACL filters—not from the LLM model itself.',
        'Vector quantization (Int8 / Binary / PQ) cuts RAM and serving costs by 4x to 32x while keeping high recall with re-ranking.',
        'Hybrid retrieval combining BM25 keyword search + dense semantic vectors via Reciprocal Rank Fusion (RRF) beats either method alone on SKUs, error codes, and proper nouns.',
      ],
      contrasts: [
        { term: 'Naive Fixed Chunks', meaning: 'Slice text blindly every 500 characters.', guarantee: 'Fast, but cuts sentences and tables in half.', example: 'Splits "$99" from "per month only for annual plans".' },
        { term: 'Heading-Aware Chunks', meaning: 'Split on semantic structure (H1/H2, paragraphs) with ~10–15% overlap.', guarantee: 'Preserves coherent context and parent breadcrumbs.', example: 'Prepends "Returns Policy > Electronics > " to chunk.' },
        { term: 'Hybrid Search (RRF)', meaning: 'Merge sparse BM25 + dense vector ranks via 1/(k + rank).', guarantee: 'Catches both exact SKUs and conceptual paraphrases.', example: 'Score = 1/(60 + bm25_rank) + 1/(60 + vec_rank).' },
      ],
    },
    underTheHood: {
      summary:
        'Vector embeddings typically live as 768-to-1536-dimensional Float32 arrays (3–6KB per chunk). At 100M chunks that requires 300–600GB of RAM before HNSW graph overhead. Quantization compresses vectors into Int8 scalar (4x smaller), Product Quantization (8–16x), or Binary (32x), then retrieves top-100 candidates cheaply and re-ranks the top-20 with original Float32 precision.',
      lifecycle: [
        { step: '01', title: 'Parse & PII Scrub', detail: 'Extract clean Markdown/JSON preserving tables and headings; redact PII before embedding so secrets never leak into vector indexes.' },
        { step: '02', title: 'Semantic Chunking + Hash ID', detail: 'Split along headings with overlap; mint deterministic chunk_id = SHA256(doc_id + section + text) to skip re-embedding unchanged chunks.' },
        { step: '03', title: 'Vectorized Batch Embedding', detail: 'Embed via Arrow/Pandas UDF or batched GPU endpoint; quantize to Int8/PQ for serving with metadata (tenant_id, updated_at, source_url).' },
        { step: '04', title: 'Hybrid RRF + Eval Gate', detail: 'Fuse BM25 + Vector ranks, enforce tenant RBAC filters BEFORE LLM generation, and evaluate groundedness/recall on golden Q&A sets.' },
      ],
      semantics: [
        { name: 'Reciprocal Rank Fusion (RRF)', detail: 'Scale-free rank merger: sum of 1 / (k + rank) with k=60. Avoids brittle calibration between raw cosine similarity and BM25 scores.' },
        { name: 'Int8 Scalar Quantization', detail: 'Maps Float32 dims [-1,1] to signed 8-bit ints (-127..127). 4x RAM reduction with ~98–99% recall retention.' },
        { name: 'Binary Quantization', detail: 'Compresses each dimension to its sign bit (32x RAM savings). Requires oversampling + Float32 re-ranking for strong recall.' },
      ],
      tieBreakerRule:
        'Always content-hash chunks before calling embedding APIs, enforce tenant/ACL filters at retrieval time (never prompt-side), and track golden-set recall + citation groundedness in CI.',
    },
    beforeAfter: {
      scenario: 'User asks: "Does SKU-9981 support USB-C charging?" across 10M product reviews and spec sheets.',
      rawInput: {
        caption: 'Candidate rankings from BM25 vs Dense Vector search',
        columns: ['doc_id', 'bm25_rank', 'vec_rank', 'content_snippet'],
        rows: [
          ['D-1', '1', '4', 'SKU-9981 manual: USB-C PD 65W supported'],
          ['D-2', '9', '1', 'USB-C fast charging FAQ (general)'],
          ['D-3', '2', '3', 'SKU-9981 box contents & adapter'],
        ],
      },
      naiveLabel: 'Vector-Only Search (misses exact SKU-9981 identifier!)',
      naiveCode: `SELECT doc_id FROM docs ORDER BY cosine_sim DESC LIMIT 1;`,
      naiveOutput: {
        caption: 'Weak Top-1: Returns generic FAQ instead of SKU-9981 manual',
        columns: ['top_1_doc'],
        rows: [['D-2 (wrong product!)']],
      },
      whyBroken:
        'Dense embeddings blur rare alphanumeric SKUs, returning semantically similar general docs ahead of exact matches.',
      correctLabel: 'Hybrid Search via Reciprocal Rank Fusion (k = 60)',
      correctCode: `SELECT doc_id,
  ROUND(1.0 / (60 + bm25_rank) + 1.0 / (60 + vec_rank), 5) AS rrf_score
FROM candidates
ORDER BY rrf_score DESC, doc_id ASC
LIMIT 2;`,
      correctOutput: {
        caption: 'Exact Top-1: D-1 wins decisively by ranking strong in both signals',
        columns: ['doc_id', 'rrf_score'],
        rows: [['D-1', '0.03202'], ['D-3', '0.03200']],
      },
      whyCorrect:
        'RRF combines exact lexical precision (SKU-9981) and semantic intent without needing fragile score normalization.',
    },
    playbook: [
      { layer: 'sql', pattern: 'Reciprocal Rank Fusion (RRF) scoring + eval pass-rate by chunk bucket', language: 'sql', codeExample: `WITH fused AS (
  SELECT COALESCE(b.doc_id, v.doc_id) AS doc_id,
         COALESCE(1.0 / (60 + b.rnk), 0) + COALESCE(1.0 / (60 + v.rnk), 0) AS rrf
  FROM bm25_top b FULL OUTER JOIN vec_top v ON b.doc_id = v.doc_id
)
SELECT doc_id, rrf FROM fused ORDER BY rrf DESC LIMIT 10;`, keyTrap: 'Using INNER JOIN drops strong results that ranked top-5 in only one retriever.', whenToPick: 'Warehouse/Postgres pgvector hybrid retrieval and evaluation reporting.' },
      { layer: 'python', pattern: 'Heading-aware Markdown chunker with overlap', language: 'python', codeExample: `def chunk_markdown(text: str, max_chars=800, overlap=100):
    chunks, heading, buf = [], "", ""
    for line in text.splitlines():
        if line.startswith("#"):
            if buf.strip(): chunks.append(f"{heading}\\n{buf.strip()}")
            heading, buf = line.strip(), ""
        elif len(buf) + len(line) > max_chars:
            chunks.append(f"{heading}\\n{buf.strip()}")
            buf = buf[-overlap:] + "\\n" + line
        else:
            buf += "\\n" + line
    if buf.strip(): chunks.append(f"{heading}\\n{buf.strip()}")
    return chunks`, keyTrap: 'Losing the parent heading leaves dangling pronouns ("It costs $20") that retrieve terribly.', whenToPick: 'Document ingestion for docs, policies, runbooks, and product manuals.' },
      { layer: 'dsa', pattern: 'Canonical signature grouping (Group Anagrams / near-dup hashing)', language: 'python', codeExample: `from collections import defaultdict

def group_by_signature(items, sig_fn):
    groups = defaultdict(list)
    for item in items:
        groups[sig_fn(item)].append(item)
    return list(groups.values())`, keyTrap: 'Comparing every pair of chunks for near-duplication is O(N²); use MinHash/SimHash buckets or canonical signatures.', whenToPick: 'Near-duplicate review collapsing and document clustering.' },
      { layer: 'pyspark', pattern: 'Vectorized Pandas Arrow UDF (applyInPandas)', language: 'python', codeExample: `# Batch-embed 1,000 chunks per Arrow record batch instead of row-by-row Python UDF
def embed_batch(pdf):
    pdf["embedding"] = call_embedding_model(pdf["chunk_text"].tolist())
    return pdf`, keyTrap: 'Standard row-at-a-time Python UDFs serialize 1 row at a time across JVM<->Python pipes and call the API 1000x too often.', whenToPick: 'Distributed GPU/API embedding enrichment across millions of reviews.' },
      { layer: 'modeling', pattern: 'LLM token usage, RAG citations & golden eval star schema', language: 'sql', codeExample: `-- fct_rag_requests (request_id, prompt_ver, model_id, input_tokens, output_tokens, latency_ms, cost_usd)
-- fct_rag_citations (request_id, chunk_id, rrf_rank, grounded_pass_flag)`, keyTrap: 'Skipping prompt_version and chunk_id lineage makes regressions impossible to diagnose.', whenToPick: 'AI platform observability, FinOps, and evaluation warehouses.' },
      { layer: 'sysdesign', pattern: 'Multi-tenant hybrid RAG platform with ACL pushdown', language: 'text', codeExample: `Docs -> Incremental Hash Sync -> PII Redact -> Semantic Chunker
  -> Batched Embeddings -> Quantized Vector + BM25 Index (tenant_id filter)
  -> Hybrid RRF -> Cross-Encoder Rerank -> LLM with strict source citations`, keyTrap: 'Checking tenant permissions AFTER retrieving chunks leaks private data inside prompt context.', whenToPick: 'Enterprise knowledge search and multi-tenant SaaS copilots.' },
      { layer: 'cloud', pattern: 'Deterministic Evals & CI Regression Gate', language: 'text', codeExample: `On every chunker/prompt PR:
  - Recall@5 against 200 golden Q&A pairs
  - Groundedness check (no unsupported claims)
  - Latency p95 & cost/1K queries budget guard`, keyTrap: 'Shipping chunk-size or model swaps based on "vibes" breaks edge-case accuracy silently.', whenToPick: 'Production RAG engineering & Day 10 AI/LLM Agent Workflows.' },
      { layer: 'ai', pattern: 'Tool-calling agent loops with strict schema & grounded citations', language: 'python', codeExample: `# Separate retrieval (deterministic, cacheable, RBAC-filtered)
# from synthesis (structured JSON output requiring exact chunk_id citations).`, keyTrap: 'Letting an agent issue unbounded recursive tool calls drives runaway token bills and infinite loops.', whenToPick: 'Day 10 AI/LLM Agent Workflows wildcard.' },
    ],
    traps: [
      { title: 'Prompt-Side ACL Filtering', severity: 'Critical', symptom: 'User A briefly extracts confidential snippets belonging to Tenant B via prompt injection.', rootCause: 'Filtering permissions inside the system prompt instead of inside the vector/BM25 query.', fix: 'Enforce mandatory tenant_id & role metadata filters before similarity search runs.' },
      { title: 'Duplicate Chunks After Re-Sync', severity: 'High', symptom: 'Top-5 context slots all contain the exact same paragraph repeated 5 times.', rootCause: 'Random UUID vector IDs on incremental re-runs.', fix: 'Use deterministic content-hash IDs and delete obsolete chunks per doc_id.' },
      { title: 'Chunking Without Metadata Context', severity: 'High', symptom: 'Queries for "2026 refund SLA" pull 2023 archive snippets.', rootCause: 'Stripping effective dates, headings, and source titles during parsing.', fix: 'Prepend parent heading breadcrumb and store structured timestamp/tenant metadata.' },
    ],
    interviewQas: [
      { question: 'Why does hybrid search (BM25 + Dense Vector) beat vector-only search?', signal: 'Core modern RAG engineering.', modelAnswer: 'Dense embeddings excel at paraphrasing and conceptual intent, but they blur exact tokens like SKUs, error codes, legal clause numbers, and acronyms. BM25 nails exact lexical matches. Combining both ranks with Reciprocal Rank Fusion (1 / (60 + rank)) delivers stronger Recall@K without calibrating incompatible raw score scales.' },
      { question: 'Compare Int8 scalar, Binary, and Product Quantization (PQ) for vector storage.', signal: 'Shows scale & cost mastery.', modelAnswer: 'Int8 scalar quantization compresses each Float32 dimension to 1 byte—4x smaller RAM with ~98–99% recall. Product Quantization splits vectors into sub-vectors mapped to codebook centroids—8x to 16x smaller, great at billion scale. Binary quantization keeps only the sign bit (32x savings) and pairs with oversampling plus Float32 re-ranking to recover accuracy.' },
      { question: 'How do you keep a RAG index fresh without re-embedding 10 million unchanged documents every night?', signal: 'Bridges Day 01 idempotency to AI pipelines.', modelAnswer: 'Store a SHA-256 content hash per chunk keyed by doc_id and version. On sync, skip API embedding calls for matching hashes, upsert only new or modified chunks, and delete orphaned chunk IDs that disappeared from updated documents.' },
      { question: 'Where must multi-tenant permissions be enforced in a RAG pipeline?', signal: 'Security non-negotiable.', modelAnswer: 'At the retrieval engine layer as a hard metadata pre-filter on tenant_id and ACL groups—never inside the LLM prompt. Anything entering the LLM context window can be leaked by prompt injection.' },
      { question: 'Why use Pandas Arrow UDFs instead of regular PySpark UDFs for batch embeddings?', signal: 'Spark + ML integration.', modelAnswer: 'Regular Python UDFs serialize one row at a time between JVM and Python workers, creating massive overhead and single-row API calls. Arrow Pandas UDFs transfer columnar batches zero-copy and submit 500–1,000 texts per GPU/API request—cutting runtime by 20x or more.' },
      { question: 'How do you debug whether a bad RAG answer is a retrieval problem or a generation problem?', signal: 'Systematic eval thinking.', modelAnswer: 'Evaluate the two stages independently. First check Recall@K: did the golden source chunk even enter the top-K retrieved context? If no, fix chunking, metadata filters, or hybrid weights. If yes, check faithfulness/groundedness—the LLM saw the right evidence and ignored or misread it, so tighten the prompt or upgrade the model.' },
    ],
    followUps: [
      {
        topic: 'Scaling & Governance in RAG',
        probes: [
          { probe: 'How would you handle PII inside customer support tickets before building a RAG assistant?', trapToAvoid: 'Saying "tell the LLM not to repeat names."', answer: 'Run a deterministic regex + NER redaction pass upstream before chunking and embedding, storing reversible tokens only if strictly authorized. Once raw PII enters a vector index or model prompt, it is extremely hard to audit.' },
        ],
      },
    ],
    cheatSheet: {
      explainOutLoud: [
        'RAG failures are usually data engineering bugs: bad chunking, duplicate vectors, stale docs, or missing RBAC filters.',
        'Use heading-aware chunking + SHA-256 hash dedup + hybrid BM25/Vector search merged via RRF (k=60).',
        'Quantize vectors (Int8/PQ/Binary) to save 4x–32x RAM and re-rank top candidates with Float32.',
        'Enforce tenant ACL filters before retrieval and measure Recall@K separately from LLM groundedness.',
      ],
      doDont: [
        { doItem: 'Enforce ACL/tenant filters inside vector search.', dontItem: 'Rely on prompt rules for access control.' },
        { doItem: 'Hash chunk text to skip unchanged re-embeds.', dontItem: 'Mint random UUIDs on every sync run.' },
        { doItem: 'Measure Recall@K and groundedness separately.', dontItem: 'Debug RAG quality by eye on 3 prompts.' },
        { doItem: 'Use vectorized Arrow UDFs for batch embeds.', dontItem: 'Call embedding APIs row-by-row.' },
      ],
    },
  },
];
