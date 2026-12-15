import { TrackId } from '../types/platform';

export type StudyPlanHorizon = 30 | 60 | 90;

export type StudyPlanCategory =
  | 'sql'
  | 'python-dsa'
  | 'modeling'
  | 'sysdesign'
  | 'cloud-ai'
  | 'mcqs'
  | 'mocks';

export interface StudyPlanTask {
  id: string;
  horizon: StudyPlanHorizon;
  phaseId: UnifiedStudyPhaseId;
  phase: string;
  dayWindow: string;
  title: string;
  category: StudyPlanCategory;
  targetTrackId: TrackId;
  actionType: 'track' | 'leetneet' | 'role-mcqs' | 'mocks' | 'career-tracks' | 'companywise';
  recommendedDrills: number;
  summary: string;
}

export type UnifiedStudyPhaseId = 'phase-1' | 'phase-2' | 'phase-3' | 'phase-4' | 'phase-5';

export interface UnifiedStudyPhase {
  id: UnifiedStudyPhaseId;
  phaseNumber: number;
  title: string;
  weekLabelByHorizon: Record<StudyPlanHorizon, string>;
  paceWindowByHorizon: Record<StudyPlanHorizon, string>;
  foundationBanner: {
    beginsWith: string;
    whyItUnlocksNext: string;
    difficultyProgression: string;
    anchorTopics: string[];
  };
  domainIds: string[];
}

