import {
  Difficulty,
  Question,
  StudyConfidenceTag,
  TrackId,
  UserProgressState,
} from '../types/platform';
import { ALL_QUESTIONS } from './questions';
import { TRACKS } from './tracks';

export type CompanyId = 'google';

export type CompanyRoleId = 'data-engineer' | 'cloud-engineer-data-ai';

export type CompanySectionId =
  | 'all'
  | 'sql'
  | 'data-modelling'
  | 'coding'
  | 'dsa'
  | 'role-related'
  | 'system-design'
  | 'behavioral'
  | '100-mcqs';

export interface RoleRelatedSubjectMeta {
  id: string;
  label: string;
  shortLabel: string;
  description: string;
}

export interface CompanySectionMeta {
  id: CompanySectionId;
  label: string;
  shortLabel: string;
  description: string;
  isCoreTechnicalSection: boolean;
}

export interface CompanyInterviewRound {
  id: string;
  order: number;
  title: string;
  shortLabel: string;
  duration: string;
  focus: string;
  sectionsCovered: Exclude<CompanySectionId, 'all'>[];
  signals: string[];
}

export interface CompanyRoleSpec {
  id: CompanyRoleId;
  companyId: CompanyId;
  title: string;
  shortTitle: string;
  targetLevels: string;
  tagline: string;
  rounds: CompanyInterviewRound[];
}

export interface CompanyWiseFilterState {
  searchQuery: string;
  selectedDiffs: Difficulty[];
  statusFilter: 'all' | 'unsolved' | 'solved';
  confidenceFilter: 'ALL' | StudyConfidenceTag;
  page: number;
}

export interface CompanyWiseQuestionEntry {
  question: Question;
  listIndex: number;
  sectionId: Exclude<CompanySectionId, 'all'>;
  sectionLabel: string;
  roundId: string;
  roundOrder: number;
  roundShortLabel: string;
  trackShortName: string;
  buildsOn?: {
    id: string;
    listIndex: number;
    title: string;
  };
}

export const COMPANY_SECTIONS: CompanySectionMeta[] = [
  {
    id: 'all',
    label: 'All Role Questions',
    shortLabel: 'All',
    description: 'Every real reported Google question mapped to this role.',
    isCoreTechnicalSection: false,
  },
  {
    id: 'sql',
    label: 'SQL',
    shortLabel: 'SQL',
    description: 'Analytical SQL, BigQuery/Dremel tuning, sessionization, LeetCode & NeetCode SQL.',
    isCoreTechnicalSection: true,
  },
  {
    id: 'data-modelling',
    label: 'Data Modelling',
    shortLabel: 'Data Modelling',
    description: 'Kimball star schemas, SCD Type 2, bi-temporal tables, bridge tables & nested schemas.',
    isCoreTechnicalSection: true,
  },
  {
    id: 'coding',
    label: 'Coding',
    shortLabel: 'Coding',
    description: 'Python pipeline engineering, generators, idempotent dedup & PySpark compute.',
    isCoreTechnicalSection: true,
  },
  {
    id: 'dsa',
    label: 'DSA',
    shortLabel: 'DSA',
    description: 'Google Data Structures & Algorithms plus LeetNeet overlapping interview problems.',
    isCoreTechnicalSection: true,
  },
  {
    id: 'role-related',
    label: 'Role Related',
    shortLabel: 'Role Related',
    description: 'Storage/compute concepts, DataOps/dbt/Composer, Lakehouse internals & ML Feature Stores.',
    isCoreTechnicalSection: true,
  },
  {
    id: 'system-design',
    label: 'System Design',
    shortLabel: 'System Design',
    description: 'GCP Dataflow/BigQuery architectures, streaming pipelines, Geospatial & Vertex AI RAG.',
    isCoreTechnicalSection: true,
  },
  {
    id: 'behavioral',
    label: 'Googleyness',
    shortLabel: 'Googleyness',
    description: 'Googleyness, navigating ambiguity, client consulting discovery & incident ownership.',
    isCoreTechnicalSection: false,
  },
  {
    id: '100-mcqs',
    label: '100 MCQs',
    shortLabel: '100 MCQs',
    description:
      'Role-aligned 100-MCQ practice bank (separate from real reported Google questions) with instant explanations and Voice Assist.',
    isCoreTechnicalSection: false,
  },
];

