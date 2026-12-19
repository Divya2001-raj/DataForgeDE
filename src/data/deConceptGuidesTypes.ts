import { ShutdownSprintSlotType } from '../types/platform';

export type PlaybookLayerId =
  | 'sql'
  | 'python'
  | 'dsa'
  | 'pyspark'
  | 'modeling'
  | 'sysdesign'
  | 'cloud'
  | 'ai';

export interface PlaybookLayerMeta {
  id: PlaybookLayerId;
  label: string;
  shortLabel: string;
  bridgeSlot: ShutdownSprintSlotType;
}

export const PLAYBOOK_LAYERS: PlaybookLayerMeta[] = [
  { id: 'sql', label: 'SQL', shortLabel: 'SQL', bridgeSlot: 'sql-2' },
  { id: 'python', label: 'Python', shortLabel: 'Python', bridgeSlot: 'python' },
  { id: 'dsa', label: 'DSA', shortLabel: 'DSA', bridgeSlot: 'dsa' },
  { id: 'pyspark', label: 'PySpark', shortLabel: 'PySpark', bridgeSlot: 'pyspark' },
  { id: 'modeling', label: 'Data Modeling', shortLabel: 'Modeling', bridgeSlot: 'modeling' },
  { id: 'sysdesign', label: 'System Design', shortLabel: 'Sys Design', bridgeSlot: 'sysdesign' },
  { id: 'cloud', label: 'Cloud & Platform', shortLabel: 'Cloud', bridgeSlot: 'wildcard' },
  { id: 'ai', label: 'AI / LLM & RAG', shortLabel: 'AI / RAG', bridgeSlot: 'wildcard' },
];

export interface ContrastItem {
  term: string;
  meaning: string;
  guarantee: string;
  example: string;
}

export interface LifecycleStep {
  step: string;
  title: string;
  detail: string;
}

export interface ExampleTable {
  caption: string;
  columns: string[];
  rows: string[][];
}

export interface BeforeAfterExample {
  scenario: string;
  rawInput: ExampleTable;
  naiveLabel: string;
  naiveCode: string;
  naiveOutput: ExampleTable;
  whyBroken: string;
  correctLabel: string;
  correctCode: string;
  correctOutput: ExampleTable;
  whyCorrect: string;
}

export interface PlaybookEntry {
  layer: PlaybookLayerId;
  pattern: string;
  language: string;
  codeExample: string;
  keyTrap: string;
  whenToPick: string;
  complexityOrSla?: string;
}

export interface ProductionTrap {
  title: string;
  severity: 'High' | 'Critical' | 'Medium';
  symptom: string;
  rootCause: string;
  fix: string;
}

export interface InterviewQa {
  question: string;
  signal: string;
  modelAnswer: string;
}

export interface FollowUpProbeGroup {
  topic: string;
  probes: Array<{
    probe: string;
    trapToAvoid: string;
    answer: string;
  }>;
}

export interface DoDontRow {
  doItem: string;
  dontItem: string;
}

export interface DeConceptGuide {
  dayNumber: number;
  questionId: string;
  title: string;
  subtitle: string;
  domainTag: string;
  estimatedReadMinutes: number;
  definition: {
    plainEnglish: string;
    analogy: string;
    whyItMatters: string[];
    contrasts: ContrastItem[];
  };
  underTheHood: {
    summary: string;
    lifecycle: LifecycleStep[];
    semantics: Array<{ name: string; detail: string }>;
    tieBreakerRule: string;
  };
  beforeAfter: BeforeAfterExample;
  playbook: PlaybookEntry[];
  traps: ProductionTrap[];
  interviewQas: InterviewQa[];
  followUps: FollowUpProbeGroup[];
  cheatSheet: {
    explainOutLoud: string[];
    doDont: DoDontRow[];
  };
}
