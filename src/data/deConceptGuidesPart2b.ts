import { DeConceptGuide } from './deConceptGuidesTypes';

export const DE_CONCEPT_GUIDES_DAYS_11_TO_14: DeConceptGuide[] = [
  {
    dayNumber: 11,
    questionId: 'concepts-015',
    title: 'Join Execution Cost & Project Arcs (Part 1)',
    subtitle: 'Broadcast Hash vs Sort-Merge vs Grace Hash Join, star join ordering, and connecting SQL -> Python -> Modeling -> Spark.',
    domainTag: 'End-to-End SQL → Python → Modeling → Spark',
    estimatedReadMinutes: 45,
    definition: {
      plainEnglish:
        'Distributed join strategy determines whether a pipeline finishes in 8 seconds or stalls for 3 hours out of memory. Understanding the cost profile of Broadcast Hash Join, Sort-Merge Join, and Grace Hash Join lets you connect SQL queries, dimensional schemas, and Spark physical plans into one cohesive design.',
      analogy:
        'To match 10 million delivery orders against 500 city zones, Broadcast copies the tiny 500-zone cheat sheet to every clerk’s desk (instant!). Sort-Merge alphabetizes both huge stacks of orders and zones separately, then zips them together. Grace Hash splits huge stacks into matching numbered bins on disk so neither overflows the desk.',
      whyItMatters: [
        'Choosing Broadcast vs Sort-Merge can shift runtime by 50x and eliminate terabytes of network shuffle.',
        'Star-join ordering matters: filtering selective dimensions BEFORE joining huge fact tables prevents intermediate row explosion.',
        'End-to-end interviews test whether your SQL logic, Python memory profile, Star Schema grain, and Spark physical plan tell the exact same story.',
      ],
      contrasts: [
        { term: 'Broadcast Hash Join', meaning: 'Broadcast small table (<100MB) to all executors.', guarantee: 'Zero shuffle on the big table; fastest possible.', example: '5TB trips JOIN 15MB city_zones.' },
        { term: 'Sort-Merge Join', meaning: 'Shuffle both sides by join key, sort, then stream-merge.', guarantee: 'Scales reliably to multi-TB joins without RAM blowup.', example: '5TB trips JOIN 2TB payments on trip_id.' },
        { term: 'Grace Hash / Shuffled Hash', meaning: 'Partition both sides by hash(key); build hash table per partition.', guarantee: 'No sort step needed, but risks OOM if one side exceeds partition RAM.', example: 'Medium-large unbalanced joins.' },
      ],
    },
    underTheHood: {
      summary:
        'Spark’s Catalyst optimizer checks table size statistics and join hints to choose a physical join operator. When one side is below autoBroadcastJoinThreshold, Catalyst picks BroadcastExchange. Otherwise it adds Exchange (shuffle) + Sort nodes on both sides and executes SortMergeJoin—streaming rows cleanly from disk if needed. Always inspect EXPLAIN FORMATTED for unintended Cartesian NestedLoop joins.',
      lifecycle: [
        { step: '01', title: 'Predicate Pushdown', detail: 'Apply selective filters as early as possible (before Exchange/shuffle) to shrink bytes crossing the network.' },
        { step: '02', title: 'Join Strategy Selection', detail: 'Broadcast small dims (<100MB), use ShuffledHash if partition fits comfortably in RAM, else SortMergeJoin.' },
        { step: '03', title: 'Star Join Ordering', detail: 'Filter dimensions first, join selective dim to fact, defer wide 1:N detail joins until after aggregation.' },
        { step: '04', title: 'Plan Verification', detail: 'Inspect EXPLAIN for BroadcastExchange vs Exchange hashpartitioning, avoiding unintended BroadcastNestedLoopJoin.' },
      ],
      semantics: [
        { name: 'Broadcast Timeout', detail: 'Occurs when a dimension exceeds driver memory or hangs collecting; fix by updating stats or lowering threshold.' },
        { name: 'Row Explosion / Fan-Out', detail: 'Joining fact -> bridge_1 (1:M) -> bridge_2 (1:N) creates M*N intermediate rows before GROUP BY.' },
        { name: 'Min-Heap K-Way Merge', detail: 'Exact DSA algorithm behind Sort-Merge spilling and merging K sorted streaming partitions in O(N log K).' },
      ],
      tieBreakerRule:
        'Always filter and aggregate before expanding joins, verify table stats before trusting Broadcast hints, and read EXPLAIN plans bottom-up to confirm zero accidental Cartesian joins.',
    },
    beforeAfter: {
      scenario: 'Join 5B rideshare trips with a 15MB filtered city table (only 3 active launch cities) and compute revenue.',
      rawInput: {
        caption: 'Cluster join inputs',
        columns: ['table', 'rows', 'size'],
        rows: [['trips', '5 Billion', '1.8 TB'], ['cities (filtered)', '3 rows', '1 KB']],
      },
      naiveLabel: 'Unnecessary Sort-Merge Join (shuffles 1.8 TB across network!)',
      naiveCode: `-- Stale stats or broadcast disabled forces full SortMergeJoin
SELECT c.city_name, SUM(t.fare) FROM trips t JOIN cities c ON t.city_id = c.city_id GROUP BY 1;`,
      naiveOutput: {
        caption: 'Network bottleneck: 1.8TB shuffled & sorted just to filter 3 cities',
        columns: ['shuffle_bytes', 'runtime'],
        rows: [['1,800 GB', '9m 40s']],
      },
      whyBroken:
        'Shuffling a 1.8TB fact table to match a 1KB dimension wastes massive network bandwidth, disk I/O, and sort CPU.',
      correctLabel: 'Broadcast Hash Join + Early Filter Pushdown',
      correctCode: `SELECT /*+ BROADCAST(c) */ c.city_name, SUM(t.fare)
FROM trips t
JOIN cities c ON t.city_id = c.city_id
WHERE t.trip_date >= '2026-12-01'
GROUP BY 1;`,
      correctOutput: {
        caption: 'Zero Fact Shuffle: 1KB broadcast + local hash probe',
        columns: ['shuffle_bytes', 'runtime'],
        rows: [['~1 KB (broadcast)', '11s']],
      },
      whyCorrect:
        'Broadcasting the tiny dimension keeps every byte of trips stationary inside its original executor.',
    },
    playbook: [
      { layer: 'sql', pattern: 'Aggregate before joining 1:N siblings (prevents M*N fan-out)', language: 'sql', codeExample: `WITH trip_tips AS (SELECT trip_id, SUM(tip) AS tip FROM tips GROUP BY 1),
     trip_fees AS (SELECT trip_id, SUM(fee) AS fee FROM fees GROUP BY 1)
SELECT t.trip_id, COALESCE(tp.tip, 0), COALESCE(tf.fee, 0)
FROM trips t LEFT JOIN trip_tips tp ON t.trip_id = tp.trip_id
LEFT JOIN trip_fees tf ON t.trip_id = tf.trip_id;`, keyTrap: 'Joining tips and fees directly onto trips multiplies every tip row by every fee row.', whenToPick: 'Multi-fact star joins and analytics rollups.' },
      { layer: 'python', pattern: 'Memory-safe lazy JSONL generator pipeline', language: 'python', codeExample: `def stream_valid_trips(path):
    with open(path, "r", encoding="utf-8") as fh:
        for line in fh:
            row = json.loads(line)
            if row.get("status") == "COMPLETED":
                yield row`, keyTrap: 'Calling f.readlines() on a 50GB file crashes a 4GB worker immediately with MemoryError.', whenToPick: 'Streaming ETL pre-processing with O(1) memory overhead.' },
      { layer: 'dsa', pattern: 'Min-heap merge of K sorted streaming partitions', language: 'python', codeExample: `import heapq

def merge_k_sorted(streams):
    heap = []
    for s_idx, it in enumerate(streams):
        val = next(it, None)
        if val is not None:
            heapq.heappush(heap, (val, s_idx, it))
    while heap:
        val, s_idx, it = heapq.heappop(heap)
        yield val
        nxt = next(it, None)
        if nxt is not None:
            heapq.heappush(heap, (nxt, s_idx, it))`, keyTrap: 'Concatenating K streams and sorting takes O(N log N) and blows up RAM; min-heap streams in O(N log K) time and O(K) RAM.', whenToPick: 'External sort-merge, log merging, and Spark spill readers.' },
      { layer: 'pyspark', pattern: 'Explicit broadcast + AQE coalesce for 5TB fact joins', language: 'python', codeExample: `from pyspark.sql import functions as F
joined = trips_df.join(F.broadcast(cities_df), "city_id", "inner")`, keyTrap: 'Never broadcast a DataFrame whose size isn’t bounded after filtering—driver OOM kills the entire application.', whenToPick: 'Star-schema enrichment joins.' },
      { layer: 'modeling', pattern: 'Rideshare dispatch fact & conformed dimensions', language: 'sql', codeExample: `-- fct_trips (grain: 1 row per trip_id) joined to dim_city, dim_driver, dim_rider, dim_date`, keyTrap: 'Embedding mutable driver profile strings inside the 5B-row fact multiplies storage cost.', whenToPick: 'End-to-end project arc schema design.' },
      { layer: 'sysdesign', pattern: 'Petabyte GCP Lakehouse (Pub/Sub + Dataflow + BigQuery)', language: 'text', codeExample: `Mobile -> Pub/Sub -> Dataflow (event-time window + dedup)
  -> GCS Iceberg/Parquet Bronze + BigQuery Native Silver/Gold
  -> BI Engine / Looker / Vertex AI Feature Store`, keyTrap: 'Streaming straight into high-QPS updates without buffering burns BigQuery slot/streaming costs.', whenToPick: 'Google Cloud DE architecture interviews.' },
      { layer: 'cloud', pattern: 'Diagnosing Broadcast Timeout & Driver OOM (Day 11 Wildcard)', language: 'text', codeExample: `Fixes for "Could not execute broadcast in 300 secs":
1. Check actual table size post-filter (might be >1GB!)
2. Increase spark.sql.broadcastTimeout temporarily only if valid network stall
3. Disable hint & switch to SortMergeJoin if right side keeps growing`, keyTrap: 'Reflexively setting broadcastTimeout=3600 hides a broken 10GB broadcast trying to crash the driver.', whenToPick: 'Day 11 Spark incident debugging.' },
      { layer: 'ai', pattern: 'Join cost discipline for RAG enrichment', language: 'python', codeExample: `# Pre-filter candidate doc_ids via vector index BEFORE joining giant text payloads from warehouse/object store.`, keyTrap: 'Joining full 50KB document bodies prior to ranking explodes memory and latency.', whenToPick: 'Two-stage retrieval + late-materialization RAG.' },
    ],
    traps: [
      { title: 'Accidental Cartesian NestedLoopJoin', severity: 'Critical', symptom: 'Query hangs at 99% forever even on modest tables.', rootCause: 'Non-equi join condition (a.ts BETWEEN b.start AND b.end) with missing partition/equality key.', fix: 'Add an equality bucket key (date, h3_cell) alongside range predicates.' },
      { title: 'Double Fan-Out Across Sibling Tables', severity: 'Critical', symptom: 'Revenue totals inflate mysteriously by 3x–10x.', rootCause: 'Joining two 1:N child tables directly to the parent fact.', fix: 'Pre-aggregate each child table to parent grain before joining.' },
      { title: 'Stale Optimizer Statistics', severity: 'High', symptom: 'Spark skips broadcast or picks terrible join order.', rootCause: 'Missing ANALYZE TABLE statistics after bulk loads.', fix: 'Enable AQE runtime stats or run ANALYZE TABLE COMPUTE STATISTICS.' },
    ],
    interviewQas: [
      { question: 'Compare Broadcast Hash Join, Sort-Merge Join, and Shuffled Hash Join.', signal: 'Core distributed systems question.', modelAnswer: 'Broadcast Hash copies a small table (<100MB) to every executor, eliminating shuffle on the huge side completely. Sort-Merge shuffles and sorts both sides on the join key, scaling gracefully to multi-TB joins via disk spilling. Shuffled Hash partitions both sides and builds a hash table per partition without sorting—faster than Sort-Merge when one side fits safely in partition RAM, but risks OOM under skew.' },
      { question: 'How do you fix a BroadcastTimeout exception in Spark?', signal: 'Practical production debugging.', modelAnswer: 'First check the actual filtered byte size of the broadcast side—often an upstream table grew unexpectedly past driver memory. If it is genuinely large, remove the broadcast hint so Spark uses SortMergeJoin (or fix missing join filters). Only raise broadcastTimeout if the data is genuinely tiny and GC/network contention delayed collection.' },
      { question: 'How does pre-aggregating sibling child tables prevent fan-out?', signal: 'SQL accuracy check.', modelAnswer: 'Joining a parent order to both 3 order_items and 2 order_refunds produces 6 rows per order, inflating both SUM(item_amount) and SUM(refund_amount). Pre-aggregating items to order_id grain and refunds to order_id grain turns both into clean 1:1 joins.' },
      { question: 'Why is a Python generator preferred over returning a list for 50GB ETL files?', signal: 'Python memory discipline.', modelAnswer: 'A list materializes every parsed record in RAM simultaneously (O(N) space), crashing workers on large files. A generator yields one record at a time in O(1) memory, pipelining seamlessly downstream.' },
      { question: 'How does a min-heap connect DSA directly to Spark’s Sort-Merge Join?', signal: 'Cross-discipline insight.', modelAnswer: 'When executor memory fills during sorting, Spark writes sorted spill files to disk. Reading them back efficiently uses a K-way min-heap merge—popping the smallest next key across K streams in O(N log K) time and O(K) memory.' },
      { question: 'Why might you choose BigQuery + Dataflow + Pub/Sub over self-managed Spark on GCP?', signal: 'Cloud trade-offs.', modelAnswer: 'Dataflow provides serverless Apache Beam autoscaling with native event-time watermarks; BigQuery eliminates cluster sizing and compaction ops for SQL analytics. Self-managed Spark/Dataproc makes more sense when migrating existing PySpark codebases or running custom JVM/ML libraries.' },
    ],
    followUps: [
      {
        topic: 'Late Materialization',
        probes: [
          { probe: 'If a join selects 150 wide columns including raw JSON blobs, how do you speed it up?', trapToAvoid: 'Shuffling all 150 columns through SortMergeJoin.', answer: 'Project only join keys + filter columns before the join/aggregation, then join the tiny winning key set back to fetch wide JSON blobs only for surviving rows.' },
        ],
      },
    ],
    cheatSheet: {
      explainOutLoud: [
        'Broadcast small dims (<100MB); Sort-Merge multi-TB joins; inspect EXPLAIN for accidental Cartesian joins.',
        'Pre-aggregate sibling 1:N tables before joining to avoid M*N row explosion.',
        'Use Python generators for O(1) memory ETL and K-way min-heaps to merge sorted spill streams.',
        'Verify table stats and actual filtered size before trusting broadcast hints.',
      ],
      doDont: [
        { doItem: 'Project only needed columns before shuffle.', dontItem: 'SELECT * through wide SortMergeJoins.' },
        { doItem: 'Pre-aggregate sibling 1:N tables first.', dontItem: 'Join multiple 1:N children raw.' },
        { doItem: 'Use generators on large JSONL/CSV files.', dontItem: 'Call readlines() into memory.' },
        { doItem: 'Keep equality keys alongside range joins.', dontItem: 'Trigger unindexed NestedLoopJoins.' },
      ],
    },
  },
  {
    dayNumber: 12,
    questionId: 'concepts-022',
    title: 'Shuffle Internals, Spill & AQE (Part 2)',
    subtitle: 'Pull-based vs push-based shuffle (Celeborn), dual-heap streaming medians, nested JSON flattening, and multi-currency marts.',
    domainTag: 'End-to-End SQL → Python → Modeling → Spark',
    estimatedReadMinutes: 45,
    definition: {
      plainEnglish:
        'A shuffle is the most expensive moment in distributed compute: every executor reorganizes data across the network by key before the next stage can proceed. Modern push-based shuffle services (like Apache Celeborn / Magnet) decouple shuffle storage from compute executors so disk failures and small random reads no longer wreck massive jobs.',
      analogy:
        'In classic pull-based shuffle, 500 couriers each walk into 500 separate garages grabbing tiny envelopes (250,000 tiny trips!). In push-based shuffle, clerks proactively drop envelopes into shared neighborhood sorting lockers so each courier makes one single organized pickup.',
      whyItMatters: [
        'At terabyte scale, classic pull-based shuffle creates O(M × R) small random disk reads and loses work whenever a spot executor gets preempted.',
        'Understanding memory vs disk spill explains how to size spark.sql.shuffle.partitions and tune AQE.',
        'Combining exact SQL medians, dual-heap streaming medians, and multi-currency modeling completes your full-stack Day 12 arc.',
      ],
      contrasts: [
        { term: 'Pull-Based Shuffle', meaning: 'Reducers pull tiny blocks directly from every mapper’s local SSD.', guarantee: 'Simple, zero extra infra—but O(M×R) small reads.', example: 'Default Spark External Shuffle Service.' },
        { term: 'Push-Based Shuffle', meaning: 'Mappers push blocks to dedicated remote shuffle services (Celeborn/Magnet) merged per reduce partition.', guarantee: 'Sequential reads, elastic spot compute safety.', example: 'Uber/LinkedIn/ByteDance petabyte Spark clusters.' },
        { term: 'AQE Coalesce', meaning: 'Dynamically merges tiny empty/small shuffle partitions between stages.', guarantee: 'Prevents 10,000 tiny output files without manual tuning.', example: 'spark.sql.adaptive.coalescePartitions.enabled=true.' },
      ],
    },
    underTheHood: {
      summary:
        'Every narrow transformation (map, filter, project) stays pipelined inside one task with zero network cost. Wide transformations (groupBy, join, distinct, repartition) introduce a Stage Boundary—mappers write partitioned shuffle files and reducers fetch matching buckets across the network. Whenever a reducer’s in-memory buffer fills, Spark sorts and spills blocks to disk, multiplying latency.',
      lifecycle: [
        { step: '01', title: 'Map-Side Spill & Sort', detail: 'Executors partition rows by hash(key) % P, sort/aggregate partially in RAM, and write indexed data files.' },
        { step: '02', title: 'Network Transfer (Pull vs Push)', detail: 'Classic pull generates M×R tiny fetches; push-based merges blocks sequentially onto remote shuffle workers.' },
        { step: '03', title: 'AQE Runtime Plan Rewrite', detail: 'Between stages, AQE inspects actual byte sizes—coalescing tiny partitions, splitting skew, or upgrading to Broadcast.' },
        { step: '04', title: 'Spot-Instance Resilience', detail: 'Remote shuffle storage survives preempted compute nodes without recomputing completed map stages.' },
      ],
      semantics: [
        { name: 'Shuffle Partition Target', detail: 'Aim for ~128MB–256MB per shuffle partition post-shuffle (for 200GB shuffle, ~1,000 partitions—not default 200!).' },
        { name: 'Multi-Currency Modeling', detail: 'Always store txn_amount_local, currency_code, fx_rate_to_usd, AND txn_amount_usd so FX restatements stay auditable.' },
        { name: 'Dual-Heap Median', detail: 'Max-heap for lower half + Min-heap for upper half maintains exact running median in O(log N) insert and O(1) read.' },
      ],
      tieBreakerRule:
        'Minimize wide stage boundaries first, target ~128MB per shuffle partition with AQE enabled, and check Spark UI Shuffle Spill (Disk) after every optimization.',
    },
    beforeAfter: {
      scenario: '5TB commerce shuffle runs with Spark’s naive default spark.sql.shuffle.partitions = 200.',
      rawInput: {
        caption: 'Shuffle sizing mismatch',
        columns: ['setting', 'partition_size', 'executor_ram'],
        rows: [['Default 200 partitions', '25 GB / task!', '16 GB / core']],
      },
      naiveLabel: 'Default 200 Shuffle Partitions (heavy disk spill + OOM)',
      naiveCode: `spark.conf.set("spark.sql.shuffle.partitions", "200")
df.groupBy("sku_id").agg(F.sum("net_usd"))`,
      naiveOutput: {
        caption: 'Every reducer overflows 16GB RAM and spills gigabytes to SSD',
        columns: ['shuffle_spill_disk', 'runtime'],
        rows: [['6.4 TB spilled', '42m 10s']],
      },
      whyBroken:
        '25GB partitions overwhelm executor memory, triggering constant sort-spill-merge disk thrashing.',
      correctLabel: 'Right-Sized Partitions (~40,000) + AQE Auto-Coalesce',
      correctCode: `spark.conf.set("spark.sql.adaptive.enabled", "true")
spark.conf.set("spark.sql.shuffle.partitions", "40000")  # ~128MB/task
spark.conf.set("spark.sql.adaptive.coalescePartitions.enabled", "true")`,
      correctOutput: {
        caption: 'Clean In-Memory Execution: Zero spill, downstream small tasks merged automatically',
        columns: ['shuffle_spill_disk', 'runtime'],
        rows: [['0 GB', '4m 50s']],
      },
      whyCorrect:
        'Sizing partitions near 128MB fits execution memory comfortably while AQE coalesces sparse partitions downstream.',
    },
    playbook: [
      { layer: 'sql', pattern: 'Exact SQL median without PERCENTILE_CONT', language: 'sql', codeExample: `WITH ranked AS (
  SELECT amount,
         ROW_NUMBER() OVER (ORDER BY amount) AS rn,
         COUNT(*) OVER () AS total_cnt
  FROM orders
)
SELECT AVG(amount) AS exact_median
FROM ranked
WHERE rn IN (FLOOR((total_cnt + 1) / 2.0), CEIL((total_cnt + 1) / 2.0));`, keyTrap: 'For even counts (4 rows), picking only rn = 2 misses averaging the two middle values (rn 2 & 3).', whenToPick: 'SQL dialect interviews disabling built-in percentile functions.' },
      { layer: 'python', pattern: 'Recursive nested JSON flattener into typed dot-key rows', language: 'python', codeExample: `def flatten_json(obj, prefix="", out=None):
    out = {} if out is None else out
    if isinstance(obj, dict):
        for k, v in obj.items():
            flatten_json(v, f"{prefix}.{k}" if prefix else k, out)
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            flatten_json(v, f"{prefix}[{i}]", out)
    else:
        out[prefix] = obj
    return out`, keyTrap: 'Exploding deeply nested variable-length arrays into columns creates thousands of sparse columns; explode arrays into child rows instead.', whenToPick: 'Webhook payload ingestion and schema normalization.' },
      { layer: 'dsa', pattern: 'Dual-heap streaming median invariant (O(log N) add)', language: 'python', codeExample: `import heapq

class MedianFinder:
    def __init__(self):
        self.low, self.high = [], []  # max-heap (negated), min-heap
    def add(self, x):
        heapq.heappush(self.low, -x)
        heapq.heappush(self.high, -heapq.heappop(self.low))
        if len(self.high) > len(self.low):
            heapq.heappush(self.low, -heapq.heappop(self.high))
    def median(self):
        return -self.low[0] if len(self.low) > len(self.high) else (-self.low[0] + self.high[0]) / 2.0`, keyTrap: 'Forgetting to negate values pushed into Python’s min-heap breaks the max-heap invariant.', whenToPick: 'Real-time SLA p50 latency tracking and streaming interviews.' },
      { layer: 'pyspark', pattern: 'Analyze SortMergeJoin spill & enable AQE + Kryo', language: 'python', codeExample: `spark.conf.set("spark.serializer", "org.apache.spark.serializer.KryoSerializer")
spark.conf.set("spark.sql.adaptive.enabled", "true")
spark.conf.set("spark.sql.adaptive.skewJoin.enabled", "true")`, keyTrap: 'Caching raw unpruned DataFrames wastes execution memory, paradoxically forcing more SortMergeJoin disk spill.', whenToPick: 'Taming heavy Spark shuffles and lowering cloud compute cost.' },
      { layer: 'modeling', pattern: 'Multi-currency orders & refunds star schema', language: 'sql', codeExample: `-- fct_orders stores amount_local, currency_code, fx_rate_date, fx_rate_to_usd, amount_usd
-- Refunds live as negative adjustment facts (or separate fct_refunds linked via order_id).`, keyTrap: 'Converting to USD using TODAY’s FX rate overwrites historical closed quarters.', whenToPick: 'Global e-commerce and SaaS billing warehouses.' },
      { layer: 'sysdesign', pattern: 'BigQuery Storage Write API streaming clickstream lake', language: 'text', codeExample: `Web/App -> Pub/Sub -> Storage Write API (committed stream, exactly-once)
  -> Partitioned BigQuery Bronze -> Materialized/Scheduled Silver`, keyTrap: 'Legacy BigQuery streaming insert API has higher cost and lacks transactional exactly-once offsets.', whenToPick: 'High-throughput GCP streaming ingestion.' },
      { layer: 'cloud', pattern: 'Azure/GCP Trade-Offs & Remote Shuffle (Day 12 Wildcard)', language: 'text', codeExample: `Spot Compute + Remote Shuffle (Celeborn / Databricks Photon):
  Decoupling shuffle state prevents stage restarts when spot nodes disappear.
GCP BigQuery vs Azure Synapse/Fabric:
  Prefer serverless SQL warehouses when ops team is lean; Spark when custom code/open formats dominate.`, keyTrap: 'Running petabyte classic shuffles on aggressive spot-instance fleets triggers cascading stage retry storms.', whenToPick: 'Staff-level platform trade-off discussions.' },
      { layer: 'ai', pattern: 'P50/P95 latency & token-cost tracking per workflow stage', language: 'python', codeExample: `# Compute exact streaming median latency using dual-heap / t-digest sketches
# per RAG step (embed, retrieve, rerank, generate) to spot regressions instantly.`, keyTrap: 'Monitoring only mean latency hides horrific tail latency impacting 10% of users.', whenToPick: 'Production AI serving observability.' },
    ],
    traps: [
      { title: 'Over-Caching Starving Shuffle Memory', severity: 'High', symptom: 'Adding .cache() actually makes a Spark job slower with massive spill.', rootCause: 'Unified memory pool reserves cached RDDs, squeezing shuffle execution RAM.', fix: 'Cache only reused compact DataFrames and call .unpersist() promptly.' },
      { title: 'Spot-Instance Shuffle FetchFailed', severity: 'Critical', symptom: 'Stage 4 crashes with FetchFailedException and recomputes Stages 1–3 from scratch.', rootCause: 'Preempted spot worker held shuffle files locally.', fix: 'Move to push-based remote shuffle (Celeborn) or mix on-demand nodes for shuffle.' },
      { title: 'Even-Count Median Bug', severity: 'Medium', symptom: 'SQL median differs from Python numpy.median on even-length tables.', rootCause: 'Taking single middle index instead of averaging floor((N+1)/2) and ceil((N+1)/2).', fix: 'Average both middle positions with FLOAT division.' },
    ],
    interviewQas: [
      { question: 'Why is push-based shuffle (like Celeborn) a game-changer at petabyte scale?', signal: 'Staff-level Spark architecture.', modelAnswer: 'Classic pull-based shuffle creates M×R tiny random reads directly from mapper local disks and loses completed map outputs if spot nodes get preempted. Push-based shuffle merges blocks sequentially into dedicated remote shuffle services, enabling high-throughput sequential reads and letting compute executors autoscale aggressively on spot instances.' },
      { question: 'How do you calculate the ideal spark.sql.shuffle.partitions value?', signal: 'Hands-on tuning skill.', modelAnswer: 'Divide the peak stage shuffle size by a target partition size of ~128MB to 256MB. For a 2TB shuffle, that is ~8,000–16,000 partitions—not Spark’s default 200. Pair it with AQE coalescePartitions so downstream smaller stages automatically shrink back down.' },
      { question: 'Explain the Dual-Heap streaming median algorithm and its complexity.', signal: 'Core DSA mastery.', modelAnswer: 'Maintain a max-heap storing the smaller half of numbers and a min-heap storing the larger half, keeping their sizes balanced within 1 element. Every insertion pushes and rebalances in O(log N), while reading the median peeks the heap tops in O(1).' },
      { question: 'How should global e-commerce tables handle multi-currency orders and refunds?', signal: 'Real-world finance modeling.', modelAnswer: 'Store both the immutable local currency amount + currency_code and the USD-converted amount using the exact transaction-date FX rate (never today’s rate). Model refunds as separate linked rows or negative adjustments preserving the original order date vs refund date separately.' },
      { question: 'Why does .cache() sometimes slow down a Spark job?', signal: 'Sharp Spark memory nuance.', modelAnswer: 'Spark shares a unified memory pool between cached storage and shuffle/execution. Caching huge intermediate DataFrames steals RAM from joins and sorts, causing heavy disk spill.' },
      { question: 'How does narrow vs wide dependency determine Spark stage boundaries?', signal: 'Foundational Spark internals.', modelAnswer: 'Narrow transformations (filter, map, select) map each input partition to at most one output partition and run pipelined inside one stage. Wide transformations (groupBy, join, distinct, repartition) shuffle data across partitions and force a new Stage boundary.' },
    ],
    followUps: [
      {
        topic: 'FetchFailed Recovery',
        probes: [
          { probe: 'Why does a single lost executor cause an earlier finished stage to re-run?', trapToAvoid: 'Saying "Spark lost the input S3 file."', answer: 'Input files live safely on S3, but intermediate shuffle files live on the lost executor’s local SSD. Unless external/remote shuffle service persisted them, Spark must replay lineage to recreate that missing shuffle partition.' },
        ],
      },
    ],
    cheatSheet: {
      explainOutLoud: [
        'Narrow transforms pipeline in 1 stage; wide transforms shuffle across a Stage boundary.',
        'Target ~128MB per shuffle partition with AQE coalesce enabled; push-based shuffle fixes M×R small reads and spot resilience.',
        'Always verify median handles even counts; use dual heaps for O(log N) streaming medians.',
        'Store local currency + transaction-date FX rate + USD side by side on global commerce facts.',
      ],
      doDont: [
        { doItem: 'Right-size shuffle partitions near 128–256MB.', dontItem: 'Leave default 200 on terabyte shuffles.' },
        { doItem: 'Unpersist reused DataFrames once finished.', dontItem: 'Scatter .cache() everywhere blindly.' },
        { doItem: 'Store tx-date FX rate + local amount.', dontItem: 'Overwrite historical revenue with today’s FX.' },
        { doItem: 'Use push-based shuffle with spot nodes.', dontItem: 'Store petabyte shuffles only on ephemeral spot SSDs.' },
      ],
    },
  },
  {
    dayNumber: 13,
    questionId: 'concepts-004',
    title: 'Isolation Levels, Write Skew & Mock Execution',
    subtitle: 'Snapshot vs Serializable isolation, timed 45-minute mock pacing, production SEV debugging, and crisp STAR/CARL stories.',
    domainTag: 'Full-Dress Simulation',
    estimatedReadMinutes: 40,
    definition: {
      plainEnglish:
        'Database isolation levels define what concurrent transactions are allowed to see while modifying shared tables. Snapshot Isolation prevents dirty reads and non-repeatable reads effortlessly, yet still allows Write Skew—two concurrent transactions reading the same baseline and writing disjoint rows that jointly violate a business invariant.',
      analogy:
        'Imagine a hospital rule requiring at least 1 doctor on call. Alice and Bob both check the board (sees 2 doctors on call), and both simultaneously sign off as "leaving shift" (modifying different rows!). Neither conflicted on a single row, yet zero doctors remain on call—that is Write Skew.',
      whyItMatters: [
        'Prevents subtle double-spending, overselling, and quota-bypass bugs inside financial ledgers and Lakehouse ACID commits.',
        'Day 13 is your full-dress simulation: pairing two 45-minute no-hint timed mocks with tight 10-minute behavioral STAR/CARL stories.',
        'Strong candidates narrate trade-offs calmly out loud: clarify -> constraints -> naive -> optimal -> edge cases -> 10TB scale.',
      ],
      contrasts: [
        { term: 'Read Committed', meaning: 'Only reads committed data; no dirty reads.', guarantee: 'Weakest practical default; allows non-repeatable reads.', example: 'Default PostgreSQL isolation.' },
        { term: 'Snapshot Isolation (MVCC)', meaning: 'Transaction sees a consistent point-in-time snapshot.', guarantee: 'Readers never block writers; vulnerable to Write Skew.', example: 'Delta/Iceberg optimistic concurrency & Postgres Repeatable Read.' },
        { term: 'Serializable (SSI)', meaning: 'Outcome identical to running transactions one-by-one.', guarantee: 'Prevents Write Skew completely at slight abort/retry cost.', example: 'Strict financial double-entry & booking locks.' },
      ],
    },
    underTheHood: {
      summary:
        'MVCC (Multi-Version Concurrency Control) keeps old row versions stamped with transaction IDs so analytical readers never block writers. Under Snapshot Isolation, conflict detection flags two transactions updating the exact SAME row (first-committer-wins), but misses Write Skew across DISJOINT rows. Serializable Snapshot Isolation (SSI) tracks predicate read dependencies and aborts one transaction if a dangerous read-write cycle forms.',
      lifecycle: [
        { step: '01', title: 'Mock Min 0–5: Clarify', detail: 'Restate grain, unique keys, NULLs, duplicates, ties, and exact output ordering before writing one character of code.' },
        { step: '02', title: 'Mock Min 5–20: Clean Working Solution', detail: 'Write crisp, readable SQL/Python solving the happy path first; narrate why you chose each window/join.' },
        { step: '03', title: 'Mock Min 20–35: Edge Cases & Dry-Run', detail: 'Walk through 0 rows, NULLs, ties, duplicates, and boundary values line by line.' },
        { step: '04', title: 'Mock Min 35–45: 10TB Scale & Trade-Offs', detail: 'Discuss partitioning, skew, incremental MERGE, monitoring, and rollback.' },
      ],
      semantics: [
        { name: 'Write Skew Fix Options', detail: '1) Serializable isolation (SSI), 2) Explicit SELECT ... FOR UPDATE row/parent lock, or 3) Database UNIQUE/CHECK constraint.' },
        { name: 'CARL / STAR+L Behavioral Frame', detail: 'Context (quantified scale) -> Action (YOUR specific decisions & trade-offs) -> Result (exact metrics: -65% latency, $120K saved) -> Learning.' },
        { name: 'Production SEV Story', detail: 'Focus on calm triage, stopping customer blast radius first, root cause, automated prevention (DQ/CI gate), and blameless postmortem.' },
      ],
      tieBreakerRule:
        'Never stay silent during a timed mock—think aloud cleanly, confirm grain/edge cases in the first 3 minutes, and keep every STAR story under 2.5 minutes with quantified metrics.',
    },
    beforeAfter: {
      scenario: 'Concurrent Delta/Postgres check ensuring an account balance stays >= $0 during two simultaneous $80 withdrawals from a $100 account.',
      rawInput: {
        caption: 'Account A1 balance = $100; Tx1 and Tx2 both withdraw $80 simultaneously',
        columns: ['tx', 'reads_balance', 'inserts_ledger_row'],
        rows: [['Tx1', '$100 (OK!)', 'ledger_row_1 (-$80)'], ['Tx2', '$100 (OK!)', 'ledger_row_2 (-$80)']],
      },
      naiveLabel: 'Snapshot Isolation Without Lock (Write Skew!)',
      naiveCode: `-- Both transactions read SUM(amount)=100 and INSERT disjoint rows
BEGIN;
SELECT SUM(amount) FROM ledger WHERE acct = 'A1'; -- sees 100
INSERT INTO ledger(acct, amount) VALUES ('A1', -80);
COMMIT;`,
      naiveOutput: {
        caption: 'Invariant Violated: Account balance drops to -$60!',
        columns: ['acct', 'final_balance'],
        rows: [['A1', '-$60.00 (overdraft!)']],
      },
      whyBroken:
        'Because Tx1 and Tx2 inserted different rows, row-level conflict detection under Snapshot Isolation sees zero collision and commits both.',
      correctLabel: 'Serializable Isolation OR SELECT ... FOR UPDATE on Account Row',
      correctCode: `BEGIN;
SELECT balance FROM accounts WHERE acct = 'A1' FOR UPDATE; -- serializes A1!
-- Re-check balance >= 80, then update balance & insert ledger row atomically
UPDATE accounts SET balance = balance - 80 WHERE acct = 'A1' AND balance >= 80;
INSERT INTO ledger(acct, amount) VALUES ('A1', -80);
COMMIT;`,
      correctOutput: {
        caption: 'Safe Result: Tx1 succeeds ($20 left); Tx2 cleanly rejected',
        columns: ['acct', 'final_balance', 'tx2_status'],
        rows: [['A1', '$20.00', 'REJECTED (insufficient funds)']],
      },
      whyCorrect:
        'Locking the parent account row (or enabling SSI) turns concurrent disjoint writes into a strictly ordered check.',
    },
    playbook: [
      { layer: 'sql', pattern: 'Single-pass cohort retention matrix (Day 0 / 7 / 30)', language: 'sql', codeExample: `WITH first_seen AS (
  SELECT user_id, MIN(event_date) AS cohort_dt FROM events GROUP BY 1
)
SELECT f.cohort_dt,
  COUNT(DISTINCT f.user_id) AS d0,
  COUNT(DISTINCT CASE WHEN e.event_date = f.cohort_dt + 7 THEN f.user_id END) AS d7,
  COUNT(DISTINCT CASE WHEN e.event_date = f.cohort_dt + 30 THEN f.user_id END) AS d30
FROM first_seen f LEFT JOIN events e ON f.user_id = e.user_id
GROUP BY 1 ORDER BY 1;`, keyTrap: 'Forgetting LEFT JOIN drops cohorts with zero Day-7 returnees.', whenToPick: 'Mock SQL retention & growth prompts.' },
      { layer: 'python', pattern: 'Debugging silent data loss & resource leaks in ETL scripts', language: 'python', codeExample: `# Checklist for Python debugging mocks:
# 1. Mutable default args (def fn(seen=[]))
# 2. Broad except: pass swallowing failures silently
# 3. Unclosed file/DB handles (missing with context manager)
# 4. Off-by-one boundary slices (< vs <=)`, keyTrap: 'Jumping straight to rewrites instead of systematically isolating line-by-line bugs.', whenToPick: '45-min Python debugging interview rounds.' },
      { layer: 'dsa', pattern: 'Sliding window ingestion rate limiter (deque timestamps)', language: 'python', codeExample: `from collections import deque

class RateLimiter:
    def __init__(self, limit, window_sec):
        self.limit, self.window, self.q = limit, window_sec, deque()
    def allow(self, ts):
        while self.q and ts - self.q[0] >= self.window:
            self.q.popleft()
        if len(self.q) >= self.limit:
            return False
        self.q.append(ts)
        return True`, keyTrap: 'Using list.pop(0) makes eviction O(N); deque.popleft() stays amortized O(1).', whenToPick: 'Thread-safe API ingestion & throttling interview questions.' },
      { layer: 'pyspark', pattern: 'Eliminate explode + collect_list OOM pressure', language: 'python', codeExample: `# Avoid collecting millions of items into one giant Python/JVM array per key.
# Keep data normalized (row-per-element) and aggregate incrementally via SQL/Spark.`, keyTrap: 'Calling collect_list on a skewed user collects 50M rows onto one executor and instantly OOMs.', whenToPick: 'Spark refactoring & optimization mocks.' },
      { layer: 'modeling', pattern: 'Late-arriving dimensions & inferred placeholder members', language: 'sql', codeExample: `-- Insert inferred dim row (-flag is_inferred=true) when fact arrives first;
-- update real attributes later via SCD1 merge without breaking fact FKs.`, keyTrap: 'Dropping valid revenue facts just because dimension sync lagged 10 minutes.', whenToPick: 'Senior modeling edge-case probing.' },
      { layer: 'sysdesign', pattern: 'Kappa vs Lambda risk scoring architecture', language: 'text', codeExample: `Lambda: Separate streaming (fast/approx) + batch (exact) codebases -> drift pain!
Kappa: Single unified streaming/log-replay engine -> simpler, 1 codebase to maintain.
Pick Hybrid (stream + nightly Iceberg reconcile) when watermarks can't wait days.`, keyTrap: 'Presenting Lambda without acknowledging the dual-codebase maintenance nightmare.', whenToPick: 'System design trade-off rounds.' },
      { layer: 'cloud', pattern: 'Production SEV Incident STAR/CARL Walkthrough (Day 13 Wildcard)', language: 'text', codeExample: `C: Nightly revenue mart duplicated $4.2M during holiday peak (P1 SEV).
A: Halted BI refresh in 8m, isolated missing cdc_lsn tie-breaker, backfilled 3d via atomic swap.
R: Zero executive misreporting; added CI duplicate/tie-breaker gate (0 recurrences in 18 mo).
L: Always enforce pre-dedup + uniqueness assertions before publish.`, keyTrap: 'Blaming teammates or spending 4 minutes on setup without mentioning YOUR decision and metric outcome.', whenToPick: 'Googleyness / Leadership / Behavioral bar-raiser rounds.' },
      { layer: 'ai', pattern: 'Structured eval rubrics & self-review after timed mocks', language: 'text', codeExample: `# Post-mock audit: log every hesitation, syntax slip, or missed edge case
# directly into the Mistake Vault with a 1-line root cause & fix takeaway.`, keyTrap: 'Doing 10 mocks without reviewing mistakes repeats the exact same blind spots.', whenToPick: 'High-leverage interview prep compounding.' },
    ],
    traps: [
      { title: 'Silent Write Skew in Snapshot Isolation', severity: 'Critical', symptom: 'Aggregate invariants (balance >= 0, >=1 on-call) break sporadically under load.', rootCause: 'Concurrent transactions read same snapshot and modify disjoint rows.', fix: 'Use Serializable isolation or lock a shared parent row with SELECT ... FOR UPDATE.' },
      { title: 'Jumping Into Code Without Clarifying', severity: 'High', symptom: 'Spending 20 minutes solving the wrong grain or missing NULL/tie rules.', rootCause: 'Panic under the 45-min countdown clock.', fix: 'Reserve the first 3–5 minutes strictly to clarify grain, NULLs, duplicates, and ties.' },
      { title: 'Rambling Behavioral Answers', severity: 'High', symptom: 'Running out of time after 2 questions with no measurable impact stated.', rootCause: 'Saying "we" instead of "I" and omitting final metrics.', fix: 'Lead with 1-sentence headline, keep Context <20s, emphasize Actions + quantified Result.' },
    ],
    interviewQas: [
      { question: 'What is Write Skew, and why doesn’t Snapshot Isolation catch it?', signal: 'Senior database internals.', modelAnswer: 'Write Skew occurs when two concurrent transactions read the same consistent snapshot, decide an invariant holds, and modify different rows—jointly breaking the invariant on commit (such as two on-call doctors both removing themselves). Snapshot Isolation only aborts conflicts touching the same row. Preventing it requires Serializable Snapshot Isolation, explicit row locking (SELECT ... FOR UPDATE), or structural DB constraints.' },
      { question: 'When do you prefer Kappa architecture over Lambda?', signal: 'System design trade-off depth.', modelAnswer: 'Lambda forces you to maintain two separate codebases (streaming + batch) that gradually drift apart in subtle edge cases. Kappa unifies ingestion and reprocessing through one replayable log (Kafka/Iceberg), drastically simplifying correctness. I choose Kappa by default unless very long historical backfills require dedicated batch compute.' },
      { question: 'Walk me through a production outage you handled.', signal: 'Behavioral bar-raiser.', modelAnswer: 'Use crisp CARL: quantify the blast radius, explain how you mitigated customer impact FIRST (rollback/circuit breaker), isolate root cause calmly, backfill idempotently, and add an automated CI/DQ guardrail so the exact bug class can never recur.' },
      { question: 'How do you manage a stakeholder who wants an impossible Friday deadline for an untested pipeline?', signal: 'Senior leadership judgment.', modelAnswer: 'Align on business risk rather than saying a blunt no. Offer a scoped, safe v1 (manual/smaller dataset with full DQ checks on critical KPIs) by Friday, clearly documenting trade-offs and committing to automated full-scale rollout the following week.' },
      { question: 'What is the fastest way to recover from freezing during a timed coding mock?', signal: 'Practical interview craft.', modelAnswer: 'Say explicitly: "Let me step back and trace a tiny 3-row example by hand." Writing down the exact input and expected output resets cognitive load and almost always reveals the right window, hash map, or join.' },
      { question: 'Why does collect_list cause silent OOMs in PySpark?', signal: 'Production Spark hygiene.', modelAnswer: 'collect_list pulls every element for a key into one single JVM/Python array in executor memory. One skewed key with 50M rows exceeds heap limits instantly. Keep data normalized or cap array sizes.' },
    ],
    followUps: [
      {
        topic: 'Mock Pacing & Post-Mortems',
        probes: [
          { probe: 'If you have 5 minutes left and your optimal code isn’t finished, what do you do?', trapToAvoid: 'Typing frantically into broken syntax.', answer: 'Pause, keep the clean working baseline intact, clearly narrate the exact final optimization steps, complexity, and edge cases you would test. Interviewers award far more signal for structured clarity than broken half-edits.' },
        ],
      },
    ],
    cheatSheet: {
      explainOutLoud: [
        'Snapshot Isolation blocks same-row conflicts; Write Skew slips through disjoint rows—fix with SSI or FOR UPDATE.',
        'Timed Mock rhythm: 0–5m Clarify -> 5–20m Clean solution -> 20–35m Edge cases -> 35–45m 10TB scale.',
        'Kappa = 1 unified replayable codebase; Lambda = dual streaming + batch codebases prone to drift.',
        'CARL stories: headline first, I (not we), exact metrics, automated prevention.',
      ],
      doDont: [
        { doItem: 'Clarify grain, NULLs & ties in first 3 minutes.', dontItem: 'Start typing code immediately in silence.' },
        { doItem: 'Use FOR UPDATE / SSI for invariant checks.', dontItem: 'Trust Snapshot Isolation against Write Skew.' },
        { doItem: 'Lead behavioral stories with quantified impact.', dontItem: 'Spend 4 minutes on background context.' },
        { doItem: 'Log every mock miss in the Mistake Vault.', dontItem: 'Move on without analyzing mistakes.' },
      ],
    },
  },
  {
    dayNumber: 14,
    questionId: 'concepts-050',
    title: 'Predicate Pushdown, FinOps & Maintenance Playbook',
    subtitle: 'Preventing implicit cast traps, auditing BigQuery/Snowflake spend, Mistake Vault sweeps, and your January cadence.',
    domainTag: 'Retention & Readiness Lock',
    estimatedReadMinutes: 35,
    definition: {
      plainEnglish:
        'Predicate pushdown moves WHERE filters as close to physical storage as possible—skipping entire files and row groups before bytes ever cross the network or deserialize into memory. Pairing pushdown discipline with FinOps governance turns fast, accurate pipelines into sustainable, low-cost production platforms.',
      analogy:
        'Imagine ordering 3 specific red apples from an orchard. Predicate pushdown sends the picker out with the instruction "only pick red apples from row 4"—instead of trucking the entire orchard’s harvest to your kitchen just to toss 99% in the compost.',
      whyItMatters: [
        'One innocent implicit cast (joining INT user_id to STRING user_id) silently disables pushdown and zone-map pruning across terabytes.',
        'FinOps mastery separates Senior/Staff DEs from mid-level SQL writers: predicting cost-per-query and designing slot/warehouse guardrails.',
        'Day 14 locks in everything from Days 01–13: clearing your Mistake Vault and setting a calm, sustainable 45-min/day maintenance cadence.',
      ],
      contrasts: [
        { term: 'Predicate Pushdown', meaning: 'Evaluate filter predicates at the file/storage scan layer.', guarantee: 'Skips non-matching row groups & bytes on disk.', example: 'Parquet reader drops row groups where max_ts < 2026-12-01.' },
        { term: 'Projection Pushdown', meaning: 'Read only referenced columns from columnar storage.', guarantee: 'Skips unused columns entirely (huge win on wide tables).', example: 'Reading 3 of 120 Parquet columns cuts I/O by 97%.' },
        { term: 'BigQuery On-Demand vs Editions', meaning: 'Pay per byte scanned vs reserved autoscaling slot capacity.', guarantee: 'Predictable spend for high-concurrency BI & ETL.', example: 'Switch to Editions when steady baseline exceeds break-even TB.' },
      ],
    },
    underTheHood: {
      summary:
        'Columnar engines (Parquet, BigQuery Capacitor, Snowflake) store data in row groups/micro-partitions accompanied by min/max dictionaries. When types match exactly and filters stay simple, the storage reader prunes entire blocks before allocation. Implicit casts (like comparing string "123" to integer 123) force the engine to decode every value first, destroying pushdown.',
      lifecycle: [
        { step: '01', title: 'EXPLAIN Inspection', detail: 'Check PushedFilters in Spark or Bytes Processed in BigQuery dry-run to prove pushdown actually happened.' },
        { step: '02', title: 'Schema Type Alignment', detail: 'Keep join and filter key types strictly identical across tables (no INT vs STRING, no TIMESTAMP vs DATE mismatch).' },
        { step: '03', title: 'FinOps Guardrails', detail: 'Enforce require_partition_filter = true on huge tables, set max_bytes_billed caps, and tag workloads for chargeback.' },
        { step: '04', title: 'January Retention Cadence', detail: '45 min/day maintenance: 1 SM-2 Vault recall + 1 timed SQL/Python drill + 1 deep-dive reading/mock per week.' },
      ],
      semantics: [
        { name: 'require_partition_filter', detail: 'Warehouse table option that rejects queries missing a partition WHERE predicate before scanning a single byte.' },
        { name: 'SCD2 Overlap Audit', detail: 'Run zero-overlap and gap verification automatically on every scheduled dimension build.' },
        { name: 'SM-2 Spaced Repetition', detail: 'Revisit missed traps at 1d -> 3d -> 7d -> 14d intervals so knowledge survives past interview week.' },
      ],
      tieBreakerRule:
        'Verify PushedFilters and dry-run bytes before deploying any production SQL, enforce strict key typing, and turn your Mistake Vault into a lightweight weekly habit.',
    },
    beforeAfter: {
      scenario: 'Filtering a 5TB Parquet table where user_id is stored as STRING, but the query passes integer literal 10482.',
      rawInput: {
        caption: 'Parquet schema: user_id (STRING), event_ts (TIMESTAMP)',
        columns: ['column', 'storage_type', 'filter_literal'],
        rows: [['user_id', 'STRING', '10482 (INT!)']],
      },
      naiveLabel: 'Implicit Cast Kills Pushdown',
      naiveCode: `SELECT * FROM events WHERE user_id = 10482;`,
      naiveOutput: {
        caption: 'EXPLAIN shows PushedFilters: [] — full 5TB scan!',
        columns: ['pushed_filters', 'bytes_read'],
        rows: [['[] (EMPTY!)', '5,000 GB']],
      },
      whyBroken:
        'Comparing STRING to INT forces Spark/Presto to cast every stored row to numeric at runtime, completely bypassing Parquet min/max stats.',
      correctLabel: 'Type-Matched Literal + Column Projection',
      correctCode: `SELECT user_id, event_ts, revenue
FROM events
WHERE user_id = '10482'
  AND event_ts >= '2026-12-01' AND event_ts < '2026-12-02';`,
      correctOutput: {
        caption: 'EXPLAIN shows PushedFilters: [IsNotNull(user_id), EqualTo(user_id, 10482)]',
        columns: ['pushed_filters', 'bytes_read'],
        rows: [['Active on both cols', '14 MB']],
      },
      whyCorrect:
        'Matching exact column types unlocks both predicate pushdown and projection pushdown instantly.',
    },
    playbook: [
      { layer: 'sql', pattern: 'Detect overlapping SCD2 validity intervals (Day 14 Sweep)', language: 'sql', codeExample: `SELECT a.id, a.valid_from, a.valid_to, b.valid_from AS overlap_start
FROM dim_scd2 a
JOIN dim_scd2 b
  ON a.id = b.id AND a.sk < b.sk
  AND a.valid_from < b.valid_to AND a.valid_to > b.valid_from;`, keyTrap: 'Forgetting a.sk < b.sk returns every overlap pair twice plus self-matches.', whenToPick: 'Final automated integrity check before promoting dimensions.' },
      { layer: 'python', pattern: 'Financial ledger reconciliation within penny tolerance', language: 'python', codeExample: `def reconcile(ledger_a, ledger_b, tol=0.01):
    keys = set(ledger_a) | set(ledger_b)
    return [
        (k, ledger_a.get(k, 0.0), ledger_b.get(k, 0.0))
        for k in sorted(keys)
        if abs(ledger_a.get(k, 0.0) - ledger_b.get(k, 0.0)) > tol
    ]`, keyTrap: 'Comparing floats with == flags bogus 0.0000000000001 mismatches; use tolerance or Decimal.', whenToPick: 'End-of-day settlement and pipeline migration parity checks.' },
      { layer: 'dsa', pattern: 'Single-pass min-price sliding scan (Best Time to Buy/Sell)', language: 'python', codeExample: `def max_profit(prices):
    min_p, best = float("inf"), 0
    for p in prices:
        min_p = min(min_p, p)
        best = max(best, p - min_p)
    return best`, keyTrap: 'Trying to find global min and global max independently ignores chronological order.', whenToPick: 'Warm-up DSA confidence builder in O(N) time / O(1) space.' },
      { layer: 'pyspark', pattern: 'Clean column projection & pushdown verification', language: 'python', codeExample: `df = (
    spark.read.parquet(path)
    .select("user_id", "event_ts", "revenue")
    .filter((F.col("user_id") == "10482") & (F.col("dt") == "2026-12-01"))
)
df.explain(mode="formatted")`, keyTrap: 'Applying Python UDF filters before reading discards Spark Catalyst pushdown completely.', whenToPick: 'Every PySpark production read.' },
      { layer: 'modeling', pattern: 'Periodic snapshot vs transaction fact clarity', language: 'sql', codeExample: `-- Transaction fact: immutable events (additive).
-- Periodic snapshot: daily/monthly state (semi-additive).
-- Accumulating snapshot: lifecycle milestones (order -> ship -> deliver).`, keyTrap: 'Shoehorning all three fact types into one wide table breeds NULL columns and broken aggregations.', whenToPick: 'Clean final interview whiteboard recap.' },
      { layer: 'sysdesign', pattern: 'BigQuery Editions FinOps & slot reservation architecture', language: 'text', codeExample: `Separate Reservations:
  - BI Interactive (baseline slots, low latency)
  - Batch ETL (autoscale max slots, preemptible priority)
  - Enforce require_partition_filter = true + max_bytes_billed limits`, keyTrap: 'Sharing one un-isolated slot pool lets one rogue backfill freeze executive dashboards.', whenToPick: 'GCP Staff/Senior FinOps architecture discussions.' },
      { layer: 'cloud', pattern: 'Mistake Vault Sweep & January Maintenance Cadence', language: 'text', codeExample: `Jan Maintenance (45 min/day):
  - Mon–Thu: 1 Vault recall + 1 timed SQL/Python question + 1 speak-aloud outline
  - Fri: 1 System Design / Modeling diagram
  - Sat: 1 full 45-min timed mock
  - Sun: Rest & update CARL metrics`, keyTrap: 'Grinding 6 hours/day until burnout loses fluency faster than a calm 45-minute daily habit.', whenToPick: 'Sustaining peak interview readiness into Q1.' },
      { layer: 'ai', pattern: 'FinOps for LLM/RAG workloads (prompt caching & model routing)', language: 'text', codeExample: `# Route simple classification/extraction to lightweight flash models;
# cache system prompts & unchanged doc embeddings; cap max_output_tokens.`, keyTrap: 'Sending every trivial extraction task to the largest flagship model multiplies monthly bills 10x.', whenToPick: 'Cost-aware production AI pipelines.' },
    ],
    traps: [
      { title: 'Implicit Cast Disabling Pushdown', severity: 'Critical', symptom: 'Query scans 100% of Parquet files despite clean WHERE clause.', rootCause: 'Comparing STRING column to INT literal or DATE to TIMESTAMP.', fix: 'Match literal/join types strictly and confirm PushedFilters in EXPLAIN.' },
      { title: 'Unbounded Ad-Hoc Queries', severity: 'High', symptom: 'One accidental SELECT * FROM 50TB_logs burns $300 in 12 seconds.', rootCause: 'No require_partition_filter or max_bytes_billed guard.', fix: 'Enable partition-filter enforcement and query cost ceilings on raw tables.' },
      { title: 'Post-Sprint Burnout / Decay', severity: 'Medium', symptom: 'SQL syntax and architecture fluency fade 3 weeks after sprint ends.', rootCause: 'Stopping practice completely instead of shifting to light SM-2 maintenance.', fix: 'Run 45 min/day focused on Mistake Vault recall and 1 weekly timed mock.' },
    ],
    interviewQas: [
      { question: 'What is the difference between predicate pushdown and projection pushdown?', signal: 'Fundamental columnar internals.', modelAnswer: 'Predicate pushdown moves WHERE filters down into the storage reader so entire files or row groups whose min/max stats cannot match are skipped without reading bytes. Projection pushdown reads only the columns actually referenced in the query—saving massive I/O on wide columnar tables.' },
      { question: 'Name three things that silently break predicate pushdown.', signal: 'Practical tuning mastery.', modelAnswer: 'First, wrapping the column in a function like DATE(ts) or LOWER(email). Second, implicit type casts such as comparing a STRING ID to an integer literal. Third, filtering with a Python UDF instead of built-in Catalyst SQL expressions.' },
      { question: 'When should a team move from BigQuery On-Demand to BigQuery Editions slot reservations?', signal: 'FinOps maturity.', modelAnswer: 'On-Demand charges per byte scanned and shines for bursty, low-volume analytics. Once daily scan spend becomes steady and predictable—or when teams need hard workload isolation between BI dashboards and heavy batch ETL—Editions reservations with autoscaling slots lower unit cost and prevent noisy-neighbor contention.' },
      { question: 'How do you safely reconcile two financial tables during a pipeline migration?', signal: 'Enterprise migration credibility.', modelAnswer: 'Run parallel shadow pipelines for 7–14 days. Compare total row counts, checksums/key diffs (missing in A, missing in B), and numeric totals within explicit tolerance ($0.01 or Decimal) segmented by date and currency.' },
      { question: 'What are the three Kimball fact table types and when do you use each?', signal: 'Modeling capstone.', modelAnswer: 'Transaction facts record individual atomic events (fully additive). Periodic snapshot facts capture state at regular intervals like daily inventory (semi-additive across time). Accumulating snapshot facts track one row per evolving lifecycle with milestone timestamps like ordered -> shipped -> delivered.' },
      { question: 'How do you keep your DE interview skills sharp after this 14-day crash course?', signal: 'Self-awareness & habit design.', modelAnswer: 'Shift to a calm 45-minute maintenance loop: review due SM-2 items from the Mistake Vault, solve one timed question daily speaking constraints and 10TB scale out loud, and run one full 45-minute mock every weekend.' },
    ],
    followUps: [
      {
        topic: 'Final Readiness Lock',
        probes: [
          { probe: 'If you forget a specific syntax flag mid-interview, what is the best way to handle it?', trapToAvoid: 'Bluffing an invented function name.', answer: 'Be transparent: state the exact engine behavior you need (for example, "half-open range filter or Delta staged NULL mergeKey"), write clean pseudo-SQL/PySpark, and focus on correctness, tie-breakers, and scale trade-offs.' },
        ],
      },
    ],
    cheatSheet: {
      explainOutLoud: [
        'Predicate pushdown skips row groups/files; projection pushdown skips unused columns.',
        'Watch for the 3 silent pushdown killers: function wraps, implicit casts, and Python UDF filters.',
        'Separate BI and ETL FinOps reservations; enforce require_partition_filter on massive raw tables.',
        'Lock in readiness with a calm 45-min/day SM-2 Mistake Vault + weekly timed mock cadence.',
      ],
      doDont: [
        { doItem: 'Verify PushedFilters in EXPLAIN plans.', dontItem: 'Assume WHERE always prunes storage.' },
        { doItem: 'Match filter/join column types strictly.', dontItem: 'Mix STRING and INT keys silently.' },
        { doItem: 'Isolate BI vs ETL compute pools.', dontItem: 'Let heavy backfills starve dashboards.' },
        { doItem: 'Keep a 45-min/day Jan maintenance loop.', dontItem: 'Stop practicing after Day 14.' },
      ],
    },
  },
];
