export interface EditorSelectionTransform {
  nextCode: string;
  nextStart: number;
  nextEnd: number;
}

/**
 * Toggle line comments (`-- ` for SQL, `# ` for Python/PySpark) across the
 * selected line range or current cursor line, preserving selection bounds cleanly.
 */
export function toggleLineComment(
  code: string,
  selStart: number,
  selEnd: number,
  isSql: boolean
): EditorSelectionTransform {
  const token = isSql ? '--' : '#';
  const tokenWithSpace = `${token} `;

  const lineStart = code.lastIndexOf('\n', Math.max(0, selStart - 1)) + 1;
  const endSearchFrom = selEnd > selStart && code[selEnd - 1] === '\n' ? selEnd - 1 : selEnd;
  let lineEnd = code.indexOf('\n', endSearchFrom);
  if (lineEnd === -1) lineEnd = code.length;

  const block = code.slice(lineStart, lineEnd);
  const lines = block.split('\n');

  const nonEmptyLines = lines.filter((l) => l.trim().length > 0);
  const shouldUncomment =
    nonEmptyLines.length > 0 &&
    nonEmptyLines.every((l) => l.trimStart().startsWith(token));

  let firstLineDelta = 0;
  let totalDelta = 0;

  const updatedLines = lines.map((line, idx) => {
    if (shouldUncomment) {
      const leadingMatch = line.match(/^(\s*)/);
      const indent = leadingMatch ? leadingMatch[1] : '';
      const rest = line.slice(indent.length);
      if (rest.startsWith(tokenWithSpace)) {
        const delta = -tokenWithSpace.length;
        if (idx === 0) firstLineDelta = delta;
        totalDelta += delta;
        return indent + rest.slice(tokenWithSpace.length);
      }
      if (rest.startsWith(token)) {
        const delta = -token.length;
        if (idx === 0) firstLineDelta = delta;
        totalDelta += delta;
        return indent + rest.slice(token.length);
      }
      return line;
    }

    // Comment mode: insert token right after existing indentation (or at start if blank)
    const leadingMatch = line.match(/^(\s*)/);
    const indent = leadingMatch ? leadingMatch[1] : '';
    const rest = line.slice(indent.length);
    const updated = rest.length === 0 && lines.length > 1 ? line : `${indent}${tokenWithSpace}${rest}`;
    const delta = updated.length - line.length;
    if (idx === 0) firstLineDelta = delta;
    totalDelta += delta;
    return updated;
  });

  const nextBlock = updatedLines.join('\n');
  const nextCode = code.slice(0, lineStart) + nextBlock + code.slice(lineEnd);
  const nextStart = Math.max(lineStart, selStart + firstLineDelta);
  const nextEnd = Math.max(nextStart, selEnd + totalDelta);

  return { nextCode, nextStart, nextEnd };
}

/**
 * Indent or outdent the current line / multi-line selection by 2 spaces.
 */
export function indentOrOutdentLines(
  code: string,
  selStart: number,
  selEnd: number,
  outdent: boolean
): EditorSelectionTransform {
  if (!outdent && selStart === selEnd) {
    const nextCode = code.slice(0, selStart) + '  ' + code.slice(selEnd);
    return { nextCode, nextStart: selStart + 2, nextEnd: selStart + 2 };
  }

  const lineStart = code.lastIndexOf('\n', Math.max(0, selStart - 1)) + 1;
  const endSearchFrom = selEnd > selStart && code[selEnd - 1] === '\n' ? selEnd - 1 : selEnd;
  let lineEnd = code.indexOf('\n', endSearchFrom);
  if (lineEnd === -1) lineEnd = code.length;

  const block = code.slice(lineStart, lineEnd);
  const lines = block.split('\n');

  let firstLineDelta = 0;
  let totalDelta = 0;

  const updatedLines = lines.map((line, idx) => {
    if (outdent) {
      let removeCount = 0;
      if (line.startsWith('  ')) removeCount = 2;
      else if (line.startsWith(' ') || line.startsWith('\t')) removeCount = 1;
      if (idx === 0) firstLineDelta = -removeCount;
      totalDelta -= removeCount;
      return line.slice(removeCount);
    }

    if (idx === 0) firstLineDelta = 2;
    totalDelta += 2;
    return `  ${line}`;
  });

  const nextBlock = updatedLines.join('\n');
  const nextCode = code.slice(0, lineStart) + nextBlock + code.slice(lineEnd);
  const nextStart = Math.max(lineStart, selStart + firstLineDelta);
  const nextEnd = Math.max(nextStart, selEnd + totalDelta);

  return { nextCode, nextStart, nextEnd };
}

