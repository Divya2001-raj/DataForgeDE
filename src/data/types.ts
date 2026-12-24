export type TrackId =
  | 'SQL'
  | 'Python'
  | 'DSA'
  | 'PySpark'
  | 'Data Modelling'
  | 'System Design'
  | 'Data Engineering'
  | 'Senior DE';

export type SeniorDeRound =
  | 'SQL'
  | 'PySpark'
  | 'Python/DSA'
  | 'Modeling'
  | 'System Design'
  | 'AI/ML & Behavioral';

export type Difficulty = 'Easy' | 'Medium' | 'Hard';

export type SourceTag = 'Candidate-Reported' | 'Common Pattern' | 'AI-Generated Practice';

export type RouteId =
  | 'home'
  | 'problems'
  | 'today'
  | 'study-plans'
  | 'senior-de'
  | 'sql'
  | 'python'
  | 'dsa'
  | 'pyspark'
  | 'modeling'
  | 'system-design'
  | 'data-engineering'
  | 'company-questions'
  | 'mock-interviews'
  | 'bookmarks'
  | 'revision'
  | 'progress'
  | 'settings'
  | 'workspace';

export type ProblemStatus = 'unattempted' | 'attempted' | 'solved';

export type AiMode = 'SQL' | 'Python' | 'DSA' | 'PySpark' | 'System Design' | 'Data Modelling' | 'Data Engineering';

export type AiAction =
  | 'Explain'
  | 'Hint 1'
  | 'Hint 2'
  | 'Debug Code'
  | 'Explain Error'
  | 'Find Edge Cases'
  | 'Optimize'
  | 'Time Complexity'
  | 'Compare Approach';

export interface ProblemExample {
  input: string;
  output: string;
  explanation?: string;
}

export interface PythonTestCase {
  name: string;
  expression: string;
  expectedJson: string;
}

export interface DiagramNode {
  id: string;
  label: string;
  sublabel?: string;
  kind: 'fact' | 'dim' | 'bridge' | 'source' | 'ingest' | 'process' | 'storage' | 'serve' | 'quality';
  x: number;
  y: number;
}

export interface DiagramEdge {
  from: string;
  to: string;
  label?: string;
}

export interface RubricItem {
  id: string;
  label: string;
  weight: number;
  description: string;
}

export interface PySparkRule {
  id: string;
  label: string;
  pattern: string;
  flags?: string;
  required: boolean;
  hint: string;
}

export type TestCaseLabel = 'Happy Path' | 'Scale/Tie' | 'Edge Cases';

export interface FixtureColumn {
  name: string;
  type: string;
  role?: 'PK' | 'FK' | 'Input' | 'Output' | 'Partition' | 'Timestamp' | 'Metric' | 'Key';
  nullable?: boolean;
  constraint?: string;
}

export interface ProblemDataset {
  name: string;
  description?: string;
  columns: FixtureColumn[];
  sampleRows: (string | number | boolean | null)[][];
}

export interface ProblemTestCase {
  id: string;
  label: TestCaseLabel;
  description?: string;
  inputData: string | Record<string, (string | number | boolean | null)[][]>;
  expectedColumns: string[];
  expectedRowsOrValue: (string | number | boolean | null)[][] | string;
  orderSensitive: boolean;
  sqlSetup?: string;
  pythonExpression?: string;
  expectedJson?: string;
}

export interface Problem {
  id: string;
  track: TrackId;
  title: string;
  difficulty: Difficulty;
  topic: string;
  companies: string[];
  sourceTag: SourceTag;
  prompt: string;
  constraints: string[];
  examples: ProblemExample[];
  hints: string[];
  editorial: string;
  timeComplexity?: string;
  spaceComplexity?: string;
  starterCode: string;
  solutionCode: string;
  // Shared non-placeholder fixture contract (required for SQL, Python, DSA, PySpark)
  datasets?: ProblemDataset[];
  testCases?: ProblemTestCase[];
  // SQL-specific
  sqlTables?: string[];
  sqlOrderMatters?: boolean;
  sqlExpectedQuery?: string;
  // Python / DSA-specific
  pythonTests?: PythonTestCase[];
  // PySpark-specific
  pysparkRules?: PySparkRule[];
  pysparkAntiPatterns?: { pattern: string; warning: string }[];
  // Data Modelling & System Design
  rubric?: RubricItem[];
  checklist13?: string[];
  diagramNodes?: DiagramNode[];
  diagramEdges?: DiagramEdge[];
  // DE Mixed Scenario
  scenarioPoints?: string[];
  // Senior DE (3+ YOE) Round metadata
  seniorDeRound?: SeniorDeRound;
  // prepare.sh import metadata
  origin?: 'prepare.sh';
  prepareSection?: 'SQL' | 'Snowflake' | 'PySpark' | 'Python' | 'Git' | 'DevOps' | 'DSA' | 'More';
  executionFlag?: 'Local / Hybrid' | 'Local / Scenario Verification';
  tags?: string[];
  displayNote?: string;
  gitBefore?: string;
  gitAfter?: string;
}

