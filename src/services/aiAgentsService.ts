import { ALL_QUESTIONS, QUESTIONS_BY_TRACK } from '../data/questions';
import { STUDY_PLAN_TASKS } from '../data/studyPlan';
import { TRACKS } from '../data/tracks';
import { Question, Sm2ReviewItem, TrackId, UserProgressState } from '../types/platform';
import {
  addDaysToIso,
  computeStudyPlanTaskDate,
  getDefaultTargetInterviewDate,
  getTodayIso,
  loadProviderSettings,
} from '../utils/storage';
import {
  analyzeCodeOrQuerySnippet,
  generateOfflineTechnicalResponse,
  isWorkspaceMetaQuery,
} from './offlineTechnicalKnowledge';

export type QuestionMentorMode =
  | 'word-by-word'
  | 'concept-syntax'
  | 'data-model'
  | 'approach'
  | 'next-step'
  | 'from-scratch'
  | 'debug'
  | 'hint'
  | 'edge-cases'
  | 'quiz'
  | 'general';

export interface QuestionMentorContext {
  questionId: string;
  kind: 'workspace' | 'mcq';
  title: string;
  trackId: TrackId;
  trackLabel: string;
  difficulty: string;
  concept: string;
  prompt: string;
  activeWorkspaceTab?: 'solve' | 'learn' | 'solution' | 'mcq';
  domainLabel?: string;
  dataFormatLabel?: string;
  fivePartSummary?: {
    wordByWord: string[];
    grain: string;
    syntaxPattern: string;
    engineerSteps: string[];
  };
  tableSchemas?: string;
  sampleRowsSummary?: string;
  userCodeOrQuery?: string;
  executionErrorOrResult?: string;
  selectedMcqOption?: string;
  mcqDebriefSummary?: string;
  learnTerms?: Array<{ term: string; what: string; analogy?: string }>;
  stepByStepSummary?: string[];
  pitfalls?: string[];
  hintText?: string;
  followUpQuestion?: string;
  optimalComplexity?: string;
  arcContext?: {
    arcTitle: string;
    domainLabel: string;
    stepNumber: number;
    currentDiscipline: string;
    nextDiscipline?: string;
    nextQuestionTitle?: string;
    bridgeExplanation: string;
  };
}

export interface AgentActionButton {
  id: string;
  type:
    | 'add-calendar'
    | 'save-kb'
    | 'open-study-plan'
    | 'open-question'
    | 'open-calendar'
    | 'open-job-tracker'
    | 'open-mocks';
  label: string;
  calendarPayload?: {
    title: string;
    date: string;
    category: 'goal' | 'interview' | 'mock' | 'reminder';
    notes?: string;
    trackId?: TrackId;
  };
  kbPayload?: {
    title: string;
    concept: string;
    content: string;
  };
  questionId?: string;
}

export interface WorkspaceSnapshotData {
  solvedCount: number;
  totalQuestions: number;
  streakDays: number;
  longestStreakDays: number;
  dailyTarget: number;
  todayActivityCount: number;
  targetInterviewDate: string;
  studyHorizon: 30 | 60 | 90;
  completedTasks: number;
  totalTasks: number;
  overdueTasksCount: number;
  nextStudyTask?: { id: string; title: string; dayWindow: string; targetTrackId: TrackId };
  dueSm2Items: Sm2ReviewItem[];
  weakestTracks: Array<{
    trackId: TrackId;
    name: string;
    solved: number;
    total: number;
    pct: number;
    recommendedQuestion?: Question;
  }>;
  topBlindSpots: Array<{ tag: string; count: number }>;
  jobAppsCount: number;
  upcomingJobsSummary: string;
  jdMissingKeywords: string[];
  savedNotesCount: number;
  bookmarksCount: number;
  mistakeLogsCount: number;
  mocksCompleted: number;
  avgMockScore: number | null;
  summaryText: string;
}

const CORE_JD_KEYWORDS = [
  'BigQuery',
  'Dataflow',
  'Pub/Sub',
  'PySpark',
  'Snowflake',
  'Databricks',
  'dbt',
  'Airflow',
  'Vertex AI',
  'SCD Type 2',
  'Star Schema',
  'Window Functions',
  'Kafka',
  'Terraform',
  'RAG',
];

