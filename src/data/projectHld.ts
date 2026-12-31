import { ProjectDefinition, ProjectHldChecklistItem, ProjectHldData, ProjectTradeOffPrompt } from './types';

export const PROJECT_HLD_STORAGE_KEY = 'dataforge_project_hld_v1';

export interface ProjectHldProgress {
  checks: Record<string, boolean>;
  selectedOptions: Record<string, number>;
  tradeOffNotes: Record<string, string>;
  architectureNote: string;
  updatedAt?: string;
}

export function createEmptyHldProgress(): ProjectHldProgress {
  return {
    checks: {},
    selectedOptions: {},
    tradeOffNotes: {},
    architectureNote: '',
  };
}

export function loadProjectHldState(): Record<string, ProjectHldProgress> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(PROJECT_HLD_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Record<string, ProjectHldProgress> = {};
    for (const [projectId, val] of Object.entries(parsed as Record<string, unknown>)) {
      if (!val || typeof val !== 'object') continue;
      const obj = val as Partial<ProjectHldProgress>;
      out[projectId] = {
        checks: obj.checks && typeof obj.checks === 'object' ? { ...obj.checks } : {},
        selectedOptions:
          obj.selectedOptions && typeof obj.selectedOptions === 'object' ? { ...obj.selectedOptions } : {},
        tradeOffNotes:
          obj.tradeOffNotes && typeof obj.tradeOffNotes === 'object' ? { ...obj.tradeOffNotes } : {},
        architectureNote: typeof obj.architectureNote === 'string' ? obj.architectureNote : '',
        updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : undefined,
      };
    }
    return out;
  } catch {
    return {};
  }
}