const SQL_CLAUSE_PATTERNS = [
  'LEFT OUTER JOIN',
  'RIGHT OUTER JOIN',
  'FULL OUTER JOIN',
  'LEFT JOIN',
  'RIGHT JOIN',
  'INNER JOIN',
  'CROSS JOIN',
  'FULL JOIN',
  'UNION ALL',
  'ORDER BY',
  'GROUP BY',
  'PARTITION BY',
  'INSERT INTO',
  'CREATE TABLE',
  'SELECT DISTINCT',
  'SELECT',
  'FROM',
  'WHERE',
  'HAVING',
  'QUALIFY',
  'WINDOW',
  'LIMIT',
  'OFFSET',
  'UNION',
  'EXCEPT',
  'INTERSECT',
  'VALUES',
  'WITH',
  'JOIN',
  'ON',
  'AND',
  'OR',
  'AS',
  'CASE',
  'WHEN',
  'THEN',
  'ELSE',
  'END',
];

/**
 * Cleanly formats SQL or Python/PySpark indentation without breaking string literals or comments.
 */
export function formatEditorCode(code: string, isSql: boolean): string {
  const normalizedLines = code.replace(/\r\n/g, '\n').split('\n');

  if (!isSql) {
    // Python / PySpark clean normalization: expand tabs to 4 spaces, trim trailing whitespace, collapse excess blank lines
    const cleaned: string[] = [];
    let blankRun = 0;
    for (const rawLine of normalizedLines) {
      const line = rawLine.replace(/\t/g, '    ').replace(/[ \t]+$/g, '');
      if (line.length === 0) {
        blankRun += 1;
        if (blankRun <= 2) cleaned.push('');
      } else {
        blankRun = 0;
        cleaned.push(line);
      }
    }
    return cleaned.join('\n').trimEnd() + (cleaned.length > 0 ? '\n' : '');
  }

  // SQL clean formatter: trim trailing spaces, normalize leading indentation based on parentheses depth,
  // and standardize standalone major SQL keywords outside string literals & `--` comments.
  const majorLineStarters = new Set([
    'WITH',
    'SELECT',
    'FROM',
    'WHERE',
    'GROUP',
    'HAVING',
    'QUALIFY',
    'ORDER',
    'LIMIT',
    'UNION',
    'LEFT',
    'RIGHT',
    'INNER',
    'FULL',
    'CROSS',
    'JOIN',
  ]);

  let parenDepth = 0;
  const result: string[] = [];
  let blankRun = 0;

  for (const rawLine of normalizedLines) {
    const trimmed = rawLine.replace(/\t/g, '  ').trim();
    if (!trimmed) {
      blankRun += 1;
      if (blankRun <= 1 && result.length > 0) result.push('');
      continue;
    }
    blankRun = 0;

    // Uppercase SQL keywords only outside single/double quotes and `--` comments
    const formattedLine = uppercaseSqlKeywordsSafe(trimmed);

    const leadingCloses = countLeadingClosingParens(formattedLine);
    const effectiveDepth = Math.max(0, parenDepth - leadingCloses);
    const firstWord = formattedLine.split(/\s+/)[0]?.toUpperCase() || '';
    const extraClauseIndent =
      effectiveDepth === 0 && !majorLineStarters.has(firstWord) && !formattedLine.startsWith('--') && !formattedLine.endsWith('(') && !formattedLine.startsWith(')')
        ? 1
        : 0;

    const indent = '  '.repeat(effectiveDepth + extraClauseIndent);
    result.push(`${indent}${formattedLine}`);

    parenDepth = Math.max(0, parenDepth + netParenDeltaSafe(formattedLine));
  }

  return result.join('\n').trimEnd() + (result.length > 0 ? '\n' : '');
}

function countLeadingClosingParens(line: string): number {
  let count = 0;
  for (let i = 0; i < line.length; i += 1) {
    if (line[i] === ')') count += 1;
    else if (line[i] !== ' ') break;
  }
  return count;
}

function netParenDeltaSafe(line: string): number {
  let delta = 0;
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (!inDouble && ch === "'") {
      inSingle = !inSingle;
    } else if (!inSingle && ch === '"') {
      inDouble = !inDouble;
    } else if (!inSingle && !inDouble) {
      if (ch === '-' && line[i + 1] === '-') break;
      if (ch === '(') delta += 1;
      else if (ch === ')') delta -= 1;
    }
  }
  return delta;
}

function uppercaseSqlKeywordsSafe(line: string): string {
  // Split out `--` trailing comment first
  let codePart = line;
  let commentPart = '';
  let inSingle = false;
  let inDouble = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (!inDouble && ch === "'") inSingle = !inSingle;
    else if (!inSingle && ch === '"') inDouble = !inDouble;
    else if (!inSingle && !inDouble && ch === '-' && line[i + 1] === '-') {
      codePart = line.slice(0, i);
      commentPart = line.slice(i);
      break;
    }
  }

  // Replace only outside string quotes
  const segments = codePart.split(/('(?:''|[^'])*'|"(?:""|[^"])*")/g);
  const transformed = segments
    .map((seg, idx) => {
      if (idx % 2 === 1) return seg; // quoted literal
      let out = seg;
      for (const kw of SQL_CLAUSE_PATTERNS) {
        const re = new RegExp(`\\b${kw.replace(/\s+/g, '\\s+')}\\b`, 'gi');
        out = out.replace(re, kw);
      }
      return out;
    })
    .join('');

  return `${transformed}${commentPart}`.replace(/[ \t]+$/g, '');
}
