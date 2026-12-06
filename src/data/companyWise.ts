import {
  Difficulty,
  Question,
  StudyConfidenceTag,
  TrackId,
  UserProgressState,
} from '../types/platform';
import { TRACKS } from './tracks';
import {
  buildCompanyWiseRoleItems,
  CompanyWiseItemMapping,
} from './companyWiseRealQuestions';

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
    description: 'Every candidate-reported Google interview question curated for this role.',
    isCoreTechnicalSection: false,
  },
  {
    id: 'sql',
    label: 'SQL',
    shortLabel: 'SQL',
    description: 'Analytical SQL, rolling windows, anti-joins, PIVOT, BigQuery tuning & AI SQL.',
    isCoreTechnicalSection: true,
  },
  {
    id: 'data-modelling',
    label: 'Data Modelling',
    shortLabel: 'Data Modelling',
    description: 'Kimball star schemas, SCD Type 2, 10 TB fact layout, BigLake Iceberg & Feature Views.',
    isCoreTechnicalSection: true,
  },
  {
    id: 'coding',
    label: 'Coding',
    shortLabel: 'Coding',
    description: 'Python memory-safe streaming, DST handling, RAG chunking & PySpark compute.',
    isCoreTechnicalSection: true,
  },
  {
    id: 'dsa',
    label: 'DSA',
    shortLabel: 'DSA',
    description: 'Reported Google DSA patterns: arrays, heaps, stacks, shortest paths, trees & LRU.',
    isCoreTechnicalSection: true,
  },
  {
    id: 'role-related',
    label: 'Role Related',
    shortLabel: 'Role Related',
    description: 'Role-specific RRK subjects covering BigQuery/GCP, Streaming, DataOps, AI Agents & ML.',
    isCoreTechnicalSection: true,
  },
  {
    id: 'system-design',
    label: 'System Design',
    shortLabel: 'System Design',
    description: 'Pub/Sub + Dataflow + BigQuery architectures, migrations, geospatial & Hybrid RAG.',
    isCoreTechnicalSection: true,
  },
  {
    id: 'behavioral',
    label: 'Googleyness',
    shortLabel: 'Googleyness',
    description: 'Googleyness, navigating ambiguity, postmortems & client consulting discovery.',
    isCoreTechnicalSection: false,
  },
  {
    id: '100-mcqs',
    label: '100 MCQs',
    shortLabel: '100 MCQs',
    description: 'Role-aligned 100-MCQ practice bank with instant explanations and Voice Assist.',
    isCoreTechnicalSection: false,
  },
];

export const DE_ROLE_RELATED_SUBJECTS: RoleRelatedSubjectMeta[] = [
  {
    id: 'all',
    label: 'All Role Related',
    shortLabel: 'All Role Related',
    description: 'All candidate-reported Google Data Engineer Role-Related Knowledge (RRK) questions.',
  },
  {
    id: 'de-bigquery-storage',
    label: 'BigQuery & GCP Storage',
    shortLabel: 'BigQuery & GCP Storage',
    description:
      'BigQuery streaming buffer, Storage Write/Read API, slots, partitioning & GCS vs Filestore vs Bigtable.',
  },
  {
    id: 'de-dataflow-spark-streaming',
    label: 'Dataflow, Spark & Streaming',
    shortLabel: 'Dataflow, Spark & Streaming',
    description:
      'Apache Beam/Dataflow windowing, watermarks, event vs ingestion vs processing time & Spark joins/spill.',
  },
  {
    id: 'de-dataops-governance',
    label: 'DataOps, Orchestration & Governance',
    shortLabel: 'DataOps, Orchestration & Governance',
    description:
      'Cloud Composer/Airflow SLA monitoring, dbt snapshots/quarantine & Data Catalog policy tags.',
  },
  {
    id: 'de-paradigms-warehousing',
    label: 'Data Paradigms & Warehousing',
    shortLabel: 'Data Paradigms & Warehousing',
    description:
      'OLTP vs OLAP, lake vs warehouse vs lakehouse, Medallion, Star vs Snowflake & Lambda vs Kappa.',
  },
];