export function buildWorkspaceSnapshot(progress: UserProgressState): WorkspaceSnapshotData {
  const todayIso = getTodayIso();
  const solvedSet = new Set(progress.solvedQuestionIds);
  const studyHorizon =
    progress.studyPlanHorizon === 60 || progress.studyPlanHorizon === 90
      ? progress.studyPlanHorizon
      : 30;
  const horizonTasks = STUDY_PLAN_TASKS.filter((t) => t.horizon === studyHorizon);
  const completedTaskSet = new Set(progress.studyPlanCompletedTaskIds || []);

  let overdueTasksCount = 0;
  let nextStudyTask: WorkspaceSnapshotData['nextStudyTask'];
  for (const t of horizonTasks) {
    const done = completedTaskSet.has(t.id);
    if (!done && !nextStudyTask) {
      nextStudyTask = {
        id: t.id,
        title: t.title,
        dayWindow: t.dayWindow,
        targetTrackId: t.targetTrackId,
      };
    }
    const scheduled = computeStudyPlanTaskDate(
      t,
      horizonTasks,
      progress.sprintStartDate,
      progress.studyPlanCustomDates
    );
    if (!done && scheduled < todayIso) {
      overdueTasksCount += 1;
    }
  }

  const dueSm2Items = Object.values(progress.sm2Queue || {})
    .filter((item) => item.nextReviewDate <= todayIso)
    .sort((a, b) => a.nextReviewDate.localeCompare(b.nextReviewDate));

  const trackStats = TRACKS.map((track) => {
    const list = QUESTIONS_BY_TRACK[track.id] || [];
    const solved = list.filter((q) => solvedSet.has(q.id)).length;
    const total = list.length;
    const pct = total > 0 ? Math.round((solved / total) * 100) : 0;
    const recommendedQuestion = list.find((q) => !solvedSet.has(q.id)) || list[0];
    return {
      trackId: track.id,
      name: track.shortName,
      solved,
      total,
      pct,
      recommendedQuestion,
    };
  })
    .filter((t) => t.total > 0)
    .sort((a, b) => a.pct - b.pct);

  const weakestTracks = trackStats.slice(0, 3);

  const topBlindSpots = Object.values(progress.blindSpotCounts || {})
    .sort((a, b) => b.count - a.count)
    .slice(0, 4)
    .map((b) => ({ tag: b.tag, count: b.count }));

  const jobs = progress.jobApplications || [];
  const upcomingJobsSummary =
    jobs
      .slice(0, 3)
      .map((j) => `${j.company} ${j.roleTitle} (${j.stage}, target ${j.targetDate || 'TBD'})`)
      .join('; ') || 'No active job applications logged yet';

  const solvedTextCorpus = ALL_QUESTIONS.filter((q) => solvedSet.has(q.id))
    .map((q) => `${q.title} ${q.concept} ${q.tags.join(' ')}`)
    .join(' ')
    .toLowerCase();

  const allJdText = jobs.map((j) => j.jdText).join(' ').toLowerCase();
  const jdMissingKeywords = CORE_JD_KEYWORDS.filter((kw) => {
    const kLower = kw.toLowerCase();
    return (allJdText.includes(kLower) || allJdText.length === 0) && !solvedTextCorpus.includes(kLower);
  }).slice(0, 5);

  const mockHistory = progress.mockHistory || [];
  const avgMockScore =
    mockHistory.length > 0
      ? Math.round(mockHistory.reduce((s, m) => s + m.score, 0) / mockHistory.length)
      : null;

  const targetInterviewDate = progress.targetInterviewDate || getDefaultTargetInterviewDate();
  const todayActivityCount = progress.activityDates?.[todayIso] || 0;

  const summaryText = [
    `Solved: ${progress.solvedQuestionIds.length}/${ALL_QUESTIONS.length} questions`,
    `Streak: ${progress.streakDays} days (longest ${progress.longestStreakDays}d), Today: ${todayActivityCount}/${progress.dailyTarget} daily goal`,
    `Study Plan (${studyHorizon}-Day): ${completedTaskSet.size}/${horizonTasks.length} completed, ${overdueTasksCount} overdue`,
    `Target Interview Date: ${targetInterviewDate}`,
    `Due SM-2 Revisions: ${dueSm2Items.length} (${dueSm2Items.slice(0, 3).map((x) => x.title).join(', ') || 'None'})`,
    `Weakest Tracks: ${weakestTracks.map((w) => `${w.name} ${w.solved}/${w.total} (${w.pct}%)`).join(' | ')}`,
    `Recurring Blind Spots: ${topBlindSpots.map((b) => `${b.tag} (${b.count}x)`).join(', ') || 'None yet'}`,
    `Mocks Completed: ${mockHistory.length}${avgMockScore !== null ? ` (avg ${avgMockScore}/100)` : ''}`,
    `Job Pipeline (${jobs.length}): ${upcomingJobsSummary}`,
    `JD Priority Keywords to Cover: ${jdMissingKeywords.join(', ') || 'On track'}`,
    `Knowledge Base: ${(progress.savedNotes || []).length} notes, ${(progress.knowledgeBookmarks || []).length} bookmarks, ${(progress.mistakeLogs || []).length} mistake logs`,
  ].join('\n');

  return {
    solvedCount: progress.solvedQuestionIds.length,
    totalQuestions: ALL_QUESTIONS.length,
    streakDays: progress.streakDays,
    longestStreakDays: progress.longestStreakDays,
    dailyTarget: progress.dailyTarget,
    todayActivityCount,
    targetInterviewDate,
    studyHorizon,
    completedTasks: horizonTasks.filter((t) => completedTaskSet.has(t.id)).length,
    totalTasks: horizonTasks.length,
    overdueTasksCount,
    nextStudyTask,
    dueSm2Items,
    weakestTracks,
    topBlindSpots,
    jobAppsCount: jobs.length,
    upcomingJobsSummary,
    jdMissingKeywords,
    savedNotesCount: (progress.savedNotes || []).length,
    bookmarksCount: (progress.knowledgeBookmarks || []).length,
    mistakeLogsCount: (progress.mistakeLogs || []).length,
    mocksCompleted: mockHistory.length,
    avgMockScore,
    summaryText,
  };
}

