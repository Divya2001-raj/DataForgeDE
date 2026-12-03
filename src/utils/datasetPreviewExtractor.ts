import { DatasetSpec } from '../types/platform';

export interface ExtractedColumnDef {
  name: string;
  type: string;
  notes: string;
}

export interface ExtractedTablePreview {
  tableName: string;
  columns: ExtractedColumnDef[];
  sampleRows: Array<Array<string | number | null>>;
}

function inferColumnNotes(colName: string, rawType: string, idx: number): string {
  const n = colName.toLowerCase();
  const upperType = rawType.toUpperCase();
  const notes: string[] = [];

  if (upperType.includes('PRIMARY KEY') || (idx === 0 && /_id$|_sk$|^id$|^h3_index$/.test(n))) {
    notes.push('Key');
  } else if (/_id$|_sk$/.test(n)) {
    notes.push('FK / Join Key');
  }
  if (n === 'effective_from') notes.push('SCD2 Window Start');
  if (n === 'effective_to') notes.push('SCD2 Window End');
  if (n === 'is_current') notes.push('SCD2 Active Flag (0/1)');
  if (n === 'event_id' || n === 'click_id' || n === 'run_id') notes.push('Dedup / Event Key');
  if (n === 'h3_index') notes.push('H3 Spatial Cell');
  if (/(_ts|_at|_date|_start)$/.test(n)) notes.push('Timestamp / Date');
  if (n.includes('bytes_billed')) notes.push('Raw Bytes (use 1e9 for GB)');
  if (n.includes('score')) notes.push('Ranking Score');

  return notes.join(' · ') || 'Nullable Attribute';
}

function splitTupleValues(tupleStr: string): Array<string | number | null> {
  const values: Array<string | number | null> = [];
  let i = 0;
  const len = tupleStr.length;

  while (i < len) {
    while (i < len && (tupleStr[i] === ' ' || tupleStr[i] === '\t' || tupleStr[i] === '\n' || tupleStr[i] === '\r' || tupleStr[i] === ',')) {
      i++;
    }
    if (i >= len) break;

    if (tupleStr[i] === "'") {
      i++; // skip opening quote
      let val = '';
      while (i < len) {
        if (tupleStr[i] === "'" && tupleStr[i + 1] === "'") {
          val += "'";
          i += 2;
        } else if (tupleStr[i] === "'") {
          i++;
          break;
        } else {
          val += tupleStr[i];
          i++;
        }
      }
      values.push(val);
    } else {
      let token = '';
      while (i < len && tupleStr[i] !== ',') {
        token += tupleStr[i];
        i++;
      }
      const trimmed = token.trim();
      if (/^null$/i.test(trimmed)) {
        values.push(null);
      } else if (trimmed !== '' && !Number.isNaN(Number(trimmed))) {
        values.push(Number(trimmed));
      } else {
        values.push(trimmed);
      }
    }
  }

  return values;
}

function parseInsertRowsForTable(seedSql: string): Map<string, Array<Array<string | number | null>>> {
  const rowsByTable = new Map<string, Array<Array<string | number | null>>>();
  const insertStmtRegex = /INSERT\s+(?:OR\s+\w+\s+)?INTO\s+(\w+)(?:\s*\([^)]*\))?\s+VALUES\s*([\s\S]*?);/gi;
  let match: RegExpExecArray | null;

  while ((match = insertStmtRegex.exec(seedSql)) !== null) {
    const tableName = match[1];
    const valuesBlock = match[2];
    const tableRows = rowsByTable.get(tableName) || [];

    // Scan balanced parentheses outside single-quoted strings
    let i = 0;
    const len = valuesBlock.length;
    while (i < len) {
      if (valuesBlock[i] === '(') {
        i++;
        const start = i;
        let inQuote = false;
        let depth = 1;
        while (i < len && depth > 0) {
          const ch = valuesBlock[i];
          if (inQuote) {
            if (ch === "'" && valuesBlock[i + 1] === "'") {
              i += 2;
              continue;
            }
            if (ch === "'") {
              inQuote = false;
            }
          } else {
            if (ch === "'") {
              inQuote = true;
            } else if (ch === '(') {
              depth++;
            } else if (ch === ')') {
              depth--;
              if (depth === 0) break;
            }
          }
          i++;
        }
        const tupleBody = valuesBlock.slice(start, i);
        tableRows.push(splitTupleValues(tupleBody));
      }
      i++;
    }

    rowsByTable.set(tableName, tableRows);
  }

  return rowsByTable;
}

function splitTopLevelDefs(body: string): string[] {
  const parts: string[] = [];
  let current = '';
  let depth = 0;
  let inQuote = false;

  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (inQuote) {
      current += ch;
      if (ch === "'" && body[i + 1] === "'") {
        current += body[i + 1];
        i++;
      } else if (ch === "'") {
        inQuote = false;
      }
      continue;
    }

    if (ch === "'") {
      inQuote = true;
      current += ch;
    } else if (ch === '(') {
      depth++;
      current += ch;
    } else if (ch === ')') {
      depth = Math.max(0, depth - 1);
      current += ch;
    } else if (ch === ',' && depth === 0) {
      if (current.trim()) parts.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

export function extractDatasetPreviewFromSql(dataset: DatasetSpec): ExtractedTablePreview[] {
  const tables: ExtractedTablePreview[] = [];
  const rowsByTable = parseInsertRowsForTable(dataset.seedSql || '');

  const ddlRegex = /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?[`"']?(\w+)[`"']?\s*\(([\s\S]*?)\)\s*;/gi;
  let match: RegExpExecArray | null;

  while ((match = ddlRegex.exec(dataset.ddl || '')) !== null) {
    const tableName = match[1];
    const body = match[2];
    const columns: ExtractedColumnDef[] = splitTopLevelDefs(body)
      .filter((line) => line && !/^(PRIMARY\s+KEY|FOREIGN\s+KEY|UNIQUE|CHECK|CONSTRAINT)\b/i.test(line))
      .map((line, idx) => {
        const cleanLine = line.replace(/\s+/g, ' ').trim();
        const firstSpace = cleanLine.search(/\s/);
        const name = (firstSpace === -1 ? cleanLine : cleanLine.slice(0, firstSpace)).replace(/[`"']/g, '');
        const rawType = firstSpace === -1 ? '' : cleanLine.slice(firstSpace + 1).trim();
        return {
          name,
          type: rawType.replace(/\bPRIMARY\s+KEY\b/i, 'PK').trim() || 'TEXT',
          notes: inferColumnNotes(name, rawType, idx),
        };
      });

    tables.push({
      tableName,
      columns,
      sampleRows: rowsByTable.get(tableName) || [],
    });
  }

  return tables;
}
