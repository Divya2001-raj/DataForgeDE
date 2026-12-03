import { Difficulty, McqDebrief } from '../types/platform';
import { CompanyRoleId } from './companyWise';

export interface CompanyWiseMcqSubject {
  id: string;
  label: string;
  shortLabel: string;
  description: string;
}

export interface CompanyWiseMcqQuestion {
  id: string;
  roleId: CompanyRoleId;
  number: number; // 1..100
  subjectId: string;
  subjectLabel: string;
  difficulty: Difficulty;
  conceptTag: string;
  scenarioPrompt: string;
  codeSnippet?: string;
  codeLanguage?: 'sql' | 'python' | 'pyspark' | 'text';
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  debrief: McqDebrief;
}

export const DE_MCQ_SUBJECTS: CompanyWiseMcqSubject[] = [
  {
    id: 'de-definitions-modeling',
    label: 'Definitions, Semantics & Modeling',
    shortLabel: 'Definitions & Modeling',
    description:
      'Plain-English definitions (skew, delta processing mode, pagination), SCD Types 1/2/3, fact grain & dimensional modeling.',
  },
  {
    id: 'de-sql-windows-joins',
    label: 'SQL Windows, Frames, Joins & NULLs',
    shortLabel: 'SQL & Windows',
    description:
      'Window ranking/frames, ROWS vs RANGE, Gaps & Islands, NULL semantics, QUALIFY, sargable pruning & MERGE.',
  },
  {
    id: 'de-bigquery-storage',
    label: 'BigQuery & GCP Storage Internals',
    shortLabel: 'BigQuery & Storage',
    description:
      'Partitioning, clustering, streaming buffer, Storage Write API, slots, Materialized Views, BI Engine, Bigtable & GCS.',
  },
  {
    id: 'de-dataflow-streaming',
    label: 'Dataflow, Beam & Streaming',
    shortLabel: 'Dataflow & Streaming',
    description:
      'Event/ingestion/processing time, watermarks, allowed lateness, windowing, Pub/Sub delivery, backpressure & exactly-once.',
  },
  {
    id: 'de-pyspark-dataops',
    label: 'PySpark, Composer/dbt & Reliability',
    shortLabel: 'PySpark & DataOps',
    description:
      'Shuffles, salting, AQE, broadcast joins, Cloud Composer/Airflow, dbt incremental/snapshots, schema evolution & idempotency.',
  },
];

export const CE_MCQ_SUBJECTS: CompanyWiseMcqSubject[] = [
  {
    id: 'ce-vertex-ml-lifecycle',
    label: 'Vertex AI & ML Lifecycle',
    shortLabel: 'Vertex AI & ML',
    description:
      'Vertex AI Pipelines, Feature Store online/offline parity, training-serving skew, validation, drift monitoring & endpoints.',
  },
  {
    id: 'ce-genai-rag-agents',
    label: 'GenAI, RAG & Agents',
    shortLabel: 'GenAI, RAG & Agents',
    description:
      'Hybrid RAG retrieval, chunking, embeddings, ACL pre-filtering, grounding, Text-to-SQL guardrails & agent reliability.',
  },
  {
    id: 'ce-cloud-data-engines',
    label: 'Cloud Data & Distributed Engines',
    shortLabel: 'Cloud Data & Engines',
    description:
      'BigQuery slots & BI Engine, Dataflow/Beam, Dataproc/Spark, Flume/Hadoop migrations, DVT shadow runs & GCP security.',
  },
  {
    id: 'ce-ml-stats-foundations',
    label: 'ML & Stats Foundations',
    shortLabel: 'ML & Stats',
    description:
      'Precision/Recall/PR-AUC, leakage prevention, A/B power & Simpson paradox, Two-Tower RecSys, NDCG, SHAP & vector quantization.',
  },
  {
    id: 'ce-ml-reliability-solutioning',
    label: 'Production ML Reliability & Solutioning',
    shortLabel: 'Reliability & Solutioning',
    description:
      'Customer discovery, PoC benchmarking, latency budgeting, shadow scoring, circuit breakers, FinOps & rollback safety.',
  },
];

export interface RawMcqTuple {
  diff: Difficulty;
  tag: string;
  prompt: string;
  code?: string;
  lang?: 'sql' | 'python' | 'pyspark' | 'text';
  opts: [string, string, string, string];
  ans: 0 | 1 | 2 | 3;
  why: string;
  fails: [string, string, string, string];
  followUp: string;
}

export function materializeRoleMcqs(
  roleId: CompanyRoleId,
  prefix: string,
  subjects: CompanyWiseMcqSubject[],
  buckets: Record<string, RawMcqTuple[]>
): CompanyWiseMcqQuestion[] {
  const out: CompanyWiseMcqQuestion[] = [];
  let seq = 1;
  for (const sub of subjects) {
    const items = buckets[sub.id] || [];
    for (const item of items) {
      out.push({
        id: `${prefix}-${String(seq).padStart(3, '0')}`,
        roleId,
        number: seq,
        subjectId: sub.id,
        subjectLabel: sub.label,
        difficulty: item.diff,
        conceptTag: item.tag,
        scenarioPrompt: item.prompt,
        codeSnippet: item.code,
        codeLanguage: item.lang,
        options: item.opts,
        correctIndex: item.ans,
        debrief: {
          whyCorrectWorks: item.why,
          whyOptionsFail: item.fails,
          interviewerFollowUp: item.followUp,
        },
      });
      seq++;
    }
  }
  return out;
}
