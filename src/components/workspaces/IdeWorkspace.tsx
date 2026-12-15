import React, { useEffect, useMemo, useState } from 'react';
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
  runSqlExplainPlan,
  runSqlInBrowser,
  SqlDialectId,
  SqlExecutionResult,
  SqlExplainStep,
} from '../../utils/sqlRunner';
import { extractDatasetPreviewFromSql } from '../../utils/datasetPreviewExtractor';
import { buildQuestionIOPreview } from '../../utils/expectedOutputBuilder';
import { PythonExecutionResult, runPythonInBrowser } from '../../utils/pythonRunner';
import { CelebrationBurst } from '../visuals/CelebrationAndBadges';
import { FollowUpsSection } from './FollowUpsSection';
import { CompactClayTable } from './SolveIOComparisonCard';
import { renderCleanText } from '../CleanFormattedText';
import {
  Activity,
  ArrowRight,
  BookOpen,
  Bug,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileText,
  Lightbulb,
  Play,
  RotateCcw,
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
}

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
  const [hintsOpen, setHintsOpen] = useState(false);
  const [revealedHintTier, setRevealedHintTier] = useState<number>(0);
  const isSql = selectedLang === 'sql';
  const hasSqlDataset = isSql || Boolean(question.datasetId || question.customDataset);
  const datasetId = question.datasetId || 'ecommerce_orders';
  const dataset = question.customDataset || DATASETS[datasetId] || DATASETS.ecommerce_orders;

  const { domain: industryDomain, dataFormat } = useMemo(
    () => resolveQuestionDomainAndFormat(question),
    [question]
  );
  const anatomy = useMemo(() => buildFivePartQuestionAnatomy(question), [question]);

  const [debugMode, setDebugMode] = useState(false);
  const [plainTextDocMode, setPlainTextDocMode] = useState(Boolean(initialPlainTextDocMode));
  const [selectedSchemaTab, setSelectedSchemaTab] = useState<string>('ALL');

  const [bottomTab, setBottomTab] = useState<'io' | 'result' | 'plan'>('io');
  const [activeCaseIdx, setActiveCaseIdx] = useState(0);

  const [tablePreviews, setTablePreviews] = useState<
    Array<{ tableName: string; columns: string[]; rows: Array<Array<string | number | null>> }>
  >([]);
  const [expectedSqlPreview, setExpectedSqlPreview] = useState<ExpectedSqlPreviewResult | null>(null);
  const [running, setRunning] = useState(false);
  const [sqlResult, setSqlResult] = useState<SqlExecutionResult | null>(null);
  const [pyResult, setPyResult] = useState<PythonExecutionResult | null>(null);
  const [explainSteps, setExplainSteps] = useState<SqlExplainStep[] | null>(null);
  const [explainError, setExplainError] = useState<string | null>(null);
  const [submitMessage, setSubmitMessage] = useState<string | null>(null);
  const [showCelebration, setShowCelebration] = useState(false);

  const extractedTables = useMemo(() => extractDatasetPreviewFromSql(dataset), [dataset]);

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
    setHintsOpen(false);
    setRevealedHintTier(0);
    setSqlResult(null);
    setPyResult(null);
    setExplainSteps(null);
    setExplainError(null);
    setSubmitMessage(null);
    setShowCelebration(false);
    setDebugMode(false);
    setPlainTextDocMode(Boolean(initialPlainTextDocMode));
    setSelectedSchemaTab('ALL');
    setBottomTab('io');
    setActiveCaseIdx(0);
    setExpectedSqlPreview(null);
    onExecutionSnapshot?.('');

    if (lang === 'sql' || Boolean(question.datasetId || question.customDataset)) {
      getDatasetPreview(datasetId, question.customDataset)
        .then((res) => {
          if (!cancelled) setTablePreviews(res);
        })
        .catch(() => {
          if (!cancelled) setTablePreviews([]);
        });

      const refSql =
        question.solutionCode ||
        question.approaches?.find((a) => a.tier === 'Optimized')?.code ||
        question.approaches?.[0]?.code;

      getExpectedSqlOutputPreview(refSql, datasetId, question.customDataset)
        .then((res) => {
          if (!cancelled) setExpectedSqlPreview(res);
        })
        .catch(() => {
          if (!cancelled) setExpectedSqlPreview(null);
        });
    } else {
      setTablePreviews([]);
      setExpectedSqlPreview(null);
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
    question.solutionCode,
    question.approaches,
    initialPlainTextDocMode,
    onExecutionSnapshot,
  ]);

  const ioPreview = useMemo(
    () =>
      buildQuestionIOPreview(question, {
        isSql: hasSqlDataset,
        extractedSqlTables: extractedTables,
        liveTablePreviews: tablePreviews,
        liveSqlExpected: expectedSqlPreview,
      }),
    [question, hasSqlDataset, extractedTables, tablePreviews, expectedSqlPreview]
  );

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
    setBottomTab('result');

    if (isSql) {
      const [res, plan] = await Promise.all([
        runSqlInBrowser(code, datasetId, question.testCases || [], question.customDataset, sqlDialect),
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
        : `Passed SQL run (${res.rows.length} rows returned in ${res.executionMs}ms)`;
      onExecutionSnapshot?.(sqlSnap);

      if (isSubmit) {
        const failedHints = failedTests.map((t) => `${t.name} ${t.detail || ''}`);
        onRecordSubmission(allPassed, {
          runtimeMs: res.executionMs,
          language: selectedLang,
          codeSnapshot: code,
          failedHints: res.error ? [res.error, ...failedHints] : failedHints,
        });
        if (allPassed) triggerCelebration();
        setSubmitMessage(
          allPassed
            ? 'Accepted — All SQLite assertions passed and logged to Dashboard.'
            : 'Wrong Answer — One or more test assertions failed. Compare your output vs Expected Output below.'
        );
      }
    } else {
      const res = await runPythonInBrowser(code, question.testCases || [], question.solutionCode);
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
          (t) => `${t.name} ${t.description || ''} ${t.expected || ''}`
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

  const approaches = question.approaches || [];
  const rawTestCases = question.testCases || [];
  const coreTestCases = useMemo(() => {
    const base = [...rawTestCases];
    if (base.length < 1) {
      base.push({
        name: 'Testcase 1: Happy Path',
        description: `Standard input validation for ${question.title} on expected schema grain.`,
      });
    }
    if (base.length < 2) {
      base.push({
        name: 'Testcase 2: Scale / Tie Check',
        description:
          'Verifies deterministic ordering, secondary tie-breakers, and aggregate behavior under duplicate timestamps or equal scores.',
      });
    }
    if (base.length < 3) {
      base.push({
        name: 'Testcase 3: Production Edge Cases',
        description:
          'Checks NULLs (COALESCE/NULLIF), CDC duplicate rows, hot-key skew, empty partitions, and UTC timezone boundaries.',
      });
    }
    return base.slice(0, 3).map((tc, idx) => ({
      ...tc,
      tabLabel:
        idx === 0
          ? 'Testcase 1: Happy Path'
          : idx === 1
          ? 'Testcase 2: Scale / Tie Check'
          : 'Testcase 3: Production Edge Cases',
    }));
  }, [rawTestCases, question.title]);
  const testCases = coreTestCases;
  const activeCase = coreTestCases[activeCaseIdx] || coreTestCases[0];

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

  const sqlColumnMatchInfo = useMemo(() => {
    if (!sqlResult || !ioPreview.expectedOutputTable) return null;
    const expectedCols = ioPreview.expectedOutputTable.columns.map((c) => c.toLowerCase());
    const actualCols = sqlResult.columns.map((c) => c.toLowerCase());
    const colsMatch =
      expectedCols.length === actualCols.length &&
      expectedCols.every((c, idx) => actualCols[idx] === c);
    const rowCountMatch = sqlResult.rows.length === ioPreview.expectedOutputTable.rows.length;
    return { colsMatch, rowCountMatch };
  }, [sqlResult, ioPreview.expectedOutputTable]);

  return (
    <div className="space-y-4 relative">
      <CelebrationBurst
        visible={showCelebration}
        label="Accepted"
        sublabel="All assertions passed & recorded!"
      />

      {/* Top 2-Column Split: Balanced 50/50 Proportions for Problem+Schemas & Code/SQL Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {!focusEditorMode && (
          <div className="lg:col-span-6 clay-card overflow-hidden flex flex-col lg:h-[520px]">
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
                <span
                  title={dataFormat.formatQuirks}
                  className="px-2.5 py-0.5 rounded-full bg-canvas border border-subtle text-[10.5px] font-bold text-accent whitespace-nowrap"
                >
                  {dataFormat.shortLabel}
                </span>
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
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3.5 text-xs">
              <p className="text-[13px] text-primary/90 leading-relaxed whitespace-pre-line">
                {renderCleanText(question.prompt)}
              </p>

              {/* Inline SQL Schemas + Sample Seed Rows with Compact Padding & Table Switcher */}
              {hasSqlDataset && extractedTables.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display font-bold text-primary text-[12.5px]">
                      Input Schemas &amp; Sample Data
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
                    const wasmMatch = tablePreviews.find(
                      (p) => p.tableName.toLowerCase() === tbl.tableName.toLowerCase()
                    );
                    const sampleCols =
                      wasmMatch && wasmMatch.columns.length > 0
                        ? wasmMatch.columns
                        : tbl.columns.map((c) => c.name);
                    const sampleRows =
                      wasmMatch && wasmMatch.rows.length > 0 ? wasmMatch.rows : tbl.sampleRows;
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
                                  {sampleRows.slice(0, 6).map((row, rIdx) => (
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

              {/* Constraints */}
              {question.constraints && question.constraints.length > 0 && (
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
            </div>
          </div>
        )}

        {/* Right Pane: Dedicated Clean SQL/Python Code Editor */}
        <div
          className={`${
            focusEditorMode ? 'lg:col-span-12' : 'lg:col-span-6'
          } clay-card overflow-hidden flex flex-col lg:h-[520px]`}
        >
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

              {question.buggyCode && (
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
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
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
                onClick={() => handleRun(false)}
                title={
                  plainTextDocMode
                    ? 'Run disabled in Google Doc Plain-Text Mode — mentally dry-run before Submit!'
                    : 'Execute in-browser'
                }
                className="clay-btn-teal px-3 py-1 text-[11px] font-bold disabled:opacity-35 disabled:cursor-not-allowed inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-3 h-3" />
                <span>{plainTextDocMode ? 'Dry-Run' : running ? 'Running...' : 'Run'}</span>
              </button>
              <button
                type="button"
                disabled={running}
                onClick={() => handleRun(true)}
                className="clay-btn-coral px-3.5 py-1 text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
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
                  ? 'Supports QUALIFY, DATE_TRUNC(\'month\', dt), LATERAL FLATTEN(input => arr), DIV0 / NULLIFZERO.'
                  : 'Use CTE + outer WHERE instead of QUALIFY, DATE_TRUNC(\'month\', dt), UNNEST/jsonb_array_elements, NULLIF(b, 0).'}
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
              value={code}
              onChange={(e) => onChangeCode(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Tab') {
                  e.preventDefault();
                  const target = e.currentTarget;
                  const start = target.selectionStart;
                  const end = target.selectionEnd;
                  const next = code.slice(0, start) + '  ' + code.slice(end);
                  onChangeCode(next);
                  requestAnimationFrame(() => {
                    target.selectionStart = target.selectionEnd = start + 2;
                  });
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

      {/* Full-Width Bottom Split Bench: Input | Expected Output | Testcase & Run Results | Execution Plan */}
      <div className="clay-card p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-subtle">
          <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
            <button
              type="button"
              onClick={() => setBottomTab('io')}
              className={`px-3.5 py-1.5 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                bottomTab === 'io' ? 'clay-btn-coral' : 'clay-pill text-primary'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              <span>Input &amp; Expected Output</span>
            </button>

            <button
              type="button"
              onClick={() => setBottomTab('result')}
              className={`px-3.5 py-1.5 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                bottomTab === 'result' ? 'clay-btn-coral' : 'clay-pill text-primary'
              }`}
            >
              <Terminal className="w-3.5 h-3.5" />
              <span>Testcase &amp; Run Results ({testCases.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setBottomTab('plan')}
              className={`px-3.5 py-1.5 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                bottomTab === 'plan' ? 'clay-btn-coral' : 'clay-pill text-primary'
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
              <span>Execution Plan</span>
            </button>
          </div>

          {(sqlResult || pyResult) && (
            <span className="font-mono text-[11px] text-muted tabular-nums">
              Last run: {sqlResult ? `${sqlResult.rows.length} rows · ${sqlResult.executionMs} ms` : `${pyResult?.executionMs} ms`}
            </span>
          )}
        </div>

        {/* Tab 1: Explicit Side-by-Side Input & Expected Output Preview */}
        {bottomTab === 'io' && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 items-start">
              {/* Input Preview */}
              <div className="clay-inset p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
                    Input — Sample Tables &amp; Data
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
                    Expected Output — Target Columns &amp; Rows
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

            {testCases.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-muted">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold text-primary">Test Cases Ready:</span>
                  {coreTestCases.map((tc, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => {
                        setActiveCaseIdx(i);
                        setBottomTab('result');
                      }}
                      className="clay-pill px-2.5 py-0.5 text-[10.5px] font-semibold text-primary cursor-pointer"
                    >
                      {tc.tabLabel}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={running || plainTextDocMode}
                  onClick={() => handleRun(false)}
                  className="clay-btn-teal px-3 py-1 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                >
                  <Play className="w-3 h-3" />
                  <span>Run &amp; Compare Output</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Testcases + Run Result Comparison (Your Output vs Expected Output) */}
        {bottomTab === 'result' && (
          <div className="space-y-3.5 text-xs">
            {/* 3 Core Testcase Tabs: Happy Path | Scale / Tie Check | Production Edge Cases */}
            {coreTestCases.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {coreTestCases.map((tc, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setActiveCaseIdx(i)}
                      className={`px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                        activeCaseIdx === i ? 'clay-btn-teal' : 'clay-pill text-primary'
                      }`}
                    >
                      {tc.tabLabel}
                    </button>
                  ))}
                </div>
                {activeCase && (
                  <span className="text-[11px] text-muted">
                    {renderCleanText(activeCase.description)}
                  </span>
                )}
              </div>
            )}

            {activeCase && !sqlResult && !pyResult && (
              <div className="clay-inset p-3.5 space-y-2">
                <div className="font-bold text-primary">{activeCase.name}</div>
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
                  Click <strong>Run</strong> above to execute against live in-browser{' '}
                  {isSql ? 'SQLite WASM tables' : 'Python unit tests'}, or{' '}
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
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 items-start">
                    {/* Your Query Output */}
                    <div className="clay-inset p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-bold uppercase tracking-wider text-accent">
                          Your Query Output ({sqlResult.rows.length} rows)
                        </span>
                        {sqlColumnMatchInfo && (
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              sqlColumnMatchInfo.colsMatch && sqlColumnMatchInfo.rowCountMatch
                                ? 'badge-easy'
                                : 'badge-medium'
                            }`}
                          >
                            {sqlColumnMatchInfo.colsMatch
                              ? sqlColumnMatchInfo.rowCountMatch
                                ? 'Columns & Rows Match'
                                : 'Columns Match'
                              : 'Check Column Names'}
                          </span>
                        )}
                      </div>
                      <CompactClayTable
                        table={{
                          tableName: 'Actual Output',
                          columns: sqlResult.columns.length > 0 ? sqlResult.columns : ['result'],
                          rows: sqlResult.rows.slice(0, 15),
                        }}
                        accentTone="actual"
                      />
                    </div>

                    {/* Expected Output Reference */}
                    <div className="clay-inset p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                          Expected Output
                        </span>
                        <span className="font-mono text-muted tabular-nums">
                          {sqlResult.executionMs} ms
                        </span>
                      </div>
                      {ioPreview.expectedOutputTable ? (
                        <CompactClayTable
                          table={ioPreview.expectedOutputTable}
                          accentTone="expected"
                        />
                      ) : (
                        <div className="rounded-xl border border-subtle bg-card/75 p-2.5 text-[11px] text-muted">
                          Validated against SQL test assertions below.
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {sqlResult.testResults.map((t, idx) => (
                    <div
                      key={idx}
                      className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl ${
                        t.passed ? 'badge-easy' : 'badge-hard animate-shake'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 font-semibold min-w-0 truncate">
                        {t.passed ? (
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span className="truncate">{t.name}</span>
                      </span>
                      <span className="font-mono text-[10.5px] shrink-0">
                        {renderCleanText(t.detail)}
                      </span>
                    </div>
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
              <div className="pt-1 flex justify-end">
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
    </div>
  );
};
