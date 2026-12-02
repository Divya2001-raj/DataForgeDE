import { McqSet } from '../../types/platform';
import { buildMcqSet } from './helpers';

export const CONCEPTS_3_DSA_1_SETS: McqSet[] = [
  buildMcqSet({
    id: 'mcq-dsa-01',
    setNumber: 24,
    trackId: 'dsa',
    trackSetIndex: 1,
    title: 'Sliding Window, Two Pointers & Streaming Rate Limiters',
    focusSummary: 'Fixed/variable sliding windows, monotonic deques for sliding-window max, two-pointer sorted log merges, ring-buffer rate limiters, and O(1) amortized streaming stats.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Connects classic Sliding Window & Two-Pointer patterns directly to Data Engineering streaming telemetry and log-merging problems.',
        explanation:
          'In Data Engineering DSA rounds (especially Google), interviewers rarely ask puzzle-box tricks in isolation—they frame them as **5-minute sliding window anomaly detectors**, **two-pointer sorted log/interval merges**, and **per-tenant API rate limiters**. Mastering sliding windows turns `$O(N \\cdot K)$` brute-force slice scans into single-pass `$O(N)$` streaming operators.',
        keyTerms: [
          {
            term: 'Variable-Size Sliding Window',
            definition: 'Expanding `right` to ingest incoming stream events and advancing `left` whenever a constraint breaks (e.g., `event_ts[right] - event_ts[left] > window_sec` or distinct keys > K).',
          },
          {
            term: 'Monotonic Decreasing Deque',
            definition: 'A double-ended queue storing candidate indices in strictly decreasing value order—enabling `$O(1)` amortized sliding-window MAX/MIN queries over streaming metrics.',
          },
          {
            term: 'Two Pointers (Sorted Streams)',
            definition: 'Walking two cursors `i` and `j` forward through two sorted logs or interval lists in `$O(N + M)$` time and `$O(1)` extra space without re-sorting.',
          },
          {
            term: 'Sliding Window Log vs Token Bucket',
            definition: 'Exact Sliding Window Log tracks timestamps in a `deque` (exact burst enforcement, `$O(W)$` memory); Token Bucket uses 2 scalars (`tokens, last_refill`) for `$O(1)` memory per tenant.',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Shows how a deque removes expired timestamps to compute rolling 60-second error bursts in strict O(N) time.',
        title: 'Counting Max Errors in Any Rolling 60-Second Window',
        input: 'Sorted error timestamps (sec): `[10, 22, 45, 68, 72, 75, 130]`, `W = 60`.',
        transformation:
          'Push each `ts` to `deque`. While `deque[0] < ts - 60` (strictly older than 60s window), `popleft()`. At `ts=75`: pop `10` (`75-60=15`), leaving `[22, 45, 68, 72, 75]` -> window count `5`! Each timestamp enters and leaves the deque AT MOST ONCE.',
        output: 'Max burst = `5` in `O(N)` total time instead of `O(N^2)` slice filtering.',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Gives a repeatable mental template for coding streaming window & two-pointer interview problems cleanly.',
        steps: [
          {
            stepTitle: 'Step 1: Verify Monotonicity Before Picking Sliding Window',
            detail: 'Sliding window (`left` only moves forward) ONLY works when the window condition is monotonic—if numbers can be negative for a target-sum query, use **Prefix Sum + HashMap** instead!',
          },
          {
            stepTitle: 'Step 2: Evict Expired Elements Using `while` (Not `if`)',
            detail: 'Always evict with `while window_invalid:`! Using `if` leaves multiple stale timestamps inside the deque after a quiet gap.',
          },
          {
            stepTitle: 'Step 3: Use `collections.deque` (Never `list.pop(0)`)',
            detail: '`list.pop(0)` shifts the entire Python array in `$O(N)$`, silently degrading your streaming window to `$O(N^2)`!',
          },
          {
            stepTitle: 'Step 4: Prefer Two Pointers Over Hash-Sets on Already-Sorted Logs',
            detail: 'When joining or intersecting two pre-sorted ID/timestamp arrays of 100M elements, two pointers run in `$O(1)` RAM instead of blowing memory with a giant `set()`.',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Helps you pick the right invariant and catch classic off-by-one and complexity traps live.',
        clarifyingChecks: [
          'Are incoming stream timestamps strictly non-decreasing, or can out-of-order events arrive (requiring a heap/watermark instead of a simple deque)?',
          'Is the window boundary inclusive (`<= 60`) or half-open (`[t - 60, t)`)?',
          'Are metric values strictly positive (sliding window works) or mixed positive/negative (prefix sum + hash map or monotonic deque on prefix sums needed)?',
        ],
        baselineToOptimal:
          'Baseline slices `events[i:j]` or scans `[i - k + 1 .. i]` per element in `$O(N \\cdot K)` or `$O(N^2)`. Optimal tracks incremental window state (`deque` / frequency `Counter`) in `$O(N)` time.',
        commonTraps: [
          'Using Python `list.pop(0)` inside a hot sliding-window loop -> `$O(N^2)` TLE on 1M events.',
          'Applying a 2-pointer shrink window to find subarrays summing to `K` when metrics contain **negative** adjustments/refunds (`left++` breaks monotonicity!).',
          'Storing raw timestamps for 100 million rate-limited tenants in deques (`O(tenants * limit)` RAM) instead of Token Bucket or Sliding Window Counter (`O(1)` per tenant).',
        ],
      },
    },
    items: [
      {
        difficulty: 'Medium',
        conceptTag: 'Python list.pop(0) vs collections.deque Complexity Bug',
        scenarioPrompt:
          'Your colleague’s 60-second rate limiter passes unit tests on 50 events, then pins CPU at 100% and misses SLAs in production when a burst pushes 200,000 requests/min into `self.timestamps`. What is the exact algorithmic bug?',
        codeSnippet: `class RateLimiter:\n    def __init__(self):\n        self.timestamps = []\n    def allow(self, now_ms: int) -> bool:\n        while self.timestamps and self.timestamps[0] <= now_ms - 60_000:\n            self.timestamps.pop(0)\n        if len(self.timestamps) >= 50_000:\n            return False\n        self.timestamps.append(now_ms)\n        return True`,
        codeLanguage: 'python',
        options: [
          '`self.timestamps.append` is `$O(N)` on every call.',
          '`list.pop(0)` shifts every remaining element left in contiguous memory (`$O(K)` per pop), turning the burst eviction into `$O(N \\cdot K)` quadratic work; replacing `list` with `collections.deque()` makes `.popleft()` true `$O(1)`.',
          '`<=` should be `<` for 60-second windows.',
          'Python `int` overflow occurs above `60_000`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Python `list` is a dynamic C array—removing index `0` copies `K - 1` pointers. With 50,000 active entries, popping 50k items shifts ~1.25 billion pointers! `collections.deque` is a doubly-linked block list giving `$O(1)` `.append()` and `.popleft()`.',
          whyOptionsFail: [
            '`.append()` on Python `list` is `$O(1)` amortized.',
            'Verified: `list.pop(0)` -> `deque.popleft()` is one of the highest-signal Python DSA catches.',
            'Off-by-one boundary affects exact cutoff, not asymptotic CPU blowup.',
            'Python integers have arbitrary precision and never overflow.',
          ],
          interviewerFollowUp:
            'If we need to enforce rate limits across **10 million distinct user IDs** in Redis/RAM instead of one global queue, why is storing a `deque` per user still too heavy—and what `$O(1)`-memory algorithm replaces it?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Monotonic Decreasing Deque for Streaming Rolling Max',
        scenarioPrompt:
          'You receive a continuous stream of sensor latency readings (`1M/sec`) and must emit the **exact maximum latency over the trailing `K = 10,000` samples** after every single sample. Which data structure achieves `$O(1)` amortized time per event (total `$O(N)`), beating an `$O(N \\log K)` heap?',
        options: [
          'A sorted `list` re-sorted with `bisect.insort`.',
          'A **monotonic decreasing `deque` storing `(index, value)`**: before appending `(i, v)`, pop smaller/equal elements from the back (they can never be future max!), and pop from the front if `idx <= i - K`.',
          'A Python `set()` scanning `max(s)` on each tick.',
          'A binary search tree rebuilt every 100 events.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Any older element `<= v` will expire BEFORE `(i, v)` AND is smaller than `v`, so it is permanently dominated and can be evicted from the back immediately. Each element is pushed once and popped at most once -> strict `$O(N)` total time, `$O(K)` space.',
          whyOptionsFail: [
            '`bisect.insort` on a `list` still shifts elements in `$O(K)` per insert.',
            'Verified: monotonic deque is the optimal `$O(N)` algorithm for Sliding Window Maximum.',
            '`max(set)` scans all `K` items -> `$O(N \\cdot K)`.',
            'Rebuilding a BST costs `$O(K \\log K)` repeatedly.',
          ],
          interviewerFollowUp:
            'How does the problem change if instead of trailing `K` **count**, the window is trailing `60 seconds` of **out-of-order** timestamps?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Sliding Window Breakage on Negative Numbers',
        scenarioPrompt:
          'An engineer uses a two-pointer sliding window (`left`, `right`) to find the longest contiguous sequence of transactions whose net balance equals `target = 100`. Why does this algorithm **silently return wrong answers** when refunds (`amount < 0`) exist in the log?',
        codeSnippet: `curr += nums[right]\nwhile curr > target and left <= right:\n    curr -= nums[left]\n    left += 1`,
        codeLanguage: 'python',
        options: [
          'Negative values break **monotonicity**: shrinking `left` might DROP a negative number (making `curr` LARGER!) and expanding `right` later might add negatives bringing `curr` back down to `target`, so advancing `left` skips valid answers.',
          'Python `while` loops skip negative integers.',
          'Two pointers only work on strings, not integer arrays.',
          'You only need to initialize `curr = -1`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Standard variable-size sliding window assumes adding elements only pushes the metric one way (non-decreasing). Negative values destroy that invariant; the exact `$O(N)` replacement is **Prefix Sum + HashMap** storing earliest index of each cumulative sum (`prefix - target`).',
          whyOptionsFail: [
            'Verified: Prefix Sum + HashMap (`first_seen[prefix_sum]`) handles arbitrary positive and negative adjustments in `$O(N)`.',
            'Python handles negative integers natively.',
            'Two pointers work great on non-negative integer arrays.',
            'Changing initial `curr` alters the sum math completely.',
          ],
          interviewerFollowUp:
            'Wait—what if we specifically need the **shortest** contiguous subarray with sum **at least `K`** (`>= K`) containing negative numbers? Why does Prefix Sum + HashMap fail there and require a **Monotonic Deque of Prefix Sums**?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Two-Pointer Sorted Stream Deduplication / Intersection',
        scenarioPrompt:
          'Two immutable GCS Parquet partitions were exported sorted by `user_id`: `active_today` (80M IDs) and `opted_out` (60M IDs). You must emit the sorted intersection on a single 4 GB RAM worker without OOMing. Which approach fits?',
        options: [
          'Load both into Python `set()` objects (`set(a) & set(b)`).',
          'Stream both files lazily with **Two Pointers (`i`, `j`)**: compare `a` vs `b`; if `a < b` advance `i`, if `b < a` advance `j`, if equal emit `a` and advance both—using **`O(1)` memory**!',
          'Concatenate both arrays and run `sorted()`.',
          'Run nested `for a in active: if a in opted_out_list:`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Two 80M-element Python `set`s of 64-bit ints or UUID strings consume >10 GB RAM (PyObject + hash table overhead), crashing a 4 GB worker. Because both inputs are already sorted, a streaming two-pointer merge joins them in `$O(N + M)` time and `$O(1)` RAM.',
          whyOptionsFail: [
            'Materializing two 60M–80M Python sets far exceeds 4 GB RAM.',
            'Verified: streaming two-pointer merge-join runs in `$O(1)` memory.',
            'Sorting 140M elements blows both RAM and `$O((N+M)\\log(N+M))$` CPU.',
            'Nested list membership is `$O(N \\cdot M)` (4.8 quadrillion comparisons!).',
          ],
          interviewerFollowUp:
            'How do you adapt the two-pointer stream intersection if `active_today` contains duplicate `user_id`s and output must be deduplicated?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'If vs While When Shrinking Sliding Windows',
        scenarioPrompt:
          'This function aims to find the **minimum-length** contiguous log slice containing total latency `>= threshold`. Given `logs = [1, 1, 1, 1, 100]` and `threshold = 100`, what wrong value does it return and why?',
        codeSnippet: `def min_burst_len(logs, threshold):\n    left = curr = 0\n    best = float('inf')\n    for right, val in enumerate(logs):\n        curr += val\n        if curr >= threshold:\n            best = min(best, right - left + 1)\n            curr -= logs[left]\n            left += 1\n    return best`,
        codeLanguage: 'python',
        options: [
          'It returns `5` because `if curr >= threshold:` only shrinks `left` **once** when `100` arrives (`104 -> 103`, still `>= 100`!) instead of using a **`while curr >= threshold:`** loop to shrink all four `1`s down to length `1`.',
          'It returns `1` correctly.',
          'It raises `IndexError` on `logs[left]`.',
          'It hangs in an infinite loop.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'When `100` enters at `right = 4`, `curr` jumps to `104`. An `if` checks and removes only `logs[0] = 1`, recording `best = 5` and exiting the loop! Only a `while curr >= threshold:` loop shrinks `left` from `0` to `4`, discovering `[100]` of length `1`.',
          whyOptionsFail: [
            'Verified: minimum-length sliding windows always require `while valid: update_best(); shrink_left()`.',
            'With `if`, it stops after a single shrink step and returns `5`.',
            '`left` stays `<= right + 1` and only increments when `curr >= threshold > 0`, never indexing out of bounds.',
            '`for` loop terminates in `len(logs)` steps.',
          ],
          interviewerFollowUp:
            'Contrast that with **maximum-length** "at most K distinct" sliding windows, where people accidentally use `if` vs `while`: why does `if` happen to work ONLY if you never need exact window validity at every step?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Longest Substring / Window With At Most K Distinct Tenants',
        scenarioPrompt:
          'You analyze an interleaved multi-tenant event stream `events = ["A", "B", "A", "C", "B", "B", "D"]` and want the **longest contiguous slice touching at most `K = 2` distinct tenants** so a cache of size 2 avoids evictions. What data structure tracks the window cleanly in `$O(N)`?',
        options: [
          'A `collections.Counter` / `dict` mapping `tenant -> count` inside `[left, right]` (or `last_seen_idx[tenant]`): decrement and **`del counts[tenant]` when count hits `0`**, shrinking `left` while `len(counts) > K`.',
          'Sort the entire `events` array first.',
          'Compute `len(set(events[left:right+1]))` on every step.',
          'Maintain a fixed window of size `2`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Keeping active frequencies in a hash map lets you check distinct keys in `$O(1)` via `len(counts)`—crucially deleting keys whose count drops to `0` so `len(counts)` reflects active distinct tenants only.',
          whyOptionsFail: [
            'Verified: `Counter` + deleting zero-count keys runs in `$O(N)` time and `$O(K)` space.',
            'Sorting destroys contiguous stream order!',
            'Rebuilding `set(slice)` on every step degrades runtime to `$O(N^2)`.',
            'With `"B", "B", "B"`, 100 identical events only use 1 distinct slot, so window length is unbounded, not fixed at `2`.',
          ],
          interviewerFollowUp:
            'If `len(events)` is 500M and you only store `last_seen_index` per tenant (`K = 2`), how can you skip `left` directly to `min(last_seen.values()) + 1` in `$O(K)` instead of advancing `left` one duplicate at a time?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Token Bucket vs Fixed Window Boundary Burst Flaw',
        scenarioPrompt:
          'Your API gateway uses a **Fixed Window Counter** allowing `100 req/minute` per minute-bucket (`12:00`, `12:01`). A client sends 100 requests at `12:00:59` and 100 more at `12:01:01`—crashing the backend with **200 requests in 2 seconds**! Which algorithm fixes boundary spikes in `$O(1)` space per key?',
        options: [
          'Increase bucket size from 1 minute to 1 hour.',
          'Use a **Sliding Window Counter** (weighted interpolation between previous and current minute buckets) or **Token Bucket**, both enforcing smooth/exact bounds in **`O(1)` memory per client**.',
          'Store all raw timestamps forever in an unbounded list.',
          'Hash the client IP with MD5 before checking the fixed bucket.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Fixed windows allow 2x limit bursts straddling minute seams (`:59` and `:01`). Sliding Window Counter weights `prev_count * (1 - elapsed_ratio) + curr_count` in 2 integers (`O(1)` RAM), and Token Bucket refills tokens continuously with explicit `capacity` burst caps.',
          whyOptionsFail: [
            '1-hour fixed buckets still allow 2x the hourly quota in 2 seconds at `:59:59` -> `:00:01`!',
            'Verified: Sliding Window Counter or Token Bucket solves the fixed-window edge burst in `$O(1)` space.',
            'Unbounded timestamp lists leak memory.',
            'Hashing the key doesn’t fix the time-boundary math.',
          ],
          interviewerFollowUp:
            'In Redis across 20 stateless API gateway nodes, why must Token Bucket check-and-decrement run inside a **Lua script** (or atomic `MULTI/EXEC`) rather than separate `GET` + `SET` calls?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'In-Place Deduplication of Sorted Telemetry Stream',
        scenarioPrompt:
          'In an embedded memory-constrained IoT edge collector, you receive a pre-sorted array of 10M timestamped sensor readings and must deduplicate consecutive identical readings **in-place with `$O(1)` extra memory**. Which technique works?',
        options: [
          'Two pointers (`write_idx` slow pointer tracking unique tail, `read_idx` fast pointer scanning forward): copy `arr[read_idx]` to `arr[write_idx]` whenever `arr[read_idx] != arr[write_idx - 1]`.',
          'Copy unique values into a Python `dict.fromkeys(arr)`.',
          'Call `arr.pop(i)` inside a forward `for` loop whenever a duplicate appears.',
          'Use recursion with depth `10,000,000`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Slow/fast read-write pointers compact a sorted array in one `$O(N)` linear pass using zero extra allocations—whereas `dict.fromkeys()` allocates `$O(N)` RAM and `arr.pop(i)` shifts elements in `$O(N^2)`!',
          whyOptionsFail: [
            'Verified: slow/fast write-read pointers deduplicate sorted arrays in `$O(N)` time, `$O(1)` space.',
            '`dict.fromkeys` allocates an entire `$O(N)` hash table.',
            '`arr.pop(i)` mid-array costs `$O(N)` per removal (`$O(N^2)` total) and mutates indices during iteration.',
            '10M recursion frames blow the call stack immediately.',
          ],
          interviewerFollowUp:
            'How do you adapt the slow/fast pointer rule if you are allowed to keep **at most 2** duplicate samples per value (e.g., first & retry confirmation)?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Minimum Window Substring / Log Span Covering Required Event Types',
        scenarioPrompt:
          'To diagnose a distributed request failure, you must find the **shortest contiguous trace log slice** containing ALL required event tags `{"AUTH_OK", "CART_LOCK", "PAY_FAIL"}` at least once inside a 5M-event log array. What is the optimal time complexity and pattern?',
        options: [
          '`$O(N^2 \\log N)` using binary search over every start index.',
          '`$O(N)` using **Variable Sliding Window (`have == need`)**: expand `right` incrementing tag counts until all 3 required tags are covered, then contract `left` tracking `min_len` until coverage breaks.',
          '`$O(N \\cdot M)` comparing sets at every offset.',
          'Sort the trace log alphabetically first.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Tracking `have` (number of required tags whose count in `[left, right]` meets threshold) lets you check coverage in `$O(1)` without re-iterating the `need` dictionary on every slide—giving strict `$O(N)` single-pass execution.',
          whyOptionsFail: [
            'Wait-free two-pointer expansion/contraction avoids `$O(N^2)` completely.',
            'Verified: Minimum Window Cover (`have == need`) runs in `$O(N)` time.',
            'Scanning the target set at each index multiplies runtime by `|tags|`.',
            'Sorting destroys temporal log sequence.',
          ],
          interviewerFollowUp:
            'What if the requirement changes from **contiguous** slice containing all tags to checking if tags occurred in **strict sequential order** `AUTH_OK -> CART_LOCK -> PAY_FAIL`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Two-Pointer Merge of Two Sorted Iterator Streams (Generator)',
        scenarioPrompt:
          'You write a Python generator `merge_sorted_logs(stream_a, stream_b)` yielding events sorted by `(ts, event_id)` from two multi-GB GCS streams. Why does this naive loop drop the last item or crash?',
        codeSnippet: `def merge_sorted_logs(a, b):\n    x, y = next(a), next(b)\n    while True:\n        if x <= y:\n            yield x; x = next(a)\n        else:\n            yield y; y = next(b)`,
        codeLanguage: 'python',
        options: [
          '`next(a)` returns `None` on end-of-stream.',
          'When `stream_a` exhausts first, `next(a)` raises **`StopIteration`**, aborting the generator BEFORE draining the remaining elements in `stream_b` (and even the held item `y`)!',
          'Generators cannot contain `while True`.',
          'Python compares tuples backwards.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Inside a generator, an uncaught `StopIteration` from `next(a)` terminates the generator cleanly (PEP 479 converts it to `RuntimeError` inside generators in Python 3.7+!), dropping `y` and all remaining items in `b`! Use `next(a, None)` sentinel handling + `yield from b` (or `heapq.merge`).',
          whyOptionsFail: [
            '`next(it)` raises `StopIteration`, it does NOT return `None` unless a default sentinel is provided.',
            'Verified: failing to drain the non-empty stream (plus the buffered element `y`!) is a very common live-coding bug; `heapq.merge(a, b)` also solves this cleanly.',
            '`while True` inside generators is completely valid when broken cleanly.',
            'Python compares tuples lexicographically left-to-right.',
          ],
          interviewerFollowUp:
            'How does `heapq.merge(*streams, key=...)` generalize this cleanly to merging **100 sorted Parquet part-files** at once?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Container / Bandwidth Peak Two-Pointer Squeeze',
        scenarioPrompt:
          'Given `N` sorted checkpoint timestamps, you want two endpoints `(i, j)` maximizing `(ts[j] - ts[i]) * min(throughput[i], throughput[j])` (burst transfer area). Why can two pointers starting at `left = 0, right = N - 1` safely discard the **shorter** side each step without missing the global optimum?',
        options: [
          'Because width `(j - i)` can only **shrink** as pointers move inward—moving the **taller** pointer can never increase `min(h_L, h_R)` above the current shorter bottleneck, so only advancing the **shorter** side has any chance to beat the current area!',
          'Because greedy sorting puts the maximum always at `left = 0`.',
          'Because `min()` is always equal to `throughput[0]`.',
          'It cannot; you must test all `$O(N^2)` pairs.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Width decreases on every inward step. Keeping the shorter bar `H_short` fixed while moving the taller bar yields `new_width < width` and height `<= H_short`, strictly worse! Thus advancing the shorter pointer never prunes the true optimum—yielding `O(N)` time, `O(1)` space.',
          whyOptionsFail: [
            'Verified: invariant proof via width shrinking + bottleneck cap.',
            'Timestamps are sorted, not throughputs.',
            'False.',
            'Classic exchange argument reduces `$O(N^2)` to `$O(N)`.',
          ],
          interviewerFollowUp:
            'How does **Trapping Rain Water** differ from **Container With Most Water** in what defines the water level at index `i`?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Binary Search + Sliding Window Feasibility Check',
        scenarioPrompt:
          'You have a sorted list of `N = 100,000` event timestamps and want the **shortest duration `W`** such that at least one window of width `W` contains at least `M` events (`M <= N`). What is the cleanest optimal complexity?',
        options: [
          '`$O(N^2)` testing all pairs.',
          '`$O(N)` single pass: check `ts[i + M - 1] - ts[i]` for `i = 0 .. N - M` and take the minimum (because the sorted array means any minimal window of `M` events MUST consist of `M` **consecutive** indices!).',
          '`$O(N \\log N)` using binary search on `W` + heap.',
          '`$O(2^N)` dynamic programming.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Wait—let’s catch the interviewer’s elegance check! Since `ts` is already sorted and `M` is fixed, any span covering `M` items covers at least `ts[i + M - 1] - ts[i]`. Scanning a fixed-count `M`-sized window over `i = 0 .. N - M` finds the shortest duration `W` in `$O(N)` time and `$O(1)` space!',
          whyOptionsFail: [
            'Overkill quadratic work.',
            'Verified: fixed-count window over sorted timestamps gives `$O(N)` optimal time!',
            'Binary search on `W` (`O(N log Range)`) works if unsorted/complex, but on sorted timestamps direct `M`-window scan is `$O(N)`.',
            'Exponential DP is nonsensical here.',
          ],
          interviewerFollowUp:
            'What if each event also carries a `weight` (bytes), and you need the **shortest time duration `W`** covering `>= B` total bytes (variable count of events)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Fixed Ring Buffer Overwriting Oldest Telemetry in O(1)',
        scenarioPrompt:
          'An embedded edge router logs the last `K = 4,096` packet latencies in fixed memory without allocating/freeing nodes on every packet. Which index formula turns a preallocated list `buf = [0] * K` into a zero-allocation circular buffer?',
        options: [
          '`buf.pop(0); buf.append(x)`',
          '`buf[write_ptr] = x; write_ptr = (write_ptr + 1) % K` (incrementing `count = min(count + 1, K)`).',
          '`buf.insert(0, x); buf.pop()`',
          '`buf[len(buf)] = x`',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Modulo wrap-around `(write_ptr + 1) % K` overwrites the oldest slot in true `$O(1)` CPU with zero GC/heap churn—essential for high-frequency C/Python/Go telemetry agents.',
          whyOptionsFail: [
            '`pop(0)` shifts `4,095` items on every packet.',
            'Verified: modulo ring buffer pointer gives zero-allocation `$O(1)` rolling storage.',
            '`insert(0, x)` also shifts `4,095` items on every packet!',
            '`len(buf)` raises `IndexError` immediately.',
          ],
          interviewerFollowUp:
            'If `K` is chosen as a power of two (like `4096`), what bitwise optimization replaces `% K` in C/Rust/Numba hot loops?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Subarray Product / Bounded Burst Sliding Window Edge Case',
        scenarioPrompt:
          'Using a variable sliding window to count contiguous subarrays whose product of error-multipliers is `< K`: why must you explicitly guard `if K <= 1: return 0` on positive integers `>= 1`?',
        options: [
          'Because `prod` starts at `1`, so with `K <= 1` and all elements `>= 1`, NO non-empty subarray can have product `< K`, and without the guard `while prod >= K` pushes `left` past `right` (`right - left + 1` becomes negative or breaks `left <= right`).',
          'Because Python cannot multiply by `1`.',
          'Because `K <= 1` triggers floating-point division by zero.',
          'Because `len(nums)` must equal `K`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Edge case discipline! If `K = 1` and every `nums[i] >= 1`, `prod` is always `>= 1 >= K`, so `while prod >= K` shrinks `left` up to `right + 1`, dividing by `nums[right]` (if unguarded, `left` exceeds `len` or requires `left <= right` guard). Returning `0` upfront makes intent crystal clear.',
          whyOptionsFail: [
            'Verified: explicit boundary check `if K <= 1: return 0` eliminates empty-window / `left > right` bugs.',
            'False.',
            'No division by zero occurs when `nums[i] >= 1`.',
            'Unrelated.',
          ],
          interviewerFollowUp:
            'Why does adding `right - left + 1` inside the loop count EVERY valid subarray ending at `right` without double-counting?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Subarrays With Exactly K Distinct Events via AtMost(K) - AtMost(K-1)',
        scenarioPrompt:
          'You need the count of all contiguous log slices containing **EXACTLY `K = 3`** distinct error codes. Why does a single standard two-pointer window fail directly, and how do you still solve it in `$O(N)`?',
        options: [
          'Compute `at_most(K) - at_most(K - 1)`! For `at_most(k)`, each `right` contributes `right - left + 1` valid subarrays monotonically; subtracting `at_most(k - 1)` leaves subarrays with **exactly `k`** distinct codes in two linear passes (`O(N)`).',
          'Use a single `while len(counts) == K` loop and add `1`.',
          'Use dynamic programming in `$O(N^2)`.',
          'Divide `N` by `K`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'With "exactly K", shrinking `left` prematurely loses shorter valid subarrays that share the same `right` endpoint (`[left..right]`, `[left+1..right]`, etc.). Converting "exact" into `atMost(K) - atMost(K - 1)` restores monotonicity cleanly in `$O(N)` time.',
          whyOptionsFail: [
            'Verified: `atMost(K) - atMost(K - 1)` is the canonical `$O(N)` identity for exact-K distinct subarrays.',
            'Misses multiple valid starting points `left` that still maintain `K` distinct items before dropping a unique element.',
            'Quadratic `$O(N^2)` times out for 1M log events.',
            'Nonsense math.',
          ],
          interviewerFollowUp:
            'Alternatively, how does a **3-pointer sliding window** (`left_far`, `left_near`, `right`) solve `exactly(K)` in a **single streaming pass** without running two passes?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Fast & Slow Pointers Cycle Detection in DAG / Linked Metadata Chains',
        scenarioPrompt:
          'A legacy table-alias catalog stores `parent_alias_id` pointers in a `dict` (like a linked list per chain). Before resolving an alias, you must detect whether a misconfigured self-referential loop exists using **`O(1)` extra memory** (without storing a `visited` set of millions of nodes). Which algorithm do you write?',
        options: [
          'Floyd’s **Tortoise and Hare (Slow/Fast Pointers)**: advance `slow` 1 hop and `fast` 2 hops (`parent.get(parent.get(fast))`); if `slow == fast`, a cycle exists in `$O(N)` time and **`O(1)` space**.',
          'Run BFS storing every visited ID in a `set()`.',
          'Sort the dictionary keys.',
          'Limit hops to 5 and assume no cycle if >5.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'When memory is strictly `$O(1)`, Floyd’s slow/fast pointers detect any functional-graph cycle in linear time because `fast` closes the gap on `slow` by 1 node per step inside the cycle.',
          whyOptionsFail: [
            'Verified: Floyd’s cycle detection needs only two pointer variables (`O(1)` RAM).',
            'A `visited` set takes `$O(N)` memory.',
            'Sorting keys ignores pointer edges.',
            'Legitimate lineage chains easily exceed 5 hops.',
          ],
          interviewerFollowUp:
            'Once `slow == fast` collides inside the cycle, how do you find the exact **entry node** where the lineage loop begins in `$O(1)` extra space?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Sliding Window Average With Streaming Numerical Precision',
        scenarioPrompt:
          'A streaming metric aggregator tracks a sliding sum over 100,000 `float64` latencies by adding `new_val` and subtracting `old_val`. After running non-stop for 6 months, why can `running_sum` drift slightly away from zero even when all current values in the window are `0.0`?',
        options: [
          'Floating-point rounding drift (`(1e12 + 0.01) - 1e12 != 0.01`): IEEE-754 mantissa truncation accumulates tiny residual error across millions of add/subtract pairs unless periodically recomputed or tracked with Kahan/integer microsecond precision.',
          'Python `float` wraps around at `2^31`.',
          '`deque` changes float precision internally.',
          'Garbage collection zeroes out small floats.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Adding and subtracting large and small IEEE-754 floats is NOT exact. Converting latencies to integer microseconds (`int`) or periodically resetting `running_sum = sum(window)` eliminates accumulated catastrophic cancellation.',
          whyOptionsFail: [
            'Verified: IEEE-754 cancellation drift is why financial & latency counters prefer integer minor units (cents/microseconds) or periodic snapshots.',
            '`float64` handles magnitudes up to `1e308`.',
            '`deque` stores references to exact Python float objects.',
            'GC never mutates values.',
          ],
          interviewerFollowUp:
            'In **Welford’s Online Algorithm** for streaming variance/mean, why does updating `delta` incrementally avoid the catastrophic `sum(x^2) - n*mean^2` overflow/cancellation bug?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Sorted Squares / Bi-Directional Two Pointers',
        scenarioPrompt:
          'Sensor deviation deltas around a calibrated baseline arrive sorted from negative to positive: `[-9, -4, -1, 0, 2, 5, 11]`. You must produce **sorted squared magnitudes** (`[0, 1, 4, 16, 25, 81, 121]`) without calling `.sort()` (`O(N log N)`). How?',
        options: [
          'Square everything and run insertion sort.',
          'Start two pointers at **`left = 0` and `right = N - 1`** (the largest absolute magnitudes sit at the ends!), compare `abs(arr[left])` vs `abs(arr[right])`, and fill `out` from back (`N - 1`) to front (`0`) in `$O(N)`.',
          'Use a min-heap (`$O(N log N)`).',
          'Reverse the array.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Squaring a sorted array creates a V-shape (monotonically decreasing then increasing). The largest squares live at the two extreme ends, so two inward pointers fill the output reverse-order in single-pass `$O(N)` time.',
          whyOptionsFail: [
            'Insertion sort on V-shaped data is `$O(N^2)`.',
            'Verified: inward two pointers achieve `$O(N)` by filling largest squared values from index `N - 1` down to `0`.',
            'Heap takes `$O(N log N)`.',
            'Negative squares break pure reversal.',
          ],
          interviewerFollowUp:
            'How would you use **two pointers** instead of a min-heap if you only wanted to merge the negative half (reversed) and non-negative half lazily via a Python generator?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Sessionization Boundary With Two-Pointer Lookahead',
        scenarioPrompt:
          'You have sorted click timestamps for one user `ts = [10, 45, 70, 500, 520]` and a session timeout `T = 60` seconds (inactivity gap > 60s ends the session). What is the cleanest `$O(N)` time, `$O(1)` extra space way to count total distinct sessions without building intermediate group lists?',
        options: [
          'Initialize `sessions = 1` (if non-empty) and iterate `i` from `1` to `len(ts) - 1`: whenever `ts[i] - ts[i - 1] > T`, increment `sessions += 1`.',
          'Run `itertools.groupby` without a stateful separator.',
          'Keep a priority queue of every timestamp seen so far.',
          'Subtract `ts[-1] - ts[0]` and divide by `T`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Sessionization on a single sorted user stream only inspects consecutive differences `ts[i] - ts[i - 1]`. Each gap `> T` starts a new session—strictly `$O(N)` time and `$O(1)` RAM (identical to `LAG(ts)` in SQL!).',
          whyOptionsFail: [
            'Verified: gap inspection `ts[i] - ts[i-1] > T` matches SQL `LAG()` sessionization in `$O(1)` memory.',
            '`groupby` without tracking state cannot compare consecutive elements across group keys.',
            'Priority queue adds unnecessary `$O(N log N)` overhead when input is sorted.',
            '`(520 - 10) // 60` miscounts sparse gaps completely.',
          ],
          interviewerFollowUp:
            'Now suppose each event also carries `session_max_duration = 1800` (even continuous clicking splits after 30 minutes from `session_start`): how does tracking `session_start = ts[0]` handle both rules cleanly?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Finding First Missing Positive Shard ID in O(N) Time / O(1) Space',
        scenarioPrompt:
          'A cluster coordinator gives you an unsorted Python list of `N = 100,000` active numeric shard IDs (e.g., `[3, 4, -1, 1]`) and asks for the **smallest missing positive shard ID (`>= 1`)** in `$O(N)` time using **`O(1)` auxiliary space** (mutating the input list in-place). Which pattern achieves this?',
        options: [
          'Create a `set(nums)` and loop `1..N+1`.',
          '**Cyclic Sort (Index Placement)**: swap each valid `1 <= nums[i] <= N` into slot `nums[i] - 1` (`while 1 <= x <= N and nums[x - 1] != x`), then scan for the first `i` where `nums[i] != i + 1`!',
          'Sort the list with `nums.sort()` (`$O(N log N)`).',
          'Take `max(nums) + 1`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'The answer MUST lie in `[1, N + 1]`. By placing each in-range integer `x` at index `x - 1` in-place via swaps (each swap puts at least one number into its permanent home, so at most `N` total swaps!), both time is `$O(N)` and extra space is `$O(1)`.',
          whyOptionsFail: [
            '`set(nums)` uses `$O(N)` extra space, violating the `$O(1)` constraint.',
            'Verified: Cyclic Sort turns value-to-index placement into linear `$O(N)` time and `$O(1)` extra space.',
            'Comparison sorting violates `$O(N)` time.',
            '`max(nums) + 1` misses gaps like `2` in `[3, 4, -1, 1]`!',
          ],
          interviewerFollowUp:
            'Why does the guard `nums[nums[i] - 1] != nums[i]` prevent an infinite swap loop when duplicate shard IDs appear in the input array?',
        },
      },
    ],
  }),
];
