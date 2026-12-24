import { AiAction, AiMode } from '../data/types';

export interface AiHealthResponse {
  ok: boolean;
  configured: boolean;
  model: string;
}

export interface AiRequestPayload {
  mode: AiMode;
  action: AiAction;
  problemTitle: string;
  problemPrompt: string;
  userCode?: string;
  errorOutput?: string;
  schemaInfo?: string;
  followUpQuestion?: string;
}

export interface AiReply {
  reply: string;
  model: string;
  source: 'live' | 'offline-fallback';
  solutionGated: boolean;
  notice?: string;
}

export async function checkGeminiHealth(): Promise<AiHealthResponse> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { ok: false, configured: false, model: 'offline' };
  }
  try {
    const res = await fetch('/api/gemini/health');
    if (!res.ok) {
      return { ok: false, configured: false, model: 'unavailable' };
    }
    const data = (await res.json()) as Partial<AiHealthResponse>;
    return {
      ok: Boolean(data.ok),
      configured: Boolean(data.configured),
      model: typeof data.model === 'string' ? data.model : 'gemini-helium',
    };
  } catch {
    return { ok: false, configured: false, model: 'unreachable' };
  }
}

function buildOfflineFallback(payload: AiRequestPayload, reason: string): AiReply {
  const { mode, action, problemTitle, errorOutput } = payload;
  const solutionGated = action === 'Hint 1' || action === 'Hint 2';

  let reply = '';
  switch (action) {
    case 'Hint 1':
      reply = `Focus on the output grain of "${problemTitle}" first. Identify which key uniquely represents one row in the answer, and isolate the smallest transformation step in ${mode} before layering filters or sorting.`;
      break;
    case 'Hint 2':
      reply = `Step 1: Confirm input schema, NULL behavior, and duplicate keys.\nStep 2: Isolate the core grouping/window/data-structure transform in a clean intermediate step.\nStep 3: Apply edge-case guards (empty sets, ties, zero denominators) before ordering the final output.`;
      break;
    case 'Debug Code':
      reply = `Check these 3 common ${mode} bugs on "${problemTitle}":\n1. Grain mismatch (missing PARTITION BY key, accidental join fan-out, or off-by-one window index).\n2. NULL handling (NOT IN with NULLs, integer division, or missing COALESCE/None guard).\n3. Output column aliases, sort order, or floating-point rounding tolerance (0.01).`;
      break;
    case 'Explain Error':
      reply = errorOutput
        ? `Error summary: ${errorOutput.slice(0, 300)}\nCheck column/variable spelling, unmatched parentheses or quotes, grouping rules, and input types for ${mode}.`
        : `No active runtime error detected yet. Run your ${mode} code first to capture stderr or row-diff diagnostics.`;
      break;
    case 'Find Edge Cases':
      reply = `High-signal edge cases for "${problemTitle}":\n- Empty input table or empty list/array.\n- NULL values in join keys, timestamps, or numeric aggregations.\n- Exact ties in ranking or ordering columns.\n- Duplicate event IDs or late-arriving timestamps.\n- Single-row or single-partition boundary cases.`;
      break;
    case 'Optimize':
      reply = `Optimization checklist for ${mode}:\n- Filter rows and prune unused columns as early as possible.\n- Avoid correlated subqueries or nested O(N^2) loops when a window function, hash map, or join solves it in one pass.\n- Consider partitioning/clustering keys, broadcast joins for small lookup tables, and skew mitigation for hot keys.`;
      break;
    case 'Time Complexity':
      reply =
        mode === 'SQL' || mode === 'PySpark'
          ? 'Analyze scan cost (bytes/partitions read), shuffle cost (hash partition on join/group keys), and sort cost (O(N log N) per partition for ORDER BY / Window). Aim to minimize shuffle stages.'
          : 'Count passes over the input and auxiliary memory. Hash maps give O(N) time / O(N) space; sorting or heaps take O(N log N); nested loops take O(N^2).';
      break;
    case 'Compare Approach':
      reply = `1. Brute force: straightforward nested scan or correlated subquery — easy to reason about, poor scaling.\n2. Clean optimal: single-pass hash map / window / CTE pipeline — predictable latency and clear edge-case handling.\n3. Production scale: add idempotency, partition pruning, skew awareness, and explicit DQ assertions.`;
      break;
    case 'Explain':
    default:
      reply = `For "${problemTitle}" (${mode}), clarify the exact output grain, tie-breaking rules, NULL semantics, and duplicate handling before coding. Build and verify the happy path first, then layer edge-case checks.`;
      break;
  }

  return {
    reply,
    model: 'offline-fallback',
    source: 'offline-fallback',
    solutionGated,
    notice: `Offline fallback active (${reason}).`,
  };
}

export async function askGeminiTutor(payload: AiRequestPayload): Promise<AiReply> {
  const solutionGated = payload.action === 'Hint 1' || payload.action === 'Hint 2';
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return buildOfflineFallback(payload, 'offline mode');
  }
  try {
    const res = await fetch('/api/gemini', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const data = (await res.json()) as {
      reply?: string;
      model?: string;
      error?: string;
      solutionGated?: boolean;
    };

    if (!res.ok || !data.reply) {
      return buildOfflineFallback(payload, data.error || `HTTP ${res.status}`);
    }

    return {
      reply: data.reply,
      model: data.model || 'gemini-helium',
      source: 'live',
      solutionGated: Boolean(data.solutionGated ?? solutionGated),
    };
  } catch {
    return buildOfflineFallback(payload, 'network unavailable');
  }
}
