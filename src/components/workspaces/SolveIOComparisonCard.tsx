import React from 'react';
import { PreviewTableData, SolvedQuestionIOPreview } from '../../utils/expectedOutputBuilder';
import { renderCleanText } from '../CleanFormattedText';
import { ArrowRight, CheckCircle2, Table2 } from 'lucide-react';

interface RenderCompactTableProps {
  table: PreviewTableData;
  accentTone?: 'input' | 'expected' | 'actual';
}

export const CompactClayTable: React.FC<RenderCompactTableProps> = ({
  table,
  accentTone = 'input',
}) => {
  const headerColor =
    accentTone === 'expected'
      ? 'text-emerald-700 dark:text-emerald-400'
      : accentTone === 'actual'
      ? 'text-accent'
      : 'text-primary';

  return (
    <div className="rounded-xl border border-subtle bg-card/75 overflow-hidden">
      <div className="px-2.5 py-1.5 bg-secondary/45 border-b border-subtle flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
        <span className={`font-mono font-bold ${headerColor} truncate`}>
          {table.tableName}
        </span>
        <span className="font-mono text-muted tabular-nums shrink-0">
          {table.columns.length} col{table.columns.length === 1 ? '' : 's'} · {table.rows.length} row
          {table.rows.length === 1 ? '' : 's'}
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left font-mono text-[10.5px] leading-snug tabular-nums">
          <thead>
            <tr className="border-b border-subtle bg-secondary/25 text-muted">
              {table.columns.map((col, idx) => (
                <th key={`${col}-${idx}`} className="px-2 py-1 font-semibold whitespace-nowrap">
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-subtle/60">
            {table.rows.length === 0 ? (
              <tr>
                <td
                  colSpan={Math.max(1, table.columns.length)}
                  className="px-2 py-2 text-center text-muted italic"
                >
                  0 rows
                </td>
              </tr>
            ) : (
              table.rows.map((row, ri) => (
                <tr key={ri} className="hover:bg-secondary/20 transition-colors">
                  {row.map((val, ci) => (
                    <td
                      key={ci}
                      className={`px-2 py-1 whitespace-nowrap ${
                        val === null ? 'text-muted italic' : 'text-primary/90'
                      }`}
                    >
                      {val === null ? 'NULL' : String(val)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {table.sourceNote && (
        <div className="px-2.5 py-1 text-[10px] text-muted border-t border-subtle/50 bg-secondary/20">
          {table.sourceNote}
        </div>
      )}
    </div>
  );
};

interface SolveIOComparisonCardProps {
  ioPreview: SolvedQuestionIOPreview;
  evaluationSummary?: {
    passed: boolean;
    label: string;
    detail?: string;
  } | null;
}

export const SolveIOComparisonCard: React.FC<SolveIOComparisonCardProps> = ({
  ioPreview,
  evaluationSummary,
}) => {
  return (
    <div className="clay-card p-4 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-xl bg-accent/15 text-accent flex items-center justify-center shrink-0">
            <Table2 className="w-4 h-4" />
          </span>
          <div>
            <h3 className="font-display text-sm font-extrabold text-primary">
              Input &amp; Expected Output
            </h3>
            <p className="text-[11px] text-muted">
              Sample schemas/records alongside the exact expected output format
            </p>
          </div>
        </div>
        {evaluationSummary && (
          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1.5 ${
              evaluationSummary.passed ? 'badge-easy' : 'badge-medium'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{evaluationSummary.label}</span>
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 items-start">
        {/* Input Side */}
        <div className="clay-inset p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Input (Schemas &amp; Sample Data)
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-muted hidden lg:inline" />
          </div>
          {ioPreview.inputTables.length > 0 ? (
            <div className="space-y-2">
              {ioPreview.inputTables.slice(0, 2).map((tbl) => (
                <CompactClayTable key={tbl.tableName} table={tbl} accentTone="input" />
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-subtle bg-card/70 p-2.5 font-mono text-[11px] text-primary">
              {ioPreview.inputFallbackText || 'See problem requirements on the left.'}
            </div>
          )}
        </div>

        {/* Expected Output Side */}
        <div className="clay-inset p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              Expected Output (Sample Result)
            </span>
          </div>
          {ioPreview.expectedOutputTable ? (
            <CompactClayTable table={ioPreview.expectedOutputTable} accentTone="expected" />
          ) : (
            <div className="rounded-xl border border-subtle bg-card/70 p-2.5 font-mono text-[11px] text-primary">
              {ioPreview.expectedOutputText || 'Run or submit your solution to validate output.'}
            </div>
          )}
          {ioPreview.explanation && (
            <p className="text-[11px] text-muted leading-relaxed">
              <strong className="text-primary">Why:</strong>{' '}
              {renderCleanText(ioPreview.explanation)}
            </p>
          )}
        </div>
      </div>

      {evaluationSummary?.detail && (
        <div className="clay-inset px-3 py-2 text-[11px] text-primary/90">
          <strong className="text-accent">Result Comparison:</strong>{' '}
          {renderCleanText(evaluationSummary.detail)}
        </div>
      )}
    </div>
  );
};
