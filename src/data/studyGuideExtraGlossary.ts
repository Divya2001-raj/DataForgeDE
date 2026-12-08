import type { StudyGuideGlossaryEntry } from './studyGuideGlossary';

export const EXTRA_STUDY_GUIDE_GLOSSARY: StudyGuideGlossaryEntry[] = [
  {
    id: 'rate-ratio-utilization',
    term: 'Rate, Ratio & Utilization Metrics',
    category: 'Analytics & KPI Math',
    domain: 'sql',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    fromScratch:
      'Think of a cafe with 10 tables: if 7 tables have seated guests and 3 sit empty, table utilization is 7 / 10 = 70%. A ratio or rate simply compares one specific slice (active, cancelled, clicked) against the whole group—so we use `100.0 *` to keep decimals and guard against empty denominators with `NULLIF(..., 0)`.',
    plainMeaning:
      'A ratio divides one count or sum by another (like cancelled trips divided by total trips, or active time divided by total available time) to measure efficiency or share fairly across groups of different sizes.',
    howToUse:
      'Sum or count the numerator (`COUNT(CASE WHEN ... END)`) and denominator separately first, multiply by `100.0` for percentages, and wrap the denominator in `NULLIF(..., 0)`.',
    whatItIs:
      'A normalized KPI comparing a target subset (`cancelled`, `active`, `completed`) against its total eligible baseline (`requested`, `available`, `sent`).',
    whyUsed:
      'Raw counts mislead when one city has 10,000 rides and another has 50—a ratio or utilization percentage puts big and small groups on an equal 0–100% scale.',
    whatIsUsed:
      '`ROUND(100.0 * SUM(CASE WHEN flag THEN 1 ELSE 0 END) / NULLIF(COUNT(id), 0), 2)`.',
    howUsed:
      'Compute raw numerator totals and raw denominator totals per group inside `GROUP BY`, divide once at the end, and convert unmatched `LEFT JOIN` zeroes with `COALESCE`.',
    whereUsed:
      'Driver utilization, cancellation ratio, click-through rate (CTR), SLA pass rate, and warehouse slot efficiency.',
    tradeOff:
      'Averaging pre-computed row percentages (`AVG(pct)`) overweights tiny 1-row samples—always sum numerators and denominators first, then divide once.',
    keywords: ['utilization', 'cancellation ratio', 'cancellation rate', 'completion rate', 'ratio', 'conversion rate'],
  },
  {
    id: 'feature-store-ml',
    term: 'Feature Store (Offline Training + Online Serving)',
    category: 'ML Feature Platforms',
    domain: 'ml',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    fromScratch:
      'Imagine a restaurant prepping chopped onions once in the kitchen so both today’s dining-room line cook AND tomorrow’s catering team use the exact same recipe. A Feature Store saves engineered ML signals (like "user spend in last 24h") in one shared vault so offline model training and live millisecond predictions read identical numbers.',
    plainMeaning:
      'A central data system for storing, sharing, and serving ML input signals ("features") consistently across both batch model training (BigQuery/Snowflake) and live low-latency APIs (Redis/Bigtable).',
    howToUse:
      'Register each feature formula once with an entity key (`user_id`), event timestamp (`feature_ts`), offline historical store, and low-latency online key-value store.',
    whatItIs:
      'Dual-storage ML data platform pairing a historical warehouse (offline store) with a sub-10ms key-value store (online store) managed from one feature definition.',
    whyUsed:
      'Stops teams from rewriting the same rolling features in both SQL and Java/Python—eliminating training-serving skew and saving weeks of duplicated engineering.',
    whatIsUsed:
      'Vertex AI Feature Store, Feast, Tecton, BigQuery/Snowflake offline store, Bigtable/Redis online store, Point-in-Time lookup.',
    howUsed:
      'Materialize fresh sliding-window aggregations into the online store on schedule/stream, and run Point-in-Time joins against the offline store when building training tables.',
    whereUsed:
      'Real-time fraud scoring, personalized product feeds, Uber ETA models, and dynamic pricing.',
    tradeOff:
      'Maintaining dual offline + online storage sync adds ingestion cost—skip a full online Feature Store if your predictions run only in nightly batch jobs.',
    keywords: ['feature store', 'vertex ai feature store', 'feast', 'online store', 'offline store', 'feature serving'],
  },
  {
    id: 'rag-retrieval-augmented-generation',
    term: 'Retrieval-Augmented Generation (RAG)',
    category: 'GenAI Architecture',
    domain: 'genai',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    fromScratch:
      'Instead of asking a student to memorize an entire 1,000-page handbook before an exam, RAG gives the LLM an open-book index: first search your trusted company docs for the 5 most relevant paragraphs, then hand those exact paragraphs to the LLM to write a cited answer.',
    plainMeaning:
      'A GenAI pattern that searches your up-to-date private documents (PDFs, wikis, tickets) first and feeds only the matching snippets into the LLM prompt so answers stay grounded in facts.',
    howToUse:
      'Split docs cleanly along headings, store embeddings + metadata ACLs in a vector/hybrid index, retrieve top candidates with permissions filtered BEFORE `LIMIT`, and tell the LLM to cite sources or say "I do not know".',
    whatItIs:
      'Two-step AI architecture combining private information retrieval (vector + keyword search) with LLM response generation over retrieved context.',
    whyUsed:
      'LLMs hallucinate outdated or private facts when relying solely on training weights—RAG gives accurate, auditable, permission-aware answers without constantly retraining models.',
    whatIsUsed:
      'Document chunker, embedding model, Vector/Hybrid Search (`pgvector`, Vertex AI Search), optional Reranker, and citation prompt.',
    howUsed:
      'Index clean chunks with `doc_id`, `updated_at`, and `allowed_groups`, retrieve matching context at query time, and evaluate groundedness continuously.',
    whereUsed:
      'Internal engineering runbook bots, customer support copilots, and financial/legal policy search.',
    tradeOff:
      'RAG adds retrieval latency (+50–300ms) and fails if chunking cuts tables in half or retrieves stale/unfiltered documents.',
    keywords: ['rag', 'retrieval-augmented', 'retrieval augmented', 'grounded', 'grounding'],
  },
  {
    id: 'kimball-star-schema',
    term: 'Kimball Dimensional Modeling & Star Schema',
    category: 'Dimensional Modeling',
    domain: 'modeling',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    fromScratch:
      'Picture a grocery receipt in the middle surrounded by neat reference binders on the sides: the central Fact table holds numeric measurements ("3 apples bought for $4.50"), while outer Dimension tables hold descriptive context ("who bought it, which store, which day")—forming the shape of a star.',
    plainMeaning:
      'An analytical warehouse design built around central numeric Fact tables (events/transactions) joined to clean descriptive Dimension tables (`dim_customer`, `dim_product`, `dim_date`) for fast, understandable BI queries.',
    howToUse:
      'Declare the exact grain of your Fact table first (e.g., 1 row per order line item), store numeric additive measures inside it, and attach Conformed Dimensions via surrogate keys.',
    whatItIs:
      'Ralph Kimball’s BI-friendly Star Schema organizing tables into narrow quantitative Fact tables and wide descriptive Dimension tables.',
    whyUsed:
      'Makes analytics tools like Looker and Tableau fast and consistent—analysts join just 1 hop from Fact to Dimension instead of untangling 15 normalized app tables.',
    whatIsUsed:
      '`fact_*` tables (events/measures), `dim_*` tables (descriptive attributes), Conformed Dimensions, and Surrogate Keys (`_sk`).',
    howUsed:
      'Keep descriptive text in Dimensions (`dim_product`) and numeric measurements (`quantity`, `revenue_cents`) in Facts; link shared dimensions like `dim_date` across subject areas.',
    whereUsed:
      'Enterprise revenue marts, retail POS reporting, SaaS subscription analytics, and Looker semantic layers.',
    tradeOff:
      'Denormalized Dimensions duplicate hierarchy labels slightly (`category`, `department`), trading minor storage for fast 1-hop BI queries.',
    keywords: ['kimball', 'star schema', 'fact table', 'dimension table', 'conformed dimension', 'conformed dimensions'],
  },
  {
    id: 'bigquery-gis-geography',
    term: 'BigQuery GIS (`GEOGRAPHY` & Spatial Functions)',
    category: 'Geospatial SQL',
    domain: 'geospatial',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    fromScratch:
      'Normal flat paper maps stretch Greenland huge because the Earth is a round ball. BigQuery GIS (`GEOGRAPHY` type) does all distance and map-border math directly on the curved globe—while spatial functions like `ST_DWITHIN` check if two spots sit within X meters of each other.',
    plainMeaning:
      'Google BigQuery’s built-in spherical Earth geospatial engine (`GEOGRAPHY` type and `ST_*` SQL functions) for points, routes, polygons, and distance joins at warehouse scale.',
    howToUse:
      'Convert `(longitude, latitude)`—notice longitude comes FIRST!—with `ST_GEOGPOINT(lng, lat)`, cluster tables on the `GEOGRAPHY` column, and use `ST_DWITHIN(a, b, meters)` instead of `ST_DISTANCE(a, b) < meters` so BigQuery uses S2 spatial indexes.',
    whatItIs:
      'WGS84 spherical-earth data type (`GEOGRAPHY`) and `ST_*` spatial predicate functions built directly into BigQuery SQL.',
    whyUsed:
      'Lets analysts run billion-point polygon containment and proximity joins in serverless SQL without spinning up PostGIS or Spark Geo clusters.',
    whatIsUsed:
      '`GEOGRAPHY`, `ST_GEOGPOINT(lng, lat)`, `ST_CONTAINS`, `ST_INTERSECTS`, `ST_DWITHIN`, `CLUSTER BY geog_col`.',
    howUsed:
      'Cluster large spatial tables by the `GEOGRAPHY` column (BigQuery indexes via S2 curves under the hood) and always write `ST_DWITHIN` for distance joins.',
    whereUsed:
      'Delivery zone attribution, store catchment analysis, weather polygon joins, and fleet proximity alerts in BigQuery.',
    tradeOff:
      'Passing `(lat, lng)` in the wrong order silently puts points in the wrong hemisphere—BigQuery expects `(longitude, latitude)`!',
    keywords: ['bigquery gis', 'st_geogpoint', 'st_intersects', 'geography', 'spatial join'],
  },
  {
    id: 'dbt-data-build-tool',
    term: 'dbt (Data Build Tool — SQL Transformation Workflows)',
    category: 'DataOps & Analytics Engineering',
    domain: 'dataops',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    fromScratch:
      'Instead of storing messy raw SQL scripts in random folders and guessing which table must run first, dbt treats SQL `SELECT` models like software code: it reads `{{ ref("...") }}` links to run models in the exact right order, tests data quality automatically, and builds docs.',
    plainMeaning:
      'An analytics engineering framework where SQL transformations live in version-controlled `.sql` files connected via `ref()` dependencies, paired with YAML quality tests and Slim CI.',
    howToUse:
      'Write clean modular `SELECT` models (staging -> intermediate -> marts) referencing upstream tables with `{{ ref("stg_orders") }}` and attaching `unique`/`not_null` tests in `schema.yml`.',
    whatItIs:
      'Git-backed SQL transformation, DAG dependency resolver, and automated testing tool running directly inside your cloud warehouse.',
    whyUsed:
      'Brings software-engineering discipline (PR reviews, CI tests, lineage docs, modular DRY macros) to warehouse SQL.',
    whatIsUsed:
      '`{{ ref("model") }}`, `{{ source("raw", "tbl") }}`, `materialized="incremental"`, `schema.yml` tests, `dbt build`, Slim CI (`state:modified+`).',
    howUsed:
      'In CI pull requests, compare against the production `manifest.json` (`--select state:modified+ --defer`) so only changed models and their children run.',
    whereUsed:
      'Modern Snowflake, BigQuery, Databricks, and Redshift ELT transformation layers.',
    tradeOff:
      'dbt runs inside SQL engines—heavy Python ML inference or streaming sub-minute processing still belongs in Spark, Dataflow, or Python.',
    keywords: ['dbt', 'slim ci', 'dbt core', 'dbt cloud', 'manifest.json'],
  },
  {
    id: 'delta-live-tables-dlt',
    term: 'Delta Live Tables (DLT / Lakeflow Declarative Pipelines)',
    category: 'Databricks Pipelines',
    domain: 'storage',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    fromScratch:
      'Think of writing a recipe by listing the final dishes and ingredients ("silver_orders comes from cleaning bronze_orders, drop rows with null price") and letting the kitchen automatically figure out scheduling, retries, quality gates, and table maintenance instead of you wiring cron scripts manually.',
    plainMeaning:
      'Databricks’ declarative pipeline framework where you define Streaming Tables and Materialized Views plus `EXPECT` data-quality rules, and the platform manages orchestration, checkpoints, and autoscaling automatically.',
    howToUse:
      'Use `Streaming Tables` for append-only Bronze/Auto Loader ingestion, `APPLY CHANGES INTO` (CDC) for Silver SCD Type 1/2, and `@dlt.expect_or_drop` to quarantine bad rows cleanly.',
    whatItIs:
      'Declarative Spark/Delta pipeline engine automating Bronze -> Silver -> Gold dependency execution, CDC merges, and data quality expectations.',
    whyUsed:
      'Eliminates boilerplate Spark streaming checkpoint wiring, manual Airflow DAG glue, and ad-hoc quality checks.',
    whatIsUsed:
      '`@dlt.table`, `CREATE OR REFRESH STREAMING TABLE`, `APPLY CHANGES INTO`, `EXPECT (...) ON VIOLATION DROP ROW`.',
    howUsed:
      'Keep raw ingestion in Streaming Tables (append-only) and build Gold aggregations as Materialized Views or incremental pipelines.',
    whereUsed:
      'Databricks Lakehouse Bronze-Silver-Gold pipelines and automated CDC ingestion.',
    tradeOff:
      'Declarative DLT pipelines run inside managed Databricks jobs and restrict arbitrary imperative Spark side-effects compared to raw notebooks.',
    keywords: ['dlt', 'delta live tables', 'lakeflow', 'streaming table', 'apply changes into', 'expectations'],
  },
  {
    id: 'terraform-iac-data',
    term: 'Terraform (Infrastructure as Code for Data Platforms)',
    category: 'Cloud Infra & DataOps',
    domain: 'dataops',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    fromScratch:
      'Instead of clicking 40 checkboxes in a cloud web console to create buckets, datasets, and IAM permissions (and forgetting one step in prod), Terraform lets you write a blueprint text file (`main.tf`) so dev, staging, and prod environments are created identically every time.',
    plainMeaning:
      'A declarative Infrastructure-as-Code (IaC) tool that creates, updates, and tracks cloud resources (GCS buckets, BigQuery datasets, IAM roles, Composer, VPCs) from version-controlled `.tf` files.',
    howToUse:
      'Run `terraform plan` in CI pull requests to preview exact infrastructure diffs safely before `terraform apply` runs in production, storing `.tfstate` remotely with state locking.',
    whatItIs:
      'State-tracked cloud provisioning engine turning `.tf` HCL blueprints into repeatable API calls across GCP, AWS, Snowflake, and Databricks.',
    whyUsed:
      'Prevents "it worked in dev console" drift, enforces least-privilege IAM reviews via Git PRs, and lets teams rebuild entire data environments safely.',
    whatIsUsed:
      '`main.tf` modules, remote GCS/S3 state backend + lock, `terraform plan` / `apply`, `prevent_destroy = true` on stateful tables.',
    howUsed:
      'Always set `lifecycle { prevent_destroy = true }` on BigQuery datasets and GCS buckets so a refactor never deletes production data!',
    whereUsed:
      'Provisioning GCP/AWS data lakes, Snowflake roles/warehouses, Databricks workspaces, and CI/CD platform infra.',
    tradeOff:
      'Manual console clicks ("ClickOps") cause state drift—require all production infra changes to go through Terraform PRs.',
    keywords: ['terraform', 'iac', 'infrastructure as code', 'tfstate'],
  },
  {
    id: 'databricks-auto-loader',
    term: 'Databricks Auto Loader (`cloudFiles`)',
    category: 'Databricks Ingestion',
    domain: 'storage',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    fromScratch:
      'Imagine watching a mailbox all day: instead of walking down the driveway every 5 minutes and opening every envelope you already read to find new mail, Auto Loader listens to cloud notifications (like an email ping) and tracks new files in RocksDB so each file is ingested exactly once.',
    plainMeaning:
      'A scalable Databricks Spark Structured Streaming source (`format("cloudFiles")`) that incrementally discovers and ingests new JSON/CSV/Parquet files arriving in S3/GCS/ADLS using file-notification events and RocksDB state.',
    howToUse:
      'Configure `.format("cloudFiles")`, turn on File Notification mode (`cloudFiles.useNotifications`) at million-file scale, set a `cloudFiles.schemaLocation` for schema evolution, and capture corrupt fields in `_rescued_data`.',
    whatItIs:
      'Incremental cloud-object ingestion reader avoiding expensive `LIST` bucket scans over millions of historical files.',
    whyUsed:
      'Traditional Spark file streaming re-lists the entire directory every batch and slows to a crawl past 100k files—Auto Loader stays fast at billions of files and safely rescues unexpected columns.',
    whatIsUsed:
      '`spark.readStream.format("cloudFiles")`, `schemaLocation`, `schemaEvolutionMode`, `_rescued_data` column, RocksDB state.',
    howUsed:
      'Pair Auto Loader with `trigger(availableNow=True)` for cost-efficient scheduled micro-batches or continuous mode for low latency.',
    whereUsed:
      'Landing raw JSON/CSV/Parquet drops from S3/GCS/ADLS into Databricks Bronze Delta tables.',
    tradeOff:
      'File Notification mode needs IAM permissions to subscribe to S3 SQS/SNS or GCS Pub/Sub events; missing permissions silently falls back to slower directory listing.',
    keywords: ['auto loader', 'autoloader', 'cloudfiles', '_rescued_data'],
  },
  {
    id: 'google-cloud-storage-gcs',
    term: 'Google Cloud Storage (GCS Object Lake & Storage Classes)',
    category: 'GCP Storage',
    domain: 'cloud',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    fromScratch:
      'Think of GCS like a giant warehouse of numbered safety-deposit lockers (not a shared office folder): every file is stored flat as an immutable object with a name like `bronze/dt=2026-11-01/part-0.parquet`, and older unused lockers automatically move to cheaper cold rooms via Lifecycle rules.',
    plainMeaning:
      'Google Cloud’s infinitely scalable, durable object storage service storing raw files, Parquet lakes, Iceberg/Delta tables, and ML media—organized by storage tiers (`Standard`, `Nearline`, `Coldline`, `Archive`) and Autoclass.',
    howToUse:
      'Use Standard/Autoclass for hot Bronze/Silver lakes, enforce Object Lifecycle rules (`Delete` or transition to `Archive` after N days), and enable Uniform Bucket-Level Access (IAM) instead of legacy object ACLs.',
    whatItIs:
      'Global S3-equivalent blob/object store offering 11 nines of durability, lifecycle tiering, Pub/Sub file notifications, and zero-egress integration with BigQuery & Dataflow.',
    whyUsed:
      'Costs pennies per GB compared to hot relational disks while feeding Spark, Dataflow, and BigQuery BigLake concurrently.',
    whatIsUsed:
      'Standard / Nearline / Coldline / Archive / Autoclass, Lifecycle policies, `gs://` prefixes, Uniform Bucket-Level Access, Cloud KMS.',
    howUsed:
      'Match bucket region (`us-central1` vs `US` multi-region) directly to your BigQuery datasets and Dataflow workers to eliminate cross-region egress fees.',
    whereUsed:
      'Cloud Data Lakes, Spark/Dataproc/Dataflow staging, BigLake Parquet/Iceberg lakes, and ML training artifacts.',
    tradeOff:
      'Deleting or reading objects stored in Coldline/Archive before their minimum 30–365 day duration incurs early-deletion fees—use `Autoclass` when access patterns are unpredictable.',
    keywords: ['gcs', 'cloud storage', 'lifecycle policy', 'autoclass', 'object storage'],
  },
  {
    id: 'google-cloud-spanner',
    term: 'Cloud Spanner (Globally Distributed ACID SQL + TrueTime)',
    category: 'GCP Databases',
    domain: 'cloud',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    fromScratch:
      'Usually databases force a painful choice: either handle millions of global writes across continents with messy eventual consistency, OR stay strictly consistent on one local server. Cloud Spanner uses atomic GPS clocks (**TrueTime**) so a bank transfer in Tokyo and a balance check in New York stay strictly consistent in real SQL.',
    plainMeaning:
      'Google Cloud’s horizontally scalable relational database combining full ACID transactions and global external consistency (`TrueTime`) with automatic sharding across regions.',
    howToUse:
      'Pick UUIDv4 or bit-reversed primary keys (NEVER monotonically increasing timestamps/auto-increment IDs!) so new writes spread evenly across splits instead of melting 1 hot server.',
    whatItIs:
      'Globally distributed relational SQL database using Paxos consensus + TrueTime hardware clocks for lock-free snapshot reads and multi-region ACID.',
    whyUsed:
      'Solves limits where single-node Postgres/Cloud SQL runs out of write throughput or multi-region high availability (>99.999% SLA).',
    whatIsUsed:
      'TrueTime bounded clock uncertainty, Paxos Raft splits, Interleaved Parent-Child tables, UUIDv4 / hash keys, Change Streams.',
    howUsed:
      'Interleave child rows (`Orders` inside `Customers`) physically on the same split for single-read joins, and stream mutations out to BigQuery via Spanner Change Streams.',
    whereUsed:
      'Global financial ledgers, inventory/booking systems, telecom user profiles, and multiplayer backends.',
    tradeOff:
      'Much higher cost per node than Cloud SQL—and sequential primary keys (`1, 2, 3` or `created_at` first) create catastrophic write hotspots.',
    keywords: ['spanner', 'cloud spanner', 'truetime', 'interleaved table'],
  },
  {
    id: 'google-cloud-bigtable',
    term: 'Cloud Bigtable (Wide-Column Sub-10ms NoSQL)',
    category: 'GCP Databases',
    domain: 'cloud',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    fromScratch:
      'Imagine a giant phone book sorted strictly alphabetically by ONE lookup key (`row_key`). Looking up `"user42#20261101"` jumps straight to the exact page in under 10 milliseconds—even across petabytes—but asking for `"everyone born in May"` without knowing their name forces flipping every page.',
    plainMeaning:
      'Google Cloud’s HBase-compatible wide-column NoSQL store engineered for millions of reads/writes per second at single-digit millisecond (`<10ms`) latency—strictly keyed by sorted `row_key`.',
    howToUse:
      'Design composite `row_key`s from low-to-high selectivity or salted prefixes (like `shard#tenant#reverse_ts`)—never lead with a monotonic timestamp!—so traffic spreads evenly across tablet nodes.',
    whatItIs:
      'LSM-tree distributed key-value / wide-column database built for high-throughput time-series, IoT telemetry, and online ML feature serving.',
    whyUsed:
      'Handles petabytes and millions of QPS with predictable `<10ms` p99 reads where traditional SQL row locks stall.',
    whatIsUsed:
      'Sorted `row_key` design, reverse timestamps (`Long.MAX - ts`), Column Families, Key Visualizer hotspot diagnostics, Change Streams.',
    howUsed:
      'Inspect Cloud Bigtable Key Visualizer regularly for bright diagonal/horizontal hotspot stripes caused by sequential keys or oversized rows (`>10MB`).',
    whereUsed:
      'Online ML Feature Stores, real-time ad-tech/fraud lookups, IoT sensor ingest, and financial market ticks.',
    tradeOff:
      'Supports NO multi-table SQL joins or secondary indexes natively—pair with BigQuery or Dataflow for ad-hoc analytical queries.',
    keywords: ['bigtable', 'cloud bigtable', 'row key', 'row_key', 'wide-column', 'key visualizer'],
  },
  {
    id: 'cloud-composer-airflow',
    term: 'Cloud Composer (Managed Apache Airflow)',
    category: 'GCP Orchestration',
    domain: 'dataops',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    fromScratch:
      'Think of Cloud Composer as the air-traffic control tower for your data jobs: it doesn’t haul luggage itself (BigQuery and Dataflow do the heavy lifting)—it just tells Task B to launch cleanly right after Task A finishes, retries failures, and alerts you if a flight is late.',
    plainMeaning:
      'Google Cloud’s fully managed Apache Airflow service orchestrating Python DAG workflows across BigQuery, Dataflow, Dataproc, and external SaaS APIs.',
    howToUse:
      'Keep heavy compute OUT of Composer workers (push SQL to BigQuery and Spark to Dataproc Serverless), use `deferrable=True` operators while polling, and make every task idempotent for backfills.',
    whatItIs:
      'Managed GKE-backed Airflow scheduler, Triggerer, metadata Postgres DB, and GCS DAG bucket.',
    whyUsed:
      'Automates complex multi-system pipelines with built-in retry policies, SLA callbacks, backfill CLI tools, and Google Cloud IAM integration.',
    whatIsUsed:
      'DAG Python files in GCS, `BigQueryInsertJobOperator(deferrable=True)`, `KubernetesPodOperator`, Composer 2/3 autoscaling.',
    howUsed:
      'Avoid running SQL/database calls at top-level Python module import time inside DAG files (which slows down the Scheduler loop every 30 seconds!).',
    whereUsed:
      'End-to-end GCP ELT orchestration, dbt Cloud/Core triggers, and Vertex AI training pipelines.',
    tradeOff:
      'Running pandas or large in-memory transforms directly inside Airflow workers crashes Composer pods—treat Airflow strictly as a thin orchestrator.',
    keywords: ['cloud composer', 'composer', 'dag scheduling', 'orchestrator'],
  },
  {
    id: 'google-cloud-dataform',
    term: 'Google Cloud Dataform (SQLX Workflows in BigQuery)',
    category: 'GCP ELT & SQL Modeling',
    domain: 'dataops',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    fromScratch:
      'If you already live inside BigQuery and want dbt-like SQL dependency chains, incremental updates, and automated quality assertions natively inside the GCP Console with zero extra servers to manage, Dataform uses `.sqlx` files to compile and run your BigQuery warehouse models.',
    plainMeaning:
      'Google Cloud’s native serverless ELT transformation service using `.sqlx` files (SQL + JavaScript config blocks) to build dependency-ordered BigQuery views, incremental tables, and assertions.',
    howToUse:
      'Declare table config + `assertions: { uniqueKey: [...], nonNull: [...] }` inside the `config {}` block of `.sqlx` files and link models using `${ref("clean_orders")}`.',
    whatItIs:
      'Native GCP BigQuery SQL compilation, lineage DAG, incremental orchestration, and assertion testing framework.',
    whyUsed:
      'Provides Git-backed version control, compilation validation, and automated BigQuery testing with zero external scheduler or infra cost.',
    whatIsUsed:
      '`.sqlx` config blocks, `${ref(...)}`, `type: "incremental"`, `bigquery.partitionBy`, built-in `assertions`, Release & Workflow configs.',
    howUsed:
      'Separate `assertions` for critical checks (failing downstream builds on PK duplicates) from `disabled`/warning checks during staging.',
    whereUsed:
      'BigQuery-centric analytics engineering teams wanting zero-infra native ELT.',
    tradeOff:
      'Strictly BigQuery-only—if your organization runs across Snowflake, Databricks, and Postgres, `dbt` offers broader cross-engine portability.',
    keywords: ['dataform', 'sqlx'],
  },
  {
    id: 'vertex-ai-platform',
    term: 'Vertex AI (Pipelines, Endpoints & Model Monitoring)',
    category: 'GCP Machine Learning & MLOps',
    domain: 'ml',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    fromScratch:
      'Building a model in a laptop Jupyter notebook is like baking one cupcake at home; Vertex AI is the commercial bakery: it runs automated Kubeflow training pipelines, registers approved model versions, serves live predictions with autoscaling, and rings alarms if incoming data shifts.',
    plainMeaning:
      'Google Cloud’s unified MLOps platform covering Kubeflow-based Vertex Pipelines, Model Registry, Vector Search, Explainable AI, Endpoints, and Model Monitoring.',
    howToUse:
      'Chain ingestion, evaluation gates, and blessing checks inside Vertex Pipelines (`kfp`), deploy only models that beat baseline metrics, and enable continuous drift/skew monitoring.',
    whatItIs:
      'End-to-end managed ML lifecycle and Generative AI platform on Google Cloud.',
    whyUsed:
      'Turns manual notebook scripts into reproducible, lineage-tracked, automatically monitored production ML services.',
    whatIsUsed:
      'Vertex AI Pipelines (`KFP`), Model Registry, Endpoints, Batch Prediction, Vertex Explainable AI, Vertex Model Monitoring.',
    howUsed:
      'Store training artifacts in GCS, log dataset lineage in BigQuery, and gate Endpoint promotion behind automated fairness & latency evals.',
    whereUsed:
      'Enterprise fraud/churn ML deployment, Kubeflow automation, and managed Gemini/Model Garden hosting.',
    tradeOff:
      '24/7 dedicated Prediction Endpoints incur continuous VM billing—use Batch Prediction or scale-to-zero Cloud Run when real-time latency is unnecessary.',
    keywords: ['vertex ai', 'kubeflow', 'model monitoring', 'model registry', 'vertex pipelines'],
  },
  {
    id: 'llmops-eval-guardrails-finops',
    term: 'LLMOps (Eval Pipelines, Semantic Cache, Guardrails & Token FinOps)',
    category: 'GenAI Production Ops',
    domain: 'genai',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    fromScratch:
      'Think of LLMOps like running a customer-service call center with AI agents: before changing a prompt, you test it against 500 golden Q&A examples (Evals), block bad inputs/PII leaks at the door (Guardrails / Model Armor), cache frequent identical questions (Semantic Cache), and route easy questions to cheap fast models (Model Routing).',
    plainMeaning:
      'Operational discipline for production LLM systems covering automated golden-set evaluations ("LLM-as-a-Judge"), prompt/guardrail safety, semantic/context caching, and token cost routing.',
    howToUse:
      'Gate every prompt or retrieval change behind a golden eval CI suite measuring groundedness + recall, route simple triage to Gemini Flash vs reasoning to Pro, and turn on Context Caching for huge static prompts.',
    whatItIs:
      'Production reliability, safety, evaluation, and FinOps practices specifically tailored for non-deterministic Generative AI applications.',
    whyUsed:
      'Small prompt edits can silently break formatting or increase hallucinations—without automated evals and token budgets, AI apps become brittle and expensive.',
    whatIsUsed:
      'Golden evaluation sets, RAGAS / Vertex GenAI Eval, Model Armor / PII redaction, Context Caching, Flash-vs-Pro tiered routing.',
    howUsed:
      'Log structured traces (`prompt_version`, `retrieved_doc_ids`, `latency_ms`, `tokens`, `user_feedback`) into BigQuery for continuous eval loops.',
    whereUsed:
      'Production enterprise RAG chatbots, agent workflows, and GenAI API gateways.',
    tradeOff:
      'Using an expensive frontier LLM as an automated judge on every single live request adds cost—run heavy LLM-as-a-Judge checks in CI and sampled async audits.',
    keywords: ['llmops', 'llm-as-a-judge', 'semantic cache', 'context caching', 'token cost', 'eval pipeline'],
  },
  {
    id: 'clean-rooms-data-sharing',
    term: 'Data Clean Rooms & Zero-Copy Sharing (Analytics Hub / Delta Sharing)',
    category: 'Privacy & Data Sharing',
    domain: 'cloud',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    fromScratch:
      'Imagine two rival banks wanting to count how many customers they share without showing each other their customer lists: a Data Clean Room locks both lists inside a glass box that ONLY lets out aggregate counts (like "14,200 shared users") while blocking queries that try to peek at a single person.',
    plainMeaning:
      'Privacy-preserving collaboration spaces (**Clean Rooms**) plus zero-copy cross-org dataset sharing (**BigQuery Analytics Hub**, **Delta Sharing**, **Snowflake Sharing**) that share insights without copying raw files or leaking PII.',
    howToUse:
      'Enforce minimum aggregation thresholds (e.g., `HAVING COUNT(DISTINCT user_id) >= 50` / k-anonymity), hash join keys cleanly, and restrict approved analysis templates.',
    whatItIs:
      'Governed cross-organization analytics combining cryptographic privacy rules (`k-anonymity`, differential privacy) with zero-copy storage sharing.',
    whyUsed:
      'Lets retailers, advertisers, and healthcare partners collaborate legally under GDPR/CCPA without shipping risky CSV/SFTP exports.',
    whatIsUsed:
      'BigQuery Data Clean Rooms & Analytics Hub, Snowflake Clean Rooms, Delta Sharing open protocol, differential privacy noise, aggregation thresholds.',
    howUsed:
      'Require both parties to register hashed identifiers, restrict queries to approved aggregate templates, and block `SELECT *` row exports.',
    whereUsed:
      'Ad-tech attribution matching, retail media networks, and multi-hospital research.',
    tradeOff:
      'Strict aggregation thresholds and differential-privacy noise prevent exact 1-user troubleshooting inside the clean room.',
    keywords: ['clean room', 'clean rooms', 'delta sharing', 'analytics hub', 'data sharing', 'differential privacy'],
  },
  {
    id: 'schema-evolution-drift',
    term: 'Schema Evolution & Schema Drift Handling',
    category: 'Data Lake & Pipeline Contracts',
    domain: 'dataops',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    fromScratch:
      'Suppose an app team adds a brand-new `"coupon_code"` field to order events overnight, or accidentally changes `"price"` from `19.99` to `"N/A"`. **Schema Evolution** cleanly accepts safe new columns automatically, while **Schema Drift** quarantines breaking type changes before they crash downstream dashboards.',
    plainMeaning:
      'Managing upstream structural changes—safely absorbing additive nullable columns (`mergeSchema`) while blocking or quarantining breaking renames and type incompatibilities.',
    howToUse:
      'Distinguish non-breaking additions (new optional field -> `mergeSchema` / `_rescued_data`) from breaking changes (dropped column or type mismatch -> route to DLQ + schema-registry alert).',
    whatItIs:
      'Controlled lifecycle management of column additions, renames, and type transitions between producers and analytical tables.',
    whyUsed:
      'Upstream microservice changes are the #1 cause of 3 AM ETL failures and silent null columns.',
    whatIsUsed:
      'Iceberg Schema Evolution (column IDs), Delta `mergeSchema`, Spark `_rescued_data`, Confluent Schema Registry compatibility rules (`BACKWARD`/`FULL`).',
    howUsed:
      'Enforce `BACKWARD` compatibility on streaming schemas (new optional fields only with defaults) and capture unexpected JSON blobs in a quarantine column.',
    whereUsed:
      'Kafka/Protobuf consumers, Databricks Auto Loader Bronze tables, and dbt Contracts.',
    tradeOff:
      'Blindly enabling `mergeSchema = true` on Bronze-to-Gold tables lets typos (`usr_id` instead of `user_id`) pollute production schemas silently.',
    keywords: ['schema evolution', 'schema drift', 'schema inference', 'mergeschema', 'schema registry'],
  },
  {
    id: 'late-arriving-facts-dims',
    term: 'Late-Arriving Facts & Late-Arriving Dimensions',
    category: 'Dimensional Modeling & Backfills',
    domain: 'modeling',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    fromScratch:
      'Suppose a package scan arrives at the warehouse at 9:00 AM, BEFORE the newly registered customer profile finishes syncing at 9:15 AM. Instead of dropping the package scan, you link it temporarily to an `"Unknown / Placeholder"` customer row (`_sk = -1` or inferred member) and patch the true link once the profile lands.',
    plainMeaning:
      'Handling real-world timing mismatches in warehouses where a Fact event arrives before its Dimension exists (Inferred Member), or an old Fact arrives days late needing historical SCD2 alignment.',
    howToUse:
      'Create an inferred placeholder dimension row (`is_inferred = TRUE`) or `-1` unknown `_sk` so the Fact loads immediately without failing referential integrity, then overwrite/re-key when the full dimension record arrives.',
    whatItIs:
      'Warehouse ETL synchronization patterns keeping Fact totals complete when Fact and Dimension pipelines arrive out of order.',
    whyUsed:
      'Prevents silent revenue drops caused by `INNER JOIN dim_customer` hiding facts whose dimension arrived 10 minutes late.',
    whatIsUsed:
      'Inferred Dimension placeholders, `-1 Unknown` Surrogate Key, SCD2 backfill stitching, and `LEFT JOIN` + `COALESCE(sk, -1)`.',
    howUsed:
      'Never drop a Fact row because its Dimension lookup missed—assign an inferred/placeholder `_sk` and run an automated reconciliation sweep.',
    whereUsed:
      'Real-time e-commerce orders, ad clicks arriving ahead of campaign syncs, and Kimball ETL warehouses.',
    tradeOff:
      'Updating Fact foreign keys retroactively breaks append-only immutability slightly—run `MERGE` or partition rewrites only on the recent 3-day lookback window.',
    keywords: ['late-arriving fact', 'late-arriving dimension', 'inferred member', 'late dimension'],
  },
  {
    id: 'snowpark-python-udfs',
    term: 'Snowpark Python (DataFrame Pushdown & Vectorized UDFs)',
    category: 'Snowflake Python',
    domain: 'warehouse',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    fromScratch:
      'Normally running Python on warehouse data means dragging millions of rows across the internet into your laptop RAM. **Snowpark** turns your Python DataFrame code into SQL/vectorized batches that execute directly INSIDE Snowflake’s own warehouse servers right next to the data.',
    plainMeaning:
      'Snowflake’s Python/Scala developer framework that translates DataFrame chains into pushed-down SQL and executes custom Python/ML logic inside secure Snowflake warehouse sandboxes without exporting data.',
    howToUse:
      'Prefer built-in `snowflake.snowpark.functions` (which compile 100% to native SQL!) first, and when custom Python libraries are needed, use `@vectorized` (`pandas` DataFrame/Series) batch UDFs instead of row-by-row scalar UDFs.',
    whatItIs:
      'Server-side Python runtime and lazy DataFrame API running directly on Snowflake compute warehouses.',
    whyUsed:
      'Eliminates slow data egress, preserves Snowflake RBAC/governance, and speeds up complex ML/text transforms via vectorized Pandas batches.',
    whatIsUsed:
      '`Session.table(...)`, lazy Snowpark DataFrames, `@udf` / `@vectorized` Pandas UDFs, Snowpark Stored Procedures.',
    howUsed:
      'Never call `.collect()` inside loops in Snowpark—chain `.filter().group_by().agg()` lazily and materialize with `.write.save_as_table(...)`.',
    whereUsed:
      'Snowflake Python ETL, Cortex/ML feature pipelines, and complex JSON parsing inside Snowflake.',
    tradeOff:
      'Scalar row-by-row Python UDFs pay Python interpreter overhead on every row—batch with Vectorized UDFs (`max_batch_size`) or pure Snowpark SQL functions.',
    keywords: ['snowpark', 'snowpark python'],
  },
  {
    id: 'googleyness-consulting-discovery',
    term: 'Googleyness & Cloud Consulting Discovery',
    category: 'Leadership & Cloud Consulting',
    domain: 'behavioral',
    fromScratch:
      'Great engineers don’t jump straight into naming fancy tools when a customer says "we want AI and real-time analytics"—they pause like a trusted doctor to ask where it hurts (budget, actual latency needed, security rules, team skills) and propose the simplest safe plan that solves the real problem.',
    plainMeaning:
      'Combining Google’s collaborative, low-ego, user-first leadership traits (**Googleyness**) with structured **Cloud Consulting Discovery** (uncovering real constraints, costs, risks, and adoption readiness before recommending architecture).',
    howToUse:
      'Lead answers by clarifying business goals, constraints, and existing pain points first; speak honestly about trade-offs (including when simpler batch beats expensive streaming); and show psychological safety and personal ownership ("I").',
    whatItIs:
      'Client-centric engineering discovery, ethical judgment, inclusive teamwork, and comfort navigating open-ended ambiguity.',
    whyUsed:
      'Technical brilliance fails if a solution blows client budgets, ignores compliance, or overwhelms the client team tasked with maintaining it after handoff.',
    whatIsUsed:
      'Discovery questions (SLAs, volumes, TCO, compliance, ops skills), thin-slice POCs, trade-off tables, and STAR+L personal stories.',
    howUsed:
      'Frame every Cloud Engineer answer around: 1) Uncover real constraints, 2) Compare 2 architectures transparently, 3) Plan secure migration & customer upskilling.',
    whereUsed:
      'Google Cloud Engineer (Data & AI) consulting rounds and Google Googleyness & Leadership interviews.',
    tradeOff:
      'Over-selling bleeding-edge services when a simple BigQuery SQL pipeline solves 95% of the client’s problem destroys trust fast.',
    keywords: ['googleyness', 'consulting', 'discovery', 'upskilling', 'client engagement', 'stakeholder', 'leadership'],
  },
  {
    id: 'marketing-attribution-first-last',
    term: 'First-Touch & Last-Touch Attribution',
    category: 'Product & Marketing Analytics',
    domain: 'sql',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    fromScratch:
      'Suppose a shopper clicks an Instagram ad on Monday, reads a Google blog on Wednesday, and buys a jacket from an email link on Friday. **First-Touch** gives 100% credit to Instagram (who introduced them), while **Last-Touch** gives 100% credit to Email (who closed the sale).',
    plainMeaning:
      'Marketing analytics rules that assign credit for a conversion (purchase/signup) to either the user’s earliest touchpoint (`FIRST_VALUE` / `rn = 1 ASC`) or most recent touchpoint (`LAST_VALUE` / `rn = 1 DESC`) within a lookback window.',
    howToUse:
      'Filter touchpoints occurring BEFORE the conversion (`touch_ts <= conv_ts` and within e.g. 30 days), order deterministically (`ORDER BY touch_ts, event_id`), and pick `ROW_NUMBER() = 1` or `FIRST_VALUE()`.',
    whatItIs:
      'Event-sequence credit assignment linking marketing ad clicks/views prior to a purchase event.',
    whyUsed:
      'Lets marketing teams measure which ad channels introduce new customers (First-Touch) vs which channels close sales (Last-Touch).',
    whatIsUsed:
      '`ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY touch_ts ASC)`, `FIRST_VALUE()`, `LAST_VALUE(... ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING)`.',
    howUsed:
      'Always constrain touches to `touch_ts <= conversion_ts` (never credit an ad clicked AFTER the checkout!) and handle conversions with zero ad touches (`Organic`).',
    whereUsed:
      'Ad-tech ROAS dashboards, growth marketing funnels, and customer acquisition SQL questions.',
    tradeOff:
      'Single-touch models ignore middle-funnel touches—multi-touch models split credit via Bridge table weights (`1.0 / touch_count`).',
    keywords: ['first-touch', 'last-touch', 'attribution', 'first touch', 'last touch'],
  },
  {
    id: 'catalog-federation-lineage',
    term: 'Catalog Federation & End-to-End Data Lineage',
    category: 'Lakehouse Governance & Metadata',
    domain: 'dataops',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    fromScratch:
      'Imagine a library network where instead of forcing three neighborhood libraries to dump all books into one building, a shared computer catalog lets readers search every shelf from one screen (**Catalog Federation**), while each book has a stamp showing which farm grew the paper and which printer bound it (**Lineage**).',
    plainMeaning:
      '**Catalog Federation** connects existing catalogs (Hive Metastore, AWS Glue, Iceberg REST) under one unified governance/query layer without rewriting files; **Lineage** maps table-to-table and column-to-column data flow from raw ingestion to BI charts.',
    howToUse:
      'Inspect SQL/Spark execution plans or OpenLineage events to trace upstream sources and downstream impact BEFORE renaming or dropping any column.',
    whatItIs:
      'Cross-engine metadata federation and automated dependency/column ancestry graphs.',
    whyUsed:
      'Lets multi-cloud teams avoid painful risky migrations while instantly answering "if this Kafka field breaks, which 14 executive dashboards break?"',
    whatIsUsed:
      'Iceberg REST Catalog, Unity Catalog Lakehouse Federation, BigQuery Dataplex Lineage, OpenLineage / Marquez, dbt `manifest.json`.',
    howUsed:
      'Emit OpenLineage events from Airflow/Spark/dbt and enforce CI impact checks so changing a Silver column alerts downstream Gold owners automatically.',
    whereUsed:
      'Multi-engine lakehouses (Spark + Trino + Snowflake + BigQuery) and enterprise compliance impact audits.',
    tradeOff:
      'Cross-catalog federated queries still pay object-read latency if underlying files are small or stored in a distant cloud region.',
    keywords: ['catalog federation', 'hive metastore', 'iceberg rest catalog', 'glue catalog', 'data lineage', 'lineage', 'openlineage'],
  },
  {
    id: 'cicd-data-pipelines',
    term: 'CI/CD for Data Pipelines (GitHub Actions, Dry-Runs & Slim CI)',
    category: 'DataOps & Testing',
    domain: 'dataops',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    fromScratch:
      'Just like pilots run a pre-flight checklist before takeoff instead of discovering a broken wing mid-air, Data CI/CD automatically checks SQL syntax, runs unit tests on tiny fake tables, and tests changed models on a cloned dev slice every time you open a Pull Request.',
    plainMeaning:
      'Automated Continuous Integration and Deployment (`GitHub Actions` / `Cloud Build`) verifying DAG syntax, SQL compile dry-runs, unit tests, and Slim CI warehouse runs before code merges to `main`.',
    howToUse:
      'Run fast local checks on every commit (`ruff`, `sqlfluff`, pytest DAG import test, BigQuery `--dry_run`), then spin up an ephemeral dev schema/clone (`--defer` in dbt) for modified models on PRs.',
    whatItIs:
      'Automated PR quality gates and safe blue/green or atomic deployment pipelines for SQL, dbt, Airflow, and Spark jobs.',
    whyUsed:
      'Catches broken column renames, circular DAGs, and syntax typos in 60 seconds during PR review instead of failing production at 2 AM.',
    whatIsUsed:
      'GitHub Actions, `dbt build --select state:modified+`, Zero-Copy Clones, BigQuery `--dry_run`, pytest unit fixtures.',
    howUsed:
      'Protect production tables behind Workload Identity / OIDC short-lived CI credentials (zero static JSON service keys!) and clean up PR dev schemas after merge.',
    whereUsed:
      'Every production dbt, Dataform, Composer/Airflow, Terraform, and PySpark repository.',
    tradeOff:
      'Running full-history backfills on every PR is slow and expensive—always test CI against small fixture subsets or Zero-Copy Clones.',
    keywords: ['ci/cd', 'github actions', 'cicd', 'continuous integration', 'dry-run'],
  },
  {
    id: 'sql-query-tuning-plans',
    term: 'SQL Query Tuning & Execution Plans (`EXPLAIN`)',
    category: 'SQL Performance',
    domain: 'sql',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    fromScratch:
      'Running `EXPLAIN` on a slow SQL query is like turning on Google Maps traffic view: instead of guessing why the drive took 2 hours, you see the exact bottleneck—maybe it scanned every street in the city (`Full Table Scan`) or hit a massive multi-lane merge jam (`Redistribute Shuffle`).',
    plainMeaning:
      'Reading query execution plans (BigQuery Execution Details, Snowflake Query Profile, Postgres `EXPLAIN ANALYZE`) to spot full-table scans, massive shuffles, spill-to-disk, and join blowups.',
    howToUse:
      'Check Bytes/Partitions Scanned vs Total first (partition pruning!), look for huge row jumps after joins (fan-out!), filter rows early before wide joins, and replace correlated subqueries with window/CTE passes.',
    whatItIs:
      'Diagnostic analysis of physical query operator trees, network shuffle bytes, memory spill, and pruning ratios.',
    whyUsed:
      'Often turns a 20-minute $50 query into a 3-second $0.10 query without changing cluster size.',
    whatIsUsed:
      '`EXPLAIN ANALYZE`, BigQuery Slot/Shuffle diagnostics, Snowflake Query Profile (`Partitions scanned`, `Spilled to remote`), sargable predicates.',
    howUsed:
      'Inspect the single slowest stage first: fix non-sargable `WHERE DATE(ts)` filters, pre-aggregate before joining, and eliminate `ORDER BY` without `LIMIT` inside intermediate CTEs.',
    whereUsed:
      'BigQuery/Snowflake/Postgres optimization, BI dashboard speedups, and SQL performance interviews.',
    tradeOff:
      'Micro-optimizing tiny 1,000-row lookup tables wastes engineering time—focus strictly on the largest multi-GB/TB scan and shuffle stages.',
    keywords: ['query tuning', 'explain analyze', 'execution plan', 'query profile', 'slot_ms', 'shuffling'],
  },
  {
    id: 'duckdb-polars-inprocess',
    term: 'DuckDB & Polars (Fast Single-Node Vectorized Engines)',
    category: 'Modern Data Engines',
    domain: 'python',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    fromScratch:
      'Spinning up a 20-server Spark cluster to process a 5GB Parquet file is like renting an 18-wheeler truck to bring home two bags of groceries. **DuckDB** (in-process columnar SQL) and **Polars** (Rust vectorized DataFrames) process 1GB–50GB locally on one beefy machine in seconds.',
    plainMeaning:
      'Lightweight, zero-cluster C++/Rust analytical engines (**DuckDB** for SQL, **Polars** for lazy DataFrames) using vectorized SIMD CPU execution and Arrow memory for fast single-node processing.',
    howToUse:
      'Use Polars `.lazy()` (`pl.scan_parquet(...)`) or DuckDB `SELECT ... FROM "s3://bucket/*.parquet"` so column projection and filter pushdown run automatically without loading everything into Pandas RAM.',
    whatItIs:
      'Embedded OLAP SQL (`DuckDB`) and Rust-powered Arrow DataFrame (`Polars`) engines built for single-node speed.',
    whyUsed:
      'Replaces slow single-threaded Pandas and avoids unnecessary Spark cluster startup cost & JVM overhead for medium datasets (<50–100GB).',
    whatIsUsed:
      '`duckdb.sql(...)`, `pl.scan_parquet(...)`, Arrow zero-copy interchange, streaming out-of-core execution.',
    howUsed:
      'Pick DuckDB/Polars when data fits single-node NVMe/RAM; scale up to Spark, BigQuery, or Snowflake when multi-TB distributed shuffles exceed one machine.',
    whereUsed:
      'Fast Python ETL microservices, AWS Lambda / Cloud Run batch transforms, local data exploration, and CI validation.',
    tradeOff:
      'Single-node engines hit vertical hardware RAM/disk ceilings on multi-terabyte joins that distributed warehouses handle seamlessly.',
    keywords: ['duckdb', 'polars', 'pandas vs polars', 'single-node'],
  },
  {
    id: 'kafka-flink-streaming',
    term: 'Apache Kafka & Apache Flink (Stateful Event Streaming)',
    category: 'Distributed Streaming Engines',
    domain: 'streaming',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    fromScratch:
      'Think of **Kafka** as a super-fast, replayable conveyor belt of numbered messages, and **Flink** as the continuous assembly worker standing next to it—keeping a tiny notebook (**RocksDB State**) to count clicks or spot fraud within milliseconds as each item rolls past.',
    plainMeaning:
      'The industry-standard open-source real-time duo: **Kafka** stores durable partitioned event logs for days, while **Flink** processes true event-by-event streams with sub-second stateful windows and Chandy-Lamport checkpoints.',
    howToUse:
      'Choose partition keys carefully to avoid hot partitions, keep Flink state bounded with TTL/Watermarks over incremental RocksDB checkpoints, and write idempotent sinks.',
    whatItIs:
      'Log-structured distributed event broker (`Kafka`) paired with true continuous stateful stream processor (`Flink`).',
    whyUsed:
      'Delivers true millisecond latency, exactly-once checkpointed state, and durable stream replay across multi-team microservices.',
    whatIsUsed:
      'Kafka topics/partitions/consumer groups, Flink `KeyedProcessFunction`, Event-Time Watermarks, RocksDB state backend, Chandy-Lamport checkpoints.',
    howUsed:
      'Keep Flink state small with window TTLs and store raw immutable Kafka events cleanly into Iceberg/Delta for unified batch replay.',
    whereUsed:
      'Real-time fraud scoring, dynamic Uber/DoorDash pricing, live telemetry alerts, and CDC pipelines.',
    tradeOff:
      'Self-managing Kafka + Flink clusters requires serious DevOps/SRE expertise—Cloud Dataflow + Pub/Sub offers serverless simplicity on GCP.',
    keywords: ['kafka', 'flink', 'apache flink', 'rocksdb', 'chandy-lamport', 'streaming engine'],
  },
  {
    id: 'cap-pacelc-consistency',
    term: 'CAP & PACELC Trade-offs (Consistency vs. Latency)',
    category: 'Distributed Systems Internals',
    domain: 'cloud',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    fromScratch:
      'Imagine two stores tracking the last concert ticket during a phone line outage (**Partition**): either you pause sales until the phones reconnect so you never double-sell (**Consistency / CP**), OR both stores keep selling and sort out any double-booking later (**Availability / AP**). **PACELC** adds: even when lines work fine (**Else**), do you wait for cross-country confirmation (**Consistency**) or reply instantly (**Low Latency**)?',
    plainMeaning:
      '**CAP** states that during a network partition (`P`), a distributed database must choose between strong Consistency (`C`) and Availability (`A`); **PACELC** extends it to normal healthy operation—balancing Latency (`L`) vs Consistency (`C`).',
    howToUse:
      'Match the rule to business risk: bank balances and inventory locks require `CP / PC` (Spanner), while likes/view counters or multi-region caches prefer `AP / EL` (Bigtable/Dynamo eventual consistency).',
    whatItIs:
      'Fundamental distributed systems theorem explaining why no distributed store gives zero-latency, 100% available, globally synchronous reads/writes simultaneously.',
    whyUsed:
      'Explains architectural choices between Cloud Spanner (global `PC/EC` via TrueTime) and Dynamo/Bigtable/Cassandra (`PA/EL` tunable quorum).',
    whatIsUsed:
      'Quorum consensus (`R + W > N`), Paxos/Raft leaders, TrueTime bounded clocks, Read-Your-Own-Writes session tokens.',
    howUsed:
      'Avoid paying global synchronous quorum latency on low-stakes telemetry—reserve strong cross-region consistency strictly for money, locks, and identity.',
    whereUsed:
      'Multi-region database selection, system design interviews, and Google Spanner/Bigtable architecture rounds.',
    tradeOff:
      'Strong global consistency adds speed-of-light round-trip latency (~50–150ms cross-continent) unless read replicas serve bounded stale snapshots.',
    keywords: ['cap', 'pacelc', 'eventual consistency', 'quorum', 'strong consistency'],
  },
  {
    id: 'concurrency-locks-isolation',
    term: 'Concurrency, Locking & Transaction Isolation Levels',
    category: 'Database & Runtime Concurrency',
    domain: 'storage',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    fromScratch:
      'Think of two people editing the same shared spreadsheet cell at once: **Locks** make the second person wait in line; **MVCC Snapshot Isolation** gives each reader a frozen clean photocopy of the sheet as of when they started so readers never block writers.',
    plainMeaning:
      'Rules controlling how concurrent readers and writers interact (`Read Committed`, `Repeatable Read / Snapshot`, `Serializable`) using locks, MVCC snapshots, or Optimistic Concurrency.',
    howToUse:
      'Always lock multiple resources in a consistent sorted order (`id_a < id_b`) to prevent deadlocks, use MVCC/Snapshot reads for analytics, and reserve Serializable/OCC checks for financial balances.',
    whatItIs:
      'Concurrency control semantics preventing dirty reads, lost updates, phantom rows, and thread deadlocks.',
    whyUsed:
      'Without clear isolation or thread locks, two parallel payments or ETL writers overwrite each other silently ("Lost Update").',
    whatIsUsed:
      'MVCC (Multi-Version Concurrency Control), Snapshot Isolation, Optimistic Concurrency Control (OCC), `SELECT ... FOR UPDATE`, lock ordering.',
    howUsed:
      'Prefer non-blocking MVCC snapshots for warehouse reads and short atomic `MERGE`/CAS updates on disjoint partitions for writers.',
    whereUsed:
      'Postgres/Cloud SQL transactions, Delta/Iceberg concurrent commits, and multi-threaded Python workers.',
    tradeOff:
      'Strict Serializable locking maximizes safety at the cost of lock contention and retry aborts under high write concurrency.',
    keywords: ['concurrency', 'isolation level', 'mvcc', 'deadlock', 'serializable', 'snapshot isolation', 'locking'],
  },
  {
    id: 'reservoir-sampling',
    term: 'Reservoir Sampling (Uniform Sample From Unknown Stream)',
    category: 'Streaming Algorithms',
    domain: 'python',
    excludeTracks: ['behavioral'],
    fromScratch:
      'Suppose cards slide past you one by one from a giant shuffled deck and you don’t know when it stops, yet you can only keep 5 cards in your hand. Reservoir Sampling gives each new `i`-th card a `k / i` chance of replacing a random card in your hand—mathematically guaranteeing every card seen had an equal chance!',
    plainMeaning:
      'An `O(N)` time, `O(K)` memory streaming algorithm that picks `K` uniformly random items from a stream whose total length `N` is unknown or too huge to store in RAM.',
    howToUse:
      'Fill your `reservoir` with the first `K` items; for each subsequent item at 0-based index `i >= K`, pick `j = random.randint(0, i)`, and if `j < K`, overwrite `reservoir[j] = item`.',
    whatItIs:
      'Single-pass randomized sampling algorithm maintaining a fixed-size `K` uniform random subset in constant bounded memory.',
    whyUsed:
      'Lets pipelines capture representative QA/audit samples from multi-billion-event Kafka streams or unknown-length NDJSON files without reading them twice.',
    whatIsUsed:
      '`reservoir` array of size `K`, `random.randint(0, i)` replacement probability `K / (i + 1)`, weighted Variant A-Res.',
    howUsed:
      'Seed the PRNG (`random.Random(seed)`) when deterministic reproducible sampling tests are required.',
    whereUsed:
      'Streaming log QA sampling, ML dataset downsampling, and distributed telemetry inspection.',
    tradeOff:
      'Requires visiting every element once (`O(N)`) and does not support weighted sampling unless you assign random priority keys (`u^(1/w)`) in a size-K min-heap.',
    keywords: ['reservoir sampling', 'uniform random sample'],
  },
  {
    id: 'bloom-filters',
    term: 'Bloom Filters (Space-Efficient Membership Test)',
    category: 'Probabilistic Data Structures',
    domain: 'storage',
    excludeTracks: ['behavioral'],
    fromScratch:
      'Imagine checking whether a book is definitely NOT in a library by glancing at a tiny punch-card index on the door: if any hole for that book is unpunched, the book is 100% NOT inside (skip walking the aisles!). If all holes are punched, it *might* be there so you go check the shelf.',
    plainMeaning:
      'A tiny bit-array filter using `k` hash functions that tells you in `O(1)` time either **"Definitely NOT present"** (100% accurate) or **"Probably present"** (tiny tunable false-positive rate).',
    howToUse:
      'Use Bloom Filters ahead of expensive disk seeks or database lookups (like Parquet Row Groups, Bigtable SSTables, or Spark `bloom_filter` skew joins) to skip non-matching blocks instantly.',
    whatItIs:
      'Memory-tiny probabilistic set membership bitset with zero false negatives and tunable false positives.',
    whyUsed:
      'Shrinks gigabytes of ID lookup sets down to a few megabytes inside RAM or Parquet file footers, cutting wasted disk I/O dramatically.',
    whatIsUsed:
      'Bit array + `k` independent hashes, Spark `F.bloom_filter`, Parquet/Delta Bloom Filter indexes, RocksDB SSTable Bloom Filters.',
    howUsed:
      'Size bit count `m` and hash count `k` from expected distinct items `n` and target false-positive rate `p`—never delete items from a standard Bloom Filter without a Counting Bloom Filter.',
    whereUsed:
      'Delta/Parquet point-lookup skipping, Bigtable/RocksDB read avoidance, and URL/dedup pre-filters.',
    tradeOff:
      'Standard Bloom Filters cannot delete items and always carry a small false-positive rate requiring a secondary exact check when positive.',
    keywords: ['bloom filter', 'bloom filters'],
  },
  {
    id: 'locf-forward-fill',
    term: 'LOCF (Last Observation Carried Forward)',
    category: 'Time-Series Imputation',
    domain: 'sql',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    fromScratch:
      'Think of a smart thermostat that only sends a message when the room temperature *changes*: if it sent `72°F` at 9:00 AM and stayed quiet at 9:05 AM and 9:10 AM, **LOCF** simply carries `72°F` forward into those quiet slots until a new reading arrives.',
    plainMeaning:
      'A time-series gap-filling rule that fills missing `NULL` readings with the most recent known non-null value before them—until a newer value (or max staleness limit) arrives.',
    howToUse:
      'In BigQuery/Postgres/Spark SQL use `LAST_VALUE(val IGNORE NULLS) OVER (PARTITION BY id ORDER BY ts ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)`; in SQLite (no `IGNORE NULLS`), build a forward-fill group with `COUNT(val) OVER (...)` then take `MAX(val)` per group!',
    whatItIs:
      'Forward gap-filling technique propagating prior state across sparse time-series grids.',
    whyUsed:
      'Keeps financial tick prices, IoT sensor readings, and daily account-balance snapshots continuous without showing false drops to `0` or `NULL`.',
    whatIsUsed:
      '`LAST_VALUE(val IGNORE NULLS)`, SQLite `COUNT(val) OVER (...)` + `MAX(val)` trick, `pandas.ffill(limit=N)`.',
    howUsed:
      'Pair LOCF with a `max_staleness` cutoff so a dead sensor that went offline 3 weeks ago doesn’t keep reporting stale numbers forever.',
    whereUsed:
      'Stock/crypto candle closing prices, daily balance snapshots, and IoT telemetry alignment.',
    tradeOff:
      'Carrying old values too far forward hides broken sensors—always add a staleness timeout or `is_imputed` boolean flag.',
    keywords: ['locf', 'last observation carried forward', 'forward fill', 'ignore nulls'],
  },
  {
    id: 'dynamic-partition-pruning',
    term: 'Dynamic Partition Pruning (DPP)',
    category: 'Spark & Warehouse Optimization',
    domain: 'pyspark',
    excludeTracks: ['behavioral', 'dsa', 'leetneet'],
    fromScratch:
      'Imagine joining a 10-year sales warehouse table to a tiny list of 3 promo weekends. Instead of opening all 3,650 daily sales folders just to throw 3,647 away during the join, **DPP** peeks at the 3 promo dates first and tells the reader to ONLY open those 3 folders.',
    plainMeaning:
      'A Spark 3+ runtime optimization where a filter applied to a small dimension table automatically generates a partition filter injected back into the huge partitioned fact table scan.',
    howToUse:
      'Ensure the huge table is partitioned on the join key (e.g. `sale_date`), the dimension side is small enough for a Broadcast Hash Join (or reuse exchange), and `spark.sql.optimizer.dynamicPartitionPruning.enabled = true`.',
    whatItIs:
      'Runtime join-driven partition skipping pushing dimension filter results back into the fact table file scanner.',
    whyUsed:
      'Cuts 90–99% of disk I/O on star-schema joins where filter criteria live on a dimension (`dim_date.is_holiday = TRUE`) instead of the fact table.',
    whatIsUsed:
      '`spark.sql.optimizer.dynamicPartitionPruning.enabled`, `DynamicPruningExpression` in Spark UI plan, Star Schema partitioned facts.',
    howUsed:
      'Avoid opaque Python UDFs or mismatched column types (`STRING` vs `DATE`) on join keys, which disable DPP injection.',
    whereUsed:
      'Spark 3+ Star Schema ETL, Databricks Photon star joins, and Iceberg/Delta partitioned fact scans.',
    tradeOff:
      'DPP only triggers when the fact table is partitioned on the join key and the dimension subquery is small enough to execute quickly first.',
    keywords: ['dynamic partition pruning', 'dpp'],
  },
  {
    id: 'dedup-pipeline-patterns',
    term: 'Deduplication Pipeline Patterns',
    category: 'ETL & Data Quality',
    domain: 'streaming',
    excludeTracks: ['dsa', 'leetneet'],
    fromScratch:
      'Think of receiving the same wedding RSVP postcard twice because the guest worried the first one got lost in the mail. A deduplication pipeline checks every incoming card against a guest-ID log (`event_id`), keeps strictly one canonical copy by clear tie-break rules, and blocks double-counting.',
    plainMeaning:
      'End-to-end engineering patterns for stripping duplicate messages, webhook retries, and overlapping batch extracts using deterministic keys and stateful windows or warehouse `ROW_NUMBER()` + `MERGE`.',
    howToUse:
      'Always define both a **dedup key** (e.g. `event_id` or `(user_id, action_ts)`) AND a **tie-breaker** (`ORDER BY ingest_ts ASC, raw_offset ASC`) so re-runs always keep the exact same survivor.',
    whatItIs:
      'Idempotent filtering across streaming state (`dropDuplicatesWithinWatermark`) or warehouse staging (`ROW_NUMBER() = 1` + `MERGE INTO`).',
    whyUsed:
      'At-Least-Once brokers, mobile network retries, and overlapping API sync windows guarantee duplicates—without dedup, revenue and click counts drift upward silently.',
    whatIsUsed:
      '`ROW_NUMBER() OVER (PARTITION BY event_id ... ) = 1`, Spark `dropDuplicates(["event_id"])` with watermark, `MERGE INTO` staging.',
    howUsed:
      'Deduplicate inside a staging CTE BEFORE joining or aggregating, and verify bounded watermark memory in streaming jobs.',
    whereUsed:
      'Webhook pipelines, ad-impression billing, CDC ingestion, and mobile clickstreams.',
    tradeOff:
      'Streaming exact dedup without a time watermark leaks memory unboundedly until executor OOM—always pair streaming dedup with a watermark or Bloom/KV store.',
    keywords: ['deduplication pipeline', 'dropduplicates'],
  },
  {
    id: 'state-machine-transitions',
    term: 'Event State Machine & Transition Validation',
    category: 'Streaming & Pipeline Logic',
    domain: 'python',
    excludeTracks: ['behavioral'],
    fromScratch:
      'Think of a package tracker: a parcel can go `ORDERED -> SHIPPED -> DELIVERED`, and never `DELIVERED -> ORDERED` backwards. A **State Machine** defines valid status steps so out-of-order network messages don’t overwrite `"DELIVERED"` backward with an old `"SHIPPED"` message.',
    plainMeaning:
      'Modeling entity lifecycles (`CREATED -> PAID -> SHIPPED -> DELIVERED`) with explicit allowed transitions and timestamp/monotonic guards so late out-of-order events never regress state.',
    howToUse:
      'Store an explicit `ALLOWED_TRANSITIONS` map and compare `(event_ts, status_rank)` against current state before updating—parking illegal out-of-order jumps in an audit/DLQ log.',
    whatItIs:
      'Finite-state transition table + monotonic version/timestamp ordering protecting mutable entity state.',
    whyUsed:
      'Prevents out-of-order Kafka messages or duplicate webhooks from marking an already-refunded or delivered order back to `"PENDING"`.',
    whatIsUsed:
      'Transition adjacency dict (`dict[State, set[State]]`), monotonic sequence/timestamp guard, dead-letter invalid transitions.',
    howUsed:
      'Check `new_ts >= curr_ts` and validate `(curr_state, new_state) in ALLOWED_TRANSITIONS` inside stateful stream processors or `MERGE` `WHEN MATCHED` clauses.',
    whereUsed:
      'Order fulfillment systems, payment processing state, job runners, and IoT device health.',
    tradeOff:
      'When a genuine early message arrives AFTER a later state (out-of-order delivery), strict forward-only state machines must buffer briefly or log reconciliation events.',
    keywords: ['state machine', 'transition', 'valid transitions'],
  },
  {
    id: 'utf8-multibyte-truncation',
    term: 'UTF-8 Byte-Safe String Truncation',
    category: 'Python & Binary Text',
    domain: 'python',
    excludeTracks: ['behavioral'],
    fromScratch:
      'In UTF-8 text, plain English letters like `"A"` take 1 byte, while emojis like `"🚀"` take 4 bytes. If a 10-byte limit slices right through the middle of `"🚀"` at byte 2, you leave broken half-emoji garbage bytes—safe truncation walks back to the last complete character boundary (`< 0x80` or `>= 0xC0`) first.',
    plainMeaning:
      'Trimming variable-width UTF-8 strings (`1–4 bytes` per character) to fit a strict `max_bytes` limit without cutting through multi-byte continuation bytes (`10xxxxxx`).',
    howToUse:
      'Encode with `.encode("utf-8")`, slice `b[:max_bytes]`, and while the cut edge lands on a continuation byte (`0x80 <= b <= 0xBF`, or if the cut lands inside an incomplete lead byte), step backward cleanly—or use `b[:max_bytes].decode("utf-8", errors="ignore")` ONLY after ensuring valid whole codepoints (actually `decode("utf-8", errors="ignore")` drops an incomplete trailing sequence cleanly!).',
    whatItIs:
      'Byte-budget UTF-8 clipping preserving valid Unicode codepoint boundaries across multi-byte characters and emojis.',
    whyUsed:
      'Prevents `UnicodeDecodeError` crashes in Kafka messages, VARCHAR(255) byte-capped databases, and fixed-size protocol headers.',
    whatIsUsed:
      '`s.encode("utf-8")`, UTF-8 continuation-byte mask `(byte & 0xC0) == 0x80`, `.decode("utf-8", errors="ignore")`.',
    howUsed:
      'Verify multi-byte boundaries (emoji = 4 bytes, CJK = 3 bytes, accented Latin = 2 bytes) and handle `max_bytes == 0` cleanly.',
    whereUsed:
      'Fixed-byte telemetry payloads, MySQL/Snowflake VARCHAR byte limits, and log shippers.',
    tradeOff:
      'Python `len(str)` counts Unicode characters, NOT bytes—always check `len(s.encode("utf-8"))` when measuring byte budgets.',
    keywords: ['multibyte', 'utf-8', 'utf8', 'truncation'],
  },
  {
    id: 'dsa-arrays-hashing-two-pointers',
    term: 'Linear Scan Patterns (Arrays, Hashing & Two Pointers)',
    category: 'DSA Core Patterns',
    domain: 'dsa',
    excludeTracks: ['behavioral'],
    fromScratch:
      'When looking for a match in a list, checking every pair one-by-one takes `N x N` time. Instead, either remember what you already saw on a quick scratchpad (**Hash Map/Set** for `O(1)` lookup), OR walk two fingers inward from opposite ends (**Two Pointers**) when the list is sorted.',
    plainMeaning:
      'Core `O(N)` array/string problem-solving patterns replacing nested loops with fast `dict`/`set` lookups, prefix/suffix passes, or converging `(left, right)` indices.',
    howToUse:
      'Ask first: is extra `O(N)` memory allowed (use `dict` / `set` / prefix sums)? Or is the input sorted / `O(1)` space required (use converging Two Pointers)?',
    whatItIs:
      'Foundational linear-time algorithm toolkit avoiding `O(N^2)` nested scans.',
    whyUsed:
      'Handles 100,000+ element interview inputs in milliseconds instead of timing out.',
    whatIsUsed:
      'Python `dict` / `set` / `Counter`, prefix-suffix product arrays, and converging `l, r` indices.',
    howUsed:
      'Trace empty `[]`, 1-element `[x]`, and duplicate elements step-by-step on paper before writing the loop.',
    whereUsed:
      'Blind 75 / NeetCode 75 array problems, log deduplication, and sorted stream joins.',
    tradeOff:
      'Sorting first to enable Two Pointers costs `O(N log N)` time and alters original array indices unless tracked separately.',
    keywords: ['arrays & hashing', 'arrays and hashing', 'product of array except self', 'contains duplicate'],
  },
];

