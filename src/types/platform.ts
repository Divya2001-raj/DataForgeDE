export type Difficulty = 'Easy' | 'Medium' | 'Hard';

export type ColorFamilyId =
  | 'lavender'
  | 'soft-blush-pink'
  | 'noir-monochrome'
  | 'crimson-obsidian'
  | 'coquette-rose'
  | 'emerald-mint'
  | 'ocean-sapphire'
  | 'sunset-coral'
  | 'cyber-cyan'
  | 'amber-gold'
  | 'periwinkle-sky'
  | 'plum-berry';

export type ColorMode = 'light' | 'dark';

export type ThemeId =
  | `${ColorFamilyId}-${ColorMode}`;

export type ThemeCollection = 'violet' | 'pink' | 'red' | 'palette' | 'monochrome';

export type CanvasBackdropId =
  | 'code-dag-blueprint'
  | 'auto'
  | 'misty-contours'
  | 'micro-dot-grid'
  | 'pure-flat';

export interface ThemeSchedulerConfig {
  enabled: boolean;
  morningTheme: ThemeId;
  afternoonTheme: ThemeId;
  eveningTheme: ThemeId;
}

export type FontPreset =
  | 'dm-sans'
  | 'plus-jakarta-sans'
  | 'inter'
  | 'outfit'
  | 'manrope'
  | 'space-grotesk'
  | 'work-sans'
  | 'sora'
  | 'rubik'
  | 'poppins'
  | 'nunito'
  | 'figtree'
  | 'lexend'
  | 'ibm-plex-sans'
  | 'bricolage-grotesque'
  | 'fraunces'
  | 'newsreader'
  | 'lora'
  | 'jetbrains-mono'
  | 'ibm-plex-mono';

export type WorkspaceType = 'ide' | 'architecture' | 'modeling' | 'conceptual';

export const CANONICAL_DSA_PATTERNS = [
  'Arrays & Hashing',
  'Two Pointers',
  'Sliding Window',
  'Stack & Monotonic Stack',
  'Binary Search',
  'Linked List',
  'Trees & BST',
  'Tries',
  'Heap / Priority Queue',
  'Backtracking',
  'Graphs & BFS/DFS',
  'Topological Sort (DAG)',
  'Shortest Path (Dijkstra / Bellman-Ford)',
  'Intervals',
  'Greedy',
  '1-D Dynamic Programming',
  '2-D Dynamic Programming',
  'Bit Manipulation & Math',
] as const;

export type DsaPattern = (typeof CANONICAL_DSA_PATTERNS)[number];

export type TrackId =
  | 'concepts'
  | 'sql'
  | 'python'
  | 'dsa'
  | 'pyspark'
  | 'snowflake'
  | 'databricks'
  | 'cloud'
  | 'geospatial'
  | 'modeling'
  | 'sysdesign'
  | 'genai'
  | 'mlfeatures'
  | 'dataops'
  | 'behavioral'
  | 'leetcode-sql'
  | 'neetcode-sql'
  | 'leetneet';

export interface TrackMeta {
  id: TrackId;
  order: number;
  emoji: string;
  name: string;
  shortName: string;
  description: string;
  defaultWorkspace: WorkspaceType;
  googleRoundMapping: GoogleRoundId;
  sectionGroup?: 'core' | 'curated';
}

export type GoogleRoundId =
  | 'OA / GHA'
  | 'Phone Screen'
  | 'Python & DSA'
  | 'SQL & Modeling'
  | 'Geospatial & System Design'
  | 'GenAI & RAG'
  | 'Googleyness';

export interface DatasetSpec {
  id: string;
  name: string;
  ddl: string;
  seedSql: string;
  tablePreviewNames: string[];
}

export interface IdeTestCase {
  name: string;
  description: string;
  inputExpr?: string;
  expectedJson?: string;
  expectedColumns?: string[];
  expectedRowCount?: number;
  checkSqlContains?: string[];
}

