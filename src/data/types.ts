export type TrackId =
  | 'SQL'
  | 'Python'
  | 'DSA'
  | 'PySpark'
  | 'Data Modelling'
  | 'System Design'
  | 'Data Engineering'
  | 'Senior DE'
  | 'AI / GenAI';

export type SeniorDeRound =
  | 'SQL'
  | 'PySpark'
  | 'Python/DSA'
  | 'Modeling'
  | 'System Design'
  | 'AI/ML & Behavioral';

export type Difficulty = 'Easy' | 'Medium' | 'Hard';

export type SourceTag = 'Candidate-Reported' | 'Common Pattern' | 'AI-Generated Practice';

export type SqlDialect = 'mysql' | 'postgresql' | 'snowflake';

export type MistakeTag =
  | 'window-frame'
  | 'null-handling'
  | 'skew-join'
  | 'grain-fanout'
  | 'dialect-syntax'
  | 'edge-case';

export const MISTAKE_TAG_OPTIONS: { id: MistakeTag; label: string }[] = [
  { id: 'window-frame', label: 'window-frame' },
  { id: 'null-handling', label: 'null-handling' },
  { id: 'skew-join', label: 'skew-join' },
  { id: 'grain-fanout', label: 'grain-fanout' },
  { id: 'dialect-syntax', label: 'dialect-syntax' },
  { id: 'edge-case', label: 'edge-case' },
];

export interface SqlDialectConfig {
  starterCode: string;
  solution?: string;
  syntaxNotes?: string[];
  extraConstraints?: string[];
  executionMode?: 'executed' | 'shim-adapted' | 'syntax-checked';
}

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
  | 'projects'
  | 'ai-genai'
  | 'morning-reading'
  | 'data-engineering'
  | 'company-questions'
  | 'mock-interviews'
  | 'bookmarks'
  | 'revision'
  | 'progress'
  | 'settings'
  | 'workspace';

export type ProblemStatus = 'unattempted' | 'attempted' | 'solved';

export type AiMode = 'SQL' | 'Python' | 'DSA' | 'PySpark' | 'System Design' | 'Data Modelling' | 'Data Engineering' | 'AI / GenAI';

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
  targetTimeComplexity?: string;
  targetSpaceComplexity?: string;
  complexityQuestion?: string;
  complexityAnswer?: string;
  starterCode: string;
  solutionCode: string;
  // Shared non-placeholder fixture contract (required for SQL, Python, DSA, PySpark)
  datasets?: ProblemDataset[];
  testCases?: ProblemTestCase[];
  // SQL-specific & multi-dialect
  sqlTables?: string[];
  sqlOrderMatters?: boolean;
  sqlExpectedQuery?: string;
  defaultDialect?: SqlDialect;
  dialects?: Partial<Record<SqlDialect, SqlDialectConfig>>;
  // Python / DSA-specific
  pythonTests?: PythonTestCase[];
  // PySpark-specific
  pysparkRules?: PySparkRule[];
  pysparkAntiPatterns?: { pattern: string; warning: string }[];
  // Data Modelling & System Design
  modelingCategory?: 'Data Model' | 'Dim Model';
  businessContext?: { summary: string; questions: string[] };
  requirements?: string[];
  approachSteps?: string[];
  rubric?: RubricItem[];
  checklist13?: string[];
  diagramNodes?: DiagramNode[];
  diagramEdges?: DiagramEdge[];
  starterSchema?: SchemaCanvasState;
  starterCanvas?: DiagramCanvasState;
  // DE Mixed Scenario
  scenarioPoints?: string[];
  // Senior DE (3+ YOE) Round metadata
  seniorDeRound?: SeniorDeRound;
  sprintDay?: number;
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
  followUpTrap?: string;
  keyAnswerPoints?: string[];
  snippet?: string;
}

export interface Sprint30Day {
  day: number;
  phase: string;
  title: string;
  focus: string;
  sqlId: string;
  pythonId: string;
  pysparkId: string;
  dsaId: string;
  modelingId: string;
  designId: string;
  otherTopicId: string;
  seniorDeProblemId: string;
  aiId: string;
  projectMilestone?: { projectId: string; taskIndex: number };
}

export const SPRINT_SLOT_LABELS = [
  { key: 'sqlId', track: 'SQL', label: 'SQL' },
  { key: 'pythonId', track: 'Python', label: 'Python' },
  { key: 'pysparkId', track: 'PySpark', label: 'PySpark' },
  { key: 'dsaId', track: 'DSA', label: 'DSA' },
  { key: 'modelingId', track: 'Data Modelling', label: 'Data Modelling' },
  { key: 'designId', track: 'System Design', label: 'System Design' },
  { key: 'otherTopicId', track: 'Data Engineering', label: 'Other DE Topic' },
  { key: 'seniorDeProblemId', track: 'Senior DE', label: 'Senior DE (3+ YOE)' },
  { key: 'aiId', track: 'AI / GenAI', label: 'AI / GenAI' },
] as const;

