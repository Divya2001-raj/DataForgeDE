import { ComplexityAttempt, Problem } from './types';
import { getEffectiveTrack } from './executionTrack';

export const TIME_COMPLEXITY_OPTIONS = [
  'O(1)',
  'O(log n)',
  'O(n)',
  'O(n log n)',
  'O(n²)',
  'Custom',
] as const;

export const SPACE_COMPLEXITY_OPTIONS = [
  'O(1)',
  'O(log n)',
  'O(n)',
  'O(n²)',
  'Custom',
] as const;

/**
 * Normalizes a Big-O or descriptive complexity string so casing, whitespace,
 * Unicode superscripts (`²`), `^2`, and multiplication punctuation don't cause false mismatches.
 */
export function normalizeComplexity(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/[×·*]/g, ' ')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\s+/g, ' ')
    .replace(/o\(\s*/g, 'o(')
    .replace(/\s*\)/g, ')')
    .replace(/log\s+n/g, 'logn')
    .replace(/n\s+logn/g, 'nlogn')
    .replace(/k\s+logn/g, 'klogn')
    .replace(/n\s*\^?\s*2/g, 'n^2')
    .replace(/n\s*\+\s*m/g, 'n+m')
    .replace(/m\s*\+\s*n/g, 'n+m');
}

function extractPrimaryBigO(raw: string): string | null {
  const norm = normalizeComplexity(raw);
  const match = norm.match(/o\([^)]+\)/);
  return match ? match[0] : null;
}

/**
 * Compares a user-selected complexity expression against a target string.
 * Matches exact normalized strings OR matching primary Big-O token (e.g., `O(n)` matches
 * `"O(n) scan, hash aggregate"` or `"O(n) tokens per record"`).
 */
export function compareComplexity(userRaw: string, targetRaw?: string): boolean | null {
  const userTrim = userRaw.trim();
  const targetTrim = (targetRaw ?? '').trim();
  if (!userTrim || !targetTrim) return null;

  const userNorm = normalizeComplexity(userTrim);
  const targetNorm = normalizeComplexity(targetTrim);
  if (userNorm === targetNorm) return true;

  const userBigO = extractPrimaryBigO(userTrim);
  const targetBigO = extractPrimaryBigO(targetTrim);
  if (userBigO && targetBigO) {
    if (userBigO === targetBigO) return true;
    // Allow close multi-variable equivalence (e.g., user selects O(n) for O(n + m) scan or O(n log k))
    if (userBigO === 'o(n)' && /^o\((n\+m|n\+k|v\+e|r\+s)\)$/.test(targetBigO)) return true;
    if (userBigO === 'o(nlogn)' && /^o\((nlogk|nlogn\+m|nlogn\+mlogm)\)$/.test(targetBigO)) {
      return true;
    }
    if (userBigO === 'o(1)' && targetBigO === 'o(1)') return true;
    // Check if the user's Big-O appears directly as a primary alternative in target (e.g. "O(n) or O(n log n)")
    const allTargetTokens: string[] = targetNorm.match(/o\([^)]+\)/g) ?? [];
    if (allTargetTokens.includes(userBigO)) return true;
  }

  return false;
}

export function evaluateComplexityAttempt(
  userTime: string,
  userSpace: string,
  note: string | undefined,
  problem: Pick<Problem, 'targetTimeComplexity' | 'targetSpaceComplexity'>
): ComplexityAttempt {
  const timeComplexity = userTime.trim();
  const spaceComplexity = userSpace.trim();
  const timeMatched = compareComplexity(timeComplexity, problem.targetTimeComplexity);
  const spaceMatched = compareComplexity(spaceComplexity, problem.targetSpaceComplexity);

  let matched: boolean | null = null;
  if (timeMatched !== null && spaceMatched !== null) {
    matched = timeMatched && spaceMatched;
  } else if (timeMatched !== null) {
    matched = timeMatched;
  } else if (spaceMatched !== null) {
    matched = spaceMatched;
  }

  return {
    timeComplexity,
    spaceComplexity,
    note: note?.trim() ? note.trim() : undefined,
    timeMatched,
    spaceMatched,
    matched,
    checkedAt: new Date().toISOString(),
  };
}

