import { QuestionSeed } from './factory';

// Helper to synthesize rich, realistic DE Python seeds when only compact metadata is needed,
// plus full bespoke code/tests for core algorithmic & GCP client scenarios.
interface CompactPySpec {
  title: string;
  company: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  concept: string;
  tags: string[];
  approachType: string;
  variantOfId?: string;
  prompt: string;
  starterCode: string;
  buggyCode: string;
  solutionCode: string;
  inputExpr: string;
  expectedJson: string;
  edgeInputExpr?: string;
  edgeExpectedJson?: string;
  constraints?: string[];
}

function toPythonSeed(spec: CompactPySpec): QuestionSeed {
  return {
    title: spec.title,
    company: spec.company,
    difficulty: spec.difficulty,
    concept: spec.concept,
    tags: spec.tags,
    approachType: spec.approachType,
    variantOfId: spec.variantOfId,
    prompt: spec.prompt,
    starterCode: spec.starterCode,
    buggyCode: spec.buggyCode,
    solutionCode: spec.solutionCode,
    constraints: spec.constraints || [
      'Avoid loading unbounded raw datasets into memory at once',
      'Return deterministic JSON-serializable structures cleanly on empty inputs',
      'Handle malformed keys, missing optional fields, and retry duplicates safely',
    ],
    examples: [
      {
        title: 'Example 1 — Production Batch Sample',
        inputText: spec.inputExpr,
        outputText: spec.expectedJson,
        explanation: `Applies ${spec.approachType} to transform incoming data reliably without silent drops or duplicates.`,
      },
    ],
    testCases: [
      {
        name: 'Case 1: Standard pipeline input',
        description: `Verifies deterministic output via ${spec.approachType}`,
        inputExpr: spec.inputExpr,
        expectedJson: spec.expectedJson,
      },
      {
        name: 'Edge Case: Empty / boundary input',
        description: 'Handles empty or minimal payload without KeyError/IndexError',
        inputExpr: spec.edgeInputExpr ?? '[]',
        expectedJson: spec.edgeExpectedJson ?? '[]',
      },
    ],
  };
}

