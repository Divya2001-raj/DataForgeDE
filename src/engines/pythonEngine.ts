import { PythonEvalResult, PythonTestCase, PythonTestResult } from '../data/types';
import { recordFailedUrl } from '../utils/offlineDiagnostics';

interface PyodideInstance {
  runPythonAsync: (code: string) => Promise<unknown>;
}

declare global {
  interface Window {
    loadPyodide?: (config: { indexURL: string }) => Promise<PyodideInstance>;
  }
}

const PYODIDE_CDN_BASE = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/';
let pyodidePromise: Promise<PyodideInstance> | null = null;
let pyodideStatus: 'idle' | 'loading' | 'ready' | 'error' = 'idle';

export function getPyodideStatus(): 'idle' | 'loading' | 'ready' | 'error' {
  return pyodideStatus;
}

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      if (window.loadPyodide) resolve();
      else existing.addEventListener('load', () => resolve(), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      recordFailedUrl(src);
      reject(new Error('Failed to load Pyodide from CDN.'));
    };
    document.head.appendChild(script);
  });
}

async function isPyodideCached(): Promise<boolean> {
  if (typeof caches === 'undefined') return false;
  try {
    const match = await caches.match(`${PYODIDE_CDN_BASE}pyodide.js`);
    return Boolean(match);
  } catch {
    return false;
  }
}

export async function ensurePyodideLoaded(): Promise<PyodideInstance> {
  if (!pyodidePromise) {
    pyodideStatus = 'loading';
    pyodidePromise = (async () => {
      const online = typeof navigator === 'undefined' ? true : navigator.onLine;
      if (!online && !(await isPyodideCached())) {
        const scriptUrl = `${PYODIDE_CDN_BASE}pyodide.js`;
        recordFailedUrl(scriptUrl);
        throw new Error(
          'Offline mode: Python runtime (Pyodide) is not cached yet. Connect once to cache it, or use SQL, PySpark Simulator, Git/DevOps, and Data Modelling offline.'
        );
      }
      await loadScript(`${PYODIDE_CDN_BASE}pyodide.js`);
      if (!window.loadPyodide) {
        throw new Error('Pyodide loader did not register window.loadPyodide.');
      }
      const instance = await window.loadPyodide({ indexURL: PYODIDE_CDN_BASE });
      pyodideStatus = 'ready';
      return instance;
    })().catch((err) => {
      pyodideStatus = 'error';
      pyodidePromise = null;
      throw err;
    });
  }
  return pyodidePromise;
}