export interface FollowUpItem {
  question: string;
  staffAnswer: string;
  tradeOffs: string;
}

export interface QuestionExample {
  title: string;
  inputTable?: {
    tableName: string;
    columns: string[];
    rows: Array<Array<string | number | null>>;
  };
  outputTable?: {
    tableName: string;
    columns: string[];
    rows: Array<Array<string | number | null>>;
  };
  inputText?: string;
  outputText?: string;
  explanation: string;
}

export interface QuestionApproach {
  name: string;
  tier: 'Brute Force' | 'Optimized' | 'At-Scale Production';
  intuition: string;
  walkthrough: string[];
  complexity: string;
  costProfile: string;
  code: string;
}

export interface ArchitectureSpec {
  scenario: string;
  task: string;
  scaleConstraints: string[];
  approachGuide: string[];
  hints: string[];
  recommendedComponents: string[];
}

export interface ModelingSpec {
  problem: string;
  businessContext: string;
  requirements: string[];
  constraints: string[];
  approachGuide: string[];
  starterTables: SchemaTable[];
}

export interface ConceptualSpec {
  scenario: string;
  keyTopics: string[];
  rubricChecklist: string[];
  followUpProbes: string[];
  sampleOutline: string;
}

export type ProvenanceTag =
  | 'candidate_reported'
  | 'original_practice'
  | 'architecture_exercise';

export type QuestionStatus =
  | 'Not Started'
  | 'In Progress'
  | 'Solved'
  | 'Needs Revision'
  | 'Mastered';

export interface Question {
  id: string;
  number: number;
  trackId: TrackId;
  title: string;
  prompt: string;
  difficulty: Difficulty;
  company: string;
  companyTier: 'FAANG / Hyperscaler' | 'Data Platform Leader' | 'High-Scale Tech';
  tags: string[];
  concept: string;
  dsaPattern?: DsaPattern;
  workspaceType: WorkspaceType;
  language?: 'sql' | 'python' | 'pyspark';
  datasetId?: string;
  customDataset?: DatasetSpec;
  leetcodeNumber?: number;
  alternateTitles?: string[];
  alternatePromptWordings?: string[];
  approachType?: string;
  variantOfId?: string;
  sourceType?: ProvenanceTag;
  industryDomain?: string;
  dataFormat?: string;
  goalSummary?: string;
  hideProductionWarnings?: boolean;
  progressiveChain?: {
    chainId: string;
    chainTitle: string;
    stage: 0 | 1 | 2;
    stageLabel: string;
    addedConstraint: string;
    prevQuestionId?: string;
    nextQuestionId?: string;
  };
  starterCode?: string;
  buggyCode?: string;
  solutionCode?: string;
  constraints?: string[];
  examples?: QuestionExample[];
  approaches?: QuestionApproach[];
  followUps: FollowUpItem[];
  testCases?: IdeTestCase[];
  architectureSpec?: ArchitectureSpec;
  modelingSpec?: ModelingSpec;
  conceptualSpec?: ConceptualSpec;
}

export interface ConceptGuide {
  name: string;
  category: string;
  summary: string;
  mentalModel: string;
  internals: string[];
  tradeOffs: Array<{ optionA: string; optionB: string; whenToChoose: string }>;
  pitfalls: string[];
  codeExample: string;
  asciiDiagram: string;
}

export interface ArchNode {
  id: string;
  typeId: string;
  label: string;
  category: 'Ingestion' | 'Compute' | 'Storage' | 'Warehouse' | 'AI / Vector' | 'Orchestration';
  subtitle: string;
  x: number;
  y: number;
}

export interface ArchEdge {
  id: string;
  from: string;
  to: string;
  label: string;
}

export interface SchemaColumn {
  id: string;
  name: string;
  dataType: string;
  keyType?: 'PK' | 'FK' | 'SK' | 'NK' | '';
  nullable?: boolean;
}

export interface SchemaTable {
  id: string;
  name: string;
  tableType: 'FACT' | 'DIM' | 'BRIDGE' | 'STAGING';
  grain?: string;
  x: number;
  y: number;
  columns: SchemaColumn[];
}

