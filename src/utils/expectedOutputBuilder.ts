import { Question } from '../types/platform';
import { getProblemStudySession } from '../data/problemStudySessions';
import { ExtractedTablePreview } from './datasetPreviewExtractor';

export interface PreviewTableData {
  tableName: string;
  columns: string[];
  rows: Array<Array<string | number | null>>;
  sourceNote?: string;
}

export interface SolvedQuestionIOPreview {
  inputTables: PreviewTableData[];
  inputFallbackText?: string;
  expectedOutputTable: PreviewTableData | null;
  expectedOutputText?: string;
  explanation?: string;
}

function tryParsePythonLiteral(raw?: string): unknown {
  if (!raw || !raw.trim()) return undefined;
  let cleaned = raw.trim();
  // Strip assignment prefix like "nums = [1, 2]" or "events = [...]"
  const multiAssign = cleaned.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*=\s*([\s\S]+)$/);
  if (multiAssign && !cleaned.includes('\n')) {
    cleaned = multiAssign[2].trim();
  }
  const normalized = cleaned
    .replace(/\bTrue\b/g, 'true')
    .replace(/\bFalse\b/g, 'false')
    .replace(/\bNone\b/g, 'null')
    .replace(/'([^'\\]*(?:\\.[^'\\]*)*)'/g, (_m, inner: string) => {
      const escaped = inner.replace(/"/g, '\\"');
      return `"${escaped}"`;
    });
  try {
    return JSON.parse(normalized);
  } catch {
    // Handle multi-arg like "[2, 7, 11], 9"
    try {
      const arr = JSON.parse(`[${normalized}]`);
      return arr;
    } catch {
      return undefined;
    }
  }
}

function valueToCell(val: unknown): string | number | null {
  if (val === null || val === undefined) return null;
  if (typeof val === 'number') return Number.isFinite(val) ? val : String(val);
  if (typeof val === 'boolean') return val ? 'true' : 'false';
  if (typeof val === 'string') return val;
  try {
    return JSON.stringify(val);
  } catch {
    return String(val);
  }
}

function parsedValueToTable(
  parsed: unknown,
  tableName: string,
  defaultSingleCol = 'value'
): PreviewTableData | null {
  if (parsed === undefined) return null;

  // Array of objects -> columns from keys
  if (Array.isArray(parsed)) {
    if (parsed.length === 0) {
      return {
        tableName,
        columns: [defaultSingleCol],
        rows: [['[] (empty)']],
      };
    }
    if (parsed.every((item) => item && typeof item === 'object' && !Array.isArray(item))) {
      const cols: string[] = [];
      for (const item of parsed as Array<Record<string, unknown>>) {
        for (const k of Object.keys(item)) {
          if (!cols.includes(k)) cols.push(k);
        }
      }
      if (cols.length > 0) {
        return {
          tableName,
          columns: cols,
          rows: (parsed as Array<Record<string, unknown>>).slice(0, 8).map((row) =>
            cols.map((c) => valueToCell(row[c]))
          ),
        };
      }
    }
    // Array of arrays (matrix / intervals)
    if (parsed.every((item) => Array.isArray(item))) {
      const maxLen = Math.max(1, ...(parsed as unknown[][]).map((a) => a.length));
      const cols = Array.from({ length: maxLen }, (_, idx) => `col_${idx + 1}`);
      return {
        tableName,
        columns: cols,
        rows: (parsed as unknown[][]).slice(0, 8).map((arr) =>
          cols.map((_, idx) => valueToCell(arr[idx]))
        ),
      };
    }
    // Primitive array -> index + value
    return {
      tableName,
      columns: ['idx', defaultSingleCol],
      rows: parsed.slice(0, 8).map((item, idx) => [idx, valueToCell(item)]),
    };
  }

  // Plain object -> key + value rows (or single row if small flat object)
  if (parsed && typeof parsed === 'object') {
    const entries = Object.entries(parsed as Record<string, unknown>);
    if (entries.length === 0) {
      return {
        tableName,
        columns: ['key', 'value'],
        rows: [['{}', '(empty)']],
      };
    }
    return {
      tableName,
      columns: ['key', 'value'],
      rows: entries.slice(0, 8).map(([k, v]) => [k, valueToCell(v)]),
    };
  }

  // Scalar primitive
  return {
    tableName,
    columns: [defaultSingleCol],
    rows: [[valueToCell(parsed)]],
  };
}

function buildSqlOutputColumnsFromCode(solutionCode?: string): string[] {
  if (!solutionCode) return [];
  const clean = solutionCode
    .replace(/--[^\n]*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  // Grab final SELECT ... FROM clause
  const selectMatches = [...clean.matchAll(/\bSELECT\b(?:\s+DISTINCT)?\s+([\s\S]*?)\s+\bFROM\b/gi)];
  const lastMatch = selectMatches[selectMatches.length - 1];
  if (!lastMatch) return [];
  const proj = lastMatch[1];
  const cols: string[] = [];
  let depth = 0;
  let cur = '';
  for (let i = 0; i < proj.length; i++) {
    const ch = proj[i];
    if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    else if (ch === ',' && depth === 0) {
      if (cur.trim()) cols.push(cur.trim());
      cur = '';
      continue;
    }
    cur += ch;
  }
  if (cur.trim()) cols.push(cur.trim());

  return cols
    .map((expr) => {
      const asMatch = expr.match(/\bAS\s+[`"']?([a-zA-Z_][a-zA-Z0-9_]*)[`"']?\s*$/i);
      if (asMatch) return asMatch[1];
      const dotMatch = expr.match(/([a-zA-Z_][a-zA-Z0-9_]*)\s*$/);
      return dotMatch ? dotMatch[1] : expr.slice(0, 24);
    })
    .filter((c) => c && c !== '*');
}

export function buildQuestionIOPreview(
  question: Question,
  options?: {
    isSql?: boolean;
    extractedSqlTables?: ExtractedTablePreview[];
    liveTablePreviews?: Array<{ tableName: string; columns: string[]; rows: Array<Array<string | number | null>> }>;
    liveSqlExpected?: { columns: string[]; rows: Array<Array<string | number | null>> } | null;
  }
): SolvedQuestionIOPreview {
  const firstEx = question.examples?.[0];
  const firstTc = question.testCases?.[0];

  if (options?.isSql) {
    const inputTables: PreviewTableData[] = (options.extractedSqlTables || []).map((tbl) => {
      const wasmMatch = options.liveTablePreviews?.find(
        (p) => p.tableName.toLowerCase() === tbl.tableName.toLowerCase()
      );
      const cols =
        wasmMatch && wasmMatch.columns.length > 0
          ? wasmMatch.columns
          : tbl.columns.map((c) => c.name);
      const rows =
        wasmMatch && wasmMatch.rows.length > 0 ? wasmMatch.rows : tbl.sampleRows;
      return {
        tableName: tbl.tableName,
        columns: cols,
        rows: rows.slice(0, 6),
      };
    });

    if (inputTables.length === 0 && firstEx?.inputTable) {
      inputTables.push({
        tableName: firstEx.inputTable.tableName,
        columns: firstEx.inputTable.columns,
        rows: firstEx.inputTable.rows.slice(0, 6),
      });
    }

    let expectedOutputTable: PreviewTableData | null = null;
    if (options.liveSqlExpected && options.liveSqlExpected.columns.length > 0) {
      expectedOutputTable = {
        tableName: 'Expected Output (Sample Result)',
        columns: options.liveSqlExpected.columns,
        rows: options.liveSqlExpected.rows.slice(0, 8),
        sourceNote: 'Exact result for the sample input tables above',
      };
    } else if (firstEx?.outputTable) {
      expectedOutputTable = {
        tableName: firstEx.outputTable.tableName || 'Expected Output',
        columns: firstEx.outputTable.columns,
        rows: firstEx.outputTable.rows.slice(0, 8),
        sourceNote: 'Reference example output',
      };
    } else {
      const inferredCols =
        firstTc?.expectedColumns || buildSqlOutputColumnsFromCode(question.solutionCode);
      if (inferredCols.length > 0) {
        expectedOutputTable = {
          tableName: 'Expected Output Columns',
          columns: inferredCols,
          rows: [inferredCols.map(() => '(computed row)')],
          sourceNote: firstTc?.expectedRowCount
            ? `Expected ${firstTc.expectedRowCount} row(s) matching these columns`
            : 'Expected output projection',
        };
      }
    }

    return {
      inputTables,
      inputFallbackText: firstEx?.inputText,
      expectedOutputTable,
      expectedOutputText: firstEx?.outputText,
      explanation: firstEx?.explanation,
    };
  }

  // Python / PySpark / DSA
  if (question.workspaceType === 'ide') {
    const inputTables: PreviewTableData[] = [];
    if (firstEx?.inputTable) {
      inputTables.push({
        tableName: firstEx.inputTable.tableName,
        columns: firstEx.inputTable.columns,
        rows: firstEx.inputTable.rows.slice(0, 6),
      });
    } else {
      const rawInput = firstTc?.inputExpr || firstEx?.inputText;
      const parsedInput = tryParsePythonLiteral(rawInput);
      const tbl = parsedValueToTable(parsedInput, 'Sample Input (Case 1)', 'input_value');
      if (tbl) inputTables.push(tbl);
    }

    let expectedOutputTable: PreviewTableData | null = null;
    if (firstEx?.outputTable) {
      expectedOutputTable = {
        tableName: firstEx.outputTable.tableName || 'Expected Output',
        columns: firstEx.outputTable.columns,
        rows: firstEx.outputTable.rows.slice(0, 8),
      };
    } else {
      const rawExpected = firstTc?.expectedJson || firstEx?.outputText;
      const parsedExpected = tryParsePythonLiteral(rawExpected);
      expectedOutputTable = parsedValueToTable(
        parsedExpected,
        'Expected Output (Case 1)',
        'expected_value'
      );
    }

    return {
      inputTables,
      inputFallbackText: firstEx?.inputText || firstTc?.inputExpr,
      expectedOutputTable,
      expectedOutputText: firstTc?.expectedJson || firstEx?.outputText,
      explanation: firstEx?.explanation,
    };
  }

  // Modeling / Architecture / Conceptual — pull structured example + study guide worked example
  const studySession = getProblemStudySession(question);
  const worked = studySession.guide.workedExample;
  const inputTables: PreviewTableData[] = [];

  if (firstEx?.inputTable) {
    inputTables.push({
      tableName: firstEx.inputTable.tableName,
      columns: firstEx.inputTable.columns,
      rows: firstEx.inputTable.rows.slice(0, 5),
    });
  } else if (worked.inputTable) {
    inputTables.push({
      tableName: worked.inputLabel || 'Sample Input',
      columns: worked.inputTable.columns,
      rows: worked.inputTable.rows.slice(0, 5),
    });
  } else if (question.modelingSpec?.starterTables?.length) {
    for (const st of question.modelingSpec.starterTables.slice(0, 2)) {
      inputTables.push({
        tableName: `${st.name} (${st.tableType})`,
        columns: st.columns.map((c) => c.name),
        rows: [
          st.columns.map((c) =>
            c.keyType === 'PK' || c.keyType === 'FK'
              ? '1001'
              : c.dataType.includes('TIMESTAMP')
              ? '2026-06-01 09:00'
              : c.dataType.includes('INT') || c.dataType.includes('DECIMAL')
              ? '450.00'
              : `${c.name}_1`
          ),
        ],
      });
    }
  } else {
    inputTables.push({
      tableName: worked.inputLabel || 'Input Specification',
      columns: ['Signal / Parameter', 'Sample Value'],
      rows: [
        ['Scenario', question.title.slice(0, 56)],
        ['Focus Concept', question.concept],
        [
          'Key Constraint',
          question.architectureSpec?.scaleConstraints?.[0] ||
            question.conceptualSpec?.keyTopics?.slice(0, 3).join(', ') ||
            question.tags.slice(0, 3).join(', '),
        ],
      ],
    });
  }

  let expectedOutputTable: PreviewTableData | null = null;
  if (firstEx?.outputTable) {
    expectedOutputTable = {
      tableName: firstEx.outputTable.tableName || 'Expected Output',
      columns: firstEx.outputTable.columns,
      rows: firstEx.outputTable.rows.slice(0, 6),
    };
  } else if (worked.outputTable) {
    expectedOutputTable = {
      tableName: worked.outputLabel || 'Expected Output',
      columns: worked.outputTable.columns,
      rows: worked.outputTable.rows.slice(0, 6),
    };
  } else if (question.modelingSpec) {
    expectedOutputTable = {
      tableName: 'Expected Star Schema Serving Output',
      columns: ['entity_sk', 'dimension_state', 'grain_metric', 'audit_status'],
      rows: [
        ['1001', 'Resolved at event_ts (SCD2)', '450.00', 'PASS (No fan-out)'],
        ['1002', 'Latest active tier', '780.00', 'PASS (1 row/event)'],
      ],
    };
  } else if (question.architectureSpec) {
    expectedOutputTable = {
      tableName: 'Expected Pipeline Sink Output',
      columns: ['event_case', 'sink_destination', 'delivery_guarantee'],
      rows: [
        ['Valid event', 'Partitioned BigQuery / Iceberg table', 'Committed once (idempotent)'],
        ['Malformed payload', 'Dead-Letter Queue (DLQ)', 'Quarantined + alert fired'],
        ['Duplicate retry', 'Deduplication watermark state', 'Safely skipped (0 duplicates)'],
      ],
    };
  } else if (question.conceptualSpec) {
    expectedOutputTable = {
      tableName: 'Expected Response Rubric Output',
      columns: ['Evaluation Signal', 'Target Coverage'],
      rows: question.conceptualSpec.rubricChecklist
        .slice(0, 4)
        .map((r, i) => [`Signal ${i + 1}`, r]),
    };
  }

  return {
    inputTables,
    inputFallbackText: worked.inputText,
    expectedOutputTable,
    expectedOutputText: worked.outputText,
    explanation: worked.takeaway,
  };
}
