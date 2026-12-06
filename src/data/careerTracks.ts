import {
  CloudStageConfigItem,
  ProvenanceTag,
  Question,
  TrackId,
  UserProgressState,
} from '../types/platform';

export interface Tier1CompanySpec {
  id: string;
  name: string;
  shortName: string;
  tierLabel: 'FAANG / Hyperscaler' | 'Data Platform Leader' | 'High-Scale Tech';
  accentBg: string;
  primaryRoles: string[];
  roundCount: number;
  interviewFormat: string;
  coreStack: string[];
  emphasis: {
    sql: number; // 1..5
    pythonDsa: number;
    modeling: number;
    systemDesign: number;
    cloudAi: number;
  };
  signatureFocus: string;
  linkedTracks: TrackId[];
  matchKeywords: string[];
}

export const TIER1_COMPANIES: Tier1CompanySpec[] = [
  {
    id: 'google',
    name: 'Google',
    shortName: 'Google',
    tierLabel: 'FAANG / Hyperscaler',
    accentBg: '#E3ECE3',
    primaryRoles: ['Data Engineer (L4/L5)', 'Cloud Engineer, Data and AI'],
    roundCount: 5,
    interviewFormat: 'GHA + SQL & Data Modeling + Python/DSA + RRK & System Design + Googleyness',
    coreStack: ['BigQuery', 'Dataflow / Beam', 'Pub/Sub', 'Vertex AI', 'Spark / Dataproc', 'Iceberg'],
    emphasis: { sql: 5, pythonDsa: 4, modeling: 5, systemDesign: 5, cloudAi: 5 },
    signatureFocus: 'Petabyte BigQuery optimization, late-arriving watermarks, Kimball/SCD2, Vertex AI RAG & consulting discovery.',
    linkedTracks: ['sql', 'python', 'dsa', 'modeling', 'sysdesign', 'geospatial', 'genai', 'dataops'],
    matchKeywords: ['google', 'bigquery', 'dataflow', 'pubsub', 'vertex', 'gcp', 'cloud spanner'],
  },
  {
    id: 'snowflake',
    name: 'Snowflake',
    shortName: 'Snowflake',
    tierLabel: 'Data Platform Leader',
    accentBg: '#DCE6F2',
    primaryRoles: ['Data Engineer', 'Solutions Architect / Data Cloud Engineer'],
    roundCount: 5,
    interviewFormat: 'Coding & SQL OA + Architecture + Internals Deep Dive + Hands-on Modeling',
    coreStack: ['Micro-Partitions', 'Snowpipe', 'Streams & Tasks', 'Dynamic Tables', 'Snowpark', 'Cortex AI'],
    emphasis: { sql: 5, pythonDsa: 4, modeling: 5, systemDesign: 4, cloudAi: 4 },
    signatureFocus: 'Micro-partition pruning, clustering key cardinality, zero-copy cloning, and warehouse credit governance.',
    linkedTracks: ['snowflake', 'sql', 'modeling', 'python', 'dataops'],
    matchKeywords: ['snowflake', 'snowpipe', 'snowpark', 'micro-partition', 'cortex', 'dynamic table'],
  },
  {
    id: 'databricks',
    name: 'Databricks',
    shortName: 'Databricks',
    tierLabel: 'Data Platform Leader',
    accentBg: '#FADCD2',
    primaryRoles: ['Data Engineer', 'Specialist Solutions Architect (Lakehouse & AI)'],
    roundCount: 5,
    interviewFormat: 'Coding OA + Spark Internals + Delta Lake Modeling + Lakehouse System Design',
    coreStack: ['Apache Spark', 'Delta Lake', 'Photon', 'Unity Catalog', 'Liquid Clustering', 'DLT'],
    emphasis: { sql: 4, pythonDsa: 5, modeling: 4, systemDesign: 5, cloudAi: 5 },
    signatureFocus: 'Skew salting, AQE, Delta transaction logs, Z-Ordering vs. Liquid Clustering, and Medallion DLT.',
    linkedTracks: ['databricks', 'pyspark', 'python', 'sysdesign', 'genai'],
    matchKeywords: ['databricks', 'delta', 'spark', 'pyspark', 'photon', 'unity catalog', 'liquid clustering'],
  },
  {
    id: 'amazon',
    name: 'Amazon',
    shortName: 'Amazon',
    tierLabel: 'FAANG / Hyperscaler',
    accentBg: '#FBE8C2',
    primaryRoles: ['Data Engineer (L5/L6)', 'Analytics & Big Data Engineer'],
    roundCount: 5,
    interviewFormat: 'SQL + Python Coding + Data Modeling + System Design + Leadership Principles (Bar Raiser)',
    coreStack: ['AWS Glue', 'Redshift', 'EMR / Spark', 'Kinesis', 'S3 / Iceberg', 'Step Functions'],
    emphasis: { sql: 5, pythonDsa: 4, modeling: 5, systemDesign: 4, cloudAi: 3 },
    signatureFocus: 'High-volume Kimball modeling, Redshift distribution/sort keys, operational SLAs, and deep LP behavioral probes.',
    linkedTracks: ['sql', 'modeling', 'python', 'cloud', 'behavioral', 'dataops'],
    matchKeywords: ['amazon', 'aws', 'redshift', 'glue', 'kinesis', 'emr', 's3'],
  },
  {
    id: 'microsoft',
    name: 'Microsoft',
    shortName: 'Microsoft',
    tierLabel: 'FAANG / Hyperscaler',
    accentBg: '#DCE6F2',
    primaryRoles: ['Data Engineer II / Senior', 'Cloud Solution Architect (Data & AI)'],
    roundCount: 4,
    interviewFormat: 'SQL & Python Screening + Azure/Fabric Architecture + Modeling & AI + Hiring Manager',
    coreStack: ['Azure Fabric', 'Synapse', 'ADF', 'Databricks', 'Event Hubs', 'Azure OpenAI'],
    emphasis: { sql: 4, pythonDsa: 4, modeling: 4, systemDesign: 5, cloudAi: 5 },
    signatureFocus: 'OneLake Medallion governance, hybrid cloud ingestion, enterprise RBAC, and GenAI copilot pipelines.',
    linkedTracks: ['cloud', 'sql', 'modeling', 'genai', 'databricks'],
    matchKeywords: ['microsoft', 'azure', 'fabric', 'synapse', 'event hubs'],
  },
  {
    id: 'meta',
    name: 'Meta',
    shortName: 'Meta',
    tierLabel: 'FAANG / Hyperscaler',
    accentBg: '#E3ECE3',
    primaryRoles: ['Data Engineer, Analytics (E4/E5)', 'Product Data Engineer'],
    roundCount: 4,
    interviewFormat: '45m Technical Screen (SQL + Python) + 4 Onsite Loops (Product Sense, Modeling, SQL, Coding)',
    coreStack: ['Presto / Trino', 'Spark', 'Airflow', 'Iceberg', 'Scuba', 'Metric Stores'],
    emphasis: { sql: 5, pythonDsa: 5, modeling: 5, systemDesign: 3, cloudAi: 2 },
    signatureFocus: 'Fast live SQL + Python product-metric problem solving, schema design from scratch, and experimentation data quality.',
    linkedTracks: ['sql', 'python', 'modeling', 'dataops', 'concepts'],
    matchKeywords: ['meta', 'facebook', 'presto', 'trino', 'product', 'session', 'funnel'],
  },
  {
    id: 'uber',
    name: 'Uber',
    shortName: 'Uber',
    tierLabel: 'High-Scale Tech',
    accentBg: '#FBE8C2',
    primaryRoles: ['Senior Data Engineer', 'Real-Time Streaming & Marketplace DE'],
    roundCount: 5,
    interviewFormat: 'DSA Coding + Geospatial/Streaming SQL + Pinot/Flink Architecture + Reliability Deep Dive',
    coreStack: ['Apache Kafka', 'Apache Flink', 'Apache Pinot', 'H3 Spatial Index', 'Hudi / Iceberg', 'Spark'],
    emphasis: { sql: 4, pythonDsa: 5, modeling: 4, systemDesign: 5, cloudAi: 4 },
    signatureFocus: 'Sub-second marketplace telemetry, H3 hexagonal geospatial heatmaps, Kafka replay, and real-time surge pricing pipelines.',
    linkedTracks: ['geospatial', 'pyspark', 'sysdesign', 'dsa', 'sql'],
    matchKeywords: ['uber', 'h3', 'pinot', 'flink', 'kafka', 'surge', 'geospatial', 'heatmap'],
  },
  {
    id: 'atlassian',
    name: 'Atlassian',
    shortName: 'Atlassian',
    tierLabel: 'High-Scale Tech',
    accentBg: '#DCE6F2',
    primaryRoles: ['Senior Data Engineer', 'Analytics Platform Engineer'],
    roundCount: 4,
    interviewFormat: 'Code Design + Data Architecture & Modeling + Values / Craftsmanship Loop',
    coreStack: ['dbt', 'Snowflake / Databricks', 'Airflow', 'Kafka', 'Terraform', 'Data Contracts'],
    emphasis: { sql: 4, pythonDsa: 4, modeling: 5, systemDesign: 4, cloudAi: 3 },
    signatureFocus: 'Clean modular dbt transformations, multi-tenant SaaS event models, CI data contracts, and engineering craftsmanship.',
    linkedTracks: ['dataops', 'modeling', 'sql', 'python', 'behavioral'],
    matchKeywords: ['atlassian', 'dbt', 'airflow', 'tenant', 'contract', 'saas'],
  },
  {
    id: 'adobe',
    name: 'Adobe',
    shortName: 'Adobe',
    tierLabel: 'High-Scale Tech',
    accentBg: '#FADCD2',
    primaryRoles: ['Staff Data Engineer', 'Experience Platform Data Architect'],
    roundCount: 4,
    interviewFormat: 'DSA & Python + Big Data Pipelines + Real-Time CDP Architecture + Behavioral',
    coreStack: ['Spark', 'Kafka', 'Iceberg', 'Delta', 'Kubernetes', 'Vector Embeddings'],
    emphasis: { sql: 4, pythonDsa: 4, modeling: 4, systemDesign: 5, cloudAi: 4 },
    signatureFocus: 'Multi-channel Customer 360 identity stitching, consent-aware governance, and petabyte profile hydration.',
    linkedTracks: ['pyspark', 'sysdesign', 'mlfeatures', 'modeling', 'cloud'],
    matchKeywords: ['adobe', 'identity', 'profile', 'customer 360', 'segmentation', 'kafka'],
  },
  {
    id: 'salesforce',
    name: 'Salesforce',
    shortName: 'Salesforce',
    tierLabel: 'High-Scale Tech',
    accentBg: '#DCE6F2',
    primaryRoles: ['Lead Data Engineer', 'Data Cloud & AI Platform Engineer'],
    roundCount: 4,
    interviewFormat: 'Coding & SQL + Multi-Tenant Lakehouse Design + Trust/Governance + Leadership',
    coreStack: ['Zero-Copy Lakehouse', 'Snowflake / BigQuery', 'Iceberg', 'Spark', 'Metadata Catalogs'],
    emphasis: { sql: 4, pythonDsa: 4, modeling: 5, systemDesign: 5, cloudAi: 4 },
    signatureFocus: 'Strict multi-tenant isolation, zero-copy federation across Snowflake/BigQuery/Databricks, and PII masking.',
    linkedTracks: ['modeling', 'snowflake', 'sysdesign', 'cloud', 'genai'],
    matchKeywords: ['salesforce', 'multi-tenant', 'zero-copy', 'governance', 'masking', 'federation'],
  },
  {
    id: 'walmart',
    name: 'Walmart Global Tech',
    shortName: 'Walmart',
    tierLabel: 'High-Scale Tech',
    accentBg: '#FBE8C2',
    primaryRoles: ['Staff Data Engineer', 'Supply Chain & Retail Data Platform'],
    roundCount: 4,
    interviewFormat: 'DSA + PySpark/SQL Optimization + Batch & Streaming Retail Design + Manager Round',
    coreStack: ['PySpark', 'GCP BigQuery', 'Kafka', 'Airflow', 'Dataproc', 'Inventory SCD2'],
    emphasis: { sql: 5, pythonDsa: 4, modeling: 5, systemDesign: 4, cloudAi: 3 },
    signatureFocus: 'Omnichannel inventory accuracy, hot-SKU skew salting, store-level SCD Type 2, and peak Black Friday/festival traffic.',
    linkedTracks: ['pyspark', 'sql', 'modeling', 'dataops', 'sysdesign'],
    matchKeywords: ['walmart', 'retail', 'inventory', 'sku', 'store', 'skew', 'omnichannel'],
  },
  {
    id: 'flipkart',
    name: 'Flipkart',
    shortName: 'Flipkart',
    tierLabel: 'High-Scale Tech',
    accentBg: '#FADCD2',
    primaryRoles: ['Data Engineer II / III', 'Big Data & Commerce Platform Engineer'],
    roundCount: 4,
    interviewFormat: 'Machine Coding / DSA + Big Data Internals (Spark/Kafka) + Commerce Modeling + HM',
    coreStack: ['Apache Spark', 'Kafka', 'Hudi / Delta', 'ClickHouse / Druid', 'Airflow', 'Python'],
    emphasis: { sql: 4, pythonDsa: 5, modeling: 4, systemDesign: 5, cloudAi: 3 },
    signatureFocus: 'Big Billion Days flash-sale spike absorption, CDC order pipelines, clickstream sessionization, and partition pruning.',
    linkedTracks: ['pyspark', 'dsa', 'sql', 'sysdesign', 'python'],
    matchKeywords: ['flipkart', 'clickstream', 'order', 'session', 'flash', 'kafka', 'spark'],
  },
];

