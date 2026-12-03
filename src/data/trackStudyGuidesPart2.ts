import { SelfContainedStudyGuide } from './studyGuideGlossary';

export const TRACK_STUDY_GUIDES_PART_2: Record<string, SelfContainedStudyGuide> = {
  geospatial: {
    id: 'track-geospatial',
    kind: 'track',
    badgeLabel: 'Track 09 Study Guide · Geospatial & Petabyte Imagery',
    title: 'Geospatial & Petabyte-Scale Data — H3, S2, GIS & COG Rasters',
    subtitle: 'Replace slow O(N×M) polygon scans with H3/S2 integer equijoins, design 5PB/month COG imagery pipelines, and eliminate megacity skew.',
    bigPicture: {
      summary:
        'Naive geospatial queries test every GPS point against every neighborhood polygon (`ST_CONTAINS`), exploding into billions of heavy geometry checks. Petabyte-scale platforms (Google Maps, Uber, satellite/aerial imagery ops) convert locations into hierarchical 64-bit integer Grid IDs (Uber H3 hexagons or Google S2 Hilbert cells) and store giant imagery scenes as Cloud-Optimized GeoTIFFs (COGs) with indexed spatial metadata.',
      whyItMatters:
        'Turning a spatial polygon join into an H3/S2 integer equijoin speeds up surge pricing, geofencing, and tile completeness analytics by 100x–1,000x.',
      coreMentalModel:
        'Map `(lat, lon)` -> Discrete H3/S2 Cell ID at chosen resolution -> Cluster/partition warehouse tables by `(date, cell_prefix)` -> Store giant imagery pixels as tiled Cloud-Optimized GeoTIFFs in GCS while querying lightweight Parquet/BigQuery vector metadata.',
    },
    glossaryTerms: [
      {
        term: 'Uber H3 Hexagonal Grid & kRing(cell, k)',
        category: 'Spatial Indexing',
        plainMeaning:
          'Divides Earth into hierarchical hexagons (resolutions 0–15; res 8 ≈ 0.74 km²). Unlike squares (where diagonal neighbors are 1.41x farther), every hexagon neighbor center is equidistant—ideal for surge pricing and traffic smoothing.',
        howToUse:
          'Index pickups with `h3.latlng_to_cell(lat, lon, 8)` and expand search radius with integer set checks `h3.grid_disk(cell, 1)`.',
      },
      {
        term: 'Google S2 Geometry & Hilbert Space-Filling Curve',
        category: 'Spatial Indexing',
        plainMeaning:
          'Projects Earth onto a 6-face cube and numbers sub-cells along a continuous Hilbert curve into 64-bit integers. Nearby 2D points share nearby 1D S2 Cell IDs—making BigQuery `GEOGRAPHY` clustering naturally co-locate nearby regions on disk.',
        howToUse:
          'Use S2 when exact hierarchical parent-child containment or native BigQuery `CLUSTER BY geography_col` is required.',
      },
      {
        term: 'Cloud-Optimized GeoTIFF (COG) & Spatial Pyramid',
        category: 'Petabyte Raster Storage',
        plainMeaning:
          'A standard GeoTIFF must be downloaded completely before reading a corner. A COG organizes pixels into internal 256×256 tiles and pre-built overview pyramids so clients fetch ONLY the needed bounding box via HTTP Range Requests.',
        howToUse:
          'Store heavy raster tiles in GCS as COGs; never load raw pixel arrays into BigQuery—store bounding boxes, S2 tokens, freshness lag, and checksums in BigQuery.',
      },
      {
        term: 'Hot-Spot Spatial Skew (Megacity Hubs)',
        category: 'Distributed GIS',
        plainMeaning:
          'Airports and downtown districts (Manhattan, Koramangala) generate 1,000x more GPS pings per H3 cell than rural deserts, overloading single Spark/Dataflow workers grouped by `h3_index`.',
        howToUse:
          'Subdivide dense cells dynamically into finer child resolution (e.g. res 8 -> res 10) or salt hot H3 keys in two-stage aggregation.',
      },
      {
        term: 'Geodesic Distance vs Euclidean `sqrt(dx^2 + dy^2)`',
        category: 'Coordinate Math',
        plainMeaning:
          'Because longitude degrees shrink near the poles, flat `sqrt(dlat^2 + dlon^2)` produces severe distance errors outside the equator.',
        howToUse:
          'Always compute Haversine or `ST_DISTANCE(ST_GEOGPOINT(lon1, lat1), ST_GEOGPOINT(lon2, lat2))` on spherical coordinates.',
      },
    ],
    stepByStep: {
      intro: 'Use this 5-step Geospatial Pipeline & Spatial Join checklist:',
      steps: [
        {
          title: '1. Select Spatial Resolution Matching Use-Case Latency',
          detail: 'City surge (~0.7 km² -> H3 res 8), quick-commerce catchment (~0.1 km² -> H3 res 9), or regional imagery tiling (S2 level 10–14).',
        },
        {
          title: '2. Pre-Compute Cell IDs at Ingestion Time',
          detail: 'Compute `h3_index` / `s2_cell_id` once in Dataflow/Spark as points arrive so downstream BI & SQL execute pure integer equijoins.',
        },
        {
          title: '3. Separate Pixel Storage (GCS COG) From Vector Catalog (BigQuery)',
          detail: 'Write COG tiles to regional GCS buckets; publish tile metadata (`s2_region`, `freshness_lag_min`, `valid_tiles`, `corrupt_tiles`) to BigQuery.',
        },
        {
          title: '4. Mitigate City-Center Hot-Spot Skew',
          detail: 'Avoid partitioning strictly by city or single airport cell; compound partition keys with salt buckets or adaptive finer child cells.',
        },
        {
          title: '5. Validate Coordinate Ordering (lon, lat vs lat, lon)',
          detail: 'BigQuery `ST_GEOGPOINT(longitude, latitude)` takes LONGITUDE FIRST; Python H3 takes `(lat, lon)`—swapping them puts Bengaluru in the ocean!',
        },
      ],
      patternTitle: 'Fast H3 Equijoin & Spatial Surge Aggregation Pattern',
      patternCode: `-- Replace slow ST_CONTAINS polygon join with H3 integer equijoin
WITH trip_counts AS (
  SELECT h3_index,
         COUNT(*) AS completed_trips,
         ROUND(SUM(fare_usd), 2) AS total_fare
  FROM trips
  WHERE status = 'COMPLETED'
  GROUP BY h3_index
)
SELECT z.city, z.zone_name, z.base_surge,
       COALESCE(t.completed_trips, 0) AS completed_trips,
       COALESCE(t.total_fare, 0.0) AS total_fare
FROM zones z
LEFT JOIN trip_counts t ON z.h3_index = t.h3_index
ORDER BY total_fare DESC;`,
    },
    workedExample: {
      title: 'Why Pre-Filtering Inside CTE Preserves 0-Trip Zones',
      scenario: 'Zone Indiranagar has 1 COMPLETED trip and 1 CANCELLED trip; Zone Whitefield has 0 COMPLETED trips. Contrast WHERE vs ON/CTE.',
      inputLabel: 'Sample Trips Table',
      inputTable: {
        columns: ['trip_id', 'h3_index', 'zone', 'status', 'fare_usd'],
        rows: [
          ['9002', '8860145b07', 'Indiranagar', 'COMPLETED', '14.0'],
          ['9005', '8860145b07', 'Indiranagar', 'CANCELLED', '0.0'],
        ],
      },
      traceSteps: [
        'If you write `LEFT JOIN trips t ... WHERE t.status = "COMPLETED"`, any zone with zero completed trips gets dropped completely.',
        'Instead, pre-aggregate `WHERE status = "COMPLETED"` inside `trip_counts` (reduces billions of trips by 50x before joining!) and `LEFT JOIN zones z` onto `trip_counts`.',
        'Wrap nullable sums with `COALESCE(..., 0)` so empty zones report 0 completed trips cleanly.',
      ],
      outputLabel: 'Correct Zone Summary',
      outputTable: {
        columns: ['zone_name', 'completed_trips', 'total_fare'],
        rows: [
          ['Indiranagar', '1', '14.0'],
          ['Whitefield', '0', '0.0'],
        ],
      },
      takeaway: 'Pre-aggregating trips by `h3_index` inside a CTE both shrinks shuffle volume AND keeps zero-activity zones safe.',
    },
    edgeCases: [
      {
        caseTitle: 'Swapping `(lat, lon)` vs `(lon, lat)` order',
        whyItBreaks: 'BigQuery `ST_GEOGPOINT(lon, lat)` vs H3 `latlng_to_cell(lat, lon)` use opposite orders; swapping silently misplaces points or fails latitude `[-90, 90]` checks.',
        exactRule: 'Explicitly name arguments and validate `lat BETWEEN -90 AND 90` and `lon BETWEEN -180 AND 180` at ingestion.',
      },
      {
        caseTitle: 'Choosing too fine an H3 resolution (res 13–15) for global joins',
        whyItBreaks: 'Creates trillions of sparse hexagons, blowing up group-by hash tables.',
        exactRule: 'Use res 7–9 for city operations and aggregate upward via `h3.cell_to_parent()` when zooming out.',
      },
      {
        caseTitle: 'Border/boundary polygon edge points',
        whyItBreaks: 'An H3 center inside Zone A might have a tiny corner overlapping Zone B.',
        exactRule: 'For billing/legal boundaries, combine H3 coarse pre-filter with exact `ST_CONTAINS` only on border cells.',
      },
    ],
  },

  modeling: {
    id: 'track-modeling',
    kind: 'track',
    badgeLabel: 'Track 10 Study Guide · Kimball Dimensional Modeling',
    title: 'Dimensional Data Modeling — Grain, SCD Type 2, Facts & Bridges',
    subtitle: 'Declare crisp atomic grain, model point-in-time SCD Type 2 history, design Accumulating/Periodic Snapshots, and prevent join fan-out.',
    bigPicture: {
      summary:
        'Clean schemas make every downstream SQL query simple and trustworthy; sloppy schemas cause silent double-counting, slow range joins, and diverging finance vs ops numbers. Kimball Dimensional Modeling separates measurable business events (Fact tables) from descriptive context (Conformed Dimensions), anchored by one unbreakable rule: every Fact table has ONE explicit atomic grain.',
      whyItMatters:
        'More data engineering interviews fail on mismatched table grain and faulty SCD Type 2 history handling than on SQL syntax.',
      coreMentalModel:
        '1. Pick Business Process -> 2. Declare Exact Grain (what is 1 row?) -> 3. Identify Conformed Dimensions (with Surrogate Keys & SCD2 validity intervals) -> 4. Choose Fact Type (Transaction / Periodic Snapshot / Accumulating Snapshot) & additive vs non-additive measures.',
    },
    glossaryTerms: [
      {
        term: 'Atomic Grain & Fan-Out Protection',
        category: 'Core Modeling Rule',
        plainMeaning:
          'Grain states what ONE single row represents ("one order line item", "one imagery tile ingestion run"). Mixing grains in the same table or joining two detail tables directly creates multiplicative Fan-Out.',
        howToUse:
          'Write the grain as a comment on every table DDL (`-- Grain: 1 row per order_line_id`) and verify every FK matches that grain.',
      },
      {
        term: 'SCD Type 1 vs Type 2 vs Type 3',
        category: 'Historical Dimensions',
        plainMeaning:
          'Type 1 overwrites attributes in place (loses history). Type 2 appends a new version row with new `surrogate_key`, `effective_from`, `effective_to`, and `is_current` (full audit history). Type 3 adds a single `prev_tier` column (tracks 1 prior value only).',
        howToUse:
          'Always use SCD Type 2 when historical facts (e.g. Q1 orders) must report the customer tier or SLA target active AT THAT TIME.',
      },
      {
        term: 'Transaction vs Periodic Snapshot vs Accumulating Snapshot Fact',
        category: 'Fact Table Patterns',
        plainMeaning:
          'Transaction Fact logs discrete immutable events (`fact_orders`). Periodic Snapshot logs state at regular intervals (`fact_daily_account_balance`). Accumulating Snapshot updates a single row as an order moves through milestones (`ordered_at`, `shipped_at`, `delivered_at`).',
        howToUse:
          'Never sum account balances across days (`SUM(balance)` over 30 days is meaningless—balances are semi-additive, average/latest across time!).',
      },
      {
        term: 'Degenerate Dimension & Junk Dimension',
        category: 'Kimball Patterns',
        plainMeaning:
          'A Degenerate Dimension is a transaction ID (`order_number`, `invoice_id`) kept directly inside the Fact table without its own table. A Junk Dimension groups tiny low-cardinality flags (`is_gift`, `payment_method`, `channel`) into one clean compact dimension.',
        howToUse:
          'Combine 5 boolean flags into one `dim_order_flags` Junk Dimension to avoid bloating wide Fact tables with 5 FK columns.',
      },
      {
        term: 'Bridge Table (Many-to-Many / Hierarchies)',
        category: 'M:N Modeling',
        plainMeaning:
          'Connects one Fact row to N Dimension tags/categories cleanly, optionally storing an allocation `weight_factor` summing to 1.0.',
        howToUse:
          'Use a Bridge Table instead of comma-separated strings or repeating N columns (`tag_1`, `tag_2`, `tag_3`).',
      },
    ],
    stepByStep: {
      intro: 'Use Kimball’s 5-step modeling discipline on every schema design problem:',
      steps: [
        {
          title: '1. State Business Process & Exact Atomic Grain',
          detail: 'Never start drawing boxes until you say: "One row in fact_X equals one..."',
        },
        {
          title: '2. Design Conformed Dimensions With Surrogate Keys',
          detail: 'Separate immutable Natural Keys (`customer_id`) from versioned Surrogate Keys (`customer_sk`). Include `effective_from`, `effective_to` (`9999-12-31`), and `is_current`.',
        },
        {
          title: '3. Classify Measures (Additive, Semi-Additive, Non-Additive)',
          detail: 'Amounts are additive across all dims; account balances are semi-additive (cannot sum across Date!); percentages/ratios are non-additive (store numerator & denominator instead!).',
        },
        {
          title: '4. Resolve Late-Arriving Facts & Dimensions',
          detail: 'If a fact arrives before its dimension record exists, insert an "Inferred Member" stub in `dim_entity` with a placeholder SK, then enrich it later without blocking facts.',
        },
        {
          title: '5. Add Physical Partitioning, Clustering & BI Contracts',
          detail: 'Partition Fact tables by event date, cluster by top 3–4 filter FKs, and add `not_null` / `unique` / `accepted_values` tests.',
        },
      ],
      patternTitle: 'Kimball Star Schema DDL With SCD2 & Surrogate Keys',
      patternCode: `CREATE TABLE dim_customer_scd2 (
  customer_sk BIGINT PRIMARY KEY,
  customer_id VARCHAR(64) NOT NULL,   -- Natural Key
  tier VARCHAR(32) NOT NULL,
  effective_from TIMESTAMP NOT NULL,
  effective_to TIMESTAMP NOT NULL DEFAULT '9999-12-31 23:59:59',
  is_current BOOLEAN NOT NULL
);

-- Grain: 1 row per completed or cancelled order
CREATE TABLE fact_orders (
  order_sk BIGINT PRIMARY KEY,
  customer_sk BIGINT NOT NULL,        -- Resolved SCD2 version FK!
  date_key INT NOT NULL,
  order_ts TIMESTAMP NOT NULL,
  amount DECIMAL(14,2) NOT NULL
);`,
    },
    workedExample: {
      title: 'Point-in-Time Fact Attribution vs Buggy `is_current = 1` Join',
      scenario: 'Aarav (ID 101) was Gold until 2026-03-14 and upgraded to Platinum on 2026-03-15. Order #1001 ($900) happened Feb 10; Order #1002 ($320) happened Mar 20.',
      inputLabel: 'dim_customers (SCD2) + orders',
      inputTable: {
        columns: ['customer_sk', 'customer_id', 'tier', 'effective_from', 'effective_to', 'is_current'],
        rows: [
          ['5001', '101', 'Gold', '2025-01-01', '2026-03-14', '0'],
          ['5002', '101', 'Platinum', '2026-03-15', '9999-12-31', '1'],
        ],
      },
      traceSteps: [
        'Buggy query (`WHERE is_current = 1`): Drops row 5001 -> assigns BOTH $900 and $320 ($1,220 total) to Platinum—rewriting Q1 history falsely!',
        'Correct point-in-time join (`o.order_ts BETWEEN c.effective_from AND c.effective_to`): Order #1001 (Feb 10) matches SK 5001 (Gold); Order #1002 (Mar 20) matches SK 5002 (Platinum).',
      ],
      outputLabel: 'Auditable Historical Revenue by Tier',
      outputTable: {
        columns: ['customer_id', 'tier_at_order', 'total_spend'],
        rows: [
          ['101', 'Gold', '900.00'],
          ['101', 'Platinum', '320.00'],
        ],
      },
      takeaway: 'Never store pre-calculated percentages in a fact table (store numerator + denominator) and never use `is_current = 1` on historical joins.',
    },
    edgeCases: [
      {
        caseTitle: 'Overlapping `[effective_from, effective_to]` SCD2 intervals',
        whyItBreaks: 'A single fact timestamp matches TWO dimension rows simultaneously, silently doubling revenue in star joins.',
        exactRule: 'Use half-open `[effective_from, effective_to)` or ensure atomic MERGE closes old row strictly 1 second/microsecond before opening the new row.',
      },
      {
        caseTitle: 'Summing non-additive ratios or semi-additive balances across time',
        whyItBreaks: 'Adding daily percentages or daily bank balances gives nonsensical numbers (e.g. 30x inflated cash).',
        exactRule: 'Store additive components (`valid_tiles`, `expected_tiles`) in Facts and compute ratios at query time via Ratio-of-Sums.',
      },
      {
        caseTitle: 'Using `NULL` for `effective_to` on active dimension rows',
        whyItBreaks: 'Every downstream query breaks `BETWEEN effective_from AND effective_to` unless wrapped in `COALESCE`.',
        exactRule: 'Store active `effective_to` as sentinel `9999-12-31 23:59:59`.',
      },
    ],
  },

  sysdesign: {
    id: 'track-sysdesign',
    kind: 'track',
    badgeLabel: 'Track 11 Study Guide · Streaming & System Design',
    title: 'Data System Design — Backpressure, Checkpoints, CDC & Kappa/Lambda',
    subtitle: 'Design 1M QPS streaming counters, exactly-once Debezium CDC pipelines, backpressure resilience, and Dead-Letter Queues.',
    bigPicture: {
      summary:
        'Real-time Data System Design tests how pipelines behave when networks split, traffic spikes 10x, producers retry duplicates, or downstream warehouses pause for maintenance. Robust architectures decouple components via durable logs (Kafka/PubSub), enforce schema contracts, use event-time watermarks with RocksDB checkpoints, and guarantee idempotent sinks.',
      whyItMatters:
        'A tightly coupled pipeline drops data on bursts or cascades retries into a full production outage.',
      coreMentalModel:
        'Buffer Bursts (Kafka/PubSub partitioned by compound key) -> Validate Schema & Isolate Poison Pills (DLQ) -> Stateful Stream Compute (Event-Time Watermarks + Checkpoint Barriers) -> Idempotent Warehouse/KV Sink (MERGE or Bigtable upsert).',
    },
    glossaryTerms: [
      {
        term: 'Debezium Log-Based CDC vs Polling Queries',
        category: 'Change Data Capture',
        plainMeaning:
          'Polling `SELECT * WHERE updated_at > last_ts` misses hard DELETEs and puts heavy query load on OLTP databases. Log-based CDC (Debezium / GCP Datastream) tails Postgres WAL / MySQL binlog asynchronously with ~0% DB query overhead and captures every INSERT, UPDATE, and DELETE.',
        howToUse:
          'Always attach tombstone/delete handling and an initial snapshot lock-free backfill strategy when designing CDC.',
      },
      {
        term: 'Lambda vs Kappa Architecture',
        category: 'Pipeline Topology',
        plainMeaning:
          'Lambda maintains TWO separate codebases (fast streaming + slow batch correction) which drift out of sync. Kappa runs ONE unified streaming engine (Flink/Beam/Dataflow) over a replayable log (Kafka/PubSub + Lakehouse backfill) to handle both real-time and historical replay.',
        howToUse:
          'Prefer Kappa when event logs cover retention or Iceberg/BigQuery unified engines handle both stream and batch seamlessly.',
      },
      {
        term: 'Backpressure & Consumer Lag',
        category: 'Flow Control',
        plainMeaning:
          'When downstream sinks slow down, Flink/Kafka applies backpressure upstream—buffering unread messages inside durable Kafka partitions until autoscaling workers catch up, rather than dropping packets or crashing on OOM.',
        howToUse:
          'Monitor `consumer_group_lag` and size Kafka partition retention >= 3–7 days so operators have ample time to fix broken sinks and replay.',
      },
      {
        term: 'Dead-Letter Queue (DLQ) & Quarantine',
        category: 'Fault Isolation',
        plainMeaning:
          'A single malformed JSON "poison pill" message would make a strict consumer crash, restart, and re-read the same bad message forever! DLQ routes unparseable events aside with error metadata so healthy traffic keeps flowing.',
        howToUse:
          'Wire alerting on DLQ spike rate AND build a scripted replay tool once the parser bug is fixed.',
      },
      {
        term: 'Compound Partition Keying (Avoiding Hot Partitions)',
        category: 'Throughput Scaling',
        plainMeaning:
          'Partitioning Kafka strictly by `country` overloads the US/India partitions 100x over small countries. Compounding or hashing `(country, user_id)` or `(tenant_id, rand_shard)` spreads writes evenly across all brokers.',
        howToUse:
          'Ask whether strict global ordering is truly needed—usually per-entity `(user_id)` ordering is enough and scales horizontally.',
      },
    ],
    stepByStep: {
      intro: 'Structure every 45-minute Data System Design interview in these 5 ordered steps:',
      steps: [
        {
          title: '1. Clarify Functional & Non-Functional Requirements + Scale Math',
          detail: 'Quantify QPS, peak burst factor (3x–10x), payload KB -> MB/s & TB/day, freshness SLA, and durability/ordering expectations.',
        },
        {
          title: '2. Draw High-Level Ingestion & Decoupling Buffer',
          detail: 'Place API Gateway/CDC -> Schema Registry -> Kafka or Pub/Sub. Explicitly show the DLQ branch for poison pills.',
        },
        {
          title: '3. Design Stateful Stream Processing & Watermarks',
          detail: 'Specify windowing (tumbling/sliding/session), Event-Time Watermarks, Allowed Lateness, and RocksDB/Dataflow checkpoint state TTL.',
        },
        {
          title: '4. Choose Storage & Serving Tiers (Hot KV vs Cold Lakehouse)',
          detail: 'Hot point lookups (<10ms) go to Bigtable/Redis; analytical slice-and-dice goes to BigQuery/Iceberg via Storage Write API / idempotent MERGE.',
        },
        {
          title: '5. Deep-Dive Bottlenecks, Skew, Replay & Observability',
          detail: 'Explain hot-key salting, backpressure alerts (consumer lag), exactly-once dedup, and multi-region failover.',
        },
      ],
      patternTitle: 'Exactly-Once Streaming Architecture Blueprint',
      patternCode: `Producers / OLTP WAL (Debezium)
   --> Kafka / Pub/Sub (Compound Partition Key + 7d Retention)
         |-- [Invalid Schema] --> Dead-Letter Queue (GCS) + PagerDuty Alert
   --> Flink / Dataflow (Event-Time Watermark + State TTL + Dedup)
         |-- Hot Serving (<10ms) --> Bigtable / Redis
         |-- Analytical Mart     --> BigQuery / Iceberg (Idempotent MERGE)`,
    },
    workedExample: {
      title: '1M QPS Ad Click Attribution — Why Compound Keys & Pre-Aggregation Win',
      scenario: '1,000,000 clicks/sec arrive across 50,000 campaigns, where 1 Super Bowl campaign owns 30% of all clicks.',
      inputLabel: 'Traffic Distribution',
      inputText: 'Total = 1M events/sec | Payload = 1 KB -> 1 GB/s raw ingress | Hot key campaign_501 = 300k/sec',
      traceSteps: [
        'If Kafka & Flink partition strictly by `campaign_id`, partition #501 takes 300 MB/s on 1 broker/worker -> immediate crash!',
        'Instead, partition ingress by `(campaign_id, hash(user_id) % 32)` -> spreads campaign_501 evenly across 32 partitions (~9.3k/s each).',
        'Flink runs 10-second tumbling window pre-aggregation per `(campaign_id, shard_32)` inside worker RAM, emitting ONLY 1 summary row per shard every 10s (reducing 10M raw clicks into ~50k summary rows!).',
      ],
      outputLabel: 'Sink Write Reduction',
      outputText: '1,000,000 raw writes/sec reduced by 200x -> ~5,000 clean aggregated upserts/sec into BigQuery & Bigtable.',
      takeaway: 'Never write 1M raw events/sec straight into warehouse MERGE statements—pre-aggregate in short stateful windows first.',
    },
    edgeCases: [
      {
        caseTitle: 'Deduplication state growing without bound (OOM)',
        whyItBreaks: 'Storing every `event_id` seen over months fills Flink RocksDB disk/RAM until checkpoints time out.',
        exactRule: 'Bound streaming dedup TTL (e.g., 24h) and rely on partitioned warehouse MERGE for rare multi-day duplicates.',
      },
      {
        caseTitle: 'Replaying 7 days of Kafka backlog floods downstream DBs',
        whyItBreaks: 'Consumer reads 10x historical speed and overwhelms Bigtable/Postgres connections.',
        exactRule: 'Rate-limit backfill consumers or separate historical replay onto a dedicated Dataflow batch pipeline.',
      },
      {
        caseTitle: 'Out-of-order CDC DELETE arriving before INSERT during network glitch',
        whyItBreaks: 'Deleting a row before it exists makes the delayed INSERT resurrect a deleted record!',
        exactRule: 'Track source `lsn / tx_ts` version numbers in target MERGE (`WHEN MATCHED AND s.lsn > t.lsn`) so stale writes are ignored.',
      },
    ],
  },

  genai: {
    id: 'track-genai',
    kind: 'track',
    badgeLabel: 'Track 12 Study Guide · GenAI, RAG & LLM Data Engineering',
    title: 'GenAI, RAG & LLM Pipelines — Hybrid Search, RRF, ACLs & Evals',
    subtitle: 'Build incremental structure-aware RAG ingestion, fuse dense + BM25 search via RRF, enforce ACL pre-filtering, and measure groundedness.',
    bigPicture: {
      summary:
        'Enterprise GenAI fails mostly because of bad data engineering—not LLM weights. Splitting PDFs mid-table produces hallucinated numbers, re-embedding entire corpora on 1-page edits wastes budget, and filtering permissions AFTER Top-K vector retrieval leaks secrets or returns zero results. Production RAG treats document ingestion, chunking, hybrid indexing, ACL pre-filtering, and evaluation as a disciplined pipeline.',
      whyItMatters:
        'Data Engineers own 80% of production RAG quality: clean chunk boundaries, fresh incremental updates, deterministic permissions, and automated regression evals.',
      coreMentalModel:
        'Incremental Hash Check (skip unchanged docs) -> Structure-Aware Chunking (preserve tables & parent headers) -> Hybrid Index (Dense Embedding + BM25 + ACL metadata tags) -> Query Pre-Filter ACL -> RRF Fusion + Rerank -> Groundedness Eval.',
    },
    glossaryTerms: [
      {
        term: 'Reciprocal Rank Fusion (RRF)',
        category: 'Hybrid Search Scoring',
        plainMeaning:
          'Cosine similarity (0.0–1.0) and BM25 lexical scores (0–30+) live on incompatible numeric scales. RRF discards raw scores and combines rank positions: `1/(60 + rank_dense) + 1/(60 + rank_bm25)`, letting documents strong in BOTH rise cleanly to the top.',
        howToUse:
          'Keep constant `k = 60` and cast numerators as floats (`1.0 / (60 + RANK() ...)`) in SQL so integer division never truncates to 0.',
      },
      {
        term: 'Metadata Pre-Filtering vs Post-Filtering (ACL Leakage)',
        category: 'RAG Security & Recall',
        plainMeaning:
          'If you fetch Top-10 vectors globally and THEN drop unauthorized rows (`WHERE tenant_id = "acme"`), an authorized user might get 0 chunks back (and even probing latency/empty sets leaks document existence). Pre-filtering evaluates `tenant_id` / `acl_groups` INSIDE the vector index scan.',
        howToUse:
          'Always index `tenant_id`, `acl_groups`, and `effective_date` inside the vector store (Vertex Vector Search / pgvector / Snowflake Cortex Search) for pre-filtering.',
      },
      {
        term: 'Structure-Aware / Parent-Child Chunking',
        category: 'Document Parsing',
        plainMeaning:
          'Blindly slicing every 500 characters cuts tables and code blocks in half. Structure-aware chunking splits along Markdown headings/paragraphs, indexes small child chunks for sharp search matching, and passes the full parent section or intact table to the LLM.',
        howToUse:
          'Keep tables intact as Markdown/JSON chunks with column headers repeated so numeric RAG queries stay grounded.',
      },
      {
        term: 'Content Hashing for Incremental Re-Embedding',
        category: 'LLMOps FinOps',
        plainMeaning:
          'Computes SHA-256 hashes per document/section before calling embedding APIs. If a 10,000-page Confluence space has 5 updated pages, only those changed hashes get re-embedded and upserted.',
        howToUse:
          'Store `(doc_id, chunk_id, content_sha256)` in your metadata store and compute set diffs (`new`, `changed`, `deleted`) on every sync.',
      },
      {
        term: 'Faithfulness, Context Recall & Groundedness Metrics',
        category: 'RAG Evaluation',
        plainMeaning:
          'Context Recall measures whether retrieval actually fetched the gold evidence chunks. Faithfulness / Groundedness checks whether every claim in the LLM’s answer is directly supported by retrieved context (zero hallucinated facts).',
        howToUse:
          'Gate prompt/chunking deploys in CI against a golden test set tracking Context Recall, Groundedness pass rate, and p95 latency.',
      },
    ],
    stepByStep: {
      intro: 'Build every GenAI / RAG Data Pipeline using this 5-step architecture:',
      steps: [
        {
          title: '1. Extract Clean Structure (Multimodal PDF / Table / Markdown)',
          detail: 'Preserve section headings, intact tables, doc_id, updated_at, and ACL metadata tags during ingestion.',
        },
        {
          title: '2. Deduplicate & Diff via Content Hashing',
          detail: 'Hash each section (`sha256`); re-embed ONLY changed chunks and delete stale orphaned chunk IDs from the vector index.',
        },
        {
          title: '3. Build Hybrid Dense + Sparse Retrieval With Pre-Filtered ACLs',
          detail: 'Enforce `tenant_id` / `acl_groups` inside the vector index query, retrieve Top-50 Dense + Top-50 BM25, and fuse via RRF (`k=60`).',
        },
        {
          title: '4. Cross-Encoder Rerank & Grounded Context Assembly',
          detail: 'Rerank fused Top-20 down to Top-5, attach parent section headers & citation IDs, and enforce read-only SQL/tool guardrails if generating SQL.',
        },
        {
          title: '5. Continuously Log & Evaluate Retrieval Telemetry',
          detail: 'Log `(query_id, chunk_id, cosine_score, bm25_score, grounded_pass, latency_ms)` to BigQuery to catch retrieval drift early.',
        },
      ],
      patternTitle: 'SQL Reciprocal Rank Fusion (RRF) Scoring Pattern',
      patternCode: `SELECT
  r.query_id,
  r.chunk_id,
  ROUND(
    (1.0 / (60 + RANK() OVER (PARTITION BY r.query_id ORDER BY r.cosine_score DESC))) +
    (1.0 / (60 + RANK() OVER (PARTITION BY r.query_id ORDER BY r.bm25_score DESC))),
    5
  ) AS rrf_score,
  r.grounded_pass
FROM retrieval_logs r
ORDER BY rrf_score DESC
LIMIT 10;`,
    },
    workedExample: {
      title: 'Why Hybrid RRF Beats Pure Vector Search on Exact Error Codes',
      scenario: 'User asks about "ERR_504_QUOTA". Chunk A has high semantic cosine but generic text; Chunk B mentions the exact error string.',
      inputLabel: 'Independent Dense & BM25 Ranks',
      inputTable: {
        columns: ['chunk_id', 'cosine_score (rank)', 'bm25_score (rank)'],
        rows: [
          ['chk-1 (Generic Timeout)', '0.91 (#1)', '4.1 (#4)'],
          ['chk-4 (Exact ERR_504_QUOTA)', '0.84 (#2)', '18.4 (#1)'],
        ],
      },
      traceSteps: [
        'Chunk chk-1: RRF = `1.0/(60 + 1) + 1.0/(60 + 4)` = `0.01639 + 0.01563` = `0.03202`.',
        'Chunk chk-4: RRF = `1.0/(60 + 2) + 1.0/(60 + 1)` = `0.01613 + 0.01639` = `0.03252`.',
        'Notice chk-4 ranks #1 overall (`0.03252 > 0.03202`) because it scored strongly in BOTH semantic meaning and exact lexical match!',
      ],
      outputLabel: 'Fused Output Ranking',
      outputTable: {
        columns: ['rank', 'chunk_id', 'rrf_score'],
        rows: [
          ['1', 'chk-4 (Exact ERR_504_QUOTA)', '0.03252'],
          ['2', 'chk-1 (Generic Timeout)', '0.03202'],
        ],
      },
      takeaway: 'Never rely purely on cosine vectors for technical docs, SKUs, or SQL tables—always pair dense search with BM25 via RRF.',
    },
    edgeCases: [
      {
        caseTitle: 'Post-filtering ACLs after vector Top-K retrieval',
        whyItBreaks: 'If Top-10 global matches belong to restricted tenants, post-filtering returns 0 chunks even though authorized docs exist at rank #11.',
        exactRule: 'Enforce ACL filters inside the index scan (metadata pre-filtering).',
      },
      {
        caseTitle: 'Stale deleted chunks lingering in Vector Store',
        whyItBreaks: 'LLM cites obsolete pricing or deleted HR policies after source docs are removed.',
        exactRule: 'Track document deletion tombstones and issue explicit delete calls by `doc_id` in incremental sync.',
      },
      {
        caseTitle: 'SQL-agent prompt injection or destructive DDL generation',
        whyItBreaks: 'Unchecked LLM SQL output could run `DROP TABLE` or cross-tenant `SELECT *`.',
        exactRule: 'Run generated SQL through an AST read-only parser + least-privilege service account + BigQuery `maximum_bytes_billed` cap.',
      },
    ],
  },

  mlfeatures: {
    id: 'track-mlfeatures',
    kind: 'track',
    badgeLabel: 'Track 13 Study Guide · ML Feature Engineering',
    title: 'ML Feature Engineering — Point-in-Time ASOF Joins, Skew & Drift',
    subtitle: 'Prevent future label leakage, unify Offline/Online Feature Stores (Feast), serve <10ms fraud features, and detect PSI covariate shift.',
    bigPicture: {
      summary:
        'Machine Learning models routinely achieve 99% accuracy in notebooks and fail miserably in production due to two Data Engineering bugs: Label Leakage (accidentally joining tomorrow’s feature state onto yesterday’s training label) and Training-Serving Skew (computing a feature slightly differently in PySpark batch vs Go/Python real-time serving).',
      whyItMatters:
        'A single `>` vs `<=` mistake in a feature join ruins millions of dollars of fraud or ads ranking models.',
      coreMentalModel:
        'Define Feature Transform ONCE (Feast Feature View) -> Materialize full history to Offline Store (BigQuery/Iceberg) AND latest values to Online Store (Redis/Bigtable <10ms) -> Train strictly with Point-in-Time ASOF joins (`feature_ts <= label_ts`).',
    },
    glossaryTerms: [
      {
        term: 'Point-in-Time ASOF Join (`feature_ts <= label_ts`)',
        category: 'Leakage Prevention',
        plainMeaning:
          'When training on a historical fraud label at `14:05:00`, you must look up the exact feature snapshot available AT `14:05:00`—not later at `15:00:00` after the account was banned! ASOF join grabs the newest feature row with `feature_ts <= label_ts`.',
        howToUse:
          'Join on `entity_id` AND `feature_ts <= label_ts`, keeping only `ROW_NUMBER() OVER (PARTITION BY label_id ORDER BY feature_ts DESC) = 1` (with optional max-staleness TTL).',
      },
      {
        term: 'Training-Serving Skew',
        category: 'Pipeline Consistency',
        plainMeaning:
          'Happens when batch training uses Spark SQL null-handling/timezones while online serving computes the same feature in Python/Java with subtle rounding, missing-value, or sliding-window differences.',
        howToUse:
          'Compute shared features in one Feature Store (Feast) or share identical On-Demand feature transform code across training and inference.',
      },
      {
        term: 'Offline Store vs Online Store (<10ms SLA)',
        category: 'Dual Storage Architecture',
        plainMeaning:
          'BigQuery/Snowflake excels at scanning 10TB historical training sets (seconds latency) but is too slow for real-time checkout scoring (<10ms). Redis/Bigtable serves latest key-value feature vectors in <5ms, updated incrementally by streaming/batch materialization.',
        howToUse:
          'Store ONLY the latest feature snapshot per entity key in Redis/Bigtable (with TTL) so RAM cost stays bounded.',
      },
      {
        term: 'Population Stability Index (PSI) & KL Divergence',
        category: 'Drift Monitoring',
        plainMeaning:
          'Quantifies how much live production feature distributions have shifted compared to the baseline training dataset (`PSI < 0.1` stable, `0.1–0.2` monitor, `> 0.2` significant covariate shift requiring investigation/retraining).',
        howToUse:
          'Compute binned PSI/null-rate metrics daily on inference feature logs before model accuracy degrades silently.',
      },
    ],
    stepByStep: {
      intro: 'Follow this 5-step ML Feature Pipeline design & verification flow:',
      steps: [
        {
          title: '1. Audit Time Travel & Feature Freshness Semantics',
          detail: 'Confirm every feature table has an immutable `feature_ts` (event/computation timestamp) and define max lookback staleness (e.g., 7 days).',
        },
        {
          title: '2. Implement Strict Point-in-Time ASOF Training Join',
          detail: 'Enforce `f.feature_ts <= l.label_ts` (NEVER `<` vs `>` confusion, NEVER join only on `entity_id`!) and take the latest qualifying snapshot per label.',
        },
        {
          title: '3. Split Streaming Velocity vs Batch Historical Features',
          detail: 'Compute 5m/1h fraud counts in Flink/Dataflow -> Bigtable/Redis; compute 30d/90d batch averages nightly in BigQuery/Spark.',
        },
        {
          title: '4. Protect Online Redis/Bigtable During Huge Backfills',
          detail: 'Throttle backfill materialization or write directly to BigQuery Offline Store only—never flood live low-latency Redis with 2 years of historical snapshots!',
        },
        {
          title: '5. Wire Feature Drift & Null-Rate Alerts (PSI)',
          detail: 'Log served feature vectors and alert when missing rates spike or `PSI > 0.2`.',
        },
      ],
      patternTitle: 'Portable SQL Point-in-Time ASOF Join (No Leakage)',
      patternCode: `WITH ranked_features AS (
  SELECT
    l.label_id,
    l.entity_id,
    l.label_ts,
    f.tx_count_1h,
    f.feature_ts,
    ROW_NUMBER() OVER (
      PARTITION BY l.label_id
      ORDER BY f.feature_ts DESC
    ) AS rn
  FROM training_labels l
  LEFT JOIN user_features f
    ON l.entity_id = f.entity_id
   AND f.feature_ts <= l.label_ts
)
SELECT label_id, entity_id, label_ts, COALESCE(tx_count_1h, 0) AS tx_count_1h
FROM ranked_features
WHERE rn = 1;`,
    },
    workedExample: {
      title: 'Point-in-Time ASOF Lookup Preventing Future Fraud Leakage',
      scenario: 'User u-1 had `tx_count_1h = 2` at 10:00, placed an order (label) at 10:15, and then spiked to `tx_count_1h = 99` at 10:30.',
      inputLabel: 'Feature Snapshots vs Label Timestamp',
      inputTable: {
        columns: ['feature_ts', 'tx_count_1h', 'relation_to_10:15_label'],
        rows: [
          ['10:00:00', '2', '<= 10:15 (VALID prior state)'],
          ['10:30:00', '99', '> 10:15 (FUTURE LEAKAGE!)'],
        ],
      },
      traceSteps: [
        'Rule checks `feature_ts <= label_ts (10:15:00)`: the 10:30 snapshot (`tx_count_1h = 99`) is excluded immediately.',
        'Among valid snapshots (`<= 10:15`), `ORDER BY feature_ts DESC` picks `10:00:00` (`tx_count_1h = 2`).',
        'Model learns strictly from information that existed before the transaction.',
      ],
      outputLabel: 'Leak-Free Training Row',
      outputText: '{ entity_id: "u-1", label_ts: "10:15:00", tx_count_1h: 2 }',
      takeaway: 'Always verify `feature_ts <= label_ts`—joining `is_current` or latest feature values leaks the future!',
    },
    edgeCases: [
      {
        caseTitle: 'Backfilling 1 year of features directly into Online Redis',
        whyItBreaks: 'Overwrites current real-time state with old historical values OR saturates Redis CPU/RAM, causing inference timeouts.',
        exactRule: 'Backfill historical snapshots ONLY into Offline Store (BigQuery/Parquet), and materialize only the latest snapshot per entity to Online Store.',
      },
      {
        caseTitle: 'Zero historical feature found before `label_ts` (Cold-Start Entity)',
        whyItBreaks: 'An INNER ASOF join drops brand-new users from training, biasing the model against cold-start traffic!',
        exactRule: 'Use `LEFT JOIN` + `COALESCE(..., default_val)` so cold-start entities remain in training.',
      },
      {
        caseTitle: 'Unbounded lookback picking a 2-year-old stale feature snapshot',
        whyItBreaks: 'Treats stale behavior from 2024 as fresh 2026 velocity.',
        exactRule: 'Enforce a TTL lower bound (`f.feature_ts >= l.label_ts - INTERVAL 7 DAY`) alongside `<= l.label_ts`.',
      },
    ],
  },

  dataops: {
    id: 'track-dataops',
    kind: 'track',
    badgeLabel: 'Track 14 Study Guide · Orchestration, dbt & DataOps',
    title: 'Airflow, dbt, IaC & DataOps — Incremental Models, WAP & SLAs',
    subtitle: 'Optimize dbt incremental merges, implement Write-Audit-Publish, scale Airflow DAGs cleanly, and enforce Looker/BI Engine SLA contracts.',
    bigPicture: {
      summary:
        'Writing one SQL query is easy; operating 2,000 interdependent pipelines reliably at 6 AM every day without breaking Looker dashboards or blowing cloud budgets is DataOps. Modern DataOps pairs modular Git-tested dbt transformations (with incremental partitions, contracts, and Write-Audit-Publish) with lightweight Airflow orchestration (TaskFlow API, dynamic mapping, deferrable sensors) and Terraform IaC.',
      whyItMatters:
        'A missing `incremental_predicates` filter in dbt quietly scans 10TB every hour, while bad Airflow top-level code crashes scheduler DAG parsing.',
      coreMentalModel:
        'Keep Airflow thin (schedule & deferrable sensors only, no heavy Python pandas in workers!) -> Push transforms into versioned dbt incremental models with 3-day lookbacks -> Validate in staging via Write-Audit-Publish before swapping production -> Monitor freshness, completeness, and BI Engine cache coverage.',
    },
    glossaryTerms: [
      {
        term: 'dbt `insert_overwrite` vs `merge` & `incremental_predicates`',
        category: 'Incremental Warehouse ETL',
        plainMeaning:
          '`insert_overwrite` replaces whole date partitions atomically (fast, zero duplicate merges, ideal for append/event tables). `merge` updates/inserts specific `unique_key` rows—but without `incremental_predicates`, BigQuery/Snowflake scans the ENTIRE multi-TB target table!',
        howToUse:
          'Always include a 2–3 day lookback (`>= DATE_SUB(CURRENT_DATE, 3)`) for late arrivals AND specify `incremental_predicates` on target partition keys when using `merge`.',
      },
      {
        term: 'Write-Audit-Publish (WAP) Pattern',
        category: 'Data Quality Gate',
        plainMeaning:
          'Never write unverified transformations directly into a table Looker reads. WAP writes new data to a hidden staging table or Iceberg/Snowflake branch, runs row-count/null/uniqueness tests (Audit), and swaps it live (Publish) only if 100% pass.',
        howToUse:
          'Use WAP on executive financial & operational SLA tables so broken upstream feeds pause cleanly instead of displaying bad numbers.',
      },
      {
        term: 'dbt Model Contracts & Slim CI (`state:modified+`)',
        category: 'CI/CD Safety',
        plainMeaning:
          'Model Contracts enforce exact column names and types at build time so accidental column drops fail PR checks immediately. Slim CI uses `dbt build --select state:modified+` to test ONLY models touched in the PR plus their downstream children.',
        howToUse:
          'Run Slim CI against deferred production manifests so every PR validates downstream Looker dependencies in minutes instead of hours.',
      },
      {
        term: 'Airflow Deferrable Operators vs Poke Sensors',
        category: 'Airflow Scalability',
        plainMeaning:
          'A traditional sensor in `poke` mode holds an entire worker slot hostage sleeping for hours. A Deferrable Operator releases the worker slot immediately and lets a lightweight async Python Triggerer watch the external file/job.',
        howToUse:
          'Never run DB queries or heavy imports at top-level module scope in DAG files (they execute every 30s in the DAG parser!) and switch long-wait sensors to `deferrable=True`.',
      },
      {
        term: 'BI Operational SLIs (Freshness, Completeness %, Anomaly Rate %)',
        category: 'Observability & FinOps',
        plainMeaning:
          'Measures pipeline health via exact Ratio-of-Sums contracts: `Completeness % = 100.0 * SUM(valid_tiles) / NULLIF(SUM(expected_tiles), 0)`, `Anomaly Rate % = 100.0 * SUM(corrupt_tiles) / NULLIF(SUM(expected_tiles), 0)`, plus Materialized View & BI Engine hit rates.',
        howToUse:
          'Audit `bi_query_audit` regularly: queries missing `used_bi_engine` or `used_mv` scan 1,000x more bytes and run 20x slower.',
      },
    ],
    stepByStep: {
      intro: 'Apply this 5-step DataOps & Reliability playbook:',
      steps: [
        {
          title: '1. Keep Orchestrator Layer Thin & Non-Blocking',
          detail: 'Move top-level DB/API calls inside `@task` bodies, use `.expand()` for parallel partitions, and switch wait sensors to `deferrable=True`.',
        },
        {
          title: '2. Pick the Right dbt Incremental Strategy',
          detail: 'Event partitions -> `insert_overwrite` with 3-day lookback. Mutable entities -> `merge` WITH `incremental_predicates` on target partition date.',
        },
        {
          title: '3. Gate Production Releases With WAP & Contracts',
          detail: 'Enforce `contract: {enforced: true}`, test `not_null` / `unique` / freshness in staging, and promote atomically.',
        },
        {
          title: '4. Instrument Operational SLIs & Quarantine Thresholds',
          detail: 'Compute weighted Ratio-of-Sums completeness, freshness lag, and anomaly rate per pipeline SLA target.',
        },
        {
          title: '5. Verify Downstream BI Acceleration (MV + BI Engine)',
          detail: 'Track `used_bi_engine` and `used_mv` flags so dashboards stay under 250ms p95 without bursting slots.',
        },
      ],
      patternTitle: 'Partition-Pruned dbt Incremental Config + Operational SLI Audit',
      patternCode: `-- dbt Model Config (BigQuery / Snowflake Safe Incremental)
{{ config(
  materialized='incremental',
  incremental_strategy='insert_overwrite',
  partition_by={'field': 'order_date', 'data_type': 'date'},
  incremental_predicates=["DBT_INTERNAL_DEST.order_date >= DATE_SUB(CURRENT_DATE(), INTERVAL 3 DAY)"]
) }}

-- Operational Pipeline Completeness & BI Audit Query
SELECT p.pipeline_name,
  ROUND(AVG(r.freshness_lag_min), 2) AS avg_lag_min,
  ROUND(100.0 * SUM(r.valid_tiles) / NULLIF(SUM(r.expected_tiles), 0), 2) AS completeness_pct,
  ROUND(100.0 * SUM(r.corrupt_tiles) / NULLIF(SUM(r.expected_tiles), 0), 2) AS anomaly_rate_pct
FROM tile_ingestion_runs r
JOIN pipeline_sla_targets p ON r.pipeline_id = p.pipeline_id
GROUP BY p.pipeline_name
ORDER BY completeness_pct ASC;`,
    },
    workedExample: {
      title: 'Why Ratio-of-Sums Beats Average-of-Ratios on Pipeline SLIs',
      scenario: 'Pipeline A ran a small test batch (100 tiles, 50% valid) and a huge production batch (10,000 tiles, 99.9% valid). Compare AVG(ratio) vs SUM(valid)/SUM(expected).',
      inputLabel: 'Two Ingestion Runs for Pipeline A',
      inputTable: {
        columns: ['run_id', 'expected_tiles', 'valid_tiles', 'run_completeness_pct'],
        rows: [
          ['run-1', '100', '50', '50.0%'],
          ['run-2', '10,000', '9,990', '99.9%'],
        ],
      },
      traceSteps: [
        'Wrong (`AVG(valid/expected)`): `(50.0 + 99.9) / 2 = 74.95%` -> triggers false P1 SLA breach!',
        'Correct (`100.0 * SUM(valid_tiles) / NULLIF(SUM(expected_tiles), 0)`): `100.0 * (50 + 9990) / (100 + 10000)` = `10040 / 10100` = `99.41%` -> reflects actual weighted tile health!',
      ],
      outputLabel: 'Metric Comparison',
      outputText: 'Wrong Unweighted Average = 74.95% | True Weighted Completeness = 99.41%',
      takeaway: 'Always aggregate numerators and denominators separately (`SUM(a) / NULLIF(SUM(b), 0)`) before dividing.',
    },
    edgeCases: [
      {
        caseTitle: 'Running `dbt merge` without `incremental_predicates`',
        whyItBreaks: 'Scans the entire 10TB destination table on every incremental run even when only 100 new rows arrived.',
        exactRule: 'Always supply partition filter bounds in `incremental_predicates` or use `insert_overwrite`.',
      },
      {
        caseTitle: 'Missing lookback window (`WHERE ts > (SELECT MAX(ts) FROM this)`)',
        whyItBreaks: 'Events arriving 2 hours late with older timestamps get skipped permanently when a later event already bumped MAX(ts).',
        exactRule: 'Use a fixed safety lookback (e.g. `- 3 DAYS`) paired with idempotent deduplication/overwrite.',
      },
      {
        caseTitle: 'Airflow top-level code calling BigQuery/Vault during DAG import',
        whyItBreaks: 'Scheduler parses all DAG files every 30s—top-level API calls exhaust connections and time out DAG loading.',
        exactRule: 'Move all network/DB calls inside `@task` functions or Airflow Variables/Connections fetched at task runtime.',
      },
    ],
  },

  behavioral: {
    id: 'track-behavioral',
    kind: 'track',
    badgeLabel: 'Track 15 Study Guide · Googleyness, Consulting & Leadership',
    title: 'Behavioral & Googleyness — Ambiguity, Pushback, Incidents & STAR+L',
    subtitle: 'Structure concrete 3-minute stories with personal ownership ("I"), trade-off metrics, stakeholder empathy, and blameless postmortems.',
    bigPicture: {
      summary:
        'Behavioral & Google Cloud Consulting rounds assess whether senior engineers trust you in front of a skeptical client VP during an ambiguous workshop or a P1 production outage. Strong answers never ramble or blame teammates—they clarify ambiguous constraints upfront, quantify trade-offs in plain business language, own specific technical actions ("I", not just "we"), and close with measurable metrics + blameless system guardrails.',
      whyItMatters:
        'Even candidates who ace SQL and System Design get rejected on Googleyness/Leadership if answers lack personal ownership, empathy, or concrete numbers.',
      coreMentalModel:
        'Use STAR+L (or CARL): Situation (scale + tension, 20s) -> Task (your exact ownership, 15s) -> Action (how you aligned people + technical execution, 75s) -> Result (latency/cost/SLA %, 25s) -> Learnings (systemic guardrail added, 15s).',
    },
    glossaryTerms: [
      {
        term: 'STAR+L / CARL Story Structure',
        category: 'Behavioral Framework',
        plainMeaning:
          'STAR+L stands for Situation, Task, Action, Result, Learnings. CARL stands for Context, Action, Result, Learning. Both force answers to stay structured under 3 minutes with heavy focus on Actions and measurable Results.',
        howToUse:
          'Spend 50% of your speaking time on Action (decisions, alignment, architecture trade-offs) and always state concrete numbers in Result.',
      },
      {
        term: 'Ambiguity Discovery ("We Need Real-Time Everything")',
        category: 'Cloud Consulting Skill',
        plainMeaning:
          'Clients often ask for buzzwords ("sub-second real-time streaming") without realizing streaming costs 5x more than 5-minute micro-batch. Strong consultants probe actual business actions, SLA, RPO/RTO, and team ops maturity first.',
        howToUse:
          'Ask: "What human or automated decision happens within 5 seconds of an event vs 15 minutes?"—then propose a phased pragmatic MVP.',
      },
      {
        term: 'Blameless Postmortem & Systemic Guardrails',
        category: 'Incident Ownership',
        plainMeaning:
          'When a pipeline fails in production, never blame an engineer ("Bob forgot a filter"). Focus on how the system allowed a bad change to ship (missing CI contract, unalerted lag) and what automated guardrail prevents recurrence forever.',
        howToUse:
          'Share 1 real failure you owned transparently: Mitigation (stop the bleeding first) -> Root Cause -> Permanent Guardrail.',
      },
      {
        term: 'Influence Without Authority & Phased Alignment',
        category: 'Stakeholder Management',
        plainMeaning:
          'When Product wants a risky deadline and Engineering wants a 3-month rewrite, avoid binary deadlock by staging delivery: Phase 1 ships critical SLA metrics safely with strict contracts; Phase 2 enables streaming optimization.',
        howToUse:
          'Back every pushback with concrete staging data/cost math rather than opinion ("it feels messy").',
      },
    ],
    stepByStep: {
      intro: 'Follow this 5-step playbook when answering any Behavioral or Consulting prompt:',
      steps: [
        {
          title: '1. Anchor Situation & Scale in 2 Sentences',
          detail: 'Give crisp context: system volume (e.g. "10+ TB/day banking Flume migration"), business deadline, and why it was hard/ambiguous.',
        },
        {
          title: '2. Clarify YOUR Personal Ownership ("I", not "We")',
          detail: 'State clearly what you personally owned, even inside a team of 5 ("I owned the shadow validation harness and led the VP trade-off workshop").',
        },
        {
          title: '3. Show Two Alternatives Evaluated & Why You Picked One',
          detail: 'Explain what you rejected (e.g. custom K8s Flink vs managed Dataflow + BigQuery) using latency, TCO, and client team maintainability.',
        },
        {
          title: '4. Quantify Results With Hard Before/After Numbers',
          detail: 'Always close Result with metrics: latency cut ("4h -> 12m"), monthly spend saved ("$18k/mo"), parity ("99.99%"), or P1 incidents ("zero in 9 months").',
        },
        {
          title: '5. End With Reflective Learning + Systemic Guardrail',
          detail: 'Name what you would do earlier next time AND what automated test/circuit-breaker you added to the platform.',
        },
      ],
      patternTitle: 'STAR+L / CARL Executive Response Blueprint',
      patternCode: `Situation (20s): Legacy Flume agents dropped 10TB/day banking bursts & missed 6AM SLA.
Task (15s): I owned designing zero-loss cloud migration + aligning skeptical Risk VP.
Action (75s): Ran 14-day Shadow-Run comparing legacy vs Pub/Sub->Dataflow->BQ parity;
              showed VP exact 5x cost delta between 1s vs 5m SLA -> agreed on 5m SLA MVP.
Result (25s): Cut latency 78%, 99.99% reconciled parity, zero P1 pages, saved $18k/mo.
Learning (15s): Should have aligned InfoSec DLQ retention limits 3 weeks earlier; added CI parity gate.`,
    },
    workedExample: {
      title: 'Transforming a Weak Vague Answer Into a Staff-Level STAR+L Answer',
      scenario: 'Prompt: "Tell me about a time you pushed back on a stakeholder requesting an over-engineered solution."',
      inputLabel: 'Weak Generic Answer (Fails Rubric)',
      inputText: '"My PM wanted real-time Kafka for a weekly dashboard, so we told them no and built batch SQL instead. They agreed and it worked fine."',
      traceSteps: [
        'Missing Situation scale (how much data? what SLA?), missing personal "I" ownership, and sounds dismissive instead of empathetic.',
        'Upgrade: State why the PM asked ("wanted fresh festival sales visibility"), show the math you presented ("200ms streaming costs $14k/mo vs $900/mo for 15-min dbt incremental"), and show the collaborative win.',
      ],
      outputLabel: 'Strong Staff-Level Upgrade',
      outputText: '"Our Retail VP requested sub-second Flink streaming for a 10M-event festival dashboard. I interviewed ops leads and discovered store restock triggers run every 30 minutes. I built a 1-page cost/latency comparison ($14k/mo streaming vs $900/mo BigQuery + dbt 15-min incremental) and proposed a 15-min MVP shipped in 2 weeks instead of 3 months—saving $155k/yr while hitting 100% of restock SLAs."',
      takeaway: 'Never say "no" empty-handed—diagnose the real human decision latency, show concrete TCO numbers, and propose a faster MVP.',
    },
    edgeCases: [
      {
        caseTitle: 'Saying "we" throughout the entire story',
        whyItBreaks: 'Interviewers cannot tell whether you wrote the pipeline or just attended meetings.',
        exactRule: 'Acknowledge teammates briefly, then pivot explicitly to "Specifically, I designed/coded/negotiated..."',
      },
      {
        caseTitle: 'Blaming teammates or "unreasonable" clients in a conflict story',
        whyItBreaks: 'Red flag for Googleyness & psychological safety.',
        exactRule: 'Frame conflict around misaligned constraints/incentives and show empathy for the stakeholder’s goal.',
      },
      {
        caseTitle: 'Giving hypothetical answers ("I would do X") instead of real past stories',
        whyItBreaks: 'Behavioral questions test past evidence—hypotheticals fail to demonstrate lived judgment.',
        exactRule: 'Always anchor in a concrete past project from your CARL Story Bank, even if small, and state real metrics.',
      },
    ],
  },
};
