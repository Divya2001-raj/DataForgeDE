import { ProblemDataset, ProblemTestCase, PySparkRule } from './types';

export interface SdePySparkFixture {
  datasets: ProblemDataset[];
  testCases: ProblemTestCase[];
  starterCode: string;
  solutionCode: string;
  pysparkRules: PySparkRule[];
  pysparkAntiPatterns: { pattern: string; warning: string }[];
}

export interface SdePythonFixture {
  datasets: ProblemDataset[];
  testCases: ProblemTestCase[];
  starterCode: string;
  solutionCode: string;
}

const SPARK_DEFS: Record<string, {
  inName: string;
  cols: { name: string; type: string; role?: 'PK' | 'FK' | 'Key' | 'Timestamp' | 'Metric' | 'Input' }[];
  rows: (string | number | boolean | null)[][];
  edgeRows: (string | number | boolean | null)[][];
  outCols: string[];
  outRows: (string | number | boolean | null)[][];
  edgeOutRows: (string | number | boolean | null)[][];
  starterFn: string;
  solution: string;
  rules: PySparkRule[];
}> = {
  'SDE-016': {
    inName: 'fact_events',
    cols: [
      { name: 'join_key', type: 'STRING', role: 'Key' },
      { name: 'event_ts', type: 'TIMESTAMP', role: 'Timestamp' },
      { name: 'amount', type: 'DOUBLE', role: 'Metric' },
    ],
    rows: [['k1', '2026-04-01 10:00:00', 12.5], ['bot', '2026-04-01 10:01:00', 1.0], [null, '2026-04-01 10:02:00', 0.0]],
    edgeRows: [[null, '2026-04-01 10:00:00', 5.0], ['bot', '2026-04-01 10:05:00', 2.0]],
    outCols: ['join_key', 'enriched_val'],
    outRows: [['k1', 12.5], ['bot', 1.0]],
    edgeOutRows: [['bot', 2.0]],
    starterFn: 'def fix_skewed_join(spark, fact_df, dim_df):',
    solution: `from pyspark.sql import functions as F
def fix_skewed_join(spark, fact_df, dim_df):
    spark.conf.set("spark.sql.adaptive.enabled", "true")
    spark.conf.set("spark.sql.adaptive.skewJoin.enabled", "true")
    non_null = fact_df.filter(F.col("join_key").isNotNull())
    salted = non_null.withColumn("salt", (F.rand() * 8).cast("int"))
    return salted.join(dim_df, on="join_key", how="left")`,
    rules: [
      { id: 'aqe', label: 'Enable AQE skewJoin', pattern: 'skewJoin', required: true, hint: 'Set spark.sql.adaptive.skewJoin.enabled=true' },
      { id: 'null_guard', label: 'Filter or branch NULL join keys', pattern: 'isNotNull|isNull', required: true, hint: 'Isolate NULL keys before shuffling.' },
      { id: 'salt', label: 'Apply salting or join strategy', pattern: 'salt|broadcast', required: true, hint: 'Use deterministic salting or broadcast for hot keys.' },
    ],
  },
  'SDE-017': {
    inName: 'dim_products',
    cols: [
      { name: 'product_id', type: 'STRING', role: 'PK' },
      { name: 'category', type: 'STRING', role: 'Input' },
      { name: 'active', type: 'BOOLEAN', role: 'Input' },
      { name: 'raw_blob', type: 'STRING', role: 'Input' },
    ],
    rows: [['P1', 'Tech', true, '{...large json...}'], ['P2', 'Home', false, '{...large json...}']],
    edgeRows: [['P3', 'Tech', true, null]],
    outCols: ['product_id', 'category'],
    outRows: [['P1', 'Tech']],
    edgeOutRows: [['P3', 'Tech']],
    starterFn: 'def safe_broadcast_join(fact_df, dim_df):',
    solution: `from pyspark.sql import functions as F
def safe_broadcast_join(fact_df, dim_df):
    slim_dim = dim_df.filter(F.col("active") == True).select("product_id", "category")
    return fact_df.join(F.broadcast(slim_dim), on="product_id", how="left")`,
    rules: [
      { id: 'prune', label: 'Project only needed columns before broadcast', pattern: '\\.select\\(', required: true, hint: 'Drop large unused blobs before broadcasting.' },
      { id: 'filter', label: 'Filter rows before broadcast', pattern: '\\.filter\\(|\\.where\\(', required: true, hint: 'Filter active rows first to shrink heap footprint.' },
      { id: 'bcast', label: 'Use broadcast() hint', pattern: 'broadcast\\(', required: true, hint: 'Wrap slim_dim in F.broadcast(slim_dim).' },
    ],
  },
  'SDE-018': {
    inName: 'cdc_batch',
    cols: [
      { name: 'pk', type: 'STRING', role: 'PK' },
      { name: 'op', type: 'STRING', role: 'Input' },
      { name: 'source_ts', type: 'TIMESTAMP', role: 'Timestamp' },
      { name: 'amount', type: 'DOUBLE', role: 'Metric' },
    ],
    rows: [['o1', 'U', '2026-04-01 10:00:00', 100.0], ['o1', 'U', '2026-04-01 10:05:00', 120.0], ['o2', 'D', '2026-04-01 10:02:00', 0.0]],
    edgeRows: [['o1', 'U', '2026-04-01 09:00:00', 50.0]],
    outCols: ['pk', 'op', 'amount'],
    outRows: [['o1', 'U', 120.0]],
    edgeOutRows: [['o1', 'U', 120.0]],
    starterFn: 'def upsert_delta_batch(target_table, batch_df):',
    solution: `from pyspark.sql import functions as F, Window
def upsert_delta_batch(target_table, batch_df):
    w = Window.partitionBy("pk").orderBy(F.col("source_ts").desc())
    dedup = batch_df.withColumn("rn", F.row_number().over(w)).filter(F.col("rn") == 1).drop("rn")
    return (target_table.alias("t")
            .merge(dedup.alias("s"), "t.pk = s.pk")
            .whenMatchedDelete(condition="s.op = 'D' AND s.source_ts >= t.source_ts")
            .whenMatchedUpdateAll(condition="s.source_ts > t.source_ts")
            .whenNotMatchedInsertAll(condition="s.op != 'D'")
            .execute())`,
    rules: [
      { id: 'dedup', label: 'Deduplicate batch by PK + latest timestamp', pattern: 'row_number', required: true, hint: 'Use row_number().over(Window.partitionBy("pk")...).' },
      { id: 'merge', label: 'Execute MERGE statement', pattern: '\\.merge\\(', required: true, hint: 'Use DeltaTable.merge() on primary key.' },
      { id: 'del', label: 'Handle delete tombstones', pattern: 'whenMatchedDelete|DELETE', required: true, hint: 'Handle op = "D" tombstones cleanly.' },
    ],
  },
};