export interface GoogleDeStageSpec {
  stageNumber: number;
  id: string;
  title: string;
  phase: 'Screening' | 'Core Coding & SQL' | 'Distributed & Cloud' | 'Design, AI & Consulting';
  duration: string;
  coreConcepts: string[];
  commonMistakes: string[];
  expectedDepth: string;
  sampleScenarios: string[];
  mappedTracks: TrackId[];
}

export const GOOGLE_DE_16_STAGES: GoogleDeStageSpec[] = [
  {
    stageNumber: 1,
    id: 'gde-stage-01',
    title: 'Recruiter Screen & Role Calibration',
    phase: 'Screening',
    duration: '30 mins',
    coreConcepts: ['L4 vs L5 scope', '10+ TB migration impact metrics', 'Batch & streaming stack alignment', 'Location & consulting fit'],
    commonMistakes: ['Listing tools without latency/cost/volume metrics', 'Confusing BI dashboarding with platform data engineering'],
    expectedDepth: 'Concise 90-second summary quantifying daily TB processed, p99 SLA, and cost reduction.',
    sampleScenarios: ['Pitch your 10+ TB Flume-to-Cloud migration in under 2 minutes with rollback criteria.'],
    mappedTracks: ['behavioral', 'concepts'],
  },
  {
    stageNumber: 2,
    id: 'gde-stage-02',
    title: 'Google Hiring Assessment (GHA) & Workstyle Fit',
    phase: 'Screening',
    duration: '35 mins',
    coreConcepts: ['Ownership under ambiguity', 'Blameless incident culture', 'Data privacy & user trust', 'Cross-functional collaboration'],
    commonMistakes: ['Neutral fence-sitting answers', 'Inconsistent stance across paired behavioral prompts'],
    expectedDepth: 'Consistent bias toward user trust, proactive escalation, and measurable accountability.',
    sampleScenarios: ['Choose response when a teammate ships an untested schema change 2 hours before launch.'],
    mappedTracks: ['behavioral'],
  },
  {
    stageNumber: 3,
    id: 'gde-stage-03',
    title: 'Coding & Data Structures (Python)',
    phase: 'Core Coding & SQL',
    duration: '45 mins (Google Doc)',
    coreConcepts: ['Streaming generators (yield)', 'Sliding Window & Two Pointers', 'Heaps & Top-K', 'DAG Topological Sort', 'O(1) Space / Iterator state'],
    commonMistakes: ['Loading entire files into memory instead of streaming', 'Off-by-one window boundaries in Google Doc without IDE'],
    expectedDepth: 'Clean O(N) or O(N log K) implementation written syntactically clean with explicit edge-case dry run.',
    sampleScenarios: ['Deduplicate bounded out-of-order sensor events using a min-heap / deque in O(W) memory.'],
    mappedTracks: ['python', 'dsa', 'leetneet'],
  },
  {
    stageNumber: 4,
    id: 'gde-stage-04',
    title: 'Analytical SQL & Window Functions',
    phase: 'Core Coding & SQL',
    duration: '45 mins',
    coreConcepts: ['ROW_NUMBER / DENSE_RANK / QUALIFY', 'Gaps & Islands', 'Sessionization', '7-day rolling deduplication', 'NULL-safe anti-joins'],
    commonMistakes: ['Using NOT IN with nullable subqueries', 'Forgetting frame bounds (ROWS vs RANGE) on duplicate timestamps'],
    expectedDepth: 'Production BigQuery-dialect SQL with explicit tie-breakers, CTE readability, and cost awareness.',
    sampleScenarios: ['Find users with >= 3 distinct event types in any rolling 7-day window after retry deduplication.'],
    mappedTracks: ['sql', 'leetcode-sql', 'neetcode-sql'],
  },
  {
    stageNumber: 5,
    id: 'gde-stage-05',
    title: 'Dimensional Data Modeling & Warehousing',
    phase: 'Core Coding & SQL',
    duration: '45 mins',
    coreConcepts: ['Fact grain declaration', 'SCD Type 1 / 2 / 3', 'Conformed dimensions', 'Fact-to-fact fan-out avoidance', 'OBT vs Star Schema'],
    commonMistakes: ['Mixing daily and transaction grains in one fact table', 'Overwriting SCD2 natural keys on late dimensions'],
    expectedDepth: 'End-to-end DDL + grain justification + late-arriving dimension & backfill strategy.',
    sampleScenarios: ['Design a rideshare/retail Star Schema supporting promo attribution and historical merchant tier lookups.'],
    mappedTracks: ['modeling'],
  },
  {
    stageNumber: 6,
    id: 'gde-stage-06',
    title: 'Distributed Compute & PySpark Internals',
    phase: 'Distributed & Cloud',
    duration: '45 mins',
    coreConcepts: ['Skew salting', 'Broadcast Hash vs Sort-Merge Join', 'AQE coalescing', 'Executor OOM & disk spill diagnosis', 'Shuffle partition tuning'],
    commonMistakes: ['Calling collect() on driver', 'Misusing coalesce(1) before wide aggregations'],
    expectedDepth: 'Spark DAG stage analysis explaining shuffle bytes, partition skew mitigation, and memory overhead.',
    sampleScenarios: ['Rescue a nightly 12 TB Spark join where 199 tasks finish in 2 mins and 1 straggler OOMs at 99%.'],
    mappedTracks: ['pyspark', 'databricks'],
  },
  {
    stageNumber: 7,
    id: 'gde-stage-07',
    title: 'Streaming Pipelines, Watermarks & Messaging',
    phase: 'Distributed & Cloud',
    duration: '45 mins',
    coreConcepts: ['Event vs Ingestion vs Processing time', 'Watermarks & Allowed Lateness', 'Side outputs / DLQ', 'Pub/Sub vs Kafka delivery guarantees', 'Idempotent MERGE sinks'],
    commonMistakes: ['Confusing at-least-once delivery with end-to-end exactly-once', 'Dropping late events silently without side output'],
    expectedDepth: 'Clear state-store sizing, watermark lag math, and downstream deduplication keys.',
    sampleScenarios: ['Design a mobile telemetry pipeline handling 6-hour offline buffering with <30s normal p99 latency.'],
    mappedTracks: ['pyspark', 'sysdesign', 'concepts'],
  },
  {
    stageNumber: 8,
    id: 'gde-stage-08',
    title: 'Batch Orchestration, Airflow & dbt',
    phase: 'Distributed & Cloud',
    duration: '45 mins',
    coreConcepts: ['Airflow DAG idempotency & backfill', 'dbt incremental insert_overwrite vs merge', 'Snapshots & schema tests', 'Dynamic Task Mapping', 'SLA miss alerting'],
    commonMistakes: ['Using datetime.now() instead of logical execution_date', 'Running full-refresh on multi-TB tables'],
    expectedDepth: 'Partition-aware incremental SQL, circuit-breaker data quality tests, and deterministic reruns.',
    sampleScenarios: ['Architect a dbt + Airflow gold layer with automated source-to-target reconciliation checks.'],
    mappedTracks: ['dataops'],
  },
  {
    stageNumber: 9,
    id: 'gde-stage-09',
    title: 'Open Lakehouse Formats (Iceberg & Delta)',
    phase: 'Distributed & Cloud',
    duration: '45 mins',
    coreConcepts: ['Snapshot isolation & manifest lists', 'Delete vectors / Merge-on-Read vs Copy-on-Write', 'Compaction & vacuuming', 'Time Travel', 'BigLake Iceberg federation'],
    commonMistakes: ['Letting small streaming files accumulate without compaction', 'Breaking time-travel via premature vacuum'],
    expectedDepth: 'Explain metadata tree traversal, ACID optimistic concurrency, and cross-engine interoperability.',
    sampleScenarios: ['Choose CoW vs MoR for an Iceberg table receiving 50k CDC updates/minute and heavy BI reads.'],
    mappedTracks: ['databricks', 'modeling', 'concepts'],
  },
  {
    stageNumber: 10,
    id: 'gde-stage-10',
    title: 'Cloud Storage, Security & Data Governance',
    phase: 'Distributed & Cloud',
    duration: '45 mins',
    coreConcepts: ['IAM least privilege & VPC-SC', 'CMEK encryption & column-level policy tags', 'GDPR / DPDP right-to-be-forgotten', 'Data lineage & audit logs', 'Terraform IaC'],
    commonMistakes: ['Deleting individual rows in immutable Parquet daily', 'Hardcoding service account keys in pipelines'],
    expectedDepth: 'Cryptographic erasure / tombstone compaction + Dataplex policy tags + Terraform state hygiene.',
    sampleScenarios: ['Implement GDPR deletion across 5 PB of BigQuery & GCS lakehouse archives within 30-day SLA.'],
    mappedTracks: ['cloud', 'dataops'],
  },
  {
    stageNumber: 11,
    id: 'gde-stage-11',
    title: 'BigQuery Architecture & Cost Optimization',
    phase: 'Distributed & Cloud',
    duration: '45 mins',
    coreConcepts: ['Capacitor columnar storage & Dremel tree', 'Time-unit partitioning + 4-column clustering', 'Slot reservations vs On-demand', 'BI Engine & Materialized Views', 'Storage Write API'],
    commonMistakes: ['Partitioning on high-cardinality string columns', 'Wrapping partition columns in functions (DATE(ts) = ...)'],
    expectedDepth: 'Quantify bytes-scanned savings, slot contention avoidance, and streaming buffer cost trade-offs.',
    sampleScenarios: ['Cut a $90k/month BigQuery bill by 65% without breaking executive dashboard freshness.'],
    mappedTracks: ['cloud', 'sql', 'snowflake'],
  },
  {
    stageNumber: 12,
    id: 'gde-stage-12',
    title: 'Data System Design Case Studies (Petabyte Scale)',
    phase: 'Design, AI & Consulting',
    duration: '60 mins',
    coreConcepts: ['Back-of-the-envelope QPS/storage math', 'Parking heatmap / Satellite imagery / Migration', 'Hot-key sharding', 'Backpressure & replayable DLQs', 'Cost-per-TB trade-offs'],
    commonMistakes: ['Jumping straight to tool names before stating SLAs & scale numbers', 'Missing reconciliation & failure recovery paths'],
    expectedDepth: 'Structured 6-step architecture walk-through covering ingestion, storage, compute, serving, observability, and cost.',
    sampleScenarios: ['Design a 5 PB/month overhead satellite imagery ingestion & tile indexing platform on GCP.'],
    mappedTracks: ['sysdesign', 'geospatial', 'cloud'],
  },
  {
    stageNumber: 13,
    id: 'gde-stage-13',
    title: 'AI/ML Feature Pipelines & GenAI/RAG Data Engineering',
    phase: 'Design, AI & Consulting',
    duration: '45 mins',
    coreConcepts: ['Point-in-time feature joins (ASOF)', 'Training/serving skew prevention', 'Chunking & hybrid BM25 + Vector Search', 'RAG grounding & eval pipelines', 'Multimodal Gemini DQ agents'],
    commonMistakes: ['Leaking future labels into training features', 'Indexing stale PII documents in vector stores without ACL filters'],
    expectedDepth: 'Combine Vertex AI Feature Store / BigQuery ML + incremental embedding pipelines with RBAC filtering.',
    sampleScenarios: ['Build an operational RAG pipeline syncing 10M Confluence/incident docs with <5 min ACL propagation.'],
    mappedTracks: ['genai', 'mlfeatures'],
  },
  {
    stageNumber: 14,
    id: 'gde-stage-14',
    title: 'Behavioral, Googleyness & Leadership (CARL)',
    phase: 'Design, AI & Consulting',
    duration: '45 mins',
    coreConcepts: ['CARL framework (Context, Action, Result, Learning)', 'Disagree & commit', 'Pushing back on unscalable requirements', 'Blameless postmortems', 'Mentoring across teams'],
    commonMistakes: ['Using "we" instead of clarifying personal ownership ("I")', 'Skipping the Learning / what you would change section'],
    expectedDepth: '4 crisp, practiced CARL stories covering technical conflict, ambiguity, incident rescue, and scale trade-offs.',
    sampleScenarios: ['Tell me about a time you pushed back on a VP/client request because the architecture would fail at scale.'],
    mappedTracks: ['behavioral'],
  },
  {
    stageNumber: 15,
    id: 'gde-stage-15',
    title: 'Role-Related Knowledge (RRK) Deep Dive & Discovery',
    phase: 'Design, AI & Consulting',
    duration: '45 mins',
    coreConcepts: ['Legacy Hadoop/Flume/Teradata migration playbooks', 'Dual-write shadow parity checks', 'FinOps trade-off framing', 'Executive & engineering stakeholder communication'],
    commonMistakes: ['Recommending big-bang cutovers without dual-run parity', 'Ignoring client team operational maturity'],
    expectedDepth: 'Phased cutover blueprints with automated row/checksum parity gates and clear FinOps ROI.',
    sampleScenarios: ['Design a zero-downtime migration from on-prem Hadoop/Flume to Pub/Sub + Dataflow + BigQuery.'],
    mappedTracks: ['concepts', 'cloud', 'sysdesign'],
  },
  {
    stageNumber: 16,
    id: 'gde-stage-16',
    title: 'Hiring Committee Calibration & Team Match Prep',
    phase: 'Design, AI & Consulting',
    duration: 'Final Review',
    coreConcepts: ['L4 vs L5 Hiring Committee rubric', 'Consistent Strong-Hire signals', 'Team match technical questions', '30-day ramp plan'],
    commonMistakes: ['Under-preparing clarifying questions for team match HMs', 'Leaving unverified blind spots right before onsite'],
    expectedDepth: 'Clear portfolio of solved patterns, mock scores >= 80, and zero unresolved SM-2 blind spots.',
    sampleScenarios: ['Review weak-spot rubric signals across GCA, RRK, Coding, and Googleyness before HM match.'],
    mappedTracks: ['behavioral', 'sysdesign'],
  },
];

