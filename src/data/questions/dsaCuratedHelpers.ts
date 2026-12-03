import { Difficulty, DsaPattern, IdeTestCase, Question } from '../../types/platform';

export interface CuratedDsaSeed {
  leetcodeNumber: number;
  title: string;
  difficulty: Difficulty;
  company: string;
  dsaPattern: DsaPattern;
  concept: string;
  tags: string[];
  alternateTitles?: string[];
  alternatePromptWordings?: string[];
  prompt: string;
  constraints: string[];
  exampleInput: string;
  exampleOutput: string;
  exampleExplanation: string;
  starterCode: string;
  solutionCode: string;
  bruteForceComplexity: string;
  bruteForceIdea: string;
  bruteForceCode: string;
  optimalComplexity: string;
  optimalIntuition: string;
  optimalWalkthrough: string[];
  testCases: IdeTestCase[];
  followUpQuestion: string;
  followUpAnswer: string;
}

export function buildCuratedDsaQuestions(
  trackId: 'leetneet',
  seeds: CuratedDsaSeed[],
  aliasesMap?: Record<number, { titles: string[]; wordings: string[] }>
): Question[] {
  return seeds.map((s, idx) => {
    const number = idx + 1;
    const id = `${trackId}-${String(number).padStart(3, '0')}`;
    const aliasMeta = aliasesMap?.[s.leetcodeNumber];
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
      alternateTitles: s.alternateTitles || aliasMeta?.titles,
      alternatePromptWordings: s.alternatePromptWordings || aliasMeta?.wordings,
      title: `${s.leetcodeNumber}. ${s.title}`,
      prompt: s.prompt,
      difficulty: s.difficulty,
      company: s.company,
      companyTier,
      tags: s.tags,
      concept: s.concept,
      dsaPattern: s.dsaPattern,
      workspaceType: 'ide',
      language: 'python',
      starterCode: s.starterCode,
      solutionCode: s.solutionCode,
      constraints: s.constraints,
      examples: [
        {
          title: 'Example 1',
          inputText: s.exampleInput,
          outputText: s.exampleOutput,
          explanation: s.exampleExplanation,
        },
      ],
      approaches: [
        {
          name: 'Brute Force / Baseline Approach',
          tier: 'Brute Force',
          intuition: s.bruteForceIdea,
          walkthrough: [
            'Iterate directly over all candidate pairs, substrings, or paths without memoization or pruning.',
            'Establish correctness on small inputs before upgrading to the optimal pattern.',
          ],
          complexity: s.bruteForceComplexity,
          costProfile: 'Higher time/memory footprint on large N',
          code: s.bruteForceCode,
        },
        {
          name: `Optimal ${s.dsaPattern} Solution`,
          tier: 'Optimized',
          intuition: s.optimalIntuition,
          walkthrough: s.optimalWalkthrough,
          complexity: s.optimalComplexity,
          costProfile: 'Interview-optimal asymptotic bound',
          code: s.solutionCode,
        },
      ],
      testCases: s.testCases,
      followUps: [
        {
          question: s.followUpQuestion,
          staffAnswer: s.followUpAnswer,
          tradeOffs:
            'Balances auxiliary space allocation, cache locality, and worst-case asymptotic bounds under adversarial inputs.',
        },
        {
          question: 'What edge cases must you test before finishing this problem in a live coding round?',
          staffAnswer:
            'Always verify empty/null inputs, single-element collections, duplicate values, negative numbers or zero boundaries, and skewed/cyclic topologies.',
          tradeOffs:
            'Explicit boundary guards prevent off-by-one crashes and infinite loops in recursion or two-pointer scans.',
        },
      ],
    };
  });
}
