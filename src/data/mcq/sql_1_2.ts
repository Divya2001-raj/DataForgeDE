import { McqSet } from '../../types/platform';
import { buildMcqSet } from './helpers';

export const SQL_SETS_1_2: McqSet[] = [
  buildMcqSet({
    id: 'mcq-sql-01',
    setNumber: 1,
    trackId: 'sql',
    trackSetIndex: 1,
    title: 'Window Frames, QUALIFY & Sessionization Traps',
    focusSummary: 'ROWS vs RANGE frames, LAST_VALUE default framing, gaps-and-islands sessionization, and BigQuery QUALIFY evaluation order.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Gives you a plain-English mental model of SQL window execution and defines core terms before you touch code or interview scenarios.',
        explanation:
          'Analytical SQL interviews test whether you know what happens row-by-row inside a window partition. Unlike GROUP BY, which collapses rows, window functions keep every input row and compute metrics across a sliding window frame. The biggest production bugs happen when engineers confuse physical row frames (ROWS) with logical value frames (RANGE), or forget SQL logical query evaluation order.',
        keyTerms: [
          {
            term: 'Window Frame',
            definition: 'The subset of rows inside a partition that a window function reads for the current row (for example, the 6 previous rows or the last 7 days).',
          },
          {
            term: 'ROWS vs RANGE',
            definition: 'ROWS counts an exact number of physical rows before/after the current row; RANGE includes all rows whose ORDER BY value falls within a numeric or interval offset, grouping ties together.',
          },
          {
            term: 'QUALIFY Clause',
            definition: 'A SQL filter evaluated after window functions finish computing, letting you keep e.g. ROW_NUMBER() = 1 without wrapping the query in an extra CTE.',
          },
          {
            term: 'Gaps & Islands (Sessionization)',
            definition: 'A pattern that groups consecutive events into sessions by checking when the time gap from LAG() exceeds a threshold (e.g., 30 minutes) and taking a running SUM() of session-start flags.',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Shows raw input rows transforming step by step into expected output so you can verify frame boundaries on real data.',
        title: '7-Day Rolling Revenue with Sparse Dates (ROWS vs RANGE)',
        input: 'daily_rev(dt, rev): (2026-01-01, 100), (2026-01-03, 50), (2026-01-10, 200)',
        transformation:
          'Using ROWS BETWEEN 6 PRECEDING AND CURRENT ROW on 2026-01-10 sums all 3 rows (= 350) because there are fewer than 7 rows, ignoring the 7-day calendar gap. Converting dt to UNIX_DATE(dt) and using RANGE BETWEEN 6 PRECEDING AND CURRENT ROW checks calendar days [2026-01-04..2026-01-10] and returns 200.',
        output: '2026-01-01 -> 100 | 2026-01-03 -> 150 | 2026-01-10 -> 200 (correct 7-calendar-day window)',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Lists concrete production steps so you write bug-free analytical SQL on the first try.',
        steps: [
          {
            stepTitle: 'Step 1: Anchor Logical Evaluation Order',
            detail: 'Remember: FROM/JOIN -> WHERE -> GROUP BY -> HAVING -> WINDOW FUNCTIONS -> QUALIFY -> SELECT -> ORDER BY -> LIMIT. Never filter a window alias inside WHERE.',
          },
          {
            stepTitle: 'Step 2: Explicitly Declare Frame Clauses on LAST_VALUE & Moving Aggregates',
            detail: 'Default SQL frames with ORDER BY stop at CURRENT ROW (RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW). Always write ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING when you need partition-wide LAST_VALUE.',
            keyTerms: [
              {
                term: 'UNBOUNDED FOLLOWING',
                definition: 'Extends the window frame all the way to the very last row of the current partition.',
              },
            ],
          },
          {
            stepTitle: 'Step 3: Use UNIX_DATE / UNIX_SECONDS for Sparse Time RANGE Frames',
            detail: 'Convert DATE or TIMESTAMP into integer days/seconds in ORDER BY before applying RANGE BETWEEN 6 PRECEDING AND CURRENT ROW so missing calendar dates do not corrupt rolling metrics.',
          },
          {
            stepTitle: 'Step 4: Break Ties Deterministically Before Dedup or Running Totals',
            detail: 'Always include a unique tiebreaker (e.g. event_id) in ORDER BY when running ROW_NUMBER() or SUM() OVER (ORDER BY ...) unless tie-grouping via RANGE is intentional.',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Gives you an interview checklist for clarifying assumptions, choosing the optimal query, and dodging classic traps.',
        clarifyingChecks: [
          'Can timestamps have duplicate ties or missing calendar days?',
          'Should NULL metrics be ignored (AVG skips NULLs) or treated as zero?',
          'Are we ranking with ties skipped (RANK), continuous (DENSE_RANK), or strictly 1 winner (ROW_NUMBER)?',
        ],
        baselineToOptimal:
          'Baseline uses self-joins or correlated subqueries (O(N^2) work across partitions). Optimal uses a single-pass Window Function + QUALIFY in BigQuery/Snowflake, avoiding extra CTE materialization and self-join shuffles.',
        commonTraps: [
          'Forgetting LAST_VALUE stops at CURRENT ROW unless UNBOUNDED FOLLOWING is specified.',
          'Using ROWS BETWEEN 6 PRECEDING on sparse daily data instead of calendar-day RANGE.',
          'Wrapping a non-deterministic ORDER BY in ROW_NUMBER() and seeing flaky test outputs across runs.',
        ],
      },
    },
    items: [
      {
        difficulty: 'Medium',
        conceptTag: 'LAST_VALUE Default Frame',
        scenarioPrompt:
          'Your analytics team reports that `latest_status` equals the current row status on every row instead of the final status of each order. Why does this BigQuery query fail?',
        codeLanguage: 'sql',
        codeSnippet: `SELECT
  order_id,
  updated_at,
  status,
  LAST_VALUE(status) OVER (
    PARTITION BY order_id
    ORDER BY updated_at
  ) AS latest_status
FROM order_events;`,
        options: [
          'When ORDER BY is present, the default window frame is RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW, so LAST_VALUE never sees rows after CURRENT ROW.',
          'LAST_VALUE requires QUALIFY instead of SELECT in BigQuery Standard SQL.',
          'PARTITION BY order_id sorts rows descending by default, placing the oldest status last.',
          'LAST_VALUE ignores STRING columns unless IGNORE NULLS is explicitly passed.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'In ANSI SQL and BigQuery, adding ORDER BY without an explicit frame defaults to RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW. Thus LAST_VALUE only inspects rows up to the current row (returning the current row or tie). Adding ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING fixes it.',
          whyOptionsFail: [
            'Verified: adding ORDER BY restricts the default frame end to CURRENT ROW, hiding subsequent partition rows.',
            'QUALIFY filters window results; it is not required to compute LAST_VALUE in SELECT.',
            'PARTITION BY does not impose descending order; ORDER BY defaults to ASC.',
            'IGNORE NULLS is optional and unrelated to why subsequent non-null statuses are invisible.',
          ],
          interviewerFollowUp:
            'How would you rewrite this using FIRST_VALUE with DESC ordering, and which performs better on skewed partitions?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'ROWS vs RANGE Sparse Dates',
        scenarioPrompt:
          'You compute a 7-day rolling revenue sum per merchant, but merchants with zero sales on 4 days of the week get 11 calendar days summed into their "7-day" metric. Which query change fixes the calendar window?',
        codeLanguage: 'sql',
        codeSnippet: `SUM(revenue) OVER (
  PARTITION BY merchant_id
  ORDER BY sale_date
  ROWS BETWEEN 6 PRECEDING AND CURRENT ROW
)`,
        options: [
          'Keep ROWS BETWEEN 6 PRECEDING AND CURRENT ROW and add IGNORE NULLS.',
          'Replace ORDER BY sale_date with ORDER BY UNIX_DATE(sale_date) and use RANGE BETWEEN 6 PRECEDING AND CURRENT ROW.',
          'Change ROWS BETWEEN 6 PRECEDING to ROWS BETWEEN 7 PRECEDING.',
          'Move SUM(revenue) into a HAVING clause grouped by merchant_id.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'ROWS counts physical rows, so missing dates stretch the window backward across weeks. Ordering by integer days UNIX_DATE(sale_date) with RANGE BETWEEN 6 PRECEDING AND CURRENT ROW enforces an exact [D-6, D] calendar interval regardless of missing days.',
          whyOptionsFail: [
            'IGNORE NULLS is invalid syntax for SUM and still counts physical rows.',
            'Verified: integer day offset + RANGE computes true 7-calendar-day bounds.',
            '7 PRECEDING still counts 8 physical rows rather than calendar days.',
            'HAVING collapses daily granularity and cannot emit per-day rolling windows.',
          ],
          interviewerFollowUp:
            'What happens if a merchant has two rows on the same sale_date when using RANGE vs ROWS?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'QUALIFY Evaluation Order',
        scenarioPrompt:
          'A junior engineer asks why filtering `rn = 1` in the `WHERE` clause raises an unrecognized column error in BigQuery. What is the clean, single-query fix?',
        codeLanguage: 'sql',
        codeSnippet: `SELECT user_id, event_ts,
  ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY event_ts DESC) AS rn
FROM clickstream
WHERE rn = 1;`,
        options: [
          'Move `rn = 1` into a `HAVING` clause right after `WHERE`.',
          'Wrap `ROW_NUMBER()` inside `COALESCE(rn, 1)` inside `WHERE`.',
          'Replace `WHERE rn = 1` with `QUALIFY ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY event_ts DESC) = 1` (or `QUALIFY rn = 1`).',
          'Add `GROUP BY user_id, event_ts` before `WHERE rn = 1`.',
        ],
        correctIndex: 2,
        debrief: {
          whyCorrectWorks:
            'WHERE is evaluated before window functions. QUALIFY is specifically designed to filter rows after window functions execute, eliminating a subquery/CTE.',
          whyOptionsFail: [
            'HAVING runs after GROUP BY and before window functions, so it also fails.',
            'COALESCE cannot reference a SELECT window alias in WHERE.',
            'Verified: QUALIFY runs immediately after window computation.',
            'GROUP BY runs before window functions and still cannot reference rn in WHERE.',
          ],
          interviewerFollowUp:
            'Does QUALIFY reduce bytes scanned from storage compared to a CTE + WHERE rn = 1?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Gaps & Islands Sessionization',
        scenarioPrompt:
          'You must assign a `session_id` to user click events whenever the gap from the user’s previous click exceeds 30 minutes. Which SQL expression produces the monotonic `session_id` per user?',
        options: [
          'Use `DENSE_RANK() OVER (PARTITION BY user_id ORDER BY TIMESTAMP_TRUNC(event_ts, MINUTE))`.',
          'Compute `is_new = CASE WHEN TIMESTAMP_DIFF(event_ts, LAG(event_ts) OVER w, MINUTE) > 30 OR LAG(event_ts) OVER w IS NULL THEN 1 ELSE 0 END`, then take `SUM(is_new) OVER (PARTITION BY user_id ORDER BY event_ts)`.',
          'Group by `FARM_FINGERPRINT(CAST(TIMESTAMP_TRUNC(event_ts, HOUR) AS STRING))`.',
          'Take `COUNT(*) OVER (PARTITION BY user_id ORDER BY event_ts RANGE BETWEEN 1800 PRECEDING AND CURRENT ROW)`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Flagging each gap > 30 minutes (plus the user’s very first NULL LAG row) as 1 and taking a cumulative SUM() increments the counter strictly at session boundaries, keeping every contiguous chain of clicks < 30m apart in the same session.',
          whyOptionsFail: [
            'Truncating to minutes fails to detect continuous chains of 20-minute clicks spanning hours.',
            'Verified: LAG gap detection + cumulative SUM(flag) is the canonical single-pass sessionizer.',
            'Fixed hourly buckets split a single active session at :59 -> :01.',
            'A sliding 1800s COUNT(*) counts neighbors in a window rather than emitting persistent session IDs.',
          ],
          interviewerFollowUp:
            'What breaks if two clicks from the same user share the exact same microsecond `event_ts` without a tiebreaker in `ORDER BY`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'RANK vs DENSE_RANK vs ROW_NUMBER',
        scenarioPrompt:
          'Finance asks for the top 3 highest-paid salaries per department—if two engineers tie for #2, both must be included AND the next highest paid must count as #3 (not #4). Which function fits?',
        options: [
          'ROW_NUMBER() OVER (PARTITION BY dept ORDER BY salary DESC) <= 3',
          'RANK() OVER (PARTITION BY dept ORDER BY salary DESC) <= 3',
          'DENSE_RANK() OVER (PARTITION BY dept ORDER BY salary DESC) <= 3',
          'NTILE(3) OVER (PARTITION BY dept ORDER BY salary DESC) = 1',
        ],
        correctIndex: 2,
        debrief: {
          whyCorrectWorks:
            'DENSE_RANK assigns 1, 2, 2, 3 without skipping numbers after ties, satisfying "both included AND next counts as #3".',
          whyOptionsFail: [
            'ROW_NUMBER arbitrarily drops one of the tied #2 salaries if filtering <= 3.',
            'RANK assigns 1, 2, 2, 4, skipping #3 so the third distinct salary is excluded.',
            'Verified: DENSE_RANK preserves consecutive rank integers across ties.',
            'NTILE splits the department into 3 equal-sized buckets by row count, not top 3 salary tiers.',
          ],
          interviewerFollowUp:
            'What if Finance wants at most 3 rows total per department even when ties occur—how do you break ties deterministically?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'RANGE Duplicate Ties Sum',
        scenarioPrompt:
          'Your running total query omits a `ROWS` frame clause on a table where two transactions for `user_id = 42` happen at the exact same timestamp `10:00:00`. What does `SUM(amt) OVER (PARTITION BY user_id ORDER BY ts)` return on those two rows?',
        codeLanguage: 'sql',
        codeSnippet: `-- Rows for user 42:
-- (10:00:00, amt=10), (10:00:00, amt=25)`,
        options: [
          '10 on the first row and 35 on the second row.',
          '35 on both rows because default ORDER BY framing is RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW, treating equal ts values as peers.',
          'NULL on the second row due to non-unique ORDER BY keys.',
          'BigQuery throws a runtime ambiguity error when ORDER BY has duplicate keys.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Without an explicit frame, ORDER BY defaults to RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW. RANGE includes all peer rows with identical ORDER BY values, so both rows see 10 + 25 = 35.',
          whyOptionsFail: [
            '10 then 35 only happens with ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW.',
            'Verified: RANGE treats equal ORDER BY keys as peers inside CURRENT ROW.',
            'Window SUM never returns NULL just because keys tie.',
            'SQL allows duplicate ORDER BY keys in windows; it resolves via peer grouping.',
          ],
          interviewerFollowUp:
            'Why is this peer-grouping behavior dangerous in financial ledger balances, and how do you make it deterministic?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Consecutive Streaks Island',
        scenarioPrompt:
          'You need to find all ETL jobs that had 3 or more consecutive FAILED daily runs (ignoring SKIPPED days? No—strictly consecutive calendar days). Which approach detects unbroken daily failure streaks cleanly?',
        options: [
          'Filter `status = "FAILED"`, assign `rn = ROW_NUMBER() OVER (PARTITION BY job_id ORDER BY run_date)`, and group by `job_id, DATE_SUB(run_date, INTERVAL rn DAY)` having `COUNT(*) >= 3`.',
          'Use `COUNT(*) OVER (PARTITION BY job_id ORDER BY run_date) >= 3` on `status = "FAILED"`.',
          'Self-join `runs` to itself twice on `r1.job_id = r2.job_id` without date predicates.',
          'Use `LAG(status, 3)` and check if `LAG(status, 3) = "FAILED"`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Subtracting the row number (in days) from consecutive calendar dates yields an invariant anchor date for every uninterrupted run of dates. Grouping by `(job_id, anchor_date)` isolates exact consecutive islands.',
          whyOptionsFail: [
            'Verified: `run_date - ROW_NUMBER()` produces a constant island key for consecutive calendar dates.',
            'Cumulative COUNT(*) counts total failures across the whole history, not consecutive runs.',
            'Self-joining without exact +1/+2 day predicates creates a Cartesian explosion per job.',
            'Checking only LAG(..., 3) misses gaps in between (e.g., FAILED, PASSED, PASSED, FAILED).',
          ],
          interviewerFollowUp:
            'If a job can run multiple times on the same `run_date`, what happens to `DATE_SUB(run_date, INTERVAL rn DAY)` unless you deduplicate to 1 row per `(job_id, run_date)` first?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'LEAD/LAG Null & Default Handling',
        scenarioPrompt:
          'You are computing time-to-next-purchase with `LEAD(order_ts) OVER (PARTITION BY cust_id ORDER BY order_ts)`. Why did adding `IGNORE NULLS` break your BigQuery query, or how should missing next orders be handled?',
        options: [
          'LEAD supports `IGNORE NULLS` in BigQuery, but if you want the last order to show `"NO_NEXT_ORDER"` or a fallback timestamp, pass the 3rd argument: `LEAD(order_ts, 1, TIMESTAMP "9999-12-31")`.',
          'LEAD only works with numeric columns and throws on TIMESTAMP.',
          'LAG looks forward and LEAD looks backward, so the timestamps are reversed.',
          'Passing a default value as the 3rd argument to LEAD requires `RESPECT NULLS` to be omitted, or else BigQuery rejects mixed types.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'LEAD(expr, offset, default_expr) accepts an offset (1) and a type-compatible fallback value for the final row of each partition, avoiding COALESCE boilerplate.',
          whyOptionsFail: [
            'Verified: LEAD(col, 1, fallback) cleanly supplies a default when no subsequent row exists.',
            'LEAD works on any data type including TIMESTAMP, STRING, and STRUCT.',
            'LAG looks backward; LEAD looks forward.',
            'BigQuery allows IGNORE NULLS alongside the 3rd default argument as long as types match.',
          ],
          interviewerFollowUp:
            'When computing SCD Type 2 `valid_to` timestamps with LEAD, why must you subtract 1 microsecond or use half-open intervals `[valid_from, valid_to)`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'PERCENTILE_CONT vs NTILE',
        scenarioPrompt:
          'An SLA dashboard requires exact p95 query latency per warehouse region alongside each query row. A colleague used `NTILE(100)` and filtered `bucket = 95`. Why did p95 deviate wildly on regions with only 12 queries?',
        options: [
          'NTILE(100) on 12 rows assigns buckets 1..12 so bucket 95 returns 0 rows—switching to NTILE(12) and filtering bucket 11 fixes p95.',
          'NTILE sorts strings alphabetically instead of numerically.',
          'PERCENTILE_CONT(latency_ms, 0.95) OVER (PARTITION BY region) works ONLY when partitions exceed 100 rows.',
          'NTILE(100) emits no bucket 95 when N < 100, whereas PERCENTILE_CONT(latency_ms, 0.95) OVER (PARTITION BY region) computes the exact interpolated 95th percentile even for N = 12.',
        ],
        correctIndex: 3,
        debrief: {
          whyCorrectWorks:
            'NTILE(100) distributes N rows across buckets 1..min(N,100), so N=12 only creates buckets 1..12 (no bucket 95!). PERCENTILE_CONT(x, 0.95) computes the true linear-interpolated 95th percentile regardless of N.',
          whyOptionsFail: [
            'NTILE(12) bucket 11/12 still gives coarse bucket boundaries (~92nd/100th rank) rather than interpolated p95.',
            'NTILE sorts by whatever ORDER BY expression you provide.',
            'PERCENTILE_CONT interpolates linearly for ANY partition size (even N < 100).',
            'Verified: NTILE(100) fails for N < 100 while PERCENTILE_CONT interpolates p95 accurately.',
          ],
          interviewerFollowUp:
            'When a region has 500M rows, why would you replace exact `PERCENTILE_CONT` with `APPROX_QUANTILES(latency_ms, 100)[OFFSET(95)]`?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Window Aggregation Over NULLs',
        scenarioPrompt:
          'A sensor emits `NULL` during heartbeats and numeric readings during measurements. You compute a 5-reading moving average using `AVG(val) OVER (PARTITION BY sensor_id ORDER BY ts ROWS BETWEEN 4 PRECEDING AND CURRENT ROW)`. What does BigQuery compute if 3 of those 5 rows are `NULL`?',
        options: [
          'It divides the sum of the 2 non-null readings by 5 (treating NULLs as 0).',
          'It returns NULL for the entire 5-row window because SQL NULLs propagate in AVG.',
          'It divides the sum of the 2 non-null readings by 2; if you need the average of the last 5 *non-null* measurements, you must filter NULLs before windowing or use LAST_VALUE(... IGNORE NULLS) patterns.',
          'It raises a division-by-zero exception when all 5 rows are NULL.',
        ],
        correctIndex: 2,
        debrief: {
          whyCorrectWorks:
            'SQL aggregate/window AVG ignores NULLs in both numerator and denominator (sum / 2). However, ROWS BETWEEN 4 PRECEDING still only looks back 4 physical rows—so if 3 were heartbeats, you only averaged 2 measurements rather than the last 5 real measurements.',
          whyOptionsFail: [
            'AVG never treats NULLs as 0; you would need AVG(COALESCE(val, 0)) for that.',
            'NULL propagation applies to arithmetic (`1 + NULL`), not AVG/SUM aggregates.',
            'Verified: AVG divides by non-null count (2), and physical ROWS still counts NULL rows toward the 5-row span.',
            'If all 5 rows are NULL, AVG safely returns NULL without raising division-by-zero.',
          ],
          interviewerFollowUp:
            'How can you keep NULL rows in the output while still computing the moving average of the last 5 non-null readings?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Median / P50 Window vs GROUP BY',
        scenarioPrompt:
          'You want to tag each ride in `trips` with `is_above_city_median` without collapsing rows. Which BigQuery pattern is both valid and avoids an unnecessary self-join?',
        options: [
          'Use `PERCENTILE_CONT(fare, 0.5) OVER (PARTITION BY city_id)` in a CTE or subquery, then compare `fare > city_median`.',
          'Use `MEDIAN(fare) OVER (PARTITION BY city_id)` directly in BigQuery SELECT.',
          'Put `GROUP BY city_id` in the outer query while still selecting `trip_id`.',
          'Use `AVG(fare) OVER (PARTITION BY city_id)` because AVG equals MEDIAN in skewed ride data.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'BigQuery supports PERCENTILE_CONT(fare, 0.5) OVER (PARTITION BY city_id) as an analytic window function (without ORDER BY), returning the exact partition median on every row in one scan.',
          whyOptionsFail: [
            'Verified: BigQuery implements median via PERCENTILE_CONT(..., 0.5) OVER (PARTITION BY ...).',
            'BigQuery Standard SQL does not have a built-in MEDIAN() analytic function.',
            'Selecting unaggregated trip_id with GROUP BY city_id fails SQL validation.',
            'Ride fares are right-skewed (airport trips), so mean != median.',
          ],
          interviewerFollowUp:
            'Why does BigQuery forbid `ORDER BY` inside `PERCENTILE_CONT(...) OVER (...)`?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Running Distinct Count Limit',
        scenarioPrompt:
          'An interviewer asks for a daily running count of *distinct* active users over the last 30 days for 10M users/day. You write `COUNT(DISTINCT user_id) OVER (ORDER BY UNIX_DATE(dt) RANGE BETWEEN 29 PRECEDING AND CURRENT ROW)`. What happens?',
        options: [
          'BigQuery executes it instantaneously using HyperLogLog sketches automatically.',
          'SQL engines (including BigQuery) reject `COUNT(DISTINCT ...)` with an `ORDER BY` or `RANGE/ROWS` window frame—and even if emulated via self-join, 30x fan-out explodes compute. Use HLL_COUNT.INIT per day + HLL_COUNT.MERGE over a 30-day self-join or window.',
          'It works only if you replace RANGE with ROWS BETWEEN 29 PRECEDING.',
          'It works if you add `IGNORE NULLS` inside COUNT.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Standard SQL/BigQuery disallows COUNT(DISTINCT) with a window frame/ORDER BY because maintaining exact distinct sets across sliding frames is non-associative. Pre-aggregating 1 compact HLL sketch per day (365 rows/year) and merging 30 daily sketches scales linearly in milliseconds.',
          whyOptionsFail: [
            'BigQuery does not silently rewrite exact COUNT(DISTINCT) OVER (ORDER BY ...) into HLL.',
            'Verified: frame-based COUNT(DISTINCT) is unsupported; daily HLL sketches + HLL_COUNT.MERGE solves 30-day rolling uniques at petabyte scale.',
            'ROWS frames also reject COUNT(DISTINCT) with ORDER BY.',
            'IGNORE NULLS is unrelated to distinct sliding window restrictions.',
          ],
          interviewerFollowUp:
            'What is the typical relative standard error of BigQuery `HLL_COUNT` at default precision, and when must you pay the cost for exact rolling distincts?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Cohort Retention Offset Join vs Window',
        scenarioPrompt:
          'To compute Month-0, Month-1, and Month-3 user retention, why is `FIRST_VALUE(order_month) OVER (PARTITION BY user_id ORDER BY order_month)` safer than joining to a `signup_date` table alone?',
        options: [
          'Because `signup_date` often precedes a user’s first transactional month (or reflects unverified leads), whereas `MIN(order_month) OVER (PARTITION BY user_id)` guarantees Month-0 equals 100% of transacting users.',
          'Because FIRST_VALUE runs without scanning the table.',
          'Because window functions automatically backfill missing months with 0.',
          'Because FIRST_VALUE ignores refunds.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'In behavioral/purchase retention, defining cohort_month via MIN(order_month) OVER (PARTITION BY user_id) guarantees the cohort anchor matches the first qualifying activity (Month 0 = 100%) and avoids orphan rows if signup logs had ingestion gaps.',
          whyOptionsFail: [
            'Verified: deriving cohort month from the activity stream guarantees Month-0 alignment.',
            'Window functions still scan the relevant columns of the table.',
            'Window functions do not invent missing calendar months; you need a date spine for zero-filling.',
            'Refund filtering must still be done explicitly in WHERE.',
          ],
          interviewerFollowUp:
            'How do you compute a rolling 28-day retention curve when users can have months with zero rows?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Window Inside Aggregate Error',
        scenarioPrompt:
          'Why does `SELECT dept, SUM(ROW_NUMBER() OVER (PARTITION BY dept ORDER BY salary)) FROM emp GROUP BY dept;` fail to compile?',
        options: [
          'Window functions cannot be nested inside aggregate functions (`SUM(...)`) because aggregates execute *before* window functions in SQL logical order.',
          'ROW_NUMBER() returns a STRING that cannot be summed.',
          'BigQuery requires `OVER ()` without `PARTITION BY` inside `SUM()`.',
          'GROUP BY dept cannot appear when SELECT contains a window function.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'GROUP BY + aggregate functions evaluate prior to analytic window functions. Nesting a window function inside SUM asks SQL to compute a future phase before an earlier phase completes. Use a CTE first.',
          whyOptionsFail: [
            'Verified: aggregates evaluate before window functions, making nesting invalid.',
            'ROW_NUMBER() returns INT64.',
            'Any window function is illegal inside an aggregate, regardless of PARTITION BY.',
            'You *can* mix GROUP BY and window functions—provided the window wraps the aggregate (`RANK() OVER (ORDER BY SUM(salary) DESC)`), not vice versa.',
          ],
          interviewerFollowUp:
            'Give a valid query that ranks departments by total payroll using `GROUP BY dept` and `RANK()` in a single `SELECT` without a CTE.',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Order of Window + Aggregate',
        scenarioPrompt:
          'Does this query compile and return departments ordered by total payroll rank?',
        codeLanguage: 'sql',
        codeSnippet: `SELECT
  dept_id,
  SUM(salary) AS total_pay,
  RANK() OVER (ORDER BY SUM(salary) DESC) AS pay_rank
FROM employees
GROUP BY dept_id;`,
        options: [
          'No—SUM(salary) cannot appear inside OVER (ORDER BY ...).',
          'Yes—GROUP BY aggregates rows into one row per dept_id with SUM(salary) computed first, and RANK() then orders those aggregated department rows.',
          'No—GROUP BY requires `pay_rank` to be listed inside `GROUP BY`.',
          'Yes, but RANK() computes the rank over raw unaggregated employee rows before GROUP BY.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Logical order is GROUP BY -> HAVING -> WINDOW -> SELECT. After GROUP BY dept_id produces one row per department with SUM(salary), RANK() safely operates on that post-aggregation result.',
          whyOptionsFail: [
            'An aggregate *inside* a window OVER() clause is completely valid because aggregates resolve before windows.',
            'Verified: SUM(salary) resolves during GROUP BY, then RANK() ranks the department rows.',
            'Window functions are evaluated after GROUP BY and do not belong in GROUP BY.',
            'Window functions never run before GROUP BY.',
          ],
          interviewerFollowUp:
            'If you add `HAVING SUM(salary) > 1000000`, are filtered-out departments included in `pay_rank`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Deduplicating Streaming Events',
        scenarioPrompt:
          'Pub/Sub delivered duplicate `payment_id` rows into BigQuery. You must keep the *earliest* non-null `receipt_url` and the *latest* `status` per `payment_id`. Which single-pass analytic pattern works cleanly?',
        options: [
          'Use `ROW_NUMBER() OVER (PARTITION BY payment_id ORDER BY event_ts DESC) = 1`—it always keeps both earliest receipt and latest status.',
          'Compute `FIRST_VALUE(receipt_url IGNORE NULLS) OVER (PARTITION BY payment_id ORDER BY event_ts ASC ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING)` and `LAST_VALUE(status) OVER (PARTITION BY payment_id ORDER BY event_ts ASC ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING)`, then filter `QUALIFY ROW_NUMBER() OVER (PARTITION BY payment_id ORDER BY event_ts DESC) = 1`.',
          'Use `DISTINCT payment_id, receipt_url, status`.',
          'Group by `payment_id` and apply `MAX(receipt_url), MAX(status)`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Combining explicit UNBOUNDED frames with FIRST_VALUE(... IGNORE NULLS) for earliest non-null receipt and LAST_VALUE for latest status lets you merge cross-row attributes in one scan before picking 1 surviving row via QUALIFY.',
          whyOptionsFail: [
            'ROW_NUMBER() = 1 keeps only the latest row, losing receipt_url if it arrived only on the first row and was NULL on the latest.',
            'Verified: full-partition FIRST_VALUE/LAST_VALUE + QUALIFY merges attributes across duplicate deliveries in one pass.',
            'DISTINCT still emits multiple rows if status changed between deliveries.',
            'MAX() picks lexicographically largest strings ("PENDING" > "COMPLETED"), not chronologically latest.',
          ],
          interviewerFollowUp:
            'How would you write the same query more concisely in BigQuery using `ARRAY_AGG(... IGNORE NULLS ORDER BY ... LIMIT 1)`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Session Timeout Split Across Midnight',
        scenarioPrompt:
          'A ride-hailing table is partitioned by `DATE(event_ts)`. A user starts a session at `23:55` on Day 1 and clicks again at `00:05` on Day 2. Your incremental daily job only queries `WHERE DATE(event_ts) = @run_date`. What goes wrong?',
        options: [
          'The `00:05` click on Day 2 has no prior click in `@run_date`, so `LAG(event_ts)` returns NULL and incorrectly starts a brand-new session instead of continuing the `23:55` session.',
          'LAG() automatically peeks into yesterday’s partition in BigQuery.',
          'Session IDs remain identical because BigQuery hashes user_id globally.',
          'The query fails with a partition boundary exception.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Partition pruning restricts visible rows to Day 2 only, severing the link to Day 1’s 23:55 event. Incremental sessionization must read a lookback buffer (e.g., previous 1 hour of Day 1 or an open-session state table) before writing Day 2.',
          whyOptionsFail: [
            'Verified: pruning yesterday breaks LAG across midnight unless you read a lookback window or carry open-session state.',
            'SQL queries never read partitions excluded by WHERE.',
            'Session IDs depend on LAG gaps, not just user_id.',
            'No exception is thrown; it silently corrupts midnight session metrics.',
          ],
          interviewerFollowUp:
            'If you read a 2-hour lookback from Day 1 during Day 2’s incremental run, how do you avoid rewriting or duplicating Day 1 rows in your `insert_overwrite` target?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Unbounded Window Memory Spill',
        scenarioPrompt:
          'A BigQuery query computes `ARRAY_AGG(payload ORDER BY ts) OVER (PARTITION BY tenant_id)` on a table where one enterprise tenant has 400M rows. The stage fails with "Resources exceeded during query execution". Why?',
        options: [
          'Window functions serialize every row of a single `PARTITION BY` key onto a single worker slot; `tenant_id` skew forces 400M payloads into one worker’s memory.',
          'BigQuery cannot sort TIMESTAMP columns inside ARRAY_AGG.',
          'PARTITION BY must always list at least two columns.',
          'ARRAY_AGG only works on INT64 columns.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'All rows sharing the same PARTITION BY key must be co-located in one execution unit for window evaluation. Collecting 400M payloads into an array per row causes O(N^2) output growth and single-node OOM/resources exceeded.',
          whyOptionsFail: [
            'Verified: hot partition key + unbounded ARRAY_AGG over all rows exceeds single-slot memory.',
            'ORDER BY TIMESTAMP inside ARRAY_AGG is completely valid.',
            'Single-column PARTITION BY is standard.',
            'ARRAY_AGG supports any type except nested arrays directly.',
          ],
          interviewerFollowUp:
            'If you actually only need the last 5 payloads per tenant, how do you rewrite this to avoid collecting 400M rows?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'NTH_VALUE & Frame End',
        scenarioPrompt:
          'You run `NTH_VALUE(page_url, 2) OVER (PARTITION BY session_id ORDER BY hit_seq)` to inspect the 2nd page visited in every session. On the 1st row of every session it returns `NULL`, even though the session has 5 hits. Why?',
        options: [
          'NTH_VALUE starts 0-indexed, so 2 means the 3rd row.',
          'Default framing ends at CURRENT ROW; on hit_seq = 1, the frame only contains 1 row, so there is no 2nd row inside the frame yet.',
          'NTH_VALUE only populates on the last row of a partition.',
          'hit_seq must be descending for NTH_VALUE.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'NTH_VALUE is 1-indexed, but because ORDER BY defaults the frame end to CURRENT ROW, row 1 only sees 1 row in its frame. Adding ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING makes row 1 see hit 2.',
          whyOptionsFail: [
            'NTH_VALUE is 1-indexed (1 = first, 2 = second).',
            'Verified: CURRENT ROW default frame hides hit 2 when evaluating hit 1.',
            'NTH_VALUE populates every row where the frame contains at least N rows.',
            'Ordering direction does not restrict NTH_VALUE.',
          ],
          interviewerFollowUp:
            'How does `IGNORE NULLS` interact with `NTH_VALUE(col, 2 IGNORE NULLS)` if the 1st row is NULL?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Rolling Share of Total',
        scenarioPrompt:
          'Which expression computes each SKU’s percentage share of daily total revenue in one scan without a `GROUP BY` join?',
        options: [
          'sku_rev / SUM(sku_rev) OVER (PARTITION BY dt)',
          'sku_rev / SUM(sku_rev) OVER (ORDER BY dt)',
          'sku_rev / TOTAL(sku_rev) GROUP BY dt',
          'PERCENT_RANK() OVER (PARTITION BY dt ORDER BY sku_rev)',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'SUM(sku_rev) OVER (PARTITION BY dt) omits ORDER BY, so its frame spans the entire partition (the full day’s revenue), allowing exact row-level share calculation.',
          whyOptionsFail: [
            'Verified: PARTITION BY dt without ORDER BY computes the full daily denominator on every SKU row.',
            'ORDER BY dt without PARTITION BY computes a global running cumulative sum up to dt.',
            'TOTAL() is not standard SQL and mixes GROUP BY granularity.',
            'PERCENT_RANK measures ordinal rank position (0..1), not revenue share.',
          ],
          interviewerFollowUp:
            'Why should you wrap the denominator in `NULLIF(..., 0)` or `SAFE_DIVIDE(...)` in BigQuery production pipelines?',
        },
      },
    ],
  }),
  buildMcqSet({
    id: 'mcq-sql-02',
    setNumber: 2,
    trackId: 'sql',
    trackSetIndex: 2,
    title: 'NULL Traps, Anti-Joins & Correlated Subqueries',
    focusSummary: 'Three-valued SQL logic, NOT IN with NULLs, LEFT JOIN filter placement, fan-out join explosions, and EXISTS vs IN.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Explains SQL three-valued logic (TRUE, FALSE, UNKNOWN) and why joins silently drop or multiply rows in production.',
        explanation:
          'A huge percentage of silent data-quality incidents come from NULL semantics and join cardinality mistakes. In SQL, NULL means "unknown," not empty string or false. Comparing anything to NULL yields UNKNOWN, which causes filters like NOT IN to wipe out entire tables and poorly placed LEFT JOIN filters to behave like INNER JOINs.',
        keyTerms: [
          {
            term: 'Three-Valued Logic (3VL)',
            definition: 'SQL booleans evaluate to TRUE, FALSE, or UNKNOWN. A WHERE clause only keeps rows that evaluate strictly to TRUE—both FALSE and UNKNOWN are discarded.',
          },
          {
            term: 'Anti-Join',
            definition: 'Returning rows from table A that have no matching key in table B (commonly written with NOT EXISTS or LEFT JOIN ... WHERE B.key IS NULL).',
          },
          {
            term: 'Join Fan-Out (Many-to-Many Explosion)',
            definition: 'When a join key is non-unique on both sides, matching M rows on the left with K rows on the right produces M × K rows and inflates SUM/COUNT metrics.',
          },
          {
            term: 'Sargable Predicate',
            definition: 'A filter written directly on a raw column (e.g., col >= "2026-01-01") so indexes or partition pruning can skip data without scanning every row.',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Demonstrates exactly why NOT IN returns zero rows when a single NULL slips into a subquery.',
        title: 'Why NOT IN Returns 0 Rows When One Subquery Row Is NULL',
        input: 'users(id): [1, 2, 3] | banned_ids(user_id): [2, NULL]',
        transformation:
          'id NOT IN (2, NULL) expands to (id <> 2) AND (id <> NULL). For id=1: TRUE AND UNKNOWN = UNKNOWN -> dropped! For id=3: TRUE AND UNKNOWN = UNKNOWN -> dropped! Using WHERE NOT EXISTS (SELECT 1 FROM banned_ids b WHERE b.user_id = u.id) evaluates FALSE when no match exists, keeping 1 and 3.',
        output: 'NOT IN -> [] (0 rows — silent disaster) | NOT EXISTS -> [1, 3] (correct)',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Provides reliable SQL rules you can apply to every join and filter in production.',
        steps: [
          {
            stepTitle: 'Step 1: Never Use NOT IN With Nullable Columns',
            detail: 'Always write anti-joins using NOT EXISTS or LEFT JOIN ... WHERE right.pk IS NULL (or IS DISTINCT FROM when matching nullable keys).',
          },
          {
            stepTitle: 'Step 2: Keep Right-Table Filters Inside LEFT JOIN ... ON',
            detail: 'Putting right_table.status = "ACTIVE" inside WHERE turns a LEFT JOIN into an INNER JOIN because unmatched NULL rows fail the WHERE test.',
          },
          {
            stepTitle: 'Step 3: Pre-Aggregate Before Joining Multi-Grain Tables',
            detail: 'If joining orders (1 row/order) with payments (N rows/order) and shipments (K rows/order), aggregate payments and shipments to order_id grain first to prevent M × K fan-out.',
          },
          {
            stepTitle: 'Step 4: Prefer EXISTS Over COUNT(*) > 0',
            detail: 'EXISTS short-circuits on the very first matching row, whereas COUNT(*) scans all matching rows in the subquery.',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Prepares you to spot hidden cardinality and NULL edge cases during SQL whiteboarding.',
        clarifyingChecks: [
          'Are join keys guaranteed NOT NULL and unique on at least one side?',
          'Can a LEFT JOIN column legitimately be NULL in matched rows vs unmatched rows?',
          'Are we comparing nullable columns for equality (= fails on NULL = NULL; use IS NOT DISTINCT FROM)?',
        ],
        baselineToOptimal:
          'Baseline uses IN/NOT IN or post-join DISTINCT to bandage duplicates. Optimal uses NOT EXISTS / semi-joins and pre-aggregated CTEs at matching grain so no post-join DISTINCT hack is needed.',
        commonTraps: [
          'Using COUNT(*) instead of COUNT(col) when missing values must be excluded.',
          'Writing col != "CANCELLED" without realizing NULL rows are also dropped.',
          'Applying DISTINCT after a many-to-many join, which hides bugs while distorting SUM() amounts.',
        ],
      },
    },
    items: [
      {
        difficulty: 'Easy',
        conceptTag: 'NOT IN NULL Trap',
        scenarioPrompt:
          'After an upstream backfill inserted one `NULL` `customer_id` into `opt_out_customers`, your daily campaign suppression query suddenly returned **0 eligible users** instead of 4.2M. What caused the empty output?',
        codeLanguage: 'sql',
        codeSnippet: `SELECT user_id
FROM active_users
WHERE user_id NOT IN (SELECT customer_id FROM opt_out_customers);`,
        options: [
          'BigQuery aborts NOT IN queries over 1M rows by returning an empty result.',
          'Because `x NOT IN (a, NULL)` evaluates to `x <> a AND x <> NULL`, which yields UNKNOWN for every row, and WHERE discards UNKNOWN rows.',
          'NOT IN requires an explicit ORDER BY on the subquery.',
          'opt_out_customers lacks a primary key constraint, which blocks NOT IN.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'In SQL three-valued logic, `x <> NULL` is UNKNOWN, and `TRUE AND UNKNOWN` is UNKNOWN. One NULL inside the subquery poisons every row evaluation, returning 0 rows.',
          whyOptionsFail: [
            'BigQuery does not return empty results merely for >1M rows.',
            'Verified: a single NULL makes NOT IN evaluate to UNKNOWN across all rows.',
            'Subquery ORDER BY has no effect on IN/NOT IN.',
            'BigQuery does not enforce primary keys or block NOT IN without them.',
          ],
          interviewerFollowUp:
            'Why is `NOT EXISTS` immune to NULLs, and what subtle semantic difference exists if `active_users.user_id` itself can be NULL?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'LEFT JOIN Filter Placement',
        scenarioPrompt:
          'You want **all** customers along with their total spend in `2026` (showing `0` for customers with no 2026 orders). Why did customers with zero 2026 orders disappear from this result?',
        codeLanguage: 'sql',
        codeSnippet: `SELECT c.customer_id, COALESCE(SUM(o.amount), 0) AS spend_2026
FROM customers c
LEFT JOIN orders o ON c.customer_id = o.customer_id
WHERE o.order_year = 2026
GROUP BY c.customer_id;`,
        options: [
          'COALESCE(SUM(o.amount), 0) converts unmatched rows to NULL and drops them.',
          'Filtering `o.order_year = 2026` in `WHERE` runs after the LEFT JOIN and rejects NULL-padded unmatched customer rows, silently converting it into an INNER JOIN.',
          'GROUP BY c.customer_id drops customers without matching orders.',
          'LEFT JOIN requires `o.order_year` to be in the GROUP BY clause.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Unmatched rows from `customers` have `o.order_year IS NULL`. Evaluating `o.order_year = 2026` in WHERE evaluates to UNKNOWN and discards them. Moving `AND o.order_year = 2026` into the `ON` clause preserves all customers.',
          whyOptionsFail: [
            'COALESCE operates in SELECT and never drops rows.',
            'Verified: filtering the right table in WHERE defeats the LEFT JOIN.',
            'GROUP BY preserves all rows passed from WHERE.',
            'o.order_year is not selected and need not be in GROUP BY.',
          ],
          interviewerFollowUp:
            'What if you put a filter on the *left* table (`c.country = "IN"`) inside `ON` vs `WHERE` of a LEFT JOIN—does that behave the same?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Join Fan-Out Double Counting',
        scenarioPrompt:
          'A finance dashboard joins `orders` (1 row/order) to `order_items` (avg 3 rows/order) and `order_payments` (avg 2 rows/order) on `order_id`, then computes `SUM(o.shipping_fee)`. Total shipping revenue is overstated by ~6x. How do you fix it cleanly?',
        options: [
          'Change `SUM(o.shipping_fee)` to `SUM(DISTINCT o.shipping_fee)`.',
          'Add `SELECT DISTINCT` before aggregating.',
          'Pre-aggregate `order_items` and `order_payments` to `order_id` grain in separate CTEs before joining to `orders`.',
          'Switch all joins to CROSS JOIN with a WHERE equality filter.',
        ],
        correctIndex: 2,
        debrief: {
          whyCorrectWorks:
            'Joining two 1:N child tables simultaneously multiplies rows (3 × 2 = 6 rows per order). Pre-aggregating each child table to 1 row per `order_id` preserves 1:1 grain so `o.shipping_fee` is never duplicated.',
          whyOptionsFail: [
            'SUM(DISTINCT o.shipping_fee) collapses unrelated orders that happen to share the same $4.99 shipping fee!',
            'SELECT DISTINCT across rows with different item_id/payment_id still preserves all 6 multiplied rows.',
            'Verified: aligning all joined CTEs to order_id grain eliminates M × K fan-out.',
            'CROSS JOIN + WHERE produces the exact same M × K Cartesian fan-out.',
          ],
          interviewerFollowUp:
            'If you already know you only need shipping fee from `orders`, why should `orders` never be joined to `order_items` just to report shipping totals?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Negation Predicate NULL Drop',
        scenarioPrompt:
          'An audit query counts non-cancelled orders via `WHERE status != "CANCELLED"`. Why does this undercount total valid orders by 18% when `status` is nullable?',
        options: [
          'Rows where `status IS NULL` evaluate `NULL != "CANCELLED"` to UNKNOWN and are silently excluded; use `WHERE status IS DISTINCT FROM "CANCELLED"` (or `COALESCE(status, "") != "CANCELLED"`).',
          'String inequality `!=` in SQL performs case-sensitive prefix matching.',
          'BigQuery skips NULL strings only inside COUNT(*).',
          'status != "CANCELLED" only works inside HAVING.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'In 3-valued logic, `NULL != "CANCELLED"` is UNKNOWN, not TRUE. `IS DISTINCT FROM` treats NULL as a comparable value so NULL rows correctly evaluate TRUE.',
          whyOptionsFail: [
            'Verified: IS DISTINCT FROM avoids dropping NULL rows on inequality checks.',
            '`!=` performs exact equality negation, not prefix matching.',
            'COUNT(*) counts all rows passing WHERE; the rows were already dropped in WHERE.',
            'Inequality works in WHERE; HAVING is for post-aggregation filters.',
          ],
          interviewerFollowUp:
            'In SQL engines lacking `IS DISTINCT FROM`, how do you write a null-safe join key match between two nullable columns `a.code` and `b.code`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'COUNT(*) vs COUNT(col)',
        scenarioPrompt:
          'You inspect a table with 1,000 rows where `discount_code` is populated on 250 rows and `NULL` on 750 rows. What do `COUNT(*)`, `COUNT(discount_code)`, and `COUNT(DISTINCT discount_code)` return if all 250 populated codes are `"SAVE10"`?',
        options: [
          '1000, 1000, 2',
          '1000, 250, 1',
          '250, 250, 1',
          '1000, 250, 2',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'COUNT(*) counts every row (1000). COUNT(col) counts non-null values (250). COUNT(DISTINCT col) counts distinct non-null values (1, ignoring NULL).',
          whyOptionsFail: [
            'COUNT(discount_code) skips NULLs (250), and COUNT(DISTINCT) ignores NULL (1).',
            'Verified: 1000 rows total, 250 non-null, 1 distinct non-null value.',
            'COUNT(*) includes rows where discount_code is NULL.',
            'COUNT(DISTINCT col) does not count NULL as a distinct value.',
          ],
          interviewerFollowUp:
            'Why does `AVG(discount_amt)` differ from `SUM(discount_amt) / COUNT(*)` when `discount_amt` is NULL for full-price orders?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'EXISTS vs IN Cardinality',
        scenarioPrompt:
          'You check whether users in a 50M-row table have at least one click in a 900M-row `events` table. Why is `WHERE EXISTS (SELECT 1 FROM events e WHERE e.user_id = u.user_id)` often safer than `INNER JOIN events`?',
        options: [
          'INNER JOIN duplicates each user row for every matching click in `events`, distorting downstream aggregations unless deduplicated, whereas EXISTS acts as a pure semi-join.',
          'EXISTS skips checking `e.user_id = u.user_id` on large tables.',
          'INNER JOIN cannot join tables larger than 100M rows.',
          'EXISTS automatically caches the 900M table in browser memory.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'EXISTS is a semi-join: it emits each matching user row at most once and allows the optimizer to short-circuit as soon as 1 match is found, avoiding fan-out duplication.',
          whyOptionsFail: [
            'Verified: EXISTS preserves left-table cardinality (semi-join) without duplicating user rows.',
            'EXISTS still evaluates the correlation predicate faithfully.',
            'INNER JOIN handles billions of rows, but multiplies cardinality.',
            'Queries execute in distributed warehouse slots, not browser memory.',
          ],
          interviewerFollowUp:
            'When might a modern MPP optimizer like BigQuery rewrite `EXISTS` into a hash semi-join anyway, and when does a correlated subquery still degrade?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Correlated Subquery in SELECT',
        scenarioPrompt:
          'A legacy report runs a correlated scalar subquery inside `SELECT` to fetch each customer’s latest order amount, timing out at 6 hours on 10M customers. How do you refactor it for linear-time MPP execution?',
        codeLanguage: 'sql',
        codeSnippet: `SELECT c.id,
  (SELECT o.amount FROM orders o
   WHERE o.cust_id = c.id
   ORDER BY o.order_ts DESC LIMIT 1) AS last_amt
FROM customers c;`,
        options: [
          'Convert the subquery to `ARRAY_AGG(o.amount ORDER BY o.order_ts DESC LIMIT 1)[OFFSET(0)]` or `QUALIFY ROW_NUMBER() = 1` over `orders` and LEFT JOIN once to `customers`.',
          'Replace `LIMIT 1` with `TOP 1` inside the scalar subquery.',
          'Move the correlated subquery into the `WHERE` clause.',
          'Add `DISTINCT` after `SELECT c.id`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'De-correlating into a single pass over `orders` (via QUALIFY ROW_NUMBER() = 1 or GROUP BY cust_id + ARRAY_AGG(... LIMIT 1)) followed by one hash LEFT JOIN scales cleanly across distributed slots instead of repeated nested-loop probes.',
          whyOptionsFail: [
            'Verified: de-correlating to a single pass + hash LEFT JOIN eliminates nested-loop correlation.',
            'TOP 1 is syntax sugar in T-SQL and does not remove correlation.',
            'Moving it to WHERE changes semantics and still remains correlated.',
            'DISTINCT does not optimize scalar subquery execution.',
          ],
          interviewerFollowUp:
            'In BigQuery, why is `ARRAY_AGG(o ORDER BY o.order_ts DESC LIMIT 1)[OFFSET(0)]` often cheaper on memory than `ROW_NUMBER() OVER (...)`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Self-Join Overlapping Intervals',
        scenarioPrompt:
          'Two bookings `(start_a, end_a)` and `(start_b, end_b)` overlap if their time ranges intersect. Which predicate accurately catches *all* overlap cases (partial, nested containment, exact match) for half-open intervals `[start, end)`?',
        options: [
          'a.start_ts BETWEEN b.start_ts AND b.end_ts',
          'a.start_ts < b.end_ts AND b.start_ts < a.end_ts',
          'a.start_ts = b.start_ts OR a.end_ts = b.end_ts',
          'a.end_ts <= b.start_ts OR b.end_ts <= a.start_ts',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Two half-open intervals overlap iff neither ends before (or at) the other begins: `a.start < b.end AND b.start < a.end`. This catches partial, identical, and full containment overlaps.',
          whyOptionsFail: [
            'BETWEEN misses when `a` completely encloses `b` (`a.start < b.start` and `a.end > b.end`).',
            'Verified: standard De Morgan interval intersection predicate.',
            'Checks only exact boundary equality, missing staggered overlaps.',
            'That is the exact *disjoint* (non-overlapping) condition!',
          ],
          interviewerFollowUp:
            'How do you detect overlapping sessions per user in `O(N log N)` using `LAG(end_ts)` instead of an `O(N^2)` self-join?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'NULL-Safe Equality Join',
        scenarioPrompt:
          'You reconcile staging vs. production rows on `(tenant_id, sub_account_id)` where `sub_account_id` is `NULL` for root accounts. A regular `ON s.sub_account_id = p.sub_account_id` drops all root accounts from matching! What fixes this without inventing magic strings like `"NONE"`?',
        options: [
          'ON s.tenant_id = p.tenant_id AND s.sub_account_id IS NOT DISTINCT FROM p.sub_account_id',
          'ON s.tenant_id = p.tenant_id AND s.sub_account_id != p.sub_account_id',
          'ON s.tenant_id = p.tenant_id AND NULLIF(s.sub_account_id, p.sub_account_id) IS NULL',
          'ON s.tenant_id = p.tenant_id OR s.sub_account_id = p.sub_account_id',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`IS NOT DISTINCT FROM` is SQL’s null-safe equality operator: `NULL IS NOT DISTINCT FROM NULL` evaluates to `TRUE`, without risking collision with magic placeholder strings like `"NONE"` or `-1`.',
          whyOptionsFail: [
            'Verified: IS NOT DISTINCT FROM natively treats NULL = NULL as TRUE.',
            'Inequality does not match equal values or NULL = NULL.',
            'NULLIF(NULL, NULL) is NULL, and NULLIF("A", "B") returns "A" (not NULL), failing weirdly.',
            'OR explodes the join whenever tenant_id matches regardless of sub_account_id.',
          ],
          interviewerFollowUp:
            'Does `IS NOT DISTINCT FROM` still allow hash joins in BigQuery/Snowflake, or can writing `(a = b OR (a IS NULL AND b IS NULL))` force a nested-loop join?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'OR Join Condition Performance',
        scenarioPrompt:
          'A query joins `events` (1B rows) to `users` (50M rows) using `ON e.email = u.email OR e.phone = u.phone`. Runtime jumps from 20 seconds to 4 hours. Why?',
        options: [
          'BigQuery cannot hash-join an `OR` across two distinct columns, degrading to a cross-join / nested-loop scan. Splitting into two hash joins combined with `UNION DISTINCT` (or `COALESCE` if priority rules permit) restores hash-join speed.',
          'OR requires both email and phone to be integer types.',
          'BigQuery disables parallel slots whenever OR appears in SQL.',
          'Using OR converts INNER JOIN to FULL OUTER JOIN.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Hash joins partition both tables by a single hash key expression. An `OR` across two independent keys breaks single-key hash partitioning, forcing broadcast/nested-loop evaluation. Two equi-joins unioned restore O(N) hash joins.',
          whyOptionsFail: [
            'Verified: equi-join hash partitioning cannot evaluate `k1 = k1 OR k2 = k2` in one hash table.',
            'String columns hash cleanly in equi-joins.',
            'Parallel slots work normally; the physical join plan is what degrades.',
            'Join type remains INNER JOIN.',
          ],
          interviewerFollowUp:
            'If an event matches *one* user on email and a *different* user on phone, how does `UNION DISTINCT` behave vs `COALESCE(email_match, phone_match)`?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'HAVING vs WHERE Pruning',
        scenarioPrompt:
          'Both queries below return daily revenue for `country = "IN"`. Why is Query B significantly cheaper and faster on a 10 TB partitioned table?',
        codeLanguage: 'sql',
        codeSnippet: `-- Query A
SELECT dt, country, SUM(amt) FROM orders GROUP BY 1, 2 HAVING country = 'IN';
-- Query B
SELECT dt, country, SUM(amt) FROM orders WHERE country = 'IN' GROUP BY 1, 2;`,
        options: [
          'Query B pushes `country = "IN"` before aggregation (enabling storage/clustering pruning and shrinking hash-table shuffle), whereas Query A aggregates all 200 countries first and discards 199 afterwards.',
          'HAVING uses double-precision floats that double memory usage.',
          'Query A fails in BigQuery because non-aggregates cannot appear in HAVING.',
          'Query B skips GROUP BY whenever WHERE has an equality filter.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Non-aggregate dimension filters belong in WHERE so the engine prunes micro-partitions/clusters and slashes rows before hashing/shuffling into GROUP BY.',
          whyOptionsFail: [
            'Verified: pre-aggregation filtering enables storage pruning and cuts shuffle volume.',
            'Numeric types do not change between WHERE and HAVING.',
            'country is in GROUP BY, so HAVING country = "IN" is syntactically legal, just suboptimal.',
            'GROUP BY still runs to compute SUM(amt).',
          ],
          interviewerFollowUp:
            'When is `HAVING` strictly required instead of `WHERE`?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Division By Zero & SAFE_DIVIDE',
        scenarioPrompt:
          'Your ad-tech CTR query `clicks / impressions` crashes nightly whenever a newly launched campaign logs `0` impressions with `0` clicks. Which BigQuery rewrite safely returns `NULL` (or `0.0`) without aborting the batch?',
        options: [
          'COALESCE(clicks / impressions, 0)',
          'SAFE_DIVIDE(clicks, impressions) (or `clicks / NULLIF(impressions, 0)`), optionally wrapped in `COALESCE(..., 0.0)`',
          'IFNULL(impressions, 1) / clicks',
          'CAST(clicks / impressions AS STRING)',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'COALESCE(clicks / impressions, 0) still throws because `clicks / 0` raises a runtime division-by-zero error before COALESCE sees the result! `SAFE_DIVIDE(a, b)` or `a / NULLIF(b, 0)` turns zero denominator into NULL cleanly.',
          whyOptionsFail: [
            'Evaluating clicks / 0 throws immediately before COALESCE runs.',
            'Verified: SAFE_DIVIDE or NULLIF(..., 0) prevents division-by-zero aborts.',
            'Inverts numerator/denominator and fails if impressions = 0 (non-null).',
            'CAST still evaluates the failing division first.',
          ],
          interviewerFollowUp:
            'What happens in PySpark/SQL if `impressions` is `0.0` (IEEE float) vs `0` (INT64) with regular `/`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Conditional Aggregation vs Subqueries',
        scenarioPrompt:
          'An analyst wrote 4 separate CTEs scanning the 2 TB `events` table to count `views`, `cart_adds`, `checkouts`, and `purchases` per `user_id`, then joined all 4 CTEs. How do you cut scan cost by 75%?',
        options: [
          'Replace the 4 CTEs with a single scan using conditional aggregation: `COUNTIF(event = "view")`, `COUNTIF(event = "cart_add")`, etc.',
          'Keep the 4 CTEs and add `ORDER BY user_id` to each.',
          'Replace INNER JOIN with CROSS JOIN across the 4 CTEs.',
          'Materialize all 4 CTEs as separate physical tables first.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Conditional aggregation (`COUNTIF(...)` or `SUM(CASE WHEN ... THEN 1 ELSE 0 END)`) computes all 4 funnel counters in a single pass over `events` with zero intermediate joins.',
          whyOptionsFail: [
            'Verified: single-pass conditional aggregation cuts scans and removes 3 joins.',
            'Adding ORDER BY adds sorting overhead with zero scan savings.',
            'CROSS JOIN explodes rows and corrupts results.',
            'Materializing 4 tables still scans the 2 TB table 4 times and adds storage writes.',
          ],
          interviewerFollowUp:
            'Why is `COUNTIF(cond)` safer than `COUNT(CASE WHEN cond THEN 1 ELSE 0 END)`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'CASE Evaluation Short-Circuit Trap',
        scenarioPrompt:
          'A query tries to guard against division by zero using `CASE WHEN denom = 0 THEN 0 ELSE num / denom END`, yet on certain distributed engines / constant-folded predicates it still works—EXCEPT when someone writes `WHERE denom != 0 AND num / denom > 0.5`. Why can the `WHERE` version still crash?',
        options: [
          'SQL does not guarantee left-to-right short-circuiting of `AND` predicates in `WHERE`; the optimizer may evaluate `num / denom > 0.5` before `denom != 0` unless guarded via `CASE` or `NULLIF` / `SAFE_DIVIDE`.',
          'WHERE clauses always execute right-to-left.',
          'denom != 0 cannot appear alongside `>` in the same WHERE clause.',
          'AND converts integers to strings automatically.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'SQL is declarative: optimizers reorder `AND` predicates freely based on selectivity/cost unless forced by `CASE` or `NULLIF`/`SAFE_DIVIDE`.',
          whyOptionsFail: [
            'Verified: WHERE `AND` clauses have no guaranteed evaluation order.',
            'Evaluation order is cost-based, not fixed right-to-left.',
            'Multiple operators are valid in WHERE.',
            'AND is purely boolean.',
          ],
          interviewerFollowUp:
            'Does BigQuery guarantee short-circuit evaluation inside `CASE WHEN ... THEN ... ELSE ... END`?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'ALL / ANY Operator & Empty Subquery',
        scenarioPrompt:
          'You query employees whose salary exceeds every contractor rate: `WHERE salary > ALL (SELECT rate FROM contractors)`. What happens if `contractors` is empty (`0` rows) vs contains one `NULL` `rate`?',
        options: [
          'Empty returns all employees (vacuously TRUE); one NULL returns 0 employees (UNKNOWN).',
          'Empty returns 0 employees; one NULL returns all employees.',
          'Both cases return all employees.',
          'Both cases throw a SQL runtime error.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'By definition, `x > ALL (empty set)` is vacuously TRUE. Meanwhile, `x > ALL (100, NULL)` requires `x > 100 AND x > NULL`, which is `TRUE AND UNKNOWN = UNKNOWN`, discarding all rows.',
          whyOptionsFail: [
            'Verified: empty set is vacuously TRUE for ALL; any NULL poisons ALL to UNKNOWN.',
            'Flipped logic—empty ALL is TRUE, not FALSE.',
            'One NULL in ALL rejects every row.',
            'Standard SQL evaluates both without runtime errors.',
          ],
          interviewerFollowUp:
            'How would you rewrite `salary > ALL (SELECT rate FROM contractors)` safely using `MAX(rate)` so a stray NULL never wipes out the output?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'FULL OUTER JOIN Coalesce Key',
        scenarioPrompt:
          'When reconciling `legacy_ledger` vs `cloud_ledger` with `FULL OUTER JOIN`, a developer wrote `SELECT l.acct_id, l.amt - c.amt AS diff`. Why are unmatched cloud-only accounts showing `acct_id = NULL` and `diff = NULL`?',
        options: [
          'Because unmatched rows on either side yield NULLs; you must write `COALESCE(l.acct_id, c.acct_id)` for the key and `COALESCE(l.amt, 0) - COALESCE(c.amt, 0)` for the diff.',
          'Because FULL OUTER JOIN ignores rows that exist only in the right table.',
          'Because BigQuery converts unmatched INT64 values to NULL strings.',
          'Because subtraction requires `SAFE_SUBTRACT`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Any side missing a match in FULL OUTER JOIN emits NULLs for all its columns, and `NULL - 50 = NULL`. COALESCE on both the join key and numeric measures fixes reconciliation reports.',
          whyOptionsFail: [
            'Verified: COALESCE on both key and amounts handles left-only and right-only rows cleanly.',
            'FULL OUTER JOIN retains rows from both tables.',
            'Type remains INT64/NUMERIC.',
            'Standard subtraction handles non-null numbers; NULL propagation caused NULL diff.',
          ],
          interviewerFollowUp:
            'How can you emit an extra `recon_status` column (`MATCH`, `MISSING_IN_CLOUD`, `MISSING_IN_LEGACY`, `AMOUNT_MISMATCH`) cleanly in the same query?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'GROUP BY NULL Grouping',
        scenarioPrompt:
          'In `WHERE`, `NULL = NULL` is `UNKNOWN`, yet when you run `SELECT region, COUNT(*) FROM stores GROUP BY region`, all rows with `region IS NULL` collapse into **one single `NULL` group**. Why?',
        options: [
          'SQL `GROUP BY` and `DISTINCT` treat all `NULL`s as equivalent ("not distinct from one another"), placing them into a single `NULL` bucket.',
          'GROUP BY silently converts NULL into empty string `""`.',
          'GROUP BY drops NULL rows unless `GROUP BY ALL` is used.',
          'Only BigQuery groups NULLs together; Postgres creates separate buckets per row.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'ANSI SQL defines grouping and DISTINCT equality via "distinctness" rather than `=`: all NULL values are grouped together into one NULL bucket (whereas `=` in WHERE/JOIN ON returns UNKNOWN).',
          whyOptionsFail: [
            'Verified: GROUP BY / DISTINCT / UNION DISTINCT group all NULLs into one bucket.',
            'NULL stays NULL, not `""`.',
            'GROUP BY retains NULLs as a valid group.',
            'All ANSI SQL engines (Postgres, BigQuery, Snowflake, Spark) share this rule.',
          ],
          interviewerFollowUp:
            'If `NULL` means "missing region" on 10 different unmapped stores, why can joining two aggregated tables on `region` silently misalign?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'UNION vs UNION ALL Dedup',
        scenarioPrompt:
          'A pipeline unions two daily 500M-row regional event tables (`us_events` and `eu_events`, guaranteed disjoint by `region`) using `UNION` instead of `UNION ALL`. What penalty does that incur?',
        options: [
          'No penalty—the optimizer knows they are disjoint.',
          '`UNION` defaults to `UNION DISTINCT`, forcing a massive distributed sort/hash shuffle across all 1B rows to deduplicate rows that are already disjoint—plus silently collapsing legitimate duplicate clicks within US or EU!',
          'UNION drops columns whose names differ slightly.',
          'UNION ALL is deprecated in BigQuery Standard SQL.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'In SQL, bare `UNION` means `UNION DISTINCT`. It forces a full-row distributed distinct shuffle across 1B rows and alters semantics by dropping intra-table duplicate events.',
          whyOptionsFail: [
            'Optimizers rarely prove disjointness across separate tables without strict check constraints.',
            'Verified: UNION triggers an expensive full-row dedup shuffle and drops true intra-region duplicates.',
            'Both UNION and UNION ALL require matching column counts/compatible types.',
            'UNION ALL is the standard recommended operator.',
          ],
          interviewerFollowUp:
            'When appending two tables whose schemas evolved slightly (e.g., column order swapped), what BigQuery operator prevents positional misalignment?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'IS NULL vs = NULL',
        scenarioPrompt:
          'A junior engineer asks why `SELECT COUNT(*) FROM logs WHERE error_msg = NULL` always returns `0`, even though `SELECT COUNT(*) FROM logs WHERE error_msg IS NULL` returns `42,100`. What is the exact reason?',
        options: [
          '`= NULL` always evaluates to `UNKNOWN` in SQL because NULL represents an unknown value, never equal to anything including itself; `IS NULL` is the dedicated predicate.',
          '`error_msg` is a STRING and `= NULL` only checks numeric zeros.',
          'BigQuery caches `= NULL` queries to return 0.',
          'WHERE requires parentheses around `(= NULL)`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Comparing any expression to NULL via `=` yields UNKNOWN. WHERE discards UNKNOWN, returning 0 rows. Only `IS NULL` / `IS NOT NULL` test nullability.',
          whyOptionsFail: [
            'Verified: `= NULL` yields UNKNOWN regardless of data type.',
            'Type does not make `= NULL` work.',
            'Query cache only stores actual deterministic results.',
            'Parentheses do not change `= NULL` semantics.',
          ],
          interviewerFollowUp:
            'In BigQuery, why might a colleague accidentally mask `= NULL` if `error_msg` came from unvalidated JSON parsing (`"null"` string vs SQL `NULL`)?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Anti-Join Cardinality Preservation',
        scenarioPrompt:
          'You want all rows from `shipments` whose `tracking_id` never appeared in `delivered_events` (ignoring any `NULL` tracking IDs in `delivered_events`). Which two queries are BOTH correct and preserve duplicate rows in `shipments` if any exist?',
        options: [
          'A) `NOT EXISTS (SELECT 1 FROM delivered_events d WHERE d.tracking_id = s.tracking_id)` and B) `LEFT JOIN delivered_events d ON s.tracking_id = d.tracking_id WHERE d.tracking_id IS NULL` (assuming `d.tracking_id` is non-null on matched rows).',
          'A) `NOT IN (SELECT tracking_id FROM delivered_events)` and B) `CROSS JOIN`.',
          'A) `EXCEPT DISTINCT` and B) `INNER JOIN`.',
          'A) `LEFT JOIN ... WHERE d.tracking_id IS NOT NULL` and B) `EXISTS`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Both `NOT EXISTS` and `LEFT JOIN ... WHERE d.tracking_id IS NULL` safely ignore NULLs in `delivered_events` and preserve multiplicity in `shipments` (unlike `EXCEPT DISTINCT` which deduplicates `shipments`). Note `d.tracking_id` in the join predicate guarantees any matched row has non-null `d.tracking_id`.',
          whyOptionsFail: [
            'Verified: both NOT EXISTS and filtered LEFT JOIN act as null-safe anti-joins preserving left multiplicity.',
            'NOT IN breaks if delivered_events has a single NULL.',
            'EXCEPT DISTINCT deduplicates shipments and requires identical schemas.',
            'IS NOT NULL + EXISTS are semi-joins (returning matched rows, not missing ones).',
          ],
          interviewerFollowUp:
            'Why must `WHERE d.<col> IS NULL` test the *join key* `d.tracking_id` (or a NOT NULL PK) rather than an arbitrary nullable attribute like `d.carrier_note`?',
        },
      },
    ],
  }),
];