export const DEFAULT_CLOUD_ENGINEER_STAGES: CloudStageConfigItem[] = [
  {
    id: 'ce-stage-1',
    title: 'Recruiter Screen & Customer Consulting Alignment',
    pillar: 'Customer Solutioning & Behavioral',
    duration: '30 mins',
    enabled: true,
    focusSummary: 'Scope enterprise data/AI delivery leadership, advisory communication, and GCP domain fit.',
    mappedTrackIds: ['behavioral', 'concepts'],
  },
  {
    id: 'ce-stage-2',
    title: 'Coding, Python ETL & Algorithmic Problem Solving',
    pillar: 'Data Pipelines & Streaming',
    duration: '45 mins',
    enabled: true,
    focusSummary: 'Memory-safe Python parsing, API pagination, resilient retries, and core LeetNeet DSA.',
    mappedTrackIds: ['python', 'dsa', 'leetneet'],
  },
  {
    id: 'ce-stage-3',
    title: 'RRK: Data Pipelines, Pub/Sub & Dataflow Streaming',
    pillar: 'Data Pipelines & Streaming',
    duration: '45 mins',
    enabled: true,
    focusSummary: 'Event-time watermarks, late arrivals, DLQs, Spark/Dataproc migration, and Cloud Composer/Airflow.',
    mappedTrackIds: ['pyspark', 'dataops', 'concepts'],
  },
  {
    id: 'ce-stage-4',
    title: 'RRK: BigQuery Warehousing, Modeling & Cost Governance',
    pillar: 'Warehousing & Analytics',
    duration: '45 mins',
    enabled: true,
    focusSummary: 'Partitioning/clustering, slot reservations, Kimball/SCD2 design, dbt, and FinOps guardrails.',
    mappedTrackIds: ['sql', 'modeling', 'cloud'],
  },
  {
    id: 'ce-stage-5',
    title: 'RRK: Vertex AI, RAG Vector Search & ML Data Pipelines',
    pillar: 'AI/ML & Vertex AI',
    duration: '45 mins',
    enabled: true,
    focusSummary: 'Vertex AI Vector Search, Feature Store point-in-time joins, Gemini multimodal evals, and grounding.',
    mappedTrackIds: ['genai', 'mlfeatures'],
  },
  {
    id: 'ce-stage-6',
    title: 'Cloud & ML System Design / Customer Solutioning',
    pillar: 'Cloud Architecture & Governance',
    duration: '60 mins',
    enabled: true,
    focusSummary: 'Interactive whiteboarding for enterprise lakehouses, petabyte migrations, and VPC-SC security.',
    mappedTrackIds: ['sysdesign', 'geospatial', 'cloud'],
  },
  {
    id: 'ce-stage-7',
    title: 'Googleyness & Customer Consulting Discovery',
    pillar: 'Customer Solutioning & Behavioral',
    duration: '45 mins',
    enabled: true,
    focusSummary: 'Navigating resistant stakeholders, scoping PoCs, handling scope creep, and blameless postmortems.',
    mappedTrackIds: ['behavioral'],
  },
];

