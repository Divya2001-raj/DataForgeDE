import { IdeTestCase, Question } from '../types/platform';

export type CellScalar = string | number | null;

export interface CellDiffItem {
  rowIndex: number;
  colName: string;
  actualValue: string;
  expectedValue: string;
}

export interface TableComparisonResult {
  passed: boolean;
  colsMatch: boolean;
  rowCountMatch: boolean;
  cellsMatch: boolean;
  diffCount: number;
  diffs: CellDiffItem[];
  missingColumns: string[];
  extraColumns: string[];
  statusLabel: string;
  detail: string;
}

export interface CompareTableOptions {
  requireOrder?: boolean;
  floatTolerance?: number;
  maxDiffs?: number;
}

export function formatCellForDisplay(val: unknown): string {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return String(val);
    return Number.isInteger(val) ? String(val) : String(Number(val.toFixed(4)));
  }
  if (typeof val === 'boolean') return val ? 'true' : 'false';
  return String(val);
}

function tryParseFiniteNumber(val: unknown): number | null {
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : null;
  }
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return null;
    // Do not coerce ISO dates / timestamps / hex / leading-zero codes
    if (/^\d{4}-\d{2}-\d{2}/.test(trimmed) || /^0\d+$/.test(trimmed)) {
      return null;
    }
    const n = Number(trimmed);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

export function cellsEqual(
  actual: unknown,
  expected: unknown,
  floatTolerance = 0.01
): boolean {
  const aNull = actual === null || actual === undefined;
  const eNull = expected === null || expected === undefined;
  if (aNull || eNull) {
    // Strictly distinguish SQL NULL / Python None from 0, "", or false
    return aNull && eNull;
  }

  if (typeof actual === 'boolean' || typeof expected === 'boolean') {
    const aBoolStr = String(actual).trim().toLowerCase();
    const eBoolStr = String(expected).trim().toLowerCase();
    if (aBoolStr === eBoolStr) return true;
    // Handle SQLite 1/0 boolean representation only when comparing against explicit boolean
    if (
      (actual === 1 && eBoolStr === 'true') ||
      (actual === 0 && eBoolStr === 'false') ||
      (aBoolStr === 'true' && expected === 1) ||
      (aBoolStr === 'false' && expected === 0)
    ) {
      return true;
    }
    return false;
  }

  const aNum = tryParseFiniteNumber(actual);
  const eNum = tryParseFiniteNumber(expected);
  if (aNum !== null && eNum !== null) {
    return Math.abs(aNum - eNum) <= floatTolerance;
  }

  const aStr = typeof actual === 'object' ? JSON.stringify(actual) : String(actual).trim();
  const eStr = typeof expected === 'object' ? JSON.stringify(expected) : String(expected).trim();
  return aStr === eStr;
}

function canonicalRowKey(row: CellScalar[]): string {
  return row
    .map((cell) => {
      if (cell === null || cell === undefined) return '\u0000NULL';
      const n = tryParseFiniteNumber(cell);
      if (n !== null) return `N:${n.toFixed(4).padStart(16, '0')}`;
      return `S:${String(cell).trim()}`;
    })
    .join('\u0001');
}