export const DE_ROLE_RELATED_SUBJECTS: RoleRelatedSubjectMeta[] = [
  {
    id: 'all',
    label: 'All Role Related',
    shortLabel: 'All Role Related',
    description: 'All reported Google Data Engineer Role-Related Knowledge (RRK) questions.',
  },
  {
    id: 'de-bigquery-storage',
    label: 'BigQuery & GCP Storage',
    shortLabel: 'BigQuery & GCP Storage',
    description:
      'BigQuery internals, partitioning/clustering, streaming buffer, batch vs. streaming inserts, external/federated tables, materialized views, GCS, Bigtable, Cloud SQL & IAM.',
  },
  {
    id: 'de-dataflow-spark-streaming',
    label: 'Dataflow, Spark & Streaming',
    shortLabel: 'Dataflow, Spark & Streaming',
    description:
      'Dataflow/Apache Beam, windowing, watermarks, allowed lateness, event/ingestion/processing time, PySpark/distributed compute & Pub/Sub.',
  },
  {
    id: 'de-dataops-governance',
    label: 'DataOps, Orchestration & Governance',
    shortLabel: 'DataOps, Orchestration & Governance',
    description:
      'Cloud Composer/Airflow, dbt/pipelines, Data Catalog, schema evolution & data quality/validation.',
  },
  {
    id: 'de-paradigms-warehousing',
    label: 'Data Paradigms & Warehousing',
    shortLabel: 'Data Paradigms & Warehousing',
    description:
      'OLAP/OLTP, lake/warehouse/lakehouse, batch vs. streaming & Lambda vs. Kappa.',
  },
];

export const CE_ROLE_RELATED_SUBJECTS: RoleRelatedSubjectMeta[] = [
  {
    id: 'all',
    label: 'All Role Related',
    shortLabel: 'All Role Related',
    description: 'All reported Google Cloud Engineer, Data and AI Role-Related Knowledge (RRK) questions.',
  },
  {
    id: 'ce-vertex-ml-lifecycle',
    label: 'Vertex AI & ML Lifecycle',
    shortLabel: 'Vertex AI & ML Lifecycle',
    description:
      'Vertex AI, TensorFlow/PyTorch/XGBoost, feature extraction/definition, feature & model monitoring & data validation.',
  },
  {
    id: 'ce-genai-rag-agents',
    label: 'GenAI, RAG & Agents',
    shortLabel: 'GenAI, RAG & Agents',
    description:
      'RAG architecture/planning, context/chunking/grounding & agent reliability.',
  },
  {
    id: 'ce-cloud-data-engines',
    label: 'Cloud Data & Distributed Engines',
    shortLabel: 'Cloud Data & Distributed Engines',
    description:
      'BigQuery, Dataflow/Beam, Spark/Hadoop/ETL/ELT & cloud migration/operations.',
  },
  {
    id: 'ce-ml-stats-foundations',
    label: 'ML & Stats Foundations',
    shortLabel: 'ML & Stats Foundations',
    description:
      'Core ML/statistics concepts, recommendation engines, distributed ML & real-time model explainability.',
  },
];

export function getRoleRelatedSubjects(roleId: CompanyRoleId): RoleRelatedSubjectMeta[] {
  return roleId === 'cloud-engineer-data-ai'
    ? CE_ROLE_RELATED_SUBJECTS
    : DE_ROLE_RELATED_SUBJECTS;
}