export interface SystemDesignModuleSpec {
  id: string;
  number: number;
  title: string;
  scaleTag: string;
  coreStack: string[];
  summary: string;
  keyTradeOff: string;
  questionIdHint: string;
}

export const EIGHT_SYSTEM_DESIGN_MODULES: SystemDesignModuleSpec[] = [
  {
    id: 'sd-mod-1',
    number: 1,
    title: 'Real-Time Parking Lot Occupancy & Spatial Heatmap',
    scaleTag: '500K sensors · <2s freshness',
    coreStack: ['Pub/Sub', 'Dataflow', 'Bigtable / Redis', 'H3 Spatial Index', 'BigQuery'],
    summary: 'Ingest sparse IoT bay state changes, maintain real-time cell occupancy aggregates, and serve geo-heatmaps.',
    keyTradeOff: 'Fixed-window Redis counters vs stateful Beam sliding windows with late-heartbeat expiration.',
    questionIdHint: 'sys-001',
  },
  {
    id: 'sd-mod-2',
    number: 2,
    title: '5 PB/Month Overhead Satellite Imagery Pipeline',
    scaleTag: '5 PB/month · GeoTIFF / COG',
    coreStack: ['GCS', 'Eventarc', 'Dataflow', 'S2 / H3 Tiling', 'BigLake Iceberg', 'Vertex AI'],
    summary: 'Trigger Cloud-Optimized GeoTIFF validation, pyramid tiling, metadata cataloging, and ML chip extraction.',
    keyTradeOff: 'Store raw pixels in GCS with partitioned Iceberg spatial bounding boxes in BigQuery GIS instead of DB BLOBs.',
    questionIdHint: 'geo-001',
  },
  {
    id: 'sd-mod-3',
    number: 3,
    title: 'Batch-to-Streaming Legacy Flume / Hadoop Migration',
    scaleTag: '10+ TB/day · Zero-Loss Cutover',
    coreStack: ['Pub/Sub', 'Dataflow', 'Storage Write API', 'Shadow Parity Audits', 'BigQuery'],
    summary: 'Migrate brittle nightly Flume ingestion into continuous streaming with dual-write parity gates.',
    keyTradeOff: 'Parallel shadow validation + automated checksum diffing before flipping downstream BI read pointers.',
    questionIdHint: 'cw-de-sd-001',
  },
  {
    id: 'sd-mod-4',
    number: 4,
    title: 'Multi-Tenant Customer 360 Medallion Lakehouse',
    scaleTag: '10,000+ tenants · Iceberg / Delta',
    coreStack: ['Kafka', 'Spark / DLT', 'Iceberg / Delta', 'dbt', 'Policy Tags'],
    summary: 'Isolate noisy tenants, stitch identity graphs, enforce data contracts, and automate GDPR crypto-erasure.',
    keyTradeOff: 'Tenant-prefixed clustering & partition isolation vs separate per-tenant physical tables.',
    questionIdHint: 'cw-ce-sd-002',
  },
  {
    id: 'sd-mod-5',
    number: 5,
    title: 'Real-Time Fraud Scoring & Point-in-Time Feature Store',
    scaleTag: '150K TPS · <35ms p99 lookup',
    coreStack: ['Kafka / PubSub', 'Flink / Dataflow', 'Bigtable Online Store', 'BigQuery Offline', 'ASOF Joins'],
    summary: 'Dual-sink streaming velocity features to online Bigtable and offline BigQuery with zero training/serving skew.',
    keyTradeOff: 'Single unified transformation definition feeding both online key-value serving and ASOF training snapshots.',
    questionIdHint: 'mlf-001',
  },
  {
    id: 'sd-mod-6',
    number: 6,
    title: 'Hybrid Enterprise RAG & Vector Search Platform',
    scaleTag: '50M chunks · RBAC-aware ACLs',
    coreStack: ['GCS', 'Document AI', 'Vertex AI Embeddings', 'Vector Search + BM25', 'Gemini Eval'],
    summary: 'Incremental CDC chunking, semantic + lexical hybrid retrieval, strict document ACL pre-filtering, and citation evals.',
    keyTradeOff: 'Pre-filter ACL metadata inside the vector index query rather than unsafe post-retrieval filtering.',
    questionIdHint: 'cw-ce-sd-001',
  },
  {
    id: 'sd-mod-7',
    number: 7,
    title: 'Cross-Region Multi-Cloud Data Warehouse Disaster Recovery',
    scaleTag: 'RPO < 5m · RTO < 15m',
    coreStack: ['BigQuery Cross-Region Replication', 'GCS Dual-Region', 'Cloud Composer', 'Terraform'],
    summary: 'Ensure active-passive failover across regions and federated read continuity during regional outages.',
    keyTradeOff: 'Asynchronous cross-region dataset replication vs dual-region active ingestion cost.',
    questionIdHint: 'cloud-001',
  },
  {
    id: 'sd-mod-8',
    number: 8,
    title: 'Multi-Region Idempotent Event Deduplication & Replay Bus',
    scaleTag: '2M–10M events/day · Replayable DLQ',
    coreStack: ['Pub/Sub', 'Dataflow', 'BigQuery MERGE', 'Dead-Letter Bucket', 'OpenTelemetry'],
    summary: 'Guarantee idempotent state despite SDK retries, regional failover duplicates, and schema drift.',
    keyTradeOff: 'Deterministic event_id Bloom/KV windowing combined with partition-scoped BigQuery MERGE.',
    questionIdHint: 'cw-de-sd-002',
  },
];