function buildLocalQuestionMentorReply(
  mode: QuestionMentorMode,
  userMessage: string,
  ctx: QuestionMentorContext
): string {
  const lower = userMessage.toLowerCase();

  // When the user types a free-form custom prompt ('general'), answer THAT exact prompt directly first
  if (mode === 'general') {
    const isAskingAboutHint = /\b(hint|nudge|no spoiler)\b/i.test(lower);
    const isAskingAboutQuiz = /\b(quiz me|test me)\b/i.test(lower);
    const isAskingAboutEdge = /\b(edge case|failure trap|pitfall)\b/i.test(lower);
    const isAskingAboutScratch = /\bexplain this (problem|question) from scratch\b/i.test(lower);

    if (!isAskingAboutHint && !isAskingAboutQuiz && !isAskingAboutEdge && !isAskingAboutScratch) {
      const directTechnical = generateOfflineTechnicalResponse(userMessage, ctx);
      if (directTechnical) {
        return directTechnical.reply;
      }
    }
  }

  const effectiveMode: QuestionMentorMode =
    mode !== 'general'
      ? mode
      : lower.includes('word-by-word') || lower.includes('word by word') || lower.includes('clause')
      ? 'word-by-word'
      : lower.includes('syntax') || lower.includes('dialect')
      ? 'concept-syntax'
      : lower.includes('data model') || lower.includes('grain') || lower.includes('schema')
      ? 'data-model'
      : lower.includes('connect') || lower.includes('next step') || lower.includes('project arc')
      ? 'next-step'
      : lower.includes('approach') || lower.includes('clarify')
      ? 'approach'
      : lower.includes('hint') || lower.includes('no spoiler')
      ? 'hint'
      : lower.includes('fail') || lower.includes('error') || lower.includes('bug') || lower.includes('wrong') || lower.includes('debug')
      ? 'debug'
      : lower.includes('edge') || lower.includes('trap') || lower.includes('null')
      ? 'edge-cases'
      : lower.includes('quiz') || lower.includes('test me')
      ? 'quiz'
      : 'from-scratch';

  const schemaSummary = ctx.tableSchemas
    ? ctx.tableSchemas
        .split('\n')
        .filter((l) => /CREATE TABLE|^\s*[a-z_]+\s+[A-Z]/i.test(l))
        .slice(0, 6)
        .join('\n')
    : '';

  if (effectiveMode === 'hint') {
    const step1 = ctx.stepByStepSummary?.[0] || `Break down the input grain for "${ctx.title}" before writing joins or loops.`;
    const step2 = ctx.stepByStepSummary?.[1] || `Use ${ctx.concept} to narrow down candidate rows/states cleanly.`;
    return [
      `### Non-Spoiler Hint for **${ctx.title}**`,
      ctx.hintText ? `**First Nudge:** ${ctx.hintText}` : `**First Nudge:** Focus on the exact grain required by the output (${ctx.concept}).`,
      `**Next Two Thinking Steps:**`,
      `- **Step 1:** ${step1}`,
      `- **Step 2:** ${step2}`,
      ctx.kind === 'mcq'
        ? `- **Elimination Check:** Re-read the constraints in the scenario and rule out any option that ignores durability, latency SLAs, or partition boundaries.`
        : `- **Checkpoint:** Verify your intermediate output on 2–3 rows from ${ctx.sampleRowsSummary ? 'the sample data' : 'a hand-traced input'} before finalizing.`,
      `*Want the next nudge? Paste your current thought or line you're stuck on and I will keep it spoiler-free.*`,
    ].join('\n\n');
  }

  if (effectiveMode === 'debug') {
    if (ctx.kind === 'mcq') {
      const choiceText = ctx.selectedMcqOption
        ? `You currently selected: **${ctx.selectedMcqOption}**.`
        : 'You have not locked in an option yet.';
      return [
        `### Debugging Your Choice on **${ctx.title}**`,
        choiceText,
        ctx.mcqDebriefSummary
          ? `**Why It Works / Fails:**\n${ctx.mcqDebriefSummary}`
          : `**Debug Checklist for ${ctx.concept || ctx.trackLabel || 'Data Engineering'}:** Check whether your chosen option handles fault-tolerance, cost/scan efficiency, and data correctness under production scale.`,
        ctx.followUpQuestion ? `**Verify Understanding:** ${ctx.followUpQuestion}` : '',
      ]
        .filter(Boolean)
        .join('\n\n');
    }

    const code = (ctx.userCodeOrQuery || '').trim();
    const err = (ctx.executionErrorOrResult || '').trim();
    const diagnostics = analyzeCodeOrQuerySnippet(code, err, ctx.trackId);

    if (!code || code.length < 18) {
      diagnostics.unshift(
        'Your editor is still nearly empty—start by selecting or iterating over the main input entity so we have concrete logic to trace.'
      );
    }

    return [
      `### Code & Query Diagnosis — **${ctx.title}**`,
      diagnostics.map((d) => `- ${d}`).join('\n'),
      ctx.sampleRowsSummary ? `**Test Against Active Data:**\n${ctx.sampleRowsSummary}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');
  }

  if (effectiveMode === 'edge-cases') {
    const pitfallsList =
      ctx.pitfalls && ctx.pitfalls.length > 0
        ? ctx.pitfalls
        : [
            'NULL / missing values inside filter, join, or divisor columns (`COALESCE` / `NULLIF`).',
            'Duplicate keys or tie-breakers when ordering timestamps or ranking rows.',
            'Empty input sets or single-row partitions returning empty vs zero.',
          ];
    return [
      `### Edge-Case Checklist for **${ctx.title}**`,
      `**Key Failure Traps to Guard Against:**`,
      pitfallsList.slice(0, 4).map((p, i) => `${i + 1}. ${p}`).join('\n'),
      schemaSummary ? `**Columns in Scope:**\n\`\`\`sql\n${schemaSummary}\n\`\`\`` : '',
      `**Quick Sanity Rule:** Run your logic mentally on (a) 0 rows, (b) duplicate keys with equal timestamps, and (c) unexpected \`NULL\` values in numeric fields.`,
    ]
      .filter(Boolean)
      .join('\n\n');
  }

  if (effectiveMode === 'quiz') {
    const term1 = ctx.learnTerms?.[0];
    return [
      `### Rapid Self-Quiz: **${ctx.title}**`,
      `1. **Concept Check (${ctx.concept}):** ${
        term1
          ? `In plain English, why does this problem rely on **${term1.term}** instead of a brute-force pass?`
          : `What is the exact output grain or invariant required by "${ctx.title}"?`
      }`,
      `2. **Interviewer Follow-Up:** ${
        ctx.followUpQuestion ||
        `If input volume grows 100x with skewed keys, what becomes the bottleneck in your current approach and how would you mitigate it?`
      }`,
      `*Reply with your short answers to questions 1 & 2 and I will grade them right against this problem!*`,
    ].join('\n\n');
  }

  if (effectiveMode === 'word-by-word') {
    const breakdownLines =
      ctx.fivePartSummary?.wordByWord && ctx.fivePartSummary.wordByWord.length > 0
        ? ctx.fivePartSummary.wordByWord
        : [
            `Scope & Entity (${ctx.domainLabel || ctx.trackLabel}): Focus on the exact unit of work requested by "${ctx.title}".`,
            `Core Operation (${ctx.concept}): Identify whether the prompt asks for ranking, sessionization, aggregation, deduplication, or spatial/vector filtering.`,
            `Output Constraint: Double-check sorting order, ties, NULL/zero preservation, and exact column names.`,
          ];
    return [
      `### Word-by-Word Prompt Meaning — **${ctx.title}**`,
      ctx.domainLabel || ctx.dataFormatLabel
        ? `**Domain & Workload:** ${ctx.domainLabel || ctx.trackLabel} · ${ctx.dataFormatLabel || 'Structured'}`
        : '',
      `**Clause-by-Clause Translation:**`,
      breakdownLines.map((line, idx) => `${idx + 1}. ${line}`).join('\n'),
      ctx.sampleRowsSummary ? `**Grounded in Your Active Sample Data:**\n${ctx.sampleRowsSummary}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');
  }

  if (effectiveMode === 'concept-syntax') {
    const primaryTerm = ctx.learnTerms?.[0];
    const syntax =
      ctx.fivePartSummary?.syntaxPattern ||
      (ctx.trackId.includes('sql')
        ? 'WITH ranked AS (SELECT ..., ROW_NUMBER() OVER (PARTITION BY grp ORDER BY ts DESC) AS rn FROM src) SELECT ... FROM ranked WHERE rn = 1'
        : 'def solve(items): ... # maintain bounded state and handle empty/null inputs cleanly');
    return [
      `### Concept & Syntax Breakdown — **${ctx.concept}**`,
      primaryTerm
        ? `**Plain-English Concept (${primaryTerm.term}):** ${primaryTerm.analogy ? `${primaryTerm.analogy} ` : ''}${primaryTerm.what}`
        : `**Plain-English Concept:** ${ctx.concept} transforms ${ctx.dataFormatLabel || 'raw'} input records cleanly without double-counting or scanning unnecessary data.`,
      `**Core Pattern / Syntax:**\n\`\`\`\n${syntax}\n\`\`\``,
      "**Dialect & Engine Note:** In Standard SQL/PostgreSQL, filter window rankings inside an outer CTE (`WHERE rn = 1`). BigQuery and Snowflake also support `QUALIFY` directly; in PySpark, prefer built-in `pyspark.sql.functions` over Python UDFs.",
    ]
      .filter(Boolean)
      .join('\n\n');
  }

  if (effectiveMode === 'data-model') {
    const grainText =
      ctx.fivePartSummary?.grain ||
      `One output row or return value per target entity/time bucket defined in "${ctx.title}".`;
    const pitfallsList =
      ctx.pitfalls && ctx.pitfalls.length > 0
        ? ctx.pitfalls.slice(0, 3)
        : [
            'Guard NULL keys and zero denominators with COALESCE / NULLIF.',
            'Handle tied timestamps or duplicate CDC events with a deterministic secondary sort key.',
            'Preserve zero-activity entities via LEFT JOIN where required.',
          ];
    return [
      `### Data Model & Grain Analysis — **${ctx.title}**`,
      `**Target Output Grain:** ${grainText}`,
      schemaSummary
        ? `**Entities & Columns in Scope:**\n\`\`\`sql\n${schemaSummary}\n\`\`\``
        : ctx.sampleRowsSummary
        ? `**Input Relation Snapshot:**\n${ctx.sampleRowsSummary}`
        : '',
      `**Modeling & Edge-Case Guardrails (${ctx.dataFormatLabel || 'Structured'}):**`,
      pitfallsList.map((p, i) => `${i + 1}. ${p}`).join('\n'),
    ]
      .filter(Boolean)
      .join('\n\n');
  }

  if (effectiveMode === 'approach') {
    const steps =
      ctx.fivePartSummary?.engineerSteps && ctx.fivePartSummary.engineerSteps.length > 0
        ? ctx.fivePartSummary.engineerSteps
        : ctx.stepByStepSummary && ctx.stepByStepSummary.length > 0
        ? ctx.stepByStepSummary
        : [
            `Lock down output grain and tie-breaker expectations on ${ctx.domainLabel || ctx.trackLabel}.`,
            `Filter corrupt/NULL inputs early and isolate the minimal working columns.`,
            `Implement the ${ctx.concept} core logic and test Happy Path, Ties/Scale, and Empty/NULL cases.`,
          ];
    return [
      `### How a Senior DE Approaches **${ctx.title}**`,
      `**Step 1 — Clarify Ambiguities:** Confirm exact grain, whether zero-activity entities stay included, tie-breaker order, and late/NULL handling for ${ctx.dataFormatLabel || 'this workload'}.`,
      `**Step 2 — Execution Plan:**`,
      steps.map((s, i) => `${i + 1}. ${s}`).join('\n'),
      ctx.optimalComplexity
        ? `**Step 3 — Scale & Complexity Target:** ${ctx.optimalComplexity}`
        : `**Step 3 — Scale & Complexity Target:** Aim for single-pass filtering, partition pruning before joins, and bounded shuffle memory.`,
      ctx.followUpQuestion ? `**Expected Follow-Up Question:** ${ctx.followUpQuestion}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');
  }

  if (effectiveMode === 'next-step') {
    const arc = ctx.arcContext;
    return [
      `### How This Connects Next — **${arc?.arcTitle || ctx.domainLabel || ctx.title}**`,
      arc
        ? `**Current Arc Position:** Step ${arc.stepNumber} of 4 (**${arc.currentDiscipline}**) in **${arc.domainLabel}**.`
        : `**Current Pipeline Stage:** **${ctx.concept}** inside **${ctx.domainLabel || ctx.trackLabel}**.`,
      `**Direct Pipeline Bridge:** ${
        arc?.bridgeExplanation ||
        `The exact output grain, keys, and invariants established in "${ctx.title}" prevent fan-out and skew in downstream Data Modeling and PySpark/Streaming pipelines.`
      }`,
      arc?.nextQuestionTitle
        ? `**Up Next (Step ${Math.min(4, arc.stepNumber + 1)} · ${arc.nextDiscipline}):** Open **${arc.nextQuestionTitle}** using the Connected Chain bar at the top of the workspace or inside Learn.`
        : `**Capstone Complete:** You are at Step 4 of this Project Arc—double-check how upstream SQL grain and Python validation feed your architecture.`,
    ]
      .filter(Boolean)
      .join('\n\n');
  }

  // 'from-scratch' or general
  const primaryTerm = ctx.learnTerms?.[0];
  const secondaryTerm = ctx.learnTerms?.[1];
  return [
    `### From-Scratch Breakdown — **${ctx.title}**`,
    `**1. What This Problem Asks:** ${ctx.prompt.slice(0, 260)}${ctx.prompt.length > 260 ? '…' : ''}`,
    primaryTerm
      ? `**2. Plain-English Core Concept (${primaryTerm.term}):** ${primaryTerm.analogy ? `${primaryTerm.analogy} ` : ''}${primaryTerm.what}`
      : `**2. Plain-English Core Concept (${ctx.concept}):** Start by identifying the exact unit of output (one row/item per group or key) and transforming the raw inputs step-by-step.`,
    secondaryTerm ? `**Key Building Block (${secondaryTerm.term}):** ${secondaryTerm.what}` : '',
    ctx.sampleRowsSummary ? `**3. Grounded in Your Sample Input:**\n${ctx.sampleRowsSummary}` : '',
    ctx.optimalComplexity ? `**Target Scale Profile:** ${ctx.optimalComplexity}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');
}

export async function askQuestionMentor(params: {
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
  mode: QuestionMentorMode;
  context: QuestionMentorContext;
}): Promise<{
  reply: string;
  modelUsed: string;
  isLiveGemini: boolean;
}> {
  const userMessage = params.messages[params.messages.length - 1]?.content || '';
  const stored = loadProviderSettings();

  const payload = {
    messages: params.messages,
    mentorMode: params.mode,
    questionContext: {
      questionId: params.context.questionId,
      title: params.context.title,
      track: params.context.trackLabel,
      difficulty: params.context.difficulty,
      concept: params.context.concept,
      prompt: params.context.prompt,
      activeWorkspaceTab: params.context.activeWorkspaceTab || 'solve',
      domainLabel: params.context.domainLabel,
      dataFormatLabel: params.context.dataFormatLabel,
      fivePartSummary: params.context.fivePartSummary,
      tableSchemas: params.context.tableSchemas,
      sampleRowsSummary: params.context.sampleRowsSummary,
      userCodeOrQuery: params.context.userCodeOrQuery,
      selectedMcqOption: params.context.selectedMcqOption,
      executionErrorOrResult: params.context.executionErrorOrResult,
      arcContext: params.context.arcContext,
      learnTermsSummary: params.context.learnTerms
        ?.map((t) => `${t.term}: ${t.what}`)
        .join(' | '),
    },
    providerConfig: {
      provider: stored.provider,
      model: stored.customModel,
      apiKey: stored.customApiKey || undefined,
    },
  };

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 12000);
    const res = await fetch('/api/ai/question-mentor', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    window.clearTimeout(timer);

    if (res.ok) {
      const data = (await res.json()) as {
        reply?: string;
        modelUsed?: string;
        fallbackRequired?: boolean;
        live?: boolean;
      };
      if (!data.fallbackRequired && data.reply && data.reply.trim().length > 0) {
        return {
          reply: data.reply.trim(),
          modelUsed: data.modelUsed || 'gemini-4-hydrogen',
          isLiveGemini: Boolean(data.live),
        };
      }
    }
  } catch {
    // Graceful offline / static fallback
  }

  return {
    reply: buildLocalQuestionMentorReply(params.mode, userMessage, params.context),
    modelUsed: 'Local Question Mentor (Offline Ready)',
    isLiveGemini: false,
  };
}

export function buildWorkspaceAgentActions(
  snapshot: WorkspaceSnapshotData,
  userPrompt: string,
  replyText: string,
  topicContext?: { matchedTopicTitle?: string; relatedQuestion?: Question }
): AgentActionButton[] {
  const lower = `${userPrompt} ${replyText}`.toLowerCase();
  const isMeta = isWorkspaceMetaQuery(userPrompt);
  const actions: AgentActionButton[] = [];
  const weakest = snapshot.weakestTracks[0];
  const recommendedQ = topicContext?.relatedQuestion || weakest?.recommendedQuestion;
  const tomorrowIso = addDaysToIso(getTodayIso(), 1);
  const topicTitle = topicContext?.matchedTopicTitle;

  if (recommendedQ) {
    actions.push({
      id: `act-open-q-${Date.now()}`,
      type: 'open-question',
      label: topicContext?.relatedQuestion
        ? `Practice Related: ${recommendedQ.title.slice(0, 26)}${recommendedQ.title.length > 26 ? '…' : ''}`
        : `Open Recommended: ${recommendedQ.title.slice(0, 28)}${recommendedQ.title.length > 28 ? '…' : ''}`,
      questionId: recommendedQ.id,
    });
  }

  actions.push({
    id: `act-save-kb-${Date.now()}`,
    type: 'save-kb',
    label: topicTitle && !isMeta ? 'Save Notes to Knowledge Base' : 'Save to Knowledge Base',
    kbPayload: {
      title: topicTitle && !isMeta ? topicTitle : `Workspace Agent Strategy (${getTodayIso()})`,
      concept: topicTitle && !isMeta ? topicTitle : weakest ? weakest.name : 'Prep Strategy',
      content: replyText,
    },
  });

  actions.push({
    id: `act-add-cal-${Date.now()}`,
    type: 'add-calendar',
    label: 'Add to Master Calendar',
    calendarPayload: {
      title:
        topicTitle && !isMeta
          ? `Drill ${topicTitle}`
          : weakest
          ? `Drill ${weakest.name}: ${recommendedQ?.title || 'Core Focus Block'}`
          : 'DataForge Daily Prep Block',
      date: tomorrowIso,
      category: 'goal',
      trackId: recommendedQ?.trackId || weakest?.trackId,
      notes:
        topicTitle && !isMeta
          ? `Deep-dive practice on ${topicTitle}`
          : `Recommended by DataForge Workspace Agent (${snapshot.solvedCount}/${snapshot.totalQuestions} solved)`,
    },
  });

  if (isMeta) {
    actions.push({
      id: `act-study-plan-${Date.now()}`,
      type: 'open-study-plan',
      label: 'Jump to Study Plan',
    });

    if (lower.includes('job tracker') || lower.includes('my job') || lower.includes('jd ') || snapshot.jobAppsCount > 0) {
      actions.push({
        id: `act-jobs-${Date.now()}`,
        type: 'open-job-tracker',
        label: 'Open Job Tracker',
      });
    }

    if (snapshot.dueSm2Items.length > 0 || lower.includes('mock') || lower.includes('revision')) {
      actions.push({
        id: `act-mocks-${Date.now()}`,
        type: 'open-mocks',
        label: `Review SM-2 (${snapshot.dueSm2Items.length} due)`,
      });
    }
  }

  return actions.slice(0, 5);
}

function buildLocalWorkspaceAgentReply(
  userMessage: string,
  snap: WorkspaceSnapshotData
): {
  reply: string;
  matchedTopicTitle?: string;
  relatedQuestion?: Question;
} {
  // 1. Answer direct technical, concept, code, comparison, or interview-example prompts FIRST
  if (!isWorkspaceMetaQuery(userMessage)) {
    const technical = generateOfflineTechnicalResponse(userMessage);
    if (technical) {
      return technical;
    }
  }

  // 2. Only run workspace progress/planning briefings when the user asks about progress, plan, calendar, weak tracks, or jobs
  const lower = userMessage.toLowerCase();
  const weakest = snap.weakestTracks[0];
  const secondWeak = snap.weakestTracks[1];

  if (lower.includes('today') || lower.includes('focus') || lower.includes('study plan') || lower.includes('my plan') || lower.includes('what should i')) {
    return {
      reply: [
        `### Today’s Precision Focus Plan (${snap.studyHorizon}-Day Sprint)`,
        `- **Current Pace:** You’ve solved **${snap.solvedCount}/${snap.totalQuestions}** total questions with a **${snap.streakDays}-day streak** (${snap.todayActivityCount}/${snap.dailyTarget} done today toward target date **${snap.targetInterviewDate}**).`,
        snap.dueSm2Items.length > 0
          ? `- **1. Clear Due Spaced Repetition First (${snap.dueSm2Items.length} due):** Start with **${snap.dueSm2Items[0].title}** (due ${snap.dueSm2Items[0].nextReviewDate}).`
          : `- **1. SM-2 Queue Clear:** Zero overdue spaced-repetition cards right now!`,
        snap.overdueTasksCount > 0
          ? `- **2. Sprint Schedule Alert:** You have **${snap.overdueTasksCount} overdue sprint block(s)** — open Master Calendar to auto-rebalance them cleanly.`
          : snap.nextStudyTask
          ? `- **2. Next Study Plan Block:** ${snap.nextStudyTask.title} (${snap.nextStudyTask.dayWindow}).`
          : `- **2. Study Plan Status:** ${snap.completedTasks}/${snap.totalTasks} sprint blocks completed!`,
        weakest
          ? `- **3. Highest-Leverage Gap Drill:** **${weakest.name}** is currently at **${weakest.solved}/${weakest.total} (${weakest.pct}%)**. Open *${weakest.recommendedQuestion?.title || 'the next drill'}* next.`
          : '',
      ]
        .filter(Boolean)
        .join('\n\n'),
    };
  }

  if (lower.includes('weak') || lower.includes('blind') || lower.includes('gap') || lower.includes('revisit')) {
    return {
      reply: [
        `### Weakest Topics & Blind-Spot Audit`,
        `**Lowest Coverage Tracks Right Now:**`,
        snap.weakestTracks
          .map((w, i) => `${i + 1}. **${w.name}** — ${w.solved}/${w.total} solved (${w.pct}%)`)
          .join('\n'),
        snap.topBlindSpots.length > 0
          ? `**Recurring Mistake Patterns:**\n${snap.topBlindSpots.map((b) => `- ${b.tag} (${b.count} occurrence${b.count > 1 ? 's' : ''})`).join('\n')}`
          : `**Mistake Log Insight:** No recurring blind-spot flags logged yet—keep tagging edge-case traps as you practice!`,
        secondWeak
          ? `**Actionable Strategy:** Pair 2 drills from **${weakest?.name || 'SQL'}** with 1 scenario from **${secondWeak.name}** tomorrow and schedule an SM-2 check on your Master Calendar.`
          : '',
      ]
        .filter(Boolean)
        .join('\n\n'),
    };
  }

  if (lower.includes('job') || lower.includes('jd') || lower.includes('job pipeline')) {
    return {
      reply: [
        `### Job Pipeline & JD Skill-Gap Analysis`,
        `- **Active Applications (${snap.jobAppsCount}):** ${snap.upcomingJobsSummary}.`,
        snap.jdMissingKeywords.length > 0
          ? `- **High-Priority JD Keywords Not Yet Practiced Heavily:** ${snap.jdMissingKeywords.map((k) => `\`${k}\``).join(', ')}.`
          : `- **JD Alignment:** Your solved problems already touch core Google DE / Cloud Data & AI JD keywords!`,
        `- **Mock Readiness:** ${snap.mocksCompleted} timed mock${snap.mocksCompleted === 1 ? '' : 's'} completed${snap.avgMockScore !== null ? ` (average score **${snap.avgMockScore}/100**)` : ' — schedule Mock #01 to calibrate against Google L4/L5 expectations'}.`,
      ].join('\n\n'),
    };
  }

  if (lower.includes('calendar') || lower.includes('schedule')) {
    return {
      reply: [
        `### 7-Day Master Calendar Recommendation`,
        `- **SM-2 Reviews Due:** ${snap.dueSm2Items.length} item(s) waiting for reinforcement.`,
        `- **Overdue Sprint Tasks:** ${snap.overdueTasksCount} task(s) (${snap.completedTasks}/${snap.totalTasks} complete in ${snap.studyHorizon}-day plan).`,
        `- **Suggested Week Cadence:** Lock in 2 focused **${weakest?.name || 'SQL'}** blocks + 1 **timed Google Mock** before **${snap.targetInterviewDate}**, and click **Add to Master Calendar** below to save tomorrow’s block automatically.`,
      ].join('\n\n'),
    };
  }

  return {
    reply: [
      `### DataForge Workspace Briefing`,
      `- **Overall Readiness:** **${snap.solvedCount}/${snap.totalQuestions}** solved · **${snap.streakDays}d streak** · **${snap.mocksCompleted}** mocks completed · **${snap.savedNotesCount}** notes & **${snap.bookmarksCount}** bookmarks saved.`,
      weakest
        ? `- **Top Opportunity:** **${weakest.name}** (${weakest.solved}/${weakest.total}) has your largest upside before **${snap.targetInterviewDate}**.`
        : '',
      `- **Immediate Next Move:** Use the action buttons below to schedule tomorrow's study block on **Master Calendar**, save this summary to your **Knowledge Base**, or launch **${weakest?.recommendedQuestion?.title || 'your next recommended question'}**.`,
    ]
      .filter(Boolean)
      .join('\n\n'),
  };
}