export function classifyRoleRelatedSubject(
  roleId: CompanyRoleId,
  q: Question
): string {
  const hay = `${q.id} ${q.title} ${q.concept} ${q.tags.join(' ')}`.toLowerCase();

  if (roleId === 'data-engineer') {
    // 1. DataOps, Orchestration & Governance
    if (
      q.trackId === 'dataops' &&
      !/bi engine|materialized view/.test(hay)
    ) {
      return 'de-dataops-governance';
    }
    if (
      /airflow|composer|dbt|catalog|governance|lineage|schema registry|schema evolution|ci\/cd|terraform|freshness|quarantine|data quality|sla|slo|pii|policy tag|masking|monitoring|alert|git|secrets|verification|audit|metering/.test(
        hay
      ) &&
      !/bigquery storage write|bi engine|materialized view/.test(hay)
    ) {
      return 'de-dataops-governance';
    }

    // 2. Dataflow, Spark & Streaming
    if (
      /dataflow|beam|watermark|window|lateness|event time|ingestion time|processing time|pub\/sub|pubsub|kafka|streaming|spark|pyspark|shuffle|skew|spill|photon|rocksdb|auto loader|stream offset|out-of-order|cdc|flush latency|side-input|broadcast/.test(
        hay
      )
    ) {
      return 'de-dataflow-spark-streaming';
    }

    // 3. BigQuery & GCP Storage
    if (
      /bigquery|gcs|bigtable|spanner|cloud sql|iam|oauth|key-pair|partition|cluster|materialized view|bi engine|federat|external|storage write|slot|parquet|page index|deterministic|result caching|fail-safe|zero-etl|clone|iceberg/.test(
        hay
      )
    ) {
      return 'de-bigquery-storage';
    }

    // 4. Data Paradigms & Warehousing
    return 'de-paradigms-warehousing';
  }

  // Cloud Engineer, Data and AI
  // 1. GenAI, RAG & Agents
  if (
    /rag|genai|llm|vector|embedding|quantization|reranking|cross-encoder|bi-encoder|cortex|ai_query|ai_summarize|fine_tune|faithfulness|multi-modal|sparse vector|agent|grounding|chunk/.test(
      hay
    ) &&
    !/two-tower/.test(hay)
  ) {
    return 'ce-genai-rag-agents';
  }

  // 2. ML & Stats Foundations
  if (
    /two-tower|recommendation|monotonic|missingness|null-indicator|dynamic ad floor|cross-entity|asof join|tick-level financial|candidate|cosine|similarity/.test(
      hay
    )
  ) {
    return 'ce-ml-stats-foundations';
  }

  // 3. Vertex AI & ML Lifecycle
  if (
    q.trackId === 'mlfeatures' ||
    /vertex|feature store|feature table|shadow scoring|tfrecord|webdataset|churn|fraud training|batch prediction|sync verification|model promotion/.test(
      hay
    )
  ) {
    return 'ce-vertex-ml-lifecycle';
  }

  // 4. Cloud Data & Distributed Engines
  return 'ce-cloud-data-engines';
}