function stripPythonCommentsAndStrings(code: string): string {
  let out = '';
  let i = 0;
  const n = code.length;
  while (i < n) {
    const ch = code[i];
    // Triple-quoted strings
    if (
      (ch === '"' || ch === "'") &&
      code[i + 1] === ch &&
      code[i + 2] === ch
    ) {
      const quote = ch + ch + ch;
      out += '""';
      i += 3;
      while (i < n) {
        if (code[i] === '\\' && i + 1 < n) {
          i += 2;
          continue;
        }
        if (code.slice(i, i + 3) === quote) {
          i += 3;
          break;
        }
        if (code[i] === '\n') out += '\n';
        i++;
      }
      continue;
    }
    // Single/double quoted strings
    if (ch === '"' || ch === "'") {
      const quote = ch;
      out += quote + quote;
      i++;
      while (i < n) {
        if (code[i] === '\\' && i + 1 < n) {
          i += 2;
          continue;
        }
        if (code[i] === quote || code[i] === '\n') {
          if (code[i] === '\n') out += '\n';
          i++;
          break;
        }
        i++;
      }
      continue;
    }
    // Comments
    if (ch === '#') {
      while (i < n && code[i] !== '\n') i++;
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

function isSubQuadraticTarget(targetTimeComplexity: string): boolean {
  const normalized = targetTimeComplexity
    .toLowerCase()
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/·/g, '*')
    .replace(/\s+/g, '');

  const bigOMatch = normalized.match(/o\(([^)]+)\)/);
  if (!bigOMatch) return false;
  const expr = bigOMatch[1];

  // Skip targets that already allow quadratic, cubic, exponential, matrix, or graph-edge nested iteration
  if (
    expr.includes('^2') ||
    expr.includes('^3') ||
    expr.includes('^n') ||
    expr.includes('!') ||
    expr.includes('n*m') ||
    expr.includes('m*n') ||
    expr.includes('nm') ||
    expr.includes('mn') ||
    expr.includes('n*k') ||
    expr.includes('n2') ||
    expr.includes('n3') ||
    expr.includes('r*c') ||
    expr.includes('v*e') ||
    expr.includes('v+e') ||
    expr.includes('rows*cols') ||
    expr.includes('logn*n^2')
  ) {
    return false;
  }

  return /^(1|log[a-z0-9]+|n|m|k|n\+m|m\+n|n\+k|k\+n|n\*?log[a-z0-9]+|m\*?log[a-z0-9]+|k\*?log[a-z0-9]+|n\+m\*?log[a-z0-9]+|nlogn\+n|n\+nlogn)$/.test(
    expr
  );
}

function isConstantBoundIterable(iterableExpr: string): boolean {
  const trimmed = iterableExpr.trim();
  const rangeOne = trimmed.match(/^range\(\s*(\d+)\s*\)$/);
  if (rangeOne) return Number(rangeOne[1]) <= 16;

  const rangeTwo = trimmed.match(/^range\(\s*(-?\d+)\s*,\s*(-?\d+)\s*(?:,\s*(-?\d+)\s*)?\)$/);
  if (rangeTwo) {
    const start = Number(rangeTwo[1]);
    const stop = Number(rangeTwo[2]);
    const step = rangeTwo[3] ? Math.abs(Number(rangeTwo[3])) : 1;
    if (step > 0 && Math.abs(stop - start) / step <= 16) return true;
  }

  // Small inline constant literal sequence (e.g., [(0, 1), (1, 0), (-1, 0), (0, -1)])
  if (/^[\[(][^()[\]]*(?:\([^()]*\)[^()[\]]*)*[\])]$/.test(trimmed) && !/[a-zA-Z_]/.test(trimmed)) {
    const commas = (trimmed.match(/,/g) ?? []).length;
    if (commas <= 16) return true;
  }

  return false;
}

function extractLoopIterable(line: string): string | null {
  const forMatch = line.match(/^(?:async\s+)?for\s+.+?\s+in\s+(.+?)\s*:$/);
  if (forMatch) return forMatch[1];
  return null;
}

export function detectComplexityConstraintWarnings(
  userCode: string,
  targetTimeComplexity?: string
): string[] {
  if (!userCode || !targetTimeComplexity) return [];
  if (!isSubQuadraticTarget(targetTimeComplexity)) return [];

  const sanitized = stripPythonCommentsAndStrings(userCode);
  const rawLines = sanitized.split('\n');

  interface Frame {
    kind: 'def' | 'loop';
    indent: number;
    lineNo: number;
    isConstantBound: boolean;
  }

  const stack: Frame[] = [];
  const warnings: string[] = [];
  const warnedOuterLines = new Set<number>();

  for (let idx = 0; idx < rawLines.length; idx++) {
    const lineNo = idx + 1;
    const expanded = rawLines[idx].replace(/\t/g, '    ');
    const trimmed = expanded.trim();
    if (!trimmed) continue;

    const indent = expanded.length - expanded.trimStart().length;

    while (stack.length > 0 && stack[stack.length - 1].indent >= indent) {
      stack.pop();
    }

    if (/^(?:async\s+)?def\s+\w+\s*\(|^class\s+\w+/.test(trimmed)) {
      stack.push({ kind: 'def', indent, lineNo, isConstantBound: false });
      continue;
    }

    // Check nested comprehension on a single line: [ ... for ... in ... for ... in ... ]
    if (/(?:\[|\(|\{)/.test(trimmed)) {
      const compClauses = [
        ...trimmed.matchAll(
          /\bfor\s+[\w\s,()]+?\s+in\s+((?:[a-zA-Z_]\w*\((?:[^()]*|\([^()]*\))*\)|[^\]\)}])+?)(?=\s+(?:for|if)\b|[\]\)}])/g
        ),
      ];
      if (compClauses.length >= 2) {
        const nonConstClauses = compClauses.filter((m) => !isConstantBoundIterable(m[1]));
        if (nonConstClauses.length >= 2) {
          warnings.push(
            `Target time complexity is ${targetTimeComplexity}, but a nested comprehension was detected on line ${lineNo} (typically O(n²)). Consider a single-pass hash map, set, or two-pointer approach.`
          );
          continue;
        }
      }
    }

    const isFor = /^(?:async\s+)?for\s+.+?\s+in\s+.+:/.test(trimmed);
    const isWhile = /^while\s+.+:/.test(trimmed);

    if (isFor || isWhile) {
      const iterable = isFor ? extractLoopIterable(trimmed) : null;
      const isConstantBound = iterable ? isConstantBoundIterable(iterable) : false;

      // Find nearest enclosing function boundary
      let searchStart = 0;
      for (let s = stack.length - 1; s >= 0; s--) {
        if (stack[s].kind === 'def') {
          searchStart = s + 1;
          break;
        }
      }

      const outerLoop = stack
        .slice(searchStart)
        .find((f) => f.kind === 'loop' && !f.isConstantBound);

      if (outerLoop && !isConstantBound && !warnedOuterLines.has(outerLoop.lineNo)) {
        warnedOuterLines.add(outerLoop.lineNo);
        warnings.push(
          `Target time complexity is ${targetTimeComplexity}, but a nested loop was detected (lines ${outerLoop.lineNo} & ${lineNo}), which typically runs in O(n²). Consider optimizing with a hash map, set, prefix sum, or two pointers.`
        );
      }

      stack.push({ kind: 'loop', indent, lineNo, isConstantBound });
    }
  }

  return warnings;
}

