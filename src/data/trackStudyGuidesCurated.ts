import { SelfContainedStudyGuide } from './studyGuideGlossary';

export const TRACK_STUDY_GUIDES_CURATED: Record<string, SelfContainedStudyGuide> = {
  'leetcode-sql': {
    id: 'track-leetcode-sql',
    kind: 'track',
    badgeLabel: 'Curated Set 01 · Read Before Attempting (70 Problems)',
    title: 'LeetCode SQL Complete Study Plan — SQL 50 + Classic Database Mastery',
    subtitle: 'Everything needed to master LeetCode Easy, Medium, and Hard SQL interviews without external docs—clauses, NULL three-valued logic, joins, windows, and edge cases.',
    bigPicture: {
      summary:
        'LeetCode Database problems test exact relational semantics rather than syntax memorization: preserving zero-match entities with LEFT JOIN, protecting against 3-valued NULL traps in NOT IN, breaking ties cleanly with ROW_NUMBER/DENSE_RANK, and building moving frames over dates or sequential IDs.',
      whyItMatters:
        'The same SQL mechanics tested in SQL 50 and Classic Database problems directly drive warehouse analytics, funnel conversion rates, sessionization, and rolling 7-day SLA reporting in BigQuery, Snowflake, and Spark SQL.',
      coreMentalModel:
        'Read every SQL prompt in 4 checks: 1) Grain of output (one row per what?), 2) Filter timing (WHERE vs JOIN ... ON vs HAVING vs QUALIFY), 3) NULL/zero survival (LEFT JOIN + COALESCE + NULLIF), 4) Tie & frame boundaries (DENSE_RANK vs ROW_NUMBER, ROWS BETWEEN vs RANGE BETWEEN).',
    },
    glossaryTerms: [
      {
        term: 'Execution Order: FROM -> JOIN -> WHERE -> GROUP BY -> HAVING -> WINDOW -> SELECT -> ORDER BY',
        category: 'Query Engine Semantics',
        plainMeaning:
          'SQL does not execute top-to-bottom like Python. WHERE filters raw rows BEFORE grouping or window functions run; HAVING filters aggregated groups AFTER GROUP BY; window functions evaluate AFTER WHERE/GROUP BY.',
        howToUse:
          'Wrap window functions (like `ROW_NUMBER()` or `LAG()`) in a CTE (`WITH ranked AS (...)`) before filtering `WHERE rn = 1` in SQLite/Postgres.',
      },
      {
        term: 'Three-Valued Logic: NOT IN vs NOT EXISTS vs LEFT JOIN ... IS NULL',
        category: 'NULL Safety',
        plainMeaning:
          'In SQL, comparing `id != NULL` returns UNKNOWN (not TRUE). If a subquery in `WHERE id NOT IN (SELECT mgr_id FROM ...)` emits even ONE `NULL`, the entire `NOT IN` check returns 0 rows silently.',
        howToUse:
          'Always prefer `WHERE NOT EXISTS (SELECT 1 FROM ...)` or `LEFT JOIN ... WHERE right.key IS NULL` for anti-joins.',
      },
      {
        term: 'ROW_NUMBER() vs RANK() vs DENSE_RANK()',
        category: 'Window Ranking',
        plainMeaning:
          '`ROW_NUMBER()` assigns unique sequential numbers 1,2,3,4 even on ties. `RANK()` gives ties the same rank and skips gaps (1,1,3,4). `DENSE_RANK()` gives ties the same rank with ZERO gaps (1,1,2,3).',
        howToUse:
          'Use `DENSE_RANK()` for "Top 3 distinct salaries per department" (#185) and `ROW_NUMBER()` when picking a single deterministic winner.',
      },
      {
        term: 'ROWS BETWEEN vs RANGE BETWEEN (Rolling Frames)',
        category: 'Window Framing',
        plainMeaning:
          '`ROWS BETWEEN 6 PRECEDING AND CURRENT ROW` counts physical rows (breaks if dates are missing!). `RANGE BETWEEN` operates on logical value offsets or date intervals (`INTERVAL 6 DAY`).',
        howToUse:
          'In Restaurant Growth (#1321), aggregate daily totals FIRST in a CTE so each date has 1 row, or use a date-range join/window.',
      },
      {
        term: 'Integer Division & NULLIF(denom, 0)',
        category: 'Metric Precision',
        plainMeaning:
          'Dividing two integers `3 / 5` yields `0` in SQLite/Postgres! Dividing by zero errors out on empty cohorts.',
        howToUse:
          'Always write `ROUND(100.0 * numerator / NULLIF(denominator, 0), 2)` or `1.0 * count`.',
      },
      {
        term: 'Gaps & Islands (`id - ROW_NUMBER()` / `SUM() OVER`)',
        category: 'Sequence Pattern',
        plainMeaning:
          'Subtracting a dense `ROW_NUMBER()` from a consecutive integer or date produces a constant group key across uninterrupted runs (#180 Consecutive Numbers, #601 Human Traffic of Stadium).',
        howToUse:
          'For strictly consecutive rows matching a condition, compute `grp = id - ROW_NUMBER() OVER (ORDER BY id)` and `GROUP BY grp HAVING COUNT(*) >= 3`.',
      },
    ],
    stepByStep: {
      intro: 'Apply this 5-step execution checklist before writing SQL on any LeetCode Database problem:',
      steps: [
        {
          title: 'Lock the Output Grain & Zero-Row Cases',
          detail: 'Identify what 1 output row represents and whether entities with 0 events (e.g., customers with 0 orders, dates with 0 visits) must still appear via LEFT JOIN + COALESCE(..., 0).',
        },
        {
          title: 'Deduplicate or Pre-Aggregate Before Joining Fact Tables',
          detail: 'Never join two 1-to-many tables directly (fan-out multiplies sums). Aggregate each table to the target grain inside CTEs first.',
        },
        {
          title: 'Choose the Exact Window or Conditional Aggregation Pattern',
          detail: 'Use `AVG(CASE WHEN ... THEN 1.0 ELSE 0.0 END)` for ratios, `LAG/LEAD` for previous-day comparisons (#197, #550), and `DENSE_RANK` for top-N with ties.',
        },
        {
          title: 'Guard Ties, Empty Tables, and Type Casting',
          detail: 'Check single-row / empty edge cases (e.g., Second Highest Salary #176 must return a single `NULL` row via scalar subquery or `MAX(...)`, NOT 0 rows!).',
        },
        {
          title: 'Verify ORDER BY and Exact Column Aliases',
          detail: 'Match output column names, decimal rounding (`ROUND(..., 2)`), and tie-break ordering requested in the prompt.',
        },
      ],
      patternTitle: 'Universal Analytical SQL Blueprint (CTE + Window + Null-Safe Ratio)',
      patternCode: `WITH base AS (
  SELECT
    p.entity_id,
    COALESCE(SUM(e.valid_count), 0) AS valid_cnt,
    COUNT(e.event_id) AS total_cnt
  FROM dim_entities p
  LEFT JOIN fact_events e
    ON p.entity_id = e.entity_id
   AND e.status = 'COMPLETED'        -- right-table filter in ON!
  GROUP BY p.entity_id
),
ranked AS (
  SELECT
    *,
    ROUND(100.0 * valid_cnt / NULLIF(total_cnt, 0), 2) AS pct,
    DENSE_RANK() OVER (ORDER BY valid_cnt DESC) AS drnk
  FROM base
)
SELECT entity_id, valid_cnt, COALESCE(pct, 0.00) AS pct
FROM ranked
WHERE drnk <= 3
ORDER BY drnk, entity_id;`,
    },
    workedExample: {
      title: 'Preserving Zero-Match Customers & Tie-Safe Top Salaries (#183 + #185)',
      scenario: 'Find customers who never ordered AND top 2 distinct salaries per department without dropping ties.',
      inputLabel: 'Employees Input',
      inputTable: {
        columns: ['id', 'name', 'salary', 'dept'],
        rows: [
          ['1', 'Joe', '85000', 'IT'],
          ['2', 'Max', '90000', 'IT'],
          ['3', 'Randy', '85000', 'IT'],
          ['4', 'Will', '70000', 'IT'],
        ],
      },
      traceSteps: [
        'Partition by `dept` and order by `salary DESC` using `DENSE_RANK()`.',
        'Max (90k) gets rank 1; Joe (85k) and Randy (85k) BOTH get rank 2; Will (70k) gets rank 3.',
        'Filtering `WHERE drnk <= 2` returns Max, Joe, and Randy—preserving both 85k employees cleanly.',
      ],
      outputLabel: 'Expected Output',
      outputTable: {
        columns: ['dept', 'name', 'salary'],
        rows: [
          ['IT', 'Max', '90000'],
          ['IT', 'Joe', '85000'],
          ['IT', 'Randy', '85000'],
        ],
      },
      takeaway: 'Using `ROW_NUMBER()` here would wrongly drop Randy; using `RANK()` would still work for rank 2 but skips rank 2 if top-1 had ties. `DENSE_RANK()` is always right for "top K distinct values".',
    },
    edgeCases: [
      {
        caseTitle: 'Second Highest Salary (#176) Returning 0 Rows Instead of NULL',
        whyItBreaks: 'A bare `ORDER BY salary DESC LIMIT 1 OFFSET 1` returns an empty result set when the table has only 1 distinct salary.',
        exactRule: 'Wrap in `SELECT MAX(salary) AS SecondHighestSalary FROM Employee WHERE salary < (SELECT MAX(salary) FROM Employee)` or outer `SELECT (...)` scalar subquery.',
      },
      {
        caseTitle: 'Date Arithmetic Cross-Engine Traps (#197 Rising Temperature)',
        whyItBreaks: 'Naive `w1.id = w2.id + 1` or `recordDate - 1` breaks on unsorted rows or month boundaries (`2024-02-01` vs `2024-01-31`).',
        exactRule: 'Use `JULIANDAY(w1.recordDate) - JULIANDAY(w2.recordDate) = 1` in SQLite (or `DATE_SUB` / `INTERVAL 1 DAY` in Postgres/BigQuery).',
      },
      {
        caseTitle: 'Self-Join Without Row Deduplication (#550 / #602)',
        whyItBreaks: 'Joining `orders` to itself or `RequestAccepted` without consolidating requester+accepter drops bidirectional friend counts.',
        exactRule: 'Normalize pairs first with `UNION ALL` (`SELECT requester_id AS id ... UNION ALL SELECT accepter_id AS id ...`) before aggregating.',
      },
      {
        caseTitle: 'LEFT JOIN Filter Put in WHERE (#577 / #1581)',
        whyItBreaks: 'Writing `WHERE bonus < 1000` eliminates employees whose `LEFT JOIN` produced `bonus IS NULL`.',
        exactRule: 'Explicitly allow nulls `(b.bonus < 1000 OR b.bonus IS NULL)` or filter before joining.',
      },
    ],
  },

  'neetcode-sql': {
    id: 'track-neetcode-sql',
    kind: 'track',
    badgeLabel: 'Curated Set 02 · Read Before Attempting (40 Problems)',
    title: 'NeetCode SQL Complete Set — Structured Warehouse & Analytical Patterns',
    subtitle: '40 curated SQL interview patterns spanning SELECT/Filtering, Conditional Aggregation, Anti-Joins, CTEs, Dedup, Rolling Windows, Sessionization, Cohort Retention, SCD2 & Recursive Hierarchies.',
    bigPicture: {
      summary:
        'NeetCode SQL structures SQL mastery as reusable engineering building blocks rather than random trivia: once you master the 10 core SQL patterns (anti-join, pivot/conditional aggregation, window dedup, cumulative running sums, gaps & islands, 30-minute sessionization, cohort retention, SCD Type 2 point-in-time joins, and recursive CTEs), any production query becomes predictable.',
      whyItMatters:
        'Top data engineering loops combine LeetCode-style logic puzzles with real warehouse schemas (SCD2 temporal joins, session attribution, funnel drop-off, and late-arriving duplicates).',
      coreMentalModel:
        'Decompose complex SQL into clean single-purpose CTE stages: Stage 1 (Clean/Deduplicate) -> Stage 2 (Enrich/Temporal Join) -> Stage 3 (Window/Aggregate) -> Stage 4 (Final Rank/Filter).',
    },
    glossaryTerms: [
      {
        term: 'Conditional Aggregation (`SUM(CASE WHEN ... END)`)',
        category: 'Pivoting & Funnels',
        plainMeaning:
          'Computes multiple segmented metrics (e.g. mobile vs web revenue, funnel step conversions) in ONE single table scan instead of joining separate filtered subqueries.',
        howToUse:
          'Place the condition inside `COUNT(CASE WHEN cond THEN 1 END)` or `AVG(CASE WHEN cond THEN 1.0 ELSE 0.0 END)`.',
      },
      {
        term: 'Sessionization (`LAG` + Cumulative `SUM` of Session Flags)',
        category: 'Event Streams',
        plainMeaning:
          'Splits raw user click streams into sessions whenever the gap between consecutive events exceeds a threshold (e.g., 30 minutes).',
        howToUse:
          'Step 1: `is_new = CASE WHEN gap_min > 30 OR prev_ts IS NULL THEN 1 ELSE 0 END`. Step 2: `SUM(is_new) OVER (PARTITION BY user_id ORDER BY ts)` generates `session_id`.',
      },
      {
        term: 'Cohort Retention Matrix',
        category: 'Product Analytics',
        plainMeaning:
          'Assigns every user to their first signup/activity cohort date (`MIN(event_date) OVER (PARTITION BY user_id)`), then computes active % at Day +1, +7, +30.',
        howToUse:
          'Keep `COUNT(DISTINCT user_id)` divided by cohort Day-0 size using `FIRST_VALUE` or a self-join to Day-0.',
      },
      {
        term: 'Recursive CTE (`WITH RECURSIVE`)',
        category: 'Hierarchies & Date Spines',
        plainMeaning:
          'Iteratively expands an anchor row (e.g., CEO or start_date) by joining back to itself until hitting a base termination condition (org charts, missing calendar date spines).',
        howToUse:
          'Always cap recursion depth (`WHERE depth < 100` or `dt < end_date`) so cyclic data cannot loop infinitely.',
      },
      {
        term: 'SCD Type 2 Point-in-Time (`AS OF`) Join',
        category: 'Dimensional Modeling',
        plainMeaning:
          'Joins each fact event timestamp inside the historical `[effective_from, effective_to]` interval of a slowly changing dimension without leaking future attributes.',
        howToUse:
          'Join `ON f.key = d.key AND f.event_ts >= d.effective_from AND f.event_ts < d.effective_to` (or `<=` depending on inclusive closed bounds).',
      },
    ],
    stepByStep: {
      intro: 'Follow this 4-stage pipeline design when solving NeetCode SQL scenarios:',
      steps: [
        {
          title: 'Stage 1 — Normalize & Deduplicate Raw Input',
          detail: 'Strip duplicates with `ROW_NUMBER() OVER (PARTITION BY natural_key ORDER BY updated_at DESC)` and filter invalid/cancelled status flags early.',
        },
        {
          title: 'Stage 2 — Build Temporal / Anti-Join Links Safely',
          detail: 'Use `NOT EXISTS` for exclusions and half-open `[from, to)` or closed `[from, to]` predicates for SCD2 lookups.',
        },
        {
          title: 'Stage 3 — Compute Window State (`LAG`, `LEAD`, Running Totals)',
          detail: 'Always specify explicit `PARTITION BY` and deterministic `ORDER BY ... , id` tie-breakers inside `OVER (...)`.',
        },
        {
          title: 'Stage 4 — Format Null-Safe Outputs',
          detail: 'Wrap zeros with `COALESCE` and ratios with `NULLIF(denom, 0)` before final `ORDER BY`.',
        },
      ],
      patternTitle: '30-Minute Sessionization & Retention Pattern',
      patternCode: `WITH lagged AS (
  SELECT
    user_id,
    event_ts,
    LAG(event_ts) OVER (PARTITION BY user_id ORDER BY event_ts) AS prev_ts
  FROM user_events
),
flagged AS (
  SELECT
    user_id,
    event_ts,
    CASE
      WHEN prev_ts IS NULL
        OR (JULIANDAY(event_ts) - JULIANDAY(prev_ts)) * 1440.0 > 30 THEN 1
      ELSE 0
    END AS new_sess
  FROM lagged
)
SELECT
  user_id,
  SUM(new_sess) OVER (PARTITION BY user_id ORDER BY event_ts) AS session_num,
  MIN(event_ts) AS session_start,
  MAX(event_ts) AS session_end,
  COUNT(*) AS events_in_session
FROM flagged
GROUP BY user_id, session_num;`,
    },
    workedExample: {
      title: 'Sessionizing User Clicks With 30-Minute Inactivity Timeout',
      scenario: 'Group events for user u1 arriving at 10:00, 10:12, and 10:55 into sessions.',
      inputLabel: 'Raw Click Stream',
      inputTable: {
        columns: ['user_id', 'event_ts'],
        rows: [
          ['u1', '10:00'],
          ['u1', '10:12'],
          ['u1', '10:55'],
        ],
      },
      traceSteps: [
        '10:00 has `prev_ts = NULL` -> `new_sess = 1`. Running `SUM` = Session 1.',
        '10:12 gap is 12 min (<= 30) -> `new_sess = 0`. Running `SUM` = Session 1.',
        '10:55 gap is 43 min (> 30) -> `new_sess = 1`. Running `SUM` = Session 2.',
      ],
      outputLabel: 'Sessionized Output',
      outputTable: {
        columns: ['user_id', 'session_num', 'event_count'],
        rows: [
          ['u1', '1', '2'],
          ['u1', '2', '1'],
        ],
      },
      takeaway: 'Using a running `SUM(new_sess) OVER (...)` turns variable-gap event timestamps into crisp monotonic session IDs in a single window pass.',
    },
    edgeCases: [
      {
        caseTitle: 'Same-Timestamp Events Breaking Window Determinism',
        whyItBreaks: 'Two events with equal `event_ts` produce unpredictable `LAG` ordering across warehouse partitions.',
        exactRule: 'Always include a tie-breaker in window ordering: `ORDER BY event_ts, event_id`.',
      },
      {
        caseTitle: 'Sparse Date Gaps in Running Totals / Moving Averages',
        whyItBreaks: '`ROWS BETWEEN 6 PRECEDING AND CURRENT ROW` averages across 7 existing rows (which might span 30 calendar days!) if days have zero sales.',
        exactRule: 'Generate a continuous date spine CTE first and `LEFT JOIN` aggregated daily facts onto it.',
      },
      {
        caseTitle: 'SCD2 End-Date Boundary Double Counting',
        whyItBreaks: 'Using `BETWEEN effective_from AND effective_to` when `effective_to` equals the next version’s `effective_from` duplicates orders on transition timestamps.',
        exactRule: 'Store open/closed boundaries consistently (`>= effective_from AND < effective_to`, with active rows ending at `9999-12-31`).',
      },
      {
        caseTitle: 'Recursive CTE Infinite Loop on Dirty Parent Pointers',
        whyItBreaks: 'A cycle (`A -> B -> A`) in employee/category hierarchies causes recursive queries to hang until max-recursion timeout.',
        exactRule: 'Include an explicit depth guard (`depth < 50`) or track visited path strings.',
      },
    ],
  },

  leetneet: {
    id: 'track-leetneet',
    kind: 'track',
    badgeLabel: 'Curated Set 03 · Read Before Attempting (Blind 75 ∩ NeetCode 75)',
    title: 'LeetNeet — Shared Blind 75 & NeetCode 75 Core Algorithms',
    subtitle: 'Every overlapping problem present in BOTH Blind 75 and NeetCode 75, complete with all canonical titles, aliases, alternate interview wordings, and Python pattern blueprints.',
    bigPicture: {
      summary:
        'LeetNeet isolates the exact high-leverage intersection shared by both Blind 75 and NeetCode 75—covering Hash Maps, Two Pointers, Sliding Windows, Balanced Stacks, Rotated Binary Search, Linked Lists, Trees & BSTs, Tries, Streaming Heaps, Backtracking, Graph BFS/DFS & Kahn’s Topo Sort, 1D/2D DP, Greedy, Intervals, and Bit Manipulation.',
      whyItMatters:
        'Because every problem here appears in both gold-standard interview lists, mastering this shared core gives maximum pattern coverage per study hour, while displaying every alternate name ensures you immediately recognize the problem regardless of how an interviewer titles or rewords it.',
      coreMentalModel:
        'Map every prompt to one of ~15 core invariants (Hash Complement, Expand/Shrink Window, Fast/Slow Pointers, Return Gain vs Global Best, Kahn’s In-Degree, Rolling 1-D DP, Interval Sort-by-Start) and memorize the edge-case traps rather than line-by-line code.',
    },
    glossaryTerms: [
      {
        term: 'O(N) Hash Lookup vs O(N log N) Sort + Two Pointers',
        category: 'Pattern Selection',
        plainMeaning:
          'When an unsorted array asks for pairs/subarrays/sequences in O(N), trade O(N) space for a dict/set. When sorting is allowed or input is already sorted, Two Pointers drops space to O(1).',
        howToUse:
          'Use Hash Set for Contains Duplicate & Longest Consecutive Sequence; use Sort + Two Pointers for 3Sum & Merge Intervals.',
      },
      {
        term: 'Variable vs Fixed Sliding Window',
        category: 'Subarray / Substring Pattern',
        plainMeaning:
          'Right pointer always expands window state; Left pointer shrinks with a `while` loop until the constraint (e.g., `<= k` replacements or zero duplicate chars) holds again.',
        howToUse:
          'Use `while have == required:` for minimum-length windows (#76 Minimum Window Substring) and shrink-on-violation for longest windows (#3, #424).',
      },
      {
        term: 'Tree DFS Return Value vs Global Best / Bound Propagation',
        category: 'Trees & Recursion',
        plainMeaning:
          'Downward BST validation (#98) passes `(low, high)` bounds down parameters, whereas subtree/depth problems return single-branch heights or booleans upward.',
        howToUse:
          'Avoid checking only `node.left.val < node.val`; propagate strict `(low, high)` bounds across every subtree call.',
      },
      {
        term: 'Kahn’s Topological Sort vs Graph Traversal',
        category: 'Graph Algorithms',
        plainMeaning:
          'Use Kahn’s BFS (`indeg == 0`) on directed prerequisite DAGs (#207 Course Schedule) and multi-source/flood-fill BFS/DFS on matrices & undirected graphs (#200, #133, #417).',
        howToUse:
          'Mark grid cells visited upon enqueue in BFS so neighbors are never pushed twice.',
      },
      {
        term: 'All Titles & Alternate Interview Prompt Wordings',
        category: 'Problem Recognition',
        plainMeaning:
          'Interviewers frequently rename classic problems (e.g., "Hamming Weight" instead of "Number of 1 Bits", or "Kadane’s Algorithm" instead of "Maximum Subarray").',
        howToUse:
          'Review each question’s "Also Known As" list and alternative phrasings in the Study Session so renamed prompts trigger instant pattern recall.',
      },
    ],
    stepByStep: {
      intro: 'Execute this 5-step interview loop on every LeetNeet problem:',
      steps: [
        {
          title: 'Clarify Input Bounds & Edge Cases First',
          detail: 'Confirm empty `[]` / `None`, negative integers, duplicate values, graph disconnectedness, and sorted vs unsorted assumptions.',
        },
        {
          title: 'Name the Brute Force & State Its Big-O Bottleneck',
          detail: 'Briefly state why nested loops (`O(N^2)`) or naive recursion (`O(2^N)`) are slow before writing code.',
        },
        {
          title: 'Select the Matching Pattern & Target Complexity',
          detail: 'State your invariant cleanly (e.g., "Two Pointers moving shorter wall inward in O(N) time, O(1) space").',
        },
        {
          title: 'Write Clean Python With Guard Rails',
          detail: 'Use `collections.deque`, `collections.Counter`, `heapq`, and `bisect` idioms; beware shallow list copies (`path[:]`) in backtracking.',
        },
        {
          title: 'Dry-Run a Small + Edge Test Case Line-by-Line',
          detail: 'Trace `[3, 3], target=6`, single-node trees/arrays (`[5]`), and empty strings before running tests.',
        },
      ],
      patternTitle: 'High-Frequency LeetNeet Core Invariants',
      patternCode: `# 1. Sliding Window (Min/Max Span)
left = best = 0
for right, val in enumerate(nums):
    # expand state(val)
    while window_violates_invariant():
        # shrink state(nums[left])
        left += 1
    best = max(best, right - left + 1)

# 2. Kahn's DAG Topological Sort
q = deque(u for u in range(n) if indeg[u] == 0)
while q:
    u = q.popleft()
    for v in adj[u]:
        indeg[v] -= 1
        if indeg[v] == 0:
            q.append(v)`,
    },
    workedExample: {
      title: 'Two Sum (#1) vs Longest Consecutive Sequence (#128) — Hash Invariants',
      scenario: 'Trace why checking `target - x` BEFORE inserting `x` prevents self-pairing on `[3, 3], target = 6`.',
      inputLabel: 'Input Array',
      inputText: `nums = [3, 3], target = 6`,
      traceSteps: [
        'Index 0 (`x = 3`): `6 - 3 = 3` is NOT in `seen = {}`. Insert `seen[3] = 0`.',
        'Index 1 (`x = 3`): `6 - 3 = 3` IS in `seen` at index 0 -> immediately return `[0, 1]`!',
        'No risk of returning `[0, 0]` because lookup happens prior to insertion.',
      ],
      outputLabel: 'Optimal Output',
      outputText: `[0, 1]`,
      takeaway: 'Order of operations inside hash-map loops (check complement first, insert current element second) eliminates duplicate-index bugs.',
    },
    edgeCases: [
      {
        caseTitle: 'Mutating Shared Reference Lists in Backtracking (`res.append(path)`)',
        whyItBreaks: 'Appending `path` without copying causes every element in `res` to become `[]` once backtracking pops `path` empty.',
        exactRule: 'Always append a snapshot copy `res.append(path[:])` or `list(path)`.',
      },
      {
        caseTitle: 'Circular Array Slices on Single-Element Input (#213 House Robber II)',
        whyItBreaks: 'Evaluating `max(rob(nums[:-1]), rob(nums[1:]))` on `[5]` yields `max(0, 0) == 0`.',
        exactRule: 'Explicitly return `nums[0]` when `len(nums) == 1`.',
      },
      {
        caseTitle: 'Stale Window Indices in Longest Substring (#3)',
        whyItBreaks: 'Jumping `left = last_seen[ch] + 1` without `last_seen[ch] >= left` moves `left` backward into earlier duplicates.',
        exactRule: 'Always guard with `if ch in last_seen and last_seen[ch] >= left:`.',
      },
      {
        caseTitle: 'Length-1 Binary Search Pivot Check (#33 Rotated Array)',
        whyItBreaks: 'Writing `nums[l] < nums[mid]` misclassifies 2-element slices where `l == mid`.',
        exactRule: 'Always use `nums[l] <= nums[mid]` when deciding if the left half is sorted.',
      },
    ],
  },
};