export interface ExplicitModuleFilterSpec {
  id: string;
  label: string;
  shortLabel: string;
  trackId: TrackId;
  searchHint?: string;
  badgeText: string;
  description: string;
}

export const EXPLICIT_TECH_MODULE_SHORTCUTS: ExplicitModuleFilterSpec[] = [
  {
    id: 'mod-dbt',
    label: 'dbt (Data Build Tool)',
    shortLabel: 'dbt',
    trackId: 'dataops',
    searchHint: 'dbt',
    badgeText: 'dbt Core & Cloud',
    description: 'Incremental insert_overwrite, snapshots, schema contracts, generic tests & macros.',
  },
  {
    id: 'mod-airflow',
    label: 'Apache Airflow / Composer',
    shortLabel: 'Apache Airflow',
    trackId: 'dataops',
    searchHint: 'airflow',
    badgeText: 'Orchestration DAGs',
    description: 'Idempotent backfills, sensors vs deferrable operators, XCom hygiene & dynamic tasks.',
  },
  {
    id: 'mod-spark',
    label: 'Apache Spark & PySpark',
    shortLabel: 'Apache Spark',
    trackId: 'pyspark',
    searchHint: '',
    badgeText: 'Distributed Compute',
    description: 'Skew salting, AQE, broadcast joins, catalyst optimizer, OOM tuning & streaming watermarks.',
  },
];

