import { ALL_QUESTIONS, QUESTIONS_BY_TRACK } from './questions';
import {
  INDUSTRY_DOMAINS,
  IndustryDomainMeta,
  resolveQuestionDomainAndFormat,
  stripRawMarkdown,
} from './industryDomainCatalog';
import { Question } from '../types/platform';

export type ProjectArcStepDiscipline =
  | 'SQL'
  | 'Python & DSA'
  | 'Data Modeling'
  | 'PySpark / System Design';

export interface ProjectArcStep {
  stepNumber: 1 | 2 | 3 | 4;
  discipline: ProjectArcStepDiscipline;
  shortTag: string;
  question: Question;
  roleInArc: string;
  feedsNext: string;
}

export interface ProjectArc {
  id: string;
  arcNumber: number;
  phaseId: 'phase-1' | 'phase-2' | 'phase-3' | 'phase-4' | 'phase-5';
  domain: IndustryDomainMeta;
  title: string;
  storyline: string;
  steps: [ProjectArcStep, ProjectArcStep, ProjectArcStep, ProjectArcStep];
}

export interface ResolvedQuestionArcContext {
  arc: ProjectArc;
  activeStepIndex: 0 | 1 | 2 | 3;
  activeStep: ProjectArcStep;
  nextStep: ProjectArcStep | null;
  steps: [ProjectArcStep, ProjectArcStep, ProjectArcStep, ProjectArcStep];
  isExactAnchorQuestion: boolean;
  bridgeExplanation: string;
}

interface ArcSeedSpec {
  domainId: string;
  phaseId: ProjectArc['phaseId'];
  title: string;
  storyline: string;
  keywords: string[];
  stepRoles: [string, string, string, string];
  stepBridges: [string, string, string, string];
}

