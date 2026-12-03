import { SelfContainedStudyGuide } from './studyGuideGlossary';

export const TRACK_STUDY_GUIDES_PART_1: Record<string, SelfContainedStudyGuide> = {
  concepts: {
    id: 'track-concepts',
    kind: 'track',
    badgeLabel: 'Track 01 Study Guide · Foundations & Internals',
    title: 'Data Engineering Concepts — Storage, Compute & Reliability',
    subtitle: 'Understand how storage formats, distributed engines, streaming guarantees, and warehouse optimizers actually work under the hood.',
    bigPicture: {
      summary:
        'Conceptual Data Engineering interviews test whether you know why a pipeline gets slow, expensive, or wrong under load—not just tool names. Every question connects three fundamentals: how bytes sit on disk (Parquet row groups, Delta _delta_log, micro-partitions), how compute moves bytes over the network (shuffles, broadcasts, watermarks), and how guarantees survive retries and late data.',
      whyItMatters:
        'Choosing the wrong file layout, join strategy, or delivery semantic can turn a $20/month pipeline into a $15,000/month OOM bottleneck or corrupt financial dashboards silently.',
      coreMentalModel:
        'Follow the bytes from disk to network to memory: Minimize bytes read (partition/column pruning) -> Minimize bytes sent across the network (broadcast/pre-aggregate/salting) -> Make every write idempotent (MERGE / insert_overwrite / transactional offsets).',
    },
    glossaryTerms: [
      {
        term: 'OLTP vs OLAP vs Lakehouse',
        category: 'Storage Paradigm',
        plainMeaning:
          'OLTP databases (Postgres/MySQL) store data row-by-row for fast single-user lookups and updates. OLAP warehouses (BigQuery/Snowflake) store data column-by-column so scanning millions of rows across 3 columns skips the other 97 columns. A Lakehouse (Delta/Iceberg) adds ACID transaction logs on top of cheap cloud Parquet files.',
        howToUse:
          'Never run heavy analytical GROUP BY queries directly against production OLTP Postgres; stream changes via CDC into an OLAP/Lakehouse layer.',
      },
      {
        term: 'Parquet Row Groups & Predicate Pushdown',
        category: 'Columnar File Internals',
        plainMeaning:
          'Parquet chops a table into 128MB–256MB Row Groups, stores each column contiguously inside them, and writes min/max bounds in the file footer. Predicate Pushdown lets the reader skip entire Row Groups whose min/max range cannot satisfy your WHERE clause.',
        howToUse:
          'Sort or cluster data on your most filtered keys before writing Parquet, and avoid wrapping columns in functions (e.g. WHERE YEAR(ts) = 2026) which break min/max pruning.',
      },
      {
        term: 'At-Most-Once / At-Least-Once / Exactly-Once (EOS)',
        category: 'Delivery Guarantees',
        plainMeaning:
          'At-most-once fires and forgets (can drop data). At-least-once retries until acknowledged (safe from loss, but creates duplicates). Exactly-once ensures each event affects final state once—either via transactional 2PC (Kafka EOS) or At-Least-Once + Idempotent Sink (UPSERT/MERGE by event_id).',
        howToUse:
          'In real pipelines, favor At-Least-Once transport + Idempotent MERGE/deduplication over distributed 2PC across disparate systems.',
      },
      {
        term: 'Event Time vs Processing Time & Watermarks',
        category: 'Streaming Semantics',
        plainMeaning:
          'Event Time is when a click occurred on the user device; Processing Time is when your pipeline saw it. Because mobile users go offline, late events arrive out of order. A Watermark is a moving clock saying "we do not expect events older than T anymore, close the window."',
        howToUse:
          'Always group streaming windows by Event Time, set Allowed Lateness for late arrivals, and route super-late stragglers to a side output / DLQ.',
      },
      {
        term: 'Shuffle, Data Skew & Spill to Disk',
        category: 'Distributed Execution',
        plainMeaning:
          'Operations like groupBy and join send matching keys to the same worker over the network (a Shuffle). If 1 key (like NULL or a giant merchant) owns 40% of the data, that single worker runs out of RAM, dumps temporary files to slow SSD (Spill to Disk), or crashes with OOM.',
        howToUse:
          'Eliminate shuffles by broadcasting small tables (<100MB), filtering NULL keys early, or splitting hot keys across K random buckets (Salting).',
      },
      {
        term: 'SCD Type 1 vs Type 2 & Grain',
        category: 'Data Modeling',
        plainMeaning:
          'Grain defines what one row represents. SCD Type 1 overwrites old attributes in place (good for typo fixes). SCD Type 2 keeps historical rows with effective_from/effective_to dates so old orders still show the customer tier valid at order time.',
        howToUse:
          'Always verify the grain of both sides before joining so 1-to-many joins do not silently multiply revenue metrics (fan-out).',
      },
    ],
    stepByStep: {
      intro: 'Use this 5-step mental checklist whenever explaining or diagnosing any Data Engineering concept:',
      steps: [
        {
          title: '1. Clarify Workload & SLA Constraints',
          detail: 'Ask whether the workload is row-point OLTP or analytical OLAP, latency budget (seconds vs hours), volume (GB vs PB), and correctness requirements (eventual vs strict ACID).',
        },
        {
          title: '2. Trace Physical Storage Layout',
          detail: 'Identify how data is partitioned (coarse date boundary), clustered/sorted (block-level min/max pruning), and compacted (avoiding tiny files < 64MB).',
        },
        {
          title: '3. Trace Network Shuffle & Memory Pressure',
          detail: 'Spot wide transformations (JOIN, GROUP BY, DISTINCT), skewed keys (NULL or VIP), and check whether broadcast or two-stage pre-aggregation eliminates the bottleneck.',
        },
        {
          title: '4. Verify Failure Recovery & Idempotency',
          detail: 'Assume workers crash mid-run and upstream sends duplicate retries. Show how replay, watermarks, DLQs, and MERGE/partition-overwrite guarantee identical final output.',
        },
        {
          title: '5. Quantify Trade-Offs (Cost vs Latency vs Ops Complexity)',
          detail: 'Never state a single tool is "best"—contrast streaming cost vs 5-minute micro-batch, or Copy-on-Write read speed vs Deletion Vector write speed.',
        },
      ],
      patternTitle: 'Universal Trade-Off Framing Template',
      patternCode: `1. Mechanism: How bytes are stored/shuffled/committed under the hood.
2. Bottleneck: What fails at 10x scale (small files, hot-key skew, OOM spill, scan cost).
3. Production Fix: Concrete configuration or pattern (salting, Z-order, idempotent MERGE).
4. Trade-Off: What cost/latency penalty the fix introduces and when NOT to use it.`,
    },
    workedExample: {
      title: 'Why Predicate Pushdown Drops Read Cost by 98%',
      scenario: 'A 10TB Parquet table has 1,000 Row Groups sorted by event_date. A query filters for one single day.',
      inputLabel: 'Footer Min/Max Metadata Across Row Groups',
      inputTable: {
        columns: ['row_group', 'min_date', 'max_date', 'compressed_mb'],
        rows: [
          ['RG-001', '2026-01-01', '2026-01-10', '180 MB'],
          ['RG-002', '2026-01-11', '2026-01-20', '185 MB'],
          ['RG-050', '2026-10-01', '2026-10-05', '190 MB'],
        ],
      },
      traceSteps: [
        'Query A (Good): WHERE event_date = "2026-10-02" AND SELECT user_id, amount.',
        'Engine checks footer min/max stats: RG-001 and RG-002 max_date < 2026-10-02 -> SKIPPED completely without reading disk!',
        'Only RG-050 matches, and Column Projection reads ONLY user_id & amount column chunks (skipping 40 unused columns).',
        'Query B (Broken): WHERE CAST(event_date AS TEXT) LIKE "2026-10%" wraps the column in CAST(), disabling min/max comparison and forcing a full 10TB scan.',
      ],
      outputLabel: 'Execution Impact Comparison',
      outputTable: {
        columns: ['query_style', 'row_groups_read', 'bytes_scanned', 'est_cost'],
        rows: [
          ['Sargable predicate + column projection', '1 of 1,000', '~18 MB', '< $0.001'],
          ['Wrapped CAST() + SELECT *', '1,000 of 1,000', '10,000,000 MB', '~$50.00'],
        ],
      },
      takeaway: 'Keep filter columns naked (no functions on the indexed column) and project only needed columns.',
    },
    edgeCases: [
      {
        caseTitle: 'NULLs concentrating on one partition during shuffle',
        whyItBreaks: 'All rows with key = NULL hash to the exact same partition, causing single-executor OOM even when business IDs look balanced.',
        exactRule: 'Filter or replace NULL join/group keys with unique synthetic keys before shuffling, or broadcast the small table.',
      },
      {
        caseTitle: 'Tiny-file explosion (100,000 files × 50KB each)',
        whyItBreaks: 'Object-store LIST/GET API latency and Parquet footer parsing take longer than reading actual data.',
        exactRule: 'Compact streaming outputs periodically (OPTIMIZE / Dynamic Table batching) toward 128MB–1GB Parquet files.',
      },
      {
        caseTitle: 'Unbounded streaming state TTL',
        whyItBreaks: 'Deduplicating by event_id forever without expiration fills RocksDB state until streaming workers crash.',
        exactRule: 'Cap in-memory state TTL (e.g., 24–72 hours) and rely on warehouse MERGE for older historical deduplication.',
      },
    ],
  },

  sql: {
    id: 'track-sql',
    kind: 'track',
    badgeLabel: 'Track 02 Study Guide · Analytical SQL & Query Tuning',
    title: 'SQL & Query Tuning — Windows, Joins, NULL Logic & Grain',
    subtitle: 'Master window frames, sessionization, point-in-time joins, anti-joins without NULL traps, and cost-efficient query structure.',
    bigPicture: {
      summary:
        'Data Engineering SQL goes far beyond basic SELECT/GROUP BY. Almost every interview problem tests one of five core mechanics: comparing adjacent rows without self-joins (LAG/LEAD), deduplicating/ranking inside groups (ROW_NUMBER/DENSE_RANK), counting islands/sessions, joining historical dimension intervals cleanly (SCD2 BETWEEN), or preventing NULLs and join fan-out from corrupting metrics.',
      whyItMatters:
        'A single misplaced WHERE filter on a LEFT JOIN or a missing PARTITION BY turns dashboard revenue numbers wrong silently while passing syntax checks.',
      coreMentalModel:
        'Always track the GRAIN of every CTE step: Raw Events -> Step 1: Deduplicate/Pre-Filter -> Step 2: Window or Aggregate at Target Grain -> Step 3: Safe Join + NULLIF/COALESCE Formatting.',
    },
    glossaryTerms: [
      {
        term: 'PARTITION BY ... ORDER BY ... (Window Spec)',
        category: 'Window Function',
        plainMeaning:
          'PARTITION BY groups rows logically (per user, driver, or campaign) WITHOUT collapsing rows into one summary row. ORDER BY sorts rows inside each group so functions like ROW_NUMBER, LAG, and running SUM know which row comes first.',
        howToUse:
          'Always verify tie-breaking in ORDER BY (e.g. ORDER BY event_ts ASC, event_id ASC) so results are 100% deterministic.',
      },
      {
        term: 'ROWS BETWEEN vs RANGE BETWEEN',
        category: 'Window Frame',
        plainMeaning:
          'ROWS BETWEEN N PRECEDING AND CURRENT ROW counts exact physical neighbor rows. RANGE BETWEEN checks logical value ranges (and treats rows with the same ORDER BY value as one tied group!).',
        howToUse:
          'When calculating a rolling 7-row average use ROWS BETWEEN 6 PRECEDING AND CURRENT ROW. Always write ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING when using LAST_VALUE().',
      },
      {
        term: 'LAG() / LEAD() & Sessionization Flags',
        category: 'Gap & Island Pattern',
        plainMeaning:
          'LAG(col, 1) grabs the previous row’s value inside the partition; LEAD(col, 1) grabs the next row’s value. For the very first row of a partition, LAG returns NULL.',
        howToUse:
          'To group clicks into 30-min sessions: flag 1 whenever previous event was >30m ago OR LAG(...) IS NULL, then take a cumulative SUM(flag) OVER (PARTITION BY user_id ORDER BY ts).',
      },
      {
        term: 'ROW_NUMBER() vs RANK() vs DENSE_RANK()',
        category: 'Ranking',
        plainMeaning:
          'ROW_NUMBER() assigns unique 1,2,3,4. RANK() ties as 1,1,3 (skips 2). DENSE_RANK() ties as 1,1,2 (no gaps).',
        howToUse:
          'Use ROW_NUMBER() = 1 to deduplicate retries; use DENSE_RANK() <= 3 for "Top 3 distinct salaries/fares per city".',
      },
      {
        term: 'LEFT JOIN Filter Placement (ON vs WHERE)',
        category: 'Join Semantics',
        plainMeaning:
          'Putting a filter like WHERE right_tbl.status = "COMPLETED" after a LEFT JOIN wipes out every left row that had no matching right row (turning LEFT JOIN into INNER JOIN!).',
        howToUse:
          'Keep optional-table filters inside the ON clause (ON a.id = b.id AND b.status = "COMPLETED") or pre-filter inside a CTE first.',
      },
      {
        term: 'NOT EXISTS vs NOT IN (3-Valued NULL Trap)',
        category: 'Anti-Join',
        plainMeaning:
          'Because NULL = anything evaluates to UNKNOWN, if a NOT IN (SELECT id ...) subquery contains even one NULL, the entire NOT IN returns ZERO rows.',
        howToUse:
          'Use NOT EXISTS (SELECT 1 FROM b WHERE b.id = a.id) or LEFT JOIN ... WHERE b.id IS NULL—both handle NULLs safely.',
      },
      {
        term: 'NULLIF(denom, 0) & COALESCE(val, 0) & Float 100.0',
        category: 'Arithmetic Safety',
        plainMeaning:
          'NULLIF(x, 0) prevents division-by-zero crashes by returning NULL when x is 0. COALESCE(val, 0) turns NULL outer-join sums into 0. Integer division (2 / 4) equals 0 in SQLite/Postgres unless multiplied by 1.0 or 100.0.',
        howToUse:
          'Standard safe percentage formula: ROUND(COALESCE(100.0 * num / NULLIF(denom, 0), 0), 2).',
      },
    ],
    stepByStep: {
      intro: 'Follow this 5-step SQL blueprint before writing SELECT:',
      steps: [
        {
          title: '1. Inspect Schema, Grain & Duplicate Retries',
          detail: 'Check which columns form a unique row in each table. If events can repeat (e.g., mobile SDK retries on ad_impressions), deduplicate in CTE 1 first.',
        },
        {
          title: '2. Pre-Aggregate Many-Side Tables Before Joining',
          detail: 'Never join two 1-to-many tables directly before summarizing—aggregate child events per key in a CTE to prevent multiplicative fan-out.',
        },
        {
          title: '3. Apply Window Functions Inside Clean Partitions',
          detail: 'Compute LAG/LEAD, ROW_NUMBER, or cumulative SUM inside a named CTE, then filter window outputs in the outer SELECT (or QUALIFY in BigQuery/Snowflake).',
        },
        {
          title: '4. Guard Joins & Math Against NULLs and Zeros',
          detail: 'Use LEFT JOIN ... ON filters to keep zero-activity groups, NOT EXISTS instead of NOT IN, NULLIF(denom, 0) for divisors, and 100.0 * ... for float division.',
        },
        {
          title: '5. Verify Deterministic Ordering & Output Columns',
          detail: 'Match exact required column aliases, rounding precision, and ORDER BY tie-breakers.',
        },
      ],
      patternTitle: 'Reusable SQL Sessionization & Deduplication Pattern',
      patternCode: `WITH deduped AS (
  SELECT event_id, user_id, event_ts,
         ROW_NUMBER() OVER (PARTITION BY event_id ORDER BY event_ts ASC) AS rn
  FROM raw_events
),
with_gaps AS (
  SELECT user_id, event_ts,
         CASE
           WHEN LAG(event_ts) OVER (PARTITION BY user_id ORDER BY event_ts) IS NULL THEN 1
           WHEN (strftime('%s', event_ts) - strftime('%s', LAG(event_ts) OVER (PARTITION BY user_id ORDER BY event_ts))) > 1800 THEN 1
           ELSE 0
         END AS is_new_session
  FROM deduped
  WHERE rn = 1
)
SELECT user_id, event_ts,
       SUM(is_new_session) OVER (PARTITION BY user_id ORDER BY event_ts) AS session_num
FROM with_gaps;`,
    },
    workedExample: {
      title: 'Row-by-Row Sessionization Trace (30-Minute Timeout)',
      scenario: 'User u-01 fires 3 impressions at 10:00, 10:12, and 11:05. How does the 2-pass window build session_num?',
      inputLabel: 'Raw Sorted Events for u-01',
      inputTable: {
        columns: ['event_id', 'user_id', 'event_ts', 'gap_from_prev'],
        rows: [
          ['imp-1', 'u-01', '10:00:00', 'NULL (first row)'],
          ['imp-2', 'u-01', '10:12:00', '12 min (<= 30m)'],
          ['imp-3', 'u-01', '11:05:00', '53 min (> 30m!)'],
        ],
      },
      traceSteps: [
        'Row 1 (10:00): LAG(event_ts) is NULL -> is_new_session = 1. Running SUM = 1.',
        'Row 2 (10:12): Gap is 12 minutes (<= 30 min) -> is_new_session = 0. Running SUM = 1 + 0 = 1.',
        'Row 3 (11:05): Gap is 53 minutes (> 30 min) -> is_new_session = 1. Running SUM = 1 + 0 + 1 = 2.',
      ],
      outputLabel: 'Result With Session IDs',
      outputTable: {
        columns: ['event_id', 'user_id', 'event_ts', 'is_new_session', 'session_num'],
        rows: [
          ['imp-1', 'u-01', '10:00:00', '1', '1'],
          ['imp-2', 'u-01', '10:12:00', '0', '1'],
          ['imp-3', 'u-01', '11:05:00', '1', '2'],
        ],
      },
      takeaway: 'Any "new group when condition breaks" problem (sessions, streaks, islands) uses: Flag 1 on boundary -> Cumulative SUM(flag) OVER (...).',
    },
    edgeCases: [
      {
        caseTitle: 'Zero rows / empty group in LEFT JOIN',
        whyItBreaks: 'COUNT(*) counts the NULL-padded row as 1 instead of 0, and SUM returns NULL.',
        exactRule: 'Always use COUNT(right_table.id) (ignores NULLs) and COALESCE(SUM(right_table.val), 0).',
      },
      {
        caseTitle: 'Integer truncation on ratios (clicks / impressions)',
        whyItBreaks: 'In SQLite/Postgres, 2 / 3 evaluates to integer 0 instead of 0.6667.',
        exactRule: 'Multiply numerator by 100.0 or 1.0 before dividing: 100.0 * COUNT(click_id) / NULLIF(COUNT(imp_id), 0).',
      },
      {
        caseTitle: 'Comparing NULL in SCD2 effective_to or NOT IN',
        whyItBreaks: 'event_ts <= NULL evaluates to UNKNOWN and drops current records; NOT IN fails if subquery has any NULL.',
        exactRule: 'Store open-ended SCD2 dates as 9999-12-31 (or wrap COALESCE(effective_to, "9999-12-31")) and use NOT EXISTS.',
      },
    ],
  },

  python: {
    id: 'track-python',
    kind: 'track',
    badgeLabel: 'Track 03 Study Guide · Production Python ETL',
    title: 'Python for Data Engineering — Generators, Validation & Idempotency',
    subtitle: 'Process multi-GB streams in constant memory, quarantine corrupt records safely, paginate APIs with backoff, and avoid silent bugs.',
    bigPicture: {
      summary:
        'Data Engineering Python differs sharply from general scripting: data files exceed RAM, third-party APIs throttle or return half-broken JSON, and message buses deliver duplicate retries. Production Python pipelines stream lazily via generators, isolate bad records instead of crashing or hiding bugs, and emit deterministic deduplicated outputs.',
      whyItMatters:
        'A naive list comprehension crashes a 4GB worker on a 12GB log file, while a bare try/except: pass silently drops 20% of revenue events.',
      coreMentalModel:
        'Stream one record at a time (yield) -> Validate & type-coerce explicitly -> Route invalid payloads to Quarantine/DLQ -> Deduplicate on deterministic key -> Emit sorted/idempotent output.',
    },
    glossaryTerms: [
      {
        term: 'Generator Function & yield',
        category: 'Streaming Memory',
        plainMeaning:
          'Unlike `return [row for row in data]` which builds a huge list in memory, a function using `yield row` pauses after each item and keeps RAM usage at O(1) even for 50GB files.',
        howToUse:
          'Write `for line in stream: parsed = parse(line); if parsed: yield parsed` and consume downstream in small batches.',
      },
      {
        term: 'Idempotent Deduplication Key (id, ts)',
        category: 'Correctness',
        plainMeaning:
          'At-least-once queues like Pub/Sub or Kafka often deliver the same event twice. Tracking a `seen` set of canonical `(id, ts)` tuples or event_ids ensures retries do not double-count sums.',
        howToUse:
          'Make sure the dedup key identifies the unique event—deduplicating only by `user_id` would wrongly drop legitimate future events from that user!',
      },
      {
        term: 'Quarantine / Dead-Letter Routing',
        category: 'Schema Tolerance',
        plainMeaning:
          'When an incoming record has `value: null`, `value: "N/A"`, or missing `id`, crashing stops the whole pipeline while silent `except: pass` hides data loss. Quarantine separates invalid records alongside their error reason.',
        howToUse:
          'Validate `isinstance(rec, dict)`, check required keys, cast numerics in narrow `try/except (ValueError, TypeError)`, and append failed records to `quarantine`.',
      },
      {
        term: 'Exponential Backoff + Full Jitter',
        category: 'API Ingestion',
        plainMeaning:
          'Retrying a failing 429/503 API immediately hammers the server in a thundering herd. Exponential backoff doubles wait time (`base * 2**attempt`) and adds random jitter so workers spread retries smoothly.',
        howToUse:
          'Cap maximum sleep delay (`min(max_sleep, base * 2**attempt) * random.uniform(0.5, 1.0)`) and only retry transient 429/5xx codes—fail fast on 400/401/404.',
      },
      {
        term: 'Deterministic Sorted Output',
        category: 'Testing & Idempotency',
        plainMeaning:
          'Dictionary insertion order depends on arrival order unless sorted explicitly. Returning `dict(sorted(totals.items()))` ensures replays always produce identical output.',
        howToUse:
          'Sort dict keys or tie-break lists explicitly before returning or writing checkpoints.',
      },
    ],
    stepByStep: {
      intro: 'Apply this 5-step Python ETL checklist to every ingestion or transformation problem:',
      steps: [
        {
          title: '1. Guard Input Shape & Empty Streams',
          detail: 'Handle `events = []` or non-dict elements cleanly right at the top—never return `None` when an empty `{}` or `[]` is expected.',
        },
        {
          title: '2. Validate Required Fields & Coerce Types Safely',
          detail: 'Use `.get()` safely (distinguishing `None` vs `0`! Never check `if not val:` when `0.0` is valid!) and narrow `try/except (TypeError, ValueError)`.',
        },
        {
          title: '3. Deduplicate Using Composite Event Keys',
          detail: 'Track `seen = set()` on `(id, ts)` or `event_id` so duplicate retries are skipped cleanly without losing distinct events.',
        },
        {
          title: '4. Stream / Aggregate With Bounded Memory',
          detail: 'Prefer `yield` generators for row-by-row parsing and update running aggregates in a compact dict instead of storing raw input copies.',
        },
        {
          title: '5. Return Deterministic Sorted Structures',
          detail: 'Sort keys (`dict(sorted(...))`) or sort output tuples cleanly so assertions and downstream checksums stay reproducible.',
        },
      ],
      patternTitle: 'Idempotent Schema-Safe Python Stream Pattern',
      patternCode: `def process_events(events):
    seen = set()
    totals = {}
    quarantine = []
    for ev in events:
        if not isinstance(ev, dict) or ev.get('id') is None or ev.get('ts') is None:
            quarantine.append((ev, 'missing_key'))
            continue
        try:
            val = float(ev.get('value', 0) if ev.get('value') is not None else 0)
        except (TypeError, ValueError):
            quarantine.append((ev, 'invalid_numeric'))
            continue
        key = (ev['id'], ev['ts'])
        if key in seen:
            continue
        seen.add(key)
        totals[ev['id']] = totals.get(ev['id'], 0.0) + val
    return dict(sorted(totals.items()))`,
    },
    workedExample: {
      title: 'Tracing Retries, Missing Values & Valid Zeroes',
      scenario: 'Process 4 raw incoming dicts containing a valid retry, a null payload, and a 0.0 event.',
      inputLabel: 'Incoming Events List',
      inputText: `[
  {"id": "b", "ts": 1, "value": "12.5"},
  {"id": "b", "ts": 1, "value": "12.5"},  # duplicate retry!
  {"id": "a", "ts": 2, "value": 0.0},     # valid zero!
  {"id": "c", "ts": 3, "value": "bad"}    # corrupt numeric!
]`,
      traceSteps: [
        'Event 1 ("b", 1, "12.5"): Valid dict, float("12.5") = 12.5. Key ("b", 1) unseen -> added to seen, totals["b"] = 12.5.',
        'Event 2 ("b", 1, "12.5"): Key ("b", 1) already in seen -> skipped (prevents double-counting to 25.0).',
        'Event 3 ("a", 2, 0.0): `0.0 is not None` -> preserved cleanly as totals["a"] = 0.0.',
        'Event 4 ("c", 3, "bad"): float("bad") raises ValueError -> caught and routed to quarantine instead of crashing.',
      ],
      outputLabel: 'Deterministic Sorted Result',
      outputText: `totals = {"a": 0.0, "b": 12.5}
quarantine = [({"id": "c", "ts": 3, "value": "bad"}, "invalid_numeric")]`,
      takeaway: 'Never write `if ev.get("value"):` on numeric fields—`0` is falsy in Python and would be dropped silently! Check `is not None`.',
    },
    edgeCases: [
      {
        caseTitle: 'Treating 0 or 0.0 as missing via truthiness (`if not val:`)',
        whyItBreaks: 'Valid zero-dollar transactions or zero counts are falsely skipped or overwritten.',
        exactRule: 'Always check `if val is None:` rather than `if not val:`.',
      },
      {
        caseTitle: 'Catching bare `Exception:` silently',
        whyItBreaks: 'Hides programming bugs like KeyError/TypeError and silently drops valid rows without alerting.',
        exactRule: 'Catch only explicit `(ValueError, TypeError, json.JSONDecodeError)` and log/quarantine the offending record.',
      },
      {
        caseTitle: 'Mutating a dictionary or list while iterating over it',
        whyItBreaks: 'Raises `RuntimeError: dictionary changed size during iteration` or skips list indices.',
        exactRule: 'Iterate over `list(d.items())` or build a new comprehension/dict.',
      },
    ],
  },

  dsa: {
    id: 'track-dsa',
    kind: 'track',
    badgeLabel: 'Track 04 Study Guide · Algorithms & Data Structures for DE',
    title: 'Data Structures & Algorithms — 18 Patterns Tied to Data Pipelines',
    subtitle: 'Recognize the underlying algorithmic pattern in 15 seconds, avoid O(N^2) bottlenecks, and handle boundary edge cases.',
    bigPicture: {
      summary:
        'Google and Hyperscaler DE coding rounds pair practical data engineering scenarios (rate limiters, DAG schedulers, WAL log merging, shard allocation, anomaly windows) with classic NeetCode algorithmic patterns. Instead of memorizing 150 isolated solutions, master the 18 reusable patterns and their exact trigger signals.',
      whyItMatters:
        'An O(N^2) list scan (`if x not in seen_list`) passes 100-row toy tests but stalls for hours on 1,000,000 log lines.',
      coreMentalModel:
        'Spot the constraint -> Match the pattern: Need O(1) lookup? Hash Map/Set. Contiguous range? Sliding Window. Sorted pairs? Two Pointers. Top-K / Stream merge? Heap. Dependencies? Topological Sort (DAG). Overlapping ranges? Intervals.',
    },
    glossaryTerms: [
      {
        term: 'Arrays, Hash Map & Prefix Sum ({0: 1})',
        category: 'O(1) Lookup Pattern',
        plainMeaning:
          'Trades O(N) memory for O(1) key lookup. Prefix sums track cumulative totals (`curr`) so finding any contiguous subarray summing to `K` simply checks if `curr - K` appeared earlier.',
        howToUse:
          'Always seed `prefix_count = {0: 1}` before starting your loop so subarrays starting at index 0 are counted.',
      },
      {
        term: 'Sliding Window & collections.deque',
        category: 'Streaming / Subarray Pattern',
        plainMeaning:
          'Maintains a dynamic `[left, right]` range advancing forward in O(N) total steps. `deque` adds/removes from either end in O(1) (essential for rate limiters and sliding-window max).',
        howToUse:
          'Always shrink `left` with a `while` loop (not `if`) until the window condition becomes valid again.',
      },
      {
        term: 'Monotonic Stack (Next Greater / Span)',
        category: 'Stack Pattern',
        plainMeaning:
          'A stack whose elements stay strictly increasing or decreasing. When a larger incoming value violates the order, we pop older indices and compute their answer immediately in O(1) amortized time.',
        howToUse:
          'Push array INDICES (not just values!) onto the stack whenever you need distance, width, or index spans.',
      },
      {
        term: 'Heap / Priority Queue (`heapq`)',
        category: 'Top-K & K-Way Merge',
        plainMeaning:
          'A binary tree stored in an array giving O(log K) access to the minimum element. Keeping a size-K min-heap finds the K largest elements without sorting all N items.',
        howToUse:
          'Python `heapq` is min-only: push `-val` for max-heap, and insert a tie-breaker `(priority, idx, obj)` if `obj` is a dict.',
      },
      {
        term: 'Topological Sort (Kahn’s BFS + Indegree)',
        category: 'DAG Dependency Pattern',
        plainMeaning:
          'Schedules tasks where `u` must finish before `v` by tracking how many unmet prerequisites (`indegree`) each node has, executing 0-indegree roots first.',
        howToUse:
          'Check `len(order) == num_nodes` at the end; if smaller, a circular dependency cycle exists.',
      },
      {
        term: 'Intervals & Sweep-Line Delta',
        category: 'Timeline Coalescing',
        plainMeaning:
          'Sort `[start, end]` intervals by `start` to merge overlaps in O(N log N), or emit `(start, +1)` / `(end, -1)` events to measure peak concurrency (e.g. concurrent Spark jobs).',
        howToUse:
          'Decide carefully whether touching endpoints (`[1, 3]` and `[3, 5]`) merge (`<=`) or stay separate (`<`).',
      },
    ],
    stepByStep: {
      intro: 'Run this 5-step problem-solving sequence on every DSA / algorithmic challenge:',
      steps: [
        {
          title: '1. Read Input Scale & Identify the Bottleneck',
          detail: 'If N <= 10^5 or 10^6, O(N^2) is too slow—you need O(N) or O(N log N). If N <= 20, Backtracking/bitmask DP is valid.',
        },
        {
          title: '2. Map Keywords to One of the 18 Patterns',
          detail: '"Contiguous/longest/rate limit" -> Sliding Window. "Top K / merge K streams" -> Heap. "Prerequisites / order" -> Topological Sort. "Intervals / overlaps" -> Sort + Merge.',
        },
        {
          title: '3. Hand-Trace 1 Tiny Case + 1 Edge Case Before Coding',
          detail: 'Trace `[4, 2, 4, 1]` and `[]` or `[7]` on paper to lock loop bounds (`<` vs `<=`) and return type (`[]` vs `0` vs `-1`).',
        },
        {
          title: '4. Write Clean Modular Python Using Stdlib Tools',
          detail: 'Use `collections.deque`, `collections.defaultdict`, `heapq`, and explicit helper pointers (`left`, `right`, `seen`).',
        },
        {
          title: '5. State Time & Space Complexity + DE Pipeline Analogy',
          detail: 'Verify exact Big-O (e.g., O(N log K) time, O(K) space) and tie it to how it scales in distributed data pipelines.',
        },
      ],
      patternTitle: 'Kahn’s Topological Sort (DAG Scheduler) Template',
      patternCode: `from collections import deque

def topo_order(num_nodes: int, edges: list[tuple[int, int]]) -> list[int]:
    adj = [[] for _ in range(num_nodes)]
    indegree = [0] * num_nodes
    for prereq, task in edges:
        adj[prereq].append(task)
        indegree[task] += 1
    q = deque(i for i in range(num_nodes) if indegree[i] == 0)
    order = []
    while q:
        u = q.popleft()
        order.append(u)
        for v in adj[u]:
            indegree[v] -= 1
            if indegree[v] == 0:
                q.append(v)
    return order if len(order) == num_nodes else []`,
    },
    workedExample: {
      title: 'Sliding Window Rate Limiter With collections.deque',
      scenario: 'Allow at most 2 requests inside any 10-second sliding window `[t - 10, t]`. Trace timestamps `[1, 3, 5, 12]`.',
      inputLabel: 'Incoming Request Timestamps',
      inputText: 'timestamps = [1, 3, 5, 12], window_sec = 10, limit = 2',
      traceSteps: [
        't = 1: Evict `< 1 - 10`. Queue = []. Len 0 < 2 -> ACCEPT, push 1 -> Queue = [1].',
        't = 3: Evict `< 3 - 10`. Queue = [1]. Len 1 < 2 -> ACCEPT, push 3 -> Queue = [1, 3].',
        't = 5: Evict `< 5 - 10`. Queue = [1, 3]. Len 2 == limit -> REJECT (dropped).',
        't = 12: Cutoff = 12 - 10 = 2. Timestamp 1 is `< 2` -> popleft()! Queue = [3]. Len 1 < 2 -> ACCEPT, push 12 -> Queue = [3, 12].',
      ],
      outputLabel: 'Decisions Per Timestamp',
      outputText: '[True, True, False, True]  (O(1) amortized per request, O(limit) memory)',
      takeaway: 'Use `collections.deque` whenever evicting old timestamps from the front—`list.pop(0)` is O(N) whereas `deque.popleft()` is O(1).',
    },
    edgeCases: [
      {
        caseTitle: 'Empty input `[]`, single element `[x]`, or all duplicates',
        whyItBreaks: 'Indexing `nums[0]` or returning `None` crashes callers expecting `[]` or `0`.',
        exactRule: 'Check `if not nums: return []` (or problem’s explicit base value) on line 1.',
      },
      {
        caseTitle: 'Binary search infinite loop (`lo = mid` with floor division)',
        whyItBreaks: 'When `hi = lo + 1`, `mid = (lo + hi) // 2 == lo`, so `lo = mid` never shrinks the range.',
        exactRule: 'Always advance `lo = mid + 1` or `hi = mid - 1` while saving `ans = mid`.',
      },
      {
        caseTitle: 'Marking BFS nodes visited on pop instead of push',
        whyItBreaks: 'Multiple neighbors enqueue the same cell repeatedly, causing exponential memory blowups in grids.',
        exactRule: 'Always add `nxt` to `visited` immediately BEFORE `q.append(nxt)`.',
      },
    ],
  },

  pyspark: {
    id: 'track-pyspark',
    kind: 'track',
    badgeLabel: 'Track 05 Study Guide · Distributed Compute',
    title: 'PySpark & Distributed Compute — Skew, Shuffles, AQE & Streaming',
    subtitle: 'Eliminate OOM executor crashes, salt hot keys in two stages, tune partitions, and write deterministic Spark transforms.',
    bigPicture: {
      summary:
        'Spark distributes transformations across dozens of executors. Narrow transformations (map, filter, withColumn) stay inside each worker at full speed. Wide transformations (groupBy, join, distinct, repartition) shuffle data across the network—which is where 90% of Spark failures, straggler tasks, and disk spills happen.',
      whyItMatters:
        'Understanding Spark’s physical execution plan turns a 4-hour failing job with 199 idle executors and 1 OOM task into a clean 3-minute pipeline.',
      coreMentalModel:
        'Shrink early (filter + select columns first) -> Avoid shuffle if possible (Broadcast small side) -> If wide shuffle hits hot-key skew, split hot keys across K random salt buckets -> Reduce in two stages.',
    },
    glossaryTerms: [
      {
        term: 'Narrow vs Wide Transformation (Shuffle)',
        category: 'Spark DAG Execution',
        plainMeaning:
          'Narrow ops (`filter`, `select`, `withColumn`) compute inside one partition without network I/O. Wide ops (`groupBy`, `join`, `orderBy`) trigger a Shuffle—writing intermediate files to disk and sending keys across the network.',
        howToUse:
          'Push `filter()` and column selection BEFORE joins and `groupBy()` to minimize shuffled bytes.',
      },
      {
        term: 'Data Skew & Two-Stage Key Salting',
        category: 'Skew Mitigation',
        plainMeaning:
          'When 1 key (e.g. `merchant_id = "NULL"` or top retailer) has 50% of all rows, one executor receives 50GB while others get 100MB. Salting appends a random integer `0..K-1` so Stage 1 aggregates `(key, salt)` across K executors, and Stage 2 combines those K partial totals.',
        howToUse:
          'Always filter or isolate NULL keys cleanly before salting, and never apply salting blindly to tiny tables.',
      },
      {
        term: 'Broadcast Hash Join vs Sort-Merge Join',
        category: 'Join Strategy',
        plainMeaning:
          'Sort-Merge Join shuffles and sorts BOTH tables by join key. Broadcast Join sends a copy of the small table (<10–100MB) to every executor so the huge table never shuffles at all.',
        howToUse:
          'Use `F.broadcast(dim_df)` for small dimensions; verify table size stays safely below executor RAM to prevent Driver/Executor OOM.',
      },
      {
        term: 'AQE (Adaptive Query Execution)',
        category: 'Spark 3+ Optimizer',
        plainMeaning:
          'Spark AQE inspects actual shuffle file sizes mid-query at runtime and automatically: (1) coalesces tiny empty partitions, (2) switches Sort-Merge to Broadcast if a filtered table shrank, and (3) splits skewed partitions dynamically.',
        howToUse:
          'Ensure `spark.sql.adaptive.enabled = true` and `spark.sql.adaptive.skewJoin.enabled = true` are turned on in Spark 3+ jobs.',
      },
      {
        term: 'repartition(N) vs coalesce(N)',
        category: 'Partition Tuning',
        plainMeaning:
          '`repartition(N)` runs a full network shuffle to spread data evenly into N partitions (can increase or decrease). `coalesce(N)` only merges existing partitions locally to REDUCE count without a full shuffle (can create uneven sizes if abused).',
        howToUse:
          'Use `coalesce()` right before writing output files after a big filter; use `repartition(N, "key")` when increasing parallelism or fixing uneven distributions.',
      },
      {
        term: 'Python UDF vs Pandas UDF (Vectorized Arrow)',
        category: 'Serialization Cost',
        plainMeaning:
          'Standard Python UDFs serialize every single row from the JVM to Python one-by-one (terribly slow). Built-in `pyspark.sql.functions` run natively inside the JVM/Catalyst, and Pandas UDFs batch columnar Arrow vectors.',
        howToUse:
          'Always use built-in `F.*` functions first; only reach for Pandas Vectorized UDFs when custom Python math is unavoidable.',
      },
    ],
    stepByStep: {
      intro: 'Use this 5-step Spark diagnostic & implementation sequence:',
      steps: [
        {
          title: '1. Inspect Spark UI Stage Skew & Spill Metrics',
          detail: 'Compare median task duration vs max task duration, plus Spill (Memory/Disk). If 199 tasks finish in 5s and 1 task takes 40m, you have hot-key skew.',
        },
        {
          title: '2. Filter Early & Prune Columns Before Shuffles',
          detail: 'Drop unused columns, filter `isNotNull()`, and push date predicates down to Parquet/Delta sources before any join.',
        },
        {
          title: '3. Choose Optimal Join Strategy',
          detail: 'Broadcast small lookup tables (`< autoBroadcastJoinThreshold`). For two huge skewed tables, enable AQE skew join or manually salt hot keys.',
        },
        {
          title: '4. Write Deterministic Partition / Deduplication Logic',
          detail: 'When keeping latest row per key (`updated_at`), include a deterministic tie-breaker (`>=` or secondary key) and return output sorted cleanly.',
        },
        {
          title: '5. Right-Size Output Partitions (~128MB–256MB/file)',
          detail: 'Avoid writing 10,000 tiny 200KB files by coalescing or enabling AQE `coalescePartitions`.',
        },
      ],
      patternTitle: 'Two-Stage Salted Aggregation + Latest-Per-Key Pattern',
      patternCode: `# PySpark Two-Stage Salted Sum (Eliminates Hot-Key OOM)
salted = df.withColumn("salt", (F.rand() * 16).cast("int"))
partial = salted.groupBy("merchant_id", "salt").agg(F.sum("amount").alias("partial_amt"))
final_df = partial.groupBy("merchant_id").agg(F.sum("partial_amt").alias("total_amt"))

# Deterministic Partition Dedup (Latest updated_at per key, tie-break cleanly)
latest = {}
for row in rows:
    k = row["key"]
    if k not in latest or row["updated_at"] >= latest[k]["updated_at"]:
        latest[k] = row
result = [latest[k] for k in sorted(latest.keys())]`,
    },
    workedExample: {
      title: 'How 4x Salting Rescues a Straggler Task',
      scenario: 'Merchant "AMZN" generates 100M rows (100GB) while 1,000 small merchants generate 1GB combined.',
      inputLabel: 'Unsalted groupBy("merchant_id") Partition Load',
      inputTable: {
        columns: ['executor_partition', 'keys_assigned', 'input_size', 'outcome'],
        rows: [
          ['Partition 0', 'AMZN (100M rows)', '100 GB', 'Spills to disk & OOM crash after 42m'],
          ['Partitions 1..199', '1,000 tiny merchants', '~5 MB each', 'Finish in 2s, sit idle waiting'],
        ],
      },
      traceSteps: [
        'Stage 1: Append `salt = rand_int(0, 3)` (4 buckets). Now AMZN becomes ("AMZN", 0), ("AMZN", 1), ("AMZN", 2), ("AMZN", 3).',
        'Each of the 4 executors computes a partial sum over ~25M AMZN rows (~25GB each—fits cleanly in memory!).',
        'Stage 2: Strip `salt` and sum ONLY the 4 tiny partial rows for AMZN (bytes instead of 100GB).',
      ],
      outputLabel: 'Post-Salting Execution Profile',
      outputTable: {
        columns: ['stage', 'partitions_active', 'max_partition_size', 'outcome'],
        rows: [
          ['Stage 1 (Salted Partial Agg)', '4 buckets for AMZN', '~25 GB each', 'Finishes in ~45s cleanly'],
          ['Stage 2 (Final Reduce)', '1 row per bucket (4 rows)', '< 1 KB', 'Finishes in <1s'],
        ],
      },
      takeaway: 'Salting trades one extra tiny map-side reduce stage to prevent single-worker OOM and disk spill.',
    },
    edgeCases: [
      {
        caseTitle: 'Wrong tie comparison (`>` vs `>=` or stale `<`) during dedup',
        whyItBreaks: 'Using `<` keeps the OLDEST record instead of the LATEST; omitting tie-breakers makes output order depend on partition shuffle.',
        exactRule: 'Compare `(updated_at, tie_breaker)` strictly for latest wins and sort final keys deterministically.',
      },
      {
        caseTitle: 'Broadcasting a dynamically growing table without size checks',
        whyItBreaks: 'Table grows past driver/executor memory over months and suddenly triggers Driver OOM in production.',
        exactRule: 'Guard manual `broadcast()` hints or rely on Spark AQE dynamic broadcast switching.',
      },
      {
        caseTitle: 'Using `explode()` instead of `posexplode_outer()` / `explode_outer()`',
        whyItBreaks: 'Standard `explode()` silently deletes entire parent rows whenever the nested array is empty or NULL.',
        exactRule: 'Use `explode_outer()` / `posexplode_outer()` whenever parent rows must be preserved.',
      },
    ],
  },

  snowflake: {
    id: 'track-snowflake',
    kind: 'track',
    badgeLabel: 'Track 06 Study Guide · Cloud Data Warehousing',
    title: 'Snowflake & Cortex AI — Micro-Partitions, Dynamic Tables & Governance',
    subtitle: 'Maximize micro-partition pruning, build declarative Dynamic Tables, clone zero-copy environments, and run governed Cortex AI SQL.',
    bigPicture: {
      summary:
        'Snowflake separates Cloud Services (metadata optimizer, RBAC, transaction coordinator) from elastic stateless Virtual Warehouses (compute) and immutable 50–500MB Micro-Partitions on object storage. Fast, cheap Snowflake pipelines let Metadata Pruning skip 99% of partitions before compute spins up.',
      whyItMatters:
        'Wrapping a clustering column in DATE_TRUNC() or leaving oversized warehouses running idle burns thousands of credits unnecessarily.',
      coreMentalModel:
        'Storage holds immutable compressed Micro-Partitions with min/max zone maps -> Keep WHERE predicates sargable so Cloud Services prunes files -> Use Dynamic Tables or Streams+Tasks for incremental pipelines -> Run Cortex AI SQL without exporting governed data.',
    },
    glossaryTerms: [
      {
        term: 'Micro-Partitions & Metadata Pruning',
        category: 'Snowflake Storage',
        plainMeaning:
          'Snowflake automatically slices tables into 50–500MB compressed columnar micro-partitions and saves min/max/null stats in Cloud Services. Queries skip non-matching partitions automatically without indexes.',
        howToUse:
          'Write raw range predicates (`created_at >= DATEADD(day, -7, CURRENT_TIMESTAMP())`)—never `DATE_TRUNC("day", created_at) = ...`, which blinds the metadata pruner!',
      },
      {
        term: 'Clustering Keys vs Search Optimization Service',
        category: 'Query Acceleration',
        plainMeaning:
          'Clustering Keys physically co-locate rows for fast range scans (dates, timestamps, categories). Search Optimization builds bloom-like lookup structures for needle-in-a-haystack equality lookups (`WHERE user_uuid = "..."`).',
        howToUse:
          'Pick 1–3 low-to-medium cardinality columns ordered from coarsest to finest for Clustering Keys; enable Search Optimization only on point-lookup columns.',
      },
      {
        term: 'QUALIFY Clause (Window Filtering)',
        category: 'Snowflake SQL',
        plainMeaning:
          'Filters window function outputs directly in the SELECT query (`QUALIFY ROW_NUMBER() OVER (...) = 1`) without wrapping inside an extra subquery or CTE.',
        howToUse:
          'Note: SQLite sandbox runs standard SQL (CTE + `WHERE rn = 1`); in Snowflake production, `QUALIFY` keeps deduplication queries concise and fast.',
      },
      {
        term: 'Dynamic Tables vs Streams & Tasks',
        category: 'Incremental Pipelines',
        plainMeaning:
          'Streams track CDC inserts/updates/deletes; Tasks schedule imperative SQL scripts. Dynamic Tables declare `TARGET_LAG = "5 minutes"` on a SELECT query and Snowflake refreshes incremental changes automatically.',
        howToUse:
          'Use Dynamic Tables for declarative multi-hop SQL transformations; choose Streams + Tasks for complex stored procedures or conditional branching.',
      },
      {
        term: 'Zero-Copy Cloning & Time Travel',
        category: 'Instant Dev & Recovery',
        plainMeaning:
          '`CREATE TABLE dev_tbl CLONE prod_tbl` creates an instant writable copy sharing the exact same underlying micro-partitions via metadata pointers (zero extra storage until rows diverge). Time Travel queries past snapshots via `AT(OFFSET => -3600)`.',
        howToUse:
          'Clone production tables into PR CI schemas in 1 second to test schema migrations safely without duplicating terabytes.',
      },
      {
        term: 'Cortex AI (COMPLETE, SENTIMENT, PARSE_DOCUMENT)',
        category: 'In-Warehouse GenAI',
        plainMeaning:
          'Serverless SQL functions running LLM summarization, classification, embeddings, and PDF extraction natively inside Snowflake RBAC boundaries.',
        howToUse:
          'Filter and deduplicate rows BEFORE calling Cortex functions so you never pay LLM token credits on duplicate or irrelevant rows.',
      },
    ],
    stepByStep: {
      intro: 'Follow this 5-step Snowflake optimization & pipeline checklist:',
      steps: [
        {
          title: '1. Audit Query Profile Pruning Stats',
          detail: 'Compare `Partitions scanned` vs `Partitions total`. If >20% are scanned for a 1-day filter, inspect predicate sargability and clustering depth.',
        },
        {
          title: '2. Rewrite Non-Sargable Functions on Filter Keys',
          detail: 'Replace `DATE_TRUNC(...) = x` or `TO_CHAR(ts) LIKE ...` with half-open timestamp bounds `ts >= start AND ts < end`.',
        },
        {
          title: '3. Deduplicate & Pre-Aggregate Cleanly',
          detail: 'Use `QUALIFY ROW_NUMBER() = 1` (or CTE + `WHERE rn = 1` in SQLite) and `NULLIF(denom, 0)` for zero-safe ratios.',
        },
        {
          title: '4. Pick Declarative Dynamic Tables or Streams+Tasks',
          detail: 'Set realistic `TARGET_LAG` (e.g. 5–15 min instead of 1 min if BI only refreshes hourly) to prevent wasted warehouse wake-ups.',
        },
        {
          title: '5. Tune Virtual Warehouse Sizing & Auto-Suspend',
          detail: 'Scale UP (M -> L) for single complex spill-heavy queries; scale OUT (multi-cluster) for high BI user concurrency; set `AUTO_SUSPEND = 60`s.',
        },
      ],
      patternTitle: 'Sargable Pruning + Dynamic Table / Dedup Pattern',
      patternCode: `-- Sargable Range Filter (Preserves Micro-Partition Pruning!)
SELECT team, service,
       ROUND(SUM(cost_usd), 2) AS total_cost_usd,
       ROUND(SUM(bytes_billed) / 1e9, 2) AS gb_billed
FROM gcp_billing_export b
JOIN projects p ON b.project_id = p.project_id
WHERE b.usage_date >= '2026-11-01' AND b.usage_date < '2026-12-01'
GROUP BY team, service
ORDER BY total_cost_usd DESC;`,
    },
    workedExample: {
      title: 'Fixing Micro-Partition Pruning Failure on Billing Telemetry',
      scenario: 'A warehouse has 10,000 micro-partitions spanning 3 years. Filtering with DATE_TRUNC scans all 10,000; switching to a raw range filter prunes 99.6%.',
      inputLabel: 'Two Equivalent-Looking Filter Clauses',
      inputText: `Slow: WHERE DATE_TRUNC('month', usage_date) = '2026-11-01'
Fast: WHERE usage_date >= '2026-11-01' AND usage_date < '2026-12-01'`,
      traceSteps: [
        'In the slow query, Snowflake sees DATE_TRUNC() wrapping usage_date, so Cloud Services cannot compare the constant directly against min/max metadata—all 10,000 partitions load into RAM.',
        'In the fast query, usage_date sits naked on the left side. Cloud Services checks min_date/max_date per micro-partition and skips 9,960 partitions immediately.',
        'Virtual Warehouse only processes the 40 November micro-partitions—250x fewer bytes scanned.',
      ],
      outputLabel: 'Query Profile Difference',
      outputTable: {
        columns: ['predicate_pattern', 'partitions_scanned', 'warehouse_time', 'credit_cost'],
        rows: [
          ['DATE_TRUNC(usage_date) = ...', '10,000 / 10,000', '48.2s (Local Disk Spill)', 'High'],
          ['usage_date >= ... AND < ...', '40 / 10,000', '0.4s (Cache Hit)', '250x Lower'],
        ],
      },
      takeaway: 'Never apply scalar functions (`DATE_TRUNC`, `CAST`, `COALESCE`) directly to a clustered column inside a WHERE clause.',
    },
    edgeCases: [
      {
        caseTitle: 'Calling Cortex AI functions before filtering/deduplicating',
        whyItBreaks: 'LLM inference runs per row—evaluating deleted or duplicate rows wastes significant AI credits.',
        exactRule: 'Deduplicate and filter rows inside a CTE first, then run Cortex inference only on final qualifying rows.',
      },
      {
        caseTitle: 'Setting AUTO_SUSPEND = 0 or 600+ seconds on ETL warehouses',
        whyItBreaks: 'Warehouse stays billing credits continuously during idle gaps (Snowflake bills per second with 60s minimum per resume).',
        exactRule: 'Use `AUTO_SUSPEND = 60` for batch ETL and keep `AUTO_RESUME = TRUE`.',
      },
      {
        caseTitle: 'Forgetting `FAIL_ON_ERROR` / COPY INTO validation on Snowpipe',
        whyItBreaks: 'One malformed JSON stops batch COPY or silently drops records depending on `ON_ERROR` mode.',
        exactRule: 'Capture bad rows via `ON_ERROR = CONTINUE` + `VALIDATE()` audit table or quarantine stage.',
      },
    ],
  },

  databricks: {
    id: 'track-databricks',
    kind: 'track',
    badgeLabel: 'Track 07 Study Guide · Lakehouse & Delta Lake',
    title: 'Databricks & Delta Lake — _delta_log, Liquid Clustering & Medallion',
    subtitle: 'Guarantee ACID transactions on object storage, eliminate small-file overhead, isolate multi-tenant tables in Unity Catalog, and tune MERGE.',
    bigPicture: {
      summary:
        'Cloud object stores (S3, GCS, ADLS) only support immutable file writes—no atomic multi-file updates. Delta Lake solves this by pairing Parquet data files with an ordered JSON transaction log (`_delta_log`), enabling ACID MERGEs, Time Travel, Liquid Clustering, and Deletion Vectors across Bronze -> Silver -> Gold Medallion layers.',
      whyItMatters:
        'Misusing Hive partitions or running `VACUUM RETAIN 0 HOURS` causes tiny-file slowdowns, concurrent write conflicts, or broken Time Travel queries.',
      coreMentalModel:
        'Parquet files are immutable snapshots -> `_delta_log/0000N.json` commits atomic add/remove pointers -> Liquid Clustering (`CLUSTER BY`) adapts file layout dynamically -> Deletion Vectors avoid rewriting 1GB files for 1-row deletes.',
    },
    glossaryTerms: [
      {
        term: '_delta_log & Optimistic Concurrency Control (OCC)',
        category: 'ACID Transaction Log',
        plainMeaning:
          'Every write produces a numbered JSON commit (`00001.json`) plus a Parquet checkpoint every 10 commits. Two writers run optimistically in parallel; if they modify disjoint partitions/files, both succeed—if they touch the same file, the second gets a `ConcurrentAppendException` and retries.',
        howToUse:
          'Enable row-level concurrency / Deletion Vectors and partition/cluster isolation so concurrent regional writers do not collide on the same files.',
      },
      {
        term: 'Medallion Architecture (Bronze -> Silver -> Gold)',
        category: 'Lakehouse Design',
        plainMeaning:
          'Bronze stores raw immutable append-only source payloads with ingestion timestamps. Silver cleans, deduplicates, enforces schemas, and models conformed entities. Gold builds business-ready star facts/dimensions and BI aggregates.',
        howToUse:
          'Keep Bronze strictly append-only so you can replay downstream Silver/Gold logic cleanly whenever business rules change.',
      },
      {
        term: 'Liquid Clustering (`CLUSTER BY`) vs Z-ORDER',
        category: 'Data Skipping',
        plainMeaning:
          'Old Hive partitioning + `OPTIMIZE ... ZORDER BY` required rewriting entire partitions and failed on high-cardinality keys. Liquid Clustering groups rows incrementally by up to 4 keys without directory folders, adapting automatically as query filters evolve.',
        howToUse:
          'Use `CLUSTER BY (order_date, customer_id)` on new Delta tables instead of partitioning by date + high-cardinality IDs.',
      },
      {
        term: 'Deletion Vectors (Merge-on-Read)',
        category: 'Fast Mutations',
        plainMeaning:
          'Marks deleted/updated row offsets inside a lightweight compressed bitmap sidecar instead of rewriting an entire 1GB Parquet file for a single GDPR delete.',
        howToUse:
          'Enable `delta.enableDeletionVectors = true` on heavy MERGE/DELETE tables, and run `OPTIMIZE` to materialize clean files periodically.',
      },
      {
        term: 'Delta Live Tables (DLT) & Expectations',
        category: 'Declarative ETL',
        plainMeaning:
          'Managed Databricks framework where you declare Streaming Tables & Materialized Views plus data quality Expectations (`expect`, `expect_or_drop`, `expect_or_fail`) and DLT handles checkpoints, retries, and `APPLY CHANGES INTO` SCD2 automatically.',
        howToUse:
          'Use `expect_or_drop` (plus quarantine flow) for malformed telemetry while reserving `expect_or_fail` for critical financial invariants.',
      },
      {
        term: 'Unity Catalog 3-Level Namespace & Row/Column ACLs',
        category: 'Lakehouse Governance',
        plainMeaning:
          'Organizes assets as `catalog.schema.table` with centralized RBAC, automated column lineage, PII tags, and dynamic Row Filters / Column Masks enforced at query time regardless of workspace.',
        howToUse:
          'Prefer dynamic Row Filters / Column Masks inside one governed table over duplicating separate physical copies per tenant.',
      },
    ],
    stepByStep: {
      intro: 'Follow this 5-step Databricks Lakehouse design & debugging blueprint:',
      steps: [
        {
          title: '1. Verify Transaction Isolation & Conflict Scope',
          detail: 'When `ConcurrentModificationException` happens, narrow MERGE predicates (`ON t.date = s.date AND t.id = s.id`) so writers only touch disjoint file sets.',
        },
        {
          title: '2. Pre-Deduplicate Staging Before MERGE INTO',
          detail: 'Delta MERGE throws a cardinality error if 2 source rows match 1 target row. Deduplicate staging with `ROW_NUMBER() = 1` first.',
        },
        {
          title: '3. Design File Layout With Liquid Clustering',
          detail: 'Avoid over-partitioning (<1GB per partition). Use `CLUSTER BY (key1, key2)` and target 128MB–1GB compacted files.',
        },
        {
          title: '4. Protect Time Travel Before Running VACUUM',
          detail: 'Default retention is 7 days (168 hours). Never override safety checks with `VACUUM RETAIN 0 HOURS` in active production.',
        },
        {
          title: '5. Enforce Medallion Contracts & Unity Catalog Lineage',
          detail: 'Validate schemas in Silver, apply Unity Catalog row/column policies, and measure Photon vectorized acceleration on wide joins/aggs.',
        },
      ],
      patternTitle: 'Idempotent Delta Lake Liquid Clustering & MERGE Pattern',
      patternCode: `CREATE TABLE IF NOT EXISTS lakehouse.gold_orders (
  order_id BIGINT,
  customer_id BIGINT,
  order_ts TIMESTAMP,
  amount DECIMAL(12,2)
) USING DELTA
CLUSTER BY (order_ts, customer_id);

-- Pre-dedup staging before MERGE so 1 target row never hits 2 source rows
WITH dedup_src AS (
  SELECT *, ROW_NUMBER() OVER (PARTITION BY order_id ORDER BY order_ts DESC) AS rn
  FROM staging_orders
)
MERGE INTO lakehouse.gold_orders AS t
USING (SELECT * FROM dedup_src WHERE rn = 1) AS s
ON t.order_id = s.order_id
WHEN MATCHED THEN UPDATE SET *
WHEN NOT MATCHED THEN INSERT *;`,
    },
    workedExample: {
      title: 'How _delta_log Provides Snapshot Isolation During Concurrent Reads',
      scenario: 'A BI user starts reading version 1 while an ETL job runs OPTIMIZE compaction to create version 2.',
      inputLabel: '_delta_log Commit History',
      inputText: `00001.json -> ADD part-a.parquet (50MB), ADD part-b.parquet (50MB)
00002.json -> REMOVE part-a, REMOVE part-b, ADD compacted-ab.parquet (100MB)`,
      traceSteps: [
        'At 10:00:00, BI Query starts and reads `_delta_log/00001.json` -> pins snapshot `[part-a, part-b]`.',
        'At 10:00:05, `OPTIMIZE` writes `compacted-ab.parquet` and commits `00002.json` logically removing `part-a` and `part-b`.',
        'Because `OPTIMIZE` does NOT physically delete old Parquet files (only `VACUUM` after 7 days does!), the BI Query finishes reading `part-a` & `part-b` cleanly with zero lock contention.',
      ],
      outputLabel: 'Time Travel & Snapshot State',
      outputText: `SELECT * FROM table VERSION AS OF 1 -> reads [part-a, part-b] cleanly
SELECT * FROM table VERSION AS OF 2 -> reads [compacted-ab] cleanly`,
      takeaway: 'Logical removal in `_delta_log` decouples readers from writers—physical deletion waits safely for `VACUUM` after retention expires.',
    },
    edgeCases: [
      {
        caseTitle: 'Running `VACUUM RETAIN 0 HOURS` in active production',
        whyItBreaks: 'Deletes Parquet files currently being read by live queries and wipes out Time Travel history.',
        exactRule: 'Keep `VACUUM` retention >= 168 hours (7 days) or safely longer than your longest running query + SLA replay window.',
      },
      {
        caseTitle: 'Multiple source rows matching one target row in `MERGE INTO`',
        whyItBreaks: 'Delta raises `UnsupportedOperationException: Cannot perform Merge as multiple source rows matched`.',
        exactRule: 'Deduplicate staging source by primary key before executing `MERGE INTO`.',
      },
      {
        caseTitle: 'Over-partitioning by high-cardinality column (e.g. `user_id`)',
        whyItBreaks: 'Creates millions of tiny folders and overwhelms `_delta_log` metadata listing.',
        exactRule: 'Only partition tables >1TB by coarse keys (DATE/month) or switch directly to `CLUSTER BY` (Liquid Clustering).',
      },
    ],
  },

  cloud: {
    id: 'track-cloud',
    kind: 'track',
    badgeLabel: 'Track 08 Study Guide · Multi-Cloud & GCP Architecture',
    title: 'Multi-Cloud Architecture — GCP, AWS, Azure & Legacy Migrations',
    subtitle: 'Design BigQuery + Dataflow + Pub/Sub lakehouses, AWS/Azure equivalents, slot FinOps, DR replication, and zero-downtime Hadoop migrations.',
    bigPicture: {
      summary:
        'Enterprise Data Engineers architect reliable, cost-predictable pipelines across managed cloud primitives: Pub/Sub/Kinesis/Event Hubs for decoupled ingestion, Dataflow/Glue/EMR/Spark for elastic transform, and BigQuery/Snowflake/Iceberg for columnar serving—plus high-stakes legacy migrations (Flume/Hadoop/Oracle/Teradata -> Cloud) with zero metric drift.',
      whyItMatters:
        'Google Cloud Consulting interviews heavily weight managed simplicity (Dataflow + BigQuery), FinOps slot governance, carbon-aware regions, and safe cutover gates over fragile self-hosted clusters.',
      coreMentalModel:
        'Decouple Ingestion (Pub/Sub + Schema Registry + DLQ) -> Process Statelessly/Statefully (Dataflow Watermarks + Storage Write API) -> Serve Partitioned & Clustered (BigQuery + Capacity Slots + Dataplex) -> Validate Migrations via Shadow-Run >=99.99% parity.',
    },
    glossaryTerms: [
      {
        term: 'Pub/Sub -> Cloud Dataflow -> BigQuery Storage Write API',
        category: 'GCP Streaming Backbone',
        plainMeaning:
          'Pub/Sub buffers bursty events across zones; Dataflow (managed Apache Beam) runs autoscaling event-time windows and side-output DLQs; Storage Write API streams committed micro-batches into BigQuery with exactly-once semantics.',
        howToUse:
          'Prefer BigQuery Storage Write API over legacy `insertAll` streaming inserts—it cuts streaming ingestion cost significantly and supports exactly-once streams.',
      },
      {
        term: 'BigQuery Partitions, 4-Column Clustering & Slot Editions',
        category: 'Warehouse Cost & Speed',
        plainMeaning:
          'Partitioning splits a table by DATE so queries skip entire days (`require_partition_filter = TRUE`). Clustering sorts rows inside each partition by up to 4 columns. Editions Autoscaling rents baseline + burst compute slots per second.',
        howToUse:
          'Put highest-selectivity equality filters first in `CLUSTER BY (tenant_id, service, region)` and use Slot Reservations for steady high-volume BI.',
      },
      {
        term: 'BigQuery Omni & Iceberg BigLake Tables',
        category: 'Cross-Cloud Zero-Copy',
        plainMeaning:
          'Runs BigQuery SQL compute inside AWS/Azure regions directly over S3/ADLS Parquet or Apache Iceberg files without paying cross-cloud egress fees to copy raw petabytes.',
        howToUse:
          'Keep raw multi-PB logs in-place on S3/ADLS, query/aggregate via BigQuery Omni, and transfer only compact aggregated Gold metrics cross-cloud.',
      },
      {
        term: 'Shadow-Run Validation vs Dual-Write Cutover',
        category: 'Cloud Migration Pattern',
        plainMeaning:
          'Dual-write sends live traffic to legacy Hadoop AND GCP simultaneously (risks source latency). Shadow-Run replays snapshots/mirror streams safely into GCP until automated reconciliation shows >=99.99% parity before switching BI views.',
        howToUse:
          'Always preserve a 1-click rollback toggle (Authorized View / DNS / PubSub routing) for 7–14 days post-cutover.',
      },
      {
        term: 'RPO (Recovery Point Objective) & RTO (Recovery Time Objective)',
        category: 'Disaster Recovery',
        plainMeaning:
          'RPO is maximum tolerable data loss measured in time (e.g. 5 minutes). RTO is maximum downtime allowed before service resumes (e.g. 15 minutes).',
        howToUse:
          'Active-Active multi-region Pub/Sub + dual-region BigQuery cross-region datasets achieve near-zero RPO/RTO; nightly GCS snapshots have high RPO.',
      },
    ],
    stepByStep: {
      intro: 'Use this 5-step Cloud Architecture & Migration checklist:',
      steps: [
        {
          title: '1. Clarify Throughput, Freshness SLA, RPO/RTO & Compliance',
          detail: 'Establish peak QPS/TB-per-day, latency budget (<60s streaming vs 15m micro-batch), regional residency (GDPR/DPDP), and FinOps budget.',
        },
        {
          title: '2. Place Decoupled Buffer + Schema Contract at Ingress',
          detail: 'Route producers through Pub/Sub/Kafka with Protobuf/Avro Schema Registry so upstream breaks route to DLQ instead of poisoning BigQuery.',
        },
        {
          title: '3. Design Transform & Exactly-Once Sink',
          detail: 'Choose Dataflow for unified batch+streaming Beam watermarks, or Dataproc Serverless when porting existing heavy Spark codebases quickly.',
        },
        {
          title: '4. Harden Warehouse Layout & Governance',
          detail: 'Enforce `require_partition_filter = TRUE`, 4-key clustering, BigQuery Policy Tags (Column-level PII masking via Cloud DLP), and Slot Autoscaling caps.',
        },
        {
          title: '5. Plan Safe Cutover & Observability (Migrations)',
          detail: 'Run 14-day Shadow-Run parity diffs (row count, null rate, numeric checksums), pre-warm slots, switch Looker views, and keep instant rollback.',
        },
      ],
      patternTitle: 'GCP Petabyte Lakehouse & Migration Reference Blueprint',
      patternCode: `[Legacy Flume / App Producers]
   --> [Pub/Sub + Schema Registry] --(bad schema)--> [GCS DLQ + Alert]
   --> [Cloud Dataflow (Event-Time Watermarks + Dedup)]
   --> [BigQuery Storage Write API]
         |-- PARTITION BY DATE(event_ts) + CLUSTER BY (tenant_id, region)
         |-- Authorized Views / Row-Level Policies / Cloud DLP Masking
   --> [Daily Parity Auditor (Legacy Count/Checksum == BQ)] --> [Looker Cutover Gate]`,
    },
    workedExample: {
      title: 'Back-of-the-Envelope Sizing: 10 TB/Day Banking Migration',
      scenario: 'Size throughput, annual storage, and BigQuery slot strategy for 10 TB/day (~115 MB/s average, 350 MB/s peak) Flume-to-GCP migration.',
      inputLabel: 'Workload Parameters',
      inputText: 'Daily Volume = 10 TB/day | Peak Multiplier = 3x | Retention = 365 days (Hot) + Archive',
      traceSteps: [
        'Average Throughput = 10 TB / 86,400s ≈ 116 MB/s. Peak Burst (3x) ≈ 350 MB/s -> easily handled by regional Pub/Sub + autoscaling Dataflow.',
        'Annual Raw Storage = 10 TB × 365 = 3.65 PB/year (compressed ~1.2 PB active in Capacitor columnar storage).',
        'At 10 TB/day raw + BI scans, On-Demand ($6.25/TB) spikes unpredictably—BigQuery Editions Autoscaling (100 baseline + 800 burst slots) caps monthly compute spend cleanly.',
      ],
      outputLabel: 'Architecture Sizing Summary',
      outputText: 'Pub/Sub (Regional) -> Dataflow (3x Autoscale) -> BigQuery (DATE Partition + 4-Col Cluster + Editions Autoscaling + Active Storage -> Long-Term 90d auto-discount)',
      takeaway: 'Always verify both average AND 3x peak MB/s alongside annual PB growth when sizing ingestion buffers and slot ceilings.',
    },
    edgeCases: [
      {
        caseTitle: 'Cutting over dashboards before reconciling NULL/timezone semantics',
        whyItBreaks: 'Oracle/Teradata `""` empty string == NULL and local timezones differ from BigQuery UTC timestamps, shifting daily totals.',
        exactRule: 'Standardize UTC normalization and empty-string vs NULL rules in the 14-day Shadow-Run parity script before BI switch.',
      },
      {
        caseTitle: 'Egress shock from multi-cloud joins',
        whyItBreaks: 'Pulling raw petabytes from AWS S3 into GCP every hour incurs huge $0.08–$0.12/GB egress fees.',
        exactRule: 'Aggregate in-place via BigQuery Omni / Athena and ship only pre-summarized Gold tables across clouds.',
      },
      {
        caseTitle: 'Unbounded slot bursts from unpartitioned SELECT * ad-hoc queries',
        whyItBreaks: 'Analysts running `SELECT * FROM 500TB_events` exhaust shared BI slots and trigger P1 latency spikes.',
        exactRule: 'Set `require_partition_filter = TRUE`, isolate Ad-Hoc vs ETL/BI slot reservations, and cap max slots per reservation.',
      },
    ],
  },
};