export const GOOGLE_ROLES: CompanyRoleSpec[] = [
  {
    id: 'data-engineer',
    companyId: 'google',
    title: 'Data Engineer',
    shortTitle: 'Data Engineer',
    targetLevels: 'L3 – L6 · Core Data & Analytics',
    tagline:
      'End-to-end Google Data Engineering loop: SQL & dimensional modeling, Python/PySpark & DSA coding, distributed data system design, and Googleyness.',
    rounds: [
      {
        id: 'de-r1',
        order: 1,
        title: 'Recruiter Screen & Google Hiring Assessment (GHA)',
        shortLabel: 'R1 · Recruiter & GHA',
        duration: '30–45 min',
        focus:
          'Role alignment, work-style judgment (GHA), and foundational data storage, streaming semantics & BigQuery triage screening.',
        sectionsCovered: ['role-related'],
        signals: [
          'Event-time vs ingestion/processing time & watermark accuracy',
          'Row vs columnar storage (Parquet/Capacitor) & partition pruning',
          'Structured communication of trade-offs under ambiguity',
        ],
      },
      {
        id: 'de-r2',
        order: 2,
        title: 'SQL & Data Modeling',
        shortLabel: 'R2 · SQL & Modeling',
        duration: '45 min',
        focus:
          'Production analytical SQL, BigQuery UNNEST/windowing, query tuning, Kimball star schemas, SCD Type 2 & bi-temporal modeling.',
        sectionsCovered: ['sql', 'data-modelling'],
        signals: [
          'Explicit fact grain & NULL-safe JOIN / anti-join correctness',
          'Window frames, sessionization & sargable partition pruning',
          'Idempotent SCD Type 2 & late-arriving fact handling',
        ],
      },
      {
        id: 'de-r3',
        order: 3,
        title: 'Coding & DSA',
        shortLabel: 'R3 · Coding & DSA',
        duration: '45 min',
        focus:
          'Memory-safe Python pipeline coding, PySpark skew/shuffle tuning, and core Data Structures & Algorithms (LeetNeet + Google DSA).',
        sectionsCovered: ['coding', 'dsa'],
        signals: [
          'O(N) / O(N log K) streaming & bounded-memory generators',
          'Clean edge-case handling, complexity derivation & testability',
          'Shuffle/skew awareness in distributed PySpark transformations',
        ],
      },
      {
        id: 'de-r4',
        order: 4,
        title: 'Role-Related Knowledge (RRK) & Data System Design',
        shortLabel: 'R4 · RRK & System Design',
        duration: '45–60 min',
        focus:
          'Deep DataOps/orchestration, Lakehouse & ML feature pipeline RRK, plus petabyte-scale streaming, geospatial & GenAI data architectures.',
        sectionsCovered: ['role-related', 'system-design'],
        signals: [
          'Pub/Sub + Dataflow + BigQuery / Bigtable throughput & cost math',
          'Backfill replay, DLQ quarantine, schema evolution & multi-region DR',
          'Spatial S2/H3 partitioning, Feature Store parity & RAG grounding',
        ],
      },
      {
        id: 'de-r5',
        order: 5,
        title: 'Googleyness & Leadership/Behavioral',
        shortLabel: 'R5 · Googleyness',
        duration: '45 min',
        focus:
          'Ambiguity navigation, pushing back on unscalable requests, cross-team alignment, blameless postmortems & engineering ownership.',
        sectionsCovered: ['behavioral'],
        signals: [
          'STAR+L evidence anchored in measurable reliability/cost outcomes',
          'Collaborative pushback backed by objective benchmarks & RFCs',
          'Psychological safety, runbook rigor & ethical data stewardship',
        ],
      },
    ],
  },
  {
    id: 'cloud-engineer-data-ai',
    companyId: 'google',
    title: 'Cloud Engineer, Data and AI',
    shortTitle: 'Cloud Eng · Data & AI',
    targetLevels: 'L4 – L6 · Google Cloud Consulting & CE',
    tagline:
      'Customer-facing Google Cloud Data & AI engineering loop: consulting discovery, practical coding & DSA, GCP/AI RRK, customer solutioning, and stakeholder behavioral.',
    rounds: [
      {
        id: 'ce-r1',
        order: 1,
        title: 'Recruiter Screen & Role/Location/Consulting Alignment',
        shortLabel: 'R1 · Alignment & Discovery',
        duration: '30–45 min',
        focus:
          'Role/location fit, enterprise consulting readiness, executive PoC framing, legacy migration scoping & multi-cloud positioning.',
        sectionsCovered: ['behavioral'],
        signals: [
          'Translating vague client demands into tiered batch vs streaming SLAs',
          'Objective BigQuery vs Snowflake vs Databricks PoC criteria',
          'Executive CFO/VP communication of TCO, FinOps & migration risk',
        ],
      },
      {
        id: 'ce-r2',
        order: 2,
        title: 'Coding & DSA',
        shortLabel: 'R2 · Coding & DSA',
        duration: '45 min',
        focus:
          'Hands-on Python & PySpark ingestion/dedup/chunking transforms paired with practical Data Structures & Algorithms.',
        sectionsCovered: ['coding', 'dsa'],
        signals: [
          'Clean Python/PySpark streaming & async ingestion utilities',
          'Algorithmic problem-solving with clear time/space bounds',
          'Production defensive coding against schema drift & retries',
        ],
      },
      {
        id: 'ce-r3',
        order: 3,
        title: 'Role-Related Knowledge (RRK) — Data Pipelines, Warehousing & AI/ML',
        shortLabel: 'R3 · RRK Data & AI/ML',
        duration: '45–60 min',
        focus:
          'BigQuery SQL & warehousing, dimensional modeling, Cloud Composer/dbt DataOps, competitive Lakehouse internals & Vertex AI Feature Store / BigQuery ML.',
        sectionsCovered: ['role-related', 'sql', 'data-modelling'],
        signals: [
          'BigQuery slot reservations, Storage Write API & query tuning',
          'Point-in-time Vertex AI Feature Store & training/serving parity',
          'Cross-cloud AWS/Azure/Snowflake/Databricks-to-GCP trade-offs',
        ],
      },
      {
        id: 'ce-r4',
        order: 4,
        title: 'Cloud & ML System Design / Customer Solutioning',
        shortLabel: 'R4 · Cloud & ML Design',
        duration: '45–60 min',
        focus:
          'Zero-downtime Hadoop/Flume/Teradata-to-GCP migrations, Pub/Sub + Dataflow + BigQuery architectures, Vertex AI Vector Search & Hybrid RAG platforms.',
        sectionsCovered: ['system-design'],
        signals: [
          'Strangler-fig cutover, DVT shadow-run parity & 15-min rollback gates',
          'Enterprise Hybrid RAG with IAM ACL pre-filtering & semantic caching',
          'FinOps autoscaling, sovereign KMS security & carbon-aware region design',
        ],
      },
      {
        id: 'ce-r5',
        order: 5,
        title: 'Googleyness, Customer Consulting & Behavioral',
        shortLabel: 'R5 · Googleyness & Consulting',
        duration: '45 min',
        focus:
          'Navigating difficult client pivots, rebuilding stakeholder trust, Day-2 customer upskilling, compliance boundaries & Googleyness.',
        sectionsCovered: ['behavioral'],
        signals: [
          'Empathy & composure under executive pressure or UAT scope shifts',
          'Structured Day-2 runbooks & client engineering enablement',
          'Ownership of failures, ethical AI/privacy & inclusive collaboration',
        ],
      },
    ],
  },
];