const ARC_SEEDS: ArcSeedSpec[] = [
  {
    domainId: 'mobility-spatial',
    phaseId: 'phase-1',
    title: 'Mobility Spatial Dispatch & Surge Intelligence',
    storyline:
      'Trace a rider ping from raw trip SQL windows and coordinate interval merges into Uber-scale dispatch star schemas and H3/S2 spatial surge engines.',
    keywords: ['driver', 'trip', 'ride', 'uber', 'spatial', 's2', 'h3', 'pickup', 'geo', 'surge'],
    stepRoles: [
      'Clean driver trip logs and compute rider/driver window metrics cleanly in SQL.',
      'Process GPS coordinate pings, sliding time windows, and priority matching in Python & DSA.',
      'Model dispatch trips, driver supply, and spatial zone dimensions in a Kimball Star Schema.',
      'Scale spatial surge clustering and real-time matching with H3/S2 grids and PySpark/Streaming.',
    ],
    stepBridges: [
      'Cleaned SQL trip durations and deduplicated ping timestamps feed directly into Python sliding-window dispatch state.',
      'O(N log N) Python interval/spatial buffers define the exact grain needed for rideshare fact & zone dimensions.',
      'Star schema keys (trip_sk, h3_cell_id, dispatch_ts) partition the distributed PySpark and streaming surge pipeline.',
      'Capstone architecture completes the Mobility loop—combining SQL semantics, Python state, and partitioned storage.',
    ],
  },
  {
    domainId: 'supermarket-grocery',
    phaseId: 'phase-1',
    title: 'Supermarket Basket Telemetry & Cold-Chain Replenishment',
    storyline:
      'Build from daily POS basket SQL aggregations and perishable SKU stream parsers into grocery inventory star schemas and real-time replenishment pipelines.',
    keywords: ['product', 'store', 'grocery', 'sale', 'inventory', 'sku', 'low fat', 'recyclable', 'price', 'supply'],
    stepRoles: [
      'Aggregate basket lines, zero-sale SKUs, and promo lift safely with SQL NULL/LEFT JOIN handling.',
      'Parse multi-store inventory streams and detect low-stock anomalies in Python & DSA.',
      'Design POS basket facts and perishable/supplier SCD2 dimensions for consistent grain.',
      'Orchestrate automated store replenishment across distributed PySpark / streaming partitions.',
    ],
    stepBridges: [
      'SQL basket grain rules ensure downstream Python ingestion parsers do not double-count split promo receipts.',
      'Validated Python SKU records establish the conformed natural keys required in the grocery Data Model.',
      'Conformed store_sk and date_sk partitions enable pruning and skew-free PySpark inventory joins.',
      'Completes the Supermarket end-to-end pipeline from raw checkout scan to automated warehouse restock.',
    ],
  },
  {
    domainId: 'movies-media',
    phaseId: 'phase-1',
    title: 'Movies & Streaming Watch-Session Lakehouse',
    storyline:
      'Turn raw playback heartbeats into SQL retention cohorts, Python sessionization streams, media title star schemas, and low-latency view counters.',
    keywords: ['movie', 'video', 'watch', 'stream', 'view', 'netflix', 'youtube', 'session', 'user', 'content'],
    stepRoles: [
      'Deduplicate playback events and rank top titles per cohort using SQL window functions.',
      'Merge overlapping playback intervals and track sliding-window bitrate drops in Python.',
      'Model watch-session facts, subscriber status SCD2, and title catalog dimensions cleanly.',
      'Architect real-time video view counting and CDN telemetry pipelines at Netflix/YouTube scale.',
    ],
    stepBridges: [
      'SQL heartbeat deduplication defines the exact 30-minute inactivity boundary implemented in Python sessionizers.',
      'Python interval-merging logic verifies how concurrent multi-device streams collapse into one watch-session row.',
      'The watch-session schema provides partition keys for real-time Spark and streaming view-counter sinks.',
      'Unifies playback analytics across batch cohorts and sub-second streaming telemetry.',
    ],
  },
  {
    domainId: 'retail-ecommerce',
    phaseId: 'phase-1',
    title: 'Omnichannel E-Commerce Orders, Carts & Fulfillment',
    storyline:
      'Follow every checkout click from SQL order/refund rankings and Python JSON cart parsers through multi-currency order modeling to scalable Lakehouse sync.',
    keywords: ['order', 'customer', 'cart', 'ecommerce', 'refund', 'currency', 'purchase', 'merchant', 'revenue'],
    stepRoles: [
      'Compute cumulative customer spend, return rates, and ranked cohorts in analytical SQL.',
      'Build memory-safe paginated cart/order API extractors and hash joins in Python.',
      'Construct Kimball Star & Accumulating Snapshot models handling multi-currency refunds.',
      'Design idempotent CDC and incremental Lakehouse pipelines eliminating late-order skew.',
    ],
    stepBridges: [
      'SQL order-vs-refund grain clarifies why partial returns cannot be summed blindly in Python ETL jobs.',
      'Python idempotent checkpointing guarantees exact-once order delivery into the Star Schema staging layer.',
      'Fact/dimension keys (order_sk, fx_rate_date) power scalable Databricks/PySpark silver-to-gold tables.',
      'Brings full-stack rigor to the foundational Commerce pipeline.',
    ],
  },
  {
    domainId: 'banking-fintech',
    phaseId: 'phase-2',
    title: 'Banking Ledgers, Fraud Detection & Regulatory Audits',
    storyline:
      'Master double-entry financial precision from point-in-time SQL validity windows and streaming fraud buffers to bi-temporal ledgers and zero-loss migrations.',
    keywords: ['bank', 'transaction', 'fraud', 'ledger', 'account', 'payment', 'credit', 'balance', 'tier', 'scd'],
    stepRoles: [
      'Join transactions to point-in-time account tiers via SQL SCD Type 2 validity ranges.',
      'Implement thread-safe sliding-window rate limiters and duplicate txn filters in Python.',
      'Architect double-entry financial ledger tables and bi-temporal audit trails.',
      'Design dual-write shadow cutovers and real-time fraud scoring pipelines with zero data loss.',
    ],
    stepBridges: [
      'SQL point-in-time validity intervals reveal the exact timestamp invariants Python fraud windows must preserve.',
      'Python bounded deduplication prevents double-charges before transactions commit to the financial Data Model.',
      'Ledger grain and surrogate audit keys anchor high-throughput Spark/Kafka reconciliation checks.',
      'Delivers Staff-level FinTech reliability across batch audits and sub-second fraud defense.',
    ],
  },
  {
    domainId: 'luxury-brands',
    phaseId: 'phase-2',
    title: 'Luxury Maison VIP Clienteling & Provenance',
    storyline:
      'Connect high-touch boutique purchases via SQL lifetime-value windows, Python golden-record matching, clienteling dimensions, and multi-region sync.',
    keywords: ['vip', 'client', 'tier', 'spend', 'loyalty', 'boutique', 'retention', 'cohort', 'rank'],
    stepRoles: [
      'Rank top boutique advisors and seasonal VIP spend cohorts cleanly in SQL.',
      'Resolve fuzzy customer profiles and serialized item identifiers cleanly in Python.',
      'Model VIP golden-record conformed dimensions with strict provenance SCD2 history.',
      'Scale global omni-channel boutique telemetry with privacy-scoped governance.',
    ],
    stepBridges: [
      'SQL tier ranking highlights duplicate client accounts that Python entity-resolution pipelines must merge.',
      'Python deterministic tie-breakers ensure repeatable golden-record survival rules in the Data Model.',
      'Conformed client_sk and boutique_sk partitions feed distributed warehouse refreshes.',
      'Completes high-precision clienteling intelligence across regional boutiques.',
    ],
  },
  {
    domainId: 'adtech-marketing',
    phaseId: 'phase-2',
    title: 'AdTech Attribution, Click Streams & RTB Pipelines',
    storyline:
      'Track ad impressions at 1M QPS from SQL 30-minute sessionization and Python deduplication into campaign attribution models and streaming click counters.',
    keywords: ['ad', 'click', 'impression', 'campaign', 'attribution', 'session', 'conversion', 'funnel'],
    stepRoles: [
      'Sessionize user ad clicks and measure funnel drop-offs using LAG/LEAD SQL windows.',
      'Filter bot clicks and maintain bounded streaming watermarks cleanly in Python.',
      'Model campaign, creative, and multi-touch attribution bridge tables without fan-out.',
      'Architect 1M QPS click attribution and fraud-filtering streaming infrastructure.',
    ],
    stepBridges: [
      'SQL click deduplication rules carry directly into Python watermark state stores to drop late duplicates.',
      'Bounded Python sketch/set structures prepare clean click facts for bridge-table attribution modeling.',
      'Bridge-table campaign keys drive partitioned PySpark/Dataflow attribution joins without shuffle explosion.',
      'Connects event-level click math directly to high-throughput RTB architecture.',
    ],
  },
  {
    domainId: 'healthcare-genomics',
    phaseId: 'phase-3',
    title: 'Healthcare Clinical Encounters & HIPAA Governance',
    storyline:
      'Process clinical encounters safely from SQL patient timeline gaps through Python FHIR schema validators into de-identified warehouses and 5+ TB pipeline optimizations.',
    keywords: ['patient', 'health', 'hospital', 'medical', 'claim', 'diagnos', 'pii', 'mask', 'governance'],
    stepRoles: [
      'Analyze readmission windows and lab trends with NULL-safe SQL analytics.',
      'Validate nested FHIR/JSON clinical payloads and route malformed records to DLQs in Python.',
      'Design HIPAA-aware clinical star schemas separating PHI lookups from encounter facts.',
      'Optimize 5+ TB clinical batch & streaming pipelines with column masking and partition pruning.',
    ],
    stepBridges: [
      'SQL cohort boundary checks identify malformed NULL lab timestamps that Python validators quarantine.',
      'Quarantine contracts guarantee clean encounter records entering the de-identified Data Model.',
      'Isolated PHI dimensions enforce least-privilege access inside distributed warehouse & Spark jobs.',
      'Completes compliant Healthcare Lakehouse engineering from raw FHIR JSON to tuned queries.',
    ],
  },
  {
    domainId: 'logistics-supply-chain',
    phaseId: 'phase-3',
    title: 'Global Freight Routing & Warehouse SLA Telemetry',
    storyline:
      'Optimize multi-leg shipments from SQL transit-delay queries and Python graph/heap routing through accumulating milestone snapshots to real-time hub tracking.',
    keywords: ['ship', 'route', 'graph', 'topological', 'delay', 'warehouse', 'interval', 'schedule', 'merge'],
    stepRoles: [
      'Measure carrier leg SLA breaches and warehouse dwell gaps in SQL.',
      'Solve multi-hop hub routing, topological DAG ordering, and interval merges in Python & DSA.',
      'Build an Accumulating Snapshot Fact tracking pickup, customs, hub, and delivery milestones.',
      'Scale global parcel scan ingestion and skew-free hub telemetry with Spark & streaming.',
    ],
    stepBridges: [
      'SQL hub-delay anomalies reveal cyclic or out-of-order scans handled by Python topological/interval passes.',
      'Python DAG ordering translates directly into valid milestone sequences inside Accumulating Snapshot facts.',
      'Milestone timestamps power partitioned PySpark SLA alerting without rescanning historical shipments.',
      'Links graph algorithms and dimensional milestones in real-world Supply Chain systems.',
    ],
  },
  {
    domainId: 'telecom-network',
    phaseId: 'phase-3',
    title: 'Telecom 5G Tower Telemetry & CDR Mediation',
    storyline:
      'Mediate dense cell-tower packet streams using SQL consecutive outage islands, Python heap merges, network topology models, and distributed streaming backpressure.',
    keywords: ['network', 'packet', 'latency', 'tower', 'consecutive', 'log', 'stream', 'merge k', 'bandwidth'],
    stepRoles: [
      'Detect consecutive tower drop streaks using Gaps & Islands SQL windows.',
      'Merge K sorted network partition logs cleanly using heaps & iterators in Python.',
      'Model CDR call legs, subscriber plans, and cell-site topology dimensions cleanly.',
      'Engineer fault-tolerant Kafka/Dataflow telemetry ingestion with DLQ replay and backpressure.',
    ],
    stepBridges: [
      'SQL gap-and-island detection defines how Python log mergers preserve monotonic event order per tower.',
      'K-way sorted streams feed cleanly into partitioned CDR billing fact tables without late duplicate inflation.',
      'Cell-site partitions anchor high-throughput Spark/Dataflow window aggregations.',
      'Bridges packet-level debugging with telco-grade streaming architecture.',
    ],
  },
  {
    domainId: 'energy-smart-grids',
    phaseId: 'phase-3',
    title: 'Smart-Grid Meter Intervals & Load Forecasting',
    storyline:
      'Handle 15-minute utility intervals from SQL rolling kWh frames and Python rate limiters to time-series gap-filled schemas and substation telemetry lakes.',
    keywords: ['rolling', 'moving', 'average', 'interval', 'window', 'time', 'grid', 'metric', 'gap'],
    stepRoles: [
      'Compute rolling 7-day load averages and gap-filled intervals cleanly in SQL.',
      'Smooth bursts and aggregate sliding time-window meter readings in Python.',
      'Design partitioned interval-telemetry facts paired with substation reference dimensions.',
      'Architect scalable time-series ingestion with watermarks and late-meter corrections.',
    ],
    stepBridges: [
      'SQL RANGE/ROWS frame distinctions carry over into exact window-bucket boundaries in Python.',
      'Python time-bucket buffers ensure missing meter heartbeats emit explicit zero/null slots in the Data Model.',
      'Date+substation partitioning eliminates full table scans in downstream PySpark grid forecasting.',
      'Completes utility telemetry mastery from time-series SQL to grid-scale streaming.',
    ],
  },
  {
    domainId: 'gaming-interactive',
    phaseId: 'phase-4',
    title: 'Live-Ops Gaming Leaderboards & Economy Telemetry',
    storyline:
      'Power live matchmaking and leaderboards from SQL DENSE_RANK ties and Python Top-K heaps into player economy models and low-latency Feature Stores.',
    keywords: ['rank', 'score', 'top', 'player', 'game', 'streak', 'tie', 'heap', 'leaderboard'],
    stepRoles: [
      'Compute tied rankings, win streaks, and seasonal retention cohorts in SQL.',
      'Maintain live Top-K leaderboards and matchmaking pairs using Heaps & Hash Maps in Python.',
      'Model player inventory economy sinks/faucets and match outcome star schemas.',
      'Design online/offline ML Feature Stores and low-latency telemetry pipelines.',
    ],
    stepBridges: [
      'SQL DENSE_RANK tie semantics mirror the tie-breaking comparator built into Python Top-K heaps.',
      'Python matchmaking pairs define the exact match_player grain for the Gaming Data Model.',
      'Low-latency match events synchronize cleanly between Redis online stores and BigQuery offline features.',
      'Connects classic DSA Top-K structures directly to Gaming production data stacks.',
    ],
  },
  {
    domainId: 'travel-aviation',
    phaseId: 'phase-4',
    title: 'Aviation Itineraries, Dynamic Pricing & Loyalty',
    storyline:
      'Solve multi-leg travel puzzles from SQL self-join routes and Python shortest-path traversals to PNR star schemas and multi-region warehouse syncing.',
    keywords: ['flight', 'route', 'seat', 'hotel', 'booking', 'city', 'path', 'bfs', 'self join', 'airport'],
    stepRoles: [
      'Query multi-leg connections, occupancy utilization, and cancellations in SQL.',
      'Traverse flight connection graphs and optimize seat intervals cleanly in Python & DSA.',
      'Design PNR itinerary schemas tracking leg-level vs booking-level grain cleanly.',
      'Architect multi-region incremental warehouse replication for global booking portals.',
    ],
    stepBridges: [
      'SQL self-join leg filters highlight why Python BFS/shortest-path prevents cyclic multi-hop loops.',
      'Validated itinerary paths establish clean parent-child keys in the PNR Data Model.',
      'Global booking dimensions support multi-region BigQuery/Snowflake analytics without cross-region joins.',
      'Unites graph traversal algorithms with real-world Travel data platforms.',
    ],
  },
  {
    domainId: 'saas-observability',
    phaseId: 'phase-4',
    title: 'Cloud Observability, Slot FinOps & Hybrid RAG',
    storyline:
      'Engineer the modern DataOps & AI stack from SQL telemetry queries and Python tree/span walkers through tenant usage models to Vertex AI Hybrid RAG.',
    keywords: ['bigquery', 'snowflake', 'log', 'trace', 'slot', 'dbt', 'airflow', 'rag', 'vector', 'tenant'],
    stepRoles: [
      'Analyze query slot burn rates, tenant p99 latency, and error budgets in SQL.',
      'Parse distributed trace trees/DAG spans and optimize ingestion queues in Python.',
      'Design multi-tenant FinOps usage models with clustering and incremental pruning.',
      'Architect multi-tenant Hybrid RAG & BigQuery/Dataflow observability platforms.',
    ],
    stepBridges: [
      'SQL slot-usage aggregations pinpoint skewed tenants that Python trace-walkers isolate down to the span.',
      'Tenant trace hierarchies inform clustering keys and tenant_id isolation in the Warehouse Model.',
      'Tenant metadata keys enforce strict RBAC pre-filtering inside Hybrid RAG and Spark pipelines.',
      'Brings observability, FinOps, and enterprise AI governance together in one cohesive arc.',
    ],
  },
  {
    domainId: 'social-creator',
    phaseId: 'phase-4',
    title: 'Creator Economy Graphs, Feeds & Payout Ledgers',
    storyline:
      'Build creator platforms from SQL engagement ratios and Python follower graphs to conformed creator payout models and viral spike ingestion.',
    keywords: ['user', 'follow', 'friend', 'post', 'like', 'comment', 'creator', 'viral', 'graph', 'ratio'],
    stepRoles: [
      'Calculate viral engagement rates and handle zero-impression division safely in SQL.',
      'Traverse follower/influence graphs and sliding viral counters cleanly in Python.',
      'Model creator payout ledgers, engagement facts, and trust-moderation flags cleanly.',
      'Mitigate celebrity hot-key skew in Spark/Streaming viral feed pipelines.',
    ],
    stepBridges: [
      'SQL NULLIF engagement math exposes skewed celebrity posts that Python graph traversals must bound.',
      'Bounded fan-out traversals prevent memory blowups before aggregating creator payout ledgers.',
      'Skew-salted creator_id partitioning protects downstream PySpark payout jobs from OOM stragglers.',
      'Connects social graph behavior directly to distributed skew salting.',
    ],
  },
  {
    domainId: 'insurance-actuarial',
    phaseId: 'phase-5',
    title: 'Insurance Policy Endorsements & Actuarial Risk',
    storyline:
      'Master bi-temporal policy modeling from SQL active-coverage joins and Python interval overlaps into actuarial reserve models and Lakehouse ACID merges.',
    keywords: ['policy', 'claim', 'risk', 'active', 'date', 'overlap', 'merge', 'scd', 'valid', 'coverage'],
    stepRoles: [
      'Join claims to active policy coverage periods safely across boundary dates in SQL.',
      'Detect overlapping endorsement coverage windows and duplicate claims in Python.',
      'Architect bi-temporal policy & actuarial reserve models supporting retroactive restatements.',
      'Implement Delta/Iceberg ACID MERGE pipelines guaranteeing idempotent claims backfills.',
    ],
    stepBridges: [
      'SQL validity range joins show how retroactive policy endorsements create overlapping coverage edges.',
      'Python interval sweeps verify zero coverage overlaps before writing into bi-temporal SCD2 tables.',
      'Bi-temporal effective keys enable atomic Delta/Iceberg MERGE restatements without full table rewrites.',
      'Completes Staff-level temporal modeling for Insurance & Risk.',
    ],
  },
  {
    domainId: 'edtech-learning',
    phaseId: 'phase-5',
    title: 'EdTech Mastery Cohorts & Personalized Learning',
    storyline:
      'Track learner progression from SQL streak analytics and Python prerequisite DAG checks to assessment models and streaming quiz telemetry.',
    keywords: ['student', 'course', 'exam', 'department', 'score', 'streak', 'prerequisite', 'dag', 'cohort'],
    stepRoles: [
      'Compute learner completion streaks, percentiles, and zero-submission cohorts in SQL.',
      'Verify curriculum prerequisite DAGs for cycles and study ordering in Python.',
      'Design enrollment, module, and assessment-attempt fact tables cleanly.',
      'Scale real-time quiz telemetry and adaptive recommendation pipelines.',
    ],
    stepBridges: [
      'SQL cohort gaps reveal students blocked by missing prerequisite completions verified in Python DAGs.',
      'Topological module levels define hierarchy attributes inside the EdTech Curriculum Dimension.',
      'Clean attempt facts power streaming mastery updates and personalized ranking models.',
      'Unites analytical cohorts, graph prerequisites, and streaming learner feedback.',
    ],
  },
  {
    domainId: 'manufacturing-iot',
    phaseId: 'phase-5',
    title: 'Industrial IoT Sensor Telemetry & Defect Yield',
    storyline:
      'Capture factory-floor signals from SQL anomaly alerts and Python malformed JSON recovery to equipment telemetry models and predictive maintenance.',
    keywords: ['sensor', 'machine', 'defect', 'temperature', 'batch', 'anomaly', 'json', 'outlier', 'iot'],
    stepRoles: [
      'Flag consecutive temperature spikes and lot defect yields cleanly in SQL.',
      'Parse noisy PLC telemetry streams with backpressure and schema tolerance in Python.',
      'Model factory lot, equipment hierarchy, and high-frequency sensor telemetry tables.',
      'Architect predictive maintenance streaming alerts with late-arriving sensor watermarks.',
    ],
    stepBridges: [
      'SQL defect-threshold spikes identify noisy sensor lots that Python DLQ parsers must normalize.',
      'Schema-tolerant Python parsers isolate corrupt frames without halting live factory telemetry ingestion.',
      'Equipment hierarchy partitions let PySpark & streaming jobs compute rolling maintenance alerts cleanly.',
      'Closes the 18-domain curriculum with Industrial IoT resilience.',
    ],
  },
];

