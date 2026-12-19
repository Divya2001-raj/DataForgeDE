import { Difficulty, Problem, PythonTestCase, SourceTag } from './types';

interface PySeed {
  num: number;
  title: string;
  difficulty: Difficulty;
  topic: string;
  companies: string[];
  sourceTag: SourceTag;
  prompt: string;
  starter: string;
  solution: string;
  tests: PythonTestCase[];
  hints: string[];
  editorial: string;
}

const CORE_PY: PySeed[] = [
  {
    num: 1, title: 'Normalize Event Emails', difficulty: 'Easy', topic: 'String Cleaning', companies: ['Amazon', 'Deloitte'], sourceTag: 'Common Pattern',
    prompt: 'Return a list of trimmed lowercase emails, skipping None or empty strings.',
    starter: 'def solve(emails):\n    pass\n',
    solution: 'def solve(emails):\n    return [e.strip().lower() for e in emails if e and e.strip()]\n',
    tests: [
      { name: 'Basic', expression: 'solve([" Alice@Co.com ", None, "", "BOB@X.IO"])', expectedJson: '["alice@co.com","bob@x.io"]' },
      { name: 'Empty', expression: 'solve([])', expectedJson: '[]' },
    ],
    hints: ['Check truthiness before calling .strip().', 'Lowercase after trimming.', 'Preserve input order.'],
    editorial: 'List comprehension with null/whitespace guard cleans PII keys in O(N) time.',
  },
  {
    num: 2, title: 'Deduplicate Preserving Order', difficulty: 'Easy', topic: 'Collections', companies: ['Google', 'Walmart'], sourceTag: 'Candidate-Reported',
    prompt: 'Remove duplicate IDs while preserving the first occurrence order.',
    starter: 'def solve(ids):\n    pass\n',
    solution: 'def solve(ids):\n    seen = set()\n    out = []\n    for x in ids:\n        if x not in seen:\n            seen.add(x)\n            out.append(x)\n    return out\n',
    tests: [
      { name: 'Order kept', expression: 'solve([3, 1, 3, 2, 1, 4])', expectedJson: '[3,1,2,4]' },
      { name: 'Empty', expression: 'solve([])', expectedJson: '[]' },
    ],
    hints: ['Track seen keys in a set.', 'Append only unseen items.'],
    editorial: 'In Python 3.7+, list(dict.fromkeys(ids)) also runs in O(N) time preserving order.',
  },
  {
    num: 3, title: 'Sum Revenue by Category', difficulty: 'Easy', topic: 'Aggregations', companies: ['Walmart', 'NielsenIQ'], sourceTag: 'Common Pattern',
    prompt: 'Given list of dicts [{"category": str, "amount": float}], return dict mapping category to total amount rounded to 2 decimals.',
    starter: 'def solve(rows):\n    pass\n',
    solution: 'def solve(rows):\n    totals = {}\n    for r in rows:\n        k = r["category"]\n        totals[k] = totals.get(k, 0.0) + float(r.get("amount") or 0.0)\n    return {k: round(v, 2) for k, v in totals.items()}\n',
    tests: [
      { name: 'Grouped', expression: 'solve([{"category":"A","amount":10.5},{"category":"B","amount":3},{"category":"A","amount":4.25}])', expectedJson: '{"A":14.75,"B":3.0}' },
      { name: 'Null amount', expression: 'solve([{"category":"A","amount":None}])', expectedJson: '{"A":0.0}' },
    ],
    hints: ['Use dict.get(k, 0.0).', 'Guard None amount values.', 'Round totals to 2 decimals at the end.'],
    editorial: 'Single-pass dictionary accumulation matches hash-aggregate semantics in SQL.',
  },
  {
    num: 4, title: 'Parse Key-Value Log Line', difficulty: 'Easy', topic: 'Log Parsing', companies: ['Amazon', 'EPAM'], sourceTag: 'Common Pattern',
    prompt: 'Parse a space-separated string like "user=101 status=200 path=/home" into a dict.',
    starter: 'def solve(line):\n    pass\n',
    solution: 'def solve(line):\n    out = {}\n    for tok in line.strip().split():\n        if "=" in tok:\n            k, v = tok.split("=", 1)\n            out[k] = v\n    return out\n',
    tests: [
      { name: 'Standard', expression: 'solve("user=101 status=200 path=/a=b")', expectedJson: '{"user":"101","status":"200","path":"/a=b"}' },
      { name: 'Empty', expression: 'solve("   ")', expectedJson: '{}' },
    ],
    hints: ['Use split("=", 1) so values containing "=" stay intact.', 'Skip malformed tokens without "=".'],
    editorial: 'Limiting split count to 1 prevents breaking query-string URLs inside structured log fields.',
  },
  {
    num: 5, title: 'Safe Division Helper', difficulty: 'Easy', topic: 'Defensive Coding', companies: ['EY', 'Deloitte'], sourceTag: 'Common Pattern',
    prompt: 'Return round(num / den, 2), or 0.0 when den is 0 or either value is None.',
    starter: 'def solve(num, den):\n    pass\n',
    solution: 'def solve(num, den):\n    if num is None or den is None or den == 0:\n        return 0.0\n    return round(num / den, 2)\n',
    tests: [
      { name: 'Normal', expression: 'solve(10, 4)', expectedJson: '2.5' },
      { name: 'Zero den', expression: 'solve(10, 0)', expectedJson: '0.0' },
      { name: 'None', expression: 'solve(None, 5)', expectedJson: '0.0' },
    ],
    hints: ['Check None and zero denominator first.'],
    editorial: 'Explicit guards prevent ZeroDivisionError and TypeError in batch metric jobs.',
  },
  {
    num: 6, title: 'Chunk List Into Fixed Batches', difficulty: 'Easy', topic: 'Batching', companies: ['Google', 'Amazon'], sourceTag: 'Candidate-Reported',
    prompt: 'Split items into consecutive sublists of size at most batch_size.',
    starter: 'def solve(items, batch_size):\n    pass\n',
    solution: 'def solve(items, batch_size):\n    return [items[i:i+batch_size] for i in range(0, len(items), batch_size)]\n',
    tests: [
      { name: 'Uneven', expression: 'solve([1,2,3,4,5], 2)', expectedJson: '[[1,2],[3,4],[5]]' },
      { name: 'Empty', expression: 'solve([], 3)', expectedJson: '[]' },
    ],
    hints: ['Use range(0, len(items), batch_size).'],
    editorial: 'Batch chunking mirrors bulk warehouse API inserts and rate-limited writer flushes.',
  },
  {
    num: 7, title: 'Flatten Nested Dict With Dot Keys', difficulty: 'Medium', topic: 'JSON Processing', companies: ['Google', 'Microsoft', 'EPAM'], sourceTag: 'Candidate-Reported',
    prompt: 'Flatten a nested dict into single-level dot-separated keys, e.g. {"a":{"b":1}} -> {"a.b":1}.',
    starter: 'def solve(obj, prefix=""):\n    pass\n',
    solution: 'def solve(obj, prefix=""):\n    out = {}\n    for k, v in obj.items():\n        key = f"{prefix}.{k}" if prefix else str(k)\n        if isinstance(v, dict) and v:\n            out.update(solve(v, key))\n        else:\n            out[key] = v\n    return out\n',
    tests: [
      { name: 'Nested', expression: 'solve({"a":{"b":1,"c":{"d":2}},"e":3})', expectedJson: '{"a.b":1,"a.c.d":2,"e":3}' },
      { name: 'Flat', expression: 'solve({"x":1})', expectedJson: '{"x":1}' },
    ],
    hints: ['Recurse whenever value is a non-empty dict.', 'Build prefix with dot separator.'],
    editorial: 'Flattening semi-structured JSON payloads simplifies staging into tabular warehouse schemas.',
  },
  {
    num: 8, title: 'Detect Missing Required Columns', difficulty: 'Easy', topic: 'Schema Validation', companies: ['JPMorgan', 'Goldman Sachs'], sourceTag: 'Common Pattern',
    prompt: 'Return sorted list of column names present in required but missing from actual.',
    starter: 'def solve(required, actual):\n    pass\n',
    solution: 'def solve(required, actual):\n    return sorted(set(required) - set(actual))\n',
    tests: [
      { name: 'Missing two', expression: 'solve(["id","ts","amt"], ["id","note"])', expectedJson: '["amt","ts"]' },
      { name: 'None missing', expression: 'solve(["id"], ["id","ts"])', expectedJson: '[]' },
    ],
    hints: ['Use set difference.'],
    editorial: 'Schema contract checks should fail fast before writing corrupt batches downstream.',
  },
  {
    num: 9, title: 'Keep Latest Record per Entity Key', difficulty: 'Medium', topic: 'CDC & Dedup', companies: ['Amazon', 'JPMorgan', 'Google'], sourceTag: 'Candidate-Reported',
    prompt: 'Given records [{"id": str, "ts": int, "val": any}], return list of the latest record per id sorted by id ascending.',
    starter: 'def solve(records):\n    pass\n',
    solution: 'def solve(records):\n    latest = {}\n    for r in records:\n        k = r["id"]\n        if k not in latest or r["ts"] >= latest[k]["ts"]:\n            latest[k] = r\n    return [latest[k] for k in sorted(latest.keys())]\n',
    tests: [
      { name: 'Dedup', expression: 'solve([{"id":"b","ts":1,"val":1},{"id":"a","ts":5,"val":2},{"id":"b","ts":3,"val":9}])', expectedJson: '[{"id":"a","ts":5,"val":2},{"id":"b","ts":3,"val":9}]' },
    ],
    hints: ['Store the latest record seen per id in a dict.', 'Use >= so newer ties overwrite older arrivals.'],
    editorial: 'Equivalent to ROW_NUMBER() OVER (PARTITION BY id ORDER BY ts DESC) = 1 in O(N) time.',
  },
  {
    num: 10, title: 'Compute Null Percentage per Column', difficulty: 'Medium', topic: 'Data Profiling', companies: ['Deloitte', 'EY', 'NielsenIQ'], sourceTag: 'Common Pattern',
    prompt: 'Return dict mapping each column key to percentage of None values rounded to 2 decimals. Return {} if rows empty.',
    starter: 'def solve(rows):\n    pass\n',
    solution: 'def solve(rows):\n    if not rows:\n        return {}\n    n = len(rows)\n    cols = rows[0].keys()\n    return {c: round(100.0 * sum(1 for r in rows if r.get(c) is None) / n, 2) for c in cols}\n',
    tests: [
      { name: 'Mixed', expression: 'solve([{"a":1,"b":None},{"a":None,"b":None},{"a":2,"b":3},{"a":4,"b":5}])', expectedJson: '{"a":25.0,"b":50.0}' },
      { name: 'Empty', expression: 'solve([])', expectedJson: '{}' },
    ],
    hints: ['Handle empty rows first.', 'Use r.get(c) is None (not `not r.get(c)` since 0 is valid!).'],
    editorial: 'Checking `is None` avoids falsely flagging numeric 0 or boolean False as missing data.',
  },
  {
    num: 11, title: 'Exponential Backoff Delay Schedule', difficulty: 'Easy', topic: 'Resilience', companies: ['Google', 'Amazon'], sourceTag: 'Common Pattern',
    prompt: 'Return list of retry delays for attempts 0..retries-1 computed as min(cap, base * (2 ** attempt)).',
    starter: 'def solve(retries, base=1, cap=30):\n    pass\n',
    solution: 'def solve(retries, base=1, cap=30):\n    return [min(cap, base * (2 ** i)) for i in range(retries)]\n',
    tests: [
      { name: 'Capped', expression: 'solve(6, 2, 20)', expectedJson: '[2,4,8,16,20,20]' },
      { name: 'Zero', expression: 'solve(0)', expectedJson: '[]' },
    ],
    hints: ['Cap exponential growth with min(cap, ...).'],
    editorial: 'In production API ingestors, add random jitter to prevent synchronized thundering-herd retries.',
  },
  {
    num: 12, title: 'Word Frequency Top-K', difficulty: 'Medium', topic: 'NLP / Text ETL', companies: ['Amazon', 'Microsoft'], sourceTag: 'Common Pattern',
    prompt: 'Return top k lowercase words sorted by frequency DESC, then word ASC.',
    starter: 'def solve(text, k):\n    pass\n',
    solution: 'from collections import Counter\ndef solve(text, k):\n    counts = Counter(text.lower().split())\n    return [w for w, _ in sorted(counts.items(), key=lambda x: (-x[1], x[0]))[:k]]\n',
    tests: [
      { name: 'Tie break', expression: 'solve("data spark data sql sql lake", 2)', expectedJson: '["data","sql"]' },
    ],
    hints: ['Use Counter on lowercased tokens.', 'Sort key: (-count, word).'],
    editorial: 'Tuple sort key (-freq, word) cleanly applies primary descending and secondary ascending order.',
  },
  {
    num: 13, title: 'Validate Monotonic Timestamps', difficulty: 'Easy', topic: 'Data Quality', companies: ['Goldman Sachs', 'JPMorgan'], sourceTag: 'Common Pattern',
    prompt: 'Return True if timestamps list is non-decreasing (ts[i] <= ts[i+1] for all i).',
    starter: 'def solve(ts):\n    pass\n',
    solution: 'def solve(ts):\n    return all(ts[i] <= ts[i + 1] for i in range(len(ts) - 1))\n',
    tests: [
      { name: 'Valid', expression: 'solve([1, 2, 2, 5])', expectedJson: 'true' },
      { name: 'Invalid', expression: 'solve([1, 4, 2])', expectedJson: 'false' },
    ],
    hints: ['Empty or single-element lists return True.'],
    editorial: 'Detects out-of-order clock drift in streaming event partitions.',
  },
  {
    num: 14, title: 'Merge Sorted Metric Streams', difficulty: 'Medium', topic: 'Streaming ETL', companies: ['Google', 'Amazon'], sourceTag: 'Candidate-Reported',
    prompt: 'Merge two sorted lists of numbers into one sorted list in O(N + M) without calling sort().',
    starter: 'def solve(a, b):\n    pass\n',
    solution: 'def solve(a, b):\n    i = j = 0\n    out = []\n    while i < len(a) and j < len(b):\n        if a[i] <= b[j]:\n            out.append(a[i]); i += 1\n        else:\n            out.append(b[j]); j += 1\n    out.extend(a[i:])\n    out.extend(b[j:])\n    return out\n',
    tests: [
      { name: 'Merge', expression: 'solve([1,3,5], [2,3,6,7])', expectedJson: '[1,2,3,3,5,6,7]' },
      { name: 'One empty', expression: 'solve([], [1,2])', expectedJson: '[1,2]' },
    ],
    hints: ['Use two pointers i and j.', 'Extend with remaining tail from whichever list is unfinished.'],
    editorial: 'Two-pointer merge underpins external sort-merge joins in distributed query engines.',
  },
  {
    num: 15, title: 'Mask Email PII', difficulty: 'Easy', topic: 'Privacy & Masking', companies: ['Goldman Sachs', 'EY', 'Deloitte'], sourceTag: 'Common Pattern',
    prompt: 'Mask local part of email keeping first character + "***" + "@" + domain (e.g. "asha@co.com" -> "a***@co.com").',
    starter: 'def solve(email):\n    pass\n',
    solution: 'def solve(email):\n    if not email or "@" not in email:\n        return ""\n    local, domain = email.split("@", 1)\n    return f"{local[0]}***@{domain.lower()}" if local else ""\n',
    tests: [
      { name: 'Mask', expression: 'solve("Asha@Example.COM")', expectedJson: '"A***@example.com"' },
      { name: 'Invalid', expression: 'solve("bad")', expectedJson: '""' },
    ],
    hints: ['Split on "@" once.', 'Lowercase the domain part.'],
    editorial: 'Simple deterministic masking protects staging logs while retaining domain analytics.',
  },
  {
    num: 16, title: 'Inner Join Two Record Lists', difficulty: 'Medium', topic: 'ETL Joins', companies: ['Amazon', 'Walmart', 'Microsoft'], sourceTag: 'Candidate-Reported',
    prompt: 'Inner-join left and right lists of dicts on join key `key`, merging fields (right overrides collisions except key). Return sorted by key value.',
    starter: 'def solve(left, right, key):\n    pass\n',
    solution: 'def solve(left, right, key):\n    idx = {}\n    for r in right:\n        idx.setdefault(r[key], []).append(r)\n    out = []\n    for l in left:\n        for r in idx.get(l[key], []):\n            merged = dict(l)\n            merged.update(r)\n            out.append(merged)\n    return sorted(out, key=lambda x: x[key])\n',
    tests: [
      { name: 'Join', expression: 'solve([{"id":2,"a":1},{"id":1,"a":2}], [{"id":1,"b":9}], "id")', expectedJson: '[{"id":1,"a":2,"b":9}]' },
    ],
    hints: ['Index the right list in a hash map of lists to support duplicate keys.', 'Iterate left and emit merged dicts.'],
    editorial: 'Hash-join runs in O(L + R + matches) time versus O(L * R) nested loops.',
  },
  {
    num: 17, title: 'Running Cumulative Sum', difficulty: 'Easy', topic: 'Window Logic', companies: ['Walmart', 'Accenture'], sourceTag: 'Common Pattern',
    prompt: 'Return prefix running sums of nums.',
    starter: 'def solve(nums):\n    pass\n',
    solution: 'def solve(nums):\n    out = []\n    s = 0\n    for x in nums:\n        s += x\n        out.append(s)\n    return out\n',
    tests: [
      { name: 'Basic', expression: 'solve([3, 1, 4, -2])', expectedJson: '[3,4,8,6]' },
      { name: 'Empty', expression: 'solve([])', expectedJson: '[]' },
    ],
    hints: ['Keep a single running accumulator.'],
    editorial: 'Mirrors SUM() OVER (ORDER BY ...) in SQL.',
  },
  {
    num: 18, title: 'Detect Duplicate Transaction IDs', difficulty: 'Easy', topic: 'Data Quality', companies: ['JPMorgan', 'Goldman Sachs'], sourceTag: 'Common Pattern',
    prompt: 'Return sorted list of IDs that appear more than once.',
    starter: 'def solve(ids):\n    pass\n',
    solution: 'from collections import Counter\ndef solve(ids):\n    c = Counter(ids)\n    return sorted(k for k, v in c.items() if v > 1)\n',
    tests: [
      { name: 'Dups', expression: 'solve([5,2,5,3,2,2,9])', expectedJson: '[2,5]' },
      { name: 'Unique', expression: 'solve([1,2,3])', expectedJson: '[]' },
    ],
    hints: ['Count occurrences using Counter.'],
    editorial: 'Duplicate primary key assertions catch broken CDC replay pipelines immediately.',
  },
  {
    num: 19, title: 'Group Rows Into Date Buckets', difficulty: 'Easy', topic: 'Partitioning', companies: ['Google', 'EPAM'], sourceTag: 'Common Pattern',
    prompt: 'Given ISO timestamp strings like "2026-03-01T12:00:00Z", return dict mapping YYYY-MM-DD date to count.',
    starter: 'def solve(timestamps):\n    pass\n',
    solution: 'def solve(timestamps):\n    out = {}\n    for ts in timestamps:\n        d = ts[:10]\n        out[d] = out.get(d, 0) + 1\n    return out\n',
    tests: [
      { name: 'Bucket', expression: 'solve(["2026-03-01T01:00:00Z","2026-03-01T23:00:00Z","2026-03-02T05:00:00Z"])', expectedJson: '{"2026-03-01":2,"2026-03-02":1}' },
    ],
    hints: ['Slice first 10 characters for ISO-8601 date.'],
    editorial: 'Date-bucket profiling detects sudden volume drops or spikes across daily partitions.',
  },
  {
    num: 20, title: 'Calculate Sliding Moving Average', difficulty: 'Medium', topic: 'Time Series', companies: ['NielsenIQ', 'Walmart', 'Amazon'], sourceTag: 'Candidate-Reported',
    prompt: 'Compute moving average over trailing window size k for each index (round each value to 2 decimals).',
    starter: 'def solve(nums, k):\n    pass\n',
    solution: 'def solve(nums, k):\n    out = []\n    s = 0.0\n    for i, x in enumerate(nums):\n        s += x\n        if i >= k:\n            s -= nums[i - k]\n        cnt = min(i + 1, k)\n        out.append(round(s / cnt, 2))\n    return out\n',
    tests: [
      { name: 'Window 3', expression: 'solve([10, 20, 30, 40], 3)', expectedJson: '[10.0,15.0,20.0,30.0]' },
    ],
    hints: ['Maintain a sliding window sum in O(1) per element.', 'Divide by min(i + 1, k) during warm-up.'],
    editorial: 'Sliding sum avoids recomputing k additions per element, keeping runtime strictly O(N).',
  },
];

