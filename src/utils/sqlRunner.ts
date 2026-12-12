import initSqlJs, { SqlJsStatic } from 'sql.js';
import { DATASETS } from '../data/datasets';
import { DatasetSpec, IdeTestCase } from '../types/platform';

let sqlPromise: Promise<SqlJsStatic> | null = null;

async function getSqlEngine(): Promise<SqlJsStatic> {
  if (!sqlPromise) {
    sqlPromise = initSqlJs({
      locateFile: () => '/sql-wasm.wasm',
    });
  }
  return sqlPromise;
}

export interface SqlExecutionResult {
  success: boolean;
  columns: string[];
  rows: Array<Array<string | number | null>>;
  executionMs: number;
  error?: string;
  testResults: Array<{
    name: string;
    description: string;
    passed: boolean;
    detail: string;
  }>;
}

export type SqlDialectId = 'standard' | 'bigquery' | 'snowflake';

function prepareSqlForSqlite(sqlQuery: string, _dialect: SqlDialectId): string {
  // Normalize common BigQuery / Snowflake safe division & IFNULL helpers for SQLite WASM execution
  let prepared = sqlQuery.replace(
    /\bSAFE_DIVIDE\s*\(\s*([^,()]+(?:\([^()]*\)[^,()]*)?)\s*,\s*([^()]+(?:\([^()]*\)[^()]*)?)\s*\)/gi,
    '(CASE WHEN ($2) = 0 THEN NULL ELSE 1.0 * ($1) / ($2) END)'
  );
  prepared = prepared.replace(/\bNVL\s*\(/gi, 'COALESCE(');
  return prepared;
}

export async function runSqlInBrowser(
  sqlQuery: string,
  datasetId: string = 'ecommerce_orders',
  testCases: IdeTestCase[] = [],
  customDataset?: DatasetSpec,
  sqlDialect: SqlDialectId = 'standard'
): Promise<SqlExecutionResult> {
  const start = performance.now();
  try {
    const SQL = await getSqlEngine();
    const db = new SQL.Database();
    const dataset = customDataset || DATASETS[datasetId] || DATASETS.ecommerce_orders;

    db.run(dataset.ddl);
    db.run(dataset.seedSql);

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
    const executionMs = Math.max(1, Math.round(performance.now() - start));

    const firstSet = execResults[0];
    const columns = firstSet ? firstSet.columns : [];
    const rows = firstSet ? (firstSet.values as Array<Array<string | number | null>>) : [];

    const normalizedSql = sqlQuery.toUpperCase();
    const evaluatedTests = (testCases.length > 0
      ? testCases
      : [{ name: 'Query returns result rows', description: 'Non-empty relational projection' }]
    ).map((tc) => {
      if (tc.checkSqlContains && tc.checkSqlContains.length > 0) {
        const missing = tc.checkSqlContains.filter((kw) => !normalizedSql.includes(kw.toUpperCase()));
        if (missing.length > 0) {
          return {
            name: tc.name,
            description: tc.description,
            passed: false,
            detail: `Expected SQL construct missing: ${missing.join(', ')}`,
          };
        }
      }
      if (typeof tc.expectedRowCount === 'number') {
        const passed = rows.length === tc.expectedRowCount;
        return {
          name: tc.name,
          description: tc.description,
          passed,
          detail: passed
            ? `Matched ${rows.length} rows`
            : `Expected ${tc.expectedRowCount} rows, got ${rows.length}`,
        };
      }
      const passed = rows.length > 0;
      return {
        name: tc.name,
        description: tc.description,
        passed,
        detail: passed ? `Returned ${rows.length} rows in ${executionMs}ms` : 'Query returned 0 rows',
      };
    });

    db.close();

    return {
      success: true,
      columns,
      rows,
      executionMs,
      testResults: evaluatedTests,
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
      testResults: testCases.map((tc) => ({
        name: tc.name,
        description: tc.description,
        passed: false,
        detail: 'SQL execution failed',
      })),
    };
  }
}

export async function getDatasetPreview(datasetId: string, customDataset?: DatasetSpec) {
  const dataset = customDataset || DATASETS[datasetId] || DATASETS.ecommerce_orders;
  const SQL = await getSqlEngine();
  const db = new SQL.Database();
  db.run(dataset.ddl);
  db.run(dataset.seedSql);

  const previews = dataset.tablePreviewNames.map((table) => {
    const res = db.exec(`SELECT * FROM ${table} LIMIT 5;`);
    return {
      tableName: table,
      columns: res[0]?.columns || [],
      rows: (res[0]?.values || []) as Array<Array<string | number | null>>,
    };
  });

  db.close();
  return previews;
}

export interface ExpectedSqlPreviewResult {
  columns: string[];
  rows: Array<Array<string | number | null>>;
  fromLiveQuery: boolean;
}

export async function getExpectedSqlOutputPreview(
  solutionSql: string | undefined,
  datasetId: string,
  customDataset?: DatasetSpec
): Promise<ExpectedSqlPreviewResult | null> {
  if (!solutionSql || !solutionSql.trim()) return null;
  const trimmed = solutionSql.trim();
  // Skip non-SQLite dialect syntax previews safely
  if (/^\s*--\s*Production BigQuery|QUALIFY\b|ARRAY_AGG\b|STRUCT\(/i.test(trimmed)) {
    return null;
  }
  try {
    const dataset = customDataset || DATASETS[datasetId] || DATASETS.ecommerce_orders;
    const SQL = await getSqlEngine();
    const db = new SQL.Database();
    db.run(dataset.ddl);
    db.run(dataset.seedSql);

    let execResults = db.exec(trimmed);
    const trimmedUpper = trimmed.toUpperCase();
    if (
      execResults.length === 0 &&
      (trimmedUpper.startsWith('DELETE') || trimmedUpper.startsWith('UPDATE')) &&
      dataset.tablePreviewNames[0]
    ) {
      execResults = db.exec(`SELECT * FROM ${dataset.tablePreviewNames[0]};`);
    }
    const firstSet = execResults[0];
    db.close();
    if (!firstSet || !firstSet.columns || firstSet.columns.length === 0) {
      return null;
    }
    return {
      columns: firstSet.columns,
      rows: (firstSet.values || []) as Array<Array<string | number | null>>,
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
    const db = new SQL.Database();
    const dataset = customDataset || DATASETS[datasetId] || DATASETS.ecommerce_orders;
    db.run(dataset.ddl);
    db.run(dataset.seedSql);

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

