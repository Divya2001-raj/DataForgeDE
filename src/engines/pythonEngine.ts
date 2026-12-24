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

export async function runPythonWithTests(
  userCode: string,
  tests: PythonTestCase[],
  timeoutMs = 8000
): Promise<PythonEvalResult> {
  const started = performance.now();
  try {
    const pyodide = await ensurePyodideLoaded();

    const testsJson = JSON.stringify(tests);
    const runnerScript = `
import io, json, sys, traceback, math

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
        try:
            __actual = eval(__t["expression"], __ns)
            __expected = json.loads(__t["expectedJson"])
            __ok = __practice_equal(__actual, __expected)
            __results.append({
                "name": __t["name"],
                "passed": bool(__ok),
                "expected": json.dumps(__expected),
                "actual": json.dumps(__actual, default=str),
                "error": ""
            })
        except Exception as __ex:
            __results.append({
                "name": __t["name"],
                "passed": False,
                "expected": __t["expectedJson"],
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

    const allPassed =
      !parsed.compileError &&
      parsed.results.length > 0 &&
      parsed.results.every((r) => r.passed);

    return {
      passed: allPassed,
      stdout: parsed.stdout || '',
      stderr: parsed.stderr || '',
      runtimeMs: Math.max(1, Math.round(performance.now() - started)),
      results: parsed.results || [],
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
    __actual = json.dumps(__val, default=str)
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
      actual: parsed.actual || '',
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