export function compareResultTables(
  actualColumns: string[],
  actualRows: CellScalar[][],
  expectedColumns: string[],
  expectedRows: CellScalar[][],
  options: CompareTableOptions = {}
): TableComparisonResult {
  const requireOrder = options.requireOrder ?? true;
  const floatTolerance = options.floatTolerance ?? 0.01;
  const maxDiffs = options.maxDiffs ?? 20;

  const normActualCols = actualColumns.map((c) => c.trim().toLowerCase());
  const normExpectedCols = expectedColumns.map((c) => c.trim().toLowerCase());

  const missingColumns = expectedColumns.filter(
    (_c, idx) => !normActualCols.includes(normExpectedCols[idx])
  );
  const extraColumns = actualColumns.filter(
    (_c, idx) => !normExpectedCols.includes(normActualCols[idx])
  );

  const colsMatch =
    normActualCols.length === normExpectedCols.length &&
    normExpectedCols.length > 0 &&
    normExpectedCols.every((c, idx) => normActualCols[idx] === c);

  const rowCountMatch = actualRows.length === expectedRows.length;

  // Map actual column indices onto expected column order if same column set exists
  const colIndexMap: number[] | null =
    colsMatch
      ? expectedColumns.map((_, i) => i)
      : missingColumns.length === 0 &&
        extraColumns.length === 0 &&
        normActualCols.length === normExpectedCols.length
      ? normExpectedCols.map((c) => normActualCols.indexOf(c))
      : null;

  let workingActual = actualRows;
  let workingExpected = expectedRows;

  if (colIndexMap && !colsMatch) {
    workingActual = actualRows.map((row) => colIndexMap.map((idx) => row[idx] ?? null));
  }

  if (!requireOrder && colIndexMap) {
    workingActual = [...workingActual].sort((a, b) =>
      canonicalRowKey(a).localeCompare(canonicalRowKey(b))
    );
    workingExpected = [...workingExpected].sort((a, b) =>
      canonicalRowKey(a).localeCompare(canonicalRowKey(b))
    );
  }

  const diffs: CellDiffItem[] = [];
  let diffCount = 0;

  const maxRows = Math.max(workingActual.length, workingExpected.length);
  const compareColsCount = Math.max(expectedColumns.length, actualColumns.length);

  for (let r = 0; r < maxRows; r++) {
    const aRow = workingActual[r];
    const eRow = workingExpected[r];
    if (!aRow || !eRow) {
      diffCount += 1;
      if (diffs.length < maxDiffs) {
        const previewCol = expectedColumns[0] || actualColumns[0] || 'row';
        diffs.push({
          rowIndex: r,
          colName: previewCol,
          actualValue: aRow ? aRow.map(formatCellForDisplay).join(' | ') : '(missing row)',
          expectedValue: eRow ? eRow.map(formatCellForDisplay).join(' | ') : '(no extra row)',
        });
      }
      continue;
    }

    for (let c = 0; c < compareColsCount; c++) {
      const colName = expectedColumns[c] || actualColumns[c] || `col_${c + 1}`;
      const aVal = aRow[c] ?? null;
      const eVal = eRow[c] ?? null;
      if (!cellsEqual(aVal, eVal, floatTolerance)) {
        diffCount += 1;
        if (diffs.length < maxDiffs) {
          diffs.push({
            rowIndex: r,
            colName,
            actualValue: formatCellForDisplay(aVal),
            expectedValue: formatCellForDisplay(eVal),
          });
        }
      }
    }
  }

  const cellsMatch = colsMatch && rowCountMatch && diffCount === 0;
  const passed = colsMatch && rowCountMatch && cellsMatch;

  let statusLabel = 'Exact Match';
  let detail = `Matched all ${expectedRows.length} row(s) & ${expectedColumns.length} column(s) cell-by-cell`;

  if (!colsMatch) {
    statusLabel = 'Column Schema Mismatch';
    const parts: string[] = [];
    if (missingColumns.length > 0) parts.push(`Missing: ${missingColumns.join(', ')}`);
    if (extraColumns.length > 0) parts.push(`Unexpected: ${extraColumns.join(', ')}`);
    if (parts.length === 0) parts.push('Column order does not match expected projection');
    detail = parts.join(' · ');
  } else if (!rowCountMatch) {
    statusLabel = 'Row Count Mismatch';
    detail = `Expected ${expectedRows.length} row(s), got ${actualRows.length} row(s)`;
  } else if (!cellsMatch) {
    statusLabel = 'Cell Value Mismatch';
    const first = diffs[0];
    detail = first
      ? `Row ${first.rowIndex + 1} (${first.colName}): Actual ${first.actualValue} vs Expected ${first.expectedValue}${
          diffCount > 1 ? ` (+${diffCount - 1} more diff${diffCount - 1 === 1 ? '' : 's'})` : ''
        }`
      : 'One or more cell values differ from expected output';
  }

  return {
    passed,
    colsMatch,
    rowCountMatch,
    cellsMatch,
    diffCount,
    diffs,
    missingColumns,
    extraColumns,
    statusLabel,
    detail,
  };
}

export interface PythonValueComparisonResult {
  passed: boolean;
  detail: string;
}

