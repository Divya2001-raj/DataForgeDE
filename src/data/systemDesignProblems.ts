import { Difficulty, Problem, SourceTag } from './types';

export const SYSTEM_DESIGN_CHECKLIST_13 = [
  '1. Clarified functional requirements & target SLA/SLO (freshness, latency, RPO/RTO)',
  '2. Back-of-the-envelope capacity sizing (events/sec, TB/day, storage growth, peak multiplier)',
  '3. Source ingestion strategy (CDC/Debezium, API polling, Kafka/PubSub, batch drop)',
  '4. Schema contract & evolution strategy (Avro/Protobuf, Schema Registry, compatibility)',
  '5. Storage layer & open table format (Iceberg / Delta Lake / BigQuery / Snowflake partitioning)',
  '6. Compute engine selection (Spark / Flink / Dataflow / dbt) with justification',
  '7. Late-arriving data, out-of-order events & watermarking strategy',
  '8. Idempotency, deduplication & exactly-once / at-least-once semantics',
  '9. Data skew, hot keys, partitioning & small-file compaction plan',
  '10. Dead-letter queue (DLQ), retry/backoff & backfill replay mechanism',
  '11. Data quality gates, freshness monitors & observability alerting',
  '12. Security, PII masking, RBAC/row-level policies & compliance (GDPR/SOC2)',
  '13. Cost optimization (FinOps: tiering, auto-scaling, clustering, slot reservations)',
];

interface DesignSeed {
  num: number;
  title: string;
  difficulty: Difficulty;
  topic: string;
  companies: string[];
  sourceTag: SourceTag;
  prompt: string;
  editorial: string;
}