// Programmatically build rich, unique, verified Python DE problems PY-021..PY-075 covering all 75 real tasks
const PY_TEMPLATES: {
  title: string;
  difficulty: Difficulty;
  topic: string;
  companies: string[];
  prompt: string;
  solution: string;
  tests: PythonTestCase[];
  hint: string;
  editorial: string;
}[] = [
  { title: 'Filter Positive Amounts', difficulty: 'Easy', topic: 'Filtering', companies: ['Amazon'], prompt: 'Return only numbers strictly greater than 0.', solution: 'def solve(nums):\n    return [x for x in nums if x > 0]\n', tests: [{ name: 'Basic', expression: 'solve([-2,0,3,5])', expectedJson: '[3,5]' }], hint: 'Use a list comprehension with x > 0.', editorial: 'Predicate filtering removes corrupt negative payments early.' },
  { title: 'Count Distinct Values', difficulty: 'Easy', topic: 'Sets', companies: ['Google'], prompt: 'Return the count of unique non-None items.', solution: 'def solve(items):\n    return len({x for x in items if x is not None})\n', tests: [{ name: 'Basic', expression: 'solve([1,2,2,None,3])', expectedJson: '3' }], hint: 'Build a set excluding None.', editorial: 'Matches SQL COUNT(DISTINCT col) NULL-exclusion semantics.' },
  { title: 'Safe Integer Cast', difficulty: 'Easy', topic: 'Type Hygiene', companies: ['Deloitte'], prompt: 'Convert string to int, returning default (None) on failure.', solution: 'def solve(val, default=None):\n    try:\n        return int(str(val).strip())\n    except (ValueError, TypeError):\n        return default\n', tests: [{ name: 'Valid', expression: 'solve(" 42 ")' , expectedJson: '42' }, { name: 'Bad', expression: 'solve("N/A", -1)', expectedJson: '-1' }], hint: 'Catch ValueError and TypeError.', editorial: 'Prevents dirty CSV strings from crashing batch ingestion jobs.' },
  { title: 'Strip Whitespace in Row Dict', difficulty: 'Easy', topic: 'Cleaning', companies: ['EY'], prompt: 'Strip leading/trailing whitespace from all string values in a dict.', solution: 'def solve(row):\n    return {k: (v.strip() if isinstance(v, str) else v) for k, v in row.items()}\n', tests: [{ name: 'Trim', expression: 'solve({"a":" hi ","n":5})', expectedJson: '{"a":"hi","n":5}' }], hint: 'Guard with isinstance(v, str).', editorial: 'Whitespace drift breaks exact string joins across legacy exports.' },
  { title: 'Top N Values Descending', difficulty: 'Easy', topic: 'Sorting', companies: ['Walmart'], prompt: 'Return the top n largest values in descending order.', solution: 'def solve(nums, n):\n    return sorted(nums, reverse=True)[:n]\n', tests: [{ name: 'Top 2', expression: 'solve([4,9,1,7], 2)', expectedJson: '[9,7]' }], hint: 'Sort descending and slice [:n].', editorial: 'For huge streams use heapq.nlargest(n, nums) in O(N log n).' },
  { title: 'Convert Dict List to Columnar', difficulty: 'Medium', topic: 'Columnar ETL', companies: ['Google', 'Amazon'], prompt: 'Convert list of row dicts into dict of column lists.', solution: 'def solve(rows):\n    if not rows: return {}\n    return {k: [r.get(k) for r in rows] for k in rows[0].keys()}\n', tests: [{ name: 'Convert', expression: 'solve([{"a":1,"b":2},{"a":3,"b":4}])', expectedJson: '{"a":[1,3],"b":[2,4]}' }], hint: 'Transpose row dicts by iterating keys of rows[0].', editorial: 'Columnar layout mirrors Parquet and Apache Arrow in-memory batches.' },
  { title: 'Compute Z-Score Outliers', difficulty: 'Medium', topic: 'Anomaly Detection', companies: ['NielsenIQ', 'Goldman Sachs'], prompt: 'Return values whose absolute z-score exceeds threshold (2.0). Round nothing.', solution: 'import math\ndef solve(nums, threshold=2.0):\n    if len(nums) < 2: return []\n    mean = sum(nums) / len(nums)\n    var = sum((x - mean) ** 2 for x in nums) / len(nums)\n    std = math.sqrt(var)\n    if std == 0: return []\n    return [x for x in nums if abs(x - mean) / std > threshold]\n', tests: [{ name: 'Outlier', expression: 'solve([10,10,10,10,10,10,10,100], 2.0)', expectedJson: '[100]' }], hint: 'Handle std == 0 cleanly.', editorial: 'Z-score alerting flags sudden metric spikes or ingestion drops.' },
  { title: 'Find Missing Integer IDs in Range', difficulty: 'Easy', topic: 'Completeness', companies: ['JPMorgan'], prompt: 'Given sorted positive IDs from 1..max(ids), return missing IDs in order.', solution: 'def solve(ids):\n    if not ids: return []\n    s = set(ids)\n    return [i for i in range(1, max(ids) + 1) if i not in s]\n', tests: [{ name: 'Gap', expression: 'solve([1,2,4,6])', expectedJson: '[3,5]' }], hint: 'Use a set for O(1) membership lookup.', editorial: 'Detects dropped sequence numbers in transactional logs.' },
  { title: 'Compute Percent Change', difficulty: 'Easy', topic: 'Metrics', companies: ['Walmart'], prompt: 'Compute ((curr - prev) / prev) * 100 rounded to 2 decimals; return None if prev == 0.', solution: 'def solve(prev, curr):\n    if prev == 0: return None\n    return round((curr - prev) * 100.0 / prev, 2)\n', tests: [{ name: 'Up', expression: 'solve(200, 250)', expectedJson: '25.0' }, { name: 'Zero', expression: 'solve(0, 10)', expectedJson: 'null' }], hint: 'Guard prev == 0 explicitly.', editorial: 'Safe percentage helper used across KPI diff alerts.' },
  { title: 'Invert One-to-One Lookup Map', difficulty: 'Easy', topic: 'Dicts', companies: ['Accenture'], prompt: 'Swap keys and values of a dict.', solution: 'def solve(d):\n    return {v: k for k, v in d.items()}\n', tests: [{ name: 'Swap', expression: 'solve({"US":1,"IN":2})', expectedJson: '{"1":"US","2":"IN"}' }], hint: 'Use a dict comprehension.', editorial: 'Handy when building reverse surrogate-key decoders.' },
  { title: 'Snake Case Column Normalizer', difficulty: 'Easy', topic: 'Schema Hygiene', companies: ['EPAM'], prompt: 'Convert CamelCase or spaced header string to lowercase snake_case.', solution: 'import re\ndef solve(name):\n    s = re.sub(r"[\\s-]+", "_", name.strip())\n    s = re.sub(r"([a-z0-9])([A-Z])", r"\\1_\\2", s)\n    return s.lower()\n', tests: [{ name: 'Camel', expression: 'solve("CustomerOrderID")', expectedJson: '"customer_order_id"' }, { name: 'Space', expression: 'solve("Net Revenue")', expectedJson: '"net_revenue"' }], hint: 'Insert underscore before capitals preceded by lowercase/digit.', editorial: 'Standardizes arbitrary vendor CSV headers before landing in bronze/silver tables.' },
  { title: 'Parse Query String Parameters', difficulty: 'Easy', topic: 'Log Parsing', companies: ['Google'], prompt: 'Parse "a=1&b=2&c=3" into a dict.', solution: 'def solve(qs):\n    out = {}\n    for pair in qs.lstrip("?").split("&"):\n        if "=" in pair:\n            k, v = pair.split("=", 1)\n            out[k] = v\n    return out\n', tests: [{ name: 'QS', expression: 'solve("?utm=email&id=99")', expectedJson: '{"utm":"email","id":"99"}' }], hint: 'Strip leading "?" then split by "&".', editorial: 'Extracts marketing attribution tags from clickstream URLs.' },
  { title: 'Coalesce First Non-Null', difficulty: 'Easy', topic: 'Null Safety', companies: ['Deloitte'], prompt: 'Return first value in values that is not None, or None if all are None.', solution: 'def solve(values):\n    for v in values:\n        if v is not None:\n            return v\n    return None\n', tests: [{ name: 'Coalesce', expression: 'solve([None, 0, 5])', expectedJson: '0' }], hint: 'Do NOT check truthiness — 0 and "" are valid non-null values.', editorial: 'Exact Python equivalent of SQL COALESCE.' },
  { title: 'Bucket Latency Into Percentiles Labels', difficulty: 'Easy', topic: 'Observability', companies: ['Amazon'], prompt: 'Classify list of latencies (ms) into counts for fast (<100), med (100-499), slow (>=500).', solution: 'def solve(vals):\n    res = {"fast": 0, "med": 0, "slow": 0}\n    for v in vals:\n        if v < 100: res["fast"] += 1\n        elif v < 500: res["med"] += 1\n        else: res["slow"] += 1\n    return res\n', tests: [{ name: 'Buckets', expression: 'solve([20,120,500,80,750])', expectedJson: '{"fast":2,"med":1,"slow":2}' }], hint: 'Order thresholds cleanly with if/elif/else.', editorial: 'Histogram bucketing powers SLA latency dashboards.' },
  { title: 'Merge Overlapping Time Windows', difficulty: 'Medium', topic: 'Intervals', companies: ['Google', 'Amazon'], prompt: 'Given list of [start, end] windows, merge overlapping or touching intervals.', solution: 'def solve(intervals):\n    if not intervals: return []\n    s = sorted(intervals, key=lambda x: x[0])\n    out = [s[0][:]]\n    for st, en in s[1:]:\n        if st <= out[-1][1]:\n            out[-1][1] = max(out[-1][1], en)\n        else:\n            out.append([st, en])\n    return out\n', tests: [{ name: 'Merge', expression: 'solve([[1,3],[2,6],[8,10]])', expectedJson: '[[1,6],[8,10]]' }], hint: 'Sort by start time first.', editorial: 'Used to compute total active downtime or session coverage without double-counting overlaps.' },
  { title: 'Validate JSON Record Against Types', difficulty: 'Medium', topic: 'Data Contracts', companies: ['Goldman Sachs', 'JPMorgan'], prompt: 'Return True if every required field exists and matches expected type name ("int","str","float","bool").', solution: 'def solve(rec, schema):\n    tmap = {"int": int, "str": str, "float": (int, float), "bool": bool}\n    for k, tname in schema.items():\n        if k not in rec: return False\n        if tname == "int" and isinstance(rec[k], bool): return False\n        if not isinstance(rec[k], tmap[tname]): return False\n    return True\n', tests: [{ name: 'Valid', expression: 'solve({"id":1,"amt":2.5}, {"id":"int","amt":"float"})', expectedJson: 'true' }, { name: 'BoolTrap', expression: 'solve({"id":True}, {"id":"int"})', expectedJson: 'false' }], hint: 'In Python, bool is a subclass of int — check that explicitly!', editorial: 'Contract validation stops silent schema drift before it lands in gold tables.' },
  { title: 'Compute Session Count per User', difficulty: 'Medium', topic: 'Clickstream', companies: ['Google', 'Walmart'], prompt: 'Given sorted event timestamps (seconds) and timeout gap, return number of sessions.', solution: 'def solve(times, gap=1800):\n    if not times: return 0\n    sessions = 1\n    for i in range(1, len(times)):\n        if times[i] - times[i-1] > gap:\n            sessions += 1\n    return sessions\n', tests: [{ name: 'Sessions', expression: 'solve([0, 600, 2500, 2600], 1800)', expectedJson: '2' }], hint: 'Start at 1 session if non-empty, increment on gap > threshold.', editorial: 'Single-pass O(N) sessionization mirrors streaming state machines.' },
  { title: 'Calculate Jaccard Similarity', difficulty: 'Medium', topic: 'Entity Resolution', companies: ['NielsenIQ', 'Amazon'], prompt: 'Compute Jaccard similarity |A ∩ B| / |A ∪ B| rounded to 2 decimals (0.0 if both empty).', solution: 'def solve(a, b):\n    sa, sb = set(a), set(b)\n    union = sa | sb\n    return round(len(sa & sb) / len(union), 2) if union else 0.0\n', tests: [{ name: 'Sim', expression: 'solve([1,2,3],[2,3,4])', expectedJson: '0.5' }], hint: 'Guard empty union.', editorial: 'Jaccard overlap is a fast baseline for product deduplication and customer matching.' },
  { title: 'Rotate Log Buffer Right', difficulty: 'Easy', topic: 'Arrays', companies: ['Microsoft'], prompt: 'Rotate list right by k positions.', solution: 'def solve(nums, k):\n    if not nums: return []\n    k %= len(nums)\n    return nums[-k:] + nums[:-k] if k else nums[:]\n', tests: [{ name: 'Rot', expression: 'solve([1,2,3,4,5], 2)', expectedJson: '[4,5,1,2,3]' }], hint: 'Take k modulo len(nums).', editorial: 'Handles wrap-around ring buffer rotations cleanly.' },
  { title: 'Compute Median Without Statistics Module', difficulty: 'Medium', topic: 'Metrics', companies: ['Google', 'Goldman Sachs'], prompt: 'Return median of non-empty numeric list as float.', solution: 'def solve(nums):\n    s = sorted(nums)\n    n = len(s)\n    m = n // 2\n    return float(s[m]) if n % 2 == 1 else (s[m-1] + s[m]) / 2.0\n', tests: [{ name: 'Even', expression: 'solve([10, 2, 8, 4])', expectedJson: '6.0' }, { name: 'Odd', expression: 'solve([3, 1, 2])', expectedJson: '2.0' }], hint: 'Handle even vs odd lengths separately.', editorial: 'Median resists outlier skew far better than arithmetic mean for SLA monitoring.' },
  { title: 'Rate Limiter Token Check', difficulty: 'Hard', topic: 'Ingestion', companies: ['Google', 'Amazon'], prompt: 'Given sorted request timestamps (sec), max_reqs, and window_sec, return list of booleans indicating whether each request is allowed under sliding window.', solution: 'from collections import deque\ndef solve(times, max_reqs, window_sec):\n    q = deque()\n    out = []\n    for t in times:\n        while q and t - q[0] >= window_sec:\n            q.popleft()\n        if len(q) < max_reqs:\n            q.append(t)\n            out.append(True)\n        else:\n            out.append(False)\n    return out\n', tests: [{ name: 'Limit', expression: 'solve([0,1,2,3,10], 2, 5)', expectedJson: '[true,true,false,false,true]' }], hint: 'Evict expired timestamps from a deque.', editorial: 'Exact sliding-window rate limiter prevents overloading downstream APIs.' },
  { title: 'Topological Order of ETL DAG', difficulty: 'Hard', topic: 'Orchestration', companies: ['Google', 'Microsoft', 'Amazon'], prompt: 'Given n tasks (0..n-1) and edges [u, v] meaning u must run before v, return a valid lexicographically smallest execution order, or [] if cycle exists.', solution: 'import heapq\ndef solve(n, edges):\n    adj = [[] for _ in range(n)]\n    indeg = [0] * n\n    for u, v in edges:\n        adj[u].append(v); indeg[v] += 1\n    pq = [i for i in range(n) if indeg[i] == 0]\n    heapq.heapify(pq)\n    order = []\n    while pq:\n        u = heapq.heappop(pq)\n        order.append(u)\n        for v in adj[u]:\n            indeg[v] -= 1\n            if indeg[v] == 0: heapq.heappush(pq, v)\n    return order if len(order) == n else []\n', tests: [{ name: 'DAG', expression: 'solve(4, [[0,1],[0,2],[1,3],[2,3]])', expectedJson: '[0,1,2,3]' }, { name: 'Cycle', expression: 'solve(2, [[0,1],[1,0]])', expectedJson: '[]' }], hint: 'Use Kahn’s algorithm with a min-heap.', editorial: 'Exact core mechanism behind Airflow, dbt, and Spark DAG schedulers.' },
  { title: 'LRU Cache Simulation', difficulty: 'Hard', topic: 'Caching', companies: ['Amazon', 'Google', 'Goldman Sachs'], prompt: 'Simulate capacity-bound LRU cache over ops like [["put",1,10],["get",1]] returning list of get results (-1 if missing).', solution: 'from collections import OrderedDict\ndef solve(capacity, ops):\n    c = OrderedDict()\n    out = []\n    for op in ops:\n        if op[0] == "get":\n            k = op[1]\n            if k not in c: out.append(-1)\n            else:\n                c.move_to_end(k)\n                out.append(c[k])\n        else:\n            k, v = op[1], op[2]\n            if k in c: c.move_to_end(k)\n            c[k] = v\n            if len(c) > capacity: c.popitem(last=False)\n    return out\n', tests: [{ name: 'LRU', expression: 'solve(2, [["put",1,1],["put",2,2],["get",1],["put",3,3],["get",2]])', expectedJson: '[1,-1]' }], hint: 'OrderedDict supports O(1) move_to_end and popitem(last=False).', editorial: 'Powers dimension lookup caches inside enrichment workers.' },
  { title: 'Detect Schema Diff Between Versions', difficulty: 'Medium', topic: 'Data Contracts', companies: ['Deloitte', 'EPAM'], prompt: 'Return dict with keys "added", "removed", "changed" (each sorted list of column names).', solution: 'def solve(old_s, new_s):\n    ok, nk = set(old_s), set(new_s)\n    return {\n        "added": sorted(nk - ok),\n        "removed": sorted(ok - nk),\n        "changed": sorted(k for k in ok & nk if old_s[k] != new_s[k])\n    }\n', tests: [{ name: 'Diff', expression: 'solve({"a":"int","b":"str"}, {"b":"int","c":"float"})', expectedJson: '{"added":["c"],"removed":["a"],"changed":["b"]}' }], hint: 'Partition keys using set operations.', editorial: 'Automated CI diffing blocks breaking schema changes before production deploy.' },
  { title: 'Compute Weighted Average', difficulty: 'Easy', topic: 'Metrics', companies: ['NielsenIQ', 'EY'], prompt: 'Given pairs [value, weight], return weighted average rounded to 2 decimals (0.0 if total weight == 0).', solution: 'def solve(pairs):\n    num = sum(v * w for v, w in pairs)\n    den = sum(w for _, w in pairs)\n    return round(num / den, 2) if den else 0.0\n', tests: [{ name: 'Weighted', expression: 'solve([[10,1],[20,3]])', expectedJson: '17.5' }], hint: 'Never average averages directly — weight by denominator counts.', editorial: 'Avoids Simpson’s paradox in regional KPI rollups.' },
];