export interface SchemaRelation {
  id: string;
  fromTable: string;
  toTable: string;
  cardinality: '1:N' | 'N:1' | '1:1' | 'M:N';
  joinKey: string;
}

export interface InterviewerProfile {
  id: string;
  name: string;
  role: string;
  team: string;
  voiceGender: 'female' | 'male';
  voicePitch: number;
  voiceRate: number;
  skin: string;
  skinShadow: string;
  hair: string;
  hairHighlight: string;
  hairStyle: 'long' | 'bob' | 'short' | 'parted' | 'curly';
  outfit: string;
  glassesStyle: 'rect' | 'round' | 'none';
  glassesColor: string;
  bgTint: string;
}

export interface MockRoundStep {
  roundNumber: number; // 1..6
  roundLabel: string;
  roundType: GoogleRoundId;
  interviewer: InterviewerProfile;
  durationMinutes: number;
  workspaceMode: WorkspaceType;
  datasetId?: string;
  starterCode?: string;
  questionPrompt: string;
  clarifyingPrompts: string[];
  expectedSignals: string[];
  followUps: string[];
}

export type MockTierName =
  | 'Foundations (01-10)'
  | 'Scale & Performance (11-20)'
  | 'Geospatial & Petabyte Imagery (21-30)'
  | 'GenAI & RAG Ops (31-40)'
  | 'Bar-Raiser Consulting Loops (41-50)';

export interface MockInterviewRound {
  id: string;
  mockNumber: number;
  code: string;
  tier: MockTierName;
  title: string;
  roundType: GoogleRoundId;
  durationMinutes: number;
  difficulty: Difficulty;
  targetRole: string;
  interviewerName: string;
  interviewerRole: string;
  interviewerAvatar: string;
  interviewerProfile: InterviewerProfile;
  questionPrompt: string;
  workspaceMode: WorkspaceType;
  datasetId?: string;
  starterCode?: string;
  expectedSignals: string[];
  followUps: string[];
  sixRounds: MockRoundStep[];
}

export interface MockAttemptRecord {
  mockId: string;
  mockNumber: number;
  title: string;
  roundType: GoogleRoundId;
  score: number;
  verdict: 'Strong Hire' | 'Hire' | 'Lean Hire' | 'No Hire';
  completedAt: string;
  durationSeconds: number;
  summary: string;
  growthAreas?: string[];
  rubricScores?: {
    gca: number;
    rrk: number;
    leadership: number;
    googleyness: number;
  };
}

export interface StudyNote {
  id: string;
  title: string;
  concept: string;
  content: string;
  createdAt: string;
}

export interface QuestionSubmissionRecord {
  id: string;
  questionId: string;
  passed: boolean;
  runtimeMs: number;
  language: string;
  codeSnapshot: string;
  timestamp: string;
}

export interface Sm2ReviewItem {
  itemId: string; // questionId or mock-X
  itemType: 'question' | 'mock';
  title: string;
  trackId?: TrackId;
  intervalDays: 1 | 3 | 7 | 14 | 30;
  nextReviewDate: string; // YYYY-MM-DD
  reason: string;
  lastResult: string;
}

export interface CalendarActivityEntry {
  id: string;
  type: 'question-solved' | 'question-attempt' | 'mcq' | 'study-task' | 'mock';
  refId: string;
  title: string;
  trackId?: TrackId;
  timestamp: string;
}

export interface CustomCalendarEvent {
  id: string;
  date: string; // YYYY-MM-DD
  time?: string; // HH:MM
  title: string;
  category: 'goal' | 'interview' | 'mock' | 'reminder';
  notes?: string;
  completed: boolean;
  linkedTrackId?: TrackId;
  createdAt: string;
}

export interface DailyPulseItem {
  dateKey: string;
  quote: string;
  quoteAuthor: string;
  warStoryTitle: string;
  warStoryFact: string;
  topicName: string;
  topicBullets: {
    what: string;
    why: string;
    trap: string;
  };
}

