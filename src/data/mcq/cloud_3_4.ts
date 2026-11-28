import { McqSet } from '../../types/platform';
import { buildMcqSet } from './helpers';

export const CLOUD_SETS_3_4: McqSet[] = [
  buildMcqSet({
    id: 'mcq-cloud-03',
    setNumber: 15,
    trackId: 'cloud',
    trackSetIndex: 3,
    title: 'Multi-Cloud Parity: AWS & Azure Data Engineering Stacks',
    focusSummary: 'AWS S3/Glue/EMR/Redshift/Kinesis/Athena vs Azure ADLS Gen2/Fabric/Synapse/Event Hubs vs GCP equivalents and cross-cloud design pitfalls.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Maps GCP Data Engineering patterns directly onto AWS and Azure services so you nail multi-cloud consulting interviews.',
        explanation:
          'Google Cloud Consulting Data Engineers constantly migrate clients *from* AWS or Azure onto GCP—or operate hybrid multi-cloud architectures. Interviewers ask you to translate workloads fluently: e.g., Kinesis -> Pub/Sub, Glue/EMR -> Dataproc/BigLake, Redshift -> BigQuery, Azure Event Hubs/ADLS Gen2 -> Pub/Sub/GCS, and spot cloud-specific gotchas like S3 prefix throttling, Redshift distribution keys, or Azure Event Hubs consumer partitions.',
        keyTerms: [
          {
            term: 'AWS Glue Data Catalog & Lake Formation',
            definition: 'AWS’s Hive-compatible central metadata catalog paired with Lake Formation for fine-grained column/row RBAC over S3 Parquet/Iceberg.',
          },
          {
            term: 'Redshift DISTKEY & SORTKEY',
            definition: 'Redshift allocates compute nodes statically: `DISTKEY` co-locates joined rows across nodes without network shuffle, while `SORTKEY` enables zone-map block pruning.',
          },
          {
            term: 'Azure ADLS Gen2 (Hierarchical Namespace)',
            definition: 'Blob Storage upgraded with a true atomic directory hierarchy (`O(1)` atomic directory renames), eliminating legacy S3-style `O(N)` copy-and-delete renames.',
          },
          {
            term: 'Kinesis Shards & Event Hubs Partitions',
            definition: 'Ordered streaming partitions with hard per-shard throughput limits (e.g., Kinesis 1 MB/s write, 2 MB/s read per shard), requiring partition-key distribution to avoid hot-shard throttling.',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Shows how migrating a skewed Redshift/AWS pipeline maps cleanly to BigQuery/GCP concepts.',
        title: 'Translating an AWS Redshift + Glue + Kinesis Stack to GCP',
        input: 'Client runs Kinesis Data Streams (20 shards) -> Glue Streaming Spark -> S3 Parquet -> Redshift (`DISTKEY user_id`, `SORTKEY event_ts`).',
        transformation:
          'Map Kinesis -> Pub/Sub (no manual shard splitting!), Glue Spark -> Dataflow or Dataproc Serverless, S3 -> GCS + BigLake Iceberg, Redshift `DISTKEY`/`SORTKEY` -> BigQuery `PARTITION BY DATE(event_ts) CLUSTER BY user_id` (serverless slots, no node sizing!).',
        output: 'Eliminates Kinesis shard re-balancing and Redshift vacuum/resize maintenance while preserving pruning.',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Gives crisp architectural translation rules across GCP, AWS, and Azure.',
        steps: [
          {
            stepTitle: 'Step 1: Know Storage & Format Parity (S3 / ADLS Gen2 / GCS)',
            detail: 'Note S3 & GCS are flat object stores (use prefix partitioning / Parquet / Iceberg atomic manifests), whereas ADLS Gen2 Hierarchical Namespace enables O(1) directory renames.',
          },
          {
            stepTitle: 'Step 2: Translate Compute & Serverless Spark (EMR/Glue -> Dataproc Serverless; Synapse/Fabric -> BigQuery/Dataproc)',
            detail: 'Use Dataproc Serverless (Spark batches without managing YARN clusters) or BigQuery Spark stored procedures when migrating PySpark from AWS Glue/EMR.',
          },
          {
            stepTitle: 'Step 3: Fix Cloud-Specific Bottlenecks During Assessment',
            detail: 'Check Kinesis `ProvisionedThroughputExceededException` (hot partition keys), Redshift un-vacuumed `VACUUM`/`ANALYZE` bloat, Athena small-files scans, and Azure Event Hubs partition limits.',
          },
          {
            stepTitle: 'Step 4: Minimize Cross-Cloud Egress Before Moving Bytes',
            detail: 'Use BigQuery Omni or S3-to-GCS Storage Transfer Service with compression (Parquet/Zstd) and filter dead data before cross-cloud transfer.',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Equips you with rapid cross-cloud architectural instincts when interviewing with multi-cloud enterprise clients.',
        clarifyingChecks: [
          'Is the target state full migration to GCP or permanent multi-cloud coexistence?',
          'Does AWS/Azure legacy code rely on Spark/PySpark (Dataproc Serverless) or pure SQL (BigQuery Migration Service SQL translator)?',
          'Are there strict regional egress or VPC peering / Cloud Interconnect bandwidth constraints?',
        ],
        baselineToOptimal:
          'Baseline lifts-and-shifts persistent 24/7 EMR/Redshift VMs onto GCE VMs (keeping all operational toil). Optimal modernizes onto serverless BigQuery + Dataflow + Dataproc Serverless + Storage Transfer Service.',
        commonTraps: [
          'Assuming AWS S3 directory `rename` is atomic (like HDFS or ADLS Gen2)—on S3/GCS, renaming a folder with 10,000 Parquet files executes 10,000 slow copy+deletes unless using Iceberg/Delta!',
          'Leaving a Redshift table on `DISTSTYLE EVEN` when two 5 TB tables join every hour on `order_id` (`DISTKEY(order_id)`).',
          'Forgetting AWS Kinesis per-shard limit (`1,000` records/s or `1 MB/s` in) and using `country="US"` as the Kinesis partition key!',
        ],
      },
    },
    items: [
      {
        difficulty: 'Medium',
        conceptTag: 'AWS Kinesis Hot Shard Throttling',
        scenarioPrompt:
          'An AWS Kinesis stream has 50 shards (`50 MB/s` total capacity), yet at only `3 MB/s` total traffic producers throw `ProvisionedThroughputExceededException`! Inspecting producer code shows `PartitionKey=country_code` where 85% of traffic is `"US"`. Why?',
        options: [
          'Kinesis limits each individual shard to **1 MB/s (or 1,000 records/s)** write throughput! Hashing `"US"` pins 85% of traffic onto 1 shard (`2.55 MB/s > 1 MB/s`). Fix by switching `PartitionKey` to high-cardinality `user_id`/`uuid` (or migrating to serverless Pub/Sub!).',
          'Kinesis streams cap at 2 MB/s total across all 50 shards.',
          'Kinesis drops all JSON records containing `"US"`.',
          'Switching to `PartitionKey="ALL"` fixes it.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Each Kinesis shard enforces a strict 1 MB/s / 1,000 PUTs/sec ceiling. A low-cardinality partition key (`"US"`) concentrates load onto one shard while 49 shards sit idle. High-cardinality random/entity keys balance load across all 50 shards.',
          whyOptionsFail: [
            'Verified: low-cardinality partition keys exceed the 1 MB/s per-shard ceiling.',
            'Total capacity scales linearly (`50 * 1 = 50 MB/s`) when keys distribute evenly.',
            'Kinesis hashes any UTF-8 key transparently.',
            'Single constant key pins 100% onto 1 shard!',
          ],
          interviewerFollowUp:
            'How does **Google Cloud Pub/Sub** eliminate this manual shard-count calculation completely unless ordering keys are explicitly turned on?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Redshift DISTKEY / SORTKEY vs BigQuery',
        scenarioPrompt:
          'Migrating a client off AWS Redshift to BigQuery: in Redshift they manually tuned `DISTKEY(order_id)` and `COMPOUND SORTKEY(order_date, tenant_id)` plus nightly `VACUUM` + `ANALYZE`. What is the direct BigQuery equivalent?',
        options: [
          'No `DISTKEY` or `VACUUM` needed: use `PARTITION BY order_date CLUSTER BY tenant_id, order_id`—BigQuery decouples compute/storage and performs automatic background re-clustering without manual `VACUUM`!',
          'You must run `VACUUM FULL` in BigQuery every night.',
          'Create `DISTKEY` inside BigQuery DDL.',
          'Use `ORDER BY` inside BigQuery `CREATE TABLE` without partitioning.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'BigQuery separates compute slots from Colossus storage (no static node-local `DISTKEY` needed!) and automatically runs background re-clustering/compaction, replacing Redshift `SORTKEY` + `VACUUM` maintenance with `PARTITION BY` + `CLUSTER BY`.',
          whyOptionsFail: [
            'Verified: BigQuery `PARTITION BY` + `CLUSTER BY` replaces Redshift `SORTKEY`/`DISTKEY`/`VACUUM` with zero maintenance.',
            'BigQuery has no `VACUUM` command.',
            '`DISTKEY` is Redshift-specific syntax.',
            'Unpartitioned `CREATE TABLE ... ORDER BY` loses automatic background re-clustering and partition pruning.',
          ],
          interviewerFollowUp:
            'When translating Redshift `VARCHAR(MAX)` / `DISTSTYLE ALL` (for small 5 MB lookup dimensions) to BigQuery, what changes?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'AWS Glue vs Dataproc Serverless',
        scenarioPrompt:
          'A client runs 200 AWS Glue PySpark ETL jobs daily (`G.1X`/`G.2X` serverless Spark without managing EC2 clusters) and wants equivalent serverless Spark on GCP without managing long-lived Hadoop YARN clusters. What GCP service matches?',
        options: [
          '**Dataproc Serverless** (`gcloud dataproc batches submit pyspark`)—runs PySpark/Spark workloads on auto-provisioned serverless compute billed per batch with zero cluster management.',
          'Cloud Functions (2nd Gen) running distributed PySpark across 50 nodes.',
          'Cloud Spanner.',
          'App Engine Standard.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Dataproc Serverless (and BigQuery Spark stored procedures) is GCP’s direct serverless counterpart to AWS Glue Spark—autoprovisioning Spark executors per job and shutting down immediately when finished.',
          whyOptionsFail: [
            'Verified: Dataproc Serverless runs Spark batches without managing persistent clusters.',
            'Cloud Functions are single-container stateless functions, not distributed Spark executors.',
            'OLTP relational DB.',
            'Web app runtime.',
          ],
          interviewerFollowUp:
            'When might you still choose a **long-lived Dataproc on GCE cluster** (with autoscaling secondary workers) over **Dataproc Serverless**?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'S3/GCS Atomic Rename Myth vs ADLS Gen2',
        scenarioPrompt:
          'A Spark pipeline migrated from on-prem HDFS (and Azure ADLS Gen2 with Hierarchical Namespace) onto **AWS S3 / GCS** suddenly spends **45 minutes** in the final `"Commit"` phase of writing 20,000 Parquet files! Why?',
        options: [
          'HDFS and ADLS Gen2 HNS support `O(1)` atomic metadata directory renames, whereas S3 and GCS are flat object stores where Spark’s legacy `FileOutputCommitter v1` performs `O(N)` `COPY + DELETE` operations across all 20,000 files! Fix with S3A Magic Committer / GCS direct committers or **Iceberg / Delta Lake** atomic metadata commits.',
          'S3 charges a 45-minute security hold on Parquet files.',
          'GCS blocks writing more than 100 Parquet files.',
          'HDFS cannot store Parquet.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'On flat object stores (S3/GCS), renaming `/_temporary/part-*.parquet` into the final folder triggers 20,000 remote `COPY` + `DELETE` HTTP calls! Using Iceberg/Delta atomic JSON/Avro manifests or cloud-native direct/magic committers eliminates directory-rename stalls and partial-write hazards.',
          whyOptionsFail: [
            'Verified: flat object stores lack `O(1)` folder rename; Iceberg/Delta or Magic Committers solve the slow commit bottleneck.',
            'No 45-minute hold exists.',
            'GCS scales to billions of objects.',
            'HDFS stores Parquet natively.',
          ],
          interviewerFollowUp:
            'Why is using Spark’s old `FileOutputCommitter algorithm.version = 2` (which writes straight to destination early) dangerous on S3/GCS if a task crashes halfway through?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'AWS Athena / BigQuery Scan Cost Parallelism',
        scenarioPrompt:
          'Both **AWS Athena** and **BigQuery On-Demand** bill per TB scanned (`$5–$6.25/TB`). An analyst converts a 1 TB uncompressed CSV table in S3 to **Snappy Parquet** partitioned by `dt`, cutting Athena scan cost by 92%. Why?',
        options: [
          'Athena bills based on physical compressed bytes actually read from S3: Parquet compression (~4–5x) + column projection (reading 3 of 50 columns) + Hive `dt` partition pruning shrinks S3 bytes read from 1 TB down to ~80 GB!',
          'Athena never bills queries against Parquet files.',
          'Snappy deletes 92% of rows automatically.',
          'S3 Glacier runs Athena queries for free.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Converting raw CSV -> partitioned Snappy/Zstd Parquet yields massive multiplicative savings in Athena (and BigQuery External/BigLake tables): partition pruning skips old dates, columnar projection reads only referenced columns, and Snappy/Zstd cuts byte size 4–8x.',
          whyOptionsFail: [
            'Verified: compression + column projection + partition pruning stack multiplicatively on S3/GCS scan bills.',
            'Athena bills per compressed byte read (min 10 MB/query).',
            'Lossless compression preserves 100% of rows.',
            'Athena cannot query un-restored Glacier objects.',
          ],
          interviewerFollowUp:
            'Wait: notice a subtle difference! In **Athena**, compressing a column 5x lowers your *Athena query scan bill* 5x; in **Native BigQuery On-Demand**, does Snappy vs Zstd compression change your `total_bytes_billed` query cost?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Azure Event Hubs Kafka-Compatible Ingestion',
        scenarioPrompt:
          'A retail client currently streams POS events on **Azure** into **Event Hubs** (with Spark Structured Streaming using the Kafka protocol endpoint) and plans to replicate to **GCP**. What Azure Event Hubs detail catches engineers off-guard compared to GCP Pub/Sub?',
        options: [
          'Event Hubs pre-allocates fixed **Partitions (1–32 on Standard)** and **Throughput Units (TUs)**—scaling consumer parallelism above the partition count does nothing—whereas GCP Pub/Sub scales subscriber throughput dynamically without fixed partition caps (unless ordering keys are used).',
          'Event Hubs only supports FTP uploads.',
          'Azure Event Hubs requires HDFS on every client.',
          'Pub/Sub caps topics at 32 subscribers.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Like Kafka, Azure Event Hubs ties consumer parallelism directly to fixed partition counts (requiring Dedicated/Premium or careful upfront partition sizing, since Standard tier maxes out at 32 partitions and can’t easily shrink!). Pub/Sub scales horizontally without manual partition management.',
          whyOptionsFail: [
            'Verified: Event Hubs ties parallelism to fixed partition counts & TUs, unlike partitionless Pub/Sub scaling.',
            'Event Hubs supports AMQP, HTTPS, and Kafka endpoints.',
            'No HDFS needed.',
            'Pub/Sub supports up to 10,000 subscriptions per topic.',
          ],
          interviewerFollowUp:
            'If a client migrating from Azure Event Hubs to GCP *still* runs existing **Kafka-protocol Spark/Flink consumers** they cannot rewrite immediately, what managed GCP service exposes a native Kafka endpoint?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'AWS Step Functions vs Cloud Workflows / Composer',
        scenarioPrompt:
          'You translate an AWS orchestration stack: long-running ETL DAGs with complex SLA backfills ran in **MWAA (Managed Airflow)** while fast microservice/serverless event chains (`Lambda -> Glue -> SNS`) ran in **AWS Step Functions**. What are the exact GCP counterparts?',
        options: [
          'MWAA -> **Cloud Composer** (Managed Airflow); AWS Step Functions -> **Cloud Workflows** (serverless event/API state-machine orchestration).',
          'MWAA -> Cloud Spanner; Step Functions -> Dataproc.',
          'MWAA -> Pub/Sub; Step Functions -> Bigtable.',
          'Both map only to Compute Engine cron.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Cloud Composer is GCP’s managed Apache Airflow (matching AWS MWAA), while Cloud Workflows orchestrates serverless API/service calls (Cloud Run, BigQuery jobs, Dataproc Batches) with near-zero idle cost just like AWS Step Functions.',
          whyOptionsFail: [
            'Verified: MWAA <-> Cloud Composer; Step Functions <-> Cloud Workflows.',
            'Wrong categories (OLTP DB / Spark).',
            'Pub/Sub is messaging; Bigtable is NoSQL.',
            'Cron lacks DAG dependencies and retry state machines.',
          ],
          interviewerFollowUp:
            'When an orchestrator needs **time-partitioned data backfills** (`--start 2025-01-01 --end 2025-12-31`, catchup, sensors), why does **Cloud Composer** beat **Cloud Workflows**?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Cross-Cloud Egress Economics (AWS/Azure -> GCP)',
        scenarioPrompt:
          'A client needs to move **500 TB** of raw historical CSV logs from AWS S3 (`us-east-1`) to GCP GCS (`us-central1`) for a one-time BigQuery migration. Moving 500 TB raw over the internet incurs ~$45,000 in AWS egress fees (`$0.09/GB`) and takes weeks! How do you cut egress cost by ~80%+?',
        options: [
          'First compress/convert raw CSV -> **Zstd Parquet** *inside AWS* (shrinking 500 TB -> ~70 TB) and prune unnecessary legacy columns/expired years, then transfer via **Storage Transfer Service** (or AWS Direct Connect / Cloud Interconnect Partner if recurring)!',
          'Transfer uncompressed CSV via a single laptop over Wi-Fi.',
          'Base64-encode the CSV files in S3 before copying.',
          'Split into 500 million 1 KB files first.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Because AWS bills egress per **physical GB leaving AWS**, compressing & pruning expired/unused columns *in-region on AWS* before transfer cuts egress fees 5–8x immediately, and **Cloud Interconnect / Direct Connect** drops recurring per-GB egress tariffs further (~$0.02/GB).',
          whyOptionsFail: [
            'Verified: in-region Zstd/Parquet compaction + dead-data pruning before Storage Transfer Service slashes cross-cloud egress costs.',
            'Impossible throughput and still bills $0.09/GB.',
            'Base64 *expands* data size by +33%!',
            'Explodes HTTP request fees (Class A/B API calls) while saving zero egress GB.',
          ],
          interviewerFollowUp:
            'Does **GCP Storage Transfer Service** support S3-to-GCS transfers natively with incremental manifest sync and checksum verification?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Azure Fabric / Synapse Dedicated vs BigQuery',
        scenarioPrompt:
          'A client on Azure Synapse Dedicated SQL Pools (formerly SQL DW) complains that concurrency drops above 32–128 concurrent BI queries and resizing DWUs locks the warehouse for minutes. Why does moving to **BigQuery** (or **Snowflake**) solve this immediately?',
        options: [
          'Legacy Synapse Dedicated Pools tie fixed 60-distribution storage shards to fixed compute DWUs (requiring disruptive pause/scale pauses and strict concurrency slot queues), whereas BigQuery decouples Colossus storage from elastic Dremel compute slots with seamless concurrency.',
          'BigQuery caps BI queries at 10 concurrent users.',
          'Synapse Dedicated Pools store everything in Redis.',
          'BigQuery automatically rewrites T-SQL stored procedures without translation.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Synapse Dedicated SQL Pool (like classic Redshift) uses fixed 60-distribution shared-nothing SMP shards where scaling DWUs triggers data/cache redistribution pauses and strict concurrency limits. BigQuery’s disaggregated stateless Dremel workers scale concurrency effortlessly (and BigQuery Migration Service translates T-SQL -> GoogleSQL!).',
          whyOptionsFail: [
            'Verified: disaggregated compute/storage eliminates fixed-shard scaling pauses and concurrency bottlenecks.',
            'BigQuery scales to thousands of concurrent queries via reservations/slots.',
            'Synapse uses Azure storage + SQL Server MPP nodes.',
            'T-SQL must be translated (automated via BigQuery Interactive/Batch SQL Translator).',
          ],
          interviewerFollowUp:
            'If the client stays partially on Azure Fabric OneLake (Delta Parquet) alongside GCP, how does open-format **Delta / Iceberg** avoid vendor lock-in?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'S3/GCS Eventual Consistency Myth vs Strong Consistency',
        scenarioPrompt:
          'Senior engineers sometimes quote an old S3 caveat: `"Wait 30 seconds after writing a Parquet file to S3 before listing it, or S3 LIST might miss the new file!"` Is that still true today on AWS S3 and Google Cloud Storage?',
        options: [
          'No—both **GCS** (since launch) and **AWS S3** (since Dec 2020) provide **strong read-after-write and LIST consistency** for all PUTs, overwrites, and DELETEs.',
          'Yes—both S3 and GCS still suffer 5-minute LIST eventual consistency.',
          'Only GCS is eventually consistent; S3 is strongly consistent.',
          'Strong consistency only applies to `.csv` files.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'GCS always offered strong global consistency; AWS S3 upgraded to strong read-after-write consistency for all GET/PUT/LIST/DELETE operations in December 2020—eliminating legacy S3Guard DynamoDB workarounds in Spark/EMR.',
          whyOptionsFail: [
            'Verified: both S3 (since Dec 2020) and GCS provide strong read-after-write and LIST consistency.',
            'Legacy pre-2020 S3 knowledge—now strong.',
            'Both are strongly consistent.',
            'Applies to all objects regardless of format.',
          ],
          interviewerFollowUp:
            'Even with strong S3/GCS single-object consistency, why do you **still** need **Apache Iceberg or Delta Lake** when writing a 500-file partition transaction?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'AWS DynamoDB / Bigtable Hot Partition Key',
        scenarioPrompt:
          'You design a low-latency (<10ms) real-time feature store in **GCP Cloud Bigtable** (or **AWS DynamoDB**). Using `timestamp` (`2026-03-31T14:00:00Z`) as the leading row key causes massive CPU hotspotting on one single tablet/node! Why?',
        options: [
          'Monotonically increasing keys (`timestamp`, auto-increment `id`) route **100% of current writes** to the very last lexicographical tablet/node! Design composite row keys starting with high-cardinality/hashed prefix: e.g. `reversed_user_id#reverse_timestamp` (or `salted_hash#ts`).',
          'Bigtable doesn’t support timestamps inside row keys.',
          'DynamoDB rejects keys containing colons `:`.',
          'Hotspotting happens only on reads, never writes.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Both Bigtable (lexicographically range-partitioned tablets) and ordered-key KV stores hotspot severely on monotonic leading timestamps because all current traffic hits the trailing tablet. Prefixing with `tenant#reversed_id#reverse_ts` spreads writes evenly across all cluster nodes while keeping recent scans contiguous per user!',
          whyOptionsFail: [
            'Verified: monotonic leading keys hotspot the tail tablet; prefix with high-cardinality entity/hash + reverse timestamp.',
            'Timestamps work great as the *suffix* of a Bigtable row key.',
            'Colons/hashes are standard Bigtable/DynamoDB delimiters.',
            'Write hotspotting is the #1 Bigtable anti-pattern.',
          ],
          interviewerFollowUp:
            'Why do Bigtable engineers often store `MAX_INT - epoch_ms` (`reverse_timestamp`) right after `user_id#`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Cloud SQL Read Replicas vs BigQuery Federated Queries',
        scenarioPrompt:
          'An analytics team runs heavy 10-minute `GROUP BY` BI queries via BigQuery `EXTERNAL_QUERY()` straight against the live production **Cloud SQL Postgres** primary database. Checkout latency on the customer app spikes! How do you isolate OLTP from OLAP?',
        options: [
          'At minimum, point `EXTERNAL_QUERY` at a dedicated **Read Replica** for low-volume point lookups—and for real analytics, replicate CDC via **Datastream** (or Debezium) straight into **BigQuery** so analytical queries never touch Cloud SQL.',
          'Run `EXTERNAL_QUERY` faster by adding `LIMIT 1000000`.',
          'Upgrade Cloud SQL from SSD to HDD.',
          'Run BigQuery `SELECT *` every 10 seconds against Cloud SQL primary.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'BigQuery `EXTERNAL_QUERY()` pushes SQL directly onto Cloud SQL’s Postgres CPU/RAM/IOPS! Heavy OLAP scans starve live OLTP checkout transactions. Offloading via **GCP Datastream** (serverless CDC into BigQuery) isolates OLTP completely and unlocks columnar analytics.',
          whyOptionsFail: [
            'Verified: offload OLAP to BigQuery via **Datastream CDC** (or at least a Read Replica for tiny lookups).',
            'Still executes the query on Cloud SQL primary.',
            'HDD collapses OLTP IOPS.',
            'Worsens OLTP contention dramatically.',
          ],
          interviewerFollowUp:
            'How does **AlloyDB for PostgreSQL** (GCP) combine transactional Postgres with an in-memory **columnar engine** for HTAP workloads?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Cross-Cloud Identity Federation (Workload Identity)',
        scenarioPrompt:
          'A Dataproc Spark job on AWS (or GitHub Actions / Azure VM) needs to read a **GCP GCS bucket / BigQuery** table. Management forbids exporting long-lived static GCP Service Account JSON key files (`credentials.json`)! How do you authenticate securely?',
        options: [
          'Configure **Workload Identity Federation (OIDC / AWS IAM)**—letting the external AWS IAM Role / Azure Managed Identity / GitHub OIDC token exchange directly for short-lived GCP STS access tokens with zero static JSON key files!',
          'Base64-encode the Service Account JSON key inside an environment variable.',
          'Make the GCS bucket `allUsers` public.',
          'Email the JSON key via Slack.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Long-lived Service Account JSON keys are the #1 GCP credential leak risk. Workload Identity Federation exchanges native AWS IAM / Azure Entra / OIDC identities for short-lived GCP tokens automatically via Google STS.',
          whyOptionsFail: [
            'Verified: Workload Identity Federation eliminates static downloadable JSON key files across AWS, Azure, and CI/CD.',
            'Static JSON keys in env vars are still long-lived secrets.',
            'Exposes private data to the entire internet!',
            'Major security breach.',
          ],
          interviewerFollowUp:
            'Inside GCP itself (GKE / Cloud Run / GCE), what removes the need for JSON keys completely?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Cloud Spanner vs Bigtable vs Cloud SQL Selection',
        scenarioPrompt:
          'A global payments ledger needs **strict external consistency (ACID transactions across continents)**, horizontal write scaling (`100k+ writes/sec`), and relational SQL (`99.999%` SLA). Which GCP database fits?',
        options: [
          '**Cloud Spanner**—the only globally distributed, strongly consistent ACID relational SQL database with automatic horizontal sharding and five-nines availability.',
          'Cloud Bigtable (eventually consistent across clusters, single-row atomicity only, NoSQL).',
          'BigQuery (OLAP warehouse, not sub-10ms OLTP ledger).',
          'Cloud SQL (single-region primary limits global write scale).',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Cloud Spanner uses TrueTime atomic/GPS clocks to guarantee global external consistency, multi-row ACID transactions, SQL, and horizontal scaling across regions.',
          whyOptionsFail: [
            'Verified: Cloud Spanner delivers global horizontal SQL + ACID transactions + 99.999% SLA.',
            'Bigtable lacks multi-row ACID transactions and SQL joins.',
            'BigQuery is columnar OLAP, not low-latency transactional OLTP.',
            'Cloud SQL primary is bound to a single region/machine vertical limit.',
          ],
          interviewerFollowUp:
            'When designing a Cloud Spanner primary key, why is an auto-incrementing sequential integer (`1, 2, 3, ...`) just as fatal an anti-pattern as in Bigtable (and what `UUIDv4` / bit-reversed sequence fixes it)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'AWS Glue Catalog vs Dataplex / BigLake Metastore',
        scenarioPrompt:
          'On AWS, all Spark/Athena/Presto engines discover Parquet/Iceberg schemas from **AWS Glue Data Catalog**. When building an open lakehouse on GCP (`BigQuery` + `Dataproc` + `Iceberg`), what is GCP’s unified metadata catalog equivalent?',
        options: [
          '**BigLake Metastore** (and **Dataproc Metastore / Dataplex**) — offering a unified Iceberg/Hive catalog shared across BigQuery, Dataproc Spark, and open-source engines with centralized Dataplex governance.',
          'Cloud DNS.',
          'Secret Manager.',
          'Cloud Armor.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'BigLake Metastore + Dataplex provide centralized Iceberg/Hive table discovery, schema management, lineage, and fine-grained governance across BigQuery and Dataproc Spark—analogous to AWS Glue Catalog + Lake Formation.',
          whyOptionsFail: [
            'Verified: BigLake Metastore + Dataplex unify table metadata and governance across BigQuery and Spark.',
            'DNS resolution service.',
            'Secret storage service.',
            'DDoS/WAF protection.',
          ],
          interviewerFollowUp:
            'How does **Dataplex Auto-Discovery** simplify registering 10,000 partitioned Parquet folders sitting in a legacy GCS bucket?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'AWS Lambda / Cloud Functions vs Cloud Run Jobs',
        scenarioPrompt:
          'You migrate a heavy Python ingestion script from AWS Lambda (capped at 15 min timeout & 10 GB RAM) that occasionally needs 45 minutes to backfill a month of SFTP files. On GCP, why should you deploy it on **Cloud Run Jobs** rather than Cloud Functions?',
        options: [
          '**Cloud Run Jobs** natively run containerized batch scripts to completion (up to 24 hours / even 7 days depending on config, with up to 32 GB RAM & 8 vCPUs) with zero HTTP server boilerplate, whereas Cloud Functions target short HTTP/event bursts!',
          'Cloud Functions cannot import `pandas`.',
          'Cloud Run Jobs only run Java.',
          'Cloud Run Jobs cost $1,000/month minimum even at idle.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Cloud Run Jobs execute container tasks to completion (supporting hours of runtime, parallel array tasks `--tasks=50`, and custom binaries) and scale to zero at $0 idle cost—perfect for batch connectors exceeding short FaaS timeouts.',
          whyOptionsFail: [
            'Verified: Cloud Run Jobs handle long-running containerized ETL scripts cleanly with zero idle cost.',
            'Cloud Functions support pandas, just limited by timeout/packaging.',
            'Cloud Run Jobs run any Docker container (Python, Rust, Go, etc.).',
            'Pay-per-second only while executing; $0 at idle.',
          ],
          interviewerFollowUp:
            'How does Cloud Run Jobs’ `CLOUD_RUN_TASK_INDEX` env var let you fan out 100 parallel file-processing tasks with zero Airflow/Spark setup?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Preemptible / Spot VMs in Dataproc & Dataflow',
        scenarioPrompt:
          'To cut Dataproc Spark batch costs by 65%, you configure **Spot (Preemptible) Secondary Workers**. Your job crashes constantly with `FetchFailedException` because Spot nodes holding **shuffle map outputs** get preempted mid-stage! How do you use Spot VMs safely in Dataproc?',
        options: [
          'Keep **primary workers** (which host HDFS NameNode/DataNodes + stable shuffle/state) on standard on-demand VMs, enable **Enhanced Flexibility Mode (EFM)** / Primary-Worker shuffle (so shuffle outputs write only to stable primary workers or GCS/Shuffle Service), and use Spot VMs as stateless secondary compute!',
          'Put 100% of Spark workers AND Master node on Spot VMs.',
          'Disable Spark task retries (`maxFailures=1`).',
          'Turn off dynamic allocation.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Spot VMs save 60–91% on compute, *provided* ephemeral preemption never wipes out HDFS blocks or shuffle map files! Dataproc EFM isolates shuffle outputs onto non-preemptible primary workers (or remote shuffle storage), letting Spot secondary workers scale freely.',
          whyOptionsFail: [
            'Verified: stable Primary Workers + Dataproc EFM isolate shuffle/HDFS from Spot VM preemption.',
            'Preempting the Master node kills the entire cluster and all running jobs immediately!',
            'Lower retries guarantee job failure on any preemption.',
            'Dynamic allocation helps handle changing Spot capacity.',
          ],
          interviewerFollowUp:
            'What happens in **Dataflow** with `--flexrs_goal=COST_OPTIMIZED` (Flexible Resource Scheduling) for non-urgent batch jobs?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'AWS Redshift Serverless / Spectrum vs BigQuery Omni',
        scenarioPrompt:
          'A team queries cold S3 archive Parquet rarely via **Redshift Spectrum** vs moving everything into Redshift RA3 managed storage. Why does BigQuery handle "hot + cold" natively with less operational knob-turning?',
        options: [
          'BigQuery’s **Colossus Active vs 90-day Long-Term Storage** automatically drops cold unmutated partition storage costs by 50% without moving files to S3 or configuring separate Spectrum external schemas (while **BigLake** covers open Parquet/Iceberg on GCS).',
          'BigQuery automatically moves hot tables into AWS S3.',
          'Redshift Spectrum is free for all users.',
          'BigQuery cannot query tables older than 90 days.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'In BigQuery, older partitions in the exact same table seamlessly inherit 50% Long-Term Storage pricing after 90 days without changing SQL, schemas, or migrating between internal warehouse storage and external S3 tables.',
          whyOptionsFail: [
            'Verified: BigQuery Long-Term Storage drops unmutated partition storage 50% automatically without split hot/cold engines.',
            'BigQuery stores native tables in Google Colossus.',
            'Spectrum charges $5/TB scanned.',
            'BigQuery queries years of history seamlessly.',
          ],
          interviewerFollowUp:
            'When would you *still* archive 7-year-old raw audit logs out of BigQuery altogether into **GCS Archive**?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Multi-Cloud Private Connectivity (HA VPN vs Interconnect)',
        scenarioPrompt:
          'An enterprise bank transfers 15 TB/day of encrypted core-banking extracts from AWS `us-east-1` / on-prem DC into GCP `us-east4`. Security bans public internet transit and requires guaranteed low-jitter 20 Gbps bandwidth. What GCP networking product fits?',
        options: [
          '**Dedicated / Partner Cloud Interconnect** (with MACsec encryption / HA VPN over Interconnect) — giving private RFC 1918 connectivity, 10–200 Gbps capacity, SLA guarantees, and drastically discounted cloud egress tariffs.',
          'Public HTTPS signed URLs over Cloud NAT.',
          'Cloud CDN.',
          'External IP on a GCE bastion running `scp`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Cloud Interconnect provides dedicated physical private fiber (10–200 Gbps) between on-prem/colocation/AWS Direct Connect routers and Google’s edge, satisfying strict non-internet InfoSec mandates and reducing egress rates.',
          whyOptionsFail: [
            'Verified: Dedicated/Partner Cloud Interconnect delivers private high-bandwidth SLA connectivity with lower egress.',
            'Traverses public internet.',
            'CDN caches edge HTTP assets.',
            'Single bastion bottlenecks and uses public IPs.',
          ],
          interviewerFollowUp:
            'Even when traversing private **Cloud Interconnect**, why do regulated banks still layer TLS / IPsec (HA VPN over Interconnect or MACsec) on top?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'BigQuery Migration Service SQL Translation',
        scenarioPrompt:
          'You’re leading a consulting engagement migrating 4,500 legacy Teradata / Redshift / Hive SQL scripts to BigQuery GoogleSQL. Translating 4,500 scripts manually would take 9 months! Which GCP tool automates batch dialect translation and schema conversion?',
        options: [
          '**BigQuery Migration Service** (Interactive & Batch SQL Translator + Schema Assessment), converting Teradata/Redshift/Snowflake/Hive/Spark SQL scripts to GoogleSQL and flagging unsupported idioms automatically.',
          'Google Translate REST API.',
          'Manual regex replace of `NVL` -> `COALESCE`.',
          'Running Teradata inside Cloud Run.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'BigQuery Migration Service includes AST-based batch SQL translators (supporting Teradata BTEQ, Snowflake, Redshift, Hive, Oracle, Netezza, Spark SQL) plus automated data validation tooling (`Data Validation Tool` / DVT) to prove row-and-metric parity.',
          whyOptionsFail: [
            'Verified: BigQuery Migration Service + Data Validation Tool (DVT) automates AST SQL conversion and parity reconciliation.',
            'Natural-language translation corrupts SQL.',
            'Regex breaks on Teradata `QUALIFY` nuances, date arithmetic, `SEL`, and volatile tables.',
            'Teradata does not run in Cloud Run.',
          ],
          interviewerFollowUp:
            'After translating the 4,500 scripts, how do you **prove** to the bank’s CFO that BigQuery numbers match Teradata 100% down to the penny before decommissioning Teradata?',
        },
      },
    ],
  }),
  buildMcqSet({
    id: 'mcq-cloud-04',
    setNumber: 16,
    trackId: 'cloud',
    trackSetIndex: 4,
    title: 'Cloud Security: IAM, VPC-SC, CMEK & Zero-Downtime Migrations',
    focusSummary: 'VPC Service Controls data-exfiltration perimeters, CMEK vs Google-managed encryption, least-privilege IAM, and audit compliance.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Explains enterprise cloud security controls that stop stolen credentials or malicious SQL queries from leaking regulated data.',
        explanation:
          'In Banking, Healthcare, and Retail consulting engagements, passing unit tests isn’t enough—you have to pass InfoSec’s architecture review. Knowing **why IAM alone cannot stop exfiltration** (and how **VPC Service Controls**, **CMEK**, **Confidential Computing**, and **Cloud DLP / Column Masking** close those gaps) is essential for Google Cloud DE interviews.',
        keyTerms: [
          {
            term: 'VPC Service Controls (VPC-SC)',
            definition: 'A context-aware security perimeter around managed GCP services (BigQuery, GCS, Pub/Sub) that blocks data movement (`bq cp`, `EXPORT DATA`, `gsutil cp`) to *any* external personal/attacker GCP project—even if the caller holds valid IAM credentials!',
          },
          {
            term: 'CMEK (Customer-Managed Encryption Keys)',
            definition: 'Encryption keys stored in Cloud KMS (or Cloud HSM) owned and revocable by the customer, rather than opaque Google-managed default keys.',
          },
          {
            term: 'Least-Privilege Service Account',
            definition: 'Granting a pipeline SA strictly `roles/bigquery.dataEditor` on one specific dataset instead of project-wide `roles/editor` or `roles/owner`.',
          },
          {
            term: 'Shadow Validation / Dual-Write',
            definition: 'Running the new cloud pipeline in parallel with the legacy system and reconciling row hashes/metrics over days before cutting over readers.',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Demonstrates how VPC-SC stops an insider or leaked token from copying BigQuery tables out to a personal GCP project.',
        title: 'Blocking Data Exfiltration When an Analyst’s Laptop Token Is Compromised',
        input: 'Attacker steals an analyst’s OAuth token (has `bigquery.dataViewer` on `prod_pii`) and runs `CREATE TABLE attacker_proj.stolen.data AS SELECT * FROM corp_proj.prod_pii.users`.',
        transformation:
          'IAM says ALLOW (analyst has `dataViewer` on `corp_proj`, and attacker has `admin` on `attacker_proj`)! **VPC Service Controls** intercepts the API call at the perimeter boundary because `attacker_proj` is outside the corporate service perimeter and lacks an Egress Rule -> **DENY**!',
        output: 'Exfiltration blocked at the GCP API control plane despite valid IAM permissions.',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Provides a practical security & compliance checklist for GCP data platforms.',
        steps: [
          {
            stepTitle: 'Step 1: Wrap Sensitive Projects in VPC-SC Perimeters (Starting in Dry-Run Mode)',
            detail: 'Always enable VPC-SC in **Dry-Run Mode** first so Cloud Logging reveals legitimate cross-project/Dataflow/Composer ingress/egress dependencies before enforcing.',
          },
          {
            stepTitle: 'Step 2: Scope IAM Down to Dataset / Bucket / Topic Level (Never Project-Wide Editor)',
            detail: 'Bind `roles/bigquery.dataEditor` on the specific output dataset and `roles/bigquery.jobUser` on the compute project—separate compute project IAM from storage dataset IAM.',
          },
          {
            stepTitle: 'Step 3: Use CMEK + Key Rotation + Org Policy Constraints for Regulated Workloads',
            detail: 'Enforce `constraints/gcp.restrictNonCmekServices` and `constraints/storage.uniformBucketLevelAccess` at the Organization/Folder level.',
          },
          {
            stepTitle: 'Step 4: Tokenize/Mask PII Before Reaching Analytical Marts',
            detail: 'Use Cloud DLP / BigQuery Policy Tags + Dynamic Data Masking (or AEAD deterministic crypto functions) so engineers debug pipelines without ever seeing plaintext SSNs/Aadhaar/PAN.',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Prepares you for InfoSec & enterprise migration deep-dives in Cloud Architecture interviews.',
        clarifyingChecks: [
          'Is the threat model external network intrusion, compromised credentials/insider exfiltration, or regulatory key sovereignty (CMEK/EKM)?',
          'Do external SaaS tools (Looker, Fivetran, dbt Cloud) need scoped VPC-SC **Ingress Rules**?',
          'Are legacy on-prem PII rules (RBI, HIPAA, GDPR, DPDP) enforcing strict single-region residency?',
        ],
        baselineToOptimal:
          'Baseline uses `roles/editor` service accounts, public bucket checks only, and raw plaintext PII tables. Optimal uses per-resource least-privilege IAM, VPC-SC Dry-Run -> Enforced perimeters, CMEK keys, Uniform Bucket-Level Access, and Policy-Tag Dynamic Masking.',
        commonTraps: [
          'Enabling VPC-SC in **Enforced** mode directly in prod without Dry-Run testing—breaking Cloud Composer, BigQuery Omni, and BI connectors overnight!',
          'Giving a Dataflow worker SA `roles/bigquery.admin` instead of `dataEditor` on target dataset + `jobUser`.',
          'Using legacy GCS object ACLs instead of `Uniform Bucket-Level Access` (causing inconsistent hidden file permissions).',
        ],
      },
    },
    items: [
      {
        difficulty: 'Hard',
        conceptTag: 'VPC Service Controls vs IAM Exfiltration',
        scenarioPrompt:
          'A bank’s InfoSec team points out: *"Even if our analyst only has read-only `bigquery.dataViewer` on our project, couldn’t they run `EXPORT DATA` to their own personal Gmail GCP project’s GCS bucket and steal 10 TB of PII?"* Which GCP control explicitly blocks this cross-project exfiltration?',
        options: [
          'Enable Cloud Audit Logs (blocks exports automatically).',
          'Wrap the bank’s projects inside a **VPC Service Controls (VPC-SC) perimeter**—VPC-SC blocks API calls moving data across the perimeter boundary (e.g., `EXPORT DATA` or `bq cp` to an external personal project) even when the user holds valid IAM permissions!',
          'Enable CMEK encryption.',
          'Give the analyst `roles/viewer` instead of `bigquery.dataViewer`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'IAM answers *"Can user X read table A and write bucket B?"*—it cannot prevent reading A in `corp_proj` and writing B in `personal_proj`. **VPC Service Controls** enforces a context-aware API perimeter around managed services (BigQuery, GCS, Pub/Sub), blocking unauthorized cross-perimeter reads/exports completely.',
          whyOptionsFail: [
            'Audit logs record events after the fact; they don’t block them.',
            'Verified: VPC-SC blocks cross-perimeter data exfiltration even with valid IAM tokens.',
            'CMEK protects disks at rest; authorized API reads still decrypt transparently.',
            '`roles/viewer` grants read access across the entire project—even broader than `dataViewer`!',
          ],
          interviewerFollowUp:
            'Why must you ALWAYS roll out a new VPC-SC perimeter in **Dry-Run Mode** first before turning on Enforced Mode?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'CMEK Key Revocation & BigQuery Kill-Switch',
        scenarioPrompt:
          'A healthcare client requires cryptographic proof that **they** control data-at-rest decryption and can render all BigQuery & GCS data unreadable in an emergency—while keeping Cloud KMS keys in their own HSM or external key manager. What GCP pattern meets this?',
        options: [
          'Configure **CMEK (Customer-Managed Encryption Keys)**—or **Cloud EKM** (External Key Manager)—on the BigQuery dataset/tables and GCS buckets; revoking/destroying the KMS key immediately prevents BigQuery/GCS from decrypting data.',
          'Default Google-managed encryption already allows customer key revocation.',
          'Store plaintext Parquet in a private VPC.',
          'Zip files with a hardcoded password in Python.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'While GCP encrypts everything at rest by default using Google-managed keys, **CMEK** (Cloud KMS / Cloud HSM) and **Cloud EKM** put key lifecycle, rotation, IAM usage audit logs, and emergency key-revocation strictly in the customer’s hands.',
          whyOptionsFail: [
            'Verified: CMEK/EKM gives customer-controlled key lifecycle, auditability, and cryptographic kill-switch.',
            'Customers cannot revoke or rotate Google-managed internal keys.',
            'Private VPCs protect network transit, not cryptographic storage control.',
            'Insecure and breaks BigQuery columnar querying.',
          ],
          interviewerFollowUp:
            'Important gotcha: if you enable CMEK on a BigQuery table and then accidentally **disable/destroy** that KMS key, what happens to your **Time Travel** snapshots too?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Least Privilege: dataEditor vs jobUser Separation',
        scenarioPrompt:
          'Your Dataflow / Airflow service account only needs to read from `raw_bronze` dataset, write to `curated_silver` dataset, and run BigQuery jobs in `compute_project`. Assigning `roles/bigquery.admin` at project level fails security audit. What minimal IAM roles follow least privilege?',
        options: [
          'Grant `roles/bigquery.jobUser` at the `compute_project` level (to submit queries), `roles/bigquery.dataViewer` ONLY on `raw_bronze`, and `roles/bigquery.dataEditor` ONLY on `curated_silver`.',
          'Grant `roles/owner` for 30 days.',
          'Grant `roles/bigquery.dataOwner` on the whole project.',
          'Use a single personal developer Gmail account in Airflow.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`jobUser` grants permission to run jobs/consume slots without reading/mutating any tables; scoping `dataViewer` and `dataEditor` strictly at individual dataset level enforces clean separation of duties.',
          whyOptionsFail: [
            'Verified: `jobUser` (compute project) + dataset-scoped `dataViewer`/`dataEditor` achieves strict least privilege.',
            'Grants full billing/IAM admin across everything.',
            'Allows modifying or deleting *every* dataset in the project.',
            'Violates service-account lifecycle & auditability.',
          ],
          interviewerFollowUp:
            'Why do large enterprises split **compute projects** (where analysts run `jobUser` slots) from **data projects** (where datasets live)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Uniform Bucket-Level Access (UBLA) on GCS',
        scenarioPrompt:
          'An audit flags a GCS bucket where older files uploaded by a vendor carry legacy fine-grained per-object ACLs (`allUsers` readable!), even though the bucket IAM policy looks locked down! Which GCS bucket setting eliminates per-object ACL overrides permanently?',
        options: [
          'Enable **Uniform Bucket-Level Access (UBLA)** (and enforce `constraints/storage.uniformBucketLevelAccess` at the Org Policy level) so all access is governed strictly by unified Cloud IAM.',
          'Enable Object Versioning.',
          'Switch storage class to Nearline.',
          'Set CORS policy on the bucket.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Legacy GCS buckets evaluate *both* Cloud IAM and per-object ACLs (taking the union!). Enabling **Uniform Bucket-Level Access** disables object ACLs completely so only clear, auditable bucket/folder Cloud IAM applies.',
          whyOptionsFail: [
            'Verified: UBLA disables legacy per-object ACL backdoors in favor of pure Cloud IAM.',
            'Versioning preserves old copies, doesn’t lock permissions.',
            'Storage class affects pricing only.',
            'CORS governs browser cross-origin headers, not server/CLI IAM.',
          ],
          interviewerFollowUp:
            'Alongside UBLA, which Org Policy constraint (`publicAccessPrevention`) ensures nobody can ever accidentally make a bucket `allUsers` or `allAuthenticatedUsers`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Dataflow Private IPs (--no_use_public_ips)',
        scenarioPrompt:
          'Security rejects your Dataflow deployment because worker GCE VMs receive public external IP addresses by default! When you add `--no_use_public_ips`, workers can no longer reach GCP APIs or download Docker images unless one VPC feature is enabled. Which one?',
        options: [
          'Enable **Private Google Access (PGA)** on the VPC subnet (and **Cloud NAT** only if workers must reach external third-party internet APIs, or Artifact Registry VPC endpoints).',
          'Open firewall `0.0.0.0/0` on port 22.',
          'Disable the VPC subnet.',
          'Assign public IPs only to the first worker.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Without external IPs (`--no_use_public_ips`), Compute Engine VMs can only reach Google APIs (`BigQuery`, `GCS`, `Pub/Sub`, `Artifact Registry`) internally when **Private Google Access** is enabled on the subnet.',
          whyOptionsFail: [
            'Verified: `--no_use_public_ips` + Private Google Access keeps Dataflow traffic private off the public internet.',
            'Security breach (wide-open SSH) and doesn’t give outbound access.',
            'VMs require a subnet.',
            'Still violates no-public-IP policy.',
          ],
          interviewerFollowUp:
            'Also: in Dataflow, why must your subnet allow internal TCP/UDP traffic between workers on ports `12345–12346` (shuffle/worker RPC)?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'GDPR Right-to-Erasure (Crypto-Shredding vs Partition Rewrite)',
        scenarioPrompt:
          'Under GDPR/DPDP, a user requests complete deletion ("Right to be Forgotten") from a 200 TB immutable GCS Parquet lakehouse + BigQuery history. Rewriting 2,000 daily Parquet partitions for 1 single user deletion every day costs $4,000/day! What architectural pattern solves GDPR deletes cheaply?',
        options: [
          '**Crypto-Shredding**: encrypt each user’s PII columns with a per-user DEK (Data Encryption Key) stored in a small KMS/Vault/Bigtable key table (e.g., via BigQuery AEAD `AEAD.ENCRYPT` / `KEYS.NEW_KEYSET`). On erasure request, delete that user’s 1 row from the key table—rendering all historical Parquet/BigQuery PII columns cryptographically unrecoverable without touching 200 TB!',
          'Run `DELETE` across 200 TB Parquet files synchronously for every individual user click.',
          'Tell users historical backups are exempt for 50 years.',
          'Store all PII in plain text inside Pub/Sub.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Batching physical `DELETE` merges weekly handles non-crypto erasure cleanly at moderate scale, while **Crypto-Shredding** (`AEAD.DECRYPT_STRING` joined to a tiny per-user key table) makes historical immutable snapshots, Time Travel, and Parquet archives instantly unreadable upon deleting one single key row!',
          whyOptionsFail: [
            'Verified: per-user AEAD Crypto-Shredding makes historical PII instantly unrecoverable without rewriting 200 TB.',
            'Per-user daily rewrites of 200 TB Parquet blow budgets and lock tables.',
            'Non-compliant with GDPR Article 17 SLAs.',
            'PII leak.',
          ],
          interviewerFollowUp:
            'If you use **BigQuery AEAD** Crypto-Shredding, why is keeping `user_id` itself pseudonymized (`HMAC_SHA256` with key) vs plaintext critical if `user_id` IS an email address?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Cloud DLP Automated PII Discovery & De-Identification',
        scenarioPrompt:
          'Upstream engineering accidentally starts logging customer credit cards (`PAN`) and SSNs inside an unstructured `notes` free-text column landing in GCS/BigQuery. How do you detect and redact/tokenize PII automatically at scale?',
        options: [
          'Run **Sensitive Data Protection (Cloud DLP)** inspection scans on BigQuery/GCS + inline Dataflow DLP de-identification (`FPE` / cryptographic deterministic tokenization or redaction) before data promotes from Bronze to Silver.',
          'Search manually with `LIKE "%-%"` once a year.',
          'Rename the column from `notes` to `metadata`.',
          'Disable Cloud Logging.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Cloud DLP combines ML/regex infoType detectors (`CREDIT_CARD_NUMBER`, `INDIA_AADHAAR_NUMBER`, `EMAIL_ADDRESS`) with Dataflow/BigQuery de-identification transforms (Format-Preserving Encryption, deterministic tokenization, or redaction) to stop accidental PII spills before Silver/Gold.',
          whyOptionsFail: [
            'Verified: Cloud DLP inspection + inline FPE/tokenization catches and masks unstructured PII leaks automatically.',
            'Misses varied formats and runs way too late.',
            'Security through obscurity fails audits.',
            'Hides visibility without fixing stored PII.',
          ],
          interviewerFollowUp:
            'When must you use **deterministic cryptographic tokenization (`CryptoDeterministicConfig`)** in Cloud DLP instead of simple `[REDACTED]` masking?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Zero-Downtime Warehouse Cutover (Dual-Write + Shadow Recon)',
        scenarioPrompt:
          'You are migrating a tier-1 10 TB/day banking pipeline from on-prem Flume/Hadoop/Oracle to GCP Dataflow + BigQuery. Management demands zero data loss and zero BI outage during cutover. Which migration sequence is gold standard?',
        options: [
          '1) **Dual-Write / Parallel Shadow Run**: run both legacy and GCP pipelines simultaneously for 1–2 weeks; 2) Automate **Data Validation Tool (DVT)** row-count & numeric checksum reconciliation daily; 3) Flip BI/API consumers via view/DNS cutover only after 100% parity; 4) Keep legacy warm in standby for instant rollback before decommissioning.',
          'Big-Bang Friday 5 PM shut-off of Hadoop and turn on BigQuery untested on Monday.',
          'Ask analysts to re-type historical reports manually.',
          'Migrate Gold dashboards first before Bronze ingestion exists.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Dual-write shadow execution proves real-world parity against messy production skew, daylight savings, and edge cases using automated reconciliation (DVT) before a single user sees GCP—and guarantees instant rollback.',
          whyOptionsFail: [
            'Verified: shadow dual-write + automated DVT parity checks + warm rollback window achieves zero-loss cutover.',
            'Big-bang cutovers cause catastrophic P1 outages when subtle dialect/timezone/null mismatches surface.',
            'Unscalable and error-prone.',
            'Impossible dependency order.',
          ],
          interviewerFollowUp:
            'During the 2-week dual-write shadow check, DVT reports a `$0.00` total revenue match, yet row counts differ by `0.02%`! Why must you check **row-level hash/PK parity** in addition to aggregate `SUM(revenue)`?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Cloud Audit Logs (Admin Activity vs Data Access)',
        scenarioPrompt:
          'An auditor asks: *"Show me who queried or read `prod_pii.patient_records` last Tuesday."* Admin Activity audit logs show `CREATE TABLE` and IAM changes, but zero `SELECT` reads! Why?',
        options: [
          'Admin Activity logs are always on for free, whereas **`DATA_READ` / `DATA_WRITE` Data Access Audit Logs** (which log individual BigQuery `SELECT` reads and GCS object reads) are **disabled by default** and must be explicitly enabled in Cloud Audit Logs config (or inspected in `INFORMATION_SCHEMA.JOBS`)!',
          'GCP never records `SELECT` reads anywhere.',
          'Audit logs delete `SELECT` records every midnight.',
          'Only Bigtable records Data Access logs.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Because Data Access logs (`DATA_READ`) generate massive log volume on busy GCS/BigQuery projects, GCP leaves them disabled by default (`Admin Activity` only). Regulated projects explicitly enable `DATA_READ` audit logs (for BigQuery/Cloud KMS/GCS) alongside `INFORMATION_SCHEMA.JOBS`.',
          whyOptionsFail: [
            'Verified: Data Access (`DATA_READ`) audit logs must be explicitly enabled (and BigQuery `INFORMATION_SCHEMA.JOBS` also tracks SQL queries).',
            'Data Access logs + `INFORMATION_SCHEMA.JOBS` track reads thoroughly once enabled.',
            'Default Admin Activity retention is 400 days; Data Access defaults to 30 days (configurable).',
            'All major GCP data services support Data Access logs.',
          ],
          interviewerFollowUp:
            'Why should high-volume GCS buckets often limit `DATA_READ` logging or sink audit logs straight into a BigQuery Log Sink rather than browsing Cloud Logging UI?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'VPC-SC Dry-Run & Access Level Context',
        scenarioPrompt:
          'With VPC-SC enforced on your production data perimeter, remote data engineers working from corporate laptops (behind BeyondCorp / IAP) still need to run BigQuery SQL in Cloud Console. How do you allow **authorized employees on managed corporate devices** while blocking attackers using stolen tokens from random home/cloud IPs?',
        options: [
          'Attach an **Access Context Manager Access Level** (requiring corporate IP / BeyondCorp Endpoint Verification managed device + MFA) to a VPC-SC **Ingress Rule** on the perimeter.',
          'Delete the VPC-SC perimeter.',
          'Allow `0.0.0.0/0` unauthenticated ingress.',
          'Share one single GCE bastion password across all 50 engineers.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'VPC-SC combines with **Access Context Manager** so even if an attacker phishes an engineer’s OAuth token, API requests originating from an unmanaged device or non-corporate network fail device-trust checks at the perimeter.',
          whyOptionsFail: [
            'Verified: Access Context Manager device-trust/IP Access Levels + VPC-SC Ingress Rules enable secure remote BeyondCorp access.',
            'Removes exfiltration protection.',
            'Defeats perimeter.',
            'Shared passwords violate auditability.',
          ],
          interviewerFollowUp:
            'Similarly, how do you allow a managed SaaS connector (like Fivetran or Looker) running in a specific vendor GCP Service Account to query inside your VPC-SC perimeter safely?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Org Policy Constraints & Guardrails as Code',
        scenarioPrompt:
          'Platform engineers set security standards in Terraform, yet a developer in a new sandbox project accidentally creates a public GCS bucket (`allUsers`) and exports a Service Account JSON key. Which preventative GCP layer blocks those creations *before* they happen across every project?',
        options: [
          '**GCP Organization Policies** (`constraints/storage.publicAccessPrevention`, `constraints/iam.disableServiceAccountKeyCreation`, `constraints/gcp.resourceLocations` pinned to e.g. `asia-south1`) enforced at the Organization/Folder level.',
          'A Slack reminder in `#data-eng`.',
          'Weekly manual console checks.',
          'Putting `.gitignore` inside Terraform.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Organization Policy constraints enforce hard control-plane guardrails across all child projects automatically—rejecting SA key creation, public buckets, external IPs, or non-compliant regions (DPDP/GDPR residency) at API call time.',
          whyOptionsFail: [
            'Verified: Org Policies enforce preventative compliance guardrails across all folders/projects.',
            'People forget manual rules.',
            'Detection-after-the-fact leaves multi-day exposure windows.',
            'Doesn’t block GCP API calls.',
          ],
          interviewerFollowUp:
            'When an engineer deploys a **BigQuery Dataset** in an enterprise enforcing `constraints/gcp.resourceLocations = ["in:asia-south1-locations"]`, what happens if they try creating a `US` multi-region dataset?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Signed URLs vs Direct IAM for Partner Data Sharing',
        scenarioPrompt:
          'An external supplier needs to upload 1 daily 500 MB CSV into your landing GCS bucket without creating Google Workspace/Cloud IAM accounts for 200 supplier employees—AND without making the bucket public. What secure pattern works?',
        options: [
          'Generate short-lived (e.g., 15-minute), single-object **GCS V4 Signed URLs** scoped strictly to `PUT` on `gs://landing/supplier_x/2026-03-31.csv` (or **Analytics Hub** / BigQuery Sharing for curated data consumers!).',
          'Email a single `roles/storage.admin` Service Account JSON key to all 200 suppliers.',
          'Make `gs://landing` public `allUsers` with `objectCreator`.',
          'Use HTTP Basic Auth with hardcoded password in Python.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'GCS V4 Signed URLs grant time-bounded cryptographic permission for one specific HTTP method and object path without creating IAM users or exposing any other objects in the bucket. (And for *outgoing* analytical datasets, BigQuery **Analytics Hub** shares clean linked datasets without copying bytes!)',
          whyOptionsFail: [
            'Verified: short-lived V4 Signed URLs allow scoped uploads without IAM accounts or public buckets.',
            'Massive shared credential leak risk.',
            'Allows anyone on the internet to spam your bucket.',
            'GCS does not support custom static Basic Auth.',
          ],
          interviewerFollowUp:
            'For **outgoing** B2B BigQuery data sharing with 50 enterprise clients (avoiding SFTP/CSV exports altogether), why is **BigQuery Analytics Hub** superior?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'SQL Injection & Dynamic Table Routing Safely',
        scenarioPrompt:
          'A Python Cloud Run API accepts `?region=us&date=2026-03-31` and builds a BigQuery query dynamically querying table `analytics.events_{region}`. Since BigQuery `@param` cannot parameterize *table names*, how do you prevent SQL injection safely?',
        options: [
          'Validate `region` against a strict **allowlist dict/set** (`{"us": "events_us", "eu": "events_eu"}` — rejecting anything else with `400 Bad Request`), and pass `date` as a standard `@date` `ScalarQueryParameter`!',
          'Strip single quotes `replace("\'", "")` and keep interpolating `region`.',
          'Allow users to submit raw SQL strings directly via POST.',
          'Wrap `region` inside `BASE64`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Because identifiers (table/column names) cannot use `@param` bind variables, strict static **allowlist lookup** completely neutralizes SQL injection while keeping `date` safely bound as a `ScalarQueryParameter`.',
          whyOptionsFail: [
            'Verified: strict allowlist mapping for table identifiers + `@param` binding for values guarantees SQLi immunity.',
            'Blacklist character stripping is trivially bypassed via backticks, comments, or spaces (`us\` UNION SELECT...`).',
            'Direct arbitrary SQL execution exposes everything.',
            'Doesn’t validate valid region names.',
          ],
          interviewerFollowUp:
            'Even better architecturally: why might putting all regions into **one unified table** (`events` clustered by `region`) eliminate dynamic table-name interpolation altogether?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Confidential Computing / Confidential VMs',
        scenarioPrompt:
          'While Cloud Storage and BigQuery encrypt data **at rest** and TLS encrypts data **in transit**, a defense/healthcare regulator asks: *"How do you prevent even a privileged cloud host/hypervisor admin from reading PII while it sits decrypted **in RAM** during Spark/Python processing?"*',
        options: [
          'Run Dataproc/GKE/GCE workloads on **Confidential VMs / Confidential GKE Nodes** (hardware AMD SEV / Intel TDX memory encryption keeping RAM encrypted in-use!).',
          'Enable `gz` compression on Parquet.',
          'Use CMEK on GCS buckets only.',
          'Set `chmod 600` on Python scripts.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Confidential Computing encrypts physical memory pages directly inside the CPU hardware memory controller (AMD SEV / Intel TDX) with ephemeral hardware keys inaccessible to the host hypervisor or cloud operator—completing the "at rest + in transit + in use" security triad.',
          whyOptionsFail: [
            'Verified: Confidential VMs encrypt data **in use** inside CPU/RAM hardware.',
            'Compression is not encryption and decompresses in RAM anyway.',
            'CMEK covers data at rest on disk, not plaintext pages in worker RAM.',
            'OS file permissions don’t encrypt RAM.',
          ],
          interviewerFollowUp:
            'What tiny performance overhead (~1–5%) does Confidential VM memory encryption typically trade for hardware RAM isolation?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Service Account Impersonation vs Key Download',
        scenarioPrompt:
          'A senior engineer needs to run a one-off Terraform deployment or `bq` migration command locally using the permissions of `sa-prod-deployer@...` without downloading a JSON key onto their MacBook. What `gcloud` flag enables secure temporary credential use?',
        options: [
          '**Service Account Impersonation** (`--impersonate-service-account=sa-prod-deployer@...` via `roles/iam.serviceAccountTokenCreator`), generating 1-hour audited short-lived tokens tied to the engineer’s MFA corporate identity!',
          'Download `sa-prod-deployer.json` and delete it afterward.',
          'Ask an admin to grant the engineer permanent `roles/owner`.',
          'Disable IAM enforcement temporarily.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Service Account Impersonation lets authorized engineers temporarily assume an SA via short-lived STS tokens—with every impersonated Cloud Audit Log entry recording **both** who acted and which SA was assumed, leaving zero key files on laptops.',
          whyOptionsFail: [
            'Verified: `--impersonate-service-account` issues audited 1-hour tokens without JSON keys on disk.',
            'Key files remain in backups/trash and violate zero-key hygiene.',
            'Violates least privilege permanently.',
            'Impossible in GCP.',
          ],
          interviewerFollowUp:
            'Why is short-lived **PAM (Privileged Access Manager)** / just-in-time elevation even better than standing permanent `serviceAccountTokenCreator` rights on prod deployer SAs?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Dataflow CMEK & Temporary Bucket Encryption',
        scenarioPrompt:
          'You pass `--dataflow_kms_key=projects/.../cryptoKeys/my-key` to encrypt a Dataflow pipeline with CMEK. Why does the pipeline **still fail compliance audit** if `--temp_location` points to a GCS bucket encrypted only with default Google-managed keys?',
        options: [
          'Dataflow writes intermediate shuffle files, side inputs, and staging JARs to GCS (`--temp_location`/`--staging_location`) and worker Boot Disks! Every touched resource—the **GCS temp/staging buckets**, **Pub/Sub snapshots**, and **BigQuery destination tables**—must also explicitly use CMEK!',
          'Dataflow ignores `--dataflow_kms_key` on streaming jobs.',
          'GCS buckets cannot use CMEK.',
          'Temp files never touch GCS.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`--dataflow_kms_key` protects internal Dataflow persistent state/disks and Streaming Engine shuffle, but GCS staging/temp buckets and BigQuery destination tables manage their own bucket/dataset-level CMEK policies (plus KMS SA permissions for each service agent!).',
          whyOptionsFail: [
            'Verified: end-to-end CMEK compliance requires configuring CMEK on GCS temp/staging, Pub/Sub, Dataflow, and BigQuery together.',
            'Supported cleanly on both batch and streaming.',
            'GCS natively supports default bucket-level CMEK.',
            'Dataflow uses `--temp_location` heavily for BigQuery `FILE_LOADS` and staging.',
          ],
          interviewerFollowUp:
            'Wait: which **service agent** needs `roles/cloudkms.cryptoKeyEncrypterDecrypter` on the KMS key when a Dataflow job reads/writes a CMEK BigQuery table (hint: Dataflow SA, Compute Engine SA, AND BigQuery Service Agent)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Private Service Connect (PSC) for Hybrid Warehouses',
        scenarioPrompt:
          'Your Dataflow workers on GCP must pull incremental CDC from an on-prem or partner Snowflake/Postgres/API over private GCP networking without overlapping RFC 1918 VPC IP ranges! Traditional VPC Peering fails due to CIDR IP conflicts (`10.0.0.0/8` used by both!). What GCP networking primitive solves overlapping IPs cleanly?',
        options: [
          '**Private Service Connect (PSC)**—exposes a single private `/32` endpoint IP inside the consumer VPC mapped cleanly across NAT to the producer service, avoiding transitive peering limits and CIDR IP collisions!',
          'Traditional VPC Network Peering anyway.',
          'Route all DB traffic over public HTTP port 80.',
          'Change every legacy IP address in the bank’s 50 data centers.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'VPC Peering forbids overlapping CIDR blocks and is non-transitive. Private Service Connect (PSC) publishes a clean private service attachment reachable via a local `/32` endpoint IP with zero CIDR conflict.',
          whyOptionsFail: [
            'Verified: Private Service Connect solves CIDR collisions and non-transitive VPC Peering restrictions cleanly.',
            'VPC Peering explicitly rejects overlapping IP ranges.',
            'Plaintext DB over public internet violates basic security.',
            'Re-addressing bank core data centers takes years.',
          ],
          interviewerFollowUp:
            'Why does **Cloud Composer 2 / Dataflow** also love PSC when connecting privately to Cloud SQL or third-party SaaS like Snowflake/Confluent Cloud?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Canary Partition Rollout Before Global Backfill',
        scenarioPrompt:
          'You just rewrote a core SQL/Spark billing transform touching 3 years (1,095 partitions) of `gold.invoices`. Before kicking off a 3-year backfill that costs $15,000 in slots, what validation step catches bugs cheaply?',
        options: [
          'Run a **1–7 day Canary Slice** (`2026-03-24..2026-03-30`) into a `qa.invoices` Table Clone, validate schema, null rates, row counts, and penny-exact reconciliation against `prod.invoices` via DVT/dbt tests—only then launch throttled monthly backfill chunks.',
          'Run all 1,095 days at once on Friday evening.',
          'Check only `LIMIT 5` on `SELECT *`.',
          'Skip testing because unit tests used 3 mock rows.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Testing a recent 7-day production canary slice inside a zero-copy Table Clone exercises real production skew, edge cases, and currency precision for <1% of the cost before committing $15k to a 3-year backfill.',
          whyOptionsFail: [
            'Verified: 7-day Canary Clone validation + reconciliation catches edge cases before full backfill spend.',
            'Burns $15k and risks corrupting 3 years of prod invoices.',
            '5 rows miss almost all production edge cases.',
            'Synthetic 3-row mocks rarely expose historical schema drift from 2023.',
          ],
          interviewerFollowUp:
            'If historical 2023 rows had a slightly different legacy enum or missing column compared to 2026, why should your Canary include **1 week from 2023 AND 1 week from 2026**?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Column-Level Policy Tags vs Table ACLs',
        scenarioPrompt:
          'In BigQuery, 150 analysts need access to `orders` (50 columns), **except** 3 columns (`ssn`, `dob`, `phone`) must only be visible to Fraud Investigators (`roles/datacatalog.categoryFineGrainedReader`). What avoids maintaining two separate copies of `orders`?',
        options: [
          'Attach **Data Catalog Policy Tags** (taxonomy + Dynamic Data Masking rule like `SHA256` or `Nullify`) directly onto those 3 columns in BigQuery.',
          'Revoke `orders` from all 150 analysts.',
          'Keep 2 duplicate 100 TB tables.',
          'Put `ssn` in the table description.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'BigQuery Column-Level Access Control + Dynamic Data Masking applies Policy Tags directly on the single canonical table—returning masked/hashed/null values to analysts while Fraud Investigators read plaintext transparently.',
          whyOptionsFail: [
            'Verified: Data Catalog Policy Tags + Dynamic Data Masking enforce per-column RBAC on one table.',
            'Blocks legitimate analytics work.',
            'Duplicates 100 TB storage and ETL cost.',
            'Nonsensical.',
          ],
          interviewerFollowUp:
            'What subtle error occurs if an analyst writes `SELECT * FROM orders` when a column has strict **Fine-Grained Reader** (blocking access instead of masking) vs **Dynamic Data Masking**?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Terraform IaC Separation of Persistent Data vs Compute',
        scenarioPrompt:
          'A junior engineer puts BigQuery production tables (`google_bigquery_table`), GCS data buckets, AND ephemeral Dataproc/Dataflow pipelines inside **one single Terraform state/module** and runs `terraform destroy` on a staging branch test—almost wiping prod buckets! What IaC rule prevents this?',
        options: [
          'Strictly separate **stateful persistent storage layers** (GCS buckets, BigQuery datasets/tables, KMS keys—protected with `lifecycle { prevent_destroy = true }` + separate Terraform state + `force_destroy = false`) from **stateless compute/orchestration** layers!',
          'Never use Terraform for GCP.',
          'Set `force_destroy = true` on all production GCS buckets.',
          'Store `.tfstate` on the engineer’s laptop.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Isolating stateful data infrastructure into protected Terraform workspaces with `prevent_destroy = true` and `force_destroy = false` ensures compute/pipeline refactors can never accidentally drop petabytes of data.',
          whyOptionsFail: [
            'Verified: separate stateful vs compute Terraform states + `prevent_destroy` protects persistent data.',
            'IaC is essential for reproducible, auditable cloud infrastructure.',
            '`force_destroy = true` lets Terraform delete non-empty prod buckets!',
            'Local `.tfstate` causes team state corruption and data loss.',
          ],
          interviewerFollowUp:
            'Why should `.tfstate` always live in a **versioned, CMEK-encrypted GCS backend** with IAM locked down (`state locking`)?',
        },
      },
    ],
  }),
];