export const COMPANY_WISE_PAGE_SIZE = 25;

export function createDefaultCompanyWiseFilters(): CompanyWiseFilterState {
  return {
    searchQuery: '',
    selectedDiffs: [],
    statusFilter: 'all',
    confidenceFilter: 'ALL',
    page: 1,
  };
}

const TRACK_SHORT_MAP = new Map<TrackId, string>(
  TRACKS.map((t) => [t.id, t.shortName])
);

const SECTION_META_MAP = new Map<CompanySectionId, CompanySectionMeta>(
  COMPANY_SECTIONS.map((s) => [s.id, s])
);

// Real existing Google Cloud Consulting alignment & discovery questions inside behavioral track
const CLOUD_ALIGNMENT_BEHAVIORAL_IDS = new Set<string>([
  'behavioral-001',
  'behavioral-013',
  'behavioral-015',
  'behavioral-025',
  'behavioral-029',
  'behavioral-033',
  'behavioral-039',
  'behavioral-043',
  'behavioral-071',
  'behavioral-079',
  'behavioral-085',
  'behavioral-089',
  'behavioral-101',
  'behavioral-102',
  'behavioral-103',
  'behavioral-104',
  'behavioral-105',
  'behavioral-106',
]);

// Cache strictly verified existing Google questions from ALL_QUESTIONS (zero fabrication)
export const GOOGLE_REAL_QUESTIONS: Question[] = ALL_QUESTIONS.filter(
  (q) => q.company === 'Google'
);

