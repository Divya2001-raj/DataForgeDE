import { ArchEdge, ArchNode, ArchTradeOffRow, SchemaRelation, SchemaTable } from '../types/platform';

export type SixPillarName =
  | 'Grain'
  | 'Keys & Joins'
  | 'SCD Type 2 / Late Data'
  | 'Partitioning & Skew'
  | 'Idempotency & Retries'
  | 'DLQ & Failure Handling';

export interface SixPillarEvaluationItem {
  pillar: SixPillarName;
  covered: boolean;
  evidence: string;
  missingHint: string;
}

export interface SixPillarRubricSummary {
  coveredCount: number;
  totalCount: 6;
  items: SixPillarEvaluationItem[];
}

export function evaluateModelingSixPillars(params: {
  tables: SchemaTable[];
  relations: SchemaRelation[];
  ddl: string;
}): SixPillarRubricSummary {
  const { tables, relations, ddl } = params;
  const allColNames = tables.flatMap((t) => t.columns.map((c) => c.name.toLowerCase()));
  const allKeyTypes = tables.flatMap((t) => t.columns.map((c) => c.keyType || ''));
  const combinedCorpus = `${ddl}\n${tables.map((t) => `${t.name} ${t.tableType} ${t.grain || ''}`).join(' ')}`.toLowerCase();

  const hasFact = tables.some((t) => t.tableType === 'FACT');
  const hasGrainText = tables.some((t) => Boolean(t.grain && t.grain.trim().length > 5));
  const grainCovered = hasFact && (hasGrainText || allColNames.some((c) => c.includes('event_id') || c.includes('order_id') || c.includes('trip_id') || c.includes('_sk')));

  const hasPkOrSk = allKeyTypes.some((k) => k === 'PK' || k === 'SK');
  const hasFk = allKeyTypes.some((k) => k === 'FK') || relations.length > 0;
  const keysCovered = hasPkOrSk && hasFk;

  const scdCovered =
    allColNames.some((c) =>
      /effective_from|effective_to|valid_from|valid_to|is_current|start_ts|end_ts|watermark|late|event_ts|updated_at/.test(c)
    ) || /scd|bitemporal|effective_|valid_|watermark/.test(combinedCorpus);

  const partitionCovered =
    allColNames.some((c) =>
      /partition|event_dt|order_date|trip_date|shard|salt|bucket|cluster|region|tenant_id|date_key/.test(c)
    ) || /partition|cluster|salt|skew/.test(combinedCorpus);

  const idempotencyCovered =
    allColNames.some((c) =>
      /idempotency|request_id|event_id|batch_id|dedup|merge_key|version|seq|nk|checksum|hash/.test(c)
    ) || allKeyTypes.includes('NK');

  const dlqCovered =
    tables.some((t) => /dlq|quarantine|error|audit|dead_letter|reject/i.test(t.name)) ||
    allColNames.some((c) => /dlq|error_code|error_reason|quarantine|retry_count|is_valid|dq_status/.test(c));

  const items: SixPillarEvaluationItem[] = [
    {
      pillar: 'Grain',
      covered: grainCovered,
      evidence: grainCovered
        ? 'FACT table and row-level grain definition declared'
        : 'Missing explicit FACT grain',
      missingHint: 'Add a FACT table with an explicit one-row-per-event grain and atomic ID',
    },
    {
      pillar: 'Keys & Joins',
      covered: keysCovered,
      evidence: keysCovered
        ? `Defined ${relations.length} relationship(s) with PK/SK/FK keys`
        : 'Missing PK/SK/FK or table join edges',
      missingHint: 'Mark PK/SK & FK columns and link FACT to DIM tables via Relationships',
    },
    {
      pillar: 'SCD Type 2 / Late Data',
      covered: scdCovered,
      evidence: scdCovered
        ? 'Includes validity/watermark columns (effective_from/to, is_current, or event_ts)'
        : 'No SCD2 validity window or late-arriving watermark field',
      missingHint: 'Add effective_from, effective_to, is_current, or event_ts columns to preserve history',
    },
    {
      pillar: 'Partitioning & Skew',
      covered: partitionCovered,
      evidence: partitionCovered
        ? 'Partition/cluster or tenant/date pruning columns present'
        : 'No explicit date partition or skew-mitigation key',
      missingHint: 'Add event_dt / partition_date, cluster key, or salted shard key column',
    },
    {
      pillar: 'Idempotency & Retries',
      covered: idempotencyCovered,
      evidence: idempotencyCovered
        ? 'Natural/dedup/batch key present to prevent duplicate MERGE writes'
        : 'Missing deterministic dedup / NK / idempotency key',
      missingHint: 'Include an NK, event_id, batch_id, or idempotency_key for safe replayable MERGE',
    },
    {
      pillar: 'DLQ & Failure Handling',
      covered: dlqCovered,
      evidence: dlqCovered
        ? 'Includes quarantine/DLQ audit table or error_reason/dq_status tracking'
        : 'No quarantine/DLQ table or schema validation failure column',
      missingHint: 'Add a quarantine/dlq table or dq_status / error_reason / retry_count column',
    },
  ];

  return {
    coveredCount: items.filter((i) => i.covered).length,
    totalCount: 6,
    items,
  };
}

