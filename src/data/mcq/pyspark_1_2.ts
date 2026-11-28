import { McqSet } from '../../types/platform';
import { buildMcqSet } from './helpers';

export const PYSPARK_SETS_1_2: McqSet[] = [
  buildMcqSet({
    id: 'mcq-pyspark-01',
    setNumber: 9,
    trackId: 'pyspark',
    trackSetIndex: 1,
    title: 'Data Skew Salting, Hot Keys & Join Strategy Selection',
    focusSummary: '199/200 straggler tasks, broadcast join OOMs, salted key joins, BroadcastHashJoin vs SortMergeJoin, and NULL skew.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Explains why distributed Spark jobs stall on a single task and how Spark chooses physical join algorithms.',
        explanation:
          'PySpark’s #1 interview topic is data skew: 199 tasks finish in 8 seconds while task #200 hangs for 45 minutes or OOMs. Because hash joins and `groupBy` route all rows with the same key hash to one single partition/executor, a single hot key (`NULL`, `-1`, `"walmart"`, or `"bot_traffic"`) concentrates terabytes onto one CPU core.',
        keyTerms: [
          {
            term: 'Data Skew (Straggler Task)',
            definition: 'An uneven key distribution where one partition receives orders-of-magnitude more rows than the median partition, stalling the whole stage barrier.',
          },
          {
            term: 'Broadcast Hash Join (BHJ)',
            definition: 'Copying a small DataFrame completely to every executor so the huge table joins locally in RAM with zero network shuffle.',
          },
          {
            term: 'Sort-Merge Join (SMJ)',
            definition: 'Spark’s default distributed join for two large tables: shuffles both tables by join key hash, sorts each partition, and streams a merge.',
          },
          {
            term: 'Key Salting',
            definition: 'Appending a random suffix `0..K-1` to hot keys on the large side and replicating the matching hot keys `0..K-1` on the small side so work splits across K tasks.',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Traces how salting splits a 400M-row hot key across 16 parallel tasks without dropping matches.',
        title: 'Salting a Skewed 2 TB Clickstream Join (85% NULL / -1 Keys)',
        input: 'clicks (2 TB, 1.7 TB has ad_id=-1) JOIN ads (500 MB, too big for broadcast). Task #42 hangs & spills 800 GB.',
        transformation:
          'Left (`clicks`): add `salt = (rand()*16).cast("int")` when `ad_id == -1` else `0`. Right (`ads`): explode hot key `ad_id == -1` across `sequence(0, 15)` else `[0]`. Join on `(ad_id, salt)`.',
        output: 'Task #42 splits into 16 balanced tasks (~100 GB each), finishing in 4 minutes instead of timing out at 2 hours.',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Provides the decision ladder for diagnosing and fixing PySpark join & skew bottlenecks.',
        steps: [
          {
            stepTitle: 'Step 1: Check Spark UI Stage Summary (Min / Median / Max Task Duration & Shuffle Read)',
            detail: 'If Median task is 4s and Max task is 42m with huge Shuffle Read / Spill on 1 task, you have classic key skew (not insufficient cluster size!).',
          },
          {
            stepTitle: 'Step 2: Try Broadcast Join First When One Side Fits in Executor RAM (< ~100–500 MB)',
            detail: 'Use `F.broadcast(dim_df)`. Broadcast joins never shuffle the large table, so hot keys on the large side stay spread evenly across original input partitions!',
          },
          {
            stepTitle: 'Step 3: Filter or Isolate NULL / Sentinel Keys Before Joining',
            detail: 'In an INNER JOIN, `df.filter(F.col("key").isNotNull())` BEFORE joining eliminates `NULL` skew immediately (and cuts shuffle!). For LEFT JOIN, split `NULL` rows via `unionByName` after joining non-nulls.',
          },
          {
            stepTitle: 'Step 4: Enable Spark 3+ AQE Skew Join Optimization or Apply Manual Salting',
            detail: 'Set `spark.sql.adaptive.skewJoin.enabled=true` for Sort-Merge Joins, or apply selective manual salting on known hot keys (or two-stage salted `groupBy`).',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Equips you with rapid troubleshooting checks for PySpark coding and tuning interviews.',
        clarifyingChecks: [
          'What is the uncompressed in-memory size of the smaller table (watch out for 50 MB Parquet inflating to 2 GB in JVM RAM!)?',
          'Is the join INNER or LEFT OUTER (critical for `NULL` handling and salting)?',
          'Is the skew in a `JOIN` or a `groupBy()` aggregation (two-stage partial salt aggregation)?',
        ],
        baselineToOptimal:
          'Baseline throws more executors at a 1-task straggler (wastes money, still hangs!). Optimal eliminates skew via Broadcast (if small), filtering/splitting NULLs, AQE skew splitting, or selective salting.',
        commonTraps: [
          'Forgetting `broadcast(right_df)` in a **RIGHT OUTER JOIN** is impossible/blocked depending on join direction (you cannot broadcast the preserved outer side cleanly if missing keys need full state!).',
          'Broadcasting a 100 MB compressed Parquet file that expands to 3 GB deserialized JVM objects -> Driver/Executor OOM!',
          'Salting *both* sides randomly without exploding one side -> silently drops `(K-1)/K` of your joined rows!',
        ],
      },
    },
    items: [
      {
        difficulty: 'Medium',
        conceptTag: '199/200 Straggler Task Diagnosis',
        scenarioPrompt:
          'During a PySpark join between a 2 TB `clickstream` table and a 400 MB `campaigns` table, Spark UI shows 199 tasks finish in 10 seconds while 1 task hangs for 45 minutes with 600 GB Shuffle Spill. Adding 50 more executors did not help! What is the root cause and cleanest fix?',
        options: [
          'Severe **key skew** (e.g., `campaign_id IS NULL` or `"default"` routing hundreds of GB to 1 partition). Adding executors leaves that 1 hot key on 1 CPU core. Fix via `broadcast(campaigns)` (if memory allows), filtering/splitting NULLs, AQE `skewJoin`, or selective key salting.',
          'Increase `spark.sql.shuffle.partitions` to 20,000.',
          'Add `.cache()` to `clickstream` before the join.',
          'Lower `spark.executor.cores` to 1.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Hash partitioning hashes every row with the same key onto the exact same partition regardless of whether you have 200 or 20,000 partitions! Broadcasting the small table skips shuffling `clickstream`, or AQE/salting splits the single hot partition.',
          whyOptionsFail: [
            'Verified: key skew puts 1 hot key on 1 task; fix with broadcast, NULL splitting, AQE skewJoin, or salting.',
            'Changing partition count still hashes all identical hot keys into 1 partition!',
            'Caching a 2 TB DataFrame causes massive memory/disk spill before the join even begins.',
            'Doesn’t split the single hot key.',
          ],
          interviewerFollowUp:
            'If `campaigns` is 400 MB *on disk* in Snappy Parquet, why might `broadcast(campaigns)` cause Driver `OutOfMemoryError` unless checked first?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Broadcast Join Uncompressed JVM Inflation',
        scenarioPrompt:
          'You forced `F.broadcast(dim_df)` because `dim_df` was only 180 MB on S3/GCS in Snappy Parquet. The Spark Driver immediately crashed with `OutOfMemoryError`! Why?',
        options: [
          'Compressed Parquet expands 5–15x when deserialized into JVM objects + Spark hash-map structure (`~2+ GB`), exceeding `spark.driver.maxResultSize` or `driver.memory` during `collect()` before broadcast!',
          'Parquet files cannot be broadcast in Spark.',
          'Broadcast joins write to S3 driver disk.',
          'F.broadcast() multiplies the large table across executors.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'BroadcastHashJoin collects the entire small table onto the Driver to construct a HashedRelation/broadcast variable, and columnar Parquet compression (dictionary + RLE + Snappy) hides 5–15x larger in-memory footprint.',
          whyOptionsFail: [
            'Verified: compressed disk size << deserialized JVM hash map size on Driver + Executors.',
            'Parquet tables broadcast normally if small enough in RAM.',
            'Broadcast transfers via Spark BlockManager/Driver RAM.',
            'Broadcast only replicates the *small* DataFrame.',
          ],
          interviewerFollowUp:
            'Before calling `broadcast(dim_df)`, which columns and filters should you prune from `dim_df` to shrink its broadcast footprint?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Broadcast Direction in Outer Joins',
        scenarioPrompt:
          'You want to keep all rows of 2 TB `fact_orders` and enrich with 20 MB `dim_stores`: `fact_orders.join(broadcast(dim_stores), "store_id", "left")`. What happens if someone accidentally wraps the *left* table instead: `broadcast(fact_orders).join(dim_stores, ..., "left")`?',
        options: [
          'In a `LEFT OUTER JOIN`, Spark **cannot broadcast the preserved left stream** (`fact_orders`) and instead falls back to Sort-Merge Join (or OOMs trying to broadcast 2 TB)—always broadcast the *non-preserved* small side (`dim_stores` on right of LEFT JOIN).',
          'LEFT JOIN broadcasts both tables automatically.',
          'Wrapping the left table is faster in Spark 3.',
          'Broadcast converts LEFT JOIN into INNER JOIN.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'In `A LEFT JOIN B`, every row of `A` must be emitted (and non-matching rows need a global hash check only if `A` isn’t streamed). Broadcasting `B` lets Spark stream `A` across its existing partitions and look up `B` locally. You cannot stream `B` and emit unmatched `A`s if `A` is the broadcast build side.',
          whyOptionsFail: [
            'Verified: in LEFT JOIN, broadcast the right (lookup) table; in RIGHT JOIN, broadcast the left table.',
            'Only one side is broadcast in BHJ.',
            'Broadcasting 2 TB fact_orders crashes the Driver or gets ignored.',
            'Join type semantics remain LEFT.',
          ],
          interviewerFollowUp:
            'Can Spark execute a `FULL OUTER JOIN` using `BroadcastHashJoin`?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Two-Stage Salted GroupBy Aggregation',
        scenarioPrompt:
          'There is **no join**—just `events.groupBy("tenant_id").count()` on 3 TB where 60% of events belong to `tenant_id = "mega_corp"`. AQE skewJoin only optimizes *joins*, not `groupBy`! How do you fix `groupBy` skew in PySpark?',
        options: [
          '**Two-Stage Salted Aggregation**: Stage 1 adds `salt = (rand()*32).cast("int")` and computes partial `groupBy("tenant_id", "salt").agg(count("*").alias("cnt"))`; Stage 2 drops `salt` and runs `groupBy("tenant_id").agg(sum("cnt"))`.',
          'Use `repartition(500, "tenant_id")` before `groupBy`.',
          'Replace `count()` with `approx_count_distinct()`.',
          'Call `coalesce(1)` before `groupBy`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Although Spark already does map-side partial `HashAggregate` before shuffle, if Stage 1 partitions themselves are skewed or non-associative/heavy (`collect_list`, `countDistinct`), adding a random salt column spreads partial aggregation across 32 shuffled reducers in Stage 1 before the tiny 32-row final merge in Stage 2!',
          whyOptionsFail: [
            'Verified: two-stage salted groupBy distributes skewed heavy reductions (especially `countDistinct` / UDAFs) across reducers.',
            '`repartition(500, "tenant_id")` hashes all `"mega_corp"` rows into 1 single partition anyway!',
            'approx_count_distinct changes the metric from row count to unique count.',
            'coalesce(1) puts 100% of data onto 1 executor!',
          ],
          interviewerFollowUp:
            'Wait—how do you adapt this two-stage salting trick if the metric is `COUNT(DISTINCT user_id)` (non-additive across random salts) instead of `SUM`/`COUNT(*)`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'NULL Skew Filtering Before INNER Join',
        scenarioPrompt:
          'You run `orders.join(users, orders.referrer_id == users.user_id, "inner")`. 40% of `orders` have `referrer_id = NULL`, causing massive skew in the join! What 1-line check fixes both skew and shuffle volume?',
        options: [
          'Filter `orders.filter(F.col("referrer_id").isNotNull())` before the INNER JOIN—SQL `NULL = NULL` never matches in an inner join, yet Spark can still shuffle NULL rows or fail to push down null-rejection if expressions wrap the key.',
          'Replace `NULL` with `"UNKNOWN"` on both sides.',
          'Convert INNER JOIN to CROSS JOIN.',
          'Use `eqNullSafe` (`<=>`).',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Filtering `.isNotNull()` upfront drops 40% of rows *before* shuffle (note: Catalyst pushes down simple `isNotNull`, though derived expressions or UDF keys often bypass pushdown and shuffle all NULLs to partition 0!).',
          whyOptionsFail: [
            'Verified: explicit `.isNotNull()` on join keys drops unmatched NULLs pre-shuffle.',
            'Replacing NULL with `"UNKNOWN"` on both sides creates a false Cartesian match!',
            'CROSS JOIN explodes all rows.',
            '`<=>` actually *matches* NULL with NULL, multiplying NULL rows quadratically!',
          ],
          interviewerFollowUp:
            'Wait: if the join is a **`LEFT OUTER JOIN`** (`orders LEFT JOIN users`), why can’t you drop `referrer_id IS NULL`—and how do you prevent NULL skew there?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Sort-Merge Join vs Shuffle Hash Join',
        scenarioPrompt:
          'Why does Spark default to **Sort-Merge Join** (`SMJ`) rather than **Shuffle Hash Join** (`SHJ`) for two multi-terabyte tables when broadcast isn’t possible?',
        options: [
          'SMJ streams sorted partitions from disk gracefully with bounded RAM (via external TimSort spill) when a single partition doesn’t fit in memory, whereas SHJ must build an in-memory hash table for an entire partition and OOMs more easily on large/skewed partitions.',
          'SMJ skips shuffling both tables.',
          'SHJ does not support INNER joins.',
          'SMJ only works on Parquet tables.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Sort-Merge Join can spill sort buffers cleanly to local NVMe disk and stream a linear merge without holding a whole partition’s hash map in JVM heap, making it far more resilient against OOM at terabyte scale.',
          whyOptionsFail: [
            'Verified: SMJ spills cleanly during external sort and avoids full-partition in-memory hash tables.',
            'SMJ still shuffles both tables by join key.',
            'SHJ supports inner/outer joins.',
            'Both join algorithms operate on internal UnsafeRow buffers regardless of input format.',
          ],
          interviewerFollowUp:
            'When can enabling Shuffle Hash Join (`preferSortMergeJoin=false` or `SHUFFLE_HASH` hint) actually outperform SMJ by 2–3x?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Range / Inequality Join Explosion in Spark',
        scenarioPrompt:
          'You join `events` (100M rows) to `ip_blocks` (1M rows) on `events.ip_num BETWEEN ip_blocks.start_ip AND ip_blocks.end_ip`. Spark’s physical plan shows `BroadcastNestedLoopJoin` (or `CartesianProduct`) and takes 8 hours! Why?',
        options: [
          'Non-equi conditions (`BETWEEN`, `<`, `>`) lack an equality key, forcing Spark into `O(N × M)` nested-loop comparison! Fix by adding an equi-join **bucket/prefix key** (or Databricks Range Join Optimization bin hint / interval explosion).',
          'Spark doesn’t support `BETWEEN` on integers.',
          'Enabling AQE automatically converts `BETWEEN` into a hash join.',
          'Adding `.repartition(1000)` converts nested loop into Sort-Merge Join.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Without at least one `=` condition, neither BHJ nor SMJ can hash or sort-merge; Spark falls back to `O(N*M)` nested loops. Discretizing intervals into coarse integer bins adds an `=` key so Spark hash/sort-merge joins per bin.',
          whyOptionsFail: [
            'Verified: adding a discretized bin equi-join key turns `O(N*M)` nested loops into `BroadcastHashJoin`/`SMJ`.',
            'Spark supports `BETWEEN` cleanly—just without hash indexing.',
            'AQE does not invent synthetic bucket keys for range predicates.',
            'Repartitioning without an equi-join key still executes nested loops across partitions.',
          ],
          interviewerFollowUp:
            'If an IP range spans across 2 bins `[bin 10, bin 11]`, how does exploding the range side over `sequence(start_bin, end_bin)` avoid missing boundary matches?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Join Key Data Type Mismatch',
        scenarioPrompt:
          'You join `orders.user_id` (`STRING`) to `users.user_id` (`BIGINT`) with `orders.join(users, "user_id")`. What silent issue or plan degradation happens in Spark?',
        options: [
          'Spark implicitly casts `STRING` and `BIGINT` to `DOUBLE` (or `STRING` depending on version/type)! Casting 18-digit integer IDs to `DOUBLE` silently loses precision (`100000000000000001 == 100000000000000002`), causing wrong matches AND blocking Parquet/bucket pruning.',
          'Spark throws a compile error on mismatched join key types.',
          'Spark converts the table into Python dicts.',
          'Join key types have zero impact on numeric precision.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Implicit type coercion between `STRING` and `BIGINT` in Spark can cast both sides to `DOUBLE` (`53-bit` mantissa!), corrupting 64-bit Snowflake/Snowflake-style IDs > `2^53` and defeating bucketing/pruning! Always explicitly cast to matching canonical `BIGINT` or `STRING` before joining.',
          whyOptionsFail: [
            'Verified: explicit casting (`BIGINT` or `STRING`) prevents silent `DOUBLE` precision loss and broken pruning.',
            'Spark silently inserts implicit `Cast` nodes rather than throwing.',
            'Runs in Catalyst/JVM.',
            '18+ digit BIGINTs lose low-order bits when cast to `DOUBLE`.',
          ],
          interviewerFollowUp:
            'Also: if `orders.user_id` has leading zeros `"00123"` vs `123`, how does casting to `STRING` vs `BIGINT` change matching?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Duplicate Column Name Ambiguity After Join',
        scenarioPrompt:
          'You join `df_a.join(df_b, df_a.id == df_b.id)` and then run `df_joined.select("id")`. Spark crashes with `AnalysisException: Reference \'id\' is ambiguous`! Why didn’t passing `"id"` as a string cause this?',
        options: [
          'Passing `df_a.id == df_b.id` retains *both* `id` columns in the schema; passing the string `"id"` (`df_a.join(df_b, on="id")`) merges them into a single `id` column (or alias `df_a.alias("a")` and select `a.id`).',
          'Because Spark forbids selecting `id` after any join.',
          'Because `==` compares memory addresses in PySpark.',
          'Because `df_b` had more rows than `df_a`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`on="id"` (or `on=["id"]`) deduplicates the join key column in the output schema, whereas `df_a.id == df_b.id` preserves two distinct columns both named `"id"`.',
          whyOptionsFail: [
            'Verified: `on="id"` merges the key column; expression equality retains both requiring alias qualification.',
            'Selecting qualified `a.id` or post-`on="id"` works cleanly.',
            'In PySpark, `Column == Column` builds a Catalyst `EqualTo` expression.',
            'Row count is unrelated.',
          ],
          interviewerFollowUp:
            'In a `FULL OUTER JOIN` using `df_a.id == df_b.id`, why might keeping *both* columns (or using `on="id"` which auto-coalesces) matter?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'AQE Dynamic Switch to Broadcast',
        scenarioPrompt:
          'In Spark 3 with **AQE** (`spark.sql.adaptive.enabled=true`), `dim_filtered` is a 10 TB table *before* filtering, so static Catalyst picks Sort-Merge Join. At runtime, `WHERE region = "NZ"` leaves only 8 MB! What does AQE do automatically?',
        options: [
          'After the map stage finishes and actual shuffle output statistics show 8 MB (`<= autoBroadcastJoinThreshold`), AQE dynamically converts the Sort-Merge Join into a **BroadcastHashJoin** mid-query!',
          'AQE cancels the job and restarts from scratch.',
          'AQE leaves it as Sort-Merge Join because physical plans are immutable in Spark 3.',
          'AQE writes the 8 MB to BigQuery instead.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Adaptive Query Execution (AQE) re-optimizes the query plan at shuffle materialization boundaries using exact runtime byte/row counts, converting static SMJs into BHJs when filters shrink a side below the threshold.',
          whyOptionsFail: [
            'Verified: AQE switches static SMJ to BHJ at runtime based on actual post-filter stage statistics.',
            'It re-plans subsequent stages seamlessly without restarting completed map stages.',
            'Spark 3 AQE explicitly mutates remaining physical plan stages at query stage boundaries.',
            'Execution stays in Spark.',
          ],
          interviewerFollowUp:
            'When does AQE’s automatic `skewJoin` conversion fail to trigger—even when one partition is visibly huge?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Python Skew Explode OOM on Salted Right Side',
        scenarioPrompt:
          'You apply manual salting to join `big_df` (1B rows) and `small_df` (10M rows) using `salt_factor = 100` across *every* row of `small_df` (`10M × 100 = 1B` rows!). Your job now runs *slower* than before. Why?',
        options: [
          'You salted **all** keys unconditionally instead of **only the hot skewed keys**! Blowing up 10M normal keys by 100x creates 1B shuffled rows; selective salting only replicates the top few hot keys while leaving normal keys at `salt = 0`.',
          'salt_factor must always be a power of 2.',
          'explode(sequence(0, 99)) only works on STRING columns.',
          'Salting cannot be used with `small_df` over 1M rows.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Exploding a 10M-row table by 100x turns 10M rows into 1B rows across the network. Selective salting checks `if key in hot_keys` (e.g., top 5 keys from a sample/histogram) so 99.9% of keys stay un-replicated (`salt = 0`).',
          whyOptionsFail: [
            'Verified: selective salting splits only hot keys without blowing up the entire normal-key table.',
            'Any positive integer works.',
            'sequence() returns `array<int>` and works alongside any key type.',
            'Selective salting scales to tens of millions easily.',
          ],
          interviewerFollowUp:
            'How can you dynamically identify the `hot_keys` set at runtime in PySpark without hardcoding `"mega_corp"` in code?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Bucket Join Eliminating Shuffle',
        scenarioPrompt:
          'Two 10 TB tables (`orders` and `order_items`) are joined repeatedly every hour on `order_id`. Neither fits in broadcast. How can you eliminate the expensive 20 TB network shuffle on every single hourly join?',
        options: [
          'Pre-write both tables **bucketed and sorted by `order_id` with the exact same `numBuckets`** (`bucketBy(512, "order_id").sortBy("order_id").saveAsTable(...)`) so Spark reads co-located buckets and executes a shuffle-free Sort-Merge Join.',
          'Partition both tables by `order_id` (millions of directories).',
          'Set `spark.sql.autoBroadcastJoinThreshold = -1`.',
          'Call `.repartition(512)` on read only.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Matching Hive/Spark bucketing (`same numBuckets`, `same bucket key`, `sortBy` same key, Spark catalog metadata preserved) lets Spark skip both the Exchange shuffle and Sort phases.',
          whyOptionsFail: [
            'Verified: aligned `bucketBy` + `sortBy` enables shuffle-free Bucket Sort-Merge Joins.',
            'Partitioning by high-cardinality `order_id` creates millions of tiny directories and metadata explosion!',
            '`-1` disables broadcast joins; it doesn’t eliminate SMJ shuffles.',
            '`.repartition(512)` on read *is* a 20 TB shuffle!',
          ],
          interviewerFollowUp:
            'Why do modern Lakehouse formats (Iceberg, Delta Liquid Clustering) largely replace legacy Hive `bucketBy`?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Cross Join Guard Error',
        scenarioPrompt:
          'A PySpark job fails immediately at planning with `AnalysisException: Detected implicit cartesian product for INNER join between logical plans`. Why did Spark block it, and when is `crossJoin()` intentional?',
        options: [
          'Spark detected a join lacking any `=` or correlated condition (or accidentally omitted join key), preventing accidental `O(N×M)` explosions; if an all-pairs matrix is truly intended (e.g., 50 stores × 100 dates), call `.crossJoin()` explicitly.',
          'Spark forbids joining two Parquet tables.',
          'Inner joins require at least 3 key columns.',
          'Catalyst blocks joins when one table is empty.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`spark.sql.crossJoin.enabled` defaults to `false` to catch accidental missing join predicates before burning huge clusters. Explicit `.crossJoin()` signals intentional Cartesian semantics.',
          whyOptionsFail: [
            'Verified: explicit `.crossJoin()` differentiates intentional all-pairs from missing join keys.',
            'Parquet joins are standard.',
            'Single-key joins are standard.',
            'Empty tables join without error.',
          ],
          interviewerFollowUp:
            'What happens in `df_a.join(df_b, df_a.x == df_a.x)` (a typo comparing `df_a.x` to itself!)—does Spark throw implicit cartesian product?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Join Before Filter vs Pushdown',
        scenarioPrompt:
          'You write `orders.join(users, "user_id").filter(F.col("orders.country") == "IN")`. Does Catalyst push `country == "IN"` *before* the join shuffle—and when does pushdown silently **fail**?',
        options: [
          'Catalyst pushes simple filters down before INNER joins, EXCEPT on preserved outer sides or when filtering right-table attributes in a LEFT JOIN (which converts to INNER) or through opaque Python UDFs (`udf(...)` blocks pushdown!).',
          'Catalyst never pushes filters past joins.',
          'Filters only push down if written in SQL, not DataFrame Python API.',
          'Python UDFs push down straight into Parquet footers.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Catalyst optimizes both Python DataFrame and SQL identically via filter pushdown—unless non-deterministic functions, Python UDFs, or outer-join semantics prevent reordering past the join.',
          whyOptionsFail: [
            'Verified: opaque Python UDFs and outer-join constraints block pushdown; otherwise Catalyst pushes filters pre-shuffle.',
            'Predicate pushdown past joins is one of Catalyst’s core rules.',
            'PySpark DataFrame API and Spark SQL share the exact same Catalyst optimizer.',
            'Parquet cannot execute Python UDFs.',
          ],
          interviewerFollowUp:
            'How can you verify in 5 seconds whether `country == "IN"` actually pushed down into the Parquet scan before the `Exchange`?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Self-Join Skew / Window Alternative',
        scenarioPrompt:
          'A team computes each user’s previous order timestamp by self-joining `orders` on `o1.user_id = o2.user_id AND o1.ts > o2.ts` and taking `MAX(o2.ts)`. On power users with 50,000 orders, each power user generates 2.5 billion pairs! What replaces the self-join?',
        options: [
          'Single-pass Window Function: `F.lag("ts").over(Window.partitionBy("user_id").orderBy("ts"))`—reducing `O(K^2)` per user down to `O(K log K)` with only one shuffle of `orders`.',
          'Broadcast `orders` to itself.',
          'Increase `shuffle.partitions` to 10,000.',
          'Use `left_anti` join.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Self-joining on `o1.ts > o2.ts` materializes `K*(K-1)/2` intermediate rows per user (`50,000^2 / 2 = 1.25B`!). `Window` + `lag()` sorts each user partition once in linear-logarithmic time with zero quadratic blowup.',
          whyOptionsFail: [
            'Verified: `Window` + `lag()` eliminates the `O(K^2)` triangular self-join explosion.',
            'Cannot broadcast a massive fact table to itself.',
            'Power users still explode within their single partition.',
            'left_anti drops matched rows rather than computing previous timestamp.',
          ],
          interviewerFollowUp:
            'Even with `Window.partitionBy("user_id")`, what happens if one automated bot `user_id` has 100M events?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Semi-Join vs INNER Join + Distinct',
        scenarioPrompt:
          'You want all `customers` who placed at least one high-value order (`orders` has multiple rows per customer). Compare `customers.join(orders, "cust_id").select(customers["*"]).distinct()` vs `customers.join(orders, "cust_id", "left_semi")`. Why is `left_semi` vastly superior?',
        options: [
          '`left_semi` stops scanning right-side matches at the first hit, avoids duplicating `customers` rows during join, and skips the extra global `.distinct()` shuffle across every column of `customers`!',
          '`left_semi` returns NULLs for non-matching customers.',
          '`.distinct()` is free in Spark.',
          '`left_semi` also projects all columns from `orders`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`left_semi` executes an `EXISTS`-style semi-join: no customer row is ever duplicated, zero `orders` payload columns are carried through the join, and no post-join `.distinct()` shuffle is needed.',
          whyOptionsFail: [
            'Verified: `left_semi` avoids fan-out duplication and removes the expensive `.distinct()` shuffle.',
            'Semi-joins drop non-matching rows (just like INNER JOIN); LEFT OUTER keeps them.',
            '`.distinct()` triggers a full-row hash aggregate + shuffle across all columns.',
            '`left_semi` strictly emits columns from the *left* DataFrame only.',
          ],
          interviewerFollowUp:
            'What is the exact inverse of `left_semi` in PySpark, and how does it behave if `orders.cust_id` contains a `NULL` (unlike SQL `NOT IN`)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Skewed Partition Split Factor (AQE)',
        scenarioPrompt:
          'You enabled Spark 3 AQE (`skewJoin.enabled=true`), yet your skewed join still has a straggler task! Inspecting config shows `skewedPartitionThresholdInBytes = 256MB` and `skewedPartitionFactor = 5`, while median partition is 80 MB and the skew partition is 300 MB. Why didn’t AQE split the 300 MB partition?',
        options: [
          'AQE only triggers skew splitting when a partition exceeds **BOTH** `skewedPartitionThresholdInBytes` (256 MB) **AND** `skewedPartitionFactor * median_size` (`5 × 80 MB = 400 MB`)! Because `300 MB < 400 MB`, AQE left it unsplit.',
          'AQE skewJoin only works on CSV files.',
          'AQE disables skewJoin whenever broadcast threshold > 0.',
          '300 MB exceeds the 256 MB hard limit so Spark skips AQE.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Both conditions must hold (`size > threshold AND size > factor * median`). When median partitions are fairly large (80 MB) or heavily compressed/CPU-dense (small byte size, huge nested arrays), AQE won’t split unless thresholds are tuned.',
          whyOptionsFail: [
            'Verified: AQE requires BOTH `> threshold` AND `> factor * median` (`300 MB < 5 * 80 MB`).',
            'AQE operates on shuffle blocks regardless of source file format.',
            'BHJ and skewJoin work together cleanly.',
            'Exceeding `threshold` is required to trigger, not a disable trigger.',
          ],
          interviewerFollowUp:
            'Does AQE `skewJoin` split skew in a `LEFT OUTER JOIN` if the skew is on the **right (unpreserved)** table vs **left (preserved)** table?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Column Projection Before Join',
        scenarioPrompt:
          'Both `fact_events` (80 columns, 4 TB) and `dim_users` (45 columns, 50 GB) are joined on `user_id`, then `.select("event_id", "user_id", "country")` runs at the end. When does selecting early still matter in custom PySpark UDF/cache pipelines?',
        options: [
          'While Catalyst normally prunes unused columns down to storage, `.cache()` / `.checkpoint()` / Python UDFs (`struct(*)`) or wide `coalesce` barriers *before* `.select()` materialize all 125 columns in memory/shuffle! Selecting only needed columns early guarantees lean buffers.',
          'Spark never prunes columns in Parquet.',
          'Selecting early changes join cardinality.',
          'Spark refuses to run `.select()` after `.join()`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Whenever an intermediate `.cache()`, `.repartition()`, or opaque map/UDF sits between `read` and `select`, Catalyst cannot prune unused columns past that barrier—projecting needed columns immediately after `read` prevents bloated shuffles and caches.',
          whyOptionsFail: [
            'Verified: early `.select()` protects against cache/repartition/UDF pruning barriers.',
            'Catalyst pushes column projection to Parquet when unobstructed.',
            'Column projection does not alter row count.',
            'Selecting after join is valid syntax.',
          ],
          interviewerFollowUp:
            'If you read Parquet with `spark.read.parquet(...).select("a", "b")`, does Spark read the other 78 columns from S3/GCS at all?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'left_anti Join vs SQL NOT IN NULL Safety',
        scenarioPrompt:
          'You want all `all_users` not present in `blocked_users`. `blocked_users` contains one row with `user_id = NULL`. Compare `all_users.join(blocked_users, "user_id", "left_anti")` vs `WHERE user_id NOT IN (SELECT user_id FROM blocked_users)`.',
        options: [
          '`left_anti` safely ignores the `NULL` inside `blocked_users` and returns active users (equivalent to `NOT EXISTS`), whereas SQL `NOT IN` evaluates to UNKNOWN and returns **0 rows**!',
          'Both return 0 rows.',
          '`left_anti` crashes with NullPointerException.',
          'SQL `NOT IN` ignores `NULL` while `left_anti` drops all rows.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Spark’s `left_anti` uses equality matching (`a.key = b.key`) and emits rows from left that fail to match—just like SQL `NOT EXISTS`—so a stray `NULL` on the right never wipes out the whole result.',
          whyOptionsFail: [
            'Verified: `left_anti` is NULL-safe (like `NOT EXISTS`), unlike SQL `NOT IN`.',
            'Only `NOT IN` collapses to 0 rows.',
            'Spark handles NULL keys safely without NPE.',
            'Reversed behavior.',
          ],
          interviewerFollowUp:
            'Wait: what does `left_anti` do if *the left table (`all_users`)* has a row with `user_id = NULL` and `blocked_users` also has `user_id = NULL`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'UnionByName Schema Alignment',
        scenarioPrompt:
          'You merge two DataFrames `us_df` (`col_a, col_b, col_c`) and `eu_df` (`col_c, col_a, col_b`). Someone calls `us_df.union(eu_df)`. What silent disaster happens?',
        options: [
          '`union()` matches **by column position**, silently cramming `eu_df.col_c` into `col_a`! Use `us_df.unionByName(eu_df, allowMissingColumns=True)`.',
          'union() raises a compile-time column name mismatch error automatically.',
          'union() drops mismatched columns.',
          'unionByName deduplicates duplicate rows like SQL `UNION`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'In Spark, `.union()` is strictly positional (`UNION ALL` by index). `.unionByName(..., allowMissingColumns=True)` resolves columns by name and null-fills missing schema additions safely.',
          whyOptionsFail: [
            'Verified: positional `.union()` silently corrupts swapped columns; use `.unionByName()`.',
            'Spark only errors if column *counts* differ or types are totally incompatible—same-type swapped strings silently corrupt data!',
            'Positional union never drops columns when counts match.',
            'Both `union` and `unionByName` are `UNION ALL` (non-deduplicating).',
          ],
          interviewerFollowUp:
            'If `us_df` and `eu_df` have nested `STRUCT` columns whose sub-fields are in different orders, does `unionByName` match inner struct fields by name or position?',
        },
      },
    ],
  }),
  buildMcqSet({
    id: 'mcq-pyspark-02',
    setNumber: 10,
    trackId: 'pyspark',
    trackSetIndex: 2,
    title: 'AQE, Coalesce vs Repartition & Shuffle Partition Tuning',
    focusSummary: 'repartition vs coalesce pitfalls, small-files explosion, AQE partition coalescing, and optimal 128 MB target partition sizing.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Explains how Spark partitions map to tasks and output files, and why partition count controls both cluster utilization and downstream file-listing speed.',
        explanation:
          'Partition count is the single biggest lever in Spark performance. Too few partitions leave cluster cores idle and cause executor OOMs; too many partitions (e.g., default `shuffle.partitions=200` on a 2 MB dataset, or `2,000` partitions × 365 days) flood S3/GCS with millions of tiny files ("small-files problem") and bury the driver in task-scheduling overhead.',
        keyTerms: [
          {
            term: 'repartition(N)',
            definition: 'Triggers a **full network shuffle** across the cluster to evenly hash/round-robin redistribute data into exactly `N` balanced partitions (can both increase and decrease partitions).',
          },
          {
            term: 'coalesce(N)',
            definition: 'Avoids a full network shuffle by **merging neighboring partitions locally** on existing executors to reduce count to `N`. Cannot increase partitions and can break upstream parallelism!',
          },
          {
            term: 'Adaptive Query Execution (AQE) Coalesce',
            definition: 'Spark 3’s runtime rule (`coalescePartitions.enabled`) that automatically merges tiny post-shuffle partitions together toward a target advisory size (default 64 MB) without writing manual guesses.',
          },
          {
            term: 'Small-Files Problem',
            definition: 'Writing thousands of tiny <5 MB Parquet files per partition, making downstream BigQuery/Spark metadata listing, footer reads, and file-open I/O 10–100x slower.',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Demonstrates why putting coalesce(1) at the end of a heavy job silently slows down the *entire* upstream pipeline!',
        title: 'Why coalesce(4) Slowed a 64-Core Heavy Filter Job by 16x',
        input: 'df = spark.read.parquet("100GB_input").filter(heavy_regex).coalesce(4).write.parquet("out")',
        transformation:
          'Because `coalesce(4)` avoids a shuffle, Catalyst fuses the input scan + `heavy_regex` filter straight into the 4 output tasks! Instead of 64 cores filtering 100 GB in parallel, only **4 cores** run the entire 100 GB scan + regex!',
        output: 'Fix: either write with AQE/repartition(4) *after* a shuffle barrier, or use `maxRecordsPerFile` / Delta `OPTIMIZE` compaction.',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Gives clear rules for sizing partitions, avoiding small files, and using coalesce vs repartition properly.',
        steps: [
          {
            stepTitle: 'Step 1: Aim for 128 MB–256 MB Per Partition / Output File',
            detail: 'Compute `target_partitions = total_uncompressed_or_parquet_size / 128 MB`. On 128 GB, use ~1,000 partitions; on 500 MB, ~4 partitions.',
          },
          {
            stepTitle: 'Step 2: Use repartition() When Increasing Parallelism or Fixing Upstream Skew',
            detail: '`coalesce(1000)` on a 10-partition DataFrame silently stays at 10! And `coalesce(4)` before/without a shuffle bottlenecks upstream compute to 4 tasks.',
          },
          {
            stepTitle: 'Step 3: Let Spark 3 AQE Coalesce Tiny Post-Shuffle Partitions',
            detail: 'Set `spark.sql.adaptive.enabled=true` and `spark.sql.adaptive.coalescePartitions.enabled=true` with a high initial `shuffle.partitions` (e.g. 2000 for TB jobs) so AQE shrinks small stages automatically.',
          },
          {
            stepTitle: 'Step 4: Guard Partitioned Writes (`partitionBy("date")`) Against `P × F` File Multiplication',
            detail: '200 Spark partitions writing across 50 `date` folders creates up to `200 × 50 = 10,000` tiny files! Call `.repartition("date")` (or `.repartition(N, "date")`) before `write.partitionBy("date")`.',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Helps you diagnose hidden Spark UI stage slowdowns caused by partition count mistakes.',
        clarifyingChecks: [
          'Are you trying to shrink output file counts after a wide shuffle, or parallelize a narrow read/UDF?',
          'Are you writing partitioned output (`partitionBy("dt")`) where each executor holds rows for all dates?',
          'Is Spark 3 AQE enabled, or does a manual `.repartition()` override AQE coalescing?',
        ],
        baselineToOptimal:
          'Baseline blindly calls `.coalesce(1)` everywhere (killing upstream parallelism / OOMing 1 node) or leaves `shuffle.partitions=200` on both 50 MB and 5 TB jobs. Optimal uses AQE coalescing for shuffles, `.repartition(N, "partition_col")` or `maxRecordsPerFile` on partitioned writes, and avoids manual `coalesce` before narrow heavy transforms.',
        commonTraps: [
          'Calling `.coalesce(100)` expecting to *increase* partitions from 10 to 100 (it stays 10!).',
          'Adding an explicit `.repartition()` right after a `groupBy()` in Spark 3 (disabling/overriding AQE’s automatic partition coalescing!).',
          'Using `coalesce(1)` on a 20 GB output DataFrame (pushes all 20 GB onto 1 executor -> OOM + 1-hour write).',
        ],
      },
    },
    items: [
      {
        difficulty: 'Hard',
        conceptTag: 'coalesce() Collapsing Upstream Stage Parallelism',
        scenarioPrompt:
          'You read 200 GB of raw JSON across 1,600 partitions on a 100-core cluster, run a heavy Python UDF filter, and append `.coalesce(5).write.parquet(...)` at the end to emit 5 clean output files. Surprisingly, Spark UI shows the **entire JSON read + UDF stage running on only 5 tasks** (taking 16x longer)! Why?',
        options: [
          'Because `coalesce(5)` performs **no shuffle**, Spark collapses the entire narrow pipeline (`read -> UDF -> write`) into 5 tasks! Fix by forcing a shuffle boundary (`repartition(5)`) after the heavy UDF stage (or letting AQE / post-write compaction merge the 5 files).',
          'Because JSON readers in Spark are always limited to 5 tasks.',
          'Because `write.parquet` runs single-threaded.',
          'Because `coalesce(5)` cancels the UDF.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Narrow transformations inside a single stage share the stage’s output partition count. Appending `coalesce(5)` without a shuffle merges all 1,600 input splits into 5 narrow parent partitions *at the start of the stage*, starving 95 cores!',
          whyOptionsFail: [
            'Verified: no-shuffle `coalesce(5)` narrows the *entire preceding narrow stage* down to 5 tasks.',
            'JSON reads split freely across hundreds of tasks.',
            'Parquet writes run in parallel across all tasks in the stage.',
            'The UDF still runs, just squeezed onto 5 tasks instead of 100.',
          ],
          interviewerFollowUp:
            'If `coalesce(5)` runs *after* a `groupBy()` wide shuffle instead of after `read()`, does `coalesce(5)` still slow down the `groupBy()` map side?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'coalesce Cannot Increase Partitions',
        scenarioPrompt:
          'You load a single 800 MB `.csv.gz` file (which is non-splittable, giving only **1 partition**). You call `df.coalesce(64)` to parallelize downstream transforms across your 64-core cluster. How many tasks run?',
        options: [
          'Only **1 task**! `coalesce()` can only *decrease* partition count by merging existing partitions—you must call `df.repartition(64)` (triggering a shuffle) to split 1 partition across 64 cores.',
          '64 tasks.',
          '8 tasks.',
          'Spark throws IllegalArgumentException.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`.gz` compression is non-splittable, yielding 1 partition. `coalesce(64)` is a no-op when `64 > current_partitions (1)`. `repartition(64)` executes a round-robin shuffle to spread rows across all 64 cores.',
          whyOptionsFail: [
            'Verified: `coalesce` cannot increase partitions; `repartition(64)` is required after reading non-splittable `.gz`.',
            'coalesce never splits existing partitions.',
            'Remains 1.',
            'Spark silently keeps 1 partition without throwing.',
          ],
          interviewerFollowUp:
            'Why do Parquet, Snappy-compressed Avro, and `bzip2` avoid this 1-partition bottleneck compared to `.csv.gz`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Small-Files Multiplication With partitionBy',
        scenarioPrompt:
          'A job has 200 shuffle partitions and writes `.write.partitionBy("country").parquet(out)` across 150 countries, producing **30,000 tiny 100 KB files** (`200 × 150`)! Downstream BigQuery external queries crawl. How do you emit 1–2 right-sized files per country?',
        options: [
          'Call `df.repartition("country")` (or `df.repartition(2, "country")` for large countries) right before `.write.partitionBy("country")` so all rows for a given country land on the same 1–2 tasks.',
          'Call `df.coalesce(1)` before `.write.partitionBy("country")`.',
          'Increase `shuffle.partitions` to `2000`.',
          'Sort by `country` using `sortWithinPartitions`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Without pre-repartitioning by the output partition column, every Spark task holds rows for all 150 countries and opens 150 separate Parquet files (`T × C`). `repartition("country")` co-locates each country onto 1 task (or `repartition(N, "country")` / salted expression for huge skewed countries).',
          whyOptionsFail: [
            'Verified: `repartition("country")` eliminates `tasks × partition_values` file multiplication.',
            '`coalesce(1)` forces the entire dataset through 1 slow writer task (risking OOM) even though it outputs 1 file/country.',
            'Increases files to `2000 × 150 = 300,000`!',
            'sortWithinPartitions sorts locally inside each of the 200 tasks—still writing 30,000 files.',
          ],
          interviewerFollowUp:
            'If India (`IN`) has 50 GB while Vatican (`VA`) has 5 KB, why does plain `df.repartition("country")` cause skew—and how does `df.repartition("country", (F.rand()*4).cast("int"))` or `spark.sql.files.maxRecordsPerFile` help?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'AQE Shuffle Partition Coalescing',
        scenarioPrompt:
          'Why can you safely set `spark.sql.shuffle.partitions = 2000` globally on a multi-purpose Spark 3 cluster without creating 2,000 tiny output files on small 50 MB jobs?',
        options: [
          'With `spark.sql.adaptive.enabled=true` and `coalescePartitions.enabled=true`, AQE reads actual map shuffle bytes and automatically coalesces tiny contiguous shuffle partitions together down toward `advisoryPartitionSizeInBytes` (e.g., 64 MB -> 1–2 tasks!).',
          'Spark 3 ignores `shuffle.partitions` completely.',
          'Parquet merges 2,000 files automatically after write.',
          'AQE compresses 2,000 empty tasks into GPU threads.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Setting `shuffle.partitions` high gives large 5 TB stages enough partitions to avoid OOM/spill, while AQE’s `coalescePartitions` collapses 2,000 empty/tiny partitions on 50 MB stages down to 1–2 tasks at runtime.',
          whyOptionsFail: [
            'Verified: high initial `shuffle.partitions` + AQE coalescing scales smoothly from MBs to TBs.',
            'AQE uses `shuffle.partitions` as the upper starting bound before coalescing.',
            'Parquet never merges separate task output files automatically.',
            'Runs on JVM CPU executors.',
          ],
          interviewerFollowUp:
            'Why does calling an explicit `df.repartition(200)` in your Python code *prevent* AQE from coalescing that shuffle automatically (unless `rebalance` or config allows)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'sortWithinPartitions vs orderBy',
        scenarioPrompt:
          'You want rows sorted by `event_ts` inside each output Parquet file (for better min/max Parquet row-group pruning) without funneling 2 TB through a global total order. Which API should you use?',
        options: [
          '`df.sortWithinPartitions("event_ts")`—sorts locally inside each partition with zero extra network shuffle, unlike global `df.orderBy("event_ts")` (which runs RangePartitioning across the whole cluster).',
          '`df.orderBy("event_ts").coalesce(1)`',
          '`df.distinct()`',
          '`df.repartition(1)`',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`sortWithinPartitions` sorts each partition’s local rows in-place before Parquet writes row-group min/max stats, skipping the expensive sampling + range-partition shuffle required for global `orderBy`.',
          whyOptionsFail: [
            'Verified: `sortWithinPartitions` improves Parquet min/max pruning without a global range-sort shuffle.',
            'Global `orderBy` + `coalesce(1)` serializes 2 TB onto 1 core.',
            'distinct() hashes rows, not time-sorts them.',
            'Single partition OOMs at 2 TB.',
          ],
          interviewerFollowUp:
            'If you already ran `df.repartition("date")` before writing, why does chaining `.sortWithinPartitions("user_id", "event_ts")` make downstream `WHERE user_id = ?` Parquet queries up to 20x faster?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: '2 GB Partition Block Limit & Shuffle Spill',
        scenarioPrompt:
          'A Spark job handles 1 TB of data with `shuffle.partitions = 200` (5 GB per partition!), causing `FetchFailedException` / `Too large frame` / `Max block size (2 GB) exceeded` during shuffle! Why?',
        options: [
          'In Spark, a single shuffle block cannot exceed `2 GB` (`Integer.MAX_VALUE` bytes in Netty/ByteBuffer), and 5 GB partitions thrash executor RAM. Raise `shuffle.partitions` (e.g., `4000`–`8000` so partitions stay ~128–250 MB) or split skewed keys!',
          'Netty only allows 200 partitions total per cluster.',
          'Parquet files cannot exceed 200 KB.',
          'Shuffle blocks are capped at 2 MB.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'JVM arrays and Netty shuffle frames are indexed by signed 32-bit `int` (`2 GB` hard limit). Keeping partition sizes cleanly around ~128–256 MB via higher `shuffle.partitions` prevents 2 GB block crashes and reduces disk spill.',
          whyOptionsFail: [
            'Verified: >2 GB shuffle blocks hit JVM/Netty 32-bit buffer limits; target 128–256 MB per partition.',
            'Spark supports tens of thousands of partitions.',
            'Parquet files commonly span hundreds of MBs.',
            'The hard limit is ~2 GB (`2^31 - 1` bytes), not 2 MB.',
          ],
          interviewerFollowUp:
            'If raising `shuffle.partitions` to 8,000 still leaves **one** partition > 2 GB, what does that immediately prove?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Input Split Merging (maxPartitionBytes)',
        scenarioPrompt:
          'Your upstream landing bucket has 80,000 tiny 50 KB Parquet files (4 GB total). Setting `spark.sql.files.maxPartitionBytes = 128MB` helps, yet Spark still launches **40,000+ read tasks** because `openCostInBytes` (default 4 MB) makes Spark think each 50 KB file costs 4 MB! How do you pack more small files per read task?',
        options: [
          'Increase `spark.sql.files.openCostInBytes` (e.g., to 16–32 MB) or run pre-read compaction—actually *lowering* `openCostInBytes` (e.g., to 1 MB) lets Spark pack **more** tiny files into each 128 MB partition (128 / 1 = 128 files/task instead of 128 / 4 = 32 files/task)!',
          'Lower `maxPartitionBytes` to 50 KB.',
          'Increase `shuffle.partitions` to 80,000.',
          'Call `.coalesce(80000)` before filtering.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Spark calculates each file’s packed weight as `fileSize + openCostInBytes`. With `openCostInBytes=4MB` and `maxPartitionBytes=128MB`, Spark stops packing after ~32 tiny files per task (`32 * 4MB = 128MB`), launching 2,500 tasks! Lowering `openCostInBytes` (or raising `maxPartitionBytes` to 256 MB) packs many more tiny files per task.',
          whyOptionsFail: [
            'Verified: adjusting `openCostInBytes` / `maxPartitionBytes` packs more tiny files per read task.',
            'Lowering `maxPartitionBytes` to 50 KB creates 80,000 tasks—making it far worse!',
            'shuffle.partitions doesn’t control Stage 0 file-read split packing.',
            'coalesce only increases or decreases downstream, never raises to 80,000.',
          ],
          interviewerFollowUp:
            'Note the subtle trade-off: why does Spark have `openCostInBytes = 4MB` in the first place instead of `0`?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'repartition() RoundRobin vs HashPartitioning',
        scenarioPrompt:
          'What is the internal partitioning difference between `df.repartition(100)` (no column arg) vs `df.repartition(100, "user_id")`?',
        options: [
          '`repartition(100)` uses **RoundRobinPartitioning** (perfectly equal row counts across 100 partitions, ignoring keys), whereas `repartition(100, "user_id")` uses **HashPartitioning** (co-locating matching `user_id` rows together, risking skew if `user_id` is skewed).',
          'Both use HashPartitioning on the first column.',
          'repartition(100) avoids any network shuffle.',
          'repartition(100, "user_id") sorts globally.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Count-only `repartition(N)` distributes rows evenly via RoundRobin—great for curing input skew before row-wise UDFs. Column-based `repartition(N, col)` hashes by `col`, ideal before `partitionBy(col)` writes or repeated joins/windows on `col`.',
          whyOptionsFail: [
            'Verified: count-only = RoundRobin (even distribution); column-keyed = HashPartitioning (key co-location).',
            'Count-only never hashes by column 0.',
            'Both forms of `repartition` execute a full network shuffle.',
            'HashPartitioning does not sort within partitions.',
          ],
          interviewerFollowUp:
            'What partitioning strategy does `df.repartitionByRange(100, "event_ts")` use, and when is it better than hash partitioning?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'maxRecordsPerFile Capping File Size',
        scenarioPrompt:
          'One partition (`date=2026-11-27` Black Friday) holds 40M rows while normal days hold 1M rows. `df.repartition("date")` writes a single huge 12 GB Parquet file for Black Friday! What 1-line write option splits huge single-partition outputs cleanly without affecting normal days?',
        options: [
          '`.option("maxRecordsPerFile", 1_000_000)`—each task automatically rolls over to a new part-file every 1M rows.',
          '`.coalesce(1)`',
          '`.mode("overwrite")`',
          '`.option("compression", "none")`',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`maxRecordsPerFile` forces Spark’s `FileFormatWriter` to close the current Parquet file and start a new part file whenever a task writes N records—capping max file size without creating extra small files on quiet days.',
          whyOptionsFail: [
            'Verified: `maxRecordsPerFile` rolls over oversized partition files automatically.',
            'Forces everything onto 1 executor and still emits 1 huge 12 GB file.',
            'Overwrite controls replace vs append mode.',
            'Disabling compression makes the file 4x larger (~48 GB)!',
          ],
          interviewerFollowUp:
            'Wait: while `maxRecordsPerFile` keeps output *files* cleanly sized, the Black Friday task itself still processes 40x more rows in RAM! How does `repartitionByRange` or salting help the *task* too?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Skewed coalesce() Distribution',
        scenarioPrompt:
          'You have 100 input partitions across 10 nodes; 10 partitions hold 1 GB each and 90 partitions hold 1 MB each. You run `df.coalesce(10)` intending 10 balanced ~100 MB partitions. Instead, partition #0 ends up with **5 GB** while others stay tiny! Why?',
        options: [
          '`coalesce()` greedily merges partitions based on rack/node locality without inspecting byte sizes or shuffling—it can easily group five 1 GB partitions together onto one output partition!',
          'coalesce() always puts all odd rows in partition 0.',
          'coalesce() runs sort-merge on keys.',
          'Parquet requires partition 0 to be largest.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'To avoid network transfer, `coalesce()` merges co-located partitions blindly without balancing row/byte counts. Whenever upstream sizes vary wildly, `repartition(10)` (or AQE coalescing on shuffle blocks, which *does* inspect shuffle block sizes!) balances evenly.',
          whyOptionsFail: [
            'Verified: naive `coalesce()` ignores byte balance and can glue huge partitions together.',
            'No odd-row rule exists.',
            'coalesce performs zero sorting or key inspection.',
            'Parquet files have no size-order rules.',
          ],
          interviewerFollowUp:
            'Why is AQE’s `coalescePartitions` safe against this bug unlike manual `.coalesce(N)`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Dynamic Partition Overwrite Mode',
        scenarioPrompt:
          'You write an incremental batch for `date=2026-03-30` into a partitioned Parquet/Delta table via `.mode("overwrite").partitionBy("date")`. Without setting `partitionOverwriteMode="dynamic"`, what catastrophic incident occurs?',
        options: [
          '**Static overwrite** deletes the **entire multi-year table directory** and leaves ONLY `date=2026-03-30`! Always set `partitionOverwriteMode="dynamic"` (or use Delta `replaceWhere` / Iceberg `overwritePartitions`).',
          'Static overwrite appends duplicate rows to `2026-03-30`.',
          'Spark throws an error preventing any overwrite on partitioned tables.',
          'Dynamic overwrite deletes the previous 7 days.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Spark’s default `partitionOverwriteMode` is `static`, meaning `.mode("overwrite")` wipes the entire root table folder! `dynamic` mode inspects which partition values exist in the incoming DataFrame and overwrites ONLY those partitions (note: Delta `replaceWhere` is even safer because empty-DF writes won’t skip or silently delete).',
          whyOptionsFail: [
            'Verified: `static` overwrite wipes the entire historical table! Use `dynamic` or Delta `replaceWhere`.',
            'Overwrite replaces rather than appends.',
            'Spark executes static overwrite silently without throwing!',
            'Dynamic mode only touches partition keys present in the written DataFrame.',
          ],
          interviewerFollowUp:
            'What happens with `partitionOverwriteMode="dynamic"` if today’s upstream batch legitimately has **0 rows** for `date=2026-03-30`, and yesterday had stale bad rows there?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'AQE Advisory Partition Size Tuning',
        scenarioPrompt:
          'In Spark 3, AQE coalesces tiny shuffle partitions toward `spark.sql.adaptive.advisoryPartitionSizeInBytes` (default 64 MB). On a 5 TB pipeline writing wide Parquet tables with heavy downstream joins, why do teams often bump `advisoryPartitionSizeInBytes` to `128MB`–`256MB`?',
        options: [
          'Raising the advisory size from 64 MB to 128–256 MB cuts total shuffle/output partition tasks in half (fewer scheduling RPCs, larger sequential HDFS/S3 reads, and fewer Parquet files) while staying safely below OOM.',
          '64 MB is the maximum file size S3 supports.',
          'Raising advisory size disables disk spill permanently.',
          'It doubles CPU core clock speed.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'For terabyte pipelines, 64 MB yields ~80,000 partitions across 5 TB! Increasing `advisoryPartitionSizeInBytes` to 128–256 MB keeps task count manageable (~20k–40k) and aligns cleanly with 128 MB Parquet block/file sweet spots.',
          whyOptionsFail: [
            'Verified: tuning advisory partition size to 128–256 MB reduces task overhead and small files on TB-scale jobs.',
            'S3 supports objects up to 5 TB.',
            'Spill still triggers if memory runs low.',
            'Purely scheduler/partition sizing.',
          ],
          interviewerFollowUp:
            'What happens if you raise `advisoryPartitionSizeInBytes` too high—say `2GB`—on a 16 GB-per-executor cluster with 4 cores per executor?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Driver Memory vs Partition Count',
        scenarioPrompt:
          'A Spark job creates 200,000 tiny partitions and immediately hits Driver GC pauses and `OutOfMemoryError`—even before executors finish Stage 1. Why does excessive partition count hurt the **Driver**?',
        options: [
          'The Spark **Driver** tracks metadata, `MapStatus` shuffle block locations (`partitions × mappers`), and `TaskDescription` objects for every single task—hundreds of thousands of partitions bloat Driver heap and RPC serialization!',
          'Executors send all raw CSV data to the Driver.',
          'Each partition spawns a new Driver JVM.',
          'Parquet files are merged inside Driver RAM.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Shuffle map-output tracking scales with `M × R` metadata entries on the Driver (`MapOutputTrackerMaster`). Keeping partition counts sane (~2–4x total cores, or ~128 MB per partition) protects Driver memory and scheduling latency.',
          whyOptionsFail: [
            'Verified: Driver tracks task/shuffle metadata (`MapStatus`), so excessive partitions overwhelm Driver heap & scheduling.',
            'Data stays on executors (unless `.collect()`/`.toPandas()` is called).',
            'One Driver JVM coordinates all executors.',
            'Parquet tasks write directly from executors to object storage.',
          ],
          interviewerFollowUp:
            'When does `.collect()` or `.toPandas()` also cause Driver OOM even when partition count is only 200?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Redundant Repartitioning Between Stages',
        scenarioPrompt:
          'An engineer writes `df.repartition(400, "user_id").groupBy("user_id").agg(...)`. Why is that `.repartition(400, "user_id")` completely redundant (or worse)?',
        options: [
          'Wait: `groupBy("user_id")` *itself* already hash-partitions by `"user_id"`, AND if `repartition` uses `400` while `shuffle.partitions` is `200`, Spark may still inject **two consecutive shuffles** (or override AQE)! Just set `shuffle.partitions` and let `groupBy` do one shuffle.',
          'groupBy does not shuffle data without repartition first.',
          'repartition() converts DataFrames to RDDs.',
          'groupBy fails if partition count is 400.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Both `repartition(N, "user_id")` and `groupBy("user_id")` trigger a hash shuffle (`Exchange hashpartitioning(user_id)`). Worse, calling `repartition(N, col)` with a mismatched count or before a different key forces double network shuffles and prevents map-side partial `HashAggregate` before the `repartition`!',
          whyOptionsFail: [
            'Verified: `repartition` before `groupBy` on the same key blocks map-side partial aggregation before the first shuffle and can trigger double shuffles.',
            'groupBy natively performs the needed hash shuffle.',
            'repartition stays in DataFrame/Catalyst.',
            'Any partition count works in groupBy.',
          ],
          interviewerFollowUp:
            'Why does adding `.repartition("user_id")` *before* `groupBy("user_id").count()` actually **hurt** even if only 1 shuffle runs? (Hint: partial `HashAggregate` combiner!)',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Repartition + Window Without Extra Shuffle',
        scenarioPrompt:
          'You compute **three** different window functions all sharing `Window.partitionBy("account_id").orderBy("ts")`, followed by a `join` on `"account_id"`. Checking `.explain()` shows only **one** `Exchange hashpartitioning(account_id)`! Why?',
        options: [
          'Catalyst recognizes that all three windows and the join share the exact same distribution requirement (`hashpartitioning(account_id)`) and **reuses the single shuffle** across all stages.',
          'Window functions never shuffle data.',
          'Spark runs all 3 windows on the Driver.',
          'OrderBy removes the need for partitioning.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Catalyst’s `EnsureRequirements` planner rule inspects `outputPartitioning` and `outputOrdering` of child operators—when consecutive windows/joins share the same `partitionBy` key, Spark avoids redundant shuffles!',
          whyOptionsFail: [
            'Verified: Catalyst `EnsureRequirements` reuses a single `Exchange` when consecutive operators share partition keys.',
            'Windows definitely shuffle by `PARTITION BY` unless data is already partitioned that way.',
            'Windows execute distributed on executors.',
            'Sorting requires co-located partitions first.',
          ],
          interviewerFollowUp:
            'What happens in `.explain()` if Window 1 uses `partitionBy("account_id")` and Window 2 uses `partitionBy("account_id", "currency")`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Shuffle Compression & Local NVMe I/O',
        scenarioPrompt:
          'During massive 10 TB shuffles on Spark, executors hit network saturation AND local `/tmp` disk fills up (`No space left on device`). Which two Spark configs reduce shuffle byte volume over network and disk?',
        options: [
          'Keep `spark.shuffle.compress=true` (LZ4/Zstd via `spark.io.compression.codec=zstd` for better ratio) AND project/filter columns *before* wide shuffles.',
          'Set `spark.shuffle.compress=false` to save CPU.',
          'Switch from Parquet to CSV on input.',
          'Set `spark.driver.memory = 512m`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Shuffling uncompressed rows blows up both NIC bandwidth and local scratch SSDs. Using `zstd` (`spark.io.compression.codec=zstd`) compresses shuffle files ~2x tighter than LZ4, and early column/row pruning cuts raw bytes shuffled.',
          whyOptionsFail: [
            'Verified: shuffle compression (`zstd`/`lz4`) + early column/filter pruning relieve shuffle network & scratch disk pressure.',
            'Disabling compression explodes shuffle disk/network usage 3–4x.',
            'Input CSV slows Stage 0 parsing without shrinking internal shuffle.',
            'Driver memory doesn’t increase executor scratch disk.',
          ],
          interviewerFollowUp:
            'In Dataproc / EMR, why does attaching **Local NVMe SSDs** to Spark worker nodes dramatically beat standard persistent disks for shuffle-heavy jobs?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Checking Partition Count & Sizes in PySpark',
        scenarioPrompt:
          'You suspect your DataFrame has 2,000 mostly-empty partitions before writing. How do you check the exact partition count and non-empty distribution cleanly without collecting the whole dataset?',
        options: [
          '`df.rdd.getNumPartitions()` for count, and `df.groupBy(F.spark_partition_id()).count().show()` for exact per-partition row skew distribution.',
          '`len(df.collect())`',
          '`df.count()`',
          '`df.printSchema()`',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`F.spark_partition_id()` aggregates row counts per physical partition inside executors and returns only `N` small integer summary rows—exposing empty partitions or 100x skew in seconds.',
          whyOptionsFail: [
            'Verified: `getNumPartitions()` + `spark_partition_id()` groupBy inspects skew safely without collecting data.',
            'collect() pulls all data to the Driver -> OOM!',
            'count() returns total rows, hiding partition distribution.',
            'printSchema() shows columns/types only.',
          ],
          interviewerFollowUp:
            'Wait: why might `df.select(F.spark_partition_id())` trigger a stage execution and behave differently if called *after* a `.cache()` vs before?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'AQE Dynamic Coalesce + Custom Repartition Conflict',
        scenarioPrompt:
          'In Spark 3.x, you enabled AQE `coalescePartitions`, yet a stage right after `.repartition(500)` still runs **all 500 tasks** on 10 MB of data without coalescing! Why?',
        options: [
          'Explicit user `.repartition(N)` hints are treated as user-forced partition counts—AQE respects explicit `REPARTITION_BY_NUM` hints and does **not** coalesce them (unlike `groupBy`/`join` shuffles, or `.rebalance()` in Spark 3.2+).',
          'AQE only coalesces below 100 partitions.',
          'AQE crashes on 10 MB datasets.',
          'repartition(500) disables AQE globally for the whole SparkSession.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Because developers sometimes call `.repartition(500)` intentionally for parallelism, Spark AQE avoids overriding explicit `REPARTITION_BY_NUM` shuffles (`coalescePartitions` targets normal shuffles or `rebalance()` hints in SQL/Spark 3.2+).',
          whyOptionsFail: [
            'Verified: explicit `.repartition(N)` suppresses AQE coalescing on that shuffle; use `rebalance` or avoid manual `.repartition(N)`.',
            'AQE coalesces thousands of partitions.',
            'AQE handles tiny datasets well.',
            'AQE still applies to other stages in the query.',
          ],
          interviewerFollowUp:
            'What is the difference between `df.repartition("date")` and Spark 3.2+ `REBALANCE("date")` hint?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Speculative Execution for Stragglers',
        scenarioPrompt:
          'Occasionally 1 random Spot/Preemptible VM in your Spark cluster degrades due to noisy-neighbor disk/network throttling (not data skew!), holding up a 2,000-task stage. Which Spark config mitigates hardware stragglers?',
        options: [
          '`spark.speculation=true`—Spark detects tasks running significantly slower than the median completed task and launches a duplicate speculative copy on another healthy node, taking whichever finishes first.',
          '`spark.sql.adaptive.skewJoin.enabled=true` (replaces slow hardware).',
          '`spark.executor.instances=1`.',
          '`spark.task.maxFailures=0`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Hardware/noisy-neighbor stragglers (where shuffle byte size is normal, unlike data skew) are solved by `spark.speculation=true`, which races a backup task on another executor and kills the slower twin.',
          whyOptionsFail: [
            'Verified: `spark.speculation=true` launches backup copies for hardware-slow stragglers (safe when sinks are idempotent!).',
            'skewJoin only splits oversized shuffle *data*, not slow hardware.',
            '1 executor removes all redundancy and speed.',
            'Setting maxFailures=0 aborts the whole job on a single transient task error.',
          ],
          interviewerFollowUp:
            'Why is `spark.speculation=true` **dangerous** if your task writes non-idempotently (e.g., calling an external REST POST or appending straight to a non-transactional SQL DB inside `foreachPartition`)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Range Partitioning for Time-Series Skew',
        scenarioPrompt:
          'You ingest IoT readings where timestamps are heavily clustered during morning commute (`8–9 AM` has 10x rows of `3–4 AM`). Hashing by `hour` makes 8 AM huge and 3 AM empty. Which partitioning strategy creates equal-sized time-ordered partitions?',
        options: [
          '`df.repartitionByRange(200, "event_ts")`—Spark samples the data first to compute quantiles and splits `event_ts` into 200 balanced range partitions regardless of burst density!',
          '`df.repartition(200, "hour")`',
          '`df.coalesce(200)`',
          '`df.groupBy("event_ts")`',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`repartitionByRange` samples the dataset to find quantile split boundaries, splitting dense 8–9 AM traffic across many partitions while merging sparse 3–4 AM intervals into fewer partitions.',
          whyOptionsFail: [
            'Verified: `repartitionByRange` uses quantile sampling to balance bursty time-series data evenly.',
            'Hash partitioning by `hour` puts all of 8 AM into 1 single partition!',
            'coalesce doesn’t rebalance by timestamp quantiles.',
            'groupBy aggregates instead of balancing output partitions.',
          ],
          interviewerFollowUp:
            'Note the cost: why does `repartitionByRange` launch a quick extra sampling job before the main shuffle?',
        },
      },
    ],
  }),
];
