import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  DsaPattern,
  Question,
} from '../../types/platform';
import { DATASETS } from '../../data/datasets';
import {
  buildFivePartQuestionAnatomy,
  resolveQuestionDomainAndFormat,
} from '../../data/industryDomainCatalog';
import {
  ExpectedSqlPreviewResult,
  getDatasetPreview,
  getExpectedSqlOutputPreview,
  getSqlTestcaseFixturesPreview,
  runSqlExplainPlan,
  runSqlInBrowser,
  SqlDialectId,
  SqlExecutionResult,
  SqlExplainStep,
  SqlTestcaseFixturePreview,
} from '../../utils/sqlRunner';
import { extractDatasetPreviewFromSql } from '../../utils/datasetPreviewExtractor';
import { buildQuestionIOPreview } from '../../utils/expectedOutputBuilder';
import { PythonExecutionResult, runPythonInBrowser } from '../../utils/pythonRunner';
import { buildThreeDistinctTestCases } from '../../utils/strictGrader';
import { getPlainEnglishGoal } from '../../utils/questionGoal';
import {
  formatEditorCode,
  indentOrOutdentLines,
  toggleLineComment,
} from '../../utils/editorShortcuts';
import { CelebrationBurst } from '../visuals/CelebrationAndBadges';
import { FollowUpsSection } from './FollowUpsSection';
import { CompactClayTable } from './SolveIOComparisonCard';
import { renderCleanText } from '../CleanFormattedText';
import {
  Activity,
  ArrowRight,
  BookOpen,
  Bug,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Database,
  FileText,
  Layers,
  Lightbulb,
  Moon,
  Play,
  RotateCcw,
  ShieldAlert,
  Sun,
  Table2,
  Terminal,
  Trash2,
  XCircle,
} from 'lucide-react';

interface IdeWorkspaceProps {
  question: Question;
  code: string;
  onChangeCode: (val: string) => void;
  onOpenConcept: (conceptName: string) => void;
  onOpenPattern?: (patternName: DsaPattern) => void;
  onAskCopilot: (prompt: string) => void;
  onExecutionSnapshot?: (summary: string) => void;
  onAskQuestionMentor?: (
    mode:
      | 'debug'
      | 'from-scratch'
      | 'hint'
      | 'edge-cases'
      | 'quiz'
      | 'word-by-word'
      | 'concept-syntax'
      | 'data-model'
      | 'approach'
      | 'next-step',
    prompt: string
  ) => void;
  onRecordSubmission: (
    passed: boolean,
    meta?: { runtimeMs?: number; language?: string; codeSnapshot?: string; failedHints?: string[] }
  ) => void;
  isSolved: boolean;
  initialPlainTextDocMode?: boolean;
  focusEditorMode?: boolean;
  disableEditorialAndSolutions?: boolean;
  onSaveDraft?: (code: string) => void;
  onSaveToMistakeVault?: (details: { rootCause: string; fixTakeaway: string }) => void;
}

const IDE_CHARCOAL_STORAGE_KEY = 'dataforge_ide_charcoal_v1';

const IDE_CHARCOAL_STYLE: React.CSSProperties = {
  '--bg-canvas': '#141414',
  '--bg-frame': '#141414',
  '--bg-surface': '#1A1A1A',
  '--bg-surface-muted': '#262626',
  '--bg-card': '#1E1E1E',
  '--bg-elevated': '#262626',
  '--bg-secondary': '#262626',
  '--bg-editor': '#1A1A1A',
  '--bg-pill': '#262626',
  '--bg-strip': '#1E1E1E',
  '--border-hairline': '#2E2E2E',
  '--border-subtle': '#2E2E2E',
  '--rim-highlight': '#2E2E2E',
  '--text-primary': '#EFF1F6',
  '--text-secondary': '#9CA3AF',
  '--text-muted': '#9CA3AF',
  '--ink': '#EFF1F6',
  '--muted': '#9CA3AF',
  '--accent-primary': '#2DB55D',
  '--accent-primary-hover': '#26A352',
  '--accent-text-on-primary': '#FFFFFF',
  '--accent-contrast': '#FFFFFF',
  '--accent-ink': '#FFA116',
  '--accent-soft-bg': 'rgba(45, 181, 93, 0.14)',
  '--accent-soft-border': 'rgba(45, 181, 93, 0.35)',
  '--bg-btn': '#2DB55D',
  '--bg-btn-explore': '#FFA116',
  '--explore-contrast': '#141414',
  '--status-success': '#2DB55D',
  '--status-success-bg': 'rgba(45, 181, 93, 0.14)',
  '--status-success-border': 'rgba(45, 181, 93, 0.34)',
  '--status-warn': '#FFA116',
  '--status-warn-bg': 'rgba(255, 161, 22, 0.14)',
  '--status-warn-border': 'rgba(255, 161, 22, 0.34)',
  '--shadow': '0 1px 3px rgba(0, 0, 0, 0.35)',
  '--clay-shadow-card': '0 1px 3px rgba(0, 0, 0, 0.35)',
  '--clay-shadow-pill': '0 1px 2px rgba(0, 0, 0, 0.3)',
  color: '#EFF1F6',
} as React.CSSProperties;

type LeftPaneSubTab = 'description' | 'editorial' | 'solutions' | 'datamodel';

