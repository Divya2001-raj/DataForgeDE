import initSqlJs, { Database as SqlJsDatabase, SqlJsStatic } from 'sql.js';
import { SqlDialect, SqlDiffCell, SqlEvalResult, SqlExecutionResult } from '../data/types';
import { recordFailedUrl } from '../utils/offlineDiagnostics';
import { SQL_BOOTSTRAP_SCRIPT } from './sqlDatasets';
import {
  analyzeSqlFailureDiagnostics,
  transpileSqlForLocalEngine,
} from './sqlDialectTranspiler';

type EngineKind = 'DuckDB-WASM' | 'sql.js';

interface ActiveSqlBackend {
  kind: EngineKind;
  exec: (sql: string) => Promise<{ columns: string[]; rows: (string | number | boolean | null)[][] }>;
}

let backendPromise: Promise<ActiveSqlBackend> | null = null;
let sqlJsModulePromise: Promise<SqlJsStatic> | null = null;
let currentEngineName: EngineKind | null = null;

function resolveSqlWasmUrl(): string {
  if (typeof document !== 'undefined' && document.baseURI) {
    try {
      return new URL('wasm/sql-wasm.wasm', document.baseURI).toString();
    } catch {
      // fall through
    }
  }
  return './wasm/sql-wasm.wasm';
}

async function getSqlJsModule(): Promise<SqlJsStatic> {
  if (!sqlJsModulePromise) {
    const wasmUrl = resolveSqlWasmUrl();
    sqlJsModulePromise = initSqlJs({
      locateFile: () => wasmUrl,
    }).catch((err) => {
      recordFailedUrl(wasmUrl);
      sqlJsModulePromise = null;
      throw err;
    });
  }
  return sqlJsModulePromise;
}

function normalizeCellValue(val: unknown): string | number | boolean | null {
  if (val === null || val === undefined) return null;
  if (typeof val === 'bigint') return Number(val);
  if (typeof val === 'number') return Number.isFinite(val) ? val : String(val);
  if (typeof val === 'boolean') return val;
  if (val instanceof Uint8Array) return Array.from(val).join(',');
  return String(val);
}

async function tryInitDuckDb(): Promise<ActiveSqlBackend> {
  // DuckDB-WASM works best with cross-origin isolation or clean worker CORS.
  // Attempt initialization with a tight 5s timeout, otherwise fall back cleanly to sql.js.
  if (typeof window === 'undefined' || !window.crossOriginIsolated) {
    throw new Error('Cross-origin isolation (COOP/COEP) absent; using sql.js fallback.');
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('Offline mode active; using local precached sql.js WASM.');
  }

  const duckdb = await import('@duckdb/duckdb-wasm');
  const bundles = duckdb.getJsDelivrBundles();
  const bundle = await duckdb.selectBundle(bundles);
  if (!bundle.mainWorker) {
    throw new Error('DuckDB worker bundle unavailable.');
  }

  const workerUrl = URL.createObjectURL(
    new Blob([`importScripts("${bundle.mainWorker}");`], { type: 'text/javascript' })
  );
  const worker = new Worker(workerUrl);
  const logger = new duckdb.VoidLogger();
  const db = new duckdb.AsyncDuckDB(logger, worker);

  await Promise.race([
    db.instantiate(bundle.mainModule, bundle.pthreadWorker),
    new Promise((_, reject) => setTimeout(() => reject(new Error('DuckDB init timeout')), 5000)),
  ]);

  const conn = await db.connect();
  await conn.query(SQL_BOOTSTRAP_SCRIPT);

  return {
    kind: 'DuckDB-WASM',
    exec: async (sql: string) => {
      const result = await conn.query(sql);
      const columns = result.schema.fields.map((f) => f.name);
      const rows: (string | number | boolean | null)[][] = [];
      for (let i = 0; i < result.numRows; i++) {
        const row: (string | number | boolean | null)[] = [];
        for (let c = 0; c < columns.length; c++) {
          const colVec = result.getChildAt(c);
          row.push(normalizeCellValue(colVec?.get(i)));
        }
        rows.push(row);
      }
      return { columns, rows };
    },
  };
}

async function initSqlJsBackend(): Promise<ActiveSqlBackend> {
  const SQL = await getSqlJsModule();
  const db: SqlJsDatabase = new SQL.Database();
  db.run(SQL_BOOTSTRAP_SCRIPT);

  return {
    kind: 'sql.js',
    exec: async (sql: string) => {
      const res = db.exec(sql);
      if (!res || res.length === 0) {
        return { columns: [], rows: [] };
      }
      const last = res[res.length - 1];
      return {
        columns: last.columns,
        rows: last.values.map((r) => r.map(normalizeCellValue)),
      };
    },
  };
}

