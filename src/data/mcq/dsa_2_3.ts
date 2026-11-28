import { McqSet } from '../../types/platform';
import { buildMcqSet } from './helpers';

export const DSA_SETS_2_3: McqSet[] = [
  buildMcqSet({
    id: 'mcq-dsa-02',
    setNumber: 25,
    trackId: 'dsa',
    trackSetIndex: 2,
    title: 'Heaps / Priority Queues (Top-K Telemetry, K-Way Merge) & Interval Merging',
    focusSummary: 'Bounded min-heaps for Top-K streaming keys, heapq.merge over sorted Parquet shards, two-heap running median, sweep-line concurrency peaks, and interval coalescing.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Maps Priority Queues and Interval algorithms onto real Data Engineering workloads like Top-K hot keys, external K-way sort-merge, and cluster concurrency sizing.',
        explanation:
          'When datasets exceed single-machine memory or arrive continuously, sorting everything (`O(N log N)`) is wasteful. A **bounded size-K min-heap** tracks Top-K heavy hitters in `$O(N \\log K)$` time and `$O(K)` RAM, **K-way heap merge** streams 500 sorted spill files in `$O(N \\log K)$`, and **Interval Sweep-Line** computes peak cluster slot/worker utilization in `$O(N \\log N)`.',
        keyTerms: [
          {
            term: 'Size-K Min-Heap for Top-K Largest',
            definition: 'To keep the `K` LARGEST items in a stream, maintain a **min-heap** of size `K`: the root holds the *smallest of the top K*, letting you compare and evict smaller newcomers in `$O(\\log K)`.',
          },
          {
            term: 'K-Way Merge (External Sort)',
            definition: 'Merging `K` individually sorted file iterators by pushing only ONE head item per file into a min-heap—using `$O(K)` RAM regardless of total terabytes merged.',
          },
          {
            term: 'Two-Heap Running Median',
            definition: 'Balancing a max-heap (`lower half`) and min-heap (`upper half`) with sizes differing by at most `1` so streaming `p50` median reads in `$O(1)`.',
          },
          {
            term: 'Interval Sweep-Line / Min-Heap Ending Times',
            definition: 'Sorting jobs by `start_ts` and tracking active jobs’ `end_ts` in a min-heap (or sweeping `+1/-1` timestamp events) to measure peak simultaneous cluster workers.',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Demonstrates why computing peak concurrent Spark tasks uses interval sweep-line / min-heap end times rather than naive nested loops.',
        title: 'Peak Concurrent Compute Slots Needed for Scheduled ETL Jobs',
        input: 'Jobs `[start, end)`: `[(0, 30), (5, 10), (15, 20), (25, 40)]`.',
        transformation:
          'Sort by `start`. Track active `end` times in `min_heap`: push `30` (size 1); at `start=5`, `5 < 30` -> push `10` (size 2); at `start=15`, `15 >= 10` so `heappop(10)` then push `20` (size 2); at `start=25`, `25 >= 20` so `heappop(20)` then push `40` (size 2).',
        output: 'Peak concurrent slots = `2` (never 4!) in `$O(N \\log N)` time.',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Gives clean Python `heapq` & interval recipes ready for live coding rounds.',
        steps: [
          {
            stepTitle: 'Step 1: Remember Python `heapq` Is Strictly a Min-Heap',
            detail: 'For max-heaps of numbers, negate values (`-x`). For Top-K largest items, DO NOT use a max-heap—use `heapq.heappushpop(min_heap, item)` keeping heap size capped at `K`!',
          },
          {
            stepTitle: 'Step 2: Tie-Break Heap Tuples Safely When Payloads Aren’t Comparable',
            detail: 'Push `(priority, tie_id, payload)` (like `(ts, stream_idx, dict_row)`) so Python never throws `TypeError: "<" not supported between instances of "dict" and "dict"`.',
          },
          {
            stepTitle: 'Step 3: Sort Intervals by `start` Before Coalescing Overlaps',
            detail: 'Two sorted intervals `[s1, e1]` and `[s2, e2]` overlap iff `s2 <= e1`; merge via `merged[-1][1] = max(merged[-1][1], e2)`.',
          },
          {
            stepTitle: 'Step 4: Order Sweep-Line Ties (`end` Before `start` for Half-Open `[s, e)`)',
            detail: 'When flattening `[s, e)` into `(s, +1)` and `(e, -1)`, sort `-1` BEFORE `+1` at identical timestamps so a job ending at `10:00` frees its slot before a job starting at `10:00` claims it!',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Prepares you to answer follow-up scaling constraints (memory caps, ties, out-of-order data) during Heap & Interval rounds.',
        clarifyingChecks: [
          'Are intervals closed `[s, e]` (touching `10 == 10` counts as overlap) or half-open `[s, e)` (back-to-back uses 1 slot, not 2)?',
          'Is `K` small enough for an `$O(N \\log K)` heap, or is `N` static where Quickselect (`O(N)` avg) wins?',
          'In K-way merge, can `dict` payloads collide on tie keys causing Python tuple comparison `TypeError`?',
        ],
        baselineToOptimal:
          'Baseline sorts `N` elements (`$O(N \\log N)$`) or uses nested loops (`$O(N^2)`). Optimal bounds heaps to `K` items (`$O(N \\log K)` time, `$O(K)` space) and merges sorted intervals in one linear pass after sorting.',
        commonTraps: [
          'Using `heapq.nlargest(K, iterable)` in an online stream where `nlargest` materializes or assumes finite batch instead of maintaining a persistent size-`K` min-heap.',
          'Forgetting the `stream_idx` tie-breaker in `(item["ts"], item)` -> random `TypeError` crashes in Python 3 whenever two streams share the exact same timestamp!',
          'Using a max-heap of size `N` to get Top-K largest (uses `$O(N)` RAM instead of `$O(K)` RAM!).',
        ],
      },
    },
    items: [
      {
        difficulty: 'Medium',
        conceptTag: 'Size-K Min-Heap vs Max-Heap for Streaming Top-K',
        scenarioPrompt:
          'You want the **Top `K = 10` highest-spending users** from a 500-million-row billing stream using minimal RAM. A candidate creates a max-heap of all 500M entries (`O(N)` space) and pops 10 times. Why does a **min-heap of size 10** beat that dramatically?',
        options: [
          'A max-heap cannot hold negative amounts.',
          'A **min-heap capped at size `K = 10`** keeps the 10th-largest value at `heap[0]`: you compare/evict smaller items immediately in `$O(\\log K)` per record, using only **`O(K)` memory (10 items!)** instead of 500 million items.',
          'Min-heaps run in `$O(1)` even when `K = N`.',
          'Python `heapq` only pops 10 items from a min-heap.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Keeping a min-heap of size `K` turns Top-K largest into an online streaming filter with tiny fixed memory (`O(K)`) and faster `$O(N \\log K)` insertions instead of storing all `N` elements.',
          whyOptionsFail: [
            'Sign negation works identically for either heap.',
            'Verified: Top-K largest uses a size-`K` **min-heap** (`heappush` then `heappop` when `len > K`, or `heappushpop`).',
            'Heap operations cost `$O(\\log K)`, which is constant only when `K` is constant.',
            'False.',
          ],
          interviewerFollowUp:
            'What if incoming records are **raw click events** (`user_id, 1`) instead of already-aggregated totals—why doesn’t a tiny size-`K` heap alone give exact Top-K users across 500M unaggregated clicks?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Python Tuple Tie-Breaker Crash in K-Way Heap Merge',
        scenarioPrompt:
          'This external K-way merge works on unique timestamps, then crashes in production with `TypeError: "<" not supported between instances of "dict" and "dict"`. Why, and what is the 1-line fix?',
        codeSnippet: `heap = []\nfor it in file_iterators:\n    row = next(it, None)\n    if row:\n        heapq.heappush(heap, (row["event_ts"], row, it))`,
        codeLanguage: 'python',
        options: [
          'Use `set` instead of `heapq`.',
          'When two files share an identical `event_ts`, Python falls through to comparing the second tuple element (`dict < dict`), raising `TypeError`. Add a unique monotonic tie-breaker `(row["event_ts"], file_idx, row, it)`.',
          'Convert `row` to JSON strings before pushing.',
          '`heapq` does not accept tuples of length 3.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Python compares tuples element-by-element until a difference is found. Since `file_idx` (or an incrementing counter `seq`) is unique among active heap entries, comparison ALWAYS terminates on `file_idx` and never compares `dict` or `iterator` objects.',
          whyOptionsFail: [
            '`set` is unordered and not a priority queue.',
            'Verified: `(sort_key, unique_tie_idx, payload, iter)` prevents Python 3 `dict < dict` crashes.',
            'Stringifying dicts compares keys lexicographically and wastes CPU.',
            'Tuples of any length are fine.',
          ],
          interviewerFollowUp:
            'How does `heapq.merge(*iterators, key=lambda r: r["event_ts"])` avoid this bug internally in the Python standard library?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Half-Open `[start, end)` Tie Order in Sweep-Line Concurrency',
        scenarioPrompt:
          'You compute max concurrent Airflow tasks from job intervals `[start_sec, end_sec)` where one task finishing at `t = 100` frees its worker for a task starting at `t = 100`. You flatten each interval into `(start_sec, +1)` and `(end_sec, -1)`, then sort `events.sort()`. Why does this overcount peak concurrency by 1 when a job starts and ends at `t = 100`?',
        codeSnippet: `events = []\nfor s, e in intervals:\n    events.append((s, +1))\n    events.append((e, -1))\nevents.sort()`,
        codeLanguage: 'python',
        options: [
          '`events.sort()` puts `(100, -1)` BEFORE `(100, +1)` because `-1 < +1`—wait: in THIS code `-1` actually sorts BEFORE `+1`! It overcounts only if someone uses **`(+1)` for start and `(-1)` is NOT used (e.g., `"start"` vs `"end"` strings where `"end" < "start"`, OR using `+1` / `-1` reversed with `s, 1` vs `e, 0`? Wait—let’s check! `(100, -1) < (100, +1)` IS true!)**',
          'Wait: let’s look closely at the bug! If intervals are **inclusive** `[start, end]` where `t = 100` overlaps, `(100, -1)` sorting BEFORE `(100, +1)` **UNDERCOUNTS** by 1! Whereas if someone writes `(s, "start")` and `(e, "end")` for inclusive, `"end" < "start"` also undercounts—and if someone sorts `(-1)` LAST via `(s, 0)` start and `(e, 1)` end for half-open `[s, e)`, it **OVERCOUNTS** by 1!',
          'Actually `events.sort()` sorts tuples by first element only and leaves ties randomized.',
          'Because `+1` must be pushed twice per interval.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Spot-on sweep-line precision: `(t, delta)` order at equal `t` depends on `[s, e)` vs `[s, e]`! For half-open `[s, e)`, `-1` MUST sort before `+1` (`(100, -1) < (100, +1)` works!). For **closed/inclusive** `[s, e]` (two meetings at `t=100` overlap), `+1` MUST sort before `-1` (`key=lambda x: (x[0], -x[1])`), otherwise `(100, -1)` fires first and undercounts!',
          whyOptionsFail: [
            'Good catch verifying tuple comparison: `-1 < +1` natively handles half-open, while inclusive overlaps need `+1` processed before `-1`.',
            'Verified: explicit tie-breaking semantics (`half-open` -> end before start; `inclusive` -> start before end) is a favorite interviewer detail check.',
            'Python’s Timsort compares all tuple elements deterministically (`x[0]` then `x[1]`).',
            'Each interval adds exactly one start and one end event.',
          ],
          interviewerFollowUp:
            'How do you compute concurrency in `$O(N)` (no sorting!) if all timestamps fit inside an integer range of `0..86400` seconds in a single day?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Merging Overlapping Partition / Compaction Ranges',
        scenarioPrompt:
          'You receive unsorted timestamp intervals representing dirty Parquet partition windows needing re-compaction: `[[10, 14], [1, 5], [3, 8], [14, 18]]`. What is the output after coalescing overlapping or touching intervals, and in what complexity?',
        options: [
          '`[[1, 8], [10, 18]]` in `$O(N \\log N)` time (sort by `start`, then single linear merge checking `curr_start <= merged[-1][1]`).',
          '`[[1, 5], [3, 8], [10, 18]]` in `$O(N)`.',
          '`[[1, 18]]` in `$O(N^2)`.',
          '`[[1, 8], [10, 14], [14, 18]]` in `$O(N \\log N)`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Sorting by `start` yields `[1, 5], [3, 8], [10, 14], [14, 18]`. `[1, 5]` + `[3, 8]` overlap (`3 <= 5`) -> `[1, 8]`. `[10, 14]` does not overlap `[1, 8]`, then `[14, 18]` touches `14 <= 14` -> `[10, 18]`.',
          whyOptionsFail: [
            'Verified: sort by `start` + linear greedy merge in `$O(N \\log N)`.',
            '`[1, 5]` and `[3, 8]` overlap and must merge.',
            'There is an uncovered gap `(8, 10)`.',
            '`14 <= 14` merges `[10, 14]` and `[14, 18]` when touching endpoints coalesce.',
          ],
          interviewerFollowUp:
            'If intervals arrive **one by one online** (and we query current merged ranges between inserts), why is a balanced BST (`SortedList` / `bisect` on disjoint intervals) preferred over re-sorting every time?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Two-Heap Streaming Median Balancing Invariant',
        scenarioPrompt:
          'You track a live `p50` median of query latencies using `low` (max-heap via negated ints) and `high` (min-heap). Which balancing rule guarantees `median()` is always `$O(1)`?',
        options: [
          'Always push every new number into `high` only.',
          'Keep `len(low)` >= `len(high)` and **`len(low) - len(high) <= 1`**, plus **`-low[0] <= high[0]`**: push `x` to `low`, move `-heappop(low)` to `high` to preserve ordering, then rebalance back if `len(high) > len(low)`.',
          'Maintain `low` sorted as a Python `list` with `.sort()`.',
          'Keep `max(low) == min(high)` at all times.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Passing every element `x -> low -> pop max -> high` (and moving 1 back to `low` if `len(high) > len(low)`) guarantees both the ordering invariant (`all(low) <= all(high)`) AND size balance (`0 <= len(low) - len(high) <= 1`) in just 4 clean lines!',
          whyOptionsFail: [
            'A single min-heap does not expose the median in `$O(1)`.',
            'Verified: passing through `low -> high` + size rebalance maintains both invariants cleanly in `$O(\\log N)` insert, `$O(1)` median.',
            'Calling `.sort()` per insert degrades to `$O(N^2 \\log N)`.',
            'Distinct numbers rarely have `max(low) == min(high)`.',
          ],
          interviewerFollowUp:
            'When `N` reaches 1 billion query latencies per hour on a distributed Dataflow cluster, why do engineers swap Two Heaps for **t-digest / DDSketch / KLL** quantiles?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Task Scheduler / Cooldown Greedy Heap Scheduling',
        scenarioPrompt:
          'Rate-limited API worker tasks `["A","A","A","B","B","B"]` require at least `n = 2` idle/other slots between identical tenant API calls (`A -> ? -> ? -> A`). Using a max-heap of remaining counts + cooldown queue, what is the minimum total ticks to run all 6 tasks?',
        options: [
          '10 ticks',
          '8 ticks (`A -> B -> idle -> A -> B -> idle -> A -> B`)',
          '6 ticks',
          '12 ticks',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Always schedule the ready task with the HIGHEST remaining count first (`max_heap`). With 3 `A`s and 3 `B`s and `n = 2`, `A` needs gaps of size 3 (`(3 - 1) * (2 + 1) + 2 = 8` ticks), scheduling `A, B, idle, A, B, idle, A, B`.',
          whyOptionsFail: [
            '10 wastes unnecessary idle ticks.',
            'Verified: greedy most-frequent-first via max-heap + cooldown queue achieves optimal 8 ticks.',
            '6 violates cooldown `n = 2`.',
            'Suboptimal.',
          ],
          interviewerFollowUp:
            'When do you need the full **max-heap + cooldown queue** simulation instead of just the `$O(N)` math formula `(max_freq - 1) * (n + 1) + count_of_max`?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Kth Largest Element via Min-Heap vs Quickselect',
        scenarioPrompt:
          'You have a static in-memory array of 5M shard sizes (already materialized in RAM) and want the exact `p99` (`50,000`th largest) **one time**. Why can `Quickselect` beat a size-50,000 `min_heap` here?',
        options: [
          'Quickselect runs in **`O(N)` average time and `O(1)` extra space** via in-place partitioning, whereas a size-50k heap pays `$O(N \\log 50000)` (~16x per element) plus heap memory.',
          'Quickselect is always `$O(N)` worst-case even without randomized pivots.',
          'Min-heaps cannot find percentiles.',
          'Quickselect preserves the original array unsorted AND works on infinite streams.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'On a static random-access array in RAM, Hoare/Lomuto Quickselect partitions down to the target rank in `$O(N)` expected time (`~2N` comparisons!). On an infinite stream (where `N` is unknown and data isn’t in RAM), bounded heap wins.',
          whyOptionsFail: [
            'Verified: Quickselect wins for one-shot static RAM arrays; bounded min-heap wins for streams.',
            'Deterministic worst-case Quickselect is `$O(N^2)` unless randomized or median-of-medians is used.',
            'Size-K min-heap finds the Kth largest easily.',
            'Quickselect mutates the array in-place and requires random access (not infinite streams).',
          ],
          interviewerFollowUp:
            'How does **Introselect** prevent Quickselect’s `$O(N^2)` adversarial worst case on already-sorted inputs?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Frequency Bucket Sort for O(N) Top-K Frequent Words/Tags',
        scenarioPrompt:
          'You already aggregated counts for `U = 500,000` distinct error codes out of `N = 500,000` logs (some error codes repeat). How can you return the **Top `K` most frequent error codes in strict `$O(N)` time** (beating `$O(U \\log K)` heap)?',
        options: [
          'Create `buckets = [[] for _ in range(N + 1)]`, append each `err_code` into `buckets[freq]`, then scan `buckets` downwards from `N` to `1` collecting `K` items in **`O(N)` total time**!',
          'Sort `(freq, code)` tuples with `.sort()`.',
          'Use a min-heap without counting first.',
          'Hash `freq` modulo `K`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Since no error code can appear more than `N` times (`1 <= freq <= N`), frequency itself is bounded by `N`—allowing direct **Bucket Sort** in linear `$O(N)` time and space!',
          whyOptionsFail: [
            'Verified: frequency buckets invert `code -> freq` into `buckets[freq]` for strict `$O(N)` Top-K frequent retrieval.',
            '`.sort()` costs `$O(U \\log U)`.',
            'Heap over unaggregated logs can’t track total frequencies without a Counter map.',
            'Modulo loses ordering.',
          ],
          interviewerFollowUp:
            'When `N` is huge (e.g., 1 billion logs) while `U` (unique keys) is only 10,000, why is `buckets` of size `1 billion` terrible—and why does size-`K` heap (`$O(U \\log K)`) beat Bucket Sort completely?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Meeting Rooms / Overlapping File Lock Contention',
        scenarioPrompt:
          'Two pipeline runs conflict on an exclusive Delta partition write if any two `[start, end)` intervals overlap. Given unsorted run intervals, how do you return `True/False` whether a **single worker** can run ALL jobs sequentially without conflict?',
        options: [
          'Sort intervals by `start`, then check if ANY adjacent pair has `intervals[i][0] < intervals[i - 1][1]`; if so return `False`, else `True`.',
          'Push every job into a HashMap keyed by `start`.',
          'Compare only the first and last interval.',
          'Check `sum(end - start) <= max_end`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Once sorted by `start`, any overlap between non-adjacent intervals MUST also overlap an adjacent pair (`s_k >= s_{i-1}`, so if `s_k < e_0`, then `s_1 <= s_k < e_0` too). Single adjacent scan after `$O(N \\log N)` sort detects any conflict.',
          whyOptionsFail: [
            'Verified: sort by `start` + check `curr_start < prev_end` cleanly detects any overlap.',
            'Different start times (e.g., `[0, 10]` and `[5, 8]`) still overlap!',
            'Middle intervals could overlap.',
            'Two identical `[0, 5]` + `[0, 5]` intervals have sum `10 > 5`, Wait—`[0, 5]` and `[0, 5]` vs `[0, 2], [2, 5], [8, 10]` fails on gaps: `[0, 4], [1, 3]` has sum `6 <= 10` if another interval `[9, 10]` exists, completely missing the `[0,4]/[1,3]` overlap!',
          ],
          interviewerFollowUp:
            'What if you want the **minimum number of intervals to cancel/drop** so the remaining jobs have zero overlaps?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Minimum Intervals to Remove (Activity Selection Greedy)',
        scenarioPrompt:
          'In an overbooked Spark cluster queue, you must drop as FEW conflicting jobs `[start, end)` as possible so the rest run non-overlapping on one executor. When sorting intervals greedily, **which endpoint (`start` vs `end`)** must you sort by to guarantee the optimal minimum removals?',
        options: [
          'Sort by **`end` time ascending** (keep the job that finishes earliest so maximum room remains for future jobs!).',
          'Sort by `start` time ascending and keep the longest job.',
          'Sort by duration `(end - start)` shortest first (Wait—does shortest-duration-first fail?).',
          'Sort by `end` time descending.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Classic Activity Selection: picking the job with the smallest `end` leaves the largest possible suffix `[end, inf)` for remaining jobs. Shortest-duration-first FAILS on `[0, 5], [4, 7], [6, 10]` where `[4, 7]` has shortest duration `3` yet blocks BOTH `[0, 5]` and `[6, 10]`!',
          whyOptionsFail: [
            'Verified: sort by `end` ascending (or sort by `start` ascending and on overlap keep `min(prev_end, curr_end)`).',
            'Keeping the longest job wastes the most future capacity.',
            'Shortest-duration-first fails on the 3-interval counterexample above!',
            'Sorting `end` descending picks jobs finishing latest, blocking everything.',
          ],
          interviewerFollowUp:
            'What if every job also carries a **`revenue_weight`**, and you want to maximize total revenue of non-overlapping jobs instead of count?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Lazy Deletion in Min-Heaps for Window Eviction',
        scenarioPrompt:
          'You implement a sliding-window min/max using a Python `heapq` over `(val, idx)`, where elements older than `idx <= i - K` expire. Calling `heap.remove(...)` costs `$O(K)` and breaks the heap property unless re-heapified! What `$O(\\log N)` technique avoids searching/removing from the middle of a heap?',
        options: [
          'Rebuild the heap with `heapq.heapify(heap)` after every single event (`$O(N \\cdot K)`).',
          '**Lazy Deletion**: leave expired items inside the heap, and only `heappop()` from `heap[0]` inside a `while heap and heap[0][1] <= i - K:` loop right before reading the heap top!',
          'Use a Python `dict` as a heap.',
          'Delete `heap[-1]` randomly.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Because expired indices buried inside the heap cannot win while a valid root is at `heap[0]`, you only ever need to discard stale entries when they bubble up to `heap[0]`. Total pushes = `N`, total pops <= `N` -> `$O(N \\log N)` overall!',
          whyOptionsFail: [
            'Re-heapifying every step costs `$O(K)` per event.',
            'Verified: Lazy Deletion (`while heap[0]` is expired: `pop`) keeps removal at `$O(\\log N)` amortized.',
            'A `dict` does not maintain min/max order.',
            'Breaking heap array structure corrupts `heap[0]`.',
          ],
          interviewerFollowUp:
            'When can **Lazy Deletion** double memory usage temporarily if old items happen to be extreme values vs non-extreme values—Wait: if stale items stay buried deep inside, how big can `len(heap)` grow in the worst case?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Interval Intersection of Two Sorted Maintenance Windows',
        scenarioPrompt:
          'Cluster A has sorted maintenance windows `A = [[0, 2], [5, 10], [13, 23]]` and Cluster B has `B = [[1, 5], [8, 12], [15, 24]]`. You must compute all **overlapping outage windows** where BOTH clusters are down simultaneously in `$O(M + N)` time.',
        options: [
          'Two pointers `i = 0, j = 0`: compute `lo = max(A[i][0], B[j][0])`, `hi = min(A[i][1], B[j][1])`; if `lo <= hi` emit `[lo, hi]`; then **advance whichever interval has the smaller `end` (`A[i][1] < B[j][1]`)**!',
          'Sort `A + B` together and merge them.',
          'Advance BOTH `i` and `j` on every overlap.',
          'Check only `A[i][0] == B[j][0]`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'The interval that finishes earlier (`smaller end`) cannot possibly intersect ANY later interval in the other sorted list! Therefore advancing the earlier-ending pointer is 100% lossless and runs in strict `$O(M + N)` time.',
          whyOptionsFail: [
            'Verified: `lo = max(starts), hi = min(ends)` + advance smaller `end` computes two-list interval intersections in linear time.',
            'Merging `A + B` produces the **union**, not the **intersection**!',
            'Advancing both `i` and `j` skips cases where a long `B[j]` overlaps both `A[i]` and `A[i+1]` (like `[1, 5]` and `[5, 10]`!).',
            'Overlaps rarely start at the exact same millisecond.',
          ],
          interviewerFollowUp:
            'How would you generalize finding intervals where **at least `K` out of `M` clusters** are simultaneously down?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Merge K Sorted Lists via Divide-and-Conquer vs Min-Heap',
        scenarioPrompt:
          'Suppose `K = 1,000` sorted partition files each have `1,000` rows (`N = 1,000,000` total). Compare **Min-Heap K-way merge** vs **Pairwise Sequential Merge (`merge(merge(L0, L1), L2)...`)**.',
        options: [
          'Pairwise sequential merge is faster at `$O(N)`.',
          'Both run in `$O(N \\log K)`.',
          'Min-Heap (or tree-style Divide-and-Conquer pairwise merge) runs in **`O(N log K)`**, whereas **sequential one-by-one merge `L0 + L1 + L2 ...` degrades to `O(N * K)`** because `L0` gets re-scanned 1,000 times!',
          'Min-Heap uses `$O(N \\cdot K)` RAM.',
        ],
        correctIndex: 2,
        debrief: {
          whyCorrectWorks:
            'Merging iteratively into one growing accumulator rescans early items `K` times (`1 + 2 + ... + K = O(K^2 * m) = O(N*K)`!). Both a size-`K` min-heap and binary-tree divide-and-conquer merge touch each item `log2(K)` times (`O(N log K)`).',
          whyOptionsFail: [
            'Pairwise sequential merge is `$O(N \\cdot K)`, 100x slower for `K = 1,000`!',
            'Only **binary-tree** divide-and-conquer is `$O(N \\log K)`, NOT sequential left-fold merge.',
            'Verified: never sequentially left-fold K sorted lists; use a size-K min-heap (`O(K)` RAM) or tree pairing.',
            'Min-heap holds only 1 node per list (`O(K)` RAM).',
          ],
          interviewerFollowUp:
            'Between **Tree Divide-and-Conquer** vs **Size-K Min-Heap**, which one works cleanly in **streaming `O(K)` memory** without writing intermediate merged files?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Max Heap / Reorganize String Without Adjacent Identical Jobs',
        scenarioPrompt:
          'A scheduler must interleave tasks `["spark", "spark", "spark", "dbt", "bq"]` so no two identical job types run back-to-back (`prev != curr`). When is a valid interleaving mathematically **impossible**?',
        options: [
          'Whenever `len(tasks)` is odd.',
          'Whenever the most frequent job appears **`max_freq > (N + 1) // 2`** times (e.g., 4 `"spark"`s out of 6 total slots cannot fit without two touching!).',
          'Whenever there are only 2 job types.',
          'Whenever `max_freq >= 2`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Even-indexed slots (`0, 2, 4, ...`) hold at most `ceil(N / 2) = (N + 1) // 2` identical items before two must touch! Using a max-heap, place the highest-frequency task at even slots or greedily alternate top-2 heap entries.',
          whyOptionsFail: [
            '`["a", "b", "a"]` has odd length 3 and interleaves cleanly!',
            'Verified: Pigeonhole Principle bound `max_freq <= (N + 1) // 2`.',
            '`["a", "b", "a", "b"]` has 2 types and works.',
            'Repeats `>= 2` are fine as long as `max_freq <= (N + 1) // 2`.',
          ],
          interviewerFollowUp:
            'How do you adapt the max-heap algorithm if identical jobs must stay at least **`K` positions apart** instead of just `2`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Insert New Interval Into Already-Sorted Disjoint List',
        scenarioPrompt:
          'Given an already-sorted, non-overlapping list of maintenance slots `[[1, 3], [6, 9], [12, 16]]` and one new slot `[2, 7]`, what is the time complexity to insert and coalesce without calling `.sort()`?',
        options: [
          '`$O(N)` linear scan in 3 clean phases: (1) append slots ending strictly before `new_start`, (2) merge all overlapping slots (`slot_start <= new_end`) by expanding `[min(starts), max(ends)]`, (3) append remaining slots.',
          '`$O(N \\log N)` is mandatory.',
          '`$O(\\log N)` even when returning the full output list.',
          '`$O(N^2)`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Since the existing list is already sorted and disjoint, you skip non-overlapping prefix in `$O(N)`, fold overlapping middle intervals into `[min, max]`, and extend the suffix—linear `$O(N)` with no re-sort.',
          whyOptionsFail: [
            'Verified: 3-phase linear merge handles single-interval insertion in `$O(N)`.',
            'No sorting is needed on already-sorted disjoint intervals.',
            'Building/returning a new merged array of up to `N` slots already takes `$O(N)` time.',
            'Unnecessary.',
          ],
          interviewerFollowUp:
            'If intervals live in a persistent **in-memory tree/BST** supporting thousands of `addRange(s, e)` and `queryRange(s, e)` calls, why does `CountIntervals` achieve `$O(\\log N)` amortized per insert?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'K Closest Geo-Points to a Warehouse (Max-Heap vs Quickselect)',
        scenarioPrompt:
          'To route delivery vans, you must return the `K = 50` closest vehicles out of `N = 2,000,000` live GPS coordinates to a target warehouse `(lat0, lon0)`. Why should your heap key use **squared Euclidean distance `dx*dx + dy*dy`** (within local planar bounds) inside a **size-K MAX-heap**?',
        options: [
          'Taking `math.sqrt()` changes ordering of positive distances.',
          'Using a **size-K max-heap** keeps the 50 SMALLEST distances (root = farthest of the 50, easily evicted when a closer van arrives!) and omitting `math.sqrt()` preserves monotonic order while saving 2M square-root calls!',
          'Using a min-heap of size `K` finds the 50 closest points directly.',
          'You must sort all 2M vehicles first.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Careful with the direction! Top-K **largest** uses a size-K **min**-heap; Top-K **smallest/closest** uses a size-K **max**-heap (`-dist_sq` in Python `heapq`) so the *worst* (farthest) candidate sits at `heap[0]` ready to be popped!',
          whyOptionsFail: [
            '`sqrt` is strictly monotonic on `>= 0`, so `a < b <=> a^2 < b^2`.',
            'Verified: Top-K smallest needs a size-K MAX-heap (`-dist_sq`).',
            'A size-K min-heap would evict the *closest* points and keep the 50 *farthest* points!',
            'Full sort does redundant `$O(N \\log N)` work.',
          ],
          interviewerFollowUp:
            'At planetary scale (spanning continents instead of one city), why does squared `(dlat)^2 + (dlon)^2` break down and require **Haversine / S2 Cell distance**?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Insert/Build Heap With heapify() Is O(N), Not O(N log N)',
        scenarioPrompt:
          'An engineer builds an initial priority queue from an existing array of `N = 10,000,000` pending jobs. Why is `heapq.heapify(jobs)` strictly faster asymptotically than looping `for x in jobs: heapq.heappush(pq, x)`?',
        options: [
          'They have identical `$O(N \\log N)` complexity.',
          'Bottom-up Floyd `heapify()` runs in **strict `$O(N)` linear time** because 50% of nodes are leaves (0 swaps), 25% sift at most 1 level, 12.5% at most 2 levels—whereas `N` repeated `heappush` calls sift deep leaves up in `$O(N \\log N)`.',
          '`heapify()` uses C threads across 8 cores automatically.',
          '`heappush()` sorts the array completely.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Classic heap analysis: sum of `sum_{h=0}^{log N} (N / 2^{h+1}) * h` converges to `< 2N` -> strict `$O(N)`! Plus `heapq.heapify` mutates the list in-place (`$O(1)` extra RAM).',
          whyOptionsFail: [
            'Bottom-up `heapify` is `$O(N)`, faster than `N` top-down pushes (`$O(N \\log N)`).',
            'Verified: Floyd’s bottom-up `heapify` is `$O(N)` linear time.',
            '`heapq` is single-threaded.',
            '`heappush` maintains partial heap order, not full sort.',
          ],
          interviewerFollowUp:
            'If we call `heapify()` in `$O(N)` and then pop **all `N` elements** out (`heapsort`), why is the total still `$O(N \\log N)`?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Priority Queue Tie-Break Ordering for FIFO Fairness',
        scenarioPrompt:
          'Your Airflow worker queue assigns `priority` (`1` = urgent, `3` = backfill). When two jobs both have `priority = 1`, how do you guarantee **FIFO fairness** (older queued job runs first) inside a Python `heapq`?',
        options: [
          'Push `(priority, job_name)` alphabetically.',
          'Push `(priority, monotonic_seq_id, job_payload)` using an incrementing integer counter `seq_id += 1` so equal-priority items sort deterministically by arrival order.',
          'Python `heapq` preserves insertion order automatically on ties.',
          'Call `reverse()` on the heap.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Heaps are NOT stable! Swaps during `heappush`/`heappop` reorder equal-priority elements unpredictably unless you include a strictly increasing `seq_id` (or `enqueued_ns`) as the second tuple element.',
          whyOptionsFail: [
            'Alphabetical names starve jobs starting with `"z_"`.',
            'Verified: `(priority, seq_id, payload)` guarantees exact FIFO tie-breaking plus avoids `dict` comparison errors.',
            'Binary heaps are NOT stable.',
            'Reversing breaks the heap invariant.',
          ],
          interviewerFollowUp:
            'What happens to `priority = 3` backfill jobs under continuous `priority = 1` traffic unless you implement **priority aging**?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Skyline / Step-Function Bandwidth Profile via Sweep-Line + Heap',
        scenarioPrompt:
          'Multiple Spark jobs reserve fixed bandwidth over time `[start, end, gbps]`: e.g., `[1, 5, 10]`, `[3, 8, 15]`, `[6, 10, 8]`. You want the **peak aggregate bandwidth** at any instant, OR the **envelope points** where peak bandwidth changes. When computing the cumulative **sum** vs **max** envelope, how do the two sweep-line patterns differ?',
        options: [
          'For **sum** of overlapping bandwidths, simple `+gbps / -gbps` deltas at endpoints run in `$O(N \\log N)` with NO heap needed; for **max** overlapping height (**Skyline**), you need a **max-heap (with lazy deletion)** of active heights to discover the new second-highest bar when the tallest ends!',
          'Both require a 2D segment tree.',
          'Skyline max works with simple `+h / -h` delta counters.',
          'Cumulative sum needs a min-heap while max needs nothing.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Addition is invertible (`total -= gbps`), so tracking aggregate sum needs only a scalar accumulator! Maximum is NOT invertible when the tallest interval exits, so you need a max-heap (or `SortedList`) tracking active heights.',
          whyOptionsFail: [
            'Verified: invertible `SUM` uses scalar delta sweep; non-invertible `MAX` (Skyline) requires a heap or multiset.',
            'Segment tree is unnecessary unless queries are interleaved online.',
            'Subtracting `max` doesn’t tell you what the second-tallest active job is.',
            'Backwards!',
          ],
          interviewerFollowUp:
            'How do you avoid emitting duplicate flat points in Skyline when two adjacent bars share the same height (`prev_max == curr_max`)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'External Spill Merge Sort When Memory Is Capped at 512 MB',
        scenarioPrompt:
          'You must sort a 20 GB unordered CSV of click events on a container with strictly **512 MB RAM**. Which two-phase external sort design finishes reliably without OOM?',
        options: [
          'Read 20 GB into `pandas.read_csv()` with `low_memory=True`.',
          '**Phase 1 (Run Generation):** stream 256 MB chunks into RAM, sort each chunk, and write ~80 sorted run files to local SSD. **Phase 2 (K-Way Merge):** open buffered iterators on the 80 sorted runs and stream the global sorted order through an 80-element `heapq` directly to output.',
          'Run `sort()` on memory-mapped `mmap` strings without chunking.',
          'Split randomly into 80 hash buckets and concatenate them.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'External K-way merge sort is literally how Spark, DuckDB, and Postgres sort datasets larger than `work_mem`! Chunking fits safely inside 512 MB RAM, and an 80-way heap merge holds only 1 buffer per run file during Phase 2.',
          whyOptionsFail: [
            '`pandas.read_csv()` still loads the entire DataFrame into RAM (~40–60 GB for 20 GB CSV!).',
            'Verified: External Chunk-Sort + K-Way Heap Merge sorts arbitrary terabytes within fixed RAM.',
            'Random `mmap` sorting triggers catastrophic page-fault thrashing on 512 MB RAM.',
            'Hash buckets group identical keys together; they do NOT globally sort!',
          ],
          interviewerFollowUp:
            'Why does Phase 2 use an explicit **read buffer (e.g., 4 MB per run file)** rather than 1-line-at-a-time random disk reads across all 80 run files?',
        },
      },
    ],
  }),

  buildMcqSet({
    id: 'mcq-dsa-03',
    setNumber: 26,
    trackId: 'dsa',
    trackSetIndex: 3,
    title: 'DAG Topological Sort, Lineage Cycle Detection, Tries & Graph Reachability',
    focusSummary: 'Kahn’s BFS vs 3-color DFS for dbt/Airflow DAG execution order, cycle detection, Union-Find entity resolution, Trie autocomplete/IP routing, and BFS shortest hop.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Connects graph algorithms directly to Airflow/dbt DAG schedulers, column lineage validation, identity resolution, and prefix routing.',
        explanation:
          'Every orchestrator (Airflow, Dagster, dbt, Spark DAGScheduler) IS a **Directed Acyclic Graph (DAG)**. Determining safe build order, rejecting circular SQL `REF()` cycles before deploy, merging duplicate user graphs (**Union-Find**), and routing hierarchical paths/IP CIDRs (**Tries**) are top Data Engineering DSA interview staples.',
        keyTerms: [
          {
            term: 'Kahn’s Algorithm (BFS Topological Sort)',
            definition: 'Counts incoming edges (`in_degree`) per node, seeds a `deque` with `in_degree == 0` roots, and iteratively pops nodes while decrementing neighbors’ `in_degree`. If processed count `< V`, a cycle exists!',
          },
          {
            term: '3-State DFS Cycle Detection',
            definition: 'Coloring directed graph nodes `UNVISITED (0)`, `VISITING / ON_STACK (1)`, `VISITED (2)`: hitting a node in state `1` proves a back-edge cycle (whereas hitting `2` is just a benign diamond merge!).',
          },
          {
            term: 'Union-Find (Disjoint Set Union)',
            definition: 'Maintains connected components across identity links (`device_id <-> email <-> cookie`) in near-`O(1)` (`alpha(N)`) via **Path Compression** and **Union by Rank/Size**.',
          },
          {
            term: 'Trie (Prefix Tree)',
            definition: 'Tree keyed character-by-character (or bit-by-bit for IP CIDRs) enabling `$O(L)` prefix matching independent of total dictionary size `N`.',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Shows why a simple 2-state visited set falsely flags valid diamond dbt DAGs as cycles, proving why 3 states or Kahn’s in-degree is mandatory.',
        title: 'Validating a Diamond dbt Model Dependency Graph',
        input: 'Edges: `raw -> stg_a`, `raw -> stg_b`, `stg_a -> mart`, `stg_b -> mart`.',
        transformation:
          'A naive 2-state DFS visits `raw -> stg_a -> mart` (marks `mart` visited), then traverses `raw -> stg_b -> mart` and sees `mart` already visited! A **2-state** DFS screams "CYCLE!" falsely. With **3 states**, `mart` is state `2` (`VISITED`, NOT `1` `ON_STACK`) -> valid diamond DAG! Kahn’s confirms `in_degree(mart): 2 -> 1 -> 0` -> order `[raw, stg_a, stg_b, mart]`.',
        output: 'Valid topological execution order `[raw, stg_a, stg_b, mart]` with zero false cycle errors.',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Gives concrete implementation guardrails for DAG, Union-Find, and Trie interview coding problems.',
        steps: [
          {
            stepTitle: 'Step 1: Prefer Kahn’s Algorithm When You Need Parallel Wave Execution',
            detail: 'Kahn’s naturally exposes every node currently at `in_degree == 0`—telling an Airflow/dbt scheduler which models can run **in parallel waves** (`depth` = `len(queue)` per round).',
          },
          {
            stepTitle: 'Step 2: Always Check `len(order) == num_nodes` After Kahn’s',
            detail: 'Nodes trapped inside or downstream of a cycle never drop to `in_degree == 0`—returning `order` without checking `len(order) == N` silently omits broken tables!',
          },
          {
            stepTitle: 'Step 3: Use `collections.deque` (Never `list.pop(0)`) in BFS/Kahn’s',
            detail: 'Standard BFS shortest-hop and topological queues need `$O(1)` `.popleft()` to stay `$O(V + E)`.',
          },
          {
            stepTitle: 'Step 4: Include Path Compression + Union by Size in Union-Find',
            detail: 'Without path compression or rank balancing, chaining linear identity merges degrades `find()` to `$O(N)` instead of amortized `$O(\\alpha(N))`.',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Helps you orient edge directions and spot silent graph bugs before writing code.',
        clarifyingChecks: [
          'Which way do input edges point (`[child, parent_dep]` or `[upstream, downstream]`)? Always verify edge orientation on the whiteboard first!',
          'Are disconnected isolated tables included in `N` (so they appear in `in_degree == 0` even with no edges)?',
          'Is the graph **directed** (needs 3-state DFS or Kahn’s) or **undirected** (parent tracking / Union-Find)?',
        ],
        baselineToOptimal:
          'Baseline scans dependencies in loops (`$O(V^2)`) or runs repeated BFS per query (`$O(Q \\cdot (V+E))`). Optimal builds adjacency lists + `in_degree` once in `$O(V + E)` or maintains connected components with DSU in `$O(E \\cdot \\alpha(V))`.',
        commonTraps: [
          'Using a single `visited` boolean set to detect cycles in a **directed** DAG -> false cycle alarm on every diamond dependency!',
          'Inverting edge direction `[model, prerequisite]` so `prerequisite` waits on `model` instead of running before it!',
          'Forgetting self-loops (`model_a -> model_a`) or missing isolated nodes absent from the edge list.',
        ],
      },
    },
    items: [
      {
        difficulty: 'Medium',
        conceptTag: 'Diamond DAG False Positive With 2-State DFS',
        scenarioPrompt:
          'Your CI script rejects every dbt PR containing a normal diamond dependency (`raw -> stg_users -> mart_rev` and `raw -> stg_orders -> mart_rev`) with `Error: Cycle detected at mart_rev!`. Looking at the code, what is the exact bug?',
        codeSnippet: `def has_cycle(node, graph, visited):\n    if node in visited:\n        return True\n    visited.add(node)\n    return any(has_cycle(nxt, graph, visited) for nxt in graph[node])`,
        codeLanguage: 'python',
        options: [
          'A single `visited` set cannot distinguish an **active recursion-stack ancestor (`VISITING`)** from an **already-finished diamond node (`VISITED`)**; hitting a finished node is a valid diamond convergence, NOT a cycle!',
          'DFS never works on directed graphs.',
          '`any(...)` short-circuits too early.',
          'Diamond dependencies ARE invalid cycles in SQL.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'In a directed graph, a cycle exists ONLY if you hit a node currently on the active DFS call stack (`state == 1 / visiting`). A finished node (`state == 2 / visited`) encountered via a second branch is completely acyclic.',
          whyOptionsFail: [
            'Verified: 3-state DFS (`0=unvisited, 1=visiting, 2=done`) is mandatory for directed cycle detection.',
            '3-state DFS detects directed cycles in exact `$O(V + E)` time.',
            'Short-circuiting `True` on a cycle is desirable.',
            'Diamonds are universal in analytics warehouses.',
          ],
          interviewerFollowUp:
            'How would you modify that 3-state DFS to also return **every downstream table impacted** if `raw` fails (blast radius analysis)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Kahn’s Algorithm Parallel Execution Waves (Batch Scheduler)',
        scenarioPrompt:
          'You must schedule `N` dbt models across unlimited BigQuery slots so the entire DAG finishes in the **minimum number of sequential waves/steps**. Given `dependencies`, how do you calculate the minimum wave count in `$O(V + E)`?',
        options: [
          'Run DFS and divide `N` by 2.',
          'Run **Kahn’s BFS level-by-level**: each wave processes `level_size = len(queue)` ready (`in_degree == 0`) models simultaneously and pushes newly unlocked `0`-in-degree models for the next wave; the number of BFS rounds is the critical path depth!',
          'Sort models alphabetically.',
          'Pick the node with the largest `out_degree`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Kahn’s level-order BFS finds the longest dependency chain (critical path) automatically: models in wave `w` depend only on waves `< w` and can all execute concurrently.',
          whyOptionsFail: [
            'Arbitrary depth depends on graph shape, not `N / 2`.',
            'Verified: level-by-level Kahn’s BFS gives both valid parallel execution waves and total critical-path depth in `$O(V + E)`.',
            'Alphabetical ignores dependencies.',
            'Max `out_degree` doesn’t measure critical-path length.',
          ],
          interviewerFollowUp:
            'Now suppose your BigQuery pool only allows **`K = 4` concurrent models per wave** and each model has a known `runtime_sec`—why does greedy earliest-finish or priority-by-downstream-critical-path beat plain FIFO?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Union-Find (DSU) for Cross-Device Customer Identity Resolution',
        scenarioPrompt:
          'You receive 10M pairwise identity-graph links `(id_a, id_b)` connecting cookies, emails, and mobile IDFA tokens into unified customer profiles. Building a graph and running DFS works—why is **Union-Find with Path Compression + Union by Size** often cleaner and faster for streaming merges?',
        options: [
          'Union-Find handles directed dependencies in dbt.',
          'Union-Find supports **incremental single-pass edge streaming** in `$O(E \\cdot \\alpha(V))` (~constant per link) without materializing full bidirectional adjacency lists in memory, and answers `same_customer(u, v)` in `$O(1)` amortized.',
          'Union-Find automatically computes shortest paths between cookies.',
          'Union-Find works without keeping a `parent` map.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'For pure equivalence classes ("is `u` connected to `v`?"), DSU only needs a `parent` + `size` array/map—no edge lists, no recursion stack overflow on 10M-node chains (with iterative path halving), and `$O(\\alpha(N))` per union!',
          whyOptionsFail: [
            'DSU models undirected equivalence relations, NOT directed DAG precedence.',
            'Verified: DSU is the canonical choice for streaming connected-component identity stitching.',
            'DSU collapses components; it discards exact hop distances.',
            'DSU requires the `parent` mapping.',
          ],
          interviewerFollowUp:
            'Wait—what if your identity resolution runs on **500 million edges across Spark executors** instead of one machine? Why can’t a single Python `parent` dict run distributedly without **Connected Components (Hash-to-Min / GraphFrames label propagation)**?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Kahn’s Incomplete Output Bug When Graph Has a Cycle',
        scenarioPrompt:
          'This Kahn’s topological sort code returns `order` for an orchestration runner. When a junior engineer accidentally introduces a 2-node cycle `C <-> D` inside a 5-node DAG `A -> B -> C <-> D -> E`, what silently happens?',
        codeSnippet: `q = deque([n for n in nodes if in_deg[n] == 0])\norder = []\nwhile q:\n    u = q.popleft()\n    order.append(u)\n    for v in adj[u]:\n        in_deg[v] -= 1\n        if in_deg[v] == 0: q.append(v)\nreturn order`,
        codeLanguage: 'python',
        options: [
          'The `while q:` loop enters an infinite loop.',
          'It silently returns only `["A", "B"]`—dropping `C`, `D`, and `E` with ZERO error unless you assert **`if len(order) != len(nodes): raise CycleError(...)`**!',
          'It returns `["A", "B", "E"]`.',
          'It throws `KeyError` automatically.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            '`C` and `D` keep `in_deg >= 1` permanently because they depend on each other, and `E` waits on `D`—so `q` empties early after `"A", "B"`! Checking `len(order) == len(nodes)` is mandatory to turn silent omission into a loud cycle failure.',
          whyOptionsFail: [
            'Kahn’s never loops infinitely on cycles because `in_deg` never hits `0` to re-enqueue cyclic nodes.',
            'Verified: always check `len(order) == len(nodes)` to catch cycles in Kahn’s algorithm.',
            '`E` stays stuck at `in_deg == 1` waiting on `D`.',
            'No exception fires if all nodes are in `adj` and `in_deg`.',
          ],
          interviewerFollowUp:
            'How do you highlight ONLY the offending cyclic tables (`C <-> D`) in the CI error message rather than blaming innocent downstream node `E`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Bitwise Binary Trie for Longest-Prefix IP / Geo-Prefix Lookup',
        scenarioPrompt:
          'You enrich 1M click events/sec against 200,000 IPv4 CIDR blocks (`10.24.0.0/14 -> "ISP_A"`, `10.24.12.0/24 -> "CLOUD_B"`) needing the **most specific (longest matching) prefix**. Why does a **32-level Binary Trie** crush scanning regex/CIDR rules?',
        options: [
          'Each lookup walks at most **32 bits (`O(1)` constant time)** from MSB to LSB, updating `best_match` whenever passing a CIDR terminal node—independent of whether there are 100 or 2,000,000 CIDR rules!',
          'Tries compress IPv4 into 1 byte.',
          'Linear scanning 200,000 CIDRs is faster than 32 bit shifts.',
          'HashMaps natively support longest-prefix wildcard matching in `$O(1)`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Exact-match HashMaps cannot do arbitrary longest-prefix CIDR matching without testing all 33 mask lengths (`O(33)` hashes). A binary bit-trie walks at most 32 pointers down the IP bits, recording the deepest terminal CIDR label in strict `$O(32) = O(1)` per packet!',
          whyOptionsFail: [
            'Verified: Binary Prefix Trie gives `$O(32)` deterministic longest-prefix IP/Geo lookup.',
            'IPv4 remains 32 bits.',
            '200,000 linear checks * 1M/sec = 200 billion ops/sec (impossible on 1 node!).',
            'Hash tables require exact keys, not variable `/14`..`/24` prefixes.',
          ],
          interviewerFollowUp:
            'How can you speed up that 32-step Binary Trie in Python/PySpark if every CIDR mask is `/8`, `/16`, or `/24`, OR via a **Radix / Patricia Trie**?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Topological Shortest / Longest Weighted Path in a Compute DAG',
        scenarioPrompt:
          'A Spark/Airflow DAG has estimated task durations on nodes `dur[u]` and directed dependencies `u -> v`. You want the **earliest completion time of every node** (and total critical-path duration) in `$O(V + E)`. Why don’t you need Dijkstra (`O(E log V)`)?',
        options: [
          'Because a DAG has **no cycles**, relaxing edges once in **Topological Sort order** (`dp[v] = max(dp[v], dp[u] + dur[v])`) computes exact longest/shortest paths in strict linear **`O(V + E)`** time (even with negative edge weights!).',
          'Dijkstra computes longest paths natively without modification.',
          'Topological sort works even if cycles exist.',
          'Longest path in a DAG is NP-Hard.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Longest path is NP-Hard on general cyclic graphs, AND Dijkstra fails on longest paths or negative edges—but on a **DAG**, topological order guarantees all predecessors `u` finalize `dp[u]` BEFORE `v` is evaluated! Total runtime is `$O(V + E)`.',
          whyOptionsFail: [
            'Verified: DAG DP over Topological Order solves both shortest & longest paths in linear `$O(V + E)`.',
            'Dijkstra is greedy for shortest *non-negative* edges only; longest-path breaks Dijkstra’s greedy choice.',
            'Cycles break topological order.',
            'Only cyclic longest simple path is NP-Hard; DAG longest path is `$O(V + E)`.',
          ],
          interviewerFollowUp:
            'Given `earliest_finish[u]`, how do you run a **reverse topological pass** to find which exact nodes have **zero slack** (the Critical Path where a 1-minute delay delays the whole pipeline)?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'BFS vs DFS for Minimum Hops in Service Dependency Graph',
        scenarioPrompt:
          'To find the **minimum number of service/table hops** separating `raw_events` from `exec_kpi` in a messy lineage graph containing cycles and shortcuts, which traversal guarantees the shortest hop count on the FIRST discovery of `exec_kpi`?',
        options: [
          'Recursive DFS.',
          '**Breadth-First Search (BFS)** using a `deque` and `visited` set (marking nodes visited **at enqueue time**, not pop time!).',
          'In-order binary tree traversal.',
          'Random walk.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'BFS explores nodes in strictly non-decreasing distance shells (`d=0, 1, 2, ...`). Marking `visited` upon **enqueue** prevents the same node from being pushed multiple times across shared neighbors—keeping queue size & work `$O(V + E)`.',
          whyOptionsFail: [
            'DFS can dive down a 50-hop detour first before discovering a 2-hop shortcut.',
            'Verified: BFS guarantees shortest unweighted path in `$O(V + E)`.',
            'Lineage graphs aren’t binary trees.',
            'Random walk gives no shortest guarantee.',
          ],
          interviewerFollowUp:
            'What blows up in memory/runtime if you mark `visited.add(node)` when **popping** from the BFS queue instead of when **pushing** onto the queue?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Alien Dictionary / Inferring Column Order From Ordered Snapshots',
        scenarioPrompt:
          'You receive sorted configuration keys from an undocumented collation (`["wrt", "wrf", "er", "ett", "rftt"]`) and must reconstruct a valid character ordering using a graph. Which subtle invalid-input edge case breaks naive graph extraction?',
        options: [
          'If a **longer word precedes its exact prefix** (e.g., `"abcd"` before `"abc"`), no valid alphabetical ordering can ever exist -> return `""` immediately!',
          'Strings shorter than 3 characters.',
          'Duplicate adjacent words `["abc", "abc"]`.',
          'Having more than 10 total characters.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Comparing adjacent pairs `w1, w2` adds a directed edge at the first mismatching char (`c1 -> c2`). If all chars up to `min(len(w1), len(w2))` match AND `len(w1) > len(w2)`, `"abcd" < "abc"` is impossible in ANY lexicographical order—you must reject it explicitly!',
          whyOptionsFail: [
            'Verified: `"prefix-violation"` (`len(w1) > len(w2)` and `w1.startswith(w2)`) must trigger invalid return upfront.',
            'Short words work fine.',
            'Identical adjacent words simply emit zero edges and remain valid.',
            'Any alphabet size works.',
          ],
          interviewerFollowUp:
            'If a character appears in `words` with **zero edges** (e.g., `"z"` in `["z", "z"]`), how do you make sure it isn’t dropped from the `in_degree == 0` map?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Clone Graph / Deep-Copying Cyclic Metadata DAGs With Hash Map',
        scenarioPrompt:
          'You need to deep-clone an arbitrary in-memory data-lineage graph object graph (where nodes may have cycles and shared diamonds) without infinite recursion. What structure keeps cloning strictly `$O(V + E)`?',
        options: [
          'Pass `depth < 100` to stop recursion.',
          'Keep a **`clones: dict[Node, Node]` mapping `old_node -> new_node`**: before recursing on neighbors, create `clones[node] = Node(node.val)` and store it FIRST so back-edges return `clones[nbr]` in `$O(1)`!',
          'Use `json.dumps()` on cyclic object pointers.',
          'Sort all nodes by `val`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Caching `old -> new` BEFORE iterating neighbors breaks cycles immediately while preserving shared diamond references (`A -> B`, `A -> C`, `B -> D`, `C -> D` shares ONE cloned `D`, not two!).',
          whyOptionsFail: [
            'Arbitrary depth limits truncate valid deep lineage graphs and still explode `2^d` on diamonds.',
            'Verified: `old_to_new` memo map clones arbitrary graphs cleanly in `$O(V + E)`.',
            '`json.dumps` raises `ValueError: Circular reference detected` on cyclic graphs!',
            'Values don’t preserve edge topology.',
          ],
          interviewerFollowUp:
            'Why must `clones[node] = copy` happen **before** looping over `node.neighbors` instead of **after** building the neighbor clones?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Connected Components / Flood Fill Over Spatial Grid Tiles',
        scenarioPrompt:
          'An overhead satellite cloud-mask raster is a `2000 x 2000` boolean grid (`1 = cloud, 0 = clear`). You need to count distinct contiguous cloud polygons (`4-connected`) on a worker with Python’s default recursion limit of `1,000`. Why does recursive DFS crash with `RecursionError`, and how do you fix it?',
        options: [
          'A single sprawling storm system can snake through `50,000+` pixels, blowing Python’s 1,000-frame call stack! Replace recursive DFS with **iterative BFS (`deque`) or iterative explicit-stack DFS**, marking cells visited BEFORE pushing.',
          'Increase `sys.setrecursionlimit(10_000_000)`—Python stacks scale infinitely safely.',
          'Use `8-connected` diagonals instead.',
          'Convert `1`s to strings.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'A `2000 x 2000` grid has 4,000,000 cells; a large connected region triggers hundreds of thousands of recursive calls, overflowing C stack (segfault even if `setrecursionlimit` is raised!). An iterative `deque`/stack lives on the heap and runs safely at arbitrary scale.',
          whyOptionsFail: [
            'Verified: iterative BFS/DFS avoids C stack overflow on large satellite raster grids.',
            'Setting `sys.setrecursionlimit` to millions causes a native OS **Segmentation Fault** when C stack space runs out!',
            'Diagonals change domain connectivity rules and still crash recursion.',
            'Data type doesn’t change recursion depth.',
          ],
          interviewerFollowUp:
            'When the satellite grid is **100,000 x 100,000** (10 billion pixels split across BigQuery/Spark tiles), how do you merge clouds crossing tile boundaries using **Two-Pass Connected Components + Union-Find**?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Multi-Source BFS Propagation From Failed Upstream Sources',
        scenarioPrompt:
          '5 out of 10,000 upstream tables failed ingestion at `02:00 UTC`. You want to compute the **minimum dependency distance** from ANY failed table to every impacted downstream table in one shot. Compare running 5 separate BFS runs vs **Multi-Source BFS**.',
        options: [
          'Seed the `deque` initially with **ALL 5 failed root tables at distance `0` simultaneously**, then run ONE BFS pass—finishing in strict **`O(V + E)`** regardless of whether 5 or 5,000 sources failed!',
          'You must run a separate BFS from each failed table (`O(S * (V + E))`).',
          'Multi-source BFS only works on undirected grids.',
          'Use Bellman-Ford (`$O(V \\cdot E)`).',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Putting all source nodes into `queue` at `t = 0` lets wave `d = 1, 2, 3...` radiate outward simultaneously from all failed sources, guaranteeing every downstream node gets hit FIRST by its nearest failed ancestor in single-pass `$O(V + E)`.',
          whyOptionsFail: [
            'Verified: Multi-Source BFS solves multi-root minimum hop propagation in one `$O(V + E)` traversal.',
            'Running `S` separate BFSs scales linearly with `S` (1,000x slower if 1,000 partitions fail!).',
            'Multi-source BFS works identically on directed dependency graphs.',
            'Bellman-Ford wastes `$O(V \\cdot E)` work on unweighted hops.',
          ],
          interviewerFollowUp:
            'Wait—what if you also need to know **which exact failed source(s)** caused each downstream failure, not just the distance?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Word Search / Dictionary Trie Pruning Over Spatial Grids',
        scenarioPrompt:
          'You match `50,000` sensitive PII regex/string signatures against streams of substrings extracted from `M x N` log tiles. Why does putting all `50,000` signatures into a single **Trie** beat checking each signature individually?',
        options: [
          'A Trie shares common prefixes and **prunes dead branches immediately on the very first non-matching character**, avoiding `50,000` redundant scans when `"xyz..."` matches zero dictionary prefixes.',
          'Tries compress 50,000 words into `$O(1)` memory.',
          'Tries automatically execute on GPUs.',
          'Regex compilation is `$O(1)`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Searching `50,000` patterns one-by-one scans the input `50,000` times. A Trie (or Aho-Corasick automaton) advances through shared prefix states in ONE pass and immediately exits whenever `curr_char not in node.children`.',
          whyOptionsFail: [
            'Verified: shared-prefix early pruning reduces multi-pattern matching from `$O(P \\cdot L)` to `$O(L)`.',
            'Tries take `$O(\\text{total unique prefix chars})` memory.',
            'CPU execution.',
            'Regex engines backtracking across 50k alternatives suffer massive overhead without automaton compilation.',
          ],
          interviewerFollowUp:
            'How does adding **failure links (Aho-Corasick)** on top of a Trie turn multi-keyword log scanning into strict linear `$O(\\text{text\\_len} + \\text{matches})` time?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Redundant Edge / Cycle Edge Removal in Incremental Lineage',
        scenarioPrompt:
          'An undirected cluster peering network originally formed a tree (`N` nodes, `N-1` edges), then someone added **one redundant edge** creating a cycle. Given edges arriving sequentially `[u, v]`, how do you return the **last edge added** that closed the cycle?',
        options: [
          'Walk edges in order with **Union-Find**: for each `[u, v]`, if `find(u) == find(v)`, then `u` and `v` are ALREADY connected—this exact edge `[u, v]` created the cycle!',
          'Run Kahn’s topological sort (works on undirected graphs).',
          'Return the edge with the highest node ID.',
          'Always drop the first edge.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'In an undirected graph built edge-by-edge, an edge `[u, v]` forms a cycle if and only if `u` and `v` already belong to the same connected component (`find(u) == find(v)`).',
          whyOptionsFail: [
            'Verified: incremental DSU finds the exact cycle-closing edge in `$O(N \\cdot \\alpha(N))`.',
            'Kahn’s requires directed edges (`in_degree == 0` doesn’t detect undirected trees vs cycles cleanly without `deg == 1` leaf peeling).',
            'Arbitrary IDs ignore connectivity.',
            'Dropping the first edge doesn’t find the cycle-forming edge.',
          ],
          interviewerFollowUp:
            'How does this problem become significantly harder if the edges are **directed** (Redundant Connection II—where a node might also end up with **two parents** instead of a plain cycle)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Bipartite Graph Check (2-Coloring Conflict Detection)',
        scenarioPrompt:
          'You are given pairs of ETL jobs that **cannot run on the same cluster** due to opposing library incompatibilities `(job_a, job_b)`. How do you verify in `$O(V + E)` whether all jobs can be partitioned cleanly across **2 clusters** (Green & Blue)?',
        options: [
          'Run **BFS/DFS 2-coloring** over every unvisited component (`color[v] = 1 - color[u]`): if any edge connects two nodes with the **same color**, an odd-length conflict cycle exists -> impossible (`False`)!',
          'Run topological sort.',
          'Check if `num_edges <= num_jobs`.',
          'Assign odd job IDs to Cluster A and even IDs to Cluster B.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'A graph is 2-partitionable iff it is **Bipartite** (contains no odd cycles). Looping over all connected components (so disconnected components aren’t skipped!) and flipping colors `0 <-> 1` checks bipartiteness in `$O(V + E)`.',
          whyOptionsFail: [
            'Verified: 2-coloring BFS across all components proves bipartiteness in `$O(V + E)`.',
            'This is an undirected conflict graph, not a DAG.',
            'A triangle (`3 nodes, 3 edges`) has `E <= V` and is NOT bipartite!',
            'Arbitrary parity ignores conflict edges.',
          ],
          interviewerFollowUp:
            'Why is **2-colorability** `$O(V + E)` while **3-colorability** (partitioning across 3 clusters) jumps all the way to **NP-Complete**?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Dijkstra Shortest Weighted Latency Path Across Cloud Regions',
        scenarioPrompt:
          'A cross-region replication router models GCP/AWS interconnects with positive transfer latencies `w >= 0` (`(src, dst, ms)`). Why must you push `(dist + w, nxt)` into a min-heap AND skip stale popped entries with **`if d > best[u]: continue`**?',
        options: [
          'Because `heapq` doesn’t have a fast `decrease-key` API; lazy insertion pushes multiple improved distances for `u`, so skipping `d > best[u]` ignores outdated worse paths without re-expanding `u`’s edges (`O(E log V)`).',
          'Because weights can be negative in Dijkstra.',
          '`if d > best[u]` converts Dijkstra into BFS.',
          'Without `continue`, Python throws `RecursionError`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Without `if d > best[u]: continue`, whenever `u` gets relaxed 10 times before popping, you re-scan all outgoing edges of `u` 10 times—degrading runtime badly on dense graphs! That 1-line stale-entry guard preserves crisp `$O((V + E) \\log V)` performance.',
          whyOptionsFail: [
            'Verified: `if d > best[u]: continue` replaces `decrease-key` cleanly in Python `heapq`.',
            'Dijkstra breaks completely on negative edge weights (use Bellman-Ford or DAG topo-DP).',
            'It preserves priority-queue Dijkstra, not unweighted BFS.',
            'Dijkstra is iterative, not recursive.',
          ],
          interviewerFollowUp:
            'What happens to Dijkstra if there is a **negative latency edge** (e.g., an arbitrage/cost-credit graph) and why must you switch to Bellman-Ford?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Prefix Tree (Trie) Autocomplete & Memory Cost Trade-Off',
        scenarioPrompt:
          'You build an autocomplete index for `1,000,000` warehouse table names (`"prod.finance.orders_2025"`, `"prod.finance.orders_2026"`). Why can a naive Python `dict`-per-char Trie consume **10x more RAM** than expected, and what compresses it?',
        options: [
          'Every single character creates a separate `TrieNode` + Python `dict` (~240+ bytes per char!). Compressing single-child chains into **Radix / Patricia Trie** edges (or storing sorted strings + binary search `bisect_left` over prefix!) slashes RAM dramatically.',
          'Python strings aren’t UTF-8.',
          'A `dict` cannot store more than 26 keys.',
          'Tries cannot index dots `.` in table names.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Each Python object + empty `dict` takes ~240 bytes. For 1M 30-char table names, 10M nodes = >2.4 GB RAM! Either a **Radix Tree** (collapsing `"prod.finance.orders_"` into ONE edge) or a **sorted array + `bisect_left`** (exact `$O(\\log N)` prefix slice) uses tiny memory.',
          whyOptionsFail: [
            'Verified: Radix Tree compression or sorted array + `bisect_left` eliminates Python per-character `dict` bloat.',
            'Unrelated.',
            'Python dicts scale arbitrarily.',
            'Any character works as a Trie key.',
          ],
          interviewerFollowUp:
            'Compare **Sorted Array + `bisect_left`** vs **Trie** when table schemas change dynamically 500 times/second vs mostly read-only queries.',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'DAG Dependency Serialization / Reverse Topological Impact (Lineage)',
        scenarioPrompt:
          'Given `upstream -> [downstreams]` edges in a catalog of 50,000 tables, an analyst drops column `email` from `users_raw` and asks: **"Which tables directly OR transitively depend on `users_raw`?"** Which traversal answers this cleanly without traversing unrelated roots?',
        options: [
          'Run Kahn’s topological sort over all 50,000 tables from scratch.',
          'Run a single **BFS/DFS starting at `users_raw`** following forward `downstream` edges with a `visited` set—touching ONLY the impacted subgraph (`O(|impacted|)`), never the rest of the 50,000-table warehouse!',
          'Run Floyd-Warshall (`$O(V^3)`).',
          'Check only direct neighbors `adj["users_raw"]`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Forward reachability (BFS/DFS from `users_raw` with a `visited` set so diamond branches aren’t revisited) visits strictly the reachable downstream blast radius without touching disconnected schemas or running cubic `$O(V^3)` matrices.',
          whyOptionsFail: [
            'Kahn’s traverses the entire 50,000-table catalog needlessly.',
            'Verified: single-source forward BFS/DFS gives exact transitive blast radius in optimal subgraph time.',
            '`50,000^3 = 1.25e14` operations—never run Floyd-Warshall on 50k nodes!',
            'Direct neighbors miss transitive grandchildren (`mart` -> `exec_report`).',
          ],
          interviewerFollowUp:
            'How do you extend table-level lineage to **column-level lineage** when `SELECT CONCAT(a, b) AS full_name` transforms columns inside SQL?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Minimum Spanning Tree (Kruskal / Prim) for Fiber/Cluster Topology',
        scenarioPrompt:
          'A cloud network team must connect `N = 500` regional storage PoPs with bidirectional fiber links so every PoP can reach every other PoP at **minimum total cable cost**. Given candidate weighted edges `(u, v, cost)`, which greedy algorithm uses **Union-Find** to find the optimal tree in `$O(E \\log E)`?',
        options: [
          'Dijkstra’s Shortest Path Tree from PoP 0.',
          '**Kruskal’s MST**: sort all edges by `cost` ascending, iterate through them, and add `(u, v)` whenever `find(u) != find(v)` (merging with Union-Find) until `N - 1` edges are chosen.',
          'Topological Sort.',
          'BFS from the cheapest node.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Shortest-Path Tree (Dijkstra) minimizes distance from ONE hub to each node, which often costs far more total cable than an **MST**! Kruskal’s sorts edges by weight and uses Union-Find to greedily pick the cheapest non-cycle links (`N - 1` edges).',
          whyOptionsFail: [
            'Dijkstra minimizes per-node path from one root, NOT total network cable sum!',
            'Verified: Kruskal’s MST (`sort edges + Union-Find`) solves minimum total network cost cleanly in `$O(E \\log E)`.',
            'Graph is undirected.',
            'Unweighted BFS ignores cable cost.',
          ],
          interviewerFollowUp:
            'If the graph is **dense** (`E ~ V^2`, nearly every PoP pair has a candidate link), why does **Prim’s algorithm** (`$O(E \\log V)` or `$O(V^2)` without sorting all edges) beat Kruskal’s?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Adjacency List vs Adjacency Matrix Space Complexity',
        scenarioPrompt:
          'You model a sparse lineage graph with `V = 200,000` tables and an average of 4 upstream dependencies per table (`E = 800,000`). Why does choosing an **Adjacency Matrix (`V x V`)** crash immediately while an **Adjacency List (`dict[list]`)** fits in <100 MB?',
        options: [
          'An Adjacency Matrix allocates `200,000 * 200,000 = 40 billion` cells (~40–320 GB RAM!) full of zeros, whereas an Adjacency List stores only existing `V + E` entries (`~1M` items).',
          'Adjacency matrices only support undirected graphs.',
          'Adjacency lists cannot represent weights.',
          'Matrix lookups are `$O(E)` slower.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Real data-lineage, social, and road graphs are super sparse (`E << V^2`). Storing `$O(V^2)` memory explodes quadratically (`4e10` cells for `200k` nodes), while `$O(V + E)` adjacency lists stay tiny and iterate neighbors fast.',
          whyOptionsFail: [
            'Verified: sparse graphs ALWAYS demand `$O(V + E)` Adjacency Lists.',
            'Directed matrices just omit symmetry (`M[u][v]` vs `M[v][u]`).',
            'Adjacency lists store `(nbr, weight)` tuples easily.',
            'Matrix edge existence `M[u][v]` is `$O(1)`—its flaw is `$O(V^2)` RAM and `$O(V)` neighbor iteration.',
          ],
          interviewerFollowUp:
            'Wait: if we iterate neighbors frequently AND need `$O(1)` edge existence check `has_edge(u, v)`, how does `dict[str, set[str]]` combine both advantages?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Detecting Single-Node Failure / Articulation Points in Cluster Mesh',
        scenarioPrompt:
          'In an undirected mesh of data-center availability zones, you need to identify any **single link ("Bridge")** whose fiber cut splits the mesh into two disconnected islands. Does simply checking if `degree(u) == 1` find all bridges?',
        options: [
          'Yes—bridges only connect leaf nodes.',
          'No! A bridge can connect **two dense multi-node clusters** where BOTH endpoints have `degree = 10` (like a dumbbell `K10 --bridge-- K10`). Use **Tarjan’s Bridge-Finding DFS (`low[v] > disc[u]`)** in `$O(V + E)`!',
          'Run Union-Find once from node 0.',
          'Check if `V == E`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'An edge `(u, v)` is a bridge iff NO back-edge from `v`’s DFS subtree reaches `u` or any ancestor of `u` (`low[v] > disc[u]`). Degree-1 leaves are only trivial bridges; critical cross-cluster trunks often have high node degrees!',
          whyOptionsFail: [
            'Dumbbell graphs have degree-10 nodes on both sides of the single critical bridge!',
            'Verified: Tarjan’s `disc`/`low` DFS identifies every bridge and articulation point in single-pass `$O(V + E)`.',
            'Static Union-Find shows initial components, not whether removing 1 edge splits them.',
            'Cycle count doesn’t locate specific bridge edges.',
          ],
          interviewerFollowUp:
            'Contrast finding **Bridges** (`low[v] > disc[u]`) with finding **Articulation Points** (critical nodes where `low[v] >= disc[u]`, plus root `children >= 2`). Why `>` vs `>=`?',
        },
      },
    ],
  }),
];