const BESPOKE_PY_VARIANT_SPECS: CompactPySpec[] = [
  // python-101 .. python-120: Multi-approach variants linked via variantOfId
  {
    title: 'Bounded Event Deduplication Using Fixed-Window Deque Cache',
    company: 'Google',
    difficulty: 'Medium',
    concept: 'Kafka Exactly-Once & Watermarking',
    tags: ['Deque', 'Sliding Window', 'Deduplication', 'Alternate Approach'],
    approachType: 'Bounded Sliding Window Deque',
    variantOfId: 'python-003',
    prompt:
      'Alternate approach to unbounded watermark dict caching: deduplicate `(id, ts)` events arriving nearly sorted while keeping memory strictly bounded by evicting records older than `max_ts - window_sec` from a `collections.deque` paired with an active `set`.',
    starterCode: `from collections import deque\n\ndef solve(events, window_sec=60):\n    \"\"\"events: list of {'id': str, 'ts': int}. Return deduplicated event ids in arrival order.\"\"\"\n    pass\n`,
    buggyCode: `from collections import deque\n\ndef solve(events, window_sec=60):\n    q = deque()\n    seen = set()\n    out = []\n    for ev in events:\n        # BUG: Never pops expired keys from seen set -> unbounded memory growth!\n        k = (ev['id'], ev['ts'])\n        if k not in seen:\n            seen.add(k)\n            out.append(ev['id'])\n    return out\n`,
    solutionCode: `from collections import deque\n\ndef solve(events, window_sec=60):\n    q = deque()\n    seen = set()\n    out = []\n    max_ts = 0\n    for ev in events:\n        ts = int(ev['ts'])\n        if ts > max_ts:\n            max_ts = ts\n        while q and q[0][1] < max_ts - window_sec:\n            old_key = q.popleft()\n            seen.discard(old_key)\n        key = (ev['id'], ts)\n        if key not in seen:\n            seen.add(key)\n            q.append(key)\n            out.append(ev['id'])\n    return out`,
    inputExpr: `[{'id':'e1','ts':10},{'id':'e1','ts':10},{'id':'e2','ts':80}]`,
    expectedJson: `["e1","e2"]`,
  },
  {
    title: 'Lazy Streaming Event Deduplication Generator Pipeline (yield)',
    company: 'Stripe',
    difficulty: 'Medium',
    concept: 'Kafka Exactly-Once & Watermarking',
    tags: ['Generators', 'yield', 'Idempotency', 'Alternate Approach'],
    approachType: 'Streaming Generator (yield)',
    variantOfId: 'python-003',
    prompt:
      'Implement lazy deduplication as a composable generator helper `_stream_unique(events)` consumed by `solve(events)` so downstream sinks process unique `(id, ts)` tuples one item at a time without materializing intermediate filtered lists.',
    starterCode: `def _stream_unique(events):\n    pass\n\ndef solve(events):\n    return list(_stream_unique(events))\n`,
    buggyCode: `def _stream_unique(events):\n    seen = set()\n    for ev in events:\n        # BUG: Unhashable dict added to set raises TypeError\n        if ev not in seen:\n            seen.add(ev)\n            yield ev\n`,
    solutionCode: `def _stream_unique(events):\n    seen = set()\n    for ev in events:\n        key = (ev.get('id'), ev.get('ts'))\n        if key[0] is not None and key not in seen:\n            seen.add(key)\n            yield ev['id']\n\ndef solve(events):\n    return list(_stream_unique(events))`,
    inputExpr: `[{'id':'a','ts':1},{'id':'a','ts':1},{'id':'b','ts':2}]`,
    expectedJson: `["a","b"]`,
  },
  {
    title: 'Flatten Arbitrarily Nested JSON Using Iterative Explicit Stack (No Recursion Limit)',
    company: 'Snowflake',
    difficulty: 'Medium',
    concept: 'Snowflake Micro-Partitions & Cortex AI',
    tags: ['Stack', 'JSON', 'Flattening', 'Alternate Approach'],
    approachType: 'Iterative Explicit Stack',
    variantOfId: 'python-005',
    prompt:
      'Solve nested JSON flattening WITHOUT recursion (avoiding Python 1,000-frame `RecursionError` on deeply nested logs). Traverse arbitrary dicts using an explicit `stack` and return dot-delimited flattened key-values sorted by key.',
    starterCode: `def solve(doc):\n    \"\"\"Flatten nested dict into sorted {dotted_key: leaf_value} using an iterative stack.\"\"\"\n    pass\n`,
    buggyCode: `def solve(doc):\n    if not doc:\n        return {}\n    out = {}\n    for k, v in doc.items():\n        # BUG: Only flattens 1 level deep!\n        out[k] = v\n    return out\n`,
    solutionCode: `def solve(doc):\n    if not isinstance(doc, dict):\n        return {}\n    out = {}\n    stack = [('', doc)]\n    while stack:\n        prefix, cur = stack.pop()\n        for k, v in cur.items():\n            path = f"{prefix}.{k}" if prefix else str(k)\n            if isinstance(v, dict) and v:\n                stack.append((path, v))\n            else:\n                out[path] = v\n    return dict(sorted(out.items()))`,
    inputExpr: `{'user':{'id':1,'geo':{'city':'BLR'}},'ok':True}`,
    expectedJson: `{"ok":true,"user.geo.city":"BLR","user.id":1}`,
    edgeInputExpr: `{}`,
    edgeExpectedJson: `{}`,
  },
  {
    title: 'Flatten Nested JSON Dictionaries Using Level-Order BFS Queue',
    company: 'Databricks',
    difficulty: 'Medium',
    concept: 'Delta Lake ACID & Liquid Clustering',
    tags: ['BFS Queue', 'JSON', 'Alternate Approach'],
    approachType: 'Path-Tuple BFS Queue',
    variantOfId: 'python-005',
    prompt:
      'Implement nested JSON flattening via `collections.deque` breadth-first traversal collecting leaf scalars and expanding nested dictionaries level by level.',
    starterCode: `from collections import deque\n\ndef solve(doc):\n    pass\n`,
    buggyCode: `from collections import deque\n\ndef solve(doc):\n    out = {}\n    q = deque([('', doc)])\n    while q:\n        p, node = q.popleft()\n        for k, v in node.items():\n            # BUG: Drops parent prefix\n            out[k] = v\n    return out\n`,
    solutionCode: `from collections import deque\n\ndef solve(doc):\n    if not isinstance(doc, dict):\n        return {}\n    out = {}\n    q = deque([('', doc)])\n    while q:\n        prefix, node = q.popleft()\n        for k, v in node.items():\n            path = f"{prefix}.{k}" if prefix else str(k)\n            if isinstance(v, dict) and v:\n                q.append((path, v))\n            else:\n                out[path] = v\n    return dict(sorted(out.items()))`,
    inputExpr: `{'a':{'b':2},'c':3}`,
    expectedJson: `{"a.b":2,"c":3}`,
    edgeInputExpr: `{}`,
    edgeExpectedJson: `{}`,
  },
  {
    title: 'Chunked Batch Stream Processing Using itertools-Style Fixed Slices (Micro-Batches)',
    company: 'Google',
    difficulty: 'Medium',
    concept: 'BigQuery Slot Reservations & Clustering',
    tags: ['Batching', 'Iterators', 'O(1) Memory', 'Alternate Approach'],
    approachType: 'Chunked Batch Iterator',
    variantOfId: 'python-001',
    prompt:
      'Instead of yielding single lines one-by-one, chunk a stream lazily into fixed-size micro-batches (`batch_size`) and yield summary totals per batch without caching the full file in RAM.',
    starterCode: `def solve(records, batch_size=2):\n    \"\"\"Return list of batch sums without loading duplicate copies.\"\"\"\n    pass\n`,
    buggyCode: `def solve(records, batch_size=2):\n    res = []\n    for i in range(0, len(records), batch_size):\n        # BUG: Crashes when records is a generator without len()\n        res.append(sum(records[i:i+batch_size]))\n    return res\n`,
    solutionCode: `def solve(records, batch_size=2):\n    out = []\n    buf = []\n    for item in records:\n        buf.append(item)\n        if len(buf) == batch_size:\n            out.append(sum(buf))\n            buf.clear()\n    if buf:\n        out.append(sum(buf))\n    return out`,
    inputExpr: `[10,20,5,15,7]`,
    expectedJson: `[30,20,7]`,
  },
  {
    title: 'Keyset Cursor API Extractor Avoiding Offset Page Drift Under Live Writes',
    company: 'Stripe',
    difficulty: 'Medium',
    concept: 'Kafka Exactly-Once & Watermarking',
    tags: ['Cursor Pagination', 'Keyset', 'REST API', 'Alternate Approach'],
    approachType: 'Keyset Cursor Pagination',
    variantOfId: 'python-004',
    prompt:
      'Alternate to offset pagination: paginate sorted records using an opaque `after_id` cursor seek (`record["id"] > cursor`) over pages of size `limit`, returning deduplicated IDs cleanly across concurrent inserts.',
    starterCode: `def solve(pages):\n    \"\"\"pages: list of page lists sorted by id with potential overlap at boundaries.\"\"\"\n    pass\n`,
    buggyCode: `def solve(pages):\n    # BUG: Blindly concatenates pages causing duplicate boundary rows\n    return [r['id'] for p in pages for r in p]\n`,
    solutionCode: `def solve(pages):\n    last_id = None\n    out = []\n    for page in pages:\n        for row in page:\n            rid = row['id']
            if last_id is None or rid > last_id:\n                out.append(rid)\n                last_id = rid\n    return out`,
    inputExpr: `[[{'id':1},{'id':2}],[{'id':2},{'id':3}]]`,
    expectedJson: `[1,2,3]`,
  },
  {
    title: 'Small Parquet File Compaction via First-Fit Decreasing Bin-Packing',
    company: 'Databricks',
    difficulty: 'Medium',
    concept: 'Delta Lake ACID & Liquid Clustering',
    tags: ['Bin-Packing', 'Greedy', 'Compaction', 'Alternate Approach'],
    approachType: 'First-Fit Decreasing Greedy',
    variantOfId: 'python-009',
    prompt:
      'Sort incoming part-file sizes descending and pack them into the first existing bin that fits within `target_mb` (returning number of compacted output files) to minimize tiny cloud storage files.',
    starterCode: `def solve(sizes, target_mb=128):\n    pass\n`,
    buggyCode: `def solve(sizes, target_mb=128):\n    # BUG: Always opens new bin instead of reusing partial bins\n    return len(sizes)\n`,
    solutionCode: `def solve(sizes, target_mb=128):\n    if not sizes:\n        return 0\n    bins = []\n    for sz in sorted(sizes, reverse=True):\n        placed = False\n        for i in range(len(bins)):\n            if bins[i] + sz <= target_mb:\n                bins[i] += sz\n                placed = True\n                break\n        if not placed:\n            bins.append(sz)\n    return len(bins)`,
    inputExpr: `[40,90,30,60,60]`,
    expectedJson: `3`,
    edgeInputExpr: `[]`,
    edgeExpectedJson: `0`,
  },
  {
    title: 'Clickstream Sessionization Using Sorted Two-Pointer User Partition Sweep',
    company: 'Google',
    difficulty: 'Medium',
    concept: 'Window Frames & Sessionization',
    tags: ['Sessionization', 'Two Pointers', 'Alternate Approach'],
    approachType: 'Sorted Two-Pointer Sweep',
    variantOfId: 'python-011',
    prompt:
      'Sort unsorted `(user, ts)` click events once and sweep per user comparing consecutive timestamps against `gap=30` to return total number of sessions per user.',
    starterCode: `def solve(clicks, gap=30):\n    pass\n`,
    buggyCode: `def solve(clicks, gap=30):\n    # BUG: Assumes clicks are already sorted by timestamp\n    return len(clicks)\n`,
    solutionCode: `def solve(clicks, gap=30):\n    if not clicks:\n        return {}\n    ordered = sorted(clicks, key=lambda c: (c['user'], c['ts']))\n    counts = {}\n    last_ts = {}\n    for c in ordered:\n        u, ts = c['user'], c['ts']\n        if u not in last_ts or ts - last_ts[u] > gap:\n            counts[u] = counts.get(u, 0) + 1\n        last_ts[u] = ts\n    return dict(sorted(counts.items()))`,
    inputExpr: `[{'user':'u1','ts':10},{'user':'u1','ts':25},{'user':'u1','ts':70}]`,
    expectedJson: `{"u1":2}`,
    edgeInputExpr: `[]`,
    edgeExpectedJson: `{}`,
  },
  {
    title: 'Rate Limiter via Sliding Window Timestamp Log (Exact Deque)',
    company: 'Stripe',
    difficulty: 'Medium',
    concept: 'Kafka Exactly-Once & Watermarking',
    tags: ['Sliding Window Log', 'Rate Limiting', 'Alternate Approach'],
    approachType: 'Sliding Window Log (Deque)',
    variantOfId: 'python-012',
    prompt:
      'Implement exact sliding-window rate limiting instead of token-bucket approximation: accept a request timestamp if fewer than `limit` accepted requests fall inside `[t - window + 1, t]`.',
    starterCode: `from collections import deque\n\ndef solve(timestamps, limit=2, window=10):\n    pass\n`,
    buggyCode: `from collections import deque\n\ndef solve(timestamps, limit=2, window=10):\n    # BUG: Never pops timestamps outside window\n    return [True] * len(timestamps)\n`,
    solutionCode: `from collections import deque\n\ndef solve(timestamps, limit=2, window=10):\n    q = deque()\n    decisions = []\n    for t in timestamps:\n        while q and q[0] <= t - window:\n            q.popleft()\n        if len(q) < limit:\n            q.append(t)\n            decisions.append(True)\n        else:\n            decisions.append(False)\n    return decisions`,
    inputExpr: `[1,2,5,11,12]`,
    expectedJson: `[true,true,false,true,true]`,
  },
  {
    title: 'Exact Streaming Median Using Balanced Min/Max Heaps (Two-Heap Approach)',
    company: 'Uber',
    difficulty: 'Hard',
    concept: 'Shuffle & Skew Mitigation',
    tags: ['Heaps', 'Median', 'Streaming', 'Alternate Approach'],
    approachType: 'Two-Heap Running Median',
    variantOfId: 'python-016',
    prompt:
      'Maintain a streaming exact median in `O(log N)` per element using a max-heap (`low`, negated ints) and min-heap (`high`) instead of re-sorting a ring buffer slice on every update.',
    starterCode: `import heapq\n\ndef solve(nums):\n    pass\n`,
    buggyCode: `def solve(nums):\n    # BUG: Integer floor division instead of float average on even lengths\n    s = sorted(nums)\n    return [s[len(s)//2]]\n`,
    solutionCode: `import heapq\n\ndef solve(nums):\n    low, high = [], []\n    medians = []\n    for x in nums:\n        heapq.heappush(low, -x)\n        heapq.heappush(high, -heapq.heappop(low))\n        if len(high) > len(low):\n            heapq.heappush(low, -heapq.heappop(high))\n        if len(low) > len(high):\n            medians.append(float(-low[0]))\n        else:\n            medians.append((-low[0] + high[0]) / 2.0)\n    return medians`,
    inputExpr: `[10,20,30,40]`,
    expectedJson: `[10.0,15.0,20.0,25.0]`,
  },
  {
    title: 'Financial Ledger Reconciliation via Sorted Two-Pointer Stream Merge',
    company: 'Stripe',
    difficulty: 'Medium',
    concept: 'dbt Incremental & Snapshots',
    tags: ['Two Pointers', 'Reconciliation', 'Memory Optimization', 'Alternate Approach'],
    approachType: 'Sorted Two-Pointer Merge Recon',
    variantOfId: 'python-020',
    prompt:
      'Reconcile two sorted `(txn_id, amount)` ledger streams using constant `O(1)` extra memory via two-pointer merge scan (finding mismatched/missing transaction IDs) instead of loading both full tables into hash dicts.',
    starterCode: `def solve(pair):\n    \"\"\"pair: [left_rows, right_rows] each [{'id': str, 'amt': float}]\"\"\"\n    pass\n`,
    buggyCode: `def solve(pair):\n    return []\n`,
    solutionCode: `def solve(pair):\n    if not pair:\n        return []\n    left, right = sorted(pair[0], key=lambda r: r['id']), sorted(pair[1], key=lambda r: r['id'])\n    i = j = 0\n    diffs = []\n    while i < len(left) and j < len(right):\n        if left[i]['id'] == right[j]['id']:\n            if abs(left[i]['amt'] - right[j]['amt']) > 1e-6:\n                diffs.append(left[i]['id'])\n            i += 1\n            j += 1\n        elif left[i]['id'] < right[j]['id']:\n            diffs.append(left[i]['id'])\n            i += 1\n        else:\n            diffs.append(right[j]['id'])\n            j += 1\n    while i < len(left):\n        diffs.append(left[i]['id'])\n        i += 1\n    while j < len(right):\n        diffs.append(right[j]['id'])\n        j += 1\n    return diffs`,
    inputExpr: `[[{'id':'t1','amt':10.0},{'id':'t2','amt':20.0}],[{'id':'t1','amt':10.0},{'id':'t3','amt':5.0}]]`,
    expectedJson: `["t2","t3"]`,
  },
  {
    title: 'Detect Metric Variance & Outliers Using Exact Two-Pass Sample Statistics',
    company: 'Netflix',
    difficulty: 'Medium',
    concept: 'Window Frames & Sessionization',
    tags: ['Statistics', 'Anomaly Detection', 'Alternate Approach'],
    approachType: 'Two-Pass Exact Stats',
    variantOfId: 'python-039',
    prompt:
      'Compute exact mean and population standard deviation using a numerically centered two-pass variance sweep (avoiding catastrophic floating-point cancellation) and flag outliers > 1.5 stddev.',
    starterCode: `import math\n\ndef solve(vals):\n    pass\n`,
    buggyCode: `def solve(vals):\n    return []\n`,
    solutionCode: `import math\n\ndef solve(vals):\n    n = len(vals)\n    if n == 0:\n        return []\n    mean = sum(vals) / n\n    var = sum((x - mean) ** 2 for x in vals) / n\n    sd = math.sqrt(var)\n    if sd == 0:\n        return []\n    return [x for x in vals if abs(x - mean) > 1.5 * sd]`,
    inputExpr: `[10,10,10,10,50]`,
    expectedJson: `[50]`,
  },
  {
    title: 'Strict Typed Schema Contract Validator Returning Validated Rows & Error Map',
    company: 'Airbnb',
    difficulty: 'Medium',
    concept: 'dbt Incremental & Snapshots',
    tags: ['Schema Contract', 'Type Coercion', 'Quarantine', 'Alternate Approach'],
    approachType: 'Strict Typed Validator',
    variantOfId: 'python-002',
    prompt:
      'Validate every raw JSON event dict strictly against expected Python types (`id: str`, `amount: float >= 0`), routing failures into `invalid` count while returning coerced clean total.',
    starterCode: `def solve(rows):\n    pass\n`,
    buggyCode: `def solve(rows):\n    return {'valid_sum': 0, 'invalid_count': len(rows)}\n`,
    solutionCode: `def solve(rows):\n    valid_sum = 0.0\n    invalid_count = 0\n    for r in rows:\n        try:\n            if not isinstance(r.get('id'), str) or not r['id']:\n                raise ValueError('bad id')\n            amt = float(r['amount'])\n            if amt < 0:\n                raise ValueError('negative')\n            valid_sum += amt\n        except Exception:\n            invalid_count += 1\n    return {'valid_sum': round(valid_sum, 2), 'invalid_count': invalid_count}`,
    inputExpr: `[{'id':'a','amount':'12.5'},{'id':'','amount':5},{'id':'b','amount':-2}]`,
    expectedJson: `{"valid_sum":12.5,"invalid_count":2}`,
    edgeInputExpr: `[]`,
    edgeExpectedJson: `{"valid_sum":0.0,"invalid_count":0}`,
  },
  {
    title: 'Quote-Aware Streaming CSV Field Splitter State Machine',
    company: 'Amazon',
    difficulty: 'Medium',
    concept: 'BigQuery Slot Reservations & Clustering',
    tags: ['CSV Parser', 'State Machine', 'Alternate Approach'],
    approachType: 'Streaming State Machine Parser',
    variantOfId: 'python-007',
    prompt:
      'Parse a single raw CSV line containing commas inside quoted fields (e.g., `"Smith, Alice",42,"US"`) using an explicit `in_quotes` character state machine instead of naive `line.split(",")`.',
    starterCode: `def solve(line):\n    pass\n`,
    buggyCode: `def solve(line):\n    # BUG: Splits commas inside quotes!\n    return line.split(',')\n`,
    solutionCode: `def solve(line):\n    if not line:\n        return []\n    fields, cur = [], []\n    in_quotes = False\n    i = 0\n    while i < len(line):\n        ch = line[i]\n        if ch == '\"':\n            if in_quotes and i + 1 < len(line) and line[i + 1] == '\"':\n                cur.append('\"')\n                i += 1\n            else:\n                in_quotes = not in_quotes\n        elif ch == ',' and not in_quotes:\n            fields.append(''.join(cur))\n            cur = []\n        else:\n            cur.append(ch)\n        i += 1\n    fields.append(''.join(cur))\n    return fields`,
    inputExpr: `'"Smith, Alice",42,US'`,
    expectedJson: `["Smith, Alice","42","US"]`,
    edgeInputExpr: `''`,
    edgeExpectedJson: `[]`,
  },
  {
    title: 'Bounded Concurrent Worker Partitioner Respecting Max In-Flight Cap',
    company: 'Google',
    difficulty: 'Medium',
    concept: 'BigQuery Slot Reservations & Clustering',
    tags: ['Concurrency', 'Workers', 'Batching', 'Alternate Approach'],
    approachType: 'Bounded Worker Queue',
    variantOfId: 'python-008',
    prompt:
      'Partition download object URIs across `workers` slots using round-robin load balancing sorted by byte size descending so straggler large files never overload one thread pool worker.',
    starterCode: `def solve(items, workers=2):\n    pass\n`,
    buggyCode: `def solve(items, workers=2):\n    return [[] for _ in range(workers)]\n`,
    solutionCode: `def solve(items, workers=2):\n    if not items or workers <= 0:\n        return []\n    loads = [0] * workers\n    buckets = [[] for _ in range(workers)]\n    for item in sorted(items, key=lambda x: -x['bytes']):\n        idx = min(range(workers), key=lambda i: loads[i])\n        buckets[idx].append(item['uri'])\n        loads[idx] += item['bytes']\n    return buckets`,
    inputExpr: `[{'uri':'a','bytes':100},{'uri':'b','bytes':60},{'uri':'c','bytes':40}]`,
    expectedJson: `[["a"],["b","c"]]`,
  },
  {
    title: 'Recursive AST Nested Avro/JSON Schema Breaking-Change Classifier',
    company: 'Airbnb',
    difficulty: 'Hard',
    concept: 'dbt Incremental & Snapshots',
    tags: ['Schema Evolution', 'Compatibility', 'AST', 'Alternate Approach'],
    approachType: 'Recursive AST Schema Walker',
    variantOfId: 'python-010',
    prompt:
      'Compare `old_schema` vs `new_schema` nested dictionaries recursively and return sorted list of breaking change paths (dropped fields or incompatible type changes).',
    starterCode: `def solve(pair):\n    \"\"\"pair: [old_schema, new_schema]\"\"\"\n    pass\n`,
    buggyCode: `def solve(pair):\n    return []\n`,
    solutionCode: `def solve(pair):\n    if not pair:\n        return []\n    old_s, new_s = pair\n    breaks = []\n    def walk(a, b, prefix=''):\n        for k, va in a.items():\n            p = f"{prefix}.{k}" if prefix else k\n            if k not in b:\n                breaks.append(p)\n            elif isinstance(va, dict) and isinstance(b[k], dict):\n                walk(va, b[k], p)\n            elif type(va) is not type(b[k]) or (not isinstance(va, dict) and va != b[k]):\n                breaks.append(p)\n    walk(old_s, new_s)\n    return sorted(breaks)`,
    inputExpr: `[{'id':'int','meta':{'env':'str'}},{'id':'str','meta':{}}]`,
    expectedJson: `["id","meta.env"]`,
  },
  {
    title: 'Composite Tie-Breaker Keyset Cursor Pagination (`(updated_at, id)`)',
    company: 'Stripe',
    difficulty: 'Medium',
    concept: 'BigQuery Slot Reservations & Clustering',
    tags: ['Keyset Cursor', 'Tie-Breaker', 'API Extraction', 'Alternate Approach'],
    approachType: 'Composite Tie-Breaker Seek',
    variantOfId: 'python-049',
    prompt:
      'Fetch the next `limit` rows strictly after cursor `(cursor_ts, cursor_id)` using composite tuple comparison `(row["ts"], row["id"]) > (cursor_ts, cursor_id)` so ties on `ts` are never skipped.',
    starterCode: `def solve(rows, cursor_ts=10, cursor_id='b', limit=2):\n    pass\n`,
    buggyCode: `def solve(rows, cursor_ts=10, cursor_id='b', limit=2):\n    # BUG: Uses strict ts > cursor_ts dropping same-ts rows with id > cursor_id!\n    return [r['id'] for r in rows if r['ts'] > cursor_ts][:limit]\n`,
    solutionCode: `def solve(rows, cursor_ts=10, cursor_id='b', limit=2):\n    ordered = sorted(rows, key=lambda r: (r['ts'], r['id']))\n    res = [r['id'] for r in ordered if (r['ts'], r['id']) > (cursor_ts, cursor_id)]\n    return res[:limit]`,
    inputExpr: `[{'ts':10,'id':'a'},{'ts':10,'id':'b'},{'ts':10,'id':'c'},{'ts':12,'id':'d'}]`,
    expectedJson: `["c","d"]`,
  },
  {
    title: 'Exact HashMap Frequency Counter vs Count-Min Sketch Memory Comparison',
    company: 'Meta',
    difficulty: 'Medium',
    concept: 'Window Frames & Sessionization',
    tags: ['HashMap', 'Heavy Hitters', 'Top-K', 'Alternate Approach'],
    approachType: 'Exact HashMap Counter',
    variantOfId: 'python-019',
    prompt:
      'Return top-K exact heavy hitters sorted by `(-count, key)` using deterministic hash counting so precision matches ground truth alongside approximate sketch benchmarks.',
    starterCode: `from collections import Counter\n\ndef solve(keys, k=2):\n    pass\n`,
    buggyCode: `def solve(keys, k=2):\n    return list(set(keys))[:k]\n`,
    solutionCode: `from collections import Counter\n\ndef solve(keys, k=2):\n    if not keys:\n        return []\n    c = Counter(keys)\n    return [item for item, _ in sorted(c.items(), key=lambda kv: (-kv[1], kv[0]))[:k]]`,
    inputExpr: `['b','a','b','c','a','b']`,
    expectedJson: `["b","a"]`,
  },
  {
    title: 'Min-Heap Event Reordering Buffer Within Allowed Lateness Watermark',
    company: 'Google',
    difficulty: 'Hard',
    concept: 'Kafka Exactly-Once & Watermarking',
    tags: ['Min-Heap', 'Watermarks', 'Out-of-Order', 'Alternate Approach'],
    approachType: 'Heap Watermark Buffer',
    variantOfId: 'python-018',
    prompt:
      'Use a `heapq` priority queue ordered by `event_ts` to emit records in chronological order once `watermark = max_seen_ts - allowed_lateness` advances past them.',
    starterCode: `import heapq\n\ndef solve(events, allowed_lateness=5):\n    pass\n`,
    buggyCode: `def solve(events, allowed_lateness=5):\n    return [e['id'] for e in events]\n`,
    solutionCode: `import heapq\n\ndef solve(events, allowed_lateness=5):\n    heap = []\n    emitted = []\n    max_ts = float('-inf')\n    for idx, ev in enumerate(events):\n        ts = ev['ts']\n        if ts > max_ts:\n            max_ts = ts\n        heapq.heappush(heap, (ts, idx, ev['id']))\n        wm = max_ts - allowed_lateness\n        while heap and heap[0][0] <= wm:\n            emitted.append(heapq.heappop(heap)[2])\n    while heap:\n        emitted.append(heapq.heappop(heap)[2])\n    return emitted`,
    inputExpr: `[{'ts':10,'id':'e1'},{'ts':12,'id':'e2'},{'ts':11,'id':'e3'},{'ts':20,'id':'e4'}]`,
    expectedJson: `["e1","e3","e2","e4"]`,
  },
  {
    title: 'Refactor Faulty Batch ETL With Generator Isolation & Explicit Quarantining',
    company: 'Meta',
    difficulty: 'Hard',
    concept: 'Shuffle & Skew Mitigation',
    tags: ['Debugging', 'Generators', 'Quarantine', 'Alternate Approach'],
    approachType: 'Generator Context-Manager Refactor',
    variantOfId: 'python-006',
    prompt:
      'Rewrite a brittle list-accumulating ETL function using a lazy generator filter + explicit quarantine counter returning `[processed_count, quarantined_count]`.',
    starterCode: `def solve(records):\n    pass\n`,
    buggyCode: `def solve(records):\n    return [len(records), 0]\n`,
    solutionCode: `def solve(records):\n    processed = 0\n    quarantined = 0\n    seen = set()\n    def _iter_clean(rows):\n        nonlocal quarantined\n        for r in rows:\n            if not isinstance(r, dict) or r.get('id') is None or r.get('val') is None:\n                quarantined += 1\n                continue\n            k = (r['id'], r.get('ts', 0))\n            if k not in seen:\n                seen.add(k)\n                yield r\n    for _ in _iter_clean(records):\n        processed += 1\n    return [processed, quarantined]`,
    inputExpr: `[{'id':'a','ts':1,'val':5},{'id':'a','ts':1,'val':5},{'id':'b','val':None}]`,
    expectedJson: `[1,1]`,
    edgeInputExpr: `[]`,
    edgeExpectedJson: `[0,0]`,
  },
];