export const CE_ROLE_RELATED_SUBJECTS: RoleRelatedSubjectMeta[] = [
  {
    id: 'all',
    label: 'All Role Related',
    shortLabel: 'All Role Related',
    description: 'All candidate-reported Google Cloud Engineer, Data and AI RRK questions.',
  },
  {
    id: 'ce-vertex-ml-lifecycle',
    label: 'Vertex AI & ML Lifecycle',
    shortLabel: 'Vertex AI & ML Lifecycle',
    description:
      'Vertex AI Feature Store parity, shadow scoring, batch prediction & TFRecord/WebDataset export.',
  },
  {
    id: 'ce-genai-rag-agents',
    label: 'GenAI, RAG & Agents',
    shortLabel: 'GenAI, RAG & Agents',
    description:
      'Google ADK, Agent Engine, Memory Bank, A2A vs MCP, Model Armor, Model Garden & AlloyDB AI pgvector.',
  },
  {
    id: 'ce-cloud-data-engines',
    label: 'Cloud Data & Distributed Engines',
    shortLabel: 'Cloud Data & Distributed Engines',
    description:
      'BigQuery slots, Storage Read API, Zero-ETL AlloyDB, Dataflow/Serverless Dataproc & Composer.',
  },
  {
    id: 'ce-ml-stats-foundations',
    label: 'ML & Stats Foundations',
    shortLabel: 'ML & Stats Foundations',
    description:
      'Real-time SHAP explainability, Two-Tower retrieval/reranking, missingness & NDCG/MRR evaluation.',
  },
];

export function getRoleRelatedSubjects(roleId: CompanyRoleId): RoleRelatedSubjectMeta[] {
  return roleId === 'cloud-engineer-data-ai'
    ? CE_ROLE_RELATED_SUBJECTS
    : DE_ROLE_RELATED_SUBJECTS;
}

