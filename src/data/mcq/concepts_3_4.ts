import { McqSet } from '../../types/platform';
import { buildMcqSet } from './helpers';

export const CONCEPTS_SETS_3_4: McqSet[] = [
  buildMcqSet({
    id: 'mcq-concepts-03',
    setNumber: 23,
    trackId: 'concepts',
    trackSetIndex: 3,
    title: '3. SQL & Analytical Query Tuning',
    focusSummary:
      'Join fan-out prevention, NULL three-valued logic (NOT IN vs NOT EXISTS), window frames (ROWS vs RANGE), sessionization & gap-and-islands, and idempotent dedupe/upserts.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition:
          'What this section is for: Targets the exact SQL correctness bugs and query-plan bottlenecks that trip up experienced engineers in technical screens.',
        explanation:
          'Analytical SQL rarely fails with syntax errors—it fails **silently**. A 1-to-many join fans out `SUM(revenue)` 3x, a single `NULL` inside `NOT IN (...)` wipes out every returned row via SQL **three-valued logic**, a default `RANGE` window frame merges tied timestamps together, and non-SARGable `DATE(ts)` predicates skip partition pruning. Mastering window frames, sessionization/gap-and-islands patterns, and idempotent `QUALIFY` / `MERGE` deduplication turns fragile queries into production-grade analytics.',
        keyTerms: [
          {
            term: 'Join Fan-Out',
            definition:
              'Joining a table (`orders`) to a multi-row child/bridge table (`order_payments` or `subscriptions`) *before* aggregating, multiplying parent rows and silently inflating sums and counts.',
          },
          {
            term: 'Three-Valued Logic (`TRUE / FALSE / UNKNOWN`)',
            definition:
              'Any comparison with `NULL` (`x != NULL`) evaluates to `UNKNOWN`. In `x NOT IN (1, NULL)`, `x != 1 AND x != NULL` becomes `UNKNOWN`, causing `WHERE` to reject **every** row!',
          },
          {
            term: '`ROWS BETWEEN` vs. `RANGE BETWEEN` Window Frame',
            definition:
              '`ROWS` counts physical preceding/following rows; `RANGE` groups logical value peers (the default `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW` sums all tied `ORDER BY` rows together AND breaks `LAST_VALUE`!).',
          },
          {
            term: 'SARGable Predicate & `QUALIFY`',
            definition:
              'A **SARGable** filter leaves the partition/indexed column unwrapped (`ts >= "2026-03-01" AND ts < "2026-03-02"`) so pruning works; **`QUALIFY`** filters window outputs directly without wrapping in a subquery.',
          },
        ],
      },
      workedExample: {
        sectionDefinition:
          'What this section is for: Contrasts the subtle SQL trap of `NOT IN` + join fan-out vs. safe `NOT EXISTS` + pre-aggregation.',
        title: 'Fixing Silent 0-Row `NOT IN` + 2x `SUM(order_total)` Inflation',
        input:
          '`orders`: `(id=1, total=100)`; `refunds`: `(order_id=1, amt=20), (order_id=1, amt=10)`; `blocked_users`: `(user_id=99), (user_id=NULL)`. Naive query joins `orders` to `refunds` directly and filters `WHERE user_id NOT IN (SELECT user_id FROM blocked_users)`.',
        transformation:
          '1) Direct join duplicates `order id=1` twice -> `SUM(order_total)` inflates from `$100` to `$200`! Fix: pre-aggregate `refunds` by `order_id` in a CTE before joining.\n2) `NULL` inside `blocked_users` makes `NOT IN` evaluate to `UNKNOWN` -> returns **0 rows**! Fix: switch to `WHERE NOT EXISTS (SELECT 1 FROM blocked_users b WHERE b.user_id = o.user_id)`.',
        output:
          'Accurate `net_revenue = 100 - 30 = $70`, unaffected by `NULL` rows in `blocked_users`.',
      },
      howToDoIt: {
        sectionDefinition:
          'What this section is for: Gives a disciplined SQL authoring & tuning checklist before running or submitting analytical queries.',
        steps: [
          {
            stepTitle: 'Step 1: Verify Join Cardinality & Pre-Aggregate Multi-Row Children',
            detail:
              'Never join `1:N` or `M:N` tables directly before `SUM` unless you deliberately want the finer grain; aggregate child tables to the parent grain in a CTE first.',
          },
          {
            stepTitle: 'Step 2: Ban `NOT IN (subquery)` — Always Use `NOT EXISTS` or `LEFT ANTI JOIN`',
            detail:
              '`NOT EXISTS` handles `NULL`s safely and short-circuits on first match without risking an empty result set if one nullable row sneaks in.',
          },
          {
            stepTitle: 'Step 3: Spell Out Explicit Window Frames (`ROWS BETWEEN` vs `RANGE BETWEEN`)',
            detail:
              'Always specify `ROWS BETWEEN ...` on rolling N-row aggregates or `LAST_VALUE(...)` (`ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING`); reserve `RANGE BETWEEN INTERVAL ...` for sparse calendar rolling windows.',
          },
          {
            stepTitle: 'Step 4: Keep Predicates SARGable & Deduplicate Source Before `MERGE`',
            detail:
              'Filter raw columns (`ts >= @start AND ts < @end`), filter non-aggregates in `WHERE` (not `HAVING`), use `UNION ALL` when disjoint, and `QUALIFY ROW_NUMBER() = 1` on `MERGE` sources.',
          },
        ],
      },
      howToApproach: {
        sectionDefinition:
          'What this section is for: Sharpens your eye for spotting hidden SQL logic traps and query-plan inefficiencies during whiteboard or live IDE rounds.',
        clarifyingChecks: [
          'Are join keys guaranteed unique (`1:1`) on at least one side, and can join columns contain `NULL`s?',
          'Could `ORDER BY` inside a window function contain duplicate timestamp ties affecting `ROWS` vs `RANGE`?',
          'Is the table partitioned/clustered on the timestamp column (requiring unwrapped half-open `[start, end)` filters)?',
        ],
        baselineToOptimal:
          'Baseline uses `NOT IN`, implicit `RANGE` frames, `DATE(ts) = ...`, `UNION`, and un-deduplicated `MERGE`. Optimal uses `NOT EXISTS`, explicit `ROWS`/`RANGE` frames, SARGable partition predicates, `UNION ALL`, and deterministic `QUALIFY ROW_NUMBER() = 1` dedupes.',
        commonTraps: [
          'Using `LAST_VALUE(status) OVER (PARTITION BY id ORDER BY ts)` without `UNBOUNDED FOLLOWING`—returning the current row’s own `status` instead of the partition’s final status!',
          'Putting a right-table filter `AND r.status = "PAID"` inside `WHERE` instead of `ON`, silently turning your `LEFT JOIN` into an `INNER JOIN`.',
          'Running `MERGE` against a CDC staging batch that contains 2 updates for the same PK—throwing `UPDATE/DELETE matched multiple source rows`.',
        ],
      },
    },
    items: [
      {
        difficulty: 'Medium',
        conceptTag: 'Join Fan-Out Silently Inflating Aggregations',
        scenarioPrompt:
          'An analyst joins `orders` (`order_id`, `order_total = 100`) directly to `order_shipments` (`order_id`, `shipment_cost`) where split shipments create **3 shipment rows** for `order_id = 501`. Why does `SELECT SUM(o.order_total), SUM(s.shipment_cost)` silently report **`order_total = $300`** instead of `$100`?',
        codeSnippet: `SELECT o.customer_id,\n       SUM(o.order_total) AS gross_rev,\n       SUM(s.shipment_cost) AS ship_cost\nFROM orders o\nLEFT JOIN order_shipments s ON o.order_id = s.order_id\nGROUP BY o.customer_id;`,
        codeLanguage: 'sql',
        options: [
          '**Join fan-out**: joining `orders` (1 row) to `order_shipments` (3 rows) multiplies `o.order_total` 3x before `GROUP BY`; fix by pre-aggregating `order_shipments` to `order_id` grain in a CTE before joining.',
          'PostgreSQL/BigQuery adds `shipment_cost` into `order_total` during `LEFT JOIN`.',
          '`LEFT JOIN` automatically multiplies sums by `COUNT(*)` unless `INNER JOIN` is used.',
          'Replacing `SUM(o.order_total)` with `SUM(DISTINCT o.order_total)` works safely for all customers even when two distinct orders cost `$100`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Whenever a 1:N join occurs before aggregation, parent columns duplicate across every matching child row. Pre-aggregating `order_shipments` (`GROUP BY order_id`) reduces it to `1:1` grain with `orders` cleanly. Note why D is a classic trap: `SUM(DISTINCT o.order_total)` breaks whenever a customer places two separate `$100` orders!',
          whyOptionsFail: [
            'Verified: pre-aggregating child tables to parent grain before joining prevents silent fan-out inflation.',
            'SQL engines preserve column values; row multiplication inflates `SUM`.',
            '`INNER JOIN` exhibits the exact same 3x fan-out.',
            '`SUM(DISTINCT)` collapses legitimate separate `$100` orders placed by the same customer!',
          ],
          interviewerFollowUp:
            'What if you have TWO separate 1:N child tables (`order_payments` and `order_shipments`) and join `orders` to BOTH in the same query?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'NULL Three-Valued Logic (`NOT IN` Returning Zero Rows)',
        scenarioPrompt:
          'You query all active orders whose `coupon_id` is NOT in `expired_coupons`: `SELECT * FROM orders WHERE coupon_id NOT IN (SELECT coupon_id FROM expired_coupons)`. Suddenly `expired_coupons` gets ONE row with `coupon_id = NULL`, and your query returns **ZERO rows**! Why?',
        options: [
          'SQL **three-valued logic**: `id NOT IN (10, NULL)` expands to `id != 10 AND id != NULL`, which evaluates to `UNKNOWN` for every single row—and `WHERE` drops all `UNKNOWN` rows! Use **`NOT EXISTS`** (or `LEFT ANTI JOIN` / `WHERE coupon_id IS NOT NULL`).',
          '`NOT IN` throws a divide-by-zero exception silently.',
          'SQL engines automatically truncate `orders` when any subquery returns `NULL`.',
          'Adding `OR 1 = 1` inside the subquery fixes `NOT IN`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'In SQL, `x != NULL` is `UNKNOWN` (not `TRUE`). Since `TRUE AND UNKNOWN` equals `UNKNOWN`, a single `NULL` anywhere inside a `NOT IN` list poisons the entire predicate for every row. `NOT EXISTS` evaluates existential matching cleanly and never flips to `UNKNOWN` on `NULL` rows.',
          whyOptionsFail: [
            'Verified: always replace `NOT IN (subquery)` with `NOT EXISTS` (or `LEFT JOIN ... WHERE right.pk IS NULL`).',
            'No exception occurs—it silently returns 0 rows!',
            '`orders` is untouched.',
            '`OR 1=1` inside the subquery doesn’t even compile as a scalar list and ruins semantics.',
          ],
          interviewerFollowUp:
            'Notice that `x IN (10, NULL)` *does* still return rows matching `10` (`x = 10 OR UNKNOWN` -> `TRUE`)! Why does `IN` behave asymmetrically from `NOT IN`?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: '`NULL` Semantics in `COUNT(*)`, `JOIN`, and `IS DISTINCT FROM`',
        scenarioPrompt:
          'Two tables `t1` and `t2` each have a nullable `region` column containing `NULL` rows. In SQL, how do `JOIN ON t1.region = t2.region`, `COUNT(*)`, `COUNT(region)`, and `t1.region IS NOT DISTINCT FROM t2.region` behave with `NULL`s?',
        options: [
          '`JOIN ON t1.region = t2.region` **never matches `NULL = NULL`**, `COUNT(*)` counts `NULL` rows while `COUNT(region)` skips them, and **`IS NOT DISTINCT FROM`** treats two `NULL`s as equal (`TRUE`).',
          '`t1.region = t2.region` matches `NULL` to `NULL` automatically in `INNER JOIN`.',
          '`COUNT(region)` and `COUNT(*)` always return identical numbers.',
          '`IS NOT DISTINCT FROM` throws an error on `NULL` inputs.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Standard `=` treats `NULL = NULL` as `UNKNOWN` (preventing false joins on missing keys, though `GROUP BY` and `COUNT(DISTINCT)` *do* group `NULL`s!). Use `IS DISTINCT FROM` / `IS NOT DISTINCT FROM` when comparing nullable attributes for SCD Type 2 change detection.',
          whyOptionsFail: [
            'Verified: `=` ignores `NULL=NULL`, `COUNT(col)` ignores `NULL`, and `IS NOT DISTINCT FROM` safely compares nullable columns.',
            '`NULL = NULL` is `UNKNOWN`, so standard equality joins drop `NULL` keys.',
            '`COUNT(*)` counts rows; `COUNT(col)` counts non-null values.',
            '`IS NOT DISTINCT FROM` is specifically designed in ANSI SQL for null-safe equality.',
          ],
          interviewerFollowUp:
            'Why does a naive SCD Type 2 `WHERE src.city != tgt.city` miss an update when a user fills in `city = "Seattle"` over a previously `NULL` city?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: '`LEFT JOIN` Filter Placement (`WHERE` vs. `ON`)',
        scenarioPrompt:
          'You want **all customers** even if they placed zero orders in March 2026 (`o.order_count = 0`). Why does this query silently drop customers who had no March orders—turning your `LEFT JOIN` into an `INNER JOIN`?',
        codeSnippet: `SELECT c.customer_id, COUNT(o.order_id) AS march_orders\nFROM customers c\nLEFT JOIN orders o ON c.customer_id = o.customer_id\nWHERE o.order_date >= '2026-03-01'\nGROUP BY c.customer_id;`,
        codeLanguage: 'sql',
        options: [
          'Filtering **`o.order_date >= "2026-03-01"` inside `WHERE`** rejects unmatched `LEFT JOIN` rows where `o.order_date` is `NULL` (`NULL >= date` -> `UNKNOWN`). Moving that predicate into **`ON`** preserves unmatched customers with `0` count.',
          '`COUNT(o.order_id)` drops customers with 0 orders.',
          '`LEFT JOIN` never keeps customers without orders in SQL.',
          '`GROUP BY c.customer_id` forces an `INNER JOIN`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`LEFT JOIN` evaluates `ON` *during* matching (still emitting left rows when `ON` fails) and evaluates `WHERE` *after* the join (stripping any row where right-side columns became `NULL`). Always put right-table conditions inside `ON` (or `WHERE (o.order_id IS NULL OR ...)`).',
          whyOptionsFail: [
            'Verified: filtering a right-hand `LEFT JOIN` column in `WHERE` silently kills `NULL`-padded rows unless `OR o.col IS NULL` is added or the filter moves to `ON`.',
            '`COUNT(o.order_id)` cleanly returns `0` for `NULL` padded rows.',
            '`LEFT JOIN` specifically preserves unmatched left rows.',
            '`GROUP BY` preserves every `0`-count group cleanly.',
          ],
          interviewerFollowUp:
            'Wait: if you move `o.order_date >= "2026-03-01"` into `ON`, why must the `COUNT(...)` still be `COUNT(o.order_id)` and **NOT `COUNT(*)`**?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Default Window Frame `RANGE` Peer-Tie Trap',
        scenarioPrompt:
          'You compute a running balance per user via `SUM(amount) OVER (PARTITION BY user_id ORDER BY tx_date)`. Two transactions share the exact same `tx_date = "2026-03-10"` (`+50` and `+30`). Instead of showing `50` then `80`, **BOTH rows show `80`**! Why?',
        options: [
          'When `ORDER BY` is present without an explicit frame, SQL defaults to **`RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`**, grouping all **peer ties** (`tx_date = "2026-03-10"`) together! Adding **`ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`** (or adding a tie-breaker like `tx_id`) separates them.',
          'BigQuery/Snowflake randomly swaps rows with identical dates.',
          '`SUM()` ignores `PARTITION BY` when dates tie.',
          '`ORDER BY tx_date` calculates a grand total across all future dates.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Most engineers assume `OVER (ORDER BY x)` defaults to row-by-row accumulation (`ROWS`). In ANSI SQL, the default frame is `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`—meaning ties on `ORDER BY x` share the exact same logical peer frame and receive identical cumulative totals!',
          whyOptionsFail: [
            'Verified: explicit `ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW` avoids peer-tie inflation.',
            'Even deterministic sorting still groups ties under default `RANGE` mode.',
            '`PARTITION BY` stays intact; peer ties within the same partition sum together.',
            'Future dates (`> current row`) are excluded; only tied peers on `tx_date` combine.',
          ],
          interviewerFollowUp:
            'Conversely, when IS **`RANGE BETWEEN INTERVAL 7 DAY PRECEDING AND CURRENT ROW`** genuinely *superior* to `ROWS BETWEEN 6 PRECEDING AND CURRENT ROW`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: '`LAST_VALUE()` Window Frame Pitfall',
        scenarioPrompt:
          'An engineer wants each user’s **most recent subscription plan** attached to every historical event using `LAST_VALUE(plan) OVER (PARTITION BY user_id ORDER BY event_ts)`. Every row ends up showing its **OWN current `plan`** instead of the final `plan`! Why?',
        codeSnippet: `SELECT user_id, event_ts, plan,\n  LAST_VALUE(plan) OVER (PARTITION BY user_id ORDER BY event_ts) AS latest_plan\nFROM sub_events;`,
        codeLanguage: 'sql',
        options: [
          'Because the default window frame ends at **`CURRENT ROW`**, so `LAST_VALUE` can’t see past the current row! Specify **`ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING`** (or use `FIRST_VALUE(plan) OVER (... ORDER BY event_ts DESC)`).',
          '`LAST_VALUE` is deprecated and always returns the first value.',
          '`ORDER BY event_ts` must be `DESC` for `LAST_VALUE` to read ahead.',
          '`PARTITION BY user_id` resets `LAST_VALUE` to `NULL`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Because any window clause containing `ORDER BY` defaults its upper bound to `CURRENT ROW`, `LAST_VALUE` sees only `[start .. current row]` and therefore echoes the current row itself! Expanding the frame to `UNBOUNDED FOLLOWING`—or flipping `ORDER BY event_ts DESC` with `FIRST_VALUE`—fixes it immediately.',
          whyOptionsFail: [
            'Verified: `ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING` lets `LAST_VALUE` scan to the partition end.',
            '`LAST_VALUE` works perfectly with an explicit full-partition frame.',
            '`ORDER BY DESC` without widening the frame still stops at `CURRENT ROW` (returning current row again!).',
            '`PARTITION BY` groups rows cleanly.',
          ],
          interviewerFollowUp:
            'If `latest_plan` on the final row might be `NULL` and you want the last **non-null** plan, what BigQuery/Snowflake keyword inside `LAST_VALUE` solves that cleanly?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Sparse Calendar Rolling Windows (`ROWS` vs. `RANGE INTERVAL`)',
        scenarioPrompt:
          'A merchant has sales only on Monday (`$100`), Thursday (`$50`), and the next Friday (`$200`)—with zero rows stored for empty days! You need a **true 7-day rolling revenue total** per sale date. Why does `ROWS BETWEEN 6 PRECEDING AND CURRENT ROW` return wrong numbers here, and what replaces it?',
        options: [
          '`ROWS 6 PRECEDING` blindly counts the **last 6 physical rows** regardless of calendar gaps (pulling in sales from 3 weeks ago!). Use **`RANGE BETWEEN INTERVAL 6 DAY PRECEDING AND CURRENT ROW`** (converting `dt` to epoch days/seconds if needed).',
          '`ROWS 6 PRECEDING` only works on Monday.',
          '`RANGE` ignores `PARTITION BY merchant_id`.',
          'Add `LIMIT 7` at the end of the query.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Physical `ROWS` frames misbehave whenever calendar days are missing from sparse fact tables. Logical **`RANGE`** frames measure actual date/numeric intervals (`UNIX_DATE(dt)` or `INTERVAL 6 DAY`), or else you must first left-join a dense `calendar_dim` spine.',
          whyOptionsFail: [
            'Verified: `RANGE` interval frames (or joining a dense date spine first) handle sparse missing days accurately.',
            '`ROWS` counts row positions regardless of weekday.',
            '`RANGE` respects `PARTITION BY` normally.',
            '`LIMIT 7` truncates output rows.',
          ],
          interviewerFollowUp:
            'Wait: if you want a 7-day rolling chart that STILL outputs a point on Tuesday/Wednesday when zero sales occurred, why is a **Date Spine `LEFT JOIN`** still necessary over `RANGE` alone?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'SQL Sessionization (`LAG` + Cumulative `SUM` Boundary)',
        scenarioPrompt:
          'You have `user_events(user_id, event_ts)` and define a new browsing session whenever **more than 30 minutes** pass since the user’s previous event. Which classic two-step SQL window pattern assigns sequential `session_num` (`1, 2, 3...`) in a single scan?',
        options: [
          '1) Compute `is_new = CASE WHEN TIMESTAMP_DIFF(event_ts, LAG(event_ts) OVER (PARTITION BY user_id ORDER BY event_ts), MINUTE) > 30 OR LAG(...) IS NULL THEN 1 ELSE 0 END`, then 2) take **`SUM(is_new) OVER (PARTITION BY user_id ORDER BY event_ts ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)`**.',
          'Run `GROUP BY user_id, FLOOR(UNIX_SECONDS(event_ts) / 1800)`.',
          'Use a self-join `a.event_ts BETWEEN b.event_ts AND b.event_ts + 30m` without windowing.',
          'Call `DENSE_RANK() OVER (PARTITION BY user_id ORDER BY event_ts)`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Marking session-start boundaries (`0/1` flag via `LAG`) followed by a cumulative `SUM(flag)` monotonically increments the session counter strictly on gaps `> 30 min` in `O(N log N)` single sort per user.',
          whyOptionsFail: [
            'Verified: `LAG` boundary flag + running `SUM` is the canonical SQL sessionization pattern.',
            'Fixed 30-minute clock buckets (`12:00–12:30`) split an active session at `12:29 -> 12:31` arbitrarily!',
            'Inequality self-joins explode to `O(N^2)` and don’t chain connected gaps cleanly.',
            '`DENSE_RANK` assigns a new rank to every single distinct timestamp!',
          ],
          interviewerFollowUp:
            'How do you adapt this `LAG` + `SUM` query if a single session ALSO caps at **2 hours max duration** even with continuous clicks every 5 minutes?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Gap-and-Islands Consecutive Streak Detection',
        scenarioPrompt:
          'Given distinct `(user_id, login_date)` rows (`2026-03-01, 03-02, 03-03, 03-06, 03-07`), you must find each user’s **longest consecutive daily login streak** (`3 days` for Mar 1–3). Which invariant groups consecutive dates into the same island key?',
        options: [
          'Subtract `ROW_NUMBER()` days from `login_date`: **`DATE_SUB(login_date, INTERVAL ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY login_date) DAY) AS island_key`**—every consecutive date produces the exact same constant `island_key`!',
          'Use `GROUP BY MONTH(login_date)`.',
          'Take `MAX(login_date) - MIN(login_date)` directly per user.',
          'Use `NTILE(5) OVER (ORDER BY login_date)`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'When `login_date` increases by `+1 day` AND `ROW_NUMBER()` increases by `+1`, their difference `login_date - row_number` stays **invariant** across the whole consecutive streak (`03-01 - 1 = 02-28`, `03-02 - 2 = 02-28`, `03-03 - 3 = 02-28`), jumping forward whenever a gap appears (`03-06 - 4 = 03-02`)!',
          whyOptionsFail: [
            'Verified: `date - ROW_NUMBER()` (or `DENSE_RANK()` if duplicate same-day rows exist!) is the cleanest Gap-and-Islands invariant.',
            'Month boundaries split streaks like Mar 30 – Apr 3.',
            '`MAX - MIN` spans across inactive gaps (`03-07 - 03-01 = 6`).',
            '`NTILE` splits rows into equal count buckets, ignoring date gaps.',
          ],
          interviewerFollowUp:
            'What breaks `date - ROW_NUMBER()` if a user logs in **twice on `2026-03-02`**, and how does swapping `ROW_NUMBER()` for `DENSE_RANK()` (or pre-distincting dates) fix it?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Merging Overlapping Date/Time Intervals in SQL',
        scenarioPrompt:
          'Subscription periods for `user_id = 7` overlap: `[Jan 1–Jan 15]`, `[Jan 10–Jan 25]`, `[Feb 1–Feb 10]`. You must merge overlapping ranges into `[Jan 1–Jan 25]` and `[Feb 1–Feb 10]`. Which window trick detects a brand-new merged interval cleanly?',
        options: [
          'Compute `prev_max_end = MAX(end_dt) OVER (PARTITION BY user_id ORDER BY start_dt, end_dt ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING)`: start a new merged island (`flag = 1`) whenever `start_dt > prev_max_end` (or `NULL`), then `SUM(flag)` and take `MIN(start_dt), MAX(end_dt)`.',
          'Compare `start_dt > LAG(end_dt)` only against the single immediately preceding row.',
          'Run `SELECT DISTINCT start_dt, end_dt`.',
          'Group strictly by `start_dt`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Look closely at why `LAG(end_dt)` fails! If Interval 1 is `[Jan 1–Jan 30]`, Interval 2 is a short nested `[Jan 5–Jan 10]`, and Interval 3 is `[Jan 15–Jan 20]`, comparing Interval 3 against `LAG(end_dt) = Jan 10` falsely splits `[Jan 15–Jan 20]` even though Interval 1 (`Jan 30`) still covers it! Running `MAX(end_dt)` up to `1 PRECEDING` handles nested intervals 100% accurately.',
          whyOptionsFail: [
            'Verified: running `MAX(end_dt)` up to `1 PRECEDING` + cumulative `SUM` merges nested and chained intervals cleanly.',
            '`LAG(end_dt)` breaks whenever a short interval sits wholly inside an earlier long interval!',
            'Does not merge overlaps.',
            'Ignores overlaps completely.',
          ],
          interviewerFollowUp:
            'How would you adjust `start_dt > prev_max_end` if **adjacent** intervals touching at boundaries (`[Jan 1–Jan 10]` and `[Jan 11–Jan 20]`) should ALSO merge into one continuous interval?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Idempotent Deduplication & Deterministic Tie-Breaking (`QUALIFY`)',
        scenarioPrompt:
          'You deduplicate an append-only `raw_events` staging table using `QUALIFY ROW_NUMBER() OVER (PARTITION BY event_id ORDER BY ingested_ts DESC) = 1`. Occasionally, duplicate Kafka deliveries arrive in the **same microsecond** (`ingested_ts` ties!), causing backfills to pick different winner rows between runs. Fix?',
        options: [
          'Add deterministic tie-breaker columns to `ORDER BY` (e.g., `ORDER BY ingested_ts DESC, kafka_offset DESC, payload_hash ASC`) so `ROW_NUMBER()` is 100% deterministic and idempotent across replays.',
          'Replace `ROW_NUMBER()` with `RANK()`.',
          'Remove `ORDER BY` inside `OVER (...)` so Spark skips sorting.',
          'Wrap the query in `SELECT DISTINCT *`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Non-deterministic `ORDER BY` ties cause flaky downstream assertions and non-idempotent backfills. Adding an explicit monotonic tie-breaker (`lsn`, `kafka_offset`, or content hash) guarantees identical replay output every run.',
          whyOptionsFail: [
            'Verified: deterministic `ORDER BY` tie-breakers guarantee idempotent deduplication.',
            '`RANK()` emits **multiple** rows (`rank = 1`) whenever timestamps tie—leaving duplicates in the table!',
            'Removing `ORDER BY` makes kept row selection completely arbitrary.',
            '`DISTINCT *` fails if metadata columns (`ingested_ts`, `batch_id`) differ across duplicates.',
          ],
          interviewerFollowUp:
            'Notice in Snowflake/BigQuery, why can **`ARRAY_AGG(t ORDER BY ... LIMIT 1)[OFFSET(0)]`** or `ANY_VALUE` / `ARG_MAX` sometimes out-perform `ROW_NUMBER() = 1` on skewed giant tables?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: '`MERGE` Multiple Source Row Match Failure',
        scenarioPrompt:
          'A nightly `MERGE INTO dim_customers tgt USING stg_updates src ON tgt.customer_id = src.customer_id WHEN MATCHED THEN UPDATE ...` job crashes randomly on busy days with: **`UPDATE/MERGE must match at most one source row for each target row`**! What caused this?',
        options: [
          '`stg_updates` contained **2+ rows with the same `customer_id`** (e.g. a customer updated their profile twice in one day), making SQL’s single-row `MERGE` target update ambiguous! Deduplicate `stg_updates` via `QUALIFY ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY updated_at DESC) = 1` first.',
          '`dim_customers` cannot have a `PRIMARY KEY` during `MERGE`.',
          '`MERGE` only works when `stg_updates` has fewer than 1,000 rows.',
          'The target table lacked a `WHERE` clause after `USING`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'SQL standard `MERGE` forbids updating/deleting the same target row twice in a single statement because outcome order would be non-deterministic. Always deduplicate the `USING` source CTE to the exact target grain (`customer_id`) before executing `MERGE`.',
          whyOptionsFail: [
            'Verified: always deduplicate `MERGE` source batches to 1 row per join key first.',
            'Target uniqueness actually helps; *source* multiplicity causes the ambiguity error.',
            '`MERGE` handles millions/billions of rows cleanly.',
            'Filter predicates belong in `ON` or `USING` subquery.',
          ],
          interviewerFollowUp:
            'What happens in **Snowflake/BigQuery** if `src` is unique, yet **`tgt`** accidentally already had 2 duplicate rows for `customer_id = 42`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Non-SARGable Predicate Breaking Partition Pruning',
        scenarioPrompt:
          'Your `events` table is 20 TB, partitioned by `DATE(event_ts)` (`event_ts` is `TIMESTAMP`). Analyst A runs `WHERE DATE(event_ts) = "2026-03-31"` and scans **all 20 TB**; Analyst B runs `WHERE event_ts >= "2026-03-31 00:00:00" AND event_ts < "2026-04-01 00:00:00"` and scans **only 50 GB**! Why?',
        options: [
          'Wrapping the partitioned/indexed column in a function (`DATE(event_ts)`) makes the predicate **non-SARGable** on engines that can’t invert arbitrary UDFs during partition planning, forcing a full 20 TB scan—whereas half-open range bounds keep pruning intact.',
          'BigQuery/Spark cannot filter equality (`=`) on `DATE` values.',
          'Analyst B’s `<` operator automatically adds `LIMIT 1000`.',
          '`DATE(event_ts)` converts UTC timestamps into local Pacific strings.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '**SARGable** ("Search ARGument-able") predicates avoid mutating the indexed/partitioned column inside functions (`YEAR(dt)`, `LOWER(id)`, `col + 1 = 5`). Half-open `[start, end)` bounds also avoid the `23:59:59` microsecond-truncation bug (`23:59:59.999999` missed by `<= 23:59:59`)!',
          whyOptionsFail: [
            'Verified: unwrapped half-open `[start, end)` predicates preserve partition/index pruning and handle sub-second timestamps cleanly.',
            'Equality on raw `DATE` columns prunes great when the partition column itself is `event_date` (unwrapped!).',
            'Half-open `<` returns 100% of matching rows accurately.',
            'Default `DATE(ts)` uses UTC unless a timezone is supplied, still breaking index/partition pushdown on many engines.',
          ],
          interviewerFollowUp:
            'Why is `WHERE event_ts >= "2026-03-31" AND event_ts < "2026-04-01"` ALSO safer than `BETWEEN "2026-03-31 00:00:00" AND "2026-03-31 23:59:59"`?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: '`UNION` vs. `UNION ALL` Distributed Shuffle Cost',
        scenarioPrompt:
          'You combine `orders_2025` (5B rows) and `orders_2026` (2B rows) where rows are already completely disjoint across years. Why does writing `UNION` instead of **`UNION ALL`** slow the query down 10x?',
        options: [
          '`UNION` forces a massive cluster-wide **distinct-sort/hash deduplication shuffle across all 7B rows**, whereas **`UNION ALL`** simply streams/concatenates partitions with zero deduplication shuffle.',
          '`UNION` performs a `CROSS JOIN` between the two years.',
          '`UNION ALL` drops duplicate primary keys automatically.',
          '`UNION` converts `orders_2026` columns to `STRING`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'In SQL, `UNION` means `UNION DISTINCT`—requiring the engine to compare every single row across all combined tables via heavy hash/sort shuffles. Always default to `UNION ALL` unless cross-branch deduplication is explicitly required.',
          whyOptionsFail: [
            'Verified: `UNION` triggers an expensive global `DISTINCT` shuffle; `UNION ALL` concatenates cheaply.',
            'Neither is a `CROSS JOIN`.',
            '`UNION ALL` keeps all rows without deduplication.',
            'Both align column types per SQL typing rules.',
          ],
          interviewerFollowUp:
            'When you actually DO need deduplicated union across two tables (`t_old` and `t_new`) where `id` is the primary key, why does `t_new UNION ALL (t_old WHERE NOT EXISTS in t_new)` often outperform `UNION`?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: '`WHERE` Pre-Filtering vs. `HAVING` Post-Aggregation',
        scenarioPrompt:
          'A query computes `SELECT country, COUNT(*) FROM clicks GROUP BY country HAVING country IN ("US", "CA")` on 10B global clicks. Why is putting `country IN ("US", "CA")` in **`WHERE`** dramatically cheaper?',
        options: [
          '**`WHERE` filters rows BEFORE `GROUP BY`**, allowing partition/Zone Map pruning and avoiding shuffling 90% of irrelevant countries across the network—whereas `HAVING` evaluates *after* shuffling and aggregating all countries.',
          '`HAVING` cannot filter string columns in ANSI SQL.',
          '`WHERE` automatically caches results on disk forever.',
          '`HAVING` runs before `FROM`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Although smart optimizers try to push simple `HAVING` key predicates down into `WHERE`, non-trivial expressions or complex CTEs can block pushdown. Putting row-level predicates explicitly in `WHERE` and reserving `HAVING` strictly for aggregate conditions (`HAVING COUNT(*) > 100`) guarantees early pruning and minimal shuffle.',
          whyOptionsFail: [
            'Verified: filter row predicates in `WHERE` before `GROUP BY` shuffles; reserve `HAVING` for aggregate filters.',
            '`HAVING` works on group keys, just later in logical execution order.',
            'Unrelated.',
            'Logical order is `FROM -> WHERE -> GROUP BY -> HAVING -> WINDOW -> QUALIFY -> SELECT`.',
          ],
          interviewerFollowUp:
            'Where in that logical execution order does **`QUALIFY`** sit relative to `GROUP BY`, `HAVING`, and `SELECT` aliases?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Decorrelating Correlated Subqueries',
        scenarioPrompt:
          'This query takes 25 minutes on a 50M-row `orders` table because the correlated subquery runs per outer row (or forces an expensive nested-loop plan): `SELECT * FROM orders o WHERE o.amount > (SELECT AVG(amount) FROM orders i WHERE i.customer_id = o.customer_id)`. How do you rewrite it into a single pass?',
        options: [
          'Replace the correlated subquery with an analytic window function: **`AVG(amount) OVER (PARTITION BY customer_id)`** (evaluated via **`QUALIFY amount > AVG(amount) OVER (PARTITION BY customer_id)`** in one pass!).',
          'Add `ORDER BY o.amount` inside the subquery.',
          'Change `>` to `>=` inside `WHERE`.',
          'Wrap the correlated subquery in `DISTINCT`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Correlated scalar subqueries conceptually execute per outer row (and risk `O(N^2)` nested loops if an optimizer fails to decorrelate). Using `AVG(amount) OVER (PARTITION BY customer_id)` + `QUALIFY` scans `orders` cleanly in a single partitioned pass!',
          whyOptionsFail: [
            'Verified: window functions + `QUALIFY` decorrelate per-group comparisons into a clean single-scan plan.',
            'Sorting inside the subquery wastes CPU without removing correlation.',
            'Comparison operator doesn’t change execution plan.',
            'Unrelated.',
          ],
          interviewerFollowUp:
            'What if the subquery aggregates a **different** table (`SELECT * FROM customers c WHERE (SELECT SUM(amount) FROM orders o WHERE o.customer_id = c.id) > 1000`)—how do you decorrelate that cleanly?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: '`EXISTS` Semi-Join vs. `JOIN` + `DISTINCT` Trap',
        scenarioPrompt:
          'You want all `users` who have placed **at least one** high-value order (`amount >= 500`). Engineer A writes `SELECT DISTINCT u.* FROM users u JOIN orders o ON u.id = o.user_id WHERE o.amount >= 500`; Engineer B writes `SELECT * FROM users u WHERE EXISTS (SELECT 1 FROM orders o WHERE o.user_id = u.id AND o.amount >= 500)`. Why is **Engineer B’s `EXISTS` semi-join** cleaner and faster?',
        options: [
          '**`EXISTS` performs a semi-join** that stops scanning `orders` on the first match per user without fanning out `u.*` rows or forcing an expensive global `SELECT DISTINCT u.*` deduplication shuffle across wide user columns!',
          '`EXISTS` ignores indexes on `orders`.',
          '`SELECT DISTINCT u.*` runs faster when `u` has 80 text/JSON columns.',
          '`EXISTS` automatically returns duplicate users if they placed 5 orders.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Joining `users` to `orders` multiplies wide `users` rows by `N` matching orders and then has to hash/sort all 80 columns of `u.*` in `DISTINCT` to collapse them back! `EXISTS` (semi-join) preserves `users` cardinality natively and short-circuits on the first matching order.',
          whyOptionsFail: [
            'Verified: `EXISTS` semi-joins preserve left cardinality without `DISTINCT` fan-out overhead.',
            'Optimizers execute `EXISTS` as efficient semi-joins or index probes.',
            'Hashing 80 wide columns in `DISTINCT` is very expensive.',
            '`EXISTS` returns boolean per row in `users`—never duplicating `users`.',
          ],
          interviewerFollowUp:
            'Wait: what happens to `SELECT DISTINCT u.*` if `users` has an `ARRAY` or `STRUCT` column in Postgres/BigQuery—another reason `EXISTS` wins?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Exact `COUNT(DISTINCT)` Memory Explosion vs. HyperLogLog',
        scenarioPrompt:
          'A dashboard computes **rolling 30-day Unique Active Visitors (`COUNT(DISTINCT user_id)`)** across 2 billion daily click events—and blows BigQuery/Spark memory budgets every morning! Why is exact `COUNT(DISTINCT)` so expensive, and what scales 50x cheaper?',
        options: [
          'Exact `COUNT(DISTINCT)` cannot do partial pre-aggregation cleanly across days (must shuffle/hash all raw `user_id`s into huge sets). Using **HyperLogLog (`APPROX_COUNT_DISTINCT` / `HLL_COUNT.INIT` + `MERGE`)** uses `~1–2 KB` fixed sketch memory per day with `<1%` error and merges rollups incrementally!',
          'Replace `COUNT(DISTINCT user_id)` with `SUM(user_id)`.',
          'Use `COUNT(*)` instead.',
          'Exact `COUNT(DISTINCT)` only works on `INT32` columns.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`SUM` and `COUNT` are linearly additive across pre-aggregated daily tables; exact `COUNT(DISTINCT)` is **not** additive (`day1_uniques + day2_uniques` double-counts returning users!). **HyperLogLog (HLL) sketches** *are* mergeable monoids (`O(1)` bytes per day) enabling instant 7d/30d/90d rollups in milliseconds.',
          whyOptionsFail: [
            'Verified: HLL sketches make distinct-count rollups mergeable and bounded-memory (`~KB` vs `TB` shuffle).',
            'Summing IDs is meaningless.',
            '`COUNT(*)` counts page views, not unique users.',
            'Works on any hashable type, just high memory/shuffle cost.',
          ],
          interviewerFollowUp:
            'When would **HyperLogLog (`~0.8%` error)** be **unacceptable** (requiring exact `COUNT(DISTINCT)` or roaring bitmaps instead)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'SQL Logical Execution Order (`QUALIFY` & Alias Scope)',
        scenarioPrompt:
          'In BigQuery/Snowflake/DuckDB, why does `SELECT user_id, ROW_NUMBER() OVER (...) AS rn FROM events WHERE rn = 1` fail with **`Unrecognized name: rn`**, whereas switching `WHERE` to **`QUALIFY`** succeeds?',
        options: [
          'SQL evaluates **`FROM -> JOIN -> WHERE -> GROUP BY -> HAVING -> WINDOW -> QUALIFY -> SELECT -> ORDER BY -> LIMIT`**: `WHERE` executes *before* window functions and `SELECT` aliases exist, whereas `QUALIFY` runs right *after* window computation!',
          '`QUALIFY` converts `WHERE` into a `LEFT JOIN`.',
          'SQL forbids naming any column `rn`.',
          '`SELECT` executes before `FROM` in cloud warehouses.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Understanding SQL logical execution order explains why `WHERE` can’t see window functions or `SELECT` aliases, why `GROUP BY` can’t see window outputs, and why `QUALIFY` cleanly replaces verbose `SELECT * FROM (SELECT ..., ROW_NUMBER() ...) WHERE rn = 1` CTEs!',
          whyOptionsFail: [
            'Verified: `QUALIFY` sits immediately after window evaluation in SQL execution order.',
            '`QUALIFY` filters post-window rows without altering joins.',
            '`rn` is a completely valid alias.',
            '`FROM` always runs first logically.',
          ],
          interviewerFollowUp:
            'Because `QUALIFY` runs *after* `WHERE` and `GROUP BY`, what happens if you write BOTH `GROUP BY user_id` and `QUALIFY ROW_NUMBER() OVER (ORDER BY SUM(spend) DESC) <= 10` in the same query?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Columnar `SELECT *` Anti-Pattern & Projection Cost',
        scenarioPrompt:
          'In BigQuery/Athena/Snowflake on a 200-column, 50 TB table, an analyst runs `SELECT * FROM events WHERE event_date = "2026-03-31" LIMIT 10` just to peek at 2 columns (`user_id`, `status`). Why does `LIMIT 10` **NOT** prevent a massive scan bill?',
        options: [
          'Columnar pricing & I/O scan **every selected column (`*` = all 200 columns!)** across the full matching partition (`event_date = "2026-03-31"`), and `LIMIT 10` does NOT stop full column reads when partition/clustering predicates scan shards—explicitly projecting **`SELECT user_id, status`** cuts bytes scanned by ~99%!',
          '`LIMIT 10` causes BigQuery to scan the entire 50 TB history across all dates.',
          '`SELECT *` automatically caches results for free for all users forever.',
          'Explicitly listing 2 columns costs 2x more than `SELECT *`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'In columnar storage, every column listed in `SELECT` adds its Column Chunks to bytes read/billed. Selecting `*` reads heavy JSON/payload columns you don’t even inspect, and `LIMIT 10` only caps returned rows *after* scanning partitions (unless using storage preview APIs).',
          whyOptionsFail: [
            'Verified: always project only required columns; `SELECT *` + `LIMIT` still scans wide columns across the partition.',
            'Partition filter `event_date = "2026-03-31"` still prunes dates, yet `*` scans all 200 columns of that day.',
            'First execution bills full scanned bytes.',
            'Selecting 2 of 200 columns shrinks scanned bytes dramatically (~99% savings).',
          ],
          interviewerFollowUp:
            'How do **BigQuery Preview (`bq head` / Table Preview)** and `TABLESAMPLE SYSTEM (1 PERCENT)` avoid paying full scan costs during exploration?',
        },
      },
    ],
  }),

  buildMcqSet({
    id: 'mcq-concepts-04',
    setNumber: 51,
    trackId: 'concepts',
    trackSetIndex: 4,
    title: '4. Data Modeling & Lakehouse Table Management',
    focusSummary:
      'Star vs. snowflake schemas, fact grain & fact types, SCD Types 1/2/3 & late-arriving data, surrogate vs. natural keys, and Iceberg/Delta/Hudi maintenance.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition:
          'What this section is for: Bridges dimensional modeling fundamentals (Kimball grain, fact types, SCDs, surrogate keys) with modern open-lakehouse table internals (Iceberg/Delta/Hudi maintenance).',
        explanation:
          'Great data engineers design **semantic clarity** on top of **reliable storage mechanics**. At the warehouse modeling layer, choosing explicit **fact grain**, matching **transactional / periodic snapshot / accumulating snapshot** fact patterns, tracking attribute history with **SCD Types 1/2/3**, and decoupling **surrogate keys** prevent broken KPIs and late-arriving-data bugs. Underneath in the lakehouse, **Iceberg / Delta Lake / Hudi** keep those tables ACID-safe via **hidden partitioning**, **field-ID schema evolution**, **CoW vs. MoR compaction**, and safe **time-travel / `VACUUM`** retention.',
        keyTerms: [
          {
            term: 'Fact Grain & Fact Table Types',
            definition:
              '**Grain** defines exactly what 1 row represents (e.g., 1 order line-item). **Transactional** facts record immutable events; **Periodic Snapshot** records regular intervals (daily balances); **Accumulating Snapshot** tracks lifecycle milestones updated in-place (`ordered -> shipped -> delivered`).',
          },
          {
            term: 'SCD Types 1, 2 & 3 + Surrogate Keys',
            definition:
              '**Type 1** overwrites (no history); **Type 2** opens new versioned rows (`valid_from`, `valid_to`, `is_current`) keyed by unique **surrogate keys**; **Type 3** stores `prev_value` column. Surrogate keys isolate warehouse joins from natural-key collisions/changes.',
          },
          {
            term: 'Copy-on-Write (CoW) vs. Merge-on-Read (MoR)',
            definition:
              '**CoW** rewrites whole Parquet files on `UPDATE`/`DELETE` (fast reads, high write amplification); **MoR** writes lightweight **Deletion Vectors / Position Deletes** + delta files merged asynchronously via **compaction (`OPTIMIZE`)**.',
          },
          {
            term: 'Iceberg Hidden Partitioning & Partition Evolution',
            definition:
              'Deriving partitions via metadata transforms (`days(event_ts)`) without extra columns—plus changing `month -> day` specs via `spec_id` metadata with **zero petabyte rewrites**.',
          },
        ],
      },
      workedExample: {
        sectionDefinition:
          'What this section is for: Shows how late-arriving dimension/fact data and Iceberg MoR compaction interact in a real e-commerce model.',
        title: 'SCD Type 2 Late-Arriving Fact + MoR Lakehouse Compaction',
        input:
          'Order `#88` arrives (`event_ts = Mar 10`, `customer_nat_id = C99`) BEFORE `dim_customer` receives `C99`’s nightly signup batch! Later, `dim_customer` backfills `C99` and `OPTIMIZE` + `VACUUM` run on the Iceberg/Delta table.',
        transformation:
          '1) On arrival, `fact_orders` assigns temporary placeholder surrogate key `sk = -1` (Unknown Customer) or stubs a skeleton row, then backfills `sk = sk(C99, Mar 10)` once `dim_customer` lands.\n2) Frequent updates use **MoR Deletion Vectors** (<2s writes), compacted hourly via `OPTIMIZE`, while `VACUUM RETAIN 168 HOURS` protects active 2-hour queries from `FileNotFoundException`.',
        output:
          'Zero dropped late facts, accurate historical SCD2 attribution, fast CDC upserts, and zero broken active reads.',
      },
      howToDoIt: {
        sectionDefinition:
          'What this section is for: Gives a step-by-step blueprint for modeling Kimball schemas cleanly and operating Iceberg/Delta lakehouse tables safely.',
        steps: [
          {
            stepTitle: 'Step 1: Declare One Strict Grain & Pick the Right Fact Pattern',
            detail:
              'Never mix header and line-item rows in one fact table. Pick **Transactional** for events, **Periodic Snapshot** for semi-additive balances, **Accumulating Snapshot** for workflow pipelines, and **Factless** for coverage/attendance.',
          },
          {
            stepTitle: 'Step 2: Use Surrogate Keys + SCD Type 2 for Historical Truth',
            detail:
              'Keep natural business keys as attributes and join facts to dimensions via deterministic **surrogate keys** (`sk`) so SCD2 historical versions and multi-source merges never collide.',
          },
          {
            stepTitle: 'Step 3: Leverage Iceberg Field IDs, Hidden Partitioning & Partition Evolution',
            detail:
              'Track columns by immutable `field_id` (preventing Hive zombie-column bugs), partition via transforms (`days(ts)`), and evolve specs without rewriting historical terabytes.',
          },
          {
            stepTitle: 'Step 4: Pair MoR Updates With Scheduled Compaction + Safe `VACUUM` Windows',
            detail:
              'Enable Deletion Vectors (MoR) for frequent CDC `MERGE`s, schedule `OPTIMIZE` + `expire_snapshots` + `rewrite_manifests`, and keep `VACUUM` retention strictly above max running query + Time Travel SLAs.',
          },
        ],
      },
      howToApproach: {
        sectionDefinition:
          'What this section is for: Equips you to defend modeling trade-offs and lakehouse operational invariants under senior interview probing.',
        clarifyingChecks: [
          'Do analysts need point-in-time historical dimension attributes (`SCD Type 2`) or only current state (`SCD Type 1`)?',
          'Are metrics fully additive (`revenue`) or semi-additive (`account_balance` — never `SUM` across dates!)?',
          'How frequent are `MERGE`/`DELETE` mutations (CoW vs MoR), and what is the longest read query before `VACUUM`?',
        ],
        baselineToOptimal:
          'Baseline mixes grains, overwrites history with Type 1, joins on mutable natural keys, and runs `VACUUM RETAIN 0 HOURS` over Hive-partitioned Parquet. Optimal enforces single-grain Star/OBT schemas with SCD2 surrogate keys on Iceberg/Delta MoR tables with automated compaction and safe retention.',
        commonTraps: [
          'Summing a **Periodic Snapshot** `inventory_on_hand` or `account_balance` across 30 days (`SUM(balance)` over a month multiplies true inventory by 30x!).',
          'Running `VACUUM RETAIN 0 HOURS` right after `OPTIMIZE`—deleting files still read by active 2-hour queries (`FileNotFoundException`) and wiping Time Travel.',
          'Dropping a column in plain Hive/Parquet and re-adding the same column name later, resurrecting old historical values ("Zombie Column" bug avoided by Iceberg `field_id`).',
        ],
      },
    },
    items: [
      {
        difficulty: 'Easy',
        conceptTag: 'Star Schema vs. Snowflake Schema vs. One Big Table (OBT)',
        scenarioPrompt:
          'When modeling an analytical BI warehouse (BigQuery/Snowflake) for self-serve Looker/Tableau users, why do teams prefer a **Star Schema** (or denormalized **OBT** in Gold) over a deeply normalized **Snowflake Schema** (`fact_sales -> dim_product -> dim_subcategory -> dim_category -> dim_department`)?',
        options: [
          '**Star Schema** denormalizes dimension hierarchies into flat `dim_*` tables so BI queries require simple 1-hop joins (and **OBT** pre-joins them for zero-join scans)—whereas **Snowflake Schemas** force 4–6 multi-hop joins that slow queries and confuse self-serve analysts.',
          'Snowflake Schemas only run on Snowflake Cloud, never BigQuery.',
          'Star Schemas forbid `FOREIGN KEY` relationships.',
          'Deeply normalized Snowflake Schemas always use fewer `JOIN`s than Star Schemas.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Columnar warehouses compress repeated dimension strings (`category = "Electronics"`) aggressively via RLE/dictionary encoding—so disk savings from normalizing `dim_product -> dim_category` are tiny compared to the join latency and usability pain of 5-hop snowflake chains.',
          whyOptionsFail: [
            'Verified: Star Schema (1-hop joins, clean conformed dims) and OBT (zero-join BI speed) dominate analytical warehouses over deep Snowflake schemas.',
            '"Snowflake Schema" is a generic Kimball modeling term unrelated to the Snowflake vendor.',
            'Star Schemas define clear PK/FK grain conceptually even if warehouses leave constraints unenforced.',
            'Snowflake Schemas explicitly require *more* joins because dimensions are normalized into sub-tables.',
          ],
          interviewerFollowUp:
            'When does a **Star Schema** still beat a pure **One Big Table (OBT)** (think SCD Type 2 updates across 50B historical fact rows and conformed dimensions shared across multiple facts)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Fact Table Grain Purity & Double-Counting Bug',
        scenarioPrompt:
          'An `orders` fact table mixes order-level `shipping_fee ($10)` directly onto every line-item row (`3 items -> $10 repeated 3 times`), OR mixes summary daily rows with atomic item rows in one table! When finance runs `SUM(shipping_fee)`, shipping revenue inflates 3x! What modeling rule was violated?',
        options: [
          'Every fact table must enforce **one single atomic grain** (line-item grain only holds line-item measures, or allocate `shipping_fee` cleanly across items / keep order-header measures in a separate `fact_orders` header grain).',
          'Never store currency amounts as `NUMERIC` in fact tables.',
          'Fact tables should avoid having more than 10 rows per order.',
          'Put `shipping_fee` into `dim_date` instead.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Declaring explicit **grain** ("one row = one order line-item") is Kimball Step #2. Mixing header-level metrics (`shipping_fee`, `order_discount`) onto child line-item rows without allocation guarantees double-counting on `SUM()`.',
          whyOptionsFail: [
            'Verified: strict single-grain discipline (separate grain facts or proportional allocation) prevents silent `SUM` inflation.',
            '`NUMERIC`/`DECIMAL` is the exact right type for currency.',
            'Line-item counts depend on customer basket size.',
            '`shipping_fee` is an order measure, not a calendar date attribute.',
          ],
          interviewerFollowUp:
            'If finance insists on analyzing `shipping_fee` and `item_price` inside a single line-item OBT table, how does **proportional allocation** (e.g., splitting `$10` across items by price weight with penny-rounding reconciliation) keep `SUM()` exact?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Three Fact Table Types: Transactional vs. Periodic vs. Accumulating Snapshot',
        scenarioPrompt:
          'Match these 3 business processes to the right Kimball fact table type: (1) Individual credit card swipes, (2) End-of-day bank account balances across 30 days, and (3) A mortgage application moving through `submitted_dt -> underwritten_dt -> approved_dt -> funded_dt`.',
        options: [
          '(1) **Transactional Fact** (immutable append per swipe), (2) **Periodic Snapshot Fact** (1 row per account per day), (3) **Accumulating Snapshot Fact** (1 row per application updated in-place as milestones complete).',
          '(1) Accumulating Snapshot, (2) Transactional, (3) Periodic Snapshot.',
          'All three should be modeled as SCD Type 3 dimensions.',
          '(2) Periodic Snapshot can safely be summed across all 30 days (`SUM(balance)` = monthly total cash).',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Transactional facts capture atomic point-in-time events; Periodic Snapshots capture regular interval states (with **semi-additive** measures—never `SUM`med across time!); Accumulating Snapshots model finite workflows with multiple milestone dates and stage-duration lags.',
          whyOptionsFail: [
            'Verified: Transactional (events), Periodic Snapshot (interval state), Accumulating Snapshot (finite lifecycle milestones).',
            'Swipes aren’t updated in-place and mortgage lifecycles aren’t fixed daily snapshots.',
            'Events and balances are facts, not dimensions.',
            'Summing daily balances across 30 days inflates cash 30x (`AVG` across time is valid, never `SUM`!).',
          ],
          interviewerFollowUp:
            'What is a **Factless Fact Table**, and give one real production example (e.g., student attendance or store promotion coverage)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Additive vs. Semi-Additive vs. Non-Additive Facts',
        scenarioPrompt:
          'In `fact_daily_inventory(snapshot_date, warehouse_id, sku_id, units_on_hand, unit_margin_pct)`, a BI user drags `units_on_hand` across `warehouse_id` AND `snapshot_date` (`Jan 1..Jan 31`) using `SUM(units_on_hand)`—reporting 31x too much stock! Why?',
        options: [
          '`units_on_hand` is **semi-additive** (summable across `warehouse_id`/`sku_id` on ONE snapshot date, NEVER summable across `snapshot_date` time!), and `unit_margin_pct` is **non-additive** (must recompute `SUM(margin_dollars) / SUM(revenue)`).',
          '`units_on_hand` is fully additive across time and warehouses.',
          'SQL cannot sum integers inside a Periodic Snapshot.',
          'Changing `units_on_hand` to `FLOAT64` fixes summing across dates.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Classifying every fact column as **additive** (dollars, quantity sold), **semi-additive** (balances, headcount, inventory—sum across space, `AVG` or latest-date across time), or **non-additive** (ratios, unit prices, percentages—store numerator & denominator separately) prevents misleading executive dashboards.',
          whyOptionsFail: [
            'Verified: balances/inventory are semi-additive across time; ratios are non-additive everywhere.',
            'Adding Monday’s inventory + Tuesday’s inventory counts the same sitting boxes twice!',
            'SQL happily sums anything numeric—modeling/BI semantic layer rules must prevent wrong rollups.',
            'Data type does not change additivity semantics.',
          ],
          interviewerFollowUp:
            'In dbt Semantic Layer / LookML, how do you safely model `gross_margin_pct` so slicing by *any* dimension still computes accurate margins?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'SCD Type 1 vs. Type 2 vs. Type 3 Trade-Offs',
        scenarioPrompt:
          'A sales rep moves from `"West"` region to `"East"` region on July 1. Finance wants historical Q1–Q2 deals credited to `"West"`, while Marketing ALSO wants a quick `current_vs_previous_region` comparison without joining date ranges. Which SCD types satisfy each requirement?',
        options: [
          '**SCD Type 2** (`valid_from`, `valid_to`, `is_current` rows) preserves full historical Q1–Q2 `"West"` attribution accurately; **SCD Type 3** adds `previous_region` for 1-step prior comparison; **SCD Type 1** overwrites in place (destroying Q1–Q2 history).',
          '**SCD Type 1** preserves Q1–Q2 `"West"` history automatically.',
          '**SCD Type 3** stores unlimited 10-year change history cleanly in 2 columns.',
          '**SCD Type 2** overwrites the existing dimension row without inserting a new row.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'SCD Type 1 overwrites (great for fixing typos like misspelled street names); SCD Type 2 creates versioned rows with effective date ranges (industry standard for historical point-in-time attribution); SCD Type 3 keeps current + limited `prior_value` columns.',
          whyOptionsFail: [
            'Verified: Type 2 keeps full temporal history; Type 3 tracks 1 prior value; Type 1 overwrites.',
            'Type 1 destroys historical `"West"` attribution, re-crediting Q1 sales to `"East"` retroactively!',
            'Type 3 only tracks fixed N prior columns (usually 1), never arbitrary multi-year transitions.',
            'Inserting a new versioned row (and closing the old row’s `valid_to` + `is_current=FALSE`) is literally what defines Type 2.',
          ],
          interviewerFollowUp:
            'In SQL, why is using **half-open intervals (`[valid_from, valid_to)`)** with `valid_to = "9999-12-31"` far cleaner than inclusive `[valid_from, valid_to]` when joining facts via `fact_ts >= valid_from AND fact_ts < valid_to`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Surrogate Keys vs. Natural Keys',
        scenarioPrompt:
          'Why do dimensional warehouses join `fact_orders.customer_sk` to `dim_customer.customer_sk` using a **surrogate key** instead of joining directly on the upstream OLTP `customer_id` (natural key)? Give TWO production reasons.',
        options: [
          '1) **SCD Type 2** creates *multiple* rows per `customer_id` over time (each version needs a distinct PK `customer_sk`!), and 2) merging acquired companies or handling missing `"Unknown (-1)"` members collides natural IDs (`id=101` in System A vs System B).',
          'Surrogate keys compress SQL strings into emojis.',
          'Natural keys like `INT64` cannot be indexed in data warehouses.',
          'Using surrogate keys eliminates the need for `valid_from` / `valid_to` on `dim_customer`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'In SCD Type 2, `customer_id = 42` appears multiple times (v1 in West, v2 in East), so `customer_id` isn’t even unique in `dim_customer`! Generating a unique `customer_sk` (deterministic hash of `(source_system, natural_id, valid_from)` or sequence) gives every version a crisp primary key and isolates warehouse joins from upstream system merges/re-numbering.',
          whyOptionsFail: [
            'Verified: SCD2 multiplicity + multi-source ID collisions + placeholder `-1` rows make surrogate keys essential.',
            'Surrogate keys are standard integers or deterministic MD5/SHA256/FarmFingerprint hashes.',
            'Both integer and string keys work; natural keys fail on uniqueness/volatility.',
            'You still store `valid_from` / `valid_to` on `dim_customer` to resolve the right `customer_sk` during ETL lookup.',
          ],
          interviewerFollowUp:
            'Why do modern ELT pipelines (dbt + BigQuery/Snowflake) prefer **deterministic hash surrogate keys** (`FARM_FINGERPRINT(CONCAT(source, natural_id, valid_from))`) over stateful auto-increment `IDENTITY` sequences?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Late-Arriving Fact Before Dimension Exists',
        scenarioPrompt:
          'A real-time clickstream fact event arrives at 14:02 referencing `product_id = "SKU-999"`, **6 hours before** the nightly ERP batch loads `SKU-999` into `dim_product`! If you use `INNER JOIN dim_product` during ETL, you drop revenue; if you load `NULL`, BI breaks. How do you handle **late-arriving facts / early-arriving facts**?',
        options: [
          'Either insert a **skeleton/inferred placeholder dimension row** (`product_sk` generated for `"SKU-999"`, attributes = `"Pending/Unknown"`, `is_inferred = TRUE`) to be enriched when ERP arrives, OR temporarily bind to `product_sk = -1` (`Unknown`) and backfill `product_sk` later.',
          'Drop the fact event permanently.',
          'Pause the real-time clickstream pipeline for 6 hours every day.',
          'Disable all dimension joins globally.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Inferred member stubs (or `-1` Unknown placeholder + async reconcile) guarantee **referential integrity** and zero lost revenue immediately while keeping `INNER JOIN` BI queries working cleanly.',
          whyOptionsFail: [
            'Verified: inferred placeholder dimension rows (or `-1` + backfill) preserve both immediate completeness and FK integrity.',
            'Dropping real orders corrupts revenue.',
            'Violates real-time SLAs.',
            'Breaks Star Schema usability.',
          ],
          interviewerFollowUp:
            'How does generating a **deterministic hash surrogate key** from `(natural_id, ...)` make backfilling that inferred stub dimension row dramatically easier than an `IDENTITY` sequence?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Late-Arriving Dimension Attribute Backdating (SCD Type 2)',
        scenarioPrompt:
          'On March 15, an HR correction reveals that employee `E12` actually transferred to `"EMEA"` effective **March 1** (even though `dim_employee` already has rows `[Jan 1–Mar 10: "NA"]` and `[Mar 10–9999: "APAC"]`)! What must your SCD Type 2 backfill pipeline do?',
        options: [
          'Split/adjust the overlapping `[Jan 1–Mar 10]` row into `[Jan 1–Mar 1: "NA"]` and `[Mar 1–Mar 10: "EMEA"]` (maintaining non-overlapping `[valid_from, valid_to)` continuity!), and **re-link** any `fact_sales` rows between `Mar 1` and `Mar 10` to the new `"EMEA"` `employee_sk`.',
          'Simply append `[Mar 1–9999: "EMEA"]` without touching the existing rows (leaving overlapping date ranges!).',
          'Run SCD Type 1 and overwrite all rows back to Jan 1 with `"EMEA"`.',
          'Reject any dimension change dated earlier than today.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Simply appending an out-of-order SCD2 row creates **overlapping `[valid_from, valid_to)` intervals**, causing future `BETWEEN` joins to fan out 2x! Backdated SCD2 changes require splitting the bracketed slice cleanly and refreshing affected fact surrogate keys.',
          whyOptionsFail: [
            'Verified: splice the effective interval without overlaps and refresh impacted fact surrogate keys.',
            'Overlapping SCD2 date ranges silently double-count every fact joined in that period!',
            'Type 1 overwrites Jan–Feb `"NA"` history inaccurately.',
            'Real HR/CRM corrections frequently arrive retroactively.',
          ],
          interviewerFollowUp:
            'This exact complexity is why some BigQuery/Snowflake teams also expose **point-in-time `ASOF JOIN`** at query time—compare `ASOF JOIN` vs pre-materialized `customer_sk` on the fact table!',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Iceberg vs. Delta Lake vs. Hudi Ecosystem Fit',
        scenarioPrompt:
          'A multi-cloud platform stores 500 TB on GCS/S3 and needs concurrent ACID reads/writes from **BigQuery (BigLake)**, **Snowflake**, **Dataproc Spark**, **Flink**, and **Trino/DuckDB** without copying data. Which open table format is the broadest multi-engine standard?',
        options: [
          '**Apache Iceberg** (governed by ASF, native first-class support across BigQuery, Snowflake, Spark, Flink, Trino, DuckDB, and AWS Athena)—note Delta UniForm/XTable can also emit Iceberg metadata over Delta tables.',
          'Unmanaged Hive Metastore CSV folders.',
          'Proprietary single-node DuckDB `.db` files.',
          'Plain un-manifested Parquet folders without a metadata log.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Apache Iceberg provides neutral multi-engine ACID governance across major cloud warehouses and open compute engines, avoiding vendor lock-in.',
          whyOptionsFail: [
            'Verified: Iceberg is the de facto multi-engine open lakehouse standard.',
            'Lacks ACID isolation, schema evolution, and fast deletes.',
            'Single-node file format, not a distributed multi-writer PB lakehouse.',
            'Plain Parquet folders suffer partial-write corruption and slow `LIST` planning.',
          ],
          interviewerFollowUp:
            'Why does Iceberg delegate its single atomic `metadata.json` pointer swap to a **Catalog** (BigLake Metastore, REST Catalog, Nessie, Glue) rather than doing raw object-storage directory listings?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Iceberg Hidden Partitioning vs. Hive Redundant Partition Column Trap',
        scenarioPrompt:
          'In legacy Hive/Parquet tables partitioned by `event_date`, analysts run `WHERE event_ts >= "2026-03-01"` (forgetting `AND event_date >= "2026-03-01"`) and scan **100% of a 50 TB table**! How does **Iceberg Hidden Partitioning** eliminate this error?',
        options: [
          'Iceberg binds the partition transform (`days(event_ts)`) inside table metadata rather than creating a separate physical `event_date` column—queries filtering `event_ts` **automatically derive and prune matching daily partitions**!',
          'Iceberg forbids filtering on `TIMESTAMP` columns.',
          'Iceberg stores the whole 50 TB table in 1 giant partition.',
          'Iceberg adds `LIMIT 100` to queries missing `event_date`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Hive/plain Parquet treats `event_ts` and `event_date` as unrelated columns, so predicates on `event_ts` never prune `event_date` directories. Iceberg metadata transforms (`days(ts)`, `hours(ts)`, `bucket(16, id)`) automatically translate user timestamp filters into exact partition pruning.',
          whyOptionsFail: [
            'Verified: Iceberg Hidden Partitioning eliminates redundant partition columns and full-table scan mistakes.',
            'Timestamps filter natively.',
            'Partitions still separate files cleanly under the hood.',
            'Never alters query limits.',
          ],
          interviewerFollowUp:
            'What happens in Iceberg if you later need to change partitioning granularity from **`months(event_ts)`** to **`days(event_ts)`**?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Iceberg Zero-Rewrite Partition Evolution',
        scenarioPrompt:
          'Your 150 TB Iceberg table started partitioned by `months(event_ts)` in 2023 and traffic grew 25x. You run `ALTER TABLE events REPLACE PARTITION FIELD month(event_ts) WITH day(event_ts)`. What happens to the existing 150 TB of historical files?',
        options: [
          'Zero historical files are rewritten! Iceberg tracks multiple **Partition Specs (`spec_id = 0` monthly, `spec_id = 1` daily)** in metadata—old files stay monthly under `spec_id = 0`, new writes go daily under `spec_id = 1`, and query planning prunes across both seamlessly.',
          'Iceberg rewrites all 150 TB synchronously during `ALTER TABLE`.',
          'Existing 2023–2025 files become unreadable.',
          'Iceberg drops old partitions.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Because each Iceberg manifest tags files with the `spec_id` used to write them, evolving partition layouts is an `O(1)` metadata-only operation—unlike Hive/legacy Parquet where changing partition columns forces rewriting every petabyte.',
          whyOptionsFail: [
            'Verified: Iceberg multi-spec metadata lets historical and new partition layouts coexist cleanly with zero rewrites.',
            'Historical files stay untouched unless you explicitly compact them.',
            'Queries span all specs transparently.',
            'No data is lost.',
          ],
          interviewerFollowUp:
            'Compare that to **Databricks Liquid Clustering** (`CLUSTER BY (event_ts, tenant_id)`): how does Liquid Clustering eliminate rigid partition layouts altogether?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Iceberg Field-ID Schema Evolution vs. Zombie Column Bug',
        scenarioPrompt:
          'In plain Hive/Parquet, an engineer drops column `tier` and 6 months later adds a brand-new unrelated column also named `tier`—and **old 2024 values suddenly resurrect out of historical Parquet files** ("Zombie Column" bug)! Why does **Apache Iceberg** prevent this completely?',
        options: [
          'Iceberg tracks every column by an immutable **never-reused integer `field_id`** in metadata and Parquet headers—so the new `tier` gets a fresh `field_id = 19` (returning `NULL` for 2024 files instead of reading old `field_id = 5`), AND column renames are instant metadata-only `O(1)` ops!',
          'Iceberg deletes all historical Parquet files whenever you `DROP COLUMN`.',
          'Iceberg forbids ever reusing a dropped column name.',
          'Iceberg translates schemas using column alphabetical order.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Name-based or position-based Parquet schemas bind blindly by string name (`"tier"`), resurrecting dropped data if a name is reused and breaking on `RENAME`. Immutable `field_id` mapping makes `ADD`, `DROP`, `RENAME`, and `REORDER` 100% safe without touching data files.',
          whyOptionsFail: [
            'Verified: immutable `field_id` mapping cures zombie columns and enables instant metadata-only schema evolution.',
            'Historical files remain intact for Time Travel and zero-rewrite DDL.',
            'Reusing `"tier"` is completely safe because it gets a brand-new `field_id`.',
            'Alphabetical ordering would break everything on renames.',
          ],
          interviewerFollowUp:
            'Which **type widening** evolutions (`INT -> BIGINT`, `FLOAT -> DOUBLE`, `DECIMAL(9,2) -> DECIMAL(18,2)`) are safe metadata/read-compatible promotions vs unsafe?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Copy-on-Write (CoW) vs. Merge-on-Read (MoR) Lakehouse Updates',
        scenarioPrompt:
          'A streaming CDC job executes `MERGE` every **2 minutes** updating ~400 scattered rows across a 12 TB Iceberg/Delta table (`256 MB` Parquet files). In **Copy-on-Write (CoW)** mode, every 2-minute `MERGE` rewrites 400+ GB of Parquet files and falls behind! Which change fixes write latency?',
        options: [
          'Switch to **Merge-on-Read (MoR)** with **Deletion Vectors / Position Deletes**: updates write tiny kilobyte delete-bitmaps + new delta rows in `<3 seconds`, while async background compaction merges them hourly!',
          'Increase Parquet target file size from `256 MB` to `4 GB` in CoW.',
          'Disable ACID transactions and overwrite random files directly.',
          'Run `OPTIMIZE` every 30 seconds inside the streaming job.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Touching 1 row inside a 256 MB CoW file forces rewriting all 256 MB (extreme write amplification). MoR Deletion Vectors / Position Deletes mark deleted row positions in tiny bitmaps/files so CDC commits finish in seconds, deferring file rewrites to async compaction.',
          whyOptionsFail: [
            'Verified: MoR Deletion Vectors slash write amplification for frequent CDC upserts.',
            '4 GB CoW files multiply write amplification 16x worse!',
            'Breaks Snapshot Isolation and corrupts active readers.',
            'Running synchronous compaction every 30s turns MoR back into CoW write amplification.',
          ],
          interviewerFollowUp:
            'Compare Iceberg **Position Deletes** (and v3 Deletion Vectors) vs **Equality Deletes**: why are Equality Deletes much heavier on downstream *readers*?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Scheduled Compaction (`OPTIMIZE`) & `rewrite_manifests`',
        scenarioPrompt:
          'A Flink streaming job commits small Parquet files and Deletion Vectors to an Iceberg/Delta table every **60 seconds** for 3 months with **no scheduled maintenance**. Now `SELECT COUNT(*) WHERE date = today` takes **6 minutes** even though today is only 2 GB! Why?',
        options: [
          'Thousands of tiny streaming data files, accumulated un-compacted delete files, and **130,000+ un-expired snapshots/manifests** bloat query planning and S3/GCS HTTP `GET` overhead! Schedule **`OPTIMIZE` (data compaction) + `rewrite_manifests` + `expire_snapshots`**.',
          'Iceberg slows down queries intentionally after 90 days.',
          'Parquet Zstd stops working after 100,000 commits.',
          'Flink writes CSV rows inside `metadata.json`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'High-frequency streaming commits fragment data into tiny files and bloat Iceberg `metadata.json`/manifest lists (or Delta JSON logs without checkpoints). Scheduled `OPTIMIZE` + `rewrite_manifests` + `expire_snapshots` keeps both query planning and scans sub-second.',
          whyOptionsFail: [
            'Verified: streaming lakehouses require continuous async compaction + manifest/snapshot maintenance.',
            'No artificial throttle exists—metadata & tiny-file overhead cause the slowdown.',
            'Compression stays intact per file.',
            'Metadata holds JSON/Avro manifests, never raw CSV rows.',
          ],
          interviewerFollowUp:
            'Why does running **`OPTIMIZE`** *without* running **`VACUUM` / `expire_snapshots`** temporarily *increase* your cloud S3/GCS storage bill?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: '`VACUUM RETAIN 0 HOURS` Outage & Safe Orphan Cleanup',
        scenarioPrompt:
          'After running `OPTIMIZE` on a 40 TB Delta/Iceberg table, an engineer immediately runs **`VACUUM table RETAIN 0 HOURS`** (or `remove_orphan_files(older_than=now)`) to save storage ASAP. Moments later, live BI/Spark dashboards fail with **`FileNotFoundException`**! Why?',
        options: [
          '`VACUUM 0h` physically deletes superseded Parquet files that are **still referenced by active snapshots** being read by in-flight queries (and even files currently being staged by concurrent writers!) AND destroys Time Travel. Always retain at least **`>= 7 days` (`168h`)** above max query duration.',
          '`VACUUM` deletes the `_delta_log` first while keeping Parquet files.',
          '`VACUUM 0h` duplicates every Parquet file 2x.',
          'Readers pause politely until `VACUUM` finishes.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Snapshot Isolation only protects running readers while old snapshot data files stay on object storage! Zero-hour retention pulls files out from under active readers and uncommitted concurrent writers (`remove_orphan_files` with `<24h` cutoff deletes active in-progress writer temp files!).',
          whyOptionsFail: [
            'Verified: `VACUUM 0h` breaks in-flight Snapshot Isolation reads, races concurrent writers, and wipes Time Travel.',
            '`VACUUM` deletes unreferenced old data files, keeping active logs.',
            '`VACUUM` removes old files.',
            'Object-store deletions are immediate and invisible to in-flight reader locks.',
          ],
          interviewerFollowUp:
            'Similarly, why must Iceberg **`remove_orphan_files`** strictly keep `older_than` at least **24–72 hours** in the past?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Time Travel Retention vs. Cloud Storage Cost',
        scenarioPrompt:
          'A team sets `history.expire.max-snapshot-age-ms = 365 days` on a 40 TB table receiving hourly `MERGE` + daily `OPTIMIZE` rewrites—and their GCS storage bill quietly hits **600 TB (15x raw table size!)**. Why?',
        options: [
          'Every superseded/compacted Parquet file from all 365 days must remain pinned on GCS to keep every historical snapshot queryable via Time Travel! Keep operational Time Travel short (**7–14 days**) and archive tagged monthly snapshots/exports if 1-year audit history is needed.',
          'Time Travel takes zero storage bytes regardless of `MERGE` or `OPTIMIZE` frequency.',
          'GCS bills 15x per GB whenever Time Travel is queried once.',
          'Compaction deletes Time Travel history automatically.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Copy-on-Write / compaction creates brand-new Parquet files while pinning old versions until snapshot expiration + `VACUUM`. On high-churn tables, 365-day retention keeps 365 days of rewritten copies alive. Use short operational retention + tagged monthly backups/SCD2 tables for long audits.',
          whyOptionsFail: [
            'Verified: retaining un-vacuumed historical rewrites for 365 days multiplies cloud storage bills dramatically.',
            'Only static append-only tables with zero rewrites pay ~0 extra Time Travel bytes.',
            'Storage cost comes from physical bytes retained on GCS.',
            'Compaction preserves old snapshots until `expire_snapshots`/`VACUUM` runs.',
          ],
          interviewerFollowUp:
            'What is the difference between **operational Time Travel (7 days)** and a true **business SCD Type 2 / audit snapshot table**?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Delta `_delta_log` Parquet Checkpoints & Change Data Feed (CDF)',
        scenarioPrompt:
          'A Delta Lake table has **80,000 commits** (`000000.json .. 080000.json`), and downstream Gold tables want only rows changed by nightly `MERGE`s since yesterday without scanning 50 TB. Which two Delta mechanisms make both metadata replay fast and downstream consumption incremental?',
        options: [
          '**Parquet Checkpoints (`080000.checkpoint.parquet`)** collapse 80k JSON logs into 1 columnar read (`O(1)`), and **Change Data Feed (`delta.enableChangeDataFeed = true`)** exposes incremental `INSERT`/`UPDATE_PREIMAGE`/`UPDATE_POSTIMAGE`/`DELETE` row deltas via `startingVersion`.',
          'Delta deletes JSON logs automatically every 10 commits and forces full 50 TB `EXCEPT` diffs.',
          'Readers parse all 80,000 JSON files sequentially on every query.',
          'Delta stores all table rows directly inside `_delta_log/000000.json`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Periodic Parquet checkpoints keep `_delta_log` startup fast regardless of table age, and **Change Data Feed** (or Iceberg changelog scans / BigQuery `CHANGES()`) turns `MERGE`-heavy Silver tables into efficient incremental sources for Gold tables.',
          whyOptionsFail: [
            'Verified: Parquet checkpoints accelerate metadata replay; CDF exposes row-level incremental deltas cleanly.',
            'Delta retains JSON logs per `logRetentionDuration` (default 30 days) for Time Travel.',
            'Checkpoints skip reading 80,000 historical JSON files.',
            '`_delta_log` stores file metadata/stats; data lives in Parquet files.',
          ],
          interviewerFollowUp:
            'If a downstream consumer reads `CDF` using `startingVersion = 500`, what breaks if `VACUUM` purged `_change_data` files older than version 600?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Optimistic Concurrency Control (OCC): Append vs. `OPTIMIZE` vs. Concurrent `MERGE`',
        scenarioPrompt:
          'Under Iceberg/Delta **Optimistic Concurrency Control (OCC)**: (A) Streaming Job 1 appends new rows to `dt=2026-03-31` while Job 2 runs `OPTIMIZE` compaction on `dt=2026-01-15`. (B) Meanwhile, Job 3 and Job 4 both run `DELETE`/`MERGE` touching **`dt=2026-03-31`** at the same time. Which commits cleanly vs. conflicts?',
        options: [
          'Scenario (A) **auto-rebases and commits cleanly** (disjoint logical scopes—compacting old closed files never conflicts with new appends!), whereas Scenario (B) triggers an **OCC conflict (`ConcurrentModificationException`)** on the second writer because both modified the same partition files.',
          'Both (A) and (B) abort with `ConcurrentModificationException`.',
          'Neither conflicts because Delta/Iceberg uses global table locks that pause writers for hours.',
          'Scenario (B) silently merges random overlapping bytes inside the same `.parquet` file.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'OCC validates **logical file-level overlap** at commit time: `append` + disjoint `replace_data_files` (`OPTIMIZE`) have zero overlap and succeed seamlessly; two concurrent `DELETE`/`MERGE` writers mutating the same partition conflict cleanly rather than corrupting data.',
          whyOptionsFail: [
            'Verified: non-conflicting appends & `OPTIMIZE` rebase cleanly; overlapping concurrent `MERGE`s abort cleanly with retry.',
            'Background `OPTIMIZE` specifically avoids blocking live appends.',
            'Lakehouse OCC is lock-free (optimistic check at commit), not blocking.',
            'Parquet files are immutable; never mutated in-place.',
          ],
          interviewerFollowUp:
            'In Databricks Delta Lake, how do **Row-Level Concurrency (with Deletion Vectors)** and partition filters (`MERGE ... ON tgt.dt = "2026-03-31" AND ...`) reduce OCC conflicts between concurrent `MERGE` jobs?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Shallow Clone & Multi-Table Transactions (Nessie / LakeFS)',
        scenarioPrompt:
          'You need: (1) an instant **dev sandbox** over a 100 TB prod Delta/Iceberg table for `$0` extra storage, AND (2) an **atomic cross-table commit** updating `fact_orders` and `dim_customers` together so BI queries never see half-updated joins. What solves (1) and (2)?',
        options: [
          '(1) **Shallow Clone** (copies only metadata pointing to prod’s immutable Parquet files via copy-on-write), and (2) a **multi-table Git-for-Data catalog like Project Nessie / LakeFS** (or warehouse `BEGIN TRANSACTION ... COMMIT`)—since standard Iceberg/Delta snapshots are single-table only!',
          '(1) Deep Clone, and (2) single-table Iceberg commits automatically span 10 tables atomically.',
          '(1) `SELECT * INTO dev`, and (2) sleeping 5 seconds between table writes.',
          '(1) Uncompressed CSV export, and (2) disabling transactions.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Shallow Clone spins up instant isolated branches/sandboxes over immutable prod Parquet files (watch out: `prod VACUUM` must respect dev clones!), while multi-table ACID visibility requires multi-table catalogs (Nessie/LakeFS) or warehouse transactions (`BEGIN TRANSACTION`).',
          whyOptionsFail: [
            'Verified: Shallow Clone = zero-copy sandboxes; Nessie/LakeFS/`BEGIN TRANSACTION` = cross-table atomicity.',
            'Deep Clone copies all 100 TB physically, and standard Iceberg/Delta commits are scoped per single table.',
            'Copies 100 TB and still leaves race windows between table commits.',
            'Destroys storage cost and ACID safety.',
          ],
          interviewerFollowUp:
            'Why must you be careful running **`VACUUM`** on `prod` when `dev` holds a **Shallow Clone** referencing `prod`’s Parquet files?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Hudi Record Index / Key-to-Partition Map for Unpartitioned CDC Upserts',
        scenarioPrompt:
          'CDC updates arrive for 50,000 random `order_id`s spanning **5 years** of a 60 TB table—and the CDC payload contains `order_id` + new `status`, **without** the target table’s `order_date` partition key! Naive `MERGE` scans all 60 TB! What avoids scanning 60 TB?',
        options: [
          'Use an explicit **key-to-file/partition index** (such as **Hudi’s Record-Level Index** in its Metadata Table, or maintaining a slim `order_id -> order_date` lookup map to inject dynamic partition pruning into `MERGE`).',
          'Partition the 60 TB table directly by `order_id` (creating 2 billion directories).',
          'Run `OPTIMIZE` before every single 50k-row `MERGE`.',
          'Scan all 60 TB every 5 minutes with higher warehouse tier.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'When CDC payloads omit the physical partition column (`order_date`), the engine cannot prune partitions unless a key-to-file index (Hudi Record Index) or slim `pk -> partition_key` index table resolves target dates/files in milliseconds first!',
          whyOptionsFail: [
            'Verified: key-to-file or `pk -> partition` lookup indexes restore partition/file pruning for unpartitioned CDC keys.',
            '2 billion partition directories crash object stores and create 1-row files.',
            '`OPTIMIZE` doesn’t tell `MERGE` which year holds `order_id = 42`.',
            'Brute-force 60 TB scans destroy FinOps budgets.',
          ],
          interviewerFollowUp:
            'Once your slim `order_id -> order_date` lookup returns the distinct set of touched `order_date` values (`["2022-04-11", "2025-11-02"]`), how do you pass those dates into `MERGE ... ON tgt.order_date IN (...)` so BigQuery/Spark actually prunes partitions dynamically?',
        },
      },
    ],
  }),
];