export function evaluateArchitectureSixPillars(params: {
  nodes: ArchNode[];
  edges: ArchEdge[];
  tradeOffRows: ArchTradeOffRow[];
}): SixPillarRubricSummary {
  const { nodes, edges, tradeOffRows } = params;
  const nodeIds = nodes.map((n) => `${n.typeId} ${n.label} ${n.category} ${n.subtitle}`.toLowerCase());
  const tradeOffCorpus = tradeOffRows
    .map((r) => `${r.decision} ${r.alternative} ${r.rationale}`)
    .join(' ')
    .toLowerCase();
  const fullCorpus = `${nodeIds.join(' ')} ${edges.map((e) => e.label || '').join(' ')} ${tradeOffCorpus}`.toLowerCase();

  const grainCovered =
    nodes.some((n) => n.category === 'Warehouse' || n.category === 'Storage' || n.typeId === 'delta' || n.typeId === 'bigquery') &&
    (edges.length > 0 || /grain|fact|dim|table|schema|parquet|olap/.test(fullCorpus));

  const keysCovered =
    edges.length >= 2 &&
    nodes.some((n) => n.category === 'Ingestion') &&
    nodes.some((n) => n.category === 'Warehouse' || n.category === 'Storage');

  const scdCovered =
    /watermark|late|cdc|debezium|datastream|scd|merge|acid|delta|iceberg|stateful|window/.test(fullCorpus) ||
    nodes.some((n) => n.typeId === 'cdc' || n.typeId === 'dataflow' || n.typeId === 'delta');

  const partitionCovered =
    /partition|skew|cluster|shard|salt|repartition|batch|autoscale|hotkey|hot key|bucket/.test(tradeOffCorpus) ||
    (nodes.some((n) => n.typeId === 'spark' || n.typeId === 'bigquery' || n.typeId === 'bigtable') && edges.length >= 2);

  const idempotencyCovered =
    /idempoten|exactly-once|exactly once|dedup|checkpoint|merge|replay|offset|commit/.test(tradeOffCorpus) ||
    (nodes.some((n) => n.typeId === 'dataflow' || n.typeId === 'delta' || n.typeId === 'cdc') &&
      tradeOffRows.some((r) => r.decision.trim().length > 0));

  const dlqCovered =
    nodes.some((n) => n.typeId === 'dlq' || /dlq|dead-letter|quarantine|schema registry|guard/.test(n.label.toLowerCase())) ||
    /dlq|dead letter|dead-letter|quarantine|retry|backoff|circuit|alert/.test(tradeOffCorpus);

  const items: SixPillarEvaluationItem[] = [
    {
      pillar: 'Grain',
      covered: grainCovered,
      evidence: grainCovered
        ? 'Analytical/lakehouse serving sink placed with wired upstream flow'
        : 'Missing target warehouse/lakehouse sink grain',
      missingHint: 'Place a BigQuery/Snowflake or Delta/Iceberg sink and connect upstream compute',
    },
    {
      pillar: 'Keys & Joins',
      covered: keysCovered,
      evidence: keysCovered
        ? `End-to-end ingestion -> sink topology connected (${edges.length} edges)`
        : 'Need connected Ingestion -> Compute -> Storage edges',
      missingHint: 'Connect at least 2 directed edges from Ingestion through Compute to Storage',
    },
    {
      pillar: 'SCD Type 2 / Late Data',
      covered: scdCovered,
      evidence: scdCovered
        ? 'Stateful stream / CDC / ACID lakehouse handles late data & versions'
        : 'No CDC, watermarking, or ACID table versioning component',
      missingHint: 'Add Debezium/Datastream CDC, Dataflow watermark, or Delta/Iceberg ACID storage',
    },
    {
      pillar: 'Partitioning & Skew',
      covered: partitionCovered,
      evidence: partitionCovered
        ? 'Partitioning, clustering, or hot-key skew strategy accounted for'
        : 'No explicit partitioning/skew rationale or distributed compute plan',
      missingHint: 'Document partitioning/skew trade-offs in the matrix or connect Spark/BigQuery compute',
    },
    {
      pillar: 'Idempotency & Retries',
      covered: idempotencyCovered,
      evidence: idempotencyCovered
        ? 'Exactly-once checkpointing / MERGE idempotency documented or modeled'
        : 'Missing idempotent replay / checkpointing guarantee',
      missingHint: 'Log idempotency/dedup rationale in Key Trade-Offs (e.g., Dataflow EOS / MERGE)',
    },
    {
      pillar: 'DLQ & Failure Handling',
      covered: dlqCovered,
      evidence: dlqCovered
        ? 'DLQ / Schema Registry quarantine path or failure policy included'
        : 'No Dead-Letter Queue or poison-pill quarantine node',
      missingHint: 'Add the DLQ + Schema Registry node or document retry/quarantine policy',
    },
  ];

  return {
    coveredCount: items.filter((i) => i.covered).length,
    totalCount: 6,
    items,
  };
}