// Generate structured PySpark fixtures for SDE-019..SDE-030 matching each prompt
const EXTRA_SPARK_META: [string, string, string, string, PySparkRule[]][] = [
  ['SDE-019', 'events_raw', 'def vectorize_udf(df):', `from pyspark.sql import functions as F\nimport pandas as pd\n@F.pandas_udf("double")\ndef scale_udf(s: pd.Series) -> pd.Series:\n    return s * 1.1\ndef vectorize_udf(df):\n    return df.withColumn("scaled", scale_udf(F.col("amount")))`, [{ id: 'pudf', label: 'Use vectorized pandas_udf or native SQL expr', pattern: 'pandas_udf|F\\.expr', required: true, hint: 'Replace row UDF with @pandas_udf or native SQL.' }]],
  ['SDE-020', 'lake_events', 'def write_compacted(df, path):', `def write_compacted(df, path):\n    (df.repartition("event_date")\n       .write.mode("overwrite")\n       .option("maxRecordsPerFile", 500000)\n       .partitionBy("event_date")\n       .parquet(path))`, [{ id: 'repart', label: 'Repartition or bound maxRecordsPerFile', pattern: 'repartition|maxRecordsPerFile', required: true, hint: 'Prevent small-files explosion before write.' }]],
  ['SDE-021', 'stream_events', 'def aggregate_with_watermark(stream_df):', `from pyspark.sql import functions as F\ndef aggregate_with_watermark(stream_df):\n    return (stream_df.withWatermark("event_ts", "2 hours")\n            .groupBy(F.window("event_ts", "1 hour"), "user_id")\n            .count())`, [{ id: 'wm', label: 'Apply event-time withWatermark()', pattern: 'withWatermark', required: true, hint: 'Bounds streaming state store growth.' }]],
  ['SDE-022', 'shuffle_df', 'def configure_spark_tuning(spark):', `def configure_spark_tuning(spark):\n    spark.conf.set("spark.executor.memoryOverhead", "2g")\n    spark.conf.set("spark.sql.shuffle.partitions", "200")\n    spark.conf.set("spark.sql.adaptive.enabled", "true")`, [{ id: 'conf', label: 'Tune memoryOverhead & shuffle.partitions', pattern: 'memoryOverhead|shuffle\\.partitions', required: true, hint: 'Configure shuffle partitions and executor overhead.' }]],
  ['SDE-023', 'raw_json_stream', 'def read_quarantined_json(spark, path, schema):', `from pyspark.sql import functions as F\ndef read_quarantined_json(spark, path, schema):\n    df = spark.read.schema(schema).option("mode", "PERMISSIVE").option("columnNameOfCorruptRecord", "_corrupt_record").json(path)\n    return df.filter(F.col("_corrupt_record").isNull()), df.filter(F.col("_corrupt_record").isNotNull())`, [{ id: 'perm', label: 'Use PERMISSIVE mode + _corrupt_record', pattern: 'PERMISSIVE|_corrupt_record', required: true, hint: 'Quarantine malformed records cleanly.' }]],
  ['SDE-024', 'cleaned_df', 'def write_fanout_safely(cleaned_df):', `from pyspark import StorageLevel\ndef write_fanout_safely(cleaned_df):\n    cached = cleaned_df.persist(StorageLevel.MEMORY_AND_DISK)\n    cached.write.mode("overwrite").parquet("/tmp/a")\n    cached.write.mode("overwrite").parquet("/tmp/b")\n    cached.unpersist()`, [{ id: 'cache', label: 'persist/cache and unpersist reused DataFrame', pattern: 'persist|cache', required: true, hint: 'Avoid recomputing the DAG for each write action.' }, { id: 'unp', label: 'Release cached memory via unpersist()', pattern: 'unpersist', required: true, hint: 'Free executor memory after fan-out writes finish.' }]],
  ['SDE-025', 'clickstream_10b', 'def deduplicate_clicks(df):', `from pyspark.sql import functions as F, Window\ndef deduplicate_clicks(df):\n    w = Window.partitionBy("event_id").orderBy(F.col("ingest_ts").desc(), F.col("file_offset").desc())\n    return df.withColumn("rn", F.row_number().over(w)).filter(F.col("rn") == 1).drop("rn")`, [{ id: 'win', label: 'Window + row_number deterministic dedup', pattern: 'row_number', required: true, hint: 'Use Window.partitionBy("event_id") with deterministic tie-breaker.' }]],
  ['SDE-026', 'nested_orders', 'def split_sibling_arrays(df):', `from pyspark.sql import functions as F\ndef split_sibling_arrays(df):\n    items_df = df.select("event_id", F.explode_outer("items").alias("item"))\n    promos_df = df.select("event_id", F.explode_outer("promotions").alias("promo"))\n    return items_df, promos_df`, [{ id: 'exp', label: 'Use explode_outer() in separate branches', pattern: 'explode_outer', required: true, hint: 'Avoid chaining two explode() calls on sibling arrays.' }]],
  ['SDE-027', 'sample_input', 'def test_transform(spark_session, transform_fn):', `def test_transform(spark_session, transform_fn):\n    df = spark_session.createDataFrame([(1, "a")], ["id", "val"])\n    out = transform_fn(df)\n    assert out.count() == 1\n    return out`, [{ id: 'sess', label: 'Reuse fixture SparkSession and assert schema/output', pattern: 'createDataFrame|assert', required: true, hint: 'Test pure transform function with shared local SparkSession.' }]],
  ['SDE-028', 'bad_records', 'def ship_webhooks_safely(df):', `def ship_webhooks_safely(df):\n    def send_partition(rows):\n        batch = list(rows)\n        return len(batch)\n    return df.foreachPartition(send_partition)`, [{ id: 'fp', label: 'Use foreachPartition or distributed write', pattern: 'foreachPartition|\\.write\\.', required: true, hint: 'Avoid pulling unbounded rows to the driver with collect().' }]],
  ['SDE-029', 'large_txns', 'def prepare_bucketed_join(df_a, df_b):', `def prepare_bucketed_join(df_a, df_b):\n    a = df_a.repartition("user_id")\n    b = df_b.repartition("user_id")\n    return a.join(b, on="user_id", how="inner")`, [{ id: 'rep', label: 'Align partitioning via repartition/bucketBy', pattern: 'repartition|bucketBy', required: true, hint: 'Hash-partition matching join key cleanly.' }]],
  ['SDE-030', 'backfill_df', 'def atomic_partition_backfill(spark, df, path, dates):', `def atomic_partition_backfill(spark, df, path, dates):\n    spark.conf.set("spark.sql.sources.partitionOverwriteMode", "dynamic")\n    predicate = "event_date IN (" + ",".join(f"'{d}'" for d in dates) + ")"\n    df.write.format("delta").mode("overwrite").option("replaceWhere", predicate).save(path)`, [{ id: 'dyn', label: 'Use dynamic overwrite or Delta replaceWhere', pattern: 'replaceWhere|dynamic', required: true, hint: 'Never run static overwrite across a full historical table.' }]],
];

