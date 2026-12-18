import { DATASETS } from './datasets';
import { extractDatasetPreviewFromSql } from '../utils/datasetPreviewExtractor';
import { Question } from '../types/platform';

export interface IndustryDomainMeta {
  id: string;
  label: string;
  shortLabel: string;
  datasetFlavor: string;
  typicalEntities: string;
}

export interface DataFormatCategoryMeta {
  id: string;
  label: string;
  shortLabel: string;
  formatQuirks: string;
}

export const INDUSTRY_DOMAINS: IndustryDomainMeta[] = [
  {
    id: 'supermarket-grocery',
    label: 'Supermarket & Grocery Retail',
    shortLabel: 'Supermarket & Grocery',
    datasetFlavor: 'POS basket lines, cold-chain perishables, loyalty promos, store replenishment',
    typicalEntities: 'baskets, store_skus, promo_campaigns, cold_chain_logs',
  },
  {
    id: 'movies-media',
    label: 'Movies & Media Streaming',
    shortLabel: 'Movies & Media',
    datasetFlavor: 'Playback heartbeats, title watch completions, CDN QoE, subscriber churn',
    typicalEntities: 'watch_sessions, titles_dim, cdn_metrics, subscription_events',
  },
  {
    id: 'retail-ecommerce',
    label: 'Retail & E-Commerce',
    shortLabel: 'Retail & E-Commerce',
    datasetFlavor: 'Carts, orders, returns, inventory snapshots, omnichannel fulfillment',
    typicalEntities: 'orders, order_items, customers, product_catalog, inventory_daily',
  },
  {
    id: 'luxury-brands',
    label: 'Luxury Brands',
    shortLabel: 'Luxury Brands',
    datasetFlavor: 'VIP salon clienteling, serialized provenance, limited drops, bespoke orders',
    typicalEntities: 'vip_clients, serialized_items, boutique_visits, atelier_orders',
  },
  {
    id: 'banking-fintech',
    label: 'Banking & FinTech',
    shortLabel: 'Banking & FinTech',
    datasetFlavor: 'Double-entry ledgers, card authorizations, wire settlements, fraud alerts',
    typicalEntities: 'ledger_entries, card_txns, accounts_scd2, risk_signals',
  },
  {
    id: 'mobility-spatial',
    label: 'Mobility & Spatial (S2 & H3)',
    shortLabel: 'Mobility & Spatial',
    datasetFlavor: 'GPS driver pings, S2/H3 hexagon grids, dispatch ETA, geofence surges',
    typicalEntities: 'driver_pings, trips, h3_surge_zones, geofence_polygons',
  },
  {
    id: 'healthcare-genomics',
    label: 'Healthcare & Genomics',
    shortLabel: 'Healthcare & Genomics',
    datasetFlavor: 'EHR encounters, FHIR claims, lab panels, HIPAA-deidentified patient timelines',
    typicalEntities: 'patient_encounters, lab_results, claims_fact, provider_dim',
  },
  {
    id: 'logistics-supply-chain',
    label: 'Logistics & Supply Chain',
    shortLabel: 'Logistics & Supply',
    datasetFlavor: 'Freight legs, customs clearances, warehouse dwell times, carrier SLAs',
    typicalEntities: 'shipments, tracking_scans, hubs_dim, carrier_routes',
  },
  {
    id: 'telecom-network',
    label: 'Telecom & Network Telemetry',
    shortLabel: 'Telecom & Network',
    datasetFlavor: 'Cell tower packets, 5G call handoffs, CDR billing, roaming anomalies',
    typicalEntities: 'cdr_events, tower_telemetry, subscriber_plans, cell_sites',
  },
  {
    id: 'energy-smart-grids',
    label: 'Energy, Utilities & Smart Grids',
    shortLabel: 'Energy & Smart Grids',
    datasetFlavor: '15-minute smart meter kWh readings, substation load balance, outage restoration',
    typicalEntities: 'meter_intervals, substations, grid_outages, tariff_plans',
  },
  {
    id: 'gaming-interactive',
    label: 'Gaming & Interactive Apps',
    shortLabel: 'Gaming & Interactive',
    datasetFlavor: 'Matchmaking lobbies, player economy sinks/faucets, retention cohorts',
    typicalEntities: 'match_events, player_inventory, guild_edges, session_pings',
  },
  {
    id: 'adtech-marketing',
    label: 'AdTech & Digital Marketing',
    shortLabel: 'AdTech & Marketing',
    datasetFlavor: 'Ad impressions, multi-touch attribution, RTB auction bids, ROAS cohorts',
    typicalEntities: 'ad_impressions, click_events, campaigns_dim, conversions',
  },
  {
    id: 'travel-aviation',
    label: 'Travel, Aviation & Hospitality',
    shortLabel: 'Travel & Hospitality',
    datasetFlavor: 'PNR flight itineraries, dynamic hotel ADR yields, loyalty seat upgrades',
    typicalEntities: 'pnr_bookings, flight_legs, hotel_rates, loyalty_accounts',
  },
  {
    id: 'saas-observability',
    label: 'SaaS, Cloud & DevOps Observability',
    shortLabel: 'SaaS & Observability',
    datasetFlavor: 'Distributed trace spans, BigQuery slot consumption, SLA burn rates, billing meters',
    typicalEntities: 'trace_spans, slot_usage_logs, tenant_quotas, incident_tickets',
  },
  {
    id: 'insurance-actuarial',
    label: 'Insurance & Actuarial Risk',
    shortLabel: 'Insurance & Actuarial',
    datasetFlavor: 'Policy endorsements, FNOL claims, loss ratios, actuarial reserve triangles',
    typicalEntities: 'policies_scd2, fnol_claims, reserve_snapshots, risk_tiers',
  },
  {
    id: 'edtech-learning',
    label: 'EdTech & Learning Platforms',
    shortLabel: 'EdTech & Learning',
    datasetFlavor: 'Course enrollments, assessment mastery events, cohort completion streaks',
    typicalEntities: 'enrollments, quiz_attempts, modules_dim, learner_streaks',
  },
  {
    id: 'manufacturing-iot',
    label: 'Manufacturing & Industrial IoT',
    shortLabel: 'Manufacturing & IoT',
    datasetFlavor: 'PLC machine vibration telemetry, defect yields, predictive maintenance triggers',
    typicalEntities: 'sensor_readings, assembly_lots, equipment_dim, maintenance_logs',
  },
  {
    id: 'social-creator',
    label: 'Social Media & Creator Economy',
    shortLabel: 'Social & Creator',
    datasetFlavor: 'Creator payouts, follower graph edges, viral feed spikes, trust moderation',
    typicalEntities: 'creator_posts, follow_edges, engagement_events, payout_ledger',
  },
];