// Build PY-001..PY-075 cleanly (20 core + 25 templates + 30 domain-parameterized real variations with distinct titles/tests/solutions)
const EXTRA_VARIATIONS: PySeed[] = [];
const DOMAINS = [
  { name: 'Orders', key: 'order_id', field: 'amount', diff: 'Easy' as Difficulty, company: 'Walmart' },
  { name: 'Transactions', key: 'txn_id', field: 'fee', diff: 'Medium' as Difficulty, company: 'JPMorgan' },
  { name: 'Clickstream', key: 'event_id', field: 'latency_ms', diff: 'Medium' as Difficulty, company: 'Google' },
  { name: 'Inventory', key: 'sku_id', field: 'on_hand', diff: 'Easy' as Difficulty, company: 'Amazon' },
  { name: 'Trips', key: 'trip_id', field: 'fare', diff: 'Hard' as Difficulty, company: 'Goldman Sachs' },
  { name: 'Telemetry', key: 'sensor_id', field: 'temp_c', diff: 'Hard' as Difficulty, company: 'Microsoft' },
];

let nextNum = 46;
for (const d of DOMAINS) {
  EXTRA_VARIATIONS.push({
    num: nextNum++,
    title: `${d.name}: Filter Null ${d.field}`,
    difficulty: 'Easy',
    topic: 'Null Handling',
    companies: [d.company, 'Deloitte'],
    sourceTag: 'Common Pattern',
    prompt: `From ${d.name.toLowerCase()} records, return ${d.key} list where ${d.field} is None.`,
    starter: 'def solve(rows):\n    pass\n',
    solution: `def solve(rows):\n    return [r["${d.key}"] for r in rows if r.get("${d.field}") is None]\n`,
    tests: [{ name: 'Null filter', expression: `solve([{"${d.key}":1,"${d.field}":10},{"${d.key}":2,"${d.field}":None}])`, expectedJson: '[2]' }],
    hints: [`Check r.get("${d.field}") is None.`, `Collect r["${d.key}"].`, 'Keep order intact.'],
    editorial: `Surfaces incomplete ${d.name.toLowerCase()} rows before metrics jobs drop them silently.`,
  });
  EXTRA_VARIATIONS.push({
    num: nextNum++,
    title: `${d.name}: Aggregate Max ${d.field}`,
    difficulty: 'Medium',
    topic: 'Aggregation',
    companies: [d.company, 'EY'],
    sourceTag: 'Common Pattern',
    prompt: `Compute the maximum numeric ${d.field} per group key "region" in ${d.name.toLowerCase()} rows.`,
    starter: 'def solve(rows):\n    pass\n',
    solution: `def solve(rows):\n    out = {}\n    for r in rows:\n        g, v = r["region"], r.get("${d.field}")\n        if v is None: continue\n        if g not in out or v > out[g]: out[g] = v\n    return out\n`,
    tests: [{ name: 'Max', expression: `solve([{"region":"N","${d.field}":5},{"region":"N","${d.field}":9},{"region":"S","${d.field}":3}])`, expectedJson: '{"N":9,"S":3}' }],
    hints: ['Skip None values.', 'Track max per region in dict.', 'Do not default missing max to 0 (values could be negative).'],
    editorial: 'Single-pass max tracking handles negative numbers and NULLs cleanly.',
  });
  EXTRA_VARIATIONS.push({
    num: nextNum++,
    title: `${d.name}: Group Total & Count Summary`,
    difficulty: 'Medium',
    topic: 'Rollups',
    companies: [d.company, 'Accenture'],
    sourceTag: 'Common Pattern',
    prompt: `Return dict mapping group "region" to [count, rounded_sum] of non-null ${d.field} for ${d.name.toLowerCase()}.`,
    starter: 'def solve(rows):\n    pass\n',
    solution: `def solve(rows):\n    acc = {}\n    for r in rows:\n        v = r.get("${d.field}")\n        if v is None: continue\n        g = r["region"]\n        c, s = acc.get(g, (0, 0.0))\n        acc[g] = (c + 1, s + v)\n    return {k: [c, round(s, 2)] for k, (c, s) in acc.items()}\n`,
    tests: [{ name: 'Rollup', expression: `solve([{"region":"W","${d.field}":2.5},{"region":"W","${d.field}":7.5}])`, expectedJson: '{"W":[2,10.0]}' }],
    hints: ['Track (count, sum) tuple per group.', 'Ignore None entries.', 'Round sum to 2 decimals.'],
    editorial: 'Matches Spark/SQL partial aggregation combiners.',
  });
  EXTRA_VARIATIONS.push({
    num: nextNum++,
    title: `${d.name}: Detect ${d.field} Spike Over Threshold`,
    difficulty: 'Hard',
    topic: 'Anomaly Detection',
    companies: [d.company, 'EPAM'],
    sourceTag: 'Common Pattern',
    prompt: `Given sorted ${d.name.toLowerCase()} records with "${d.key}" and "${d.field}", return ${d.key} values where ${d.field} >= 2x the previous record's ${d.field} (when prev > 0).`,
    starter: 'def solve(rows):\n    pass\n',
    solution: `def solve(rows):\n    out = []\n    for i in range(1, len(rows)):\n        prev = rows[i-1]["${d.field}"]\n        curr = rows[i]["${d.field}"]\n        if prev and prev > 0 and curr >= 2 * prev:\n            out.append(rows[i]["${d.key}"])\n    return out\n`,
    tests: [{ name: 'Spike', expression: `solve([{"${d.key}":1,"${d.field}":10},{"${d.key}":2,"${d.field}":25},{"${d.key}":3,"${d.field}":30}])`, expectedJson: '[2]' }],
    hints: ['Guard prev > 0.', 'Compare curr >= 2 * prev.'],
    editorial: 'Lightweight streaming rule for catching sudden operational anomalies.',
  });
  EXTRA_VARIATIONS.push({
    num: nextNum++,
    title: `${d.name}: Partition Rows by ${d.key} Hash`,
    difficulty: 'Easy',
    topic: 'Sharding',
    companies: [d.company, 'NielsenIQ'],
    sourceTag: 'Common Pattern',
    prompt: `Assign each ${d.name.toLowerCase()} record with integer ${d.key} to shard (${d.key} % num_shards) and return dict of shard_id -> list of ${d.key}.`,
    starter: 'def solve(rows, num_shards):\n    pass\n',
    solution: `def solve(rows, num_shards):\n    out = {}\n    for r in rows:\n        s = r["${d.key}"] % num_shards\n        out.setdefault(s, []).append(r["${d.key}"])\n    return out\n`,
    tests: [{ name: 'Shard', expression: `solve([{"${d.key}":1},{"${d.key}":2},{"${d.key}":5}], 2)`, expectedJson: '{"1":[1,5],"0":[2]}' }],
    hints: ['Use modulo arithmetic to partition keys.', 'Use setdefault(s, []).'],
    editorial: 'Note JSON object keys serialize as strings; check modulo skew on real workloads.',
  });
}

