import { McqSet } from '../../types/platform';
import { buildMcqSet } from './helpers';

export const CONCEPTS_SETS_1_2: McqSet[] = [
  buildMcqSet({
    id: 'mcq-concepts-01',
    setNumber: 21,
    trackId: 'concepts',
    trackSetIndex: 1,
    title: '1. Ingestion, Batch & Streaming Architecture',
    focusSummary:
      'Batch vs. micro-batch vs. streaming, event/processing/ingestion time, watermarks & allowed lateness, at-most/at-least/exactly-once semantics, backpressure, and CDC.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition:
          'What this section is for: Grounds you in the real-time ingestion, event-time windowing, delivery semantics, and Change Data Capture (CDC) mechanics tested in Data Engineering interviews.',
        explanation:
          'Modern pipelines ingest data across a latency spectrum from scheduled **batch** ELT to **micro-batch** and continuous event-by-event **streaming**. Choosing the wrong execution model inflates cloud cost 10x or breaks SLAs. Under the hood, reliable streaming requires separating **event time** from **processing** and **ingestion time**, advancing **watermarks** with explicit **allowed lateness**, pairing **pull-based backpressure** with **idempotent sinks**, and capturing OLTP changes via **log-based CDC** rather than polling.',
        keyTerms: [
          {
            term: 'Event Time vs. Processing Time vs. Ingestion Time',
            definition:
              '**Event time** is when the user action occurred on the client/OLTP source; **Ingestion time** is when the message broker (Kafka/Pub/Sub) received it; **Processing time** is the worker wall-clock when the pipeline computes the row.',
          },
          {
            term: 'Watermark & Allowed Lateness',
            definition:
              'A **watermark** `W(t)` is a heuristic threshold declaring no older events `< W(t)` are expected; **allowed lateness** keeps window state alive for an extra grace period (`e.g. +10 min`) to emit corrected updates before dropping stragglers to a side output.',
          },
          {
            term: 'At-Most-Once / At-Least-Once / Exactly-Once',
            definition:
              '**At-most-once** commits offsets before processing (drops data on crash); **At-least-once** retries unacknowledged records (may duplicate); **Exactly-once** guarantees single-effect state via transactional offsets or **at-least-once + idempotent sink**.',
          },
          {
            term: 'WAL-Based CDC & Backpressure',
            definition:
              '**Log-based CDC** (e.g., Debezium tailing Postgres WAL/MySQL binlog) captures inserts/updates/deletes without polling OLTP tables; **backpressure** lets consumers pull at sustainable speed while durable broker logs buffer spikes.',
          },
        ],
      },
      workedExample: {
        sectionDefinition:
          'What this section is for: Traces how event time, watermarks, allowed lateness, and version-guarded MERGE keep streaming metrics accurate during an outage replay.',
        title: 'Handling a 20-Minute Mobile Offline Gap + CDC Replay',
        input:
          'Checkout event (`order_id=42`, `event_ts=12:04:00`) sits offline until phone reconnects (`ingestion_ts=12:24:00`). Meanwhile a retry replays an older CDC row `(order_id=42, status="PENDING", lsn=8900)` after `(status="PAID", lsn=9005)` already landed.',
        transformation:
          '1) Windowing uses `event_ts` (attributing revenue to `12:00–12:05` rather than `12:20`).\n2) Watermark is `max_event_ts - 10m = 12:14`; because `allowedLateness = 30m`, `12:04` updates the `12:00` window instead of being dropped.\n3) Downstream sink `MERGE` checks `AND src.lsn > tgt.last_lsn`, discarding the stale `lsn=8900` replay.',
        output:
          'Hourly revenue stays accurate at `12:00–12:05`, and `order_id=42` remains cleanly `"PAID"` (`lsn=9005`).',
      },
      howToDoIt: {
        sectionDefinition:
          'What this section is for: Gives a production checklist for choosing execution latency, window bounds, delivery guarantees, and CDC patterns.',
        steps: [
          {
            stepTitle: 'Step 1: Match Execution Mode to True SLA (Not Buzzwords)',
            detail:
              'Use **continuous streaming** (Flink/Dataflow) only for sub-second–few-second SLAs; use **micro-batch** (1–5 min) for operational dashboards; use **batch** for hourly/daily ELT where cost efficiency wins.',
          },
          {
            stepTitle: 'Step 2: Always Window by `event_ts` + Pair Watermark With Late-Data Side Output',
            detail:
              'Never aggregate business metrics by `processing_time`. Set realistic `withWatermark` + `allowedLateness`, enable idle-partition detection (`withIdleness`), and route stragglers past cutoff to a DLQ/patch table.',
          },
          {
            stepTitle: 'Step 3: Achieve End-to-End Exactly-Once via At-Least-Once + Idempotent Sink',
            detail:
              'Broker `enable.idempotence` alone stops at the broker. Deduplicate/upsert external warehouse sinks deterministically using `(pk, monotonic lsn/event_ts)` or atomic partition overwrites.',
          },
          {
            stepTitle: 'Step 4: Prefer WAL CDC + Transactional Outbox Over Timestamp Polling',
            detail:
              'Poll-based `WHERE updated_at > ?` misses hard `DELETE`s and skips uncommitted long transactions. Tail WAL/binlog via Debezium (monitoring replication slot disk!), and write microservice domain events to an `outbox` table inside the same DB transaction.',
          },
        ],
      },
      howToApproach: {
        sectionDefinition:
          'What this section is for: Prepares you to answer streaming correctness, backpressure, and CDC failure questions like a senior engineer.',
        clarifyingChecks: [
          'What is the actual business latency requirement (<200ms inline fraud vs 5-min ops vs 24h BI)?',
          'Can events arrive late or out of order across mobile clients or multiple Kafka partitions?',
          'Does the upstream OLTP database perform hard `DELETE`s or long-running uncommitted transactions?',
        ],
        baselineToOptimal:
          'Baseline polls OLTP with `SELECT WHERE updated_at > last_run`, groups by `processing_time`, and pushes over HTTP webhooks. Optimal uses WAL CDC + Outbox + pull-based Kafka/Pub/Sub with `event_ts` watermarks, allowed lateness side-outputs, and idempotent version-guarded `MERGE`.',
        commonTraps: [
          'Assuming Kafka `enable.idempotence=true` prevents duplicates in external BigQuery/Postgres tables without sink-side idempotency.',
          'Forgetting Postgres **replication slot WAL retention**: pausing a Debezium connector for days fills primary OLTP disk until Postgres crashes.',
          'Setting a global watermark without idle-partition handling—one silent Kafka partition freezes `min(partition_watermarks)` and stalls all windows!',
        ],
      },
    },
    items: [
      {
        difficulty: 'Easy',
        conceptTag: 'Batch vs. Micro-Batch vs. Continuous Streaming',
        scenarioPrompt:
          'A credit-card authorization rule must block stolen cards **within 150 milliseconds** before checkout approval, whereas an executive cohort margin report runs once every morning at 06:00 UTC. How should an engineer pair execution models here?',
        options: [
          'Use **continuous event-by-event streaming / inline low-latency serving** (<150ms) for fraud blocking, and **scheduled batch ELT** for the daily executive report.',
          'Use Spark micro-batch with a 10-second trigger for fraud blocking and continuous Flink streaming for the 06:00 UTC report.',
          'Run BigQuery scheduled queries every 1 minute for both workloads.',
          'Run an Airflow batch DAG every 15 minutes for credit card authorization.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Sub-200ms fraud decisions cannot wait for micro-batch scheduling intervals or DAG polling. Conversely, running 24/7 stateful streaming for a once-a-day margin report wastes engineering complexity and compute compared to cheap batch SQL.',
          whyOptionsFail: [
            'Verified: align execution architecture to true business latency—continuous streaming for sub-second SLAs, batch for daily analytics.',
            'A 10-second micro-batch blows a 150ms checkout SLA by 66x, while continuous streaming for a daily report wastes compute.',
            'Warehouse scheduled queries have multi-second startup latency and minimum minute intervals.',
            '15-minute batch authorization lets stolen cards transact freely for 15 minutes.',
          ],
          interviewerFollowUp:
            'When a stakeholder asks for "real-time dashboards everywhere", what concrete trade-offs between 5-minute micro-batch and 50ms streaming do you walk them through?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Event Time vs. Processing Time vs. Ingestion Time',
        scenarioPrompt:
          'A consumer pipeline suffers a 2-hour outage from 12:00 to 14:00. After recovery, your hourly revenue chart shows `12:00` and `13:00` at `$0` and a massive **3x revenue spike at `14:00`**. Meanwhile, you also need an operational metric measuring how long events waited in Kafka! Which timestamp belongs to each metric?',
        options: [
          'Use **`event_time`** for the hourly business revenue chart, and **`processing_time - ingestion_time`** (plus `ingestion_time - event_time`) for pipeline lag observability.',
          'Use `processing_time` for revenue and `event_time` for Kafka broker lag.',
          'Use `ingestion_time` for everything and overwrite `event_time` on consumer retry.',
          'Average `event_time` and `processing_time` together.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Grouping business revenue by `processing_time` (`CURRENT_TIMESTAMP()`) turns a 2-hour pipeline pause into a fake revenue crash and recovery spike. Separating `event_time` (when the sale happened), `ingestion_time` (broker append), and `processing_time` (worker evaluation) keeps business metrics accurate and reveals end-to-end lag cleanly.',
          whyOptionsFail: [
            'Verified: `event_time` governs business truth; `ingestion_time` and `processing_time` isolate broker/consumer latency.',
            'Using `processing_time` for revenue is literally what caused the distorted 14:00 spike.',
            'Overwriting `event_time` destroys original transaction timestamps during replays.',
            'Averaging clocks produces meaningless timestamps.',
          ],
          interviewerFollowUp:
            'What happens if a misconfigured mobile phone with its system clock set to `2099-01-01` sends an `event_time` into your streaming job?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Event-Time Watermarks & Allowed Lateness',
        scenarioPrompt:
          'Your Flink/Beam streaming job aggregates 5-minute tumbling windows with a **10-minute watermark** (`event_ts - 10m`). Some mobile users go offline in subways for **25 minutes** and upload events late (`15–25m` behind the watermark). Currently those events are **silently dropped**! How do you capture late-arriving updates up to 30 minutes without delaying initial 10-minute window results?',
        options: [
          'Keep the **10-minute watermark** for timely initial emission, configure **`allowedLateness = 20 minutes`** (total 30-min state retention) to emit updated window refinements (`accumulating/retracting`), and attach a **late-data side output** for stragglers past 30 minutes.',
          'Increase the watermark itself from 10 minutes to 2 hours.',
          'Switch the pipeline from `event_time` to `processing_time`.',
          'Disable windowing completely and compute `GROUP BY` only at midnight.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Watermarks control **when the window first fires**; `allowedLateness` controls **how long window state survives after the watermark passes** so late events still update the window result! Pairing that with a late-data side output ensures even >30m stragglers are audited rather than silently lost.',
          whyOptionsFail: [
            'Verified: watermark + `allowedLateness` + side output balances timely initial results with accurate late-data corrections.',
            'Raising the watermark to 2 hours stalls *all* initial dashboard updates for 2 hours even for on-time events.',
            'Switching to `processing_time` breaks historical event attribution.',
            'Waiting until midnight abandons streaming SLAs.',
          ],
          interviewerFollowUp:
            'If a downstream BigQuery/Iceberg table receives both the initial window emission AND a late-lateness refinement, how must the sink handle the second emission so metrics don’t double-count?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Idle Kafka Partition Stalling Global Watermark',
        scenarioPrompt:
          'A Spark/Flink job reads 16 Kafka partitions with a 5-minute event-time watermark. Partitions 0–14 receive millions of events/min, while `partition 15` (a tiny regional shard) receives **zero events for 3 hours**—and suddenly **none of your windows emit for any region**! Why?',
        codeSnippet: `stream.withWatermark("event_ts", "5 minutes")\n  .groupBy(window("event_ts", "1 minute"), "region")`,
        codeLanguage: 'python',
        options: [
          'The global watermark is computed as **`min(partition_watermarks)`**: idle `partition 15` never advances its local watermark past `t=0`, pinning the global watermark unless **idle-source detection (`withIdleness`)** is enabled.',
          'Spark/Flink pauses all 16 partitions whenever `groupBy` uses a string column like `"region"`.',
          'Kafka brokers lock partitions 0–14 when partition 15 is empty.',
          'Watermarks require at least 100 events/sec per partition to advance.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Because a streaming engine tracks `min(watermark across all input splits)` to guarantee completeness across partitions, a single silent Kafka partition freezes global watermark progression unless `withIdleness` marks silent splits temporarily idle.',
          whyOptionsFail: [
            'Verified: one idle partition stalls `min(partition_watermarks)` globally without `withIdleness`.',
            'Grouping by `window` + string keys works normally.',
            'Kafka partitions operate independently on brokers.',
            'Watermarks track timestamps, not event throughput rates.',
          ],
          interviewerFollowUp:
            'When that silent regional partition wakes up 3 hours later with buffered older events, what happens relative to the global watermark that kept advancing?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'At-Most-Once vs. At-Least-Once vs. Exactly-Once',
        scenarioPrompt:
          'A consumer reads payment events from Kafka, writes them to PostgreSQL, and only commits its Kafka offset **after** PostgreSQL acknowledges the commit. On an unexpected pod crash right after the PostgreSQL commit (before Kafka offset commit), what delivery guarantee does this pipeline exhibit?',
        options: [
          '**At-least-once**: upon restart, the consumer re-reads from the last committed offset and replays the already-written payment event (requiring an idempotent upsert/unique constraint in Postgres).',
          '**At-most-once**: the payment event is permanently lost.',
          '**Strict exactly-once**: Postgres and Kafka automatically run a distributed 2PC commit.',
          '**Zero-latency linearizability**: Kafka rolls back the Postgres commit.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Committing offsets *after* sink writes prevents data loss (unlike committing *before* write, which is at-most-once), at the cost of potential duplicates on crash between the two commits—classic **at-least-once** delivery.',
          whyOptionsFail: [
            'Verified: commit-after-write = at-least-once; pair with an idempotent Postgres `ON CONFLICT DO NOTHING` / versioned `MERGE` for effective exactly-once.',
            'At-most-once happens when you commit offsets *before* writing to the sink.',
            'Kafka and external Postgres do not share an automatic 2PC transaction.',
            'Kafka has no rollback hook into external databases.',
          ],
          interviewerFollowUp:
            'How could you actually make that Kafka -> Postgres write **true atomic exactly-once** without relying solely on `ON CONFLICT`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'End-to-End Exactly-Once vs. Kafka Producer Idempotence',
        scenarioPrompt:
          'An engineer sets `enable.idempotence=true` and `acks=all` on Kafka producers and claims: *"Our end-to-end pipeline from microservices through Kafka into BigQuery now has strict Exactly-Once Semantics."* Why does the interviewer push back?',
        options: [
          '`enable.idempotence` only deduplicates **producer-to-broker network retries** within a producer session—if the downstream consumer reading Kafka crashes before checkpointing or retries a BigQuery load, duplicates still enter BigQuery unless the sink itself is **idempotent**!',
          '`acks=all` disables idempotence on topics with `replication.factor = 3`.',
          'BigQuery automatically deduplicates every `INSERT` by primary key.',
          '`enable.idempotence=true` silently drops 1% of messages to stay fast.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Kafka idempotence prevents duplicate appends on broker write retries, and Kafka Transactions (`read_committed`) cover Kafka-to-Kafka hops. Once data leaves Kafka to an external sink like BigQuery/S3/Postgres, end-to-end exactly-once requires sink idempotency (`MERGE`, deterministic file/partition swap, or transactional offset storage).',
          whyOptionsFail: [
            'Verified: producer idempotence is scoped to the broker hop; external sinks still see at-least-once consumer retries.',
            '`acks=all` is actually *required* for `enable.idempotence=true`.',
            'BigQuery does NOT enforce primary-key uniqueness on standard `INSERT`/Storage Write `default` streams unless deduplicated or using primary-key `MERGE`/CDC upserts.',
            'Producer idempotence never drops valid messages.',
          ],
          interviewerFollowUp:
            'When using BigQuery Storage Write API, what is the difference between the **Default Stream** (at-least-once) and **Committed/Buffered Streams**?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Backpressure: Durable Pull Logs vs. Unbuffered Push Webhooks',
        scenarioPrompt:
          'During a flash sale, event volume jumps **12x** for 25 minutes. Pipeline A pushes events directly via HTTP webhooks into Spark/Python ingestion workers; Pipeline B writes to Kafka/Pub/Sub and consumers pull batches. Why does Pipeline A suffer cascading HTTP 503/OOM outages while Pipeline B recovers smoothly?',
        options: [
          'Pull consumers fetch only as many batches as worker memory/CPU can process (**natural backpressure**), letting Kafka/Pub/Sub buffer the 12x burst safely on durable disk until consumer lag drains.',
          'HTTP webhooks disable TLS under high load.',
          'Kafka automatically deletes old topics when consumer lag rises.',
          'Push pipelines cannot scale horizontally behind load balancers.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Unbuffered push forces upstream surge rate onto downstream threads, exhausting connection pools, heap memory, and sink locks. A durable pull log decouples ingestion from processing speed—turning load spikes into temporary **consumer lag** instead of dropped packets and OOM crashes.',
          whyOptionsFail: [
            'Verified: durable pull-based queues absorb burst traffic and let downstream workers apply backpressure naturally.',
            'TLS stays enabled; socket/thread exhaustion causes 503s.',
            'Kafka retains messages per configured retention policy rather than dropping active backlogs.',
            'Even load-balanced push workers overwhelm downstream sinks without a durable queue buffer.',
          ],
          interviewerFollowUp:
            'Inside Apache Flink specifically, how does **credit-based flow control** propagate backpressure all the way from a slow sink back up to the Kafka source?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Flow Control & Consumer Lag vs. Worker OOM Thrashing',
        scenarioPrompt:
          'Your streaming pipeline has plenty of Kafka retention, yet whenever consumer lag builds up to 5 million messages after a downstream maintenance window, every consumer worker **crashes with OOM** right as it reconnects! Inspecting config shows `max.poll.records = 50000` and `fetch.max.bytes = 524288000` (500 MB) on a 2 GB pod. What happened?',
        options: [
          'With huge `max.poll.records` and `fetch.max.bytes`, reconnecting to a deep backlog fills the entire 500 MB fetch buffer per poll—exceeding heap memory during deserialization/transform (`max.poll.records` + bounded in-flight queues fix this).',
          'Kafka sends all 7 days of data in a single TCP packet when `lag > 1M`.',
          'Consumers should increase `fetch.max.bytes` to `2 GB` to drain faster.',
          'Set `auto.offset.reset = "latest"` so lag disappears immediately.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'During normal steady-state traffic, tiny messages arrive trickle-by-trick so oversized `max.poll.records` / `fetch.max.bytes` go unnoticed. Against a deep backlog, every `poll()` suddenly pulls the full maximum batch into JVM/Python RAM at once, triggering OOM or `max.poll.interval.ms` rebalance loops!',
          whyOptionsFail: [
            'Verified: backlog catch-up tests your true max-batch memory footprint (`max.poll.records`, `fetch.max.bytes`, and `max.poll.interval.ms`).',
            'Kafka respects `fetch.max.bytes` and `max.partition.fetch.bytes`, never ignoring limits.',
            'Increasing `fetch.max.bytes` to 2 GB guarantees instant OOM on a 2 GB pod.',
            'Setting `latest` loses data silently.',
          ],
          interviewerFollowUp:
            'What happens if processing a huge 50,000-record poll takes 6 minutes while `max.poll.interval.ms` is still the default 5 minutes?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Log-Based WAL CDC vs. Timestamp-Polling Bugs',
        scenarioPrompt:
          'A team replicates MySQL `orders` into BigQuery every 5 minutes using `SELECT * FROM orders WHERE updated_at > :last_max_ts`. Give the TWO silent data-corruption flaws eliminated by switching to **log-based CDC (Debezium binlog/WAL)**.',
        options: [
          'Polling misses **hard `DELETE`s** completely and permanently skips **long-running uncommitted transactions** whose `updated_at` was stamped before `:last_max_ts` but committed after the poller moved the high-watermark forward.',
          'Polling locks the MySQL primary key index permanently and creates duplicate Kafka brokers.',
          'Polling cannot read `VARCHAR` columns and breaks foreign keys.',
          'Log-based CDC only works if `updated_at` is dropped from the table.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Hard deletes erase rows so `SELECT WHERE updated_at > ?` never sees them. Meanwhile, in-flight Transaction A (`updated_at = 10:00:01`) committing after Transaction B (`10:00:04`) gets permanently skipped once the poller records `10:00:04`. Log-based CDC reads committed WAL/binlog entries sequentially in exact commit order.',
          whyOptionsFail: [
            'Verified: missed deletes + uncommitted-timestamp gaps make query polling unsafe for faithful OLTP replication.',
            'Indexed `updated_at` polling doesn’t lock PKs or touch Kafka brokers.',
            'Polling reads `VARCHAR` normally.',
            'WAL CDC works regardless of whether `updated_at` exists.',
          ],
          interviewerFollowUp:
            'Why does Postgres WAL CDC still need `REPLICA IDENTITY FULL` if downstream needs **old (`before`) column values** on `UPDATE` and `DELETE`?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Postgres Replication Slot Disk Exhaustion',
        scenarioPrompt:
          'A Debezium Postgres CDC connector is stopped for a 3-day holiday migration. On day 3, the primary production PostgreSQL instance crashes with `PANIC: could not write to file pg_wal: No space left on device` even though user table rows barely grew. Why?',
        options: [
          'Debezium’s inactive **logical replication slot** pinned `restart_lsn`, forcing Postgres to keep every unconsumed WAL file generated over all 3 days on primary disk until `pg_wal` hit 100%.',
          'PostgreSQL `AUTOVACUUM` copied the database into `pg_wal`.',
          'Kafka pushed uncommitted consumer offsets back into Postgres `pg_catalog`.',
          'Idle JDBC connections leaked `ORDER BY` temp files.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'A PostgreSQL replication slot retains all WAL segments back to the slot’s `restart_lsn` so the subscriber won’t miss changes. On a busy OLTP primary, pausing a consumer without bounding `max_slot_wal_keep_size` (or dropping/re-snapshotting unused slots) rapidly fills primary disk.',
          whyOptionsFail: [
            'Verified: unmonitored inactive replication slots are a classic CDC-induced OLTP disk outage.',
            'Autovacuum reclaims dead heap tuples; it does not archive tables into `pg_wal`.',
            'Kafka never writes offsets into Postgres.',
            'Temp sort files clean up on statement/session end, unlike pinned `pg_wal`.',
          ],
          interviewerFollowUp:
            'On a **low-traffic** Postgres database sharing an instance with a busy database, why can a Debezium **heartbeat query** prevent the slot’s `restart_lsn` from staying pinned to an old WAL position?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Transactional Outbox Pattern (Dual-Write Elimination)',
        scenarioPrompt:
          'An order service commits a row to PostgreSQL and then calls `kafka_producer.send("orders", event)`. Under transient network timeouts or pod evictions between the two calls, Postgres commits while Kafka never receives the event! Which pattern fixes this dual-write race cleanly?',
        options: [
          'Write the domain event into an **`outbox` table inside the exact same ACID PostgreSQL transaction** as the `orders` row, and let **Debezium** tail the `outbox` WAL into Kafka.',
          'Increase `kafka.request.timeout.ms` to 300 seconds and wrap both calls in `try/except`.',
          'Publish to Kafka first, and only commit PostgreSQL afterward.',
          'Run a nightly `SELECT *` diff comparing Postgres and Kafka.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Without fragile 2PC, two separate network writes (DB + Kafka) can always split on a crash between them. Writing to `orders` and `outbox` inside one single PostgreSQL transaction gives all-or-nothing ACID atomicity, and Debezium reliably relays committed WAL entries to Kafka.',
          whyOptionsFail: [
            'Verified: Transactional Outbox + WAL CDC turns a distributed dual-write problem into single-DB ACID durability.',
            'If the pod OOMs right after DB commit, `try/except` in memory never executes.',
            'Publishing to Kafka first leaks phantom events when PostgreSQL rolls back!',
            'Nightly diffs break real-time guarantees and miss intermediate state transitions.',
          ],
          interviewerFollowUp:
            'Why do teams configure Debezium’s `EventRouter` SMT to immediately `DELETE` processed `outbox` rows (or partition/drop old `outbox` partitions)?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Debezium Initial Snapshot + Gapless Binlog Handoff',
        scenarioPrompt:
          'Debezium needs 5 hours to perform an initial snapshot of a 3 TB live MySQL table while production writes run continuously. How does it capture all 5 hours of existing data **plus** concurrent live writes without locking production tables for 5 hours or losing updates?',
        options: [
          'It takes a **brief sub-second lock** only to record the exact **binlog coordinates (`GTID`/file+pos)** and start a `REPEATABLE READ` consistent snapshot transaction, streams the 3 TB snapshot non-blockingly, and then tails binlog events starting from that exact recorded coordinate.',
          'It holds `FLUSH TABLES WITH READ LOCK` for all 5 hours.',
          'It ignores writes made during the 5 hours and hopes downstream reconciles later.',
          'It shuts MySQL down and copies `.ibd` files.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'MVCC (`REPEATABLE READ`) freezes a consistent point-in-time view at the exact recorded binlog coordinate without blocking concurrent OLTP writers. Once the bulk snapshot finishes (`op="r"`), Debezium seamlessly replays committed binlog changes (`op="c/u/d"`) from that coordinate with zero gaps.',
          whyOptionsFail: [
            'Verified: MVCC snapshot + exact binlog/LSN coordinate handoff achieves zero-downtime gapless CDC.',
            'A 5-hour global read lock halts all production traffic.',
            'Ignoring 5 hours of live writes corrupts replication permanently.',
            'Raw tablespace file copies bypass Debezium’s logical event stream.',
          ],
          interviewerFollowUp:
            'What risk arises on MySQL/Postgres if a single snapshot `REPEATABLE READ` transaction runs for 10+ hours on a write-heavy table (undo log bloat / MVCC vacuum blocking), and how does **Debezium Incremental Snapshotting** solve it?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Debezium Tombstone Records & Log Compaction',
        scenarioPrompt:
          'When an upstream row is deleted, Debezium publishes **two** Kafka records with key `{"id": 42}`: first an envelope with `"op": "d"`, then a second message with **`value = null`**. Why does Debezium emit that `null`-value message, and what breaks if a Spark/Python consumer ignores it?',
        options: [
          'It is a **Kafka Tombstone** signaling Log Compaction to eventually purge key `42` completely (otherwise deleted keys linger forever); consumers running `json.loads(msg.value)` without checking `if msg.value is None` crash with `TypeError`!',
          'It is a corrupt JSON message from a failed network packet.',
          'It resets the primary key sequence in PostgreSQL.',
          'It forces Kafka to truncate the entire topic.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Log-compacted topics retain the latest non-null value per key indefinitely. A `key -> null` tombstone lets Kafka garbage-collect deleted keys after `delete.retention.ms`. Downstream parsers must guard against `value is None` cleanly.',
          whyOptionsFail: [
            'Verified: tombstones enable compacted-topic deletion cleanup and require explicit `None` handling in consumers.',
            'Tombstones are intentional Kafka protocol signals.',
            'Consumers/Debezium never reset source DB sequences.',
            'Compaction only removes keys marked by tombstones.',
          ],
          interviewerFollowUp:
            'If a consumer processes `"op": "d"` to delete the row in Snowflake/BigQuery, what should it do when it immediately sees the trailing `value = null` tombstone?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Out-of-Order Kafka Partitions Without Entity Key',
        scenarioPrompt:
          'An `orders` Kafka topic has 12 partitions, and the producer publishes events with **`key = null`** (sticky/round-robin partitioner). For `order_id = 901`, `CREATED` lands in Partition 7, `PAID` in Partition 2, and `CANCELLED` in Partition 10. Downstream `orders_silver` ends up showing `"CREATED"`! Why?',
        options: [
          'Kafka ONLY guarantees strict FIFO order **within a single partition**. Without `key = order_id`, causally ordered events scatter across partitions consumed at uneven speeds—so a lagged Partition 7 overwrites newer state unless keyed by `order_id` AND guarded by monotonic version/LSN at the sink.',
          'Kafka guarantees global order across all 12 partitions only if `acks=1`.',
          'Kafka sorts messages alphabetically inside each partition.',
          'Spark always reads partitions in reverse order `11..0`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Partition-level ordering requires hashing all mutations for the same entity onto the same partition (`key = order_id`). Even then, retries/re-snapshots require a sink-side monotonic version guard (`src.lsn > tgt.last_lsn`) for bulletproof ordering.',
          whyOptionsFail: [
            'Verified: use `key = entity_id` for per-entity partition affinity plus version-guarded sink `MERGE`.',
            'Kafka never guarantees cross-partition ordering regardless of `acks`.',
            'Messages append in broker arrival order, not alphabetical order.',
            'Partition read order across executors is parallel and non-deterministic.',
          ],
          interviewerFollowUp:
            'If one VIP merchant (`merchant_id = 1`) generates 65% of all order events, what happens if you partition Kafka by `merchant_id` instead of `order_id`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Idempotent Version-Guarded CDC MERGE',
        scenarioPrompt:
          'Your micro-batch CDC job reads a Kafka replay batch containing BOTH `(id=42, status="SHIPPED", lsn=8910)` and `(id=42, status="DELIVERED", lsn=9005)`—plus `tgt` already holds `last_lsn = 9010` (`"RETURNED"`). What two SQL guards prevent **both** `MERGE` failure and stale overwrites?',
        options: [
          '1) Deduplicate the source batch per `id` keeping highest `(ts_ms, lsn)` (`QUALIFY ROW_NUMBER() ... = 1`) so `MERGE` matches at most 1 source row, and 2) guard `WHEN MATCHED AND src.lsn > tgt.last_lsn THEN UPDATE`.',
          'Run `MERGE` twice in a loop so the second run fixes any out-of-order row.',
          'Use `INSERT OVERWRITE` on the entire 10 TB table every 2 minutes.',
          'Compare `src.status > tgt.status` alphabetically.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Multi-row source duplicates crash `MERGE` (`UPDATE/DELETE` matched multiple rows), and unguarded `WHEN MATCHED` lets stale replays overwrite newer target state. Batch-level dedupe + `src.lsn > tgt.last_lsn` guarantees idempotency in any replay order.',
          whyOptionsFail: [
            'Verified: deduplicate source micro-batch + gate `WHEN MATCHED` with monotonic `src.lsn > tgt.last_lsn`.',
            'Running an unguarded `MERGE` twice still hits the multiple-match error or stale overwrite.',
            'Rewriting 10 TB every 2 minutes fails SLAs and explodes compute cost.',
            'Alphabetical status comparison (`"SHIPPED" > "RETURNED"`) corrupts state transitions.',
          ],
          interviewerFollowUp:
            'In that `WHEN MATCHED` clause, why should you also verify whether the target row should become a soft delete (`is_deleted = TRUE`) rather than hard `DELETE` if `src.op = "d"`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Stream-to-Stream Join State Explosion',
        scenarioPrompt:
          'You join an `ad_impressions` stream (1M/sec) with an `ad_clicks` stream (25k/sec) in Spark Structured Streaming via `impressions.join(clicks, "ad_id")` without watermarks or time-range constraints. Within 8 hours, executors OOM. Why?',
        codeSnippet: `joined = impressions.join(clicks, on="ad_id", how="inner")`,
        codeLanguage: 'python',
        options: [
          'Without **watermarks on BOTH streams AND a bounded event-time predicate** (`click_ts BETWEEN imp_ts AND imp_ts + INTERVAL 30 MINUTES`), Spark must buffer every impression and click since startup in state forever waiting for future matches.',
          'Spark Structured Streaming does not support inner joins between two streams.',
          '`ad_id` must be cast to `DOUBLE` before joining streams.',
          'Spark automatically broadcasts the 1M/sec `ad_impressions` stream.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Streams are infinite. Without both a watermark and a bounded time range (`click_ts <= imp_ts + 30m`), the engine can never evict old state safely, causing linear memory/RocksDB growth until OOM.',
          whyOptionsFail: [
            'Verified: time-interval bounds + watermarks on both inputs let the engine garbage-collect expired join state.',
            'Stream-stream joins are fully supported once time-bounded.',
            'Floats make poor join keys.',
            'Broadcast joins apply to stream-static enrichment, not unbounded stream-stream joins.',
          ],
          interviewerFollowUp:
            'For a `LEFT OUTER` stream-stream join (`impressions` left join `clicks` within 30 minutes), why does an unmatched `impression` stay buffered until `watermark > imp_ts + 30m` before emitting with `click_id = NULL`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Dead Letter Queue (DLQ) Isolation vs. Poison Pill Blocking',
        scenarioPrompt:
          'One malformed JSON payload missing a required nested field crashes your Kafka consumer worker repeatedly during deserialization. Because the consumer never commits the partition offset, **millions of healthy events behind it stall for hours**! What is the fix?',
        options: [
          'Route invalid/unparseable payloads (with raw bytes, error reason, topic, partition, offset, and timestamp) to a **Dead Letter Queue (DLQ)** topic/bucket, commit the offset, alert on DLQ rate, and keep healthy events flowing.',
          'Swallow the exception with `except Exception: pass` and discard the bad message silently.',
          'Set consumer `max_retries = 100000` so transient errors recover.',
          'Delete the Kafka partition and recreate it.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'A "poison pill" schema error never succeeds on retry. Quarantining it in a DLQ preserves 100% diagnostic/replay auditability while keeping partition throughput healthy.',
          whyOptionsFail: [
            'Verified: DLQ quarantine isolates poison pills without silent data loss or partition head-of-line blocking.',
            'Silent `pass` loses revenue/audit events with no trace.',
            'Deterministic parse failures fail all 100,000 retries.',
            'Recreating the partition destroys valid queued events.',
          ],
          interviewerFollowUp:
            'If a schema bug caused 50,000 records to land in the DLQ over 2 hours, how do you replay them safely without overwriting newer records in the Silver table?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Kafka `auto.offset.reset` Silent Skip Trap',
        scenarioPrompt:
          'You deploy a brand-new analytics consumer group `churn-scoring-v2` to process the last 7 days of events stored in an existing Kafka topic (`retention.ms = 7 days`). After deploying, it processes **zero historical messages** and only sees new events arriving after startup. Why?',
        codeSnippet: `consumer = KafkaConsumer(\n  "user.activity",\n  group_id="churn-scoring-v2",\n  auto_offset_reset="latest"\n)`,
        codeLanguage: 'python',
        options: [
          'Because `churn-scoring-v2` had no prior committed offset, `auto_offset_reset="latest"` instructed Kafka to start at the tail of every partition (`"earliest"` was needed to backfill the 7-day topic retention).',
          '`group_id` values containing hyphens always skip old offsets.',
          'Kafka automatically deletes messages whenever a new consumer group connects.',
          'Python `KafkaConsumer` can only read messages produced after process launch.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`auto_offset_reset` governs behavior whenever no valid committed offset exists for that `group_id` (brand-new group OR group whose committed offset expired past `offsets.retention.minutes`). Use `"earliest"` for backfills, `"latest"` only when old backlog should be ignored.',
          whyOptionsFail: [
            'Verified: `"latest"` jumps straight to end-of-log when a new `group_id` initializes.',
            'Hyphens in `group_id` are completely standard.',
            'Topic retention is independent of consumer group registration.',
            '`KafkaConsumer` reads retained history freely with `"earliest"` or `.seek()`.',
          ],
          interviewerFollowUp:
            'What silent bug occurs months later if a paused consumer group stays offline for 10 days while `offsets.retention.minutes` is 7 days and `auto.offset.reset="latest"`?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Schema Registry Compatibility Modes (`BACKWARD` vs `FORWARD` vs `FULL`)',
        scenarioPrompt:
          'You add a new field `promo_code` to an Avro event schema **without** a `"default"` value (`"type": "string"` instead of `["null", "string"], "default": null`). You upgrade **producers before consumers**, and also need new consumers to read 7 days of historical topic data. What breaks?',
        options: [
          'Adding a required field with **no `"default"`** breaks **BACKWARD compatibility** (new consumers fail reading old messages missing `promo_code`), and upgrading producers first requires **FORWARD compatibility**—always add fields as optional with a `"default"` for **FULL compatibility**!',
          'Adding any field is always `FULL` compatible in Avro automatically.',
          'Schema Registry automatically populates missing fields with `""`.',
          'Only dropping columns affects schema compatibility.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'In Avro/Protobuf Schema Registry: `BACKWARD` means new schema reads old data (new fields MUST have defaults); `FORWARD` means old schema reads new data (only delete fields that had defaults, and old consumers ignore unknown additions). Adding nullable fields with `"default": null` preserves `FULL` compatibility across any upgrade order.',
          whyOptionsFail: [
            'Verified: non-default new fields break `BACKWARD` compatibility; default-backed optional fields enable `FULL` compatibility.',
            'Non-default required fields violate `BACKWARD` checks immediately.',
            'Schema Registry enforces contracts; it never fabricates defaults not declared in the schema.',
            'Both adding non-default fields and removing default-less fields break compatibility.',
          ],
          interviewerFollowUp:
            'Under **`BACKWARD`** compatibility (the most common Confluent Schema Registry default), which side must you deploy first—**consumers or producers**—and why?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Kafka Consumer Rebalance Stop-the-World & CooperativeStickyAssignor',
        scenarioPrompt:
          'Whenever Kubernetes autoscales your Kafka consumer deployment from 8 to 12 pods, **all 8 healthy pods stall completely for ~40 seconds** and lag spikes across every partition! Switching to which rebalance strategy eliminates this stop-the-world pause?',
        options: [
          'Switch from eager `RangeAssignor` to **Incremental Cooperative Rebalancing (`CooperativeStickyAssignor`)** (and optionally `group.instance.id` static membership), revoking ONLY the subset of partitions transferring to the 4 new pods while keeping unchanged partitions live.',
          'Set `max.poll.interval.ms = 500` to force faster rebalances.',
          'Set `enable.auto.commit = true` with `auto.commit.interval.ms = 100`.',
          'Set `partition.assignment.strategy = "RoundRobinAssignor"`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Eager protocols (`RangeAssignor`, `RoundRobinAssignor`) force every consumer to drop ALL assigned partitions simultaneously during a rebalance, freezing processing across the group. `CooperativeStickyAssignor` revokes only migrating partitions incrementally so unaffected pods keep consuming without pause.',
          whyOptionsFail: [
            'Verified: `CooperativeStickyAssignor` eliminates global stop-the-world partition revocation.',
            'Setting `max.poll.interval.ms = 500` triggers constant false-positive rebalance storms!',
            'Auto-commit risks committing offsets for in-flight unpersisted records.',
            '`RoundRobinAssignor` is still an eager stop-the-world protocol.',
          ],
          interviewerFollowUp:
            'How does **Static Group Membership (`group.instance.id`)** avoid even transferring partitions during a brief 20-second pod rolling restart?',
        },
      },
    ],
  }),

  buildMcqSet({
    id: 'mcq-concepts-02',
    setNumber: 22,
    trackId: 'concepts',
    trackSetIndex: 2,
    title: '2. Storage, File Formats & Distributed Compute',
    focusSummary:
      'OLTP vs. OLAP vs. lakehouse, row vs. columnar (Parquet/ORC), partitioning, clustering & Z-ordering, predicate pushdown, shuffles, skew salting, spill to disk, and join strategies.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition:
          'What this section is for: Explains how storage layouts (row vs. columnar, partitioning, Z-ordering) and distributed execution engines (shuffles, skew salting, spill, broadcast vs. sort-merge joins) work together at terabyte–petabyte scale.',
        explanation:
          'Query speed and cloud cost are governed mostly by **how few bytes you read** and **how little data you shuffle across the network**. Analytical **OLAP/Lakehouse** engines store data in **columnar Parquet/ORC** files grouped into **Row Groups**, **Column Chunks**, and **Data Pages** with trailing footer stats enabling **projection pruning** and **predicate pushdown**. In distributed compute (Spark/Trino/BigQuery), **narrow** ops run locally per partition, while **wide shuffles** risk **data skew stragglers**, **memory spill to disk**, and **broadcast OOMs** unless tuned deliberately.',
        keyTerms: [
          {
            term: 'OLTP vs. OLAP vs. Lakehouse',
            definition:
              '**OLTP** (Postgres/Spanner) optimizes row-level point lookups & ACID transactions; **OLAP** (BigQuery/Snowflake) optimizes columnar aggregations; **Lakehouse** adds ACID metadata logs (Iceberg/Delta/Hudi) directly over cheap object-store Parquet files.',
          },
          {
            term: 'Parquet Row Group, Column Chunk & Footer',
            definition:
              'A horizontal slice (~128 MB) inside Parquet storing each column contiguously in **Column Chunks** and ~1 MB **Data Pages**, indexed by a trailing **Footer** holding schema, offsets, and min/max Zone Maps.',
          },
          {
            term: 'Projection Pruning & Predicate Pushdown',
            definition:
              '**Projection pruning** reads ONLY requested columns (skipping 95 of 100 columns); **predicate pushdown** uses Footer min/max stats, Page Indexes, or Bloom filters to skip non-matching Row Groups/Pages without decompressing them.',
          },
          {
            term: 'Shuffle, Data Skew Salting & Spill to Disk',
            definition:
              'A **shuffle** redistributes rows across cluster nodes for `join`/`groupBy`. If one hot key dominates (**skew**), one executor **spills** oversized hash/sort buffers to slow local SSD/disk or OOMs—fixed by **key salting** or **AQE skew joins**.',
          },
        ],
      },
      workedExample: {
        sectionDefinition:
          'What this section is for: Combines storage pruning with compute join selection on a 2 TB Parquet query.',
        title: 'Pruning 99% of I/O + Eliminating a 2 TB Join Shuffle',
        input:
          '`SELECT f.user_id, d.tier FROM fact_events f JOIN dim_countries d ON f.country_code = d.code WHERE f.event_date = "2026-03-31" AND f.country_code = "JP"` (`fact_events` = 2 TB sorted Parquet; `dim_countries` = 200 rows / 10 KB).',
        transformation:
          '1) Partition pruning opens only `event_date=2026-03-31` files.\n2) Footer Zone Maps skip 95% of Row Groups whose `[min, max]` lacks `"JP"` (predicate pushdown), and reads ONLY `user_id` & `country_code` bytes (projection pruning).\n3) Engine **broadcasts** 10 KB `dim_countries` to every executor—turning a multi-hundred-GB Sort-Merge shuffle into a zero-shuffle local Hash Join!',
        output:
          'Scan drops from 2,000 GB to ~180 MB and completes in ~2 seconds with zero network shuffle.',
      },
      howToDoIt: {
        sectionDefinition:
          'What this section is for: Provides concrete design rules for physical storage layout and Spark/distributed query tuning.',
        steps: [
          {
            stepTitle: 'Step 1: Match File Format to Workload (Avro/JSON Streaming vs. Parquet/ORC Analytics)',
            detail:
              'Use **Avro/Protobuf** for low-latency row-by-row Kafka serialization; store analytical tables in **128–512 MB Zstd Parquet** sorted/clustered by primary filter columns for max RLE compression and Zone Map pruning.',
          },
          {
            stepTitle: 'Step 2: Partition Coarse, Cluster Fine (Z-Ordering / Liquid Clustering)',
            detail:
              'Avoid over-partitioning (`hour` + `country` = millions of tiny files!). Keep coarse partitions (~1 GB+ per partition) and use **Z-Ordering / Liquid Clustering / Clustering Keys** + **Parquet Bloom Filters** for high-cardinality keys like `UUID`s.',
          },
          {
            stepTitle: 'Step 3: Minimize Wide Shuffles & Catch Skew/Spill Early',
            detail:
              'Filter & project *before* joins; use `coalesce()` (not `repartition()`) only when shrinking partitions without skew; inspect Spark UI for 99%-stuck tasks (`skew`) and `Spill (Disk)` (`partition bytes too huge -> raise partitions / salt hot keys / enable AQE`).',
          },
          {
            stepTitle: 'Step 4: Pick the Right Join Strategy (Broadcast vs. Sort-Merge vs. Shuffle Hash)',
            detail:
              '**Broadcast Hash Join** small dimension tables (`<10–100 MB` in memory, watching inflated Parquet-to-JVM expansion!); use **Sort-Merge Join** (or **Shuffled Hash Join** when one side fits per-partition RAM) for large-to-large joins.',
          },
        ],
      },
      howToApproach: {
        sectionDefinition:
          'What this section is for: Equips you to diagnose slow Spark/Trino/warehouse jobs from physical storage and shuffle symptoms.',
        clarifyingChecks: [
          'Is the workload point-read/transactional (OLTP), columnar multi-TB aggregation (OLAP), or multi-engine open storage (Lakehouse)?',
          'Are filter columns sorted/low-cardinality (Zone Maps) or high-cardinality random UUIDs (Bloom filters / Z-Order)?',
          'In a slow Spark stage, is time spent scanning bloated small files, shuffling 2 TB unnecessarily, or waiting on 1 skewed/spilling task?',
        ],
        baselineToOptimal:
          'Baseline dumps unsorted 2 MB CSV/JSON files and runs unpruned Sort-Merge joins (`autoBroadcastJoin` disabled, skewed `NULL` keys spilling to disk). Optimal lays out 256 MB sorted/Z-ordered Zstd Parquet files with Broadcast joins for small dims and salted/AQE skew handling for skewed large joins.',
        commonTraps: [
          'Expecting Parquet `min/max` Zone Maps to prune unsorted random `UUIDv4` lookups (every Row Group spans `00..ff` -> 0% pruning!).',
          'Setting `spark.sql.autoBroadcastJoinThreshold` too high (e.g., 2 GB) thinking a 500 MB compressed Parquet file fits in memory—decompressed JVM objects expand 4–8x and OOM the driver!',
          'Calling `df.coalesce(10)` after a massive filter on 2,000 partitions without realizing `coalesce` limits upstream filter parallelism to just 10 tasks unless `repartition` or upstream read runs separately!',
        ],
      },
    },
    items: [
      {
        difficulty: 'Easy',
        conceptTag: 'OLTP vs. OLAP vs. Lakehouse Architecture',
        scenarioPrompt:
          'A SaaS startup runs its live checkout API (`SELECT/UPDATE WHERE order_id = ?` at 15,000 QPS) AND its 5-year revenue cohort scans (`SUM(amount) GROUP BY month, plan` scanning 10B rows) on the same PostgreSQL primary. Why does separating **OLTP**, **OLAP**, and/or **Lakehouse** tiers solve both workloads?',
        options: [
          '**OLTP** (row-oriented B-Tree/LSM) optimizes sub-millisecond single-row ACID mutations, whereas **OLAP / Lakehouse** stores data **columnar** (Parquet/Capacitor) on cheap object storage/warehouses so multi-billion-row aggregations skip unused columns and avoid locking live checkout.',
          'PostgreSQL does not support `GROUP BY` SQL syntax.',
          'Lakehouses execute faster single-row `UPDATE WHERE order_id = ?` locks than B-Tree OLTP databases.',
          'OLAP engines store every column inside unindexed CSV files.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Row stores keep all columns of a single record contiguous on 8 KB pages—ideal for fetching/updating 1 order fast, terrible for summing 2 columns across 10B rows. Columnar OLAP/Lakehouses reverse that trade-off cleanly and isolate analytical scans from OLTP transactions.',
          whyOptionsFail: [
            'Verified: row-oriented OLTP serves high-QPS transactional mutations; columnar OLAP/Lakehouse serves massive analytical scans.',
            'Postgres supports full SQL, just on row-oriented heap pages that thrash I/O on TB-scale scans.',
            'Lakehouses use coarse Parquet snapshots (`CoW/MoR`), not sub-millisecond row locks.',
            'OLAP engines use compressed columnar binary formats with metadata pruning.',
          ],
          interviewerFollowUp:
            'When does an **open Lakehouse** (GCS/S3 Parquet + Iceberg/Delta) beat loading everything exclusively into a proprietary warehouse?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Row Formats (Avro/Protobuf) vs. Columnar (Parquet/ORC)',
        scenarioPrompt:
          'Why do data platforms serialize individual streaming Kafka messages in **Avro / Protobuf** while persisting analytical Lakehouse tables in **Parquet / ORC**?',
        options: [
          '**Avro/Protobuf** are row-oriented (serialize single records in `O(1)` latency with compact schema-registry IDs), whereas **Parquet/ORC** buffer large Row Groups to pack columns contiguously for 10x compression, **projection pruning**, and vectorized scans.',
          'Kafka forbids binary formats other than JSON and CSV.',
          'Avro compresses `SELECT SUM(col)` warehouse scans 10x smaller than Parquet.',
          'Parquet cannot represent nested structs or timestamps.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Streaming buses emit one event at a time—buffering 1M rows to build a Parquet Row Group would add minutes of latency and crash if interrupted before writing the Footer. Conversely, reading 4 out of 120 columns in analytics is orders of magnitude faster on columnar Parquet/ORC.',
          whyOptionsFail: [
            'Verified: Avro/Protobuf optimize row-by-row streaming; Parquet/ORC optimize columnar OLAP scans.',
            'Kafka carries arbitrary byte arrays including Avro, Protobuf, and JSON.',
            'Columnar Parquet/ORC crush Avro on compression and analytical column pruning.',
            'Parquet handles nested structs/arrays natively via Dremel shredding.',
          ],
          interviewerFollowUp:
            'Why is a **truncated `.parquet`** file (from a mid-write crash) completely unreadable unlike a truncated `.csv`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Parquet Footer, Row Groups & Truncated File Failure',
        scenarioPrompt:
          'A Spark worker dies halfway through writing a `.parquet` file directly to object storage. Why can’t a reader recover the first 50% of rows that already flushed (unlike a truncated `.csv`)?',
        options: [
          'Parquet buffers metadata in RAM and writes its authoritative **Footer** (schema, Row Group byte offsets, min/max stats, and trailing `PAR1` magic bytes) **last at `.close()`**—an unclosed file has no directory to locate Column Chunks.',
          'Parquet encrypts byte 0 using a checksum from the final byte.',
          'Parquet writes rows backwards from EOF toward byte 0.',
          'Parquet splits every single column into a separate `.csv` sidecar file.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Parquet appends compressed Column Chunks sequentially and writes the `FileMetaData` Footer at EOF on close. That is why object-store commits must stage temporary files or rely on atomic Iceberg/Delta manifests so partial crash files are never visible to readers.',
          whyOptionsFail: [
            'Verified: Parquet stores schema, offsets, and stats in the trailing Footer written at close.',
            'Unencrypted Parquet doesn’t encrypt byte 0.',
            'Data pages stream forward; only the directory Footer sits at the end.',
            'All columns live inside the same `.parquet` binary container.',
          ],
          interviewerFollowUp:
            'Why did Parquet’s designers place the Footer at the **end** of the file instead of byte 0?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Projection Pruning & Predicate Pushdown (Min/Max Zone Maps)',
        scenarioPrompt:
          'A 1 GB Parquet file has **100 columns** and **8 Row Groups**, sorted by `country`. You run `SELECT user_id, amount FROM events WHERE country = "JP"`. Only **~2 MB** gets fetched over the network! Which two storage mechanisms eliminated the other 998 MB?',
        options: [
          '**Predicate pushdown** checked Footer `min/max` stats on `country` to prune 7 of 8 Row Groups, and **projection pruning** used Column Chunk byte offsets inside the remaining Row Group to read ONLY `user_id`, `country`, and `amount` (ignoring 97 other columns).',
          'Parquet compressed the entire 1 GB file down to 2 MB using Gzip.',
          'Spark cached all 1 GB in L1 CPU cache before parsing SQL.',
          'The engine dropped rows randomly until only 2 MB remained.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Columnar storage separates horizontal skipping (**predicate pushdown** via Row Group/Page Zone Maps and Bloom Filters) from vertical column skipping (**projection pruning** via Footer byte-range offsets)—multiplying I/O savings together.',
          whyOptionsFail: [
            'Verified: predicate pushdown prunes horizontal Row Groups/Pages; projection pruning skips unselected Column Chunks.',
            'Gzip compresses data, not selective byte-range skipping of 97 unused columns.',
            '1 GB doesn’t fit in CPU L1 cache and must first be read from storage.',
            'Results are 100% exact.',
          ],
          interviewerFollowUp:
            'What happens to **predicate pushdown** if a query writes `WHERE LOWER(country) = "jp"` or `WHERE amount + 0 = 50`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Unsorted UUIDv4 Defeating Zone Maps & Bloom Filter Fix',
        scenarioPrompt:
          'Your 2 TB Parquet table has 1,500 Row Groups and you query `WHERE order_uuid = "9f1a..."`. Even with Parquet `min/max` statistics enabled, the engine reads **100% of Row Groups**! Why, and what Parquet feature restores skipping?',
        options: [
          'Random **`UUIDv4`** strings spread uniformly from `"0000..."` to `"ffff..."` inside *every* Row Group, making every Row Group’s `[min, max]` overlap! Enable **Parquet Bloom Filters** on `order_uuid` (or sort/Z-order/switch to time-ordered `UUIDv7`).',
          'Parquet never generates `min/max` statistics for string columns.',
          'Switching compression from Zstd to Snappy fixes UUID pruning.',
          'Reducing `rowGroupSize` to `64 KB` guarantees pruning.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Zone Maps (`min/max`) only prune when column values correlate with physical row order. Uniformly random `UUIDv4`s span the full range in every Row Group; per-Row-Group **Bloom Filters** test membership in `O(1)` bit lookups and skip ~99% of non-matching Row Groups.',
          whyOptionsFail: [
            'Verified: Bloom Filters (or sorting/Z-ordering/`UUIDv7`) solve random high-cardinality point lookups where min/max ranges overlap.',
            'Parquet records truncated min/max stats on strings cleanly.',
            'Compression codecs do not affect Zone Map bounds.',
            '64 KB Row Groups destroy compression and bloat the Footer massively.',
          ],
          interviewerFollowUp:
            'Even after sorting by a long URL (`https://api.prod.company.com/v2/tenant/events/id_999`), why might Parquet `min/max` stats STILL fail to prune unless you extract `id` into its own column?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Sorting Before Write Boosts RLE & Dictionary Compression',
        scenarioPrompt:
          'File A and File B hold the exact same 50M rows (`country`, `event_type`, `user_id`). Unsorted File A is `2.4 GB`, while File B—written after sorting by `(country, event_type)`—is **`480 MB` (5x smaller!)**. Why did sorting shrink File B so drastically?',
        options: [
          'Grouping millions of consecutive identical values (`"US", "US", "US"...`) unlocks massive **Run-Length Encoding (RLE)** and **Dictionary Encoding** efficiency alongside tighter Row Group min/max bounds.',
          'Sorting silently deduplicates identical `country` rows.',
          'Sorting converts `INT64` values into 4-bit nibbles automatically.',
          'Parquet disables Snappy/Zstd compression on unsorted writes.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Interleaved unsorted values break RLE runs on almost every row. Sorting places identical values back-to-back so RLE encodes million-row runs in bytes, keeps dictionaries tiny without PLAIN fallback, and tightens Zone Map pruning simultaneously.',
          whyOptionsFail: [
            'Verified: sorting drives huge RLE/dictionary/entropy compression wins AND tightens Zone Map ranges.',
            'Sorting never drops rows.',
            'Schema types remain unchanged.',
            'Compression runs either way, just with higher entropy on unsorted rows.',
          ],
          interviewerFollowUp:
            'In Parquet, when does a Column Chunk suddenly **fall back mid-chunk from Dictionary to PLAIN encoding**, and how does that hurt query speed?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Over-Partitioning Small Files vs. Clustering / Z-Ordering',
        scenarioPrompt:
          'A team partitions a 500 GB/day event table in object storage by `(date, hour, country, device_type)`—creating **150,000 tiny 150 KB Parquet files per day**! Queries slow to a crawl before even reading data. What is the fix?',
        options: [
          'Keep coarse physical partitioning (e.g., `date` only, targeting **128 MB–1 GB** files) and move `country` / `device_type` into **clustering / Z-Ordering / Databricks Liquid Clustering** so metadata planning stays fast and scans still prune cleanly.',
          'Partition further by `user_id` to isolate every user.',
          'Keep the 150,000 tiny files and convert them from Parquet to uncompressed CSV.',
          'Disable object-store TLS.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Over-partitioning across high-cardinality combinations multiplies file counts exponentially—blowing S3/GCS `LIST` latency, Iceberg/Delta manifest planning, and HTTP `Range GET` overhead. Coarse partitions + multi-dimensional clustering/Z-ordering keep file sizes healthy (128–512 MB) while preserving multi-column pruning.',
          whyOptionsFail: [
            'Verified: coarse partitions + clustering/Z-Ordering/Liquid Clustering cure the classic "million tiny files" problem.',
            'Partitioning by `user_id` creates tens of millions of 1-KB files.',
            'CSV makes I/O and CPU far worse.',
            'TLS overhead isn’t the bottleneck compared to 150k file opens/footers.',
          ],
          interviewerFollowUp:
            'Why does **Z-Ordering / Hilbert Curve clustering** beat standard `SORT BY (colA, colB)` when queries filter independently on `colA` half the time and `colB` the other half?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Z-Ordering & Liquid Clustering Multi-Column Locality',
        scenarioPrompt:
          'A 100 TB customer transaction table is filtered equally often by `WHERE customer_id = ?` and `WHERE merchant_id = ?`. Standard linear sorting `SORT BY (customer_id, merchant_id)` helps `customer_id` lookups, but `merchant_id` queries still scan 95% of files! What fixes both?',
        options: [
          'Use **Z-Ordering / Hilbert space-filling curves (or Liquid Clustering)**—interleaving bits of both columns so rows with nearby `(customer_id, merchant_id)` stay co-located across **both** dimensions simultaneously, and Liquid Clustering updates incrementally!',
          'Sort alphabetically by `transaction_uuid`.',
          'Partition physically by `customer_id` and `merchant_id` folders.',
          'Disable Parquet `min/max` statistics.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Hierarchical sorting only clusters the secondary column inside identical primary keys; if `customer_id` is high-cardinality, `merchant_id` scatters across every file. Space-filling curves (Z-Order/Hilbert/Liquid Clustering) co-locate multi-dimensional points along a 1D curve so filtering either column skips large chunks of files.',
          whyOptionsFail: [
            'Verified: Z-Ordering / Hilbert / Liquid Clustering preserves locality across multiple filter columns at once.',
            'Random UUID sorting destroys pruning for both columns.',
            'Directory partitioning by high-cardinality IDs explodes small files.',
            'Disabling stats eliminates all pruning.',
          ],
          interviewerFollowUp:
            'Why does adding **6 or 8 columns** to a single Z-Order key sharply reduce pruning efficiency for every column?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Narrow vs. Wide Transformations (Shuffle Boundaries)',
        scenarioPrompt:
          'In Spark/distributed compute, which pipeline sequence executes **zero network shuffles** (purely narrow stage pipelining) vs. forcing an expensive **wide shuffle**?',
        options: [
          '`df.filter(...).withColumn(...).select(...)` runs as **narrow** stage-pipelined tasks with zero network shuffle; `df.groupBy("country").agg(...)` or `df.join(other, "id")` triggers a **wide shuffle** moving bytes over the network.',
          '`filter()` triggers a full network shuffle while `groupBy()` is narrow.',
          'Both `select()` and `repartition()` execute with zero network I/O.',
          'Wide shuffles only happen on CSV files, never Parquet.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Narrow transformations (`filter`, `map`, `withColumn`, `coalesce`) map each input partition to at most one output partition—allowing Spark to fuse them into a single in-memory stage without network/disk shuffle writes. Wide transformations (`groupBy`, `join`, `distinct`, `repartition`) must redistribute keys across nodes via disk-backed shuffle files.',
          whyOptionsFail: [
            'Verified: narrow ops pipeline in-memory per partition; wide ops trigger shuffle boundaries across the cluster.',
            'Inverted: `filter` is narrow, `groupBy` is wide.',
            '`repartition()` explicitly triggers a full wide shuffle.',
            'Shuffles depend on logical data dependencies, not input file format.',
          ],
          interviewerFollowUp:
            'Why does Spark perform a **partial map-side aggregation** *before* shuffling for `SUM`/`COUNT` (`reduceByKey`), whereas `groupByKey` shuffles every raw row first?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: '`repartition()` vs. `coalesce()` Parallelism & Skew Traps',
        scenarioPrompt:
          'After filtering a 2,000-partition Parquet read down to 1% of rows, an engineer writes `df.coalesce(4).write.parquet(...)` expecting `filter` to run across 2,000 tasks and only the final write to use 4 tasks. Instead, the **entire upstream read & filter runs on only 4 tasks** and takes 50x longer! Why?',
        options: [
          'Because **`coalesce(4)` avoids a shuffle by fusing into the same stage**, pulling upstream read/filter tasks down to 4 tasks (each chewing through 500 input files sequentially!)—whereas `repartition(4)` preserves 2,000-way parallel reading before shuffling into 4 balanced output files.',
          '`coalesce(4)` always runs a full cluster-wide sort.',
          '`repartition(4)` cannot reduce partition counts, only increase them.',
          '`coalesce(4)` deletes 99% of data randomly.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Because `coalesce` is a narrow transformation without a stage boundary, Spark fuses `read -> filter -> coalesce(4)` into ONE stage of 4 tasks! Each of the 4 tasks must now read 500 Parquet files sequentially and may inherit uneven input skew. When shrinking dramatically after heavy upstream filtering, `repartition(N)` (or AQE coalescing) preserves upstream parallelism and balances output file sizes.',
          whyOptionsFail: [
            'Verified: `coalesce` shrinks stage parallelism upstream without a shuffle boundary unless separated by an explicit stage/AQE.',
            '`coalesce` specifically avoids shuffles and sorting.',
            '`repartition(N)` can both increase and decrease partition counts via hash/round-robin shuffle.',
            'Neither changes logical row contents.',
          ],
          interviewerFollowUp:
            'When **IS** `coalesce()` strictly better than `repartition()` (e.g., shrinking mildly from 200 -> 50 balanced partitions right before writing)?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Data Skew & Key Salting Two-Phase Aggregation',
        scenarioPrompt:
          'A Spark job joining `orders` (1B rows) with `users` (50M rows) on `user_id` finishes 199 of 200 tasks in 12 seconds, while **Task #142 hangs for 45 minutes and OOMs**! Checking input stats reveals 40% of `orders` are guest checkouts with **`user_id = NULL` (or `"GUEST"`)**. How do you fix this cleanly?',
        options: [
          'Filter out/separate **`user_id IS NULL`** rows before joining (since `NULL` never matches an inner join anyway!), or for hot valid keys like `"GUEST"` use **key salting (`0..N-1`) + replicated dim rows** (or enable Spark **AQE skew join optimization**).',
          'Double `spark.sql.shuffle.partitions` from 200 to 400.',
          'Call `df.coalesce(1)` before the join.',
          'Switch from Parquet to JSON.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'All rows sharing `user_id = NULL` or `"GUEST"` hash to the **exact same single shuffle partition**, creating a massive straggler regardless of how many total partitions you configure! Filtering `NULL` keys pre-join (for inner joins) or salting hot keys across `N` sub-partitions distributes the 40% spike across `N` executors.',
          whyOptionsFail: [
            'Verified: isolate `NULL` keys pre-join and salt hot non-null keys (or leverage AQE `skewJoin`) to cure stragglers.',
            'Changing 200 to 400 still hashes every `"GUEST"` row into 1 partition!',
            '`coalesce(1)` routes 100% of rows into 1 task.',
            'Input format doesn’t affect hash-partition skew.',
          ],
          interviewerFollowUp:
            'How does **2-Phase Salted Aggregation** (`GROUP BY (key, salt)` -> strip salt -> `GROUP BY key`) cure skew in `COUNT(DISTINCT user_id)` or `SUM(amount)`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Memory Spill to Disk & Partition Sizing',
        scenarioPrompt:
          'In Spark UI, a shuffle stage doesn’t fail with OOM, yet runs **15x slower than normal** and shows `Spill (Memory): 120 GB` and `Spill (Disk): 18 GB` on tasks! What happened inside the executors, and what fixes it?',
        options: [
          'Shuffle/sort aggregation buffers exceeded `spark.memory.fraction` execution memory, forcing Spark to serialize, compress, and **spill intermediate data to local SSD/disk** repeatedly. Increase `spark.sql.shuffle.partitions` (smaller per-task data), filter/project earlier, or increase executor memory.',
          'Spark deliberately writes every row to S3 Glacier during `filter()`.',
          'Executor CPUs ran out of clock cycles and underclocked.',
          'The Parquet file had too many columns, so Spark converted it to SQLite.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Spark’s Tungsten execution engine prefers holding sort/hash buffers in fast RAM. When a partition exceeds its fair share of execution memory (`UnifiedMemoryManager`), Spark avoids crashing by spilling sorted runs to disk—which multiplies serialization + disk I/O latency. Lowering MB/partition via higher partition counts (or AQE) eliminates spill.',
          whyOptionsFail: [
            'Verified: disk spill trades OOM crashes for heavy serialization + local disk I/O slowdowns; shrink per-partition bytes or add RAM.',
            'Spills go to local node scratch disks, never S3 Glacier.',
            'Spill is caused by execution memory pressure, not CPU throttling.',
            'No SQLite conversion exists.',
          ],
          interviewerFollowUp:
            'Why is `Spill (Memory)` always larger in GB than `Spill (Disk)` in Spark UI metrics?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Broadcast Hash Join vs. Sort-Merge Join',
        scenarioPrompt:
          'You join a **4 TB** `clickstream` fact table with a **15 MB** `country_dim` table. Why is **Broadcast Hash Join** dramatically faster than **Sort-Merge Join** here?',
        options: [
          'Broadcast Hash Join replicates only the **15 MB** dimension table to every executor once and probes it in memory—completely avoiding sorting and **shuffling 4 TB of `clickstream`** across the network!',
          'Sort-Merge Join cannot join tables larger than 1 GB.',
          'Broadcast Hash Join skips reading `clickstream` rows.',
          'Sort-Merge Join always sends the 4 TB table to the Spark driver.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'A Sort-Merge Join must hash-shuffle AND sort **both** the 4 TB fact table and the 15 MB dimension table so matching keys meet on the same partitions. Broadcasting the tiny 15 MB table leaves all 4 TB partitions stationary with zero network shuffle and zero sort!',
          whyOptionsFail: [
            'Verified: Broadcast Hash Join eliminates 4 TB of shuffle and sort overhead when one side fits safely in executor RAM.',
            'Sort-Merge Join handles arbitrary TB/PB scales—just with a full shuffle + sort.',
            'Every `clickstream` partition is still scanned locally.',
            'Sort-Merge distributes across executors; only `collect()`/broadcast hits the driver.',
          ],
          interviewerFollowUp:
            'What happens in **outer joins** (`LEFT JOIN` vs `RIGHT JOIN`)—can you still broadcast the **left** side of a `LEFT OUTER JOIN`?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Broadcast Join Driver/Executor OOM Trap',
        scenarioPrompt:
          'An engineer sees a `dim_products` Parquet file on GCS is **80 MB**, sets `autoBroadcastJoinThreshold = 200 MB`, and runs `BROADCAST(dim_products)`. Immediately, the **Spark Driver crashes with `OutOfMemoryError`**! Why did an 80 MB Parquet file OOM a 200 MB threshold?',
        options: [
          'Parquet stores `dim_products` **dictionary + Zstd/Snappy compressed** on disk (`80 MB`), which inflates **5–10x** (`400–800 MB`) once decompressed into deserialized JVM hash-table objects inside the driver (`collect()`) and every executor!',
          'Spark broadcasts the 4 TB fact table instead when `BROADCAST()` is used.',
          'Driver memory is always limited to 10 MB.',
          'Parquet headers expand 100x on GCS.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Compressed Parquet size on S3/GCS drastically understates in-memory hash-map footprint (especially with wide strings/arrays). Driver must collect the entire broadcast relation, build the broadcast relation, and distribute it—while executors hold a full copy per node alongside task execution buffers.',
          whyOptionsFail: [
            'Verified: compressed Parquet size != deserialized JVM hash-table RAM footprint; watch `5–10x` inflation before raising broadcast thresholds.',
            '`BROADCAST(dim)` targets `dim`, though bad hints on large sides do OOM.',
            'Drivers typically have several GBs, still blown when deserialized hash maps exceed headroom.',
            'Inflation happens during decompression into JVM objects, not GCS headers.',
          ],
          interviewerFollowUp:
            'In Spark **AQE (Adaptive Query Execution)**, how can Spark dynamically downgrade or upgrade a Sort-Merge Join to a Broadcast Join *at runtime* after reading real post-filter shuffle sizes?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Sort-Merge Join vs. Shuffled Hash Join',
        scenarioPrompt:
          'You join two large tables (`500 GB` and `40 GB`)—neither small enough to broadcast (`>10 GB`). Why does Spark default to **Sort-Merge Join** over **Shuffled Hash Join** for reliability, and when does Shuffled Hash Join beat Sort-Merge?',
        options: [
          '**Sort-Merge Join** scales gracefully by spilling sorted runs to disk if a partition is large (rarely OOMing), whereas **Shuffled Hash Join** skips the expensive `O(N log N)` sort on both sides—beating Sort-Merge whenever the smaller side’s per-partition slice easily fits in executor RAM.',
          'Sort-Merge Join never performs any network shuffle.',
          'Shuffled Hash Join requires zero memory and never builds a hash table.',
          'Sort-Merge Join only works on integer keys, not strings.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Shuffled Hash Join hashes both tables by key, builds an in-memory hash map of each smaller partition, and streams the larger partition (`O(N + M)` without sorting)—blazing fast unless a partition exceeds RAM and crashes! Sort-Merge Join pays the `O(N log N)` external sort cost in exchange for rock-solid disk-spill safety at any scale.',
          whyOptionsFail: [
            'Verified: Sort-Merge trades sort CPU for spill-safe robustness; Shuffled Hash avoids sorting when smaller partitions fit cleanly in RAM.',
            'Both shuffle both tables by join key unless already bucketed/co-partitioned.',
            'Shuffled Hash builds an in-memory hash table on the build side.',
            'Sort-Merge handles strings, dates, and composite keys cleanly.',
          ],
          interviewerFollowUp:
            'How does **Storage-Partitioned Join / Bucketing** allow two 10 TB tables to run a Sort-Merge Join with **ZERO network shuffle**?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Parquet Page Index (`ColumnIndex` + `OffsetIndex`) Skipping',
        scenarioPrompt:
          'A Parquet Row Group is 128 MB, and a selective point query matches 5 rows inside a single 1 MB Data Page. Legacy readers still decompressed the entire 128 MB Column Chunk! Which Parquet v2 metadata structure enables skipping down to individual **~1 MB Data Pages**?',
        options: [
          '**Parquet Page Index (`ColumnIndex` + `OffsetIndex`)**, storing per-Data-Page `min/max` bounds and byte offsets in the Footer so engines fetch and decompress ONLY the matching ~1 MB page.',
          'Hive `_SUCCESS` marker files.',
          'Disabling Dictionary Encoding on all columns.',
          'Converting Parquet to Gzip-compressed CSV.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Row Group pruning skips coarse 128 MB slices; **Page Index** pushes pruning 100x finer inside surviving Row Groups down to individual ~1 MB Data Pages.',
          whyOptionsFail: [
            'Verified: `ColumnIndex` + `OffsetIndex` enable sub-Row-Group ~1 MB Data Page skipping.',
            '`_SUCCESS` is an empty completion flag.',
            'Dictionary encoding improves filtering/compression rather than hurting it.',
            'Gzip CSV isn’t splittable or columnar.',
          ],
          interviewerFollowUp:
            'Pair this with **Late Materialization**: once `ColumnIndex` filters `country = "IN"` down to row positions `[42, 43]`, how does `OffsetIndex` fetch `big_json_payload` without decompressing the whole 128 MB Row Group?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Late Materialization in Columnar Query Engines',
        scenarioPrompt:
          'A query executes `SELECT user_id, raw_stacktrace FROM logs WHERE service = "billing" AND status = 500`, where **0.05%** of rows match. How does **Late Materialization** save 99.9% of `raw_stacktrace` decompression CPU and I/O?',
        options: [
          'The engine evaluates `service` and `status` first to build a matching **row-position bitmap**, and ONLY reads/decompresses `raw_stacktrace` Data Pages for the 0.05% surviving row indices.',
          'It reads and decompresses 100% of `raw_stacktrace` into RAM before checking `status = 500`.',
          'It omits `raw_stacktrace` from the query result.',
          'It sorts the whole table by `raw_stacktrace` first.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Because rows align by position across Column Chunks inside a Row Group, columnar engines evaluate selective predicates first and materialize heavy text/JSON projection columns strictly for matching row positions.',
          whyOptionsFail: [
            'Verified: Late Materialization defers heavy column reads/decompression until after selective predicates prune non-matching rows.',
            'Reading heavy columns upfront is *Early* Materialization, wasting 99.9% I/O.',
            'Query output still includes `raw_stacktrace` accurately.',
            'Sorting by large stacktraces wastes huge CPU.',
          ],
          interviewerFollowUp:
            'When does Late Materialization stop helping (e.g., when a filter matches 80% of rows spread uniformly across every Data Page)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Whole-File `csv.gz` Non-Splittability vs. Parquet Zstd/Gzip',
        scenarioPrompt:
          'An upstream vendor drops a single `50 GB` `events.csv.gz` file on GCS/S3. Your 100-core Spark cluster still runs on **1 single executor core** for 40 minutes while reading it! Yet reading a `50 GB` `events.zstd.parquet` file uses all 100 cores immediately. Why?',
        options: [
          'Whole-file **Gzip streams** have no random-access block offsets, so only **1 core** can decompress `events.csv.gz` sequentially from byte 0; **Parquet** compresses each Data Page/Row Group independently, allowing 100 executors to seek via Footer byte offsets in parallel.',
          'Spark runs Gzip only on the driver node.',
          'CSV files cannot be parsed by more than 1 CPU.',
          'Zstd cannot compress CSV files.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Stream-compressed formats like `.csv.gz` or `.json.gz` require sequential state from byte 0, making them **non-splittable**. Parquet/ORC apply compression at the **Data Page** level and store exact Row Group byte offsets in the Footer, preserving 100% parallel splittability.',
          whyOptionsFail: [
            'Verified: whole-file `.gz` is non-splittable (1 task); Parquet per-page compression is parallel-splittable via Footer offsets.',
            'One *executor* task reads the single `.gz` file, not specifically the driver.',
            'Uncompressed `.csv` splits cleanly by newline byte offsets across 100 cores!',
            'Compression codec on raw text still lacks Parquet’s page-offset directory.',
          ],
          interviewerFollowUp:
            'If a vendor insists on sending `.csv.gz`, what **split-size pattern** (`128–256 MB` sharded `.csv.gz` chunks vs 1 giant `50 GB` file) restores parallel Spark/BigQuery ingestion?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Dremel Nested Column Shredding & Range GET Coalescing',
        scenarioPrompt:
          'Inside Parquet, an `orders` table has a deeply nested `items ARRAY<STRUCT<sku STRING, price FLOAT64>>` column. Reading `SELECT items.sku FROM orders` never touches `items.price` or `order_notes`, AND modern GCS/S3 readers combine nearby small column reads into fewer HTTP `Range GET` calls. What powers both?',
        options: [
          'Google **Dremel Repetition & Definition levels** shred every nested leaf (`items.sku`) into an independent flat Column Chunk, while **coalesced range reads** merge nearby byte ranges to eliminate extra ~20ms S3/GCS HTTP round-trips.',
          'Parquet `CROSS JOIN` explodes `orders` rows physically for every item.',
          'Parquet stores nested arrays as un-prunable raw JSON strings.',
          'Object stores forbid reading byte ranges smaller than 64 MB.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Dremel shredding gives nested schemas true columnar pruning (`items.sku` sits in its own Column Chunk without exploding parent rows), and range coalescing minimizes object-store TTFB round-trip latency across adjacent requested chunks.',
          whyOptionsFail: [
            'Verified: Dremel R/D levels shred nested fields into flat prunable columns; range coalescing cuts S3/GCS HTTP latency.',
            'Parent rows are never duplicated physically; Repetition Levels reconstruct array boundaries.',
            'Raw JSON strings prevent sub-field pruning.',
            'S3/GCS serve arbitrary byte ranges.',
          ],
          interviewerFollowUp:
            'In Dremel encoding, what specifically does **Repetition Level** tell the reader vs. **Definition Level**?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Wide Schema Row-Group Shrinkage & Footer Metadata Bloat',
        scenarioPrompt:
          'An ML feature table has **2,000 float/embedding columns** written to Parquet with `rowGroupSize = 128 MB` and 150 Row Groups per file. Even `SELECT user_id LIMIT 10` spends **4 seconds and 500 MB RAM** parsing each file! Why?',
        options: [
          '128 MB divided by 2,000 columns yields tiny `~64 KB` Column Chunks (~5k rows/Row Group), while the **Parquet Footer** stores `150 × 2,000 = 300,000` `ColumnMetaData` structs (plus huge float array min/max stats!). Raise Row Group size (`512 MB–1 GB`), split cold features, and disable stats on embedding arrays.',
          'Parquet cannot store more than 256 columns cleanly.',
          'Parquet Footers duplicate raw row values for `LIMIT 10`.',
          'Zstd expands float columns 10x larger than raw binary.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Footer size scales as `O(RowGroups × Columns)` and Column Chunk size shrinks as `RowGroupBytes / Columns`. Splitting hot vs. cold wide feature groups and disabling stats on high-dimensional embedding vectors fixes both footer bloat and tiny-seek I/O.',
          whyOptionsFail: [
            'Verified: wide schemas fragment Column Chunks and bloat `RowGroups × Columns` Footer metadata.',
            'Parquet supports thousands of columns when Row Group & stats settings are tuned.',
            'Footers hold metadata/stats, not raw rows.',
            'Zstd compresses floats cleanly without 10x expansion.',
          ],
          interviewerFollowUp:
            'Why should **1536-dimensional embedding arrays** almost never keep Parquet `min/max` statistics enabled?',
        },
      },
    ],
  }),
];
