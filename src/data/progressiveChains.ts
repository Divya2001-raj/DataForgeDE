import { Question } from '../types/platform';

export interface ProgressiveChainStageDef {
  questionId: string;
  stage: 0 | 1 | 2;
  stageLabel: string;
  addedConstraint: string;
}

export interface ProgressiveChainDef {
  chainId: string;
  chainTitle: string;
  stages: [ProgressiveChainStageDef, ProgressiveChainStageDef, ProgressiveChainStageDef];
}

export const PROGRESSIVE_CHAINS: ProgressiveChainDef[] = [
  {
    chainId: 'mobility-fare',
    chainTitle: 'Mobility Fare Progression',
    stages: [
      {
        questionId: 'sql-201',
        stage: 0,
        stageLabel: 'Step 0 · Easy Warm-Up',
        addedConstraint: 'Base: single-table filter and GROUP BY per city',
      },
      {
        questionId: 'sql-005',
        stage: 1,
        stageLabel: 'Step 1 · Medium Layer',
        addedConstraint: 'Adds H3 spatial zone join and 7-day rolling window',
      },
      {
        questionId: 'sql-129',
        stage: 2,
        stageLabel: 'Step 2 · Hard Layer',
        addedConstraint: 'Adds +1/-1 timestamp event sweep for peak concurrency',
      },
    ],
  },
  {
    chainId: 'fintech-ledger',
    chainTitle: 'FinTech Ledger & CDC Progression',
    stages: [
      {
        questionId: 'sql-202',
        stage: 0,
        stageLabel: 'Step 0 · Easy Warm-Up',
        addedConstraint: 'Base: single-table settled totals per account',
      },
      {
        questionId: 'sql-033',
        stage: 1,
        stageLabel: 'Step 1 · Medium Layer',
        addedConstraint: 'Adds CDC tombstone deduplication by latest LSN sequence',
      },
      {
        questionId: 'sql-130',
        stage: 2,
        stageLabel: 'Step 2 · Hard Layer',
        addedConstraint: 'Adds stateful running sum reset on CANCELLED boundaries',
      },
    ],
  },
  {
    chainId: 'adtech-funnel',
    chainTitle: 'AdTech Funnel & Session Progression',
    stages: [
      {
        questionId: 'sql-203',
        stage: 0,
        stageLabel: 'Step 0 · Easy Warm-Up',
        addedConstraint: 'Base: 2-table campaign impressions and clicks summary',
      },
      {
        questionId: 'sql-003',
        stage: 1,
        stageLabel: 'Step 1 · Medium Layer',
        addedConstraint: 'Adds duplicate impression cleanup keeping earliest timestamp',
      },
      {
        questionId: 'sql-002',
        stage: 2,
        stageLabel: 'Step 2 · Hard Layer',
        addedConstraint: 'Adds 30-minute inactivity gap sessionization via LAG',
      },
    ],
  },
  {
    chainId: 'ecommerce-scd2',
    chainTitle: 'E-Commerce Spend & SCD2 Progression',
    stages: [
      {
        questionId: 'sql-204',
        stage: 0,
        stageLabel: 'Step 0 · Easy Warm-Up',
        addedConstraint: 'Base: 2-table customer completed spend summary',
      },
      {
        questionId: 'sql-004',
        stage: 1,
        stageLabel: 'Step 1 · Medium Layer',
        addedConstraint: 'Adds DENSE_RANK top-N per category handling ties',
      },
      {
        questionId: 'sql-123',
        stage: 2,
        stageLabel: 'Step 2 · Hard Layer',
        addedConstraint: 'Adds point-in-time SCD Type 2 interval audit vs is_current',
      },
    ],
  },
  {
    chainId: 'python-streams',
    chainTitle: 'Python ETL Streaming Progression',
    stages: [
      {
        questionId: 'python-201',
        stage: 0,
        stageLabel: 'Step 0 · Easy Warm-Up',
        addedConstraint: 'Base: single-pass dictionary aggregation over clean rows',
      },
      {
        questionId: 'python-003',
        stage: 1,
        stageLabel: 'Step 1 · Medium Layer',
        addedConstraint: 'Adds bounded event-time watermark deduplication',
      },
      {
        questionId: 'python-006',
        stage: 2,
        stageLabel: 'Step 2 · Hard Layer',
        addedConstraint: 'Adds memory-leak & dead-letter quarantine debugging',
      },
    ],
  },
  {
    chainId: 'pyspark-transforms',
    chainTitle: 'PySpark Distributed Transform Progression',
    stages: [
      {
        questionId: 'pyspark-101',
        stage: 0,
        stageLabel: 'Step 0 · Easy Warm-Up',
        addedConstraint: 'Base: single filter and key-sum transform',
      },
      {
        questionId: 'pyspark-002',
        stage: 1,
        stageLabel: 'Step 1 · Medium Layer',
        addedConstraint: 'Adds Window.partitionBy CDC latest-state deduplication',
      },
      {
        questionId: 'pyspark-003',
        stage: 2,
        stageLabel: 'Step 2 · Hard Layer',
        addedConstraint: 'Adds two-stage salted key skew mitigation',
      },
    ],
  },
  {
    chainId: 'star-schema-modeling',
    chainTitle: 'Star Schema Dimensional Modeling Progression',
    stages: [
      {
        questionId: 'modeling-106',
        stage: 0,
        stageLabel: 'Step 0 · Easy Warm-Up',
        addedConstraint: 'Base: 2-table Orders Fact and Customers Dimension link',
      },
      {
        questionId: 'modeling-002',
        stage: 1,
        stageLabel: 'Step 1 · Medium Layer',
        addedConstraint: 'Adds multi-milestone accumulating snapshot grain',
      },
      {
        questionId: 'modeling-001',
        stage: 2,
        stageLabel: 'Step 2 · Hard Layer',
        addedConstraint: 'Adds multi-currency FX rates, refunds & SCD2 history',
      },
    ],
  },
];

export function applyProgressiveChains(questions: Question[]): Question[] {
  const chainMap = new Map<string, NonNullable<Question['progressiveChain']>>();

  for (const chain of PROGRESSIVE_CHAINS) {
    chain.stages.forEach((s, idx) => {
      const prev = idx > 0 ? chain.stages[idx - 1].questionId : undefined;
      const next = idx < chain.stages.length - 1 ? chain.stages[idx + 1].questionId : undefined;
      chainMap.set(s.questionId, {
        chainId: chain.chainId,
        chainTitle: chain.chainTitle,
        stage: s.stage,
        stageLabel: s.stageLabel,
        addedConstraint: s.addedConstraint,
        prevQuestionId: prev,
        nextQuestionId: next,
      });
    });
  }

  return questions.map((q) => {
    const meta = chainMap.get(q.id);
    return meta ? { ...q, progressiveChain: meta } : q;
  });
}

export interface ProgressiveStepInfo {
  stage: 0 | 1 | 2;
  stageLabel: string;
  addedConstraint: string;
  question: Question;
}

export function getProgressiveChainSteps(
  chainId: string,
  allQuestions: Question[]
): ProgressiveStepInfo[] {
  const chain = PROGRESSIVE_CHAINS.find((c) => c.chainId === chainId);
  if (!chain) return [];
  const byId = new Map(allQuestions.map((q) => [q.id, q]));
  return chain.stages
    .map((s) => {
      const q = byId.get(s.questionId);
      if (!q) return null;
      return {
        stage: s.stage,
        stageLabel: s.stageLabel,
        addedConstraint: s.addedConstraint,
        question: q,
      };
    })
    .filter((item): item is ProgressiveStepInfo => item !== null);
}
