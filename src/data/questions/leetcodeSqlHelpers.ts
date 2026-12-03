import { DatasetSpec, Difficulty, IdeTestCase, Question, QuestionExample } from '../../types/platform';

export interface CuratedSqlSeed {
  idPrefix?: string;
  leetcodeNumber?: number;
  title: string;
  difficulty: Difficulty;
  company: string;
  concept: string;
  tags: string[];
  prompt: string;
  dataset: DatasetSpec;
  starterCode: string;
  solutionCode: string;
  naiveCode: string;
  naiveComplexity: string;
  optimalComplexity: string;
  scanCostNote: string;
  intuition: string;
  walkthrough: string[];
  constraints: string[];
  examples: QuestionExample[];
  testCases: IdeTestCase[];
  followUpQuestion: string;
  followUpAnswer: string;
}

export function buildCuratedSqlQuestions(
  trackId: 'leetcode-sql' | 'neetcode-sql',
  seeds: CuratedSqlSeed[]
): Question[] {
  return seeds.map((s, idx) => {
    const number = idx + 1;
    const id = `${trackId}-${String(number).padStart(3, '0')}`;
    const companyTier: Question['companyTier'] =
      ['Google', 'Meta', 'Amazon', 'Microsoft', 'Apple', 'Netflix'].includes(s.company)
        ? 'FAANG / Hyperscaler'
        : ['Snowflake', 'Databricks'].includes(s.company)
        ? 'Data Platform Leader'
        : 'High-Scale Tech';

    return {
      id,
      number,
      trackId,
      leetcodeNumber: s.leetcodeNumber,
      title: s.leetcodeNumber ? `${s.leetcodeNumber}. ${s.title}` : s.title,
      prompt: s.prompt,
      difficulty: s.difficulty,
      company: s.company,
      companyTier,
      tags: s.tags,
      concept: s.concept,
      workspaceType: 'ide',
      language: 'sql',
      datasetId: s.dataset.id,
      customDataset: s.dataset,
      starterCode: s.starterCode,
      solutionCode: s.solutionCode,
      constraints: s.constraints,
      examples: s.examples,
      testCases: s.testCases,
      approaches: [
        {
          name: 'Baseline Subquery / Self-Join Approach',
          tier: 'Brute Force',
          intuition:
            'Direct row-by-row correlated subquery or un-pruned self-join that expresses the relational condition without windowing or pre-aggregation.',
          walkthrough: [
            'Filter or correlate directly against the base tables row-by-row.',
            'Works on small datasets but triggers O(N^2) nested scans or repeated table passes on multi-million-row tables.',
          ],
          complexity: s.naiveComplexity,
          costProfile: 'Higher CPU / redundant table scans at scale',
          code: s.naiveCode,
        },
        {
          name: 'Optimal Analytical SQL Approach',
          tier: 'Optimized',
          intuition: s.intuition,
          walkthrough: s.walkthrough,
          complexity: s.optimalComplexity,
          costProfile: s.scanCostNote,
          code: s.solutionCode,
        },
      ],
      followUps: [
        {
          question: s.followUpQuestion,
          staffAnswer: s.followUpAnswer,
          tradeOffs:
            'Balances index/partition selectivity, memory footprint during hash/window sorting, and null-safety invariants.',
        },
        {
          question: 'How would this query behave on a 500M-row BigQuery/Snowflake table if keys contain NULLs or duplicates?',
          staffAnswer:
            'Always guard divisions with NULLIF(denom, 0), replace NOT IN with NOT EXISTS / LEFT JOIN ... IS NULL, and deduplicate or cluster by the partition/join key prior to joining.',
          tradeOffs:
            'Slight CTE verbosity in exchange for zero silent NULL drops and predictable partition pruning.',
        },
      ],
    };
  });
}