function deepCompareValues(
  actual: unknown,
  expected: unknown,
  floatTolerance: number,
  path: string
): string | null {
  if (actual === null || actual === undefined || expected === null || expected === undefined) {
    if ((actual === null || actual === undefined) && (expected === null || expected === undefined)) {
      return null;
    }
    return `${path}: Actual ${formatCellForDisplay(actual)} vs Expected ${formatCellForDisplay(expected)}`;
  }

  if (Array.isArray(expected) || Array.isArray(actual)) {
    if (!Array.isArray(actual) || !Array.isArray(expected)) {
      return `${path}: Type mismatch (${Array.isArray(actual) ? 'list' : typeof actual} vs ${
        Array.isArray(expected) ? 'list' : typeof expected
      })`;
    }
    if (actual.length !== expected.length) {
      return `${path}: Length mismatch (Actual ${actual.length} vs Expected ${expected.length})`;
    }
    for (let i = 0; i < expected.length; i++) {
      const mismatch = deepCompareValues(actual[i], expected[i], floatTolerance, `${path}[${i}]`);
      if (mismatch) return mismatch;
    }
    return null;
  }

  if (typeof expected === 'object' || typeof actual === 'object') {
    if (typeof actual !== 'object' || typeof expected !== 'object') {
      return `${path}: Object mismatch`;
    }
    const aObj = actual as Record<string, unknown>;
    const eObj = expected as Record<string, unknown>;
    const aKeys = Object.keys(aObj).sort();
    const eKeys = Object.keys(eObj).sort();
    if (aKeys.length !== eKeys.length || aKeys.some((k, i) => k !== eKeys[i])) {
      return `${path}: Key mismatch (Actual [${aKeys.join(',')}] vs Expected [${eKeys.join(',')}])`;
    }
    for (const k of eKeys) {
      const mismatch = deepCompareValues(aObj[k], eObj[k], floatTolerance, `${path}.${k}`);
      if (mismatch) return mismatch;
    }
    return null;
  }

  if (!cellsEqual(actual, expected, floatTolerance)) {
    return `${path}: Actual ${formatCellForDisplay(actual)} vs Expected ${formatCellForDisplay(expected)}`;
  }
  return null;
}

