import React, { useEffect, useMemo, useState } from 'react';
import {
  DsaPattern,
  Question,
} from '../../types/platform';
import { DATASETS } from '../../data/datasets';
import {
  getDatasetPreview,
  runSqlExplainPlan,
  runSqlInBrowser,
  SqlExecutionResult,
  SqlExplainStep,
} from '../../utils/sqlRunner';
import { extractDatasetPreviewFromSql } from '../../utils/datasetPreviewExtractor';
import { PythonExecutionResult, runPythonInBrowser } from '../../utils/pythonRunner';
import { CelebrationBurst } from '../visuals/CelebrationAndBadges';
import { FollowUpsSection } from './FollowUpsSection';
import {
  Activity,
  BookOpen,
  Bug,
  CheckCircle2,
  FileText,
  Play,
  RotateCcw,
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
      : question.datasetId
      ? 'sql'
      : 'python';

  const [selectedLang, setSelectedLang] = useState<'sql' | 'python' | 'pyspark'>(defaultLang);
  const isSql = selectedLang === 'sql';
  const hasSqlDataset = isSql || Boolean(question.datasetId || question.customDataset);
  const datasetId = question.datasetId || 'ecommerce_orders';
  const dataset = question.customDataset || DATASETS[datasetId] || DATASETS.ecommerce_orders;

  const [debugMode, setDebugMode] = useState(false);
  const [plainTextDocMode, setPlainTextDocMode] = useState(Boolean(initialPlainTextDocMode));

  const [bottomTab, setBottomTab] = useState<'testcase' | 'result' | 'plan'>('testcase');
  const [activeCaseIdx, setActiveCaseIdx] = useState(0);

  const [tablePreviews, setTablePreviews] = useState<
    Array<{ tableName: string; columns: string[]; rows: Array<Array<string | number | null>> }>
  >([]);
  const [running, setRunning] = useState(false);
  const [sqlResult, setSqlResult] = useState<SqlExecutionResult | null>(null);
  const [pyResult, setPyResult] = useState<PythonExecutionResult | null>(null);
  const [explainSteps, setExplainSteps] = useState<SqlExplainStep[] | null>(null);
  const [explainError, setExplainError] = useState<string | null>(null);
  const [submitMessage, setSubmitMessage] = useState<string | null>(null);
  const [showCelebration, setShowCelebration] = useState(false);

  const extractedTables = useMemo(() => extractDatasetPreviewFromSql(dataset), [dataset]);

  useEffect(() => {
    const lang: 'sql' | 'python' | 'pyspark' =
      question.language === 'pyspark'
        ? 'pyspark'
        : question.language === 'python'
        ? 'python'
        : question.datasetId
        ? 'sql'
        : 'python';
    setSelectedLang(lang);
    setSqlResult(null);
    setPyResult(null);
    setExplainSteps(null);
    setExplainError(null);
    setSubmitMessage(null);
    setShowCelebration(false);
    setDebugMode(false);
    setPlainTextDocMode(Boolean(initialPlainTextDocMode));
    setBottomTab('testcase');
    setActiveCaseIdx(0);

    if (lang === 'sql' || Boolean(question.datasetId || question.customDataset)) {
      getDatasetPreview(datasetId, question.customDataset)
        .then(setTablePreviews)
        .catch(() => setTablePreviews([]));
    } else {
      setTablePreviews([]);
    }
  }, [question.id, datasetId, question.language, question.datasetId, question.customDataset, initialPlainTextDocMode]);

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
        runSqlInBrowser(code, datasetId, question.testCases || [], question.customDataset),
        runSqlExplainPlan(code, datasetId, question.customDataset),
      ]);
      setSqlResult(res);
      setPyResult(null);
      setExplainSteps(plan.steps);
      setExplainError(plan.error || null);

      const allPassed = res.success && res.testResults.every((t) => t.passed);
      if (isSubmit) {
        const failedHints = res.testResults
          .filter((t) => !t.passed)
          .map((t) => `${t.name} ${t.detail || ''}`);
        onRecordSubmission(allPassed, {
          runtimeMs: res.executionMs,
          language: selectedLang,
          codeSnapshot: code,
          failedHints: res.error ? [res.error, ...failedHints] : failedHints,
        });
        if (allPassed) triggerCelebration();
        setSubmitMessage(
          allPassed
            ? '✅ Accepted — All SQLite assertions passed and logged to Dashboard!'
            : '❌ Wrong Answer — One or more test assertions failed. Review output below.'
        );
      }
    } else {
      const res = await runPythonInBrowser(code, question.testCases || [], question.solutionCode);
      setPyResult(res);
      setSqlResult(null);
      const allPassed = res.success && res.testResults.every((t) => t.passed);
      if (isSubmit) {
        const failedHints = res.testResults
          .filter((t) => !t.passed)
          .map((t) => `${t.name} ${t.description || ''} ${t.expected || ''}`);
        onRecordSubmission(allPassed, {
          runtimeMs: res.executionMs,
          language: selectedLang,
          codeSnapshot: code,
          failedHints: res.error ? [res.error, ...failedHints] : failedHints,
        });
        if (allPassed) triggerCelebration();
        setSubmitMessage(
          allPassed
            ? '✅ Accepted — All Python/PySpark unit & edge-case tests passed!'
            : '❌ Wrong Answer — Some assertions failed. Check expected vs actual output.'
        );
      }
    }
    setRunning(false);
  };

  const approaches = question.approaches || [];
  const testCases = question.testCases || [];
  const activeCase = testCases[activeCaseIdx] || testCases[0];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch relative">
      <CelebrationBurst
        visible={showCelebration}
        label="✅ Accepted"
        sublabel="All assertions passed & recorded!"
      />

      {/* Left Pane: Problem Prompt, Alternate Titles, Schemas + Sample Rows, Examples & Constraints */}
      {!focusEditorMode && (
      <div className="lg:col-span-5 rounded-xl border border-subtle bg-card flex flex-col max-h-[820px]">
        <div className="p-4 border-b border-subtle space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-muted tabular-nums">
              <span className="font-mono font-semibold text-accent">
                #{String(question.number).padStart(3, '0')}
              </span>
              {question.leetcodeNumber && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono font-medium text-primary">
                    LC #{question.leetcodeNumber}
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="font-medium text-primary">{question.company}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {isSolved && (
                <span className="text-success font-medium flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Solved</span>
                </span>
              )}
              <span
                className={`px-2 py-0.5 rounded-md font-medium ${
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

          <h2 className="text-base font-bold text-primary">
            {question.title}
          </h2>

          {question.alternateTitles && question.alternateTitles.length > 0 && (
            <p className="text-[11px] text-muted leading-relaxed">
              <span className="font-medium text-primary/80">Also known as: </span>
              {question.alternateTitles.join(' · ')}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {question.dsaPattern && (
              <button
                type="button"
                onClick={() => onOpenPattern?.(question.dsaPattern!)}
                title="Open Pattern Masterclass Drawer"
                className="btn-tactile inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-secondary text-accent border border-subtle hover:border-accent whitespace-nowrap"
              >
                {question.dsaPattern}
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpenConcept(question.concept)}
              className="btn-tactile inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-secondary text-primary border border-subtle hover:border-accent"
            >
              <BookOpen className="w-3 h-3 text-accent" />
              <span>{question.concept}</span>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
          <>
              <p className="text-[13px] text-primary/85 leading-relaxed whitespace-pre-line">
                {question.prompt}
              </p>

              {/* Inline SQL Schemas + Column Definitions + Sample Seed Rows */}
              {hasSqlDataset && extractedTables.length > 0 && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-semibold text-primary">
                      Table Schemas &amp; Sample Data ({dataset.name})
                    </h3>
                    <span className="text-[11px] font-mono text-muted tabular-nums">
                      {extractedTables.length} table{extractedTables.length > 1 ? 's' : ''}
                    </span>
                  </div>
                  {extractedTables.map((tbl) => {
                    const wasmMatch = tablePreviews.find(
                      (p) => p.tableName.toLowerCase() === tbl.tableName.toLowerCase()
                    );
                    const sampleCols =
                      wasmMatch && wasmMatch.columns.length > 0
                        ? wasmMatch.columns
                        : tbl.columns.map((c) => c.name);
                    const sampleRows =
                      wasmMatch && wasmMatch.rows.length > 0
                        ? wasmMatch.rows
                        : tbl.sampleRows;
                    return (
                      <div
                        key={tbl.tableName}
                        className="rounded-lg border border-subtle bg-canvas overflow-hidden"
                      >
                        <div className="px-3 py-1.5 bg-card font-mono font-bold text-accent border-b border-subtle flex items-center justify-between gap-2">
                          <span>Table: {tbl.tableName}</span>
                          <span className="text-[10px] font-normal text-muted tabular-nums">
                            {tbl.columns.length} cols · {sampleRows.length} sample rows
                          </span>
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full text-left font-mono text-[11px] leading-snug">
                            <thead>
                              <tr className="border-b border-subtle text-muted bg-secondary/40">
                                <th className="px-3 py-1.5 font-semibold whitespace-nowrap">Column Name</th>
                                <th className="px-3 py-1.5 font-semibold whitespace-nowrap">Type</th>
                                <th className="px-3 py-1.5 font-semibold whitespace-nowrap">Key / Notes</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-subtle">
                              {tbl.columns.map((col) => (
                                <tr key={col.name}>
                                  <td className="px-3 py-1 text-primary whitespace-nowrap font-semibold">
                                    {col.name}
                                  </td>
                                  <td className="px-3 py-1 text-muted whitespace-nowrap">{col.type}</td>
                                  <td className="px-3 py-1 text-muted/90 whitespace-nowrap font-sans text-[10px]">
                                    {col.notes}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>

                        {sampleRows.length > 0 && (
                          <div className="border-t border-subtle bg-card/45">
                            <div className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted border-b border-subtle/60">
                              Sample Rows (Example Data)
                            </div>
                            <div className="overflow-x-auto">
                              <table className="w-full text-left font-mono text-[11px] leading-snug">
                                <thead>
                                  <tr className="border-b border-subtle text-muted bg-secondary/35">
                                    {sampleCols.map((colName) => (
                                      <th key={colName} className="px-2.5 py-1 font-semibold whitespace-nowrap">
                                        {colName}
                                      </th>
                                    ))}
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-subtle/70">
                                  {sampleRows.slice(0, 8).map((row, rIdx) => (
                                    <tr key={rIdx}>
                                      {row.map((val, cIdx) => (
                                        <td
                                          key={cIdx}
                                          className={`px-2.5 py-1 whitespace-nowrap ${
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

              {/* Examples 1 & 2 */}
              {question.examples && question.examples.length > 0 && (
                <div className="space-y-3">
                  {question.examples.map((ex, i) => (
                    <div
                      key={i}
                      className="rounded-lg border border-subtle bg-canvas p-3 space-y-2"
                    >
                      <div className="font-bold text-primary">{ex.title}</div>
                      {ex.inputTable && (
                        <div>
                          <div className="text-[10px] font-mono text-muted mb-1">
                            Input ({ex.inputTable.tableName}):
                          </div>
                          <div className="overflow-x-auto rounded border border-subtle">
                            <table className="w-full text-left font-mono text-[11px]">
                              <thead>
                                <tr className="bg-card border-b border-subtle">
                                  {ex.inputTable.columns.map((c) => (
                                    <th key={c} className="px-2 py-1 text-primary">{c}</th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-subtle">
                                {ex.inputTable.rows.map((r, ri) => (
                                  <tr key={ri}>
                                    {r.map((v, ci) => (
                                      <td key={ci} className="px-2 py-1 text-primary/90">{v === null ? 'NULL' : String(v)}</td>
                                    ))}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}
                      {ex.outputTable && (
                        <div>
                          <div className="text-[10px] font-mono text-muted mb-1">
                            Output ({ex.outputTable.tableName}):
                          </div>
                          <div className="overflow-x-auto rounded border border-subtle">
                            <table className="w-full text-left font-mono text-[11px]">
                              <thead>
                                <tr className="bg-card border-b border-subtle">
                                  {ex.outputTable.columns.map((c) => (
                                    <th key={c} className="px-2 py-1 text-primary">{c}</th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-subtle">
                                {ex.outputTable.rows.map((r, ri) => (
                                  <tr key={ri}>
                                    {r.map((v, ci) => (
                                      <td key={ci} className="px-2 py-1 text-primary/90">{v === null ? 'NULL' : String(v)}</td>
                                    ))}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}
                      {ex.inputText && (
                        <div className="font-mono text-[11px] bg-card p-2 rounded border border-subtle">
                          <div><span className="text-muted">Input:</span> {ex.inputText}</div>
                          <div><span className="text-[#10B981]">Output:</span> {ex.outputText}</div>
                        </div>
                      )}
                      <div className="text-[11px] text-muted">
                        <strong className="text-accent">Explanation:</strong> {ex.explanation}
                      </div>
                    </div>
                  ))}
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
                        <span>{c}</span>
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
        </div>
      </div>
      )}

      {/* Right Pane: Code/SQL Editor + Execution Tabs (Testcase / Test Result / Execution Plan) */}
      <div className={`${focusEditorMode ? 'lg:col-span-12' : 'lg:col-span-7'} rounded-xl border border-subtle bg-card flex flex-col max-h-[820px]`}>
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
        <div className="px-4 py-2.5 border-b border-subtle flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-mono font-semibold text-primary">
            <Terminal className="w-4 h-4 text-accent" />
            <select
              value={selectedLang}
              onChange={(e) => setSelectedLang(e.target.value as 'sql' | 'python' | 'pyspark')}
              aria-label="Language Runtime"
              className="px-2 py-1 rounded-md border border-subtle bg-canvas text-primary text-xs font-mono font-semibold"
            >
              <option value="sql">SQLite / BigQuery SQL</option>
              <option value="python">Python 3</option>
              <option value="pyspark">PySpark</option>
            </select>

            {question.buggyCode && (
              <button
                onClick={handleToggleDebugPipeline}
                className={`btn-tactile px-2.5 py-1 rounded-md text-xs font-medium border flex items-center gap-1 ${
                  debugMode
                    ? 'bg-secondary text-accent border-accent'
                    : 'border-subtle text-primary/80 hover:border-accent'
                }`}
              >
                <Bug className="w-3.5 h-3.5" />
                {debugMode ? 'Exit Debug Mode' : 'Debug Broken'}
              </button>
            )}

            <button
              onClick={() => setPlainTextDocMode((v) => !v)}
              title="Simulate a Google Doc coding interview (no syntax colors, no autocomplete, dry-run only before Submit)"
              className={`btn-tactile px-2.5 py-1 rounded-md text-xs font-medium border flex items-center gap-1 ${
                plainTextDocMode
                  ? 'bg-accent text-accent-contrast border-accent'
                  : 'border-subtle text-primary/80 hover:border-accent'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              {plainTextDocMode ? 'Google Doc Mode ON' : 'Google Doc Mode'}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setDebugMode(false);
                onChangeCode(question.starterCode || '');
              }}
              title="Reset to starter skeleton"
              className="btn-tactile px-2 py-1.5 rounded-lg border border-subtle text-xs text-muted hover:text-primary flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
            <button
              onClick={() => onChangeCode('')}
              className="btn-tactile px-2 py-1.5 rounded-lg border border-subtle text-danger text-xs font-medium hover:border-danger flex items-center gap-1"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear
            </button>
            <button
              disabled={running || plainTextDocMode}
              onClick={() => handleRun(false)}
              title={
                plainTextDocMode
                  ? 'Run disabled in Google Doc Plain-Text Mode — mentally dry-run before Submit!'
                  : 'Execute in-browser'
              }
              className="btn-tactile px-3 py-1.5 rounded-lg border border-accent text-accent text-xs font-semibold hover:bg-secondary disabled:opacity-35 disabled:cursor-not-allowed flex items-center gap-1"
            >
              <Play className="w-3.5 h-3.5" />
              {plainTextDocMode ? 'Dry-Run Only' : running ? 'Running...' : 'Run'}
            </button>
            <button
              disabled={running}
              onClick={() => handleRun(true)}
              className="btn-tactile px-3.5 py-1.5 rounded-lg bg-accent text-accent-contrast text-xs font-semibold hover:bg-accent-hover"
            >
              Submit
            </button>
          </div>
        </div>

        {plainTextDocMode && (
          <div className="px-4 py-1.5 bg-accent/15 border-b border-accent/30 text-[11px] font-medium text-primary flex items-center justify-between">
            <span>
              📝 <strong>Google Doc Plain-Text Mode Active:</strong> Syntax highlighting, bracket pairing &amp; Run crutches disabled. Mentally trace commas, nulls &amp; edge cases before Submit.
            </span>
          </div>
        )}

        <div className={`flex-1 min-h-[260px] p-3 ${plainTextDocMode ? 'bg-elevated' : 'bg-editor'}`}>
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
            className={`w-full h-full min-h-[240px] text-xs leading-[1.6] tracking-normal resize-none focus:outline-none p-3 ${
              plainTextDocMode
                ? 'bg-canvas text-primary font-sans border border-subtle rounded-md shadow-inner'
                : 'bg-editor text-primary font-mono'
            }`}
          />
        </div>

        {/* Bottom Drawer: ✅ Testcase | >_ Test Result | 📊 Execution Plan */}
        <div className="border-t border-subtle flex flex-col max-h-[320px]">
          <div className="px-4 pt-2 border-b border-subtle flex items-center gap-5 text-xs font-semibold">
            <button
              onClick={() => setBottomTab('testcase')}
              className={`pb-2 border-b-2 transition-colors ${
                bottomTab === 'testcase'
                  ? 'border-accent text-primary'
                  : 'border-transparent text-muted'
              }`}
            >
              Testcase ({testCases.length})
            </button>
            <button
              onClick={() => setBottomTab('result')}
              className={`pb-2 border-b-2 transition-colors ${
                bottomTab === 'result'
                  ? 'border-accent text-primary'
                  : 'border-transparent text-muted'
              }`}
            >
              Test Result
            </button>
            <button
              onClick={() => setBottomTab('plan')}
              className={`pb-2 border-b-2 transition-colors flex items-center gap-1 ${
                bottomTab === 'plan'
                  ? 'border-accent text-primary'
                  : 'border-transparent text-muted'
              }`}
            >
              <Activity className="w-3.5 h-3.5 text-accent" />
              Execution Plan
            </button>
          </div>

          <div className="p-4 overflow-y-auto space-y-3 text-xs">
            {bottomTab === 'testcase' && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {testCases.map((tc, i) => (
                    <button
                      key={i}
                      onClick={() => setActiveCaseIdx(i)}
                      className={`px-2.5 py-1 rounded-md font-semibold border ${
                        activeCaseIdx === i
                          ? 'bg-accent text-accent-contrast border-accent'
                          : 'bg-canvas border-subtle text-primary/80'
                      }`}
                    >
                      {i === 2 ? 'Edge Case' : `Case ${i + 1}`}
                    </button>
                  ))}
                </div>

                {activeCase && (
                  <div className="rounded-lg border border-subtle bg-canvas p-3 space-y-1.5">
                    <div className="font-bold text-primary">{activeCase.name}</div>
                    <p className="text-muted">{activeCase.description}</p>
                    {activeCase.inputExpr && (
                      <div className="font-mono text-[11px] bg-card p-2 rounded">
                        <div>Input: {activeCase.inputExpr}</div>
                        {activeCase.expectedJson && (
                          <div className="text-success font-semibold">Expected: {activeCase.expectedJson}</div>
                        )}
                      </div>
                    )}
                    {isSql && tablePreviews[0] && (
                      <div className="text-[11px] text-muted font-mono">
                        Dataset sample (`{tablePreviews[0].tableName}`): {tablePreviews[0].rows.length} rows ready in SQLite WASM.
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {bottomTab === 'result' && (
              <>
                {submitMessage && (
                  <div
                    className={`px-3 py-2 rounded-lg text-xs font-semibold ${
                      submitMessage.startsWith('✅')
                        ? 'badge-easy'
                        : 'badge-hard animate-shake'
                    }`}
                  >
                    {submitMessage}
                  </div>
                )}

                {!sqlResult && !pyResult && (
                  <p className="text-muted">
                    Click <strong>Run</strong> to execute against live in-browser {isSql ? 'SQLite WASM tables' : 'Python unit tests'}, or <strong>Submit</strong> to record completion.
                  </p>
                )}

                {sqlResult && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-primary">
                        Query Output ({sqlResult.rows.length} rows)
                      </span>
                      <span className="font-mono text-muted tabular-nums">{sqlResult.executionMs} ms</span>
                    </div>

                    {sqlResult.error ? (
                      <div className="p-3 rounded-lg badge-hard font-mono animate-shake">
                        ❌ {sqlResult.error}
                      </div>
                    ) : (
                      sqlResult.columns.length > 0 && (
                        <div className="overflow-x-auto rounded-lg border border-subtle bg-canvas">
                          <table className="w-full text-left text-[11px] font-mono">
                            <thead>
                              <tr className="border-b border-subtle bg-card">
                                {sqlResult.columns.map((c) => (
                                  <th key={c} className="px-2.5 py-1.5 font-semibold text-primary">{c}</th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-subtle">
                              {sqlResult.rows.slice(0, 20).map((r, ri) => (
                                <tr key={ri}>
                                  {r.map((val, ci) => (
                                    <td key={ci} className="px-2.5 py-1.5 whitespace-nowrap text-primary/90">
                                      {val === null ? 'NULL' : String(val)}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )
                    )}

                    <div className="space-y-1.5">
                      {sqlResult.testResults.map((t, idx) => (
                        <div
                          key={idx}
                          className={`flex items-center justify-between px-3 py-2 rounded-lg ${
                            t.passed ? 'badge-easy' : 'badge-hard animate-shake'
                          }`}
                        >
                          <span className="flex items-center gap-1.5 font-semibold">
                            {t.passed ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                            {t.name}
                          </span>
                          <span className="font-mono text-[11px]">{t.detail}</span>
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
                      <div className="p-3 rounded-lg badge-hard font-mono animate-shake">
                        ❌ {pyResult.error}
                      </div>
                    )}

                    <div className="space-y-1.5">
                      {pyResult.testResults.map((t, idx) => (
                        <div
                          key={idx}
                          className={`px-3 py-2 rounded-lg ${
                            t.passed ? 'badge-easy' : 'badge-hard animate-shake'
                          }`}
                        >
                          <div className="flex items-center justify-between font-semibold">
                            <span className="flex items-center gap-1.5">
                              {t.passed ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                              {t.name}
                            </span>
                            <span>{t.passed ? 'Passed' : 'Wrong Answer'}</span>
                          </div>
                          {t.actual && (
                            <div className="mt-1 font-mono text-[11px] opacity-85">
                              Actual: {t.actual} {t.expected ? `| Expected: ${t.expected}` : ''}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}

            {bottomTab === 'plan' && (
              <div className="space-y-2.5">
                {isSql ? (
                  explainError ? (
                    <div className="p-3 rounded-lg badge-hard font-mono">
                      ❌ EXPLAIN Error: {explainError}
                    </div>
                  ) : explainSteps && explainSteps.length > 0 ? (
                    <div className="space-y-1.5">
                      <div className="font-bold text-primary">
                        Physical Query Plan (`EXPLAIN QUERY PLAN`)
                      </div>
                      {explainSteps.map((st, idx) => (
                        <div
                          key={idx}
                          className="p-2.5 rounded-lg border border-subtle bg-canvas font-mono text-[11px] flex items-center gap-2"
                        >
                          <span className="px-1.5 py-0.5 rounded bg-accent/20 text-accent font-bold">
                            Stage {idx + 1}
                          </span>
                          <span className="text-primary/90">{st.detail}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-muted">Click <strong>Run</strong> to inspect physical scan, sort, and window execution stages.</p>
                  )
                ) : (
                  <div className="rounded-lg border border-subtle bg-canvas p-3 font-mono text-[11px] space-y-1.5">
                    <div className="font-bold text-accent">Distributed Stage &amp; Complexity Plan ({selectedLang.toUpperCase()})</div>
                    <div>• Stage 0: Input Partition Read / Stream Deserialization</div>
                    <div>• Stage 1: {selectedLang === 'pyspark' ? 'Exchange hashpartitioning (watch for wide shuffle skew)' : 'In-Memory Heap / Deque / Hash Index State'}</div>
                    <div>• Target Complexity: {approaches[approaches.length - 1]?.complexity || 'O(N log K)'} · {approaches[approaches.length - 1]?.costProfile || 'Minimal shuffle'}</div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
