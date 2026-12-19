import { PySparkEvalResult, PySparkRule } from '../data/types';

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

function checkPythonSyntaxBasics(code: string): string[] {
  const errors: string[] = [];
  const stack: { char: string; line: number }[] = [];
  const pairs: Record<string, string> = { ')': '(', ']': '[', '}': '{' };
  const lines = code.split('\n');

  let inSingle = false;
  let inDouble = false;

  for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
    const line = lines[lineIdx];
    const stripped = line.trim();
    if (!stripped || stripped.startsWith('#')) continue;

    // Strip inline comments outside quotes naively for bracket check
    let escaped = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (escaped) {
        escaped = false;
        continue;
      }
      if (ch === '\\') {
        escaped = true;
        continue;
      }
      if (!inDouble && ch === "'") {
        if (line.slice(i, i + 3) === "'''") {
          i += 2;
          continue;
        }
        inSingle = !inSingle;
        continue;
      }
      if (!inSingle && ch === '"') {
        if (line.slice(i, i + 3) === '"""') {
          i += 2;
          continue;
        }
        inDouble = !inDouble;
        continue;
      }
      if (inSingle || inDouble) continue;
      if (ch === '#') break;
      if (ch === '(' || ch === '[' || ch === '{') {
        stack.push({ char: ch, line: lineIdx + 1 });
      } else if (ch === ')' || ch === ']' || ch === '}') {
        const last = stack.pop();
        if (!last || last.char !== pairs[ch]) {
          errors.push(`Line ${lineIdx + 1}: unmatched '${ch}'.`);
        }
      }
    }

    if (/^(def|class|if|elif|else|for|while|try|except|finally|with)\b/.test(stripped) && !stripped.endsWith(':') && !stripped.endsWith('\\') && !stripped.includes('(')) {
      errors.push(`Line ${lineIdx + 1}: block statement appears to be missing a trailing ':'.`);
    }
  }

  for (const open of stack) {
    errors.push(`Line ${open.line}: unclosed '${open.char}'.`);
  }

  return errors;
}

export function validatePySparkCode(
  code: string,
  rules: PySparkRule[] = [],
  antiPatterns: { pattern: string; warning: string }[] = []
): PySparkEvalResult {
  const started = performance.now();
  const trimmed = code.trim();
  const syntaxErrors = trimmed ? checkPythonSyntaxBasics(trimmed) : ['Editor code is empty.'];

  const detectedOps = KNOWN_OPS.filter((entry) => entry.regex.test(trimmed)).map((entry) => entry.op);

  const ruleResults = rules.map((rule) => {
    const regex = new RegExp(rule.pattern, rule.flags || 'i');
    return {
      id: rule.id,
      label: rule.label,
      passed: regex.test(trimmed),
      required: rule.required,
      hint: rule.hint,
    };
  });

  const warnings: string[] = [];

  if (/\.collect\s*\(\s*\)/.test(trimmed)) {
    warnings.push('Anti-pattern: .collect() pulls all partitions to the driver and can cause OOM at scale.');
  }
  if (/\.toPandas\s*\(\s*\)/.test(trimmed)) {
    warnings.push('Anti-pattern: .toPandas() materializes the DataFrame on the driver node.');
  }
  if (/Window\.orderBy\s*\(/.test(trimmed) && !/partitionBy/.test(trimmed)) {
    warnings.push('Skew warning: Window.orderBy() without partitionBy moves all rows to a single partition.');
  }
  if (/\.crossJoin\s*\(/.test(trimmed)) {
    warnings.push('Shuffle warning: crossJoin() creates an O(M x N) Cartesian product.');
  }
  if (/\budf\s*\(/.test(trimmed) && !/pandas_udf/.test(trimmed)) {
    warnings.push('Performance note: standard Python UDFs serialize row-by-row; prefer built-in Spark functions or pandas_udf.');
  }

  for (const ap of antiPatterns) {
    try {
      if (new RegExp(ap.pattern, 'i').test(trimmed)) {
        warnings.push(ap.warning);
      }
    } catch {
      // Ignore malformed pattern
    }
  }

  const requiredRulesPassed = ruleResults.filter((r) => r.required).every((r) => r.passed);
  const passed = syntaxErrors.length === 0 && requiredRulesPassed;

  return {
    passed,
    simulatorLabel: 'PySpark Logical Simulator (local validation)',
    runtimeMs: Math.max(1, Math.round(performance.now() - started)),
    syntaxErrors,
    ruleResults,
    warnings: Array.from(new Set(warnings)),
    detectedOps,
  };
}