export interface ArchTradeOffRow {
  id: string;
  decision: string;
  alternative: string;
  rationale: string;
}

export interface CarlStory {
  id: string;
  title: string;
  projectTag: string;
  context: string;
  action: string;
  result: string;
  reflection: string;
  updatedAt: string;
}

export interface BlindSpotRecord {
  tag: string;
  count: number;
  lastSeenAt: string;
  sampleTitle?: string;
  trackId?: TrackId;
}

export type StudyConfidenceTag = 'Confident' | 'Edge-Case Trap' | 'Needs Revisit';

export interface CloudStageConfigItem {
  id: string;
  title: string;
  pillar:
    | 'Data Pipelines & Streaming'
    | 'Warehousing & Analytics'
    | 'AI/ML & Vertex AI'
    | 'Cloud Architecture & Governance'
    | 'Customer Solutioning & Behavioral';
  duration: string;
  enabled: boolean;
  focusSummary: string;
  mappedTrackIds: TrackId[];
}

export interface JobApplicationRecord {
  id: string;
  company: string;
  roleTitle: string;
  stage: 'Saved' | 'Applied' | 'Recruiter Screen' | 'Technical Loop' | 'Onsite / Final' | 'Offer';
  location: string;
  jdText: string;
  targetDate: string;
  nextStepNote: string;
  updatedAt: string;
}

export interface KnowledgeBookmark {
  id: string;
  itemType: 'question' | 'concept' | 'cheat-sheet';
  refId: string;
  title: string;
  technology: string;
  company: string;
  summary: string;
  createdAt: string;
}

export interface MistakeLogEntry {
  id: string;
  questionId?: string;
  title: string;
  technology: string;
  company: string;
  rootCause: string;
  fixTakeaway: string;
  createdAt: string;
}

export interface UserProgressState {
  solvedQuestionIds: string[];
  attemptedQuestionIds: string[];
  firstTryPassIds: string[];
  firstTryFailIds: string[];
  totalSubmissions: number;
  passedSubmissions: number;
  activityDates: Record<string, number>; // YYYY-MM-DD -> count
  streakDays: number;
  longestStreakDays: number;
  dailyTarget: number;
  targetInterviewDate?: string; // YYYY-MM-DD
  blindSpotCounts?: Record<string, BlindSpotRecord>;
  mockHistory: MockAttemptRecord[];
  savedNotes: StudyNote[];
  codeDrafts: Record<string, string>;
  submissionHistory: Record<string, QuestionSubmissionRecord[]>;
  discussionNotes: Record<string, Array<{ id: string; author: string; text: string; createdAt: string }>>;
  sm2Queue: Record<string, Sm2ReviewItem>;
  carlStories?: CarlStory[];
  generatedDsaQuestions?: Question[];
  readQuestBriefingIds?: string[];
  mcqAnswers?: Record<string, { selectedIndex: number; correct: boolean }>;
  readMcqBriefingSetIds?: string[];
  readTrackGuideIds?: string[];
  readProblemGuideIds?: string[];
  questionConfidence?: Record<string, StudyConfidenceTag>;
  questionStatuses?: Record<string, QuestionStatus>;
  completedCareerStages?: string[];
  cloudStagesConfig?: CloudStageConfigItem[];
  jobApplications?: JobApplicationRecord[];
  knowledgeBookmarks?: KnowledgeBookmark[];
  mistakeLogs?: MistakeLogEntry[];
  sprintPaused?: boolean;
  sprintStartDate?: string; // YYYY-MM-DD
  studyPlanHorizon?: 30 | 60 | 90;
  studyPlanCompletedTaskIds?: string[];
  studyPlanCustomDates?: Record<string, string>; // taskId -> YYYY-MM-DD (rebalanced)
  calendarActivityLog?: Record<string, CalendarActivityEntry[]>; // YYYY-MM-DD -> entries
  customCalendarEvents?: CustomCalendarEvent[];
  lastActiveContext?: {
    tab: 'bank' | 'leetneet' | 'companywise';
    trackId: TrackId;
    page: number;
    questionId?: string;
    companyRoleId?: 'data-engineer' | 'cloud-engineer-data-ai';
    updatedAt: string;
  };
}