export const IdeWorkspace: React.FC<IdeWorkspaceProps> = ({
  question,
  code,
  onChangeCode,
  onOpenConcept,
  onOpenPattern,
  onAskCopilot,
  onExecutionSnapshot,
  onAskQuestionMentor,
  onRecordSubmission,
  isSolved,
  initialPlainTextDocMode = false,
  focusEditorMode = false,
  disableEditorialAndSolutions = false,
  onSaveDraft,
  onSaveToMistakeVault,
}) => {
  const defaultLang: 'sql' | 'python' | 'pyspark' =
    question.language === 'pyspark'
      ? 'pyspark'
      : question.language === 'python'
      ? 'python'
      : question.datasetId || question.customDataset
      ? 'sql'
      : 'python';

  const [selectedLang, setSelectedLang] = useState<'sql' | 'python' | 'pyspark'>(defaultLang);
  const [sqlDialect, setSqlDialect] = useState<SqlDialectId>('standard');
  const [ideCharcoalMode, setIdeCharcoalMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(IDE_CHARCOAL_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [leftTab, setLeftTab] = useState<LeftPaneSubTab>('description');
  const [hintsOpen, setHintsOpen] = useState(false);
  const [revealedHintTier, setRevealedHintTier] = useState<number>(0);
  const isSql = selectedLang === 'sql';
  const isEasy = question.difficulty === 'Easy';
  const hideHeavyWarnings = isEasy || Boolean(question.hideProductionWarnings);
  const hasSqlDataset = isSql || Boolean(question.datasetId || question.customDataset);
  const datasetId = question.datasetId || 'ecommerce_orders';
  const dataset = question.customDataset || DATASETS[datasetId] || DATASETS.ecommerce_orders;

  const { domain: industryDomain, dataFormat } = useMemo(
    () => resolveQuestionDomainAndFormat(question),
    [question]
  );
  const anatomy = useMemo(() => buildFivePartQuestionAnatomy(question), [question]);
  const plainEnglishGoal = useMemo(() => getPlainEnglishGoal(question), [question]);

  const [debugMode, setDebugMode] = useState(false);
  const [plainTextDocMode, setPlainTextDocMode] = useState(Boolean(initialPlainTextDocMode));
  const [selectedSchemaTab, setSelectedSchemaTab] = useState<string>('ALL');

  const [bottomTab, setBottomTab] = useState<'io' | 'result' | 'plan'>('io');
  const [benchExpanded, setBenchExpanded] = useState(false);
  const [activeCaseIdx, setActiveCaseIdx] = useState<0 | 1 | 2>(0);

  const [tablePreviews, setTablePreviews] = useState<
    Array<{ tableName: string; columns: string[]; rows: Array<Array<string | number | null>> }>
  >([]);
  const [expectedSqlPreview, setExpectedSqlPreview] = useState<ExpectedSqlPreviewResult | null>(null);
  const [sqlFixtureBundle, setSqlFixtureBundle] = useState<SqlTestcaseFixturePreview[]>([]);
  const [running, setRunning] = useState(false);
  const [draftSavedToast, setDraftSavedToast] = useState(false);
  const editorTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const savedToastTimerRef = useRef<number | null>(null);
  const [sqlResult, setSqlResult] = useState<SqlExecutionResult | null>(null);
  const [pyResult, setPyResult] = useState<PythonExecutionResult | null>(null);
  const [explainSteps, setExplainSteps] = useState<SqlExplainStep[] | null>(null);
  const [explainError, setExplainError] = useState<string | null>(null);
  const [submitMessage, setSubmitMessage] = useState<string | null>(null);
  const [showCelebration, setShowCelebration] = useState(false);
  const [vaultLoggedForRun, setVaultLoggedForRun] = useState(false);

  const extractedTables = useMemo(() => extractDatasetPreviewFromSql(dataset), [dataset]);

  const refSql = useMemo(
    () =>
      question.solutionCode ||
      question.approaches?.find((a) => a.tier === 'Optimized')?.code ||
      question.approaches?.[0]?.code,
    [question.solutionCode, question.approaches]
  );

  const toggleIdeCharcoalMode = () => {
    setIdeCharcoalMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(IDE_CHARCOAL_STORAGE_KEY, String(next));
      } catch {
        // ignore storage quota
      }
      return next;
    });
  };

  useEffect(() => {
    let cancelled = false;
    const lang: 'sql' | 'python' | 'pyspark' =
      question.language === 'pyspark'
        ? 'pyspark'
        : question.language === 'python'
        ? 'python'
        : question.datasetId || question.customDataset
        ? 'sql'
        : 'python';
    setSelectedLang(lang);
    setLeftTab('description');
    setHintsOpen(false);
    setRevealedHintTier(0);
    setSqlResult(null);
    setPyResult(null);
    setExplainSteps(null);
    setExplainError(null);
    setSubmitMessage(null);
    setShowCelebration(false);
    setVaultLoggedForRun(false);
    setDebugMode(false);
    setPlainTextDocMode(Boolean(initialPlainTextDocMode));
    setSelectedSchemaTab('ALL');
    setBottomTab('io');
    setActiveCaseIdx(0);
    setExpectedSqlPreview(null);
    setSqlFixtureBundle([]);
    onExecutionSnapshot?.('');

    if (lang === 'sql' || Boolean(question.datasetId || question.customDataset)) {
      getDatasetPreview(datasetId, question.customDataset)
        .then((res) => {
          if (!cancelled) setTablePreviews(res);
        })
        .catch(() => {
          if (!cancelled) setTablePreviews([]);
        });

      getExpectedSqlOutputPreview(refSql, datasetId, question.customDataset)
        .then((res) => {
          if (!cancelled) setExpectedSqlPreview(res);
        })
        .catch(() => {
          if (!cancelled) setExpectedSqlPreview(null);
        });

      getSqlTestcaseFixturesPreview(refSql, datasetId, question.customDataset, isEasy)
        .then((bundle) => {
          if (!cancelled) setSqlFixtureBundle(bundle);
        })
        .catch(() => {
          if (!cancelled) setSqlFixtureBundle([]);
        });
    } else {
      setTablePreviews([]);
      setExpectedSqlPreview(null);
      setSqlFixtureBundle([]);
    }

    return () => {
      cancelled = true;
    };
  }, [
    question.id,
    datasetId,
    question.language,
    question.datasetId,
    question.customDataset,
    refSql,
    isEasy,
    initialPlainTextDocMode,
    onExecutionSnapshot,
  ]);

  const activeSqlFixture = sqlFixtureBundle[activeCaseIdx] || null;

  const baseIoPreview = useMemo(
    () =>
      buildQuestionIOPreview(question, {
        isSql: hasSqlDataset,
        extractedSqlTables: extractedTables,
        liveTablePreviews: activeSqlFixture?.inputTables || tablePreviews,
        liveSqlExpected: activeSqlFixture?.expectedOutput || expectedSqlPreview,
      }),
    [question, hasSqlDataset, extractedTables, activeSqlFixture, tablePreviews, expectedSqlPreview]
  );

  const coreTestCases = useMemo(() => buildThreeDistinctTestCases(question), [question]);
  const testCases = coreTestCases;
  const activeCase = coreTestCases[activeCaseIdx] || coreTestCases[0];

  useEffect(() => {
    if (activeCaseIdx >= coreTestCases.length) {
      setActiveCaseIdx(0);
    }
  }, [activeCaseIdx, coreTestCases.length]);

  // For Python/PySpark questions, visibly update I/O preview when switching Testcase 1/2/3 tabs
  const ioPreview = useMemo(() => {
    if (hasSqlDataset) return baseIoPreview;
    if (activeCaseIdx === 0) return baseIoPreview;
    return {
      ...baseIoPreview,
      inputTables: [],
      inputFallbackText: activeCase.inputExpr || baseIoPreview.inputFallbackText,
      expectedOutputTable: null,
      expectedOutputText:
        activeCase.expectedJson || 'Evaluated dynamically during Run & Compare.',
    };
  }, [hasSqlDataset, activeCaseIdx, baseIoPreview, activeCase]);

  const triggerCelebration = () => {
    setShowCelebration(true);
    setTimeout(() => setShowCelebration(false), 1800);
  };

  const handleToggleDebugPipeline = () => {
    if (!debugMode && question.buggyCode) {
      onChangeCode(question.buggyCode);
      setDebugMode(true);
    } else {
      onChangeCode(question.starterCode || '');
      setDebugMode(false);
    }
  };

  const handleRun = async (isSubmit = false) => {
    setRunning(true);
    setSubmitMessage(null);
    setVaultLoggedForRun(false);
    setBottomTab('result');
    setBenchExpanded(true);

    if (isSql) {
      const fallbackExpected = question.examples?.[0]?.outputTable
        ? {
            columns: question.examples[0].outputTable.columns,
            rows: question.examples[0].outputTable.rows,
          }
        : null;

      const [res, plan] = await Promise.all([
        runSqlInBrowser(
          code,
          datasetId,
          coreTestCases,
          question.customDataset,
          sqlDialect,
          refSql,
          activeCaseIdx,
          fallbackExpected,
          isEasy
        ),
        runSqlExplainPlan(code, datasetId, question.customDataset),
      ]);
      setSqlResult(res);
      setPyResult(null);
      setExplainSteps(plan.steps);
      setExplainError(plan.error || null);

      const allPassed = res.success && res.testResults.every((t) => t.passed);
      const failedTests = res.testResults.filter((t) => !t.passed);
      const sqlSnap = res.error
        ? `SQLite Error: ${res.error}`
        : failedTests.length > 0
        ? `Failed SQL assertions: ${failedTests
            .map((t) => `${t.name} (${t.detail || 'mismatch'})`)
            .join('; ')}`
        : `Passed all ${res.testResults.length} SQL test cases (${res.rows.length} rows returned in ${res.executionMs}ms)`;
      onExecutionSnapshot?.(sqlSnap);

      if (isSubmit) {
        const failedHints = failedTests.map((t) => `${t.name}: ${t.detail || ''}`);
        onRecordSubmission(allPassed, {
          runtimeMs: res.executionMs,
          language: selectedLang,
          codeSnapshot: code,
          failedHints: res.error ? [res.error, ...failedHints] : failedHints,
        });
        if (allPassed) triggerCelebration();
        setSubmitMessage(
          allPassed
            ? `Accepted — All ${res.testResults.length} SQL test cases matched cell-by-cell and passed edge-case checks.`
            : 'Wrong Answer — Cell values, row counts, or schema failed on one or more test cases. Inspect the Actual vs Expected diff below.'
        );
      }
    } else {
      const res = await runPythonInBrowser(
        code,
        coreTestCases,
        question.solutionCode,
        question.buggyCode
      );
      setPyResult(res);
      setSqlResult(null);
      const allPassed = res.success && res.testResults.every((t) => t.passed);
      const failedTests = res.testResults.filter((t) => !t.passed);
      const pySnap = res.error
        ? `Python Error: ${res.error}`
        : failedTests.length > 0
        ? `Failed tests: ${failedTests
            .map(
              (t) =>
                `${t.name}${
                  t.actual
                    ? ` (Actual: ${t.actual}${t.expected ? ` | Expected: ${t.expected}` : ''})`
                    : ''
                }`
            )
            .join('; ')}`
        : `Passed all ${res.testResults.length} Python unit tests in ${res.executionMs}ms`;
      onExecutionSnapshot?.(pySnap);

      if (isSubmit) {
        const failedHints = failedTests.map(
          (t) => `${t.name} ${t.detail || t.description || ''} ${t.expected || ''}`
        );
        onRecordSubmission(allPassed, {
          runtimeMs: res.executionMs,
          language: selectedLang,
          codeSnapshot: code,
          failedHints: res.error ? [res.error, ...failedHints] : failedHints,
        });
        if (allPassed) triggerCelebration();
        setSubmitMessage(
          allPassed
            ? 'Accepted — All Python/PySpark unit & edge-case tests passed.'
            : 'Wrong Answer — Some assertions failed. Check Expected vs Actual output below.'
        );
      }
    }
    setRunning(false);
  };

  const triggerSaveDraft = () => {
    try {
      const existingRaw = localStorage.getItem('dataforge_ide_drafts_v1');
      const drafts = existingRaw ? (JSON.parse(existingRaw) as Record<string, string>) : {};
      drafts[question.id] = code;
      localStorage.setItem('dataforge_ide_drafts_v1', JSON.stringify(drafts));
    } catch {
      // ignore storage quota errors
    }
    onSaveDraft?.(code);
    setDraftSavedToast(true);
    if (savedToastTimerRef.current) {
      window.clearTimeout(savedToastTimerRef.current);
    }
    savedToastTimerRef.current = window.setTimeout(() => {
      setDraftSavedToast(false);
    }, 1800);
  };

  useEffect(() => {
    return () => {
      if (savedToastTimerRef.current) {
        window.clearTimeout(savedToastTimerRef.current);
      }
    };
  }, []);

  const ideShortcutActionsRef = useRef<{
    handleRun: (isSubmit: boolean) => void;
    triggerSaveDraft: () => void;
    running: boolean;
    plainTextDocMode: boolean;
    testCaseCount: number;
  }>({
    handleRun,
    triggerSaveDraft,
    running,
    plainTextDocMode,
    testCaseCount: coreTestCases.length,
  });
  ideShortcutActionsRef.current = {
    handleRun,
    triggerSaveDraft,
    running,
    plainTextDocMode,
    testCaseCount: coreTestCases.length,
  };

  useEffect(() => {
    const onWorkspaceKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditorTarget = Boolean(
        editorTextareaRef.current && target === editorTextareaRef.current
      );
      const isOtherTypingInput = Boolean(
        target &&
          !isEditorTarget &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable)
      );

      // Never hijack unrelated search inputs, chat inputs, or modals
      if (isOtherTypingInput) return;

      const actions = ideShortcutActionsRef.current;

      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !isEditorTarget) {
        e.preventDefault();
        if (actions.running) return;
        if (e.shiftKey) {
          actions.handleRun(true);
        } else if (!actions.plainTextDocMode) {
          actions.handleRun(false);
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && (e.key.toLowerCase() === 's' || e.code === 'KeyS') && !isEditorTarget) {
        e.preventDefault();
        actions.triggerSaveDraft();
        return;
      }

      if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
        if (e.code === 'Digit1' || e.key === '1') {
          e.preventDefault();
          setActiveCaseIdx(0);
          setBenchExpanded(true);
          return;
        }
        if (e.code === 'Digit2' || e.key === '2') {
          e.preventDefault();
          setActiveCaseIdx(1);
          setBenchExpanded(true);
          return;
        }
        if (e.code === 'Digit3' || e.key === '3') {
          if (actions.testCaseCount >= 3) {
            e.preventDefault();
            setActiveCaseIdx(2);
            setBenchExpanded(true);
          }
          return;
        }
        if (e.code === 'KeyH' || e.key.toLowerCase() === 'h') {
          e.preventDefault();
          setHintsOpen(true);
          setRevealedHintTier((n) => Math.min(3, n + 1));
        }
      }
    };

    window.addEventListener('keydown', onWorkspaceKeyDown);
    return () => window.removeEventListener('keydown', onWorkspaceKeyDown);
  }, []);

  const approaches = question.approaches || [];

  const progressiveHints = useMemo(
    () => [
      {
        tier: 'Hint 1 · Grain & Approach',
        body: `Target Grain: ${anatomy.dataModellingBlueprint.grain}. ${anatomy.engineerApproach.stepByStepPlan[0] || ''}`,
      },
      {
        tier: 'Hint 2 · Key Function & Edge Case',
        body: `${anatomy.conceptAndSyntaxGuide.dialectNote} Watch out for: ${anatomy.dataModellingBlueprint.edgeCases[0]}`,
      },
      {
        tier: 'Hint 3 · Query / Code Skeleton',
        body: anatomy.engineerApproach.codeSkeleton,
        isCode: true,
      },
    ],
    [anatomy]
  );

  const visibleTables = useMemo(() => {
    if (selectedSchemaTab === 'ALL') return extractedTables;
    return extractedTables.filter((t) => t.tableName === selectedSchemaTab);
  }, [extractedTables, selectedSchemaTab]);

  // Strict cell-by-cell comparison state for the currently selected SQL testcase
  const activeSqlCaseResult = sqlResult?.caseResults?.[activeCaseIdx] || null;
  const displayedSqlCols = activeSqlCaseResult
    ? activeSqlCaseResult.columns
    : sqlResult?.columns || [];
  const displayedSqlRows = activeSqlCaseResult
    ? activeSqlCaseResult.rows
    : sqlResult?.rows || [];
  const displayedSqlExpectedTable = activeSqlCaseResult?.expectedColumns
    ? {
        tableName: `Expected Output (${activeCase.tabLabel})`,
        columns: activeSqlCaseResult.expectedColumns,
        rows: activeSqlCaseResult.expectedRows || [],
      }
    : ioPreview.expectedOutputTable;
  const activeSqlComparison = activeSqlCaseResult?.comparison ?? sqlResult?.comparison ?? null;

  return (
    <div
      data-ide-theme={ideCharcoalMode ? 'charcoal' : 'palette'}
      style={ideCharcoalMode ? IDE_CHARCOAL_STYLE : undefined}
      className={`h-full min-h-0 flex-1 flex flex-col gap-0 relative ${
        ideCharcoalMode ? 'bg-[#141414]' : ''
      }`}
    >
      <CelebrationBurst
        visible={showCelebration}
        label="Accepted"
        sublabel="All assertions passed & recorded!"
      />

      {/* Top 2-Column Split: Locked Equal-Height Problem+Schemas & Code/SQL Editor */}
      <div
        className={`workspace-split-grid workspace-split-ide${
          focusEditorMode ? ' workspace-split-single' : ''
        }`}
      >
        {!focusEditorMode && (
          <div className="ide-flush-surface workspace-pane">
            <div className="px-4 py-3 border-b border-subtle space-y-2 shrink-0">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-1.5 text-muted tabular-nums">
                  <span className="font-mono font-bold text-accent">
                    #{String(question.number).padStart(3, '0')}
                  </span>
                  {question.leetcodeNumber && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono font-semibold text-primary">
                        LC #{question.leetcodeNumber}
                      </span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-primary">{question.company}</span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {isSolved && (
                    <span className="text-emerald-700 dark:text-emerald-400 font-bold flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Solved</span>
                    </span>
                  )}
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                      question.difficulty === 'Easy'
                        ? 'badge-easy'
                        : question.difficulty === 'Medium'
                        ? 'badge-medium'
                        : 'badge-hard'
                    }`}
                  >
                    {question.difficulty}
                  </span>
                </div>
              </div>

              <h2 className="font-display text-[15px] font-extrabold text-primary leading-snug">
                {question.title}
              </h2>

              {question.alternateTitles && question.alternateTitles.length > 0 && (
                <p className="text-[11px] text-muted leading-snug">
                  <span className="font-semibold text-primary/80">Also known as: </span>
                  {question.alternateTitles.join(' · ')}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span
                  title={industryDomain.datasetFlavor}
                  className="px-2.5 py-0.5 rounded-full bg-secondary border border-subtle text-[10.5px] font-bold text-primary whitespace-nowrap"
                >
                  {industryDomain.shortLabel}
                </span>
                {!hideHeavyWarnings && (
                  <span
                    title={dataFormat.formatQuirks}
                    className="px-2.5 py-0.5 rounded-full bg-canvas border border-subtle text-[10.5px] font-bold text-accent whitespace-nowrap"
                  >
                    {dataFormat.shortLabel}
                  </span>
                )}
                {question.dsaPattern && (
                  <button
                    type="button"
                    onClick={() => onOpenPattern?.(question.dsaPattern!)}
                    title="Open Pattern Masterclass Drawer"
                    className="clay-pill px-2.5 py-0.5 text-[11px] font-bold text-accent whitespace-nowrap cursor-pointer"
                  >
                    {question.dsaPattern}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onOpenConcept(question.concept)}
                  className="clay-pill px-2.5 py-0.5 text-[11px] font-semibold text-primary inline-flex items-center gap-1 cursor-pointer"
                >
                  <BookOpen className="w-3 h-3 text-accent" />
                  <span>{question.concept}</span>
                </button>
              </div>

              {/* Left Pane Sub-Tabs: Description | Editorial | Solutions | Data Model */}
              <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-subtle/60">
                {[
                  { id: 'description' as LeftPaneSubTab, label: 'Description', icon: FileText },
                  { id: 'editorial' as LeftPaneSubTab, label: 'Editorial', icon: BookOpen },
                  { id: 'solutions' as LeftPaneSubTab, label: 'Solutions', icon: Code2 },
                  { id: 'datamodel' as LeftPaneSubTab, label: 'Data Model', icon: Database },
                ].map((tabItem) => {
                  const Icon = tabItem.icon;
                  const active = leftTab === tabItem.id;
                  return (
                    <button
                      key={tabItem.id}
                      type="button"
                      onClick={() => setLeftTab(tabItem.id)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                        active ? 'clay-btn-coral' : 'clay-pill text-muted hover:text-primary'
                      }`}
                    >
                      <Icon className="w-3 h-3" />
                      <span>{tabItem.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3.5 text-xs">
              {leftTab === 'description' && (
                <>
                  <div
                    className="rounded-xl border px-3 py-2 space-y-0.5"
                    style={{
                      backgroundColor: 'var(--accent-soft-bg)',
                      borderColor: 'var(--accent-soft-border)',
                    }}
                  >
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-accent">
                      Goal
                    </div>
                    <p className="text-[12.5px] font-medium text-primary leading-snug">
                      {plainEnglishGoal}
                    </p>
                  </div>

                  <p className="text-[13px] text-primary/90 leading-relaxed whitespace-pre-line">
                    {renderCleanText(question.prompt)}
                  </p>

                  {/* Inline SQL Schemas + Sample Seed Rows with Compact Padding & Table Switcher */}
                  {hasSqlDataset && extractedTables.length > 0 && (
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-display font-bold text-primary text-[12.5px]">
                          Input Schemas &amp; Sample Data ({activeCase.tabLabel})
                        </h3>
                        {extractedTables.length > 1 && (
                          <div className="flex flex-wrap items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setSelectedSchemaTab('ALL')}
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer transition-colors ${
                                selectedSchemaTab === 'ALL'
                                  ? 'bg-accent text-accent-contrast'
                                  : 'clay-pill text-muted hover:text-primary'
                              }`}
                            >
                              All ({extractedTables.length})
                            </button>
                            {extractedTables.map((t) => (
                              <button
                                key={t.tableName}
                                type="button"
                                onClick={() => setSelectedSchemaTab(t.tableName)}
                                className={`px-2 py-0.5 rounded-full font-mono text-[10px] font-bold cursor-pointer transition-colors ${
                                  selectedSchemaTab === t.tableName
                                    ? 'bg-accent text-accent-contrast'
                                    : 'clay-pill text-muted hover:text-primary'
                                }`}
                              >
                                {t.tableName}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {visibleTables.map((tbl) => {
                        const fixtureTable = activeSqlFixture?.inputTables.find(
                          (p) => p.tableName.toLowerCase() === tbl.tableName.toLowerCase()
                        );
                        const wasmMatch =
                          fixtureTable ||
                          tablePreviews.find(
                            (p) => p.tableName.toLowerCase() === tbl.tableName.toLowerCase()
                          );
                        const sampleCols =
                          wasmMatch && wasmMatch.columns.length > 0
                            ? wasmMatch.columns
                            : tbl.columns.map((c) => c.name);
                        const sampleRows = wasmMatch ? wasmMatch.rows : tbl.sampleRows;
                        return (
                          <div
                            key={tbl.tableName}
                            className="clay-inset overflow-hidden"
                          >
                            <div className="px-2.5 py-1.5 bg-card/70 font-mono text-[11px] font-bold text-accent border-b border-subtle flex items-center justify-between gap-2">
                              <span>Table: {tbl.tableName}</span>
                              <span className="text-[10px] font-normal text-muted tabular-nums">
                                {tbl.columns.length} cols · {sampleRows.length} rows
                              </span>
                            </div>
                            <div className="overflow-x-auto bg-card/45">
                              <table className="w-full text-left font-mono text-[10.5px] leading-snug">
                                <thead>
                                  <tr className="border-b border-subtle text-muted bg-secondary/35">
                                    <th className="px-2 py-1 font-semibold whitespace-nowrap">Column</th>
                                    <th className="px-2 py-1 font-semibold whitespace-nowrap">Type</th>
                                    <th className="px-2 py-1 font-semibold whitespace-nowrap">Notes</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-subtle/60">
                                  {tbl.columns.map((col) => (
                                    <tr key={col.name}>
                                      <td className="px-2 py-1 text-primary whitespace-nowrap font-semibold">
                                        {col.name}
                                      </td>
                                      <td className="px-2 py-1 text-muted whitespace-nowrap">{col.type}</td>
                                      <td className="px-2 py-1 text-muted/90 whitespace-nowrap font-sans text-[10px]">
                                        {col.notes}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>

                            {sampleRows.length > 0 && (
                              <div className="border-t border-subtle bg-card/35">
                                <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-muted border-b border-subtle/50">
                                  Sample Rows ({tbl.tableName})
                                </div>
                                <div className="overflow-x-auto">
                                  <table className="w-full text-left font-mono text-[10.5px] leading-snug tabular-nums">
                                    <thead>
                                      <tr className="border-b border-subtle text-muted bg-secondary/30">
                                        {sampleCols.map((colName) => (
                                          <th
                                            key={colName}
                                            className="px-2 py-1 font-semibold whitespace-nowrap"
                                          >
                                            {colName}
                                          </th>
                                        ))}
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-subtle/60">
                                      {sampleRows.slice(0, 8).map((row, rIdx) => (
                                        <tr key={rIdx}>
                                          {row.map((val, cIdx) => (
                                            <td
                                              key={cIdx}
                                              className={`px-2 py-1 whitespace-nowrap ${
                                                val === null ? 'text-muted italic' : 'text-primary/90'
                                              }`}
                                            >
                                              {val === null ? 'NULL' : String(val)}
                                            </td>
                                          ))}
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Constraints (suppressed on Easy warm-ups to keep cards uncluttered) */}
                  {!hideHeavyWarnings && question.constraints && question.constraints.length > 0 && (
                    <div className="space-y-1.5">
                      <h3 className="font-bold text-primary">Constraints</h3>
                      <ul className="space-y-1 font-mono text-[11px] text-primary/80">
                        {question.constraints.map((c, i) => (
                          <li key={i} className="flex gap-2">
                            <span className="text-accent">•</span>
                            <span>{renderCleanText(c)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Mandatory Tier-1 Interviewer Follow-Ups */}
                  <FollowUpsSection
                    followUps={question.followUps || []}
                    onPracticeWithAi={onAskCopilot}
                  />
                </>
              )}

              {leftTab === 'editorial' && (
                <div className="space-y-3">
                  {disableEditorialAndSolutions ? (
                    <div className="clay-inset p-4 text-center space-y-1.5">
                      <div className="font-bold text-primary">Locked During Timed Mock Round</div>
                      <p className="text-muted">
                        Editorial notes unlock automatically once you complete or submit the timed mock session.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="clay-inset p-3 space-y-1.5">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-accent">
                          Concept &amp; Syntax Intuition
                        </div>
                        <p className="text-primary/90 leading-relaxed">
                          {renderCleanText(anatomy.conceptAndSyntaxGuide.definition)}
                        </p>
                        <p className="text-[11px] text-muted">
                          {renderCleanText(anatomy.conceptAndSyntaxGuide.dialectNote)}
                        </p>
                      </div>

                      <div className="clay-inset p-3 space-y-1.5">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-accent">
                          Canonical Syntax Pattern
                        </div>
                        <pre className="p-2.5 rounded-xl bg-editor border border-subtle font-mono text-[11px] text-primary overflow-x-auto whitespace-pre-wrap">
                          {anatomy.conceptAndSyntaxGuide.syntaxPattern}
                        </pre>
                      </div>

                      <div className="clay-inset p-3 space-y-1.5">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-accent">
                          Step-by-Step Engineering Approach
                        </div>
                        <ol className="space-y-1.5 list-decimal list-inside text-primary/90">
                          {anatomy.engineerApproach.stepByStepPlan.map((step, i) => (
                            <li key={i} className="leading-relaxed">
                              {renderCleanText(step)}
                            </li>
                          ))}
                        </ol>
                      </div>

                      {anatomy.engineerApproach.ambiguitiesToClarify.length > 0 && (
                        <div className="clay-inset p-3 space-y-1.5">
                          <div className="text-[11px] font-bold uppercase tracking-wider text-accent">
                            Clarifying Questions &amp; Pitfalls
                          </div>
                          <ul className="space-y-1 text-primary/90">
                            {anatomy.engineerApproach.ambiguitiesToClarify.map((m, i) => (
                              <li key={i} className="flex gap-2">
                                <span className="text-accent">•</span>
                                <span>{renderCleanText(m)}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              {leftTab === 'solutions' && (
                <div className="space-y-3">
                  {disableEditorialAndSolutions ? (
                    <div className="clay-inset p-4 text-center space-y-1.5">
                      <div className="font-bold text-primary">Locked During Timed Mock Round</div>
                      <p className="text-muted">
                        Reference solutions unlock after submitting the timed mock round.
                      </p>
                    </div>
                  ) : (
                    <>
                      {(approaches.length > 0
                        ? approaches
                        : [
                            {
                              name: 'Reference Production Implementation',
                              tier: 'Optimized' as const,
                              intuition: 'Handles edge cases, NULL semantics, and deterministic tie-breakers.',
                              walkthrough: [],
                              complexity: 'O(N log N) / Partition-Pruned',
                              costProfile: 'Minimal shuffle & memory footprint',
                              code: question.solutionCode || '-- Solution pending',
                            },
                          ]
                      ).map((app, idx) => (
                        <div key={idx} className="clay-inset p-3 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold text-primary">
                              {app.tier}: {renderCleanText(app.name)}
                            </span>
                            <button
                              type="button"
                              onClick={() => onChangeCode(app.code)}
                              className="clay-pill px-2.5 py-0.5 text-[10.5px] font-bold text-accent cursor-pointer"
                            >
                              Load into Editor
                            </button>
                          </div>
                          <div className="text-[11px] text-muted">
                            {app.complexity} · {app.costProfile}
                          </div>
                          <p className="text-primary/90 leading-relaxed">
                            {renderCleanText(app.intuition)}
                          </p>
                          <pre className="p-2.5 rounded-xl bg-editor border border-subtle font-mono text-[11px] text-primary overflow-x-auto whitespace-pre-wrap">
                            {app.code}
                          </pre>
                        </div>
                      ))}
                    </>
                  )}
                </div>
              )}

              {leftTab === 'datamodel' && (
                <div className="space-y-3">
                  <div className="clay-inset p-3 space-y-1.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-accent">
                      Output Grain &amp; Target Granularity
                    </div>
                    <p className="text-primary/90 leading-relaxed">
                      {renderCleanText(anatomy.dataModellingBlueprint.grain)}
                    </p>
                  </div>

                  <div className="clay-inset p-3 space-y-1.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-accent">
                      Keys, Joins &amp; Schema Relationships
                    </div>
                    <p className="text-primary/90 leading-relaxed">
                      {renderCleanText(anatomy.dataModellingBlueprint.relationships)}
                    </p>
                    {anatomy.dataModellingBlueprint.entities.length > 0 && (
                      <div className="space-y-1 pt-1">
                        {anatomy.dataModellingBlueprint.entities.map((ent, idx) => (
                          <div key={idx} className="text-[11px] text-muted font-mono">
                            <span className="font-bold text-accent">{ent.role}</span> {ent.name}:{' '}
                            <span className="text-primary">{ent.keys}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="clay-inset p-3 space-y-1.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-accent">
                      {hideHeavyWarnings ? 'Simple Input Check' : 'Data Quality & Edge Cases'}
                    </div>
                    <ul className="space-y-1 text-primary/90">
                      {anatomy.dataModellingBlueprint.edgeCases.map((eCase, idx) => (
                        <li key={idx} className="flex gap-2">
                          <span className="text-accent">•</span>
                          <span>{renderCleanText(eCase)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Right Pane: Dedicated Clean SQL/Python Code Editor */}
        <div className="ide-flush-surface workspace-pane">
          {focusEditorMode && (
            <div className="px-4 py-2 border-b border-subtle bg-secondary/50 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-primary">
                Focused Workspace — {question.title}
              </span>
              <span className="font-mono text-muted tabular-nums">
                {question.concept} · {question.difficulty}
              </span>
            </div>
          )}

          <div className="px-3.5 py-2.5 border-b border-subtle flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-mono font-semibold text-primary">
              <Terminal className="w-3.5 h-3.5 text-accent shrink-0" />
              <select
                value={selectedLang}
                onChange={(e) => setSelectedLang(e.target.value as 'sql' | 'python' | 'pyspark')}
                aria-label="Language Runtime"
                className="clay-pill px-2.5 py-1 text-[11px] font-mono font-bold text-primary focus:outline-none cursor-pointer"
              >
                <option value="sql">SQL Engine</option>
                <option value="python">Pure Python (DSA / Streams)</option>
                <option value="pyspark">PySpark DataFrame API</option>
              </select>

              {isSql && (
                <select
                  value={sqlDialect}
                  onChange={(e) => setSqlDialect(e.target.value as SqlDialectId)}
                  aria-label="SQL Dialect"
                  className="clay-pill px-2.5 py-1 text-[11px] font-semibold text-accent focus:outline-none cursor-pointer"
                >
                  <option value="standard">Standard / PostgreSQL</option>
                  <option value="bigquery">BigQuery SQL</option>
                  <option value="snowflake">Snowflake / Spark SQL</option>
                </select>
              )}

              <button
                type="button"
                onClick={() => {
                  setHintsOpen((v) => !v);
                  if (!hintsOpen && revealedHintTier === 0) setRevealedHintTier(1);
                }}
                className={`px-2.5 py-1 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                  hintsOpen ? 'clay-btn-teal' : 'clay-pill text-primary'
                }`}
              >
                <Lightbulb className="w-3 h-3 text-accent" />
                <span>Hints ({revealedHintTier}/3)</span>
                {hintsOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>

              {question.buggyCode && (!hideHeavyWarnings || /debug|fix/i.test(question.title)) && (
                <button
                  type="button"
                  onClick={handleToggleDebugPipeline}
                  className={`px-2.5 py-1 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                    debugMode ? 'clay-btn-teal' : 'clay-pill text-primary'
                  }`}
                >
                  <Bug className="w-3 h-3" />
                  <span>{debugMode ? 'Exit Debug' : 'Debug Broken'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setPlainTextDocMode((v) => !v)}
                title="Simulate a Google Doc coding interview (no syntax colors, no autocomplete, dry-run only before Submit)"
                className={`px-2.5 py-1 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                  plainTextDocMode ? 'clay-btn-coral' : 'clay-pill text-primary'
                }`}
              >
                <FileText className="w-3 h-3" />
                <span>{plainTextDocMode ? 'Doc Mode ON' : 'Doc Mode'}</span>
              </button>

              <button
                type="button"
                onClick={toggleIdeCharcoalMode}
                aria-pressed={ideCharcoalMode}
                title="Toggle LeetCode-style IDE Charcoal Practice Theme (#141414 / #1A1A1A with #2DB55D & #FFA116)"
                className={`px-2.5 py-1 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                  ideCharcoalMode ? 'clay-btn-coral' : 'clay-pill text-primary'
                }`}
              >
                {ideCharcoalMode ? (
                  <Sun className="w-3 h-3" />
                ) : (
                  <Moon className="w-3 h-3 text-accent" />
                )}
                <span>{ideCharcoalMode ? 'IDE Charcoal ON' : 'IDE Charcoal'}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {draftSavedToast && (
                <span
                  role="status"
                  aria-live="polite"
                  className="px-2 py-0.5 rounded-full bg-secondary border border-subtle text-[10.5px] font-bold text-accent inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <Check className="w-3 h-3" />
                  <span>Saved</span>
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  setDebugMode(false);
                  setSqlResult(null);
                  setPyResult(null);
                  setExplainSteps(null);
                  setExplainError(null);
                  setSubmitMessage(null);
                  onExecutionSnapshot?.('');
                  try {
                    const raw = localStorage.getItem('dataforge_ide_drafts_v1');
                    if (raw) {
                      const drafts = JSON.parse(raw) as Record<string, string>;
                      delete drafts[question.id];
                      localStorage.setItem('dataforge_ide_drafts_v1', JSON.stringify(drafts));
                    }
                  } catch {
                    // ignore storage errors
                  }
                  onChangeCode(question.starterCode || '');
                  if (hasSqlDataset) {
                    getDatasetPreview(datasetId, question.customDataset)
                      .then(setTablePreviews)
                      .catch(() => setTablePreviews([]));
                  }
                }}
                title="Reset starter code and sample dataset preview"
                className="clay-pill px-2.5 py-1 text-[11px] font-bold text-muted hover:text-primary inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeCode('')}
                className="clay-pill px-2.5 py-1 text-[11px] font-bold text-danger inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                <span>Clear</span>
              </button>
              <button
                type="button"
                disabled={running || plainTextDocMode}
                onClick={() => {
                  if (!running) handleRun(false);
                }}
                title={
                  plainTextDocMode
                    ? 'Run disabled in Google Doc Plain-Text Mode — mentally dry-run before Submit!'
                    : 'Run active testcase (Ctrl/⌘ + Enter)'
                }
                className="clay-btn-teal px-3 py-1 text-[11px] font-bold disabled:opacity-35 disabled:cursor-not-allowed inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-3 h-3" />
                <span>{plainTextDocMode ? 'Dry-Run' : running ? 'Running...' : 'Run'}</span>
              </button>
              <button
                type="button"
                disabled={running}
                onClick={() => {
                  if (!running) handleRun(true);
                }}
                title={`Submit against all ${coreTestCases.length} testcases (Ctrl/⌘ + Shift + Enter)`}
                className="clay-btn-coral px-3.5 py-1 text-[11px] font-bold disabled:opacity-35 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
              >
                Submit
              </button>
            </div>
          </div>

          {isSql && (
            <div className="px-4 py-1.5 bg-secondary/45 border-b border-subtle text-[11px] text-muted flex flex-wrap items-center justify-between gap-2 shrink-0">
              <span>
                <strong className="text-primary">
                  {sqlDialect === 'bigquery'
                    ? 'BigQuery Dialect Notes:'
                    : sqlDialect === 'snowflake'
                    ? 'Snowflake / Spark SQL Notes:'
                    : 'Standard / PostgreSQL Notes:'}
                </strong>{' '}
                {sqlDialect === 'bigquery'
                  ? 'Supports QUALIFY, DATE_TRUNC(dt, MONTH), UNNEST(arr), SAFE_DIVIDE(a, b) (auto-translated in sandbox).'
                  : sqlDialect === 'snowflake'
                  ? "Supports QUALIFY, DATE_TRUNC('month', dt), LATERAL FLATTEN(input => arr), DIV0 / NULLIFZERO."
                  : "Use CTE + outer WHERE instead of QUALIFY, DATE_TRUNC('month', dt), UNNEST/jsonb_array_elements, NULLIF(b, 0)."}
              </span>
            </div>
          )}

          {hintsOpen && (
            <div className="px-4 py-3 bg-secondary/65 border-b border-subtle space-y-2 text-xs shrink-0 max-h-[200px] overflow-y-auto">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-accent flex items-center gap-1.5">
                  <Lightbulb className="w-3.5 h-3.5" />
                  <span>3-Tier Progressive Hint Ladder</span>
                </span>
                <div className="flex items-center gap-1.5">
                  {revealedHintTier < 3 && (
                    <button
                      type="button"
                      onClick={() => setRevealedHintTier((n) => Math.min(3, n + 1))}
                      className="clay-btn-teal px-2.5 py-0.5 text-[10.5px] font-bold cursor-pointer"
                    >
                      Unlock Hint {revealedHintTier + 1}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setHintsOpen(false)}
                    className="text-[10.5px] font-semibold text-muted hover:text-primary cursor-pointer"
                  >
                    Hide
                  </button>
                </div>
              </div>
              <div className="space-y-1.5">
                {progressiveHints.slice(0, revealedHintTier).map((h, idx) => (
                  <div key={idx} className="clay-inset p-2.5 space-y-1">
                    <div className="text-[10.5px] font-extrabold text-accent">{h.tier}</div>
                    {h.isCode ? (
                      <pre className="font-mono text-[10.5px] text-primary whitespace-pre-wrap overflow-x-auto">
                        {h.body}
                      </pre>
                    ) : (
                      <p className="text-[11px] text-primary/90 leading-relaxed">{h.body}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {plainTextDocMode && (
            <div className="px-4 py-1.5 bg-accent/15 border-b border-accent/30 text-[11px] font-medium text-primary shrink-0">
              <strong>Google Doc Plain-Text Mode:</strong> Syntax colors &amp; Run disabled — dry-run logic before Submit.
            </div>
          )}

          <div
            className={`flex-1 min-h-[280px] p-3 ${
              plainTextDocMode ? 'bg-elevated' : 'bg-editor'
            }`}
          >
            <textarea
              ref={editorTextareaRef}
              value={code}
              onChange={(e) => onChangeCode(e.target.value)}
              onKeyDown={(e) => {
                const target = e.currentTarget;
                if (e.key === 'Tab') {
                  e.preventDefault();
                  const { nextCode, nextStart, nextEnd } = indentOrOutdentLines(
                    code,
                    target.selectionStart,
                    target.selectionEnd,
                    e.shiftKey
                  );
                  onChangeCode(nextCode);
                  requestAnimationFrame(() => {
                    target.selectionStart = nextStart;
                    target.selectionEnd = nextEnd;
                  });
                  return;
                }

                if ((e.metaKey || e.ctrlKey) && (e.key === '/' || e.code === 'Slash')) {
                  e.preventDefault();
                  const { nextCode, nextStart, nextEnd } = toggleLineComment(
                    code,
                    target.selectionStart,
                    target.selectionEnd,
                    isSql
                  );
                  onChangeCode(nextCode);
                  requestAnimationFrame(() => {
                    target.selectionStart = nextStart;
                    target.selectionEnd = nextEnd;
                  });
                  return;
                }

                if (
                  e.shiftKey &&
                  e.altKey &&
                  !e.ctrlKey &&
                  !e.metaKey &&
                  (e.code === 'KeyF' || e.key.toLowerCase() === 'f')
                ) {
                  e.preventDefault();
                  const formatted = formatEditorCode(code, isSql);
                  onChangeCode(formatted);
                  return;
                }

                if ((e.metaKey || e.ctrlKey) && (e.key.toLowerCase() === 's' || e.code === 'KeyS')) {
                  e.preventDefault();
                  triggerSaveDraft();
                  return;
                }

                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                  e.preventDefault();
                  if (running) return;
                  if (e.shiftKey) {
                    handleRun(true);
                  } else if (!plainTextDocMode) {
                    handleRun(false);
                  }
                }
              }}
              spellCheck={false}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              aria-label="Code and SQL Editor"
              className={`w-full h-full min-h-[260px] text-[12.5px] leading-[1.6] tracking-normal resize-none focus:outline-none p-3 rounded-xl ${
                plainTextDocMode
                  ? 'bg-canvas text-primary font-sans border border-subtle shadow-inner'
                  : 'bg-editor text-primary font-mono'
              }`}
            />
          </div>
        </div>
      </div>

      {/* Full-Width Flush Docked Bottom Bench: Collapsible Slim Dock + Scrollable Content */}
      <div
        className={`ide-flush-surface shrink-0 overflow-hidden flex flex-col border-t ${
          benchExpanded ? 'max-h-[250px]' : ''
        }`}
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <div className={`px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0 ${benchExpanded ? 'border-b border-subtle' : ''}`}>
          <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                setBottomTab('io');
                setBenchExpanded(true);
              }}
              className={`px-3 py-1 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                bottomTab === 'io' && benchExpanded ? 'clay-btn-coral' : 'clay-pill text-primary'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              <span>Input &amp; Expected Output</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setBottomTab('result');
                setBenchExpanded(true);
              }}
              className={`px-3 py-1 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                bottomTab === 'result' && benchExpanded ? 'clay-btn-coral' : 'clay-pill text-primary'
              }`}
            >
              <Terminal className="w-3.5 h-3.5" />
              <span>Testcase &amp; Run Results ({testCases.length})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setBottomTab('plan');
                setBenchExpanded(true);
              }}
              className={`px-3 py-1 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                bottomTab === 'plan' && benchExpanded ? 'clay-btn-coral' : 'clay-pill text-primary'
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
              <span>Execution Plan</span>
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {(sqlResult || pyResult) && (
              <span className="font-mono text-[11px] text-muted tabular-nums whitespace-nowrap">
                Last run: {sqlResult ? `${displayedSqlRows.length} rows · ${sqlResult.executionMs} ms` : `${pyResult?.executionMs} ms`}
              </span>
            )}
            <button
              type="button"
              onClick={() => setBenchExpanded((v) => !v)}
              aria-expanded={benchExpanded}
              className="clay-pill px-2 py-1 text-[11px] font-bold text-primary inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span>{benchExpanded ? 'Hide Console' : 'Show Console'}</span>
              {benchExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {benchExpanded && (
        <div className="p-3.5 space-y-3 overflow-y-auto min-h-0 flex-1">
        {/* 3 Distinct Testcase Selector Bar (Shared across IO and Results) */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 font-bold text-muted mr-1">
              <Layers className="w-3.5 h-3.5 text-accent" />
              <span>Fixture:</span>
            </span>
            {coreTestCases.map((tc, i) => {
              const caseExec = sqlResult?.caseResults?.[i] || pyResult?.testResults?.[i];
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => setActiveCaseIdx(i as 0 | 1 | 2)}
                  className={`px-2.5 py-1 text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                    activeCaseIdx === i ? 'clay-btn-teal' : 'clay-pill text-primary'
                  }`}
                >
                  <span>{tc.tabLabel}</span>
                  {caseExec && (
                    caseExec.passed ? (
                      <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <XCircle className="w-3 h-3 text-rose-400" />
                    )
                  )}
                </button>
              );
            })}
          </div>
          {activeCase && (
            <span className="text-[11px] text-muted">
              {renderCleanText(activeSqlFixture?.description || activeCase.description)}
            </span>
          )}
        </div>

        {/* Tab 1: Explicit Side-by-Side Input & Expected Output Preview for Selected Testcase */}
        {bottomTab === 'io' && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 items-start">
              {/* Input Preview */}
              <div className="clay-inset p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
                    Input — {activeCase.tabLabel}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-muted hidden lg:inline" />
                </div>

                {ioPreview.inputTables.length > 0 ? (
                  <div className="space-y-2.5">
                    {ioPreview.inputTables.map((tbl) => (
                      <CompactClayTable key={tbl.tableName} table={tbl} accentTone="input" />
                    ))}
                  </div>
                ) : (
                  <div className="rounded-xl border border-subtle bg-card/75 p-3 font-mono text-[11px] text-primary whitespace-pre-wrap">
                    {ioPreview.inputFallbackText || 'See problem statement above.'}
                  </div>
                )}
              </div>

              {/* Expected Output Preview */}
              <div className="clay-inset p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                    Expected Output — {activeCase.tabLabel}
                  </span>
                  {ioPreview.expectedOutputTable && (
                    <span className="font-mono text-[10px] text-muted tabular-nums">
                      {ioPreview.expectedOutputTable.columns.length} cols ·{' '}
                      {ioPreview.expectedOutputTable.rows.length} rows
                    </span>
                  )}
                </div>

                {ioPreview.expectedOutputTable ? (
                  <CompactClayTable
                    table={ioPreview.expectedOutputTable}
                    accentTone="expected"
                  />
                ) : (
                  <div className="rounded-xl border border-subtle bg-card/75 p-3 font-mono text-[11px] text-primary whitespace-pre-wrap">
                    {ioPreview.expectedOutputText || 'Click Run to compare your output.'}
                  </div>
                )}

                {ioPreview.expectedOutputText && ioPreview.expectedOutputTable && (
                  <div className="rounded-lg border border-subtle bg-card/65 px-2.5 py-1.5 font-mono text-[10.5px] text-muted overflow-x-auto">
                    <span className="font-semibold text-primary">Raw Return: </span>
                    {ioPreview.expectedOutputText}
                  </div>
                )}

                {ioPreview.explanation && (
                  <p className="text-[11px] text-muted leading-relaxed">
                    <strong className="text-primary">Expected Logic:</strong>{' '}
                    {renderCleanText(ioPreview.explanation)}
                  </p>
                )}
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                disabled={running || plainTextDocMode}
                onClick={() => handleRun(false)}
                className="clay-btn-teal px-3 py-1 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
              >
                <Play className="w-3 h-3" />
                <span>Run &amp; Compare All {coreTestCases.length} Cases</span>
              </button>
            </div>
          </div>
        )}

        {/* Tab 2: Testcases + Run Result Comparison (Your Output vs Expected Output) */}
        {bottomTab === 'result' && (
          <div className="space-y-3.5 text-xs">
            {activeCase && !sqlResult && !pyResult && (
              <div className="clay-inset p-3.5 space-y-2">
                <div className="font-bold text-primary">{activeCase.tabLabel}</div>
                <p className="text-muted">{renderCleanText(activeCase.description)}</p>
                {activeCase.inputExpr && (
                  <div className="rounded-xl border border-subtle bg-card/75 p-2.5 font-mono text-[11px] space-y-1">
                    <div>
                      <span className="text-muted font-semibold">Input: </span>
                      <span className="text-primary">{activeCase.inputExpr}</span>
                    </div>
                    {activeCase.expectedJson && (
                      <div className="text-emerald-700 dark:text-emerald-400 font-semibold">
                        Expected: {activeCase.expectedJson}
                      </div>
                    )}
                  </div>
                )}
                <p className="text-[11px] text-muted">
                  Click <strong>Run</strong> above to execute against all {coreTestCases.length} live in-browser{' '}
                  {isSql ? 'SQLite WASM fixtures' : 'Python unit tests'}, or{' '}
                  <strong>Submit</strong> to record completion.
                </p>
              </div>
            )}

            {submitMessage && (
              <div
                className={`px-3.5 py-2.5 rounded-2xl text-xs font-bold ${
                  submitMessage.startsWith('Accepted') ? 'badge-easy' : 'badge-hard animate-shake'
                }`}
              >
                {submitMessage}
              </div>
            )}

            {sqlResult && (
              <div className="space-y-3">
                {sqlResult.error ? (
                  <div className="p-3 rounded-2xl badge-hard font-mono animate-shake">
                    SQLite Error: {sqlResult.error}
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 items-start">
                      {/* Your Query Output */}
                      <div className="clay-inset p-3 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <span className="font-bold uppercase tracking-wider text-accent">
                            Your Output ({displayedSqlRows.length} rows)
                          </span>
                          {activeSqlComparison ? (
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                activeSqlComparison.passed ? 'badge-easy' : 'badge-hard'
                              }`}
                            >
                              {activeSqlComparison.statusLabel}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold badge-medium">
                              Dialect Assertions Checked
                            </span>
                          )}
                        </div>
                        <CompactClayTable
                          table={{
                            tableName: `Actual (${activeCase.tabLabel})`,
                            columns: displayedSqlCols.length > 0 ? displayedSqlCols : ['result'],
                            rows: displayedSqlRows.slice(0, 15),
                          }}
                          accentTone="actual"
                        />
                      </div>

                      {/* Expected Output Reference */}
                      <div className="clay-inset p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                            Expected Output ({displayedSqlExpectedTable?.rows.length ?? 0} rows)
                          </span>
                          <span className="font-mono text-muted tabular-nums">
                            {sqlResult.executionMs} ms
                          </span>
                        </div>
                        {displayedSqlExpectedTable ? (
                          <CompactClayTable
                            table={displayedSqlExpectedTable}
                            accentTone="expected"
                          />
                        ) : (
                          <div className="rounded-xl border border-subtle bg-card/75 p-2.5 text-[11px] text-muted">
                            Validated against SQL structural &amp; schema assertions below.
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Explicit Cell-by-Cell Diff Breakdown when Mismatched */}
                    {activeSqlComparison && !activeSqlComparison.passed && activeSqlComparison.diffs.length > 0 && (
                      <div className="clay-inset p-3 space-y-2 border border-rose-500/35">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <span className="font-bold text-danger">
                            Actual vs Expected Diff Breakdown ({activeSqlComparison.diffCount} mismatch
                            {activeSqlComparison.diffCount === 1 ? '' : 'es'})
                          </span>
                          <span className="font-mono text-[10.5px] text-muted">
                            {activeSqlComparison.detail}
                          </span>
                        </div>
                        <div className="overflow-x-auto rounded-lg border border-subtle bg-card/75">
                          <table className="w-full text-left font-mono text-[10.5px] tabular-nums">
                            <thead>
                              <tr className="border-b border-subtle text-muted bg-secondary/40">
                                <th className="px-2.5 py-1">Row</th>
                                <th className="px-2.5 py-1">Column</th>
                                <th className="px-2.5 py-1">Actual Value</th>
                                <th className="px-2.5 py-1">Expected Value</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-subtle/60">
                              {activeSqlComparison.diffs.slice(0, 8).map((d, idx) => (
                                <tr key={idx}>
                                  <td className="px-2.5 py-1 font-bold text-primary">#{d.rowIndex + 1}</td>
                                  <td className="px-2.5 py-1 text-accent">{d.colName}</td>
                                  <td className="px-2.5 py-1 text-danger font-semibold">{d.actualValue}</td>
                                  <td className="px-2.5 py-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                                    {d.expectedValue}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </>
                )}

                <div
                  className={`grid grid-cols-1 ${
                    sqlResult.testResults.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-3'
                  } gap-2`}
                >
                  {sqlResult.testResults.map((t, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setActiveCaseIdx(idx as 0 | 1 | 2)}
                      className={`text-left flex flex-col gap-1 px-3 py-2 rounded-xl cursor-pointer transition-all ${
                        t.passed ? 'badge-easy' : 'badge-hard animate-shake'
                      } ${activeCaseIdx === idx ? 'ring-2 ring-accent/60' : ''}`}
                    >
                      <span className="flex items-center gap-1.5 font-semibold min-w-0">
                        {t.passed ? (
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span className="truncate">{t.name}</span>
                      </span>
                      <span className="font-mono text-[10.5px] opacity-90 line-clamp-2">
                        {renderCleanText(t.detail)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {pyResult && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-primary">{pyResult.engineLabel}</span>
                  <span className="font-mono text-muted tabular-nums">{pyResult.executionMs} ms</span>
                </div>

                {pyResult.error && (
                  <div className="p-3 rounded-2xl badge-hard font-mono animate-shake">
                    {pyResult.error}
                  </div>
                )}

                <div className="space-y-2">
                  {pyResult.testResults.map((t, idx) => {
                    const matchedCase = testCases[idx];
                    return (
                      <div
                        key={idx}
                        className={`p-3 rounded-2xl space-y-1.5 ${
                          t.passed ? 'badge-easy' : 'badge-hard animate-shake'
                        }`}
                      >
                        <div className="flex items-center justify-between font-bold">
                          <span className="flex items-center gap-1.5">
                            {t.passed ? (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            ) : (
                              <XCircle className="w-3.5 h-3.5" />
                            )}
                            {t.name}
                          </span>
                          <span>{t.passed ? 'Passed' : 'Wrong Answer'}</span>
                        </div>
                        {t.detail && (
                          <div className="text-[11px] font-mono opacity-90">{renderCleanText(t.detail)}</div>
                        )}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-2 font-mono text-[11px] bg-card/75 text-primary p-2 rounded-xl">
                          <div className="truncate" title={matchedCase?.inputExpr || ''}>
                            <span className="text-muted">Input: </span>
                            {matchedCase?.inputExpr || 'Sample'}
                          </div>
                          <div className="truncate" title={t.expected || ''}>
                            <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                              Expected:{' '}
                            </span>
                            {t.expected || matchedCase?.expectedJson || 'Valid'}
                          </div>
                          <div className="truncate" title={t.actual || ''}>
                            <span className="text-accent font-semibold">Actual: </span>
                            {t.actual || '—'}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {((sqlResult && (sqlResult.error || sqlResult.testResults.some((t) => !t.passed))) ||
              (pyResult && (pyResult.error || pyResult.testResults.some((t) => !t.passed)))) && (
              <div className="pt-1 flex flex-wrap items-center justify-end gap-2">
                {onSaveToMistakeVault && (
                  <button
                    type="button"
                    disabled={vaultLoggedForRun}
                    onClick={() => {
                      const failedSqlTests = sqlResult
                        ? sqlResult.testResults.filter((t) => !t.passed)
                        : [];
                      const failedPyTests = pyResult
                        ? pyResult.testResults.filter((t) => !t.passed)
                        : [];
                      const summaryParts: string[] = [];
                      if (sqlResult?.error) summaryParts.push(`SQL error: ${sqlResult.error}`);
                      if (failedSqlTests.length > 0) {
                        summaryParts.push(
                          failedSqlTests
                            .map((t) => `${t.name}: ${t.detail || 'Output mismatch'}`)
                            .join(' | ')
                        );
                      }
                      if (pyResult?.error) summaryParts.push(`Runtime error: ${pyResult.error}`);
                      if (failedPyTests.length > 0) {
                        summaryParts.push(
                          failedPyTests
                            .map(
                              (t) =>
                                `${t.name}: ${
                                  t.detail ||
                                  (t.expected
                                    ? `Expected ${t.expected}, got ${t.actual || 'none'}`
                                    : 'Assertion failed')
                                }`
                            )
                            .join(' | ')
                        );
                      }
                      const takeaway =
                        question.approaches?.[0]?.intuition ||
                        question.followUps?.[0]?.staffAnswer ||
                        `Verify ${question.concept} edge cases (NULLs, ties, empty inputs).`;
                      onSaveToMistakeVault({
                        rootCause:
                          summaryParts.join(' — ') ||
                          `Failed edge-case check on ${question.title}`,
                        fixTakeaway: takeaway,
                      });
                      setVaultLoggedForRun(true);
                    }}
                    className={`px-3.5 py-1.5 text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                      vaultLoggedForRun
                        ? 'clay-pill text-emerald-700 dark:text-emerald-400 border-emerald-500/40'
                        : 'clay-pill text-primary hover:text-accent'
                    }`}
                  >
                    {vaultLoggedForRun ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <ShieldAlert className="w-3.5 h-3.5 text-accent" />
                    )}
                    <span>
                      {vaultLoggedForRun ? 'Logged to Mistake Vault' : 'Save to Mistake Vault'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() =>
                    onAskQuestionMentor?.(
                      'debug',
                      'Why did my code/query fail on the test assertions above? Point out the root bug and how to fix it cleanly.'
                    )
                  }
                  className="clay-btn-coral px-3.5 py-1.5 text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Bug className="w-3.5 h-3.5" />
                  <span>Debug with AI Mentor</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Physical / Distributed Execution Plan */}
        {bottomTab === 'plan' && (
          <div className="space-y-2.5 text-xs">
            {isSql ? (
              explainError ? (
                <div className="p-3 rounded-2xl badge-hard font-mono">
                  EXPLAIN Error: {explainError}
                </div>
              ) : explainSteps && explainSteps.length > 0 ? (
                <div className="space-y-1.5">
                  <div className="font-bold text-primary">
                    Physical Query Plan (EXPLAIN QUERY PLAN)
                  </div>
                  {explainSteps.map((st, idx) => (
                    <div
                      key={idx}
                      className="clay-inset p-2.5 font-mono text-[11px] flex items-center gap-2"
                    >
                      <span className="px-2 py-0.5 rounded-full bg-accent/20 text-accent font-bold">
                        Stage {idx + 1}
                      </span>
                      <span className="text-primary/90">{renderCleanText(st.detail)}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-muted">
                  Click <strong>Run</strong> to inspect physical scan, sort, and window execution stages.
                </p>
              )
            ) : (
              <div className="clay-inset p-3.5 font-mono text-[11px] space-y-1.5">
                <div className="font-bold text-accent">
                  Distributed Stage &amp; Complexity Plan ({selectedLang.toUpperCase()})
                </div>
                <div>• Stage 0: Input Partition Read / Stream Deserialization</div>
                <div>
                  • Stage 1:{' '}
                  {selectedLang === 'pyspark'
                    ? 'Exchange hashpartitioning (watch for wide shuffle skew)'
                    : 'In-Memory Heap / Deque / Hash Index State'}
                </div>
                <div>
                  • Target Complexity: {approaches[approaches.length - 1]?.complexity || 'O(N log K)'}{' '}
                  · {approaches[approaches.length - 1]?.costProfile || 'Minimal shuffle'}
                </div>
              </div>
            )}
          </div>
        )}
        </div>
        )}
      </div>
    </div>
  );
};
