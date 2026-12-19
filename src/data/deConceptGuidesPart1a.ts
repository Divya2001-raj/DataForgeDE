import { DeConceptGuide } from './deConceptGuidesTypes';

export const DE_CONCEPT_GUIDES_DAYS_1_TO_3: DeConceptGuide[] = [
  {
    dayNumber: 1,
    questionId: 'concepts-043',
    title: 'Idempotency & Deduplication',
    subtitle: 'Safe retries, deterministic tie-breakers, and zero double-counting across batch and streaming pipelines.',
    domainTag: 'E-Commerce Orders',
    estimatedReadMinutes: 45,
    definition: {
      plainEnglish:
        'Idempotency means running the same operation once or ten times produces the exact same final state in your target store. Deduplication is the process of collapsing multiple incoming copies of the same logical event down to a single authoritative record before or during load.',
      analogy:
        'Think of an elevator button versus a vending machine coin slot. Pressing an elevator call button five times is idempotent: the elevator still comes once. Dropping a dollar bill into a vending machine twice is non-idempotent unless the machine checks a unique serial number (deduplication) and rejects the duplicate charge.',
      whyItMatters: [
        'Distributed networks guarantee at-least-once delivery more cheaply than exactly-once delivery, so retries and duplicate events are normal operating conditions.',
        'Orchestrators (Airflow, Dagster, Databricks Workflows) retry failed tasks automatically; a non-idempotent INSERT INTO doubles revenue, corrupts cohort counts, and triggers incident pages.',
        'Backfills and schema migrations routinely reprocess 30 to 365 days of historical partitions—if a job is not idempotent, recovery creates worse corruption than the outage.',
      ],
      contrasts: [
        {
          term: 'Idempotency',
          meaning: 'Re-executing the same write or task yields the identical target state with no side-effect inflation.',
          guarantee: 'Safe retries & safe partition overwrites.',
          example: 'MERGE INTO orders USING staged ON target.order_id = staged.order_id, or atomic overwrite of dt = 2026-12-19.',
        },
        {
          term: 'Deduplication',
          meaning: 'Detecting and collapsing multiple copies of the same logical record within a stream or batch.',
          guarantee: 'Uniqueness on a business key + version tie-breaker.',
          example: 'ROW_NUMBER() OVER (PARTITION BY order_id ORDER BY updated_at DESC, seq_num DESC) = 1.',
        },
        {
          term: 'Exactly-Once Processing',
          meaning: 'Each input record affects the final materialized state precisely once even across worker crashes.',
          guarantee: 'End-to-end illusion built from at-least-once transport + idempotent/transactional sink.',
          example: 'Kafka offset commit bundled with Delta/Iceberg ACID transaction metadata inside one commit protocol.',
        },
      ],
    },
    underTheHood: {
      summary:
        'Real-world pipelines achieve reliable correctness by separating transport retries from state mutation. Producers attach a stable idempotency key (for example, order_id + event_version), brokers deliver at-least-once, and consumers enforce uniqueness deterministically before swapping the target partition or transactionally merging.',
      lifecycle: [
        {
          step: '01',
          title: 'Key Minting at Source',
          detail: 'Generate a deterministic event_id or idempotency_key at the producer boundary (never at consumer ingestion time) so retries carry the same identity.',
        },
        {
          step: '02',
          title: 'At-Least-Once Transport',
          detail: 'Kafka, Pub/Sub, or HTTP webhooks retry on timeout or lost ACKs, intentionally allowing duplicate arrivals rather than silently dropping payments.',
        },
        {
          step: '03',
          title: 'Deterministic Staging & Tie-Break',
          detail: 'Land raw events append-only in Bronze for auditability, then sort duplicates by (updated_at DESC, commit_lsn DESC, event_id DESC) so re-runs always pick the identical winner.',
        },
        {
          step: '04',
          title: 'Atomic Write / Swap',
          detail: 'Commit via dynamic partition overwrite, ACID MERGE, or write-audit-publish staging swap so partial failures never leave half-written tables visible to BI.',
        },
      ],
      semantics: [
        {
          name: 'At-Most-Once',
          detail: 'Fire-and-forget. Commit offset before writing downstream. Fast, zero duplicates, but crashes permanently drop data. Acceptable only for loss-tolerant telemetry.',
        },
        {
          name: 'At-Least-Once',
          detail: 'Write downstream first, then commit offset. Never loses acknowledged data, but crashes between write and commit replay records. This is the industry default.',
        },
        {
          name: 'End-to-End Exactly-Once',
          detail: 'Requires at-least-once source + idempotent or two-phase-commit transactional sink storing offset metadata alongside data in one atomic commit.',
        },
      ],
      tieBreakerRule:
        'Never deduplicate on event_ts alone. Two CDC updates emitted inside the same millisecond will swap non-deterministically across runs. Always append a monotonic sequence number (binlog position, LSN, Kafka offset, or event_id) as the final tie-breaker.',
    },
    beforeAfter: {
      scenario: 'E-commerce order webhook retries twice and emits a same-millisecond status update from PENDING to PAID.',
      rawInput: {
        caption: 'Raw Bronze table: raw_order_events (append-only)',
        columns: ['event_id', 'order_id', 'status', 'amount_usd', 'updated_at', 'cdc_lsn'],
        rows: [
          ['e101', 'O-900', 'PENDING', '120.00', '2026-12-19 10:00:00.120', '401'],
          ['e101', 'O-900', 'PENDING', '120.00', '2026-12-19 10:00:00.120', '401'],
          ['e102', 'O-900', 'PAID', '120.00', '2026-12-19 10:00:00.120', '405'],
          ['e103', 'O-901', 'PAID', '55.00', '2026-12-19 10:02:14.000', '409'],
        ],
      },
      naiveLabel: 'Broken Naive Approach (INSERT + timestamp-only dedup)',
      naiveCode: `INSERT INTO silver_orders
SELECT DISTINCT order_id, status, amount_usd, updated_at
FROM raw_order_events;`,
      naiveOutput: {
        caption: 'Corrupted Silver Output: O-900 appears twice; total revenue inflated from $175 to $295',
        columns: ['order_id', 'status', 'amount_usd', 'updated_at'],
        rows: [
          ['O-900', 'PENDING', '120.00', '2026-12-19 10:00:00.120'],
          ['O-900', 'PAID', '120.00', '2026-12-19 10:00:00.120'],
          ['O-901', 'PAID', '55.00', '2026-12-19 10:02:14.000'],
        ],
      },
      whyBroken:
        'SELECT DISTINCT compares every selected column, so PENDING and PAID both survive. Re-running INSERT INTO duplicates O-901 as well. And without cdc_lsn, identical timestamps break randomly.',
      correctLabel: 'Deterministic Idempotent Approach (QUALIFY + MERGE)',
      correctCode: `MERGE INTO silver_orders AS t
USING (
  SELECT order_id, status, amount_usd, updated_at, cdc_lsn
  FROM raw_order_events
  WHERE order_id IS NOT NULL
  QUALIFY ROW_NUMBER() OVER (
    PARTITION BY order_id
    ORDER BY updated_at DESC, cdc_lsn DESC, event_id DESC
  ) = 1
) AS s
ON t.order_id = s.order_id
WHEN MATCHED AND (
  s.updated_at > t.updated_at
  OR (s.updated_at = t.updated_at AND s.cdc_lsn > t.cdc_lsn)
) THEN UPDATE SET
  status = s.status, amount_usd = s.amount_usd,
  updated_at = s.updated_at, cdc_lsn = s.cdc_lsn
WHEN NOT MATCHED THEN INSERT *;`,
      correctOutput: {
        caption: 'Correct Silver Output: 1 deterministic row per order_id, safe to re-run indefinitely',
        columns: ['order_id', 'status', 'amount_usd', 'updated_at'],
        rows: [
          ['O-900', 'PAID', '120.00', '2026-12-19 10:00:00.120'],
          ['O-901', 'PAID', '55.00', '2026-12-19 10:02:14.000'],
        ],
      },
      whyCorrect:
        'Deduplicating the source first prevents MERGE nondeterminism errors when a batch has multiple rows for the same key. The matched guard prevents stale replays from overwriting newer state.',
    },
    playbook: [
      {
        layer: 'sql',
        pattern: 'Pre-dedup with ROW_NUMBER / QUALIFY before MERGE',
        language: 'sql',
        codeExample: `WITH deduped AS (
  SELECT *
  FROM raw_orders
  QUALIFY ROW_NUMBER() OVER (
    PARTITION BY order_id
    ORDER BY updated_at DESC, cdc_lsn DESC, event_id DESC
  ) = 1
)
MERGE INTO dim_orders t
USING deduped s
ON t.order_id = s.order_id
WHEN MATCHED AND s.cdc_lsn > t.cdc_lsn THEN UPDATE SET *
WHEN NOT MATCHED THEN INSERT *;`,
        keyTrap: 'Skipping source deduplication before MERGE triggers "multiple source rows matched one target row" failures or silent arbitrary updates.',
        whenToPick: 'Daily or hourly warehouse tables with CDC updates, late arrivals, and primary-key uniqueness requirements.',
        complexityOrSla: 'O(N log N) sort per partition',
      },
      {
        layer: 'python',
        pattern: 'Bounded-watermark idempotent event filter + atomic file swap',
        language: 'python',
        codeExample: `import json, os, tempfile

def dedupe_events(events, seen_keys, watermark_sec=3600):
    max_ts = max((e["ts"] for e in events), default=0)
    cutoff = max_ts - watermark_sec
    for e in events:
        key = e["event_id"]
        if key in seen_keys or e["ts"] < cutoff:
            continue
        seen_keys[key] = e["ts"]
        yield e

def atomic_write_jsonl(path, records):
    d = os.path.dirname(path) or "."
    with tempfile.NamedTemporaryFile("w", dir=d, delete=False) as tmp:
        for r in records:
            tmp.write(json.dumps(r) + "\\n")
        tmp_path = tmp.name
    os.replace(tmp_path, path)  # Atomic rename on POSIX`,
        keyTrap: 'An unbounded Python set() eventually OOMs a long-running worker; writing directly to the target path leaves truncated files on crash.',
        whenToPick: 'Lightweight ingestion scripts, Lambda/Cloud Functions, and unit-testable ETL transforms.',
        complexityOrSla: 'O(1) lookup, bounded RAM',
      },
      {
        layer: 'dsa',
        pattern: 'HashSet O(N) membership check & LRU bounded dedup window',
        language: 'python',
        codeExample: `from collections import OrderedDict

def has_duplicate_within_k(ids, k):
    window = OrderedDict()
    for x in ids:
        if x in window:
            return True
        window[x] = True
        if len(window) > k:
            window.popitem(last=False)
    return False`,
        keyTrap: 'Using a list for membership checks turns an O(N) pass into O(N * K) timeouts on large event arrays.',
        whenToPick: 'Interview coding screens testing duplicate detection, sliding dedup windows, or canonical key grouping.',
        complexityOrSla: 'O(N) time, O(min(N, K)) space',
      },
      {
        layer: 'pyspark',
        pattern: 'Window tie-break vs streaming dropDuplicatesWithinWatermark',
        language: 'python',
        codeExample: `from pyspark.sql import functions as F, Window

# Batch: deterministic winner on latest update + monotonic LSN
w = Window.partitionBy("order_id").orderBy(
    F.col("updated_at").desc(),
    F.col("cdc_lsn").desc(),
    F.col("event_id").desc()
)
silver = (
    raw_df.filter(F.col("order_id").isNotNull())
    .withColumn("_rn", F.row_number().over(w))
    .filter(F.col("_rn") == 1)
    .drop("_rn")
)

# Streaming: bounded state store prevents RocksDB OOM
stream_dedup = (
    stream_df
    .withWatermark("event_time", "2 hours")
    .dropDuplicates(["event_id", "event_time"])
)`,
        keyTrap: 'df.dropDuplicates(["order_id"]) without sorting picks an arbitrary row across shuffle partitions; streaming dropDuplicates without a watermark grows state forever.',
        whenToPick: 'Distributed batch dedup (Window) and Structured Streaming jobs needing bounded RocksDB state.',
        complexityOrSla: 'Shuffle on order_id; bounded state',
      },
      {
        layer: 'modeling',
        pattern: 'Bronze append-only ledger -> Silver deduped entity -> Gold facts',
        language: 'sql',
        codeExample: `-- Grain: 1 row per unique order_line_id (immutable natural key)
-- Bronze: raw_order_events (never mutated, keeps every retry + payload)
-- Silver: stg_orders (1 current row per order_id, updated_at + cdc_lsn)
-- Gold:   fct_order_items (surrogate key = hash(order_line_id, valid_from))`,
        keyTrap: 'Deleting duplicates from Bronze destroys audit trails needed to debug producer retry bugs or re-run logic after schema changes.',
        whenToPick: 'Any Medallion / Lakehouse schema separating raw replayability from clean analytics marts.',
      },
      {
        layer: 'sysdesign',
        pattern: 'Idempotency store + transactional outbox + DLQ replay',
        language: 'text',
        codeExample: `Producer (UUID idempotency_key)
  -> API writes Business Row + Outbox Row in 1 ACID tx
  -> Relay publishes Outbox to Kafka (at-least-once)
  -> Consumer checks idempotency_key in Redis/RocksDB TTL store
  -> ACID sink writes data + offset atomically; bad payloads -> DLQ`,
        keyTrap: 'Publishing to Kafka outside the DB transaction causes dual-write divergence where payments succeed but analytics events vanish.',
        whenToPick: 'Payments, order reservations, inventory decrements, and webhook ingestion at 10K+ RPS.',
      },
      {
        layer: 'cloud',
        pattern: 'dbt incremental MERGE + Slim CI unit tests (pytest / chispa)',
        language: 'sql',
        codeExample: `{{ config(
  materialized='incremental',
  unique_key='order_id',
  incremental_strategy='merge',
  on_schema_change='sync_all_columns'
) }}
SELECT * FROM {{ ref('stg_orders') }}
{% if is_incremental() %}
WHERE updated_at >= (SELECT MAX(updated_at) - INTERVAL 3 DAY FROM {{ this }})
{% endif %}
QUALIFY ROW_NUMBER() OVER (
  PARTITION BY order_id ORDER BY updated_at DESC, cdc_lsn DESC
) = 1`,
        keyTrap: 'Using MAX(updated_at) with zero lookback misses late-arriving rows committed slightly after the previous run started.',
        whenToPick: 'Production warehouse transforms in Snowflake, BigQuery, or Databricks with automated CI state comparison.',
      },
      {
        layer: 'ai',
        pattern: 'Content-hash chunk dedup + deterministic vector upsert',
        language: 'python',
        codeExample: `import hashlib

def chunk_id(doc_id: str, chunk_index: int, text: str) -> str:
    digest = hashlib.sha256(text.strip().encode("utf-8")).hexdigest()[:16]
    return f"{doc_id}::{chunk_index}::{digest}"

# Upsert skips re-embedding unchanged text and guarantees 1 vector per chunk
# Old chunks for doc_id whose hash disappeared are soft-deleted by version.`,
        keyTrap: 'Re-running an ingestion pipeline with random UUID vector IDs duplicates every document inside your vector index and floods RAG context with identical chunks.',
        whenToPick: 'Incremental RAG document syncs to Vertex AI Vector Search, Pinecone, or pgvector.',
      },
    ],
    traps: [
      {
        title: 'Timestamp-Only Tie-Breaker',
        severity: 'Critical',
        symptom: 'Backfilling yesterday produces different totals or flips order statuses between PENDING and PAID.',
        rootCause: 'Multiple updates share the exact same millisecond timestamp, so sort order depends on arbitrary file scan order.',
        fix: 'Add a monotonic sequence number (cdc_lsn, Kafka offset, or version integer) as a secondary sort key, with event_id as final tie-breaker.',
      },
      {
        title: 'Unbounded Streaming State',
        severity: 'High',
        symptom: 'Structured Streaming job runs fast for 3 days then slows to a crawl and dies with RocksDB OOM.',
        rootCause: 'Calling dropDuplicates(["event_id"]) without withWatermark() forces Spark to retain every seen ID forever.',
        fix: 'Include event_time in the watermark and dedup key list, sizing TTL slightly above your p99 late-arrival lag.',
      },
      {
        title: 'Non-Atomic Overwrite on Retry',
        severity: 'High',
        symptom: 'Dashboard shows zero rows or half-loaded metrics during a failed nightly run.',
        rootCause: 'Executing TRUNCATE TABLE followed by separate INSERT statements without a transaction boundary.',
        fix: 'Use Write-Audit-Publish (WAP), Delta/Iceberg atomic overwrite, or CREATE TEMP TABLE + SWAP/RENAME inside one transaction.',
      },
      {
        title: 'Stale Replay Overwriting Newer State',
        severity: 'Critical',
        symptom: 'Refunding or replaying last Tuesday reverts today’s SHIPPED orders back to PROCESSING.',
        rootCause: 'MERGE WHEN MATCHED UPDATE SET * lacks a freshness predicate comparing source and target versions.',
        fix: 'Guard updates with WHEN MATCHED AND s.updated_at > t.updated_at OR (s.updated_at = t.updated_at AND s.cdc_lsn > t.cdc_lsn).',
      },
    ],
    interviewQas: [
      {
        question: 'What is the difference between idempotency and deduplication?',
        signal: 'Tests conceptual precision right out of the gate.',
        modelAnswer:
          'Deduplication removes duplicate copies of a logical event inside a dataset, usually by keeping one winning row per key. Idempotency is a broader contract on an operation: whether I execute the whole job once or five times—including after partial failures or backfills—the resulting table state is identical. You can deduplicate inside an append job and still not be idempotent if re-running appends the winning row a second time.',
      },
      {
        question: 'Why do data engineers prefer at-least-once delivery plus idempotent sinks over chasing pure exactly-once transport?',
        signal: 'Checks distributed systems realism.',
        modelAnswer:
          'True end-to-end exactly-once across heterogeneous systems (say, webhooks to Kafka to Spark to Snowflake) requires tightly coupled two-phase commits that destroy throughput and fail awkwardly under network partitions. At-least-once delivery guarantees we do not silently drop revenue or compliance records, while making the sink idempotent—via partition overwrites or version-guarded MERGE—gives us the exact same correctness guarantee with far simpler recovery and replay.',
      },
      {
        question: 'How do you make a Spark job overwriting a single day partition safe when the job runs concurrently or retries?',
        signal: 'Tests dynamic partition overwrite and ACID table knowledge.',
        modelAnswer:
          'On Delta Lake or Iceberg, I use replaceWhere on the target date predicate (for example, dt = 2026-12-19) so the write commits atomically via snapshot isolation—readers never see an empty partition mid-job. On plain Parquet, I enable spark.sql.sources.partitionOverwriteMode=dynamic, write to a staging prefix first, run row-count and null DQ checks, and only then commit the partition swap. I also prevent concurrent runs for the same partition via orchestrator locks.',
      },
      {
        question: 'When is dropDuplicates dangerous in PySpark?',
        signal: 'Catches common real-world bug.',
        modelAnswer:
          'Two cases. First, in batch jobs, dropDuplicates(["order_id"]) without pre-sorting picks an arbitrary row depending on shuffle execution—I always use a Window ordered by updated_at DESC and a monotonic tie-breaker. Second, in Structured Streaming, dropDuplicates without a watermark retains every key ever seen in RocksDB state until executors OOM.',
      },
      {
        question: 'Why is a 0-day lookback window risky in dbt incremental models?',
        signal: 'Tests production dbt intuition.',
        modelAnswer:
          'Comparing updated_at > MAX(updated_at) assumes transactions commit strictly in timestamp order. In practice, a long-running transaction or delayed CDC batch often lands with an earlier updated_at than the latest row already stored. Adding a safe lookback buffer—such as 3 days—paired with an idempotent MERGE catches late arrivals cleanly without inflating row counts.',
      },
      {
        question: 'How would you handle duplicate events whose business key is valid but arrives 10 days after your streaming watermark expires?',
        signal: 'Tests Lambda/reconciliation depth.',
        modelAnswer:
          'Streaming watermarks intentionally cap memory cost, so I route records arriving past the watermark to a late-data side output or Bronze cold path instead of silently dropping them. Then a periodic batch reconciliation job—say hourly or nightly—runs an ACID MERGE against the Silver table over a longer window (14 to 30 days) using the full deterministic tie-breaker. That keeps real-time latency tight while guaranteeing eventual completeness.',
      },
      {
        question: 'How do you handle hard deletes (tombstones) in an idempotent CDC pipeline?',
        signal: 'Checks lifecycle completeness.',
        modelAnswer:
          'If you filter out delete records before deduplicating, a deleted order stays alive forever. I keep delete events with an op_type flag (I/U/D) and sequence number inside the dedup window so the delete wins when it has the highest LSN. In the MERGE statement, WHEN MATCHED AND s.op_type = D either performs a soft delete (is_deleted = true, preferred for audit/historical joins) or DELETE depending on GDPR/retention policy.',
      },
    ],
    followUps: [
      {
        topic: 'Scaling Idempotent MERGE to 10TB Tables',
        probes: [
          {
            probe: 'What happens if your MERGE scans the entire 10TB target table every hour?',
            trapToAvoid: 'Saying "just add more Spark executors" without addressing pruning.',
            answer: 'Add a partition-pruning predicate on the target side (for example, t.order_date >= CURRENT_DATE - 7) inside the MERGE ON clause. Even better, include the partition column derived from source keys or a min/max date broadcast so Delta/Iceberg/Snowflake only rewrites affected micro-partitions.',
          },
          {
            probe: 'What if a single hot customer generates 40% of duplicate events?',
            trapToAvoid: 'Assuming default hash partitioning handles skewed dedup windows.',
            answer: 'Use a two-stage dedup: first run map-side pre-aggregation (combineByKey or local dedup by full event_id before shuffling on customer/order_id), or bucket/salt the composite key during stage 1 and resolve globally in stage 2.',
          },
        ],
      },
      {
        topic: 'Out-of-Order Retries & Auditability',
        probes: [
          {
            probe: 'How do you prove to finance that your dedup job never dropped a legitimate second purchase?',
            trapToAvoid: 'Answering "we checked COUNT(*) matched roughly."',
            answer: 'Deduplicate on the true immutable natural transaction ID (payment_intent_id or order_line_id), never on (user_id, amount, date). Keep raw Bronze append-only with a reconciliation table logging raw_count = unique_valid_count + duplicate_count + dlq_count on every run.',
          },
        ],
      },
    ],
    cheatSheet: {
      explainOutLoud: [
        'Distributed systems retry by default, so duplicates and out-of-order arrivals are guaranteed—not edge cases.',
        'Deduplication collapses duplicate copies with a deterministic tie-breaker (updated_at DESC, lsn DESC, event_id DESC); idempotency guarantees re-running the entire write never double-counts.',
        'Keep Bronze append-only for replayability; enforce uniqueness and freshness-guarded MERGE in Silver; run atomic partition swaps for batch backfills.',
        'Always bound streaming dedup state with a watermark and route ultra-late events to a batch reconciliation MERGE.',
      ],
      doDont: [
        { doItem: 'Include a monotonic sequence (LSN/offset/version) in every tie-breaker.', dontItem: 'Deduplicate solely on event_ts or ingestion_time.' },
        { doItem: 'Pre-dedup the source batch before MERGE INTO.', dontItem: 'Assume MERGE ignores duplicate keys inside USING.' },
        { doItem: 'Use atomic overwrite / WAP / replaceWhere.', dontItem: 'Run TRUNCATE followed by unguarded INSERT.' },
        { doItem: 'Pair streaming dropDuplicates with withWatermark().', dontItem: 'Keep an unbounded state store in production.' },
      ],
    },
  },
  {
    dayNumber: 2,
    questionId: 'concepts-035',
    title: 'NULL Handling & Join Integrity',
    subtitle: 'Three-valued SQL logic, columnar NULL bitmasks, fan-out join protection, and safe anti-joins.',
    domainTag: 'Banking & FinTech',
    estimatedReadMinutes: 40,
    definition: {
      plainEnglish:
        'In SQL and data engines, NULL does not mean zero, empty string, or false—it means unknown or missing. Because comparisons against unknown yield UNKNOWN rather than TRUE or FALSE, sloppy filters and joins silently drop real rows or explode counts via fan-out.',
      analogy:
        'Imagine asking a bank teller "Is this locked safe NOT equal to $100?" Because nobody can see inside the locked safe, the honest answer is "I don’t know"—not "Yes." That single UNKNOWN poisons NOT IN filters across an entire query.',
      whyItMatters: [
        'A single NULL inside a NOT IN subquery causes the entire query to return zero rows silently—no syntax error, no alert, just a missing fraud report.',
        'Banking and ledger joins between accounts, transactions, and reversals break silently if NULL keys produce accidental Cartesian explosions or drop unverified transactions.',
        'Columnar engines (Parquet, BigQuery, Snowflake) store NULL presence in compact bitmaps/definition levels, which changes compression, sorting, and predicate pushdown behavior.',
      ],
      contrasts: [
        {
          term: 'NULL',
          meaning: 'Unknown or absent value in SQL three-valued logic.',
          guarantee: 'Never equals NULL (NULL = NULL is UNKNOWN).',
          example: 'Use IS NULL, IS NOT NULL, or IS NOT DISTINCT FROM.',
        },
        {
          term: 'Empty String / Zero',
          meaning: 'A known, concrete value representing zero length or numeric zero.',
          guarantee: 'Participates normally in =, !=, AVG, and joins.',
          example: 'AVG([10, 0, NULL]) returns 5.0 (ignores NULL), not 3.33.',
        },
        {
          term: 'LEFT JOIN Filter Placement',
          meaning: 'ON filters preserve unmatched left rows; WHERE filters convert LEFT JOIN into INNER JOIN.',
          guarantee: 'Crucial for preserving customers with zero activity.',
          example: 'Filter t.status = COMPLETED inside ON, not in WHERE.',
        },
      ],
    },
    underTheHood: {
      summary:
        'Columnar storage formats avoid wasting space on NULL values by storing a validity bitmap (1 bit per row) or Parquet definition levels alongside dense non-null values. During execution, SQL evaluates predicates with TRUE, FALSE, and UNKNOWN logic—WHERE keeps only TRUE rows, silently discarding both FALSE and UNKNOWN.',
      lifecycle: [
        { step: '01', title: 'Storage Bitmap Encoding', detail: 'Arrow/Parquet encode NULLs using a 1-bit validity buffer or RLE definition levels, keeping numeric arrays densely packed for SIMD scans.' },
        { step: '02', title: 'Predicate Evaluation (3VL)', detail: 'Expressions like x != 5 evaluate to UNKNOWN when x is NULL; NOT(UNKNOWN) stays UNKNOWN, and WHERE keeps only TRUE.' },
        { step: '03', title: 'Join Key Matching', detail: 'Standard equi-joins (=) never match NULL = NULL. NULL keys skew toward a single hash/sort bucket in Spark unless filtered or salted.' },
        { step: '04', title: 'Aggregate Skipping', detail: 'COUNT(*) counts rows including NULLs, whereas COUNT(col), SUM(col), AVG(col) skip NULLs—changing denominators unexpectedly.' },
      ],
      semantics: [
        { name: 'NOT IN Trap', detail: 'x NOT IN (1, 2, NULL) expands to x != 1 AND x != 2 AND x != NULL -> UNKNOWN for every single row -> empty result set.' },
        { name: 'NOT EXISTS Guarantee', detail: 'Correlated anti-join checks whether a matching row exists. Returns TRUE reliably even when subquery keys contain NULLs.' },
        { name: 'COALESCE vs NULLIF', detail: 'COALESCE(a, b) substitutes missing values; NULLIF(a, 0) prevents divide-by-zero by turning 0 into NULL safely.' },
      ],
      tieBreakerRule:
        'Default to NOT EXISTS for anti-joins, explicit IS NOT NULL guards before hash joins, and assert key uniqueness on dimension tables before every LEFT JOIN to prevent silent fan-out.',
    },
    beforeAfter: {
      scenario: 'Find active bank accounts with zero flagged fraud transactions when the fraud table contains one unlinked NULL account_id row.',
      rawInput: {
        caption: 'accounts (A-1, A-2, A-3) and flagged_txns containing a NULL account_id',
        columns: ['table', 'account_id', 'note'],
        rows: [
          ['accounts', 'A-1', 'Active checking'],
          ['accounts', 'A-2', 'Active savings'],
          ['accounts', 'A-3', 'Active wealth'],
          ['flagged_txns', 'A-2', 'Confirmed alert'],
          ['flagged_txns', 'NULL', 'Unparsed wire message'],
        ],
      },
      naiveLabel: 'Broken Naive Query (NOT IN)',
      naiveCode: `SELECT account_id
FROM accounts
WHERE account_id NOT IN (
  SELECT account_id FROM flagged_txns
);`,
      naiveOutput: {
        caption: 'Catastrophic Empty Result (0 rows returned!)',
        columns: ['account_id'],
        rows: [['(0 rows returned)']],
      },
      whyBroken:
        'Because flagged_txns contains NULL, account_id != NULL evaluates to UNKNOWN for A-1 and A-3. SQL discards every row, making it look like zero clean accounts exist.',
      correctLabel: 'NULL-Safe Anti-Join (NOT EXISTS)',
      correctCode: `SELECT a.account_id
FROM accounts a
WHERE NOT EXISTS (
  SELECT 1
  FROM flagged_txns f
  WHERE f.account_id = a.account_id
);`,
      correctOutput: {
        caption: 'Correct Result: Clean accounts accurately isolated',
        columns: ['account_id'],
        rows: [['A-1'], ['A-3']],
      },
      whyCorrect:
        'NOT EXISTS checks row existence rather than truth of every inequality, so the unlinked NULL row in flagged_txns never suppresses valid accounts.',
    },
    playbook: [
      {
        layer: 'sql',
        pattern: 'NOT EXISTS anti-join + NULL-safe equality + ON filtering',
        language: 'sql',
        codeExample: `SELECT a.account_id, COALESCE(SUM(t.amount), 0) AS settled_amt
FROM accounts a
LEFT JOIN transactions t
  ON t.account_id = a.account_id
  AND t.status = 'SETTLED'
WHERE NOT EXISTS (
  SELECT 1 FROM blocked_accounts b
  WHERE b.account_id = a.account_id
)
GROUP BY a.account_id;`,
        keyTrap: 'Moving AND t.status = SETTLED into WHERE silently deletes accounts with zero settled transactions.',
        whenToPick: 'Any reconciliation, churn, exclusion, or zero-activity reporting query.',
      },
      {
        layer: 'python',
        pattern: 'Explicit None normalization & safe numeric guards',
        language: 'python',
        codeExample: `def safe_ratio(num, den):
    if num is None or den in (None, 0):
        return None
    return round(num / den, 4)

clean_txns = [
    t for t in raw_txns
    if t.get("account_id") is not None
]`,
        keyTrap: 'Writing if not val treats legitimate numeric 0 and False identically to None, dropping valid zero-balance accounts.',
        whenToPick: 'Python validation layers and pre-join record cleaning.',
      },
      {
        layer: 'dsa',
        pattern: 'HashMap lookup filtering null/invalid keys upfront',
        language: 'python',
        codeExample: `def index_accounts(rows):
    index = {}
    orphans = []
    for r in rows:
        key = r.get("account_id")
        if key is None:
            orphans.append(r)
        else:
            index[key] = r
    return index, orphans`,
        keyTrap: 'Allowing None as a dictionary key merges unrelated orphaned records into a single bogus bucket.',
        whenToPick: 'In-memory join algorithms, dictionary indexing, and data-cleaning loops.',
      },
      {
        layer: 'pyspark',
        pattern: 'eqNullSafe vs pre-join NULL split (avoiding single-partition skew)',
        language: 'python',
        codeExample: `from pyspark.sql import functions as F

# Filter out NULL keys before join to prevent massive NULL-key skew
valid_txns = txns_df.filter(F.col("account_id").isNotNull())
orphan_txns = txns_df.filter(F.col("account_id").isNull())

joined = valid_txns.join(accounts_df, on="account_id", how="left")
# Use eqNullSafe only when NULL == NULL is intentionally desired:
# df1.join(df2, df1.k.eqNullSafe(df2.k), "inner")`,
        keyTrap: 'Joining two multi-TB tables where 15% of keys are NULL creates extreme skew on the single executor hashing NULL (or massive Cartesian blowup with eqNullSafe).',
        whenToPick: 'Large Spark ETL joins over imperfectly populated event keys.',
      },
      {
        layer: 'modeling',
        pattern: 'Unknown/Inferred Dimension Member (Surrogate Key -1 / 0)',
        language: 'sql',
        codeExample: `-- Reserve surrogate key -1 in dim_account for missing/unlinked events
-- Reserve surrogate key -2 for not-applicable records
SELECT
  t.txn_id,
  COALESCE(a.account_sk, -1) AS account_sk,
  t.amount
FROM stg_txns t
LEFT JOIN dim_account a ON t.account_id = a.account_id;`,
        keyTrap: 'Leaving foreign keys NULL inside Gold fact tables forces every BI analyst to remember LEFT JOIN instead of INNER JOIN.',
        whenToPick: 'Dimensional Star Schemas where referential integrity and clean BI slicing matter.',
      },
      {
        layer: 'sysdesign',
        pattern: 'Quarantine DLQ + schema validation gate for NULL critical keys',
        language: 'text',
        codeExample: `Incoming Transaction
  -> Schema Gate (non-null: txn_id, account_id, currency, amount)
     |-- Valid   -> Silver Ledger (strict NOT NULL constraints)
     |-- Invalid -> Quarantine Table + Alert (metric: null_key_rate_pct)`,
        keyTrap: 'Coalescing missing financial amounts to 0 masks upstream parser regressions and corrupts ledger reconciliation.',
        whenToPick: 'FinTech, payments, and regulatory reporting pipelines.',
      },
      {
        layer: 'cloud',
        pattern: 'Data Contracts & dbt not_null / relationships tests',
        language: 'yaml',
        codeExample: `models:
  - name: fct_bank_transactions
    columns:
      - name: account_id
        tests:
          - not_null
          - relationships:
              to: ref('dim_accounts')
              field: account_id
      - name: txn_id
        tests:
          - not_null
          - unique`,
        keyTrap: 'Warning-only DQ checks get ignored until an executive spots missing revenue in a board deck.',
        whenToPick: 'Production dbt / Great Expectations / Soda pipelines enforcing SLAs.',
      },
      {
        layer: 'ai',
        pattern: 'Safe metadata filtering & missing-field handling in RAG',
        language: 'python',
        codeExample: `# Avoid dropping valid docs when optional metadata (e.g. region) is absent
def build_filter(user_region: str | None):
    if not user_region:
        return None
    return {"region": {"$in": [user_region, "GLOBAL"]}}`,
        keyTrap: 'Indexing None/null strings as literal "null" breaks vector metadata filters and injects noise into prompts.',
        whenToPick: 'Structured metadata filters accompanying hybrid semantic search.',
      },
    ],
    traps: [
      {
        title: 'Silent NOT IN Collapse',
        severity: 'Critical',
        symptom: 'Exclusion query returns 0 rows the day one dirty upstream record lands with NULL.',
        rootCause: 'Three-valued SQL logic causes x != NULL to return UNKNOWN across every row.',
        fix: 'Replace NOT IN with NOT EXISTS or a LEFT JOIN ... WHERE right.key IS NULL.',
      },
      {
        title: 'Silent Fan-Out Join',
        severity: 'Critical',
        symptom: 'Total ledger balance doubles after adding a seemingly harmless LEFT JOIN to dim_customer.',
        rootCause: 'Right-hand table has duplicate keys (multiple addresses or SCD2 history rows without current flag).',
        fix: 'Assert uniqueness on the join key, add is_current = TRUE, and compare pre-join vs post-join row counts in CI.',
      },
      {
        title: 'LEFT JOIN Turned Into INNER JOIN',
        severity: 'High',
        symptom: 'Zero-activity accounts disappear from monthly compliance reports.',
        rootCause: 'Filtering the right-hand table inside WHERE instead of the JOIN ON clause.',
        fix: 'Keep right-table predicates in ON, or explicitly include OR right.col IS NULL.',
      },
      {
        title: 'AVG() Denominator Distortion',
        severity: 'Medium',
        symptom: 'Average balance jumps overnight because NULL balances were ignored instead of treated as $0.',
        rootCause: 'AVG(balance) divides by COUNT(balance), not COUNT(*).',
        fix: 'Decide explicitly per business metric: COALESCE(balance, 0) when missing means zero; keep NULL when missing means unmeasured.',
      },
    ],
    interviewQas: [
      {
        question: 'Why does SELECT * FROM a WHERE id NOT IN (SELECT id FROM b) return zero rows if b has a single NULL?',
        signal: 'Classic SQL fundamentals screen.',
        modelAnswer:
          'SQL uses three-valued logic: TRUE, FALSE, and UNKNOWN. NOT IN expands to a chain of AND inequalities. As soon as one element in the subquery is NULL, id != NULL evaluates to UNKNOWN, making the entire AND expression UNKNOWN. Because WHERE only returns rows where the predicate is TRUE, zero rows survive. I always use NOT EXISTS or LEFT JOIN ... IS NULL instead.',
      },
      {
        question: 'What is the difference between COUNT(*), COUNT(1), and COUNT(column)?',
        signal: 'Checks aggregate precision.',
        modelAnswer:
          'COUNT(*) and COUNT(1) both count every row in the group regardless of NULLs—modern optimizers execute them identically. COUNT(column) counts only rows where that specific column is NOT NULL. That makes COUNT(DISTINCT col) also ignore NULLs by default.',
      },
      {
        question: 'In a LEFT JOIN, when does putting a condition in WHERE vs ON change the result?',
        signal: 'Tests join semantics clarity.',
        modelAnswer:
          'Conditions inside ON restrict which right-hand rows can match, while still preserving unmatched left-hand rows padded with NULLs. Conditions inside WHERE run after the join, so checking right.status = ACTIVE rejects those NULL-padded rows and effectively turns the LEFT JOIN back into an INNER JOIN.',
      },
      {
        question: 'How do you handle NULL keys during a massive PySpark join without causing skew or Cartesian blowup?',
        signal: 'Tests distributed execution fluency.',
        modelAnswer:
          'Standard Spark equi-joins never match NULL with NULL anyway, yet Spark can still waste shuffle resources routing NULL keys together or crash if someone turns on eqNullSafe. I split NULL keys out before the join, join only valid non-null keys, and union the NULL-key rows back (or send them to a quarantine audit table) with NULL placeholder columns.',
      },
      {
        question: 'How does Parquet represent NULLs efficiently on disk?',
        signal: 'Checks columnar internals.',
        modelAnswer:
          'Parquet uses definition levels (Dremel encoding) compressed with run-length encoding. If a column is mostly non-null or mostly null, the definition stream compresses down to a few bytes while keeping actual values densely packed without wasting 8 bytes per missing number.',
      },
      {
        question: 'How should a Dimensional Star Schema handle transactions whose customer_id is temporarily missing?',
        signal: 'Tests Kimball modeling maturity.',
        modelAnswer:
          'Instead of storing NULL foreign keys in the fact table or dropping the financial transaction, I map missing keys to a dedicated Unknown Member row in dim_customer (surrogate key -1). That preserves exact revenue totals and lets BI analysts use fast INNER JOINs while still seeing how much volume is unattributed.',
      },
    ],
    followUps: [
      {
        topic: 'Reconciliation & Financial Correctness',
        probes: [
          {
            probe: 'When would you reject a record with NULL versus coercing it to a default?',
            trapToAvoid: 'Saying "always coalesce NULLs to 0 so dashboards don’t look broken."',
            answer: 'Reject/quarantine NULL on primary keys, foreign keys tied to money, timestamps, or currency codes. Coalesce to 0 only when the domain explicitly defines absence as zero (for example, discount_amount when no coupon was applied). Never mask missing measurements as fake zeros.',
          },
        ],
      },
    ],
    cheatSheet: {
      explainOutLoud: [
        'NULL means unknown—never zero, never empty string—and comparisons yield UNKNOWN in SQL three-valued logic.',
        'Always replace NOT IN with NOT EXISTS or LEFT JOIN ... IS NULL to defeat NULL poisoning.',
        'Place right-table filters inside LEFT JOIN ON to preserve unmatched rows, and test uniqueness before joining to prevent fan-out.',
        'Split NULL keys out of huge Spark joins and use -1 Unknown Members in Gold Star Schemas.',
      ],
      doDont: [
        { doItem: 'Use NOT EXISTS for anti-joins.', dontItem: 'Use NOT IN on nullable subqueries.' },
        { doItem: 'Use IS NULL / IS NOT DISTINCT FROM.', dontItem: 'Write col = NULL or col != NULL.' },
        { doItem: 'Put right-table filters in LEFT JOIN ON.', dontItem: 'Filter right-table columns inside WHERE unintentionally.' },
        { doItem: 'Quarantine NULL amounts/keys in FinTech.', dontItem: 'Silently coalesce missing money to 0.' },
      ],
    },
  },
  {
    dayNumber: 3,
    questionId: 'concepts-019',
    title: 'Event Time vs. Processing Time',
    subtitle: 'Watermarks, late-arriving data, ASOF lookups, and reliable mobility telemetry under offline disconnects.',
    domainTag: 'Mobility & H3',
    estimatedReadMinutes: 45,
    definition: {
      plainEnglish:
        'Event time is when something actually happened on the device (the rider requested a trip at 10:02:15). Processing time is when your pipeline server finally received and computed it (10:18:40 after driving through a tunnel). Mixing them up warps metrics during outages, traffic spikes, and historical backfills.',
      analogy:
        'Imagine reading postcards mailed from vacation. Event time is the date written on the card; processing time is the day it finally drops through your mail slot. Grouping your trip diary by mail-slot arrival makes a delayed postcard from Rome look like it happened in New York.',
      whyItMatters: [
        'Ride-sharing drivers lose cell service in tunnels and underground garages; batches of GPS pings arrive minutes or hours late.',
        'Aggregating by processing time creates artificial spikes after outages and produces different numbers every time you backfill.',
        'Surge pricing, ETAs, and fraud rules need ASOF joins—matching each trip against the exact surge multiplier valid at event time, not when the job ran.',
      ],
      contrasts: [
        {
          term: 'Event Time',
          meaning: 'Timestamp recorded when the real-world event occurred.',
          guarantee: 'Deterministic, reproducible results during replays and backfills.',
          example: 'trip_requested_at = 2026-12-21T10:02:15Z.',
        },
        {
          term: 'Ingestion Time',
          meaning: 'Timestamp when the broker/gateway received the record.',
          guarantee: 'Useful for measuring transport lag (ingestion_time - event_time).',
          example: 'kafka_append_ts = 2026-12-21T10:09:42Z.',
        },
        {
          term: 'Processing Time',
          meaning: 'Wall-clock time on the worker executing the query right now.',
          guarantee: 'Lowest latency, zero watermark wait, but non-reproducible.',
          example: 'CURRENT_TIMESTAMP() inside a streaming worker.',
        },
      ],
    },
    underTheHood: {
      summary:
        'Streaming engines track progress using a watermark: a moving heuristic timestamp saying "we believe almost all events older than T have arrived." Setting watermark W = max_event_time - allowed_lateness lets the engine close old windows, emit finalized aggregates, and reclaim RAM/RocksDB state without waiting forever.',
      lifecycle: [
        { step: '01', title: 'Producer Clock Capture', detail: 'Stamp event_time in UTC epoch/ISO at the mobile client, alongside monotonic sequence and ingestion_time to detect skewed device clocks.' },
        { step: '02', title: 'Lag Measurement & Monitoring', detail: 'Continuously track p50/p95/p99 of (ingestion_time - event_time) per city and app version to size your watermark empirically.' },
        { step: '03', title: 'Watermark Advancement', detail: 'In Spark/Flink, watermark advances monotonically to max(event_time) - delayThreshold as each micro-batch finishes.' },
        { step: '04', title: 'Window Closure & Late Routing', detail: 'Windows ending before watermark finalize and evict state; events arriving after closure go to a late side-output / Bronze reconciliation path.' },
      ],
      semantics: [
        { name: 'Update Output Mode', detail: 'Emits updated window totals as late events arrive within the watermark. Great for live dashboards.' },
        { name: 'Append Output Mode', detail: 'Holds each window silent until the watermark passes window.end, then emits one final immutable row. Ideal for downstream Parquet/Iceberg.' },
        { name: 'ASOF Join Semantics', detail: 'Matches each event row to the latest prior reference record (ref.ts <= event.ts) without scanning future values (zero data leakage).' },
      ],
      tieBreakerRule:
        'Always normalize timestamps to UTC before windowing, reject or flag absurd future client clocks (event_time > ingestion_time + 5 min), and pair short streaming watermarks with periodic batch reconciliation.',
    },
    beforeAfter: {
      scenario: 'Three ride requests happen during the 10:00–10:05 surge window, but one driver exits a tunnel at 10:07 and uploads delayed pings.',
      rawInput: {
        caption: 'Raw ride events with client event_time vs server processing_time',
        columns: ['trip_id', 'city', 'event_time', 'processing_time', 'fare_usd'],
        rows: [
          ['T-1', 'NYC', '10:01:00', '10:01:02', '24.00'],
          ['T-2', 'NYC', '10:03:00', '10:03:01', '30.00'],
          ['T-3', 'NYC', '10:04:10', '10:07:22', '42.00'],
        ],
      },
      naiveLabel: 'Broken Processing-Time Window (5-min buckets)',
      naiveCode: `SELECT DATE_TRUNC('5 min', processing_time) AS bucket,
       COUNT(*) AS trips, SUM(fare_usd) AS revenue
FROM ride_events
GROUP BY 1;`,
      naiveOutput: {
        caption: 'Distorted Revenue: T-3 pushed into 10:05 window, mispricing surge',
        columns: ['bucket', 'trips', 'revenue'],
        rows: [
          ['10:00', '2', '54.00'],
          ['10:05', '1', '42.00'],
        ],
      },
      whyBroken:
        'Using processing_time assigns the delayed tunnel trip to the wrong 5-minute window, triggering phantom surge spikes at 10:05 and making replays irreproducible.',
      correctLabel: 'Event-Time Window with 10-Min Watermark',
      correctCode: `SELECT DATE_TRUNC('5 min', event_time) AS bucket,
       COUNT(*) AS trips, SUM(fare_usd) AS revenue
FROM ride_events
WHERE event_time <= ingestion_time + INTERVAL '5 minutes'
GROUP BY 1;`,
      correctOutput: {
        caption: 'Accurate Window: All 3 trips counted in 10:00–10:05',
        columns: ['bucket', 'trips', 'revenue'],
        rows: [['10:00', '3', '96.00']],
      },
      whyCorrect:
        'Grouping by UTC event_time reproduces the identical truth whether computed live with a 10-minute watermark or backfilled six months later.',
    },
    playbook: [
      {
        layer: 'sql',
        pattern: 'ASOF nearest-prior join for point-in-time surge pricing',
        language: 'sql',
        codeExample: `-- BigQuery / Snowflake / DuckDB ASOF pattern (zero future leakage)
SELECT r.trip_id, r.event_time, s.surge_multiplier
FROM rides r
LEFT JOIN surge_updates s
  ON s.h3_cell = r.h3_cell
  AND s.effective_at <= r.event_time
QUALIFY ROW_NUMBER() OVER (
  PARTITION BY r.trip_id
  ORDER BY s.effective_at DESC
) = 1;`,
        keyTrap: 'Joining only on h3_cell and date leaks future surge prices onto earlier trips and multiplies rows.',
        whenToPick: 'Point-in-time feature joins, FX rates, ad prices, and surge lookup tables.',
      },
      {
        layer: 'python',
        pattern: 'Normalize mixed ISO/epoch timestamps cleanly to UTC',
        language: 'python',
        codeExample: `from datetime import datetime, timezone

def parse_utc(raw):
    if isinstance(raw, (int, float)):
        # Handle milliseconds vs seconds
        ts = raw / 1000.0 if raw > 1e12 else raw
        return datetime.fromtimestamp(ts, tz=timezone.utc)
    dt = datetime.fromisoformat(str(raw).replace("Z", "+00:00"))
    return dt.astimezone(timezone.utc)`,
        keyTrap: 'Mixing naive local datetimes and aware UTC datetimes either crashes or silently shifts events by 5–8 hours across DST transitions.',
        whenToPick: 'Ingestion parsers accepting mobile, web, and third-party timestamps.',
      },
      {
        layer: 'dsa',
        pattern: 'Max-heap K-nearest spatial candidates around rider point',
        language: 'python',
        codeExample: `import heapq

def k_closest_drivers(drivers, rx, ry, k):
    heap = []
    for d_id, x, y in drivers:
        dist_sq = (x - rx) ** 2 + (y - ry) ** 2
        if len(heap) < k:
            heapq.heappush(heap, (-dist_sq, d_id))
        elif -dist_sq > heap[0][0]:
            heapq.heapreplace(heap, (-dist_sq, d_id))
    return [d_id for _, d_id in sorted(heap, reverse=True)]`,
        keyTrap: 'Sorting all N drivers when you only need the closest K wastes O(N log N) time instead of O(N log K).',
        whenToPick: 'Spatial top-K matching, real-time nearest-driver selection, and bounded priority queues.',
      },
      {
        layer: 'pyspark',
        pattern: 'Structured Streaming watermark + event-time windowing',
        language: 'python',
        codeExample: `from pyspark.sql import functions as F

windowed = (
    gps_stream
    .withWatermark("event_time", "10 minutes")
    .dropDuplicates(["ping_id", "event_time"])
    .groupBy(
        F.window("event_time", "5 minutes"),
        F.col("h3_res7")
    )
    .agg(F.countDistinct("driver_id").alias("active_drivers"))
)`,
        keyTrap: 'Using a tiny watermark drops tunnel pings; using a 24-hour watermark balloons state store memory and delays append-mode output by a full day.',
        whenToPick: 'Live streaming metrics with bounded memory and predictable emission latency.',
      },
      {
        layer: 'modeling',
        pattern: 'Separate event_ts, ingested_ts, and processed_ts on every fact',
        language: 'sql',
        codeExample: `-- Fact table timestamp triad
CREATE TABLE fct_trips (
  trip_id        STRING,
  event_ts_utc   TIMESTAMP,  -- When rider requested (business truth)
  ingested_ts_utc TIMESTAMP, -- When gateway received (SLA lag metric)
  processed_ts_utc TIMESTAMP -- When dbt/Spark wrote row (lineage)
)
PARTITION BY DATE(event_ts_utc);`,
        keyTrap: 'Partitioning by processed_ts instead of event_ts scatters historical backfills into today’s partition and breaks BI pruning.',
        whenToPick: 'Every analytical fact table supporting late arrivals, auditing, or lag SLAs.',
      },
      {
        layer: 'sysdesign',
        pattern: 'Fast streaming path + late side-output + batch backfill merge',
        language: 'text',
        codeExample: `Mobile GPS -> Kafka (partition by h3_cell)
  -> Streaming Engine (10m watermark)
       |-- On-time  -> Live Surge / Redis (sub-sec)
       |-- Too Late -> Late Side-Output -> GCS Bronze
  -> Nightly Batch Reconciliation -> MERGE Iceberg Silver (30d window)`,
        keyTrap: 'Forcing one streaming job to wait 7 days for stragglers ruins live ETA latency and costs 10x more memory.',
        whenToPick: 'Mobility, IoT telemetry, ad impressions, and financial event streams.',
      },
      {
        layer: 'cloud',
        pattern: 'Geospatial Indexing: H3 hexagons vs S2 cells vs polygon joins',
        language: 'text',
        codeExample: `H3 (Uber Hexagons): Equal neighbor distance across all 6 adjacent cells.
  -> Best for surge rings, supply/demand smoothing, driver density maps.
S2 (Google Hilbert Curve): Strict hierarchical parent-child containment.
  -> Best for geofencing, exact prefix range scans, BigQuery spatial joins.
Raw ST_CONTAINS Polygon Joins: Most expensive—filter by H3/S2 index first!`,
        keyTrap: 'Joining 100M GPS pings against 500 city polygons using raw ST_CONTAINS without H3/S2 pre-bucketing causes O(N * M) CPU blowouts.',
        whenToPick: 'Ride-sharing, delivery routing, geofencing, and spatial warehouse analytics.',
      },
      {
        layer: 'ai',
        pattern: 'Temporal validity filtering for RAG knowledge freshness',
        language: 'python',
        codeExample: `# Filter embeddings by effective_at <= query_ts AND (expires_at IS NULL OR expires_at > query_ts)
# Prevents outdated policy docs from contaminating answers after a price or SLA change.`,
        keyTrap: 'Embedding static snapshots without event-time validity metadata makes AI assistants cite expired 2024 pricing rules.',
        whenToPick: 'Customer support, policy, and real-time market intelligence RAG systems.',
      },
    ],
    traps: [
      {
        title: 'Client Clock Skew (Future Timestamps)',
        severity: 'Critical',
        symptom: 'One buggy phone with its clock set to 2029 advances the global watermark by 3 years and drops every real event in the stream.',
        rootCause: 'Advancing watermark directly off unvalidated client event_time.',
        fix: 'Clamp or quarantine timestamps where event_time > ingestion_time + 5 minutes before watermark calculation.',
      },
      {
        title: 'Silent DST / Timezone Shift',
        severity: 'High',
        symptom: 'Revenue dips or doubles for 1 hour every spring and fall.',
        rootCause: 'Storing naive local timestamps without UTC offset conversion.',
        fix: 'Store all event timestamps strictly as UTC; convert to city timezone only at the presentation/BI layer.',
      },
      {
        title: 'Idle Partition Watermark Stall',
        severity: 'High',
        symptom: 'Windowed output stops firing even though traffic is flowing steadily.',
        rootCause: 'One low-traffic city Kafka partition receives zero events, freezing the global min-watermark across partitions.',
        fix: 'Enable idle-source timeout in Flink/Dataflow or rebalance partitions away from sparse geographic keys.',
      },
    ],
    interviewQas: [
      {
        question: 'Explain event time, ingestion time, and processing time with a mobility example.',
        signal: 'Core streaming distinction.',
        modelAnswer:
          'When a rider books a car inside a garage at 10:01, that is event time. When the phone reconnects and our Kafka gateway receives the request at 10:06, that is ingestion time—the 5-minute gap measures network lag. When our Spark cluster finishes computing the surge tile at 10:06:03, that is processing time. We always aggregate business KPIs on event time, monitor SLAs using ingestion minus event time, and reserve processing time only for operational debugging.',
      },
      {
        question: 'How do you choose the right watermark delay threshold?',
        signal: 'Checks empirical engineering judgment.',
        modelAnswer:
          'I plot the historical distribution of ingestion_time minus event_time. If p99 lag is 8 minutes, I might pick a 10-minute watermark for real-time metrics—capturing 99% of events on time while keeping state memory modest. The remaining 1% late tail goes to a side output reconciled by a nightly batch MERGE so accuracy reaches 100% eventually.',
      },
      {
        question: 'What happens if a single user phone sends an event dated 5 years in the future?',
        signal: 'Catches notorious production outage.',
        modelAnswer:
          'If unguarded, that single bad timestamp spikes the watermark 5 years ahead, causing every real-time event arriving afterward to be classified as wildly late and silently dropped. I enforce a sanity gate before watermarking: any event more than 5 minutes ahead of server ingestion time gets routed to quarantine or clamped with a clock_skew_flag.',
      },
      {
        question: 'How do H3 hexagons compare to S2 cells for ride-sharing analytics?',
        signal: 'Strong domain depth for Day 03.',
        modelAnswer:
          'H3 divides the globe into hexagons where all 6 neighbors share the exact same center-to-center distance, which eliminates diagonal distortion when smoothing surge multipliers or k-ring driver density. S2 uses square cells along a Hilbert curve with strict hierarchical containment, making S2 ideal for exact geofence hierarchies and range-prefix indexing in databases. For spatial polygon joins, I pre-bucket coordinates with H3 or S2 first before running expensive point-in-polygon checks.',
      },
      {
        question: 'Why does an ASOF join matter for surge pricing analytics?',
        signal: 'Checks temporal correctness.',
        modelAnswer:
          'Surge multipliers change asynchronously—say at 10:00 and 10:07. A trip requested at 10:04 must match the 10:00 multiplier, not 10:07. An ASOF join pairs each event with the most recent prior update (effective_at <= event_time), eliminating both row fan-out and future data leakage.',
      },
      {
        question: 'How do Append mode and Update mode differ when writing streaming windows?',
        signal: 'Tests Spark/Flink sink semantics.',
        modelAnswer:
          'Update mode emits a fresh total every time a window changes, which requires an upsert-capable sink like Redis or Delta MERGE. Append mode emits a row exactly once after the watermark closes the window, which works cleanly with immutable Parquet/Iceberg files at the cost of waiting for the watermark duration.',
      },
    ],
    followUps: [
      {
        topic: 'Handling Extreme Late Data Without Rebuilding Everything',
        probes: [
          {
            probe: 'What if a batch of 500K offline driver trips arrives 48 hours late?',
            trapToAvoid: 'Saying "raise the streaming watermark to 72 hours."',
            answer: 'Keep the streaming watermark tight (minutes, not days). Capture late arrivals in Bronze/side-output, then let an automated backfill job trigger partition-level recomputation or ACID MERGE only for the affected event_date partitions.',
          },
        ],
      },
    ],
    cheatSheet: {
      explainOutLoud: [
        'Event time is business truth; ingestion time measures lag; processing time is only worker clock.',
        'Size watermarks from p99 lag distributions, guard against future client clocks, and handle the late tail via side-output + batch MERGE.',
        'Use ASOF joins (ref.ts <= event.ts) to prevent future leakage on surge, FX, and pricing lookups.',
        'Pre-bucket spatial joins with H3 (uniform neighbor distance) or S2 (strict hierarchy) before polygon intersection.',
      ],
      doDont: [
        { doItem: 'Store all event timestamps in UTC.', dontItem: 'Mix naive local times across timezones.' },
        { doItem: 'Validate/quarantine future client timestamps.', dontItem: 'Let one bad clock advance the global watermark.' },
        { doItem: 'Partition facts by DATE(event_ts_utc).', dontItem: 'Partition facts by pipeline run date.' },
        { doItem: 'Pre-index coordinates with H3/S2.', dontItem: 'Run raw O(N*M) ST_CONTAINS joins.' },
      ],
    },
  },
];