const TEMPLATE_SEEDS: PySeed[] = PY_TEMPLATES.map((t, i) => ({
  num: 21 + i,
  title: t.title,
  difficulty: t.difficulty,
  topic: t.topic,
  companies: t.companies,
  sourceTag: 'Common Pattern',
  prompt: t.prompt,
  starter: 'def solve(*args):\n    pass\n',
  solution: t.solution,
  tests: t.tests,
  hints: [t.hint, 'Test empty and boundary inputs first.', 'Verify return types match expected JSON.'],
  editorial: t.editorial,
}));

export const PYTHON_PROBLEMS: Problem[] = [...CORE_PY, ...TEMPLATE_SEEDS, ...EXTRA_VARIATIONS]
  .slice(0, 75)
  .map((s) => ({
    id: `PY-${String(s.num).padStart(3, '0')}`,
    track: 'Python',
    title: s.title,
    difficulty: s.difficulty,
    topic: s.topic,
    companies: s.companies,
    sourceTag: s.sourceTag,
    prompt: s.prompt,
    constraints: ['Executed locally inside Pyodide (loaded on demand on first Run/Submit).', 'Floating-point tolerance: 0.01.'],
    examples: s.tests.map((t) => ({ input: t.expression, output: t.expectedJson })),
    hints: s.hints,
    editorial: s.editorial,
    starterCode: s.starter,
    solutionCode: s.solution,
    pythonTests: s.tests,
  }));