function scoreQuestionForSeed(q: Question, keywords: string[], domainId: string): number {
  let score = 0;
  if (q.industryDomain === domainId) score += 25;
  const hay = `${q.title} ${q.concept} ${q.prompt} ${q.tags.join(' ')}`.toLowerCase();
  for (const kw of keywords) {
    if (hay.includes(kw)) score += 6;
  }
  if (q.language === 'sql' || q.trackId === 'sql' || q.trackId === 'modeling') {
    score += 1;
  }
  return score;
}

function pickUniqueQuestion(
  pool: Question[],
  usedIds: Set<string>,
  keywords: string[],
  domainId: string
): Question {
  const available = pool.filter((q) => !usedIds.has(q.id));
  const candidates = available.length > 0 ? available : pool;
  let best = candidates[0];
  let bestScore = -1;

  for (const q of candidates) {
    const sc = scoreQuestionForSeed(q, keywords, domainId);
    if (sc > bestScore) {
      bestScore = sc;
      best = q;
    }
  }
  usedIds.add(best.id);
  return best;
}

const buildAllProjectArcs = (): ProjectArc[] => {
  const domainMap = new Map(INDUSTRY_DOMAINS.map((d) => [d.id, d]));

  const sqlPool: Question[] = [
    ...(QUESTIONS_BY_TRACK.sql || []),
    ...(QUESTIONS_BY_TRACK['leetcode-sql'] || []),
    ...(QUESTIONS_BY_TRACK['neetcode-sql'] || []),
  ];
  const pythonDsaPool: Question[] = [
    ...(QUESTIONS_BY_TRACK.python || []),
    ...(QUESTIONS_BY_TRACK.leetneet || []),
    ...(QUESTIONS_BY_TRACK.dsa || []),
  ];
  const modelingPool: Question[] = [
    ...(QUESTIONS_BY_TRACK.modeling || []),
    ...(QUESTIONS_BY_TRACK.snowflake || []),
  ];
  const scalePool: Question[] = [
    ...(QUESTIONS_BY_TRACK.geospatial || []),
    ...(QUESTIONS_BY_TRACK.sysdesign || []),
    ...(QUESTIONS_BY_TRACK.pyspark || []),
    ...(QUESTIONS_BY_TRACK.databricks || []),
    ...(QUESTIONS_BY_TRACK.cloud || []),
    ...(QUESTIONS_BY_TRACK.genai || []),
    ...(QUESTIONS_BY_TRACK.mlfeatures || []),
    ...(QUESTIONS_BY_TRACK.dataops || []),
  ];

  const usedIds = new Set<string>();

  return ARC_SEEDS.map((seed, index) => {
    const domain = domainMap.get(seed.domainId) || INDUSTRY_DOMAINS[index % INDUSTRY_DOMAINS.length];

    const q1 = pickUniqueQuestion(sqlPool, usedIds, seed.keywords, domain.id);
    const q2 = pickUniqueQuestion(pythonDsaPool, usedIds, seed.keywords, domain.id);
    const q3 = pickUniqueQuestion(modelingPool, usedIds, seed.keywords, domain.id);
    const q4 = pickUniqueQuestion(scalePool, usedIds, seed.keywords, domain.id);

    const steps: [ProjectArcStep, ProjectArcStep, ProjectArcStep, ProjectArcStep] = [
      {
        stepNumber: 1,
        discipline: 'SQL',
        shortTag: 'SQL',
        question: q1,
        roleInArc: seed.stepRoles[0],
        feedsNext: seed.stepBridges[0],
      },
      {
        stepNumber: 2,
        discipline: 'Python & DSA',
        shortTag: 'Python/DSA',
        question: q2,
        roleInArc: seed.stepRoles[1],
        feedsNext: seed.stepBridges[1],
      },
      {
        stepNumber: 3,
        discipline: 'Data Modeling',
        shortTag: 'Modeling',
        question: q3,
        roleInArc: seed.stepRoles[2],
        feedsNext: seed.stepBridges[2],
      },
      {
        stepNumber: 4,
        discipline: 'PySpark / System Design',
        shortTag: 'PySpark/Sys',
        question: q4,
        roleInArc: seed.stepRoles[3],
        feedsNext: seed.stepBridges[3],
      },
    ];

    return {
      id: `arc-${String(index + 1).padStart(2, '0')}-${domain.id}`,
      arcNumber: index + 1,
      phaseId: seed.phaseId,
      domain,
      title: seed.title,
      storyline: seed.storyline,
      steps,
    };
  });
};

