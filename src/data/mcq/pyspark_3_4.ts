import { McqSet } from '../../types/platform';
import { buildMcqSet } from './helpers';

export const PYSPARK_SETS_3_4: McqSet[] = [
  buildMcqSet({
    id: 'mcq-pyspark-03',
    setNumber: 11,
    trackId: 'pyspark',
    trackSetIndex: 3,
    title: 'Executor OOM, Disk Spill, Python UDF Overhead & groupByKey',
    focusSummary: 'Spark Unified Memory Management, OOM vs Spill, Pandas Arrow UDFs vs Python row UDFs, reduceByKey vs groupByKey, and cache bloat.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Explains Spark executor memory anatomy (JVM heap, off-heap, Python worker memory) and why jobs OOM or crawl due to Python UDF serialization.',
        explanation:
          'Spark executor failures almost always stem from three sources: (1) shuffling huge un-reduced lists (`groupByKey` vs `reduceByKey`), (2) crossing the JVM-to-Python serialization boundary row-by-row in Python UDFs (and starving Python worker `memoryOverhead`), or (3) misuse of `.cache()` filling Execution/Storage memory until shuffle buffers spill.',
        keyTerms: [
          {
            term: 'spark.executor.memoryOverhead',
            definition: 'Off-heap container memory reserved outside the JVM heap for Netty shuffle buffers, PyArrow/Python UDF worker processes, and OS overhead—OOM here triggers YARN/K8s Exit 137.',
          },
          {
            term: 'Pandas (Vectorized) UDF',
            definition: 'A Python UDF backed by Apache Arrow that transfers columnar Arrow batches in bulk instead of pickling 1 row at a time, running 10–100x faster than row-wise `@udf`.',
          },
          {
            term: 'Shuffle Spill (Memory -> Disk)',
            definition: 'When Spark’s Execution memory pool cannot hold sort/hash buffers, Spark serializes them to local scratch disk—slowing jobs dramatically via disk I/O.',
          },
          {
            term: 'reduceByKey vs groupByKey',
            definition: '`reduceByKey` runs a map-side partial combiner before network shuffle (`O(unique_keys)`), whereas `groupByKey` shuffles every single raw value across the network (`O(all_rows)`).',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Shows how replacing a Python row UDF and `cache()` misuse saves 90% runtime and prevents container Exit 137.',
        title: 'Fixing PySpark Container Killed (Exit 137) During Regex + Arrow UDF Pipeline',
        input: '1 TB log table on executors (16 GB JVM heap, 1.6 GB memoryOverhead) running a PySpark `@udf` + `.cache()`.',
        transformation:
          '1) Replace `@udf` with native `F.regexp_extract` (stays inside JVM Tungsten/Catalyst). 2) Drop unnecessary `.cache()` on a DataFrame read only once. 3) For unavoidable ML/Python logic, use `@pandas_udf` + increase `memoryOverhead`.',
        output: 'Runtime drops from 78 min (with Exit 137 restarts) to 6 min with 0 spill.',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Gives you a concrete checklist for fixing Spark OOMs, slow UDFs, and memory spill.',
        steps: [
          {
            stepTitle: 'Step 1: Prefer Built-in Spark SQL Functions Over Python UDFs',
            detail: 'Native `pyspark.sql.functions` (`regexp_extract`, `from_json`, `transform`) execute in JVM Tungsten codegen with zero Python serialization and preserve Catalyst predicate pushdown.',
          },
          {
            stepTitle: 'Step 2: Use Arrow-Backed @pandas_udf When Custom Python Is Unavoidable',
            detail: 'Set `spark.sql.execution.arrow.pyspark.enabled=true` and wrap custom NumPy/SciPy/ML logic in `@pandas_udf` so Arrow streams vectorized batches cleanly.',
          },
          {
            stepTitle: 'Step 3: Size Executor Cores (4–5 per Executor) & memoryOverhead Cleanly',
            detail: 'Tiny 1-core executors waste broadcast copies; giant 32-core executors suffer severe JVM GC pauses & HDFS/S3 client contention. 4–5 cores per executor is the sweet spot.',
          },
          {
            stepTitle: 'Step 4: Only .cache() Reused DataFrames and Always .unpersist()',
            detail: 'Caching a 500 GB table used only once forces full deserialized storage + GC pressure for zero gain.',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Helps you diagnose JVM Heap OOM vs Container Exit 137 vs Driver OOM in Spark interviews.',
        clarifyingChecks: [
          'Did the error come from **Driver** (`.collect()`, broadcast build, metadata) or **Executor** (skew, memoryOverhead, UDF, spill)?',
          'Is the OOM `java.lang.OutOfMemoryError: Java heap space` or OS/K8s `Exit 137 (OOMKilled)` outside JVM?',
          'Is the DataFrame actually read by 2+ separate actions to justify `.persist()`?',
        ],
        baselineToOptimal:
          'Baseline doubles `executor.memory` blindly (leaving `memoryOverhead` starved and making GC pauses worse). Optimal eliminates Python row UDFs, replaces `groupByKey` with built-in aggs, removes dead `.cache()`, and sizes 4–5 cores/executor + `MEMORY_AND_DISK_SER`.',
        commonTraps: [
          'Assuming increasing `spark.executor.memory` helps a Python/Arrow off-heap `Exit 137` OOM without raising `memoryOverhead`.',
          'Calling `.cache()` lazily without realizing Spark only materializes it on the first action—and keeping `.cache()` after a DataFrame is no longer needed.',
          'Using `rdd.groupByKey()` instead of `reduceByKey()` or DataFrame `.groupBy().agg()`.',
        ],
      },
    },
    items: [
      {
        difficulty: 'Medium',
        conceptTag: 'Python Row UDF vs Built-In Catalyst',
        scenarioPrompt:
          'A PySpark job parses JSON strings using a Python `@udf` calling `json.loads()` on 800M rows. CPU is pinned at 100%, job takes 2 hours, and downstream filters never push down. What fix cuts runtime by ~15x?',
        options: [
          'Increase `spark.driver.memory` to 64 GB.',
          'Replace the Python `@udf` with Spark’s native `F.from_json(F.col("raw"), schema)` (or `F.get_json_object`) so parsing executes vectorized inside the JVM with Catalyst pushdown.',
          'Wrap the Python `@udf` inside `repartition(10)`.',
          'Switch from Parquet to CSV.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Every row passed into a Python `@udf` must be serialized from JVM Tungsten memory -> IPC pipe -> pickled into a Python daemon worker -> deserialized back to JVM. Native `F.from_json` runs entirely inside JVM Tungsten/Jackson at 15–50x higher throughput and allows Catalyst optimizations.',
          whyOptionsFail: [
            'Driver memory doesn’t speed up executor row-by-row Python IPC.',
            'Verified: native Spark SQL `from_json` eliminates JVM<->Python serialization overhead.',
            'Reduces parallelism from 200+ tasks down to 10.',
            'CSV slows I/O further.',
          ],
          interviewerFollowUp:
            'If you must call a custom Python ML library (like `scikit-learn` or `shapely`) that has no Spark SQL native function, how do you cut serialization overhead by ~20x?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'OS Exit 137 vs JVM Heap OOM',
        scenarioPrompt:
          'Your PySpark `@pandas_udf` job crashes with `Container killed by YARN/Kubernetes for exceeding memory limits (Exit code 137)` even though Spark metrics show JVM Heap utilization was only **35%**! Raising `spark.executor.memory` actually made it fail *earlier*. Why?',
        options: [
          'Executors ran out of threads.',
          'Netty only allocates inside Driver.',
          'Python/Arrow `@pandas_udf` workers allocate memory **outside the JVM heap** inside `spark.executor.memoryOverhead`! Raising `spark.executor.memory` without raising `spark.executor.memoryOverhead` (or `spark.executor.pyspark.memory`) leaves the Python worker starved inside the OS cgroup limit.',
          'Exit 137 means missing IAM permissions.',
        ],
        correctIndex: 2,
        debrief: {
          whyCorrectWorks:
            'K8s/YARN enforces a hard cgroup container limit equal to `executor.memory + memoryOverhead`. Python UDFs, Arrow buffers, and Netty off-heap pools live inside `memoryOverhead` (default only ~10%). Raising `memoryOverhead` (and/or tuning Arrow batch size `maxRecordsPerBatch`) fixes Exit 137.',
          whyOptionsFail: [
            'Exit 137 is strictly OS `SIGKILL` from cgroup OOM killer.',
            'Netty uses off-heap direct buffers on executors too.',
            'Verified: off-heap Python/Arrow allocations hit `memoryOverhead` cgroup limits despite low JVM heap usage.',
            'Permission errors fail with HTTP 403/AccessDenied, not Exit 137.',
          ],
          interviewerFollowUp:
            'How does lowering `spark.sql.execution.arrow.maxRecordsPerBatch` (default 10,000) protect `@pandas_udf` workers when rows contain huge text/embedding arrays?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'groupByKey vs reduceByKey',
        scenarioPrompt:
          'Reviewing a legacy PySpark RDD pipeline computing word/event counts across 4 TB, you see `rdd.map(lambda x: (x.key, 1)).groupByKey().mapValues(sum)`. Why did the cluster crash with `OutOfMemoryError`?',
        options: [
          '`mapValues(sum)` cannot sum integers.',
          'Lambdas fail inside `map`.',
          'Only DataFrames allow `groupBy`.',
          '`groupByKey()` shuffles **every individual `1` value across the network** and collects huge `ResultIterable` lists in reducer RAM, whereas `reduceByKey(add)` aggregates partial sums locally per key on each map executor *before* shuffling.',
        ],
        correctIndex: 3,
        debrief: {
          whyCorrectWorks:
            '`reduceByKey` applies map-side combining (`O(distinct_keys)` per partition sent across network). `groupByKey` sends 100% of raw un-reduced values over the wire and materializes giant per-key iterables in executor memory.',
          whyOptionsFail: [
            'mapValues(sum) works functionally, just after catastrophic shuffle.',
            'Lambdas work in `map`.',
            'RDDs support `groupByKey` and `reduceByKey`.',
            'Verified: `reduceByKey` / `aggregateByKey` / DataFrame `groupBy().sum()` performs map-side combining pre-shuffle.',
          ],
          interviewerFollowUp:
            'If you actually need a *list* of top-5 latest events per key rather than a sum, why is `aggregateByKey` (or `Window` / `F.slice` / DataFrame `F.max_by`) safer than `groupByKey`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Useless .cache() + Deserialized Heap Bloat',
        scenarioPrompt:
          'A developer calls `df.cache()` right after reading a 300 GB Parquet table, then executes a single `df.filter(...).write.parquet(...)` action. What happens to job speed and memory?',
        options: [
          'It runs 3x faster because Parquet reads faster from cache.',
          'It compresses the 300 GB down to 10 GB.',
          'Because `df` is only consumed **once**, `.cache()` forces Spark to decompress and store 300+ GB of deserialized objects in Storage memory (evicting Execution shuffle memory -> triggering heavy disk spill and GC pauses) for zero reuse!',
          'Spark skips `.cache()` automatically whenever there is only 1 action.',
        ],
        correctIndex: 2,
        debrief: {
          whyCorrectWorks:
            'Default `MEMORY_AND_DISK` `.cache()` stores deserialized JVM/Tungsten pages in Storage RAM. On single-use pipelines, caching adds huge memory pressure, starves shuffle Execution memory, and forces disk spill with zero downstream reuse.',
          whyOptionsFail: [
            'Populating the cache still reads Parquet from disk once—plus pays cache serialization/RAM overhead.',
            'Default `MEMORY_AND_DISK` is *uncompressed* (`MEMORY_AND_DISK_SER` compresses/serializes).',
            'Verified: single-use `.cache()` wastes RAM, steals Execution pool space, and triggers spill.',
            'Spark executes `.cache()` eagerly on the first action regardless of downstream action count.',
          ],
          interviewerFollowUp:
            'When `df` *is* reused by 3 branches (e.g., 3 different Gold tables), why is `MEMORY_AND_DISK_SER` (or writing an intermediate checkpoint table) often safer than default `MEMORY_ONLY`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'toPandas() / collect() Driver OOM',
        scenarioPrompt:
          'A data scientist writes `pdf = spark_df.filter(...).toPandas()` inside a notebook/pipeline, and the Driver immediately dies with OOM. Why, and what safer alternatives exist?',
        options: [
          '`.toPandas()` uses Spark executors to write Pandas files to S3.',
          '`.toPandas()` pulls **100% of filtered rows over RPC into the single Driver’s Python RAM**! Either aggregate/sample in Spark before `.toPandas()`, write directly via `spark_df.write.parquet(...)`, or iterate partitioned batches (`toLocalIterator` / Arrow).',
          '`.toPandas()` converts strings to 64-bit floats.',
          'You just need to call `repartition(500)` before `.toPandas()`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Spark DataFrames are distributed across N executors; Pandas DataFrames live purely in single-node Driver RAM. Calling `.toPandas()` / `.collect()` streams every partition back to the Driver.',
          whyOptionsFail: [
            '`.toPandas()` collects everything to the Driver.',
            'Verified: `.toPandas()` / `.collect()` centralizes distributed partitions onto the Driver JVM + Python process.',
            'Column types map cleanly via Arrow, but total volume still hits Driver RAM.',
            'More partitions still all merge onto the Driver during `.toPandas()`.',
          ],
          interviewerFollowUp:
            'What does **PySpark Pandas API (`pyspark.pandas`)** do differently under the hood compared to `.toPandas()`?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Executor Core Sizing & GC Thrashing',
        scenarioPrompt:
          'Your Dataproc cluster provisions giant executors with `executor.cores = 32` and `executor.memory = 128g`. Jobs suffer 40-second Stop-the-World JVM GC pauses and S3/GCS throughput bottlenecks. Why do Spark engineers standardize on **4–5 cores per executor** instead?',
        options: [
          '5 cores is a Spark license restriction.',
          'With `4–5 cores/executor` (e.g. 16–32 GB RAM each), HDFS/GCS client I/O threads don’t contend excessively inside one JVM, and smaller JVM heaps avoid multi-second Stop-the-World GC pauses—while still sharing broadcast tables across 4–5 tasks per executor.',
          '128g executors disable Tungsten off-heap memory.',
          '32 cores per executor prevents shuffle compression.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            '1 core per executor duplicates broadcast copies onto every single core (`32x` waste); 32 cores per executor hits HDFS/cloud-connector concurrent stream limits and massive JVM GC pause times. `4–5` cores balances broadcast memory sharing against I/O contention and GC latency.',
          whyOptionsFail: [
            'Spark is open-source Apache 2.0 with no core cap.',
            'Verified: 4–5 cores/executor optimizes broadcast reuse, GC pause times, and storage client throughput.',
            'Tungsten works on large heaps too.',
            'Compression still runs normally.',
          ],
          interviewerFollowUp:
            'On a 16-vCPU, 64 GB RAM worker node (leaving ~1 core + ~4 GB for OS/YARN NodeManager), how many executors and cores per executor do you allocate cleanly?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'explode() Memory & Row Multiplication',
        scenarioPrompt:
          'A `sessions` DataFrame (100M rows) contains two arrays per row: `page_views` (avg 30 items) and `ad_impressions` (avg 20 items). Someone runs `df.withColumn("pv", F.explode("page_views")).withColumn("ad", F.explode("ad_impressions"))`! Cluster dies instantly. Why?',
        options: [
          'Chaining two `.explode()` calls creates a **Cartesian product per row** (`30 × 20 = 600` rows per session -> 60 BILLION rows!), blowing up RAM and disk spill. Explode separately into distinct CTEs/DataFrames or use higher-order array functions (`F.transform`, `F.filter`, `F.aggregate`) without exploding!',
          'Spark forbids calling `.explode()` twice in one script.',
          '`.explode()` always drops empty arrays unless `.explode_outer()` is used—nothing else happens.',
          'Arrays over 10 elements spill to Driver.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Sequential `explode()` multiplies cardinalities across arrays (`len(A) * len(B)`). Higher-order functions (`F.transform`, `F.filter`, `F.aggregate`) operate inline inside each row with zero row multiplication, or separate independent branches avoid cross-array fan-out.',
          whyOptionsFail: [
            'Verified: chained `explode()` creates `M × K` per-row Cartesian explosion; use inline array functions or independent exploded tables.',
            'Spark allows it syntactically—causing the exact silent blowup.',
            'True that `explode` drops empties (`explode_outer` keeps them), but the crash comes from 600x Cartesian explosion.',
            'Arrays process on executors.',
          ],
          interviewerFollowUp:
            'Similarly to BigQuery `UNNEST` vs `LEFT JOIN UNNEST`, what is the difference between `F.explode` and `F.explode_outer` in PySpark when an array is `[]` or `NULL`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Higher-Order Functions vs Python UDF on Arrays',
        scenarioPrompt:
          'Each row holds an `ARRAY<STRUCT<sku STRING, price DOUBLE, qty INT>>` called `items`. You want total discounted order price (`sum(price * qty * 0.9)` for `qty > 0`). Which PySpark expression avoids both `explode()` AND slow Python UDFs?',
        options: [
          'Convert `items` to string and run `eval()`.',
          '`F.aggregate(F.filter("items", lambda x: x.qty > 0), F.lit(0.0), lambda acc, x: acc + x.price * x.qty * 0.9)` (Spark SQL Higher-Order Functions executing natively in JVM Tungsten!).',
          'A Python `@udf(DoubleType())` looping over `items`.',
          '`df.select(F.explode("items")).groupBy("order_id").sum()`',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Spark’s Higher-Order Functions (`F.transform`, `F.filter`, `F.aggregate`, `F.exists`) compile their lambda parameters directly into Catalyst JVM bytecode—zero Python serialization, zero `explode()` shuffle.',
          whyOptionsFail: [
            'Insecure and slow.',
            'Verified: Spark SQL Higher-Order Functions run inline in JVM Tungsten with zero shuffle or Python IPC.',
            'Python `@udf` pays JVM<->Python serialization overhead on every single order.',
            'Exploding + re-grouping triggers an unnecessary massive shuffle.',
          ],
          interviewerFollowUp:
            'Wait: when someone writes `lambda acc, x: ...` inside `F.aggregate`, does that lambda execute in Python or compile into Catalyst expression trees?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'DAG Lineage Explosion in Iterative Loops',
        scenarioPrompt:
          'An iterative PySpark graph/ML loop executes `df = df.join(...).withColumn(...)` inside a `for i in range(100):` loop without checkpointing. By iteration 40, Driver Catalyst planning freezes for 30 minutes and throws `StackOverflowError`! Why?',
        options: [
          'Spark only supports 35 iterations.',
          'Parquet locks files after 40 reads.',
          'Each iteration wraps the previous Catalyst `LogicalPlan` / RDD lineage deeper—creating an exponentially growing query plan tree! Calling `df.localCheckpoint()` (or `spark.sparkContext.setCheckpointDir(...)` + `df.checkpoint()`) truncates the lineage cleanly every ~10 iterations.',
          'Python `for` loops leak Driver sockets.',
        ],
        correctIndex: 2,
        debrief: {
          whyCorrectWorks:
            'In lazy DataFrames, chaining iterative transforms builds an enormous nested plan tree (`O(2^k)` when self-joined or multi-referenced), overwhelming Catalyst analyzer rules and stack depth. Periodic `.checkpoint()` / `.localCheckpoint()` materializes state and cuts lineage cleanly.',
          whyOptionsFail: [
            'No fixed 35-iteration limit exists.',
            'Parquet reads are lock-free.',
            'Verified: `.checkpoint()` / `.localCheckpoint()` truncates explosive iterative Catalyst/RDD lineage.',
            'The bottleneck is Catalyst plan analysis, not sockets.',
          ],
          interviewerFollowUp:
            'What is the durability difference between `df.checkpoint()` (reliable GCS/HDFS) vs `df.localCheckpoint()` (fast executor storage)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'countDistinct Exact vs approx_count_distinct Shuffle',
        scenarioPrompt:
          'Computing `F.countDistinct("user_id")` across 30 different `country` × `device` grouping sets (`CUBE`/`ROLLUP`) explodes Spark into 2x massive shuffles and spills 1.5 TB. Replacing with `F.approx_count_distinct("user_id", rsd=0.01)` runs 10x faster with zero spill. Why?',
        options: [
          'Exact `countDistinct` expands the plan into distinct-key shuffles (blocking map-side merge across cube combinations), whereas `approx_count_distinct` computes compact HyperLogLog++ sketches (`~few KB`) that merge cleanly in 1 single pass!',
          'approx_count_distinct skips scanning `user_id`.',
          'Exact `countDistinct` runs on the Driver.',
          'HLL only inspects the first 1,000 rows.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Exact distinct aggregation cannot merge across arbitrary grouping sets (`Expand` multiplies rows `N`-fold for `CUBE`/`ROLLUP`!). HyperLogLog++ registers are tiny associative sketches that combine in one map-reduce pass.',
          whyOptionsFail: [
            'Verified: HLL++ associative sketches eliminate multi-stage `Expand` + distinct shuffle explosion.',
            'All rows are still scanned once to update HLL registers.',
            'Exact countDistinct still runs distributed on executors.',
            'HLL hashes every single row in the dataset.',
          ],
          interviewerFollowUp:
            'What does `rsd=0.01` control in `approx_count_distinct(col, rsd=0.01)`, and what happens to sketch memory if you lower `rsd` to `0.0001`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'forEachPartition DB Connection Pooling',
        scenarioPrompt:
          'You push 2M enriched rows from PySpark to an external Postgres/Redis API using `df.foreach(send_row)`. Postgres immediately refuses connections (`FATAL: too many clients`) and throughput crawls! What replaces `foreach`?',
        options: [
          'Switch to `df.foreachPartition(send_batch)`—opening **1 DB/HTTP client connection per partition**, batching rows (`5,000` at a time via `COPY`/pipeline), and closing the connection cleanly in `finally`.',
          'Wrap `df.foreach` inside `df.coalesce(1)`.',
          'Call `spark.stop()` inside `foreach`.',
          'Switch `foreach` to `df.collect()` + `for` loop.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`foreach(fn)` invokes `fn` per row—opening 2,000,000 separate TCP/DB connections or HTTP handshakes! `foreachPartition` initializes 1 reusable connection/session per partition and flushes bulk batches.',
          whyOptionsFail: [
            'Verified: `foreachPartition` amortizes connection setup once per partition and supports bulk batching.',
            'coalesce(1) still opens 2M connections sequentially if using `foreach`, AND bottlenecks to 1 core.',
            'Destroys the active SparkSession.',
            'Pulling 2M rows to Driver risks Driver OOM and loses parallelism.',
          ],
          interviewerFollowUp:
            'If a Spark partition task fails halfway through `foreachPartition` and retries on another executor (or triggers speculation), how do you prevent duplicate writes to Postgres?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Spark Lazy Evaluation & Multiple Actions Re-Reading',
        scenarioPrompt:
          'A PySpark script builds `clean_df = spark.read.parquet("500GB").filter(...).join(...)`, then calls `print(clean_df.count())` for logging before `clean_df.write.parquet(out)`. Spark UI shows the entire 500 GB read + join ran **twice**! Why?',
        options: [
          '`.count()` and `.write` are **two separate Spark Actions**, and because DataFrames are lazy and un-cached, Spark recomputes the entire DAG from storage for each action! Either `.persist()` `clean_df` (and `.unpersist()` after) or read row count from Spark metrics / Delta commit log after `.write`.',
          '`.count()` deletes Parquet files on read.',
          'Spark always runs every job twice to verify determinism.',
          'Calling `print()` triggers a second shuffle.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Transformations (`filter`, `join`) are lazy recipes; every Action (`count`, `show`, `write`) executes the full upstream DAG unless persisted—or even better, SQL `Accumulator` / `SparkListener` / Delta history logs give written row counts in 1 single pass without `.count()`!',
          whyOptionsFail: [
            'Verified: two Actions on an unpersisted DataFrame recompute the entire DAG twice.',
            '`.count()` is read-only.',
            'Spark executes once per Action.',
            '`print()` only prints the integer already returned by `.count()`.',
          ],
          interviewerFollowUp:
            'Using a Spark **Accumulator** (e.g., `rows_written = sc.accumulator(0)`) during `.write`—Wait: why can Spark Accumulators **over-count** rows when a task fails and retries, and why are SQL task metrics / Delta commit stats exact?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Catalyst Predicate Pushdown Blocked by Cast/Expr',
        scenarioPrompt:
          'You read a huge Parquet table partitioned by `event_date` (`STRING`, `"2026-03-15"`) and filter with `F.to_date("event_date") >= "2026-03-01"`. Spark scans **every single year** instead of pruning! Why?',
        options: [
          'Wrapping the partition column `event_date` inside `F.to_date(...)` blocks static partition pruning (`PartitionFilters: []` in `.explain()`). Filter the raw partition column directly: `F.col("event_date") >= "2026-03-01"`.',
          'Parquet cannot prune `STRING` partition columns.',
          'Spark disables pruning whenever `>=` is used.',
          'to_date() converts partitions to UTC timestamps.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'ISO `YYYY-MM-DD` strings sort chronologically, so filtering raw `event_date >= "2026-03-01"` matches Catalyst’s `PartitionFilters` rule and skips older folders before opening a single Parquet file.',
          whyOptionsFail: [
            'Verified: wrapping a partition column in a function defeats `PartitionFilters` pruning.',
            'Hive/Parquet directory partitioning prunes `STRING` dates cleanly.',
            '`>=`, `<`, `BETWEEN`, and `IN` all prune partitions.',
            'to_date returns DateType, which simply prevents partition folder string pruning.',
          ],
          interviewerFollowUp:
            'In `df.explain(True)`, which exact field (`PartitionFilters` vs `PushedFilters`) proves Spark pruned *directories* vs *Parquet row groups*?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Parquet Dictionary/MinMax Pushdown Failure on Strings',
        scenarioPrompt:
          'You filter a sorted Parquet column `event_id` (`STRING`) via `F.col("event_id").contains("err_99")`. Despite sorting by `event_id`, Spark reads 100% of row groups! Why?',
        options: [
          'Substring wildcard matching (`LIKE "%err_99%"` / `.contains()`) cannot use Parquet row-group `min/max` statistics (`PushedFilters` only accelerate `=`, `<`, `<=`, `>`, `>=`, `IN`, `startsWith`, `IsNotNull`).',
          'Parquet skips min/max stats on all strings.',
          'contains() forces a full shuffle.',
          'Parquet requires lowercase strings.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Row-group `min`/`max` bounds can prune prefix queries (`startsWith("err_")`) and exact equality (`=`), because lexicographical bounds stay contiguous—whereas an arbitrary mid-string `.contains()` can appear inside any `[min, max]` range.',
          whyOptionsFail: [
            'Verified: min/max stats prune `=`, ranges, and prefix `startsWith`, not arbitrary substring `.contains()`.',
            'Parquet writes min/max stats for string columns (truncated to e.g. 64 bytes by default).',
            'contains() is a narrow filter with no shuffle.',
            'Case doesn’t change min/max support.',
          ],
          interviewerFollowUp:
            'Does Parquet Bloom Filter support (in Spark 3.3+ / Parquet 1.12) help `.contains("err_99")` or only exact equality (`=`, `IN`)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Spark Off-Heap Memory vs Tungsten Execution',
        scenarioPrompt:
          'What does `spark.memory.fraction` (default `0.6`) control inside a Spark executor JVM, and why did older Spark 1.x jobs spill more easily?',
        options: [
          'Unified Memory Management shares the `0.6 * (Heap - 300MB)` pool dynamically between **Execution** (shuffles, joins, sorts) and **Storage** (cached DataFrames), allowing Execution to borrow unused Storage (and evict cached blocks if needed) instead of hard static walls.',
          'It reserves 60% of disk space for `/tmp`.',
          'It allocates 60% of memory to the Driver.',
          'It caps Python UDF memory at 60%.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Unified Memory Management prevents wasted idle Storage memory from starving active joins/sorts—Execution dynamically borrows free Storage space and can even evict cached blocks back to disk under memory pressure.',
          whyOptionsFail: [
            'Verified: Unified Memory dynamically shares the 60% JVM pool between Execution and Storage.',
            'Applies to JVM heap, not disk.',
            'Applies to each Executor JVM.',
            'Python UDF memory sits outside JVM heap in `memoryOverhead`.',
          ],
          interviewerFollowUp:
            'Even though Execution can evict Storage blocks, why can *pinned* non-evictable Storage pressure or user objects inside the remaining `40%` (`User Memory`) still cause `Java heap space` OOM?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Corrupt Record Handling in Spark JSON/CSV Read',
        scenarioPrompt:
          'One malformed JSON line in a 500 GB landing folder causes `PERMISSIVE` mode (default) to silently turn every column of that row into `NULL`! How do you capture corrupt rows cleanly for DLQ alerting in PySpark?',
        options: [
          'Define an explicit `schema` including `_corrupt_record STRING`, read with `.option("mode", "PERMISSIVE").option("columnNameOfCorruptRecord", "_corrupt_record")`, **cache or split** once, and route `_corrupt_record IS NOT NULL` to your quarantine table (note: in Spark 2.3+/3.x you cannot filter `_corrupt_record` directly without caching/selecting all columns first!).',
          'Use `.option("mode", "DROPMALFORMED")`—it automatically writes to BigQuery DLQ.',
          'Ignore corrupt records and let all columns become `NULL`.',
          'Set `header=True` on JSON.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Using `columnNameOfCorruptRecord` captures the exact offending raw string alongside parsed columns. Crucially, Spark requires selecting/caching before filtering `_corrupt_record` alone because Parquet/JSON pruning optimization skips populating `_corrupt_record` if other columns aren’t parsed!',
          whyOptionsFail: [
            'Verified: `PERMISSIVE` + `columnNameOfCorruptRecord` (with cache/full parse) safely isolates corrupt lines to DLQ.',
            'DROPMALFORMED silently throws bad data in the trash with zero audit trail.',
            'Leaves silent NULL poison rows in prod.',
            'header=True is CSV-only.',
          ],
          interviewerFollowUp:
            'Why does `spark.read.schema(s).json(path).filter("_corrupt_record IS NOT NULL").select("_corrupt_record")` throw an AnalysisException in Spark 3 unless cached or `columnNameOfCorruptRecord` is selected carefully?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'WholeStageCodegen Fallback on Wide Schemas',
        scenarioPrompt:
          'A wide feature table has **450 columns** and dozens of nested `CASE WHEN` transforms. Spark logs warn `WholeStageCodegen` exceeded JVM 64 KB method bytecode limit (`maxMethodCodeSize`) and falls back to interpreted row evaluation, slowing CPU 4x! Fix?',
        options: [
          'Split overly wide chained expressions into clean intermediate projections (`.select` stages) or raise `spark.sql.codegen.hugeMethodLimit` carefully / check `spark.sql.codegen.wholeStage`—keeping column expressions modular avoids blowing JVM 64 KB JIT limits.',
          'Convert all 450 columns to Python UDFs.',
          'Increase `spark.executor.instances` to 500.',
          'Disable Parquet compression.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'JVM HotSpot refuses to JIT-compile generated Java methods exceeding 8 KB / 64 KB bytecode limits. Extremely wide 400+ column feature tables trigger codegen fallback cleanly resolved by projecting only needed columns early or staging wide transforms.',
          whyOptionsFail: [
            'Verified: pruning unused columns early or splitting ultra-wide transforms avoids JVM 64 KB WholeStageCodegen fallback.',
            'Python UDFs are 20x slower than interpreted Spark.',
            'Every executor still hits the exact same JVM JIT bytecode limit.',
            'Compression happens in I/O, not codegen.',
          ],
          interviewerFollowUp:
            'What does Catalyst’s **Tungsten** project store row bytes in (`UnsafeRow`) instead of standard Java `String`/`Integer` objects, and why does that prevent GC pauses?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'inferSchema Performance Double Scan',
        scenarioPrompt:
          'Your PySpark pipeline reads 800 GB of raw CSV daily using `spark.read.option("inferSchema", "true").csv(...)`. Stage 0 takes 25 minutes before any transform even starts! Why?',
        options: [
          '`inferSchema=true` forces Spark to run an **entire extra pass** reading the CSV data just to guess column types—and can still mis-guess types across days! Pass an explicit `StructType` `.schema(my_schema)` to cut read time in half and lock contracts.',
          'inferSchema uploads CSVs to BigQuery.',
          'inferSchema runs Python pandas on the Driver.',
          'inferSchema sorts all rows alphabetically.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Without an explicit `StructType`, Spark scans the CSV files once to infer column types and a second time to actually run your query, plus risks schema drift (e.g., `zip_code` inferred as `INT` today and `STRING` tomorrow).',
          whyOptionsFail: [
            'Verified: explicit `StructType` `.schema(...)` removes the extra pass and eliminates schema inference drift.',
            'Purely Spark read-side.',
            'Inference runs distributed across executors.',
            'No sorting occurs.',
          ],
          interviewerFollowUp:
            'Even better than `StructType` on CSV: why do upstream binary/self-describing formats like **Avro** or **Parquet** avoid `inferSchema` altogether?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Window Partition Without PARTITION BY (Global Window)',
        scenarioPrompt:
          'You write `Window.orderBy("event_ts")` (omitting `.partitionBy(...)`) to assign a global sequence ID across 500M rows. Spark warns `No Partition Defined for Window operation! Moving all data to a single partition` and OOMs! What fixes global row IDs at scale?',
        options: [
          'Use `F.monotonically_increasing_id()` (for unique non-consecutive 64-bit IDs with zero shuffle) or compute per-partition counts + prefix offsets (`zipWithIndex` pattern) instead of pulling 500M rows onto 1 single partition.',
          'Add `.coalesce(1)` before the Window.',
          'Use `RANK()` instead of `ROW_NUMBER()` without `partitionBy`.',
          'Put `orderBy(desc("event_ts"))` instead.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'A Window without `PARTITION BY` forces Spark to collect 100% of rows into a single partition (`SinglePartition`) on 1 executor! `monotonically_increasing_id()` encodes `(partition_id << 33) | row_offset` in parallel with zero shuffle (or if dense `1..N` is required, use two-pass `spark_partition_id()` cumulative offsets).',
          whyOptionsFail: [
            'Verified: global unpartitioned Windows funnel everything onto 1 executor; use `monotonically_increasing_id()` or two-pass partition offsets.',
            'coalesce(1) creates the exact same 1-executor bottleneck.',
            'RANK() without `partitionBy` still pulls 100% of rows onto 1 partition.',
            'Sort direction doesn’t eliminate `SinglePartition`.',
          ],
          interviewerFollowUp:
            'If you actually need strictly contiguous `1, 2, 3, ..., 500,000,000` sorted by `event_ts`, how does Spark’s `rdd.zipWithIndex()` achieve it without pulling all 500M rows onto 1 executor?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'withColumn Loop Performance Trap',
        scenarioPrompt:
          'A feature engineering script runs `for col_name in cols_200: df = df.withColumn(col_name, ...)` across 200 columns. Driver Catalyst planning takes **18 minutes** before executors even start! Why, and what replaces the `withColumn` loop?',
        options: [
          'Calling `.withColumn()` 200 times creates 200 nested `Project` nodes in the Catalyst plan tree, causing quadratic analyzer rule traversal! Pass all 200 expressions in a **single `.select(*existing, *new_cols)` or `.withColumns({name: expr, ...})`** (Spark 3.3+).',
          'PySpark limits DataFrames to 100 columns.',
          'withColumn writes to disk on every iteration.',
          'Replace `for` loop with `while` loop.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Each `.withColumn()` wraps another `Project` node and triggers Catalyst schema validation/attribute resolution across widening plans (`O(K^2)` planning overhead!). `.withColumns({...})` or a single `.select([...])` generates **one** flat `Project` node in milliseconds.',
          whyOptionsFail: [
            'Verified: single `.withColumns({...})` or `.select([...])` avoids `O(K^2)` nested Catalyst `Project` planning hang.',
            'Spark easily handles thousands of columns.',
            'No disk I/O occurs during logical planning.',
            'Loop syntax makes no difference to Catalyst plan depth.',
          ],
          interviewerFollowUp:
            'What if one of the 200 new columns depends on another newly computed column in the same batch—can `.select([...])` reference an alias defined in the same `.select()`, or do you group into 2 dependency stages?',
        },
      },
    ],
  }),
  buildMcqSet({
    id: 'mcq-pyspark-04',
    setNumber: 12,
    trackId: 'pyspark',
    trackSetIndex: 4,
    title: 'Structured Streaming, Event-Time Watermarks & State Stores',
    focusSummary: 'withWatermark state eviction, append vs update vs complete modes, RocksDB state store, stream-stream joins, and checkpoints.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Explains how Spark Structured Streaming processes unbounded Kafka/PubSub events with event-time correctness and bounded state memory.',
        explanation:
          'Streaming pipelines look deceptively like batch DataFrames until memory explodes 3 days later. In Structured Streaming, windowed aggregations and deduplications (`dropDuplicates`) must store state per key/window across micro-batches. Without an event-time **watermark**, Spark keeps every historical key in executor state RAM forever until the cluster crashes.',
        keyTerms: [
          {
            term: 'Event-Time Watermark',
            definition: 'A moving time threshold (`max_observed_event_time - delay`, e.g., `10 minutes`) telling Spark when a time window is considered complete so late arrivals past the threshold are dropped and state store memory can be evicted.',
          },
          {
            term: 'Append vs Update vs Complete Output Mode',
            definition: '`Append` emits finalized closed windows once (only after watermark passes!); `Update` emits changed windows every trigger; `Complete` re-emits the entire unbounded result table.',
          },
          {
            term: 'RocksDB State Store',
            definition: 'An embedded disk-backed key-value store replacing Spark’s default JVM heap HDFSBackedStateStore so millions of streaming keys don’t trigger JVM GC pauses or OOMs.',
          },
          {
            term: 'Checkpointing (WAL + Offset Logs)',
            definition: 'Durable storage on GCS/S3 recording committed Kafka offsets and state deltas per micro-batch so crashed streams resume exactly-once without losing progress.',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Traces why a watermarked 5-minute window produces ZERO output in Append mode until event time advances past `window_end + delay`.',
        title: 'Why Append Mode Emits Zero Rows for the First 15 Minutes',
        input: 'Window = 5 minutes, Watermark = `10 minutes`. Events arrive at `10:01` and `10:03` (max_event_ts = 10:03).',
        transformation:
          'Watermark = `10:03 - 10m = 09:53`. The `[10:00, 10:05)` window only finalizes when `watermark >= 10:05`, which won’t happen until an event arrives with `event_ts >= 10:15`! In `Update` mode, `[10:00, 10:05)` emits immediately after the micro-batch.',
        output: 'Once an event at `10:16` arrives -> watermark jumps to `10:06` -> `[10:00, 10:05)` emits once in `Append` mode and its state is evicted.',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Provides the mandatory production setup rules for Spark Structured Streaming jobs.',
        steps: [
          {
            stepTitle: 'Step 1: Always Pair Stateful Ops With `withWatermark` BEFORE `groupBy`/`dropDuplicates`',
            detail: 'Calling `dropDuplicates(["event_id"])` *without* `withWatermark("event_ts", "1 hour")` retains every `event_id` since Day 1 in memory forever!',
          },
          {
            stepTitle: 'Step 2: Enable RocksDB State Store for High-Cardinality Streaming State',
            detail: 'Set `spark.sql.streaming.stateStore.providerClass = RocksDBStateStoreProvider` when tracking millions of active sessions, users, or dedup keys.',
          },
          {
            stepTitle: 'Step 3: Never Reuse a Checkpoint Location Across Incompatible Logic Changes',
            detail: 'Changing stateful schemas, grouping keys, or state types breaks old checkpoint deserialization; drain cleanly or version checkpoint paths (`v1 -> v2`).',
          },
          {
            stepTitle: 'Step 4: Use `foreachBatch` + Idempotent Delta/BigQuery `MERGE` for Upsert Sinks',
            detail: 'In `Update` mode or Kafka-to-Lakehouse pipelines, `foreachBatch(upsert_fn)` receives a batch DataFrame per trigger and runs an atomic idempotent `MERGE` (keyed by `batch_id` or primary key).',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Equips you to debug silent zero-output streams, state OOMs, and late-data drops in interviews.',
        clarifyingChecks: [
          'Do downstream sinks need immutable finalized emissions (`Append`) or live partial updates (`Update` + `MERGE`)?',
          'What is the maximum expected out-of-order delay for mobile/offline events?',
          'Are Kafka partitions quiet/idle (which can freeze watermark advancement if max event time stops moving)?',
        ],
        baselineToOptimal:
          'Baseline uses `Complete` mode or stateful `dropDuplicates` without watermarks (inevitable OOM after days). Optimal pairs `withWatermark` + RocksDB state store + `Append` (for Parquet/append sinks) or `Update` + `foreachBatch MERGE` (for warehouse upserts).',
        commonTraps: [
          'Calling `.dropDuplicates(["id"])` *without* including the watermarked `event_ts` column in `dropDuplicates(["id", "event_ts"])` or `withWatermark`—Spark cannot evict state if `event_ts` isn’t part of the watermark contract!',
          'Using `Append` mode on a non-watermarked `groupBy` aggregation (Spark throws an AnalysisException immediately!).',
          'Sharing one `checkpointLocation` across two different streaming queries (corrupts offsets and crashes).',
        ],
      },
    },
    items: [
      {
        difficulty: 'Medium',
        conceptTag: 'Append Mode Without Watermark Rejection',
        scenarioPrompt:
          'You write a streaming aggregation `stream_df.groupBy("country").count().writeStream.outputMode("append").start()`. Spark throws `AnalysisException: Append output mode not supported when there are streaming aggregations without watermark`. Why?',
        options: [
          'Spark only supports `outputMode("complete")` on streaming jobs.',
          'Without an event-time watermark, Spark never knows when a count for `"IN"` is truly final (an event for `"IN"` could arrive 3 hours later!), so `Append` mode—which promises never to update/retract emitted rows—is impossible unless you add `withWatermark` on a time window OR switch to `Update`/`Complete` mode.',
          'groupBy("country") requires Kafka partition keys.',
          'Append mode only works on CSV streams.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            '`Append` mode guarantees every emitted row is final and immutable (required by Parquet/append sinks). Only a watermarked time window (`withWatermark` + `window("ts", ...)`) can prove no older updates can alter that window, allowing safe final emission.',
          whyOptionsFail: [
            'Append mode works cleanly once a watermarked window is defined.',
            'Verified: Append requires finalized immutable rows, impossible for un-watermarked global aggregates.',
            'Kafka partition keys are not required.',
            'Output mode is independent of input format.',
          ],
          interviewerFollowUp:
            'If stakeholders *need* a live global `country` count without waiting for a time window to close, which output mode + sink pattern do you use?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'dropDuplicates Memory Leak Without Watermark Column',
        scenarioPrompt:
          'Your streaming pipeline runs `stream_df.withWatermark("event_ts", "1 hour").dropDuplicates(["event_id"])` to deduplicate Pub/Sub retries. After 10 days, executor memory crashes! Inspecting Spark docs reveals a crucial catch about `dropDuplicates`. What is it?',
        options: [
          '`withWatermark` only evicts state when `event_ts` is included inside the dedup key (`dropDuplicates(["event_id", "event_ts"])`) OR if using Spark 3.5+ `dropDuplicatesWithinWatermark(["event_id"])`! Calling `dropDuplicates(["event_id"])` alone cannot bound state by event time and keeps every `event_id` since Day 1!',
          'Pub/Sub messages have no `event_id`.',
          'dropDuplicates ignores `withWatermark` unless `outputMode("complete")` is set.',
          '1 hour watermark is too short for Spark.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'If two duplicates have different timestamps or Spark only keys state by `event_id`, Spark cannot know whether an `event_id` seen 9 days ago might arrive again with a fresh timestamp unless either `(event_id, event_ts)` forms the composite key or Spark 3.5’s `dropDuplicatesWithinWatermark` is explicitly used!',
          whyOptionsFail: [
            'Verified: `dropDuplicates(["event_id"])` without `event_ts` in keys (or `dropDuplicatesWithinWatermark`) retains unbounded state forever!',
            'Messages carry unique `event_id`.',
            'Deduplication works in `Append` and `Update` modes.',
            'Duration wasn’t the leak; missing state eviction key/API was.',
          ],
          interviewerFollowUp:
            'Wait: if a producer retries an event 5 minutes later with the **same** `event_id` and **same** `event_ts`, both `dropDuplicates(["event_id", "event_ts"])` and `dropDuplicatesWithinWatermark` catch it—when do they differ?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Why Append Mode Produces Zero Rows Early On',
        scenarioPrompt:
          'You deploy a streaming job with a `5-minute` window, `withWatermark("event_ts", "10 minutes")`, and `outputMode("append")`. After 12 minutes of healthy Kafka traffic, your output Parquet folder is still **completely empty**! Is the job broken?',
        options: [
          'Yes—`withWatermark` dropped every single message.',
          'No—in `Append` mode, Spark withholds emitting `[10:00, 10:05)` until the global watermark (`max_event_ts - 10m`) passes `10:05`, which requires an event with `event_ts >= 10:15` (so at least 15+ minutes elapsed!). Plus remember watermark updates across *micro-batch boundaries* (one batch behind!).',
          'Parquet streams only flush every 24 hours.',
          'Append mode ignores `window()`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Watermark advances at the *end* of micro-batch N using `max(event_ts) - delay`, and window eviction/emission runs in micro-batch `N+1`. Thus `[10:00, 10:05)` waits until `max(event_ts) >= 10:15` AND one subsequent batch fires!',
          whyOptionsFail: [
            'Events are buffered in state waiting for the window to finalize.',
            'Verified: Append emission waits for `max_event_ts >= window_end + delay` across batch triggers.',
            'Flushes depend on trigger interval + watermark, not 24h.',
            'Append mode works directly with `window()`.',
          ],
          interviewerFollowUp:
            'What happens in `Append` mode if traffic stops completely at `10:12` (no new events ever arrive after `10:12`)—does `[10:00, 10:05)` ever flush?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'RocksDB State Store vs JVM Heap State',
        scenarioPrompt:
          'A streaming sessionization job tracks 40 million active user keys in `HDFSBackedStateStoreProvider` (Spark’s default). Full JVM GC pauses climb past 90 seconds per trigger, causing Kafka rebalance timeouts. What configuration swap solves state GC pauses?',
        options: [
          'Set `spark.sql.streaming.stateStore.providerClass` to `org.apache.spark.sql.execution.streaming.state.RocksDBStateStoreProvider` so streaming state lives off-heap in native RocksDB (spilling cleanly to local SSDs) rather than JVM heap hash maps.',
          'Set `spark.streaming.backpressure.enabled=false`.',
          'Lower `shuffle.partitions` to `1`.',
          'Use `.cache()` on the streaming DataFrame.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Default `HDFSBackedStateStore` holds all active state keys as live JVM heap hash-map entries—40M keys thrash JVM GC! `RocksDBStateStoreProvider` stores state in native C++ off-heap memory + local SSD SSTables, eliminating GC pauses.',
          whyOptionsFail: [
            'Verified: RocksDB state store removes millions of state objects from JVM heap and eliminates GC pauses.',
            'Disabling backpressure worsens overload.',
            '1 partition funnels 40M keys onto 1 executor!',
            'Cannot `.cache()` streaming DataFrames globally across batches like static batch tables.',
          ],
          interviewerFollowUp:
            'How does `RocksDBStateStoreProvider` still recover state if an executor VM dies?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Stream-Stream Join Time Constraints',
        scenarioPrompt:
          'You join two live Kafka streams (`ad_impressions` and `ad_clicks` on `impression_id`). Without an event-time range bound, Spark keeps **every unmatched impression and click since day 1** in state until OOM! What exact two requirements allow Spark to evict state in a stream-stream INNER join?',
        options: [
          '1) Define `withWatermark` on **both** streams (`impressions` and `clicks`), AND 2) include a bounded **event-time range condition** in the join predicate (e.g. `click_ts BETWEEN imp_ts AND imp_ts + INTERVAL 1 HOUR`).',
          'Only put `withWatermark` on the left stream.',
          'Use `broadcast(clicks)` on a live unbounded stream.',
          'Set `outputMode("complete")` on the join.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'In a stream-stream join, Spark needs both watermarks AND an explicit time-window constraint between `left.ts` and `right.ts` so it can mathematically prove an impression from 3 hours ago can no longer match any future click arriving within watermark bounds.',
          whyOptionsFail: [
            'Verified: both-side watermarks + bounded event-time join condition enable finite state eviction.',
            'Without right-side watermark + range bound, old left rows wait forever.',
            'You cannot broadcast an unbounded growing stream without static refresh.',
            'Complete mode is unsupported on stream-stream joins.',
          ],
          interviewerFollowUp:
            'In a stream-stream **LEFT OUTER JOIN** (`impressions LEFT JOIN clicks`), when does Spark finally emit an unmatched `impression` with `NULL` click columns?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'foreachBatch Idempotency with batch_id',
        scenarioPrompt:
          'You use `writeStream.foreachBatch(write_to_warehouse)` to write streaming updates into Postgres/BigQuery. If a batch fails halfway through and restarts from checkpoint, Spark replays the exact same micro-batch! How do you guarantee `write_to_warehouse(batch_df, batch_id)` is 100% idempotent?',
        options: [
          'Check/record `(query_name, batch_id)` in a target control table inside the same atomic DB transaction (or use deterministic `MERGE` on primary key / Delta `txnAppId` + `txnVersion = batch_id`).',
          'Ignore `batch_id` and run `mode("append")` directly to Postgres.',
          'Set `trigger(processingTime="1 second")`.',
          'Delete the checkpoint folder before every restart.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Spark guarantees passing the exact same `(batch_df, batch_id)` on retry after failure. Recording `batch_id` atomically with the DB commit (like Delta’s `txnAppId` + `txnVersion`) or using idempotent `MERGE` prevents duplicate appends on replay.',
          whyOptionsFail: [
            'Verified: atomic `batch_id` fencing / idempotent `MERGE` prevents duplicate appends on micro-batch retry.',
            'Blind append duplicates the entire micro-batch on failure recovery!',
            'Trigger interval doesn’t provide idempotency.',
            'Deleting checkpoints loses exact Kafka offsets and state!',
          ],
          interviewerFollowUp:
            'Inside `foreachBatch(batch_df, batch_id)`, if `write_to_warehouse` writes to **two** different tables (`gold_orders` AND `audit_summary`), why must you call `batch_df.persist()` inside `foreachBatch`?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'availableNow vs once Trigger',
        scenarioPrompt:
          'You run an hourly batch-scheduled Structured Streaming job (for incremental GCS file tracking via Auto Loader / `readStream`) instead of a 24/7 cluster. Why is `.trigger(availableNow=True)` vastly preferred over the older `.trigger(once=True)`?',
        options: [
          '`availableNow=True` processes all pending files across **multiple bounded micro-batches** (respecting `maxFilesPerTrigger`/`maxBytesPerTrigger`), preventing one huge 24-hour backlog after an outage from OOMing a single giant micro-batch like `once=True` did.',
          '`once=True` runs infinitely forever.',
          '`availableNow=True` skips checkpointing.',
          '`once=True` only reads 1 file per day.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`trigger(once=True)` crammed 100% of backlog data into **one** giant micro-batch, ignoring `maxFilesPerTrigger` and crashing after upstream outages. `trigger(availableNow=True)` drains the full backlog gracefully in controlled chunks and then stops cleanly.',
          whyOptionsFail: [
            'Verified: `availableNow=True` respects rate limits (`maxFilesPerTrigger`) across multiple clean micro-batches and terminates when caught up.',
            '`once=True` stops after 1 micro-batch.',
            'Both use durable checkpoints.',
            '`once=True` tried to read *all* pending files in 1 giant batch.',
          ],
          interviewerFollowUp:
            'When choosing between cron-scheduled `availableNow=True` vs 24/7 `processingTime="10 seconds"`, what SLA latency and cluster-cost trade-off guides your recommendation?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Checkpoint Schema / Logic Evolution Crash',
        scenarioPrompt:
          'After deploying a code update that adds a new `groupBy` key to an existing Structured Streaming job, the job crashes on startup while reading the old `checkpointLocation`! Why?',
        options: [
          'Checkpoints persist serialized physical state schemas (`StateStore`) and query metadata tied to the previous plan; incompatible stateful changes (new grouping keys, changing watermark/state types) cannot resume an existing state store—use a fresh checkpoint (`v2`) or re-seed from replay.',
          'Checkpoints expire after 24 hours automatically.',
          'Adding any `SELECT` column always corrupts checkpoints.',
          'Kafka deletes topics whenever checkpoints change.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Stateful operators serialize binary state keys/values tied to the exact key/value `StructType`. Changing `groupBy` keys or state schemas breaks compatibility with persisted state snapshots; stateless `SELECT`/`filter` additions are compatible, while stateful changes require a new checkpoint version/blue-green cutover.',
          whyOptionsFail: [
            'Verified: stateful schema/key changes break persisted checkpoint state stores and require a new versioned checkpoint.',
            'Checkpoints persist indefinitely.',
            'Simple stateless column transforms (e.g. `withColumn` before sink) are generally checkpoint-compatible.',
            'Kafka topics are unaffected by Spark checkpoints.',
          ],
          interviewerFollowUp:
            'How do you perform a zero-data-loss **blue-green upgrade** from streaming job `v1` to `v2` with a brand-new checkpoint path?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Kafka Rate Limiting (maxOffsetsPerTrigger)',
        scenarioPrompt:
          'Your Kafka pipeline went down for 6 hours during peak traffic and accumulated 120M messages. On restart, Spark grabs all 120M in Batch #0 and OOMKills every executor! What single Kafka read option prevents post-outage spike crashes?',
        options: [
          '`.option("maxOffsetsPerTrigger", 500_000)`—caps each micro-batch to at most 500k Kafka messages so the stream catches up smoothly across controlled batches.',
          '`.option("startingOffsets", "latest")`—skips all 120M messages.',
          '`.option("failOnDataLoss", "false")`',
          'Set `trigger(processingTime="1 millisecond")`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`maxOffsetsPerTrigger` limits the number of offsets pulled per micro-batch, providing clean backpressure so post-outage backlogs drain steadily without blowing executor memory.',
          whyOptionsFail: [
            'Verified: `maxOffsetsPerTrigger` bounds micro-batch catchup size smoothly.',
            '`startingOffsets` is ignored once a checkpoint exists—and setting `"latest"` on a fresh run permanently loses the 6-hour backlog!',
            'Controls missing expired Kafka offsets, not batch size.',
            'Doesn’t cap messages pulled per trigger.',
          ],
          interviewerFollowUp:
            'Note the subtle interaction: if you set `maxOffsetsPerTrigger=500_000` on a topic with 50 partitions, how does Spark divide those 500,000 offsets across the 50 partitions?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Stream-Static Dimension Refresh Trap',
        scenarioPrompt:
          'You join a live Kafka stream `orders_stream` against a **static** Parquet/Delta lookup `dim_products = spark.read.parquet(...)`. Two days later, new SKUs added to `dim_products` fail to match in the running stream! Why?',
        options: [
          'If `dim_products` was read once before `writeStream.start()` AND cached (or plain Parquet catalog snapshots), a non-Delta static reference or cached DataFrame won’t automatically reload! For Delta tables, un-cached `spark.read.table("dim_products")` refreshes on every micro-batch; otherwise refresh periodically via `foreachBatch` or un-cached Delta read.',
          'Structured Streaming forbids joining streams with static tables.',
          'Static tables automatically delete new SKUs after 24 hours.',
          'Kafka overwrites static DataFrames.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'In Structured Streaming, calling `.cache()` on a static DataFrame pins the old Day-1 snapshot forever! Using an un-cached Delta table read (or refreshing inside `foreachBatch` every N minutes) ensures each micro-batch picks up newly added SKUs.',
          whyOptionsFail: [
            'Verified: cached or fixed-file static reads freeze Day-1 lookup state; un-cached Delta reads or `foreachBatch` periodic reloads keep dims fresh.',
            'Stream-static joins are a core Structured Streaming pattern.',
            'No deletion happens.',
            'Kafka doesn’t touch static lookups.',
          ],
          interviewerFollowUp:
            'If `dim_products` is a 100 MB Delta table refreshed every micro-batch (10s), how do you prevent re-reading 100 MB from GCS every 10 seconds when `dim_products` only updates once an hour?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Idle Partition Watermark Stall',
        scenarioPrompt:
          'A Kafka topic has 16 partitions, 15 busy and 1 quiet partition (`partition-15` receives zero events for 2 hours). Even though partitions 0–14 are at `14:00`, Spark’s global watermark stays frozen at `12:00` and `Append` windows stop emitting! Why?',
        options: [
          'Spark’s event-time watermark tracks the **minimum** (global slowest) across partitions or advances via observed events—no, wait: in Spark `global watermark = max(event_ts) - delay` across the micro-batch! Wait: in **Apache Beam / Flink**, an idle partition holds back the min-watermark, whereas in Spark `global watermark` is `max(event_ts) - delay`, EXCEPT if `partition-15` later emits an old `12:05` event it gets dropped as late!',
          'Trick check: in **Spark** Structured Streaming, watermark uses `max(event_ts) - delay` globally (not min across partitions), UNLESS `spark.sql.streaming.multipleWatermarkPolicy` is set to `"min"` when joining **multiple** streams where one stream is completely idle!',
          'Kafka partition 15 locks the entire topic.',
          'Watermarks only track odd-numbered partitions.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Important distinction interviewers love! Inside a *single* stream, Spark computes `max(event_ts) - delay` (so 1 idle Kafka partition doesn’t freeze it—unlike Flink/Kafka Streams). However, when joining/unioning **multiple streams**, `spark.sql.streaming.multipleWatermarkPolicy` defaults to `"min"`—so **one idle input stream** stalls the global watermark for all streams unless switched to `"max"` (or heartbeat events)!',
          whyOptionsFail: [
            'Clarifies single-stream vs multi-stream `multipleWatermarkPolicy`.',
            'Verified: single stream uses `max`, while multi-stream defaults to `multipleWatermarkPolicy = "min"`—one idle stream freezes the global watermark!',
            'Kafka partitions are independent.',
            'All partitions participate.',
          ],
          interviewerFollowUp:
            'In contrast, how does **Apache Flink / Cloud Dataflow** compute per-partition watermarks vs Spark, and what trade-off does Spark’s `max(event_ts)` choice make?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Watermark Late Data Behavior',
        scenarioPrompt:
          'Your job uses `withWatermark("event_ts", "10 minutes")`. Current watermark is `12:00`. An offline mobile batch sync delivers an event whose `event_ts = 11:45` (15 minutes behind watermark). What happens?',
        options: [
          'Spark automatically adjusts the watermark backward to `11:40`.',
          'The event is **silently dropped** by the stateful aggregation/dedup because `11:45 < watermark (12:00)` and its state has already been evicted. Route ultra-late offline events via a separate batch backfill or widen watermark delay / side-output.',
          'The streaming job crashes with `LateDataException`.',
          'Spark queues the event for tomorrow’s run.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Watermarks never move backward; once watermark reaches `12:00`, earlier windows are finalized/evicted and late rows `< 12:00` are dropped by stateful operators. Stateless Bronze archiving still captures all raw events for batch reconciliation!',
          whyOptionsFail: [
            'Watermarks are strictly monotonically non-decreasing.',
            'Verified: events older than the watermark are dropped from stateful operators—capture raw Bronze first for batch catch-up.',
            'No exception is thrown; drops are silent (observable via `numDroppedRows` metrics!).',
            'Spark does not defer late records to tomorrow.',
          ],
          interviewerFollowUp:
            'Because Silver stateful windows drop `11:45` events silently, why should you ALWAYS write raw Kafka/PubSub events to a **stateless Bronze layer** in parallel?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'flatMapGroupsWithState Custom Session Timeout',
        scenarioPrompt:
          'You need custom user sessionization where a session closes after **30 minutes of inactivity** (session gap window) AND must emit an abandoned-cart alert immediately if no checkout occurs within 15 minutes—even if the user sends no further clicks! Why use `mapGroupsWithState` / `flatMapGroupsWithState` (or `session_window` in Spark 3.2+)?',
        options: [
          'Standard fixed tumbling `window()` cannot resize dynamically on inactivity or fire timeout callbacks on idle users; `flatMapGroupsWithState` with `GroupStateTimeout.EventTimeTimeout()` (or `ProcessingTimeTimeout`) lets you persist custom per-user state and emit an alert automatically when the state timeout expires!',
          'Standard `groupBy` already runs callbacks on empty keys.',
          '`dropDuplicates` triggers cart-abandonment emails.',
          'Tumbler windows fire instantly on zero traffic.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`flatMapGroupsWithState` gives arbitrary per-key stateful logic + explicit `state.setTimeoutTimestamp(...)` / `setTimeoutDuration(...)` callbacks that trigger when `state.hasTimedOut` becomes true—even if that user sends zero further events (once global watermark advances)!',
          whyOptionsFail: [
            'Verified: `flatMapGroupsWithState` with timeouts enables arbitrary stateful workflows and idle-session expiry.',
            'Standard `groupBy` has no per-key timer callbacks.',
            'dropDuplicates only filters duplicates.',
            'Tumbling windows cannot run arbitrary abandonment state machines.',
          ],
          interviewerFollowUp:
            'Note `flatMapGroupsWithState` requires Scala or Spark 3.2+ `applyInPandasWithState` in PySpark—what is the exact Python API name for arbitrary stateful streaming in PySpark?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'failOnDataLoss Kafka Offset Expiration',
        scenarioPrompt:
          'Your streaming job stops for maintenance over a 10-day holiday. Kafka’s retention is 7 days, so the oldest offsets recorded in Spark’s checkpoint were deleted by Kafka brokers. On restart, Spark crashes with `OffsetOutOfRange` / `Some data may have been lost`! Why?',
        options: [
          'Because `failOnDataLoss` defaults to `true`—protecting you from silently skipping expired messages. You must consciously investigate/backfill from cold archive and either set `failOnDataLoss=false` temporarily (to skip lost gap) or restart with a fresh checkpoint.',
          'Spark deleted the Kafka topic during shutdown.',
          'Kafka retention only applies to compacted topics.',
          'Checkpoints automatically keep 30 days of raw Kafka messages.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`failOnDataLoss=true` prevents silent data gaps when Kafka retention deletes unread offsets. Setting `failOnDataLoss=false` lets the stream jump to earliest still-available offset (acknowledging lost data), while cold Bronze/GCS archival recovers the 3-day gap.',
          whyOptionsFail: [
            'Verified: `failOnDataLoss=true` flags expired Kafka offsets loudly instead of silently losing 3 days of events.',
            'Spark never deletes Kafka topics.',
            'Retention deletes old segments in standard time-retained topics.',
            'Checkpoints store offset numbers + operator state, NOT raw Kafka message archives.',
          ],
          interviewerFollowUp:
            'How do you prevent this permanently in Kafka/PubSub retention policy design relative to max expected pipeline outage SLAs?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Kafka Consumer Group vs Spark Direct Offset Tracking',
        scenarioPrompt:
          'Ops checks `kafka-consumer-groups --describe` for your Spark Structured Streaming job and panics because lag doesn’t appear under Kafka consumer offsets! Why?',
        options: [
          'Spark Structured Streaming manages Kafka partition offsets directly inside its **checkpoint directory** (using `assign` rather than Kafka coordinator `__consumer_offsets` commits) for atomic exactly-once coupling with sink commits!',
          'Spark deletes `__consumer_offsets` every trigger.',
          'Spark only reads Kafka partition 0.',
          'Structured Streaming cannot read Kafka.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'To couple offset advancement atomically with state/sink writes, Spark assigns partitions directly and stores offsets in its own durable WAL/checkpoint rather than committing async to `__consumer_offsets`. Monitor lag via Spark `StreamingQueryProgress` (`numInputRows`, `endOffset`) metrics!',
          whyOptionsFail: [
            'Verified: Spark tracks offsets inside its checkpoint WAL, not Kafka `__consumer_offsets`.',
            'Spark doesn’t touch `__consumer_offsets`.',
            'Spark reads all partitions in parallel.',
            'Kafka is Spark’s primary streaming source.',
          ],
          interviewerFollowUp:
            'Wait—if you pass two different `group.id`s or share a `kafka.group.id` between two Spark jobs reading the same topic, does Spark isolate their reads anyway?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Small Files in Streaming Parquet Sinks',
        scenarioPrompt:
          'A `trigger(processingTime="10 seconds")` streaming job writes directly to GCS Parquet (`outputMode("append")`). After 1 week, each hourly folder contains **360 micro-files per partition** (`~2 KB` each), slowing downstream queries 50x! What fixes streaming small-files bloat?',
        options: [
          'Either write to **Delta Lake / Apache Iceberg** with scheduled `OPTIMIZE` compaction (or Delta Auto-Optimize), widen trigger interval (`1–5 minutes`) + `coalesce`, or run an hourly async compaction job.',
          'Lower trigger interval to `100 milliseconds`.',
          'Switch output format to uncompressed CSV.',
          'Set `repartition(1000)` before writing every 10s.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Every 10-second trigger creates a new commit + part files (`8,640` commits/day × `N` partitions!). Widening triggers where latency allows, using Delta/Iceberg `OPTIMIZE` compaction, or coalescing small micro-batches keeps file sizes healthy (128–256 MB) for readers.',
          whyOptionsFail: [
            'Verified: table-format compaction (`OPTIMIZE`), Auto-Optimize, or wider micro-batch triggers cure streaming small-files bloat.',
            '100ms triggers multiply tiny files by 100x!',
            'Uncompressed CSV creates just as many tiny files and breaks columnar reads.',
            'Creates 1,000x more tiny files every 10 seconds!',
          ],
          interviewerFollowUp:
            'If downstream readers query the table *concurrently* while your hourly compaction job merges 10,000 tiny Parquet files into 5 large files, why does plain Parquet break readers whereas **Delta Lake / Iceberg** stays 100% ACID safe?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Update Mode vs Parquet Sink Compatibility',
        scenarioPrompt:
          'You try `stream_df.groupBy(window("ts", "5 minutes")).count().writeStream.outputMode("update").format("parquet").start(...)`. Spark immediately rejects it! Why?',
        options: [
          'Plain Parquet is an append-only file format that cannot mutate previously written rows in place—so `Update` mode requires an upsert-capable sink (`foreachBatch` + Delta/BigQuery `MERGE`, or Kafka/Redis), while Parquet only supports `Append`.',
          'Parquet cannot store `window` structs.',
          '`Update` mode only works with CSV.',
          'count() is unsupported in `Update` mode.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`Update` mode re-emits updated counts for already-emitted windows whenever late events arrive. Plain Parquet file sinks lack row-level upserts and would produce duplicate rows for the same window!',
          whyOptionsFail: [
            'Verified: `Update` mode requires an upsert-capable sink (`foreachBatch MERGE` or KV store); Parquet file sink only supports `Append`.',
            'Parquet stores `window` structs (`start`, `end`) natively.',
            'CSV also only supports `Append`.',
            '`count()` works cleanly in `Update` mode with `foreachBatch` / console / memory sinks.',
          ],
          interviewerFollowUp:
            'Inside `foreachBatch` with `Update` mode + Delta `MERGE`, what happens if you forget `.withWatermark`?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Auto Loader File Notification vs Directory Listing',
        scenarioPrompt:
          'You ingest 50M newly arriving JSON files per day from GCS/S3 via Spark Structured Streaming `readStream.json(...)`. File discovery slows down from 2 seconds to 20 minutes per micro-batch as the bucket grows! Why, and what fixes it?',
        options: [
          'Default `readStream` runs **full directory listing (`LIST`)** on every trigger (`O(total_files_in_bucket)`). Switch to **File Notification mode** (Databricks Auto Loader `cloudFiles.useNotifications=true` via Pub/Sub/SQS, or an event-driven manifest queue) so discovery is `O(new_files_only)`.',
          'Add `.repartition(500)` to the readStream.',
          'Increase `maxFilesPerTrigger` to 10,000,000.',
          'Switch from JSON to XML.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Object stores (GCS/S3) are flat key-value stores where `LIST` operations scale linearly with total historical objects. Event notifications (GCS Pub/Sub notifications / S3 SQS+SNS) push exact newly created object URIs in `O(1)` per file.',
          whyOptionsFail: [
            'Verified: event-driven File Notification mode replaces `O(total_bucket)` directory listing with `O(new_files)`.',
            'Repartition happens after file listing.',
            'Directory listing still runs first regardless of `maxFilesPerTrigger`.',
            'File count still dominates listing cost.',
          ],
          interviewerFollowUp:
            'Also: once a file is successfully processed in Spark/Auto Loader, why does moving/partitioning by date or using `cleanSource="ARCHIVE"` / RocksDB seen-file state keep listing & memory bounded?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Non-Deterministic Streaming UDF Breakage',
        scenarioPrompt:
          'A streaming pipeline enriches events with `F.current_timestamp()` or `F.rand()` *before* a stateful `dropDuplicates` or `join`. Why does that break streaming replay determinism on failure recovery?',
        options: [
          'In micro-batch retries, non-deterministic functions like `rand()` or `current_timestamp()` evaluate to different values than the original failed attempt—producing inconsistent keys/hashes! Use deterministic fields from the source event (or deterministic UUIDs derived from `event_id`).',
          'rand() is illegal in Spark.',
          'current_timestamp() only returns 1970-01-01 in streaming.',
          'Spark freezes `rand()` across all years.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Retry determinism requires that re-processing the same input offsets yields identical output/keys. Deriving timestamps from the event or Kafka ingestion timestamp (and keys from payload attributes) keeps retries deterministic.',
          whyOptionsFail: [
            'Verified: non-deterministic functions change values across batch retries.',
            '`rand()` is valid, just non-deterministic without a fixed seed/key.',
            'It returns current processing time per micro-batch execution.',
            'It changes on every micro-batch retry.',
          ],
          interviewerFollowUp:
            'Contrast `event_ts` (from payload) vs `processing_ts` (`current_timestamp()`)—why is storing **both** (`event_ts` for windowing, `ingested_at` for audit) standard best practice?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Monitoring Streaming Health & Backpressure Lag',
        scenarioPrompt:
          'How do you detect programmatically whether a 24/7 Spark Structured Streaming job is falling behind real-time before an SLA breach?',
        options: [
          'Monitor `StreamingQueryListener` / `StreamingQueryProgress` metrics: alert when `inputRowsPerSecond > processedRowsPerSecond` (processing ratio < 1), `batchDuration > triggerInterval`, or Kafka `endOffset - processedOffset` lag trends upward.',
          'Wait for executors to OOM.',
          'Check `df.count()` in a second terminal.',
          'Inspect only cluster CPU % (low CPU always means healthy).',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'When `processedRowsPerSecond < inputRowsPerSecond` or batch duration exceeds trigger interval, queue lag grows unboundedly. Alerting on `StreamingQueryProgress` consumer lag + watermark progression catches bottlenecks early (note: low CPU can mean external sink throttling or driver bottlenecks!).',
          whyOptionsFail: [
            'Verified: `inputRowsPerSecond` vs `processedRowsPerSecond`, batch duration, and Kafka offset lag catch falling-behind streams proactively.',
            'Waiting for OOM is reactive after an outage.',
            'You cannot call `.count()` on a streaming DataFrame directly.',
            'Low CPU often signals external API/DB blocking or skew on 1 task while others sit idle!',
          ],
          interviewerFollowUp:
            'If `batchDuration` jumps suddenly while `inputRowsPerSecond` stayed flat, which sub-phase inside `durationMs` (`getBatch`, `queryPlanning`, `walCommit`, `addBatch`) tells you whether Kafka, state store, or sink is stalling?',
        },
      },
    ],
  }),
];
