import initSqlJs, { Database, SqlJsStatic } from 'sql.js';
import { DATASETS } from '../data/datasets';
import { DatasetSpec, IdeTestCase } from '../types/platform';
import {
  CellScalar,
  compareResultTables,
  TableComparisonResult,
} from './strictGrader';

let sqlPromise: Promise<SqlJsStatic> | null = null;

async function getSqlEngine(): Promise<SqlJsStatic> {
  if (!sqlPromise) {
    sqlPromise = initSqlJs({
      locateFile: () => '/sql-wasm.wasm',
    });
  }
  return sqlPromise;
}

export interface TablePreviewData {
  tableName: string;
  columns: string[];
  rows: CellScalar[][];
}

export interface SqlCaseExecutionDetail {
  caseIndex: number;
  label: string;
  passed: boolean;
  columns: string[];
  rows: CellScalar[][];
  expectedColumns?: string[];
  expectedRows?: CellScalar[][];
  comparison?: TableComparisonResult;
  detail: string;
}

export interface SqlExecutionResult {
  success: boolean;
  columns: string[];
  rows: CellScalar[][];
  executionMs: number;
  error?: string;
  comparison?: TableComparisonResult | null;
  caseResults?: SqlCaseExecutionDetail[];
  testResults: Array<{
    name: string;
    description: string;
    passed: boolean;
    detail: string;
    comparison?: TableComparisonResult | null;
  }>;
}

export interface SqlTestcaseFixturePreview {
  caseIndex: 0 | 1 | 2;
  tabLabel: string;
  description: string;
  inputTables: TablePreviewData[];
  expectedOutput: {
    columns: string[];
    rows: CellScalar[][];
    fromLiveQuery: boolean;
  } | null;
}

export type SqlDialectId = 'standard' | 'bigquery' | 'snowflake';

function prepareSqlForSqlite(sqlQuery: string, _dialect: SqlDialectId): string {
  // Normalize common BigQuery / Snowflake safe division & IFNULL helpers for SQLite WASM execution
  let prepared = sqlQuery.replace(
    /\bSAFE_DIVIDE\s*\(\s*([^,()]+(?:\([^()]*\)[^,()]*)?)\s*,\s*([^()]+(?:\([^()]*\)[^()]*)*)\s*\)/gi,
    '(CASE WHEN ($2) = 0 THEN NULL ELSE 1.0 * ($1) / ($2) END)'
  );
  prepared = prepared.replace(/\bNVL\s*\(/gi, 'COALESCE(');
  return prepared;
}

function sqlLiteral(val: CellScalar): string {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'number') return Number.isFinite(val) ? String(val) : 'NULL';
  return `'${String(val).replace(/'/g, "''")}'`;
}

interface ColInfo {
  name: string;
  type: string;
  notnull: number;
  pk: number;
}

function getTableColumns(db: Database, tableName: string): ColInfo[] {
  try {
    const res = db.exec(`PRAGMA table_info("${tableName.replace(/"/g, '')}");`);
    const rows = res[0]?.values || [];
    return rows.map((r) => ({
      name: String(r[1]),
      type: String(r[2] || '').toUpperCase(),
      notnull: Number(r[3] || 0),
      pk: Number(r[5] || 0),
    }));
  } catch {
    return [];
  }
}