// Additional 80 Practical Data Engineering, Cloud & GCP Python Seeds (python-121 .. python-200)
const PRACTICAL_DE_PY_TUPLES: Array<[string, string, 'Easy' | 'Medium' | 'Hard', string, string[], string, string, string]> = [
  // [title, company, difficulty, concept, tags, approachType, solutionCode, inputExpr|expectedJson]
  // Streaming Generators & Iterators (12)
  ['Stream-Filter Massive NDJSON Events Without Loading Full File Into Memory', 'Google', 'Medium', 'Kafka Exactly-Once & Watermarking', ['Generators', 'NDJSON', 'Streaming'], 'Streaming Generator (yield)', `def solve(lines):\n    import json\n    out = []\n    for line in lines:\n        obj = json.loads(line)\n        if obj.get('status') == 'OK':\n            out.append(obj['id'])\n    return out`, `['{"id":"1","status":"OK"}','{"id":"2","status":"ERR"}']|["1"]`],
  ['Implement itertools Chain Merger Preserving Lazy Sorted Window Order', 'Amazon', 'Medium', 'Shuffle & Skew Mitigation', ['itertools', 'Merge Sort', 'Streaming'], 'Heap K-Way Iterator', `def solve(streams):\n    import heapq\n    return list(heapq.merge(*streams))`, `[[1,4,7],[2,5,8]]|[1,2,4,5,7,8]`],
  ['Pairwise Sliding Diff Generator Detecting Metric Regression Spikes', 'Netflix', 'Easy', 'Window Frames & Sessionization', ['Generators', 'Sliding Window', 'Monitoring'], 'Streaming Generator (yield)', `def solve(nums):\n    if len(nums) < 2:\n        return []\n    return [nums[i] - nums[i-1] for i in range(1, len(nums))]`, `[10,14,11]|[4,-3]`],
  ['Chunk Iterator Yielding Bounded Byte-Size GCS Upload Payloads', 'Google', 'Medium', 'BigQuery Slot Reservations & Clustering', ['GCS', 'Batching', 'Generators'], 'Chunked Batch Iterator', `def solve(records, max_bytes=10):\n    batches, cur, cur_b = [], [], 0\n    for r in records:\n        b = len(r)\n        if cur and cur_b + b > max_bytes:\n            batches.append(cur)\n            cur, cur_b = [], 0\n        cur.append(r)\n        cur_b += b\n    if cur:\n        batches.append(cur)\n    return batches`, `['aaaa','bbbb','cccc']|[["aaaa","bbbb"],["cccc"]]`],
  ['Lazy Backpressure Buffer Dropping Stale Heartbeats Beyond TTL', 'Uber', 'Medium', 'Kafka Exactly-Once & Watermarking', ['TTL Cache', 'Streaming', 'Backpressure'], 'Bounded Sliding Window Deque', `def solve(events, now_ts=100, ttl=20):\n    return [e['id'] for e in events if now_ts - e['ts'] <= ttl]`, `[{'id':'a','ts':70},{'id':'b','ts':90}]|["b"]`],
  ['Stateful Running Sum Generator Resetting on Sentinel Event', 'Stripe', 'Easy', 'Window Frames & Sessionization', ['Generators', 'Stateful Stream', 'Ledger'], 'Streaming Generator (yield)', `def solve(vals):\n    acc = 0\n    out = []\n    for v in vals:\n        if v is None:\n            acc = 0\n            out.append(0)\n        else:\n            acc += v\n            out.append(acc)\n    return out`, `[5,3,None,4]|[5,8,0,4]`],
  ['Round-Robin Multiplexer Yielding Fair Slices Across Tenant Queues', 'Databricks', 'Medium', 'Shuffle & Skew Mitigation', ['Fair Scheduling', 'Iterators', 'Multi-Tenant'], 'Generator State Machine', `def solve(queues):\n    from collections import deque\n    qs = [deque(q) for q in queues if q]\n    out = []\n    while qs:\n        nxt = []\n        for q in qs:\n            out.append(q.popleft())\n            if q:\n                nxt.append(q)\n        qs = nxt\n    return out`, `[[1,2],[10],[100,200]]|[1,10,100,2,200]`],
  ['Deduplicate Consecutive Identical Telemetry Heartbeats in O(1) Space', 'Amazon', 'Medium', 'Kafka Exactly-Once & Watermarking', ['O(1) Space', 'Streaming', 'Compression'], 'Streaming Generator (yield)', `def solve(items):\n    out = []\n    prev = object()\n    for x in items:\n        if x != prev:\n            out.append(x)\n            prev = x\n    return out`, `['OK','OK','ERR','ERR','OK']|["OK","ERR","OK"]`],
  ['Stream Tee Router Splitting Clean Rows vs Quarantine DLQ Payload IDs', 'Google', 'Easy', 'dbt Incremental & Snapshots', ['DLQ', 'Routing', 'Generators'], 'Conditional Stream Split', `def solve(rows):\n    ok = [r['id'] for r in rows if r.get('valid')]\n    dlq = [r['id'] for r in rows if not r.get('valid')]\n    return {'ok': ok, 'dlq': dlq}`, `[{'id':1,'valid':True},{'id':2,'valid':False}]|{"ok":[1],"dlq":[2]}`],
  ['Windowed Exponential Backoff Delay Sequence Generator With Full Jitter Cap', 'Amazon', 'Medium', 'Kafka Exactly-Once & Watermarking', ['Backoff', 'Resilience', 'Generators'], 'Exponential Backoff Formula', `def solve(retries, base=1, cap=8):\n    return [min(cap, base * (2 ** i)) for i in range(retries)]`, `5;;[1,2,4,8,8]`],
  ['Rolling Top-K Frequent Keys Over Tumbling Mini-Batches', 'Meta', 'Medium', 'Window Frames & Sessionization', ['Heaps', 'Top-K', 'Mini-Batch'], 'Min-Heap Top-K', `def solve(keys, k=2):\n    from collections import Counter\n    import heapq\n    counts = Counter(keys)\n    return [x for x, _ in heapq.nsmallest(k, counts.items(), key=lambda kv: (-kv[1], kv[0]))]`, `['x','y','x','z','x','y'];;["x","y"]`],
  ['Stream Unpacker Normalizing Repeated Nested Arrays One Event per Element', 'Google', 'Easy', 'BigQuery Slot Reservations & Clustering', ['UNNEST', 'Generators', 'JSON'], 'Streaming Generator (yield)', `def solve(orders):\n    out = []\n    for o in orders:\n        for item in o.get('items', []):\n            out.append({'order_id': o['id'], 'sku': item})\n    return out`, `[{'id':1,'items':['A','B']}]|[{"order_id":1,"sku":"A"},{"order_id":1,"sku":"B"}]`],

  // JSON / NDJSON / CSV / Parquet Parsing (14)
  ['Tolerant JSONL Line Reader Skipping Corrupted Lines With Error Counter', 'Stripe', 'Easy', 'dbt Incremental & Snapshots', ['JSONL', 'Error Handling', 'Quarantine'], 'Try/Except Quarantine Parser', `def solve(lines):\n    import json\n    parsed, bad = [], 0\n    for ln in lines:\n        try:\n            parsed.append(json.loads(ln)['id'])\n        except Exception:\n            bad += 1\n    return {'ids': parsed, 'errors': bad}`, `['{"id":1}','{bad']|{"ids":[1],"errors":1}`],
  ['Coerce Mixed String Numeric Fields (`"$1,250.50"`, `"N/A"`) Safely', 'Airbnb', 'Easy', 'dbt Incremental & Snapshots', ['Data Cleaning', 'Parsing', 'Type Coercion'], 'Sanitizing Parser', `def solve(vals):\n    out = []\n    for v in vals:\n        s = str(v).replace('$', '').replace(',', '').strip()\n        try:\n            out.append(float(s))\n        except Exception:\n            out.append(0.0)\n    return out`, `['$1,200.50','N/A']|[1200.5,0.0]`],
  ['Parse Pipe-Delimited Legacy Mainframe Records Handling Escaped Pipes', 'Google', 'Medium', 'Kafka Exactly-Once & Watermarking', ['Parsing', 'Escapes', 'State Machine'], 'Escape-Aware Tokenizer', `def solve(line):\n    if not line:\n        return []\n    res, cur, esc = [], [], False\n    for ch in line:\n        if esc:\n            cur.append(ch)\n            esc = False\n        elif ch == '\\\\':\n            esc = True\n        elif ch == '|':\n            res.append(''.join(cur))\n            cur = []\n        else:\n            cur.append(ch)\n    res.append(''.join(cur))\n    return res`, `'a\\\\|b|c';;["a|b","c"]`],
  ['Canonicalize Multi-Format ISO Dates & Epoch Milliseconds to UTC ISO String', 'Stripe', 'Medium', 'SCD Type 2 & Bi-Temporal Modeling', ['Timestamps', 'UTC', 'Normalization'], 'Timestamp Normalizer', `def solve(ts_list):\n    from datetime import datetime, timezone\n    out = []\n    for t in ts_list:\n        if isinstance(t, (int, float)):\n            sec = t / 1000.0 if t > 1e11 else t\n            out.append(datetime.fromtimestamp(sec, tz=timezone.utc).strftime('%Y-%m-%d'))\n        else:\n            out.append(str(t)[:10])\n    return out`, `[1700000000,'2026-01-05T12:00:00Z']|["2023-11-14","2026-01-05"]`],
  ['Extract Safe Nested JSON Paths Without Nested KeyError Crashes', 'Meta', 'Easy', 'Snowflake Micro-Partitions & Cortex AI', ['JSON', 'Defensive Access', 'ETL'], 'Safe Path Walker', `def solve(docs, path='user.profile.tier'):\n    keys = path.split('.')\n    out = []\n    for d in docs:\n        cur = d\n        for k in keys:\n            cur = cur.get(k) if isinstance(cur, dict) else None\n        out.append(cur)\n    return out`, `[{'user':{'profile':{'tier':'Gold'}}},{'user':{}}]|["Gold",null]`],
  ['Detect Duplicate CSV Header Column Names Before Warehouse Ingestion', 'Snowflake', 'Easy', 'dbt Incremental & Snapshots', ['CSV', 'Header Audit', 'Schema Contract'], 'Duplicate Key Scan', `def solve(headers):\n    seen, dups = set(), []\n    for h in headers:\n        if h in seen and h not in dups:\n            dups.append(h)\n        seen.add(h)\n    return dups`, `['id','amt','id','ts']|["id"]`],
  ['Strip UTF-8 BOM & Normalize Whitespace in Raw Uploaded CSV Headers', 'Amazon', 'Easy', 'BigQuery Slot Reservations & Clustering', ['UTF-8', 'CSV', 'Sanitization'], 'String Normalization', `def solve(headers):\n    return [h.lstrip('\\ufeff').strip().lower().replace(' ', '_') for h in headers]`, `['\\ufeff User ID ',' Total Spend']|["user_id","total_spend"]`],
  ['Reconstruct Multi-Line Stack Traces in Raw Application Logs Into Single Events', 'Databricks', 'Medium', 'Kafka Exactly-Once & Watermarking', ['Log Parsing', 'Multi-Line', 'Regex'], 'State Accumulation Buffer', `def solve(lines):\n    events = []\n    for ln in lines:\n        if ln.startswith('INFO') or ln.startswith('ERROR'):\n            events.append(ln)\n        elif events:\n            events[-1] += ' ' + ln.strip()\n    return events`, `['ERROR fail','  at line 9','INFO ok']|["ERROR fail at line 9","INFO ok"]`],
  ['Estimate Parquet Memory Footprint & Target Row-Group Split Count', 'Databricks', 'Medium', 'Delta Lake ACID & Liquid Clustering', ['Parquet', 'Row Groups', 'Sizing'], 'Batch Partition Math', `def solve(total_bytes, target_mb=128):\n    if total_bytes <= 0:\n        return 0\n    import math\n    return math.ceil(total_bytes / (target_mb * 1024 * 1024))`, `300000000|3`],
  ['Transform Wide Sparse Key-Value Telemetry Dicts Into Dense Ordered Tuples', 'Google', 'Easy', 'BigQuery Slot Reservations & Clustering', ['Sparse Vectors', 'Normalization', 'ETL'], 'Fixed-Column Projection', `def solve(rows, cols=('cpu','mem','io')):\n    return [[r.get(c, 0) for c in cols] for r in rows]`, `[{'cpu':0.8,'io':12}]|[[0.8,0,12]]`],
  ['Filter Null-Byte & Control-Character Corrupted Strings Safely Pre-Copy', 'Snowflake', 'Medium', 'Snowflake Micro-Partitions & Cortex AI', ['Data Hygiene', 'COPY INTO', 'Strings'], 'Character Filter', `def solve(strs):\n    return [''.join(ch for ch in s if ord(ch) >= 32) for s in strs]`, `['ok\\x00row','clean']|["okrow","clean"]`],
  ['Flatten Key-Value Tag Arrays (`[{"k":"env","v":"prod"}]`) Into Lookup Dicts', 'Google', 'Easy', 'BigQuery Slot Reservations & Clustering', ['JSON', 'Tag Normalization', 'Cloud Billing'], 'Dict Comprehension', `def solve(labels):\n    return {item['k']: item['v'] for item in labels if 'k' in item and 'v' in item}`, `[{'k':'env','v':'prod'},{'k':'team','v':'de'}]|{"env":"prod","team":"de"}`],
  ['Validate JSON Payload Byte Size Against Pub/Sub 10MB Message Limit', 'Google', 'Medium', 'Kafka Exactly-Once & Watermarking', ['Pub/Sub', 'Serialization', 'Guardrails'], 'UTF-8 Byte Sizing', `def solve(msgs, max_bytes=20):\n    return [m for m in msgs if len(m.encode('utf-8')) <= max_bytes]`, `['ok','this payload exceeds limit']|["ok"]`],
  ['Deduplicate Dictionary List While Preserving First-Seen Insertion Order', 'Uber', 'Easy', 'Shuffle & Skew Mitigation', ['Deduplication', 'Hash Set', 'Dictionaries'], 'Hash Set Order-Preserving', `def solve(records):\n    seen, out = set(), []\n    for r in records:\n        k = r['id']\n        if k not in seen:\n            seen.add(k)\n            out.append(r)\n    return out`, `[{'id':2,'v':'a'},{'id':1,'v':'b'},{'id':2,'v':'c'}]|[{"id":2,"v":"a"},{"id":1,"v":"b"}]`],

  // API Pagination, Retries, Backoff & Rate Limiting (12)
  ['Adaptive Token-Bucket Rate Limiter With Continuous Fractional Refill', 'Stripe', 'Medium', 'Kafka Exactly-Once & Watermarking', ['Rate Limiter', 'Token Bucket', 'APIs'], 'Token Bucket Refill', `def solve(requests, cap=2, rate_per_sec=1.0):\n    tokens, last_t, out = float(cap), 0.0, []\n    for t in requests:\n        tokens = min(float(cap), tokens + max(0.0, t - last_t) * rate_per_sec)\n        last_t = t\n        if tokens >= 1.0:\n            tokens -= 1.0\n            out.append(True)\n        else:\n            out.append(False)\n    return out`, `[0,0,0,1]|[true,true,false,true]`],
  ['Classify HTTP Responses Into Retryable (429/5xx) vs Fatal (400/401/404)', 'Amazon', 'Easy', 'Kafka Exactly-Once & Watermarking', ['HTTP Retry', 'REST API', 'Resilience'], 'Status Code Classifier', `def solve(codes):\n    retryable = {429, 500, 502, 503, 504}\n    return ['RETRY' if c in retryable else ('OK' if 200 <= c < 300 else 'DLQ') for c in codes]`, `[200,429,400,503]|["OK","RETRY","DLQ","RETRY"]`],
  ['Extract Cursor Next-Page Token & Detect Infinite Pagination Loops', 'Airbnb', 'Medium', 'Kafka Exactly-Once & Watermarking', ['Pagination', 'Cycle Detection', 'REST API'], 'Seen-Cursor Loop Guard', `def solve(cursors):\n    seen, valid = set(), []\n    for c in cursors:\n        if c is None or c in seen:\n            break\n        seen.add(c)\n        valid.append(c)\n    return valid`, `['c1','c2','c1','c3']|["c1","c2"]`],
  ['Circuit Breaker State Tracker Opening After K Consecutive Downstream Timeouts', 'Netflix', 'Medium', 'Kafka Exactly-Once & Watermarking', ['Circuit Breaker', 'State Machine', 'Resilience'], 'Threshold State Machine', `def solve(statuses, fail_limit=2):\n    consec, is_open, states = 0, False, []\n    for ok in statuses:\n        if is_open:\n            states.append('OPEN')\n        elif ok:\n            consec = 0\n            states.append('CLOSED')\n        else:\n            consec += 1\n            if consec >= fail_limit:\n                is_open = True\n                states.append('OPEN')\n            else:\n                states.append('CLOSED')\n    return states`, `[True,False,False,True]|["CLOSED","CLOSED","OPEN","OPEN"]`],
  ['Merge Paginated SaaS API Batches Stripping Overlapping Updated-At Tie Rows', 'Stripe', 'Medium', 'dbt Incremental & Snapshots', ['Pagination', 'Incremental Sync', 'Deduplication'], 'Watermark Deduplication', `def solve(pages):\n    seen, out = set(), []\n    for p in pages:\n        for r in p:\n            if r['id'] not in seen:\n                seen.add(r['id'])\n                out.append(r['id'])\n    return out`, `[[{'id':'a'},{'id':'b'}],[{'id':'b'},{'id':'c'}]]|["a","b","c"]`],
  ['Split Large Bulk API ID Lists Into Rate-Safe Sub-Batches of Size 100', 'Google', 'Easy', 'BigQuery Slot Reservations & Clustering', ['Batching', 'API Ingestion', 'Slicing'], 'Fixed Batch Slicer', `def solve(ids, size=2):\n    return [ids[i:i+size] for i in range(0, len(ids), size)]`, `[1,2,3,4,5]|[[1,2],[3,4],[5]]`],
  ['Parse Retry-After Seconds From String Header or HTTP Date Fallback', 'Amazon', 'Easy', 'Kafka Exactly-Once & Watermarking', ['HTTP Headers', 'Backoff', 'Parsing'], 'Safe Header Parser', `def solve(headers, default_sec=5):\n    out = []\n    for h in headers:\n        try:\n            out.append(max(1, int(str(h).strip())))\n        except Exception:\n            out.append(default_sec)\n    return out`, `['12','invalid','0']|[12,5,1]`],
  ['Simulate Priority-Ordered API Backfill Scheduler With Daily Quota Cap', 'Google', 'Medium', 'BigQuery Slot Reservations & Clustering', ['Scheduler', 'Priority Queue', 'Quota'], 'Greedy Priority Allocator', `def solve(jobs, quota=10):\n    ordered = sorted(jobs, key=lambda j: (-j['priority'], j['cost']))\n    ran, used = [], 0\n    for j in ordered:\n        if used + j['cost'] <= quota:\n            ran.append(j['id'])\n            used += j['cost']\n    return ran`, `[{'id':'low','priority':1,'cost':4},{'id':'high','priority':5,'cost':7}]|["high"]`],
  ['Track Per-Endpoint Token Budget & Compute Remaining Throttle Headroom', 'Uber', 'Easy', 'Kafka Exactly-Once & Watermarking', ['Observability', 'Rate Limiting', 'Dictionaries'], 'Quota Accounting', `def solve(calls, limit=5):\n    counts = {}\n    for ep in calls:\n        counts[ep] = counts.get(ep, 0) + 1\n    return {ep: max(0, limit - c) for ep, c in sorted(counts.items())}`, `['orders','orders','users']|{"orders":3,"users":4}`],
  ['OAuth2 Token Expiry Check With 60-Second Proactive Refresh Buffer', 'Stripe', 'Easy', 'Kafka Exactly-Once & Watermarking', ['OAuth2', 'Connectors', 'Auth'], 'Expiry Margin Check', `def solve(tokens, now_ts=1000, buffer_sec=60):\n    return [t['id'] for t in tokens if t['expires_at'] - buffer_sec <= now_ts]`, `[{'id':'t1','expires_at':1040},{'id':'t2','expires_at':1200}]|["t1"]`],
  ['Coalesce Concurrent Duplicate Webhook Deliveries Within Sliding Replay Window', 'Stripe', 'Medium', 'Kafka Exactly-Once & Watermarking', ['Webhooks', 'Idempotency', 'Deduplication'], 'TTL Set Cache', `def solve(deliveries, ttl=300):\n    seen = {}\n    accepted = []\n    for d in deliveries:\n        did, ts = d['id'], d['ts']\n        if did not in seen or ts - seen[did] > ttl:\n            seen[did] = ts\n            accepted.append(did)\n    return accepted`, `[{'id':'w1','ts':10},{'id':'w1','ts':200},{'id':'w1','ts':500}]|["w1","w1"]`],
  ['Sort Unordered Retry Queue Items by Earliest Scheduled Attempt Timestamp', 'Databricks', 'Easy', 'Kafka Exactly-Once & Watermarking', ['DLQ', 'Sorting', 'Heaps'], 'Tuple Sort Key', `def solve(items):\n    return [i['id'] for i in sorted(items, key=lambda x: (x['next_ts'], x['id']))]`, `[{'id':'b','next_ts':20},{'id':'a','next_ts':10}]|["a","b"]`],

  // Idempotent Batching, Checkpointing & CDC Prep (12)
  ['Compute Deterministic Partition Checkpoint Offset Advances Across Contiguous Acks', 'Google', 'Hard', 'Kafka Exactly-Once & Watermarking', ['Checkpointing', 'Kafka', 'Watermark'], 'Contiguous Offset Frontier', `def solve(acked_offsets, committed=-1):\n    s = set(acked_offsets)\n    while (committed + 1) in s:\n        committed += 1\n    return committed`, `[0,1,2,4,5];;2;;[];;-1`],
  ['Simulate Idempotent Batch Flush Triggered by Row Cap OR Byte Cap', 'Databricks', 'Medium', 'Delta Lake ACID & Liquid Clustering', ['Micro-Batch', 'Flushing', 'Streaming'], 'Dual-Threshold Batcher', `def solve(rows, max_rows=2, max_bytes=10):\n    batches, cur, b = [], [], 0\n    for r in rows:\n        if cur and (len(cur) >= max_rows or b + r['bytes'] > max_bytes):\n            batches.append([x['id'] for x in cur])\n            cur, b = [], 0\n        cur.append(r)\n        b += r['bytes']\n    if cur:\n        batches.append([x['id'] for x in cur])\n    return batches`, `[{'id':1,'bytes':6},{'id':2,'bytes':6},{'id':3,'bytes':3}]|[[1],[2,3]]`],
  ['Collapse Multiple CDC Updates & Deletes Per Key Keeping Highest LSN', 'Airbnb', 'Medium', 'SCD Type 2 & Bi-Temporal Modeling', ['CDC', 'LSN', 'Compaction'], 'Max-LSN Map Reduce', `def solve(cdc_rows):\n    latest = {}\n    for r in cdc_rows:\n        k = r['id']\n        if k not in latest or r['lsn'] > latest[k]['lsn']:\n            latest[k] = r\n    return [{'id': v['id'], 'op': v['op']} for _, v in sorted(latest.items()) if v['op'] != 'D']`, `[{'id':'k1','lsn':1,'op':'I'},{'id':'k1','lsn':2,'op':'D'},{'id':'k2','lsn':3,'op':'U'}]|[{"id":"k2","op":"U"}]`],
  ['Compute Deterministic SHA-256 Surrogate Keys Across Composite Natural Columns', 'Snowflake', 'Medium', 'SCD Type 2 & Bi-Temporal Modeling', ['Surrogate Key', 'Hashing', 'Determinism'], 'Hashlib Digest', `def solve(rows):\n    import hashlib\n    out = []\n    for r in rows:\n        raw = f"{r['tenant']}|{r['id']}"\n        out.append(hashlib.sha256(raw.encode()).hexdigest()[:12])\n    return out`, `[{'tenant':'t1','id':'u1'}];;["8ffe935500fa"];;[];;[]`],
  ['Verify Watermark Monotonicity & Reject Regressing Source Partition Bookmarks', 'Uber', 'Medium', 'Kafka Exactly-Once & Watermarking', ['Watermark', 'Checkpointing', 'Validation'], 'Monotonic Guard', `def solve(updates):\n    wm = 0\n    applied = []\n    for u in updates:\n        if u > wm:\n            wm = u\n            applied.append(wm)\n    return applied`, `[10,15,12,20]|[10,15,20]`],
  ['Detect Missing Sequential Partition Hour Gaps Between Start and End Timestamps', 'Google', 'Easy', 'dbt Incremental & Snapshots', ['Backfill Audit', 'Completeness', 'Sets'], 'Set Difference Audit', `def solve(present_hours, start=0, end=4):\n    present = set(present_hours)\n    return [h for h in range(start, end + 1) if h not in present]`, `[0,1,3];;[2,4];;[];;[0,1,2,3,4]`],
  ['Simulate Write-Audit-Publish (WAP) Staging Verification Gate Before Promotion', 'Netflix', 'Medium', 'dbt Incremental & Snapshots', ['WAP Pattern', 'Data Quality', 'Iceberg'], 'Contract Gate Check', `def solve(rows):\n    if not rows:\n        return 'BLOCK_EMPTY'\n    if any(r.get('id') is None or r.get('amt', 0) < 0 for r in rows):\n        return 'QUARANTINE'\n    return 'PUBLISH'`, `[{'id':1,'amt':50}]|"PUBLISH"`],
  ['Compact LSM Memtable Delta Writes Dropping Overwritten Keys Sorted by Key', 'Meta', 'Medium', 'Delta Lake ACID & Liquid Clustering', ['LSM-Tree', 'Compaction', 'Storage'], 'Last-Write-Wins Map', `def solve(writes):\n    m = {}\n    for k, v in writes:\n        m[k] = v\n    return [[k, m[k]] for k in sorted(m)]`, `[['b',1],['a',2],['b',5]]|[["a",2],["b",5]]`],
  ['Group CDC Change Events Into Causal Transaction Batches Preserving Commit Order', 'Stripe', 'Medium', 'Kafka Exactly-Once & Watermarking', ['CDC', 'Transactions', 'Ordering'], 'Ordered Grouping Dict', `def solve(events):\n    txns = {}\n    for e in events:\n        txns.setdefault(e['tx'], []).append(e['op'])\n    return txns`, `[{'tx':'t1','op':'I'},{'tx':'t2','op':'U'},{'tx':'t1','op':'U'}]|{"t1":["I","U"],"t2":["U"]}`],
  ['Simulate Deterministic Hash-Partition Router Mapping Keys to N Kafka Partitions', 'Amazon', 'Medium', 'Shuffle & Skew Mitigation', ['Hashing', 'Kafka', 'Partitioning'], 'CRC32 Deterministic Modulo', `def solve(keys, num_parts=4):\n    import zlib\n    return [zlib.crc32(str(k).encode()) % num_parts for k in keys]`, `['order-1','order-2'];;[3,1];;[];;[]`],
  ['Build Source-to-Target Row Count & Numeric Checksum Reconciliation Audit', 'Airbnb', 'Easy', 'dbt Incremental & Snapshots', ['Reconciliation', 'Audit', 'Data Quality'], 'Tolerance Aggregate Check', `def solve(pair):\n    if not pair:\n        return True\n    src, tgt = pair\n    return len(src) == len(tgt) and abs(sum(src) - sum(tgt)) < 1e-6`, `[[10.5,20.0],[20.0,10.5]]|true`],
  ['Idempotent Retryable Batch Upsert Deduplicating Intra-Batch Primary Key Collisions', 'Databricks', 'Medium', 'Delta Lake ACID & Liquid Clustering', ['MERGE', 'Deduplication', 'Delta Lake'], 'Last-Wins Dict Dedup', `def solve(rows):\n    dedup = {}\n    for r in rows:\n        dedup[r['pk']] = r['val']\n    return dict(sorted(dedup.items()))`, `[{'pk':1,'val':'old'},{'pk':1,'val':'new'}]|{"1":"new"}`],

  // Schema Validation, Drift Detection & Data Contracts (10)
  ['Detect New, Missing & Type-Changed Columns Between Yesterday and Today Schemas', 'Airbnb', 'Medium', 'dbt Incremental & Snapshots', ['Schema Drift', 'Data Contracts', 'Diff'], 'Set & Type Diff', `def solve(pair):\n    if not pair:\n        return {}\n    old_s, new_s = pair\n    return {\n        'added': sorted(set(new_s) - set(old_s)),\n        'removed': sorted(set(old_s) - set(new_s)),\n        'changed': sorted(k for k in set(old_s) & set(new_s) if old_s[k] != new_s[k])\n    }`, `[{'a':'int','b':'str'},{'a':'float','c':'bool'}]|{"added":["c"],"removed":["b"],"changed":["a"]}`],
  ['Enforce Column Nullability & Allowed Enum Contracts With Violation Summary', 'Stripe', 'Easy', 'dbt Incremental & Snapshots', ['Contracts', 'Nullability', 'Enums'], 'Row Assertion Runner', `def solve(rows, allowed={'OK','FAIL'}):\n    bad = 0\n    for r in rows:\n        if r.get('id') is None or r.get('status') not in allowed:\n            bad += 1\n    return bad`, `[{'id':1,'status':'OK'},{'id':2,'status':'UNKNOWN'}];;1;;[];;0`],
  ['Parse dbt manifest.json Model Dependency Edges to List Affected Downstream Models', 'Airbnb', 'Medium', 'dbt Incremental & Snapshots', ['dbt', 'Lineage DAG', 'BFS'], 'BFS Graph Traversal', `def solve(graph, root='stg_orders'):\n    from collections import deque\n    seen, q = set(), deque([root])\n    downstream = []\n    while q:\n        cur = q.popleft()\n        for nxt in graph.get(cur, []):\n            if nxt not in seen:\n                seen.add(nxt)\n                downstream.append(nxt)\n                q.append(nxt)\n    return sorted(downstream)`, `{'stg_orders':['int_orders'],'int_orders':['fct_rev']};;["fct_rev","int_orders"];;{};;[]`],
  ['Identify PII Columns by Field Name Pattern and Deterministic Redaction', 'Apple', 'Medium', 'SCD Type 2 & Bi-Temporal Modeling', ['GDPR', 'PII', 'Redaction'], 'Pattern Masking Map', `def solve(rows, pii_keys={'email','ssn','phone'}):\n    return [{k: ('***' if k in pii_keys else v) for k, v in r.items()} for r in rows]`, `[{'id':1,'email':'a@b.com'}]|[{"id":1,"email":"***"}]`],
  ['Check Numeric Monotonic Range Contracts Across Sorted Metric Buckets', 'Google', 'Easy', 'dbt Incremental & Snapshots', ['Data Quality', 'Monotonicity', 'Validation'], 'Pairwise Comparison', `def solve(vals):\n    return all(vals[i] <= vals[i+1] for i in range(len(vals)-1))`, `[1,3,3,9]|true`],
  ['Detect High-Cardinality Skew Keys Exceeding Percentage Threshold of Total Rows', 'Meta', 'Medium', 'Shuffle & Skew Mitigation', ['Data Skew', 'Profiling', 'Shuffle'], 'Frequency Threshold Filter', `def solve(keys, pct=0.4):\n    if not keys:\n        return []\n    from collections import Counter\n    n = len(keys)\n    return sorted(k for k, c in Counter(keys).items() if c / n > pct)`, `['hot','hot','hot','a','b']|["hot"]`],
  ['Infer Minimal Superset Column Schema Types Across Heterogeneous JSON Batches', 'Databricks', 'Medium', 'Delta Lake ACID & Liquid Clustering', ['Schema Inference', 'Type Widening', 'JSON'], 'Type Widening Lattice', `def solve(rows):\n    types = {}\n    for r in rows:\n        for k, v in r.items():\n            t = type(v).__name__\n            if k not in types:\n                types[k] = t\n            elif types[k] != t:\n                if {types[k], t} <= {'int', 'float'}:\n                    types[k] = 'float'\n                else:\n                    types[k] = 'str'\n    return dict(sorted(types.items()))`, `[{'x':1},{'x':2.5}]|{"x":"float"}`],
  ['Flag Duplicate Composite Primary Keys Across Unsorted Partition Batch', 'Snowflake', 'Easy', 'dbt Incremental & Snapshots', ['Uniqueness Test', 'dbt', 'Data Quality'], 'Composite Tuple Set', `def solve(rows):\n    seen, dups = set(), []\n    for r in rows:\n        k = (r['org'], r['id'])\n        if k in seen:\n            dups.append(list(k))\n        seen.add(k)\n    return dups`, `[{'org':'A','id':1},{'org':'A','id':1}]|[["A",1]]`],
  ['Validate JSON Config YAML Retention Policies Checking Contiguous Date Overlap', 'Airbnb', 'Medium', 'dbt Incremental & Snapshots', ['Intervals', 'Config Audit', 'Validation'], 'Sorted Interval Overlap Check', `def solve(intervals):\n    s = sorted(intervals)\n    return any(s[i][1] > s[i+1][0] for i in range(len(s)-1))`, `[[1,5],[4,8]];;true;;[];;false`],
  ['Sanitize SQL Table & Column Identifiers Against Injection in Dynamic Pipelines', 'Snowflake', 'Easy', 'Snowflake Micro-Partitions & Cortex AI', ['Security', 'SQL Injection', 'DataOps'], 'Allowlist Regex Check', `def solve(names):\n    import re\n    return [n for n in names if bool(re.match(r'^[A-Za-z_][A-Za-z0-9_]*$', n))]`, `['orders_2026','orders; DROP TABLE x']|["orders_2026"]`],

  // Pandas / Polars Vectorized Transforms & Performance (10)
  ['Replace Slow Row-Wise Apply Loops With Vectorized Conditional Bucketing', 'Databricks', 'Easy', 'Shuffle & Skew Mitigation', ['Vectorization', 'Pandas', 'Performance'], 'Vectorized Comprehension / Mask', `def solve(amounts):\n    return ['HIGH' if a >= 500 else ('MID' if a >= 100 else 'LOW') for a in amounts]`, `[50,150,700]|["LOW","MID","HIGH"]`],
  ['Compute Memory Savings From Downcasting String Categories & Int64 Columns', 'Meta', 'Medium', 'BigQuery Slot Reservations & Clustering', ['Pandas', 'Polars', 'Memory Optimization'], 'Dictionary Encoding Sizing', `def solve(values):\n    uniq = len(set(values))\n    if not values:\n        return 0\n    return round(1.0 - (uniq / len(values)), 2)`, `['US','US','IN','US'];;0.5;;[];;0`],
  ['Simulate Polars Lazy Filter Pushdown Before Cross-Table Aggregation', 'Databricks', 'Medium', 'Shuffle & Skew Mitigation', ['Polars', 'LazyFrame', 'Predicate Pushdown'], 'Filter-First Pushdown Plan', `def solve(rows):\n    filtered = [r for r in rows if r.get('status') == 'COMPLETED']\n    totals = {}\n    for r in filtered:\n        totals[r['cat']] = totals.get(r['cat'], 0) + r['amt']\n    return dict(sorted(totals.items()))`, `[{'cat':'AI','status':'COMPLETED','amt':50},{'cat':'AI','status':'CANCELLED','amt':99}]|{"AI":50}`],
  ['Group-By Rolling 3-Period Forward-Fill (LOCF) Over Sparse Partition Series', 'Snowflake', 'Medium', 'Window Frames & Sessionization', ['LOCF', 'Pandas ffill', 'Time Series'], 'Last-Seen Carry Forward', `def solve(vals):\n    last, out = None, []\n    for v in vals:\n        if v is not None:\n            last = v\n        out.append(last)\n    return out`, `[10,None,None,25,None]|[10,10,10,25,25]`],
  ['Normalize Wide Multi-Metric Columns Into Long Melt Format `(id, metric, val)`', 'Google', 'Easy', 'BigQuery Slot Reservations & Clustering', ['Melt / Unpivot', 'Polars', 'Normalization'], 'Row Expansion Melt', `def solve(rows):\n    out = []\n    for r in rows:\n        rid = r['id']\n        for k in sorted(k for k in r if k != 'id'):\n            out.append({'id': rid, 'metric': k, 'val': r[k]})\n    return out`, `[{'id':1,'cpu':40,'mem':70}]|[{"id":1,"metric":"cpu","val":40},{"id":1,"metric":"mem","val":70}]`],
  ['Calculate Group-Wise Percent-of-Total Broadcast Column Without Merge Overhead', 'Amazon', 'Easy', 'Window Frames & Sessionization', ['Transform', 'Group Broadcast', 'Pandas'], 'Group-Sum Lookup Divide', `def solve(rows):\n    totals = {}\n    for r in rows:\n        totals[r['g']] = totals.get(r['g'], 0) + r['v']\n    return [round(r['v'] / totals[r['g']], 2) if totals[r['g']] else 0.0 for r in rows]`, `[{'g':'A','v':25},{'g':'A','v':75}]|[0.25,0.75]`],
  ['Eliminate Join Key Whitespace & Case Mismatches Before Merging Dirty Exports', 'Stripe', 'Easy', 'dbt Incremental & Snapshots', ['Pandas Merge', 'Data Cleaning', 'Joins'], 'Key Canonicalization', `def solve(keys):\n    return [str(k).strip().upper() for k in keys]`, `[' us ','US',' In ']|["US","US","IN"]`],
  ['Compute Weighted Average Per Category Without Slow Python Lambda GroupBy Apply', 'Databricks', 'Medium', 'Window Frames & Sessionization', ['Weighted Avg', 'Vectorized Agg', 'Ratio-of-Sums'], 'Pre-Product Sum Divide', `def solve(rows):\n    num, den = {}, {}\n    for r in rows:\n        c = r['cat']\n        num[c] = num.get(c, 0.0) + r['val'] * r['wt']\n        den[c] = den.get(c, 0.0) + r['wt']\n    return {c: round(num[c] / den[c], 2) for c in sorted(num) if den[c] > 0}`, `[{'cat':'A','val':10,'wt':1},{'cat':'A','val':20,'wt':3}]|{"A":17.5}`],
  ['Pivot Sparse Feature Event Logs Into Fixed Ordered Numeric Columns', 'Uber', 'Medium', 'Feast Online/Offline Feature Store', ['Pivot', 'Feature Engineering', 'Polars'], 'Grouped Dict Pivot', `def solve(events):\n    res = {}\n    for e in events:\n        u = e['u']\n        res.setdefault(u, {})[e['f']] = res.get(u, {}).get(e['f'], 0) + e['v']\n    return dict(sorted(res.items()))`, `[{'u':'u1','f':'clicks','v':2},{'u':'u1','f':'clicks','v':3}]|{"u1":{"clicks":5}}`],
  ['Detect Dataframe Memory Explosion Risk on Cross-Join / Many-to-Many Keys', 'Meta', 'Medium', 'Shuffle & Skew Mitigation', ['Cardinality Guard', 'Pandas Merge', 'OOM Prevention'], 'Key Cardinality Estimator', `def solve(pair):\n    if not pair:\n        return 0\n    left, right = pair\n    from collections import Counter\n    c1, c2 = Counter(left), Counter(right)\n    return sum(c1[k] * c2[k] for k in c1)`, `[['a','a','b'],['a','a']]|4`],

  // GCP Python Clients: GCS, BigQuery Load, Partition Cleanup & Pub/Sub (10)
  ['Build Parameterized BigQuery Client Query Job Config Preventing SQL Injection', 'Google', 'Easy', 'BigQuery Slot Reservations & Clustering', ['BigQuery', 'GCP Python', 'Parameterized Query'], 'Parameterized Query Builder', `def solve(params):\n    return [{'name': k, 'type': 'INT64' if isinstance(v, int) else 'STRING', 'value': v} for k, v in sorted(params.items())]`, `{'days':7,'env':'PROD'};;[{"name":"days","type":"INT64","value":7},{"name":"env","type":"STRING","value":"PROD"}];;{};;[]`],
  ['Plan GCS-to-BigQuery Partitioned Load Job Paths With WRITE_TRUNCATE Guard', 'Google', 'Medium', 'BigQuery Slot Reservations & Clustering', ['GCS', 'BigQuery Load', 'Idempotency'], 'Date-Partition Table Targeter', `def solve(uris, base_table='ds.events'):\n    out = []\n    for u in uris:\n        dt = u.split('dt=')[1].split('/')[0].replace('-', '')\n        out.append({'uri': u, 'table': f"{base_table}\${dt}", 'write_disposition': 'WRITE_TRUNCATE'})\n    return out`, `['gs://bkt/dt=2026-11-01/p0.parquet']|[{"uri":"gs://bkt/dt=2026-11-01/p0.parquet","table":"ds.events$20261101","write_disposition":"WRITE_TRUNCATE"}]`],
  ['Identify Expired BigQuery Date Partitions Older Than Retention Window for Cleanup', 'Google', 'Easy', 'BigQuery Slot Reservations & Clustering', ['BigQuery', 'Lifecycle Cleanup', 'FinOps'], 'Partition Retention Filter', `def solve(partitions, cutoff='20261001'):\n    return sorted(p for p in partitions if p < cutoff)`, `['20260915','20261001','20261101']|["20260915"]`],
  ['Group Small GCS Staging Blobs Into Multi-URI BigQuery Load Batches (<10k Files)', 'Google', 'Medium', 'BigQuery Slot Reservations & Clustering', ['GCS', 'BigQuery Load', 'Batching'], 'URI Batch Chunking', `def solve(uris, batch_limit=2):\n    ordered = sorted(uris)\n    return [ordered[i:i+batch_limit] for i in range(0, len(ordered), batch_limit)]`, `['gs://b/3.parquet','gs://b/1.parquet','gs://b/2.parquet']|[["gs://b/1.parquet","gs://b/2.parquet"],["gs://b/3.parquet"]]`],
  ['Pub/Sub Batch Publisher Accumulating Messages Until Count or Ordering Key Switch', 'Google', 'Medium', 'Kafka Exactly-Once & Watermarking', ['Pub/Sub', 'GCP Python', 'Batching'], 'Key-Grouped Flush', `def solve(msgs, max_batch=2):\n    batches, cur, cur_key = [], [], None\n    for m in msgs:\n        k = m.get('ordering_key')\n        if cur and (k != cur_key or len(cur) >= max_batch):\n            batches.append([x['id'] for x in cur])\n            cur = []\n        cur.append(m)\n        cur_key = k\n    if cur:\n        batches.append([x['id'] for x in cur])\n    return batches`, `[{'id':1,'ordering_key':'u1'},{'id':2,'ordering_key':'u1'},{'id':3,'ordering_key':'u2'}]|[[1,2],[3]]`],
  ['Pub/Sub Pull Subscriber Ack/Nack Partitioner Routing Poison Pills to DLQ', 'Google', 'Medium', 'Kafka Exactly-Once & Watermarking', ['Pub/Sub', 'DLQ', 'GCP Python'], 'Ack/Nack/DLQ Router', `def solve(msgs, max_attempts=3):\n    ack, nack, dlq = [], [], []\n    for m in msgs:\n        if m.get('ok'):\n            ack.append(m['ack_id'])\n        elif m.get('attempt', 1) >= max_attempts:\n            dlq.append(m['ack_id'])\n        else:\n            nack.append(m['ack_id'])\n    return {'ack': ack, 'nack': nack, 'dlq': dlq}`, `[{'ack_id':'a1','ok':True},{'ack_id':'a2','ok':False,'attempt':3}]|{"ack":["a1"],"nack":[],"dlq":["a2"]}`],
  ['Compute BigQuery Bytes-Scanned Cost Guardrail & Block Dry-Run Over-Budget Queries', 'Google', 'Medium', 'BigQuery Slot Reservations & Clustering', ['BigQuery', 'FinOps', 'Dry Run'], 'Budget Threshold Gate', `def solve(jobs_bytes, max_gb=100, price_per_tb=6.25):\n    out = []\n    for b in jobs_bytes:\n        gb = b / (1024 ** 3)\n        cost = round((b / (1024 ** 4)) * price_per_tb, 4)\n        out.append({'allowed': gb <= max_gb, 'est_usd': cost})\n    return out`, `[1099511627776]|[{"allowed":false,"est_usd":6.25}]`],
  ['Simulate GCS Compose/Rewrite Batch Planner Merging Tiny Staging Objects', 'Google', 'Medium', 'Delta Lake ACID & Liquid Clustering', ['GCS Compose', 'Compaction', 'GCP Python'], '32-Way Compose Tree Plan', `def solve(uris, fan_in=3):\n    if len(uris) <= 1:\n        return []\n    rounds, cur = [], list(uris)\n    while len(cur) > 1:\n        groups = [cur[i:i+fan_in] for i in range(0, len(cur), fan_in)]\n        rounds.append(len(groups))\n        cur = [f'composed_{i}' for i in range(len(groups))]\n    return rounds`, `['1','2','3','4']|[2,1]`],
  ['Enforce BigQuery Table Clustering & Partitioning Metadata Audit Across Datasets', 'Google', 'Medium', 'BigQuery Slot Reservations & Clustering', ['BigQuery', 'Governance', 'Metadata'], 'Policy Compliance Audit', `def solve(tables, min_bytes=1073741824):\n    return [t['name'] for t in tables if t.get('bytes', 0) >= min_bytes and not t.get('partitioned')]`, `[{'name':'fact_big','bytes':2000000000,'partitioned':False},{'name':'dim_small','bytes':1024,'partitioned':False}]|["fact_big"]`],
  ['Serialize & Partition BigQuery Storage Write API Proto Rows Into Parallel Streams', 'Google', 'Hard', 'BigQuery Slot Reservations & Clustering', ['Storage Write API', 'BigQuery', 'Streaming'], 'Partitioned Stream Router', `def solve(rows, num_streams=3):\n    streams = [[] for _ in range(num_streams)]\n    for idx, r in enumerate(rows):\n        streams[idx % num_streams].append(r['id'])\n    return streams`, `[{'id':'a'},{'id':'b'},{'id':'c'},{'id':'d'}];;[["a","d"],["b"],["c"]];;[];;[[],[],[]]`],
];

