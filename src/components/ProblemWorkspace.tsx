import React, { useEffect, useMemo, useRef, useState } from 'react';
import Editor from '@monaco-editor/react';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Database,
  Loader2,
  Lock,
  MessageSquareText,
  Pause,
  Play,
  RotateCcw,
  Save,
  Send,
  Sparkles,
  Table2,
  Timer,
  AlertTriangle,
  CheckCircle2,
  X,
  XCircle,
} from 'lucide-react';
import {
  ComplexityAttempt,
  DiscussionComment,
  MISTAKE_TAG_OPTIONS,
  MistakeTag,
  PlanContext,
  Problem,
  ProblemStatus,
  PySparkEvalResult,
  PythonEvalResult,
  SqlDialect,
  SqlEvalResult,
  SqlExecutionResult,
  SubmissionRecord,
  UserSettings,
} from '../data/types';
import {
  SPACE_COMPLEXITY_OPTIONS,
  TIME_COMPLEXITY_OPTIONS,
  evaluateComplexityAttempt,
} from '../data/complexityMetadata';
import {
  evaluateSqlAgainstCase,
  getActiveSqlEngineName,
  inspectSqlTable,
  runSqlWithSetup,
} from '../engines/sqlEngine';
import {
  SQL_DIALECT_LABELS,
  loadProblemDialect,
  saveProblemDialect,
  transpileSqlForLocalEngine,
} from '../engines/sqlDialectTranspiler';
import { SQL_TABLE_CATALOG } from '../engines/sqlDatasets';
import { runCustomPythonExpression, runPythonWithTests } from '../engines/pythonEngine';
import { validatePySparkCode } from '../engines/pysparkSimulator';
import {
  AiTutorPanel,
  BookmarkButton,
  DiagramSvg,
  DifficultyText,
  StatusIcon,
} from './shared';
import {
  DataTableGrid,
  LeftFixtureSection,
  SchemaAndInputSpecsPanel,
} from './FixtureViews';
import { getEffectiveTrack, isCodeExecutionTrack } from '../data/executionTrack';
import { applyPracticeLanguageConfigs } from '../lib/monacoOffline';

type LeftTab = 'description' | 'editorial' | 'submissions' | 'solutions' | 'discussion';
type BottomTab = 'results' | 'schema' | 'rubric' | 'ai';

const TIMER_PRESETS_MINUTES = [15, 30, 45] as const;

function FocusInterviewTimer() {
  const [open, setOpen] = useState(false);
  const [durationMin, setDurationMin] = useState<number>(30);
  const [remainingSec, setRemainingSec] = useState<number>(30 * 60);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const mins = String(Math.floor(remainingSec / 60)).padStart(2, '0');
  const secs = String(remainingSec % 60).padStart(2, '0');
  const isFinished = remainingSec === 0;
  const isLow = remainingSec > 0 && remainingSec <= 120;

  const selectPreset = (m: number) => {
    setDurationMin(m);
    setRemainingSec(m * 60);
    setRunning(false);
  };

  const resetTimer = () => {
    setRemainingSec(durationMin * 60);
    setRunning(false);
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        title="Focus / Interview Timer (15m / 30m / 45m)"
        aria-label="Open interview timer"
        className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-xs font-mono tabular-nums transition-colors cursor-pointer ${
          running
            ? isLow
              ? 'border-amber-400/60 bg-amber-400/15 text-amber-300'
              : 'border-[var(--accent)]/60 bg-[var(--accent)]/10 text-[var(--accent)]'
            : isFinished
            ? 'border-[var(--status-fail)]/60 bg-[var(--status-fail)]/15 text-[var(--status-fail)]'
            : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
        }`}
      >
        <Timer className="h-3.5 w-3.5 shrink-0" />
        {(running || remainingSec < durationMin * 60) && (
          <span>
            {mins}:{secs}
          </span>
        )}
      </button>
    );
  }

  return (
    <div className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-1.5 py-0.5 text-[11px]">
      <Timer
        className={`h-3.5 w-3.5 shrink-0 ${
          isFinished
            ? 'text-[var(--status-fail)]'
            : isLow
            ? 'text-amber-300'
            : running
            ? 'text-[var(--accent)]'
            : 'text-[var(--text-secondary)]'
        }`}
      />
      <span
        className={`font-mono text-xs font-semibold tabular-nums px-1 ${
          isFinished
            ? 'text-[var(--status-fail)]'
            : isLow
            ? 'text-amber-300'
            : 'text-[var(--text-primary)]'
        }`}
      >
        {isFinished ? '00:00' : `${mins}:${secs}`}
      </span>
      <div className="hidden sm:inline-flex items-center gap-0.5 border-l border-[var(--border-subtle)] pl-1">
        {TIMER_PRESETS_MINUTES.map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => selectPreset(m)}
            className={`rounded px-1 py-0.5 font-mono text-[10px] cursor-pointer ${
              durationMin === m
                ? 'bg-[var(--accent)]/20 text-[var(--accent)] font-semibold'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            {m}m
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={() => {
          if (isFinished) {
            setRemainingSec(durationMin * 60);
            setRunning(true);
          } else {
            setRunning((r) => !r);
          }
        }}
        title={running ? 'Pause timer' : 'Start timer'}
        aria-label={running ? 'Pause timer' : 'Start timer'}
        className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-panel-hover)] hover:text-[var(--text-primary)] cursor-pointer"
      >
        {running ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
      </button>
      <button
        type="button"
        onClick={resetTimer}
        title="Reset timer"
        aria-label="Reset timer"
        className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-panel-hover)] hover:text-[var(--text-primary)] cursor-pointer"
      >
        <RotateCcw className="h-3 w-3" />
      </button>
      <button
        type="button"
        onClick={() => setOpen(false)}
        title="Hide timer"
        aria-label="Hide timer"
        className="rounded p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
      >
        <X className="h-3 w-3" />
      </button>
    </div>
  );
}