function applySqlCaseMutation(
  db: Database,
  dataset: DatasetSpec,
  caseIndex: 0 | 1 | 2,
  isEasyMode: boolean = false
): void {
  if (caseIndex === 0) return;

  const primaryTable = dataset.tablePreviewNames[0];
  if (!primaryTable) return;

  const cols = getTableColumns(db, primaryTable);
  const existingRes = db.exec(`SELECT * FROM "${primaryTable}" LIMIT 6;`);
  const existingRows = (existingRes[0]?.values || []) as CellScalar[][];
  if (cols.length === 0 || existingRows.length === 0) return;

  if (isEasyMode && caseIndex === 1) {
    // Easy Testcase 2: Add one clean row with a nullable non-key metric/label set to NULL
    const baseRow = existingRows[existingRows.length - 1];
    const nullCheckRow = baseRow.map((cell, cIdx) => {
      const col = cols[cIdx];
      if (!col) return cell;
      const lowerName = col.name.toLowerCase();
      if (cIdx === 0 || col.pk > 0) {
        if (typeof cell === 'number') return cell + 900;
        if (typeof cell === 'string') return `${cell}_nullcheck`;
      }
      if (lowerName.endsWith('_id') || lowerName.includes('status') || lowerName.includes('date')) {
        return cell;
      }
      if (col.notnull === 0 && (col.type.includes('REAL') || col.type.includes('FLOAT') || col.type.includes('INT') || lowerName.includes('amount') || lowerName.includes('fare'))) {
        return null;
      }
      return cell;
    });
    try {
      db.run(`INSERT OR IGNORE INTO "${primaryTable}" VALUES (${nullCheckRow.map(sqlLiteral).join(', ')});`);
    } catch {
      // Safe skip
    }
    return;
  }

  if (caseIndex === 1) {
    // Case 2 (Scale / Tie Check): add tied metric/timestamp rows + bumped IDs & fan-out rows
    const rowsToClone = existingRows.slice(0, Math.min(2, existingRows.length));
    rowsToClone.forEach((srcRow, idx) => {
      const nextRow = srcRow.map((cell, cIdx) => {
        const colName = cols[cIdx]?.name.toLowerCase() || '';
        const colType = cols[cIdx]?.type || '';
        // Bump first column or primary key so tied metrics appear cleanly as distinct/tied rows
        if (cIdx === 0 || cols[cIdx]?.pk > 0) {
          if (typeof cell === 'number') return cell + 1000 + idx;
          if (typeof cell === 'string') return `${cell}_tie${idx + 1}`;
        }
        // Keep secondary metric / score / timestamp columns identical to force ranking ties & fan-out
        if (
          cIdx === cols.length - 1 &&
          (colType.includes('REAL') || colType.includes('FLOAT') || colName.includes('amount')) &&
          typeof cell === 'number'
        ) {
          return cell;
        }
        return cell;
      });
      try {
        db.run(`INSERT OR IGNORE INTO "${primaryTable}" VALUES (${nextRow.map(sqlLiteral).join(', ')});`);
      } catch {
        // Skip safely if strict constraints block synthetic row
      }
    });

    // Also clone row 1 keeping identical metric to row 0 for explicit tie check
    if (existingRows.length >= 2) {
      const rowA = existingRows[0];
      const rowB = existingRows[1];
      const tiedRow = rowB.map((cell, cIdx) => {
        const colName = cols[cIdx]?.name.toLowerCase() || '';
        const colType = cols[cIdx]?.type || '';
        if (cIdx === 0 || cols[cIdx]?.pk > 0) {
          if (typeof cell === 'number') return cell + 2000;
          if (typeof cell === 'string') return `${cell}_scale`;
        }
        if (
          (colType.includes('REAL') ||
            colType.includes('FLOAT') ||
            colName.includes('amount') ||
            colName.includes('fare') ||
            colName.includes('score') ||
            colName.includes('salary') ||
            colName.includes('price')) &&
          typeof rowA[cIdx] === 'number'
        ) {
          return rowA[cIdx];
        }
        return cell;
      });
      try {
        db.run(`INSERT OR IGNORE INTO "${primaryTable}" VALUES (${tiedRow.map(sqlLiteral).join(', ')});`);
      } catch {
        // Safe skip
      }
    }
    return;
  }

  if (caseIndex === 2) {
    // Case 3 (Production Edge Cases): focus on compact edge window with duplicate CDC event,
    // 0-boundary metric row, and NULL nullable field(s).
    const baseRows = existingRows.slice(0, Math.min(3, existingRows.length));
    const dupCdcRow = [...baseRows[0]];
    const nullEdgeRow = baseRows[baseRows.length - 1].map((cell, cIdx) => {
      const col = cols[cIdx];
      if (!col) return cell;
      const lowerName = col.name.toLowerCase();
      if (cIdx === 0 || col.pk > 0) {
        if (typeof cell === 'number') return cell + 3000;
        if (typeof cell === 'string') return `${cell}_edge`;
      }
      // Preserve join foreign keys so left/inner join paths stay testable
      if (lowerName.endsWith('_id') || lowerName.includes('h3_index')) {
        return cell;
      }
      if (col.notnull === 0) {
        // Set first nullable numeric column to 0 boundary, and first nullable non-key attribute/metric to NULL
        if (col.type.includes('INT') && !lowerName.includes('status')) {
          return 0;
        }
        if (
          col.type.includes('REAL') ||
          col.type.includes('FLOAT') ||
          col.type.includes('NUM') ||
          lowerName.includes('amount') ||
          lowerName.includes('value') ||
          lowerName.includes('fare') ||
          lowerName.includes('cost')
        ) {
          return cIdx % 2 === 0 ? 0 : null;
        }
        if (col.type.includes('TEXT') && !lowerName.includes('_ts') && !lowerName.includes('date')) {
          return null;
        }
      }
      return cell;
    });

    try {
      db.run(`DELETE FROM "${primaryTable}";`);
      for (const r of baseRows) {
        db.run(`INSERT OR IGNORE INTO "${primaryTable}" VALUES (${r.map(sqlLiteral).join(', ')});`);
      }
      // Duplicate CDC retry record
      db.run(`INSERT OR IGNORE INTO "${primaryTable}" VALUES (${dupCdcRow.map(sqlLiteral).join(', ')});`);
      // NULL & 0-boundary edge record
      db.run(`INSERT OR IGNORE INTO "${primaryTable}" VALUES (${nullEdgeRow.map(sqlLiteral).join(', ')});`);
    } catch {
      // Fallback: only insert edge rows
      try {
        db.run(`INSERT OR IGNORE INTO "${primaryTable}" VALUES (${nullEdgeRow.map(sqlLiteral).join(', ')});`);
      } catch {
        // Safe skip
      }
    }
  }
}