function deriveSqlComplexity(p: Problem): {
  targetTimeComplexity: string;
  targetSpaceComplexity: string;
  complexityQuestion: string;
  complexityAnswer: string;
} {
  const src = `${p.sqlExpectedQuery ?? ''}\n${p.solutionCode ?? ''}\n${p.topic}`.toUpperCase();
  const hasWindow = /\bOVER\s*\(/.test(src);
  const hasOrderBy = /\bORDER\s+BY\b/.test(src) || hasWindow;
  const hasJoin = /\bJOIN\b/.test(src);
  const hasGroupOrDistinct = /\bGROUP\s+BY\b|\bDISTINCT\b/.test(src);
  const hasSelfJoin = /FROM\s+(\w+)\s+\w+[\s\S]*JOIN\s+\1\b/.test(src);
  const hasRecursive = /\bWITH\s+RECURSIVE\b/.test(src);
  const hasCorrelated = /\bEXISTS\s*\(|\bIN\s*\(\s*SELECT\b/.test(src);

  if (hasRecursive) {
    return {
      targetTimeComplexity: 'O(n log n) iterative expansion',
      targetSpaceComplexity: 'O(n) working-table state',
      complexityQuestion:
        'What is the scan/expansion complexity of this recursive query, and what prevents runaway cycles or memory spill?',
      complexityAnswer:
        'Each recursion level scans the frontier rows and appends to the working table (`O(n)` to `O(n log n)` depending on depth and dedup). Guard depth or use `UNION` (not `UNION ALL`) to prevent cycles.',
    };
  }
  if (hasSelfJoin && !hasWindow) {
    return {
      targetTimeComplexity: 'O(n log n) or O(n²) without index',
      targetSpaceComplexity: 'O(n) join build/sort buffer',
      complexityQuestion:
        'What is the time and space complexity of your SQL approach? Explain the self-join or window alternative bottleneck.',
      complexityAnswer:
        'A self-join without an index or partition key can degrade toward `O(n²)` pairwise comparisons (or `O(n log n)` merge join when sorted). Consider replacing range/adjacent self-joins with `LAG`/`LEAD` window functions when possible.',
    };
  }
  if (hasWindow) {
    return {
      targetTimeComplexity: 'O(n log n) partition sort & window pass',
      targetSpaceComplexity: 'O(n) partition buffer',
      complexityQuestion:
        'What is the time and space complexity of your SQL query? Which clause creates the dominant sort/shuffle bottleneck?',
      complexityAnswer:
        'Window functions sort each `PARTITION BY` slice by the `ORDER BY` key (`O(n log n)` time, `O(n)` partition memory/spill). Filtering early in a CTE or matching a clustering/index key trims the sort set.',
    };
  }
  if (hasJoin && hasGroupOrDistinct) {
    return {
      targetTimeComplexity: 'O(n + m) hash join & aggregate',
      targetSpaceComplexity: 'O(min(n, m) + g) hash tables',
      complexityQuestion:
        'What is the time and space complexity of this join + aggregation? Identify the dominant memory/shuffle step.',
      complexityAnswer:
        'A hash join runs in `O(n + m)` time keeping the smaller build side in memory (`O(min(n, m))`), plus `O(g)` for distinct group keys (`g`). Pre-filtering and pre-aggregating before joining prevents fan-out and spill.',
    };
  }
  if (hasJoin || hasCorrelated) {
    return {
      targetTimeComplexity: hasOrderBy ? 'O(n log n) join & sort' : 'O(n + m) hash join / anti-join',
      targetSpaceComplexity: 'O(min(n, m)) hash build side',
      complexityQuestion:
        'What is the time and space complexity of your join/anti-join approach, and what avoids a nested-loop bottleneck?',
      complexityAnswer:
        'With hash join or `NOT EXISTS` semi-join execution, scanning takes `O(n + m)` time and `O(min(n, m))` memory for the build side (plus `O(n log n)` if sorting the final output). Avoid unindexed correlated subqueries that fall back to `O(n · m)`.',
    };
  }
  if (hasGroupOrDistinct) {
    return {
      targetTimeComplexity: hasOrderBy ? 'O(n log n) hash aggregate & sort' : 'O(n) scan, hash aggregate',
      targetSpaceComplexity: 'O(g) distinct groups',
      complexityQuestion:
        'What is the scan, aggregation, and sort complexity of your query? What determines memory usage?',
      complexityAnswer:
        'Scanning inputs takes `O(n)` time and hash aggregation uses `O(g)` memory for `g` distinct groups. If an `ORDER BY` sorts the grouped output, add `O(g log g)` (or `O(n log n)` worst case).',
    };
  }
  if (hasOrderBy) {
    return {
      targetTimeComplexity: 'O(n log n) scan & sort',
      targetSpaceComplexity: 'O(n) sort buffer',
      complexityQuestion:
        'What is the time and space complexity of this query? Explain the effect of `ORDER BY` / `LIMIT`.',
      complexityAnswer:
        'Sorting `n` matching rows takes `O(n log n)` time and `O(n)` buffer space (reduced to `O(n log k)` time and `O(k)` space when `LIMIT k` enables a top-k heap or an index supplies order).',
    };
  }
  return {
    targetTimeComplexity: 'O(n) full scan',
    targetSpaceComplexity: 'O(1) streaming filter',
    complexityQuestion:
      'What is the scan complexity of this query, and how do predicates/indexes reduce the work?',
    complexityAnswer:
      'A linear filter/projection streams rows in `O(n)` time and `O(1)` extra working memory per row. Partition pruning or a selective index reduces `n` to only matching blocks.',
  };
}

function derivePySparkComplexity(p: Problem): {
  targetTimeComplexity: string;
  targetSpaceComplexity: string;
  complexityQuestion: string;
  complexityAnswer: string;
} {
  const text = `${p.solutionCode ?? ''}\n${(p.pysparkRules ?? []).map((r) => r.label).join(' ')}\n${p.topic}`.toLowerCase();
  const hasBroadcast = /\bbroadcast\b/.test(text);
  const hasWindow = /\bwindow\b|row_number|dense_rank|lag\(|lead\(/.test(text);
  const hasJoin = /\b\.join\b/.test(text);
  const hasGroup = /groupby|dropduplicates|distinct|agg\(/.test(text);
  const hasSort = /orderby|\.sort\(/.test(text);
  const hasExplode = /explode/.test(text);
  const hasRepartition = /repartition\(/.test(text);

  if (hasBroadcast && hasJoin) {
    return {
      targetTimeComplexity: 'O(n + m) map-side broadcast join',
      targetSpaceComplexity: 'O(m) broadcast dim per executor',
      complexityQuestion:
        'What is the compute and shuffle/memory complexity of this PySpark job? Why is broadcast safe or risky here?',
      complexityAnswer:
        'A broadcast hash join avoids shuffling the large fact table (`O(n + m)` time across executors, zero wide shuffle on fact). Each executor holds `O(m)` memory for the small dimension — unsafe if `m` exceeds driver/executor broadcast thresholds.',
    };
  }
  if (hasWindow) {
    return {
      targetTimeComplexity: 'O(n log n) shuffle & partition sort',
      targetSpaceComplexity: 'O(n) shuffle + partition state',
      complexityQuestion:
        'What is the time, shuffle, and memory complexity of this PySpark window transformation?',
      complexityAnswer:
        'Windowing triggers a wide shuffle by `partitionBy` followed by an in-partition sort (`O(n log n)` time, `O(n)` disk/RAM shuffle footprint). Skewed partition keys can bottleneck a single executor and cause OOM/spill.',
    };
  }
  if (hasJoin) {
    return {
      targetTimeComplexity: 'O(n log n + m log m) sort-merge join',
      targetSpaceComplexity: 'O(n + m) full shuffle',
      complexityQuestion:
        'What shuffle and memory costs does this PySpark join incur, and how would you mitigate skew?',
      complexityAnswer:
        'A standard shuffle join (Sort-Merge Join) shuffles and sorts both sides (`O(n log n + m log m)` time, `O(n + m)` network/disk shuffle). Use `broadcast()` if one side is small, or salting/AQE for skewed keys.',
    };
  }
  if (hasGroup || hasRepartition) {
    return {
      targetTimeComplexity: hasSort ? 'O(n log n) shuffle, agg & sort' : 'O(n) map-side agg + shuffle',
      targetSpaceComplexity: 'O(g) shuffle state',
      complexityQuestion:
        'What is the time and shuffle/memory complexity of your PySpark aggregation/repartition step?',
      complexityAnswer:
        'Hash aggregations perform partial map-side combine followed by a shuffle across distinct keys (`O(n)` linear scan, `O(g)` shuffle memory for `g` groups; add `O(g log g)` if globally sorted). High-cardinality `repartition()` moves all `n` rows over the network.',
    };
  }
  if (hasExplode) {
    return {
      targetTimeComplexity: 'O(n · k) row expansion',
      targetSpaceComplexity: 'O(1) streaming per partition',
      complexityQuestion:
        'How does `explode` / nested flattening affect row count, time, and memory complexity?',
      complexityAnswer:
        'Flattening nested arrays is a narrow transformation running in `O(n · k)` time where `k` is average array length (`O(1)` shuffle), though output volume multiplies sharply before downstream joins or aggregations.',
    };
  }
  return {
    targetTimeComplexity: hasSort ? 'O(n log n) range sort' : 'O(n) narrow partition scan',
    targetSpaceComplexity: hasSort ? 'O(n) shuffle spill' : 'O(1) pipelined per task',
    complexityQuestion:
      'What is the compute and shuffle complexity of this PySpark transformation (narrow vs. wide)?',
    complexityAnswer: hasSort
      ? 'Global ordering (`orderBy`/`sort`) is a wide transformation requiring a range-partition shuffle (`O(n log n)` time, `O(n)` shuffle memory).'
      : 'Narrow transformations (`filter`, `select`, `withColumn`, `coalesce`) pipeline in `O(n)` time and `O(1)` shuffle space with predicate/column pushdown.',
  };
}

function derivePythonComplexity(p: Problem): {
  targetTimeComplexity: string;
  targetSpaceComplexity: string;
  complexityQuestion: string;
  complexityAnswer: string;
} {
  const code = `${p.solutionCode ?? ''}\n${p.topic}\n${p.prompt}`.toLowerCase();
  const hasSort = /sorted\(|\.sort\(/.test(code);
  const hasHeap = /heapq|heappush|nlargest|nsmallest/.test(code);
  const hasNestedLoop = /for\s+.*:\s*\n\s+for\s+/.test(p.solutionCode ?? '');
  const hasDictOrSet = /dict|set\(|defaultdict|counter|\{\}/.test(code);
  const hasYield = /\byield\b|generator|streaming/.test(code);

  if (hasNestedLoop) {
    return {
      targetTimeComplexity: 'O(n²)',
      targetSpaceComplexity: hasDictOrSet ? 'O(n)' : 'O(1)',
      complexityQuestion:
        'What is the time and space complexity of your Python solution? Can you eliminate the nested loop bottleneck?',
      complexityAnswer:
        'The nested loop runs in `O(n²)` worst-case time (`O(n)` space if storing auxiliary maps, else `O(1)`). Hash indexing or pre-sorting often improves this to `O(n)` or `O(n log n)`.',
    };
  }
  if (hasHeap) {
    return {
      targetTimeComplexity: 'O(n log k)',
      targetSpaceComplexity: 'O(k)',
      complexityQuestion:
        'What is the time and space complexity of maintaining a bounded heap/top-k structure in Python?',
      complexityAnswer:
        'Processing `n` items with a size-`k` heap takes `O(n log k)` time and `O(k)` memory — strictly better than sorting all `n` elements when `k << n`.',
    };
  }
  if (hasSort) {
    return {
      targetTimeComplexity: 'O(n log n)',
      targetSpaceComplexity: hasDictOrSet ? 'O(n)' : 'O(n)',
      complexityQuestion:
        'What is the time and space complexity of your Python approach? Explain the dominant sort/memory cost.',
      complexityAnswer:
        'Python’s Timsort dominates time at `O(n log n)` and uses `O(n)` auxiliary memory for sorted/output collections. Check whether a single-pass hash map can drop this to `O(n)`.',
    };
  }
  if (hasYield) {
    return {
      targetTimeComplexity: 'O(n)',
      targetSpaceComplexity: 'O(1)',
      complexityQuestion:
        'What is the time and memory complexity of a streaming generator approach vs. loading everything into memory?',
      complexityAnswer:
        'Streaming with a generator visits every record once in `O(n)` time while holding only `O(1)` working state per item (or `O(b)` for batch size `b`), avoiding `O(n)` memory spikes on large files.',
    };
  }
  return {
    targetTimeComplexity: 'O(n)',
    targetSpaceComplexity: hasDictOrSet ? 'O(n)' : 'O(1)',
    complexityQuestion:
      'What is the time and space complexity of your Python approach? Explain any hash/buffer or parsing cost.',
    complexityAnswer: hasDictOrSet
      ? 'A single pass with hash map/set lookups gives `O(n)` average time and `O(n)` auxiliary space for distinct keys or output records.'
      : 'Scanning and transforming each item once takes `O(n)` time with `O(1)` extra working state (excluding the returned output list).',
  };
}

/**
 * Attaches targetTimeComplexity, targetSpaceComplexity, complexityQuestion, and
 * complexityAnswer across SQL, Python, DSA, PySpark, AI / GenAI, and code-round Senior DE
 * problems without overwriting any explicitly authored fields.
 */
export function enrichProblemComplexity(p: Problem): Problem {
  const effectiveTrack = getEffectiveTrack(p);
  const applies =
    effectiveTrack === 'SQL' ||
    effectiveTrack === 'Python' ||
    effectiveTrack === 'DSA' ||
    effectiveTrack === 'PySpark' ||
    effectiveTrack === 'AI / GenAI';

  if (!applies) return p;

  if (
    p.targetTimeComplexity &&
    p.targetSpaceComplexity &&
    p.complexityQuestion &&
    p.complexityAnswer
  ) {
    return p;
  }

  let derived: {
    targetTimeComplexity: string;
    targetSpaceComplexity: string;
    complexityQuestion: string;
    complexityAnswer: string;
  };

  if (effectiveTrack === 'DSA') {
    const tc = p.targetTimeComplexity ?? p.timeComplexity ?? 'O(n)';
    const sc = p.targetSpaceComplexity ?? p.spaceComplexity ?? 'O(n)';
    derived = {
      targetTimeComplexity: tc,
      targetSpaceComplexity: sc,
      complexityQuestion:
        'What is the time and space complexity of your optimal algorithm? Explain the dominant loop, recursion stack, or data structure.',
      complexityAnswer: `Target complexity: ${tc} time, ${sc} space (${p.topic}). Analyze worst-case input size, auxiliary hash/heap/stack storage, and whether sorting or nested iteration can be avoided.`,
    };
  } else if (effectiveTrack === 'SQL') {
    derived = deriveSqlComplexity(p);
  } else if (effectiveTrack === 'PySpark') {
    derived = derivePySparkComplexity(p);
  } else if (effectiveTrack === 'Python') {
    derived = derivePythonComplexity(p);
  } else {
    // AI / GenAI fallback if an item lacks explicit metadata
    derived = {
      targetTimeComplexity: 'O(n) tokens / linear pass',
      targetSpaceComplexity: 'O(n) context / index state',
      complexityQuestion:
        'What is the token, latency, or API round-trip complexity of this design as corpus/request size grows?',
      complexityAnswer:
        'Aim for linear `O(n)` chunk/batch work with bounded context windows (`O(k)` top-k tokens) and minimal serial LLM round-trips.',
    };
  }

  return {
    ...p,
    targetTimeComplexity: p.targetTimeComplexity ?? derived.targetTimeComplexity,
    targetSpaceComplexity: p.targetSpaceComplexity ?? derived.targetSpaceComplexity,
    complexityQuestion: p.complexityQuestion ?? derived.complexityQuestion,
    complexityAnswer: p.complexityAnswer ?? derived.complexityAnswer,
  };
}
