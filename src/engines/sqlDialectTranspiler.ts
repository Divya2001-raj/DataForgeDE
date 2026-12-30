import { Problem, SqlDialect, SqlDialectConfig, SqlDiffCell } from '../data/types';

export interface TranspileResult {
  sql: string;
  executionMode: 'executed' | 'shim-adapted' | 'syntax-checked';
  appliedTransforms: string[];
  warnings: string[];
}

export const SQL_DIALECT_LABELS: Record<SqlDialect, string> = {
  mysql: 'MySQL',
  postgresql: 'PostgreSQL',
  snowflake: 'Snowflake',
};

const DIALECT_STORAGE_PREFIX = 'practice_dialect_';

export function loadProblemDialect(problemId: string, fallback: SqlDialect = 'postgresql'): SqlDialect {
  if (typeof window === 'undefined') return fallback;
  try {
    const val = window.localStorage.getItem(`${DIALECT_STORAGE_PREFIX}${problemId}`);
    if (val === 'mysql' || val === 'postgresql' || val === 'snowflake') return val;
  } catch {
    // ignore storage errors
  }
  return fallback;
}

export function saveProblemDialect(problemId: string, dialect: SqlDialect): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${DIALECT_STORAGE_PREFIX}${problemId}`, dialect);
  } catch {
    // ignore storage errors
  }
}

/**
 * Rewrites Snowflake QUALIFY clauses into a portable CTE + outer WHERE filter
 * so sql.js / SQLite can execute QUALIFY queries locally.
 */
function rewriteQualifyToCte(sql: string): { sql: string; applied: boolean } {
  const trimmed = sql.trim();
  const hasTrailingSemi = trimmed.endsWith(';');
  const body = hasTrailingSemi ? trimmed.slice(0, -1).trim() : trimmed;

  // Match final top-level QUALIFY ... (optional ORDER BY / LIMIT after it)
  const qualifyMatch = /\bQUALIFY\b\s+([\s\S]+?)(?=\s+\b(?:ORDER\s+BY|LIMIT)\b|$)/i.exec(body);
  if (!qualifyMatch || qualifyMatch.index === undefined) {
    return { sql, applied: false };
  }

  const beforeQualify = body.slice(0, qualifyMatch.index).trim();
  const qualifyPredicate = qualifyMatch[1].trim();
  const afterQualify = body.slice(qualifyMatch.index + qualifyMatch[0].length).trim();

  // Common pattern: QUALIFY ROW_NUMBER() OVER (...) = 1  (or RANK / DENSE_RANK)
  const winMatch = /\b(ROW_NUMBER|RANK|DENSE_RANK)\s*\(\s*\)\s*OVER\s*\(([\s\S]*?)\)\s*(=|<=|>=|<|>)\s*(\d+)/i.exec(
    qualifyPredicate
  );
  if (winMatch) {
    const fn = winMatch[1];
    const overSpec = winMatch[2];
    const op = winMatch[3];
    const num = winMatch[4];
    const alias = '__practice_qualify_rn';
    const injectedSelect = beforeQualify.replace(
      /\bSELECT\b(\s+DISTINCT\b)?/i,
      (m) => `${m} ${fn}() OVER (${overSpec}) AS ${alias},`
    );
    // Fix accidental trailing comma if SELECT was followed directly by alias
    const cleanInner = injectedSelect.replace(/,\s+FROM\b/i, ' FROM');
    const rewritten = `SELECT * FROM (${cleanInner}) AS __q WHERE ${alias} ${op} ${num}${afterQualify ? ` ${afterQualify}` : ''}${hasTrailingSemi ? ';' : ''}`;
    return { sql: rewritten, applied: true };
  }

  // Fallback: wrap inner query assuming referenced alias exists in SELECT list
  const rewritten = `SELECT * FROM (${beforeQualify}) AS __q WHERE ${qualifyPredicate}${afterQualify ? ` ${afterQualify}` : ''}${hasTrailingSemi ? ';' : ''}`;
  return { sql: rewritten, applied: true };
}

/**
 * Local transpiler/shim normalizing MySQL, PostgreSQL, and Snowflake syntax
 * into SQLite/sql.js-compatible SQL while preserving dbt {{ ref("...") }} notes.
 */
export function transpileSqlForLocalEngine(rawSql: string, dialect: SqlDialect): TranspileResult {
  let sql = rawSql;
  const appliedTransforms: string[] = [];
  const warnings: string[] = [];

  // Preserve dbt {{ ref("...") }} awareness without silently corrupting queries
  const dbtRefMatch = sql.match(/\{\{\s*ref\s*\(\s*['"]([^'"]+)['"]\s*\)\s*\}\}/gi);
  if (dbtRefMatch && dbtRefMatch.length > 0) {
    warnings.push(
      `dbt macro detected (${dbtRefMatch.join(', ')}): display-only macro mapped to bare table name for local validation.`
    );
    sql = sql.replace(/\{\{\s*ref\s*\(\s*['"]([^'"]+)['"]\s*\)\s*\}\}/gi, '$1');
    appliedTransforms.push('dbt {{ ref() }} -> table identifier');
  }

  // QUALIFY -> CTE/subquery rewrite
  if (/\bQUALIFY\b/i.test(sql)) {
    const res = rewriteQualifyToCte(sql);
    if (res.applied) {
      sql = res.sql;
      appliedTransforms.push('QUALIFY -> wrapped subquery filter');
    }
  }

  // TRY_TO_DATE(x) / TO_DATE(x) -> DATE(x)
  if (/\bTRY_TO_DATE\s*\(/i.test(sql)) {
    sql = sql.replace(/\bTRY_TO_DATE\s*\(\s*([^,)]+)(?:\s*,\s*[^)]+)?\)/gi, 'DATE($1)');
    appliedTransforms.push('TRY_TO_DATE() -> DATE()');
  }
  if (/\bTO_DATE\s*\(/i.test(sql)) {
    sql = sql.replace(/\bTO_DATE\s*\(\s*([^,)]+)(?:\s*,\s*[^)]+)?\)/gi, 'DATE($1)');
    appliedTransforms.push('TO_DATE() -> DATE()');
  }

  // TRY_CAST(x AS t) -> CAST(x AS t)
  if (/\bTRY_CAST\s*\(/i.test(sql)) {
    sql = sql.replace(/\bTRY_CAST\s*\(/gi, 'CAST(');
    appliedTransforms.push('TRY_CAST() -> CAST()');
  }

  // DAYOFWEEK(x) -> 1 (Sunday) .. 7 (Saturday)
  if (/\bDAYOFWEEK\s*\(/i.test(sql)) {
    sql = sql.replace(
      /\bDAYOFWEEK\s*\(([^)]+)\)/gi,
      "(CAST(strftime('%w', $1) AS INTEGER) + 1)"
    );
    appliedTransforms.push("DAYOFWEEK() -> strftime('%w') + 1");
  }

  // STRING_AGG(expr, sep) -> GROUP_CONCAT(expr, sep)
  if (/\bSTRING_AGG\s*\(/i.test(sql)) {
    sql = sql.replace(/\bSTRING_AGG\s*\(/gi, 'GROUP_CONCAT(');
    appliedTransforms.push('STRING_AGG() -> GROUP_CONCAT()');
  }

  // LISTAGG(expr, sep) WITHIN GROUP (ORDER BY ...) -> GROUP_CONCAT(expr, sep)
  if (/\bLISTAGG\s*\(/i.test(sql)) {
    sql = sql.replace(
      /\bLISTAGG\s*\(\s*([^,)]+)\s*,\s*([^)]+)\s*\)(?:\s+WITHIN\s+GROUP\s*\(\s*ORDER\s+BY\s+[^)]+\))?/gi,
      'GROUP_CONCAT($1, $2)'
    );
    appliedTransforms.push('LISTAGG() -> GROUP_CONCAT()');
  }

  // GROUP_CONCAT(expr SEPARATOR sep) -> GROUP_CONCAT(expr, sep)
  if (/\bGROUP_CONCAT\s*\([^)]*\bSEPARATOR\b/i.test(sql)) {
    sql = sql.replace(
      /\bGROUP_CONCAT\s*\(\s*(DISTINCT\s+)?([^)]+?)\s+SEPARATOR\s+('(?:[^']|'')*')\s*\)/gi,
      (_m, dist, expr, sep) => `GROUP_CONCAT(${dist ?? ''}${expr.trim()}, ${sep})`
    );
    appliedTransforms.push('GROUP_CONCAT(... SEPARATOR ...) -> SQLite GROUP_CONCAT(expr, sep)');
  }

  // NVL / IFNULL -> COALESCE
  if (/\bNVL\s*\(/i.test(sql)) {
    sql = sql.replace(/\bNVL\s*\(/gi, 'COALESCE(');
    appliedTransforms.push('NVL() -> COALESCE()');
  }
  if (/\bIFNULL\s*\(/i.test(sql)) {
    sql = sql.replace(/\bIFNULL\s*\(/gi, 'COALESCE(');
    appliedTransforms.push('IFNULL() -> COALESCE()');
  }

  // IFF(cond, a, b) -> CASE WHEN cond THEN a ELSE b END
  if (/\bIFF\s*\(/i.test(sql)) {
    sql = sql.replace(
      /\bIFF\s*\(\s*([^,]+),\s*([^,]+),\s*([^)]+)\s*\)/gi,
      'CASE WHEN $1 THEN $2 ELSE $3 END'
    );
    appliedTransforms.push('IFF() -> CASE WHEN');
  }

  // ILIKE -> LIKE (SQLite LIKE is case-insensitive for ASCII)
  if (/\bILIKE\b/i.test(sql)) {
    sql = sql.replace(/\bILIKE\b/gi, 'LIKE');
    appliedTransforms.push('ILIKE -> LIKE (ASCII case-insensitive)');
  }

  // Postgres / Snowflake :: cast syntax
  if (/::\s*(TIMESTAMP_NTZ|TIMESTAMP_LTZ|TIMESTAMP_TZ|TIMESTAMP|TIMESTAMPTZ)\b/i.test(sql)) {
    sql = sql.replace(/::\s*(TIMESTAMP_NTZ|TIMESTAMP_LTZ|TIMESTAMP_TZ|TIMESTAMP|TIMESTAMPTZ)\b/gi, '');
    appliedTransforms.push('::TIMESTAMP_NTZ/TIMESTAMP cast normalized');
  }
  if (/::\s*DATE\b/i.test(sql)) {
    sql = sql.replace(/([a-zA-Z0-9_.'")]+)::\s*DATE\b/gi, 'DATE($1)');
    appliedTransforms.push('::DATE -> DATE(...)');
  }
  if (/::\s*(VARCHAR|TEXT|STRING)\b/i.test(sql)) {
    sql = sql.replace(/([a-zA-Z0-9_.'")]+)::\s*(VARCHAR|TEXT|STRING)\b/gi, 'CAST($1 AS TEXT)');
    appliedTransforms.push('::VARCHAR/TEXT -> CAST AS TEXT');
  }
  if (/::\s*(INT|INTEGER|BIGINT)\b/i.test(sql)) {
    sql = sql.replace(/([a-zA-Z0-9_.'")]+)::\s*(INT|INTEGER|BIGINT)\b/gi, 'CAST($1 AS INTEGER)');
    appliedTransforms.push('::INT -> CAST AS INTEGER');
  }
  if (/::\s*(FLOAT|DOUBLE|DECIMAL|NUMERIC|NUMBER(?:\s*\([^)]*\))?)\b/i.test(sql)) {
    sql = sql.replace(
      /([a-zA-Z0-9_.'")]+)::\s*(FLOAT|DOUBLE|DECIMAL|NUMERIC|NUMBER(?:\s*\([^)]*\))?)\b/gi,
      'CAST($1 AS REAL)'
    );
    appliedTransforms.push('::NUMBER/DECIMAL/FLOAT -> CAST AS REAL');
  }

  // Preserve NULLS LAST / NULLS FIRST note if present (SQLite 3.30+ supports it directly)
  if (/\bNULLS\s+(LAST|FIRST)\b/i.test(sql)) {
    appliedTransforms.push('NULLS LAST/FIRST executed natively');
  }

  // Snowflake-only constructs that cannot be executed locally in full
  const syntaxOnlyMatch = /\b(FLATTEN\s*\(|LATERAL\s+FLATTEN|PARSE_JSON\s*\(|COPY\s+INTO|MERGE\s+INTO\s+\w+\s+USING|CREATE\s+STREAM|CREATE\s+TASK)\b/i.test(
    rawSql
  );

  const executionMode: TranspileResult['executionMode'] = syntaxOnlyMatch
    ? 'syntax-checked'
    : appliedTransforms.length > 0
    ? 'shim-adapted'
    : 'executed';

  if (dialect === 'snowflake' && executionMode === 'executed') {
    // Still safe to report directly executed when query uses ANSI SQL
  }
  if (syntaxOnlyMatch) {
    warnings.push(
      `Warehouse-specific construct detected for ${SQL_DIALECT_LABELS[dialect]}; syntax-checked locally (rewrite with ANSI SQL/CTEs to execute full diff).`
    );
  }

  return { sql, executionMode, appliedTransforms, warnings };
}

/**
 * Generates clean, problem-specific multi-dialect configurations (MySQL, PostgreSQL, Snowflake)
 * WITHOUT pre-filling solutions.
 */
export function buildDialectConfigsForSqlProblem(p: Problem): {
  defaultDialect: SqlDialect;
  dialects: Record<SqlDialect, SqlDialectConfig>;
} {
  const isSnowflakeOrigin = p.prepareSection === 'Snowflake' || p.id.startsWith('DE-SF');
  const tables = p.sqlTables && p.sqlTables.length > 0 ? p.sqlTables : p.datasets?.map((d) => d.name) ?? ['data_table'];
  const primaryTable = tables[0];
  const expectedCols = p.testCases?.[0]?.expectedColumns ?? [];
  const colHint = expectedCols.length > 0 ? `-- Expected columns: ${expectedCols.join(', ')}\n` : '';
  const hasDbtNote = Boolean(p.displayNote && p.displayNote.includes('ref('));
  const dbtHint = hasDbtNote ? `-- dbt ref note: ${p.displayNote}\n` : '';
  const hasOrder = Boolean(p.sqlOrderMatters || /rank|order|top|cumul|moving|streak|last|first|latest/i.test(p.title + ' ' + p.prompt));
  const hasStringAgg = /concat|split|merge|address|comma|list|group_concat|string_agg/i.test(p.title + ' ' + p.prompt);
  const hasDate = /date|day|month|year|weekend|yoy|rolling|window|streak|overlap|time/i.test(p.title + ' ' + p.prompt);

  const defaultDialect: SqlDialect = isSnowflakeOrigin ? 'snowflake' : 'postgresql';

  const mysqlStarter = [
    `-- Dialect: MySQL 8.0 (executed directly / shim-adapted locally)`,
    `-- Available tables: ${tables.join(', ')}`,
    colHint.trimEnd(),
    dbtHint.trimEnd(),
    `SELECT`,
    `  -- write your MySQL query (avoid pre-filled solution)`,
    `FROM ${primaryTable}`,
    `;`,
  ]
    .filter(Boolean)
    .join('\n');

  const pgStarter = [
    `-- Dialect: PostgreSQL 16 (executed directly / shim-adapted locally)`,
    `-- Available tables: ${tables.join(', ')}`,
    colHint.trimEnd(),
    dbtHint.trimEnd(),
    `SELECT`,
    `  -- write your PostgreSQL query`,
    `FROM ${primaryTable}`,
    `;`,
  ]
    .filter(Boolean)
    .join('\n');

  const sfStarter = [
    `-- Dialect: Snowflake SQL (local transpiler shim supports QUALIFY, TRY_TO_DATE, LISTAGG, DAYOFWEEK, ::casts)`,
    `-- Available tables: ${tables.join(', ')}`,
    colHint.trimEnd(),
    dbtHint.trimEnd(),
    `SELECT`,
    `  -- write your Snowflake query`,
    `FROM ${primaryTable}`,
    `;`,
  ]
    .filter(Boolean)
    .join('\n');

  const mysqlNotes = [
    hasStringAgg
      ? "Use GROUP_CONCAT(col SEPARATOR ', ') in MySQL (shim adapts to local SQLite)."
      : 'MySQL uses backticks for identifiers and IFNULL(a, b) / COALESCE(a, b).',
    hasDate
      ? 'Use DATE_FORMAT / DATEDIFF / DAYOFWEEK (1=Sun..7=Sat) carefully for boundary dates.'
      : 'MySQL sorts NULLs first in ASC and last in DESC by default (no native NULLS LAST keyword).',
  ];

  const pgNotes = [
    hasStringAgg
      ? "Use STRING_AGG(col, ', ' ORDER BY col) in PostgreSQL (shim adapts to GROUP_CONCAT)."
      : 'PostgreSQL supports strict ::type casts, ILIKE, and full ANSI CTEs.',
    hasOrder
      ? 'PostgreSQL supports explicit NULLS LAST / NULLS FIRST in ORDER BY.'
      : 'Use COALESCE() and NULLIF(denom, 0) to guard NULL division and aggregates.',
  ];

  const sfNotes = [
    'Snowflake supports QUALIFY directly on window functions — the local shim rewrites QUALIFY into a subquery filter.',
    hasDate
      ? 'TRY_TO_DATE, DAYOFWEEK, and ::TIMESTAMP_NTZ casts are normalized automatically by the local shim.'
      : hasStringAgg
      ? "LISTAGG(col, ', ') WITHIN GROUP (ORDER BY col) is mapped to GROUP_CONCAT locally."
      : 'Use uppercase-safe aliases or lowercase output matching expected column names.',
  ];

  return {
    defaultDialect,
    dialects: {
      mysql: {
        starterCode: mysqlStarter,
        syntaxNotes: mysqlNotes,
        extraConstraints: [
          'MySQL string comparisons may be case-insensitive depending on collation; match exact casing for portable output.',
        ],
        executionMode: hasStringAgg ? 'shim-adapted' : 'executed',
      },
      postgresql: {
        starterCode: pgStarter,
        syntaxNotes: pgNotes,
        extraConstraints: [
          'PostgreSQL enforces strict GROUP BY and typed division (cast to NUMERIC/FLOAT before dividing integers).',
        ],
        executionMode: hasStringAgg ? 'shim-adapted' : 'executed',
      },
      snowflake: {
        starterCode: sfStarter,
        syntaxNotes: sfNotes,
        extraConstraints: [
          'Snowflake QUALIFY, LISTAGG, TRY_TO_DATE, DAYOFWEEK, and ::TIMESTAMP_NTZ are shim-adapted for offline execution.',
        ],
        executionMode: isSnowflakeOrigin ? 'shim-adapted' : 'executed',
      },
    },
  };
}

/**
 * Diff-first failure diagnostics for SQL evaluation results.
 */
export function analyzeSqlFailureDiagnostics(
  userSql: string,
  expectedColumns: string[],
  actualColumns: string[],
  expectedRows: (string | number | boolean | null)[][],
  actualRows: (string | number | boolean | null)[][],
  mismatches: SqlDiffCell[],
  orderSensitive: boolean
): string[] {
  const tips: string[] = [];

  // Column name / casing mismatch
  if (expectedColumns.length !== actualColumns.length) {
    tips.push(
      `Column count mismatch: expected ${expectedColumns.length} column(s) [${expectedColumns.join(', ')}] vs ${actualColumns.length} returned.`
    );
  } else {
    const aliasDiffs = expectedColumns.filter(
      (c, i) => (actualColumns[i] ?? '').trim().toLowerCase() !== c.trim().toLowerCase()
    );
    if (aliasDiffs.length > 0) {
      tips.push(`Check column aliases — mismatched header(s): ${aliasDiffs.join(', ')}.`);
    }
  }

  // Float rounding error
  const hasRoundingDiff = mismatches.some((m) => {
    const e = Number(m.expected);
    const a = Number(m.actual);
    return Number.isFinite(e) && Number.isFinite(a) && Math.abs(e - a) > 0.01 && Math.abs(e - a) <= 0.5;
  });
  if (hasRoundingDiff) {
    tips.push('Float rounding error detected (delta between 0.01 and 0.5) — check integer division vs ROUND(..., 2) / CAST AS REAL.');
  }

  // Case-sensitive string mismatch
  const hasCaseMismatch = mismatches.some(
    (m) =>
      m.expected !== 'NULL' &&
      m.actual !== 'NULL' &&
      m.expected.toLowerCase() === m.actual.toLowerCase() &&
      m.expected !== m.actual
  );
  if (hasCaseMismatch) {
    tips.push('Case-sensitive filter/value mismatch detected — strings match ignoring case but differ in capitalization.');
  }

  // NULL in PARTITION BY / GROUP BY or unexpected NULL cell
  const hasNullDiff = mismatches.some((m) => m.expected === 'NULL' || m.actual === 'NULL');
  if (hasNullDiff) {
    const mentionsPartitionOrGroup = /\b(PARTITION\s+BY|GROUP\s+BY)\b/i.test(userSql);
    tips.push(
      mentionsPartitionOrGroup
        ? 'NULL handling mismatch inside PARTITION BY / GROUP BY — consider COALESCE() or explicit WHERE col IS NOT NULL filtering.'
        : 'NULL value mismatch detected — verify LEFT JOIN vs INNER JOIN and COALESCE() fallbacks.'
    );
  }

  // ORDER BY tie-breaker mismatch (same row multiset, wrong order)
  if (orderSensitive && expectedRows.length === actualRows.length && mismatches.length > 0) {
    const keyOf = (r: (string | number | boolean | null)[]) =>
      r.map((v) => (v === null ? '__NULL__' : String(v).trim())).join('|');
    const expSorted = [...expectedRows].map(keyOf).sort();
    const actSorted = [...actualRows].map(keyOf).sort();
    if (expSorted.every((k, i) => k === actSorted[i])) {
      tips.push('ORDER BY tie-breaker difference — your row values match, only row ordering differs.');
    }
  }

  // Missing WHERE / duplicate rows (row count > expected)
  if (actualRows.length > expectedRows.length && expectedRows.length > 0) {
    tips.push(
      `Fan-out or missing filter suspected: got ${actualRows.length} rows vs ${expectedRows.length} expected (check JOIN grain or DISTINCT).`
    );
  }

  return tips;
}