export const DATA_FORMAT_CATEGORIES: DataFormatCategoryMeta[] = [
  {
    id: 'structured',
    label: 'Structured',
    shortLabel: 'Structured',
    formatQuirks: 'Strongly typed relational tables, normalized foreign keys, strict NULL/zero handling, deterministic GROUP BY grain.',
  },
  {
    id: 'semi-structured',
    label: 'Semi-Structured',
    shortLabel: 'Semi-Structured',
    formatQuirks: 'Nested JSON/Parquet/Avro arrays and structs requiring UNNEST/LATERAL FLATTEN, optional keys, and schema evolution.',
  },
  {
    id: 'unstructured',
    label: 'Unstructured',
    shortLabel: 'Unstructured',
    formatQuirks: 'Raw logs, free text, transcripts, or multimodal blobs needing regex/token extraction, chunking, and quarantine handling.',
  },
  {
    id: 'transactional-cdc',
    label: 'Transactional / CDC',
    shortLabel: 'Transactional / CDC',
    formatQuirks: 'Debezium/binlog INSERT-UPDATE-DELETE streams with out-of-order commits, tombstones, and idempotent MERGE/SCD2 upserts.',
  },
  {
    id: 'time-series-telemetry',
    label: 'Time-Series / Telemetry',
    shortLabel: 'Time-Series',
    formatQuirks: 'Ordered event timestamps, late-arriving watermarks, gap-filling missing intervals, and rolling window frames.',
  },
  {
    id: 'geospatial',
    label: 'Geospatial',
    shortLabel: 'Geospatial',
    formatQuirks: 'Latitude/longitude spherical math, S2 Hilbert cells or H3 hexagon k-rings, hot-cell skew, and geodesic filter-and-refine.',
  },
  {
    id: 'graph-network',
    label: 'Graph / Network',
    shortLabel: 'Graph / Network',
    formatQuirks: 'Directed/undirected adjacency edges, cycle prevention, topological DAG ordering, and hop-bounded traversals.',
  },
  {
    id: 'master-reference',
    label: 'Master / Reference',
    shortLabel: 'Master / Ref',
    formatQuirks: 'Golden-record entity resolution, conformed dimensions, valid-from/valid-to ranges, and currency/calendar lookups.',
  },
  {
    id: 'ai-vector',
    label: 'AI / Vector',
    shortLabel: 'AI / Vector',
    formatQuirks: 'Dense embeddings, HNSW/IVF approximate nearest-neighbor recall, hybrid BM25 + RRF ranking, and metadata pre-filtering.',
  },
];