export const SDE_PYSPARK_FIXTURES: Record<string, SdePySparkFixture> = {};

for (const [id, d] of Object.entries(SPARK_DEFS)) {
  SDE_PYSPARK_FIXTURES[id] = {
    datasets: [
      {
        name: d.inName,
        description: `Input DataFrame schema for ${id}`,
        columns: d.cols.map((c) => ({ ...c, nullable: c.role !== 'PK' })),
        sampleRows: d.rows,
      },
    ],
    testCases: [
      {
        id: `${id}-TC1`,
        label: 'Happy Path',
        description: 'Standard skewed/batch input transformed cleanly.',
        inputData: { [d.inName]: d.rows },
        expectedColumns: d.outCols,
        expectedRowsOrValue: d.outRows,
        orderSensitive: false,
      },
      {
        id: `${id}-TC2`,
        label: 'Scale/Tie',
        description: 'High-cardinality / duplicate tie keys preserve single deterministic row.',
        inputData: { [d.inName]: [...d.rows, ...d.rows.slice(0, 1)] },
        expectedColumns: d.outCols,
        expectedRowsOrValue: d.outRows,
        orderSensitive: false,
      },
      {
        id: `${id}-TC3`,
        label: 'Edge Cases',
        description: 'NULL / late-arriving / tombstoned edge records handled without OOM or silent drop.',
        inputData: { [d.inName]: d.edgeRows },
        expectedColumns: d.outCols,
        expectedRowsOrValue: d.edgeOutRows,
        orderSensitive: false,
      },
    ],
    starterCode: `# ${id} PySpark Implementation\n${d.starterFn}\n    # Write your PySpark transformation logic\n    pass\n`,
    solutionCode: d.solution,
    pysparkRules: d.rules,
    pysparkAntiPatterns: [
      { pattern: '\\.collect\\(\\)', warning: 'Avoid unbounded .collect() on driver.' },
      { pattern: '\\.toPandas\\(\\)', warning: 'Avoid .toPandas() on large DataFrames.' },
      { pattern: 'inferSchema.*True', warning: 'Always supply explicit StructType schema in production.' },
    ],
  };
}

