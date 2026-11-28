import { McqSet } from '../../types/platform';
import { buildMcqSet } from './helpers';

export const SYSDESIGN_SETS_1_2: McqSet[] = [
  buildMcqSet({
    id: 'mcq-sysdesign-01',
    setNumber: 17,
    trackId: 'sysdesign',
    trackSetIndex: 1,
    title: 'Real-Time Streaming Pipelines, DLQs & Replayability',
    focusSummary: 'Kafka/PubSub partitioning, Kappa vs Lambda architecture, end-to-end idempotency, DLQ replay loops, and real-time heatmap/parking pipelines.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Breaks down production real-time streaming architecture patterns tested in Google Cloud Data System Design rounds.',
        explanation:
          'Streaming system design interviews test how your architecture survives reality: traffic surges 10x during flash sales, producers send duplicate retries, poisoned JSON schemas break parsers, and downstream warehouses throttle for 15 minutes. Strong designs decouple ingestion from compute, store immutable raw Bronze logs for cheap replay, and make every sink idempotent.',
        keyTerms: [
          {
            term: 'Kappa Architecture',
            definition: 'A single streaming pipeline processing both live events and historical replays from a durable log/Bronze store, avoiding separate batch + streaming codebases.',
          },
          {
            term: 'Lambda Architecture',
            definition: 'Parallel Speed (real-time streaming) and Batch (overnight correction) layers merged at query time—great for correcting ultra-late data at the cost of dual-code maintenance unless unified in Apache Beam.',
          },
          {
            term: 'Backpressure',
            definition: 'When a slow downstream sink forces upstream buffers (Kafka/PubSub) to absorb bursts without crashing or dropping messages.',
          },
          {
            term: 'Outbox Pattern (Transactional CDC)',
            definition: 'Writing domain state + an `outbox_events` row in the *same* OLTP DB transaction so Debezium/Datastream publishes events reliably without dual-write DB+Kafka split-brain!',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Shows how a real-time smart-parking / ride-heatmap system handles 200k GPS pings/sec with replay and sub-5s SLAs.',
        title: 'Designing a 200k Events/Sec Smart Parking & Surge Heatmap Pipeline',
        input: '200k IoT/mobile pings/sec (`device_id`, `lat`, `lon`, `status`, `event_ts`) needing `<5s` live dashboard + 2-year historical ML training.',
        transformation:
          'Edge API -> Pub/Sub -> two parallel branches: (1) Native Pub/Sub GCS/BigQuery Bronze subscription (stateless immutable archive for 2-year ML & replay); (2) Dataflow Streaming Engine (`H3/S2` cell bucketing, 30s sliding windows, `withHotKeyFanout`, `TaggedOutput` DLQ) -> Bigtable/Redis (live `<10ms` map lookup) + BigQuery Storage Write API.',
        output: 'Live city heatmaps refresh in <3s, hot metro cells don’t bottleneck, and any transform bug replays cleanly from Bronze.',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Provides a 4-step architectural blueprint for streaming system design questions.',
        steps: [
          {
            stepTitle: 'Step 1: Decouple Ingestion via Durable Message Bus (Pub/Sub / Kafka)',
            detail: 'Never let mobile apps or IoT gateways write straight into BigQuery or Dataflow workers—buffer bursts in Pub/Sub/Kafka first.',
          },
          {
            stepTitle: 'Step 2: Archive Stateless Raw Bronze Before Stateful Transforms',
            detail: 'Tap Pub/Sub straight into GCS/BigQuery raw Bronze *before* windowed transformations so bugs or late-arriving offline batches (> watermark) can always be replayed.',
          },
          {
            stepTitle: 'Step 3: Design Idempotent Sinks (Never Rely Solely on Transport Exactly-Once)',
            detail: 'Pair deterministic `event_id` + versioned `updated_at` `MERGE` (or Storage Write committed offsets / Bigtable idempotent cell writes) so at-least-once retries never double-count.',
          },
          {
            stepTitle: 'Step 4: Wire Two-Tier Alerting & DLQ Replay Automation',
            detail: 'Separate transient retries (backoff -> retry) from deterministic schema failures (DLQ topic + GCS/BQ table -> fix bug -> automated replay script).',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Gives you a crisp checklist for clarifying streaming SLAs, failure modes, and scale numbers in system design rounds.',
        clarifyingChecks: [
          'What is the end-to-end latency SLA (`<1s` Bigtable/Redis, `5–15s` BigQuery streaming, `15m` micro-batch)?',
          'Do we need strict per-entity ordering, or just eventual latest-state convergence?',
          'How late can offline/mobile devices flush buffered events (minutes vs 48 hours)?',
        ],
        baselineToOptimal:
          'Baseline couples microservices directly to the warehouse (dual-write split brain, collapses under spikes). Optimal uses Transactional Outbox / CDC -> Pub/Sub/Kafka -> parallel Bronze archive + Dataflow/Flink stateful compute -> Redis/Bigtable (serving) + BigQuery (OLAP).',
        commonTraps: [
          'Dual-writing from an API directly to Postgres AND Kafka (`db.commit(); kafka.send()`)—if the pod crashes between those 2 lines, data silently diverges forever!',
          'Skipping a stateless raw Bronze sink and relying only on 7-day Kafka/PubSub retention for replays.',
          'Enabling global strict FIFO ordering keys when 99% of analytics only need event-time windowing.',
        ],
      },
    },
    items: [
      {
        difficulty: 'Hard',
        conceptTag: 'Transactional Outbox Pattern vs Dual-Write',
        scenarioPrompt:
          'An order service updates Cloud SQL Postgres and then calls `pubsub.publish(order_created)` inside the API handler. Roughly 0.1% of orders commit to Postgres but crash before `publish()` succeeds (or vice versa on rollback), causing silent inventory drift! What pattern eliminates dual-write split-brain?',
        options: [
          'Call `pubsub.publish()` before `db.commit()` instead.',
          'Increase `pubsub.publish()` timeout to 60 seconds.',
          'Write both the `orders` mutation and an `outbox_events` row inside the **same single Postgres ACID transaction**, and let **Datastream / Debezium CDC** tail the WAL / outbox table reliably into Pub/Sub.',
          'Add a second `try/except` around `pubsub.publish()`.',
        ],
        correctIndex: 2,
        debrief: {
          whyCorrectWorks:
            'Two-phase commit across Postgres and Pub/Sub is impractical; the **Transactional Outbox** pattern piggybacks on Postgres’s single-DB ACID atomicity (`orders` + `outbox_events` commit or roll back together), and Debezium/Datastream asynchronously publishes committed rows reliably.',
          whyOptionsFail: [
            'Publishing *before* `db.commit()` sends phantom order events when Postgres subsequently rolls back or deadlocks!',
            'Timeouts do not cure process crashes between two independent network commits.',
            'Verified: Transactional Outbox + WAL/CDC guarantees zero DB-to-Pub/Sub split-brain.',
            'Catching exceptions doesn’t recover events lost on pod SIGKILL mid-request.',
          ],
          interviewerFollowUp:
            'Once `outbox_events` publishes via Debezium CDC to Pub/Sub/Kafka, how do you prevent `outbox_events` from growing to 5 TB in Postgres?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Smart Parking / Real-Time Geo Heatmap Serving Layer',
        scenarioPrompt:
          'You design a real-time parking availability & surge pricing pipeline ingesting 150k sensor pings/sec, queried by mobile apps at `30k QPS` (`p99 < 25ms` lookup by `h3_cell_id`). Why shouldn’t mobile apps query **BigQuery** directly at `30k QPS`?',
        options: [
          'BigQuery’s query planner/slot startup overhead (`~300ms–2s`) and concurrent query quotas cannot serve 30k QPS at `<25ms` p99! Route Dataflow’s live state into **Cloud Bigtable or Memorystore (Redis)** for `<10ms` key-value serving while also streaming to BigQuery for historical OLAP.',
          'BigQuery cannot store `h3_cell_id` strings.',
          'BigQuery shuts down after 1,000 queries per day.',
          'Mobile apps cannot make HTTPS calls.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Splitting the **Serving Tier** (Bigtable/Memorystore Redis for `<10ms` high-QPS key lookups by `h3_cell_id`) from the **Analytical Tier** (BigQuery for multi-year aggregations & ML) gives both sub-25ms app UX and petabyte SQL.',
          whyOptionsFail: [
            'Verified: BigQuery is an OLAP warehouse (`~sec` latency), not a `30k QPS` `<25ms` operational KV store—pair with Bigtable/Memorystore.',
            'BigQuery stores H3/S2 IDs natively.',
            'BigQuery scales huge OLAP workloads, just with higher query latency & concurrency cost than KV stores.',
            'Mobile apps call your API gateway backed by Bigtable/Redis.',
          ],
          interviewerFollowUp:
            'Between **Memorystore (Redis)** and **Cloud Bigtable** for that 30k QPS `<25ms` parking-cell lookup, what scale/durability factor decides which one you pick?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Stateless Bronze + Stateful Silver Split',
        scenarioPrompt:
          'A team feeds Pub/Sub directly into a stateful Dataflow pipeline (`FixedWindows(5m)`) writing only aggregated 5-minute metrics to BigQuery. Three months later, a metric bug is discovered AND mobile devices start flushing 3-hour-late offline batches (past the 10-min watermark!). Why are they stuck?',
        options: [
          'Pub/Sub retains messages for 10 years automatically.',
          'Because they never archived raw un-aggregated Pub/Sub events into a **stateless Bronze store** (GCS Avro/Parquet or BigQuery raw table via Pub/Sub subscription), historical replay is impossible! Always land immutable raw Bronze first so Silver/Gold can replay any time.',
          'Dataflow watermarks automatically rewrite 3-month-old BigQuery rows.',
          'BigQuery prevents creating Silver tables after Bronze.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Stateful streaming drops ultra-late events beyond `allowedLateness` and cannot re-derive un-captured raw fields after a transform bug. Parallel stateless Bronze ingestion (via cheap Pub/Sub Cloud Storage/BigQuery Subscription) preserves lossless replayability forever.',
          whyOptionsFail: [
            'Pub/Sub retention caps at 31 days max (default 7 days).',
            'Verified: stateless raw Bronze archival guarantees replayability across months/years and ultra-late offline catch-up.',
            'Old streaming state is evicted once watermarks pass.',
            'Medallion layers are designed sequentially Bronze -> Silver -> Gold.',
          ],
          interviewerFollowUp:
            'How do you unify the **real-time Silver** path and the **nightly Bronze-to-Silver batch catch-up** for ultra-late (>2h) offline events without double-counting?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'DLQ Replay Infinite Loop Prevention',
        scenarioPrompt:
          'You route failed events into a `dlq-events` topic/table, fix the parser bug, and deploy an automated replay job pushing `dlq-events` straight back onto the **main `raw-events` topic**. A subtle second edge case still fails on 50 rows—and those 50 rows loop endlessly between `raw-events` and `dlq-events` 10,000 times/sec! Fix?',
        options: [
          'Delete the DLQ after 1 retry.',
          'Attach `retry_count` and `first_failed_ts` metadata headers to replayed records and cap automated replay attempts (e.g., `max_replays = 3`), moving permanently failing records to a `dlq_parked` cold bucket requiring manual engineering sign-off!',
          'Turn off logging on `dlq-events`.',
          'Re-publish DLQ records with higher Pub/Sub priority.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Blind automated DLQ-to-main loops create infinite poison-pill storms. Carrying explicit `replay_attempt` counters and graduating persistent failures to a manual-review `dlq_parked` table stops infinite amplification.',
          whyOptionsFail: [
            'Deleting unfixed DLQ rows loses customer data silently.',
            'Verified: bounded `replay_attempt` headers + `dlq_parked` terminal sink prevents infinite DLQ loops.',
            'Hiding logs worsens operational blindness.',
            'Pub/Sub has no priority queue bypass.',
          ],
          interviewerFollowUp:
            'Before replaying 500k DLQ records back into the main production stream during peak hours, why should your replay runner **rate-limit** (`token bucket`) replays?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Kafka Consumer Rebalance Storm ("Stop-the-World")',
        scenarioPrompt:
          'Your Python/Java Kafka consumer group processes 10k msg/s cleanly until a slow external API call causes processing of one batch to exceed `max.poll.interval.ms` (5 minutes). Kafka thinks the worker died, triggers a group rebalance, revokes partitions, and cascades across ALL workers in a **Rebalance Storm**! How do you stop this?',
        options: [
          'Decrease `max.poll.interval.ms` to 5 seconds.',
          'Set `max.poll.records` smaller (bounded batch size finishing well inside `max.poll.interval.ms`), use `CooperativeStickyAssignor` (incremental cooperative rebalancing instead of stop-the-world), and offload slow external I/O to bounded async workers / separate topic!',
          'Add 500 more partitions.',
          'Disable consumer offsets.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'If a batch takes longer than `max.poll.interval.ms`, the broker kicks the healthy consumer out, handing its duplicate un-committed batch to another worker which also times out—creating an infinite rebalance loop! Shrinking `max.poll.records`, adopting `CooperativeStickyAssignor`, and decoupling slow API calls stops rebalance storms.',
          whyOptionsFail: [
            'Lowering `max.poll.interval.ms` to 5s triggers constant spurious rebalances!',
            'Verified: bounding `max.poll.records`, `CooperativeStickyAssignor`, and fast poll loops prevent rebalance storms.',
            'More partitions don’t speed up slow per-batch processing exceeding poll interval.',
            'Disabling offset commits replays from earliest on every restart.',
          ],
          interviewerFollowUp:
            'Also: why does setting `group.instance.id` (Static Group Membership) help prevent unnecessary rebalances during brief Kubernetes rolling pod restarts?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Handling Bursty 20x Traffic Spikes Safely',
        scenarioPrompt:
          'A food-delivery app sees 10x traffic during Friday dinner rush and 20x during cricket finals (`8 PM–11 PM`). If Dataflow/Flink autoscales from 10 to 80 workers in 3 minutes, where can sudden bottlenecks **still** crash your pipeline?',
        options: [
          'Downstream stateful OLTP dependencies (Cloud SQL / external Fraud REST APIs / Redis connection pools) that **cannot** autoscale 20x in 3 minutes! Protect downstream systems via rate-limiting / async queuing / batching (`finish_bundle`) or read-through caching.',
          'Pub/Sub runs out of memory at 20x traffic.',
          'GCS refuses more than 10 objects per second globally.',
          'JSON files double in field count during cricket matches.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Autoscaling stateless ingestion & Dataflow compute 20x moves the bottleneck downstream! An unthrottled 80-worker Dataflow job will DDoS your own Cloud SQL database or third-party enrichment APIs unless protected by caches, bounded connection pools, or separate async queues.',
          whyOptionsFail: [
            'Verified: downstream OLTP DBs and partner APIs hit connection/QPS walls when upstream compute autoscales 20x.',
            'Managed Pub/Sub buffers massive spikes seamlessly.',
            'GCS scales to tens of thousands of writes/sec per bucket (especially with random prefixes).',
            'Traffic volume increases row count, not JSON schema width.',
          ],
          interviewerFollowUp:
            'What happens to **GCS / S3 object write throughput** if every file written during the 20x spike starts with the exact same sequential timestamp prefix `gs://bucket/202603312000_...` vs hashed prefix?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'End-to-End Exactly-Once Myth vs Idempotent Consumer',
        scenarioPrompt:
          'An interviewer challenges your streaming design: *"Kafka/Dataflow has `exactly-once` mode enabled, so why do we still need idempotent `MERGE` / dedup keys in the warehouse?"*',
        options: [
          'Transport-level "exactly-once" only covers internal broker-to-processor state! **Producers** retrying HTTP 504 timeouts, upstream mobile apps re-sending offline buffers, and external side-effects (REST APIs / non-transactional sinks) still produce duplicates—only end-to-end **deterministic `event_id` idempotency** at the sink guarantees zero duplicates.',
          'Kafka `exactly-once` only works on Mondays.',
          'BigQuery rejects exactly-once Dataflow jobs.',
          'You don’t need dedup if `acks=all` is set in Kafka.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'End-to-end "exactly-once processing" is a **product of three layers**: producer retries (can emit 2 different Kafka offsets for 1 logical click!), stream engine state, and sink commit. Deterministic business `event_id` deduplication at the sink makes the whole pipeline resilient regardless of upstream retries.',
          whyOptionsFail: [
            'Verified: broker/engine exactly-once doesn’t deduplicate upstream producer network retries or non-transactional external side effects.',
            'Time-independent.',
            'BigQuery Storage Write API supports committed exactly-once streams.',
            '`acks=all` guarantees durability against broker failure, not deduplication of producer retries unless idempotent producer + business keys are used.',
          ],
          interviewerFollowUp:
            'How does **at-least-once delivery + idempotent processing** mathematically emulate **exactly-once effect** at much lower latency and complexity?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Schema Evolution Inside Streaming Contracts',
        scenarioPrompt:
          'In a Kafka/PubSub pipeline shared across 15 microservice producer teams and 8 downstream BigQuery/Spark consumers, how do you stop one producer team from silently renaming `amount_cents` to `amount` and breaking 8 pipelines at 2 AM?',
        options: [
          'Enforce **Schema Registry** (Avro/Protobuf) with `BACKWARD`/`FULL` compatibility checks **in CI/CD + broker validation** so breaking producer PRs/publishes are rejected before reaching production topics.',
          'Put a sticky note in Slack.',
          'Convert all Kafka messages to plain space-separated text.',
          'Drop schema checks completely in production.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Schema Registries (Confluent Schema Registry / GCP Pub/Sub Schemas) enforce formal compatibility rules in CI and at publish time, stopping breaking field renames or type changes from poisoning downstream topics.',
          whyOptionsFail: [
            'Verified: Schema Registry + CI compatibility gates prevent silent breaking producer changes.',
            'Manual communication fails across 15 fast-moving teams.',
            'Loses field boundaries and typing completely.',
            'Causes silent breakage.',
          ],
          interviewerFollowUp:
            'What happens when a team genuinely *needs* to make a breaking change (`amount` INT -> DECIMAL)—how do you roll out `orders.v1` -> `orders.v2` safely?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Late-Arriving Enrichment Dimension in Streaming',
        scenarioPrompt:
          'A `click` event arrives at `10:00:01` referencing `campaign_id = 999`, but the `campaigns` CDC stream creating `campaign_id = 999` is delayed by 8 seconds (arriving at `10:00:09`)! Naive stream-static enrichment produces `NULL` campaign names permanently. How do you fix this?',
        options: [
          'Drop any click whose campaign isn’t found immediately.',
          'Either: (1) use a short **buffered stream-stream join window** (wait up to e.g. 60s in Beam/Flink state for `campaign_id`), OR (2) emit an "unknown placeholder" immediately for sub-second speed and asynchronously **re-enrich / backfill** via Silver SQL `JOIN` / CDC trigger once `campaign 999` lands!',
          'Pause all 150k/sec clicks globally whenever 1 `campaign_id` misses.',
          'Guess a random campaign name.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Joining fast fact streams against slightly lagging dimension CDC streams is classic: either buffer in a bounded window (trading ~30–60s latency) OR emit immediately with `campaign_sk` placeholder and backfill cleanly in Silver/Gold SQL once the dimension row commits.',
          whyOptionsFail: [
            'Dropping valid clicks loses real ad revenue!',
            'Verified: short state-window wait or optimistic emit + warehouse Silver SQL join solves dimension race conditions.',
            'Blocking the global pipeline stalls 100% of traffic for 1 delayed campaign.',
            'Corrupts attribution reporting.',
          ],
          interviewerFollowUp:
            'In dimensional warehousing, what is this exact pattern called when a fact row arrives before its dimension row?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Stream Fan-Out Without Coupling Consumers',
        scenarioPrompt:
          'Three independent downstream systems need the same `orders` event stream: (1) Real-time Fraud (`<500ms`), (2) BigQuery Raw Archive (`5m`), and (3) Email Notification Service (`2s`). Should Fraud call Email and BigQuery sequentially, or use Pub/Sub/Kafka fan-out?',
        options: [
          'Publish once to **one Pub/Sub topic** (or Kafka topic) and attach **three independent Subscriptions / Consumer Groups**—so an outage or 2-hour lag in the Email service never blocks Fraud detection or BigQuery ingestion!',
          'Chain `Orders -> Fraud -> Email -> BigQuery` synchronously in one REST chain.',
          'Have the mobile client send 3 separate HTTP calls to all 3 teams.',
          'Write to BigQuery first and poll it every 10ms from Fraud.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Pub/Sub multi-subscription fan-out (or independent Kafka Consumer Groups) isolates each consumer’s cursor, scaling speed, and failure domain completely from siblings.',
          whyOptionsFail: [
            'Verified: 1 topic + independent subscriptions decouple failure domains and latency SLAs.',
            'Synchronous chaining means an Email SMTP hiccup blocks Fraud and loses BigQuery analytics!',
            'Mobile clients triple battery/network usage and risk partial delivery.',
            'BigQuery polling every 10ms cannot meet <500ms fraud SLA and wastes slots.',
          ],
          interviewerFollowUp:
            'Notice BigQuery & Email shouldn’t even pay to deserialize events they don’t care about (e.g., Fraud only wants `payment_*` events): how do **Pub/Sub Subscription Filters** save compute downstream?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'WebSocket / IoT Ingestion Gateway Buffering',
        scenarioPrompt:
          '500,000 connected delivery vehicles send GPS pings every 2 seconds (`250k pings/sec`). Letting 500k vehicles hold persistent Pub/Sub IAM credentials directly in mobile apps is insecure and unscalable. What sits between mobile clients and Pub/Sub/Kafka?',
        options: [
          'A stateless autoscaling **Edge Ingestion Gateway** (Cloud Load Balancer -> Cloud Run / GKE / Envoy / MQTT broker) handling TLS termination, JWT auth, schema validation, micro-batching (`100ms` / `500` events), and publishing cleanly to Pub/Sub/Kafka.',
          'Give every delivery truck a permanent `roles/pubsub.admin` Service Account JSON key.',
          'Have every truck `INSERT` directly into BigQuery via JDBC.',
          'Write pings to SFTP once a month.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'An edge API/MQTT gateway terminates device TLS/auth securely, rejects malformed junk at the edge before entering Pub/Sub, batches small pings to slash Pub/Sub RPC fees, and shields internal cloud topology.',
          whyOptionsFail: [
            'Verified: stateless autoscaling Edge Gateway handles auth, validation, batching, and Pub/Sub publishing cleanly.',
            'Never embed admin SA keys inside mobile apps!',
            'BigQuery doesn’t scale 500k concurrent JDBC connections.',
            'Destroys real-time tracking.',
          ],
          interviewerFollowUp:
            'Why does **batching 50–100 small 200-byte GPS pings** per `pubsub.publish()` request at the gateway cut Pub/Sub billing dramatically?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Watermarks Under Clock Skew From Client Devices',
        scenarioPrompt:
          'Your streaming window uses `device_event_ts` generated by user smartphones. Some phones have corrupted clocks set to **1970** or **2099**! One phone reporting `2099-01-01` shoots Spark/Dataflow’s `max(event_ts)` watermark 73 years into the future, instantly **dropping all real 2026 traffic**! How do you defend against bad client clocks?',
        options: [
          'Clamp/validate `device_ts` against **server ingestion timestamp** (`ingest_ts`): quarantine or clamp events where `device_ts > ingest_ts + 5 minutes` (or `device_ts < ingest_ts - 30 days`) **before** assigning Beam/Spark timestamps and watermarks!',
          'Trust all smartphone clocks unconditionally.',
          'Use `2099` as the default watermark.',
          'Disable timestamps and sort alphabetically.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'A single `2099` client clock bug advances `max_event_ts` by 73 years and breaks stateful streaming for every legitimate user! Validating/clamping client clocks against trusted server `ingest_ts` (or computing clock-skew offset `ingest_ts - client_send_ts` on edge gateway) protects the watermark.',
          whyOptionsFail: [
            'Verified: clamping/quarantining future-clock anomalies against server `ingest_ts` prevents watermark poisoning.',
            'Causes catastrophic global event drops when 1 buggy clock lands.',
            'Drops all real 2026 events permanently.',
            'Breaks time-window semantics.',
          ],
          interviewerFollowUp:
            'Bonus trick: if a mobile SDK sends `(event_ts, device_send_ts)` together when flushing an offline batch, how can your Edge Gateway adjust for a user whose phone clock is off by +2 hours using `server_receive_ts - device_send_ts`?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Stateful Deduplication TTL Storage Choice',
        scenarioPrompt:
          'You need **strict 7-day real-time deduplication** (`event_id` seen within last 7 days must be dropped in `<15ms` *before* triggering downstream fraud/SMS alerts) at 100k events/sec (~60 billion keys/week). Keeping 60B UUIDs in JVM RAM (`HashSet`) takes >3 TB RAM! What architecture scales cleanly?',
        options: [
          'Use an external distributed LSM/SSD KV store with TTL—like **Cloud Bigtable** (or Aerospike / RocksDB sharded state) with 7-day cell TTL (`checkAndMutate` / atomic insert), optionally fronted by a rotating daily **Bloom filter** in RAM to avoid 95% of disk reads on guaranteed-new IDs!',
          'Store all 60B UUIDs in one Python `set()` on a Cloud Function.',
          'Run `SELECT COUNT(*) FROM bigquery_60B WHERE event_id = ?` synchronously for every single event at 100k/sec.',
          'Keep only the last 100 IDs in a `deque`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Sharded LSM-tree stores (Bigtable / RocksDB) store billions of keys on SSD with automatic TTL expiration, while a front-line Bloom filter short-circuits obvious brand-new keys in memory without hitting SSD.',
          whyOptionsFail: [
            'Verified: Bigtable/RocksDB with 7-day TTL (+ optional Bloom filter) handles 60B dedup keys at <15ms.',
            '3+ TB exceeds Cloud Functions RAM by ~100x.',
            '100k QPS synchronous BigQuery point queries will implode slots and latency.',
            '100 IDs covers 1 millisecond at 100k/sec, failing 7-day dedup completely.',
          ],
          interviewerFollowUp:
            'Wait: if a Bloom filter can produce **false positives** (~1%), why must a positive Bloom hit *still* verify against Bigtable/RocksDB (whereas a negative Bloom hit guarantees "definitely not seen")?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'CDC Debezium Snapshot Locking & Initial Load',
        scenarioPrompt:
          'You attach Debezium / GCP Datastream to a 4 TB production Postgres table for real-time CDC. Naive initial snapshotting takes 8 hours and locks writes or bloats WAL retention until Postgres disk hits 100% and crashes! How do you snapshot 4 TB safely?',
        options: [
          'Run `LOCK TABLE ... IN ACCESS EXCLUSIVE MODE` for 8 hours.',
          'Use **Incremental Snapshotting** (Debezium chunked watermarked snapshot / Datastream parallel backfill chunks without holding long table locks or replication-slot WAL bloat) against a **Read Replica** or low-impact chunk size, interleaved cleanly with WAL streaming!',
          'Pause the entire e-commerce website over the weekend.',
          'Skip the initial 4 TB history completely.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Legacy single-transaction snapshots pin old replication slot LSNs for hours, filling Postgres `pg_wal` disk! Debezium’s Incremental Snapshot (FLIP/DBLog watermark algorithm) reads small PK chunks interleaved with live WAL progression without blocking writes or pinning WAL.',
          whyOptionsFail: [
            '8-hour exclusive locks cause an 8-hour production outage!',
            'Verified: chunked Incremental Snapshots avoid table locks and replication-slot WAL exhaustion.',
            'Unacceptable downtime.',
            'Leaves 4 TB of existing rows missing in BigQuery.',
          ],
          interviewerFollowUp:
            'Even without snapshots: if a Datastream/Debezium consumer goes down for 3 days while Postgres `wal_keep` / replication slot retains WAL, what happens to the primary Postgres disk—and what `max_slot_wal_keep_size` guardrail protects Postgres?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Pub/Sub Push vs Pull Subscriptions for Data Pipelines',
        scenarioPrompt:
          'When wiring Pub/Sub to a heavy batch/data-processing microservice that takes 2–8 minutes per job (vs fast `<1s` webhooks), why should you prefer **Pull** (or **Dataflow Pull**) over **Push** subscriptions?',
        options: [
          'Push subscriptions require a public/reachable HTTPS endpoint, cap ACK deadlines/HTTP timeouts (`<= 600s`), and push spikes straight at your server; **Pull** lets consumers pull strictly at their own CPU/memory capacity (natural backpressure + lease extension)!',
          'Push subscriptions drop JSON messages over 1 KB.',
          'Pull subscriptions cost 10x more than Push.',
          'Push only delivers to BigQuery.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Pull subscriptions give consumers explicit **flow control** (`max_messages`, `max_bytes`), automatic ACK lease extension during multi-minute work, and private VPC execution without exposing HTTPS push webhooks.',
          whyOptionsFail: [
            'Verified: Pull subscriptions provide consumer-controlled backpressure, flow control, and private VPC operation.',
            'Both Push and Pull share Pub/Sub’s 10 MB message limit.',
            'Pub/Sub ingestion/delivery pricing per GB is the same.',
            'Push targets HTTPS endpoints (Cloud Run, App Engine, webhooks).',
          ],
          interviewerFollowUp:
            'When *is* a **Pub/Sub Push Subscription** -> **Cloud Run** actually cleaner than running a 24/7 Pull worker?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Compacted Kafka Topic for Dimension Lookup State',
        scenarioPrompt:
          'A `user_profiles` Kafka topic has 50M active users who update profiles 10 times/year (500M historical events). A new Flink/Dataflow consumer needs the latest profile for all 50M users on startup without reading 5 years of obsolete intermediate edits. Which Kafka feature keeps only the latest record per key?',
        options: [
          '**Log Compaction (`cleanup.policy=compact`)**—Kafka background cleaner retains at least the latest value for every non-null key (and tombstones `value=null` for deletes), shrinking bootstrap state cleanly!',
          'Set `retention.ms=60000` (1 minute)—deletes old users too.',
          'Switch `acks=0`.',
          'Use `compression.type=gzip` only.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Time-based retention (`cleanup.policy=delete`) deletes inactive users who haven’t updated their profile in 8 days! Log compaction retains the most recent value for every key indefinitely regardless of age while purging superseded edits.',
          whyOptionsFail: [
            'Verified: Kafka `cleanup.policy=compact` preserves the latest profile per key across years without keeping stale edits.',
            'Short time retention deletes valid inactive users permanently!',
            '`acks=0` risks producer message loss.',
            'Compression shrinks bytes, doesn’t remove obsolete updates per key.',
          ],
          interviewerFollowUp:
            'In a Kafka compacted topic, how do you represent a **DELETE** so the compaction cleaner eventually removes that key altogether (`tombstone` record)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Late Data Side Output + Automated Batch Merge',
        scenarioPrompt:
          'In your Dataflow streaming pipeline (`watermark_delay=5m`), ~0.5% of mobile analytics arrive 6 hours later when underground metro commuters regain signal. Raising `allowedLateness` to 12 hours bloats Streaming Engine state costs 15x! What clean hybrid architecture handles the 0.5% ultra-late tail?',
        options: [
          'Keep streaming watermark tight (`5–15m` for 99.5% fast dashboard updates), route ultra-late events (> watermark) + raw Bronze archive to GCS/BigQuery raw table, and run a lightweight **hourly/nightly BigQuery SQL `MERGE` / dbt incremental** over the last 24h partitions to reconcile the 0.5% tail!',
          'Drop the 0.5% metro events permanently.',
          'Hold 30 days of state in Dataflow RAM.',
          'Disable watermarks completely.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'This pragmatic Streaming + Batch reconciliation pattern keeps real-time state lean and cheap (`15m` latency for 99.5%) while SQL `MERGE`/re-aggregation over Bronze captures 100% of ultra-late mobile syncs cleanly.',
          whyOptionsFail: [
            'Verified: tight streaming window + lightweight hourly/nightly SQL backfill reconciles the ultra-late tail cheaply.',
            'Under-counts real commuter metrics.',
            'Massive streaming state cost for 0.5% of data.',
            'Without watermarks, windowed Append pipelines never finalize.',
          ],
          interviewerFollowUp:
            'How do you mark rows updated by the nightly reconciliation (`is_finalized` or idempotent partition overwrite) so dashboards never glitch during reconciliation?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Monitoring Consumer Lag vs Watermark Lag',
        scenarioPrompt:
          'Pub/Sub/Kafka **consumer lag** (unacked messages) is `0`, CPU is `15%`, yet dashboards show data is **4 hours stale**! How can consumer lag be `0` while data is 4 hours stale?',
        options: [
          'Messages are sitting **inside internal streaming state waiting for the event-time watermark to advance** (e.g., an upstream producer stalled or an idle partition froze a multi-stream `min` watermark, OR an upstream queue upstream of Kafka is backed up)! Monitor **Data Watermark Lag** (`system_time - output_watermark`) in addition to Pub/Sub `oldest_unacked_message_age`.',
          'Zero consumer lag guarantees dashboards are always fresh.',
          'CPU 15% means BigQuery deleted the data.',
          'Pub/Sub resets timestamps to 4 hours earlier.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Consumer lag only measures whether Dataflow/Flink *pulled and ACKed* bytes from Pub/Sub/Kafka—NOT whether windowed results have cleared the watermark and landed in BigQuery! Tracking **Data Watermark Lag** + **End-to-End Freshness SLA** (`MAX(ingested_at)` / `MAX(event_ts)`) catches silent stalls.',
          whyOptionsFail: [
            'Verified: always alert on **both** queue lag (`oldest_unacked_message_age`) AND **watermark / sink freshness lag**.',
            'False—a stalled watermark or upstream lag leaves consumer lag at 0 while dashboards freeze!',
            'Unrelated.',
            'Pub/Sub preserves publish timestamps.',
          ],
          interviewerFollowUp:
            'If a pipeline has **zero traffic** between 2 AM and 5 AM (say a small regional store closes overnight), why can naive `NOW() - MAX(event_ts)` freshness alerts page on-call falsely—and how do you fix the alert?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Idempotent Bigtable Cell Writes',
        scenarioPrompt:
          'You write sliding 1-hour counters (`user_click_count`) to Cloud Bigtable from Dataflow. Why is using Bigtable’s server-side **`Increment` (read-modify-write)** dangerous during Dataflow retries compared to writing deterministic **`SetCell` (`total = 42` computed in Dataflow state)**?',
        options: [
          'Bigtable `Increment(+1)` is **NOT idempotent**—if a Dataflow RPC times out after Bigtable incremented and Dataflow retries, Bigtable increments twice (`+2`)! Overwriting the deterministic cell value (`SetCell(val=42)`) is 100% idempotent on retry.',
          'Bigtable doesn’t support integers.',
          'SetCell deletes the entire row.',
          'Increment only works once per year.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Relative deltas (`+1`) are non-idempotent under at-least-once retries; idempotent absolute writes (`SetCell(col, value=42, timestamp=window_end_ts)`) converge to the exact same cell state even if retried 10 times!',
          whyOptionsFail: [
            'Verified: deterministic `SetCell` overwrites are idempotent under retries, unlike relative `Increment`.',
            'Bigtable supports 64-bit big-endian integer cells.',
            'SetCell updates only the specified column qualifier & timestamp cell.',
            'Works anytime, just unsafe under un-deduped retries.',
          ],
          interviewerFollowUp:
            'In Bigtable, if two retries arrive out-of-order with different cell timestamps, why does passing a deterministic `window_end` or `event_ts` microsecond timestamp to `SetCell` prevent older retries from overwriting newer values?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Choosing Pub/Sub vs Kafka vs GCS Trigger',
        scenarioPrompt:
          'A client asks whether to ingest 500k daily 10 MB satellite GeoTIFF files via Pub/Sub payloads vs uploading files to GCS + publishing lightweight GCS Object-Created metadata notifications to Pub/Sub. Which fits?',
        options: [
          'Upload the 10 MB GeoTIFF binaries directly to **GCS**, configure **GCS Pub/Sub Notifications** to emit lightweight `<1 KB` JSON metadata events (`bucket`, `name`, `generation`) to Pub/Sub, and let Dataflow/Cloud Run workers fetch ranges from GCS! (Pub/Sub caps messages at 10 MB and isn’t a binary blob store.)',
          'Base64-encode every 10 MB GeoTIFF inside Pub/Sub message bodies (inflates to 13.3 MB -> exceeds Pub/Sub 10 MB limit!).',
          'Email GeoTIFF attachments to Airflow.',
          'Store raw 10 MB GeoTIFF rasters inside BigQuery STRING columns.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'The **Claim-Check Pattern**: store heavy binary blobs (GeoTIFFs, videos, PDFs) in cheap durable object storage (GCS/S3) and pass only lightweight URI references (`gs://...`) over the message bus (Pub/Sub/Kafka).',
          whyOptionsFail: [
            'Verified: Claim-Check Pattern (GCS binary + Pub/Sub URI event) avoids broker size caps and keeps streaming buses fast.',
            'Exceeds Pub/Sub 10 MB hard message cap and bloats messaging cost.',
            'Not scalable.',
            'Violates BigQuery design and bloats analytical scans.',
          ],
          interviewerFollowUp:
            'Why should your Claim-Check consumer verify `generation` / `md5Hash` on the GCS notification rather than trusting just `gs://bucket/file.tif`?',
        },
      },
    ],
  }),
  buildMcqSet({
    id: 'mcq-sysdesign-02',
    setNumber: 18,
    trackId: 'sysdesign',
    trackSetIndex: 2,
    title: 'Petabyte Batch & Micro-Batch Ingestion, Backpressure & SLA Recovery',
    focusSummary: '5 PB/month imagery/telemetry pipelines, chunked backfills, micro-batch vs batch SLAs, storage tiering, and SLA recovery patterns.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Covers high-volume batch & micro-batch system design—moving and transforming 10 TB/day to 5 PB/month reliably within strict SLA windows.',
        explanation:
          'Google Cloud Consulting interviews heavily emphasize **massive scale batch systems** (e.g., 5 PB/month overhead satellite imagery or 10+ TB/day retail/banking feeds). At petabyte scale, naive full-table scans, unthrottled backfills, or single-bucket listing operations collapse SLAs and blow budgets. Designs must exploit incremental watermarks, metadata/data separation, and parallel partition recovery.',
        keyTerms: [
          {
            term: 'Metadata-First / Index-Separated Ingestion',
            definition: 'Keeping multi-petabyte binary blobs (COGs, videos, raw traces) in GCS/S3 while extracting lightweight spatial/temporal metadata + thumbnails into BigQuery/Iceberg for fast SQL discovery.',
          },
          {
            term: 'SLA Recovery Time (Catch-Up Factor)',
            definition: 'If a daily 4-hour batch fails and loses a day, your cluster must have enough elastic burst capacity (`>2x` normal rate) to catch up both yesterday and today before the next SLA cutoff.',
          },
          {
            term: 'Manifest-Driven Ingestion',
            definition: 'Writing an explicit `_MANIFEST.json` / `_SUCCESS` checksum file listing exact committed shard files after upload completes so downstream pipelines never read half-uploaded batches.',
          },
          {
            term: 'Storage Transfer Service / Transfer Appliance',
            definition: 'Managed GCP pipelines for petabyte cloud-to-cloud transfers (Storage Transfer Service) or physical encrypted shipping racks (Transfer Appliance) when on-prem bandwidth is saturated.',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Quantifies network, compute, and metadata sizing for a real 5 PB/month petabyte imagery ingestion system.',
        title: 'Sizing a 5 PB/Month Satellite Imagery Pipeline (~170 TB/Day)',
        input: '5 PB/month (~170 TB/day ≈ 2 GB/sec sustained, ~5M GeoTIFF tiles/day) landing from ground stations.',
        transformation:
          'Never push 170 TB/day through BigQuery or Airflow workers! Land directly via parallel resumable GCS uploads -> Pub/Sub object notifications -> Dataflow workers extract **only** GeoTIFF headers + STAC/S2 bounding boxes (~50 GB/day metadata) into BigQuery GIS while converting raw GeoTIFFs into Cloud Optimized GeoTIFFs (COGs) in GCS.',
        output: 'BigQuery stores searchable spatial index (~1.5 TB/month) queried in seconds; 5 PB/month rasters live cleanly in GCS.',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Provides the 4 core design levers for petabyte-scale batch architectures.',
        steps: [
          {
            stepTitle: 'Step 1: Always Do Back-of-the-Envelope Math First',
            detail: 'Convert PB/month -> TB/day -> GB/sec (`5 PB/mo ≈ 170 TB/day ≈ 2 GB/s`) to expose network pipe limits (`10 Gbps = 1.25 GB/s` -> need >= 20–40 Gbps!), worker counts, and BigQuery quota needs.',
          },
          {
            stepTitle: 'Step 2: Separate Heavy Blobs From Searchable Metadata',
            detail: 'Store petabyte binaries in GCS (Autoclass / lifecycle tiers), and index compact metadata, hashes, and S2/H3 footprints in BigQuery / BigLake.',
          },
          {
            stepTitle: 'Step 3: Design Manifest-Complete Batches & Partitioned Recovery',
            detail: 'Wait for upstream `_MANIFEST` + checksum parity before triggering Gold merges, and process each date partition independently so catching up 3 missed days runs in parallel.',
          },
          {
            stepTitle: 'Step 4: Isolate Catch-Up / Backfill Compute From Live Prod SLAs',
            detail: 'Assign backfills to a separate low-priority BigQuery Reservation or capped Dataproc pool so re-processing 6 months never starves today’s 6 AM executive dashboard!',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Helps you structure clear, metrics-driven system design answers under interview time pressure.',
        clarifyingChecks: [
          'What is the raw daily volume (TB/day) and average file size (millions of 10 KB files vs thousands of 2 GB files)?',
          'Are files arriving continuously via GCS/S3 or in scheduled midnight drops?',
          'How long would a 50 TB transfer take over the client’s current WAN link (`1 Gbps` vs `100 Gbps`)?',
        ],
        baselineToOptimal:
          'Baseline lists whole GCS buckets via cron every hour, pulls giant blobs through single Airflow VMs, and lacks checksum manifests. Optimal uses event-driven manifests / Pub/Sub notifications, separates metadata from GCS blobs, isolates backfill slot reservations, and proves completeness via automated recon.',
        commonTraps: [
          'Forgetting WAN physics: moving **5 PB** over a `1 Gbps` pipe takes `> 1.3 years` (`5*10^15 * 8 / 10^9 ≈ 40M seconds`)!',
          'Triggering downstream batch pipelines on "first file seen" instead of an explicit `_MANIFEST` / completeness check (missing late arriving shards).',
          'Mixing 6-month backfill jobs into the same `PROD_SLA` slot reservation, causing today’s morning report to miss SLA.',
        ],
      },
    },
    items: [
      {
        difficulty: 'Medium',
        conceptTag: 'Petabyte WAN Bandwidth Math (Transfer Physics)',
        scenarioPrompt:
          'A geospatial startup must migrate **2 PB** of historical satellite rasters from an on-prem datacenter with a **1 Gbps** internet pipe into GCS within 30 days. Why does online network upload fail the SLA, and what solves it?',
        options: [
          'At 1 Gbps (`~125 MB/s` theoretical, `~100 MB/s` usable), 2 PB takes **~231 days**! Use **Google Transfer Appliance** (shipped encrypted physical 40–300 TB racks) or upgrade to **100 Gbps Dedicated Interconnect**.',
          'Compress with gzip and send over 1 Gbps in 2 hours.',
          'Use `gsutil -m cp` with 500 threads—it speeds up a 1 Gbps fiber line to 100 Gbps.',
          'Email hard drives without encryption.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Always check network physics first: `2 PB = 16,000,000 Gigabits`. Divided by `1 Gbps` = 16,000,000 seconds (~185 days theoretical, ~230+ days realistic!). Physical **Transfer Appliance** or 100G Interconnect solves petabyte onboarding.',
          whyOptionsFail: [
            'Verified: back-of-the-envelope `bits / bandwidth` proves 1 Gbps needs ~230 days; Transfer Appliance or 100G Interconnect fits 30 days.',
            'Compressed satellite imagery (already JPEG2000/DEFLATE TIFFs) barely shrinks further.',
            '`-m` parallelizes HTTP requests, never exceeds physical NIC/ISP fiber capacity.',
            'Unencrypted drives violate security completely.',
          ],
          interviewerFollowUp:
            'What if the 2 PB is **already on AWS S3** (`us-east-1`) instead of on-prem—can **Storage Transfer Service** copy it to GCS (`us-central1`) within 30 days?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Manifest-Driven Completeness vs Cron Guesswork',
        scenarioPrompt:
          'Upstream banking systems drop 240 regional shard files (`part-000.parquet` to `part-239.parquet`) into GCS between `01:00` and `01:45` AM. Your Airflow DAG used to fire at `01:30` sharp and randomly missed the last 30 bank branches! What synchronization pattern guarantees 100% shard completeness?',
        options: [
          'Make the upstream exporter write a **`_MANIFEST.json`** (listing exact expected shard filenames, row counts, and checksums) as its **very last atomic step**, and let Airflow/Eventarc trigger ingestion only after verifying every shard listed in `_MANIFEST.json` exists and matches row totals.',
          'Move Airflow schedule to `03:00` AM and hope upstream never runs slow.',
          'Check `len(files) > 0` at `01:05` AM.',
          'Trigger ingestion individually on every file with `WRITE_TRUNCATE`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Fixed clock schedules race against slow upstream nights (`01:55` finishes break `01:50` jobs!). An explicit trailing `_MANIFEST.json` (plus SLA late-arrival alert if `_MANIFEST` hasn’t arrived by `02:00`) guarantees deterministic completeness before processing.',
          whyOptionsFail: [
            'Verified: trailing `_MANIFEST.json` with shard list + checksums prevents partial-drop race conditions.',
            'Clock guessing wastes 1.5h daily and STILL fails whenever upstream hits a rare 03:15 delay!',
            'Fires immediately on shard #1 and misses #2..#240.',
            'Every shard truncates the previous shard!',
          ],
          interviewerFollowUp:
            'If `_MANIFEST.json` *still* hasn’t landed by `02:15 AM`, why should your Airflow sensor have a soft SLA miss alert rather than waiting forever silently?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Backfill Slot Isolation From Prod SLAs',
        scenarioPrompt:
          'A team launches a 12-month historical backfill in BigQuery (`365` daily queries) inside the exact same BigQuery Reservation used by morning executive dashboards and hourly SLAs. By 8 AM, dashboards time out and hourly ETL misses SLA! How should backfill compute be architected?',
        options: [
          'Isolate backfills into a dedicated **`BACKFILL` BigQuery Reservation** (capped `max_slots` + `ignore_idle_slots=false` so it can borrow idle prod slots at 3 AM and yield instantly at 8 AM!) AND throttle concurrent Airflow backfill tasks (`max_active_runs=3`).',
          'Run all 365 days simultaneously inside `PROD_SLA` reservation.',
          'Lower BigQuery Time Travel to 1 day.',
          'Switch BigQuery to `SELECT *`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Dedicated low-priority `BACKFILL` reservations with bounded autoscaling + `ignore_idle_slots=false` safely soak up spare capacity overnight while guaranteeing `PROD_SLA` can preempt borrowed slots immediately when morning traffic hits.',
          whyOptionsFail: [
            'Verified: separate `BACKFILL` reservation + Airflow concurrency throttle protects live prod SLAs.',
            'Floods `PROD_SLA` slots with 365 competing heavy queries.',
            'Unrelated to slot contention.',
            'Worsens slot contention massively.',
          ],
          interviewerFollowUp:
            'Wait: when running a 365-day SQL backfill (`2025-01-01` to `2025-12-31`), should you backfill **oldest-first (`Jan -> Dec`)** or **newest-first (`Dec -> Jan`)**—and why?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Newest-First Backfill Priority & Catch-Up',
        scenarioPrompt:
          'Follow-up: An outage or bug requires re-backfilling the last 90 days of customer analytics. Why do senior DEs run partitioned backfills **newest-first (`Yesterday -> 90 days ago`)**?',
        options: [
          'Because business dashboards, ML inference, and customers care overwhelmingly about **yesterday & last 7 days** first—restoring recent partitions immediately restores 95% of business value while older months catch up safely in the background!',
          'BigQuery forbids writing `2026-01-01` before `2026-03-30`.',
          'Newest-first uses 50% fewer bytes scanned.',
          'Airflow refuses ascending date order.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Unless a table has strict sequential day-over-day cumulative state dependencies (`day_N = day_N-1 + delta`), newest-first ordering immediately heals executive KPIs and active ML features within minutes rather than making stakeholders wait hours for 90-day history.',
          whyOptionsFail: [
            'Verified: newest-first heals critical recent dashboards/ML features immediately (when partitions are independent).',
            'Partitions can write in any order.',
            'Total bytes scanned across 90 independent days is identical.',
            'Airflow supports custom priority weights or reverse loops cleanly.',
          ],
          interviewerFollowUp:
            'Wait—when **CANNOT** you run a backfill newest-first (or in parallel across 90 days)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Sequential Cumulative Dependency Warning',
        scenarioPrompt:
          'Follow-up: Why did running a parallel 30-day backfill (`max_active_runs=30`) on a **daily cumulative balance / SCD Type 2 snapshot** model corrupt `2026-03-15`?!',
        options: [
          'Because `day_t` depends sequentially on `day_{t-1}`’s ending state (`depends_on_past=True` in Airflow)! Parallelizing or running newest-first reads stale/wrong `day_{t-1}` balances. Either enforce `depends_on_past=True` (sequential) OR rewrite the model set-theoretically (`SUM() OVER` from transaction ledger) so days become independent!',
          'Because Airflow `max_active_runs` deletes BigQuery tables.',
          'Because BigQuery forbids running two queries in parallel.',
          'Because 30 is an even number.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Recursive day-over-day models (`today = yesterday + delta`) cannot run in parallel or out-of-order. Either enforce `depends_on_past=True` OR refactor from incremental snapshot chaining to idempotent ledger-based aggregation over a rolling window so any day recovers independently!',
          whyOptionsFail: [
            'Verified: `day_{t-1}` dependencies require `depends_on_past=True` OR ledger-based refactoring to unlock parallel backfills.',
            'Airflow schedules tasks; doesn’t drop tables.',
            'BigQuery runs thousands of independent queries concurrently.',
            'Number parity irrelevant.',
          ],
          interviewerFollowUp:
            'Why do Staff DEs strongly prefer **ledger-based declarative transforms** over recursive `yesterday + today_delta` snapshots whenever possible?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Millions of Tiny Files in GCS Listing Bottleneck',
        scenarioPrompt:
          'An IoT fleet dumps **15 million tiny 4 KB JSON files** per day directly into one GCS bucket (`gs://iot-raw/2026/03/31/`). A nightly Spark/Dataflow job doing `read("gs://iot-raw/2026/03/31/*.json")` spends 2 hours just listing objects and opening HTTP streams! How do you fix both upstream and downstream?',
        options: [
          'Add an upstream micro-batching edge aggregator (e.g., **Pub/Sub Cloud Storage Subscription** or **Firehose/Vector** flushing 64–128 MB Avro/Parquet batches every 1–5 min) instead of 15M tiny 4 KB objects—cutting GCS Class A/B API fees and read overhead 100x!',
          'Tell Spark to read 15M files using 1 executor.',
          'Switch from JSON to 15M tiny XML files.',
          'Move the 15M tiny files into Bigtable as separate tables.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'GCS charges per-object Class A/B operations (`$0.05/10k PUTs` × 15M = $75/day = $2,250/mo JUST in PUT calls!) and Spark/BQ spend hours in file open/close overhead. Buffering via Pub/Sub -> GCS Subscription (flushing 100 MB Avro/Parquet files) cuts API calls and read latency >1,000x.',
          whyOptionsFail: [
            'Verified: micro-batching into 64–128 MB files via Pub/Sub GCS Subscription eliminates tiny-object API costs and listing bottlenecks.',
            '1 executor makes 15M sequential HTTP GETs even slower (days!).',
            'Still 15M tiny objects.',
            'Cannot create 15M Bigtable tables.',
          ],
          interviewerFollowUp:
            'Wait: if a third-party vendor *forces* dropping 500k tiny CSV files via SFTP/GCS and you cannot change the producer, how does **GCS Pub/Sub Notification + Cloud Run/Dataflow streaming compaction** handle it cleanly without daily `LIST` calls?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Idempotent Batch Load Deduplication on Retry',
        scenarioPrompt:
          'An Airflow task runs `bq load` (`WRITE_APPEND`) from `gs://drop/batch_2026_03_31/*.parquet` into `bronze.orders`, times out waiting for the response (even though BigQuery actually succeeded!), and Airflow retries `bq load`—loading the entire day **twice**! How do you make Airflow `bq load` retries 100% idempotent?',
        options: [
          'Either pass a deterministic BigQuery **`job_id`** (`load_orders_2026_03_31_v1`—BigQuery rejects duplicate job IDs cleanly or checks existing status!), OR load into a **partition-decorated overwrite (`bronze.orders$20260331` with `WRITE_TRUNCATE`)** / staging table + `MERGE`!',
          'Set `retries=0` in Airflow so it never retries transient glitches.',
          'Use `WRITE_APPEND` without a partition decorator.',
          'Sleep 5 minutes before appending again.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Deterministic `job_id` prevents BigQuery from executing the same load job twice on HTTP client timeout, while targeting `table$YYYYMMDD` with `WRITE_TRUNCATE` (or staging + `MERGE`) guarantees partition idempotency on any rerun.',
          whyOptionsFail: [
            'Verified: deterministic `job_id` + partition-decorated `WRITE_TRUNCATE` (or staging `MERGE`) makes retries safe.',
            'Zero retries creates constant manual 3 AM paging on transient network blips.',
            'Appends duplicates on retry.',
            'Doesn’t prevent double-load.',
          ],
          interviewerFollowUp:
            'Note on deterministic `job_id`: if job `load_orders_2026_03_31_v1` *genuinely failed* with a bad schema error and you fix the schema and want to re-run, why should your deterministic ID include `try_number` ONLY when safe vs `WRITE_TRUNCATE` on partition?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'SLA Catch-Up Factor Math',
        scenarioPrompt:
          'Your nightly batch ETL consumes **5 hours** (`01:00–06:00 AM`) to hit a `06:30 AM` regulatory reporting SLA. If the upstream DB goes down for 2 days, how long does recovery take if your batch cluster is sized strictly for 1x normal throughput (`5h/day`)?',
        options: [
          'Recovery eats `2 × 5h + today 5h = 15 hours`, blowing the `06:30 AM` SLA unless the cluster either elastically bursts (`3x` slots/workers -> `5h` total for 3 days) OR parallelizes independent date partitions simultaneously!',
          'It catches up in 5 hours automatically at 1x capacity.',
          'Missing 2 days skips yesterday permanently.',
          'Increasing Airflow `retries` speeds up Spark CPU by 3x.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Capacity planning must account for **catch-up headroom** (`burst factor >= 2–3x` via serverless autoscaling / BigQuery Editions autoscaling) and **partition independence** so multi-day outages recover within a single SLA window.',
          whyOptionsFail: [
            'Verified: serverless burst elasticity + independent partition parallelism ensures fast post-outage SLA recovery.',
            'Fixed 1x capacity cannot process 3 days in 1 day’s 5-hour window.',
            'Skipping regulatory banking days violates compliance.',
            'Retries do not add compute bandwidth.',
          ],
          interviewerFollowUp:
            'Wait: if your cluster *can* burst 4x (`200 -> 800` workers), what downstream component might limit your catch-up speed even when BigQuery/Dataflow scales?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Medallion Bronze-Silver-Gold Responsibilities',
        scenarioPrompt:
          'In a clean 3-layer Lakehouse/BigQuery Medallion architecture, where do **(a) raw immutable source payloads**, **(b) schema-enforced deduplicated entities**, and **(c) KPI-ready business marts** belong?',
        options: [
          '(a) **Bronze** (append-only raw + `_ingested_at`), (b) **Silver** (typed, cleaned, deduplicated, conformed keys, PII-masked), (c) **Gold** (star-schema/OBT aggregations & BI marts).',
          '(a) Gold, (b) Bronze, (c) Silver.',
          'Combine all three directly inside one `prod.raw_final` table.',
          'Put PII masking only in Gold while letting analysts query Bronze directly.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Separating Bronze (lossless raw history for replay), Silver (clean conformed source-of-truth entities), and Gold (denormalized business aggregates) gives clean ownership, cheap replayability, and clear security boundaries.',
          whyOptionsFail: [
            'Verified: Bronze = raw immutable; Silver = cleaned/deduped/conformed; Gold = business KPIs/marts.',
            'Inverted layer order.',
            'Monolithic tables mix messy raw drift with exec BI metrics.',
            'Analysts shouldn’t query unmasked Bronze PII.',
          ],
          interviewerFollowUp:
            'Why should **Gold** tables NEVER read directly from raw **Bronze** bypassing **Silver**?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Source-to-Target Automated Reconciliation',
        scenarioPrompt:
          'In a 10 TB/day financial warehouse, your pipeline finishes with green Airflow status (`Exit 0`), yet an upstream silent filter accidentally dropped 40,000 wire transfers! What automated post-load control catches silent missing/corrupt rows before exec reports go out?',
        options: [
          'Run an automated **Source-to-Target Reconciliation Gate** (comparing source DB/manifest `COUNT(*)`, `SUM(amount)` grouped by currency/branch against Silver/Gold targets, and publishing only after `diff == 0` via **Write-Audit-Publish (WAP)**!).',
          'Check only whether `target_row_count > 0`.',
          'Trust `Exit 0` from Spark/BigQuery.',
          'Wait for CFO email on Monday.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Green job exit codes only prove *no syntax/runtime crash occurred*—they never catch silent upstream drops or filter bugs! Pairing **Write-Audit-Publish (WAP)** with numeric control-total reconciliation (`source vs Silver vs Gold` within exact tolerance) blocks bad data from reaching production views.',
          whyOptionsFail: [
            'Verified: automated control-total reconciliation + WAP blocks silent data drops before prod publish.',
            '`> 0` still passes if 40% of rows vanished!',
            'Silent logic bugs exit 0.',
            'Reactive business outage.',
          ],
          interviewerFollowUp:
            'Explain how the **Write-Audit-Publish (WAP)** pattern works cleanly in BigQuery or Apache Iceberg (staging/branch -> dbt audit -> atomic swap/tag)!',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Write-Audit-Publish (WAP) Zero-Bad-Data Exposure',
        scenarioPrompt:
          'Follow-up: How do you implement **Write-Audit-Publish (WAP)** cleanly in BigQuery (or Iceberg) so BI users NEVER query unvalidated daily partitions while dbt/SQL quality assertions run?',
        options: [
          'Write new partition data into a staging/audit table (`orders_staging`) -> run automated data-quality & reconciliation assertions -> only if all pass, atomically swap/promote into prod (`bq cp` / partition exchange / Iceberg branch fast-forward merge, or flip a `live` view pointer!).',
          'Write directly into `prod.orders`, let Looker read it for 10 minutes, and `DELETE` rows afterward if tests fail.',
          'Shut down Looker for 2 hours every morning.',
          'Run quality tests only on 5 synthetic unit-test rows in Git.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Writing straight to prod before running dbt tests creates a window where executives screenshot broken numbers (or ML triggers bad bids!). WAP validates the staged slice first and promotes atomically only on green assertions.',
          whyOptionsFail: [
            'Verified: stage -> audit -> atomic promote (WAP) guarantees dashboards only ever read verified data.',
            'Exposes broken data for 10 minutes and triggers bad automated alerts/ML runs.',
            'Breaks BI availability.',
            'Doesn’t validate real daily production loads.',
          ],
          interviewerFollowUp:
            'Notice how **Apache Iceberg Branches** make WAP almost zero-copy (`spark.wap.branch="audit_20260331"` -> test -> `fast_forward` main)! How does BigQuery achieve zero-copy WAP promotion too?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Micro-Batch Cost Trap in BigQuery',
        scenarioPrompt:
          'A team wants "near-real-time" freshness by triggering a **full-table `dbt run` / BigQuery SQL `MERGE`** over a 20 TB table every **5 minutes** (`288` runs/day!). Monthly query costs explode by 30x! How do you cut cost 95% while keeping 5-minute freshness?',
        options: [
          'Either switch the 5-minute rollup to a **BigQuery Materialized View** (incremental maintenance, near-zero scan on unchanged data!), OR strictly **partition-prune the `MERGE`** to *today’s active 20 GB partition only* rather than scanning 20 TB 288 times/day!',
          'Run the 20 TB `MERGE` every 1 minute instead.',
          'Turn off BigQuery partitioning.',
          'Duplicate the 20 TB table 288 times/day.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Running `288 × 20 TB = 5,760 TB/day` destroys budgets! Pruning `MERGE` strictly to changed partitions (`today` / `_PARTITIONTIME >= last_15m`) or delegating rollups to BigQuery **Materialized Views** processes only newly arrived megabytes per 5-minute tick.',
          whyOptionsFail: [
            'Verified: incremental partition pruning or Materialized Views keeps 5-minute freshness cheap.',
            'Multiplies cost another 5x (`1,440` runs/day)!',
            'Forces full 20 TB scans every run.',
            'Explodes storage cost 288x.',
          ],
          interviewerFollowUp:
            'If 99% of today’s updates are append-only inserts and only 1% are updates, why does `MERGE` on a 500 GB daily partition still scan 500 GB every 5 minutes—and how does a **Lambda/View union** (yesterday’s batch Silver + today’s streaming deltas) eliminate even that 500 GB scan?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Petabyte Metadata Separation for ML/Imagery',
        scenarioPrompt:
          'A computer-vision team trains models on 100M satellite image chips (`500 TB`). Querying "find all cloud-free (`cloud_pct < 5%`) winter images in Karnataka within 50 km of Bangalore" should take `<2 seconds`, NOT scan 500 TB of image pixels! Design the catalog.',
        options: [
          'Extract chip metadata (`chip_id`, `gcs_cog_uri`, `capture_ts`, `cloud_pct`, `footprint GEOGRAPHY`, `s2_cell_id`) into a **partitioned + spatially clustered BigQuery table** (~25 GB total), query BigQuery in `<1s` to return matching `gcs_cog_uri` paths, and stream pixels directly from GCS into PyTorch/TF!',
          'Load all 500 TB of raw PNG/TIFF pixel arrays inside BigQuery `BYTES` columns.',
          'Store `cloud_pct` only inside image filenames and run `gsutil ls` across 100M files.',
          'Download all 500 TB to one VM before filtering.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Decoupling compact spatial/temporal metadata in BigQuery (`25 GB`) from bulk raster objects in GCS (`500 TB`) enables sub-second SQL discovery across 100M scenes before targeted PyTorch/Dataflow GCS reads.',
          whyOptionsFail: [
            'Verified: BigQuery spatial metadata catalog (`25 GB`) + GCS raster storage (`500 TB`) gives sub-second SQL discovery and scalable ML streaming.',
            'Putting 500 TB of pixel blobs inside BigQuery bloats warehouse storage and slows scans.',
            'Filename scanning across 100M GCS objects takes hours and cannot do polygon intersection!',
            'Exceeds VM disk and wastes 99% bandwidth.',
          ],
          interviewerFollowUp:
            'If each satellite GeoTIFF is 4 GB (`20,000 × 20,000` pixels) and PyTorch only wants a small `512 × 512` crop around Bangalore, how does **Cloud Optimized GeoTIFF (COG)** let Python fetch just ~2 MB instead of all 4 GB?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Handling Poison Pill Batch Files (Partial vs File-Level Reject)',
        scenarioPrompt:
          'You ingest 1,000 CSV partner files nightly (100k rows each). File #412 has 3 corrupt malformed rows out of 100k. Should your pipeline reject the **entire file #412**, or load 99,997 clean rows and quarantine the 3 bad rows?',
        options: [
          'Ask/align with the business contract: for **financial/atomic ledger** files (where debit/credit totals must balance 100%), reject the **entire file #412** atomically; for **clickstream/telemetry** feeds, load the 99,997 clean rows and route the 3 bad rows + file/line context to DLQ (capped by a % circuit breaker)!',
          'Always reject the whole 1,000-file run whenever 1 row fails.',
          'Always silently delete bad rows with no DLQ.',
          'Pad missing debit rows with `$0.00` automatically.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Domain semantics dictate granularity! Partial ingestion of an unbalanced accounting ledger corrupts trial balance (`debits != credits`), whereas partial telemetry ingestion with per-row DLQ + % threshold keeps non-financial analytics healthy.',
          whyOptionsFail: [
            'Verified: atomic file-level rejection for financial ledgers vs per-row DLQ + % threshold for telemetry.',
            'Halting 999 healthy partner files over 3 telemetry typos breaks SLAs.',
            'Silent drops violate auditability.',
            'Fabricating accounting entries fails audits.',
          ],
          interviewerFollowUp:
            'If you choose **file-level rejection** for a partner bank file, what automated feedback loop notifies the partner SFTP/API owner immediately with exact line numbers?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Exponential File Growth Lifecycle & Vacuuming',
        scenarioPrompt:
          'Your Dataflow & Spark landing zone accumulates 10 TB/day of transient staging/raw JSON files that are already compacted into BigQuery + Silver Iceberg/Parquet after 24 hours. Nobody set retention rules, and 3 years later GCS costs $250,000/month for untouched raw staging junk! Fix?',
        options: [
          'Attach **GCS Object Lifecycle Management (OLM)** policies on day 1: e.g., delete ephemeral `/temp` staging after 7 days, transition raw Bronze JSON to **Nearline (30d) -> Coldline/Archive (90d)** -> purge after regulatory retention (or use **GCS Autoclass**).',
          'Manually ask interns to run `gsutil rm` on folders every quarter.',
          'Disable GCS billing alerts.',
          'Store temporary staging files inside BigQuery `STRING` columns.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Automated GCS Object Lifecycle policies (deployed via Terraform from Day 1) enforce retention tiers (`temp -> delete 7d`, `bronze -> Coldline/Archive -> expire per compliance`), preventing unbounded petabyte sprawl.',
          whyOptionsFail: [
            'Verified: Terraform-managed GCS Lifecycle rules automate staging deletion and cold archival cleanly.',
            'Manual `gsutil rm` across millions of files is error-prone and dangerous.',
            'Hides costs without stopping them.',
            'More expensive than GCS Standard.',
          ],
          interviewerFollowUp:
            'Careful with GCS Lifecycle rules: if you accidentally enable `Delete after 30 days` on a bucket holding **GCS Coldline** (90-day minimum) or **Archive** (365-day minimum) objects, what billing penalty hits?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'DAG Dependency Sensor Bottlenecks (Reschedule vs Deferrable)',
        scenarioPrompt:
          '150 Airflow DAGs each run a `GCSObjectExistenceSensor` waiting 3 hours overnight for partner uploads using `mode="poke"`. Your Cloud Composer worker pool saturates 100% of worker slots just sleeping inside `while True` loops—starving actual ETL tasks! Fix?',
        options: [
          'Switch sensors to **Deferrable Operators (`deferrable=True`)**—running asynchronously inside the lightweight Airflow Triggerer (`asyncio`) using near-zero worker slots—or at minimum `mode="reschedule"` (or event-driven **Eventarc -> Cloud Composer** trigger instead of polling)!',
          'Keep `mode="poke"` and buy 50 more Airflow worker VMs.',
          'Set `poke_interval = 0.1` seconds.',
          'Remove all sensors and run blind.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`mode="poke"` hogs an entire Airflow worker process slot while sleeping! **Deferrable operators** suspend the task cleanly onto the single `asyncio` Triggerer (handling thousands of concurrent waits on tiny CPU), or **Eventarc** triggers the DAG directly on GCS file arrival with zero polling!',
          whyOptionsFail: [
            'Verified: Deferrable sensors (or Eventarc event triggers) free 100% of sleeping worker slots.',
            'Wastes huge GKE node money just for sleeping `time.sleep()` loops.',
            'Hammers GCS API 10x/sec while still hogging worker slots!',
            'Causes race-condition failures when files arrive late.',
          ],
          interviewerFollowUp:
            'Compare **Eventarc -> Composer API trigger** vs **Airflow Deferrable GCS Sensor** when a DAG needs *both* a daily cron calendar schedule AND an upstream file arrival.',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Idempotent Airflow Task Design (execution_date / logical_date)',
        scenarioPrompt:
          'An Airflow pipeline runs `SELECT ... WHERE event_date = CURRENT_DATE() - 1` inside its SQL query. When the job fails on Saturday and gets manually re-run on Monday morning, it overwrites **Sunday’s** data instead of **Friday’s**! What fundamental Airflow rule was broken?',
        options: [
          'Never use wall-clock `CURRENT_DATE()` inside scheduled ETL SQL! Always parameterize via Airflow’s **`{{ ds }}` (`logical_date` / `data_interval_start`)** so re-running Saturday’s DAG run on Monday deterministically processes Saturday’s exact window!',
          'Airflow should never be re-run after failure.',
          'Always hardcode `"2026-01-01"` inside SQL.',
          'Use `random.choice()` for the date.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Reproducibility and safe backfills require every DAG run to depend strictly on its scheduled `{{ ds }}` / `{{ data_interval_start }}` parameters—never non-deterministic wall-clock `CURRENT_DATE()` or `NOW()`.',
          whyOptionsFail: [
            'Verified: parameterizing queries with `{{ ds }}` makes backfills and delayed retries 100% deterministic.',
            'Retries & backfills are core Airflow features.',
            'Breaks daily automation.',
            'Nonsensical.',
          ],
          interviewerFollowUp:
            'In Airflow 2.2+, what is the subtle difference between **`{{ data_interval_start }}`** and **`{{ data_interval_end }}`** for a daily `@daily` DAG?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Handling Schema Drift Without Dropping Historic Parquet Reads',
        scenarioPrompt:
          'In 2024, `events` Parquet had `user_id INT64`. In 2026, mobile switched to UUIDs (`user_id STRING`). Now `spark.read.parquet("gs://events/*")` or BigQuery External Table crashes with `Parquet column cannot be converted: Expected STRING, Found INT64`! Fix?',
        options: [
          'Never mutate incompatible column types in-place across shared Parquet folders! Either: (1) use **Apache Iceberg / Delta** with explicit schema evolution rules (or add a new column `user_uuid STRING`), OR (2) migrate/cast historical `2024` Parquet partitions once in a backfill so all files share `STRING` (or read with explicit view `UNION ALL` casting `2024` `CAST(user_id AS STRING)`).',
          'Set `mergeSchema=true` on Spark Parquet read—it magically casts incompatible INT64 and STRING together.',
          'Delete all 2024 data.',
          'Turn off column types in Parquet.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`mergeSchema=true` in Spark/Parquet ONLY merges *additive* columns (and widens compatible ints like INT32->INT64), NEVER incompatible `INT64 <-> STRING`! Solving breaking type changes requires writing new column names (`user_uuid`) or backfilling historical partitions / separating versioned folder schemas unified by a SQL view.',
          whyOptionsFail: [
            'Verified: backfill/rewrite conflicting partitions, separate versioned paths behind a casting view, or add a new column—`mergeSchema` cannot merge `INT64` with `STRING`.',
            '`mergeSchema=true` crashes with `Failed to merge incompatible types LongType and StringType`!',
            'Destroys historical analytics.',
            'Parquet enforces strict binary types.',
          ],
          interviewerFollowUp:
            'Why is adding a **new column** (`user_uuid STRING`) + populating `COALESCE(user_uuid, CAST(user_id AS STRING))` in Silver views almost always safer than mutating an existing column’s type?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Throttling Concurrent Sinks Against Rate-Limited Targets',
        scenarioPrompt:
          'A petabyte-scale Spark/Dataflow backfill outputs 10,000 concurrent parallel tasks that call a downstream Cloud SQL / Elasticsearch / Salesforce sink capped at 2,000 writes/sec, knocking the target offline! How do you bound sink concurrency cleanly?',
        options: [
          'Before writing to the rate-limited sink, **reduce parallelism (`coalesce` / `repartition(16)` or Dataflow `num_shards=16`)** AND apply **batching + client-side token-bucket rate limiting** with exponential backoff.',
          'Double Spark executor count to 20,000.',
          'Remove timeouts and retries.',
          'Write 1 row per TCP connection.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Massive distributed engines easily overwhelm operational DBs/REST APIs with connection storms. Sharding down writer parallelism (`repartition(16)` / `num_shards=16`), bulk-batching requests, and enforcing client-side rate limits protects downstream SLAs.',
          whyOptionsFail: [
            'Verified: bounded writer shards + bulk batching + rate limiting protects rate-limited downstream sinks.',
            'Doubles the DDoS load against your own target.',
            'Hangs workers or fails immediately.',
            'Multiplies connection overhead 1,000x.',
          ],
          interviewerFollowUp:
            'Even better: if Salesforce/Elastic goes down for 30 minutes during maintenance, why is staging batch outputs in **GCS / Pub/Sub** before a throttled uploader safer than keeping a giant Spark cluster idling during backoff?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Data Lineage & Root-Cause Blast Radius',
        scenarioPrompt:
          'A critical column `net_margin` in an executive Looker dashboard drops by 18% overnight. Tracing manually across 400 dbt models, 12 Dataflow jobs, and 80 BigQuery views takes engineers 5 hours! What GCP + open metadata architecture pinpoints the upstream culprit in 30 seconds?',
        options: [
          'Enable **Dataplex Data Lineage** (automatically capturing BigQuery SQL + Dataproc/Dataflow/Composer OpenLineage events) paired with **dbt exposures/column-level lineage** and **Great Expectations / Dataplex Data Quality** checks on upstream Bronze/Silver edges.',
          'Grep through 400 `.sql` files manually during every SEV-1.',
          'Add comments inside Looker charts only.',
          'Disable views and copy raw tables manually.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Dataplex Data Lineage ingests automatic OpenLineage graphs from BigQuery, Dataflow, Dataproc, and Composer—letting on-call trace backward from `net_margin` straight to the exact upstream ingestion table/PR that shifted.',
          whyOptionsFail: [
            'Verified: Dataplex Data Lineage + OpenLineage + upstream data-quality gates cut MTTR from hours to seconds.',
            'Slow manual grepping prolongs SEV-1 outages.',
            'Comments quickly go stale and miss pipeline ETL jumps.',
            'Worsens duplication without lineage.',
          ],
          interviewerFollowUp:
            'Why is **column-level lineage** (knowing *which specific SQL expression* transformed `discount_amt` -> `net_margin`) far more valuable during incidents than just table-level lineage?',
        },
      },
    ],
  }),
];