export const GLOSSARY_FROM_SCRATCH_ANALOGIES: Record<string, string> = {
  'sql-select-projection':
    'Imagine picking only your favorite 3 items off a 50-item restaurant menu instead of ordering the whole kitchen—`SELECT` picks only the exact columns you need so queries stay fast and clean.',
  'sql-where-filtering':
    'Think of sorting mail at your front door and tossing junk flyers into recycling before you ever open envelopes—`WHERE` drops unwanted rows BEFORE any math or grouping happens.',
  'sql-distinct':
    'Like crossing out duplicate names on a party RSVP clipboard so each guest is listed strictly once—`DISTINCT` collapses identical duplicate output rows down to one.',
  'sql-order-by':
    'Think of sorting race finish times from fastest to slowest (or adding bib number if two runners cross in a photo finish)—`ORDER BY` sets an exact predictable row sequence.',
  'sql-limit-offset':
    'Like flipping straight to Page 2 of search results and reading only 10 items—`OFFSET` skips earlier rows and `LIMIT` stops after taking N rows.',
  'sql-group-by':
    'Picture sorting a big jar of mixed coins into separate stacks by penny, nickel, dime, and quarter, then counting the total of each stack—`GROUP BY` collapses matching rows into one summary row per bucket.',
  'sql-having':
    'Think of sorting apples into crates by farm (`GROUP BY`), and THEN keeping only crates weighing over 50 lbs (`HAVING`)—`WHERE` checks single apples before packing, `HAVING` checks finished crates.',
  'sql-inner-join':
    'Like matching wedding place cards to confirmed guest envelopes: only names appearing in BOTH piles get seated, while unmatched names on either side are left out.',
  'sql-self-join':
    'Imagine holding two copies of the same company directory side by side so you can look up each employee on the left and find their manager inside the exact same company list on the right.',
  'sql-cross-join':
    'Think of building a blank multiplication table or calendar grid pairing every student with every exam—creating every possible slot first so zero-attendance combinations show `0` instead of vanishing.',
  'sql-case-when':
    'Like a sorting machine on a factory belt ("if weight > 10kg label Heavy, else if > 3kg label Medium, else Light")—`CASE WHEN` checks conditions top-to-bottom per row and outputs matching labels or numbers.',
  'sql-count-distinct':
    'Imagine a coffee shop counting total cup receipts (`COUNT(*) = 500`) vs counting how many different regulars walked in (`COUNT(DISTINCT customer_id) = 180`), while skipping blank (`NULL`) slips.',
  'sql-union-all':
    'Think of stacking two printed pages of customer names one below the other (`UNION ALL` keeps every line fast), vs pausing to erase duplicate names across both pages (`UNION`).',
  'sql-string-funcs':
    'Like scrubbing messy handwritten forms—trimming extra spaces (`TRIM`), making letters lowercase (`LOWER`), or snipping area codes (`SUBSTR`)—so `" Alice "` and `"alice"` match cleanly.',
  'sql-string-agg':
    'Instead of printing five rows that say `Monday -> Apple`, `Monday -> Pear`, glue them onto one tidy line: `Monday -> "Apple, Pear"`.',
  'sql-date-math':
    'Think of counting calendar days between hotel check-in and check-out or grouping receipts into monthly folders—always using `< next_month` so `11:59 PM` orders never slip through the cracks.',
  'sql-three-valued-null':
    'In SQL, `NULL` means "blank / unknown" rather than empty text. Asking "does this sealed mystery box NOT equal 2?" gives "Unknown" instead of "Yes"—so `WHERE col != 2` silently hides `NULL` rows unless you write `IS NULL`.',
  'sql-float-division':
    'In many SQL engines, dividing whole numbers (`3 / 4`) acts like handing out whole pizzas and throwing away slices (`0`). Multiplying by `1.0` or `100.0` first keeps exact fractions.',
  'sql-gaps-islands':
    'Imagine a runner logging calendar dates (`Jan 1, Jan 2, Jan 3`, then skipping to `Jan 7`). Numbering runs `1, 2, 3, 4` and subtracting gives the same anchor date (`Dec 31`) for the first 3 days and `Jan 3` for the jump—grouping unbroken streaks in one pass!',
  'partition-by':
    'Picture classroom students lining up separately by homeroom grade to get ranked without collapsing each grade down to 1 single number—every student keeps their own row with their grade rank attached.',
  'order-by-window':
    'Just like people standing in a grocery line need a clear "who arrived first" rule (plus ticket number for ties), `ORDER BY` inside `OVER(...)` locks the step-by-step sequence for running totals and `LAG()`.',
  'rows-between':
    'Think of looking out a train window counting strictly the last 6 train cars behind you (`ROWS BETWEEN 6 PRECEDING AND CURRENT ROW`), regardless of how many miles lie between them.',
  'range-between':
    'Instead of counting the last 6 cars, look at everyone standing within 6 meters behind you (`RANGE BETWEEN`)—if two cars sit at the same spot (ties), both are included together.',
  'sql-last-first-value':
    'Like checking the very first receipt or very last receipt inside each customer folder—just remember to tell SQL to look all the way to the bottom of the folder (`UNBOUNDED FOLLOWING`) for `LAST_VALUE()`.',
  'sql-lag':
    'Imagine flipping through daily diary pages and comparing today’s weight with yesterday’s page right next to it (`LAG(..., 1)`)—the very first diary day has no yesterday (`NULL`).',
  'sql-lead':
    'Think of reading an appointment calendar and peeking down one line to see when the NEXT appointment starts (`LEAD(..., 1)`), so you know when the current slot ends.',
  'sql-row-number':
    'Like a bakery ticket dispenser handing out strictly unique numbers `1, 2, 3, 4` per group—even if two customers arrive at the same second, a tie-breaker decides who gets ticket #1.',
  'sql-rank':
    'Just like Olympic podium medals: if two sprinters tie for Gold (`#1, #1`), nobody gets Silver (`#2` is skipped) and the next finisher takes Bronze (`#3`).',
  'sql-dense-rank':
    'Like school honor roll tiers: if two students tie for Top Tier (`#1, #1`), the next highest score still gets Tier `#2` with zero skipped numbers.',
  'qualify-clause':
    'Normally SQL makes you put `ROW_NUMBER()` in a step-1 box (`CTE`) before filtering `rn = 1` outside; `QUALIFY` lets modern warehouses write that filter right at the bottom of the query like a shortcut.',
  'sql-coalesce':
    'Think of checking a contact list in order: try mobile phone first, if blank try work phone, if blank show `"N/A"`—`COALESCE` returns the first non-blank (`non-NULL`) fallback.',
  'sql-nullif':
    'Dividing by zero crashes queries just like slicing a pie among 0 people throws an error. `NULLIF(total, 0)` turns `0` into blank `NULL` right before dividing so SQL safely returns `NULL` instead of crashing.',
  'left-join-on-vs-where':
    'Imagine listing every city park on the left and attaching summer concerts on the right (`LEFT JOIN`): if you check `"concert_month = July"` at the outer door (`WHERE`), parks with zero concerts fail the check and get kicked out!',
  'not-exists-vs-not-in':
    'Checking `id NOT IN (1, 2, NULL)` is like asking "is Bob guaranteed NOT to match any card in this stack, including that face-down mystery card (`NULL`)?" Since you cannot be sure, SQL refuses every row—`NOT EXISTS` safely checks row by row.',
  'sql-cte':
    'Think of `WITH step1 AS (...)` like chopping vegetables into clean labeled prep bowls before cooking the final dish—so complex SQL reads clearly step-by-step instead of one tangled nested pot.',
  'cte-with-recursive':
    'Like climbing a family tree or org chart where each step asks "find the boss of the people I found in the previous step" until reaching the CEO at the top.',
  'unnest-array-agg':
    'Imagine unpacking a shopping bag holding `[milk, eggs, bread]` into three separate receipt lines (`UNNEST`), or packing three receipt lines back into one shopping bag (`ARRAY_AGG`).',
  'merge-upsert':
    'Think of syncing an address book: if a friend’s name is already inside, update their phone number; if they are new, write a fresh line—all in one atomic sweep (`MERGE INTO`).',
  'ratio-of-sums':
    'Suppose Store A had 1 sale out of 1 visitor (100%) and Store B had 1 sale out of 99 visitors (1%). Simply averaging `(100% + 1%) / 2 = 50.5%` is totally wrong—you add total sales (`2`) divided by total visitors (`100`) = `2%`!',
  'sql-relational-division':
    'Like checking which job applicants possess EVERY skill on a 4-skill checklist: merely matching one skill isn’t enough—their count of distinct matching skills must equal the full checklist size (4).',
  'broadcast-join':
    'Imagine 20 chefs in a huge kitchen each needing a tiny 1-page spice chart: instead of mailing 10-ton crates of ingredients back and forth, you hand each chef a photocopy of the 1-page spice chart (`broadcast`).',
  'key-skew':
    'Picture 200 supermarket checkout lanes where 199 lanes finish in 2 seconds while 1 lane has a single shopper with 50,000 items (`NULL` or VIP ID)—everyone waits on that one overloaded lane.',
  'salting':
    'If one supermarket shopper has 50,000 items overloading 1 lane, hand 10 helpers a random cart tag (`0..9`) to ring up parts in parallel, then add the 10 subtotals together at the end.',
  'spark-aqe':
    'Like a GPS app recalculating traffic mid-trip instead of sticking blindly to a static printed map—AQE checks actual data sizes between Spark stages to merge tiny tasks or split jammed keys on the fly.',
  'spark-spill':
    'When your kitchen counter (worker RAM) overflows with mixing bowls, you start stacking bowls onto the slow floor hallway (**Disk Spill**)—and if even the floor runs out, the kitchen shuts down (**OOM crash**).',
  'spark-shuffle':
    'Think of sorting a giant deck of cards across 10 helpers: trimming torn cards (**narrow transform**) stays at each helper’s desk, while grouping all Aces together (**wide shuffle**) forces helpers to toss cards across the room.',
  'spark-repartition-coalesce':
    'Imagine merging 100 half-empty moving boxes: `coalesce()` simply tapes nearby boxes together on the spot without unpacking, while `repartition()` dumps everything out across the floor to pack evenly sized boxes.',
  'table-partitioning':
    'Like storing yearly tax receipts in separate dated folders (`2026-11-01`, `2026-11-02`)—when an auditor asks about Tuesday, you pull just Tuesday’s folder instead of dumping the whole filing cabinet.',
  'partition-pruning':
    'If labels on cabinet folders say `"2026-11-01"`, filtering cleanly with `dt >= "2026-11-01"` lets the clerk skip 999 other folders untouched—whereas scrambling the date with `YEAR(dt)` blinds the clerk.',
  'table-clustering':
    'Once inside Tuesday’s folder, imagine sorting receipts alphabetically by `customer_id` (`CLUSTER BY`) so finding Customer #42 checks only the middle 3 pages instead of all 10,000 pages.',
  'bigquery-slots':
    'Think of BigQuery Slots like shared kitchen chefs: On-Demand rents chefs per plate scanned (`bytes_billed`), while Editions/Reservations give dedicated chef teams so monthly accounting never stalls behind BI dashboards.',
  'bigquery-storage-finops':
    'BigQuery On-Demand charges like reading utility meters by total columns scanned (`SELECT *` opens all 100 columns!). Reading only 3 columns inside 1 date partition turns a $250 bill into pennies.',
  'snowflake-micro-partitions':
    'Snowflake quietly packs every table into neat sealed 50–500MB boxes and writes the min/max IDs on the outside lid—so queries read only the few boxes whose range matches your `WHERE` filter.',
  'dynamic-tables-vs-streams':
    'Dynamic Tables act like a smart thermostat keeping summary tables within `"5 minutes"` freshness automatically; Streams + Tasks act like a programmable timer + checklist for custom multi-step CDC scripts.',
  'snowpipe-streaming':
    'Snowpipe acts like an automated mailroom loader copying new cloud files the second they land; Snowpipe Streaming acts like a pneumatic tube sending live event rows straight into tables without waiting to bundle files.',
  'cortex-ai':
    'Like bringing an AI translator right inside the secure bank vault instead of emailing confidential customer files out to third-party servers—Cortex runs LLM and vector search directly inside Snowflake SQL.',
  'parquet-row-groups':
    'Imagine stacking 100,000 survey forms not line-by-line, but cutting all `"Age"` answers into one neat stack and all `"Country"` answers into another inside 128MB blocks—scanning only `"Country"` touches 1% of disk!',
  'columnar-compression':
    'Because a column holds identical data types side-by-side (`USA, USA, USA, USA...`), storing `"USA x 10,000"` (**RLE**) or short number codes (**Dictionary**) shrinks files up to 10x smaller than CSV.',
  'predicate-pushdown':
    'Think of reading the `"Min: $10, Max: $45"` sticker on a shipping crate before prying it open: if you need orders `> $500`, you leave the whole crate closed on disk.',
  'delta-lake-log':
    'Imagine a museum library where books (Parquet files) are never erased in place; instead, an official numbered clipboard (`_delta_log`) tracks which files belong to Version 1, Version 2, and rejects two editors overwriting the same page blindly.',
  'apache-iceberg':
    'Like a universal library card catalog (`metadata.json` -> manifests) sitting over S3/GCS Parquet books so Spark, Trino, BigQuery, and Snowflake all read the exact same clean table snapshot safely.',
  'small-file-compaction':
    'Reading 10,000 tiny 50KB sticky notes takes 100x longer than reading 2 clean 250MB binders because of opening overhead—compaction (`OPTIMIZE`) periodically binds tiny streaming files into clean large files.',
  'zero-copy-cloning':
    'Like handing your coworker a shortcut folder pointing to the same read-only blueprint files (`CLONE`)—instant copy in 1 second with zero extra disk cost unless they edit a specific page.',
  'time-travel-snapshots':
    'Think of Git history for your data warehouse (`VERSION AS OF`): if a buggy script deletes production rows at 2 PM, you query or restore the exact 1:59 PM snapshot in seconds.',
  'deletion-vectors':
    'Instead of reprinting an entire 500-page phone book just to cross out 3 numbers, you tape a tiny sticky-note bitmap (`Deletion Vector`) on the cover listing which 3 lines to skip when reading.',
  'photon-vectorized-engine':
    'Instead of reading and checking one spreadsheet cell at a time in slow loops, Photon processes thousands of typed numbers packed side-by-side inside the CPU cache in one vectorized hardware burst.',
  'unity-catalog-governance':
    'Think of one master security badge desk (`catalog.schema.table`) tracking every table, file volume, column lineage link, and PII mask across every analytics team.',
  'data-semantics':
    'Like package shipping guarantees: **At-Most-Once** drops a package if the truck breaks down; **At-Least-Once** re-ships until signed (safe, maybe duplicates); **Exactly-Once** checks the receipt ID so two deliveries never double-charge.',
  'event-time':
    'If a hiker sends a photo at 1:00 PM with no signal and their phone uploads it at 4:00 PM, **Event Time** is `1:00 PM` (when the photo actually happened).',
  'ingestion-time':
    'When that hiker’s delayed `1:00 PM` photo finally reaches the cloud mailbox at `4:00 PM`, the mailbox stamps **Ingestion Time** = `4:00 PM` so daily sweeps know they haven’t processed it yet.',
  'processing-time':
    'If your kitchen server finishes printing the delayed photo at `4:02 PM`, **Processing Time** is `4:02 PM` (only useful for server speed audits, never for deciding when the photo was taken!).',
  'watermarks':
    'Imagine an election clerk waiting until 9:15 PM before tallying the 9:00 PM ballot box (`15-minute watermark`): normal late mail gets counted inside the window instead of waiting forever.',
  'allowed-lateness':
    'Even after closing the 9:00 PM ballot tally at 9:15 PM, **Allowed Lateness** keeps the ledger open 1 extra hour for straggler corrections, and routes mail arriving tomorrow to a special side audit pile (**Side Output**).',
  'delta-processing-mode':
    'Instead of washing every dish in the whole restaurant cabinet every night (`Full Refresh`), **Delta Mode** washes only the dishes dirtied since yesterday (`Incremental`).',
  'pagination':
    'Paging with `OFFSET 10000` is like counting past 10,000 people in line from #1 every time you turn a page; **Cursor/Keyset** drops a bookmark at `(last_ts, last_id)` and jumps straight to the next page!',
  'idempotency-dedup':
    'Think of an elevator call button: pressing it 1 time or 10 times produces the exact same outcome (1 elevator arrives)—**Idempotency** ensures pipeline retries never double-count revenue.',
  'backpressure':
    'When a highway tollbooth slows down, ramp meters hold new cars back smoothly (**Backpressure**) instead of letting cars pile into an impossible gridlock crash.',
  'dead-letter-queue':
    'Like a post office setting aside unreadable smeared envelopes in a separate "Inspect Later" bin (**DLQ / Quarantine**) so the rest of the town’s mail still delivers on time.',
  'cdc-change-data-capture':
    'Instead of taking a full 10-hour photocopy of an encyclopedia every night, **CDC** watches the database’s live edit ledger (WAL/binlog) and streams only lines added, edited, or deleted.',
  'python-generators':
    'Think of sipping soup with a spoon (`yield` one row at a time) instead of trying to pour an entire 50-gallon cauldron into your mouth all at once (`.readlines()` OOM crash).',
  'dst-utc-timezones':
    'Clocks in New York jump forward and repeat `1:30 AM` every year during Daylight Saving Time; normalizing everything to universal **UTC** is like keeping one steady aviation clock worldwide.',
  'rate-limiting-backoff':
    'When a busy store says "Slow down, too many requests (429)", politely waiting `1s -> 2s -> 4s + random jitter` keeps everyone from slamming the door at the exact same second.',
  'protobuf-varint-encoding':
    'Instead of writing `"00000005"` in 8 bulky boxes every time, **Varint** uses 1 tiny box for small numbers and sets a tiny `"more boxes follow"` flag (`0x80`) only for giant numbers.',
  'optimistic-concurrency':
    'Like editing a shared wiki page without locking anyone else out: you write your draft, and right when clicking Save, the wiki checks "did anyone else change this exact section?"—if yes, refresh & retry.',
  'dsa-hash-map':
    'Think of a library coat-check ticket (`dict`): instead of searching 1,000 jackets one by one (`O(N)`), you look up Ticket `#42` and grab it immediately in `O(1)`.',
  'dsa-hash-set':
    'Like a bouncer’s stamped guest list (`set`): checking `"is this badge already inside?"` takes 1 instant glance (`O(1)`) instead of re-reading the entire line.',
  'dsa-two-pointers':
    'Imagine checking whether a word reads the same backward (`"racecar"`) by placing one finger on the first letter and one on the last letter, stepping both fingers inward toward the center.',
  'dsa-intervals':
    'Picture highlighter marks on a daily planner (`[9:00–10:30]`, `[10:00–11:30]`): sorting them by start time lets you merge overlapping blocks in one clean sweep (`[9:00–11:30]`).',
  'dsa-sliding-window':
    'Like sliding a magnifying frame along a row of numbers—each step adds 1 new number on the right and trims expired ones on the left instead of recounting the whole window from zero.',
  'dsa-deque':
    'Think of a double-ended train platform (`deque`) where passengers can board at the back AND step off the front in `O(1)` instant time (unlike a single-end list where front removal shifts every car).',
  'dsa-stack':
    'Picture a spring-loaded stack of cafeteria trays (**LIFO**): whichever tray you placed on top last (`append`) is the very first tray you lift off (`pop`)—perfect for matching open/close brackets.',
  'dsa-binary-search':
    'Think of guessing a number from 1 to 1,000 or opening a dictionary right in the middle: cutting the remaining pages in half every guess finds the word in ~10 steps instead of 1,000.',
  'dsa-linked-list':
    'Like a scavenger hunt where each clue envelope holds the address of the next envelope—adding a fake starter clue (`dummy`) makes changing the first step effortless.',
  'dsa-fast-slow':
    'Picture two joggers on a circular track where Runner B runs twice as fast as Runner A: if the track loops, Runner B will eventually lap and meet Runner A; on a straight path, Runner A lands at the halfway point when Runner B hits the finish!',
  'dsa-binary-tree-dfs':
    'Like exploring a family tree or folder maze by walking all the way down one branch until hitting an empty dead end (`if not node:`), then climbing back to combine answers upward.',
  'dsa-bfs-level':
    'Think of ripples spreading outward in rings when you drop a pebble in a pond—**BFS** visits every neighbor 1 hop away before touching anything 2 hops away, guaranteeing shortest paths.',
  'dsa-bst':
    'In a well-ordered filing tree (**BST**), every folder down the left branch must stay strictly smaller than ALL ancestors above it—not just smaller than its immediate parent!',
  'dsa-trie':
    'Think of a phone-autocomplete tree where `"app"`, `"apple"`, and `"apply"` share the exact same `a -> p -> p` hallway before branching into separate rooms.',
  'dsa-heap':
    'Picture an emergency room triage board (`min-heap`): instead of sorting all 500 patients constantly, the single most urgent case always floats straight to the top spot (`heap[0]`).',
  'dsa-topological-sort':
    'Like getting dressed in the morning (`socks before shoes, shirt before jacket`): **Topological Sort** lists tasks whose prerequisites (`indegree == 0`) are done first and spots impossible circular loops.',
  'dsa-graph-traversal':
    'Like exploring interconnected island bridges while leaving chalk checkmarks (`visited`) on every island you touch so you never walk in circles forever.',
  'dsa-dp':
    'Imagine computing `"1+1+1+1+1 = 5"` and saving `5` on a sticky note (`dp[]`)—when asked `"what’s that plus 1?"`, you glance at the sticky note (`5 + 1 = 6`) instead of recounting from scratch!',
  'dsa-backtracking':
    'Like solving a maze with pencil and eraser: pick a turn, walk forward, and if it hits a wall, erase that chalk line (`pop()`) and try the next turn.',
  'dsa-bit-manipulation':
    'Like flipping switches directly on an electrical breaker panel (`0/1` bits): pairing identical switches with XOR (`x ^ x = 0`) cancels duplicates out in zero extra space.',
  'dsa-greedy':
    'Like picking the biggest coin first when making standard change—taking the best immediate local move without looking back (works brilliantly when proven, breaks on tricky counterexamples!).',
  'scd-type-2':
    'Suppose a customer upgraded from Silver to Gold on June 1st. Instead of erasing `"Silver"`, **SCD Type 2** closes the Silver row (`effective_to = May 31`) and opens a fresh Gold row (`effective_from = June 1`) so last May’s orders stay credited to Silver.',
  'surrogate-vs-natural-key':
    'Your driver’s license number stays the same across renewals (**Natural Key**), while each specific renewal card gets its own unique print ID (**Surrogate Key `_sk`**) so joins hit the exact snapshot fast.',
  'grain-fan-out':
    'Suppose 1 receipt worth $100 has 5 itemized apple/bread lines. Joining the $100 receipt total directly to the 5 item lines turns your report into `5 x $100 = $500` unless you keep Grains separate!',
  'bridge-table':
    'When 1 pizza order uses 2 discount promo codes, a **Bridge Table** sits in between with `weight_factor = 0.5` each so revenue adds back up to 100% instead of doubling.',
  'data-vault-2':
    'Think of a banking archive separating ID numbers (**Hubs**), relationship links (**Links**), and dated history folders (**Satellites**) so 10 source systems load simultaneously with zero overwrite.',
  'hybrid-rag-rrf':
    'Like searching for a part using BOTH a librarian who knows exact part serial codes (**BM25 keywords**) AND a helper who understands plain descriptions (**Vectors**), then merging their top ranked lists (**RRF**).',
  'embedding-vector-search':
    'Imagine placing every book on a 3D map where cookbooks cluster near recipes and Python manuals cluster near coding guides—Vector Search grabs nearby neighbors in milliseconds.',
  'bigquery-ai-generate':
    'Instead of downloading 100,000 customer reviews to a separate Python server just to call Gemini, `AI.GENERATE` lets BigQuery ask Gemini directly inside your SQL `SELECT` statement.',
  'agentic-adk-mcp-a2a':
    'Think of an AI office assistant: **MCP** is the USB plug connecting it safely to read-only databases; **A2A** lets specialists delegate across teams; **Model Armor** checks every message at security.',
  'asof-point-in-time-join':
    'Imagine checking a driver’s car insurance policy AT THE EXACT MINUTE of a crash (`policy_ts <= crash_ts`)—never peeking at a policy upgrade bought two days after the accident!',
  'label-leakage-training-serving-skew':
    '**Label Leakage** is letting a student study tomorrow’s answer key (`"account_closed"`) before predicting fraud; **Training-Serving Skew** is practicing on an English math test (`SQL`) and taking the live exam in French (`Python`).',
  'feature-drift-psi':
    'Like a smoke alarm noticing that today’s live user ages or card amounts shifted sharply away from last month’s training baseline (`PSI > 0.2`)—signaling upstream bugs or changing behavior.',
  'h3-s2-geospatial':
    'Instead of running slow geometry math over winding city street borders, **H3 / S2** tiles the Earth into numbered honeycomb hexagons or grid squares so matching points to zones becomes an instant integer ID match.',
  'dbt-incremental-strategies':
    'Like updating a photo album daily: `insert_overwrite` swaps out only Tuesday’s whole album page at once, whereas `merge` opens specific pages to update individual changed photos by ID.',
  'write-audit-publish':
    'Think of printing a newspaper draft in a back room (**Write**), proofreading every fact and number (**Audit**), and ONLY pushing it onto newsstands (**Publish**) if every check passes.',
  'airflow-deferrable-sensors':
    'Instead of paying a skilled chef (Airflow worker slot) to stand staring at a boiling kettle for 3 hours, **Deferrable Operators** let a tiny kitchen timer (`Triggerer`) watch the clock and wake a chef only when ready.',
  'pubsub-kafka':
    'Think of **Pub/Sub or Kafka** as a durable, weatherproof sorting conveyor belt between apps and warehouses: even if the warehouse shuts down for 2 hours, events wait safely on the belt for replay.',
  'dataflow-beam':
    'Like an automated smart parcel conveyor that automatically adds extra sorting lanes during Black Friday bursts (**Autoscaling**), waits cleanly for delayed rural trucks (**Watermarks**), and routes damaged boxes aside (**Side Outputs**).',
  'dataplex-governance':
    'Think of a city-wide building inspector + card catalog tracking every warehouse table, running nightly data-quality checks, tracing where data came from, and locking down PII columns.',
  'semantic-layer-bi':
    'Instead of Finance and Marketing inventing two different spreadsheets for "Active Revenue", a **Semantic Layer** writes the official company formula once, while **Materialized Views + BI Engine** keep it warm in RAM.',
  'sli-slo-error-budget':
    '**SLI** is the speedometer reading ("99.94% batches on time"); **SLO** is the speed limit goal ("99.9%"); **SLA** is the customer contract refund rule; **Error Budget** (`0.1%`) is how much room for hiccups remains before freezing risky deploys.',
  'shadow-run-cutover':
    'Like testing a brand-new electric train alongside the legacy diesel train on the same live schedule for 14 days—comparing arrival times to the millisecond before retiring the old engine.',
  'behav-starl':
    'Think of telling a gripping 2-minute movie scene instead of reading a resume bullet: quick setup (**S/T**), what **I** personally decided and built (**A**), hard measurable numbers (**R**), and 1 honest lesson learned (**L**).',
  'behav-ambiguity':
    'Like walking into a dark messy room where everyone says "build something fast"—good engineers turn on a flashlight first (ask clarifying goals, build a tiny thin-slice test, align on success metrics).',
  'behav-stakeholder':
    'When a VP insists on an expensive bad idea, treat it like troubleshooting together at a whiteboard: listen for their underlying deadline or cost worry, bring side-by-side numbers, and co-own the best trade-off.',
  'behav-postmortem':
    'When an airplane part fails, aviation investigators fix the missing inspection checklist ("how did the system let this happen?") rather than firing the mechanic—creating safer automated guardrails for everyone.',
  'hash-partitioning-modulo':
    'Like assigning every customer ID to one of 8 permanent bank tellers using a repeatable stamp (`SHA-256`)—unlike Python’s built-in `hash()`, which scrambles tellers randomly every time the building reopens!',
  'streaming-window-types':
    '**Tumbling** cuts time into neat back-to-back 5-minute boxes (`9:00–9:05, 9:05–9:10`); **Sliding** snaps overlapping frames every minute; **Session** stays open while a user keeps clicking and closes after 30 quiet minutes.',
  'rag-document-chunking':
    'Think of slicing a recipe book by chapter headings with a 2-sentence overlap across page turns—never slicing right through the middle of an ingredient list or code snippet.',
  'schema-contract-validation':
    'Like an airport luggage size sizer at the boarding gate: validating exact column names, types, and non-null checks BEFORE data boards the pipeline catches `"$19.99"` text bugs early.',
  'producer-consumer-buffer':
    'Think of a donut conveyor counter holding at most 12 boxes (`maxsize=12`): bakers pause politely when the counter is full, and cashiers wait calmly when empty—stopping memory from overflowing.',
  'regex-log-parsing':
    'Like building a reusable cookie-cutter template (`re.compile`) ONCE before stamping millions of raw server log lines into neat `(ip, timestamp, status, bytes)` columns.',
  'hierarchy-bridge-flattening':
    'Instead of walking step-by-step down 6 nested folders every query (`Electronics -> Audio -> Earbuds`), a **Closure/Bridge table** pre-lists every ancestor-descendant pair so SQL rolls up subtrees in 1 flat join.',
  'hyperloglog-cardinality':
    'Imagine guessing how many unique lottery players entered a million-person stadium without writing down a million names—by spotting the rarest streak of leading zeroes on ticket hashes using only ~1.5KB!',
  'bulk-cloud-transfer':
    'Sending 500 TB over an average office internet pipe takes over a month—shipping a locked armored hard-drive suitcase (**Transfer Appliance / Snowball**) gets history to the cloud in days while fiber syncs new daily changes.',
  'arrow-storage-read-api':
    'Instead of downloading warehouse rows one slow JSON envelope at a time, **Arrow + Storage Read API** streams pre-packed columnar memory blocks directly in parallel over gRPC straight into Python/PyTorch.',
  'cloud-native-geo-tiles':
    'Think of streaming a 4K movie where your browser jumps directly to minute 42 (`HTTP Range Request`) without downloading the entire 20GB file—**COG** and **PMTiles** let maps fetch just the zoomed street tile!',
  'geofencing-spatial-distance':
    'Like drawing invisible GPS alarm fences around airports or delivery hubs—bucketing points into quick grid boxes first (`H3/S2`) and running exact spherical `ST_DWITHIN` geometry only on nearby hits.',
  'spark-lazy-caching':
    'Spark acts like a chef writing a full recipe before cooking a single onion: calling `.count()` and then `.write()` runs the entire recipe TWICE from raw groceries unless you save the prepared mix (`.persist()`).',
  'multi-region-failover':
    'Like keeping a backup power generator in another city: **RPO** is how many minutes of recent work might be lost when power snaps, and **RTO** is how quickly the backup generator takes over safely without two generators fighting (**split-brain**).',
  'jinja-secrets-security':
    'Gluing user text straight into SQL is like letting strangers type commands onto your bank check (**SQL injection**); **Bound Parameters** separate data from commands, and **Workload Identity** swaps passwords for short-lived runtime badges.',
  'metastore-partition-discovery':
    'Dropping files into an S3/GCS folder without telling the **Metastore catalog** is like putting new books on a warehouse floor without logging them in the computer—SQL queries walk right past them blindly.',
  'hierarchical-namespace-acls':
    'In plain object buckets, renaming a folder copies every single file inside; **Hierarchical Namespace (HNS)** adds real folder pointers so folder moves finish instantly and Linux-style group **ACLs** protect Bronze/Silver/Gold zones.',
  'bq-streaming-buffer-write-api':
    'Legacy `insertAll` mails uncompressed JSON letters one-by-one for extra postage; BigQuery **Storage Write API** streams compact binary Protobuf over gRPC at half the cost (plus 2 TB/mo free!) with exact offset deduplication.',
  'gcp-storage-matrix':
    'Choosing cloud storage is like picking transport: **GCS** is bulk freight ships for cheap petabyte files; **Filestore** is shared office cabinets; **Cloud SQL** is regional neighborhood sedans; **Bigtable** is sub-10ms bullet trains for single-key lookups.',
  'bq-ai-generate-ml-predict':
    'Instead of shipping millions of customer tickets out to separate Python ML servers, `AI.GENERATE` and `ML.PREDICT` call Gemini or BQML right inside BigQuery SQL—just filter untouched rows first so you don’t re-pay tokens!',
  'adk-agent-engine-a2a-mcp':
    'Think of building a safe enterprise AI team: **ADK** writes the agent logic, **Agent Engine** runs it, **Memory Bank** remembers preferences, **MCP** plugs in safe tools, **A2A** lets agents collaborate, and **Model Armor** screens prompts at the door.',
  'model-garden-alloydb-pgvector':
    '**Model Garden** is your app store of Gemini + open models (Llama/Gemma); **AlloyDB AI (`pgvector` / ScaNN)** gives PostgreSQL ultra-fast vector similarity search inside the exact same ACID transaction as inventory and user ACL checks.',
  'ml-shap-explainability':
    '**SHAP** hands each rejected loan applicant an exact itemized receipt ("income helped +12 pts, missed payment hurt -35 pts"); **Skew** catches pipeline formula mismatches, while **Drift** catches live customer behavior changing.',
  'ml-two-tower-ranking':
    'Like hiring at scale: **Two-Tower Retrieval** scans 50 million resumes in 5ms to shortlist 500 matches, and a smart **Cross-Encoder Reranker** carefully reads those 500 side-by-side to pick the Top 10.',
  'sql-pivot-conditional-agg':
    'Like turning a vertical grocery receipt (`Apple $3, Bread $4`) sideways into neat spreadsheet columns (`Apple_Sales | Bread_Sales`) using `SUM(CASE WHEN item = ... THEN amt ELSE 0 END)`.',
  'sql-calendar-spine':
    'If a café closes every Tuesday, a normal sales table skips Tuesday completely—rolling 7-day averages would accidentally reach back into last Monday! A **Calendar Spine** prints every single day first so `LEFT JOIN` marks Tuesdays as `0`.',
  'migration-strangler-fig-dvt':
    'Instead of flipping the switch on an entire legacy warehouse over one terrifying weekend, **Strangler-Fig** moves one subject mart at a time while **DVT** verifies counts and sums match 100% before cutover.',
};

