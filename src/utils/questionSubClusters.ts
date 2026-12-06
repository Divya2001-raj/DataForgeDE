import { Difficulty, Question, TrackId } from '../types/platform';

const DIFF_RANK: Record<Difficulty, number> = {
  Easy: 1,
  Medium: 2,
  Hard: 3,
};

export interface SubClusteredQuestionItem {
  question: Question;
  subCluster: string;
  subClusterIndex: number; // 1-based position inside this sub-cluster
  subClusterTotal: number;
  buildsOn: {
    id: string;
    title: string;
    difficulty: Difficulty;
    listIndex: number;
    isAlternateApproach?: boolean;
  } | null;
  listIndex: number; // 1-based sequential index within ordered list
}

function includesAny(blob: string, words: string[]): boolean {
  return words.some((w) => blob.includes(w));
}

export function getQuestionSubCluster(q: Question, trackId?: TrackId): string {
  const effectiveTrack = trackId || q.trackId;
  const blob = `${q.title} ${q.concept} ${q.tags.join(' ')} ${q.prompt}`.toLowerCase();

  if (effectiveTrack === 'dsa' || effectiveTrack === 'leetneet') {
    return q.dsaPattern || q.concept || 'Core Algorithms';
  }

  if (effectiveTrack === 'concepts') {
    return q.concept;
  }

  if (
    effectiveTrack === 'sql' ||
    effectiveTrack === 'leetcode-sql' ||
    effectiveTrack === 'neetcode-sql'
  ) {
    if (
      includesAny(blob, [
        'rolling',
        'moving',
        'rows between',
        'range between',
        'last_value',
        'first_value',
        'lag(',
        'lead(',
        'lag ',
        'lead ',
        'session',
        'streak',
        'gap',
        'island',
        'consecutive',
      ])
    ) {
      return 'Window Frames, LAG/LEAD & Sessionization';
    }
    if (
      includesAny(blob, [
        'row_number',
        'dense_rank',
        'rank(',
        'dedup',
        'top-n',
        'top 3',
        'top-1',
        'top-2',
        'median',
        'percentile',
        'ntile',
        'qualify',
      ])
    ) {
      return 'Window Ranking, Top-N & Deduplication';
    }
    if (
      includesAny(blob, [
        'recursive',
        'tree',
        'hierarchy',
        'unnest',
        'array',
        'json',
        'partition pruning',
        'micro-partition',
        'cluster',
        'keyset',
        'pagination',
        'bytes_billed',
      ])
    ) {
      return 'Recursive CTEs, Nested JSON/Arrays & Pruning';
    }
    if (
      includesAny(blob, [
        'scd',
        'effective_from',
        'bi-temporal',
        'cohort',
        'retention',
        'ratio',
        'ctr',
        'completeness',
        'attribution',
        'funnel',
        'asof',
      ])
    ) {
      return 'Metrics, Cohorts & SCD Type 2 Attribution';
    }
    if (
      includesAny(blob, [
        'left join',
        'outer join',
        'not exists',
        'not in',
        'anti-join',
        'self-join',
        'cross join',
        'null',
        'missing',
      ])
    ) {
      return 'Joins, LEFT JOIN Preservation & NULL Logic';
    }
    if (
      includesAny(blob, [
        'group by',
        'having',
        'case ',
        'conditional',
        'pivot',
        'sum(',
        'count(',
        'avg(',
      ])
    ) {
      return 'GROUP BY, HAVING & Conditional Aggregation';
    }
    return 'Filtering, Normalization & Core Projections';
  }

  if (effectiveTrack === 'python') {
    if (includesAny(blob, ['paginat', 'cursor', 'rate limit', 'backoff', 'retry', 'api', 'throttle'])) {
      return 'API Pagination, Rate Limits & Retries';
    }
    if (includesAny(blob, ['generator', 'yield', 'stream', 'jsonl', 'ndjson', 'csv', 'chunk', 'dlq', 'quarantine', 'malformed', 'corrupt'])) {
      return 'Streaming Generators, Parsing & DLQ Isolation';
    }
    if (includesAny(blob, ['window', 'sliding', 'session', 'interval', 'merge', 'deque', 'watermark', 'late'])) {
      return 'Sliding Windows, Intervals & Event Streams';
    }
    if (includesAny(blob, ['dag', 'topo', 'graph', 'dependency', 'lineage', 'sort', 'heap', 'top-k', 'median'])) {
      return 'DAGs, Lineage Graphs & Top-K Streams';
    }
    return 'Idempotent Processing & Python Reliability';
  }

  if (effectiveTrack === 'pyspark') {
    if (includesAny(blob, ['broadcast', 'map-side', 'small table', 'sort-merge'])) {
      return 'Broadcast Joins & Shuffle Elimination';
    }
    if (includesAny(blob, ['salt', 'two-stage', 'partial'])) {
      return 'Key Salting & Two-Stage Aggregation';
    }
    if (includesAny(blob, ['skew', 'straggler', 'hot key', 'imbalance'])) {
      return 'Key Skew Diagnosis & Null Isolation';
    }
    if (includesAny(blob, ['aqe', 'spill', 'oom', 'memory', 'executor', 'driver', 'coalesce', 'repartition'])) {
      return 'AQE, Disk Spill & Partition Tuning';
    }
    if (includesAny(blob, ['watermark', 'stream', 'window', 'dedup', 'udf', 'pandas_udf', 'arrow'])) {
      return 'PySpark Windowing, UDFs & Structured Streaming';
    }
    return 'Parquet / Delta Lakehouse Optimizations';
  }

  if (effectiveTrack === 'snowflake') {
    if (includesAny(blob, ['micro-partition', 'clustering', 'pruning', 'search optimization', 'date_trunc'])) {
      return 'Micro-Partitions, Clustering & Pruning';
    }
    if (includesAny(blob, ['dynamic table', 'stream', 'task', 'snowpipe', 'target_lag', 'cdc'])) {
      return 'Dynamic Tables, Streams, Tasks & Snowpipe';
    }
    if (includesAny(blob, ['cortex', 'rag', 'vector', 'snowpark', 'udf', 'parse_document'])) {
      return 'Cortex AI, Vector Search & Snowpark';
    }
    if (includesAny(blob, ['time travel', 'zero-copy', 'clone', 'fail-safe', 'rbac', 'masking', 'row access'])) {
      return 'Time Travel, Zero-Copy Clones & Governance';
    }
    return 'Warehouse FinOps, Sizing & Semi-Structured SQL';
  }

  if (effectiveTrack === 'databricks') {
    if (includesAny(blob, ['_delta_log', 'acid', 'optimistic', 'checkpoint', 'time travel'])) {
      return 'Delta Transaction Log & ACID Internals';
    }
    if (includesAny(blob, ['liquid', 'z-order', 'optimize', 'vacuum', 'compaction', 'small file'])) {
      return 'Liquid Clustering, Z-Order & Compaction';
    }
    if (includesAny(blob, ['deletion vector', 'merge', 'cdc', 'gdpr', 'upsert', 'copy-on-write'])) {
      return 'Deletion Vectors, CDC & MERGE Patterns';
    }
    if (includesAny(blob, ['dlt', 'delta live', 'photon', 'autoloader', 'stream', 'expectation'])) {
      return 'Delta Live Tables, Auto Loader & Photon';
    }
    return 'Unity Catalog, Governance & Medallion Ops';
  }

  if (effectiveTrack === 'cloud') {
    if (includesAny(blob, ['slot', 'finops', 'cost', 'bytes_billed', 'edition', 'reservation', 'autoscaling'])) {
      return 'BigQuery FinOps, Slots & Cost Controls';
    }
    if (includesAny(blob, ['partition', 'cluster', 'capacitor', 'materialized view', 'bi engine'])) {
      return 'Partitioning, Clustering & BI Acceleration';
    }
    if (includesAny(blob, ['dataflow', 'pubsub', 'pub/sub', 'beam', 'watermark', 'cdc', 'datastream'])) {
      return 'Pub/Sub, Dataflow & Streaming Ingestion';
    }
    if (includesAny(blob, ['iam', 'kms', 'vpc', 'dlp', 'audit', 'omni', 'dataplex'])) {
      return 'Cloud Governance, Security & Hybrid Omni';
    }
    return 'Consulting Migrations & Platform Architecture';
  }

  if (effectiveTrack === 'geospatial') {
    if (includesAny(blob, ['h3', 'hexagon', 'kring', 'uber'])) {
      return 'Uber H3 Hexagons & Spatial Joins';
    }
    if (includesAny(blob, ['s2', 'hilbert', 'cell', 'st_', 'geography', 'polygon'])) {
      return 'Google S2 Indexing & BigQuery GIS';
    }
    if (includesAny(blob, ['cog', 'geotiff', 'raster', 'tile', 'satellite', 'imagery', 'lidar'])) {
      return 'Cloud-Optimized GeoTIFF & Imagery Pipelines';
    }
    return 'Mobility Surge, SLA Monitoring & Spatial Scale';
  }

  if (effectiveTrack === 'modeling') {
    if (includesAny(blob, ['scd', 'effective_from', 'bi-temporal', 'history', 'snapshot'])) {
      return 'SCD Type 2 & Bi-Temporal History';
    }
    if (includesAny(blob, ['grain', 'fan-out', 'fact', 'surrogate', 'star schema', 'kimball'])) {
      return 'Fact Grain, Surrogate Keys & Star Schemas';
    }
    if (includesAny(blob, ['bridge', 'many-to-many', 'hierarchy', 'junk', 'degenerate'])) {
      return 'Bridge Tables, Hierarchies & Role-Playing';
    }
    return 'Semantic Layers, Data Contracts & Quality SLAs';
  }

  if (effectiveTrack === 'sysdesign') {
    if (includesAny(blob, ['kafka', 'pubsub', 'partition', 'consumer', 'offset', 'broker', 'backpressure'])) {
      return 'Distributed Messaging, Brokers & Backpressure';
    }
    if (includesAny(blob, ['watermark', 'window', 'late', 'exactly-once', 'idempoten', 'dlq'])) {
      return 'Event Time, Watermarks & Exactly-Once Semantics';
    }
    if (includesAny(blob, ['cdc', 'debezium', 'outbox', 'replication', 'merge'])) {
      return 'Log-Based CDC & Idempotent Serving';
    }
    return 'Multi-Region Lakehouse & High-Throughput Serving';
  }

  if (effectiveTrack === 'genai') {
    if (includesAny(blob, ['chunk', 'parse', 'ocr', 'table', 'embedding', 'model'])) {
      return 'Document Parsing, Chunking & Embeddings';
    }
    if (includesAny(blob, ['hybrid', 'bm25', 'rrf', 'rerank', 'hnsw', 'scann', 'vector'])) {
      return 'Hybrid Search, RRF Fusion & Vector Indexing';
    }
    if (includesAny(blob, ['acl', 'rbac', 'pii', 'security', 'tenant', 'guardrail'])) {
      return 'ACL Pre-Filtering, Privacy & Guardrails';
    }
    return 'RAG Evaluation, Groundedness & LLMOps';
  }

  if (effectiveTrack === 'mlfeatures') {
    if (includesAny(blob, ['asof', 'point-in-time', 'leakage', 'backfill'])) {
      return 'Point-in-Time ASOF Joins & Leakage Prevention';
    }
    if (includesAny(blob, ['redis', 'bigtable', 'online', 'latency', 'feast', 'vertex'])) {
      return 'Online/Offline Parity & Low-Latency Stores';
    }
    if (includesAny(blob, ['drift', 'psi', 'kl', 'skew', 'monitoring'])) {
      return 'Training-Serving Skew & PSI Drift Alerts';
    }
    return 'Streaming Feature Aggregations & Registry';
  }

  if (effectiveTrack === 'dataops') {
    if (includesAny(blob, ['incremental', 'insert_overwrite', 'merge', 'snapshot', 'lookback'])) {
      return 'dbt Incremental Models & Snapshots';
    }
    if (includesAny(blob, ['wap', 'write-audit-publish', 'contract', 'test', 'slim', 'ci'])) {
      return 'Write-Audit-Publish, Contracts & Slim CI';
    }
    if (includesAny(blob, ['airflow', 'composer', 'sensor', 'deferrable', 'backfill', 'dag'])) {
      return 'Airflow Orchestration, Sensors & Backfills';
    }
    return 'Observability, Incident SLAs & BI Reliability';
  }

  if (effectiveTrack === 'behavioral') {
    if (includesAny(blob, ['ambiguity', 'discovery', 'requirement', 'scope', 'vague'])) {
      return 'Navigating Ambiguity & Scoping Discovery';
    }
    if (includesAny(blob, ['conflict', 'stakeholder', 'pushback', 'disagree', 'trade-off', 'convince'])) {
      return 'Stakeholder Influence & Constructive Pushback';
    }
    if (includesAny(blob, ['outage', 'incident', 'postmortem', 'fail', 'mistake', 'blameless'])) {
      return 'Incident Ownership & Blameless Retrospectives';
    }
    return 'Cross-Team Migration Leadership & Googleyness';
  }

  return q.concept || 'Core Track Problems';
}