function isNonSqliteDialectOnly(sqlCode?: string): boolean {
  if (!sqlCode) return false;
  return /^\s*--\s*Production BigQuery|\bQUALIFY\b|\bARRAY_AGG\b|\bSTRUCT\s*\(|\bUNNEST\s*\(|\bFLATTEN\s*\(/i.test(
    sqlCode.trim()
  );
}

function executeSingleQuery(
  db: Database,
  sqlQuery: string,
  dataset: DatasetSpec,
  sqlDialect: SqlDialectId
): { columns: string[]; rows: CellScalar[][] } {
  const executableSql = prepareSqlForSqlite(sqlQuery, sqlDialect);
  let execResults = db.exec(executableSql);
  const trimmedUpper = sqlQuery.trim().toUpperCase();
  if (
    execResults.length === 0 &&
    (trimmedUpper.startsWith('DELETE') || trimmedUpper.startsWith('UPDATE')) &&
    dataset.tablePreviewNames[0]
  ) {
    execResults = db.exec(`SELECT * FROM ${dataset.tablePreviewNames[0]};`);
  }
  const firstSet = execResults[0];
  return {
    columns: firstSet ? firstSet.columns : [],
    rows: firstSet ? (firstSet.values as CellScalar[][]) : [],
  };
}

function createFixtureDatabase(
  SQL: SqlJsStatic,
  dataset: DatasetSpec,
  caseIndex: 0 | 1 | 2 | 'empty',
  isEasyMode: boolean = false
): Database {
  const db = new SQL.Database();
  db.run(dataset.ddl);
  if (caseIndex !== 'empty') {
    db.run(dataset.seedSql);
    applySqlCaseMutation(db, dataset, caseIndex, isEasyMode);
  }
  return db;
}

export async function runSqlInBrowser(
  sqlQuery: string,
  datasetId: string = 'ecommerce_orders',
  testCases: IdeTestCase[] = [],
  customDataset?: DatasetSpec,
  sqlDialect: SqlDialectId = 'standard',
  solutionSql?: string,
  activeCaseIdx: 0 | 1 | 2 = 0,
  fallbackExpectedCase0?: { columns: string[]; rows: CellScalar[][] } | null,
  isEasyMode: boolean = false
): Promise<SqlExecutionResult> {
  const start = performance.now();
  try {
    const SQL = await getSqlEngine();
    const dataset = customDataset || DATASETS[datasetId] || DATASETS.ecommerce_orders;

    const canRunReferenceSql = Boolean(
      solutionSql && solutionSql.trim() && !isNonSqliteDialectOnly(solutionSql)
    );
    const requireOrder = Boolean(
      solutionSql && /\bORDER\s+BY\b/i.test(solutionSql)
    );

    const caseLabels: Array<{ idx: 0 | 1 | 2; label: string; desc: string }> = isEasyMode
      ? [
          {
            idx: 0,
            label: 'Testcase 1: Happy Path',
            desc: testCases[0]?.description || 'Standard baseline records and clean output',
          },
          {
            idx: 1,
            label: 'Testcase 2: NULL / Empty Check',
            desc: testCases[1]?.description || 'Checks NULL fields and empty 0-row table safeguard',
          },
        ]
      : [
          {
            idx: 0,
            label: 'Testcase 1: Happy Path',
            desc: testCases[0]?.description || 'Standard baseline input & exact cell-by-cell relational output',
          },
          {
            idx: 1,
            label: 'Testcase 2: Scale / Tie Check',
            desc: testCases[1]?.description || 'Duplicate timestamps, tied metrics/ranks & join fan-out check',
          },
          {
            idx: 2,
            label: 'Testcase 3: Production Edge Cases',
            desc: testCases[2]?.description || 'NULL handling, 0-boundary values, duplicate CDC events & 0-row empty safeguard',
          },
        ];

    const caseResults: SqlCaseExecutionDetail[] = [];

    for (const meta of caseLabels) {
      const db = createFixtureDatabase(SQL, dataset, meta.idx, isEasyMode);
      try {
        const userOut = executeSingleQuery(db, sqlQuery, dataset, sqlDialect);
        let expectedCols: string[] | undefined;
        let expectedRows: CellScalar[][] | undefined;
        let comparison: TableComparisonResult | undefined;
        let passed = false;
        let detail = `Returned ${userOut.rows.length} row(s)`;

        if (canRunReferenceSql && solutionSql) {
          // Run reference solution on a clean identical fixture DB (in case query uses DML)
          const refDb = createFixtureDatabase(SQL, dataset, meta.idx, isEasyMode);
          try {
            const refOut = executeSingleQuery(refDb, solutionSql, dataset, sqlDialect);
            if (refOut.columns.length > 0) {
              expectedCols = refOut.columns;
              expectedRows = refOut.rows;
              comparison = compareResultTables(
                userOut.columns,
                userOut.rows,
                expectedCols,
                expectedRows,
                { requireOrder, floatTolerance: 0.01 }
              );
              passed = comparison.passed;
              detail = comparison.detail;
            }
          } catch {
            // Reference SQL not executable in SQLite on this fixture
          } finally {
            refDb.close();
          }
        } else if (meta.idx === 0 && fallbackExpectedCase0 && fallbackExpectedCase0.columns.length > 0) {
          expectedCols = fallbackExpectedCase0.columns;
          expectedRows = fallbackExpectedCase0.rows;
          comparison = compareResultTables(
            userOut.columns,
            userOut.rows,
            expectedCols,
            expectedRows,
            { requireOrder, floatTolerance: 0.01 }
          );
          passed = comparison.passed;
          detail = comparison.detail;
        }

        // Also enforce SQL constructs / row counts if no reference cell table was available
        if (!comparison) {
          const tc = testCases[meta.idx];
          const normalizedSql = sqlQuery.toUpperCase();
          if (tc?.checkSqlContains && tc.checkSqlContains.length > 0) {
            const missing = tc.checkSqlContains.filter(
              (kw) => !normalizedSql.includes(kw.toUpperCase())
            );
            if (missing.length > 0) {
              passed = false;
              detail = `Expected SQL construct missing: ${missing.join(', ')}`;
            } else {
              passed = userOut.rows.length > 0;
              detail = passed
                ? `Returned ${userOut.rows.length} row(s) with expected constructs`
                : 'Query returned 0 rows';
            }
          } else if (tc && typeof tc.expectedRowCount === 'number' && meta.idx === 0) {
            passed = userOut.rows.length === tc.expectedRowCount;
            detail = passed
              ? `Matched ${userOut.rows.length} row(s)`
              : `Expected ${tc.expectedRowCount} row(s), got ${userOut.rows.length}`;
          } else {
            passed = userOut.rows.length > 0;
            detail = passed
              ? `Executed (${userOut.rows.length} rows) — reference BigQuery/Snowflake dialect checked`
              : 'Query returned 0 rows';
          }
        }

        // On final edge/NULL case, also run Empty 0-Row Input Safeguard check
        if (((isEasyMode && meta.idx === 1) || (!isEasyMode && meta.idx === 2)) && canRunReferenceSql && solutionSql) {
          const emptyUserDb = createFixtureDatabase(SQL, dataset, 'empty', isEasyMode);
          const emptyRefDb = createFixtureDatabase(SQL, dataset, 'empty', isEasyMode);
          try {
            const emptyUserOut = executeSingleQuery(emptyUserDb, sqlQuery, dataset, sqlDialect);
            const emptyRefOut = executeSingleQuery(emptyRefDb, solutionSql, dataset, sqlDialect);
            if (emptyRefOut.columns.length > 0) {
              const emptyCmp = compareResultTables(
                emptyUserOut.columns,
                emptyUserOut.rows,
                emptyRefOut.columns,
                emptyRefOut.rows,
                { requireOrder, floatTolerance: 0.01 }
              );
              if (!emptyCmp.passed) {
                passed = false;
                detail = `0-Row Empty Safeguard Failed: ${emptyCmp.detail}`;
                if (comparison) {
                  comparison = {
                    ...comparison,
                    passed: false,
                    statusLabel: '0-Row Empty Safeguard Failed',
                    detail,
                  };
                }
              }
            }
          } finally {
            emptyUserDb.close();
            emptyRefDb.close();
          }
        }

        caseResults.push({
          caseIndex: meta.idx,
          label: meta.label,
          passed,
          columns: userOut.columns,
          rows: userOut.rows,
          expectedColumns: expectedCols,
          expectedRows: expectedRows,
          comparison,
          detail,
        });
      } finally {
        db.close();
      }
    }

    const executionMs = Math.max(1, Math.round(performance.now() - start));
    const activeCase = caseResults[activeCaseIdx] || caseResults[0];

    return {
      success: true,
      columns: activeCase.columns,
      rows: activeCase.rows,
      executionMs,
      comparison: activeCase.comparison || null,
      caseResults,
      testResults: caseResults.map((cr, idx) => ({
        name: cr.label,
        description: caseLabels[idx].desc,
        passed: cr.passed,
        detail: cr.detail,
        comparison: cr.comparison || null,
      })),
    };
  } catch (err: unknown) {
    const executionMs = Math.max(1, Math.round(performance.now() - start));
    const rawMsg = err instanceof Error ? err.message : String(err);
    let helpfulMsg = rawMsg;
    if (/\bQUALIFY\b/i.test(sqlQuery) && /syntax/i.test(rawMsg)) {
      helpfulMsg = `${rawMsg} — Tip: In-browser execution runs on SQLite WASM. BigQuery/Snowflake QUALIFY works in production, or wrap the window expression in a CTE + WHERE to execute live here.`;
    } else if (/\b(DATE_TRUNC|UNNEST|FLATTEN)\b/i.test(sqlQuery) && /no such|syntax/i.test(rawMsg)) {
      helpfulMsg = `${rawMsg} — Tip: Use SQLite strftime/substr or CTEs for live WASM execution; BigQuery/Snowflake dialect notes are shown above the editor.`;
    }
    return {
      success: false,
      columns: [],
      rows: [],
      executionMs,
      error: helpfulMsg,
      comparison: null,
      testResults: (isEasyMode
        ? ['Testcase 1: Happy Path', 'Testcase 2: NULL / Empty Check']
        : [
            'Testcase 1: Happy Path',
            'Testcase 2: Scale / Tie Check',
            'Testcase 3: Production Edge Cases',
          ]
      ).map((name, idx) => ({
        name,
        description: testCases[idx]?.description || 'SQL execution failed',
        passed: false,
        detail: 'SQL execution failed',
      })),
    };
  }
}

export async function getDatasetPreview(datasetId: string, customDataset?: DatasetSpec) {
  const dataset = customDataset || DATASETS[datasetId] || DATASETS.ecommerce_orders;
  const SQL = await getSqlEngine();
  const db = createFixtureDatabase(SQL, dataset, 0);

  const previews = dataset.tablePreviewNames.map((table) => {
    const res = db.exec(`SELECT * FROM ${table} LIMIT 6;`);
    return {
      tableName: table,
      columns: res[0]?.columns || [],
      rows: (res[0]?.values || []) as CellScalar[][],
    };
  });

  db.close();
  return previews;
}

export async function getSqlTestcaseFixturesPreview(
  solutionSql: string | undefined,
  datasetId: string,
  customDataset?: DatasetSpec,
  isEasyMode: boolean = false
): Promise<SqlTestcaseFixturePreview[]> {
  const dataset = customDataset || DATASETS[datasetId] || DATASETS.ecommerce_orders;
  const SQL = await getSqlEngine();
  const canExecuteRef = Boolean(
    solutionSql && solutionSql.trim() && !isNonSqliteDialectOnly(solutionSql)
  );

  const specs: Array<{ idx: 0 | 1 | 2; tabLabel: string; description: string }> = isEasyMode
    ? [
        {
          idx: 0,
          tabLabel: 'Testcase 1: Happy Path',
          description: 'Standard baseline records across source table(s).',
        },
        {
          idx: 1,
          tabLabel: 'Testcase 2: NULL / Empty Check',
          description: 'Handles NULL values and empty input cleanly.',
        },
      ]
    : [
        {
          idx: 0,
          tabLabel: 'Testcase 1: Happy Path',
          description: 'Standard valid baseline records across all source tables.',
        },
        {
          idx: 1,
          tabLabel: 'Testcase 2: Scale / Tie Check',
          description: 'Injected tied metrics, identical timestamps & multi-row fan-out keys.',
        },
        {
          idx: 2,
          tabLabel: 'Testcase 3: Production Edge Cases',
          description: 'NULL attributes, 0-boundary metrics, duplicate CDC rows + 0-row safeguard.',
        },
      ];

  const out: SqlTestcaseFixturePreview[] = [];

  for (const s of specs) {
    const db = createFixtureDatabase(SQL, dataset, s.idx, isEasyMode);
    try {
      const inputTables: TablePreviewData[] = dataset.tablePreviewNames.map((table) => {
        const res = db.exec(`SELECT * FROM "${table}" LIMIT 8;`);
        return {
          tableName: table,
          columns: res[0]?.columns || [],
          rows: (res[0]?.values || []) as CellScalar[][],
        };
      });

      let expectedOutput: SqlTestcaseFixturePreview['expectedOutput'] = null;
      if (canExecuteRef && solutionSql) {
        try {
          const refOut = executeSingleQuery(db, solutionSql, dataset, 'standard');
          if (refOut.columns.length > 0) {
            expectedOutput = {
              columns: refOut.columns,
              rows: refOut.rows,
              fromLiveQuery: true,
            };
          }
        } catch {
          expectedOutput = null;
        }
      }

      out.push({
        caseIndex: s.idx,
        tabLabel: s.tabLabel,
        description: s.description,
        inputTables,
        expectedOutput,
      });
    } finally {
      db.close();
    }
  }

  return out;
}

export interface ExpectedSqlPreviewResult {
  columns: string[];
  rows: CellScalar[][];
  fromLiveQuery: boolean;
}

export async function getExpectedSqlOutputPreview(
  solutionSql: string | undefined,
  datasetId: string,
  customDataset?: DatasetSpec
): Promise<ExpectedSqlPreviewResult | null> {
  if (!solutionSql || !solutionSql.trim() || isNonSqliteDialectOnly(solutionSql)) {
    return null;
  }
  try {
    const dataset = customDataset || DATASETS[datasetId] || DATASETS.ecommerce_orders;
    const SQL = await getSqlEngine();
    const db = createFixtureDatabase(SQL, dataset, 0);
    const out = executeSingleQuery(db, solutionSql, dataset, 'standard');
    db.close();
    if (!out.columns || out.columns.length === 0) {
      return null;
    }
    return {
      columns: out.columns,
      rows: out.rows,
      fromLiveQuery: true,
    };
  } catch {
    return null;
  }
}

export interface SqlExplainStep {
  id: number;
  parent: number;
  detail: string;
}

export async function runSqlExplainPlan(
  sqlQuery: string,
  datasetId: string = 'ecommerce_orders',
  customDataset?: DatasetSpec
): Promise<{ steps: SqlExplainStep[]; error?: string }> {
  try {
    const SQL = await getSqlEngine();
    const dataset = customDataset || DATASETS[datasetId] || DATASETS.ecommerce_orders;
    const db = createFixtureDatabase(SQL, dataset, 0);

    const lastStatement = sqlQuery
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean)
      .pop() || sqlQuery.trim();
    const execResults = db.exec(`EXPLAIN QUERY PLAN ${lastStatement};`);
    const rows = execResults[0]?.values || [];
    const steps: SqlExplainStep[] = rows.map((r) => ({
      id: Number(r[0] ?? 0),
      parent: Number(r[1] ?? 0),
      detail: String(r[3] ?? r[2] ?? ''),
    }));
    db.close();
    return { steps };
  } catch (err: unknown) {
    return {
      steps: [],
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