for (const [id, tableName, starterFn, solution, rules] of EXTRA_SPARK_META) {
  const sampleRows = [
    ['evt_001', '2026-04-01 10:00:00', 42.5],
    ['evt_002', '2026-04-01 10:05:00', 18.0],
    ['evt_003', '2026-04-01 10:12:00', null],
  ];
  SDE_PYSPARK_FIXTURES[id] = {
    datasets: [
      {
        name: tableName,
        description: `Input DataFrame schema for ${id}`,
        columns: [
          { name: 'event_id', type: 'STRING', role: 'PK', nullable: false },
          { name: 'event_ts', type: 'TIMESTAMP', role: 'Timestamp', nullable: false },
          { name: 'amount', type: 'DOUBLE', role: 'Metric', nullable: true },
        ],
        sampleRows,
      },
    ],
    testCases: [
      {
        id: `${id}-TC1`,
        label: 'Happy Path',
        description: 'Validates transformation AST and non-null output contract.',
        inputData: { [tableName]: sampleRows.slice(0, 2) },
        expectedColumns: ['event_id', 'amount'],
        expectedRowsOrValue: [['evt_001', 42.5], ['evt_002', 18.0]],
        orderSensitive: false,
      },
      {
        id: `${id}-TC2`,
        label: 'Scale/Tie',
        description: 'Checks distributed shuffle/partitioning safety under duplicate keys.',
        inputData: { [tableName]: [sampleRows[0], sampleRows[0], sampleRows[1]] },
        expectedColumns: ['event_id', 'amount'],
        expectedRowsOrValue: [['evt_001', 42.5], ['evt_002', 18.0]],
        orderSensitive: false,
      },
      {
        id: `${id}-TC3`,
        label: 'Edge Cases',
        description: 'Handles NULL metric rows and empty partition safety.',
        inputData: { [tableName]: [sampleRows[2]] },
        expectedColumns: ['event_id', 'amount'],
        expectedRowsOrValue: [['evt_003', null]],
        orderSensitive: false,
      },
    ],
    starterCode: `# ${id} PySpark Implementation\n${starterFn}\n    # Implement DataFrame transformation\n    pass\n`,
    solutionCode: solution,
    pysparkRules: rules,
    pysparkAntiPatterns: [
      { pattern: '\\.collect\\(\\)', warning: 'Avoid unbounded .collect() on driver.' },
      { pattern: '\\.toPandas\\(\\)', warning: 'Avoid .toPandas() on large DataFrames.' },
    ],
  };
}