const PRACTICAL_DE_PY_SPECS: CompactPySpec[] = PRACTICAL_DE_PY_TUPLES.map(
  ([title, company, difficulty, concept, tags, approachType, solutionCode, io]) => {
    const parts = io.includes(';;') ? io.split(';;') : io.split('|');
    const [inputExpr, expectedJson, customEdgeIn, customEdgeExp] = parts;
    const isDictReturn = expectedJson.trim().startsWith('{');
    const isBoolReturn = expectedJson.trim() === 'true' || expectedJson.trim() === 'false';
    const isNumReturn = /^[0-9.]+$/.test(expectedJson.trim());
    const isStrReturn = expectedJson.trim().startsWith('"');
    const isBoolArg =
      inputExpr.trim().startsWith('[') &&
      (title.includes('BigQuery Parquet') ||
        title.includes('Validate') ||
        title.includes('Partition') ||
        title.includes('Check'));
    const edgeInputExpr =
      customEdgeIn ??
      (inputExpr.trim().startsWith("'")
        ? "''"
        : /^[0-9]+$/.test(inputExpr.trim())
          ? '0'
          : '[]');
    const edgeExpectedJson =
      customEdgeExp ??
      (isDictReturn
        ? title.includes('Stream Tee')
          ? `{"ok":[],"dlq":[]}`
          : title.includes('Retry Queue') || title.includes('Tolerant')
            ? `{"ids":[],"errors":0}`
            : title.includes('Pub/Sub Pull')
              ? `{"ack":[],"nack":[],"dlq":[]}`
              : `{}`
        : isNumReturn
          ? '0'
          : isBoolReturn
            ? isBoolArg
              ? 'true'
              : 'false'
            : isStrReturn
              ? '"BLOCK_EMPTY"'
              : '[]');

    const fnParamMatch = solutionCode.match(/def\s+solve\(([^)]+)\)/);
    const params = fnParamMatch ? fnParamMatch[1] : 'data';

    return {
      title,
      company,
      difficulty,
      concept,
      tags,
      approachType,
      prompt: `Implement \`solve(${params})\` in Python using the **${approachType}** pattern for ${title.toLowerCase()}. Ensure deterministic output, clean empty-input handling, and production-grade edge-case safety.`,
      starterCode: `def solve(${params}):\n    \"\"\"${title} (${approachType})\"\"\"\n    pass\n`,
      buggyCode: `# BUGGY IMPLEMENTATION — Missing edge-case / validation guards\ndef solve(${params}):\n    return []\n`,
      solutionCode,
      inputExpr,
      expectedJson,
      edgeInputExpr,
      edgeExpectedJson,
    };
  }
);

export const PYTHON_EXTRA_100_SEEDS: QuestionSeed[] = [
  ...BESPOKE_PY_VARIANT_SPECS.map(toPythonSeed),
  ...PRACTICAL_DE_PY_SPECS.map(toPythonSeed),
];