const DESIGN_SEEDS: DesignSeed[] = [
  { num: 1, title: 'Real-Time Retail Clickstream & Personalization Pipeline', difficulty: 'Medium', topic: 'Streaming Lakehouse', companies: ['Amazon', 'Walmart', 'Google'], sourceTag: 'Candidate-Reported', prompt: 'Design a pipeline ingesting 2M–10M daily retail click events with < 5-second alerting latency and nightly lakehouse analytics.', editorial: 'Split hot path (Kafka -> Flink/Dataflow -> Redis/Bigtable) from cold analytical path (Iceberg/Delta bronze-silver-gold with daily compaction).' },
  { num: 2, title: 'Banking CDC Migration From Legacy Flume/Hadoop to Cloud', difficulty: 'Hard', topic: 'Cloud Migration', companies: ['JPMorgan', 'Goldman Sachs', 'Google'], sourceTag: 'Candidate-Reported', prompt: 'Migrate 10+ TB of daily banking transactions from legacy on-prem Flume/HDFS to a cloud Lakehouse with zero data loss and dual-run parity.', editorial: 'Use Debezium CDC + parallel shadow writes + automated row-count/checksum reconciliation before cutover.' },
  { num: 3, title: 'Multi-Region Ride-Share Surge & Geospatial Analytics', difficulty: 'Hard', topic: 'Geospatial Streaming', companies: ['Google', 'Amazon'], sourceTag: 'Candidate-Reported', prompt: 'Compute real-time supply-demand ratios per city hex cell (H3/S2) with < 10s staleness across 50K concurrent drivers.', editorial: 'Index lat/lon into H3/S2 cell IDs at ingestion so aggregations partition evenly by cell instead of expensive spatial joins.' },
  { num: 4, title: 'Fraud Detection Feature Pipeline (Low-Latency + Offline)', difficulty: 'Hard', topic: 'Feature Engineering', companies: ['Goldman Sachs', 'JPMorgan', 'Amazon'], sourceTag: 'Candidate-Reported', prompt: 'Serve rolling 5-min, 1-hr, and 30-day card velocity features online in < 20ms while keeping offline ML training leak-free.', editorial: 'Single streaming logic feeding both online KV store (Redis/Bigtable) and offline Iceberg/Delta feature log avoids training-serving skew.' },
  { num: 5, title: 'Global Enterprise Data Mesh & Self-Serve Lakehouse', difficulty: 'Hard', topic: 'Platform Architecture', companies: ['Microsoft', 'Deloitte', 'EY'], sourceTag: 'Candidate-Reported', prompt: 'Enable 25 domain teams to publish governed data products with shared CI/CD, lineage, and FinOps cost chargebacks.', editorial: 'Centralize platform guardrails (Iceberg catalog, IAM, lineage, DQ templates) while decentralizing domain transformation ownership.' },
  { num: 6, title: 'E-Commerce Order Reconciliation & Settlement Platform', difficulty: 'Medium', topic: 'Financial Accuracy', companies: ['Amazon', 'Walmart', 'JPMorgan'], sourceTag: 'Candidate-Reported', prompt: 'Reconcile orders, payment gateway callbacks, refunds, and carrier payouts daily with zero penny drift and automated exception triage.', editorial: 'Model immutable ledger events with idempotency keys and emit mismatch exceptions directly to an ops review queue.' },
  { num: 7, title: 'Multi-Tenant SaaS Customer Analytics Platform', difficulty: 'Medium', topic: 'Multi-Tenancy', companies: ['Microsoft', 'EPAM'], sourceTag: 'Common Pattern', prompt: 'Power embedded analytics dashboards for 5,000 B2B tenants with strict isolation, sub-second queries, and per-tenant GDPR delete.', editorial: 'Cluster by (tenant_id, event_date), enforce row-level security, and maintain small-tenant vs whale-tenant isolation tiers.' },
  { num: 8, title: 'Petabyte Log Observability & Alerting Architecture', difficulty: 'Hard', topic: 'Log Analytics', companies: ['Google', 'Amazon'], sourceTag: 'Common Pattern', prompt: 'Ingest 50 TB/day of application logs, detect error spikes in 30 seconds, and keep 365-day searchable compliance retention.', editorial: 'Route real-time error alerts in streaming, store hot 14d in columnar search, and tier cold 351d to compressed Parquet on object storage.' },
  { num: 9, title: 'Batch + Streaming Lambda vs Kappa Architecture Trade-Offs', difficulty: 'Easy', topic: 'Architecture Patterns', companies: ['Deloitte', 'EY', 'Accenture'], sourceTag: 'Common Pattern', prompt: 'Design a unified reporting pipeline for product telemetry comparing Lambda dual-codebase maintenance vs Kappa replayable Kafka logs.', editorial: 'Prefer Kappa when replay retention and schema evolution are solid; retain batch corrections when late financial adjustments exceed retention.' },
  { num: 10, title: 'GDPR Right-to-be-Forgotten Lakehouse Pipeline', difficulty: 'Medium', topic: 'Governance & Privacy', companies: ['EY', 'Deloitte', 'Goldman Sachs'], sourceTag: 'Candidate-Reported', prompt: 'Execute verifiable user deletion requests across petabytes of immutable Parquet/Iceberg/Delta files within 30 days SLA.', editorial: 'Separate PII into a tokenized vault table (crypto-shredding) and run scheduled Iceberg/Delta DELETE + VACUUM compaction.' },
  { num: 11, title: 'Real-Time Supply Chain & Inventory Replenishment', difficulty: 'Medium', topic: 'Retail Operations', companies: ['Walmart', 'Amazon', 'NielsenIQ'], sourceTag: 'Candidate-Reported', prompt: 'Trigger automated store PO replenishment whenever POS sales drop SKU inventory below safety stock across 4,000 stores.', editorial: 'Stream POS deltas into stateful inventory counters and reconcile nightly against physical warehouse ERP snapshots.' },
  { num: 12, title: 'Enterprise RAG Document Ingestion & Vector Pipeline', difficulty: 'Medium', topic: 'AI Data Infrastructure', companies: ['Google', 'Microsoft', 'EPAM'], sourceTag: 'Candidate-Reported', prompt: 'Continuously index PDFs, Wikis, and SQL schemas into chunked embeddings with ACL filtering and stale-chunk soft deletes.', editorial: 'Track document content hashes to skip unchanged chunks, propagate source ACL tags into vector metadata, and version chunks atomically.' },
  { num: 13, title: 'AdTech Event Deduplication & Billing Pipeline', difficulty: 'Hard', topic: 'High-Throughput', companies: ['Google', 'NielsenIQ'], sourceTag: 'Common Pattern', prompt: 'Deduplicate 500K ad clicks/sec across a 15-minute replay window before generating customer invoices.', editorial: 'Use keyed stream state with TTL or RocksDB state backend in Flink, backed by hourly immutable billing reconciliation.' },
  { num: 14, title: 'Change Data Capture (CDC) With Schema Registry', difficulty: 'Medium', topic: 'CDC Architecture', companies: ['Amazon', 'JPMorgan', 'EPAM'], sourceTag: 'Candidate-Reported', prompt: 'Capture Postgres/MySQL OLTP inserts, updates, and deletes into a cloud warehouse without stressing production read replicas.', editorial: 'Stream WAL via Debezium in Avro format validated by Schema Registry, enforcing BACKWARD compatibility on every PR.' },
  { num: 15, title: 'Healthcare HIPAA-Compliant Clinical Data Lake', difficulty: 'Hard', topic: 'Compliance & Security', companies: ['Deloitte', 'Accenture', 'EY'], sourceTag: 'Common Pattern', prompt: 'Ingest HL7/FHIR hospital feeds with field-level encryption, audit logs, and de-identified research sandboxes.', editorial: 'Use KMS envelope encryption, strict VPC peering, immutable access audit logs, and automated PHI tokenization before gold layer.' },
  { num: 16, title: 'Warehouse Cost Optimization (FinOps) Redesign', difficulty: 'Medium', topic: 'FinOps', companies: ['Walmart', 'NielsenIQ', 'Microsoft'], sourceTag: 'Candidate-Reported', prompt: 'Cut monthly BigQuery/Snowflake compute spend by 45% without degrading executive dashboard SLAs.', editorial: 'Eliminate SELECT *, enforce partition filters, convert full refreshes to incremental merges, right-size virtual warehouses, and cluster top join keys.' },
  { num: 17, title: 'Cross-Cloud Disaster Recovery & Active-Passive Lakehouse', difficulty: 'Hard', topic: 'Resilience', companies: ['Goldman Sachs', 'JPMorgan'], sourceTag: 'Common Pattern', prompt: 'Achieve RPO < 15 minutes and RTO < 1 hour across primary cloud region failure for mission-critical risk datasets.', editorial: 'Replicate object storage asynchronously, snapshot catalog metadata, maintain IaC standby compute, and test quarterly game-day failovers.' },
  { num: 18, title: 'Event-Driven Orchestration With Backfills & SLAs', difficulty: 'Medium', topic: 'Orchestration', companies: ['Amazon', 'Microsoft', 'EPAM'], sourceTag: 'Common Pattern', prompt: 'Replace brittle cron scripts with idempotent DAGs supporting sensor triggers, safe retries, backfills, and PagerDuty SLA alerts.', editorial: 'Parameterize runs by logical execution_date, enforce atomic partition overwrites, and separate extract/load/transform failure domains.' },
  { num: 19, title: 'Unified Metrics Layer (Semantic Layer) Architecture', difficulty: 'Easy', topic: 'BI & Governance', companies: ['NielsenIQ', 'Deloitte', 'Accenture'], sourceTag: 'Common Pattern', prompt: 'Eliminate conflicting Revenue and Churn definitions across Looker, Power BI, and ad-hoc notebooks.', editorial: 'Centralize canonical metric formulas in version-controlled semantic models backed by tested dbt gold marts.' },
  { num: 20, title: 'Real-Time IoT Predictive Maintenance Pipeline', difficulty: 'Medium', topic: 'IoT Streaming', companies: ['Amazon', 'Microsoft', 'EPAM'], sourceTag: 'Common Pattern', prompt: 'Monitor 100K factory sensors emitting 1 msg/sec, detect temperature anomalies, and archive raw telemetry cost-effectively.', editorial: 'Filter normal readings in edge/stream windows, emit anomaly events instantly, and batch-compact Parquet files hourly.' },
];

