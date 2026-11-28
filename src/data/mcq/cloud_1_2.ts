import { McqSet } from '../../types/platform';
import { buildMcqSet } from './helpers';

export const CLOUD_SETS_1_2: McqSet[] = [
  buildMcqSet({
    id: 'mcq-cloud-01',
    setNumber: 13,
    trackId: 'cloud',
    trackSetIndex: 1,
    title: 'BigQuery Storage Internals, Reservations & Storage Write API',
    focusSummary: 'Colossus/Capacitor architecture, active vs long-term storage, physical vs logical billing, Storage Write API vs legacy insertAll, and BI Engine.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Explains BigQuery’s disaggregated storage/compute internals and the exact ingestion & billing levers tested in Google Cloud DE loops.',
        explanation:
          'Google Cloud interviewers expect you to go far beyond `SELECT * FROM bq_table`. You must understand how Colossus stores Capacitor columnar blocks, how Jupiter network decouples compute slots from storage, why Storage Write API replaced legacy streaming inserts, and how Physical vs Logical storage billing saves 50%+ on compressible tables.',
        keyTerms: [
          {
            term: 'Colossus & Capacitor',
            definition: 'Colossus is Google’s distributed filesystem; Capacitor is BigQuery’s columnar storage format that embeds min/max statistics, dictionary/RLE compression, and column pruning metadata.',
          },
          {
            term: 'Storage Write API',
            definition: 'BigQuery’s modern gRPC/Protobuf streaming ingestion API offering exactly-once delivery semantics via committed streams, lower cost, and higher throughput than legacy `tabledata.insertAll`.',
          },
          {
            term: 'Physical vs Logical Storage Billing',
            definition: 'Logical billing charges on uncompressed logical bytes; Physical billing charges on actual compressed bytes stored on Colossus (often 3–8x smaller, though Time Travel + Fail-Safe bytes count too!).',
          },
          {
            term: 'BI Engine',
            definition: 'An in-memory vectorized analysis cache sitting in front of BigQuery tables that delivers sub-second dashboard queries without changing SQL.',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Demonstrates how choosing between Logical vs Physical storage billing and Storage Write API impacts a real 200 TB warehouse.',
        title: 'Cutting Storage & Streaming Ingestion Spend 65% on a 200 TB Telemetry Dataset',
        input: '200 TB logical telemetry (5:1 compression -> 40 TB physical, low daily churn -> 5 TB time-travel) + 1M events/sec via legacy `insertAll`.',
        transformation:
          '1) Switch dataset storage billing to `PHYSICAL` (45 TB physical vs 200 TB logical -> ~55% savings even at 2x physical $/GB rate). 2) Migrate ingestion from legacy `insertAll` ($0.05/GB) to Storage Write API default/committed streams ($0.025/GB + 2 GB/month free + exactly-once).',
        output: 'Storage bill drops >50%, streaming ingestion bill drops >50%, and duplicates vanish.',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Gives concrete GCP engineering guidelines for BigQuery ingestion, storage optimization, and slot management.',
        steps: [
          {
            stepTitle: 'Step 1: Prefer Batch Load Jobs (Free!) When Latency >= 5–15 Minutes',
            detail: 'BigQuery batch loads from GCS (`Parquet`/`Avro`) using shared slots cost **$0.00** ingestion fee, whereas streaming (`Storage Write API`) charges per GB ingested.',
          },
          {
            stepTitle: 'Step 2: Use Storage Write API Committed Streams for Exactly-Once Real-Time',
            detail: 'Use `Committed` streams with deterministic `offset` sequence numbers when Dataflow/Kafka needs strict exactly-once ingestion; use `Default` stream when slight at-least-once + downstream dedup suffices.',
          },
          {
            stepTitle: 'Step 3: Audit Compression Ratio & Time-Travel Churn Before Switching to Physical Billing',
            detail: 'Check `INFORMATION_SCHEMA.TABLE_STORAGE`: Physical billing wins hugely on append-only logs (`compression > 3x`), but LOSES on tables overwritten hourly with `CREATE OR REPLACE` (which keeps 7 days of full physical snapshots in Time Travel + 7 days Fail-Safe!).',
          },
          {
            stepTitle: 'Step 4: Use BigQuery Storage Read API (gRPC) Instead of Paginated `tabledata.list` for Bulk Exports',
            detail: 'Reading 10M rows into Spark/Python via REST pagination crawls; Storage Read API streams parallel Arrow/Avro streams straight from Colossus.',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Helps you navigate BigQuery architecture trade-offs cleanly during Google Cloud consulting scenarios.',
        clarifyingChecks: [
          'What is the true end-to-end latency SLA (seconds -> Storage Write API; 15 min -> free GCS batch load)?',
          'How frequently are partitions mutated/overwritten (critical for Physical storage Time Travel + Fail-Safe cost)?',
          'Are Spark/PyTorch/Python consumers reading millions of rows out of BigQuery (requires Storage Read API)?',
        ],
        baselineToOptimal:
          'Baseline uses legacy `insertAll` streaming, `tabledata.list` REST exports, and un-audited Logical storage billing. Optimal matches batch vs Storage Write API to SLA, exports via parallel Arrow Storage Read API, and validates `INFORMATION_SCHEMA.TABLE_STORAGE` before toggling Physical billing.',
        commonTraps: [
          'Switching a heavily-churned staging dataset (hourly `WRITE_TRUNCATE` of 10 TB) to **Physical** billing—causing 14 days of Time Travel + Fail-Safe snapshots to cost 10x MORE than Logical billing!',
          'Using legacy `insertAll` and expecting immediate `DELETE`/`UPDATE` on rows sitting in the streaming buffer (legacy streaming buffer blocks DML briefly unless Storage Write API or grace window passes? Actually BigQuery supports DML on recent Storage Write API streams seamlessly now, whereas legacy `insertAll` buffer had historic restrictions / duplicate risks).',
          'Reading 5 TB from BigQuery into Spark without `spark-bigquery-connector` Storage Read API (causing single-threaded REST export bottleneck).',
        ],
      },
    },
    items: [
      {
        difficulty: 'Hard',
        conceptTag: 'Physical vs Logical Storage Churn Trap',
        scenarioPrompt:
          'A team switched their entire BigQuery project to **Physical Storage Billing** because logs compressed 6:1. Their storage bill for `staging_daily_rebuild` (10 TB logical, completely overwritten with `CREATE OR REPLACE TABLE` 12 times/day!) **tripled** instead of dropping! Why?',
        options: [
          'Physical billing disables Capacitor compression.',
          'Physical billing bills for **Time Travel (7 days) + Fail-Safe (7 days)** physical blocks! Rebuilding a 10 TB table 12 times/day retains `14 × 12 = 168` overwritten physical snapshots in Time Travel/Fail-Safe, whereas Logical billing excludes Time Travel/Fail-Safe bytes.',
          'Physical billing charges per column read.',
          'CREATE OR REPLACE forces On-Demand query charges onto storage.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Logical billing charges ONLY active logical bytes (Time Travel & Fail-Safe are free). Physical billing charges for compressed active bytes PLUS every retained Time Travel + Fail-Safe block! High-churn `TRUNCATE`/`CREATE OR REPLACE` staging tables explode under Physical billing unless switched to `TEMP` tables / short 2-day Time Travel / kept in a Logical-billed dataset.',
          whyOptionsFail: [
            'Physical billing specifically leverages Capacitor compression.',
            'Verified: high-churn full overwrites accumulate massive 14-day physical Time Travel + Fail-Safe snapshots.',
            'Storage billing is separate from query scan billing.',
            'Query billing is separate.',
          ],
          interviewerFollowUp:
            'How do you split datasets cleanly so high-compression append-only Bronze/Silver tables save 60% on Physical billing while high-churn staging tables stay cheap?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Storage Write API vs Legacy insertAll',
        scenarioPrompt:
          'Your Dataflow job streams 200k payment events/sec into BigQuery using the legacy `tabledata.insertAll` API. Costs are high and occasional Dataflow retries create duplicate rows because `insertId` best-effort dedup only caches 1 minute. What replaces `insertAll`?',
        options: [
          'Write CSV files to local disk and SCP them.',
          'Disable retries in Dataflow.',
          '**BigQuery Storage Write API** (gRPC/Protobuf) using `Committed` streams with client-managed offsets—cutting ingestion cost by 50%, scaling far higher, and providing strict **exactly-once** delivery.',
          'Switch to `CREATE TABLE AS SELECT` every second.',
        ],
        correctIndex: 2,
        debrief: {
          whyCorrectWorks:
            'Legacy `insertAll` is HTTP/JSON, charges $0.05/GB, and only offers best-effort 1-minute `insertId` deduplication. Storage Write API streams compact Protobuf over gRPC at half the cost ($0.025/GB) and supports offset-checked exactly-once commits.',
          whyOptionsFail: [
            'Manual SCP breaks streaming SLAs.',
            'Disabling retries causes permanent data loss on transient 503s.',
            'Verified: Storage Write API delivers exactly-once semantics, higher throughput, and 50% lower streaming cost.',
            'CTAS cannot execute per-second.',
          ],
          interviewerFollowUp:
            'Wait: when does Storage Write API’s **Default stream** still make sense over a **Committed stream**, and what semantic guarantee does the Default stream give up?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Free Batch Load vs Paid Streaming',
        scenarioPrompt:
          'A client insists on using BigQuery Storage Write API for a pipeline whose SLA is **every 30 minutes** across 20 TB/day of Parquet landing in GCS—costing ~$15,000/month in ingestion fees! How can you drop ingestion fees to **$0.00/month** while meeting the 30-min SLA?',
        options: [
          'Use BigQuery **Batch Load Jobs** (`bq load` / Load API from GCS Parquet/Avro) on a 15–30 min trigger—BigQuery batch loads on shared slots have **$0 ingestion charge**!',
          'Switch from Parquet to CSV inside Storage Write API.',
          'Lower BigQuery Time Travel to 0 days.',
          'Use `EXTERNAL_QUERY` against Cloud SQL.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Streaming APIs bill per GB ingested, whereas BigQuery batch load jobs from GCS (Parquet, Avro, ORC, JSON, CSV) using the shared load slot pool are completely **free** (aside from negligible GCS storage/Class A ops).',
          whyOptionsFail: [
            'Verified: GCS-to-BigQuery Batch Load Jobs cost $0.00 and easily hit 15–30 min SLAs.',
            'CSV inflates bytes sent through Storage Write API, raising cost!',
            'Doesn’t reduce streaming ingestion cost.',
            'Unrelated federated query mechanism.',
          ],
          interviewerFollowUp:
            'If a client loads via GCS `LOAD DATA` with `Shared Slots`, when might a large Enterprise team need dedicated Reservation `PIPELINE` slots for batch loads?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Storage Read API vs REST tabledata.list',
        scenarioPrompt:
          'Your PySpark / Python ML training job extracts 4 TB from BigQuery into Vertex AI. Using standard REST `query().result()` pagination takes 7 hours and single-threads through 1 node! What BigQuery API drops extraction time to minutes?',
        options: [
          'Increase `page_size` to `10,000,000` in REST.',
          '**BigQuery Storage Read API** (used by `spark-bigquery-connector` / `bqstorage_client`)—opens multiple parallel gRPC streams reading Apache Arrow / Avro directly from Colossus storage with column projection & row filters pushed down!',
          'Export to 1 single `.csv` file on GCS.',
          'Run `SELECT *` inside Looker Studio.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Standard `tabledata.list` serializes JSON over paginated REST endpoints. Storage Read API bypasses SQL query serialization when reading a table directly, streaming parallel compressed Arrow/Avro shards across dozens of workers directly from Colossus.',
          whyOptionsFail: [
            'REST endpoints cap single-page size and remain single-stream JSON.',
            'Verified: Storage Read API streams parallel binary Arrow/Avro shards straight from Colossus.',
            'BigQuery caps single non-sharded export files at 1 GB; requires wildcard URI.',
            'BI UI tool cannot export 4 TB for ML training.',
          ],
          interviewerFollowUp:
            'Why is the BigQuery Storage Read API *even faster* when you also pass `selected_fields` and `row_restriction` (`"event_date >= \'2026-03-01\'"`)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Long-Term Storage 90-Day Discount Reset Trap',
        scenarioPrompt:
          'An append-only 100 TB archive table drops to **50% cheaper Long-Term Storage** after 90 days untouched. An engineer runs a harmless nightly `MERGE` or `UPDATE` that scans/touches old partitions—suddenly the whole 100 TB bill jumps back to **2x Active Storage**! Why?',
        options: [
          'Any **write/DML mutation** (`MERGE`, `UPDATE`, `DELETE`, streaming insert into that partition, `COPY` overwrite) on a partition resets its 90-day inactivity clock back to day 0 (Active Storage pricing)! Note: read-only `SELECT` queries do **not** reset the clock.',
          'Running `SELECT` queries resets the 90-day timer.',
          'Long-Term Storage only lasts 90 days before deleting rows.',
          'BigQuery doubles pricing after 1 year.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Because Long-Term Storage discount applies **per partition** independently, mutating only recent partitions keeps older (>90d) partitions at 50% off—whereas un-pruned DML or clustering/schema rewrites touching old partitions reset their 90-day timer!',
          whyOptionsFail: [
            'Verified: partition-level DML writes reset that partition’s 90-day Long-Term Storage timer; `SELECT` reads do not.',
            'Read-only `SELECT` queries never reset the 90-day clock.',
            'Long-Term Storage is purely a billing discount and never deletes data.',
            'Pricing drops 50% after 90 days and stays discounted permanently while unmutated.',
          ],
          interviewerFollowUp:
            'Because the 90-day clock is tracked **per partition** rather than whole-table, how does `PARTITION BY DATE` protect your 5-year archive’s 50% discount during daily appends?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'BigQuery Slots & Reservation Idle Borrowing',
        scenarioPrompt:
          'You buy 500 baseline slots in a `PROD_ETL` Reservation and 500 baseline slots in `BI_DASHBOARDS`. At 3 AM, `BI_DASHBOARDS` is completely idle while `PROD_ETL` needs 900 slots to hit a 6 AM SLA! Without paying for autoscaling, why can `PROD_ETL` often hit 1,000 slots at 3 AM?',
        options: [
          'BigQuery **idle slot sharing**: within the same admin project & region, idle baseline slots from `BI_DASHBOARDS` are automatically borrowed by `PROD_ETL`—and instantly preempted back if BI wakes up!',
          'Reservations automatically double overnight for free.',
          'PROD_ETL steals slots from other GCP customers.',
          'Slots are only enforced during US business hours.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Reservations in the same administration project dynamically pool and share **idle baseline slots** across assignments at zero extra cost (`ignore_idle_slots=false`), reclaiming them seamlessly when the owning reservation receives queries.',
          whyOptionsFail: [
            'Verified: idle baseline slots are shared across reservations in the same admin project with instant preemption.',
            'Baseline capacity is fixed; idle sharing reuses *already paid* baseline slots.',
            'Slot isolation is strict per customer.',
            'Enforced 24/7.',
          ],
          interviewerFollowUp:
            'Notice that *autoscaled* slots (beyond baseline) generally aren’t shared across reservations—and why should `PROD_ETL` and `AD_HOC_EXPLORE` NEVER share the exact same reservation without isolation?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'BigQuery BI Engine Sub-Second Cache',
        scenarioPrompt:
          'A Looker/Tableau executive dashboard fires 40 concurrent aggregation queries per second against a 10 TB partitioned/clustered BigQuery table. Even with Materialized Views, p95 latency is 2.5 seconds instead of `<300ms` (and Editions slot spikes happen). What GCP layer gives sub-second vectorized RAM acceleration?',
        options: [
          'Create a **BigQuery BI Engine Reservation** (in-memory vectorized cache over hot columns/partitions in the same region)—transparently accelerating BI queries in `<300ms` without changing SQL or Tableau connections.',
          'Export the 10 TB table to Firestore.',
          'Add 500 Dataflow workers in front of Looker.',
          'Switch from Standard SQL to Legacy SQL.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'BI Engine provides a managed, vectorized, compressed in-memory cache layer natively inside BigQuery’s execution engine (supporting Looker, Tableau, Power BI, and custom SQL), delivering sub-second analytical latency.',
          whyOptionsFail: [
            'Verified: BI Engine caches hot columns/tables in memory inside BigQuery for sub-second BI acceleration.',
            'Firestore is an operational NoSQL document store, unsuitable for TB-scale SQL OLAP.',
            'Dataflow is a batch/streaming pipeline engine, not a low-latency BI cache.',
            'Legacy SQL is deprecated and slower.',
          ],
          interviewerFollowUp:
            'If a BI query includes an unsupported complex Python/JS UDF or scans > your BI Engine RAM allocation, does the query fail or gracefully fall back to standard BigQuery slots?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'External Tables (BigLake) vs Native BigQuery Tables',
        scenarioPrompt:
          'A consulting client keeps 80 TB of Parquet in GCS for Spark/Dataproc ML AND wants BigQuery SQL governance (row-level & column-level masking) without copying 80 TB into native BigQuery storage. Which architecture solves this?',
        options: [
          'Create **BigLake External Tables** over GCS Parquet (`CONNECTION` + BigLake Metastore)—giving BigQuery native fine-grained column masking, row-access policies, and metadata caching over open GCS Parquet/Iceberg files!',
          'Standard legacy External Table (`CREATE EXTERNAL TABLE`), because legacy external tables support Row-Level Access Policies and metadata caching.',
          'Copy all 80 TB nightly to BigQuery and delete GCS.',
          'Mount GCS via `gcsfuse` into Cloud SQL.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Legacy BigQuery external tables lack fine-grained column/row security and suffer slow GCS file-listing overhead. **BigLake** wraps GCS Parquet/Iceberg tables with unified governance (row/column security shared across BigQuery + Spark) plus BigLake metadata caching for fast pruning.',
          whyOptionsFail: [
            'Verified: BigLake tables unify GCS open Parquet/Iceberg storage with BigQuery/Spark fine-grained governance and metadata caching.',
            'Legacy external tables do NOT support Row Access Policies, column masking, or metadata caching.',
            'Breaks Spark/ML open-format workflow and duplicates 80 TB.',
            'Cloud SQL is OLTP Postgres/MySQL, completely wrong for 80 TB Parquet analytics.',
          ],
          interviewerFollowUp:
            'When does ingesting into **Native BigQuery storage** still meaningfully outperform **BigLake over GCS Parquet**?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'BigQuery Omni Cross-Cloud Analytics',
        scenarioPrompt:
          'A global retailer has 400 TB of sensitive clickstream Parquet sitting in **AWS S3 (`us-east-1`)** and **Azure ADLS**, plus 200 TB in GCP BigQuery. InfoSec forbids bulk raw data replication out of AWS/Azure, yet analysts need unified BigQuery SQL. Which GCP service runs BigQuery slots directly inside AWS/Azure?',
        options: [
          '**BigQuery Omni**—deploys Google-managed Anthos/BigQuery compute clusters directly inside AWS/Azure regions to scan S3/ADLS in place and return only small aggregated results to GCP.',
          'BigQuery Data Transfer Service copying raw 400 TB into GCP every hour.',
          'Cloud NAT gateway.',
          'Cloud Spanner.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'BigQuery Omni executes BigQuery’s Dremel engine locally inside AWS/Azure regions where the S3/ADLS buckets live—eliminating massive cross-cloud egress fees and satisfying data-residency rules while presenting one unified BigQuery SQL pane.',
          whyOptionsFail: [
            'Verified: BigQuery Omni queries S3/ADLS in-place inside AWS/Azure without cross-cloud raw data egress.',
            'Violates InfoSec non-replication rule and incurs huge AWS/Azure egress fees.',
            'Networking proxy, not an analytics engine.',
            'Distributed OLTP database.',
          ],
          interviewerFollowUp:
            'What happens if you try to `JOIN` a 400 TB AWS S3 BigQuery Omni table directly with a 200 TB GCP `US` native table without first materializing an aggregate (`CREATE TABLE ... AS`)?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Table Expiration & Cost Hygiene',
        scenarioPrompt:
          'Data scientists create thousands of ad-hoc `temp_debug_*` tables in a sandbox dataset and never delete them, silently adding $8,000/month in forgotten storage. What dataset-level BigQuery setting cleans them up automatically?',
        options: [
          'Set `default_table_expiration_ms` (and `default_partition_expiration_ms`) on the sandbox/staging dataset (e.g., 7 or 14 days), while keeping production datasets without auto-expiration!',
          'Enable Physical Billing.',
          'Run `SELECT *` on them weekly.',
          'Set `require_partition_filter = true`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Dataset-level `default_table_expiration_ms` automatically reaps ephemeral exploratory/staging tables after N days without cron cleanup scripts.',
          whyOptionsFail: [
            'Verified: `default_table_expiration_ms` auto-expires forgotten sandbox tables cleanly.',
            'Lowers unit rate slightly, doesn’t clean up junk tables.',
            'Reads don’t delete tables.',
            'Blocks un-filtered queries, doesn’t delete unused tables.',
          ],
          interviewerFollowUp:
            'How do you guarantee a table created in a dataset with `default_table_expiration = 7d` *never* expires if promoted accidentally, or why should sandbox and prod live in strictly separate datasets/projects?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'DML Concurrency & Snapshot Isolation',
        scenarioPrompt:
          'Two independent Airflow pipelines accidentally trigger simultaneous `MERGE` / `UPDATE` statements against the same BigQuery table `prod.orders` at `02:00:05`. What happens?',
        options: [
          'BigQuery enforces **Snapshot Isolation** with optimistic concurrency: if two concurrent mutating DML jobs modify overlapping partitions/blocks, the second commit fails with `Could not serialize access to table ... due to concurrent update` (whereas concurrent `INSERT` appends succeed cleanly!).',
          'BigQuery corrupts the table silently.',
          'BigQuery blocks all `SELECT` readers during a 10-minute `MERGE`.',
          'Both updates wait in a global table lock for 24 hours.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'BigQuery provides Snapshot Isolation: `SELECT` readers never block writers (and vice versa), concurrent `INSERT` appends succeed in parallel, and conflicting mutating DMLs (`UPDATE`/`DELETE`/`MERGE`) serialize optimistically—aborting conflicting mutations cleanly so you retry or serialize per-table in Airflow.',
          whyOptionsFail: [
            'Verified: BigQuery Snapshot Isolation protects readers completely and throws serialization conflict on overlapping DML mutations.',
            'ACID isolation guarantees zero corruption.',
            'Readers read the pre-commit snapshot without blocking.',
            'BigQuery uses optimistic validation, not long blocking locks.',
          ],
          interviewerFollowUp:
            'If `MERGE` #1 mutates `2026-03-30` and `MERGE` #2 mutates `2026-03-29`, why does adding explicit **target partition pruning** (`T.dt = ...`) in both `MERGE`s avoid serialization conflicts?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Change History (APPENDS / CHANGES) for Downstream CDC',
        scenarioPrompt:
          'Upstream writes directly into a BigQuery Bronze table (`orders_raw`) via streaming + batch `MERGE`, and 3 downstream pipelines need incremental diffs (`INSERT`s/`UPDATE`s/`DELETE`s) without scanning the whole 50 TB table every 15 minutes. What native BigQuery SQL TVF tracks row deltas?',
        options: [
          '`APPENDS(TABLE orders_raw, start_ts, end_ts)` (for insert-only tables) and `CHANGES(TABLE orders_raw, start_ts, end_ts)` (requires `enable_change_history = TRUE`), which reads incremental CDC rows with `_CHANGE_TYPE` and `_CHANGE_TIMESTAMP` cleanly!',
          '`FOR SYSTEM_TIME AS OF` twice with `EXCEPT DISTINCT` over all 50 TB.',
          'Querying `_PARTITIONTIME` without `enable_change_history`.',
          'Cloud Composer polling `COUNT(*)` every minute.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'BigQuery’s built-in `APPENDS()` and `CHANGES()` table-valued functions expose native BigQuery CDC streams within the Time Travel window, letting downstream pipelines read *only changed rows* in seconds without building custom CDC side tables or full-table `EXCEPT`.',
          whyOptionsFail: [
            'Verified: `APPENDS()` and `CHANGES()` provide native incremental CDC reads over BigQuery tables.',
            'Diffing two 50 TB snapshots scans 100 TB every 15 minutes!',
            '_PARTITIONTIME misses updates/deletes on older partitions.',
            'COUNT(*) doesn’t emit changed rows.',
          ],
          interviewerFollowUp:
            'What is the maximum lookback window for `APPENDS()` / `CHANGES()` (hint: tied to the table’s Time Travel window)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Exporting BigQuery > 1 GB (Wildcard URI)',
        scenarioPrompt:
          'You run `EXPORT DATA OPTIONS(uri="gs://my-bucket/out.parquet", format="PARQUET") AS SELECT * FROM large_tbl` (50 GB). BigQuery fails with `"Export size exceeds 1 GB single-file limit"`! Fix?',
        options: [
          'Include a `*` wildcard shard placeholder in the URI (`"gs://my-bucket/out-*.parquet"`) so BigQuery exports parallel sharded files (`<1 GB` each) directly from distributed slots!',
          'Add `LIMIT 1000` to the query.',
          'Set `compression="NONE"`.',
          'Export to `gs://my-bucket/out.json` without `*`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'To avoid funneling 50+ GB through 1 single worker, BigQuery requires a `*` wildcard in `EXPORT DATA` / extract jobs above 1 GB so distributed slots write parallel sharded files simultaneously.',
          whyOptionsFail: [
            'Verified: adding `*` wildcard (`out-*.parquet`) enables parallel distributed export shards.',
            'LIMIT truncates the dataset.',
            'Uncompressed data hits the 1 GB limit even sooner.',
            'JSON without `*` hits the exact same 1 GB single-file cap.',
          ],
          interviewerFollowUp:
            'If downstream external readers actually need BigQuery data *without* exporting copies to GCS at all, what API lets external Spark/Ray/Python read directly?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Cloud Composer vs Cloud Workflows vs Dataform',
        scenarioPrompt:
          'A team runs 100% SQL-based ELT transformations inside BigQuery (no Spark, no Python ML, no custom SFTP connectors). Maintaining a 24/7 Cloud Composer (Airflow) cluster costs $1,200/month just to submit BigQuery SQL queries! What serverless GCP tool replaces Composer here at near-$0 overhead?',
        options: [
          '**BigQuery Dataform** (built into BigQuery—Git-backed SQL DAGs, incremental models, assertions, and release schedules with zero cluster cost) paired with Cloud Workflows / BigQuery Pipelines if non-SQL API triggers are minimal.',
          'Dataproc Metastore + 10-node Hadoop cluster.',
          'Cloud Spanner.',
          'Pub/Sub Push subscriptions directly calling BigQuery DDL.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Cloud Composer spins up an always-on GKE Airflow environment (~$350–$1,200+/mo baseline). For pure BigQuery SQL ELT DAGs, managed Dataform runs serverless inside BigQuery for $0 orchestration fee (you only pay standard BigQuery query compute).',
          whyOptionsFail: [
            'Verified: BigQuery Dataform delivers serverless SQL DAGs, testing assertions, and Git CI/CD with zero idle Airflow cluster fees.',
            'Dataproc costs even more and isn’t needed for BigQuery SQL.',
            'OLTP database.',
            'Lack dependency DAG graphs and SQL testing.',
          ],
          interviewerFollowUp:
            'When *do* you genuinely still choose **Cloud Composer (Airflow)** over **Dataform**?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'INFORMATION_SCHEMA Cost & Slot Observability',
        scenarioPrompt:
          'Your monthly BigQuery bill jumped from $4,000 to $22,000 overnight. Where do you query the exact user, SQL text, bytes billed, and slot-ms of every job over the last 7 days?',
        options: [
          'Query `region-us.INFORMATION_SCHEMA.JOBS_BY_PROJECT` (ordered by `total_bytes_billed DESC` or `total_slot_ms DESC`)—and verify `query`, `user_email`, `labels`, and `referenced_tables`.',
          'Check `ls -la` inside Cloud Shell.',
          'Query `__TABLES__` inside the target dataset.',
          'Enable VPC Flow Logs.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`INFORMATION_SCHEMA.JOBS_BY_PROJECT` (scoped to the region, e.g. `region-us` or `region-asia-south1`) stores full per-job execution telemetry including `user_email`, `total_bytes_billed`, `total_slot_ms`, `labels`, and SQL text for rapid FinOps attribution.',
          whyOptionsFail: [
            'Verified: `INFORMATION_SCHEMA.JOBS_BY_PROJECT` gives exact SQL/user/cost FinOps attribution.',
            'Cloud Shell only inspects local user files.',
            '`__TABLES__` only shows current table byte counts, not query history.',
            'VPC Flow Logs track network packets, not BigQuery SQL jobs.',
          ],
          interviewerFollowUp:
            'Why should every Airflow/Dataform/BI query attach BigQuery **job labels** (`env:prod`, `team:marketing`, `dag:daily_orders`) automatically?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Authorized Views & Authorized Datasets',
        scenarioPrompt:
          'You want Marketing analysts to query `analytics_mart.campaign_roi` without granting them `bigquery.dataViewer` on the underlying `raw_pii.transactions` dataset. What BigQuery pattern grants least-privilege access cleanly?',
        options: [
          'Create a view in `analytics_mart` projecting only safe aggregated/masked columns, and register it as an **Authorized View** (or **Authorized Dataset**) on `raw_pii`.',
          'Give Marketing `roles/bigquery.admin` on the whole project.',
          'Duplicate `raw_pii.transactions` into a second table without PII every hour.',
          'Encrypt column names with Base64.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Authorized Views / Authorized Datasets decouple consumer access from source-dataset IAM: Marketing holds `dataViewer` only on `analytics_mart`, while `raw_pii` authorizes the view itself to execute underlying reads.',
          whyOptionsFail: [
            'Verified: Authorized Views/Datasets expose curated projections without granting source dataset access.',
            'Admin role exposes all raw PII.',
            'Unnecessary storage duplication and sync lag.',
            'Base64 doesn’t protect row values or restrict access.',
          ],
          interviewerFollowUp:
            'When sharing views across 50 downstream models, why do teams upgrade from per-view **Authorized Views** to an **Authorized Dataset**?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'BigQuery Continuous Queries (Reverse ETL)',
        scenarioPrompt:
          'A fraud-alert team wants to run SQL continuously over incoming BigQuery streaming tables (`Storage Write API`) and immediately push flagged transactions to a **Pub/Sub** topic in near-real time (`<5 seconds`) without spinning up a Dataflow cluster. Which BigQuery capability does this?',
        options: [
          '**BigQuery Continuous Queries** (`EXPORT DATA OPTIONS(format="PUBSUB", ...) AS SELECT ...` running continuously using a dedicated Enterprise slot reservation).',
          'Scheduled Queries (`every 1 minute`).',
          'BigQuery Materialized Views pushing directly to Kafka.',
          'BigQuery Time Travel.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'BigQuery Continuous Queries execute continuously in SQL over newly appended BigQuery rows (`APPENDS`) and emit results directly to Pub/Sub or Bigtable for low-latency reverse-ETL/alerting using BigQuery slots.',
          whyOptionsFail: [
            'Verified: Continuous Queries stream SQL filter/enrichment results straight to Pub/Sub/Bigtable.',
            'Scheduled queries have a >= 15 min minimum interval (or 1-min via external cron) and re-plan each batch.',
            'MVs store materialized SQL results inside BigQuery, never push externally to Kafka.',
            'Historical snapshot reads only.',
          ],
          interviewerFollowUp:
            'Wait: if your streaming pipeline needs complex **stateful session windows across 10-minute gaps** or multi-stream enrichment *before* landing in BigQuery, why is **Dataflow (Apache Beam)** still preferred over Continuous Queries?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Storage Write API Schema Update Propagation',
        scenarioPrompt:
          'You add a new `NULLABLE` column `promo_tier` to a BigQuery table via `ALTER TABLE ADD COLUMN`. Your long-running Dataflow Storage Write API stream immediately tries writing `promo_tier`—and rejects rows or ignores it! Why?',
        options: [
          'The Dataflow worker’s open gRPC `StreamWriter` caches the table schema from stream creation time; use Storage Write API **Schema Update Notifications** (or reconnect/refresh the `Descriptor` / handle `INVALID_ARGUMENT` schema mismatch reload) cleanly.',
          'BigQuery forbids `ALTER TABLE ADD COLUMN` on streaming tables.',
          'You must delete and recreate the entire BigQuery table.',
          'Storage Write API only accepts `STRING` columns.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Because Storage Write API streams compile a Protobuf `Descriptor` against the BigQuery destination schema when opening the stream, long-lived writers must refresh their descriptor when notified via `updated_schema` in `AppendRowsResponse` (or restart/reconnect streams cleanly).',
          whyOptionsFail: [
            'Verified: Storage Write API notifies open gRPC writers via `updated_schema` so they refresh Protobuf descriptors.',
            'Adding nullable columns is non-breaking and fully supported.',
            'Recreation loses data unnecessarily.',
            'Supports all BigQuery types including nested STRUCT/ARRAY/GEOGRAPHY.',
          ],
          interviewerFollowUp:
            'What happens in contrast if you *drop* or *change the type* of an existing column while writers are actively streaming?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Cloud Storage Classes & BigQuery Load Cost',
        scenarioPrompt:
          'Your compliance team archives 500 TB of raw Bronze Parquet in **GCS Archive** storage class (`$0.0012/GB-month`), then an engineer runs a daily backfill BigQuery External Table query across all 500 TB every morning! Why does the GCS bill explode?',
        options: [
          'Archive/Coldline GCS classes charge steep **retrieval fees per GB read** (`$0.05/GB` for Archive + 365-day minimum storage duration early-deletion fees!), turning daily scans of 500 TB into $25,000+/run in retrieval fees! Keep hot/queried data in **Standard** (or Autoclass) and only move untouched cold backups to Coldline/Archive.',
          'Archive storage deletes files after 1 read.',
          'BigQuery refuses to read GCS Archive buckets.',
          'Standard storage charges higher retrieval fees than Archive.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Cold storage classes trade ultra-low at-rest cost for high per-GB retrieval fees and minimum retention periods (30d Nearline, 90d Coldline, 365d Archive). Querying Archive frequently costs orders of magnitude more than Standard!',
          whyOptionsFail: [
            'Verified: Archive retrieval fees (`$/GB` read) punish frequent queries; use **Standard** or **Autoclass** for unpredictable access.',
            'Files remain intact; only retrieval fees fire.',
            'BigQuery reads them fine—and bills huge GCS retrieval costs.',
            'Standard has **$0.00 retrieval fee**.',
          ],
          interviewerFollowUp:
            'How does **GCS Autoclass** solve unpredictable cold/warm data tiers without engineers guessing 30/90/365-day lifecycle rules?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'max_bytes_billed Safety Cap',
        scenarioPrompt:
          'A BI analyst accidentally omits a `WHERE event_date` filter on an unguarded 100 TB table during ad-hoc exploration in On-Demand billing. Which per-query (and project-level) setting aborts runaway queries *before* scanning and billing?',
        options: [
          'Set `maximum_bytes_billed` on the BigQuery query job config (and **Custom Cost Controls** quota per user/project per day in Cloud Monitoring/IAM Quotas).',
          'Set `LIMIT 100` in every SQL query.',
          'Disable `dryRun`.',
          'Switch the table to `CLUSTER BY` only without quotas.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`maximum_bytes_billed` instructs BigQuery to fail the job immediately (charging **$0**) if estimated bytes exceed the cap; combining this with per-user daily byte quotas (`Query usage per day per user`) puts hard financial guardrails in place.',
          whyOptionsFail: [
            'Verified: `maximum_bytes_billed` + daily user quotas block runaway On-Demand scans at $0 cost.',
            'LIMIT 100 does not prevent full-table scan billing.',
            'dryRun helps estimate beforehand; `maximum_bytes_billed` enforces at execution.',
            'Clustering alone does not block missing-filter full scans.',
          ],
          interviewerFollowUp:
            'Wait: if a query passes the initial estimate under `maximum_bytes_billed` because of dynamic joins/subqueries, can it still stop mid-query or exceed the cap?',
        },
      },
    ],
  }),
  buildMcqSet({
    id: 'mcq-cloud-02',
    setNumber: 14,
    trackId: 'cloud',
    trackSetIndex: 2,
    title: 'Cloud Dataflow, Apache Beam, Pub/Sub & Backpressure',
    focusSummary: 'Beam event-time watermarks & allowed lateness, GroupByKey hot keys, stateful DoFn timers, Pub/Sub ack deadlines, and Streaming Engine.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Explains Google Cloud’s flagship unified batch/streaming engine (Dataflow / Apache Beam) and Pub/Sub delivery guarantees.',
        explanation:
          'For Google Cloud DE roles, Dataflow + Pub/Sub is core territory. Apache Beam separates the *What* (transforms), *Where* (event-time windows), *When* (watermarks + triggers), and *How* (accumulating vs discarding refinements). Coupled with Pub/Sub’s at-least-once delivery and Streaming Engine’s disaggregated worker shuffle/state, you can process millions of events/sec reliably.',
        keyTerms: [
          {
            term: 'Pub/Sub At-Least-Once & Ack Deadline',
            definition: 'Pub/Sub guarantees every message is delivered at least once, redelivering unacknowledged messages if a subscriber fails to ACK within `ackDeadline` (though Dataflow extends lease deadlines automatically while working).',
          },
          {
            term: 'Allowed Lateness & Triggers',
            definition: 'After the Beam watermark passes `window_end`, `allowedLateness` keeps the window state open extra time (e.g. 2 hours) so late events still emit refinements instead of being dropped immediately.',
          },
          {
            term: 'Dataflow Streaming Engine',
            definition: 'Offloads Dataflow shuffle and persistent state storage out of worker VM disks/RAM into a managed Google Cloud service—enabling fast autoscaling without moving terabytes of local disk state.',
          },
          {
            term: 'Combine.perKey vs GroupByKey',
            definition: '`Combine.perKey` runs a partial associative combiner locally on workers before shuffling (like Spark `reduceByKey`), whereas `GroupByKey` shuffles every raw element over the network.',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Traces how Beam’s watermark, allowedLateness, and Accumulating vs Discarding triggers interact on late events.',
        title: 'Handling 15-Minute Late Mobile Telemetry in a 5-Minute Beam Window',
        input: 'Window = FixedWindows(5m), Watermark delay = 2m, allowedLateness = 30m. Events for `[10:00, 10:05)`: 3 events arrive on time; 1 offline phone reconnects at `10:20` with `event_ts = 10:02`.',
        transformation:
          'At watermark `10:05`, window fires `Pane 0 (ON_TIME, count=3)`. Because `10:20 < 10:05 + 30m`, the late `10:02` event is NOT dropped! In `Accumulating` mode it fires `Pane 1 (LATE, count=4)`; in `Discarding` mode it fires `Pane 1 (LATE, count=1)`.',
        output: 'Downstream BigQuery `MERGE` (with Accumulating) or `SUM` (with Discarding) stays 100% accurate.',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Provides concrete Apache Beam / Dataflow rules to keep streaming pipelines fast, exact, and scalable.',
        steps: [
          {
            stepTitle: 'Step 1: Always Enable Streaming Engine + Autoscaling (`THROUGHPUT_BASED`)',
            detail: 'Streaming Engine decouples state from worker VMs so Dataflow can autoscale from 2 to 50 workers in seconds during traffic spikes and shrink cleanly at night.',
          },
          {
            stepTitle: 'Step 2: Use `Combine.perKey` (or `withHotKeyFanout`) Instead of Bare `GroupByKey`',
            detail: 'For skewed keys (`tenant="mega"`), `Combine.perKey(fn).withHotKeyFanout(32)` splits hot key partial combining across 32 intermediate salt buckets automatically!',
          },
          {
            stepTitle: 'Step 3: Initialize Heavy Clients in `DoFn.setup()` and Batch Flush in `finish_bundle()`',
            detail: 'Never open a BigQuery/HTTP client inside `process()` (runs per element!). Use `setup()` once per worker thread and batch elements inside `start_bundle()` / `finish_bundle()`.',
          },
          {
            stepTitle: 'Step 4: Route Unparseable / Corrupt Pub/Sub Payloads via Beam TaggedOutputs (Side Output DLQ)',
            detail: 'Use `pvalue.TaggedOutput("dlq", bad_record)` inside `DoFn.process()` so poison messages never stall Pub/Sub retry loops endlessly.',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Prepares you to solve Beam/Dataflow performance, state, and exactness questions in GCP interviews.',
        clarifyingChecks: [
          'Are downstream sinks idempotent upserts (`Accumulating` pane) or append-only counters (`Discarding` pane)?',
          'Does the pipeline use Pub/Sub `id_attribute` for exactly-once Dataflow deduplication?',
          'Are Python SDK pipelines hitting GIL/serialization bottlenecks vs portable Runner v2 / Java/SQL transforms?',
        ],
        baselineToOptimal:
          'Baseline uses `GroupByKey` without fanout, opens HTTP clients per element inside `process()`, and lacks a `TaggedOutput` DLQ (stalling the entire Pub/Sub backlog on 1 poison message!). Optimal uses `Combine.perKey` + `withHotKeyFanout`, `setup()`/`finish_bundle()`, Streaming Engine, and a DLQ side output.',
        commonTraps: [
          'Forgetting `Accumulating` vs `Discarding` mismatch—sending `Accumulating` cumulative totals (`3`, then `4`) into an append-only `SUM` sink double-counts (`3 + 4 = 7`)!',
          'Trying to enable Pub/Sub **exactly-once** dedup in Dataflow without setting `id_attribute` on publisher messages (Pub/Sub’s default `message_id` changes on publisher-side network retries!).',
          'Blocking `DoFn.process()` with a 5-minute external API call without `finish_bundle` batching, starving Dataflow worker threads and triggering bundle timeouts.',
        ],
      },
    },
    items: [
      {
        difficulty: 'Medium',
        conceptTag: 'Poison-Pill Pub/Sub Message Infinite Retry Loop',
        scenarioPrompt:
          'A single malformed JSON message lands in Pub/Sub. Your Dataflow pipeline throws `JSONDecodeError` inside `DoFn.process()`, fails the bundle, and Dataflow retries that bundle endlessly—halting throughput across all workers! How do you isolate poison pills cleanly in Beam?',
        options: [
          'Increase Dataflow `max_num_workers` to 200.',
          'Catch `JSONDecodeError` inside `DoFn.process()`, emit the raw failed payload + error to a `pvalue.TaggedOutput("dlq", ...)` routed straight to GCS/BigQuery DLQ, and let the bundle ACK cleanly!',
          'Enable `withWatermark("ts", "0 seconds")`.',
          'Disable Pub/Sub subscriptions.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'In Dataflow streaming, uncaught exceptions fail and retry the entire bundle forever (until manual drain or Pub/Sub DLQ max attempts if un-pulled, though Dataflow keeps extending leases!). Catching deterministic parse errors and routing via `TaggedOutput` lets clean messages ACK while preserving bad payloads for replay.',
          whyOptionsFail: [
            '200 workers just retry the same poison pill faster.',
            'Verified: Beam `TaggedOutput` DLQ side-outputs isolate poison messages without blocking stream progress.',
            'Watermarks don’t catch JSON parse exceptions.',
            'Stops the whole pipeline.',
          ],
          interviewerFollowUp:
            'In contrast to a `JSONDecodeError` (permanent poison pill), why must you **NOT** catch a transient `BigQuery 503` and dump valid orders into DLQ without retrying first?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Accumulating vs Discarding Fired Panes Double-Counting',
        scenarioPrompt:
          'Your Beam pipeline computes 5-minute windowed counts with `allowedLateness(30m)` and `Accumulating` mode (`accumulatingFiredPanes`), appending rows directly via BigQuery `WRITE_APPEND`. Finance reports traffic totals are **inflated by 35%**! Why?',
        options: [
          'Pub/Sub delivers every message twice.',
          'In `Accumulating` mode, Beam re-emits the **full cumulative total** each time a late event updates the window (`count=10`, then `count=11` on late pane)—appending both into BigQuery sums `10 + 11 = 21`! Use **`Discarding` mode** (`discardingFiredPanes`, emitting only the delta `+1`) for append-only `SUM` sinks, OR upsert by `window_start` for `Accumulating`.',
          '`allowedLateness` multiplies counts by 30.',
          'BigQuery Storage Write API doubles integers.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            '`accumulatingFiredPanes` emits complete cumulative state per pane (made for overwrites/upserts/dashboards showing latest value); `discardingFiredPanes` clears state after each pane so each late pane emits ONLY the new delta (`+1`), safe for append-only downstream `SUM()`.',
          whyOptionsFail: [
            'Dataflow deduplicates Pub/Sub automatically when configured.',
            'Verified: `Accumulating` + append-only `SUM` double-counts prior panes; use `Discarding` for delta appends or `MERGE` for cumulative snapshots.',
            'Allowed lateness just retains state for late events.',
            'Storage Write API writes exact rows emitted.',
          ],
          interviewerFollowUp:
            'When is `Accumulating` mode + `MERGE` (keyed by `(entity_id, window_start)`) still required instead of `Discarding` (hint: non-additive metrics like `AVG`, `p95`, or `COUNT DISTINCT`)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Dataflow Streaming Engine Benefits',
        scenarioPrompt:
          'Before enabling **Dataflow Streaming Engine**, scaling down a stateful 40-worker pipeline took 25 minutes and risked lost disks; scaling up stalled on worker Persistent Disk attachment. What changes architecturally when Streaming Engine is enabled?',
        options: [
          'Streaming Engine moves shuffle and window state out of worker VM Persistent Disks into a **Google-managed backend state/shuffle service**—shrinking worker disk needs, cutting worker memory pressure, and enabling rapid horizontal autoscaling.',
          'Streaming Engine runs Beam inside BigQuery SQL slots.',
          'Streaming Engine disables watermarks.',
          'Streaming Engine turns streaming into daily cron jobs.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Without Streaming Engine, every Dataflow worker attaches heavy Persistent Disks holding shuffle & stateful DoFn data, making autoscaling slow. Streaming Engine disaggregates state/shuffle into Google Cloud’s managed backend so stateless worker VMs scale up/down rapidly.',
          whyOptionsFail: [
            'Verified: Streaming Engine offloads state/shuffle from worker VMs, accelerating autoscaling and lowering VM RAM/disk overhead.',
            'Workers still execute user `DoFn` transforms on Compute Engine VMs.',
            'Watermarks work identically.',
            'Streaming Engine runs 24/7 continuous streams.',
          ],
          interviewerFollowUp:
            'Similarly for massive batch jobs, what is the Dataflow batch counterpart to Streaming Engine called (offloading batch shuffle out of worker VMs)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Pub/Sub id_attribute vs message_id Dedup',
        scenarioPrompt:
          'You read from Pub/Sub in Dataflow (`ReadFromPubSub(with_attributes=True)`) relying on Dataflow’s built-in Pub/Sub deduplication. Yet duplicates still appear whenever an upstream microservice retries its `publisher.publish()` HTTP call on a 504 timeout! Why?',
        options: [
          'Pub/Sub assigns a brand-new server `message_id` on every separate `publish()` retry! You must set a deterministic `id_label="event_id"` attribute from the producer and pass `id_label="event_id"` to `ReadFromPubSub` so Dataflow deduplicates across publisher retries within its ~10-minute dedup window.',
          'Dataflow cannot deduplicate Pub/Sub messages.',
          'Dataflow dedup only works on XML payloads.',
          'Dataflow only deduplicates messages larger than 1 MB.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Dataflow’s default Pub/Sub dedup checks Pub/Sub’s internal `message_id`—which only catches *subscriber* redeliveries, NOT *publisher* retries (which create two distinct Pub/Sub `message_id`s!). Passing `id_label="event_id"` deduplicates by your producer’s deterministic key.',
          whyOptionsFail: [
            'Verified: setting producer `event_id` attribute + Dataflow `id_label` deduplicates both publisher retries and subscriber redeliveries.',
            'Dataflow supports built-in streaming dedup over a ~10-minute window.',
            'Format agnostic.',
            'Size unrelated.',
          ],
          interviewerFollowUp:
            'What if an upstream producer sends the exact same `event_id` **2 hours later** (outside Dataflow’s ~10-minute Pub/Sub dedup cache)? How do you guarantee end-to-end deduplication?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'DoFn.setup() vs Per-Element Connection Leak',
        scenarioPrompt:
          'A Beam `DoFn` calls `bigquery.Client()` or opens a Vertex AI gRPC channel inside `process(self, element)`. Latency collapses and the worker hits `Too many open files`! Where should expensive client initialization live in Apache Beam?',
        options: [
          'Inside `DoFn.setup(self)` (initialized once per worker `DoFn` instance) + `teardown(self)` for cleanup—or `start_bundle()`/`finish_bundle()` for micro-batching RPC calls across bundle elements.',
          'Inside `__init__(self)`—which runs on the worker, not the submission client.',
          'Inside a global variable at module top-level without lazy init.',
          'Inside `process()` wrapped in `time.sleep(1)`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`__init__()` executes on the *submission machine* (and fails serialization if it holds open sockets/clients!). `DoFn.setup()` runs once per deserialized worker instance on the Dataflow VM, and `start_bundle`/`finish_bundle` lets you batch elements into 1 RPC per bundle.',
          whyOptionsFail: [
            'Verified: initialize clients in `DoFn.setup()`, batch in `finish_bundle()`, close in `teardown()`.',
            '`__init__` runs on the driver/launcher machine before pickling to workers!',
            'Module globals break serialization or share across threads unsafely.',
            'Per-element creation inside `process()` causes connection exhaustion.',
          ],
          interviewerFollowUp:
            'Wait—why does opening a Vertex AI client inside `DoFn.__init__()` immediately fail `pickle` / `dill` serialization before Dataflow even starts?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Combine.perKey().withHotKeyFanout()',
        scenarioPrompt:
          'In Dataflow, you aggregate `click_count` by `campaign_id` across 1M events/sec. One viral Super Bowl campaign receives 60% of all clicks, pinning 1 Dataflow worker CPU at 100% and stalling the watermark! Without manually coding salts, what single Beam method fixes `Combine.perKey` hot-key skew?',
        options: [
          'Chain `.withHotKeyFanout(32)` onto `Combine.perKey(...)` (or `beam.CombinePerKey(fn).with_hot_key_fanout(...)`)—Beam inserts a 2-stage salted partial combine across 32 intermediate shards automatically!',
          'Replace `Combine.perKey` with `GroupByKey`.',
          'Set `allowedLateness` to `0`.',
          'Add `beam.Reshuffle()` after `Combine.perKey`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`withHotKeyFanout(N)` tells the Beam/Dataflow runner to inject an automatic two-phase Combine: hashing `(key, random(0..N-1))` in Stage 1 across `N` workers before a tiny `N`-item final merge in Stage 2!',
          whyOptionsFail: [
            'Verified: Beam’s built-in `.withHotKeyFanout(N)` automatically performs two-stage salted combining.',
            '`GroupByKey` eliminates even map-side combining and makes hot keys vastly worse!',
            'Does not split hot keys.',
            '`Reshuffle` *after* `Combine.perKey` happens after the bottleneck already occurred.',
          ],
          interviewerFollowUp:
            'Why does `withHotKeyFanout` ONLY work on associative/commutative `CombineFn`s and NOT on an arbitrary `GroupByKey`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Pub/Sub Ordering Keys Throughput Trade-off',
        scenarioPrompt:
          'A team turns on **Pub/Sub Ordering Keys** (`ordering_key="tenant_id"`) across 50M events/sec to guarantee strict sequence order. Suddenly one active tenant’s backlog stalls behind a single slow message, and throughput drops! Why?',
        options: [
          'Pub/Sub ordering keys enforce FIFO per key in a single region: if message #1 fails or stalls in-flight, all subsequent messages with that `ordering_key` wait behind it, AND per-key throughput caps near ~1 MB/s! Prefer **event-time ordering / version `MERGE`** downstream unless strict FIFO delivery is mandatory.',
          'Ordering keys disable Pub/Sub disk persistence.',
          'Pub/Sub ordering keys limit topics to 10 total messages.',
          'Ordering keys compress payloads 10x slower.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Pub/Sub ordering keys serialize delivery per key within a region, causing head-of-line blocking on retries and ~1 MB/s per-key caps (plus requiring regional endpoints). Carrying `event_ts`/`seq_num` inside payloads and resolving order via idempotent `MERGE`/stateful timers preserves full parallel scale.',
          whyOptionsFail: [
            'Verified: ordering keys introduce head-of-line blocking and ~1 MB/s per-key throughput limits.',
            'Persistence remains durable.',
            'No 10-message limit.',
            'Compression is unaffected.',
          ],
          interviewerFollowUp:
            'And even *with* Pub/Sub ordering keys enabled, if two independent publishers publish for the same `tenant_id` concurrently, does Pub/Sub know which HTTP call started first?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Stateful DoFn & Event-Time Timers',
        scenarioPrompt:
          'In Apache Beam, you need to pair an `order_placed` event with a `payment_confirmed` event for the same `order_id`—and emit a fraud/timeout alert to Ops if `payment_confirmed` hasn’t arrived within 15 minutes of `order_placed`. Which Beam primitive solves this cleanly?',
        options: [
          'A **Stateful `DoFn`** keyed by `order_id` storing `BagState`/`ValueState` plus an **Event-Time `Timer`** (`TimerSpec(TimeDomain.WATERMARK)`) scheduled at `order_ts + 15m`!',
          'A stateless `Map` transform.',
          'A global `Combine.globally`.',
          'Pub/Sub Push subscription timeout.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Keying by `order_id` gives per-order durable `ValueState` + `Timer` callbacks (`@on_timer`) that fire deterministically when the Beam watermark crosses `order_ts + 15m`, emitting the missing-payment alert cleanly and clearing state.',
          whyOptionsFail: [
            'Verified: Stateful `DoFn` (`ValueState` + `EventTime Timer`) implements per-entity state machines and timeout alerts.',
            'Stateless `Map` has no memory across `order_placed` and `payment_confirmed`.',
            'Global combine merges all orders into one bottleneck.',
            'Pub/Sub timeouts redeliver raw messages rather than correlating two distinct events.',
          ],
          interviewerFollowUp:
            'Why must you explicitly call `state.clear()` inside `@on_timer` (or upon `payment_confirmed`) when the order completes?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Beam Side Inputs (AsSingleton / AsDict) Slow Refresh',
        scenarioPrompt:
          'A Dataflow streaming pipeline enriches 500k events/sec against a 50 MB currency exchange table read via a **Slowly Changing Side Input** (`beam.pvalue.AsDict(...)` triggered every 15 minutes via `GenerateSequence`). What happens if the side input grows to 4 GB?',
        options: [
          'Side inputs using `AsDict` must fit comfortably in worker memory (broadcast/cached per worker); a 4 GB `AsDict` triggers worker OOM! Instead, look up 4 GB+ enrichment tables asynchronously via **Bigtable / Memorystore Redis** (batched in `finish_bundle`), or use Beam `Enrichment` transform with caching.',
          'Dataflow stores `AsDict` automatically inside BigQuery BI Engine.',
          '4 GB `AsDict` runs faster than 50 MB.',
          'Side inputs cannot refresh in streaming pipelines.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Small (<100–200 MB) reference lookups fit nicely as `AsDict` side inputs refreshed periodically. Multi-GB enrichment tables belong in a low-latency external KV store (Cloud Bigtable / Memorystore) queried in batched `finish_bundle()` or Beam’s `Enrichment` transform with local LRU cache.',
          whyOptionsFail: [
            'Verified: oversized `AsDict` side inputs OOM workers; offload GB+ lookups to Bigtable/Redis with bundle batching.',
            'Side inputs live in Dataflow worker/Streaming Engine state, not BI Engine.',
            'Larger dicts consume much more worker RAM and deserialization time.',
            'Side inputs *can* refresh cleanly via `GenerateSequence` + `GlobalWindows` + triggers.',
          ],
          interviewerFollowUp:
            'Why is **Cloud Bigtable** (keyed e.g. by `user_id` or `h3_cell`) a classic pairing with high-throughput Dataflow streaming pipelines?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Dataflow Job Update (--update) vs Drain vs Cancel',
        scenarioPrompt:
          'You deploy a code fix to a stateful 24/7 Dataflow pipeline that holds 4 hours of open window state. Which deployment action safely shuts down without losing in-flight window state or un-ACKed messages?',
        options: [
          'Use **In-Place Streaming Update (`--update`)** when graph-compatible (or **Drain** the old pipeline so it advances watermarks to infinity, flushes all open windows cleanly, and stops pulling new Pub/Sub messages before launching the new job—NEVER hard **Cancel** unless emergency loss is acceptable!).',
          'Always click **Cancel** immediately—it flushes open windows first.',
          'Delete the GCS temp staging bucket while running.',
          'Restart all Compute Engine VMs manually.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '**Cancel** kills the job abruptly, leaving un-flushed window state behind. **Drain** stops pulling new Pub/Sub messages, advances watermarks to `+infinity` to flush all open windows downstream, and exits cleanly. **`--update`** seamlessly hands over existing state/PubSub subscription in place when transform IDs stay compatible.',
          whyOptionsFail: [
            'Verified: `--update` preserves state in place; `Drain` flushes open windows cleanly; `Cancel` kills abruptly.',
            'Cancel stops immediately without flushing buffered window state.',
            'Corrupts staging binaries/checkpoints.',
            'Dataflow Supervisor automatically recreates killed VMs.',
          ],
          interviewerFollowUp:
            'Why does giving every Beam transform a clean explicit step name (`"ParseEvents" >> beam.ParDo(...)`) matter so much when running `--update`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Python Beam Dataflow Runner v2 & Custom Containers',
        scenarioPrompt:
          'Your Python Dataflow pipeline imports heavy native C/geospatial wheels (`rasterio`, `gdal`, `shapely`) that take 8 minutes per worker to `pip install` on autoscaling startup! How do you cut autoscaling startup time from 8 minutes to ~30 seconds?',
        options: [
          'Pre-bake all Python/C dependencies into a **Custom Docker Container image** on Artifact Registry (`--sdk_container_image`) and run on **Dataflow Runner v2**.',
          'Pass `--requirements_file` with 40 C packages on every worker boot.',
          'Zip `site-packages` into every Pub/Sub message.',
          'Disable autoscaling permanently.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Installing `gdal`/`rasterio` from PyPI/source during worker startup burns minutes on every autoscaled VM and breaks if PyPI hiccups. Pre-building an Artifact Registry Docker container image (`--sdk_container_image` + Runner v2) gives deterministic, sub-minute worker spin-up.',
          whyOptionsFail: [
            'Verified: pre-built Artifact Registry custom containers eliminate fragile slow `pip install` worker boots.',
            'Causes the exact 8-minute PyPI compile delay on every autoscaled VM.',
            'Breaks Pub/Sub 10 MB limit and architecture.',
            'Wastes money at idle.',
          ],
          interviewerFollowUp:
            'Bonus: how does **Dataflow Runner v2** also allow mixing Java I/O connectors (e.g., ultra-fast Java KafkaIO or BigQueryIO) inside a **Python** Beam pipeline (`Cross-Language Transforms`)?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Dataflow Flex Templates for CI/CD',
        scenarioPrompt:
          'Your Airflow DAG launches parameterized Dataflow pipelines cleanly without needing a Python/Java build environment installed on the Airflow worker itself. Which Dataflow packaging mechanism lets Airflow trigger pipelines via a single REST/API call?',
        options: [
          '**Dataflow Flex Template** (packages the pipeline + dependencies into a Docker image + GCS JSON spec, launched cleanly via Cloud Composer `DataflowStartFlexTemplateOperator`).',
          'SSH into a Compute Engine VM and run `python pipeline.py`.',
          'Classic Template (which freezes graph structure at compile time and fails dynamic runtime Python branching).',
          'Store `pipeline.py` inside a BigQuery column.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Dataflow Flex Templates containerize the pipeline construction code in Artifact Registry, allowing dynamic runtime graph generation (`ValueProvider`-free!) from Cloud Composer or Cloud Workflows via a single API call without Airflow dependency conflicts.',
          whyOptionsFail: [
            'Verified: Flex Templates package pipeline code + deps in Docker for clean API launching with dynamic graph construction.',
            'Fragile SSH doesn’t scale or isolate deps.',
            'Classic Templates freeze the Beam graph before runtime parameters exist, breaking dynamic table/schema routing.',
            'BigQuery does not run Dataflow launchers.',
          ],
          interviewerFollowUp:
            'Why does Classic Template fail if you try to branch pipeline steps based on a runtime `--env` parameter, whereas **Flex Template** handles it effortlessly?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Pub/Sub Dead-Letter Topic & Max Delivery Attempts',
        scenarioPrompt:
          'You configure a **Pub/Sub native Dead-Letter Topic** (`max_delivery_attempts = 5`) on a push/pull Cloud Run subscriber. After 5 failed NACKs, Pub/Sub moves the message to the DLQ topic. What critical mistake causes DLQ messages to **disappear forever**?',
        options: [
          'Forgetting to attach a **Pull Subscription** to the Dead-Letter Topic (Pub/Sub topics without an active subscription discard published messages immediately!)—AND forgetting to grant the Pub/Sub service agent Publisher/Subscriber IAM roles on the DLQ.',
          'Setting `max_delivery_attempts` to 5 instead of 1.',
          'Using JSON instead of XML.',
          'Enabling retention on the main topic.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Pub/Sub only persists messages published to a topic for existing subscriptions! Creating a DLQ topic without creating a persistent subscription (or BigQuery/GCS direct subscription) drops forwarded DLQ messages into the void.',
          whyOptionsFail: [
            'Verified: a DLQ topic MUST have an active subscription (e.g. BigQuery/GCS export subscription) and proper Pub/Sub SA IAM permissions.',
            '5 attempts is the minimum valid value in Pub/Sub (`5..100`).',
            'Format unrelated.',
            'Main topic retention doesn’t save DLQ messages.',
          ],
          interviewerFollowUp:
            'Wait: instead of writing custom Python/Dataflow just to archive Pub/Sub raw events straight into BigQuery or GCS Parquet/Avro, what zero-code native Pub/Sub feature exists?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Pub/Sub BigQuery & Cloud Storage Subscriptions',
        scenarioPrompt:
          'Follow-up: You need raw Bronze archival of 50k Pub/Sub events/sec directly into a BigQuery raw table (or GCS Avro files) with **zero transformations** and minimal ops overhead. What native GCP option eliminates running Dataflow entirely?',
        options: [
          '**Pub/Sub BigQuery Subscription** (or **Cloud Storage Subscription**)—Pub/Sub writes directly into BigQuery Storage Write API or GCS Avro batches at massive cost savings without managing Dataflow workers!',
          'Deploy 20 Cloud Functions triggered per message doing `bq load`.',
          'Use Cloud Scheduler every minute.',
          'Write to Cloud Logging and export daily.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'When no stateful windowing or complex Python parsing is required, Pub/Sub’s native BigQuery / Cloud Storage Subscriptions ingest straight from Pub/Sub at a fraction of Dataflow compute cost with near-zero maintenance.',
          whyOptionsFail: [
            'Verified: native Pub/Sub BigQuery/GCS Subscriptions eliminate Dataflow compute for pure raw Bronze landing.',
            '50k Cloud Function invocations/sec calling `bq load` hits quota caps instantly and costs far more.',
            'Scheduler cannot pull streams directly cleanly.',
            'Cloud Logging adds extra log ingestion fees (~$0.50/GB!).',
          ],
          interviewerFollowUp:
            'When *does* a Pub/Sub BigQuery Subscription fall short so you still have to put **Dataflow** in front of BigQuery?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Reshuffle Fusion Breaker in Beam',
        scenarioPrompt:
          'Stage 1 outputs 10 GCS file paths (`10` elements), and Stage 2 downloads and splits each 2 GB file into 5M rows (`50M` rows), followed by a heavy CPU `ParDo`. Because Beam **fuses** consecutive transforms onto the same 10 tasks, only 10 CPUs run the 50M-row CPU transform! How do you break fusion?',
        options: [
          'Insert **`beam.Reshuffle()`** between the small-fan-out file split and the heavy CPU `ParDo`—forcing a shuffle barrier so all 50M rows distribute evenly across hundreds of worker threads!',
          'Add `.coalesce(1)`.',
          'Wrap everything in one single `DoFn`.',
          'Set `--max_num_workers=10`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Dataflow’s Runner fuses adjacent `ParDo` steps to eliminate unnecessary serialization. When 1 element fans out into millions (`1 -> 5M`), inserting `beam.Reshuffle()` breaks fusion and spreads downstream work evenly across the entire worker fleet.',
          whyOptionsFail: [
            'Verified: `beam.Reshuffle()` breaks Dataflow step fusion after `1 -> many` fan-outs to unlock cluster parallelism.',
            'Not Beam syntax; would shrink parallelism anyway.',
            'Merging into 1 `DoFn` locks parallelism even tighter to 10 threads.',
            'Caps workers at 10.',
          ],
          interviewerFollowUp:
            'Conversely, why is Dataflow’s automatic **step fusion** normally a huge performance *win* when fan-out isn’t happening?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Pub/Sub Seek / Snapshot Replay',
        scenarioPrompt:
          'A bug in your Dataflow transform ran from `10:00` to `14:00`, writing bad Silver records (while Pub/Sub topic retention is set to 7 days). How can you rewind the Pub/Sub subscription cleanly back to `10:00` to re-process those 4 hours after deploying the fix?',
        options: [
          'Enable `retain_acked_messages=true` on the subscription (and/or take periodic **Pub/Sub Snapshots**), fix & drain/redeploy Dataflow with a fresh checkpoint, and **Seek (`gcloud pubsub subscriptions seek --time=...`)** back to `09:55`!',
          'Publish `"REWIND"` to the topic.',
          'Restart the Dataflow VMs without changing checkpoints.',
          'Pub/Sub cannot replay acknowledged messages under any configuration.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'With `retain_acked_messages=true` (up to 7 days, or 31 days with topic retention), `gcloud pubsub subscriptions seek --time=2026-03-10T09:55:00Z` marks messages since `09:55` unacknowledged again for clean replay—provided Dataflow uses a fresh checkpoint or clean drain so Dataflow’s own dedup state matches!',
          whyOptionsFail: [
            'Verified: `retain_acked_messages` + `seek --time` replays hours/days of Pub/Sub history cleanly.',
            'Pub/Sub ignores application strings.',
            'Old Dataflow checkpoints skip already-processed message IDs.',
            'Pub/Sub supports replay via `retain_acked_messages` + `seek`.',
          ],
          interviewerFollowUp:
            'If you prefer NOT keeping Dataflow up for replay backfills, why do teams mirror Pub/Sub into GCS Bronze (`Lambda` / `Kappa` hybrid) for multi-month replays?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Worker Thread Count & OOM in Python Dataflow',
        scenarioPrompt:
          'A Python Dataflow worker runs on `n2-standard-16` (16 vCPUs, 64 GB RAM). By default in Dataflow Runner v2 / Python SDK, multiple worker SDK harness processes launch (1 per vCPU). If each worker loads a **3 GB ML model** in `DoFn.setup()`, what happens?',
        options: [
          '16 Python SDK processes × 3 GB = 48 GB + OS + buffers -> OOM! Either share model memory via `beam.utils.shared.Shared` (threads sharing 1 model across `--number_of_worker_harness_threads`) OR use `Vertex AI` inference / larger high-mem VMs (`n2-highmem-8`).',
          'Dataflow loads only 1 copy globally across all VMs.',
          'Python shares heap memory across separate OS processes automatically.',
          'Models > 1 GB are rejected by Dataflow.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Because Python Dataflow spawns independent Python processes per core to bypass the GIL, a 3 GB object loaded in `DoFn.setup()` gets replicated 16 times on a 16-vCPU VM! Using `highmem` machine types, reducing threads/processes, or offloading heavy inference to RunInference / Vertex AI endpoints prevents OOM.',
          whyOptionsFail: [
            'Verified: per-core Python harness processes multiply large in-memory models by vCPU count unless shared/offloaded.',
            'Each worker process has isolated memory.',
            'Separate OS processes do not share Python objects.',
            'Any size works if VM RAM accommodates.',
          ],
          interviewerFollowUp:
            'How does **Beam `RunInference`** solve model sharing and dynamic batching natively in Python ML pipelines?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Dataflow Prime Vertical Autoscaling',
        scenarioPrompt:
          'Some stages in your streaming Dataflow job need 8 GB/worker while one heavy window stage spikes to 40 GB/worker. With standard Dataflow you’d over-provision `highmem` VMs for all workers. What Dataflow mode auto-right-sizes CPU & memory per stage (`Right Fitting`)?',
        options: [
          '**Dataflow Prime**—provides Vertical Autoscaling (automatically upgrading worker memory on OOM stages) + **Right Fitting** (matching heterogeneous worker pools per pipeline stage!).',
          'Dataflow Classic Legacy Runner.',
          'Cloud Functions.',
          'Preemptible single-core f1-micro VMs.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Dataflow Prime replaces manual VM machine-type guessing with Right Fitting (heterogeneous per-stage resource pools) and Vertical Autoscaling (dynamically increasing worker RAM on OOM detection).',
          whyOptionsFail: [
            'Verified: Dataflow Prime delivers Right Fitting + Vertical Autoscaling per stage.',
            'Classic runner fixes one machine type globally for the entire job.',
            'Serverless short functions, not Dataflow.',
            'Tiny VMs OOM immediately.',
          ],
          interviewerFollowUp:
            'What billing model change happens when switching from standard Dataflow VMs to **Dataflow Prime** (DCUs vs GCE vCPU/RAM)?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Batch vs Streaming Beam Unified Code',
        scenarioPrompt:
          'Why did Google invent Apache Beam’s unified programming model rather than maintaining separate batch and streaming APIs?',
        options: [
          'Because the exact same pipeline transform graph (e.g., `FixedWindows` + `Combine.perKey` + BigQuery sink) runs identically over bounded historical GCS backfills **and** unbounded real-time Pub/Sub streams—preventing batch/streaming business-logic divergence.',
          'Because Beam only runs batch jobs.',
          'Because Beam forbids SQL inside pipelines.',
          'Because Beam eliminates the need for Pub/Sub.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Before Beam, teams wrote Spark/MapReduce for batch and Storm/custom workers for streaming—inevitably drifting in business metrics! Beam unifies bounded and unbounded data under event-time windows + watermarks so one codebase handles real-time and 2-year historical backfills identically.',
          whyOptionsFail: [
            'Verified: unified batch + streaming code prevents metric divergence between real-time and backfills.',
            'Beam runs both batch and streaming.',
            'Beam SQL supports SQL transforms.',
            'Pub/Sub remains the streaming transport.',
          ],
          interviewerFollowUp:
            'In practice, why does an engineer still pass `--streaming` vs batch flags (`Batch Load` vs `Storage Write API`) when writing to BigQuery inside the same Beam pipeline?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'BigQueryIO Storage Write Auto-Sharding vs Dynamic Destinations',
        scenarioPrompt:
          'You write a Dataflow streaming pipeline using `WriteToBigQuery` with `method="STORAGE_WRITE_API"` into **500 dynamically routed tenant tables**. Without careful stream sizing, you hit BigQuery Storage Write concurrent connection limits or high latency! What Beam/BigQueryIO flag bounds connections safely?',
        options: [
          'Configure `with_auto_sharding` / `num_storage_api_streams` appropriately (keeping stream count bounded per worker/destination) or write to **one partitioned/clustered multi-tenant table** (clustered by `tenant_id`) instead of 500 separate physical tables!',
          'Create 500 separate Dataflow jobs.',
          'Switch to `method="FILE_LOADS"` with `triggering_frequency=1` second.',
          'Disable SSL on BigQuery gRPC.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Each Storage Write API stream opens gRPC state per worker × destination table. Routing 500+ dynamic tables fragments batches into tiny streams and risks quota limits—either consolidating into a single `PARTITION BY day CLUSTER BY tenant_id` table (with Row Access Policies!) or bounding `num_storage_api_streams` scales cleanly.',
          whyOptionsFail: [
            'Verified: consolidating into partitioned/clustered multi-tenant tables or tuning `num_storage_api_streams` prevents stream fragmentation.',
            '500 Dataflow jobs costs 50x more.',
            '1-second `FILE_LOADS` hits BigQuery’s 1,500 load-jobs/table/day hard quota in 25 minutes!',
            'Security breach and unsupported.',
          ],
          interviewerFollowUp:
            'Look closely at the `FILE_LOADS` choice: what IS BigQuery’s exact daily limit on standard Batch Load Jobs (`FILE_LOADS`) per table per day if someone triggers micro-batch `FILE_LOADS` every 30 seconds?',
        },
      },
    ],
  }),
];