export const PROJECT_ARCS: ProjectArc[] = buildAllProjectArcs();

const ARC_BY_DOMAIN_ID = new Map(PROJECT_ARCS.map((arc) => [arc.domain.id, arc]));
const ANCHOR_BY_QUESTION_ID = new Map<
  string,
  { arc: ProjectArc; stepIndex: 0 | 1 | 2 | 3 }
>();

for (const arc of PROJECT_ARCS) {
  arc.steps.forEach((step, idx) => {
    ANCHOR_BY_QUESTION_ID.set(step.question.id, {
      arc,
      stepIndex: idx as 0 | 1 | 2 | 3,
    });
  });
}

export function inferDisciplineStepIndex(q: Question): 0 | 1 | 2 | 3 {
  if (
    q.trackId === 'sql' ||
    q.trackId === 'leetcode-sql' ||
    q.trackId === 'neetcode-sql' ||
    q.language === 'sql'
  ) {
    return 0;
  }
  if (
    q.trackId === 'python' ||
    q.trackId === 'dsa' ||
    q.trackId === 'leetneet' ||
    q.language === 'python'
  ) {
    return 1;
  }
  if (
    q.trackId === 'modeling' ||
    q.trackId === 'snowflake' ||
    q.workspaceType === 'modeling'
  ) {
    return 2;
  }
  return 3;
}