export function classifyGoogleQuestionSection(
  q: Question
): Exclude<CompanySectionId, 'all'> {
  switch (q.trackId) {
    case 'sql':
    case 'leetcode-sql':
    case 'neetcode-sql':
      return 'sql';
    case 'modeling':
      return 'data-modelling';
    case 'python':
    case 'pyspark':
      return 'coding';
    case 'dsa':
    case 'leetneet':
      return 'dsa';
    case 'concepts':
    case 'dataops':
    case 'mlfeatures':
    case 'snowflake':
    case 'databricks':
      return 'role-related';
    case 'cloud':
    case 'sysdesign':
    case 'geospatial':
    case 'genai':
      return 'system-design';
    case 'behavioral':
    default:
      return 'behavioral';
  }
}

export function classifyGoogleQuestionRoundId(
  roleId: CompanyRoleId,
  q: Question
): string {
  const section = classifyGoogleQuestionSection(q);

  if (roleId === 'data-engineer') {
    if (q.trackId === 'concepts') return 'de-r1';
    if (section === 'sql' || section === 'data-modelling') return 'de-r2';
    if (section === 'coding' || section === 'dsa') return 'de-r3';
    if (section === 'role-related' || section === 'system-design') return 'de-r4';
    return 'de-r5';
  }

  // cloud-engineer-data-ai
  if (q.trackId === 'behavioral') {
    return CLOUD_ALIGNMENT_BEHAVIORAL_IDS.has(q.id) ? 'ce-r1' : 'ce-r5';
  }
  if (section === 'coding' || section === 'dsa') return 'ce-r2';
  if (
    section === 'role-related' ||
    section === 'sql' ||
    section === 'data-modelling'
  ) {
    return 'ce-r3';
  }
  return 'ce-r4';
}

const DIFFICULTY_RANK: Record<Difficulty, number> = {
  Easy: 0,
  Medium: 1,
  Hard: 2,
};

const DE_TRACK_PRIORITY: Record<TrackId, number> = {
  sql: 1,
  'neetcode-sql': 2,
  'leetcode-sql': 3,
  modeling: 4,
  python: 5,
  pyspark: 6,
  dsa: 7,
  leetneet: 8,
  concepts: 9,
  dataops: 10,
  databricks: 11,
  snowflake: 12,
  mlfeatures: 13,
  sysdesign: 14,
  geospatial: 15,
  cloud: 16,
  genai: 17,
  behavioral: 18,
};

const CE_TRACK_PRIORITY: Record<TrackId, number> = {
  cloud: 1,
  genai: 2,
  mlfeatures: 3,
  concepts: 4,
  dataops: 5,
  sql: 6,
  'neetcode-sql': 7,
  'leetcode-sql': 8,
  modeling: 9,
  snowflake: 10,
  databricks: 11,
  python: 12,
  pyspark: 13,
  dsa: 14,
  leetneet: 15,
  sysdesign: 16,
  geospatial: 17,
  behavioral: 18,
};

function compareRoleQuestions(
  roleId: CompanyRoleId,
  a: Question,
  b: Question
): number {
  const priorityMap =
    roleId === 'cloud-engineer-data-ai' ? CE_TRACK_PRIORITY : DE_TRACK_PRIORITY;

  // For Cloud Engineer, boost GCP Consulting Migrations (cloud-101..105, behavioral-101..106)
  if (roleId === 'cloud-engineer-data-ai') {
    const aConsulting =
      a.concept === 'GCP Consulting Migrations & Stakeholder Discovery' ? 0 : 1;
    const bConsulting =
      b.concept === 'GCP Consulting Migrations & Stakeholder Discovery' ? 0 : 1;
    if (aConsulting !== bConsulting) return aConsulting - bConsulting;
  }

  const pA = priorityMap[a.trackId] ?? 99;
  const pB = priorityMap[b.trackId] ?? 99;
  if (pA !== pB) return pA - pB;

  const dA = DIFFICULTY_RANK[a.difficulty];
  const dB = DIFFICULTY_RANK[b.difficulty];
  if (dA !== dB) return dA - dB;

  return a.number - b.number || a.id.localeCompare(b.id);
}