export interface DeKnowledgeItem {
  id: string;
  category:
    | 'Snowflake'
    | 'dbt'
    | 'Airflow'
    | 'Databricks'
    | 'AWS'
    | 'Azure'
    | 'GCP'
    | 'Kafka'
    | 'CDC';
  difficulty: Difficulty;
  question: string;
  answer: string;
  trap: string;
  snippet?: string;
}

export interface DailySlot {
  slotIndex: number;
  problemId: string;
  track: TrackId;
  difficulty: Difficulty;
}

export interface DailyPlanDay {
  day: number;
  phase: string;
  title: string;
  focus: string;
  slots: DailySlot[];
}

export interface PlanContext {
  day: number;
  queue: string[];
}

export interface SubmissionRecord {
  id: string;
  problemId: string;
  track: TrackId;
  status: 'Accepted' | 'Wrong Answer' | 'Error' | 'Validated' | 'Self-Evaluated';
  engine: string;
  code: string;
  summary: string;
  runtimeMs: number;
  createdAt: string;
}

export interface DiscussionComment {
  id: string;
  author: string;
  text: string;
  createdAt: string;
}

export interface MockScoreRecord {
  id: string;
  mockId: string;
  mockTitle: string;
  score: number;
  maxScore: number;
  breakdown: Record<string, number>;
  completedAt: string;
  durationSec: number;
}

export interface UserSettings {
  theme: 'dark' | 'light';
  themeId:
    | 'leetcode-charcoal'
    | 'soft-blush-editorial'
    | 'lavender-cloud'
    | 'noir-crimson-ink'
    | 'matcha-matchbox'
    | 'midnight-slate-mist'
    | 'warm-espresso-paper';
  editorTheme: 'vs-dark' | 'match';
  fontSize: number;
  tabSize: 2 | 4;
  wordWrap: boolean;
}

export interface PracticeState {
  activeDay: number;
  statuses: Record<string, ProblemStatus>;
  drafts: Record<string, string>;
  rubricChecks: Record<string, Record<string, boolean>>;
  bookmarks: string[];
  knowledgeReviewed: string[];
  revisionQueue: string[];
  solutionUnlocked: string[];
  submissions: SubmissionRecord[];
  discussions: Record<string, DiscussionComment[]>;
  mockScores: MockScoreRecord[];
  activityTimestamps: string[];
  seniorDeSwapOffset?: number;
  seniorDeCompletedDates?: string[];
  sidebarCollapsed?: boolean;
  settings: UserSettings;
  updatedAt: string;
}

export interface SqlExecutionResult {
  engine: 'DuckDB-WASM' | 'sql.js';
  columns: string[];
  rows: (string | number | boolean | null)[][];
  runtimeMs: number;
  error?: string;
}

export interface SqlDiffCell {
  row: number;
  col: number;
  columnName: string;
  expected: string;
  actual: string;
}

export interface SqlEvalResult {
  passed: boolean;
  engine: 'DuckDB-WASM' | 'sql.js';
  runtimeMs: number;
  message: string;
  expectedColumns: string[];
  actualColumns: string[];
  expectedRows: (string | number | boolean | null)[][];
  actualRows: (string | number | boolean | null)[][];
  mismatches: SqlDiffCell[];
  error?: string;
}

export interface PythonTestResult {
  name: string;
  passed: boolean;
  expected: string;
  actual: string;
  error?: string;
}

export interface PythonEvalResult {
  passed: boolean;
  stdout: string;
  stderr: string;
  runtimeMs: number;
  results: PythonTestResult[];
  error?: string;
  timedOut?: boolean;
}

export interface PySparkRuleResult {
  id: string;
  label: string;
  passed: boolean;
  required: boolean;
  hint: string;
}

export interface PySparkEvalResult {
  passed: boolean;
  simulatorLabel: 'PySpark Logical Simulator (local validation)';
  runtimeMs: number;
  syntaxErrors: string[];
  ruleResults: PySparkRuleResult[];
  warnings: string[];
  detectedOps: string[];
}

export interface MockDefinition {
  id: string;
  title: string;
  subject: 'Full DE' | TrackId;
  durationMinutes: number;
  description: string;
  problemIds: string[];
  rubricWeights: { label: string; max: number }[];
}