export const UNIFIED_STUDY_PHASES: UnifiedStudyPhase[] = [
  {
    id: 'phase-1',
    phaseNumber: 1,
    title: 'Phase 1 · Core Pipeline Foundations (Commerce, Grocery, Media & Mobility)',
    weekLabelByHorizon: {
      30: 'Week 1 (Fast Track)',
      60: 'Weeks 1–2 (Balanced Build)',
      90: 'Weeks 1–3 (Deep Mastery)',
    },
    paceWindowByHorizon: {
      30: 'Days 1–6',
      60: 'Days 1–12',
      90: 'Days 1–18',
    },
    foundationBanner: {
      beginsWith:
        'SQL Grain & Window Frames, NULL/COALESCE Safety, Python Lazy Iterators, Hashing & Intervals, Star Schema Fact/Dim Boundaries, and S2/H3 Spatial Basics',
      whyItUnlocksNext:
        'Every distributed PySpark job, Star Schema table, and H3 surge pipeline fails silently if output grain, NULL denominators, or deduplication keys are wrong first.',
      difficultyProgression: 'Foundational → Intermediate → Staff/Hard',
      anchorTopics: [
        'ROW_NUMBER & QUALIFY',
        'LEFT JOIN + COALESCE(0)',
        'O(1) Memory Python Generators',
        'Kimball Star Schema Grain',
        'S2 & H3 Spatial Indexing',
      ],
    },
    domainIds: ['mobility-spatial', 'supermarket-grocery', 'movies-media', 'retail-ecommerce'],
  },
  {
    id: 'phase-2',
    phaseNumber: 2,
    title: 'Phase 2 · Financial Precision, Identity & AdTech Streams',
    weekLabelByHorizon: {
      30: 'Week 2 (Fast Track)',
      60: 'Weeks 3–4 (Balanced Build)',
      90: 'Weeks 4–5 (Deep Mastery)',
    },
    paceWindowByHorizon: {
      30: 'Days 7–12',
      60: 'Days 13–24',
      90: 'Days 19–36',
    },
    foundationBanner: {
      beginsWith:
        'SCD Type 2 Point-in-Time Validity Joins, Idempotent CDC MERGE, Thread-Safe Sliding Window Buffers, and Multi-Touch Attribution Bridges',
      whyItUnlocksNext:
        'Banking ledgers, VIP golden records, and 1M QPS AdTech funnels demand strict temporal correctness and zero double-counting before distributed scaling.',
      difficultyProgression: 'Foundational → Intermediate → Staff/Hard',
      anchorTopics: [
        'SCD Type 2 BETWEEN effective_from/to',
        'Sliding-Window Rate Limiters',
        'Double-Entry Ledger Invariants',
        'Click Stream Deduplication',
      ],
    },
    domainIds: ['banking-fintech', 'luxury-brands', 'adtech-marketing'],
  },
  {
    id: 'phase-3',
    phaseNumber: 3,
    title: 'Phase 3 · Streaming Telemetry, Networks & Regulated Pipelines',
    weekLabelByHorizon: {
      30: 'Week 3 (Fast Track)',
      60: 'Weeks 5–6 (Balanced Build)',
      90: 'Weeks 6–8 (Deep Mastery)',
    },
    paceWindowByHorizon: {
      30: 'Days 13–18',
      60: 'Days 25–36',
      90: 'Days 37–54',
    },
    foundationBanner: {
      beginsWith:
        'Gaps & Islands Sessionization, K-Way Sorted Merges & DAG Topological Ordering, Accumulating Snapshots, Watermarks/DLQs, and HIPAA Masking',
      whyItUnlocksNext:
        'Real-world Freight, 5G Telecom, Smart-Grid, and Clinical pipelines combine out-of-order telemetry with strict SLA and privacy contracts.',
      difficultyProgression: 'Foundational → Intermediate → Staff/Hard',
      anchorTopics: [
        'Gaps & Islands Streaks',
        'Topological DAG Ordering',
        'K-Way Heap Merge',
        'Event-Time Watermarks & DLQ',
        'Accumulating Snapshots',
      ],
    },
    domainIds: [
      'healthcare-genomics',
      'logistics-supply-chain',
      'telecom-network',
      'energy-smart-grids',
    ],
  },
  {
    id: 'phase-4',
    phaseNumber: 4,
    title: 'Phase 4 · High-Scale Platforms, Graphs, FinOps & Hybrid RAG',
    weekLabelByHorizon: {
      30: 'Week 4 · Part A (Fast Track)',
      60: 'Weeks 7 (Balanced Build)',
      90: 'Weeks 9–10 (Deep Mastery)',
    },
    paceWindowByHorizon: {
      30: 'Days 19–24',
      60: 'Days 37–48',
      90: 'Days 55–72',
    },
    foundationBanner: {
      beginsWith:
        'DENSE_RANK & Top-K Heaps, Graph BFS Shortest Path, PySpark Dynamic Skew Salting, BigQuery/Snowflake Clustering, and ACL-Enforced Hybrid RAG',
      whyItUnlocksNext:
        'Senior and Staff loops test how you eliminate hot-key stragglers, control warehouse scan cost, and bridge online Feature Stores with Vector RAG.',
      difficultyProgression: 'Foundational → Intermediate → Staff/Hard',
      anchorTopics: [
        'Top-K Heaps & DENSE_RANK',
        'Two-Stage Key Salting',
        'Multi-Tenant Clustering',
        'Feast Online/Offline Parity',
        'Vertex AI Hybrid RAG',
      ],
    },
    domainIds: ['gaming-interactive', 'travel-aviation', 'saas-observability', 'social-creator'],
  },
  {
    id: 'phase-5',
    phaseNumber: 5,
    title: 'Phase 5 · Bi-Temporal Risk, Curriculum DAGs, Industrial IoT & Google Mock Calibration',
    weekLabelByHorizon: {
      30: 'Week 4 · Part B (Fast Track)',
      60: 'Week 8 (Balanced Build)',
      90: 'Weeks 11–12 (Deep Mastery)',
    },
    paceWindowByHorizon: {
      30: 'Days 25–30',
      60: 'Days 49–60',
      90: 'Days 73–90',
    },
    foundationBanner: {
      beginsWith:
        'Bi-Temporal Interval Overlaps, Delta/Iceberg ACID MERGE, Schema-Tolerant IoT DLQ Parsers, 200 Role MCQs & Timed 45-Min Mocks',
      whyItUnlocksNext:
        'Consolidates every prior SQL, Python, Modeling, and Architecture skill under real Google interview time constraints and staff follow-up probes.',
      difficultyProgression: 'Foundational → Intermediate → Staff/Hard',
      anchorTopics: [
        'Bi-Temporal Coverage Joins',
        'Delta ACID _delta_log',
        'IoT Noise Quarantine',
        '200 Role MCQs & CARL Loops',
      ],
    },
    domainIds: ['insurance-actuarial', 'edtech-learning', 'manufacturing-iot'],
  },
];