export function ProblemWorkspace({
  problem,
  code,
  status,
  bookmarked,
  solutionUnlocked,
  hideSolutionForRetry,
  rubricChecks,
  submissions,
  comments,
  settings,
  onBack,
  onPrev,
  onNext,
  planContext,
  onNextDay,
  onBackToToday,
  onCodeChange,
  onSaveDraft,
  onResetDraft,
  onToggleBookmark,
  onUnlockSolution,
  onToggleRubricCheck,
  onRecordSubmission,
  onSaveComplexity,
  savedComplexity,
  onAddComment,
  activeDialect: controlledDialect,
  onDialectChange,
}: {
  problem: Problem;
  code: string;
  status: ProblemStatus;
  bookmarked: boolean;
  solutionUnlocked: boolean;
  hideSolutionForRetry?: boolean;
  rubricChecks: Record<string, boolean>;
  submissions: SubmissionRecord[];
  comments: DiscussionComment[];
  settings: UserSettings;
  onBack: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  planContext?: PlanContext | null;
  onNextDay?: () => void;
  onBackToToday?: () => void;
  onCodeChange: (newCode: string) => void;
  onSaveDraft: (newCode: string) => void;
  onResetDraft: () => void;
  onToggleBookmark: () => void;
  onUnlockSolution: () => void;
  onToggleRubricCheck: (itemId: string) => void;
  onRecordSubmission: (sub: Omit<SubmissionRecord, 'id' | 'createdAt'>, solved: boolean) => void;
  onSaveComplexity?: (attempt: ComplexityAttempt) => void;
  savedComplexity?: ComplexityAttempt;
  onAddComment: (text: string) => void;
  activeDialect?: SqlDialect;
  onDialectChange?: (dialect: SqlDialect) => void;
}) {
  const effectiveTrack = getEffectiveTrack(problem);
  const isCodeEngineTrack = isCodeExecutionTrack(effectiveTrack);
  const editorLanguage =
    effectiveTrack === 'SQL' ||
    effectiveTrack === 'Data Modelling' ||
    problem.prepareSection === 'Snowflake'
      ? 'sql'
      : effectiveTrack === 'Python' ||
        effectiveTrack === 'DSA' ||
        effectiveTrack === 'PySpark'
      ? 'python'
      : 'markdown';
  const editorFontSize = settings.fontSize || 13;
  const editorLineHeight = Math.round(editorFontSize * 1.55);
  const EDITOR_FONT_FAMILY = "'JetBrains Mono', monospace";
  const planIndex = planContext ? planContext.queue.indexOf(problem.id) : -1;
  const isInPlan = Boolean(planContext && planIndex >= 0);
  const isLastInPlan = Boolean(planContext && planIndex === planContext.queue.length - 1);
  const firstSqlSetup = problem.testCases?.[0]?.sqlSetup ?? '';
  const isStandaloneSqlTable =
    effectiveTrack === 'SQL' &&
    Boolean(firstSqlSetup) &&
    (problem.sqlTables ?? []).length > 0 &&
    (problem.sqlTables ?? []).some((t) => !SQL_TABLE_CATALOG.some((c) => c.name === t));

  const [leftTab, setLeftTab] = useState<LeftTab>('description');
  const [bottomTab, setBottomTab] = useState<BottomTab>(isCodeEngineTrack ? 'results' : 'rubric');
  const [hintsOpen, setHintsOpen] = useState<Record<number, boolean>>({});
  const [running, setRunning] = useState(false);
  const runningRef = useRef(false);
  const runRef = useRef<() => void>(() => {});
  const submitRef = useRef<() => void>(() => {});
  const saveRef = useRef<() => void>(() => {});
  const [saveToast, setSaveToast] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [expandedSubId, setExpandedSubId] = useState<string | null>(null);
  const [showSubDiff, setShowSubDiff] = useState(false);
  const [internalDialect, setInternalDialect] = useState<SqlDialect>(() =>
    loadProblemDialect(problem.id, problem.defaultDialect ?? 'postgresql')
  );
  const activeDialect = controlledDialect ?? internalDialect;
  const activeDialectMeta = problem.dialects?.[activeDialect];
  const liveTranspilePreview = useMemo(
    () => (effectiveTrack === 'SQL' ? transpileSqlForLocalEngine(code, activeDialect) : null),
    [effectiveTrack, code, activeDialect]
  );
  const [selectedMistakeTags, setSelectedMistakeTags] = useState<MistakeTag[]>([]);
  const [timeChoice, setTimeChoice] = useState<string>(() => {
    const prev = savedComplexity?.timeComplexity ?? '';
    if (!prev) return '';
    return (TIME_COMPLEXITY_OPTIONS as readonly string[]).includes(prev) ? prev : 'Custom';
  });
  const [timeCustom, setTimeCustom] = useState<string>(() => {
    const prev = savedComplexity?.timeComplexity ?? '';
    return prev && !(TIME_COMPLEXITY_OPTIONS as readonly string[]).includes(prev) ? prev : '';
  });
  const [spaceChoice, setSpaceChoice] = useState<string>(() => {
    const prev = savedComplexity?.spaceComplexity ?? '';
    if (!prev) return '';
    return (SPACE_COMPLEXITY_OPTIONS as readonly string[]).includes(prev) ? prev : 'Custom';
  });
  const [spaceCustom, setSpaceCustom] = useState<string>(() => {
    const prev = savedComplexity?.spaceComplexity ?? '';
    return prev && !(SPACE_COMPLEXITY_OPTIONS as readonly string[]).includes(prev) ? prev : '';
  });
  const [complexityNote, setComplexityNote] = useState<string>(savedComplexity?.note ?? '');
  const [complexityFeedback, setComplexityFeedback] = useState<ComplexityAttempt | null>(
    savedComplexity ?? null
  );
  const openedAtRef = useRef<number>(Date.now());

  const resolvedTimeInput = timeChoice === 'Custom' ? timeCustom.trim() : timeChoice;
  const resolvedSpaceInput = spaceChoice === 'Custom' ? spaceCustom.trim() : spaceChoice;
  const hasComplexityMeta = Boolean(
    problem.complexityQuestion ||
      problem.targetTimeComplexity ||
      problem.targetSpaceComplexity
  );

  function buildAndPersistComplexity(): ComplexityAttempt | undefined {
    if (!resolvedTimeInput && !resolvedSpaceInput && !complexityNote.trim()) {
      return undefined;
    }
    const evaluated = evaluateComplexityAttempt(
      resolvedTimeInput,
      resolvedSpaceInput,
      complexityNote,
      problem
    );
    setComplexityFeedback(evaluated);
    onSaveComplexity?.(evaluated);
    return evaluated;
  }

  const handleSelectDialect = (d: SqlDialect) => {
    saveProblemDialect(problem.id, d);
    setInternalDialect(d);
    onDialectChange?.(d);
  };

  // Split-pane sizing (desktop resizable)
  const [leftWidthPct, setLeftWidthPct] = useState(42);
  const [bottomHeightPct, setBottomHeightPct] = useState(38);
  const containerRef = useRef<HTMLDivElement>(null);
  const rightColRef = useRef<HTMLDivElement>(null);
  const editorContainerRef = useRef<HTMLDivElement>(null);
  const monacoEditorRef = useRef<{
    layout: () => void;
    focus?: () => void;
    getModel?: () => {
      getLanguageId: () => string;
      getLineContent: (lineNumber: number) => string;
    } | null;
    getSelections?: () => Array<{
      startLineNumber: number;
      endLineNumber: number;
      endColumn: number;
    }> | null;
    getAction?: (id: string) => unknown;
    getOption?: (id: number) => unknown;
    pushUndoStop?: () => void;
    executeEdits?: (
      source: string | null | undefined,
      edits: Array<{
        range: {
          startLineNumber: number;
          startColumn: number;
          endLineNumber: number;
          endColumn: number;
        };
        text: string;
      }>
    ) => boolean;
    trigger?: (source: string | null | undefined, handlerId: string, payload: unknown) => void;
  } | null>(null);
  const monacoApiRef = useRef<{
    editor: {
      remeasureFonts: () => void;
      setModelLanguage: (model: unknown, languageId: string) => void;
    };
    languages: Parameters<typeof applyPracticeLanguageConfigs>[0]['languages'];
  } | null>(null);
  const editorDisposablesRef = useRef<Array<{ dispose: () => void }>>([]);
  const toggleCommentRef = useRef<() => void>(() => {});
  const [editorDiag, setEditorDiag] = useState<{ languageId: string; readOnly: boolean } | null>(null);

  // Engine outputs (multi-case + custom input)
  const [activeCaseIdx, setActiveCaseIdx] = useState(0); // 0, 1, 2 for Case 1..3; 3 for Custom Input
  const [sqlCaseResults, setSqlCaseResults] = useState<SqlEvalResult[]>([]);
  const [sqlCustomResult, setSqlCustomResult] = useState<SqlExecutionResult | null>(null);
  const [pyEvalResult, setPyEvalResult] = useState<PythonEvalResult | null>(null);
  const [pyCustomResult, setPyCustomResult] = useState<{
    stdout: string;
    stderr: string;
    actual: string;
    runtimeMs: number;
    error?: string;
  } | null>(null);
  const [sparkEvalResult, setSparkEvalResult] = useState<PySparkEvalResult | null>(null);
  const [customSqlSetup, setCustomSqlSetup] = useState('');
  const [customPyExpr, setCustomPyExpr] = useState('');
  const [customSparkInput, setCustomSparkInput] = useState('');
  const [activeSqlEngine, setActiveSqlEngine] = useState<string>(getActiveSqlEngineName() ?? 'sql.js (pre-hydrated)');

  // Schema inspector (hydrated immediately on mount)
  const defaultTable =
    problem.sqlTables?.[0] ?? problem.datasets?.[0]?.name ?? SQL_TABLE_CATALOG[0].name;
  const [selectedTable, setSelectedTable] = useState(defaultTable);
  const [tableSample, setTableSample] = useState<SqlExecutionResult | null>(null);

  useEffect(() => {
    setLeftTab('description');
    setBottomTab(isCodeExecutionTrack(getEffectiveTrack(problem)) ? 'results' : 'rubric');
    setHintsOpen({});
    setActiveCaseIdx(0);
    setSqlCaseResults([]);
    setSqlCustomResult(null);
    setPyEvalResult(null);
    setPyCustomResult(null);
    setSparkEvalResult(null);
    setCustomSqlSetup('');
    setCustomPyExpr(problem.testCases?.[0]?.pythonExpression ?? problem.pythonTests?.[0]?.expression ?? 'solve()');
    setCustomSparkInput(
      problem.datasets?.[0]
        ? JSON.stringify(problem.datasets[0].sampleRows.slice(0, 2))
        : '[]'
    );
    setSelectedTable(problem.sqlTables?.[0] ?? problem.datasets?.[0]?.name ?? SQL_TABLE_CATALOG[0].name);
    setTableSample(null);
    setSelectedMistakeTags([]);
    const prevT = savedComplexity?.timeComplexity ?? '';
    setTimeChoice(
      !prevT
        ? ''
        : (TIME_COMPLEXITY_OPTIONS as readonly string[]).includes(prevT)
        ? prevT
        : 'Custom'
    );
    setTimeCustom(
      prevT && !(TIME_COMPLEXITY_OPTIONS as readonly string[]).includes(prevT) ? prevT : ''
    );
    const prevS = savedComplexity?.spaceComplexity ?? '';
    setSpaceChoice(
      !prevS
        ? ''
        : (SPACE_COMPLEXITY_OPTIONS as readonly string[]).includes(prevS)
        ? prevS
        : 'Custom'
    );
    setSpaceCustom(
      prevS && !(SPACE_COMPLEXITY_OPTIONS as readonly string[]).includes(prevS) ? prevS : ''
    );
    setComplexityNote(savedComplexity?.note ?? '');
    setComplexityFeedback(savedComplexity ?? null);
    setInternalDialect(loadProblemDialect(problem.id, problem.defaultDialect ?? 'postgresql'));
    openedAtRef.current = Date.now();
  }, [problem.id]);

  // Immediately hydrate live SQL table rows when inspecting SQL schema (fallback snapshot already renders on frame 0)
  useEffect(() => {
    if (effectiveTrack !== 'SQL') return;
    let cancelled = false;
    const isCustomTable =
      Boolean(firstSqlSetup) &&
      (problem.sqlTables ?? []).includes(selectedTable) &&
      !SQL_TABLE_CATALOG.some((c) => c.name === selectedTable);
    const safeTable = selectedTable.replace(/[^a-zA-Z0-9_]/g, '');
    const runner = isCustomTable && safeTable
      ? runSqlWithSetup(`SELECT * FROM ${safeTable} LIMIT 12;`, firstSqlSetup)
      : inspectSqlTable(selectedTable, 12);
    void runner.then((res) => {
      if (cancelled) return;
      if (!res.error) {
        setTableSample(res);
        setActiveSqlEngine(res.engine);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [selectedTable, effectiveTrack, problem.id, firstSqlSetup, problem.sqlTables]);

  const canViewSolution = !hideSolutionForRetry && (solutionUnlocked || status === 'solved');
  const anyHintRevealed = Object.values(hintsOpen).some(Boolean);
  const canRevealTargetComplexity =
    Boolean(complexityFeedback) ||
    submissions.length > 0 ||
    (!hideSolutionForRetry && (anyHintRevealed || canViewSolution));

  const checklistItems = useMemo(() => {
    if (problem.track === 'Data Modelling' && problem.rubric) {
      return problem.rubric.map((r) => ({ id: r.id, label: `${r.label} (${r.weight} pts)`, detail: r.description }));
    }
    if (problem.track === 'System Design' && problem.checklist13) {
      return problem.checklist13.map((text, idx) => ({ id: `sd-${idx}`, label: text, detail: '' }));
    }
    if (
      (problem.track === 'Data Engineering' ||
        problem.track === 'Senior DE' ||
        problem.track === 'AI / GenAI') &&
      problem.scenarioPoints
    ) {
      return problem.scenarioPoints.map((text, idx) => ({ id: `${problem.track === 'AI / GenAI' ? 'ai' : 'de'}-${idx}`, label: text, detail: '' }));
    }
    return [];
  }, [problem]);

  const latestErrorString = useMemo(() => {
    const failedSql = sqlCaseResults.find((r) => r.error || !r.passed);
    if (failedSql?.error) return failedSql.error;
    if (failedSql && !failedSql.passed) return failedSql.message;
    if (sqlCustomResult?.error) return sqlCustomResult.error;
    if (pyEvalResult?.error) return pyEvalResult.error;
    if (pyCustomResult?.error) return pyCustomResult.error;
    if (sparkEvalResult && !sparkEvalResult.passed) return sparkEvalResult.syntaxErrors.join('; ');
    return '';
  }, [sqlCaseResults, sqlCustomResult, pyEvalResult, pyCustomResult, sparkEvalResult]);

  const caseStatuses = useMemo(() => {
    const map: Record<number, 'pass' | 'fail' | undefined> = {};
    if (effectiveTrack === 'SQL') {
      sqlCaseResults.forEach((r, i) => {
        map[i] = r.passed ? 'pass' : 'fail';
      });
    } else if (effectiveTrack === 'Python' || effectiveTrack === 'DSA') {
      pyEvalResult?.results.forEach((r, i) => {
        map[i] = r.passed ? 'pass' : 'fail';
      });
    } else if (effectiveTrack === 'PySpark' && sparkEvalResult) {
      (problem.testCases ?? []).forEach((_, i) => {
        map[i] = sparkEvalResult.passed ? 'pass' : 'fail';
      });
    }
    return map;
  }, [effectiveTrack, problem.testCases, sqlCaseResults, pyEvalResult, sparkEvalResult]);

  async function handleRun(isSubmit: boolean) {
    if (runningRef.current) return;
    runningRef.current = true;
    setRunning(true);
    setBottomTab(isCodeEngineTrack ? 'results' : 'rubric');
    try {
      if (effectiveTrack === 'SQL') {
        if (activeCaseIdx === 3 && !isSubmit) {
          const setupScript = isStandaloneSqlTable
            ? `${firstSqlSetup}\n${customSqlSetup}`.trim()
            : customSqlSetup;
          const run = await runSqlWithSetup(code, setupScript);
          setSqlCustomResult(run);
          setActiveSqlEngine(run.engine);
          return;
        }
        const cases = problem.testCases ?? [];
        const expectedQuery = problem.sqlExpectedQuery ?? problem.solutionCode;
        const evals: SqlEvalResult[] = [];
        for (const tc of cases) {
          const ev = await evaluateSqlAgainstCase(
            code,
            expectedQuery,
            Boolean(tc.orderSensitive),
            tc.sqlSetup,
            activeDialect
          );
          evals.push(ev);
        }
        setSqlCaseResults(evals);
        setSqlCustomResult(null);
        if (evals[0]) setActiveSqlEngine(evals[0].engine);
        const allPassed = evals.length > 0 && evals.every((e) => e.passed);
        const firstErr = evals.find((e) => e.error)?.error;
        const passedCount = evals.filter((e) => e.passed).length;
        const totalMs = evals.reduce((acc, e) => acc + e.runtimeMs, 0);
        if (isSubmit) {
          const durationSec = Math.max(1, Math.round((Date.now() - openedAtRef.current) / 1000));
          const complexityAttempt = buildAndPersistComplexity();
          onRecordSubmission(
            {
              problemId: problem.id,
              track: problem.track,
              status: firstErr ? 'Error' : allPassed ? 'Accepted' : 'Wrong Answer',
              engine: `${evals[0]?.engine ?? 'sql.js'} (${SQL_DIALECT_LABELS[activeDialect]})`,
              code,
              summary: firstErr || `${passedCount}/${evals.length} test cases passed`,
              runtimeMs: totalMs,
              durationSec,
              dialect: activeDialect,
              mistakeTags: selectedMistakeTags.length > 0 ? selectedMistakeTags : undefined,
              complexity: complexityAttempt,
            },
            allPassed
          );
        }
      } else if (effectiveTrack === 'Python' || effectiveTrack === 'DSA') {
        if (activeCaseIdx === 3 && !isSubmit) {
          const customRes = await runCustomPythonExpression(code, customPyExpr);
          setPyCustomResult(customRes);
          return;
        }
        const testsToRun =
          problem.testCases && problem.testCases.length > 0
            ? problem.testCases.map((tc) => ({
                name: tc.label,
                expression: tc.pythonExpression || (typeof tc.inputData === 'string' ? tc.inputData : ''),
                expectedJson:
                  tc.expectedJson ||
                  (typeof tc.expectedRowsOrValue === 'string' ? tc.expectedRowsOrValue : '[]'),
              }))
            : problem.pythonTests ?? [];
        const res = await runPythonWithTests(code, testsToRun, 8000, problem.targetTimeComplexity);
        setPyEvalResult(res);
        setPyCustomResult(null);
        if (isSubmit) {
          const durationSec = Math.max(1, Math.round((Date.now() - openedAtRef.current) / 1000));
          const complexityAttempt = buildAndPersistComplexity();
          onRecordSubmission(
            {
              problemId: problem.id,
              track: problem.track,
              status: res.error ? 'Error' : res.passed ? 'Accepted' : 'Wrong Answer',
              engine: 'Pyodide (Python 3)',
              code,
              summary: res.error
                ? res.error.slice(0, 160)
                : `${res.results.filter((r) => r.passed).length}/${res.results.length} tests passed`,
              runtimeMs: res.runtimeMs,
              durationSec,
              mistakeTags: selectedMistakeTags.length > 0 ? selectedMistakeTags : undefined,
              complexity: complexityAttempt,
            },
            res.passed
          );
        }
      } else if (effectiveTrack === 'PySpark') {
        const res = validatePySparkCode(
          code,
          problem.pysparkRules,
          problem.pysparkAntiPatterns,
          {
            expectedColumns: problem.testCases?.[0]?.expectedColumns,
            solutionCode: problem.solutionCode,
            prompt: problem.prompt,
          }
        );
        setSparkEvalResult(res);
        if (isSubmit) {
          const durationSec = Math.max(1, Math.round((Date.now() - openedAtRef.current) / 1000));
          const complexityAttempt = buildAndPersistComplexity();
          const failedRules = res.ruleResults.filter((r) => r.required && !r.passed).length;
          onRecordSubmission(
            {
              problemId: problem.id,
              track: problem.track,
              status: res.passed ? 'Validated' : 'Wrong Answer',
              engine: res.simulatorLabel,
              code,
              summary: res.passed
                ? `Logical checks passed (${res.ruleResults.filter((r) => r.passed).length}/${res.ruleResults.length}) across ${(problem.testCases ?? []).length} fixture cases`
                : `FAIL — ${res.syntaxErrors.length} syntax/import/operator error(s), ${failedRules} required rule(s) failed`,
              runtimeMs: res.runtimeMs,
              durationSec,
              mistakeTags: selectedMistakeTags.length > 0 ? selectedMistakeTags : undefined,
              complexity: complexityAttempt,
            },
            res.passed
          );
        }
      } else {
        const total = checklistItems.length;
        const done = checklistItems.filter((c) => rubricChecks[c.id]).length;
        const passed = total === 0 ? code.trim().length > 40 : done >= Math.ceil(total * 0.7);
        const complexityAttempt = buildAndPersistComplexity();
        onRecordSubmission(
          {
            problemId: problem.id,
            track: problem.track,
            status: passed ? 'Self-Evaluated' : 'Wrong Answer',
            engine: 'Rubric Self-Evaluation',
            code,
            summary: `${done}/${total} rubric checks verified`,
            runtimeMs: 1,
            complexity: complexityAttempt,
          },
          passed
        );
      }
    } finally {
      runningRef.current = false;
      setRunning(false);
    }
  }

  function handleSave() {
    onSaveDraft(code);
    setSaveToast(true);
    window.setTimeout(() => setSaveToast(false), 1200);
  }

  function handleReset() {
    runningRef.current = false;
    setRunning(false);
    setActiveCaseIdx(0);
    setSqlCaseResults([]);
    setSqlCustomResult(null);
    setPyEvalResult(null);
    setPyCustomResult(null);
    setSparkEvalResult(null);
    setCustomSqlSetup('');
    onResetDraft();
  }

  function handleToggleComment() {
    const editorInst = monacoEditorRef.current;
    if (!editorInst) return;
    editorInst.focus?.();
    const model = editorInst.getModel?.();
    if (!model) return;
    const token = editorLanguage === 'sql' ? '--' : editorLanguage === 'python' ? '#' : null;

    // Prefer native Monaco comment action when registered and model language is sql/python
    const nativeAction = editorInst.getAction?.('editor.action.commentLine');
    if (nativeAction && editorInst.trigger) {
      try {
        editorInst.trigger('practice-comment', 'editor.action.commentLine', null);
        return;
      } catch {
        // Fall through to manual line-comment toggle
      }
    }

    // Fallback: toggle "-- " (SQL/Snowflake) or "# " (Python/DSA/PySpark) directly on selected/current lines
    if (!token || !editorInst.executeEdits) return;
    const selections = editorInst.getSelections?.() ?? [];
    if (selections.length === 0) return;

    const lineNumbers = new Set<number>();
    for (const sel of selections) {
      const endLine =
        sel.endLineNumber > sel.startLineNumber && sel.endColumn === 1
          ? sel.endLineNumber - 1
          : sel.endLineNumber;
      for (let ln = sel.startLineNumber; ln <= endLine; ln++) {
        lineNumbers.add(ln);
      }
    }
    const sortedLines = Array.from(lineNumbers).sort((a, b) => a - b);
    if (sortedLines.length === 0) return;

    const nonEmpty = sortedLines.filter((ln) => model.getLineContent(ln).trim().length > 0);
    const targetLines = nonEmpty.length > 0 ? nonEmpty : sortedLines;
    const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const commentRe = new RegExp(`^(\\s*)${escaped}( ?)`);
    const shouldUncomment = targetLines.every((ln) => commentRe.test(model.getLineContent(ln)));

    const edits: Array<{
      range: { startLineNumber: number; startColumn: number; endLineNumber: number; endColumn: number };
      text: string;
    }> = [];

    if (shouldUncomment) {
      for (const ln of targetLines) {
        const text = model.getLineContent(ln);
        const match = commentRe.exec(text);
        if (match) {
          const startCol = match[1].length + 1;
          const endCol = startCol + token.length + (match[2] ? 1 : 0);
          edits.push({
            range: { startLineNumber: ln, startColumn: startCol, endLineNumber: ln, endColumn: endCol },
            text: '',
          });
        }
      }
    } else {
      let minIndent = Infinity;
      for (const ln of targetLines) {
        const text = model.getLineContent(ln);
        if (text.trim().length > 0) {
          const indent = text.match(/^\s*/)?.[0].length ?? 0;
          minIndent = Math.min(minIndent, indent);
        }
      }
      const insertCol = Number.isFinite(minIndent) ? minIndent + 1 : 1;
      for (const ln of targetLines) {
        edits.push({
          range: { startLineNumber: ln, startColumn: insertCol, endLineNumber: ln, endColumn: insertCol },
          text: `${token} `,
        });
      }
    }

    if (edits.length > 0) {
      editorInst.pushUndoStop?.();
      editorInst.executeEdits('practice-comment-fallback', edits);
      editorInst.pushUndoStop?.();
    }
  }

  // Keep latest handlers in refs so Monaco onMount commands never hold stale closures
  runRef.current = () => {
    void handleRun(false);
  };
  submitRef.current = () => {
    void handleRun(true);
  };
  saveRef.current = () => {
    handleSave();
  };
  toggleCommentRef.current = () => {
    handleToggleComment();
  };

  // Re-measure fonts once webfont loads and keep Monaco layout synced to container resizes
  useEffect(() => {
    let cancelled = false;
    let rafId: number | null = null;

    const scheduleLayout = () => {
      if (cancelled) return;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        if (!cancelled) monacoEditorRef.current?.layout();
      });
    };

    const remeasureAndLayout = () => {
      if (cancelled) return;
      monacoApiRef.current?.editor.remeasureFonts();
      scheduleLayout();
    };

    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.then(remeasureAndLayout);
    }

    const observer =
      typeof ResizeObserver !== 'undefined' && editorContainerRef.current
        ? new ResizeObserver(() => scheduleLayout())
        : null;
    if (observer && editorContainerRef.current) {
      observer.observe(editorContainerRef.current);
    }

    window.addEventListener('resize', scheduleLayout);
    return () => {
      cancelled = true;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      observer?.disconnect();
      window.removeEventListener('resize', scheduleLayout);
    };
  }, [problem.id, editorFontSize, editorLineHeight]);

  // Global capture-phase fallback shortcuts (Ctrl/Cmd+Enter, Ctrl/Cmd+Shift+Enter, Ctrl/Cmd+S)
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const inMonaco = Boolean(target?.closest?.('.monaco-editor'));
      // Never intercept Ctrl+/ (Cmd+/) or IntlRo/NumpadDivide inside Monaco so line commenting works cleanly
      if (
        inMonaco &&
        (e.code === 'Slash' || e.code === 'IntlRo' || e.code === 'NumpadDivide' || e.key === '/')
      ) {
        return;
      }
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;
      if (e.key.toLowerCase() === 's') {
        e.preventDefault();
        saveRef.current();
        return;
      }
      if (e.key === 'Enter') {
        const tag = target?.tagName?.toLowerCase();
        const isRegularInput = tag === 'input' || tag === 'select';
        if (isRegularInput) return;
        e.preventDefault();
        if (e.shiftKey) {
          submitRef.current();
        } else {
          runRef.current();
        }
      }
    }
    window.addEventListener('keydown', onKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', onKeyDown, { capture: true });
  }, []);

  // Dispose Monaco action registrations on unmount
  useEffect(() => {
    return () => {
      for (const d of editorDisposablesRef.current) {
        d.dispose();
      }
      editorDisposablesRef.current = [];
    };
  }, []);

  // Keep active Monaco model language ID and comment rules synced when switching problems/tracks
  useEffect(() => {
    const monacoApi = monacoApiRef.current;
    const editorInst = monacoEditorRef.current;
    if (!monacoApi || !editorInst) return;
    applyPracticeLanguageConfigs(monacoApi);
    const model = editorInst.getModel?.();
    if (model) {
      monacoApi.editor.setModelLanguage(model, editorLanguage);
      if (import.meta.env.DEV) {
        setEditorDiag({
          languageId: model.getLanguageId(),
          readOnly: false,
        });
      }
    }
  }, [problem.id, editorLanguage]);

  function startHorizontalResize(e: React.MouseEvent) {
    e.preventDefault();
    const startX = e.clientX;
    const startPct = leftWidthPct;
    const width = containerRef.current?.getBoundingClientRect().width || 1200;
    const onMove = (ev: MouseEvent) => {
      const next = startPct + ((ev.clientX - startX) / width) * 100;
      setLeftWidthPct(Math.max(26, Math.min(62, next)));
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }

  function startVerticalResize(e: React.MouseEvent) {
    e.preventDefault();
    const startY = e.clientY;
    const startPct = bottomHeightPct;
    const height = rightColRef.current?.getBoundingClientRect().height || 700;
    const onMove = (ev: MouseEvent) => {
      const next = startPct - ((ev.clientY - startY) / height) * 100;
      setBottomHeightPct(Math.max(20, Math.min(62, next)));
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }

  return (
    <div
      className="flex h-full flex-col bg-[var(--bg-canvas)]"
      style={
        {
          '--practice-editor-font-size': `${editorFontSize}px`,
          '--practice-editor-line-height': `${editorLineHeight}px`,
        } as React.CSSProperties
      }
    >
      {/* Slim Workspace Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-3 py-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-panel-hover)] hover:text-[var(--text-primary)] whitespace-nowrap cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back
          </button>
          <span className="text-[var(--border-strong)]">|</span>
          <StatusIcon status={status} />
          <span className="font-mono text-xs text-[var(--text-secondary)] whitespace-nowrap">{problem.id}</span>
          {isInPlan && planContext && (
            <span
              className="rounded border border-[var(--accent)]/40 bg-[var(--accent)]/10 px-1.5 py-0.5 font-mono text-[11px] font-medium text-[var(--accent)] whitespace-nowrap tabular-nums"
              title={`Daily Plan Queue — Day ${planContext.day}, item ${planIndex + 1} of ${planContext.queue.length}`}
            >
              Day {planContext.day} · {planIndex + 1}/{planContext.queue.length}
            </span>
          )}
          <h1 className="truncate text-sm font-semibold text-[var(--text-primary)]">{problem.title}</h1>
          <DifficultyText difficulty={problem.difficulty} />
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isCodeEngineTrack && (
            <>
              <button
                type="button"
                disabled={running}
                onClick={() => void handleRun(false)}
                title="Run (Ctrl/Cmd+Enter)"
                className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-panel-hover)] disabled:opacity-50 whitespace-nowrap cursor-pointer"
              >
                {running ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5 text-[var(--diff-easy)]" />}
                Run
              </button>
              <button
                type="button"
                disabled={running}
                onClick={() => void handleRun(true)}
                title="Submit (Ctrl/Cmd+Shift+Enter)"
                className="inline-flex items-center gap-1 rounded bg-[var(--accent)] px-3 py-1 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-50 whitespace-nowrap cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" />
                Submit
              </button>
            </>
          )}
          {!isCodeEngineTrack && (
            <button
              type="button"
              onClick={() => void handleRun(true)}
              className="inline-flex items-center gap-1 rounded bg-[var(--accent)] px-3 py-1 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] whitespace-nowrap cursor-pointer"
            >
              <Check className="h-3.5 w-3.5" />
              Save Evaluation
            </button>
          )}
          <button
            type="button"
            onClick={handleSave}
            title="Save Draft (Ctrl/Cmd+S)"
            className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 py-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            {saveToast && <span className="text-[var(--status-pass)]">Saved</span>}
          </button>
          <button
            type="button"
            onClick={handleReset}
            title="Reset code draft and clear test results"
            className="inline-flex items-center justify-center rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <FocusInterviewTimer />
          <BookmarkButton active={bookmarked} onToggle={() => onToggleBookmark()} />
          <div className="flex items-center gap-0.5 pl-1 border-l border-[var(--border-subtle)]">
            <button
              type="button"
              disabled={!onPrev}
              onClick={onPrev}
              title={isInPlan && planContext ? `Previous in Day ${planContext.day}` : 'Previous problem'}
              aria-label={isInPlan && planContext ? `Previous in Day ${planContext.day}` : 'Previous problem'}
              className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-panel-hover)] disabled:opacity-30 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={!onNext}
              onClick={onNext}
              title={
                isInPlan && planContext
                  ? isLastInPlan
                    ? `Completed Day ${planContext.day} sequence`
                    : `Next in Day ${planContext.day}`
                  : 'Next problem'
              }
              aria-label={isInPlan && planContext ? `Next in Day ${planContext.day}` : 'Next problem'}
              className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-panel-hover)] disabled:opacity-30 cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* End-of-day action bar on index 11 (12/12) instead of wrapping into unrelated catalog */}
      {isLastInPlan && planContext && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5 text-xs">
          <span className="font-medium text-[var(--text-primary)] tabular-nums">
            Day {planContext.day} · {planContext.queue.length}/{planContext.queue.length} — Final problem in today&apos;s sequence.
          </span>
          <div className="flex items-center gap-2 shrink-0">
            {onBackToToday && (
              <button
                type="button"
                onClick={onBackToToday}
                className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] whitespace-nowrap cursor-pointer"
              >
                Back to Today&apos;s Practice
              </button>
            )}
            {onNextDay && (
              <button
                type="button"
                onClick={onNextDay}
                className="rounded bg-[var(--accent)] px-2.5 py-1 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] whitespace-nowrap cursor-pointer"
              >
                Next Day (Day {planContext.day + 1})
              </button>
            )}
          </div>
        </div>
      )}

      {/* Explicit PySpark Simulator banner when on PySpark */}
      {effectiveTrack === 'PySpark' && (
        <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5 text-xs text-[var(--diff-medium)]">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          <span className="font-medium">PySpark Logical Simulator (local validation)</span>
          <span className="text-[var(--text-secondary)]">
            — Validates syntax, DataFrame transformation AST, and anti-patterns locally. No cluster metrics are fabricated.
          </span>
        </div>
      )}

      {/* 3-Panel Resizable Split (Desktop), Stacked (Mobile/Tablet) */}
      <div
        ref={containerRef}
        className="flex flex-1 flex-col lg:flex-row min-h-0 overflow-auto lg:overflow-hidden"
      >
        {/* Left Panel: Problem Context Tabs */}
        <div
          style={{ flexBasis: `${leftWidthPct}%` }}
          className="flex min-h-[340px] lg:min-h-0 shrink-0 flex-col border-b lg:border-b-0 lg:border-r border-[var(--border-subtle)] bg-[var(--bg-panel)] overflow-hidden"
        >
          <div className="flex items-center gap-1 overflow-x-auto border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-2 py-1.5">
            {(['description', 'editorial', 'submissions', 'solutions', 'discussion'] as LeftTab[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setLeftTab(t)}
                className={`rounded px-2.5 py-1 text-xs font-medium capitalize whitespace-nowrap transition-colors cursor-pointer ${
                  leftTab === t
                    ? 'bg-[var(--bg-panel)] text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {t}
                {t === 'solutions' && !canViewSolution && (
                  <Lock className="ml-1 inline h-3 w-3 opacity-70" />
                )}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-4 text-sm leading-relaxed space-y-4">
            {leftTab === 'description' && (
              <>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
                  <span>{problem.track}</span>
                  <span>·</span>
                  <span>{problem.topic}</span>
                  <span>·</span>
                  <span>{problem.sourceTag}</span>
                  {problem.origin === 'prepare.sh' && (
                    <span className="rounded border border-[var(--accent)]/40 bg-[var(--accent)]/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--accent)]">
                      prepare.sh
                    </span>
                  )}
                  {problem.prepareSection && (
                    <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-primary)]">
                      {problem.prepareSection}
                    </span>
                  )}
                  {problem.executionFlag && (
                    <span className="rounded border border-[var(--diff-medium)]/40 bg-[var(--diff-medium)]/10 px-1.5 py-0.5 text-[10px] font-medium text-[var(--diff-medium)]">
                      {problem.executionFlag}
                    </span>
                  )}
                  {problem.tags?.map((tag) => (
                    <span
                      key={tag}
                      className="rounded border border-[var(--diff-easy)]/40 bg-[var(--diff-easy)]/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--diff-easy)]"
                    >
                      {tag}
                    </span>
                  ))}
                  {problem.companies.length > 0 && (
                    <>
                      <span>·</span>
                      <span>{problem.companies.join(', ')}</span>
                    </>
                  )}
                </div>

                {problem.displayNote && (
                  <div className="rounded border border-[var(--accent)]/35 bg-[var(--accent)]/5 px-3 py-2 text-xs text-[var(--text-secondary)] leading-5">
                    <span className="font-semibold text-[var(--accent)] mr-1.5">Note:</span>
                    <span className="font-mono text-[11px] text-[var(--text-primary)]">{problem.displayNote}</span>
                  </div>
                )}

                {effectiveTrack === 'SQL' && activeDialectMeta?.syntaxNotes && activeDialectMeta.syntaxNotes.length > 0 && (
                  <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-[11px] space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {SQL_DIALECT_LABELS[activeDialect]} Dialect Notes
                      </span>
                      <span className="rounded border border-[var(--border-subtle)] px-1.5 py-0 font-mono text-[10px] text-[var(--text-secondary)]">
                        {liveTranspilePreview?.executionMode ?? activeDialectMeta.executionMode ?? 'executed'}
                      </span>
                    </div>
                    <ul className="list-disc pl-4 space-y-0.5 text-[var(--text-secondary)]">
                      {activeDialectMeta.syntaxNotes.map((note, idx) => (
                        <li key={idx}>{note}</li>
                      ))}
                      {(activeDialectMeta.extraConstraints ?? []).map((ec, idx) => (
                        <li key={`ec-${idx}`}>{ec}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <p className="text-[14px] text-[var(--text-primary)] leading-6">{problem.prompt}</p>

                {(problem.gitBefore || problem.gitAfter) && (
                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-2.5">
                    {problem.gitBefore && (
                      <div className="space-y-1">
                        <div className="font-mono text-[11px] font-semibold text-[var(--text-secondary)]">
                          # Before
                        </div>
                        <pre className="overflow-x-auto rounded border border-[var(--border-subtle)] bg-[var(--bg-editor)] p-2.5 font-mono text-[11px] leading-5 text-[var(--text-primary)] whitespace-pre-wrap">
                          {problem.gitBefore}
                        </pre>
                      </div>
                    )}
                    {problem.gitAfter && (
                      <div className="space-y-1">
                        <div className="font-mono text-[11px] font-semibold text-[var(--status-pass)]">
                          # After
                        </div>
                        <pre className="overflow-x-auto rounded border border-[var(--status-pass)]/30 bg-[var(--bg-editor)] p-2.5 font-mono text-[11px] leading-5 text-[var(--text-primary)] whitespace-pre-wrap">
                          {problem.gitAfter}
                        </pre>
                      </div>
                    )}
                  </div>
                )}

                {isCodeEngineTrack ? (
                  <LeftFixtureSection
                    problem={problem}
                    activeCaseIdx={activeCaseIdx === 3 ? 0 : activeCaseIdx}
                    onSelectCase={(idx) => setActiveCaseIdx(idx)}
                    caseStatuses={caseStatuses}
                  />
                ) : (
                  problem.examples.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-semibold text-[var(--text-secondary)]">Examples</h3>
                      {problem.examples.map((ex, idx) => (
                        <div
                          key={idx}
                          className="rounded border border-[var(--border-subtle)] bg-[var(--bg-editor)] p-2.5 font-mono text-xs space-y-1"
                        >
                          <div className="text-[var(--text-secondary)]">
                            Input: <span className="text-[var(--text-primary)]">{ex.input}</span>
                          </div>
                          <div className="text-[var(--text-secondary)]">
                            Expected: <span className="text-[var(--diff-easy)]">{ex.output}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )
                )}

                <div className="space-y-1.5">
                  <h3 className="text-xs font-semibold text-[var(--text-secondary)]">Constraints</h3>
                  {problem.constraints.length > 0 ? (
                    <ul className="list-disc space-y-1 pl-5 text-xs text-[var(--text-secondary)]">
                      {problem.constraints.map((c, i) => (
                        <li key={i}>{c}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-[11px] italic text-[var(--text-muted)]">No extra constraints</p>
                  )}
                </div>

                {problem.complexityQuestion && (
                  <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                        <Clock className="h-3.5 w-3.5 text-[var(--accent)]" />
                        <span>Complexity Check</span>
                      </div>
                      {!canRevealTargetComplexity && (
                        <span className="text-[10px] text-[var(--text-muted)]">
                          Target revealed after submit or hint
                        </span>
                      )}
                    </div>
                    <p className="text-xs leading-5 text-[var(--text-secondary)]">
                      {problem.complexityQuestion}
                    </p>
                    {canRevealTargetComplexity &&
                      (problem.targetTimeComplexity || problem.targetSpaceComplexity) && (
                        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[var(--border-subtle)]/70 font-mono text-[11px]">
                          {problem.targetTimeComplexity && (
                            <span className="rounded border border-[var(--accent)]/35 bg-[var(--accent)]/10 px-2 py-0.5 text-[var(--accent)]">
                              Time: {problem.targetTimeComplexity}
                            </span>
                          )}
                          {problem.targetSpaceComplexity && (
                            <span className="rounded border border-[var(--diff-easy)]/35 bg-[var(--diff-easy)]/10 px-2 py-0.5 text-[var(--diff-easy)]">
                              Space: {problem.targetSpaceComplexity}
                            </span>
                          )}
                        </div>
                      )}
                  </div>
                )}

                {problem.diagramNodes && problem.diagramEdges && (
                  <DiagramSvg
                    nodes={problem.diagramNodes}
                    edges={problem.diagramEdges}
                    title={problem.track === 'Data Modelling' ? 'ER Star Schema Blueprint' : 'Target System Architecture'}
                  />
                )}

                {/* Progressive Hints */}
                <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                  <h3 className="text-xs font-semibold text-[var(--text-secondary)]">Progressive Hints</h3>
                  {problem.hints.map((hint, i) => {
                    const open = Boolean(hintsOpen[i]);
                    return (
                      <div key={i} className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
                        <button
                          type="button"
                          onClick={() => setHintsOpen((prev) => ({ ...prev, [i]: !prev[i] }))}
                          className="flex w-full items-center justify-between px-3 py-2 text-xs font-medium text-[var(--text-primary)] cursor-pointer"
                        >
                          <span>Hint {i + 1}</span>
                          <span className="text-[var(--text-muted)]">{open ? 'Hide' : 'Reveal'}</span>
                        </button>
                        {open && (
                          <div className="border-t border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-secondary)]">
                            {hint}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Related Topics */}
                <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                  <h3 className="text-xs font-semibold text-[var(--text-secondary)]">Related Topics</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {Array.from(
                      new Set([
                        problem.track,
                        problem.prepareSection,
                        problem.seniorDeRound,
                        problem.topic,
                        ...(problem.tags ?? []),
                        ...problem.companies.slice(0, 3),
                      ].filter(Boolean) as string[])
                    ).map((tag) => (
                      <span
                        key={tag}
                        className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              </>
            )}

            {leftTab === 'editorial' && (
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">Engineering Approach</h3>
                <p className="text-xs leading-6 text-[var(--text-primary)] whitespace-pre-line">{problem.editorial}</p>
                {(problem.targetTimeComplexity ||
                  problem.targetSpaceComplexity ||
                  problem.timeComplexity ||
                  problem.spaceComplexity ||
                  problem.complexityAnswer) && (
                  <div className="space-y-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-editor)] p-3 text-xs">
                    <div className="flex flex-wrap gap-4 font-mono">
                      {(problem.targetTimeComplexity || problem.timeComplexity) && (
                        <div>
                          <span className="text-[var(--text-secondary)]">Time: </span>
                          <span className="text-[var(--accent)]">
                            {problem.targetTimeComplexity ?? problem.timeComplexity}
                          </span>
                        </div>
                      )}
                      {(problem.targetSpaceComplexity || problem.spaceComplexity) && (
                        <div>
                          <span className="text-[var(--text-secondary)]">Space: </span>
                          <span className="text-[var(--diff-easy)]">
                            {problem.targetSpaceComplexity ?? problem.spaceComplexity}
                          </span>
                        </div>
                      )}
                    </div>
                    {problem.complexityAnswer && (
                      <p className="text-[11px] leading-5 text-[var(--text-secondary)] border-t border-[var(--border-subtle)]/70 pt-2">
                        {problem.complexityAnswer}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            {leftTab === 'solutions' && (
              <div className="space-y-3">
                {hideSolutionForRetry ? (
                  <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-editor)] p-4 text-xs text-[var(--text-secondary)]">
                    <Lock className="mb-2 h-4 w-4 text-[var(--accent)]" />
                    <p className="font-medium text-[var(--text-primary)]">Revision Retry Mode</p>
                    <p className="mt-1">Prior solutions are hidden while retrying from your Revision Queue. Pass the problem to unlock.</p>
                  </div>
                ) : !canViewSolution ? (
                  <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-editor)] p-4 text-xs space-y-3">
                    <div className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
                      <Lock className="h-4 w-4 text-[var(--accent)]" />
                      <span>Solution gated until solved</span>
                    </div>
                    <p className="text-[var(--text-secondary)]">
                      Attempt the problem first or use Hints / AI Tutor Hint 1–2 before unlocking the reference code.
                    </p>
                    <button
                      type="button"
                      onClick={onUnlockSolution}
                      className="rounded border border-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--accent)] hover:bg-[var(--accent)]/10 cursor-pointer"
                    >
                      Unlock Reference Solution
                    </button>
                  </div>
                ) : (
                  <pre className="overflow-x-auto rounded border border-[var(--border-subtle)] bg-[var(--bg-editor)] p-3 font-mono text-xs text-[var(--text-primary)] leading-5">
                    {problem.solutionCode}
                  </pre>
                )}
              </div>
            )}

            {leftTab === 'submissions' && (
              <div className="space-y-2">
                {submissions.length === 0 ? (
                  <p className="text-xs text-[var(--text-secondary)]">No submissions recorded yet for {problem.id}.</p>
                ) : (
                  submissions.map((s) => (
                    <div key={s.id} className="rounded border border-[var(--border-subtle)] bg-[var(--bg-editor)]">
                      <button
                        type="button"
                        onClick={() => setExpandedSubId(expandedSubId === s.id ? null : s.id)}
                        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-xs cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className={`font-medium ${
                              s.status === 'Accepted' || s.status === 'Validated' || s.status === 'Self-Evaluated'
                                ? 'text-[var(--status-pass)]'
                                : 'text-[var(--status-fail)]'
                            }`}
                          >
                            {s.status}
                          </span>
                          <span className="text-[var(--text-secondary)] tabular-nums">{s.runtimeMs} ms</span>
                        </div>
                        <span className="text-[var(--text-muted)] tabular-nums">
                          {new Date(s.createdAt).toLocaleString()}
                        </span>
                      </button>
                      {expandedSubId === s.id && (
                        <div className="border-t border-[var(--border-subtle)] p-3 space-y-2 text-xs">
                          <div className="flex items-center justify-between gap-2 text-[var(--text-secondary)]">
                            <span>
                              {s.engine} · {s.summary}
                            </span>
                            <button
                              type="button"
                              onClick={() => setShowSubDiff((v) => !v)}
                              className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[11px] text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
                            >
                              {showSubDiff ? 'Raw Code' : 'Diff vs Starter'}
                            </button>
                          </div>
                          {s.complexity && (
                            <div className="flex flex-wrap items-center gap-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-[11px]">
                              <span
                                className={`rounded px-1.5 py-0.5 font-semibold ${
                                  s.complexity.matched
                                    ? 'bg-[var(--status-pass)]/15 text-[var(--status-pass)]'
                                    : s.complexity.matched === false
                                    ? 'bg-[var(--diff-medium)]/15 text-[var(--diff-medium)]'
                                    : 'bg-[var(--bg-panel)] text-[var(--text-secondary)]'
                                }`}
                              >
                                {s.complexity.matched
                                  ? 'Complexity Match'
                                  : s.complexity.matched === false
                                  ? 'Complexity Review'
                                  : 'Complexity Saved'}
                              </span>
                              {s.complexity.timeComplexity && (
                                <span className="font-mono text-[var(--text-primary)]">
                                  T: {s.complexity.timeComplexity}
                                </span>
                              )}
                              {s.complexity.spaceComplexity && (
                                <span className="font-mono text-[var(--text-primary)]">
                                  S: {s.complexity.spaceComplexity}
                                </span>
                              )}
                              {s.complexity.note && (
                                <span className="text-[var(--text-secondary)]">
                                  · {s.complexity.note}
                                </span>
                              )}
                            </div>
                          )}
                          {!showSubDiff ? (
                            <pre className="overflow-x-auto rounded bg-[var(--bg-canvas)] p-2 font-mono text-[11px] text-[var(--text-primary)]">
                              {s.code}
                            </pre>
                          ) : (
                            <div className="overflow-x-auto rounded bg-[var(--bg-canvas)] p-2 font-mono text-[11px] space-y-0.5">
                              {(() => {
                                const starterLines = new Set(problem.starterCode.split('\n').map((l) => l.trimEnd()));
                                const subLines = s.code.split('\n');
                                const removed = problem.starterCode
                                  .split('\n')
                                  .filter((l) => !subLines.some((sl) => sl.trimEnd() === l.trimEnd()));
                                return (
                                  <>
                                    {removed.slice(0, 8).map((l, idx) => (
                                      <div key={`rem-${idx}`} className="text-[var(--status-fail)] opacity-80">
                                        - {l}
                                      </div>
                                    ))}
                                    {subLines.map((l, idx) => {
                                      const added = !starterLines.has(l.trimEnd());
                                      return (
                                        <div
                                          key={`add-${idx}`}
                                          className={added ? 'text-[var(--status-pass)]' : 'text-[var(--text-muted)]'}
                                        >
                                          {added ? `+ ${l}` : `  ${l}`}
                                        </div>
                                      );
                                    })}
                                  </>
                                );
                              })()}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}

            {leftTab === 'discussion' && (
              <div className="space-y-3">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!commentText.trim()) return;
                    onAddComment(commentText.trim());
                    setCommentText('');
                  }}
                  className="flex flex-col gap-2"
                >
                  <textarea
                    rows={3}
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder="Save personal interview notes, edge cases, or trade-offs..."
                    className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-input)] p-2.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="self-end inline-flex items-center gap-1 rounded bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] cursor-pointer"
                  >
                    <Send className="h-3 w-3" /> Post Note
                  </button>
                </form>
                <div className="space-y-2">
                  {comments.length === 0 ? (
                    <p className="text-xs text-[var(--text-secondary)]">No notes saved yet.</p>
                  ) : (
                    comments.map((c) => (
                      <div key={c.id} className="rounded border border-[var(--border-subtle)] bg-[var(--bg-editor)] p-2.5 text-xs">
                        <div className="mb-1 flex items-center justify-between text-[var(--text-muted)]">
                          <span>{c.author}</span>
                          <span>{new Date(c.createdAt).toLocaleString()}</span>
                        </div>
                        <p className="whitespace-pre-wrap text-[var(--text-primary)]">{c.text}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Horizontal Resize Handle (Desktop) */}
        <div
          onMouseDown={startHorizontalResize}
          className="hidden lg:flex w-1.5 shrink-0 cursor-col-resize items-center justify-center bg-[var(--bg-canvas)] hover:bg-[var(--accent)]/40 transition-colors"
          title="Drag to resize panels"
        />

        {/* Right Split Column: Editor + Bottom Drawer */}
        <div ref={rightColRef} className="flex flex-1 flex-col min-w-0 min-h-[520px] lg:min-h-0 overflow-hidden">
          {/* Top Right: Monaco Editor */}
          <div className="practice-editor-frame flex-1 flex flex-col min-h-[260px] overflow-hidden bg-[var(--bg-editor)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-3 py-1 text-xs text-[var(--text-secondary)]">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="font-mono truncate">
                  {effectiveTrack === 'SQL'
                    ? `SQL · ${activeSqlEngine}`
                    : effectiveTrack === 'PySpark'
                    ? 'PySpark (Python 3)'
                    : effectiveTrack === 'Python' || effectiveTrack === 'DSA'
                    ? 'Python 3 · Pyodide'
                    : `${problem.track} Editor`}
                  {problem.seniorDeRound && isCodeEngineTrack ? ` · ${problem.seniorDeRound}` : ''}
                </span>
                {effectiveTrack === 'SQL' && (
                  <div className="inline-flex items-center overflow-hidden rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
                    {(['mysql', 'postgresql', 'snowflake'] as SqlDialect[]).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => handleSelectDialect(d)}
                        className={`px-2 py-0.5 text-[10px] font-medium transition-colors cursor-pointer ${
                          activeDialect === d
                            ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {SQL_DIALECT_LABELS[d]}
                      </button>
                    ))}
                  </div>
                )}
                {effectiveTrack === 'SQL' && liveTranspilePreview && (
                  <span
                    className={`rounded border px-1.5 py-0 font-mono text-[10px] ${
                      liveTranspilePreview.executionMode === 'executed'
                        ? 'border-[var(--status-pass)]/40 bg-[var(--status-pass)]/10 text-[var(--status-pass)]'
                        : liveTranspilePreview.executionMode === 'shim-adapted'
                        ? 'border-[var(--diff-medium)]/40 bg-[var(--diff-medium)]/10 text-[var(--diff-medium)]'
                        : 'border-[var(--status-fail)]/40 bg-[var(--status-fail)]/10 text-[var(--status-fail)]'
                    }`}
                    title={
                      liveTranspilePreview.appliedTransforms.length > 0
                        ? `Transforms: ${liveTranspilePreview.appliedTransforms.join('; ')}`
                        : 'Executed directly on local SQL engine'
                    }
                  >
                    {liveTranspilePreview.executionMode === 'executed'
                      ? 'Executed'
                      : liveTranspilePreview.executionMode === 'shim-adapted'
                      ? 'Shim-adapted'
                      : 'Syntax-checked'}
                  </span>
                )}
                {import.meta.env.DEV && editorDiag && (
                  <span
                    className="hidden md:inline rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1.5 py-0 font-mono text-[10px] text-[var(--text-muted)]"
                    title="Dev diagnostic: Monaco model language ID and writability"
                  >
                    {editorDiag.languageId} · {editorDiag.readOnly ? 'ro' : 'rw'}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleToggleComment}
                  title="Toggle Comment (Ctrl/Cmd+/)"
                  className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)] whitespace-nowrap cursor-pointer"
                >
                  <MessageSquareText className="h-3 w-3" />
                  <span>Toggle Comment</span>
                </button>
                <span className="hidden xl:inline text-[11px] text-[var(--text-muted)]">
                  Ctrl/Cmd+/ Comment · Ctrl/Cmd+Enter Run · Ctrl/Cmd+Shift+Enter Submit · Ctrl/Cmd+S Save
                </span>
              </div>
            </div>
            <div ref={editorContainerRef} className="flex-1 min-h-0">
              <Editor
                height="100%"
                path={`${problem.id}${effectiveTrack === 'SQL' ? `.${activeDialect}` : ''}.${editorLanguage === 'sql' ? 'sql' : editorLanguage === 'python' ? 'py' : 'md'}`}
                language={editorLanguage}
                theme={
                  settings.editorTheme === 'vs-dark' || settings.theme === 'dark'
                    ? 'vs-dark'
                    : 'vs'
                }
                value={code}
                onChange={(val) => onCodeChange(val ?? '')}
                onMount={(editor, monaco) => {
                  // Dispose any previous action registrations before rebinding
                  for (const d of editorDisposablesRef.current) {
                    d.dispose();
                  }
                  editorDisposablesRef.current = [];

                  monacoEditorRef.current = editor;
                  monacoApiRef.current = monaco as unknown as typeof monacoApiRef.current;
                  applyPracticeLanguageConfigs(monaco);
                  const model = editor.getModel();
                  if (model) {
                    monaco.editor.setModelLanguage(model, editorLanguage);
                  }

                  const commentActionDisposable = editor.addAction({
                    id: 'practice.toggleLineComment',
                    label: 'Toggle Line Comment',
                    keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.Slash],
                    run: () => {
                      toggleCommentRef.current();
                    },
                  });
                  editorDisposablesRef.current.push(commentActionDisposable);

                  editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
                    runRef.current();
                  });
                  editor.addCommand(
                    monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.Enter,
                    () => {
                      submitRef.current();
                    }
                  );
                  editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => {
                    saveRef.current();
                  });

                  if (import.meta.env.DEV) {
                    const langId = model?.getLanguageId() ?? 'none';
                    const isReadOnly = Boolean(editor.getOption(monaco.editor.EditorOption.readOnly));
                    setEditorDiag({ languageId: langId, readOnly: isReadOnly });
                    (window as unknown as Record<string, unknown>).__practiceEditorCheck = () => ({
                      languageId: editor.getModel()?.getLanguageId() ?? 'none',
                      readOnly: Boolean(editor.getOption(monaco.editor.EditorOption.readOnly)),
                      hasCommentAction: Boolean(editor.getAction('editor.action.commentLine')),
                      expectedLineComment: editorLanguage === 'sql' ? '--' : editorLanguage === 'python' ? '#' : null,
                    });
                  }

                  if (typeof document !== 'undefined' && document.fonts?.ready) {
                    void document.fonts.ready.then(() => {
                      monaco.editor.remeasureFonts();
                      editor.layout();
                    });
                  } else {
                    monaco.editor.remeasureFonts();
                    editor.layout();
                  }
                }}
                options={{
                  readOnly: false,
                  comments: {
                    insertSpace: true,
                    ignoreEmptyLines: true,
                  },
                  fontSize: editorFontSize,
                  lineHeight: editorLineHeight,
                  fontFamily: EDITOR_FONT_FAMILY,
                  fontLigatures: false,
                  letterSpacing: 0,
                  tabSize: settings.tabSize,
                  wordWrap: settings.wordWrap ? 'on' : 'off',
                  minimap: { enabled: false },
                  scrollBeyondLastLine: false,
                  automaticLayout: true,
                  padding: { top: 10 },
                }}
              />
            </div>
          </div>

          {/* Vertical Resize Handle */}
          <div
            onMouseDown={startVerticalResize}
            className="hidden lg:flex h-1.5 shrink-0 cursor-row-resize items-center justify-center bg-[var(--bg-canvas)] hover:bg-[var(--accent)]/40 transition-colors"
            title="Drag to resize output drawer"
          />

          {/* Bottom Drawer: Results / Schema / AI Tutor */}
          <div
            style={{ flexBasis: `${bottomHeightPct}%` }}
            className="flex min-h-[220px] lg:min-h-0 shrink-0 flex-col border-t lg:border-t-0 border-[var(--border-subtle)] bg-[var(--bg-panel)] overflow-hidden"
          >
            {hasComplexityMeta && (
              <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 px-2.5 py-1.5 space-y-1.5">
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="inline-flex items-center gap-1 font-medium text-[var(--text-secondary)] mr-0.5">
                    <Clock className="h-3 w-3 text-[var(--accent)]" />
                    Complexity:
                  </span>
                  <select
                    aria-label="Time Complexity"
                    value={timeChoice}
                    onChange={(e) => setTimeChoice(e.target.value)}
                    className="rounded border border-[var(--border-subtle)] bg-[var(--bg-input)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none cursor-pointer"
                  >
                    <option value="">Time...</option>
                    {TIME_COMPLEXITY_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                  {timeChoice === 'Custom' && (
                    <input
                      type="text"
                      value={timeCustom}
                      onChange={(e) => setTimeCustom(e.target.value)}
                      placeholder="e.g. O(n log k)"
                      className="w-28 rounded border border-[var(--border-subtle)] bg-[var(--bg-input)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  )}
                  <select
                    aria-label="Space Complexity"
                    value={spaceChoice}
                    onChange={(e) => setSpaceChoice(e.target.value)}
                    className="rounded border border-[var(--border-subtle)] bg-[var(--bg-input)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none cursor-pointer"
                  >
                    <option value="">Space...</option>
                    {SPACE_COMPLEXITY_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                  {spaceChoice === 'Custom' && (
                    <input
                      type="text"
                      value={spaceCustom}
                      onChange={(e) => setSpaceCustom(e.target.value)}
                      placeholder="e.g. O(k)"
                      className="w-24 rounded border border-[var(--border-subtle)] bg-[var(--bg-input)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  )}
                  <input
                    type="text"
                    value={complexityNote}
                    onChange={(e) => setComplexityNote(e.target.value)}
                    placeholder="Why? (optional 1-line note)"
                    className="min-w-[140px] flex-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-0.5 text-[11px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      buildAndPersistComplexity();
                    }}
                    disabled={!resolvedTimeInput && !resolvedSpaceInput && !complexityNote.trim()}
                    className="rounded border border-[var(--accent)]/60 bg-[var(--accent)]/10 px-2 py-0.5 text-[11px] font-medium text-[var(--accent)] hover:bg-[var(--accent)]/20 disabled:opacity-40 cursor-pointer"
                  >
                    Check
                  </button>
                  {complexityFeedback && (
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                        complexityFeedback.matched
                          ? 'bg-[var(--status-pass)]/15 text-[var(--status-pass)]'
                          : complexityFeedback.matched === false
                          ? 'bg-[var(--diff-medium)]/15 text-[var(--diff-medium)]'
                          : 'bg-[var(--bg-panel)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {complexityFeedback.matched
                        ? 'Match'
                        : complexityFeedback.matched === false
                        ? 'Review'
                        : 'Saved'}
                    </span>
                  )}
                </div>
                {complexityFeedback && problem.complexityAnswer && (
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] leading-4 text-[var(--text-secondary)]">
                    <span className="font-mono text-[var(--text-primary)]">
                      Target: {problem.targetTimeComplexity ?? '—'} / {problem.targetSpaceComplexity ?? '—'}
                    </span>
                    <span className="text-[var(--text-muted)]">·</span>
                    <span>{problem.complexityAnswer}</span>
                  </div>
                )}
              </div>
            )}
            <div className="flex items-center gap-1 overflow-x-auto border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-2 py-1">
              {isCodeEngineTrack && (
                <button
                  type="button"
                  onClick={() => setBottomTab('results')}
                  className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap cursor-pointer ${
                    bottomTab === 'results'
                      ? 'bg-[var(--bg-panel)] text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Table2 className="h-3.5 w-3.5" />
                  Test Results & Output
                </button>
              )}
              {isCodeEngineTrack && (
                <button
                  type="button"
                  onClick={() => setBottomTab('schema')}
                  className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap cursor-pointer ${
                    bottomTab === 'schema'
                      ? 'bg-[var(--bg-panel)] text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Database className="h-3.5 w-3.5" />
                  {effectiveTrack === 'SQL' || effectiveTrack === 'PySpark'
                    ? 'Schema & Sample Data'
                    : 'Input Specs'}
                </button>
              )}
              {checklistItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => setBottomTab('rubric')}
                  className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap cursor-pointer ${
                    bottomTab === 'rubric'
                      ? 'bg-[var(--bg-panel)] text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Rubric / Checklist
                  <span className="ml-0.5 text-[10px] text-[var(--text-muted)] tabular-nums">
                    {checklistItems.filter((c) => rubricChecks[c.id]).length}/{checklistItems.length}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setBottomTab('ai')}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap cursor-pointer ${
                  bottomTab === 'ai'
                    ? 'bg-[var(--bg-panel)] text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
                AI Tutor
              </button>
            </div>

            <div className="flex-1 overflow-auto">
              {bottomTab === 'ai' && (
                <AiTutorPanel
                  mode={effectiveTrack}
                  problemTitle={`${problem.id}: ${problem.title}`}
                  problemPrompt={problem.prompt}
                  userCode={code}
                  errorOutput={latestErrorString}
                  schemaInfo={problem.sqlTables?.join(', ')}
                />
              )}

              {bottomTab === 'schema' && isCodeEngineTrack && (
                <SchemaAndInputSpecsPanel
                  problem={problem}
                  selectedTable={selectedTable}
                  onSelectTable={(t) => setSelectedTable(t)}
                  liveTableRows={
                    tableSample
                      ? {
                          columns: tableSample.columns,
                          rows: tableSample.rows,
                          engine: tableSample.engine,
                        }
                      : null
                  }
                />
              )}

              {bottomTab === 'rubric' && (
                <div className="p-3 text-xs space-y-2">
                  <div className="flex items-center justify-between text-[var(--text-secondary)]">
                    <span className="font-medium text-[var(--text-primary)]">
                      {problem.track === 'System Design'
                        ? '13-Point System Design Checklist'
                        : problem.track === 'Data Modelling'
                        ? 'Data Modelling Self-Eval Rubric'
                        : problem.track === 'AI / GenAI'
                        ? 'AI & Agentic Evaluation Checklist'
                        : problem.track === 'Senior DE' && problem.seniorDeRound
                        ? `${problem.seniorDeRound} Interview Rubric / Checklist`
                        : 'Production Scenario Checkpoints'}
                    </span>
                    <span className="tabular-nums">
                      {checklistItems.filter((c) => rubricChecks[c.id]).length} / {checklistItems.length} checked
                    </span>
                  </div>
                  {checklistItems.map((item) => (
                    <label
                      key={item.id}
                      className="flex items-start gap-2.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 cursor-pointer hover:bg-[var(--bg-panel-hover)]"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(rubricChecks[item.id])}
                        onChange={() => onToggleRubricCheck(item.id)}
                        className="mt-0.5 accent-[var(--accent)]"
                      />
                      <div>
                        <div className="text-[var(--text-primary)]">{item.label}</div>
                        {item.detail && <div className="text-[11px] text-[var(--text-secondary)]">{item.detail}</div>}
                      </div>
                    </label>
                  ))}
                </div>
              )}

              {bottomTab === 'results' && isCodeEngineTrack && (
                <div className="p-3 text-xs space-y-3">
                  {(
                    <div className="space-y-3">
                      {/* Persistent Case 1 / Case 2 / Case 3 / Custom Input Selector */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {(problem.testCases ?? []).slice(0, 3).map((tc, idx) => {
                            const st = caseStatuses[idx];
                            const selected = activeCaseIdx === idx;
                            return (
                              <button
                                key={tc.id}
                                type="button"
                                onClick={() => setActiveCaseIdx(idx)}
                                className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium cursor-pointer ${
                                  selected
                                    ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]'
                                    : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                                }`}
                              >
                                {st === 'pass' && <CheckCircle2 className="h-3 w-3 text-[var(--status-pass)]" />}
                                {st === 'fail' && <XCircle className="h-3 w-3 text-[var(--status-fail)]" />}
                                <span>Case {idx + 1}</span>
                                <span className="hidden sm:inline opacity-75">· {tc.label}</span>
                              </button>
                            );
                          })}
                          <button
                            type="button"
                            onClick={() => setActiveCaseIdx(3)}
                            className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium cursor-pointer ${
                              activeCaseIdx === 3
                                ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]'
                                : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            Custom Input
                          </button>
                        </div>

                        {effectiveTrack === 'PySpark' && (
                          <span className="rounded border border-[var(--diff-medium)]/40 bg-[var(--diff-medium)]/10 px-2 py-0.5 font-mono text-[10px] text-[var(--diff-medium)]">
                            PySpark Logical Simulator (local validation)
                          </span>
                        )}
                      </div>

                      {running ? (
                        <div className="flex items-center gap-2 text-[var(--text-secondary)]">
                          <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" />
                          <span>
                            Executing{' '}
                            {effectiveTrack === 'SQL'
                              ? 'all 3 cases via DuckDB-WASM / sql.js'
                              : effectiveTrack === 'PySpark'
                              ? 'PySpark Logical Simulator (local validation)'
                              : 'via Pyodide (Python 3)'}
                            ...
                          </span>
                        </div>
                      ) : activeCaseIdx === 3 ? (
                        /* Custom Input Tab across all 4 tracks */
                        <div className="space-y-2.5">
                          {effectiveTrack === 'SQL' && (
                            <>
                              <label className="block text-[11px] text-[var(--text-secondary)]">
                                {isStandaloneSqlTable
                                  ? `Optional SQL setup statements (appended to ${problem.sqlTables?.[0] ?? 'table'} schema in an isolated DB):`
                                  : 'Optional SQL setup statements (applied to an isolated DB before running your query):'}
                              </label>
                              <textarea
                                rows={3}
                                value={customSqlSetup}
                                onChange={(e) => setCustomSqlSetup(e.target.value)}
                                placeholder={
                                  isStandaloneSqlTable
                                    ? `e.g., INSERT INTO ${problem.sqlTables?.[0] ?? 'table'} VALUES (...);`
                                    : "e.g., INSERT INTO orders VALUES (9999, 1, '2026-04-01', 'completed', 500.0, 0.0);"
                                }
                                className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-editor)] p-2 font-mono text-[11px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                              />
                              {sqlCustomResult && (
                                <div className="space-y-2">
                                  <div className="flex items-center justify-between text-[var(--text-secondary)]">
                                    <span>
                                      {sqlCustomResult.error
                                        ? 'Custom SQL Error'
                                        : `${sqlCustomResult.rows.length} row(s) returned`}
                                    </span>
                                    <span className="font-mono tabular-nums">
                                      {sqlCustomResult.engine} · {sqlCustomResult.runtimeMs} ms
                                    </span>
                                  </div>
                                  {sqlCustomResult.error ? (
                                    <pre className="rounded border border-[var(--status-fail)]/40 bg-[var(--bg-editor)] p-2 font-mono text-[11px] text-[var(--status-fail)] whitespace-pre-wrap">
                                      {sqlCustomResult.error}
                                    </pre>
                                  ) : (
                                    <DataTableGrid
                                      columns={sqlCustomResult.columns}
                                      rows={sqlCustomResult.rows}
                                      maxRows={20}
                                    />
                                  )}
                                </div>
                              )}
                            </>
                          )}
                          {(effectiveTrack === 'Python' || effectiveTrack === 'DSA') && (
                            <>
                              <label className="block text-[11px] text-[var(--text-secondary)]">
                                Custom Python call expression (click Run to evaluate live in Pyodide):
                              </label>
                              <input
                                type="text"
                                value={customPyExpr}
                                onChange={(e) => setCustomPyExpr(e.target.value)}
                                placeholder="solve([1, 2, 3])"
                                className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-editor)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                              />
                              {pyCustomResult && (
                                <div className="space-y-2 font-mono text-[11px]">
                                  <div className="text-[var(--text-muted)] tabular-nums">
                                    Pyodide · {pyCustomResult.runtimeMs} ms
                                  </div>
                                  {pyCustomResult.error ? (
                                    <pre className="rounded border border-[var(--status-fail)]/40 bg-[var(--bg-editor)] p-2 text-[var(--status-fail)] whitespace-pre-wrap">
                                      {pyCustomResult.error}
                                    </pre>
                                  ) : (
                                    <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-editor)] p-2">
                                      <span className="text-[var(--text-secondary)]">Actual Output: </span>
                                      <span className="text-[var(--status-pass)] break-all">
                                        {pyCustomResult.actual !== '' ? pyCustomResult.actual : 'None'}
                                      </span>
                                    </div>
                                  )}
                                  {pyCustomResult.stdout && (
                                    <pre className="rounded border border-[var(--border-subtle)] bg-[var(--bg-editor)] p-2 whitespace-pre-wrap">
                                      stdout: {pyCustomResult.stdout}
                                    </pre>
                                  )}
                                </div>
                              )}
                            </>
                          )}
                          {effectiveTrack === 'PySpark' && (
                            <>
                              <label className="block text-[11px] text-[var(--text-secondary)]">
                                Custom sample JSON rows for local AST & schema validation preview:
                              </label>
                              <textarea
                                rows={3}
                                value={customSparkInput}
                                onChange={(e) => setCustomSparkInput(e.target.value)}
                                className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-editor)] p-2 font-mono text-[11px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                              />
                              <div className="text-[11px] text-[var(--diff-medium)]">
                                Click Run to validate your PySpark transformation logic locally against the schema.
                              </div>
                            </>
                          )}
                        </div>
                      ) : effectiveTrack === 'SQL' && sqlCaseResults.length > 0 ? (
                        (() => {
                          const tc = problem.testCases?.[activeCaseIdx];
                          const res = sqlCaseResults[activeCaseIdx] ?? sqlCaseResults[0];
                          const allPassed = sqlCaseResults.every((r) => r.passed);
                          return (
                            <div className="space-y-2.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5 font-semibold">
                                  {res.passed ? (
                                    <CheckCircle2 className="h-4 w-4 text-[var(--status-pass)]" />
                                  ) : (
                                    <XCircle className="h-4 w-4 text-[var(--status-fail)]" />
                                  )}
                                  <span className={res.passed ? 'text-[var(--status-pass)]' : 'text-[var(--status-fail)]'}>
                                    {tc ? `Case ${activeCaseIdx + 1} (${tc.label}): ` : ''}
                                    {res.message}
                                  </span>
                                </div>
                                <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                                  {sqlCaseResults.filter((r) => r.passed).length}/{sqlCaseResults.length} passed ·{' '}
                                  {res.engine} · {res.runtimeMs} ms{allPassed ? ' · All green' : ''}
                                </span>
                              </div>

                              {res.error && (
                                <pre className="rounded border border-[var(--status-fail)]/40 bg-[var(--bg-editor)] p-2.5 font-mono text-[var(--status-fail)] whitespace-pre-wrap">
                                  {res.error}
                                </pre>
                              )}

                              {res.diagnosticHints && res.diagnosticHints.length > 0 && (
                                <div className="rounded border border-[var(--diff-medium)]/40 bg-[var(--diff-medium)]/10 px-2.5 py-2 text-[11px] space-y-1">
                                  <div className="font-semibold text-[var(--diff-medium)]">
                                    Diff-First Diagnostics
                                  </div>
                                  <ul className="list-disc pl-4 space-y-0.5 text-[var(--text-primary)]">
                                    {res.diagnosticHints.map((tip, i) => (
                                      <li key={i}>{tip}</li>
                                    ))}
                                  </ul>
                                </div>
                              )}

                              {!res.passed && (
                                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                  <span className="text-[var(--text-muted)]">Mistake tags:</span>
                                  {MISTAKE_TAG_OPTIONS.map((tag) => {
                                    const active = selectedMistakeTags.includes(tag.id);
                                    return (
                                      <button
                                        key={tag.id}
                                        type="button"
                                        onClick={() =>
                                          setSelectedMistakeTags((prev) =>
                                            active ? prev.filter((x) => x !== tag.id) : [...prev, tag.id]
                                          )
                                        }
                                        className={`rounded border px-1.5 py-0.5 font-mono text-[10px] cursor-pointer ${
                                          active
                                            ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]'
                                            : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                                        }`}
                                      >
                                        {tag.label}
                                      </button>
                                    );
                                  })}
                                </div>
                              )}

                              {res.mismatches.length > 0 && (
                                <div className="space-y-1">
                                  <div className="font-medium text-[var(--text-secondary)]">
                                    Cell Diffs ({res.mismatches.length}):
                                  </div>
                                  <div className="overflow-x-auto rounded border border-[var(--border-subtle)]">
                                    <table className="w-full border-collapse font-mono text-[11px]">
                                      <thead>
                                        <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] text-[var(--text-secondary)]">
                                          <th className="px-2 py-1 text-left">Row</th>
                                          <th className="px-2 py-1 text-left">Column</th>
                                          <th className="px-2 py-1 text-left">Expected</th>
                                          <th className="px-2 py-1 text-left">Actual</th>
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {res.mismatches.map((m, i) => (
                                          <tr key={i} className="border-b border-[var(--border-subtle)]/50">
                                            <td className="px-2 py-1 tabular-nums">{m.row + 1}</td>
                                            <td className="px-2 py-1">{m.columnName}</td>
                                            <td className="px-2 py-1 text-[var(--status-pass)]">{m.expected}</td>
                                            <td className="px-2 py-1 text-[var(--status-fail)]">{m.actual}</td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                </div>
                              )}

                              <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
                                <div className="space-y-1">
                                  <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                                    <span className="font-medium text-[var(--text-primary)]">Actual Output</span>
                                    <span className="font-mono tabular-nums">{res.actualRows.length} row(s)</span>
                                  </div>
                                  <DataTableGrid
                                    columns={res.actualColumns}
                                    rows={res.actualRows}
                                    emptyText="0 rows returned"
                                    maxRows={20}
                                    compact
                                  />
                                </div>
                                <div className="space-y-1">
                                  <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                                    <span className="font-medium text-[var(--status-pass)]">Expected Output</span>
                                    <span className="font-mono tabular-nums">{res.expectedRows.length} row(s)</span>
                                  </div>
                                  <DataTableGrid
                                    columns={res.expectedColumns}
                                    rows={res.expectedRows}
                                    emptyText="0 rows expected"
                                    maxRows={20}
                                    compact
                                  />
                                </div>
                              </div>
                            </div>
                          );
                        })()
                      ) : (effectiveTrack === 'Python' || effectiveTrack === 'DSA') && pyEvalResult ? (
                        (() => {
                          const r = pyEvalResult.results[activeCaseIdx] ?? pyEvalResult.results[0];
                          const tc = problem.testCases?.[activeCaseIdx];
                          const formatSerialized = (val: unknown, fallback: string): string => {
                            if (typeof val === 'string' && val.length > 0) return val;
                            if (val === null || val === undefined || val === '') return fallback;
                            try {
                              return JSON.stringify(val);
                            } catch {
                              return String(val);
                            }
                          };
                          const expectedFallback = formatSerialized(
                            tc?.expectedJson ??
                              (typeof tc?.expectedRowsOrValue === 'string' ? tc.expectedRowsOrValue : undefined) ??
                              problem.pythonTests?.[activeCaseIdx]?.expectedJson,
                            'null'
                          );
                          const displayExpected = r ? formatSerialized(r.expected, expectedFallback) : expectedFallback;
                          const displayActual = r
                            ? r.error
                              ? r.actual
                                ? `${r.actual}\n${r.error}`
                                : r.error
                              : formatSerialized(r.actual, 'None')
                            : 'None';
                          const hasConstraintWarnings =
                            Boolean(pyEvalResult.constraintWarnings && pyEvalResult.constraintWarnings.length > 0);
                          return (
                            <div className="space-y-2.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span
                                    className={`font-semibold ${
                                      pyEvalResult.passed ? 'text-[var(--status-pass)]' : 'text-[var(--status-fail)]'
                                    }`}
                                  >
                                    {pyEvalResult.passed
                                      ? `Accepted — ${pyEvalResult.results.length}/${pyEvalResult.results.length} cases passed`
                                      : pyEvalResult.timedOut
                                      ? 'Time Limit Exceeded'
                                      : pyEvalResult.error
                                      ? 'Runtime / Syntax Error'
                                      : `${pyEvalResult.results.filter((x) => x.passed).length}/${pyEvalResult.results.length} cases passed`}
                                  </span>
                                  {hasConstraintWarnings && (
                                    <span
                                      className="inline-flex items-center gap-1 rounded border border-[var(--diff-medium)]/40 bg-[var(--diff-medium)]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--diff-medium)]"
                                      title="Non-blocking time complexity check"
                                    >
                                      <AlertTriangle className="h-3 w-3 shrink-0" />
                                      Constraint Warning
                                    </span>
                                  )}
                                </div>
                                <span className="font-mono text-[var(--text-muted)] tabular-nums">
                                  Pyodide · {pyEvalResult.runtimeMs} ms
                                </span>
                              </div>
                              {hasConstraintWarnings && pyEvalResult.constraintWarnings && (
                                <div className="rounded border border-[var(--diff-medium)]/40 bg-[var(--diff-medium)]/10 p-2.5 text-[11px] text-[var(--diff-medium)] space-y-1">
                                  <div className="font-semibold">Constraint Warning (non-blocking)</div>
                                  {pyEvalResult.constraintWarnings.map((w, idx) => (
                                    <div key={idx} className="leading-snug text-[var(--text-primary)]">
                                      {w}
                                    </div>
                                  ))}
                                </div>
                              )}
                              {pyEvalResult.error && (
                                <pre className="rounded border border-[var(--status-fail)]/40 bg-[var(--bg-editor)] p-2.5 font-mono text-[11px] text-[var(--status-fail)] whitespace-pre-wrap">
                                  {pyEvalResult.error}
                                </pre>
                              )}
                              {r && (
                                <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 font-mono text-[11px] space-y-2">
                                  <div className="flex items-center justify-between">
                                    <span className="font-semibold text-[var(--text-primary)]">
                                      Case {activeCaseIdx + 1} · {tc?.label ?? r.name}
                                    </span>
                                    <span className={r.passed ? 'text-[var(--status-pass)]' : 'text-[var(--status-fail)]'}>
                                      {r.passed ? 'PASS' : 'FAIL'}
                                    </span>
                                  </div>
                                  <div className="text-[var(--text-secondary)]">
                                    Input:{' '}
                                    <span className="text-[var(--text-primary)] break-all">
                                      {tc?.pythonExpression ?? problem.pythonTests?.[activeCaseIdx]?.expression ?? ''}
                                    </span>
                                  </div>
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                    <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-editor)] p-2">
                                      <div className="mb-1 text-[10px] text-[var(--text-muted)]">Expected Value</div>
                                      <pre className="text-[var(--status-pass)] whitespace-pre-wrap break-all font-mono text-[11px]">
                                        {displayExpected}
                                      </pre>
                                    </div>
                                    <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-editor)] p-2">
                                      <div className="mb-1 text-[10px] text-[var(--text-muted)]">Actual Value</div>
                                      <pre
                                        className={`whitespace-pre-wrap break-all font-mono text-[11px] ${
                                          r.passed ? 'text-[var(--status-pass)]' : 'text-[var(--status-fail)]'
                                        }`}
                                      >
                                        {displayActual}
                                      </pre>
                                    </div>
                                  </div>
                                </div>
                              )}
                              {pyEvalResult.stdout && (
                                <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-editor)] p-2 font-mono text-[11px]">
                                  <div className="mb-1 text-[var(--text-muted)]">stdout:</div>
                                  <pre className="whitespace-pre-wrap">{pyEvalResult.stdout}</pre>
                                </div>
                              )}
                              {pyEvalResult.stderr && (
                                <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-editor)] p-2 font-mono text-[11px] text-[var(--status-fail)]">
                                  <div className="mb-1 text-[var(--text-muted)]">stderr:</div>
                                  <pre className="whitespace-pre-wrap">{pyEvalResult.stderr}</pre>
                                </div>
                              )}
                            </div>
                          );
                        })()
                      ) : effectiveTrack === 'PySpark' && sparkEvalResult ? (
                        (() => {
                          const tc = problem.testCases?.[activeCaseIdx] ?? problem.testCases?.[0];
                          return (
                            <div className="space-y-2.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span
                                  className={`font-semibold ${
                                    sparkEvalResult.passed ? 'text-[var(--status-pass)]' : 'text-[var(--status-fail)]'
                                  }`}
                                >
                                  {sparkEvalResult.passed
                                    ? `PASS — Logical Validation Passed (${sparkEvalResult.ruleResults.filter((r) => r.passed).length}/${sparkEvalResult.ruleResults.length} rules)`
                                    : `FAIL — ${sparkEvalResult.syntaxErrors.length} syntax/import error(s), ${sparkEvalResult.ruleResults.filter((r) => r.required && !r.passed).length} rule failure(s)`}
                                </span>
                                <span className="font-mono text-[var(--text-muted)] tabular-nums">
                                  {sparkEvalResult.runtimeMs} ms
                                </span>
                              </div>
                              {sparkEvalResult.syntaxErrors.length > 0 && (
                                <div className="rounded border border-[var(--status-fail)]/40 bg-[var(--bg-editor)] p-2.5 font-mono text-[11px] text-[var(--status-fail)] space-y-1">
                                  <div className="font-semibold">Syntax / Import / Expression Errors:</div>
                                  {sparkEvalResult.syntaxErrors.map((e, i) => (
                                    <div key={i}>• {e}</div>
                                  ))}
                                </div>
                              )}
                              <div className="space-y-1.5">
                                {sparkEvalResult.ruleResults.map((rule) => (
                                  <div
                                    key={rule.id}
                                    className="flex items-start justify-between gap-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-2"
                                  >
                                    <div>
                                      <div className="text-[var(--text-primary)]">{rule.label}</div>
                                      {!rule.passed && (
                                        <div className="text-[11px] text-[var(--text-secondary)]">{rule.hint}</div>
                                      )}
                                    </div>
                                    <span
                                      className={`font-mono text-[11px] font-medium shrink-0 ${
                                        rule.passed ? 'text-[var(--status-pass)]' : 'text-[var(--status-fail)]'
                                      }`}
                                    >
                                      {rule.passed ? 'PASS' : 'FAIL'}
                                    </span>
                                  </div>
                                ))}
                              </div>
                              {tc && Array.isArray(tc.expectedRowsOrValue) && (
                                <div className="space-y-1">
                                  <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                                    <span>Expected Output Contract · Case {activeCaseIdx + 1} ({tc.label})</span>
                                    <span className="font-mono tabular-nums">
                                      {tc.expectedColumns.length} cols · {tc.expectedRowsOrValue.length} rows
                                    </span>
                                  </div>
                                  <DataTableGrid
                                    columns={tc.expectedColumns}
                                    rows={tc.expectedRowsOrValue}
                                    emptyText="0 rows expected"
                                    maxRows={10}
                                    compact
                                  />
                                </div>
                              )}
                              {sparkEvalResult.detectedOps.length > 0 && (
                                <div className="text-[var(--text-secondary)]">
                                  Detected ops:{' '}
                                  <span className="font-mono text-[var(--text-primary)]">
                                    {sparkEvalResult.detectedOps.join(' → ')}
                                  </span>
                                </div>
                              )}
                              {sparkEvalResult.warnings.length > 0 && (
                                <div className="space-y-1 rounded border border-[var(--diff-medium)]/40 bg-[var(--bg-editor)] p-2.5 text-[var(--diff-medium)]">
                                  {sparkEvalResult.warnings.map((w, i) => (
                                    <div key={i}>{w}</div>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })()
                      ) : (
                        /* Idle state: preview active case expected contract immediately */
                        <div className="space-y-2 text-[var(--text-secondary)]">
                          <div>
                            Click <span className="font-medium text-[var(--text-primary)]">Run</span> (Ctrl/Cmd+Enter) to execute all 3 fixture cases or{' '}
                            <span className="font-medium text-[var(--text-primary)]">Submit</span> (Ctrl/Cmd+Shift+Enter) to evaluate and record progress.
                          </div>
                          {problem.testCases?.[activeCaseIdx] && (
                            <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 space-y-1.5">
                              <div className="text-[11px] font-medium text-[var(--text-primary)]">
                                Ready · Case {activeCaseIdx + 1}: {problem.testCases[activeCaseIdx].label}
                              </div>
                              <div className="text-[11px]">{problem.testCases[activeCaseIdx].description}</div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
