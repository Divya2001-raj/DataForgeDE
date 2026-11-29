import { MockInterviewRound, MockRoundStep } from '../types/platform';

export interface MockBriefingTerm {
  term: string;
  definition: string;
}

export interface MockRoundBriefing {
  roundNumber: number;
  roundLabel: string;
  interviewerName: string;
  domainTopic: string;
  part1WhatIsTested: {
    sectionDefinition: string;
    explanation: string;
    keyTerms: MockBriefingTerm[];
  };
  part2WorkedExample: {
    sectionDefinition: string;
    title: string;
    inputTrace: string;
    clarificationRule: string;
    finalOutput: string;
  };
  part3HowToDoIt: {
    sectionDefinition: string;
    steps: Array<{
      title: string;
      detail: string;
      definedTerm?: MockBriefingTerm;
    }>;
  };
  part4HowToApproach: {
    sectionDefinition: string;
    chipStrategy: string;
    voiceVsTextTips: string;
    commonTraps: string[];
  };
}

interface DomainBriefingFlavor {
  shortName: string;
  entityKey: string;
  eventSample: string;
  round1Input: string;
  round1Clarification: string;
  round1Output: string;
  round4SqlHint: string;
}

function getDomainFlavor(mock: MockInterviewRound): DomainBriefingFlavor {
  const titleLower = mock.title.toLowerCase();

  if (titleLower.includes('cart attribution') || titleLower.includes('omnichannel retail')) {
    return {
      shortName: 'Omnichannel Retail Real-Time Telemetry & Cart Attribution',
      entityKey: 'cart_id / user_id',
      eventSample: 'web, mobile app, and in-store POS cart adds, removals, and checkouts',
      round1Input:
        'Stream for cart_id="c_842":\n' +
        '1. event_id="e1" | cart_add(sku="A1")    | event_ts=10:01:02 | arrival_ts=10:01:03\n' +
        '2. event_id="e1" | cart_add(sku="A1")    | event_ts=10:01:02 | arrival_ts=10:01:05 (retry duplicate)\n' +
        '3. event_id="e2" | cart_remove(sku="A1") | event_ts=10:01:05 | arrival_ts=10:04:10 (LATE mobile batch)\n' +
        '4. event_id="e3" | checkout(skus=["A1"]) | event_ts=10:01:08 | arrival_ts=10:01:09',
      round1Clarification:
        'Clarifying the attribution window (e.g., 5-min allowed lateness / watermark) and tie-breaker ("dedupe by event_id, order by event_ts ASC, break equal timestamps by remove > add") tells you NOT to drop e2 just because it arrived at 10:04:10, and NOT to double-count e1.',
      round1Output:
        'After deduplicating e1 and sorting by event_ts within the 5-min attribution window:\n' +
        'e1 (add A1 @ 10:01:02) -> e2 (remove A1 @ 10:01:05) -> e3 (checkout @ 10:01:08).\n' +
        'Final attributed cart for sku="A1": REMOVED before checkout (attributed_items=[]), preventing false conversion credit.',
      round4SqlHint: 'QUALIFY ROW_NUMBER() OVER (PARTITION BY event_id ORDER BY arrival_ts ASC) = 1 before 30-min sessionization.',
    };
  }

  if (titleLower.includes('flume') || titleLower.includes('banking') || titleLower.includes('ledger')) {
    return {
      shortName: mock.title.replace(/ — .*$/, ''),
      entityKey: 'account_id / txn_id',
      eventSample: 'legacy Flume/Hadoop ledger postings and real-time Pub/Sub settlement events',
      round1Input:
        'Stream for account_id="acct_409":\n' +
        '1. txn_id="t1" | debit(₹5,000)  | event_ts=14:00:01 | arrival_ts=14:00:02\n' +
        '2. txn_id="t1" | debit(₹5,000)  | event_ts=14:00:01 | arrival_ts=14:00:09 (Flume retry)\n' +
        '3. txn_id="t2" | reversal(₹5k)  | event_ts=14:00:04 | arrival_ts=14:03:20 (LATE branch sync)',
      round1Clarification:
        'Clarifying whether duplicate txn_ids must be suppressed within a 10-minute idempotency window and whether reversals apply by event_ts determines your eviction policy and exact balance.',
      round1Output:
        't1 retry suppressed (deduped in bounded deque/map); late reversal t2 accepted within 5-min watermark.\n' +
        'Net ledger delta for acct_409 = ₹0 (no double-debit, accurate reconciliation).',
      round4SqlHint: 'Aggregate ledger numerators/denominators separately and enforce immutable append-only audit rows.',
    };
  }

  if (titleLower.includes('imagery') || titleLower.includes('satellite') || titleLower.includes('geo')) {
    return {
      shortName: mock.title.replace(/ — .*$/, ''),
      entityKey: 's2_cell_id / tile_id',
      eventSample: 'GeoTIFF/COG ingestion events, tile QC runs, and S2 spatial coverage telemetry',
      round1Input:
        'Stream for s2_cell="89c259c":\n' +
        '1. run_id="r1" | tile_ingest(ok)     | event_ts=09:10:00 | arrival_ts=09:10:02\n' +
        '2. run_id="r1" | tile_ingest(ok)     | event_ts=09:10:00 | arrival_ts=09:10:15 (worker retry)\n' +
        '3. run_id="r2" | qc_flag(cloud_mask) | event_ts=09:10:05 | arrival_ts=09:13:40 (LATE edge worker)',
      round1Clarification:
        'Clarifying allowed lateness for edge imagery workers and bounded state per S2 parent cell ensures you do not drop late QC flags or OOM when one urban metro cell spikes.',
      round1Output:
        'r1 retry dropped via bounded O(1) dedup map; late r2 QC flag updates tile completeness to "cloud_masked".',
      round4SqlHint: 'Compute weighted_completeness = SUM(valid_tiles) / NULLIF(SUM(expected_tiles), 0) inside Materialized Views.',
    };
  }

  if (titleLower.includes('rideshare') || titleLower.includes('gps') || titleLower.includes('logistics')) {
    return {
      shortName: mock.title.replace(/ — .*$/, ''),
      entityKey: 'driver_id / h3_cell',
      eventSample: 'high-frequency vehicle GPS pings, trip state transitions, and geofence alerts',
      round1Input:
        'Stream for h3_cell="886189243ffffff":\n' +
        '1. ping_id="p1" | available | event_ts=18:05:01 | arrival_ts=18:05:02\n' +
        '2. ping_id="p1" | available | event_ts=18:05:01 | arrival_ts=18:05:06 (tunnel reconnect retry)\n' +
        '3. ping_id="p2" | trip_start| event_ts=18:05:04 | arrival_ts=18:06:50 (LATE cellular burst)',
      round1Clarification:
        'Clarifying how long offline mobile buffers stay valid (watermark horizon) and per-driver throttle caps prevents surge counts from inflating on reconnect storms.',
      round1Output:
        'p1 counted once; late p2 updates driver state to on-trip at 18:05:04 without double-counting supply.',
      round4SqlHint: 'Salt hot H3 metro cells before window joins and guard session gaps with LAG(event_ts).',
    };
  }

  if (titleLower.includes('ads') || titleLower.includes('clickstream') || titleLower.includes('fraud')) {
    return {
      shortName: mock.title.replace(/ — .*$/, ''),
      entityKey: 'campaign_id / impression_id',
      eventSample: 'high-QPS ad impressions, clicks, and mobile conversion callbacks',
      round1Input:
        'Stream for user_id="u_912":\n' +
        '1. event_id="ev1" | impression | event_ts=12:00:01 | arrival_ts=12:00:02\n' +
        '2. event_id="ev1" | impression | event_ts=12:00:01 | arrival_ts=12:00:04 (SDK retry)\n' +
        '3. event_id="ev2" | click      | event_ts=12:00:05 | arrival_ts=12:02:30 (LATE mobile batch)',
      round1Clarification:
        'Clarifying the click-attribution lookback window, watermark lateness, and per-key throttle rules prevents bots or SDK retries from skewing billing metrics.',
      round1Output:
        'ev1 billed once; late ev2 click links cleanly to ev1 impression within the attribution window.',
      round4SqlHint: 'Dedupe impression_id before joining clicks inside the attribution window using RANGE BETWEEN.',
    };
  }

  return {
    shortName: mock.title.replace(/ — .*$/, ''),
    entityKey: 'entity_id / partition_key',
    eventSample: mock.questionPrompt.slice(0, 140),
    round1Input:
      'Stream for key="k_104":\n' +
      '1. event_id="e1" | action_start | event_ts=10:01:02 | arrival_ts=10:01:03\n' +
      '2. event_id="e1" | action_start | event_ts=10:01:02 | arrival_ts=10:01:06 (retry duplicate)\n' +
      '3. event_id="e2" | action_end   | event_ts=10:01:05 | arrival_ts=10:04:10 (LATE out-of-order event)',
    round1Clarification:
      'Clarifying the allowed lateness window, memory cap per active key, and equal-timestamp tie-breaker dictates both your eviction data structure and final state.',
    round1Output:
      'Duplicate e1 suppressed; late e2 folded in chronological event_ts order before closing the window.',
    round4SqlHint: 'Declare the exact fact grain first, dedupe via QUALIFY ROW_NUMBER(), then aggregate safely.',
  };
}