export function organizeQuestionsBySubCluster(
  questions: Question[],
  trackId: TrackId
): SubClusteredQuestionItem[] {
  if (questions.length === 0) return [];

  const byId = new Map<string, Question>();
  for (const q of questions) {
    byId.set(q.id, q);
  }

  const groups = new Map<string, { label: string; firstNum: number; items: Question[] }>();

  for (const q of questions) {
    // Keep variants in the same sub-cluster as their base problem when present
    const baseQ = q.variantOfId ? byId.get(q.variantOfId) : undefined;
    const label = baseQ
      ? getQuestionSubCluster(baseQ, trackId)
      : getQuestionSubCluster(q, trackId);
    const existing = groups.get(label);
    if (existing) {
      existing.items.push(q);
      if (q.number < existing.firstNum) existing.firstNum = q.number;
    } else {
      groups.set(label, { label, firstNum: q.number, items: [q] });
    }
  }

  const orderedGroups = Array.from(groups.values()).sort((a, b) => a.firstNum - b.firstNum);

  const result: SubClusteredQuestionItem[] = [];
  let runningListIndex = 0;

  for (const group of orderedGroups) {
    const baseItems = group.items
      .filter((q) => !q.variantOfId || !group.items.some((x) => x.id === q.variantOfId))
      .sort((a, b) => {
        const diffDelta = (DIFF_RANK[a.difficulty] || 2) - (DIFF_RANK[b.difficulty] || 2);
        if (diffDelta !== 0) return diffDelta;
        return a.number - b.number;
      });

    const variantsByBase = new Map<string, Question[]>();
    for (const q of group.items) {
      if (q.variantOfId && group.items.some((x) => x.id === q.variantOfId)) {
        const list = variantsByBase.get(q.variantOfId) || [];
        list.push(q);
        variantsByBase.set(q.variantOfId, list);
      }
    }

    const sortedItems: Question[] = [];
    for (const base of baseItems) {
      sortedItems.push(base);
      const variants = variantsByBase.get(base.id) || [];
      variants.sort((a, b) => a.number - b.number);
      for (const v of variants) {
        sortedItems.push(v);
      }
    }

    const groupTotal = sortedItems.length;
    const listIndexById = new Map<string, { title: string; difficulty: Difficulty; listIndex: number }>();
    let prevMeta: SubClusteredQuestionItem['buildsOn'] = null;

    sortedItems.forEach((q, idx) => {
      runningListIndex += 1;
      const baseMeta = q.variantOfId ? listIndexById.get(q.variantOfId) : undefined;
      const item: SubClusteredQuestionItem = {
        question: q,
        subCluster: group.label,
        subClusterIndex: idx + 1,
        subClusterTotal: groupTotal,
        buildsOn: baseMeta
          ? {
              id: q.variantOfId!,
              title: baseMeta.title,
              difficulty: baseMeta.difficulty,
              listIndex: baseMeta.listIndex,
              isAlternateApproach: true,
            }
          : prevMeta,
        listIndex: runningListIndex,
      };
      result.push(item);
      listIndexById.set(q.id, {
        title: q.title,
        difficulty: q.difficulty,
        listIndex: runningListIndex,
      });
      prevMeta = {
        id: q.id,
        title: q.title,
        difficulty: q.difficulty,
        listIndex: runningListIndex,
      };
    });
  }

  return result;
}

export function getSubClusterStats(
  questions: Question[],
  trackId: TrackId
): Array<{ label: string; count: number }> {
  const ordered = organizeQuestionsBySubCluster(questions, trackId);
  const stats: Array<{ label: string; count: number }> = [];
  const seen = new Map<string, number>();

  for (const item of ordered) {
    const idx = seen.get(item.subCluster);
    if (idx === undefined) {
      seen.set(item.subCluster, stats.length);
      stats.push({ label: item.subCluster, count: 1 });
    } else {
      stats[idx].count += 1;
    }
  }

  return stats;
}