export async function askWorkspaceAgent(params: {
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
  progress: UserProgressState;
}): Promise<{
  reply: string;
  modelUsed: string;
  isLiveGemini: boolean;
  actions: AgentActionButton[];
}> {
  const snapshot = buildWorkspaceSnapshot(params.progress);
  const userMessage = params.messages[params.messages.length - 1]?.content || '';
  const stored = loadProviderSettings();
  const topicHint = !isWorkspaceMetaQuery(userMessage)
    ? generateOfflineTechnicalResponse(userMessage)
    : null;

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 12000);
    const res = await fetch('/api/ai/workspace-agent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: params.messages,
        workspaceSummary: snapshot.summaryText,
        providerConfig: {
          provider: stored.provider,
          model: stored.customModel,
          apiKey: stored.customApiKey || undefined,
        },
      }),
      signal: controller.signal,
    });
    window.clearTimeout(timer);

    if (res.ok) {
      const data = (await res.json()) as {
        reply?: string;
        modelUsed?: string;
        fallbackRequired?: boolean;
        live?: boolean;
      };
      if (!data.fallbackRequired && data.reply && data.reply.trim().length > 0) {
        const reply = data.reply.trim();
        return {
          reply,
          modelUsed: data.modelUsed || 'gemini-4-hydrogen',
          isLiveGemini: Boolean(data.live),
          actions: buildWorkspaceAgentActions(snapshot, userMessage, reply, topicHint || undefined),
        };
      }
    }
  } catch {
    // Seamless offline / local fallback
  }

  const localResult = buildLocalWorkspaceAgentReply(userMessage, snapshot);
  return {
    reply: localResult.reply,
    modelUsed:
      localResult.matchedTopicTitle && !isWorkspaceMetaQuery(userMessage)
        ? 'DE Technical Knowledge (Offline Ready)'
        : 'Workspace Strategist (Offline Ready)',
    isLiveGemini: false,
    actions: buildWorkspaceAgentActions(snapshot, userMessage, localResult.reply, localResult),
  };
}