export const SYSTEM_DESIGN_PROBLEMS: Problem[] = DESIGN_SEEDS.map((s) => ({
  id: `DESIGN-${String(s.num).padStart(3, '0')}`,
  track: 'System Design',
  title: s.title,
  difficulty: s.difficulty,
  topic: s.topic,
  companies: s.companies,
  sourceTag: s.sourceTag,
  prompt: s.prompt,
  constraints: [
    'Work through the 13-point Data System Design checklist systematically.',
    'Document explicit trade-offs (chosen option vs rejected alternative at scale).',
  ],
  examples: [{ input: s.topic, output: 'End-to-end architecture notes + 13-point checklist + capacity & failure-mode analysis.' }],
  hints: [
    'Start with scale numbers (QPS, TB/day, SLA freshness) before naming tools.',
    'Design the failure path (DLQ, idempotency, backfill) explicitly.',
    'Close with observability, security, and FinOps cost levers.',
  ],
  editorial: s.editorial,
  starterCode: `# Architecture Design: ${s.title}\n\n## 1. Requirements & Scale Math\n- Volume:\n- Freshness SLA:\n\n## 2. Ingestion -> Processing -> Storage -> Serving\n-\n\n## 3. Failure Modes, Skew & Backfill\n-\n\n## 4. Security & Cost (FinOps)\n-\n`,
  solutionCode: `# Reference Notes: ${s.title}\n\n${s.editorial}\n\nKey checkpoints:\n- Declare idempotency key & deduplication window\n- Enforce explicit schema registry contracts\n- Separate hot serving path from cold analytical lakehouse\n- Partition by event_date and cluster on dominant filter/join keys\n`,
  checklist13: SYSTEM_DESIGN_CHECKLIST_13,
  diagramNodes: [
    { id: 'src', label: 'Sources / OLTP', sublabel: 'CDC / APIs', kind: 'source', x: 30, y: 105 },
    { id: 'ing', label: 'Kafka / PubSub', sublabel: 'Schema Reg', kind: 'ingest', x: 185, y: 105 },
    { id: 'proc', label: 'Spark / Flink', sublabel: 'Watermark + DQ', kind: 'process', x: 345, y: 50 },
    { id: 'dlq', label: 'DLQ + Audit', sublabel: 'Replay Queue', kind: 'quality', x: 345, y: 165 },
    { id: 'stor', label: 'Iceberg / Delta', sublabel: 'Bronze/Silver/Gold', kind: 'storage', x: 505, y: 105 },
    { id: 'srv', label: 'BI / Online KV', sublabel: 'SLA Serving', kind: 'serve', x: 660, y: 105 },
  ],
  diagramEdges: [
    { from: 'src', to: 'ing', label: 'Avro' },
    { from: 'ing', to: 'proc', label: 'stream' },
    { from: 'proc', to: 'dlq', label: 'bad rows' },
    { from: 'proc', to: 'stor', label: 'upsert' },
    { from: 'stor', to: 'srv', label: 'prune' },
  ],
}));