function normalizeSerializedValue(raw: unknown, fallback: string): string {
  if (typeof raw === 'string') {
    return raw.length > 0 ? raw : fallback;
  }
  if (raw === null || raw === undefined) {
    return fallback;
  }
  try {
    return JSON.stringify(raw);
  } catch {
    return String(raw);
  }
}

export async function runPythonWithTests(
  userCode: string,
  tests: PythonTestCase[],
  timeoutMs = 8000,
  targetTimeComplexity?: string
): Promise<PythonEvalResult> {
  const started = performance.now();
  const constraintWarnings = detectComplexityConstraintWarnings(userCode, targetTimeComplexity);

  try {
    const pyodide = await ensurePyodideLoaded();

    const testsJson = JSON.stringify(tests);
    const runnerScript = `
import io, json, sys, traceback, math

def __practice_serialize(val):
    try:
        return json.dumps(val, ensure_ascii=False, default=repr)
    except Exception:
        try:
            return repr(val)
        except Exception:
            return str(val)

def __practice_serialize_raw_json(raw):
    try:
        parsed = json.loads(raw)
        return __practice_serialize(parsed)
    except Exception:
        text = "" if raw is None else str(raw)
        return text if len(text) > 0 else "null"

def __practice_equal(a, b, tol=0.01):
    if isinstance(a, bool) or isinstance(b, bool):
        return type(a) is type(b) and a == b
    if isinstance(a, (int, float)) and isinstance(b, (int, float)):
        return math.isclose(float(a), float(b), abs_tol=tol, rel_tol=1e-6)
    if isinstance(a, list) and isinstance(b, list):
        return len(a) == len(b) and all(__practice_equal(x, y, tol) for x, y in zip(a, b))
    if isinstance(a, tuple) and isinstance(b, list):
        return __practice_equal(list(a), b, tol)
    if isinstance(a, dict) and isinstance(b, dict):
        na = {str(k): v for k, v in a.items()}
        nb = {str(k): v for k, v in b.items()}
        return set(na.keys()) == set(nb.keys()) and all(__practice_equal(na[k], nb[k], tol) for k in na)
    return a == b

__stdout_buf = io.StringIO()
__stderr_buf = io.StringIO()
__old_out, __old_err = sys.stdout, sys.stderr
sys.stdout, sys.stderr = __stdout_buf, __stderr_buf
__ns = {}
__results = []
__compile_err = None

try:
    exec(${JSON.stringify(userCode)}, __ns)
except Exception:
    __compile_err = traceback.format_exc()

if __compile_err is None:
    __tests = json.loads(${JSON.stringify(testsJson)})
    for __t in __tests:
        __raw_expected = __t.get("expectedJson", "")
        try:
            __actual = eval(__t["expression"], __ns)
            __expected = json.loads(__raw_expected)
            __ok = __practice_equal(__actual, __expected)
            __results.append({
                "name": __t["name"],
                "passed": bool(__ok),
                "expected": __practice_serialize(__expected),
                "actual": __practice_serialize(__actual),
                "error": ""
            })
        except Exception as __ex:
            __results.append({
                "name": __t["name"],
                "passed": False,
                "expected": __practice_serialize_raw_json(__raw_expected),
                "actual": "",
                "error": f"{type(__ex).__name__}: {__ex}"
            })

sys.stdout, sys.stderr = __old_out, __old_err
json.dumps({
    "stdout": __stdout_buf.getvalue(),
    "stderr": __stderr_buf.getvalue(),
    "compileError": __compile_err or "",
    "results": __results
})
`;

    const rawJson = (await Promise.race([
      pyodide.runPythonAsync(runnerScript),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('__PRACTICE_TIMEOUT__')), timeoutMs)
      ),
    ])) as string;

    const parsed = JSON.parse(rawJson) as {
      stdout: string;
      stderr: string;
      compileError: string;
      results: PythonTestResult[];
    };

    const normalizedResults: PythonTestResult[] = (parsed.results || []).map((r, i) => {
      const testFallback = normalizeSerializedValue(tests[i]?.expectedJson, 'null');
      const expected = normalizeSerializedValue(r.expected, testFallback);
      const actual = r.error
        ? typeof r.actual === 'string'
          ? r.actual
          : ''
        : normalizeSerializedValue(r.actual, 'None');
      return {
        ...r,
        expected,
        actual,
      };
    });

    const allPassed =
      !parsed.compileError &&
      normalizedResults.length > 0 &&
      normalizedResults.every((r) => r.passed);

    return {
      passed: allPassed,
      stdout: parsed.stdout || '',
      stderr: parsed.stderr || '',
      runtimeMs: Math.max(1, Math.round(performance.now() - started)),
      results: normalizedResults,
      constraintWarnings: constraintWarnings.length > 0 ? constraintWarnings : undefined,
      error: parsed.compileError || undefined,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const timedOut = msg.includes('__PRACTICE_TIMEOUT__');
    return {
      passed: false,
      stdout: '',
      stderr: '',
      runtimeMs: Math.max(1, Math.round(performance.now() - started)),
      results: [],
      constraintWarnings: constraintWarnings.length > 0 ? constraintWarnings : undefined,
      timedOut,
      error: timedOut
        ? `Execution timed out after ${timeoutMs / 1000}s. Check for infinite loops.`
        : msg,
    };
  }
}

