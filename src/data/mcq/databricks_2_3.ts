import { McqSet } from '../../types/platform';
import { buildMcqSet } from './helpers';

export const DATABRICKS_SETS_2_3: McqSet[] = [
  buildMcqSet({
    id: 'mcq-databricks-02',
    setNumber: 31,
    trackId: 'databricks',
    trackSetIndex: 2,
    title: 'Medallion Bronze-Silver-Gold, Photon Engine & Auto Loader (`cloudFiles`)',
    focusSummary: 'Bronze-Silver-Gold contracts, Photon C++ vectorized execution & spill tuning, Auto Loader directory listing vs file-notification scaling, Trigger.AvailableNow, and `_rescued_data`.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Explains Databricks ingestion, Medallion layering contracts, and native C++ Photon execution.',
        explanation:
          'Modern Databricks lakehouses combine **Auto Loader (`cloudFiles`)** for scalable incremental ingestion without expensive `LIST` scans, the **Medallion Architecture (Bronze -> Silver -> Gold)** to separate raw replayable audit from cleansed entities and marts, and the **Photon C++ Vectorized Engine** to crush classic JVM Spark bottlenecks.',
        keyTerms: [
          {
            term: 'Auto Loader (`cloudFiles`)',
            definition: 'Incremental cloud file source backed by RocksDB state supporting File Notification (SQS/PubSub) or incremental listing, schema evolution, and `_rescued_data`.',
          },
          {
            term: 'Bronze -> Silver -> Gold',
            definition: '**Bronze** = lossless raw history; **Silver** = deduplicated, schema-enforced conformed entities; **Gold** = domain aggregates, KPIs, and feature marts.',
          },
          {
            term: 'Photon Engine',
            definition: 'Native C++ SIMD vectorized execution engine replacing JVM Catalyst execution for SQL/DataFrame/Delta operations.',
          },
          {
            term: '`_rescued_data` Column',
            definition: 'Auto-populated JSON column holding unexpected fields or type-mismatch values so ingestion never drops rows silently or crashes.',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Shows how Auto Loader replaces O(N_files) Spark directory scans with O(delta) event notifications.',
        title: 'Fixing a Stalled Streaming JSON Ingest Over 12M GCS Objects',
        input: 'Streaming job uses `spark.readStream.json("gs://raw-iot/2026/*")` across 12M files and hangs for 22 minutes per trigger on the Driver.',
        transformation:
          'Plain `readStream.json` re-lists all 12M keys every trigger. Switching to `format("cloudFiles").option("cloudFiles.useNotifications", "true")` consumes GCS Pub/Sub file events directly and persists seen paths in RocksDB.',
        output: 'Trigger latency drops from 22 minutes (`Driver OOM`) to `< 1 second`.',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Provides concrete Auto Loader, Medallion, and Photon tuning rules.',
        steps: [
          {
            stepTitle: 'Step 1: Keep Bronze Immutable & Lossless',
            detail: 'Never drop rows destructively in Bronze—preserve `_source_file`, `_ingested_at`, and `_rescued_data` for replayability.',
          },
          {
            stepTitle: 'Step 2: Use `cloudFiles.useNotifications` Above ~100k Files',
            detail: 'File-notification queues eliminate `LIST` API throttling and Driver OOM on deep buckets.',
          },
          {
            stepTitle: 'Step 3: Avoid Python `@udf`s Inside Photon Pipelines',
            detail: 'Row-by-row Python UDFs serialize buffers out of Photon C++ into JVM/Python—replace with native `pyspark.sql.functions`.',
          },
          {
            stepTitle: 'Step 4: Prefer `Trigger.AvailableNow` Over `Trigger.Once`',
            detail: '`AvailableNow` drains backlogs across bounded `maxFilesPerTrigger` micro-batches instead of OOMing in one giant batch.',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Surfaces common Medallion, Photon fallback, and checkpoint traps during Databricks interviews.',
        clarifyingChecks: [
          'Do we need 24/7 continuous streaming (`processingTime`) or scheduled incremental batches (`AvailableNow`)?',
          'Are upstream JSON types unstable (`schemaHints` + `rescue` vs strict Silver `TRY_CAST`)?',
          'Are Spark transforms 100% Catalyst SQL/DataFrame functions (Photon-accelerated) or Python UDFs?',
        ],
        baselineToOptimal:
          'Baseline re-lists 10M files via `readStream`, breaks Photon with Python UDFs, and uses `Trigger.Once`. Optimal uses Auto Loader + `AvailableNow`, native SQL/Photon transforms, and lossless Bronze -> conformed Silver -> Gold marts.',
        commonTraps: [
          'Storing `cloudFiles.schemaLocation` in ephemeral `/tmp`.',
          'Paying Photon DBUs on clusters spending 90% time in Python UDFs.',
          'Running `.dropDuplicates(["id"])` without `.withWatermark(...)` -> unbounded state OOM.',
        ],
      },
    },
    items: [
      {
        difficulty: 'Medium',
        conceptTag: 'Auto Loader (`cloudFiles`) vs Standard Spark `readStream` Listing',
        scenarioPrompt:
          'An ingestion job reads incoming JSONs from `s3://logs/raw/` (18M historical files) using standard `spark.readStream.json(...)`. Every micro-batch spends 19 minutes on the Driver before tasks start, then OOMs. Why does Auto Loader (`format("cloudFiles")`) fix this?',
        options: [
          'Standard `readStream` compresses all 18M files on the Driver.',
          'Standard `readStream` re-lists all 18M S3 keys on every trigger in JVM heap, whereas **Auto Loader (`cloudFiles`)** uses SQS/PubSub file notifications (or incremental listing) + off-heap **RocksDB** state, touching only new arrivals (`O(delta)`).',
          'Auto Loader deletes old S3 files automatically.',
          'Standard `readStream` only reads CSV.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Enumerating 18M S3 keys takes ~18,000+ paginated `LIST` calls per trigger and fills Driver JVM heap. Auto Loader’s notification mode + RocksDB tracks seen files in `O(delta)` time.',
          whyOptionsFail: [
            'The bottleneck is repeated object enumeration (`LIST`), not compression.',
            'Verified: Auto Loader eliminates `O(N_total_files)` directory listing scans.',
            'Source objects stay untouched unless `cleanSource` is configured.',
            'Supports Parquet/JSON/CSV alike.',
          ],
          interviewerFollowUp:
            'When folders are strictly lexicographically ordered (`YYYY/MM/DD/HH/`), how does Auto Loader **Incremental Directory Listing** stay fast without needing SQS/PubSub IAM setup?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: '`Trigger.Once` OOM vs `Trigger.AvailableNow`',
        scenarioPrompt:
          'An hourly batch job uses Auto Loader with `.trigger(once=True)` and `.option("maxFilesPerTrigger", 1000)`. After a 500,000-file backfill lands overnight, the job ignores `maxFilesPerTrigger` and OOMs in one giant batch! What replaces `trigger(once=True)`?',
        options: [
          '`.trigger(continuous="1 second")`',
          'Remove `checkpointLocation`.',
          '**`.trigger(availableNow=True)`**—processes all queued files across bounded micro-batches honoring `maxFilesPerTrigger`, then shuts down cleanly.',
          'Set `cloudFiles.validateOptions = false`.',
        ],
        correctIndex: 2,
        debrief: {
          whyCorrectWorks:
            'Deprecated `trigger(once=True)` ignores rate caps and jams the whole backlog into 1 micro-batch. `trigger(availableNow=True)` drains all pending files incrementally across multiple rate-limited micro-batches.',
          whyOptionsFail: [
            '`continuous` doesn’t work with Auto Loader or batch termination.',
            'Removing checkpoints resets offsets and re-reads everything.',
            'Verified: `trigger(availableNow=True)` safely paces large backfills.',
            'Unrelated.',
          ],
          interviewerFollowUp:
            'Why does `AvailableNow` also keep Delta file sizes healthier than a single massive unthrottled batch?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Photon Silent Fallbacks (Python UDFs)',
        scenarioPrompt:
          'You move a 10 TB PySpark ETL job to a **Photon-enabled** cluster, yet Spark UI shows grey JVM/Python (`BatchEvalPython`) stages instead of gold Photon nodes, and your bill goes UP! What in the code disabled Photon?',
        codeSnippet: `@F.udf("string")\ndef clean_code(val):\n    return val.strip().upper() if val else "UNK"\n\ndf = spark.read.table("bronze").withColumn("code", clean_code("raw_code"))`,
        codeLanguage: 'python',
        options: [
          'Photon disables itself on Delta tables.',
          'Calling a **Python `@udf`** forces row serialization from Photon C++ -> JVM -> Python row-by-row; replacing it with native **`F.coalesce(F.upper(F.trim("raw_code")), F.lit("UNK"))`** keeps 100% execution in Photon C++.',
          'Photon only runs Scala, not PySpark.',
          '`spark.read.table` skips Photon.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'PySpark SQL functions (`F.upper`, `F.trim`, `F.when`) execute natively in Photon C++ SIMD buffers. A Python `@udf` forces expensive row-by-row marshaling out of Photon.',
          whyOptionsFail: [
            'Photon is built specifically for Delta/Parquet.',
            'Verified: avoid row-by-row Python UDFs on Photon clusters.',
            'PySpark DataFrame plans compile directly into Photon C++.',
            'Delta tables are Photon’s primary target.',
          ],
          interviewerFollowUp:
            'If a pipeline genuinely requires a Python-only NLP library, why should you isolate that step onto a non-Photon cluster?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Auto Loader `_rescued_data` & `rescue` Schema Evolution',
        scenarioPrompt:
          'Upstream webhook JSONs send `discount_pct: "N/A"` into a `DOUBLE` field AND add an unexpected `promo_tag` field. With `cloudFiles.schemaEvolutionMode = "rescue"`, what happens to the Bronze stream?',
        options: [
          'Both `"discount_pct": "N/A"` and `"promo_tag"` are captured cleanly inside the JSON **`_rescued_data`** column without crashing the stream or losing data.',
          'The pipeline aborts the entire batch immediately.',
          'Auto Loader silently drops those rows permanently.',
          'Auto Loader converts `discount_pct` in-place to `STRING` and breaks Gold.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`rescue` mode prioritizes zero-downtime Bronze ingestion with full data preservation: unexpected columns and type mismatches land in `_rescued_data` for Silver inspection/alerting.',
          whyOptionsFail: [
            'Verified: `_rescued_data` avoids both crashes and silent data loss.',
            'Only happens in `failOnNewColumns` / strict mode.',
            'Zero silent drops.',
            '`rescue` doesn’t mutate existing column types.',
          ],
          interviewerFollowUp:
            'When is `addNewColumns` appropriate in Bronze vs `rescue`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Medallion Anti-Pattern: Destructive Filtering Before Bronze',
        scenarioPrompt:
          'An engineer filters `WHERE status != "TEST" AND amount > 0` before writing `bronze_orders`. Six months later, Finance needs `"TEST"` sandbox transactions for audit—and Kafka retention expired! What Medallion rule was broken?',
        options: [
          'Bronze cannot run SQL filters.',
          'Bronze tables cannot use Delta.',
          'Bronze must stay a **lossless raw archive** (`_ingested_at`, `_source_file`) so Silver/Gold rule changes can always replay from Bronze without relying on expired upstream retention.',
          'Gold should read directly from Kafka.',
        ],
        correctIndex: 2,
        debrief: {
          whyCorrectWorks:
            'Medallion relies on Bronze being an immutable, unfiltered system of record inside the lakehouse; business filters, dedupe, and cleaning belong in Silver.',
          whyOptionsFail: [
            'Technical capability isn’t the issue—data loss is.',
            'Bronze IS Delta.',
            'Verified: keep Bronze lossless for replayability.',
            'Gold shouldn’t bypass Bronze/Silver governance.',
          ],
          interviewerFollowUp:
            'When would a Quarantine table sit alongside Silver rather than inside Bronze?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Photon Off-Heap C++ Memory Starvation Trap',
        scenarioPrompt:
          'You manually set `spark.executor.memory` to 90% of instance RAM on a Photon cluster. Executors start dying with OS **`oom-killer`** / C++ allocation errors while JVM heap looks nearly empty! Why?',
        options: [
          'Photon runs on GPU VRAM.',
          'Photon allocates vectorized execution buffers in **native C++ off-heap memory**, NOT JVM heap—locking 90% of OS RAM into JVM heap starves Photon’s C++ engine and triggers OS OOM-kill.',
          'Photon keeps shuffle buffers in S3.',
          'Higher `spark.executor.memory` doubles Photon speed.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Photon executes in native off-heap C++ memory; oversizing JVM `spark.executor.memory` steals RAM from C++ buffers and OS page cache. Leave Databricks default memory splits untouched on Photon.',
          whyOptionsFail: [
            'CPU SIMD execution, not GPU.',
            'Verified: Photon uses off-heap native memory, not JVM heap.',
            'Spills go to local NVMe disk.',
            'It actively starves Photon!',
          ],
          interviewerFollowUp:
            'Why do **local NVMe instance families** dramatically outperform network-EBS-only VMs when Photon spills?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Auto Loader `inferColumnTypes = "false"` vs `VARIANT` in Bronze',
        scenarioPrompt:
          'Forty microservices emit JSON where `"latency"` is `12` today and `"12.5"` tomorrow. Why do teams often keep Bronze JSON columns as `STRING` (`inferColumnTypes = "false"`) or `VARIANT` and enforce strict `TRY_CAST` types in Silver?',
        options: [
          'Auto Loader cannot parse integers.',
          'Preventing brittle inferred types in Bronze guarantees zero ingestion failures on upstream type drift; Silver performs strict `TRY_CAST` validation + quarantine cleanly.',
          'Strings compress 5x smaller than `INT`.',
          'Silver cannot cast strings.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Decoupling ingestion stability (flexible `STRING`/`VARIANT` in Bronze) from schema contracts (`TRY_CAST` + validation in Silver) prevents a single team’s JSON drift from halting Bronze.',
          whyOptionsFail: [
            'Auto Loader infers types cleanly when stable.',
            'Verified: resilient Bronze (`STRING`/`VARIANT`) + strict Silver contracts.',
            'Columnar integers compress far better than strings.',
            'Silver casts cleanly.',
          ],
          interviewerFollowUp:
            'How does Databricks’ native **`VARIANT`** type improve query speed over plain JSON `STRING`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Streaming `dropDuplicates` State Explosion Without Watermark',
        scenarioPrompt:
          'Mobile SDKs retry duplicate events up to 2 hours late. Running `stream.dropDuplicates(["event_id"])` **without `.withWatermark(...)`** runs cleanly for a week, then OOMs executors! Why?',
        options: [
          '`dropDuplicates` isn’t supported in streaming.',
          'Without a watermark, Spark must persist **every `event_id` ever seen since day 0** in RocksDB/JVM state forever until memory/disk blows up; use `.withWatermark("event_ts", "2 hours").dropDuplicatesWithinWatermark(["event_id"])` (or partition-scoped Delta `MERGE`).',
          'Watermarks delete duplicates out of Bronze.',
          'Without watermark, Spark only checks the last 1 row.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Unbounded streaming `dropDuplicates` never knows when an old ID is safe to forget, causing monotonic state growth. Adding a watermark bounds state retention cleanly.',
          whyOptionsFail: [
            'Supported when bounded.',
            'Verified: always bound streaming deduplication state with a watermark (or Delta `MERGE` for multi-week windows).',
            'Watermarks only govern operator state eviction.',
            'It retains ALL historical keys forever.',
          ],
          interviewerFollowUp:
            'What if duplicate retries can arrive **30 days later** (too big for streaming state)—how do you dedupe cheaply with Delta `MERGE`?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Incremental Silver-to-Gold Aggregation via Change Data Feed',
        scenarioPrompt:
          '`gold_daily_rev` aggregates 500M `silver_orders` rows/day across 5 years, and late updates affect the last 7 days. Rebuilding all 5 years nightly takes 3 hours. What cuts runtime to <2 minutes?',
        options: [
          'Read Silver’s **Change Data Feed (CDF)** to find ONLY modified `order_date`s, recompute daily totals strictly for those touched dates, and `replaceWhere` / `MERGE` only those partitions into Gold (or use a DLT Materialized View).',
          'Run `SELECT DISTINCT *` on Gold.',
          'Use `repartition(1)`.',
          'Keep appending updates without subtracting old totals.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Affected-partition recomputation via Silver CDF scopes work strictly to the handful of modified dates instead of rescanning 5 years of frozen history.',
          whyOptionsFail: [
            'Verified: CDF-driven affected-date `replaceWhere`/`MERGE` or DLT MV cuts Gold runtime massively.',
            'Doesn’t update sums.',
            'OOMs.',
            'Double-counts revenue.',
          ],
          interviewerFollowUp:
            'Why is tracking touched `order_date`s safer than assuming only `CURRENT_DATE` changed?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: '`cloudFiles.schemaHints` Preserving Leading Zeros in ZIP Codes',
        scenarioPrompt:
          'Auto Loader infers `zip_code` as `INT` (`"02138"` becomes `2138`) and all-null `alt_phone` as `VOID` on Day 1, yet you still want automatic inference for 70 other columns. What option fixes just those two fields?',
        options: [
          'Hand-code all 72 columns and disable schema evolution.',
          'Convert all Parquet outputs to CSV.',
          'Set **`cloudFiles.schemaHints = "zip_code STRING, alt_phone STRING"`** so Auto Loader locks those columns while auto-inferring the rest.',
          'Set `allowOverwrites = true`.',
        ],
        correctIndex: 2,
        debrief: {
          whyCorrectWorks:
            '`schemaHints` lets you override only the treacherous fields (IDs/ZIP codes/all-null startup fields) without losing automated schema inference for wide evolving payloads.',
          whyOptionsFail: [
            'Rigid schemas break on harmless upstream additions.',
            'Makes inference worse.',
            'Verified: `schemaHints` fixes selective column types cleanly.',
            'Unrelated.',
          ],
          interviewerFollowUp:
            'What happens silently if `cloudFiles.allowOverwrites = false` and an upstream job overwrites an existing S3 filename?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Serverless Jobs Compute vs All-Purpose Interactive Cluster DBU Cost',
        scenarioPrompt:
          'A team schedules 25 nightly Databricks Workflow notebooks onto a shared **All-Purpose Interactive Cluster** instead of **Jobs Compute / Serverless Jobs**. Why does their DBU bill drop ~50–65% as soon as they switch?',
        options: [
          'Jobs Compute disables Photon.',
          'All-Purpose interactive DBUs cost **2x–3x more per DBU** than automated Jobs/Serverless Jobs compute and accrue idle auto-termination minutes between tasks.',
          'Jobs Compute runs Python 2x faster.',
          'All-Purpose charges per row.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Production Workflows should ALWAYS run on Jobs Compute or Serverless Jobs (much lower $/DBU + zero idle linger), reserving All-Purpose clusters strictly for interactive notebook dev.',
          whyOptionsFail: [
            'Both support Photon.',
            'Verified: switching scheduled Workflows off All-Purpose clusters is an instant ~50%+ FinOps win.',
            'Same engine, different pricing tier.',
            'Billed by DBUs + cloud VMs.',
          ],
          interviewerFollowUp:
            'In a 10-task DAG, how does a **Shared Job Cluster** (or Serverless) avoid paying 10 separate VM boot delays?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Databricks Serverless SQL Warehouse for BI Cold Starts & Concurrency',
        scenarioPrompt:
          'Tableau users wait 4 minutes every morning for clusters to spin up and hit heavy query queuing during Monday reviews. Which compute type fixes both sub-5s boot AND BI concurrency?',
        options: [
          'Single-Node All-Purpose cluster.',
          'Lowering `shuffle.partitions` to `1`.',
          '**Serverless Databricks SQL Warehouse** (boots in seconds from warm pools, runs Photon natively, and auto-scales multi-cluster SQL endpoints).',
          'Exporting tables to CSV on GCS.',
        ],
        correctIndex: 2,
        debrief: {
          whyCorrectWorks:
            'Databricks SQL Serverless Warehouses eliminate 4-minute cloud VM provisioning delays and automatically scale horizontal clusters to absorb concurrent BI load.',
          whyOptionsFail: [
            'No multi-cluster SQL concurrency.',
            'Kills parallelism.',
            'Verified: Serverless SQL Warehouses solve cold-start latency and BI queuing.',
            'Bypasses Lakehouse governance.',
          ],
          interviewerFollowUp:
            'How does **Predictive I/O** + **Disk Cache** speed up repeated Monday BI queries?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Auto Loader `includeExistingFiles` Initial Multi-Million File Backfill',
        scenarioPrompt:
          'You launch Auto Loader (`useNotifications = true`) on an S3 bucket holding **10M historical files (15 TB)** plus live arrivals, leaving `includeExistingFiles` at its default (`true`). What happens on first launch?',
        options: [
          'SQS sends 10M historical notifications backward in time.',
          'Auto Loader ignores all 10M historical files.',
          'Auto Loader runs a **massive initial distributed directory backfill** of all 10M historical files alongside registering notifications—requiring `maxFilesPerTrigger` / `AvailableNow` sizing (or `includeExistingFiles = false` if history was loaded already).',
          'Auto Loader fails after 1,000 files.',
        ],
        correctIndex: 2,
        debrief: {
          whyCorrectWorks:
            'SQS only captures future writes, so `includeExistingFiles=true` triggers an initial full listing backfill on startup. Throttling via `maxFilesPerTrigger` + `AvailableNow` avoids first-run OOMs.',
          whyOptionsFail: [
            'S3 SQS doesn’t backfill historical objects.',
            'Default `true` actively ingests existing files.',
            'Verified: size initial `includeExistingFiles` backfills intentionally.',
            'Scales to tens of millions via RocksDB.',
          ],
          interviewerFollowUp:
            'How does Auto Loader deduplicate if an overlapping SQS event arrives during initial listing?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Disk Cache (NVMe) vs Spark `.cache()` JVM RAM',
        scenarioPrompt:
          'Calling `spark.read.table("silver_5tb").cache()` on a Photon cluster exhausts memory and slows queries down. Why does Databricks **Disk Cache** outperform manual `.cache()` here?',
        options: [
          'Disk Cache only works on CSV.',
          'Spark `.cache()` survives cluster restarts.',
          '**Spark `.cache()`** pins uncompressed objects in JVM heap/executors causing GC & OOM, whereas **Disk Cache** silently caches remote Parquet slices onto local worker **NVMe SSDs** outside JVM heap across queries.',
          'Both allocate inside JVM heap.',
        ],
        correctIndex: 2,
        debrief: {
          whyCorrectWorks:
            'Disk Cache leverages fast local NVMe SSDs transparently without stealing JVM/Photon execution RAM needed for joins and aggregations.',
          whyOptionsFail: [
            'Works specifically on Parquet/Delta.',
            'Ephemeral to cluster lifetime.',
            'Verified: rely on NVMe Disk Cache instead of `.cache()` on multi-TB Delta tables.',
            'Different memory tiers.',
          ],
          interviewerFollowUp:
            'Why must worker VMs include **local NVMe SSDs** for Disk Cache to shine?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: '`foreachBatch` Re-Execution Bug Across Multiple Sinks',
        scenarioPrompt:
          'Inside `foreachBatch(process_batch)`, `batch_df` writes to `silver_orders` AND `silver_metrics` without calling `batch_df.persist()`. What subtle correctness & cost bug occurs?',
        options: [
          '`foreachBatch` cannot write to two tables.',
          'Spark caches `batch_df` automatically across both writes.',
          'Spark **re-executes the entire upstream stream transform TWICE**—wasting compute and risking divergent `current_timestamp()`/`uuid()` values between the two tables unless you call `batch_df.persist()` + `.unpersist()`.',
          '`unpersist()` deletes the Delta tables.',
        ],
        correctIndex: 2,
        debrief: {
          whyCorrectWorks:
            'Each `.write` inside `foreachBatch` triggers a separate Spark job over `batch_df`; wrapping multi-sink writes in `batch_df.persist()` + `try/finally: batch_df.unpersist()` guarantees single evaluation and consistent timestamps/UUIDs.',
          whyOptionsFail: [
            'Multi-sink fan-out is standard in `foreachBatch`.',
            'Spark does NOT auto-cache across `foreachBatch` writes.',
            'Verified: always `persist()` + `unpersist()` inside multi-write `foreachBatch`.',
            'Frees temporary cache only.',
          ],
          interviewerFollowUp:
            'How do `batch_id` + `txnAppId`/`txnVersion` make partial-failure retries between table 1 and table 2 idempotent?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Extracting Non-Hive Paths via `_metadata.file_path` vs `input_file_name()`',
        scenarioPrompt:
          'Partner drops arrive in non-Hive paths (`gs://drop/2026/03/15/acme/data.parquet`), and you need `partner` and `dt` as Silver columns cleanly in Photon/Unity Catalog. Which built-in column replaces deprecated `input_file_name()`?',
        options: [
          '`F.col("_metadata.file_path")` (and `_metadata.file_modification_time`), parsed via `regexp_extract`—fully supported in Photon and Unity Catalog Shared clusters.',
          'Setting `mergeSchema = true` turns folder names into columns.',
          'Parquet embeds GCS folder trees automatically.',
          'Running `dbutils.fs.ls()` per row inside a UDF.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`_metadata` struct (`file_path`, `file_size`, `file_modification_time`) works seamlessly across Photon, Unity Catalog, and Auto Loader without `input_file_name()` legacy quirks.',
          whyOptionsFail: [
            'Verified: use `_metadata.file_path` for path lineage and non-Hive folder extraction.',
            '`mergeSchema` tracks file schemas only.',
            'Folders aren’t embedded in rows.',
            'Catalogastrophically slow.',
          ],
          interviewerFollowUp:
            'When folders ARE Hive-formatted (`partner=acme/dt=2026-03-15/`), how does `cloudFiles.partitionColumns` avoid regex parsing completely?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Gold Pre-Aggregated Marts vs Direct 20 TB Silver BI Scans',
        scenarioPrompt:
          '500 executives load a 40-chart KPI dashboard refreshing every 30s directly against a 20 TB `silver_events` table, causing massive SQL Warehouse spend. What Gold layer change fixes cost and latency?',
        options: [
          'Materialize compact **Gold summary Delta tables** (e.g., 50 MB `gold_kpi_daily_region`) clustered cleanly so BI hits serve in `<150ms` from NVMe cache instead of scanning 20 TB per chart.',
          'Scale SQL Warehouse to `4X-LARGE` pointing at Silver.',
          'Run `OPTIMIZE` every 30s on Silver.',
          'Export 20 TB to Sheets.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Pre-aggregating business KPIs once into a compact Gold layer shrinks dashboard scan volume from terabytes to megabytes.',
          whyOptionsFail: [
            'Verified: Gold marts amortize heavy scans once for thousands of BI hits.',
            'Prohibitively expensive.',
            '`OPTIMIZE` doesn’t aggregate raw events into KPI grains.',
            'Impossible.',
          ],
          interviewerFollowUp:
            'How do Unity Catalog **Metric Views / Semantic Governance** prevent Finance and Marketing Gold tables from diverging on KPI formulas?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Streaming Checkpoint Compatibility Across Code Deploys',
        scenarioPrompt:
          'You add a new `groupBy` key to an existing Spark Structured Streaming query and restart it pointing at the old `checkpointLocation`. Why does it crash on startup?',
        options: [
          'Any Python edit breaks checkpoints.',
          'Deleting the checkpoint preserves exact offsets.',
          'Stateless `SELECT`/`filter` edits usually resume cleanly, whereas **stateful operator changes** (`groupBy`, watermarks, stream-stream joins) invalidate serialized RocksDB state schemas—requiring a fresh checkpoint from an explicit aligned offset/timestamp.',
          'Stateful changes always migrate automatically.',
        ],
        correctIndex: 2,
        debrief: {
          whyCorrectWorks:
            'Checkpoints bind both offsets and stateful operator key/value schemas; modifying stateful schemas requires starting a new checkpoint cleanly.',
          whyOptionsFail: [
            'Stateless filter/projection tweaks generally resume.',
            'Deleting checkpoints loses offsets.',
            'Verified: stateful schema changes require a new checkpoint + clean cutover offset.',
            'Schema changes break serialized state stores.',
          ],
          interviewerFollowUp:
            'Why does keeping stateless **Bronze Auto Loader** separate from stateful **Silver/Gold** protect Bronze checkpoints during business-logic changes?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Normalized Silver vs Denormalized Gold OBT Trade-Off',
        scenarioPrompt:
          'Why do Lakehouse teams maintain normalized entities in **Silver** (`silver_orders`, `silver_customers`) yet still publish a denormalized **Gold One Big Table (`gold_orders_obt`)**?',
        options: [
          'Delta forbids `JOIN`s in Gold.',
          'OBT prevents all storage duplication.',
          'Normalized Silver keeps SCD2 updates, deduplication, and GDPR deletes clean in one place, while Gold OBT pays the multi-billion-row join ONCE in ETL so BI tools run zero-shuffle single-table scans.',
          'Normalization only saves money if Gold is deleted.',
        ],
        correctIndex: 2,
        debrief: {
          whyCorrectWorks:
            'Silver optimizes for single-source-of-truth maintainability; Gold OBT optimizes for BI analyst ergonomics and zero-join scan latency.',
          whyOptionsFail: [
            'Delta supports full SQL joins everywhere.',
            'OBT intentionally denormalizes dimension attributes.',
            'Verified: combine maintainable normalized Silver with fast denormalized Gold OBT/marts.',
            'Both layers serve distinct purposes.',
          ],
          interviewerFollowUp:
            'How do you propagate a `customer_segment` correction from `silver_customers` into historical `gold_orders_obt` rows?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Higher-Order Array `FILTER()` Before `EXPLODE()` in Photon',
        scenarioPrompt:
          'Each row holds a 5,000-element `items` array. Running `F.explode("items")` and joining 3 dimension tables BEFORE filtering `WHERE item.sku_type = "DIGITAL"` spills 800 GB to disk! What cuts spill by 95%?',
        options: [
          'Use `F.explode_outer` twice.',
          'Filter the array inline **BEFORE exploding** with **`F.filter("items", lambda x: x.sku_type == \'DIGITAL\')`** (vectorized inside Photon!), avoiding 4,995 useless exploded rows per event before joining.',
          'Parse JSON via Python UDF.',
          'Set `repartition(1)`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Higher-order SQL functions (`FILTER`, `TRANSFORM`, `EXISTS`) prune arrays in place before `EXPLODE` inflates cardinality 5,000x.',
          whyOptionsFail: [
            'Increases exploded row count.',
            'Verified: `F.filter()` before `explode()` slashes shuffle & join explosion.',
            'Breaks Photon vectorization.',
            'Single-partition OOM.',
          ],
          interviewerFollowUp:
            'When you only need to check *whether* a cart had a digital SKU (not emit 1 row per item), why does `F.exists(...)` avoid `explode()` altogether?',
        },
      },
    ],
  }),

  buildMcqSet({
    id: 'mcq-databricks-03',
    setNumber: 32,
    trackId: 'databricks',
    trackSetIndex: 3,
    title: 'Unity Catalog Governance, Delta Live Tables (DLT) & `VACUUM` Safety',
    focusSummary: 'Unity Catalog 3-level namespace, Managed vs External `DROP`, Shared Mode `.rdd` limits, DLT Streaming Tables vs Materialized Views vs `APPLY CHANGES`, Quarantine Expectations, and `VACUUM` safety.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Covers Databricks enterprise governance (Unity Catalog) and declarative Lakeflow / DLT pipelines.',
        explanation:
          '**Unity Catalog (UC)** replaces legacy `hive_metastore` and DBFS mounts with a centralized **`catalog.schema.table`** namespace, row/column policies, UC Volumes, and automated column lineage. **Delta Live Tables (DLT)** lets engineers declare Streaming Tables, Materialized Views, `APPLY CHANGES INTO` CDC/SCD2, and quality Expectations without manual orchestration glue.',
        keyTerms: [
          {
            term: 'Unity Catalog 3-Level Namespace',
            definition: '`catalog.schema.table` (plus `Volumes`, `Functions`, `Models`) governed centrally across all workspaces.',
          },
          {
            term: 'Managed vs External Tables in UC',
            definition: '**Managed** tables let UC manage storage lifecycle (`DROP` purges files after ~7–30d; `UNDROP` recovers within 7d); **External** tables leave S3/GCS files untouched on `DROP`.',
          },
          {
            term: 'DLT Expectations & Quarantine',
            definition: '`WARN`, `DROP ROW`, or `FAIL` constraints declared inline on DLT datasets—paired with an inverted-filter Quarantine table so dropped rows remain auditable.',
          },
          {
            term: 'DLT `APPLY CHANGES INTO`',
            definition: 'Declarative CDC merge supporting `SEQUENCE BY` out-of-order resolution, tombstones, and SCD Type 1 / Type 2.',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Contrasts legacy cluster-scoped credentials against UC Row/Column Policies + DLT Quarantine.',
        title: 'Securing PII Tables & Quarantine Pipelines in Unity Catalog + DLT',
        input: 'Legacy `dbfs:/mnt/pii` gives every cluster user full S3 read access; bad records silently fail downstream `MERGE`.',
        transformation:
          'Move files to UC External Locations / Volumes, attach Row Filters + Column Masks (`IS_ACCOUNT_GROUP_MEMBER`) on `catalog.silver.users`, use `APPLY CHANGES INTO ... SEQUENCE BY updated_at`, and split `@dlt.expect_or_drop` invalid rows into `silver_users_quarantine`.',
        output: 'Zero leaked S3 keys, centralized audit lineage, and 100% recoverable bad records.',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Gives key operational checklists for Unity Catalog, DLT, and `VACUUM`.',
        steps: [
          {
            stepTitle: 'Step 1: Use UC Volumes (`/Volumes/cat/sch/vol/`) Instead of `dbfs:/mnt/`',
            detail: 'Governs PDFs, images, and ML checkpoints with RBAC and audit logging.',
          },
          {
            stepTitle: 'Step 2: Pick DLT Streaming Tables for Append-Only, Materialized Views for Mutable Upstream Updates',
            detail: 'Mutable `APPLY CHANGES` / `MERGE` Silver tables break downstream Streaming Tables; feed Materialized Views instead.',
          },
          {
            stepTitle: 'Step 3: Isolate Bronze Pipelines From Silver/Gold `Full Refresh` Blast Radius',
            detail: 'Enable `pipelines.reset.allowed = false` on Bronze so UI "Full Refresh All" never wipes finite-retention Kafka history.',
          },
          {
            stepTitle: 'Step 4: Never Run `VACUUM RETAIN 0 HOURS` on Live Production Tables',
            detail: 'Active queries reading `v-1` crash with `FileNotFoundException`; keep `>= 168 HOURS` (7 days) unless isolated for compliance.',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Prepares you for UC security restrictions, DLT table choices, and disaster recovery.',
        clarifyingChecks: [
          'Does the job need Shared Access Mode (no `.rdd`) or Dedicated Single-User?',
          'Is the upstream DLT source append-only or mutable (`UPDATE`/`DELETE`)?',
          'Should `DROP TABLE` preserve underlying S3/GCS files (`EXTERNAL`) or let UC Predictive Optimization manage everything (`MANAGED`)?',
        ],
        baselineToOptimal:
          'Baseline uses `hive_metastore`, DBFS mounts, manual `VACUUM 0 HOURS`, and silent `expect_or_drop`. Optimal uses UC Managed Tables + Row/Column Masks + Predictive Optimization, DLT `APPLY CHANGES` + Quarantine tables, and `system.access.column_lineage`.',
        commonTraps: [
          'Running `df.rdd` on UC Shared Access Mode clusters (`AnalysisException`).',
          'Thinking `DROP TABLE` on a UC **Managed** table leaves Parquet files untouched in S3 like old Hive external tables.',
          'Clicking "Full Refresh All" on a combined Bronze+Silver DLT pipeline with 7-day Kafka retention.',
        ],
      },
    },
    items: [
      {
        difficulty: 'Medium',
        conceptTag: 'UC Managed vs External Table `DROP TABLE` Behavior',
        scenarioPrompt:
          'An engineer runs `DROP TABLE prod.finance.legacy_gl` assuming Parquet files stay safely in S3. Two weeks later the S3 data is gone! Why?',
        options: [
          'All Spark tables delete S3 files immediately on `DROP`.',
          'Unity Catalog **Managed Tables** own underlying storage lifecycle and auto-purge files after the short grace period (`UNDROP TABLE` works for 7 days!), whereas **External Tables** leave cloud storage intact on `DROP`.',
          'External tables delete files; Managed tables keep them.',
          'S3 auto-deletes Parquet every 14 days.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'UC Managed Tables let Databricks automate `OPTIMIZE`/`VACUUM` and cleanup on `DROP` (with a 7-day `UNDROP TABLE` safety window). External Tables keep S3/GCS files untouched when dropped.',
          whyOptionsFail: [
            'Only UC Managed (and old Hive managed) tables clean up storage.',
            'Verified: Managed = UC-owned lifecycle (`UNDROP` within 7d); External = storage untouched on `DROP`.',
            'Reversed.',
            'False.',
          ],
          interviewerFollowUp:
            'Which SQL command recovers a mistakenly dropped Managed Table within 7 days in UC?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'UC Shared Access Mode Blocking `.rdd` API',
        scenarioPrompt:
          'Moving a legacy notebook to a multi-tenant **Unity Catalog Shared Access Mode** cluster fails on `df.rdd.mapPartitions(...)` with `RDD API is not supported on shared compute`. Why does UC enforce this?',
        options: [
          'Spark 3 removed `.rdd`.',
          '`.rdd` only fails on CSV files.',
          'Shared clusters isolate users via **Spark Connect / SQL sandboxing** so Row Filters, Column Masks, and cloud tokens can’t be bypassed—arbitrary `.rdd` closures inside a shared JVM would break tenant isolation.',
          'Shared mode runs on SQLite.',
        ],
        correctIndex: 2,
        debrief: {
          whyCorrectWorks:
            'Arbitrary JVM/Python `.rdd` bytecode can access raw memory/tokens and bypass Row/Column security filters. Shared Mode enforces DataFrame/SQL APIs (or use `mapInPandas` / Dedicated access mode).',
          whyOptionsFail: [
            '`.rdd` works on Dedicated/Single-User clusters.',
            'Format-independent.',
            'Verified: blocking `.rdd` protects multi-tenant credential & row/column governance on Shared clusters.',
            'Runs Spark/Photon.',
          ],
          interviewerFollowUp:
            'What DataFrame-native API (`mapInPandas` / `applyInPandas`) lets you keep batch Python processing on Shared Access Mode clusters?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'DLT `APPLY CHANGES INTO` Out-of-Order CDC Handling',
        scenarioPrompt:
          'Debezium replays an older `UPDATE (lsn=101)` AFTER a newer `UPDATE (lsn=105)` into `bronze_cdc`. How does DLT **`APPLY CHANGES INTO`** keep `silver_customers` accurate?',
        codeSnippet: `APPLY CHANGES INTO LIVE.silver_customers\nFROM STREAM(LIVE.bronze_cdc)\nKEYS (customer_id)\nAPPLY AS DELETE WHEN op = "d"\nSEQUENCE BY source_lsn\nSTORED AS SCD TYPE 2;`,
        codeLanguage: 'sql',
        options: [
          '`SEQUENCE BY source_lsn` defines per-key ordering—DLT ignores stale `101 < 105` in SCD1 and splices historical `__START_AT`/`__END_AT` timelines accurately in SCD2.',
          'DLT drops out-of-order events randomly.',
          '`SEQUENCE BY` sorts the whole Bronze table globally.',
          'Requires disabling `_delta_log`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`APPLY CHANGES INTO` (AUTO CDC) handles late/out-of-order events, deletes (`APPLY AS DELETE WHEN`), and SCD Type 1/2 timelines declaratively via `SEQUENCE BY`.',
          whyOptionsFail: [
            'Verified: `SEQUENCE BY` deterministically orders CDC mutations and backfills SCD2 intervals.',
            'Deterministic per-key ordering.',
            'Doesn’t rewrite Bronze.',
            'Backed by Delta.',
          ],
          interviewerFollowUp:
            'How does `IGNORE NULL UPDATES` behave in `APPLY CHANGES INTO` for sparse partial-column CDC patches?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'DLT Streaming Table vs Materialized View Downstream of Mutable Silver',
        scenarioPrompt:
          '`silver_orders` uses `APPLY CHANGES INTO` (`UPDATE`/`DELETE`). A downstream DLT **Streaming Table** reading `STREAM(LIVE.silver_orders)` crashes with `cannot read non-append updates`. What fixes it cleanly?',
        options: [
          'Set `skipChangeCommits = true` blindly.',
          'Switch the downstream table to a **DLT Materialized View** (`CREATE OR REFRESH MATERIALIZED VIEW ... FROM LIVE.silver_orders`), which computes incremental/state-aware refreshes over mutable Silver sources.',
          'Remove `GROUP BY`.',
          'Convert `silver_orders` to CSV.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Streaming Tables expect append-only upstream commits. Downstream aggregations over mutable `MERGE`/`APPLY CHANGES` Silver tables MUST be Materialized Views.',
          whyOptionsFail: [
            '`skipChangeCommits` silently drops updated/deleted orders from Gold totals!',
            'Verified: use Materialized Views downstream of mutable Silver tables.',
            'Mutable updates broke `readStream`, not `GROUP BY`.',
            'Invalid.',
          ],
          interviewerFollowUp:
            'How does Databricks’ Enzyme optimizer refresh DLT Materialized Views incrementally when upstream Silver uses Deletion Vectors / CDF?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'DLT Expectations + Auditable Quarantine Table',
        scenarioPrompt:
          'Adding `@dlt.expect_or_drop("valid_email", "email LIKE \'%@%\'")` on `silver_users` drops 30% of signups silently when a mobile app bug omits `@`! How do you keep `silver_users` clean WITHOUT losing bad rows?',
        options: [
          'Always use `@dlt.expect_or_fail`.',
          'Disable all expectations.',
          'Pair `expect_or_drop` on `silver_users` with a sibling **`silver_users_quarantine`** DLT table reading `bronze_users` using the **inverted filter (`NOT (...) OR email IS NULL`)** + drop-rate alerts.',
          'Recover rows from Spark stdout logs.',
        ],
        correctIndex: 2,
        debrief: {
          whyCorrectWorks:
            'Splitting valid rows to Silver and invalid rows to Quarantine prevents silent data loss while keeping Silver trustworthy and quarantine replayable.',
          whyOptionsFail: [
            '`expect_or_fail` halts 70% of healthy orders for one bad batch.',
            'Allows corrupt nulls into Silver.',
            'Verified: inverted-predicate Quarantine sibling preserves 100% auditability.',
            'Stdout doesn’t persist full rows.',
          ],
          interviewerFollowUp:
            'How do you query the **DLT Event Log** to alert when quarantine drop rate jumps above 2%?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: '`VACUUM RETAIN 0 HOURS` Live Reader Crash',
        scenarioPrompt:
          'An engineer disables `retentionDurationCheck` and runs `VACUUM prod_events RETAIN 0 HOURS` during daytime BI hours. Active dashboards fail immediately with `FileNotFoundException`. Why?',
        options: [
          'In-flight queries/streams reading snapshot `v-1` from 30 seconds ago suddenly had their active Parquet files deleted physically out from under them mid-scan!',
          '`VACUUM 0` deletes `_delta_log`.',
          'S3 blocks `VACUUM 0`.',
          '`VACUUM` deletes the latest snapshot too.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'The 7-day (`168h`) safety floor protects active readers, concurrent `OPTIMIZE`, and streaming checkpoints relying on slightly older snapshots. Never run `RETAIN 0 HOURS` on active tables.',
          whyOptionsFail: [
            'Verified: keep `VACUUM` retention safely above max query/stream duration (`>= 168h` default).',
            'Commit logs remain.',
            'S3 executes the deletes—that’s why readers crash!',
            'Latest committed files aren’t deleted; `v-1` files read by active queries are.',
          ],
          interviewerFollowUp:
            'How do you honor a **24-hour GDPR physical purge SLA** safely without crashing daytime readers?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'UC Fine-Grained Row Filters & Column Masks',
        scenarioPrompt:
          'US analysts querying `prod.sales.orders` must NOT see `EU` rows or unmasked `email`s, yet maintaining 3 physical regional copies causes drift. What UC feature enforces this on ONE table?',
        options: [
          'Duplicate into 3 tables.',
          'Attach **SQL Row Filter (`SET ROW FILTER`)** and **Column Mask (`SET MASK`)** functions directly onto `prod.sales.orders` checking `IS_ACCOUNT_GROUP_MEMBER(...)`, enforced across SQL, PySpark, and BI tools.',
          'Set default BI filters in Tableau only.',
          'Disable Parquet stats.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'UC Row Filters and Column Masks inject predicates/masking cleanly at query compile time across all engines—zero copy drift.',
          whyOptionsFail: [
            '3x storage and sync drift.',
            'Verified: UC Row Filters + Column Masks enforce single-copy fine-grained access.',
            'Easily bypassed via notebooks/SQL.',
            'Irrelevant.',
          ],
          interviewerFollowUp:
            'Why use `IS_ACCOUNT_GROUP_MEMBER()` inside policy UDFs instead of listing user emails?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Unity Catalog Volumes Replacing Legacy `dbfs:/mnt/`',
        scenarioPrompt:
          'Teams store 2M raw satellite GeoTIFFs and `.safetensors` weights on GCS, previously mounted via `dbfs:/mnt/` with zero audit logging. What UC object provides governed `/Volumes/...` access to non-tabular files?',
        options: [
          'Store 200 MB GeoTIFFs in a Delta `STRING` column.',
          'Disable Unity Catalog.',
          '**Unity Catalog Volumes (`CREATE VOLUME ...`)**—giving POSIX `/Volumes/cat/sch/vol/` paths with full UC RBAC (`READ/WRITE VOLUME`), audit logs, and lineage.',
          'Keep `dbfs:/mnt/` forever.',
        ],
        correctIndex: 2,
        debrief: {
          whyCorrectWorks:
            'UC Volumes bring table-grade governance and auditability to raw imagery, PDFs, audio, and model artifacts via standard `/Volumes/...` paths.',
          whyOptionsFail: [
            'Destroys Parquet row-group memory/I/O.',
            'Sacrifices governance.',
            'Verified: UC Volumes replace legacy DBFS mounts cleanly.',
            'Legacy insecure anti-pattern.',
          ],
          interviewerFollowUp:
            'When do you pick an **External Volume** over a **Managed Volume**?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'DLT `DEVELOPMENT` vs `PRODUCTION` Mode Iteration Trap',
        scenarioPrompt:
          'Iterating on a SQL bug in a DLT pipeline set to **`PRODUCTION` mode** takes 6 minutes per typo because VMs spin down after every run. Which setting fixes rapid dev iteration?',
        options: [
          'Switch the pipeline to **`DEVELOPMENT` mode** while building (keeps compute warm between restarts and disables noisy auto-retries), then use `PRODUCTION` (or Serverless) in prod.',
          'Remove checkpoints.',
          'Disable Unity Catalog.',
          'Run in `PRODUCTION` with `max_retries=100`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`DEVELOPMENT` mode keeps cluster VMs warm across runs so iterative edits restart in seconds instead of waiting 5+ minutes for cloud VM boot.',
          whyOptionsFail: [
            'Verified: use `DEVELOPMENT` for interactive iteration and `PRODUCTION` for cost-saving auto-termination + retries.',
            'Unrelated.',
            'Supported in both.',
            'Makes debugging slower.',
          ],
          interviewerFollowUp:
            'How does **Serverless DLT** remove the cold-start wait in `PRODUCTION` too?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'UC Automated Column-Level Lineage (`system.access.column_lineage`)',
        scenarioPrompt:
          'Compliance asks which Gold columns across 50 notebooks derive from `raw_users.ssn`. How do you trace this in Unity Catalog without parsing SQL regexes yourself?',
        options: [
          'Query **`system.access.column_lineage`** (or view the UC Lineage graph)—UC automatically records runtime table and column lineage across SQL, PySpark, and DLT.',
          'Grep every repo manually.',
          'Run `DESCRIBE HISTORY` on Bronze.',
          'Only CSV tables track lineage.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Unity Catalog captures cross-language runtime lineage automatically at column granularity in `system.access.column_lineage`.',
          whyOptionsFail: [
            'Verified: UC `column_lineage` automates GDPR/impact analysis.',
            'Misses dynamic SQL & aliases.',
            'Shows single-table commit log only.',
            'Works across Delta/SQL/Python.',
          ],
          interviewerFollowUp:
            'Where can lineage still break if a user exports a local pandas CSV outside UC?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'FinOps Attribution via `system.billing.usage`',
        scenarioPrompt:
          'Databricks DBU spend jumped 40% this month. Which Unity Catalog system table lets you query exact DBU spend by `job_id`, `sku_name`, and `custom_tags` in SQL?',
        options: [
          'Check Python `sys.getsizeof()`.',
          'Query **`system.billing.usage`** joined with `system.lakeflow.jobs` / `system.compute.clusters`.',
          'Run `SELECT COUNT(*) FROM _delta_log`.',
          'System tables exclude billing.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            '`system.billing.usage` exposes daily granular DBU consumption and cluster/job custom tags directly in SQL for FinOps chargeback & anomaly alerting.',
          whyOptionsFail: [
            'Local object memory.',
            'Verified: `system.billing.usage` drives UC FinOps dashboards.',
            'Row counts don’t measure DBUs.',
            'Available to account admins.',
          ],
          interviewerFollowUp:
            'How do **Cluster Policies** enforce mandatory `cost_center` tags at launch?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'DLT Full Refresh All Wiping Finite-Retention Bronze Kafka Data',
        scenarioPrompt:
          'You fix a Silver bug in a combined Bronze+Silver DLT pipeline where Bronze ingests from a 14-day Kafka topic (holding 3 years of Delta history). Clicking **"Full Refresh All"** instead of **"Full Refresh Selected (`silver`)"** wipes 3 years of Bronze! Why?',
        options: [
          'Full Refresh All never touches Bronze.',
          'Kafka replays 3 years automatically.',
          '**Full Refresh All resets checkpoints and truncates EVERY table in the pipeline including Bronze**, leaving only the last 14 days still in Kafka! Isolate Bronze ingestion into its own pipeline and set `pipelines.reset.allowed = false` on Bronze.',
          'Full Refresh only updates 10 rows.',
        ],
        correctIndex: 2,
        debrief: {
          whyCorrectWorks:
            'Full Refresh All wipes every dataset in that DLT pipeline! Guard raw finite-retention ingestion tables by separating Bronze into its own pipeline and setting `pipelines.reset.allowed = false`.',
          whyOptionsFail: [
            'It resets ALL pipeline tables.',
            'Expired Kafka segments are gone forever.',
            'Verified: isolate Bronze + `pipelines.reset.allowed = false` against accidental Full Refresh.',
            'Truncates and recomputes fully.',
          ],
          interviewerFollowUp:
            'How does `dlt.append_flow` let you run a controlled backfill without resetting existing live streams?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'UC Non-Overlapping External Locations Security Rule',
        scenarioPrompt:
          'Creating two External Locations `gs://lake/` and `gs://lake/finance/` fails in Unity Catalog. Why does UC forbid overlapping External Locations?',
        options: [
          'GCS forbids `/` subfolders.',
          'Anyone granted `READ FILES` on parent `gs://lake/` would bypass permissions on `gs://lake/finance/`—UC mandates **non-overlapping External Locations** to prevent path-traversal privilege escalation.',
          'UC limits accounts to 1 External Location.',
          'Requires Hive Metastore first.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Non-overlapping External Locations ensure raw cloud file grants (`READ FILES`) on a parent root cannot bypass isolated subfolder credentials.',
          whyOptionsFail: [
            'Subfolders are completely valid inside buckets.',
            'Verified: non-overlapping External Locations protect bucket prefix isolation.',
            'Hundreds are allowed.',
            'Independent of HMS.',
          ],
          interviewerFollowUp:
            'How do **Catalog-level Managed Storage Roots** isolate Finance vs Marketing buckets cleanly?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'DLT `@dlt.view` vs Materialized View for Intermediate Steps',
        scenarioPrompt:
          'Steps 2 and 3 of a 5-step DLT pipeline are intermediate cleaning steps never queried by external analysts. Why use **`@dlt.view`** instead of materializing 2 extra Delta tables?',
        options: [
          '`@dlt.view` computes lazily inside the pipeline **without persisting extra intermediate Delta files or `_delta_log` storage**, reducing I/O and `VACUUM` overhead.',
          'Materialize every single step as a table.',
          'DLT Views cannot read Streaming Tables.',
          'DLT Views run in SQLite.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Ephemeral `@dlt.view`s avoid writing throwaway intermediate Delta tables while still letting DLT inline optimizations and enforce expectations.',
          whyOptionsFail: [
            'Verified: use `@dlt.view` for unshared intermediate transforms.',
            'Wastes storage and commit I/O.',
            'They cleanly read both `dlt.read_stream` and `dlt.read`.',
            'Runs in Spark/Photon.',
          ],
          interviewerFollowUp:
            'When SHOULD an intermediate step be materialized (e.g., expensive 5 TB join fanned out to 6 Gold tables)?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'DLT `@dlt.append_flow` Multi-Writer Backfill + Live Kafka',
        scenarioPrompt:
          'You must load a 3-year GCS historical archive AND live Kafka into **one `bronze_clicks` Streaming Table**, then retire the backfill flow later without touching Kafka offsets. Which DLT feature supports this?',
        options: [
          '`dlt.create_streaming_table("bronze_clicks")` fed by **multiple `@dlt.append_flow(target="bronze_clicks")` functions** (one `once=True` backfill flow, one continuous Kafka flow), each tracking independent checkpoints.',
          'Keep 2 separate tables and `UNION ALL` forever.',
          'Run Full Refresh All afterward.',
          'DLT limits every table to 1 writer.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`create_streaming_table` + multiple `@dlt.append_flow` writers decouples one-time historical backfills (`once=True`) and multi-region streams cleanly inside a single target Delta table.',
          whyOptionsFail: [
            'Verified: `@dlt.append_flow` cleanly combines backfill + live streams into one table.',
            'Duplicates downstream logic.',
            'Wipes Bronze!',
            '`append_flow` explicitly supports multiple independent flows.',
          ],
          interviewerFollowUp:
            'If historical GCS and live Kafka overlap by 48 hours at cutover, where do you dedupe?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'UC Predictive Optimization Automating `OPTIMIZE`/`VACUUM`',
        scenarioPrompt:
          'Instead of maintaining 14 brittle cron jobs running `OPTIMIZE`/`VACUUM` across 600 UC Managed Tables, what feature automates compaction, `VACUUM`, and stats serverless only when beneficial?',
        options: [
          'Set `AUTO_SUSPEND = 1`.',
          'Put `OPTIMIZE` inside every `SELECT`.',
          'Enable **UC Predictive Optimization** on Catalogs/Schemas/Managed Tables—automatically executing `OPTIMIZE`, `VACUUM`, and `ANALYZE` when fragmentation or deletion vectors warrant it.',
          'Convert tables to CSV.',
        ],
        correctIndex: 2,
        debrief: {
          whyCorrectWorks:
            'Predictive Optimization removes manual maintenance cron toil on UC Managed Tables and avoids wasting DBUs optimizing tables that haven’t changed.',
          whyOptionsFail: [
            'Unrelated.',
            'Invalid SQL.',
            'Verified: UC Predictive Optimization automates `OPTIMIZE`, `VACUUM`, and stats.',
            'Terrible for performance.',
          ],
          interviewerFollowUp:
            'Why does Predictive Optimization require UC Managed Tables instead of unmanaged External Tables?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Databricks Lakehouse Federation During Migrations',
        scenarioPrompt:
          'During a 6-month migration, analysts need to join a small 50k-row operational Postgres lookup table with Databricks Gold tables without building throwaway Kafka/CDC jobs. What UC feature queries Postgres live in SQL?',
        options: [
          'Manual daily CSV dumps.',
          '**Lakehouse Federation (`CREATE CONNECTION` + `CREATE FOREIGN CATALOG`)**—registering Postgres/BigQuery/Snowflake in UC’s 3-level namespace with predicate pushdown and UC RBAC.',
          'Mounting Postgres disk `/var/lib` onto DBFS.',
          'Auto Loader `cloudFiles`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Lakehouse Federation enables governed zero-copy federated joins on external OLTP/warehouses during migrations or for small reference tables.',
          whyOptionsFail: [
            'Stale manual dumps.',
            'Verified: Lakehouse Federation bridges external DBs cleanly under UC.',
            'Unsafe/impossible.',
            'Auto Loader reads object storage files.',
          ],
          interviewerFollowUp:
            'Why must you still CDC-ingest **high-volume 10 TB fact tables** rather than federating heavy analytical scans against OLTP Postgres?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Quick Small-File & Deletion Vector Audit (`DESCRIBE DETAIL`)',
        scenarioPrompt:
          'What single Delta SQL command instantly shows `numFiles`, `sizeInBytes`, `clusteringColumns`, and whether `enableDeletionVectors` is active?',
        options: [
          '`SELECT COUNT(*) FROM t;`',
          '`SHOW COLUMNS IN t;`',
          '`EXPLAIN SELECT 1;`',
          '`DESCRIBE DETAIL catalog.schema.table;`',
        ],
        correctIndex: 3,
        debrief: {
          whyCorrectWorks:
            '`DESCRIBE DETAIL` inspects `_delta_log` metadata instantly—divide `sizeInBytes / numFiles` to spot small-file problems in 1 second.',
          whyOptionsFail: [
            'Counts rows only.',
            'Lists columns only.',
            'Doesn’t inspect storage layout.',
            'Verified: `DESCRIBE DETAIL` surfaces `numFiles`, `sizeInBytes`, clustering, and table properties.',
          ],
          interviewerFollowUp:
            'If `numFiles = 480,000` and `sizeInBytes = 24 GB`, what is your average file size (~50 KB!) and immediate fix?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Delta Sharing Open Protocol (`D2O`) vs Databricks-to-Databricks (`D2I`)',
        scenarioPrompt:
          'An external partner using open Python Pandas, Spark, or BigQuery needs live read access to a 5 TB curated Delta dataset on GCP without buying Databricks or receiving FTP dumps. Which UC capability solves this?',
        options: [
          'Email `.parquet` files.',
          '**Delta Sharing** in Unity Catalog—issuing short-lived scoped pre-signed GCS/S3 URLs only for query-pruned Parquet files over an open REST protocol (`0` ETL copies).',
          'Grant external partners `ACCOUNTADMIN` access.',
          'Run an Airflow FTP dump.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Delta Sharing lets external consumers query live snapshots directly from cloud storage via open REST pre-signed URLs without vendor lock-in or copying terabytes.',
          whyOptionsFail: [
            'Impossible at 5 TB.',
            'Verified: UC Delta Sharing shares live lakehouse data openly across clouds/engines.',
            'Severe security breach.',
            'Fragile legacy dumps.',
          ],
          interviewerFollowUp:
            'How does sharing a table with **Deletion Vectors** via **Open Protocol (`D2O`)** differ from Databricks-to-Databricks (`D2I`)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'DLT `TRIGGERED` vs `CONTINUOUS` Cost Alignment',
        scenarioPrompt:
          'Switching a DLT pipeline backing a 6-hourly marketing dashboard from `CONTINUOUS` (24/7 cluster) to `TRIGGERED` on a 6-hour schedule cuts DBU spend ~90%. When IS `CONTINUOUS` mode actually needed?',
        options: [
          'Always—`TRIGGERED` loses offsets.',
          '`CONTINUOUS` is free.',
          'Only when strict **sub-minute / low-second streaming SLAs** (e.g., live fraud/alerting) justify paying 24/7 compute instead of micro-batching every 15–60 minutes with `TRIGGERED`.',
          '`TRIGGERED` drops Delta tables.',
        ],
        correctIndex: 2,
        debrief: {
          whyCorrectWorks:
            'Running 24/7 clusters when the business only checks data hourly/daily wastes ~90% idle compute; `TRIGGERED` persists exact checkpoints cleanly between runs.',
          whyOptionsFail: [
            '`TRIGGERED` checkpoints durably every run.',
            '24/7 compute bills continuously.',
            'Verified: align `CONTINUOUS` vs `TRIGGERED` strictly to true business freshness SLA.',
            'False.',
          ],
          interviewerFollowUp:
            'How does **Serverless DLT** change the breakeven point for 5-minute `TRIGGERED` runs?',
        },
      },
    ],
  }),
];