const DOMAIN_MAP = new Map(INDUSTRY_DOMAINS.map((d) => [d.id, d]));
const FORMAT_MAP = new Map(DATA_FORMAT_CATEGORIES.map((f) => [f.id, f]));

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function resolveQuestionDomainAndFormat(q: Question): {
  domain: IndustryDomainMeta;
  dataFormat: DataFormatCategoryMeta;
} {
  if (q.industryDomain && DOMAIN_MAP.has(q.industryDomain) && q.dataFormat && FORMAT_MAP.has(q.dataFormat)) {
    return {
      domain: DOMAIN_MAP.get(q.industryDomain)!,
      dataFormat: FORMAT_MAP.get(q.dataFormat)!,
    };
  }

  const text = `${q.title} ${q.concept} ${q.prompt} ${q.tags.join(' ')} ${q.datasetId || ''}`.toLowerCase();

  let domainId: string | undefined = q.industryDomain && DOMAIN_MAP.has(q.industryDomain) ? q.industryDomain : undefined;

  if (!domainId) {
    if (/\b(s2|h3|geospatial|spatial|geofence|pickup|dropoff|rider|driver|lat\/?lon|latitude|longitude|polygon|taxi|uber|lyft|doordash)\b/.test(text)) {
      domainId = 'mobility-spatial';
    } else if (/\b(patient|ehr|fhir|clinical|hipaa|hospital|diagnosis|genomic|pharma|medical|claim)\b/.test(text)) {
      domainId = /\b(actuarial|underwrit|policy|endorsement|fnol|reserve)\b/.test(text)
        ? 'insurance-actuarial'
        : 'healthcare-genomics';
    } else if (/\b(grocery|supermarket|perishable|cold.?chain|produce|aisle|bakery|fresh)\b/.test(text)) {
      domainId = 'supermarket-grocery';
    } else if (/\b(luxury|boutique|atelier|vip client|salon|handbag|couture)\b/.test(text)) {
      domainId = 'luxury-brands';
    } else if (/\b(movie|movies|netflix|streaming|playback|watch time|viewer|episode|subtitle|podcast|spotify|cdn)\b/.test(text)) {
      domainId = 'movies-media';
    } else if (/\b(bank|fintech|ledger|fraud|wire|stripe|payment|credit card|debit|checkout|wallet|aml|kyc|currency|exchange)\b/.test(text)) {
      domainId = 'banking-fintech';
    } else if (/\b(adtech|impression|click|ctr|roas|campaign|attribution|advertis|bidding|rtb|funnel)\b/.test(text)) {
      domainId = 'adtech-marketing';
    } else if (/\b(flight|airline|airport|hotel|hospitality|pnr|itinerary|airbnb|booking|seat)\b/.test(text)) {
      domainId = 'travel-aviation';
    } else if (/\b(shipment|freight|supply chain|warehouse|carrier|customs|delivery|parcel|fleet)\b/.test(text)) {
      domainId = 'logistics-supply-chain';
    } else if (/\b(telecom|5g|cell tower|cdr|roaming|packet|carrier drop|network latency)\b/.test(text)) {
      domainId = 'telecom-network';
    } else if (/\b(smart grid|smart meter|kwh|substation|utility|outage|solar|energy|power grid)\b/.test(text)) {
      domainId = 'energy-smart-grids';
    } else if (/\b(game|gaming|player|matchmaking|leaderboard|guild|loot|arena)\b/.test(text)) {
      domainId = 'gaming-interactive';
    } else if (/\b(sensor|iot|plc|factory|manufacturing|turbine|defect|machine|vibration)\b/.test(text)) {
      domainId = 'manufacturing-iot';
    } else if (/\b(insurance|actuarial|policyholder|underwrit|fnol|premium)\b/.test(text)) {
      domainId = 'insurance-actuarial';
    } else if (/\b(course|student|learner|edtech|exam|quiz|curriculum|classroom)\b/.test(text)) {
      domainId = 'edtech-learning';
    } else if (/\b(creator|social|follower|post|like|comment|viral|reddit|feed|subscriber)\b/.test(text)) {
      domainId = 'social-creator';
    } else if (/\b(bigquery|snowflake|databricks|kubernetes|observability|span|slot|devops|terraform|saas|telemetry|log|server|cluster|pipeline)\b/.test(text)) {
      domainId = 'saas-observability';
    } else if (/\b(order|cart|sku|merchant|product|customer|retail|store|shopify|amazon|inventory|sale)\b/.test(text)) {
      domainId = 'retail-ecommerce';
    } else {
      // Deterministic balanced spread across all 18 domains for generic algorithm/SQL puzzles
      const h = hashString(q.id + q.title);
      domainId = INDUSTRY_DOMAINS[h % INDUSTRY_DOMAINS.length].id;
    }
  }

  let formatId: string | undefined = q.dataFormat && FORMAT_MAP.has(q.dataFormat) ? q.dataFormat : undefined;

  if (!formatId) {
    if (
      q.trackId === 'genai' ||
      q.trackId === 'mlfeatures' ||
      /\b(rag|vector|embedding|hnsw|pgvector|llm|bm25|rrf|feature store|semantic search|cosine)\b/.test(text)
    ) {
      formatId = 'ai-vector';
    } else if (
      q.trackId === 'geospatial' ||
      /\b(s2|h3|geospatial|spatial|st_geog|st_contains|st_dwithin|polygon|hexagon|geofence|coordinates)\b/.test(text)
    ) {
      formatId = 'geospatial';
    } else if (
      /\b(graph|dag|topological|bfs|dfs|dijkstra|shortest path|edge|cycle|hierarchy|tree|bst|friend|follower)\b/.test(text) ||
      q.dsaPattern?.includes('Graph') ||
      q.dsaPattern?.includes('Topological') ||
      q.dsaPattern?.includes('Shortest Path') ||
      q.dsaPattern?.includes('Trees')
    ) {
      formatId = 'graph-network';
    } else if (
      /\b(cdc|debezium|upsert|merge|scd|slowly changing|idempoten|dedup|duplicate|tombstone|ledger|transaction|binlog)\b/.test(text)
    ) {
      formatId = 'transactional-cdc';
    } else if (
      /\b(json|nested|struct|array|unnest|flatten|parquet|avro|xml|semi-structured|schema evolution|payload)\b/.test(text)
    ) {
      formatId = 'semi-structured';
    } else if (
      /\b(watermark|streaming|kafka|pub\/sub|sliding window|session|heartbeat|interval|rolling|consecutive|streak|telemetry|sensor|time-series|time series)\b/.test(text) ||
      q.dsaPattern === 'Sliding Window' ||
      q.dsaPattern === 'Intervals'
    ) {
      formatId = 'time-series-telemetry';
    } else if (
      /\b(unstructured|raw log|text|ocr|pdf|document|transcript|regex|nlp|sentiment|parse log|corrupt)\b/.test(text)
    ) {
      formatId = 'unstructured';
    } else if (
      /\b(mdm|golden record|master data|conformed|reference|lookup|calendar|currency|dimension|catalog)\b/.test(text) ||
      q.workspaceType === 'modeling'
    ) {
      formatId = 'master-reference';
    } else {
      // Balance remaining generic questions smoothly with Structured primary + subtle domain fit
      const h = hashString(q.id + '_fmt');
      const fallbackPool = [
        'structured',
        'structured',
        'structured',
        'semi-structured',
        'time-series-telemetry',
        'transactional-cdc',
        'master-reference',
      ];
      formatId = fallbackPool[h % fallbackPool.length];
    }
  }

  return {
    domain: DOMAIN_MAP.get(domainId) || INDUSTRY_DOMAINS[2],
    dataFormat: FORMAT_MAP.get(formatId) || DATA_FORMAT_CATEGORIES[0],
  };
}