export function buildMockRoundBriefing(
  mock: MockInterviewRound,
  roundStep: MockRoundStep
): MockRoundBriefing {
  const domain = getDomainFlavor(mock);
  const roundNum = roundStep.roundNumber;
  const interviewer = roundStep.interviewer.name;
  const shortInterviewer = interviewer.split(' ')[0];

  if (roundNum === 1) {
    return {
      roundNumber: 1,
      roundLabel: roundStep.roundLabel,
      interviewerName: interviewer,
      domainTopic: domain.shortName,
      part1WhatIsTested: {
        sectionDefinition:
          'Defines the core goal of this interview round and explains every key engineering term in plain English before you write code or respond.',
        explanation: `This round tests **${domain.shortName}** — specifically how cleanly you design an in-memory streaming deduplicator and throttle filter in Python for ${domain.eventSample}. ${interviewer} checks both **General Cognitive Ability (GCA)** (how you clarify ambiguous constraints before coding) and Python algorithmic rigor (amortized O(1) operations with bounded memory).`,
        keyTerms: [
          {
            term: 'GCA (General Cognitive Ability)',
            definition:
              'How Google grades structured problem solving: clarifying constraints, edge cases, scale, and trade-offs BEFORE jumping into implementation.',
          },
          {
            term: 'Attribution Window',
            definition:
              'The bounded time span (e.g., 5 minutes or 30 minutes) during which related events for a key are held together to compute the true final outcome.',
          },
          {
            term: 'Out-of-Order / Late Events',
            definition:
              'Events that occur earlier in real user time (event_ts) but arrive later at your pipeline (arrival_ts) due to mobile retries, offline buffers, or network lag.',
          },
          {
            term: 'Idempotency / Deduplication',
            definition:
              'Ensuring that processing a retried event with the same event_id more than once produces the exact same final state as processing it once.',
          },
        ],
      },
      part2WorkedExample: {
        sectionDefinition:
          'Shows a small, concrete event trace step by step so you can verify how timestamps, duplicates, and late arrivals behave before writing logic.',
        title: `Concrete Trace (${domain.entityKey})`,
        inputTrace: domain.round1Input,
        clarificationRule: domain.round1Clarification,
        finalOutput: domain.round1Output,
      },
      part3HowToDoIt: {
        sectionDefinition:
          'Provides a clear 4-step sequence to structure your thinking, unlock the shared pad, and implement a production-safe solution cleanly.',
        steps: [
          {
            title: 'Ask 2–3 High-Signal Clarifying Questions (GCA Gate)',
            detail:
              'Before coding, ask about monotonic vs. out-of-order timestamps, memory ceilings per key, and equal-timestamp tie-breakers using the Step 1 box below.',
            definedTerm: {
              term: 'Watermark',
              definition:
                'A moving event-time threshold stating "we expect no more events older than T"; events within allowed lateness update state, while too-late events route to a DLQ.',
            },
          },
          {
            title: 'State Baseline vs. Scalable Approach + Big-O Bounds',
            detail:
              'Briefly contrast scanning a full list O(N) per event against a bounded sliding window using collections.deque + a hash map/set for amortized O(1) eviction.',
            definedTerm: {
              term: 'Amortized O(1)',
              definition:
                'Each event enters and leaves the deque at most once, so average work per incoming event stays constant even if occasional cleanup pops multiple expired items.',
            },
          },
          {
            title: 'Handle Late Arrivals, Duplicates & Memory Eviction',
            detail:
              'Evict expired entries older than (watermark - window_size) so millions of keys do not trigger Out-Of-Memory (OOM), and dedupe by event_id before throttling.',
          },
          {
            title: 'Unlock the Shared Pad & Walk Through Edge Cases',
            detail:
              `Submit Step 1 to unlock the editor, write clean Python inside Solution.solve, and trace empty streams, clock skew, and burst spikes with ${shortInterviewer}.`,
          },
        ],
      },
      part4HowToApproach: {
        sectionDefinition:
          'Covers practical interview strategy, how to customize the GCA clarification chips below, Text vs. Live Voice pacing, and avoidable traps.',
        chipStrategy: `Click 2–3 chips below (such as "${roundStep.clarifyingPrompts[0]}" or "${roundStep.clarifyingPrompts[1]}"), then add one domain constraint of your own — e.g., asking how ${domain.entityKey} skew behaves during peak bursts.`,
        voiceVsTextTips:
          'In Text Mode, keep clarifications concise (3 numbered bullets) or use Dictate to transcribe terms like Dataflow, Watermark, and BigQuery cleanly. In Live Voice Mode, state your assumption aloud and pause 1–2 seconds so the interviewer can confirm or throw a curveball.',
        commonTraps: [
          `Unbounded state per ${domain.entityKey}: never store all historical events forever without TTL or watermark eviction.`,
          'Dropping late events silently: sorting or pruning by arrival_ts instead of event_ts corrupts cart/session state.',
          'Double-counting SDK/network retries: always check event_id idempotency before incrementing throttle counters.',
          'Coding silently before clearing Step 1: jumping straight into Python without stating Big-O and edge assumptions loses GCA points.',
        ],
      },
    };
  }

  if (roundNum === 2) {
    return {
      roundNumber: 2,
      roundLabel: roundStep.roundLabel,
      interviewerName: interviewer,
      domainTopic: domain.shortName,
      part1WhatIsTested: {
        sectionDefinition:
          'Defines the core goal of this interview round and explains every key engineering term in plain English before you respond.',
        explanation: `This Phone Screen tests **${domain.shortName}** troubleshooting, cost/latency FinOps, and stakeholder consulting judgment. ${interviewer} evaluates how systematically you diagnose multi-hour SLA misses and runaway BigQuery/Spark bills without guessing.`,
        keyTerms: [
          {
            term: 'GCA (General Cognitive Ability)',
            definition:
              'Structured diagnosis: narrowing down bottlenecks from symptoms (SLAs, slot cost) to storage, shuffle, or query anti-patterns.',
          },
          {
            term: 'Partition Pruning',
            definition:
              'Skipping irrelevant date/time storage partitions at scan time; wrapping a partition column in a function like DATE(ts) breaks pruning and forces full-table scans.',
          },
          {
            term: 'Shuffle Skew (Straggler Task)',
            definition:
              'When one hot join/group key sends 90% of rows to a single Spark or BigQuery worker while 199 other workers sit idle.',
          },
          {
            term: 'Dual-Write vs. Shadow-Run',
            definition:
              'Dual-write emits live records to legacy and cloud simultaneously; Shadow-run replays production traffic into the new pipeline offline to prove 99.99% parity safely.',
          },
        ],
      },
      part2WorkedExample: {
        sectionDefinition:
          'Shows a small, concrete diagnostic scenario step by step so you can verify how metrics guide your root-cause decision.',
        title: 'Concrete Cost & SLA Triage Example',
        inputTrace:
          'Symptom: Nightly BigQuery + Spark pipeline takes 3.5 hours ($40k/mo).\n' +
          '1. INFORMATION_SCHEMA.JOBS shows 18 TB scanned per run on a 20 TB table.\n' +
          '2. Query uses WHERE DATE(event_ts) = "2026-11-28" and joins a 15 MB dim table via Shuffle Join.',
        clarificationRule:
          'Clarifying billing mode (Editions Autoscaling vs. On-Demand per TB) and freshness SLA reveals that wrapping event_ts in DATE() broke partition pruning and prevented Broadcast Join optimization.',
        finalOutput:
          'Fix: Rewrite predicate to sargable event_ts >= "2026-11-28" AND event_ts < "2026-11-29", cluster by key columns, and broadcast the 15 MB lookup.\n' +
          'Result: Scan drops from 18 TB -> 120 GB and runtime drops from 3.5h -> 12 min.',
      },
      part3HowToDoIt: {
        sectionDefinition:
          'Provides a clear 4-step sequence to structure your diagnostic playbook or stakeholder discovery cleanly.',
        steps: [
          {
            title: 'Clarify Billing Model, Freshness SLA & Bottleneck Scope',
            detail:
              'Check whether cost comes from per-TB scans vs. slot saturation, and whether business stakeholders truly need 5-second streaming or 15-minute micro-batch.',
            definedTerm: {
              term: 'BigQuery Editions Autoscaling',
              definition:
                'Slot-based compute billing that scales capacity up/down in 100-slot increments rather than charging strictly per terabyte scanned.',
            },
          },
          {
            title: 'Triage Telemetry Before Proposing Rewrites',
            detail:
              'Inspect INFORMATION_SCHEMA.JOBS_BY_PROJECT, slot contention, and Spark stage skew metrics to separate I/O scan issues from CPU/shuffle skew.',
          },
          {
            title: 'Propose High-ROI Storage & Compute Fixes',
            detail:
              'Apply sargable partitioning + 4-column clustering, salted or broadcast joins, and BigQuery Materialized Views + BI Engine for sub-second dashboards.',
          },
          {
            title: 'Quantify Parity Validation & Rollback Safety',
            detail:
              'Explain how Data Validation Tool (DVT) checks row counts, aggregates, and checksums before decommissioning legacy pipelines.',
          },
        ],
      },
      part4HowToApproach: {
        sectionDefinition:
          'Covers practical consulting and troubleshooting strategy plus common pitfalls that weaken senior-level answers.',
        chipStrategy: `Combine 2 chips below (for instance, "${roundStep.clarifyingPrompts[0]}") with a stakeholder question asking who consumes the output dashboards and what SLA breach triggers pager alerts.`,
        voiceVsTextTips:
          'In Text Mode, structure answers as "1. Diagnose -> 2. Root Cause -> 3. Fix -> 4. Guardrail". In Live Voice Mode, narrate top-down from telemetry so the interviewer hears methodical triage rather than a random list of GCP buzzwords.',
        commonTraps: [
          'Throwing more slots or bigger Spark clusters at non-sargable queries without fixing partition pruning first.',
          'Recommending expensive 24/7 streaming when a client VP really only checks an hourly or daily SLA dashboard.',
          'Skipping rollback and parity validation metrics when proposing a cloud migration cutover.',
        ],
      },
    };
  }

  if (roundNum === 3) {
    return {
      roundNumber: 3,
      roundLabel: roundStep.roundLabel,
      interviewerName: interviewer,
      domainTopic: domain.shortName,
      part1WhatIsTested: {
        sectionDefinition:
          'Defines the core goal of this Python & DSA round and explains every algorithmic term in plain language before you code.',
        explanation: `This Python & DSA round tests external K-way merging and bounded-memory Top-K heavy-hitter tracking for **${domain.shortName}**. ${interviewer} checks whether you can stream across thousands of sorted partitions using O(K) memory instead of loading terabytes into RAM.`,
        keyTerms: [
          {
            term: 'External K-Way Merge',
            definition:
              'Combining K individually sorted partition iterators into one globally sorted stream by keeping only 1 active head element per partition in a Min-Heap.',
          },
          {
            term: 'Min-Heap (heapq)',
            definition:
              'A binary tree structure where the smallest timestamp/key is always at index 0, giving O(log K) push/pop instead of re-sorting K items every step.',
          },
          {
            term: 'Python Generator (yield)',
            definition:
              'A lazy iterator that yields one record at a time without materializing the entire merged list in memory.',
          },
          {
            term: 'Count-Min Sketch / Space-Saving',
            definition:
              'Fixed-memory probabilistic summaries used when exact Top-K over hundreds of millions of distinct keys would exceed worker RAM.',
          },
        ],
      },
      part2WorkedExample: {
        sectionDefinition:
          'Walks through a tiny 3-partition merge and heavy-hitter example so you can verify heap ordering and tie-breaking before coding.',
        title: 'Concrete 3-Partition K-Way Merge Trace',
        inputTrace:
          'Sorted Partitions:\n' +
          'P0: [(ts=10, key="k2"), (ts=30, key="k1")]\n' +
          'P1: [(ts=10, key="k1"), (ts=25, key="k2")]\n' +
          'P2: [] (empty partition!) + P3: [(ts=15, key="k2")]',
        clarificationRule:
          'Clarifying empty-partition handling and tie-breakers (e.g., (ts, partition_id, item) tuple in heapq) avoids TypeError on dict comparisons and guarantees deterministic output.',
        finalOutput:
          'Heap pops in order: (10, P0, "k2") -> (10, P1, "k1") -> (15, P3, "k2") -> (25, P1, "k2") -> (30, P0, "k1").\n' +
          'Top-1 Heavy Hitter = "k2" (count=3) using only O(K) heap entries.',
      },
      part3HowToDoIt: {
        sectionDefinition:
          'Outlines a 4-step coding flow so you nail constraints, complexity, and Python edge cases cleanly.',
        steps: [
          {
            title: 'Clarify Partition Count K, Cardinality & Accuracy',
            detail:
              'Ask if K > 10,000 (small-file problem), how ties break, and whether Top-K requires exact counts or approximate bounded sketches.',
          },
          {
            title: 'Initialize Min-Heap Safely with Non-Empty Iterators',
            detail:
              'Push (first_item.ts, part_idx, iterator) only for partitions where next(it, None) is not None so empty GCS shards never crash.',
            definedTerm: {
              term: 'Tuple Tie-Breaker (ts, part_idx, payload)',
              definition:
                'Putting part_idx before payload prevents Python heapq from trying to compare unorderable dictionaries when two partitions share the same timestamp.',
            },
          },
          {
            title: 'Stream & Update Heavy-Hitter Structure in O(N log K)',
            detail:
              'Pop the smallest element, advance its iterator with next(it, None), push back if non-empty, and update either a bounded Counter or Space-Saving map.',
          },
          {
            title: 'Trace Edge Cases & Parallel Scaling',
            detail:
              'Verify 0 partitions, all-empty partitions, duplicate records, and how a 2-level merge tree scales across Dataflow workers.',
          },
        ],
      },
      part4HowToApproach: {
        sectionDefinition:
          'Highlights practical chip choices, communication habits, and common Python heapq bugs to avoid.',
        chipStrategy: `Use the suggested chips ("${roundStep.clarifyingPrompts[0]}", "${roundStep.clarifyingPrompts[2]}") to lock down memory bounds before choosing exact dict vs. Space-Saving / Count-Min Sketch.`,
        voiceVsTextTips:
          'State "Time O(N log K), Space O(K + M)" right after unlocking the pad. In Text Mode, write clean helper signatures first; in Live Voice Mode, explain why lazy iterators matter for GCS files.',
        commonTraps: [
          'Loading all partition lists via .extend() and calling sorted() — O(N) RAM triggers immediate OOM on large shards.',
          'Forgetting partition_id tie-breaker in heapq tuples, causing TypeError: "<" not supported between instances of dict.',
          'Not skipping empty partitions during initial heap seeding.',
        ],
      },
    };
  }

  if (roundNum === 4) {
    return {
      roundNumber: 4,
      roundLabel: roundStep.roundLabel,
      interviewerName: interviewer,
      domainTopic: domain.shortName,
      part1WhatIsTested: {
        sectionDefinition:
          'Defines what this SQL & Dimensional Modeling round evaluates and explains every warehousing term in plain language.',
        explanation: `This round tests analytical SQL, **${domain.shortName}** star-schema design, and Looker/BigQuery Materialized View modeling. ${interviewer} verifies that you protect fact grain, deduplicate retries, model SCD Type 2 history, and keep dashboard ratios mathematically accurate.`,
        keyTerms: [
          {
            term: 'Fact Table Grain',
            definition:
              'The exact unit represented by one row (e.g., one deduplicated checkout event or one hourly tile batch); mixing grains causes silent fan-out double counting.',
          },
          {
            term: 'Sessionization (Gap-and-Island)',
            definition:
              'Grouping events per user/entity into sessions by checking if TIMESTAMP_DIFF(event_ts, LAG(event_ts), MINUTE) > 30 and taking a cumulative SUM of session-start flags.',
          },
          {
            term: 'SCD Type 2',
            definition:
              'Slowly Changing Dimension Type 2 preserves full historical changes using surrogate keys and [effective_from, effective_to) validity intervals.',
          },
          {
            term: 'Additive Numerator / Denominator',
            definition:
              'Storing raw SUM(success_count) and SUM(total_count) in pre-aggregated tables/MVs instead of pre-averaging percentages, because an average of averages is wrong.',
          },
        ],
      },
      part2WorkedExample: {
        sectionDefinition:
          'Shows a tiny raw-to-modeled SQL trace so you can verify deduplication, windowing, and ratio math before writing queries.',
        title: 'Concrete Deduplication & Additive Ratio Trace',
        inputTrace:
          'Rows for user_id="u1":\n' +
          '10:00:00 (event_id="a1", ok=1) | 10:00:02 (event_id="a1" dup) | 10:12:00 (event_id="a2", ok=0) | 11:05:00 (event_id="a3", ok=1)',
        clarificationRule: domain.round4SqlHint,
        finalOutput:
          'Deduplicated: 3 rows -> Gap >30m between 10:12 and 11:05 yields Session 1 (a1, a2) and Session 2 (a3).\n' +
          'Store numerator=2, denominator=3 so Looker computes 2/3 = 66.7% accurately at any rollup.',
      },
      part3HowToDoIt: {
        sectionDefinition:
          'Gives you a 4-step workflow covering clarification, SQL execution, dimensional DDL, and Looker BI optimization.',
        steps: [
          {
            title: 'Declare Fact Grain & Ratio Rules Up Front',
            detail:
              'Clarify 1 row per event vs. hourly bucket, SCD Type 2 vs. Type 1 attributes, and additive numerator/denominator metrics.',
          },
          {
            title: 'Write Clean Multi-CTE SQL (Dedupe -> Sessionize -> Aggregate)',
            detail:
              'Use QUALIFY or a dedup CTE first, then LAG() + cumulative SUM() for 30-min sessions; remember you can test live queries in the Run SQL (sql.js) button once unlocked!',
          },
          {
            title: 'Define Kimball Star Schema & Surrogate Keys',
            detail:
              'Pair partition-clustered fact tables with SCD2 dimensions using [effective_from, effective_to) and is_current flags.',
          },
          {
            title: 'Align BigQuery Materialized Views & Looker BI Engine',
            detail:
              'Note incremental MV constraints (no non-deterministic functions or outer joins that break incremental refresh) and BI Engine RAM caching.',
          },
        ],
      },
      part4HowToApproach: {
        sectionDefinition:
          'Explains how to unlock the SQL editor quickly and avoid classic BigQuery/SQL modeling bugs.',
        chipStrategy: `Use the 3 suggested chips below ("${roundStep.clarifyingPrompts[0]}", "${roundStep.clarifyingPrompts[1]}") to show ${shortInterviewer} you immediately protect fact grain and additive metrics.`,
        voiceVsTextTips:
          'Once you unlock the pad, write readable CTEs with explicit column lists instead of SELECT *. Note: sql.js uses SQLite syntax in the browser sandbox, so mention BigQuery-specific QUALIFY/STRUCT nuances if writing BigQuery SQL.',
        commonTraps: [
          'Averaging pre-computed percentages across buckets (Simpson-style distortion) instead of dividing summed numerators by summed denominators.',
          'Joining a fact table to an SCD Type 2 dimension without an event_ts BETWEEN effective_from AND effective_to predicate, creating fan-out duplicates.',
          'Writing SQL before declaring the exact fact table grain.',
        ],
      },
    };
  }

  if (roundNum === 5) {
    return {
      roundNumber: 5,
      roundLabel: roundStep.roundLabel,
      interviewerName: interviewer,
      domainTopic: domain.shortName,
      part1WhatIsTested: {
        sectionDefinition:
          'Defines what this System & Geospatial Design round evaluates and defines core distributed streaming and migration terms in plain language.',
        explanation: `This round tests end-to-end Google Cloud architecture for **${domain.shortName}**. ${interviewer} expects capacity math (QPS, TB/day), streaming correctness under watermarks and spatial skew, Dead-Letter Queue (DLQ) replay, and safe cutover/rollback engineering.`,
        keyTerms: [
          {
            term: 'S2 / H3 Spatial Salting',
            definition:
              'Splitting geographic hot zones (like dense metro tiles or stores) across randomized salt suffixes so Bigtable/Dataflow writes do not bottleneck on one hot tablet.',
          },
          {
            term: 'Dead-Letter Queue (DLQ)',
            definition:
              'A durable side topic/bucket where malformed or schema-violating messages land safely so the main streaming pipeline never stalls or loses data.',
          },
          {
            term: 'BigQuery Storage Write API',
            definition:
              'High-throughput gRPC streaming sink supporting exactly-once semantics and much lower cost than legacy tabledata.insertAll.',
          },
          {
            term: 'Authorized View Cutover',
            definition:
              'Exposing a stable logical BigQuery view to downstream BI consumers so engineering can flip or roll back underlying physical tables in seconds with zero downtime.',
          },
        ],
      },
      part2WorkedExample: {
        sectionDefinition:
          'Shows a concrete end-to-end capacity & failure-recovery example so you can ground your architecture diagram in real numbers.',
        title: 'Concrete Capacity & Hot-Key Recovery Trace',
        inputTrace:
          'Load: 10M events/day avg (~115 QPS avg, 10x burst = 1,150 QPS peak @ 2 KB/event = 2.3 MB/s peak) OR 10 TB/day migration (~115 MB/s sustained).\n' +
          'Incident: One metro S2 cell draws 40% of burst writes while 2% of events fail schema validation.',
        clarificationRule:
          'Clarifying peak burst QPS, RPO/RTO targets, and parity thresholds determines Pub/Sub retention, Dataflow autoscaling bounds, and DLQ replay SLA.',
        finalOutput:
          'Topology: Producers -> Pub/Sub (7d replay) -> Dataflow (2-min watermark + S2/salt sharding + Schema Contract DLQ) -> BigQuery Storage Write API (Bronze/Silver/Gold) + Bigtable low-latency cache -> Looker BI Engine.',
      },
      part3HowToDoIt: {
        sectionDefinition:
          'Provides a 4-step architectural blueprint so you cover scale math, hot path, storage, and resilience cleanly.',
        steps: [
          {
            title: 'Nail Scale Numbers & RPO/RTO Constraints First',
            detail:
              'Calculate avg/peak QPS, daily/yearly GB/TB/PB storage, and ask what parity threshold (e.g. 99.99% DVT match) gates cutover.',
            definedTerm: {
              term: 'RPO vs. RTO',
              definition:
                'Recovery Point Objective (max tolerable data loss, e.g. 0 events) vs. Recovery Time Objective (max time to restore or roll back, e.g. <15 min).',
            },
          },
          {
            title: 'Draw Ingestion -> Processing -> Storage Flow in Scratchpad',
            detail:
              'Sketch clear boxes and arrows in ASCII or structured sections: Ingestion (Pub/Sub) -> Transform (Dataflow) -> Serving (BigQuery / Bigtable / Looker).',
          },
          {
            title: 'Address Spatial Skew, Watermarks & Schema Contracts',
            detail:
              'Explain S2/H3 composite keys with salt, late-event watermark + side-output DLQ, and idempotent MERGE or Storage Write exactly-once.',
          },
          {
            title: 'Design Day-2 FinOps, Monitoring & Instant Rollback',
            detail:
              'Include Cloud Monitoring lag alerts, Editions slot autoscaling, low-CO2 GCP region choices, and Authorized View rollback switches.',
          },
        ],
      },
      part4HowToApproach: {
        sectionDefinition:
          'Offers practical strategy for clarifying ambiguous system requirements and avoiding classic architecture blind spots.',
        chipStrategy: `Ask all three capacity/cutover chips ("${roundStep.clarifyingPrompts[0]}", "${roundStep.clarifyingPrompts[1]}") right away — system design scores drop fastest when candidates guess scale silently.`,
        voiceVsTextTips:
          'Anchor your explanation with concrete numbers ("At 10 TB/day, that is ~115 MB/s..."). In Live Voice Mode, sketch headings into the Shared Pad while talking so the interviewer tracks every layer visually.',
        commonTraps: [
          'Drawing boxes without capacity math (QPS, payload bytes, daily TB, BigQuery slot/storage estimates).',
          'Using raw geospatial cell IDs as Bigtable row keys without salting or hierarchical bucketing, causing hot-tablet throttling.',
          'Ignoring poisoned-pill messages, schema drift, or how you replay a DLQ safely after a bug fix.',
        ],
      },
    };
  }

  // Round 6: GenAI Ops & Googleyness Bar-Raiser
  return {
    roundNumber: 6,
    roundLabel: roundStep.roundLabel,
    interviewerName: interviewer,
    domainTopic: domain.shortName,
    part1WhatIsTested: {
      sectionDefinition:
        'Defines the dual focus of Round 6 (Production GenAI/RAG Data Engineering + Googleyness/Leadership) and defines every key term clearly.',
      explanation: `This final bar-raiser round pairs **GenAI Data Ops** (building safe, grounded RAG pipelines for **${domain.shortName}**) with **Googleyness & Consulting Leadership** (navigating ambiguous executive requests and pushing back constructively with data).`,
      keyTerms: [
        {
          term: 'ACL Pre-Filtering',
          definition:
            'Enforcing user/tenant IAM permissions BEFORE or DURING vector retrieval so unauthorized rows or documents never enter the LLM prompt context.',
        },
        {
          term: 'RAGAS Eval Gates',
          definition:
            'Automated CI quality checks measuring Retrieval Context Precision, Faithfulness (zero hallucination), and Answer Relevance before deploying prompt or chunking changes.',
        },
        {
          term: 'Semantic Drift / Grounding',
          definition:
            'Anchoring Text-to-SQL or GenAI answers to governed LookML/BigQuery metric definitions so the AI never invents conflicting KPI formulas.',
        },
        {
          term: 'STAR+L / CARL Framework',
          definition:
            'Structuring behavioral stories around Situation/Context, Action you personally led, measurable Result metrics, and Reflection/Learning.',
          },
      ],
    },
    part2WorkedExample: {
      sectionDefinition:
        'Provides a side-by-side GenAI guardrail + consulting stakeholder pushback example to calibrate your bar-raiser depth.',
      title: 'Concrete RAG Guardrail + Executive Alignment Example',
      inputTrace:
        'Part A Risk: Analyst asks RAG bot for "Q4 margin by region" across multi-tenant docs.\n' +
        'Part B Stakeholder: VP demands "skip 14-day shadow validation and go real-time everywhere by Friday."',
      clarificationRule:
        'Clarifying who owns IAM/ACL source-of-truth and what business risk the VP faces (e.g., quarter-end reporting deadline) lets you design a safe middle path.',
      finalOutput:
        'Part A: Query Vertex Vector Search with metadata filter tenant_id IN (user_acls) + LookML semantic layer + RAGAS CI >0.88 faithfulness gate.\n' +
        'Part B: Propose Wave-1 automated DVT reconciliation on top-3 critical KPIs + Authorized View rollback, saving budget while hitting the VP deadline safely.',
    },
    part3HowToDoIt: {
      sectionDefinition:
        'Gives a crisp 4-step structure covering both the technical GenAI architecture and the behavioral leadership story.',
      steps: [
        {
          title: 'Clarify ACL Truth, Evaluation Bars & Stakeholder Goals',
          detail:
            'Ask where document/row permissions live, what hallucination tolerance exists, and what political/timeline constraint drives the client sponsor.',
        },
        {
          title: 'Design Incremental Grounded RAG Ingestion (Part A)',
          detail:
            'Outline change-driven chunking -> embeddings -> Vertex Vector Search with mandatory metadata ACL pre-filters and LookML/BigQuery grounding.',
        },
        {
          title: 'Add Offline CI Eval Gates & Prompt-Injection Defense (Part A)',
          detail:
            'Enforce parameterized SQL / read-only service accounts, RAGAS golden-dataset regression tests in CI, and citation verification.',
          definedTerm: {
            term: 'Golden Dataset',
            definition:
              'A curated set of real production queries + human-verified ground-truth answers used to catch quality regressions automatically.',
          },
        },
        {
          title: 'Deliver a Metric-Backed STAR+L Story (Part B)',
          detail:
            'Use "I" (not just "we"), explain how you listened to the sponsor first, presented risk-tiered options, and cite exact latency, cost, or reliability impact + what you learned.',
        },
      ],
    },
    part4HowToApproach: {
      sectionDefinition:
        'Guides how to combine the technical & behavioral clarification chips and avoid common bar-raiser pitfalls.',
      chipStrategy: `Pick at least one Part A chip ("${roundStep.clarifyingPrompts[0]}") AND one Part B behavioral chip ("${roundStep.clarifyingPrompts[2]}") so ${shortInterviewer} sees you cover both halves intentionally.`,
      voiceVsTextTips:
        'In Live Voice Mode, keep your behavioral answer under 2.5 minutes with crisp headline -> context -> your action -> metric impact -> reflection. In Text Mode, put Part A bullets first and Part B STAR+L headings below in the Shared Pad.',
      commonTraps: [
        'Filtering unauthorized documents AFTER the LLM generates text instead of pre-filtering vector retrieval by ACLs.',
        'Saying "we decided" in behavioral stories instead of owning what YOU specifically analyzed, proposed, and drove.',
        'Sounding defensive when pushing back on an executive — always validate their business goal first, then offer risk-tiered options.',
      ],
    },
  };
}
