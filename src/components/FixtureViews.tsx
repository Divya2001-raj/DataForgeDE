import React from 'react';
import { CheckCircle2, XCircle, Database, ArrowUpDown, AlertTriangle } from 'lucide-react';
import {
  FixtureColumn,
  Problem,
  ProblemDataset,
  ProblemTestCase,
} from '../data/types';
import { SQL_TABLE_CATALOG } from '../engines/sqlDatasets';
import { SQL_SEED_TABLE_ROWS } from '../data/sqlFixtureSnapshots';
import { getEffectiveTrack } from '../data/executionTrack';

export function formatCellValue(cell: string | number | boolean | null | undefined): React.ReactNode {
  if (cell === null || cell === undefined) {
    return <span className="italic text-[var(--text-muted)]">NULL</span>;
  }
  if (typeof cell === 'boolean') {
    return <span className="text-[var(--accent)]">{cell ? 'true' : 'false'}</span>;
  }
  return String(cell);
}

export function DataTableGrid({
  columns,
  columnMeta,
  rows,
  emptyText = '0 rows returned',
  maxRows = 12,
  compact = false,
}: {
  columns: string[];
  columnMeta?: FixtureColumn[];
  rows: (string | number | boolean | null)[][];
  emptyText?: string;
  maxRows?: number;
  compact?: boolean;
}) {
  const visibleRows = rows.slice(0, maxRows);
  return (
    <div className="overflow-hidden rounded border border-[var(--border-subtle)] bg-[var(--bg-editor)]">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left font-mono text-[11px]">
          <thead>
            <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)]">
              {columns.map((col, ci) => {
                const meta = columnMeta?.[ci];
                return (
                  <th
                    key={`${col}-${ci}`}
                    className={`${compact ? 'px-2 py-1' : 'px-2.5 py-1.5'} align-top whitespace-nowrap`}
                  >
                    <div className="flex items-center gap-1.5 text-[var(--text-primary)] font-semibold">
                      <span>{col}</span>
                      {meta?.role && meta.role !== 'Input' && (
                        <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1 py-0 text-[9px] font-medium text-[var(--accent)]">
                          {meta.role}
                        </span>
                      )}
                    </div>
                    {meta && (
                      <div className="mt-0.5 flex items-center gap-1 text-[9px] font-normal text-[var(--text-muted)]">
                        <span>{meta.type}</span>
                        {meta.nullable === false && <span>· NOT NULL</span>}
                        {meta.nullable === true && <span>· NULL</span>}
                      </div>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {visibleRows.length === 0 ? (
              <tr>
                <td
                  colSpan={Math.max(1, columns.length)}
                  className="px-2.5 py-2 text-center text-[var(--text-muted)] italic"
                >
                  {emptyText}
                </td>
              </tr>
            ) : (
              visibleRows.map((row, ri) => (
                <tr
                  key={ri}
                  className="border-b border-[var(--border-subtle)]/40 last:border-b-0 hover:bg-[var(--bg-panel)]/50"
                >
                  {columns.map((_, ci) => (
                    <td
                      key={ci}
                      className={`${compact ? 'px-2 py-1' : 'px-2.5 py-1'} max-w-[260px] truncate whitespace-nowrap text-[var(--text-primary)]`}
                      title={row[ci] === null || row[ci] === undefined ? 'NULL' : String(row[ci])}
                    >
                      {formatCellValue(row[ci])}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {rows.length > maxRows && (
        <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/60 px-2.5 py-1 text-[10px] text-[var(--text-muted)] tabular-nums">
          Showing {visibleRows.length} of {rows.length} rows
        </div>
      )}
    </div>
  );
}

export function LeftFixtureSection({
  problem,
  activeCaseIdx,
  onSelectCase,
  caseStatuses,
}: {
  problem: Problem;
  activeCaseIdx: number;
  onSelectCase: (idx: number) => void;
  caseStatuses?: Record<number, 'pass' | 'fail' | undefined>;
}) {
  const cases = problem.testCases ?? [];
  const datasets = problem.datasets ?? [];
  const activeCase: ProblemTestCase | undefined = cases[activeCaseIdx] ?? cases[0];

  if (cases.length === 0 && datasets.length === 0) return null;

  const effectiveTrack = getEffectiveTrack(problem);
  const isTabularTrack = effectiveTrack === 'SQL' || effectiveTrack === 'PySpark';

  return (
    <div className="space-y-3">
      {/* Case Selector Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-semibold text-[var(--text-secondary)]">
          Fixtures & Test Cases
        </h3>
        {activeCase && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              title="Float tolerance: 0.01 · Exact column name & row match"
              className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]"
            >
              Grading Rules · ±0.01
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium ${
                activeCase.orderSensitive
                  ? 'border-[var(--diff-medium)]/40 bg-[var(--diff-medium)]/10 text-[var(--diff-medium)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
              }`}
            >
              <ArrowUpDown className="h-2.5 w-2.5" />
              {activeCase.orderSensitive ? 'Order Sensitive' : 'Order Independent'}
            </span>
          </div>
        )}
      </div>

      {/* Case 1 / 2 / 3 Tabs */}
      {cases.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {cases.map((tc, idx) => {
            const st = caseStatuses?.[idx];
            const active = idx === activeCaseIdx;
            return (
              <button
                key={tc.id}
                type="button"
                onClick={() => onSelectCase(idx)}
                className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {st === 'pass' && <CheckCircle2 className="h-3 w-3 text-[var(--status-pass)]" />}
                {st === 'fail' && <XCircle className="h-3 w-3 text-[var(--status-fail)]" />}
                <span>Case {idx + 1}</span>
                <span className="opacity-75">· {tc.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {activeCase && (
        <div className="space-y-3 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
          {activeCase.description && (
            <div className="text-[11px] text-[var(--text-secondary)]">{activeCase.description}</div>
          )}

          {/* Input Section */}
          <div className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Input Sample {isTabularTrack ? 'Tables' : 'Payload'}
            </div>

            {isTabularTrack ? (
              <div className="space-y-2.5">
                {typeof activeCase.inputData === 'string' ? (
                  <div className="space-y-1.5">
                    <div className="text-[10px] text-[var(--text-secondary)]">
                      Isolated case setup delta (applied on top of base tables):
                    </div>
                    <pre className="overflow-x-auto rounded border border-[var(--border-subtle)] bg-[var(--bg-editor)] p-2 font-mono text-[11px] text-[var(--text-primary)] whitespace-pre-wrap">
                      {activeCase.inputData}
                    </pre>
                  </div>
                ) : (
                  datasets.map((ds) => {
                    const caseRows =
                      typeof activeCase.inputData === 'object' && activeCase.inputData[ds.name]
                        ? activeCase.inputData[ds.name]
                        : ds.sampleRows;
                    return (
                      <div key={ds.name} className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-mono font-semibold text-[var(--text-primary)]">
                            {ds.name}
                          </span>
                          <span className="text-[10px] text-[var(--text-muted)] tabular-nums">
                            {ds.columns.length} cols · {caseRows.length} sample row{caseRows.length === 1 ? '' : 's'}
                          </span>
                        </div>
                        <DataTableGrid
                          columns={ds.columns.map((c) => c.name)}
                          columnMeta={ds.columns}
                          rows={caseRows}
                          maxRows={6}
                          compact
                        />
                      </div>
                    );
                  })
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <pre className="overflow-x-auto rounded border border-[var(--border-subtle)] bg-[var(--bg-editor)] p-2 font-mono text-[11px] text-[var(--text-primary)]">
                  {activeCase.pythonExpression || String(activeCase.inputData)}
                </pre>
                {datasets[0] && (
                  <div className="flex flex-wrap gap-1.5 text-[10px] font-mono text-[var(--text-secondary)]">
                    {datasets[0].columns
                      .filter((c) => c.role !== 'Output')
                      .map((c) => (
                        <span
                          key={c.name}
                          className="rounded border border-[var(--border-subtle)] bg-[var(--bg-editor)] px-1.5 py-0.5"
                        >
                          <span className="text-[var(--text-primary)]">{c.name}</span>: {c.type}
                          {c.nullable === false ? ' (NOT NULL)' : ''}
                        </span>
                      ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Expected Output Section */}
          <div className="space-y-1.5 pt-2 border-t border-[var(--border-subtle)]">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                Expected Output
              </span>
              {Array.isArray(activeCase.expectedRowsOrValue) && (
                <span className="font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
                  {activeCase.expectedColumns.length} col{activeCase.expectedColumns.length === 1 ? '' : 's'} ·{' '}
                  {activeCase.expectedRowsOrValue.length} row{activeCase.expectedRowsOrValue.length === 1 ? '' : 's'}
                </span>
              )}
            </div>

            {Array.isArray(activeCase.expectedRowsOrValue) ? (
              <DataTableGrid
                columns={activeCase.expectedColumns}
                rows={activeCase.expectedRowsOrValue}
                emptyText="0 rows expected (empty result set)"
                maxRows={8}
                compact
              />
            ) : (
              <pre className="overflow-x-auto rounded border border-[var(--status-pass)]/30 bg-[var(--bg-editor)] p-2 font-mono text-[11px] text-[var(--diff-easy)]">
                {activeCase.expectedRowsOrValue}
              </pre>
            )}

            {effectiveTrack === 'PySpark' && (
              <div className="flex items-center gap-1.5 text-[10px] text-[var(--diff-medium)]">
                <AlertTriangle className="h-3 w-3 shrink-0" />
                <span>Expected schema/output preview validated locally via PySpark Logical Simulator.</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function SchemaAndInputSpecsPanel({
  problem,
  selectedTable,
  onSelectTable,
  liveTableRows,
}: {
  problem: Problem;
  selectedTable: string;
  onSelectTable: (tableName: string) => void;
  liveTableRows?: { columns: string[]; rows: (string | number | boolean | null)[][]; engine: string } | null;
}) {
  const effectiveTrack = getEffectiveTrack(problem);
  if (effectiveTrack === 'SQL') {
    const customDatasets = (problem.datasets ?? []).filter(
      (ds) => !SQL_TABLE_CATALOG.some((t) => t.name === ds.name)
    );
    if (customDatasets.length > 0 && (problem.datasets ?? []).length > 0) {
      const dsList = problem.datasets ?? [];
      const activeDs = dsList.find((d) => d.name === selectedTable) ?? dsList[0];
      const displayCols =
        liveTableRows && liveTableRows.columns.length > 0
          ? liveTableRows.columns
          : activeDs.columns.map((c) => c.name);
      const displayRows =
        liveTableRows && liveTableRows.rows.length > 0
          ? liveTableRows.rows
          : activeDs.sampleRows;

      return (
        <div className="p-3 space-y-3 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            {dsList.map((ds) => {
              const active = activeDs.name === ds.name;
              return (
                <button
                  key={ds.name}
                  type="button"
                  onClick={() => onSelectTable(ds.name)}
                  className={`rounded border px-2 py-1 font-mono text-[11px] cursor-pointer ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]'
                      : 'border-[var(--diff-easy)]/40 bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[var(--accent)]'
                  }`}
                >
                  {ds.name} *
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
            <div>
              <span className="font-mono font-semibold text-[var(--text-primary)]">{activeDs.name}</span>
              {activeDs.description ? ` · ${activeDs.description}` : ''}
            </div>
            <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
              <Database className="h-3 w-3" />
              {displayRows.length} rows ({liveTableRows ? liveTableRows.engine : 'pre-hydrated snapshot'})
            </span>
          </div>

          <DataTableGrid
            columns={displayCols}
            columnMeta={activeDs.columns}
            rows={displayRows}
            maxRows={12}
          />
        </div>
      );
    }

    const required = new Set(problem.sqlTables ?? []);
    const orderedTables = [
      ...SQL_TABLE_CATALOG.filter((t) => required.has(t.name)),
      ...SQL_TABLE_CATALOG.filter((t) => !required.has(t.name)),
    ];
    const meta = SQL_TABLE_CATALOG.find((t) => t.name === selectedTable) ?? orderedTables[0];
    const preHydratedRows = SQL_SEED_TABLE_ROWS[meta.name] ?? [];
    const displayCols =
      liveTableRows && liveTableRows.columns.length > 0
        ? liveTableRows.columns
        : meta.columns.map((c) => c.name);
    const displayRows =
      liveTableRows && liveTableRows.rows.length > 0 ? liveTableRows.rows : preHydratedRows;

    const columnMeta: FixtureColumn[] = meta.columns.map((c) => ({
      name: c.name,
      type: c.type,
      role: c.key === 'PK' ? 'PK' : c.key === 'FK' ? 'FK' : 'Input',
      nullable: c.key !== 'PK',
      constraint: c.key === 'PK' ? 'PRIMARY KEY' : c.key === 'FK' ? 'FOREIGN KEY' : undefined,
    }));

    return (
      <div className="p-3 space-y-3 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {orderedTables.map((t) => {
            const isReq = required.has(t.name);
            const active = meta.name === t.name;
            return (
              <button
                key={t.name}
                type="button"
                onClick={() => onSelectTable(t.name)}
                className={`rounded border px-2 py-1 font-mono text-[11px] cursor-pointer ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]'
                    : isReq
                    ? 'border-[var(--diff-easy)]/40 bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[var(--accent)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {t.name}
                {isReq ? ' *' : ''}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
          <div>
            <span className="font-mono font-semibold text-[var(--text-primary)]">{meta.name}</span> ·{' '}
            {meta.description}
          </div>
          <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
            <Database className="h-3 w-3" />
            {displayRows.length} rows ({liveTableRows ? liveTableRows.engine : 'pre-hydrated snapshot'})
          </span>
        </div>

        <DataTableGrid
          columns={displayCols}
          columnMeta={columnMeta}
          rows={displayRows}
          maxRows={12}
        />
      </div>
    );
  }

  // PySpark / Python / DSA datasets hydrated immediately on mount
  const datasets: ProblemDataset[] = problem.datasets ?? [];
  return (
    <div className="p-3 space-y-3 text-xs">
      {datasets.length === 0 ? (
        <div className="text-[var(--text-secondary)]">No structured input datasets defined.</div>
      ) : (
        datasets.map((ds) => (
          <div key={ds.name} className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-mono font-semibold text-[var(--text-primary)]">
                {ds.name}
                {ds.description && (
                  <span className="ml-2 font-sans font-normal text-[11px] text-[var(--text-secondary)]">
                    · {ds.description}
                  </span>
                )}
              </div>
              <span className="font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
                {ds.columns.length} cols · {ds.sampleRows.length} rows
              </span>
            </div>
            <DataTableGrid
              columns={ds.columns.map((c) => c.name)}
              columnMeta={ds.columns}
              rows={ds.sampleRows}
              maxRows={10}
            />
          </div>
        ))
      )}
    </div>
  );
}