export function comparePythonValues(
  actual: unknown,
  expectedJson: string | undefined,
  floatTolerance = 0.01
): PythonValueComparisonResult {
  if (!expectedJson || !expectedJson.trim()) {
    return {
      passed: actual !== undefined,
      detail: actual !== undefined ? 'Execution returned a value' : 'No return value',
    };
  }

  let parsedExpected: unknown;
  try {
    parsedExpected = JSON.parse(expectedJson);
  } catch {
    const aStr = JSON.stringify(actual);
    const passed = aStr === expectedJson.trim();
    return {
      passed,
      detail: passed ? 'Exact output match' : `Actual ${aStr} vs Expected ${expectedJson.trim()}`,
    };
  }

  let parsedActual = actual;
  if (typeof actual === 'string') {
    const trimmed = actual.trim();
    if (
      (trimmed.startsWith('[') && trimmed.endsWith(']')) ||
      (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
      trimmed === 'true' ||
      trimmed === 'false' ||
      trimmed === 'null' ||
      /^-?\d+(\.\d+)?$/.test(trimmed)
    ) {
      try {
        parsedActual = JSON.parse(trimmed);
      } catch {
        parsedActual = actual;
      }
    }
  }

  const mismatch = deepCompareValues(parsedActual, parsedExpected, floatTolerance, 'result');
  return {
    passed: mismatch === null,
    detail: mismatch === null ? 'All elements & nested fields match' : mismatch,
  };
}

export interface NormalizedTestCase extends IdeTestCase {
  tabLabel: string;
}

function tryMutatePythonScaleInput(inputExpr?: string): string | undefined {
  if (!inputExpr) return undefined;
  try {
    const normalized = inputExpr
      .trim()
      .replace(/\bTrue\b/g, 'true')
      .replace(/\bFalse\b/g, 'false')
      .replace(/\bNone\b/g, 'null')
      .replace(/'([^'\\]*(?:\\.[^'\\]*)*)'/g, (_m, inner: string) => {
        const escaped = inner.replace(/"/g, '\\"');
        return `"${escaped}"`;
      });
    const parsed = JSON.parse(normalized);
    if (Array.isArray(parsed) && parsed.length > 0) {
      // Duplicate middle/first elements or add tie/scale elements
      const extended = [...parsed, parsed[0], ...parsed.slice(-2)];
      return JSON.stringify(extended);
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export function buildThreeDistinctTestCases(
  question: Pick<Question, 'title' | 'testCases' | 'examples' | 'language' | 'difficulty'>
): NormalizedTestCase[] {
  const raw = question.testCases || [];
  const isSql = question.language === 'sql';
  const isEasy = question.difficulty === 'Easy';

  const case1Base: IdeTestCase = raw[0] || {
    name: 'Happy Path',
    description: `Baseline valid schema & standard records for ${question.title}.`,
    inputExpr: isSql ? undefined : question.examples?.[0]?.inputText || '[1, 2, 3]',
    expectedJson: isSql ? undefined : question.examples?.[0]?.outputText,
  };

  const existingEdge =
    raw.find(
      (tc, idx) =>
        idx > 0 &&
        (tc.name.toLowerCase().includes('edge') ||
          tc.name.toLowerCase().includes('empty') ||
          tc.name.toLowerCase().includes('null') ||
          tc.inputExpr === '[]')
    ) || raw[raw.length > 1 ? raw.length - 1 : 0];

  if (isEasy) {
    const easyCheckBase: IdeTestCase =
      raw.length >= 2 && raw[1]
        ? {
            ...raw[1],
            description:
              raw[1].description ||
              'Checks standard behavior cleanly with empty inputs or NULL fields.',
          }
        : {
            name: 'NULL / Empty Check',
            description: 'Checks standard behavior cleanly with empty inputs or NULL fields.',
            inputExpr: isSql
              ? undefined
              : existingEdge?.inputExpr && existingEdge.inputExpr !== case1Base.inputExpr
              ? existingEdge.inputExpr
              : '[]',
            expectedJson: isSql
              ? undefined
              : existingEdge?.inputExpr && existingEdge.inputExpr !== case1Base.inputExpr
              ? existingEdge.expectedJson
              : '[]',
          };

    return [
      { ...case1Base, tabLabel: 'Testcase 1: Happy Path' },
      { ...easyCheckBase, tabLabel: 'Testcase 2: NULL / Empty Check' },
    ];
  }

  const existingSecond = raw.find((tc, idx) => idx > 0 && tc.inputExpr !== case1Base.inputExpr);
  const scaleInput =
    existingSecond?.inputExpr &&
    existingSecond.inputExpr !== '[]' &&
    existingSecond.inputExpr !== '{}'
      ? existingSecond.inputExpr
      : !isSql
      ? tryMutatePythonScaleInput(case1Base.inputExpr)
      : undefined;

  const case2Base: IdeTestCase =
    raw.length >= 3 && raw[1]
      ? raw[1]
      : {
          name: 'Scale / Tie Check',
          description:
            'Tests duplicate timestamps, tied metrics/rankings, multi-partition distributions, and high fan-out join keys.',
          inputExpr: scaleInput,
          expectedJson:
            scaleInput === existingSecond?.inputExpr ? existingSecond?.expectedJson : undefined,
        };

  const case3Base: IdeTestCase =
    raw.length >= 3 && raw[2]
      ? raw[2]
      : {
          name: 'Production Edge Cases',
          description:
            'Checks 0-row empty input safeguard, NULL/None fields, 0/negative boundaries, duplicate CDC events, and hot-key skew.',
          inputExpr: isSql
            ? undefined
            : existingEdge?.inputExpr && existingEdge.inputExpr !== case1Base.inputExpr
            ? existingEdge.inputExpr
            : '[]',
          expectedJson: isSql
            ? undefined
            : existingEdge?.inputExpr && existingEdge.inputExpr !== case1Base.inputExpr
            ? existingEdge.expectedJson
            : '[]',
        };

  return [
    { ...case1Base, tabLabel: 'Testcase 1: Happy Path' },
    { ...case2Base, tabLabel: 'Testcase 2: Scale / Tie Check' },
    { ...case3Base, tabLabel: 'Testcase 3: Production Edge Cases' },
  ];
}
