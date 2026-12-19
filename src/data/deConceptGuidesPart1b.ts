import { DeConceptGuide } from './deConceptGuidesTypes';

export const DE_CONCEPT_GUIDES_DAYS_4_TO_7: DeConceptGuide[] = [
  {
    dayNumber: 4,
    questionId: 'concepts-053',
    title: 'Rolling Windows & Trend Aggregations',
    subtitle: 'Tumbling, hopping, and session windows, sparse calendar gaps, RANGE vs ROWS frames, and Snowflake Dynamic Tables.',
    domainTag: 'Retail & Supermarket',
    estimatedReadMinutes: 40,
    definition: {
      plainEnglish:
        'A rolling window computes a metric over a moving span of time or rows relative to each record—like a 7-day moving average of store sales. The critical distinction is whether your window spans N physical rows (ROWS) or N calendar units (RANGE), which behaves completely differently whenever a day has zero sales.',
      analogy:
        'Imagine tracking your daily coffee spend over the last 7 days. If you skip coffee on Tuesday, counting "the last 7 receipts" (ROWS) stretches back 8 calendar days, whereas counting "the last 7 calendar days" (RANGE) strictly covers Tuesday through Monday.',
      whyItMatters: [
        'Sparse retail stores (closed Sundays, out-of-stock SKUs) silently break ROWS BETWEEN 6 PRECEDING AND CURRENT ROW averages.',
        'In streaming, tumbling vs hopping vs session windows dictate both business accuracy and state memory cost (hopping multiplier = window_size / slide_interval).',
        'Incremental warehouse features like Snowflake Dynamic Tables automate rolling refreshes without hand-rolled CRON DAGs.',
      ],
      contrasts: [
        { term: 'Tumbling Window', meaning: 'Fixed-size, non-overlapping buckets.', guarantee: 'Each event belongs to exactly 1 bucket.', example: 'Hourly store revenue (10:00–11:00, 11:00–12:00).' },
        { term: 'Hopping / Sliding Window', meaning: 'Fixed size advancing by a smaller slide step.', guarantee: 'Events appear in window_size / slide buckets.', example: '7-day average recomputed every day (7x overlap).' },
        { term: 'ROWS vs RANGE Frame', meaning: 'ROWS counts physical rows; RANGE bounds logical value/time.', guarantee: 'RANGE handles ties and missing calendar dates accurately.', example: 'RANGE BETWEEN INTERVAL 6 DAY PRECEDING AND CURRENT ROW.' },
      ],
    },
    underTheHood: {
      summary:
        'Analytic engines execute window functions via Sort -> Partition -> Frame Scan. When a hopping window slides across high-throughput streams, storing raw events for every overlapping pane multiplies RAM usage. Optimizers split hopping windows into non-overlapping sub-panes (GCD of size and slide), pre-aggregating each pane once and combining them on read.',
      lifecycle: [
        { step: '01', title: 'Date Spine Construction', detail: 'Left-join daily store facts onto a contiguous calendar spine so missing zero-sale days appear explicitly before averaging.' },
        { step: '02', title: 'Frame Specification', detail: 'Use RANGE INTERVAL 6 DAY PRECEDING for calendar rolling windows or ROWS 6 PRECEDING strictly after filling every missing day.' },
        { step: '03', title: 'Pane Pre-Aggregation', detail: 'Roll raw transactions to daily sums first before applying the 7-day window so ties never double-count or truncate intra-day rows.' },
        { step: '04', title: 'Partial Window Guard', detail: 'Explicitly document whether the first 6 days divide by days elapsed (trailing mean) or emit NULL until a full 7-day window exists.' },
      ],
      semantics: [
        { name: 'ROWS BETWEEN', detail: 'Counts exact row offsets inside the partition. Arbitrary tie behavior when multiple rows share the same date.' },
        { name: 'RANGE BETWEEN', detail: 'Groups peers with identical ORDER BY values and honors calendar intervals accurately.' },
        { name: 'Trailing Incomplete Window', detail: 'Day 2 has only 2 days of history; retail KPIs often divide by 7 (or emit NULL) rather than misreporting Day 2 as a 7-day average.' },
      ],
      tieBreakerRule:
        'Always aggregate to the target time grain (1 row per store_id + sale_date) before computing rolling averages, and join a date spine when zero-sale days must contribute 0.',
    },
    beforeAfter: {
      scenario: 'Compute a 7-day rolling revenue average when store S1 was closed on Dec 17 and Dec 18 (zero rows in raw sales).',
      rawInput: {
        caption: 'Daily sales table missing zero-sale days Dec 17 & Dec 18',
        columns: ['store_id', 'sale_date', 'revenue'],
        rows: [
          ['S1', '2026-12-12', '100'],
          ['S1', '2026-12-16', '200'],
          ['S1', '2026-12-19', '500'],
        ],
      },
      naiveLabel: 'Broken ROWS Frame (ignores missing days)',
      naiveCode: `SELECT sale_date,
  AVG(revenue) OVER (
    PARTITION BY store_id ORDER BY sale_date
    ROWS BETWEEN 6 PRECEDING AND CURRENT ROW
  ) AS rolling_7d_avg
FROM daily_sales;`,
      naiveOutput: {
        caption: 'Wrong Average: Dec 19 pulls Dec 12 (8 days ago!) and divides by 3 instead of 7',
        columns: ['sale_date', 'rolling_7d_avg'],
        rows: [['2026-12-19', '266.67']],
      },
      whyBroken:
        'ROWS BETWEEN pulls rows older than 7 calendar days whenever dates are missing and divides only by non-empty rows.',
      correctLabel: 'Correct Calendar Date-Spine + Full 7-Day Window',
      correctCode: `WITH daily AS (
  SELECT d.sale_date, s.store_id, COALESCE(f.revenue, 0) AS revenue
  FROM date_spine d
  CROSS JOIN stores s
  LEFT JOIN daily_sales f
    ON f.sale_date = d.sale_date AND f.store_id = s.store_id
)
SELECT sale_date, store_id,
  ROUND(AVG(revenue) OVER (
    PARTITION BY store_id ORDER BY sale_date
    ROWS BETWEEN 6 PRECEDING AND CURRENT ROW
  ), 2) AS rolling_7d_avg
FROM daily;`,
      correctOutput: {
        caption: 'Correct Average on Dec 19: (0+0+0+200+0+0+500) / 7 = 100.00',
        columns: ['sale_date', 'rolling_7d_avg'],
        rows: [['2026-12-19', '100.00']],
      },
      whyCorrect:
        'Joining a contiguous calendar spine makes closed days explicit zeros inside the 7-day window so the denominator is always 7.',
    },
    playbook: [
      {
        layer: 'sql',
        pattern: 'Pre-aggregate to daily grain + calendar spine + rolling window',
        language: 'sql',
        codeExample: `WITH spine AS (
  SELECT DATEADD(day, seq4(), '2026-12-01'::DATE) AS dt
  FROM TABLE(GENERATOR(ROWCOUNT => 31))
),
daily AS (
  SELECT dt, COALESCE(SUM(amount), 0) AS rev
  FROM spine LEFT JOIN sales ON DATE(sales.ts) = spine.dt
  GROUP BY dt
)
SELECT dt, rev,
  SUM(rev) OVER (ORDER BY dt ROWS BETWEEN 6 PRECEDING AND CURRENT ROW) / 7.0 AS avg_7d
FROM daily;`,
        keyTrap: 'Skipping pre-aggregation allows two transactions on the same day to push older days out of a ROWS window.',
        whenToPick: 'Executive dashboards, retail trends, MAU/DAU rolling metrics.',
      },
      {
        layer: 'python',
        pattern: 'Sliding 7-day dict accumulator over sparse dates',
        language: 'python',
        codeExample: `from datetime import date, timedelta

def rolling_7d(daily_rev: dict[date, float], start: date, end: date):
    total = 0.0
    out = []
    d = start
    while d <= end:
        total += daily_rev.get(d, 0.0)
        drop_d = d - timedelta(days=7)
        if drop_d >= start:
            total -= daily_rev.get(drop_d, 0.0)
        out.append((d, round(total / 7.0, 2)))
        d += timedelta(days=1)
    return out`,
        keyTrap: 'Using floating-point subtraction over millions of iterations accumulates tiny drift; re-sum periodically or use Decimal for money.',
        whenToPick: 'Unit-testable O(N) sliding metrics over sparse daily dictionaries.',
      },
      {
        layer: 'dsa',
        pattern: 'Fixed sliding window / HashSet duplicate guard of size K',
        language: 'python',
        codeExample: `def max_sum_subarray_k(nums, k):
    cur = sum(nums[:k])
    best = cur
    for i in range(k, len(nums)):
        cur += nums[i] - nums[i - k]
        if cur > best:
            best = cur
    return best`,
        keyTrap: 'Re-summing nums[i-k+1:i+1] inside the loop degrades O(N) to O(N * K).',
        whenToPick: 'Fixed-width moving sums, moving averages, and rolling anomaly checks.',
      },
      {
        layer: 'pyspark',
        pattern: 'rangeBetween over epoch seconds for sparse rolling windows',
        language: 'python',
        codeExample: `from pyspark.sql import functions as F, Window

DAY = 86400
w = Window.partitionBy("store_id").orderBy(F.col("epoch_day")).rangeBetween(-6 * DAY, 0)
df_rolled = df.withColumn("rev_7d_sum", F.sum("revenue").over(w))`,
        keyTrap: 'Forgetting to handle missing zeros when dividing by count() vs fixed 7.0 skews closed-store averages upward.',
        whenToPick: 'Large distributed rolling metrics across millions of store-SKU pairs.',
      },
      {
        layer: 'modeling',
        pattern: 'Accumulating snapshot vs daily periodic snapshot mart',
        language: 'sql',
        codeExample: `-- Periodic daily snapshot (1 row per store_id + date_sk, including 0-sale days)
-- Eliminates repeating expensive calendar-spine joins in every BI query.`,
        keyTrap: 'Mixing additive metrics (revenue) with non-additive ratios (rolling_avg) without storing numerator and denominator separately.',
        whenToPick: 'Gold BI tables read repeatedly by dozens of dashboards.',
      },
      {
        layer: 'sysdesign',
        pattern: 'Sub-pane pre-aggregation for hopping streaming windows',
        language: 'text',
        codeExample: `Events -> 1-min Tumbling Sub-Panes (stored once)
  -> On slide tick: sum last 60 sub-panes -> Emit 1-hr Hopping Metric
  -> Memory drops from 60x raw events to 60 tiny scalar counters per key.`,
        keyTrap: 'Recomputing 1-hour windows every second from raw events blows up CPU and state store size.',
        whenToPick: 'High-QPS fraud velocity counters, alerting, and real-time KPIs.',
      },
      {
        layer: 'cloud',
        pattern: 'Snowflake Dynamic Tables vs Materialized Views vs Streams & Tasks',
        language: 'sql',
        codeExample: `CREATE OR REPLACE DYNAMIC TABLE mart_store_7d
  TARGET_LAG = '15 minutes'
  WAREHOUSE = transform_wh
AS
SELECT store_id, sale_date, SUM(revenue) AS daily_rev
FROM raw_sales
GROUP BY 1, 2;
-- Dynamic Tables: declarative multi-table incremental DAGs
-- Streams & Tasks: imperative custom MERGE/UDF logic
-- Materialized Views: single-table auto-maintained query accelerator`,
        keyTrap: 'Using a Materialized View for multi-table joins or non-deterministic functions fails compilation in Snowflake.',
        whenToPick: 'Day 04 Snowflake Wildcard: choosing the lightest native automation.',
      },
      {
        layer: 'ai',
        pattern: 'Rolling evaluation metrics & drift tracking across prompt versions',
        language: 'python',
        codeExample: `# Track 7-day rolling groundedness, citation rate, and p95 latency
# partitioned by prompt_version so model regressions surface immediately.`,
        keyTrap: 'Averaging eval scores across all time hides a sudden drop after yesterday’s prompt or embedding model deploy.',
        whenToPick: 'LLM observability and continuous evaluation dashboards.',
      },
    ],
    traps: [
      { title: 'ROWS vs RANGE Confusion', severity: 'Critical', symptom: '7-day average spans 14 real calendar days for slow-moving SKUs.', rootCause: 'Using ROWS BETWEEN 6 PRECEDING without filling missing dates.', fix: 'Build a contiguous calendar spine or use RANGE INTERVAL 6 DAY PRECEDING.' },
      { title: 'Hopping Window State Explosion', severity: 'High', symptom: 'Streaming job uses 10x more RAM than raw event volume.', rootCause: 'Each event is stored separately inside every overlapping window.', fix: 'Pre-aggregate non-overlapping sub-panes (GCD of size and slide).' },
      { title: 'Rolling Distinct Counts', severity: 'High', symptom: '7-day unique shoppers runs out of memory on 500M users.', rootCause: 'Exact COUNT(DISTINCT) cannot simply be summed across daily sub-panes.', fix: 'Use HyperLogLog (HLL) sketches to merge daily unique counts approximately with tiny RAM.' },
    ],
    interviewQas: [
      { question: 'What is the difference between ROWS BETWEEN and RANGE BETWEEN in SQL window functions?', signal: 'Core SQL interview classic.', modelAnswer: 'ROWS counts physical rows before or after the current row regardless of their values or ties. RANGE bounds values logically relative to the current row’s ORDER BY value, so ties stay grouped together and calendar intervals like 6 days preceding honor actual date gaps rather than skipping missing days.' },
      { question: 'How do you avoid inflating a 7-day rolling average when a store is closed for two days?', signal: 'Tests real-world business care.', modelAnswer: 'First aggregate raw transactions to the daily grain, then LEFT JOIN onto a contiguous date spine so closed days explicitly receive 0 revenue. Only then compute the 7-day window divided by 7—or flag partial trailing windows during the first 6 days.' },
      { question: 'Why can’t you sum daily COUNT(DISTINCT user_id) values to get a 7-day rolling unique user count?', signal: 'Tests semi-additive/non-additive metrics.', modelAnswer: 'Repeat buyers appear in multiple days, so summing daily distinct counts double-counts them. In exact SQL you must scan the raw 7-day set; at petabyte scale you store daily HyperLogLog sketches and union them—giving ~1% error at a tiny fraction of memory.' },
      { question: 'When would you pick Snowflake Dynamic Tables vs Materialized Views vs Streams & Tasks?', signal: 'Cloud platform mastery.', modelAnswer: 'Materialized Views excel for single-table projections and simple aggregations with zero orchestration and automatic query rewrite. Dynamic Tables shine for declarative multi-table incremental transformation DAGs with a TARGET_LAG SLA. Streams and Tasks are best when you need imperative procedural control, side effects, external API calls, or complex multi-step MERGE logic.' },
      { question: 'How do streaming engines keep hopping windows from multiplying memory usage?', signal: 'Systems depth.', modelAnswer: 'They slice the hopping window into tumbling sub-panes sized to the greatest common divisor of window length and slide interval. Each incoming event updates only one pane; when the slide ticks, the engine merges the active pane summaries.' },
      { question: 'Why do window functions execute after WHERE and GROUP BY in SQL?', signal: 'Logical query processing.', modelAnswer: 'SQL evaluates FROM/JOIN, then WHERE, then GROUP BY/HAVING, then SELECT window functions, then QUALIFY, then ORDER BY/LIMIT. That is why filtering a window output directly inside WHERE fails and requires a CTE or QUALIFY.' },
    ],
    followUps: [
      {
        topic: 'Scaling Rolling Metrics to Billions of Keys',
        probes: [
          { probe: 'How do you avoid recomputing the last 30 days every night on a 5TB retail table?', trapToAvoid: 'Scanning the full table daily.', answer: 'Store daily pre-aggregated store-SKU totals partitioned by sale_date. Nightly runs only process yesterday’s partition and join the prior 29 compact daily summary partitions—reducing I/O by 100x.' },
        ],
      },
    ],
    cheatSheet: {
      explainOutLoud: [
        'ROWS counts physical rows; RANGE counts logical time/value spans and groups ties.',
        'Fill sparse dates with a calendar spine and aggregate to daily grain before running rolling averages.',
        'Use HyperLogLog sketches for scalable rolling distinct counts; use sub-panes for hopping streaming windows.',
        'In Snowflake: MV for single-table speed, Dynamic Tables for declarative DAGs, Streams & Tasks for custom imperative flows.',
      ],
      doDont: [
        { doItem: 'Pre-aggregate to target grain before windowing.', dontItem: 'Run ROWS 6 PRECEDING on raw transaction rows.' },
        { doItem: 'Use HLL sketches for large rolling uniques.', dontItem: 'Sum daily COUNT(DISTINCT) totals.' },
        { doItem: 'Use QUALIFY to filter window results cleanly.', dontItem: 'Filter ROW_NUMBER() directly inside WHERE.' },
        { doItem: 'Pick Dynamic Tables for declarative multi-table lag.', dontItem: 'Force joins into single-table Materialized Views.' },
      ],
    },
  },
  {
    dayNumber: 5,
    questionId: 'concepts-009',
    title: 'Sessionization & State',
    subtitle: '30-minute inactivity gaps, Chandy-Lamport checkpoints, interval merging, and stateful streaming recovery.',
    domainTag: 'Media Streaming',
    estimatedReadMinutes: 40,
    definition: {
      plainEnglish:
        'Sessionization groups a user’s continuous stream of events into discrete activity episodes—starting a new session whenever the gap since the previous event exceeds an inactivity threshold (typically 30 minutes). Because the engine must remember the user’s last seen timestamp across records, sessionization is the canonical stateful data engineering problem.',
      analogy:
        'Think of reading chapters in a book with a bookmark. As long as you flip back within 30 minutes, you stay in the same reading session; walk away for dinner and come back an hour later, and a new reading session begins.',
      whyItMatters: [
        'Engagement metrics (watch time per session, bounce rate, funnel conversion) depend on accurate inactivity boundaries.',
        'Distributed checkpointing (Chandy-Lamport barriers) ensures long-running stateful streaming workers recover seamlessly without losing open sessions.',
        'Handling out-of-order clicks inside a session can merge two previously separate sessions into one.',
      ],
      contrasts: [
        { term: 'Fixed Window', meaning: 'Clock-aligned buckets independent of user behavior.', guarantee: 'Bounded wait, simple state.', example: '10:00–10:30 bucket splits a binge-watch at 10:29.' },
        { term: 'Session Window', meaning: 'Data-driven buckets closed by an inactivity gap.', guarantee: 'Captures true user engagement journeys.', example: '30-minute gap closes session after viewer stops watching.' },
        { term: 'Gaps-and-Islands', meaning: 'Batch SQL pattern assigning monotonic session IDs via LAG + running SUM.', guarantee: 'Exact deterministic sessions across historical logs.', example: 'SUM(is_new_session) OVER (PARTITION BY user_id ORDER BY ts).' },
      ],
    },
    underTheHood: {
      summary:
        'In batch SQL, sessionization is a two-step window pass: compute time gap with LAG(), mark new-session flags (1/0), and take a running SUM() to generate session IDs. In streaming, each user keeps open state in RocksDB; Chandy-Lamport checkpoint barriers flow alongside records, snapshotting operator state consistently to object storage without halting ingestion.',
      lifecycle: [
        { step: '01', title: 'Deterministic Ordering', detail: 'Sort by (user_id, event_ts, event_id) so simultaneous clicks never invert start/end session bounds.' },
        { step: '02', title: 'Gap Flagging (LAG)', detail: 'Flag is_new = 1 when previous timestamp is NULL or gap > 30 minutes.' },
        { step: '03', title: 'Running SUM Island ID', detail: 'Compute cumulative sum of is_new per user to assign session_seq = 1, 2, 3.' },
        { step: '04', title: 'Distributed Checkpoint (Streaming)', detail: 'Chandy-Lamport barriers trigger async incremental state snapshots to S3/GCS so crashes resume exactly from the last aligned offset.' },
      ],
      semantics: [
        { name: 'Chandy-Lamport Barrier', detail: 'Special control marker injected into streams; operators snapshot state once all upstream barriers align, guaranteeing consistent global recovery.' },
        { name: 'Session Merging', detail: 'If a late click bridges the 30-min gap between Session 1 and Session 2, streaming engines merge both sessions into a single continuous window.' },
        { name: 'State TTL Eviction', detail: 'Active session timers expire once watermark passes last_event_ts + gap_timeout so abandoned user state never leaks RAM.' },
      ],
      tieBreakerRule:
        'Always append event_id as a tie-breaker in both LAG() and cumulative SUM() ORDER BY clauses so identical timestamps never produce fluctuating session boundaries.',
    },
    beforeAfter: {
      scenario: 'User U1 clicks play at 10:00, pauses at 10:12, resumes at 10:25, walks away, and returns at 11:10.',
      rawInput: {
        caption: 'Media clickstream events for user U1',
        columns: ['user_id', 'event_id', 'event_ts', 'action'],
        rows: [
          ['U1', 'e1', '10:00:00', 'PLAY'],
          ['U1', 'e2', '10:12:00', 'PAUSE'],
          ['U1', 'e3', '10:25:00', 'PLAY'],
          ['U1', 'e4', '11:10:00', 'PLAY'],
        ],
      },
      naiveLabel: 'Broken Clock Bucketing (splits 10:25 -> 11:10 cleanly, breaks 10:25 -> 10:35)',
      naiveCode: `SELECT user_id, DATE_TRUNC('hour', event_ts) AS session_id, COUNT(*)
FROM events GROUP BY 1, 2;`,
      naiveOutput: {
        caption: 'Arbitrary clock boundaries misattribute sessions starting at :55',
        columns: ['user_id', 'session_id', 'events'],
        rows: [['U1', '10:00', '3'], ['U1', '11:00', '1']],
      },
      whyBroken:
        'Clock buckets break whenever a user starts watching at 10:50 and keeps watching through 11:05.',
      correctLabel: 'Exact 30-Min Inactivity Sessionization (LAG + Running SUM)',
      correctCode: `WITH flagged AS (
  SELECT user_id, event_id, event_ts,
    CASE
      WHEN LAG(event_ts) OVER w IS NULL
        OR TIMESTAMP_DIFF(event_ts, LAG(event_ts) OVER w, MINUTE) > 30
      THEN 1 ELSE 0
    END AS is_new
  FROM events
  WINDOW w AS (PARTITION BY user_id ORDER BY event_ts, event_id)
),
numbered AS (
  SELECT *, SUM(is_new) OVER (
    PARTITION BY user_id ORDER BY event_ts, event_id
    ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
  ) AS session_num
  FROM flagged
)
SELECT user_id, session_num, MIN(event_ts) AS started_at, MAX(event_ts) AS ended_at
FROM numbered GROUP BY 1, 2;`,
      correctOutput: {
        caption: 'True Inactivity Sessions: e1–e3 grouped; 45m break starts Session 2',
        columns: ['user_id', 'session_num', 'started_at', 'ended_at'],
        rows: [['U1', '1', '10:00:00', '10:25:00'], ['U1', '2', '11:10:00', '11:10:00']],
      },
      whyCorrect:
        'Every gap strictly over 30 minutes increments session_num deterministically, independent of clock alignment.',
    },
    playbook: [
      { layer: 'sql', pattern: 'LAG + running SUM gaps-and-islands', language: 'sql', codeExample: `SUM(CASE WHEN prev_ts IS NULL OR gap_min > 30 THEN 1 ELSE 0 END)
  OVER (PARTITION BY user_id ORDER BY event_ts, event_id) AS session_num`, keyTrap: 'Omitting ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW defaults to RANGE, lumping tied timestamps together unexpectedly.', whenToPick: 'Batch clickstream, playback, and login sessionization.' },
      { layer: 'python', pattern: 'Sort-then-group streaming sessionizer', language: 'python', codeExample: `def sessionize(events, gap_sec=1800):
    events = sorted(events, key=lambda e: (e["user_id"], e["ts"], e["id"]))
    sessions, cur = [], []
    for e in events:
        if cur and (e["user_id"] != cur[-1]["user_id"] or e["ts"] - cur[-1]["ts"] > gap_sec):
            sessions.append(cur)
            cur = []
        cur.append(e)
    if cur:
        sessions.append(cur)
    return sessions`, keyTrap: 'Forgetting to sort by user_id first mixes sessions across users.', whenToPick: 'Local processing, unit tests, and Python ETL transforms.' },
      { layer: 'dsa', pattern: 'Merge overlapping intervals (O(N log N))', language: 'python', codeExample: `def merge_intervals(intervals):
    intervals.sort(key=lambda x: x[0])
    merged = [intervals[0]]
    for s, e in intervals[1:]:
        if s <= merged[-1][1]:
            merged[-1][1] = max(merged[-1][1], e)
        else:
            merged.append([s, e])
    return merged`, keyTrap: 'Using strict < misses touching windows [1, 3] and [3, 5] that belong together.', whenToPick: 'Session bridging, watch-time deduplication, and maintenance downtime windows.' },
      { layer: 'pyspark', pattern: 'Structured Streaming session_window + watermark', language: 'python', codeExample: `from pyspark.sql import functions as F
sessions = (
    clicks.withWatermark("event_time", "15 minutes")
    .groupBy("user_id", F.session_window("event_time", "30 minutes"))
    .agg(F.count("*").alias("event_count"))
)`, keyTrap: 'Not setting a watermark prevents Spark from ever closing expired sessions.', whenToPick: 'Real-time media playback and live funnel tracking.' },
      { layer: 'modeling', pattern: 'Session Fact Table (grain: 1 row per user_session_id)', language: 'sql', codeExample: `-- Store session_id = HASH(user_id, started_at, first_event_id)
-- Include duration_sec, event_count, entry_screen, exit_screen, device_type.`, keyTrap: 'Re-using sequential integers (1, 2, 3) as global session IDs breaks merges when older backfills insert Session 0.', whenToPick: 'Product analytics & playback engagement star schemas.' },
      { layer: 'sysdesign', pattern: 'Stateful Flink/Spark + RocksDB + async incremental checkpoints', language: 'text', codeExample: `Clickstream Kafka -> Flink (RocksDB local SSD state)
  -> Async incremental checkpoints every 30s -> S3/GCS
  -> Emit closed sessions on watermark -> Iceberg + ClickHouse`, keyTrap: 'Keeping checkpoints synchronous pauses throughput under heavy state growth.', whenToPick: 'Million-user streaming sessionization with strict sub-minute SLA.' },
      { layer: 'cloud', pattern: 'Mistake Vault Checkpoint (Day 05 Wildcard): Top 3 Traps Review', language: 'text', codeExample: `Days 1–4 Checkpoint:
1. Missing monotonic tie-breaker in dedup (Day 01)
2. NOT IN with nullable subquery (Day 02)
3. Processing-time grouping & unguarded future clocks (Day 03)
4. ROWS BETWEEN on sparse calendar dates (Day 04)`, keyTrap: 'Moving on to SCD2 and Skew without fixing recurring SQL/state bugs compounds mistakes in mocks.', whenToPick: 'Day 05 mid-sprint review to lock in muscle memory.' },
      { layer: 'ai', pattern: 'Conversation session state & rolling summary compaction', language: 'python', codeExample: `# Group chat turns into 30m sessions; summarize older turns past token budget
# so long-running support sessions stay grounded without context overflow.`, keyTrap: 'Passing raw unbounded conversation logs into LLM prompts blows up latency, cost, and hallucination rate.', whenToPick: 'Multi-turn AI agent and support copilot pipelines.' },
    ],
    traps: [
      { title: 'Default RANGE Frame in Running SUM', severity: 'High', symptom: 'Simultaneous clicks get the exact same session_num even when split should follow event_id.', rootCause: 'Omitting ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW.', fix: 'Explicitly specify ROWS frame + unique event_id tie-breaker.' },
      { title: 'Non-Deterministic Session Keys', severity: 'High', symptom: 'Backfilling an earlier missing click renumbers every later session ID.', rootCause: 'Using sequential session_num (1, 2, 3) as the primary key in downstream tables.', fix: 'Mint session_id as HASH(user_id, min_event_ts, first_event_id).' },
      { title: 'Checkpoint Alignment Backpressure', severity: 'Medium', symptom: 'Flink streaming checkpoints time out during spikes.', rootCause: 'One skewed key stalls barrier alignment across operators.', fix: 'Enable unaligned checkpoints or fix key skew upstream.' },
    ],
    interviewQas: [
      { question: 'Write the SQL logic to sessionize clickstream data using a 30-minute inactivity gap.', signal: 'Most frequently asked DE SQL pattern.', modelAnswer: 'Use LAG(event_ts) partitioned by user_id and ordered by (event_ts, event_id). Flag is_new_session = 1 whenever the previous timestamp is NULL or the difference exceeds 30 minutes. Then take a running SUM(is_new_session) with ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW to assign each event to a deterministic session group.' },
      { question: 'How do Chandy-Lamport checkpoints prevent data loss without stopping the whole streaming cluster?', signal: 'Senior streaming architecture knowledge.', modelAnswer: 'The coordinator injects lightweight barrier markers into the stream. Each operator continues processing normal records and snapshots its local state asynchronously to durable storage as soon as barriers from all its upstream channels align. On failure, every task rewinds cleanly to the last completed checkpoint offset and replays without duplicating or dropping state.' },
      { question: 'What happens if a late event lands right between two closed streaming sessions?', signal: 'Edge-case depth.', modelAnswer: 'Within the watermark window, stateful engines merge the two overlapping sessions into one combined session and emit a retraction or updated aggregate. Past the watermark, a nightly batch reconciliation job re-sessionizes the affected user-date partitions to guarantee exact history.' },
      { question: 'Why should you add ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW to the running SUM?', signal: 'SQL internals catch.', modelAnswer: 'ANSI SQL defaults to RANGE when ORDER BY is present, which groups tied timestamps together. Using ROWS ensures each ordered event receives its exact cumulative total.' },
      { question: 'How do you handle a bot generating 100,000 events per second in a sessionization pipeline?', signal: 'Production skew handling.', modelAnswer: 'Filter or classify known bot user_ids upstream into a separate side channel, or cap maximum session duration (for example, force-split sessions longer than 24 hours) so one bad actor never explodes operator state.' },
      { question: 'How do you compute total unique watch time when a viewer opens two browser tabs playing the same video?', signal: 'Connects SQL/Python to DSA.', modelAnswer: 'Treat each playback segment as a [start_ts, end_ts] interval per user, sort by start_ts, merge all overlapping intervals (if next.start <= current.end, extend current.end), and sum the merged durations.' },
    ],
    followUps: [
      {
        topic: 'Mid-Sprint Mistake Review',
        probes: [
          { probe: 'If your checkpoint finishes in 2s normally but jumps to 4 minutes after adding a feature, where do you look first?', trapToAvoid: 'Blaming S3 bandwidth immediately.', answer: 'Inspect RocksDB state size per subtask, key cardinality, and barrier alignment lag in the Flink/Spark UI. Unbounded keys or missing TTL eviction usually cause checkpoint bloat.' },
        ],
      },
    ],
    cheatSheet: {
      explainOutLoud: [
        'Sessionization = LAG() to flag gaps > 30 min + running SUM() with explicit ROWS frame.',
        'Hash session IDs off (user_id, start_ts, first_event_id)—never expose sequential integers as PKs.',
        'Streaming uses RocksDB + Chandy-Lamport async checkpoints + TTL eviction.',
        'Merge overlapping playback intervals using O(N log N) Interval Merge.',
      ],
      doDont: [
        { doItem: 'Include event_id in ORDER BY tie-breakers.', dontItem: 'Rely on event_ts alone.' },
        { doItem: 'Cap max session length against bots.', dontItem: 'Let one scraper hold infinite state.' },
        { doItem: 'Use stable hashed session IDs.', dontItem: 'Use mutable row-number session PKs.' },
        { doItem: 'Merge overlapping intervals for watch time.', dontItem: 'Sum raw overlapping client pings.' },
      ],
    },
  },
  {
    dayNumber: 6,
    questionId: 'concepts-023',
    title: 'Slowly Changing Dimensions — SCD Type 2',
    subtitle: 'Log-based WAL/binlog CDC, bi-temporal validity intervals, hash diffs, and zero-overlap Delta MERGE.',
    domainTag: 'Subscriptions / HR',
    estimatedReadMinutes: 45,
    definition: {
      plainEnglish:
        'Slowly Changing Dimension Type 2 (SCD2) preserves complete history of attribute changes by closing the old version row (setting valid_to and is_current = false) and inserting a brand-new row with valid_from set to the change time. Every historical fact can then join the exact plan tier or department active when the event happened.',
      analogy:
        'Think of a lease history binder rather than erasing your old address with white-out. Every time you move apartments, your old lease gets stamped with a move-out date, and a new lease page is added with a move-in date—no two leases cover the same night.',
      whyItMatters: [
        'Overwriting a customer’s plan_tier from BASIC to ENTERPRISE (SCD1) illegally rewrites last quarter’s revenue attribution.',
        'Log-based CDC (Debezium reading Postgres WAL/MySQL binlog) captures every insert, update, and delete with zero polling load and exact commit order.',
        'Bi-temporal SaaS modeling distinguishes business effective time (when the upgrade took effect) from system recorded time (when we learned about it).',
      ],
      contrasts: [
        { term: 'SCD Type 1', meaning: 'Overwrite attribute in place.', guarantee: 'Zero history; best for fixing typos.', example: 'Correcting a misspelled email address.' },
        { term: 'SCD Type 2', meaning: 'Insert new row + expire old validity window.', guarantee: 'Full point-in-time historical truth.', example: 'Tracking subscription plan upgrades/downgrades.' },
        { term: 'Log-Based CDC vs Polling', meaning: 'Reads DB WAL/binlog vs repeated SELECT WHERE updated_at > X.', guarantee: 'Captures hard deletes & rapid intermediate updates.', example: 'Debezium streaming exact committed DB mutations.' },
      ],
    },
    underTheHood: {
      summary:
        'To keep SCD2 airtight, validity intervals must never overlap and never leave unexplained gaps: previous.valid_to = next.valid_from (half-open [valid_from, valid_to) intervals avoid double-matching boundary timestamps). HashDiff MD5/SHA256 over tracked columns skips creating bogus duplicate versions when irrelevant metadata changes.',
      lifecycle: [
        { step: '01', title: 'WAL / Binlog Capture', detail: 'Debezium reads committed database logs in LSN order—zero table scans, captures hard deletes and intermediate flips (BASIC -> PRO -> BASIC).' },
        { step: '02', title: 'HashDiff Change Detection', detail: 'Compare SHA-256 of tracked SCD2 attributes against the current active row; skip no-op updates.' },
        { step: '03', title: 'Two-Action Atomic MERGE', detail: 'In Delta/Snowflake, stage two rows for each changed key: one to expire the old current row (valid_to = change_ts, is_current = false) and one to insert the new current row.' },
        { step: '04', title: 'Half-Open Join Enforcement', detail: 'Join facts with event_ts >= valid_from AND event_ts < valid_to so boundary events match precisely 1 version.' },
      ],
      semantics: [
        { name: 'Half-Open Interval [from, to)', detail: 'Inclusive start, exclusive end. Guarantees an event landing at the exact transition timestamp matches only the new version.' },
        { name: 'Open-Ended Sentinel', detail: 'Active row stores valid_to = 9999-12-31 or NULL (prefer 9999-12-31 to avoid COALESCE inside range joins).' },
        { name: 'Hard Delete Handling', detail: 'CDC delete closes the active row (valid_to = delete_ts, is_current = false, is_deleted = true) instead of erasing history.' },
      ],
      tieBreakerRule:
        'Always use half-open intervals [valid_from, valid_to), normalize column order + delimiter before hashing HashDiff, and verify zero overlapping intervals per natural key in CI.',
    },
    beforeAfter: {
      scenario: 'Customer C1 upgrades from BASIC ($20) to PRO ($100) on 2026-12-10; a payment lands at the exact upgrade second 00:00:00.',
      rawInput: {
        caption: 'dim_subscription_scd2 versions for customer C1',
        columns: ['sub_sk', 'customer_id', 'plan', 'valid_from', 'valid_to', 'is_current'],
        rows: [
          ['101', 'C1', 'BASIC', '2026-12-01 00:00:00', '2026-12-10 00:00:00', 'false'],
          ['102', 'C1', 'PRO', '2026-12-10 00:00:00', '9999-12-31 23:59:59', 'true'],
        ],
      },
      naiveLabel: 'Broken BETWEEN Join (double-matches boundary timestamp!)',
      naiveCode: `SELECT f.invoice_id, d.plan
FROM invoices f
JOIN dim_subscription_scd2 d
  ON f.customer_id = d.customer_id
  AND f.billed_at BETWEEN d.valid_from AND d.valid_to;`,
      naiveOutput: {
        caption: 'Corrupted Fan-Out: Invoice INV-9 duplicated across BASIC and PRO',
        columns: ['invoice_id', 'plan'],
        rows: [['INV-9', 'BASIC'], ['INV-9', 'PRO']],
      },
      whyBroken:
        'BETWEEN is inclusive on both ends, so 2026-12-10 00:00:00 matches both the closing BASIC row and opening PRO row.',
      correctLabel: 'Half-Open Interval Join [valid_from, valid_to)',
      correctCode: `SELECT f.invoice_id, d.plan
FROM invoices f
JOIN dim_subscription_scd2 d
  ON f.customer_id = d.customer_id
  AND f.billed_at >= d.valid_from
  AND f.billed_at < d.valid_to;`,
      correctOutput: {
        caption: 'Exact Single Match: INV-9 attributed cleanly to PRO',
        columns: ['invoice_id', 'plan'],
        rows: [['INV-9', 'PRO']],
      },
      whyCorrect:
        'Half-open bounds guarantee every timestamp lands inside strictly one validity interval.',
    },
    playbook: [
      { layer: 'sql', pattern: 'Point-in-time half-open SCD2 join + overlap test', language: 'sql', codeExample: `-- Overlap DQ assertion (must return 0 rows)
SELECT customer_id
FROM dim_subscription_scd2
WHERE valid_from >= valid_to
UNION ALL
SELECT a.customer_id
FROM dim_subscription_scd2 a
JOIN dim_subscription_scd2 b
  ON a.customer_id = b.customer_id
  AND a.sub_sk <> b.sub_sk
  AND a.valid_from < b.valid_to
  AND a.valid_to > b.valid_from;`, keyTrap: 'Missing the overlap test lets buggy backfills double-count revenue silently for months.', whenToPick: 'Every SCD2 dimension mart and CI audit.' },
      { layer: 'python', pattern: 'Deterministic HashDiff with null-safe canonical delimiter', language: 'python', codeExample: `import hashlib

def scd2_hash_diff(values: list) -> str:
    canonical = "\\x1f".join(
        "<NULL>" if v is None else str(v).strip()
        for v in values
    )
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()`, keyTrap: 'Concatenating values without a delimiter causes ("AB", "C") and ("A", "BC") to collide on the same hash.', whenToPick: 'Change-detection pipelines avoiding unnecessary SCD2 versions.' },
      { layer: 'dsa', pattern: 'Merge two sorted SCD2 timelines in O(N + M)', language: 'python', codeExample: `def merge_timelines(a, b):
    i = j = 0
    out = []
    while i < len(a) and j < len(b):
        if a[i]["valid_from"] <= b[j]["valid_from"]:
            out.append(a[i]); i += 1
        else:
            out.append(b[j]); j += 1
    return out + a[i:] + b[j:]`, keyTrap: 'Forgetting to deduplicate identical adjacent plan states bloats history.', whenToPick: 'Rebuilding bi-temporal SCD2 dimensions from two source feeds.' },
      { layer: 'pyspark', pattern: 'Incremental Delta Lake SCD2 two-row staged MERGE', language: 'python', codeExample: `# Stage 1: Existing changed keys emit mergeKey = customer_id (expire old row)
# Stage 2: Same changed keys emit mergeKey = NULL (force WHEN NOT MATCHED insert)
delta_tbl.alias("t").merge(staged.alias("s"), "t.customer_id = s.mergeKey AND t.is_current = true") \\
  .whenMatchedUpdate(
    condition="s.hash_diff <> t.hash_diff",
    set={"is_current": "false", "valid_to": "s.effective_at"}
  ) \\
  .whenNotMatchedInsertAll() \\
  .execute()`, keyTrap: 'Delta MERGE cannot both UPDATE and INSERT from a single source row—staging a duplicate row with NULL mergeKey solves it atomically in one transaction.', whenToPick: 'Scalable Lakehouse SCD2 pipelines on Databricks/Delta/Iceberg.' },
      { layer: 'modeling', pattern: 'Bi-temporal SaaS MRR (valid_time + recorded_time)', language: 'sql', codeExample: `-- Track BOTH effective_from/effective_to (business truth)
-- and recorded_from/recorded_to (audit: what Finance knew when closing Q3).`, keyTrap: 'Single-temporal SCD2 cannot explain why Q3 ARR changed after a retroactive contract amendment.', whenToPick: 'Subscription billing, HR comp, insurance, and FinTech ledgers.' },
      { layer: 'sysdesign', pattern: 'Debezium WAL -> Kafka -> Iceberg/Delta ACID SCD2', language: 'text', codeExample: `Postgres WAL -> Debezium -> Kafka (compact topic by PK)
  -> Micro-batch Spark dedup by LSN -> Delta staged SCD2 MERGE
  -> Liquid Clustered by (is_current, customer_id)`, keyTrap: 'Polling SELECT * WHERE updated_at > X misses hard deletes and intermediate state changes.', whenToPick: 'Low-impact real-time replication from OLTP production DBs.' },
      { layer: 'cloud', pattern: 'Databricks Deep Dive: Unity Catalog, Liquid Clustering, Photon, Time Travel', language: 'sql', codeExample: `CREATE TABLE main.gold.dim_subscriptions (
  sub_sk BIGINT, customer_id STRING, plan STRING,
  valid_from TIMESTAMP, valid_to TIMESTAMP, is_current BOOLEAN
)
USING DELTA
CLUSTER BY (is_current, customer_id);
-- Liquid Clustering replaces rigid Z-ORDER/partitioning with incremental layout
-- Time Travel: SELECT * FROM dim_subscriptions VERSION AS OF 42;
-- Unity Catalog: centralized RBAC, lineage & PII column masks`, keyTrap: 'Over-partitioning Delta tables by customer_id creates millions of tiny files; use Liquid Clustering instead.', whenToPick: 'Day 06 Databricks Wildcard mastery.' },
      { layer: 'ai', pattern: 'Versioned policy docs with effective_from / valid_to metadata', language: 'python', codeExample: `# Mirror SCD2 validity columns on vector index chunks so regulatory Q&A
# can answer "What was our refund policy on Dec 1, 2026?" accurately.`, keyTrap: 'Overwriting vector embeddings in place destroys auditability for legal/HR copilots.', whenToPick: 'Enterprise HR, legal, and compliance RAG knowledge bases.' },
    ],
    traps: [
      { title: 'BETWEEN Boundary Double-Match', severity: 'Critical', symptom: 'Exact upgrade-second invoices appear twice in MRR.', rootCause: 'Using inclusive BETWEEN instead of [valid_from, valid_to).', fix: 'Always write event_ts >= valid_from AND event_ts < valid_to.' },
      { title: 'HashDiff Delimiter Collision', severity: 'Medium', symptom: 'Plan updates silently fail to trigger a new SCD2 version.', rootCause: 'Concatenating nullable fields without sentinel & separator.', fix: 'Use explicit "<NULL>" token and unit separator "\\x1f" (or concat_ws with typed length prefix).' },
      { title: 'Late-Arriving Dimension Mutation', severity: 'High', symptom: 'Retroactive contract update lands before the previous row, creating inverted dates.', rootCause: 'Assuming every incoming CDC event is strictly newer than the active row.', fix: 'Support historical splice insertion (recomputing the affected key’s full ordered interval chain) for out-of-order updates.' },
    ],
    interviewQas: [
      { question: 'Why is log-based CDC (Debezium) better than timestamp polling?', signal: 'Core replication architecture.', modelAnswer: 'Timestamp polling puts extra query load on OLTP indexes, misses hard deletes completely, and collapses rapid intermediate state changes (like UPGRADE then DOWNGRADE inside 5 minutes). Log-based CDC tails the database WAL/binlog asynchronously, capturing every committed insert, update, and delete in exact transaction order with minimal DB overhead.' },
      { question: 'How do you update and insert the new version atomically in Delta Lake SCD2?', signal: 'Classic Databricks/Spark interview question.', modelAnswer: 'A single MERGE statement cannot both UPDATE and INSERT from the same matched source row. So I union two copies of changed records: one with mergeKey = customer_id (which matches and expires the old active row) and one with mergeKey = NULL (which misses and inserts the new active row)—committing both cleanly inside one ACID transaction.' },
      { question: 'Why use half-open intervals [valid_from, valid_to) instead of BETWEEN?', signal: 'Prevents classic fan-out bug.', modelAnswer: 'When row 1 ends at 10:00:00 and row 2 begins at 10:00:00, BETWEEN matches both rows and duplicates any fact event occurring at 10:00:00. Half-open bounds (>= valid_from AND < valid_to) guarantee every point in time matches strictly one version.' },
      { question: 'Explain Databricks Liquid Clustering vs traditional partitioning and Z-ORDER.', signal: 'Modern Lakehouse depth.', modelAnswer: 'Traditional Hive partitioning forces rigid directory layouts that cause small-file blowouts on high-cardinality columns, and Z-ORDER rewrites whole partitions expensively. Liquid Clustering (CLUSTER BY) adapts file layout incrementally without rigid directories, supports high-cardinality keys like customer_id, and allows changing clustering keys without full table rewrites.' },
      { question: 'How do you handle a late-arriving fact that arrives before its dimension row?', signal: 'Tests inferred member pattern.', modelAnswer: 'Insert an inferred placeholder row in the dimension table with is_inferred = true and default attributes, assign its surrogate key to the fact so referential integrity holds, and later overwrite the placeholder via SCD1 when the real dimension event arrives.' },
      { question: 'What is the purpose of a HashDiff column in SCD2?', signal: 'Practical pipeline optimization.', modelAnswer: 'Hashing all tracked attributes into one deterministic SHA-256 column turns a brittle 30-column OR comparison into a single equality check, skipping noisy no-op updates efficiently.' },
    ],
    followUps: [
      {
        topic: 'Bi-Temporal Auditing & GDPR Deletes',
        probes: [
          { probe: 'How do you honor a GDPR right-to-be-forgotten request on an SCD2 dimension?', trapToAvoid: 'Saying "just set is_deleted = true."', answer: 'Setting a flag leaves PII inside historical rows. Anonymize/crypto-shred PII fields (email, name) across every historical version of that customer_id—or encrypt PII with a per-user KMS key and destroy the key—while preserving non-PII financial metrics and surrogate keys so aggregate revenue stays intact.' },
        ],
      },
    ],
    cheatSheet: {
      explainOutLoud: [
        'SCD2 tracks history by expiring the old row and inserting a new version—using half-open [valid_from, valid_to) intervals.',
        'Prefer log-based CDC (Debezium WAL/binlog) over timestamp polling so deletes and commit order are never lost.',
        'Use Delta’s staged NULL mergeKey trick to expire and insert atomically in one transaction.',
        'HashDiff detects real attribute changes; Unity Catalog + Liquid Clustering modernize Databricks governance and layout.',
      ],
      doDont: [
        { doItem: 'Join with >= valid_from AND < valid_to.', dontItem: 'Join SCD2 dates with inclusive BETWEEN.' },
        { doItem: 'Use sentinel 9999-12-31 for active valid_to.', dontItem: 'Force COALESCE() on every range join.' },
        { doItem: 'Crypto-shred/redact PII for GDPR across versions.', dontItem: 'Assume is_deleted = true erases PII.' },
        { doItem: 'Use Liquid Clustering for high-cardinality keys.', dontItem: 'Partition Delta tables by customer_id.' },
      ],
    },
  },
  {
    dayNumber: 7,
    questionId: 'concepts-059',
    title: 'Data Skew & Salting',
    subtitle: 'Diagnosing straggler tasks, two-phase aggregation, salted joins, AQE skew optimization, and Spark UI triage.',
    domainTag: 'AdTech (Light Pass)',
    estimatedReadMinutes: 40,
    definition: {
      plainEnglish:
        'Data skew happens when a small handful of keys (like NULL, a mega-advertiser, or a bot) hold a wildly disproportionate share of rows. In a distributed cluster, 199 executors finish in 10 seconds while 1 unlucky executor grinds through 80% of the data for 45 minutes—or dies with OutOfMemoryError.',
      analogy:
        'Imagine 200 supermarket checkout lanes where customers pick a lane based on the first letter of their last name. If 70% of shoppers are named Smith, lane S backs up out the parking lot while 199 cashiers stand idle.',
      whyItMatters: [
        '90% of slow Spark jobs and shuffle OOM crashes trace back to key skew, not insufficient cluster size.',
        'Adding more executors does nothing to fix skew because all rows for one key still hash to one single task.',
        'Reading the Spark UI stage metrics (min / median / max task duration and shuffle spill) immediately pinpoints skew in under 30 seconds.',
      ],
      contrasts: [
        { term: 'Broadcast Join', meaning: 'Send small table (<100MB) to every executor.', guarantee: 'Zero shuffle on the huge skewed table.', example: 'Joining 5TB clicks to a 20MB advertisers dimension.' },
        { term: 'Two-Phase Salting', meaning: 'Append random salt [0..S-1] to distribute hot keys, then reduce globally.', guarantee: 'Splits 1 straggler task across S parallel tasks.', example: 'Ad click counts where top advertiser has 50% of clicks.' },
        { term: 'Spark AQE Skew Join', meaning: 'Adaptive Query Execution dynamically splits oversized shuffle partitions at runtime.', guarantee: 'Zero code changes for moderate join skew.', example: 'spark.sql.adaptive.skewJoin.enabled = true.' },
      ],
    },
    underTheHood: {
      summary:
        'When Spark shuffles on advertiser_id, hash(advertiser_id) % N sends every row of advertiser A to the exact same reduce partition. If that partition exceeds executor RAM, Spark spills sorted blocks to disk (shuffle spill memory vs disk) and stalls the entire stage. Two-phase salting breaks the monopoly by transforming hot_key into (hot_key, random_salt) for stage 1 and combining the S partial sums in stage 2.',
      lifecycle: [
        { step: '01', title: 'Spot Skew in Spark UI', detail: 'Check Stage Summary percentiles: if median task = 4s and max task = 28m, or 1 task shows 50GB shuffle read & disk spill, you have skew.' },
        { step: '02', title: 'Isolate & Filter Null/Bot Keys', detail: 'Check top-10 key frequencies first. Filtering invalid NULL or bot keys before shuffle often eliminates 90% of skew instantaneously.' },
        { step: '03', title: 'Choose Cheapest Mitigation', detail: 'Small build side? Broadcast. Moderate join skew? AQE. Extreme aggregation skew? Two-phase salted partial combine.' },
        { step: '04', title: 'Verify Balanced Percentiles', detail: 'Re-run and verify max task duration is within 2x–3x of median and shuffle spill to disk drops to 0.' },
      ],
      semantics: [
        { name: 'Salted Join Explosion', detail: 'For a join, salting the left table by [0..S-1] requires replicating the matching right-side hot keys S times—only salt the hot keys, not the entire right table!' },
        { name: 'Shuffle Spill (Memory vs Disk)', detail: 'Deserialized size spilled from RAM to SSD. High disk spill murders latency via serialization + disk I/O overhead.' },
        { name: 'Partial Aggregate Pushdown', detail: 'Associative ops (SUM, COUNT, MIN, MAX) reduce safely in two phases; exact MEDIAN or COUNT(DISTINCT) need sketches or secondary keying.' },
      ],
      tieBreakerRule:
        'Always check if NULL/bot filtering or Broadcast Join fixes the bottleneck before implementing manual salting—and in salted joins, replicate only the detected hot keys.',
    },
    beforeAfter: {
      scenario: 'AdTech clicks table has 100M rows where advertiser_id = "MEGA" accounts for 65M clicks.',
      rawInput: {
        caption: 'Key distribution before aggregation',
        columns: ['advertiser_id', 'click_count', 'share'],
        rows: [
          ['MEGA', '65,000,000', '65%'],
          ['ADV-002..ADV-999', '35,000,000', '35%'],
        ],
      },
      naiveLabel: 'Skewed Single-Phase Shuffle (1 executor processes 65M rows)',
      naiveCode: `SELECT advertiser_id, SUM(cost) AS total_spend
FROM ad_clicks
GROUP BY advertiser_id;`,
      naiveOutput: {
        caption: 'Task runtime percentiles: Median 3s · P95 5s · Max 18m (OOM spill!)',
        columns: ['partition_id', 'rows_processed', 'status'],
        rows: [['part_042 (MEGA)', '65,000,000', 'Disk Spill / OOM'], ['part_001..199', '~175,000', 'Done in 3s']],
      },
      whyBroken:
        'All 65M rows for MEGA hash to partition 42. Adding 500 extra workers cannot split a single key.',
      correctLabel: 'Two-Phase Salted Aggregation (Salt 0..19)',
      correctCode: `WITH salted AS (
  SELECT advertiser_id,
         ABS(HASH(click_id)) % 20 AS salt,
         SUM(cost) AS partial_spend
  FROM ad_clicks
  GROUP BY advertiser_id, salt
)
SELECT advertiser_id, SUM(partial_spend) AS total_spend
FROM salted
GROUP BY advertiser_id;`,
      correctOutput: {
        caption: 'Balanced Execution: MEGA split across 20 tasks; stage finishes in 14s',
        columns: ['partition_id', 'rows_processed', 'status'],
        rows: [['20 salted parts', '~3,250,000 each', 'Zero Spill'], ['Stage 2 reduce', '20 partial rows', 'Done in <1s']],
      },
      whyCorrect:
        'Stage 1 reduces 65M rows into 20 tiny partial sums in parallel; Stage 2 merges those 20 rows almost instantaneously.',
    },
    playbook: [
      { layer: 'sql', pattern: 'Two-stage salted GROUP BY rollup', language: 'sql', codeExample: `WITH stage1 AS (
  SELECT advertiser_id, MOD(ABS(HASH(click_id)), 16) AS salt, SUM(cost) AS p_cost
  FROM clicks GROUP BY 1, 2
)
SELECT advertiser_id, SUM(p_cost) AS total_cost FROM stage1 GROUP BY 1;`, keyTrap: 'Forgetting to handle AVG properly: never average partial averages—sum numerator and count separately!', whenToPick: 'Skewed warehouse rollups on BigQuery, Snowflake, Trino, or Spark SQL.' },
      { layer: 'python', pattern: 'Heavy-hitter detector flagging keys > 5% share', language: 'python', codeExample: `from collections import Counter

def find_hot_keys(keys, threshold=0.05):
    counts = Counter(keys)
    total = len(keys) or 1
    return {k: round(c / total, 4) for k, c in counts.items() if c / total > threshold}`, keyTrap: 'Storing raw counts in memory when keys are high-cardinality UUIDs—use Space-Saving/Misra-Gries or sample 1%.', whenToPick: 'Pre-flight skew detection scripts before kicking off expensive jobs.' },
      { layer: 'dsa', pattern: 'Bucket sort / Min-heap Top-K heavy hitters', language: 'python', codeExample: `import heapq
from collections import Counter

def top_k_frequent(nums, k):
    counts = Counter(nums)
    return [x for x, _ in heapq.nlargest(k, counts.items(), key=lambda p: p[1])]`, keyTrap: 'Full sort takes O(U log U); min-heap keeps it O(U log K).', whenToPick: 'Identifying skewed partition keys, top-K trending ads, or heavy traffic sources.' },
      { layer: 'pyspark', pattern: 'AQE + isolated hot-key salting + Broadcast fallback', language: 'python', codeExample: `spark.conf.set("spark.sql.adaptive.enabled", "true")
spark.conf.set("spark.sql.adaptive.skewJoin.enabled", "true")
spark.conf.set("spark.sql.adaptive.coalescePartitions.enabled", "true")

# For extreme known skew: split hot vs normal keys, salt+replicate ONLY hot keys
# Or use F.broadcast(small_dim) when dimension < 100MB`, keyTrap: 'Setting autoBroadcastJoinThreshold too high triggers Driver OOM during collect/broadcast.', whenToPick: 'Every production PySpark job touching high-volume event tables.' },
      { layer: 'modeling', pattern: 'Pre-aggregated hourly/campaign cube tables', language: 'sql', codeExample: `-- Roll raw clicks (100B rows) into hourly campaign facts (50M rows)
-- Keep bot_filtered_flag separate so dashboards never scan raw bot floods.`, keyTrap: 'Mixing bot floods and real user traffic inside the same partition key skews downstream ML joins.', whenToPick: 'AdTech attribution, clickstream, and high-QPS telemetry marts.' },
      { layer: 'sysdesign', pattern: 'Two-tier local combine + global reduce for 1M QPS clicks', language: 'text', codeExample: `Edge Kafka Consumers -> Local 10s tumbling pre-agg (in-memory)
  -> Emit (advertiser_id, shard_id, partial_clicks)
  -> Global Aggregator sums shards -> ClickHouse / Bigtable`, keyTrap: 'Sending every raw click across the network to one global key counter melts a single shard instantly.', whenToPick: '1M+ QPS click counting, bot filtering, and live billing.' },
      { layer: 'cloud', pattern: 'Spark UI Diagnostics Checklist (Day 07 Wildcard)', language: 'text', codeExample: `1. Stage Summary: max task >> median task? -> Data Skew
2. Shuffle Spill (Disk) > 0? -> Increase partitions / salt / RAM
3. GC Time > 10% of task time? -> Too many objects / small heap / cache bloat
4. 10,000+ tiny tasks (<100ms)? -> Small files / enable AQE coalesce`, keyTrap: 'Blindly bumping spark.executor.memory ignores root-cause skew and triples cloud bills.', whenToPick: 'Day 07 Spark UI triage and live debugging interviews.' },
      { layer: 'ai', pattern: 'Batching & adaptive routing for variable-length documents', language: 'python', codeExample: `# Sort/bucket documents by token length before GPU embedding inference
# Avoids padding 49 short reviews up to the 1 giant 8K-token manual in a batch.`, keyTrap: 'Naively batching skewed document lengths wastes 80%+ of GPU FLOPs on pad tokens.', whenToPick: 'Large-scale embedding generation and batch LLM inference.' },
    ],
    traps: [
      { title: 'Averaging Partial Averages', severity: 'Critical', symptom: 'Salted AVG produces completely wrong numbers when salt buckets have unequal counts.', rootCause: 'Mean of means != global mean.', fix: 'Pass SUM(x) and COUNT(x) out of stage 1; compute SUM(p_sum) / SUM(p_cnt) in stage 2.' },
      { title: 'Replicating the Entire Right Table', severity: 'High', symptom: 'Salted join explodes a 50GB table into 1TB across 20x salt replication.', rootCause: 'Salting every key instead of only the hot keys.', fix: 'Isolate top hot keys into a salted branch; join remaining 99% of keys normally.' },
      { title: 'Broadcast Driver OOM', severity: 'High', symptom: 'Spark driver crashes instantly with Java heap space on a broadcast join.', rootCause: 'Dimension table grew beyond driver memory or statistics were stale.', fix: 'Verify actual physical byte size, set safe autoBroadcastJoinThreshold, or drop broadcast hint.' },
    ],
    interviewQas: [
      { question: 'How do you spot data skew in the Spark UI in under 30 seconds?', signal: 'Hands-on Spark credibility.', modelAnswer: 'Open the slowest Stage and look at the Summary Metrics table across tasks. Classic skew shows a massive gap between the median/75th percentile task duration and the max task duration—say 199 tasks finish in 5 seconds while 1 task runs 30 minutes—paired with huge Shuffle Read Size and non-zero Shuffle Spill (Disk) on that single straggler.' },
      { question: 'Why doesn’t adding more executors fix a skewed GROUP BY?', signal: 'Fundamental distributed systems test.', modelAnswer: 'Because Spark routes every row sharing the same key hash to the exact same reduce task. Whether you have 20 executors or 2,000 executors, one single core still processes the entire skewed key sequentially.' },
      { question: 'Walk through the exact mechanics of a salted join.', signal: 'Core PySpark interview staple.', modelAnswer: 'First identify the hot keys (or isolate NULLs). On the large left side, append a random integer salt from 0 to S-1 to each hot row. On the right side, replicate only those matching hot rows S times with salt values 0 through S-1. Join on (key, salt), splitting the work S ways while keeping the non-hot branch untouched.' },
      { question: 'What does Spark Adaptive Query Execution (AQE) optimize automatically?', signal: 'Modern Spark 3.x fluency.', modelAnswer: 'AQE uses runtime shuffle statistics between stages to do three things: dynamically coalesce overly numerous small shuffle partitions, convert SortMergeJoin into BroadcastHashJoin when a filtered side turns out small, and automatically split skewed shuffle partitions into smaller sub-tasks during joins.' },
      { question: 'What is the difference between Shuffle Spill (Memory) and Shuffle Spill (Disk)?', signal: 'Deep Spark internals.', modelAnswer: 'Shuffle Spill (Memory) is the deserialized size of data in RAM before spilling starts; Shuffle Spill (Disk) is the actual serialized bytes written out to local SSD. Non-zero disk spill means your partitions exceeded execution memory and are paying expensive disk I/O and serialization penalties.' },
      { question: 'Why is salting an AVG or COUNT(DISTINCT) trickier than salting a SUM?', signal: 'Catches common bug.', modelAnswer: 'SUM and COUNT are associative and commutative, so partial sums sum cleanly. AVG is not associative directly—you must carry both partial SUM and partial COUNT to Stage 2. Exact COUNT(DISTINCT) requires salting by a composite (key, user_id) or using HyperLogLog sketches.' },
    ],
    followUps: [
      {
        topic: 'When AQE Isn’t Enough',
        probes: [
          { probe: 'Does AQE skew join automatically fix a skewed GROUP BY aggregation?', trapToAvoid: 'Assuming AQE fixes all skew.', answer: 'No—Spark AQE skew optimization specifically splits oversized partitions inside SortMergeJoin/ShuffledHashJoin. Skewed aggregations still rely on partial map-side combine, explicit two-phase salting, or pre-filtering hot/NULL keys.' },
        ],
      },
    ],
    cheatSheet: {
      explainOutLoud: [
        'Skew = median task 4s, max task 30m, heavy disk spill. Adding executors never fixes a single hot key.',
        'Order of fixes: 1) Filter NULL/bots, 2) Broadcast small dim, 3) Enable AQE, 4) Two-phase salt hot keys.',
        'Salted joins must replicate ONLY hot keys on the smaller side; salted AVGs must carry SUM and COUNT separately.',
        'GC time > 10% hints at heap bloat; thousands of <100ms tasks hint at small files.',
      ],
      doDont: [
        { doItem: 'Inspect min/median/max task times in Spark UI.', dontItem: 'Blindly throw more executors at a straggler stage.' },
        { doItem: 'Carry (partial_sum, partial_cnt) for salted AVG.', dontItem: 'Average the partial averages.' },
        { doItem: 'Replicate only detected hot keys in salted joins.', dontItem: 'Explode the entire right table S times.' },
        { doItem: 'Enable AQE for dynamic coalesce + skew joins.', dontItem: 'Hardcode spark.sql.shuffle.partitions=200 globally.' },
      ],
    },
  },
];
