import { McqSet } from '../../types/platform';
import { buildMcqSet } from './helpers';

export const CONCEPTS_SETS_5_6: McqSet[] = [
  buildMcqSet({
    id: 'mcq-concepts-05',
    setNumber: 52,
    trackId: 'concepts',
    trackSetIndex: 5,
    title: '5. Orchestration, Reliability & DataOps',
    focusSummary:
      'Idempotent DAGs & backfills, Write-Audit-Publish, data quality checks, table/column lineage, reconciliation, Airflow scheduling hygiene, and FinOps compute/scan optimization.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition:
          'What this section is for: Covers the operational backbone of production data platforms—deterministic orchestration, zero-corrupt backfills, data quality gates, lineage, and FinOps cost governance.',
        explanation:
          'Building a pipeline that works once is easy; operating **500 interconnected DAGs** cleanly during backfills, upstream outages, and schema changes is what makes a senior Data Engineer. Reliable DataOps rests on **idempotent logical-date parameterization** (`{{ ds }}`), **Write-Audit-Publish (WAP)** staging gates, **automated data quality & reconciliation checks**, **column-level lineage** for blast-radius analysis, and **FinOps controls** (partition pruning, incremental models, materialized views, and auto-suspend sizing).',
        keyTerms: [
          {
            term: 'Idempotent DAG & Logical Date (`ds` / `data_interval_start`)',
            definition:
              'Passing the deterministic scheduled interval (`{{ ds }}`) rather than wall-clock `CURRENT_DATE()`/`datetime.now()`, plus atomic partition overwrite—so backfilling or retrying any past date yields the exact same output.',
          },
          {
            term: 'Write-Audit-Publish (WAP)',
            definition:
              'Writing pipeline output to an isolated staging table/branch (**Write**), running automated DQ assertions (**Audit**), and atomically swapping/merging into production (**Publish**) only if every gate passes.',
          },
          {
            term: 'Column-Level Lineage (OpenLineage / dbt)',
            definition:
              'Tracing exact upstream-to-downstream dependencies down to individual columns (`raw.amount_cents -> silver.amount_usd -> gold.arr`) so schema deprecations and incident blast radius are known before merging PRs.',
          },
          {
            term: 'DataOps FinOps Controls',
            definition:
              'Engineering guardrails preventing runaway scan/compute spend: `require_partition_filter`, `dbt` incremental models, Materialized Views for high-QPS BI, Snowflake warehouse auto-suspend, and storage snapshot TTLs.',
          },
        ],
      },
      workedExample: {
        sectionDefinition:
          'What this section is for: Shows how WAP + `ds` parameterization + FinOps incremental builds protect production during a 30-day backfill.',
        title: 'Safe 30-Day Backfill With Zero Bad-Data Exposure',
        input:
          'Upstream Stripe fixed a currency conversion bug covering `2026-03-01 .. 2026-03-30`. You need to backfill 30 daily DAG runs into a 20 TB Gold `fact_revenue` table without exposing partial totals or rescanning 20 TB 30 times.',
        transformation:
          '1) Each DAG run uses `{{ ds }}` (not `CURRENT_DATE()`) and reads ONLY that day’s partition (`require_partition_filter`).\n2) **WAP**: Task writes to `stg_revenue_{{ ds_nodash }}` (or LakeFS/Nessie branch), checks `COUNT(*) > 0`, `pk_unique`, and `SUM(usd) >= 95% of 7d avg`.\n3) Only upon pass does it atomically overwrite partition `fact_revenue$YYYYMMDD`!',
        output:
          '30 days backfilled safely in parallel (~4 minutes total), zero BI downtime, zero broken metrics, minimal scan cost.',
      },
      howToDoIt: {
        sectionDefinition:
          'What this section is for: Gives an actionable DataOps engineering playbook for orchestration, QA, lineage, and FinOps.',
        steps: [
          {
            stepTitle: 'Step 1: Parameterize Everything by `data_interval_start` & Make Writes Atomic',
            detail:
              'Ban `CURRENT_DATE()`/`datetime.now()` inside pipeline SQL/Python. Target explicit partitions (`DELETE+INSERT` inside transaction, `WRITE_TRUNCATE` on `$YYYYMMDD`, or `replaceWhere`) and set `max_active_runs=1` when runs depend cumulatively on prior days.',
          },
          {
            stepTitle: 'Step 2: Gate Publishes With Write-Audit-Publish (WAP) & Circuit Breakers',
            detail:
              'Check PK uniqueness, `NOT NULL`, referential integrity, freshness, and volume-drop circuit breakers *before* promoting staging/branch data into Gold executive tables; quarantine non-critical bad rows to DLQs.',
          },
          {
            stepTitle: 'Step 3: Keep Airflow Scheduler Lean & Use Deferrable Operators',
            detail:
              'Never put DB queries, Pandas transforms, or HTTP calls in top-level DAG Python files (parsed every 30s!). Replace polling `poke` sensors with async **Deferrable Operators** (`deferrable=True`) to free worker slots.',
          },
          {
            stepTitle: 'Step 4: Enforce FinOps Guardrails at Table, Query & CI Levels',
            detail:
              'Use `dbt` incremental models with bounded lookback windows, `require_partition_filter = true`, Slim CI (`state:modified+`), Snowflake `AUTO_SUSPEND = 60`, and BI-facing Materialized Views/rollups.',
          },
        ],
      },
      howToApproach: {
        sectionDefinition:
          'What this section is for: Prepares you to solve orchestration outage postmortems, backfill hazards, and cloud bill spikes in interviews.',
        clarifyingChecks: [
          'Is each daily partition independent (parallel backfill safe) or cumulatively stateful (`max_active_runs=1` + `depends_on_past=True` needed)?',
          'If a single column fails a quality rule, should the whole pipeline **halt (WAP)** or **quarantine the bad slice (DLQ)**?',
          'Are cloud warehouse costs driven by excessive bytes scanned (`SELECT *`, missing partition filters), full-refresh rebuilds, or idle always-on clusters?',
        ],
        baselineToOptimal:
          'Baseline uses `CURRENT_DATE()` SQL, blind `INSERT INTO`, polling `poke` sensors, daily full-table rebuilds, and manual Slack debugging. Optimal runs `ds`-idempotent WAP DAGs with Deferrable Operators, OpenLineage/dbt Slim CI, incremental lookback models, and automated FinOps budgets.',
        commonTraps: [
          'Running `SELECT ... WHERE dt = CURRENT_DATE()` inside an Airflow DAG—meaning retrying yesterday’s failed task silently overwrites **today’s** date or pulls the wrong day during backfills!',
          'Setting `catchup=True` on a cumulative stateful DAG without `max_active_runs=1`—firing 60 overlapping backfill runs simultaneously that race each other!',
          'Calling `pd.read_gbq()` or `requests.get()` at module top-level outside an Airflow `PythonOperator` callable, executing API calls every 30 seconds inside the Scheduler parse loop!',
        ],
      },
    },
    items: [
      {
        difficulty: 'Easy',
        conceptTag: 'Idempotent DAGs (`{{ ds }}` vs. `CURRENT_DATE()`)',
        scenarioPrompt:
          'An Airflow SQL task fails on Tuesday (`2026-03-31`) due to a warehouse quota blip. On Thursday (`2026-04-02`), an engineer clicks **"Clear/Retry"** on Tuesday’s task—and it silently writes **Thursday’s** metrics into Tuesday’s partition! Why?',
        codeSnippet: `INSERT OVERWRITE gold.daily_kpis\nSELECT CURRENT_DATE() AS dt, COUNT(*) AS orders\nFROM silver.orders\nWHERE DATE(created_at) = CURRENT_DATE();`,
        codeLanguage: 'sql',
        options: [
          'The SQL hardcodes wall-clock **`CURRENT_DATE()`** instead of Airflow’s deterministic logical date parameter **`{{ ds }}`** (`data_interval_start`), making every retry or historical backfill pull "today" rather than the scheduled run date!',
          'Airflow’s "Clear" button always sets `ds` to today’s wall-clock date.',
          '`INSERT OVERWRITE` cannot overwrite Tuesday once Wednesday exists.',
          '`DATE(created_at)` automatically shifts timestamps forward 48 hours.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'True pipeline idempotency requires **time-travel determinism**: running Tuesday’s DAG task on Tuesday, Thursday, or next year must target the exact same slice using `{{ ds }}` / `{{ data_interval_start }}`, never wall-clock `CURRENT_DATE()` or `datetime.now()`.',
          whyOptionsFail: [
            'Verified: parameterize all DAG queries/code by `{{ ds }}` (`data_interval_start`) rather than wall-clock `CURRENT_DATE()`.',
            'Airflow preserves the original run’s `logical_date` (`ds`) on Clear/Retry.',
            '`INSERT OVERWRITE` overwrites target partitions cleanly when parameterized properly.',
            'Date extraction didn’t shift 48 hours; `CURRENT_DATE()` evaluated Thursday’s clock.',
          ],
          interviewerFollowUp:
            'Even when using `WHERE dt = "{{ ds }}"`, what still breaks idempotency if the upstream `silver.orders` table was mutated in-place (SCD Type 1 overwrites) rather than immutable/versioned?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Backfill Concurrency Hazard (`catchup` + Cumulative State)',
        scenarioPrompt:
          'You add a new DAG building a **cumulative lifetime user-value table** (day `T` reads day `T - 1`’s output and adds day `T` orders) with `start_date = 60 days ago`, `catchup = True`, and default `max_active_runs = 16`. Why is the resulting 60-day backfill **corrupted**?',
        options: [
          'Airflow launched **16 days simultaneously out of order**, so Day 12 read an empty/stale Day 11 before Day 11 even finished! Cumulative/stateful DAGs require **`depends_on_past = True`** and **`max_active_runs = 1`** (or better: compute from raw partitions statelessly if feasible!).',
          '`catchup = True` only runs Saturdays and Sundays.',
          '`max_active_runs = 16` limits total rows to 16 per day.',
          'Airflow skips `start_date` backfills unless `schedule=None`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Independent daily partition DAGs love parallel backfills (`max_active_runs = 8`), whereas cumulative stateful DAGs reading `T - 1` race catastrophically unless serialized with `depends_on_past=True` and `max_active_runs=1`.',
          whyOptionsFail: [
            'Verified: cumulative `T <- T-1` dependencies break under parallel catchup without `depends_on_past=True` + `max_active_runs=1`.',
            '`catchup=True` schedules every missed interval per `schedule`.',
            '`max_active_runs` limits concurrent DAGRun instances.',
            'Scheduled backfills require a valid cron/timetable schedule.',
          ],
          interviewerFollowUp:
            'Why is refactoring that cumulative table to aggregate directly over **partitioned raw orders (`dt <= "{{ ds }}"`)** or incremental lookback windows often safer than chaining 365 sequential `depends_on_past` runs?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Write-Audit-Publish (WAP) Staging Gate Pattern',
        scenarioPrompt:
          'An upstream bug drops `amount_usd` to `NULL` for 80% of rows in today’s ETL load. If your pipeline writes directly to `prod.gold_revenue` first and runs `dbt test` afterward, executives see broken dashboards while you scramble! Which pattern prevents bad data from ever becoming visible in prod?',
        options: [
          '**Write-Audit-Publish (WAP)**: write the batch to an **isolated staging table or Iceberg/Nessie/LakeFS branch**, run automated DQ checks (**Audit**), and atomically swap/merge into `prod` (**Publish**) ONLY if all checks pass!',
          'Run `dbt test` once a week on Sunday night.',
          'Delete `prod.gold_revenue` every morning before running ETL.',
          'Disable `NOT NULL` assertions so pipelines stay green.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Auditing *after* writing to production exposes broken numbers to downstream BI users and ML inference until rollback completes. **WAP** stages writes invisibly (via temp table + partition swap or Iceberg/Nessie branch tag), validates invariants, and commits atomically only on green checks.',
          whyOptionsFail: [
            'Verified: Write-Audit-Publish keeps defective batches completely invisible to production consumers.',
            'Leaves broken executive KPIs exposed all week.',
            'Creates production downtime every morning.',
            'Hides silent data corruption.',
          ],
          interviewerFollowUp:
            'Using **Apache Iceberg WAP (`spark.wap.enabled=true`)**, how does staging a snapshot in Iceberg work without copying any Parquet files twice during Publish?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Four Core Pillars of Data Quality Checks',
        scenarioPrompt:
          'A team only tests `NOT NULL` and `UNIQUE` on primary keys, yet misses that (1) yesterday’s Kafka ingestion stopped 8 hours ago, (2) row volume dropped by **90%**, and (3) `fact_orders.store_id` points to missing `dim_stores` IDs. Which four DQ dimensions cover these gaps?',
        options: [
          '**Completeness** (`NOT NULL`/missing fields), **Uniqueness** (PK dedupe), **Referential Integrity** (`relationships` FK match), and **Freshness + Volume/Distribution Anomaly Checks** (`source freshness` + row-count/mean bounds).',
          'CSS styling, CPU temperature, DNS TTL, and gzip ratio.',
          'Only checking `SELECT COUNT(*) > 0` once per month.',
          'Manual Excel visual spot-checking every Friday.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Schema tests alone (`unique`, `not_null`) pass with flying colors on a stale or 90%-empty table! Combining **Completeness**, **Uniqueness**, **Referential Integrity**, and **Freshness/Volume Anomaly** checks catches both structural corruption and silent upstream drops.',
          whyOptionsFail: [
            'Verified: pairing structural (`unique`/`not_null`/FK) checks with operational (`freshness`/volume drift) checks covers real failure modes.',
            'Infrastructure metrics don’t validate dataset semantics.',
            '`COUNT(*) > 0` passes even if 99% of orders dropped.',
            'Manual sampling never catches daily automated pipeline regressions in time.',
          ],
          interviewerFollowUp:
            'Why can a **hard-coded static threshold** like `row_count > 10,000` cause either false alarms or missed outages across Black Friday vs. Sunday mornings—and what replaces it?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Hard-Fail Gate vs. Quarantine/DLQ Split Decision',
        scenarioPrompt:
          'Out of 20 million clickstream events today, **120 events (`0.0006%`)** have `country_code = "XX"` (unrecognized enum), while another check detects that **`total_revenue` dropped 65%** vs. 7-day baseline! Which failure should **quarantine & continue** vs. **hard-abort publish**?',
        options: [
          'Quarantine the 120 bad `"XX"` rows into a **DLQ/quarantine table** (alerting data owners without stalling 20M healthy rows), and **hard-abort (circuit breaker)** the 65% revenue drop so broken executive financials never publish!',
          'Hard-abort the entire company pipeline whenever 1 clickstream row has `"XX"`, and let the 65% revenue drop publish.',
          'Silently ignore both checks.',
          'Replace `"XX"` with `"US"` silently without logging.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Senior engineers distinguish **row-level isolated defects** (quarantine to DLQ so one poison record doesn’t block 99.999% SLA) from **systemic/aggregate corruption** (circuit breaker aborting publish when critical KPIs drop off a cliff).',
          whyOptionsFail: [
            'Verified: DLQ quarantine isolates localized bad rows; circuit breakers halt systemic KPI corruption.',
            'Inverted: aborting on 1 bad click destroys SLAs, while publishing -65% revenue breaks finance reporting.',
            'Ignores silent failures.',
            'Fabricating `"US"` corrupts geographic attribution silently.',
          ],
          interviewerFollowUp:
            'Notice that once you route 120 rows to a DLQ, how should downstream dashboards track **quarantine rate (`dlq_rows / total_rows`)** so a 10% schema bug doesn’t silently turn into a huge un-noticed hole?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Column-Level Lineage & Pre-Merge Blast-Radius Analysis',
        scenarioPrompt:
          'A product team wants to rename `customer_tier` to `membership_level` (or drop `legacy_score`) in a Bronze table feeding **180 downstream dbt models, 40 Looker dashboards, and 3 ML feature tables**. How do **OpenLineage / column-level lineage** graphs prevent breaking downstream teams?',
        options: [
          'Automated **column-level lineage** maps every downstream model, dashboard column, and ML feature consuming `customer_tier`—letting CI flag breaking impacts *before* merge so you can run expand/contract dual-column deprecation safely.',
          'Column-level lineage automatically rewrites every Looker dashboard and Python ML model overnight with zero testing.',
          'Table-level `SELECT *` tracking tells you which exact columns a view actually uses.',
          'Lineage only records which user logged into SSH.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Table-level lineage only shows `Table A -> Table B`; **column-level lineage** (via SQL AST parsing in dbt/DataHub/Unity Catalog + OpenLineage) pinpoints exact consumers of `legacy_score`, enabling safe **Expand -> Migrate -> Contract** deprecation instead of surprise midnight outages.',
          whyOptionsFail: [
            'Verified: column-level lineage exposes exact blast radius before breaking schema changes merge.',
            'Lineage provides visibility & CI impact checks; teams still migrate/deprecate consumers safely.',
            'Table-level lineage cannot distinguish whether a 200-column downstream view uses 1 column or all 200.',
            'That is auth audit logging, not data lineage.',
          ],
          interviewerFollowUp:
            'Walk through the **Expand -> Migrate -> Contract** 3-step schema deprecation pattern for safely renaming `customer_tier -> membership_level` with zero downtime!',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Source-to-Target Reconciliation Checksums',
        scenarioPrompt:
          'Your nightly CDC + dbt pipeline loads 50M financial ledger rows from Postgres into BigQuery. Row counts match (`50,000,000 == 50,000,000`), yet Finance finds a `$14,200` discrepancy! How do **source-to-target aggregate reconciliation checks** catch value drift even when row counts match?',
        options: [
          'Compare both **row counts AND column checksum aggregates** (`SUM(amount_cents)`, `COUNT(DISTINCT tx_id)`, `MIN/MAX(updated_at)`, or row-hash XOR/digest sums) across matching cutoffs between source OLTP replica and target Gold warehouse!',
          'Check only `COUNT(*) > 0`.',
          'Reconcile by checking file size in MB on GCS.',
          'Compare table column names alphabetically.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Matching row counts still miss truncated decimals, duplicate overwrites paired with missing rows (`+1 -1 = 0`), currency scaling bugs (`cents vs dollars`), or stale un-updated statuses! Aggregate sums/hashes (`SUM`, `COUNT(DISTINCT)`, bit-hash checks) catch silent value corruption immediately.',
          whyOptionsFail: [
            'Verified: pair count parity with aggregate financial sums and hash checksums at consistent cutoffs.',
            '`COUNT(*)` missed the `$14,200` discrepancy completely!',
            'Parquet compression ratios vary independently of row accuracy.',
            'Schema matching doesn’t validate row values.',
          ],
          interviewerFollowUp:
            'Why is running a source-to-target reconciliation query against a **live moving OLTP primary** tricky (`moving target` mismatch), and how do snapshot timestamps/read-replicas solve it?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'FinOps: BigQuery/Athena Scan Cost Explosion & Partition Filter Enforcement',
        scenarioPrompt:
          'Your monthly BigQuery/Athena bill suddenly spikes by `$18,000` because a dashboard tool and several analysts ran `SELECT * FROM events` without a date filter across a 40 TB partitioned table! Which two FinOps controls stop this immediately?',
        options: [
          '1) Set **`require_partition_filter = true`** on large tables (rejecting un-filtered scans at query compile time!), and 2) replace `SELECT *` with projected columns + **custom query cost quotas / dry-run byte guardrails**.',
          'Drop partitioning so every query always scans 40 TB predictably.',
          'Store the 40 TB table as uncompressed JSON.',
          'Disable query logs so nobody sees the spike.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`require_partition_filter = true` prevents accidental full-table scans before a single byte is billed, while column projection (`SELECT a, b`), per-user/project daily TB quotas, and slot reservations cap runaway on-demand scan bills.',
          whyOptionsFail: [
            'Verified: `require_partition_filter`, column projection, and quota caps stop scan-bill spikes proactively.',
            'Removing partitions makes every query scan 40 TB.',
            'Uncompressed JSON multiplies scanned bytes 5–10x.',
            'Billing still charges even if logs are hidden.',
          ],
          interviewerFollowUp:
            'When does switching BigQuery from **On-Demand ($/TB scanned)** pricing to **Capacity Slots (Editions autoscaling)** save money vs. cost more?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'FinOps: Snowflake Virtual Warehouse Auto-Suspend & Right-Sizing',
        scenarioPrompt:
          'A team runs a **`2X-LARGE` (32 credits/hr)** Snowflake virtual warehouse with **`AUTO_SUSPEND = 3600` (60 min)** for tiny 2-second BI queries arriving every 15 minutes (`$1,000s/day` wasted!), AND separately puts a 40 GB join on an `X-SMALL` warehouse spilling heavily to remote storage. How do you optimize both?',
        options: [
          'Set **`AUTO_SUSPEND = 60` seconds** (avoiding 59 min of idle billing while preserving local SSD cache reasonably for BI, or dedicated `XS/S` for simple BI), and **scale up ONLY the heavy 40 GB join warehouse** (`M/L`) where spilling stops so total elapsed × credits actually **drops**!',
          'Keep `AUTO_SUSPEND = 0` (never suspend) on `4X-LARGE` for all queries.',
          'Force every query onto `X-SMALL` even if it spills 100 GB to remote S3 for 3 hours.',
          'Delete `AUTO_RESUME = TRUE`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Snowflake bills per second (`60s` min per resume): a 60-minute `AUTO_SUSPEND` burns 32 credits/hr while sitting idle! Meanwhile, an under-sized `XS` warehouse spilling to remote object storage runs 10x longer than an `M/L` that fits the join in local SSD/RAM—often costing **more** total credits (`1 credit/hr × 4 hrs = 4` vs `4 credits/hr × 15 min = 1`!).',
          whyOptionsFail: [
            'Verified: match warehouse size to memory working-set (`no remote spill`) and use short `AUTO_SUSPEND` (60s for ETL; 60–300s balancing BI cache).',
            'Never suspending burns 24/7 credits on idle compute.',
            'Remote spilling destroys latency and often burns *more* total credits.',
            'Turning off `AUTO_RESUME` breaks incoming BI queries with errors.',
          ],
          interviewerFollowUp:
            'Contrast **Scaling UP** (`XS -> L` bigger nodes for complex joins/spill) vs. **Scaling OUT** (Multi-Cluster Warehouse `MAX_CLUSTER_COUNT = 4` for high BI user concurrency)!',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'FinOps: `dbt` Incremental Models With Lookback Window vs. Full Refresh',
        scenarioPrompt:
          'A `dbt` model rebuilds a 30 TB `fact_sessions` table from scratch every hour (`materialized="table"`), scanning 30 TB 24 times/day! Switching to `materialized="incremental"` cuts cost 95%, **yet** sessions active across midnight or arriving 2 hours late get missed if you only filter `WHERE ts > (SELECT MAX(ts) FROM {{ this }})`. Fix?',
        options: [
          'Use **`materialized="incremental"` with a bounded lookback window** (e.g., `MAX(dt) - INTERVAL 3 DAY` + `incremental_strategy="merge"` or `insert_overwrite` on touched partitions!) so late arrivals & cross-midnight sessions heal idempotently at ~3% of full-refresh cost.',
          'Stay on `materialized="table"` forever.',
          'Filter `WHERE ts > CURRENT_TIMESTAMP()` inside incremental runs.',
          'Set `on_schema_change="ignore"` and never backfill.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Naive `> MAX(ts)` misses late-arriving data and cross-boundary sessions. Adding a deterministic lookback window (`- 3 days`) paired with partition-scoped `insert_overwrite` or keyed `merge` keeps incremental runs both cheap AND self-healing!',
          whyOptionsFail: [
            'Verified: incremental + bounded lookback window + `insert_overwrite`/`merge` balances 95% FinOps savings with late-data accuracy.',
            'Full 30 TB hourly rebuilds waste massive warehouse spend.',
            '`> CURRENT_TIMESTAMP()` returns 0 rows.',
            'Doesn’t solve late arrivals.',
          ],
          interviewerFollowUp:
            'In BigQuery `dbt` incremental models, why is `incremental_strategy = "insert_overwrite"` with static/dynamic `partitions` often much cheaper than row-by-row `merge` on append/partitioned fact tables?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'FinOps: Materialized Views & Pre-Aggregated Rollups for High-QPS BI',
        scenarioPrompt:
          '500 product managers open a Looker dashboard executing 10,000 queries/day against a **15 TB raw `clickstream`** table (`GROUP BY day, country, experiment_id`). Even with partitioning, compute bills skyrocket! What FinOps modeling pattern slashes compute 99%?',
        options: [
          'Create an incremental **Materialized View / pre-aggregated Gold rollup table** at `(day, country, experiment_id)` grain (~50 MB total!), routing Looker dashboards to the rollup instead of scanning 15 TB raw events 10,000 times/day.',
          'Increase raw table retention from 2 years to 10 years.',
          'Convert the 15 TB Parquet table to CSV.',
          'Tell PMs to only refresh dashboards once per quarter.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'High-QPS BI dashboards rarely need raw event-level grain. Pre-aggregating raw events once per hour/day into a tiny Gold summary table or auto-refreshing Materialized View shrinks repeated 15 TB scans down to <50 MB sub-second reads.',
          whyOptionsFail: [
            'Verified: Gold rollups / Materialized Views decouple high-QPS BI reads from TB-scale raw event scans.',
            'Longer retention increases storage cost without reducing scan size.',
            'CSV inflates scan costs drastically.',
            'Hurts product decision velocity.',
          ],
          interviewerFollowUp:
            'Remember our earlier concept: why can’t you roll up **`COUNT(DISTINCT user_id)`** cleanly inside a daily pre-aggregated table unless you store **HyperLogLog (`HLL`) sketches**?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Airflow Sensors (`poke` vs. `reschedule` vs. Deferrable Operators)',
        scenarioPrompt:
          '200 Airflow DAGs wait up to 6 hours each morning for partner SFTP/GCS files using `GCSObjectExistenceSensor(mode="poke")`. At 08:00 AM, **every single Celery/Kubernetes worker slot is 100% full** even though zero actual ETL tasks are running! Why, and what modern Airflow feature cures this?',
        options: [
          '`mode="poke"` holds a heavy worker slot/process asleep in a loop for 6 hours (`200 workers deadlocked`!). Switch to **Deferrable Operators (`deferrable=True`)** (or `mode="reschedule"`), suspending the task cleanly into Airflow’s lightweight **asyncio Triggerer** while freeing 100% of worker slots!',
          'Increase `poke_interval` from `60s` to `61s`.',
          'Put `time.sleep(21600)` inside a `PythonOperator`.',
          'Turn off the Airflow Scheduler.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Synchronous `poke` sensors monopolize entire worker processes just sleeping between checks—causing classic worker-pool starvation. `mode="reschedule"` frees the slot between checks, and **Deferrable Operators (`deferrable=True`)** go further by offloading thousands of async waits onto one single lightweight asyncio `Triggerer` process.',
          whyOptionsFail: [
            'Verified: Deferrable Operators (and `reschedule` mode) eliminate sensor worker-slot starvation.',
            '61s still holds all 200 worker slots continuously for 6 hours.',
            '`time.sleep()` inside `PythonOperator` still blocks the worker slot for 6 hours!',
            'Scheduler is required to dispatch any tasks.',
          ],
          interviewerFollowUp:
            'Compare **Polling Sensors** (even deferrable) vs. **Event-Driven Scheduling** (GCS Pub/Sub -> Cloud Function / Airflow Dataset trigger): when does event-driven win?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Airflow Scheduler Meltdown From Top-Level DAG Parsing Code',
        scenarioPrompt:
          'After deploying a new Airflow DAG file, your **Airflow Scheduler CPU spikes to 100%** and all unrelated DAGs stop scheduling! Checking the new `.py` file shows `df = pd.read_gbq("SELECT * FROM config_tables")` sitting at **module top-level** outside any `@task` or `PythonOperator`! Why did that crash the scheduler?',
        options: [
          'The Airflow Scheduler executes **top-level module code inside every DAG `.py` file every ~30 seconds** (`min_file_process_interval`) just to discover DAG structure—putting DB queries, API calls, or heavy imports at top-level hammers BigQuery and saturates scheduler CPU continuously!',
          'Airflow forbids importing `pandas` anywhere inside tasks.',
          '`read_gbq` deletes Airflow’s Postgres metadata DB.',
          'Top-level DAG code only runs once per year.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Airflow parses DAG files repeatedly in the scheduler loop to build the DAG graph (`DAG` + `Operators`). Any network call, DB query, or heavy ML/Pandas import at module scope executes on every parse cycle! Move all dynamic data fetches/heavy imports **inside** task callables (or use Airflow Variables/Connections cautiously inside execute).',
          whyOptionsFail: [
            'Verified: keep top-level DAG files pure, fast graph definitions—move I/O and heavy imports strictly inside task execution functions.',
            'Importing `pandas` *inside* a `@task` function runs cleanly on workers.',
            'It doesn’t delete metadata DB; it starves the scheduler’s parse workers.',
            'DAG files re-parse every ~30 seconds continuously!',
          ],
          interviewerFollowUp:
            'Even calling `Variable.get("my_json")` at top-level creates an Airflow metadata DB connection every 30s per DAG—how do **Jinja templates (`{{ var.value.my_json }}`)** or grouping related config into 1 JSON Variable avoid metadata DB overload?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Slim CI (`state:modified+`) for SQL & dbt Pull Requests',
        scenarioPrompt:
          'Your analytics monorepo has **1,800 dbt models**. Running `dbt build` on all 1,800 models on every GitHub Pull Request takes 3 hours and costs `$400` per PR! What DataOps CI pattern gives fast, safe PR verification?',
        options: [
          '**Slim CI (`dbt build --select state:modified+ --defer --state ./prod-manifest`)**: compare PR changes against production `manifest.json`, build/test **only modified models and their direct downstream children (`+`)** inside an isolated `pr_<num>` schema while deferring unmodified upstream reads to prod!',
          'Skip all CI tests and merge SQL straight to `main`.',
          'Run `dbt build --full-refresh` on all 1,800 production tables directly on every PR.',
          'Only test `.yml` files and skip `.sql` compilation.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Slim CI leverages the production `manifest.json` graph so a PR modifying 2 models only rebuilds those 2 models plus affected downstream dependents in an ephemeral PR schema (reading unmodified ancestors directly from prod via `--defer`), slashing CI runtime from 3 hours to 3 minutes!',
          whyOptionsFail: [
            'Verified: Slim CI (`state:modified+ --defer`) verifies blast radius in isolated PR schemas in minutes.',
            'Skipping tests lets broken SQL hit production.',
            'Mutating prod tables directly from unreviewed PRs causes outages and wastes `$400`/PR.',
            'Skipping SQL leaves syntax/logic bugs uncaught.',
          ],
          interviewerFollowUp:
            'In Slim CI over a 50 TB fact table, why should ephemeral PR schemas ALSO limit incremental/dev input slices (`{% if target.name == "ci" %} WHERE dt >= CURRENT_DATE - 3 {% endif %}` or Zero-Copy Cloning)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Blue/Green Atomic Table Swap vs. Dropping Live Production Tables',
        scenarioPrompt:
          'A batch job updates a critical customer-facing lookup table `prod.pricing_rules` by running `DROP TABLE prod.pricing_rules; CREATE TABLE prod.pricing_rules AS SELECT ...`. For the 45 seconds it takes `CREATE` to run, live APIs fail with `Table not found`! How do you make full table refreshes zero-downtime?',
        options: [
          '**Blue/Green Atomic Swap**: build and test `prod.pricing_rules_staging`, then execute **`CREATE OR REPLACE TABLE prod.pricing_rules ...`** (or atomic `ALTER TABLE ... SWAP WITH` / LakeFS/Nessie branch merge / view pointer flip) so readers switch seamlessly in milliseconds with zero downtime!',
          'Run `TRUNCATE TABLE` first and insert slowly row by row.',
          'Put a 60-second `sleep` in every client API.',
          'Keep `DROP TABLE` and tell users not to query during deploy.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`DROP` + `CREATE` creates a visible gap where the table doesn’t exist (and leaves prod empty if `CREATE` fails halfway!). Atomic swaps (`SWAP WITH`, `CREATE OR REPLACE`, view repointing, or WAP branch merges) ensure readers see either complete old state or complete new state instantaneously.',
          whyOptionsFail: [
            'Verified: Blue/Green atomic swaps eliminate visibility gaps and partial-build outages.',
            '`TRUNCATE` + slow `INSERT` exposes empty/partial pricing rules!',
            'Unacceptable UX and doesn’t protect failed builds.',
            'Breaks 24/7 SLAs.',
          ],
          interviewerFollowUp:
            'In **Snowflake / BigQuery**, if `CREATE OR REPLACE TABLE` replaces an existing table, what critical metadata check must you verify regarding **IAM grants / Row-Access Policies / Time Travel history**?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Pipeline Circuit Breakers Preventing Zeroed-Out Dashboards',
        scenarioPrompt:
          'An upstream SaaS webhook silently stopped firing due to an expired OAuth token—returning HTTP `200 OK` with `[]` (0 records)! Downstream ETL dutifully runs `INSERT OVERWRITE` on `2026-03-31` with 0 rows, turning all executive revenue KPIs to `$0`! What DataOps safeguard blocks this?',
        options: [
          'Add an automated **volume anomaly circuit breaker** in the WAP Audit step comparing batch row count/revenue against a **trailing 7/28-day day-of-week rolling band** (e.g., abort publish + page on-call if `< 30%` of expected Tuesday volume!).',
          'Check only if the HTTP status code is `200 OK`.',
          'Remove `INSERT OVERWRITE` and append forever.',
          'Set `retries = 0` in Airflow.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Silent zero-row or partial-row responses (`200 OK []`) pass syntax and PK uniqueness tests trivially! A **statistical circuit breaker** comparing current batch volume/sums against historical day-of-week baselines halts overwrite before empty data wipes out live metrics.',
          whyOptionsFail: [
            'Verified: volume/distribution circuit breakers catch silent upstream empty payloads before publish.',
            'The broken webhook literally returned `200 OK` with `[]`!',
            'Appending 0 rows still leaves today missing.',
            'Retries don’t help when the upstream token is expired and returning `200 []`.',
          ],
          interviewerFollowUp:
            'How do you avoid **false alarms** on circuit breakers during legitimate holidays (e.g. Christmas Day B2B volume dropping 70% vs. normal Tuesdays)?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'FinOps: Storage Lifecycle Tiering & Partition Expiration TTL',
        scenarioPrompt:
          'You retain **7 years** of raw bronze JSON/Parquet clickstream logs (`1.2 PB`) on GCS/S3 Standard storage, even though 99% of queries only touch the **last 90 days** (`~35 TB`) and regulatory audit only needs >1-year logs in rare emergencies. How do you cut storage costs ~70% without deleting data?',
        options: [
          'Configure **object storage Lifecycle Management rules** (auto-tiering >90d to Nearline/S3 IA and >365d to Coldline/Glacier) AND set **partition expiration TTLs** (`partition_expiration_days`) on temporary staging/debug tables so ephemeral data auto-expires cleanly!',
          'Download all 1.2 PB onto developer laptops.',
          'Disable Parquet compression so files are easier to read.',
          'Duplicate the 1.2 PB bucket across 5 regions in Standard tier.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Keeping cold 5-year-old raw logs on hot Standard storage (and keeping un-expired staging/temp tables forever!) silently dominates cloud bills. Automated storage tiering + TTL expiration on scratch/staging datasets cuts storage spend dramatically with zero code changes.',
          whyOptionsFail: [
            'Verified: lifecycle cold-tiering + staging TTLs optimize multi-PB storage bills automatically.',
            'Impossible at 1.2 PB.',
            'Uncompressed files multiply storage bills 5–10x.',
            'Multiplies cost 5x.',
          ],
          interviewerFollowUp:
            'Watch out for the **Glacier / Archive retrieval gotcha**: why should you NEVER auto-tier an **active Apache Iceberg/Delta table** directly into Glacier Deep Archive without excluding it from normal `SELECT *` queries?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Airflow Dynamic Task Mapping & High-Fanout Caution',
        scenarioPrompt:
          'You want an Airflow DAG to process variable daily files (`10` files on Sunday, `45` files on Monday) in parallel without hardcoding `for i in range(45):` inside the DAG. Which Airflow feature handles dynamic runtime parallelism—and what happens if you blindly map over **100,000 tiny files**?',
        options: [
          '**Dynamic Task Mapping (`.expand(...)`)** spawns parallel mapped task instances cleanly for `10–500` items; mapping over **100,000 tiny files** overloads Airflow’s metadata DB & scheduler—batch files into `~50–100` chunked groups (or hand off to Spark/Dataflow)!',
          'Dynamic Task Mapping cannot run tasks in parallel.',
          'Airflow’s metadata DB handles 1,000,000 mapped task rows per DAG run effortlessly in <1 second.',
          'Always hardcode 1,000 dummy tasks with `BranchPythonOperator`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`.expand()` makes Airflow DAGs clean and elastic for moderate fan-outs (tens/hundreds of partitions or partner feeds). Pushing 100,000 micro-tasks into an orchestrator chokes metadata DB heartbeats; batching or delegating high-cardinality work to Spark/Beam/Dataflow keeps orchestration crisp.',
          whyOptionsFail: [
            'Verified: use Dynamic Task Mapping for moderate parallelism and batch/delegate massive file counts.',
            '`.expand()` specifically runs mapped task instances in parallel across workers.',
            '1M `TaskInstance` rows per run severely degrades Airflow scheduler & Postgres UI performance.',
            'Rigid anti-pattern.',
          ],
          interviewerFollowUp:
            'What is the difference between **Control Plane orchestration** (Airflow/Dagster) and **Data Plane execution** (Spark/BigQuery/dbt)—why shouldn’t Airflow itself loop row-by-row over 10M records?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Observability & Alert Hygiene (SLO-Based vs. Noise Spam)',
        scenarioPrompt:
          'An on-call Slack channel receives **400 alerts per week** (`Task retry #1`, `Task retry #2`, non-critical staging warning), so engineers mute the channel—and completely miss a **4-hour Tier-1 executive dashboard outage**! How do you fix DataOps alerting?',
        options: [
          'Enforce **tiered SLO-based alerting**: notify/page **only on actionable SLA breaches & final retry failures** (`on_failure_callback` after retries exhaust, freshness SLO breaches on Tier-1 tables) with runbook links + blast-radius context, while routing transient retry #1s to metrics dashboards!',
          'Add 500 more Slack alerts on every `INFO` log line.',
          'Delete all monitoring completely.',
          'Page the CEO on every transient network timeout.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Alert fatigue kills incident response! Separating **Tier-1 actionable pages** (SLA freshness breach, WAP circuit breaker trip, exhausted retries) from **non-paging observability metrics** (transient retry counts, query duration histograms) restores signal-to-noise.',
          whyOptionsFail: [
            'Verified: tiered SLO alerting + runbooks + retry suppression cures alert fatigue.',
            'Makes alert fatigue exponentially worse.',
            'Leaves production blind.',
            'Unsustainable noise.',
          ],
          interviewerFollowUp:
            'What 4 key pieces of context should every Tier-1 pipeline failure alert attach automatically so on-call doesn’t waste 20 minutes hunting logs?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Idempotent Environment Parity & Infrastructure-as-Code (IaC)',
        scenarioPrompt:
          'A dataset exists in `dev`, yet deploying a new pipeline to `prod` fails at 02:00 AM because someone manually created a BigQuery dataset/GCS bucket and IAM binding in the Cloud Console in `dev` months ago without recording it! What DataOps practice eliminates "ClickOps" drift?',
        options: [
          'Provision **all buckets, datasets, service accounts, IAM roles, KMS keys, and warehouse resources via declarative IaC (Terraform / Pulumi / OpenTofu)** reviewed in Git PRs across `dev -> staging -> prod`.',
          'Give every developer `Owner` IAM role directly in production Cloud Console.',
          'Email screenshots of Cloud Console settings to new hires.',
          'Run `dev` pipelines directly against `prod` tables.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'ClickOps guarantees environment drift and mysterious 02:00 AM prod deployment failures. Declarative IaC (`Terraform`) versions infrastructure alongside pipeline code, enabling reproducible `dev`/`staging`/`prod` parity and peer-reviewed IAM changes.',
          whyOptionsFail: [
            'Verified: declarative IaC eliminates ClickOps drift and enforces peer-reviewed infra & IAM parity.',
            'Violates Least Privilege catastrophically.',
            'Screenshots drift immediately and aren’t executable.',
            'Breaks isolation and risks corrupting production.',
          ],
          interviewerFollowUp:
            'In **Terraform**, why must remote state (`GCS/S3 backend` with state locking) be stored centrally rather than committed to local developer laptops?',
        },
      },
    ],
  }),

  buildMcqSet({
    id: 'mcq-concepts-06',
    setNumber: 53,
    trackId: 'concepts',
    trackSetIndex: 6,
    title: '6. Governance, Security & Applied AI Data Pipelines',
    focusSummary:
      'RBAC/ABAC, dynamic column masking, row-level security, PII & retention/deletion (GDPR/crypto-shredding), RAG chunking/hybrid retrieval/evals, and point-in-time feature consistency.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition:
          'What this section is for: Unites enterprise data governance (RBAC/ABAC, dynamic masking, RLS, PII deletion) with production Applied AI pipelines (RAG chunking/retrieval/evals and ML feature consistency).',
        explanation:
          'Senior Data Engineers own both **trustworthy data security** and **production AI/ML data plumbing**. Governance scales via **ABAC tag policies**, **dynamic column masking**, **row-level security (RLS)**, and compliant **PII deletion workflows** across immutable lakehouses. Meanwhile, Applied AI pipelines succeed or fail on data quality: **structure-aware RAG chunking**, **hybrid BM25 + vector retrieval with metadata pre-filtering & ACL trimming**, **groundedness/recall evaluations**, and **point-in-time feature joins** preventing training-serving skew.',
        keyTerms: [
          {
            term: 'RBAC vs. ABAC (Tag-Based Governance)',
            definition:
              '**RBAC** grants permissions to static roles (`analyst_us` -> `table_a`); **ABAC** binds policies dynamically to **classification tags** (`tag:pii=ssn`, `region=eu`) so newly tagged columns inherit masking automatically across 1,000 tables.',
          },
          {
            term: 'Dynamic Column Masking & Row-Level Security (RLS)',
            definition:
              '**Dynamic masking** redacts/hashes sensitive columns (`***-**-1234`) at query time by caller role without duplicating tables; **RLS** filters visible rows (`tenant_id = CURRENT_USER_TENANT()`) transparently.',
          },
          {
            term: 'Hybrid RAG + Metadata Pre-Filtering + ACL Trimming',
            definition:
              'Combining **dense vector embeddings** (semantic meaning) + **BM25 lexical search** (exact error codes/SKUs), enforcing **`tenant_id`/ACL permission filters BEFORE top-K scoring**, and evaluating **Recall@K** & **Faithfulness**.',
          },
          {
            term: 'Point-in-Time Join & Training-Serving Skew',
            definition:
              'Using **`ASOF` / point-in-time joins** so offline ML training rows never peek at future features (**data leakage**), and sharing one Feature Store logic between offline batch training and low-latency online serving.',
          },
        ],
      },
      workedExample: {
        sectionDefinition:
          'What this section is for: Shows how governance (ACL trimming + PII protection) and Applied AI (hybrid RAG + point-in-time features) work together safely.',
        title: 'Multi-Tenant Enterprise RAG + GDPR Deletion + Leakage-Free Churn Model',
        input:
          'User asks Copilot: `"What caused ERR_4092 on Account A?"`. Meanwhile User B submits a GDPR deletion request across 40 TB Iceberg + Vector DB, and an ML churn model trains on 7-day rolling spend features.',
        transformation:
          '1) **RAG**: Pre-filters vector + BM25 index by `user_acl IN doc_acls` BEFORE top-K retrieval (zero unauthorized doc leaks!) and fuses exact `ERR_4092` BM25 matches with semantic context.\n2) **GDPR**: Issues Iceberg `DELETE` + `expire_snapshots` + `VACUUM` past retention (plus Kafka tombstone & vector ID delete, or crypto-shredding).\n3) **ML**: Trains via `ASOF JOIN` (`feature_ts <= label_ts`) using shared Feast/FeatureView definitions matching online Redis.',
        output:
          'Accurate grounded citation for `ERR_4092` respecting ACLs, verified GDPR erasure, and zero training-serving skew.',
      },
      howToDoIt: {
        sectionDefinition:
          'What this section is for: Provides concrete architecture steps for securing enterprise data platforms and building reliable RAG & ML pipelines.',
        steps: [
          {
            stepTitle: 'Step 1: Scale Security With Tag-Based ABAC, Dynamic Masking & RLS',
            detail:
              'Tag PII at Bronze->Silver ingestion (`email`, `ssn`, `region`). Apply dynamic masking policies and RLS directly on Gold/Silver tables rather than maintaining 10 duplicated un-masked/masked table copies.',
          },
          {
            stepTitle: 'Step 2: Design GDPR Erasure Across Immutable Storage + Streams + Vector Indexes',
            detail:
              'Account for EVERY copy: delete from lakehouse tables AND run `expire_snapshots` + `VACUUM` (or use per-user **crypto-shredding** for immutable logs/backups), publish Kafka tombstones, and delete chunks from vector stores.',
          },
          {
            stepTitle: 'Step 3: Build RAG With Structural Chunking, Hybrid Search & Pre-Filtered ACLs',
            detail:
              'Chunk along markdown/section/table boundaries with parent metadata headers; combine BM25 + dense vectors + RRF rerank; **always pre-filter by user ACLs** before vector top-K; measure Recall@K and Faithfulness continuously.',
          },
          {
            stepTitle: 'Step 4: Enforce Point-in-Time (`ASOF`) Consistency & Unified Feature Definitions',
            detail:
              'Join offline training labels strictly to features valid **at or before `label_ts`**, and compute batch + streaming features from one canonical Feature Store definition so online serving matches offline training.',
          },
        ],
      },
      howToApproach: {
        sectionDefinition:
          'What this section is for: Prepares you to catch subtle security bypasses, GDPR immutable-file gaps, RAG failure modes, and ML leakage bugs.',
        clarifyingChecks: [
          'Are access rules table-specific (RBAC) or governed across hundreds of tables by PII/region classification (ABAC)?',
          'Does GDPR deletion cover **historical Time Travel snapshots** and **vector index chunks**, not just the current `SELECT` view?',
          'In RAG, does a query mix semantic phrasing with exact IDs/error codes (`Hybrid Search`), and are documents access-restricted (`Pre-Filtered ACLs`)?',
        ],
        baselineToOptimal:
          'Baseline duplicates masked tables manually, forgets `VACUUM` during GDPR deletes, chunks PDFs blindly at 500 characters with post-filtered permissions, and trains ML models on daily snapshots ignoring label timestamps. Optimal uses ABAC masking + RLS, crypto-shredding/VACUUM erasure, ACL-pre-filtered Hybrid RAG with evals, and `ASOF` Feature Stores.',
        commonTraps: [
          'Running `DELETE FROM users WHERE id = 42` for GDPR without running `expire_snapshots` + `VACUUM`—leaving the deleted user’s PII fully readable in Time Travel Parquet files!',
          'Applying `tenant_id` or ACL permission filtering **AFTER** vector `top_k = 5` retrieval—returning 0 results (or worse, leaking forbidden snippets if skipped)!',
          'Joining `labels(user_id, label_ts)` to daily summary `features(user_id, feature_date)` using `DATE(label_ts) = feature_date`—leaking events from **later that same day** after `label_ts` into training!',
        ],
      },
    },
    items: [
      {
        difficulty: 'Medium',
        conceptTag: 'RBAC vs. Tag-Based ABAC Scalability',
        scenarioPrompt:
          'A healthcare company has **400 warehouse tables**, **25 country jurisdictions**, and **12 PII sensitivity levels**. Managing raw table-by-table **RBAC** roles (`role_us_hipaa_table_142_reader`) explodes into 4,000 brittle roles! What governance model scales cleanly here?',
        options: [
          '**Attribute-Based Access Control (ABAC)** using governance **Policy Tags** (e.g., classifying columns with `pii:ssn`, `jurisdiction:eu` in Unity Catalog / BigQuery Data Catalog / Snowflake Tagging) so centralized masking & access rules automatically govern any existing or newly created table carrying that tag!',
          'Give every employee `ACCOUNTADMIN` / `Project Owner` and rely on honor code.',
          'Create 400 separate copies of every table in separate cloud accounts.',
          'Store all PII in plain-text CSV files on public buckets.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'RBAC binds roles to explicit object names (fragile when dozens of new tables ship weekly). **ABAC** attaches policies to semantic metadata tags (`sensitivity=high`, `region=EU`)—separating **data classification** (done at schema/ingestion time) from **access policy enforcement** (defined centrally by Security).',
          whyOptionsFail: [
            'Verified: Tag-based ABAC scales governance automatically across hundreds of evolving tables.',
            'Violates Least Privilege and compliance audits completely.',
            'Creates massive storage/ETL duplication.',
            'Severe security breach.',
          ],
          interviewerFollowUp:
            'How do **RBAC** and **ABAC** actually work *together* cleanly (e.g., user holds RBAC role `support_tier_2`, while ABAC policy grants unmasked access only to tags matching `support_tier_2`)?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Dynamic Column Masking vs. Duplicating Tables',
        scenarioPrompt:
          'Data analysts need to query `customers(customer_id, plan, country, email, ssn)`, where Finance sees full `ssn`, Support sees only last 4 digits (`***-**-6789`), and Marketing sees `NULL` for `ssn`—without maintaining 3 duplicate copies of the 5 TB table! Which warehouse feature solves this?',
        options: [
          '**Dynamic Data Masking / Column Policy Tags**: attach a role-aware masking expression directly on `email` and `ssn` so one single physical table evaluates caller roles dynamically at query time.',
          'Build `customers_finance`, `customers_support`, and `customers_marketing` physical tables daily.',
          'Hash `ssn` irreversibly with MD5 during Bronze ingestion so nobody—not even Finance—can ever read it.',
          'Remove `email` and `ssn` from the table completely.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Dynamic column masking (Snowflake Masking Policies, BigQuery Policy Tags + Data Masking, Unity Catalog Column Masks) enforces column redaction/tokenization dynamically per caller role on a single source-of-truth table with zero ETL duplication.',
          whyOptionsFail: [
            'Verified: Dynamic Column Masking serves role-tailored views from one physical table cleanly.',
            'Triples storage, ETL sync bugs, and schema drift.',
            'Destroys Finance’s legitimate regulatory reporting access.',
            'Breaks Support and Finance workflows.',
          ],
          interviewerFollowUp:
            'Careful with a subtle **Dynamic Masking inference attack**: if an analyst lacks access to `ssn` (masked to `NULL`), can they still discover someone’s `ssn` by running `WHERE ssn = "123-45-6789"` unless the engine enforces masking **before** `WHERE` predicates?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Row-Level Security (RLS) & Bypass Prevention',
        scenarioPrompt:
          'You apply a **Row-Level Security (RLS)** policy (`WHERE tenant_id = CURRENT_TENANT()`) on a multi-tenant `fact_invoices` table in Snowflake/BigQuery/Postgres. Still, a subtle misconfiguration lets Tenant A infer Tenant B’s row counts or bypass RLS! Which common flaw causes RLS leaks?',
        options: [
          'Exposing **underlying GCS/S3 Parquet files directly** to users outside the warehouse, granting **table owner / `BYPASSRLS`** to BI service accounts shared across tenants, or letting unsafe UDFs inspect filtered rows before RLS predicates evaluate!',
          'Indexing `tenant_id` inside Parquet Footers.',
          'Using `INT64` instead of `STRING` for `tenant_id`.',
          'Adding `ORDER BY invoice_date` in BI queries.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'RLS only protects queries flowing *through* the warehouse engine under restricted caller identities! If a shared BI service account logs in as a single privileged user without per-tenant session context, or if users can read raw S3/GCS Parquet buckets directly, RLS is bypassed completely.',
          whyOptionsFail: [
            'Verified: lock down raw bucket IAM, avoid privileged shared BI identities without session context, and enforce RLS before user UDFs.',
            'Footers accelerate RLS pruning safely.',
            'Both `INT64` and `STRING` work with RLS.',
            '`ORDER BY` runs strictly on post-RLS permitted rows.',
          ],
          interviewerFollowUp:
            'Why do **Parquet / warehouse clustering by `tenant_id`** and **RLS (`WHERE tenant_id = ...`)** amplify each other for both security AND query speed?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'GDPR Right to Erasure Across Immutable Lakehouse Snapshots',
        scenarioPrompt:
          'A European customer submits a **GDPR Right to Erasure** request. An engineer runs `DELETE FROM silver.users WHERE user_id = 882` on an Iceberg/Delta table and marks the ticket closed! Why is the company **still violating GDPR**?',
        options: [
          'Lakehouse `DELETE` only writes a new snapshot/deletion vector while **leaving user 882’s PII intact inside historical Time Travel Parquet files** (until `expire_snapshots` + `VACUUM` physically purge those files) AND inside Kafka topics + downstream Gold exports!',
          '`DELETE FROM` deletes the entire `silver.users` table automatically.',
          'Iceberg refuses to execute `DELETE` on European users.',
          'GDPR only applies to CSV files, never Parquet.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Because lakehouse Parquet files are immutable, logical `DELETE` hides user 882 from current `SELECT` queries while leaving physical bytes sitting in historical Time Travel snapshots (often 7–30+ days) unless compacted/expired/`VACUUM`ed—plus Kafka tombstones and vector index deletions must also run!',
          whyOptionsFail: [
            'Verified: true erasure requires purging historical snapshots (`VACUUM`/`expire_snapshots`), compacted Kafka tombstones, downstream copies, and vector stores (or crypto-shredding).',
            '`DELETE WHERE` scopes to matching rows logically.',
            'Iceberg supports row-level deletes cleanly.',
            'GDPR applies regardless of file format.',
          ],
          interviewerFollowUp:
            'Why is **Crypto-Shredding** (encrypting each user’s PII with a per-user KMS key and destroying that key on GDPR deletion) often essential for **immutable append-only audit logs and cold backups**?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Crypto-Shredding Pattern for Immutable Logs & Backups',
        scenarioPrompt:
          'Financial regulations require retaining immutable 7-year audit logs and cold immutable snapshots, while GDPR requires erasing a deleted user’s personal data within 30 days. Rewriting 500 TB of cold immutable backups for every 1-user deletion is unviable! Which cryptographic pattern satisfies both laws?',
        options: [
          '**Crypto-shredding**: encrypt each user’s PII attributes using a **per-user data encryption key (DEK)** stored in a fast key vault, and on GDPR erasure **destroy that user’s DEK**—rendering their PII permanently unrecoverable across all immutable logs and backups in milliseconds!',
          'Use Base64 encoding on `email` and never delete the decoding logic.',
          'Delete the entire 7-year financial audit archive whenever 1 user cancels.',
          'Store PII in plain text and rely on filename obfuscation.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Crypto-shredding decouples **immutability** (audit logs and cold backups stay bit-for-bit untouched) from **erasability** (destroying the per-user key makes ciphertext cryptographically indistinguishable from random noise everywhere simultaneously).',
          whyOptionsFail: [
            'Verified: per-user key destruction (crypto-shredding) solves GDPR erasure across immutable archives cleanly.',
            'Base64 is trivial reversible encoding, not encryption.',
            'Violates 7-year financial audit retention.',
            'Plain text fails encryption & GDPR requirements.',
          ],
          interviewerFollowUp:
            'What operational scale caveat arises when storing **50 million per-user encryption keys** (e.g., envelope encryption / key-wrapping or rotating tenant/cohort keys vs KMS key limits)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Data Classification & PII Tagging at Bronze -> Silver Promotion',
        scenarioPrompt:
          'A mobile team adds a new free-text `delivery_instructions` JSON field—and accidentally starts logging customer **phone numbers and door codes** inside it! Without governance gates, that unmasked PII lands in 30 analyst Gold tables. What automated DataOps/Governance guardrail catches this early?',
        options: [
          'Run automated **PII classification scanners** (e.g., Cloud DLP / Presidio / Snowflake Classification) during Bronze->Silver ingestion, auto-tagging detected PII columns (`ABAC`), quarantining unapproved schema additions, and tokenizing/masking before Silver/Gold promotion.',
          'Manually read 1 billion JSON rows in Excel once a year.',
          'Turn off JSON schema validation completely.',
          'Give all analysts direct read access to Bronze raw logs.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'PII leaks most commonly happen via unexpected free-text or nested JSON payloads. Scanning Bronze landings with DLP/NER regex classifiers and blocking/auto-masking unexpected sensitive fields before Silver promotion stops PII sprawl at the source.',
          whyOptionsFail: [
            'Verified: automated ingestion PII scanning + schema contracts prevent silent PII leakage into Gold.',
            'Impossible at scale and far too slow.',
            'Accelerates un-governed PII propagation.',
            'Exposes raw unmasked PII broadly.',
          ],
          interviewerFollowUp:
            'Compare **Pseudonymization / Deterministic Tokenization** (consistent `HMAC(secret_salt, email)` keeping `GROUP BY` / join utility!) vs. **Irreversible Redaction (`***`)**.',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Data Residency & Cross-Region Governance (EU vs. US)',
        scenarioPrompt:
          'Strict EU data residency contracts require raw European customer PII (`email`, `ip_address`) to remain physically inside **`europe-west1` (Belgium)**, while global executives still want worldwide daily revenue charts in a US dashboard. Cleanest architecture?',
        options: [
          'Keep all raw PII storage, CDC, and PII-bearing Bronze/Silver tables strictly pinned in **`europe-west1`**, then export **only anonymized/aggregated non-PII metrics** (`country`, `plan`, `daily_revenue_eur`) across regions to the global US Gold reporting dataset.',
          'Replicate raw unmasked EU PII tables to `us-central1` so US Looker queries run slightly faster.',
          'Block European users from appearing in global revenue totals completely.',
          'Rename `europe-west1` columns to English and copy to US.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Regional processing + cross-region non-PII aggregation satisfies strict GDPR/Schrems-style physical residency guarantees while still giving global leadership unified revenue/product metrics.',
          whyOptionsFail: [
            'Verified: process & store raw PII strictly in-region; replicate only anonymized aggregates globally.',
            'Violates EU data residency legally.',
            'Renders global executive reporting incomplete.',
            'Column names don’t change physical data residency.',
          ],
          interviewerFollowUp:
            'Beware **quasi-identifiers** in cross-region aggregates: why could exporting a "non-PII" row `{zip_code: "94043", birth_date: "1985-04-12", gender: "F"}` still violate anonymization rules (k-anonymity)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'RAG Chunking Strategy: Fixed Char Split vs. Structure-Aware + Overlap',
        scenarioPrompt:
          'Your enterprise RAG pipeline splits 500-page engineering runbooks and SQL Markdown docs blindly every **500 characters** (`text[i : i+500]`). Users ask about multi-step failover procedures or pricing tables—and the LLM hallucinates or misses half the steps! Why, and what chunking strategy fixes it?',
        options: [
          'Fixed 500-char slicing chops **headings, code blocks, and Markdown tables mid-sentence**, destroying context! Switch to **structure-aware / recursive semantic chunking** (splitting on Markdown headers/sections/tables, injecting parent section title breadcrumbs into each chunk, and adding 10–15% overlap).',
          'Set chunk size to `10 characters` so every word is embedded separately.',
          'Embed each entire 500-page PDF as one single vector without chunking.',
          'Remove all punctuation and newlines before splitting.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Embedding quality depends on **self-contained semantic units**. Structure-aware chunking preserves tables, code blocks, and section hierarchy—and prepending `"Doc: Runbook X > Section: Failover > ..."` prevents orphan pronouns ("do this step next") from losing meaning in vector space.',
          whyOptionsFail: [
            'Verified: structure-aware chunking + contextual header prefixes + overlap preserves table/procedure integrity.',
            '10-char chunks carry zero semantic meaning.',
            '500-page vectors average out topics completely and overflow embedding context windows.',
            'Removing newlines destroys table/code/header structure.',
          ],
          interviewerFollowUp:
            'Explain **Parent-Document (Small-to-Big) Retrieval**: why is embedding **small ~250-token child chunks** for vector precision while returning the **larger ~1,200-token parent section** to the LLM so effective?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Hybrid Retrieval (BM25 + Dense Vector + Reranking) for Exact Codes',
        scenarioPrompt:
          'An internal SRE Copilot uses pure **dense vector similarity** (`text-embedding`) over incident logs. When an engineer asks *"How do we resolve `ERR_BQ_SLOT_4092`?"*, dense search returns generic BigQuery billing docs instead of the exact `ERR_BQ_SLOT_4092` runbook! Why, and how do you fix it?',
        options: [
          'Dense embeddings capture broad semantic paraphrases poorly on **exact rare tokens, error codes, SKUs, and SQL identifiers** (`ERR_BQ_SLOT_4092`). Switch to **Hybrid Retrieval**: combine **BM25 sparse keyword search + Dense Vector search** via **Reciprocal Rank Fusion (RRF)** (and optional cross-encoder reranking)!',
          'Lower vector dimensionality from 1536 to 16.',
          'Replace the prompt with `"please try harder"`.',
          'Delete BM25/keyword indexes completely.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Dense bi-encoder embeddings compress paragraphs into smooth semantic vectors where rare alphanumeric error codes (`ERR_BQ_SLOT_4092`) carry weak signal. **BM25** nails exact lexical matches while **dense vectors** catch conceptual synonyms—fusing both via RRF gives best-of-both-worlds recall.',
          whyOptionsFail: [
            'Verified: Hybrid Search (BM25 + Dense Vectors + RRF/reranking) handles both exact error/SKU tokens and conceptual queries.',
            'Lower dimensions lose even more lexical nuance.',
            'Prompt engineering can’t recover a missing chunk that retrieval failed to surface.',
            'Lexical BM25 is specifically what rescues exact code lookups.',
          ],
          interviewerFollowUp:
            'After retrieving top-50 candidates from Hybrid RRF, why do production RAG stacks often run a **Cross-Encoder Reranker** on the top-50 down to top-5 before calling the generator LLM?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'RAG Metadata Pre-Filtering vs. Post-Filtering & ACL Security Trimming',
        scenarioPrompt:
          'In a multi-tenant HR/Finance RAG system, an engineer retrieves the global `top_k = 10` closest vector chunks first and **post-filters** `WHERE user_role IN chunk.allowed_roles` afterward! Give the TWO severe failures of post-filtering ACLs.',
        options: [
          '1) If all global `top_k = 10` hits belong to restricted Executive/HR docs, post-filtering drops all 10 and returns **0 context chunks** even when authorized docs existed at rank #11! 2) Worse, any bug/skip in post-filtering **leaks unauthorized confidential PII directly into the LLM prompt**—always **pre-filter ACL/tenant metadata inside the vector/hybrid index query**!',
          'Post-filtering runs faster on 1 billion vectors than pre-filtering `tenant_id`.',
          'LLMs automatically know each user’s Okta permissions without metadata filtering.',
          'Vector databases cannot store `tenant_id` or `allowed_roles` metadata.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Security-trimmed RAG MUST filter candidate sets by caller permissions (`tenant_id`, `acl_groups`) **before/during** ANN index traversal (**pre-filtering** or filtered HNSW). Post-filtering starves recall (0 results when restricted docs dominate top-K) and creates catastrophic prompt-leakage blast radius.',
          whyOptionsFail: [
            'Verified: enforce document-level ACL/tenant pre-filtering inside retrieval before top-K selection and LLM generation.',
            'Pre-filtering narrows search scope (`tenant_id`) dramatically and guarantees top-K authorized results.',
            'LLMs have zero innate awareness of caller IAM unless enforced in retrieval.',
            'Modern vector engines (pgvector, BigQuery Vector Search, Qdrant, Pinecone) support indexed metadata pre-filtering.',
          ],
          interviewerFollowUp:
            'When a user loses access to a Confluence page in Okta/Drive, how quickly must your **incremental RAG sync pipeline** propagate that ACL change or deletion so the Copilot doesn’t leak stale access?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Incremental Vector Index Sync, Content Hashing & Tombstones',
        scenarioPrompt:
          'A team has 2 million internal docs in Confluence/GCS and runs a nightly batch job that **re-embeds and re-upserts all 2 million docs** every night (`$1,200/day` in embedding API bills!)—and deleted/archived docs STILL linger in the vector store! How do you engineer this properly?',
        options: [
          'Track **`(doc_id, content_sha256, updated_at)`** in a state table: **re-chunk/re-embed ONLY docs whose `content_sha256` actually changed**, and run **tombstone/diff deletions** (`delete where doc_id not in active_docs`) so deleted/revoked docs vanish promptly.',
          'Never delete old vectors so retrieval keeps growing.',
          'Re-embed all 2 million docs every 1 hour instead of nightly.',
          'Switch from SHA-256 checks to random UUIDs on every run.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '99% of enterprise docs don’t change daily! Content-hash change detection cuts embedding compute/API costs by 95%+, while atomic chunk replacement (`delete old doc_id chunks -> insert new chunks`) and explicit tombstone deletes prevent stale/deleted hallucination ghosts.',
          whyOptionsFail: [
            'Verified: content-hash delta embedding + stale-chunk tombstone deletion keep vector indexes fresh and cheap.',
            'Deleted/outdated HR policies linger in vector search and cause wrong LLM answers.',
            'Multiplies cost 24x.',
            'Random UUIDs every run create 2M duplicate copies per day!',
          ],
          interviewerFollowUp:
            'Notice that subtle **update** bug: if Document `D1` shrinks from **8 chunks** yesterday to **5 chunks** today, why must you delete old chunk IDs `D1#6..D1#8` when upserting `D1#1..D1#5`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'RAG Evaluation Metrics: Retrieval (`Recall@K`) vs. Generation (`Faithfulness`)',
        scenarioPrompt:
          'Users report your RAG assistant answers questions **confidently with wrong numbers**. You split diagnostics into **Retrieval evaluation** vs. **Generation evaluation**. Which metrics isolate whether the retriever missed the right doc vs. the LLM hallucinated despite having the right doc?',
        options: [
          'Measure **Retrieval** with **`Recall@K` / `MRR` / `Context Precision`** (did the gold chunk appear in top-K?), and **Generation** with **`Faithfulness` (Groundedness)** (every claim supported by retrieved context!) and **Answer Relevance** using golden eval datasets + LLM-as-judge.',
          'Measure only raw HTTP `200 OK` latency.',
          'Measure BLEU word overlap on random unverified prompts without checking retrieved chunks.',
          'Check only whether the LLM output is >500 words long.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'You can’t fix a RAG pipeline until you separate **retrieval failure** (`Recall@K` low -> fix chunking/hybrid search/reranking) from **generation failure** (`Faithfulness` low despite good chunks -> tighten prompt grounding/citations/model).',
          whyOptionsFail: [
            'Verified: separating Retrieval (`Recall@K`/`MRR`) from Generation (`Faithfulness`/`Groundedness`) pinpoints exact failure layers.',
            '`200 OK` tells nothing about factual accuracy or hallucination.',
            'Surface BLEU misses semantic grounding in retrieved context.',
            'Longer responses often hallucinate *more*.',
          ],
          interviewerFollowUp:
            'Why should **Golden RAG Eval datasets** be versioned in CI so every chunking/prompt/model change runs regression evals before production rollout?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Enterprise Text-to-SQL Agent Guardrails',
        scenarioPrompt:
          'You build a Natural-Language-to-SQL analytics agent over BigQuery/Snowflake for business users. Give the **essential production guardrails** required before letting LLM-generated SQL touch your warehouse.',
        options: [
          'Execute under a **least-privilege read-only IAM role** (with RLS/masking enforced!), restrict schema context to curated **allowlisted Gold views**, validate SQL AST (`SELECT`-only, no DDL/DML), enforce **dry-run scan byte caps** (`maximum_bytes_billed`), and cite exact SQL + lineage.',
          'Give the LLM `DROP/DELETE/UPDATE` admin permissions so it can clean tables.',
          'Concatenate raw user chat text directly into admin dynamic SQL strings.',
          'Disable `maximum_bytes_billed` so cross-joins finish scanning 500 TB.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'LLMs can hallucinate accidental `CROSS JOIN` bombs, misread column semantics, or fall prey to prompt injection. Combining **read-only IAM + RLS/ABAC**, **curated Gold semantic views**, **AST read-only validation**, and **dry-run cost caps** makes Text-to-SQL safe in production.',
          whyOptionsFail: [
            'Verified: read-only IAM + RLS + allowlisted Gold views + AST check + cost caps form the Text-to-SQL safety stack.',
            'Catastrophic destructive risk.',
            'Severe prompt/SQL injection risk.',
            'A single accidental Cartesian join blows cloud budget.',
          ],
          interviewerFollowUp:
            'Why does pointing a Text-to-SQL agent at **30 clean Gold views with rich column descriptions** dramatically improve SQL accuracy compared to exposing **800 cryptic Bronze/Silver tables**?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Point-in-Time Feature Consistency (`ASOF` Join Preventing Data Leakage)',
        scenarioPrompt:
          'You train a fraud/churn ML model on historical `chargebacks(user_id, label, label_ts)` joined to `user_features(user_id, feature_ts, failed_tx_7d)`. An engineer joins using `DATE(label_ts) = DATE(feature_ts)`—and offline AUC hits **0.99**, then crashes to **0.58** in live prod! Why?',
        options: [
          '**Temporal Data Leakage**: joining by calendar `DATE` lets a 10:00 AM transaction peek at `failed_tx_7d` computed at 23:59 PM (which already includes the fraud chargeback itself!). Always use a **Point-in-Time (`ASOF`) Join** taking the latest feature strictly **`WHERE feature_ts <= label_ts`**!',
          'AUC `0.99` means the model needs fewer training rows.',
          '`DATE()` functions cannot be used in ML SQL.',
          'Production fraud traffic never has `user_id`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Any offline feature computed using data arriving *after* `label_ts` leaks future outcome information—creating fake 0.99 offline accuracy that collapses at inference time when future events don’t exist yet! Point-in-time `ASOF` joins (`feature_ts <= label_ts`) enforce causal time travel cleanly.',
          whyOptionsFail: [
            'Verified: `ASOF` / point-in-time joins (`feature_ts <= label_ts`) eliminate future-data leakage.',
            'Suspiciously high offline AUC (`0.99`) followed by prod collapse is the classic symptom of data leakage.',
            'The bug is causal future leakage within the same day, not SQL syntax.',
            'Online scoring still receives `user_id`.',
          ],
          interviewerFollowUp:
            'In SQL without a native `ASOF JOIN` keyword, how do you write a deterministic point-in-time join (`feature_ts <= label_ts` with optional `TTL` lookback cap) using `QUALIFY ROW_NUMBER()`?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Training-Serving Skew & Unified Feature Store Architecture',
        scenarioPrompt:
          'Offline model training computes `avg_spend_30d` in a nightly Spark SQL batch job, while online inference re-implements `avg_spend_30d` separately in a Java microservice reading Redis—and subtly uses calendar months instead of trailing `30 * 86400s` + handles `NULL`s differently! What architecture eliminates this **training-serving skew**?',
        options: [
          'Use a **Dual-Store Feature Platform (e.g., Feast / Vertex AI Feature Store / Tecton)** where **one canonical feature transformation definition** materializes both **Offline Store** (Parquet/BigQuery for `ASOF` training) and **Online Store** (Redis/Bigtable/DynamoDB `<10ms` serving)!',
          'Train the ML model directly on live Redis production keys via `KEYS *`.',
          'Maintain two separate Git repos—SQL for training and hand-coded Java for serving—with no parity tests.',
          'Disable online features and pass `0` for every prediction.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Re-implementing feature math twice across batch SQL and online microservices inevitably introduces subtle timezone, rounding, null, and window-boundary drift (**training-serving skew**). A unified Feature Store defines transformations once and syncs historical + low-latency online stores consistently (plus logs served features for parity auditing!).',
          whyOptionsFail: [
            'Verified: shared FeatureView definitions driving both offline `ASOF` tables and online `<10ms` KV stores prevent training-serving skew.',
            'Redis only holds current state, not historical `ASOF` timelines, and `KEYS *` stalls production.',
            'Dual manual implementations are literally the root cause of training-serving skew.',
            'Destroys model predictive accuracy.',
          ],
          interviewerFollowUp:
            'Even with a Feature Store, why do top ML platform teams **log the exact online feature vector returned at inference time** back to BigQuery/Parquet for later training/auditing?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Feature Drift, Stale Online Features & Fallback Values',
        scenarioPrompt:
          'Your streaming pipeline feeding the Online Feature Store (Redis/Bigtable) lags by 2 hours during a Kafka outage, AND an upstream mobile SDK silently changes `cart_value` units from dollars (`49.99`) to cents (`4999`)! How do production AI pipelines protect live inference?',
        options: [
          'Attach **`feature_updated_ts` + `max_age` TTL checks** on online lookups (falling back safely to default/baseline priors if stale) AND run **continuous distribution/schema drift monitors (PSI / KS-test / range assertions)** comparing live serving vectors against training distributions!',
          'Serve 100x-inflated `4999` values silently until next quarter’s retraining.',
          'Delete Redis completely whenever Kafka lags by 5 minutes.',
          'Disable input validation on online model endpoints.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Data quality bugs in ML don’t raise SQL errors—they silently output disastrous predictions (`$49.99 -> $4999` looks like instant whale/fraud behavior!). Freshness TTL fallbacks + distribution drift monitors (PSI/mean/range checks) catch silent unit/schema shifts immediately.',
          whyOptionsFail: [
            'Verified: freshness TTL fallbacks + online-vs-training distribution drift checks protect live ML accuracy.',
            'Causes weeks of broken recommendations/fraud blocks.',
            'Wipes healthy recent features unnecessarily.',
            'Amplifies garbage-in, garbage-out incidents.',
          ],
          interviewerFollowUp:
            'What is **Population Stability Index (PSI)**, and why is monitoring feature drift on **model inputs** an *early warning* weeks before ground-truth fraud/churn labels arrive?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Least Privilege IAM & Service Account Separation',
        scenarioPrompt:
          'A single shared GCP/AWS service account `sa-data-superadmin` runs Airflow ingestion, dbt transforms, Looker BI dashboards, AND Terraform CI/CD—with `Admin` across all buckets and warehouse datasets! Why is this dangerous, and how do you structure IAM cleanly?',
        options: [
          'Split into **purpose-scoped least-privilege identities**: ingestion SAs get `write` ONLY to Bronze buckets/datasets; dbt prod SA gets `read` Silver/Bronze + `write` Gold; BI gets **read-only** Gold (+ RLS/masking); CI/CD gets scoped deploy roles—limiting any compromised token’s blast radius!',
          'Keep 1 superadmin key and email it to every engineer.',
          'Grant `public read/write` so IAM errors never happen.',
          'Rotate service accounts once every 10 years.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'If a BI dashboard tool or compromised Airflow plugin runs under a shared superadmin identity, an attacker (or buggy Looker query/Text-to-SQL prompt) can read raw Bronze PII or wipe Gold tables! Scoped workload identities + short-lived OIDC/Workload Identity tokens eliminate static key sprawl and isolate blast radius.',
          whyOptionsFail: [
            'Verified: workload-scoped Least Privilege IAM + short-lived Workload Identity/OIDC bounds blast radius.',
            'Maximal security blast radius.',
            'Catastrophic public exposure.',
            'Long-lived static keys leak easily.',
          ],
          interviewerFollowUp:
            'Why is **Workload Identity Federation / OIDC** (from GitHub Actions or Kubernetes Pods to GCP/AWS) vastly safer than downloading long-lived JSON service-account private keys?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Audit Logging & Anomaly Detection on Sensitive Data Access',
        scenarioPrompt:
          'An internal analyst account has legitimate ABAC access to view individual customer records during fraud investigations, yet one Friday night a compromised script runs `SELECT email, ssn, phone FROM silver.customers` exporting **all 20 million rows**! What governance control detects & stops bulk exfiltration?',
        options: [
          'Stream warehouse **Data Access Audit Logs** (`INFORMATION_SCHEMA.JOBS` / Cloud Audit Logs / Snowflake `ACCESS_HISTORY`) into security SIEM alerts triggered on **anomalous bulk PII row/byte scans, off-hours exports, or `EXPORT DATA` spikes**, paired with row-export quotas!',
          'Allow unlimited unlogged `SELECT *` exports into personal Gmail accounts.',
          'Disable `ACCESS_HISTORY` logging to save 5 MB of metadata.',
          'Store all customer SSNs inside dashboard chart titles.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Even legitimate authorized roles need **detective controls**! Monitoring `ACCESS_HISTORY` / Audit Logs for anomalous volume (`20M rows` vs normal `50 rows/day` fraud lookup) + egress policies catches compromised credentials and insider exfiltration rapidly.',
          whyOptionsFail: [
            'Verified: Audit Log streaming + bulk PII scan anomaly alerting + egress controls detect exfiltration fast.',
            'Enables silent unmonitored data breaches.',
            'Removes forensic visibility during compliance audits.',
            'Leaks PII everywhere.',
          ],
          interviewerFollowUp:
            'What extra audit capability does **Snowflake `ACCESS_HISTORY` (`direct_objects_accessed` + `base_objects_accessed`)** or BigQuery lineage give you even when a user queries through a derived view?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Embedding Model Upgrades & Vector Index Migration Strategy',
        scenarioPrompt:
          'Your RAG pipeline currently stores **10 million document vectors** generated with `embedding-model-v1` (768-dim). You want to upgrade to `embedding-model-v2` (1536-dim) for higher retrieval accuracy. Can you simply embed *only new docs* with `v2` into the same vector index?',
        options: [
          '**No!** Different embedding models live in **incompatible geometric vector spaces** (even if dimensions matched!)—cosine similarity between a `v2` query vector and a `v1` doc vector is meaningless! You must build a **parallel `v2` index (Blue/Green backfill)**, run offline Recall@K evals, and atomically flip traffic.',
          'Yes—cosine similarity automatically translates across unrelated neural networks.',
          'Just pad `v1` 768-dim vectors with 768 trailing zeroes.',
          'Multiply `v1` vectors by `2.0` to match `v2`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Vectors from different models (or even major model version bumps) occupy completely different coordinate systems. Mixing `v1` and `v2` inside one index silently destroys retrieval! Production AI pipelines treat embedding model upgrades as **Blue/Green index migrations** gated by Recall@K evals.',
          whyOptionsFail: [
            'Verified: different embedding spaces are incomparable—always backfill a parallel Blue/Green index and switch atomically.',
            'False: inner products across distinct embedding spaces produce random noise.',
            'Zero-padding doesn’t align semantic axes across models.',
            'Scalar scaling preserves direction, not alignment between two unrelated models.',
          ],
          interviewerFollowUp:
            'How does **Matryoshka Representation Learning (MRL)** in modern embedding models let you truncate `3072-dim -> 768-dim` *at index/query time* intentionally—when is that valid vs. mixing two different models?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Structured Outputs & Citation Verification in Production AI Pipelines',
        scenarioPrompt:
          'An automated data-extraction pipeline feeds 50,000 PDF invoices/day to an LLM to populate a BigQuery `invoices` table. Occasionally the LLM wraps JSON in prose (`"Here is your JSON: ..."`) crashing `json.loads()`, or invents a `vendor_id` not present in the PDF! Which two engineering patterns cure this?',
        options: [
          'Enforce **Schema-Constrained Structured Outputs (`responseSchema` / JSON Schema decoding)** so malformed syntax is structurally impossible, AND require **exact verbatim quote/bounding-box citations + deterministic SQL/regex validation** before inserting into Silver!',
          'Ask the LLM politely `"please don’t make mistakes"` with no schema enforcement.',
          'Insert unparsed raw chat strings directly into `FLOAT64` columns.',
          'Skip validation completely so 100% of runs succeed.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Treating LLM calls as deterministic ETL transforms requires **contract-enforced Structured Outputs** (eliminating syntax parse errors) paired with **deterministic downstream validation** (sum of line items == invoice total, `vendor_id` exists in `dim_vendors` or route to human review/DLQ!).',
          whyOptionsFail: [
            'Verified: Structured Output schemas + deterministic post-extraction cross-checks turn LLM extraction into reliable ETL.',
            'Unconstrained prose still drifts on 1–3% of 50,000 daily PDFs.',
            'Crashes warehouse loads immediately.',
            'Feeds hallucinated numbers straight into financial ledgers.',
          ],
          interviewerFollowUp:
            'For `50,000` daily invoice PDFs, why should your pipeline run **content-hash dedupe + OCR/rule-based pre-checks + Batch API / DLQ routing** rather than firing synchronous real-time LLM calls one by one in a single Python loop?',
        },
      },
    ],
  }),
];