export async function runCustomPythonExpression(
  userCode: string,
  expression: string,
  timeoutMs = 8000
): Promise<{
  stdout: string;
  stderr: string;
  actual: string;
  runtimeMs: number;
  error?: string;
}> {
  const started = performance.now();
  const trimmedExpr = expression.trim();
  if (!trimmedExpr) {
    return {
      stdout: '',
      stderr: '',
      actual: '',
      runtimeMs: 0,
      error: 'Custom input expression is empty. Example: solve([1, 2, 3])',
    };
  }
  try {
    const pyodide = await ensurePyodideLoaded();
    const runnerScript = `
import io, json, sys, traceback

def __practice_serialize(val):
    try:
        return json.dumps(val, ensure_ascii=False, default=repr)
    except Exception:
        try:
            return repr(val)
        except Exception:
            return str(val)

__stdout_buf = io.StringIO()
__stderr_buf = io.StringIO()
__old_out, __old_err = sys.stdout, sys.stderr
sys.stdout, sys.stderr = __stdout_buf, __stderr_buf
__ns = {}
__err = ""
__actual = ""
try:
    exec(${JSON.stringify(userCode)}, __ns)
    __val = eval(${JSON.stringify(trimmedExpr)}, __ns)
    __actual = __practice_serialize(__val)
except Exception:
    __err = traceback.format_exc()
sys.stdout, sys.stderr = __old_out, __old_err
json.dumps({
    "stdout": __stdout_buf.getvalue(),
    "stderr": __stderr_buf.getvalue(),
    "actual": __actual,
    "error": __err
})
`;
    const rawJson = (await Promise.race([
      pyodide.runPythonAsync(runnerScript),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('__PRACTICE_TIMEOUT__')), timeoutMs)
      ),
    ])) as string;
    const parsed = JSON.parse(rawJson) as {
      stdout: string;
      stderr: string;
      actual: string;
      error: string;
    };
    return {
      stdout: parsed.stdout || '',
      stderr: parsed.stderr || '',
      actual: parsed.error ? '' : normalizeSerializedValue(parsed.actual, 'None'),
      runtimeMs: Math.max(1, Math.round(performance.now() - started)),
      error: parsed.error || undefined,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      stdout: '',
      stderr: '',
      actual: '',
      runtimeMs: Math.max(1, Math.round(performance.now() - started)),
      error: msg.includes('__PRACTICE_TIMEOUT__')
        ? `Execution timed out after ${timeoutMs / 1000}s.`
        : msg,
    };
  }
}