export function stripRawMarkdown(raw: string): string {
  return (raw || '')
    .replace(/```[a-zA-Z0-9_-]*\n?/g, '')
    .replace(/```/g, '')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface FivePartQuestionAnatomy {
  domainFormatHeader: {
    domainId: string;
    domainLabel: string;
    domainFlavor: string;
    dataFormatId: string;
    dataFormatLabel: string;
    formatQuirks: string;
    topicLabel: string;
    datasetSummary: string;
  };
  wordByWordBreakdown: Array<{
    phrase: string;
    meaning: string;
    requirement: string;
  }>;
  conceptAndSyntaxGuide: {
    definition: string;
    keyTypes: string;
    syntaxPattern: string;
    dialectNote: string;
  };
  dataModellingBlueprint: {
    grain: string;
    entities: Array<{ role: string; name: string; keys: string }>;
    relationships: string;
    edgeCases: string[];
  };
  engineerApproach: {
    ambiguitiesToClarify: string[];
    stepByStepPlan: string[];
    codeSkeleton: string;
  };
  howThisConnectsNext: {
    currentStepLabel: string;
    nextStepLabel: string;
    bridgeExplanation: string;
  };
}

export function buildFivePartQuestionAnatomy(q: Question): FivePartQuestionAnatomy {
  const { domain, dataFormat } = resolveQuestionDomainAndFormat(q);
  const promptLower = q.prompt.toLowerCase();
  const dataset = q.customDataset || (q.datasetId ? DATASETS[q.datasetId] : undefined);
  const previews = dataset ? extractDatasetPreviewFromSql(dataset) : [];

  const tableEntities: Array<{ role: string; name: string; keys: string }> = [];
  if (q.modelingSpec?.starterTables?.length) {
    for (const st of q.modelingSpec.starterTables.slice(0, 4)) {
      const keyCols = st.columns
        .filter((c) => c.keyType)
        .map((c) => `${c.name} (${c.keyType})`)
        .join(', ');
      tableEntities.push({
        role: st.tableType,
        name: st.name,
        keys: keyCols || st.columns.slice(0, 3).map((c) => c.name).join(', '),
      });
    }
  } else if (previews.length > 0) {
    for (const tbl of previews.slice(0, 4)) {
      const colNames = tbl.columns.map((c) => c.name);
      const isDim = /dim|user|customer|product|driver|merchant|account|tier|employee|store|title/i.test(tbl.tableName);
      const role = isDim
        ? 'Dimension / Entity'
        : dataFormat.id === 'graph-network'
        ? 'Edge / Graph Table'
        : dataFormat.id === 'time-series-telemetry'
        ? 'Event / Telemetry Fact'
        : 'Fact / Event Table';
      const likelyKeys = colNames.filter((c) => /id$|_sk$|_nk$|key$|date$|ts$|time$/i.test(c));
      tableEntities.push({
        role,
        name: tbl.tableName,
        keys: (likelyKeys.length > 0 ? likelyKeys : colNames.slice(0, 3)).join(', '),
      });
    }
  } else if (q.examples?.[0]?.inputTable) {
    const t = q.examples[0].inputTable;
    tableEntities.push({
      role: 'Input Relation',
      name: t.tableName.replace(/\s*\([^)]*\)\s*/g, ''),
      keys: t.columns.slice(0, 4).join(', '),
    });
  } else {
    tableEntities.push({
      role: dataFormat.id === 'ai-vector' ? 'Vector Index / Chunk Store' : 'Primary Entity Stream',
      name: domain.typicalEntities.split(',')[0].trim(),
      keys: 'primary_id, event_ts, partition_key',
    });
  }

  // Build Word-by-Word / Phrase Breakdown dynamically from the prompt & concept
  const wordByWordBreakdown: Array<{ phrase: string; meaning: string; requirement: string }> = [];
  const rules: Array<{ re: RegExp; phrase: string; meaning: string; requirement: string }> = [
    {
      re: /\b(top\s+\d+|highest|largest|most\s+frequent|nth)\b/i,
      phrase: 'Top N / Ranked per group',
      meaning: 'Select only the highest-ranked K rows inside each group rather than globally.',
      requirement: 'Use DENSE_RANK() (for ties) or ROW_NUMBER() partitioned by group and filtered via CTE/QUALIFY.',
    },
    {
      re: /\b(running\s+total|cumulative|rolling|moving\s+average|7-day|30-day)\b/i,
      phrase: 'Rolling / Cumulative window',
      meaning: 'Aggregate across a sliding or expanding time range while preserving individual rows.',
      requirement: 'Order chronologically with explicit ROWS BETWEEN or RANGE BETWEEN frame boundaries.',
    },
    {
      re: /\b(consecutive|streak|gap|island|session|timeout|inactivity)\b/i,
      phrase: 'Consecutive sequence / Session window',
      meaning: 'Detect unbroken runs or split events whenever an inactivity gap exceeds a threshold.',
      requirement: 'Deduplicate same-timestamp rows first, then apply LAG() diffing or date - ROW_NUMBER().',
    },
    {
      re: /\b(latest|most\s+recent|last|dedup|duplicate|current)\b/i,
      phrase: 'Latest record / Deduplication',
      meaning: 'Collapse multiple historical versions or CDC duplicates into one authoritative row per key.',
      requirement: 'Sort descending by (updated_at, sequence_id) with deterministic tie-breaking.',
    },
    {
      re: /\b(each|every|all\s+users|all\s+customers|including\s+zero|even\s+if\s+no)\b/i,
      phrase: 'Every entity (including zero activity)',
      meaning: 'Entities with zero matching events must still appear in the output instead of disappearing.',
      requirement: 'Anchor with LEFT JOIN from the dimension table and wrap aggregates in COALESCE(..., 0).',
    },
    {
      re: /\b(null|missing|empty|zero|divide|rate|percentage|ratio|utilization)\b/i,
      phrase: 'Ratio / NULL & zero safety',
      meaning: 'Missing values or zero denominators can silently wipe totals or raise division errors.',
      requirement: 'Multiply numerators by 100.0 and protect denominators with NULLIF(denom, 0).',
    },
    {
      re: /\b(s2|h3|spatial|radius|within|distance|hexagon|k-ring|polygon|geofence)\b/i,
      phrase: 'Spatial proximity / Grid cell filter',
      meaning: 'Avoid comparing every pair of coordinates globally with exact spherical math.',
      requirement: 'Coarse equijoin on S2/H3 cell IDs (with neighbor k-ring expansion) before exact ST_DISTANCE refinement.',
    },
    {
      re: /\b(skew|broadcast|salt|shuffle|partition|oom|straggler)\b/i,
      phrase: 'Distributed skew & shuffle budget',
      meaning: 'Hot keys overwhelm single worker partitions unless small sides broadcast or keys are salted.',
      requirement: 'Filter nulls early, broadcast small dimensions, or use two-stage salting with key % K.',
    },
    {
      re: /\b(scd|valid|effective|historical|point-in-time|as of)\b/i,
      phrase: 'Point-in-time historical validity',
      meaning: 'Match each fact event to the dimension version active at the exact timestamp of the event.',
      requirement: 'Join on event_ts BETWEEN effective_from AND effective_to rather than filtering is_current = 1.',
    },
    {
      re: /\b(rag|vector|embedding|hybrid|bm25|rrf|chunk|hallucination)\b/i,
      phrase: 'Grounded Retrieval & Ranking',
      meaning: 'Combine semantic embeddings with exact keyword matching while enforcing metadata ACL filters.',
      requirement: 'Apply pre-filtering on tenant/ACL keys and fuse dense + sparse scores with RRF.',
    },
  ];

  for (const r of rules) {
    if (r.re.test(q.prompt) || r.re.test(q.title) || r.re.test(q.concept)) {
      wordByWordBreakdown.push({
        phrase: r.phrase,
        meaning: r.meaning,
        requirement: r.requirement,
      });
    }
    if (wordByWordBreakdown.length >= 4) break;
  }

  const cleanConcept = stripRawMarkdown(q.concept || '') || domain.shortLabel;
  if (wordByWordBreakdown.length < 2) {
    wordByWordBreakdown.push({
      phrase: cleanConcept,
      meaning: `Defines the exact entity level one output row or return value represents in ${domain.shortLabel}.`,
      requirement: 'Verify primary keys, grouping columns, and sort tie-breakers before coding.',
    });
    if (q.constraints && q.constraints.length > 0) {
      wordByWordBreakdown.push({
        phrase: 'Input Constraints & Scale',
        meaning: stripRawMarkdown(q.constraints[0]),
        requirement: 'Choose an O(N log N) or single-pass linear structure instead of nested full scans.',
      });
    }
  }

  const expectedOutCols = q.examples?.[0]?.outputTable?.columns?.join(', ');
  const rawGrain =
    q.modelingSpec?.starterTables?.[0]?.grain ||
    (expectedOutCols
      ? `One row per (${expectedOutCols}) in ${domain.shortLabel}`
      : q.language === 'sql'
      ? `One aggregated or ranked row per entity/time bucket in ${tableEntities[0]?.name || 'result'}`
      : `Single deterministic return object matching ${cleanConcept} invariants`);
  const inferredGrain = stripRawMarkdown(rawGrain);

  const syntaxPattern =
    q.language === 'sql'
      ? 'WITH base AS (SELECT ...), ranked AS (SELECT ..., ROW_NUMBER() OVER (PARTITION BY key ORDER BY ts DESC) AS rn FROM base) SELECT ... FROM ranked WHERE rn = 1'
      : q.language === 'pyspark'
      ? 'df.filter(col.isNotNull()).repartition(col).withColumn("rn", F.row_number().over(Window.partitionBy(...).orderBy(...))).filter(F.col("rn") == 1)'
      : q.workspaceType === 'ide'
      ? 'def solve(data): state = {}; for item in data: ... ; return result'
      : 'Source Ingestion -> Idempotent Transform / Validation -> Partitioned Sink & Observability';

  const isEasy = q.difficulty === 'Easy';

  const dialectNote =
    q.language === 'sql'
      ? isEasy
        ? 'Focus on clean SELECT, WHERE, JOIN, and GROUP BY clauses.'
        : 'Standard SQL uses an outer CTE WHERE filter; BigQuery and Snowflake also support QUALIFY directly in the window query.'
      : q.language === 'pyspark'
      ? isEasy
        ? 'Keep your row transformation simple: filter valid records first, then aggregate.'
        : 'Keep DataFrame expressions vectorized with pyspark.sql.functions; avoid row-by-row Python UDFs.'
      : isEasy
      ? 'Walk through one item at a time and return an empty result cleanly when input is empty.'
      : 'Ensure deterministic edge-case checks for empty inputs, duplicates, and null values.';

  const edgeCases = isEasy
    ? [
        'Empty input list or 0 matching rows returning cleanly without an error.',
        'NULL or missing values handled safely with IS NOT NULL or COALESCE.',
      ]
    : [
        'NULL or missing attribute values inside join, filter, or division denominators (guard with COALESCE / NULLIF).',
        'Duplicate CDC events or tied timestamps sharing the exact same sort key (add deterministic secondary tie-breaker).',
        'Missing time buckets or zero-activity entities requiring LEFT JOIN preservation or date spine.',
        dataFormat.id === 'geospatial'
          ? 'Hot-cell spatial skew in dense city centers requiring adaptive H3/S2 sub-partitioning.'
          : 'Boundary skew on extreme volume keys or empty input partitions returning empty rather than crashing.',
      ];

  const codeSkeleton =
    q.starterCode && q.starterCode.trim().length > 0
      ? q.starterCode.trim().split('\n').slice(0, 8).join('\n')
      : q.language === 'sql'
      ? `WITH clean_input AS (\n  SELECT *\n  FROM ${tableEntities[0]?.name || 'events'}\n)\nSELECT *\nFROM clean_input;`
      : 'def solve(items):\n    # 1. Guard empty / malformed input\n    # 2. Maintain bounded state\n    return items';

  return {
    domainFormatHeader: {
      domainId: domain.id,
      domainLabel: domain.label,
      domainFlavor: domain.datasetFlavor,
      dataFormatId: dataFormat.id,
      dataFormatLabel: dataFormat.label,
      formatQuirks: dataFormat.formatQuirks,
      topicLabel: cleanConcept,
      datasetSummary: previews.length > 0
        ? previews.map((p) => `${p.tableName} (${p.columns.length} cols)`).join(' · ')
        : domain.typicalEntities,
    },
    wordByWordBreakdown,
    conceptAndSyntaxGuide: {
      definition: `${cleanConcept}: Applied to ${domain.shortLabel} (${dataFormat.label} workload). ${stripRawMarkdown(q.prompt).slice(0, 220)}${q.prompt.length > 220 ? '...' : ''}`,
      keyTypes: `${dataFormat.label} · ${q.language ? q.language.toUpperCase() : q.workspaceType.toUpperCase()} · ${q.difficulty}`,
      syntaxPattern,
      dialectNote,
    },
    dataModellingBlueprint: {
      grain: inferredGrain,
      entities: tableEntities,
      relationships:
        tableEntities.length > 1
          ? `${tableEntities[0].name} joins to ${tableEntities[1].name} via shared key.`
          : `Single-table focus on ${tableEntities[0].name} (${tableEntities[0].keys}).`,
      edgeCases,
    },
    engineerApproach: {
      ambiguitiesToClarify: isEasy
        ? [
            `Confirm which column(s) to filter and how to sort the final output.`,
            `Check whether NULL or missing rows should be skipped.`,
          ]
        : [
            `Confirm exact output grain and tie-breaking behavior when timestamps or metrics are equal in ${domain.shortLabel}.`,
            `Clarify whether NULLs, cancelled records, or late-arriving ${dataFormat.label} events should be excluded or zero-filled.`,
            `Verify expected data scale (skewed hot keys, daily vs streaming latency SLA, partition pruning column).`,
          ],
      stepByStepPlan: isEasy
        ? [
            `Look at the ${tableEntities.map((e) => e.name).join(', ')} columns first.`,
            `Apply the core filter or condition cleanly before grouping or returning.`,
            `Test your solution against both Happy Path and NULL / Empty Check.`,
          ]
        : [
            `Inspect the ${tableEntities.map((e) => e.name).join(', ')} schema and lock down the exact grain before writing logic.`,
            `Clean malformed/NULL inputs early and deduplicate repeat events on deterministic keys.`,
            `Apply the ${cleanConcept} transformation cleanly, then verify against Happy Path, Scale/Tie, and Edge-Case inputs.`,
          ],
      codeSkeleton,
    },
    howThisConnectsNext: (() => {
      const isSqlStep =
        q.trackId === 'sql' || q.trackId === 'leetcode-sql' || q.trackId === 'neetcode-sql' || q.language === 'sql';
      const isPyDsaStep =
        q.trackId === 'python' || q.trackId === 'dsa' || q.trackId === 'leetneet' || q.language === 'python';
      const isModelingStep =
        q.trackId === 'modeling' || q.trackId === 'snowflake' || q.workspaceType === 'modeling';

      if (isSqlStep) {
        return {
          currentStepLabel: 'Step 1 · SQL Extraction & Window Semantics',
          nextStepLabel: 'Step 2 · Python & DSA Stream Processing',
          bridgeExplanation: stripRawMarkdown(
            `The grain, deduplication keys, and window boundaries proven in ${q.title} feed directly into Step 2 Python iterators and streaming parsers for ${domain.shortLabel}.`
          ),
        };
      }
      if (isPyDsaStep) {
        return {
          currentStepLabel: 'Step 2 · Python & DSA Transformation',
          nextStepLabel: 'Step 3 · Dimensional Data Modeling',
          bridgeExplanation: stripRawMarkdown(
            `The in-memory state invariants and key guarantees validated in ${q.title} define the surrogate keys and fact/dimension grain required in Step 3 for ${domain.shortLabel}.`
          ),
        };
      }
      if (isModelingStep) {
        return {
          currentStepLabel: 'Step 3 · Dimensional & Lakehouse Modeling',
          nextStepLabel: 'Step 4 · Distributed PySpark & System Design',
          bridgeExplanation: stripRawMarkdown(
            `The schema partitions, conformed keys, and SCD2 boundaries designed in ${q.title} anchor distributed Spark joins and streaming sinks in Step 4 for ${domain.shortLabel}.`
          ),
        };
      }
      return {
        currentStepLabel: 'Step 4 · Distributed Architecture & Scale Capstone',
        nextStepLabel: 'Complete 4-Step Domain Arc',
        bridgeExplanation: stripRawMarkdown(
          `This capstone connects upstream SQL grain, Python validation, and Star Schema partitions into production-grade throughput for ${domain.shortLabel}.`
        ),
      };
    })(),
  };
}