export function getQuestionProvenance(q: Question): {
  tag: ProvenanceTag;
  label: string;
  tooltip: string;
} {
  if (q.sourceType === 'candidate_reported' || q.id.startsWith('cw-')) {
    return {
      tag: 'candidate_reported',
      label: 'Candidate-Reported',
      tooltip: 'Based on publicly shared candidate interview experiences and technical patterns.',
    };
  }
  if (
    q.sourceType === 'architecture_exercise' ||
    q.workspaceType === 'architecture' ||
    q.workspaceType === 'modeling'
  ) {
    return {
      tag: 'architecture_exercise',
      label: 'Architecture Exercise',
      tooltip: 'Interactive system design or schema modeling simulation calibrated for Tier-1 interviews.',
    };
  }
  return {
    tag: 'original_practice',
    label: 'Original Practice',
    tooltip: 'Curated original DataForge DE practice scenario with runnable test cases.',
  };
}

export interface JdSkillCluster {
  id: string;
  name: string;
  targetTrackId: TrackId;
  searchQuery?: string;
  keywords: string[];
}

export const JD_SKILL_CLUSTERS: JdSkillCluster[] = [
  {
    id: 'sql-analytics',
    name: 'Analytical SQL & Window Tuning',
    targetTrackId: 'sql',
    keywords: ['sql', 'window function', 'cte', 'query optimization', 'bigquery sql', 'postgresql', 'presto', 'trino'],
  },
  {
    id: 'python-etl',
    name: 'Python ETL & Streaming Parsers',
    targetTrackId: 'python',
    keywords: ['python', 'etl', 'json', 'parquet', 'api', 'pandas', 'polars', 'pagination', 'generator'],
  },
  {
    id: 'dsa-algo',
    name: 'DSA & Algorithmic Coding',
    targetTrackId: 'leetneet',
    keywords: ['data structures', 'algorithms', 'dsa', 'leetcode', 'complexity', 'graph', 'heap', 'sliding window'],
  },
  {
    id: 'spark-pyspark',
    name: 'Apache Spark & PySpark',
    targetTrackId: 'pyspark',
    keywords: ['spark', 'pyspark', 'dataproc', 'emr', 'distributed compute', 'skew', 'shuffle'],
  },
  {
    id: 'streaming-pubsub',
    name: 'Streaming, Kafka, Pub/Sub & Dataflow',
    targetTrackId: 'sysdesign',
    keywords: ['streaming', 'kafka', 'pub/sub', 'pubsub', 'dataflow', 'beam', 'flink', 'kinesis', 'watermark', 'real-time'],
  },
  {
    id: 'dbt-airflow',
    name: 'dbt & Apache Airflow (DataOps)',
    targetTrackId: 'dataops',
    keywords: ['dbt', 'airflow', 'composer', 'orchestration', 'ci/cd', 'terraform', 'iac', 'dataops', 'reconciliation'],
  },
  {
    id: 'data-modeling',
    name: 'Dimensional Modeling & SCD Type 2',
    targetTrackId: 'modeling',
    keywords: ['data model', 'data modeling', 'kimball', 'star schema', 'scd', 'warehouse', 'dimensional'],
  },
  {
    id: 'lakehouse-delta-iceberg',
    name: 'Databricks, Delta Lake & Iceberg',
    targetTrackId: 'databricks',
    keywords: ['databricks', 'delta lake', 'iceberg', 'hudi', 'lakehouse', 'medallion', 'unity catalog'],
  },
  {
    id: 'snowflake-cloud',
    name: 'Snowflake & Cloud Warehouses',
    targetTrackId: 'snowflake',
    keywords: ['snowflake', 'snowpipe', 'snowpark', 'micro-partition', 'redshift', 'synapse', 'fabric'],
  },
  {
    id: 'gcp-bigquery-cloud',
    name: 'GCP BigQuery, AWS & Multi-Cloud',
    targetTrackId: 'cloud',
    keywords: ['bigquery', 'gcp', 'google cloud', 'aws', 'azure', 'gcs', 's3', 'vpc', 'iam', 'governance'],
  },
  {
    id: 'genai-rag-vertex',
    name: 'Vertex AI, GenAI & RAG Pipelines',
    targetTrackId: 'genai',
    keywords: ['vertex ai', 'genai', 'llm', 'rag', 'vector search', 'embeddings', 'gemini', 'ai/ml', 'mlops'],
  },
  {
    id: 'geospatial-scale',
    name: 'Geospatial & Petabyte Architecture',
    targetTrackId: 'geospatial',
    keywords: ['geospatial', 'gis', 'h3', 's2', 'imagery', 'petabyte', 'system design', 'architecture'],
  },
];