export const GOOGLE_ROLES: CompanyRoleSpec[] = [
  {
    id: 'data-engineer',
    companyId: 'google',
    title: 'Data Engineer',
    shortTitle: 'Data Engineer',
    targetLevels: 'L3 – L6 · Core Data & Analytics',
    tagline:
      'Candidate-reported Google Data Engineer loop across Recruiter/GHA, SQL & Modeling, Coding & DSA, RRK & System Design, and Googleyness.',
    rounds: [
      {
        id: 'de-r1',
        order: 1,
        title: 'Recruiter Screen & Google Hiring Assessment (GHA)',
        shortLabel: 'R1 · Recruiter & GHA',
        duration: '30–45 min',
        focus:
          'Foundational data storage, GCP service matrix selection, streaming time semantics & BigQuery triage screening.',
        sectionsCovered: ['role-related'],
        signals: [
          'Event time vs ingestion/processing time & watermark accuracy',
          'GCS vs Filestore vs Cloud SQL vs Bigtable & columnar pruning',
          'OLTP/OLAP, Star vs Snowflake & lakehouse fundamentals',
        ],
      },
      {
        id: 'de-r2',
        order: 2,
        title: 'SQL & Data Modeling',
        shortLabel: 'R2 · SQL & Modeling',
        duration: '45 min',
        focus:
          'Analytical SQL (rolling 7d distinct events, top-K, anti-join, sparse rolling mean, PIVOT, SCD2) paired with dimensional modeling.',
        sectionsCovered: ['sql', 'data-modelling'],
        signals: [
          'Explicit fact grain & NULL-safe JOIN / anti-join correctness',
          'Window frames, calendar spines & sargable partition pruning',
          'Fast-food/retail schemas, 10 TB fact layout & late-arriving dims',
        ],
      },
      {
        id: 'de-r3',
        order: 3,
        title: 'Coding & DSA',
        shortLabel: 'R3 · Coding & DSA',
        duration: '45 min',
        focus:
          'Bounded-memory Python/PySpark stream utilities and core Google DSA patterns (arrays, heaps, stacks, Dijkstra, BST, LRU).',
        sectionsCovered: ['coding', 'dsa'],
        signals: [
          'O(N) generators, DST fold handling & PySpark skew/watermarks',
          'Clean edge-case handling, complexity derivation & testability',
          'Heaps, monotonic structures, shortest paths & graph ordering',
        ],
      },
      {
        id: 'de-r4',
        order: 4,
        title: 'Role-Related Knowledge (RRK) & Data System Design',
        shortLabel: 'R4 · RRK & System Design',
        duration: '45–60 min',
        focus:
          'BigQuery streaming buffer & Storage Write/Read API, Dataflow/Composer/dbt RRK, and petabyte streaming & geospatial architectures.',
        sectionsCovered: ['role-related', 'system-design'],
        signals: [
          'Pub/Sub + Dataflow + BigQuery Storage Write API & Bigtable math',
          'Backfill replay, DLQ quarantine, S2/H3 tiling & multi-region DR',
          'Composer SLA alerting, dbt SCD2 & Data Catalog PII masking',
        ],
      },
      {
        id: 'de-r5',
        order: 5,
        title: 'Googleyness & Leadership/Behavioral',
        shortLabel: 'R5 · Googleyness',
        duration: '45 min',
        focus:
          'Pushing back on unscalable requests with benchmarks, leading blameless postmortems & navigating architectural pivots.',
        sectionsCovered: ['behavioral'],
        signals: [
          'STAR+L evidence anchored in measurable reliability/cost outcomes',
          'Collaborative pushback backed by objective benchmarks & RFCs',
          'Blameless root-cause culture & systemic preventive guardrails',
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
      'Candidate-reported Google Cloud Engineer (Data & AI) loop: consulting discovery, coding & DSA, GCP/Vertex AI/ADK RRK, customer solutioning, and behavioral.',
    rounds: [
      {
        id: 'ce-r1',
        order: 1,
        title: 'Recruiter Screen & Role/Location/Consulting Alignment',
        shortLabel: 'R1 · Alignment & Discovery',
        duration: '30–45 min',
        focus:
          'Executive PoC scoping, translating ambiguous client requirements into realistic batch vs streaming SLAs & consulting timelines.',
        sectionsCovered: ['behavioral'],
        signals: [
          'Translating vague client demands into tiered batch vs streaming SLAs',
          'Milestone risk estimation & multi-cloud discovery framing',
          'Clear executive alignment on TCO, FinOps & scope guardrails',
        ],
      },
      {
        id: 'ce-r2',
        order: 2,
        title: 'Coding & DSA',
        shortLabel: 'R2 · Coding & DSA',
        duration: '45 min',
        focus:
          'Hands-on Python RAG chunking, async GCS ingestion & PySpark foreachBatch sinks paired with core Google DSA.',
        sectionsCovered: ['coding', 'dsa'],
        signals: [
          'Heading-aware RAG chunking & async bounded concurrency',
          'Idempotent PySpark foreachBatch warehouse upserts',
          'Algorithmic clarity across heaps, stacks, tries & DAGs',
        ],
      },
      {
        id: 'ce-r3',
        order: 3,
        title: 'Role-Related Knowledge (RRK) — Data Pipelines, Warehousing & AI/ML',
        shortLabel: 'R3 · RRK Data & AI/ML',
        duration: '45–60 min',
        focus:
          'BigQuery Legacy vs Standard SQL + AI.GENERATE, Iceberg/BigLake & Feature Store modeling, ADK/Agent Engine/MCP/A2A/Model Armor, Model Garden, AlloyDB pgvector & SHAP.',
        sectionsCovered: ['role-related', 'sql', 'data-modelling'],
        signals: [
          'BigQuery AI.GENERATE / ML.PREDICT & slot/Storage Read efficiency',
          'ADK, Agent Engine, Memory Bank, A2A vs MCP & Model Armor design',
          'Vertex Feature Store parity, Two-Tower ranking & SHAP explainability',
        ],
      },
      {
        id: 'ce-r4',
        order: 4,
        title: 'Cloud & ML System Design / Customer Solutioning',
        shortLabel: 'R4 · Cloud & ML Design',
        duration: '45–60 min',
        focus:
          'Zero-downtime Hadoop/Flume & Teradata Strangler-Fig migrations with DVT parity, Hybrid Vertex RAG platforms & real-time fraud scoring.',
        sectionsCovered: ['system-design'],
        signals: [
          'Strangler-fig cutover, DVT shadow-run parity & 15-min rollback gates',
          'Enterprise Hybrid RAG with IAM ACL pre-filtering & semantic caching',
          'Vertex AI Endpoints + Bigtable low-latency scoring architectures',
        ],
      },
      {
        id: 'ce-r5',
        order: 5,
        title: 'Googleyness, Customer Consulting & Behavioral',
        shortLabel: 'R5 · Googleyness & Consulting',
        duration: '45 min',
        focus:
          'Handling late pre-UAT client pivots, evaluating GenAI ROI honestly vs hype & building long-term customer trust.',
        sectionsCovered: ['behavioral'],
        signals: [
          'Composure & structured option framing when UAT scope shifts',
          'Pragmatic GenAI vs deterministic pipeline advisory honesty',
          'Ownership, ethical AI governance & client engineering enablement',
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

const DE_ITEMS: CompanyWiseItemMapping[] = buildCompanyWiseRoleItems('data-engineer');
const CE_ITEMS: CompanyWiseItemMapping[] = buildCompanyWiseRoleItems('cloud-engineer-data-ai');

const DE_MAPPING_BY_ID = new Map<string, CompanyWiseItemMapping>(
  DE_ITEMS.map((m) => [m.question.id, m])
);
const CE_MAPPING_BY_ID = new Map<string, CompanyWiseItemMapping>(
  CE_ITEMS.map((m) => [m.question.id, m])
);

// Combined unique curated Google real-question set across both roles (zero unrelated bank dumps)
export const GOOGLE_REAL_QUESTIONS: Question[] = Array.from(
  new Map([...DE_ITEMS, ...CE_ITEMS].map((m) => [m.question.id, m.question])).values()
);

function getRoleMappings(roleId: CompanyRoleId): CompanyWiseItemMapping[] {
  return roleId === 'cloud-engineer-data-ai' ? CE_ITEMS : DE_ITEMS;
}

export function classifyGoogleQuestionSection(
  q: Question,
  roleId?: CompanyRoleId
): Exclude<CompanySectionId, 'all'> {
  const m = roleId
    ? (roleId === 'cloud-engineer-data-ai' ? CE_MAPPING_BY_ID : DE_MAPPING_BY_ID).get(q.id)
    : DE_MAPPING_BY_ID.get(q.id) || CE_MAPPING_BY_ID.get(q.id);
  if (m) return m.sectionId;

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
  const map = roleId === 'cloud-engineer-data-ai' ? CE_MAPPING_BY_ID : DE_MAPPING_BY_ID;
  const hit = map.get(q.id);
  if (hit) return hit.roundId;

  const section = classifyGoogleQuestionSection(q, roleId);
  if (roleId === 'data-engineer') {
    if (section === 'sql' || section === 'data-modelling') return 'de-r2';
    if (section === 'coding' || section === 'dsa') return 'de-r3';
    if (section === 'role-related' || section === 'system-design') return 'de-r4';
    return 'de-r5';
  }
  if (section === 'coding' || section === 'dsa') return 'ce-r2';
  if (section === 'role-related' || section === 'sql' || section === 'data-modelling') return 'ce-r3';
  if (section === 'system-design') return 'ce-r4';
  return 'ce-r5';
}

export function classifyRoleRelatedSubject(
  roleId: CompanyRoleId,
  q: Question
): string {
  const map = roleId === 'cloud-engineer-data-ai' ? CE_MAPPING_BY_ID : DE_MAPPING_BY_ID;
  const hit = map.get(q.id);
  if (hit?.roleRelatedSubjectId) return hit.roleRelatedSubjectId;

  return roleId === 'cloud-engineer-data-ai'
    ? 'ce-cloud-data-engines'
    : 'de-bigquery-storage';
}

const DIFFICULTY_RANK: Record<Difficulty, number> = {
  Easy: 0,
  Medium: 1,
  Hard: 2,
};

export function getGoogleRoleSpec(roleId: CompanyRoleId): CompanyRoleSpec {
  return GOOGLE_ROLES.find((r) => r.id === roleId) || GOOGLE_ROLES[0];
}

export function getRoleQuestions(roleId: CompanyRoleId): Question[] {
  return getRoleMappings(roleId).map((m) => m.question);
}

export function getRoleSectionCounts(
  roleId: CompanyRoleId,
  solvedSet: Set<string>
): Record<
  CompanySectionId,
  { total: number; solved: number }
> {
  const mappings = getRoleMappings(roleId);
  const counts: Record<CompanySectionId, { total: number; solved: number }> = {
    all: { total: mappings.length, solved: 0 },
    sql: { total: 0, solved: 0 },
    'data-modelling': { total: 0, solved: 0 },
    coding: { total: 0, solved: 0 },
    dsa: { total: 0, solved: 0 },
    'role-related': { total: 0, solved: 0 },
    'system-design': { total: 0, solved: 0 },
    behavioral: { total: 0, solved: 0 },
    '100-mcqs': { total: 100, solved: 0 },
  };

  for (const m of mappings) {
    const isSolved = solvedSet.has(m.question.id);
    if (isSolved) counts.all.solved += 1;
    counts[m.sectionId].total += 1;
    if (isSolved) counts[m.sectionId].solved += 1;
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

  for (const m of getRoleMappings(roleId)) {
    if (m.sectionId !== 'role-related') continue;
    if (roundFilter !== 'ALL' && m.roundId !== roundFilter) continue;
    const subId = m.roleRelatedSubjectId || classifyRoleRelatedSubject(roleId, m.question);
    const isSolved = solvedSet.has(m.question.id);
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
  const counts: Record<string, { total: number; solved: number }> = {};

  for (const r of role.rounds) {
    counts[r.id] = { total: 0, solved: 0 };
  }
  for (const m of getRoleMappings(roleId)) {
    if (!counts[m.roundId]) counts[m.roundId] = { total: 0, solved: 0 };
    counts[m.roundId].total += 1;
    if (solvedSet.has(m.question.id)) counts[m.roundId].solved += 1;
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

  const ordered = getRoleMappings(roleId);

  const preFiltered = ordered.filter((m) => {
    const q = m.question;
    if (roundFilter !== 'ALL' && m.roundId !== roundFilter) return false;
    if (sectionFilter !== 'all' && m.sectionId !== sectionFilter) return false;
    if (
      sectionFilter === 'role-related' &&
      roleRelatedSubjectFilter !== 'all' &&
      (m.roleRelatedSubjectId || classifyRoleRelatedSubject(roleId, q)) !==
        roleRelatedSubjectFilter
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
      const roundMeta = roundMap.get(m.roundId);
      const secMeta = SECTION_META_MAP.get(m.sectionId);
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

  const lastInTrackConcept = new Map<
    string,
    { id: string; listIndex: number; title: string; difficulty: Difficulty }
  >();

  return preFiltered.map((m, idx) => {
    const q = m.question;
    const listIndex = idx + 1;
    const roundMeta = roundMap.get(m.roundId);
    const secMeta = SECTION_META_MAP.get(m.sectionId);

    const groupKey = `${m.sectionId}::${q.dsaPattern || q.concept}`;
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
      sectionId: m.sectionId,
      sectionLabel: secMeta?.label || m.sectionId,
      roundId: m.roundId,
      roundOrder: roundMeta?.order || 1,
      roundShortLabel: roundMeta?.shortLabel || m.roundId,
      trackShortName: TRACK_SHORT_MAP.get(q.trackId) || q.trackId,
      buildsOn,
    };
  });
}