export function resolveQuestionProjectArc(q: Question): ResolvedQuestionArcContext {
  const exact = ANCHOR_BY_QUESTION_ID.get(q.id);
  if (exact) {
    const { arc, stepIndex } = exact;
    const activeStep = arc.steps[stepIndex];
    const nextStep = stepIndex < 3 ? arc.steps[stepIndex + 1] : null;
    const bridgeExplanation = nextStep
      ? stripRawMarkdown(
          `${activeStep.feedsNext} Next in ${arc.domain.shortLabel}: Step ${nextStep.stepNumber} (${nextStep.discipline}) — ${nextStep.question.title}.`
        )
      : stripRawMarkdown(
          `${activeStep.feedsNext} You can also revisit Step 1 (${arc.steps[0].question.title}) or explore another domain Project Arc.`
        );
    return {
      arc,
      activeStepIndex: stepIndex,
      activeStep,
      nextStep,
      steps: arc.steps,
      isExactAnchorQuestion: true,
      bridgeExplanation,
    };
  }

  const { domain } = resolveQuestionDomainAndFormat(q);
  const arc = ARC_BY_DOMAIN_ID.get(domain.id) || PROJECT_ARCS[0];
  const stepIndex = inferDisciplineStepIndex(q);
  const baseStep = arc.steps[stepIndex];

  const mappedSteps: [ProjectArcStep, ProjectArcStep, ProjectArcStep, ProjectArcStep] = [
    arc.steps[0],
    arc.steps[1],
    arc.steps[2],
    arc.steps[3],
  ];
  mappedSteps[stepIndex] = {
    ...baseStep,
    question: q,
  };

  const activeStep = mappedSteps[stepIndex];
  const nextStep = stepIndex < 3 ? mappedSteps[stepIndex + 1] : null;

  const bridgeExplanation = nextStep
    ? stripRawMarkdown(
        `${activeStep.feedsNext} Apply what you built in ${q.title} directly into Step ${nextStep.stepNumber} (${nextStep.discipline}): ${nextStep.question.title}.`
      )
    : stripRawMarkdown(
        `${activeStep.feedsNext} This problem sits at the Capstone architecture tier of the ${arc.domain.shortLabel} arc.`
      );

  return {
    arc,
    activeStepIndex: stepIndex,
    activeStep,
    nextStep,
    steps: mappedSteps,
    isExactAnchorQuestion: false,
    bridgeExplanation,
  };
}

export function getAllArcQuestionIds(): Set<string> {
  return new Set(ANCHOR_BY_QUESTION_ID.keys());
}

// Keep unused ALL_QUESTIONS reference clean if needed by bundlers
export const TOTAL_ARC_COUNT = PROJECT_ARCS.length;
export const TOTAL_PLATFORM_QUESTIONS = ALL_QUESTIONS.length;