export const STUDY_PLAN_CATEGORIES: Array<{
  id: StudyPlanCategory;
  label: string;
}> = [
  { id: 'sql', label: 'SQL' },
  { id: 'python-dsa', label: 'Python & DSA' },
  { id: 'modeling', label: 'Data Modelling' },
  { id: 'sysdesign', label: 'System Design' },
  { id: 'cloud-ai', label: 'Cloud & AI' },
  { id: 'mcqs', label: 'Role MCQs' },
  { id: 'mocks', label: 'Mocks' },
];

interface UnifiedMilestoneBlueprint {
  slug: string;
  phaseId: UnifiedStudyPhaseId;
  title: string;
  category: StudyPlanCategory;
  targetTrackId: TrackId;
  actionType: StudyPlanTask['actionType'];
  drillsByHorizon: Record<StudyPlanHorizon, number>;
  dayOffsetRangeByHorizon: Record<StudyPlanHorizon, string>;
  summary: string;
}

const UNIFIED_MILESTONES: UnifiedMilestoneBlueprint[] = [
  {
    slug: 'p1-sql-py',
    phaseId: 'phase-1',
    title: 'Phase 1 · SQL Grain, Python Iterators & Mobility/Retail Arcs',
    category: 'sql',
    targetTrackId: 'sql',
    actionType: 'track',
    drillsByHorizon: { 30: 14, 60: 26, 90: 42 },
    dayOffsetRangeByHorizon: { 30: 'Days 1–3', 60: 'Days 1–6', 90: 'Days 1–9' },
    summary:
      'Anchor SQL windows, COALESCE zero-safety, and Python lazy generators across Mobility, Grocery, Media & Commerce.',
  },
  {
    slug: 'p1-mod-geo',
    phaseId: 'phase-1',
    title: 'Phase 1 · Star Schema Grain & S2/H3 Spatial Surge Engines',
    category: 'modeling',
    targetTrackId: 'geospatial',
    actionType: 'track',
    drillsByHorizon: { 30: 10, 60: 18, 90: 28 },
    dayOffsetRangeByHorizon: { 30: 'Days 4–6', 60: 'Days 7–12', 90: 'Days 10–18' },
    summary:
      'Connect cleaned SQL & Python inputs directly into Kimball Star Schemas and S2/H3 hexagonal spatial partitioning.',
  },
  {
    slug: 'p2-scd-fraud',
    phaseId: 'phase-2',
    title: 'Phase 2 · SCD2 Validity, Sliding Buffers & FinTech/Luxury Arcs',
    category: 'python-dsa',
    targetTrackId: 'leetneet',
    actionType: 'leetneet',
    drillsByHorizon: { 30: 12, 60: 22, 90: 36 },
    dayOffsetRangeByHorizon: { 30: 'Days 7–9', 60: 'Days 13–18', 90: 'Days 19–27' },
    summary:
      'Bridge point-in-time SQL validity intervals with Python sliding-window rate limiters and VIP entity matching.',
  },
  {
    slug: 'p2-ledger-adtech',
    phaseId: 'phase-2',
    title: 'Phase 2 · Double-Entry Ledgers & 1M QPS AdTech Attribution',
    category: 'sysdesign',
    targetTrackId: 'sysdesign',
    actionType: 'track',
    drillsByHorizon: { 30: 8, 60: 16, 90: 24 },
    dayOffsetRangeByHorizon: { 30: 'Days 10–12', 60: 'Days 19–24', 90: 'Days 28–36' },
    summary:
      'Design attribution bridges, zero-loss financial migrations, and real-time click fraud pipelines.',
  },
  {
    slug: 'p3-telemetry-dag',
    phaseId: 'phase-3',
    title: 'Phase 3 · Gaps & Islands, DAG Sort & Healthcare/Freight Arcs',
    category: 'python-dsa',
    targetTrackId: 'python',
    actionType: 'track',
    drillsByHorizon: { 30: 12, 60: 24, 90: 38 },
    dayOffsetRangeByHorizon: { 30: 'Days 13–15', 60: 'Days 25–30', 90: 'Days 37–45' },
    summary:
      'Combine Gaps & Islands SQL with Python FHIR validators, K-way heap merges, and freight routing DAGs.',
  },
  {
    slug: 'p3-watermarks-mask',
    phaseId: 'phase-3',
    title: 'Phase 3 · Streaming Watermarks, DLQ Replay & HIPAA Governance',
    category: 'cloud-ai',
    targetTrackId: 'dataops',
    actionType: 'track',
    drillsByHorizon: { 30: 10, 60: 18, 90: 30 },
    dayOffsetRangeByHorizon: { 30: 'Days 16–18', 60: 'Days 31–36', 90: 'Days 46–54' },
    summary:
      'Harden Telecom, Smart-Grid & Clinical pipelines with dbt insert_overwrite, Airflow expand, and column masking.',
  },
  {
    slug: 'p4-skew-finops',
    phaseId: 'phase-4',
    title: 'Phase 4 · PySpark Skew Salting, Top-K & Gaming/Travel Arcs',
    category: 'sysdesign',
    targetTrackId: 'pyspark',
    actionType: 'track',
    drillsByHorizon: { 30: 12, 60: 22, 90: 36 },
    dayOffsetRangeByHorizon: { 30: 'Days 19–21', 60: 'Days 37–42', 90: 'Days 55–63' },
    summary:
      'Pair DENSE_RANK & Top-K Heaps with PySpark dynamic salting, Snowflake clustering, and social creator skew defense.',
  },
  {
    slug: 'p4-rag-cloud',
    phaseId: 'phase-4',
    title: 'Phase 4 · Multi-Tenant Hybrid RAG, Feature Stores & Cloud Parity',
    category: 'cloud-ai',
    targetTrackId: 'genai',
    actionType: 'track',
    drillsByHorizon: { 30: 10, 60: 20, 90: 32 },
    dayOffsetRangeByHorizon: { 30: 'Days 22–24', 60: 'Days 43–48', 90: 'Days 64–72' },
    summary:
      'Architect Vertex AI Hybrid RAG with ACL pre-filtering alongside online/offline ML Feature Stores.',
  },
  {
    slug: 'p5-bitemporal-mcqs',
    phaseId: 'phase-5',
    title: 'Phase 5 · Bi-Temporal Risk, IoT DLQs & 200 Google Role MCQs',
    category: 'mcqs',
    targetTrackId: 'concepts',
    actionType: 'role-mcqs',
    drillsByHorizon: { 30: 50, 60: 100, 90: 160 },
    dayOffsetRangeByHorizon: { 30: 'Days 25–27', 60: 'Days 49–54', 90: 'Days 73–82' },
    summary:
      'Complete Insurance, EdTech & Manufacturing IoT arcs plus 200 scenario MCQs across Google DE & Cloud Data/AI.',
  },
  {
    slug: 'p5-mocks-carl',
    phaseId: 'phase-5',
    title: 'Phase 5 · 16-Stage Audit, Timed 45-Min Mocks & CARL Loops',
    category: 'mocks',
    targetTrackId: 'behavioral',
    actionType: 'mocks',
    drillsByHorizon: { 30: 4, 60: 6, 90: 10 },
    dayOffsetRangeByHorizon: { 30: 'Days 28–30', 60: 'Days 55–60', 90: 'Days 83–90' },
    summary:
      'Run timed mock interviews, clear SM-2 Mistake Vault cards, and refine Staff-level Googleyness CARL stories.',
  },
];

const PHASE_LOOKUP = new Map(UNIFIED_STUDY_PHASES.map((p) => [p.id, p]));

export const STUDY_PLAN_TASKS: StudyPlanTask[] = ([30, 60, 90] as StudyPlanHorizon[]).flatMap(
  (horizon) =>
    UNIFIED_MILESTONES.map((m, idx) => {
      const phaseObj = PHASE_LOOKUP.get(m.phaseId)!;
      const prefix = horizon === 30 ? 'sp30' : horizon === 60 ? 'sp60' : 'sp90';
      return {
        id: `${prefix}-${String(idx + 1).padStart(2, '0')}`,
        horizon,
        phaseId: m.phaseId,
        phase: `${phaseObj.weekLabelByHorizon[horizon]} · ${phaseObj.title.replace(/^Phase \d+ · /, '')}`,
        dayWindow: m.dayOffsetRangeByHorizon[horizon],
        title: m.title,
        category: m.category,
        targetTrackId: m.targetTrackId,
        actionType: m.actionType,
        recommendedDrills: m.drillsByHorizon[horizon],
        summary: m.summary,
      };
    })
);
