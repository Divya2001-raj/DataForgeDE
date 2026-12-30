import { PySparkEvalResult, PySparkRule } from '../data/types';

export interface PySparkValidationContext {
  expectedColumns?: string[];
  solutionCode?: string;
  prompt?: string;
}

const KNOWN_OPS: { op: string; regex: RegExp }[] = [
  { op: 'read', regex: /\.read\b/ },
  { op: 'select', regex: /\.select\s*\(/ },
  { op: 'filter/where', regex: /\.(filter|where)\s*\(/ },
  { op: 'groupBy', regex: /\.groupBy\s*\(/ },
  { op: 'agg', regex: /\.agg\s*\(/ },
  { op: 'join', regex: /\.join\s*\(/ },
  { op: 'withColumn', regex: /\.withColumn\s*\(/ },
  { op: 'withColumnRenamed', regex: /\.withColumnRenamed\s*\(/ },
  { op: 'Window.partitionBy', regex: /Window\.partitionBy\s*\(/ },
  { op: 'orderBy/sort', regex: /\.(orderBy|sort)\s*\(/ },
  { op: 'row_number', regex: /\brow_number\s*\(/ },
  { op: 'dense_rank', regex: /\bdense_rank\s*\(/ },
  { op: 'rank', regex: /\brank\s*\(/ },
  { op: 'lag/lead', regex: /\b(lag|lead)\s*\(/ },
  { op: 'dropDuplicates', regex: /\.dropDuplicates\s*\(/ },
  { op: 'fillna/na.fill', regex: /\.(fillna|na\.fill)\s*\(/ },
  { op: 'broadcast', regex: /\bbroadcast\s*\(/ },
  { op: 'repartition', regex: /\.repartition\s*\(/ },
  { op: 'coalesce', regex: /\.coalesce\s*\(/ },
  { op: 'cache/persist', regex: /\.(cache|persist)\s*\(/ },
  { op: 'withWatermark', regex: /\.withWatermark\s*\(/ },
  { op: 'explode', regex: /\bexplode\s*\(/ },
  { op: 'write', regex: /\.write(Stream)?\b/ },
  { op: 'partitionBy', regex: /\.partitionBy\s*\(/ },
];

// Common pyspark.sql.functions names that must be imported (or called via F.*)
const SPARK_SQL_FUNCTIONS = new Set([
  'col',
  'lit',
  'when',
  'coalesce',
  'row_number',
  'dense_rank',
  'rank',
  'percent_rank',
  'ntile',
  'lag',
  'lead',
  'broadcast',
  'explode',
  'explode_outer',
  'posexplode',
  'from_json',
  'to_json',
  'schema_of_json',
  'to_timestamp',
  'to_date',
  'date_trunc',
  'date_format',
  'datediff',
  'current_timestamp',
  'current_date',
  'regexp_replace',
  'regexp_extract',
  'concat',
  'concat_ws',
  'split',
  'lower',
  'upper',
  'trim',
  'ltrim',
  'rtrim',
  'initcap',
  'isnan',
  'isnull',
  'isnotnull',
  'monotonically_increasing_id',
  'array_contains',
  'array_distinct',
  'collect_list',
  'collect_set',
  'struct',
  'to_utc_timestamp',
  'from_unixtime',
  'unix_timestamp',
  'sha2',
  'md5',
  'desc',
  'asc',
  'desc_nulls_last',
  'asc_nulls_last',
  'avg',
  'countDistinct',
  'approx_count_distinct',
  'stddev',
  'pandas_udf',
  'udf',
  'window',
  'expr',
]);

// Also PySpark functions that collide with Python builtins ONLY when used as F.* or inside agg/select
const AMBIGUOUS_SPARK_FUNCS = new Set(['sum', 'min', 'max', 'count', 'round', 'abs', 'first', 'last', 'filter']);

interface ParsedImports {
  functionsAliases: Set<string>;
  typesAliases: Set<string>;
  importedFunctions: Set<string>;
  wildcardFunctions: boolean;
  windowImported: boolean;
  windowAliases: Set<string>;
  localDefs: Set<string>;
}

/**
 * Masks string literals (replacing contents with spaces) and strips `#` comments,
 * preserving exact string indices and newline positions for accurate line reporting.
 */
function stripCommentsAndMaskStrings(code: string): {
  noComments: string;
  maskedCode: string;
} {
  let noComments = '';
  let maskedCode = '';
  let i = 0;
  const n = code.length;

  while (i < n) {
    const ch = code[i];

    // Triple-quoted strings
    if ((ch === "'" || ch === '"') && code.slice(i, i + 3) === ch.repeat(3)) {
      const delim = ch.repeat(3);
      noComments += delim;
      maskedCode += delim;
      i += 3;
      while (i < n) {
        const c = code[i];
        if (c === '\\' && i + 1 < n) {
          noComments += code.slice(i, i + 2);
          maskedCode += code[i + 1] === '\n' ? ' \n' : '  ';
          i += 2;
          continue;
        }
        if (code.slice(i, i + 3) === delim) {
          noComments += delim;
          maskedCode += delim;
          i += 3;
          break;
        }
        noComments += c;
        maskedCode += c === '\n' ? '\n' : ' ';
        i += 1;
      }
      continue;
    }

    // Single-line string literal
    if (ch === "'" || ch === '"') {
      const delim = ch;
      noComments += delim;
      maskedCode += delim;
      i += 1;
      while (i < n && code[i] !== '\n') {
        const c = code[i];
        if (c === '\\' && i + 1 < n && code[i + 1] !== '\n') {
          noComments += code.slice(i, i + 2);
          maskedCode += '  ';
          i += 2;
          continue;
        }
        if (c === delim) {
          noComments += delim;
          maskedCode += delim;
          i += 1;
          break;
        }
        noComments += c;
        maskedCode += ' ';
        i += 1;
      }
      continue;
    }

    // Line comment
    if (ch === '#') {
      while (i < n && code[i] !== '\n') {
        noComments += ' ';
        maskedCode += ' ';
        i += 1;
      }
      continue;
    }

    noComments += ch;
    maskedCode += ch;
    i += 1;
  }

  return { noComments, maskedCode };
}

function lineNumberAt(text: string, index: number): number {
  let line = 1;
  for (let i = 0; i < index && i < text.length; i++) {
    if (text[i] === '\n') line += 1;
  }
  return line;
}

/**
 * Given the index of an opening `(`, returns the index of its matching `)`
 * using comment/string-masked code, or -1 if unclosed.
 */
function findMatchingParen(maskedCode: string, openIdx: number): number {
  let depth = 0;
  for (let i = openIdx; i < maskedCode.length; i++) {
    const ch = maskedCode[i];
    if (ch === '(') depth += 1;
    else if (ch === ')') {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/**
 * Splits a call argument list on commas at paren/bracket/brace depth 0.
 */
function splitTopLevelArgs(rawArgs: string, maskedArgs: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < maskedArgs.length; i++) {
    const ch = maskedArgs[i];
    if (ch === '(' || ch === '[' || ch === '{') depth += 1;
    else if (ch === ')' || ch === ']' || ch === '}') depth = Math.max(0, depth - 1);
    else if (ch === ',' && depth === 0) {
      parts.push(rawArgs.slice(start, i).trim());
      start = i + 1;
    }
  }
  const tail = rawArgs.slice(start).trim();
  if (tail) parts.push(tail);
  return parts;
}

interface CallMatch {
  name: string;
  line: number;
  rawArgs: string;
  maskedArgs: string;
  openIdx: number;
  closeIdx: number;
}

function extractCalls(
  noComments: string,
  maskedCode: string,
  nameRegex: RegExp
): CallMatch[] {
  const results: CallMatch[] = [];
  const flags = nameRegex.flags.includes('g') ? nameRegex.flags : `${nameRegex.flags}g`;
  const re = new RegExp(nameRegex.source, flags);
  let m: RegExpExecArray | null;
  while ((m = re.exec(maskedCode)) !== null) {
    const openIdx = maskedCode.indexOf('(', m.index + m[0].length - 1);
    if (openIdx === -1) continue;
    const closeIdx = findMatchingParen(maskedCode, openIdx);
    if (closeIdx === -1) continue;
    results.push({
      name: m[1] || m[0].replace(/\s*\($/, ''),
      line: lineNumberAt(maskedCode, m.index),
      rawArgs: noComments.slice(openIdx + 1, closeIdx),
      maskedArgs: maskedCode.slice(openIdx + 1, closeIdx),
      openIdx,
      closeIdx,
    });
  }
  return results;
}

function checkPythonSyntaxAndIndentation(
  rawCode: string,
  maskedCode: string
): string[] {
  const errors: string[] = [];
  const stack: { char: string; line: number }[] = [];
  const pairs: Record<string, string> = { ')': '(', ']': '[', '}': '{' };
  const rawLines = rawCode.split('\n');
  const maskedLines = maskedCode.split('\n');

  // Bracket matching + unclosed single-line quotes
  let inTripleSingle = false;
  let inTripleDouble = false;

  for (let lineIdx = 0; lineIdx < rawLines.length; lineIdx++) {
    const rawLine = rawLines[lineIdx];
    const lineNum = lineIdx + 1;
    let inSingle = false;
    let inDouble = false;
    let escaped = false;

    for (let i = 0; i < rawLine.length; i++) {
      const ch = rawLine[i];
      if (escaped) {
        escaped = false;
        continue;
      }
      if (ch === '\\' && (inSingle || inDouble || inTripleSingle || inTripleDouble)) {
        escaped = true;
        continue;
      }
      if (!inSingle && !inDouble && !inTripleDouble && rawLine.slice(i, i + 3) === "'''") {
        inTripleSingle = !inTripleSingle;
        i += 2;
        continue;
      }
      if (!inSingle && !inDouble && !inTripleSingle && rawLine.slice(i, i + 3) === '"""') {
        inTripleDouble = !inTripleDouble;
        i += 2;
        continue;
      }
      if (inTripleSingle || inTripleDouble) continue;
      if (!inDouble && ch === "'") {
        inSingle = !inSingle;
        continue;
      }
      if (!inSingle && ch === '"') {
        inDouble = !inDouble;
        continue;
      }
      if (inSingle || inDouble) continue;
      if (ch === '#') break;
      if (ch === '(' || ch === '[' || ch === '{') {
        stack.push({ char: ch, line: lineNum });
      } else if (ch === ')' || ch === ']' || ch === '}') {
        const last = stack.pop();
        if (!last || last.char !== pairs[ch]) {
          errors.push(`Line ${lineNum}: SyntaxError — unmatched '${ch}'.`);
        }
      }
    }

    if (inSingle || inDouble) {
      errors.push(`Line ${lineNum}: SyntaxError — unterminated string literal.`);
    }
  }

  for (const open of stack) {
    errors.push(`Line ${open.line}: SyntaxError — unclosed '${open.char}'.`);
  }

  // Indentation, broken method chaining, and block header checks
  const indentStack: number[] = [0];
  let expectIndentAfterBlock: number | null = null;
  let openParenDepth = 0;
  let prevLineBackslash = false;
  let hasDefBlock = false;
  let insideDefDepth: number | null = null;

  for (let lineIdx = 0; lineIdx < maskedLines.length; lineIdx++) {
    const rawLine = rawLines[lineIdx];
    const mLine = maskedLines[lineIdx];
    const lineNum = lineIdx + 1;
    const stripped = mLine.trim();

    if (!stripped) {
      continue;
    }

    const leadingWsMatch = rawLine.match(/^[ \t]*/);
    const leadingWs = leadingWsMatch ? leadingWsMatch[0] : '';
    const hasMixedWs = leadingWs.includes('\t') && leadingWs.includes(' ');
    const indent = leadingWs.replace(/\t/g, '    ').length;
    const isContinuation = openParenDepth > 0 || prevLineBackslash;

    if (!isContinuation && hasMixedWs) {
      errors.push(`Line ${lineNum}: TabError — inconsistent use of tabs and spaces in indentation.`);
    }

    if (!isContinuation) {
      // Broken method chain starting with '.' outside parens or at top level
      if (stripped.startsWith('.')) {
        const rawTrim = rawLine.trim();
        if (indent === 0) {
          errors.push(
            `Line ${lineNum}: IndentationError/SyntaxError — broken method chain '${rawTrim.slice(0, 48)}' outside function or missing enclosing parentheses / trailing '\\'.`
          );
        } else {
          errors.push(
            `Line ${lineNum}: SyntaxError — unexpected leading '.' in '${rawTrim.slice(0, 48)}'. Wrap chained calls in parentheses (...) or end the previous line with '\\'.`
          );
        }
      }

      if (expectIndentAfterBlock !== null) {
        if (indent <= expectIndentAfterBlock) {
          errors.push(
            `Line ${lineNum}: IndentationError — expected an indented block after the previous statement.`
          );
        } else {
          indentStack.push(indent);
        }
        expectIndentAfterBlock = null;
      } else {
        const topIndent = indentStack[indentStack.length - 1];
        if (indent > topIndent) {
          errors.push(
            `Line ${lineNum}: IndentationError — unexpected indent (got ${indent} spaces, expected ${topIndent}).`
          );
        } else {
          while (indentStack.length > 1 && indent < indentStack[indentStack.length - 1]) {
            indentStack.pop();
          }
          if (indent !== indentStack[indentStack.length - 1]) {
            errors.push(
              `Line ${lineNum}: IndentationError — unindent does not match any outer indentation level.`
            );
          }
        }
      }

      if (indent === 0 && insideDefDepth !== null && !/^def\b/.test(stripped)) {
        insideDefDepth = null;
      }

      // Module-level return statement (outside def)
      if (/^return\b/.test(stripped) && insideDefDepth === null) {
        errors.push(`Line ${lineNum}: SyntaxError — 'return' outside function.`);
      }

      // Block headers missing ':'
      const isBlockHeader = /^(def|class|if|elif|else|for|while|try|except|finally|with)\b/.test(
        stripped
      );
      if (isBlockHeader) {
        const endsWithColon = stripped.endsWith(':');
        const opensMultilineHeader =
          stripped.includes('(') && !stripped.includes(')') && !endsWithColon;
        if (!endsWithColon && !opensMultilineHeader && !rawLine.trimEnd().endsWith('\\')) {
          errors.push(
            `Line ${lineNum}: SyntaxError — block statement '${rawLine.trim().slice(0, 48)}' is missing a trailing ':'.`
          );
        } else if (endsWithColon) {
          expectIndentAfterBlock = indent;
          if (/^def\b/.test(stripped)) {
            hasDefBlock = true;
            insideDefDepth = indent;
          }
        }
      }

      // Dangling dot at end of line outside parens/backslash
      if (
        rawLine.trimEnd().endsWith('.') &&
        !rawLine.trimEnd().endsWith('...') &&
        !rawLine.trimEnd().endsWith('\\')
      ) {
        errors.push(
          `Line ${lineNum}: SyntaxError — dangling '.' at end of line. Chain inside parentheses (...) or add '\\'.`
        );
      }
    }

    // Track paren depth across line using masked chars
    for (let i = 0; i < mLine.length; i++) {
      const ch = mLine[i];
      if (ch === '(' || ch === '[' || ch === '{') openParenDepth += 1;
      else if (ch === ')' || ch === ']' || ch === '}') {
        openParenDepth = Math.max(0, openParenDepth - 1);
      }
    }

    // Update block expectation if a multiline header just closed with '):'
    if (openParenDepth === 0 && stripped.endsWith(':') && expectIndentAfterBlock === null) {
      const prevHeader = rawLines
        .slice(Math.max(0, lineIdx - 6), lineIdx + 1)
        .join(' ')
        .trim();
      if (/^(def|class|if|elif|else|for|while|try|except|finally|with)\b/.test(prevHeader)) {
        expectIndentAfterBlock = indentStack[indentStack.length - 1];
        if (/^def\b/.test(prevHeader)) {
          hasDefBlock = true;
          insideDefDepth = expectIndentAfterBlock;
        }
      }
    }

    prevLineBackslash = mLine.trimEnd().endsWith('\\');
  }

  if (expectIndentAfterBlock !== null && hasDefBlock) {
    errors.push('IndentationError — function or block header has no indented body.');
  }

  return errors;
}

function parseImportsAndLocals(noComments: string): ParsedImports {
  const parsed: ParsedImports = {
    functionsAliases: new Set(),
    typesAliases: new Set(),
    importedFunctions: new Set(),
    wildcardFunctions: false,
    windowImported: false,
    windowAliases: new Set(),
    localDefs: new Set(),
  };

  // Join explicit line continuations and parenthesized import blocks
  const normalized = noComments
    .replace(/\\\n/g, ' ')
    .replace(/(from\s+[\w.]+\s+import\s*)\(([\s\S]*?)\)/g, (_, head: string, inner: string) => {
      return `${head}${inner.replace(/\n/g, ' ')}`;
    });

  const lines = normalized.split('\n');
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;

    // Local defs & params (so user variables aren't mistaken for unimported funcs/cols)
    const defMatch = line.match(/^def\s+(\w+)\s*\(([^)]*)\)/);
    if (defMatch) {
      parsed.localDefs.add(defMatch[1]);
      for (const param of defMatch[2].split(',')) {
        const clean = param.split('=')[0].split(':')[0].replace(/^\*+/, '').trim();
        if (clean) parsed.localDefs.add(clean);
      }
    }

    // Loop & comprehension variables: `for c in ...`
    const forRe = /\bfor\s+([\w,\s()]+?)\s+in\b/g;
    let forMatch: RegExpExecArray | null;
    while ((forMatch = forRe.exec(line)) !== null) {
      for (const v of forMatch[1].replace(/[()]/g, '').split(',')) {
        const clean = v.trim();
        if (clean) parsed.localDefs.add(clean);
      }
    }

    // Simple assignments: `x = ...`
    const assignMatch = line.match(/^([a-zA-Z_]\w*)\s*=/);
    if (assignMatch && !line.startsWith('==')) {
      parsed.localDefs.add(assignMatch[1]);
    }

    // `from pyspark.sql import functions as F, types as T, Window`
    const fromSqlMatch = line.match(/^from\s+pyspark\.sql\s+import\s+(.+)$/);
    if (fromSqlMatch) {
      for (const item of fromSqlMatch[1].split(',')) {
        const part = item.trim();
        const asMatch = part.match(/^(\w+)\s+as\s+(\w+)$/);
        if (asMatch) {
          const [, orig, alias] = asMatch;
          if (orig === 'functions') parsed.functionsAliases.add(alias);
          if (orig === 'types') parsed.typesAliases.add(alias);
          if (orig === 'Window') {
            parsed.windowImported = true;
            parsed.windowAliases.add(alias);
          }
        } else if (part === 'functions') {
          parsed.functionsAliases.add('functions');
        } else if (part === 'types') {
          parsed.typesAliases.add('types');
        } else if (part === 'Window') {
          parsed.windowImported = true;
          parsed.windowAliases.add('Window');
        }
      }
      continue;
    }

    // `from pyspark.sql.functions import col, lit as L`
    const fromFuncMatch = line.match(/^from\s+pyspark\.sql\.functions\s+import\s+(.+)$/);
    if (fromFuncMatch) {
      for (const item of fromFuncMatch[1].split(',')) {
        const part = item.trim();
        if (part === '*') {
          parsed.wildcardFunctions = true;
        } else {
          const asMatch = part.match(/^(\w+)\s+as\s+(\w+)$/);
          if (asMatch) parsed.importedFunctions.add(asMatch[2]);
          else if (/^\w+$/.test(part)) parsed.importedFunctions.add(part);
        }
      }
      continue;
    }

    // `from pyspark.sql.window import Window`
    const fromWinMatch = line.match(/^from\s+pyspark\.sql\.window\s+import\s+(.+)$/);
    if (fromWinMatch) {
      for (const item of fromWinMatch[1].split(',')) {
        const part = item.trim();
        const asMatch = part.match(/^Window\s+as\s+(\w+)$/);
        if (asMatch) {
          parsed.windowImported = true;
          parsed.windowAliases.add(asMatch[1]);
        } else if (part === 'Window' || part === '*') {
          parsed.windowImported = true;
          parsed.windowAliases.add('Window');
        }
      }
      continue;
    }

    // `import pyspark.sql.functions as F`
    const directImport = line.match(/^import\s+pyspark\.sql\.functions(?:\s+as\s+(\w+))?$/);
    if (directImport) {
      parsed.functionsAliases.add(directImport[1] || 'pyspark.sql.functions');
      continue;
    }
    const directTypes = line.match(/^import\s+pyspark\.sql\.types(?:\s+as\s+(\w+))?$/);
    if (directTypes) {
      parsed.typesAliases.add(directTypes[1] || 'pyspark.sql.types');
    }
  }

  return parsed;
}

function checkImportsConsistency(
  noComments: string,
  maskedCode: string,
  imports: ParsedImports
): string[] {
  const errors: string[] = [];

  // 1. Check `F.<fn>(` style usage when F is not imported
  const prefixedRe = /\b([A-Z]\w*)\.(\w+)\s*\(/g;
  let m: RegExpExecArray | null;
  while ((m = prefixedRe.exec(maskedCode)) !== null) {
    const [, alias, fn] = m;
    const line = lineNumberAt(maskedCode, m.index);
    if (alias === 'F' && !imports.functionsAliases.has('F')) {
      errors.push(
        `Line ${line}: ImportError — 'F.${fn}(...)' used without importing 'from pyspark.sql import functions as F'.`
      );
    } else if (alias === 'T' && !imports.typesAliases.has('T')) {
      errors.push(
        `Line ${line}: ImportError — 'T.${fn}(...)' used without importing 'from pyspark.sql import types as T'.`
      );
    } else if (alias === 'Window' && !imports.windowImported && !imports.windowAliases.has('Window')) {
      errors.push(
        `Line ${line}: ImportError — 'Window.${fn}(...)' used without importing 'Window' from pyspark.sql.`
      );
    }
  }

  // 2. Check bare Spark SQL function calls (e.g., col("x")) when NOT imported directly
  const callRe = /(?<![.\w])([a-zA-Z_]\w*)\s*\(/g;
  const seenBare = new Set<string>();
  while ((m = callRe.exec(maskedCode)) !== null) {
    const fn = m[1];
    if (fn === 'def' || fn === 'if' || fn === 'for' || fn === 'while' || fn === 'return') continue;
    if (imports.localDefs.has(fn)) continue;
    if (!SPARK_SQL_FUNCTIONS.has(fn) && !AMBIGUOUS_SPARK_FUNCS.has(fn)) continue;
    // Do NOT flag Python builtin `sum/min/max/count/round/abs/filter` unless used with PySpark strings/cols
    if (AMBIGUOUS_SPARK_FUNCS.has(fn)) continue;

    // Ignore keyword arguments or dict/import lines
    const lineNum = lineNumberAt(maskedCode, m.index);
    const fullLine = (noComments.split('\n')[lineNum - 1] ?? '').trim();
    if (fullLine.startsWith('from ') || fullLine.startsWith('import ')) continue;

    if (!imports.importedFunctions.has(fn) && !imports.wildcardFunctions) {
      const key = `${lineNum}:${fn}`;
      if (seenBare.has(key)) continue;
      seenBare.add(key);

      if (imports.functionsAliases.size > 0) {
        const alias = Array.from(imports.functionsAliases)[0];
        errors.push(
          `Line ${lineNum}: ImportError — bare '${fn}(...)' used while only 'functions as ${alias}' is imported. Use '${alias}.${fn}(...)' or add 'from pyspark.sql.functions import ${fn}'.`
        );
      } else {
        errors.push(
          `Line ${lineNum}: ImportError — '${fn}(...)' is not imported. Add 'from pyspark.sql import functions as F' and use 'F.${fn}(...)', or 'from pyspark.sql.functions import ${fn}'.`
        );
      }
    }
  }

  return errors;
}

function checkColAndFilterExpressions(
  noComments: string,
  maskedCode: string,
  imports: ParsedImports
): string[] {
  const errors: string[] = [];

  // 1. Validate every col(...) / F.col(...) call requires a quoted string column name
  const colCalls = extractCalls(noComments, maskedCode, /(?:\b\w+\.)?(col)\s*\(/g);
  for (const call of colCalls) {
    const arg = call.rawArgs.trim();
    if (!arg) {
      errors.push(`Line ${call.line}: ValueError — ${call.name}() requires a quoted column name string.`);
      continue;
    }
    const isQuotedString =
      (/^"[^"\\]*(?:\\.[^"\\]*)*"$/.test(arg) || /^'[^'\\]*(?:\\.[^'\\]*)*'$/.test(arg));
    if (!isQuotedString) {
      if (/[=<>!&|~]/.test(call.maskedArgs)) {
        errors.push(
          `Line ${call.line}: TypeError — invalid column expression inside col(${arg}). Pass a quoted column name and move comparisons outside, e.g. F.col("status") == "completed".`
        );
      } else if (/^[a-zA-Z_]\w*$/.test(arg) && !imports.localDefs.has(arg)) {
        errors.push(
          `Line ${call.line}: NameError — unquoted column name col(${arg}). Use a quoted string like col("${arg}") or F.col("${arg}").`
        );
      } else if (!/^[a-zA-Z_]\w*$/.test(arg)) {
        errors.push(
          `Line ${call.line}: TypeError — col(${arg}) must receive a quoted column name string (e.g. F.col("amount")).`
        );
      }
    }
  }

  // 2. Validate every .filter(...) / .where(...) expression
  const filterCalls = extractCalls(noComments, maskedCode, /\.(filter|where)\s*\(/g);
  for (const call of filterCalls) {
    const argRaw = call.rawArgs.trim();
    const argMasked = call.maskedArgs.trim();
    if (!argRaw) {
      errors.push(`Line ${call.line}: ValueError — .${call.name}() cannot be empty.`);
      continue;
    }

    // Pure SQL string predicate (e.g. `.filter("status = 'completed' AND amount > 0")`) is valid SQL syntax
    const isPureStringFilter =
      (/^"[^"]*"$/.test(argRaw) || /^'[^']*'$/.test(argRaw)) &&
      !/["']\s*\+/.test(argRaw);
    if (isPureStringFilter) continue;

    // Reject Python boolean keywords inside Column expressions
    const kwMatch = argMasked.match(/\b(and|or|not)\b/);
    if (kwMatch) {
      const replacement =
        kwMatch[1] === 'and' ? '&' : kwMatch[1] === 'or' ? '|' : '~';
      errors.push(
        `Line ${call.line}: ValueError — Python keyword '${kwMatch[1]}' is invalid in PySpark .${call.name}() Column expressions. Use '${replacement}' with parentheses around each condition.`
      );
    }

    // Reject single '=' assignment instead of '==' inside Column expression
    const singleEqMatch = argMasked.match(/(?<![=!<>])=(?!=)/);
    if (singleEqMatch) {
      errors.push(
        `Line ${call.line}: SyntaxError — invalid '=' inside .${call.name}(). Use '==' for equality comparisons in PySpark.`
      );
    }

    // Check operator precedence: `&` or `|` at depth 0 alongside comparison operators without parens
    let depth = 0;
    let hasTopLevelBitwise = false;
    let hasTopLevelComparison = false;
    for (let i = 0; i < argMasked.length; i++) {
      const ch = argMasked[i];
      if (ch === '(' || ch === '[') depth += 1;
      else if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
      else if (depth === 0) {
        if (ch === '&' || ch === '|') hasTopLevelBitwise = true;
        if (ch === '<' || ch === '>' || argMasked.slice(i, i + 2) === '==' || argMasked.slice(i, i + 2) === '!=') {
          hasTopLevelComparison = true;
        }
      }
    }
    if (hasTopLevelBitwise && hasTopLevelComparison) {
      errors.push(
        `Line ${call.line}: SyntaxError — missing parentheses around comparisons combined with '&' or '|' in .${call.name}(). Wrap each condition, e.g. (F.col("status") == "completed") & (F.col("amount") > 0).`
      );
    }
  }

  return errors;
}

function extractSelectColumns(noComments: string, maskedCode: string): {
  hasSelect: boolean;
  hasWildcard: boolean;
  columns: Set<string>;
} {
  const selectCalls = extractCalls(noComments, maskedCode, /\.(select)\s*\(/g);
  const columns = new Set<string>();
  let hasWildcard = false;

  for (const call of selectCalls) {
    let raw = call.rawArgs.trim();
    let masked = call.maskedArgs.trim();
    // Unwrap list syntax `.select(["a", "b"])`
    if (raw.startsWith('[') && raw.endsWith(']')) {
      raw = raw.slice(1, -1);
      masked = masked.slice(1, -1);
    }
    const args = splitTopLevelArgs(raw, masked);
    for (const arg of args) {
      // Explicit alias wins as output column name: `.alias("net_amount")`
      const aliasMatch = arg.match(/\.alias\s*\(\s*["']([^"']+)["']\s*\)/);
      if (aliasMatch) {
        columns.add(aliasMatch[1].trim().toLowerCase());
        continue;
      }
      // Plain quoted column string: `"order_id"` or `"parsed.*"`
      const plainStr = arg.match(/^["']([^"']+)["']$/);
      if (plainStr) {
        const val = plainStr[1].trim().toLowerCase();
        if (val === '*' || val.endsWith('.*')) hasWildcard = true;
        else columns.add(val.split('.').pop() || val);
        continue;
      }
      // `F.col("order_id")` or `col("order_id")`
      const colCall = arg.match(/^(?:\w+\.)?col\s*\(\s*["']([^"']+)["']\s*\)/);
      if (colCall) {
        columns.add(colCall[1].trim().toLowerCase());
        continue;
      }
      // `df["order_id"]`
      const bracketCol = arg.match(/\[\s*["']([^"']+)["']\s*\]$/);
      if (bracketCol) {
        columns.add(bracketCol[1].trim().toLowerCase());
        continue;
      }
      // `df.order_id`
      const attrCol = arg.match(/^\w+\.([a-zA-Z_]\w*)$/);
      if (attrCol) {
        columns.add(attrCol[1].trim().toLowerCase());
      }
    }
  }

  return {
    hasSelect: selectCalls.length > 0,
    hasWildcard,
    columns,
  };
}

interface ExtractedCondition {
  column: string;
  op: string;
  value: string;
  label: string;
}

function extractSimpleConditionsFromText(text: string): ExtractedCondition[] {
  const out: ExtractedCondition[] = [];
  const seen = new Set<string>();

  // Match `col("status") == "completed"`, `F.col('amount') > 0`, `df["x"] >= 5`
  const colCondRe =
    /(?:\w+\.)?col\s*\(\s*["'](\w+)["']\s*\)\s*(==|!=|<=|>=|<|>)\s*(["'][^"']*["']|-?\d+(?:\.\d+)?|True|False)/g;
  let m: RegExpExecArray | null;
  while ((m = colCondRe.exec(text)) !== null) {
    const column = m[1].toLowerCase();
    const op = m[2];
    const value = m[3].replace(/^["']|["']$/g, '').toLowerCase();
    const key = `${column}|${op}|${value}`;
    if (!seen.has(key)) {
      seen.add(key);
      out.push({
        column,
        op,
        value,
        label: `${m[1]} ${op} ${m[3]}`,
      });
    }
  }

  // Match SQL string filter conditions like `status = 'completed'` or `amount > 0`
  const sqlCondRe =
    /\b([a-zA-Z_]\w*)\s*(=|==|!=|<>|<=|>=|<|>)\s*('[^']*'|-?\d+(?:\.\d+)?)/g;
  while ((m = sqlCondRe.exec(text)) !== null) {
    const column = m[1].toLowerCase();
    if (column === 'on' || column === 'how' || column === 'sep' || column === 'mode') continue;
    const rawOp = m[2];
    const op = rawOp === '=' ? '==' : rawOp === '<>' ? '!=' : rawOp;
    const value = m[3].replace(/^'|'$/g, '').toLowerCase();
    const key = `${column}|${op}|${value}`;
    if (!seen.has(key)) {
      seen.add(key);
      out.push({
        column,
        op,
        value,
        label: `${m[1]} ${op} ${m[3]}`,
      });
    }
  }

  return out;
}

function normalizeConditionTextForMatch(raw: string): ExtractedCondition[] {
  return extractSimpleConditionsFromText(raw);
}

export function validatePySparkCode(
  code: string,
  rules: PySparkRule[] = [],
  antiPatterns: { pattern: string; warning: string }[] = [],
  context?: PySparkValidationContext
): PySparkEvalResult {
  const started = performance.now();
  const trimmed = code.trim();

  if (!trimmed) {
    return {
      passed: false,
      simulatorLabel: 'PySpark Logical Simulator (local validation)',
      runtimeMs: 1,
      syntaxErrors: ['Editor code is empty.'],
      ruleResults: rules.map((r) => ({
        id: r.id,
        label: r.label,
        passed: false,
        required: r.required,
        hint: r.hint,
      })),
      warnings: [],
      detectedOps: [],
    };
  }

  const { noComments, maskedCode } = stripCommentsAndMaskStrings(trimmed);
  const imports = parseImportsAndLocals(noComments);

  // 1. Strict syntax, indentation, import, col(), and filter() expression checks
  const syntaxErrors = [
    ...checkPythonSyntaxAndIndentation(trimmed, maskedCode),
    ...checkImportsConsistency(noComments, maskedCode, imports),
    ...checkColAndFilterExpressions(noComments, maskedCode, imports),
  ];

  // Test rules strictly against comment-stripped code so commented code cannot false-pass
  const detectedOps = KNOWN_OPS.filter((entry) => entry.regex.test(noComments)).map(
    (entry) => entry.op
  );

  const ruleResults = rules.map((rule) => {
    const regex = new RegExp(rule.pattern, rule.flags || 'i');
    return {
      id: rule.id,
      label: rule.label,
      passed: regex.test(noComments),
      required: rule.required,
      hint: rule.hint,
    };
  });

  // 2. Exact .select() column completeness check
  const userSelect = extractSelectColumns(noComments, maskedCode);
  let requiredCols: string[] = [];
  if (context?.solutionCode) {
    const solStrip = stripCommentsAndMaskStrings(context.solutionCode);
    const solSelect = extractSelectColumns(solStrip.noComments, solStrip.maskedCode);
    if (solSelect.hasSelect && !solSelect.hasWildcard && solSelect.columns.size > 0) {
      requiredCols = Array.from(solSelect.columns);
    }
  }
  if (requiredCols.length === 0 && context?.expectedColumns && context.expectedColumns.length > 0 && userSelect.hasSelect && !userSelect.hasWildcard) {
    requiredCols = context.expectedColumns.map((c) => c.toLowerCase());
  }

  if (requiredCols.length > 0 && userSelect.hasSelect && !userSelect.hasWildcard) {
    const missingCols = requiredCols.filter((c) => !userSelect.columns.has(c));
    if (missingCols.length > 0) {
      ruleResults.push({
        id: 'exact-select-cols',
        label: `Selects all required columns (${requiredCols.join(', ')})`,
        passed: false,
        required: true,
        hint: `Missing column(s) in .select(): ${missingCols.join(', ')}. Found: ${
          Array.from(userSelect.columns).join(', ') || 'none'
        }.`,
      });
    } else {
      ruleResults.push({
        id: 'exact-select-cols',
        label: `Selects all required columns (${requiredCols.join(', ')})`,
        passed: true,
        required: true,
        hint: 'All required output columns are projected inside .select().',
      });
    }
  }

  // 3. Exact filter condition checks derived from reference solution `.filter()` / `.where()`
  if (context?.solutionCode) {
    const solStrip = stripCommentsAndMaskStrings(context.solutionCode);
    const solFilters = extractCalls(solStrip.noComments, solStrip.maskedCode, /\.(filter|where)\s*\(/g);
    const requiredConds: ExtractedCondition[] = [];
    for (const sf of solFilters) {
      for (const c of normalizeConditionTextForMatch(sf.rawArgs)) {
        if (
          !requiredConds.some(
            (rc) => rc.column === c.column && rc.op === c.op && rc.value === c.value
          )
        ) {
          requiredConds.push(c);
        }
      }
    }

    if (requiredConds.length > 0) {
      const userFilters = extractCalls(noComments, maskedCode, /\.(filter|where)\s*\(/g);
      const userConds = userFilters.flatMap((uf) => normalizeConditionTextForMatch(uf.rawArgs));
      const missingConds = requiredConds.filter(
        (rc) =>
          !userConds.some(
            (uc) => uc.column === rc.column && uc.op === rc.op && uc.value === rc.value
          )
      );

      if (userFilters.length === 0) {
        ruleResults.push({
          id: 'exact-filter-conds',
          label: `Filters required conditions (${requiredConds.map((c) => c.label).join(' AND ')})`,
          passed: false,
          required: true,
          hint: `No .filter()/.where() call found. Required: ${requiredConds
            .map((c) => c.label)
            .join(' & ')}.`,
        });
      } else if (missingConds.length > 0) {
        ruleResults.push({
          id: 'exact-filter-conds',
          label: `Filters required conditions (${requiredConds.map((c) => c.label).join(' AND ')})`,
          passed: false,
          required: true,
          hint: `Missing or mismatched filter condition(s): ${missingConds
            .map((c) => c.label)
            .join(', ')}.`,
        });
      } else {
        ruleResults.push({
          id: 'exact-filter-conds',
          label: `Filters required conditions (${requiredConds.map((c) => c.label).join(' AND ')})`,
          passed: true,
          required: true,
          hint: 'All required filter predicates are present inside .filter()/.where().',
        });
      }
    }
  }

  const warnings: string[] = [];

  if (/\.collect\s*\(\s*\)/.test(noComments)) {
    warnings.push('Anti-pattern: .collect() pulls all partitions to the driver and can cause OOM at scale.');
  }
  if (/\.toPandas\s*\(\s*\)/.test(noComments)) {
    warnings.push('Anti-pattern: .toPandas() materializes the DataFrame on the driver node.');
  }
  if (/Window\.orderBy\s*\(/.test(noComments) && !/partitionBy/.test(noComments)) {
    warnings.push('Skew warning: Window.orderBy() without partitionBy moves all rows to a single partition.');
  }
  if (/\.crossJoin\s*\(/.test(noComments)) {
    warnings.push('Shuffle warning: crossJoin() creates an O(M x N) Cartesian product.');
  }
  if (/\budf\s*\(/.test(noComments) && !/pandas_udf/.test(noComments)) {
    warnings.push('Performance note: standard Python UDFs serialize row-by-row; prefer built-in Spark functions or pandas_udf.');
  }

  for (const ap of antiPatterns) {
    try {
      if (new RegExp(ap.pattern, 'i').test(noComments)) {
        warnings.push(ap.warning);
      }
    } catch {
      // Ignore malformed pattern
    }
  }

  const uniqueErrors = Array.from(new Set(syntaxErrors));
  const requiredRulesPassed = ruleResults.filter((r) => r.required).every((r) => r.passed);
  const passed = uniqueErrors.length === 0 && requiredRulesPassed;

  return {
    passed,
    simulatorLabel: 'PySpark Logical Simulator (local validation)',
    runtimeMs: Math.max(1, Math.round(performance.now() - started)),
    syntaxErrors: uniqueErrors,
    ruleResults,
    warnings: Array.from(new Set(warnings)),
    detectedOps,
  };
}