export function saveProjectHldState(state: Record<string, ProjectHldProgress>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PROJECT_HLD_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

function makeSpec(items: {
  ingestion_dlq: [string, string[]];
  idempotency: [string, string[]];
  scd2_partition: [string, string[]];
  governance: [string, string[]];
  retention_vacuum: [string, string[]];
}): ProjectHldChecklistItem[] {
  return [
    {
      id: 'ingestion_dlq',
      title: 'Ingestion & DLQ',
      summary: items.ingestion_dlq[0],
      controls: items.ingestion_dlq[1],
    },
    {
      id: 'idempotency',
      title: 'Idempotency Keys',
      summary: items.idempotency[0],
      controls: items.idempotency[1],
    },
    {
      id: 'scd2_partition',
      title: 'SCD2 & Partition Strategy',
      summary: items.scd2_partition[0],
      controls: items.scd2_partition[1],
    },
    {
      id: 'governance',
      title: 'Unity Catalog & Governance',
      summary: items.governance[0],
      controls: items.governance[1],
    },
    {
      id: 'retention_vacuum',
      title: 'Retention & VACUUM Policy',
      summary: items.retention_vacuum[0],
      controls: items.retention_vacuum[1],
    },
  ];
}

function makeTradeOff(
  id: string,
  question: string,
  optA: string,
  optB: string,
  guidance: string
): ProjectTradeOffPrompt {
  return { id, question, options: [optA, optB], guidance };
}

export const PROJECT_HLD_BY_ID: Record<string, ProjectHldData> = {
  'PROJ-01': {
    spec: makeSpec({
      ingestion_dlq: [
        'Auto Loader (cloudFiles) with schema evolution and _rescued_data quarantine to a Bronze DLQ table.',
        [
          'cloudFiles.schemaEvolutionMode = "rescue" captures drifted/corrupt JSON fields into _rescued_data.',
          'Route DLT DROP/FAIL expectation violations and unparseable rows to shopstream.bronze.orders_dlq.',
          'Alert on DLQ rate > 0.5% per micro-batch via job failure webhook.',
        ],
      ],
      idempotency: [
        'Deterministic composite keys + ingestion metadata prevent duplicate orders on retries and backfills.',
        [
          'Orders fact key: sha2(concat_ws("|", order_id, line_item_id), 256) with event_ts watermark dedupe.',
          'Clickstream dedupe on (event_id, session_id) using dropDuplicatesWithinWatermark.',
          'Track _source_file and _ingest_ts for replay auditing and safe batch re-runs.',
        ],
      ],
      scd2_partition: [
        'SCD Type 2 customer/product dimensions via Delta MERGE; Liquid Clustering or date partitioning on facts.',
        [
          'dim_customer SCD2: surrogate customer_sk, hash_diff over mutable attributes, is_current, valid_from/valid_to.',
          'fact_orders partitioned by order_date (or CLUSTER BY (order_date, customer_id)) to avoid small-file skew.',
          'Gold marts pre-aggregated daily/monthly and Z-ORDERED by (region, category) for BI scans.',
        ],
      ],
      governance: [
        '3-level Unity Catalog namespace (catalog.schema.table) with least-privilege RBAC and PII controls.',
        [
          'Separate catalogs/schemas: shopstream_prod.{bronze, silver, gold} with External Locations + Volumes.',
          'Apply Unity Catalog column masks on email/phone and row filters by region for analyst roles.',
          'Track end-to-end column lineage and tags (pii=true, tier=gold) automatically in UC.',
        ],
      ],
      retention_vacuum: [
        'Tiered Delta log retention, safe VACUUM cadence, and GDPR right-to-be-forgotten deletes.',
        [
          'VACUUM weekly with RETAIN 168 HOURS (7 days); match delta.deletedFileRetentionDuration = "7 days".',
          'Bronze raw JSON Volume lifecycle moves objects > 90 days to Infrequent Access / Glacier.',
          'GDPR deletion runs Delta DELETE + OPTIMIZE + accelerated VACUUM after compliance approval.',
        ],
      ],
    }),
    tradeOffs: [
      makeTradeOff(
        'ingest_mode',
        'Auto Loader vs. Continuous Streaming',
        'Auto Loader (trigger availableNow)',
        'Always-on Structured Streaming',
        'Use availableNow for hourly/sub-hourly SLAs to cut cluster idle cost; use continuous streaming only when < 60s latency is strictly required.'
      ),
      makeTradeOff(
        'write_mode',
        'MERGE vs. Dynamic Partition Overwrite',
        'Delta MERGE (row-level upsert/SCD2)',
        'Dynamic Partition Overwrite',
        'MERGE is best for late updates, CDC, and SCD2 dimensions; partition overwrite is cheaper and simpler when re-processing complete daily partitions.'
      ),
      makeTradeOff(
        'warehouse_concurrency',
        'SQL Warehouse Concurrency Strategy',
        'Serverless SQL Warehouse (auto-scale)',
        'Single Classic Warehouse (queued)',
        'Serverless auto-scales clusters to absorb BI morning spikes without queuing; a fixed Classic warehouse lowers peak spend if dashboard concurrency is predictable.'
      ),
    ],
  },
  'PROJ-02': {
    spec: makeSpec({
      ingestion_dlq: [
        'Fabric Eventstream ingests loan events with schema validation and a dead-letter quarantine path in OneLake.',
        [
          'Capture malformed payloads and missing applicant_id fields into bronze_loan_events_dlq.',
          'Buffer bursts via Eventstream retention before Spark Structured Streaming consumes.',
        ],
      ],
      idempotency: [
        'Deduplicate loan applications on application_id + event_version inside stateful streaming windows.',
        [
          'Persist Spark streaming checkpoint location in OneLake ABFS for exactly-once recovery.',
          'Emit idempotent alert_id = sha2(application_id + rule_id + window_start) before KQL insert.',
        ],
      ],
      scd2_partition: [
        'Append-only Bronze Delta partitioned by event_date; SCD2 applicant risk profiles in Silver Lakehouse.',
        [
          'Keep sliding velocity state bounded with a 15-minute event-time watermark.',
          'Cluster Gold fraud summaries by (event_date, risk_tier) for low-latency Power BI refresh.',
        ],
      ],
      governance: [
        'Unity Catalog-equivalent Fabric workspace RBAC, OneLake Security, and sensitivity labels for PII/PCI.',
        [
          'Isolate raw PII fields in restricted Lakehouse schema; expose tokenized scores to Fraud Ops.',
          'Map OneLake shortcuts cleanly so external Databricks/Unity Catalog readers respect least privilege.',
        ],
      ],
      retention_vacuum: [
        'Hot KQL cache for sub-second fraud ops (30 days); cold Delta history compacted and VACUUMed weekly.',
        [
          'Set KQL retention policy to 90 days soft-delete, archive raw Delta snapshots to cold tier at 365 days.',
          'Run VACUUM RETAIN 168 HOURS after regulatory audit snapshot verification.',
        ],
      ],
    }),
    tradeOffs: [
      makeTradeOff(
        'scoring_path',
        'Streaming Scoring vs. Micro-Batch Checks',
        'Always-on Spark Structured Streaming',
        'Micro-batch (1-min trigger)',
        'Continuous streaming protects sub-second fraud blocks; 1-minute micro-batch cuts compute spend when alerts tolerate brief lag.'
      ),
      makeTradeOff(
        'write_mode',
        'Idempotent MERGE vs. Append + Dedup View',
        'Delta MERGE on alert_id',
        'Append-only + KQL arg_max()',
        'Append-only avoids shuffle cost on the hot path and shifts dedupe to KQL; MERGE keeps downstream SQL tables immediately clean.'
      ),
      makeTradeOff(
        'serving_concurrency',
        'Fraud Ops BI Concurrency',
        'KQL DirectQuery (real-time)',
        'OneLake Direct Lake (cached)',
        'DirectQuery serves live sub-second alerts; Direct Lake accelerates multi-day historical dashboards without taxing the KQL cluster.'
      ),
    ],
  },
  'PROJ-03': {
    spec: makeSpec({
      ingestion_dlq: [
        'Hourly Python extractor lands raw OHLCV JSON in GCS with schema checks and failed-payload quarantine.',
        [
          'Write invalid API responses (HTTP 429/5xx or bad JSON) to gs://crypto-dlq/dt=YYYY-MM-DD/.',
          'Exponential backoff with jitter protects against exchange rate-limit bans.',
        ],
      ],
      idempotency: [
        'Partition-scoped object keys and deterministic composite key (symbol, interval_ts) ensure safe reruns.',
        [
          'GCS key pattern: raw/ohlcv/dt={{ ds }}/hr={{ hour }}/batch.json overwrites cleanly on retry.',
          'dbt incremental unique_key = sha2(symbol || ":" || interval_ts).',
        ],
      ],
      scd2_partition: [
        'BigQuery tables partitioned by DATE(interval_ts) and clustered by (symbol, quote_currency).',
        [
          'Use dbt snapshots (SCD2) for token metadata, exchange listings, and market-cap tier shifts.',
          'Require partition filter on large raw tables to prevent accidental full-table scans.',
        ],
      ],
      governance: [
        'IAM least-privilege service accounts, BigQuery authorized views, and UC-equivalent Dataplex tags.',
        [
          'Separate Composer runtime SA (write raw/silver) from Looker Studio SA (read Gold views only).',
          'Apply BigQuery policy tags and catalog descriptions matching Unity Catalog governance hygiene.',
        ],
      ],
      retention_vacuum: [
        'BigQuery partition expiration + GCS lifecycle policies control storage spend cleanly.',
        [
          'GCS raw JSON: transition to Nearline at 30 days, Coldline at 180 days.',
          'BigQuery staging tables expire after 14 days; time-travel window set to 7 days.',
        ],
      ],
    }),
    tradeOffs: [
      makeTradeOff(
        'ingest_mode',
        'Hourly Batch Polling vs. WebSocket Streaming',
        'Hourly Composer batch API pull',
        'Always-on WebSocket consumer',
        'Batch polling is far cheaper and simpler for volatility reports; WebSocket streaming is needed only for sub-second ticker spreads.'
      ),
      makeTradeOff(
        'write_mode',
        'dbt MERGE Incremental vs. insert_overwrite',
        'dbt incremental (merge)',
        'dbt insert_overwrite by partition',
        'insert_overwrite replaces an entire hour/day partition cheaply without joining history; merge fits sparse late-arriving revisions.'
      ),
      makeTradeOff(
        'warehouse_concurrency',
        'BigQuery Compute Pricing Model',
        'On-demand per-TB billing',
        'Autoscaling Editions slots',
        'On-demand is cheaper for hourly bursts and ad-hoc Looker reads; Editions reservations pay off when BI concurrency runs continuously.'
      ),
    ],
  },
  'PROJ-04': {
    spec: makeSpec({
      ingestion_dlq: [
        'ADF Copy Activity extracts SQL tables to ADLS Gen2 with fault-tolerance skipped-row logging to DLQ.',
        [
          'Enable ADF EnableSkipIncompatibleRow logging to adls://dlq/adf_runs/.',
          'Parameterize source table, watermark column, and retry count in ADF control table.',
        ],
      ],
      idempotency: [
        'Watermark windows (last_modified_at >= prev_wm AND < curr_wm) guarantee gap-free replay.',
        [
          'Update watermark metadata table only after downstream Databricks & Synapse load succeeds.',
          'Write ADLS staging files under /run_date={{ yyyy-MM-dd }}/ to allow clean reruns.',
        ],
      ],
      scd2_partition: [
        'Delta Silver enforces SCD2 via hash comparison; Synapse facts distributed by hash(customer_id).',
        [
          'Partition Bronze/Silver by ingest_date; avoid over-partitioning small dimension tables.',
          'Use round-robin for Synapse staging and clustered columnstore for Gold facts.',
        ],
      ],
      governance: [
        'Key Vault secrets, RBAC Managed Identities, and Unity Catalog External Locations for ADLS Gen2.',
        [
          'Never store SQL passwords in ADF pipelines—resolve via Key Vault linked service.',
          'Grant BI users SELECT on Synapse/Gold views only, blocking raw ADLS folder access.',
        ],
      ],
      retention_vacuum: [
        'ADLS Gen2 lifecycle tiers + weekly Delta VACUUM prevent unbounded raw snapshot growth.',
        [
          'Keep 7 days of hot ADLS staging, archive raw drops > 90 days to Cool tier.',
          'Schedule Delta VACUUM RETAIN 168 HOURS and drop expired Synapse staging tables.',
        ],
      ],
    }),
    tradeOffs: [
      makeTradeOff(
        'copy_strategy',
        'Watermark Incremental vs. Full Refresh',
        'Watermark incremental load',
        'Full table overwrite',
        'Full overwrite is simpler and bug-proof for tiny dimensions (<100k rows); watermark incremental is required once source tables scale.'
      ),
      makeTradeOff(
        'write_mode',
        'MERGE vs. Partition Overwrite',
        'Delta MERGE in Databricks',
        'Dynamic partition overwrite',
        'Use MERGE for updated OLTP rows and deletes; use partition overwrite for immutable daily event logs.'
      ),
      makeTradeOff(
        'warehouse_concurrency',
        'Synapse Dedicated Pool vs. Serverless SQL',
        'Dedicated SQL Pool (DWU)',
        'Serverless / Databricks SQL',
        'Dedicated pools handle steady enterprise BI concurrency at fixed cost; Serverless avoids paying for idle overnight hours.'
      ),
    ],
  },
  'PROJ-05': {
    spec: makeSpec({
      ingestion_dlq: [
        'Python ETL validates raw order CSVs (types, required fields, non-negative totals) before MySQL insert.',
        [
          'Write rejected rows with reason_code into data/dlq/orders_rejected_YYYYMMDD.csv.',
          'Abort batch load if reject rate exceeds 2% threshold to prevent partial corrupt KPIs.',
        ],
      ],
      idempotency: [
        'Composite UNIQUE key (order_id, item_id) with ON DUPLICATE KEY UPDATE ensures safe re-runs.',
        [
          'Record each processed CSV checksum (SHA-256) in an etl_audit_log table.',
          'Wrap staging-to-target swap inside a single MySQL transaction for atomicity.',
        ],
      ],
      scd2_partition: [
        'Normalized 3NF OLTP schema with SCD2 restaurant/pricing history and monthly RANGE partitioning.',
        [
          'Composite index on (order_date, city, status) accelerates delivery SLA view queries.',
          'Track menu/delivery-fee changes via effective_from/effective_to dates.',
        ],
      ],
      governance: [
        'Role-separated MySQL accounts mirroring Unity Catalog least-privilege catalog boundaries.',
        [
          'Separate etl_writer (INSERT/UPDATE) from bi_reader (SELECT on KPI views only).',
          'Mask customer phone/address columns inside analytical SQL views.',
        ],
      ],
      retention_vacuum: [
        'Archive raw order CSVs and old MySQL partitions annually; reclaim bloat with OPTIMIZE TABLE.',
        [
          'Purge raw staging rows older than 30 days after audit reconciliation.',
          'Keep 24 months online in MySQL and archive older partitions to compressed cold storage.',
        ],
      ],
    }),
    tradeOffs: [
      makeTradeOff(
        'etl_mode',
        'Python Batch Load vs. Streaming CDC',
        'Scheduled Python batch ETL',
        'Debezium / CDC streaming',
        'Batch CSV ETL is easy to operate for daily SLA reports; CDC becomes necessary once operations demand live dispatch dashboards.'
      ),
      makeTradeOff(
        'bi_mode',
        'Power BI Import Mode vs. DirectQuery',
        'Scheduled Import Mode',
        'Live DirectQuery on MySQL',
        'Import mode shields OLTP MySQL from heavy BI concurrency; DirectQuery trades DB load for near-real-time freshness.'
      ),
      makeTradeOff(
        'write_mode',
        'Upsert vs. Partition Swap',
        'ON DUPLICATE KEY UPDATE',
        'Staging table + partition swap',
        'Upsert handles scattered late corrections cleanly; partition swap is faster when reloading a full day of orders.'
      ),
    ],
  },
  'PROJ-06': {
    spec: makeSpec({
      ingestion_dlq: [
        'ADLS Gen2 Bronze Delta enforces schema checks with badRecordsPath / _rescued_data DLQ capture.',
        [
          'Persist unreadable Parquet/JSON records with error metadata to bronze.ingestion_dlq.',
          'Emit schema-drift diff notifications in CI/CD before promoting breaking changes.',
        ],
      ],
      idempotency: [
        'Delta MERGE uses deterministic business keys + CDC sequence numbers for exact replay safety.',
        [
          'Track job_run_id and input file manifest in Bronze metadata columns.',
          'Ignore older CDC events using WHEN MATCHED AND src.seq > tgt.seq.',
        ],
      ],
      scd2_partition: [
        'SCD2 tracking in Silver Delta with hash_diff; OPTIMIZE + Z-ORDER / Liquid Clustering on Gold.',
        [
          'Avoid high-cardinality partitions (e.g., user_id); partition by event_date and Z-ORDER by entity_id.',
          'Run weekly OPTIMIZE to target 128 MB–1 GB Parquet file sizes.',
        ],
      ],
      governance: [
        'Unity Catalog external locations, Key Vault secret scopes, and automated CI/CD service principals.',
        [
          'Promote notebooks via GitHub Actions from dev -> staging -> prod catalogs.',
          'Enforce column-level lineage and RBAC grants declaratively via Terraform / Asset Bundles.',
        ],
      ],
      retention_vacuum: [
        'Time travel retention aligned to 7–30 days with scheduled VACUUM DRY RUN audits before purge.',
        [
          'Run VACUUM table RETAIN 168 HOURS only after verifying no long-running readers overlap.',
          'Keep delta.logRetentionDuration = "30 days" for rollback auditing.',
        ],
      ],
    }),
    tradeOffs: [
      makeTradeOff(
        'ingest_mode',
        'Auto Loader vs. Explicit Spark Read',
        'Auto Loader (cloudFiles)',
        'Standard spark.read batch',
        'Auto Loader avoids expensive ADLS LIST calls and tracks ingested files incrementally; plain spark.read fits bounded one-off backfills.'
      ),
      makeTradeOff(
        'write_mode',
        'MERGE vs. Dynamic Partition Overwrite',
        'Delta MERGE (CDC upsert)',
        'replaceWhere / Partition Overwrite',
        'MERGE preserves history on partial row updates; replaceWhere/overwrite is faster and simpler for full daily partition drops.'
      ),
      makeTradeOff(
        'warehouse_concurrency',
        'Job Cluster vs. All-Purpose Compute',
        'Ephemeral Job Clusters',
        'Shared All-Purpose / SQL Warehouse',
        'Ephemeral job clusters are significantly cheaper for scheduled ETL; shared warehouses absorb ad-hoc BI concurrency.'
      ),
    ],
  },
  'PROJ-07': {
    spec: makeSpec({
      ingestion_dlq: [
        'S3 raw JSON triggers Snowpipe via SQS with ON_ERROR = "CONTINUE" and copy_history DLQ tracking.',
        [
          'Log failed Glue flatten records into s3://bucket/dlq/spotify_errors/ before Parquet write.',
          'Monitor Snowpipe COPY_HISTORY errors and alert when failed_rows > 0.',
        ],
      ],
      idempotency: [
        'Deterministic S3 object keys + Snowpipe file-dedup metadata prevent double-loading.',
        [
          'Write Silver Glue outputs keyed by extract_date and track_id with overwrite semantics.',
          'Deduplicate tracks in Snowflake Silver using QUALIFY ROW_NUMBER() over (track_id, snapshot_ts).',
        ],
      ],
      scd2_partition: [
        'Curated Parquet partitioned by extract_date; Snowflake clustering keys on (extract_date, artist_id).',
        [
          'Model SCD2 artist popularity/follower changes with dbt snapshot or Snowflake MERGE.',
          'Keep raw JSON compressed in S3 Bronze for full downstream replayability.',
        ],
      ],
      governance: [
        'IAM Storage Integration replaces static AWS keys; Snowflake RBAC mirrors Unity Catalog separation.',
        [
          'Isolate RAW_LOADER, TRANSFORMER, and BI_READER Snowflake roles with least privilege.',
          'Apply Snowflake masking policies and tags for licensed API metadata compliance.',
        ],
      ],
      retention_vacuum: [
        'Snowflake Time Travel (7 days) + Fail-safe budgeting paired with S3 Intelligent-Tiering.',
        [
          'Set TRANSIENT staging tables (0–1 day Time Travel) to cut Fail-safe storage costs.',
          'Transition S3 raw JSON > 60 days to Glacier Instant Retrieval.',
        ],
      ],
    }),
    tradeOffs: [
      makeTradeOff(
        'ingest_mode',
        'Snowpipe Auto-Ingest vs. Scheduled COPY INTO',
        'Snowpipe (SQS event-driven)',
        'Scheduled batch COPY INTO',
        'Snowpipe excels at continuous small file drops with low latency; scheduled COPY INTO gives tighter warehouse cost control for daily batches.'
      ),
      makeTradeOff(
        'write_mode',
        'Glue PySpark Flatten vs. Snowflake VARIANT',
        'Flatten in AWS Glue PySpark',
        'Load raw JSON to Snowflake VARIANT',
        'Snowflake VARIANT + SQL FLATTEN simplifies ELT if JSON stays small; Glue PySpark reduces warehouse credits for huge nested payloads.'
      ),
      makeTradeOff(
        'warehouse_concurrency',
        'Snowflake Multi-Cluster Auto-Suspend',
        'Auto-suspend (60s) + Multi-cluster',
        'Single XL Warehouse always-on',
        'Auto-suspend XS/S clusters with scale-out handle bursty Power BI users far cheaper than keeping a large warehouse idle.'
      ),
    ],
  },
  'PROJ-08': {
    spec: makeSpec({
      ingestion_dlq: [
        'Avro Schema Registry rejects breaking market ticks early; Spark routes corrupt events to Kafka DLQ.',
        [
          'Validate schema compatibility (BACKWARD) on Kafka producer before publish.',
          'Send deserialization failures and negative price ticks to market_ticks.dlq with error offset.',
        ],
      ],
      idempotency: [
        'Kafka idempotent producer + Spark checkpoints + (ticker, event_ts) dedupe protect replay drills.',
        [
          'Enable enable.idempotence=true and acks=all on the Python producer.',
          'Use foreachBatch MERGE/overwrite keyed by (ticker, window_start) for sink idempotency.',
        ],
      ],
      scd2_partition: [
        'Kafka partitioned by ticker symbol for ordering; Parquet archived by trade_date/hour.',
        [
          'Apply 30-second event-time watermark for out-of-order OHLCV tumbling windows.',
          'Keep symbol reference metadata (sector, exchange, split factor) as SCD2 dimension.',
        ],
      ],
      governance: [
        'Schema Registry ACLs, Kafka SASL/TLS, and catalog tags matching Unity Catalog standards.',
        [
          'Restrict topic publish rights to producer SA and consume rights per downstream group.',
          'Audit consumer lag, retention SLA, and replay permissions via Prometheus + Grafana.',
        ],
      ],
      retention_vacuum: [
        'Short hot retention in Kafka/Redis; long-term cold storage compacted in Parquet/Delta.',
        [
          'Kafka raw ticks: 7-day retention; Redis hot quotes: 24h TTL; Parquet history: 7-year compliance.',
          'Run daily Airflow compaction and VACUUM RETAIN 168 HOURS on Delta/Parquet archives.',
        ],
      ],
    }),
    tradeOffs: [
      makeTradeOff(
        'ingest_mode',
        'Continuous Streaming vs. Triggered Micro-Batch',
        'Spark Structured Streaming (2s)',
        'Batch OHLCV via Airflow (5 min)',
        'Streaming drives sub-second anomaly alerts and live Redis quotes; Airflow batch handles end-of-day reconciliation far more reliably.'
      ),
      makeTradeOff(
        'storage_dual',
        'Hot/Cold Dual Sink vs. Single Warehouse',
        'Redis (hot) + Parquet (cold)',
        'Single OLAP store for both',
        'Dual sink isolates sub-second quote lookups from heavy historical backtests; a single store reduces operational moving parts.'
      ),
      makeTradeOff(
        'warehouse_concurrency',
        'Kafka Partition Count & Consumer Scaling',
        'Ticker-keyed partitions (12–24)',
        'Few large partitions (3–4)',
        'More partitions unlock parallel Spark consumer concurrency but risk hot-shard skew if mega-cap tickers dominate volume.'
      ),
    ],
  },
  'PROJ-09': {
    spec: makeSpec({
      ingestion_dlq: [
        'Kafka validates trip lifecycle payloads and routes missing GPS/negative fares to rides_dlq.',
        [
          'Check lat/lon bounds before computing H3 hex cells; quarantine impossible coordinates.',
          'Track DLQ spike alerts per city to catch broken mobile client releases.',
        ],
      ],
      idempotency: [
        'Deduplicate trip events on (trip_id, event_type, event_seq) with Spark checkpointing.',
        [
          'Delta MERGE into fact_trips uses trip_id as primary key and ignores stale event_seq.',
          'Ensure surge multiplier circuit-breaker caps are deterministic on replay.',
        ],
      ],
      scd2_partition: [
        'Partition Delta Gold facts by trip_date and cluster by (city_id, h3_res7).',
        [
          'Maintain SCD2 driver vehicle/tier dimensions for accurate commission and utilization audits.',
          'Bound stateful rider/driver joins with explicit watermarks (e.g., 20 min).',
        ],
      ],
      governance: [
        'Tokenize rider/driver PII and enforce city-scoped access mirroring Unity Catalog row filters.',
        [
          'Store raw GPS breadcrumbs in restricted Bronze schema; expose H3-aggregated cells in Gold.',
          'Tag location history tables as high-sensitivity PII with strict export auditing.',
        ],
      ],
      retention_vacuum: [
        'Purge fine-grained raw GPS after SLA window; retain aggregated H3 demand marts long-term.',
        [
          'Raw GPS Kafka/Bronze retained 30 days; H3 surge aggregates kept 24+ months.',
          'Schedule weekly Delta VACUUM RETAIN 168 HOURS after late-trip reconciliation completes.',
        ],
      ],
    }),
    tradeOffs: [
      makeTradeOff(
        'spatial_index',
        'H3 Hex Spatial Index vs. Geohash/Lat-Lon Grid',
        'H3 resolution-7 hexagons',
        'Rectangle lat/lon grid',
        'H3 gives uniform neighbor distances for surge smoothing; rectangular grids are simpler but distort near higher latitudes.'
      ),
      makeTradeOff(
        'write_mode',
        'Stateful MERGE vs. Append + EOD Compaction',
        'Streaming MERGE into fact_trips',
        'Append events + daily compaction',
        'Streaming MERGE keeps Superset dashboards live; append + daily compaction cuts shuffle overhead under massive peak traffic.'
      ),
      makeTradeOff(
        'warehouse_concurrency',
        'Pre-Aggregated Surge Marts vs. Raw Ad-Hoc Scans',
        'City/H3 Gold rollups (1-min)',
        'Live query over raw trip rows',
        'Pre-aggregated rollups sustain high Superset heatmap concurrency cheaply; raw scans fit only ad-hoc deep-dive debugging.'
      ),
    ],
  },
  'PROJ-10': {
    spec: makeSpec({
      ingestion_dlq: [
        'MQTT/Kafka sensor validation quarantines out-of-range PM2.5/NO2 spikes to sensors_dlq.',
        [
          'Reject null timestamps, duplicate heartbeats, or physically impossible negative readings.',
          'Monitor missing-station heartbeats separately from malformed payload DLQ.',
        ],
      ],
      idempotency: [
        'Unique TimescaleDB hypertable constraint on (station_id, reading_ts) with ON CONFLICT DO NOTHING.',
        [
          'Alert deduplication keys on (station_id, threshold_level, window_hour) prevent pager storms.',
          'Checkpoint Spark rolling EPA AQI windows for exact recovery after restarts.',
        ],
      ],
      scd2_partition: [
        'TimescaleDB hypertables chunked by reading_ts (1-day chunks) + SCD2 station calibration metadata.',
        [
          'Handle out-of-order edge uploads with a 2-hour Spark event-time watermark.',
          'Create continuous aggregates for hourly/daily regional AQI maps.',
        ],
      ],
      governance: [
        'Least-privilege API keys per sensor gateway + read-only Grafana role (UC-equivalent RBAC).',
        [
          'Track sensor calibration versions and firmware lineage in a governed metadata table.',
          'Protect FastAPI endpoints with rate limits and scoped JWT tokens.',
        ],
      ],
      retention_vacuum: [
        'TimescaleDB native compression after 7 days + automatic chunk drop/archive policy.',
        [
          'Compress raw 1-minute readings at 7 days (~90% savings); keep uncompressed 1-hour rollups 3 years.',
          'Drop raw chunks > 180 days only after S3 cold Parquet export succeeds.',
        ],
      ],
    }),
    tradeOffs: [
      makeTradeOff(
        'ts_store',
        'TimescaleDB Hypertables vs. Delta/Parquet',
        'TimescaleDB (hot SQL + alerts)',
        'Delta/Parquet lakehouse only',
        'TimescaleDB serves fast real-time range queries and FastAPI alerts; Parquet is far cheaper for multi-year ML forecasting history.'
      ),
      makeTradeOff(
        'alert_mode',
        'Streaming Threshold Alerts vs. Cron Polling',
        'Spark Streaming rolling AQI',
        '5-minute SQL polling job',
        'Streaming alerts catch rapid smoke/hazard spikes immediately; 5-minute polling simplifies ops if SLA allows brief delay.'
      ),
      makeTradeOff(
        'warehouse_concurrency',
        'Continuous Aggregates vs. On-the-Fly Rollups',
        'Materialized continuous aggregates',
        'Compute rolling AQI on query',
        'Pre-materialized rollups keep public Grafana maps fast under concurrent viewers without scaling DB CPU linearly.'
      ),
    ],
  },
  'PROJ-11': {
    spec: makeSpec({
      ingestion_dlq: [
        'Airflow sensors validate S3 landing manifests; Glue writes rejected records to s3://dlq/glue/.',
        [
          'Verify expected _SUCCESS marker or min row threshold before launching heavy Glue PySpark job.',
          'Route failed records and SNS SLA callbacks to ops on-call topic.',
        ],
      ],
      idempotency: [
        'Airflow logical date (ds) partitions every Glue write for clean single-day backfills.',
        [
          'Pass --run_date={{ ds }} into GlueJobOperator and overwrite only that partition.',
          'Avoid Glue job bookmarks when Airflow explicitly drives partition-scoped retries.',
        ],
      ],
      scd2_partition: [
        'S3 curated Parquet partitioned by dt=YYYY-MM-DD; SCD2 handled in curated Glue transform.',
        [
          'Register partitions directly via Glue API / MSCK rather than slow full-bucket Crawlers.',
          'Target 128 MB Parquet files to avoid Athena small-file list overhead.',
        ],
      ],
      governance: [
        'Least-privilege IAM roles per DAG/job + Lake Formation tags mirroring Unity Catalog RBAC.',
        [
          'Separate raw write role from Athena analyst read role at S3 prefix + column level.',
          'Audit Glue Catalog schema versions and block destructive column drops.',
        ],
      ],
      retention_vacuum: [
        'S3 lifecycle policies transition raw zones to Glacier; expire Athena query temp results.',
        [
          'Delete Athena staging results older than 7 days automatically.',
          'Archive raw S3 landing files > 90 days to S3 Glacier Flexible Retrieval.',
        ],
      ],
    }),
    tradeOffs: [
      makeTradeOff(
        'catalog_sync',
        'Explicit Partition Register vs. Glue Crawler',
        'Explicit partition registration',
        'Scheduled Glue Crawler',
        'Explicit registration is deterministic, instant, and free; Glue Crawlers add latency and cost when schema rarely drifts.'
      ),
      makeTradeOff(
        'compute_choice',
        'AWS Glue vs. Serverless EMR / Databricks',
        'AWS Glue (serverless DPU)',
        'EMR Serverless / Databricks Jobs',
        'Glue is quick to launch with zero cluster admin; EMR/Databricks offer faster Photon/Spark tuning for massive multi-TB shuffles.'
      ),
      makeTradeOff(
        'warehouse_concurrency',
        'Athena Partition Projection vs. Catalog Scans',
        'Athena Partition Projection',
        'Glue Catalog GetPartitions',
        'Partition Projection eliminates metadata API throttling when thousands of concurrent Athena queries hit deep date hierarchies.'
      ),
    ],
  },
  'PROJ-12': {
    spec: makeSpec({
      ingestion_dlq: [
        'Airflow validates compressed S3 stage files; Snowflake COPY INTO logs bad rows to audit table.',
        [
          'Use COPY INTO ... VALIDATION_MODE = RETURN_ALL_ERRORS or ON_ERROR = CONTINUE + load history table.',
          'Push rejected S3 files to s3://stage/dlq/ with Slack/SNS alert.',
        ],
      ],
      idempotency: [
        'Airflow ds-keyed S3 files + Snowflake COPY INTO metadata dedupe (64-day load history).',
        [
          'Force full day reload cleanly via stage DELETE/overwrite + MERGE into Silver.',
          'Run dbt/SQL row-count and unique-key assertions after every DAG run.',
        ],
      ],
      scd2_partition: [
        'Natural micro-partition pruning by event_date in Snowflake; explicit clustering on large facts.',
        [
          'Use dbt snapshots for SCD2 dimension tracking with check/timestamp strategies.',
          'Avoid manual micro-partition micromanagement on tables < 1 TB.',
        ],
      ],
      governance: [
        'Snowflake External Stage IAM integration + RBAC roles mirroring Unity Catalog isolation.',
        [
          'Separate AIRFLOW_LOAD_ROLE, DBT_TRANSFORM_ROLE, and BI_VIEWER_ROLE.',
          'Tag PII columns and apply dynamic data masking across non-prod clones.',
        ],
      ],
      retention_vacuum: [
        'Match Snowflake Time Travel window to SLA; use transient tables for staging to save credits.',
        [
          'Set 1-day Time Travel on raw staging, 7–30 days on Gold financial marts.',
          'Auto-purge compressed S3 staging files after 30 days via lifecycle policy.',
        ],
      ],
    }),
    tradeOffs: [
      makeTradeOff(
        'load_mode',
        'Scheduled COPY INTO vs. Snowpipe',
        'Airflow-orchestrated COPY INTO',
        'Event-driven Snowpipe',
        'COPY INTO pairs cleanly with Airflow retries and DQ gates; Snowpipe is preferred for continuous low-latency micro-batches.'
      ),
      makeTradeOff(
        'write_mode',
        'dbt MERGE vs. DELETE+INSERT Partition',
        'dbt MERGE incremental',
        'DELETE + INSERT by date',
        'DELETE+INSERT avoids expensive match scans on append-heavy daily slices; MERGE wins when sparse historical keys update.'
      ),
      makeTradeOff(
        'warehouse_concurrency',
        'Dedicated ETL Warehouse vs. Shared BI Pool',
        'Separate ETL & BI warehouses',
        'Single shared warehouse',
        'Isolating ETL from BI prevents heavy dbt builds from stalling analyst dashboards and clarifies FinOps cost attribution.'
      ),
    ],
  },
  'PROJ-13': {
    spec: makeSpec({
      ingestion_dlq: [
        'Lambda catches Spotify API errors/429s into SQS DLQ; Glue isolates malformed JSON into s3://dlq/.',
        [
          'Log failed track payloads with error_reason before Snappy Parquet output.',
          'Configure Lambda DLQ alarm so silent empty-file drops never pass unnoticed.',
        ],
      ],
      idempotency: [
        'Date-partitioned raw S3 keys (extract_date=YYYY-MM-DD) make Lambda and Glue retries safe.',
        [
          'Deduplicate playlist snapshot items on (playlist_id, track_id, extract_date).',
          'Glue overwrites the target extract_date partition cleanly on Airflow backfill.',
        ],
      ],
      scd2_partition: [
        'Snappy Parquet partitioned by extract_date; SCD2 tracks playlist membership and track popularity.',
        [
          'Prune unused audio-feature columns early to slash Athena scan bytes.',
          'Coalesce small Lambda JSON files into compact daily Parquet files in Glue.',
        ],
      ],
      governance: [
        'IAM least-privilege Lambda/Glue policies and Glue Catalog Lake Formation column permissions.',
        [
          'Restrict raw API tokens to AWS Secrets Manager / SSM Parameter Store.',
          'Version Glue schemas with backward-compatible evolution checks.',
        ],
      ],
      retention_vacuum: [
        'S3 lifecycle moves raw JSON to Glacier after 30 days; Parquet Gold retained 24+ months.',
        [
          'Auto-expire Athena query scratch bucket after 7 days.',
          'Compact historical Parquet partitions quarterly to remove tiny files.',
        ],
      ],
    }),
    tradeOffs: [
      makeTradeOff(
        'extract_compute',
        'AWS Lambda vs. Airflow PythonOperator',
        'Serverless AWS Lambda',
        'Airflow PythonOperator task',
        'Lambda keeps lightweight API pulls isolated and cheap; PythonOperator simplifies local debugging if pull runtime exceeds 15 minutes.'
      ),
      makeTradeOff(
        'schema_drift',
        'Schema-on-Read vs. Strict Contract Validation',
        'Strict validation + DLQ',
        'Permissive schema-on-read',
        'Strict validation catches API breaking changes before polluting Gold dashboards; permissive mode keeps raw landing unblocked.'
      ),
      makeTradeOff(
        'warehouse_concurrency',
        'Athena Serverless vs. Provisioned Warehouse',
        'Athena pay-per-TB',
        'Always-on warehouse (Snowflake/Redshift)',
        'Athena wins on TCO for intermittent daily trend queries; provisioned warehouses handle heavy high-concurrency BI better.'
      ),
    ],
  },
  'PROJ-14': {
    spec: makeSpec({
      ingestion_dlq: [
        'Pydantic schema checks inside Airflow custom operators reject invalid rows into S3 DLQ prefix.',
        [
          'Serialize validation errors per record (field, expected_type, raw_value) for replay.',
          'Trigger SLA-miss alerts when upstream feeds arrive late.',
        ],
      ],
      idempotency: [
        'Execution-date S3 keys and staging-table swap guarantee zero duplicates on DAG reruns.',
        [
          'Use Redshift/Postgres COPY into temp staging followed by transactional DELETE+INSERT.',
          'Keep custom hooks stateless without mutating local container disks.',
        ],
      ],
      scd2_partition: [
        'Partition S3 staging by dt=YYYY-MM-DD; configure Redshift DISTKEY/SORTKEY on join/date columns.',
        [
          'Track customer/vendor attribute changes with SCD2 valid_from/valid_to.',
          'Size CSV/Parquet split files to match Redshift slice count for parallel COPY.',
        ],
      ],
      governance: [
        'Airflow Connections/Secrets backend + Redshift RBAC roles following Unity Catalog principles.',
        [
          'Keep database credentials out of DAG code via Vault/Secrets Manager.',
          'Restrict raw staging schemas from analyst BI roles.',
        ],
      ],
      retention_vacuum: [
        'Scheduled Redshift VACUUM + ANALYZE reclaims tombstones; Airflow log rotation bounds disk use.',
        [
          'Run VACUUM DELETE ONLY / SORT ONLY after large backfill deletes.',
          'Rotate Dockerized Airflow task logs to S3 and expire after 30 days.',
        ],
      ],
    }),
    tradeOffs: [
      makeTradeOff(
        'load_mode',
        'Bulk COPY vs. Row-by-Row SQL Inserts',
        'S3 staged bulk COPY',
        'SQLAlchemy batch INSERT',
        'Bulk COPY loads orders of magnitude faster and parallelizes across Redshift slices; batch INSERT works only for tiny lookup sets.'
      ),
      makeTradeOff(
        'write_mode',
        'Transactional Swap vs. In-Place MERGE',
        'DELETE+INSERT inside transaction',
        'MERGE upsert on primary key',
        'DELETE+INSERT by date is predictable and fast in Redshift; MERGE is cleaner for sparse updates spanning many dates.'
      ),
      makeTradeOff(
        'warehouse_concurrency',
        'Airflow Executor Scaling',
        'Celery/Kubernetes Executor',
        'LocalExecutor (single container)',
        'LocalExecutor keeps Docker Compose simple for small DAG teams; Celery/K8s scale cleanly when concurrent backfills spike.'
      ),
    ],
  },
  'PROJ-15': {
    spec: makeSpec({
      ingestion_dlq: [
        'Immutable S3 JSON snapshots with Glue PySpark validation routing corrupt payloads to DLQ.',
        [
          'Validate required foreign keys (artist_id, album_id, track_id) before Snowflake stage.',
          'Surface broken-referential-integrity rows via dbt warning/error tests.',
        ],
      ],
      idempotency: [
        'Natural composite keys + deterministic surrogate hash keys make multi-endpoint joins replay-safe.',
        [
          'Deduplicate entities in Glue using Window ROW_NUMBER() ordered by fetched_at DESC.',
          'Snowflake MERGE updates SCD2 rows only when hash_diff differs.',
        ],
      ],
      scd2_partition: [
        'SCD2 artist popularity history via Snowflake MERGE; fact tables clustered on (snapshot_date, track_id).',
        [
          'Separate slow-changing dimensions from high-churn daily stream facts.',
          'Store raw immutable snapshots by endpoint/date for full historical rebuilds.',
        ],
      ],
      governance: [
        'IAM Storage Integration + Snowflake RBAC/lineage mirroring Unity Catalog standards.',
        [
          'Document dbt exposures, freshness SLAs, and column ownership in catalog metadata.',
          'Isolate staging tables from BI-facing star schema marts.',
        ],
      ],
      retention_vacuum: [
        'Tune Snowflake Time Travel by layer and lifecycle raw S3 JSON into Glacier cold storage.',
        [
          'Transient staging tables keep 1 day Time Travel; Gold facts keep 7–14 days.',
          'Archive immutable S3 JSON older than 90 days to S3 Glacier.',
        ],
      ],
    }),
    tradeOffs: [
      makeTradeOff(
        'scd2_engine',
        'Snowflake MERGE vs. dbt Snapshots',
        'Custom SQL MERGE SCD2',
        'dbt snapshot (managed SCD2)',
        'dbt snapshots standardize SCD2 boilerplate and testing; custom MERGE offers tighter control over multi-step batch ordering.'
      ),
      makeTradeOff(
        'ingest_mode',
        'Glue Job Bookmarks vs. Explicit Date Partitions',
        'Explicit date partitions',
        'Glue job bookmarking',
        'Explicit partitions are easy to inspect and re-run during backfills; bookmarks automate simple append-only file tracking.'
      ),
      makeTradeOff(
        'warehouse_concurrency',
        'Snowflake Clustering Cost vs. Query Speed',
        'Auto-clustering on large facts',
        'Rely on natural ingest order',
        'Skip auto-clustering until tables exceed ~1 TB; natural date-ordered inserts give great pruning for free at smaller scale.'
      ),
    ],
  },
  'PROJ-16': {
    spec: makeSpec({
      ingestion_dlq: [
        'Apache NiFi RouteOnAttribute validates schemas and diverts failed FlowFiles into a DLQ queue.',
        [
          'Persist NiFi provenance lineage for every routed or dropped FlowFile.',
          'Apply queue backpressure thresholds to prevent heap exhaustion during downstream outages.',
        ],
      ],
      idempotency: [
        'Deterministic micro-batch S3 filenames + Snowpipe file tracking stop duplicate loads.',
        [
          'Attach FlowFile UUID + ingest_ts attributes for downstream MERGE deduplication.',
          'Verify Snowpipe COPY_HISTORY before purging NiFi replay logs.',
        ],
      ],
      scd2_partition: [
        'Time-partitioned micro-batch S3 drops; Snowflake Streams/Tasks maintain Silver SCD2 dimensions.',
        [
          'Batch tiny events inside NiFi MergeContent (e.g., 16–64 MB compressed) before S3 PUT.',
          'Cluster Snowflake live fact tables by event_date.',
        ],
      ],
      governance: [
        'TLS mutual auth on NiFi ingress, IAM roles for S3/SQS, and Snowflake RBAC (UC-equivalent).',
        [
          'Restrict sensitive attributes via NiFi RecordPath masking before leaving edge zone.',
          'Audit provenance retention and role changes centrally.',
        ],
      ],
      retention_vacuum: [
        'Bound NiFi content/provenance repositories; tier S3 micro-batches and Snowflake Time Travel.',
        [
          'Expire NiFi provenance records after 7–14 days to protect local disk.',
          'Move S3 raw micro-batches > 30 days to Infrequent Access / Glacier.',
        ],
      ],
    }),
    tradeOffs: [
      makeTradeOff(
        'ingest_tool',
        'Apache NiFi vs. Kafka + Connect',
        'Apache NiFi visual routing',
        'Kafka + Sink Connector',
        'NiFi shines for heterogeneous legacy HTTP/TCP sources with visual backpressure; Kafka scales far higher for distributed pub/sub.'
      ),
      makeTradeOff(
        'batch_size',
        'NiFi Micro-Batch Sizing',
        'Larger batches (1–5 min / 32 MB)',
        'Tiny instant files (< 5s)',
        'Larger merged files slash S3 PUT and Snowpipe per-file billing overhead; tiny files trade cost for lower latency.'
      ),
      makeTradeOff(
        'warehouse_concurrency',
        'Snowpipe Serverless vs. Scheduled Warehouse',
        'Snowpipe serverless auto-ingest',
        'Dedicated XS warehouse loop',
        'Snowpipe removes idle warehouse spend for uneven live traffic; a dedicated XS loop can be cheaper under heavy steady throughput.'
      ),
    ],
  },
  'PROJ-17': {
    spec: makeSpec({
      ingestion_dlq: [
        'EventBridge + Lambda lands raw payloads with DLQ retry queues; Snowpipe load audits catch bad rows.',
        [
          'Route failed Lambda invocations to SQS DLQ with CloudWatch alarm notification.',
          'Query SNOWFLAKE.ACCOUNT_USAGE.COPY_HISTORY after every scheduled transform.',
        ],
      ],
      idempotency: [
        'Date-partitioned S3 keys and dbt incremental unique_key keep retries completely idempotent.',
        [
          'Write staging models as views/transient tables before promoting clean Gold marts.',
          'Run freshness + uniqueness + non-null dbt checks before Power BI refresh.',
        ],
      ],
      scd2_partition: [
        'Layered staging -> intermediate -> mart Snowflake models with SCD2 snapshots for track/artist stats.',
        [
          'Align Power BI incremental refresh window to Snowflake mart event_date partitions.',
          'Avoid joining unaggregated wide staging tables directly in BI.',
        ],
      ],
      governance: [
        'Strict RBAC separation (RAW, TRANSFORM, BI) mirroring Unity Catalog multi-tier permissions.',
        [
          'Publish column descriptions, lineage docs, and data ownership SLAs in catalog.',
          'Enforce resource monitors and monthly credit budgets per role/warehouse.',
        ],
      ],
      retention_vacuum: [
        'S3 raw retention policy + Snowflake transient intermediate tables minimize storage/Fail-safe spend.',
        [
          'Set resource monitor alerts at 75% (warn) and 95% (suspend non-critical) of monthly budget.',
          'Archive raw S3 snapshots > 90 days to Glacier.',
        ],
      ],
    }),
    tradeOffs: [
      makeTradeOff(
        'bi_refresh',
        'Power BI Incremental Refresh vs. Full Import',
        'Incremental refresh (last 7d)',
        'Full daily table import',
        'Incremental refresh cuts Snowflake credit burn and Power BI duration dramatically as fact history grows.'
      ),
      makeTradeOff(
        'modeling_style',
        'dbt Layered Marts vs. Monolithic SQL Views',
        'Materialized staging/int/mart',
        'Chained live SQL views',
        'Materialized marts shield BI concurrency from repeated compute; views save storage on tiny, infrequently queried datasets.'
      ),
      makeTradeOff(
        'warehouse_concurrency',
        'Resource Monitors & Warehouse Sizing',
        'XS/S auto-suspend + scale-out',
        'Single Medium warehouse',
        'Scaling out XS/S clusters serves parallel executive viewers cheaper and safer than over-provisioning a single Medium node.'
      ),
    ],
  },
  'PROJ-18': {
    spec: makeSpec({
      ingestion_dlq: [
        'Dedicated S3 logs/ and dlq/ prefixes capture API retry failures and Glue malformed records.',
        [
          'Quarantine unparseable nested arrays before Snappy Parquet conversion.',
          'Wire CloudWatch alarms on Glue job failure, timeout, and DLQ object count > 0.',
        ],
      ],
      idempotency: [
        'Idempotent S3 key naming (raw/dt=YYYY-MM-DD/source.json) + partition-scoped Glue overwrites.',
        [
          'Deduplicate Spotify track snapshots in Glue using deterministic composite key.',
          'Backfills re-run any date range cleanly without creating duplicate analytics rows.',
        ],
      ],
      scd2_partition: [
        'Snappy Parquet analytics zone partitioned by year/month/day with Athena Partition Projection.',
        [
          'Maintain SCD2 artist metadata snapshots separately from append-only daily plays.',
          'Size Parquet blocks to 128 MB for optimal Athena parallel S3 range reads.',
        ],
      ],
      governance: [
        'IAM least-privilege roles per S3 zone + Lake Formation / Glue Catalog RBAC (UC-equivalent).',
        [
          'Deny public bucket access, enforce SSE-S3/KMS encryption, and restrict raw/ from QuickSight.',
          'Track schema evolution safely via Glue Schema Registry / versioned Catalog definitions.',
        ],
      ],
      retention_vacuum: [
        'S3 lifecycle policies transition raw/, staging/, and logs/ automatically to lower cost tiers.',
        [
          'Expire staging/ and Athena temp outputs after 14 days; keep logs/ 90 days.',
          'Transition analytics/ historical Parquet > 180 days to S3 Glacier Instant Retrieval.',
        ],
      ],
    }),
    tradeOffs: [
      makeTradeOff(
        'partition_mgmt',
        'Athena Partition Projection vs. Glue Crawler',
        'Partition Projection (zero crawl)',
        'Scheduled Glue Crawler',
        'Partition Projection eliminates crawler costs and lookup latency for predictable date layouts; Crawlers fit irregular ad-hoc prefixes.'
      ),
      makeTradeOff(
        'bi_layer',
        'QuickSight SPICE vs. Direct Athena Query',
        'QuickSight SPICE cache',
        'Direct Athena SQL scan',
        'SPICE keeps concurrent dashboard clicks sub-second and caps per-TB Athena spend; direct queries fit live exploratory checks.'
      ),
      makeTradeOff(
        'file_format',
        'Parquet Column Pruning vs. Raw JSON Scans',
        'Snappy Parquet analytics zone',
        'Query raw JSON directly',
        'Converting to Parquet cuts Athena scan volume and latency by 80–95% on analytical column aggregations.'
      ),
    ],
  },
};

export function getProjectHld(project: ProjectDefinition): ProjectHldData {
  if (project.hld) return project.hld;
  const matched = PROJECT_HLD_BY_ID[project.id];
  if (matched) return matched;
  return PROJECT_HLD_BY_ID['PROJ-01'];
}