export function getGoogleRoleSpec(roleId: CompanyRoleId): CompanyRoleSpec {
  return GOOGLE_ROLES.find((r) => r.id === roleId) || GOOGLE_ROLES[0];
}

export function getRoleQuestions(roleId: CompanyRoleId): Question[] {
  return [...GOOGLE_REAL_QUESTIONS].sort((a, b) =>
    compareRoleQuestions(roleId, a, b)
  );
}

export function getRoleSectionCounts(
  roleId: CompanyRoleId,
  solvedSet: Set<string>
): Record<
  CompanySectionId,
  { total: number; solved: number }
> {
  const qs = getRoleQuestions(roleId);
  const counts: Record<CompanySectionId, { total: number; solved: number }> = {
    all: { total: qs.length, solved: 0 },
    sql: { total: 0, solved: 0 },
    'data-modelling': { total: 0, solved: 0 },
    coding: { total: 0, solved: 0 },
    dsa: { total: 0, solved: 0 },
    'role-related': { total: 0, solved: 0 },
    'system-design': { total: 0, solved: 0 },
    behavioral: { total: 0, solved: 0 },
    '100-mcqs': { total: 100, solved: 0 },
  };

  for (const q of qs) {
    const sec = classifyGoogleQuestionSection(q);
    const isSolved = solvedSet.has(q.id);
    if (isSolved) counts.all.solved += 1;
    counts[sec].total += 1;
    if (isSolved) counts[sec].solved += 1;
  }

  return counts;
}

export function getRoleRelatedSubjectCounts(
  roleId: CompanyRoleId,
  solvedSet: Set<string>,
  roundFilter: string | 'ALL' = 'ALL'
): Record<string, { total: number; solved: number }> {
  const subjects = getRoleRelatedSubjects(roleId);
  const counts: Record<string, { total: number; solved: number }> = {};
  for (const sub of subjects) {
    counts[sub.id] = { total: 0, solved: 0 };
  }

  const qs = getRoleQuestions(roleId);
  for (const q of qs) {
    if (classifyGoogleQuestionSection(q) !== 'role-related') continue;
    if (roundFilter !== 'ALL' && classifyGoogleQuestionRoundId(roleId, q) !== roundFilter) {
      continue;
    }
    const subId = classifyRoleRelatedSubject(roleId, q);
    const isSolved = solvedSet.has(q.id);
    counts.all.total += 1;
    if (isSolved) counts.all.solved += 1;
    if (!counts[subId]) counts[subId] = { total: 0, solved: 0 };
    counts[subId].total += 1;
    if (isSolved) counts[subId].solved += 1;
  }
  return counts;
}

export function getRoleRoundCounts(
  roleId: CompanyRoleId,
  solvedSet: Set<string>
): Record<string, { total: number; solved: number }> {
  const role = getGoogleRoleSpec(roleId);
  const qs = getRoleQuestions(roleId);
  const counts: Record<string, { total: number; solved: number }> = {};

  for (const r of role.rounds) {
    counts[r.id] = { total: 0, solved: 0 };
  }
  for (const q of qs) {
    const rId = classifyGoogleQuestionRoundId(roleId, q);
    if (!counts[rId]) counts[rId] = { total: 0, solved: 0 };
    counts[rId].total += 1;
    if (solvedSet.has(q.id)) counts[rId].solved += 1;
  }
  return counts;
}