export interface PlanContext {
  day: number;
  queue: string[];
}

export interface ComplexityAttempt {
  timeComplexity: string;
  spaceComplexity: string;
  note?: string;
  timeMatched: boolean | null;
  spaceMatched: boolean | null;
  matched: boolean | null;
  checkedAt: string;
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
  durationSec?: number;
  dialect?: SqlDialect;
  mistakeTags?: MistakeTag[];
  complexity?: ComplexityAttempt;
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

export interface SchemaColumnDef {
  id: string;
  name: string;
  type: string;
  isPk?: boolean;
  isFk?: boolean;
  nullable?: boolean;
}

export interface SchemaTableDef {
  id: string;
  name: string;
  kind?: 'fact' | 'dim' | 'bridge' | 'oltp' | 'junction';
  x: number;
  y: number;
  columns: SchemaColumnDef[];
}

export interface SchemaRelationDef {
  id: string;
  fromTableId: string;
  fromColumn?: string;
  toTableId: string;
  toColumn?: string;
  cardinality: '1:1' | '1:N' | 'M:N';
  label?: string;
}

export interface SchemaCanvasState {
  tables: SchemaTableDef[];
  relations: SchemaRelationDef[];
  zoom?: number;
}

export type CanvasShapeKind =
  | 'rect'
  | 'rounded'
  | 'cylinder'
  | 'queue'
  | 'diamond'
  | 'container'
  | 'cloud'
  | 'actor';

export interface CanvasShape {
  id: string;
  kind: CanvasShapeKind;
  label: string;
  sublabel?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fill?: string;
  stroke?: string;
  page?: number;
}

export interface CanvasEdge {
  id: string;
  fromId: string;
  toId: string;
  label?: string;
  dashed?: boolean;
  arrow?: boolean;
  page?: number;
}

export interface DiagramCanvasState {
  shapes: CanvasShape[];
  edges: CanvasEdge[];
  activePage?: number;
  pages?: string[];
  showGrid?: boolean;
  gridSize?: number;
  showPageView?: boolean;
  background?: string;
  showArrows?: boolean;
  showConnectionPoints?: boolean;
  showGuides?: boolean;
  paperSize?: 'Letter' | 'A4' | 'Tabloid' | 'Infinite';
  zoom?: number;
}

export interface ProjectFlowNode {
  id: string;
  label: string;
  sublabel?: string;
  layer: 'source' | 'bronze' | 'silver' | 'gold' | 'serve' | 'orchestrate';
}

export interface ProjectFlowEdge {
  from: string;
  to: string;
  label?: string;
}

export interface ProjectTask {
  index: number;
  title: string;
  summary: string;
  durationMin: number;
  steps: string[];
}

export interface ProjectLearnItem {
  num: string;
  title: string;
  description: string;
}

export interface ProjectHldChecklistItem {
  id: 'ingestion_dlq' | 'idempotency' | 'scd2_partition' | 'governance' | 'retention_vacuum';
  title: string;
  summary: string;
  controls: string[];
}

export interface ProjectTradeOffPrompt {
  id: string;
  question: string;
  options: [string, string];
  guidance: string;
}

export interface ProjectHldData {
  spec: ProjectHldChecklistItem[];
  tradeOffs: ProjectTradeOffPrompt[];
}

export interface ProjectDefinition {
  id: string;
  title: string;
  summary: string;
  difficulty: Difficulty;
  estimatedHours: string;
  techStack: string[];
  companies: string[];
  category: string;
  endToEnd: boolean;
  flowNodes: ProjectFlowNode[];
  flowEdges: ProjectFlowEdge[];
  tasks: ProjectTask[];
  learnItems: ProjectLearnItem[];
  hld?: ProjectHldData;
}

export interface PracticeState {
  activeDay: number;
  statuses: Record<string, ProblemStatus>;
  drafts: Record<string, string>;
  rubricChecks: Record<string, Record<string, boolean>>;
  schemaCanvases?: Record<string, SchemaCanvasState>;
  diagramCanvases?: Record<string, DiagramCanvasState>;
  projectTaskChecks?: Record<string, Record<number, boolean>>;
  bookmarks: string[];
  knowledgeReviewed: string[];
  revisionQueue: string[];
  solutionUnlocked: string[];
  submissions: SubmissionRecord[];
  complexityAttempts?: Record<string, ComplexityAttempt>;
  discussions: Record<string, DiscussionComment[]>;
  mockScores: MockScoreRecord[];
  activityTimestamps: string[];
  seniorDeSwapOffset?: number;
  seniorDeDaySwaps?: Record<number, string>;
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
  executionMode?: 'executed' | 'shim-adapted' | 'syntax-checked';
  appliedTransforms?: string[];
  diagnosticHints?: string[];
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
  constraintWarnings?: string[];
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