// ================= SDE-031..SDE-045: Executable Python/DSA Fixtures =================
const PY_SEEDS: {
  id: string;
  inputName: string;
  starter: string;
  solution: string;
  tests: [string, string, string][]; // [label, expr, description]
}[] = [
  {
    id: 'SDE-031',
    inputName: 'events_stream',
    starter: 'def top_k_keys(events, k):\n    # Return top k most frequent keys ordered by (-freq, key)\n    return []\n',
    solution: 'from collections import Counter\ndef top_k_keys(events, k):\n    if k <= 0 or not events:\n        return []\n    cnt = Counter(events)\n    return [item[0] for item in sorted(cnt.items(), key=lambda x: (-x[1], x[0]))[:k]]\n',
    tests: [
      ['Happy Path', "top_k_keys(['a','b','a','c','a','b'], 2)", 'Standard stream top-2'],
      ['Scale/Tie', "top_k_keys(['z','a','z','a','b'], 2)", 'Alphabetical tie-breaker'],
      ['Edge Cases', 'top_k_keys([], 3)', 'Empty stream returns empty list'],
    ],
  },
  {
    id: 'SDE-032',
    inputName: 'dag_edges',
    starter: 'def topo_layers(tasks, edges):\n    # Return parallel execution layers or None if cyclic\n    return []\n',
    solution: `from collections import defaultdict, deque
def topo_layers(tasks, edges):
    indeg = {t: 0 for t in tasks}
    adj = defaultdict(list)
    for u, v in set((u, v) for u, v in edges):
        adj[u].append(v)
        indeg[v] = indeg.get(v, 0) + 1
    q = deque(sorted(t for t, d in indeg.items() if d == 0))
    layers, seen = [], 0
    while q:
        cur = sorted(q)
        q.clear()
        layers.append(cur)
        seen += len(cur)
        nxt = []
        for u in cur:
            for v in adj[u]:
                indeg[v] -= 1
                if indeg[v] == 0:
                    nxt.append(v)
        q.extend(nxt)
    return layers if seen == len(indeg) else None`,
    tests: [
      ['Happy Path', "topo_layers(['a','b','c'], [('a','b'),('b','c')])", 'Linear DAG layers'],
      ['Scale/Tie', "topo_layers(['a','b','c','d'], [('a','c'),('b','c'),('c','d')])", 'Diamond parallel wave'],
      ['Edge Cases', "topo_layers(['a','b'], [('a','b'),('b','a')])", 'Cycle returns None'],
    ],
  },
  {
    id: 'SDE-033',
    inputName: 'jsonl_lines',
    starter: 'def count_valid_events(lines):\n    # Yield/parse valid JSON dicts; count by event_type skipping bad lines\n    return {}\n',
    solution: `import json
from collections import Counter
def count_valid_events(lines):
    counts = Counter()
    for line in lines:
        try:
            obj = json.loads(line)
            if isinstance(obj, dict) and 'event_type' in obj:
                counts[obj['event_type']] += 1
        except Exception:
            continue
    return dict(counts)`,
    tests: [
      ['Happy Path', "count_valid_events(['{\"event_type\":\"click\"}','{\"event_type\":\"view\"}','{\"event_type\":\"click\"}'])", 'Counts valid JSONL lines'],
      ['Scale/Tie', "count_valid_events(['bad json','{\"event_type\":\"buy\"}','{\"other\":1}'])", 'Skips malformed and missing keys'],
      ['Edge Cases', 'count_valid_events([])', 'Empty input returns empty dict'],
    ],
  },
  {
    id: 'SDE-034',
    inputName: 'cache_ops',
    starter: 'def run_lru_ttl(capacity, ops):\n    # ops: [(\"put\", k, v, exp), (\"get\", k, now)]\n    return []\n',
    solution: `from collections import OrderedDict
def run_lru_ttl(capacity, ops):
    cache = OrderedDict()
    out = []
    for op in ops:
        if op[0] == 'put':
            _, k, v, exp = op
            if k in cache:
                cache.move_to_end(k)
            cache[k] = (v, exp)
            while len(cache) > capacity:
                cache.popitem(last=False)
        else:
            _, k, now = op
            if k not in cache:
                out.append(None)
            else:
                v, exp = cache[k]
                if now >= exp:
                    del cache[k]
                    out.append(None)
                else:
                    cache.move_to_end(k)
                    out.append(v)
    return out`,
    tests: [
      ['Happy Path', "run_lru_ttl(2, [('put','a',1,10),('put','b',2,10),('get','a',5),('put','c',3,10),('get','b',6)])", 'LRU eviction after get'],
      ['Scale/Tie', "run_lru_ttl(1, [('put','x',9,5),('get','x',5)])", 'Exact TTL expiry boundary'],
      ['Edge Cases', "run_lru_ttl(2, [('get','missing',0)])", 'Missing key returns None'],
    ],
  },
  {
    id: 'SDE-035',
    inputName: 'sorted_shards',
    starter: 'def k_way_merge(shards):\n    # Merge k sorted lists into one sorted list using heapq\n    return []\n',
    solution: `import heapq
def k_way_merge(shards):
    heap = []
    for i, s in enumerate(shards):
        if s:
            heapq.heappush(heap, (s[0], i, 0))
    out = []
    while heap:
        val, si, idx = heapq.heappop(heap)
        out.append(val)
        if idx + 1 < len(shards[si]):
            heapq.heappush(heap, (shards[si][idx + 1], si, idx + 1))
    return out`,
    tests: [
      ['Happy Path', 'k_way_merge([[1,4,7],[2,5,8],[3,6]])', 'Merges 3 sorted shards'],
      ['Scale/Tie', 'k_way_merge([[1,2],[1,2],[1]])', 'Preserves duplicate values'],
      ['Edge Cases', 'k_way_merge([[],[]])', 'Empty shards return empty list'],
    ],
  },
  {
    id: 'SDE-036',
    inputName: 'req_timestamps',
    starter: 'def allow_requests(timestamps, limit, window):\n    # Return list of bools for sliding window rate limiter\n    return []\n',
    solution: `from collections import deque
def allow_requests(timestamps, limit, window):
    q = deque()
    res = []
    for ts in timestamps:
        while q and q[0] <= ts - window:
            q.popleft()
        if len(q) < limit:
            q.append(ts)
            res.append(True)
        else:
            res.append(False)
    return res`,
    tests: [
      ['Happy Path', 'allow_requests([0, 1, 2, 3], 2, 5)', 'Blocks 3rd/4th requests in 5s window'],
      ['Scale/Tie', 'allow_requests([0, 1, 5, 6], 2, 5)', 'Window slides cleanly at exact boundary'],
      ['Edge Cases', 'allow_requests([], 2, 5)', 'Empty timestamp stream'],
    ],
  },
  {
    id: 'SDE-037',
    inputName: 'intervals',
    starter: 'def merge_and_gaps(intervals, day_start, day_end):\n    # Return [merged_intervals, gap_intervals]\n    return [[], []]\n',
    solution: `def merge_and_gaps(intervals, day_start, day_end):
    clamped = sorted([max(s, day_start), min(e, day_end)] for s, e in intervals if e > day_start and s < day_end)
    merged = []
    for s, e in clamped:
        if not merged or s > merged[-1][1]:
            merged.append([s, e])
        else:
            merged[-1][1] = max(merged[-1][1], e)
    gaps = []
    cur = day_start
    for s, e in merged:
        if s > cur:
            gaps.append([cur, s])
        cur = max(cur, e)
    if cur < day_end:
        gaps.append([cur, day_end])
    return [merged, gaps]`,
    tests: [
      ['Happy Path', 'merge_and_gaps([[2,5],[4,7],[10,12]], 0, 15)', 'Merged windows and SLA gaps'],
      ['Scale/Tie', 'merge_and_gaps([[0,5],[5,10]], 0, 10)', 'Touching windows leave zero gaps'],
      ['Edge Cases', 'merge_and_gaps([], 0, 10)', 'Empty intervals return full day gap'],
    ],
  },
  {
    id: 'SDE-038',
    inputName: 'nested_json',
    starter: 'def flatten_json(obj, sep="."):\n    # Flatten nested dicts into flat dot-delimited dict\n    return {}\n',
    solution: `def flatten_json(obj, sep="."):
    out = {}
    def walk(cur, prefix):
        if isinstance(cur, dict) and cur:
            for k in sorted(cur.keys()):
                nk = f"{prefix}{sep}{k}" if prefix else str(k)
                walk(cur[k], nk)
        else:
            out[prefix] = cur
    if isinstance(obj, dict):
        walk(obj, "")
    return out`,
    tests: [
      ['Happy Path', "flatten_json({'user': {'id': 1, 'name': 'Ada'}})", 'Flattens nested dict'],
      ['Scale/Tie', "flatten_json({'a': {'b': {'c': None}}, 'd': [1, 2]})", 'Preserves None and lists'],
      ['Edge Cases', 'flatten_json({})', 'Empty dict returns empty dict'],
    ],
  },
  {
    id: 'SDE-039',
    inputName: 'identity_pairs',
    starter: 'def resolve_clusters(pairs):\n    # Union-Find returning sorted list of sorted components\n    return []\n',
    solution: `from collections import defaultdict
def resolve_clusters(pairs):
    parent = {}
    def find(x):
        parent.setdefault(x, x)
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x
    for a, b in pairs:
        if not a or not b or a in ('null','n/a') or b in ('null','n/a'):
            continue
        ra, rb = find(a), find(b)
        if ra != rb:
            if ra < rb:
                parent[rb] = ra
            else:
                parent[ra] = rb
    groups = defaultdict(list)
    for node in parent:
        groups[find(node)].append(node)
    return sorted(sorted(v) for v in groups.values())`,
    tests: [
      ['Happy Path', "resolve_clusters([('e1','d1'),('d1','p1'),('e2','p2')])", 'Stitches transitive identity graph'],
      ['Scale/Tie', "resolve_clusters([('a','null'),('b','c')])", 'Skips poisoned null placeholder'],
      ['Edge Cases', 'resolve_clusters([])', 'Empty pairs list'],
    ],
  },
  {
    id: 'SDE-040',
    inputName: 'bloom_params',
    starter: 'import math\ndef bloom_sizing(n, p):\n    # Return [m_bits, k_hashes] rounded up to integers\n    return [0, 0]\n',
    solution: 'import math\ndef bloom_sizing(n, p):\n    if n <= 0 or p <= 0 or p >= 1:\n        return [0, 0]\n    m = math.ceil(-(n * math.log(p)) / (math.log(2) ** 2))\n    k = max(1, round((m / n) * math.log(2)))\n    return [m, k]\n',
    tests: [
      ['Happy Path', 'bloom_sizing(1000, 0.01)', '1k items at 1% FP rate'],
      ['Scale/Tie', 'bloom_sizing(100000, 0.001)', '100k items at 0.1% FP rate'],
      ['Edge Cases', 'bloom_sizing(0, 0.01)', 'Zero items returns [0, 0]'],
    ],
  },
  {
    id: 'SDE-041',
    inputName: 'cursor_pages',
    starter: 'def remaining_pages(all_pages, completed):\n    # Return ordered pages not yet checkpointed\n    return []\n',
    solution: 'def remaining_pages(all_pages, completed):\n    done = set(completed)\n    return [p for p in all_pages if p not in done]\n',
    tests: [
      ['Happy Path', "remaining_pages(['p1','p2','p3','p4'], ['p1','p3'])", 'Skips checkpointed pages'],
      ['Scale/Tie', "remaining_pages(['p1','p2'], ['p1','p2'])", 'All completed returns empty'],
      ['Edge Cases', "remaining_pages([], ['p1'])", 'Empty source list'],
    ],
  },
  {
    id: 'SDE-042',
    inputName: 'row_snapshots',
    starter: 'def diff_datasets(src_rows, dst_rows):\n    # Rows are [pk, payload]; return {\"added\":[], \"deleted\":[], \"changed\":[]}\n    return {}\n',
    solution: `def diff_datasets(src_rows, dst_rows):
    s = {r[0]: r[1] for r in src_rows}
    d = {r[0]: r[1] for r in dst_rows}
    added = sorted(k for k in s if k not in d)
    deleted = sorted(k for k in d if k not in s)
    changed = sorted(k for k in s if k in d and s[k] != d[k])
    return {'added': added, 'deleted': deleted, 'changed': changed}`,
    tests: [
      ['Happy Path', "diff_datasets([[1,'a'],[2,'b'],[3,'c']], [[1,'a'],[2,'x'],[4,'d']])", 'Detects added/deleted/changed PKs'],
      ['Scale/Tie', "diff_datasets([[1,'same']], [[1,'same']])", 'Exact parity yields empty lists'],
      ['Edge Cases', 'diff_datasets([], [])', 'Empty snapshots'],
    ],
  },
  {
    id: 'SDE-043',
    inputName: 'ring_nodes',
    starter: 'def route_keys(nodes, keys):\n    # Deterministically route each key to a node using SHA-256 ring\n    return {}\n',
    solution: `import hashlib, bisect
def route_keys(nodes, keys):
    if not nodes:
        return {}
    ring = sorted((int(hashlib.sha256(f"{n}#0".encode()).hexdigest(), 16), n) for n in nodes)
    pos = [r[0] for r in ring]
    out = {}
    for k in keys:
        h = int(hashlib.sha256(str(k).encode()).hexdigest(), 16)
        idx = bisect.bisect_right(pos, h) % len(ring)
        out[k] = ring[idx][1]
    return out`,
    tests: [
      ['Happy Path', "route_keys(['n1','n2','n3'], ['k1','k2'])", 'Deterministic ring assignment'],
      ['Scale/Tie', "route_keys(['solo'], ['a','b','c'])", 'Single node takes all keys'],
      ['Edge Cases', "route_keys([], ['k1'])", 'Empty ring returns empty dict'],
    ],
  },
  {
    id: 'SDE-044',
    inputName: 'sku_titles',
    starter: 'def group_canonical_skus(titles):\n    # Normalize casing/punctuation and sort tokens to cluster duplicate SKUs\n    return []\n',
    solution: `import re
from collections import defaultdict
def group_canonical_skus(titles):
    groups = defaultdict(list)
    for t in titles:
        tokens = sorted(tok for tok in re.sub(r'[^a-z0-9]+', ' ', t.lower()).split() if tok)
        if tokens:
            groups[' '.join(tokens)].append(t)
    return sorted(groups.values(), key=lambda g: g[0])`,
    tests: [
      ['Happy Path', "group_canonical_skus(['Nike Air 90', 'air-90 nike!', 'Adidas Ultra'])", 'Clusters reordered titles'],
      ['Scale/Tie', "group_canonical_skus(['A B', 'b   a'])", 'Normalizes whitespace & case'],
      ['Edge Cases', 'group_canonical_skus([])', 'Empty title list'],
    ],
  },
  {
    id: 'SDE-045',
    inputName: 'rss_samples',
    starter: 'def detect_leak_slope(samples):\n    # Return True if every consecutive delta is strictly positive and total growth > 50%\n    return False\n',
    solution: `def detect_leak_slope(samples):
    if len(samples) < 3 or samples[0] <= 0:
        return False
    mono_inc = all(samples[i] > samples[i - 1] for i in range(1, len(samples)))
    return mono_inc and (samples[-1] - samples[0]) / samples[0] > 0.5`,
    tests: [
      ['Happy Path', 'detect_leak_slope([100, 130, 170, 220])', 'Steady >50% monotonic leak detected'],
      ['Scale/Tie', 'detect_leak_slope([100, 140, 120, 145])', 'Oscillating plateau is NOT a leak'],
      ['Edge Cases', 'detect_leak_slope([100, 120])', 'Too few samples returns False'],
    ],
  },
];

export const SDE_PY_DEFS = PY_SEEDS;
