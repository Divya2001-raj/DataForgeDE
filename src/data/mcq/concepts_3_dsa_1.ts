import { McqSet } from '../../types/platform';
import { buildMcqSet } from './helpers';

export const CONCEPTS_3_DSA_1_SETS: McqSet[] = [
  buildMcqSet({
    id: 'mcq-concepts-03',
    setNumber: 23,
    trackId: 'concepts',
    trackSetIndex: 3,
    title: 'Debezium CDC, Watermarks, Exactly-Once, Idempotency & CAP/PACELC',
    focusSummary: 'WAL-based CDC vs query polling, outbox pattern, event-time watermarks, end-to-end exactly-once semantics, idempotent sinks, and distributed consensus trade-offs.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Grounds you in the real distributed systems mechanics that separate senior data engineers from batch script writers.',
        explanation:
          'Modern operational data pipelines bridge OLTP databases (Postgres/MySQL/Spanner) and analytical lakehouses in near real time. Log-based **Change Data Capture (CDC)** tails the database Write-Ahead Log (WAL) with zero `SELECT` load on primary tables, **Event-Time Watermarks** decide when late-arriving streaming windows can safely finalize, and **Idempotent Sinks** guarantee clean state even under network retries and at-least-once delivery.',
        keyTerms: [
          {
            term: 'WAL / Binlog CDC (Debezium)',
            definition: 'Reading row-level `INSERT`/`UPDATE`/`DELETE` events directly from a database replication log without running polling `SELECT * WHERE updated_at > ?` queries against OLTP tables.',
          },
          {
            term: 'Event-Time Watermark',
            definition: 'A monotonically advancing timestamp threshold `W(t)` estimating that no more events earlier than `W(t)` are expected, allowing stateful stream operators to emit window results and garbage-collect state.',
          },
          {
            term: 'Idempotency Key / Deterministic MERGE',
            definition: 'Designing writes so applying the exact same message 1 time or 10 times produces the identical final table state (e.g., keyed `MERGE` guarded by monotonic `lsn`/`op_ts` version).',
          },
          {
            term: 'PACELC Theorem',
            definition: 'Extends CAP: during a **P**artition, choose **A**vailability or **C**onsistency; **E**lse (normal operation), choose low **L**atency or strong **C**onsistency (e.g., DynamoDB = PA/EL, Spanner = PC/EC).',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Shows how out-of-order CDC replay corrupts downstream tables unless version ordering guards the MERGE.',
        title: 'Preventing Stale Snapshot Overwrites During Debezium Re-Snapshot + Live WAL Merge',
        input: 'Live Kafka event `(id=42, status="DELIVERED", lsn=9005)` arrives first; retry/rebalance replays older `(id=42, status="SHIPPED", lsn=8910)`.',
        transformation:
          'A naive `MERGE ... WHEN MATCHED THEN UPDATE SET status = src.status` overwrites `"DELIVERED"` back to `"SHIPPED"`! Adding `AND src.lsn > tgt.last_lsn` in `WHEN MATCHED` drops stale out-of-order replays deterministically.',
        output: 'Row `id=42` stays cleanly at `"DELIVERED"` (`last_lsn=9005`) regardless of Kafka consumer retry order.',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Gives a production checklist for building zero-duplicate, zero-data-loss CDC and streaming pipelines.',
        steps: [
          {
            stepTitle: 'Step 1: Prefer Log-Based CDC Over Timestamp Polling',
            detail: 'Query-based polling (`WHERE updated_at > last_ts`) misses hard `DELETE`s, suffers from uncommitted long-transaction gaps, and hammers OLTP indexes.',
          },
          {
            stepTitle: 'Step 2: Deduplicate & Version-Guard Every Lakehouse MERGE',
            detail: 'Deduplicate within each micro-batch (`QUALIFY ROW_NUMBER() OVER (PARTITION BY pk ORDER BY source_ts_ms DESC, lsn DESC) = 1`) before merging, and gate updates on `src.lsn > tgt.lsn`.',
          },
          {
            stepTitle: 'Step 3: Bound Streaming State with Watermarks + Allowed Lateness',
            detail: 'Pair event-time windows with a realistic watermark (`withWatermark("event_ts", "15 minutes")`) plus a dead-letter/late-patch branch for stragglers beyond the cutoff.',
          },
          {
            stepTitle: 'Step 4: Use the Transactional Outbox Pattern for Microservice Events',
            detail: 'Never do "write Postgres + publish Kafka" in two separate network calls (dual-write race). Write to an `outbox` table inside the same DB transaction and stream it via Debezium.',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Equips you to diagnose consistency bugs, replication lag, and exactly-once myths on the whiteboard.',
        clarifyingChecks: [
          'Does the upstream OLTP table issue hard `DELETE`s or alter `updated_at` reliably?',
          'Are CDC events partitioned by primary key in Kafka (preserving per-key order) or round-robin?',
          'Does "exactly-once" mean Kafka-to-Kafka transactional state, or end-to-end into an external warehouse?',
        ],
        baselineToOptimal:
          'Baseline uses cron SQL polling every 5 minutes (misses deletes, stalls OLTP). Optimal uses WAL CDC (`pgoutput`/binlog) + Outbox table + version-guarded idempotent `MERGE` in Delta/Iceberg/BigQuery.',
        commonTraps: [
          'Believing Kafka `enable.idempotence=true` prevents duplicates if your downstream BigQuery sink lacks an idempotency key (it only deduplicates broker retries within a single producer session).',
          'Forgetting Postgres **replication slot retention** monitoring—if Debezium stops for 3 days, unconsumed WAL segments fill primary OLTP disk until Postgres crashes!',
          'Setting a 1-hour watermark without realizing global **min(partition_watermark)** stalls completely if ONE idle Kafka partition receives zero events.',
        ],
      },
    },
    items: [
      {
        difficulty: 'Hard',
        conceptTag: 'Postgres Replication Slot Disk Exhaustion',
        scenarioPrompt:
          'Your Debezium Postgres connector was paused over a long holiday weekend for downstream maintenance. On Monday morning, the primary production Postgres OLTP database crashes with `PANIC: could not write to file pg_wal: No space left on device` even though table size barely grew. What happened?',
        options: [
          'Postgres auto-vacuum compressed WAL files into `tmpfs` and exhausted memory.',
          'Debezium’s inactive **replication slot** pinned the old `restart_lsn`, forcing Postgres to retain every single WAL segment generated over the weekend on primary disk until disk hit 100%.',
          'Kafka brokers pushed uncommitted offsets back into Postgres `pg_catalog`.',
          'PostgreSQL `max_connections` leaked idle CDC connections that wrote temporary sort files.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'A PostgreSQL logical replication slot guarantees no WAL needed by that subscriber is recycled. If a CDC consumer goes down for days on a write-heavy DB, retained WAL files grow unboundedly until `max_slot_wal_keep_size` trips or root disk fills.',
          whyOptionsFail: [
            'Autovacuum removes dead tuple versions inside heap pages; it does not compress WAL into `tmpfs`.',
            'Verified: inactive replication slots are the #1 Debezium-induced OLTP outage in production.',
            'Kafka stores consumer offsets internally in `__consumer_offsets`, never inside Postgres.',
            'Idle connections consume memory and lock slots, not unbounded `pg_wal` segments.',
          ],
          interviewerFollowUp:
            'How do you configure Postgres + Debezium (like `max_slot_wal_keep_size` and heartbeat queries on low-traffic DBs) to prevent this outage?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Dual-Write Problem & Transactional Outbox Pattern',
        scenarioPrompt:
          'A checkout service writes an order to PostgreSQL and immediately calls `kafka_producer.send("orders", event)`. During a minor network blip, the DB commit succeeds, the Kafka send times out, and inventory downstream never deducts stock. What architectural pattern eliminates this dual-write inconsistency?',
        options: [
          'Wrap both DB commit and `kafka_producer.send()` in an application-level `try/except` retry loop.',
          'Increase `kafka.request.timeout.ms` to 120 seconds.',
          'Write the domain event into an **`outbox` table inside the exact same ACID PostgreSQL transaction** as the `orders` row, then have Debezium tail the `outbox` WAL into Kafka.',
          'Publish to Kafka first, and only write to PostgreSQL if the Kafka ack succeeds.',
        ],
        correctIndex: 2,
        debrief: {
          whyCorrectWorks:
            'Two independent systems (Postgres + Kafka) cannot share a single atomic commit without fragile 2PC. Putting the event in an `outbox` table inside the single Postgres transaction gives atomic all-or-nothing durability, and Debezium reliably relays committed WAL rows.',
          whyOptionsFail: [
            'If the container crashes right after DB commit before the `except` retry runs, the event is permanently lost.',
            'Longer timeouts still fail if the pod OOMs or gets evicted between the two operations.',
            'Verified: Transactional Outbox + WAL CDC turns a dual-write race into single-DB ACID guarantees.',
            'Publishing to Kafka first reverses the bug: a DB rollback leaves phantom events in Kafka!',
          ],
          interviewerFollowUp:
            'Why do teams often configure Debezium’s `EventRouter` SMT to immediately `DELETE` or truncate `outbox` rows or rely on partitioned outbox cleanup?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Idle Kafka Partition Stalling Event-Time Watermark',
        scenarioPrompt:
          'Your Flink/Spark streaming job joins 16 Kafka partitions with a 5-minute event-time watermark. Traffic is quiet on `partition 15` (a small regional shard receives 0 events for 4 hours) while partitions 0–14 receive millions of events—yet **not a single window fires or emits output**! Why?',
        codeSnippet: `stream.withWatermark("event_ts", "5 minutes")\n  .groupBy(window("event_ts", "1 minute"), "region")`,
        codeLanguage: 'python',
        options: [
          'Flink/Spark computes the global watermark as `min(partition_watermarks)`; one idle partition stuck at `t = 0` pins the global watermark forever unless idle-source detection (`withIdleness`) is enabled.',
          'Windows cannot emit when `groupBy` includes a string column.',
          'Kafka automatically pauses partitions 0–14 whenever partition 15 is empty.',
          'Event-time watermarks require at least 1,000 events per second globally.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Watermarks represent a promise about the minimum timestamp across ALL upstream splits/partitions. A silent partition never advances its local max event time, freezing `min()` across all partitions unless `withIdleness(Duration.ofMinutes(2))` marks silent splits as temporarily idle.',
          whyOptionsFail: [
            'Verified: idle partition watermark starvation is a classic multi-region streaming freeze.',
            'Grouping by `window(...)` plus arbitrary keys like `region` is completely standard.',
            'Kafka brokers serve each partition independently.',
            'Watermarks depend on event timestamps, not throughput thresholds.',
          ],
          interviewerFollowUp:
            'What happens when that idle regional partition suddenly wakes up 4 hours later with old buffered timestamps?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Timestamp-Polling CDC Silent Data Loss Bugs',
        scenarioPrompt:
          'Before migrating to Debezium, a legacy ETL job polls MySQL every 5 minutes using `SELECT * FROM orders WHERE updated_at > :last_max_ts`. Give the TWO most severe correctness bugs inherent to this pattern.',
        options: [
          'It reads from read-replicas too slowly and creates too many Kafka topics.',
          'It triggers OOM on the MySQL coordinator and blocks DDL changes.',
          'It breaks foreign keys and forces table scans on `PRIMARY KEY`.',
          'Hard `DELETE` statements vanish silently (never caught), and long-running uncommitted transactions whose `updated_at` timestamp was stamped BEFORE `:last_max_ts` commit AFTER the poll window advances and are skipped forever!',
        ],
        correctIndex: 3,
        debrief: {
          whyCorrectWorks:
            'Polling misses hard deletes completely and suffers from the "in-flight transaction race": tx A stamps `updated_at = 10:00:01`, waits 10s to commit; poller runs at `10:00:05`, sees tx B (`10:00:04`), advances high-watermark to `10:00:04`, and forever misses tx A when it commits at `10:00:11`.',
          whyOptionsFail: [
            'Read-replica lag is a separate symptom; Kafka topics aren’t involved in JDBC polling.',
            'Indexed `updated_at` range queries don’t cause coordinator OOM.',
            'Polling doesn’t break constraints or scan PK if `updated_at` is indexed.',
            'Verified: missed deletes + uncommitted timestamp gaps make query-polling unsuitable for exact replication.',
          ],
          interviewerFollowUp:
            'If a legacy source system refuses to expose WAL/binlog access, how can you mitigate the uncommitted-transaction gap with a lookback overlap + soft deletes?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'PACELC Trade-Offs (Spanner vs DynamoDB)',
        scenarioPrompt:
          'During an architecture review, a colleague says: *"Under CAP theorem, Google Cloud Spanner chooses CP during partitions, so during normal healthy operation Spanner doesn’t pay any latency penalty."* Why is PACELC more accurate here?',
        options: [
          'CAP says CP systems must shut down all reads permanently.',
          'PACELC reveals the **Else** branch: even when there is NO network partition, Spanner (**PC/EC**) enforces cross-zone Paxos quorum + TrueTime commit-wait, trading extra write **L**atency for strong **C**onsistency—unlike DynamoDB/Cassandra (**PA/EL**) which stay low-latency/eventually consistent.',
          'Spanner is actually AP/EL because it uses BigQuery storage.',
          'PACELC only applies to single-node SQLite databases.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'CAP ignores normal-case trade-offs because partitions are rare. PACELC explains why multi-region strong-consistency systems (PC/EC like Spanner) pay synchronous consensus latency on every write even when the network is 100% healthy.',
          whyOptionsFail: [
            'CP systems only reject writes/reads on the minority side of a partition, not permanently.',
            'Verified: PACELC captures the everyday latency-vs-consistency dial.',
            'Spanner is PC/EC, using TrueTime and Paxos, completely distinct from BigQuery.',
            'PACELC specifically models replicated distributed data stores.',
          ],
          interviewerFollowUp:
            'Why does Spanner offer "bounded staleness" (`exact_staleness = 15s`) reads for analytical dashboards?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'End-to-End Exactly-Once vs Kafka Producer Idempotence',
        scenarioPrompt:
          'A team enables `enable.idempotence=true` and `acks=all` on their Kafka producers, then claims in design review: *"Our pipeline from Kafka into an external PostgreSQL billing table is now strictly End-to-End Exactly-Once."* Why is the interviewer shaking their head?',
        options: [
          'Kafka `enable.idempotence` only deduplicates producer-to-broker network retries—if the downstream consumer writes to Postgres and crashes BEFORE committing its Kafka offset, replay writes the billing row twice unless Postgres itself uses an **idempotent upsert/dedupe key**!',
          'Kafka `acks=all` disables idempotence on partitions with RF=3.',
          'PostgreSQL does not support transactional inserts.',
          '`enable.idempotence=true` drops 1% of messages to save memory.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Exactly-once inside Kafka (`read_committed` + transactional producer) only spans Kafka -> Kafka. Crossing into an external sink (Postgres, BigQuery, REST API) breaks atomic boundaries unless the sink handles at-least-once retries idempotently (unique constraint / `ON CONFLICT DO NOTHING` / deterministic `MERGE`).',
          whyOptionsFail: [
            'Verified: crossing system boundaries requires sink-side idempotency or storing offsets atomically inside the same sink DB transaction.',
            '`acks=all` is actually REQUIRED by `enable.idempotence=true`!',
            'Postgres is fully ACID transactional.',
            'Producer idempotence uses sequence numbers (`PID + seq`) to eliminate duplicates, never drops data.',
          ],
          interviewerFollowUp:
            'How could you achieve true atomic exactly-once into Postgres if Postgres stores both the business row AND the Kafka `(topic, partition, offset)` in one DB transaction?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Debezium Tombstone Events & Compaction',
        scenarioPrompt:
          'While inspecting a compacted Debezium Kafka topic (`orders.cdc`), you notice that every `DELETE` produces TWO messages with the same key: first a payload with `"op": "d"` and `"before": {...}`, followed by a second message whose **value is `null`**. Why does Debezium emit that second `null` message?',
        options: [
          'It is a Kafka serialization bug when JSON schema validation fails.',
          'It resets the PostgreSQL sequence counter.',
          'It is a **Tombstone record**: Kafka Log Compaction keeps the latest non-null value for a key forever unless a `key -> null` tombstone tells the broker it can later purge that key completely after `delete.retention.ms`.',
          'It forces Spark Structured Streaming to crash and restart.',
        ],
        correctIndex: 2,
        debrief: {
          whyCorrectWorks:
            'Compact topics retain at least the last message per key. Without a `null`-value tombstone, deleted keys would linger in Kafka forever and violate GDPR/retention rules or bloat snapshots. Downstream consumers must check `if msg.value is None: handle_tombstone()`.',
          whyOptionsFail: [
            'Tombstones are intentional Kafka compaction protocol messages, not schema errors.',
            'Debezium never mutates upstream Postgres sequences.',
            'Verified: tombstones allow log-compacted topics to garbage-collect deleted keys.',
            'Consumers simply skip `value is None` if they already processed the preceding `"op": "d"` record.',
          ],
          interviewerFollowUp:
            'What breaks in a downstream Python/PySpark consumer if it runs `json.loads(msg.value)` blindly on a Debezium compacted topic?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Debezium Initial Snapshot vs Streaming Gapless Handoff',
        scenarioPrompt:
          'When pointing Debezium at a 4 TB production MySQL table for the first time, it takes 6 hours to snapshot existing rows while writes keep hitting the DB. How does Debezium transition from the 6-hour snapshot to streaming binlog changes without missing or corrupting updates made DURING those 6 hours?',
        options: [
          'It locks the entire database with `FLUSH TABLES WITH READ LOCK` for all 6 hours.',
          'It takes a **brief metadata/read lock** only for milliseconds to record the exact **binlog coordinates (`GTID`/file+pos)** and start a `REPEATABLE READ` snapshot transaction, streams bulk rows from that consistent snapshot, and then replays binlog events starting from that exact recorded coordinate!',
          'It copies `.ibd` files directly over SSH while shutting MySQL down.',
          'It ignores writes during the 6 hours and runs a diff job next week.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Using MVCC (`REPEATABLE READ` consistent snapshot) at the exact recorded binlog offset (`GTID`/LSN), Debezium reads a frozen point-in-time image without blocking production OLTP writes for 6 hours, then resumes reading the binlog right after that coordinate (`op="r"` for snapshot reads, `op="c/u/d"` for binlog updates).',
          whyOptionsFail: [
            'Holding a 6-hour global read lock would take down production! (With `snapshot.locking.mode=minimal`, the lock is sub-second.)',
            'Verified: MVCC consistent snapshot + exact binlog coordinate handoff gives zero-gap CDC.',
            'Copying raw InnoDB tablespaces bypasses CDC semantics and isn’t how Debezium operates.',
            'Skipping 6 hours of live updates causes silent data loss.',
          ],
          interviewerFollowUp:
            'Why does Debezium now offer **Incremental Snapshotting (DBLog signaling)** instead of a single massive 6-hour transaction?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Batch vs Micro-Batch vs Continuous Streaming Latency',
        scenarioPrompt:
          'A fraud detection rule must flag stolen credit card swipes **within 150 milliseconds** before authorization completes, whereas a marketing attribution dashboard updates once every 24 hours. Which execution models fit each requirement?',
        options: [
          'Spark micro-batch (5s trigger) for fraud; Flink native streaming for marketing.',
          'BigQuery scheduled query every minute for both.',
          'Event-by-event continuous streaming / inline microservice (e.g., Flink / Beam streaming / online feature lookup <150ms) for fraud; scheduled batch ELT (BigQuery/dbt daily) for marketing.',
          'Batch Airflow DAG every 15 minutes for credit card authorization.',
        ],
        correctIndex: 2,
        debrief: {
          whyCorrectWorks:
            'Sub-200ms inline authorization cannot wait on micro-batch scheduling, file compaction, or Airflow DAG polling. Conversely, daily marketing attribution wastes huge compute/complexity if run as stateful continuous streaming when batch SQL costs 10x less.',
          whyOptionsFail: [
            'A 5s micro-batch blows a 150ms fraud SLA by 33x.',
            'BigQuery scheduled queries have a minimum interval in minutes and high query startup overhead (~seconds).',
            'Verified: match latency architecture to actual business SLA—continuous streaming for sub-second, batch for hourly/daily.',
            '15-minute batch means fraudsters get 15 minutes of free purchases.',
          ],
          interviewerFollowUp:
            'When a client asks for "real-time everything", what 3 cost and operational questions do you ask to see if 15-minute micro-batch or daily batch is actually sufficient?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Out-of-Order Kafka Partitions When Producer Lacks Partition Key',
        scenarioPrompt:
          'Downstream `orders_silver` shows an order’s final status as `"CREATED"` even though `"PAID"` and `"SHIPPED"` events occurred after it! Checking Kafka, all 3 events have `order_id = 771`, yet `CREATED` landed in Partition 4, `PAID` in Partition 1, and `SHIPPED` in Partition 9. What went wrong?',
        options: [
          'The producer published to Kafka with **`key = null` (round-robin/sticky partitioner)** instead of `key = order_id`, breaking per-entity causal ordering across consumers.',
          'Kafka topics only guarantee ordering across partitions, never within one partition.',
          'JSON keys sorted `"CREATED"` alphabetically last.',
          'Kafka consumers always read partitions in reverse numeric order.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Kafka ONLY guarantees strict FIFO ordering **within a single partition**. Sending `key = null` scatters updates for the same `order_id` across different partitions consumed at different speeds, causing `"CREATED"` on a lagged partition to overwrite `"SHIPPED"`.',
          whyOptionsFail: [
            'Verified: always set Kafka message `key = entity_id` (plus sink version guard!) for causal entity ordering.',
            'Exact opposite: Kafka guarantees order within ONE partition, never across multiple partitions.',
            'Kafka does not sort messages alphabetically by JSON field.',
            'Consumers poll partitions independently based on broker fetch responses, not reverse order.',
          ],
          interviewerFollowUp:
            'What happens to partition balance if ONE enterprise merchant generates 60% of events and you partition strictly by `merchant_id`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Kafka `auto.offset.reset` Trap on New Consumer Groups',
        scenarioPrompt:
          'You deploy a brand-new fraud analytics consumer group `fraud-v2` against an existing Kafka topic holding 7 days of backlog. You expect it to process the 7-day history first, yet it only processes messages arriving AFTER deployment! Which setting caused this?',
        codeSnippet: `consumer = KafkaConsumer(\n  "payments.events",\n  group_id="fraud-v2",\n  auto_offset_reset="latest"\n)`,
        codeLanguage: 'python',
        options: [
          '`group_id` must start with `default-`.',
          '`auto_offset_reset="latest"` tells Kafka that when a consumer group has NO committed offset yet, start from the tail (newest offset), silently skipping the 7-day retention backlog (`earliest` was needed).',
          'Kafka deletes old offsets after 5 seconds.',
          'Python `KafkaConsumer` ignores topics created before the script starts.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            '`auto_offset_reset` triggers whenever a `group_id` has no stored offset in `__consumer_offsets` (or its stored offset fell outside retention). `"latest"` jumps straight to end-of-log, skipping all existing retained data.',
          whyOptionsFail: [
            '`group_id` can be any descriptive string.',
            'Verified: use `"earliest"` when a new consumer group needs to backfill retained topic history.',
            'Kafka retains offsets per `offsets.retention.minutes` (default 7 days), not 5 seconds.',
            '`KafkaConsumer` reads any live topic based on offset policy.',
          ],
          interviewerFollowUp:
            'If a consumer crashes and stays down for 10 days while `offsets.retention.minutes` is 7 days, what silently happens if `auto.offset.reset="latest"` when it restarts?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Dead Letter Queue (DLQ) Isolation vs Poison Pill Blocking',
        scenarioPrompt:
          'A single malformed protobuf record in `clickstream` partition 3 throws `DecodeError` inside your Beam/Dataflow consumer, causing the worker to retry indefinitely—blocking millions of valid events behind it! What is the production fix?',
        options: [
          'Wrap the parser with a `try/except`, delete invalid records silently with `pass`, and commit the offset.',
          'Increase `max_retries` to `1,000,000` so transient bugs clear.',
          'Route unparseable/schema-violating payloads (along with raw bytes, error stack trace, topic/partition/offset, and timestamp) to a **Dead Letter Queue (DLQ)** topic/GCS quarantine table so healthy records keep flowing.',
          'Delete Kafka partition 3 and recreate the topic.',
        ],
        correctIndex: 2,
        debrief: {
          whyCorrectWorks:
            'A "poison pill" record halts partition progress if retried forever or corrupts metrics if silently swallowed. Routing failures to a DLQ with rich diagnostic metadata unblocks the main pipeline while preserving 100% auditability and replayability.',
          whyOptionsFail: [
            'Silent `pass` drops revenue/audit events with zero alert or recovery path.',
            'A schema decode error is permanent, not transient—1,000,000 retries still stall forever.',
            'Verified: DLQ quarantine + alerting decouples bad payloads from pipeline SLA.',
            'Deleting partition 3 wipes out valid customer events sitting in that partition.',
          ],
          interviewerFollowUp:
            'Once you fix the parser bug, how do you safely replay events from the DLQ without overwriting newer state in the destination warehouse?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Two-Phase Commit (2PC) vs Saga Pattern in Data Pipelines',
        scenarioPrompt:
          'Why do distributed data architectures almost universally avoid synchronous XA / Two-Phase Commit (2PC) across microservices + Kafka + BigQuery, choosing eventual consistency + Sagas or Outbox instead?',
        options: [
          '2PC only supports integer columns.',
          '2PC requires holding locks across network partitions; if the coordinator crashes during the prepare/commit window, participants remain **blocked holding locks**, collapsing throughput and availability under failure.',
          'BigQuery only accepts 2PC from Oracle databases.',
          'Sagas guarantee strict linearizability with zero compensation logic.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            '2PC is a blocking consensus protocol: one slow or partitioned participant stalls all others while locks stay held. Cloud-scale platforms rely on idempotent asynchronous messaging (Outbox/CDC) or compensating Sagas so partial failures recover without global locking.',
          whyOptionsFail: [
            '2PC is data-type agnostic.',
            'Verified: blocking lock contention and coordinator failure windows kill 2PC availability at scale.',
            'BigQuery does not act as a cross-system XA 2PC participant at all.',
            'Sagas provide eventual consistency via compensating actions, NOT strict linearizability.',
          ],
          interviewerFollowUp:
            'In a Saga workflow (e.g., reserve inventory -> charge card -> schedule shipping), why must every compensating step ALSO be idempotent?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Stream-to-Stream Join State Explosion & Time Bounds',
        scenarioPrompt:
          'You join `impressions` (1M events/sec) with `clicks` (20k events/sec) in Structured Streaming using `impressions.join(clicks, "ad_id")`, with NO event-time range condition or watermark. After 12 hours, executors OOM crash. Why?',
        codeSnippet: `joined = impressions.join(clicks, on="ad_id", how="inner")`,
        codeLanguage: 'python',
        options: [
          'Inner joins are unsupported in Spark Structured Streaming.',
          'Without watermarks AND a bounded time-interval predicate (`click_ts BETWEEN imp_ts AND imp_ts + INTERVAL 30 MINUTES`), Spark must buffer **every `impression` and `click` ever seen since day 0** in RocksDB/JVM state indefinitely in case a match arrives years later!',
          '`ad_id` must be cast to `FLOAT64`.',
          'Stream-stream joins always broadcast the larger stream automatically.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'A stream is unbounded. Unless you tell the engine both watermarks AND an explicit time window (`click_ts <= imp_ts + 30m`), it can never know when an `impression` will no longer match a future `click`—so state grows monotonically until OOM.',
          whyOptionsFail: [
            'Stream-stream inner and outer joins are fully supported when time-bounded.',
            'Verified: time-bounds + watermarks are mandatory to evict expired state in stream-stream joins.',
            'Floats should never be used as join keys.',
            'Broadcast joins apply to stream-static joins, not infinite stream-stream joins.',
          ],
          interviewerFollowUp:
            'For a `LEFT OUTER JOIN` (`impressions` left join `clicks`), why does Spark wait until `watermark > imp_ts + 30m` before emitting an unmatched `impression` with `click_id = NULL`?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Idempotent Partition Overwrite vs Blind Append',
        scenarioPrompt:
          'An Airflow task executes `INSERT INTO daily_metrics SELECT ... WHERE dt = "{{ ds }}"`. Yesterday’s run timed out after writing half its rows, and clicking **"Clear/Retry"** ran the `INSERT` again—doubling counts for that date! How do you make this batch task idempotent?',
        options: [
          'Disable Airflow retries so failed runs never re-execute.',
          'Add `LIMIT 10000` to the `SELECT`.',
          'Wrap the partition write in an atomic **`DELETE WHERE dt = @ds` + `INSERT`** transaction (or BigQuery `WRITE_TRUNCATE` targeting partition `$YYYYMMDD` / Spark `replaceWhere = "dt = ..."`) so reruns yield identical results.',
          'Use `SELECT DISTINCT *` on the output every Sunday.',
        ],
        correctIndex: 2,
        debrief: {
          whyCorrectWorks:
            'Idempotency means a retry after partial failure replaces—not appends to—the target slice. Atomic partition overwrite (`dt$YYYYMMDD` `WRITE_TRUNCATE`, `DELETE+INSERT` in a transaction, or Iceberg/Delta `replaceWhere`) makes reruns completely safe.',
          whyOptionsFail: [
            'Disabling retries forces manual cleanup on every transient blip.',
            'Truncating output destroys data completeness.',
            'Verified: partition-scoped atomic overwrite is the universal batch idempotency pattern.',
            'Duplicate metrics stay corrupted in production all week until Sunday.',
          ],
          interviewerFollowUp:
            'Why is writing to a staging table + BigQuery partition swap safer than running `DELETE` followed by `INSERT` WITHOUT a multi-statement transaction?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Schema Registry Compatibility Modes (Backward vs Forward vs Full)',
        scenarioPrompt:
          'You deploy a new Avro schema adding a field `loyalty_tier` with **no default value** (`"type": "string"` instead of `["null", "string"], "default": null`). Downstream consumers haven’t been upgraded yet, and you upgrade **consumers AFTER producers**. What breaks under `BACKWARD` vs `FORWARD` compatibility?',
        options: [
          'Adding a required field with NO default breaks **FORWARD compatibility** (old consumers reading new producer messages fail to know how to ignore/handle the new required contract if constrained, and **BACKWARD compatibility** also breaks when new consumers read old messages missing `loyalty_tier`!).',
          'Adding any field is always `FULL` compatible automatically.',
          'Avro Schema Registry automatically fills missing strings with `"UNKNOWN"`.',
          'Only deleting fields affects compatibility; adding fields never breaks consumers.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Without a default value: (1) a NEW consumer reading OLD data fails (`BACKWARD` broken—missing required field!), and (2) deleting/non-defaulting fields restricts rolling upgrades. Making new fields optional with a `"default"` preserves `FULL` compatibility across both upgrade orders.',
          whyOptionsFail: [
            'Verified: in Avro/Protobuf, always give newly added fields a `"default"` value to stay `BACKWARD` and `FULL` compatible.',
            'Non-default required fields violate `BACKWARD` compatibility immediately.',
            'Schema Registry validates contracts; it does not silently invent domain defaults.',
            'Adding non-default fields breaks new readers scanning historical Kafka partitions.',
          ],
          interviewerFollowUp:
            'In production, why do most teams enforce **`BACKWARD`** (or `BACKWARD_TRANSITIVE`) and upgrade **consumers first, producers second**?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Backpressure in Streaming Pipelines (Pull vs Push)',
        scenarioPrompt:
          'When a sudden 10x traffic spike hits an ingestion pipeline, why does a **pull-based** message bus (Kafka / Pub/Sub pull) degrade far more gracefully than an unbuffered **push-based** HTTP webhook pipeline?',
        options: [
          'HTTP webhooks drop TLS encryption under load.',
          'Pull consumers fetch batches only at the rate they have worker capacity to process, letting Kafka/Pub/Sub absorb the spike safely on durable disk (`backpressure` without crashing downstream DBs or dropping packets).',
          'Kafka automatically deletes old topics when consumers slow down.',
          'Push pipelines cannot run over HTTPS.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Push systems force upstream load onto downstream workers, triggering cascading OOMs, connection pool exhaustion, and HTTP 503 storms. Durable pull logs decouple producers from consumer speed, acting as a shock absorber during spikes.',
          whyOptionsFail: [
            'TLS remains intact; threads/sockets saturate instead.',
            'Verified: pull-based durable logs naturally absorb load bursts via consumer lag without overwhelming sinks.',
            'Kafka retains messages according to retention policy, never dropping active topics on slow consumers.',
            'HTTPS works fine for webhooks; the issue is unbounded concurrency.',
          ],
          interviewerFollowUp:
            'If downstream BigQuery writes fall behind by 2 hours during a Black Friday burst, what metrics tell you whether you are hitting **consumer lag growth** vs **worker OOM thrashing**?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Processing Time vs Event Time Metrics Distortion',
        scenarioPrompt:
          'Every time your mobile telemetry pipeline experiences a 2-hour Kafka outage and then recovers, your hourly dashboard shows a **massive artificial 3x revenue spike** at the recovery hour (e.g., `14:00`) while `12:00` and `13:00` drop to zero! Why?',
        options: [
          'The pipeline aggregates windows using **`processing_time` (broker ingestion/server arrival clock)** instead of **`event_time` (when the mobile user actually transacted)**.',
          'Kafka duplicates every message 3x during outages.',
          'UTC daylight savings shifted all timestamps.',
          'Parquet compression resets hourly buckets.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Grouping by `CURRENT_TIMESTAMP()` (`processing_time`) conflates pipeline latency with business activity—a backlog drain dumps 3 hours of delayed events into one distorted hour. Aggregating by `event_ts` keeps business time accurate even during replays.',
          whyOptionsFail: [
            'Verified: always separate `event_ts` (business truth) from `ingested_ts` (operational latency/audit).',
            'Outages buffer messages; they don’t multiply them by 3x.',
            'UTC does not observe Daylight Saving Time.',
            'Parquet encoding is lossless and preserves timestamps exactly.',
          ],
          interviewerFollowUp:
            'If a client mobile phone’s local clock is accidentally set to the year 2099, how do you prevent bad `event_ts` from corrupting watermarks and future partitions?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Kafka Consumer Rebalance Stop-the-World & CooperativeStickyAssignor',
        scenarioPrompt:
          'Whenever Kubernetes autoscales your Python/Spark Kafka consumer pods from 10 to 12 replicas, all 10 existing pods **freeze processing for 45 seconds** and trigger duplicate batch retries. Which rebalance protocol eliminates this "stop-the-world" pause?',
        options: [
          'Setting `max.poll.interval.ms = 1000`.',
          'Switching from eager `RangeAssignor` to **Incremental Cooperative Rebalancing (`CooperativeStickyAssignor`)**, which revokes ONLY the subset of partitions moving to new pods while leaving all other partitions continuously processing.',
          'Setting `enable.auto.commit = true`.',
          'Reducing `fetch.min.bytes` to `1`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Classic eager rebalancing forces EVERY consumer in the group to revoke ALL partitions simultaneously during a membership change ("stop-the-world"). `CooperativeStickyAssignor` runs two fast phases keeping unchanged partition assignments live with near-zero disruption.',
          whyOptionsFail: [
            'Lowering `max.poll.interval.ms` to 1s causes constant false-positive rebalance storms!',
            'Verified: `CooperativeStickyAssignor` + static group membership (`group.instance.id`) prevents rebalance storms.',
            'Auto-commit risks committing offsets for records still in memory.',
            '`fetch.min.bytes` controls batching latency, not rebalance partition assignment.',
          ],
          interviewerFollowUp:
            'How does `group.instance.id` (Static Membership) complement `CooperativeStickyAssignor` during rolling pod restarts?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Linearizability vs Causal vs Eventual Consistency',
        scenarioPrompt:
          'A customer clicks *"Update Shipping Address"* and hits F5 refresh 200ms later—and sees their **OLD** address from a read-replica, prompting them to submit again! Which consistency guarantee was missing for their session?',
        options: [
          'Batch snapshot isolation across data warehouses.',
          'Columnar dictionary consistency.',
          '**Read-Your-Own-Writes (Session Consistency)**—achieved by pinning that user’s reads to the leader (or tracking the write’s LSN/version token and waiting on the replica until `replica_lsn >= write_lsn`).',
          'Cross-datacenter 5-minute asynchronous replication.',
        ],
        correctIndex: 2,
        debrief: {
          whyCorrectWorks:
            'Async read-replicas lag behind the primary by tens of milliseconds to seconds. Routing recent writers briefly to the primary—or passing `min_lsn` cookies so replicas wait/fallback—ensures users always see their own committed edits.',
          whyOptionsFail: [
            'Warehouse snapshot isolation doesn’t govern OLTP session reads.',
            'Not a real distributed consistency model.',
            'Verified: Read-Your-Own-Writes prevents user confusion caused by replica lag.',
            '5-minute async replication is literally what caused the stale read.',
          ],
          interviewerFollowUp:
            'In a global e-commerce platform, why can you often relax consistency on **product catalog descriptions** while enforcing strict Read-Your-Own-Writes on **user cart & checkout**?',
        },
      },
    ],
  }),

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