export function getActiveSqlEngineName(): EngineKind | null {
  return currentEngineName;
}

export async function initSqlEngine(): Promise<EngineKind> {
  if (!backendPromise) {
    backendPromise = tryInitDuckDb()
      .catch(() => initSqlJsBackend())
      .then((backend) => {
        currentEngineName = backend.kind;
        return backend;
      })
      .catch((err) => {
        backendPromise = null;
        throw err;
      });
  }
  const backend = await backendPromise;
  return backend.kind;
}

export async function runSqlQuery(sql: string): Promise<SqlExecutionResult> {
  const started = performance.now();
  try {
    const trimmed = sql.trim();
    if (!trimmed) {
      return {
        engine: currentEngineName ?? 'sql.js',
        columns: [],
        rows: [],
        runtimeMs: 0,
        error: 'SQL query is empty.',
      };
    }
    if (!backendPromise) {
      await initSqlEngine();
    }
    const backend = await backendPromise!;
    const out = await backend.exec(trimmed);
    return {
      engine: backend.kind,
      columns: out.columns,
      rows: out.rows,
      runtimeMs: Math.max(1, Math.round(performance.now() - started)),
    };
  } catch (err) {
    return {
      engine: currentEngineName ?? 'sql.js',
      columns: [],
      rows: [],
      runtimeMs: Math.max(1, Math.round(performance.now() - started)),
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function inspectSqlTable(tableName: string, limit = 8): Promise<SqlExecutionResult> {
  const safeName = tableName.replace(/[^a-zA-Z0-9_]/g, '');
  return runSqlQuery(`SELECT * FROM ${safeName} LIMIT ${Math.max(1, Math.min(25, limit))};`);
}

function cellsEqual(
  expected: string | number | boolean | null,
  actual: string | number | boolean | null,
  floatTolerance = 0.01
): boolean {
  if (expected === null && actual === null) return true;
  if (expected === null || actual === null) return false;

  const expNum = typeof expected === 'number' ? expected : Number(expected);
  const actNum = typeof actual === 'number' ? actual : Number(actual);
  if (
    typeof expected !== 'boolean' &&
    typeof actual !== 'boolean' &&
    expected !== '' &&
    actual !== '' &&
    Number.isFinite(expNum) &&
    Number.isFinite(actNum)
  ) {
    return Math.abs(expNum - actNum) <= floatTolerance;
  }

  return String(expected).trim() === String(actual).trim();
}

function canonicalRowKey(row: (string | number | boolean | null)[]): string {
  return row
    .map((cell) => {
      if (cell === null) return '__NULL__';
      const n = typeof cell === 'number' ? cell : Number(cell);
      if (typeof cell !== 'boolean' && cell !== '' && Number.isFinite(n)) {
        return n.toFixed(2);
      }
      return String(cell).trim();
    })
    .join('\x1f');
}

export async function evaluateSqlSubmission(
  userSql: string,
  expectedQuery: string,
  orderMatters = false,
  dialect: SqlDialect = 'postgresql'
): Promise<SqlEvalResult> {
  const started = performance.now();
  const transpiled = transpileSqlForLocalEngine(userSql, dialect);
  const actual = await runSqlQuery(transpiled.sql);
  if (actual.error) {
    return {
      passed: false,
      engine: actual.engine,
      executionMode: transpiled.executionMode,
      appliedTransforms: transpiled.appliedTransforms,
      diagnosticHints: transpiled.warnings,
      runtimeMs: actual.runtimeMs,
      message: 'SQL execution error',
      expectedColumns: [],
      actualColumns: [],
      expectedRows: [],
      actualRows: [],
      mismatches: [],
      error: actual.error,
    };
  }

  const expected = await runSqlQuery(expectedQuery);
  if (expected.error) {
    return {
      passed: false,
      engine: actual.engine,
      runtimeMs: Math.max(1, Math.round(performance.now() - started)),
      message: `Reference query error: ${expected.error}`,
      expectedColumns: [],
      actualColumns: actual.columns,
      expectedRows: [],
      actualRows: actual.rows,
      mismatches: [],
      error: expected.error,
    };
  }

  const normExpCols = expected.columns.map((c) => c.trim().toLowerCase());
  const normActCols = actual.columns.map((c) => c.trim().toLowerCase());
  const colMismatch =
    normExpCols.length !== normActCols.length ||
    normExpCols.some((c, i) => c !== normActCols[i]);

  let expRows = expected.rows;
  let actRows = actual.rows;

  if (!orderMatters && !colMismatch) {
    expRows = [...expected.rows].sort((a, b) =>
      canonicalRowKey(a).localeCompare(canonicalRowKey(b))
    );
    actRows = [...actual.rows].sort((a, b) =>
      canonicalRowKey(a).localeCompare(canonicalRowKey(b))
    );
  }

  const mismatches: SqlDiffCell[] = [];
  const maxRows = Math.max(expRows.length, actRows.length);
  const maxCols = Math.max(expected.columns.length, actual.columns.length);

  if (!colMismatch) {
    for (let r = 0; r < maxRows && mismatches.length < 30; r++) {
      for (let c = 0; c < maxCols && mismatches.length < 30; c++) {
        const expVal = expRows[r]?.[c] ?? null;
        const actVal = actRows[r]?.[c] ?? null;
        if (!cellsEqual(expVal, actVal, 0.01)) {
          mismatches.push({
            row: r,
            col: c,
            columnName: expected.columns[c] ?? `col_${c}`,
            expected: expVal === null ? 'NULL' : String(expVal),
            actual: r >= actRows.length ? '(missing row)' : actVal === null ? 'NULL' : String(actVal),
          });
        }
      }
    }
  }

  const rowCountMismatch = expRows.length !== actRows.length;
  const passed = !colMismatch && !rowCountMismatch && mismatches.length === 0;

  let message = 'Accepted — exact column, row, and value match (0.01 float tolerance).';
  if (colMismatch) {
    message = `Column mismatch: expected [${expected.columns.join(', ')}], got [${actual.columns.join(', ')}].`;
  } else if (rowCountMismatch) {
    message = `Row count mismatch: expected ${expRows.length} rows, got ${actRows.length} rows.`;
  } else if (mismatches.length > 0) {
    message = `Wrong Answer: ${mismatches.length} cell difference(s) detected${orderMatters ? ' (order matters)' : ''}.`;
  }

  const diagnosticHints = passed
    ? transpiled.warnings
    : [
        ...transpiled.warnings,
        ...analyzeSqlFailureDiagnostics(
          userSql,
          expected.columns,
          actual.columns,
          expRows,
          actRows,
          mismatches,
          orderMatters
        ),
      ];

  return {
    passed,
    engine: actual.engine,
    executionMode: transpiled.executionMode,
    appliedTransforms: transpiled.appliedTransforms,
    diagnosticHints,
    runtimeMs: Math.max(1, Math.round(performance.now() - started)),
    message,
    expectedColumns: expected.columns,
    actualColumns: actual.columns,
    expectedRows: expRows,
    actualRows: actRows,
    mismatches,
  };
}

export async function runSqlWithSetup(
  sql: string,
  sqlSetup?: string
): Promise<SqlExecutionResult> {
  if (!sqlSetup || !sqlSetup.trim()) {
    return runSqlQuery(sql);
  }
  const started = performance.now();
  try {
    const trimmed = sql.trim();
    if (!trimmed) {
      return {
        engine: 'sql.js',
        columns: [],
        rows: [],
        runtimeMs: 0,
        error: 'SQL query is empty.',
      };
    }
    const SQL = await getSqlJsModule();
    const isolatedDb: SqlJsDatabase = new SQL.Database();
    isolatedDb.run(SQL_BOOTSTRAP_SCRIPT);
    isolatedDb.run(sqlSetup);
    const res = isolatedDb.exec(trimmed);
    isolatedDb.close();
    if (!res || res.length === 0) {
      return {
        engine: 'sql.js',
        columns: [],
        rows: [],
        runtimeMs: Math.max(1, Math.round(performance.now() - started)),
      };
    }
    const last = res[res.length - 1];
    return {
      engine: 'sql.js',
      columns: last.columns,
      rows: last.values.map((r) => r.map(normalizeCellValue)),
      runtimeMs: Math.max(1, Math.round(performance.now() - started)),
    };
  } catch (err) {
    return {
      engine: 'sql.js',
      columns: [],
      rows: [],
      runtimeMs: Math.max(1, Math.round(performance.now() - started)),
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function evaluateSqlAgainstCase(
  userSql: string,
  expectedQuery: string,
  orderMatters = false,
  sqlSetup?: string,
  dialect: SqlDialect = 'postgresql'
): Promise<SqlEvalResult> {
  if (!sqlSetup || !sqlSetup.trim()) {
    return evaluateSqlSubmission(userSql, expectedQuery, orderMatters, dialect);
  }
  const started = performance.now();
  const transpiled = transpileSqlForLocalEngine(userSql, dialect);
  const actual = await runSqlWithSetup(transpiled.sql, sqlSetup);
  if (actual.error) {
    return {
      passed: false,
      engine: actual.engine,
      executionMode: transpiled.executionMode,
      appliedTransforms: transpiled.appliedTransforms,
      diagnosticHints: transpiled.warnings,
      runtimeMs: actual.runtimeMs,
      message: 'SQL execution error',
      expectedColumns: [],
      actualColumns: [],
      expectedRows: [],
      actualRows: [],
      mismatches: [],
      error: actual.error,
    };
  }

  const expected = await runSqlWithSetup(expectedQuery, sqlSetup);
  if (expected.error) {
    return {
      passed: false,
      engine: actual.engine,
      runtimeMs: Math.max(1, Math.round(performance.now() - started)),
      message: `Reference query error: ${expected.error}`,
      expectedColumns: [],
      actualColumns: actual.columns,
      expectedRows: [],
      actualRows: actual.rows,
      mismatches: [],
      error: expected.error,
    };
  }

  const normExpCols = expected.columns.map((c) => c.trim().toLowerCase());
  const normActCols = actual.columns.map((c) => c.trim().toLowerCase());
  const colMismatch =
    normExpCols.length !== normActCols.length ||
    normExpCols.some((c, i) => c !== normActCols[i]);

  let expRows = expected.rows;
  let actRows = actual.rows;

  if (!orderMatters && !colMismatch) {
    expRows = [...expected.rows].sort((a, b) =>
      canonicalRowKey(a).localeCompare(canonicalRowKey(b))
    );
    actRows = [...actual.rows].sort((a, b) =>
      canonicalRowKey(a).localeCompare(canonicalRowKey(b))
    );
  }

  const mismatches: SqlDiffCell[] = [];
  const maxRows = Math.max(expRows.length, actRows.length);
  const maxCols = Math.max(expected.columns.length, actual.columns.length);

  if (!colMismatch) {
    for (let r = 0; r < maxRows && mismatches.length < 30; r++) {
      for (let c = 0; c < maxCols && mismatches.length < 30; c++) {
        const expVal = expRows[r]?.[c] ?? null;
        const actVal = actRows[r]?.[c] ?? null;
        if (!cellsEqual(expVal, actVal, 0.01)) {
          mismatches.push({
            row: r,
            col: c,
            columnName: expected.columns[c] ?? `col_${c}`,
            expected: expVal === null ? 'NULL' : String(expVal),
            actual: r >= actRows.length ? '(missing row)' : actVal === null ? 'NULL' : String(actVal),
          });
        }
      }
    }
  }

  const rowCountMismatch = expRows.length !== actRows.length;
  const passed = !colMismatch && !rowCountMismatch && mismatches.length === 0;

  let message = 'Accepted — exact column, row, and value match (0.01 float tolerance).';
  if (colMismatch) {
    message = `Column mismatch: expected [${expected.columns.join(', ')}], got [${actual.columns.join(', ')}].`;
  } else if (rowCountMismatch) {
    message = `Row count mismatch: expected ${expRows.length} rows, got ${actRows.length} rows.`;
  } else if (mismatches.length > 0) {
    message = `Wrong Answer: ${mismatches.length} cell difference(s) detected${orderMatters ? ' (order matters)' : ''}.`;
  }

  const diagnosticHints = passed
    ? transpiled.warnings
    : [
        ...transpiled.warnings,
        ...analyzeSqlFailureDiagnostics(
          userSql,
          expected.columns,
          actual.columns,
          expRows,
          actRows,
          mismatches,
          orderMatters
        ),
      ];

  return {
    passed,
    engine: actual.engine,
    executionMode: transpiled.executionMode,
    appliedTransforms: transpiled.appliedTransforms,
    diagnosticHints,
    runtimeMs: Math.max(1, Math.round(performance.now() - started)),
    message,
    expectedColumns: expected.columns,
    actualColumns: actual.columns,
    expectedRows: expRows,
    actualRows: actRows,
    mismatches,
  };
}