export interface McqGlossaryTerm {
  term: string;
  definition: string;
}

export interface McqBriefing {
  whatIsThisTopic: {
    sectionDefinition: string;
    explanation: string;
    keyTerms: McqGlossaryTerm[];
  };
  workedExample: {
    sectionDefinition: string;
    title: string;
    input: string;
    transformation: string;
    output: string;
  };
  howToDoIt: {
    sectionDefinition: string;
    steps: Array<{
      stepTitle: string;
      detail: string;
      keyTerms?: McqGlossaryTerm[];
    }>;
  };
  howToApproach: {
    sectionDefinition: string;
    clarifyingChecks: string[];
    baselineToOptimal: string;
    commonTraps: string[];
  };
}

export interface McqDebrief {
  whyCorrectWorks: string;
  whyOptionsFail: [string, string, string, string];
  interviewerFollowUp: string;
}

export interface McqQuestion {
  id: string;
  setId: string;
  trackId: TrackId;
  numberInSet: number;
  difficulty: Difficulty;
  conceptTag: string;
  scenarioPrompt: string;
  codeSnippet?: string;
  codeLanguage?: 'sql' | 'python' | 'pyspark' | 'bash' | 'json' | 'yaml' | 'text';
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  debrief: McqDebrief;
}

export interface McqSet {
  id: string;
  setNumber: number;
  trackId: TrackId;
  trackSetIndex: number;
  title: string;
  focusSummary: string;
  briefing: McqBriefing;
  questions: McqQuestion[];
}

export interface AiProviderSettings {
  provider: 'gemini' | 'openai' | 'anthropic' | 'openrouter';
  customApiKey: string;
  customModel: string;
}

export interface QuestionBankFilterState {
  searchQuery: string;
  selectedDiffs: Difficulty[];
  selectedCompanies: string[];
  selectedConcept: string;
  selectedPattern: 'ALL' | DsaPattern;
  selectedSubCluster: string;
  selectedApproachType: string;
  selectedDomain: string;
  selectedDataFormat: string;
  sortOrder: 'shuffled' | 'clustered';
  statusFilter: 'all' | 'solved' | 'unsolved';
  confidenceFilter: 'ALL' | StudyConfidenceTag;
  page: number;
}

export type ShutdownSprintSlotType =
  | 'de-concept'
  | 'sql-1'
  | 'sql-2'
  | 'python'
  | 'dsa'
  | 'pyspark'
  | 'modeling'
  | 'sysdesign'
  | 'wildcard';

export interface ShutdownSprintItemSpec {
  id: string;
  dayNumber: number;
  slotIndex: number;
  slotType: ShutdownSprintSlotType;
  slotLabel: string;
  questionId: string;
  quickNote: string;
  actionType?: 'question' | 'mock-45' | 'mistake-vault' | 'carl-stories';
}

export interface ShutdownSprintDaySpec {
  dayNumber: number;
  dateIso: string;
  dateLabel: string;
  shortDate: string;
  conceptTitle: string;
  domainTag: string;
  phaseNote: string;
  items: ShutdownSprintItemSpec[];
}

export interface ShutdownSprintSpeakAloudCheck {
  clarify: boolean;
  approach: boolean;
  scale10Tb: boolean;
}

export interface ShutdownSprintState {
  activeDay: number;
  completedItemIds: string[];
  speakAloudByKey: Record<string, ShutdownSprintSpeakAloudCheck>;
  notesByDay: Record<number, string>;
  conceptHighlightsByDay?: Record<number, string[]>;
  conceptReadProgressByDay?: Record<number, number>;
  activityDates: Record<string, number>;
  streakDays: number;
  updatedAt: string;
}