export function filterCompanyWiseEntries(
  roleId: CompanyRoleId,
  roundFilter: string | 'ALL',
  sectionFilter: CompanySectionId,
  filters: CompanyWiseFilterState,
  progress: UserProgressState,
  roleRelatedSubjectFilter: string = 'all'
): CompanyWiseQuestionEntry[] {
  if (sectionFilter === '100-mcqs') {
    return [];
  }
  const role = getGoogleRoleSpec(roleId);
  const roundMap = new Map(role.rounds.map((r) => [r.id, r]));
  const solvedSet = new Set(progress.solvedQuestionIds);
  const qLower = filters.searchQuery.trim().toLowerCase();

  const ordered = getRoleQuestions(roleId);

  const preFiltered = ordered.filter((q) => {
    const sectionId = classifyGoogleQuestionSection(q);
    const roundId = classifyGoogleQuestionRoundId(roleId, q);

    if (roundFilter !== 'ALL' && roundId !== roundFilter) return false;
    if (sectionFilter !== 'all' && sectionId !== sectionFilter) return false;
    if (
      sectionFilter === 'role-related' &&
      roleRelatedSubjectFilter !== 'all' &&
      classifyRoleRelatedSubject(roleId, q) !== roleRelatedSubjectFilter
    ) {
      return false;
    }

    if (
      filters.selectedDiffs.length > 0 &&
      !filters.selectedDiffs.includes(q.difficulty)
    ) {
      return false;
    }
    if (filters.statusFilter === 'solved' && !solvedSet.has(q.id)) return false;
    if (filters.statusFilter === 'unsolved' && solvedSet.has(q.id)) return false;
    if (
      filters.confidenceFilter !== 'ALL' &&
      progress.questionConfidence?.[q.id] !== filters.confidenceFilter
    ) {
      return false;
    }

    if (qLower) {
      const trackName = TRACK_SHORT_MAP.get(q.trackId) || q.trackId;
      const roundMeta = roundMap.get(roundId);
      const secMeta = SECTION_META_MAP.get(sectionId);
      const hay = `${q.number} #${q.number} ${
        q.leetcodeNumber
          ? `lc ${q.leetcodeNumber} lc#${q.leetcodeNumber} #${q.leetcodeNumber}`
          : ''
      } ${q.title} ${(q.alternateTitles || []).join(' ')} ${(
        q.alternatePromptWordings || []
      ).join(' ')} ${q.concept} ${q.dsaPattern || ''} ${q.tags.join(
        ' '
      )} ${trackName} ${secMeta?.label || ''} ${roundMeta?.title || ''}`.toLowerCase();
      if (!hay.includes(qLower)) return false;
    }

    return true;
  });

  // Track progressive builds-on relationships inside the same track/concept
  const lastInTrackConcept = new Map<string, { id: string; listIndex: number; title: string; difficulty: Difficulty }>();

  return preFiltered.map((q, idx) => {
    const listIndex = idx + 1;
    const sectionId = classifyGoogleQuestionSection(q);
    const roundId = classifyGoogleQuestionRoundId(roleId, q);
    const roundMeta = roundMap.get(roundId);
    const secMeta = SECTION_META_MAP.get(sectionId);

    const groupKey = `${q.trackId}::${q.dsaPattern || q.concept}`;
    const prev = lastInTrackConcept.get(groupKey);
    const buildsOn =
      prev && DIFFICULTY_RANK[q.difficulty] > DIFFICULTY_RANK[prev.difficulty]
        ? { id: prev.id, listIndex: prev.listIndex, title: prev.title }
        : undefined;

    lastInTrackConcept.set(groupKey, {
      id: q.id,
      listIndex,
      title: q.title,
      difficulty: q.difficulty,
    });

    return {
      question: q,
      listIndex,
      sectionId,
      sectionLabel: secMeta?.label || sectionId,
      roundId,
      roundOrder: roundMeta?.order || 1,
      roundShortLabel: roundMeta?.shortLabel || roundId,
      trackShortName: TRACK_SHORT_MAP.get(q.trackId) || q.trackId,
      buildsOn,
    };
  });
}