export interface JdAnalysisResult {
  matchedSkills: Array<{
    cluster: JdSkillCluster;
    matchedKeywords: string[];
    solvedCount: number;
    totalCount: number;
    readinessPct: number;
  }>;
  gapSkills: Array<{
    cluster: JdSkillCluster;
    matchedKeywords: string[];
    solvedCount: number;
    totalCount: number;
    readinessPct: number;
    recommendedQuestion?: Question;
  }>;
  overallMatchScore: number;
  detectedKeywordsCount: number;
}

export function analyzeJobDescription(
  jdText: string,
  progress: UserProgressState,
  allQuestions: Question[]
): JdAnalysisResult {
  const lower = jdText.toLowerCase();
  const solvedSet = new Set(progress.solvedQuestionIds);
  const matchedSkills: JdAnalysisResult['matchedSkills'] = [];
  const gapSkills: JdAnalysisResult['gapSkills'] = [];
  let detectedKeywordsCount = 0;

  for (const cluster of JD_SKILL_CLUSTERS) {
    const hits = cluster.keywords.filter((kw) => lower.includes(kw));
    if (hits.length === 0) continue;
    detectedKeywordsCount += hits.length;

    const pool = allQuestions.filter((q) => q.trackId === cluster.targetTrackId);
    const solvedCount = pool.filter((q) => solvedSet.has(q.id)).length;
    const totalCount = pool.length;
    const readinessPct = totalCount > 0 ? Math.round((solvedCount / totalCount) * 100) : 0;

    if (readinessPct >= 20 || solvedCount >= 3) {
      matchedSkills.push({
        cluster,
        matchedKeywords: hits,
        solvedCount,
        totalCount,
        readinessPct,
      });
    } else {
      const recommendedQuestion = pool.find((q) => !solvedSet.has(q.id)) || pool[0];
      gapSkills.push({
        cluster,
        matchedKeywords: hits,
        solvedCount,
        totalCount,
        readinessPct,
        recommendedQuestion,
      });
    }
  }

  const totalMentioned = matchedSkills.length + gapSkills.length;
  const overallMatchScore =
    totalMentioned === 0
      ? 0
      : Math.round(
          ([...matchedSkills, ...gapSkills].reduce(
            (sum, item) => sum + Math.min(100, Math.max(15, item.readinessPct * 3 + 25)),
            0
          ) /
            totalMentioned) *
            (matchedSkills.length / Math.max(1, totalMentioned) * 0.45 + 0.55)
        );

  return {
    matchedSkills,
    gapSkills,
    overallMatchScore: Math.min(100, overallMatchScore),
    detectedKeywordsCount,
  };
}
